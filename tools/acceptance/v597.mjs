// v5.97 kabul testi: Figma dosyasından içe aktarma — anahtar bağla, dosya bağlantısını yapıştır,
// tüm ekranlar 2x PNG iner ve sektörüne göre kategorilenir; yer imi "Diğer yol" altında kalır.
import http from "node:http";
import crypto from "node:crypto";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SHOTS = join(ROOT, "validation/screens/v597"); mkdirSync(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp" };
const ok = (c, m) => { console.log((c ? "✔ " : "✘ ") + m); if (!c) process.exitCode = 1; };
const listen = async (s, port = 0) => { s.listen(port, "127.0.0.1"); await once(s, "listening"); return s.address().port; };
const freePort = async () => { const s = http.createServer(); const p = await listen(s); s.close(); await once(s, "close"); return p; };

// Gerçek PNG (renkli, 1600x1200) — tarayıcı da gösterebilsin
function realPng(w, h, rgb) {
  const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = (b) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  const row = Buffer.alloc(1 + w * 3); for (let x = 0; x < w; x++) { row[1 + x * 3] = rgb[0]; row[2 + x * 3] = rgb[1]; row[3 + x * 3] = rgb[2]; }
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ih), chunk("IDAT", require("node:zlib").deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
const COLORS = [[124, 92, 255], [255, 122, 69], [46, 204, 113], [52, 152, 219], [241, 196, 15], [231, 76, 60]];

const TOKEN = "figd_" + "k".repeat(36) + "AB12", KEY = "Qw3rTy987654ZxCv";
const box = (w, h) => ({ absoluteBoundingBox: { x: 0, y: 0, width: w, height: h } });
const FILE = { name: "Food Delivery App — Free UI", document: { children: [{ id: "0:1", name: "Screens", type: "CANVAS", children: [
  ["1:1", "Splash"], ["1:2", "Login"], ["1:3", "Home"], ["1:4", "Restaurant"], ["1:5", "Cart"]].map(([id, name]) => ({ id, name, type: "FRAME", ...box(390, 844) })).concat([{ id: "1:9", name: "icon/heart", type: "COMPONENT", ...box(24, 24) }]) }] } };
let n = 0;
const figma = http.createServer((q, r) => { const u = new URL(q.url, "http://x"); const json = (s, o) => { r.writeHead(s, { "Content-Type": "application/json" }); r.end(JSON.stringify(o)); };
  if (u.pathname.startsWith("/img/")) { r.writeHead(200, { "Content-Type": "image/png" }); return r.end(realPng(780, 1688, COLORS[n++ % COLORS.length])); }
  if (q.headers["x-figma-token"] !== TOKEN) return json(403, { err: "Invalid token" });
  if (u.pathname === "/v1/me") return json(200, { handle: "nahit" });
  if (u.pathname === "/v1/files/" + KEY) return json(200, FILE);
  if (u.pathname === "/v1/images/" + KEY) return json(200, { images: Object.fromEntries(u.searchParams.get("ids").split(",").map((id) => [id, fb + "/img/" + id.replace(":", "-") + ".png"])) });
  json(404, { err: "yok" }); });
const fb = "http://127.0.0.1:" + await listen(figma);
const dir = mkdtempSync(join(tmpdir(), "gitmapp-v597-")); const apiPort = await freePort(), webPort = await freePort();
const apiBase = "http://127.0.0.1:" + apiPort, webBase = "http://127.0.0.1:" + webPort;
const env = { ...process.env, PORT: String(apiPort), DB_PATH: join(dir, "db"), FIGMA_DIR: join(dir, "figma"), FIGMA_ALLOW_LOCAL: "1", FIGMA_API_BASE: fb, SECRET: crypto.randomBytes(32).toString("hex"), ADMIN_EMAIL: "y@gitmapp.test", SITE_URL: webBase, CORS_EXTRA: webBase, API_URL: apiBase, GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", AI_KEY: "", SIGNUP_CREDITS: "50" };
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
  const p = await ctx.newPage(); await prep(p, tok);
  await p.goto(webBase + "/#figma"); await p.reload();
  await p.locator(".figma-file").waitFor({ timeout: 20000 });
  const card = p.locator(".figma-file");
  ok(/Figma dosyasından içe aktar/.test(await card.innerText()), "önerilen yol en üstte: Figma dosyasından içe aktar");
  ok(/Open in Figma/.test(await card.innerText()), "Community tasarımını kopyalama adımı anlatılıyor");
  ok(await card.locator('input[type=url]').isDisabled(), "Figma bağlanmadan bağlantı alanı kapalı");
  ok(await p.locator(".figma-bm").count() === 0, "yer imi varsayılan olarak gizli (Diğer yol)");
  await p.screenshot({ path: join(SHOTS, "1-baglanmadan.png") });

  await card.locator('input[type=password]').fill("figd_" + "y".repeat(40)); await card.getByRole("button", { name: "Bağla" }).click(); await p.waitForTimeout(900);
  ok(!(await card.locator(".figma-on").count()), "yanlış anahtarla bağlanmıyor");
  await card.locator('input[type=password]').fill(TOKEN); await card.getByRole("button", { name: "Bağla" }).click();
  await card.locator(".figma-on").waitFor({ timeout: 10000 });
  ok(await card.locator('input[type=password]').count() === 0, "bağlanınca anahtar alanı kayboluyor");
  ok(!(await p.content()).includes(TOKEN), "anahtar sayfada görünmüyor");

  p.on("dialog", (d) => d.accept());
  await card.locator('input[type=url]').fill("https://www.figma.com/community/file/1234567890/x"); await card.getByRole("button", { name: /İçe aktar/ }).click(); await p.waitForTimeout(900);
  ok(/Bu bir Community sayfası/.test(await p.locator("body").innerText()), "Community bağlantısında doğru yönlendirme mesajı");
  await card.locator('input[type=url]').fill("https://www.figma.com/design/" + KEY + "/Food-Delivery"); await card.getByRole("button", { name: /İçe aktar/ }).click();
  await card.locator(".figma-res").waitFor({ timeout: 15000 });
  ok(/5 ekran bulundu, 5 yeni eklendi/.test(await card.locator(".figma-res").innerText()), "5 ekran bulundu, ikon alınmadı");
  await p.locator(".depo-asset img").nth(4).waitFor({ timeout: 20000 }); await p.waitForTimeout(600);
  const items = (await (await fetch(apiBase + "/api/figma/items", { headers: { Authorization: "Bearer " + tok } })).json()).items;
  ok(items.length === 5 && items.every((x) => x.status === "hazir" && x.w === 780), "5 ekran 2x çözünürlükte indirildi");
  ok(items.every((x) => x.category === "yemek"), "sektör: Yemek kategorisine ayrıldı");
  ok(items.every((x) => x.page.includes(KEY) && x.page.includes("node-id=")), "her ekran Figma'daki çerçevesine bağlı");
  await p.screenshot({ path: join(SHOTS, "2-ice-aktarildi.png") });

  await p.locator(".figma-alt").click(); ok(await p.locator(".figma-bm").count() === 1, "Diğer yol açınca yer imi görünüyor");
  await p.goto(webBase + "/#guncel"); await p.waitForTimeout(800);
  ok((await p.locator("main").innerText()).includes("Figma dosyasından içe aktar"), "Güncellemeler sekmesinde v5.97 notu var");
  ok(errs.length === 0, "sayfa hatası yok" + (errs.length ? ": " + errs.join(" | ") : ""));

  const m = await browser.newContext({ ...devices["iPhone 13"] }); await offline(m); const mp = await m.newPage(); await prep(mp, tok); await mp.goto(webBase + "/#figma"); await mp.reload(); await mp.waitForTimeout(2500);
  const w = await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(w <= 1, "telefonda yatay taşma yok"); await mp.screenshot({ path: join(SHOTS, "3-telefon.png") }); await m.close();
} finally { await browser.close(); api.kill(); for (const s of [web, figma]) s.close(); rmSync(dir, { recursive: true, force: true }); }
