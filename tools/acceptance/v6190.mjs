// v6.19 kabul testi: Müşteri portföyü (müşteri, uygulama bağlama, sözleşme, tahsilat ve iptal, yapay zekâ harcaması,
// toplamlar), geliştirmenin harcaması ve ajan önerileri; telefonda taşma yok.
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
const SHOTS = join(ROOT, "validation/screens/v6190"); mkdirSync(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp" };
const ok = (c, m) => { console.log((c ? "✔ " : "✘ ") + m); if (!c) process.exitCode = 1; };
const listen = async (s, port = 0) => { s.listen(port, "127.0.0.1"); await once(s, "listening"); return s.address().port; };
const freePort = async () => { const s = http.createServer(); const p = await listen(s); s.close(); await once(s, "close"); return p; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const procs = [], servers = [], dirs = [];
async function stack(tag) {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-v6190-" + tag + "-")); dirs.push(dir);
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
  const today = new Date().toISOString().slice(0, 10);
  const rep = await (await fetch(hub.apiBase + "/api/fleet/report", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + made.token }, body: JSON.stringify({ counts: { open: 0 }, rules: [], interval: 120, app: { name: "EczaB2B", url: "https://eczab2b.com", assistant: "Oti Yönetim" }, usage: [{ day: today, model: "claude-opus-5-5", requests: 120, input: 900000, output: 300000, credits: 36 }] }) })).json();
  ok(rep.ok, "uygulama asistan kullanımını sinyalle gönderdi");
  { const s = new DatabaseSync(hub.db); const ev = JSON.stringify([{ t: "step", kind: "write", text: "Düzenlendi: src/a.tsx" }, { t: "pr", number: 7, url: "https://github.com/nikocan/eczab2b/pull/7", summary: "Arama eklendi.", suggestions: ["Arama sonuçlarına filtre ekleyebiliriz"] }]);
    s.exec(`INSERT INTO agent_sessions(id,project_id,source,title,status,pr_number,pr_url) VALUES('s1','pE','filo:${made.agent.id}','Sipariş listesine arama','acik',7,'https://github.com/nikocan/eczab2b/pull/7'); INSERT INTO cost_events(provider,model,kind,tokens,cost,ref) VALUES('gitmapp','claude-sonnet-5-5','agent',5000,0.42,'r1');`);
    s.prepare("INSERT INTO agent_runs(id,project_id,owner_id,task,source,status,session_id,events,result,model,tokens,credits) VALUES('r1','pE','x','Sipariş listesine arama ekle','filo','done','s1',?,?,'claude-sonnet-5-5',5000,3)").run(ev, JSON.stringify({ status: "pr_ready" })); s.close(); }
  const H = await page(hub);
  await H.goto(hub.webBase + "/#portfoy"); await H.locator("h1", { hasText: "Müşteri portföyü" }).waitFor({ timeout: 60000 });
  await H.getByLabel("Şirket adı").fill("EczaB2B A.Ş."); await H.getByLabel("Yetkili").fill("Nahit"); await H.getByRole("button", { name: "Ekle", exact: true }).click();
  const det = H.locator(".pf-detail"); await det.waitFor();
  ok(/EczaB2B A.Ş./.test(await det.innerText()), "müşteri eklendi ve açıldı");
  await H.getByLabel("Bağlanacak uygulama").selectOption({ label: "EczaB2B" }); await H.getByRole("button", { name: "Bağla", exact: true }).first().click(); await H.waitForTimeout(700);
  ok(/eczab2b.com/.test(await det.innerText()) && /Oti Yönetim/.test(await det.innerText()), "uygulama müşteriye bağlandı");
  await H.getByLabel("Sözleşme adı").fill("EczaB2B yıllık lisans"); await H.getByLabel("Tutar (TL)").fill("120000");
  const y = new Date().getFullYear(); await H.getByLabel("Başlangıç").fill(y + "-01-01"); await H.getByLabel("Bitiş").fill(y + "-12-31");
  await H.getByRole("button", { name: "Sözleşme ekle" }).click(); await H.waitForTimeout(700);
  const t1 = (await det.innerText()).replace(/\s+/g, " ");
  ok(/EczaB2B yıllık lisans/.test(t1) && /₺120\.000/.test(t1) && /₺10\.000/.test(t1), "yıllık sözleşme eklendi; bu ay gelir payı 10.000 TL");
  await H.getByLabel("Tahsilat tutarı (TL)").fill("60000"); await H.getByRole("button", { name: "Tahsilat kaydet" }).click(); await H.waitForTimeout(700);
  ok(/₺60\.000 \/ ₺60\.000/.test((await det.innerText()).replace(/\s+/g, " ")), "tahsilat sözleşmeye işlendi (tahsil / kalan)");
  H.once("dialog", (dg) => dg.accept()); await det.getByRole("button", { name: "İptal" }).click(); await H.waitForTimeout(700);
  const t2 = (await det.innerText()).replace(/\s+/g, " ");
  ok(/iptal/.test(t2) && /₺0 \/ ₺120\.000/.test(t2), "tahsilat silinmeden iptal edildi");
  ok(/claude-opus-5-5/.test(t2) && /120/.test(t2) && /claude-sonnet-5-5/.test(t2) && /\$0,42/.test(t2), "yapay zekâ harcaması: asistan ve Kod Ajanı model bazında");
  await H.getByRole("button", { name: "Bu yıl" }).click(); await H.waitForTimeout(200);
  ok(/claude-opus-5-5/.test(await det.innerText()), "bu yıl görünümü");
  const top = (await H.locator(".core-stats").first().innerText()).replace(/\s+/g, " ");
  ok(/₺120\.000 Yıllık tekrarlayan gelir/.test(top), "toplamlar: yıllık tekrarlayan gelir");
  await H.waitForTimeout(500); await H.screenshot({ path: join(SHOTS, "1-portfoy-1440.png"), fullPage: true });
  await H.goto(hub.webBase + "/#filo"); await H.locator(".fl-card", { hasText: "EczaB2B" }).click(); await H.getByRole("tab", { name: /Geliştirme/ }).click(); await H.getByRole("button", { name: "Sipariş listesine arama" }).click();
  const ss = H.locator(".fl-sess"); await ss.waitFor(); const st = (await ss.innerText()).replace(/\s+/g, " ");
  ok(/Model: claude-sonnet-5-5/.test(st) && /5\.000 token/.test(st) && /3 kredi/.test(st) && /\$0,42/.test(st), "geliştirmenin modeli, tokenı, kredisi ve maliyeti");
  ok(/Ajanın önerileri/.test(st) && /filtre ekleyebiliriz/.test(st), "ajanın önerileri görünüyor");
  await H.getByRole("button", { name: /Geliştirmeler/ }).click(); await H.getByRole("tab", { name: "Uygulama" }).click(); await H.waitForTimeout(400);
  ok(/Müşteri: EczaB2B A.Ş./.test((await H.locator(".fl-app").innerText()).replace(/\s+/g, " ")), "Uygulama sekmesinde müşteri görünüyor");
  const M = await page(hub, { ...devices["iPhone 13"] }); await M.goto(hub.webBase + "/#portfoy"); await M.locator(".pf-card").first().click(); await M.locator(".pf-detail").waitFor(); await M.waitForTimeout(600);
  ok(await M.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "telefonda yatay taşma yok");
  await M.screenshot({ path: join(SHOTS, "2-telefon.png"), fullPage: true });
  ok(errs.length === 0, "sayfa hatası yok" + (errs.length ? ": " + errs.join(" | ") : ""));
} finally { await browser.close(); for (const p of procs) p.kill(); for (const s of servers) s.close(); for (const d of dirs) rmSync(d, { recursive: true, force: true }); }
