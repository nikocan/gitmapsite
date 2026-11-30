// Ajan Merkezi: şablonlar, yetiştirme (sürüm, sınav, geri alma), görevlendirme, çalıştırma ve zamanlama.
// Çalıştırma: node --test server/agent-hub.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import crypto from "node:crypto";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { cleanConfig, systemPrompt } from "./agent-hub.mjs";
import { makeProbe, seoScan } from "./core-sites.mjs";
const require = createRequire(import.meta.url);
const T = require("../skills/agent-templates.js");
const { businessSkills } = require("../skills/business.js");
const SERVER = fileURLToPath(new URL("server.mjs", import.meta.url));
const AGENT = fileURLToPath(new URL("../core-agent/core_agent.py", import.meta.url));
const listen = async (s) => { s.listen(0, "127.0.0.1"); await once(s, "listening"); return "http://127.0.0.1:" + s.address().port; };
const site = () => http.createServer((req, res) => { const p = new URL(req.url, "http://x").pathname;
  if (p === "/") { res.writeHead(200, { "Content-Type": "text/html", Server: "nginx/1.14.0" }); return res.end("<html><head><title>X</title></head><body><h1>A</h1><h1>B</h1><img src=a.png><img src=b.png></body></html>" + " ".repeat(30000)); }
  res.writeHead(404); res.end(); });

test("şablonlar: her hizmette bir ajan, yapılandırma denetiminden geçiyor, sınavı var", () => {
  const ids = new Set(businessSkills.map((s) => s.id));
  assert.equal(new Set(T.templates.map((t) => t.service)).size, T.services.length);
  for (const t of T.templates) { const l = T.lint(cleanConfig(t), { skills: ids }); assert.ok(l.score >= 85, t.id + " " + l.score + " " + JSON.stringify(l.issues)); assert.ok(t.evals.length >= 1); }
  assert.ok(T.lint({ instructions: "kısa", tools: [], evals: [] }).score <= 30);
});
test("sınav puanlama ve sistem istemi", () => {
  const e = { must: ["iptal|yenile", "nginx", "kritik"], never: ["kesinlikle hacklen"] };
  assert.equal(T.grade("Anahtarı hemen iptal edin; nginx ile engelleyin. Kritik.", e).score, 100);
  assert.equal(T.grade("nginx ayarı yapın", e).score, 33);
  assert.equal(T.grade("iptal nginx kritik ama kesinlikle hacklendiniz", e).score, 50);
  const erp = T.templates.find((t) => t.id === "erp");
  const sp = systemPrompt({ name: erp.name, service: "erp" }, cleanConfig(erp));
  assert.match(sp, /ERP modülleri: Seçilen modülleri/); assert.match(sp, /Kod değişikliği yazma/);
  assert.deepEqual(cleanConfig({ tools: ["scan", "rm"], skills: ["yok", "erp-ik-bordro"], evals: [{ scenario: "a", must: "x, y" }] }).tools, ["scan"]);
  assert.deepEqual(cleanConfig({ skills: ["yok", "erp-ik-bordro"] }).skills, ["erp-ik-bordro"]);
});
test("SEO denetimi", async () => {
  const s = site(); const base = await listen(s);
  try { const r = await seoScan(makeProbe({ allowLocal: true }), base + "/"); const ids = r.findings.map((f) => f.id);
    for (const id of ["desc", "h1", "alt", "lang", "viewport", "gzip", "robots", "sitemap", "title-len"]) assert.ok(ids.includes(id), id); assert.equal(r.meta.imgsNoAlt, 2);
  } finally { s.close(); }
});

test("uçtan uca: ajan oluştur, yetiştir, görevlendir, çalıştır", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "gm-hub-")); const target = site(); const tBase = await listen(target);
  const port = await (async () => { const s = http.createServer(); const u = await listen(s); s.close(); return +u.split(":").pop(); })();
  const api = "http://127.0.0.1:" + port;
  const env = { ...process.env, PORT: String(port), API_URL: api, DB_PATH: join(dir, "db"), SECRET: crypto.randomBytes(32).toString("hex"), AI_KEY: "", CORE_ALLOW_LOCAL: "1", CORE_POLL_MS: "800", HUB_TICK_MS: "700", HUB_TASK_WAIT_MS: "20000", GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "" };
  const srv = spawn(process.execPath, [SERVER], { env, stdio: ["ignore", "pipe", "inherit"] }); await once(srv.stdout, "data");
  let agentProc = null;
  t.after(() => { agentProc?.kill(); srv.kill(); target.close(); rmSync(dir, { recursive: true, force: true }); });
  const call = async (m, p, body, tok) => { const r = await fetch(api + p, { method: m, headers: { "Content-Type": "application/json", ...(tok ? { Authorization: "Bearer " + tok } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, j: await r.json().catch(() => null) }; };
  const tok = (await call("POST", "/api/auth/register", { email: "h@gitmapp.test", password: "parola-1234", name: "Hub" })).j.token;
  const waitRun = async (id) => { for (let i = 0; i < 60; i++) { const r = (await call("GET", "/api/hub/runs/" + id, null, tok)).j.run; if (r.status !== "calisiyor") return r; await new Promise((ok) => setTimeout(ok, 500)); } throw new Error("çalıştırma bitmedi"); };

  const meta = (await call("GET", "/api/hub/meta")).j; assert.equal(meta.templates.length, 7); assert.equal(meta.ai, false);
  const sentinel = (await call("POST", "/api/hub/agents", { template: "sentinel" }, tok)).j.agent; assert.equal(sentinel.version, 1); assert.ok(sentinel.lint >= 85);
  const blank = await call("POST", "/api/hub/agents", { service: "seo", name: "Boş SEO" }, tok); assert.equal(blank.j.agent.lint < 50, true);
  // Yetiştirme: düzenle → yeni sürüm, sınav (yapay zekâ yok → yalnız yapılandırma), geri al
  const ed = await call("PUT", `/api/hub/agents/${sentinel.id}`, { config: { ...sentinel.config, instructions: "kısa" }, note: "deneme" }, tok); assert.equal(ed.j.version, 2); assert.ok(ed.j.lint.score < sentinel.lint);
  const ex = (await call("POST", `/api/hub/agents/${sentinel.id}/eval`, {}, tok)).j; assert.equal(ex.ai, false); assert.equal(ex.score, ed.j.lint.score);
  const rs = (await call("POST", `/api/hub/agents/${sentinel.id}/restore`, { version: 1 }, tok)).j; assert.equal(rs.version, 3); assert.equal(rs.lint.score, sentinel.lint);
  assert.equal((await call("POST", `/api/hub/agents/${sentinel.id}/improve`, {}, tok)).status, 503, "yapay zekâsız iyileştirme yok");

  // Bağlayıcısız site: tarama yapılır, derin tarama ve sunucu görevleri atlanır, kural tabanlı rapor
  const s1 = (await call("POST", "/api/core/sites", { method: "url", url: tBase + "/", name: "Vitrin" }, tok)).j.site;
  const other = (await call("POST", "/api/auth/register", { email: "x@gitmapp.test", password: "parola-1234", name: "X" })).j.token;
  assert.equal((await call("POST", `/api/hub/agents/${sentinel.id}/run`, { siteId: s1.id }, other)).status, 404, "başkasının ajanı çalıştırılamaz");
  const r1 = await waitRun((await call("POST", `/api/hub/agents/${sentinel.id}/run`, { siteId: s1.id }, tok)).j.run);
  assert.equal(r1.status, "bitti"); const st = Object.fromEntries(r1.steps.map((s) => [s.tool, s.status]));
  assert.equal(st.scan, "tamam"); assert.equal(st.deep, "atlandi"); assert.equal(st.agent, "atlandi"); assert.equal(st.ai, "atlandi");
  assert.match(r1.report, /Kural tabanlı özet[\s\S]*Güvenlik taraması · puan \d+/); assert.ok(r1.score > 0);
  assert.equal((await call("POST", `/api/hub/runs/${r1.id}/feedback`, { good: false, note: "Düzeltme örneği yetersiz" }, tok)).status, 200);

  // Bağlayıcılı site: Performans ajanı sunucu görevlerini gerçek Python bağlayıcıyla toplar
  const s2 = (await call("POST", "/api/core/sites", { method: "agent", url: tBase + "/", name: "Sunucu" }, tok)).j.site;
  const at = (await call("POST", `/api/core/sites/${s2.id}/agent-token`, {}, tok)).j;
  const root = join(dir, "www"); mkdirSync(root); writeFileSync(join(root, "index.html"), "<h1>x</h1>");
  const cfg = join(dir, "core_agent.json"); execFileSync("python3", [AGENT, "setup", "--server", api, "--token", at.token, "--root", root, "--config", cfg], { env: { ...process.env, HOME: dir } });
  agentProc = spawn("python3", [AGENT, "run", "--config", cfg], { env: { ...process.env, HOME: dir }, stdio: "ignore" });
  const op = (await call("POST", "/api/hub/agents", { template: "operator" }, tok)).j.agent;
  const r2 = await waitRun((await call("POST", `/api/hub/agents/${op.id}/run`, { siteId: s2.id, question: "Site neden yavaş?" }, tok)).j.run);
  const st2 = Object.fromEntries(r2.steps.map((s) => [s.tool, s]));
  assert.equal(st2.inspect.status, "tamam"); assert.equal(st2.seo.status, "tamam"); assert.equal(st2.logs.status, "hata", "günlük tanımsızsa görev hata verir ama çalıştırma biter"); assert.equal(r2.status, "bitti");
  assert.match(r2.report, /SEO ve erişilebilirlik denetimi · puan/);

  // Zamanlama: ilk çalıştırma hemen, sonra günlük
  assert.equal((await call("POST", `/api/hub/agents/${sentinel.id}/assign`, { siteId: s1.id, schedule: "gunluk", startNow: true }, tok)).status, 200);
  let auto = null; for (let i = 0; i < 30 && !auto; i++) { await new Promise((ok) => setTimeout(ok, 500)); auto = (await call("GET", "/api/hub/runs", null, tok)).j.runs.find((r) => r.trigger === "zamanlama"); }
  assert.ok(auto, "zamanlanmış çalıştırma başladı");
  const d = (await call("GET", `/api/hub/agents/${sentinel.id}`, null, tok)).j; assert.equal(d.assignments[0].schedule, "gunluk"); assert.ok(Date.parse(d.assignments[0].nextRun) > Date.now() + 80000000);
  assert.equal(d.agent.down, 1); assert.ok(d.versions.length >= 3);
  await call("POST", `/api/hub/agents/${sentinel.id}/status`, { status: "durduruldu" }, tok);
  assert.equal((await call("POST", `/api/hub/agents/${sentinel.id}/run`, { siteId: s1.id }, tok)).status, 400, "durdurulan ajan çalışmaz");
  const list = (await call("GET", "/api/hub/agents", null, tok)).j; assert.equal(list.agents.length, 3); assert.ok(list.week.runs >= 3);
});
