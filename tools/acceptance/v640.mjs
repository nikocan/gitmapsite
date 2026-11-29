// v6.4.0 kabul testi: Ajan Merkezi — şablondan ajan, yetiştirme (sürüm, sınav, geri yükleme), çalıştırma raporu, geri bildirim, görevlendirme.
// Çalıştırma: node tools/acceptance/v640.mjs
import http from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SHOTS = join(ROOT, "validation/screens/v640"); mkdirSync(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp" };
const freePort = async () => { const s = http.createServer(); s.listen(0, "127.0.0.1"); await once(s, "listening"); const p = s.address().port; s.close(); await once(s, "close"); return p; };
const ok = (c, m) => { console.log((c ? "✔ " : "✘ ") + m); if (!c) process.exitCode = 1; };
const dir = mkdtempSync(join(tmpdir(), "gitmapp-v640-")); const apiPort = await freePort(), webPort = await freePort();
const apiBase = "http://127.0.0.1:" + apiPort, webBase = "http://127.0.0.1:" + webPort;
const target = http.createServer((req, res) => { if (new URL(req.url, "http://x").pathname === "/") { res.writeHead(200, { "Content-Type": "text/html", Server: "nginx/1.14.0" }); return res.end("<html><head><title>Firma</title></head><body><h1>A</h1><img src=a.png></body></html>"); } res.writeHead(404); res.end(); });
target.listen(0, "127.0.0.1"); await once(target, "listening"); const targetUrl = "http://127.0.0.1:" + target.address().port + "/";
const api = spawn(process.execPath, [join(ROOT, "server/server.mjs")], { env: { ...process.env, PORT: String(apiPort), DB_PATH: join(dir, "db"), SECRET: randomBytes(32).toString("hex"), ADMIN_EMAIL: "y@gitmapp.test", SITE_URL: webBase, CORS_EXTRA: webBase, API_URL: apiBase, GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", AI_KEY: "", CORE_ALLOW_LOCAL: "1" }, stdio: ["ignore", "pipe", "inherit"] }); await once(api.stdout, "data");
const web = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/config.js") { res.writeHead(200, { "Content-Type": "text/javascript" }); return res.end(`window.GMS_CONFIG={api:${JSON.stringify(apiBase)}};`); } if (p === "/sw.js") { res.writeHead(404); return res.end(); } if (p.endsWith("/")) p += "index.html"; const f = normalize(join(ROOT, p)); if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": MIME[extname(f)] || "application/octet-stream" }); res.end(readFileSync(f)); }); web.listen(webPort, "127.0.0.1"); await once(web, "listening");
const browser = await chromium.launch();
const prep = async (p, t) => { await p.goto(webBase + "/#ana"); await p.evaluate((t) => { for (const [k, v] of Object.entries({ tok: t, seenVer: "999", nrSeen: true, vbarOff: true, installSnooze: 9e15, tourDone: true })) localStorage.setItem("gms_" + k, JSON.stringify(v)); }, t); };
try {
  const reg = await (await fetch(apiBase + "/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "hub@gitmapp.test", password: "parola-1234", name: "Hub" }) })).json();
  await fetch(apiBase + "/api/core/sites", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + reg.token }, body: JSON.stringify({ method: "url", url: targetUrl, name: "Firma sitesi" }) });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 2 }); const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(e.message)); page.on("dialog", (d) => d.accept());
  await prep(page, reg.token); await page.goto(webBase + "/#ajanlar"); await page.reload();
  await page.locator(".hub-empty").waitFor({ timeout: 20000 }); ok(true, "boş durum gösteriliyor");
  await page.getByRole("button", { name: "Şablonları gör" }).click(); await page.locator(".hub-tpl").first().waitFor();
  ok(await page.locator(".hub-tpl").count() === 7, "7 ajan şablonu"); await page.screenshot({ path: join(SHOTS, "1-sablonlar.png") });
  await page.locator(".hub-tpl", { hasText: "Güvenlik Ajanı" }).click(); await page.locator(".hub-agent").waitFor();
  ok(/Güvenlik Ajanı/.test(await page.locator(".core-site-title").innerText()) && /v1/.test(await page.locator(".core-site-title").innerText()), "ajan v1 olarak oluşturuldu");

  // Çalıştır → rapor
  await page.getByRole("button", { name: /Güvenlik Ajanı çalışsın/ }).click(); await page.locator(".hub-steps").waitFor();
  await page.locator(".core-md").waitFor({ timeout: 30000 });
  const steps = await page.locator(".hub-steps li").allInnerTexts();
  ok(steps.some((s) => /Tamam[\s\S]*Güvenlik taraması/.test(s)) && steps.some((s) => /Atlandı[\s\S]*Derin[\s\S]*Sahiplik/.test(s)) && steps.some((s) => /Atlandı[\s\S]*bağlayıcısı yok/.test(s)), "rapor adımları: tarama tamam, derin ve sunucu görevleri gerekçeyle atlandı");
  ok(/Kural tabanlı özet/.test(await page.locator(".core-md").innerText()), "yapay zekâsız kural tabanlı özet");
  await page.screenshot({ path: join(SHOTS, "2-rapor.png") });
  await page.getByLabel("Geri bildirim notu").fill("Nginx yapılandırma örneği eksik"); await page.getByRole("button", { name: /Geliştirilmeli/ }).click();
  await page.locator(".ui-dialog").getByRole("button", { name: "Kapat" }).click();
  await page.waitForTimeout(400); ok(/1 olumsuz geri bildirim/.test(await page.locator(".hub-agent").innerText()), "karnede olumsuz geri bildirim sayılıyor");

  // Yetiştir: talimat kısalt → kaydet (v2, puan düşer) → sınav → geri yükle
  await page.getByRole("tab", { name: /Yetiştir/ }).click(); await page.getByLabel("Ajan talimatı").waitFor();
  await page.getByLabel("Ajan talimatı").fill("Kısa talimat"); await page.getByRole("button", { name: "Yeni sürüm olarak kaydet" }).click();
  await page.locator(".hub-issues li").first().waitFor(); ok(/Talimat çok kısa/.test(await page.locator(".hub-issues").innerText()), "yapılandırma denetimi kısa talimatı yakaladı");
  ok(/v2/.test(await page.locator(".core-site-title").innerText()), "yeni sürüm v2");
  await page.getByRole("button", { name: "Sınavı çalıştır" }).click(); await page.waitForTimeout(800);
  ok(/25 kredi/.test(await page.locator("body").innerText()), "sınav bakiyeyi bozmuyor (25 kredi)");
  await page.locator(".hub-vers li", { hasText: "v1" }).getByRole("button", { name: "Geri yükle" }).click(); await page.waitForTimeout(800);
  ok(/v3/.test(await page.locator(".core-site-title").innerText()) && !(await page.locator(".hub-issues").count()), "v1 geri yüklendi (v3), uyarı kalmadı");
  await page.screenshot({ path: join(SHOTS, "3-yetistir.png"), fullPage: false });

  // Görevlendirme
  await page.getByRole("tab", { name: /Görevlendirme/ }).click(); await page.getByLabel("Sıklık").selectOption("haftalik");
  await page.getByRole("button", { name: "Göreve ata" }).click(); await page.locator(".hub-vers li", { hasText: "Firma sitesi" }).waitFor();
  ok(/Her hafta/.test(await page.locator(".hub-vers li").first().innerText()), "haftalık görevlendirme");

  // Liste
  await page.getByRole("button", { name: /Ajanlar/ }).first().click(); await page.locator(".hub-card").first().waitFor();
  ok(/1 çalıştırma[\s\S]*👎 1[\s\S]*1 site/.test(await page.locator(".hub-card").first().innerText()), "ajan kartında karne");
  await page.screenshot({ path: join(SHOTS, "4-liste.png") });
  const m = await browser.newContext({ ...devices["iPhone 13"] }); const mp = await m.newPage(); mp.on("pageerror", (e) => errs.push(e.message));
  await prep(mp, reg.token); await mp.goto(webBase + "/#ajanlar"); await mp.reload(); await mp.locator(".hub-card").first().waitFor({ timeout: 20000 });
  ok(await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1, "telefonda yatay taşma yok"); await mp.screenshot({ path: join(SHOTS, "5-telefon.png") });
  await mp.locator(".hub-card").first().click(); await mp.getByRole("tab", { name: /Yetiştir/ }).click(); await mp.getByLabel("Ajan talimatı").waitFor();
  ok(await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1, "telefonda yetiştirme ekranı taşmıyor");
  ok(!errs.length, "sayfa hatası yok" + (errs.length ? ": " + errs.join(" | ") : ""));
} finally { await browser.close(); api.kill(); web.close(); target.close(); rmSync(dir, { recursive: true, force: true }); }
