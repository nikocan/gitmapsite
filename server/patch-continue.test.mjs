// v5.93 fark ile düzenleme: yama modunda kesilen yanıt (tam dosya ya da yarım ARA/YAZ bloğu) tamamlatılır; 4 KB üstü dosyalarda yama kuralı devrede.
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
const MODEL = "gemini-2.5-pro";
async function fakeAi(t, replies) {
  const seen = [];
  const s = http.createServer(async (req, res) => {
    let b = ""; for await (const c of req) b += c; const j = b ? JSON.parse(b) : null;
    res.writeHead(200, { "Content-Type": "application/json" });
    if (req.url.endsWith("/models")) return res.end(JSON.stringify({ data: [{ id: MODEL }] }));
    seen.push(j); const [content, finish] = replies[Math.min(seen.length - 1, replies.length - 1)];
    res.end(JSON.stringify({ choices: [{ message: { content }, finish_reason: finish }], usage: { total_tokens: 100 } }));
  });
  s.listen(0, "127.0.0.1"); await once(s, "listening"); t.after(() => s.close());
  return { base: "http://127.0.0.1:" + s.address().port + "/v1", seen };
}
async function start(t, ai) {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-patch-"));
  const env = { ...process.env, PORT: "0", DB_PATH: join(dir, "db"), SECRET: randomBytes(32).toString("hex"), GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", TEST_GEMINI_BASE: ai.base, GEMINI_API_KEY: "AIzaSyTestFixture123456789", AI_BASE: "", AI_KEY: "", AI_MODEL: MODEL, AI_MODELS: MODEL, AI_FALLBACKS: "", OPENROUTER_API_KEY: "", ANTHROPIC_API_KEY: "", HELPER_MODEL: "off", AI_PROFILE_AUTO: "0", SIGNUP_CREDITS: "200" };
  const child = spawn(process.execPath, [server], { env, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => { if (child.exitCode === null) { const end = once(child, "exit"); child.kill(); await end; } rmSync(dir, { recursive: true, force: true }); });
  const base = "http://127.0.0.1:" + (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1];
  const token = (await (await fetch(base + "/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "p" + randomBytes(3).toString("hex") + "@example.test", password: "uzun-bir-sifre-1" }) })).json()).token;
  const gen = async (body) => {
    const r = await fetch(base + "/api/ai/generate", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify({ model: MODEL, stream: true, ...body }) });
    const evs = (await r.text()).split("\n").filter((l) => l.startsWith("data: ")).map((l) => JSON.parse(l.slice(6)));
    return { done: evs.find((e) => e.t === "done"), error: evs.find((e) => e.t === "error"), phases: evs.filter((e) => e.t === "phase").map((e) => e.phase) };
  };
  return { gen };
}
const CUR = "<!doctype html><html><head><title>Makas</title><style>:root{--metin:#999}</style></head><body><h1>Eski başlık</h1>" + "<p>dolgu satırı</p>\n".repeat(320) + "<p>b</p></body></html>";
const sys = (call) => JSON.stringify(call.messages[0].content);

test("yama modunda model tam dosya yazıp kesilirse yanıt tamamlatılır (eski 'yarıda kesildi' hatası)", async (t) => {
  const ai = await fakeAi(t, [["<!-- ÖZET: Kontrast düzeltildi -->\n<!DOCTYPE html><html><head><title>Makas</title></head><body><h1>Yeni başlık</h1>", "length"], ["<p>son satır</p></body></html>", "stop"]]);
  const { gen } = await start(t, ai);
  const r = await gen({ prompt: "açık temada kontrast yok", html: CUR });
  assert.ok(r.done, r.error && r.error.error);
  assert.equal(ai.seen.length, 2, "kesilen yanıt bir kez tamamlatılmalı");
  assert.ok(r.phases.includes("continuing"));
  assert.match(r.done.html, /Yeni başlık[\s\S]*son satır<\/p><\/body><\/html>$/);
  assert.doesNotMatch(r.done.summary, /kesildi/);
});

test("yarım kalan ARA/YAZ bloğu tamamlatılır ve tüm bloklar uygulanır", async (t) => {
  const ai = await fakeAi(t, [["<!-- ÖZET: İki değişiklik -->\n<<<ARA\n<h1>Eski başlık</h1>\n===\n<h1>Yeni başlık</h1>\n>>>YAZ\n<<<ARA\n<p>b</p>\n===\n", "length"], ["<p>B ikinci</p>\n>>>YAZ", "stop"]]);
  const { gen } = await start(t, ai);
  const r = await gen({ prompt: "başlığı ve son satırı değiştir", html: CUR });
  assert.ok(r.done, r.error && r.error.error);
  assert.equal(ai.seen.length, 2);
  assert.match(ai.seen[1].messages.at(-1).content, />>>YAZ ile bitir/);
  assert.equal(r.done.patched, 2);
  assert.match(r.done.html, /<h1>Yeni başlık<\/h1>/); assert.match(r.done.html, /<p>B ikinci<\/p><\/body>/);
  assert.equal(r.done.html.length, CUR.length + 7, "dosyanın geri kalanı birebir korunmalı");
});

test("4 KB üstü dosyada yama kuralı istenir, küçük dosyada istenmez; tamamlanmış yanıt tekrar istenmez", async (t) => {
  const ai = await fakeAi(t, [["<!-- ÖZET: ok -->\n<<<ARA\n<h1>Eski başlık</h1>\n===\n<h1>X</h1>\n>>>YAZ", "length"]]);
  const { gen } = await start(t, ai);
  const big = await gen({ prompt: "başlık X olsun", html: CUR });
  assert.ok(big.done); assert.equal(ai.seen.length, 1, "son blok tamamsa devam istenmemeli");
  assert.match(sys(ai.seen[0]), /BU BİR DÜZENLEME İSTEĞİ/);
  assert.match(sys(ai.seen[0]), /yalnızca ilgili CSS kurallarını/);
  const small = "<!doctype html><html><body><h1>Eski başlık</h1></body></html>";
  await gen({ prompt: "başlık X olsun", html: small });
  assert.doesNotMatch(sys(ai.seen[1]), /BU BİR DÜZENLEME İSTEĞİ/);
});
