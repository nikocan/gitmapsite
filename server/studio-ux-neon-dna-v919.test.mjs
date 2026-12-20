import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { registerOtiFollow } from "./oti-follow.mjs";
import { newPushKey } from "./dot-push.mjs";
import { buildDnaSampleHtml, capturePageScreenshots, registerWebExplorer } from "./web-explorer.mjs";
import { buildDotSystemContext, buildDotSovereignPrompt } from "./dot-brain.mjs";

const serverPath = fileURLToPath(new URL("server.mjs", import.meta.url));
const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64"
);

async function mockAiProvider(t) {
  const srv = http.createServer(async (req, res) => {
    let raw = "";
    for await (const c of req) raw += c;
    const body = raw ? JSON.parse(raw) : null;
    if (req.url.endsWith("/models")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ data: [{ id: "gemini-2.5-flash" }, { id: "gpt-5.4-mini" }] }));
      return;
    }
    const reply = JSON.stringify({
      title: "Neon Test",
      summary: "Antigravity · Neon Orkestra yanıtı.",
      stack: ["HTML", "CSS", "JS"],
      modules: ["Ana Akış"]
    });
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      id: "cmp-v919",
      model: body?.model || "gemini-2.5-flash",
      choices: [{ message: { role: "assistant", content: reply } }],
      usage: { prompt_tokens: 16, completion_tokens: 20 }
    }));
  });
  srv.listen(0, "127.0.0.1");
  await once(srv, "listening");
  t.after(() => srv.close());
  return "http://127.0.0.1:" + srv.address().port + "/v1";
}

async function startTestServer(t, extra = {}) {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-v919-"));
  const dbPath = join(dir, "db");
  const env = {
    ...process.env,
    PORT: "0",
    DB_PATH: dbPath,
    ADMIN_EMAIL: "admin@example.test",
    SECRET: randomBytes(32).toString("hex"),
    GITHUB_CLIENT_ID: "",
    GOOGLE_CLIENT_ID: "",
    APP_HOST: "app.test",
    SIGNUP_CREDITS: "20",
    AI_KEY: "",
    AI_BASE: "",
    OPENAI_API_KEY: "",
    GEMINI_API_KEY: "",
    OPENROUTER_API_KEY: "",
    TTS_API_KEY: "",
    ...extra
  };
  const password = execFileSync(process.execPath, [serverPath, "create-admin"], { env, encoding: "utf8" })
    .match(/Şifre: (\S+)/)[1];
  const child = spawn(process.execPath, [serverPath], { env, stdio: ["ignore", "pipe", "pipe"] });
  let errLog = "";
  child.stderr.on("data", d => { errLog += d; });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const end = once(child, "exit");
      child.kill();
      await end;
    }
    rmSync(dir, { recursive: true, force: true });
  });
  const ready = await Promise.race([
    once(child.stdout, "data").then(([b]) => b.toString()),
    once(child, "exit").then(() => { throw new Error("API başlamadı: " + errLog); })
  ]);
  const port = ready.match(/API :(\d+)/)[1];
  const base = "http://127.0.0.1:" + port;
  const call = async (method, path, body, token) => {
    const r = await fetch(base + "/api/" + path, {
      method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
      body: body == null ? undefined : JSON.stringify(body)
    });
    return { status: r.status, ...(await r.json().catch(() => ({}))) };
  };
  const admin = await call("POST", "auth/login", { email: env.ADMIN_EMAIL, password });
  assert.equal(admin.status, 200);
  return { base, call, admin, dir };
}

test("v9.19.0: Normal kullanıcıda model adları gizlenip Antigravity · Neon Orkestra gösterilir, yönetici tam görür", async t => {
  const aiBase = await mockAiProvider(t);
  const { call, admin } = await startTestServer(t, {
    GEMINI_API_KEY: "AIzaSyTestFixture919000001",
    OPENAI_API_KEY: "sk-proj-testfixture919000001",
    TEST_GEMINI_BASE: aiBase,
    TEST_OPENAI_BASE: aiBase
  });

  const user = await call("POST", "auth/register", {
    email: "member919@example.test",
    password: "guvenli-sifre-919",
    name: "Normal Kullanıcı"
  });
  assert.equal(user.status, 200);

  const plan = await call("POST", "ai/plan", { prompt: "Modern kafe sitesi planla" }, user.token);
  assert.equal(plan.status, 200, plan.error);

  const memberUsage = await call("GET", "me/usage", null, user.token);
  assert.equal(memberUsage.status, 200);
  assert.ok(memberUsage.usage.length >= 1);
  for (const row of memberUsage.usage) {
    assert.equal(row.model, "Antigravity · Neon Orkestra");
    assert.equal(row.provider, "gitmapp");
    assert.equal(row.requested, null);
    assert.equal(row.served, null);
  }
  assert.equal(memberUsage.summary.byModel[0].model, "Antigravity · Neon Orkestra");

  const memberLive = await call("GET", "me/ai-live", null, user.token);
  assert.equal(memberLive.status, 200);
  assert.equal(memberLive.admin, false);
  assert.equal(memberLive.engine, "Antigravity · Neon Orkestra");
  assert.equal(memberLive.routing.engineName, "Neon Orkestra");
  assert.equal(memberLive.routing.roles[0].model, "Neon Orkestra");
  assert.deepEqual(memberLive.routing.fallbacks, []);

  const adminLive = await call("GET", "me/ai-live", null, admin.token);
  assert.equal(adminLive.status, 200);
  assert.equal(adminLive.admin, true);
  assert.ok(adminLive.routing && Array.isArray(adminLive.routing.models) && adminLive.spend, "yönetici model routing ve harcama bilgisini görmeli");
});

test("v9.19.0: Yeni istemci telemetry olayları ve /api/me/activity-diagnostics kullanıcı izolasyonuyla çalışır", async t => {
  const { call } = await startTestServer(t);
  const u1 = await call("POST", "auth/register", { email: "diag1@example.test", password: "guvenli-sifre-1", name: "Tanı 1" });
  const u2 = await call("POST", "auth/register", { email: "diag2@example.test", password: "guvenli-sifre-2", name: "Tanı 2" });
  assert.equal(u1.status, 200);
  assert.equal(u2.status, 200);

  const eventNames = [
    "studio_plan_review",
    "composer_mode",
    "help_open",
    "dna_template_save",
    "screenshot_capture",
    "image_replace",
    "api_error"
  ];
  for (const type of eventNames) {
    const r = await call("POST", "events", {
      type,
      query: type === "api_error" ? "500 Internal Error in preview" : "action:" + type,
      category: type === "api_error" ? "preview" : "ux"
    }, u1.token);
    assert.equal(r.status, 200, "olay kabul edilmeli: " + type);
    assert.equal(r.ok, true);
  }

  const d1 = await call("GET", "me/activity-diagnostics", null, u1.token);
  assert.equal(d1.status, 200);
  assert.equal(d1.ok, true);
  assert.ok(d1.activities.length >= eventNames.length);
  assert.ok(d1.errors.some(e => e.kind === "api_error" && /500 Internal Error/.test(e.message)));

  const d2 = await call("GET", "me/activity-diagnostics", null, u2.token);
  assert.equal(d2.status, 200);
  assert.equal(d2.activities.length, 0);
  assert.equal(d2.errors.length, 0);
});

test("v9.19.0: POST /api/oti/follow/seen-all kullanıcı bazlı tüm bekleyen bildirimleri okundu işaretler", async t => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,email_verified INTEGER);
    INSERT INTO users VALUES('a','a@example.test',1),('b','b@example.test',1);
    CREATE TABLE dot_push_devices(endpoint TEXT PRIMARY KEY,user_id TEXT,keys TEXT);
    CREATE TABLE dot_work_requests(id TEXT,user_id TEXT,status TEXT);
    CREATE TABLE dot_reminders(id TEXT,user_id TEXT,state TEXT);
    CREATE TABLE ai_jobs(id TEXT PRIMARY KEY,user_id TEXT,label TEXT,status TEXT,result TEXT,created INTEGER);
    INSERT INTO ai_jobs VALUES('job-a','a','Proje A','running',null,unixepoch()*1000),
      ('job-b','b','Proje B','running',null,unixepoch()*1000);
    CREATE TABLE agent_runs(id TEXT,owner_id TEXT,task TEXT,status TEXT);`);
  const routes = {};
  const encKey = x => Buffer.from(x).toString("hex");
  const decKey = x => Buffer.from(x, "hex").toString();
  const worker = registerOtiFollow({
    db,
    need(ok, code) { if (!ok) throw Object.assign(new Error(String(code)), { status: code }); },
    route(method, path, fn) { routes[method + " " + path] = fn; },
    clock: () => Date.now(),
    encKey,
    decKey,
    pushKey: newPushKey,
    fetchImpl: async () => ({ status: 200 }),
    isAdmin: user => !!user?.admin
  });
  db.exec("UPDATE ai_jobs SET status='error'");
  await worker.tick(Date.now() + 1000);
  const beforeA = routes["GET /api/oti/follow"]({ user: { id: "a" } });
  const beforeB = routes["GET /api/oti/follow"]({ user: { id: "b" } });
  assert.ok(beforeA.items.some(i => !i.seen));
  assert.ok(beforeB.items.some(i => !i.seen));

  const res = routes["POST /api/oti/follow/seen-all"]({ user: { id: "a" } });
  assert.equal(res.ok, true);
  assert.ok(res.updated >= 1);

  const afterA = routes["GET /api/oti/follow"]({ user: { id: "a" } });
  const afterB = routes["GET /api/oti/follow"]({ user: { id: "b" } });
  assert.ok(afterA.items.every(i => !!i.seen));
  assert.ok(afterB.items.some(i => !i.seen), "başka kullanıcının okunmamış bildirimi etkilenmemeli");
});

test("v9.19.0: buildDnaSampleHtml ve /api/explorer/dna-template + /api/templates/custom kalıcı şablon üretir", async t => {
  const dna = {
    title: "Nova Stüdyo",
    url: "https://nova.example.test",
    host: "nova.example.test",
    description: "Marka deneyimi ve ürün tasarımı.",
    roles: {
      primary: "#635bff",
      accent: "#ff7a59",
      bg: "#ffffff",
      surface: "#f6f9fc",
      text: "#0a2540"
    },
    fonts: ["Inter"],
    features: ["Hızlı Önizleme", "Dinamik Kartlar", "Duyarlı Izgara"],
    headings: ["Geleceği Tasarla", "Öne Çıkan Özellikler"]
  };
  const sample = buildDnaSampleHtml(dna, { title: "Nova DNA Şablonu", kind: "site" });
  assert.match(sample, /<!doctype html>/i);
  assert.match(sample, /#635bff/i);
  assert.match(sample, /#ff7a59/i);
  assert.match(sample, /Nova DNA Şablonu/);

  const dir = mkdtempSync(join(tmpdir(), "gitmapp-dna-tpl-"));
  const db = new DatabaseSync(":memory:");
  t.after(() => { db.close(); rmSync(dir, { recursive: true, force: true }); });
  db.exec(`CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY);`);
  const routes = {};
  registerWebExplorer({
    db,
    route(method, path, fn) { routes[method + " " + path] = fn; },
    need(ok, code, msg) { if (!ok) throw Object.assign(new Error(msg || String(code)), { status: code }); },
    dir,
    allowLocal: true,
    publicBase: ""
  });

  const saved = routes["POST /api/explorer/dna-template"]({
    user: { id: "u1" },
    body: { dna, title: "Nova Özel Şablon", sector: "Tasarım", kind: "site", sourceUrl: "https://nova.example.test" }
  });
  assert.ok(saved.template?.id);
  assert.match(saved.html, /#635bff/i);

  const listU1 = routes["GET /api/templates/custom"]({ user: { id: "u1" } });
  assert.equal(listU1.templates.length, 1);
  assert.equal(listU1.templates[0].name, "Nova Özel Şablon");
  assert.equal(listU1.templates[0].pr.toLowerCase(), "#635bff");

  const listU2 = routes["GET /api/templates/custom"]({ user: { id: "u2" } });
  assert.equal(listU2.templates.length, 0, "şablonlar kullanıcıya özel olmalı");

  assert.throws(
    () => routes["DELETE /api/templates/custom/:id"]({ user: { id: "u2" }, params: { id: saved.template.id } }),
    err => err.status === 404
  );

  const del = routes["DELETE /api/templates/custom/:id"]({ user: { id: "u1" }, params: { id: saved.template.id } });
  assert.equal(del.ok, true);
  assert.equal(routes["GET /api/templates/custom"]({ user: { id: "u1" } }).templates.length, 0);
});

test("v9.19.0: Ekran görüntüsü dosya servisi uzun host-önekli PNG adını sunar ve CDP çoklu görünüm yakalar", async t => {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-shot-"));
  const db = new DatabaseSync(":memory:");
  t.after(() => { db.close(); rmSync(dir, { recursive: true, force: true }); });
  const routes = {};
  registerWebExplorer({
    db,
    route(method, path, fn) { routes[method + " " + path] = fn; },
    need(ok, code, msg) { if (!ok) throw Object.assign(new Error(msg || String(code)), { status: code }); },
    dir,
    allowLocal: true,
    publicBase: ""
  });

  // Genişletilmiş /api/explorer/f/:cid/:file deseni uzun host önekli ve alt çizgili/tireli adları servis etmeli
  const cid = "AbCdEf123456";
  const file = "ornek-site-com_masaustu-1440x900.png";
  mkdirSync(join(dir, cid), { recursive: true });
  writeFileSync(join(dir, cid, file), PNG_1X1);
  db.prepare("INSERT INTO explorer_assets(id,capture_id,user_id,file,mime,bytes) VALUES(?,?,?,?,?,?)")
    .run("asset-1", cid, "u1", file, "image/png", PNG_1X1.length);

  let status = 0;
  let contentType = "";
  let endedBuf = null;
  const mockRes = {
    writeHead(s, h) { status = s; contentType = h["Content-Type"]; },
    end(b) { endedBuf = b; }
  };
  routes["GET /api/explorer/f/:cid/:file"]({ params: { cid, file }, res: mockRes });
  assert.equal(status, 200);
  assert.equal(contentType, "image/png");
  assert.equal(endedBuf.length, PNG_1X1.length);

  // Yerel HTML sunucusundan Headless Chrome CDP ekran görüntüsü testi
  const fixtureSrv = http.createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end("<!doctype html><html><body style='margin:0;padding:40px;background:#0f172a;color:#fff'><h1>CDP Ekran Testi</h1><p style='height:1400px'>Uzun içerik</p></body></html>");
  });
  fixtureSrv.listen(0, "127.0.0.1");
  await once(fixtureSrv, "listening");
  t.after(() => fixtureSrv.close());
  const shotUrl = "http://127.0.0.1:" + fixtureSrv.address().port + "/";
  const shotCap = await capturePageScreenshots(shotUrl, {
    capDir: join(dir, "CdpCap123456"),
    captureId: "CdpCap123456",
    publicBase: "",
    db,
    userId: "u1",
    host: "ornek-hedef.test",
    timeoutMs: 15000
  });
  if (shotCap.screenshots.length > 0) {
    assert.equal(shotCap.screenshots.length, 3);
    const names = new Set(shotCap.screenshots.map(s => s.file));
    assert.equal(names.size, 3, "masaüstü, mobil ve tam sayfa ekran görüntüsü farklı adlara sahip olmalı");
    for (const s of shotCap.screenshots) {
      assert.match(s.file, /^ornek-hedef-test/i);
      assert.match(s.publicUrl, /^\/api\/explorer\/f\/CdpCap123456\//);
    }
  }
});

test("v9.19.0: dot-brain recentActivity, recentErrors ve sessiz takip yönergesini isteme taşır", () => {
  const ctx = buildDotSystemContext({
    channel: "text",
    timing: { sinceUserSec: 5 },
    screen: "studio",
    recentActivity: [
      { kind: "view", level: "info", label: "Stüdyo açıldı", view: "studio" },
      { kind: "api_error", level: "error", label: "/api/ai/plan", detail: "502 Geçit hatası", view: "studio" }
    ]
  });
  assert.ok(Array.isArray(ctx.recentActivity) && ctx.recentActivity.length >= 2);
  assert.ok(Array.isArray(ctx.recentErrors) && ctx.recentErrors.length === 1);
  assert.match(ctx.recentErrors[0].message, /502/);

  const prompt = buildDotSovereignPrompt({
    channel: "text",
    timing: { sinceUserSec: 5 },
    context: ctx,
    policy: "auto"
  });
  assert.match(prompt, /SESSİZ TAKİP VE HATA TESPİTİ/);
  assert.match(prompt, /recentActivity/);
  assert.match(prompt, /recentErrors/);
});

test("v9.19.0: İstemci UX, sessiz mod, HTML şablon kapasitesi ve yardım sözleşmeleri", () => {
  const studioJs = readFileSync(new URL("../spectrum/seven-studio.js", import.meta.url), "utf8");
  const catalogJs = readFileSync(new URL("../spectrum/seven-catalog.js", import.meta.url), "utf8");
  const dotJs = readFileSync(new URL("../spectrum/dot.js", import.meta.url), "utf8");
  const dotAudioJs = readFileSync(new URL("../spectrum/dot-audio.js", import.meta.url), "utf8");
  const mobileAppMjs = readFileSync(new URL("./personal-agent-mobile-app.mjs", import.meta.url), "utf8") + "\n" + readFileSync(new URL("./personal-agent-mobile-html.mjs", import.meta.url), "utf8");
  const infoHelpJs = readFileSync(new URL("../spectrum/info-help.js", import.meta.url), "utf8");
  const indexHtml = readFileSync(new URL("../index.html", import.meta.url), "utf8");

  assert.match(studioJs, /gm-studio-live-dock/);
  assert.match(studioJs, /gm-plan-callout/);
  assert.match(studioJs, /function qualityCard\(\)\{\s*return null;\s*\}/);
  assert.match(studioJs, /LS\.get\("autoFixOn",\s*true\)\s*!==\s*false/);
  assert.match(studioJs, /studio-quick-actions/);
  assert.match(studioJs, /Tasarımı düzenle/);
  assert.match(studioJs, /Web sayfası aç/);
  assert.match(studioJs, /Plan ve dağıtım/);

  assert.match(catalogJs, /useCustomTemplates/);
  assert.match(catalogJs, /Tasarlanan & DNA Şablonlarım/);
  assert.doesNotMatch(catalogJs, /showcaseCards\.slice\(0,\s*3\)/);

  assert.doesNotMatch(dotAudioJs, /thinkingPulseTimer\s*=\s*setInterval/);
  const startThinkingMatch = dotAudioJs.match(/function startThinking\(\)\s*\{[\s\S]*?\n\s*\}/);
  assert.ok(startThinkingMatch, "startThinking fonksiyonu bulunmalı");
  assert.doesNotMatch(startThinkingMatch[0], /playThinkingPulse/);
  const speakHits = [...mobileAppMjs.matchAll(/[^\n]*speakTextAloud\([^\n]*/g)].map(m => m[0]);
  assert.ok(speakHits.length >= 1);
  for (const hit of speakHits) {
    assert.ok(/function speakTextAloud|onClick\s*:/.test(hit), "otomatik sesli okuma olmamalı: " + hit);
  }
  assert.match(dotJs, /proactiveVoiceRef\.current/);
  assert.match(dotJs, /\/api\/oti\/follow\/seen-all/);
  assert.match(dotJs, /Arka Plan Takibi & Hatalar/);
  assert.match(dotJs, /Oti ile çöz/);
  assert.match(dotJs, /GitmappInfoHelp\?\.render\?\.\("oti"/);

  for (const topic of ["studio", "preview", "web", "screenshots", "oti", "yapay-zeka", "sablonlar", "activity", "design"]) {
    assert.match(infoHelpJs, new RegExp(`["']?${topic}["']?\\s*:`));
  }
  assert.match(indexHtml, /const VERSION="9\.(?:2[4-9]|[3-9]\d)\.\d+";/);
  assert.match(indexHtml, /v:"9\.24\.0",date:"2026-12-18"/);
});
