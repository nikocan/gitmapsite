// v5.95 — ChatGPT (OpenAI) modelleri: GPT-5+ ve o-serisi max_tokens, sıcaklık ve (doğrulanmamış hesapta) akış kabul etmez.
// Sunucu bu hataları tanıyıp uygun biçimde tekrar dener; kullanıcı modeli seçince üretim çalışır.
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
const PAGE = "<!-- ÖZET: Hazır -->\n<!doctype html><html><head><title>GPT</title></head><body><h1>GPT ile yapıldı</h1></body></html>";
const err = (res, message, param) => { res.writeHead(400, { "Content-Type": "application/json" }); res.end(JSON.stringify({ error: { message, type: "invalid_request_error", param } })); };
async function strictOpenAi(t) {
  const seen = [];
  const s = http.createServer(async (req, res) => {
    let b = ""; for await (const c of req) b += c;
    if (req.url.endsWith("/models")) { res.writeHead(200, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ data: [{ id: "gpt-5.5" }, { id: "claude-sonnet-5-5" }] })); }
    const j = JSON.parse(b); seen.push(j);
    if (/^gpt-5/.test(j.model)) {
      if (j.max_tokens != null) return err(res, "Unsupported parameter: 'max_tokens' is not supported with this model. Use 'max_completion_tokens' instead.", "max_tokens");
      if (j.temperature != null && j.temperature !== 1) return err(res, "Unsupported value: 'temperature' does not support " + j.temperature + " with this model. Only the default (1) value is supported.", "temperature");
      if (j.stream) return err(res, "Your organization must be verified to stream this model. Please go to: https://platform.openai.com/settings/organization/general and click on Verify Organization.", "stream");
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { content: PAGE }, finish_reason: "stop" }], usage: { total_tokens: 100 } }));
  });
  s.listen(0, "127.0.0.1"); await once(s, "listening"); t.after(() => s.close());
  return { base: "http://127.0.0.1:" + s.address().port + "/v1", seen };
}
async function start(t, ai) {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-oai-"));
  const env = { ...process.env, PORT: "0", DB_PATH: join(dir, "db"), SECRET: randomBytes(32).toString("hex"), GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", AI_BASE: ai.base, AI_KEY: "k-test-123456789012", AI_MODEL: "claude-sonnet-5-5", AI_MODELS: "gpt-5.5,claude-sonnet-5-5", AI_FALLBACKS: "", OPENROUTER_API_KEY: "", ANTHROPIC_API_KEY: "", OPENAI_API_KEY: "", GEMINI_API_KEY: "", HELPER_MODEL: "off", AI_PROFILE_AUTO: "0", SIGNUP_CREDITS: "200" };
  const child = spawn(process.execPath, [server], { env, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => { if (child.exitCode === null) { const end = once(child, "exit"); child.kill(); await end; } rmSync(dir, { recursive: true, force: true }); });
  const base = "http://127.0.0.1:" + (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1];
  const token = (await (await fetch(base + "/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "o" + randomBytes(3).toString("hex") + "@example.test", password: "uzun-bir-sifre-1" }) })).json()).token;
  const gen = async (body) => {
    const r = await fetch(base + "/api/ai/generate", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify(body) });
    if (!body.stream) return { status: r.status, ...(await r.json()) };
    const evs = (await r.text()).split("\n").filter((l) => l.startsWith("data: ")).map((l) => JSON.parse(l.slice(6)));
    return { done: evs.find((e) => e.t === "done"), error: evs.find((e) => e.t === "error") };
  };
  return { gen };
}

test("GPT-5.5 akışlı üretim: max_tokens, sıcaklık ve doğrulanmamış akış hatalarından sonra tamamlanır", async (t) => {
  const ai = await strictOpenAi(t); const { gen } = await start(t, ai);
  const r = await gen({ prompt: "Basit bir sayfa", model: "gpt-5.5", stream: true, settings: { temperature: 0.7 } });
  assert.ok(r.done, "üretim tamamlanmalı: " + (r.error && r.error.error));
  assert.match(r.done.html, /GPT ile yapıldı/); assert.equal(r.done.model, "gpt-5.5", "seçilen model korunmalı");
  const last = ai.seen.at(-1);
  assert.equal(last.max_tokens, undefined); assert.ok(last.max_completion_tokens > 0); assert.equal(last.temperature, undefined); assert.ok(!last.stream);
});

test("GPT-5.5 akışsız üretim ve Claude modeli etkilenmez", async (t) => {
  const ai = await strictOpenAi(t); const { gen } = await start(t, ai);
  const r = await gen({ prompt: "Basit bir sayfa", model: "gpt-5.5" });
  assert.equal(r.status, 200, r.error); assert.match(r.html, /GPT ile yapıldı/);
  const before = ai.seen.length;
  const c = await gen({ prompt: "Basit bir sayfa", model: "claude-sonnet-5-5", stream: true });
  assert.ok(c.done); assert.equal(ai.seen.length, before + 1, "Claude tek istekte gitmeli");
  assert.ok(ai.seen.at(-1).max_tokens > 0 && ai.seen.at(-1).stream === true, "Claude isteği max_tokens ve akışla gitmeli");
});
