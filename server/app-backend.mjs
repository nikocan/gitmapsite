// Gitmapp yerleşik uygulama arka ucu (v9.50.6):
// Üretilen uygulamalar için hem Stüdyo önizlemesinde hem de yayında çalışan
// gerçek SQLite anahtar-değer (app_data), yapılandırılmış koleksiyon CRUD (app_records),
// son kullanıcı kimlik doğrulaması (app_users / window.GitmappAuth) ve satır bazlı owner_id izolasyonu.
// K5 uyumu: yalnızca node: yerleşik modülleri; K6 uyumu: yalnız eklemeli şema (mevcut tablolar silinmez).
import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";

export const MAX_VALUE_BYTES = 65536;
export const MAX_KV_KEYS = 200;
export const MAX_RECORDS_PER_SCOPE = 2000;
export const MAX_LIST_LIMIT = 500;
export const MAX_APP_USERS_PER_SCOPE = 5000;
export const MAX_USER_META_BYTES = 4096;
const APP_TOKEN_TTL_SEC = 30 * 86400;

export const validCollection = (name) => typeof name === "string" && /^[a-z][a-z0-9_-]{0,47}$/i.test(name);
export const validRecordId = (id) => typeof id === "string" && /^[a-zA-Z0-9._-]{1,64}$/.test(id);
export const validKey = (k) => typeof k === "string" && /^[\w.\-:]{1,64}$/.test(k);
export const validScopePart = (s) => typeof s === "string" && /^[a-zA-Z0-9._:-]{1,64}$/.test(s);
export const validEmail = (e) => typeof e === "string" && e.length <= 160 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
export const isPrivateCollection = (name) => typeof name === "string" && /^(?:my_|private_)/i.test(name);

function cleanScopeHeader(raw) {
  const s = String(raw || "").trim();
  if (!s) return "draft";
  const safe = s.replace(/[^a-zA-Z0-9._:-]/g, "_").slice(0, 64);
  return validScopePart(safe) ? safe : "draft";
}

function safeJsonParse(raw, fallback = null) {
  try { return JSON.parse(raw); } catch { return fallback; }
}

function bearerToken(req) {
  const h = String(req?.headers?.authorization || "").trim();
  return h.toLowerCase().startsWith("bearer ") ? h.slice(7).trim() : "";
}

function toRecordObj(row) {
  if (!row) return null;
  const parsed = safeJsonParse(row.data, {});
  const base = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : { value: parsed };
  return { ...base, id: row.id, ownerId: row.owner_id || null, createdAt: row.created, updatedAt: row.updated };
}

function pubAppUser(row) {
  if (!row) return null;
  const meta = safeJsonParse(row.meta, {});
  return {
    id: row.id,
    email: row.email,
    name: row.name || "",
    role: row.role || "member",
    meta: meta && typeof meta === "object" && !Array.isArray(meta) ? meta : {},
    createdAt: row.created,
    updatedAt: row.updated,
  };
}

function matchesWhere(rec, where) {
  if (!where || typeof where !== "object" || Array.isArray(where)) return true;
  for (const [k, expected] of Object.entries(where)) {
    if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
    const actual = rec[k];
    if (expected === null) {
      if (actual != null) return false;
    } else if (typeof expected === "boolean" || typeof expected === "number" || typeof expected === "string") {
      if (actual !== expected && String(actual ?? "") !== String(expected)) return false;
    }
  }
  return true;
}

export function publishedBackendScript(prefix = "") {
  const base = String(prefix || "");
  return `<script data-gm-backend>(function(){
var P=${JSON.stringify(base)};
var TK="gm_app_tok:"+P;
var memTok="";
var listeners=[];
function getTok(){try{return localStorage.getItem(TK)||memTok||""}catch(e){return memTok||""}}
function setTok(t){memTok=String(t||"");try{if(memTok)localStorage.setItem(TK,memTok);else localStorage.removeItem(TK)}catch(e){}}
function emit(u){for(var i=0;i<listeners.length;i++){try{listeners[i](u)}catch(e){}}}
function hdrs(extra,hasBody){
 var h={};var t=getTok();
 if(hasBody)h["Content-Type"]="application/json";
 if(t)h["Authorization"]="Bearer "+t;
 if(extra)for(var k in extra){if(Object.prototype.hasOwnProperty.call(extra,k))h[k]=extra[k]}
 return h;
}
async function req(url,opts){
 var r=await fetch(url,opts);
 if(r.status===404)return {__notFound:true,status:404};
 var j=await r.json().catch(function(){return {}});
 if(!r.ok){var err=new Error(j.error||"İstek tamamlanamadı ("+r.status+")");err.status=r.status;throw err;}
 return j;
}
function enc(v){return encodeURIComponent(String(v||""))}
var auth={
 mode:"cloud",
 token:function(){return getTok()||null},
 async register(input){
  input=input||{};
  var j=await req(P+"/_auth/register",{method:"POST",headers:hdrs(null,true),body:JSON.stringify({email:input.email||"",password:input.password||"",name:input.name||"",meta:input.meta||undefined})});
  if(j.token)setTok(j.token);
  emit(j.user||null);
  return j;
 },
 async login(input){
  input=input||{};
  var j=await req(P+"/_auth/login",{method:"POST",headers:hdrs(null,true),body:JSON.stringify({email:input.email||"",password:input.password||""})});
  if(j.token)setTok(j.token);
  emit(j.user||null);
  return j;
 },
 async me(){
  if(!getTok())return null;
  try{var j=await req(P+"/_auth/me",{method:"GET",headers:hdrs(null,false)});return j.__notFound?null:(j.user||null)}
  catch(e){if(e&&e.status===401){setTok("");emit(null);return null}throw e}
 },
 async updateProfile(patch){
  var j=await req(P+"/_auth/me",{method:"PATCH",headers:hdrs(null,true),body:JSON.stringify(patch||{})});
  emit(j.user||null);
  return j.user||null;
 },
 async logout(){
  var t=getTok();
  try{if(t)await req(P+"/_auth/logout",{method:"POST",headers:hdrs(null,false)})}catch(e){}
  setTok("");emit(null);return true;
 },
 onChange:function(fn){
  if(typeof fn!=="function")return function(){};
  listeners.push(fn);
  return function(){listeners=listeners.filter(function(x){return x!==fn})};
 }
};
var api={
 mode:"cloud",
 auth:auth,
 async get(k){var j=await req(P+"/_data/"+enc(k),{headers:hdrs(null,false)});return j.__notFound?null:j.value},
 async set(k,v){await req(P+"/_data/"+enc(k),{method:"PUT",headers:hdrs(null,true),body:JSON.stringify({value:v})});return true},
 async remove(k){var j=await req(P+"/_data/"+enc(k),{method:"DELETE",headers:hdrs(null,false)});return !j.__notFound},
 async keys(){var j=await req(P+"/_data/",{headers:hdrs(null,false)});return j.keys||[]},
 async collections(){var j=await req(P+"/_api",{headers:hdrs(null,false)});return j.collections||[]},
 collection(name){
  var cOpts=arguments[1]||{};
  var mine=!!(cOpts.ownerOnly||cOpts.mine||/^(?:my_|private_)/i.test(String(name||"")));
  var extra=mine?{"X-GM-Mine":"1"}:null;
  var base=P+"/_api/"+enc(name);
  return {
   async list(opts){
    opts=opts||{};var qs=[];
    if(mine)qs.push("mine=1");
    if(opts.limit!=null)qs.push("limit="+enc(opts.limit));
    if(opts.offset!=null)qs.push("offset="+enc(opts.offset));
    if(opts.where&&typeof opts.where==="object")qs.push("where="+enc(JSON.stringify(opts.where)));
    var j=await req(base+(qs.length?"?"+qs.join("&"):""),{headers:hdrs(extra,false)});
    return j.items||[];
   },
   async get(id){var j=await req(base+"/"+enc(id)+(mine?"?mine=1":""),{headers:hdrs(extra,false)});return j.__notFound?null:j.item},
   async create(data){var j=await req(base,{method:"POST",headers:hdrs(extra,true),body:JSON.stringify(data||{})});return j.item},
   async update(id,patch){var j=await req(base+"/"+enc(id),{method:"PATCH",headers:hdrs(extra,true),body:JSON.stringify(patch||{})});if(j.__notFound)throw new Error("Kayıt bulunamadı");return j.item},
   async remove(id){var j=await req(base+"/"+enc(id),{method:"DELETE",headers:hdrs(extra,false)});return !j.__notFound},
   async clear(){await req(base+(mine?"?mine=1":""),{method:"DELETE",headers:hdrs(extra,false)});return true}
  };
 },
 privateCollection(name){return api.collection(name,{ownerOnly:true})}
};
window.GitmappAuth=auth;
window.GitmappDB=api;
window.GitmappBackend=api;
})();</script>`;
}

export function registerAppBackend({ db, route, need, HttpErr, useAi, clientIp, secret }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS app_data(
      slug TEXT NOT NULL,
      k TEXT NOT NULL,
      v TEXT,
      updated TEXT DEFAULT (datetime('now')),
      PRIMARY KEY(slug, k)
    );
    CREATE TABLE IF NOT EXISTS app_records(
      scope TEXT NOT NULL,
      collection TEXT NOT NULL,
      id TEXT NOT NULL,
      data TEXT NOT NULL,
      owner_id TEXT DEFAULT '',
      created TEXT DEFAULT (datetime('now')),
      updated TEXT DEFAULT (datetime('now')),
      PRIMARY KEY(scope, collection, id)
    );
    CREATE TABLE IF NOT EXISTS app_users(
      scope TEXT NOT NULL,
      id TEXT NOT NULL,
      email TEXT NOT NULL,
      name TEXT DEFAULT '',
      pass TEXT NOT NULL,
      role TEXT DEFAULT 'member',
      meta TEXT DEFAULT '{}',
      session_version INTEGER DEFAULT 0,
      created TEXT DEFAULT (datetime('now')),
      updated TEXT DEFAULT (datetime('now')),
      PRIMARY KEY(scope, id),
      UNIQUE(scope, email)
    );
    CREATE INDEX IF NOT EXISTS app_users_scope_email_idx ON app_users(scope, email);
  `);
  // Mevcut veritabanları için eklemeli owner_id sütunu
  try { db.exec("ALTER TABLE app_records ADD COLUMN owner_id TEXT DEFAULT ''"); } catch {}
  db.exec(`
    CREATE INDEX IF NOT EXISTS app_records_scope_col_idx ON app_records(scope, collection, updated);
    CREATE INDEX IF NOT EXISTS app_records_scope_col_owner_idx ON app_records(scope, collection, owner_id, updated);
  `);

  // Platform oturum anahtarından alan-ayrımlı (domain-separated) uygulama kullanıcı jetonu anahtarı
  const appAuthKey = createHmac("sha256", String(secret || randomBytes(32).toString("hex")))
    .update("gitmapp:app-auth:v1")
    .digest();

  const q = (sql) => db.prepare(sql);
  const fail = (code, msg) => {
    if (HttpErr) throw new HttpErr(code, msg);
    need(false, code, msg);
  };

  function hashAppPw(pw) {
    const salt = randomBytes(16).toString("hex");
    return salt + ":" + scryptSync(pw, salt, 64).toString("hex");
  }
  function checkAppPw(pw, stored) {
    if (!stored || typeof stored !== "string" || !stored.includes(":")) return false;
    const [salt, hex] = stored.split(":");
    if (!salt || !hex) return false;
    try {
      const a = scryptSync(pw, salt, 64);
      const b = Buffer.from(hex, "hex");
      return a.length === b.length && timingSafeEqual(a, b);
    } catch { return false; }
  }
  function signAppToken({ scope, uid, v = 0 }) {
    const now = Math.floor(Date.now() / 1000);
    const payload = Buffer.from(JSON.stringify({
      typ: "gm_app_user",
      scope,
      uid,
      v: Number(v) || 0,
      iat: now,
      exp: now + APP_TOKEN_TTL_SEC,
    })).toString("base64url");
    const sig = createHmac("sha256", appAuthKey).update(payload).digest("base64url");
    return payload + "." + sig;
  }
  function verifyAppToken(expectedScope, token) {
    if (!token || typeof token !== "string") return null;
    const dot = token.indexOf(".");
    if (dot <= 0 || token.indexOf(".", dot + 1) !== -1) return null;
    const p = token.slice(0, dot);
    const s = token.slice(dot + 1);
    const exp = createHmac("sha256", appAuthKey).update(p).digest("base64url");
    if (!/^[A-Za-z0-9_-]{43}$/.test(s) || s.length !== exp.length) return null;
    if (!timingSafeEqual(Buffer.from(s), Buffer.from(exp))) return null;
    try {
      const obj = JSON.parse(Buffer.from(p, "base64url").toString("utf8"));
      if (obj?.typ !== "gm_app_user") return null;
      if (obj.scope !== expectedScope || !obj.uid) return null;
      if (!Number.isFinite(obj.exp) || obj.exp <= Math.floor(Date.now() / 1000)) return null;
      return obj;
    } catch { return null; }
  }

  function sanitizeUserMeta(raw) {
    if (raw == null) return "{}";
    need(typeof raw === "object" && !Array.isArray(raw), 400, "Kullanıcı meta verisi JSON nesnesi olmalı");
    const copy = {};
    for (const [k, v] of Object.entries(raw)) {
      if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
      copy[k] = v;
    }
    const s = JSON.stringify(copy);
    need(Buffer.byteLength(s, "utf8") <= MAX_USER_META_BYTES, 413, "Kullanıcı meta verisi en fazla 4 KB olabilir");
    return s;
  }

  // ---------- Son Kullanıcı Kimlik Doğrulama (app_users) ----------
  function registerAppUser(scope, raw = {}) {
    const email = String(raw?.email || "").trim().toLowerCase();
    const password = String(raw?.password || "");
    const name = String(raw?.name || "").trim().slice(0, 80);
    need(validEmail(email), 400, "Geçerli bir e-posta adresi girin");
    need(password.length >= 6 && password.length <= 128, 400, "Şifre 6 ile 128 karakter arasında olmalı");
    const metaStr = sanitizeUserMeta(raw?.meta);
    const total = q("SELECT COUNT(*) n FROM app_users WHERE scope=?").get(scope).n;
    need(total < MAX_APP_USERS_PER_SCOPE, 409, "Bu uygulama en fazla 5000 kullanıcı hesabı destekliyor");
    const exists = q("SELECT 1 FROM app_users WHERE scope=? AND email=?").get(scope, email);
    need(!exists, 409, "Bu e-posta zaten kayıtlı");
    const id = "u_" + randomUUID().replace(/-/g, "").slice(0, 20);
    q("INSERT INTO app_users(scope,id,email,name,pass,role,meta,session_version,created,updated) VALUES(?,?,?,?,?,'member',?,0,datetime('now'),datetime('now'))")
      .run(scope, id, email, name, hashAppPw(password), metaStr);
    const row = q("SELECT * FROM app_users WHERE scope=? AND id=?").get(scope, id);
    return { token: signAppToken({ scope, uid: id, v: 0 }), user: pubAppUser(row) };
  }

  function loginAppUser(scope, raw = {}) {
    const email = String(raw?.email || "").trim().toLowerCase();
    const password = String(raw?.password || "");
    need(validEmail(email) && password.length > 0 && password.length <= 128, 401, "E-posta veya şifre hatalı");
    const row = q("SELECT * FROM app_users WHERE scope=? AND email=?").get(scope, email);
    need(row && checkAppPw(password, row.pass), 401, "E-posta veya şifre hatalı");
    return { token: signAppToken({ scope, uid: row.id, v: row.session_version }), user: pubAppUser(row) };
  }

  function getAppUserByToken(scope, token) {
    const payload = verifyAppToken(scope, token);
    if (!payload) return null;
    const row = q("SELECT * FROM app_users WHERE scope=? AND id=?").get(scope, payload.uid);
    if (!row || Number(row.session_version) !== Number(payload.v)) return null;
    return pubAppUser(row);
  }

  function updateAppUserProfile(scope, userId, raw = {}) {
    const row = q("SELECT * FROM app_users WHERE scope=? AND id=?").get(scope, userId);
    need(row, 404, "Kullanıcı bulunamadı");
    const nextName = raw && Object.prototype.hasOwnProperty.call(raw, "name")
      ? String(raw.name || "").trim().slice(0, 80)
      : (row.name || "");
    const nextMeta = raw && Object.prototype.hasOwnProperty.call(raw, "meta")
      ? sanitizeUserMeta(raw.meta)
      : (row.meta || "{}");
    q("UPDATE app_users SET name=?, meta=?, updated=datetime('now') WHERE scope=? AND id=?")
      .run(nextName, nextMeta, scope, userId);
    return pubAppUser(q("SELECT * FROM app_users WHERE scope=? AND id=?").get(scope, userId));
  }

  function logoutAllAppUserSessions(scope, userId) {
    const r = q("UPDATE app_users SET session_version=session_version+1, updated=datetime('now') WHERE scope=? AND id=?")
      .run(scope, userId);
    return { ok: true, revoked: r.changes > 0 };
  }

  function countAppUsers(scope) {
    try { return q("SELECT COUNT(*) n FROM app_users WHERE scope=?").get(scope)?.n || 0; } catch { return 0; }
  }

  // ---------- KV Deposu (app_data) ----------
  function kvKeys(kvScope) {
    return q("SELECT k, updated FROM app_data WHERE slug=? ORDER BY updated DESC LIMIT ?").all(kvScope, MAX_KV_KEYS);
  }
  function kvGet(kvScope, key) {
    need(validKey(key), 400, "Geçersiz anahtar");
    const r = q("SELECT v, updated FROM app_data WHERE slug=? AND k=?").get(kvScope, key);
    if (!r) return null;
    return { value: safeJsonParse(r.v, null), updated: r.updated };
  }
  function kvSet(kvScope, key, value) {
    need(validKey(key), 400, "Geçersiz anahtar");
    const v = JSON.stringify(value ?? null);
    need(Buffer.byteLength(v, "utf8") <= MAX_VALUE_BYTES, 413, "Değer en fazla 64 KB olabilir");
    const count = q("SELECT COUNT(*) n FROM app_data WHERE slug=?").get(kvScope).n;
    const exists = q("SELECT 1 FROM app_data WHERE slug=? AND k=?").get(kvScope, key);
    need(exists || count < MAX_KV_KEYS, 409, "Bu uygulama en fazla 200 anahtar saklayabilir");
    q("INSERT INTO app_data(slug,k,v,updated) VALUES(?,?,?,datetime('now')) ON CONFLICT(slug,k) DO UPDATE SET v=excluded.v, updated=excluded.updated")
      .run(kvScope, key, v);
    return { ok: true };
  }
  function kvDelete(kvScope, key) {
    need(validKey(key), 400, "Geçersiz anahtar");
    const r = q("DELETE FROM app_data WHERE slug=? AND k=?").run(kvScope, key);
    return { ok: true, deleted: r.changes > 0 };
  }

  // ---------- Yapılandırılmış Koleksiyon CRUD + Satır Bazlı İzolasyon (app_records) ----------
  function listCollections(scope) {
    return q("SELECT collection AS name, COUNT(*) AS count, MAX(updated) AS updated FROM app_records WHERE scope=? GROUP BY collection ORDER BY collection ASC")
      .all(scope);
  }
  function listRecords(scope, col, { limit = 200, offset = 0, where = null, ownerId = "", requireOwner = false } = {}) {
    need(validCollection(col), 400, "Geçersiz koleksiyon adı");
    const ownerOnly = Boolean(requireOwner || isPrivateCollection(col));
    if (ownerOnly) need(ownerId, 401, "Bu veriye erişmek için uygulama hesabıyla giriş yapın");
    const lim = Math.max(1, Math.min(MAX_LIST_LIMIT, Number.isFinite(+limit) ? Math.floor(+limit) : 200));
    const off = Math.max(0, Number.isFinite(+offset) ? Math.floor(+offset) : 0);
    const rows = ownerOnly
      ? q("SELECT id, data, owner_id, created, updated FROM app_records WHERE scope=? AND collection=? AND owner_id=? ORDER BY created DESC, rowid DESC").all(scope, col, ownerId)
      : q("SELECT id, data, owner_id, created, updated FROM app_records WHERE scope=? AND collection=? ORDER BY created DESC, rowid DESC").all(scope, col);
    let items = rows.map(toRecordObj);
    if (where && typeof where === "object" && !Array.isArray(where)) {
      items = items.filter((it) => matchesWhere(it, where));
    }
    return { items: items.slice(off, off + lim), total: items.length };
  }
  function getRecord(scope, col, id, { ownerId = "", requireOwner = false } = {}) {
    need(validCollection(col), 400, "Geçersiz koleksiyon adı");
    need(validRecordId(id), 400, "Geçersiz kayıt kimliği");
    const ownerOnly = Boolean(requireOwner || isPrivateCollection(col));
    if (ownerOnly) need(ownerId, 401, "Bu veriye erişmek için uygulama hesabıyla giriş yapın");
    const row = q("SELECT id, data, owner_id, created, updated FROM app_records WHERE scope=? AND collection=? AND id=?").get(scope, col, id);
    if (!row) return null;
    if (ownerOnly && row.owner_id !== ownerId) return null;
    return toRecordObj(row);
  }
  function sanitizePayload(raw) {
    need(raw && typeof raw === "object" && !Array.isArray(raw), 400, "Kayıt gövdesi JSON nesnesi olmalı");
    const copy = {};
    for (const [k, v] of Object.entries(raw)) {
      if (k === "__proto__" || k === "constructor" || k === "prototype" || k === "createdAt" || k === "updatedAt" || k === "ownerId" || k === "owner_id") continue;
      copy[k] = v;
    }
    return copy;
  }
  function createRecord(scope, col, raw, { ownerId = "", requireOwner = false } = {}) {
    need(validCollection(col), 400, "Geçersiz koleksiyon adı");
    const ownerOnly = Boolean(requireOwner || isPrivateCollection(col));
    if (ownerOnly) need(ownerId, 401, "Bu veriye kayıt eklemek için uygulama hesabıyla giriş yapın");
    const copy = sanitizePayload(raw);
    const id = copy.id != null && validRecordId(String(copy.id)) ? String(copy.id) : randomUUID().replace(/-/g, "").slice(0, 20);
    copy.id = id;
    const serialized = JSON.stringify(copy);
    need(Buffer.byteLength(serialized, "utf8") <= MAX_VALUE_BYTES, 413, "Kayıt en fazla 64 KB olabilir");
    const total = q("SELECT COUNT(*) n FROM app_records WHERE scope=?").get(scope).n;
    const exists = q("SELECT owner_id FROM app_records WHERE scope=? AND collection=? AND id=?").get(scope, col, id);
    if (exists && exists.owner_id && exists.owner_id !== (ownerId || "")) {
      fail(403, "Yalnızca kendi kaydınızı değiştirebilirsiniz");
    }
    need(exists || total < MAX_RECORDS_PER_SCOPE, 409, "Bu uygulama en fazla 2000 kayıt saklayabilir");
    const finalOwner = exists ? (exists.owner_id || ownerId || "") : (ownerId || "");
    if (exists) {
      q("UPDATE app_records SET data=?, owner_id=?, updated=datetime('now') WHERE scope=? AND collection=? AND id=?").run(serialized, finalOwner, scope, col, id);
    } else {
      q("INSERT INTO app_records(scope,collection,id,data,owner_id,created,updated) VALUES(?,?,?,?,?,datetime('now'),datetime('now'))")
        .run(scope, col, id, serialized, finalOwner);
    }
    return getRecord(scope, col, id, { ownerId: finalOwner, requireOwner: ownerOnly });
  }
  function updateRecord(scope, col, id, patch, { ownerId = "", requireOwner = false } = {}) {
    need(validCollection(col), 400, "Geçersiz koleksiyon adı");
    need(validRecordId(id), 400, "Geçersiz kayıt kimliği");
    const ownerOnly = Boolean(requireOwner || isPrivateCollection(col));
    if (ownerOnly) need(ownerId, 401, "Bu veriyi güncellemek için uygulama hesabıyla giriş yapın");
    const row = q("SELECT data, owner_id FROM app_records WHERE scope=? AND collection=? AND id=?").get(scope, col, id);
    if (!row) return null;
    if (row.owner_id && row.owner_id !== (ownerId || "")) {
      fail(403, "Yalnızca kendi kaydınızı değiştirebilirsiniz");
    }
    const current = safeJsonParse(row.data, {}) || {};
    const cleanPatch = sanitizePayload(patch);
    delete cleanPatch.id;
    const merged = { ...(typeof current === "object" && !Array.isArray(current) ? current : {}), ...cleanPatch, id };
    const serialized = JSON.stringify(merged);
    need(Buffer.byteLength(serialized, "utf8") <= MAX_VALUE_BYTES, 413, "Kayıt en fazla 64 KB olabilir");
    q("UPDATE app_records SET data=?, updated=datetime('now') WHERE scope=? AND collection=? AND id=?").run(serialized, scope, col, id);
    return getRecord(scope, col, id, { ownerId: ownerId || row.owner_id || "", requireOwner: ownerOnly });
  }
  function deleteRecord(scope, col, id, { ownerId = "", requireOwner = false } = {}) {
    need(validCollection(col), 400, "Geçersiz koleksiyon adı");
    need(validRecordId(id), 400, "Geçersiz kayıt kimliği");
    const ownerOnly = Boolean(requireOwner || isPrivateCollection(col));
    if (ownerOnly) need(ownerId, 401, "Bu veriyi silmek için uygulama hesabıyla giriş yapın");
    const row = q("SELECT owner_id FROM app_records WHERE scope=? AND collection=? AND id=?").get(scope, col, id);
    if (!row) return { ok: true, deleted: false };
    if (row.owner_id && row.owner_id !== (ownerId || "")) {
      fail(403, "Yalnızca kendi kaydınızı silebilirsiniz");
    }
    const r = q("DELETE FROM app_records WHERE scope=? AND collection=? AND id=?").run(scope, col, id);
    return { ok: true, deleted: r.changes > 0 };
  }
  function clearCollection(scope, col, { ownerId = "", requireOwner = false } = {}) {
    need(validCollection(col), 400, "Geçersiz koleksiyon adı");
    const ownerOnly = Boolean(requireOwner || isPrivateCollection(col));
    if (ownerOnly) {
      need(ownerId, 401, "Bu veriyi temizlemek için uygulama hesabıyla giriş yapın");
      const r = q("DELETE FROM app_records WHERE scope=? AND collection=? AND owner_id=?").run(scope, col, ownerId);
      return { ok: true, deletedCount: r.changes };
    }
    if (ownerId) {
      const r = q("DELETE FROM app_records WHERE scope=? AND collection=? AND (owner_id='' OR owner_id=?)").run(scope, col, ownerId);
      return { ok: true, deletedCount: r.changes };
    }
    const r = q("DELETE FROM app_records WHERE scope=? AND collection=? AND owner_id=''").run(scope, col);
    return { ok: true, deletedCount: r.changes };
  }

  function countRecords(scope) {
    try { return q("SELECT COUNT(*) n FROM app_records WHERE scope=?").get(scope)?.n || 0; } catch { return 0; }
  }

  function parseWhereParam(raw) {
    if (!raw) return null;
    const parsed = safeJsonParse(raw, null);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  }

  function writeJson(res, code, obj) {
    res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
    res.end(JSON.stringify(obj));
  }

  function errCodeMsg(e) {
    const code = (HttpErr && e instanceof HttpErr) ? e.code : (e?.code >= 400 && e?.code < 600 ? e.code : 500);
    const msg = (HttpErr && e instanceof HttpErr) || (e?.code >= 400 && e?.code < 600) ? e.message : "Sunucu hatası";
    return { code, msg };
  }

  // Yayındaki uygulamalar için /_auth/... HTTP işleyicisi
  async function serveAppAuth(req, res, app, subParts, { readBody }) {
    const scope = "pub:" + app.slug;
    try {
      const action = String(subParts[0] || "").toLowerCase();
      if (subParts.length !== 1) return writeJson(res, 404, { error: "Bulunamadı" });
      if (action === "register") {
        if (req.method !== "POST") return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
        if (useAi && clientIp) useAi("auth:" + clientIp(req), 200, false);
        const body = await readBody(req);
        return writeJson(res, 201, registerAppUser(scope, body));
      }
      if (action === "login") {
        if (req.method !== "POST") return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
        if (useAi && clientIp) useAi("auth:" + clientIp(req), 200, false);
        const body = await readBody(req);
        return writeJson(res, 200, loginAppUser(scope, body));
      }
      if (action === "me") {
        const appUser = getAppUserByToken(scope, bearerToken(req));
        need(appUser, 401, "Geçersiz veya süresi dolmuş oturum");
        if (req.method === "GET") return writeJson(res, 200, { user: appUser });
        if (req.method === "PATCH" || req.method === "PUT") {
          const body = await readBody(req);
          return writeJson(res, 200, { user: updateAppUserProfile(scope, appUser.id, body) });
        }
        return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
      }
      if (action === "logout") {
        if (req.method !== "POST") return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
        const appUser = getAppUserByToken(scope, bearerToken(req));
        if (appUser) logoutAllAppUserSessions(scope, appUser.id);
        return writeJson(res, 200, { ok: true });
      }
      return writeJson(res, 404, { error: "Bulunamadı" });
    } catch (e) {
      const { code, msg } = errCodeMsg(e);
      return writeJson(res, code, { error: msg });
    }
  }

  // Yayındaki uygulamalar için /_api/... HTTP işleyicisi
  async function serveAppApi(req, res, app, subParts, { readBody }) {
    const scope = "pub:" + app.slug;
    try {
      const urlObj = new URL(req.url || "/", "http://local");
      const appUser = getAppUserByToken(scope, bearerToken(req));
      if (!subParts.length || !subParts[0]) {
        if (req.method !== "GET") return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
        return writeJson(res, 200, { collections: listCollections(scope) });
      }
      const col = decodeURIComponent(subParts[0]);
      const requireOwner = urlObj.searchParams.get("mine") === "1" || req.headers["x-gm-mine"] === "1" || isPrivateCollection(col);
      const access = { ownerId: appUser?.id || "", requireOwner };
      if (subParts.length === 1) {
        if (req.method === "GET") {
          const where = parseWhereParam(urlObj.searchParams.get("where"));
          const resData = listRecords(scope, col, {
            limit: urlObj.searchParams.get("limit"),
            offset: urlObj.searchParams.get("offset"),
            where,
            ...access,
          });
          return writeJson(res, 200, resData);
        }
        if (req.method === "POST") {
          if (useAi && clientIp) useAi("db:" + clientIp(req), 3000, false);
          const body = await readBody(req);
          const item = createRecord(scope, col, body, access);
          return writeJson(res, 201, { item });
        }
        if (req.method === "DELETE") {
          if (useAi && clientIp) useAi("db:" + clientIp(req), 3000, false);
          return writeJson(res, 200, clearCollection(scope, col, access));
        }
        return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
      }
      if (subParts.length === 2) {
        const id = decodeURIComponent(subParts[1]);
        if (req.method === "GET") {
          const item = getRecord(scope, col, id, access);
          return item ? writeJson(res, 200, { item }) : writeJson(res, 404, { error: "Kayıt bulunamadı" });
        }
        if (req.method === "PUT" || req.method === "PATCH") {
          if (useAi && clientIp) useAi("db:" + clientIp(req), 3000, false);
          const body = await readBody(req);
          const item = updateRecord(scope, col, id, body, access);
          return item ? writeJson(res, 200, { item }) : writeJson(res, 404, { error: "Kayıt bulunamadı" });
        }
        if (req.method === "DELETE") {
          if (useAi && clientIp) useAi("db:" + clientIp(req), 3000, false);
          const r = deleteRecord(scope, col, id, access);
          return r.deleted ? writeJson(res, 200, r) : writeJson(res, 404, { error: "Kayıt bulunamadı" });
        }
        return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
      }
      return writeJson(res, 404, { error: "Bulunamadı" });
    } catch (e) {
      const { code, msg } = errCodeMsg(e);
      return writeJson(res, code, { error: msg });
    }
  }

  // Yayındaki /_data için DELETE dahil KV işleyicisi
  async function serveAppData(req, res, app, key, { readBody }) {
    try {
      if (!key) {
        if (req.method !== "GET") return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
        return writeJson(res, 200, { keys: kvKeys(app.slug) });
      }
      const decodedKey = decodeURIComponent(key);
      if (req.method === "GET") {
        const hit = kvGet(app.slug, decodedKey);
        return hit ? writeJson(res, 200, hit) : writeJson(res, 404, { error: "Yok" });
      }
      if (req.method === "PUT") {
        if (useAi && clientIp) useAi("d:" + clientIp(req), 3000, false);
        const body = await readBody(req);
        return writeJson(res, 200, kvSet(app.slug, decodedKey, body?.value ?? null));
      }
      if (req.method === "DELETE") {
        if (useAi && clientIp) useAi("d:" + clientIp(req), 3000, false);
        const r = kvDelete(app.slug, decodedKey);
        return r.deleted ? writeJson(res, 200, r) : writeJson(res, 404, { error: "Yok" });
      }
      return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
    } catch (e) {
      const { code, msg } = errCodeMsg(e);
      return writeJson(res, code, { error: msg });
    }
  }

  // ---------- Stüdyo Önizleme Canlı Arka Uç + Son Kullanıcı Auth Uç Noktaları ----------
  const previewScope = (user, req, url) => {
    const raw = req?.headers?.["x-gm-app-scope"] || url?.searchParams?.get("scope") || "draft";
    const part = cleanScopeHeader(raw);
    return `prev:${user.id}:${part}`;
  };
  const previewAppUser = (scope, req) => {
    const tok = String(req?.headers?.["x-gm-app-token"] || "").trim();
    return tok ? getAppUserByToken(scope, tok) : null;
  };
  const previewAccess = (scope, col, req, url) => {
    const appUser = previewAppUser(scope, req);
    const requireOwner = url?.searchParams?.get("mine") === "1" || req?.headers?.["x-gm-mine"] === "1" || isPrivateCollection(col);
    return { ownerId: appUser?.id || "", requireOwner };
  };

  if (route) {
    // Önizleme son kullanıcı auth
    route("POST", "/api/gmdb/preview/auth/register", ({ user, req, url, body }) => {
      need(user, 401, "Giriş yapın");
      return registerAppUser(previewScope(user, req, url), body);
    });
    route("POST", "/api/gmdb/preview/auth/login", ({ user, req, url, body }) => {
      need(user, 401, "Giriş yapın");
      return loginAppUser(previewScope(user, req, url), body);
    });
    route("GET", "/api/gmdb/preview/auth/me", ({ user, req, url }) => {
      need(user, 401, "Giriş yapın");
      const appUser = previewAppUser(previewScope(user, req, url), req);
      need(appUser, 401, "Geçersiz veya süresi dolmuş oturum");
      return { user: appUser };
    });
    route("PATCH", "/api/gmdb/preview/auth/me", ({ user, req, url, body }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const appUser = previewAppUser(scope, req);
      need(appUser, 401, "Geçersiz veya süresi dolmuş oturum");
      return { user: updateAppUserProfile(scope, appUser.id, body) };
    });
    route("POST", "/api/gmdb/preview/auth/logout", ({ user, req, url }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const appUser = previewAppUser(scope, req);
      if (appUser) logoutAllAppUserSessions(scope, appUser.id);
      return { ok: true };
    });

    // Önizleme KV
    route("GET", "/api/gmdb/preview/data", ({ user, req, url }) => {
      need(user, 401, "Giriş yapın");
      return { keys: kvKeys(previewScope(user, req, url)) };
    });
    route("GET", "/api/gmdb/preview/data/:key", ({ user, req, url, params }) => {
      need(user, 401, "Giriş yapın");
      const hit = kvGet(previewScope(user, req, url), decodeURIComponent(params.key));
      if (!hit) fail(404, "Yok");
      return hit;
    });
    route("PUT", "/api/gmdb/preview/data/:key", ({ user, req, url, params, body }) => {
      need(user, 401, "Giriş yapın");
      return kvSet(previewScope(user, req, url), decodeURIComponent(params.key), body?.value ?? null);
    });
    route("DELETE", "/api/gmdb/preview/data/:key", ({ user, req, url, params }) => {
      need(user, 401, "Giriş yapın");
      return kvDelete(previewScope(user, req, url), decodeURIComponent(params.key));
    });

    // Önizleme Koleksiyon CRUD + Satır İzolasyonu
    route("GET", "/api/gmdb/preview/collections", ({ user, req, url }) => {
      need(user, 401, "Giriş yapın");
      return { collections: listCollections(previewScope(user, req, url)) };
    });
    route("GET", "/api/gmdb/preview/collections/:col", ({ user, req, url, params }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const col = decodeURIComponent(params.col);
      return listRecords(scope, col, {
        limit: url?.searchParams?.get("limit"),
        offset: url?.searchParams?.get("offset"),
        where: parseWhereParam(url?.searchParams?.get("where")),
        ...previewAccess(scope, col, req, url),
      });
    });
    route("POST", "/api/gmdb/preview/collections/:col", ({ user, req, url, params, body }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const col = decodeURIComponent(params.col);
      return { item: createRecord(scope, col, body, previewAccess(scope, col, req, url)) };
    });
    route("DELETE", "/api/gmdb/preview/collections/:col", ({ user, req, url, params }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const col = decodeURIComponent(params.col);
      return clearCollection(scope, col, previewAccess(scope, col, req, url));
    });
    route("GET", "/api/gmdb/preview/collections/:col/:id", ({ user, req, url, params }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const col = decodeURIComponent(params.col);
      const id = decodeURIComponent(params.id);
      const item = getRecord(scope, col, id, previewAccess(scope, col, req, url));
      if (!item) fail(404, "Kayıt bulunamadı");
      return { item };
    });
    route("PUT", "/api/gmdb/preview/collections/:col/:id", ({ user, req, url, params, body }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const col = decodeURIComponent(params.col);
      const id = decodeURIComponent(params.id);
      const item = updateRecord(scope, col, id, body, previewAccess(scope, col, req, url));
      if (!item) fail(404, "Kayıt bulunamadı");
      return { item };
    });
    route("PATCH", "/api/gmdb/preview/collections/:col/:id", ({ user, req, url, params, body }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const col = decodeURIComponent(params.col);
      const id = decodeURIComponent(params.id);
      const item = updateRecord(scope, col, id, body, previewAccess(scope, col, req, url));
      if (!item) fail(404, "Kayıt bulunamadı");
      return { item };
    });
    route("DELETE", "/api/gmdb/preview/collections/:col/:id", ({ user, req, url, params }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const col = decodeURIComponent(params.col);
      const id = decodeURIComponent(params.id);
      const r = deleteRecord(scope, col, id, previewAccess(scope, col, req, url));
      if (!r.deleted) fail(404, "Kayıt bulunamadı");
      return r;
    });
  }

  return {
    registerAppUser,
    loginAppUser,
    getAppUserByToken,
    updateAppUserProfile,
    logoutAllAppUserSessions,
    countAppUsers,
    kvKeys,
    kvGet,
    kvSet,
    kvDelete,
    listCollections,
    listRecords,
    getRecord,
    createRecord,
    updateRecord,
    deleteRecord,
    clearCollection,
    countRecords,
    serveAppAuth,
    serveAppApi,
    serveAppData,
    publishedBackendScript,
  };
}
