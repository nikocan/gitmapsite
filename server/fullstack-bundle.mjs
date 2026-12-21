// Gitmapp Aşama 3 (v9.50.13): Çok dosyalı tam yığın (Full-Stack) Node.js 22 + SQLite + Docker
// proje üretici, izole sandbox doğrulayıcısı ve GitHub/Hostinger VPS yayın köprüsü.
// K5 uyumu: yalnızca node:* yerleşik modülleri ve göreli ./app-backend.mjs kullanılır.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { publishedBackendScript } from "./app-backend.mjs";

const SAFE_SLUG_RE = /^[a-z0-9][a-z0-9-]{0,47}$/;

export function appUsesFullstackBackend(html) {
  return /GitmappDB|GitmappBackend|GitmappAuth|GitmappOrg|GitmappFn|GitmappBilling|GitmappStorage|GitmappCron|\/_api\/|\/_auth\/|\/_org\/|\/_fn\/|\/_billing\/|\/_files\/|\/_cron\/|\/_data\//i.test(String(html || ""));
}

function safeBundleSlug(raw, fallback = "gitmapp-app") {
  const s = String(raw || "")
    .toLowerCase()
    .replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return SAFE_SLUG_RE.test(s) ? s : fallback;
}

function buildStandaloneServerJs(appTitle, appSlug, routes = [], plans = [], cronJobs = []) {
  const clientShim = publishedBackendScript("");
  const safeRoutes = (Array.isArray(routes) ? routes : []).map((r) => ({
    name: String(r.name || "").trim().toLowerCase(),
    kind: r.kind,
    method: String(r.method || "POST").toUpperCase(),
    authMode: r.authMode || r.auth_mode || "user",
    config: r.config || {},
    enabled: r.enabled !== false && r.enabled !== 0,
  })).filter((r) => r.name && (r.kind === "http_proxy" || r.kind === "db_action"));
  const routesJson = JSON.stringify(safeRoutes).replace(/<\//g, "<\\/");
  const safePlans = (Array.isArray(plans) ? plans : []).map((p) => ({
    code: String(p.code || "").trim().toLowerCase(),
    name: String(p.name || p.code || "Plan").trim(),
    priceCents: Number(p.priceCents ?? p.price_cents ?? 0) || 0,
    currency: String(p.currency || "TRY").toUpperCase(),
    interval: String(p.interval || "month").toLowerCase(),
    maxMembers: Number(p.maxMembers ?? p.max_members ?? 3) || 3,
    maxRecords: Number(p.maxRecords ?? p.max_records ?? 200) || 200,
    maxFnCallsDay: Number(p.maxFnCallsDay ?? p.max_fn_calls_day ?? 100) || 100,
    features: Array.isArray(p.features) ? p.features : [],
    stripePriceId: String(p.stripePriceId || ""),
    active: p.active !== false && p.active !== 0,
  })).filter((p) => p.code);
  const plansJson = JSON.stringify(safePlans).replace(/<\//g, "<\\/");
  const safeCronJobs = (Array.isArray(cronJobs) ? cronJobs : []).map((j) => ({
    name: String(j.name || "").trim().toLowerCase(),
    schedule: String(j.schedule || "@daily"),
    actionKind: String(j.actionKind || j.action_kind || "db_rollup"),
    config: j.config || {},
    orgId: String(j.orgId || j.org_id || ""),
    enabled: j.enabled !== false && j.enabled !== 0,
  })).filter((j) => j.name && ["fn_route", "db_cleanup", "db_rollup"].includes(j.actionKind));
  const cronJobsJson = JSON.stringify(safeCronJobs).replace(/<\//g, "<\\/");
  return `// ${appTitle} — Bağımsız Gitmapp Full-Stack Sunucu (Node.js 22 + SQLite)
// Çalıştır: npm start | Test: npm test | Docker: docker compose up -d --build
import { createHash, createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { lookup as dnsLookup } from "node:dns/promises";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";

const PORT = Number(process.env.PORT || 8080);
const DB_PATH = process.env.DB_PATH || "./data/app.sqlite";
const STORAGE_DIR = path.resolve(process.env.STORAGE_DIR || path.join(path.dirname(path.resolve(DB_PATH)), "uploads"));
const APP_SECRET = String(process.env.APP_SECRET || "").trim() || randomBytes(32).toString("hex");
const APP_AUTH_KEY = createHmac("sha256", APP_SECRET).update("gitmapp:standalone-auth:v1").digest();
const STORAGE_SIGN_KEY = createHmac("sha256", APP_SECRET).update("gitmapp:standalone-storage:v1").digest("hex");
const DEV_RESET_CODE = process.env.DEV_RESET_CODE === "1";
const DEV_BILLING_TEST = process.env.DEV_BILLING_TEST === "1";
const APP_ROUTES = ${routesJson};
const APP_PLANS = ${plansJson};
const APP_CRON_JOBS = ${cronJobsJson};
const MAX_BODY = 256 * 1024;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_JSON_UPLOAD = 8 * 1024 * 1024;
const ALLOWED_MIMES = new Set(["image/png","image/jpeg","image/webp","image/gif","application/pdf","text/plain","text/csv","application/json","application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","application/zip"]);
const INLINE_MIMES = new Set(["image/png","image/jpeg","image/webp","image/gif","application/pdf"]);
const MAX_VALUE_BYTES = 65536;
const MAX_KV_KEYS = 200;
const MAX_RECORDS = 2000;
const MAX_USERS = 5000;
const MAX_ORGS = 500;
const MAX_ORG_MEMBERS = 200;
const MAX_ORG_INVITES = 100;
const MAX_META_BYTES = 4096;
const RESET_TTL_SEC = 900;
const TOKEN_TTL_SEC = 30 * 86400;
const VALID_ROLES = new Set(["owner", "admin", "member"]);
const SERVICE_NAME = ${JSON.stringify(appSlug)};
const ROOT_DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname));
const PUBLIC_DIR = path.join(ROOT_DIR, "public");
const INDEX_HTML_PATH = path.join(PUBLIC_DIR, "index.html");
const CLIENT_BACKEND_SCRIPT = ${JSON.stringify(clientShim)};

const validCol = (n) => typeof n === "string" && /^[a-z][a-z0-9_-]{0,47}$/i.test(n);
const validId = (id) => typeof id === "string" && /^[a-zA-Z0-9._-]{1,64}$/.test(id);
const validKey = (k) => typeof k === "string" && /^[\\w.\\-:]{1,64}$/.test(k);
const validEmail = (e) => typeof e === "string" && e.length <= 160 && /^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(e);
const validOrgId = (id) => typeof id === "string" && /^org_[a-zA-Z0-9_-]{4,40}$/.test(id);
const isPrivateCol = (n) => typeof n === "string" && /^(?:my_|private_)/i.test(n);
const isOrgCol = (n) => typeof n === "string" && /^(?:org_|team_)/i.test(n);
const sha256Hex = (v) => createHash("sha256").update(String(v || "")).digest("hex");
const cleanOrgSlug = (s) => String(s || "").toLowerCase().replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "ekip";

fs.mkdirSync(path.dirname(path.resolve(DB_PATH)), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(\`
  PRAGMA journal_mode=WAL;
  PRAGMA foreign_keys=ON;
  CREATE TABLE IF NOT EXISTS app_data(
    k TEXT PRIMARY KEY,
    v TEXT,
    updated TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS app_records(
    collection TEXT NOT NULL,
    id TEXT NOT NULL,
    data TEXT NOT NULL,
    owner_id TEXT DEFAULT '',
    org_id TEXT DEFAULT '',
    created TEXT DEFAULT (datetime('now')),
    updated TEXT DEFAULT (datetime('now')),
    PRIMARY KEY(collection, id)
  );
  CREATE TABLE IF NOT EXISTS app_users(
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    name TEXT DEFAULT '',
    pass TEXT NOT NULL,
    role TEXT DEFAULT 'member',
    meta TEXT DEFAULT '{}',
    session_version INTEGER DEFAULT 0,
    created TEXT DEFAULT (datetime('now')),
    updated TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS app_orgs(
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    owner_user_id TEXT NOT NULL,
    plan TEXT DEFAULT 'free',
    meta TEXT DEFAULT '{}',
    created TEXT DEFAULT (datetime('now')),
    updated TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS app_org_members(
    org_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    role TEXT DEFAULT 'member',
    created TEXT DEFAULT (datetime('now')),
    updated TEXT DEFAULT (datetime('now')),
    PRIMARY KEY(org_id, user_id)
  );
  CREATE TABLE IF NOT EXISTS app_org_invites(
    code TEXT PRIMARY KEY,
    org_id TEXT NOT NULL,
    email TEXT DEFAULT '',
    role TEXT DEFAULT 'member',
    created_by TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used_by TEXT DEFAULT '',
    used_at TEXT DEFAULT '',
    created TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS app_password_resets(
    code_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used_at TEXT DEFAULT '',
    created TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS app_subscriptions(
    org_id TEXT PRIMARY KEY,
    plan_code TEXT NOT NULL DEFAULT 'free',
    status TEXT NOT NULL DEFAULT 'active',
    provider TEXT NOT NULL DEFAULT 'free',
    provider_sub_id TEXT DEFAULT '',
    updated INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS app_billing_events(
    provider TEXT NOT NULL,
    event_id TEXT NOT NULL,
    event_type TEXT DEFAULT '',
    created INTEGER NOT NULL,
    PRIMARY KEY(provider, event_id)
  );
  CREATE TABLE IF NOT EXISTS app_fn_usage_daily(
    org_id TEXT NOT NULL,
    day_utc TEXT NOT NULL,
    calls INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY(org_id, day_utc)
  );
    CREATE TABLE IF NOT EXISTS app_files(
    id TEXT PRIMARY KEY,
    owner_id TEXT DEFAULT '',
    org_id TEXT DEFAULT '',
    filename TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    sha256 TEXT NOT NULL,
    storage_rel TEXT NOT NULL,
    visibility TEXT NOT NULL DEFAULT 'private',
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS app_cron_jobs(
    name TEXT PRIMARY KEY,
    org_id TEXT DEFAULT '',
    schedule TEXT NOT NULL,
    action_kind TEXT NOT NULL,
    config_json TEXT NOT NULL,
    enabled INTEGER DEFAULT 1,
    last_run_at INTEGER DEFAULT 0,
    last_status TEXT DEFAULT '',
    last_error TEXT DEFAULT '',
    run_count INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS app_cron_runs(
    id TEXT PRIMARY KEY,
    job_name TEXT NOT NULL,
    status TEXT NOT NULL,
    duration_ms INTEGER NOT NULL,
    summary TEXT DEFAULT '',
    error TEXT DEFAULT '',
    created_at INTEGER NOT NULL
  );
\`);
for (const cj of APP_CRON_JOBS) {
  try {
    db.prepare("INSERT INTO app_cron_jobs(name,org_id,schedule,action_kind,config_json,enabled) VALUES(?,?,?,?,?,?) ON CONFLICT(name) DO NOTHING")
      .run(cj.name, cj.orgId || "", cj.schedule, cj.actionKind, JSON.stringify(cj.config || {}), cj.enabled ? 1 : 0);
  } catch {}
}
try { db.exec("ALTER TABLE app_records ADD COLUMN org_id TEXT DEFAULT ''"); } catch {}
db.exec("CREATE INDEX IF NOT EXISTS app_records_col_owner_idx ON app_records(collection, owner_id, updated);");
db.exec("CREATE INDEX IF NOT EXISTS app_records_col_org_idx ON app_records(collection, org_id, updated);");

const q = (sql) => db.prepare(sql);
const tx = (fn) => {
  db.exec("BEGIN IMMEDIATE");
  try { const out = fn(); db.exec("COMMIT"); return out; }
  catch (err) { try { db.exec("ROLLBACK"); } catch {} throw err; }
};
const safeJson = (s, fb = null) => { try { return JSON.parse(s); } catch { return fb; } };
const bearer = (req) => {
  const h = String(req.headers.authorization || "").trim();
  return h.toLowerCase().startsWith("bearer ") ? h.slice(7).trim() : "";
};

function sendJson(res, code, obj) {
  res.writeHead(code, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  });
  res.end(JSON.stringify(obj));
}

function sendText(res, code, text, contentType = "text/plain; charset=utf-8") {
  res.writeHead(code, {
    "Content-Type": contentType,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  });
  res.end(String(text ?? ""));
}

function readRawBody(req, limit = MAX_BODY) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > limit) { reject(Object.assign(new Error("İstek gövdesi çok büyük"), { code: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function readJson(req) {
  const raw = await readRawBody(req, MAX_BODY);
  const txt = raw.toString("utf8").trim();
  if (!txt) return {};
  try { return JSON.parse(txt); }
  catch { throw Object.assign(new Error("Geçersiz JSON"), { code: 400 }); }
}

const STATIC_MIME = {
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".html": "text/html; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
};

function runMigrations() {
  db.exec(\`
    CREATE TABLE IF NOT EXISTS schema_migrations(
      filename TEXT PRIMARY KEY,
      sha256 TEXT NOT NULL,
      applied_at TEXT DEFAULT (datetime('now'))
    );
  \`);
  const dbDir = path.join(ROOT_DIR, "db");
  const applied = [];
  if (fs.existsSync(dbDir)) {
    const sqlFiles = fs.readdirSync(dbDir).filter((f) => /^[a-zA-Z0-9._-]+\\.sql$/i.test(f)).sort();
    for (const file of sqlFiles) {
      const done = q("SELECT sha256 FROM schema_migrations WHERE filename=?").get(file);
      if (done) { applied.push(file); continue; }
      const sql = fs.readFileSync(path.join(dbDir, file), "utf8");
      tx(() => {
        db.exec(sql);
        q("INSERT INTO schema_migrations(filename, sha256) VALUES(?, ?)").run(file, sha256Hex(sql));
      });
      applied.push(file);
    }
  }
  return applied;
}

const appliedMigrations = runMigrations();
const loadedCustomRoutes = [];
const customRouteHandlers = [];

async function loadCustomRoutes() {
  const routesDir = path.join(ROOT_DIR, "server", "routes");
  if (!fs.existsSync(routesDir)) return;
  const files = fs.readdirSync(routesDir).filter((f) => /^[a-zA-Z0-9._-]+\\.mjs$/i.test(f)).sort();
  for (const file of files) {
    const mod = await import(pathToFileURL(path.join(routesDir, file)).href);
    const fn = typeof mod.handle === "function" ? mod.handle : (typeof mod.default === "function" ? mod.default : null);
    if (!fn) continue;
    customRouteHandlers.push({
      name: file.replace(/\\.mjs$/i, ""),
      prefix: typeof mod.prefix === "string" ? mod.prefix : "",
      matches: typeof mod.matches === "function" ? mod.matches : null,
      handle: fn,
    });
    loadedCustomRoutes.push(file);
  }
}

function hashPw(pw) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + scryptSync(pw, salt, 64).toString("hex");
}
function checkPw(pw, stored) {
  if (!stored || !stored.includes(":")) return false;
  const [salt, hex] = stored.split(":");
  const a = scryptSync(pw, salt, 64);
  const b = Buffer.from(hex, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}
function signTok(uid, v = 0) {
  const now = Math.floor(Date.now() / 1000);
  const p = Buffer.from(JSON.stringify({ typ: "gm_app_user", svc: SERVICE_NAME, uid, v, iat: now, exp: now + TOKEN_TTL_SEC })).toString("base64url");
  const s = createHmac("sha256", APP_AUTH_KEY).update(p).digest("base64url");
  return p + "." + s;
}
function verifyTok(tok) {
  if (!tok || typeof tok !== "string") return null;
  const dot = tok.indexOf(".");
  if (dot <= 0 || tok.indexOf(".", dot + 1) !== -1) return null;
  const p = tok.slice(0, dot), s = tok.slice(dot + 1);
  const exp = createHmac("sha256", APP_AUTH_KEY).update(p).digest("base64url");
  if (!/^[A-Za-z0-9_-]{43}$/.test(s) || s.length !== exp.length) return null;
  if (!timingSafeEqual(Buffer.from(s), Buffer.from(exp))) return null;
  const o = safeJson(Buffer.from(p, "base64url").toString("utf8"), null);
  if (!o || o.typ !== "gm_app_user" || o.svc !== SERVICE_NAME || !o.uid || o.exp <= Math.floor(Date.now() / 1000)) return null;
  return o;
}
function pubUser(r) {
  if (!r) return null;
  return { id: r.id, email: r.email, name: r.name || "", role: r.role || "member", meta: safeJson(r.meta, {}) || {}, createdAt: r.created, updatedAt: r.updated };
}
function authUser(req) {
  const p = verifyTok(bearer(req));
  if (!p) return null;
  const r = q("SELECT * FROM app_users WHERE id=?").get(p.uid);
  return r && Number(r.session_version) === Number(p.v) ? pubUser(r) : null;
}
function sanitizeObj(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw Object.assign(new Error("JSON nesnesi gerekli"), { code: 400 });
  const copy = {};
  for (const [k, v] of Object.entries(raw)) {
    if (k === "__proto__" || k === "constructor" || k === "prototype" || k === "createdAt" || k === "updatedAt" || k === "ownerId" || k === "owner_id" || k === "orgId" || k === "org_id") continue;
    copy[k] = v;
  }
  return copy;
}
function toRec(r) {
  if (!r) return null;
  const base = safeJson(r.data, {});
  return { ...(base && typeof base === "object" && !Array.isArray(base) ? base : { value: base }), id: r.id, ownerId: r.owner_id || null, orgId: r.org_id || null, createdAt: r.created, updatedAt: r.updated };
}
function pubOrg(r, extra = {}) {
  if (!r) return null;
  return { id: r.id, name: r.name, slug: r.slug, ownerUserId: r.owner_user_id, plan: r.plan || "free", meta: safeJson(r.meta, {}) || {}, createdAt: r.created, updatedAt: r.updated, ...extra };
}
function getOrgMem(orgId, userId) {
  if (!validOrgId(orgId) || !userId) return null;
  const m = q("SELECT * FROM app_org_members WHERE org_id=? AND user_id=?").get(orgId, userId);
  if (!m) return null;
  const o = q("SELECT * FROM app_orgs WHERE id=?").get(orgId);
  return o ? { org: pubOrg(o), role: m.role || "member" } : null;
}
function matchesWhere(rec, where) {
  if (!where || typeof where !== "object" || Array.isArray(where)) return true;
  for (const [k, val] of Object.entries(where)) {
    if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
    if (val === null) { if (rec[k] != null) return false; }
    else if (rec[k] !== val && String(rec[k] ?? "") !== String(val)) return false;
  }
  return true;
}
function fail(code, msg) { throw Object.assign(new Error(msg), { code }); }

function injectClientScript(html) {
  if (/data-gm-backend/.test(html)) return html;
  if (/<\\/head>/i.test(html)) return html.replace(/<\\/head>/i, CLIENT_BACKEND_SCRIPT + "</head>");
  return CLIENT_BACKEND_SCRIPT + html;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    const parts = url.pathname.split("/").filter(Boolean);

    if (url.pathname === "/health") {
      return sendJson(res, 200, {
        ok: true,
        service: SERVICE_NAME,
        db: "sqlite",
        users: q("SELECT COUNT(*) n FROM app_users").get().n,
        records: q("SELECT COUNT(*) n FROM app_records").get().n,
        migrations: appliedMigrations,
        customRoutes: loadedCustomRoutes,
      });
    }

    // /_auth/*
    if (parts[0] === "_auth") {
      const action = String(parts[1] || "").toLowerCase();
      if (parts.length !== 2) return sendJson(res, 404, { error: "Bulunamadı" });
      if (action === "register" && req.method === "POST") {
        const body = await readJson(req);
        const email = String(body.email || "").trim().toLowerCase();
        const password = String(body.password || "");
        const name = String(body.name || "").trim().slice(0, 80);
        if (!validEmail(email)) fail(400, "Geçerli bir e-posta girin");
        if (password.length < 6 || password.length > 128) fail(400, "Şifre 6-128 karakter olmalı");
        const metaStr = JSON.stringify(body.meta && typeof body.meta === "object" && !Array.isArray(body.meta) ? body.meta : {});
        if (Buffer.byteLength(metaStr, "utf8") > MAX_META_BYTES) fail(413, "Meta verisi en fazla 4 KB olabilir");
        if (q("SELECT COUNT(*) n FROM app_users").get().n >= MAX_USERS) fail(409, "Kullanıcı sınırına ulaşıldı");
        if (q("SELECT 1 FROM app_users WHERE email=?").get(email)) fail(409, "Bu e-posta zaten kayıtlı");
        const id = "u_" + randomUUID().replace(/-/g, "").slice(0, 20);
        q("INSERT INTO app_users(id,email,name,pass,meta) VALUES(?,?,?,?,?)").run(id, email, name, hashPw(password), metaStr);
        return sendJson(res, 201, { token: signTok(id, 0), user: pubUser(q("SELECT * FROM app_users WHERE id=?").get(id)) });
      }
      if (action === "login" && req.method === "POST") {
        const body = await readJson(req);
        const email = String(body.email || "").trim().toLowerCase();
        const password = String(body.password || "");
        const row = validEmail(email) ? q("SELECT * FROM app_users WHERE email=?").get(email) : null;
        if (!row || !checkPw(password, row.pass)) fail(401, "E-posta veya şifre hatalı");
        return sendJson(res, 200, { token: signTok(row.id, row.session_version), user: pubUser(row) });
      }
      if (action === "me") {
        const user = authUser(req);
        if (!user) fail(401, "Geçersiz veya süresi dolmuş oturum");
        if (req.method === "GET") return sendJson(res, 200, { user });
        if (req.method === "PATCH" || req.method === "PUT") {
          const body = await readJson(req);
          const nextName = Object.hasOwn(body, "name") ? String(body.name || "").trim().slice(0, 80) : user.name;
          const nextMeta = Object.hasOwn(body, "meta") ? JSON.stringify(body.meta && typeof body.meta === "object" && !Array.isArray(body.meta) ? body.meta : {}) : JSON.stringify(user.meta || {});
          if (Buffer.byteLength(nextMeta, "utf8") > MAX_META_BYTES) fail(413, "Meta verisi en fazla 4 KB olabilir");
          q("UPDATE app_users SET name=?, meta=?, updated=datetime('now') WHERE id=?").run(nextName, nextMeta, user.id);
          return sendJson(res, 200, { user: pubUser(q("SELECT * FROM app_users WHERE id=?").get(user.id)) });
        }
        return sendJson(res, 405, { error: "Yöntem desteklenmiyor" });
      }
      if (action === "logout" && req.method === "POST") {
        const user = authUser(req);
        if (user) q("UPDATE app_users SET session_version=session_version+1, updated=datetime('now') WHERE id=?").run(user.id);
        return sendJson(res, 200, { ok: true });
      }
      if (action === "change-password" && req.method === "POST") {
        const user = authUser(req);
        if (!user) fail(401, "Geçersiz veya süresi dolmuş oturum");
        const body = await readJson(req);
        const curPw = String(body.currentPassword || "");
        const newPw = String(body.newPassword || "");
        if (newPw.length < 6 || newPw.length > 128) fail(400, "Yeni şifre 6-128 karakter olmalı");
        const row = q("SELECT * FROM app_users WHERE id=?").get(user.id);
        if (!row || !checkPw(curPw, row.pass)) fail(401, "Mevcut şifre hatalı");
        q("UPDATE app_users SET pass=?, session_version=session_version+1, updated=datetime('now') WHERE id=?").run(hashPw(newPw), user.id);
        const upd = q("SELECT * FROM app_users WHERE id=?").get(user.id);
        return sendJson(res, 200, { ok: true, token: signTok(upd.id, upd.session_version), user: pubUser(upd) });
      }
      if (action === "reset-request" && req.method === "POST") {
        const body = await readJson(req);
        const email = String(body.email || "").trim().toLowerCase();
        const out = { ok: true, expiresInSec: RESET_TTL_SEC };
        const row = validEmail(email) ? q("SELECT id FROM app_users WHERE email=?").get(email) : null;
        if (row) {
          const code = randomBytes(4).toString("hex").toUpperCase();
          const hash = sha256Hex(SERVICE_NAME + ":" + row.id + ":" + code);
          q("INSERT OR REPLACE INTO app_password_resets(code_hash,user_id,expires_at,used_at) VALUES(?,?,?,'')").run(hash, row.id, new Date(Date.now() + RESET_TTL_SEC * 1000).toISOString());
          if (DEV_RESET_CODE) {
            out.previewCode = code;
          } else if (process.env.RESEND_API_KEY && process.env.RESET_FROM_EMAIL) {
            fetch("https://api.resend.com/emails", {
              method: "POST",
              headers: { Authorization: "Bearer " + process.env.RESEND_API_KEY, "Content-Type": "application/json" },
              body: JSON.stringify({
                from: process.env.RESET_FROM_EMAIL,
                to: [email],
                subject: SERVICE_NAME + " — Şifre sıfırlama kodu",
                text: "Şifre sıfırlama kodunuz: " + code + "\\nBu kod " + Math.round(RESET_TTL_SEC / 60) + " dakika geçerlidir.",
              }),
              redirect: "error",
              signal: AbortSignal.timeout(8000),
            }).catch(() => {});
          }
        }
        return sendJson(res, 200, out);
      }
      if (action === "reset-confirm" && req.method === "POST") {
        const body = await readJson(req);
        const email = String(body.email || "").trim().toLowerCase();
        const code = String(body.code || "").trim().toUpperCase();
        const newPw = String(body.newPassword || "");
        if (!validEmail(email) || !/^[A-F0-9]{6,16}$/.test(code) || newPw.length < 6 || newPw.length > 128) fail(400, "Geçersiz sıfırlama bilgileri");
        const row = q("SELECT * FROM app_users WHERE email=?").get(email);
        if (!row) fail(400, "Sıfırlama kodu geçersiz veya süresi dolmuş");
        const hash = sha256Hex(SERVICE_NAME + ":" + row.id + ":" + code);
        const rec = q("SELECT * FROM app_password_resets WHERE code_hash=? AND user_id=?").get(hash, row.id);
        if (!rec || rec.used_at || Date.parse(rec.expires_at) <= Date.now()) fail(400, "Sıfırlama kodu geçersiz veya süresi dolmuş");
        q("UPDATE app_password_resets SET used_at=datetime('now') WHERE code_hash=?").run(hash);
        q("UPDATE app_users SET pass=?, session_version=session_version+1, updated=datetime('now') WHERE id=?").run(hashPw(newPw), row.id);
        const upd = q("SELECT * FROM app_users WHERE id=?").get(row.id);
        return sendJson(res, 200, { ok: true, token: signTok(upd.id, upd.session_version), user: pubUser(upd) });
      }
      return sendJson(res, 405, { error: "Yöntem desteklenmiyor" });
    }

    // /_org/*
    if (parts[0] === "_org") {
      const user = authUser(req);
      if (!user) fail(401, "Organizasyon işlemleri için giriş yapın");
      if (parts.length === 1) {
        if (req.method === "GET") {
          const rows = q("SELECT o.*, m.role AS member_role, (SELECT COUNT(*) FROM app_org_members m2 WHERE m2.org_id=o.id) AS member_count FROM app_org_members m JOIN app_orgs o ON o.id=m.org_id WHERE m.user_id=? ORDER BY o.created DESC").all(user.id);
          return sendJson(res, 200, { orgs: rows.map((r) => pubOrg(r, { role: r.member_role || "member", memberCount: r.member_count || 1 })) });
        }
        if (req.method === "POST") {
          const body = await readJson(req);
          const name = String(body.name || "").trim().slice(0, 80);
          if (name.length < 2) fail(400, "Organizasyon adı en az 2 karakter olmalı");
          if (q("SELECT COUNT(*) n FROM app_orgs").get().n >= MAX_ORGS) fail(409, "Organizasyon sınırına ulaşıldı");
          let slug = cleanOrgSlug(body.slug || name);
          if (q("SELECT 1 FROM app_orgs WHERE slug=?").get(slug)) slug = slug.slice(0, 40) + "-" + randomBytes(2).toString("hex");
          const id = "org_" + randomUUID().replace(/-/g, "").slice(0, 16);
          const metaStr = JSON.stringify(body.meta && typeof body.meta === "object" && !Array.isArray(body.meta) ? body.meta : {});
          q("INSERT INTO app_orgs(id,name,slug,owner_user_id,plan,meta) VALUES(?,?,?,?,'free',?)").run(id, name, slug, user.id, metaStr);
          q("INSERT INTO app_org_members(org_id,user_id,role) VALUES(?,?,'owner')").run(id, user.id);
          return sendJson(res, 201, { org: pubOrg(q("SELECT * FROM app_orgs WHERE id=?").get(id), { role: "owner", memberCount: 1 }), membership: { orgId: id, userId: user.id, role: "owner" } });
        }
        return sendJson(res, 405, { error: "Yöntem desteklenmiyor" });
      }
      if (parts.length === 2 && parts[1] === "accept" && req.method === "POST") {
        const body = await readJson(req);
        const code = String(body.code || "").trim();
        if (!/^inv_[a-f0-9]{12}$/i.test(code)) fail(400, "Geçersiz davet kodu");
        const inv = q("SELECT * FROM app_org_invites WHERE code=?").get(code);
        if (!inv) fail(404, "Davet bulunamadı");
        if (inv.used_by || Date.parse(inv.expires_at) <= Date.now()) fail(410, "Davet geçersiz veya süresi dolmuş");
        if (inv.email && inv.email.toLowerCase() !== user.email.toLowerCase()) fail(403, "Bu davet farklı bir e-postaya tanımlanmış");
        if (q("SELECT 1 FROM app_org_members WHERE org_id=? AND user_id=?").get(inv.org_id, user.id)) fail(409, "Zaten üyesiniz");
        const cnt = q("SELECT COUNT(*) n FROM app_org_members WHERE org_id=?").get(inv.org_id).n;
        if (cnt >= MAX_ORG_MEMBERS) fail(409, "Üye sınırına ulaşıldı");
        const role = inv.role === "admin" ? "admin" : "member";
        q("INSERT INTO app_org_members(org_id,user_id,role) VALUES(?,?,?)").run(inv.org_id, user.id, role);
        q("UPDATE app_org_invites SET used_by=?, used_at=datetime('now') WHERE code=?").run(user.id, code);
        return sendJson(res, 200, { org: pubOrg(q("SELECT * FROM app_orgs WHERE id=?").get(inv.org_id), { role, memberCount: cnt + 1 }), membership: { orgId: inv.org_id, userId: user.id, role } });
      }
      const orgId = decodeURIComponent(parts[1] || "");
      const sec = String(parts[2] || "").toLowerCase();
      if (!validOrgId(orgId)) fail(400, "Geçerli organizasyon kimliği gerekli");
      const actor = getOrgMem(orgId, user.id);
      if (!actor) fail(403, "Bu organizasyonun üyesi değilsiniz");
      if (sec === "members") {
        if (parts.length === 3 && req.method === "GET") {
          const rows = q("SELECT m.user_id, m.role, m.created, u.email, u.name FROM app_org_members m JOIN app_users u ON u.id=m.user_id WHERE m.org_id=? ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, m.created ASC").all(orgId);
          return sendJson(res, 200, { members: rows.map((r) => ({ userId: r.user_id, email: r.email, name: r.name || "", role: r.role || "member", createdAt: r.created })) });
        }
        if (parts.length === 4) {
          const tid = decodeURIComponent(parts[3]);
          const target = q("SELECT * FROM app_org_members WHERE org_id=? AND user_id=?").get(orgId, tid);
          if (!target) fail(404, "Üye bulunamadı");
          if (req.method === "PATCH" || req.method === "PUT") {
            const body = await readJson(req);
            const nextRole = String(body.role || "").toLowerCase();
            if (!VALID_ROLES.has(nextRole)) fail(400, "Geçersiz rol");
            if (actor.role === "member" || (actor.role === "admin" && (target.role !== "member" || nextRole !== "member"))) fail(403, "Yetkiniz yok");
            if (target.role === "owner" && nextRole !== "owner" && q("SELECT COUNT(*) n FROM app_org_members WHERE org_id=? AND role='owner'").get(orgId).n <= 1) fail(409, "Son sahip rolü düşürülemez");
            q("UPDATE app_org_members SET role=?, updated=datetime('now') WHERE org_id=? AND user_id=?").run(nextRole, orgId, tid);
            return sendJson(res, 200, { ok: true, membership: { orgId, userId: tid, role: nextRole } });
          }
          if (req.method === "DELETE") {
            if (tid !== user.id && (actor.role === "member" || (actor.role === "admin" && target.role !== "member"))) fail(403, "Yetkiniz yok");
            if (target.role === "owner" && q("SELECT COUNT(*) n FROM app_org_members WHERE org_id=? AND role='owner'").get(orgId).n <= 1) fail(409, "Son sahip çıkarılamaz");
            q("DELETE FROM app_org_members WHERE org_id=? AND user_id=?").run(orgId, tid);
            return sendJson(res, 200, { ok: true, removed: true });
          }
        }
      }
      if (sec === "invites") {
        if (actor.role !== "owner" && actor.role !== "admin") fail(403, "Sahip veya yönetici yetkisi gerekli");
        if (parts.length === 3) {
          if (req.method === "GET") {
            const nowIso = new Date().toISOString();
            const rows = q("SELECT code, org_id, email, role, expires_at, created FROM app_org_invites WHERE org_id=? AND used_by='' ORDER BY created DESC").all(orgId);
            return sendJson(res, 200, { invites: rows.filter((r) => r.expires_at > nowIso).map((r) => ({ code: r.code, orgId: r.org_id, email: r.email || null, role: r.role, expiresAt: r.expires_at, createdAt: r.created })) });
          }
          if (req.method === "POST") {
            const body = await readJson(req);
            const role = String(body.role || "member").toLowerCase();
            if (role !== "member" && role !== "admin") fail(400, "Davet rolü 'admin' veya 'member' olmalı");
            const email = body.email ? String(body.email).trim().toLowerCase() : "";
            if (email && !validEmail(email)) fail(400, "Geçerli e-posta girin");
            if (q("SELECT COUNT(*) n FROM app_org_invites WHERE org_id=? AND used_by=''").get(orgId).n >= MAX_ORG_INVITES) fail(409, "Davet sınırına ulaşıldı");
            const hours = Math.max(1, Math.min(720, Number.isFinite(+body.expiresHours) ? Math.floor(+body.expiresHours) : 168));
            const code = "inv_" + randomBytes(6).toString("hex");
            const expiresAt = new Date(Date.now() + hours * 3600 * 1000).toISOString();
            q("INSERT INTO app_org_invites(code,org_id,email,role,created_by,expires_at,used_by,used_at) VALUES(?,?,?,?,?,?,'','')").run(code, orgId, email, role, user.id, expiresAt);
            return sendJson(res, 201, { invite: { code, orgId, email: email || null, role, expiresAt } });
          }
        }
        if (parts.length === 4 && req.method === "DELETE") {
          const r = q("DELETE FROM app_org_invites WHERE org_id=? AND code=?").run(orgId, decodeURIComponent(parts[3]));
          return sendJson(res, 200, { ok: true, deleted: r.changes > 0 });
        }
      }
      return sendJson(res, 404, { error: "Bulunamadı" });
    }

    // /_data/*
    if (parts[0] === "_data") {
      if (parts.length === 1) {
        if (req.method !== "GET") return sendJson(res, 405, { error: "Yöntem desteklenmiyor" });
        return sendJson(res, 200, { keys: q("SELECT k, updated FROM app_data ORDER BY updated DESC LIMIT ?").all(MAX_KV_KEYS) });
      }
      const key = decodeURIComponent(parts.slice(1).join("/"));
      if (!validKey(key)) fail(400, "Geçersiz anahtar");
      if (req.method === "GET") {
        const r = q("SELECT v, updated FROM app_data WHERE k=?").get(key);
        return r ? sendJson(res, 200, { value: safeJson(r.v, null), updated: r.updated }) : sendJson(res, 404, { error: "Yok" });
      }
      if (req.method === "PUT") {
        const body = await readJson(req);
        const v = JSON.stringify(body.value ?? null);
        if (Buffer.byteLength(v, "utf8") > MAX_VALUE_BYTES) fail(413, "Değer en fazla 64 KB olabilir");
        const exists = q("SELECT 1 FROM app_data WHERE k=?").get(key);
        if (!exists && q("SELECT COUNT(*) n FROM app_data").get().n >= MAX_KV_KEYS) fail(409, "Anahtar sınırı doldu");
        q("INSERT INTO app_data(k,v,updated) VALUES(?,?,datetime('now')) ON CONFLICT(k) DO UPDATE SET v=excluded.v, updated=excluded.updated").run(key, v);
        return sendJson(res, 200, { ok: true });
      }
      if (req.method === "DELETE") {
        const r = q("DELETE FROM app_data WHERE k=?").run(key);
        return r.changes > 0 ? sendJson(res, 200, { ok: true, deleted: true }) : sendJson(res, 404, { error: "Yok" });
      }
      return sendJson(res, 405, { error: "Yöntem desteklenmiyor" });
    }

    // /_api/*
    if (parts[0] === "_api") {
      const user = authUser(req);
      if (parts.length === 1) {
        if (req.method !== "GET") return sendJson(res, 405, { error: "Yöntem desteklenmiyor" });
        return sendJson(res, 200, { collections: q("SELECT collection AS name, COUNT(*) AS count, MAX(updated) AS updated FROM app_records GROUP BY collection ORDER BY collection ASC").all() });
      }
      const col = decodeURIComponent(parts[1]);
      if (!validCol(col)) fail(400, "Geçersiz koleksiyon adı");
      const reqOrgId = String(url.searchParams.get("orgId") || req.headers["x-gm-org"] || "").trim();
      const orgScoped = Boolean(reqOrgId || isOrgCol(col));
      const ownerOnly = url.searchParams.get("mine") === "1" || req.headers["x-gm-mine"] === "1" || isPrivateCol(col);
      const uid = user?.id || "";
      let orgRole = "";
      if (orgScoped) {
        if (!uid) fail(401, "Organizasyon verisine erişmek için giriş yapın");
        if (!validOrgId(reqOrgId)) fail(400, "Geçerli organizasyon kimliği (orgId) gerekli");
        const mem = getOrgMem(reqOrgId, uid);
        if (!mem) fail(403, "Bu organizasyonun üyesi değilsiniz");
        orgRole = mem.role;
      }
      if (ownerOnly && !uid) fail(401, "Bu veriye erişmek için giriş yapın");
      const orgPriv = orgRole === "owner" || orgRole === "admin";

      if (parts.length === 2) {
        if (req.method === "GET") {
          const lim = Math.max(1, Math.min(500, Number(url.searchParams.get("limit")) || 200));
          const off = Math.max(0, Number(url.searchParams.get("offset")) || 0);
          const where = safeJson(url.searchParams.get("where") || "", null);
          let rows;
          if (orgScoped && ownerOnly) rows = q("SELECT id, data, owner_id, org_id, created, updated FROM app_records WHERE collection=? AND org_id=? AND owner_id=? ORDER BY created DESC, rowid DESC").all(col, reqOrgId, uid);
          else if (orgScoped) rows = q("SELECT id, data, owner_id, org_id, created, updated FROM app_records WHERE collection=? AND org_id=? ORDER BY created DESC, rowid DESC").all(col, reqOrgId);
          else if (ownerOnly) rows = q("SELECT id, data, owner_id, org_id, created, updated FROM app_records WHERE collection=? AND org_id='' AND owner_id=? ORDER BY created DESC, rowid DESC").all(col, uid);
          else rows = q("SELECT id, data, owner_id, org_id, created, updated FROM app_records WHERE collection=? AND org_id='' ORDER BY created DESC, rowid DESC").all(col);
          let items = rows.map(toRec);
          if (where && typeof where === "object") items = items.filter((it) => matchesWhere(it, where));
          return sendJson(res, 200, { items: items.slice(off, off + lim), total: items.length });
        }
        if (req.method === "POST") {
          const body = sanitizeObj(await readJson(req));
          const id = body.id != null && validId(String(body.id)) ? String(body.id) : randomUUID().replace(/-/g, "").slice(0, 20);
          body.id = id;
          const serialized = JSON.stringify(body);
          if (Buffer.byteLength(serialized, "utf8") > MAX_VALUE_BYTES) fail(413, "Kayıt en fazla 64 KB olabilir");
          const exists = q("SELECT owner_id, org_id FROM app_records WHERE collection=? AND id=?").get(col, id);
          if (exists && orgScoped && exists.org_id !== reqOrgId) fail(403, "Bu kayıt başka bir organizasyona ait");
          if (exists && orgScoped && !orgPriv && exists.owner_id && exists.owner_id !== uid) fail(403, "Üye yalnızca kendi kaydını güncelleyebilir");
          if (exists && !orgScoped && exists.org_id) fail(403, "Bu kayıt bir organizasyona ait");
          if (exists && !orgScoped && exists.owner_id && exists.owner_id !== uid) fail(403, "Yalnızca kendi kaydınızı değiştirebilirsiniz");
          if (!exists && q("SELECT COUNT(*) n FROM app_records").get().n >= MAX_RECORDS) fail(409, "Kayıt sınırı doldu");
          if (!exists && orgScoped && reqOrgId && APP_PLANS.length) {
            const sub = q("SELECT plan_code, status FROM app_subscriptions WHERE org_id=?").get(reqOrgId);
            const code = (sub && sub.status === "active") ? sub.plan_code : "free";
            const plan = APP_PLANS.find((p) => p.code === code) || APP_PLANS.find((p) => p.code === "free") || APP_PLANS[0];
            if (plan && q("SELECT COUNT(*) n FROM app_records WHERE org_id=?").get(reqOrgId).n >= plan.maxRecords) fail(402, "QUOTA_EXCEEDED: Plan kayıt limiti doldu.");
          }
          const finalOwner = exists ? (exists.owner_id || uid) : uid;
          const finalOrg = orgScoped ? reqOrgId : (exists?.org_id || "");
          if (exists) q("UPDATE app_records SET data=?, owner_id=?, org_id=?, updated=datetime('now') WHERE collection=? AND id=?").run(serialized, finalOwner, finalOrg, col, id);
          else q("INSERT INTO app_records(collection,id,data,owner_id,org_id) VALUES(?,?,?,?,?)").run(col, id, serialized, finalOwner, finalOrg);
          return sendJson(res, 201, { item: toRec(q("SELECT id, data, owner_id, org_id, created, updated FROM app_records WHERE collection=? AND id=?").get(col, id)) });
        }
        if (req.method === "DELETE") {
          const r = orgScoped
            ? (orgPriv ? q("DELETE FROM app_records WHERE collection=? AND org_id=?").run(col, reqOrgId) : q("DELETE FROM app_records WHERE collection=? AND org_id=? AND owner_id=?").run(col, reqOrgId, uid))
            : ownerOnly
              ? q("DELETE FROM app_records WHERE collection=? AND org_id='' AND owner_id=?").run(col, uid)
              : uid
                ? q("DELETE FROM app_records WHERE collection=? AND org_id='' AND (owner_id='' OR owner_id=?)").run(col, uid)
                : q("DELETE FROM app_records WHERE collection=? AND org_id='' AND owner_id=''").run(col);
          return sendJson(res, 200, { ok: true, deletedCount: r.changes });
        }
        return sendJson(res, 405, { error: "Yöntem desteklenmiyor" });
      }
      if (parts.length === 3) {
        const id = decodeURIComponent(parts[2]);
        if (!validId(id)) fail(400, "Geçersiz kayıt kimliği");
        if (req.method === "GET") {
          const row = q("SELECT id, data, owner_id, org_id, created, updated FROM app_records WHERE collection=? AND id=?").get(col, id);
          if (!row || (orgScoped && row.org_id !== reqOrgId) || (!orgScoped && row.org_id) || (ownerOnly && row.owner_id !== uid)) return sendJson(res, 404, { error: "Kayıt bulunamadı" });
          return sendJson(res, 200, { item: toRec(row) });
        }
        if (req.method === "PUT" || req.method === "PATCH") {
          const row = q("SELECT data, owner_id, org_id FROM app_records WHERE collection=? AND id=?").get(col, id);
          if (!row) return sendJson(res, 404, { error: "Kayıt bulunamadı" });
          if (orgScoped) {
            if (row.org_id !== reqOrgId) fail(403, "Bu kayıt başka bir organizasyona ait");
            if (!orgPriv && row.owner_id && row.owner_id !== uid) fail(403, "Üye yalnızca kendi kaydını güncelleyebilir");
          } else if (row.org_id) fail(403, "Bu kayıt bir organizasyona ait");
          else if (row.owner_id && row.owner_id !== uid) fail(403, "Yalnızca kendi kaydınızı değiştirebilirsiniz");
          const patch = sanitizeObj(await readJson(req)); delete patch.id;
          const merged = { ...(safeJson(row.data, {}) || {}), ...patch, id };
          const serialized = JSON.stringify(merged);
          if (Buffer.byteLength(serialized, "utf8") > MAX_VALUE_BYTES) fail(413, "Kayıt en fazla 64 KB olabilir");
          q("UPDATE app_records SET data=?, updated=datetime('now') WHERE collection=? AND id=?").run(serialized, col, id);
          return sendJson(res, 200, { item: toRec(q("SELECT id, data, owner_id, org_id, created, updated FROM app_records WHERE collection=? AND id=?").get(col, id)) });
        }
        if (req.method === "DELETE") {
          const row = q("SELECT owner_id, org_id FROM app_records WHERE collection=? AND id=?").get(col, id);
          if (!row) return sendJson(res, 404, { error: "Kayıt bulunamadı" });
          if (orgScoped) {
            if (row.org_id !== reqOrgId) fail(403, "Bu kayıt başka bir organizasyona ait");
            if (!orgPriv && row.owner_id && row.owner_id !== uid) fail(403, "Üye yalnızca kendi kaydını silebilir");
          } else if (row.org_id) fail(403, "Bu kayıt bir organizasyona ait");
          else if (row.owner_id && row.owner_id !== uid) fail(403, "Yalnızca kendi kaydınızı silebilirsiniz");
          q("DELETE FROM app_records WHERE collection=? AND id=?").run(col, id);
          return sendJson(res, 200, { ok: true, deleted: true });
        }
        return sendJson(res, 405, { error: "Yöntem desteklenmiyor" });
      }
      return sendJson(res, 404, { error: "Bulunamadı" });
    }

    // Özel Sunucu API Rotaları (/_fn/:name) — process.env[KEY] üzerinden gizli anahtar kullanır
    if (url.pathname.startsWith("/_fn/")) {
      const fnName = decodeURIComponent(url.pathname.slice(5).split("/")[0] || "").trim().toLowerCase();
      const rt = APP_ROUTES.find((r) => r.enabled && r.name === fnName);
      if (!rt) return sendJson(res, 404, { ok: false, error: "Rota bulunamadı." });
      const reqMethod = String(req.method || "POST").toUpperCase();
      if (rt.method !== "*" && reqMethod !== rt.method) return sendJson(res, 405, { ok: false, error: "Bu rota yalnızca " + rt.method + " metodunu kabul eder." });
      const fnUser = authUser(req);
      const fnOrgId = String(req.headers["x-gm-org"] || url.searchParams.get("orgId") || "").trim();
      const fnMem = (fnUser && fnOrgId) ? getOrgMem(fnOrgId, fnUser.id) : null;
      if (rt.authMode === "user" && !fnUser) return sendJson(res, 401, { ok: false, error: "Bu rota için kullanıcı girişi gerekli." });
      if (rt.authMode === "org_member" && (!fnUser || !fnMem)) return sendJson(res, fnUser ? 403 : 401, { ok: false, error: "Organizasyon üyeliği gerekli." });
      if (rt.authMode === "org_admin" && (!fnUser || !fnMem || !["owner", "admin"].includes(fnMem.role))) return sendJson(res, fnUser ? 403 : 401, { ok: false, error: "Organizasyon yönetici yetkisi gerekli." });
      if (fnOrgId && fnMem) {
        const dayUtc = new Date().toISOString().slice(0, 10);
        if (APP_PLANS.length > 0) {
          const sub = q("SELECT * FROM app_subscriptions WHERE org_id=?").get(fnOrgId);
          const pCode = (sub && sub.status === "active") ? sub.plan_code : "free";
          const plan = APP_PLANS.find((p) => p.code === pCode) || APP_PLANS.find((p) => p.code === "free") || APP_PLANS[0] || null;
          if (plan && Number(plan.maxFnCallsDay) >= 0) {
            const used = q("SELECT calls FROM app_fn_usage_daily WHERE org_id=? AND day_utc=?").get(fnOrgId, dayUtc)?.calls || 0;
            if (used >= Number(plan.maxFnCallsDay)) {
              return sendJson(res, 402, { ok: false, code: "QUOTA_EXCEEDED", error: "Günlük API çağrı kotası aşıldı (" + used + "/" + plan.maxFnCallsDay + ")." });
            }
          }
        }
        q("INSERT INTO app_fn_usage_daily(org_id,day_utc,calls) VALUES(?,?,1) ON CONFLICT(org_id,day_utc) DO UPDATE SET calls=app_fn_usage_daily.calls + 1").run(fnOrgId, dayUtc);
      }
      const chunks = []; let totalB = 0;
      if (!["GET", "HEAD"].includes(reqMethod)) {
        for await (const ch of req) { totalB += ch.length; if (totalB > MAX_BODY) fail(413, "İstek gövdesi çok büyük"); chunks.push(ch); }
      }
      const rawBuf = Buffer.concat(chunks);
      const parsedBody = rawBuf.length ? (safeJson(rawBuf.toString("utf8"), { raw: rawBuf.toString("utf8") }) || {}) : {};
      const cfg = rt.config || {};
      const readEnvSecret = (k) => String(process.env[k] || "");
      const usedSecrets = Object.entries(process.env).filter(([k, v]) => /^[A-Z][A-Z0-9_]{1,63}$/.test(k) && String(v || "").length >= 4 && !["PORT","HOST","PATH","HOME","USER","SHELL","PWD","DB_PATH","APP_SECRET"].includes(k)).map(([, v]) => String(v));
      const redact = (t) => { let o = String(t || ""); for (const s of usedSecrets) { if (s.length >= 4) o = o.split(s).join("[GIZLI]"); } return o; };
      if (cfg.verifyHmacSecret) {
        const hs = readEnvSecret(cfg.verifyHmacSecret);
        if (!hs) return sendJson(res, 422, { ok: false, error: "Gizli anahtar tanımlı değil: " + cfg.verifyHmacSecret });
        const sig = String(req.headers[(cfg.verifyHmacHeader || "x-gm-signature").toLowerCase()] || "").replace(/^sha256=/i, "").trim().toLowerCase();
        const exp = createHmac("sha256", hs).update(rawBuf).digest("hex");
        if (!/^[0-9a-f]{64}$/.test(sig) || !timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(exp, "hex"))) return sendJson(res, 401, { ok: false, error: "Geçersiz HMAC imzası." });
      }
      const queryObj = Object.fromEntries(url.searchParams.entries());
      const renderTpl = (tpl, urlEnc) => {
        if (tpl == null) return tpl;
        if (typeof tpl === "string") {
          const getByPath = (o, p) => p.reduce((acc, k) => (acc && typeof acc === "object" && !["__proto__","constructor","prototype"].includes(k)) ? acc[k] : undefined, o);
          const pick = (expr) => {
            const [root, ...rest] = expr.trim().split(".");
            if (root === "secret") { const k = rest.join("."); const v = readEnvSecret(k); if (!v) fail(422, "Gizli anahtar tanımlı değil: " + k); return v; }
            if (root === "body") return getByPath(parsedBody, rest) ?? "";
            if (root === "query") return queryObj[rest.join(".")] ?? "";
            if (root === "user") return ["id","email","name"].includes(rest[0]) ? (fnUser?.[rest[0]] ?? "") : "";
            if (root === "org") return rest[0] === "id" ? (fnMem ? fnOrgId : "") : (rest[0] === "role" ? (fnMem?.role || "") : "");
            return "";
          };
          if (!urlEnc) { const ex = tpl.match(/^\\{\\{\\s*([a-zA-Z0-9_.\\-]+)\\s*\\}\\}$/); if (ex) return pick(ex[1]); }
          return tpl.replace(/\\{\\{\\s*([a-zA-Z0-9_.\\-]+)\\s*\\}\\}/g, (_, e) => { const v = pick(e); const s = typeof v === "object" ? JSON.stringify(v) : String(v ?? ""); return urlEnc ? encodeURIComponent(s) : s; });
        }
        if (Array.isArray(tpl)) return tpl.map((x) => renderTpl(x, urlEnc));
        if (typeof tpl === "object") { const o = {}; for (const [k, v] of Object.entries(tpl)) { if (["__proto__","constructor","prototype"].includes(k)) continue; o[k] = renderTpl(v, urlEnc); } return o; }
        return tpl;
      };
      if (rt.kind === "http_proxy") {
        const rawT = String(cfg.targetUrl || "").trim();
        const sm = rawT.match(/^([a-zA-Z][a-zA-Z0-9+.\\-]*):\\/\\/([^/?#]+)(.*)$/);
        if (!sm || /\\{\\{|\\}\\}/.test(sm[1] + sm[2])) return sendJson(res, 400, { ok: false, error: "Hedef URL şema ve host sabit olmalıdır." });
        const finalUrl = sm[1].toLowerCase() + "://" + sm[2] + renderTpl(sm[3], true);
        let parsedU; try { parsedU = new URL(finalUrl); } catch { return sendJson(res, 400, { ok: false, error: "Geçersiz hedef URL." }); }
        if (parsedU.protocol !== "https:" || parsedU.username || parsedU.password) return sendJson(res, 400, { ok: false, error: "Yalnızca HTTPS hedeflerine izin verilir." });
        const host = parsedU.hostname.replace(/^\\[|\\]$/g, "").toLowerCase();
        const isPriv = (ip) => {
          const r = String(ip || "").toLowerCase();
          const m4 = r.match(/^::ffff:(\\d+\\.\\d+\\.\\d+\\.\\d+)$/);
          const v4 = m4 ? m4[1] : (net.isIPv4(r) ? r : null);
          if (v4) { const [a, b] = v4.split(".").map(Number); return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224; }
          if (net.isIPv6(r)) { const h = parseInt((r.split(":")[0] || "0"), 16); return r === "::" || r === "::1" || (h & 0xfe00) === 0xfc00 || (h & 0xffc0) === 0xfe80 || r.startsWith("::ffff:"); }
          return true;
        };
        if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return sendJson(res, 400, { ok: false, error: "Yerel host engellendi." });
        if (net.isIP(host)) { if (isPriv(host)) return sendJson(res, 400, { ok: false, error: "Özel IP engellendi." }); }
        else { const recs = await dnsLookup(host, { all: true, verbatim: true }); if (!recs.length || recs.some((x) => isPriv(x.address))) return sendJson(res, 400, { ok: false, error: "Güvensiz DNS sonucu engellendi." }); }
        const outH = {};
        for (const [k, v] of Object.entries(cfg.headers || {})) {
          if (["host","content-length","connection","transfer-encoding"].includes(k.toLowerCase())) continue;
          outH[k] = String(renderTpl(v, false));
        }
        const upM = String(cfg.upstreamMethod || "POST").toUpperCase();
        const opts = { method: upM, headers: outH, redirect: "manual", signal: AbortSignal.timeout(Math.min(Math.max(Number(cfg.timeoutMs) || 8000, 1000), 15000)) };
        if (!["GET", "HEAD"].includes(upM)) {
          const p = cfg.bodyTemplate !== undefined ? renderTpl(cfg.bodyTemplate, false) : parsedBody;
          if (typeof p === "string") opts.body = p; else { opts.body = JSON.stringify(p ?? {}); if (!Object.keys(outH).some((k) => k.toLowerCase() === "content-type")) outH["Content-Type"] = "application/json"; }
        }
        const upRes = await fetch(finalUrl, opts);
        if (upRes.status >= 300 && upRes.status < 400) return sendJson(res, 502, { ok: false, error: "Yönlendirme güvenlik nedeniyle engellendi." });
        const txt = redact((await upRes.text()).slice(0, MAX_BODY));
        return sendJson(res, upRes.ok ? 200 : upRes.status, { ok: upRes.ok, route: rt.name, upstreamStatus: upRes.status, data: safeJson(txt, txt) });
      }
      if (rt.kind === "db_action") {
        if (cfg.action === "increment_counter") {
          const cur = q("SELECT v FROM app_data WHERE k=?").get(cfg.key);
          const curN = cur ? (Number(safeJson(cur.v, 0)) || 0) : 0;
          const delta = Number.isFinite(Number(parsedBody?.delta)) ? Number(parsedBody.delta) : (Number(cfg.delta) || 1);
          const next = curN + delta;
          q("INSERT INTO app_data(k,v,updated) VALUES(?,?,datetime('now')) ON CONFLICT(k) DO UPDATE SET v=excluded.v, updated=excluded.updated").run(cfg.key, JSON.stringify(next));
          return sendJson(res, 200, { ok: true, route: rt.name, key: cfg.key, value: next, delta });
        }
        const col = String(cfg.collection || "events");
        if (!validCol(col)) return sendJson(res, 400, { ok: false, error: "Geçersiz koleksiyon" });
        const payload = sanitizeObj(parsedBody);
        const recId = randomUUID().replace(/-/g, "").slice(0, 20);
        payload.id = recId;
        if (cfg.action === "webhook_ingest") { payload._webhook = rt.name; payload._receivedAt = Date.now(); }
        const finalOrg = /^(?:org_|team_)/i.test(col) ? fnOrgId : "";
        q("INSERT INTO app_records(collection,id,data,owner_id,org_id) VALUES(?,?,?,?,?)").run(col, recId, JSON.stringify(payload), fnUser?.id || "", finalOrg);
        const item = toRec(q("SELECT id, data, owner_id, org_id, created, updated FROM app_records WHERE collection=? AND id=?").get(col, recId));
        if (cfg.action === "record_with_audit") {
          const aCol = String(cfg.auditCollection || (finalOrg ? "org_audit" : "audit_log"));
          const aid = randomUUID().replace(/-/g, "").slice(0, 20);
          q("INSERT INTO app_records(collection,id,data,owner_id,org_id) VALUES(?,?,?,?,?)").run(aCol, aid, JSON.stringify({ id: aid, action: rt.name, targetId: recId, actorId: fnUser?.id || null, at: Date.now() }), fnUser?.id || "", /^(?:org_|team_)/i.test(aCol) ? finalOrg : "");
          const audit = toRec(q("SELECT id, data, owner_id, org_id, created, updated FROM app_records WHERE collection=? AND id=?").get(aCol, aid));
          return sendJson(res, 201, { ok: true, route: rt.name, item, audit });
        }
        return sendJson(res, 201, { ok: true, route: rt.name, item });
      }
      return sendJson(res, 400, { ok: false, error: "Desteklenmeyen rota türü." });
    }

    // SaaS Abonelik & Plan Kotası (/_billing/*)
    if (url.pathname.startsWith("/_billing/")) {
      const bParts = url.pathname.slice(10).split("/").filter(Boolean);
      const bp0 = String(bParts[0] || "").toLowerCase();
      const bp1 = String(bParts[1] || "").toLowerCase();
      if (req.method === "GET" && bp0 === "plans") {
        return sendJson(res, 200, { plans: APP_PLANS.filter((p) => p.active !== false) });
      }
      if (req.method === "POST" && bp0 === "webhook" && (bp1 === "stripe" || bp1 === "iyzico")) {
        const chunks = []; let tb = 0;
        for await (const ch of req) { tb += ch.length; if (tb > MAX_BODY) fail(413, "İstek gövdesi çok büyük"); chunks.push(ch); }
        const rawBuf = Buffer.concat(chunks);
        const whKey = bp1 === "stripe" ? String(process.env.STRIPE_WEBHOOK_SECRET || "") : String(process.env.IYZICO_WEBHOOK_SECRET || process.env.IYZICO_SECRET_KEY || "");
        if (!whKey) return sendJson(res, 503, { ok: false, error: "Webhook anahtarı tanımlı değil." });
        if (bp1 === "stripe") {
          const items = String(req.headers["stripe-signature"] || "").split(",").map((x) => x.trim());
          const tP = items.find((x) => x.startsWith("t="));
          const v1s = items.filter((x) => x.startsWith("v1=")).map((x) => x.slice(3).trim().toLowerCase());
          const ts = tP ? Number(tP.slice(2)) : 0;
          const exp = createHmac("sha256", whKey).update(ts + "." + rawBuf.toString("utf8")).digest("hex");
          const ok = ts && Math.abs(Date.now() / 1000 - ts) <= 600 && v1s.some((v) => /^[0-9a-f]{64}$/.test(v) && timingSafeEqual(Buffer.from(v, "hex"), Buffer.from(exp, "hex")));
          if (!ok) return sendJson(res, 401, { ok: false, error: "Geçersiz Stripe imzası." });
        } else {
          const sig = String(req.headers["x-iyz-signature-v3"] || req.headers["x-gm-signature"] || "").replace(/^sha256=/i, "").trim().toLowerCase();
          const exp = createHmac("sha256", whKey).update(rawBuf).digest("hex");
          if (!/^[0-9a-f]{64}$/.test(sig) || !timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(exp, "hex"))) return sendJson(res, 401, { ok: false, error: "Geçersiz iyzico imzası." });
        }
        const ev = safeJson(rawBuf.toString("utf8"), null);
        const evId = String(ev?.id || ev?.iyziEventId || ev?.eventId || "");
        if (!evId) return sendJson(res, 400, { ok: false, error: "Webhook eventId eksik." });
        try { q("INSERT INTO app_billing_events(provider,event_id,event_type,created) VALUES(?,?,?,?)").run(bp1, evId, String(ev?.type || ev?.iyziEventType || ""), Date.now()); }
        catch { return sendJson(res, 200, { received: true, duplicate: true }); }
        const oid = String(ev?.data?.object?.metadata?.org_id || ev?.orgId || "");
        const pCode = String(ev?.data?.object?.metadata?.plan_code || ev?.planCode || "");
        const evType = String(ev?.type || ev?.iyziEventType || "");
        if (oid && pCode && ["checkout.session.completed", "invoice.paid", "subscription.order.success", "subscription.activated"].includes(evType)) {
          q("INSERT INTO app_subscriptions(org_id,plan_code,status,provider,provider_sub_id,updated) VALUES(?,?,'active',?,?,?) ON CONFLICT(org_id) DO UPDATE SET plan_code=excluded.plan_code, status='active', provider=excluded.provider, updated=excluded.updated").run(oid, pCode, bp1, String(ev?.data?.object?.subscription || evId), Date.now());
          q("UPDATE app_orgs SET plan=? WHERE id=?").run(pCode, oid);
        } else if (oid && ["customer.subscription.deleted", "subscription.cancelled"].includes(evType)) {
          q("UPDATE app_subscriptions SET plan_code='free', status='cancelled', updated=? WHERE org_id=?").run(Date.now(), oid);
          q("UPDATE app_orgs SET plan='free' WHERE id=?").run(oid);
        }
        return sendJson(res, 200, { received: true, processed: true });
      }
      const bUser = authUser(req);
      if (!bUser) return sendJson(res, 401, { ok: false, error: "Giriş yapın." });
      const bOrgId = String(req.headers["x-gm-org"] || url.searchParams.get("orgId") || "").trim();
      const bMem = bOrgId ? getOrgMem(bOrgId, bUser.id) : null;
      if (!bOrgId || !bMem) return sendJson(res, 403, { ok: false, error: "Organizasyon üyeliği gerekli." });
      if (req.method === "GET" && bp0 === "status") {
        const sub = q("SELECT * FROM app_subscriptions WHERE org_id=?").get(bOrgId);
        const code = (sub && sub.status === "active") ? sub.plan_code : "free";
        const plan = APP_PLANS.find((p) => p.code === code) || APP_PLANS.find((p) => p.code === "free") || APP_PLANS[0] || null;
        return sendJson(res, 200, {
          hasPlans: APP_PLANS.length > 0,
          orgId: bOrgId,
          planCode: plan?.code || "free",
          plan,
          usage: {
            members: q("SELECT COUNT(*) n FROM app_org_members WHERE org_id=?").get(bOrgId).n,
            records: q("SELECT COUNT(*) n FROM app_records WHERE org_id=?").get(bOrgId).n,
            fnCallsDay: q("SELECT calls FROM app_fn_usage_daily WHERE org_id=? AND day_utc=?").get(bOrgId, new Date().toISOString().slice(0, 10))?.calls || 0,
          },
          limits: plan ? { maxMembers: plan.maxMembers, maxRecords: plan.maxRecords, maxFnCallsDay: plan.maxFnCallsDay } : null,
        });
      }
      if (req.method === "POST" && bp0 === "checkout") {
        if (!["owner", "admin"].includes(bMem.role)) return sendJson(res, 403, { ok: false, error: "Yetki gerekli." });
        const body = await readJson(req);
        const pCode = String(body?.planCode || "free").toLowerCase();
        const plan = APP_PLANS.find((p) => p.code === pCode && p.active !== false);
        if (!plan) return sendJson(res, 404, { ok: false, error: "Plan bulunamadı." });
        if (plan.priceCents <= 0 || (body?.provider === "test" && DEV_BILLING_TEST)) {
          const prov = plan.priceCents <= 0 ? "free" : "test";
          q("INSERT INTO app_subscriptions(org_id,plan_code,status,provider,provider_sub_id,updated) VALUES(?,?,'active',?,?,?) ON CONFLICT(org_id) DO UPDATE SET plan_code=excluded.plan_code, status='active', provider=excluded.provider, updated=excluded.updated").run(bOrgId, plan.code, prov, "", Date.now());
          q("UPDATE app_orgs SET plan=? WHERE id=?").run(plan.code, bOrgId);
          return sendJson(res, 200, { ok: true, provider: prov, status: "active", planCode: plan.code });
        }
        return sendJson(res, 503, { ok: false, error: "Canlı ödeme için webhook/sağlayıcı anahtarlarını yapılandırın." });
      }
      if (req.method === "POST" && bp0 === "cancel") {
        if (!["owner", "admin"].includes(bMem.role)) return sendJson(res, 403, { ok: false, error: "Yetki gerekli." });
        q("UPDATE app_subscriptions SET plan_code='free', status='cancelled', updated=? WHERE org_id=?").run(Date.now(), bOrgId);
        q("UPDATE app_orgs SET plan='free' WHERE id=?").run(bOrgId);
        return sendJson(res, 200, { ok: true, planCode: "free", status: "cancelled" });
      }
      return sendJson(res, 404, { ok: false, error: "Bulunamadı." });
    }

    // Güvenli Dosya Depolama (/_files/*)
    if (url.pathname === "/_files" || url.pathname.startsWith("/_files/")) {
      const fParts = url.pathname.slice(7).split("/").filter(Boolean);
      const fid = fParts[0] ? decodeURIComponent(fParts[0]) : "";
      const fSub = fParts[1] ? decodeURIComponent(fParts[1]).toLowerCase() : "";
      const normMime = (v) => String(v || "").split(";")[0].trim().toLowerCase();
      const safeName = (n) => String(n || "dosya.bin").replace(/\\\\/g, "/").split("/").pop().replace(/[\\x00-\\x1f\\x7f<>:"|?*]/g, "_").replace(/^\\.+/, "").trim().slice(0, 120) || "dosya.bin";
      const validMagic = (m, b) => {
        if (!ALLOWED_MIMES.has(m) || !Buffer.isBuffer(b) || b.length === 0) return false;
        if (m === "image/png") return b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
        if (m === "image/jpeg") return b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
        if (m === "image/gif") return b.length >= 6 && /^GIF8[79]a$/.test(b.subarray(0, 6).toString("ascii"));
        if (m === "image/webp") return b.length >= 12 && b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP";
        if (m === "application/pdf") return b.length >= 5 && b.subarray(0, 5).toString("ascii") === "%PDF-";
        if (m === "application/zip" || m.includes("officedocument")) return b.length >= 4 && b[0] === 0x50 && b[1] === 0x4b;
        if (b.includes(0x00)) return false;
        if (m === "application/json") { try { JSON.parse(b.toString("utf8")); return true; } catch { return false; } }
        const s = b.toString("utf8").slice(0, 2048).toLowerCase();
        return !s.includes("<script") && !s.includes("<!doctype html") && !/<html[\\s>]/i.test(s);
      };
      const signTok = (fileId, exp) => {
        const p = Buffer.from(JSON.stringify({ f: fileId, e: exp })).toString("base64url");
        return p + "." + createHmac("sha256", STORAGE_SIGN_KEY).update(p).digest("base64url");
      };
      const checkTok = (tok, fileId) => {
        const i = String(tok || "").indexOf("."); if (i <= 0) return false;
        const p = tok.slice(0, i), s = tok.slice(i + 1);
        const ex = createHmac("sha256", STORAGE_SIGN_KEY).update(p).digest("base64url");
        if (s.length !== ex.length || !timingSafeEqual(Buffer.from(s), Buffer.from(ex))) return false;
        const d = safeJson(Buffer.from(p, "base64url").toString("utf8"), null);
        return !!(d && d.f === fileId && Number(d.e) > Date.now());
      };
      const safePath = (rel) => { const a = path.resolve(STORAGE_DIR, rel); if (!a.startsWith(STORAGE_DIR + path.sep)) fail(400, "Geçersiz dosya yolu"); return a; };
      const pubF = (r) => ({ id: r.id, filename: r.filename, mimeType: r.mime_type, sizeBytes: r.size_bytes, sha256: r.sha256, visibility: r.visibility, orgId: r.org_id || null, ownerId: r.owner_id || null, createdAt: r.created_at, url: "/_files/" + encodeURIComponent(r.id) });
      const fUser = authUser(req);
      const sig = url.searchParams.get("sig") || "";
      if (req.method === "GET" && fid && !fSub) {
        const row = q("SELECT * FROM app_files WHERE id=?").get(fid);
        if (!row) return sendJson(res, 404, { ok: false, error: "Dosya bulunamadı." });
        if (row.visibility !== "public" && !checkTok(sig, row.id)) {
          if (!fUser) return sendJson(res, 401, { ok: false, error: "Giriş yapın." });
          if (row.visibility === "private" && row.owner_id !== fUser.id) return sendJson(res, 403, { ok: false, error: "Yetkisiz erişim." });
          if (row.visibility === "org" && !getOrgMem(row.org_id, fUser.id)) return sendJson(res, 403, { ok: false, error: "Organizasyon üyeliği gerekli." });
        }
        const fp = safePath(row.storage_rel);
        if (!fs.existsSync(fp)) return sendJson(res, 404, { ok: false, error: "Dosya bulunamadı." });
        const buf = fs.readFileSync(fp);
        res.writeHead(200, { "Content-Type": row.mime_type, "Content-Length": String(buf.length), "Content-Disposition": (INLINE_MIMES.has(row.mime_type) ? "inline" : "attachment") + '; filename="' + safeName(row.filename).replace(/"/g, "'") + '"', "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox", "Cache-Control": row.visibility === "public" ? "public, max-age=300" : "private, max-age=300" });
        return res.end(buf);
      }
      if (req.method === "GET" && !fid) {
        const oid = String(req.headers["x-gm-org"] || url.searchParams.get("orgId") || "").trim();
        if (oid) {
          if (!fUser) return sendJson(res, 401, { ok: false, error: "Giriş yapın." });
          if (!getOrgMem(oid, fUser.id)) return sendJson(res, 403, { ok: false, error: "Organizasyon üyeliği gerekli." });
          return sendJson(res, 200, { files: q("SELECT * FROM app_files WHERE org_id=? ORDER BY created_at DESC LIMIT 200").all(oid).map(pubF) });
        }
        const rows = fUser ? q("SELECT * FROM app_files WHERE visibility='public' OR (visibility='private' AND owner_id=?) ORDER BY created_at DESC LIMIT 200").all(fUser.id) : q("SELECT * FROM app_files WHERE visibility='public' ORDER BY created_at DESC LIMIT 200").all();
        return sendJson(res, 200, { files: rows.map(pubF) });
      }
      if (req.method === "POST" && !fid) {
        const ct = normMime(req.headers["content-type"]);
        let fname = "dosya.bin", mime = ct, buf = null, vis = "private", oid = String(req.headers["x-gm-org"] || "").trim();
        if (ct === "application/json") {
          const chunks = []; let tb = 0; for await (const ch of req) { tb += ch.length; if (tb > MAX_JSON_UPLOAD) fail(413, "Dosya çok büyük"); chunks.push(ch); }
          const body = safeJson(Buffer.concat(chunks).toString("utf8"), {});
          fname = safeName(body.filename || body.name); mime = normMime(body.mimeType || body.contentType);
          vis = String(body.visibility || (body.orgId || oid ? "org" : "private")).toLowerCase();
          if (body.orgId) oid = String(body.orgId).trim();
          let b64 = String(body.dataBase64 || body.data || "").trim();
          if (b64.startsWith("data:")) { const mm = b64.match(/^data:([^;,]+);base64,(.+)$/i); if (mm) { if (!mime) mime = normMime(mm[1]); b64 = mm[2]; } }
          buf = Buffer.from(b64, "base64");
        } else if (ALLOWED_MIMES.has(ct)) {
          fname = safeName(decodeURIComponent(String(req.headers["x-gm-filename"] || "dosya.bin")));
          vis = String(req.headers["x-gm-visibility"] || (oid ? "org" : "private")).toLowerCase();
          const chunks = []; let tb = 0; for await (const ch of req) { tb += ch.length; if (tb > MAX_FILE_BYTES) fail(413, "Dosya çok büyük"); chunks.push(ch); }
          buf = Buffer.concat(chunks);
        } else { return sendJson(res, 400, { ok: false, error: "Desteklenmeyen dosya türü." }); }
        if (!["public","private","org"].includes(vis)) return sendJson(res, 400, { ok: false, error: "Geçersiz görünürlük." });
        if (buf.length > MAX_FILE_BYTES) return sendJson(res, 413, { ok: false, error: "Dosya en fazla 5 MB olabilir." });
        if (!validMagic(mime, buf)) return sendJson(res, 400, { ok: false, error: "Geçersiz veya MIME ile uyuşmayan dosya içeriği." });
        if (vis === "private" && !fUser) return sendJson(res, 401, { ok: false, error: "Giriş yapın." });
        if (vis === "org") { if (!fUser) return sendJson(res, 401, { ok: false, error: "Giriş yapın." }); if (!oid || !getOrgMem(oid, fUser.id)) return sendJson(res, 403, { ok: false, error: "Organizasyon üyeliği gerekli." }); }
        const id = "fil_" + randomBytes(9).toString("hex");
        const rel = id + ".bin";
        fs.mkdirSync(STORAGE_DIR, { recursive: true });
        fs.writeFileSync(safePath(rel), buf);
        q("INSERT INTO app_files(id,owner_id,org_id,filename,mime_type,size_bytes,sha256,storage_rel,visibility,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)").run(id, fUser?.id || "", vis === "org" ? oid : "", fname, mime, buf.length, sha256Hex(buf), rel, vis, Date.now());
        return sendJson(res, 201, { file: pubF(q("SELECT * FROM app_files WHERE id=?").get(id)) });
      }
      if (req.method === "GET" && fid && fSub === "url") {
        const row = q("SELECT * FROM app_files WHERE id=?").get(fid);
        if (!row) return sendJson(res, 404, { ok: false, error: "Dosya bulunamadı." });
        if (row.visibility !== "public") {
          if (!fUser) return sendJson(res, 401, { ok: false, error: "Giriş yapın." });
          if (row.visibility === "private" && row.owner_id !== fUser.id) return sendJson(res, 403, { ok: false, error: "Yetkisiz." });
          if (row.visibility === "org" && !getOrgMem(row.org_id, fUser.id)) return sendJson(res, 403, { ok: false, error: "Yetkisiz." });
        }
        const exp = Date.now() + 900000; const tok = signTok(row.id, exp);
        return sendJson(res, 200, { url: "/_files/" + encodeURIComponent(row.id) + "?sig=" + encodeURIComponent(tok), token: tok, expiresAt: exp });
      }
      if (req.method === "DELETE" && fid && !fSub) {
        if (!fUser) return sendJson(res, 401, { ok: false, error: "Giriş yapın." });
        const row = q("SELECT * FROM app_files WHERE id=?").get(fid);
        if (!row) return sendJson(res, 404, { ok: false, error: "Dosya bulunamadı." });
        if (row.visibility === "org") { const m = getOrgMem(row.org_id, fUser.id); if (!m || (!["owner","admin"].includes(m.role) && row.owner_id !== fUser.id)) return sendJson(res, 403, { ok: false, error: "Yetkisiz." }); }
        else if (row.owner_id && row.owner_id !== fUser.id) return sendJson(res, 403, { ok: false, error: "Yetkisiz." });
        try { fs.rmSync(safePath(row.storage_rel), { force: true }); } catch {}
        q("DELETE FROM app_files WHERE id=?").run(row.id);
        return sendJson(res, 200, { ok: true, deleted: true });
      }
      return sendJson(res, 404, { ok: false, error: "Bulunamadı." });
    }

    // Zamanlanmış Görevler / Cron (/_cron/*)
    if (url.pathname.startsWith("/_cron/")) {
      const cUser = authUser(req);
      if (!cUser) return sendJson(res, 401, { ok: false, error: "Giriş yapın." });
      const cOrgId = String(req.headers["x-gm-org"] || url.searchParams.get("orgId") || "").trim();
      const cMem = cOrgId ? getOrgMem(cOrgId, cUser.id) : null;
      if (!cOrgId || !cMem || !["owner","admin"].includes(cMem.role)) return sendJson(res, 403, { ok: false, error: "Organizasyon sahibi veya yöneticisi yetkisi gerekli." });
      const cParts = url.pathname.slice(7).split("/").filter(Boolean);
      if (req.method === "GET" && cParts[0] === "jobs" && !cParts[1]) {
        const jobs = q("SELECT * FROM app_cron_jobs WHERE org_id='' OR org_id=? ORDER BY name ASC").all(cOrgId).map((j) => ({ name: j.name, schedule: j.schedule, actionKind: j.action_kind, config: safeJson(j.config_json, {}), enabled: !!j.enabled, lastRunAt: j.last_run_at, lastStatus: j.last_status, runCount: j.run_count }));
        return sendJson(res, 200, { jobs });
      }
      if (req.method === "GET" && cParts[0] === "runs" && !cParts[1]) {
        const runs = q("SELECT r.* FROM app_cron_runs r JOIN app_cron_jobs j ON j.name=r.job_name WHERE j.org_id='' OR j.org_id=? ORDER BY r.created_at DESC LIMIT 30").all(cOrgId);
        return sendJson(res, 200, { runs });
      }
      if (req.method === "POST" && cParts[0] === "jobs" && cParts[1] && cParts[2] === "run") {
        const jName = decodeURIComponent(cParts[1]).toLowerCase();
        const job = q("SELECT * FROM app_cron_jobs WHERE name=? AND (org_id='' OR org_id=?)").get(jName, cOrgId);
        if (!job) return sendJson(res, 404, { ok: false, error: "Görev bulunamadı." });
        const cfg = safeJson(job.config_json, {});
        const t0 = Date.now(); let summary = "";
        if (job.action_kind === "db_cleanup" && validCol(cfg.collection)) {
          const cutoff = new Date(Date.now() - Math.max(1, Number(cfg.olderThanDays) || 30) * 86400000).toISOString().replace("T", " ").slice(0, 19);
          const info = q("DELETE FROM app_records WHERE collection=? AND (?='' OR org_id=?) AND created < ?").run(cfg.collection, job.org_id || "", job.org_id || "", cutoff);
          summary = JSON.stringify({ deleted: info.changes });
        } else if (job.action_kind === "db_rollup" && validCol(cfg.sourceCollection) && validCol(cfg.targetCollection)) {
          const cnt = q("SELECT COUNT(*) n FROM app_records WHERE collection=? AND (?='' OR org_id=?)").get(cfg.sourceCollection, job.org_id || "", job.org_id || "").n;
          const rid = randomUUID();
          q("INSERT INTO app_records(collection,id,data,owner_id,org_id) VALUES(?,?,?,?,?)").run(cfg.targetCollection, rid, JSON.stringify({ sourceCollection: cfg.sourceCollection, count: cnt, runAt: new Date().toISOString() }), "cron", job.org_id || "");
          summary = JSON.stringify({ count: cnt, recordId: rid });
        } else { summary = JSON.stringify({ skipped: true }); }
        q("INSERT INTO app_cron_runs(id,job_name,status,duration_ms,summary,created_at) VALUES(?,?,'ok',?,?,?)").run("run_" + randomBytes(6).toString("hex"), job.name, Date.now() - t0, summary, Date.now());
        q("UPDATE app_cron_jobs SET last_run_at=?, last_status='ok', run_count=run_count+1 WHERE name=?").run(Date.now(), job.name);
        return sendJson(res, 200, { ok: true, summary: safeJson(summary, {}) });
      }
      return sendJson(res, 404, { ok: false, error: "Bulunamadı." });
    }

    // Programlanabilir özel sunucu rotaları (server/routes/*.mjs)
    for (const h of customRouteHandlers) {
      const match = h.matches ? h.matches(url, req.method) : (h.prefix ? (url.pathname === h.prefix || url.pathname.startsWith(h.prefix + "/")) : false);
      if (!match) continue;
      const handled = await h.handle({
        req, res, url, method: req.method, pathname: url.pathname,
        db, q, tx, readJson, readRawBody, sendJson, sendText,
        authUser, getOrgMem, env: process.env, fail,
        randomUUID, createHmac, timingSafeEqual,
      });
      if (handled === true || res.headersSent || res.writableEnded) return;
    }

    // Frontend statik dosyaları (public/*)
    if (req.method === "GET" && url.pathname !== "/" && url.pathname !== "/index.html") {
      const safeRel = decodeURIComponent(url.pathname).replace(/^\\/+/, "");
      if (safeRel && !safeRel.includes("..") && !safeRel.includes("\\\\")) {
        const candidate = path.resolve(PUBLIC_DIR, safeRel);
        if (candidate.startsWith(PUBLIC_DIR + path.sep) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          const ext = path.extname(candidate).toLowerCase();
          const mime = STATIC_MIME[ext] || "application/octet-stream";
          res.writeHead(200, { "Content-Type": mime, "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" });
          return res.end(fs.readFileSync(candidate));
        }
      }
    }

    // Frontend HTML
    if (url.pathname === "/" || url.pathname === "/index.html") {
      const html = fs.readFileSync(INDEX_HTML_PATH, "utf8");
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" });
      return res.end(injectClientScript(html));
    }

    res.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: "Bulunamadı" }));
  } catch (e) {
    const code = e?.code >= 400 && e?.code < 600 ? e.code : 500;
    return sendJson(res, code, { error: code < 500 ? e.message : "Sunucu hatası" });
  }
});

await loadCustomRoutes();
server.listen(PORT, "0.0.0.0", () => {
  console.log(\`\${SERVICE_NAME} listening on :\${PORT}\`);
});
`;
}

function buildStandaloneTestJs() {
  return `import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

test("bağımsız full-stack sunucu: /health, /, /_auth/*, /_api/my_* izolasyonu ve /_data/*", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fs-app-test-"));
  const port = await new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => resolve(p)); });
    s.on("error", reject);
  });
  const child = spawn(process.execPath, ["--no-warnings", path.resolve("server.mjs")], {
    env: { ...process.env, PORT: String(port), DB_PATH: path.join(dir, "app.sqlite"), APP_SECRET: "sandbox-test-secret-0123456789", DEV_RESET_CODE: "1", DEV_BILLING_TEST: "1", CRON_POLL_MS: "0" },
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
    child.on("exit", (c) => { clearTimeout(timer); reject(new Error("exited " + c + ": " + out)); });
  });
  const base = "http://127.0.0.1:" + port;
  const req = async (m, p, { tok, orgId, body } = {}) => {
    const r = await fetch(base + p, {
      method: m,
      headers: {
        ...(tok ? { Authorization: "Bearer " + tok } : {}),
        ...(orgId ? { "X-GM-Org": orgId } : {}),
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const txt = await r.text();
    let data = txt; try { data = JSON.parse(txt); } catch {}
    return { status: r.status, data };
  };

  const h = await req("GET", "/health");
  assert.equal(h.status, 200);
  assert.equal(h.data.ok, true);
  assert.equal(h.data.db, "sqlite");

  const page = await req("GET", "/");
  assert.equal(page.status, 200);
  assert.match(String(page.data), /window\\.GitmappDB=api/);
  assert.match(String(page.data), /window\\.GitmappAuth=auth/);
  assert.match(String(page.data), /window\\.GitmappOrg=org/);
  assert.match(String(page.data), /window\\.GitmappFn=fn/);
  assert.match(String(page.data), /window\\.GitmappBilling=billing/);
  assert.match(String(page.data), /window\\.GitmappStorage=storage/);
  assert.match(String(page.data), /window\\.GitmappCron=cron/);

  // Tanımsız özel API rotası 404, faturalandırma planları 200 ve yetkisiz durum 401 (authUser ReferenceError olmamalı)
  assert.equal((await req("POST", "/_fn/olmayan-rota", { body: {} })).status, 404);
  assert.equal((await req("GET", "/_billing/plans")).status, 200);
  assert.equal((await req("GET", "/_billing/status")).status, 401);

  // Girişsiz özel koleksiyon 401
  assert.equal((await req("GET", "/_api/my_records")).status, 401);

  const u1 = await req("POST", "/_auth/register", { body: { email: "u1@test.com", password: "Password123", name: "Owner 1" } });
  const u2 = await req("POST", "/_auth/register", { body: { email: "u2@test.com", password: "Password123", name: "Member 2" } });
  const u3 = await req("POST", "/_auth/register", { body: { email: "u3@test.com", password: "Password123", name: "Other Org" } });
  assert.equal(u1.status, 201);
  assert.equal(u2.status, 201);
  assert.equal(u3.status, 201);

  const c1 = await req("POST", "/_api/my_records", { tok: u1.data.token, body: { note: "Ozel kayit" } });
  assert.equal(c1.status, 201);
  const rid = c1.data.item.id;

  assert.equal((await req("GET", "/_api/my_records", { tok: u1.data.token })).data.total, 1);
  assert.equal((await req("GET", "/_api/my_records", { tok: u2.data.token })).data.total, 0);
  assert.equal((await req("GET", "/_api/my_records/" + rid, { tok: u2.data.token })).status, 404);
  assert.equal((await req("PATCH", "/_api/my_records/" + rid, { tok: u2.data.token, body: { note: "hack" } })).status, 403);
  assert.equal((await req("DELETE", "/_api/my_records/" + rid, { tok: u2.data.token })).status, 403);

  // Organizasyon, davet, RBAC ve çok kiracılı izolasyon
  const orgA = await req("POST", "/_org", { tok: u1.data.token, body: { name: "Acme A" } });
  const orgB = await req("POST", "/_org", { tok: u3.data.token, body: { name: "Beta B" } });
  assert.equal(orgA.status, 201);
  assert.equal(orgB.status, 201);
  const oidA = orgA.data.org.id;
  const oidB = orgB.data.org.id;

  const inv = await req("POST", "/_org/" + oidA + "/invites", { tok: u1.data.token, body: { email: "u2@test.com", role: "member" } });
  assert.equal(inv.status, 201);
  assert.equal((await req("POST", "/_org/accept", { tok: u2.data.token, body: { code: inv.data.invite.code } })).status, 200);

  const deal = await req("POST", "/_api/org_deals", { tok: u1.data.token, orgId: oidA, body: { title: "Kurumsal Plan" } });
  assert.equal(deal.status, 201);
  const did = deal.data.item.id;
  // Aynı org üyesi okuyabilir ama başkasının kaydını silemez (403)
  assert.equal((await req("GET", "/_api/org_deals", { tok: u2.data.token, orgId: oidA })).data.total, 1);
  assert.equal((await req("DELETE", "/_api/org_deals/" + did, { tok: u2.data.token, orgId: oidA })).status, 403);
  // Başka org kullanıcısı Org A'ya erişemez (403) ve kendi Org B'sinde 0 kayıt görür
  assert.equal((await req("GET", "/_api/org_deals", { tok: u3.data.token, orgId: oidA })).status, 403);
  assert.equal((await req("GET", "/_api/org_deals", { tok: u3.data.token, orgId: oidB })).data.total, 0);
  // Owner silebilir
  assert.equal((await req("DELETE", "/_api/org_deals/" + did, { tok: u1.data.token, orgId: oidA })).status, 200);

  // Güvenli dosya depolama (/_files) ve Cron RBAC (/_cron)
  const pngB64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  const badSvg = await req("POST", "/_files", { tok: u1.data.token, orgId: oidA, body: { filename: "x.svg", mimeType: "image/svg+xml", dataBase64: Buffer.from("<svg/>").toString("base64"), visibility: "org" } });
  assert.equal(badSvg.status, 400);
  const up = await req("POST", "/_files", { tok: u1.data.token, orgId: oidA, body: { filename: "pixel.png", mimeType: "image/png", dataBase64: pngB64, visibility: "org" } });
  assert.equal(up.status, 201);
  const fid = up.data.file.id;
  assert.equal((await req("GET", "/_files/" + fid, { tok: u2.data.token })).status, 200);
  assert.equal((await req("GET", "/_files/" + fid, { tok: u3.data.token })).status, 403);
  assert.equal((await req("DELETE", "/_files/" + fid, { tok: u1.data.token })).status, 200);
  assert.equal((await req("GET", "/_cron/jobs", { tok: u1.data.token, orgId: oidA })).status, 200);
  assert.equal((await req("GET", "/_cron/jobs", { tok: u3.data.token, orgId: oidA })).status, 403);

  // Şifre değiştirme ve sıfırlama
  const cp = await req("POST", "/_auth/change-password", { tok: u1.data.token, body: { currentPassword: "Password123", newPassword: "NewPassword456" } });
  assert.equal(cp.status, 200);
  assert.equal((await req("GET", "/_auth/me", { tok: u1.data.token })).status, 401);
  const rr = await req("POST", "/_auth/reset-request", { body: { email: "u1@test.com" } });
  assert.equal(rr.status, 200);
  assert.ok(rr.data.previewCode);
  const rc = await req("POST", "/_auth/reset-confirm", { body: { email: "u1@test.com", code: rr.data.previewCode, newPassword: "ResetPassword789" } });
  assert.equal(rc.status, 200);
  assert.equal((await req("POST", "/_auth/logout", { tok: rc.data.token })).status, 200);
  assert.equal((await req("GET", "/_auth/me", { tok: rc.data.token })).status, 401);

  assert.equal((await req("PUT", "/_data/ayar", { body: { value: { theme: "light" } } })).status, 200);
  assert.equal((await req("GET", "/_data/ayar")).data.value.theme, "light");
  assert.equal((await req("DELETE", "/_data/ayar")).status, 200);
});
`;
}

export function buildFullstackProjectFiles(app = {}, opts = {}) {
  const title = String(app?.title || opts.title || "Gitmapp Full-Stack App").trim().slice(0, 80);
  const slug = safeBundleSlug(opts.slug || app?.slug || title);
  let html = String(app?.html || `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${title}</title></head><body><h1>${title}</h1></body></html>`);
  const routes = Array.isArray(opts.routes) ? opts.routes : [];
  const plans = Array.isArray(opts.plans) ? opts.plans : [];
  const cronJobs = Array.isArray(opts.cronJobs) ? opts.cronJobs : [];
  const secretKeys = [...new Set((Array.isArray(opts.secretKeys) ? opts.secretKeys : [])
    .map((k) => String(k || "").trim())
    .filter((k) => /^[A-Z][A-Z0-9_]{1,63}$/.test(k) && !["PORT", "DB_PATH", "STORAGE_DIR", "APP_SECRET"].includes(k)))];

  const RESERVED_ROOT = new Set(["package.json", "server.mjs", "server.test.mjs", "Dockerfile", "docker-compose.yml", ".env.example", ".dockerignore", "README.md"]);
  const extraMap = new Map();
  for (const wf of (Array.isArray(opts.workspaceFiles) ? opts.workspaceFiles : [])) {
    const rel = String(wf?.path || "").replace(/\\/g, "/").trim();
    if (!rel || rel.startsWith("/") || rel.split("/").includes("..")) continue;
    if (RESERVED_ROOT.has(rel)) continue;
    if (rel === "public/index.html") { html = String(wf.content ?? html); continue; }
    extraMap.set(rel, String(wf.content ?? ""));
  }
  const extraFiles = [...extraMap.entries()].map(([p, content]) => ({ path: p, content }));
  const hasWorkspace = extraFiles.length > 0;
  const hasChannelsRoute = extraFiles.some((f) => f.path === "server/routes/channels.mjs");
  const effectiveSecretKeys = hasChannelsRoute
    ? [...new Set([
        ...secretKeys,
        "WHATSAPP_VERIFY_TOKEN",
        "WHATSAPP_APP_SECRET",
        "WHATSAPP_PHONE_NUMBER_ID",
        "WHATSAPP_ACCESS_TOKEN",
        "TELEGRAM_BOT_TOKEN",
        "TELEGRAM_WEBHOOK_SECRET",
      ])]
    : secretKeys;
  const customTestFiles = extraFiles.filter((f) => /^tests\/[a-zA-Z0-9._-]+\.test\.mjs$/i.test(f.path)).map((f) => f.path);

  const pkg = JSON.stringify({
    name: slug,
    version: "1.0.0",
    private: true,
    type: "module",
    engines: { node: ">=22.5.0" },
    scripts: {
      start: "node --no-warnings server.mjs",
      test: customTestFiles.length
        ? `node --no-warnings --test server.test.mjs ${customTestFiles.join(" ")}`
        : "node --no-warnings --test server.test.mjs",
    },
  }, null, 2) + "\n";

  const dockerfile = [
    "FROM node:22-alpine",
    "WORKDIR /app",
    ...(hasWorkspace
      ? ["COPY . ."]
      : ["COPY package.json server.mjs server.test.mjs ./", "COPY public ./public"]),
    "RUN mkdir -p /data /data/uploads",
    'VOLUME ["/data"]',
    "ENV PORT=8080 DB_PATH=/data/app.sqlite STORAGE_DIR=/data/uploads",
    "EXPOSE 8080",
    'HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:8080/health || exit 1',
    'CMD ["node", "--no-warnings", "server.mjs"]',
  ].join("\n") + "\n";

  const compose = [
    "services:",
    `  ${slug}:`,
    "    build: .",
    "    restart: unless-stopped",
    '    ports:',
    '      - "${PORT:-8080}:8080"',
    "    environment:",
    "      - PORT=8080",
    "      - DB_PATH=/data/app.sqlite",
    "      - STORAGE_DIR=/data/uploads",
    "      - APP_SECRET=${APP_SECRET:-change-me-in-production}",
    ...effectiveSecretKeys.map((k) => `      - ${k}=\${${k}:-}`),
    "    volumes:",
    "      - app_data:/data",
    "volumes:",
    "  app_data:",
  ].join("\n") + "\n";

  const envExample = [
    "PORT=8080",
    "DB_PATH=/data/app.sqlite",
    "STORAGE_DIR=/data/uploads",
    "APP_SECRET=replace-with-32-byte-random-secret",
    ...effectiveSecretKeys.map((k) => `${k}=`),
  ].join("\n") + "\n";

  const readme = [
    `# ${title}`,
    "",
    "Gitmapp Full-Stack paketleyicisiyle üretilmiş sıfır bağımlılıklı **Node.js 22 + SQLite** uygulaması.",
    "",
    "## Hızlı Başlangıç",
    "",
    "```bash",
    "cp .env.example .env",
    "npm start",
    "```",
    "",
    "## Doğrulama Testleri",
    "",
    "```bash",
    "npm test",
    "```",
    "",
    "## Docker ile Yayın",
    "",
    "```bash",
    "docker compose up -d --build",
    "```",
    "",
    "## Uç Noktalar",
    "",
    "- `GET /health` — sağlık, kayıt sayıları, uygulanan `db/*.sql` migrasyonları ve yüklenen `server/routes/*.mjs` rotaları",
    "- `POST /_auth/register`, `POST /_auth/login`, `GET/PATCH /_auth/me`, `POST /_auth/change-password`, `POST /_auth/reset-request`, `POST /_auth/reset-confirm`, `POST /_auth/logout`",
    "- `GET/POST /_org`, `POST /_org/accept`, `GET/PATCH/DELETE /_org/:orgId/members`, `GET/POST/DELETE /_org/:orgId/invites`",
    "- `GET/POST/DELETE /_api/:koleksiyon`, `GET/PATCH/DELETE /_api/:koleksiyon/:id` (`my_*`/`private_*` kullanıcıya, `org_*`/`team_*` organizasyona izoledir)",
    "- `POST /_fn/:rota` — bildirimsel özel sunucu API rotaları (gizli anahtarlar `.env` içinden okunur)",
    "- `GET /_billing/plans`, `GET /_billing/status`, `POST /_billing/checkout`, `POST /_billing/cancel`, `POST /_billing/webhook/{stripe,iyzico}` — SaaS abonelik & kota",
    "- `GET/POST /_files`, `GET /_files/:id`, `GET /_files/:id/url`, `DELETE /_files/:id` — güvenli dosya depolama (SVG/HTML engelli)",
    "- `GET /_cron/jobs`, `POST /_cron/jobs/:name/run`, `GET /_cron/runs` — zamanlanmış görevler (org owner/admin)",
    "- `GET/PUT/DELETE /_data/:anahtar`",
    ...(hasWorkspace ? [
      "",
      "## Çok Dosyalı Çalışma Alanı",
      "",
      "- `db/*.sql` — başlangıçta idempotent olarak uygulanan ilişkisel SQLite migrasyonları (`schema_migrations`)",
      "- `server/routes/*.mjs` — programlanabilir API rotaları (`export const prefix` + `export async function handle(ctx)`)",
      "- `tests/*.test.mjs` — izole sandbox içinde koşan otomatik entegrasyon testleri",
    ] : []),
  ].join("\n") + "\n";

  const rawFiles = [
    { path: "package.json", content: pkg },
    { path: "public/index.html", content: html },
    { path: "server.mjs", content: buildStandaloneServerJs(title, slug, routes, plans, cronJobs) },
    { path: "server.test.mjs", content: buildStandaloneTestJs() },
    { path: "Dockerfile", content: dockerfile },
    { path: "docker-compose.yml", content: compose },
    { path: ".env.example", content: envExample },
    { path: "README.md", content: readme },
    ...(hasWorkspace ? [{ path: ".dockerignore", content: "data\n.env\n.git\nnode_modules\n" }, ...extraFiles] : []),
  ];

  return rawFiles.map((f) => ({
    path: f.path,
    content: f.content,
    bytes: Buffer.byteLength(f.content, "utf8"),
  }));
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function buildZipBuffer(files = []) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const f of files) {
    const rel = String(f?.path || "").replace(/\\/g, "/");
    if (!rel || rel.startsWith("/") || rel.split("/").includes("..")) {
      throw new Error("Geçersiz ZIP dosya yolu: " + rel);
    }
    const nameBuf = Buffer.from(rel, "utf8");
    const dataBuf = Buffer.isBuffer(f?.content) ? f.content : Buffer.from(String(f?.content ?? ""), "utf8");
    const crc = crc32(dataBuf);
    const size = dataBuf.length;

    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0); // Local file header signature
    lfh.writeUInt16LE(20, 4);         // Version needed (2.0)
    lfh.writeUInt16LE(0x0800, 6);     // General purpose bit flag (UTF-8)
    lfh.writeUInt16LE(0, 8);          // Compression method: STORE
    lfh.writeUInt16LE(0, 10);         // Mod time
    lfh.writeUInt16LE(0x5421, 12);    // Mod date (2022-01-01)
    lfh.writeUInt32LE(crc, 14);
    lfh.writeUInt32LE(size, 18);      // Compressed size
    lfh.writeUInt32LE(size, 22);      // Uncompressed size
    lfh.writeUInt16LE(nameBuf.length, 26);
    lfh.writeUInt16LE(0, 28);         // Extra field length
    locals.push(lfh, nameBuf, dataBuf);

    const cdh = Buffer.alloc(46);
    cdh.writeUInt32LE(0x02014b50, 0); // Central directory header signature
    cdh.writeUInt16LE(20, 4);         // Version made by
    cdh.writeUInt16LE(20, 6);         // Version needed
    cdh.writeUInt16LE(0x0800, 8);     // UTF-8 flag
    cdh.writeUInt16LE(0, 10);         // STORE
    cdh.writeUInt16LE(0, 12);         // Mod time
    cdh.writeUInt16LE(0x5421, 14);    // Mod date
    cdh.writeUInt32LE(crc, 16);
    cdh.writeUInt32LE(size, 20);
    cdh.writeUInt32LE(size, 24);
    cdh.writeUInt16LE(nameBuf.length, 28);
    cdh.writeUInt16LE(0, 30);         // Extra length
    cdh.writeUInt16LE(0, 32);         // Comment length
    cdh.writeUInt16LE(0, 34);         // Disk number
    cdh.writeUInt16LE(0, 36);         // Internal attrs
    cdh.writeUInt32LE(0, 38);         // External attrs
    cdh.writeUInt32LE(offset, 42);    // Relative offset of local header
    centrals.push(cdh, nameBuf);

    offset += lfh.length + nameBuf.length + dataBuf.length;
  }

  const cdBuf = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // End of central directory signature
  eocd.writeUInt16LE(0, 4);          // Disk number
  eocd.writeUInt16LE(0, 6);          // CD start disk
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);         // Comment length

  return Buffer.concat([...locals, cdBuf, eocd]);
}

function safeWriteFiles(rootDir, files) {
  for (const f of files) {
    const rel = String(f?.path || "").replace(/\\/g, "/");
    if (!rel || rel.startsWith("/") || rel.split("/").includes("..")) {
      throw new Error("Geçersiz paket dosya yolu: " + rel);
    }
    const target = path.resolve(rootDir, rel);
    if (!target.startsWith(path.resolve(rootDir) + path.sep)) {
      throw new Error("Sandbox dışı yol engellendi: " + rel);
    }
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, String(f.content ?? ""), "utf8");
  }
}

function dockerHasImage(image) {
  return new Promise((resolve) => {
    const child = spawn("docker", ["image", "inspect", image], { stdio: "ignore" });
    child.on("close", (code) => resolve(code === 0));
    child.on("error", () => resolve(false));
  });
}

function runSubprocess(cmd, args, opts, timeoutMs) {
  return new Promise((resolve) => {
    let output = "";
    let killed = false;
    const child = spawn(cmd, args, { ...opts, stdio: ["ignore", "pipe", "pipe"] });
    const timer = setTimeout(() => {
      killed = true;
      try { child.kill("SIGKILL"); } catch {}
    }, timeoutMs);
    const append = (d) => {
      if (output.length < 16000) output += d.toString("utf8");
    };
    child.stdout.on("data", append);
    child.stderr.on("data", append);
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ exitCode: killed ? -1 : (code ?? 1), output: output.slice(0, 16000), timedOut: killed });
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      resolve({ exitCode: -1, output: String(err?.message || err), timedOut: false });
    });
  });
}

export async function verifyFullstackSandbox(files, { timeoutMs = 20000, useDocker = false } = {}) {
  const startedAt = Date.now();
  const safeTimeout = Math.max(5000, Math.min(60000, Number(timeoutMs) || 20000));
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-fs-sbx-"));
  try {
    safeWriteFiles(tmpDir, files);
    const scrubbedEnv = {
      PATH: process.env.PATH || "/usr/local/bin:/usr/bin:/bin",
      HOME: tmpDir,
      TMPDIR: tmpDir,
      LANG: process.env.LANG || "C.UTF-8",
      NODE_ENV: "test",
    };

    // 1. Sözdizimi ön-kontrolü (node --check)
    const jsFiles = files
      .map((f) => String(f?.path || "").replace(/\\/g, "/"))
      .filter((p) => p === "server.mjs" || /^(?:server|tests)\/.*\.(?:mjs|js)$/i.test(p));
    const syntaxErrors = [];
    for (const rel of jsFiles) {
      const chk = await runSubprocess(process.execPath, ["--check", rel], { cwd: tmpDir, env: scrubbedEnv }, 5000);
      if (chk.exitCode !== 0) {
        syntaxErrors.push({ file: rel, output: chk.output.trim().slice(0, 2000) });
      }
    }
    if (syntaxErrors.length) {
      return {
        ok: false,
        mode: "node-check",
        durationMs: Date.now() - startedAt,
        exitCode: 1,
        timedOut: false,
        passed: 0,
        failed: syntaxErrors.length,
        filesCount: files.length,
        syntaxErrors,
        output: syntaxErrors.map((e) => `[SYNTAX ERROR] ${e.file}\n${e.output}`).join("\n\n").slice(0, 12000),
      };
    }

    // 2. Tüm test dosyalarını keşfet (server.test.mjs + tests/*.test.mjs)
    const testFiles = files
      .map((f) => String(f?.path || "").replace(/\\/g, "/"))
      .filter((p) => p === "server.test.mjs" || /^tests\/[a-zA-Z0-9._-]+\.test\.mjs$/i.test(p));
    const runTargets = testFiles.length ? testFiles : ["server.test.mjs"];

    // 3. İsteğe bağlı Docker izolasyonu (node:22-alpine yerelde varsa)
    const wantDocker = useDocker === true || process.env.WORKSPACE_SANDBOX_DOCKER === "1";
    const canDocker = wantDocker && (await dockerHasImage("node:22-alpine"));
    const mode = canDocker ? "docker-sandbox" : "node-sandbox";
    const res = canDocker
      ? await runSubprocess("docker", [
          "run", "--rm",
          "--network=none",
          "--memory=512m",
          "--cpus=1",
          "--pids-limit=64",
          "--read-only",
          "--tmpfs", "/tmp:rw,size=64m",
          "--tmpfs", "/data:rw,size=64m",
          "-v", `${tmpDir}:/app:ro`,
          "-w", "/app",
          "node:22-alpine",
          "node", "--no-warnings", "--test", ...runTargets,
        ], { cwd: tmpDir, env: scrubbedEnv }, safeTimeout)
      : await runSubprocess(process.execPath, ["--no-warnings", "--test", ...runTargets], {
          cwd: tmpDir,
          env: scrubbedEnv,
        }, safeTimeout);

    const passMatch = res.output.match(/^#\s*pass\s+(\d+)/m);
    const failMatch = res.output.match(/^#\s*fail\s+(\d+)/m);
    const passed = passMatch ? Number(passMatch[1]) : (res.exitCode === 0 ? 1 : 0);
    const failed = failMatch ? Number(failMatch[1]) : (res.exitCode === 0 ? 0 : 1);

    return {
      ok: res.exitCode === 0,
      mode,
      durationMs: Date.now() - startedAt,
      exitCode: res.exitCode,
      timedOut: res.timedOut,
      passed,
      failed,
      filesCount: files.length,
      testFiles: runTargets,
      output: res.output.slice(0, 12000),
    };
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }
}

export function registerFullstackBundle({ db, route, need, ownApp, ghApi, slugify, appHost, useAi, getAppFunctions = null, getAppBilling = null, getAppCron = null, getProjectWorkspace = null }) {
  const q = (sql) => db.prepare(sql);
  const fnOpts = (appId) => {
    const api = typeof getAppFunctions === "function" ? getAppFunctions() : null;
    const billApi = typeof getAppBilling === "function" ? getAppBilling() : null;
    const cronApi = typeof getAppCron === "function" ? getAppCron() : null;
    const wsApi = typeof getProjectWorkspace === "function" ? getProjectWorkspace() : null;
    return {
      routes: api?.listRoutes ? api.listRoutes(appId) : [],
      secretKeys: api?.listSecrets ? api.listSecrets(appId).map((s) => s.key) : [],
      plans: billApi?.listPlans ? billApi.listPlans(appId) : [],
      cronJobs: cronApi?.listJobs ? cronApi.listJobs(appId) : [],
      workspaceFiles: wsApi?.listFilesWithContent ? wsApi.listFilesWithContent(appId) : [],
    };
  };

  route("POST", "/api/apps/:id/fullstack/export", ({ user, params, body }) => {
    need(user, 401, "Giriş yapın");
    const app = ownApp(user, params.id);
    const files = buildFullstackProjectFiles(app, { slug: body?.slug, ...fnOpts(app.id) });
    const totalBytes = files.reduce((s, f) => s + f.bytes, 0);
    return {
      appId: app.id,
      slug: safeBundleSlug(body?.slug || app.slug || slugify(app.title || "uygulama")),
      title: app.title,
      isFullstack: appUsesFullstackBackend(app.html),
      files,
      summary: { filesCount: files.length, totalBytes, runtime: "node:22-alpine", db: "sqlite" },
    };
  });

  route("POST", "/api/apps/:id/fullstack/download", ({ res, cors, user, params, body }) => {
    need(user, 401, "Giriş yapın");
    const app = ownApp(user, params.id);
    const slug = safeBundleSlug(body?.slug || app.slug || slugify(app.title || "uygulama"));
    const files = buildFullstackProjectFiles(app, { slug, ...fnOpts(app.id) });
    const zip = buildZipBuffer(files);
    res.writeHead(200, {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${slug}-fullstack.zip"`,
      "Content-Length": String(zip.length),
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...(cors?.["Access-Control-Allow-Origin"] ? { ...cors, "Access-Control-Expose-Headers": "Content-Disposition" } : {}),
    });
    res.end(zip);
    return null;
  });

  route("POST", "/api/apps/:id/fullstack/verify", async ({ user, params, body }) => {
    need(user, 401, "Giriş yapın");
    if (useAi) useAi("fs-verify:" + user.id, 30, false, user);
    const app = ownApp(user, params.id);
    const files = buildFullstackProjectFiles(app, { slug: body?.slug, ...fnOpts(app.id) });
    const verification = await verifyFullstackSandbox(files, { timeoutMs: 20000 });
    return {
      appId: app.id,
      slug: safeBundleSlug(body?.slug || app.slug || slugify(app.title || "uygulama")),
      isFullstack: appUsesFullstackBackend(app.html),
      filesCount: files.length,
      verification,
    };
  });

  route("POST", "/api/apps/:id/fullstack/push-github", async ({ user, params, body }) => {
    need(user, 401, "Giriş yapın");
    need(user.github_token && user.github_login, 412, "Önce GitHub hesabını bağla (Bağlantılar › GitHub).");
    const app = ownApp(user, params.id);
    const existingSlug = app.github_repo && String(app.github_repo).match(/github\.com\/([^/]+)\/([^/]+?)(?:\.git)?$/i);
    let repoOwner = existingSlug ? existingSlug[1] : user.github_login;
    const repoName = existingSlug ? existingSlug[2] : "gitmapp-" + (app.slug || slugify(app.title || "uygulama"));

    let repo = await ghApi(user.github_token, "GET", `/repos/${repoOwner}/${repoName}`);
    if (repo.status === 404) {
      repo = await ghApi(user.github_token, "POST", "/user/repos", {
        name: repoName,
        description: ((app.title || "Gitmapp Full-Stack") + " — Node 22 + SQLite + Docker").slice(0, 300),
        homepage: app.slug ? `https://${appHost}/${app.slug}` : undefined,
        auto_init: false,
      });
      need(repo.ok, 502, "GitHub deposu oluşturulamadı: " + (repo.data?.message || repo.status));
      repoOwner = repo.data?.owner?.login || user.github_login;
    } else {
      need(repo.ok, 502, "GitHub deposuna erişilemedi: " + (repo.data?.message || repo.status));
    }

    const files = buildFullstackProjectFiles(app, { slug: body?.slug || repoName, ...fnOpts(app.id) });
    const filesPushed = [];
    for (const f of files) {
      const ex = await ghApi(user.github_token, "GET", `/repos/${repoOwner}/${repoName}/contents/${f.path}`);
      const put = await ghApi(user.github_token, "PUT", `/repos/${repoOwner}/${repoName}/contents/${f.path}`, {
        message: `Gitmapp Full-Stack: ${f.path}`,
        content: Buffer.from(f.content, "utf8").toString("base64"),
        ...(ex.ok && ex.data?.sha ? { sha: ex.data.sha } : {}),
      });
      need(put.ok, 502, `${f.path} GitHub'a yüklenemedi: ` + (put.data?.message || put.status));
      filesPushed.push(f.path);
    }

    const meta = await ghApi(user.github_token, "GET", `/repos/${repoOwner}/${repoName}`);
    const branch = meta.data?.default_branch || "main";
    const repoUrl = `https://github.com/${repoOwner}/${repoName}`;
    q("UPDATE apps SET github_repo=? WHERE id=?").run(repoUrl, app.id);
    return { ok: true, repoUrl, repoName, branch, filesPushed };
  });
}
