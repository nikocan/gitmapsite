// v6.14 kabul testi: Ajan filosu — iki gerçek sunucu (merkez + ajan). Merkezde ajan eklenir, ajan sunucusunda bağlantı
// koduyla bağlanılır; merkez çalışma süresini, bulguları, olayları ve ekran görüntülerini görür; komut (Çözüldü) ajanda uygulanır.
import http from "node:http";
import crypto from "node:crypto";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SHOTS = join(ROOT, "validation/screens/v6140"); mkdirSync(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp" };
const ok = (c, m) => { console.log((c ? "✔ " : "✘ ") + m); if (!c) process.exitCode = 1; };
const listen = async (s, port = 0) => { s.listen(port, "127.0.0.1"); await once(s, "listening"); return s.address().port; };
const freePort = async () => { const s = http.createServer(); const p = await listen(s); s.close(); await once(s, "close"); return p; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const procs = [], servers = [], dirs = [];
async function stack(tag) {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-v6140-" + tag + "-")); dirs.push(dir);
  const apiPort = await freePort(), webPort = await freePort(); const apiBase = "http://127.0.0.1:" + apiPort, webBase = "http://127.0.0.1:" + webPort;
  const env = { ...process.env, PORT: String(apiPort), DB_PATH: join(dir, "db"), SECRET: crypto.randomBytes(32).toString("hex"), ADMIN_EMAIL: "y@gitmapp.test", SITE_URL: webBase, CORS_EXTRA: webBase, API_URL: apiBase, GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", CORE_FIRST_SCAN_MS: "1500", FLEET_MS: "2000", FLEET_FIRST_MS: "800" };
  const pw = execFileSync(process.execPath, [join(ROOT, "server/server.mjs"), "create-admin"], { env, encoding: "utf8" }).match(/Şifre: (\S+)/)[1];
  const api = spawn(process.execPath, [join(ROOT, "server/server.mjs")], { env, stdio: ["ignore", "pipe", "inherit"] }); procs.push(api); await once(api.stdout, "data");
  if (tag === "ajan") { const s = new DatabaseSync(join(dir, "db")); s.exec(`INSERT INTO mail_log(to_addr,kind,subject,status,body,tries) VALUES('a@b.test','dogrulama','Doğrula','hata','x',4); INSERT INTO orders(id,created,status,data,brand) VALUES('GM-AVLU1',datetime('now','-2 days'),'Yeni talep','{}','Kafe Avlu');`); s.close(); }
  const web = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/config.js") { res.writeHead(200, { "Content-Type": "text/javascript" }); return res.end(`window.GMS_CONFIG={api:${JSON.stringify(apiBase)}};`); } if (p === "/sw.js") { res.writeHead(404); return res.end(); } if (p.endsWith("/")) p += "index.html"; const f = normalize(join(ROOT, p)); if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": MIME[extname(f)] || "application/octet-stream" }); res.end(readFileSync(f)); });
  await listen(web, webPort); servers.push(web);
  const tok = (await (await fetch(apiBase + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "y@gitmapp.test", password: pw }) })).json()).token;
  return { apiBase, webBase, tok, db: join(dir, "db") };
}
const hub = await stack("merkez"), agent = await stack("ajan");
const browser = await chromium.launch(); const errs = [];
const page = async (st, opts = { viewport: { width: 1440, height: 900 } }) => {
  const ctx = await browser.newContext(opts); await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(st.webBase + "/#ana"); await p.evaluate((t) => { for (const [k, v] of Object.entries({ tok: t, seenVer: "999", nrSeen: true, vbarOff: new Date().toDateString(), installSnooze: 9e15, tourDone: true })) localStorage.setItem("gms_" + k, JSON.stringify(v)); }, st.tok);
  await p.goto(st.webBase + "/#filo"); await p.reload(); await p.locator("h1", { hasText: "Ajan filosu" }).waitFor({ timeout: 90000 }); return p;
};
try {
  const H = await page(hub);
  ok(await H.locator(".fl-card", { hasText: "Bu sunucu" }).count() === 1, "merkez kendini “Bu sunucu” olarak görüyor");
  await H.getByLabel("Ajan adı").fill("Kafe Avlu sunucusu"); await H.getByRole("button", { name: /Ajan filosu anahtarı oluştur|Ekle/ }).click();
  const codeIn = H.locator(".fl-code input"); await codeIn.waitFor(); const code = await codeIn.inputValue();
  ok(code.length > 60, "tek seferlik bağlantı kodu üretildi");
  await wait(500); await H.screenshot({ path: join(SHOTS, "1-ajan-ekle-1440.png"), fullPage: true });
  const A = await page(agent);
  await A.getByPlaceholder("Bağlantı kodu").fill(code); await A.getByRole("button", { name: "Bağla", exact: true }).click();
  await A.locator("text=Merkeze bağlı").waitFor({ timeout: 15000 }); ok(true, "ajan sunucusu kodla merkeze bağlandı");
  await A.screenshot({ path: join(SHOTS, "2-ajan-bagli-1440.png"), fullPage: true });
  // ajan sunucusunda ekran görüntüsü (JPEG) eklenir; sinyalle merkeze gider
  const shot = await A.screenshot({ type: "jpeg", quality: 55 });
  const up = await fetch(agent.apiBase + "/api/admin/fleet/shots", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + agent.tok }, body: JSON.stringify({ title: "Ajan filosu sayfası (masaüstü)", mime: "image/jpeg", data: shot.toString("base64") }) });
  ok(up.status === 200, "ajan sunucusuna ekran görüntüsü eklendi");
  await wait(5000); await H.reload(); await H.locator("h1", { hasText: "Ajan filosu" }).waitFor();
  const card = H.locator(".fl-card", { hasText: "Kafe Avlu sunucusu" }); await card.waitFor();
  const ct = await card.innerText();
  ok(/Çevrimiçi/.test(ct) && /v\d+\.\d+\.\d+/.test(ct) && /Açık: /.test(ct), "kartta çevrimiçi, sürüm ve çalışma süresi: " + ct.split("\n")[1]);
  ok(/[1-9]\d* açık bulgu/.test(ct.replace(/\n/g, " ")) && /[1-9]\d* düzeltme/.test(ct.replace(/\n/g, " ")), "kartta açık bulgu ve 7 günlük düzeltme sayısı");
  await wait(500); await H.screenshot({ path: join(SHOTS, "3-filo-1440.png"), fullPage: true });
  await card.click(); await H.locator("#fl-dh").waitFor();
  const oz = await H.locator(".fl-detail").innerText();
  ok(/Bu açılıştan beri/.test(oz) && /Toplam çevrimiçi/.test(oz) && /Son sinyal/.test(oz) && /sipariş 24 saattir/.test(oz), "Özet: çalışma süreleri ve açık bulgu");
  const f = H.locator("article.core-f", { hasText: "sipariş 24 saattir" });
  ok(await f.getByRole("button", { name: "Siparişleri aç" }).count() === 0 && /kendi yönetim panelinde/.test(await f.innerText()), "sipariş işi merkezden uygulanamaz, açıklaması var");
  await wait(500); await H.screenshot({ path: join(SHOTS, "4-ajan-ozet-1440.png"), fullPage: true });
  await f.getByRole("button", { name: "Çözüldü" }).click(); await wait(300);
  await H.getByRole("tab", { name: /Komutlar/ }).click();
  let done = false; for (let i = 0; i < 20 && !done; i++) { await wait(700); await H.getByRole("tab", { name: /Özet/ }).click(); await H.getByRole("tab", { name: /Komutlar/ }).click(); done = /Tamam/.test(await H.locator(".fl-detail .core-log").innerText().catch(() => "")); }
  ok(done, "“Çözüldü” komutu ajanda uygulandı, sonucu Tamam");
  const sdb = new DatabaseSync(agent.db); ok(sdb.prepare("SELECT status FROM core_findings WHERE rule='orders_waiting'").get().status === "cozuldu", "ajanın veritabanında bulgu çözüldü"); 
  ok(sdb.prepare("SELECT COUNT(*) n FROM core_log WHERE text LIKE '%merkez%'").get().n >= 1, "ajanın kendi kaydında merkez izi var"); sdb.close();
  await wait(500); await H.screenshot({ path: join(SHOTS, "5-komutlar-1440.png"), fullPage: true });
  await H.getByRole("tab", { name: /Olaylar/ }).click(); await H.getByRole("button", { name: "Düzeltmeler" }).click(); await wait(1200);
  ok(/yeniden gönderim kuyruğuna alındı/.test(await H.locator(".fl-detail").innerText()), "Olaylar › Düzeltmeler: otomatik e-posta düzeltmesi görünüyor");
  await wait(500); await H.screenshot({ path: join(SHOTS, "6-olaylar-1440.png"), fullPage: true });
  await H.getByRole("tab", { name: /Ekran görüntüleri/ }).click(); await H.locator(".fl-shot img").first().waitFor({ timeout: 10000 });
  ok(true, "ekran görüntüsü merkezde görünüyor"); await H.locator(".fl-shot-b").first().click(); await H.locator(".fl-big img").waitFor();
  await wait(500); await H.screenshot({ path: join(SHOTS, "7-ekran-goruntusu-1440.png") }); await H.keyboard.press("Escape");
  const M = await page(hub, { ...devices["iPhone 13"] }); await M.locator(".fl-card").first().waitFor();
  ok(await M.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "telefonda yatay taşma yok");
  await wait(500); await M.screenshot({ path: join(SHOTS, "8-telefon.png"), fullPage: true });
  ok(errs.length === 0, "sayfa hatası yok" + (errs.length ? ": " + errs.join(" | ") : ""));
} finally { await browser.close(); for (const p of procs) p.kill(); for (const s of servers) s.close(); for (const d of dirs) rmSync(d, { recursive: true, force: true }); }
