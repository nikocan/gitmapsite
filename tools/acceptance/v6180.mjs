// v6.18 kabul testi: Uygulama sekmesi (kimlik, özellikler, canlı sayfa çerçevesi), geliştirmeyi izleme (aşamalar, adımlar,
// tekrar oynat), notlar (uygulamadan ve merkezden), telefonda taşma yok.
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
const SHOTS = join(ROOT, "validation/screens/v6180"); mkdirSync(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp" };
const ok = (c, m) => { console.log((c ? "✔ " : "✘ ") + m); if (!c) process.exitCode = 1; };
const listen = async (s, port = 0) => { s.listen(port, "127.0.0.1"); await once(s, "listening"); return s.address().port; };
const freePort = async () => { const s = http.createServer(); const p = await listen(s); s.close(); await once(s, "close"); return p; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const procs = [], servers = [], dirs = [];
async function stack(tag) {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-v6180-" + tag + "-")); dirs.push(dir);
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
  // uygulama kendini tanıtır (canlı adres olarak test web sunucusu)
  const rep = await (await fetch(hub.apiBase + "/api/fleet/report", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + made.token }, body: JSON.stringify({ counts: { open: 0 }, rules: [], interval: 120, version: "8e4d352", app: { name: "EczaB2B", url: hub.webBase, assistant: "Oti Yönetim", stack: "TanStack Start · Supabase · VPS", version: "8e4d352", features: [{ name: "Sipariş ve kargo", desc: "Satın alma, satış, kargo takibi" }, { name: "Fatura", desc: "e-Fatura, iade" }, "Oti asistanı"] } }) })).json();
  ok(rep.ok, "uygulama kendini tanıtan sinyali gönderdi");
  { const s = new DatabaseSync(hub.db); const ev = JSON.stringify([{ t: "step", kind: "read", text: "nikocan/eczab2b deposu tarandı: 2140 dosya" }, { t: "say", text: "Satışlar sayfasını okuyorum" }, { t: "step", kind: "read", text: "Okundu: src/routes/_authenticated/sales.tsx" }, { t: "step", kind: "write", text: "Düzenlendi: src/components/sales/SalesList.tsx" }, { t: "step", kind: "pr", text: "PR #412 açıldı: Satış listesine ilaç adıyla arama" }, { t: "pr", number: 412, url: "https://github.com/nikocan/eczab2b/pull/412", summary: "Arama kutusu eklendi." }, { t: "step", kind: "ci", text: "Testler geçti (verify)" }]);
    s.exec(`INSERT INTO agent_sessions(id,project_id,source,title,page,branch,pr_number,pr_url,files,flags,status) VALUES('s1','pE','filo:${made.agent.id}','Satış listesine ilaç adıyla arama','/kurallar','gitmapp-agent/x',412,'https://github.com/nikocan/eczab2b/pull/412','[{"path":"src/components/sales/SalesList.tsx","status":"modified"}]','[]','acik');
      INSERT INTO agent_session_notes(session_id,author,by,text) VALUES('s1','uygulama','','Mobilde arama kutusu tek satır olsun');`);
    s.prepare("INSERT INTO agent_runs(id,project_id,owner_id,task,source,status,session_id,events,result) VALUES('r1','pE','x','Satış listesine ilaç adıyla arama ekle','filo','done','s1',?,?)").run(ev, JSON.stringify({ status: "pr_ready", pr: { number: 412 } })); s.close(); }
  const H = await page(hub);
  await H.locator(".fl-card", { hasText: "EczaB2B" }).click(); await H.getByRole("tab", { name: "Uygulama" }).click();
  const app = H.locator(".fl-app"); await app.waitFor();
  const at = await app.innerText();
  ok(/Oti Yönetim/.test(at) && /TanStack Start/.test(at) && /Sipariş ve kargo/.test(at) && /e-Fatura, iade/.test(at) && /nikocan\/eczab2b/.test(at), "kimlik kartı: asistan, teknoloji, özellikler, depo");
  const fr = H.locator('iframe[title="Uygulamanın canlı sayfası"]'); await fr.waitFor();
  ok((await fr.getAttribute("src")).startsWith(hub.webBase), "canlı sayfa çerçevesi uygulamanın adresini açıyor");
  await H.getByRole("button", { name: "Telefon" }).first().click(); ok(await H.locator(".fl-frame.phone").count() === 1, "telefon genişliğine geçiliyor");
  await H.waitForTimeout(1500); await H.screenshot({ path: join(SHOTS, "1-uygulama-1440.png"), fullPage: true });
  await H.getByRole("tab", { name: /Geliştirme/ }).click(); await H.getByRole("button", { name: "Satış listesine ilaç adıyla arama" }).click();
  const ss = H.locator(".fl-sess"); await ss.waitFor();
  const st = await ss.innerText();
  ok(/Yayına hazır/.test(st) && /Düzenlendi: src\/components\/sales\/SalesList.tsx/.test(st) && /PR #412/.test(st), "oturum: durum, adımlar ve PR görünüyor");
  ok(await H.locator('.fl-stages li[aria-current="step"]').innerText() === "Yayına hazır", "aşama çizgisi doğru aşamada");
  ok(/Mobilde arama kutusu tek satır olsun/.test(st) && /Uygulama yöneticisi/.test(st), "uygulamadan bırakılan not merkezde görünüyor");
  ok((await H.locator('.fl-sess iframe').getAttribute("src")).endsWith("/kurallar"), "canlı sayfa, üzerinde çalışılan sayfayı açıyor");
  await H.getByRole("button", { name: "Tekrar oynat" }).click(); await H.waitForTimeout(300);
  const mid = await H.locator(".fl-steps li").count(); await H.waitForTimeout(3500); const end = await H.locator(".fl-steps li").count();
  ok(mid < end && end === 6, "tekrar oynat adımları sırayla gösteriyor (" + mid + " → " + end + ")");
  await H.getByLabel("Not", { exact: true }).fill("Sürüm notunu da ekle"); await H.getByRole("button", { name: "Not ekle" }).click(); await H.waitForTimeout(700);
  ok(/Merkez · Yönetici Sürüm notunu da ekle/.test((await ss.innerText()).replace(/\s+/g, " ")), "merkez notu eklendi");
  ok(await H.getByLabel("Ajanı yönlendir").count() === 1 && await H.getByRole("button", { name: "Yönlendir" }).isDisabled(), "yönlendirme alanı var, boşken düğme kapalı");
  await H.waitForTimeout(1200); await H.screenshot({ path: join(SHOTS, "2-gelistirme-izle-1440.png"), fullPage: true });
  const d = await H_("GET", "admin/fleet/agents/" + made.agent.id);
  ok(d.events.some((e) => /Merkez notu \(.*\): Sürüm notunu/.test(e.text)), "not olay kaydına düştü");
  const M = await page(hub, { ...devices["iPhone 13"] }); await M.locator(".fl-card", { hasText: "EczaB2B" }).click(); await M.getByRole("tab", { name: /Geliştirme/ }).click(); await M.getByRole("button", { name: "Satış listesine ilaç adıyla arama" }).click(); await M.locator(".fl-sess").waitFor(); await M.waitForTimeout(800);
  ok(await M.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "telefonda yatay taşma yok");
  await M.screenshot({ path: join(SHOTS, "3-telefon.png"), fullPage: true });
  ok(errs.length === 0, "sayfa hatası yok" + (errs.length ? ": " + errs.join(" | ") : ""));
} finally { await browser.close(); for (const p of procs) p.kill(); for (const s of servers) s.close(); for (const d of dirs) rmSync(d, { recursive: true, force: true }); }
