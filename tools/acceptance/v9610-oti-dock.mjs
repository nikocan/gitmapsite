// v9.63.0 kabul: tek akış (üst Sohbet/Geliştir sekmesi yok), Oti yan asistanı (aç, çalışmaları gör, konu ayrımı,
// sürükle-yapıştır, küçült), Apple tarzı modül simgeleri; masaüstü + telefon.
// Çalıştır: node tools/acceptance/v9610-oti-dock.mjs  (CDN erişimi yoksa GM_CDN_DIR=npm pack çıktısı klasörü)
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import os from "node:os";
const pw = createRequire(import.meta.url)("playwright");
const REPO = new URL("../..", import.meta.url).pathname, SP = fs.mkdtempSync(path.join(os.tmpdir(), "gm-v9610-")), SHOTS = path.join(REPO, "validation/screens/v9610"), CDN = process.env.GM_CDN_DIR || "";
fs.mkdirSync(SHOTS, { recursive: true });
const ok = (c, m) => { if (!c) { console.error("HATA:", m); process.exitCode = 1 } else console.log("✓", m) };
const srv = spawn("node", ["server/server.mjs"], { cwd: REPO, env: { ...process.env, PORT: "8813", DB_PATH: SP + "/db", SECRET: "x".repeat(40), SITE_URL: "http://localhost:8812", CORS_EXTRA: "http://localhost:8812" }, stdio: "ignore" });
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json", ".webmanifest": "application/json" };
const st = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split("?")[0]); if (p === "/") p = "/index.html"; if (p === "/config.js") { r.writeHead(200, { "content-type": "text/javascript" }); return r.end('window.GMS_CONFIG={api:"http://localhost:8813"}') } fs.readFile(path.join(REPO, p), (e, b) => { if (e) { r.writeHead(404); return r.end() } r.writeHead(200, { "content-type": mime[path.extname(p)] || "application/octet-stream" }); r.end(b) }) }).listen(8812);
await new Promise(r => setTimeout(r, 2500));
const api = async (m, p, b, t) => { const r = await fetch("http://localhost:8813" + p, { method: m, headers: { "content-type": "application/json", ...(t ? { authorization: "Bearer " + t } : {}) }, body: b ? JSON.stringify(b) : undefined }); return [r.status, await r.json()] };
const [, a] = await api("POST", "/api/auth/register", { email: "oti-dock@test.tr", password: "parola1234", termsAccepted: true });
const uid = a.user?.id;
ok(!!a.token && !!uid, "API: test hesabı açıldı");

const browser = await pw.chromium.launch();
const open = async (vp) => {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: vp.width < 600, isMobile: vp.width < 600 });
  if (CDN) await ctx.route(/unpkg\.com/, r => { const u = r.request().url(); const f = u.includes("htm@") ? "htm-3.1.1/package/dist/htm.umd.js" : u.includes("react-dom") ? "react-dom-18.3.1/package/umd/react-dom.production.min.js" : "react-18.3.1/package/umd/react.production.min.js"; r.fulfill({ path: CDN + "/" + f, contentType: "text/javascript" }) });
  await ctx.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
  await ctx.route(/\/api\/ai\/copilot/, r => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ reply: "Restoran rezervasyonu Kozmetik Üretim ERP'den ayrı bir iş. Yeni dalda ya da yeni projede başlatabilirim." }) }));
  const pg = await ctx.newPage(); const errs = []; pg.on("pageerror", e => errs.push(e.message.slice(0, 160)));
  await pg.addInitScript(([t, id]) => {
    localStorage.setItem("gms_tok", JSON.stringify(t)); localStorage.setItem("gms_seenVer", JSON.stringify("999"));
    if (!localStorage.getItem("gms_otiDock")) localStorage.setItem("gms_otiDock", JSON.stringify({ open: false }));
    if (!localStorage.getItem("gms_sessions:" + id)) localStorage.setItem("gms_sessions:" + id, JSON.stringify([
      { key: "s-kozmetik", kind: "dev", projectName: "Kozmetik Üretim ERP", name: "Kozmetik üretimi", prompt: "kozmetik üretimi hammadde stok parti takibi", status: "running", git: { source: "gitmapp", name: "oti/kozmetik-uretim-erp-in5i" }, at: Date.now() - 60000, u: Date.now() },
      { key: "s-koz-2", kind: "dev", projectName: "Kozmetik Üretim ERP", name: "Kozmetik üretimi yapıyorum", status: "done", at: Date.now() - 120000, u: Date.now() - 120000 },
      { key: "s-koz-3", kind: "dev", projectName: "Kozmetik Üretim ERP", name: "Kozmetik üretimi yapıyorum", status: "done", at: Date.now() - 180000, u: Date.now() - 180000 },
      { key: "s-koz-4", kind: "dev", projectName: "Kozmetik Üretim ERP", name: "Kozmetik üretimi yapıyorum", status: "done", at: Date.now() - 240000, u: Date.now() - 240000 },
      { key: "s-bar", kind: "dev", projectName: "Nocturne Bar", name: "Renk kontrastı", prompt: "renk kontrastını güçlendir", status: "done", at: Date.now() - 36 * 60000, u: Date.now() }
    ]));
  }, [a.token, uid]);
  await pg.goto("http://localhost:8812/#studio"); await pg.waitForTimeout(4500);
  if (vp.width > 1000) { const rail = pg.locator(".gm-rail-brand"); if (await rail.count()) { await rail.first().click({ timeout: 3000 }).catch(() => {}); await pg.waitForTimeout(700); } }
  return [ctx, pg, errs];
};

{ // Masaüstü
  const [ctx, pg, errs] = await open({ width: 1440, height: 900 });
  ok(await pg.locator(".gm-top-tab").count() === 0, "1440 üstte Sohbet/Geliştir sekmesi yok (tek akış)");
  ok(await pg.locator(".sv3-mod-ico svg.gm-icon").count() >= 8 && await pg.locator(".gm-app-icon").count() === 0, "1440 sol menü sade simgelerle (renkli zemin + ince çizgi)");
  await pg.screenshot({ path: SHOTS + "/1440-sidebar.png", clip: { x: 0, y: 0, width: 360, height: 900 } });
  ok(await pg.locator(".od-fab").count() === 0, "1440 üst çubukta Oti küresi varken ikinci bir küre çıkmıyor");
  ok(await pg.locator(".thread-dupe-toggle", { hasText: "+2" }).count() === 1, "1440 aynı adlı 3 çalışma tek satırda (+2)");
  await pg.locator(".thread-dupe-toggle").first().click(); await pg.waitForTimeout(300);
  ok(await pg.locator(".thread-dupe").count() === 2, "1440 +2 ile gizlenen çalışmalar açılıyor");
  ok(await pg.locator(".ag-side-new-chat", { hasText: "Yeni çalışma" }).isVisible() && (await pg.locator(".thread-create").count()) === 0, "1440 tek 'Yeni çalışma' düğmesi (alttaki tekrar gizli)");
  const topOrb = pg.locator(".gm-dot-trigger").first();
  ok(/Oti’yi aç/.test(await topOrb.getAttribute("aria-label") || ""), "1440 üst küre Oti'yi açar (sesli aramayı doğrudan başlatmaz)");
  await topOrb.click(); await pg.waitForTimeout(600);
  const panel = pg.locator(".od-panel");
  ok(await panel.isVisible(), "1440 Oti yan penceresi açıldı");
  ok(await pg.locator(".od-work-row", { hasText: "Kozmetik Üretim ERP" }).count() === 1, "1440 çalışmalar listesinde proje + dal");
  await pg.locator(".od-composer textarea").fill("Bir restoran rezervasyon sitesi yapalım");
  await pg.keyboard.press("Enter"); await pg.waitForTimeout(900);
  ok(await pg.locator(".od-route").isVisible(), "1440 farklı konu için karar kartı çıktı");
  ok(await pg.locator(".od-route").getByRole("button", { name: /Yeni proje/ }).isVisible() && await pg.locator(".od-route").getByRole("button", { name: /Sadece konuşalım/ }).isVisible(), "1440 açık proje yokken Yeni proje / Sadece konuşalım seçenekleri");
  ok(await pg.locator(".od-msg.is-assistant", { hasText: "Restoran" }).count() === 1, "1440 Oti yanıt verdi");
  await pg.screenshot({ path: SHOTS + "/1440-oti-dock.png" });
  const hb = await pg.locator(".od-head .od-title").boundingBox();
  await pg.mouse.move(hb.x + 20, hb.y + 10); await pg.mouse.down(); await pg.mouse.move(200, 300, { steps: 8 }); await pg.mouse.up(); await pg.waitForTimeout(700);
  ok(/is-left/.test(await panel.getAttribute("class")), "1440 sürüklenince sol kenara yapıştı");
  await pg.screenshot({ path: SHOTS + "/1440-oti-dock-left.png" });
  await pg.evaluate(() => dispatchEvent(new CustomEvent("gm:dot-live-state", { detail: { ready: true, ringing: false, muted: false, speakerMuted: false, level: .6, elapsed: 75, auroraState: "listening", phaseLabel: "Dinliyorum", voiceModel: "gizli-model-adi" } })));
  await pg.waitForTimeout(400);
  ok(await pg.locator(".od-voice").isVisible(), "1440 sesli görüşme Oti penceresinde (canlı çubuk)");
  ok(/01:15/.test(await pg.locator(".od-voice").innerText()) && !/gizli-model-adi/.test(await pg.locator(".od-panel").innerText()), "1440 süre görünür, model adı görünmez");
  await pg.screenshot({ path: SHOTS + "/1440-oti-voice.png", clip: await pg.locator(".od-panel").boundingBox() });
  await pg.evaluate(() => dispatchEvent(new CustomEvent("gm:dot-live-state", { detail: { ready: false, ringing: false } })));
  await pg.locator(".od-composer textarea").focus(); await pg.keyboard.press("Escape"); await pg.waitForTimeout(400);
  ok(await pg.locator(".od-panel").count() === 0, "1440 Esc ile kapandı");
  ok(errs.length === 0, "1440 sayfa hatası yok " + errs.join(" | "));
  await ctx.close();
}
{ // Telefon
  const [ctx, pg, errs] = await open({ width: 390, height: 844 });
  ok(await pg.locator(".od-fab:visible").count() === 0, "390 yüzen küre istem kutusunun üstüne binmiyor");
  await pg.evaluate(() => dispatchEvent(new CustomEvent("gm:oti-dock", { detail: { open: true } }))); await pg.waitForTimeout(700);
  ok(/is-sheet/.test(await pg.locator(".od-panel").getAttribute("class")), "390 Oti alttan açılan sayfa olarak açıldı");
  ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "390 yatay taşma yok");
  const sendBox = await pg.locator(".od-send").boundingBox();
  ok(sendBox.width >= 36 && sendBox.height >= 36, "390 gönder düğmesi ≥36px");
  await pg.screenshot({ path: SHOTS + "/390-oti-sheet.png" });
  ok(errs.length === 0, "390 sayfa hatası yok " + errs.join(" | "));
  await ctx.close();
}
await browser.close(); srv.kill(); st.close();
