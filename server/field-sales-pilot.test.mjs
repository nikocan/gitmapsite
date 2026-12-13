import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const server = fileURLToPath(new URL("server.mjs", import.meta.url));

test("10 paralel oturum, ekip izolasyonu, ziyaret kilidi, ses izni, demo bütçesi, izinli destek ve edinme ekonomisi", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-field-pilot-"));
  const env = {
    PORT: "0", DB_PATH: join(dir, "db"), API_URL: "http://127.0.0.1", SITE_URL: "http://127.0.0.1",
    ADMIN_EMAIL: "merkez@example.test", SECRET: randomBytes(32).toString("hex"),
    GITMAPP_FIELD_QUOTE_REVIEW: "1",
    CORE_FIRST_SCAN_MS: "3600000", FLEET_FIRST_MS: "3600000",
  };
  const adminPw = execFileSync(process.execPath, [server, "create-admin"], { env, encoding: "utf8" }).match(/Şifre: (\S+)/)[1];
  const child = spawn(process.execPath, [server], { env, stdio: ["ignore", "pipe", "inherit"] });
  const port = (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1];
  const base = `http://127.0.0.1:${port}`;

  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const end = once(child, "exit");
      child.kill();
      await end;
    }
    rmSync(dir, { recursive: true, force: true });
  });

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
  const member = (await req("POST", "auth/register", { email: "uye@example.test", password: randomBytes(12).toString("hex") })).token;

  // 1) Pilot 3 satışçı + 10 görüşme + 10 ayrı demo yükle
  const seeded = await req("POST", "admin/field/pilot/seed", {}, admin);
  assert.equal(seeded.status, 200);
  assert.equal(seeded.reps.length, 3);
  assert.equal(seeded.dealsCount, 10);

  // Ekip yöneticisi aç (yalnız istanbul-anadolu ekibine yetkili)
  const mgrRes = await req("POST", "admin/field/reps", {
    name: "Anadolu Ekip Yöneticisi", email: "yonetici.anadolu@gitmapp.test",
    code: "MGR-ANA", teamId: "istanbul-anadolu", role: "manager", territory: "İstanbul Anadolu",
  }, admin);
  assert.equal(mgrRes.status, 200);
  const mgrToken = (await req("POST", "auth/login", { email: "yonetici.anadolu@gitmapp.test", password: mgrRes.generatedPassword })).token;

  const repTokens = {};
  for (const r of seeded.reps) {
    const login = await req("POST", "auth/login", { email: r.email, password: r.password });
    assert.equal(login.status, 200);
    repTokens[r.code] = login.token;
  }
  const merveTok = repTokens["SAHA-01"];
  const emreTok = repTokens["SAHA-02"];
  const zeynepTok = repTokens["SAHA-03"];

  // 2) Yetki ve ekip izolasyonu testleri
  assert.equal((await req("GET", "field/team/overview")).status, 401);
  assert.equal((await req("GET", "field/team/overview", null, member)).status, 403);
  assert.equal((await req("GET", "field/team/overview", null, merveTok)).status, 403);
  assert.equal((await req("GET", "admin/field/overview", null, mgrToken)).status, 403);

  const mgrOverview = await req("GET", "field/team/overview", null, mgrToken);
  assert.equal(mgrOverview.status, 200);
  assert.ok(mgrOverview.deals.length > 0 && mgrOverview.deals.every((d) => d.teamId === "istanbul-anadolu"));
  assert.equal((await req("GET", "field/team/overview?teamId=istanbul-avrupa", null, mgrToken)).status, 403);

  const zeynepDeals = (await req("GET", "field/deals", null, zeynepTok)).deals;
  assert.ok(zeynepDeals.length >= 2);
  // Anadolu ekip yöneticisi Avrupa ekibindeki Zeynep'in dosyasına erişemez (404)
  assert.equal((await req("GET", `field/team/deals/${zeynepDeals[0].id}`, null, mgrToken)).status, 404);
  // Satışçı başka satışçının dosyasına erişemez (404)
  assert.equal((await req("GET", `field/deals/${zeynepDeals[0].id}`, null, merveTok)).status, 404);

  // 3) 10 paralel oturum eşzamanlı aynı taslak üzerinde güncelleme
  const allDealsOverview = await req("GET", "admin/field/overview", null, admin);
  assert.equal(allDealsOverview.deals.length, 10);
  const codeToTok = repTokens;
  const parallelUpdates = await Promise.all(allDealsOverview.deals.map((d) =>
    req("POST", `field/deals/${d.id}/dot`, {
      message: d.customerName === "Ada Kahve" ? "Menüye soğuk kahve ekle" : `${d.customerName} için ek bölüm güncelle`,
      generateDemo: true,
    }, codeToTok[d.repCode])
  ));
  for (const res of parallelUpdates) {
    assert.equal(res.status, 200);
    assert.equal(res.demoUpdated, true);
    assert.equal(res.demoVersion, 2);
    assert.ok(res.revisionId);
    assert.ok(res.draftId);
  }

  // Ada Kahve aynı taslak kimliğini korur, sürüm 2 olur ve merkezde görünür
  const adaOrig = allDealsOverview.deals.find((d) => d.customerName === "Ada Kahve");
  const adaCenter = await req("GET", `admin/field/deals/${adaOrig.id}`, null, admin);
  assert.equal(adaCenter.deal.draftId, adaOrig.draftId);
  assert.equal(adaCenter.deal.demoVersion, 2);
  assert.match(adaCenter.deal.demoHtml, /soğuk kahve/);
  assert.equal(adaCenter.deal.revisions.length, 2);
  assert.ok(adaCenter.deal.revisions[0].rationale.length > 10);

  // 4) Sihirli Müşteri Bulucu + Ziyaret Çakışma Kilidi
  const prospects = await req("GET", "field/prospects?lat=40.9852&lng=29.0279", null, merveTok);
  assert.equal(prospects.status, 200);
  assert.equal(prospects.locationUsed, true);
  assert.equal(prospects.prospects[0].id, "prs-ada-kahve");
  assert.equal(prospects.prospects[0].autoOutreachDisabled, true);
  // Emre, Merve'nin üstlendiği Ada Kahve'yi tekrar üstlenemez (409)
  assert.equal((await req("POST", "field/prospects/prs-ada-kahve/claim", { startDeal: true }, emreTok)).status, 409);

  // 5) Ses izni reddi, elle not ve yetkisiz ses engeli
  const voiceBlocked = await req("POST", `field/deals/${adaOrig.id}/dot`, { message: "Sesli istek", source: "voice" }, merveTok);
  assert.equal(voiceBlocked.status, 403);
  const deniedConsent = await req("POST", `field/deals/${adaOrig.id}/voice-consent`, { status: "denied", note: "Müşteri istemedi" }, merveTok);
  assert.equal(deniedConsent.status, 200);
  assert.equal(deniedConsent.deal.voiceConsent, "denied");
  const manualNote = await req("POST", `field/deals/${adaOrig.id}/notes`, { text: "Müşteri soğuk kahve fiyatlarını ayrı görmek istiyor." }, merveTok);
  assert.equal(manualNote.status, 200);
  const grantedConsent = await req("POST", `field/deals/${adaOrig.id}/voice-consent`, { status: "granted" }, merveTok);
  assert.equal(grantedConsent.deal.voiceConsent, "granted");
  const voiceAllowed = await req("POST", `field/deals/${adaOrig.id}/dot`, { message: "Sesli not alındı", source: "voice", generateDemo: false }, merveTok);
  assert.equal(voiceAllowed.status, 200);

  // 6) Canlı ekran paylaşımı / canlı dinleme: varsayılan kapalı, izinsiz katılım 409, izin sonrası katılım kayıtlı
  const assistReq = await req("POST", `field/team/deals/${adaOrig.id}/assist`, { kind: "screen_share", action: "request" }, mgrToken);
  assert.equal(assistReq.status, 200);
  assert.equal(assistReq.assist.status, "requested");
  assert.equal((await req("POST", `field/team/deals/${adaOrig.id}/assist`, { assistId: assistReq.assist.id, kind: "screen_share", action: "join" }, mgrToken)).status, 409);
  const assistConsent = await req("POST", `field/deals/${adaOrig.id}/assist`, { assistId: assistReq.assist.id, kind: "screen_share", action: "consent", repConsented: true, customerConsented: true }, merveTok);
  assert.equal(assistConsent.status, 200);
  const assistJoin = await req("POST", `field/team/deals/${adaOrig.id}/assist`, { assistId: assistReq.assist.id, kind: "screen_share", action: "join" }, mgrToken);
  assert.equal(assistJoin.status, 200);
  assert.equal(assistJoin.assist.status, "active");
  assert.ok(assistJoin.assist.joined_at);

  // 7) Demo bütçesi limiti + yetkisiz pahalı model 403 + duraksamadan hazır şablona dönüş + istisna talebi
  assert.equal((await req("POST", `field/deals/${adaOrig.id}/dot`, { message: "Pahalı model dene", model: "claude-sonnet-4-5", generateDemo: true }, merveTok)).status, 403);
  await req("PUT", "admin/field/settings", { defaultDemoBudgetKurus: 600, defaultDemoOpsLimit: 2, commissionBase: "profit", managerApprovalLimitKurus: 2000000 }, admin);
  const tightDeal = (await req("POST", "field/deals", { customerName: "Bütçe Test Kafe", templateId: "kafe-qr-menu" }, merveTok)).deal;
  // Ücretsiz demo olmadan teklif kabulü engellenmeli (409)
  assert.equal((await req("POST", `field/deals/${tightDeal.id}/quote-accept`, { key: tightDeal.quoteReview.key }, merveTok)).status, 409);
  // 2 demo ile bütçe dolar, 3. istek müşteri akışını bozmadan 0 ₺ hazır demoya düşer
  await req("POST", `field/deals/${tightDeal.id}/dot`, { message: "İlk demo", generateDemo: true }, merveTok);
  await req("POST", `field/deals/${tightDeal.id}/dot`, { message: "İkinci revizyon", generateDemo: true }, merveTok);
  const overBudget = await req("POST", `field/deals/${tightDeal.id}/dot`, { message: "Üçüncü ağır istek", generateDemo: true }, merveTok);
  assert.equal(overBudget.status, 200);
  assert.equal(overBudget.budgetReached, true);
  assert.equal(overBudget.budgetFallback, true);
  assert.equal(overBudget.modelUsed, "dot-local-template");
  // İstisna talebi + yönetici onayı
  const excReq = await req("POST", `field/deals/${tightDeal.id}/demo-exception`, { reason: "Çoklu şube kurumsal sunum", requestedExtraKurus: 2000 }, merveTok);
  assert.equal(excReq.status, 200);
  const excApp = await req("POST", `field/team/deals/${tightDeal.id}/demo-exception`, { approve: true, approvedExtraKurus: 2000, extraOps: 3 }, mgrToken);
  assert.equal(excApp.status, 200);
  assert.equal(excApp.deal.demoExceptionStatus, "approved");

  // 8) İş büyüklüğüne göre onay yetkisi + revizyon sonrası eski onay/QR iptali + yinelenen ödeme komisyon tekilliği
  const adaAccept = await req("POST", `field/deals/${adaOrig.id}/quote-accept`, { key: adaCenter.deal.quoteReview.key }, merveTok);
  assert.equal(adaAccept.status, 200);
  const costs = { ai: 600, field: 15000, development: 30000, depreciation: 5000, hosting: 3000, processing: 1000, commission: 10000, other: 2000 };
  // Ekip yöneticisi 20.000 TL sınırı içindeki Ada Kahve (14.900 TL) teklifini onaylayabilir
  const mgrApprove = await req("POST", `field/team/deals/${adaOrig.id}/quote-approve`, { key: adaCenter.deal.quoteReview.key, costs }, mgrToken);
  assert.equal(mgrApprove.status, 200);
  assert.equal(mgrApprove.deal.quoteReview.approved, true);
  assert.equal(mgrApprove.deal.quoteReview.totalCost, 66600);

  // Kapsam değişince eski onay geçersiz olur ve yüksek paket (59.900 TL) ekip yöneticisi sınırını aşar (403 -> üst yönetici gerekir)
  const upgraded = await req("PATCH", `field/deals/${adaOrig.id}`, { packageId: "ozel-sistem", scopeText: "Güncellenmiş geniş kapsam" }, merveTok);
  assert.equal(upgraded.status, 200);
  assert.equal(upgraded.deal.quoteReview.approved, false);
  await req("POST", `field/deals/${adaOrig.id}/quote-accept`, { key: upgraded.deal.quoteReview.key }, merveTok);
  assert.equal((await req("POST", `field/team/deals/${adaOrig.id}/quote-approve`, { key: upgraded.deal.quoteReview.key, costs }, mgrToken)).status, 403);
  const superApprove = await req("POST", `admin/field/deals/${adaOrig.id}/quote-approve`, { key: upgraded.deal.quoteReview.key, costs }, admin);
  assert.equal(superApprove.status, 200);

  // Deneme QR + yinelenen onayda tek sipariş + tek komisyon
  const qr = await req("POST", `field/deals/${adaOrig.id}/qr`, { kind: "deposit" }, merveTok);
  assert.equal(qr.status, 200);
  await req("POST", `field/deals/${adaOrig.id}/payments/${qr.payment.id}/report`, { method: "qr" }, merveTok);
  const [c1, c2] = await Promise.all([
    req("POST", `admin/field/payments/${qr.payment.id}/confirm`, { reference: "PILOT-1" }, admin),
    req("POST", `admin/field/payments/${qr.payment.id}/confirm`, { reference: "PILOT-1" }, admin),
  ]);
  assert.equal(c1.status, 200);
  assert.equal(c2.status, 200);

  // 9) Takip kaydı ve edinme maliyeti ölçümleri
  const fu = await req("POST", `field/deals/${tightDeal.id}/followup`, {
    followupAt: "2026-12-10", nextStep: "Ortaklarla tekrar sunum yap", reason: "Bütçe toplantısı bekliyor", outcome: "takip",
  }, merveTok);
  assert.equal(fu.status, 200);
  assert.equal(fu.deal.followupOverdue, true);

  const finalOv = await req("GET", "admin/field/overview", null, admin);
  assert.ok(finalOv.totals.followupsOverdue >= 1);
  assert.ok(finalOv.pilotMetrics.wonCount >= 1);
  assert.ok(finalOv.pilotMetrics.nonConvertingVisitCostsKurus > 0);
  assert.ok(finalOv.pilotMetrics.totalAcquisitionCostPerSaleKurus >= finalOv.pilotMetrics.nonConvertingVisitCostsKurus);

  const db = new DatabaseSync(env.DB_PATH, { readOnly: true });
  try {
    assert.equal(db.prepare("SELECT COUNT(*) n FROM orders").get().n, 1, "Yinelenen ödeme ikinci sipariş yaratmamalı");
    assert.equal(db.prepare("SELECT COUNT(*) n FROM field_commission_entries").get().n, 1, "Yinelenen ödeme ikinci komisyon yaratmamalı");
    const commRow = db.prepare("SELECT * FROM field_commission_entries LIMIT 1").get();
    assert.equal(commRow.base_kind, "profit", "Yapılandırılan komisyon matrahı kullanılmalı");
  } finally {
    db.close();
  }
});
