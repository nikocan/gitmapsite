// Gitmapp SaaS Faz 2 (v9.52.8): Özel Sunucu API Rotaları (/_fn/:name) & Şifreli .env Gizli Anahtar Proxy
// K5 uyumu: yalnızca node:* yerleşik modülleri kullanılır; sıfır harici npm bağımlılığı.
// K6 uyumu: yalnızca ekleyici SQLite tabloları (CREATE TABLE IF NOT EXISTS).
// Güvenlik: RCE (eval / new Function / vm) yok; yalnızca bildirimsel http_proxy ve db_action rotaları.
// SSRF: https zorunluluğu, özel/loopback/metadata IP ve DNS engeli, redirect:"manual", gizli değer redaksiyonu.
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { lookup as dnsLookup } from "node:dns/promises";
import net from "node:net";

export const MAX_APP_SECRETS = 40;
export const MAX_SECRET_BYTES = 8192;
export const MAX_APP_ROUTES = 30;
export const MAX_ROUTE_LOGS = 100;
export const MAX_PROXY_TIMEOUT_MS = 15000;
export const MAX_FN_BODY_BYTES = 262144; // 256 KB
export const MAX_PROXY_RESPONSE_BYTES = 262144; // 256 KB

export const SECRET_KEY_RE = /^[A-Z][A-Z0-9_]{1,63}$/;
export const ROUTE_NAME_RE = /^[a-z0-9][a-z0-9_-]{1,47}$/;
export const VALID_ROUTE_KINDS = Object.freeze(["http_proxy", "db_action"]);
export const VALID_AUTH_MODES = Object.freeze(["public", "user", "org_member", "org_admin"]);
export const VALID_HTTP_METHODS = Object.freeze(["GET", "POST", "PUT", "PATCH", "DELETE"]);
export const VALID_DB_ACTIONS = Object.freeze(["webhook_ingest", "record_with_audit", "increment_counter"]);

const COLLECTION_RE = /^[a-z0-9][a-z0-9_-]{0,47}$/i;
const KV_KEY_RE = /^[\w.\-:]{1,64}$/;
const BLOCKED_PROXY_HEADERS = new Set([
  "host",
  "content-length",
  "connection",
  "keep-alive",
  "transfer-encoding",
  "upgrade",
  "proxy-authorization",
  "proxy-authenticate",
  "te",
  "trailer",
]);
const ALLOWED_USER_FIELDS = new Set(["id", "email", "name"]);
const ALLOWED_ORG_FIELDS = new Set(["id", "role"]);
const TEMPLATE_RE = /\{\{\s*([a-zA-Z0-9_.\-]+)\s*\}\}/g;
const EXACT_TEMPLATE_RE = /^\{\{\s*([a-zA-Z0-9_.\-]+)\s*\}\}$/;

function fnError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function errStatus(e, fb = 500) {
  if (e?.status >= 400 && e?.status < 600) return e.status;
  if (e?.code >= 400 && e?.code < 600) return e.code;
  return fb;
}

export function validSecretKey(key) {
  return typeof key === "string" && SECRET_KEY_RE.test(key.trim());
}

export function validRouteName(name) {
  return typeof name === "string" && ROUTE_NAME_RE.test(name.trim().toLowerCase());
}

export function maskSecretValue(val) {
  const s = String(val ?? "");
  return s.length >= 8 ? "••••" + s.slice(-4) : "••••";
}

function parseMappedIpv4FromIpv6(lower) {
  const mDotted = lower.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (mDotted && net.isIPv4(mDotted[1])) return mDotted[1];
  const mHex = lower.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (mHex) {
    const hi = parseInt(mHex[1], 16);
    const lo = parseInt(mHex[2], 16);
    return `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
  }
  return null;
}

function isLoopbackIp(ip) {
  const raw = String(ip || "").trim().replace(/^\[|\]$/g, "").toLowerCase();
  if (raw === "::1" || raw === "0:0:0:0:0:0:0:1") return true;
  const mapped = parseMappedIpv4FromIpv6(raw);
  const v4 = mapped || (net.isIPv4(raw) ? raw : null);
  if (!v4) return false;
  return v4.startsWith("127.");
}

export function isPrivateIp(ip) {
  const raw = String(ip || "").trim().replace(/^\[|\]$/g, "").toLowerCase();
  if (!raw) return true;
  const mapped = parseMappedIpv4FromIpv6(raw);
  const v4 = mapped || (net.isIPv4(raw) ? raw : null);
  if (v4) {
    const parts = v4.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
    if (a === 127) return true; // 127.0.0.0/8 (loopback)
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local & cloud metadata)
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a >= 224) return true; // multicast & reserved
    return false;
  }
  if (net.isIPv6(raw)) {
    const norm = raw.split("%")[0];
    if (norm === "::" || norm === "::1" || norm === "0:0:0:0:0:0:0:0" || norm === "0:0:0:0:0:0:0:1") return true;
    const first = norm.split(":")[0] || "0";
    const h = parseInt(first, 16);
    if (!Number.isFinite(h)) return true;
    if ((h & 0xfe00) === 0xfc00) return true; // fc00::/7 (ULA)
    if ((h & 0xffc0) === 0xfe80) return true; // fe80::/10 (link-local)
    if ((h & 0xff00) === 0xff00) return true; // multicast
    if (norm.startsWith("::ffff:")) return true;
    return false;
  }
  return true;
}

export function assertStaticTargetUrlOrigin(rawUrl) {
  const s = String(rawUrl || "").trim();
  if (!s) throw fnError(400, "Hedef URL boş olamaz.");
  const schemeMatch = s.match(/^([a-zA-Z][a-zA-Z0-9+.\-]*):\/\//);
  if (!schemeMatch) throw fnError(400, "Hedef URL geçerli bir şema ile başlamalıdır (https://).");
  const afterScheme = s.slice(schemeMatch[0].length);
  const authority = afterScheme.split(/[/?#]/)[0] || "";
  if (/\{\{|\}\}/.test(schemeMatch[1]) || /\{\{|\}\}/.test(authority)) {
    throw fnError(400, "Hedef URL şema ve host kısmı sabit olmalıdır; şablon değişkeni kullanılamaz.");
  }
  return { scheme: schemeMatch[1].toLowerCase(), authority, rest: afterScheme.slice(authority.length) };
}

export async function assertSafeExternalUrl(rawUrl, { allowLoopback = false, lookupFn = dnsLookup } = {}) {
  let u;
  try {
    u = new URL(String(rawUrl || "").trim());
  } catch {
    throw fnError(400, "Geçersiz hedef URL.");
  }
  if (u.username || u.password) {
    throw fnError(400, "Hedef URL içinde kullanıcı adı veya şifre bulunamaz.");
  }
  const hostRaw = u.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  const isLocalHost = hostRaw === "localhost" || hostRaw.endsWith(".localhost") || isLoopbackIp(hostRaw);
  if (u.protocol !== "https:") {
    if (!(allowLoopback && u.protocol === "http:" && isLocalHost)) {
      throw fnError(400, "Yalnızca HTTPS hedeflerine izin verilir.");
    }
  }
  if (!hostRaw) throw fnError(400, "Hedef host boş olamaz.");
  if (!allowLoopback && (hostRaw === "localhost" || hostRaw.endsWith(".localhost") || hostRaw.endsWith(".local") || hostRaw.endsWith(".internal"))) {
    throw fnError(400, "Yerel veya dahili host adresleri güvenlik nedeniyle engellendi.");
  }
  if (net.isIP(hostRaw)) {
    if (isPrivateIp(hostRaw) && !(allowLoopback && isLoopbackIp(hostRaw))) {
      throw fnError(400, "Özel, loopback veya metadata IP adresleri engellendi.");
    }
    return u;
  }
  if (isLocalHost && allowLoopback) return u;
  let records;
  try {
    records = await lookupFn(hostRaw, { all: true, verbatim: true });
  } catch {
    throw fnError(502, "Hedef host DNS çözümlemesi başarısız oldu.");
  }
  const list = Array.isArray(records) ? records : (records ? [records] : []);
  if (!list.length) throw fnError(502, "Hedef host DNS kaydı bulunamadı.");
  for (const rec of list) {
    const addr = typeof rec === "string" ? rec : rec?.address;
    if (!addr || (isPrivateIp(addr) && !(allowLoopback && isLoopbackIp(addr)))) {
      throw fnError(400, "Hedef host özel veya güvenli olmayan bir IP adresine çözümlendi.");
    }
  }
  return u;
}

function getNestedValue(obj, parts) {
  let cur = obj;
  for (const p of parts) {
    if (cur == null || typeof cur !== "object") return undefined;
    if (p === "__proto__" || p === "constructor" || p === "prototype") return undefined;
    cur = cur[p];
  }
  return cur;
}

function resolvePlaceholder(expr, ctx) {
  const parts = String(expr || "").trim().split(".");
  const root = parts[0];
  const rest = parts.slice(1);
  if (root === "secret") {
    const key = rest.join(".");
    if (!validSecretKey(key)) throw fnError(400, `Geçersiz gizli anahtar referansı: ${key}`);
    const val = ctx?.secrets?.[key];
    if (val === undefined || val === null || val === "") {
      throw fnError(422, `Gizli anahtar tanımlı değil: ${key}`);
    }
    return val;
  }
  if (root === "body") {
    const v = getNestedValue(ctx?.body, rest);
    return v === undefined ? "" : v;
  }
  if (root === "query") {
    const k = rest.join(".");
    const v = ctx?.query?.[k];
    return v === undefined ? "" : v;
  }
  if (root === "user") {
    const f = rest[0];
    if (!ALLOWED_USER_FIELDS.has(f)) return "";
    return ctx?.user?.[f] ?? "";
  }
  if (root === "org") {
    const f = rest[0];
    if (!ALLOWED_ORG_FIELDS.has(f)) return "";
    return ctx?.org?.[f] ?? "";
  }
  return "";
}

export function renderTemplateValue(tpl, ctx, { urlEncode = false } = {}) {
  if (tpl === null || tpl === undefined) return tpl;
  if (typeof tpl === "string") {
    if (!urlEncode) {
      const exact = tpl.match(EXACT_TEMPLATE_RE);
      if (exact) return resolvePlaceholder(exact[1], ctx);
    }
    return tpl.replace(TEMPLATE_RE, (_m, expr) => {
      const val = resolvePlaceholder(expr, ctx);
      const str = val === null || val === undefined ? "" : (typeof val === "object" ? JSON.stringify(val) : String(val));
      return urlEncode ? encodeURIComponent(str) : str;
    });
  }
  if (Array.isArray(tpl)) {
    return tpl.map((item) => renderTemplateValue(item, ctx, { urlEncode }));
  }
  if (typeof tpl === "object") {
    const out = {};
    for (const [k, v] of Object.entries(tpl)) {
      if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
      out[k] = renderTemplateValue(v, ctx, { urlEncode });
    }
    return out;
  }
  return tpl;
}

export function redactSecrets(text, secretValues = []) {
  let out = String(text ?? "");
  const unique = [...new Set(
    (Array.isArray(secretValues) ? secretValues : Object.values(secretValues || {}))
      .map((v) => String(v ?? ""))
      .filter((v) => v.length >= 4)
  )].sort((a, b) => b.length - a.length);
  for (const secretVal of unique) {
    if (out.includes(secretVal)) out = out.split(secretVal).join("[GIZLI]");
    const enc = encodeURIComponent(secretVal);
    if (enc !== secretVal && enc.length >= 4 && out.includes(enc)) out = out.split(enc).join("[GIZLI]");
  }
  return out;
}

export function verifyHmacSignature(rawBody, signatureHeader, secret) {
  if (!secret || typeof secret !== "string") return false;
  const sigRaw = String(signatureHeader || "").trim();
  if (!sigRaw) return false;
  const cleaned = sigRaw.replace(/^sha256=/i, "").trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(cleaned)) return false;
  const payload = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody ?? ""), "utf8");
  const expected = createHmac("sha256", secret).update(payload).digest("hex");
  const a = Buffer.from(cleaned, "hex");
  const b = Buffer.from(expected, "hex");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function readRawRequestBody(req, maxBytes = MAX_FN_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        req.destroy();
        reject(fnError(413, "İstek gövdesi çok büyük (en fazla 256 KB)."));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", (err) => reject(err));
  });
}

async function readResponseTextLimited(resp, maxBytes = MAX_PROXY_RESPONSE_BYTES) {
  if (!resp.body) return await resp.text();
  const reader = resp.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        chunks.push(value.subarray(0, Math.max(0, maxBytes - (total - value.byteLength))));
        try { await reader.cancel(); } catch {}
        break;
      }
      chunks.push(value);
    }
  } finally {
    try { reader.releaseLock(); } catch {}
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString("utf8");
}

function normalizeRouteConfig(kind, inputConfig) {
  const raw = inputConfig && typeof inputConfig === "object" && !Array.isArray(inputConfig) ? inputConfig : {};
  if (kind === "http_proxy") {
    const targetUrl = String(raw.targetUrl || "").trim();
    assertStaticTargetUrlOrigin(targetUrl);
    if (targetUrl.length > 1000) throw fnError(400, "Hedef URL çok uzun.");
    const upstreamMethod = String(raw.upstreamMethod || raw.method || "POST").toUpperCase();
    if (!VALID_HTTP_METHODS.includes(upstreamMethod)) {
      throw fnError(400, "Geçersiz hedef HTTP metodu.");
    }
    const headers = {};
    if (raw.headers && typeof raw.headers === "object" && !Array.isArray(raw.headers)) {
      let count = 0;
      for (const [k, v] of Object.entries(raw.headers)) {
        const hk = String(k || "").trim();
        if (!hk || !/^[a-zA-Z0-9\-]+$/.test(hk) || BLOCKED_PROXY_HEADERS.has(hk.toLowerCase())) continue;
        if (count++ >= 20) break;
        headers[hk] = String(v ?? "").slice(0, 1000);
      }
    }
    const cfg = {
      targetUrl,
      upstreamMethod,
      headers,
      timeoutMs: Math.min(Math.max(Number(raw.timeoutMs) || 8000, 1000), MAX_PROXY_TIMEOUT_MS),
    };
    if (raw.bodyTemplate !== undefined) cfg.bodyTemplate = raw.bodyTemplate;
    if (raw.verifyHmacSecret) {
      const sk = String(raw.verifyHmacSecret).trim();
      if (!validSecretKey(sk)) throw fnError(400, "Geçersiz HMAC gizli anahtar adı.");
      cfg.verifyHmacSecret = sk;
      cfg.verifyHmacHeader = String(raw.verifyHmacHeader || "x-gm-signature").trim().toLowerCase().slice(0, 64) || "x-gm-signature";
    }
    return cfg;
  }
  if (kind === "db_action") {
    const action = String(raw.action || "webhook_ingest").trim();
    if (!VALID_DB_ACTIONS.includes(action)) throw fnError(400, "Geçersiz db_action eylemi.");
    const cfg = { action };
    if (action === "increment_counter") {
      const key = String(raw.key || "").trim();
      if (!KV_KEY_RE.test(key)) throw fnError(400, "Geçerli bir sayaç KV anahtarı girin.");
      cfg.key = key;
      cfg.delta = Number.isFinite(Number(raw.delta)) ? Number(raw.delta) : 1;
    } else {
      const collection = String(raw.collection || "").trim();
      if (!COLLECTION_RE.test(collection)) throw fnError(400, "Geçerli bir koleksiyon adı girin.");
      cfg.collection = collection;
      if (action === "record_with_audit" && raw.auditCollection) {
        const ac = String(raw.auditCollection).trim();
        if (!COLLECTION_RE.test(ac)) throw fnError(400, "Geçersiz denetim koleksiyon adı.");
        cfg.auditCollection = ac;
      }
    }
    if (raw.verifyHmacSecret) {
      const sk = String(raw.verifyHmacSecret).trim();
      if (!validSecretKey(sk)) throw fnError(400, "Geçersiz HMAC gizli anahtar adı.");
      cfg.verifyHmacSecret = sk;
      cfg.verifyHmacHeader = String(raw.verifyHmacHeader || "x-gm-signature").trim().toLowerCase().slice(0, 64) || "x-gm-signature";
    }
    return cfg;
  }
  throw fnError(400, "Geçersiz rota türü. Yalnızca http_proxy veya db_action desteklenir.");
}

function sendJson(res, status, obj) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(JSON.stringify(obj));
}

function getHeader(headers, name) {
  if (!headers) return "";
  const lower = String(name || "").toLowerCase();
  if (typeof headers.get === "function") return String(headers.get(lower) || "");
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower) return Array.isArray(v) ? String(v[0] || "") : String(v ?? "");
  }
  return "";
}

export function registerAppFunctions({
  db,
  route,
  need,
  HttpErr,
  ownApp,
  appBackend,
  secret,
  useAi,
  fetchImpl = globalThis.fetch,
  allowLoopbackForTest = false,
  lookupFn = dnsLookup,
}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS app_secrets (
      app_id TEXT NOT NULL,
      key_name TEXT NOT NULL,
      value_enc TEXT NOT NULL,
      hint TEXT DEFAULT '',
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (app_id, key_name)
    );
    CREATE TABLE IF NOT EXISTS app_routes (
      id TEXT PRIMARY KEY,
      app_id TEXT NOT NULL,
      name TEXT NOT NULL,
      kind TEXT NOT NULL,
      method TEXT NOT NULL DEFAULT 'POST',
      auth_mode TEXT NOT NULL DEFAULT 'user',
      config_json TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      updated_at INTEGER NOT NULL,
      UNIQUE (app_id, name)
    );
    CREATE TABLE IF NOT EXISTS app_route_logs (
      id TEXT PRIMARY KEY,
      app_id TEXT NOT NULL,
      route_name TEXT NOT NULL,
      method TEXT NOT NULL,
      status INTEGER NOT NULL,
      duration_ms INTEGER NOT NULL,
      error TEXT DEFAULT '',
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS app_route_logs_app_idx ON app_route_logs(app_id, created_at DESC);
    CREATE TABLE IF NOT EXISTS app_fn_usage_daily (
      app_id TEXT NOT NULL,
      scope TEXT NOT NULL,
      org_id TEXT NOT NULL,
      day_utc TEXT NOT NULL,
      calls INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (app_id, scope, org_id, day_utc)
    );
  `);

  const q = (s) => db.prepare(s);
  let quotaGuard = null;
  function setQuotaGuard(fn) { quotaGuard = typeof fn === "function" ? fn : null; }
  const encKeyBuf = createHash("sha256").update(String(secret || "gitmapp-dev") + ":app-secrets").digest();

  function encSecret(plain) {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", encKeyBuf, iv);
    const enc = Buffer.concat([cipher.update(String(plain), "utf8"), cipher.final()]);
    return [iv, cipher.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
  }

  function decSecret(blob) {
    const [ivB, tagB, dataB] = String(blob || "").split(".").map((x) => Buffer.from(x, "base64"));
    const decipher = createDecipheriv("aes-256-gcm", encKeyBuf, ivB);
    decipher.setAuthTag(tagB);
    return Buffer.concat([decipher.update(dataB), decipher.final()]).toString("utf8");
  }

  function fail(status, msg) {
    if (HttpErr) throw new HttpErr(status, msg);
    throw fnError(status, msg);
  }

  function listSecrets(appId) {
    return q("SELECT key_name, hint, updated_at FROM app_secrets WHERE app_id=? ORDER BY key_name ASC")
      .all(appId)
      .map((r) => ({ key: r.key_name, hint: r.hint || "••••", updatedAt: r.updated_at }));
  }

  function countSecrets(appId) {
    return q("SELECT COUNT(*) AS c FROM app_secrets WHERE app_id=?").get(appId)?.c || 0;
  }

  function setSecret(appId, key, value) {
    const k = String(key || "").trim();
    if (!validSecretKey(k)) throw fnError(400, "Anahtar adı BÜYÜK_HARF_VE_RAKAM biçiminde olmalıdır (2-64 karakter).");
    const v = String(value ?? "");
    if (!v) throw fnError(400, "Gizli anahtar değeri boş olamaz.");
    if (Buffer.byteLength(v, "utf8") > MAX_SECRET_BYTES) {
      throw fnError(400, "Gizli anahtar değeri çok büyük (en fazla 8 KB).");
    }
    const existing = q("SELECT 1 FROM app_secrets WHERE app_id=? AND key_name=?").get(appId, k);
    if (!existing && countSecrets(appId) >= MAX_APP_SECRETS) {
      throw fnError(409, `Uygulama başına en fazla ${MAX_APP_SECRETS} gizli anahtar eklenebilir.`);
    }
    const now = Date.now();
    const hint = maskSecretValue(v);
    q(`INSERT INTO app_secrets (app_id, key_name, value_enc, hint, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(app_id, key_name) DO UPDATE SET value_enc=excluded.value_enc, hint=excluded.hint, updated_at=excluded.updated_at`)
      .run(appId, k, encSecret(v), hint, now);
    return { key: k, hint, updatedAt: now };
  }

  function deleteSecret(appId, key) {
    const k = String(key || "").trim();
    if (!validSecretKey(k)) throw fnError(400, "Geçersiz gizli anahtar adı.");
    const info = q("DELETE FROM app_secrets WHERE app_id=? AND key_name=?").run(appId, k);
    return { ok: true, deleted: info.changes > 0 };
  }

  function getDecryptedSecretsMap(appId) {
    const rows = q("SELECT key_name, value_enc FROM app_secrets WHERE app_id=?").all(appId);
    const map = Object.create(null);
    for (const r of rows) {
      try { map[r.key_name] = decSecret(r.value_enc); } catch {}
    }
    return map;
  }

  function pubRoute(row) {
    if (!row) return null;
    let config = {};
    try { config = JSON.parse(row.config_json || "{}"); } catch {}
    return {
      id: row.id,
      name: row.name,
      kind: row.kind,
      method: row.method || "POST",
      authMode: row.auth_mode || "user",
      config,
      enabled: !!row.enabled,
      updatedAt: row.updated_at,
    };
  }

  function listRoutes(appId) {
    return q("SELECT * FROM app_routes WHERE app_id=? ORDER BY name ASC").all(appId).map(pubRoute);
  }

  function countRoutes(appId) {
    return q("SELECT COUNT(*) AS c FROM app_routes WHERE app_id=?").get(appId)?.c || 0;
  }

  function getRoute(appId, name) {
    const n = String(name || "").trim().toLowerCase();
    if (!validRouteName(n)) return null;
    const row = q("SELECT * FROM app_routes WHERE app_id=? AND name=?").get(appId, n);
    return pubRoute(row);
  }

  function upsertRoute(appId, input) {
    const raw = input && typeof input === "object" ? input : {};
    const name = String(raw.name || "").trim().toLowerCase();
    if (!validRouteName(name)) {
      throw fnError(400, "Rota adı küçük harf, rakam, - veya _ içermelidir (2-48 karakter).");
    }
    const kind = String(raw.kind || "").trim();
    if (!VALID_ROUTE_KINDS.includes(kind)) {
      throw fnError(400, "Geçersiz rota türü. http_proxy veya db_action seçin.");
    }
    const methodRaw = String(raw.method || "POST").trim().toUpperCase();
    const method = methodRaw === "*" ? "*" : methodRaw;
    if (method !== "*" && !VALID_HTTP_METHODS.includes(method)) {
      throw fnError(400, "Geçersiz HTTP metodu.");
    }
    const authMode = String(raw.authMode || raw.auth_mode || "user").trim();
    if (!VALID_AUTH_MODES.includes(authMode)) {
      throw fnError(400, "Geçersiz yetki modu (public, user, org_member, org_admin).");
    }
    const config = normalizeRouteConfig(kind, raw.config || {});
    const enabled = raw.enabled === undefined ? 1 : (raw.enabled ? 1 : 0);
    const existing = q("SELECT id FROM app_routes WHERE app_id=? AND name=?").get(appId, name);
    if (!existing && countRoutes(appId) >= MAX_APP_ROUTES) {
      throw fnError(409, `Uygulama başına en fazla ${MAX_APP_ROUTES} özel API rotası tanımlanabilir.`);
    }
    const id = existing?.id || "rt_" + randomBytes(8).toString("hex");
    const now = Date.now();
    q(`INSERT INTO app_routes (id, app_id, name, kind, method, auth_mode, config_json, enabled, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(app_id, name) DO UPDATE SET
         kind=excluded.kind,
         method=excluded.method,
         auth_mode=excluded.auth_mode,
         config_json=excluded.config_json,
         enabled=excluded.enabled,
         updated_at=excluded.updated_at`)
      .run(id, appId, name, kind, method, authMode, JSON.stringify(config), enabled, now);
    return getRoute(appId, name);
  }

  function deleteRoute(appId, name) {
    const n = String(name || "").trim().toLowerCase();
    if (!validRouteName(n)) throw fnError(400, "Geçersiz rota adı.");
    const info = q("DELETE FROM app_routes WHERE app_id=? AND name=?").run(appId, n);
    return { ok: true, deleted: info.changes > 0 };
  }

  function listRouteLogs(appId, limit = 30) {
    const n = Math.min(Math.max(Number(limit) || 30, 1), MAX_ROUTE_LOGS);
    return q("SELECT id, route_name, method, status, duration_ms, error, created_at FROM app_route_logs WHERE app_id=? ORDER BY created_at DESC LIMIT ?")
      .all(appId, n)
      .map((r) => ({
        id: r.id,
        routeName: r.route_name,
        method: r.method,
        status: r.status,
        durationMs: r.duration_ms,
        error: r.error || "",
        createdAt: r.created_at,
      }));
  }

  function logRouteCall(appId, routeName, method, status, durationMs, errorMsg = "") {
    try {
      q("INSERT INTO app_route_logs (id, app_id, route_name, method, status, duration_ms, error, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .run("rl_" + randomBytes(8).toString("hex"), appId, routeName, String(method || "POST").toUpperCase(), status, Math.max(0, Math.round(durationMs)), String(errorMsg || "").slice(0, 240), Date.now());
      q("DELETE FROM app_route_logs WHERE app_id=? AND id NOT IN (SELECT id FROM app_route_logs WHERE app_id=? ORDER BY created_at DESC LIMIT ?)")
        .run(appId, appId, MAX_ROUTE_LOGS);
    } catch {}
  }

  async function executeRoute({
    appId,
    scope,
    routeRow,
    method,
    rawBody = Buffer.alloc(0),
    parsedBody = {},
    query = {},
    headers = {},
    appUser = null,
    orgMembership = null,
    skipAuthCheck = false,
  }) {
    const startedAt = Date.now();
    const reqMethod = String(method || "POST").toUpperCase();
    const secrets = getDecryptedSecretsMap(appId);
    const secretVals = Object.values(secrets);
    let loggedStatus = 500;
    let loggedError = "";
    try {
      if (!routeRow || !routeRow.enabled) throw fnError(404, "Rota bulunamadı veya devre dışı.");
      if (routeRow.method !== "*" && reqMethod !== routeRow.method) {
        throw fnError(405, `Bu rota yalnızca ${routeRow.method} metodunu kabul eder.`);
      }
      if (!skipAuthCheck) {
        const mode = routeRow.authMode || "user";
        if (mode === "user" && !appUser) throw fnError(401, "Bu rota için kullanıcı girişi gerekli.");
        if (mode === "org_member") {
          if (!appUser) throw fnError(401, "Bu rota için kullanıcı girişi gerekli.");
          if (!orgMembership) throw fnError(403, "Bu rota için geçerli organizasyon üyeliği gerekli.");
        }
        if (mode === "org_admin") {
          if (!appUser) throw fnError(401, "Bu rota için kullanıcı girişi gerekli.");
          if (!orgMembership || !["owner", "admin"].includes(orgMembership.role)) {
            throw fnError(403, "Bu rota için organizasyon sahibi veya yönetici yetkisi gerekli.");
          }
        }
      }
      const cfg = routeRow.config || {};
      if (cfg.verifyHmacSecret) {
        const hmacSecret = secrets[cfg.verifyHmacSecret];
        if (!hmacSecret) throw fnError(422, `Gizli anahtar tanımlı değil: ${cfg.verifyHmacSecret}`);
        const sig = getHeader(headers, cfg.verifyHmacHeader || "x-gm-signature");
        if (!verifyHmacSignature(rawBody, sig, hmacSecret)) {
          throw fnError(401, "Geçersiz HMAC imzası.");
        }
      }
      const resolvedOrgId = orgMembership?.orgId || orgMembership?.org_id || orgMembership?.org?.id || "";
      if (quotaGuard && resolvedOrgId) {
        quotaGuard({ appId, scope, orgId: resolvedOrgId, metric: "fn_calls" });
      }
      if (resolvedOrgId) {
        try {
          const dayUtc = new Date().toISOString().slice(0, 10);
          q(`INSERT INTO app_fn_usage_daily(app_id, scope, org_id, day_utc, calls) VALUES(?,?,?,?,1)
             ON CONFLICT(app_id, scope, org_id, day_utc) DO UPDATE SET calls=app_fn_usage_daily.calls + 1`)
            .run(appId, scope, resolvedOrgId, dayUtc);
        } catch {}
      }
      const ctx = {
        secrets,
        body: parsedBody && typeof parsedBody === "object" ? parsedBody : {},
        query: query && typeof query === "object" ? query : {},
        user: appUser ? { id: appUser.id, email: appUser.email, name: appUser.name || "" } : {},
        org: orgMembership ? { id: resolvedOrgId, role: orgMembership.role || "" } : {},
      };

      if (routeRow.kind === "http_proxy") {
        const parts = assertStaticTargetUrlOrigin(cfg.targetUrl);
        const renderedRest = renderTemplateValue(parts.rest, ctx, { urlEncode: true });
        const finalUrl = `${parts.scheme}://${parts.authority}${renderedRest}`;
        await assertSafeExternalUrl(finalUrl, { allowLoopback: allowLoopbackForTest, lookupFn });

        const outHeaders = {};
        for (const [hk, hv] of Object.entries(cfg.headers || {})) {
          if (BLOCKED_PROXY_HEADERS.has(hk.toLowerCase())) continue;
          outHeaders[hk] = String(renderTemplateValue(hv, ctx, { urlEncode: false }));
        }
        const upstreamMethod = String(cfg.upstreamMethod || "POST").toUpperCase();
        const fetchOpts = {
          method: upstreamMethod,
          headers: outHeaders,
          redirect: "manual",
          signal: AbortSignal.timeout(Math.min(Math.max(Number(cfg.timeoutMs) || 8000, 1000), MAX_PROXY_TIMEOUT_MS)),
        };
        if (!["GET", "HEAD"].includes(upstreamMethod)) {
          let payload;
          if (cfg.bodyTemplate !== undefined) {
            payload = renderTemplateValue(cfg.bodyTemplate, ctx, { urlEncode: false });
          } else {
            payload = ctx.body;
          }
          if (typeof payload === "string") {
            fetchOpts.body = payload;
          } else {
            fetchOpts.body = JSON.stringify(payload ?? {});
            if (!Object.keys(outHeaders).some((k) => k.toLowerCase() === "content-type")) {
              outHeaders["Content-Type"] = "application/json";
            }
          }
        }

        let resp;
        try {
          resp = await fetchImpl(finalUrl, fetchOpts);
        } catch (err) {
          throw fnError(502, "Dış servis isteği başarısız oldu: " + redactSecrets(err?.message || "Ağ hatası", secretVals).slice(0, 140));
        }
        if (resp.status >= 300 && resp.status < 400) {
          throw fnError(502, "Yönlendirme güvenlik nedeniyle engellendi.");
        }
        const rawText = await readResponseTextLimited(resp, MAX_PROXY_RESPONSE_BYTES);
        const safeText = redactSecrets(rawText, secretVals);
        let data;
        try { data = safeText ? JSON.parse(safeText) : null; } catch { data = safeText; }
        loggedStatus = resp.status;
        if (!resp.ok) loggedError = `Upstream HTTP ${resp.status}`;
        return {
          status: resp.ok ? 200 : resp.status,
          body: {
            ok: resp.ok,
            route: routeRow.name,
            upstreamStatus: resp.status,
            data,
          },
        };
      }

      if (routeRow.kind === "db_action") {
        const action = cfg.action || "webhook_ingest";
        const now = Date.now();
        const orgId = resolvedOrgId;
        const access = {
          ownerId: appUser?.id || "",
          requireOwner: false,
          orgId: orgId || "",
        };
        if (action === "increment_counter") {
          const kvScope = scope.startsWith("pub:") ? scope.slice(4) : scope;
          const curVal = appBackend.kvGet(kvScope, cfg.key);
          const curNum = typeof curVal === "number" ? curVal : (Number(curVal?.value ?? curVal) || 0);
          const delta = Number.isFinite(Number(parsedBody?.delta)) ? Number(parsedBody.delta) : (Number.isFinite(Number(cfg.delta)) ? Number(cfg.delta) : 1);
          const next = curNum + delta;
          appBackend.kvSet(kvScope, cfg.key, next);
          loggedStatus = 200;
          return { status: 200, body: { ok: true, route: routeRow.name, key: cfg.key, value: next, delta } };
        }
        if (action === "webhook_ingest") {
          const basePayload = parsedBody && typeof parsedBody === "object" && !Array.isArray(parsedBody)
            ? { ...parsedBody }
            : { value: parsedBody };
          basePayload._webhook = routeRow.name;
          basePayload._receivedAt = now;
          const isOrgCol = /^(?:org_|team_)/i.test(cfg.collection);
          const item = appBackend.createRecord(scope, cfg.collection, basePayload, {
            ...access,
            orgId: isOrgCol ? orgId : "",
            systemWrite: true,
          });
          loggedStatus = 201;
          return { status: 201, body: { ok: true, route: routeRow.name, item } };
        }
        if (action === "record_with_audit") {
          const basePayload = parsedBody && typeof parsedBody === "object" && !Array.isArray(parsedBody)
            ? { ...parsedBody }
            : { value: parsedBody };
          const isOrgCol = /^(?:org_|team_)/i.test(cfg.collection);
          const item = appBackend.createRecord(scope, cfg.collection, basePayload, {
            ...access,
            orgId: isOrgCol ? orgId : "",
            systemWrite: skipAuthCheck,
          });
          const auditCol = cfg.auditCollection || (isOrgCol ? "org_audit" : "audit_log");
          const auditIsOrg = /^(?:org_|team_)/i.test(auditCol);
          const audit = appBackend.createRecord(scope, auditCol, {
            action: routeRow.name,
            targetId: item.id,
            actorId: appUser?.id || null,
            at: now,
          }, {
            ...access,
            orgId: auditIsOrg ? orgId : "",
            systemWrite: true,
          });
          loggedStatus = 201;
          return { status: 201, body: { ok: true, route: routeRow.name, item, audit } };
        }
        throw fnError(400, "Desteklenmeyen db_action eylemi.");
      }

      throw fnError(400, "Desteklenmeyen rota türü.");
    } catch (err) {
      loggedStatus = errStatus(err, 500);
      loggedError = redactSecrets(err?.message || "Sunucu hatası", secretVals).slice(0, 200);
      return { status: loggedStatus, body: { ok: false, error: loggedError, ...(err?.code === "QUOTA_EXCEEDED" ? { code: "QUOTA_EXCEEDED" } : {}) } };
    } finally {
      if (routeRow?.name) {
        logRouteCall(appId, routeRow.name, reqMethod, loggedStatus, Date.now() - startedAt, loggedError);
      }
    }
  }

  function resolveAppAuthContext(req, url, scope, { allowBearer = false } = {}) {
    let token = getHeader(req.headers, "x-gm-app-token");
    if (!token && allowBearer) {
      const authH = getHeader(req.headers, "authorization");
      const m = authH.match(/^Bearer\s+(.+)$/i);
      if (m) token = m[1].trim();
    }
    const appUser = token ? appBackend.getAppUserByToken(scope, token) : null;
    const orgId = getHeader(req.headers, "x-gm-org") || url?.searchParams?.get("orgId") || "";
    let orgMembership = null;
    if (appUser && orgId && appBackend.getOrgMembership) {
      orgMembership = appBackend.getOrgMembership(scope, orgId, appUser.id);
    }
    return { appUser, orgMembership, orgId };
  }

  // Yayındaki uygulamalar için /_fn/:name HTTP işleyicisi
  async function serveAppFn(req, res, app, subParts) {
    try {
      const name = decodeURIComponent(String(subParts?.[0] || "")).trim().toLowerCase();
      if (!name || subParts.length > 1 || !validRouteName(name)) {
        return sendJson(res, 404, { ok: false, error: "Rota bulunamadı." });
      }
      const routeRow = getRoute(app.id, name);
      if (!routeRow || !routeRow.enabled) {
        return sendJson(res, 404, { ok: false, error: "Rota bulunamadı." });
      }
      const url = new URL(req.url || "/", "http://local");
      const query = Object.fromEntries(url.searchParams.entries());
      const rawBody = ["GET", "HEAD"].includes(String(req.method || "GET").toUpperCase())
        ? Buffer.alloc(0)
        : await readRawRequestBody(req, MAX_FN_BODY_BYTES);
      let parsedBody = {};
      if (rawBody.length > 0) {
        const txt = rawBody.toString("utf8");
        try { parsedBody = JSON.parse(txt); } catch { parsedBody = { raw: txt }; }
      }
      const scope = "pub:" + app.slug;
      const { appUser, orgMembership } = resolveAppAuthContext(req, url, scope, { allowBearer: true });
      const out = await executeRoute({
        appId: app.id,
        scope,
        routeRow,
        method: req.method,
        rawBody,
        parsedBody,
        query,
        headers: req.headers,
        appUser,
        orgMembership,
      });
      return sendJson(res, out.status, out.body);
    } catch (err) {
      return sendJson(res, errStatus(err, 500), { ok: false, error: err?.message || "Sunucu hatası" });
    }
  }

  // ---------- Sahip Yönetim Uçları (API) ----------
  if (route) {
    route("GET", "/api/apps/:id/secrets", ({ user, params }) => {
      need(user, 401, "Giriş yapın");
      const a = ownApp(user, params.id);
      return { appId: a.id, secrets: listSecrets(a.id), limit: MAX_APP_SECRETS };
    });

    route("PUT", "/api/apps/:id/secrets", ({ user, params, body }) => {
      need(user, 401, "Giriş yapın");
      const a = ownApp(user, params.id);
      try {
        const secretEntry = setSecret(a.id, body?.key, body?.value);
        return { ok: true, secret: secretEntry, secrets: listSecrets(a.id) };
      } catch (err) {
        fail(errStatus(err, 400), err?.message || "Gizli anahtar kaydedilemedi.");
      }
    });

    route("DELETE", "/api/apps/:id/secrets/:key", ({ user, params }) => {
      need(user, 401, "Giriş yapın");
      const a = ownApp(user, params.id);
      try {
        const out = deleteSecret(a.id, decodeURIComponent(params.key || ""));
        return { ...out, secrets: listSecrets(a.id) };
      } catch (err) {
        fail(errStatus(err, 400), err?.message || "Gizli anahtar silinemedi.");
      }
    });

    route("GET", "/api/apps/:id/routes", ({ user, params }) => {
      need(user, 401, "Giriş yapın");
      const a = ownApp(user, params.id);
      return { appId: a.id, routes: listRoutes(a.id), logs: listRouteLogs(a.id, 30), limit: MAX_APP_ROUTES };
    });

    route("PUT", "/api/apps/:id/routes", ({ user, params, body }) => {
      need(user, 401, "Giriş yapın");
      const a = ownApp(user, params.id);
      try {
        const saved = upsertRoute(a.id, body || {});
        return { ok: true, route: saved, routes: listRoutes(a.id) };
      } catch (err) {
        fail(errStatus(err, 400), err?.message || "API rotası kaydedilemedi.");
      }
    });

    route("DELETE", "/api/apps/:id/routes/:name", ({ user, params }) => {
      need(user, 401, "Giriş yapın");
      const a = ownApp(user, params.id);
      try {
        const out = deleteRoute(a.id, decodeURIComponent(params.name || ""));
        return { ...out, routes: listRoutes(a.id) };
      } catch (err) {
        fail(errStatus(err, 400), err?.message || "API rotası silinemedi.");
      }
    });

    route("POST", "/api/apps/:id/routes/:name/test", async ({ user, params, body }) => {
      need(user, 401, "Giriş yapın");
      if (useAi) useAi("fn-test:" + user.id, 30, false, user);
      const a = ownApp(user, params.id);
      const name = decodeURIComponent(params.name || "").trim().toLowerCase();
      const routeRow = getRoute(a.id, name);
      need(routeRow, 404, "Rota bulunamadı.");
      const payload = body?.body !== undefined ? body.body : (body?.payload !== undefined ? body.payload : {});
      const rawBody = Buffer.from(JSON.stringify(payload ?? {}), "utf8");
      const cleanPart = String(a.id).replace(/[^a-zA-Z0-9._:-]/g, "_").slice(0, 48) || "draft";
      const scope = a.slug ? ("pub:" + a.slug) : ("prev:" + user.id + ":" + cleanPart);
      const orgId = body?.orgId ? String(body.orgId) : "";
      const out = await executeRoute({
        appId: a.id,
        scope,
        routeRow,
        method: body?.method || (routeRow.method === "*" ? "POST" : routeRow.method),
        rawBody,
        parsedBody: payload && typeof payload === "object" ? payload : {},
        query: body?.query && typeof body.query === "object" ? body.query : {},
        headers: body?.headers && typeof body.headers === "object" ? body.headers : {},
        appUser: { id: user.id, email: user.email || "", name: user.name || "" },
        orgMembership: orgId ? { orgId, role: "owner" } : { orgId: "", role: "owner" },
        skipAuthCheck: true,
      });
      return { ok: out.status >= 200 && out.status < 300, status: out.status, result: out.body, logs: listRouteLogs(a.id, 20) };
    });

    // Stüdyo önizleme çağrısı: /api/gmdb/preview/fn/:name
    const previewFnHandler = async ({ user, req, res, url, params, body }) => {
      need(user, 401, "Giriş yapın");
      const appId = getHeader(req.headers, "x-gm-app-id") || url.searchParams.get("appId") || "";
      need(appId, 400, "Önizleme rota çağrısı için appId gerekli.");
      const a = ownApp(user, appId);
      const name = decodeURIComponent(params.name || "").trim().toLowerCase();
      const routeRow = getRoute(a.id, name);
      need(routeRow && routeRow.enabled, 404, "Rota bulunamadı.");
      const rawPart = getHeader(req.headers, "x-gm-app-scope") || url.searchParams.get("scope") || a.id;
      const part = String(rawPart || "draft").trim().replace(/[^a-zA-Z0-9._:-]/g, "_").slice(0, 48) || "draft";
      const scope = "prev:" + user.id + ":" + part;
      const { appUser, orgMembership } = resolveAppAuthContext(req, url, scope);
      const query = Object.fromEntries(url.searchParams.entries());
      const payload = body && typeof body === "object" ? body : {};
      const rawBody = ["GET", "HEAD"].includes(String(req.method || "GET").toUpperCase())
        ? Buffer.alloc(0)
        : Buffer.from(JSON.stringify(payload), "utf8");
      const out = await executeRoute({
        appId: a.id,
        scope,
        routeRow,
        method: req.method,
        rawBody,
        parsedBody: payload,
        query,
        headers: req.headers,
        appUser: appUser || { id: user.id, email: user.email || "", name: user.name || "" },
        orgMembership: orgMembership || null,
      });
      sendJson(res, out.status, out.body);
      return null;
    };
    for (const m of ["GET", "POST", "PUT", "PATCH", "DELETE"]) {
      route(m, "/api/gmdb/preview/fn/:name", previewFnHandler);
    }
  }

  return {
    listSecrets,
    setSecret,
    deleteSecret,
    getDecryptedSecretsMap,
    countSecrets,
    listRoutes,
    getRoute,
    upsertRoute,
    deleteRoute,
    listRouteLogs,
    countRoutes,
    executeRoute,
    serveAppFn,
    setQuotaGuard,
  };
}
