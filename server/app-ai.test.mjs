// v6.1 — Gitmapp Yapay Zekâ: yayındaki uygulamada ve önizlemede sohbet / özet / akıllı arama, sahibin kredisi ve sınırlar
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
import { validate, shape, gmaiLib } from "./app-ai.mjs";
import { connRules } from "./prompts.mjs";

const server = fileURLToPath(new URL("server.mjs", import.meta.url));

test("doğrulama, yanıt biçimi, istemci kitaplığı ve üretim kuralı", () => {
  assert.match(validate("chat", { messages: [{ role: "assistant", content: "x" }] }).error, /kullanıcı/);
  const c = validate("chat", { messages: [{ role: "user", content: "Merhaba" }], system: "Kafe asistanısın" });
  assert.equal(c.messages[0].role, "system"); assert.match(c.messages[0].content, /Kafe asistanısın/);
  assert.match(validate("summarize", { text: "kısa" }).error, /kısa/);
  assert.deepEqual(validate("search", { query: "x", items: [] }), { results: [] });
  const v = validate("search", { query: "kırmızı elbise", items: [{ i: 0, t: "Mavi kot" }, { i: 1, t: "Kırmızı yazlık elbise" }, { i: 2, t: "Siyah ceket" }] });
  assert.deepEqual(shape("search", '{"results":[1,9,1,0]}', v).results, [1, 0], "geçersiz ve tekrarlanan numaralar atılır");
  assert.deepEqual(shape("search", "anlaşılmaz", v).results, [1], "JSON bozuksa kelime eşleşmesi");
  assert.match(validate("bilinmeyen", {}).error, /Bilinmeyen/);
  const lib = gmaiLib("function(){}"); assert.doesNotThrow(() => new Function(lib)); assert.match(lib, /window\.GitmappAI=/);
  assert.match(connRules([{ id: "gmai", cfg: {} }], { kind: "app", prompt: "ürünlerde akıllı arama olsun" }), /GitmappAI\.search/);
  assert.equal(connRules([{ id: "gmai", cfg: {} }], { kind: "game", prompt: "uzay oyunu" }), "");
});

test("API: kapalıyken çalışmaz; açınca önizleme ve yayındaki uygulama kredisiyle çalışır; sınırlar uygulanır", async (t) => {
  const seen = [];
  const ai = http.createServer(async (req, res) => { let b = ""; for await (const c of req) b += c; const json = (o) => { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
    if (req.url.endsWith("/models")) return json({ data: [{ id: "gemini-2.5-flash" }, { id: "gemini-2.5-pro" }] });
    const j = JSON.parse(b); seen.push(j); const sys = String(j.messages[0].content);
    const content = /anlamsal arama/.test(sys) ? '{"results":[2,0]}' : /özetle/.test(sys) ? "Kısa özet." : "Merhaba, nasıl yardımcı olabilirim?";
    json({ choices: [{ message: { content }, finish_reason: "stop" }], usage: { total_tokens: 20 } }); });
  ai.listen(0, "127.0.0.1"); await once(ai, "listening"); t.after(() => ai.close());
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-gmai-"));
  const env = { ...process.env, PORT: "0", DB_PATH: join(dir, "db"), SECRET: randomBytes(32).toString("hex"), GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", APP_HOST: "app.test", SIGNUP_CREDITS: "10", TEST_GEMINI_BASE: "http://127.0.0.1:" + ai.address().port + "/v1", GEMINI_API_KEY: "AIzaSyTestFixture123456789", AI_MODEL: "gemini-2.5-pro" };
  const child = spawn(process.execPath, [server], { env, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => { if (child.exitCode === null) { const end = once(child, "exit"); child.kill(); await end; } rmSync(dir, { recursive: true, force: true }); });
  const port = (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1]; const base = "http://127.0.0.1:" + port;
  const call = async (method, p, body, tok) => { const r = await fetch(base + "/api/" + p, { method, headers: { "Content-Type": "application/json", ...(tok ? { Authorization: "Bearer " + tok } : {}) }, body: body == null ? undefined : JSON.stringify(body) }); return { status: r.status, ...(await r.json().catch(() => ({}))) }; };
  const app = (method, path, body, ip = "1.1.1.1") => new Promise((ok, bad) => { const data = body ? JSON.stringify(body) : null;
    const rq = http.request({ host: "127.0.0.1", port, path, method, headers: { Host: "app.test", "X-Real-IP": ip, ...(data ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(data) } : {}) } }, (r) => { let s = ""; r.on("data", (c) => s += c); r.on("end", () => { let j = null; try { j = JSON.parse(s); } catch { } ok({ status: r.statusCode, text: s, ...(j || {}) }); }); });
    rq.on("error", bad); if (data) rq.write(data); rq.end(); });
  const tok = (await call("POST", "auth/register", { email: "s" + randomBytes(3).toString("hex") + "@example.test", password: "uzun-bir-sifre-1" })).token;
  const credits = async () => (await call("GET", "auth/me", null, tok)).user.credits;
  const c0 = await credits();

  assert.equal((await call("GET", "gmai/settings")).status, 401);
  const s0 = await call("GET", "gmai/settings", null, tok); assert.equal(s0.on, false); assert.equal(s0.dailyCap, 30);
  assert.equal((await call("POST", "gmai/preview/chat", { messages: [{ role: "user", content: "selam" }] }, tok)).status, 403, "kapalıyken çalışmaz");
  assert.equal((await call("PUT", "gmai/settings", { on: true, dailyCap: 0, perIp: 5 }, tok)).status, 400);
  const on = await call("PUT", "gmai/settings", { on: true, dailyCap: 4, perIp: 3 }, tok); assert.equal(on.on, true);

  const p1 = await call("POST", "gmai/preview/chat", { messages: [{ role: "user", content: "selam" }], system: "Kafe asistanı" }, tok);
  assert.equal(p1.status, 200, p1.error); assert.match(p1.reply, /yardımcı/);
  assert.equal(seen.at(-1).model, "gemini-2.5-flash", "ucuz (hızlı) model kullanılır"); assert.match(seen.at(-1).messages[0].content, /Kafe asistanı/);
  assert.equal(await credits(), c0 - 1, "1 kredi düştü");

  // Yayındaki uygulama
  const a = await call("POST", "apps", { title: "Kafe", html: "<!doctype html><html><head><title>Kafe</title></head><body><h1>Kafe</h1></body></html>" }, tok);
  assert.equal((await call("POST", "apps/" + a.app.id + "/publish", { slug: "kafe-ai" }, tok)).status, 200);
  const page = await app("GET", "/kafe-ai"); assert.equal(page.status, 200); assert.match(page.text, /window\.GitmappAI=/); assert.match(page.text, /\/kafe-ai\/_ai\//);
  assert.equal((await app("GET", "/kafe-ai/_ai/chat")).status, 405);
  const sr = await app("POST", "/kafe-ai/_ai/search", { query: "kahve", items: [{ i: 0, t: "Latte" }, { i: 1, t: "Çay" }, { i: 2, t: "Filtre kahve" }] });
  assert.equal(sr.status, 200, sr.error); assert.deepEqual(sr.results, [2, 0]);
  const sm = await app("POST", "/kafe-ai/_ai/summarize", { text: "Bu kafe sabah yedide açılır, akşam onda kapanır ve taze kahve sunar." });
  assert.equal(sm.summary, "Kısa özet.");
  assert.equal((await app("POST", "/kafe-ai/_ai/chat", { messages: [{ role: "user", content: "x" }] })).status, 200, "aynı ziyaretçinin 3. isteği");
  assert.equal((await app("POST", "/kafe-ai/_ai/chat", { messages: [{ role: "user", content: "x" }] })).status, 429, "ziyaretçi saatlik sınırı (3)");
  assert.equal((await app("POST", "/kafe-ai/_ai/chat", { messages: [{ role: "user", content: "x" }] }, "2.2.2.2")).status, 402, "günlük sınır (4 kredi) doldu");
  assert.equal(await credits(), c0 - 4);
  assert.equal((await app("POST", "/kafe-ai/_ai/bilinmeyen", {}, "3.3.3.3")).status, 404);
  const st = await call("GET", "gmai/settings", null, tok); assert.deepEqual(st.today, { credits: 4, calls: 4 });
  assert.deepEqual(st.apps.map((x) => x.slug).sort(), ["kafe-ai", "onizleme"]);
  await call("PUT", "gmai/settings", { on: false, dailyCap: 4, perIp: 3 }, tok);
  assert.equal((await app("POST", "/kafe-ai/_ai/summarize", { text: "Uzun bir metin burada yer alıyor ve özetlenmesi gerekiyor." }, "4.4.4.4")).status, 403, "kapatınca hemen durur");
});
