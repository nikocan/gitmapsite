// v6.19 Müşteri portföyü: sözleşme/tahsilat hesapları, iptal (silme yok), asistan kullanımı ve Kod Ajanı maliyeti,
// Gitmapp hesabı bağlama, yenileme uyarısı; yetki: girişsiz 401, üye 403, yönetici 200.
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
import { registerPortfolio } from "./portfolio.mjs";

function setup() {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT, credits INTEGER DEFAULT 0);
    CREATE TABLE credit_log(id INTEGER PRIMARY KEY, user_id TEXT, amount INTEGER, reason TEXT, created TEXT DEFAULT (datetime('now')));
    CREATE TABLE payments(id TEXT PRIMARY KEY, user_id TEXT, amount INTEGER, credits INTEGER, method TEXT, status TEXT, created TEXT DEFAULT (datetime('now')), paid TEXT);
    CREATE TABLE fleet_agents(id TEXT PRIMARY KEY, name TEXT, site_url TEXT, app TEXT, last_seen TEXT, version TEXT, interval_s INTEGER, revoked INTEGER DEFAULT 0, dev_project TEXT);
    CREATE TABLE agent_sessions(id TEXT PRIMARY KEY, source TEXT);
    CREATE TABLE agent_runs(id TEXT PRIMARY KEY, session_id TEXT, model TEXT, tokens INTEGER, credits REAL, created TEXT DEFAULT (datetime('now')));
    CREATE TABLE cost_events(id INTEGER PRIMARY KEY, ref TEXT, cost REAL);
    INSERT INTO users VALUES('u1','kafe@ornek.com',40);
    INSERT INTO credit_log(user_id,amount,reason) VALUES('u1',-12,'agent:x'),('u1',100,'paket');
    INSERT INTO payments(id,user_id,amount,credits,method,status) VALUES('p1','u1',50000,100,'havale','paid');
    INSERT INTO fleet_agents(id,name,app) VALUES('a1','EczaB2B','{"url":"https://eczab2b.com"}');
    INSERT INTO agent_sessions VALUES('s1','filo:a1'); INSERT INTO agent_runs(id,session_id,model,tokens,credits) VALUES('r1','s1','claude-sonnet-5-5',1000,2);
    INSERT INTO cost_events(ref,cost) VALUES('r1',0.5);`);
  const routes = {}; const logs = [];
  const route = (m, p, fn) => { routes[m + " " + p] = fn; };
  const need = (c, s, m) => { if (!c) { const e = new Error(m); e.status = s; throw e; } };
  const pf = registerPortfolio({ db, route, need, fx: () => 40, priceUsd: (model, i, o) => (i + o) / 1e6, log: (t) => logs.push(t), now: () => new Date("2026-11-30T12:00:00Z") });
  const call = (m, p, args = {}) => { try { return routes[m + " " + p]({ params: {}, body: {}, user: { name: "Yönetici" }, ...args }); } catch (e) { return { error: e.message, status: e.status }; } };
  return { db, pf, call, logs };
}

test("müşteri, sözleşme, tahsilat ve iptal: hesaplar doğru, kayıt silinmez", () => {
  const { db, call, logs } = setup();
  const c = call("POST", "/api/admin/portfolio/customers", { body: { company: "Kafe Avlu Ltd.", contact: "Ayşe", email: "ayse@kafe.test" } });
  const id = c.customer.id;
  assert.equal(call("POST", "/api/admin/portfolio/customers", { body: { company: "" } }).status, 400);
  let v = call("POST", "/api/admin/portfolio/customers/:id/contracts", { params: { id }, body: { kind: "yillik", amount: 120000, start: "2026-01-01", end: "2026-12-20", agentId: "a1" } });
  const k = v.contracts[0];
  assert.equal(k.amount, 12000000, "kuruş"); assert.equal(k.monthly, 1000000); assert.equal(k.daysLeft, 20); assert.equal(k.renewSoon, true); assert.equal(k.due, 12000000);
  assert.equal(call("POST", "/api/admin/portfolio/customers/:id/contracts", { params: { id }, body: { kind: "haftalik", amount: 1 } }).status, 400);
  assert.equal(call("POST", "/api/admin/portfolio/customers/:id/contracts", { params: { id }, body: { amount: "abc" } }).status, 400);
  assert.equal(call("POST", "/api/admin/portfolio/customers/:id/contracts", { params: { id }, body: { amount: 10, start: "2026-05-01", end: "2026-01-01" } }).status, 400);
  v = call("POST", "/api/admin/portfolio/customers/:id/collections", { params: { id }, body: { amount: 60000, contractId: k.id, paidAt: "2026-11-10" } });
  assert.equal(v.contracts[0].paid, 6000000); assert.equal(v.contracts[0].due, 6000000);
  assert.equal(call("POST", "/api/admin/portfolio/customers/:id/collections", { params: { id }, body: { amount: 0 } }).status, 400);
  const col = v.collections[0];
  v = call("POST", "/api/admin/portfolio/collections/:id/void", { params: { id: String(col.id) } });
  assert.equal(v.contracts[0].paid, 0, "iptal edilen tahsilat sayılmaz"); assert.equal(v.collections[0].voided, 1, "kayıt silinmedi");
  assert.equal(call("POST", "/api/admin/portfolio/collections/:id/void", { params: { id: String(col.id) } }).status, 409);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM portfolio_collections").get().n, 1);
  assert.ok(logs.some((l) => /Tahsilat iptal edildi/.test(l)) && !logs.some((l) => /ayse@kafe/.test(l)), "kayıt var, e-posta günlükte yok");
});

test("uygulama bağlama, Gitmapp hesabı, asistan kullanımı ve Kod Ajanı maliyeti; portföy toplamları", () => {
  const { pf, call } = setup();
  const id = call("POST", "/api/admin/portfolio/customers", { body: { company: "EczaB2B A.Ş." } }).customer.id;
  assert.equal(call("PUT", "/api/admin/portfolio/customers/:id", { params: { id }, body: { account: "yok@ornek.com" } }).status, 404);
  let v = call("PUT", "/api/admin/portfolio/customers/:id", { params: { id }, body: { account: "KAFE@ornek.com", agentId: "a1" } });
  assert.equal(v.account.credits, 40); assert.equal(v.account.spentMonth, 12); assert.equal(v.account.payments[0].amount, 50000);
  assert.equal(v.agents[0].name, "EczaB2B"); assert.equal(v.agents[0].siteUrl, "https://eczab2b.com");
  pf.recordUsage("a1", [{ day: "2026-11-30", model: "claude-opus-5-5", requests: 40, input: 600000, output: 400000, credits: 12 }, { day: "bozuk", model: "x" }]);
  pf.recordUsage("a1", [{ day: "2026-11-30", model: "claude-opus-5-5", requests: 41, input: 600000, output: 400000, credits: 12 }]);
  call("POST", "/api/admin/portfolio/customers/:id/contracts", { params: { id }, body: { kind: "yillik", amount: 48000, start: "2026-01-01", end: "2027-01-01" } });
  v = call("GET", "/api/admin/portfolio/customers/:id", { params: { id } });
  assert.equal(v.ai.month.app.length, 1); assert.equal(v.ai.month.app[0].requests, 41, "aynı gün yeniden gelince üzerine yazılır");
  assert.equal(v.ai.month.app[0].usd, 1); assert.equal(v.ai.month.app[0].tl, 4000);
  assert.equal(v.ai.month.dev[0].model, "claude-sonnet-5-5"); assert.equal(v.ai.month.dev[0].usd, 0.5); assert.equal(v.ai.month.tl, 6000);
  assert.equal(v.revenueMonth, 400000); assert.equal(v.marginMonth, 394000);
  const l = call("GET", "/api/admin/portfolio");
  assert.equal(l.totals.customers, 1); assert.equal(l.totals.arr, 4800000); assert.equal(l.totals.aiMonth, 6000);
});

const server = fileURLToPath(new URL("server.mjs", import.meta.url));
test("yetki: portföy yalnız yöneticiye açık", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-pf-"));
  const e = { ...process.env, PORT: "0", DB_PATH: join(dir, "db"), ADMIN_EMAIL: "owner@example.test", SECRET: randomBytes(32).toString("hex"), GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", CORE_FIRST_SCAN_MS: "3600000", FLEET_FIRST_MS: "3600000" };
  const password = execFileSync(process.execPath, [server, "create-admin"], { env: e, encoding: "utf8" }).match(/Şifre: (\S+)/)[1];
  const child = spawn(process.execPath, [server], { env: e, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => { if (child.exitCode === null) { const end = once(child, "exit"); child.kill(); await end; } rmSync(dir, { recursive: true, force: true }); });
  const port = (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1];
  const req = async (m, p, body, tok) => { const r = await fetch(`http://127.0.0.1:${port}/api/${p}`, { method: m, headers: { "Content-Type": "application/json", ...(tok ? { Authorization: "Bearer " + tok } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, ...(await r.json()) }; };
  const admin = (await req("POST", "auth/login", { email: e.ADMIN_EMAIL, password })).token;
  const member = (await req("POST", "auth/register", { email: "uye@example.test", password: randomBytes(12).toString("hex") })).token;
  assert.equal((await req("GET", "admin/portfolio")).status, 401);
  assert.equal((await req("GET", "admin/portfolio", null, member)).status, 403);
  assert.equal((await req("POST", "admin/portfolio/customers", { company: "X" }, member)).status, 403);
  const ok = await req("GET", "admin/portfolio", null, admin); assert.equal(ok.status, 200); assert.equal(ok.totals.customers, 0);
  const c = await req("POST", "admin/portfolio/customers", { company: "Kafe Avlu" }, admin); assert.equal(c.status, 200);
});
