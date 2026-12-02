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

const SERVER = fileURLToPath(new URL("server.mjs", import.meta.url));
const MODEL = "gemma-4-26b-it", KEY = "local-personal-gemini-key-123456";
const OVERLOAD = { error: { code: 503, message: "This model is currently experiencing high demand. Please try again later.", status: "UNAVAILABLE" } };
const PAGE = '<!doctype html><html><head><title>Randevu</title></head><body><h1>Randevu oluştur</h1><p>Uygun günü seçerek yeni bir randevu oluşturabilirsin.</p><button type="button">Randevu ekle</button><script>const ready = true;</script></body></html>';
const json = (res, status, value) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(value)); };
const frames = async response => (await response.text()).split("\n").filter(line => line.startsWith("data: ")).map(line => JSON.parse(line.slice(6)));
const failureFields = value => Object.fromEntries(["error", "status", "upstreamStatus", "retryable", "provider", "model"].map(key => [key, value[key]]));

async function fixture(t, reply) {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-provider-error-")), calls = [], platformCalls = [];
  const personal = http.createServer(async (req, res) => {
    if (req.url.endsWith("/models")) return json(res, 200, { data: [{ id: MODEL }] });
    let raw = ""; for await (const part of req) raw += part;
    const body = JSON.parse(raw); calls.push({ body, auth: req.headers.authorization });
    await reply(res, body, calls.length);
  });
  const platform = http.createServer(async (req, res) => {
    platformCalls.push(req.url);
    json(res, 200, req.url.endsWith("/models") ? { data: [{ id: "gpt-6.2-sol" }] }
      : { model: "gpt-6.2-sol", choices: [{ message: { content: PAGE }, finish_reason: "stop" }] });
  });
  for (const server of [personal, platform]) { server.listen(0, "127.0.0.1"); await once(server, "listening"); }
  const env = { ...process.env, PORT: "0", DB_PATH: join(dir, "db"), SECRET: randomBytes(32).toString("hex"),
    AI_BASE: "http://127.0.0.1:" + platform.address().port + "/v1", AI_KEY: "local-platform-key", AI_MODEL: "gpt-6.2-sol", AI_MODELS: "gpt-6.2-sol",
    TEST_PROVIDER_BASE: "http://127.0.0.1:" + personal.address().port + "/v1", AI_FALLBACKS: "openrouter", OPENROUTER_API_KEY: "local-fallback-key",
    OPENAI_API_KEY: "", ANTHROPIC_API_KEY: "", GEMINI_API_KEY: "", DEEPSEEK_API_KEY: "", HOSTINGER_AI_KEY: "", HOSTINGER_FALLBACK: "0",
    HELPER_MODEL: "off", AI_PROFILE_AUTO: "0", SIGNUP_CREDITS: "10", GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "" };
  let child, base, token, stderr = "";
  const stop = async () => { if (child && child.exitCode === null && child.signalCode === null) { const end = once(child, "exit"); child.kill(); await end; } };
  const start = async () => {
    child = spawn(process.execPath, [SERVER], { env, stdio: ["ignore", "pipe", "pipe"] });
    child.stderr.on("data", data => { stderr += data; });
    base = await new Promise((resolve, reject) => {
      let output = ""; const timeout = setTimeout(() => reject(new Error("Sunucu başlamadı: " + stderr)), 10000);
      const read = data => { output += data; const match = output.match(/API :(\d+)/); if (match) { clearTimeout(timeout); child.stdout.off("data", read); resolve("http://127.0.0.1:" + match[1]); } };
      child.stdout.on("data", read); child.once("error", error => { clearTimeout(timeout); reject(error); });
      child.once("exit", () => { clearTimeout(timeout); reject(new Error("Sunucu kapandı: " + stderr)); });
    });
  };
  t.after(async () => { await stop(); for (const server of [personal, platform]) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); } rmSync(dir, { recursive: true, force: true }); });
  await start();
  const request = (method, path, body) => fetch(base + "/api" + path, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const api = async (method, path, body) => { const response = await request(method, path, body), value = await response.json(); assert.ok(response.ok, path + ": " + JSON.stringify(value)); return value; };
  token = (await api("POST", "/auth/register", { email: "error" + randomBytes(5).toString("hex") + "@example.test", password: "uzun-bir-sifre-123" })).token;
  await api("PUT", "/keys/gemini", { key: KEY });
  return { calls, platformCalls, request, api, restart: async () => { await stop(); await start(); }, credits: async () => (await api("GET", "/auth/me")).user.credits,
    run: body => request("POST", "/ai/generate", { prompt: "Randevu ekranını hazırla", provider: "gemini", model: MODEL, caps: false, ...body }) };
}

function assertOverload(error, { partial = false, model = MODEL } = {}) {
  assert.equal(error.status, 503); assert.equal(error.upstreamStatus, 503);
  assert.equal(error.retryable, !partial); assert.equal(error.provider, "gemini"); assert.equal(error.model, model);
  assert.match(error.error, /Google Gemini/); assert.match(error.error, /yoğun/); assert.match(error.error, /tekrar dene/);
  assert.doesNotMatch(error.error, /\{|\}|UNAVAILABLE|high demand|"error"/);
  assert.ok(error.error.length < 240);
}

test("kişisel Gemini'nin nesne ve dizi biçimli 503 yanıtı kısa Türkçe hata ve aynı hesap bilgisiyle döner", async t => {
  const f = await fixture(t, (res, body, n) => json(res, 503, n === 1 ? OVERLOAD : [OVERLOAD]));
  const before = await f.credits();
  for (let i = 0; i < 2; i++) { const response = await f.run({}); assert.equal(response.status, 503); assertOverload(await response.json()); }
  assert.equal(f.calls.length, 2); assert.equal(f.platformCalls.length, 0); assert.equal(await f.credits(), before);
  assert.ok(f.calls.every(call => call.auth === "Bearer " + KEY && call.body.model === MODEL));
});

test("canlı akış ve bulut işindeki 503, bağlantı başarısı veya tekrarlanan hata açıklaması üretmez", async t => {
  const f = await fixture(t, res => json(res, 503, [OVERLOAD]));
  for (const job of [false, true]) {
    const events = await frames(await f.run({ stream: true, job }));
    const error = events.find(event => event.t === "error"); assertOverload(error);
    assert.equal(events.filter(event => event.t === "error").length, 1);
    assert.ok(!events.some(event => ["done", "delta"].includes(event.t) || event.phase === "connected"));
    const activity = events.filter(event => event.t === "activity").map(event => event.event);
    const connection = activity.filter(event => event.id.endsWith(":model-connection"));
    assert.deepEqual(connection.map(event => event.status), ["running", "failed"]);
    assert.equal(connection[0].id, connection[1].id); assert.ok(connection[1].seq > connection[0].seq);
    assert.equal(connection[1].text, "Model bağlantısı kurulamadı.");
    assert.ok(activity.every(event => event.text !== error.error));
    assert.ok(activity.filter(event => event.status === "failed").every(event => !/bağlanıyorum|hazırlanıyor|Tamamlanamadı:/.test(event.text)));
  }
  assert.equal(f.calls.length, 2); assert.equal(f.platformCalls.length, 0);
});

test("503 kaydı ve etkinlik sırası yeniden başlatma sonrası korunur; açık yeniden deneme aynı kişisel modeli kullanır", async t => {
  const f = await fixture(t, (res, body, n) => n === 1 ? json(res, 503, [OVERLOAD])
    : json(res, 200, { model: MODEL, choices: [{ message: { content: PAGE }, finish_reason: "stop" }], usage: { total_tokens: 10 } }));
  const before = await f.credits();
  const events = await frames(await f.run({ stream: true, job: true })), job = events.find(event => event.t === "job");
  const error = events.find(event => event.t === "error"); assertOverload(error);
  const replay = () => f.request("GET", "/ai/jobs/" + job.id + "/stream").then(frames);
  const liveReplay = await replay(), beforeJob = await f.api("GET", "/ai/jobs/" + job.id);
  assert.deepEqual(beforeJob.failure, failureFields(error));
  await f.restart();
  const restored = await replay(), afterJob = await f.api("GET", "/ai/jobs/" + job.id);
  assert.deepEqual(failureFields(restored.find(event => event.t === "error")), failureFields(error));
  assert.deepEqual(afterJob.failure, beforeJob.failure); assert.equal(afterJob.status, "error");
  assert.deepEqual(restored.filter(event => event.t === "activity"), liveReplay.filter(event => event.t === "activity"));
  assert.ok(restored.filter(event => event.t === "activity").every(event => event.event.status !== "running"));
  const retry = await frames(await f.run({ stream: true, job: true }));
  assert.equal(retry.find(event => event.t === "done").model, MODEL);
  assert.notEqual(retry.find(event => event.t === "job").id, job.id);
  assert.equal(f.calls.length, 2); assert.ok(f.calls.every(call => call.auth === "Bearer " + KEY && call.body.model === MODEL));
  assert.equal(f.platformCalls.length, 0); assert.equal(await f.credits(), before);
});

test("kısmi çıktıdan sonraki 503 başarısız kalır; otomatik tekrar izni ve yeni sağlayıcı çağrısı oluşturmaz", async t => {
  const actual = MODEL + "-revision";
  const f = await fixture(t, res => {
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    res.write("data: " + JSON.stringify({ model: actual, choices: [{ delta: { content: "<!doctype html><html><body>" } }] }) + "\n\n");
    res.end("data: " + JSON.stringify([OVERLOAD]));
  });
  const before = await f.credits(), events = await frames(await f.run({ stream: true, job: true }));
  const error = events.find(event => event.t === "error"); assertOverload(error, { partial: true, model: actual });
  assert.match(error.error, /^Yanıt yarıda kaldı\./);
  assert.ok(events.some(event => event.t === "delta")); assert.ok(!events.some(event => event.t === "done"));
  assert.equal(error.execution.actual.model, actual); assert.equal(f.calls.length, 1);
  await f.restart();
  const replay = await frames(await f.request("GET", "/ai/jobs/" + events.find(event => event.t === "job").id + "/stream"));
  assert.deepEqual(failureFields(replay.find(event => event.t === "error")), failureFields(error));
  assert.equal(f.calls.length, 1); assert.equal(f.platformCalls.length, 0); assert.equal(await f.credits(), before);
});

test("HTTP 200 içindeki sağlayıcı hatası tamamlanmış yanıt sayılmaz", async t => {
  const f = await fixture(t, res => json(res, 200, [OVERLOAD]));
  const events = await frames(await f.run({ stream: true }));
  assertOverload(events.find(event => event.t === "error"));
  assert.ok(!events.some(event => event.t === "done" || event.t === "delta"));
  assert.equal(f.calls.length, 1); assert.equal(f.platformCalls.length, 0);
});

test("kişisel hesabın erişim ve kota hataları otomatik yeniden denemeye açılmaz", async t => {
  const f = await fixture(t, (res, body, n) => json(res, n === 1 ? 401 : 429,
    { error: { message: n === 1 ? "Invalid API key" : "You exceeded your current quota.", code: n === 1 ? "invalid_api_key" : "insufficient_quota" } }));
  for (const upstreamStatus of [401, 429]) {
    const response = await f.run({}), error = await response.json();
    assert.equal(response.status, upstreamStatus === 401 ? 400 : 429);
    assert.equal(error.upstreamStatus, upstreamStatus); assert.equal(error.retryable, false);
    assert.equal(error.provider, "gemini"); assert.equal(error.model, MODEL);
  }
  assert.equal(f.calls.length, 2); assert.equal(f.platformCalls.length, 0);
});
