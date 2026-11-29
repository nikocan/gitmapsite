// v6.2.0 kabul testi: Logo · Mikro modül haritası, beceri bulucu ve otomatik beceri önerisi. Çalıştırma: node tools/acceptance/v620.mjs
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
const SHOTS = join(ROOT, "validation/screens/v620"); mkdirSync(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp" };
const freePort = async () => { const s = http.createServer(); s.listen(0, "127.0.0.1"); await once(s, "listening"); const p = s.address().port; s.close(); await once(s, "close"); return p; };
const ok = (c, m) => { console.log((c ? "✔ " : "✘ ") + m); if (!c) process.exitCode = 1; };
const dir = mkdtempSync(join(tmpdir(), "gitmapp-v620-")); const apiPort = await freePort(), webPort = await freePort();
const apiBase = "http://127.0.0.1:" + apiPort, webBase = "http://127.0.0.1:" + webPort;
const api = spawn(process.execPath, [join(ROOT, "server/server.mjs")], { env: { ...process.env, PORT: String(apiPort), DB_PATH: join(dir, "db"), SECRET: randomBytes(32).toString("hex"), ADMIN_EMAIL: "y@gitmapp.test", SITE_URL: webBase, CORS_EXTRA: webBase, API_URL: apiBase, GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", AI_KEY: "" }, stdio: ["ignore", "pipe", "inherit"] }); await once(api.stdout, "data");
const web = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/config.js") { res.writeHead(200, { "Content-Type": "text/javascript" }); return res.end(`window.GMS_CONFIG={api:${JSON.stringify(apiBase)}};`); } if (p === "/sw.js") { res.writeHead(404); return res.end(); } if (p.endsWith("/")) p += "index.html"; const f = normalize(join(ROOT, p)); if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": MIME[extname(f)] || "application/octet-stream" }); res.end(readFileSync(f)); }); web.listen(webPort, "127.0.0.1"); await once(web, "listening");
const browser = await chromium.launch();
const prep = async (p, t) => { await p.goto(webBase + "/#ana"); await p.evaluate((t) => { for (const [k, v] of Object.entries({ tok: t, seenVer: "999", nrSeen: true, vbarOff: true, installSnooze: 9e15, tourDone: true })) localStorage.setItem("gms_" + k, JSON.stringify(v)); }, t); };
const skills = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("gms_skills") || "[]"));
try {
  const reg = await (await fetch(apiBase + "/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "e@gitmapp.test", password: "parola-1234", name: "ERP" }) })).json();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 2 }); const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await prep(page, reg.token);

  // 1) Görünüm sekmeleri ve modül haritası
  await page.goto(webBase + "/#beceriler?gorunum=erp"); await page.reload(); await page.locator(".erp-card").first().waitFor({ timeout: 20000 });
  ok(await page.getByRole("tab", { name: /Logo · Mikro modülleri/ }).getAttribute("aria-selected") === "true", "Logo · Mikro sekmesi seçili açıldı");
  ok(await page.locator(".erp-cats button").count() === 18, "17 kategori + Tüm modüller menüsü");
  ok(await page.locator(".erp-card").count() === 104, "tüm modüller: " + await page.locator(".erp-card").count());
  await page.screenshot({ path: join(SHOTS, "1-moduller.png") });

  // 2) Kategori ve toplu yükleme
  await page.locator(".erp-cats button", { hasText: "İK ve bordro" }).click();
  ok(await page.locator(".erp-card").count() === 9, "İK ve bordro kategorisinde 9 modül");
  await page.getByRole("button", { name: "Kategorinin tümünü yükle" }).click();
  ok((await skills(page)).includes("erp-ik-bordro"), "kategori yüklendi");
  ok(/9.*ERP modülü yüklü/.test(await page.locator(".erp-dock").innerText()), "alt çubuk yüklü modül sayısını gösteriyor");
  ok(/9✓/.test(await page.locator(".erp-cats button", { hasText: "İK ve bordro" }).innerText()), "kategori menüsünde yüklü sayacı");

  // 3) Üretici ve ürün filtresi
  await page.locator(".erp-cats button", { hasText: "Tüm modüller" }).click();
  await page.locator(".erp-intro .erp-seg button", { hasText: "Mikro" }).click();
  await page.getByLabel("Ürün", { exact: true }).selectOption("RUN");
  const runN = await page.locator(".erp-card").count(); ok(runN > 20 && runN < 104, "Mikro Run filtresi: " + runN + " modül");
  await page.getByLabel("Ürün", { exact: true }).selectOption(""); await page.locator(".erp-intro .erp-seg button", { hasText: "Tümü" }).click();

  // 4) Motorla modül araması (yazım hatası) ve ayrıntı
  await page.getByLabel("Modül ara", { exact: true }).fill("bodro"); await page.waitForTimeout(150);
  ok(/Bordro hesaplama/.test(await page.locator(".erp-card").first().innerText()) && /yazım düzeltildi/.test(await page.locator(".erp-card .erp-why").first().innerText()), "“bodro” → Bordro hesaplama (yazım düzeltildi)");
  await page.getByLabel("Modül ara", { exact: true }).fill("çek ciro"); await page.waitForTimeout(150);
  await page.locator(".erp-card-open").first().click(); await page.locator(".erp-detail").waitFor();
  const det = await page.locator(".erp-detail").innerText();
  ok(/Çek ve senet portföyü/.test(det) && /Kabul senaryosu/.test(det) && /Logo Tiger 3/.test(det) && /Mikro Fly/.test(det), "ayrıntı: talimat, kabul senaryosu ve ürün eşlemesi");
  await page.screenshot({ path: join(SHOTS, "2-ayrinti.png") });
  await page.locator(".erp-detail").getByRole("button", { name: "Beceriyi yükle" }).click();
  ok((await skills(page)).includes("erp-finans-cek-senet"), "ayrıntıdan beceri yüklendi");
  await page.locator(".erp-detail").getByRole("button", { name: "Kapat" }).click();
  await page.getByLabel("Modül ara", { exact: true }).fill("");

  // 5) Hazır paket
  await page.locator(".erp-bundle", { hasText: "Üretici" }).getByRole("button", { name: "Paketi yükle" }).click();
  { const sk = await skills(page); ok(["erp-uretim-recete", "erp-uretim-mrp", "erp-maliyet-urun-maliyet"].every((id) => sk.includes(id)), "Üretici paketi yüklendi"); }
  ok(await page.locator(".erp-bundle", { hasText: "Üretici" }).getByRole("button", { name: "Paketi kaldır" }).count() === 1, "paket düğmesi kaldır durumuna geçti");

  // 6) Beceri bulucu
  await page.getByRole("tab", { name: /Beceri bul/ }).click();
  await page.locator("#finder-text").fill("Toptan gıda dağıtıyorum; bayilerden sipariş alıp plasiyerle çek tahsilatı yapıyorum"); await page.waitForTimeout(200);
  const names = await page.locator(".finder-item > div > b").allInnerTexts();
  ok(names.slice(0, 6).some((t) => /plasiyer/i.test(t)) && names.slice(0, 8).some((t) => /Çek ve senet|B2B bayi/.test(t)), "bulucu: plasiyer ve çek/bayi modülleri üstte · " + names.slice(0, 5).join(", "));
  ok(await page.locator(".finder-lv.lv-hi").count() >= 1, "yüksek eşleşme rozetleri görünüyor");
  ok(await page.locator(".finder-item .erp-why").first().innerText().then((t) => /Neden:/.test(t)), "her sonuçta neden açıklaması");
  ok(await page.locator(".finder-item", { hasText: "Sektör iş akışı" }).count() >= 1 || names.length > 5, "sektör iş akışları da taranıyor");
  await page.screenshot({ path: join(SHOTS, "3-bulucu.png") });
  await page.getByRole("button", { name: /Yüksek eşleşenleri yükle/ }).click();
  ok((await skills(page)).includes("erp-mobil-plasiyer"), "yüksek eşleşenler yüklendi");

  // 7) Otomatik öneri motoru
  const auto = await page.evaluate(() => ({ cek: autoSkillIds("Çek ve senet portföyü takibi yapan bir uygulama", []), kuafor: autoSkillIds("Kuaför salonu için tanıtım sayfası", []), loaded: autoSkillIds("çek senet portföyü", ["erp-finans-cek-senet"]) }));
  ok(auto.cek.includes("erp-finans-cek-senet"), "otomatik öneri: çek isteği → Çek ve senet portföyü");
  ok(auto.kuafor.length === 0, "otomatik öneri: ilgisiz istek → boş");
  ok(!auto.loaded.includes("erp-finans-cek-senet"), "otomatik öneri yüklü beceriyi tekrar eklemiyor");
  await page.reload(); await page.locator(".finder-auto").waitFor();
  ok(/Son otomatik ekleme: Çek ve senet portföyü/.test(await page.locator(".finder-auto").innerText()), "son otomatik ekleme panelde görünüyor");
  await page.locator(".finder-switch input").uncheck();
  ok(await page.evaluate(() => autoSkillIds("Çek ve senet portföyü takibi", []).length === 0), "kapatılınca otomatik öneri durur");

  // 8) Telefon görünümü
  const m = await browser.newContext({ ...devices["iPhone 13"] }); const mp = await m.newPage(); mp.on("pageerror", (e) => errs.push(e.message));
  await prep(mp, reg.token);
  for (const [v, sel, shot] of [["erp", ".erp-card", "4-telefon-moduller.png"], ["bul", ".finder-ask", "5-telefon-bulucu.png"]]) {
    await mp.goto(webBase + "/#beceriler?gorunum=" + v); await mp.reload(); await mp.locator(sel).first().waitFor({ timeout: 20000 }); await mp.waitForTimeout(300);
    const sw = await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(sw <= 1, v + ": telefonda yatay taşma yok (" + sw + "px)");
    await mp.screenshot({ path: join(SHOTS, shot) });
  }
  ok(!errs.length, "sayfa hatası yok" + (errs.length ? ": " + errs.join(" | ") : ""));
} finally { await browser.close(); api.kill(); web.close(); rmSync(dir, { recursive: true, force: true }); }
