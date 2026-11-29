// v5.90 kabul testi: Figma Kütüphanesi — yer imi Figma sayfasında kartları toplar, Gitmapp'e getirir,
// onaydan sonra içe aktarılır, görseller indirilir, kategorilere ayrılır, taşınır ve işlem geçmişine yazılır.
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
const SHOTS = join(ROOT, "validation/screens/v590"); mkdirSync(SHOTS, { recursive: true });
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
const imgs = http.createServer((req, res) => { const n = +(req.url.match(/\d+/) || [0])[0]; res.writeHead(200, { "Content-Type": "image/png" }); res.end(realPng(req.url.includes("small") ? 400 : 1600, req.url.includes("small") ? 300 : 1200, COLORS[n % COLORS.length])); });
const ib = "http://127.0.0.1:" + await listen(imgs);
const CARDS = [["1110001", "Banking App UI Kit", "Ayşe Tasarım"], ["1110002", "Food Delivery App", "Mehmet"], ["1110003", "Fitness Tracker Template", "Studio X"], ["1110004", "Travel Booking App", "Can"], ["1110005", "Wireframe Kit Mobile", "Lo-fi Lab"], ["1110006", "Login & Onboarding Screens", "Deniz"]];
const FIGMA = `<!doctype html><html><head><title>Mobile apps | Figma Community</title></head><body style="font-family:system-ui;background:#fff">
<h1>Mobile apps</h1><div style="display:grid;grid-template-columns:repeat(3,300px);gap:20px">${CARDS.map(([id, t, c], i) => `<a href="/community/file/${id}/x" style="display:block;height:420px"><img alt="${t}" src="${ib}/small${i}.png" srcset="${ib}/small${i}.png 400w, ${ib}/big${i}.png 1600w" width="300"><div>${t}</div><div>${c}</div></a>`).join("")}</div></body></html>`;

const dir = mkdtempSync(join(tmpdir(), "gitmapp-v590-")); const apiPort = await freePort(), webPort = await freePort();
const apiBase = "http://127.0.0.1:" + apiPort, webBase = "http://127.0.0.1:" + webPort;
const env = { ...process.env, PORT: String(apiPort), DB_PATH: join(dir, "db"), FIGMA_DIR: join(dir, "figma"), FIGMA_ALLOW_LOCAL: "1", SECRET: crypto.randomBytes(32).toString("hex"), ADMIN_EMAIL: "y@gitmapp.test", SITE_URL: webBase, CORS_EXTRA: webBase, API_URL: apiBase, GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", AI_KEY: "", SIGNUP_CREDITS: "50" };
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
  await ctx.route("https://www.figma.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: FIGMA }));
  const p = await ctx.newPage(); await prep(p, tok);
  await p.goto(webBase + "/#figma"); await p.reload();
  await p.locator(".figma-one").waitFor({ timeout: 20000 });
  ok(await p.locator("nav, aside").getByText("Figma Kütüphanesi").count() >= 1, "menüde Figma Kütüphanesi görünüyor");
  await p.locator(".figma-alt").click(); // v5.97: yer imi "Diğer yol" altında
  const href = await p.locator(".figma-bm").getAttribute("href");
  ok(href?.startsWith("javascript:") && decodeURIComponent(href).includes(webBase + "/#figma?al="), "yer imi bu siteye dönecek şekilde hazırlanıyor");
  await p.screenshot({ path: join(SHOTS, "1-bos-kutuphane.png") });

  // Yer imini (sahte) Figma sayfasında çalıştır
  const fp = await ctx.newPage(); await fp.goto("https://www.figma.com/community/mobile-apps?resource_type=files");
  const popup = ctx.waitForEvent("page");
  await fp.evaluate((code) => { (0, eval)(code); }, decodeURIComponent(href.slice("javascript:".length)));
  const gp = await popup; await gp.waitForURL(/#figma/, { timeout: 30000 });
  await gp.locator(".figma-pending").waitFor({ timeout: 20000 });
  ok(/6 tasarım geldi/.test(await gp.locator(".figma-pending").innerText()), "yer imi 6 kartı toplayıp Gitmapp'e getirdi");
  ok(!gp.url().includes("al="), "veri adres çubuğundan temizlendi");
  await gp.screenshot({ path: join(SHOTS, "2-gelen-liste.png") });
  await gp.locator(".figma-pending input[type=checkbox]").click();
  await gp.locator(".depo-asset img").nth(5).waitFor({ timeout: 20000 }); await gp.waitForTimeout(600);
  ok(await gp.locator(".depo-asset").count() === 6, "6 tasarım kütüphaneye aktarıldı ve indirildi");
  const items = (await (await fetch(apiBase + "/api/figma/items", { headers: { Authorization: "Bearer " + tok } })).json()).items;
  ok(items.every((x) => x.w === 1600), "srcset içindeki en büyük (1600px) görsel indirildi");
  const cat = Object.fromEntries(items.map((x) => [x.title, x.category]));
  ok(cat["Banking App UI Kit"] === "uikit" || cat["Banking App UI Kit"] === "finans", "banka arayüzü UI Kit/Finans'a ayrıldı");
  ok(cat["Food Delivery App"] === "yemek" && cat["Travel Booking App"] === "seyahat" && cat["Wireframe Kit Mobile"] === "wireframe" && cat["Login & Onboarding Screens"] === "onboarding" && cat["Fitness Tracker Template"] === "saglik", "diğerleri doğru kategorilere ayrıldı");
  ok(items.find((x) => x.title === "Food Delivery App").creator === "Mehmet", "yazar bilgisi alındı");
  await gp.screenshot({ path: join(SHOTS, "3-kategorilere-ayrildi.png") });

  // Seç ve Şablon kategorisine taşı; filtre
  await gp.locator(".depo-asset").filter({ hasText: "Food Delivery App" }).locator(".depo-pick input").check();
  await gp.locator(".depo-asset").filter({ hasText: "Travel Booking App" }).locator(".depo-pick input").check();
  await gp.locator('select[aria-label="Seçilenleri taşı"]').selectOption("sablon"); await gp.waitForTimeout(900);
  await gp.locator(".depo-filter .chip").filter({ hasText: "Şablon / Template" }).click(); await gp.waitForTimeout(300);
  ok(await gp.locator(".depo-asset").count() === 2, "seçilen 2 tasarım Şablon kategorisine taşındı");
  await gp.screenshot({ path: join(SHOTS, "4-sablon-kategorisi.png") });

  // Büyük önizleme ve işlem geçmişi
  await gp.locator(".depo-thumb").first().click(); ok(await gp.locator(".depo-lb img").isVisible(), "büyük önizleme açılıyor");
  await gp.locator(".depo-lb button", { hasText: "Kapat" }).click();
  await gp.locator(".depo-tabs .chip", { hasText: "İşlem geçmişi" }).click(); await gp.waitForTimeout(600);
  const lg = await gp.locator(".depo-list").innerText();
  ok(/İçe aktarıldı/.test(lg) && /Kategori atandı/.test(lg), "işlem geçmişinde içe aktarma ve taşıma görünüyor");
  await gp.screenshot({ path: join(SHOTS, "5-islem-gecmisi.png") });

  // Güncellemeler sekmesinde sürüm notu
  await gp.goto(webBase + "/#guncel"); await gp.waitForTimeout(800);
  ok((await gp.locator("main").innerText()).includes("Figma Kütüphanesi"), "Güncellemeler sekmesinde v5.90 notu var");
  ok(errs.length === 0, "sayfa hatası yok" + (errs.length ? ": " + errs.join(" | ") : ""));

  const m = await browser.newContext({ ...devices["iPhone 13"] }); await offline(m); const mp = await m.newPage(); await prep(mp, tok); await mp.goto(webBase + "/#figma"); await mp.reload(); await mp.waitForTimeout(2500);
  const w = await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(w <= 1, "telefonda yatay taşma yok"); await mp.screenshot({ path: join(SHOTS, "6-telefon.png"), fullPage: false }); await m.close();
} finally { await browser.close(); api.kill(); for (const s of [web, imgs]) s.close(); rmSync(dir, { recursive: true, force: true }); }
