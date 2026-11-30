// v6.16 kabul testi: Proje yetkileri — ajan yetki ister, filo kartında görünür; Yetkiler sekmesinde profil, kipler,
// risk 4 yetkide “Açık” yok; istek notla onaylanır ve yetki değişir; her olay kayıtta; telefonda taşma yok.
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
const SHOTS = join(ROOT, "validation/screens/v6160"); mkdirSync(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp" };
const ok = (c, m) => { console.log((c ? "✔ " : "✘ ") + m); if (!c) process.exitCode = 1; };
const listen = async (s, port = 0) => { s.listen(port, "127.0.0.1"); await once(s, "listening"); return s.address().port; };
const freePort = async () => { const s = http.createServer(); const p = await listen(s); s.close(); await once(s, "close"); return p; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const procs = [], servers = [], dirs = [];
async function stack(tag) {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-v6160-" + tag + "-")); dirs.push(dir);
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
const hub = await stack("merkez");
const H_ = async (m, p, b) => (await fetch(hub.apiBase + "/api/" + p, { method: m, headers: { "Content-Type": "application/json", Authorization: "Bearer " + hub.tok }, body: b ? JSON.stringify(b) : undefined })).json();
const made = await H_("POST", "admin/fleet/agents", { name: "EczaB2B", env: "musteri" });
{ const s = new DatabaseSync(hub.db); s.exec(`INSERT INTO agent_projects(id,owner_id,repo,branch,title,test_check,deploy_workflow) VALUES('pE','x','nikocan/eczab2b','main','EczaB2B','verify','deploy-vps.yml');`); s.close(); }
const browser = await chromium.launch(); const errs = [];
const page = async (st, opts = { viewport: { width: 1440, height: 900 } }) => {
  const ctx = await browser.newContext(opts); await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(st.webBase + "/#ana"); await p.evaluate((t) => { for (const [k, v] of Object.entries({ tok: t, seenVer: "999", nrSeen: true, vbarOff: new Date().toDateString(), installSnooze: 9e15, tourDone: true })) localStorage.setItem("gms_" + k, JSON.stringify(v)); }, st.tok);
  await p.goto(st.webBase + "/#filo"); await p.reload(); await p.locator("h1", { hasText: "Ajan filosu" }).waitFor({ timeout: 90000 }); return p;
};
try {
  await H_("PUT", "admin/fleet/agents/" + made.agent.id, { devProject: "pE" });
  const rq = await (await fetch(hub.apiBase + "/api/fleet/permissions/request", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + made.token }, body: JSON.stringify({ cap: "gelistir.is_akisi", reason: "Ekran görüntüsü iş akışıyla önizleme almak istiyorum" }) })).json();
  ok(rq.status === "bekliyor", "ajan kendi anahtarıyla yetki istedi");
  const H = await page(hub);
  const card = H.locator(".fl-card", { hasText: "EczaB2B" });
  ok(/1 istek kararını bekliyor/.test(await card.innerText()), "filo kartında bekleyen istek görünüyor");
  ok(/Karar bekleyen istek/.test(await H.locator(".core-stats").innerText()), "özet sayılarda bekleyen istek");
  await card.click(); await H.getByRole("tab", { name: /Yetkiler/ }).click();
  const perms = H.locator(".fl-perms"); await perms.waitFor();
  const pt = await perms.innerText();
  ok(/Ekran görüntüsü iş akışıyla önizleme/.test(pt) && /Karar bekleyen istekler \(1\)/.test(pt), "istek gerekçesiyle listede");
  ok(await H.getByLabel("Kod değişikliğini yayına alma kipi").inputValue() === "ask", "Geliştirici profili: kod yayını merkez onayıyla");
  const dbOpts = await H.getByLabel("Veritabanı değişikliğini yayına alma kipi").locator("option").allInnerTexts();
  ok(!dbOpts.includes("Açık") && dbOpts.includes("Merkez onayıyla"), "risk 4 yetkide “Açık” seçeneği yok");
  await H.waitForTimeout(300); await H.screenshot({ path: join(SHOTS, "1-yetkiler-1440.png"), fullPage: true });
  await perms.getByLabel("Karar notu").fill("Yalnız önizleme için"); await perms.getByRole("button", { name: "Onayla" }).click(); await H.waitForTimeout(800);
  ok(await H.getByLabel("Sunucu iş akışı çalıştırma kipi").inputValue() === "ask" || await H.getByLabel("Sunucu iş akışı çalıştırma kipi").inputValue() === "on", "onaylanınca yetki açıldı");
  ok(!/Karar bekleyen istekler/.test(await perms.innerText()) && /Geçmiş istekler \(1\)/.test(await perms.innerText()), "istek geçmişe taşındı");
  await H.getByLabel("Geliştirme isteği gönderme kipi").selectOption("off"); await H.waitForTimeout(700);
  const r = await fetch(hub.apiBase + "/api/fleet/dev/sessions", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + made.token }, body: JSON.stringify({ text: "Sipariş listesine arama ekle lütfen" }) });
  ok(r.status === 403, "kapatılan yetkiyle istek reddedildi (403)");
  await H.getByRole("tab", { name: /Olaylar/ }).click(); await H.waitForTimeout(600);
  const ev = await H.locator(".fl-detail").innerText();
  ok(/Yetki istendi: Sunucu iş akışı/.test(ev) && /Onaylandı: Sunucu iş akışı.*Not: Yalnız önizleme için/.test(ev) && /Yetki yok: Geliştirme isteği gönderme/.test(ev), "istek, onay ve ret olayları kayıtta");
  await H.getByRole("tab", { name: /Yetkiler/ }).click(); await H.waitForTimeout(500); await H.screenshot({ path: join(SHOTS, "2-onay-sonrasi-1440.png"), fullPage: true });
  const M = await page(hub, { ...devices["iPhone 13"] }); await M.locator(".fl-card", { hasText: "EczaB2B" }).click(); await M.getByRole("tab", { name: /Yetkiler/ }).click(); await M.waitForTimeout(500);
  ok(await M.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "telefonda yatay taşma yok");
  await M.screenshot({ path: join(SHOTS, "3-telefon.png"), fullPage: true });
  ok(errs.length === 0, "sayfa hatası yok" + (errs.length ? ": " + errs.join(" | ") : ""));
} finally { await browser.close(); for (const p of procs) p.kill(); for (const s of servers) s.close(); for (const d of dirs) rmSync(d, { recursive: true, force: true }); }
