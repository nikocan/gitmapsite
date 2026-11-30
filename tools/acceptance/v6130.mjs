// v6.13 kabul testi: Core agent neye baktığını gösterir — “Neye bakıyor” sekmesi, başlıkta özet, bulguda “Neden görüyorum?”, etkilenen kayıtlar, açılma süresi; masaüstü ve telefon.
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
const SHOTS = join(ROOT, "validation/screens/v6130"); mkdirSync(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp" };
const ok = (c, m) => { console.log((c ? "✔ " : "✘ ") + m); if (!c) process.exitCode = 1; };
const listen = async (s, port = 0) => { s.listen(port, "127.0.0.1"); await once(s, "listening"); return s.address().port; };
const freePort = async () => { const s = http.createServer(); const p = await listen(s); s.close(); await once(s, "close"); return p; };



import { DatabaseSync } from "node:sqlite";
const dir = mkdtempSync(join(tmpdir(), "gitmapp-v6130-")); const apiPort = await freePort(), webPort = await freePort();
const apiBase = "http://127.0.0.1:" + apiPort, webBase = "http://127.0.0.1:" + webPort;
const env = { ...process.env, PORT: String(apiPort), DB_PATH: join(dir, "db"), SECRET: crypto.randomBytes(32).toString("hex"), ADMIN_EMAIL: "y@gitmapp.test", SITE_URL: webBase, CORS_EXTRA: webBase, API_URL: apiBase, GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", CORE_FIRST_SCAN_MS: "3600000" };
const adminPw = execFileSync(process.execPath, [join(ROOT, "server/server.mjs"), "create-admin"], { env, encoding: "utf8" }).match(/Şifre: (\S+)/)[1];
const api = spawn(process.execPath, [join(ROOT, "server/server.mjs")], { env, stdio: ["ignore", "pipe", "inherit"] }); await once(api.stdout, "data");
const web = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/config.js") { res.writeHead(200, { "Content-Type": "text/javascript" }); return res.end(`window.GMS_CONFIG={api:${JSON.stringify(apiBase)}};`); } if (p === "/sw.js") { res.writeHead(404); return res.end(); } if (p.endsWith("/")) p += "index.html"; const f = normalize(join(ROOT, p)); if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": MIME[extname(f)] || "application/octet-stream" }); res.end(readFileSync(f)); });
await listen(web, webPort);
const post = async (path, body, t) => (await fetch(apiBase + "/api/" + path, { method: "POST", headers: { "Content-Type": "application/json", ...(t ? { Authorization: "Bearer " + t } : {}) }, body: JSON.stringify(body) })).json();
const tok = (await post("auth/login", { email: "y@gitmapp.test", password: adminPw })).token;
// Örnek durum: gönderilemeyen e-posta, 2 gündür bekleyen sipariş, bildirilen havale
const sdb = new DatabaseSync(join(dir, "db"));
sdb.exec(`INSERT INTO mail_log(to_addr,kind,subject,status,body,tries) VALUES('a@b.test','dogrulama','Doğrula','hata','x',4);
  INSERT INTO orders(id,created,status,data,brand) VALUES('GM-TEST1',datetime('now','-2 days'),'Yeni talep','{}','Kafe Avlu');
  INSERT INTO payments(id,credits,amount,method,status,notified) VALUES('PAYTEST',100,50000,'havale','pending',datetime('now'));`);
const browser = await chromium.launch(); const errs = [];
const prep = async (p) => { await p.goto(webBase + "/#ana"); await p.evaluate((t) => { for (const [k, v] of Object.entries({ tok: t, seenVer: "999", nrSeen: true, vbarOff: new Date().toDateString(), installSnooze: 9e15, tourDone: true })) localStorage.setItem("gms_" + k, JSON.stringify(v)); }, tok); };
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  ctx.on("page", (pg) => pg.on("pageerror", (e) => errs.push(e.message)));
  const p = await ctx.newPage(); await prep(p);
  await p.goto(webBase + "/#yonetim"); await p.reload();
  const core = p.locator("section.core"); await core.locator("h2", { hasText: "Core agent" }).waitFor({ timeout: 20000 });
  await core.getByRole("button", { name: "Şimdi tara" }).click(); await p.waitForTimeout(800);
  const head = await core.locator(".core-head").innerText();
  ok(/\d+ alanı izliyorum/.test(head) && /sorunsuz/.test(head) && /alan dikkat istiyor/.test(head), "başlıkta izlenen alan özeti: " + head.split("\n").pop());
  const f = core.locator("article.core-f", { hasText: "sipariş 24 saattir" });
  const ft = await f.innerText();
  ok(/GM-TEST1/.test(ft) && /Etkilenen kayıtlar \(1\)/.test(ft), "bulguda etkilenen sipariş numarası görünüyor");
  ok(/açıldı/.test(ft) && !/kez görüldü/.test(ft), "“N. kez görüldü” yerine açılma süresi yazıyor");
  await f.locator("summary", { hasText: "Neden görüyorum?" }).click(); await p.waitForTimeout(200);
  ok(/24 saatten uzun/.test(await f.innerText()) && /Baktığı yer: Siparişler/.test(await f.innerText()), "“Neden görüyorum?” kuralın neye baktığını söylüyor");
  await p.screenshot({ path: join(SHOTS, "1-bulgu-neden-1440.png"), fullPage: true });
  await core.locator(".core-link").click(); await p.waitForTimeout(300);
  const w = core.locator(".core-watch"); await w.waitFor();
  const wt = await w.innerText();
  for (const a of ["Sipariş", "Para", "E-posta", "Yapay zekâ", "Maliyet", "Kullanıcı", "Ürün ve UX", "Sistem"]) ok((await w.textContent()).includes(a), "Neye bakıyor: " + a + " alanı listelendi");
  ok(await w.locator(".core-w-row.bad").count() >= 2 && await w.locator(".core-w-row.ok").count() >= 5, "sorunlu ve sorunsuz alanlar ayrı durumda");
  ok(/Son kontrol: (az önce|\d+ dk önce)/.test(wt), "son kontrol zamanı görünüyor");
  await p.screenshot({ path: join(SHOTS, "2-neye-bakiyor-1440.png"), fullPage: true });
  await w.locator(".core-w-row.bad").first().getByRole("button").click(); await p.waitForTimeout(300);
  ok(await core.locator("article.core-f").count() > 0, "alan satırındaki bulgu düğmesi Yapılacaklar'a götürüyor");
  const m = await browser.newContext({ ...devices["iPhone 13"] }); await m.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const mp = await m.newPage(); mp.on("pageerror", (e) => errs.push(e.message)); await prep(mp); await mp.goto(webBase + "/#yonetim"); await mp.reload();
  await mp.locator("section.core h2").waitFor({ timeout: 40000 }); await mp.locator("section.core").getByRole("tab", { name: "Neye bakıyor" }).click(); await mp.waitForTimeout(400);
  ok(await mp.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "telefonda yatay taşma yok");
  await mp.locator(".core-watch").scrollIntoViewIfNeeded(); await mp.screenshot({ path: join(SHOTS, "3-telefon.png"), fullPage: true });
  ok(errs.length === 0, "sayfa hatası yok" + (errs.length ? ": " + errs.join(" | ") : ""));
} finally { await browser.close(); api.kill(); web.close(); sdb.close(); rmSync(dir, { recursive: true, force: true }); }
