import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { registerCompliance, LEGAL_VERSION } from "./compliance.mjs";
import { RULES } from "./core-agent.mjs";

function makeComplianceHarness() {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE users(
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT,
      pass TEXT,
      email_verified INTEGER DEFAULT 0,
      github_login TEXT,
      github_token TEXT,
      google_sub TEXT,
      credits INTEGER DEFAULT 5,
      nickname TEXT,
      role TEXT,
      instructions TEXT,
      avatar TEXT,
      prefs TEXT,
      session_version INTEGER NOT NULL DEFAULT 0,
      created TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE apps(
      id TEXT PRIMARY KEY,
      owner_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      slug TEXT UNIQUE,
      description TEXT,
      category TEXT,
      status TEXT DEFAULT 'draft',
      listed INTEGER DEFAULT 0,
      github_repo TEXT,
      pages_url TEXT,
      created TEXT DEFAULT (datetime('now')),
      updated TEXT DEFAULT (datetime('now')),
      published_at TEXT
    );
    CREATE TABLE user_keys(
      user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      provider TEXT,
      enc TEXT NOT NULL,
      last4 TEXT,
      created TEXT DEFAULT (datetime('now')),
      PRIMARY KEY(user_id, provider)
    );
    CREATE TABLE orders(
      id TEXT PRIMARY KEY,
      user_id TEXT,
      created TEXT DEFAULT (datetime('now')),
      updated TEXT DEFAULT (datetime('now')),
      status TEXT DEFAULT 'Yeni talep',
      data TEXT NOT NULL,
      customer_name TEXT,
      phone TEXT,
      email TEXT,
      brand TEXT,
      total REAL DEFAULT 0,
      monthly REAL DEFAULT 0,
      live_url TEXT
    );
    CREATE TABLE payments(
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      pack_id TEXT,
      credits INTEGER NOT NULL,
      amount INTEGER NOT NULL,
      currency TEXT DEFAULT 'try',
      method TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created TEXT DEFAULT (datetime('now')),
      paid TEXT,
      reference TEXT,
      billing_snapshot TEXT,
      note TEXT
    );
    CREATE TABLE user_licenses(
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      plan TEXT NOT NULL DEFAULT 'pro',
      license_key TEXT UNIQUE NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      payment_id TEXT,
      price_cents INTEGER NOT NULL DEFAULT 19900,
      currency TEXT NOT NULL DEFAULT 'usd',
      activated_at TEXT DEFAULT (datetime('now')),
      revoked_at TEXT
    );
    CREATE TABLE billing_profiles(
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      full_name TEXT DEFAULT '',
      company_name TEXT DEFAULT '',
      tax_office TEXT DEFAULT '',
      tax_id TEXT DEFAULT '',
      country TEXT DEFAULT 'TR',
      city TEXT DEFAULT '',
      address TEXT DEFAULT '',
      email TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      updated TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE credit_log(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      created TEXT DEFAULT (datetime('now')),
      amount INTEGER,
      reason TEXT
    );
    CREATE TABLE usage(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      created TEXT DEFAULT (datetime('now')),
      kind TEXT,
      provider TEXT,
      model TEXT,
      tokens INTEGER,
      credits INTEGER
    );
  `);

  const hashPw = (pw) => {
    const salt = crypto.randomBytes(8).toString("hex");
    return salt + ":" + crypto.scryptSync(pw, salt, 32).toString("hex");
  };
  const checkPw = (pw, h) => {
    if (!h) return false;
    const [salt, hex] = h.split(":");
    const a = crypto.scryptSync(pw, salt, 32);
    const b = Buffer.from(hex, "hex");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  };

  const ADMIN_EMAIL = "admin@example.test";
  db.prepare("INSERT INTO users(id,email,name,pass,email_verified,credits) VALUES(?,?,?,?,1,999)").run("usr_admin", ADMIN_EMAIL, "Admin", hashPw("AdminPass123!"));
  db.prepare("INSERT INTO users(id,email,name,pass,email_verified,credits,github_token) VALUES(?,?,?,?,1,50,?)").run("usr_1", "user@example.test", "Ayşe Demir", hashPw("UserPass123!"), "secret-gh-token-do-not-export");
  db.prepare("INSERT INTO users(id,email,name,pass,email_verified,google_sub,credits) VALUES(?,?,?,?,1,?,15)").run("usr_oauth", "oauth@example.test", "Can Kaya", null, "google-sub-999");

  db.prepare("INSERT INTO user_keys(user_id,provider,enc,last4) VALUES(?,?,?,?)").run("usr_1", "openai", "ENCRYPTED_SECRET_PAYLOAD_NEVER_LEAK", "4242");
  db.prepare("INSERT INTO apps(id,owner_id,title,slug,status) VALUES(?,?,?,?,?)").run("app_1", "usr_1", "Klinik Takvim", "klinik-takvim", "published");
  db.prepare("INSERT INTO orders(id,user_id,status,data,customer_name,email,phone,brand,total) VALUES(?,?,?,?,?,?,?,?,?)").run("ORD1", "usr_1", "Tamamlandı", "{}", "Ayşe Demir", "user@example.test", "+905550001122", "Demir Klinik", 14900);
  db.prepare("INSERT INTO payments(id,user_id,pack_id,credits,amount,method,status,reference,billing_snapshot) VALUES(?,?,?,?,?,?,?,?,?)").run("GM1001", "usr_1", "p100", 100, 14900, "stripe", "paid", "pi_test_123", JSON.stringify({ fullName: "Ayşe Demir", taxId: "1234567890" }));
  db.prepare("INSERT INTO billing_profiles(user_id,full_name,company_name,tax_id,email) VALUES(?,?,?,?,?)").run("usr_1", "Ayşe Demir", "Demir Klinik", "1234567890", "user@example.test");
  db.prepare("INSERT INTO user_licenses(id,user_id,plan,license_key,status,payment_id) VALUES(?,?,?,?,?,?)").run("LIC1", "usr_1", "pro", "GM-PRO-AAAA-BBBB-CCCC", "active", "GM1001");
  db.prepare("INSERT INTO credit_log(user_id,amount,reason) VALUES(?,?,?)").run("usr_1", 100, "Kredi satın alma");
  db.prepare("INSERT INTO usage(user_id,kind,provider,model,tokens,credits) VALUES(?,?,?,?,?,?)").run("usr_1", "build", "gitmapp", "gpt-5.4", 420, 3);

  class HttpErr extends Error { constructor(code, msg) { super(msg); this.code = code; } }
  const need = (cond, code, msg) => { if (!cond) throw new HttpErr(code, msg); };
  const routes = [];
  const route = (m, path, fn) => {
    const keys = [];
    const re = new RegExp("^" + path.replace(/:(\w+)/g, (_, k) => { keys.push(k); return "([^/]+)"; }) + "$");
    routes.push({ m, re, keys, fn });
  };
  let seq = 0;
  const rid = (n = 10) => ("id" + (++seq) + "abcdefghijkl").slice(0, n);
  const isAdmin = (u) => !!u && u.email === ADMIN_EMAIL && !!u.email_verified;

  registerCompliance({ db, route, need, rid, isAdmin, checkPw, adminEmail: ADMIN_EMAIL, siteUrl: "https://gitmapp.com" });

  const call = async (method, rawPath, { userId = null, body = {} } = {}) => {
    const url = new URL("https://api.gitmapp.com" + rawPath);
    const matched = routes.find((r) => r.m === method && r.re.test(url.pathname));
    assert.ok(matched, `Route missing: ${method} ${rawPath}`);
    const m = url.pathname.match(matched.re);
    const params = Object.fromEntries(matched.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
    const user = userId ? db.prepare("SELECT * FROM users WHERE id=?").get(userId) : null;
    try {
      const data = await matched.fn({ req: { headers: {} }, res: null, url, params, body, user });
      return { status: 200, data };
    } catch (e) {
      if (e instanceof HttpErr) return { status: e.code, data: { error: e.message } };
      throw e;
    }
  };

  return { db, call };
}

test("compliance legal meta ve GDPR/KVKK veri dışa aktarma gizli anahtar sızdırmaz", async (t) => {
  const h = makeComplianceHarness();
  t.after(() => h.db.close());

  const meta = await h.call("GET", "/api/legal/meta");
  assert.equal(meta.status, 200);
  assert.equal(meta.data.version, LEGAL_VERSION);
  assert.equal(meta.data.aiDisclosure.regulation, "EU AI Act Article 50");
  assert.ok(meta.data.subprocessors.length >= 5);
  assert.equal(meta.data.docs.accountDeletion, "https://gitmapp.com/yasal/#hesap-silme");

  // Unauthenticated export must return 401
  assert.equal((await h.call("GET", "/api/me/export")).status, 401);

  // Authenticated consent & export
  assert.equal((await h.call("POST", "/api/me/consent")).status, 401);
  const consentRes = await h.call("POST", "/api/me/consent", { userId: "usr_1", body: { termsVersion: "2026-12-18" } });
  assert.equal(consentRes.status, 200);
  assert.equal(consentRes.data.termsVersion, "2026-12-18");

  const expRes = await h.call("GET", "/api/me/export", { userId: "usr_1" });
  assert.equal(expRes.status, 200);
  const serialized = JSON.stringify(expRes.data);
  assert.equal(expRes.data.profile.email, "user@example.test");
  assert.equal(expRes.data.billingProfile.tax_id, "1234567890");
  assert.equal(expRes.data.licenses.length, 1);
  assert.equal(expRes.data.licenses[0].license_key, "GM-PRO-AAAA-BBBB-CCCC");
  assert.equal(expRes.data.apps.length, 1);
  assert.equal(expRes.data.payments.length, 1);
  assert.equal(expRes.data.connectedKeyProviders[0].last4, "4242");
  assert.ok(!serialized.includes("ENCRYPTED_SECRET_PAYLOAD_NEVER_LEAK"), "Şifreli API anahtarı asla dışa aktarılmamalı");
  assert.ok(!serialized.includes("secret-gh-token-do-not-export"), "GitHub OAuth belirteci asla dışa aktarılmamalı");
});

test("compliance uygulama içi hesap silme doğrulamaları, admin koruması ve muhasebe anonimleştirme", async (t) => {
  const h = makeComplianceHarness();
  t.after(() => h.db.close());

  // 401 unauthenticated
  assert.equal((await h.call("DELETE", "/api/me")).status, 401);
  assert.equal((await h.call("POST", "/api/me/delete")).status, 401);

  // 403 admin account protection
  const admDel = await h.call("DELETE", "/api/me", { userId: "usr_admin", body: { password: "AdminPass123!" } });
  assert.equal(admDel.status, 403);
  assert.ok(h.db.prepare("SELECT 1 FROM users WHERE id='usr_admin'").get());

  // 403 wrong password on password account
  const badPw = await h.call("DELETE", "/api/me", { userId: "usr_1", body: { password: "WrongPassword" } });
  assert.equal(badPw.status, 403);
  assert.ok(h.db.prepare("SELECT 1 FROM users WHERE id='usr_1'").get());

  // 400 missing confirm phrase on passwordless OAuth account
  const badOauth = await h.call("POST", "/api/me/delete", { userId: "usr_oauth", body: { confirm: "evet" } });
  assert.equal(badOauth.status, 400);
  assert.ok(h.db.prepare("SELECT 1 FROM users WHERE id='usr_oauth'").get());

  // 200 valid password deletion of usr_1
  const okDel = await h.call("DELETE", "/api/me", { userId: "usr_1", body: { password: "UserPass123!", reason: "Artık kullanmıyorum" } });
  assert.equal(okDel.status, 200);
  assert.equal(okDel.data.deleted, true);
  assert.equal(okDel.data.anonymizedPayments, 1);
  assert.equal(okDel.data.anonymizedOrders, 1);

  // Verify personal data removed while statutory financial row survives anonymized
  assert.equal(h.db.prepare("SELECT 1 FROM users WHERE id='usr_1'").get(), undefined);
  assert.equal(h.db.prepare("SELECT COUNT(*) n FROM apps WHERE owner_id='usr_1'").get().n, 0);
  assert.equal(h.db.prepare("SELECT COUNT(*) n FROM credit_log WHERE user_id='usr_1'").get().n, 0);
  assert.equal(h.db.prepare("SELECT COUNT(*) n FROM user_keys WHERE user_id='usr_1'").get().n, 0);
  assert.equal(h.db.prepare("SELECT COUNT(*) n FROM billing_profiles WHERE user_id='usr_1'").get().n, 0);

  const payRow = h.db.prepare("SELECT user_id,amount,status,billing_snapshot FROM payments WHERE id='GM1001'").get();
  assert.equal(payRow.user_id, null);
  assert.equal(payRow.amount, 14900);
  assert.equal(payRow.status, "paid");
  assert.equal(payRow.billing_snapshot, null);

  const licRow = h.db.prepare("SELECT user_id,status,license_key FROM user_licenses WHERE id='LIC1'").get();
  assert.equal(licRow.user_id, null);
  assert.equal(licRow.status, "active");
  assert.equal(licRow.license_key, "GM-PRO-AAAA-BBBB-CCCC");

  const ordRow = h.db.prepare("SELECT user_id,customer_name,email,phone FROM orders WHERE id='ORD1'").get();
  assert.equal(ordRow.user_id, null);
  assert.equal(ordRow.customer_name, "[silindi]");
  assert.equal(ordRow.email, null);
  assert.equal(ordRow.phone, null);

  assert.equal(h.db.prepare("SELECT COUNT(*) n FROM account_deletions").get().n, 1);

  // Subsequent export or consent with deleted user returns 401 because user no longer exists
  assert.equal((await h.call("GET", "/api/me/export", { userId: "usr_1" })).status, 401);

  // 200 valid OAuth deletion with phrase
  const okOauth = await h.call("POST", "/api/me/delete", { userId: "usr_oauth", body: { confirm: "HESABIMI SIL" } });
  assert.equal(okOauth.status, 200);
  assert.equal(h.db.prepare("SELECT 1 FROM users WHERE id='usr_oauth'").get(), undefined);
});

test("compliance içerik bildirimi ve admin 401/403/200 sınırları", async (t) => {
  const h = makeComplianceHarness();
  t.after(() => h.db.close());

  // Bad report inputs rejected
  assert.equal((await h.call("POST", "/api/legal/report", { body: { category: "invalid", details: "1234567890" } })).status, 400);
  assert.equal((await h.call("POST", "/api/legal/report", { body: { category: "ai_harmful", details: "kısa" } })).status, 400);

  // Valid report succeeds
  const rpt = await h.call("POST", "/api/legal/report", {
    userId: "usr_1",
    body: { category: "ai_harmful", targetType: "app", targetId: "app_1", details: "Üretilen sayfa zararlı bağlantı içeriyor." },
  });
  assert.equal(rpt.status, 200);
  assert.match(rpt.data.reportId, /^RPT-/);

  // Admin boundaries: 401 guest, 403 member, 200 admin
  assert.equal((await h.call("GET", "/api/admin/compliance/reports")).status, 401);
  assert.equal((await h.call("GET", "/api/admin/compliance/reports", { userId: "usr_1" })).status, 403);
  const admList = await h.call("GET", "/api/admin/compliance/reports", { userId: "usr_admin" });
  assert.equal(admList.status, 200);
  assert.equal(admList.data.reports.length, 1);

  assert.equal((await h.call("PATCH", `/api/admin/compliance/reports/${rpt.data.reportId}`, { userId: "usr_1", body: { status: "cozuldu" } })).status, 403);
  const resolved = await h.call("PATCH", `/api/admin/compliance/reports/${rpt.data.reportId}`, {
    userId: "usr_admin",
    body: { status: "cozuldu", resolutionNote: "İncelendi ve içerik kaldırıldı." },
  });
  assert.equal(resolved.status, 200);
  assert.equal(resolved.data.report.status, "cozuldu");
});

import http from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";

test("canlı API sunucusu güvenlik başlıkları, /api/app/download/meta, kayıt onayı ve hesap silme uçtan uca çalışır", async (t) => {
  const serverPath = fileURLToPath(new URL("server.mjs", import.meta.url));
  const dir = mkdtempSync(join(tmpdir(), "gm-compliance-e2e-"));
  const secret = crypto.randomBytes(32).toString("hex");
  const env = {
    ...process.env,
    NODE_ENV: "test",
    PORT: "0",
    DB_PATH: join(dir, "db"),
    SECRET: secret,
    ADMIN_EMAIL: "root-admin@example.test",
    DOT_POLL_MS: "0",
    CORE_SCAN_MS: "0",
    PERSONAL_AGENT_TICK_MS: "0",
    AUTO_RATES: "0",
  };
  const child = spawn(process.execPath, [serverPath], { env, stdio: ["ignore", "pipe", "pipe"] });
  let stderr = "";
  child.stderr.on("data", (d) => { stderr += String(d); });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const ended = once(child, "exit");
      child.kill();
      await ended;
    }
    rmSync(dir, { recursive: true, force: true });
  });
  const ready = await Promise.race([
    once(child.stdout, "data").then(([b]) => b.toString()),
    once(child, "exit").then(() => { throw new Error("API başlatılamadı: " + stderr); }),
  ]);
  const port = ready.match(/API :(\d+)/)[1];
  const base = "http://127.0.0.1:" + port;

  const metaRes = await fetch(base + "/api/app/download/meta");
  assert.equal(metaRes.status, 200);
  const metaJson = await metaRes.json();
  assert.equal(metaJson.packageId, "com.gitmapp.studio");

  const regRes = await fetch(base + "/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "e2e-user@example.test", password: "StrongPassword123", name: "E2E Kullanıcı", termsAccepted: true, termsVersion: LEGAL_VERSION }),
  });
  assert.equal(regRes.status, 200);
  assert.equal(regRes.headers.get("cache-control"), "no-store");
  assert.equal(regRes.headers.get("x-frame-options"), "DENY");
  assert.equal(regRes.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
  const reg = await regRes.json();
  assert.ok(reg.token);

  const expRes = await fetch(base + "/api/me/export", { headers: { Authorization: "Bearer " + reg.token } });
  assert.equal(expRes.status, 200);
  assert.equal(expRes.headers.get("cache-control"), "no-store");
  const exp = await expRes.json();
  assert.equal(exp.profile.email, "e2e-user@example.test");
  assert.equal(exp.consent.termsVersion, LEGAL_VERSION);
  assert.ok(exp.consent.termsAcceptedAt);

  const delRes = await fetch(base + "/api/me", {
    method: "DELETE",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + reg.token },
    body: JSON.stringify({ password: "StrongPassword123", reason: "E2E test temizliği" }),
  });
  assert.equal(delRes.status, 200);
  const delJson = await delRes.json();
  assert.equal(delJson.deleted, true);

  // Deleted user's token must immediately become invalid (401)
  const afterRes = await fetch(base + "/api/me/export", { headers: { Authorization: "Bearer " + reg.token } });
  assert.equal(afterRes.status, 401);
});

test("Core Agent compliance_reports kuralı açık bildirimleri yakalar ve çözülünce temizler", async (t) => {
  const h = makeComplianceHarness();
  t.after(() => h.db.close());

  const q = (sql) => h.db.prepare(sql);
  assert.deepEqual(RULES.compliance_reports.check({ q }), []);

  const rep = await h.call("POST", "/api/legal/report", {
    body: {
      category: "ai_harmful",
      targetType: "studio",
      targetId: "proj-42",
      details: "Otomatik üretilen metinde telif veya politika ihlali tespit edildi.",
    },
  });
  assert.equal(rep.status, 200);
  assert.equal(rep.data.ok, true);

  const items = RULES.compliance_reports.check({ q });
  assert.equal(items.length, 1);
  assert.equal(items[0].key, "compliance_reports");
  assert.equal(items[0].action.view, "yonetim");
  assert.equal(items[0].data.count, 1);
  assert.equal(items[0].data.firstId, rep.data.reportId);

  const upd = await h.call("PATCH", `/api/admin/compliance/reports/${rep.data.reportId}`, {
    userId: "usr_admin",
    body: {
      status: "cozuldu",
      note: "Yönetim panelinden kapatıldı.",
    },
  });
  assert.equal(upd.status, 200);

  assert.deepEqual(RULES.compliance_reports.check({ q }), []);
});
