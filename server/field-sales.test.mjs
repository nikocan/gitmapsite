import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { computeDealFinancials, buildInstantFieldDemo } from "./field-sales.mjs";

const server = fileURLToPath(new URL("server.mjs", import.meta.url));

test("finansal hesaplayıcı: kuruş bazlı indirim, KDV %20, ön ödeme ve bakiye tutarlı", () => {
  const f = computeDealFinancials({ listPrice: 2000000, discountPct: 10, vatRate: 20, depositPct: 40 });
  assert.equal(f.netPrice, 1800000);       // 18.000 TL
  assert.equal(f.vatAmount, 360000);       // 3.600 TL
  assert.equal(f.totalAmount, 2160000);    // 21.600 TL
  assert.equal(f.depositAmount, 864000);   // 8.640 TL (%40)
  assert.equal(f.balanceAmount, 1296000);  // 12.960 TL (%60)
});

test("anlık saha demosu müşteri markasını güvenli kaçışla üretir", () => {
  const html = buildInstantFieldDemo({ customer_name: "Diş <Klinik>", sector: "dis", target_kind: "randevu", brand_colors: "#0f4c81", brief: "Online randevu" });
  assert.match(html, /^<!doctype html>/i);
  assert.ok(html.includes("Diş &lt;Klinik&gt;"));
  assert.ok(!html.includes("Diş <Klinik>"));
});

for (const gated of [false, true]) test(`uçtan uca saha operasyonu (${gated ? "teklif sürümü onayı" : "mevcut akış"})`, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-field-"));
  const env = {
    PORT: "0", DB_PATH: join(dir, "db"), API_URL: "http://127.0.0.1", SITE_URL: "http://127.0.0.1",
    ADMIN_EMAIL: "merkez@example.test", SECRET: randomBytes(32).toString("hex"),
    ...(gated ? { GITMAPP_FIELD_QUOTE_REVIEW: "1" } : {}),
    CORE_FIRST_SCAN_MS: "3600000", FLEET_FIRST_MS: "3600000",
  };
  const adminPw = execFileSync(process.execPath, [server, "create-admin"], { env, encoding: "utf8" }).match(/Şifre: (\S+)/)[1];
  let child;
  let base;
  async function stop() {
    if (child?.exitCode === null && child.signalCode === null) {
      const end = once(child, "exit");
      child.kill();
      await end;
    }
  }
  async function start(overrides = {}) {
    child = spawn(process.execPath, [server], { env: { ...env, ...overrides }, stdio: ["ignore", "pipe", "inherit"] });
    const port = (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1];
    base = `http://127.0.0.1:${port}`;
  }
  t.after(async () => {
    await stop();
    rmSync(dir, { recursive: true, force: true });
  });
  await start({ GITMAPP_FIELD_QUOTE_REVIEW: "" });
  const req = async (m, p, body, tok) => {
    const r = await fetch(`${base}/api/${p}`, {
      method: m,
      headers: { "Content-Type": "application/json", ...(tok ? { Authorization: "Bearer " + tok } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await r.text();
    let json = {};
    try { json = JSON.parse(text); } catch { json = { raw: text }; }
    return { status: r.status, ...json };
  };

  const health = await req("GET", "health");
  assert.equal(health.ai, false);
  assert.equal(health.tts, false);

  const admin = (await req("POST", "auth/login", { email: env.ADMIN_EMAIL, password: adminPw })).token;
  const member = (await req("POST", "auth/register", { email: "normal@example.test", password: randomBytes(12).toString("hex") })).token;

  // 1) Yetki kapısı: girişsiz 401, normal üye 403, yönetici 200
  assert.equal((await req("GET", "field/me")).status, 401);
  assert.equal((await req("GET", "field/me", null, member)).status, 403);
  assert.equal((await req("GET", "admin/field/overview")).status, 401);
  assert.equal((await req("GET", "admin/field/overview", null, member)).status, 403);
  assert.equal((await req("GET", "admin/field/overview", null, admin)).status, 200);

  // 2) Merkez iki ayrı saha temsilcisi açar
  const r1 = await req("POST", "admin/field/reps", { email: "saha1@example.test", name: "Ahmet Yılmaz", territory: "İstanbul Anadolu", maxDiscountPct: 10 }, admin);
  assert.equal(r1.status, 200);
  assert.ok(r1.generatedPassword);
  const r2 = await req("POST", "admin/field/reps", { email: "saha2@example.test", name: "Selin Kaya", territory: "İstanbul Avrupa", maxDiscountPct: 10 }, admin);
  assert.equal(r2.status, 200);

  const rep1Login = await req("POST", "auth/login", { email: "saha1@example.test", password: r1.generatedPassword });
  assert.equal(rep1Login.status, 200);
  assert.equal(rep1Login.user.fieldRep.code, r1.rep.code);
  const rep1 = rep1Login.token;
  const rep2 = (await req("POST", "auth/login", { email: "saha2@example.test", password: r2.generatedPassword })).token;

  // Saha temsilcisi admin yoluna giremez
  assert.equal((await req("GET", "admin/field/overview", null, rep1)).status, 403);

  if (gated) {
    const oldDeal = await req("POST", "field/deals", { customerName: "Eski fırsat" }, rep1);
    assert.equal(oldDeal.status, 200);
    const oldQr = await req("POST", `field/deals/${oldDeal.deal.id}/qr`, { kind: "deposit" }, rep1);
    assert.equal(oldQr.status, 200);
    await stop();
    await start();
    const kept = await req("GET", `field/deals/${oldDeal.deal.id}`, null, rep1);
    assert.equal(kept.status, 200);
    assert.equal(kept.deal.quoteReview, undefined);
    assert.equal(kept.deal.payments[0].qrToken, oldQr.payment.qrToken);
    const oldPage = await req("GET", `field/pay/${oldQr.payment.qrToken}`);
    assert.equal(oldPage.status, 200);
    assert.match(oldPage.raw, /<form method="post"/);
    assert.doesNotMatch(oldPage.raw, /Gerçek ödeme alınmaz/);
  }

  // 3) Temsilci 1 müşteri görüşmesi açar; Temsilci 2 bu kaydı göremez (izolasyon)
  const created = await req("POST", "field/deals", {
    customerName: "Ada Kahve", contactName: "Ece Demir",
    email: "info@adakahve.example.test", sector: "restoran", targetKind: "site",
    packageId: "kurumsal-web", brief: "Dijital menü, ürün kataloğu ve WhatsApp hattı", brandColors: "#69412b",
  }, rep1);
  assert.equal(created.status, 200);
  assert.equal(Boolean(created.deal.quoteReview), gated);
  const dealId = created.deal.id;
  const deliveryCode = created.deal.deliveryCode;
  assert.equal((await req("GET", `field/deals/${dealId}`, null, rep2)).status, 404);

  // 4) Canlı Dot tasarım & anlık demo oluşturma
  const dotRes = await req("POST", `field/deals/${dealId}/dot`, {
    message: "Dijital menü ve paket kahve kataloğu içeren demo tasarla",
    generateDemo: true, customerMode: true,
  }, rep1);
  assert.equal(dotRes.status, 200);
  assert.equal(dotRes.demoUpdated, true);
  assert.equal(dotRes.demoVersion, 1);
  assert.match(dotRes.deal.demoHtml, /Ada Kahve/);
  const centerBefore = await req("GET", `admin/field/deals/${dealId}`, null, admin);
  assert.equal(centerBefore.deal.demoVersion, dotRes.deal.demoVersion);
  const updatedDemo = await req("POST", `field/deals/${dealId}/dot`, {
    message: "Menüye soğuk kahve ekle", generateDemo: true, customerMode: true,
  }, rep1);
  assert.equal(updatedDemo.status, 200);
  const centerAfter = await req("GET", `admin/field/deals/${dealId}`, null, admin);
  assert.equal(centerAfter.deal.id, dealId);
  assert.equal(centerAfter.deal.demoVersion, centerBefore.deal.demoVersion + 1);
  assert.equal(centerAfter.deal.demoHtml, updatedDemo.deal.demoHtml);
  assert.match(centerAfter.deal.demoHtml, /soğuk kahve/);
  assert.equal((await req("GET", `field/deals/${dealId}`, null, rep2)).status, 404);

  // Çevrimdışı kuyruk aynı isteği tekrar gönderirse not ve demo iki kez işlenmez.
  const notePath = `field/deals/${dealId}/notes`;
  const note = { text: "Ada Kahve çevrimdışı deneme notu", offlineActionId: randomUUID() };
  assert.equal((await req("POST", notePath, note, rep2)).status, 404);
  assert.equal((await req("POST", notePath, note, rep1)).status, 200);
  const noteRetry = await req("POST", notePath, note, rep1);
  assert.equal(noteRetry.alreadySynced, true);
  const matches = noteRetry.deal.messages.filter((m) => m.text === note.text);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].meta.offlineActorId, undefined);
  const dotPath = `field/deals/${dealId}/dot`;
  const compact = {
    message: "Soğuk kahve alanını sadeleştir", fallbackMode: "compact", generateDemo: true,
    templateId: centerAfter.deal.templateId, offlineActionId: randomUUID(),
  };
  const compactResults = await Promise.all([req("POST", dotPath, compact, rep1), req("POST", dotPath, compact, rep1)]);
  assert.ok(compactResults.every((r) => r.status === 200));
  const compactRetry = await req("POST", dotPath, compact, rep1);
  assert.equal(compactRetry.alreadySynced, true);
  assert.equal(compactRetry.deal.demoVersion, centerAfter.deal.demoVersion + 1);
  assert.equal(compactRetry.deal.demoSpentKurus, centerAfter.deal.demoSpentKurus);
  assert.ok(compactRetry.deal.revisions[0].tools.includes("scope_compact"));

  // 5) İndirim tavanı (%10) aşımı → %15 istek Merkez onayına düşer, sonra Merkez onaylar
  const discReq = await req("PATCH", `field/deals/${dealId}`, { discountPct: 15 }, rep1);
  assert.equal(discReq.status, 200);
  assert.equal(discReq.deal.discountStatus, gated ? "quote_review" : "pending");
  assert.equal(discReq.deal.discountPct, gated ? 15 : 0);

  const discApprove = await req("POST", `admin/field/deals/${dealId}/discount`, { approve: true, approvedPct: 15 }, admin);
  assert.equal(discApprove.status, gated ? 409 : 200);
  if (!gated) {
    assert.equal(discApprove.deal.discountStatus, "approved");
    assert.equal(discApprove.deal.discountPct, 15);
  }

  if (gated) {
    const dealPath = `field/deals/${dealId}`;
    const decision = `admin/field/deals/${dealId}/quote-approve`;
    const acceptance = `${dealPath}/quote-accept`;
    const costs = { ai: 5000, field: 10000, development: 20000, depreciation: 5000,
      hosting: 2000, processing: 1000, commission: 2000 };
    const k = discReq.deal.quoteReview.key;
    assert.equal((await req("POST", `${dealPath}/qr`, { kind: "deposit" }, rep1)).status, 409);
    assert.equal((await req("POST", decision, { key: k, costs }, admin)).status, 409);
    assert.equal((await req("POST", acceptance, { key: k })).status, 401);
    assert.equal((await req("POST", acceptance, { key: k }, member)).status, 403);
    assert.equal((await req("POST", acceptance, { key: k }, rep2)).status, 404);
    assert.equal((await req("POST", acceptance, { key: k }, rep1)).status, 200);
    assert.equal((await req("POST", decision, { key: k, costs }, rep1)).status, 403);
    assert.equal((await req("POST", decision, { key: k, costs: { ...costs, ai: null } }, admin)).status, 400);
    const approval = await req("POST", decision, { key: k, costs }, admin);
    assert.equal(approval.status, 200);
    assert.equal(approval.deal.quoteReview.totalCost, 45000);
    assert.equal(approval.deal.quoteReview.profit, 1221500);
    assert.equal(approval.deal.quoteReview.margin, 96.45);
    const repeatDecision = await req("POST", decision, { key: k, costs: { ...costs, ai: 0 } }, admin);
    assert.equal(repeatDecision.deal.quoteReview.totalCost, 45000);
    assert.equal((await req("GET", dealPath, null, rep1)).deal.quoteReview.totalCost, undefined);
    const changed = await req("PATCH", dealPath, { brief: "Revize kapsam: dijital menü ve soğuk kahve kataloğu" }, rep1);
    assert.notEqual(changed.deal.quoteReview.key, k);
    assert.equal(changed.deal.quoteReview.approved, false);
    assert.equal(changed.deal.quoteReview.accepted, false);
    const returned = await req("PATCH", dealPath, { brief: created.deal.brief }, rep1);
    assert.equal(returned.deal.quoteReview.revision, discReq.deal.quoteReview.revision + 2);
    assert.notEqual(returned.deal.quoteReview.key, k);
    assert.equal(returned.deal.quoteReview.approved, false);
    const revised = await req("PATCH", dealPath, { brief: changed.deal.brief }, rep1);
    assert.equal((await req("POST", acceptance, { key: k }, rep1)).status, 409);
    assert.equal((await req("POST", `${dealPath}/qr`, { kind: "deposit" }, rep1)).status, 409);
    assert.equal((await req("POST", decision, { key: k, costs }, admin)).status, 409);
    const current = revised.deal.quoteReview.key;
    assert.equal((await req("POST", acceptance, { key: current }, rep1)).status, 200);
    assert.equal((await req("POST", decision, { key: current, costs }, admin)).status, 200);
    assert.equal((await req("POST", `admin/field/deals/${dealId}/push-live`, { liveUrl: "https://demo.example.test" }, admin)).status, 409);
    const superseded = await req("POST", `${dealPath}/qr`, { kind: "deposit" }, rep1);
    assert.equal(superseded.status, 200);
    assert.equal((await req("POST", `admin/field/payments/${superseded.payment.id}/void`, {}, admin)).status, 200);
    assert.equal((await req("POST", `admin/field/payments/${superseded.payment.id}/confirm`, {}, admin)).status, 400);
    assert.equal((await req("GET", `field/pay/${superseded.payment.qrToken}`)).status, 409);
  }

  // 6) Aşama 1: Ön Ödeme QR oluşturma → Müşteri public QR sayfası → FAST bildirimi → Merkez onayı
  const makeDeposit = () => req("POST", `field/deals/${dealId}/qr`, { kind: "deposit" }, rep1);
  const [depQr, duplicateQr] = await Promise.all(gated ? [makeDeposit(), makeDeposit()] : [makeDeposit()]);
  assert.equal(depQr.status, 200);
  assert.match(depQr.payment.qrSvg, /^<svg /);
  if (gated) {
    assert.equal(duplicateQr.status, 200);
    assert.equal(duplicateQr.payment.id, depQr.payment.id);
    assert.equal(duplicateQr.payment.qrToken, depQr.payment.qrToken);
    assert.equal((await req("POST", `admin/field/payments/${depQr.payment.id}/confirm`, {}, admin)).status, 409);
    assert.equal((await req("PATCH", `field/deals/${dealId}`, { brief: "Onaydan sonra değiştir" }, rep1)).status, 409);
  }
  const payPage = await fetch(`${base}/api/field/pay/${depQr.payment.qrToken}`);
  assert.equal(payPage.status, 200);
  const payHtml = await payPage.text();
  assert.match(payHtml, /Ada Kahve/);
  assert.match(payHtml, /Ön Ödeme/);
  if (gated) {
    assert.match(payHtml, /Gerçek ödeme alınmaz/);
    assert.doesNotMatch(payHtml, /IBAN|<form/);
    for (const method of ["stripe", "havale"]) {
      assert.equal((await req("POST", `field/pay/${depQr.payment.qrToken}/checkout`, { method })).status, 409);
    }
  }

  const repReport = await req("POST", `field/deals/${dealId}/payments/${depQr.payment.id}/report`, { method: "havale", reference: "FAST-9988" }, rep1);
  assert.equal(repReport.status, 200);
  assert.equal(repReport.payment.status, "notified");
  if (gated) {
    assert.equal(repReport.payment.method, "qr");
    assert.equal((await req("POST", `admin/field/payments/${depQr.payment.id}/void`, {}, admin)).status, 409);
  }

  // Saha temsilcisi kendi ödemesini kesin onaylayamaz (403)
  assert.equal((await req("POST", `admin/field/payments/${depQr.payment.id}/confirm`, {}, rep1)).status, 403);

  const confirmDeposit = () => req("POST", `admin/field/payments/${depQr.payment.id}/confirm`, { reference: "DENEME-1" }, admin);
  const confirmations = await Promise.all(gated ? [confirmDeposit(), confirmDeposit()] : [confirmDeposit()]);
  const depConfirm = confirmations.find((r) => r.alreadyPaid === false);
  assert.ok(depConfirm, JSON.stringify(confirmations));
  assert.equal(depConfirm.status, 200);
  assert.equal(depConfirm.deal.stage, "on_odeme_alindi");
  assert.ok(depConfirm.deal.orderId, "Ön ödeme sonrası Siparişler kaydı otomatik açılmalı");
  assert.equal(depConfirm.deal.depositPaid, depQr.payment.amount);
  if (gated) {
    const repeated = confirmations.find((r) => r.alreadyPaid === true);
    assert.equal(repeated?.status, 200);
    assert.equal(repeated.deal.orderId, depConfirm.deal.orderId);
    assert.equal((await makeDeposit()).status, 409);
    assert.equal((await req("POST", `field/deals/${dealId}/deliver`, { signedBy: "Ece Demir", deliveryCode }, rep1)).status, 409);
    assert.equal((await req("POST", `field/deals/${dealId}/qr`, { kind: "balance" }, rep1)).status, 409);
  }

  // 7) Merkez canlı ürün adresini temsilcinin iPad'ine iter ve iç not gönderir
  const pushLive = await req("POST", `admin/field/deals/${dealId}/push-live`, { liveUrl: "https://ada-kahve.example.test" }, admin);
  assert.equal(pushLive.status, 200);
  assert.equal(pushLive.deal.stage, "teslim_hazir");
  const synced = await req("GET", `field/sync?deal=${dealId}`, null, rep1);
  assert.equal(synced.deal.liveUrl, "https://ada-kahve.example.test");
  assert.equal((await req("GET", `field/sync?deal=${dealId}`, null, rep2)).status, 404);

  const hqMsg = await req("POST", `admin/field/deals/${dealId}/message`, { text: "Dahili not: VIP müşteri", visibility: "internal" }, admin);
  assert.equal(hqMsg.status, 200);

  // 8) Teslimat ve müşteri dijital teslim onayı (yanlış kod 400, doğru kod 200)
  assert.equal((await req("POST", `field/deals/${dealId}/deliver`, { signedBy: "Ece Demir", deliveryCode: "000000" }, rep1)).status, 400);
  const delivered = await req("POST", `field/deals/${dealId}/deliver`, { signedBy: "Ece Demir", deliveryCode }, rep1);
  assert.equal(delivered.status, 200);
  assert.equal(delivered.deal.stage, "teslim_edildi");
  assert.equal(delivered.deal.deliverySignedBy, "Ece Demir");
  assert.ok(delivered.deal.deliverySignedAt);
  if (gated) {
    assert.equal((await req("POST", `field/deals/${dealId}/deliver`, { signedBy: "Başka Yetkili", deliveryCode }, rep1)).status, 409);
  }

  // 9) Faturalandırma (VKN doğrulama + sıralı GMF no + otomatik Bakiye QR)
  assert.equal((await req("POST", `field/deals/${dealId}/invoice`, { customerTitle: "Ada Kahve A.Ş.", taxOffice: "Kadıköy", taxNo: "123" }, rep1)).status, 400);
  const makeBalance = () => req("POST", `field/deals/${dealId}/qr`, { kind: "balance" }, rep1);
  const initialBalance = gated ? await makeBalance() : null;
  const invRes = await req("POST", `field/deals/${dealId}/invoice`, {
    customerTitle: "Ada Kahve A.Ş.", taxOffice: "Kadıköy", taxNo: "1234567890", address: "Bağdat Cad. No:10 Kadıköy",
  }, rep1);
  assert.equal(invRes.status, 200);
  assert.match(invRes.invoice.invoiceNo, /^GMF-\d{4}-0001$/);
  assert.equal(invRes.invoice.depositDeducted, depQr.payment.amount);
  assert.equal(invRes.invoice.balanceDue, invRes.invoice.grandTotal - depQr.payment.amount);
  assert.ok(invRes.balancePayment);
  assert.match(invRes.balancePayment.qrSvg, /^<svg /);
  if (gated) {
    assert.equal(initialBalance.status, 200);
    assert.equal(initialBalance.payment.id, invRes.balancePayment.id);
    assert.equal((await makeBalance()).payment.id, invRes.balancePayment.id);
    assert.equal((await req("POST", `field/pay/${invRes.balancePayment.qrToken}/checkout`, { method: "stripe" })).status, 409);
    const reportedBalance = await req("POST", `field/deals/${dealId}/payments/${invRes.balancePayment.id}/report`, { method: "qr" }, rep1);
    assert.equal(reportedBalance.status, 200);
  }

  // Fatura JSON (e-Arşiv hazır) kontrolü
  const invJsonRes = await fetch(invRes.invoice.jsonUrl.replace(/^https?:\/\/[^/]+/, base));
  assert.equal(invJsonRes.status, 200);
  const invJson = await invJsonRes.json();
  assert.equal(invJson.schema, "gitmapp-ubl-tr-ready-v1");
  assert.equal(invJson.invoice.invoiceNo, invRes.invoice.invoiceNo);
  assert.equal(invJson.sandbox, gated ? true : undefined);

  // 10) Bakiye QR tahsilatı kesinleşir → dosya tamamlandi + portföy senkronu
  const balConfirm = await req("POST", `admin/field/payments/${invRes.balancePayment.id}/confirm`, { reference: "QR-BAKIYE-1" }, admin);
  assert.equal(balConfirm.status, 200);
  assert.equal(balConfirm.deal.stage, "tamamlandi");
  assert.equal(balConfirm.deal.balanceAmount, 0);

  const pf = await req("GET", "admin/portfolio", null, admin);
  assert.equal(pf.status, 200);
  assert.ok(pf.customers.some((c) => c.company === "Ada Kahve"), "Tahsilat Müşteri Portföyüne otomatik yansımalı");

  if (gated) {
    const db = new DatabaseSync(env.DB_PATH, { readOnly: true });
    try {
      assert.equal(db.prepare("SELECT COUNT(*) AS n FROM orders").get().n, 1);
      const paid = db.prepare("SELECT kind, amount FROM field_payments WHERE deal_id=? AND status='paid' ORDER BY kind").all(dealId);
      assert.deepEqual(paid.map(({ kind, amount }) => ({ kind, amount })), [
        { kind: "balance", amount: invRes.balancePayment.amount },
        { kind: "deposit", amount: depQr.payment.amount },
      ]);
      assert.equal(db.prepare("SELECT COUNT(*) AS n FROM portfolio_collections").get().n, 2);
      assert.equal(db.prepare("SELECT COUNT(*) AS n FROM field_events WHERE kind='delivered' AND deal_id=?").get(dealId).n, 1);
    } finally { db.close(); }
  }

  // 11) Merkez temsilciyi pasife aldığında aktif iPad oturumu anında düşer (401)
  const revoke = await req("PATCH", `admin/field/reps/${r1.rep.user_id}`, { active: false }, admin);
  assert.equal(revoke.status, 200);
  assert.equal((await req("GET", "field/me", null, rep1)).status, 401);
});
