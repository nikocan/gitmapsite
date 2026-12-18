import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { registerGeminiImageRoutes, GEMINI_IMAGE_MODELS } from "./gemini-image.mjs";

const serverPath = fileURLToPath(new URL("server.mjs", import.meta.url));
const PNG_1X1 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

async function mockProvider(t, models, opts = {}) {
  const seen = [];
  const srv = http.createServer(async (req, res) => {
    let raw = "";
    for await (const c of req) raw += c;
    const body = raw ? JSON.parse(raw) : null;
    seen.push({ method: req.method, url: req.url, auth: req.headers.authorization, body });
    if (req.url.endsWith("/models")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ data: models.map(id => ({ id })) }));
      return;
    }
    if (opts.status && opts.status >= 400) {
      res.writeHead(opts.status, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: { message: "mock error " + opts.status } }));
      return;
    }
    const model = body?.model || models[0];
    const reply = JSON.stringify({
      title: "Faz 1 Test",
      summary: "Gopilot (Neon Orkestra) planı.",
      stack: ["HTML", "JS"],
      modules: ["Ana Akış"]
    });
    if (body?.stream) {
      res.writeHead(200, { "Content-Type": "text/event-stream" });
      res.end(`data: ${JSON.stringify({ id: "c1", model, choices: [{ delta: { content: "Gopilot (Neon Orkestra) hazır." } }] })}\n\ndata: [DONE]\n\n`);
      return;
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      id: "c1",
      model,
      choices: [{ message: { role: "assistant", content: reply } }],
      usage: { prompt_tokens: 18, completion_tokens: 24 }
    }));
  });
  srv.listen(0, "127.0.0.1");
  await once(srv, "listening");
  t.after(() => srv.close());
  return { base: "http://127.0.0.1:" + srv.address().port + "/v1", seen };
}

async function startServer(t, extra = {}, { drainAdminCredits = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-phase1-"));
  const dbPath = join(dir, "db");
  const env = {
    ...process.env,
    PORT: "0",
    DB_PATH: dbPath,
    ADMIN_EMAIL: "owner@example.test",
    SECRET: randomBytes(32).toString("hex"),
    GITHUB_CLIENT_ID: "",
    GOOGLE_CLIENT_ID: "",
    APP_HOST: "app.test",
    SIGNUP_CREDITS: "10",
    AI_KEY: "",
    AI_BASE: "",
    OPENAI_API_KEY: "",
    GEMINI_API_KEY: "",
    OPENROUTER_API_KEY: "",
    TTS_API_KEY: "",
    ...extra
  };
  const cli = cmd => execFileSync(process.execPath, [serverPath, cmd], { env, encoding: "utf8" });
  const password = cli("create-admin").match(/Şifre: (\S+)/)[1];
  if (drainAdminCredits) {
    const db = new DatabaseSync(dbPath);
    db.prepare("UPDATE users SET credits=0 WHERE email=?").run(env.ADMIN_EMAIL);
    db.close();
  }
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
  const appCall = (method, path, body, ip = "1.1.1.1") => new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const rq = http.request({
      host: "127.0.0.1",
      port,
      path,
      method,
      headers: { Host: "app.test", "X-Real-IP": ip, ...(data ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(data) } : {}) }
    }, res => {
      let out = "";
      res.on("data", c => { out += c; });
      res.on("end", () => {
        let parsed = {};
        try { parsed = JSON.parse(out); } catch {}
        resolve({ status: res.statusCode, text: out, ...parsed });
      });
    });
    rq.on("error", reject);
    if (data) rq.write(data);
    rq.end();
  });
  const adminLogin = await call("POST", "auth/login", { email: env.ADMIN_EMAIL, password });
  assert.equal(adminLogin.status, 200);
  return { base, port, call, appCall, admin: adminLogin };
}

test("Faz 1: Yönetici 0 krediyle bile yapay zekâ ve uygulama içi AI uçlarında asla kesilmez", async t => {
  const gemini = await mockProvider(t, ["gemini-2.5-flash", "gemini-2.5-pro"]);
  const openrouter = await mockProvider(t, ["google/gemini-2.5-pro", "anthropic/claude-sonnet-4.5"]);
  const { call, appCall, admin } = await startServer(t, {
    GEMINI_API_KEY: "AIzaSyTestFixture123456789",
    OPENROUTER_API_KEY: "sk-or-v1-testfixture123456789",
    TEST_GEMINI_BASE: gemini.base,
    TEST_OPENROUTER_BASE: openrouter.base
  }, { drainAdminCredits: true });

  const me = await call("GET", "auth/me", null, admin.token);
  assert.equal(me.status, 200);
  assert.equal(me.user.admin, true);
  assert.equal(me.user.unlimitedCredits, true);
  assert.equal(me.user.credits, 0);

  const usage0 = await call("GET", "me/usage", null, admin.token);
  assert.equal(usage0.status, 200);
  assert.equal(usage0.unlimitedCredits, true);

  const plan = await call("POST", "ai/plan", { prompt: "Basit bir web uygulaması planla" }, admin.token);
  assert.equal(plan.status, 200, plan.error);

  const copilot = await call("POST", "ai/copilot", {
    messages: [{ role: "user", content: "Nasıl geliştirilir?" }],
    title: "Test",
    mode: "sohbet"
  }, admin.token);
  assert.equal(copilot.status, 200, copilot.error);

  // Uygulama içi AI önizleme ve canlı uygulama (perIp=1, dailyCap=1 olsada admin için sınırsız)
  const gmaiOn = await call("PUT", "gmai/settings", { on: true, dailyCap: 1, perIp: 1 }, admin.token);
  assert.equal(gmaiOn.status, 200);
  const p1 = await call("POST", "gmai/preview/chat", { messages: [{ role: "user", content: "Merhaba" }] }, admin.token);
  const p2 = await call("POST", "gmai/preview/chat", { messages: [{ role: "user", content: "Tekrar" }] }, admin.token);
  assert.equal(p1.status, 200, p1.error);
  assert.equal(p2.status, 200, p2.error);

  const created = await call("POST", "apps", { title: "Admin App", html: "<!doctype html><html><body><h1>Test</h1></body></html>" }, admin.token);
  assert.equal(created.status, 200);
  assert.equal((await call("POST", "apps/" + created.app.id + "/publish", { slug: "admin-kafe" }, admin.token)).status, 200);
  const pub1 = await appCall("POST", "/admin-kafe/_ai/chat", { messages: [{ role: "user", content: "İlk" }] }, "9.9.9.9");
  const pub2 = await appCall("POST", "/admin-kafe/_ai/chat", { messages: [{ role: "user", content: "İkinci" }] }, "9.9.9.8");
  assert.equal(pub1.status, 200, pub1.error);
  assert.equal(pub2.status, 200, pub2.error);

  const usage1 = await call("GET", "me/usage", null, admin.token);
  assert.equal(usage1.credits, 0, "yönetici kredisi eksiye düşmemeli");
  assert.ok(usage1.usage.length >= 2, "kullanım ve token kayıtları korunmalı");
  assert.ok(usage1.usage.every(u => u.credits === 0));
});

test("Faz 1: Görsel üretimi 0 krediyle normal üyede 402 verirken yöneticide sınırsız çalışır, eski uç 410 döner", async t => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY,credits INTEGER);
    CREATE TABLE user_keys(user_id TEXT,provider TEXT,enc TEXT);
    CREATE TABLE credit_log(user_id TEXT,amount INTEGER,reason TEXT);
    CREATE TABLE usage(user_id TEXT,kind TEXT,provider TEXT,model TEXT,tokens INTEGER,credits INTEGER,requested TEXT,served TEXT);
    INSERT INTO users VALUES('admin-1',0),('member-1',0);`);
  const routes = new Map();
  registerGeminiImageRoutes({
    route: (method, path, handler) => routes.set(method + " " + path, handler),
    need: (cond, status, msg) => { if (!cond) throw Object.assign(new Error(msg), { status }); },
    str: (v, max, name, req) => {
      if (v == null || v === "") {
        if (req) throw Object.assign(new Error(name + " gerekli"), { status: 400 });
        return null;
      }
      return String(v).slice(0, max);
    },
    q: sql => db.prepare(sql),
    decKey: v => v,
    getPlatformKey: () => "AIzaSyTestGeminiImageKey123456789",
    getBaseUrl: () => "https://mock-gemini.example",
    isAdmin: u => u?.id === "admin-1",
    fetchImpl: async url => {
      if (String(url).endsWith("/models")) return new Response(JSON.stringify({ data: GEMINI_IMAGE_MODELS.map(({ id }) => ({ id })) }), { status: 200 });
      return new Response(JSON.stringify({
        candidates: [{ content: { parts: [{ inlineData: { mimeType: "image/png", data: PNG_1X1 } }] } }],
        usageMetadata: { totalTokenCount: 42 }
      }), { status: 200 });
    }
  });
  const callImg = (user, body) => routes.get("POST /api/media/gemini-image")({ user, body, params: {} });
  await assert.rejects(callImg({ id: "member-1" }, { prompt: "Logo" }), { status: 402 });
  await assert.rejects(routes.get("POST /api/media/openai-image")({ user: { id: "admin-1" }, body: { prompt: "Logo" }, params: {} }), { status: 410 });
  const res = await callImg({ id: "admin-1" }, { prompt: "Logo" });
  assert.equal(res.credits, 0);
  assert.equal(res.images.length, 1);
  assert.equal(db.prepare("SELECT credits FROM users WHERE id='admin-1'").get().credits, 0);
  assert.equal(db.prepare("SELECT credits FROM usage WHERE user_id='admin-1'").get().credits, 0);
});

test("Faz 1: Normal üyeye model listesi kapalıdır, Gemini öncelikli yönlenir ve admin anahtar doğrulaması çalışır", async t => {
  const gemini = await mockProvider(t, ["gemini-2.5-flash", "gemini-2.5-pro"]);
  const openrouter = await mockProvider(t, ["google/gemini-2.5-pro", "anthropic/claude-sonnet-4.5"]);
  const { call, admin } = await startServer(t, {
    GEMINI_API_KEY: "AIzaSyTestFixture123456789",
    OPENROUTER_API_KEY: "sk-or-v1-testfixture123456789",
    TEST_GEMINI_BASE: gemini.base,
    TEST_OPENROUTER_BASE: openrouter.base
  });

  const reg = await call("POST", "auth/register", {
    email: "yenikullanici@example.test",
    password: "uzun-guvenli-sifre-1",
    name: "Yeni Kullanıcı"
  });
  assert.equal(reg.status, 200);
  assert.equal(reg.user.unlimitedCredits, false);

  const memberCatalog = await call("GET", "ai/models", null, reg.token);
  assert.equal(memberCatalog.status, 200);
  assert.equal(memberCatalog.managed, true);
  assert.equal(memberCatalog.admin, false);
  assert.equal(memberCatalog.engineName, "Neon Orkestra");
  assert.deepEqual(memberCatalog.platform, []);
  assert.deepEqual(memberCatalog.antigravityModels, []);
  assert.deepEqual(memberCatalog.byok, []);

  const adminCatalog = await call("GET", "ai/models", null, admin.token);
  assert.equal(adminCatalog.status, 200);
  assert.equal(adminCatalog.providerPolicy, "multi-provider");
  assert.equal(adminCatalog.displayBrand, "Gopilot");
  assert.equal(adminCatalog.engineName, "Neon Orkestra");
  assert.equal(adminCatalog.antigravityModels[0].id, "antigravity/neon-orchestrator");
  assert.equal(adminCatalog.antigravityModels[0].name, "Gopilot");
  assert.equal(adminCatalog.antigravityModels[0].engine, "Neon Orkestra");
  const caps = adminCatalog.antigravityModels[0].capabilities.join(" ");
  assert.match(caps, /Uygulama/i);
  assert.match(caps, /Web/i);
  assert.match(caps, /Oyun/i);

  const plan = await call("POST", "ai/plan", { prompt: "Oyun fikri planla" }, reg.token);
  assert.equal(plan.status, 200, plan.error);
  const copilot = await call("POST", "ai/copilot", { messages: [{ role: "user", content: "Başlayalım mı?" }], title: "Oyun", mode: "sohbet" }, reg.token);
  assert.equal(copilot.status, 200, copilot.error);
  assert.ok(gemini.seen.filter(x => x.body).length >= 2, "Gemini (Neon) öncelikli yönlenmeli");
  assert.equal(openrouter.seen.filter(x => x.body).length, 0, "Gemini sağlıklı iken OpenRouter yedeğine atlamamalı");

  // Yönetici anahtar doğrulaması
  assert.equal((await call("PUT", "admin/ai", { name: "GEMINI_API_KEY", value: "AIzaSyValidKeyChange123456" }, admin.token)).status, 200);
  assert.equal((await call("PUT", "admin/ai", { name: "OPENAI_API_KEY", value: "sk-proj-validkeychange123456" }, admin.token)).status, 410);
  assert.equal((await call("PUT", "admin/ai", { name: "OPENROUTER_API_KEY", value: "sk-or-v1-validkeychange123456" }, admin.token)).status, 200);
  assert.equal((await call("PUT", "admin/ai", { name: "GEMINI_API_KEY", value: "sk-proj-wrongprefix123456" }, admin.token)).status, 400);
  assert.equal((await call("PUT", "admin/ai", { name: "OPENROUTER_API_KEY", value: "sk-proj-wrongprefix123456" }, admin.token)).status, 400);
});
