// v6.5.0 kabul testi: Raporlar ve çıktılar — yetkili onayı, dönem raporu, önizleme ve gönderim, dil modelleri sekmesi, çalıştırma teknik bilgileri.
// Çalıştırma: node tools/acceptance/v650.mjs
import http from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, mkdirSync, readFileSync, readdirSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SHOTS = join(ROOT, "validation/screens/v650"); mkdirSync(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp" };
const freePort = async () => { const s = http.createServer(); s.listen(0, "127.0.0.1"); await once(s, "listening"); const p = s.address().port; s.close(); await once(s, "close"); return p; };
const ok = (c, m) => { console.log((c ? "✔ " : "✘ ") + m); if (!c) process.exitCode = 1; };
const dir = mkdtempSync(join(tmpdir(), "gitmapp-v650-")); const outbox = join(dir, "outbox"); const apiPort = await freePort(), webPort = await freePort();
const apiBase = "http://127.0.0.1:" + apiPort, webBase = "http://127.0.0.1:" + webPort;
const mails = () => { try { return readdirSync(outbox).sort().map((f) => JSON.parse(readFileSync(join(outbox, f), "utf8"))); } catch { return []; } };
const target = http.createServer((req, res) => { res.writeHead(new URL(req.url, "http://x").pathname === "/" ? 200 : 404, { "Content-Type": "text/html", Server: "Apache/2.4.29" }); res.end("<html><head><title>Firma</title></head><body><h1>x</h1></body></html>"); });
target.listen(0, "127.0.0.1"); await once(target, "listening"); const targetUrl = "http://127.0.0.1:" + target.address().port + "/";
const api = spawn(process.execPath, [join(ROOT, "server/server.mjs")], { env: { ...process.env, PORT: String(apiPort), DB_PATH: join(dir, "db"), SECRET: randomBytes(32).toString("hex"), ADMIN_EMAIL: "y@gitmapp.test", SITE_URL: webBase, CORS_EXTRA: webBase, API_URL: apiBase, GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", AI_KEY: "", CORE_ALLOW_LOCAL: "1", MAIL_OUTBOX_DIR: outbox }, stdio: ["ignore", "pipe", "inherit"] }); await once(api.stdout, "data");
const web = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/config.js") { res.writeHead(200, { "Content-Type": "text/javascript" }); return res.end(`window.GMS_CONFIG={api:${JSON.stringify(apiBase)}};`); } if (p === "/sw.js") { res.writeHead(404); return res.end(); } if (p.endsWith("/")) p += "index.html"; const f = normalize(join(ROOT, p)); if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": MIME[extname(f)] || "application/octet-stream" }); res.end(readFileSync(f)); }); web.listen(webPort, "127.0.0.1"); await once(web, "listening");
const browser = await chromium.launch();
const prep = async (p, t) => { await p.goto(webBase + "/#ana"); await p.evaluate((t) => { for (const [k, v] of Object.entries({ tok: t, seenVer: "999", nrSeen: true, vbarOff: true, installSnooze: 9e15, tourDone: true })) localStorage.setItem("gms_" + k, JSON.stringify(v)); }, t); };
const call = async (m, p, body, tok) => (await fetch(apiBase + p, { method: m, headers: { "Content-Type": "application/json", Authorization: "Bearer " + tok }, body: body ? JSON.stringify(body) : undefined })).json();
try {
  const reg = await (await fetch(apiBase + "/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "rapor@gitmapp.test", password: "parola-1234", name: "Rapor Sahibi" }) })).json();
  const site = (await call("POST", "/api/core/sites", { method: "url", url: targetUrl, name: "Firma sitesi" }, reg.token)).site;
  const ag = (await call("POST", "/api/hub/agents", { template: "sentinel" }, reg.token)).agent;
  const runId = (await call("POST", `/api/hub/agents/${ag.id}/run`, { siteId: site.id }, reg.token)).run;
  for (let i = 0; i < 40; i++) { if ((await call("GET", "/api/hub/runs/" + runId, null, reg.token)).run.status !== "calisiyor") break; await new Promise((r) => setTimeout(r, 300)); }
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 2 }); const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(e.message)); page.on("dialog", (d) => d.accept());
  await prep(page, reg.token); await page.goto(webBase + "/#raporlar"); await page.reload();
  await page.locator(".rep .hub-empty").waitFor({ timeout: 20000 }); ok(true, "boş rapor listesi");

  // Yetkili ekle → onay bekliyor → e-postadaki bağlantıyla onay
  await page.getByRole("tab", { name: "Yetkililer" }).click();
  await page.locator(".core-form input").nth(0).fill("Mehmet BT"); await page.locator(".core-form input[type=email]").fill("bt@firma.test");
  await page.getByRole("button", { name: "Ekle ve onay iste" }).click(); await page.locator(".hub-vers li", { hasText: "bt@firma.test" }).waitFor();
  ok(/Onay bekliyor/.test(await page.locator(".hub-vers li").first().innerText()), "yeni yetkili onay bekliyor");
  await page.waitForTimeout(300); const conf = mails().find((m) => m.to === "bt@firma.test"); ok(!!conf, "onay e-postası gönderildi");
  await fetch(apiBase + conf.text.match(/\/api\/reports\/confirm\/[\w-]+/)[0]);
  await page.getByRole("tab", { name: "Raporlar", exact: true }).click(); await page.getByRole("tab", { name: "Yetkililer" }).click(); await page.reload();
  await page.locator(".hub-vers li .core-badge.ok").waitFor({ timeout: 10000 }); ok(true, "yetkili onaylandı");
  await page.screenshot({ path: join(SHOTS, "1-yetkililer.png") });

  // Dönem raporu → önizleme → gönder
  await page.getByRole("tab", { name: "Yeni rapor" }).click(); await page.getByRole("button", { name: "Raporu oluştur" }).click();
  await page.locator(".rep-frame").waitFor({ timeout: 15000 });
  const frame = page.frameLocator(".rep-frame"); await frame.locator("h1").waitFor();
  const txt = await frame.locator("body").innerText();
  ok(["Siteler ve puanlar", "Açık bulgular", "Ajan çalıştırmaları", "Sunucuya müdahaleler", "Kullanılan dil modelleri", "Yöntem, çalışma biçimi"].every((s) => txt.includes(s)), "raporda tüm bölümler var");
  ok(/Güvenlik Ajanı/.test(txt) && /Kural tabanlı/.test(txt), "ajan çalıştırması ve model bilgisi raporda");
  await page.screenshot({ path: join(SHOTS, "2-rapor.png") });
  await page.locator(".rep-recs label").first().click(); await page.getByRole("button", { name: /1 yetkiliye gönder/ }).click();
  await page.locator(".rep-send p", { hasText: "Gönderim geçmişi" }).waitFor({ timeout: 10000 });
  ok(mails().some((m) => m.to === "bt@firma.test" && m.subject.startsWith("Gitmapp raporu")), "rapor e-postayla gönderildi");
  await page.locator(".ui-dialog").getByRole("button", { name: "Kapat" }).click();
  ok(await page.locator(".rep-item").count() === 1, "rapor listede");

  // Dil modelleri ve müdahaleler
  await page.getByRole("tab", { name: /Dil modelleri/ }).click(); await page.locator(".rep-kpis").waitFor();
  const mt = await page.locator(".rep").innerText();
  ok(/1\s*ajan çalıştırması/.test(mt) && /dil modeli çağrısı yok/.test(mt) && /Güvenlik Ajanı/.test(mt) && /Bu dönemde sunucuda değişiklik yapılmadı/.test(mt), "model kullanımı, çalışma biçimi ve müdahaleler sekmesi");
  await page.screenshot({ path: join(SHOTS, "3-modeller.png") });

  // Ajan Merkezi: teknik bilgiler + rapor oluştur
  await page.goto(webBase + "/#ajanlar?ajan=" + ag.id); await page.reload(); await page.locator(".core-hist li").first().waitFor({ timeout: 20000 });
  await page.locator(".core-hist .core-find-t").first().click(); await page.locator(".hub-tech").waitFor();
  const tech = await page.locator(".hub-tech").innerText(); ok(/Kullanılmadı \(kural tabanlı\)/.test(tech) && /Salt okunur/.test(tech) && /v1/.test(tech), "çalıştırmada teknik bilgiler");
  const [pop] = await Promise.all([ctx.waitForEvent("page"), page.getByRole("button", { name: "Rapor oluştur" }).click()]);
  await pop.waitForLoadState(); ok(/Yapılan işler/.test(await pop.locator("body").innerText()), "çalıştırma raporu paylaşım bağlantısında açıldı");
  await page.screenshot({ path: join(SHOTS, "4-teknik.png") });

  const m = await browser.newContext({ ...devices["iPhone 13"] }); const mp = await m.newPage(); mp.on("pageerror", (e) => errs.push(e.message));
  await prep(mp, reg.token); await mp.goto(webBase + "/#raporlar"); await mp.reload(); await mp.locator(".rep-item").first().waitFor({ timeout: 20000 });
  ok(await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1, "telefonda yatay taşma yok"); await mp.screenshot({ path: join(SHOTS, "5-telefon.png") });
  ok(!errs.length, "sayfa hatası yok" + (errs.length ? ": " + errs.join(" | ") : ""));
} finally { await browser.close(); api.kill(); web.close(); target.close(); rmSync(dir, { recursive: true, force: true }); }
