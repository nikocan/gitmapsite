import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { registerAppBackend } from "./app-backend.mjs";
import { registerAppFunctions } from "./app-functions.mjs";
import { registerAppBilling } from "./app-billing.mjs";
import { registerDotFactory } from "./dot-factory.mjs";
import { registerCoreAgent } from "./core-agent.mjs";
import { registerFleet } from "./fleet.mjs";
import { registerFleetBridge } from "./fleet-bridge.mjs";
import { registerPublishHosting } from "./publish-hosting.mjs";
import { buildFullstackProjectFiles } from "./fullstack-bundle.mjs";

function makeHttpErr(code, msg) {
  const e = new Error(msg);
  e.code = code;
  e.status = code;
  return e;
}

function makeRouter() {
  const routes = [];
  const need = (cond, code, msg) => { if (!cond) throw makeHttpErr(code, msg); };
  const route = (m, pat, fn) => {
    const re = new RegExp("^" + pat.replace(/:([a-zA-Z0-9_]+)/g, "(?<$1>[^/]+)") + "$");
    routes.push({ m, re, fn });
  };
  const call = async (method, rawUrl, { user = null, body = {}, headers = {} } = {}) => {
    const url = new URL(rawUrl, "https://api.gitmapp.test");
    const hit = routes.find((r) => r.m === method && r.re.test(url.pathname));
    if (!hit) return { status: 404, data: { error: "not found" } };
    const params = url.pathname.match(hit.re).groups || {};
    let status = 200;
    const req = { method, headers: Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])) };
    const res = {
      headersSent: false,
      writeHead(c) { status = c; this.headersSent = true; },
      end() {},
      setHeader() {},
    };
    try {
      const out = await hit.fn({ req, res, url, params, body, user });
      return { status, data: out };
    } catch (err) {
      return { status: err.status || err.code || 500, data: { error: err.message, code: err.code } };
    }
  };
  return { route, need, call, HttpErr: class extends Error { constructor(code, msg) { super(msg); this.code = code; this.status = code; } } };
}

test("v9.58.0: app_fn_usage_daily org bazlı API kotasını budamadan etkilenmeden zorlar ve bağımsız pakette sayar", async (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec("CREATE TABLE apps (id TEXT PRIMARY KEY, owner_id TEXT, slug TEXT, title TEXT, html TEXT DEFAULT ''); INSERT INTO apps VALUES ('a1','u1','demo','Demo','');");
  const { route, need, HttpErr } = makeRouter();
  const ownApp = (_u, id) => ({ id, owner_id: "u1", slug: "demo", title: "Demo" });
  const backend = registerAppBackend({ db, route, need, HttpErr, secret: "s12345678901234567890" });
  const fnApi = registerAppFunctions({ db, route, need, HttpErr, ownApp, appBackend: backend, secret: "s12345678901234567890" });
  const billing = registerAppBilling({ db, route, need, HttpErr, ownApp, appBackend: backend, appFunctions: fnApi, appHost: "app.gitmapp.test" });
  fnApi.setQuotaGuard(billing.checkOrgQuotaByScope);

  billing.upsertPlan("a1", { code: "free", name: "Free", priceCents: 0, maxMembers: 5, maxRecords: 50, maxFnCallsDay: 2 });
  fnApi.upsertRoute("a1", { name: "ping", kind: "db_action", method: "POST", authMode: "org_member", config: { action: "increment_counter", key: "hits", delta: 1 }, enabled: true });
  const rt = fnApi.getRoute("a1", "ping");
  const scope = "pub:demo";
  const u1 = backend.registerAppUser(scope, { email: "o1@test.com", password: "Password123" }).user;
  const oA = backend.createOrg(scope, u1.id, { name: "Org A" }).org;
  const oB = backend.createOrg(scope, u1.id, { name: "Org B" }).org;

  assert.equal((await fnApi.executeRoute({ appId: "a1", scope, routeRow: rt, method: "POST", parsedBody: {}, appUser: u1, orgMembership: { orgId: oA.id, role: "owner" } })).status, 200);
  assert.equal((await fnApi.executeRoute({ appId: "a1", scope, routeRow: rt, method: "POST", parsedBody: {}, appUser: u1, orgMembership: { orgId: oA.id, role: "owner" } })).status, 200);
  // Route log budaması kotayı sıfırlamamalı
  db.exec("DELETE FROM app_route_logs");
  const blocked = await fnApi.executeRoute({ appId: "a1", scope, routeRow: rt, method: "POST", parsedBody: {}, appUser: u1, orgMembership: { orgId: oA.id, role: "owner" } });
  assert.equal(blocked.status, 402);
  // Org B izole olmalı
  const orgBOk = await fnApi.executeRoute({ appId: "a1", scope, routeRow: rt, method: "POST", parsedBody: {}, appUser: u1, orgMembership: { orgId: oB.id, role: "owner" } });
  assert.equal(orgBOk.status, 200);

  // Bağımsız full-stack sunucu gerçek fnCallsDay sayacını döndürmeli ve 402 zorlamalı
  const files = buildFullstackProjectFiles(
    { id: "a1", title: "QuotaApp", html: "<!doctype html><html><body>OK</body></html>" },
    {
      slug: "quota-app",
      routes: [{ name: "ping", kind: "db_action", method: "POST", authMode: "org_member", config: { action: "increment_counter", key: "hits", delta: 1 }, enabled: true }],
      plans: [{ code: "free", name: "Free", priceCents: 0, currency: "TRY", interval: "month", maxMembers: 5, maxRecords: 50, maxFnCallsDay: 1, active: true }],
    }
  );
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-quota-sbx-"));
  for (const f of files) {
    const dest = path.join(dir, f.path);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, f.content, "utf8");
  }
  const port = await new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => resolve(p)); });
    s.on("error", reject);
  });
  const child = spawn(process.execPath, ["--no-warnings", path.join(dir, "server.mjs")], {
    env: { ...process.env, PORT: String(port), DB_PATH: path.join(dir, "app.sqlite"), APP_SECRET: "quota-secret-0123456789" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(() => {
    child.kill("SIGTERM");
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  });
  await new Promise((resolve, reject) => {
    let out = "";
    const timer = setTimeout(() => reject(new Error("start timeout: " + out)), 8000);
    const on = (d) => { out += d.toString(); if (out.includes("listening on :" + port)) { clearTimeout(timer); resolve(); } };
    child.stdout.on("data", on); child.stderr.on("data", on);
  });
  const base = "http://127.0.0.1:" + port;
  const reg = await (await fetch(base + "/_auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "a@b.co", password: "Password123" }) })).json();
  const org = await (await fetch(base + "/_org", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + reg.token }, body: JSON.stringify({ name: "QOrg" }) })).json();
  const hdr = { "Content-Type": "application/json", Authorization: "Bearer " + reg.token, "X-GM-Org": org.org.id };
  assert.equal((await fetch(base + "/_fn/ping", { method: "POST", headers: hdr, body: "{}" })).status, 200);
  const st = await (await fetch(base + "/_billing/status", { headers: hdr })).json();
  assert.equal(st.usage.fnCallsDay, 1);
  assert.equal((await fetch(base + "/_fn/ping", { method: "POST", headers: hdr, body: "{}" })).status, 402);
});

test("v9.58.0: dot-factory onay kararı atomiktir; eşzamanlı çift onayda yan etki 1 kez çalışır ve hatada geri alınır", async (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec("CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT, name TEXT); INSERT INTO users VALUES ('u1','u1@t.co','U1');");
  const { route, need, call } = makeRouter();
  let calls = 0;
  let shouldFail = false;
  registerDotFactory({
    db, route, need,
    onApproveAction: async () => {
      calls++;
      await new Promise((r) => setTimeout(r, 25));
      if (shouldFail) throw makeHttpErr(500, "Geçici yayın hatası");
      return { liveUrl: "https://app.gitmapp.test/demo", slug: "demo", title: "Demo" };
    },
  });
  db.prepare("INSERT INTO dot_agents(id, owner_id, name) VALUES('ag1','u1','Test Dot')").run();
  db.prepare("INSERT INTO dot_factory_approvals(id, owner_id, agent_id, kind, summary, payload_json, status) VALUES('ap1','u1','ag1','publish_preview','Yayınla','{}','pending')").run();
  const [r1, r2] = await Promise.all([
    call("POST", "/api/dot-factory/approvals/ap1/decide", { user: { id: "u1" }, body: { approve: true } }),
    call("POST", "/api/dot-factory/approvals/ap1/decide", { user: { id: "u1" }, body: { approve: true } }),
  ]);
  const codes = [r1.status, r2.status].sort();
  assert.deepEqual(codes, [200, 409]);
  assert.equal(calls, 1);

  db.prepare("INSERT INTO dot_factory_approvals(id, owner_id, agent_id, kind, summary, payload_json, status) VALUES('ap2','u1','ag1','publish_preview','Yayınla 2','{}','pending')").run();
  shouldFail = true;
  const errRes = await call("POST", "/api/dot-factory/approvals/ap2/decide", { user: { id: "u1" }, body: { approve: true } });
  assert.equal(errRes.status, 500);
  assert.equal(db.prepare("SELECT status FROM dot_factory_approvals WHERE id='ap2'").get().status, "pending");
});

test("v9.58.0: fleet-bridge giden imzalı isteklerde redirect:'error' kullanır", async (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`
    CREATE TABLE server_settings(k TEXT PRIMARY KEY, v TEXT NOT NULL);
    CREATE TABLE mail_log(id INTEGER PRIMARY KEY AUTOINCREMENT, created TEXT DEFAULT (datetime('now')), status TEXT, error TEXT, tries INTEGER DEFAULT 0, body TEXT);
    CREATE TABLE orders(id TEXT PRIMARY KEY, created TEXT DEFAULT (datetime('now')), status TEXT DEFAULT 'Yeni talep');
    CREATE TABLE creator_posts(id TEXT PRIMARY KEY, status TEXT, scheduled_at TEXT, updated TEXT DEFAULT (datetime('now')));
    CREATE TABLE ai_jobs(id TEXT PRIMARY KEY, status TEXT, created INTEGER);
    CREATE TABLE cost_events(id INTEGER PRIMARY KEY, created TEXT DEFAULT (datetime('now')), cost REAL);
    CREATE TABLE users(id TEXT PRIMARY KEY, pass TEXT, email_verified INTEGER DEFAULT 0, created TEXT DEFAULT (datetime('now')));
    CREATE TABLE apps(id TEXT PRIMARY KEY, owner_id TEXT, title TEXT);
    CREATE TABLE dot_agents(id TEXT PRIMARY KEY, active INTEGER DEFAULT 1);
    CREATE TABLE events(id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT, category TEXT, query TEXT, meta TEXT, session_id TEXT, created TEXT DEFAULT (datetime('now')));
  `);
  const { route, need, call } = makeRouter();
  const core = registerCoreAgent({ db, route, need, mailReady: () => true });
  const fleet = registerFleet({
    db, route, need, core, hubUrl: "https://api.gitmapp.com",
    env: { FLEET_MS: "3600000", FLEET_FIRST_MS: "3600000" },
  });
  let capturedOpts = null;
  registerFleetBridge({
    db, route, need, fleet, core,
    encKey: (v) => v,
    decKey: (v) => v,
    hubUrl: "https://api.gitmapp.com",
    allowLocal: true,
    fetchImpl: async (_url, opts) => {
      capturedOpts = opts;
      return new Response(JSON.stringify({ ok: true, reply: "pong" }), { status: 200 });
    },
  });
  db.prepare("INSERT INTO fleet_agents(id, name, env, token_hash) VALUES('fa1', 'Eczab2b', 'urun', 'hash123')").run();
  const cfg = await call("PUT", "/api/admin/fleet/agents/fa1/bridge", {
    user: { id: "admin", admin: true },
    body: { bridgeUrl: "http://127.0.0.1:9999/bridge", bridgeSecret: "bridge_secret_123456" },
  });
  assert.equal(cfg.status, 200);
  const ping = await call("POST", "/api/admin/fleet/agents/fa1/bridge/test", {
    user: { id: "admin", admin: true },
    body: {},
  });
  assert.equal(ping.status, 200);
  assert.equal(capturedOpts?.redirect, "error");
});

test("v9.58.0: publish-hosting tlsProbe başarısızsa ssl_status='provisioning', başarılıysa 'ready' yazar", async (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec("CREATE TABLE apps (id TEXT PRIMARY KEY, owner_id TEXT, slug TEXT, title TEXT, description TEXT DEFAULT '', category TEXT DEFAULT 'diger', price REAL DEFAULT 0, listed INTEGER DEFAULT 0, status TEXT DEFAULT 'draft', html TEXT DEFAULT ''); INSERT INTO apps(id,owner_id,slug,title) VALUES('a1','u1','demo','Demo');");
  let tlsOk = false;
  const { route, need, call } = makeRouter();
  registerPublishHosting({
    db, route, need,
    ownApp: (_u, id) => ({ id, owner_id: "u1", slug: "demo", title: "Demo" }),
    encKey: (v) => v,
    decKey: (v) => v,
    readKey: () => null,
    slugify: (s) => s.toLowerCase(),
    publicIp: "69.62.117.217",
    dnsResolver: {
      resolve4: async () => ["69.62.117.217"],
      resolveCname: async () => [],
      resolveTxt: async () => [[`gitmapp-verify=${db.prepare("SELECT verify_token FROM app_domains LIMIT 1").get().verify_token}`]],
    },
    tlsProbe: async () => ({ ok: tlsOk }),
  });

  const added = await call("POST", "/api/apps/a1/domains", { user: { id: "u1" }, body: { domain: "example.com" } });
  const did = added.data.domain.id;

  const v1 = await call("POST", `/api/apps/a1/domains/${did}/verify`, { user: { id: "u1" }, body: {} });
  assert.equal(v1.data.domain.status, "active");
  assert.equal(v1.data.domain.sslStatus, "provisioning");

  tlsOk = true;
  const v2 = await call("POST", `/api/apps/a1/domains/${did}/verify`, { user: { id: "u1" }, body: {} });
  assert.equal(v2.data.domain.sslStatus, "ready");
});

test("v9.58.0: app-backend reset-request canlı modda sendResetMail çağırır ve previewCode/varlık sızdırmaz", async (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const { route, need, HttpErr } = makeRouter();
  const sent = [];
  const backend = registerAppBackend({
    db, route, need, HttpErr, secret: "rst-secret-0123456789",
    sendResetMail: async (payload) => { sent.push(payload); },
  });
  backend.registerAppUser("pub:app1", { email: "real@test.com", password: "Password123" });

  const miss = backend.requestAppPasswordReset("pub:app1", { email: "nope@test.com" }, { exposeCode: false });
  assert.equal(miss.ok, true);
  assert.equal(miss.previewCode, undefined);
  assert.equal(sent.length, 0);

  const hit = backend.requestAppPasswordReset("pub:app1", { email: "real@test.com" }, { exposeCode: false });
  assert.equal(hit.ok, true);
  assert.equal(hit.previewCode, undefined);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].email, "real@test.com");
  assert.match(sent[0].code, /^[A-F0-9]{8}$/);
});
