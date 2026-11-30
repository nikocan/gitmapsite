// v6.3 Core agent: tarama, güvenli işi otomatik yapma, riskli işi onaya bırakma, kararlardan öğrenme, karar kaydı.
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
process.env.CORE_FIRST_SCAN_MS = "3600000";
const { registerCoreAgent } = await import("./core-agent.mjs");

function setup({ mail = false, aiHealth } = {}) {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE server_settings(k TEXT PRIMARY KEY, v TEXT NOT NULL);
  CREATE TABLE mail_log(id INTEGER PRIMARY KEY AUTOINCREMENT, created TEXT DEFAULT (datetime('now')), to_addr TEXT, kind TEXT, subject TEXT, status TEXT, error TEXT, tries INTEGER DEFAULT 0, via TEXT, body TEXT, sent TEXT);
  CREATE TABLE orders(id TEXT PRIMARY KEY, user_id TEXT, created TEXT DEFAULT (datetime('now')), status TEXT DEFAULT 'Yeni talep', data TEXT);
  CREATE TABLE payments(id TEXT PRIMARY KEY, user_id TEXT, credits INTEGER, amount INTEGER, method TEXT, status TEXT DEFAULT 'pending', created TEXT DEFAULT (datetime('now')), notified TEXT);
  CREATE TABLE creator_posts(id TEXT PRIMARY KEY, status TEXT, scheduled_at TEXT, updated TEXT DEFAULT (datetime('now')));
  CREATE TABLE ai_jobs(id TEXT PRIMARY KEY, status TEXT, created INTEGER);
  CREATE TABLE cost_events(id INTEGER PRIMARY KEY, created TEXT DEFAULT (datetime('now')), cost REAL);
  CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT, pass TEXT, email_verified INTEGER DEFAULT 0, created TEXT DEFAULT (datetime('now')));
  CREATE TABLE events(id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT, category TEXT, query TEXT, meta TEXT, session_id TEXT, created TEXT DEFAULT (datetime('now')));`);
  const routes = {};
  const route = (m, p, fn) => { routes[m + " " + p] = fn; };
  const need = (c, s, m) => { if (!c) { const e = new Error(m); e.status = s; throw e; } };
  const agent = registerCoreAgent({ db, route, need, mailReady: () => mail, aiHealth });
  const call = (m, p, args = {}) => routes[m + " " + p]({ params: {}, body: {}, user: { name: "Yönetici" }, ...args });
  return { db, agent, call };
}

test("güvenli işi kendisi yapar, para işine dokunmaz, riskli işi onaya bırakır", () => {
  const { db, agent, call } = setup({ mail: true });
  db.exec(`INSERT INTO mail_log(status,body,tries) VALUES('hata','x',4),('hata','y',4);
    INSERT INTO orders(id,created) VALUES('GM-1',datetime('now','-2 days'));
    INSERT INTO payments(id,amount,notified) VALUES('P1',100,datetime('now'));
    INSERT INTO creator_posts(id,status) VALUES('c1','hata');`);
  const r = agent.scan("test");
  assert.equal(r.autoDone, 1, "yalnız e-posta yeniden denemesi otomatik");
  assert.equal(db.prepare("SELECT COUNT(*) n FROM mail_log WHERE status='bekliyor' AND tries=0").get().n, 2);
  assert.equal(db.prepare("SELECT status FROM payments WHERE id='P1'").get().status, "pending", "havale onaylanmadı");
  assert.equal(db.prepare("SELECT status FROM creator_posts WHERE id='c1'").get().status, "hata", "paylaşım onaysız yeniden gönderilmedi");
  const s = call("GET", "/api/admin/core");
  const keys = s.open.map((f) => f.rule).sort();
  assert.deepEqual(keys, ["creator_failed", "orders_waiting", "payments_notified"]);
  assert.equal(s.open[0].level, "yuksek", "yüksek öncelik üstte");
  assert.ok(s.log.some((l) => l.kind === "otomatik" && /2 e-posta/.test(l.text)), "otomatik iş kayıtta");
  // onay: paylaşımı yeniden gönder
  const c = s.open.find((f) => f.rule === "creator_failed");
  const d = call("POST", "/api/admin/core/findings/:id/decide", { params: { id: String(c.id) }, body: { decision: "apply" } });
  assert.match(d.result, /1 paylaşım/);
  assert.equal(db.prepare("SELECT status FROM creator_posts WHERE id='c1'").get().status, "planlandi");
  // bağlantı işi: sayfaya yönlendirir, 1 gün yeniden açılmaz
  const p = s.open.find((f) => f.rule === "payments_notified");
  assert.equal(call("POST", "/api/admin/core/findings/:id/decide", { params: { id: String(p.id) }, body: { decision: "apply" } }).go, "odemeler");
  agent.scan("test");
  assert.ok(!call("GET", "/api/admin/core").open.some((f) => f.rule === "payments_notified"));
});

test("otomatik kapalıyken her şey onaya gelir; kaynağı düzelen bulgu kendiliğinden kapanır", () => {
  const { db, agent, call } = setup({ mail: true });
  call("PUT", "/api/admin/core/settings", { body: { auto: false } });
  db.exec("INSERT INTO mail_log(status,body) VALUES('hata','x')");
  assert.equal(agent.scan("test").autoDone, 0);
  const f = call("GET", "/api/admin/core").open.find((x) => x.rule === "mail_failed");
  assert.ok(f && f.action.kind === "do");
  db.exec("UPDATE mail_log SET status='gonderildi'");
  agent.scan("test");
  const s = call("GET", "/api/admin/core");
  assert.equal(s.open.length, 0);
  assert.equal(s.recent[0].status, "kendiliginden");
});

test("kararlardan öğrenir: ağırlık, ders, erteleme ve üç yanlış alarmda susturma", () => {
  const { db, agent, call } = setup();
  const decide = (id, decision, note) => call("POST", "/api/admin/core/findings/:id/decide", { params: { id: String(id) }, body: { decision, note } });
  // signup_unverified kuralını 3 kez yanlış alarm olarak işaretle (her seferinde farklı gün gibi davranmak için anahtarı sıfırla)
  for (let i = 0; i < 3; i++) {
    db.exec("DELETE FROM users"); for (let k = 0; k < 6; k++) db.prepare("INSERT INTO users(id,pass,created) VALUES(?,?,datetime('now','-2 days'))").run("u" + i + k, "p");
    db.exec("DELETE FROM core_findings WHERE rule='signup_unverified'");
    agent.scan("test");
    const f = call("GET", "/api/admin/core").open.find((x) => x.rule === "signup_unverified");
    assert.ok(f, "bulgu açıldı #" + i);
    decide(f.id, "false_alarm", i === 0 ? "Test hesapları, gerçek kullanıcı değil" : "");
  }
  const s = call("GET", "/api/admin/core");
  const r = s.rules.find((x) => x.id === "signup_unverified");
  assert.equal(r.falseAlarms, 3); assert.equal(r.weight, 0); assert.equal(r.muted, true);
  assert.ok(s.lessons.some((l) => /Test hesapları/.test(l.text)));
  assert.ok(s.log.some((l) => l.kind === "ogrenme" && /susturuldu/.test(l.text)));
  db.exec("DELETE FROM core_findings WHERE rule='signup_unverified'"); agent.scan("test");
  assert.ok(!call("GET", "/api/admin/core").open.some((x) => x.rule === "signup_unverified"), "susturulan kural bulgu açmaz");
  call("PUT", "/api/admin/core/rules/:id", { params: { id: "signup_unverified" }, body: { muted: false } });
  assert.equal(call("GET", "/api/admin/core").rules.find((x) => x.id === "signup_unverified").weight, 0.5);
  // uygulamak ağırlığı artırır, ertelenen bulgu 3 gün açılmaz
  db.exec("INSERT INTO orders(id,created) VALUES('GM-2',datetime('now','-3 days'))"); agent.scan("test");
  const o = call("GET", "/api/admin/core").open.find((x) => x.rule === "orders_waiting");
  decide(o.id, "dismiss"); agent.scan("test");
  assert.ok(!call("GET", "/api/admin/core").open.some((x) => x.rule === "orders_waiting"));
  assert.equal(call("GET", "/api/admin/core").rules.find((x) => x.id === "orders_waiting").weight, 0.85);
});

test("otomatik iş sorunu iki kez çözmezse o kuralın otomatiği kapanır", () => {
  const { db, agent, call } = setup({ mail: true });
  for (let i = 0; i < 3; i++) { db.exec("UPDATE mail_log SET status='hata'"); if (i === 0) db.exec("INSERT INTO mail_log(status,body) VALUES('hata','x')"); agent.scan("test"); }
  const s = call("GET", "/api/admin/core");
  assert.equal(s.rules.find((x) => x.id === "mail_failed").auto, false);
  assert.ok(s.log.some((l) => l.kind === "ogrenme" && /otomatik işlem iki kez/.test(l.text)));
  assert.ok(s.open.some((x) => x.rule === "mail_failed"), "artık onaya sunuluyor");
});

test("dış denetim bulguları alınır, raporda olmayanlar kapanır", () => {
  const { call } = setup();
  call("POST", "/api/admin/core/ingest", { body: { source: "ui", items: [{ key: "a", title: "Keşfet: adsız düğme", level: "orta", view: "magaza" }, { key: "b", title: "Küçük dokunma alanı" }] } });
  assert.equal(call("GET", "/api/admin/core").open.length, 2);
  call("POST", "/api/admin/core/ingest", { body: { source: "ui", items: [{ key: "a", title: "Keşfet: adsız düğme", view: "magaza" }] } });
  const s = call("GET", "/api/admin/core");
  assert.equal(s.open.length, 1); assert.equal(s.open[0].action.view, "magaza");
});

test("sunucuda yalnız yönetici erişir", async (t) => {
  const server = fileURLToPath(new URL("server.mjs", import.meta.url));
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-core-"));
  const env = { ...process.env, PORT: "0", DB_PATH: join(dir, "db"), ADMIN_EMAIL: "owner@example.test", SECRET: randomBytes(32).toString("hex"), GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "" };
  const pw = execFileSync(process.execPath, [server, "create-admin"], { env, encoding: "utf8" }).match(/Şifre: (\S+)/)[1];
  const child = spawn(process.execPath, [server], { env, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => { if (child.exitCode === null) { const e = once(child, "exit"); child.kill(); await e; } rmSync(dir, { recursive: true, force: true }); });
  const port = (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1];
  const req = async (m, p, body, tok) => { const r = await fetch(`http://127.0.0.1:${port}/api/${p}`, { method: m, headers: { "Content-Type": "application/json", ...(tok ? { Authorization: "Bearer " + tok } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, ...(await r.json()) }; };
  const admin = (await req("POST", "auth/login", { email: env.ADMIN_EMAIL, password: pw })).token;
  const member = (await req("POST", "auth/register", { email: "m@example.test", password: randomBytes(12).toString("hex") })).token;
  assert.equal((await req("GET", "admin/core")).status, 401);
  assert.equal((await req("GET", "admin/core", null, member)).status, 403);
  const s = await req("POST", "admin/core/scan", {}, admin);
  assert.equal(s.status, 200); assert.ok(Array.isArray(s.rules) && s.rules.length >= 10); assert.ok(s.settings.lastScan);
  // v6.3.1: sağlık kontrolü gerçek sürümü (index.html VERSION) verir
  const version = (await import("node:fs")).readFileSync(new URL("../index.html", import.meta.url), "utf8").match(/const VERSION="([\d.]+)"/)[1];
  assert.equal((await req("GET", "health")).build, version);
});

test("v6.13: her kural neye baktığını, son kontrolünü ve durumunu söyler; bulgu nedenini ve etkilenen kayıtları taşır", () => {
  const { db, agent, call } = setup({ mail: true });
  db.exec(`INSERT INTO orders(id,created) VALUES('GM-A',datetime('now','-3 days')),('GM-B',datetime('now','-2 days'));`);
  agent.scan("test");
  const s = call("GET", "/api/admin/core");
  assert.ok(s.rules.every((r) => r.area && r.watch && r.source), "her kuralın alanı, açıklaması ve kaynağı var");
  const o = s.rules.find((r) => r.id === "orders_waiting");
  assert.equal(o.open, 1); assert.ok(o.lastCheck, "son kontrol zamanı kayıtlı");
  assert.equal(s.rules.find((r) => r.id === "mail_failed").open, 0);
  assert.equal(s.counts.rules, s.rules.length);
  assert.equal(s.counts.healthy, s.rules.filter((r) => !r.open && !r.muted).length);
  const f = s.open.find((x) => x.rule === "orders_waiting");
  assert.equal(f.area, "Sipariş"); assert.match(f.why, /24 saat/);
  assert.deepEqual(f.refs, { n: 2, sample: ["GM-A", "GM-B"] });
});

test("v6.16.1 ai_balance: sağlayıcı 402/401 ve düşük OpenRouter bakiyesi bulgu olur, düzelince kendiliğinden kapanır", () => {
  let health = {
    fails: [{ id: "gitmapp", name: "Hostinger AI Router", primary: true, status: 402, why: "insufficient credits" },
      { id: "openai", name: "OpenAI", primary: false, status: 401, why: "invalid key" }],
    balances: [{ id: "openrouter", name: "OpenRouter", primary: false, balance: 1.25, warn: 2, note: "" }],
  };
  const { db, agent } = setup({ mail: true, aiHealth: () => health });
  agent.scan("test");
  const rows = db.prepare("SELECT key, level, title, action FROM core_findings WHERE rule='ai_balance' AND status='acik' ORDER BY key").all();
  assert.deepEqual(rows.map((r) => [r.key, r.level]), [["ai_balance:gitmapp", "yuksek"], ["ai_balance:low:openrouter", "orta"], ["ai_balance:openai", "orta"]]);
  assert.match(rows[0].title, /Hostinger AI Router bakiyesi bitti \(402\)/);
  assert.match(rows[1].title, /OpenRouter bakiyesi azaldı: \$1\.25/);
  assert.match(rows[2].title, /OpenAI anahtarı reddedildi \(401\)/);
  assert.equal(JSON.parse(rows[0].action).view, "yapay-zeka");
  health = { fails: [], balances: [{ id: "openrouter", name: "OpenRouter", primary: false, balance: 25, warn: 2, note: "" }] };
  agent.scan("test");
  assert.equal(db.prepare("SELECT COUNT(*) n FROM core_findings WHERE rule='ai_balance' AND status='acik'").get().n, 0);
});

test("v6.19.1 model_truth: seçilen model %20'den fazla başka modele düşerse bulgu, azsa sessiz", () => {
  const { db, agent } = setup({ mail: true });
  db.exec(`CREATE TABLE usage(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, created TEXT DEFAULT (datetime('now')), kind TEXT, provider TEXT, model TEXT, tokens INTEGER, credits INTEGER, requested TEXT, served TEXT);
    INSERT INTO usage(requested, model, served) VALUES ('openai/gpt-6.2','gpt-6.2','openai'),('openai/gpt-6.2','gpt-6.2','openai'),('claude-sonnet-5-5','anthropic/claude-sonnet-5.5','ana'),
      ('openai/gpt-6.2','claude-sonnet-5-5','ana'),('openai/gpt-6.2','claude-sonnet-5-5','ana'),('openai/gpt-6.2','claude-sonnet-5-5','ana');`);
  agent.scan("test");
  const f = db.prepare("SELECT level, title, detail FROM core_findings WHERE rule='model_truth' AND status='acik'").get();
  assert.ok(f, "bulgu açılmalı");
  assert.equal(f.level, "yuksek");
  assert.match(f.title, /%50 başka model/);
  assert.match(f.detail, /gpt-6\.2 → claude-sonnet-5-5 \(3\)/);
  db.exec("DELETE FROM usage WHERE model='claude-sonnet-5-5'; INSERT INTO usage(requested, model) VALUES ('x','x'),('x','x'),('x','x');");
  agent.scan("test");
  assert.equal(db.prepare("SELECT COUNT(*) n FROM core_findings WHERE rule='model_truth' AND status='acik'").get().n, 0);
});
