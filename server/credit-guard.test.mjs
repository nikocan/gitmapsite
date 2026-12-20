import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import {
  DAILY_FREE_REPAIR_QUOTA,
  sanitizeGuardInput,
  evaluateCreditCap,
  qualifiesForFreeRepair,
  registerCreditGuard,
} from "./credit-guard.mjs";

function makeHarness() {
  const db = new DatabaseSync(":memory:");
  db.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT, credits INTEGER DEFAULT 0);
    CREATE TABLE usage(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, credits INTEGER DEFAULT 0, created TEXT DEFAULT (datetime('now')));
    INSERT INTO users(id, email, credits) VALUES ('u1','u1@test.local',50),('u2','u2@test.local',0),('adm','adm@test.local',0);
    INSERT INTO usage(user_id, credits) VALUES ('u1', 12);
  `);

  const routes = [];
  const route = (method, pattern, handler) => {
    const keys = [];
    const rx = new RegExp("^" + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return "([^/]+)"; }) + "$");
    routes.push({ method, rx, keys, handler });
  };
  const need = (cond, status, message) => {
    if (!cond) throw Object.assign(new Error(message), { status });
  };
  class HttpErr extends Error {
    constructor(status, message) { super(message); this.status = status; }
  }
  const isAdmin = (u) => u?.id === "adm";

  const guard = registerCreditGuard({ db, route, need, HttpErr, isAdmin });

  async function call(method, rawUrl, { user = null, body = {} } = {}) {
    const url = new URL("https://api.gitmapp.test" + rawUrl);
    for (const r of routes) {
      if (r.method !== method) continue;
      const m = r.rx.exec(url.pathname);
      if (!m) continue;
      try {
        const data = await r.handler({ user, body, params: {}, url });
        return { status: 200, data };
      } catch (err) {
        return { status: err.status || 500, data: { error: err.message, ...(err.extra || {}) } };
      }
    }
    return { status: 404, data: { error: "Yol bulunamadı" } };
  }

  return { db, guard, call };
}

test("sanitizeGuardInput ve evaluateCreditCap sınırları ve muafiyetleri doğrular", () => {
  const clean = sanitizeGuardInput({ monthlyCap: 250.9, perTaskCap: -5, autoPauseBelow: 999999, freezeMode: 1, freezeReason: "  İnceleme  " });
  assert.deepEqual(clean, {
    monthlyCap: 250,
    perTaskCap: 0,
    autoPauseBelow: 100000,
    freezeMode: true,
    freezeReason: "İnceleme",
  });

  // perTaskCap
  assert.equal(evaluateCreditCap({ guard: { perTaskCap: 2 }, requestedCredits: 3, balance: 50, monthSpent: 0 }).code, "per_task_cap");
  // monthlyCap
  assert.equal(evaluateCreditCap({ guard: { monthlyCap: 15 }, requestedCredits: 4, balance: 50, monthSpent: 12 }).code, "monthly_cap");
  // autoPauseBelow
  assert.equal(evaluateCreditCap({ guard: { autoPauseBelow: 10 }, requestedCredits: 5, balance: 14, monthSpent: 0 }).code, "auto_pause_below");
  // admin / freeRepair muafiyeti
  assert.equal(evaluateCreditCap({ guard: { perTaskCap: 1, monthlyCap: 1 }, requestedCredits: 5, balance: 0, monthSpent: 99, isAdminUser: true }).allowed, true);
  assert.equal(evaluateCreditCap({ guard: { perTaskCap: 1, monthlyCap: 1 }, requestedCredits: 5, balance: 0, monthSpent: 99, freeRepair: true }).allowed, true);
  assert.equal(evaluateCreditCap({ guard: { monthlyCap: 20, perTaskCap: 5, autoPauseBelow: 10 }, requestedCredits: 3, balance: 20, monthSpent: 10 }).allowed, true);
});

test("qualifiesForFreeRepair kanıtsız / sahte ücretsiz onarım isteklerini reddeder", () => {
  assert.equal(qualifiesForFreeRepair({ kind: "build", body: { repairMode: "auto_preview", html: "", repairEvidence: ["TypeError"] } }).qualified, false);
  assert.equal(qualifiesForFreeRepair({ kind: "build", body: { repairMode: "auto_preview", html: "<p>x</p>", repairEvidence: [] } }).qualified, false);
  assert.equal(qualifiesForFreeRepair({ kind: "build", body: { repairMode: "normal", html: "<p>x</p>", repairEvidence: ["TypeError"] } }).qualified, false);
  assert.deepEqual(qualifiesForFreeRepair({ kind: "build", body: { repairMode: "auto_preview", html: "<p>x</p>", repairEvidence: ["TypeError"] } }), { qualified: true, repairKind: "auto_preview" });

  // review: repairFix true olsa bile sözdizimi hatası veya repairEvidence yoksa false
  assert.equal(qualifiesForFreeRepair({ kind: "review", body: { repairFix: true, html: "<html><body><script>const ok=1;</script></body></html>" } }).qualified, false);
  assert.deepEqual(qualifiesForFreeRepair({ kind: "review", body: { repairFix: true, html: "<html><body><script>const ok=1;</script></body></html>", repairEvidence: ["Bos ekran"] } }), { qualified: true, repairKind: "review_fix" });
  assert.deepEqual(qualifiesForFreeRepair({ kind: "review", body: { repairFix: true, html: "<html><body><script>const bad=;</script></body></html>" } }), { qualified: true, repairKind: "review_fix" });
});

test("credit-guard HTTP uçları kimlik/izolasyon korur, üst düzey credits dönmez ve günlük 5 ücretsiz onarım kotasını uygular", async () => {
  const { guard, call } = makeHarness();
  const u1 = { id: "u1" };
  const u2 = { id: "u2" };

  assert.equal((await call("GET", "/api/me/credit-guard")).status, 401);
  assert.equal((await call("PUT", "/api/me/credit-guard", { body: { monthlyCap: 50 } })).status, 401);
  assert.equal((await call("POST", "/api/me/credit-guard/freeze", { body: { enabled: true } })).status, 401);

  const init = await call("GET", "/api/me/credit-guard", { user: u1 });
  assert.equal(init.status, 200);
  assert.equal("credits" in init.data, false, "Üst düzey credits alanı crEvent çakışması yaratmamalı");
  assert.equal(init.data.stats.monthSpent, 12);
  assert.equal(init.data.stats.freeRepairsRemaining, DAILY_FREE_REPAIR_QUOTA);

  // Ayar kaydetme ve izolasyon
  const put = await call("PUT", "/api/me/credit-guard", { user: u1, body: { monthlyCap: 100, perTaskCap: 5, autoPauseBelow: 10, freezeMode: false } });
  assert.equal(put.status, 200);
  assert.equal(put.data.guard.monthlyCap, 100);
  assert.equal((await call("GET", "/api/me/credit-guard", { user: u2 })).data.guard.monthlyCap, 0);

  // Dondurma aç/kapat
  const fr = await call("POST", "/api/me/credit-guard/freeze", { user: u1, body: { enabled: true, reason: "Canlı öncesi" } });
  assert.equal(fr.data.guard.freezeMode, true);
  assert.throws(() => guard.assertNotFrozen(u1, "write"), (err) => err.status === 423);
  // unfreezeApply açık onayıyla geçer
  assert.doesNotThrow(() => guard.assertNotFrozen(u1, "write", { unfreezeApply: true }));
  // u2 etkilenmez
  assert.doesNotThrow(() => guard.assertNotFrozen(u2, "write"));

  // Günlük 5 ücretsiz onarım kotası
  for (let i = 0; i < DAILY_FREE_REPAIR_QUOTA; i++) {
    const chk = guard.checkFreeRepair(u2, "build", { repairMode: "auto_preview", html: "<p>a</p>", repairEvidence: ["err"] });
    assert.equal(chk.freeRepair, true);
    guard.recordFreeRepair(u2.id, { kind: chk.repairKind, creditsSaved: 3 });
  }
  const exhausted = guard.checkFreeRepair(u2, "build", { repairMode: "auto_preview", html: "<p>a</p>", repairEvidence: ["err"] });
  assert.equal(exhausted.freeRepair, false);
  assert.equal(exhausted.quotaExhausted, true);
  const st2 = (await call("GET", "/api/me/credit-guard", { user: u2 })).data.stats;
  assert.equal(st2.freeRepairsRemaining, 0);
  assert.equal(st2.totalCreditsSaved, 15);
});

test("gerçek sunucu: 0 bakiyede ücretsiz sistem onarımı, 409 kredi tavanı ve 423 dondurma modu çalışır", { timeout: 30000 }, async (t) => {
  const sampleHtml = `<!-- ÖZET:\nTamamlandı.\n-->\n<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Demo</title></head><body><h1>Merhaba</h1></body></html>`;
  const mockAi = http.createServer(async (req, res) => {
    for await (const _ of req) {}
    const json = (o) => { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
    if (req.url.endsWith("/models")) return json({ data: [{ id: "gpt-5.4-mini" }, { id: "gpt-5.4" }] });
    if (req.url.endsWith("/chat/completions")) {
      const reqBodyText = "plan";
      return json({ choices: [{ message: { content: sampleHtml }, finish_reason: "stop" }], usage: { total_tokens: 40 }, note: reqBodyText });
    }
    return json({});
  });
  await new Promise((r) => mockAi.listen(0, "127.0.0.1", r));
  t.after(() => mockAi.close());

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-cg-srv-"));
  const port = await new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => resolve(p)); });
    s.on("error", reject);
  });

  const child = spawn(process.execPath, [new URL("./server.mjs", import.meta.url).pathname], {
    env: {
      ...process.env,
      PORT: String(port),
      DB_PATH: path.join(dir, "cg.sqlite"),
      HOST: "127.0.0.1",
      SITE_URL: "http://127.0.0.1",
      SECRET: "cg-secret-key-0123456789abcdef0123456789",
      SIGNUP_CREDITS: "0",
      NODE_ENV: "test",
      RUNTIME_VERIFY: "0",
      AI_BASE: `http://127.0.0.1:${mockAi.address().port}/v1`,
      AI_KEY: "sk-" + "proj-" + "testfixture123456789",
      AI_MODEL: "gpt-5.4",
      AI_PROFILE_AUTO: "0",
      GEMINI_API_KEY: "",
      OPENAI_API_KEY: "",
      OPENROUTER_API_KEY: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(() => {
    child.kill("SIGTERM");
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  });

  await new Promise((resolve, reject) => {
    let out = "";
    const timer = setTimeout(() => reject(new Error("Sunucu başlamadı: " + out)), 10000);
    const onData = (d) => {
      out += d.toString();
      if (/Gitmapp API|http:\/\/127\.0\.0\.1:|dinleniyor|hazır/i.test(out)) { clearTimeout(timer); resolve(); }
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    child.once("exit", (code) => { clearTimeout(timer); reject(new Error(`Sunucu kapandı (${code}): ${out}`)); });
  });

  const req = async (method, urlPath, body, token) => {
    const r = await fetch(`http://127.0.0.1:${port}${urlPath}`, {
      method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await r.json().catch(() => ({}));
    return { status: r.status, data };
  };

  // 0 bakiyeli kullanıcı oluştur
  const reg = await req("POST", "/api/auth/register", { email: "zero@test.local", password: "StrongPassword123!", name: "Zero" });
  assert.equal(reg.status, 200);
  const tok = reg.data.token;

  // Kanıtsız normal generate -> 402
  const blocked402 = await req("POST", "/api/ai/generate", { prompt: "Yeni uygulama yap" }, tok);
  assert.equal(blocked402.status, 402);

  // Hata kanıtlı ücretsiz sistem onarımı -> 0 bakiyede bile 200 ve freeRepair: true
  const freeFix = await req("POST", "/api/ai/generate", {
    prompt: "Önizleme hatasını düzelt",
    html: "<!doctype html><html><body><h1>Eski</h1></body></html>",
    repairMode: "auto_preview",
    repairEvidence: ["ReferenceError: foo is not defined"],
  }, tok);
  assert.equal(freeFix.status, 200, JSON.stringify(freeFix.data));
  assert.equal(freeFix.data.freeRepair, true);
  assert.ok(freeFix.data.creditsSaved >= 1);
  assert.equal(freeFix.data.spent, 0);

  // İşlem başı kredi tavanı -> 409 (402'den önce!)
  await req("PUT", "/api/me/credit-guard", { perTaskCap: 1, monthlyCap: 100, autoPauseBelow: 0 }, tok);
  const capped = await req("POST", "/api/ai/generate", { prompt: "Normal büyük özellik ekle", model: "gpt-5.4" }, tok);
  assert.equal(capped.status, 409, JSON.stringify(capped.data));
  assert.equal(capped.data.code, "per_task_cap");

  // Proje kaydet (dondurma kapalıyken çalışır)
  const app = await req("POST", "/api/apps", { title: "Kilit Test", html: "<!doctype html><html><body><h1>OK</h1></body></html>" }, tok);
  assert.equal(app.status, 200);
  const appId = app.data.app.id;

  // Dondurma modunu aç -> generate, PUT /api/apps/:id ve publish HTTP 423 döner
  const froz = await req("POST", "/api/me/credit-guard/freeze", { enabled: true }, tok);
  assert.equal(froz.status, 200);
  assert.equal(froz.data.guard.freezeMode, true);

  assert.equal((await req("POST", "/api/ai/generate", { prompt: "Değiştir" }, tok)).status, 423);
  assert.equal((await req("PUT", `/api/apps/${appId}`, { title: "Değişsin" }, tok)).status, 423);
  assert.equal((await req("POST", `/api/apps/${appId}/publish`, { slug: "kilit-test" }, tok)).status, 423);

  // unfreezeApply: true açık onayıyla yazma geçer
  assert.equal((await req("PUT", `/api/apps/${appId}`, { title: "Açık Onaylı", unfreezeApply: true }, tok)).status, 200);

  // Dondurma kapatılınca tekrar normal çalışır
  await req("POST", "/api/me/credit-guard/freeze", { enabled: false }, tok);
  assert.equal((await req("PUT", `/api/apps/${appId}`, { title: "Normal Güncelleme" }, tok)).status, 200);
  assert.equal((await req("POST", `/api/apps/${appId}/publish`, { slug: "kilit-test" }, tok)).status, 200);
});
