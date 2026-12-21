import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mockSpeech } from "./test/speech-socket.mjs";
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
  mockSpeech(s, seen);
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

test("Geçersiz yedek anahtara atlamaz; platform Gemini->OpenAI->OpenRouter yedekler ve BYOK izole kalır",async t=>{
  const extra=await fake(()=>[500,{}]);t.after(()=>extra.close());
  for (const status of [400,401,402,403,404,429,503]) {
    const primary=await fake(url=>url.endsWith("/models")?[200,{data:[{id:"gpt-5.4"}]}]:[status,{error:{message:"request failed"}}]);
    t.after(()=>primary.close());
    const {port}=await start(t,{AI_BASE:primary.base,AI_KEY:"local",TEST_PROVIDER_BASE:extra.base,AI_FALLBACKS:"openrouter",OPENROUTER_API_KEY:"fallback"});
    const res=await fetch("http://127.0.0.1:"+port+"/api/ai/plan",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt:"Takvim planla"})});
    assert.ok(res.status>=400);
    assert.notEqual(res.status,402,"sağlayıcı hatası kullanıcı cüzdanını açmamalı");
    assert.equal(primary.seen.filter(x=>x.body).length,1);
    assert.equal(extra.seen.length,0);
  }
  const geminiSrv=await fake(url=>url.endsWith("/models")?[200,{data:[{id:"gemini-2.5-flash"},{id:"gemini-2.5-pro"}]}]:[429,{error:{message:"rate limit"}}]);
  const openaiSrv=await fake(url=>url.endsWith("/models")?[200,{data:[{id:"gpt-5.4-mini"},{id:"gpt-5.4"}]}]:[503,{error:{message:"busy"}}]);
  const orSrv=await fake((url,body)=>url.endsWith("/models")?[200,{data:[{id:"google/gemini-2.5-pro"}]}]:[200,{
    model:body?.model||"google/gemini-2.5-pro",
    choices:[{message:{role:"assistant",content:JSON.stringify({title:"Takvim",summary:"Plan",stack:["HTML"],modules:["Takvim"]})}}],
    usage:{prompt_tokens:12,completion_tokens:18}
  }]);
  t.after(()=>{geminiSrv.close();openaiSrv.close();orSrv.close();});
  const {port}=await start(t,{
    GEMINI_API_KEY:"AIzaSyTestFixture123456789",
    OPENAI_API_KEY:"sk-proj-testfixture123456789",
    OPENROUTER_API_KEY:"sk-or-v1-testfixture123456789",
    TEST_GEMINI_BASE:geminiSrv.base,
    TEST_OPENAI_BASE:openaiSrv.base,
    TEST_OPENROUTER_BASE:orSrv.base,
    AI_KEY:"",AI_BASE:""
  });
  const planRes=await fetch("http://127.0.0.1:"+port+"/api/ai/plan",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt:"Takvim planla"})});
  assert.equal(planRes.status,200);
  assert.equal(geminiSrv.seen.filter(x=>x.body).length,1);
  assert.equal(openaiSrv.seen.filter(x=>x.body).length,1);
  assert.equal(orSrv.seen.filter(x=>x.body).length,1);

  const regRes=await fetch("http://127.0.0.1:"+port+"/api/auth/register",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:"byok-iso@example.test",password:"uzun-sifre-12345"})});
  const {token}=await regRes.json();
  const keyRes=await fetch("http://127.0.0.1:"+port+"/api/keys/gemini",{method:"PUT",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({key:"AIzaSyUserByokKey123456789"})});
  assert.equal(keyRes.status,200);
  const byokBeforeOa=openaiSrv.seen.filter(x=>x.body).length;
  const byokBeforeOr=orSrv.seen.filter(x=>x.body).length;
  const byokRes=await fetch("http://127.0.0.1:"+port+"/api/ai/plan",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({prompt:"BYOK test",provider:"gemini",model:"gemini-2.5-flash"})});
  assert.ok(byokRes.status>=400,"BYOK hatası platform yedeklerine düşmemeli");
  assert.equal(openaiSrv.seen.filter(x=>x.body).length,byokBeforeOa);
  assert.equal(orSrv.seen.filter(x=>x.body).length,byokBeforeOr);
});
test("Studio tests GPT-5.4 and reports the selected model and timings through the cloud job", async (t) => {
  const primary = await fake(() => [200, { data: [{ id: "claude-sonnet-5-5" }] }]);
  const backup = await fake((url, body) => {
    if (url.endsWith("/models")) return [200, { data: [
      { id: "gpt-5.4-mini" }, { id: "gpt-5.4" },
      { id: "openai/gpt-5:batch" }, { id: "openai/gpt-image-1" }, { id: "google/gemini" },
    ] }];
    if (body.model === "gpt-5.4-mini") return [402, { error: { message: "insufficient credits" } }];
    const content = body.stream ? "<!doctype html><html><head><title>Takvim</title></head><body><main>Takvim</main></body></html>" : "OK";
    return [200, { model: "gpt-5.4-snapshot", choices: [{ message: { content } }], usage: { prompt_tokens: 5, completion_tokens: 3, total_tokens: 8 } }];
  });
  t.after(() => { primary.close(); backup.close(); });
  const { port } = await start(t, { AI_BASE: backup.base, AI_KEY: "platform-key", AI_MODELS: "",
    AI_MODEL: "claude-sonnet-5-5", OPENROUTER_API_KEY: "router-key", AI_FALLBACKS: "openrouter", TEST_PROVIDER_BASE: backup.base });
  const base = "http://127.0.0.1:" + port;
  let token;
  const request = (path, body) => fetch(base + path, {
    method: body ? "POST" : "GET", headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body),
  });
  const catalog = await (await request("/api/ai/models")).json();
  assert.equal(catalog.default, "antigravity/neon-orchestrator");
  assert.deepEqual(catalog.platform, []);
  const model = "gpt-5.4";
  const check = (id) => request("/api/ai/models/test", { provider: "gitmapp", model: id });
  assert.equal((await check(model)).status, 401);
  ({ token } = await (await request("/api/auth/register", { email: "gpt@example.test", password: "sifre-12345" })).json());
  const usage = async () => (await (await request("/api/me/usage")).json()).credits;
  const before = await usage();
  assert.equal((await check("openai/unknown")).status, 404);
  assert.deepEqual(await (await check(model)).json(), { ok: true, message: "Yanıt verdi", model, provider: "OpenAI", reportedModel: "gpt-5.4-snapshot" });
  const failed = await (await check("gpt-5.4-mini")).json();
  assert.equal(failed.ok, false);
  assert.match(failed.message, /OpenAI kullanım limiti/);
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
  assert.equal(done.execution.reportedModel, "gpt-5.4-snapshot");
  assert.equal(events[1].data.quotedCredits, done.spent);
  assert.ok(events.some(event => event.t === "execution" && event.data.reportedModel === "gpt-5.4-snapshot"));
  assert.ok(events.some(event => event.t === "execution" && event.data.usage?.total_tokens === 8));
  assert.deepEqual(done.execution.actual, { model, provider: "OpenAI" });
  assert.deepEqual(done.execution.attempts, [{ model, provider: "OpenAI", status: 200 }]);
  assert.deepEqual(done.execution.usage, { prompt_tokens: 5, completion_tokens: 3, total_tokens: 8 });
  assert.ok(done.execution.firstOutputMs <= done.execution.modelMs && done.execution.modelMs <= done.execution.totalMs);
  const replay = await frames(await request(`/api/ai/jobs/${events[0].id}/stream`));
  assert.deepEqual(replay.at(-1).execution, done.execution);
  const calls = backup.seen.filter(call => call.body);
  assert.deepEqual(calls.map(call => call.body.model), [model, "gpt-5.4-mini", model, model]);
  assert.deepEqual(calls[0].body.reasoning_effort, "low");
  assert.ok(calls.every(call => call.auth === "Bearer platform-key"));
  assert.ok(primary.seen.every(call => !call.body));
});


test("doğal ses: Gemini anahtarı varsa /api/ai/tts mp3 döner ve Türkçe talimat gönderir; yoksa 503 ve health.tts=false", async (t) => {
  const pcm = Buffer.alloc(4800, 1).toString("base64");
  const prov = await fake((url) => url.includes(":generateContent")
    ? [200, { candidates: [{ content: { parts: [{ inlineData: { mimeType: "audio/L16;codec=pcm;rate=24000", data: pcm } }] } }] }]
    : [404, {}]);
  t.after(() => prov.close());
  const key = "AIza" + "T".repeat(35);
  const api = await start(t, { AI_BASE: prov.base, AI_KEY: "k", OPENAI_API_KEY: "", GEMINI_API_KEY: key, GOOGLE_API_KEY: "", TEST_GEMINI_BASE: prov.base, GEMINI_TTS_MODEL: "" });
  const h = await (await fetch("http://127.0.0.1:" + api.port + "/api/health")).json(); assert.equal(h.tts, true); assert.equal(h.ttsProvider, "gemini");
  const r = await fetch("http://127.0.0.1:" + api.port + "/api/ai/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: "Merhaba, fikrini dinliyorum.", voice: "kotu-ses" }) });
  assert.equal(r.status, 200); assert.equal(r.headers.get("content-type"), "audio/mpeg"); assert.equal(r.headers.get("x-tts-provider"), "gemini");
  const call = prov.seen.find(item => item.url.includes(":generateContent"));
  assert.equal(call.url, "/v1beta/models/gemini-3.1-flash-tts-preview:generateContent");
  assert.deepEqual(call.body.generationConfig.responseModalities, ["AUDIO"]);
  assert.equal(call.body.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, "Kore");
  assert.match(call.body.contents[0].parts[0].text, /Türkçe/);
  assert.match(call.body.contents[0].parts[0].text, /Merhaba, fikrini dinliyorum\.$/);
  const api2 = await start(t, { AI_BASE: prov.base, AI_KEY: "k", OPENAI_API_KEY: "sk-test", GEMINI_API_KEY: "", GOOGLE_API_KEY: "", TTS_API_KEY: "" });
  assert.equal((await (await fetch("http://127.0.0.1:" + api2.port + "/api/health")).json()).tts, false);
  assert.equal((await fetch("http://127.0.0.1:" + api2.port + "/api/ai/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: "x" }) })).status, 503);
});

test("Eski ses adresi varken platform anahtarı o adrese gönderilmez", async t => {
  const old = await fake(() => [200,{}]);
  t.after(() => old.close());
  const api = await start(t, { OPENAI_API_KEY:"example-only", TTS_BASE:old.base, TTS_API_KEY:"" });
  const response = await fetch("http://127.0.0.1:" + api.port + "/api/ai/tts", {
    method:"POST", headers:{"Content-Type":"application/json"},body:JSON.stringify({text:"Merhaba"})
  });
  assert.equal(response.status,503);
  assert.equal(old.seen.length,0);
});
