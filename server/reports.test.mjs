// Raporlar ve çıktılar: teknik kayıt, müdahale denetim izi, dönem/çalıştırma raporu, çift onaylı yetkililer, e-posta ve paylaşım bağlantısı.
// Çalıştırma: node --test server/reports.test.mjs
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
import { renderPeriod, renderRun } from "./reports.mjs";
const SERVER = fileURLToPath(new URL("server.mjs", import.meta.url));
const AGENT = fileURLToPath(new URL("../core-agent/core_agent.py", import.meta.url));
const listen = async (s) => { s.listen(0, "127.0.0.1"); await once(s, "listening"); return "http://127.0.0.1:" + s.address().port; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test("HTML çıktı: kaçış, bölümler ve yöntem notu", () => {
  const d = { id: "R1", title: "<script>alert(1)</script>", from: new Date().toISOString(), to: new Date().toISOString(), created: new Date().toISOString(), scope: "Tüm siteler", owner: "x",
    totals: { sites: 1, runs: 0, tasks: 0, writes: 0, critical: 0, tokens: 0, credits: 0 }, highlights: [], sites: [], findings: [], runs: [], tasks: [], models: [], agents: [] };
  const h = renderPeriod(d); assert.ok(!h.includes("<script>alert(1)")); assert.match(h, /&lt;script&gt;/);
  for (const s of ["Siteler ve puanlar", "Sunucuya müdahaleler", "Kullanılan dil modelleri", "Yöntem, çalışma biçimi ve sınırlar", "dil modeli kullanılmadı"]) assert.ok(h.includes(s), s);
  const r = renderRun({ id: "R2", title: "t", agent: "A", site: { name: "S" }, meta: { model: { model: "claude-x", provider: "anthropic", tokens: { prompt: 10, completion: 5, total: 15 }, ms: 900, credits: 2, maxTokens: 3000 }, evidenceKb: 3.2, sent: ["site bilgisi"], agent: { tools: ["scan"] } }, run: { status: "bitti", steps: [], report: "ok", created: new Date().toISOString() } });
  assert.match(r, /claude-x/); assert.match(r, /10 \/ 5 \/ 15/); assert.match(r, /3\.2 KB/);
});

test("uçtan uca: müdahaleler, ajan teknik kaydı, yetkili onayı, otomatik ve elle gönderim", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "gm-rep-")); const outbox = join(dir, "outbox");
  const target = http.createServer((req, res) => { res.writeHead(new URL(req.url, "http://x").pathname === "/" ? 200 : 404, { "Content-Type": "text/html" }); res.end("<html><head><title>Firma</title></head><body><h1>x</h1></body></html>"); });
  const tBase = await listen(target);
  const port = await (async () => { const s = http.createServer(); const u = await listen(s); s.close(); return +u.split(":").pop(); })(); const api = "http://127.0.0.1:" + port;
  const env = { ...process.env, PORT: String(port), API_URL: api, DB_PATH: join(dir, "db"), SECRET: crypto.randomBytes(32).toString("hex"), AI_KEY: "", CORE_ALLOW_LOCAL: "1", CORE_POLL_MS: "600", MAIL_OUTBOX_DIR: outbox, REPORT_TICK_MS: "800", HUB_TICK_MS: "99999999", GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "" };
  const srv = spawn(process.execPath, [SERVER], { env, stdio: ["ignore", "pipe", "inherit"] }); await once(srv.stdout, "data");
  let agentProc; t.after(() => { agentProc?.kill(); srv.kill(); target.close(); rmSync(dir, { recursive: true, force: true }); });
  const call = async (m, p, body, tok) => { const r = await fetch(api + p, { method: m, headers: { "Content-Type": "application/json", ...(tok ? { Authorization: "Bearer " + tok } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, j: await r.json().catch(() => null) }; };
  const mails = () => { try { return readdirSync(outbox).sort().map((f) => JSON.parse(readFileSync(join(outbox, f), "utf8"))); } catch { return []; } };
  const tok = (await call("POST", "/api/auth/register", { email: "sahip@gitmapp.test", password: "parola-1234", name: "Ayşe Sahip" })).j.token;

  // Sunucuya müdahale: bağlayıcıyla dal aç, dosya yaz, commit
  const site = (await call("POST", "/api/core/sites", { method: "agent", url: tBase + "/", name: "Firma sunucusu" }, tok)).j.site;
  const at = (await call("POST", `/api/core/sites/${site.id}/agent-token`, {}, tok)).j;
  const root = join(dir, "www"); mkdirSync(root); writeFileSync(join(root, "index.html"), "<h1>eski</h1>");
  const g = (...a) => execFileSync("git", a, { cwd: root, stdio: "pipe" }); g("init", "-q", "-b", "main"); g("add", "-A"); g("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "ilk");
  const cfg = join(dir, "core_agent.json"); execFileSync("python3", [AGENT, "setup", "--server", api, "--token", at.token, "--root", root, "--allow-write", "--config", cfg], { env: { ...process.env, HOME: dir } });
  agentProc = spawn("python3", [AGENT, "run", "--config", cfg], { env: { ...process.env, HOME: dir }, stdio: "ignore" });
  const task = async (type, args) => { const id = (await call("POST", `/api/core/sites/${site.id}/tasks`, { type, args, confirm: true }, tok)).j.task.id; for (let i = 0; i < 40; i++) { const x = (await call("GET", `/api/core/sites/${site.id}`, null, tok)).j.tasks.find((y) => y.id === id); if (x.status === "bitti") return x; await wait(300); } };
  assert.equal((await task("branch", { name: "core/rapor" })).ok, true);
  assert.equal((await task("write_file", { branch: "core/rapor", path: "index.html", content: "<h1>yeni</h1>" })).ok, true);
  assert.equal((await task("commit", { branch: "core/rapor", message: "Başlık güncellendi" })).ok, true);

  // Yetkililer: sahibin doğrulanmamış adresi ve başka adres onay ister; onaysıza gönderilmez
  const rec = (await call("POST", "/api/reports/recipients", { email: "bt@firma.test", name: "Mehmet BT", role: "BT sorumlusu", freq: "her", siteId: site.id }, tok)).j;
  assert.equal(rec.recipient.confirmed, false); assert.equal(rec.confirmSent, true);
  await wait(200); const conf = mails().find((m) => m.to === "bt@firma.test"); assert.ok(conf && /rapor göndermek istiyor/.test(conf.subject));
  const confirmUrl = conf.text.match(/https?:\/\/\S+\/api\/reports\/confirm\/\S+/)[0];
  assert.equal((await call("POST", "/api/reports/recipients", { email: "bt@firma.test", siteId: site.id }, tok)).status, 409);
  const mgr = (await call("POST", "/api/reports/recipients", { email: "yonetici@firma.test", name: "Zeynep", role: "Yönetici", freq: "aylik" }, tok)).j.recipient;

  // Ajan çalıştır: onaysızken otomatik rapor gitmez
  const ag = (await call("POST", "/api/hub/agents", { template: "operator" }, tok)).j.agent;
  const runOnce = async () => { const id = (await call("POST", `/api/hub/agents/${ag.id}/run`, { siteId: site.id }, tok)).j.run; for (let i = 0; i < 60; i++) { const r = (await call("GET", "/api/hub/runs/" + id, null, tok)).j.run; if (r.status !== "calisiyor") return r; await wait(400); } };
  const r1 = await runOnce(); assert.equal(r1.status, "bitti");
  assert.equal(r1.meta.agent.name, "Performans ve İşletim Ajanı"); assert.equal(r1.meta.mode.readOnly, true); assert.equal(r1.meta.model, null); assert.ok(r1.meta.durationMs > 0); assert.ok(r1.meta.connector.host); assert.equal(r1.meta.connector.policy.allow_write, true);
  assert.equal(mails().filter((m) => m.subject.startsWith("Gitmapp raporu")).length, 0, "onaysız yetkiliye rapor gitmez");
  // Onay → sonraki çalıştırmada otomatik rapor
  const cp = await fetch(confirmUrl.replace(/^https?:\/\/[^/]+/, api)); assert.match(await cp.text(), /Onaylandı/);
  await runOnce(); await wait(300);
  const auto = mails().find((m) => m.to === "bt@firma.test" && m.subject.startsWith("Gitmapp raporu")); assert.ok(auto, "her çalıştırmada rapor gönderildi");
  assert.match(auto.text, /Dil modeli: Kullanılmadı/); const link = auto.text.match(/\/api\/reports\/v\/[\w-]+/)[0];
  const pub = await fetch(api + link); const ph = await pub.text();
  assert.equal(pub.status, 200); assert.match(pub.headers.get("content-security-policy"), /default-src 'none'/); assert.match(ph, /Yapılan işler/); assert.match(ph, /Salt okunur/); assert.match(ph, /Sunucu bağlayıcısı/);

  // Dönem raporu: müdahaleler ve teknik kayıt
  const per = (await call("POST", "/api/reports", { days: 30 }, tok)).j.report; assert.equal(per.totals.writes, 3); assert.equal(per.totals.runs, 2);
  const full = (await call("GET", "/api/reports/" + per.id, null, tok)).j;
  assert.ok(full.data.tasks.some((x) => x.type === "write_file" && x.by === "Ayşe Sahip" && /dosya index.html · 13 bayt içerik/.test(x.detail)));
  assert.ok(!JSON.stringify(full.data).includes("<h1>yeni</h1>"), "yazılan dosya içeriği rapora girmez");
  for (const s of ["Sunucuya müdahaleler", "Başlık güncellendi", "Performans ve İşletim Ajanı", "Bu dönemde dil modeli kullanılmadı"]) assert.ok(full.html.includes(s), s);
  const other = (await call("POST", "/api/auth/register", { email: "baska@gitmapp.test", password: "parola-1234", name: "B" })).j.token;
  assert.equal((await call("GET", "/api/reports/" + per.id, null, other)).status, 404);
  assert.equal((await call("POST", `/api/reports/${per.id}/send`, { recipients: [mgr.id] }, tok)).status, 400, "onaysız yetkiliye elle de gönderilmez");
  const sent = (await call("POST", `/api/reports/${per.id}/send`, { recipients: [rec.recipient.id] }, tok)).j; assert.deepEqual(sent.sent, ["bt@firma.test"]);
  const us = (await call("GET", "/api/reports/usage?days=30", null, tok)).j; assert.equal(us.totals.writes, 3); assert.equal(us.interventions.length, 3); assert.ok(us.agents.some((a) => a.kind === "plan"));

  // Aylık yetkili onaylanınca zamanlayıcı ilk raporu gönderir; çıkış bağlantısı aboneliği kaldırır
  const mconf = mails().find((m) => m.to === "yonetici@firma.test").text.match(/\/api\/reports\/confirm\/[\w-]+/)[0]; await fetch(api + mconf);
  let monthly; for (let i = 0; i < 20 && !monthly; i++) { await wait(400); monthly = mails().find((m) => m.to === "yonetici@firma.test" && /aylık rapor/.test(m.subject)); }
  assert.ok(monthly, "aylık rapor zamanlayıcıyla gönderildi");
  await fetch(api + monthly.text.match(/\/api\/reports\/unsub\/[\w-]+/)[0]);
  assert.ok(!(await call("GET", "/api/reports/recipients", null, tok)).j.recipients.some((x) => x.email === "yonetici@firma.test"));
  assert.equal((await fetch(api + "/api/reports/v/yok")).status, 404);
});
