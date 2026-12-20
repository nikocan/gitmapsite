// v9.17.0 — Antigravity Studio/Sohbet yenilemesi + Kişisel Asistan plan/onay/öz-test/sürüm notu/tema/hareket efekti + Chrome E2E
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import {
  APP_MOTION_PRESETS,
  ASSISTANT_READY_COMMANDS,
  ASSISTANT_THEMES,
  buildGitmappReleaseNote,
  cleanAssistantTheme,
  cleanMotionPreset,
  detectAssistantAutoSkills,
  detectDotIntent,
  registerDotFactory,
  runAssistantAppSelfTest,
} from "./dot-factory.mjs";
import { registerPersonalAgentMobileApp } from "./personal-agent-mobile-app.mjs";

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));
const read = (rel) => readFileSync(join(rootDir, rel), "utf8");
const qaChrome = process.env.GIT8_CHROMIUM || ["/usr/bin/google-chrome", "/usr/bin/chromium"].find(existsSync);

const MODIFIED_ASSETS = [
  "catalog/gallery.css",
  "spectrum/mobile-workspace.css",
  "spectrum/right-web-panel.css",
  "spectrum/dot.css",
  "spectrum/code-workspace.css",
  "spectrum/dot-stage.css",
  "spectrum/right-web-panel.js",
  "spectrum/dot.js",
  "spectrum/code-workspace.js",
  "spectrum/studio-craft.css",
  "spectrum/oti.css",
  "spectrum/antigravity-workbench.js",
  "spectrum/studio-stage.css",
  "spectrum/antigravity-craft.css",
  "spectrum/seven-workspace.js",
  "spectrum/seven-tools.js",
  "spectrum/studio-delivery.js",
  "spectrum/seven-studio.js",
  "spectrum/seven-catalog.js",
  "spectrum/seven-pages.js",
];

function createRouteApp() {
  const routes = [];
  const route = (method, pattern, handler) => {
    const keys = [];
    const rx = new RegExp("^" + pattern.replace(/:[^/]+/g, (m) => {
      keys.push(m.slice(1));
      return "([^/]+)";
    }) + "$");
    routes.push({ method: method.toUpperCase(), rx, keys, handler });
  };
  const dispatch = async (method, path, { user = null, body = undefined, req = { headers: {} }, res = null, url = null } = {}) => {
    const cleanMethod = String(method || "GET").toUpperCase();
    const u = url || new URL("http://127.0.0.1" + path);
    for (const r of routes) {
      if (r.method !== cleanMethod) continue;
      const m = u.pathname.match(r.rx);
      if (!m) continue;
      const params = {};
      r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
      return await r.handler({ req, res, user, params, url: u, body, cors: {} });
    }
    const err = new Error(`Route not found: ${cleanMethod} ${u.pathname}`);
    err.status = 404;
    throw err;
  };
  return { route, dispatch };
}

function makeHttpServer(dispatch, fixedUser) {
  const server = createServer(async (req, res) => {
    const u = new URL(req.url, "http://127.0.0.1");
    let raw = "";
    for await (const ch of req) raw += ch;
    let body;
    if (raw) {
      try { body = JSON.parse(raw); } catch { body = {}; }
    }
    try {
      const out = await dispatch(req.method, u.pathname + u.search, {
        user: fixedUser,
        body,
        req,
        res,
        url: u,
      });
      if (!res.writableEnded && out !== null && out !== undefined) {
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
        res.end(JSON.stringify(out));
      } else if (!res.writableEnded) {
        res.writeHead(204);
        res.end();
      }
    } catch (err) {
      if (!res.writableEnded) {
        const status = Number(err?.status || err?.code) >= 400 ? Number(err?.status || err?.code) : 500;
        res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: err?.message || "Hata" }));
      }
    }
  });
  return server;
}

test("v9.17.0 statik sözleşmeler: haloesız Sohbet, Dinamik/mod renkleri, tek Teknik Alan, iPad/iPhone düzeltmeleri, Sürüm 9.17.0 ve K2b", () => {
  const indexHtml = read("index.html");
  const otiCss = read("spectrum/oti.css");
  const craftCss = read("spectrum/antigravity-craft.css");
  const panelJs = read("spectrum/right-web-panel.js");
  const panelCss = read("spectrum/right-web-panel.css");
  const dotJs = read("spectrum/dot.js");
  const dotStageCss = read("spectrum/dot-stage.css");
  const dotCss = read("spectrum/dot.css");
  const mobileCss = read("spectrum/mobile-workspace.css");
  const wsJs = read("spectrum/seven-workspace.js");
  const cwJs = read("spectrum/code-workspace.js");
  const cwCss = read("spectrum/code-workspace.css");
  const pagesJs = read("spectrum/seven-pages.js");
  const studioJs = read("spectrum/seven-studio.js");
  const studioCraftCss = read("spectrum/studio-craft.css");
  const studioStageCss = read("spectrum/studio-stage.css");
  const galleryCss = read("catalog/gallery.css");
  const springCss = read("spectrum/agent-os/springboard.css");

  // 1) Sürüm 9.17.0+ + CHANGELOG + tüm değiştirilen varlıklar ?v>=9.17.0
  assert.match(indexHtml, /const VERSION="9\.(?:1[7-9]|[2-9]\d)\.\d+";/);
  assert.match(indexHtml, /\{v:"9\.17\.0",date:"2026-12-17",items:\[/);
  for (const asset of MODIFIED_ASSETS) {
    const escaped = asset.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(indexHtml, new RegExp(`${escaped}\\?v=9\\.(?:1[7-9]|[2-9]\\d)\\.\\d+`), `${asset} için ?v>=9.17.0 bulunmalı`);
  }

  // 2) Sohbet düğmesi çevresinde mavi/cyan halo kaldırıldı + Dinamik ve çalışma modu renkleri tanımlı
  assert.match(otiCss, /data-chat-mode="plan"/);
  assert.match(otiCss, /data-chat-mode="build"/);
  assert.match(otiCss, /data-chat-mode="turbo"/);
  assert.match(otiCss, /data-chat-mode="voice"/);
  assert.match(otiCss, /data-chat-mode="verify"/);
  assert.match(otiCss, /data-look="Dinamik"/);
  assert.match(otiCss, /@keyframes gmDynamicChatHue/);
  assert.match(otiCss, /\.work-shell \.thread-nav:has\(\.ag-side-env-foot\) \.thread-foot\{[\s\S]*?bottom:auto!important/);
  assert.match(craftCss, /--oti-sapphire:\s*var\(--gm-chat-accent,/);

  // 3) GithubEdgeTrigger, cp-dev-stage, cp-opendevs, oti-opendevs kaldırıldı; tek Teknik Alan (RightWebPanel 3 sekme) var
  assert.ok(!indexHtml.includes("GithubEdgeTrigger"));
  assert.ok(!pagesJs.includes('id="cp-dev-stage"'));
  assert.ok(!pagesJs.includes('class="cp-opendevs"'));
  assert.ok(!dotJs.includes("oti-opendevs"));
  assert.ok(panelJs.includes("Önizleme"));
  assert.ok(panelJs.includes("Teknik Alan"));
  assert.ok(panelJs.includes("Web"));
  assert.match(panelCss, /\.ag-tech-wrap/);

  // 4) iPad / iPhone düzeltmeleri: Boşluk/Esc gizleme, klavye viewport sabitlenmesi, kırpılan dosya başlığı, Oti mini orb
  assert.match(dotStageCss, /@media\s*\(\s*pointer:\s*coarse\s*\)\s*,\s*\(\s*max-width:\s*720px\s*\)\s*\{[\s\S]*?\.gm-dot-float-kbd/);
  assert.match(mobileCss, /html\.kb-open/);
  assert.ok(wsJs.includes("--vv-top"));
  assert.ok(cwJs.includes("gm-cw-origin-inline"));
  assert.match(cwCss, /\.gm-cw-origin-inline/);
  assert.match(dotCss, /\.gm-dot-mini-orb/);
  assert.ok(!pagesJs.includes("ag-ready-strip"));
  assert.ok(!studioJs.includes("ag-ready-strip"));
  assert.ok(studioJs.includes("gm-start-mode-pills"));

  // 5) K2b kuralı: hiçbir değiştirilen CSS dosyasında border-left / border-inline-start >= 2px olmamalı
  for (const [name, src] of [
    ["oti.css", otiCss],
    ["antigravity-craft.css", craftCss],
    ["right-web-panel.css", panelCss],
    ["dot.css", dotCss],
    ["dot-stage.css", dotStageCss],
    ["mobile-workspace.css", mobileCss],
    ["studio-craft.css", studioCraftCss],
    ["studio-stage.css", studioStageCss],
    ["code-workspace.css", cwCss],
    ["gallery.css", galleryCss],
    ["springboard.css", springCss],
  ]) {
    assert.doesNotMatch(src, /border-(?:left|inline-start)(?:-width)?\s*:\s*[2-9](?:\.\d+)?px/i, `${name} içinde K2b >= 2px sol çizgi olmamalı`);
  }
});

test("v9.17.0 Hazır Komutlar ve kullanım tabanlı Otomatik Beceriler (Studio & Kişisel Asistan)", () => {
  // Frontend antigravity-workbench VM kontrolü
  const wbSrc = read("spectrum/antigravity-workbench.js");
  const storageMap = new Map();
  const sandbox = {
    window: undefined,
    localStorage: {
      getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => storageMap.set(k, String(v)),
    },
  };
  sandbox.window = sandbox;
  vm.runInNewContext(wbSrc, sandbox);
  const wb = sandbox.GitmappAntigravityWorkbench;
  assert.ok(Array.isArray(wb.READY_PROMPT_COMMANDS) && wb.READY_PROMPT_COMMANDS.length >= 5);
  assert.ok(Array.isArray(wb.AUTO_SKILL_RULES) && wb.AUTO_SKILL_RULES.length >= 5);

  const hits = wb.detectAutoSkillsForPrompt("Hastalar için randevu ve kasa takip uygulaması kur");
  assert.ok(hits.some((s) => s.id === "plan-randevu"));
  assert.ok(hits.some((s) => s.id === "plan-on-muhasebe"));

  wb.noteAutoSkillUsage(["plan-stok"]);
  wb.noteAutoSkillUsage(["plan-stok"]);
  const rankedAfterUsage = wb.detectAutoSkillsForPrompt("");
  assert.equal(rankedAfterUsage[0].id, "plan-stok");

  // Backend kişisel asistan hazır komutları & otomatik beceri eşleştirme
  assert.equal(ASSISTANT_THEMES.length, 7);
  assert.equal(APP_MOTION_PRESETS.length, 5);
  assert.ok(ASSISTANT_READY_COMMANDS.length >= 5);
  assert.equal(cleanAssistantTheme("ZÜMRÜT"), "aurora");
  assert.equal(cleanAssistantTheme("emerald"), "emerald");
  assert.equal(cleanMotionPreset("spring"), "spring");
  const backendHits = detectAssistantAutoSkills("Müşteri randevu ve kasa takibi yap", { "as-stok": 3 });
  assert.ok(backendHits.some((h) => h.id === "as-randevu"));
  assert.ok(backendHits.some((h) => h.id === "as-finans"));
  assert.ok(backendHits.some((h) => h.id === "as-stok"));

  // Yeni Türkçe komut niyetleri
  assert.equal(detectDotIntent("Onayla, başla").type, "approve_plan");
  assert.equal(detectDotIntent("Uygulamayı test et").type, "test_app");
  assert.equal(detectDotIntent("Temayı Zümrüt yap").type, "switch_theme");
  assert.equal(detectDotIntent("Yaylı kartlar hareket efekti ekle").type, "customize_motion");
  assert.equal(detectDotIntent("Gitmapp sürüm notu göster").type, "release_note");
  assert.equal(detectDotIntent("Uygulamayı yayınla").type, "publish_app");
});

test("v9.17.0 Kişisel Asistan uçtan uca akışı: açık başlangıç, plan + onay, sessiz kurulum, 5/5 öz test, Gitmapp sürüm notu, 7 tema, 5 hareket efekti ve onaylı yayın", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT, name TEXT);
    CREATE TABLE server_settings(k TEXT PRIMARY KEY, v TEXT);
    CREATE TABLE dot_mail_accounts(id TEXT PRIMARY KEY, user_id TEXT, provider TEXT, email TEXT, label TEXT, credentials_enc TEXT, status TEXT, last_sync INT, last_error TEXT, created INT);
    CREATE TABLE dot_mail_messages(id TEXT PRIMARY KEY, user_id TEXT, account_id TEXT, remote_id TEXT, thread_id TEXT, from_enc TEXT, to_enc TEXT, subject_enc TEXT, snippet_enc TEXT, body_enc TEXT, received_at INT, unread INT, category TEXT, priority INT, summary_enc TEXT, suggested_action TEXT, archived INT, sent INT);
  `);
  db.prepare("INSERT INTO users VALUES('U1','kurucu@gitmapp.test','Kurucu')").run();
  const owner = { id: "U1", email: "kurucu@gitmapp.test", name: "Kurucu", role: "user" };

  const { route, dispatch } = createRouteApp();
  const need = (cond, code, msg) => {
    if (!cond) {
      const e = new Error(msg);
      e.status = code;
      e.code = code;
      throw e;
    }
  };
  const rid = (n = 8) => randomBytes(n).toString("hex").slice(0, n);

  const factory = registerDotFactory({
    db,
    route,
    need,
    rid,
    isAdmin: () => false,
    onApproveAction: async ({ payload }) => ({
      slug: payload.previewSlug || "randevu-app",
      title: payload.previewTitle || "Randevu Uygulaması",
      liveUrl: `https://gitmapp.com/p/${payload.previewSlug || "randevu-app"}`,
    }),
  });
  registerPersonalAgentMobileApp({
    db,
    route,
    need,
    rid,
    secret: "v917-test-secret",
    siteUrl: "https://gitmapp.com",
    apiBase: "https://api.gitmapp.com",
    speakForAgent: factory.speakForAgent,
    decideApprovalForAgent: factory.decideApprovalForAgent,
  });

  // 1) Katalog 7 tema, 5 hareket efekti ve hazır komutları döndürür
  const cat = await dispatch("GET", "/api/dot-factory/catalog");
  assert.equal(cat.assistantThemes.length, 7);
  assert.equal(cat.motionPresets.length, 5);
  assert.ok(cat.readyCommands.length >= 5);

  // 2) Kişisel asistan oluştur
  const createdAgent = await dispatch("POST", "/api/dot-factory/agents", {
    user: owner,
    body: { blueprintId: "mini-erp", name: "Atlas Asistan" },
  });
  const agentId = createdAgent.agent.id;

  // 3) Plan-first: açıkça başladığını ifade eder ve numaralı planı döner, onay olmadan modül kurmaz
  const countBefore = createdAgent.agent.modules.length;
  const proposed = await dispatch("POST", `/api/dot-factory/agents/${agentId}/speak`, {
    user: owner,
    body: { message: "Bana temiz bir klinik randevu uygulaması yap", planFirst: true },
  });
  assert.equal(proposed.intent, "plan_app");
  assert.match(proposed.reply, /başlıyorum/i);
  assert.ok(Array.isArray(proposed.plan?.steps) && proposed.plan.steps.length === 4);
  assert.ok(proposed.agent.pendingPlan?.modCfg?.title);
  assert.equal(proposed.agent.modules.length, countBefore, "Onay öncesi yeni uygulama eklenmemeli");

  // 4) Onay verilince ("Onayla, başla") sessizce kurar, 5/5 öz test yapar, tarihli Gitmapp Sürüm Notu oluşturur
  const approved = await dispatch("POST", `/api/dot-factory/agents/${agentId}/speak`, {
    user: owner,
    body: { message: "Onayla, başla", channel: "voice" },
  });
  assert.equal(approved.intent, "approve_plan");
  assert.ok(approved.createdModuleId);
  const modId = approved.createdModuleId;
  assert.equal(approved.testReport?.passed, true);
  assert.equal(approved.testReport?.score, "5/5");
  assert.equal(approved.releaseNote?.product, "Gitmapp");
  assert.match(approved.releaseNote?.label || "", /^Gitmapp Sürüm Notu v/);
  assert.match(approved.releaseNote?.date || "", /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(approved.agent.pendingPlan, null);

  // 5) Doğrudan create_module geriye dönük uyumluluğunu korur ve öz test + sürüm notu kaydeder
  const direct = await dispatch("POST", `/api/dot-factory/agents/${agentId}/speak`, {
    user: owner,
    body: { message: "Bana bir stok modülü yap" },
  });
  assert.equal(direct.intent, "create_module");
  assert.ok(direct.createdModuleId);
  assert.equal(direct.testReport?.score, "5/5");
  assert.ok(direct.releaseNote?.label?.includes("Gitmapp Sürüm Notu"));

  // 6) Tema değiştirme + hareket efekti + mobil PATCH/test uçları
  const th = await dispatch("POST", `/api/dot-factory/mobile/${agentId}/speak`, {
    user: owner,
    body: { message: "Temayı Zümrüt yap", moduleId: modId },
  });
  assert.equal(th.intent, "switch_theme");
  assert.equal(th.themeId, "emerald");
  assert.equal(th.home.agent.assistantTheme, "emerald");

  const patched = await dispatch("PATCH", `/api/dot-factory/mobile/${agentId}/modules/${modId}`, {
    user: owner,
    body: { themeId: "coral", motionPreset: "spring", viewMode: "table" },
  });
  const modAfter = patched.home.modules.find((m) => m.id === modId);
  assert.equal(modAfter.themeId, "coral");
  assert.equal(modAfter.motionPreset, "spring");
  assert.equal(modAfter.viewMode, "table");

  const retest = await dispatch("POST", `/api/dot-factory/mobile/${agentId}/modules/${modId}/test`, { user: owner });
  assert.equal(retest.ok, true);
  assert.equal(retest.testReport.score, "5/5");

  // 7) Yayınlama talebi insan onayı olmadan asla yayınlamaz; onaylanınca canlı bağlantı + sürüm notu ekler
  const pubReq = await dispatch("POST", `/api/dot-factory/mobile/${agentId}/modules/${modId}/publish`, { user: owner });
  assert.equal(pubReq.requiresApproval, true);
  assert.ok(pubReq.approvalId);
  assert.equal(pubReq.home.modules.find((m) => m.id === modId).publishedUrl, "");

  const pubDec = await dispatch("POST", `/api/dot-factory/approvals/${pubReq.approvalId}/decide`, {
    user: owner,
    body: { approve: true },
  });
  assert.equal(pubDec.status, "approved");
  assert.ok(pubDec.published?.liveUrl?.startsWith("https://gitmapp.com/p/"));
  const homeAfterPub = await dispatch("GET", `/api/dot-factory/mobile/${agentId}/home`, { user: owner });
  const pubMod = homeAfterPub.modules.find((m) => m.id === modId);
  assert.ok(pubMod.publishedUrl.startsWith("https://gitmapp.com/p/"));
  assert.ok(pubMod.releaseNotes[0].highlights.some((h) => h.includes("canlıya alındı")));

  // 8) Üretilen mobil HTML hazır komut şeridi, tema ve özelleştirme metinlerini içerir
  const htmlOut = await new Promise((resolveHtml, rejectHtml) => {
    const fakeRes = {
      writeHead() {},
      end(chunk) { resolveHtml(String(chunk || "")); },
    };
    dispatch("GET", `/api/dot-factory/agents/${agentId}/app`, {
      user: owner,
      res: fakeRes,
    }).catch(rejectHtml);
  });
  assert.ok(htmlOut.includes('id="readyCommandStrip"'));
  assert.ok(htmlOut.includes("data-assistant-theme="));
  assert.ok(htmlOut.includes("Özelleştir"));
  assert.ok(htmlOut.includes("Gitmapp Sürüm Notları"));
});

test("v9.17.0 Chrome E2E: Masaüstü 1280x800, iPad 820x1180, iPhone 390x844 ve Canlı Kişisel Asistan Uygulaması", { skip: !qaChrome, timeout: 120000 }, async (t) => {
  // 1) Stüdyo & Sohbet sunucusu
  const pageHtml = read("index.html");
  const baseFixture = read("tools/acceptance/v6280-fixture.js").replace("6.28.0", pageHtml.match(/const VERSION="([^"]+)"/)[1]);
  const qaExt = `
  (function(){
    const sessions = [
      { key: "s-live-kapora", title: "Klinik Kapora Modülü", kind: "site", appId: "saved-app", git: { name: "feat/kapora", source: "gitmapp" }, at: Date.now() },
      { key: "s-hist-1", title: "Randevu Akışı", kind: "app", at: Date.now() - 60000 }
    ];
    localStorage.setItem("gms_sessions:qa-workspace", JSON.stringify(sessions));
    localStorage.setItem("gms_sessions:guest", JSON.stringify(sessions));
    localStorage.removeItem("gms_studio:qa-workspace");
    localStorage.setItem("gms_studioPrefs", JSON.stringify({ mode: "hizli", autoMode: false, kind: "app" }));
    sessionStorage.setItem("gmWelcomeGuest", "1");
    const origFetch = window.fetch.bind(window);
    const jsonRes = (data, status = 200) => Promise.resolve(new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } }));
    window.fetch = async (input, options = {}) => {
      const u = new URL(typeof input === "string" ? input : input.url, location.href);
      if (u.pathname === "/api/me/open-developments") {
        return jsonRes({ activeJobs: [], openPulls: [], activeBranches: [], recentCommits: [], agentSessions: [], summary: { activeCount: 1, runningJobs: 1, openPulls: 0, activeBranches: 0, recentCommits: 0, agentSessions: 0 } });
      }
      return origFetch(input, options);
    };
  })();`;
  const rootHTML = pageHtml.replace(/<link[^>]+fonts\.(googleapis|gstatic)[^>]+>/g, "");
  const mime = { ".jpg": "image/jpeg", ".css": "text/css", ".js": "application/javascript", ".html": "text/html", ".webp": "image/webp", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png" };
  const web = createServer((req, res) => {
    try {
      const p = new URL(req.url, "http://localhost").pathname;
      const file = resolve(rootDir, "." + p);
      if ((p !== "/" && !file.startsWith(rootDir)) || p === "/sw.js") throw Error("forbidden");
      const body = p === "/" ? rootHTML : p === "/config.js" ? baseFixture + qaExt : readFileSync(file);
      res.writeHead(200, { "Content-Type": p === "/" ? "text/html; charset=utf-8" : (mime[extname(file)] || "application/octet-stream"), "Cache-Control": "no-store" });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  web.listen(0, "127.0.0.1");
  await once(web, "listening");

  // 2) Canlı Kişisel Asistan sunucusu
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT, name TEXT);
    CREATE TABLE server_settings(k TEXT PRIMARY KEY, v TEXT);
    CREATE TABLE dot_mail_accounts(id TEXT PRIMARY KEY, user_id TEXT, provider TEXT, email TEXT, label TEXT, credentials_enc TEXT, status TEXT, last_sync INT, last_error TEXT, created INT);
    CREATE TABLE dot_mail_messages(id TEXT PRIMARY KEY, user_id TEXT, account_id TEXT, remote_id TEXT, thread_id TEXT, from_enc TEXT, to_enc TEXT, subject_enc TEXT, snippet_enc TEXT, body_enc TEXT, received_at INT, unread INT, category TEXT, priority INT, summary_enc TEXT, suggested_action TEXT, archived INT, sent INT);
  `);
  db.prepare("INSERT INTO users VALUES('U1','kurucu@gitmapp.test','Kurucu')").run();
  const owner = { id: "U1", email: "kurucu@gitmapp.test", name: "Kurucu", role: "user" };
  const { route, dispatch } = createRouteApp();
  const need = (cond, code, msg) => { if (!cond) { const e = new Error(msg); e.status = code; throw e; } };
  const rid = (n = 8) => randomBytes(n).toString("hex").slice(0, n);
  const factory = registerDotFactory({ db, route, need, rid, isAdmin: () => false });
  registerPersonalAgentMobileApp({ db, route, need, rid, secret: "e2e-mob-secret", siteUrl: "", apiBase: "", speakForAgent: factory.speakForAgent, decideApprovalForAgent: factory.decideApprovalForAgent });
  const agRes = await dispatch("POST", "/api/dot-factory/agents", { user: owner, body: { blueprintId: "mini-erp", name: "E2E Asistan" } });
  const agentId = agRes.agent.id;
  const modId = agRes.agent.modules[0].id;
  const mobServer = makeHttpServer(dispatch, owner);
  mobServer.listen(0, "127.0.0.1");
  await once(mobServer, "listening");

  const profile = mkdtempSync(join(tmpdir(), "gm-v917-chrome-"));
  const proc = spawn(qaChrome, [
    "--headless=new", "--disable-dev-shm-usage", "--disable-gpu",
    "--no-first-run", "--no-default-browser-check",
    "--user-data-dir=" + profile, "--remote-debugging-port=0", "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"] });
  let ws = null;
  t.after(async () => {
    try { ws?.close?.(); } catch {}
    try { proc.kill("SIGTERM"); } catch {}
    web.closeAllConnections?.(); web.close();
    mobServer.closeAllConnections?.(); mobServer.close();
    await Promise.race([once(proc, "exit"), wait(800)]);
    if (proc.exitCode === null) { try { proc.kill("SIGKILL"); } catch {} }
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch {}
  });

  let devPort;
  for (let i = 0; i < 200 && !devPort && proc.exitCode === null; i++) {
    await wait(100);
    try { devPort = Number(readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]); } catch {}
  }
  assert.ok(devPort, "Chromium başlatılmalı");
  const tabs = await (await fetch("http://127.0.0.1:" + devPort + "/json/list")).json();
  ws = new WebSocket(tabs.find((tb) => tb.type === "page").webSocketDebuggerUrl);
  await once(ws, "open");
  const pending = new Map();
  const pageErrors = [];
  let seq = 0;
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.method === "Runtime.exceptionThrown") {
      pageErrors.push(m.params?.exceptionDetails?.exception?.description || m.params?.exceptionDetails?.text || "Runtime exception");
    }
    if (pending.has(m.id)) {
      const cb = pending.get(m.id);
      pending.delete(m.id);
      cb(m);
    }
  };
  const cdp = (method, params = {}) => new Promise((ok, bad) => {
    pending.set(++seq, (m) => m.error ? bad(Error(m.error.message)) : ok(m.result));
    ws.send(JSON.stringify({ method, params, id: seq }));
  });
  const js = async (expr) => {
    const r = await cdp("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const until = async (expr, msg = expr) => {
    for (let i = 0; i < 160; i++) {
      if (await js("Boolean(" + expr + ")")) return;
      await wait(120);
    }
    throw Error("Koşul sağlanmadı: " + msg + " | errors=" + JSON.stringify(pageErrors));
  };

  await cdp("Runtime.enable");
  await cdp("Page.enable");

  // Masaüstü 1280x800
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, mobile: false, deviceScaleFactor: 1 });
  await cdp("Page.navigate", { url: "http://127.0.0.1:" + web.address().port + "/#ana" });
  await until("document.querySelector('.gm-top-tabs button[data-mode=\"studio\"]') && document.querySelector('.thread-create')");
  const desktopCheck = await js(`(() => {
    const app = document.querySelector('.app.work-shell');
    const tc = document.querySelector('.thread-create');
    const cs = tc ? getComputedStyle(tc) : null;
    return {
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      chatMode: app?.getAttribute('data-chat-mode') || '',
      look: app?.getAttribute('data-look') || '',
      hasGhTrigger: Boolean(document.querySelector('.gm-gh-edge-trigger')),
      threadShadow: cs?.boxShadow || ''
    };
  })()`);
  assert.equal(desktopCheck.overflow, false, "Masaüstü 1280px yatay taşma olmamalı");
  assert.equal(desktopCheck.hasGhTrigger, false, "GithubEdgeTrigger kaldırılmış olmalı");
  assert.equal(desktopCheck.threadShadow, "none", "Sohbet düğmesinde gölge halkası olmamalı");
  assert.ok(desktopCheck.look, "data-look ayarlı olmalı");

  // Studio modunda sade başlangıç, istem yazma & RightWebPanel 3 sekme + Teknik Alan
  await js("document.querySelector('.gm-top-tabs button[data-mode=\"studio\"]').click()");
  await until("document.querySelector('.studio-room-start textarea.gta, .cp-box.prompt-editor textarea')");
  assert.equal(await js("document.querySelectorAll('.ag-ready-strip, .ag-ready-cmd').length"), 0, "Sade Stüdyoda hazır komut şeridi olmamalı");
  await js(`(() => {
    const ta = document.querySelector('.studio-room-start textarea.gta, .cp-box.prompt-editor textarea');
    const desc = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
    desc.set.call(ta, 'randevu ve kasa');
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  assert.equal(await js("document.querySelector('.studio-room-start textarea.gta, .cp-box.prompt-editor textarea').value"), "randevu ve kasa");

  await js("dispatchEvent(new CustomEvent('gm:magic-panel', { detail: { tab: 'tech', open: true } }))");
  await until("document.querySelector('.ag-rp-tabs button[role=tab]') && document.querySelector('.ag-tech-pills')");
  const panelTabs = await js("[...document.querySelectorAll('.ag-rp-tabs button[role=tab]')].map(b => b.textContent.replace(/\\s+/g, ' ').trim())");
  assert.equal(panelTabs.length, 4, "v9.50.0: Önizleme, Web Yakalama, Teknik Alan ve Yan sohbet");
  assert.equal(panelTabs[0], "Önizleme");
  assert.equal(panelTabs[1], "Web Yakalama");
  assert.ok(panelTabs[2].startsWith("Teknik Alan"));
  assert.equal(panelTabs[3], "Yan sohbet");
  const techSections = await js("[...document.querySelectorAll('.ag-tech-pills button')].map(b => b.textContent.trim())");
  for (const expectedSec of ["Kod", "Dallar & PR", "Dağıtım", "Sunucu", "Bağlantılar", "Akış"]) {
    assert.ok(techSections.includes(expectedSec), `Teknik Alan içinde ${expectedSec} bölümü olmalı`);
  }

  // iPad 820x1180
  await cdp("Emulation.setDeviceMetricsOverride", { width: 820, height: 1180, mobile: true, deviceScaleFactor: 2 });
  await wait(220);
  assert.equal(await js("document.documentElement.scrollWidth <= window.innerWidth + 1"), true, "iPad 820px yatay taşma olmamalı");

  // iPhone 390x844
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, mobile: true, deviceScaleFactor: 2 });
  await cdp("Page.navigate", { url: "http://127.0.0.1:" + web.address().port + "/#ana" });
  await until("document.querySelector('.app.work-shell')");
  assert.equal(await js("document.documentElement.scrollWidth <= window.innerWidth + 1"), true, "iPhone 390px yatay taşma olmamalı");

  // Canlı Kişisel Asistan Mobil Uygulaması (390x844)
  await cdp("Page.navigate", { url: `http://127.0.0.1:${mobServer.address().port}/api/dot-factory/agents/${agentId}/app` });
  await until("document.querySelector('#readyCommandStrip .ready-pill') && document.querySelector('[data-app-key]')");
  assert.equal(await js("document.documentElement.scrollWidth <= window.innerWidth + 1"), true, "Asistan mobil shell 390px taşmamalı");

  // Tema seçimi (#paletteBtn -> openWallpaperModal) ve anında DOM uygulaması
  await js("document.getElementById('paletteBtn').click()");
  await until("document.querySelector('[data-theme-pick=\"emerald\"]')");
  await js("document.querySelector('[data-theme-pick=\"emerald\"]').click()");
  assert.equal(await js("document.documentElement.getAttribute('data-assistant-theme')"), "emerald");
  await js("document.getElementById('osModalClose').click()");

  // Mini uygulama açılışı: tema, hareket efekti ve Stüdyo düğmeleri
  await js(`document.querySelector('[data-app-key="mod:${modId}"] .os-app-tile').click()`);
  await until("!document.getElementById('osModPane').hidden && document.querySelector('.os-studio-bar button')");
  const modUiState = await js(`(() => {
    const pane = document.getElementById('osModPane');
    const labels = [...document.querySelectorAll('.os-studio-bar button')].map(b => b.textContent.trim());
    return {
      theme: pane.getAttribute('data-app-theme'),
      motion: pane.getAttribute('data-app-motion'),
      labels
    };
  })()`);
  assert.ok(modUiState.theme, "Mini uygulamada data-app-theme olmalı");
  assert.ok(modUiState.motion, "Mini uygulamada data-app-motion olmalı");
  assert.ok(modUiState.labels.includes("Özelleştir"));
  assert.ok(modUiState.labels.includes("Sürüm Notu"));
  assert.ok(modUiState.labels.includes("Yayınla"));

  // Öz test düğmesi & Özelleştir penceresi
  await js("[...document.querySelectorAll('.os-studio-bar button')].find(b => b.textContent.includes('Test')).click()");
  await until("[...document.querySelectorAll('.os-studio-bar button')].some(b => b.textContent.includes('5/5'))");
  await js("[...document.querySelectorAll('.os-studio-bar button')].find(b => b.textContent === 'Özelleştir').click()");
  await until("document.querySelectorAll('#osModal .os-theme-card').length === 7");
  assert.equal(pageErrors.length, 0, "Hiçbir Chrome sayfasında çalışma hatası olmamalı");
});
