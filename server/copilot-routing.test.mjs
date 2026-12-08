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
const SONNET = "claude-sonnet-5-5", HAIKU = "claude-haiku-5-5";
const question = { messages: [{ role: "user", content: "Gitmapp nedir?" }] };

async function provider(t, { native = false, models = [SONNET, HAIKU], modelsStatus = 200, unavailableModel, expectedAuth, reply = "Gitmapp ile uygulama geliştirebilirsin.", rejectImagesFor = [] } = {}) {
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
    GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", AI_PROFILE_AUTO: "0", AI_KEY: "local-platform-key", AI_MODEL: SONNET, AI_MODELS: "", COPILOT_MODEL: "", HELPER_MODEL: "", VISION_MODEL: "",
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

test("Copilot rejects stale Qwen configuration on native Anthropic and honors the Studio model without charging credits", async t => {
  const ai = await provider(t, { native: true });
  const { req } = await start(t, { AI_BASE: ai.base, ANTHROPIC_BASE: ai.base, COPILOT_MODEL: "qwen2.5-coder:3b", HELPER_MODEL: "qwen2.5-coder:3b", VISION_MODEL: "qwen2.5-coder:3b" });
  const auto = await req("POST", "ai/copilot", question);
  assert.equal(auto.status, 200, auto.error); assert.equal(auto.model, HAIKU);
  const selected = await req("POST", "ai/copilot", { ...question, provider: "gitmapp", model: "anthropic/claude-sonnet-5.5" });
  assert.equal(selected.status, 200, selected.error); assert.equal(selected.model, SONNET); assert.equal(selected.provider, "gitmapp");
  const img = await req("POST", "ai/copilot", { ...question, images: ["data:image/png;base64,aGVsbG8="] });
  assert.equal(img.status, 200, img.error); assert.equal(img.model, SONNET);
  const stale = await req("POST", "ai/copilot", { ...question, model: "qwen2.5-coder:3b" });
  assert.equal(stale.status, 200, stale.error); assert.deepEqual(stale.swapped, { from: "qwen2.5-coder:3b", to: SONNET });
  assert.ok(ai.seen.every(call => /^claude-/.test(call.body.model)), "Qwen hiçbir Anthropic isteğine ulaşmaz");
  const member = await req("POST", "auth/register", { email: "u@example.test", password: "uzun-bir-sifre-1" });
  const before = await req("GET", "me/usage", null, member.token);
  const free = await req("POST", "ai/copilot", { ...question, model: SONNET }, member.token);
  assert.equal(free.status, 200, free.error);
  const after = await req("GET", "me/usage", null, member.token);
  assert.equal(before.status, 200, before.error); assert.equal(after.status, 200, after.error);
  assert.equal(before.credits, 0); assert.equal(after.credits, 0); assert.deepEqual(after.log, before.log);
});

test("Copilot reports incompatible configured catalogs before contacting a native model", async t => {
  const ai = await provider(t, { native: true, models: [], modelsStatus: 404 });
  const { req } = await start(t, { AI_BASE: ai.base, ANTHROPIC_BASE: ai.base, AI_MODEL: "qwen2.5-coder:3b", AI_MODELS: "qwen2.5-coder:3b", COPILOT_MODEL: "qwen2.5-coder:3b" });
  const result = await req("POST", "ai/copilot", question);
  assert.equal(result.status, 503); assert.match(result.error, /asistan ve yardımcı model/); assert.equal(ai.seen.length, 0);
});

test("an incompatible primary catalog still uses an available configured fallback", async t => {
  const primary = await provider(t, { native: true, models: [], modelsStatus: 404 });
  const backup = await provider(t);
  const { req } = await start(t, { AI_BASE: primary.base, ANTHROPIC_BASE: primary.base, AI_MODEL: "qwen2.5-coder:3b", AI_MODELS: "qwen2.5-coder:3b", COPILOT_MODEL: "qwen2.5-coder:3b",
    AI_FALLBACKS: "openrouter", OPENROUTER_API_KEY: "local-backup-key", TEST_PROVIDER_BASE: backup.base });
  const result = await req("POST", "ai/copilot", question);
  assert.equal(result.status, 200, result.error); assert.equal(result.provider, "openrouter"); assert.equal(result.model, HAIKU);
  assert.equal(primary.seen.length, 0); assert.equal(backup.seen.length, 1); assert.equal(backup.seen[0].auth, "Bearer local-backup-key");
});

test("Copilot forwards both legacy image strings and Studio image objects as actual image parts", async t => {
  const ai = await provider(t);
  const { req } = await start(t, { AI_BASE: ai.base });
  const image = "data:image/png;base64,aGVsbG8=";
  for (const images of [[image], [{ role: "content", data: image, n: 1 }], [image, { role: "content", data: image, n: 2 }]]) {
    const result = await req("POST", "ai/copilot", { ...question, mode: "sohbet", images });
    assert.equal(result.status, 200, result.error); assert.equal(result.model, SONNET);
    const content = ai.seen.at(-1).body.messages.at(-1).content;
    assert.ok(Array.isArray(content), "görsel yalnızca metin olarak belirtilmez; çok kipli içerik gönderilir");
    assert.deepEqual(content.filter(p => p.type === "image_url"), images.map(() => ({ type: "image_url", image_url: { url: image } })));
  }
});

test("an image request with an empty primary catalog chooses a vision-capable fallback instead of cheap text-only models", async t => {
  const primary = await provider(t, { native: true, models: [], modelsStatus: 404 });
  const backup = await provider(t, { models: ["deepseek-chat", SONNET], rejectImagesFor: ["deepseek-chat"] });
  const { req } = await start(t, { AI_BASE: primary.base, ANTHROPIC_BASE: primary.base, AI_MODEL: "qwen2.5-coder:3b", AI_MODELS: "qwen2.5-coder:3b",
    AI_FALLBACKS: "openrouter", OPENROUTER_API_KEY: "local-backup-key", TEST_PROVIDER_BASE: backup.base });
  for (const model of [undefined, "deepseek-chat"]) {
    const result = await req("POST", "ai/copilot", { ...question, model, images: [{ role: "content", data: "data:image/png;base64,aGVsbG8=", n: 1 }] });
    assert.equal(result.status, 200, result.error); assert.equal(result.provider, "openrouter"); assert.equal(result.model, SONNET);
    const sent = backup.seen.at(-1).body;
    assert.equal(sent.model, SONNET); assert.equal(sent.messages.at(-1).content.filter(p => p.type === "image_url").length, 1);
  }
  assert.equal(primary.seen.length, 0); assert.equal(backup.seen.length, 2);
  assert.ok(backup.seen.every(call => call.body.model === SONNET), "DeepSeek'e reddedilecek bir görsel isteği gönderilmez");
});

test("Copilot BYOK follows the selected provider, verifies access and needs no platform key", async t => {
  const ai = await provider(t, { models: ["gpt-5-mini"] });
  const { req } = await start(t, { AI_BASE: ai.base, AI_KEY: "", TEST_PROVIDER_BASE: ai.base });
  const body = { ...question, provider: "openai", model: "gpt-5-mini" };
  assert.equal((await req("POST", "ai/copilot", body)).status, 401);
  const member = await req("POST", "auth/register", { email: "u@example.test", password: "uzun-bir-sifre-1" });
  assert.equal((await req("POST", "ai/copilot", body, member.token)).status, 412);
  assert.equal((await req("PUT", "keys/openai", { key: "local-user-key-123456789" }, member.token)).status, 200);
  const result = await req("POST", "ai/copilot", body, member.token);
  assert.equal(result.status, 200, result.error); assert.equal(result.provider, "openai"); assert.equal(result.model, "gpt-5-mini");
  assert.equal(ai.seen.at(-1).auth, "Bearer local-user-key-123456789");
  assert.equal((await req("POST", "ai/copilot", { ...body, model: "unknown-model" }, member.token)).status, 404);
  assert.equal((await req("POST", "ai/copilot", { ...body, provider: "constructor" }, member.token)).status, 400);
});

test("LM Studio Cloud connects a personal key and routes the selected catalog model to chat and Studio", async t => {
  const model = "zai/glm-5.3-flash";
  const key = "lms-sk-local-test-123456789";
  const html = "<!doctype html><html><head><title>Pilot</title></head><body><h1>Randevu</h1></body></html>";
  const ai = await provider(t, { models: [model], expectedAuth: "Bearer " + key, reply: body => body.max_tokens > 1400 ? html : "Hazır" });
  const { req } = await start(t, { AI_KEY: "", TEST_PROVIDER_BASE: ai.base });
  const member = await req("POST", "auth/register", { email: "pilot@example.test", password: "uzun-bir-sifre-1" });
  const body = { provider: "lmstudio", model };
  assert.equal((await req("PUT", "keys/lmstudio", { key })).status, 401);
  assert.equal((await req("PUT", "keys/lmstudio", { key: "sk-wrong-format-123456789" }, member.token)).status, 400);
  assert.equal((await req("PUT", "keys/lmstudio", { key: "lms-sk-invalid-key-12345" }, member.token)).status, 400);
  assert.equal((await req("POST", "ai/copilot", { ...question, ...body }, member.token)).status, 412);
  assert.deepEqual(await req("PUT", "keys/lmstudio", { key }, member.token), { status: 200, ok: true, models: 1 });
  const catalog = await req("GET", "ai/models", null, member.token);
  const card = catalog.byok.find(item => item.provider === "lmstudio");
  assert.equal(card.label, "LM Studio Cloud");
  assert.equal(card.connected, true);
  assert.equal(card.last4, key.slice(-4));
  assert.ok(!JSON.stringify(catalog).includes(key));
  assert.deepEqual((await req("GET", "keys/lmstudio/models", null, member.token)).models.map(item => item.id), [model]);
  assert.equal((await req("POST", "ai/models/test", body, member.token)).ok, true);

  const stream = await req("POST", "ai/copilot", { ...question, ...body, mode: "sohbet", stream: true }, member.token, true);
  assert.equal(stream.status, 200);
  const events = (await stream.text()).split("\n").filter(line => line.startsWith("data: ")).map(line => JSON.parse(line.slice(6)));
  assert.equal(events.at(-1).reply, "Hazır");
  assert.equal(events.at(-1).provider, "lmstudio");
  assert.equal(events.at(-1).execution.actual.provider, "LM Studio Cloud");

  const generated = await req("POST", "ai/generate", { ...body, prompt: "Basit bir randevu ekranı üret" }, member.token);
  assert.equal(generated.status, 200, generated.error);
  assert.match(generated.html, /<h1>Randevu<\/h1>/);
  assert.equal(generated.model, model);
  assert.equal(generated.spent, 0);
  assert.equal((await req("POST", "ai/generate", { ...body, model: "başka-bir-model", prompt: "Deneme" }, member.token)).status, 404);
  assert.equal(ai.seen.length, 3);
  assert.ok(ai.seen.every(call => call.auth === "Bearer " + key && call.body.model === model));
  assert.equal((await req("DELETE", "keys/lmstudio", null, member.token)).status, 200);
  assert.equal((await req("POST", "ai/copilot", { ...question, ...body }, member.token)).status, 412);
});

test("sohbet mode keeps project context, removes action history and filters split action output from every SSE delta", async t => {
  const actions = '<eylem>[{"t":"yap"}]</eylem>';
  const rawReply = 'İlk cümle.\n' + actions + '\n```json\n[{"view":"ayarlar","t":"git"}]\n```\n```js\nconst n = 1;\n```\nSon cümle.';
  const ai = await provider(t, { reply: rawReply });
  const { req } = await start(t, { AI_BASE: ai.base });
  const body = { mode: "sohbet", caps: true, model: SONNET, html: "<!doctype html><html><body><h1>Randevu</h1></body></html>",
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

test("Claude Studio work spends only the member's Anthropic balance and stops on unlink or quota", async t => {
  const primary = await provider(t);
  let limited = false;
  const calls = [];
  const http = createServer(async (request, res) => {
    res.setHeader("Content-Type", "application/json");
    if (new URL(request.url,"http://test").pathname.endsWith("/models")) return res.end(JSON.stringify({data:[{id:SONNET}]}));
    let raw=""; for await (const part of request) raw+=part;
    calls.push({key:request.headers["x-api-key"],model:JSON.parse(raw).model});
    if(limited){res.statusCode=429;return res.end(JSON.stringify({error:{message:"quota"}}));}
    res.end(JSON.stringify({model:SONNET,content:[{type:"text",text:"1. Ekranı hazırla"}],usage:{input_tokens:7,output_tokens:4}}));
  });
  http.listen(0,"127.0.0.1");await once(http,"listening");t.after(()=>http.close());
  const {req}=await start(t,{AI_BASE:primary.base,ANTHROPIC_BASE:"http://127.0.0.1:"+http.address().port+"/v1",SIGNUP_CREDITS:"10"});
  const {token}=await req("POST","auth/register",{email:"claude@example.test",password:"test-account-password"});
  const body={provider:"anthropic",model:SONNET,prompt:"Bir uygulama planla"};
  const key="local-member-key-for-routing";
  assert.equal((await req("PUT","keys/anthropic",{key},token)).status,200);
  const ok=await req("POST","ai/plan",body,token);
  assert.equal(ok.status,200,ok.error); assert.equal(ok.spent,0);
  assert.equal((await req("GET","me/usage",null,token)).credits,10);
  limited=true;
  assert.equal((await req("POST","ai/plan",body,token)).status,429);
  await req("DELETE","keys/anthropic",null,token);
  assert.equal((await req("POST","ai/plan",body,token)).status,412);
  assert.equal((await req("PUT","keys/chatgpt",{key},token)).status,400);
  assert.equal((await req("POST","ai/plan",{...body,provider:"choose"},token)).status,400);
  assert.deepEqual(calls,[{model:SONNET,key},{model:SONNET,key}]);
  assert.equal(primary.seen.length,0);
  assert.equal((await req("GET","me/usage",null,token)).credits,10);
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
  const main = await provider(t, { models: ["alias/" + SONNET, SONNET, HAIKU], unavailableModel: SONNET });
  const backup = await provider(t);
  const { req } = await start(t, { AI_BASE: main.base, AI_FALLBACKS: "openrouter", OPENROUTER_API_KEY: "fake-openrouter", TEST_PROVIDER_BASE: backup.base, HELPER_MODEL: HAIKU });

  const fixed = { provider: "gitmapp", model: SONNET, modelLocked: true };
  const plan = await req("POST", "ai/plan", { ...fixed, prompt: "Randevu uygulamasının ana ekranını planla" });
  assert.equal(plan.status, 502);
  assert.deepEqual(main.seen.map(call => call.body.model), [SONNET]);
  assert.equal(backup.seen.length, 0);

  const chat = await req("POST", "ai/copilot", { ...question, ...fixed });
  assert.equal(chat.status, 502);
  assert.deepEqual(main.seen.map(call => call.body.model), [SONNET, SONNET]);
  assert.equal(backup.seen.length, 0);

  const removed = await req("POST", "ai/copilot", { ...question, ...fixed, model: "removed-model" });
  assert.equal(removed.status, 404);
  assert.equal(main.seen.length, 2);

  const automatic = await req("POST", "ai/plan", { prompt: "Randevu uygulamasının ana ekranını planla" });
  assert.equal(automatic.status, 200, automatic.error);
  assert.equal(automatic.model, HAIKU);
});

test("Sol uses the selected personal account, exact model, xhigh and vision parts; invalid effort stops before a model call", async t => {
  const ai = await provider(t, { models: ["gpt-6.2-sol"] });
  const { req } = await start(t, { AI_BASE: ai.base, AI_KEY: "", TEST_PROVIDER_BASE: ai.base });
  const member = await req("POST", "auth/register", { email: "sol@example.test", password: "uzun-bir-sifre-1" });
  assert.equal((await req("PUT", "keys/openai", { key: "local-sol-personal-key" }, member.token)).status, 200);
  const body = { provider: "openai", model: "gpt-6.2-sol", prompt: "Bir rezervasyon uygulaması planla", settings: { reasoningEffort: "xhigh" }, images: [{ role: "ref", data: "data:image/png;base64,aGVsbG8=" }] };
  const result = await req("POST", "ai/plan", body, member.token);
  assert.equal(result.status, 200, result.error);
  const call = ai.seen.at(-1);
  assert.equal(call.auth, "Bearer local-sol-personal-key"); assert.equal(call.body.model, "gpt-6.2-sol");
  assert.equal(call.body.reasoning_effort, "xhigh"); assert.equal(call.body.max_tokens, undefined);
  assert.ok(call.body.max_completion_tokens > 0); assert.equal(call.body.temperature, undefined);
  assert.ok(call.body.messages.some(m => Array.isArray(m.content) && m.content.some(p => p.type === "image_url")));
  const chat = await req("POST", "ai/copilot", { ...question, ...body, mode: "sohbet" }, member.token);
  assert.equal(chat.status, 200, chat.error);
  assert.equal(ai.seen.at(-1).body.reasoning_effort, "xhigh");
  const before = ai.seen.length;
  const invalid = await req("POST", "ai/plan", { ...body, settings: { reasoningEffort: "ultra" } }, member.token);
  assert.equal(invalid.status, 400); assert.equal(ai.seen.length, before);
});

test("explicit Sol is not silently mapped or sent to a different fallback model", async t => {
  const ai = await provider(t, { models: ["gpt-6.2-sol"], unavailableModel: "gpt-6.2-sol" });
  const backup = await provider(t);
  const { req } = await start(t, { AI_BASE: ai.base, AI_MODEL: "gpt-6.2-sol", AI_FALLBACKS: "openrouter", OPENROUTER_API_KEY: "local-backup-key", TEST_PROVIDER_BASE: backup.base });
  const result = await req("POST", "ai/plan", { provider: "gitmapp", model: "gpt-6.2-sol", prompt: "Bir takvim planla" });
  assert.ok(result.status >= 400); assert.equal(backup.seen.length, 0);
  assert.ok(ai.seen.every(call => call.body.model === "gpt-6.2-sol"));
});

test("reasoning models stream live Antigravity reasoning events before answer deltas and include reasoning in done", async t => {
  const seen = [];
  const http = createServer(async (req, res) => {
    if (new URL(req.url, "http://test").pathname.endsWith("/models")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ data: [{ id: "google/gemini-2.5-pro" }] }));
    }
    let raw = ""; for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw); seen.push(body);
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    res.write("data: " + JSON.stringify({ choices: [{ delta: { reasoning_content: "İlk olarak dosya yapısını " } }] }) + "\n\n");
    res.write("data: " + JSON.stringify({ choices: [{ delta: { reasoning_details: [{ type: "reasoning.text", text: "ve bileşenleri inceliyorum." }] } }] }) + "\n\n");
    res.write("data: " + JSON.stringify({ choices: [{ delta: { content: "Temiz yanıt hazır." } }] }) + "\n\n");
    res.end("data: " + JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }] }) + "\n\ndata: [DONE]\n\n");
  });
  http.listen(0, "127.0.0.1"); await once(http, "listening"); t.after(() => http.close());
  const base = "http://127.0.0.1:" + http.address().port + "/v1";
  const { req } = await start(t, { AI_BASE: base, AI_MODEL: "google/gemini-2.5-pro", COPILOT_MODEL: "google/gemini-2.5-pro" });
  const member = await req("POST", "auth/register", { email: "reason@example.test", password: "uzun-bir-sifre-1" });
  const response = await req("POST", "ai/copilot", { ...question, mode: "sohbet", model: "google/gemini-2.5-pro", settings: { reasoningEffort: "high" }, stream: true }, member.token, true);
  assert.equal(response.status, 200);
  const events = (await response.text()).split("\n").filter(line => line.startsWith("data: ")).map(line => JSON.parse(line.slice(6)));
  const reasoningEvents = events.filter(e => e.t === "reasoning").map(e => e.d).join("");
  const deltaText = events.filter(e => e.t === "delta").map(e => e.d).join("");
  const done = events.find(e => e.t === "done");
  assert.equal(reasoningEvents, "İlk olarak dosya yapısını ve bileşenleri inceliyorum.");
  assert.equal(deltaText, "Temiz yanıt hazır.");
  assert.ok(done, "done eventi gelmeli");
  assert.equal(done.reply, "Temiz yanıt hazır.");
  assert.equal(done.reasoning, "İlk olarak dosya yapısını ve bileşenleri inceliyorum.");
  assert.ok(seen.length >= 1);
});
