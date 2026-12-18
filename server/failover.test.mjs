import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mockSpeech } from "./test/speech-socket.mjs";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const server = fileURLToPath(new URL("server.mjs", import.meta.url));
// Sahte sağlayıcı: yol ve davranış verilen işleve bırakılır
async function fake(handler) {
  const seen = [];
  const s = http.createServer(async (req, res) => {
    let body = ""; for await (const c of req) body += c;
    const j = body ? JSON.parse(body) : null;
    seen.push({ url: req.url, body: j, auth: req.headers.authorization, apiKey: req.headers["x-goog-api-key"] });
    const [status, out] = handler(req.url, j, req.headers.authorization, req.headers["x-goog-api-key"]);
    res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(out));
  });
  mockSpeech(s, seen);
  s.listen(0, "127.0.0.1"); await once(s, "listening");
  return { base: "http://127.0.0.1:" + s.address().port, seen, close: () => s.close() };
}
async function start(t, env, { withAdmin = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-failover-"));
  const fullEnv = { ...process.env, PORT: "0", DB_PATH: join(dir, "db"), SECRET: randomBytes(32).toString("hex"), GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", OPENAI_API_KEY: "", ...env };
  const adminPassword = withAdmin ? execFileSync(process.execPath, [server, "create-admin"], { env: fullEnv, encoding: "utf8" }).match(/Şifre: (\S+)/)[1] : null;
  const child = spawn(process.execPath, [server], { env: fullEnv, stdio: ["ignore", "pipe", "pipe"] });
  let log = ""; child.stderr.on("data", (d) => { log += d; });
  t.after(async () => { if (child.exitCode === null) { const end = once(child, "exit"); child.kill(); await end; } rmSync(dir, { recursive: true, force: true }); });
  const ready = await Promise.race([once(child.stdout, "data").then(([b]) => b.toString()), once(child, "exit").then(() => { throw new Error("API başlamadı: " + log); })]);
  return { port: ready.match(/API :(\d+)/)[1], adminPassword, log: () => log };
}

test("Geçersiz yedek anahtara atlamaz; platform Gemini->OpenRouter yedekler (OpenAI yok sayılır) ve BYOK izole kalır", async t => {
  const extra = await fake(() => [500, {}]); t.after(() => extra.close());
  for (const status of [400, 401, 402, 403, 404, 429, 503]) {
    const primary = await fake(url => url.endsWith("/models") ? [200, { data: [{ id: "gemini-2.5-pro" }] }] : [status, { error: { message: "request failed" } }]);
    t.after(() => primary.close());
    const { port } = await start(t, { GEMINI_API_KEY: "AIzaSyTestFixture123456789", TEST_GEMINI_BASE: primary.base, TEST_OPENROUTER_BASE: extra.base, OPENROUTER_API_KEY: "fallback", AI_BASE: "", AI_KEY: "" });
    const res = await fetch("http://127.0.0.1:" + port + "/api/ai/plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt: "Takvim planla" }) });
    assert.ok(res.status >= 400);
    assert.notEqual(res.status, 402, "sağlayıcı hatası kullanıcı cüzdanını açmamalı");
    assert.equal(primary.seen.filter(x => x.body).length, 1);
    assert.equal(extra.seen.length, 0);
  }
  const geminiSrv = await fake(url => url.endsWith("/models") ? [200, { data: [{ id: "gemini-2.5-flash" }, { id: "gemini-2.5-pro" }] }] : [429, { error: { message: "rate limit" } }]);
  const openaiSrv = await fake(() => [503, { error: { message: "busy" } }]);
  const orSrv = await fake((url, body) => url.endsWith("/models") ? [200, { data: [{ id: "google/gemini-2.5-pro" }] }] : [200, {
    model: body?.model || "google/gemini-2.5-pro",
    choices: [{ message: { role: "assistant", content: JSON.stringify({ title: "Takvim", summary: "Plan", stack: ["HTML"], modules: ["Takvim"] }) } }],
    usage: { prompt_tokens: 12, completion_tokens: 18 }
  }]);
  t.after(() => { geminiSrv.close(); openaiSrv.close(); orSrv.close(); });
  const { port } = await start(t, {
    GEMINI_API_KEY: "AIzaSyTestFixture123456789",
    OPENAI_API_KEY: "sk-proj-testfixture123456789",
    OPENROUTER_API_KEY: "sk-or-v1-testfixture123456789",
    TEST_GEMINI_BASE: geminiSrv.base,
    TEST_PROVIDER_BASE: openaiSrv.base,
    TEST_OPENROUTER_BASE: orSrv.base,
    AI_KEY: "", AI_BASE: ""
  });
  const planRes = await fetch("http://127.0.0.1:" + port + "/api/ai/plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt: "Takvim planla" }) });
  assert.equal(planRes.status, 200);
  assert.equal(geminiSrv.seen.filter(x => x.body).length, 1);
  assert.equal(openaiSrv.seen.length, 0);
  assert.equal(orSrv.seen.filter(x => x.body).length, 1);

  const regRes = await fetch("http://127.0.0.1:" + port + "/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "byok-iso@example.test", password: "uzun-sifre-12345" }) });
  const { token } = await regRes.json();
  const keyRes = await fetch("http://127.0.0.1:" + port + "/api/keys/gemini", { method: "PUT", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify({ key: "AIzaSyUserByokKey123456789" }) });
  assert.equal(keyRes.status, 200);
  const byokBeforeOr = orSrv.seen.filter(x => x.body).length;
  const byokRes = await fetch("http://127.0.0.1:" + port + "/api/ai/plan", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify({ prompt: "BYOK test", provider: "gemini" }) });
  assert.ok(byokRes.status >= 400, "BYOK hatası platform yedeklerine düşmemeli");
  assert.equal(openaiSrv.seen.length, 0);
  assert.equal(orSrv.seen.filter(x => x.body).length, byokBeforeOr);
});

test("Admin Paneli Gemini 2.5 Pro modelini test eder ve bulut işinden seçilen modeli ve süreleri raporlar", async (t) => {
  const primary = await fake(() => [200, { data: [] }]);
  const backup = await fake((url, body) => {
    if (url.endsWith("/models")) return [200, { data: [
      { id: "gemini-2.5-flash" }, { id: "gemini-2.5-pro" },
      { id: "openai/gpt-5:batch" }, { id: "openai/gpt-image-1" }, { id: "gemini-embedding-001" },
    ] }];
    if (body.model === "gemini-2.5-flash") return [402, { error: { message: "insufficient credits" } }];
    const content = body.stream ? "<!doctype html><html><head><title>Takvim</title></head><body><main>Takvim</main></body></html>" : "OK";
    return [200, { model: "gemini-2.5-pro-001", choices: [{ message: { content } }], usage: { prompt_tokens: 5, completion_tokens: 3, total_tokens: 8 } }];
  });
  t.after(() => { primary.close(); backup.close(); });
  const { port, adminPassword } = await start(t, {
    ADMIN_EMAIL: "adm@gitmapp.test",
    GEMINI_API_KEY: "AIzaSyTestFixture123456789",
    TEST_GEMINI_BASE: backup.base,
    OPENROUTER_API_KEY: "sk-or-v1-routerfixture1234",
    TEST_OPENROUTER_BASE: primary.base,
    AI_MODELS: "", AI_MODEL: "", AI_BASE: "", AI_KEY: "", OPENAI_API_KEY: ""
  }, { withAdmin: true });
  const base = "http://127.0.0.1:" + port;
  let token;
  const request = (path, body) => fetch(base + path, {
    method: body ? "POST" : "GET", headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const guestCatalog = await (await request("/api/ai/models")).json();
  assert.deepEqual(guestCatalog.platform, []);
  const model = "gemini-2.5-pro";
  const check = (id, prov = "gitmapp") => request("/api/ai/models/test", { provider: prov, model: id });
  assert.equal((await check(model)).status, 401);
  const loginRes = await (await request("/api/auth/login", { email: "adm@gitmapp.test", password: adminPassword })).json();
  token = loginRes.token;
  const catalog = await (await request("/api/ai/models")).json();
  assert.deepEqual(catalog.platform.map(m => m.id), ["gemini-2.5-flash", "gemini-2.5-pro"]);
  assert.equal(catalog.default, "gemini-2.5-pro");
  const usage = async () => (await (await request("/api/me/usage")).json()).credits;
  const before = await usage();
  assert.equal((await check("gpt-5.4")).status, 410);
  assert.equal((await check(model, "openai")).status, 410);
  assert.equal((await check("claude/unknown")).status, 404);
  assert.deepEqual(await (await check(model)).json(), { ok: true, message: "Yanıt verdi", model, provider: "Google Gemini", reportedModel: "gemini-2.5-pro-001" });
  const failed = await (await check("gemini-2.5-flash")).json();
  assert.equal(failed.ok, false);
  assert.match(failed.message, /Google Gemini|kredi|limit/i);
  const plan = await (await request("/api/ai/plan", { prompt: "Takvim uygulaması", provider: "gitmapp", model, modelLocked: true })).json();
  assert.equal(plan.model, model);
  const stream = await request("/api/ai/generate", { prompt: "Takvim uygulaması", provider: "gitmapp", model, modelLocked: true, stream: true, job: true });
  const frames = async response => (await response.text()).split("\n").filter(line => line.startsWith("data: ")).map(line => JSON.parse(line.slice(6)));
  const events = await frames(stream);
  assert.equal(events[0].t, "job");
  assert.equal(events[1].data.routed.model, model);
  assert.ok(events.findIndex(event => event.phase === "connected") < events.findIndex(event => event.t === "delta"));
  const done = events.at(-1);
  assert.equal(done.t, "done", JSON.stringify(done));
  assert.equal(done.execution.requested, model);
  assert.equal(done.execution.reportedModel, "gemini-2.5-pro-001");
  assert.ok(events.some(event => event.t === "execution" && event.data.reportedModel === "gemini-2.5-pro-001"));
  assert.ok(events.some(event => event.t === "execution" && event.data.usage?.total_tokens === 8));
  assert.deepEqual(done.execution.actual, { model, provider: "Google Gemini" });
  assert.deepEqual(done.execution.attempts, [{ model, provider: "Google Gemini", status: 200 }]);
  assert.deepEqual(done.execution.usage, { prompt_tokens: 5, completion_tokens: 3, total_tokens: 8 });
  assert.ok(done.execution.firstOutputMs <= done.execution.modelMs && done.execution.modelMs <= done.execution.totalMs);
  assert.ok(usage);
  assert.ok(typeof before === "number");
  const replay = await frames(await request(`/api/ai/jobs/${events[0].id}/stream`));
  assert.deepEqual(replay.at(-1).execution, done.execution);
  const calls = backup.seen.filter(call => call.body);
  assert.deepEqual(calls.map(call => call.body.model), [model, "gemini-2.5-flash", model, model]);
  assert.deepEqual(calls[0].body.reasoning_effort, "low");
  assert.ok(calls.every(call => call.auth === "Bearer AIzaSyTestFixture123456789"));
  assert.ok(primary.seen.every(call => !call.body));
});

test("doğal ses: Gemini anahtarı varsa /api/ai/tts ses döner; yalnız OpenAI anahtarı varken 503 ve health.tts=false", async (t) => {
  const pcm = Buffer.alloc(4800, 1).toString("base64");
  const prov = await fake(url => url.includes(":generateContent")
    ? [200, { candidates: [{ content: { parts: [{ inlineData: { mimeType: "audio/L16;codec=pcm;rate=24000", data: pcm } }] } }] }]
    : [404, {}]);
  t.after(() => prov.close());
  const api = await start(t, { TEST_GEMINI_BASE: prov.base, GEMINI_API_KEY: "AIzaSyTestFixture123456789", GOOGLE_API_KEY: "", OPENAI_API_KEY: "", AI_BASE: "", AI_KEY: "" });
  const h = await (await fetch("http://127.0.0.1:" + api.port + "/api/health")).json();
  assert.equal(h.ttsWav, true);
  assert.equal(h.tts, h.mp3);
  const r = await fetch("http://127.0.0.1:" + api.port + "/api/ai/tts", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: "Merhaba, fikrini dinliyorum.", voice: "kotu-ses", ...(h.mp3 ? {} : { acceptWav: true }) })
  });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("content-type"), h.mp3 ? "audio/mpeg" : "audio/wav");
  assert.equal(r.headers.get("x-tts-provider"), "gemini");
  assert.equal(prov.seen[0].apiKey, "AIzaSyTestFixture123456789");
  assert.equal(prov.seen[0].body.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, "Aoede");
  assert.equal(prov.seen[0].body.contents[0].parts[0].text, "Merhaba, fikrini dinliyorum.");
  const blocked = await fetch("http://127.0.0.1:" + api.port + "/api/ai/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: "Merhaba", provider: "openai" }) });
  assert.equal(blocked.status, 410);
  const api2 = await start(t, { TEST_GEMINI_BASE: prov.base, OPENAI_API_KEY: "sk-proj-test12345678901234567890", GEMINI_API_KEY: "", GOOGLE_API_KEY: "", TTS_API_KEY: "" });
  const h2 = await (await fetch("http://127.0.0.1:" + api2.port + "/api/health")).json();
  assert.equal(h2.tts, false);
  assert.equal(h2.ttsWav, false);
  assert.equal((await fetch("http://127.0.0.1:" + api2.port + "/api/ai/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: "x" }) })).status, 503);
});

test("Eski ses adresi varken platform anahtarı o adrese gönderilmez", async t => {
  const old = await fake(() => [200, {}]);
  t.after(() => old.close());
  const api = await start(t, { OPENAI_API_KEY: "example-only", TTS_BASE: old.base, TTS_API_KEY: "", GEMINI_API_KEY: "", GOOGLE_API_KEY: "" });
  const response = await fetch("http://127.0.0.1:" + api.port + "/api/ai/tts", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: "Merhaba" })
  });
  assert.equal(response.status, 503);
  assert.equal(old.seen.length, 0);
});
