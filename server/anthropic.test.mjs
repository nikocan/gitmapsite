// v5.72: Claude doğrudan (yerel Messages API + istem önbelleği), önerilen yapılandırma, otomatik fiyat, Kokpit canlı verisi
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { toAnthropic, fromAnthropic, usageOf, latest, anthropicFetch } from "./anthropic.mjs";

test("retired Anthropic adapter never sends a request or reads a supplied key", async t => {
  const outbound=t.mock.method(globalThis,"fetch",()=>{throw new Error("retired provider must not access the network")});
  const input={get headers(){throw new Error("retired provider must not read credentials")}};
  for(const path of ["models","messages","chat/completions"]){
    const response=await anthropicFetch("https://api.anthropic.com/v1/"+path,input);
    assert.equal(response.status,410);
  }
  assert.equal(outbound.mock.callCount(),0);
});

const server = fileURLToPath(new URL("server.mjs", import.meta.url));
const HTML = "<!doctype html><html><head><meta name=\"viewport\" content=\"width=device-width\"></head><body><h1>Claude</h1></body></html>";

test("çevirici: sistem/önbellek/görsel/ardışık mesajlar ve yanıt biçimi", () => {
  const a = toAnthropic({ model: "claude-sonnet-5-5", max_tokens: 500, temperature: 0.4, messages: [
    { role: "system", content: [{ type: "text", text: "kurallar", cache_control: { type: "ephemeral" } }] },
    { role: "user", content: [{ type: "text", text: "Mevcut dosya: x", cache_control: { type: "ephemeral" } }] },
    { role: "user", content: [{ type: "text", text: "istek" }, { type: "image_url", image_url: { url: "data:image/png;base64,QUJD" } }] },
    { role: "assistant", content: "yarım  " }] });
  assert.equal(a.system[0].cache_control.type, "ephemeral"); assert.equal(a.messages.length, 2, "ardışık kullanıcı mesajları birleşir");
  assert.equal(a.messages[0].content[0].cache_control.type, "ephemeral"); assert.equal(a.messages[0].content[2].source.media_type, "image/png");
  assert.equal(a.messages[1].content[0].text, "yarım"); assert.equal(a.temperature, 0.4);
  const o = fromAnthropic({ id: "m", model: "claude-sonnet-5-5", content: [{ type: "text", text: "merhaba" }], stop_reason: "max_tokens", usage: { input_tokens: 100, cache_read_input_tokens: 900, cache_creation_input_tokens: 0, output_tokens: 50 } });
  assert.equal(o.choices[0].message.content, "merhaba"); assert.equal(o.choices[0].finish_reason, "length");
  assert.deepEqual([o.usage.prompt_tokens, o.usage.prompt_tokens_details.cached_tokens], [1000, 900]);
  assert.equal(usageOf({ input_tokens: 10, cache_creation_input_tokens: 5, output_tokens: 1 }).prompt_tokens_details.cache_write_tokens, 5);
  assert.equal(latest(["claude-sonnet-4-5-20250929", "claude-sonnet-5-5", "claude-opus-5-5", "claude-sonnet-5-5-20261101"], /sonnet/), "claude-sonnet-5-5");
});

async function fakeAnthropic(t, { broke = false } = {}) {
  const seen = [];
  const s = http.createServer(async (req, res) => {
    let b = ""; for await (const c of req) b += c; const j = b ? JSON.parse(b) : null; seen.push({ url: req.url, key: req.headers["x-api-key"], body: j });
    if (req.url.startsWith("/v1/models")) { res.writeHead(200, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ data: [{ id: "claude-sonnet-5-5" }, { id: "claude-opus-5-5" }, { id: "claude-haiku-5-5" }, { id: "claude-sonnet-4-5-20250929" }] })); }
    if (broke) { res.writeHead(400, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "Your credit balance is too low to access the Anthropic API." } })); }
    const sys = JSON.stringify(j.system || ""); const text = /yazılım ajanısın/.test(sys) ? '[{"baslik":"Liste","detay":"x"}]' : /ürün tasarımcısı ve yazılım mimarısın/.test(sys) ? "1. Ana ekran" : HTML;
    const usage = { input_tokens: 200, cache_read_input_tokens: 8000, cache_creation_input_tokens: 0, output_tokens: 300 };
    if (j.stream) {
      res.writeHead(200, { "Content-Type": "text/event-stream" });
      const ev = (o) => res.write("event: " + o.type + "\ndata: " + JSON.stringify(o) + "\n\n");
      ev({ type: "message_start", message: { usage: { ...usage, output_tokens: 1 } } });
      for (const piece of [text.slice(0, 30), text.slice(30)]) ev({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text: piece } });
      ev({ type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: 300 } }); ev({ type: "message_stop" }); return res.end();
    }
    res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify({ id: "msg", model: j.model, content: [{ type: "text", text }], stop_reason: "end_turn", usage }));
  });
  s.listen(0, "127.0.0.1"); await once(s, "listening"); t.after(() => s.close());
  return { base: "http://127.0.0.1:" + s.address().port + "/v1", seen };
}
async function fakeGemini(t) {
  const seen = [];
  const s = http.createServer(async (req, res) => {
    let b = ""; for await (const c of req) b += c; seen.push({ url: req.url, body: b ? JSON.parse(b) : null }); res.writeHead(200, { "Content-Type": "application/json" });
    if (req.url.endsWith("/models")) return res.end(JSON.stringify({ data: [{ id: "gemini-2.5-flash" }, { id: "gemini-2.5-pro" }] }));
    res.end(JSON.stringify({ choices: [{ message: { content: HTML }, finish_reason: "stop" }], usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 } }));
  });
  s.listen(0, "127.0.0.1"); await once(s, "listening"); t.after(() => s.close());
  return { base: "http://127.0.0.1:" + s.address().port + "/v1", seen };
}
async function fakeRates(t) {
  const s = http.createServer((req, res) => { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify({ data: [
    { id: "anthropic/claude-sonnet-5.5", pricing: { prompt: "0.000003", completion: "0.000015", input_cache_read: "0.0000003" } },
    { id: "anthropic/claude-haiku-5.5", pricing: { prompt: "0.000001", completion: "0.000005", input_cache_read: "0.0000001" } }] })); });
  s.listen(0, "127.0.0.1"); await once(s, "listening"); t.after(() => s.close()); return "http://127.0.0.1:" + s.address().port + "/models";
}
async function start(t, env) {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-claude-"));
  const full = { ...process.env, PORT: "0", DB_PATH: join(dir, "db"), SECRET: randomBytes(32).toString("hex"), ADMIN_EMAIL: "owner@example.test", GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", OPENROUTER_API_KEY: "", OPENAI_API_KEY: "", GEMINI_API_KEY: "", DEEPSEEK_API_KEY: "", COPILOT_MODEL: "", HELPER_MODEL: "", VISION_MODEL: "", AI_MODEL: "", AI_MODELS: "", AI_FALLBACKS: "", ...env };
  const pw = execFileSync(process.execPath, [server, "create-admin"], { env: full, encoding: "utf8" }).match(/Şifre: (\S+)/)[1];
  const child = spawn(process.execPath, [server], { env: full, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => { if (child.exitCode === null) { const end = once(child, "exit"); child.kill(); await end; } rmSync(dir, { recursive: true, force: true }); });
  const base = "http://127.0.0.1:" + (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1];
  const req = async (method, path, body, token) => { const r = await fetch(base + "/api/" + path, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }, body: body == null ? undefined : JSON.stringify(body) }); const txt = await r.text(); let j = {}; try { j = JSON.parse(txt); } catch { j = { raw: txt }; } return { status: r.status, ...j }; };
  const admin = (await req("POST", "auth/login", { email: full.ADMIN_EMAIL, password: pw })).token;
  const user = (await req("POST", "auth/register", { email: "u" + randomBytes(3).toString("hex") + "@example.test", password: "uzun-bir-sifre-1" })).token;
  return { req, admin, user };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test("Eski Anthropic profili başlangıçta devreye girmez, metin Google Gemini bağlantısında kalır",async t=>{
  const ant=await fakeAnthropic(t),ai=await fakeGemini(t);
  const {req,user,admin}=await start(t,{GEMINI_API_KEY:"AIzaSyTestFixture123456789",TEST_GEMINI_BASE:ai.base,ANTHROPIC_API_KEY:"test-key",ANTHROPIC_BASE:ant.base,AI_PROFILE_DELAY_MS:"50"});
  await wait(100);
  const profile=await req("GET","admin/ai/profile",null,admin);
  assert.equal(profile.primary,"Google Gemini");
  const old=await req("POST","ai/generate",{prompt:"Kuaför sitesi",model:"claude-sonnet-5-5"},admin);
  assert.equal(old.status,404);
  const blocked=await req("POST","ai/generate",{prompt:"Kuaför sitesi",model:"gpt-5.4"},admin);
  assert.equal(blocked.status,410);
  const gen=await req("POST","ai/generate",{prompt:"Kuaför sitesi",kind:"site"},user);
  assert.equal(gen.status,200,gen.error);
  assert.equal(gen.model,"gemini-2.5-flash");
  assert.ok(ant.seen.length===0);
  const live=await req("GET","me/ai-live",null,admin);
  assert.equal(live.routing.primary,"Google Gemini");
  assert.deepEqual(live.routing.fallbacks,[]);
});
