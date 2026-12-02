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
  const backup = await fake((url, body) => url.endsWith("/models") ? [200, { data: [{ id: "anthropic/claude-sonnet-4.5" }, { id: "openai/gpt-5.2" }] }] : [200, { model: body.model, choices: [{ message: { content: body.stream ? "<!doctype html><html><head><title>Takvim</title></head><body><main>Takvim</main></body></html>" : "yedekten yanıt" }, finish_reason: "stop" }], usage: { total_tokens: 10 } }]);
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
  assert.deepEqual(await (await check(model)).json(), { ok: true, message: "Yanıt verdi" });
  const failed = await (await check("openai/gpt-5.2")).json();
  assert.equal(failed.ok, false);
  assert.match(failed.message, /OpenRouter bakiyesi/);
  assert.equal(await usage(), before);
  const plan = await (await request("/api/ai/plan", { prompt: "Takvim uygulaması", provider: "gitmapp", model })).json();
  assert.equal(plan.model, model);
  assert.equal(plan.execution.actual.model, "gpt-6-sol-snapshot");
  assert.equal(plan.execution.reportedModel, "gpt-6-sol-snapshot");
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
  assert.deepEqual(done.execution.actual, { model: "gpt-6-sol-snapshot", provider: "OpenRouter" });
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
  const api = await start(t, { AI_BASE: prov.base, AI_KEY: "k", OPENAI_API_KEY: "sk-test", TEST_PROVIDER_BASE: prov.base });
  const h = await (await fetch("http://127.0.0.1:" + api.port + "/api/health")).json(); assert.equal(h.tts, true);
  const r = await fetch("http://127.0.0.1:" + api.port + "/api/ai/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: "Merhaba, fikrini dinliyorum.", voice: "kotu-ses" }) });
  assert.equal(r.status, 200); assert.equal(r.headers.get("content-type"), "audio/mpeg");
  assert.equal(seen[0].voice, "nova"); assert.match(seen[0].instructions, /Türkçe/); assert.equal(seen[0].input, "Merhaba, fikrini dinliyorum.");
  const api2 = await start(t, { AI_BASE: prov.base, AI_KEY: "k", OPENAI_API_KEY: "", TTS_API_KEY: "" });
  assert.equal((await (await fetch("http://127.0.0.1:" + api2.port + "/api/health")).json()).tts, false);
  assert.equal((await fetch("http://127.0.0.1:" + api2.port + "/api/ai/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: "x" }) })).status, 503);
});

test("birincil 400 verirse istek başka bir sağlayıcıya gönderilmez; boş mesajlar gönderilmez; yedek yoksa okunur 400 mesajı döner", async (t) => {
  const primary = await fake((url) => url.endsWith("/models") ? [404, {}] : [400, { error: { message: "messages: text content blocks must be non-empty" } }]);
  const backup = await fake((url) => url.endsWith("/models") ? [200, { data: [{ id: "anthropic/claude-sonnet-4.5" }] }] : [200, { choices: [{ message: { content: "yedek tamam" }, finish_reason: "stop" }], usage: { total_tokens: 5 } }]);
  t.after(() => { primary.close(); backup.close(); });
  const api = await start(t, { AI_BASE: primary.base, AI_KEY: "k", AI_MODELS: "claude-sonnet-4.5", COPILOT_MODEL: "claude-sonnet-4.5", OPENROUTER_API_KEY: "k2", AI_FALLBACKS: "openrouter", TEST_PROVIDER_BASE: backup.base });
  const r = await fetch("http://127.0.0.1:" + api.port + "/api/ai/copilot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [{ role: "user", content: "" }, { role: "user", content: "merhaba" }] }) });
  const j = await r.json();
  assert.equal(r.status, 400); assert.match(j.error, /400/); assert.equal(backup.seen.length, 0);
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

test("kişisel OpenAI kataloğu sohbet, üretim, tasarım ve ajan çağrılarını hesabında tutar", async t => {
  const platform = await fake((url, body) => url.endsWith("/models")
    ? [200, { data: [{ id: "claude-sonnet" }, { id: "gpt-6.2-sol" }] }]
    : [200, { model: body.model, choices: [{ message: { content: "Platform yanıtı" } }] }]);
  const selected = "gpt-6.2-sol", snapshot = selected + "-2026-11-26";
  let status = 200, reported = snapshot, content = "Hazır";
  const personal = await fake((url, body) => url.endsWith("/models")
    ? [200, { data: ["tts-1", "gpt-image-1", "gpt-6.2-astra", selected].map(id => ({ id })) }]
    : [status, status === 200 ? { model: reported, choices: [{ message: { content }, finish_reason: "stop" }] } : { error: { message: "quota" } }]);
  t.after(() => { platform.close(); personal.close(); });
  const { port } = await start(t, { AI_BASE: platform.base, AI_KEY: "local-platform-key", AI_MODEL: "", AI_MODELS: "",
    TEST_PROVIDER_BASE: personal.base, OPENROUTER_API_KEY: "local-backup-key", AI_FALLBACKS: "openrouter", HELPER_MODEL: "off" });
  let token;
  async function api(method, path, body, expected = 200) {
    const response = await fetch("http://127.0.0.1:" + port + "/api/" + path, { method,
      headers: { "Content-Type": "application/json", ...(token && { Authorization: "Bearer " + token }) }, body: body && JSON.stringify(body) });
    const data = await response.json();
    assert.equal(response.status, expected, JSON.stringify(data));
    return data;
  }
  ({ token } = await api("POST", "auth/register", { email: "routing@example.test", password: "test-1234567" }));
  const question = { messages: [{ role: "user", content: "Merhaba" }] };
  const before = (await api("GET", "me/usage")).credits;
  assert.equal((await api("POST", "ai/copilot", question)).model, selected);
  const key = "test-only-personal-key-000";
  await api("PUT", "keys/openai", { key });
  const catalog = await api("GET", "keys/openai/models");
  assert.equal(catalog.default, selected);
  assert.deepEqual(catalog.models.map(m => m.id), ["gpt-6.2-astra", selected]);
  const actual = { provider: "OpenAI", model: snapshot };
  assert.deepEqual((await api("POST", "ai/copilot", question)).execution.actual, actual);
  content = "<!doctype html><html><head><title>Deneme</title></head><body><main>Merhaba</main></body></html>";
  assert.deepEqual((await api("POST", "ai/generate", { prompt: "Küçük bir site", caps: false })).execution.actual, actual);
  content = '{"gap":8}';
  assert.deepEqual((await api("POST", "ai/design", { prompt: "Aralığı azalt", tag: "nav", autoModel: true })).actual, actual);
  const { templates } = await api("GET", "hub/meta");
  const { agent } = await api("POST", "hub/agents", { template: templates.find(x => x.evals > 0).id });
  content = "Örnek ajan yanıtı";
  const evaluation = await api("POST", "hub/agents/" + agent.id + "/eval", {});
  assert.ok(evaluation.cases.length);
  assert.deepEqual(evaluation.cases[0].actual, actual);
  reported = null;
  assert.equal((await api("POST", "ai/copilot", question)).execution.actual, undefined);
  await api("POST", "ai/copilot", { ...question, model: "gpt-unlisted" }, 404);
  status = 429;
  await api("POST", "ai/plan", { prompt: "Test" }, 429);
  assert.equal((await api("GET", "me/usage")).credits, before);
  assert.ok(personal.seen.filter(c => c.body).every(c => c.body.model === selected && c.auth === "Bearer " + key));
  assert.equal(platform.seen.filter(c => c.body).length, 1);
  assert.equal((await api("POST", "ai/copilot", { ...question, provider: "gitmapp", model: "claude-sonnet" })).model, "claude-sonnet");
});
