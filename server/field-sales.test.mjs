import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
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
    ...process.env, PORT: "0", DB_PATH: join(dir, "db"),
    ADMIN_EMAIL: "merkez@example.test", SECRET: randomBytes(32).toString("hex"),
    GITMAPP_FIELD_QUOTE_REVIEW: gated ? "1" : "0", STRIPE_SECRET_KEY: "", STRIPE_WEBHOOK_SECRET: "",
    GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", CORE_FIRST_SCAN_MS: "3600000", FLEET_FIRST_MS: "3600000",
  };
  const adminPw = execFileSync(process.execPath, [server, "create-admin"], { env, encoding: "utf8" }).match(/Şifre: (\S+)/)[1];
  const child = spawn(process.execPath, [server], { env, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => {
    if (child.exitCode === null) { const end = once(child, "exit"); child.kill(); await end; }
    rmSync(dir, { recursive: true, force: true });
  });
  const port = (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1];
  const base = `http://127.0.0.1:${port}`;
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

  const admin = (await req("POST", "auth/login", { email: env.ADMIN_EMAIL, password: adminPw })).token;
  const member = (await req("POST", "auth/register", { email: "normal@example.test", password: randomBytes(12).toString("hex") })).token;

  // 1) Yetki kapısı: girişsiz 401, normal üye 403, yönetici 200
  assert.equal((await req("GET", "field/me")).status, 401);
  assert.equal((await req("GET", "field/me", null, member)).status, 403);
  assert.equal((await req("GET", "admin/field/overview")).status, 401);
  assert.equal((await req("GET", "admin/field/overview", null, member)).status, 403);
  assert.equal((await req("GET", "admin/field/overview", null, admin)).status, 200);

  // 2) Merkez 2 ayrı saha temsilcisi açar (iPad oturumları)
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

  // 3) Temsilci 1 müşteri görüşmesi açar; Temsilci 2 bu kaydı göremez (izolasyon)
  const created = await req("POST", "field/deals", {
    customerName: "Anadolu Diş Kliniği", contactName: "Dr. Kemal Aydın",
    phone: "05320001122", email: "info@anadoludis.test", sector: "dis", targetKind: "app",
    packageId: "web-pwa", brief: "Online randevu, tedavi fiyatları ve WhatsApp hattı", brandColors: "#0f4c81",
  }, rep1);
  assert.equal(created.status, 200);
  const dealId = created.deal.id;
  const deliveryCode = created.deal.deliveryCode;
  assert.equal((await req("GET", `field/deals/${dealId}`, null, rep2)).status, 404);

  // 4) Canlı Dot tasarım & anlık demo oluşturma
  const dotRes = await req("POST", `field/deals/${dealId}/dot`, {
    message: "Online randevu ve hekim kadrosu içeren lacivert demo tasarla",
    generateDemo: true, customerMode: true,
  }, rep1);
  assert.equal(dotRes.status, 200);
  assert.equal(dotRes.demoUpdated, true);
  assert.equal(dotRes.demoVersion, 1);
  assert.match(dotRes.deal.demoHtml, /Anadolu Diş Kliniği/);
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
  assert.equal((await req("GET", `field/deals/${dealId}`, null, rep2)).status, 404);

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
    assert.equal((await req("POST", acceptance, { key: k }, rep2)).status, 404);
    assert.equal((await req("POST", acceptance, { key: k }, rep1)).status, 200);
    assert.equal((await req("POST", decision, { key: k, costs }, rep1)).status, 403);
    assert.equal((await req("POST", decision, { key: k, costs: { ...costs, ai: null } }, admin)).status, 400);
    const approval = await req("POST", decision, { key: k, costs }, admin);
    assert.equal(approval.status, 200);
    assert.equal(approval.deal.quoteReview.totalCost, 45000);
    assert.equal(approval.deal.quoteReview.profit, approval.deal.netPrice - 45000);
    assert.equal((await req("GET", dealPath, null, rep1)).deal.quoteReview.totalCost, undefined);
    const changed = await req("PATCH", dealPath, { brief: "Revize kapsam: randevu ve katalog" }, rep1);
    assert.notEqual(changed.deal.quoteReview.key, k);
    assert.equal(changed.deal.quoteReview.approved, false);
    assert.equal((await req("POST", acceptance, { key: k }, rep1)).status, 409);
    assert.equal((await req("POST", `${dealPath}/qr`, { kind: "deposit" }, rep1)).status, 409);
    const current = changed.deal.quoteReview.key;
    assert.equal((await req("POST", acceptance, { key: current }, rep1)).status, 200);
    assert.equal((await req("POST", decision, { key: current, costs }, admin)).status, 200);
    assert.equal((await req("POST", `admin/field/deals/${dealId}/push-live`, { liveUrl: "https://demo.example.test" }, admin)).status, 409);
    const superseded = await req("POST", `${dealPath}/qr`, { kind: "deposit" }, rep1);
    assert.equal(superseded.status, 200);
    assert.equal((await req("POST", `admin/field/payments/${superseded.payment.id}/void`, {}, admin)).status, 200);
    assert.equal((await req("POST", `admin/field/payments/${superseded.payment.id}/confirm`, {}, admin)).status, 400);
  }

  // 6) Aşama 1: Ön Ödeme QR oluşturma → Müşteri public QR sayfası → FAST bildirimi → Merkez onayı
  const depQr = await req("POST", `field/deals/${dealId}/qr`, { kind: "deposit" }, rep1);
  assert.equal(depQr.status, 200);
  assert.match(depQr.payment.qrSvg, /^<svg /);
  if (gated) {
    const repeated = await req("POST", `field/deals/${dealId}/qr`, { kind: "deposit" }, rep1);
    assert.equal(repeated.payment.id, depQr.payment.id);
    assert.equal((await req("PATCH", `field/deals/${dealId}`, { brief: "Onaydan sonra değiştir" }, rep1)).status, 409);
  }
  const payPage = await fetch(`${base}/api/field/pay/${depQr.payment.qrToken}`);
  assert.equal(payPage.status, 200);
  const payHtml = await payPage.text();
  assert.match(payHtml, /Anadolu Diş Kliniği/);
  assert.match(payHtml, /Ön Ödeme/);
  if (gated) {
    assert.match(payHtml, /Gerçek ödeme alınmaz/);
    const realCheckout = await req("POST", `field/pay/${depQr.payment.qrToken}/checkout`, { method: "stripe" });
    assert.equal(realCheckout.status, 409);
  }

  const repReport = await req("POST", `field/deals/${dealId}/payments/${depQr.payment.id}/report`, { method: "havale", reference: "FAST-9988" }, rep1);
  assert.equal(repReport.status, 200);
  assert.equal(repReport.payment.status, "notified");

  // Saha temsilcisi kendi ödemesini kesin onaylayamaz (403)
  assert.equal((await req("POST", `admin/field/payments/${depQr.payment.id}/confirm`, {}, rep1)).status, 403);

  const depConfirm = await req("POST", `admin/field/payments/${depQr.payment.id}/confirm`, { reference: "BANKA-DEKONT-1" }, admin);
  assert.equal(depConfirm.status, 200);
  assert.equal(depConfirm.deal.stage, "on_odeme_alindi");
  assert.ok(depConfirm.deal.orderId, "Ön ödeme sonrası Siparişler kaydı otomatik açılmalı");
  assert.equal(depConfirm.deal.depositPaid, depQr.payment.amount);
  if (gated) {
    const repeatConfirm = await req("POST", `admin/field/payments/${depQr.payment.id}/confirm`, {}, admin);
    assert.equal(repeatConfirm.alreadyPaid, true);
    assert.equal(repeatConfirm.deal.orderId, depConfirm.deal.orderId);
  }

  // 7) Merkez canlı ürün adresini temsilcinin iPad'ine iter ve iç not gönderir
  const pushLive = await req("POST", `admin/field/deals/${dealId}/push-live`, { liveUrl: "https://anadoludis.gitmapp.com" }, admin);
  assert.equal(pushLive.status, 200);
  assert.equal(pushLive.deal.stage, "teslim_hazir");

  const hqMsg = await req("POST", `admin/field/deals/${dealId}/message`, { text: "Dahili not: VIP müşteri", visibility: "internal" }, admin);
  assert.equal(hqMsg.status, 200);

  // 8) Teslimat ve müşteri dijital teslim onayı (yanlış kod 400, doğru kod 200)
  assert.equal((await req("POST", `field/deals/${dealId}/deliver`, { signedBy: "Dr. Kemal Aydın", deliveryCode: "000000" }, rep1)).status, 400);
  const delivered = await req("POST", `field/deals/${dealId}/deliver`, { signedBy: "Dr. Kemal Aydın", deliveryCode }, rep1);
  assert.equal(delivered.status, 200);
  assert.equal(delivered.deal.stage, "teslim_edildi");

  // 9) Faturalandırma (VKN doğrulama + sıralı GMF no + otomatik Bakiye QR)
  assert.equal((await req("POST", `field/deals/${dealId}/invoice`, { customerTitle: "Anadolu Diş A.Ş.", taxOffice: "Kadıköy", taxNo: "123" }, rep1)).status, 400);
  const invRes = await req("POST", `field/deals/${dealId}/invoice`, {
    customerTitle: "Anadolu Diş Sağlığı A.Ş.", taxOffice: "Kadıköy", taxNo: "1234567890", address: "Bağdat Cad. No:10 Kadıköy",
  }, rep1);
  assert.equal(invRes.status, 200);
  assert.match(invRes.invoice.invoiceNo, /^GMF-\d{4}-0001$/);
  assert.equal(invRes.invoice.depositDeducted, depQr.payment.amount);
  assert.equal(invRes.invoice.balanceDue, invRes.invoice.grandTotal - depQr.payment.amount);
  assert.ok(invRes.balancePayment);
  assert.match(invRes.balancePayment.qrSvg, /^<svg /);

  // Fatura JSON (e-Arşiv hazır) kontrolü
  const invJsonRes = await fetch(invRes.invoice.jsonUrl.replace(/^https?:\/\/[^/]+/, base));
  assert.equal(invJsonRes.status, 200);
  const invJson = await invJsonRes.json();
  assert.equal(invJson.schema, "gitmapp-ubl-tr-ready-v1");
  assert.equal(invJson.invoice.invoiceNo, invRes.invoice.invoiceNo);

  // 10) Bakiye QR tahsilatı kesinleşir → dosya tamamlandi + portföy senkronu
  const balConfirm = await req("POST", `admin/field/payments/${invRes.balancePayment.id}/confirm`, { reference: "QR-BAKIYE-1" }, admin);
  assert.equal(balConfirm.status, 200);
  assert.equal(balConfirm.deal.stage, "tamamlandi");
  assert.equal(balConfirm.deal.balanceAmount, 0);

  const pf = await req("GET", "admin/portfolio", null, admin);
  assert.equal(pf.status, 200);
  assert.ok(pf.customers.some((c) => c.company === "Anadolu Diş Kliniği"), "Tahsilat Müşteri Portföyüne otomatik yansımalı");

  // 11) Merkez temsilciyi pasife aldığında aktif iPad oturumu anında düşer (401)
  const revoke = await req("PATCH", `admin/field/reps/${r1.rep.user_id}`, { active: false }, admin);
  assert.equal(revoke.status, 200);
  assert.equal((await req("GET", "field/me", null, rep1)).status, 401);
});
