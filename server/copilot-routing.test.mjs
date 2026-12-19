import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const server = fileURLToPath(new URL("server.mjs", import.meta.url));
const FULL = "gpt-5.4", MINI = "gpt-5.4-mini";
const question = { messages: [{ role: "user", content: "Gitmapp nedir?" }] };

async function provider(t, { native = false, models = [FULL, MINI], modelsStatus = 200, unavailableModel, expectedAuth, reply = "Gitmapp ile uygulama geliştirebilirsin.", rejectImagesFor = [] } = {}) {
  const seen = [];
  const http = createServer(async (req, res) => {
    const json = (status, body) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(body)); };
    if (expectedAuth && req.headers.authorization !== expectedAuth) return json(401, { error: { message: "Invalid API key" } });
    if (new URL(req.url, "http://test").pathname.endsWith("/models")) return json(modelsStatus, { data: models.map(id => ({ id })) });
    let raw = ""; for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw); seen.push({ body, auth: req.headers.authorization, key: req.headers["x-api-key"] });
    if (body.model === unavailableModel) return json(503, { error: { message: "Model temporarily unavailable" } });
    const output = typeof reply === "function" ? reply(body) : reply;
    if (rejectImagesFor.includes(body.model) && body.messages.some(m => Array.isArray(m.content) && m.content.some(p => p.type === "image_url"))) return json(400, { error: { message: "This model does not support image input" } });
    if (native) return json(200, { model: body.model, content: [{ type: "text", text: output }], stop_reason: "end_turn", usage: { input_tokens: 5, output_tokens: 5 } });
    if (body.stream) {
      res.writeHead(200, { "Content-Type": "text/event-stream" });
      for (const ch of output) res.write("data: " + JSON.stringify({ choices: [{ delta: { content: ch } }] }) + "\n\n");
      res.end("data: " + JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }] }) + "\n\ndata: [DONE]\n\n");
    } else json(200, { choices: [{ message: { content: output }, finish_reason: "stop" }], usage: { total_tokens: 10 } });
  });
  http.listen(0, "127.0.0.1"); await once(http, "listening"); t.after(() => http.close());
  return { base: "http://127.0.0.1:" + http.address().port + "/v1", seen };
}

async function start(t, env) {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-copilot-routing-"));
  const child = spawn(process.execPath, [server], { env: { ...process.env, PORT: "0", DB_PATH: join(dir, "db"), SECRET: randomBytes(32).toString("hex"),
    GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", AI_PROFILE_AUTO: "0", AI_KEY: "local-platform-key", AI_MODEL: FULL, AI_MODELS: "", COPILOT_MODEL: "", HELPER_MODEL: "", VISION_MODEL: "",
    OPENROUTER_API_KEY: "", ANTHROPIC_API_KEY: "", OPENAI_API_KEY: "", GEMINI_API_KEY: "", DEEPSEEK_API_KEY: "", HOSTINGER_AI_KEY: "", AI_FALLBACKS: "", SIGNUP_CREDITS: "0", ...env }, stdio: ["ignore", "pipe", "pipe"] });
  let errors = ""; child.stderr.on("data", b => { errors += b; });
  t.after(async () => { if (child.exitCode === null && child.signalCode === null) { const stopped = once(child, "exit"); child.kill(); await stopped; } rmSync(dir, { recursive: true, force: true }); });
  const ready = await Promise.race([once(child.stdout, "data").then(([b]) => String(b)), once(child, "exit").then(() => { throw new Error("API başlamadı: " + errors); })]);
  const base = "http://127.0.0.1:" + ready.match(/API :(\d+)/)[1];
  const req = async (method, path, body, token, raw = false) => {
    const response = await fetch(base + "/api/" + path, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }, body: body == null ? undefined : JSON.stringify(body) });
    return raw ? response : { status: response.status, ...(await response.json()) };
  };
  return { req };
}

test("Hesapta tanımlı olmayan GPT ve sahte model adları sohbet sağlayıcısına iletilmez",async t=>{
 const ai=await provider(t,{models:[FULL,"openai/gpt-5.4","claude-sonnet-5","gpt-image-1","gpt-realtime","gpt-5.4-preview","gemini-4"]});
 const {req}=await start(t,{AI_BASE:ai.base});
 const catalog=await req("GET","ai/models");
 assert.equal(catalog.default,"antigravity/neon-orchestrator");
 assert.deepEqual(catalog.platform,[]);
 for (const model of ["gpt-5.4-mini","openai/gpt-5.4","claude-sonnet-5","gpt-image-1","gemini-4"])
   assert.equal((await req("POST","ai/copilot",{...question,model,modelLocked:true})).status,404);
 assert.equal(ai.seen.length,0);
});
test("Katalog hatasında tahmini model ve yedek hesap kullanılmaz",async t=>{
 const ai=await provider(t,{modelsStatus:403});
 const backup=await provider(t);
 const {req}=await start(t,{AI_BASE:ai.base,AI_FALLBACKS:"openrouter",OPENROUTER_API_KEY:"key",TEST_PROVIDER_BASE:backup.base});
 assert.deepEqual((await req("GET","ai/models")).platform,[]);
 assert.equal((await req("POST","ai/copilot",question)).status,503);
 assert.equal(backup.seen.length+ai.seen.length,0);
});
test("Copilot forwards both legacy image strings and Studio image objects as actual image parts", async t => {
  const ai = await provider(t);
  const { req } = await start(t, { AI_BASE: ai.base });
  const image = "data:image/png;base64,aGVsbG8=";
  for (const images of [[image], [{ role: "content", data: image, n: 1 }], [image, { role: "content", data: image, n: 2 }]]) {
    const result = await req("POST", "ai/copilot", { ...question, mode: "sohbet", images });
    assert.equal(result.status, 200, result.error); assert.equal(result.model, MINI);
    const content = ai.seen.at(-1).body.messages.at(-1).content;
    assert.ok(Array.isArray(content), "görsel yalnızca metin olarak belirtilmez; çok kipli içerik gönderilir");
    assert.deepEqual(content.filter(p => p.type === "image_url"), images.map(() => ({ type: "image_url", image_url: { url: image } })));
  }
});

test("Görsel içeren eski istekler başka şirketlere gönderilmez",async t=>{
 const ai=await provider(t);
 const {req}=await start(t,{AI_BASE:ai.base});
 for(const p of ["anthropic","lmstudio","deepseek"]){
   const r=await req("POST","ai/copilot",{...question,provider:p,images:["data:image/png;base64,aGVsbG8="]});
   assert.equal(r.status,400);
 }
 for(const p of ["gemini","openrouter"]){
   const r=await req("POST","ai/copilot",{...question,provider:p,images:["data:image/png;base64,aGVsbG8="]});
   assert.equal(r.status,401);
 }
 assert.equal(ai.seen.length,0);
});
test("Copilot BYOK follows the selected provider, verifies access and needs no platform key", async t => {
  const ai = await provider(t, { models: ["gpt-5.4-mini"] });
  const { req } = await start(t, { AI_BASE: ai.base, AI_KEY: "", TEST_PROVIDER_BASE: ai.base });
  const body = { ...question, provider: "openai", model: "gpt-5.4-mini" };
  assert.equal((await req("POST", "ai/copilot", body)).status, 401);
  const member = await req("POST", "auth/register", { email: "u@example.test", password: "uzun-bir-sifre-1" });
  assert.equal((await req("POST", "ai/copilot", body, member.token)).status, 412);
  assert.equal((await req("PUT", "keys/openai", { key: "local-user-key-123456789" }, member.token)).status, 200);
  const result = await req("POST", "ai/copilot", body, member.token);
  assert.equal(result.status, 200, result.error); assert.equal(result.provider, "openai"); assert.equal(result.model, "gpt-5.4-mini");
  assert.equal(ai.seen.at(-1).auth, "Bearer local-user-key-123456789");
  assert.equal((await req("POST", "ai/copilot", { ...body, model: "unknown-model" }, member.token)).status, 404);
  assert.equal((await req("POST", "ai/copilot", { ...body, provider: "constructor" }, member.token)).status, 400);
});

test("Eski yerel hesap yerine Gitmapp kredisi otomatik harcanmaz",async t=>{
 const ai=await provider(t);
 const {req}=await start(t,{AI_BASE:ai.base});
 const {token}=await req("POST","auth/register",{email:"test@example.test",password:"uzun-bir-sifre-1"});
 const initial=(await req("GET","billing",null,token)).balance;
 assert.equal((await req("POST","ai/generate",{provider:"lmstudio",prompt:"Takvim sitesi oluştur"},token)).status,400);
 assert.equal((await req("GET","billing",null,token)).balance,initial);
 assert.equal(ai.seen.length,0);
});
test("sohbet mode keeps project context, removes action history and filters split action output from every SSE delta", async t => {
  const actions = '<eylem>[{"t":"yap"}]</eylem>';
  const rawReply = 'İlk cümle.\n' + actions + '\n```json\n[{"view":"ayarlar","t":"git"}]\n```\n```js\nconst n = 1;\n```\nSon cümle.';
  const ai = await provider(t, { reply: rawReply });
  const { req } = await start(t, { AI_BASE: ai.base });
  const body = { mode: "sohbet", caps: true, model: FULL, html: "<!doctype html><html><body><h1>Randevu</h1></body></html>",
    context: { studyo: { baslik: "Randevu", sonYanit: "Eski yanıt " + actions } },
    messages: [{ role: "user", content: "Önceki soru" }, { role: "assistant", content: "Önceki cevap " + actions }, { role: "user", content: "Ekranda ne var?" }] };
  const answer = await req("POST", "ai/copilot", body);
  assert.equal(answer.status, 200, answer.error); assert.equal(answer.capTools, undefined);
  assert.doesNotMatch(answer.reply, /eylem|"t"|ayarlar/); assert.match(answer.reply, /İlk cümle[\s\S]*const n = 1;[\s\S]*Son cümle/);
  const sent = JSON.stringify(ai.seen.at(-1).body.messages);
  assert.doesNotMatch(sent, /<eylem>|\\"t\\"|EYLEMLER:/); assert.match(sent, /Randevu/); assert.match(sent, /yalnızca sohbet bağlamı/); assert.match(sent, /SOHBET MODU/);
  const response = await req("POST", "ai/copilot", { ...body, stream: true }, undefined, true);
  const events = (await response.text()).split("\n").filter(line => line.startsWith("data: ")).map(line => JSON.parse(line.slice(6)));
  assert.equal(events.at(-1).t, "done", JSON.stringify(events.at(-1)));
  const deltas = events.filter(e => e.t === "delta").map(e => e.d).join("");
  assert.equal(deltas.trim(), answer.reply); assert.equal(events.at(-1).reply, answer.reply);
  assert.doesNotMatch(deltas, /eylem|"t"|ayarlar/);
  const normal = await req("POST", "ai/copilot", question);
  assert.equal(normal.reply, rawReply, "normal Asistan eylem davranışı korunur");
});

test("sohbet action-only replies become an explanation instead of an empty message", async t => {
  const ai = await provider(t, { reply: '[{"t":"yap"}]' });
  const { req } = await start(t, { AI_BASE: ai.base });
  const response = await req("POST", "ai/copilot", { ...question, mode: "sohbet", stream: true }, undefined, true);
  const events = (await response.text()).split("\n").filter(line => line.startsWith("data: ")).map(line => JSON.parse(line.slice(6)));
  assert.equal(events.at(-1).t, "done"); assert.match(events.at(-1).reply, /Geliştir/);
  assert.equal(events.filter(e => e.t === "delta").map(e => e.d).join(""), "");
});

test("sohbet preserves user JSON and ordinary t fields while removing known actions only from assistant history and output", async t => {
  const data = '```json\n{"t":"order","id":"123"}\n```';
  const action = '```json\n{"t":"yap"}\n```';
  const rawReply = "Veri örneği:\n" + data + "\n" + action;
  const ai = await provider(t, { reply: rawReply });
  const { req } = await start(t, { AI_BASE: ai.base });
  const userText = "Bu JSON ne anlama geliyor?\n" + data + "\nŞu eylem JSON'unu da açıkla:\n" + action;
  const messages = [{ role: "user", content: "Önceki soru" }, { role: "assistant", content: "Önceki veri:\n" + data + "\n" + action }, { role: "user", content: userText }];
  const result = await req("POST", "ai/copilot", { mode: "sohbet", messages });
  assert.equal(result.status, 200, result.error);
  const sent = ai.seen.at(-1).body.messages;
  assert.equal(sent.at(-1).content, userText, "kullanıcının JSON içeren sorusu değiştirilmeden veri olarak gönderilir");
  assert.ok(sent.find(m => m.role === "assistant").content.includes(data));
  assert.ok(!sent.find(m => m.role === "assistant").content.includes(action));
  assert.ok(result.reply.includes(data), "order t alanı Gitmapp eylemi değildir"); assert.ok(!result.reply.includes(action));
  const response = await req("POST", "ai/copilot", { mode: "sohbet", messages, stream: true }, undefined, true);
  const events = (await response.text()).split("\n").filter(line => line.startsWith("data: ")).map(line => JSON.parse(line.slice(6)));
  assert.equal(events.at(-1).t, "done"); assert.equal(events.at(-1).reply, result.reply);
  assert.equal(events.filter(e => e.t === "delta").map(e => e.d).join("").trim(), result.reply);
  const onlyJson = '{"t":"order","id":"123"}';
  const only = await req("POST", "ai/copilot", { mode: "sohbet", messages: [{ role: "user", content: onlyJson }] });
  assert.equal(only.status, 200, only.error); assert.equal(ai.seen.at(-1).body.messages.at(-1).content, onlyJson);
});

test("Kişisel OpenAI hesabından kopunca üretim durur ve Gitmapp bakiyesi korunur",async t=>{
 const ai=await provider(t);
 const {req}=await start(t,{AI_BASE:ai.base,TEST_PROVIDER_BASE:ai.base});
 const {token}=await req("POST","auth/register",{email:"private@example.test",password:"uzun-bir-sifre-1"});
 await req("PUT","keys/openai",{key:"local-user-key-123456789"},token);
 const body={provider:"openai",model:FULL,prompt:"Randevu ekranı planla"};
 const plan=await req("POST","ai/plan",body,token);
 assert.equal(plan.status,200,plan.error);
 assert.equal(plan.spent,0);
 assert.equal(ai.seen.at(-1).auth,"Bearer local-user-key-123456789");
 await req("DELETE","keys/openai",{},token);
 assert.equal((await req("POST","ai/plan",body,token)).status,412);
 assert.equal((await req("GET","billing",null,token)).balance,0);
});
test("copilot preserves long questions and recent replies within the conversation budget", async t => {
  const ai = await provider(t);
  const { req } = await start(t, { AI_BASE: ai.base });
  const messages = [
    { role: "user", content: "a".repeat(60000) },
    { role: "assistant", content: "İlk konu kapandı." },
    { role: "user", content: "Bütçem ne kadardı?" },
    { role: "assistant", content: "Önerdiğin bütçe 500 TL." },
    { role: "user", content: "b".repeat(5000) + " Bu bütçeyle kaç tane alabilirim?" }
  ];
  for (const mode of ["sohbet", undefined]) {
    const result = await req("POST", "ai/copilot", { mode, caps: false, messages });
    assert.equal(result.status, 200);
    const sent = ai.seen.at(-1).body.messages;
    assert.match(sent[1].content, /ChatGPT tarzı çalışma/);
    assert.deepEqual(sent.slice(2), messages.slice(2));
  }
  const tooLong = await req("POST", "ai/copilot", { messages: [{ role: "user", content: "a".repeat(64001) }] });
  assert.equal(tooLong.status, 400);
});


test("explicit model selection applies to planning and conversation and prevents silent fallback", async t => {
  const main = await provider(t, { models: ["alias/" + FULL, FULL, MINI], unavailableModel: FULL });
  const backup = await provider(t);
  const { req } = await start(t, { AI_BASE: main.base, AI_FALLBACKS: "openrouter", OPENROUTER_API_KEY: "fake-openrouter", TEST_PROVIDER_BASE: backup.base, HELPER_MODEL: MINI });

  const fixed = { provider: "gitmapp", model: FULL, modelLocked: true };
  const plan = await req("POST", "ai/plan", { ...fixed, prompt: "Randevu uygulamasının ana ekranını planla" });
  assert.equal(plan.status, 502);
  assert.deepEqual(main.seen.map(call => call.body.model), [FULL]);
  assert.equal(backup.seen.length, 0);

  const chat = await req("POST", "ai/copilot", { ...question, ...fixed });
  assert.equal(chat.status, 502);
  assert.deepEqual(main.seen.map(call => call.body.model), [FULL, FULL]);
  assert.equal(backup.seen.length, 0);

  const removed = await req("POST", "ai/copilot", { ...question, ...fixed, model: "removed-model" });
  assert.equal(removed.status, 404);
  assert.equal(main.seen.length, 2);

  const automatic = await req("POST", "ai/plan", { prompt: "Randevu uygulamasının ana ekranını planla" });
  assert.equal(automatic.status, 200, automatic.error);
  assert.equal(automatic.model, MINI);
});

test("GPT uses the selected personal account, exact model, high and vision parts; invalid effort stops before a model call", async t => {
  const ai = await provider(t, { models: ["gpt-5.5"] });
  const { req } = await start(t, { AI_BASE: ai.base, AI_KEY: "", TEST_PROVIDER_BASE: ai.base });
  const member = await req("POST", "auth/register", { email: "sol@example.test", password: "uzun-bir-sifre-1" });
  assert.equal((await req("PUT", "keys/openai", { key: "local-sol-personal-key" }, member.token)).status, 200);
  const body = { provider: "openai", model: "gpt-5.5", prompt: "Bir rezervasyon uygulaması planla", settings: { reasoningEffort: "high" }, images: [{ role: "ref", data: "data:image/png;base64,aGVsbG8=" }] };
  const result = await req("POST", "ai/plan", body, member.token);
  assert.equal(result.status, 200, result.error);
  const call = ai.seen.at(-1);
  assert.equal(call.auth, "Bearer local-sol-personal-key"); assert.equal(call.body.model, "gpt-5.5");
  assert.equal(call.body.reasoning_effort, "high"); assert.equal(call.body.max_tokens, undefined);
  assert.ok(call.body.max_completion_tokens > 0); assert.equal(call.body.temperature, undefined);
  assert.ok(call.body.messages.some(m => Array.isArray(m.content) && m.content.some(p => p.type === "image_url")));
  const chat = await req("POST", "ai/copilot", { ...question, ...body, mode: "sohbet" }, member.token);
  assert.equal(chat.status, 200, chat.error);
  assert.equal(ai.seen.at(-1).body.reasoning_effort, "high");
  const before = ai.seen.length;
  const invalid = await req("POST", "ai/plan", { ...body, settings: { reasoningEffort: "ultra" } }, member.token);
  assert.equal(invalid.status, 400); assert.equal(ai.seen.length, before);
});

test("explicit GPT is not silently mapped or sent to a different fallback model", async t => {
  const ai = await provider(t, { models: ["gpt-5.5"], unavailableModel: "gpt-5.5" });
  const backup = await provider(t);
  const { req } = await start(t, { AI_BASE: ai.base, AI_MODEL: "gpt-5.5", AI_FALLBACKS: "openrouter", OPENROUTER_API_KEY: "local-backup-key", TEST_PROVIDER_BASE: backup.base });
  const result = await req("POST", "ai/plan", { provider: "gitmapp", model: "gpt-5.5", prompt: "Bir takvim planla" });
  assert.ok(result.status >= 400); assert.equal(backup.seen.length, 0);
  assert.ok(ai.seen.every(call => call.body.model === "gpt-5.5"));
});

test("Son kredi için yarışan iki plan bakiyeyi eksiye düşürmez", async t => {
  const ai = await provider(t);
  const {req} = await start(t, {AI_BASE:ai.base, SIGNUP_CREDITS:"1"});
  const {token} = await req("POST","auth/register",{email:"credit@example.test",password:"test-parolasi-123"});
  const plan = () => req("POST","ai/plan",{prompt:"Takvim uygulamasını planla"},token);
  const results = await Promise.all([plan(),plan()]);
  assert.deepEqual(results.map(r=>r.status).sort(), [200,402]);
  const bill = await req("GET","billing",null,token);
  assert.equal(bill.balance,0);
  assert.equal(bill.log.length,2); // Kayıt ve tek işlem
});
