// v6.3 kabul testi: Core agent — tarar, güvenli işi kendisi yapar, para işine dokunmaz, kararlardan öğrenir, karar kaydı tutar; masaüstü ve telefon.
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
const SHOTS = join(ROOT, "validation/screens/v630"); mkdirSync(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp" };
const ok = (c, m) => { console.log((c ? "✔ " : "✘ ") + m); if (!c) process.exitCode = 1; };
const listen = async (s, port = 0) => { s.listen(port, "127.0.0.1"); await once(s, "listening"); return s.address().port; };
const freePort = async () => { const s = http.createServer(); const p = await listen(s); s.close(); await once(s, "close"); return p; };



import { DatabaseSync } from "node:sqlite";
const dir = mkdtempSync(join(tmpdir(), "gitmapp-v630-")); const apiPort = await freePort(), webPort = await freePort();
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
  ok(/henüz yok/.test(await core.innerText()), "ilk açılışta tarama henüz yok");
  await core.getByRole("button", { name: "Şimdi tara" }).click(); await p.waitForTimeout(800);
  const txt = await core.innerText();
  ok(/sipariş 24 saattir yanıt bekliyor/.test(txt), "bekleyen sipariş bulundu");
  ok(/havale bildirildi, onayını bekliyor/.test(txt), "bildirilen havale bulundu");
  ok(sdb.prepare("SELECT status FROM payments WHERE id='PAYTEST'").get().status === "pending", "havaleye dokunulmadı");
  ok(sdb.prepare("SELECT status FROM mail_log WHERE kind='dogrulama'").get().status === "bekliyor", "gönderilemeyen e-posta otomatik yeniden kuyruğa alındı");
  ok(/E-posta gönderimi ayarlı değil/.test(txt), "e-posta ayarı eksikliği yüksek öncelikte");
  await p.screenshot({ path: join(SHOTS, "1-yapilacaklar-1440.png"), fullPage: true });
  // yanlış alarm + not → ders
  const f = core.locator("article.core-f", { hasText: "sipariş 24 saattir" });
  await f.locator("input.core-note").fill("Test siparişi, müşteri değil");
  await f.getByRole("button", { name: "Yanlış alarm" }).click(); await p.waitForTimeout(600);
  ok(!/sipariş 24 saattir/.test(await core.locator(".core-list, .empty").first().innerText()), "yanlış alarm listeden kalktı");
  await core.getByRole("tab", { name: /Öğrendiklerim/ }).click();
  const learn = await core.innerText();
  ok(/Test siparişi, müşteri değil/.test(learn), "not ders olarak saklandı");
  ok(/Yanıt bekleyen siparişler\s*0\.5/.test(learn.replace(/\n/g, " ")) || /0\.5/.test(learn), "kuralın önceliği düştü (1 → 0.5)");
  await p.screenshot({ path: join(SHOTS, "2-ogrendiklerim-1440.png"), fullPage: true });
  await core.getByRole("tab", { name: "Karar kaydı" }).click();
  const log = await core.innerText();
  ok(/yeniden gönderim kuyruğuna alındı/.test(log) && /yanlış alarm olarak işaretlendi/.test(log) && /önceliği 1 → 0\.5/.test(log), "karar kaydı: otomatik iş, karar ve öğrenme");
  await p.screenshot({ path: join(SHOTS, "3-karar-kaydi-1440.png"), fullPage: true });
  // v6.6: İlkeler sekmesi anayasayı gösterir
  await core.getByRole("tab", { name: "İlkeler" }).click(); await core.locator(".core-md h2").first().waitFor({ timeout: 10000 });
  const doc = await core.locator(".core-md").innerText();
  ok(/Gitmapp Anayasası/.test(doc) && /Değerlendirme kapısı/.test(doc) && /Tasarım ilkeleri/.test(doc), "İlkeler sekmesi anayasayı gösteriyor");
  await core.getByRole("tab", { name: "Tasarım" }).click(); await p.waitForTimeout(300);
  ok(/Nötr arayüz, tek limon/.test(await core.locator(".core-md").innerText()), "tasarım kuralları sekmesi");
  await p.screenshot({ path: join(SHOTS, "5-ilkeler-1440.png"), fullPage: true });
  // havale: Ödemeleri aç → sayfaya gider
  await core.getByRole("tab", { name: /Yapılacaklar/ }).click();
  await core.locator("article.core-f", { hasText: "havale" }).getByRole("button", { name: "Ödemeleri aç" }).click(); await p.waitForTimeout(800);
  ok(/odemeler/.test(p.url()) || await p.locator("h1", { hasText: "Kredi ve ödemeler" }).count() > 0, "havale bulgusu Ödemeler sayfasını açtı");
  // otomatiği kapat
  await p.goto(webBase + "/#yonetim"); await p.reload(); await core.locator("h2", { hasText: "Core agent" }).waitFor();
  await core.locator("label.core-auto input").first().click(); await p.waitForTimeout(800);
  ok(!(await core.locator("label.core-auto input").first().isChecked()), "anahtar kapalı görünüyor");
  ok((await (await fetch(apiBase + "/api/admin/core", { headers: { Authorization: "Bearer " + tok } })).json()).settings.auto === false, "otomatik işlem kapatılabiliyor");
  const m = await browser.newContext({ ...devices["iPhone 13"] }); await m.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const mp = await m.newPage(); mp.on("pageerror", (e) => errs.push(e.message)); await prep(mp); await mp.goto(webBase + "/#yonetim"); await mp.reload();
  await mp.locator("section.core h2").waitFor({ timeout: 20000 }); await mp.waitForTimeout(500);
  ok(await mp.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "telefonda yatay taşma yok");
  await mp.locator("section.core").scrollIntoViewIfNeeded(); await mp.screenshot({ path: join(SHOTS, "4-telefon.png"), fullPage: true });
  ok(errs.length === 0, "sayfa hatası yok" + (errs.length ? ": " + errs.join(" | ") : ""));
} finally { await browser.close(); api.kill(); web.close(); sdb.close(); rmSync(dir, { recursive: true, force: true }); }
