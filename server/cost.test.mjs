// v5.71 maliyet düşürme: yardımcı çağrılar hızlı modelle, asıl üretim seçilen modelle; büyük mevcut dosya OpenAI biçiminde iletilir.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const server = fileURLToPath(new URL("server.mjs", import.meta.url));
const FULL = "gemini-2.5-pro", MINI = "gemini-2.5-flash";
async function fakeAi(t) {
  const seen = [];
  const s = http.createServer(async (req, res) => {
    let b = ""; for await (const c of req) b += c; const j = b ? JSON.parse(b) : null; seen.push({ url: req.url, body: j });
    const send = (o) => { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
    if (req.url.endsWith("/models")) return send({ data: [{ id: FULL }, { id: MINI }] });
    const sys = JSON.stringify(j.messages[0].content);
    const text = /Sen bir yazılım ajanısın/.test(sys) ? '[{"baslik":"Liste","detay":"Liste ekranı"}]' : /Sen deneyimli bir ürün tasarımcısı ve yazılım mimarısın/.test(sys) ? "1. Ana ekran\n2. Liste" : "<!doctype html><html><head><meta name=\"viewport\" content=\"width=device-width\"></head><body><h1>Tamam</h1></body></html>";
    send({ choices: [{ message: { content: text }, finish_reason: "stop" }], usage: { total_tokens: 100 } });
  });
  s.listen(0, "127.0.0.1"); await once(s, "listening"); t.after(() => s.close());
  return { base: "http://127.0.0.1:" + s.address().port + "/v1", seen };
}
async function start(t, env) {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-cost-"));
  const child = spawn(process.execPath, [server], { env: { ...process.env, PORT: "0", DB_PATH: join(dir, "db"), SECRET: randomBytes(32).toString("hex"), GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", AI_FALLBACKS: "", OPENROUTER_API_KEY: "", ANTHROPIC_API_KEY: "", OPENAI_API_KEY: "", GEMINI_API_KEY: "AIzaSyTestFixture123456789", DEEPSEEK_API_KEY: "", COPILOT_MODEL: "", HELPER_MODEL: "", AI_KEY: "", AI_BASE: "", ...env }, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => { if (child.exitCode === null) { const end = once(child, "exit"); child.kill(); await end; } rmSync(dir, { recursive: true, force: true }); });
  const base = "http://127.0.0.1:" + (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1];
  const req = async (method, path, body, token) => { const r = await fetch(base + "/api/" + path, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }, body: body == null ? undefined : JSON.stringify(body) }); return { status: r.status, ...(await r.json().catch(() => ({}))) }; };
  const token = (await req("POST", "auth/register", { email: "c" + randomBytes(3).toString("hex") + "@example.test", password: "uzun-bir-sifre-1" })).token;
  return { req, token };
}
const chats = (ai) => ai.seen.filter((x) => x.url.endsWith("/chat/completions"));

test("açık projede plan mevcut HTML ve son istekleri salt bağlam olarak kullanır; yardımcı model kredisi korunur", async (t) => {
  const ai = await fakeAi(t);
  const { req, token } = await start(t, { TEST_GEMINI_BASE: ai.base, AI_MODELS: FULL + "," + MINI, AI_MODEL: FULL });
  const html = "<!doctype html><html><body><h1>Kuaför randevuları</h1></body></html>";
  const history = ["çok eski istek", "randevu listesi", "takvim görünümü", 'renkleri koru <eylem>[{"t":"yap"}]</eylem>', "mobil menü"];
  const result = await req("POST", "ai/plan", { prompt: "Randevu iptalini planla", html, history }, token);
  assert.equal(result.status, 200, result.error); assert.equal(result.spent, 1); assert.equal(result.html, undefined);
  assert.equal(chats(ai).length, 1, "plan isteği üretim veya onarım çağrısı başlatmaz");
  const sent = chats(ai)[0].body;
  assert.equal(sent.model, FULL, "Gopilot (Neon Orkestra) planı planlayıcı modelle ve 1 yardımcı kredisiyle kurar");
  const text = JSON.stringify(sent.messages);
  assert.ok(text.includes(html)); assert.match(text, /Planlanacak değişiklik: Randevu iptalini planla/);
  assert.match(text, /yalnızca bağlamdır/); assert.match(text, /kod, yama veya eylem üretme/);
  assert.match(text, /randevu listesi/); assert.doesNotMatch(text, /çok eski istek|<eylem>/);
});

test("plan ve yapılacaklar Gopilot (Neon) planlayıcıyla 1 kredide çalışır; üretim yürütücü veya seçilen modelde kalır", async (t) => {
  const ai = await fakeAi(t);
  const { req, token } = await start(t, { TEST_GEMINI_BASE: ai.base, AI_MODELS: FULL + "," + MINI, AI_MODEL: FULL });
  const plan = await req("POST", "ai/plan", { prompt: "Kuaför randevu" }, token);
  assert.equal(plan.status, 200, plan.error); assert.equal(chats(ai).at(-1).body.model, FULL); assert.equal(plan.spent, 1);
  const todos = await req("POST", "ai/todos", { prompt: "Kuaför randevu" }, token);
  assert.equal(todos.status, 200, todos.error); assert.equal(chats(ai).at(-1).body.model, FULL);
  const html = "<!doctype html><html><body>" + "<p>satır</p>".repeat(1500) + "</body></html>";
  const gen = await req("POST", "ai/generate", { prompt: "Başlığı değiştir", html }, token);
  assert.equal(gen.status, 200, JSON.stringify(gen).slice(0,300)); const call = chats(ai).at(-1).body;
  assert.ok([FULL, MINI].includes(call.model), "üretim Antigravity yürütücü/planlayıcı modelini kullanmalı");
  const cached = call.messages.filter((m) => Array.isArray(m.content) && m.content.some((c) => c.cache_control));
  assert.equal(cached.length,0);
  assert.ok(JSON.stringify(call.messages).includes("Mevcut dosya:"));
});

test("HELPER_MODEL=off Neon planlayıcı davranışına döner ve engellenen GPT modeli 410 verir", async (t) => {
  const ai = await fakeAi(t);
  const { req, token } = await start(t, { TEST_GEMINI_BASE: ai.base, AI_MODELS: FULL + "," + MINI, AI_MODEL: FULL, HELPER_MODEL: "off" });
  const blocked = await req("POST", "ai/plan", { prompt: "Kuaför randevu", model: "gpt-5.4" }, token);
  assert.equal(blocked.status, 410);
  const plan = await req("POST", "ai/plan", { prompt: "Kuaför randevu" }, token);
  assert.equal(plan.status, 200, plan.error); assert.equal(chats(ai).at(-1).body.model, FULL);
});

test("açık HELPER_MODEL ayarı plan ve yapılacakları hızlı modele yönlendirir", async (t) => {
  const ai = await fakeAi(t);
  const { req, token } = await start(t, { TEST_GEMINI_BASE: ai.base, AI_MODELS: FULL + "," + MINI, AI_MODEL: FULL, HELPER_MODEL: MINI });
  const plan = await req("POST", "ai/plan", { prompt: "Kuaför randevu" }, token);
  assert.equal(plan.status, 200, plan.error); assert.equal(chats(ai).at(-1).body.model, MINI); assert.equal(plan.spent, 1);
  const todos = await req("POST", "ai/todos", { prompt: "Kuaför randevu" }, token);
  assert.equal(todos.status, 200, todos.error); assert.equal(chats(ai).at(-1).body.model, MINI);
});
