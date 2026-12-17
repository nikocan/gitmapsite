import { createHash, randomUUID } from "node:crypto";

const DAY = 86400000;
const SESSION_MS = 30 * 60000;
const WINDOW_MS = 60000;
const REQUEST_LEASE_MS = 60000;
const RESULT_CACHE_MS = 45000;
const REQUEST_TIMEOUT_MS = 12000;
const LIMIT = 40;
const ATTEMPT_LIMIT = 8;
const ID = /^[A-Za-z0-9_-]{8,128}$/;

// Only identity, a one-way request fingerprint, and accounting state are durable.
// Provider credentials, token responses, SDP, and request contents never enter these tables.
export function createDotVoiceQuota({ db, need, clock = Date.now }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS dot_voice_starts (user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, day INTEGER NOT NULL, count INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS dot_voice_sessions (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      id TEXT NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0, charged INTEGER NOT NULL DEFAULT 0,
      pending_request TEXT, reserved INTEGER NOT NULL DEFAULT 0,
      reserved_day INTEGER, reserved_at INTEGER,
      PRIMARY KEY(user_id,id)
    );
    CREATE TABLE IF NOT EXISTS dot_voice_requests (
      user_id TEXT NOT NULL, session_id TEXT NOT NULL, renewal_id TEXT NOT NULL,
      provider TEXT NOT NULL, fingerprint TEXT NOT NULL,
      state TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL,
      PRIMARY KEY(user_id,session_id,renewal_id),
      FOREIGN KEY(user_id,session_id) REFERENCES dot_voice_sessions(user_id,id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS dot_voice_request_window ON dot_voice_requests(user_id,created);
  `);
  const q = sql => db.prepare(sql);
  const cache = new Map();
  const tx = fn => {
    db.exec("BEGIN IMMEDIATE");
    try { const out = fn(); db.exec("COMMIT"); return out; }
    catch (error) { db.exec("ROLLBACK"); throw error; }
  };
  const snapshot = (userId, now = clock(), { unlimited = false } = {}) => {
    const day = Math.floor(now / DAY);
    const row = q("SELECT day,count FROM dot_voice_starts WHERE user_id=?").get(userId);
    const allocated = row?.day === day ? Math.max(0, row.count) : 0;
    const reserved = Math.min(allocated, q(`SELECT count(*) AS n FROM dot_voice_sessions
      WHERE user_id=? AND reserved=1 AND reserved_day=?`).get(userId, day).n);
    const rawRemaining = Math.max(0, LIMIT - allocated);
    const remaining = unlimited ? Math.max(1, rawRemaining) : rawRemaining;
    const blocked = unlimited ? false : rawRemaining === 0;
    const reset = (day + 1) * DAY;
    return { limit: LIMIT, used: allocated - reserved, reserved, remaining,
      resetAt: new Date(reset).toISOString(), retryAfter: blocked ? Math.max(1, Math.ceil((reset - now) / 1000)) : 0,
      blocked, ...(unlimited ? { unlimited: true } : {}) };
  };
  const restoreReservation = row => {
    if (row.reserved) q(`UPDATE dot_voice_starts SET count=MAX(0,count-1)
      WHERE user_id=? AND day=?`).run(row.user_id, row.reserved_day);
  };
  const expirePending = (userId, now) => {
    const expired = q(`SELECT * FROM dot_voice_sessions
      WHERE user_id=? AND pending_request IS NOT NULL AND reserved_at<=?`).all(userId, now - REQUEST_LEASE_MS);
    for (const row of expired) {
      restoreReservation(row);
      q(`UPDATE dot_voice_requests SET state='expired',updated=?
        WHERE user_id=? AND session_id=? AND renewal_id=? AND state='pending'`)
        .run(now, userId, row.id, row.pending_request);
      q(`UPDATE dot_voice_sessions SET pending_request=NULL,reserved=0,reserved_day=NULL,reserved_at=NULL
        WHERE user_id=? AND id=? AND pending_request=?`).run(userId, row.id, row.pending_request);
    }
  };
  const usage = (userId, { unlimited = false } = {}) => tx(() => {
    const now = clock();
    expirePending(userId, now);
    return snapshot(userId, now, { unlimited });
  });
  const makeError = (status, message, { userId, res, code, scope = "voice", retryable = false, retryAfter = 0, quota, unlimited = false } = {}) => {
    const voiceQuota = quota || snapshot(userId, clock(), { unlimited: !!unlimited });
    const seconds = Math.max(0, Math.ceil(Number(retryAfter) || 0));
    let error;
    try { need(false, status, message); }
    catch (caught) { error = caught; }
    error ||= Object.assign(new Error(message), { code: status });
    error.extra = { code, scope, retryable, retryAfter: seconds, resetAt: voiceQuota.resetAt, voiceQuota };
    res?.setHeader?.("Cache-Control", "no-store");
    if (seconds) res?.setHeader?.("Retry-After", String(seconds));
    return error;
  };
  const fail = (status, message, details) => { throw makeError(status, message, details); };
  const stable = value => {
    if (!value || typeof value !== "object") return value;
    if (Array.isArray(value)) return value.map(stable);
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])]));
  };
  const reserve = ({ userId, voiceSessionId, renewalId, provider, fingerprint, res, unlimited = false }) => tx(() => {
    const now = clock();
    expirePending(userId, now);
    const details = { userId, res, unlimited, quota: snapshot(userId, now, { unlimited }) };
    const previous = q(`SELECT * FROM dot_voice_requests
      WHERE user_id=? AND session_id=? AND renewal_id=?`).get(userId, voiceSessionId, renewalId);
    if (previous) {
      if (previous.provider !== provider || previous.fingerprint !== fingerprint) {
        fail(409, "Bu ses denemesi başka bir istek için kullanıldı. Başlat ile yeniden dene.", { ...details, code: "voice_request_conflict" });
      }
      return { previous };
    }
    const session = q("SELECT * FROM dot_voice_sessions WHERE user_id=? AND id=?").get(userId, voiceSessionId);
    if (session?.pending_request) {
      fail(409, "Bu görüşmenin bağlantısı hazırlanıyor. Kısa bir süre sonra yeniden dene.",
        { ...details, code: "voice_session_busy", retryable: true, retryAfter: 2 });
    }
    if (!unlimited) {
      const window = q(`SELECT count(*) AS n,MIN(created) AS first FROM dot_voice_requests
        WHERE user_id=? AND created>?`).get(userId, now - WINDOW_MS);
      if (window.n >= ATTEMPT_LIMIT) {
        fail(429, "Kısa sürede çok fazla ses bağlantısı denendi. Biraz bekleyip Başlat'a dokun.",
          { ...details, code: "voice_rate_limited", retryable: true, retryAfter: Math.max(1, Math.ceil((window.first + WINDOW_MS - now) / 1000)) });
      }
    }
    const rollover = !!session && session.expires <= now;
    if (!unlimited && !rollover && session?.attempts >= ATTEMPT_LIMIT) {
      fail(429, "Bu görüşmenin bağlantı denemesi sınırına ulaştın. Başlat ile yeni bir görüşme aç.",
        { ...details, code: "voice_session_limit", retryAfter: Math.max(1, Math.ceil((session.expires - now) / 1000)) });
    }
    // A continuing call keeps its logical ID. A new accounting window needs
    // another ordinary daily slot; replayed renewal IDs were handled above.
    const needsSlot = rollover || !session?.charged;
    const day = Math.floor(now / DAY);
    if (needsSlot) {
      const sql = unlimited
        ? `INSERT INTO dot_voice_starts(user_id,day,count) VALUES(?,?,1)
           ON CONFLICT(user_id) DO UPDATE SET day=excluded.day,count=CASE WHEN day=excluded.day THEN count+1 ELSE 1 END`
        : `INSERT INTO dot_voice_starts(user_id,day,count) VALUES(?,?,1)
           ON CONFLICT(user_id) DO UPDATE SET day=excluded.day,count=CASE WHEN day=excluded.day THEN count+1 ELSE 1 END
           WHERE day!=excluded.day OR count<?`;
      const slot = unlimited ? q(sql).run(userId, day) : q(sql).run(userId, day, LIMIT);
      if (!slot.changes) {
        fail(429, "Bugünkü bulut ses hakkı sınırına ulaştın. Hakların yenilendiğinde yeniden başlayabilirsin.",
          { ...details, code: "voice_daily_limit", retryAfter: details.quota.retryAfter });
      }
    }
    if (!session) {
      q("INSERT INTO dot_voice_sessions(user_id,id,created,expires) VALUES(?,?,?,?)")
        .run(userId, voiceSessionId, now, now + SESSION_MS);
    } else if (rollover) {
      q("UPDATE dot_voice_sessions SET expires=?,attempts=0,charged=0 WHERE user_id=? AND id=?")
        .run(now + SESSION_MS, userId, voiceSessionId);
    }
    q(`INSERT INTO dot_voice_requests(user_id,session_id,renewal_id,provider,fingerprint,state,created,updated)
      VALUES(?,?,?,?,?,'pending',?,?)`).run(userId, voiceSessionId, renewalId, provider, fingerprint, now, now);
    q(`UPDATE dot_voice_sessions SET attempts=attempts+1,pending_request=?,reserved=?,reserved_day=?,reserved_at=?
      WHERE user_id=? AND id=?`).run(renewalId, needsSlot ? 1 : 0, day, now, userId, voiceSessionId);
    return { previous: null };
  });
  const finish = ({ userId, voiceSessionId, renewalId }, succeeded) => tx(() => {
    const now = clock();
    expirePending(userId, now);
    const row = q("SELECT * FROM dot_voice_sessions WHERE user_id=? AND id=?").get(userId, voiceSessionId);
    if (!row || row.pending_request !== renewalId) return false;
    if (!succeeded) restoreReservation(row);
    q(`UPDATE dot_voice_requests SET state=?,updated=? WHERE user_id=? AND session_id=? AND renewal_id=? AND state='pending'`)
      .run(succeeded ? "succeeded" : "failed", now, userId, voiceSessionId, renewalId);
    q(`UPDATE dot_voice_sessions SET charged=CASE WHEN ? THEN 1 ELSE charged END,
      pending_request=NULL,reserved=0,reserved_day=NULL,reserved_at=NULL WHERE user_id=? AND id=? AND pending_request=?`)
      .run(succeeded ? 1 : 0, userId, voiceSessionId, renewalId);
    return true;
  });
  const removeCached = (key, item) => {
    if (cache.get(key) !== item) return;
    cache.delete(key);
    clearTimeout(item.cleanup);
    item.cleanup = null;
  };
  const pruneCache = now => {
    for (const [key, item] of cache) if (!item.pending && item.expires <= now) removeCached(key, item);
    for (const [key, item] of cache) {
      if (cache.size <= 512) break;
      if (!item.pending) removeCached(key, item);
    }
  };
  const run = ({ userId, body, provider, route, res, unlimited = false }, operation) => {
    const voiceSessionId = body.voiceSessionId == null ? randomUUID() : body.voiceSessionId;
    const renewalId = body.renewalId == null ? randomUUID() : body.renewalId;
    if (typeof voiceSessionId !== "string" || !ID.test(voiceSessionId) || typeof renewalId !== "string" || !ID.test(renewalId)) {
      fail(400, "Ses oturumu kimliği geçersiz. Başlat ile yeniden dene.", { userId, res, unlimited, code: "voice_request_invalid" });
    }
    const { voiceSessionId: _session, renewalId: _renewal, ...payload } = body;
    const fingerprint = createHash("sha256").update(JSON.stringify(stable({ route, provider, payload }))).digest("hex");
    const owner = { userId, voiceSessionId, renewalId };
    const key = JSON.stringify([userId, voiceSessionId, renewalId]);
    pruneCache(clock());
    const reservation = reserve({ ...owner, provider, fingerprint, res, unlimited });
    const cached = cache.get(key);
    if (reservation.previous) {
      if (cached && cached.fingerprint === fingerprint) {
        return cached.promise.then(result => ({ ...result, voiceQuota: usage(userId, { unlimited }) }));
      }
      const pending = reservation.previous.state === "pending";
      fail(409, pending ? "Bu ses isteği hazırlanıyor. Kısa bir süre sonra yeniden dene."
        : "Bu ses denemesi tamamlandı. Yeni bir bağlantı denemesiyle devam et.",
      { userId, res, unlimited, code: pending ? "voice_request_pending" : "voice_request_replayed", retryable: true, retryAfter: pending ? 2 : 0 });
    }
    const item = { fingerprint, pending: true, expires: Infinity, promise: null, cleanup: null };
    cache.set(key, item);
    // Install the shared Promise before invoking a provider so reentrant duplicates
    // and ordinary concurrent HTTP requests cannot issue a second upstream call.
    item.promise = Promise.resolve().then(async () => {
      const controller = new AbortController();
      let timer;
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => {
          const error = Object.assign(new Error("Ses sağlayıcısı zamanında yanıt vermedi."), { name: "TimeoutError" });
          controller.abort(error);
          reject(error);
        }, REQUEST_TIMEOUT_MS);
        timer.unref?.();
      });
      try {
        const result = await Promise.race([operation(controller.signal), timeout]);
        if (!finish(owner, true)) {
          fail(409, "Ses bağlantısı zamanında tamamlanmadı. Başlat ile yeniden dene.",
            { userId, res, unlimited, code: "voice_request_expired", retryable: true });
        }
        return { ...result, voiceSessionId, renewalId, voiceQuota: usage(userId, { unlimited }) };
      } catch (error) {
        finish(owner, false);
        throw error;
      } finally {
        clearTimeout(timer);
        item.pending = false;
        item.expires = clock() + RESULT_CACHE_MS;
        item.cleanup = setTimeout(() => removeCached(key, item), RESULT_CACHE_MS);
        item.cleanup.unref?.();
        pruneCache(clock());
      }
    });
    return item.promise;
  };
  return { run, usage, fail, makeError };
}
