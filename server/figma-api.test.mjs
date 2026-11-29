import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const server = fileURLToPath(new URL("server.mjs", import.meta.url));
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
function png(w, h) { const b = Buffer.alloc(64); Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b); b.writeUInt32BE(13, 8); b.write("IHDR", 12); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); crypto.randomBytes(30).copy(b, 30); return b; }

const TOKEN = "figd_" + "a".repeat(36) + "WXYZ";
const KEY = "AbCdEf123456GhIj";
const box = (w, h) => ({ absoluteBoundingBox: { x: 0, y: 0, width: w, height: h } });
const FILE = {
  name: "Banking App UI Kit",
  document: { children: [
    { id: "0:1", name: "Mobile", type: "CANVAS", children: [
      { id: "1:2", name: "Login", type: "FRAME", ...box(390, 844) },
      { id: "1:3", name: "Home / Dashboard", type: "FRAME", ...box(390, 1200) },
      { id: "1:4", name: "ikon", type: "FRAME", ...box(24, 24) },
      { id: "1:5", name: "Not", type: "TEXT", ...box(400, 400) },
      { id: "1:6", name: "Akış", type: "SECTION", ...box(2000, 2000), children: [{ id: "1:7", name: "Transfer", type: "FRAME", ...box(390, 844) }] },
    ] },
    { id: "0:2", name: "Web", type: "CANVAS", children: [{ id: "2:1", name: "Landing", type: "COMPONENT", ...box(1440, 3200) }] },
  ] },
};

async function fixture(t) {
  const calls = [];
  const fake = http.createServer((q, r) => {
    calls.push(q.url);
    const u = new URL(q.url, "http://x");
    if (u.pathname.startsWith("/img/")) { r.writeHead(200, { "Content-Type": "image/png" }); return r.end(png(780, 1688)); }
    const json = (s, o) => { r.writeHead(s, { "Content-Type": "application/json" }); r.end(JSON.stringify(o)); };
    if (q.headers["x-figma-token"] !== TOKEN) return json(403, { status: 403, err: "Invalid token" });
    if (u.pathname === "/v1/me") return json(200, { id: "1", handle: "nahit", email: "n@example.test" });
    if (u.pathname === "/v1/files/" + KEY) return json(200, FILE);
    if (u.pathname === "/v1/files/YokYokYok1234") return json(404, { status: 404, err: "Not found" });
    if (u.pathname === "/v1/images/" + KEY) { const ids = u.searchParams.get("ids").split(","); return json(200, { err: null, images: Object.fromEntries(ids.map((id) => [id, base + "/img/" + id.replace(":", "-") + "@" + u.searchParams.get("scale") + ".png"])) }); }
    json(404, { err: "?" });
  });
  fake.listen(0, "127.0.0.1"); await once(fake, "listening");
  const base = "http://127.0.0.1:" + fake.address().port;
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-figapi-"));
  const env = { ...process.env, PORT: "0", DB_PATH: join(dir, "db"), FIGMA_DIR: join(dir, "figma"), FIGMA_ALLOW_LOCAL: "1", FIGMA_API_BASE: base, SECRET: crypto.randomBytes(32).toString("hex"), GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", API_URL: "http://api.test" };
  const child = spawn(process.execPath, [server], { env, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => { fake.close(); if (child.exitCode === null) { const end = once(child, "exit"); child.kill(); await end; } rmSync(dir, { recursive: true, force: true }); });
  const port = (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1];
  const api = "http://127.0.0.1:" + port;
  const req = async (method, p, body, token) => { const r = await fetch(api + "/api/" + p, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }, body: body == null ? undefined : JSON.stringify(body) }); return { status: r.status, ...(await r.json().catch(() => ({}))) }; };
  const reg = async () => (await req("POST", "auth/register", { email: "u" + crypto.randomBytes(3).toString("hex") + "@example.test", password: "parola1234" })).token;
  const settle = async (token) => { let l; for (let i = 0; i < 200; i++) { l = await req("GET", "figma/items", null, token); if (!l.progress.waiting && !l.progress.running) return l; await wait(30); } return l; };
  return { req, reg, settle, calls, dir, token: await reg() };
}

test("Figma API: anahtar bağla → dosya bağlantısından ekranları 2x PNG indir → kategorile", async (t) => {
  const { req, reg, settle, calls, dir, token } = await fixture(t);
  assert.equal((await req("GET", "figma/token", null, token)).connected, false);
  assert.equal((await req("POST", "figma/file", { url: "https://www.figma.com/design/" + KEY + "/x", consent: true }, token)).status, 412, "anahtarsız içe aktarma reddedilmeli");
  assert.equal((await req("POST", "figma/token", { token: "kisa" }, token)).status, 400);
  assert.equal((await req("POST", "figma/token", { token: "figd_" + "b".repeat(40) }, token)).status, 403, "Figma reddederse anahtar saklanmamalı");
  const c = await req("POST", "figma/token", { token: TOKEN }, token);
  assert.equal(c.status, 200, c.error); assert.equal(c.handle, "nahit"); assert.equal(c.last4, "WXYZ");
  const g = await req("GET", "figma/token", null, token); assert.equal(g.connected, true); assert.equal(JSON.stringify(g).includes(TOKEN), false, "anahtar geri dönmemeli");
  assert.equal(readFileSync(join(dir, "db")).includes(Buffer.from(TOKEN)), false, "anahtar veritabanında düz metin olmamalı");

  assert.match((await req("POST", "figma/file", { url: "https://www.figma.com/community/file/1234567890/x", consent: true }, token)).error, /Open in Figma/);
  assert.equal((await req("POST", "figma/file", { url: "https://www.figma.com/design/" + KEY + "/x" }, token)).status, 400, "onay zorunlu");
  assert.equal((await req("POST", "figma/file", { url: "merhaba", consent: true }, token)).status, 400);
  assert.equal((await req("POST", "figma/file", { url: "https://www.figma.com/file/YokYokYok1234/x", consent: true }, token)).status, 404);

  const r = await req("POST", "figma/file", { url: "https://www.figma.com/design/" + KEY + "/Banking?node-id=0-1", consent: true }, token);
  assert.equal(r.status, 200, r.error); assert.equal(r.file, "Banking App UI Kit");
  assert.equal(r.frames, 4, "ikon, metin ve bölüm çerçevesi atlanmalı, bölüm içindeki ekran alınmalı"); assert.equal(r.added, 4);
  const l = await settle(token);
  const hazir = l.items.filter((i) => i.status === "hazir");
  assert.equal(hazir.length, 4, JSON.stringify(l.items.map((i) => [i.title, i.status, i.error])));
  assert.deepEqual(new Set(hazir.map((i) => i.title)), new Set(["Login", "Home / Dashboard", "Transfer", "Landing"]));
  assert.ok(hazir.every((i) => i.category === "finans"), "dosya adından sektör: finans");
  assert.ok(calls.some((u) => /\/v1\/images\/.+scale=2/.test(u)), "ekranlar 2x istenmeli");
  assert.ok(calls.some((u) => /\/v1\/images\/.+ids=2%3A1.+scale=1|scale=1.+ids=2%3A1/.test(u)), "çok uzun ekran 1x istenmeli");
  assert.equal((await req("POST", "figma/file", { url: KEY, consent: true }, token)).added, 0, "aynı dosya tekrar eklenmemeli");

  const other = await reg();
  assert.equal((await req("GET", "figma/token", null, other)).connected, false, "anahtar kullanıcıya özel");
  assert.equal((await req("DELETE", "figma/token", null, token)).connected, false);
  assert.equal((await req("GET", "figma/token", null, token)).connected, false);
});
