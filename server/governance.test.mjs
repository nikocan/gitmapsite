// Yönetişim: bulgu yaşam döngüsü ve SLA, değişiklik yönetimi (dört göz, e-posta onayı, pencere, geri alma, gözden geçirme),
// değişiklik talebi zorunluluğu ve hash zincirli denetim kaydı. Çalıştırma: node --test server/governance.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import crypto from "node:crypto";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
const SERVER = fileURLToPath(new URL("server.mjs", import.meta.url));
const AGENT = fileURLToPath(new URL("../core-agent/core_agent.py", import.meta.url));
const listen = async (s) => { s.listen(0, "127.0.0.1"); await once(s, "listening"); return "http://127.0.0.1:" + s.address().port; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test("yönetişim uçtan uca", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "gm-gov-")); const outbox = join(dir, "outbox"); const st = { fixed: false, env: true };
  const target = http.createServer((req, res) => { const p = new URL(req.url, "http://x").pathname;
    if (p === "/") { res.writeHead(200, { "Content-Type": "text/html", ...(st.fixed ? { "Content-Security-Policy": "default-src 'self'; frame-ancestors 'self'", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "same-origin", "Permissions-Policy": "camera=()" } : { Server: "Apache/2.4.29" }) }); return res.end("<html><body>x</body></html>"); }
    if (p === "/.env" && st.env) { res.writeHead(200, { "Content-Type": "text/plain" }); return res.end("DB_PASSWORD=x\n"); }
    if (p === "/.well-known/gitmapp-verify.txt" && st.token) { res.writeHead(200); return res.end(st.token); }
    res.writeHead(404); res.end(); });
  const tBase = await listen(target);
  const port = await (async () => { const s = http.createServer(); const u = await listen(s); s.close(); return +u.split(":").pop(); })(); const api = "http://127.0.0.1:" + port;
  const env = { ...process.env, PORT: String(port), API_URL: api, DB_PATH: join(dir, "db"), SECRET: crypto.randomBytes(32).toString("hex"), AI_KEY: "", CORE_ALLOW_LOCAL: "1", CORE_POLL_MS: "500", MAIL_OUTBOX_DIR: outbox, REPORT_TICK_MS: "99999999", GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "" };
  const srv = spawn(process.execPath, [SERVER], { env, stdio: ["ignore", "pipe", "inherit"] }); await once(srv.stdout, "data");
  let agentProc; t.after(() => { agentProc?.kill(); srv.kill(); target.close(); rmSync(dir, { recursive: true, force: true }); });
  const call = async (m, p, body, tok) => { const r = await fetch(api + p, { method: m, headers: { "Content-Type": "application/json", ...(tok ? { Authorization: "Bearer " + tok } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, j: await r.json().catch(() => null) }; };
  const mails = () => { try { return readdirSync(outbox).sort().map((f) => JSON.parse(readFileSync(join(outbox, f), "utf8"))); } catch { return []; } };
  const tok = (await call("POST", "/api/auth/register", { email: "sahip@firma.test", password: "parola-1234", name: "Ayşe" })).j.token;

  // ---------- 1) Bulgu yaşam döngüsü ----------
  const site = (await call("POST", "/api/core/sites", { method: "agent", url: tBase + "/", name: "Firma" }, tok)).j.site;
  const F = async () => (await call("GET", `/api/gov/sites/${site.id}/findings`, null, tok)).j;
  const byKey = async (k) => (await F()).findings.find((f) => f.title.includes(k));
  assert.equal((await call("PUT", `/api/gov/sites/${site.id}/policy`, { sla: { kritik: 3, yuksek: 10, orta: 20, dusuk: 40 } }, tok)).status, 200);
  assert.equal((await call("PUT", `/api/gov/sites/${site.id}/policy`, { sla: { kritik: 50, yuksek: 10 } }, tok)).status, 400, "kritik süresi yüksekten uzun olamaz");
  await call("POST", `/api/core/sites/${site.id}/scan`, {}, tok);
  let csp = await byKey("Content-Security-Policy"); assert.equal(csp.status, "acik"); assert.equal(csp.sev, "orta");
  assert.ok(Math.abs(Date.parse(csp.dueAt) - Date.parse(csp.firstSeen) - 20 * 864e5) < 60000, "orta bulgu 20 gün SLA");
  assert.ok(!(await F()).findings.some((f) => f.sev === "bilgi"), "bilgi düzeyi izlenmez");
  st.fixed = true; await call("POST", `/api/core/sites/${site.id}/scan`, {}, tok);
  assert.equal((await byKey("Content-Security-Policy")).status, "dogrulama", "1 temiz tarama → doğrulama bekliyor");
  await call("POST", `/api/core/sites/${site.id}/scan`, {}, tok);
  csp = await byKey("Content-Security-Policy"); assert.equal(csp.status, "kapandi", "2 temiz tarama → kapandı"); assert.ok(csp.resolvedAt);
  const m = (await F()).metrics; assert.ok(m.closed >= 3 && m.slaPct === 100 && m.mttrDays != null && m.openTotal === 1 && m.open.yuksek === 1, JSON.stringify(m)); // kalan tek açık: HTTPS yok (test sitesi http)
  st.fixed = false; await call("POST", `/api/core/sites/${site.id}/scan`, {}, tok);
  assert.equal((await byKey("Content-Security-Policy")).status, "yeniden-acildi", "geri gelen bulgu yeniden açılır");
  // Derin bulgular yalnız derin taramada kapanır
  st.token = site.verifyToken; await call("POST", `/api/core/sites/${site.id}/verify`, {}, tok);
  await call("POST", `/api/core/sites/${site.id}/scan`, { deep: true }, tok); const env1 = await byKey(".env"); assert.equal(env1.sev, "kritik"); assert.equal(env1.status, "acik");
  st.env = false; await call("POST", `/api/core/sites/${site.id}/scan`, {}, tok); await call("POST", `/api/core/sites/${site.id}/scan`, {}, tok);
  assert.equal((await byKey(".env")).status, "acik", "temel tarama derin bulguyu kapatmaz");
  await call("POST", `/api/core/sites/${site.id}/scan`, { deep: true }, tok); await call("POST", `/api/core/sites/${site.id}/scan`, { deep: true }, tok);
  assert.equal((await byKey(".env")).status, "kapandi");
  // Elle durumlar
  const banner = await byKey("Sunucu sürümü");
  assert.equal((await call("POST", `/api/gov/findings/${banner.id}`, { action: "kabul", reason: "kısa", until: "2027-01-01" }, tok)).status, 400);
  assert.equal((await call("POST", `/api/gov/findings/${banner.id}`, { action: "kabul", reason: "Eski yük dengeleyici değiştirilemiyor, WAF kuralı ile maskeleniyor", until: new Date(Date.now() + 30 * 864e5).toISOString() }, tok)).j.finding.status, "kabul");
  assert.equal((await call("POST", `/api/gov/findings/${banner.id}`, { action: "kabul", reason: "x".repeat(20), until: new Date(Date.now() + 400 * 864e5).toISOString() }, tok)).status, 400, "kabul en fazla 1 yıl");
  const other = (await call("POST", "/api/auth/register", { email: "x@x.test", password: "parola-1234", name: "X" })).j.token;
  assert.equal((await call("POST", `/api/gov/findings/${banner.id}`, { action: "ac" }, other)).status, 404, "başkası bulguyu değiştiremez");
  await call("POST", `/api/core/sites/${site.id}/scan`, {}, tok); assert.equal((await byKey("Sunucu sürümü")).status, "kabul", "kabul edilen risk taramada açılmaz");

  // ---------- 2) Değişiklik yönetimi ----------
  const at = (await call("POST", `/api/core/sites/${site.id}/agent-token`, {}, tok)).j;
  const root = join(dir, "www"); mkdirSync(root); writeFileSync(join(root, "index.html"), "eski");
  const g = (...a) => execFileSync("git", a, { cwd: root, stdio: "pipe" }).toString(); g("init", "-q", "-b", "main"); g("add", "-A"); g("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "ilk");
  const cfg = join(dir, "core_agent.json"); execFileSync("python3", [AGENT, "setup", "--server", api, "--token", at.token, "--root", root, "--allow-write", "--config", cfg], { env: { ...process.env, HOME: dir } });
  agentProc = spawn("python3", [AGENT, "run", "--config", cfg], { env: { ...process.env, HOME: dir }, stdio: "ignore" });
  const C = async (id) => (await call("GET", `/api/gov/sites/${site.id}/changes`, null, tok)).j.changes.find((c) => c.id === id);
  const until = async (id, st) => { for (let i = 0; i < 50; i++) { const c = await C(id); if (st.includes(c.status)) return c; await wait(300); } return C(id); };
  const rb = "Sorun olursa core/rapor dalı silinir; canlı klasör değişmediği için ek işlem gerekmez (5 dk, Ayşe).";
  const dev = [{ type: "branch", args: { name: "core/rapor" } }, { type: "write_file", args: { branch: "core/rapor", path: "index.html", content: "yeni" } }, { type: "commit", args: { branch: "core/rapor", message: "Metin" } }];
  assert.equal((await call("POST", `/api/gov/sites/${site.id}/changes`, { title: "Metin güncelle", type: "standart", risk: "dusuk", tasks: dev, rollback: "geri al" }, tok)).status, 400, "belirsiz geri alma planı reddedilir");
  assert.equal((await call("POST", `/api/gov/sites/${site.id}/changes`, { title: "Yayına al", type: "standart", risk: "dusuk", tasks: [{ type: "pull", args: {} }], rollback: rb }, tok)).status, 400, "pull standart olamaz");
  const sc = (await call("POST", `/api/gov/sites/${site.id}/changes`, { title: "Metin güncelle", type: "standart", risk: "dusuk", tasks: dev, rollback: rb }, tok)).j.change;
  assert.equal(sc.status, "onaylandi");
  await call("POST", `/api/gov/changes/${sc.id}/apply`, {}, tok);
  assert.equal((await until(sc.id, ["uygulandi", "basarisiz"])).status, "uygulandi"); assert.match(g("log", "--oneline", "core/rapor", "-n", "1"), /Metin/);
  // Normal değişiklik: dört göz + e-posta onayı
  const pullCr = { title: "Canlıyı güncelle", type: "normal", risk: "orta", tasks: [{ type: "pull", args: {} }], rollback: "Önceki commit'e git checkout ile dönülür, servis yeniden başlatılır (10 dk, BT)." };
  assert.equal((await call("POST", `/api/gov/sites/${site.id}/changes`, pullCr, tok)).status, 400, "onaylayıcısız normal değişiklik olmaz");
  const self = (await call("POST", "/api/reports/recipients", { email: "sahip@firma.test", name: "Ayşe", role: "Yönetici" }, tok)).j.recipient;
  await wait(200); await fetch(mails().find((x) => x.to === "sahip@firma.test" && /rapor göndermek/.test(x.subject)).text.match(/https?:\/\/\S+confirm\/\S+/)[0].replace(/^https?:\/\/[^/]+/, api));
  assert.match((await call("POST", `/api/gov/sites/${site.id}/changes`, { ...pullCr, approverId: self.id }, tok)).j.error, /Dört göz/);
  const mgr = (await call("POST", "/api/reports/recipients", { email: "mudur@firma.test", name: "Murat", role: "Yönetici", siteId: site.id }, tok)).j.recipient;
  await wait(200); await fetch(mails().find((x) => x.to === "mudur@firma.test").text.match(/https?:\/\/\S+confirm\/\S+/)[0].replace(/^https?:\/\/[^/]+/, api));
  const nc = (await call("POST", `/api/gov/sites/${site.id}/changes`, { ...pullCr, approverId: mgr.id }, tok)).j.change; assert.equal(nc.status, "onay-bekliyor");
  assert.equal((await call("POST", `/api/gov/changes/${nc.id}/apply`, {}, tok)).status, 400, "onaysız uygulanmaz");
  await wait(200); const ask = mails().find((x) => x.to === "mudur@firma.test" && /onaylayın/.test(x.subject)); assert.ok(ask);
  const dUrl = ask.text.match(/https?:\/\/\S+\/decide\/\S+/)[0].replace(/^https?:\/\/[^/]+/, api);
  const pg = await (await fetch(dUrl)).text(); assert.match(pg, /<form method="post">/); assert.match(pg, /Önceki commit/);
  const post = (body) => fetch(dUrl, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(body).toString() });
  assert.equal((await post({ karar: "ret" })).status, 400, "ret gerekçesiz olmaz");
  assert.equal((await post({ karar: "onay", not: "Bakım penceresinde uygulansın" })).status, 200);
  assert.equal((await post({ karar: "ret", not: "vazgeçtim" })).status, 409, "karar değiştirilemez");
  assert.equal((await C(nc.id)).status, "onaylandi");
  await call("POST", `/api/gov/changes/${nc.id}/apply`, {}, tok); const failed = await until(nc.id, ["uygulandi", "basarisiz"]);
  assert.equal(failed.status, "basarisiz", "uzak deposu olmayan pull başarısız olur");
  assert.equal((await call("POST", `/api/gov/changes/${nc.id}/review`, { review: "kısa" }, tok)).status, 400);
  assert.equal((await call("POST", `/api/gov/changes/${nc.id}/rollback`, { note: "Canlı değişmedi, işlem gerekmedi" }, tok)).j.change.status, "geri-alindi");
  assert.equal((await call("POST", `/api/gov/changes/${nc.id}/review`, { review: "Sunucuda origin tanımlı değilmiş; önce uzak depo ayarlanacak.", outcome: "sorunlu" }, tok)).j.change.status, "kapandi");
  // Pencere dışı
  const later = { ...pullCr, title: "Gece bakımı", approverId: mgr.id, windowStart: new Date(Date.now() + 864e5).toISOString(), windowEnd: new Date(Date.now() + 864e5 + 3600e3).toISOString() };
  const wc = (await call("POST", `/api/gov/sites/${site.id}/changes`, later, tok)).j.change; await wait(200);
  const wmail = mails().filter((x) => x.to === "mudur@firma.test" && /Gece bakımı/.test(x.subject)).pop();
  await fetch(wmail.text.match(/https?:\/\/\S+\/decide\/\S+/)[0].replace(/^https?:\/\/[^/]+/, api), { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "karar=onay" });
  assert.match((await call("POST", `/api/gov/changes/${wc.id}/apply`, {}, tok)).j.error, /penceresinin dışında/);
  // Değişiklik talebi zorunluluğu
  await call("PUT", `/api/gov/sites/${site.id}/policy`, { requireCr: true }, tok);
  assert.equal((await call("POST", `/api/core/sites/${site.id}/tasks`, { type: "branch", args: { name: "core/x" }, confirm: true }, tok)).status, 428);
  assert.equal((await call("POST", `/api/core/sites/${site.id}/tasks`, { type: "inspect" }, tok)).status, 200, "okuma görevleri serbest");

  // ---------- 3) Denetim kaydı ----------
  const au = (await call("GET", `/api/gov/sites/${site.id}/audit`, null, tok)).j;
  assert.equal(au.verify.ok, true); assert.ok(au.verify.count > 20);
  const acts = new Set(au.entries.map((e) => e.action));
  for (const a of ["degisiklik.onay", "degisiklik.kapandi", "gorev.kuyruk", "gorev.sonuc", "bulgu.kabul", "bulgu.kapandi", "sahiplik.dogrulandi"]) assert.ok(acts.has(a), a);
  const w = au.entries.find((e) => e.action === "gorev.kuyruk" && e.detail.type === "write_file");
  assert.equal(w.detail.args.contentBytes, 4); assert.equal(w.detail.args.content, undefined, "içerik kayda girmez, yalnız özeti");
  const per = (await call("POST", "/api/reports", { days: 30, siteId: site.id }, tok)).j.report; const full = (await call("GET", "/api/reports/" + per.id, null, tok)).j;
  for (const s of ["Açık yönetimi ve kapatma süreleri", "Kabul edilen riskler", "Değişiklik yönetimi", "Denetim kaydı bütünlüğü", "Sağlam", "sonradan onay"].slice(0, 5)) assert.ok(full.html.includes(s), s);
  assert.equal(full.data.governance.changes.successPct, 50);
  // Kurcalama: bir kayıt değiştirilirse zincir kırılır ve rapor uyarır
  const db = new DatabaseSync(join(dir, "db")); db.exec("PRAGMA busy_timeout=10000"); db.prepare("UPDATE audit_log SET detail='{}' WHERE id=(SELECT id FROM audit_log WHERE action='degisiklik.onay' LIMIT 1)").run(); db.close();
  const au2 = (await call("GET", `/api/gov/sites/${site.id}/audit`, null, tok)).j; assert.equal(au2.verify.ok, false); assert.ok(au2.verify.brokenAt);
  const per2 = (await call("POST", "/api/reports", { days: 30, siteId: site.id }, tok)).j.report; const full2 = (await call("GET", "/api/reports/" + per2.id, null, tok)).j;
  assert.match(full2.html, /denetim kaydı zinciri doğrulanamadı/);
});
