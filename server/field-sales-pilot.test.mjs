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

  // 10) v8.10.0: Müşteri telefonu canlı demo QR paylaşımı, sürüm geri alma, sahadan aday ekleme, hafif senkron, OpenAI ses izni ve Stüdyo aktarımı
  const shareQr = await req("POST", `field/deals/${adaOrig.id}/demo-share`, {}, merveTok);
  assert.equal(shareQr.status, 200);
  assert.match(shareQr.qrSvg, /<svg/);
  const demoTok = shareQr.demoPublicUrl.split("/api/field/demo/")[1];
  const pubDemo = await fetch(`${base}/api/field/demo/${demoTok}`);
  assert.equal(pubDemo.status, 200);
  const pubHtml = await pubDemo.text();
  assert.match(pubHtml, /Ada Kahve/);
  assert.ok(!pubHtml.includes("demoSpentKurus"), "Herkese açık müşteri demosunda iç maliyet sızmamalı");

  // Sürüm geri alma (v1 → yeni v3, 0 ₺ ek maliyet)
  const adaBeforeRestore = await req("GET", `field/deals/${adaOrig.id}`, null, merveTok);
  const v1Rev = adaBeforeRestore.deal.revisions.find((r) => r.version === 1);
  assert.ok(v1Rev);
  const restored = await req("POST", `field/deals/${adaOrig.id}/revisions/${v1Rev.id}/restore`, {}, merveTok);
  assert.equal(restored.status, 200);
  assert.equal(restored.demoVersion, adaBeforeRestore.deal.demoVersion + 1);

  // Hafif senkron (knownDemoVersion eşleşince demoHtml tekrar gönderilmez)
  const lightSync = await req("GET", `field/sync?deal=${adaOrig.id}&knownDemoVersion=${restored.demoVersion}`, null, merveTok);
  assert.equal(lightSync.status, 200);
  assert.equal(lightSync.deal.demoHtmlUnchanged, true);
  assert.equal(lightSync.deal.demoHtml, undefined);

  // Sahadan yeni işletme ekleme + Harita bağlantısı + üstlenme
  const customP = await req("POST", "field/prospects", {
    businessName: "Moda Diş Kliniği", district: "Kadıköy Moda", category: "kafe-restoran",
    observation: "Kapıda randevu telefonu yazılı, online takvim yok", estimatedNeed: "Online randevu sitesi",
  }, merveTok);
  assert.equal(customP.status, 200);
  const pList = await req("GET", "field/prospects?q=Moda%20Di%C5%9F", null, merveTok);
  assert.ok(pList.prospects.some((p) => p.id === customP.id && p.mapsUrl.includes("google.com/maps")));

  // Gemini Live token kapısı: ses izni reddedilirse 403, onaylı ama anahtar yoksa 503
  await req("POST", `field/deals/${tightDeal.id}/voice-consent`, { status: "denied" }, merveTok);
  assert.equal((await req("POST", `field/deals/${tightDeal.id}/live-token`, {}, merveTok)).status, 403);
  await req("POST", `field/deals/${tightDeal.id}/voice-consent`, { status: "granted" }, merveTok);
  assert.equal((await req("POST", `field/deals/${tightDeal.id}/live-token`, {}, merveTok)).status, 503);

  // Yönetici önerilen maliyetler + ekip ekleme + Stüdyo aktarımı
  const admDet = await req("GET", `admin/field/deals/${adaOrig.id}`, null, admin);
  assert.ok(admDet.deal.economics?.suggestedCostsKurus?.ai >= 0);
  assert.ok(admDet.deal.studioProjectId, "Ön ödeme onayında Stüdyo projesi otomatik oluşturulmalı");
  const manualHandoff = await req("POST", `admin/field/deals/${adaOrig.id}/handoff-studio`, {}, admin);
  assert.equal(manualHandoff.status, 200);
  assert.equal(manualHandoff.studioProjectId, admDet.deal.studioProjectId);

  const teamUpd = await req("PUT", "admin/field/settings", {
    teams: [{ id: "istanbul-anadolu", name: "İstanbul Anadolu" }, { id: "istanbul-avrupa", name: "İstanbul Avrupa" }, { id: "izmir-ege", name: "İzmir & Ege" }],
  }, admin);
  assert.equal(teamUpd.status, 200);
  assert.ok(teamUpd.settings.teams.some((x) => x.id === "izmir-ege"));

  const db = new DatabaseSync(env.DB_PATH, { readOnly: true });
  try {
    assert.equal(db.prepare("SELECT COUNT(*) n FROM orders").get().n, 1, "Yinelenen ödeme ikinci sipariş yaratmamalı");
    assert.equal(db.prepare("SELECT COUNT(*) n FROM field_commission_entries").get().n, 1, "Yinelenen ödeme ikinci komisyon yaratmamalı");
    assert.equal(db.prepare("SELECT COUNT(*) n FROM apps WHERE id=?").get(admDet.deal.studioProjectId).n, 1, "Stüdyo projesi apps tablosunda kayıtlı olmalı");
    const commRow = db.prepare("SELECT * FROM field_commission_entries LIMIT 1").get();
    assert.equal(commRow.base_kind, "profit", "Yapılandırılan komisyon matrahı kullanılmalı");
  } finally {
    db.close();
  }
});

test("v8.10.0: ücretsiz demo aşamasında gerçek AI etkinse gpt-5.4-mini çağrılır ve 2. revizyonda mevcut HTML bağlam olarak verilir", async () => {
  const { registerFieldSales } = await import("./field-sales.mjs");
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT UNIQUE, name TEXT, password_hash TEXT, session_version INTEGER DEFAULT 1);
    CREATE TABLE server_settings(k TEXT PRIMARY KEY, v TEXT NOT NULL);
    CREATE TABLE apps(id TEXT PRIMARY KEY, owner_id TEXT, title TEXT, slug TEXT UNIQUE, description TEXT, category TEXT, emoji TEXT, color TEXT, html TEXT, prompt_log TEXT, status TEXT, created TEXT, updated TEXT);
    INSERT INTO users(id, email, name, password_hash) VALUES('u-rep', 'rep@test.local', 'Merve', 'x');
  `);
  const routes = new Map();
  const route = (m, p, fn) => routes.set(`${m} ${p}`, fn);
  const need = (ok, code, msg) => { if (!ok) { const e = new Error(msg); e.code = code; throw e; } };
  const calls = [], voiceCalls = [], fallbackCalls = [];
  registerFieldSales({
    db, route, need, HttpErr: Error,
    rid: (n = 8) => randomBytes(n).toString("hex").slice(0, n),
    hashPw: () => "h",
    isAdmin: () => false,
    billing: null,
    chat: async () => ({ text: "" }),
    aiReady: () => true,
    liveReady: () => true,
    createLiveToken: async input => { voiceCalls.push(input); return { provider: "gemini-live", model: "gemini-4-live", token: "auth_tokens/test-" + voiceCalls.length, wsUrl: "wss://generativelanguage.googleapis.com/ws/x" }; },
    realtimeReady: () => true,
    createRealtimeCall: async input => { fallbackCalls.push(input); return { provider: "openai-realtime", model: "gpt-realtime-2.1", sdp: "v=0\r\nm=audio 443 UDP/TLS/RTP/SAVPF 111" }; },
    chatForModel: async (messages, opts) => {
      calls.push({ model: opts.model, prompt: messages[0].content });
      const n = calls.length;
      return {
        text: `OZET: Özel web uygulaması v${n} hazır.\n\`\`\`html\n<!doctype html><html lang="tr"><body><h1>Klinik v${n}</h1><p>Özel randevu</p></body></html>\n\`\`\``,
      };
    },
    cfg: { api: "http://127.0.0.1" },
  });
  db.prepare("INSERT INTO field_reps(user_id, code, active) VALUES('u-rep', 'SAHA-99', 1)").run();
  const user = { id: "u-rep", email: "rep@test.local", name: "Merve" };
  const created = await routes.get("POST /api/field/deals")({ user, body: { customerName: "Pera Diş Kliniği", sector: "saglik" } });
  const r1 = await routes.get("POST /api/field/deals/:id/dot")({ user, params: { id: created.deal.id }, body: { message: "Online randevu sitesi yap", generateDemo: true } });
  assert.equal(r1.modelUsed, "gpt-5.4-mini");
  assert.match(r1.deal.demoHtml, /Klinik v1/);
  const r2 = await routes.get("POST /api/field/deals/:id/dot")({ user, params: { id: created.deal.id }, body: { message: "Üste WhatsApp randevu butonu ekle", generateDemo: true } });
  assert.equal(r2.modelUsed, "gpt-5.4-mini");
  assert.equal(r2.demoVersion, 2);
  assert.match(calls[1].prompt, /Klinik v1/, "2. revizyonda mevcut HTML taslağı modele verilerek artımlı güncelleme yapılmalı");
  const voiceBody = { voiceSessionId: "field-session-test", renewalId: "field-renewal-test", provider: "gemini" };
  const voice = (body = voiceBody, actor = user) => routes.get("POST /api/field/deals/:id/live-token")({ user: actor, params: { id: created.deal.id }, body });
  await assert.rejects(routes.get("POST /api/field/deals/:id/voice")({ user, params: { id: created.deal.id }, body: {} }), error => error.code === 403);
  await assert.rejects(voice(), error => error.code === 403);
  assert.equal(voiceCalls.length, 0);
  await routes.get("POST /api/field/deals/:id/voice-consent")({ user, params: { id: created.deal.id }, body: { status: "granted" } });
  await assert.rejects(voice({ ...voiceBody, provider: "openai" }), error => error.code === 400);
  const live = await voice();
  const repeated = await voice();
  assert.equal(live.provider, "gemini-live"); assert.equal(live.model, "gemini-4-live"); assert.equal(live.voiceQuota.used, 1);
  assert.equal(repeated.token, live.token); assert.equal(voiceCalls.length, 1);
  assert.equal(voiceCalls[0].user.id, user.id); assert.equal(voiceCalls[0].provider, "gemini");
  assert.ok(voiceCalls[0].signal instanceof AbortSignal);
  assert.deepEqual(voiceCalls[0].tools.map(item => item.name), ["saha_taslak_guncelle"]);
  assert.match(voiceCalls[0].instructions, /şirket içi maliyet/);
  assert.match(voiceCalls[0].instructions, /Adın Oti/);
  assert.match(voiceCalls[0].instructions, /asla ChatGPT/);
  // Gemini bağlanamazsa aynı görüşme oturumu OpenAI yedeğiyle açılır; kimlik kuralı ve araç aynıdır, kota iki kez düşmez.
  const fallback = await routes.get("POST /api/field/deals/:id/voice")({ user, params: { id: created.deal.id }, body: { sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111", voiceSessionId: voiceBody.voiceSessionId, renewalId: "field-renewal-fallback" } });
  assert.equal(fallback.provider, "openai-realtime"); assert.equal(fallbackCalls.length, 1);
  assert.equal(fallback.voiceQuota.used, 1);
  assert.deepEqual(fallbackCalls[0].tools.map(item => item.name), ["saha_taslak_guncelle"]);
  assert.match(fallbackCalls[0].instructions, /Adın Oti/);
  assert.match(fallbackCalls[0].instructions, /asla ChatGPT/);
  assert.doesNotMatch(fallbackCalls[0].instructions, /Gemini/);
  await routes.get("POST /api/field/deals/:id/voice-consent")({ user, params: { id: created.deal.id }, body: { status: "denied" } });
  await assert.rejects(voice(), error => error.code === 403);
  assert.equal(voiceCalls.length, 1, "revoked customer consent is checked before even replaying a cached SDP");

  db.close();
});

test("v9.4.0: autoDemo=true ile ilk demo v1 anında oluşur ve Kontrol Merkezi ?q= araması ekip ayrımını korur", async () => {
  const { registerFieldSales } = await import("./field-sales.mjs");
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT UNIQUE, name TEXT, password_hash TEXT, pass TEXT, email_verified INTEGER DEFAULT 1, role TEXT DEFAULT 'user', session_version INTEGER DEFAULT 1);
    CREATE TABLE server_settings(k TEXT PRIMARY KEY, v TEXT NOT NULL);
    CREATE TABLE orders(id TEXT PRIMARY KEY, user_id TEXT, title TEXT, summary TEXT, pack TEXT, amount INTEGER, status TEXT, notes TEXT, live_url TEXT, created TEXT, updated TEXT);
    CREATE TABLE apps(id TEXT PRIMARY KEY, owner_id TEXT, title TEXT, slug TEXT UNIQUE, description TEXT, category TEXT, emoji TEXT, color TEXT, html TEXT, prompt_log TEXT, status TEXT, created TEXT, updated TEXT);
    INSERT INTO users(id, email, name, password_hash, role) VALUES('u-adm', 'adm@test.local', 'Merkez', 'x', 'admin');
    INSERT INTO users(id, email, name, password_hash, role) VALUES('u-mgr', 'mgr@test.local', 'Ekip Yöneticisi', 'x', 'saha');
    INSERT INTO users(id, email, name, password_hash, role) VALUES('u-r1', 'r1@test.local', 'Merve', 'x', 'saha');
    INSERT INTO users(id, email, name, password_hash, role) VALUES('u-r2', 'r2@test.local', 'Kaan', 'x', 'saha');
  `);
  const routes = new Map();
  const route = (m, p, fn) => routes.set(`${m} ${p}`, fn);
  const need = (ok, code, msg) => { if (!ok) { const e = new Error(msg); e.code = code; throw e; } };
  registerFieldSales({
    db, route, need, HttpErr: Error,
    rid: (n = 8) => randomBytes(n).toString("hex").slice(0, n),
    hashPw: () => "h",
    isAdmin: (u) => u?.role === "admin",
    billing: null,
    chat: async () => ({ text: "" }),
    aiReady: () => false,
    cfg: { api: "http://127.0.0.1" },
  });
  db.prepare("INSERT INTO field_reps(user_id, code, team_id, role, active) VALUES('u-mgr', 'MGR-01', 'ekip-a', 'manager', 1)").run();
  db.prepare("INSERT INTO field_reps(user_id, code, team_id, role, active) VALUES('u-r1', 'SAHA-01', 'ekip-a', 'rep', 1)").run();
  db.prepare("INSERT INTO field_reps(user_id, code, team_id, role, active) VALUES('u-r2', 'SAHA-02', 'ekip-b', 'rep', 1)").run();

  const rep1 = { id: "u-r1", email: "r1@test.local", name: "Merve", role: "saha" };
  const rep2 = { id: "u-r2", email: "r2@test.local", name: "Kaan", role: "saha" };
  const mgr = { id: "u-mgr", email: "mgr@test.local", name: "Ekip Yöneticisi", role: "saha" };
  const adm = { id: "u-adm", email: "adm@test.local", name: "Merkez", role: "admin" };

  // autoDemo=true -> v1 demo + revizyon kaydı 0 TL maliyetle hemen oluşmalı
  const created1 = await routes.get("POST /api/field/deals")({
    user: rep1,
    body: { customerName: "Poyraz Kahve", sector: "restoran", templateId: "kafe-qr-menu", brief: "Soğuk kahve menüsü", autoDemo: true },
  });
  assert.equal(created1.deal.demoVersion, 1);
  assert.equal(created1.deal.stage, "demo");
  assert.equal(created1.deal.demoSpentKurus, 0);
  assert.ok(created1.deal.demoHtml.includes("Poyraz Kahve"));
  assert.equal(created1.deal.revisions.length, 1);

  await routes.get("POST /api/field/deals")({
    user: rep2,
    body: { customerName: "Poyraz Makine", sector: "sanayi", templateId: "sanayi-barkod-stok", autoDemo: true },
  });

  // Yönetici ?q=Poyraz tüm ekiplerde her iki kaydı da bulur
  const admRes = routes.get("GET /api/admin/field/overview")({
    user: adm,
    url: new URL("http://127.0.0.1/api/admin/field/overview?q=Poyraz"),
  });
  assert.equal(admRes.deals.length, 2);

  // Yönetici ?q=SAHA-02 temsilci koduyla yalnızca Kaan'ın kaydını bulur
  const admCodeRes = routes.get("GET /api/admin/field/overview")({
    user: adm,
    url: new URL("http://127.0.0.1/api/admin/field/overview?q=SAHA-02"),
  });
  assert.equal(admCodeRes.deals.length, 1);
  assert.equal(admCodeRes.deals[0].customerName, "Poyraz Makine");

  // Ekip yöneticisi (ekip-a) ?q=Poyraz ile yalnızca kendi ekibindeki Poyraz Kahve'yi görür
  const mgrRes = routes.get("GET /api/field/team/overview")({
    user: mgr,
    url: new URL("http://127.0.0.1/api/field/team/overview?q=Poyraz"),
  });
  assert.equal(mgrRes.deals.length, 1);
  assert.equal(mgrRes.deals[0].customerName, "Poyraz Kahve");

  db.close();
});

test("v9.5.0: 8 sektör katmanı, 6 premium vitrin (Oto Parça AI), Keşfet içe aktarım yetkisi, Görselden Üret ve SSRF korumalı URL stil klonlama", async () => {
  const { registerFieldSales } = await import("./field-sales.mjs");
  const { SECTOR_USAGE_PLAYBOOKS, PREMIUM_SHOWCASES, PREMIUM_DESIGN_PRINCIPLES, renderPremiumShowcase } = await import("./field-sales-premium.mjs");

  assert.equal(SECTOR_USAGE_PLAYBOOKS.length, 8);
  for (const sec of SECTOR_USAGE_PLAYBOOKS) {
    assert.equal(sec.layers.length, 4, `${sec.id} 4 kullanım katmanı içermeli`);
    assert.ok(sec.painPoints.length >= 2);
    assert.ok(sec.discoveryQuestions.length >= 2);
  }
  assert.equal(PREMIUM_SHOWCASES.length, 6);
  assert.equal(PREMIUM_DESIGN_PRINCIPLES.length, 5);

  // Amiral gemisi Oto Yedek Parça AI Asistanı kontrolü
  const otoHtml = renderPremiumShowcase({ customer_name: "Anadolu Oto Parça", brand_colors: "#ea580c", brief: "Sanayi B2B" }, "premium-oto-parca-ai", { version: 1 }).html;
  assert.match(otoHtml, /Anadolu Oto Parça/);
  assert.match(otoHtml, /Yapay Zekâ Parça Asistanı/i);
  assert.match(otoHtml, /OEM|Şasi/i);
  assert.match(otoHtml, /Orijinal/);
  assert.match(otoHtml, /Muadil/);
  assert.match(otoHtml, /WhatsApp/i);

  // Diğer 5 premium vitrin de geçerli etkileşimli HTML üretmeli
  for (const sc of PREMIUM_SHOWCASES) {
    const out = renderPremiumShowcase({ customer_name: "Test Marka", brand_colors: sc.accentDefault }, sc.id, { version: 1 });
    assert.ok(out.html.includes("<!doctype html>"), `${sc.id} HTML5 olmalı`);
    assert.ok(out.html.includes("Test Marka"), `${sc.id} müşteri adını yansıtmalı`);
    assert.ok(out.html.includes("<script>"), `${sc.id} etkileşimli JS içermeli`);
  }

  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT UNIQUE, name TEXT, password_hash TEXT, pass TEXT, email_verified INTEGER DEFAULT 1, role TEXT DEFAULT 'user', session_version INTEGER DEFAULT 1);
    CREATE TABLE server_settings(k TEXT PRIMARY KEY, v TEXT NOT NULL);
    CREATE TABLE orders(id TEXT PRIMARY KEY, user_id TEXT, title TEXT, summary TEXT, pack TEXT, amount INTEGER, status TEXT, notes TEXT, live_url TEXT, created TEXT, updated TEXT);
    CREATE TABLE apps(id TEXT PRIMARY KEY, owner_id TEXT, title TEXT, slug TEXT UNIQUE, description TEXT, category TEXT, emoji TEXT, color TEXT, html TEXT, prompt_log TEXT, status TEXT, listed INTEGER DEFAULT 1, downloads INTEGER DEFAULT 0, opens INTEGER DEFAULT 0, created TEXT, updated TEXT);
    INSERT INTO users(id, email, name, password_hash, role) VALUES('u-r1', 'r1@test.local', 'Merve', 'x', 'saha');
    INSERT INTO users(id, email, name, password_hash, role) VALUES('u-other', 'other@test.local', 'Diğer', 'x', 'user');
    INSERT INTO apps(id, owner_id, title, slug, description, category, emoji, color, html, status, listed, downloads, updated)
      VALUES('app-pub-1', 'u-other', 'Keşfet Oto Katalog', 'oto-katalog', 'Herkese açık oto katalog', 'sanayi', '🚗', '#ea580c', '<!doctype html><html><body><h1>Keşfet Oto Katalog</h1><p>Canlı açık uygulama içeriği</p></body></html>', 'published', 1, 42, '2026-12-16');
    INSERT INTO apps(id, owner_id, title, slug, description, category, emoji, color, html, status, listed, downloads, updated)
      VALUES('app-priv-1', 'u-other', 'Gizli Müşteri Taslağı', 'gizli-taslak', 'Başkasına ait gizli', 'ozel', '🔒', '#111827', '<!doctype html><html><body><h1>Gizli Taslak İçeriği</h1><p>Asla sızmamalı</p></body></html>', 'draft', 0, 0, '2026-12-16');
    INSERT INTO apps(id, owner_id, title, slug, description, category, emoji, color, html, status, listed, downloads, updated)
      VALUES('app-own-1', 'u-r1', 'Merve Kendi Taslağı', 'merve-taslak', 'Kendi taslağı', 'kafe', '☕', '#0f4c81', '<!doctype html><html><body><h1>Merve Özel Taslak</h1><p>Kendi uygulaması</p></body></html>', 'draft', 0, 0, '2026-12-16');
  `);

  const routes = new Map();
  const route = (m, p, fn) => routes.set(`${m} ${p}`, fn);
  class TestHttpErr extends Error {
    constructor(code, msg) { super(msg); this.code = code; }
  }
  const need = (ok, code, msg) => { if (!ok) throw new TestHttpErr(code, msg); };

  const aiCalls = [];
  const fetchRefCalls = [];
  let aiEnabled = true;

  registerFieldSales({
    db, route, need, HttpErr: TestHttpErr,
    rid: (n = 8) => randomBytes(n).toString("hex").slice(0, n),
    hashPw: () => "h",
    isAdmin: () => false,
    billing: null,
    chatForModel: async (msgs, opts) => {
      aiCalls.push({ msgs, opts });
      return { text: "OZET: Referans stile göre canlı demo üretildi.\n```html\n<!doctype html><html><body><h1>AI Üretimi Özel Tasarım</h1></body></html>\n```" };
    },
    aiReady: () => aiEnabled,
    fetchReferenceFn: async (targetUrl) => {
      fetchRefCalls.push(targetUrl);
      return {
        url: targetUrl,
        title: "Lider Oto Yedek Parça A.Ş.",
        description: "Tüm binek ve ticari araçlar için hızlı oto yedek parça tedarik merkezi.",
        palette: ["#ea580c", "#0f172a", "#f8fafc"],
        fonts: ["Inter", "Space Grotesk"],
        sections: ["OEM & Şasi Sorgulama", "Hızlı Motor Parçaları", "Usta B2B Sipariş"],
        links: ["Katalog", "Kampanyalar", "İletişim"],
      };
    },
    cfg: { api: "http://127.0.0.1" },
  });
  db.prepare("INSERT INTO field_reps(user_id, code, team_id, role, active) VALUES('u-r1', 'SAHA-01', 'ekip-a', 'rep', 1)").run();
  const rep1 = { id: "u-r1", email: "r1@test.local", name: "Merve", role: "saha" };

  // 1) /api/field/me ve /api/field/templates yeni koleksiyonları dönmeli, 10 şablon korunmalı
  const me = routes.get("GET /api/field/me")({ user: rep1 });
  assert.equal(me.templates.length, 10);
  assert.equal(me.premiumShowcases.length, 6);
  assert.equal(me.sectorPlaybooks.length, 8);
  assert.equal(me.designPrinciples.length, 5);
  const tpls = routes.get("GET /api/field/templates")({ user: rep1 });
  assert.equal(tpls.templates.length, 10);
  assert.equal(tpls.premiumShowcases.length, 6);
  assert.ok(tpls.premiumShowcases[0].offlineHtml.includes("<!doctype html>"));

  // 2) Premium Oto Parça AI ile yeni görüşme açılışı (autoDemo=true)
  const created = await routes.get("POST /api/field/deals")({
    user: rep1,
    body: { customerName: "İkitelli Oto Parça", sector: "sanayi", templateId: "premium-oto-parca-ai", autoDemo: true },
  });
  assert.equal(created.deal.demoVersion, 1);
  assert.equal(created.deal.templateId, "premium-oto-parca-ai");
  assert.match(created.deal.demoHtml, /İkitelli Oto Parça/);
  assert.match(created.deal.demoHtml, /Yapay Zekâ Parça Asistanı/);

  // 3) Keşfet listeleme ve içe aktarım yetki izolasyonu
  const disc = routes.get("GET /api/field/discover")({ user: rep1, url: new URL("http://127.0.0.1/api/field/discover") });
  const discIds = disc.apps.map((a) => a.id);
  assert.ok(discIds.includes("app-pub-1"), "Herkese açık Keşfet uygulaması listelenmeli");
  assert.ok(discIds.includes("app-own-1"), "Temsilcinin kendi taslağı listelenmeli");
  assert.ok(!discIds.includes("app-priv-1"), "Başkasına ait gizli taslak ASLA listelenmemeli");

  // Gizli başkasının uygulamasını içeri alma girişimi 403 ile reddedilmeli
  assert.throws(() => routes.get("POST /api/field/deals/:id/import-discover")({
    user: rep1, params: { id: created.deal.id }, body: { appId: "app-priv-1" },
  }), (e) => e.code === 403);

  // Herkese açık Keşfet uygulamasını içeri alma 0 TL ve aynı taslakta v2 olmalı
  const imp = routes.get("POST /api/field/deals/:id/import-discover")({
    user: rep1, params: { id: created.deal.id }, body: { appId: "app-pub-1" },
  });
  assert.equal(imp.demoVersion, 2);
  assert.equal(imp.deal.demoSpentKurus, 0);
  assert.match(imp.deal.demoHtml, /Keşfet Oto Katalog/);

  // 4) Görselden Üret: geçersiz MIME 400 ile reddedilmeli, geçerli PNG multimodal Vision çağrısı yapmalı
  await assert.rejects(() => routes.get("POST /api/field/deals/:id/from-image")({
    user: rep1, params: { id: created.deal.id }, body: { imageDataUrl: "data:text/plain;base64,SGVsbG8gd29ybGQgMTIzNDU2Nzg5MA==" },
  }), (e) => e.code === 400);

  const tinyPng = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  const fromImg = await routes.get("POST /api/field/deals/:id/from-image")({
    user: rep1, params: { id: created.deal.id },
    body: { imageDataUrl: tinyPng, fileName: "katalog.png", instruction: "Fren kataloğu düzeni kur" },
  });
  assert.equal(fromImg.demoVersion, 3);
  assert.ok(Array.isArray(aiCalls[0].msgs[0].content), "Vision API çoklu ortam (image_url) dizisi göndermeli");
  assert.equal(aiCalls[0].msgs[0].content[1].type, "image_url");
  assert.match(fromImg.deal.demoHtml, /AI Üretimi Özel Tasarım/);

  // 5) Web Sitesinden Stil Klonla: SSRF yerel adresler 400 ile engellenmeli
  for (const bad of ["http://127.0.0.1/admin", "http://localhost:3000", "http://192.168.1.10/panel", "ftp://ornek.com"]) {
    await assert.rejects(() => routes.get("POST /api/field/deals/:id/from-url")({
      user: rep1, params: { id: created.deal.id }, body: { url: bad },
    }), (e) => e.code === 400, `${bad} SSRF korumasıyla 400 dönmeli`);
  }
  assert.equal(fetchRefCalls.length, 0, "Engellenen yerel adreslerde dış istek yapılmamalı");

  // Geçerli genel site analizi (yerel fallback moduyla da çıkarılan gerçek renk ve bölümler uygulanmalı)
  aiEnabled = false;
  const origColor = fromImg.deal.brandColors;
  const fromUrl = await routes.get("POST /api/field/deals/:id/from-url")({
    user: rep1, params: { id: created.deal.id },
    body: { url: "ornekoto.com.tr", instruction: "Stok arama ekle" },
  });
  assert.equal(fromUrl.demoVersion, 4);
  assert.equal(fetchRefCalls.length, 1);
  assert.deepEqual(fromUrl.reference.palette, ["#ea580c", "#0f172a", "#f8fafc"]);
  assert.match(fromUrl.deal.demoHtml, /#ea580c/);
  assert.match(fromUrl.deal.demoHtml, /OEM &amp; Şasi Sorgulama/);
  assert.match(fromUrl.deal.demoHtml, /İkitelli Oto Parça/);
  assert.equal(fromUrl.deal.brandColors, origColor, "URL stil klonu mevcut teklif marka rengini sessizce bozmamalı");

  db.close();
});



