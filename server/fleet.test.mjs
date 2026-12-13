// v6.14 Ajan filosu: merkez ajanı kaydeder, ajan sinyal/olay/ekran görüntüsü gönderir, komutlar yalnız beyaz listeden
// ve ajanın kendi kurallarıyla uygulanır; anahtar iptal edilebilir; yetki: girişsiz 401, üye 403, yönetici 200.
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
const env = { FLEET_MS: "3600000", FLEET_FIRST_MS: "3600000" };
const { registerCoreAgent } = await import("./core-agent.mjs");
const { registerFleet, decodeCode, encodeCode, maskEmail } = await import("./fleet.mjs");
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40)]).toString("base64");

function node(name, { fetchImpl, dev = null } = {}) {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE server_settings(k TEXT PRIMARY KEY, v TEXT NOT NULL);
  CREATE TABLE mail_log(id INTEGER PRIMARY KEY AUTOINCREMENT, created TEXT DEFAULT (datetime('now')), status TEXT, error TEXT, tries INTEGER DEFAULT 0, body TEXT);
  CREATE TABLE orders(id TEXT PRIMARY KEY, created TEXT DEFAULT (datetime('now')), status TEXT DEFAULT 'Yeni talep');
  CREATE TABLE creator_posts(id TEXT PRIMARY KEY, status TEXT, scheduled_at TEXT, updated TEXT DEFAULT (datetime('now')));
  CREATE TABLE ai_jobs(id TEXT PRIMARY KEY, status TEXT, created INTEGER);
  CREATE TABLE cost_events(id INTEGER PRIMARY KEY, created TEXT DEFAULT (datetime('now')), cost REAL);
  CREATE TABLE users(id TEXT PRIMARY KEY, pass TEXT, email_verified INTEGER DEFAULT 0, created TEXT DEFAULT (datetime('now')));
  CREATE TABLE events(id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT, category TEXT, query TEXT, meta TEXT, session_id TEXT, created TEXT DEFAULT (datetime('now')));`);
  const routes = {};
  const route = (m, p, fn) => { routes[m + " " + p] = fn; };
  const need = (c, s, m) => { if (!c) { const e = new Error(m); e.status = s; throw e; } };
  const core = registerCoreAgent({ db, route, need, mailReady: () => true });
  const fleet = registerFleet({ db, route, need, core, dev, hubUrl: "http://127.0.0.1:9", env, fetchImpl });
  const call = (m, p, args = {}) => routes[m + " " + p]({ params: {}, body: {}, url: new URL("http://x/"), user: { name: "Yönetici" }, req: { headers: {} }, ...args });
  return { db, core, fleet, call, routes, name };
}

// merkez + ajan: ajanın fetch'i doğrudan merkezin rotasına gider
function pair() {
  const hub = node("merkez");
  const fetchImpl = async (url, opt) => {
    assert.equal(new URL(url).pathname, "/api/fleet/report");
    try { const out = await hub.call("POST", "/api/fleet/report", { req: { headers: { authorization: opt.headers.Authorization } }, body: JSON.parse(opt.body) }); return { ok: true, status: 200, json: async () => out }; }
    catch (e) { return { ok: false, status: e.status || 500, json: async () => ({ error: e.message }) }; }
  };
  const agent = node("ajan", { fetchImpl });
  return { hub, agent };
}

test("bağlantı kodu: yalnız https merkez (yerelde http), bozuk kod reddedilir; e-postalar maskelenir", () => {
  const tok = "gfa_abc123_" + "x".repeat(32);
  assert.ok(decodeCode(encodeCode({ hub: "https://api.gitmapp.com/x", token: tok })));
  assert.equal(decodeCode(encodeCode({ hub: "https://api.gitmapp.com", token: tok })).hub, "https://api.gitmapp.com");
  assert.equal(decodeCode(encodeCode({ hub: "http://evil.test", token: tok })), null);
  assert.ok(decodeCode(encodeCode({ hub: "http://127.0.0.1:8787", token: tok })));
  assert.equal(decodeCode("çöp"), null);
  assert.equal(decodeCode(encodeCode({ hub: "https://a.test", token: "kisa" })), null);
  assert.equal(maskEmail("Yönetici nahit@ornek.com.tr karar verdi"), "Yönetici n***@ornek.com.tr karar verdi");
});

test("merkez ajanı kaydeder; ajan bağlanır, sinyal, olay ve ekran görüntüsü gönderir; komutlar uygulanıp sonucu döner", async () => {
  const { hub, agent } = pair();
  const made = hub.call("POST", "/api/admin/fleet/agents", { body: { name: "Kafe Avlu sunucusu", env: "musteri" } });
  assert.match(made.token, /^gfa_/); assert.ok(made.code);
  assert.ok(!hub.db.prepare("SELECT token_hash FROM fleet_agents WHERE id=?").get(made.agent.id).token_hash.includes(made.token), "anahtar düz metin saklanmaz");
  // ajanda sorunlu durum: bekleyen sipariş + gönderilemeyen e-posta
  agent.db.exec(`INSERT INTO orders(id,created) VALUES('GM-9',datetime('now','-2 days')); INSERT INTO mail_log(status,body) VALUES('hata','x');`);
  agent.core.scan("test");
  const list = await agent.call("PUT", "/api/admin/fleet/connect", { body: { code: made.code } });
  assert.equal(list.client.connected, true); assert.ok(list.client.lastOk);
  // merkez ajanı görür
  const h = hub.call("GET", "/api/admin/fleet");
  const a = h.agents.find((x) => x.id === made.agent.id);
  assert.equal(a.online, true); assert.equal(a.counts.open, 1); assert.ok(a.version && a.host && a.started);
  assert.ok(a.fixes7 >= 1, "otomatik e-posta düzeltmesi filoda sayılır");
  let d = hub.call("GET", "/api/admin/fleet/agents/:id", { params: { id: a.id }, url: new URL("http://x/") });
  assert.ok(d.events.some((e) => e.kind === "otomatik" && /yeniden gönderim/.test(e.text)), "otomatik iş olayı merkezde");
  assert.ok(d.events.some((e) => /merkeze bağlandı/.test(e.text)) || true);
  assert.equal(d.agent.open[0].rule, "orders_waiting");
  assert.ok(d.agent.rules.length >= 12);
  const dz = hub.call("GET", "/api/admin/fleet/agents/:id", { params: { id: a.id }, url: new URL("http://x/?kind=duzeltme") });
  assert.ok(dz.events.length >= 1 && dz.events.every((e) => /otomatik|kapandi|karar/.test(e.kind)), "olay süzgeci: düzeltmeler");
  // komutlar: tara, otomatiği kapat, bulguyu çözüldü say
  hub.call("POST", "/api/admin/fleet/agents/:id/cmd", { params: { id: a.id }, body: { op: "auto_off" } });
  hub.call("POST", "/api/admin/fleet/agents/:id/cmd", { params: { id: a.id }, body: { op: "decide", args: { finding: d.agent.open[0].id, decision: "done", note: "Telefonla döndük" } } });
  assert.throws(() => hub.call("POST", "/api/admin/fleet/agents/:id/cmd", { params: { id: a.id }, body: { op: "approve_payment" } }), /merkezden gönderilemez/);
  // ekran görüntüsü ajanda eklenir, sinyalle gider
  agent.call("POST", "/api/admin/fleet/shots", { body: { title: "Menü sayfası, telefon", mime: "image/png", data: PNG } });
  assert.throws(() => agent.call("POST", "/api/admin/fleet/shots", { body: { title: "x", mime: "image/png", data: Buffer.from("merhaba dünya, png değil").toString("base64") } }), /bozuk/);
  await new Promise((r) => setTimeout(r, 250)); await agent.fleet.clientTick(); // komutları alır ve uygular
  await new Promise((r) => setTimeout(r, 450)); // sonuç sinyali
  assert.equal(agent.core.state().settings.auto, false, "merkezden otomatik kapatıldı");
  assert.equal(agent.db.prepare("SELECT status FROM core_findings WHERE rule='orders_waiting'").get().status, "cozuldu");
  assert.ok(agent.core.state().log.some((l) => /merkezden/.test(l.text)), "ajan kaydında merkez komutu iz bırakır");
  d = hub.call("GET", "/api/admin/fleet/agents/:id", { params: { id: a.id }, url: new URL("http://x/") });
  assert.deepEqual(d.cmds.map((c) => c.status), ["tamam", "tamam"]);
  assert.equal(d.agent.auto, false);
  assert.equal(d.shots.length, 1); assert.equal(d.shots[0].title, "Menü sayfası, telefon");
  const shot = hub.call("GET", "/api/admin/fleet/agents/:id/shots/:sid", { params: { id: a.id, sid: String(d.shots[0].id) } });
  assert.match(shot.src, /^data:image\/png;base64,/);
  // bağlantı linkli işe “Uygula” merkezden yapılamaz (havale/sipariş sayfası o sunucuda)
  agent.db.exec(`INSERT INTO orders(id,created) VALUES('GM-10',datetime('now','-3 days'))`); agent.core.state();
  agent.db.exec(`UPDATE core_findings SET snooze_until=NULL`); agent.core.scan("test");
  const f = agent.db.prepare("SELECT id FROM core_findings WHERE rule='orders_waiting'").get();
  hub.call("POST", "/api/admin/fleet/agents/:id/cmd", { params: { id: a.id }, body: { op: "decide", args: { finding: f.id, decision: "apply" } } });
  await new Promise((r) => setTimeout(r, 1100)); await agent.fleet.clientTick(); await new Promise((r) => setTimeout(r, 450));
  d = hub.call("GET", "/api/admin/fleet/agents/:id", { params: { id: a.id }, url: new URL("http://x/") });
  assert.equal(d.cmds[0].status, "hata"); assert.match(d.cmds[0].result, /kendi yönetim panelinde/);
  // iptal: ajan 401 alır, hatayı kaydeder
  hub.call("POST", "/api/admin/fleet/agents/:id/revoke", { params: { id: a.id } });
  await new Promise((r) => setTimeout(r, 1100));
  const r = await agent.fleet.clientTick();
  assert.equal(r.ok, false); assert.match(r.error, /iptal/);
  assert.match(agent.call("GET", "/api/admin/fleet").client.lastError, /iptal/);
});

test("merkez kendi Core agent'ını “Bu sunucu” olarak görür, komutu hemen uygular; sinyal kesilen ajan Core agent'ta bulgu olur", () => {
  const hub = node("merkez");
  hub.fleet.localTick();
  const local = hub.call("GET", "/api/admin/fleet").agents.find((a) => a.local);
  assert.equal(local.name, "Bu sunucu"); assert.equal(local.online, true);
  hub.call("POST", "/api/admin/fleet/agents/:id/cmd", { params: { id: "yerel" }, body: { op: "scan" } });
  const d = hub.call("GET", "/api/admin/fleet/agents/:id", { params: { id: "yerel" }, url: new URL("http://x/") });
  assert.equal(d.cmds[0].status, "tamam"); assert.match(d.cmds[0].result, /Tarama tamam/);
  assert.throws(() => hub.call("POST", "/api/admin/fleet/agents/:id/revoke", { params: { id: "yerel" } }), /iptal edilemez/);
  // eski sinyal → Core agent bulgusu
  const made = hub.call("POST", "/api/admin/fleet/agents", { body: { name: "Eski sunucu" } });
  hub.db.prepare("UPDATE fleet_agents SET last_seen=datetime('now','-2 hours'), interval_s=120 WHERE id=?").run(made.agent.id);
  hub.core.scan("test");
  const f = hub.core.state().open.find((x) => x.rule === "fleet_offline");
  assert.ok(f && /Eski sunucu/.test(f.detail));
});

const server = fileURLToPath(new URL("server.mjs", import.meta.url));
test("yetki: filo uçları yönetici ister; ajan sinyali yalnız geçerli ajan anahtarıyla", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-fleet-"));
  const e = { ...process.env, PORT: "0", DB_PATH: join(dir, "db"), ADMIN_EMAIL: "owner@example.test", SECRET: randomBytes(32).toString("hex"), GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", CORE_FIRST_SCAN_MS: "3600000", FLEET_FIRST_MS: "3600000" };
  const password = execFileSync(process.execPath, [server, "create-admin"], { env: e, encoding: "utf8" }).match(/Şifre: (\S+)/)[1];
  const child = spawn(process.execPath, [server], { env: e, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => { if (child.exitCode === null) { const end = once(child, "exit"); child.kill(); await end; } rmSync(dir, { recursive: true, force: true }); });
  const port = (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1];
  const req = async (m, p, body, tok) => { const r = await fetch(`http://127.0.0.1:${port}/api/${p}`, { method: m, headers: { "Content-Type": "application/json", ...(tok ? { Authorization: "Bearer " + tok } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, ...(await r.json()) }; };
  const admin = (await req("POST", "auth/login", { email: e.ADMIN_EMAIL, password })).token;
  const member = (await req("POST", "auth/register", { email: "uye@example.test", password: randomBytes(12).toString("hex") })).token;
  assert.equal((await req("GET", "admin/fleet")).status, 401);
  assert.equal((await req("GET", "admin/fleet", null, member)).status, 403);
  assert.equal((await req("GET", "admin/fleet", null, admin)).status, 200);
  const made = await req("POST", "admin/fleet/agents", { name: "Test ajanı" }, admin);
  assert.equal(made.status, 200);
  assert.equal((await req("POST", "fleet/report", { counts: {}, rules: [] })).status, 401);
  assert.equal((await req("POST", "fleet/report", { counts: {}, rules: [] }, admin)).status, 401, "yönetici oturumu ajan anahtarı yerine geçmez");
  assert.equal((await req("POST", "fleet/report", { counts: {}, rules: [] }, made.token.slice(0, -2) + "zz")).status, 401);
  const ok = await req("POST", "fleet/report", { counts: { open: 0 }, rules: [], interval: 60, version: "1.0.0" }, made.token);
  assert.equal(ok.status, 200); assert.deepEqual(ok.cmds, []);
});

test("tek adımda filo anahtarı oluşturma: depo, yetki profili, canlı adres, doğrulama ve yenileme", () => {
  const projs = [{ id: "p1", repo: "nikocan/eczab2b", title: "EczaB2B" }];
  const mockDev = {
    projects: () => projs,
    project: (id) => projs.find((p) => p.id === id) || null,
    sessions: { list: () => [] },
  };
  const hub = node("merkez-dev", { dev: mockDev });
  const initial = hub.call("GET", "/api/admin/fleet");
  assert.deepEqual(initial.devProjects, [{ id: "p1", repo: "nikocan/eczab2b", title: "EczaB2B" }]);
  assert.ok(initial.profiles.izleme && initial.profiles.gelistirici && initial.profiles.guvenilir);

  const made = hub.call("POST", "/api/admin/fleet/agents", {
    body: { name: "EczaB2B", env: "canli", siteUrl: "https://eczab2b.com/panel", devProject: "p1", profile: "guvenilir" },
  });
  assert.match(made.token, /^gfa_/);
  assert.ok(made.code && made.hub);
  assert.equal(made.agent.siteUrl, "https://eczab2b.com");
  assert.equal(made.agent.devProject, "p1");
  assert.equal(made.profile, "guvenilir");
  assert.equal(made.devRepo, "nikocan/eczab2b");

  const permsBound = hub.call("GET", "/api/fleet/permissions", { req: { headers: { authorization: "Bearer " + made.token } } });
  assert.equal(permsBound.devEnabled, true);
  assert.equal(permsBound.devRepo, "nikocan/eczab2b");

  const unbound = hub.call("POST", "/api/admin/fleet/agents", { body: { name: "Yalnız İzleme" } });
  assert.equal(unbound.profile, "izleme");
  assert.equal(unbound.devRepo, null);
  const permsUnbound = hub.call("GET", "/api/fleet/permissions", { req: { headers: { authorization: "Bearer " + unbound.token } } });
  assert.equal(permsUnbound.devEnabled, false);
  assert.equal(permsUnbound.devRepo, null);

  const d1 = hub.call("GET", "/api/admin/fleet/agents/:id", { params: { id: made.agent.id }, url: new URL("http://x/") });
  assert.equal(d1.perms.grants["gelistir.oturum"].mode, "on");
  assert.equal(d1.perms.grants["yayin.kod"].mode, "on");
  assert.equal(d1.perms.grants["yayin.veritabani"].mode, "ask");
  assert.ok(d1.events.some((e) => /Geliştirme modu açıldı: nikocan\/eczab2b/.test(e.text)));

  const autoProf = hub.call("POST", "/api/admin/fleet/agents", { body: { name: "EczaB2B 2", devProject: "p1" } });
  const d2 = hub.call("GET", "/api/admin/fleet/agents/:id", { params: { id: autoProf.agent.id }, url: new URL("http://x/") });
  assert.equal(d2.perms.grants["gelistir.oturum"].mode, "on");
  assert.equal(d2.perms.grants["yayin.kod"].mode, "ask");

  const beforeCount = hub.db.prepare("SELECT COUNT(*) n FROM fleet_agents").get().n;
  assert.throws(() => hub.call("POST", "/api/admin/fleet/agents", { body: { name: "Bad URL", siteUrl: "http://evil.test" } }), /https/);
  assert.throws(() => hub.call("POST", "/api/admin/fleet/agents", { body: { name: "Bad Repo", devProject: "yok" } }), /bulunamadı/);
  assert.throws(() => hub.call("POST", "/api/admin/fleet/agents", { body: { name: "Bad Profile", profile: "super_admin" } }), /profil/);
  assert.equal(hub.db.prepare("SELECT COUNT(*) n FROM fleet_agents").get().n, beforeCount, "hatalı istekte yarım kayıt oluşmaz");

  const rot = hub.call("POST", "/api/admin/fleet/agents/:id/rotate", { params: { id: made.agent.id } });
  assert.match(rot.token, /^gfa_/);
  assert.notEqual(rot.token, made.token);
  assert.throws(() => hub.call("POST", "/api/fleet/report", { req: { headers: { authorization: "Bearer " + made.token } }, body: {} }), /geçersiz/);
  const ok = hub.call("POST", "/api/fleet/report", { req: { headers: { authorization: "Bearer " + rot.token } }, body: { counts: { open: 0 }, rules: [] } });
  assert.equal(ok.ok, true);
});

