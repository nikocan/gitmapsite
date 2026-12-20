// Gitmapp SaaS Faz 4 (v9.52.13): Zamanlanmış Görevler / Cron (window.GitmappCron)
// K5 uyumu: yalnızca node:crypto yerleşik modülü kullanılır; sıfır harici npm bağımlılığı.
// K6 uyumu: yalnızca ekleyici SQLite tabloları (CREATE TABLE IF NOT EXISTS).
// Güvenlik: RCE (eval / new Function / vm) yoktur; yalnızca bildirimsel fn_route, db_cleanup, db_rollup.
import { randomBytes } from "node:crypto";
import { validRouteName } from "./app-functions.mjs";

export const MAX_CRON_JOBS_PER_APP = 15;
export const MAX_CRON_RUN_LOGS = 50;
export const CRON_NAME_RE = /^[a-z0-9][a-z0-9_-]{1,47}$/;
export const VALID_CRON_ACTIONS = Object.freeze(["fn_route", "db_cleanup", "db_rollup"]);
export const CRON_PRESETS = Object.freeze({
  "@every_5m": "*/5 * * * *",
  "@every_15m": "*/15 * * * *",
  "@every_30m": "*/30 * * * *",
  "@hourly": "0 * * * *",
  "@daily": "0 0 * * *",
  "@weekly": "0 0 * * 0",
});

const COLLECTION_RE = /^[a-z][a-z0-9_-]{0,47}$/i;

function cronError(status, message) {
  const err = new Error(message);
  err.status = status;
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

export function validCronName(name) {
  return typeof name === "string" && CRON_NAME_RE.test(name.trim().toLowerCase());
}

function parseField(raw, min, max, { isDow = false } = {}) {
  const part = String(raw || "").trim();
  if (!part) throw cronError(400, "Geçersiz cron ifadesi.");
  const out = new Set();
  for (const token of part.split(",")) {
    const t = token.trim();
    if (!t) throw cronError(400, "Geçersiz cron parçası.");
    const slashParts = t.split("/");
    if (slashParts.length > 2) throw cronError(400, "Geçersiz cron adım ifadesi.");
    const rangeStr = slashParts[0];
    const step = slashParts.length === 2 ? Number(slashParts[1]) : 1;
    if (!Number.isInteger(step) || step < 1 || step > 60) {
      throw cronError(400, "Cron adım değeri geçersiz.");
    }
    let start = min;
    let end = max;
    if (rangeStr === "*") {
      // tam aralık
    } else if (rangeStr.includes("-")) {
      const bounds = rangeStr.split("-");
      if (bounds.length !== 2) throw cronError(400, "Geçersiz cron aralığı.");
      start = Number(bounds[0]);
      end = Number(bounds[1]);
      if (!Number.isInteger(start) || !Number.isInteger(end)) {
        throw cronError(400, "Cron aralığı sayısal olmalıdır.");
      }
    } else {
      const single = Number(rangeStr);
      if (!Number.isInteger(single)) throw cronError(400, "Cron alanı sayısal olmalıdır.");
      start = single;
      end = slashParts.length === 2 ? max : single;
    }
    if (isDow) {
      if (start === 7) start = 0;
      if (end === 7) end = 0;
    }
    if (start < min || start > max || end < min || end > max || end < start) {
      if (isDow && rangeStr === "7") {
        out.add(0);
        continue;
      }
      throw cronError(400, `Cron alanı ${min}-${max} aralığında olmalıdır.`);
    }
    for (let v = start; v <= end; v += step) {
      out.add(isDow && v === 7 ? 0 : v);
    }
  }
  if (out.size === 0) throw cronError(400, "Cron alanı boş olamaz.");
  return out;
}

export function parseCronExpression(expr, { allowFast = false } = {}) {
  const raw = String(expr || "").trim();
  if (!raw) throw cronError(400, "Cron zamanlaması gerekli.");
  const lower = raw.toLowerCase();
  const normalized = CRON_PRESETS[lower] || raw.replace(/\s+/g, " ");
  const fields = normalized.split(" ");
  if (fields.length !== 5) {
    throw cronError(400, "Cron ifadesi 5 alandan oluşmalıdır (dakika saat gün ay haftanın_günü) veya @hourly/@daily/@weekly kullanın.");
  }
  const minutes = parseField(fields[0], 0, 59);
  const hours = parseField(fields[1], 0, 23);
  const doms = parseField(fields[2], 1, 31);
  const months = parseField(fields[3], 1, 12);
  const dows = parseField(fields[4], 0, 6, { isDow: true });
  const domWild = fields[2] === "*";
  const dowWild = fields[4] === "*";

  if (!allowFast && minutes.size > 1) {
    const sorted = [...minutes].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i] - sorted[i - 1] < 5) {
        throw cronError(400, "Zamanlanmış görevler en sık 5 dakikada bir çalışabilir.");
      }
    }
    if ((60 - sorted[sorted.length - 1] + sorted[0]) < 5) {
      throw cronError(400, "Zamanlanmış görevler en sık 5 dakikada bir çalışabilir.");
    }
  }

  return { raw, normalized, minutes, hours, doms, months, dows, domWild, dowWild };
}

export function computeNextRunAt(expr, fromMs = Date.now(), opts = {}) {
  const parsed = typeof expr === "string" ? parseCronExpression(expr, opts) : expr;
  const startMs = Math.floor(fromMs / 60000) * 60000 + 60000;
  const limitMs = startMs + 366 * 86400000;
  const d = new Date(startMs);

  while (d.getTime() <= limitMs) {
    const month = d.getUTCMonth() + 1;
    if (!parsed.months.has(month)) {
      d.setUTCMonth(d.getUTCMonth() + 1, 1);
      d.setUTCHours(0, 0, 0, 0);
      continue;
    }
    const dom = d.getUTCDate();
    const dow = d.getUTCDay();
    const dayMatch = (!parsed.domWild && !parsed.dowWild)
      ? (parsed.doms.has(dom) || parsed.dows.has(dow))
      : (parsed.doms.has(dom) && parsed.dows.has(dow));
    if (!dayMatch) {
      d.setUTCDate(d.getUTCDate() + 1);
      d.setUTCHours(0, 0, 0, 0);
      continue;
    }
    const hour = d.getUTCHours();
    if (!parsed.hours.has(hour)) {
      d.setUTCHours(hour + 1, 0, 0, 0);
      continue;
    }
    const minute = d.getUTCMinutes();
    if (!parsed.minutes.has(minute)) {
      d.setUTCMinutes(minute + 1, 0, 0);
      continue;
    }
    return d.getTime();
  }
  throw cronError(400, "Bu cron ifadesi için gelecek 1 yıl içinde çalışma zamanı bulunamadı.");
}

function normalizeCronConfig(actionKind, rawCfg) {
  const cfg = rawCfg && typeof rawCfg === "object" && !Array.isArray(rawCfg) ? rawCfg : {};
  if (actionKind === "fn_route") {
    const routeName = String(cfg.routeName || cfg.route || "").trim().toLowerCase();
    if (!validRouteName(routeName)) {
      throw cronError(400, "fn_route için geçerli bir routeName gerekli.");
    }
    const payload = cfg.payload && typeof cfg.payload === "object" && !Array.isArray(cfg.payload) ? cfg.payload : {};
    if (Buffer.byteLength(JSON.stringify(payload), "utf8") > 16384) {
      throw cronError(400, "Görev yükü (payload) en fazla 16 KB olabilir.");
    }
    return { routeName, payload };
  }
  if (actionKind === "db_cleanup") {
    const collection = String(cfg.collection || "").trim();
    if (!COLLECTION_RE.test(collection)) {
      throw cronError(400, "db_cleanup için geçerli bir collection adı gerekli.");
    }
    const days = Math.floor(Number(cfg.olderThanDays ?? 30));
    if (!Number.isFinite(days) || days < 1 || days > 3650) {
      throw cronError(400, "olderThanDays 1 ile 3650 arasında olmalıdır.");
    }
    return { collection, olderThanDays: days };
  }
  if (actionKind === "db_rollup") {
    const sourceCollection = String(cfg.sourceCollection || cfg.source || "").trim();
    const targetCollection = String(cfg.targetCollection || cfg.target || "").trim();
    if (!COLLECTION_RE.test(sourceCollection) || !COLLECTION_RE.test(targetCollection)) {
      throw cronError(400, "db_rollup için geçerli sourceCollection ve targetCollection gerekli.");
    }
    const label = String(cfg.label || `${sourceCollection} özeti`).trim().slice(0, 80);
    return { sourceCollection, targetCollection, label };
  }
  throw cronError(400, "Geçersiz görev türü (fn_route, db_cleanup, db_rollup).");
}

export function registerAppCron({ db, route, need, HttpErr, ownApp, appBackend, appFunctions }) {
  const fail = (status, msg) => {
    if (HttpErr) throw new HttpErr(status, msg);
    if (need) { need(false, status, msg); }
    throw cronError(status, msg);
  };
  const q = (sql) => db.prepare(sql);
  const inFlight = new Set();

  db.exec(`
    CREATE TABLE IF NOT EXISTS app_cron_jobs (
      id TEXT PRIMARY KEY,
      app_id TEXT NOT NULL,
      scope TEXT NOT NULL,
      org_id TEXT DEFAULT '',
      name TEXT NOT NULL,
      schedule TEXT NOT NULL,
      action_kind TEXT NOT NULL,
      config_json TEXT NOT NULL,
      enabled INTEGER DEFAULT 1,
      last_run_at INTEGER DEFAULT 0,
      next_run_at INTEGER DEFAULT 0,
      last_status TEXT DEFAULT '',
      last_error TEXT DEFAULT '',
      run_count INTEGER DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      UNIQUE(app_id, name)
    );
    CREATE INDEX IF NOT EXISTS app_cron_jobs_due_idx ON app_cron_jobs(enabled, next_run_at);
    CREATE INDEX IF NOT EXISTS app_cron_jobs_app_idx ON app_cron_jobs(app_id, name);
    CREATE TABLE IF NOT EXISTS app_cron_runs (
      id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL,
      app_id TEXT NOT NULL,
      status TEXT NOT NULL,
      duration_ms INTEGER NOT NULL,
      summary TEXT DEFAULT '',
      error TEXT DEFAULT '',
      trigger_kind TEXT DEFAULT 'schedule',
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS app_cron_runs_app_idx ON app_cron_runs(app_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS app_cron_runs_job_idx ON app_cron_runs(job_id, created_at DESC);
  `);

  function pubJob(row) {
    if (!row) return null;
    let config = {};
    try { config = JSON.parse(row.config_json || "{}"); } catch {}
    return {
      id: row.id,
      appId: row.app_id,
      orgId: row.org_id || null,
      name: row.name,
      schedule: row.schedule,
      actionKind: row.action_kind,
      config,
      enabled: !!row.enabled,
      lastRunAt: row.last_run_at || 0,
      nextRunAt: row.next_run_at || 0,
      lastStatus: row.last_status || "",
      lastError: row.last_error || "",
      runCount: row.run_count || 0,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  function pubRun(row) {
    if (!row) return null;
    return {
      id: row.id,
      jobId: row.job_id,
      appId: row.app_id,
      status: row.status,
      durationMs: row.duration_ms,
      summary: row.summary || "",
      error: row.error || "",
      triggerKind: row.trigger_kind || "schedule",
      createdAt: row.created_at,
    };
  }

  function countJobs(appId) {
    return q("SELECT COUNT(*) AS c FROM app_cron_jobs WHERE app_id=?").get(appId)?.c || 0;
  }

  function listJobs(appId, { orgId = "", includeAll = true } = {}) {
    const rows = includeAll
      ? q("SELECT * FROM app_cron_jobs WHERE app_id=? ORDER BY name ASC").all(appId)
      : q("SELECT * FROM app_cron_jobs WHERE app_id=? AND (org_id='' OR org_id=?) ORDER BY name ASC").all(appId, orgId);
    return rows.map(pubJob);
  }

  function getJobRow(appId, name) {
    const n = String(name || "").trim().toLowerCase();
    if (!validCronName(n)) return null;
    return q("SELECT * FROM app_cron_jobs WHERE app_id=? AND name=?").get(appId, n) || null;
  }

  function getJob(appId, name) {
    return pubJob(getJobRow(appId, name));
  }

  function upsertJob(appId, scope, input) {
    const raw = input && typeof input === "object" ? input : {};
    const name = String(raw.name || "").trim().toLowerCase();
    if (!validCronName(name)) {
      throw cronError(400, "Görev adı küçük harf, rakam, - veya _ içermelidir (2-48 karakter).");
    }
    const scheduleRaw = String(raw.schedule || "@daily").trim();
    const parsedSchedule = parseCronExpression(scheduleRaw);
    const actionKind = String(raw.actionKind || raw.action_kind || "db_rollup").trim();
    if (!VALID_CRON_ACTIONS.includes(actionKind)) {
      throw cronError(400, "Geçersiz görev türü (fn_route, db_cleanup, db_rollup).");
    }
    const config = normalizeCronConfig(actionKind, raw.config || {});
    const enabled = raw.enabled === undefined ? 1 : (raw.enabled ? 1 : 0);
    const orgId = String(raw.orgId || raw.org_id || "").trim();
    const existing = q("SELECT id, created_at FROM app_cron_jobs WHERE app_id=? AND name=?").get(appId, name);
    if (!existing && countJobs(appId) >= MAX_CRON_JOBS_PER_APP) {
      throw cronError(409, `Uygulama başına en fazla ${MAX_CRON_JOBS_PER_APP} zamanlanmış görev tanımlanabilir.`);
    }
    const now = Date.now();
    const nextRunAt = enabled ? computeNextRunAt(parsedSchedule, now) : 0;
    const id = existing?.id || "crn_" + randomBytes(8).toString("hex");
    q(`INSERT INTO app_cron_jobs (id, app_id, scope, org_id, name, schedule, action_kind, config_json, enabled, next_run_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(app_id, name) DO UPDATE SET
         scope=excluded.scope,
         org_id=excluded.org_id,
         schedule=excluded.schedule,
         action_kind=excluded.action_kind,
         config_json=excluded.config_json,
         enabled=excluded.enabled,
         next_run_at=excluded.next_run_at,
         updated_at=excluded.updated_at`)
      .run(id, appId, String(scope || ""), orgId, name, parsedSchedule.normalized, actionKind, JSON.stringify(config), enabled, nextRunAt, existing?.created_at || now, now);
    return getJob(appId, name);
  }

  function deleteJob(appId, name) {
    const row = getJobRow(appId, name);
    if (!row) return { ok: true, deleted: false };
    q("DELETE FROM app_cron_runs WHERE job_id=?").run(row.id);
    q("DELETE FROM app_cron_jobs WHERE id=?").run(row.id);
    return { ok: true, deleted: true };
  }

  function listRuns(appId, { jobId = "", orgId = "", includeAll = true, limit = 30 } = {}) {
    const n = Math.min(Math.max(Number(limit) || 30, 1), MAX_CRON_RUN_LOGS);
    if (jobId) {
      return q("SELECT * FROM app_cron_runs WHERE app_id=? AND job_id=? ORDER BY created_at DESC LIMIT ?")
        .all(appId, jobId, n).map(pubRun);
    }
    if (includeAll) {
      return q("SELECT * FROM app_cron_runs WHERE app_id=? ORDER BY created_at DESC LIMIT ?")
        .all(appId, n).map(pubRun);
    }
    return q(`SELECT r.* FROM app_cron_runs r
              JOIN app_cron_jobs j ON j.id = r.job_id
              WHERE r.app_id=? AND (j.org_id='' OR j.org_id=?)
              ORDER BY r.created_at DESC LIMIT ?`)
      .all(appId, orgId, n).map(pubRun);
  }

  function recordRun(jobRow, { status, durationMs, summary = "", error = "", trigger = "schedule" }) {
    const id = "run_" + randomBytes(8).toString("hex");
    const now = Date.now();
    q(`INSERT INTO app_cron_runs (id, job_id, app_id, status, duration_ms, summary, error, trigger_kind, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, jobRow.id, jobRow.app_id, status, Math.max(0, Math.round(durationMs)), String(summary || "").slice(0, 500), String(error || "").slice(0, 500), trigger, now);
    q(`UPDATE app_cron_jobs SET last_run_at=?, last_status=?, last_error=?, run_count=run_count+1, updated_at=? WHERE id=?`)
      .run(now, status, String(error || "").slice(0, 300), now, jobRow.id);
    // Eski koşu günlüklerini sınırla
    try {
      q(`DELETE FROM app_cron_runs WHERE job_id=? AND id NOT IN (
           SELECT id FROM app_cron_runs WHERE job_id=? ORDER BY created_at DESC LIMIT ?
         )`).run(jobRow.id, jobRow.id, MAX_CRON_RUN_LOGS);
    } catch {}
    return pubRun(q("SELECT * FROM app_cron_runs WHERE id=?").get(id));
  }

  async function executeJob(jobRow, { trigger = "schedule" } = {}) {
    if (!jobRow) throw cronError(404, "Görev bulunamadı.");
    if (inFlight.has(jobRow.id)) return { skipped: true, reason: "in_flight" };
    inFlight.add(jobRow.id);
    const t0 = Date.now();
    let cfg = {};
    try { cfg = JSON.parse(jobRow.config_json || "{}"); } catch {}
    try {
      let summaryObj = {};
      if (jobRow.action_kind === "fn_route") {
        const routeRow = appFunctions?.getRoute ? appFunctions.getRoute(jobRow.app_id, cfg.routeName) : null;
        if (!routeRow || !routeRow.enabled) {
          throw cronError(404, `Hedef API rotası bulunamadı veya devre dışı: ${cfg.routeName || ""}`);
        }
        const method = routeRow.method === "*" ? "POST" : routeRow.method;
        const payload = cfg.payload && typeof cfg.payload === "object" ? cfg.payload : {};
        const out = await appFunctions.executeRoute({
          appId: jobRow.app_id,
          scope: jobRow.scope,
          routeRow,
          method,
          rawBody: Buffer.from(JSON.stringify(payload), "utf8"),
          parsedBody: payload,
          query: {},
          headers: {},
          appUser: { id: "cron:" + jobRow.id, email: "", name: "Cron" },
          orgMembership: jobRow.org_id ? { org: { id: jobRow.org_id }, role: "owner" } : null,
        });
        if (out.status >= 400) {
          throw cronError(out.status, out.body?.error || `Rota hatası (${out.status})`);
        }
        summaryObj = { routeName: routeRow.name, status: out.status };
      } else if (jobRow.action_kind === "db_cleanup") {
        const days = Math.max(1, Math.min(3650, Number(cfg.olderThanDays) || 30));
        const cutoff = new Date(Date.now() - days * 86400000).toISOString().replace("T", " ").slice(0, 19);
        const info = q("DELETE FROM app_records WHERE scope=? AND collection=? AND (? = '' OR org_id=?) AND created < ?")
          .run(jobRow.scope, cfg.collection, jobRow.org_id || "", jobRow.org_id || "", cutoff);
        summaryObj = { collection: cfg.collection, olderThanDays: days, deleted: info.changes };
      } else if (jobRow.action_kind === "db_rollup") {
        const countRow = q("SELECT COUNT(*) AS c FROM app_records WHERE scope=? AND collection=? AND (? = '' OR org_id=?)")
          .get(jobRow.scope, cfg.sourceCollection, jobRow.org_id || "", jobRow.org_id || "");
        const count = countRow?.c || 0;
        const item = appBackend.createRecord(
          jobRow.scope,
          cfg.targetCollection,
          {
            sourceCollection: cfg.sourceCollection,
            count,
            label: cfg.label || `${cfg.sourceCollection} özeti`,
            jobName: jobRow.name,
            runAt: new Date().toISOString(),
          },
          { orgId: jobRow.org_id || "", systemWrite: true }
        );
        summaryObj = {
          sourceCollection: cfg.sourceCollection,
          targetCollection: cfg.targetCollection,
          count,
          recordId: item?.id || null,
        };
      } else {
        throw cronError(400, "Bilinmeyen görev türü.");
      }

      const run = recordRun(jobRow, {
        status: "ok",
        durationMs: Date.now() - t0,
        summary: JSON.stringify(summaryObj),
        trigger,
      });
      return { ok: true, run, summary: summaryObj, job: getJob(jobRow.app_id, jobRow.name) };
    } catch (err) {
      const msg = String(err?.message || err || "Görev hatası");
      const run = recordRun(jobRow, {
        status: "error",
        durationMs: Date.now() - t0,
        error: msg,
        trigger,
      });
      return { ok: false, error: msg, run, job: getJob(jobRow.app_id, jobRow.name) };
    } finally {
      inFlight.delete(jobRow.id);
    }
  }

  async function tickDueJobs(nowMs = Date.now()) {
    const due = q("SELECT * FROM app_cron_jobs WHERE enabled=1 AND next_run_at>0 AND next_run_at<=? ORDER BY next_run_at ASC LIMIT 20").all(nowMs);
    const results = [];
    for (const jobRow of due) {
      let nextRunAt = 0;
      try { nextRunAt = computeNextRunAt(jobRow.schedule, nowMs); } catch { nextRunAt = nowMs + 86400000; }
      q("UPDATE app_cron_jobs SET next_run_at=?, updated_at=? WHERE id=?").run(nextRunAt, nowMs, jobRow.id);
      const out = await executeJob(jobRow, { trigger: "schedule" });
      results.push({ id: jobRow.id, name: jobRow.name, ok: !!out.ok, skipped: !!out.skipped });
    }
    return { checked: due.length, ran: results.filter((r) => !r.skipped).length, results };
  }

  function resolveAdminContext(req, url, scope, { allowBearer = false } = {}) {
    let appToken = getHeader(req.headers, "x-gm-app-token").trim();
    if (!appToken && allowBearer) {
      const authH = getHeader(req.headers, "authorization").trim();
      if (/^bearer\s+/i.test(authH)) appToken = authH.slice(7).trim();
    }
    const appUser = appToken && appBackend?.getAppUserByToken ? appBackend.getAppUserByToken(scope, appToken) : null;
    if (!appUser) throw cronError(401, "Zamanlanmış görevleri görüntülemek için giriş yapın.");
    const orgId = (getHeader(req.headers, "x-gm-org") || url?.searchParams?.get("orgId") || "").trim();
    if (!orgId) throw cronError(403, "Organizasyon kimliği (X-GM-Org) gerekli.");
    const mem = appBackend?.getOrgMembership ? appBackend.getOrgMembership(scope, orgId, appUser.id) : null;
    if (!mem || !["owner", "admin"].includes(mem.role)) {
      throw cronError(403, "Bu işlem için organizasyon sahibi veya yöneticisi yetkisi gerekli.");
    }
    return { appUser, orgId, role: mem.role };
  }

  // Yayındaki uygulamalar için /_cron/... işleyicisi
  async function serveAppCron(req, res, a, parts = []) {
    try {
      const url = new URL(req.url || "/", "http://127.0.0.1");
      const scope = "pub:" + a.slug;
      const method = String(req.method || "GET").toUpperCase();
      const seg0 = parts[0] ? decodeURIComponent(parts[0]).toLowerCase() : "";
      const seg1 = parts[1] ? decodeURIComponent(parts[1]).toLowerCase() : "";
      const seg2 = parts[2] ? decodeURIComponent(parts[2]).toLowerCase() : "";
      const { orgId } = resolveAdminContext(req, url, scope, { allowBearer: true });

      if (method === "GET" && seg0 === "jobs" && !seg1) {
        return sendJson(res, 200, { jobs: listJobs(a.id, { orgId, includeAll: false }) });
      }
      if (method === "POST" && seg0 === "jobs" && seg1 && seg2 === "run") {
        const jobRow = getJobRow(a.id, seg1);
        if (!jobRow || (jobRow.org_id && jobRow.org_id !== orgId)) {
          return sendJson(res, 404, { ok: false, error: "Görev bulunamadı." });
        }
        const out = await executeJob(jobRow, { trigger: "manual" });
        return sendJson(res, 200, out);
      }
      if (method === "GET" && seg0 === "runs" && !seg1) {
        return sendJson(res, 200, { runs: listRuns(a.id, { orgId, includeAll: false, limit: 30 }) });
      }
      return sendJson(res, 404, { ok: false, error: "Bulunamadı." });
    } catch (err) {
      return sendJson(res, errStatus(err, 500), { ok: false, error: err?.message || "Cron hatası" });
    }
  }

  // ---------- Sahip Yönetim & Önizleme Uçları ----------
  if (route) {
    route("GET", "/api/apps/:id/cron/jobs", ({ user, params }) => {
      need(user, 401, "Giriş yapın");
      const a = ownApp(user, params.id);
      return { appId: a.id, jobs: listJobs(a.id), runs: listRuns(a.id, { limit: 30 }), presets: CRON_PRESETS };
    });

    route("PUT", "/api/apps/:id/cron/jobs", ({ user, params, body }) => {
      need(user, 401, "Giriş yapın");
      const a = ownApp(user, params.id);
      try {
        const scope = "pub:" + a.slug;
        const job = upsertJob(a.id, scope, body || {});
        return { ok: true, job, jobs: listJobs(a.id) };
      } catch (err) {
        fail(errStatus(err, 400), err?.message || "Görev kaydedilemedi.");
      }
    });

    route("DELETE", "/api/apps/:id/cron/jobs/:name", ({ user, params }) => {
      need(user, 401, "Giriş yapın");
      const a = ownApp(user, params.id);
      const out = deleteJob(a.id, decodeURIComponent(params.name || ""));
      return { ...out, jobs: listJobs(a.id) };
    });

    route("POST", "/api/apps/:id/cron/jobs/:name/run", async ({ user, params }) => {
      need(user, 401, "Giriş yapın");
      const a = ownApp(user, params.id);
      const jobRow = getJobRow(a.id, decodeURIComponent(params.name || ""));
      need(jobRow, 404, "Görev bulunamadı.");
      const out = await executeJob(jobRow, { trigger: "manual" });
      return { ...out, runs: listRuns(a.id, { limit: 30 }) };
    });

    route("GET", "/api/apps/:id/cron/runs", ({ user, params }) => {
      need(user, 401, "Giriş yapın");
      const a = ownApp(user, params.id);
      return { appId: a.id, runs: listRuns(a.id, { limit: 50 }) };
    });

    const previewApp = (user, req, url) => {
      need(user, 401, "Giriş yapın");
      const appId = getHeader(req.headers, "x-gm-app-id") || url.searchParams.get("appId") || "";
      need(appId, 400, "Önizleme cron işlemi için appId gerekli.");
      return ownApp(user, appId);
    };

    route("GET", "/api/gmdb/preview/cron/jobs", ({ user, req, url }) => {
      const a = previewApp(user, req, url);
      const orgId = (getHeader(req.headers, "x-gm-org") || url.searchParams.get("orgId") || "").trim();
      return { jobs: listJobs(a.id, { orgId, includeAll: !orgId }) };
    });

    route("POST", "/api/gmdb/preview/cron/jobs/:name/run", async ({ user, req, url, params }) => {
      const a = previewApp(user, req, url);
      const jobRow = getJobRow(a.id, decodeURIComponent(params.name || ""));
      need(jobRow, 404, "Görev bulunamadı.");
      return await executeJob(jobRow, { trigger: "manual" });
    });

    route("GET", "/api/gmdb/preview/cron/runs", ({ user, req, url }) => {
      const a = previewApp(user, req, url);
      const orgId = (getHeader(req.headers, "x-gm-org") || url.searchParams.get("orgId") || "").trim();
      return { runs: listRuns(a.id, { orgId, includeAll: !orgId, limit: 30 }) };
    });
  }

  return {
    listJobs,
    countJobs,
    getJob,
    upsertJob,
    deleteJob,
    listRuns,
    executeJob,
    tickDueJobs,
    serveAppCron,
  };
}
