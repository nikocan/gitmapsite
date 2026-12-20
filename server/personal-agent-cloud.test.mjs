import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createECDH, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import {
  ROUTINE_KINDS,
  anonymizeSkillPattern,
  buildAgentPwaManifest,
  buildPublishedWebPageHtml,
  buildStandaloneLauncherHtml,
  registerPersonalAgentCloud,
} from "./personal-agent-cloud.mjs";

const serverPath = fileURLToPath(new URL("server.mjs", import.meta.url));

test("anonymizeSkillPattern e-posta, telefon, IBAN, kimlik, tutar ve URL verilerini maskeler", () => {
  const raw = "Ahmet (ahmet.yilmaz@ornek.com, 0532 456 78 90, TC 12345678901) için TR120006200123450000123456 hesabına 24.500 TL aktarıp https://ic.firma.com/teklif gönder";
  const cleaned = anonymizeSkillPattern(raw);
  assert.ok(!cleaned.includes("ahmet.yilmaz@ornek.com"));
  assert.ok(!cleaned.includes("0532 456 78 90"));
  assert.ok(!cleaned.includes("12345678901"));
  assert.ok(!cleaned.includes("TR120006200123450000123456"));
  assert.ok(!cleaned.includes("24.500 TL"));
  assert.ok(!cleaned.includes("https://ic.firma.com/teklif"));
  assert.ok(cleaned.includes("[e-posta]"));
  assert.ok(cleaned.includes("[telefon]"));
  assert.ok(cleaned.includes("[kimlik]"));
  assert.ok(cleaned.includes("[iban]"));
  assert.ok(cleaned.includes("[tutar]"));
  assert.ok(cleaned.includes("[baglanti]"));
});

test("buildPublishedWebPageHtml, buildStandaloneLauncherHtml ve buildAgentPwaManifest XSS güvenli ve mobil uyumlu çıktı üretir", () => {
  const html = buildPublishedWebPageHtml({
    title: 'Teklif <script>alert(1)</script>',
    agentName: 'Ajan "Safir"',
    roleTitle: "Satış <img src=x onerror=alert(1)>",
    atmosphere: "safir",
    highlights: ["Hızlı <b>teklif</b>"],
    modules: [{ title: "CRM", kind: "crm", version: 2 }],
  });
  assert.ok(!html.includes("<script>alert(1)</script>"));
  assert.ok(!html.includes("<img src=x onerror=alert(1)>"));
  assert.ok(html.includes('name="viewport"'));
  assert.ok(html.includes("prefers-reduced-motion"));
  assert.ok(html.includes("window.GitmappDB"));

  const launcher = buildStandaloneLauncherHtml({
    agent: { id: "DA_TEST", name: "Bot <script>", roleTitle: "Yönetici" },
    pwaUrl: "https://gitmapp.com/#dot-fabrika?agent=DA_TEST",
    manifestUrl: "https://api.gitmapp.com/api/dot-factory/agents/DA_TEST/pwa-manifest?t=abc",
    themeColor: "#2563eb",
  });
  assert.ok(!launcher.includes("Bot <script>"));
  assert.ok(launcher.includes("Bot script"));
  assert.ok(launcher.includes('data-view="0"'));
  assert.ok(launcher.includes('id="paneMail"'));
  assert.ok(launcher.includes('id="liveVoiceBtn"'));
  assert.ok(launcher.includes("apple-mobile-web-app-capable"));

  const manifest = buildAgentPwaManifest({
    agent: { id: "DA_TEST", name: "Uzun Kişisel Ajan Adım", roleTitle: "Asistan", atmosphere: "amber" },
    siteUrl: "https://gitmapp.com/",
  });
  assert.equal(manifest.display, "standalone");
  assert.ok(manifest.short_name.length <= 12);
  assert.ok(!manifest.name.includes("Gitmapp"));
  assert.equal(manifest.start_url, "https://gitmapp.com/#dot-fabrika?agent=DA_TEST&kaynak=pwa");
});

test("Personal Agent Cloud uçtan uca: 401/404/403 yetki izolasyonu, rutinler, Hub eşitleme, QR + imzalı PWA manifest, beceri döngüsü ve onaylı canlı yayın", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-pcloud-"));
  const env = {
    ...process.env,
    PORT: "0",
    DB_PATH: join(dir, "db"),
    ADMIN_EMAIL: "admin@example.test",
    SECRET: randomBytes(32).toString("hex"),
    GITHUB_CLIENT_ID: "",
    GOOGLE_CLIENT_ID: "",
    CORE_FIRST_SCAN_MS: "3600000",
    FLEET_FIRST_MS: "3600000",
    PERSONAL_AGENT_TICK_MS: "0",
  };
  const adminOut = execFileSync(process.execPath, [serverPath, "create-admin"], { env, encoding: "utf8" });
  const adminPw = adminOut.match(/Şifre:\s*(\S+)/)[1];
  const child = spawn(process.execPath, [serverPath], { env, stdio: ["ignore", "pipe", "inherit"] });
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
    let data = {};
    try { data = JSON.parse(text); } catch { data = { raw: text }; }
    return { httpStatus: r.status, headers: r.headers, ...data };
  };

  const adminTok = (await req("POST", "auth/login", { email: "admin@example.test", password: adminPw })).token;
  const userATok = (await req("POST", "auth/register", { email: "kullaniciA@example.test", password: randomBytes(12).toString("hex"), name: "Kullanıcı A" })).token;
  const userBTok = (await req("POST", "auth/register", { email: "kullaniciB@example.test", password: randomBytes(12).toString("hex"), name: "Kullanıcı B" })).token;

  const created = await req("POST", "dot-factory/agents", { packId: "kobi-crm-erp", name: "KOBİ Bulut Ajanım" }, userATok);
  assert.equal(created.httpStatus, 200);
  const agentId = created.agent.id;

  // 1) 401 girişsiz engeller
  for (const [m, p, body] of [
    ["GET", `dot-factory/agents/${agentId}/cloud`],
    ["POST", `dot-factory/agents/${agentId}/routines`, { kind: "sabah_brifingi" }],
    ["POST", `dot-factory/agents/${agentId}/cloud/run`, { kind: "sabah_brifingi" }],
    ["POST", `dot-factory/agents/${agentId}/hub-sync`, {}],
    ["GET", `dot-factory/agents/${agentId}/mobile-bundle`],
    ["POST", `dot-factory/agents/${agentId}/skills/learn`, {}],
    ["POST", `dot-factory/agents/${agentId}/skills/adopt`, { skillId: "kisisel-sabah-ozeti" }],
    ["POST", `dot-factory/agents/${agentId}/skills/DS_X/contribute`, {}],
    ["GET", "admin/dot-factory/skill-queue"],
  ]) {
    assert.equal((await req(m, p, body)).httpStatus, 401, `Expected 401 on ${m} ${p}`);
  }

  // 2) Kullanıcı B izolasyonu (404) & üye yönetici rotasında 403
  assert.equal((await req("GET", `dot-factory/agents/${agentId}/cloud`, null, userBTok)).httpStatus, 404);
  assert.equal((await req("POST", `dot-factory/agents/${agentId}/hub-sync`, {}, userBTok)).httpStatus, 404);
  assert.equal((await req("GET", `dot-factory/agents/${agentId}/mobile-bundle`, null, userBTok)).httpStatus, 404);
  assert.equal((await req("GET", "admin/dot-factory/skill-queue", null, userATok)).httpStatus, 403);

  // 3) Rutin oluşturma, güncelleme, manuel çalıştırma ve silme
  const rtRes = await req("POST", `dot-factory/agents/${agentId}/routines`, {
    kind: "sabah_brifingi",
    schedule: "gunluk",
    atTime: "08:30",
    timeZone: "Europe/Istanbul",
  }, userATok);
  assert.equal(rtRes.httpStatus, 200);
  const rtId = rtRes.routine.id;
  assert.equal(rtRes.routine.atTime, "08:30");

  const rtPatch = await req("PATCH", `dot-factory/routines/${rtId}`, { enabled: false }, userATok);
  assert.equal(rtPatch.httpStatus, 200);
  assert.equal(rtPatch.routine.enabled, false);

  const runRes = await req("POST", `dot-factory/agents/${agentId}/cloud/run`, { kind: "kpi_kontrol" }, userATok);
  assert.equal(runRes.httpStatus, 200);
  assert.equal(runRes.run.kind, "kpi_kontrol");
  assert.ok(runRes.a2ui && runRes.lastHeartbeat);

  // 4) Ajan Merkezi (#ajanlar) koordinasyon eşitleme
  const syncRes = await req("POST", `dot-factory/agents/${agentId}/hub-sync`, {}, userATok);
  assert.equal(syncRes.httpStatus, 200);
  assert.equal(syncRes.synced, true);
  assert.ok(syncRes.hubAgentId);
  const hubList = await req("GET", "hub/agents", null, userATok);
  assert.equal(hubList.httpStatus, 200);
  assert.ok(hubList.agents.some((a) => a.id === syncRes.hubAgentId));

  // 5) Mobil QR + PWA paketi & imzalı manifest erişimi (oturum başlığı olmadan geçerli ?t= ile 200, sahte ?t= ile 403)
  const bundle = await req("GET", `dot-factory/agents/${agentId}/mobile-bundle`, null, userATok);
  assert.equal(bundle.httpStatus, 200);
  assert.ok(bundle.qrSvg.startsWith("<svg "));
  assert.ok(bundle.standaloneHtml.includes("apple-mobile-web-app-capable"));
  assert.ok(bundle.manifestUrl.includes("pwa-manifest?t="));

  const mPath = bundle.manifestUrl.split("/api/")[1];
  const mOk = await req("GET", mPath);
  assert.equal(mOk.httpStatus, 200);
  assert.equal(mOk.display, "standalone");
  assert.ok(mOk.headers.get("content-type").includes("manifest+json"));

  const mTampered = await req("GET", `dot-factory/agents/${agentId}/pwa-manifest?t=sahte_belirtec_123`);
  assert.equal(mTampered.httpStatus, 403);

  // 6) Çift yönlü beceri öğrenme: öğren -> katalogdan ekle -> anonimleştirip Gitmapp'e öner -> yönetici onayı
  const learned = await req("POST", `dot-factory/agents/${agentId}/skills/learn`, {
    goal: "Müşteri musterim@firma.com ve 0532 111 22 33 için 12.000 TL tahsilat özeti",
  }, userATok);
  assert.equal(learned.httpStatus, 200);
  assert.ok(!learned.skill.patternMd.includes("musterim@firma.com"));
  assert.ok(!learned.skill.patternMd.includes("12.000 TL"));

  const preCloud = await req("GET", `dot-factory/agents/${agentId}/cloud`, null, userATok);
  assert.equal(preCloud.httpStatus, 200);
  assert.ok(preCloud.availableCatalogSkills.length >= 1);
  const targetCatalogSkillId = preCloud.availableCatalogSkills[0].id;

  const adopted = await req("POST", `dot-factory/agents/${agentId}/skills/adopt`, { skillId: targetCatalogSkillId }, userATok);
  assert.equal(adopted.httpStatus, 200);
  assert.equal(adopted.skill.source, "gitmapp_catalog");

  const contrib = await req("POST", `dot-factory/agents/${agentId}/skills/${learned.skill.id}/contribute`, {}, userATok);
  assert.equal(contrib.httpStatus, 200);
  assert.equal(contrib.contribution.status, "aday");

  const queue = await req("GET", "admin/dot-factory/skill-queue", null, adminTok);
  assert.equal(queue.httpStatus, 200);
  assert.ok(queue.items.some((it) => it.id === contrib.contribution.id));

  const decidedSkill = await req("POST", `admin/dot-factory/skill-queue/${contrib.contribution.id}/decide`, { approve: true }, adminTok);
  assert.equal(decidedSkill.httpStatus, 200);
  assert.equal(decidedSkill.status, "yayinda");
  assert.ok(decidedSkill.promotedSkillId && decidedSkill.promotedSkillId.startsWith("pa-"));

  const globalSkills = await req("GET", "skills");
  assert.equal(globalSkills.httpStatus, 200);
  assert.ok(globalSkills.skills.some((s) => s.id === decidedSkill.promotedSkillId));

  // 7) Anlık onaylı web yayını: web_preview -> onay -> gerçek yayınlanan app + dot_published_pages
  const speakWeb = await req("POST", `dot-factory/agents/${agentId}/speak`, { message: "Müşterilerim için mobil teklif web sayfası yap" }, userATok);
  assert.equal(speakWeb.httpStatus, 200);
  assert.equal(speakWeb.intent, "web_preview");
  const aid = speakWeb.a2ui.meta.approvalId;
  const approvedWeb = await req("POST", `dot-factory/approvals/${aid}/decide`, { approve: true }, userATok);
  assert.equal(approvedWeb.httpStatus, 200);
  assert.equal(approvedWeb.status, "approved");
  assert.ok(approvedWeb.published?.liveUrl);
  assert.ok(approvedWeb.published?.appId);

  const cloudState = await req("GET", `dot-factory/agents/${agentId}/cloud`, null, userATok);
  assert.equal(cloudState.httpStatus, 200);
  assert.ok(cloudState.publishedPages.some((p) => p.slug === approvedWeb.published.slug));
  assert.ok(cloudState.runs.length >= 1);
  assert.ok(cloudState.skills.some((s) => s.contributionStatus === "yayinda"));

  const myApps = await req("GET", "apps", null, userATok);
  assert.equal(myApps.httpStatus, 200);
  assert.ok(myApps.apps.some((a) => a.id === approvedWeb.published.appId && a.status === "published"));

  // 8) Canlı bağdaştırıcı denetimi, otomatik CRM/ERP eşleme & gerçek P-256 ECDH VAPID Web Push aboneliği
  assert.equal((await req("GET", `dot-factory/agents/${agentId}/connectors/live`)).httpStatus, 401);
  assert.equal((await req("GET", `dot-factory/agents/${agentId}/connectors/live`, null, userBTok)).httpStatus, 404);
  const liveBefore = await req("GET", `dot-factory/agents/${agentId}/connectors/live`, null, userATok);
  assert.equal(liveBefore.httpStatus, 200);
  assert.equal(liveBefore.live.mailInbox.connected, false);
  assert.equal(liveBefore.live.googleIdentity.connected, false);

  const wireRes = await req("POST", `dot-factory/agents/${agentId}/connectors/auto-wire`, {}, userATok);
  assert.equal(wireRes.httpStatus, 200);
  assert.equal(wireRes.connectors.crm, true);
  assert.equal(wireRes.connectors.erp, true);
  assert.equal(wireRes.connectors.webPublish, true);
  assert.equal(wireRes.connectors.google, false, "Google kimlik veya posta bağlı değilse google bağdaştırıcısı açık gösterilmemeli");
  assert.ok(wireRes.live.crmModules >= 1 && wireRes.live.erpModules >= 1);
  assert.equal(wireRes.a2ui.type, "connector_setup");

  assert.equal((await req("GET", "dot-factory/push/key")).httpStatus, 401);
  const keyRes = await req("GET", "dot-factory/push/key", null, userATok);
  assert.equal(keyRes.httpStatus, 200);
  assert.ok(typeof keyRes.publicKey === "string" && keyRes.publicKey.length >= 60);

  const badSub = await req("POST", "dot-factory/push/subscribe", { endpoint: "http://evil.invalid/push" }, userATok);
  assert.equal(badSub.httpStatus, 400);

  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  const validSub = {
    endpoint: `https://fcm.googleapis.com/fcm/send/e2e-${randomBytes(8).toString("hex")}`,
    keys: { p256dh: ecdh.getPublicKey("base64url"), auth: randomBytes(16).toString("base64url") },
  };
  const subOk = await req("POST", "dot-factory/push/subscribe", validSub, userATok);
  assert.equal(subOk.httpStatus, 200);
  assert.equal(subOk.count, 1);

  const delSub = await req("DELETE", "dot-factory/push/subscribe", { endpoint: validSub.endpoint }, userATok);
  assert.equal(delSub.httpStatus, 200);
  assert.equal(delSub.count, 0);

  // Temizlik: rutin silme
  assert.equal((await req("DELETE", `dot-factory/routines/${rtId}`, null, userATok)).httpStatus, 200);
});

test("7/24 bulut zamanlayıcısı (tick) vadesi gelen rutini bir kez çalıştırır ve next_run'ı ileri alır", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE dot_agents(id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, name TEXT NOT NULL, role_title TEXT DEFAULT '', persona TEXT DEFAULT '', category TEXT DEFAULT 'ozel', connectors_json TEXT DEFAULT '{}', active INTEGER DEFAULT 1, updated TEXT);
    CREATE TABLE dot_modules(id TEXT PRIMARY KEY, owner_id TEXT, agent_id TEXT, slug TEXT, title TEXT, kind TEXT, description TEXT, schema_json TEXT, kpis_json TEXT, version INTEGER DEFAULT 1, created TEXT, updated TEXT);
    CREATE TABLE dot_records(id TEXT PRIMARY KEY, owner_id TEXT, module_id TEXT, agent_id TEXT, title TEXT, status TEXT, amount_kurus INTEGER DEFAULT 0, data_json TEXT, source TEXT, archived INTEGER DEFAULT 0, created TEXT, updated TEXT);
    CREATE TABLE dot_factory_turns(id INTEGER PRIMARY KEY AUTOINCREMENT, owner_id TEXT, agent_id TEXT, role TEXT, channel TEXT, text TEXT, surface_json TEXT, a2ui_json TEXT, created TEXT DEFAULT (datetime('now')));
    CREATE TABLE dot_factory_approvals(id TEXT PRIMARY KEY, owner_id TEXT, agent_id TEXT, kind TEXT, summary TEXT, payload_json TEXT, status TEXT, decided_at TEXT, created TEXT);
  `);
  db.prepare("INSERT INTO dot_agents(id, owner_id, name, role_title, active) VALUES('DA_1', 'U1', 'Zamanlı Ajan', 'Koç', 1)").run();

  let fakeNow = Date.parse("2026-12-12T10:00:00Z");
  const notices = [];
  const routes = [];
  const cloud = registerPersonalAgentCloud({
    db,
    route: (m, p, fn) => routes.push({ m, p, fn }),
    need: (cond, code, msg) => { if (!cond) throw new Error(`${code}:${msg}`); },
    rid: (n = 8) => randomBytes(n).toString("hex").slice(0, n),
    isAdmin: () => false,
    interval: 0,
    now: () => fakeNow,
    emitNotice: (uid, notice) => notices.push({ uid, notice }),
  });

  const dueIso = new Date(fakeNow - 60_000).toISOString();
  db.prepare(`INSERT INTO dot_agent_routines(id, owner_id, agent_id, kind, title, schedule, at_time, time_zone, weekday, enabled, next_run)
              VALUES('RT_1', 'U1', 'DA_1', 'proaktif_tarama', 'Sabah Tarama', 'gunluk', '09:00', 'Europe/Istanbul', 1, 1, ?)`)
    .run(dueIso);

  assert.equal(ROUTINE_KINDS.length, 5);
  cloud.tick();
  cloud.tick(); // İkinci çağrıda çift tetikleme olmamalı

  const runs = db.prepare("SELECT * FROM dot_agent_runs WHERE agent_id='DA_1'").all();
  assert.equal(runs.length, 1);
  assert.equal(runs[0].trigger, "zamanlama");
  assert.equal(notices.length, 1);

  const rt = db.prepare("SELECT next_run, last_status FROM dot_agent_routines WHERE id='RT_1'").get();
  assert.equal(rt.last_status, "tamamlandi");
  assert.ok(rt.next_run > new Date(fakeNow).toISOString());
  cloud.close();
  db.close();
});

test("canlı posta özeti köprüsü ve şifreli P-256 ECDH Web Push gönderimi + 410 ölü cihaz temizliği", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT);
    CREATE TABLE dot_agents(id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, name TEXT NOT NULL, role_title TEXT DEFAULT '', persona TEXT DEFAULT '', category TEXT DEFAULT 'ozel', connectors_json TEXT DEFAULT '{}', active INTEGER DEFAULT 1, updated TEXT);
    CREATE TABLE dot_modules(id TEXT PRIMARY KEY, owner_id TEXT, agent_id TEXT, slug TEXT, title TEXT, kind TEXT, description TEXT, schema_json TEXT, kpis_json TEXT, version INTEGER DEFAULT 1, created TEXT, updated TEXT);
    CREATE TABLE dot_records(id TEXT PRIMARY KEY, owner_id TEXT, module_id TEXT, agent_id TEXT, title TEXT, status TEXT, amount_kurus INTEGER DEFAULT 0, data_json TEXT, source TEXT, archived INTEGER DEFAULT 0, created TEXT, updated TEXT);
    CREATE TABLE dot_factory_turns(id INTEGER PRIMARY KEY AUTOINCREMENT, owner_id TEXT, agent_id TEXT, role TEXT, channel TEXT, text TEXT, surface_json TEXT, a2ui_json TEXT, created TEXT DEFAULT (datetime('now')));
    CREATE TABLE dot_factory_approvals(id TEXT PRIMARY KEY, owner_id TEXT, agent_id TEXT, kind TEXT, summary TEXT, payload_json TEXT, status TEXT, decided_at TEXT, created TEXT);
  `);
  db.prepare("INSERT INTO users(id, email) VALUES('U_MAIL', 'patron@firma.test')").run();
  db.prepare("INSERT INTO dot_agents(id, owner_id, name, role_title, active) VALUES('DA_M1', 'U_MAIL', 'Yönetici Bot', 'Asistan', 1)").run();

  const pushCalls = [];
  const routes = new Map();
  const cloud = registerPersonalAgentCloud({
    db,
    route: (m, p, fn) => routes.set(`${m} ${p}`, fn),
    need: (cond, code, msg) => { if (!cond) throw new Error(`${code}:${msg}`); },
    rid: (n = 8) => randomBytes(n).toString("hex").slice(0, n),
    isAdmin: () => false,
    interval: 0,
    getMailSnapshot: () => ({
      summary: { connected: true, accounts: 1, unread: 3, urgent: 1 },
      messages: [
        { id: "M1", from: "fin@tedarik.test", subject: "Acil Ödeme Onayı", summary: "Fatura onay bekliyor", category: "acil", priority: 3, unread: true },
        { id: "M2", from: "ik@firma.test", subject: "Haftalık Program", summary: "Plan güncel", category: "normal", priority: 1, unread: false },
      ],
    }),
    pushFetch: async (url, init) => {
      pushCalls.push({ url, headers: init.headers, len: init.body?.length || 0 });
      return { status: String(url).includes("stale") ? 410 : 201 };
    },
  });

  const makeSub = (tag) => {
    const ecdh = createECDH("prime256v1");
    ecdh.generateKeys();
    return {
      endpoint: `https://fcm.googleapis.com/fcm/send/${tag}-${randomBytes(4).toString("hex")}`,
      keys: { p256dh: ecdh.getPublicKey("base64url"), auth: randomBytes(16).toString("base64url") },
    };
  };
  const subRoute = routes.get("POST /api/dot-factory/push/subscribe");
  const u = { id: "U_MAIL" };
  subRoute({ user: u, body: makeSub("active") });
  subRoute({ user: u, body: makeSub("stale") });
  assert.equal(db.prepare("SELECT COUNT(*) n FROM dot_push_devices WHERE user_id='U_MAIL'").get().n, 2);

  const runRoute = routes.get("POST /api/dot-factory/agents/:id/cloud/run");
  const out = await runRoute({ user: u, params: { id: "DA_M1" }, body: { kind: "mail_tarama", notifyPush: true } });

  assert.equal(out.a2ui.type, "mail_summary");
  assert.ok(out.a2ui.items.some((it) => it.title.includes("Acil Ödeme Onayı")));
  assert.deepEqual(out.pushDelivery, { sent: 1, failed: 1, total: 2 });
  assert.equal(pushCalls.length, 2);
  assert.ok(pushCalls.every((c) => c.len > 0 && c.headers["Content-Encoding"] === "aes128gcm"));
  assert.equal(db.prepare("SELECT COUNT(*) n FROM dot_push_devices WHERE user_id='U_MAIL'").get().n, 1, "410 yanıtı veren cihaz otomatik silinmeli");

  cloud.close();
  db.close();
});

test("v7.7.0: POST /api/dot-factory/autopilot tek adımla ajan + mobil arayüz + 7/24 bulut + 4 sekmeli HTML paketi üretir", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT);
    CREATE TABLE dot_agents(id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, name TEXT NOT NULL, role_title TEXT DEFAULT '', persona TEXT DEFAULT '', category TEXT DEFAULT 'ozel', connectors_json TEXT DEFAULT '{}', active INTEGER DEFAULT 1, updated TEXT);
    CREATE TABLE dot_modules(id TEXT PRIMARY KEY, owner_id TEXT, agent_id TEXT, slug TEXT, title TEXT, kind TEXT, description TEXT, schema_json TEXT, kpis_json TEXT, version INTEGER DEFAULT 1, created TEXT, updated TEXT);
    CREATE TABLE dot_records(id TEXT PRIMARY KEY, owner_id TEXT, module_id TEXT, agent_id TEXT, title TEXT, status TEXT, amount_kurus INTEGER DEFAULT 0, data_json TEXT, source TEXT, archived INTEGER DEFAULT 0, created TEXT, updated TEXT);
    CREATE TABLE dot_factory_turns(id INTEGER PRIMARY KEY AUTOINCREMENT, owner_id TEXT, agent_id TEXT, role TEXT, channel TEXT, text TEXT, surface_json TEXT, a2ui_json TEXT, created TEXT DEFAULT (datetime('now')));
    CREATE TABLE dot_factory_approvals(id TEXT PRIMARY KEY, owner_id TEXT, agent_id TEXT, kind TEXT, summary TEXT, payload_json TEXT, status TEXT, decided_at TEXT, created TEXT);
  `);
  db.prepare("INSERT INTO users(id, email) VALUES('U_AUTO', 'acemi@gitmapp.test')").run();
  db.prepare("INSERT INTO users(id, email) VALUES('U_OTHER', 'baska@gitmapp.test')").run();

  const routes = new Map();
  const cloud = registerPersonalAgentCloud({
    db,
    route: (m, p, fn) => routes.set(`${m} ${p}`, fn),
    need: (cond, code, msg) => { if (!cond) throw Object.assign(new Error(msg), { code, status: code }); },
    rid: (n = 8) => randomBytes(n).toString("hex").slice(0, n),
    isAdmin: () => false,
    interval: 0,
  });

  const autopilotRoute = routes.get("POST /api/dot-factory/autopilot");
  assert.ok(autopilotRoute, "autopilot rotası kayıtlı olmalı");

  await assert.rejects(() => autopilotRoute({ user: null, body: { goal: "Yardımcı ajan" } }), /401|giriş/i);

  const res = await autopilotRoute({
    user: { id: "U_AUTO", email: "acemi@gitmapp.test" },
    body: { goal: "Saha satış QR teklif ve müşteri takibi yapan kişisel ajan kur", name: "Saha Yıldızı", wallpaper: "kuzey-isigi", platformStyle: "android" },
  });
  assert.equal(res.ok, true);
  assert.equal(res.agent.name, "Saha Yıldızı");
  assert.equal(res.agent.mobileUi.templateId, "saha-hizli");
  assert.equal(res.agent.mobileUi.wallpaper, "kuzey-isigi");
  assert.equal(res.agent.mobileUi.platformStyle, "android");
  assert.equal(res.ownerHint?.userId, "U_AUTO");
  assert.equal(res.ownerHint?.email, "acemi@gitmapp.test");
  assert.ok(String(res.bundle?.qrSvg || "").includes("<svg"));
  assert.ok(String(res.bundle?.standaloneAppUrl || "").includes("/api/dot-factory/agents/"));
  assert.ok(Array.isArray(res.modules) && res.modules.length >= 1);
  assert.equal(res.routines.length, 2);
  assert.equal(res.stepsSummary.length, 5);
  assert.ok(res.mobileBundle.standaloneHtml.includes('data-view="0"'));
  assert.ok(res.mobileBundle.standaloneHtml.includes('id="paneMail"'));
  assert.ok(res.mobileBundle.standaloneHtml.includes('id="liveVoiceBtn"'));
  assert.ok(res.mobileBundle.packages?.android?.downloadUrl?.includes("/download/android.apk"));
  assert.ok(res.mobileBundle.packages?.ios?.downloadUrl?.includes("/download/ios.mobileconfig"));
  assert.ok(res.mobileBundle.packages?.store?.downloadUrl?.includes("/download/capacitor.zip"));
  assert.equal(res.mobileBundle.mobileUi.templateId, "saha-hizli");

  const bundleRoute = routes.get("GET /api/dot-factory/agents/:id/mobile-bundle");
  const ownerBundle = bundleRoute({ user: { id: "U_AUTO" }, params: { id: res.agent.id } });
  assert.equal(ownerBundle.mobileUi.templateId, "saha-hizli");
  assert.throws(() => bundleRoute({ user: { id: "U_OTHER" }, params: { id: res.agent.id } }), /404|bulunamadı/);

  cloud.close();
  db.close();
});

test("v9.45.0 Faz 3 & 5: modül temalı canlı web yayını, form submit korumaları, yeniden yayın, hazırlık skoru ve toplu test", async () => {
  const themedHtml = buildPublishedWebPageHtml({
    title: "Klinik Randevu",
    agentName: "Sağlık Dot",
    themeId: "emerald",
    motionPreset: "spring",
    fields: [{ key: "saat", label: "Tercih Saati", type: "status", options: ["09:00", "14:00"] }],
    submitUrl: "https://api.gitmapp.test/api/dot-pages/klinik-randevu/submit",
    submitToken: "tok_demo_123456",
  });
  assert.ok(themedHtml.includes('data-theme="emerald"'));
  assert.ok(themedHtml.includes('data-motion="spring"'));
  assert.ok(themedHtml.includes('name="cf_saat"'));
  assert.ok(themedHtml.includes('name="_hp"'));
  assert.ok(themedHtml.includes("/api/dot-pages/klinik-randevu/submit"));

  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT, email TEXT);
    CREATE TABLE dot_agents (id TEXT PRIMARY KEY, owner_id TEXT, name TEXT, role_title TEXT, persona TEXT, category TEXT, mobile_ui_json TEXT, permissions_json TEXT, active INTEGER DEFAULT 1, version INTEGER DEFAULT 1, updated TEXT);
    CREATE TABLE dot_modules (id TEXT PRIMARY KEY, owner_id TEXT, agent_id TEXT, slug TEXT, title TEXT, kind TEXT, description TEXT, schema_json TEXT, kpis_json TEXT, theme_id TEXT DEFAULT 'aurora', motion_preset TEXT DEFAULT 'calm', view_mode TEXT DEFAULT 'cards', test_report_json TEXT, release_notes_json TEXT, archived INTEGER DEFAULT 0, version INTEGER DEFAULT 1, created TEXT DEFAULT (datetime('now')), updated TEXT DEFAULT (datetime('now')));
    CREATE TABLE dot_records (id TEXT PRIMARY KEY, owner_id TEXT, module_id TEXT, agent_id TEXT, title TEXT, status TEXT, amount_kurus INTEGER DEFAULT 0, data_json TEXT, source TEXT, archived INTEGER DEFAULT 0, created TEXT, updated TEXT);
    CREATE TABLE dot_factory_approvals (id TEXT PRIMARY KEY, owner_id TEXT, agent_id TEXT, kind TEXT, summary TEXT, payload_json TEXT, status TEXT, decided_at TEXT, created TEXT);
    CREATE TABLE dot_factory_audit (id INTEGER PRIMARY KEY AUTOINCREMENT, owner_id TEXT, agent_id TEXT, kind TEXT, summary TEXT, created TEXT DEFAULT (datetime('now')));
    CREATE TABLE dot_agent_linked_apps (id TEXT PRIMARY KEY, agent_id TEXT, app_id TEXT, owner_id TEXT);
    CREATE TABLE apps (id TEXT PRIMARY KEY, owner_id TEXT, html TEXT);
  `);
  db.prepare("INSERT INTO users VALUES('U1','Sahip','u1@t.dev')").run();
  db.prepare("INSERT INTO dot_agents(id,owner_id,name,role_title,persona,category,mobile_ui_json,permissions_json,active) VALUES('AG1','U1','Klinik Bot','Randevu Asistanı','Nazik asistan','saglik','{\"greeting\":\"Merhaba\"}','{\"require_approval_external\":true,\"require_approval_money\":true,\"require_approval_archive\":true}',1)").run();
  db.prepare("INSERT INTO dot_modules(id,owner_id,agent_id,slug,title,kind,description,schema_json,kpis_json,theme_id,motion_preset) VALUES('MOD1','U1','AG1','randevu','Randevu','crm','Hızlı randevu formu','[{\"key\":\"saat\",\"label\":\"Saat\",\"type\":\"text\"}]','[{\"label\":\"Toplam\",\"op\":\"count\"}]','emerald','spring')").run();

  const routes = new Map();
  const route = (method, path, handler) => routes.set(`${method} ${path}`, handler);
  const need = (cond, status, msg) => { if (!cond) throw Object.assign(new Error(msg), { status }); };
  const rid = (n = 8) => randomBytes(n).toString("hex").slice(0, n);
  const publishedCalls = [];
  const cloud = registerPersonalAgentCloud({
    db, route, need, rid, isAdmin: () => false, secret: "s", apiBase: "https://api.gitmapp.test", appHost: "app.gitmapp.test", interval: 0,
    publishApp: (args) => {
      publishedCalls.push(args);
      const id = args.existingAppId || "APP_PUB_1";
      const slug = args.existingSlug || "randevu";
      return { appId: id, slug, liveUrl: `https://app.gitmapp.test/${slug}` };
    },
  });

  // Initial readiness before testing/publishing
  const rBefore = routes.get("GET /api/dot-factory/agents/:id/readiness")({ user: { id: "U1" }, params: { id: "AG1" } });
  assert.equal(rBefore.totalCount, 6);
  assert.ok(rBefore.score < 100);

  // Bulk self-test
  const tested = routes.get("POST /api/dot-factory/agents/:id/test-all")({ user: { id: "U1" }, params: { id: "AG1" } });
  assert.equal(tested.ok, true);
  assert.equal(tested.results[0].passed, true);
  assert.equal(tested.readiness.testedCount, 1);

  // First publish
  const pub1 = cloud.publishApprovedWebPage({ user: { id: "U1" }, approval: { id: "AP1", agent_id: "AG1", summary: "Randevu" }, payload: { moduleId: "MOD1", previewTitle: "Randevu", previewSlug: "randevu" } });
  assert.equal(pub1.slug, "randevu");
  assert.equal(pub1.updatedExisting, false);
  assert.ok(publishedCalls[0].html.includes('data-theme="emerald"'));

  // Re-publish same module updates same slug and appId
  const pub2 = cloud.publishApprovedWebPage({ user: { id: "U1" }, approval: { id: "AP2", agent_id: "AG1", summary: "Randevu v2" }, payload: { moduleId: "MOD1", previewTitle: "Randevu v2", previewSlug: "randevu-v2" } });
  assert.equal(pub2.slug, "randevu");
  assert.equal(pub2.appId, pub1.appId);
  assert.equal(pub2.updatedExisting, true);

  const pageRow = db.prepare("SELECT * FROM dot_published_pages WHERE id=?").get(pub1.id);
  const submitRoute = routes.get("POST /api/dot-pages/:slug/submit");

  // Bad token -> 403
  assert.throws(() => submitRoute({ req: { headers: { "x-forwarded-for": "1.2.3.4" } }, params: { slug: "randevu" }, body: { token: "wrong", name: "Ayşe Yılmaz" } }), /403|anahtar|geçersiz/i);

  // Honeypot silently ignored
  const hp = submitRoute({ req: { headers: { "x-forwarded-for": "1.2.3.4" } }, params: { slug: "randevu" }, body: { token: pageRow.submit_token, name: "Bot", _hp: "http://spam.test" } });
  assert.equal(hp.ok, true);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM dot_records").get().n, 0);

  // Valid submission inserts web_form record and increments submission_count
  const okSub = submitRoute({ req: { headers: { "x-forwarded-for": "1.2.3.4" } }, params: { slug: "randevu" }, body: { token: pageRow.submit_token, name: "Ayşe Yılmaz", contact: "0555 000 00 00", data: { saat: "14:00" } } });
  assert.equal(okSub.ok, true);
  const rec = db.prepare("SELECT * FROM dot_records WHERE id=?").get(okSub.id);
  assert.equal(rec.source, "web_form");
  assert.equal(db.prepare("SELECT submission_count FROM dot_published_pages WHERE id=?").get(pub1.id).submission_count, 1);

  // Rate limit triggers at 21st request from same IP (3 prior requests + 17 = 20)
  for (let i = 0; i < 17; i++) {
    submitRoute({ req: { headers: { "x-forwarded-for": "1.2.3.4" } }, params: { slug: "randevu" }, body: { token: pageRow.submit_token, name: "Kisi " + i } });
  }
  assert.throws(() => submitRoute({ req: { headers: { "x-forwarded-for": "1.2.3.4" } }, params: { slug: "randevu" }, body: { token: pageRow.submit_token, name: "Kisi Limit" } }), /429|fazla/i);

  cloud.close();
  db.close();
});

