import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { registerDotWorkspace } from "./dot-workspace.mjs";

const admin = { id: "admin-1", email: "admin@test.local", email_verified: 1 };
const other = { id: "other-1", email: "other@test.local", email_verified: 1 };

function makeFixture(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT, email_verified INT, credits INT DEFAULT 100, github_login TEXT, google_sub TEXT);
    CREATE TABLE apps(id TEXT PRIMARY KEY, owner_id TEXT, title TEXT, slug TEXT, category TEXT, status TEXT, listed INT, pages_url TEXT, github_repo TEXT, meta TEXT, updated TEXT, opens INT DEFAULT 0, downloads INT DEFAULT 0);
    CREATE TABLE reports(id TEXT PRIMARY KEY, user_id TEXT, kind TEXT, title TEXT, created TEXT);
    CREATE TABLE agent_sessions(id TEXT PRIMARY KEY, project_id TEXT, title TEXT, branch TEXT, pr_number INT, pr_url TEXT, status TEXT, files TEXT, updated TEXT);
    CREATE TABLE skills(id TEXT PRIMARY KEY, kind TEXT, cat TEXT, name TEXT, who TEXT, status TEXT);
    CREATE TABLE design_skills(owner TEXT, name TEXT, instruction TEXT);
    CREATE TABLE dot_reminders(user_id TEXT, project_id TEXT, id TEXT, title TEXT, due INT, state TEXT);
    CREATE TABLE events(id INTEGER PRIMARY KEY AUTOINCREMENT, created TEXT DEFAULT (datetime('now')), type TEXT, category TEXT);
    CREATE TABLE core_findings(id INTEGER PRIMARY KEY AUTOINCREMENT, level TEXT, title TEXT, rule TEXT, status TEXT);
  `);
  db.prepare("INSERT INTO users VALUES(?,?,?,120,'nikocan','gsub-1')").run(admin.id, admin.email, 1);
  db.prepare("INSERT INTO users VALUES(?,?,?,10,NULL,NULL)").run(other.id, other.email, 1);
  db.prepare("INSERT INTO apps VALUES('app-1',?,'İstanbul Studio','ist','Kurumsal','published',1,'https://ist.test','nikocan/ist','{\"kind\":\"site\"}','2026-12-10',12,3)").run(admin.id);
  db.prepare("INSERT INTO apps VALUES('app-2',?,'Nova CRM','nova','İş','draft',0,'','','{\"kind\":\"app\"}','2026-12-10',4,0)").run(admin.id);
  db.prepare("INSERT INTO reports VALUES('rep-1',?,'haftalik','Haftalık Özet','2026-12-10')").run(admin.id);
  db.prepare("INSERT INTO agent_sessions VALUES('ses-1','p1','Dot sahne','feat/dot',305,'https://github.com/demo/repo/pull/305','hazir','[\"a.js\",\"b.js\"]','2026-12-10')").run();
  db.prepare("INSERT INTO skills VALUES('sk-1','tasarim','web','Editoryal Web','herkes','yayinda')").run();
  db.prepare("INSERT INTO design_skills VALUES(?,'Noir Stil','Koyu cam yüzey')").run(admin.id);
  db.prepare("INSERT INTO dot_reminders VALUES(?,'','rem-1','Müşteriyi ara',1800000000000,'scheduled')").run(admin.id);
  db.prepare("INSERT INTO events(type,category) VALUES('view','studio'),('view','ana')").run();
  db.prepare("INSERT INTO core_findings(level,title,rule,status) VALUES('orta','Yavaş yanıt','ux','acik')").run();

  const routes = new Map();
  let now = Date.parse("2026-12-10T10:00:00+03:00");
  const need = (cond, code, message) => { if (!cond) throw Object.assign(new Error(message), { code }); };
  const api = registerDotWorkspace({
    db, need,
    route: (m, p, fn) => routes.set(m + " " + p, fn),
    clock: () => now,
    mailSummary: () => ({ connected: true, accounts: 1, total: 5, unread: 2, urgent: 1, important: 1, drafts: 1, sent: 0 })
  });
  const call = (method, path, { user = admin, body = {}, search = "", params = {}, req, res, cors } = {}) =>
    routes.get(method + " /api/admin/dot" + path)({ user, body, params, req, res, cors, url: new URL("http://localhost/" + search) });
  return { db, call, api, advance: ms => { now += ms; } };
}

test("Canlı envanter belgeler, projeler, PR'lar, istatistikler, bağlantılar, beceriler ve mailleri doğru toplar", t => {
  const f = makeFixture(t);
  const inv = f.call("GET", "/inventory");
  assert.equal(inv.counts.projects, 2);
  assert.equal(inv.counts.webPages, 1);
  assert.equal(inv.counts.apps, 1);
  assert.equal(inv.counts.published, 1);
  assert.equal(inv.counts.reports, 1);
  assert.equal(inv.counts.prs, 1);
  assert.equal(inv.counts.skills, 2);
  assert.equal(inv.counts.customSkills, 1);
  assert.equal(inv.counts.remindersPending, 1);
  assert.equal(inv.counts.mailUrgent, 1);
  assert.equal(inv.projects.items[0].title, "İstanbul Studio");
  assert.equal(inv.work.prs[0].number, 305);
  assert.equal(inv.stats.credits, 120);
  assert.equal(inv.stats.openFindings.length, 1);
  assert.ok(inv.connectors.some(c => c.id === "github" && c.connected));
});

test("Notlar kullanıcı bazında yalıtılır, aranır, sabitlenir ve silinir", t => {
  const f = makeFixture(t);
  const created = f.call("POST", "/notes", { body: { title: "Toplantı notu", body: "Fiyatlandırma güncellenecek", tags: ["Acil", "Satış"] } });
  assert.equal(created.note.title, "Toplantı notu");
  assert.deepEqual(created.note.tags, ["acil", "satış"]);
  assert.equal(f.call("GET", "/notes", { user: other }).notes.length, 0);

  const updated = f.call("PATCH", "/notes/:id", { params: { id: created.note.id }, body: { pinned: true, body: "Onaylandı" } });
  assert.equal(updated.note.pinned, true);
  assert.equal(updated.note.body, "Onaylandı");
  assert.equal(f.call("GET", "/notes", { search: "?tag=acil" }).notes.length, 1);
  assert.equal(f.call("GET", "/notes", { search: "?q=Onaylandı" }).notes.length, 1);

  f.call("DELETE", "/notes/:id", { params: { id: created.note.id } });
  assert.equal(f.call("GET", "/notes").notes.length, 0);
});

test("3D bildirimler SSE akışına anında düşer, günlük brifing üretilir ve kapatma durumu güncellenir", t => {
  const f = makeFixture(t);
  const chunks = [];
  const listeners = {};
  const fakeRes = {
    writableEnded: false, destroyed: false,
    writeHead() {},
    write(chunk) { chunks.push(chunk); }
  };
  const fakeReq = { on(ev, fn) { listeners[ev] = fn; } };
  f.call("GET", "/events", { req: fakeReq, res: fakeRes });
  assert.match(chunks[0], /event: ready/);

  const briefing = f.call("POST", "/notices", { body: { briefing: true } }).notice;
  assert.equal(briefing.kind, "daily");
  assert.equal(briefing.priority, "important");
  assert.match(briefing.summary, /1 acil e-posta/);
  assert.ok(chunks.some(c => c.includes("event: notice") && c.includes(briefing.id)));

  const acked = f.call("POST", "/notices/:id/ack", { params: { id: briefing.id }, body: { status: "dismissed" } }).notice;
  assert.equal(acked.status, "dismissed");
  assert.equal(f.call("GET", "/notices").notices.length, 0);
  listeners.close?.();
});

test("İnteraktif sunum canlı envanterden üretilir, kaydedilir ve listelenir", async t => {
  const f = makeFixture(t);
  const gen = await f.call("POST", "/presentations/generate", { body: { topic: "Yönetim Özeti", theme: "editorial" } });
  assert.ok(gen.presentation.slides.length >= 4);
  assert.match(gen.presentation.title, /Yönetim Özeti/);
  assert.equal(f.call("GET", "/presentations").presentations.length, 1);
  f.call("DELETE", "/presentations/:id", { params: { id: gen.presentation.id } });
  assert.equal(f.call("GET", "/presentations").presentations.length, 0);
});

test("Operasyon ve SLA taraması (ops-scan) kritik bulgu, Dot Fabrikası onayı, acil mail ve geciken talepleri 3B bildirime çevirir ve tekrarlamaz", t => {
  const f = makeFixture(t);
  f.db.exec(`
    CREATE TABLE dot_agents(id TEXT PRIMARY KEY, owner_id TEXT, name TEXT, role_title TEXT, category TEXT, accent TEXT, active INT, version INT, updated INT);
    CREATE TABLE dot_modules(id TEXT PRIMARY KEY, owner_id TEXT);
    CREATE TABLE dot_factory_approvals(id TEXT PRIMARY KEY, owner_id TEXT, agent_id TEXT, kind TEXT, summary TEXT, status TEXT, created INT);
    CREATE TABLE orders(id TEXT PRIMARY KEY, user_id TEXT, created TEXT, status TEXT, data TEXT);
  `);
  f.db.prepare("INSERT INTO dot_agents VALUES('DA1',?,'Finans Dot','ERP','erp','#f59e0b',1,1,100)").run(admin.id);
  f.db.prepare("INSERT INTO dot_modules VALUES('DM1',?)").run(admin.id);
  f.db.prepare("INSERT INTO dot_factory_approvals VALUES('AP1',?,'DA1','email_send','Müşteriye teklif maili gönder','pending',100)").run(admin.id);
  f.db.prepare("INSERT INTO core_findings(level,title,rule,status) VALUES('kritik','TLS süresi yaklaşıyor','ssl','acik')").run();
  f.db.prepare("INSERT INTO orders VALUES('ord-1',?,datetime('now','-72 hours'),'Yeni talep','{}')").run(admin.id);

  const inv = f.call("GET", "/inventory");
  assert.equal(inv.counts.dotAgents, 1);
  assert.equal(inv.counts.dotModules, 1);
  assert.equal(inv.counts.dotPendingApprovals, 1);
  assert.equal(inv.counts.criticalFindings, 1);
  assert.equal(inv.counts.overdueOrders, 1);

  const first = f.call("POST", "/ops-scan");
  assert.equal(first.alerts.length, 4);
  assert.equal(first.emittedCount, 4);
  assert.equal(first.counts.criticalFindings, 1);
  assert.equal(first.counts.dotPendingApprovals, 1);

  // Aynı gün tekrar tarandığında aynı uyarılar tekrar oluşturulmaz (dedupe)
  const second = f.call("POST", "/ops-scan");
  assert.equal(second.alerts.length, 4);
  assert.equal(second.emittedCount, 0);
});

test("Dot Workspace uç noktaları yetki kapısını (401 girişsiz / 403 üye / 200 yönetici) korur", async t => {
  const dir = mkdtempSync(join(tmpdir(), "gm-dot-ws-"));
  const dbPath = join(dir, "test.db");
  const env = { ...process.env, DB_PATH: dbPath, PORT: "0", ADMIN_EMAIL: "boss@test.local", SECRET: "test-secret-0123456789", DOT_POLL_MS: "0" };
  const created = execFileSync(process.execPath, ["server/server.mjs", "create-admin"], { env, encoding: "utf8" });
  const adminPass = created.match(/Şifre:\s*(\S+)/)[1];
  const proc = spawn(process.execPath, ["server/server.mjs"], { env, stdio: ["ignore", "pipe", "pipe"] });
  t.after(() => { proc.kill("SIGTERM"); rmSync(dir, { recursive: true, force: true }); });
  const baseUrl = await new Promise((resolve, reject) => {
    let out = "";
    const timer = setTimeout(() => reject(new Error("Sunucu zamanında açılmadı: " + out)), 8000);
    proc.stdout.on("data", d => {
      out += d.toString();
      const m = out.match(/Gitmapp API :(\d+)/);
      if (m) { clearTimeout(timer); resolve("http://127.0.0.1:" + m[1]); }
    });
    proc.on("exit", code => { clearTimeout(timer); reject(new Error("Sunucu kapandı: " + code)); });
  });

  const req = (path, opts = {}) => fetch(baseUrl + path, opts);
  // 1. Girişsiz -> 401
  assert.equal((await req("/api/admin/dot/inventory")).status, 401);
  // 2. Normal üye -> 403
  const reg = await req("/api/auth/register", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "uye@test.local", password: "UzunSifre123!", name: "Üye" })
  }).then(r => r.json());
  assert.equal((await req("/api/admin/dot/inventory", { headers: { Authorization: "Bearer " + reg.token } })).status, 403);
  // 3. Yönetici -> 200
  const login = await req("/api/auth/login", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "boss@test.local", password: adminPass })
  }).then(r => r.json());
  const invRes = await req("/api/admin/dot/inventory", { headers: { Authorization: "Bearer " + login.token } });
  assert.equal(invRes.status, 200);
  const invData = await invRes.json();
  assert.equal(typeof invData.counts.projects, "number");
});
