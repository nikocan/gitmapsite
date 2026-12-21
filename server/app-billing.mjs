// Gitmapp SaaS Faz 3 (v9.52.10): Stripe / iyzico Abonelik & Plan Kotası (window.GitmappBilling)
// K5 uyumu: yalnızca node:crypto yerleşik modülü kullanılır; sıfır harici npm bağımlılığı.
// K6 uyumu: yalnızca ekleyici SQLite tabloları (CREATE TABLE IF NOT EXISTS).
// Güvenlik: Canlı /_billing/checkout doğrulanmış ödeme olmadan ücretli plan açmaz; Stripe & iyzico webhook
// imzaları HMAC-SHA256 + timingSafeEqual ile doğrulanır ve app_billing_events ile idempotent işlenir.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const MAX_PLANS_PER_APP = 12;
export const MAX_BILLING_BODY_BYTES = 262144;
export const VALID_BILLING_CURRENCIES = Object.freeze(["TRY", "USD", "EUR"]);
export const VALID_BILLING_INTERVALS = Object.freeze(["month", "year", "one_time"]);
export const PLAN_CODE_RE = /^[a-z0-9][a-z0-9_-]{1,31}$/;

const DEFAULT_PLANS = [
  {
    code: "free",
    name: "Başlangıç",
    priceCents: 0,
    currency: "TRY",
    interval: "month",
    maxMembers: 3,
    maxRecords: 200,
    maxFnCallsDay: 100,
    features: ["3 ekip üyesi", "200 organizasyon kaydı", "Günde 100 API çağrısı"],
    sortOrder: 0,
  },
  {
    code: "pro",
    name: "Pro",
    priceCents: 49900,
    currency: "TRY",
    interval: "month",
    maxMembers: 15,
    maxRecords: 5000,
    maxFnCallsDay: 2000,
    features: ["15 ekip üyesi", "5.000 organizasyon kaydı", "Günde 2.000 API çağrısı", "Öncelikli destek"],
    sortOrder: 1,
  },
  {
    code: "enterprise",
    name: "Kurumsal",
    priceCents: 199900,
    currency: "TRY",
    interval: "month",
    maxMembers: 200,
    maxRecords: 50000,
    maxFnCallsDay: 20000,
    features: ["200 ekip üyesi", "50.000 organizasyon kaydı", "Günde 20.000 API çağrısı", "Özel SLA"],
    sortOrder: 2,
  },
];

function billError(status, message, code = "") {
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

export function validPlanCode(code) {
  return typeof code === "string" && PLAN_CODE_RE.test(code.trim().toLowerCase());
}

export function buildIyzicoAuthHeader(apiKey, secretKey, uriPath, bodyStr = "", randomKey = "") {
  const rnd = String(randomKey || randomBytes(12).toString("hex"));
  const sig = createHmac("sha256", String(secretKey || ""))
    .update(rnd + String(uriPath || "") + String(bodyStr || ""))
    .digest("hex");
  const payload = `apiKey:${apiKey}&randomKey:${rnd}&signature:${sig}`;
  return "IYZWSv2 " + Buffer.from(payload, "utf8").toString("base64");
}

export function verifyStripeWebhookSignature(rawBody, sigHeader, secret, nowSec = Math.floor(Date.now() / 1000)) {
  if (!secret || typeof secret !== "string") return false;
  const sig = String(sigHeader || "").trim();
  if (!sig) return false;
  const items = sig.split(",").map((s) => s.trim());
  const tPart = items.find((x) => x.startsWith("t="));
  const v1Parts = items.filter((x) => x.startsWith("v1=")).map((x) => x.slice(3).trim().toLowerCase());
  if (!tPart || !v1Parts.length) return false;
  const ts = Number(tPart.slice(2));
  if (!Number.isFinite(ts) || Math.abs(nowSec - ts) > 600) return false;
  const rawStr = Buffer.isBuffer(rawBody) ? rawBody.toString("utf8") : String(rawBody ?? "");
  const expected = createHmac("sha256", secret).update(`${ts}.${rawStr}`).digest("hex");
  const expBuf = Buffer.from(expected, "hex");
  return v1Parts.some((v) => {
    if (!/^[0-9a-f]{64}$/.test(v)) return false;
    return timingSafeEqual(Buffer.from(v, "hex"), expBuf);
  });
}

export function verifyIyzicoWebhookSignature(rawBody, sigHeader, secret) {
  if (!secret || typeof secret !== "string") return false;
  const sig = String(sigHeader || "").trim().replace(/^sha256=/i, "").toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(sig)) return false;
  const payload = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody ?? ""), "utf8");
  const expected = createHmac("sha256", secret).update(payload).digest("hex");
  return timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(expected, "hex"));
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

function readRawBody(req, maxBytes = MAX_BILLING_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (ch) => {
      size += ch.length;
      if (size > maxBytes) {
        req.destroy();
        reject(billError(413, "İstek gövdesi çok büyük."));
        return;
      }
      chunks.push(ch);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function sendJson(res, status, obj) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(JSON.stringify(obj));
}

function safeJson(str, fb) {
  try { return JSON.parse(str); } catch { return fb; }
}

function isSafeRedirectUrl(rawUrl) {
  if (!rawUrl) return false;
  try {
    const u = new URL(String(rawUrl));
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export function registerAppBilling({
  db,
  route,
  need,
  HttpErr,
  ownApp,
  appBackend,
  appFunctions,
  appHost = "app.gitmapp.com",
  fetchImpl = globalThis.fetch,
}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS app_plans (
      id TEXT PRIMARY KEY,
      app_id TEXT NOT NULL,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      price_cents INTEGER NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'TRY',
      interval TEXT NOT NULL DEFAULT 'month',
      max_members INTEGER NOT NULL DEFAULT 3,
      max_records INTEGER NOT NULL DEFAULT 200,
      max_fn_calls_day INTEGER NOT NULL DEFAULT 100,
      features_json TEXT NOT NULL DEFAULT '[]',
      stripe_price_id TEXT DEFAULT '',
      iyzico_plan_code TEXT DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL,
      UNIQUE (app_id, code)
    );
    CREATE TABLE IF NOT EXISTS app_subscriptions (
      id TEXT PRIMARY KEY,
      app_id TEXT NOT NULL,
      scope TEXT NOT NULL,
      org_id TEXT NOT NULL,
      user_id TEXT DEFAULT '',
      plan_code TEXT NOT NULL DEFAULT 'free',
      status TEXT NOT NULL DEFAULT 'active',
      provider TEXT NOT NULL DEFAULT 'free',
      provider_sub_id TEXT DEFAULT '',
      provider_customer_id TEXT DEFAULT '',
      current_period_end INTEGER DEFAULT 0,
      cancel_at_period_end INTEGER DEFAULT 0,
      updated_at INTEGER NOT NULL,
      UNIQUE (scope, org_id)
    );
    CREATE TABLE IF NOT EXISTS app_checkout_sessions (
      id TEXT PRIMARY KEY,
      app_id TEXT NOT NULL,
      scope TEXT NOT NULL,
      org_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      plan_code TEXT NOT NULL,
      provider TEXT NOT NULL,
      amount_cents INTEGER NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'TRY',
      status TEXT NOT NULL DEFAULT 'pending',
      external_id TEXT DEFAULT '',
      checkout_url TEXT DEFAULT '',
      created_at INTEGER NOT NULL,
      completed_at INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS app_billing_events (
      id TEXT PRIMARY KEY,
      app_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      event_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'processed',
      created_at INTEGER NOT NULL,
      UNIQUE (app_id, provider, event_id)
    );
  `);

  const q = (s) => db.prepare(s);
  const fail = (status, msg) => {
    if (HttpErr) throw new HttpErr(status, msg);
    throw billError(status, msg);
  };

  function pubPlan(r) {
    if (!r) return null;
    const feats = safeJson(r.features_json || "[]", []);
    return {
      id: r.id,
      code: r.code,
      name: r.name,
      priceCents: Number(r.price_cents) || 0,
      currency: r.currency || "TRY",
      interval: r.interval || "month",
      maxMembers: Number(r.max_members) || 1,
      maxRecords: Number(r.max_records) || 1,
      maxFnCallsDay: Number(r.max_fn_calls_day) || 0,
      features: Array.isArray(feats) ? feats : [],
      stripePriceId: r.stripe_price_id || "",
      iyzicoPlanCode: r.iyzico_plan_code || "",
      active: !!r.active,
      sortOrder: Number(r.sort_order) || 0,
      updatedAt: r.updated_at,
    };
  }

  function listPlans(appId, { activeOnly = false } = {}) {
    const sql = activeOnly
      ? "SELECT * FROM app_plans WHERE app_id=? AND active=1 ORDER BY sort_order ASC, price_cents ASC, code ASC"
      : "SELECT * FROM app_plans WHERE app_id=? ORDER BY sort_order ASC, price_cents ASC, code ASC";
    return q(sql).all(appId).map(pubPlan);
  }

  function countPlans(appId) {
    return q("SELECT COUNT(*) AS c FROM app_plans WHERE app_id=?").get(appId)?.c || 0;
  }

  function countActiveSubscriptions(appId) {
    return q("SELECT COUNT(*) AS c FROM app_subscriptions WHERE app_id=? AND status='active' AND plan_code!='free'").get(appId)?.c || 0;
  }

  function getPlan(appId, code) {
    const c = String(code || "").trim().toLowerCase();
    if (!validPlanCode(c)) return null;
    return pubPlan(q("SELECT * FROM app_plans WHERE app_id=? AND code=?").get(appId, c));
  }

  function upsertPlan(appId, input = {}) {
    const code = String(input.code || "").trim().toLowerCase();
    if (!validPlanCode(code)) {
      throw billError(400, "Plan kodu küçük harf, rakam, - veya _ içermelidir (2-32 karakter).");
    }
    const name = String(input.name || "").trim().slice(0, 60);
    if (!name) throw billError(400, "Plan adı boş olamaz.");
    const priceCents = Math.max(0, Math.min(100000000, Math.round(Number(input.priceCents ?? input.price_cents ?? 0) || 0)));
    const currency = String(input.currency || "TRY").trim().toUpperCase();
    if (!VALID_BILLING_CURRENCIES.includes(currency)) {
      throw billError(400, "Para birimi TRY, USD veya EUR olmalıdır.");
    }
    const interval = String(input.interval || "month").trim().toLowerCase();
    if (!VALID_BILLING_INTERVALS.includes(interval)) {
      throw billError(400, "Faturalandırma aralığı month, year veya one_time olmalıdır.");
    }
    const maxMembers = Math.max(1, Math.min(100000, Math.floor(Number(input.maxMembers ?? input.max_members ?? 3) || 3)));
    const maxRecords = Math.max(1, Math.min(10000000, Math.floor(Number(input.maxRecords ?? input.max_records ?? 200) || 200)));
    const maxFnCallsDay = Math.max(0, Math.min(10000000, Math.floor(Number(input.maxFnCallsDay ?? input.max_fn_calls_day ?? 100) || 100)));
    const features = Array.isArray(input.features)
      ? input.features.map((x) => String(x || "").trim().slice(0, 120)).filter(Boolean).slice(0, 20)
      : (typeof input.features === "string"
        ? input.features.split(/\n|,/).map((x) => x.trim().slice(0, 120)).filter(Boolean).slice(0, 20)
        : []);
    const stripePriceId = String(input.stripePriceId ?? input.stripe_price_id ?? "").trim().slice(0, 120);
    const iyzicoPlanCode = String(input.iyzicoPlanCode ?? input.iyzico_plan_code ?? "").trim().slice(0, 120);
    const active = input.active === undefined ? 1 : (input.active ? 1 : 0);
    const sortOrder = Math.max(0, Math.min(999, Math.floor(Number(input.sortOrder ?? input.sort_order ?? 0) || 0)));

    const existing = q("SELECT id FROM app_plans WHERE app_id=? AND code=?").get(appId, code);
    if (!existing && countPlans(appId) >= MAX_PLANS_PER_APP) {
      throw billError(409, `Uygulama başına en fazla ${MAX_PLANS_PER_APP} plan tanımlanabilir.`);
    }
    const id = existing?.id || "pl_" + randomBytes(8).toString("hex");
    const now = Date.now();
    q(`INSERT INTO app_plans (id, app_id, code, name, price_cents, currency, interval, max_members, max_records, max_fn_calls_day, features_json, stripe_price_id, iyzico_plan_code, active, sort_order, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(app_id, code) DO UPDATE SET
         name=excluded.name,
         price_cents=excluded.price_cents,
         currency=excluded.currency,
         interval=excluded.interval,
         max_members=excluded.max_members,
         max_records=excluded.max_records,
         max_fn_calls_day=excluded.max_fn_calls_day,
         features_json=excluded.features_json,
         stripe_price_id=excluded.stripe_price_id,
         iyzico_plan_code=excluded.iyzico_plan_code,
         active=excluded.active,
         sort_order=excluded.sort_order,
         updated_at=excluded.updated_at`)
      .run(id, appId, code, name, priceCents, currency, interval, maxMembers, maxRecords, maxFnCallsDay, JSON.stringify(features), stripePriceId, iyzicoPlanCode, active, sortOrder, now);
    return getPlan(appId, code);
  }

  function deletePlan(appId, code) {
    const c = String(code || "").trim().toLowerCase();
    if (!validPlanCode(c)) throw billError(400, "Geçersiz plan kodu.");
    const info = q("DELETE FROM app_plans WHERE app_id=? AND code=?").run(appId, c);
    return { ok: true, deleted: info.changes > 0 };
  }

  function seedDefaultPlans(appId) {
    for (const p of DEFAULT_PLANS) upsertPlan(appId, p);
    return listPlans(appId);
  }

  function getOrgSubscription(scope, orgId) {
    if (!scope || !orgId) return null;
    const row = q("SELECT * FROM app_subscriptions WHERE scope=? AND org_id=?").get(scope, orgId);
    if (!row) return null;
    return {
      id: row.id,
      appId: row.app_id,
      scope: row.scope,
      orgId: row.org_id,
      userId: row.user_id || "",
      planCode: row.plan_code || "free",
      status: row.status || "active",
      provider: row.provider || "free",
      providerSubId: row.provider_sub_id || "",
      providerCustomerId: row.provider_customer_id || "",
      currentPeriodEnd: Number(row.current_period_end) || 0,
      cancelAtPeriodEnd: !!row.cancel_at_period_end,
      updatedAt: row.updated_at,
    };
  }

  function resolveEffectivePlan(appId, scope, orgId) {
    const allPlans = listPlans(appId);
    if (!allPlans.length) return { hasPlans: false, plan: null, subscription: getOrgSubscription(scope, orgId) };
    const sub = getOrgSubscription(scope, orgId);
    const expired = !!(sub && sub.currentPeriodEnd > 0 && sub.currentPeriodEnd < Date.now());
    const activeCode = (sub && sub.status === "active" && !expired) ? sub.planCode : "free";
    let plan = allPlans.find((p) => p.code === activeCode) || allPlans.find((p) => p.code === "free") || allPlans.find((p) => p.priceCents === 0) || allPlans[0];
    return { hasPlans: true, plan, subscription: sub };
  }

  function getOrgUsage(appId, scope, orgId) {
    let members = 0;
    let records = 0;
    let fnCallsDay = 0;
    try { members = q("SELECT COUNT(*) AS c FROM app_org_members WHERE scope=? AND org_id=?").get(scope, orgId)?.c || 0; } catch {}
    try { records = q("SELECT COUNT(*) AS c FROM app_records WHERE scope=? AND org_id=?").get(scope, orgId)?.c || 0; } catch {}
    try {
      const hasDaily = !!q("SELECT 1 FROM sqlite_master WHERE type='table' AND name='app_fn_usage_daily'").get();
      if (hasDaily) {
        const dayUtc = new Date().toISOString().slice(0, 10);
        fnCallsDay = q("SELECT calls FROM app_fn_usage_daily WHERE app_id=? AND scope=? AND org_id=? AND day_utc=?").get(appId, scope, orgId, dayUtc)?.calls || 0;
      } else {
        const since = Date.now() - 86400000;
        fnCallsDay = q("SELECT COUNT(*) AS c FROM app_route_logs WHERE app_id=? AND created_at>=?").get(appId, since)?.c || 0;
      }
    } catch {}
    return { members, records, fnCallsDay };
  }

  function getOrgBillingStatus(appId, scope, orgId) {
    const { hasPlans, plan, subscription } = resolveEffectivePlan(appId, scope, orgId);
    const usage = getOrgUsage(appId, scope, orgId);
    return {
      hasPlans,
      orgId,
      planCode: plan?.code || "free",
      plan,
      subscription: subscription || {
        orgId,
        planCode: plan?.code || "free",
        status: "active",
        provider: "free",
        currentPeriodEnd: 0,
        cancelAtPeriodEnd: false,
      },
      usage,
      limits: plan ? {
        maxMembers: plan.maxMembers,
        maxRecords: plan.maxRecords,
        maxFnCallsDay: plan.maxFnCallsDay,
      } : null,
    };
  }

  function activateSubscription({ appId, scope, orgId, userId = "", planCode, provider = "free", providerSubId = "", providerCustomerId = "", periodDays = 30 }) {
    const now = Date.now();
    const code = validPlanCode(planCode) ? planCode.toLowerCase() : "free";
    const periodEnd = periodDays > 0 ? now + periodDays * 86400000 : 0;
    const existing = q("SELECT id FROM app_subscriptions WHERE scope=? AND org_id=?").get(scope, orgId);
    const id = existing?.id || "sub_" + randomBytes(8).toString("hex");
    q(`INSERT INTO app_subscriptions (id, app_id, scope, org_id, user_id, plan_code, status, provider, provider_sub_id, provider_customer_id, current_period_end, cancel_at_period_end, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, 0, ?)
       ON CONFLICT(scope, org_id) DO UPDATE SET
         app_id=excluded.app_id,
         user_id=COALESCE(NULLIF(excluded.user_id,''), app_subscriptions.user_id),
         plan_code=excluded.plan_code,
         status='active',
         provider=excluded.provider,
         provider_sub_id=COALESCE(NULLIF(excluded.provider_sub_id,''), app_subscriptions.provider_sub_id),
         provider_customer_id=COALESCE(NULLIF(excluded.provider_customer_id,''), app_subscriptions.provider_customer_id),
         current_period_end=excluded.current_period_end,
         cancel_at_period_end=0,
         updated_at=excluded.updated_at`)
      .run(id, appId, scope, orgId, String(userId || ""), code, String(provider || "free"), String(providerSubId || ""), String(providerCustomerId || ""), periodEnd, now);
    try {
      q("UPDATE app_orgs SET plan=?, updated=datetime('now') WHERE scope=? AND id=?").run(code, scope, orgId);
    } catch {}
    return getOrgSubscription(scope, orgId);
  }

  function cancelSubscription({ appId, scope, orgId, immediate = false }) {
    const now = Date.now();
    const existing = getOrgSubscription(scope, orgId);
    if (!existing) return getOrgBillingStatus(appId, scope, orgId);
    if (immediate) {
      q("UPDATE app_subscriptions SET plan_code='free', status='cancelled', cancel_at_period_end=0, updated_at=? WHERE scope=? AND org_id=?").run(now, scope, orgId);
      try {
        q("UPDATE app_orgs SET plan='free', updated=datetime('now') WHERE scope=? AND id=?").run(scope, orgId);
      } catch {}
    } else {
      q("UPDATE app_subscriptions SET cancel_at_period_end=1, updated_at=? WHERE scope=? AND org_id=?").run(now, scope, orgId);
    }
    return getOrgBillingStatus(appId, scope, orgId);
  }

  function checkOrgQuota({ appId, scope, orgId, metric }) {
    if (!appId || !scope || !orgId) return { allowed: true };
    const { hasPlans, plan } = resolveEffectivePlan(appId, scope, orgId);
    if (!hasPlans || !plan) return { allowed: true };
    const usage = getOrgUsage(appId, scope, orgId);
    if (metric === "members" && usage.members >= plan.maxMembers) {
      throw billError(402, `QUOTA_EXCEEDED: Plan üye limiti doldu (${usage.members}/${plan.maxMembers}). Daha yüksek bir plana geçin.`, "QUOTA_EXCEEDED");
    }
    if (metric === "records" && usage.records >= plan.maxRecords) {
      throw billError(402, `QUOTA_EXCEEDED: Plan kayıt limiti doldu (${usage.records}/${plan.maxRecords}). Daha yüksek bir plana geçin.`, "QUOTA_EXCEEDED");
    }
    if (metric === "fn_calls" && plan.maxFnCallsDay >= 0 && usage.fnCallsDay >= plan.maxFnCallsDay) {
      throw billError(402, `QUOTA_EXCEEDED: Günlük API çağrı limiti doldu (${usage.fnCallsDay}/${plan.maxFnCallsDay}). Daha yüksek bir plana geçin.`, "QUOTA_EXCEEDED");
    }
    return { allowed: true, planCode: plan.code, usage };
  }

  function resolveAppIdFromScope(scope) {
    const s = String(scope || "");
    if (s.startsWith("pub:")) {
      const slug = s.slice(4);
      const row = q("SELECT id FROM apps WHERE slug=? LIMIT 1").get(slug);
      return row?.id || "";
    }
    if (s.startsWith("prev:")) {
      const parts = s.split(":");
      const candidate = parts.slice(2).join(":");
      if (candidate) {
        const row = q("SELECT id FROM apps WHERE id=? LIMIT 1").get(candidate);
        if (row?.id) return row.id;
      }
    }
    return "";
  }

  function checkOrgQuotaByScope({ appId, scope, orgId, metric }) {
    const resolvedAppId = appId || resolveAppIdFromScope(scope);
    if (!resolvedAppId || !orgId) return { allowed: true };
    return checkOrgQuota({ appId: resolvedAppId, scope, orgId, metric });
  }

  function recordBillingEvent(appId, provider, eventId, eventType) {
    try {
      q("INSERT INTO app_billing_events (id, app_id, provider, event_id, event_type, status, created_at) VALUES (?, ?, ?, ?, ?, 'processed', ?)")
        .run("bev_" + randomBytes(8).toString("hex"), appId, provider, String(eventId), String(eventType || "unknown"), Date.now());
      return true;
    } catch {
      return false; // Duplicate (idempotent skip)
    }
  }

  async function startCheckout({
    appId,
    scope,
    orgId,
    userId,
    userEmail = "",
    planCode,
    provider = "stripe",
    successUrl = "",
    cancelUrl = "",
    allowTestMode = false,
  }) {
    const plan = getPlan(appId, planCode);
    if (!plan || !plan.active) throw billError(404, "Seçilen plan bulunamadı.");
    const prov = String(provider || "stripe").trim().toLowerCase();

    // Ücretsiz plana geçiş/düşürme doğrudan tamamlanır
    if (plan.priceCents <= 0) {
      const sub = activateSubscription({ appId, scope, orgId, userId, planCode: plan.code, provider: "free", periodDays: 0 });
      return { ok: true, provider: "free", status: "active", planCode: plan.code, subscription: sub };
    }

    if (prov === "test") {
      if (!allowTestMode) throw billError(403, "Test ödeme modu canlı yayında kapalıdır.");
      const checkoutId = "chk_" + randomBytes(8).toString("hex");
      const now = Date.now();
      q(`INSERT INTO app_checkout_sessions (id, app_id, scope, org_id, user_id, plan_code, provider, amount_cents, currency, status, external_id, checkout_url, created_at, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, 'test', ?, ?, 'completed', ?, '', ?, ?)`)
        .run(checkoutId, appId, scope, orgId, userId, plan.code, plan.priceCents, plan.currency, checkoutId, now, now);
      const sub = activateSubscription({ appId, scope, orgId, userId, planCode: plan.code, provider: "test", providerSubId: checkoutId, periodDays: plan.interval === "year" ? 365 : 30 });
      return { ok: true, checkoutId, provider: "test", status: "active", planCode: plan.code, subscription: sub };
    }

    const secrets = appFunctions?.getDecryptedSecretsMap ? appFunctions.getDecryptedSecretsMap(appId) : {};
    const checkoutId = "chk_" + randomBytes(8).toString("hex");
    const fallbackUrl = `https://${appHost}`;
    const okUrl = isSafeRedirectUrl(successUrl) ? successUrl : fallbackUrl;
    const errUrl = isSafeRedirectUrl(cancelUrl) ? cancelUrl : fallbackUrl;

    if (prov === "stripe") {
      const sk = secrets.STRIPE_SECRET_KEY || "";
      if (!sk) throw billError(503, "STRIPE_SECRET_KEY gizli anahtarı tanımlı değil.");
      const form = new URLSearchParams({
        mode: plan.interval === "one_time" ? "payment" : "subscription",
        success_url: okUrl,
        cancel_url: errUrl,
        client_reference_id: checkoutId,
        "metadata[app_id]": appId,
        "metadata[org_id]": orgId,
        "metadata[scope]": scope,
        "metadata[user_id]": userId,
        "metadata[plan_code]": plan.code,
        "metadata[checkout_id]": checkoutId,
      });
      if (userEmail) form.set("customer_email", userEmail);
      if (plan.stripePriceId) {
        form.set("line_items[0][price]", plan.stripePriceId);
        form.set("line_items[0][quantity]", "1");
      } else {
        form.set("line_items[0][price_data][currency]", plan.currency.toLowerCase());
        form.set("line_items[0][price_data][unit_amount]", String(plan.priceCents));
        form.set("line_items[0][price_data][product_data][name]", plan.name);
        if (plan.interval !== "one_time") {
          form.set("line_items[0][price_data][recurring][interval]", plan.interval === "year" ? "year" : "month");
        }
        form.set("line_items[0][quantity]", "1");
      }
      const base = String(secrets.STRIPE_API_BASE || "https://api.stripe.com/v1").replace(/\/+$/, "");
      const resp = await fetchImpl(base + "/checkout/sessions", {
        method: "POST",
        headers: { Authorization: "Bearer " + sk, "Content-Type": "application/x-www-form-urlencoded" },
        body: form.toString(),
        signal: AbortSignal.timeout(15000),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.id) {
        throw billError(502, "Stripe ödeme oturumu oluşturulamadı: " + String(data?.error?.message || resp.status).slice(0, 140));
      }
      q(`INSERT INTO app_checkout_sessions (id, app_id, scope, org_id, user_id, plan_code, provider, amount_cents, currency, status, external_id, checkout_url, created_at, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, 'stripe', ?, ?, 'pending', ?, ?, ?, 0)`)
        .run(checkoutId, appId, scope, orgId, userId, plan.code, plan.priceCents, plan.currency, String(data.id), String(data.url || ""), Date.now());
      return { ok: true, checkoutId, provider: "stripe", status: "pending", checkoutUrl: data.url || "", externalId: data.id };
    }

    if (prov === "iyzico") {
      const apiKey = secrets.IYZICO_API_KEY || "";
      const secretKey = secrets.IYZICO_SECRET_KEY || "";
      if (!apiKey || !secretKey) {
        throw billError(503, "IYZICO_API_KEY veya IYZICO_SECRET_KEY gizli anahtarları tanımlı değil.");
      }
      const base = String(secrets.IYZICO_BASE_URL || "https://api.iyzipay.com").replace(/\/+$/, "");
      const uriPath = "/payment/iyzipos/checkoutform/initialize/auth/ecom";
      const priceStr = (plan.priceCents / 100).toFixed(2);
      const bodyObj = {
        locale: "tr",
        conversationId: checkoutId,
        price: priceStr,
        paidPrice: priceStr,
        currency: plan.currency,
        basketId: `${orgId}:${plan.code}`,
        paymentGroup: "SUBSCRIPTION",
        callbackUrl: okUrl,
        buyer: { id: userId, name: "SaaS", surname: "User", email: userEmail || "billing@example.com", identityNumber: "11111111111", registrationAddress: "Istanbul", city: "Istanbul", country: "Turkey" },
        billingAddress: { contactName: "SaaS User", city: "Istanbul", country: "Turkey", address: "Istanbul" },
        basketItems: [{ id: plan.code, name: plan.name, category1: "SaaS", itemType: "VIRTUAL", price: priceStr }],
      };
      const bodyStr = JSON.stringify(bodyObj);
      const authHeader = buildIyzicoAuthHeader(apiKey, secretKey, uriPath, bodyStr);
      const resp = await fetchImpl(base + uriPath, {
        method: "POST",
        headers: { Authorization: authHeader, "Content-Type": "application/json" },
        body: bodyStr,
        signal: AbortSignal.timeout(15000),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data?.status !== "success") {
        throw billError(502, "iyzico ödeme oturumu oluşturulamadı: " + String(data?.errorMessage || resp.status).slice(0, 140));
      }
      q(`INSERT INTO app_checkout_sessions (id, app_id, scope, org_id, user_id, plan_code, provider, amount_cents, currency, status, external_id, checkout_url, created_at, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, 'iyzico', ?, ?, 'pending', ?, ?, ?, 0)`)
        .run(checkoutId, appId, scope, orgId, userId, plan.code, plan.priceCents, plan.currency, String(data.token || checkoutId), String(data.paymentPageUrl || ""), Date.now());
      return { ok: true, checkoutId, provider: "iyzico", status: "pending", checkoutUrl: data.paymentPageUrl || "", token: data.token || "" };
    }

    throw billError(400, "Geçersiz ödeme sağlayıcısı (stripe, iyzico veya test).");
  }

  function handleStripeWebhook(app, rawBody, sigHeader) {
    const secrets = appFunctions?.getDecryptedSecretsMap ? appFunctions.getDecryptedSecretsMap(app.id) : {};
    const whSecret = secrets.STRIPE_WEBHOOK_SECRET || "";
    if (!whSecret) throw billError(503, "STRIPE_WEBHOOK_SECRET tanımlı değil.");
    if (!verifyStripeWebhookSignature(rawBody, sigHeader, whSecret)) {
      throw billError(401, "Geçersiz Stripe webhook imzası.");
    }
    const ev = safeJson(Buffer.isBuffer(rawBody) ? rawBody.toString("utf8") : String(rawBody || ""), null);
    if (!ev || !ev.id) throw billError(400, "Geçersiz Stripe webhook gövdesi.");
    if (!recordBillingEvent(app.id, "stripe", ev.id, ev.type)) {
      return { received: true, duplicate: true };
    }
    const obj = ev.data?.object || {};
    const meta = obj.metadata || {};
    const scope = meta.scope || ("pub:" + app.slug);
    const orgId = meta.org_id || "";
    const planCode = meta.plan_code || "";
    if ((ev.type === "checkout.session.completed" || ev.type === "invoice.paid") && orgId && planCode) {
      if (ev.type === "checkout.session.completed" && obj.payment_status && obj.payment_status !== "paid") {
        return { received: true, ignored: true };
      }
      activateSubscription({
        appId: app.id,
        scope,
        orgId,
        userId: meta.user_id || "",
        planCode,
        provider: "stripe",
        providerSubId: String(obj.subscription || obj.id || ""),
        providerCustomerId: String(obj.customer || ""),
        periodDays: 30,
      });
      if (meta.checkout_id) {
        q("UPDATE app_checkout_sessions SET status='completed', completed_at=? WHERE id=? AND app_id=?").run(Date.now(), meta.checkout_id, app.id);
      }
    } else if (ev.type === "customer.subscription.deleted") {
      const subId = String(obj.id || "");
      if (orgId) {
        cancelSubscription({ appId: app.id, scope, orgId, immediate: true });
      } else if (subId) {
        const hit = q("SELECT scope, org_id FROM app_subscriptions WHERE app_id=? AND provider_sub_id=?").get(app.id, subId);
        if (hit) cancelSubscription({ appId: app.id, scope: hit.scope, orgId: hit.org_id, immediate: true });
      }
    }
    return { received: true, processed: true, type: ev.type };
  }

  function handleIyzicoWebhook(app, rawBody, sigHeader) {
    const secrets = appFunctions?.getDecryptedSecretsMap ? appFunctions.getDecryptedSecretsMap(app.id) : {};
    const whSecret = secrets.IYZICO_WEBHOOK_SECRET || secrets.IYZICO_SECRET_KEY || "";
    if (!whSecret) throw billError(503, "IYZICO_WEBHOOK_SECRET tanımlı değil.");
    if (!verifyIyzicoWebhookSignature(rawBody, sigHeader, whSecret)) {
      throw billError(401, "Geçersiz iyzico webhook imzası.");
    }
    const ev = safeJson(Buffer.isBuffer(rawBody) ? rawBody.toString("utf8") : String(rawBody || ""), null);
    if (!ev) throw billError(400, "Geçersiz iyzico webhook gövdesi.");
    const eventId = String(ev.iyziEventId || ev.eventId || ev.id || "");
    const eventType = String(ev.iyziEventType || ev.eventType || ev.type || "");
    if (!eventId) throw billError(400, "Webhook eventId eksik.");
    if (!recordBillingEvent(app.id, "iyzico", eventId, eventType)) {
      return { received: true, duplicate: true };
    }
    const scope = ev.scope || ("pub:" + app.slug);
    const orgId = String(ev.orgId || ev.org_id || "");
    const planCode = String(ev.planCode || ev.plan_code || "");
    if ((eventType === "subscription.order.success" || eventType === "subscription.activated") && orgId && planCode) {
      activateSubscription({
        appId: app.id,
        scope,
        orgId,
        userId: String(ev.userId || ""),
        planCode,
        provider: "iyzico",
        providerSubId: String(ev.subscriptionReferenceCode || ev.referenceCode || ""),
        periodDays: 30,
      });
    } else if (eventType === "subscription.cancelled" && orgId) {
      cancelSubscription({ appId: app.id, scope, orgId, immediate: true });
    }
    return { received: true, processed: true, type: eventType };
  }

  function resolveAppTokenAndOrg(req, url, scope, { allowBearer = false } = {}) {
    let token = getHeader(req.headers, "x-gm-app-token");
    if (!token && allowBearer) {
      const m = getHeader(req.headers, "authorization").match(/^Bearer\s+(.+)$/i);
      if (m) token = m[1].trim();
    }
    const appUser = token ? appBackend.getAppUserByToken(scope, token) : null;
    const orgId = getHeader(req.headers, "x-gm-org") || url?.searchParams?.get("orgId") || "";
    const orgMem = (appUser && orgId && appBackend.getOrgMembership)
      ? appBackend.getOrgMembership(scope, orgId, appUser.id)
      : null;
    return { appUser, orgId, orgMem };
  }

  // Yayındaki uygulamalar için /_billing/... işleyicisi
  async function serveAppBilling(req, res, app, subParts) {
    try {
      const url = new URL(req.url || "/", "http://local");
      const scope = "pub:" + app.slug;
      const p0 = String(subParts?.[0] || "").toLowerCase();
      const p1 = String(subParts?.[1] || "").toLowerCase();

      if (req.method === "GET" && p0 === "plans") {
        return sendJson(res, 200, { plans: listPlans(app.id, { activeOnly: true }) });
      }
      if (req.method === "POST" && p0 === "webhook" && p1 === "stripe") {
        const raw = await readRawBody(req);
        const out = handleStripeWebhook(app, raw, getHeader(req.headers, "stripe-signature"));
        return sendJson(res, 200, out);
      }
      if (req.method === "POST" && p0 === "webhook" && p1 === "iyzico") {
        const raw = await readRawBody(req);
        const sig = getHeader(req.headers, "x-iyz-signature-v3") || getHeader(req.headers, "x-gm-signature");
        const out = handleIyzicoWebhook(app, raw, sig);
        return sendJson(res, 200, out);
      }

      const { appUser, orgId, orgMem } = resolveAppTokenAndOrg(req, url, scope, { allowBearer: true });
      if (!appUser) return sendJson(res, 401, { ok: false, error: "Giriş yapın." });
      const resolvedOrgId = orgMem?.org?.id || orgId;
      if (!resolvedOrgId || !orgMem) return sendJson(res, 403, { ok: false, error: "Geçerli organizasyon üyeliği gerekli." });

      if (req.method === "GET" && p0 === "status") {
        return sendJson(res, 200, getOrgBillingStatus(app.id, scope, resolvedOrgId));
      }
      if (req.method === "POST" && p0 === "checkout") {
        if (!["owner", "admin"].includes(orgMem.role)) return sendJson(res, 403, { ok: false, error: "Plan değişikliği için sahip veya yönetici yetkisi gerekli." });
        const raw = await readRawBody(req);
        const body = safeJson(raw.toString("utf8"), {}) || {};
        const out = await startCheckout({
          appId: app.id,
          scope,
          orgId: resolvedOrgId,
          userId: appUser.id,
          userEmail: appUser.email || "",
          planCode: body.planCode,
          provider: body.provider || "stripe",
          successUrl: body.successUrl || "",
          cancelUrl: body.cancelUrl || "",
          allowTestMode: false,
        });
        return sendJson(res, 200, out);
      }
      if (req.method === "POST" && p0 === "cancel") {
        if (!["owner", "admin"].includes(orgMem.role)) return sendJson(res, 403, { ok: false, error: "Abonelik iptali için sahip veya yönetici yetkisi gerekli." });
        const raw = await readRawBody(req);
        const body = safeJson(raw.toString("utf8"), {}) || {};
        const out = cancelSubscription({ appId: app.id, scope, orgId: resolvedOrgId, immediate: !!body.immediate });
        return sendJson(res, 200, out);
      }
      return sendJson(res, 404, { ok: false, error: "Faturalandırma ucu bulunamadı." });
    } catch (err) {
      return sendJson(res, errStatus(err, 500), { ok: false, error: err?.message || "Sunucu hatası", ...(err?.code === "QUOTA_EXCEEDED" ? { code: "QUOTA_EXCEEDED" } : {}) });
    }
  }

  // ---------- Sahip Yönetim & Önizleme Uçları ----------
  if (route) {
    route("GET", "/api/apps/:id/billing/plans", ({ user, params }) => {
      need(user, 401, "Giriş yapın");
      const a = ownApp(user, params.id);
      return {
        appId: a.id,
        plans: listPlans(a.id),
        activeSubscriptions: countActiveSubscriptions(a.id),
        webhooks: {
          stripe: a.slug ? `https://${appHost}/${a.slug}/_billing/webhook/stripe` : null,
          iyzico: a.slug ? `https://${appHost}/${a.slug}/_billing/webhook/iyzico` : null,
        },
      };
    });

    route("PUT", "/api/apps/:id/billing/plans", ({ user, params, body }) => {
      need(user, 401, "Giriş yapın");
      const a = ownApp(user, params.id);
      try {
        const plan = upsertPlan(a.id, body || {});
        return { ok: true, plan, plans: listPlans(a.id) };
      } catch (err) {
        fail(errStatus(err, 400), err?.message || "Plan kaydedilemedi.");
      }
    });

    route("DELETE", "/api/apps/:id/billing/plans/:code", ({ user, params }) => {
      need(user, 401, "Giriş yapın");
      const a = ownApp(user, params.id);
      try {
        const out = deletePlan(a.id, decodeURIComponent(params.code || ""));
        return { ...out, plans: listPlans(a.id) };
      } catch (err) {
        fail(errStatus(err, 400), err?.message || "Plan silinemedi.");
      }
    });

    route("POST", "/api/apps/:id/billing/plans/seed-defaults", ({ user, params }) => {
      need(user, 401, "Giriş yapın");
      const a = ownApp(user, params.id);
      return { ok: true, plans: seedDefaultPlans(a.id) };
    });

    // Önizleme faturalandırma uçları (prev:<userId>:<part> kapsamı, allowTestMode: true)
    const previewScopeOf = (user, req, url, appId) => {
      const rawPart = getHeader(req.headers, "x-gm-app-scope") || url.searchParams.get("scope") || appId;
      const part = String(rawPart || "draft").trim().replace(/[^a-zA-Z0-9._:-]/g, "_").slice(0, 48) || "draft";
      return "prev:" + user.id + ":" + part;
    };

    route("GET", "/api/gmdb/preview/billing/plans", ({ user, req, url }) => {
      need(user, 401, "Giriş yapın");
      const appId = getHeader(req.headers, "x-gm-app-id") || url.searchParams.get("appId") || "";
      need(appId, 400, "appId gerekli.");
      const a = ownApp(user, appId);
      return { plans: listPlans(a.id, { activeOnly: true }) };
    });

    route("GET", "/api/gmdb/preview/billing/status", ({ user, req, url }) => {
      need(user, 401, "Giriş yapın");
      const appId = getHeader(req.headers, "x-gm-app-id") || url.searchParams.get("appId") || "";
      need(appId, 400, "appId gerekli.");
      const a = ownApp(user, appId);
      const scope = previewScopeOf(user, req, url, a.id);
      const { orgId, orgMem } = resolveAppTokenAndOrg(req, url, scope);
      const oid = orgMem?.org?.id || orgId;
      need(oid, 400, "orgId gerekli.");
      return getOrgBillingStatus(a.id, scope, oid);
    });

    route("POST", "/api/gmdb/preview/billing/checkout", async ({ user, req, url, body }) => {
      need(user, 401, "Giriş yapın");
      const appId = getHeader(req.headers, "x-gm-app-id") || url.searchParams.get("appId") || "";
      need(appId, 400, "appId gerekli.");
      const a = ownApp(user, appId);
      const scope = previewScopeOf(user, req, url, a.id);
      const { appUser, orgId, orgMem } = resolveAppTokenAndOrg(req, url, scope);
      const oid = orgMem?.org?.id || orgId;
      need(oid, 400, "orgId gerekli.");
      try {
        return await startCheckout({
          appId: a.id,
          scope,
          orgId: oid,
          userId: appUser?.id || user.id,
          userEmail: appUser?.email || user.email || "",
          planCode: body?.planCode,
          provider: body?.provider || "test",
          successUrl: body?.successUrl || "",
          cancelUrl: body?.cancelUrl || "",
          allowTestMode: true,
        });
      } catch (err) {
        fail(errStatus(err, 400), err?.message || "Ödeme başlatılamadı.");
      }
    });

    route("POST", "/api/gmdb/preview/billing/cancel", ({ user, req, url, body }) => {
      need(user, 401, "Giriş yapın");
      const appId = getHeader(req.headers, "x-gm-app-id") || url.searchParams.get("appId") || "";
      need(appId, 400, "appId gerekli.");
      const a = ownApp(user, appId);
      const scope = previewScopeOf(user, req, url, a.id);
      const { orgId, orgMem } = resolveAppTokenAndOrg(req, url, scope);
      const oid = orgMem?.org?.id || orgId;
      need(oid, 400, "orgId gerekli.");
      return cancelSubscription({ appId: a.id, scope, orgId: oid, immediate: !!body?.immediate });
    });
  }

  return {
    listPlans,
    countPlans,
    countActiveSubscriptions,
    getPlan,
    upsertPlan,
    deletePlan,
    seedDefaultPlans,
    getOrgSubscription,
    getOrgUsage,
    getOrgBillingStatus,
    activateSubscription,
    cancelSubscription,
    checkOrgQuota,
    checkOrgQuotaByScope,
    startCheckout,
    handleStripeWebhook,
    handleIyzicoWebhook,
    serveAppBilling,
  };
}
