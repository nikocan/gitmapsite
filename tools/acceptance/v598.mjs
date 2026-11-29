// v5.98 kabul testi: Yetenek Atölyesi — ZIP yükle → araçlar üretilir → dene → anahtar gir → etkinleştir → MCP anahtarı.
import http from "node:http";
import crypto from "node:crypto";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, mkdirSync, readFileSync, existsSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SHOTS = join(ROOT, "validation/screens/v598"); mkdirSync(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp" };
const ok = (c, m) => { console.log((c ? "✔ " : "✘ ") + m); if (!c) process.exitCode = 1; };
const listen = async (s, port = 0) => { s.listen(port, "127.0.0.1"); await once(s, "listening"); return s.address().port; };
const freePort = async () => { const s = http.createServer(); const p = await listen(s); s.close(); await once(s, "close"); return p; };

import zlib from "node:zlib";

function makeZip(entries) {
  const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = (b) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const L = [], C = []; let off = 0;
  for (const [name, text] of entries) { const d = Buffer.from(text), z = zlib.deflateRawSync(d), nb = Buffer.from(name);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(crc(d), 14); lh.writeUInt32LE(z.length, 18); lh.writeUInt32LE(d.length, 22); lh.writeUInt16LE(nb.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(8, 10); ch.writeUInt32LE(crc(d), 16); ch.writeUInt32LE(z.length, 20); ch.writeUInt32LE(d.length, 24); ch.writeUInt16LE(nb.length, 28); ch.writeUInt32LE(off, 42);
    L.push(lh, nb, z); C.push(ch, nb); off += 30 + nb.length + z.length; }
  const cd = Buffer.concat(C), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(entries.length, 8); e.writeUInt16LE(entries.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...L, cd, e]);
}
const ZIPF = join(mkdtempSync(join(tmpdir(), "v598zip-")), "kur-mcp-main.zip");
writeFileSync(ZIPF, makeZip([["kur-mcp-main/README.md", "# Döviz kuru MCP\nKur çevirme aracı."], ["kur-mcp-main/src/index.ts", "server.tool('convert', ...)"]]));
const MANIFEST = { name: "Döviz Çevirici", summary: "Tutarı bir para biriminden diğerine çevirir.", env: [{ name: "KUR_KEY", help: "kur.example panelinden" }],
  tools: [{ name: "convert", title: "Kur çevir", description: "Tutarı sabit kurla çevirir", input_schema: { type: "object", properties: { amount: { type: "number" }, rate: { type: "number" } }, required: ["amount"] }, readOnly: true, example: { amount: 100, rate: 34.5 }, code: "return { result: Math.round(args.amount * (args.rate || 1) * 100) / 100 };" },
    { name: "live_rate", title: "Canlı kur", description: "Servisten canlı kur çeker", input_schema: { type: "object", properties: {} }, readOnly: true, example: {}, code: "if (!env.KUR_KEY) throw new Error('anahtar yok'); return { rate: 34.5, key: env.KUR_KEY.length };" }] };
const aiSrv = http.createServer(async (q, r) => { let b = ""; for await (const c of q) b += c; const json = (o) => { r.writeHead(200, { "Content-Type": "application/json" }); r.end(JSON.stringify(o)); };
  if (q.url.endsWith("/models")) return json({ data: [{ id: "claude-sonnet-5-5" }] });
  json({ choices: [{ message: { content: "```json\n" + JSON.stringify(MANIFEST) + "\n```" }, finish_reason: "stop" }], usage: { total_tokens: 40 } }); });
const aiBase = "http://127.0.0.1:" + await listen(aiSrv) + "/v1";
const dir = mkdtempSync(join(tmpdir(), "gitmapp-v598-")); const apiPort = await freePort(), webPort = await freePort();
const apiBase = "http://127.0.0.1:" + apiPort, webBase = "http://127.0.0.1:" + webPort;
const env = { ...process.env, PORT: String(apiPort), DB_PATH: join(dir, "db"), FIGMA_DIR: join(dir, "figma"), AI_BASE: aiBase, AI_KEY: "k-test-123456789012", AI_MODEL: "claude-sonnet-5-5", SECRET: crypto.randomBytes(32).toString("hex"), ADMIN_EMAIL: "y@gitmapp.test", SITE_URL: webBase, CORS_EXTRA: webBase, API_URL: apiBase, GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", SIGNUP_CREDITS: "50" };
const adminPw = execFileSync(process.execPath, [join(ROOT, "server/server.mjs"), "create-admin"], { env, encoding: "utf8" }).match(/Şifre: (\S+)/)[1];
const api = spawn(process.execPath, [join(ROOT, "server/server.mjs")], { env, stdio: ["ignore", "pipe", "inherit"] }); await once(api.stdout, "data");
const web = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/config.js") { res.writeHead(200, { "Content-Type": "text/javascript" }); return res.end(`window.GMS_CONFIG={api:${JSON.stringify(apiBase)}};`); } if (p === "/sw.js") { res.writeHead(404); return res.end(); } if (p.endsWith("/")) p += "index.html"; const f = normalize(join(ROOT, p)); if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": MIME[extname(f)] || "application/octet-stream" }); res.end(readFileSync(f)); });
await listen(web, webPort);
const post = async (path, body, t) => (await fetch(apiBase + "/api/" + path, { method: "POST", headers: { "Content-Type": "application/json", ...(t ? { Authorization: "Bearer " + t } : {}) }, body: JSON.stringify(body) })).json();
const browser = await chromium.launch();
// İnternetsiz ortamda: GMS_CDN_DIR=<npm paketlerinin açıldığı klasör> ile unpkg dosyaları yerelden verilir
const offline = async (ctx) => { const d = process.env.GMS_CDN_DIR; if (!d) return;
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, body: "" }));
  await ctx.route("https://unpkg.com/**", (r) => { const m = new URL(r.request().url()).pathname.match(/^\/([^@/]+)@([^/]+)\/(.+)$/); const f = m && join(d, m[1] + "-" + m[2], m[3]); return f && existsSync(f) ? r.fulfill({ status: 200, contentType: "text/javascript", body: readFileSync(f) }) : r.abort(); }); };
const prep = async (p, t) => { await p.goto(webBase + "/#ana"); await p.evaluate((t) => { for (const [k, v] of Object.entries({ tok: t, seenVer: "999", nrSeen: true, vbarOff: true, installSnooze: 9e15, tourDone: true })) localStorage.setItem("gms_" + k, JSON.stringify(v)); }, t); };
try {
  const tok = (await post("auth/login", { email: env.ADMIN_EMAIL, password: adminPw })).token;
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const errs = [];
  await offline(ctx); ctx.on("page", (pg) => pg.on("pageerror", (e) => errs.push(e.message)));
  const p = await ctx.newPage(); await prep(p, tok); p.on("dialog", (d) => d.accept());
  await p.goto(webBase + "/#yetenek"); await p.reload();
  await p.locator(".cl-src").waitFor({ timeout: 20000 });
  ok(await p.locator("nav, aside").getByText("Yetenek Atölyesi").count() >= 1, "yönetim menüsünde Yetenek Atölyesi var");
  ok(await p.locator(".depo-empty").count() === 1, "boş durumda yönlendirme var");
  await p.screenshot({ path: join(SHOTS, "1-bos.png") });
  await p.locator(".cl-src .chip", { hasText: "ZIP yükle" }).click();
  await p.locator('input[aria-label="ZIP dosyası"]').setInputFiles(ZIPF);
  ok(/kur-mcp-main\.zip/.test(await p.locator(".cl-drop").innerText()), "ZIP seçildi");
  await p.getByRole("button", { name: /Yeteneğe dönüştür/ }).click();
  await p.locator(".cl-tool").first().waitFor({ timeout: 20000 });
  ok(/Döviz Çevirici/.test(await p.locator(".cl-cap").innerText()) && /Taslak/.test(await p.locator(".cl-st").innerText()), "yetenek taslak olarak oluştu");
  ok(await p.locator(".cl-tool").count() === 2, "2 araç listelendi");
  await p.locator(".cl-tool").first().getByRole("button", { name: /Dene/ }).click();
  await p.locator(".cl-res").first().waitFor({ timeout: 15000 });
  ok(/"result": 3450/.test(await p.locator(".cl-res").first().innerText()), "araç denendi: 100 × 34,5 = 3450");
  await p.locator(".cl-tool").nth(1).getByRole("button", { name: /Dene/ }).click(); await p.waitForTimeout(800);
  ok(/KUR_KEY/.test(await p.locator(".cl-tool").nth(1).locator(".cl-res").innerText()), "anahtar eksikken açık hata");
  await p.locator('.cl-env input[type=password]').fill("gizli-anahtar"); await p.locator(".cl-env").getByRole("button", { name: "Kaydet" }).click();
  await p.locator(".cl-ok").waitFor({ timeout: 8000 }); ok(!(await p.content()).includes("gizli-anahtar"), "anahtar sayfada görünmüyor");
  await p.locator(".cl-tool").nth(1).getByRole("button", { name: /Dene/ }).click(); await p.waitForTimeout(900);
  ok(/"rate": 34.5/.test(await p.locator(".cl-tool").nth(1).locator(".cl-res").innerText()), "anahtarla araç çalıştı");
  await p.getByRole("button", { name: /Etkinleştir/ }).click(); await p.waitForTimeout(900);
  ok(/Etkin/.test(await p.locator(".cl-st").innerText()), "yetenek etkinleştirildi");
  await p.locator(".cl-mcp").getByRole("button", { name: /Anahtar oluştur/ }).click();
  await p.locator(".cl-key code").waitFor({ timeout: 8000 });
  const key = await p.locator(".cl-key code").innerText(); ok(/^gmcp_/.test(key), "MCP anahtarı bir kez gösterildi");
  const rpc = await (await fetch(apiBase + "/api/mcp", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + key }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }) })).json();
  ok(rpc.result.tools.map((t) => t.name).join(",") === "doviz_cevirici__convert,doviz_cevirici__live_rate", "MCP istemcisi araçları görüyor");
  await p.locator(".cl-mcp details summary").click();
  ok((await p.locator(".cl-mcp pre").innerText()).includes("claude mcp add --transport http gitmapp " + apiBase + "/api/mcp"), "Claude Code kurulum komutu hazır");
  await p.screenshot({ path: join(SHOTS, "2-etkin.png"), fullPage: true });
  ok(/Son çalıştırmalar/.test(await p.locator("main").innerText()), "çalıştırma geçmişi görünüyor");

  const u = await ctx.newPage(); const ut = (await post("auth/register", { email: "k@gitmapp.test", password: "uzun-bir-sifre-1" })).token; await prep(u, ut);
  await u.goto(webBase + "/#yetenek"); await u.reload(); await u.waitForTimeout(2500);
  ok(await u.locator(".cl-src").count() === 0, "yönetici olmayan atölyeyi göremez");
  await p.goto(webBase + "/#guncel"); await p.waitForTimeout(800);
  ok((await p.locator("main").innerText()).includes("Yetenek Atölyesi"), "Güncellemeler sekmesinde v5.98 notu var");
  ok(errs.length === 0, "sayfa hatası yok" + (errs.length ? ": " + errs.join(" | ") : ""));
  const m = await browser.newContext({ ...devices["iPhone 13"] }); await offline(m); const mp = await m.newPage(); await prep(mp, tok); await mp.goto(webBase + "/#yetenek"); await mp.reload(); await mp.waitForTimeout(2500);
  const w = await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(w <= 1, "telefonda yatay taşma yok"); await mp.screenshot({ path: join(SHOTS, "3-telefon.png") }); await m.close();
} finally { await browser.close(); api.kill(); for (const s of [web, aiSrv]) s.close(); rmSync(dir, { recursive: true, force: true }); }
