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
// Sahte sağlayıcı: yol ve davranış verilen işleve bırakılır
async function fake(handler) {
  const seen = [];
  const s = http.createServer(async (req, res) => {
    let body = ""; for await (const c of req) body += c;
    const j = body ? JSON.parse(body) : null; seen.push({ url: req.url, body: j, auth: req.headers.authorization });
    const [status, out] = handler(req.url, j, req.headers.authorization);
    res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(out));
  });
  s.listen(0, "127.0.0.1"); await once(s, "listening");
  return { base: "http://127.0.0.1:" + s.address().port, seen, close: () => s.close() };
}
async function start(t, env) {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-failover-"));
  const child = spawn(process.execPath, [server], { env: { ...process.env, PORT: "0", DB_PATH: join(dir, "db"), SECRET: randomBytes(32).toString("hex"), GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", ...env }, stdio: ["ignore", "pipe", "pipe"] });
  let log = ""; child.stderr.on("data", (d) => { log += d; });
  t.after(async () => { if (child.exitCode === null) { const end = once(child, "exit"); child.kill(); await end; } rmSync(dir, { recursive: true, force: true }); });
  const ready = await Promise.race([once(child.stdout, "data").then(([b]) => b.toString()), once(child, "exit").then(() => { throw new Error("API başlamadı"); })]);
  return { port: ready.match(/API :(\d+)/)[1], log: () => log };
}

test("birincil sağlayıcı bakiye bitti (402) → istek yedek sağlayıcıya gider, Claude için istem önbelleği eklenir", async (t) => {
  const primary = await fake((url) => url.endsWith("/models") ? [404, {}] : [402, { error: { message: "insufficient credits" } }]);
  const backup = await fake((url, body) => url.endsWith("/models") ? [200, { data: [{ id: "anthropic/claude-sonnet-4.5" }, { id: "openai/gpt-5.2" }] }] : [200, { choices: [{ message: { content: body.stream ? "<!doctype html><html><head><title>Takvim</title></head><body><main>Takvim</main></body></html>" : "yedekten yanıt" }, finish_reason: "stop" }], usage: { total_tokens: 10 } }]);
  t.after(() => { primary.close(); backup.close(); });
  const api = await start(t, { AI_BASE: primary.base, AI_KEY: "k-primary", AI_MODELS: "claude-sonnet-4.5", COPILOT_MODEL: "claude-sonnet-4.5", OPENROUTER_API_KEY: "k-backup", AI_FALLBACKS: "openrouter", TEST_PROVIDER_BASE: backup.base });
  const r = await fetch("http://127.0.0.1:" + api.port + "/api/ai/copilot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [{ role: "user", content: "merhaba" }] }) });
  const j = await r.json();
  assert.equal(r.status, 200, JSON.stringify(j));
  assert.equal(j.reply, "yedekten yanıt");
  const call = backup.seen.find((x) => x.url.endsWith("/chat/completions"));
  assert.equal(call.body.model, "anthropic/claude-sonnet-4.5");
  assert.equal(call.auth, "Bearer k-backup");
  assert.equal(call.body.messages[0].content[0].cache_control.type, "ephemeral");
  const health = await (await fetch("http://127.0.0.1:" + api.port + "/api/health")).json();
  assert.deepEqual(health.aiFallbacks, ["openrouter"]);
  const stream = await fetch("http://127.0.0.1:" + api.port + "/api/ai/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt: "Takvim uygulaması", model: "claude-sonnet-4.5", stream: true }) });
  const events = (await stream.text()).split("\n").filter(line => line.startsWith("data: ")).map(line => JSON.parse(line.slice(6)));
  const done = events.at(-1);
  assert.equal(done.t, "done", JSON.stringify(done));
  assert.equal(done.execution.routed.model, "claude-sonnet-4.5");
  assert.deepEqual(done.execution.actual, { provider: "OpenRouter", model: "anthropic/claude-sonnet-4.5" });
  assert.deepEqual(done.execution.attempts.map(a => a.status), [402, 200]);
});

test("yedek tanımlı değilse birincilin anlaşılır hatası döner", async (t) => {
  const primary = await fake((url) => url.endsWith("/models") ? [404, {}] : [402, { error: { message: "insufficient credits" } }]);
  t.after(() => primary.close());
  const api = await start(t, { AI_BASE: primary.base, AI_KEY: "k-primary", AI_MODELS: "claude-sonnet-4.5", COPILOT_MODEL: "claude-sonnet-4.5", OPENROUTER_API_KEY: "", ANTHROPIC_API_KEY: "", OPENAI_API_KEY: "", GEMINI_API_KEY: "", DEEPSEEK_API_KEY: "" });
  const r = await fetch("http://127.0.0.1:" + api.port + "/api/ai/copilot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [{ role: "user", content: "merhaba" }] }) });
  const j = await r.json();
  assert.notEqual(r.status, 200);
  assert.match(j.error, /bakiye yetmedi \(402\)/);
});

test("çok modelli ana sağlayıcıda kullanıcıya yalnızca seçilen modeller gösterilir, Hostinger adları eşlenir", async (t) => {
  const many = Array.from({ length: 60 }, (_, i) => ({ id: "vendor" + i + "/model-" + i })).concat([{ id: "anthropic/claude-sonnet-4.5" }, { id: "anthropic/claude-opus-4.5" }]);
  const primary = await fake((url) => url.endsWith("/models") ? [200, { data: many }] : [200, { choices: [{ message: { content: "ok" } }] }]);
  t.after(() => primary.close());
  const api = await start(t, { AI_BASE: primary.base, AI_KEY: "k", AI_MODELS: "claude-sonnet-4.5,claude-opus-4.5", AI_MODEL: "claude-sonnet-4.5" });
  const j = await (await fetch("http://127.0.0.1:" + api.port + "/api/ai/models")).json();
  assert.deepEqual(j.platform.map((m) => m.id), ["anthropic/claude-sonnet-4.5", "anthropic/claude-opus-4.5"]);
  assert.equal(j.default, "anthropic/claude-sonnet-4.5");
});

test("seçkin sette takma ad ve :batch varyantları atlanır", async (t) => {
  const many = Array.from({ length: 50 }, (_, i) => ({ id: "v" + i + "/m-" + i })).concat([{ id: "~anthropic/claude-sonnet-latest" }, { id: "anthropic/claude-sonnet-4.5" }, { id: "openai/gpt-5:batch" }, { id: "openai/gpt-5" }]);
  const primary = await fake((url) => url.endsWith("/models") ? [200, { data: many }] : [200, { choices: [{ message: { content: "ok" } }] }]);
  t.after(() => primary.close());
  const api = await start(t, { AI_BASE: primary.base, AI_KEY: "k", AI_MODELS: "", AI_MODEL: "" });
  const ids = (await (await fetch("http://127.0.0.1:" + api.port + "/api/ai/models")).json()).platform.map((m) => m.id);
  assert.deepEqual(ids, ["anthropic/claude-sonnet-4.5", "openai/gpt-5"]);
});

test("Studio tests GPT-6 Sol and reports the selected model and timings through the cloud job", async (t) => {
  const primary = await fake(() => [200, { data: [{ id: "claude-sonnet-5-5" }] }]);
  const backup = await fake((url, body) => {
    if (url.endsWith("/models")) return [200, { data: [
      { id: "openai/gpt-5.2" }, { id: "openai/gpt-6-sol" },
      { id: "openai/gpt-5:batch" }, { id: "openai/gpt-image-1" }, { id: "google/gemini" },
    ] }];
    if (body.model === "openai/gpt-5.2") return [402, { error: { message: "insufficient credits" } }];
    const content = body.stream ? "<!doctype html><html><head><title>Takvim</title></head><body><main>Takvim</main></body></html>" : "OK";
    return [200, { model: "gpt-6-sol-snapshot", choices: [{ message: { content } }], usage: { prompt_tokens: 5, completion_tokens: 3, total_tokens: 8 } }];
  });
  t.after(() => { primary.close(); backup.close(); });
  const { port } = await start(t, { AI_BASE: primary.base, AI_KEY: "platform-key", AI_MODELS: "",
    AI_MODEL: "claude-sonnet-5-5", OPENROUTER_API_KEY: "router-key", AI_FALLBACKS: "openrouter", TEST_PROVIDER_BASE: backup.base });
  const base = "http://127.0.0.1:" + port;
  let token;
  const request = (path, body) => fetch(base + path, {
    method: body ? "POST" : "GET", headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body),
  });
  const catalog = await (await request("/api/ai/models")).json();
  assert.equal(catalog.default, "claude-sonnet-5-5");
  assert.deepEqual(catalog.platform.filter(m => m.source === "openrouter").map(m => m.id), ["openai/gpt-5.2", "openai/gpt-6-sol"]);
  const model = "openai/gpt-6-sol";
  const check = (id) => request("/api/ai/models/test", { provider: "gitmapp", model: id });
  assert.equal((await check(model)).status, 401);
  ({ token } = await (await request("/api/auth/register", { email: "gpt@example.test", password: "sifre-12345" })).json());
  const usage = async () => (await (await request("/api/me/usage")).json()).credits;
  const before = await usage();
  assert.equal((await check("openai/unknown")).status, 404);
  assert.deepEqual(await (await check(model)).json(), { ok: true, message: "Yanıt verdi", model, provider: "OpenRouter", reportedModel: "gpt-6-sol-snapshot" });
  const failed = await (await check("openai/gpt-5.2")).json();
  assert.equal(failed.ok, false);
  assert.match(failed.message, /OpenRouter bakiyesi/);
  assert.equal(await usage(), before);
  const plan = await (await request("/api/ai/plan", { prompt: "Takvim uygulaması", provider: "gitmapp", model })).json();
  assert.equal(plan.model, model);
  assert.equal(await usage(), before - 1);
  const stream = await request("/api/ai/generate", { prompt: "Takvim uygulaması", provider: "gitmapp", model, stream: true, job: true });
  const frames = async response => (await response.text()).split("\n").filter(line => line.startsWith("data: ")).map(line => JSON.parse(line.slice(6)));
  const events = await frames(stream);
  assert.equal(events[0].t, "job");
  assert.equal(events[1].data.routed.model, model);
  assert.ok(events.findIndex(event => event.phase === "connected") < events.findIndex(event => event.t === "delta"));
  const done = events.at(-1);
  assert.equal(done.t, "done", JSON.stringify(done));
  assert.equal(done.execution.requested, model);
  assert.equal(done.execution.reportedModel, "gpt-6-sol-snapshot");
  assert.equal(events[1].data.quotedCredits, done.spent);
  assert.ok(events.some(event => event.t === "execution" && event.data.reportedModel === "gpt-6-sol-snapshot"));
  assert.ok(events.some(event => event.t === "execution" && event.data.usage?.total_tokens === 8));
  assert.deepEqual(done.execution.actual, { model, provider: "OpenRouter" });
  assert.deepEqual(done.execution.attempts, [{ model, provider: "OpenRouter", status: 200 }]);
  assert.deepEqual(done.execution.usage, { prompt_tokens: 5, completion_tokens: 3, total_tokens: 8 });
  assert.ok(done.execution.firstOutputMs <= done.execution.modelMs && done.execution.modelMs <= done.execution.totalMs);
  const replay = await frames(await request(`/api/ai/jobs/${events[0].id}/stream`));
  assert.deepEqual(replay.at(-1).execution, done.execution);
  const calls = backup.seen.filter(call => call.body);
  assert.deepEqual(calls.map(call => call.body.model), [model, "openai/gpt-5.2", model, model]);
  assert.deepEqual(calls[0].body.reasoning, { effort: "low" });
  assert.ok(calls.every(call => call.auth === "Bearer router-key"));
  assert.ok(primary.seen.every(call => !call.body));
});

test("tarayıcıda kalmış eski model adı (ör. claude-sonnet-4.5) hata vermez; en yakın açık modele geçilir", async (t) => {
  const seen = [];
  const primary = await fake((url, body) => { if (body) seen.push(body.model); return url.endsWith("/models") ? [200, { data: [{ id: "anthropic/claude-sonnet-5.5" }, { id: "anthropic/claude-opus-5.5" }, { id: "openai/gpt-5.4-mini" }] }] : [200, { choices: [{ message: { content: "Plan hazır" } }], usage: { total_tokens: 5 } }]; });
  t.after(() => primary.close());
  const api = await start(t, { AI_BASE: primary.base, AI_KEY: "k", AI_MODELS: "", AI_MODEL: "anthropic/claude-sonnet-5.5", HELPER_MODEL: "off" });
  const u = await (await fetch("http://127.0.0.1:" + api.port + "/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "m@example.test", password: "sifre-12345", name: "M" }) })).json();
  const r = await fetch("http://127.0.0.1:" + api.port + "/api/ai/plan", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + u.token }, body: JSON.stringify({ prompt: "takvim uygulaması", model: "claude-sonnet-4.5" }) });
  const j = await r.json();
  assert.equal(r.status, 200, JSON.stringify(j));
  assert.equal(seen.at(-1), "anthropic/claude-sonnet-5.5");
});

test("OpenRouter 'can only afford' 402: aynı sağlayıcıda karşılanabilen uzunlukla tekrar denenir; olmazsa hata gerçek sağlayıcıyı ve denenenleri söyler", async (t) => {
  const seen = [];
  const primary = await fake((url, body) => { if (body) seen.push(body.max_tokens); return url.endsWith("/models") ? [200, { data: [{ id: "anthropic/claude-sonnet-5.5" }] }] : body.max_tokens > 2000 ? [402, { error: { message: "This request requires more credits, or fewer max_tokens. You requested up to 2200 tokens, but can only afford 2000." } }] : [200, { choices: [{ message: { content: JSON.stringify({ baslik: "a", metinler: { x: "kısa" } }) } }], usage: { total_tokens: 5 } }]; });
  const dead = await fake((url) => url.endsWith("/models") ? [200, { data: [{ id: "anthropic/claude-sonnet-5.5" }] }] : [402, { error: { message: "insufficient credits" } }]);
  t.after(() => { primary.close(); dead.close(); });
  const api = await start(t, { AI_BASE: primary.base, AI_KEY: "k", AI_MODELS: "", AI_MODEL: "anthropic/claude-sonnet-5.5", COPILOT_MODEL: "anthropic/claude-sonnet-5.5" });
  const reg = async (e) => (await (await fetch("http://127.0.0.1:" + api.port + "/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: e, password: "sifre-12345", name: "M" }) })).json()).token;
  const tok = await reg("a@example.test");
  const r = await fetch("http://127.0.0.1:" + api.port + "/api/creator/compose", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + tok }, body: JSON.stringify({ topic: "kahve tanıtımı", platforms: ["x"] }) });
  assert.equal(r.status, 200, JSON.stringify(await r.clone().json()));
  assert.deepEqual(seen.filter(Boolean).slice(-2), [2200, 1800]);
  const api2 = await start(t, { AI_BASE: dead.base, AI_KEY: "k", AI_MODELS: "", AI_MODEL: "anthropic/claude-sonnet-5.5", OPENROUTER_API_KEY: "k2", AI_FALLBACKS: "openrouter", TEST_PROVIDER_BASE: dead.base, ANTHROPIC_API_KEY: "", OPENAI_API_KEY: "", GEMINI_API_KEY: "", DEEPSEEK_API_KEY: "", HOSTINGER_AI_KEY: "" });
  const tok2 = (await (await fetch("http://127.0.0.1:" + api2.port + "/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "b@example.test", password: "sifre-12345", name: "B" }) })).json()).token;
  const j = await (await fetch("http://127.0.0.1:" + api2.port + "/api/ai/plan", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + tok2 }, body: JSON.stringify({ prompt: "takvim" }) })).json();
  assert.match(j.error, /bakiye yetmedi \(402\)/);
  assert.match(j.error, /Denenenler: .*OpenRouter \(402\)/);
  assert.doesNotMatch(j.error, /Hostinger AI Router\) bakiye/);
});

test("doğal ses: OpenAI anahtarı varsa /api/ai/tts mp3 döner ve Türkçe talimat gönderir; yoksa 503 ve health.tts=false", async (t) => {
  const seen = [];
  const prov = await fake((url, body) => { if (url.endsWith("/audio/speech")) seen.push(body); return [200, { ok: 1 }]; });
  t.after(() => prov.close());
  const api = await start(t, { AI_BASE: prov.base, AI_KEY: "k", OPENAI_API_KEY: "sk-test", GEMINI_API_KEY: "", GOOGLE_API_KEY: "", TEST_PROVIDER_BASE: prov.base });
  const h = await (await fetch("http://127.0.0.1:" + api.port + "/api/health")).json(); assert.equal(h.tts, true);
  const r = await fetch("http://127.0.0.1:" + api.port + "/api/ai/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: "Merhaba, fikrini dinliyorum.", voice: "kotu-ses" }) });
  assert.equal(r.status, 200); assert.equal(r.headers.get("content-type"), "audio/mpeg");
  assert.equal(seen[0].voice, "nova"); assert.match(seen[0].instructions, /Türkçe/); assert.equal(seen[0].input, "Merhaba, fikrini dinliyorum.");
  const api2 = await start(t, { AI_BASE: prov.base, AI_KEY: "k", OPENAI_API_KEY: "", GEMINI_API_KEY: "", GOOGLE_API_KEY: "", TTS_API_KEY: "" });
  assert.equal((await (await fetch("http://127.0.0.1:" + api2.port + "/api/health")).json()).tts, false);
  assert.equal((await fetch("http://127.0.0.1:" + api2.port + "/api/ai/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: "x" }) })).status, 503);
});

test("birincil 400 verirse yedek sağlayıcı denenir; boş mesajlar gönderilmez; yedek yoksa okunur 400 mesajı döner", async (t) => {
  const primary = await fake((url) => url.endsWith("/models") ? [404, {}] : [400, { error: { message: "messages: text content blocks must be non-empty" } }]);
  const backup = await fake((url) => url.endsWith("/models") ? [200, { data: [{ id: "anthropic/claude-sonnet-4.5" }] }] : [200, { choices: [{ message: { content: "yedek tamam" }, finish_reason: "stop" }], usage: { total_tokens: 5 } }]);
  t.after(() => { primary.close(); backup.close(); });
  const api = await start(t, { AI_BASE: primary.base, AI_KEY: "k", AI_MODELS: "claude-sonnet-4.5", COPILOT_MODEL: "claude-sonnet-4.5", OPENROUTER_API_KEY: "k2", AI_FALLBACKS: "openrouter", TEST_PROVIDER_BASE: backup.base });
  const r = await fetch("http://127.0.0.1:" + api.port + "/api/ai/copilot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [{ role: "user", content: "" }, { role: "user", content: "merhaba" }] }) });
  const j = await r.json();
  assert.equal(r.status, 200, JSON.stringify(j)); assert.equal(j.reply, "yedek tamam");
  const sent = primary.seen.find((x) => x.url.endsWith("/chat/completions")).body.messages;
  assert.ok(sent.every((m) => (typeof m.content === "string" ? m.content.trim() : m.content.length)), "boş mesaj gönderilmemeli");
  const api2 = await start(t, { AI_BASE: primary.base, AI_KEY: "k", AI_MODELS: "claude-sonnet-4.5", COPILOT_MODEL: "claude-sonnet-4.5", AI_FALLBACKS: "", OPENROUTER_API_KEY: "", ANTHROPIC_API_KEY: "", OPENAI_API_KEY: "", GEMINI_API_KEY: "", DEEPSEEK_API_KEY: "", HOSTINGER_AI_KEY: "" });
  const r2 = await fetch("http://127.0.0.1:" + api2.port + "/api/ai/copilot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [{ role: "user", content: "merhaba" }] }) });
  const j2 = await r2.json();
  assert.match(j2.error, /isteği reddetti \(400.*text content blocks must be non-empty/);
  assert.doesNotMatch(j2.error, /\{"error"/);
});

test("v6.13 GPT: OpenAI anahtarı varsa doğrudan OpenAI'ye gider; OpenAI bakiye/kota verirse OpenRouter'a, OpenRouter 402 verirse diğer yedeğe geçer", async (t) => {
  const plan = JSON.stringify([{ baslik: "Kur", detay: "İlk sürüm" }]);
  let openaiDown = false;
  const primary = await fake((url) => url.endsWith("/models") ? [200, { data: [{ id: "claude-sonnet-5-5" }] }] : [200, { choices: [{ message: { content: plan } }] }]);
  const backup = await fake((url, body, auth) => {
    if (url.endsWith("/models")) return [200, { data: auth === "Bearer oa-key" ? [{ id: "gpt-6.2" }, { id: "gpt-6.2-2026-01-01" }, { id: "whisper-1" }] : auth === "Bearer an-key" ? [{ id: "claude-sonnet-5-5" }] : [{ id: "openai/gpt-6.2" }] }];
    if (auth === "Bearer oa-key" && openaiDown) return [429, { error: { message: "insufficient_quota" } }];
    if (auth === "Bearer or-key") return [402, { error: { message: "insufficient credits" } }];
    return [200, { choices: [{ message: { content: plan } }], usage: { total_tokens: 4 } }];
  });
  t.after(() => { primary.close(); backup.close(); });
  const { port } = await start(t, { AI_BASE: primary.base, AI_KEY: "p", AI_MODELS: "", AI_MODEL: "claude-sonnet-5-5", HELPER_MODEL: "off",
    OPENAI_API_KEY: "oa-key", OPENROUTER_API_KEY: "or-key", ANTHROPIC_API_KEY: "an-key", AI_FALLBACKS: "openai,openrouter,anthropic", TEST_PROVIDER_BASE: backup.base });
  const base = "http://127.0.0.1:" + port;
  const catalog = await (await fetch(base + "/api/ai/models")).json();
  assert.deepEqual(catalog.platform.filter((m) => m.source).map((m) => [m.id, m.source]), [["openai/gpt-6.2", "openai"]]);
  const { token } = await (await fetch(base + "/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "g@example.test", password: "sifre-12345" }) })).json();
  const ask = () => fetch(base + "/api/ai/plan", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify({ prompt: "alışveriş botu", provider: "gitmapp", model: "openai/gpt-6.2" }) });
  const r1 = await ask(); assert.equal(r1.status, 200, await r1.clone().text());
  const sent = () => backup.seen.filter((c) => c.body).map((c) => [c.auth, c.body.model]);
  assert.deepEqual(sent(), [["Bearer oa-key", "gpt-6.2"]]);
  openaiDown = true; backup.seen.length = 0;
  const r2 = await ask(); assert.equal(r2.status, 200, await r2.clone().text());
  assert.deepEqual(sent().map((x) => x[0]), ["Bearer oa-key", "Bearer or-key", "Bearer an-key"]);
  assert.ok(primary.seen.every((c) => !c.body));
});

test("v6.13 son çare: seçilen GPT modelinin bütün sağlayıcıları düşerse iş ana sağlayıcının varsayılan modeliyle sürer", async (t) => {
  const plan = JSON.stringify([{ baslik: "Kur", detay: "İlk sürüm" }]);
  const primary = await fake((url) => url.endsWith("/models") ? [200, { data: [{ id: "claude-sonnet-5-5" }] }] : [200, { choices: [{ message: { content: plan } }], usage: { total_tokens: 3 } }]);
  const backup = await fake((url) => url.endsWith("/models") ? [200, { data: [{ id: "openai/gpt-6.2" }] }] : [402, { error: { message: "insufficient credits" } }]);
  t.after(() => { primary.close(); backup.close(); });
  const { port } = await start(t, { AI_BASE: primary.base, AI_KEY: "p", AI_MODELS: "", AI_MODEL: "claude-sonnet-5-5", HELPER_MODEL: "off",
    OPENROUTER_API_KEY: "or-key", OPENAI_API_KEY: "", ANTHROPIC_API_KEY: "", GEMINI_API_KEY: "", DEEPSEEK_API_KEY: "", HOSTINGER_AI_KEY: "", AI_FALLBACKS: "openrouter", TEST_PROVIDER_BASE: backup.base });
  const base = "http://127.0.0.1:" + port;
  const { token } = await (await fetch(base + "/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "s@example.test", password: "sifre-12345" }) })).json();
  const r = await fetch(base + "/api/ai/plan", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify({ prompt: "alışveriş botu", provider: "gitmapp", model: "openai/gpt-6.2" }) });
  const j = await r.json();
  assert.equal(r.status, 200, JSON.stringify(j));
  assert.equal(j.model, "claude-sonnet-5-5");
  assert.deepEqual(primary.seen.filter((c) => c.body).map((c) => c.body.model), ["claude-sonnet-5-5"]);
  // v6.19.1 — kullanım kaydı seçilen modeli ve gerçekte yanıtlayanı ayrı tutar; kullanıcı farkı Hesabım'da görür
  const me = await (await fetch(base + "/api/me/usage", { headers: { Authorization: "Bearer " + token } })).json();
  assert.deepEqual({ requested: me.usage[0].requested, model: me.usage[0].model, served: me.usage[0].served }, { requested: "openai/gpt-6.2", model: "claude-sonnet-5-5", served: "ana" });
  assert.deepEqual(me.summary.truth, { picked: 1, same: 0 });
});

test("v6.97.1 Gemini: sohbet dışı modeller (gemini-decision-1 vb.) elenir ve 404 model hatasında aynı sağlayıcıda gemini-2.5-flash ile kurtarılır", async (t) => {
  const primary = await fake((url) => url.endsWith("/models") ? [200, { data: [{ id: "claude-sonnet-5-5" }] }] : [200, { choices: [{ message: { content: "ana" } }] }]);
  const gemini = await fake((url, body) => {
    if (url.endsWith("/models")) {
      return [200, { data: [{ id: "models/gemini-decision-1" }, { id: "models/imagen-3.0-generate-002" }, { id: "models/gemini-2.5-flash" }, { id: "models/gemini-2.5-pro" }] }];
    }
    if (body.model === "gemini-decision-1") {
      return [404, { error: { message: "models/gemini-decision-1 is not found for API version v1beta, or is not supported for generateContent." } }];
    }
    return [200, { model: body.model, choices: [{ message: { content: "gemini kurtardı" }, finish_reason: "stop" }], usage: { total_tokens: 9 } }];
  });
  t.after(() => { primary.close(); gemini.close(); });
  const { port } = await start(t, { AI_BASE: primary.base, AI_KEY: "p", AI_MODEL: "claude-sonnet-5-5", TEST_PROVIDER_BASE: gemini.base });
  const base = "http://127.0.0.1:" + port;
  const { token } = await (await fetch(base + "/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "gem@example.test", password: "sifre-12345" }) })).json();
  const saveKey = await fetch(base + "/api/keys/gemini", { method: "PUT", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify({ key: "AIzaSy-test-key-1234567890" }) });
  assert.equal(saveKey.status, 200, await saveKey.clone().text());
  const modelsRes = await (await fetch(base + "/api/keys/gemini/models", { headers: { Authorization: "Bearer " + token } })).json();
  const gemModels = (modelsRes.models || []).map(m => m.id);
  assert.ok(!gemModels.some(id => /decision|imagen/i.test(id)), "Sohbet dışı Gemini modelleri elenmeli: " + JSON.stringify(gemModels));
  assert.ok(gemModels.includes("gemini-2.5-flash"), "Sağlıklı Gemini sohbet modeli görünmeli: " + JSON.stringify(gemModels));

  const res = await fetch(base + "/api/ai/copilot", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ provider: "gemini", model: "gemini-decision-1", messages: [{ role: "user", content: "merhaba" }] })
  });
  const data = await res.json();
  assert.equal(res.status, 200, JSON.stringify(data));
  assert.equal(data.reply, "gemini kurtardı");

  gemini.seen.length = 0;
  const planRes = await fetch(base + "/api/ai/plan", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ provider: "gemini", model: "gemini-decision-1", prompt: "kahve dükkanı uygulaması" })
  });
  assert.equal(planRes.status, 200, await planRes.clone().text());
  const calledModels = gemini.seen.filter(x => x.url.endsWith("/chat/completions")).map(x => x.body.model);
  assert.deepEqual(calledModels, ["gemini-decision-1", "gemini-2.5-flash"]);
});

test("v6.112.0 Gemini BYOK: sohbet dışı modeller (nano-banana, deep-research, gemma-) listeden elenir ve dizi-sarılı 429 kota hatası Türkçeleştirilir", async (t) => {
  const primary = await fake((url) => url.endsWith("/models") ? [200, { data: [{ id: "claude-sonnet-5-5" }] }] : [200, { choices: [{ message: { content: "ok" } }] }]);
  const gemini = await fake((url) => {
    if (url.endsWith("/models")) {
      return [200, {
        data: [
          { id: "models/gemini-nano-banana-3" },
          { id: "models/nano-banana-pro" },
          { id: "models/deep-research-pro-preview-12-2025" },
          { id: "models/gemma-3-27b-it" },
          { id: "models/gemini-2.5-flash" },
          { id: "models/gemini-2.5-pro" },
        ]
      }];
    }
    return [429, [{ error: { code: 429, message: "You exceeded your current quota, please check your plan and billing details. limit: 0" } }]];
  });
  t.after(() => { primary.close(); gemini.close(); });
  const { port } = await start(t, { AI_BASE: primary.base, AI_KEY: "p", AI_MODEL: "claude-sonnet-5-5", TEST_PROVIDER_BASE: gemini.base });
  const base = "http://127.0.0.1:" + port;
  const { token } = await (await fetch(base + "/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "gem2@example.test", password: "sifre-12345" }) })).json();
  await fetch(base + "/api/keys/gemini", { method: "PUT", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify({ key: "AIzaSy-test-key-987654321" }) });

  const modelsRes = await (await fetch(base + "/api/keys/gemini/models", { headers: { Authorization: "Bearer " + token } })).json();
  const ids = (modelsRes.models || []).map((m) => m.id);
  assert.ok(!ids.some((id) => /nano-banana|deep-research|^gemma-/i.test(id)), "Sohbet dışı modeller elenmeli: " + JSON.stringify(ids));
  assert.ok(ids.includes("gemini-2.5-flash") && ids.includes("gemini-2.5-pro"));

  const testRes = await (await fetch(base + "/api/ai/models/test", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ provider: "gemini", model: "gemini-2.5-flash" }),
  })).json();
  assert.equal(testRes.ok, false);
  assert.equal(testRes.status, 429);
  assert.equal(testRes.canFallbackToGitmapp, true);
  assert.match(testRes.message, /kota|limit/i);
  assert.match(testRes.message, /Gitmapp|Neon Orkestratör/i);
  assert.ok(!testRes.message.includes('[{"error"'), "Ham JSON hata gösterilmemeli");
});

test("v6.112.0 akıl yürüten modellerde test token bütçesi >= 512 olur ve 400 reasoning_effort hatası ayarsız tekrar denenir", async (t) => {
  const primary = await fake((url) => url.endsWith("/models") ? [200, { data: [{ id: "claude-sonnet-5-5" }] }] : [200, { choices: [{ message: { content: "ok" } }] }]);
  let firstRejected = null;
  const gemini = await fake((url, body) => {
    if (url.endsWith("/models")) return [200, { data: [{ id: "models/gemini-2.5-pro" }] }];
    if (!firstRejected && (body.reasoning_effort !== undefined || body.reasoning !== undefined)) {
      firstRejected = body;
      return [400, [{ error: { code: 400, message: 'Invalid JSON payload received. Unknown name "reasoning_effort": Cannot find field.' } }]];
    }
    return [200, { model: body.model, choices: [{ message: { content: "OK" }, finish_reason: "stop" }], usage: { total_tokens: 15 } }];
  });
  t.after(() => { primary.close(); gemini.close(); });
  const { port } = await start(t, { AI_BASE: primary.base, AI_KEY: "p", AI_MODEL: "claude-sonnet-5-5", TEST_PROVIDER_BASE: gemini.base });
  const base = "http://127.0.0.1:" + port;
  const { token } = await (await fetch(base + "/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "reason@example.test", password: "sifre-12345" }) })).json();
  await fetch(base + "/api/keys/gemini", { method: "PUT", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify({ key: "AIzaSy-test-key-reasoning" }) });

  const testRes = await (await fetch(base + "/api/ai/models/test", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ provider: "gemini", model: "gemini-2.5-pro" }),
  })).json();
  assert.equal(testRes.ok, true, JSON.stringify(testRes));
  assert.equal(testRes.message, "Yanıt verdi");
  assert.ok(firstRejected, "İlk istek reasoning parametresiyle gitmeli");
  assert.ok((firstRejected.max_tokens || firstRejected.max_completion_tokens || 0) >= 512, "Test token bütçesi >= 512 olmalı");
});

test("v6.112.0 antigravity/neon-orchestrator Uçtan Uca: 2-fazlı Neon->Hydrogen planlı üretim, yama ekonomisi ve Neon onarım yükseltmesi", async (t) => {
  let scenario = "normal";
  const primary = await fake((url, body) => {
    if (url.endsWith("/models")) {
      return [200, { data: [{ id: "google/gemini-2.5-pro" }, { id: "google/gemini-2.5-flash" }] }];
    }
    const sys = JSON.stringify(body.messages || []);
    if (body.model === "google/gemini-2.5-pro") {
      if (sys.includes("kritik kod/etiket hataları")) {
        return [200, {
          model: "google/gemini-2.5-pro",
          choices: [{ message: { content: "<!-- ÖZET: JS sözdizimi onarıldı -->\n<<< ARA\nconst broken = (;\n===\nconst fixed = 1;\n>>> YAZ" }, finish_reason: "stop" }],
          usage: { total_tokens: 20 }
        }];
      }
      return [200, {
        model: "google/gemini-2.5-pro",
        choices: [{ message: { content: "1. ÇERÇEVESİZ MODERN YÜZEY & PALET: #0e1116 / #f5f1ea / #2563eb\n2. TİPOGRAFİK KARAKTER: Plus Jakarta Sans + tabular-nums\n3. DURUM MAKİNESİ: tekil state" }, finish_reason: "stop" }],
        usage: { total_tokens: 30 }
      }];
    }
    if (sys.includes("Mevcut dosya:") && sys.includes("<<< ARA")) {
      return [200, {
        model: "google/gemini-2.5-flash",
        choices: [{ message: { content: "<!-- ÖZET: Başlık güncellendi. -->\n<<< ARA\n<h1>Merhaba</h1>\n===\n<h1>Merhaba Orkestra</h1>\n>>> YAZ" }, finish_reason: "stop" }],
        usage: { total_tokens: 18 }
      }];
    }
    if (scenario === "broken") {
      return [200, {
        model: "google/gemini-2.5-flash",
        choices: [{ message: { content: "<!doctype html><html><head><title>Bozuk</title></head><body><main>Bozuk</main><script>const broken = (;</script></body></html>" }, finish_reason: "stop" }],
        usage: { total_tokens: 25 }
      }];
    }
    return [200, {
      model: "google/gemini-2.5-flash",
      choices: [{ message: { content: "<!doctype html><html><head><title>Orkestra</title></head><body><main><h1>Merhaba</h1></main></body></html>" }, finish_reason: "stop" }],
      usage: { total_tokens: 25 }
    }];
  });
  t.after(() => primary.close());
  const { port } = await start(t, { AI_BASE: primary.base, AI_KEY: "p", AI_MODELS: "google/gemini-2.5-pro,google/gemini-2.5-flash" });
  const base = "http://127.0.0.1:" + port;
  const reg = await (await fetch(base + "/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "orch@example.test", password: "sifre-12345" }) })).json();
  const c0 = reg.user.credits;

  // (a) Sıfırdan üretim: 2 fazlı Neon Plan -> Hydrogen Yürütme (3 kredi)
  const res1 = await fetch(base + "/api/ai/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + reg.token },
    body: JSON.stringify({ prompt: "Modern SaaS abonelik ve gelir paneli yap", kind: "app", model: "antigravity/neon-orchestrator" }),
  });
  const j1 = await res1.json();
  assert.equal(res1.status, 200, JSON.stringify(j1));
  const calls1 = primary.seen.filter((x) => x.url.endsWith("/chat/completions"));
  assert.equal(calls1.length, 2);
  assert.equal(calls1[0].body.model, "google/gemini-2.5-pro");
  assert.equal(calls1[1].body.model, "google/gemini-2.5-flash");
  assert.match(calls1[1].body.messages[0].content, /NEON ORKESTRATÖR MİMARİ PLANI/);
  assert.equal(j1.antigravityProfile?.orchestration?.planDone, true);
  assert.equal(j1.spent, 3);
  assert.equal(c0 - j1.credits, 3);

  // (b) Cerrahi yama / todo adımı: 1 çağrı Hydrogen, 1 kredi
  primary.seen.length = 0;
  const bigHtml = "<!doctype html><html><head><title>Orkestra</title></head><body><main><h1>Merhaba</h1><p>" + "icerik ".repeat(700) + "</p></main></body></html>";
  const res2 = await fetch(base + "/api/ai/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + reg.token },
    body: JSON.stringify({ prompt: "Başlığı güncelle", html: bigHtml, kind: "app", model: "antigravity/neon-orchestrator", orchestratorStep: { index: 1, total: 3, fromTodo: true } }),
  });
  const j2 = await res2.json();
  assert.equal(res2.status, 200, JSON.stringify(j2));
  const calls2 = primary.seen.filter((x) => x.url.endsWith("/chat/completions"));
  assert.equal(calls2.length, 1);
  assert.equal(calls2[0].body.model, "google/gemini-2.5-flash");
  assert.equal(j2.spent, 1);
  assert.equal(j1.credits - j2.credits, 1);

  // (c) Bozuk JS döndüğünde repairScripts kritik onarımı Neon Planlayıcıya yükseltir (ek kredi yok)
  scenario = "broken";
  primary.seen.length = 0;
  const res3 = await fetch(base + "/api/ai/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + reg.token },
    body: JSON.stringify({ prompt: "Canlı hesaplama aracı yap", kind: "app", model: "antigravity/neon-orchestrator" }),
  });
  const j3 = await res3.json();
  assert.equal(res3.status, 200, JSON.stringify(j3));
  const calls3 = primary.seen.filter((x) => x.url.endsWith("/chat/completions"));
  assert.equal(calls3.length, 3);
  assert.equal(calls3[0].body.model, "google/gemini-2.5-pro");
  assert.equal(calls3[1].body.model, "google/gemini-2.5-flash");
  assert.equal(calls3[2].body.model, "google/gemini-2.5-pro");
  assert.ok(j3.autoFixed >= 1);
  assert.match(j3.html, /const fixed = 1;/);
  assert.equal(j2.credits - j3.credits, 3);
});



test("görsel üretiminde boş Sonnet çıktısı aynı görselle Haiku'ya aktarılır, sabit model korunur", async t => {
  const model = "claude-sonnet-5-5", alternate = "claude-haiku-5-5";
  const html = "<!doctype html><html><head><title>Rota</title></head><body><main><h1>Roma</h1><button>Planı aç</button></main></body></html>";
  const primary = await fake((url, j) => {
    if (url.endsWith("/models")) return [200, { data: [model, alternate].map(id => ({ id })) }];
    const empty = j.model === model;
    return [200, { choices: [{ message: { content: empty ? "" : html }, finish_reason: empty ? "length" : "stop" }], usage: { completion_tokens: empty ? 16000 : 60 } }];
  });
  t.after(primary.close);
  const api = await start(t, { AI_BASE: primary.base, AI_KEY: "test", AI_MODEL: model, AI_MODELS: [model, alternate].join(",") });
  const data = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
  const generate = async modelLocked => (await fetch("http://127.0.0.1:" + api.port + "/api/ai/generate", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, modelLocked, stream: true, kind: "app", prompt: "Roma gezi ekranı oluştur", settings: { visualReference: true }, images: [{ role: "layout", data }] })
  })).text();
  const result = await generate(false);
  const calls = () => primary.seen.filter(x => x.url.endsWith("/chat/completions")).map(x => x.body);
  assert.deepEqual(calls().map(j => j.model), [model, alternate], result.slice(-600));
  for (const call of calls()) {
    const context = JSON.stringify(call.messages.find(m => m.role === "system").content);
    assert.match(context, /referansın dilini/);
    assert.match(context, /yerel SVG/);
    assert.doesNotMatch(context, /Arayüz tamamen Türkçe/);
  }
  assert.ok(calls()[1].messages.some(m => Array.isArray(m.content) && m.content.some(p => p.image_url?.url === data)));
  assert.match(result, /"html":.*Planı aç/);
  await generate(true);
  assert.deepEqual(calls().map(j => j.model), [model, alternate, model]);
});
