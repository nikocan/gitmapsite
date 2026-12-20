// Gitmapp v9.52.3 — Kredi Korumalı Otomatik Onarım, Kredi Tavanı ve Dondurma (Salt-Okunur) Modu
// K5 uyumu: yalnız yerel sunucu modülleri kullanılır, dış bağımlılık yok.
// K6 uyumu: yalnız eklemeli şema (mevcut tablolar silinmez).
import { scriptErrors } from "./quality.mjs";

export const DAILY_FREE_REPAIR_QUOTA = 5;

function clampInt(val, min, max, fallback = 0) {
  if (val === undefined || val === null || val === "") return fallback;
  const n = Math.floor(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function sanitizeGuardInput(body = {}, existing = null) {
  const prev = existing || {
    monthlyCap: 0,
    perTaskCap: 0,
    autoPauseBelow: 0,
    freezeMode: false,
    freezeReason: "",
  };
  const monthlyCap = body?.monthlyCap !== undefined ? clampInt(body.monthlyCap, 0, 100000, prev.monthlyCap) : prev.monthlyCap;
  const perTaskCap = body?.perTaskCap !== undefined ? clampInt(body.perTaskCap, 0, 10000, prev.perTaskCap) : prev.perTaskCap;
  const autoPauseBelow = body?.autoPauseBelow !== undefined ? clampInt(body.autoPauseBelow, 0, 100000, prev.autoPauseBelow) : prev.autoPauseBelow;
  const freezeMode = body?.freezeMode !== undefined ? Boolean(body.freezeMode) : Boolean(prev.freezeMode);
  const freezeReason = body?.freezeReason !== undefined
    ? String(body.freezeReason || "").trim().slice(0, 140)
    : String(prev.freezeReason || "").slice(0, 140);
  return { monthlyCap, perTaskCap, autoPauseBelow, freezeMode, freezeReason };
}

export function evaluateCreditCap({
  guard,
  requestedCredits,
  balance,
  monthSpent,
  isAdminUser = false,
  freeRepair = false,
}) {
  const reqCr = Number(requestedCredits) || 0;
  if (isAdminUser || freeRepair || reqCr <= 0) return { allowed: true };
  const g = guard || {};
  const bal = Number(balance) || 0;
  const spent = Number(monthSpent) || 0;

  if (g.perTaskCap > 0 && reqCr > g.perTaskCap) {
    return {
      allowed: false,
      status: 409,
      code: "per_task_cap",
      message: `İşlem başı kredi tavanı aşıldı (${reqCr} > ${g.perTaskCap}). Hesabım › Kredi Koruması bölümünden tavanı yükseltebilirsin.`,
    };
  }
  if (g.monthlyCap > 0 && (spent + reqCr) > g.monthlyCap) {
    return {
      allowed: false,
      status: 409,
      code: "monthly_cap",
      message: `Aylık kredi tavanı aşıldı (bu ay ${spent}, işlem ${reqCr}, tavan ${g.monthlyCap}). Hesabım › Kredi Koruması bölümünden tavanı güncelleyebilirsin.`,
    };
  }
  if (g.autoPauseBelow > 0 && (bal - reqCr) < g.autoPauseBelow) {
    return {
      allowed: false,
      status: 409,
      code: "auto_pause_below",
      message: `Otomatik duraklatma eşiğine ulaşıldı (kalan ${Math.max(0, bal - reqCr)} < eşik ${g.autoPauseBelow}). İşlem kredi harcamadan durduruldu.`,
    };
  }
  return { allowed: true };
}

export function qualifiesForFreeRepair({ kind, body, scriptErrorsFn = scriptErrors } = {}) {
  const html = typeof body?.html === "string" ? body.html : "";
  if (!html.trim()) return { qualified: false, repairKind: null };

  const evidenceList = Array.isArray(body?.repairEvidence)
    ? body.repairEvidence.map((x) => String(x || "").trim()).filter(Boolean)
    : [];
  const hasEvidence = evidenceList.length > 0;

  if (kind === "build") {
    const mode = body?.repairMode;
    if ((mode === "auto_preview" || mode === "preview_fix") && hasEvidence) {
      return { qualified: true, repairKind: mode };
    }
    return { qualified: false, repairKind: null };
  }

  if (kind === "review") {
    if (body?.repairFix === true) {
      let syntaxErrCount = 0;
      try { syntaxErrCount = (scriptErrorsFn?.(html) || []).length; } catch { syntaxErrCount = 0; }
      if (syntaxErrCount > 0 || hasEvidence) {
        return { qualified: true, repairKind: "review_fix" };
      }
    }
    return { qualified: false, repairKind: null };
  }

  return { qualified: false, repairKind: null };
}

export function registerCreditGuard({
  db,
  route,
  need,
  HttpErr,
  isAdmin = () => false,
  scriptErrorsFn = scriptErrors,
}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_credit_guards (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      monthly_cap INTEGER NOT NULL DEFAULT 0,
      per_task_cap INTEGER NOT NULL DEFAULT 0,
      auto_pause_below INTEGER NOT NULL DEFAULT 0,
      freeze_mode INTEGER NOT NULL DEFAULT 0,
      freeze_reason TEXT NOT NULL DEFAULT '',
      updated TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS free_repair_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL DEFAULT 'auto_preview',
      app_id TEXT DEFAULT '',
      credits_saved INTEGER NOT NULL DEFAULT 0,
      day TEXT NOT NULL,
      created TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS free_repair_user_day_idx ON free_repair_log(user_id, day);
  `);

  const q = (s) => db.prepare(s);
  const todayStr = () => new Date().toISOString().slice(0, 10);
  const monthStartStr = () => new Date().toISOString().slice(0, 7) + "-01 00:00:00";
  const dayStartStr = () => todayStr() + " 00:00:00";

  function throwCoded(status, message, code) {
    if (HttpErr) {
      const err = new HttpErr(status, message);
      err.extra = { ...(err.extra || {}), code };
      throw err;
    }
    const err = new Error(message);
    err.status = status;
    err.code = code;
    err.extra = { code };
    throw err;
  }

  function hasTable(name) {
    try {
      return !!q("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name);
    } catch {
      return false;
    }
  }

  function getGuard(userId) {
    const empty = { monthlyCap: 0, perTaskCap: 0, autoPauseBelow: 0, freezeMode: false, freezeReason: "", updated: null };
    if (!userId) return empty;
    try {
      const row = q("SELECT * FROM user_credit_guards WHERE user_id=?").get(userId);
      if (!row) return empty;
      return {
        monthlyCap: Number(row.monthly_cap) || 0,
        perTaskCap: Number(row.per_task_cap) || 0,
        autoPauseBelow: Number(row.auto_pause_below) || 0,
        freezeMode: !!row.freeze_mode,
        freezeReason: row.freeze_reason || "",
        updated: row.updated || null,
      };
    } catch {
      return empty;
    }
  }

  function saveGuard(userId, next) {
    q(`
      INSERT INTO user_credit_guards(user_id, monthly_cap, per_task_cap, auto_pause_below, freeze_mode, freeze_reason, updated)
      VALUES(?,?,?,?,?,?,datetime('now'))
      ON CONFLICT(user_id) DO UPDATE SET
        monthly_cap=excluded.monthly_cap,
        per_task_cap=excluded.per_task_cap,
        auto_pause_below=excluded.auto_pause_below,
        freeze_mode=excluded.freeze_mode,
        freeze_reason=excluded.freeze_reason,
        updated=datetime('now')
    `).run(userId, next.monthlyCap, next.perTaskCap, next.autoPauseBelow, next.freezeMode ? 1 : 0, next.freezeReason);
    return getGuard(userId);
  }

  function monthSpentFor(userId) {
    if (!userId || !hasTable("usage")) return 0;
    try {
      return Number(q("SELECT COALESCE(SUM(credits),0) s FROM usage WHERE user_id=? AND created>=?").get(userId, monthStartStr())?.s) || 0;
    } catch {
      return 0;
    }
  }

  function todaySpentFor(userId) {
    if (!userId || !hasTable("usage")) return 0;
    try {
      return Number(q("SELECT COALESCE(SUM(credits),0) s FROM usage WHERE user_id=? AND created>=?").get(userId, dayStartStr())?.s) || 0;
    } catch {
      return 0;
    }
  }

  function freeRepairStatus(userId) {
    if (!userId) return { used: 0, remaining: 0, allowed: false, totalSaved: 0 };
    try {
      const used = Number(q("SELECT COUNT(*) n FROM free_repair_log WHERE user_id=? AND day=?").get(userId, todayStr())?.n) || 0;
      const totalSaved = Number(q("SELECT COALESCE(SUM(credits_saved),0) s FROM free_repair_log WHERE user_id=?").get(userId)?.s) || 0;
      const remaining = Math.max(0, DAILY_FREE_REPAIR_QUOTA - used);
      return { used, remaining, allowed: remaining > 0, totalSaved };
    } catch {
      return { used: 0, remaining: DAILY_FREE_REPAIR_QUOTA, allowed: true, totalSaved: 0 };
    }
  }

  function recordFreeRepair(userId, { kind = "auto_preview", appId = "", creditsSaved = 0 } = {}) {
    if (!userId) return;
    const safeKind = ["auto_preview", "preview_fix", "review_fix"].includes(kind) ? kind : "auto_preview";
    q("INSERT INTO free_repair_log(user_id, kind, app_id, credits_saved, day) VALUES(?,?,?,?,?)")
      .run(userId, safeKind, String(appId || "").slice(0, 80), Math.max(0, Math.floor(Number(creditsSaved) || 0)), todayStr());
  }

  function summaryFor(user) {
    const uid = user?.id;
    const guard = getGuard(uid);
    const fr = freeRepairStatus(uid);
    let balance = 0;
    if (uid && hasTable("users")) {
      try { balance = Number(q("SELECT credits FROM users WHERE id=?").get(uid)?.credits) || 0; } catch {}
    }
    return {
      guard,
      stats: {
        monthSpent: monthSpentFor(uid),
        todaySpent: todaySpentFor(uid),
        freeRepairsUsedToday: fr.used,
        freeRepairsRemaining: fr.remaining,
        dailyFreeRepairQuota: DAILY_FREE_REPAIR_QUOTA,
        totalCreditsSaved: fr.totalSaved,
        balance,
        unlimitedCredits: !!isAdmin(user),
      },
    };
  }

  function assertNotFrozen(user, _action = "write", { unfreezeApply = false } = {}) {
    if (!user || unfreezeApply) return;
    const guard = getGuard(user.id);
    if (guard.freezeMode) {
      throwCoded(
        423,
        "Dondurma (Salt-Okunur) modu açık: kod, proje ve yayın yazımları kilitli. Değişiklik için Dondurma modunu kapat ya da Sohbet/Planla kipini kullan.",
        "freeze_mode"
      );
    }
  }

  function assertWithinCaps(user, requestedCredits, balance, { freeRepair = false } = {}) {
    if (!user) return;
    const guard = getGuard(user.id);
    const res = evaluateCreditCap({
      guard,
      requestedCredits,
      balance,
      monthSpent: monthSpentFor(user.id),
      isAdminUser: !!isAdmin(user),
      freeRepair,
    });
    if (!res.allowed) {
      throwCoded(res.status || 409, res.message, res.code);
    }
  }

  function checkFreeRepair(user, kind, body) {
    if (!user) return { freeRepair: false, repairKind: null, quotaExhausted: false };
    const qual = qualifiesForFreeRepair({ kind, body, scriptErrorsFn });
    if (!qual.qualified) return { freeRepair: false, repairKind: null, quotaExhausted: false };
    const st = freeRepairStatus(user.id);
    if (!st.allowed) return { freeRepair: false, repairKind: null, quotaExhausted: true };
    return { freeRepair: true, repairKind: qual.repairKind, remainingAfter: st.remaining - 1, quotaExhausted: false };
  }

  // ---------- HTTP Rotaları ----------
  route("GET", "/api/me/credit-guard", ({ user }) => {
    need(user, 401, "Giriş yapın");
    return summaryFor(user);
  });

  route("PUT", "/api/me/credit-guard", ({ user, body }) => {
    need(user, 401, "Giriş yapın");
    const existing = getGuard(user.id);
    const next = sanitizeGuardInput(body, existing);
    saveGuard(user.id, next);
    return { ok: true, ...summaryFor(user) };
  });

  route("POST", "/api/me/credit-guard/freeze", ({ user, body }) => {
    need(user, 401, "Giriş yapın");
    const existing = getGuard(user.id);
    const next = {
      ...existing,
      freezeMode: Boolean(body?.enabled),
      freezeReason: body?.reason !== undefined ? String(body.reason || "").trim().slice(0, 140) : existing.freezeReason,
    };
    saveGuard(user.id, next);
    return { ok: true, ...summaryFor(user) };
  });

  return {
    getGuard,
    monthSpentFor,
    todaySpentFor,
    freeRepairStatus,
    recordFreeRepair,
    summaryFor,
    assertNotFrozen,
    assertWithinCaps,
    checkFreeRepair,
  };
}
