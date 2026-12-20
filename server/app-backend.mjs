// Gitmapp yerleşik uygulama arka ucu (v9.50.2):
// Üretilen uygulamalar için hem Stüdyo önizlemesinde hem de yayında çalışan
// gerçek SQLite anahtar-değer (app_data) ve yapılandırılmış koleksiyon CRUD (app_records) katmanı.
// K5 uyumu: yalnızca node: yerleşik modülleri; K6 uyumu: yalnız eklemeli şema (mevcut tablolar silinmez).
import { randomUUID } from "node:crypto";

export const MAX_VALUE_BYTES = 65536;
export const MAX_KV_KEYS = 200;
export const MAX_RECORDS_PER_SCOPE = 2000;
export const MAX_LIST_LIMIT = 500;

export const validCollection = (name) => typeof name === "string" && /^[a-z][a-z0-9_-]{0,47}$/i.test(name);
export const validRecordId = (id) => typeof id === "string" && /^[a-zA-Z0-9._-]{1,64}$/.test(id);
export const validKey = (k) => typeof k === "string" && /^[\w.\-:]{1,64}$/.test(k);
export const validScopePart = (s) => typeof s === "string" && /^[a-zA-Z0-9._:-]{1,64}$/.test(s);

function cleanScopeHeader(raw) {
  const s = String(raw || "").trim();
  if (!s) return "draft";
  const safe = s.replace(/[^a-zA-Z0-9._:-]/g, "_").slice(0, 64);
  return validScopePart(safe) ? safe : "draft";
}

function safeJsonParse(raw, fallback = null) {
  try { return JSON.parse(raw); } catch { return fallback; }
}

function toRecordObj(row) {
  if (!row) return null;
  const parsed = safeJsonParse(row.data, {});
  const base = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : { value: parsed };
  return { ...base, id: row.id, createdAt: row.created, updatedAt: row.updated };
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
async function req(url,opts){
 var r=await fetch(url,opts);
 if(r.status===404)return {__notFound:true,status:404};
 var j=await r.json().catch(function(){return {}});
 if(!r.ok)throw new Error(j.error||"İstek tamamlanamadı ("+r.status+")");
 return j;
}
function enc(v){return encodeURIComponent(String(v||""))}
var api={
 mode:"cloud",
 async get(k){var j=await req(P+"/_data/"+enc(k));return j.__notFound?null:j.value},
 async set(k,v){await req(P+"/_data/"+enc(k),{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({value:v})});return true},
 async remove(k){var j=await req(P+"/_data/"+enc(k),{method:"DELETE"});return !j.__notFound},
 async keys(){var j=await req(P+"/_data/");return j.keys||[]},
 async collections(){var j=await req(P+"/_api");return j.collections||[]},
 collection(name){
  var base=P+"/_api/"+enc(name);
  return {
   async list(opts){
    opts=opts||{};var qs=[];
    if(opts.limit!=null)qs.push("limit="+enc(opts.limit));
    if(opts.offset!=null)qs.push("offset="+enc(opts.offset));
    if(opts.where&&typeof opts.where==="object")qs.push("where="+enc(JSON.stringify(opts.where)));
    var j=await req(base+(qs.length?"?"+qs.join("&"):""));
    return j.items||[];
   },
   async get(id){var j=await req(base+"/"+enc(id));return j.__notFound?null:j.item},
   async create(data){var j=await req(base,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data||{})});return j.item},
   async update(id,patch){var j=await req(base+"/"+enc(id),{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(patch||{})});if(j.__notFound)throw new Error("Kayıt bulunamadı");return j.item},
   async remove(id){var j=await req(base+"/"+enc(id),{method:"DELETE"});return !j.__notFound},
   async clear(){await req(base,{method:"DELETE"});return true}
  };
 }
};
window.GitmappDB=api;
window.GitmappBackend=api;
})();</script>`;
}

export function registerAppBackend({ db, route, need, HttpErr, useAi, clientIp }) {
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
      created TEXT DEFAULT (datetime('now')),
      updated TEXT DEFAULT (datetime('now')),
      PRIMARY KEY(scope, collection, id)
    );
    CREATE INDEX IF NOT EXISTS app_records_scope_col_idx ON app_records(scope, collection, updated);
  `);

  const q = (sql) => db.prepare(sql);
  const fail = (code, msg) => {
    if (HttpErr) throw new HttpErr(code, msg);
    need(false, code, msg);
  };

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

  function listCollections(scope) {
    return q("SELECT collection AS name, COUNT(*) AS count, MAX(updated) AS updated FROM app_records WHERE scope=? GROUP BY collection ORDER BY collection ASC")
      .all(scope);
  }
  function listRecords(scope, col, { limit = 200, offset = 0, where = null } = {}) {
    need(validCollection(col), 400, "Geçersiz koleksiyon adı");
    const lim = Math.max(1, Math.min(MAX_LIST_LIMIT, Number.isFinite(+limit) ? Math.floor(+limit) : 200));
    const off = Math.max(0, Number.isFinite(+offset) ? Math.floor(+offset) : 0);
    const rows = q("SELECT id, data, created, updated FROM app_records WHERE scope=? AND collection=? ORDER BY created DESC, rowid DESC")
      .all(scope, col);
    let items = rows.map(toRecordObj);
    if (where && typeof where === "object" && !Array.isArray(where)) {
      items = items.filter((it) => matchesWhere(it, where));
    }
    return { items: items.slice(off, off + lim), total: items.length };
  }
  function getRecord(scope, col, id) {
    need(validCollection(col), 400, "Geçersiz koleksiyon adı");
    need(validRecordId(id), 400, "Geçersiz kayıt kimliği");
    const row = q("SELECT id, data, created, updated FROM app_records WHERE scope=? AND collection=? AND id=?").get(scope, col, id);
    return row ? toRecordObj(row) : null;
  }
  function sanitizePayload(raw) {
    need(raw && typeof raw === "object" && !Array.isArray(raw), 400, "Kayıt gövdesi JSON nesnesi olmalı");
    const copy = {};
    for (const [k, v] of Object.entries(raw)) {
      if (k === "__proto__" || k === "constructor" || k === "prototype" || k === "createdAt" || k === "updatedAt") continue;
      copy[k] = v;
    }
    return copy;
  }
  function createRecord(scope, col, raw) {
    need(validCollection(col), 400, "Geçersiz koleksiyon adı");
    const copy = sanitizePayload(raw);
    const id = copy.id != null && validRecordId(String(copy.id)) ? String(copy.id) : randomUUID().replace(/-/g, "").slice(0, 20);
    copy.id = id;
    const serialized = JSON.stringify(copy);
    need(Buffer.byteLength(serialized, "utf8") <= MAX_VALUE_BYTES, 413, "Kayıt en fazla 64 KB olabilir");
    const total = q("SELECT COUNT(*) n FROM app_records WHERE scope=?").get(scope).n;
    const exists = q("SELECT 1 FROM app_records WHERE scope=? AND collection=? AND id=?").get(scope, col, id);
    need(exists || total < MAX_RECORDS_PER_SCOPE, 409, "Bu uygulama en fazla 2000 kayıt saklayabilir");
    if (exists) {
      q("UPDATE app_records SET data=?, updated=datetime('now') WHERE scope=? AND collection=? AND id=?").run(serialized, scope, col, id);
    } else {
      q("INSERT INTO app_records(scope,collection,id,data,created,updated) VALUES(?,?,?,?,datetime('now'),datetime('now'))")
        .run(scope, col, id, serialized);
    }
    return getRecord(scope, col, id);
  }
  function updateRecord(scope, col, id, patch) {
    need(validCollection(col), 400, "Geçersiz koleksiyon adı");
    need(validRecordId(id), 400, "Geçersiz kayıt kimliği");
    const row = q("SELECT data FROM app_records WHERE scope=? AND collection=? AND id=?").get(scope, col, id);
    if (!row) return null;
    const current = safeJsonParse(row.data, {}) || {};
    const cleanPatch = sanitizePayload(patch);
    delete cleanPatch.id;
    const merged = { ...(typeof current === "object" && !Array.isArray(current) ? current : {}), ...cleanPatch, id };
    const serialized = JSON.stringify(merged);
    need(Buffer.byteLength(serialized, "utf8") <= MAX_VALUE_BYTES, 413, "Kayıt en fazla 64 KB olabilir");
    q("UPDATE app_records SET data=?, updated=datetime('now') WHERE scope=? AND collection=? AND id=?").run(serialized, scope, col, id);
    return getRecord(scope, col, id);
  }
  function deleteRecord(scope, col, id) {
    need(validCollection(col), 400, "Geçersiz koleksiyon adı");
    need(validRecordId(id), 400, "Geçersiz kayıt kimliği");
    const r = q("DELETE FROM app_records WHERE scope=? AND collection=? AND id=?").run(scope, col, id);
    return { ok: true, deleted: r.changes > 0 };
  }
  function clearCollection(scope, col) {
    need(validCollection(col), 400, "Geçersiz koleksiyon adı");
    const r = q("DELETE FROM app_records WHERE scope=? AND collection=?").run(scope, col);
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

  // Yayındaki uygulamalar için /_api/... HTTP işleyicisi
  async function serveAppApi(req, res, app, subParts, { readBody }) {
    const out = (code, obj) => {
      res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
      res.end(JSON.stringify(obj));
    };
    const scope = "pub:" + app.slug;
    try {
      const urlObj = new URL(req.url || "/", "http://local");
      if (!subParts.length || !subParts[0]) {
        if (req.method !== "GET") return out(405, { error: "Yöntem desteklenmiyor" });
        return out(200, { collections: listCollections(scope) });
      }
      const col = decodeURIComponent(subParts[0]);
      if (subParts.length === 1) {
        if (req.method === "GET") {
          const where = parseWhereParam(urlObj.searchParams.get("where"));
          const resData = listRecords(scope, col, {
            limit: urlObj.searchParams.get("limit"),
            offset: urlObj.searchParams.get("offset"),
            where
          });
          return out(200, resData);
        }
        if (req.method === "POST") {
          if (useAi && clientIp) useAi("db:" + clientIp(req), 3000, false);
          const body = await readBody(req);
          const item = createRecord(scope, col, body);
          return out(201, { item });
        }
        if (req.method === "DELETE") {
          if (useAi && clientIp) useAi("db:" + clientIp(req), 3000, false);
          return out(200, clearCollection(scope, col));
        }
        return out(405, { error: "Yöntem desteklenmiyor" });
      }
      if (subParts.length === 2) {
        const id = decodeURIComponent(subParts[1]);
        if (req.method === "GET") {
          const item = getRecord(scope, col, id);
          return item ? out(200, { item }) : out(404, { error: "Kayıt bulunamadı" });
        }
        if (req.method === "PUT" || req.method === "PATCH") {
          if (useAi && clientIp) useAi("db:" + clientIp(req), 3000, false);
          const body = await readBody(req);
          const item = updateRecord(scope, col, id, body);
          return item ? out(200, { item }) : out(404, { error: "Kayıt bulunamadı" });
        }
        if (req.method === "DELETE") {
          if (useAi && clientIp) useAi("db:" + clientIp(req), 3000, false);
          const r = deleteRecord(scope, col, id);
          return r.deleted ? out(200, r) : out(404, { error: "Kayıt bulunamadı" });
        }
        return out(405, { error: "Yöntem desteklenmiyor" });
      }
      return out(404, { error: "Bulunamadı" });
    } catch (e) {
      const code = (HttpErr && e instanceof HttpErr) ? e.code : (e?.code >= 400 && e?.code < 600 ? e.code : 500);
      const msg = (HttpErr && e instanceof HttpErr) || (e?.code >= 400 && e?.code < 600) ? e.message : "Sunucu hatası";
      return out(code, { error: msg });
    }
  }

  // Yayındaki /_data için DELETE dahil KV işleyicisi
  async function serveAppData(req, res, app, key, { readBody }) {
    const out = (code, obj) => {
      res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
      res.end(JSON.stringify(obj));
    };
    try {
      if (!key) {
        if (req.method !== "GET") return out(405, { error: "Yöntem desteklenmiyor" });
        return out(200, { keys: kvKeys(app.slug) });
      }
      const decodedKey = decodeURIComponent(key);
      if (req.method === "GET") {
        const hit = kvGet(app.slug, decodedKey);
        return hit ? out(200, hit) : out(404, { error: "Yok" });
      }
      if (req.method === "PUT") {
        if (useAi && clientIp) useAi("d:" + clientIp(req), 3000, false);
        const body = await readBody(req);
        return out(200, kvSet(app.slug, decodedKey, body?.value ?? null));
      }
      if (req.method === "DELETE") {
        if (useAi && clientIp) useAi("d:" + clientIp(req), 3000, false);
        const r = kvDelete(app.slug, decodedKey);
        return r.deleted ? out(200, r) : out(404, { error: "Yok" });
      }
      return out(405, { error: "Yöntem desteklenmiyor" });
    } catch (e) {
      const code = (HttpErr && e instanceof HttpErr) ? e.code : (e?.code >= 400 && e?.code < 600 ? e.code : 500);
      const msg = (HttpErr && e instanceof HttpErr) || (e?.code >= 400 && e?.code < 600) ? e.message : "Sunucu hatası";
      return out(code, { error: msg });
    }
  }

  // ---------- Stüdyo Önizleme Canlı Arka Uç Uç Noktaları (hesaba izole) ----------
  const previewScope = (user, req, url) => {
    const raw = req?.headers?.["x-gm-app-scope"] || url?.searchParams?.get("scope") || "draft";
    const part = cleanScopeHeader(raw);
    return `prev:${user.id}:${part}`;
  };

  if (route) {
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
      const r = kvDelete(previewScope(user, req, url), decodeURIComponent(params.key));
      return r;
    });

    route("GET", "/api/gmdb/preview/collections", ({ user, req, url }) => {
      need(user, 401, "Giriş yapın");
      return { collections: listCollections(previewScope(user, req, url)) };
    });
    route("GET", "/api/gmdb/preview/collections/:col", ({ user, req, url, params }) => {
      need(user, 401, "Giriş yapın");
      const col = decodeURIComponent(params.col);
      return listRecords(previewScope(user, req, url), col, {
        limit: url?.searchParams?.get("limit"),
        offset: url?.searchParams?.get("offset"),
        where: parseWhereParam(url?.searchParams?.get("where"))
      });
    });
    route("POST", "/api/gmdb/preview/collections/:col", ({ user, req, url, params, body }) => {
      need(user, 401, "Giriş yapın");
      const col = decodeURIComponent(params.col);
      return { item: createRecord(previewScope(user, req, url), col, body) };
    });
    route("DELETE", "/api/gmdb/preview/collections/:col", ({ user, req, url, params }) => {
      need(user, 401, "Giriş yapın");
      const col = decodeURIComponent(params.col);
      return clearCollection(previewScope(user, req, url), col);
    });
    route("GET", "/api/gmdb/preview/collections/:col/:id", ({ user, req, url, params }) => {
      need(user, 401, "Giriş yapın");
      const col = decodeURIComponent(params.col);
      const id = decodeURIComponent(params.id);
      const item = getRecord(previewScope(user, req, url), col, id);
      if (!item) fail(404, "Kayıt bulunamadı");
      return { item };
    });
    route("PUT", "/api/gmdb/preview/collections/:col/:id", ({ user, req, url, params, body }) => {
      need(user, 401, "Giriş yapın");
      const col = decodeURIComponent(params.col);
      const id = decodeURIComponent(params.id);
      const item = updateRecord(previewScope(user, req, url), col, id, body);
      if (!item) fail(404, "Kayıt bulunamadı");
      return { item };
    });
    route("PATCH", "/api/gmdb/preview/collections/:col/:id", ({ user, req, url, params, body }) => {
      need(user, 401, "Giriş yapın");
      const col = decodeURIComponent(params.col);
      const id = decodeURIComponent(params.id);
      const item = updateRecord(previewScope(user, req, url), col, id, body);
      if (!item) fail(404, "Kayıt bulunamadı");
      return { item };
    });
    route("DELETE", "/api/gmdb/preview/collections/:col/:id", ({ user, req, url, params }) => {
      need(user, 401, "Giriş yapın");
      const col = decodeURIComponent(params.col);
      const id = decodeURIComponent(params.id);
      const r = deleteRecord(previewScope(user, req, url), col, id);
      if (!r.deleted) fail(404, "Kayıt bulunamadı");
      return r;
    });
  }

  return {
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
    serveAppApi,
    serveAppData,
    publishedBackendScript
  };
}
