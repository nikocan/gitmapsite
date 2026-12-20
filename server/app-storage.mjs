// Gitmapp SaaS Faz 4 (v9.52.13): Dosya Yükleme & Güvenli Depolama (window.GitmappStorage)
// K5 uyumu: yalnızca node:* yerleşik modülleri kullanılır; sıfır harici npm bağımlılığı.
// K6 uyumu: yalnızca ekleyici SQLite tabloları (CREATE TABLE IF NOT EXISTS).
// Güvenlik: image/svg+xml ve text/html yasaktır; magic-byte doğrulaması, üretilen dosya adı (<id>.bin),
// X-Content-Type-Options: nosniff, sandbox CSP ve HMAC-SHA256 imzalı indirme belirteçleri zorunludur.
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_APP_STORAGE_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_FILES_PER_APP = 200;
export const MAX_JSON_UPLOAD_BYTES = 8 * 1024 * 1024; // 5 MB base64 + zarf
export const VALID_FILE_VISIBILITIES = Object.freeze(["public", "private", "org"]);
export const ALLOWED_STORAGE_MIMES = Object.freeze([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
  "text/plain",
  "text/csv",
  "application/json",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/zip",
]);
export const INLINE_SAFE_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
]);

const ALLOWED_MIME_SET = new Set(ALLOWED_STORAGE_MIMES);
const SIGNED_URL_TTL_MS = 15 * 60 * 1000;
const FILE_ID_RE = /^fil_[a-f0-9]{12,24}$/;

function storageError(status, message, code = "") {
  const err = new Error(message);
  err.status = status;
  if (code) err.code = code;
  return err;
}

function errStatus(e, fb = 500) {
  if (e?.status >= 400 && e?.status < 600) return e.status;
  if (e?.code >= 400 && e?.code < 600) return e.code;
  return fb;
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

function sendJson(res, status, obj) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  });
  res.end(JSON.stringify(obj));
}

function readRawBody(req, maxBytes = MAX_JSON_UPLOAD_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(storageError(413, "Yükleme boyutu sınırı aşıldı."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function b64url(input) {
  return Buffer.from(input).toString("base64url");
}

export function sanitizeFilename(name) {
  let s = String(name || "").replace(/\\/g, "/");
  s = s.slice(s.lastIndexOf("/") + 1);
  // Kontrol karakterlerini ve güvensiz ayraçları temizle
  s = s.replace(/[\x00-\x1f\x7f<>:"|?*]/g, "_").replace(/\s+/g, " ").trim();
  s = s.replace(/^\.+/, "").trim();
  if (!s) return "dosya.bin";
  if (s.length > 120) {
    const extIdx = s.lastIndexOf(".");
    if (extIdx > 0 && s.length - extIdx <= 12) {
      const ext = s.slice(extIdx);
      s = s.slice(0, 120 - ext.length) + ext;
    } else {
      s = s.slice(0, 120);
    }
  }
  return s || "dosya.bin";
}

function normMime(raw) {
  return String(raw || "").split(";")[0].trim().toLowerCase();
}

export function verifyMagicBytes(mimeType, buf) {
  const mime = normMime(mimeType);
  if (!ALLOWED_MIME_SET.has(mime)) return false;
  if (!Buffer.isBuffer(buf) || buf.length === 0) return false;

  if (mime === "image/png") {
    return buf.length >= 8
      && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47
      && buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a;
  }
  if (mime === "image/jpeg") {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === "image/gif") {
    if (buf.length < 6) return false;
    const head = buf.subarray(0, 6).toString("ascii");
    return head === "GIF87a" || head === "GIF89a";
  }
  if (mime === "image/webp") {
    return buf.length >= 12
      && buf.subarray(0, 4).toString("ascii") === "RIFF"
      && buf.subarray(8, 12).toString("ascii") === "WEBP";
  }
  if (mime === "application/pdf") {
    return buf.length >= 5 && buf.subarray(0, 5).toString("ascii") === "%PDF-";
  }
  if (
    mime === "application/zip"
    || mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    || mime === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  ) {
    return buf.length >= 4
      && buf[0] === 0x50 && buf[1] === 0x4b
      && ((buf[2] === 0x03 && buf[3] === 0x04) || (buf[2] === 0x05 && buf[3] === 0x06));
  }
  if (mime === "text/plain" || mime === "text/csv" || mime === "application/json") {
    if (buf.includes(0x00)) return false;
    const text = buf.toString("utf8");
    if (mime === "application/json") {
      try {
        JSON.parse(text);
        return true;
      } catch {
        return false;
      }
    }
    const sample = text.slice(0, 2048).toLowerCase();
    if (sample.includes("<script") || sample.includes("<!doctype html") || /<html[\s>]/i.test(sample)) {
      return false;
    }
    return true;
  }
  return false;
}

export function createDownloadToken({ fileId, scope, exp }, secret) {
  const key = String(secret || "");
  if (!key) throw storageError(500, "Depolama imzalama anahtarı yapılandırılmadı.");
  const payload = b64url(JSON.stringify({
    f: String(fileId || ""),
    s: String(scope || ""),
    e: Number(exp) || (Date.now() + SIGNED_URL_TTL_MS),
  }));
  const sig = createHmac("sha256", key).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyDownloadToken(token, { fileId, scope }, secret, nowMs = Date.now()) {
  const key = String(secret || "");
  if (!key || !token || typeof token !== "string") return false;
  const dot = token.indexOf(".");
  if (dot <= 0) return false;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!payload || !sig || sig.includes(".")) return false;
  const expected = createHmac("sha256", key).update(payload).digest("base64url");
  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!data || typeof data !== "object") return false;
    if (data.f !== String(fileId || "")) return false;
    if (data.s !== String(scope || "")) return false;
    if (!Number.isFinite(data.e) || data.e <= nowMs) return false;
    return true;
  } catch {
    return false;
  }
}

export function registerAppStorage({ db, route, need, HttpErr, ownApp, appBackend, secret, storageDir }) {
  const fail = (status, msg) => {
    if (HttpErr) throw new HttpErr(status, msg);
    if (need) { need(false, status, msg); }
    throw storageError(status, msg);
  };
  const q = (sql) => db.prepare(sql);
  const baseDir = path.resolve(storageDir || "./app-uploads");
  const signingKey = createHmac("sha256", String(secret || randomBytes(32).toString("hex")))
    .update("gitmapp:app-storage:v1")
    .digest("hex");

  db.exec(`
    CREATE TABLE IF NOT EXISTS app_files (
      id TEXT PRIMARY KEY,
      app_id TEXT NOT NULL,
      scope TEXT NOT NULL,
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
    CREATE INDEX IF NOT EXISTS app_files_scope_owner_idx ON app_files(scope, org_id, owner_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS app_files_app_idx ON app_files(app_id, created_at DESC);
  `);

  function safeDiskPath(storageRel) {
    const abs = path.resolve(baseDir, String(storageRel || ""));
    if (!abs.startsWith(baseDir + path.sep)) {
      throw storageError(400, "Geçersiz dosya yolu.");
    }
    return abs;
  }

  function pubFile(row, { urlPrefix = "/_files", includeSigned = false } = {}) {
    if (!row) return null;
    const baseUrl = `${urlPrefix}/${encodeURIComponent(row.id)}`;
    const out = {
      id: row.id,
      appId: row.app_id,
      filename: row.filename,
      mimeType: row.mime_type,
      sizeBytes: row.size_bytes,
      sha256: row.sha256,
      visibility: row.visibility,
      ownerId: row.owner_id || null,
      orgId: row.org_id || null,
      createdAt: row.created_at,
      url: baseUrl,
    };
    if (includeSigned) {
      const expiresAt = Date.now() + SIGNED_URL_TTL_MS;
      const token = createDownloadToken({ fileId: row.id, scope: row.scope, exp: expiresAt }, signingKey);
      out.signedUrl = `${baseUrl}?sig=${encodeURIComponent(token)}`;
      out.signedExpiresAt = expiresAt;
    }
    return out;
  }

  function countFiles(appId) {
    return q("SELECT COUNT(*) AS c FROM app_files WHERE app_id=?").get(appId)?.c || 0;
  }

  function sumBytes(appId) {
    return q("SELECT COALESCE(SUM(size_bytes), 0) AS b FROM app_files WHERE app_id=?").get(appId)?.b || 0;
  }

  function getFile(scope, fileId) {
    const id = String(fileId || "").trim();
    if (!FILE_ID_RE.test(id)) return null;
    return q("SELECT * FROM app_files WHERE scope=? AND id=?").get(scope, id) || null;
  }

  function getFileByApp(appId, fileId) {
    const id = String(fileId || "").trim();
    if (!FILE_ID_RE.test(id)) return null;
    return q("SELECT * FROM app_files WHERE app_id=? AND id=?").get(appId, id) || null;
  }

  function uploadFile({ appId, scope, ownerId = "", orgId = "", filename, mimeType, buffer, visibility = "private" }) {
    const mime = normMime(mimeType);
    if (!ALLOWED_MIME_SET.has(mime)) {
      throw storageError(400, "Desteklenmeyen dosya türü. SVG ve HTML dosyaları güvenlik nedeniyle kabul edilmez.");
    }
    const vis = String(visibility || "private").trim().toLowerCase();
    if (!VALID_FILE_VISIBILITIES.includes(vis)) {
      throw storageError(400, "Geçersiz görünürlük (public, private, org).");
    }
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
      throw storageError(400, "Dosya içeriği boş olamaz.");
    }
    if (buffer.length > MAX_FILE_BYTES) {
      throw storageError(413, `Dosya boyutu en fazla ${Math.round(MAX_FILE_BYTES / (1024 * 1024))} MB olabilir.`);
    }
    if (!verifyMagicBytes(mime, buffer)) {
      throw storageError(400, "Dosya içeriği belirtilen MIME türüyle eşleşmiyor.");
    }
    if (countFiles(appId) >= MAX_FILES_PER_APP) {
      throw storageError(409, `Uygulama başına en fazla ${MAX_FILES_PER_APP} dosya saklanabilir.`);
    }
    if (sumBytes(appId) + buffer.length > MAX_APP_STORAGE_BYTES) {
      throw storageError(413, `Uygulama depolama limiti (${Math.round(MAX_APP_STORAGE_BYTES / (1024 * 1024))} MB) aşıldı.`);
    }

    const safeName = sanitizeFilename(filename);
    const id = "fil_" + randomBytes(9).toString("hex");
    const scopeHash = createHash("sha256").update(String(scope || appId)).digest("hex").slice(0, 16);
    const storageRel = path.join(scopeHash, `${id}.bin`);
    const absPath = safeDiskPath(storageRel);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, buffer);

    const sha256 = createHash("sha256").update(buffer).digest("hex");
    const now = Date.now();
    try {
      q(`INSERT INTO app_files (id, app_id, scope, owner_id, org_id, filename, mime_type, size_bytes, sha256, storage_rel, visibility, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(
          id,
          String(appId || ""),
          String(scope || ""),
          String(ownerId || ""),
          String(orgId || ""),
          safeName,
          mime,
          buffer.length,
          sha256,
          storageRel,
          vis,
          now
        );
    } catch (e) {
      try { fs.rmSync(absPath, { force: true }); } catch {}
      throw e;
    }
    const row = q("SELECT * FROM app_files WHERE id=?").get(id);
    return pubFile(row, { includeSigned: vis !== "public" });
  }

  function listFiles({ appId, scope, ownerId = "", orgId = "", mineOnly = false, includeAllForOwner = false, urlPrefix = "/_files" }) {
    let rows = [];
    if (includeAllForOwner) {
      rows = q("SELECT * FROM app_files WHERE app_id=? ORDER BY created_at DESC LIMIT ?").all(appId, MAX_FILES_PER_APP);
    } else if (orgId) {
      rows = q("SELECT * FROM app_files WHERE scope=? AND org_id=? ORDER BY created_at DESC LIMIT ?").all(scope, orgId, MAX_FILES_PER_APP);
    } else if (mineOnly) {
      if (!ownerId) return [];
      rows = q("SELECT * FROM app_files WHERE scope=? AND owner_id=? ORDER BY created_at DESC LIMIT ?").all(scope, ownerId, MAX_FILES_PER_APP);
    } else if (ownerId) {
      rows = q("SELECT * FROM app_files WHERE scope=? AND (visibility='public' OR (visibility='private' AND owner_id=?)) ORDER BY created_at DESC LIMIT ?")
        .all(scope, ownerId, MAX_FILES_PER_APP);
    } else {
      rows = q("SELECT * FROM app_files WHERE scope=? AND visibility='public' ORDER BY created_at DESC LIMIT ?")
        .all(scope, MAX_FILES_PER_APP);
    }
    return rows.map((r) => pubFile(r, { urlPrefix, includeSigned: r.visibility !== "public" }));
  }

  function deleteFile({ appId, scope, fileId, actorUserId = "", actorOrgRole = "", isAppOwner = false }) {
    const row = isAppOwner ? getFileByApp(appId, fileId) : getFile(scope, fileId);
    if (!row) throw storageError(404, "Dosya bulunamadı.");
    if (!isAppOwner) {
      if (!actorUserId) throw storageError(401, "Dosya silmek için giriş yapın.");
      if (row.visibility === "org") {
        const isPriv = actorOrgRole === "owner" || actorOrgRole === "admin";
        if (!isPriv && row.owner_id !== actorUserId) {
          throw storageError(403, "Bu organizasyon dosyasını silme yetkiniz yok.");
        }
      } else if (row.owner_id && row.owner_id !== actorUserId) {
        throw storageError(403, "Yalnızca kendi dosyanızı silebilirsiniz.");
      }
    }
    try {
      const absPath = safeDiskPath(row.storage_rel);
      fs.rmSync(absPath, { force: true });
    } catch {}
    q("DELETE FROM app_files WHERE id=?").run(row.id);
    return { ok: true, deleted: true, id: row.id };
  }

  function resolveAppAuthContext(req, url, scope, { allowBearer = false } = {}) {
    let appToken = getHeader(req.headers, "x-gm-app-token").trim();
    if (!appToken && allowBearer) {
      const authH = getHeader(req.headers, "authorization").trim();
      if (/^bearer\s+/i.test(authH)) appToken = authH.slice(7).trim();
    }
    const appUser = appToken && appBackend?.getAppUserByToken ? appBackend.getAppUserByToken(scope, appToken) : null;
    const reqOrgId = (getHeader(req.headers, "x-gm-org") || url?.searchParams?.get("orgId") || "").trim();
    let orgMembership = null;
    if (reqOrgId) {
      if (!appUser) throw storageError(401, "Organizasyon dosyalarına erişmek için giriş yapın.");
      const mem = appBackend?.getOrgMembership ? appBackend.getOrgMembership(scope, reqOrgId, appUser.id) : null;
      if (!mem) throw storageError(403, "Bu organizasyonun üyesi değilsiniz.");
      orgMembership = mem;
    }
    return { appUser, orgMembership, reqOrgId };
  }

  function canReadRow(row, { appUser, scope, sig }) {
    if (row.visibility === "public") return true;
    if (sig && verifyDownloadToken(sig, { fileId: row.id, scope }, signingKey)) return true;
    if (!appUser) return false;
    if (row.visibility === "private") return row.owner_id === appUser.id;
    if (row.visibility === "org") {
      if (!row.org_id) return false;
      const mem = appBackend?.getOrgMembership ? appBackend.getOrgMembership(scope, row.org_id, appUser.id) : null;
      return !!mem;
    }
    return false;
  }

  function streamFileRow(res, row) {
    const absPath = safeDiskPath(row.storage_rel);
    if (!fs.existsSync(absPath)) return sendJson(res, 404, { ok: false, error: "Dosya içeriği bulunamadı." });
    const data = fs.readFileSync(absPath);
    const disp = INLINE_SAFE_MIMES.has(row.mime_type) ? "inline" : "attachment";
    const safeHdrName = sanitizeFilename(row.filename).replace(/"/g, "'");
    res.writeHead(200, {
      "Content-Type": row.mime_type,
      "Content-Length": String(data.length),
      "Content-Disposition": `${disp}; filename="${safeHdrName}"`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Referrer-Policy": "no-referrer",
      "Cache-Control": row.visibility === "public" ? "public, max-age=300" : "private, max-age=300",
    });
    res.end(data);
    return null;
  }

  async function handleUploadRequest({ req, url, appId, scope, appUser, orgMembership, reqOrgId, urlPrefix = "/_files" }) {
    const ct = normMime(getHeader(req.headers, "content-type"));
    let filename = "";
    let mimeType = "";
    let buffer = null;
    let visibility = "private";
    let targetOrgId = reqOrgId || "";

    if (ct === "application/json") {
      const raw = await readRawBody(req, MAX_JSON_UPLOAD_BYTES);
      let body = {};
      try { body = JSON.parse(raw.toString("utf8") || "{}"); } catch { throw storageError(400, "Geçersiz JSON gövdesi."); }
      filename = body.filename || body.name || "dosya.bin";
      mimeType = body.mimeType || body.contentType || body.type || "";
      visibility = String(body.visibility || (body.orgId || targetOrgId ? "org" : "private")).toLowerCase();
      if (body.orgId) targetOrgId = String(body.orgId).trim();
      let b64 = String(body.dataBase64 || body.data || "").trim();
      if (b64.startsWith("data:")) {
        const m = b64.match(/^data:([^;,]+);base64,(.+)$/i);
        if (m) {
          if (!mimeType) mimeType = m[1];
          b64 = m[2];
        }
      }
      if (!b64) throw storageError(400, "Dosya verisi (dataBase64) gerekli.");
      buffer = Buffer.from(b64, "base64");
    } else if (ALLOWED_MIME_SET.has(ct)) {
      filename = decodeURIComponent(getHeader(req.headers, "x-gm-filename") || url?.searchParams?.get("filename") || "dosya.bin");
      mimeType = ct;
      visibility = String(getHeader(req.headers, "x-gm-visibility") || url?.searchParams?.get("visibility") || (targetOrgId ? "org" : "private")).toLowerCase();
      buffer = await readRawBody(req, MAX_FILE_BYTES);
    } else {
      throw storageError(400, "Desteklenmeyen içerik türü. application/json veya izin verilen MIME türü gönderin.");
    }

    if (!VALID_FILE_VISIBILITIES.includes(visibility)) {
      throw storageError(400, "Geçersiz görünürlük (public, private, org).");
    }
    if (visibility === "private" && !appUser) {
      throw storageError(401, "Özel dosya yüklemek için giriş yapın.");
    }
    if (visibility === "org") {
      if (!appUser) throw storageError(401, "Organizasyon dosyası yüklemek için giriş yapın.");
      if (!targetOrgId) throw storageError(400, "Organizasyon dosyası için orgId gerekli.");
      const mem = (orgMembership && orgMembership.org?.id === targetOrgId)
        ? orgMembership
        : (appBackend?.getOrgMembership ? appBackend.getOrgMembership(scope, targetOrgId, appUser.id) : null);
      if (!mem) throw storageError(403, "Bu organizasyonun üyesi değilsiniz.");
    }
    const file = uploadFile({
      appId,
      scope,
      ownerId: appUser?.id || "",
      orgId: visibility === "org" ? targetOrgId : "",
      filename,
      mimeType,
      buffer,
      visibility,
    });
    return {
      ...file,
      url: `${urlPrefix}/${encodeURIComponent(file.id)}`,
      ...(file.signedUrl ? { signedUrl: `${urlPrefix}/${encodeURIComponent(file.id)}?sig=${encodeURIComponent(file.signedUrl.split("?sig=")[1] || "")}` } : {}),
    };
  }

  // Yayındaki uygulamalar için /_files/... işleyicisi
  async function serveAppFiles(req, res, a, parts = []) {
    try {
      const url = new URL(req.url || "/", "http://127.0.0.1");
      const scope = "pub:" + a.slug;
      const method = String(req.method || "GET").toUpperCase();
      const seg0 = parts[0] ? decodeURIComponent(parts[0]) : "";
      const seg1 = parts[1] ? decodeURIComponent(parts[1]).toLowerCase() : "";
      const sig = url.searchParams.get("sig") || "";

      if (method === "GET" && seg0 && !seg1) {
        const row = getFile(scope, seg0);
        if (!row) return sendJson(res, 404, { ok: false, error: "Dosya bulunamadı." });
        if (row.visibility === "public" || sig) {
          if (!canReadRow(row, { appUser: null, scope, sig })) {
            return sendJson(res, 403, { ok: false, error: "Geçersiz veya süresi dolmuş dosya bağlantısı." });
          }
          return streamFileRow(res, row);
        }
        const { appUser } = resolveAppAuthContext(req, url, scope, { allowBearer: true });
        if (!appUser) return sendJson(res, 401, { ok: false, error: "Bu dosyaya erişmek için giriş yapın." });
        if (!canReadRow(row, { appUser, scope, sig: "" })) {
          return sendJson(res, 403, { ok: false, error: "Bu dosyaya erişim yetkiniz yok." });
        }
        return streamFileRow(res, row);
      }

      const { appUser, orgMembership, reqOrgId } = resolveAppAuthContext(req, url, scope, { allowBearer: true });

      if (method === "GET" && !seg0) {
        const mineOnly = getHeader(req.headers, "x-gm-mine") === "1" || url.searchParams.get("mine") === "1";
        if (mineOnly && !appUser) return sendJson(res, 401, { ok: false, error: "Giriş yapın." });
        const files = listFiles({
          appId: a.id,
          scope,
          ownerId: appUser?.id || "",
          orgId: reqOrgId,
          mineOnly,
        });
        return sendJson(res, 200, { files, count: files.length });
      }

      if (method === "POST" && !seg0) {
        const file = await handleUploadRequest({ req, url, appId: a.id, scope, appUser, orgMembership, reqOrgId });
        return sendJson(res, 201, { file });
      }

      if (method === "GET" && seg0 && seg1 === "url") {
        const row = getFile(scope, seg0);
        if (!row) return sendJson(res, 404, { ok: false, error: "Dosya bulunamadı." });
        if (!canReadRow(row, { appUser, scope, sig: "" })) {
          return sendJson(res, appUser ? 403 : 401, { ok: false, error: "Bu dosyaya erişim yetkiniz yok." });
        }
        const expiresAt = Date.now() + SIGNED_URL_TTL_MS;
        const token = createDownloadToken({ fileId: row.id, scope, exp: expiresAt }, signingKey);
        return sendJson(res, 200, {
          url: `/_files/${encodeURIComponent(row.id)}?sig=${encodeURIComponent(token)}`,
          token,
          expiresAt,
        });
      }

      if (method === "DELETE" && seg0 && !seg1) {
        if (!appUser) return sendJson(res, 401, { ok: false, error: "Giriş yapın." });
        const row = getFile(scope, seg0);
        if (!row) return sendJson(res, 404, { ok: false, error: "Dosya bulunamadı." });
        let actorOrgRole = "";
        if (row.visibility === "org" && row.org_id) {
          const mem = appBackend?.getOrgMembership ? appBackend.getOrgMembership(scope, row.org_id, appUser.id) : null;
          if (!mem) return sendJson(res, 403, { ok: false, error: "Bu organizasyonun üyesi değilsiniz." });
          actorOrgRole = mem.role;
        }
        const out = deleteFile({ appId: a.id, scope, fileId: row.id, actorUserId: appUser.id, actorOrgRole });
        return sendJson(res, 200, out);
      }

      return sendJson(res, 404, { ok: false, error: "Bulunamadı." });
    } catch (err) {
      return sendJson(res, errStatus(err, 500), { ok: false, error: err?.message || "Depolama hatası" });
    }
  }

  // ---------- Sahip Yönetim & Önizleme Uçları ----------
  if (route) {
    route("GET", "/api/apps/:id/files", ({ user, params }) => {
      need(user, 401, "Giriş yapın");
      const a = ownApp(user, params.id);
      const files = listFiles({ appId: a.id, includeAllForOwner: true });
      return {
        appId: a.id,
        files,
        count: files.length,
        totalBytes: sumBytes(a.id),
        maxBytes: MAX_APP_STORAGE_BYTES,
        maxFileBytes: MAX_FILE_BYTES,
        maxFiles: MAX_FILES_PER_APP,
      };
    });

    route("DELETE", "/api/apps/:id/files/:fileId", ({ user, params }) => {
      need(user, 401, "Giriş yapın");
      const a = ownApp(user, params.id);
      try {
        const out = deleteFile({ appId: a.id, fileId: decodeURIComponent(params.fileId || ""), isAppOwner: true });
        return { ...out, count: countFiles(a.id), totalBytes: sumBytes(a.id) };
      } catch (err) {
        fail(errStatus(err, 400), err?.message || "Dosya silinemedi.");
      }
    });

    const previewScope = (user, req, url, a) => {
      const rawPart = getHeader(req.headers, "x-gm-app-scope") || url.searchParams.get("scope") || a.id;
      const part = String(rawPart || "draft").trim().replace(/[^a-zA-Z0-9._:-]/g, "_").slice(0, 48) || "draft";
      return "prev:" + user.id + ":" + part;
    };

    const previewApp = (user, req, url) => {
      need(user, 401, "Giriş yapın");
      const appId = getHeader(req.headers, "x-gm-app-id") || url.searchParams.get("appId") || "";
      need(appId, 400, "Önizleme dosya işlemi için appId gerekli.");
      return ownApp(user, appId);
    };

    route("GET", "/api/gmdb/preview/files", ({ user, req, res, url }) => {
      try {
        const a = previewApp(user, req, url);
        const scope = previewScope(user, req, url, a);
        const { appUser, reqOrgId } = resolveAppAuthContext(req, url, scope, { allowBearer: false });
        const mineOnly = getHeader(req.headers, "x-gm-mine") === "1" || url.searchParams.get("mine") === "1";
        if (mineOnly && !appUser) return sendJson(res, 401, { ok: false, error: "Giriş yapın." });
        const files = listFiles({ appId: a.id, scope, ownerId: appUser?.id || "", orgId: reqOrgId, mineOnly, urlPrefix: "/api/gmdb/preview/files" });
        return sendJson(res, 200, { files, count: files.length });
      } catch (err) {
        return sendJson(res, errStatus(err, 400), { ok: false, error: err?.message || "Dosyalar okunamadı." });
      }
    });

    route("POST", "/api/gmdb/preview/files", async ({ user, req, res, url, body }) => {
      try {
        const a = previewApp(user, req, url);
        const scope = previewScope(user, req, url, a);
        const { appUser, orgMembership, reqOrgId } = resolveAppAuthContext(req, url, scope, { allowBearer: false });
        if (body && typeof body === "object" && (body.dataBase64 || body.data)) {
          const visibility = String(body.visibility || (body.orgId || reqOrgId ? "org" : "private")).toLowerCase();
          const targetOrgId = String(body.orgId || reqOrgId || "").trim();
          if (visibility === "private" && !appUser) return sendJson(res, 401, { ok: false, error: "Özel dosya yüklemek için giriş yapın." });
          if (visibility === "org") {
            if (!appUser) return sendJson(res, 401, { ok: false, error: "Organizasyon dosyası yüklemek için giriş yapın." });
            if (!targetOrgId) return sendJson(res, 400, { ok: false, error: "orgId gerekli." });
            const mem = (orgMembership && orgMembership.org?.id === targetOrgId)
              ? orgMembership
              : (appBackend?.getOrgMembership ? appBackend.getOrgMembership(scope, targetOrgId, appUser.id) : null);
            if (!mem) return sendJson(res, 403, { ok: false, error: "Bu organizasyonun üyesi değilsiniz." });
          }
          let mimeType = body.mimeType || body.contentType || body.type || "";
          let b64 = String(body.dataBase64 || body.data || "").trim();
          if (b64.startsWith("data:")) {
            const m = b64.match(/^data:([^;,]+);base64,(.+)$/i);
            if (m) { if (!mimeType) mimeType = m[1]; b64 = m[2]; }
          }
          const file = uploadFile({
            appId: a.id,
            scope,
            ownerId: appUser?.id || "",
            orgId: visibility === "org" ? targetOrgId : "",
            filename: body.filename || body.name || "dosya.bin",
            mimeType,
            buffer: Buffer.from(b64, "base64"),
            visibility,
          });
          file.url = `/api/gmdb/preview/files/${encodeURIComponent(file.id)}`;
          return sendJson(res, 201, { file });
        }
        const file = await handleUploadRequest({ req, url, appId: a.id, scope, appUser, orgMembership, reqOrgId, urlPrefix: "/api/gmdb/preview/files" });
        return sendJson(res, 201, { file });
      } catch (err) {
        return sendJson(res, errStatus(err, 400), { ok: false, error: err?.message || "Dosya yüklenemedi." });
      }
    });

    route("GET", "/api/gmdb/preview/files/:fileId/url", ({ user, req, res, url, params }) => {
      try {
        const a = previewApp(user, req, url);
        const scope = previewScope(user, req, url, a);
        const { appUser } = resolveAppAuthContext(req, url, scope, { allowBearer: false });
        const row = getFile(scope, decodeURIComponent(params.fileId || ""));
        if (!row) return sendJson(res, 404, { ok: false, error: "Dosya bulunamadı." });
        if (!canReadRow(row, { appUser, scope, sig: "" })) {
          return sendJson(res, appUser ? 403 : 401, { ok: false, error: "Bu dosyaya erişim yetkiniz yok." });
        }
        const expiresAt = Date.now() + SIGNED_URL_TTL_MS;
        const token = createDownloadToken({ fileId: row.id, scope, exp: expiresAt }, signingKey);
        return sendJson(res, 200, {
          url: `/api/gmdb/preview/files/${encodeURIComponent(row.id)}?sig=${encodeURIComponent(token)}`,
          token,
          expiresAt,
        });
      } catch (err) {
        return sendJson(res, errStatus(err, 400), { ok: false, error: err?.message || "Bağlantı üretilemedi." });
      }
    });

    route("GET", "/api/gmdb/preview/files/:fileId", ({ user, req, res, url, params }) => {
      try {
        const a = previewApp(user, req, url);
        const scope = previewScope(user, req, url, a);
        const row = getFile(scope, decodeURIComponent(params.fileId || ""));
        if (!row) return sendJson(res, 404, { ok: false, error: "Dosya bulunamadı." });
        const sig = url.searchParams.get("sig") || "";
        if (row.visibility === "public" || sig) {
          if (!canReadRow(row, { appUser: null, scope, sig })) {
            return sendJson(res, 403, { ok: false, error: "Geçersiz veya süresi dolmuş dosya bağlantısı." });
          }
          return streamFileRow(res, row);
        }
        const { appUser } = resolveAppAuthContext(req, url, scope, { allowBearer: false });
        if (!canReadRow(row, { appUser, scope, sig: "" })) {
          return sendJson(res, appUser ? 403 : 401, { ok: false, error: "Bu dosyaya erişim yetkiniz yok." });
        }
        return streamFileRow(res, row);
      } catch (err) {
        return sendJson(res, errStatus(err, 400), { ok: false, error: err?.message || "Dosya okunamadı." });
      }
    });

    route("DELETE", "/api/gmdb/preview/files/:fileId", ({ user, req, res, url, params }) => {
      try {
        const a = previewApp(user, req, url);
        const scope = previewScope(user, req, url, a);
        const { appUser } = resolveAppAuthContext(req, url, scope, { allowBearer: false });
        if (!appUser) return sendJson(res, 401, { ok: false, error: "Giriş yapın." });
        const row = getFile(scope, decodeURIComponent(params.fileId || ""));
        if (!row) return sendJson(res, 404, { ok: false, error: "Dosya bulunamadı." });
        let actorOrgRole = "";
        if (row.visibility === "org" && row.org_id) {
          const mem = appBackend?.getOrgMembership ? appBackend.getOrgMembership(scope, row.org_id, appUser.id) : null;
          if (!mem) return sendJson(res, 403, { ok: false, error: "Bu organizasyonun üyesi değilsiniz." });
          actorOrgRole = mem.role;
        }
        const out = deleteFile({ appId: a.id, scope, fileId: row.id, actorUserId: appUser.id, actorOrgRole });
        return sendJson(res, 200, out);
      } catch (err) {
        return sendJson(res, errStatus(err, 400), { ok: false, error: err?.message || "Dosya silinemedi." });
      }
    });
  }

  return {
    uploadFile,
    listFiles,
    getFile,
    getFileByApp,
    deleteFile,
    countFiles,
    sumBytes,
    serveAppFiles,
  };
}
