// v6.15 kabul testi: Geliştirme modu — Ajan filosu › ajan › Geliştirme sekmesi: depo seçilir (geliştirme modu açılır),
// oturumlar durumuyla görünür; telefonda taşma yok.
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
const SHOTS = join(ROOT, "validation/screens/v6150"); mkdirSync(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp" };
const ok = (c, m) => { console.log((c ? "✔ " : "✘ ") + m); if (!c) process.exitCode = 1; };
const listen = async (s, port = 0) => { s.listen(port, "127.0.0.1"); await once(s, "listening"); return s.address().port; };
const freePort = async () => { const s = http.createServer(); const p = await listen(s); s.close(); await once(s, "close"); return p; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const procs = [], servers = [], dirs = [];
async function stack(tag) {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-v6150-" + tag + "-")); dirs.push(dir);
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
{ const s = new DatabaseSync(hub.db); s.exec(`INSERT INTO agent_projects(id,owner_id,repo,branch,title,test_check,deploy_workflow) VALUES('pE','x','nikocan/eczab2b','main','EczaB2B','verify','deploy-vps.yml');
  INSERT INTO agent_sessions(id,project_id,source,title,page,branch,pr_number,pr_url,flags,status,updated) VALUES('s1','pE','filo:${made.agent.id}','Sipariş listesine ilaç adıyla arama ekle','/sales','gitmapp-agent/x',412,'https://github.com/nikocan/eczab2b/pull/412','["veritabani"]','yayinda',datetime('now','-2 hours'));`); s.close(); }
const browser = await chromium.launch(); const errs = [];
const page = async (st, opts = { viewport: { width: 1440, height: 900 } }) => {
  const ctx = await browser.newContext(opts); await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(st.webBase + "/#ana"); await p.evaluate((t) => { for (const [k, v] of Object.entries({ tok: t, seenVer: "999", nrSeen: true, vbarOff: new Date().toDateString(), installSnooze: 9e15, tourDone: true })) localStorage.setItem("gms_" + k, JSON.stringify(v)); }, st.tok);
  await p.goto(st.webBase + "/#filo"); await p.reload(); await p.locator("h1", { hasText: "Ajan filosu" }).waitFor({ timeout: 40000 }); return p;
};
try {
  const H = await page(hub);
  await H.locator(".fl-card", { hasText: "EczaB2B" }).click(); await H.locator("#fl-dh").waitFor();
  await H.getByRole("tab", { name: /Geliştirme/ }).click();
  const sel = H.getByLabel("Geliştirilecek depo"); await sel.waitFor();
  ok(await sel.inputValue() === "", "geliştirme modu başta kapalı");
  ok(/Ajan kendisi yayına almaz/.test(await H.locator(".fl-dev").innerText()), "kurallar sade dille anlatılıyor");
  await sel.selectOption("pE"); await H.waitForTimeout(800);
  ok(await sel.inputValue() === "pE", "depo seçildi, geliştirme modu açık");
  const t = await H.locator(".fl-detail").innerText();
  ok(/Sipariş listesine ilaç adıyla arama ekle/.test(t) && /Yayında/.test(t) && /PR #412/.test(t) && /Veritabanı değişikliği/.test(t), "oturum durumu, PR ve uyarısıyla görünüyor");
  const d = await H_("GET", "admin/fleet/agents/" + made.agent.id);
  ok(d.dev.project?.repo === "nikocan/eczab2b" && d.events.some((e) => /Geliştirme modu açıldı/.test(e.text)), "sunucuda ajan projeye bağlandı ve olay kaydı düştü");
  const r = await fetch(hub.apiBase + "/api/fleet/dev", { headers: { Authorization: "Bearer " + made.token } });
  ok(r.status === 200 && (await r.json()).sessions.length === 1, "ajan kendi anahtarıyla geliştirme alanını görüyor");
  await H.waitForTimeout(400); await H.screenshot({ path: join(SHOTS, "1-gelistirme-1440.png"), fullPage: true });
  const M = await page(hub, { ...devices["iPhone 13"] }); await M.locator(".fl-card", { hasText: "EczaB2B" }).click(); await M.getByRole("tab", { name: /Geliştirme/ }).click(); await M.waitForTimeout(500);
  ok(await M.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "telefonda yatay taşma yok");
  await M.screenshot({ path: join(SHOTS, "2-telefon.png"), fullPage: true });
  ok(errs.length === 0, "sayfa hatası yok" + (errs.length ? ": " + errs.join(" | ") : ""));
} finally { await browser.close(); for (const p of procs) p.kill(); for (const s of servers) s.close(); for (const d of dirs) rmSync(d, { recursive: true, force: true }); }
