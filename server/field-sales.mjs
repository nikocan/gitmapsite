// Saha Satış, Canlı Dot Demo, Merkez Senkron, İki Aşamalı QR Ödeme ve Faturalandırma (v6.95.0)
// Kurallar (CLAUDE.md & server/CLAUDE.md):
// - Tüm tutarlar tamsayı kuruş (TRY) saklanır; ödeme ve fatura kayıtları silinmez, yalnızca iptal (void) edilir.
// - Kesin tahsilat onayı yalnız doğrulanmış Stripe ödemesi veya Merkez yöneticisi (/api/admin/field/*) tarafından yapılır.
// - Günlüklere (field_events / coreLog) müşteri telefonu, e-postası veya VKN/TCKN yazılmaz.
import crypto from "node:crypto";
import { createDotVoiceQuota } from "./dot-voice-quota.mjs";
import { renderQrSvg } from "./qr-svg.mjs";
import { SECTORS } from "./outreach.mjs";
import {
  FIELD_DEMO_TEMPLATES,
  DEMO_VISUAL_LIBRARY,
  DEV_FIELD_PROSPECTS,
  PILOT_SEED_BLUEPRINT,
  findDemoTemplate,
  renderFieldTemplateDemo,
  haversineKm,
} from "./field-sales-templates.mjs";
import {
  PREMIUM_DESIGN_PRINCIPLES,
  PREMIUM_AI_CRAFT_GUIDE,
  SECTOR_USAGE_PLAYBOOKS,
  PREMIUM_SHOWCASES,
  findPremiumShowcase,
  renderPremiumShowcase,
  renderUrlClonedDemo,
  renderImageReferenceDemo,
} from "./field-sales-premium.mjs";
import { fetchReference, publicUrl } from "./web-reference.mjs";

export const FIELD_STAGES = Object.freeze({
  kesif: "Keşif ve görüşme",
  demo: "Canlı Dot & demo",
  teklif: "Teklif ve ön ödeme",
  takip: "Takip planlandı",
  on_odeme_alindi: "Ön ödeme alındı · üretimde",
  teslim_hazir: "Teslime hazır",
  teslim_edildi: "Teslim edildi · faturalandı",
  tamamlandi: "Tamamlandı · tahsil edildi",
  kayip: "Satış olmadı",
  iptal: "İptal",
});

export const TARGET_KINDS = Object.freeze({
  site: "Kurumsal web sitesi",
  app: "Mobil uygulama (PWA)",
  eticaret: "E-ticaret ve sipariş sistemi",
  randevu: "Online randevu / QR menü",
  ozel: "Özel iş uygulaması",
});

export const REP_STATUSES = Object.freeze({
  cevrimici: "Çevrimiçi",
  gorusmede: "Müşteri görüşmesinde",
  demo_sunum: "Canlı demo sunuyor",
  odeme_asamasinda: "QR ödeme / teslimat",
  cevrimdisi: "Çevrimdışı",
});

export const DEFAULT_FIELD_TEAMS = Object.freeze([
  { id: "istanbul-anadolu", name: "İstanbul Anadolu Ekibi" },
  { id: "istanbul-avrupa", name: "İstanbul Avrupa Ekibi" },
]);

export const DEFAULT_MODEL_POLICY = Object.freeze({
  free_demo: {
    tierLabel: "Ücretsiz Demo (Düşük Maliyet)",
    defaultModel: "dot-local-template",
    aiModel: "gpt-5.4-mini",
    allowedModels: ["dot-local-template", "gpt-5.4-mini", "gpt-4.1-mini"],
    allowedTools: ["template_renderer", "visual_library", "menu_merge", "ai_incremental_html"],
    allowedRepos: [],
    estCostKurus: 350,
    maxCostKurus: 1500,
    rationale: "Ücretsiz demo aşamasında ekonomik hızlı model (veya çevrimdışı/limit durumunda 0 ₺ yerel şablon) seçilir.",
  },
  exception_demo: {
    tierLabel: "Onaylı Demo İstisnası",
    defaultModel: "gpt-5.4",
    aiModel: "gpt-5.4",
    allowedModels: ["dot-local-template", "gpt-5.4", "gpt-5.4-mini"],
    allowedTools: ["template_renderer", "visual_library", "menu_merge", "ai_custom_html", "ai_incremental_html"],
    allowedRepos: [],
    estCostKurus: 900,
    maxCostKurus: 4000,
    rationale: "Merkez onaylı demo istisnası ile orta kademe model sınırlı bütçeyle açılır.",
  },
  paid_dev: {
    tierLabel: "Ön Ödemeli Üretim (Onaylı Bütçe)",
    defaultModel: "gpt-5.5",
    aiModel: "gpt-5.5",
    allowedModels: ["gpt-5.5", "gpt-5.4", "dot-local-template"],
    allowedTools: ["template_renderer", "visual_library", "ai_custom_html", "ai_incremental_html", "studio_handoff"],
    allowedRepos: ["gitmapp-studio-templates"],
    estCostKurus: 2500,
    maxCostKurus: 15000,
    rationale: "Ön ödeme doğrulandığı için onaylı bütçe içinde güçlü üretim modeli yetkilendirilir.",
  },
});

export const DEFAULT_FIELD_PACKS = Object.freeze([
  { id: "kurumsal-web", title: "Kurumsal Web Sitesi", kind: "site", price: 1490000, depositPct: 40, summary: "Özel tasarım, mobil uyum, alan adı + SSL + hızlı yayın" },
  { id: "web-pwa", title: "Web + Mobil Uygulama (PWA)", kind: "app", price: 2990000, depositPct: 40, summary: "Web sitesi, kurulumlu mobil uygulama, randevu/sipariş akışı" },
  { id: "eticaret-pro", title: "E-Ticaret & QR Sipariş Sistemi", kind: "eticaret", price: 3990000, depositPct: 40, summary: "Ürün kataloğu, sepet, online ödeme, yönetim paneli" },
  { id: "ozel-sistem", title: "Özel Kurumsal Yazılım Paketi", kind: "ozel", price: 5990000, depositPct: 50, summary: "Çok ekranlı özel iş akışı, veritabanı, bulut yayını ve destek" },
]);

const DEFAULT_SETTINGS = Object.freeze({
  maxReps: 10,
  defaultDepositPct: 40,
  defaultVatRate: 20,
  defaultMaxDiscountPct: 10,
  defaultCommissionPct: 10,
  commissionBase: "net_price", // net_price | profit | gross_total
  defaultDemoBudgetKurus: 1500,
  defaultDemoOpsLimit: 5,
  managerApprovalLimitKurus: 3000000,
  defaultVisitCostKurus: 35000,
  companyTitle: "Gitmapp Teknoloji A.Ş.",
  taxOffice: "Kadıköy Vergi Dairesi",
  taxNo: "",
  companyAddress: "İstanbul, Türkiye",
  packs: null,
  teams: null,
});

const clip = (v, n) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f]/g, "").trim().slice(0, n);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const tl = (kurus) => ((Number(kurus) || 0) / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";
const nowSql = () => new Date().toISOString().replace("T", " ").slice(0, 19);
const tok = (n = 16) => crypto.randomBytes(n).toString("hex");
const validTaxId = (v) => /^\d{10,11}$/.test(String(v || "").replace(/\s+/g, ""));
const clampInt = (v, lo, hi, fallback) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback;
};

export function computeDealFinancials({ listPrice = 0, discountPct = 0, vatRate = 20, depositPct = 40 }) {
  const list = Math.max(0, Math.round(Number(listPrice) || 0));
  const disc = Math.max(0, Math.min(50, Math.round(Number(discountPct) || 0)));
  const vat = Math.max(0, Math.min(30, Math.round(Number(vatRate) || 0)));
  const dep = Math.max(10, Math.min(100, Math.round(Number(depositPct) || 40)));
  const netPrice = Math.round(list * (100 - disc) / 100);
  const vatAmount = Math.round(netPrice * vat / 100);
  const totalAmount = netPrice + vatAmount;
  const depositAmount = Math.round(totalAmount * dep / 100);
  const balanceAmount = Math.max(0, totalAmount - depositAmount);
  return { listPrice: list, discountPct: disc, netPrice, vatRate: vat, vatAmount, totalAmount, depositPct: dep, depositAmount, balanceAmount };
}

export function computeCommissionAmount({ netPrice = 0, totalAmount = 0, profit = 0, ratePct = 0, baseKind = "net_price" }) {
  const rate = Math.max(0, Math.min(50, Number(ratePct) || 0));
  const base = baseKind === "profit" ? Math.max(0, Math.round(profit))
    : baseKind === "gross_total" ? Math.max(0, Math.round(totalAmount))
    : Math.max(0, Math.round(netPrice));
  return { baseKind: ["net_price", "profit", "gross_total"].includes(baseKind) ? baseKind : "net_price", baseAmount: base, commissionKurus: Math.round(base * rate / 100) };
}

const isPremiumShowcaseId = (id) => !!id && PREMIUM_SHOWCASES.some((s) => s.id === id);
const isKnownTemplateId = (id) => !!id && (isPremiumShowcaseId(id) || FIELD_DEMO_TEMPLATES.some((t) => t.id === id));

function resolveTemplateOrShowcase(idOrHint, sector) {
  if (isPremiumShowcaseId(idOrHint)) {
    const s = findPremiumShowcase(idOrHint);
    return {
      id: s.id,
      title: s.title,
      sector: s.sector,
      suggestedPackId: s.suggestedPackId || "web-pwa",
      defaultScope: s.defaultScope,
      defaultExclusions: s.defaultExclusions,
      isPremium: true,
    };
  }
  const t = findDemoTemplate(idOrHint, sector);
  return { ...t, isPremium: false };
}

function renderAnyTemplateOrShowcase(deal, templateId, opts = {}) {
  if (isPremiumShowcaseId(templateId)) {
    const rendered = renderPremiumShowcase(deal, templateId, opts);
    return { html: rendered.html, meta: rendered.showcase, isPremium: true };
  }
  const rendered = renderFieldTemplateDemo(deal, templateId, opts);
  return { html: rendered.html, meta: rendered.template, isPremium: false };
}

export function buildInstantFieldDemo(deal, extraNote = "", opts = {}) {
  const additions = Array.isArray(opts.additions) ? opts.additions : (extraNote ? [extraNote] : []);
  const { html } = renderAnyTemplateOrShowcase(deal, opts.templateId || deal.template_id, {
    prompt: extraNote,
    additions,
    brandColor: deal.brand_colors,
    compact: !!opts.compact,
    version: opts.version || deal.demo_version || 1,
  });
  return html;
}

function extractDemoHtml(raw) {
  const s = String(raw || "");
  const fence = s.match(/```html\s*([\s\S]*?)```/i);
  const candidate = fence ? fence[1].trim() : s.trim();
  if (/<!doctype html/i.test(candidate) || /<html[\s>]/i.test(candidate)) {
    const start = candidate.search(/<!doctype html|<html/i);
    return candidate.slice(start).trim();
  }
  return null;
}

export function registerFieldSales({
  db, route, need, HttpErr, rid, hashPw, isAdmin, billing, chat, chatForModel = null,
  aiReady = () => false, createLiveToken = null, liveReady = () => false, createRealtimeCall = null, realtimeReady = () => false,
  fetchReferenceFn = fetchReference, cfg, coreLog = () => {},
}) {
  const voiceQuota = createDotVoiceQuota({ db, need });
  db.exec(`
    CREATE TABLE IF NOT EXISTS field_reps (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      code TEXT UNIQUE NOT NULL,
      territory TEXT DEFAULT '',
      max_discount_pct INTEGER NOT NULL DEFAULT 10,
      commission_pct INTEGER NOT NULL DEFAULT 10,
      daily_demo_limit INTEGER NOT NULL DEFAULT 30,
      active INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'cevrimdisi',
      active_deal_id TEXT,
      last_seen TEXT,
      created TEXT DEFAULT (datetime('now')),
      updated TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS field_deals (
      id TEXT PRIMARY KEY,
      rep_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      customer_name TEXT NOT NULL,
      contact_name TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      email TEXT DEFAULT '',
      sector TEXT DEFAULT 'restoran',
      target_kind TEXT DEFAULT 'site',
      brief TEXT DEFAULT '',
      brand_colors TEXT DEFAULT '#0f4c81',
      stage TEXT NOT NULL DEFAULT 'kesif',
      package_id TEXT DEFAULT '',
      package_title TEXT DEFAULT '',
      list_price INTEGER NOT NULL DEFAULT 0,
      discount_pct INTEGER NOT NULL DEFAULT 0,
      discount_status TEXT NOT NULL DEFAULT 'none',
      discount_requested_pct INTEGER NOT NULL DEFAULT 0,
      net_price INTEGER NOT NULL DEFAULT 0,
      vat_rate INTEGER NOT NULL DEFAULT 20,
      vat_amount INTEGER NOT NULL DEFAULT 0,
      total_amount INTEGER NOT NULL DEFAULT 0,
      deposit_pct INTEGER NOT NULL DEFAULT 40,
      deposit_amount INTEGER NOT NULL DEFAULT 0,
      deposit_paid INTEGER NOT NULL DEFAULT 0,
      balance_amount INTEGER NOT NULL DEFAULT 0,
      balance_paid INTEGER NOT NULL DEFAULT 0,
      demo_html TEXT DEFAULT '',
      demo_title TEXT DEFAULT '',
      demo_version INTEGER NOT NULL DEFAULT 0,
      live_url TEXT DEFAULT '',
      order_id TEXT,
      portfolio_customer_id INTEGER,
      delivery_code TEXT NOT NULL,
      delivery_signed_by TEXT DEFAULT '',
      delivery_signed_at TEXT,
      delivery_checklist TEXT DEFAULT '[]',
      public_token TEXT UNIQUE NOT NULL,
      created TEXT DEFAULT (datetime('now')),
      updated TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS field_deals_rep ON field_deals(rep_id, updated);
    CREATE INDEX IF NOT EXISTS field_deals_stage ON field_deals(stage, updated);
    CREATE TABLE IF NOT EXISTS field_payments (
      id TEXT PRIMARY KEY,
      deal_id TEXT NOT NULL REFERENCES field_deals(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      amount INTEGER NOT NULL,
      method TEXT NOT NULL DEFAULT 'qr',
      status TEXT NOT NULL DEFAULT 'pending',
      reference TEXT DEFAULT '',
      stripe_session TEXT,
      stripe_intent TEXT,
      qr_token TEXT UNIQUE NOT NULL,
      paid_at TEXT,
      confirmed_by TEXT,
      note TEXT DEFAULT '',
      created TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS field_payments_deal ON field_payments(deal_id, created);
    CREATE TABLE IF NOT EXISTS field_invoices (
      id TEXT PRIMARY KEY,
      invoice_no TEXT UNIQUE NOT NULL,
      deal_id TEXT NOT NULL REFERENCES field_deals(id) ON DELETE CASCADE,
      customer_title TEXT NOT NULL,
      tax_office TEXT DEFAULT '',
      tax_no TEXT NOT NULL,
      address TEXT DEFAULT '',
      email TEXT DEFAULT '',
      subtotal INTEGER NOT NULL,
      vat_rate INTEGER NOT NULL,
      vat_amount INTEGER NOT NULL,
      grand_total INTEGER NOT NULL,
      deposit_deducted INTEGER NOT NULL DEFAULT 0,
      balance_due INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'issued',
      public_token TEXT UNIQUE NOT NULL,
      items_json TEXT NOT NULL DEFAULT '[]',
      issued_by TEXT NOT NULL,
      issued_at TEXT DEFAULT (datetime('now')),
      voided_at TEXT,
      void_reason TEXT DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS field_invoices_deal ON field_invoices(deal_id, issued_at);
    CREATE TABLE IF NOT EXISTS field_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      deal_id TEXT NOT NULL REFERENCES field_deals(id) ON DELETE CASCADE,
      rep_id TEXT NOT NULL,
      sender_role TEXT NOT NULL,
      visibility TEXT NOT NULL DEFAULT 'shared',
      text TEXT NOT NULL,
      meta_json TEXT DEFAULT '{}',
      created TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS field_messages_deal ON field_messages(deal_id, id);
    CREATE TABLE IF NOT EXISTS field_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      deal_id TEXT,
      rep_id TEXT,
      actor_id TEXT,
      actor_role TEXT,
      kind TEXT NOT NULL,
      summary TEXT NOT NULL,
      created TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS field_events_time ON field_events(id);
    CREATE TABLE IF NOT EXISTS field_quote_review (
      deal_id TEXT PRIMARY KEY REFERENCES field_deals(id) ON DELETE CASCADE,
      revision INTEGER NOT NULL DEFAULT 1,
      accepted_key TEXT,
      approved_key TEXT,
      approved_by TEXT,
      approved_at TEXT,
      costs_json TEXT
    );
    CREATE TABLE IF NOT EXISTS field_payment_quote (
      payment_id TEXT PRIMARY KEY REFERENCES field_payments(id) ON DELETE CASCADE,
      quote_key TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS field_demo_revisions (
      id TEXT PRIMARY KEY,
      deal_id TEXT NOT NULL REFERENCES field_deals(id) ON DELETE CASCADE,
      draft_id TEXT NOT NULL,
      session_id TEXT NOT NULL,
      version INTEGER NOT NULL,
      template_id TEXT NOT NULL,
      prompt TEXT DEFAULT '',
      summary TEXT DEFAULT '',
      model_used TEXT NOT NULL,
      tools_json TEXT NOT NULL DEFAULT '[]',
      rationale TEXT DEFAULT '',
      est_cost_kurus INTEGER NOT NULL DEFAULT 0,
      actual_cost_kurus INTEGER NOT NULL DEFAULT 0,
      tier TEXT NOT NULL DEFAULT 'free_demo',
      actor_id TEXT,
      actor_role TEXT,
      html TEXT NOT NULL,
      created TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS field_demo_rev_deal ON field_demo_revisions(deal_id, version);
    CREATE TABLE IF NOT EXISTS field_assist_sessions (
      id TEXT PRIMARY KEY,
      deal_id TEXT NOT NULL REFERENCES field_deals(id) ON DELETE CASCADE,
      session_id TEXT NOT NULL,
      team_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'requested',
      requested_by TEXT NOT NULL,
      requested_by_name TEXT DEFAULT '',
      rep_consented INTEGER NOT NULL DEFAULT 0,
      customer_consented INTEGER NOT NULL DEFAULT 0,
      joined_by TEXT,
      joined_by_name TEXT DEFAULT '',
      joined_at TEXT,
      ended_at TEXT,
      note TEXT DEFAULT '',
      created TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS field_assist_deal ON field_assist_sessions(deal_id, created);
    CREATE TABLE IF NOT EXISTS field_prospect_claims (
      prospect_id TEXT PRIMARY KEY,
      business_name TEXT NOT NULL,
      team_id TEXT NOT NULL,
      rep_id TEXT NOT NULL,
      rep_code TEXT NOT NULL,
      rep_name TEXT NOT NULL,
      deal_id TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      claimed_at TEXT DEFAULT (datetime('now')),
      updated TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS field_commission_entries (
      id TEXT PRIMARY KEY,
      deal_id TEXT NOT NULL REFERENCES field_deals(id) ON DELETE CASCADE,
      payment_id TEXT UNIQUE NOT NULL REFERENCES field_payments(id) ON DELETE CASCADE,
      rep_id TEXT NOT NULL,
      team_id TEXT NOT NULL,
      rate_pct INTEGER NOT NULL,
      base_kind TEXT NOT NULL,
      base_amount_kurus INTEGER NOT NULL,
      commission_kurus INTEGER NOT NULL,
      created TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS field_comm_deal ON field_commission_entries(deal_id, created);
    CREATE TABLE IF NOT EXISTS field_custom_prospects (
      id TEXT PRIMARY KEY,
      business_name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'kafe-restoran',
      sector TEXT NOT NULL DEFAULT 'restoran',
      region TEXT NOT NULL DEFAULT 'istanbul-anadolu',
      district TEXT DEFAULT '',
      address TEXT DEFAULT '',
      lat REAL,
      lng REAL,
      why_recommended TEXT DEFAULT '',
      observations_json TEXT NOT NULL DEFAULT '[]',
      estimated_needs_json TEXT NOT NULL DEFAULT '[]',
      recommended_templates_json TEXT NOT NULL DEFAULT '["kafe-qr-menu"]',
      created_by TEXT NOT NULL,
      team_id TEXT NOT NULL DEFAULT 'istanbul-anadolu',
      created TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS field_custom_prospects_team ON field_custom_prospects(team_id, created);
  `);

  const q = (sql) => db.prepare(sql);
  const ensureColumn = (table, col, def) => {
    const cols = q(`PRAGMA table_info(${table})`).all();
    if (!cols.some((c) => c.name === col)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
    }
  };
  ensureColumn("field_reps", "team_id", "TEXT NOT NULL DEFAULT 'istanbul-anadolu'");
  ensureColumn("field_reps", "role", "TEXT NOT NULL DEFAULT 'rep'");
  ensureColumn("field_reps", "monthly_salary_kurus", "INTEGER NOT NULL DEFAULT 0");

  ensureColumn("field_deals", "team_id", "TEXT NOT NULL DEFAULT 'istanbul-anadolu'");
  ensureColumn("field_deals", "session_id", "TEXT DEFAULT ''");
  ensureColumn("field_deals", "draft_id", "TEXT DEFAULT ''");
  ensureColumn("field_deals", "prospect_id", "TEXT DEFAULT ''");
  ensureColumn("field_deals", "template_id", "TEXT DEFAULT 'kafe-qr-menu'");
  ensureColumn("field_deals", "scope_text", "TEXT DEFAULT ''");
  ensureColumn("field_deals", "exclusions_text", "TEXT DEFAULT ''");
  ensureColumn("field_deals", "open_questions", "TEXT DEFAULT ''");
  ensureColumn("field_deals", "delivery_date", "TEXT DEFAULT ''");
  ensureColumn("field_deals", "revision_limit", "INTEGER NOT NULL DEFAULT 2");
  ensureColumn("field_deals", "voice_consent", "TEXT NOT NULL DEFAULT 'pending'");
  ensureColumn("field_deals", "voice_consent_at", "TEXT");
  ensureColumn("field_deals", "voice_consent_note", "TEXT DEFAULT ''");
  ensureColumn("field_deals", "demo_state", "TEXT NOT NULL DEFAULT 'idle'");
  ensureColumn("field_deals", "demo_additions_json", "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn("field_deals", "demo_budget_kurus", "INTEGER NOT NULL DEFAULT 1500");
  ensureColumn("field_deals", "demo_spent_kurus", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn("field_deals", "demo_ops_count", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn("field_deals", "demo_ops_limit", "INTEGER NOT NULL DEFAULT 5");
  ensureColumn("field_deals", "demo_exception_status", "TEXT NOT NULL DEFAULT 'none'");
  ensureColumn("field_deals", "demo_exception_reason", "TEXT DEFAULT ''");
  ensureColumn("field_deals", "demo_exception_extra_kurus", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn("field_deals", "paid_ai_budget_kurus", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn("field_deals", "paid_ai_spent_kurus", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn("field_deals", "first_demo_at", "TEXT");
  ensureColumn("field_deals", "followup_at", "TEXT");
  ensureColumn("field_deals", "followup_next_step", "TEXT DEFAULT ''");
  ensureColumn("field_deals", "followup_reason", "TEXT DEFAULT ''");
  ensureColumn("field_deals", "visit_cost_kurus", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn("field_deals", "last_action_summary", "TEXT DEFAULT ''");
  ensureColumn("field_deals", "last_action_at", "TEXT");
  ensureColumn("field_deals", "studio_project_id", "TEXT DEFAULT ''");

  ensureColumn("field_events", "session_id", "TEXT");
  ensureColumn("field_events", "team_id", "TEXT");

  const tx = (fn) => {
    db.exec("BEGIN IMMEDIATE");
    try { const r = fn(); db.exec("COMMIT"); return r; }
    catch (e) { db.exec("ROLLBACK"); throw e; }
  };

  function readSettings() {
    const r = q("SELECT v FROM server_settings WHERE k='field_sales'").get();
    let parsed = {};
    try { parsed = r ? JSON.parse(r.v) : {}; } catch {}
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      packs: Array.isArray(parsed.packs) && parsed.packs.length ? parsed.packs : [...DEFAULT_FIELD_PACKS],
      teams: Array.isArray(parsed.teams) && parsed.teams.length ? parsed.teams : [...DEFAULT_FIELD_TEAMS],
    };
  }
  function writeSettings(next) {
    q("INSERT INTO server_settings(k,v) VALUES('field_sales',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").run(JSON.stringify(next));
  }

  function repRecord(userId) {
    if (!userId) return null;
    return q(`SELECT r.*, u.email, u.name FROM field_reps r JOIN users u ON u.id=r.user_id WHERE r.user_id=?`).get(userId) || null;
  }

  function isFieldRep(user) {
    if (!user) return false;
    const r = q("SELECT active, code, territory FROM field_reps WHERE user_id=?").get(user.id);
    return !!(r && r.active);
  }

  function repInfo(user) {
    if (!user) return null;
    const r = q("SELECT code, territory, team_id, role, max_discount_pct, active FROM field_reps WHERE user_id=?").get(user.id);
    if (!r || !r.active) return null;
    return { code: r.code, territory: r.territory, teamId: r.team_id || "istanbul-anadolu", role: r.role || "rep", maxDiscountPct: r.max_discount_pct };
  }

  function requireFieldAccess(user) {
    need(user, 401, "Saha paneli için giriş yapın.");
    if (isAdmin(user)) {
      const existing = repRecord(user.id);
      return existing || {
        user_id: user.id, code: "MERKEZ", territory: "Genel Merkez", team_id: "istanbul-anadolu", role: "manager",
        max_discount_pct: 50, commission_pct: 0, daily_demo_limit: 999, active: 1, status: "cevrimici",
        email: user.email, name: user.name || "Yönetici",
      };
    }
    const r = repRecord(user.id);
    need(r && r.active, 403, "Bu hesap aktif bir saha temsilcisi değil. Merkez yöneticinizden yetki isteyin.");
    return r;
  }

  function requireTeamManager(user) {
    need(user, 401, "Ekip kontrol merkezi için giriş yapın.");
    if (isAdmin(user)) return { isSuperAdmin: true, teamId: null, userId: user.id, name: user.name || "Yönetici", code: "MERKEZ", role: "admin" };
    const r = repRecord(user.id);
    need(r && r.active && r.role === "manager", 403, "Bu işlem yalnız yetkili ekip yöneticisi veya merkez yöneticisine açıktır.");
    return { isSuperAdmin: false, teamId: r.team_id || "istanbul-anadolu", userId: r.user_id, name: r.name || r.email, code: r.code, role: "manager" };
  }

  function addEvent(dealId, repId, user, kind, summary, extra = {}) {
    const actorRole = isAdmin(user) ? "admin" : (user && repRecord(user.id)?.role === "manager") ? "manager" : user ? "rep" : "system";
    let sessionId = extra.sessionId || null;
    let teamId = extra.teamId || null;
    if (dealId && (!sessionId || !teamId)) {
      const d = q("SELECT session_id, team_id FROM field_deals WHERE id=?").get(dealId);
      if (d) { sessionId = sessionId || d.session_id || null; teamId = teamId || d.team_id || null; }
    }
    q("INSERT INTO field_events(deal_id, rep_id, actor_id, actor_role, kind, summary, session_id, team_id) VALUES(?,?,?,?,?,?,?,?)")
      .run(dealId || null, repId || null, user?.id || null, actorRole, kind, clip(summary, 280), sessionId, teamId);
    if (dealId) {
      q("UPDATE field_deals SET last_action_summary=?, last_action_at=? WHERE id=?").run(clip(summary, 180), nowSql(), dealId);
    }
  }

  function touchDeal(id) {
    q("UPDATE field_deals SET updated=? WHERE id=?").run(nowSql(), id);
  }

  function ownDeal(user, dealId) {
    const d = q("SELECT * FROM field_deals WHERE id=?").get(String(dealId || ""));
    need(d, 404, "Müşteri kaydı bulunamadı.");
    if (!isAdmin(user)) need(d.rep_id === user.id, 404, "Müşteri kaydı bulunamadı.");
    return d;
  }

  function teamDeal(mgr, dealId) {
    const d = q("SELECT * FROM field_deals WHERE id=?").get(String(dealId || ""));
    need(d, 404, "Müşteri kaydı bulunamadı.");
    if (!mgr.isSuperAdmin) need((d.team_id || "istanbul-anadolu") === mgr.teamId, 404, "Müşteri kaydı bulunamadı.");
    return d;
  }

  function paymentView(p, includeQr = false) {
    if (!p) return null;
    const payUrl = `${cfg.api}/api/field/pay/${p.qr_token}`;
    return {
      id: p.id, dealId: p.deal_id, kind: p.kind, sandbox: Boolean(paymentBinding(p.id)), kindLabel: p.kind === "deposit" ? "Ön Ödeme" : "Bakiye Ödemesi",
      amount: p.amount, method: p.method, status: p.status, reference: p.reference,
      qrToken: p.qr_token, payUrl, paidAt: p.paid_at, confirmedBy: p.confirmed_by, note: p.note, created: p.created,
      ...(includeQr ? { qrSvg: renderQrSvg(payUrl, { size: 240, label: (p.kind === "deposit" ? "Ön ödeme" : "Bakiye") + " QR kodu" }) } : {}),
    };
  }

  function invoiceView(inv) {
    if (!inv) return null;
    let items = [];
    try { items = JSON.parse(inv.items_json || "[]"); } catch {}
    return {
      id: inv.id, invoiceNo: inv.invoice_no, dealId: inv.deal_id, customerTitle: inv.customer_title,
      taxOffice: inv.tax_office, taxNo: inv.tax_no, address: inv.address, email: inv.email,
      subtotal: inv.subtotal, vatRate: inv.vat_rate, vatAmount: inv.vat_amount, grandTotal: inv.grand_total,
      depositDeducted: inv.deposit_deducted, balanceDue: inv.balance_due, status: inv.status,
      items, issuedBy: inv.issued_by, issuedAt: inv.issued_at, voidedAt: inv.voided_at, voidReason: inv.void_reason,
      url: `${cfg.api}/api/field/invoice/${inv.public_token}`,
      jsonUrl: `${cfg.api}/api/field/invoice/${inv.public_token}?format=json`,
    };
  }

  const quoteReviewOn = process.env.GITMAPP_FIELD_QUOTE_REVIEW === "1";
  const costsKeys = ["ai", "field", "development", "depreciation", "hosting", "processing", "commission"];
  const reviewRow = (id) => q("SELECT * FROM field_quote_review WHERE deal_id=?").get(id);
  const quoteTerms = (d) => JSON.stringify([
    d.customer_name, d.sector, d.brief, d.brand_colors, d.target_kind, d.package_id, d.package_title,
    d.list_price, d.discount_pct, d.vat_rate, d.deposit_pct,
    d.scope_text || "", d.exclusions_text || "", d.delivery_date || "", d.revision_limit ?? 2,
  ]);
  const quoteKey = (d, review) => `${d.id}:${review.revision}`;
  const activePayment = (id, kind) => q("SELECT * FROM field_payments WHERE deal_id=? AND kind=? AND status IN ('pending','notified','paid') ORDER BY rowid DESC LIMIT 1").get(id, kind);
  const paymentBinding = (id) => q("SELECT quote_key FROM field_payment_quote WHERE payment_id=?").get(id);
  const remainingTotal = (d) => Math.max(0, d.total_amount - d.deposit_paid - d.balance_paid);

  function requireReview(d, review, payment = null) {
    const key = quoteKey(d, review);
    need(d.stage !== "iptal" && review.accepted_key === key && review.approved_key === key
      && (!payment || paymentBinding(payment.id)?.quote_key === key),
      409, "Bu teklif sürümü için geçerli müşteri kabulü ve merkez kararı gerekli.");
  }

  function newPayment(d, kind, amount, note, review, reference = "") {
    const id = "FP" + Date.now().toString(36).toUpperCase().slice(-5) + crypto.randomBytes(2).toString("hex").toUpperCase();
    q("INSERT INTO field_payments(id, deal_id, kind, amount, method, status, reference, qr_token, note) VALUES(?,?,?,?,?,?,?,?,?)")
      .run(id, d.id, kind, amount, "qr", "pending", reference || `GMS-${id}`, tok(16), note);
    if (review) q("INSERT INTO field_payment_quote(payment_id, quote_key) VALUES(?,?)").run(id, quoteKey(d, review));
    return q("SELECT * FROM field_payments WHERE id=?").get(id);
  }
  function reviewView(d, showCosts) {
    const review = reviewRow(d.id);
    if (!review) return undefined;
    const key = quoteKey(d, review);
    const approved = review.approved_key === key;
    const costs = approved && showCosts && review.costs_json ? JSON.parse(review.costs_json) : null;
    const totalCost = costs ? (costsKeys.reduce((n, k) => n + (Number(costs[k]) || 0), 0) + (Number(costs.other) || 0)) : null;
    const settings = readSettings();
    const needsSuperAdmin = d.net_price > (settings.managerApprovalLimitKurus || 3000000);
    return {
      key, revision: review.revision, accepted: review.accepted_key === key, approved, approvedAt: approved ? review.approved_at : null,
      ...(showCosts ? { needsSuperAdmin, approvalAuthority: needsSuperAdmin ? "Üst Yönetici (Merkez)" : "Ekip Yöneticisi / Merkez" } : {}),
      ...(totalCost === null ? {} : {
        costs,
        totalCost,
        profit: d.net_price - totalCost,
        margin: d.net_price > 0 ? Math.round((d.net_price - totalCost) / d.net_price * 10000) / 100 : 0,
      }),
    };
  }

  function isFollowupOverdue(d) {
    if (!d.followup_at || ["tamamlandi", "iptal", "on_odeme_alindi", "teslim_hazir", "teslim_edildi"].includes(d.stage)) return false;
    return String(d.followup_at).slice(0, 10) <= new Date().toISOString().slice(0, 10);
  }

  function nextDecisionFor(d, review, pendingPayCount) {
    if (d.stage === "iptal" || d.stage === "kayip") return "Kayıt kapalı";
    if (d.stage === "tamamlandi") return "Tamamlandı";
    if (d.demo_exception_status === "pending") return "Pahalı demo istisna onayı";
    if (review && review.accepted_key === quoteKey(d, review) && review.approved_key !== quoteKey(d, review)) return "Tek kârlılık onayı";
    if (d.discount_status === "pending") return `Özel indirim onayı (%${d.discount_requested_pct})`;
    if (pendingPayCount > 0) return "Ön ödeme / tahsilat onayı";
    if (review && review.approved_key === quoteKey(d, review) && d.deposit_paid < d.deposit_amount) return "Deneme ön ödeme QR bekleniyor";
    if (d.stage === "on_odeme_alindi" && !d.live_url) return "Teslim bağlantısı gönder";
    if (isFollowupOverdue(d)) return "Geciken takibi ara/güncelle";
    if (!d.demo_html) return "Ücretsiz ilk demo hazırlanacak";
    return "Görüşme / teklif akışında";
  }

  function effectiveDemoBudget(d) {
    const base = Number(d.demo_budget_kurus) || 1500;
    const extra = d.demo_exception_status === "approved" ? (Number(d.demo_exception_extra_kurus) || 0) : 0;
    return base + extra;
  }

  function dealSummary(d, { showCosts = false } = {}) {
    const rep = q("SELECT r.code, r.territory, r.team_id, u.name FROM field_reps r JOIN users u ON u.id=r.user_id WHERE r.user_id=?").get(d.rep_id);
    const pendingPay = q("SELECT COUNT(*) n FROM field_payments WHERE deal_id=? AND status IN ('pending','notified')").get(d.id).n;
    const activeInv = q("SELECT invoice_no, status FROM field_invoices WHERE deal_id=? AND status!='void' ORDER BY issued_at DESC LIMIT 1").get(d.id);
    const review = reviewRow(d.id);
    const activeAssist = q("SELECT id, kind, status, joined_by_name, joined_at FROM field_assist_sessions WHERE deal_id=? AND status IN ('requested','active') ORDER BY created DESC LIMIT 2").all(d.id);
    const demoBudgetKurus = effectiveDemoBudget(d);
    const demoSpentKurus = Number(d.demo_spent_kurus) || 0;
    return {
      id: d.id,
      sessionId: d.session_id || `SES-${d.id}`,
      draftId: d.draft_id || `DRF-${d.id}`,
      teamId: d.team_id || rep?.team_id || "istanbul-anadolu",
      repId: d.rep_id, repCode: rep?.code || "MERKEZ", repName: rep?.name || "Yönetici", repTerritory: rep?.territory || "",
      customerName: d.customer_name, contactName: d.contact_name, sector: d.sector,
      sectorLabel: SECTORS.find((s) => s.id === d.sector)?.ad || d.sector,
      targetKind: d.target_kind, targetKindLabel: TARGET_KINDS[d.target_kind] || d.target_kind,
      templateId: d.template_id || "kafe-qr-menu",
      stage: d.stage, stageLabel: FIELD_STAGES[d.stage] || d.stage,
      packageId: d.package_id, packageTitle: d.package_title,
      totalAmount: d.total_amount, depositAmount: d.deposit_amount, depositPaid: d.deposit_paid,
      balanceAmount: Math.max(0, d.total_amount - d.deposit_paid - d.balance_paid), balancePaid: d.balance_paid,
      discountPct: d.discount_pct, discountStatus: d.discount_status, discountRequestedPct: d.discount_requested_pct,
      hasDemo: !!d.demo_html, demoVersion: d.demo_version, demoState: d.demo_state || (d.demo_html ? "ready" : "idle"),
      demoBudgetKurus,
      demoSpentKurus,
      demoRemainingKurus: Math.max(0, demoBudgetKurus - demoSpentKurus),
      demoOpsCount: Number(d.demo_ops_count) || 0,
      demoOpsLimit: Number(d.demo_ops_limit) || 5,
      demoExceptionStatus: d.demo_exception_status || "none",
      voiceConsent: d.voice_consent || "pending",
      followupAt: d.followup_at || null,
      followupOverdue: isFollowupOverdue(d),
      followupNextStep: d.followup_next_step || "",
      lastActionSummary: d.last_action_summary || "",
      lastActionAt: d.last_action_at || d.updated,
      nextDecision: nextDecisionFor(d, review, pendingPay),
      activeAssist,
      liveUrl: d.live_url, orderId: d.order_id,
      studioProjectId: d.studio_project_id || "",
      demoPublicUrl: d.demo_html && d.public_token ? `${cfg.api}/api/field/demo/${d.public_token}` : "",
      invoiceNo: activeInv?.invoice_no || null, invoiceStatus: activeInv?.status || null, pendingPayments: pendingPay,
      firstDemoAt: d.first_demo_at || null,
      ...(showCosts ? { visitCostKurus: Number(d.visit_cost_kurus) || 0, paidAiBudgetKurus: Number(d.paid_ai_budget_kurus) || 0, paidAiSpentKurus: Number(d.paid_ai_spent_kurus) || 0 } : {}),
      created: d.created, updated: d.updated,
    };
  }

  function dealDetail(d, { includeInternal = true, showCosts = false, omitDemoHtmlIfVersion = null } = {}) {
    const payments = q("SELECT * FROM field_payments WHERE deal_id=? ORDER BY created DESC").all(d.id).map((p, idx) => paymentView(p, idx < 2 && ["pending", "notified"].includes(p.status)));
    const invoices = q("SELECT * FROM field_invoices WHERE deal_id=? ORDER BY issued_at DESC").all(d.id).map(invoiceView);
    const msgSql = includeInternal
      ? "SELECT * FROM field_messages WHERE deal_id=? ORDER BY id ASC LIMIT 120"
      : "SELECT * FROM field_messages WHERE deal_id=? AND visibility='shared' ORDER BY id ASC LIMIT 120";
    const messages = q(msgSql).all(d.id).map((m) => ({
      id: m.id, senderRole: m.sender_role, visibility: m.visibility, text: m.text, created: m.created,
      meta: (() => {
        try {
          const meta = JSON.parse(m.meta_json || "{}");
          delete meta.offlineActionId;
          delete meta.offlineActorId;
          return meta;
        } catch { return {}; }
      })(),
    }));
    const events = includeInternal
      ? q("SELECT id, actor_role, kind, summary, session_id, team_id, created FROM field_events WHERE deal_id=? ORDER BY id DESC LIMIT 40").all(d.id)
      : [];
    const revisions = q("SELECT id, draft_id, session_id, version, template_id, prompt, summary, model_used, tools_json, rationale, est_cost_kurus, actual_cost_kurus, tier, actor_role, created FROM field_demo_revisions WHERE deal_id=? ORDER BY version DESC LIMIT 30")
      .all(d.id).map((r) => ({
        id: r.id, draftId: r.draft_id, sessionId: r.session_id, version: r.version, templateId: r.template_id,
        prompt: r.prompt, summary: r.summary, modelUsed: r.model_used,
        tools: (() => { try { return JSON.parse(r.tools_json || "[]"); } catch { return []; } })(),
        rationale: r.rationale, tier: r.tier, actorRole: r.actor_role, created: r.created,
        ...(showCosts ? { estCostKurus: r.est_cost_kurus, actualCostKurus: r.actual_cost_kurus } : {}),
      }));
    const assistSessions = includeInternal
      ? q("SELECT * FROM field_assist_sessions WHERE deal_id=? ORDER BY created DESC LIMIT 20").all(d.id).map((a) => ({
        id: a.id, kind: a.kind, status: a.status, requestedByName: a.requested_by_name,
        repConsented: !!a.rep_consented, customerConsented: !!a.customer_consented,
        joinedByName: a.joined_by_name, joinedAt: a.joined_at, endedAt: a.ended_at, note: a.note, created: a.created,
      }))
      : [];
    let checklist = [];
    try { checklist = JSON.parse(d.delivery_checklist || "[]"); } catch {}
    let demoAdditions = [];
    try { demoAdditions = JSON.parse(d.demo_additions_json || "[]"); } catch {}
    const quoteReview = reviewView(d, showCosts);
    const tplMeta = resolveTemplateOrShowcase(d.template_id, d.sector);
    const settings = readSettings();
    const rep = q("SELECT commission_pct, monthly_salary_kurus FROM field_reps WHERE user_id=?").get(d.rep_id);
    const commissionEntries = showCosts
      ? q("SELECT id, payment_id, rate_pct, base_kind, base_amount_kurus, commission_kurus, created FROM field_commission_entries WHERE deal_id=? ORDER BY created DESC").all(d.id)
      : undefined;

    const estComm = showCosts ? computeCommissionAmount({
      netPrice: d.net_price, totalAmount: d.total_amount,
      profit: Math.max(0, d.net_price - (Number(d.demo_spent_kurus) || 0) - (Number(d.visit_cost_kurus) || settings.defaultVisitCostKurus)),
      ratePct: rep?.commission_pct ?? settings.defaultCommissionPct,
      baseKind: settings.commissionBase || "net_price",
    }) : null;

    const economics = showCosts ? {
      customerNetPriceKurus: d.net_price,
      customerTotalKurus: d.total_amount,
      demoAiCostKurus: Number(d.demo_spent_kurus) || 0,
      paidAiCostKurus: Number(d.paid_ai_spent_kurus) || 0,
      visitCostKurus: Number(d.visit_cost_kurus) || settings.defaultVisitCostKurus,
      commissionRatePct: rep?.commission_pct ?? settings.defaultCommissionPct,
      commissionBase: settings.commissionBase || "net_price",
      commissionEstimate: estComm,
      suggestedCostsKurus: {
        ai: Math.max(Number(d.demo_spent_kurus) || 0, 500),
        field: Number(d.visit_cost_kurus) || settings.defaultVisitCostKurus || 35000,
        development: Math.round(d.net_price * 0.2),
        depreciation: 5000,
        hosting: 15000,
        processing: Math.round(d.total_amount * 0.025),
        commission: estComm?.commissionKurus || 0,
      },
      commissionEntries,
    } : undefined;

    const skipHtml = omitDemoHtmlIfVersion != null
      && Number.isFinite(Number(omitDemoHtmlIfVersion))
      && Number(omitDemoHtmlIfVersion) > 0
      && Number(omitDemoHtmlIfVersion) === Number(d.demo_version)
      && !!d.demo_html;

    return {
      ...dealSummary(d, { showCosts }),
      phone: d.phone, email: d.email, brief: d.brief, brandColors: d.brand_colors,
      prospectId: d.prospect_id || "",
      scopeText: d.scope_text || tplMeta.defaultScope,
      exclusionsText: d.exclusions_text || tplMeta.defaultExclusions,
      openQuestions: d.open_questions || "",
      deliveryDate: d.delivery_date || "",
      revisionLimit: d.revision_limit ?? 2,
      voiceConsentAt: d.voice_consent_at || null,
      voiceConsentNote: d.voice_consent_note || "",
      followupReason: d.followup_reason || "",
      demoAdditions,
      demoExceptionReason: d.demo_exception_reason || "",
      demoExceptionExtraKurus: Number(d.demo_exception_extra_kurus) || 0,
      listPrice: d.list_price, netPrice: d.net_price, vatRate: d.vat_rate, vatAmount: d.vat_amount, depositPct: d.deposit_pct,
      demoHtml: skipHtml ? undefined : d.demo_html,
      demoHtmlUnchanged: skipHtml,
      demoTitle: d.demo_title,
      deliveryCode: includeInternal ? d.delivery_code : undefined,
      deliverySignedBy: d.delivery_signed_by, deliverySignedAt: d.delivery_signed_at, deliveryChecklist: checklist,
      payments, invoices, messages, events, revisions, assistSessions,
      quoteReview,
      ...(economics ? { economics } : {}),
      havale: !quoteReview && billing?.havale ? billing.havale() : null,
      cardOn: !quoteReview && billing?.cardOn ? billing.cardOn() : false,
    };
  }

  function computePilotMetrics(deals, settings) {
    const active = deals.filter((d) => d.stage !== "iptal");
    const withDemo = active.filter((d) => d.demo_version > 0);
    const quoted = active.filter((d) => ["teklif", "on_odeme_alindi", "teslim_hazir", "teslim_edildi", "tamamlandi"].includes(d.stage));
    const won = active.filter((d) => ["on_odeme_alindi", "teslim_hazir", "teslim_edildi", "tamamlandi"].includes(d.stage));
    const nonConverting = deals.filter((d) => ["takip", "kayip", "iptal", "kesif", "demo", "teklif"].includes(d.stage) && !won.includes(d));

    const demoDurationsMin = withDemo
      .filter((d) => d.first_demo_at && d.created)
      .map((d) => {
        const ms = Date.parse(d.first_demo_at.replace(" ", "T") + "Z") - Date.parse(d.created.replace(" ", "T") + "Z");
        return Number.isFinite(ms) && ms >= 0 ? Math.round(ms / 6000) / 10 : null;
      })
      .filter((v) => v !== null);
    const avgTimeToFirstDemoMin = demoDurationsMin.length
      ? Math.round((demoDurationsMin.reduce((s, v) => s + v, 0) / demoDurationsMin.length) * 10) / 10
      : 0;

    const totalDemoSpendKurus = withDemo.reduce((s, d) => s + (Number(d.demo_spent_kurus) || 0), 0);
    const avgCostPerDemoKurus = withDemo.length ? Math.round(totalDemoSpendKurus / withDemo.length) : 0;

    const defaultVisit = Number(settings.defaultVisitCostKurus) || 35000;
    const nonConvertingVisitCostsKurus = nonConverting.reduce((s, d) => s + (Number(d.visit_cost_kurus) || defaultVisit) + (Number(d.demo_spent_kurus) || 0), 0);
    const wonDirectAcquisitionKurus = won.reduce((s, d) => s + (Number(d.visit_cost_kurus) || defaultVisit) + (Number(d.demo_spent_kurus) || 0), 0);
    const totalAcquisitionCostPerSaleKurus = won.length
      ? Math.round((wonDirectAcquisitionKurus + nonConvertingVisitCostsKurus) / won.length)
      : (wonDirectAcquisitionKurus + nonConvertingVisitCostsKurus);

    const unfollowedCount = active.filter((d) =>
      ["kesif", "demo", "teklif"].includes(d.stage) && !d.followup_at && d.deposit_paid === 0
    ).length;

    return {
      totalSessions: active.length,
      demosCreated: withDemo.length,
      quotedCount: quoted.length,
      wonCount: won.length,
      nonConvertingCount: nonConverting.length,
      avgTimeToFirstDemoMin,
      avgCostPerDemoKurus,
      quoteConversionPct: active.length ? Math.round((quoted.length / active.length) * 1000) / 10 : 0,
      saleConversionPct: active.length ? Math.round((won.length / active.length) * 1000) / 10 : 0,
      nonConvertingVisitCostsKurus,
      totalAcquisitionCostPerSaleKurus,
      unfollowedCount,
    };
  }

  // Saha demosunu Gitmapp Stüdyo projesine (apps tablosu) aktar
  function handoffDealToStudio(d, ownerUserId = null) {
    if (!d || !d.demo_html) return null;
    try {
      const hasApps = q("SELECT name FROM sqlite_master WHERE type='table' AND name='apps'").get();
      if (!hasApps) return null;
      const now = nowSql();
      const title = clip(`${d.customer_name} · ${d.package_title || "Saha Projesi"}`, 120);
      const desc = clip(d.scope_text || d.brief || `${d.customer_name} saha satış onaylı taslak`, 320);
      const color = /^#[0-9a-f]{3,8}$/i.test(d.brand_colors || "") ? d.brand_colors : "#0f4c81";
      const existingId = d.studio_project_id || "";
      if (existingId) {
        const exists = q("SELECT id FROM apps WHERE id=?").get(existingId);
        if (exists) {
          q("UPDATE apps SET title=?, description=?, color=?, html=?, updated=? WHERE id=?")
            .run(title, desc, color, d.demo_html, now, existingId);
          return existingId;
        }
      }
      const appId = "app_" + rid(10);
      const slugBase = String(d.customer_name || "saha").toLowerCase()
        .replace(/[çğşıöü]/g, (c) => ({ ç: "c", ğ: "g", ş: "s", ı: "i", ö: "o", ü: "u" }[c] || c))
        .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 28) || "saha";
      const slug = `${slugBase}-${rid(4).toLowerCase()}`;
      const ownerId = ownerUserId || d.rep_id;
      const promptLog = JSON.stringify([
        { role: "user", content: d.brief || `${d.customer_name} için saha görüşmesi taslağı` },
        { role: "assistant", content: `Saha oturumu (${d.session_id || d.id} · v${d.demo_version || 1}) onaylı taslağı Stüdyo’ya aktarıldı.` },
      ]);
      q(`INSERT INTO apps(id, owner_id, title, slug, description, category, emoji, color, html, prompt_log, status, created, updated)
         VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
        appId, ownerId, title, slug, desc, d.sector || "kurumsal", "✨", color, d.demo_html, promptLog, "draft", now, now
      );
      q("UPDATE field_deals SET studio_project_id=?, updated=? WHERE id=?").run(appId, now, d.id);
      return appId;
    } catch {
      return null;
    }
  }

  // Ön ödeme veya bakiye kesinleştiğinde atomik güncelleme + Sipariş, Komisyon, Stüdyo & Portföy senkronu
  function confirmPaymentInternal(paymentId, { reference = "", confirmedBy = "Merkez", stripeIntent = null }) {
    return tx(() => {
      const p = q("SELECT * FROM field_payments WHERE id=?").get(paymentId);
      need(p, 404, "Ödeme kaydı bulunamadı.");
      if (p.status === "paid") return { alreadyPaid: true, payment: p, deal: q("SELECT * FROM field_deals WHERE id=?").get(p.deal_id) };
      need(["pending", "notified"].includes(p.status), 400, "Yalnızca bekleyen veya bildirilen ödeme onaylanabilir.");
      const d = q("SELECT * FROM field_deals WHERE id=?").get(p.deal_id);
      need(d, 404, "Bağlı müşteri kaydı bulunamadı.");
      const review = reviewRow(d.id);
      if (review) {
        requireReview(d, review, p);
        need(!stripeIntent && p.status === "notified" && p.method === "qr",
          409, "Deneme tahsilatını önce saha temsilcisi bildirmeli.");
        const expected = p.kind === "deposit" ? d.deposit_amount - d.deposit_paid : remainingTotal(d);
        need(p.amount === expected && p.amount > 0, 409, "Ödeme tutarı kalan tutarla eşleşmiyor.");
      }

      const paidAt = nowSql();
      const upd = q("UPDATE field_payments SET status='paid', paid_at=?, confirmed_by=?, reference=COALESCE(NULLIF(?,''), reference), stripe_intent=COALESCE(?, stripe_intent) WHERE id=? AND status IN ('pending','notified')")
        .run(paidAt, clip(confirmedBy, 80), clip(reference, 120), stripeIntent || null, p.id);
      if (!upd.changes) return { alreadyPaid: true, payment: q("SELECT * FROM field_payments WHERE id=?").get(p.id), deal: d };

      let orderId = d.order_id;
      let portfolioId = d.portfolio_customer_id;

      if (p.kind === "deposit") {
        const newDepPaid = (d.deposit_paid || 0) + p.amount;
        const nextStage = ["kesif", "demo", "teklif", "takip"].includes(d.stage) ? "on_odeme_alindi" : d.stage;
        const paidAiBudget = Math.max(Number(d.paid_ai_budget_kurus) || 0, DEFAULT_MODEL_POLICY.paid_dev.maxCostKurus);
        // İlk ön ödemede Siparişler (orders) tablosuna otomatik aktar
        if (!orderId) {
          orderId = "SH" + crypto.randomBytes(4).toString("hex").toUpperCase();
          try {
            q("INSERT INTO orders(id, user_id, status, data, customer_name, phone, email, brand, total) VALUES(?,?,?,?,?,?,?,?,?)")
              .run(orderId, d.rep_id, "Ön ödeme alındı · yapımda", JSON.stringify({
                kaynak: "Saha Satış", dealId: d.id, sessionId: d.session_id || `SES-${d.id}`, paket: d.package_title, sektor: d.sector, hedef: d.target_kind,
                toplamKurus: d.total_amount, onOdemeKurus: newDepPaid,
              }), d.customer_name, d.phone || "", d.email || "", d.customer_name, Math.round(d.total_amount / 100));
          } catch (error) {
            if (review) throw error;
          }
        }
        q("UPDATE field_deals SET deposit_paid=?, stage=?, order_id=?, paid_ai_budget_kurus=?, updated=? WHERE id=?")
          .run(newDepPaid, nextStage, orderId, paidAiBudget, paidAt, d.id);
        const studioProjectId = handoffDealToStudio(d);
        q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text) VALUES(?,?,?,?,?)")
          .run(d.id, d.rep_id, "dot", "shared", `Ön ödeme (${tl(p.amount)}) onaylandı. Projeniz üretim hattına alındı${orderId ? " · Sipariş #" + orderId : ""}${studioProjectId ? " · Stüdyo Projesi hazır" : ""}.`);
        addEvent(d.id, d.rep_id, null, "payment_deposit_paid", `Ön ödeme onaylandı: ${d.customer_name} · ${tl(p.amount)} (${confirmedBy})`);
        coreLog(`Saha ön ödeme onaylandı: ${d.customer_name} · ${tl(p.amount)}`);
      } else {
        const newBalPaid = (d.balance_paid || 0) + p.amount;
        const fullyPaid = (d.deposit_paid || 0) + newBalPaid >= d.total_amount;
        const nextStage = fullyPaid ? "tamamlandi" : d.stage;
        q("UPDATE field_deals SET balance_paid=?, stage=?, updated=? WHERE id=?")
          .run(newBalPaid, nextStage, paidAt, d.id);
        if (fullyPaid) {
          q("UPDATE field_invoices SET status='paid' WHERE deal_id=? AND status='issued'").run(d.id);
          if (d.order_id) {
            try { q("UPDATE orders SET status='Teslim edildi · tahsil edildi', updated=? WHERE id=?").run(paidAt, d.order_id); } catch {}
          }
        }
        q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text) VALUES(?,?,?,?,?)")
          .run(d.id, d.rep_id, "dot", "shared", `Bakiye ödemesi (${tl(p.amount)}) tahsil edildi.${fullyPaid ? " Dosya başarıyla tamamlandı." : ""}`);
        addEvent(d.id, d.rep_id, null, "payment_balance_paid", `Bakiye tahsil edildi: ${d.customer_name} · ${tl(p.amount)} (${confirmedBy})`);
        coreLog(`Saha bakiye tahsilatı: ${d.customer_name} · ${tl(p.amount)}`);
      }

      // Yinelenen bildirimlerde ikinci komisyon kaydı oluşmasını engelle (payment_id UNIQUE)
      const settings = readSettings();
      const rep = q("SELECT commission_pct, team_id FROM field_reps WHERE user_id=?").get(d.rep_id);
      const ratePct = rep?.commission_pct ?? settings.defaultCommissionPct;
      const baseKind = settings.commissionBase || "net_price";
      const ratio = d.total_amount > 0 ? p.amount / d.total_amount : 1;
      const revData = review && review.costs_json ? JSON.parse(review.costs_json) : null;
      const totalApprovedCost = revData ? (costsKeys.reduce((n, k) => n + (Number(revData[k]) || 0), 0) + (Number(revData.other) || 0)) : 0;
      const comm = computeCommissionAmount({
        netPrice: Math.round(d.net_price * ratio),
        totalAmount: p.amount,
        profit: Math.round(Math.max(0, d.net_price - totalApprovedCost) * ratio),
        ratePct,
        baseKind,
      });
      q(`INSERT OR IGNORE INTO field_commission_entries(id, deal_id, payment_id, rep_id, team_id, rate_pct, base_kind, base_amount_kurus, commission_kurus, created)
         VALUES(?,?,?,?,?,?,?,?,?,?)`).run(
        "CM" + rid(8).toUpperCase(), d.id, p.id, d.rep_id, d.team_id || rep?.team_id || "istanbul-anadolu",
        ratePct, comm.baseKind, comm.baseAmount, comm.commissionKurus, paidAt
      );

      // Müşteri Portföyü (portfolio.mjs) ile otomatik senkron (varsa)
      try {
        const hasPort = q("SELECT name FROM sqlite_master WHERE type='table' AND name='portfolio_customers'").get();
        if (hasPort) {
          if (!portfolioId) {
            const ins = q("INSERT INTO portfolio_customers(company, contact, email, phone, note) VALUES(?,?,?,?,?)")
              .run(d.customer_name, d.contact_name || "", d.email || "", d.phone || "", "Saha Satış kaydı · " + d.id);
            portfolioId = Number(ins.lastInsertRowid);
            q("UPDATE field_deals SET portfolio_customer_id=? WHERE id=?").run(portfolioId, d.id);
          }
          q("INSERT INTO portfolio_collections(customer_id, amount, paid_at, method, note, by) VALUES(?,?,?,?,?,?)")
            .run(portfolioId, p.amount, paidAt.slice(0, 10), p.method || "qr", `Saha ${p.kind === "deposit" ? "ön ödeme" : "bakiye"} · ${p.id}`, clip(confirmedBy, 60));
        }
      } catch (error) {
        if (review) throw error;
      }

      return { alreadyPaid: false, payment: q("SELECT * FROM field_payments WHERE id=?").get(p.id), deal: q("SELECT * FROM field_deals WHERE id=?").get(d.id) };
    });
  }

  // ==================== SAHA PERSONELİ UÇ NOKTALARI (/api/field/*) ====================

  const templateMetaList = () => FIELD_DEMO_TEMPLATES.map((t) => ({
    id: t.id, title: t.title, category: t.category, categoryLabel: t.categoryLabel,
    sector: t.sector, targetKind: t.targetKind, visualId: t.visualId, offlineReady: t.offlineReady,
    estimatedMinutes: t.estimatedMinutes, suggestedPackId: t.suggestedPackId,
    summary: t.summary, workflowSteps: t.workflowSteps,
    defaultScope: t.defaultScope, defaultExclusions: t.defaultExclusions,
  }));

  const premiumShowcaseMetaList = () => PREMIUM_SHOWCASES.map((s) => ({
    id: s.id, title: s.title, badge: s.badge, sector: s.sector, category: s.category,
    sectorLabel: s.categoryLabel, targetKind: s.targetKind,
    accentColor: s.accentDefault, accentDefault: s.accentDefault,
    styleFamily: s.styleTag, styleTag: s.styleTag,
    featured: s.id === "premium-oto-parca-ai", offlineReady: true,
    estimatedMinutes: s.estimatedMinutes, suggestedPackId: s.suggestedPackId,
    summary: s.summary, highlights: s.highlights,
    defaultScope: s.defaultScope, defaultExclusions: s.defaultExclusions,
  }));

  route("GET", "/api/field/me", ({ user }) => {
    const rep = requireFieldAccess(user);
    const settings = readSettings();
    const myDeals = q("SELECT * FROM field_deals WHERE rep_id=? AND stage!='iptal' ORDER BY updated DESC").all(user.id);
    const stats = {
      activeDeals: myDeals.filter((x) => !["tamamlandi", "kayip"].includes(x.stage)).length,
      completedDeals: myDeals.filter((x) => x.stage === "tamamlandi").length,
      followupsDue: myDeals.filter((x) => isFollowupOverdue(x)).length,
      pipelineTotal: myDeals.filter((x) => !["tamamlandi", "kayip"].includes(x.stage)).reduce((s, x) => s + (x.total_amount || 0), 0),
      collectedTotal: myDeals.reduce((s, x) => s + (x.deposit_paid || 0) + (x.balance_paid || 0), 0),
      pendingDiscounts: myDeals.filter((x) => x.discount_status === "pending").length,
    };
    return {
      rep: {
        userId: rep.user_id, code: rep.code, name: rep.name || user.name || "", email: rep.email || user.email,
        territory: rep.territory || "", teamId: rep.team_id || "istanbul-anadolu", role: rep.role || "rep",
        maxDiscountPct: rep.max_discount_pct, commissionPct: rep.commission_pct,
        dailyDemoLimit: rep.daily_demo_limit, status: rep.status, activeDealId: rep.active_deal_id || null,
        isAdmin: isAdmin(user),
        isTeamManager: isAdmin(user) || rep.role === "manager",
      },
      stats,
      packs: settings.packs,
      teams: settings.teams,
      templates: templateMetaList(),
      premiumShowcases: premiumShowcaseMetaList(),
      sectorPlaybooks: SECTOR_USAGE_PLAYBOOKS,
      designPrinciples: PREMIUM_DESIGN_PRINCIPLES,
      visuals: DEMO_VISUAL_LIBRARY,
      modelPolicy: DEFAULT_MODEL_POLICY,
      sectors: SECTORS.map((s) => ({ id: s.id, ad: s.ad, app: s.app, tpl: s.tpl })),
      targetKinds: TARGET_KINDS,
      stages: FIELD_STAGES,
      statuses: REP_STATUSES,
      defaults: {
        depositPct: settings.defaultDepositPct,
        vatRate: settings.defaultVatRate,
        demoBudgetKurus: settings.defaultDemoBudgetKurus,
        demoOpsLimit: settings.defaultDemoOpsLimit,
        commissionBase: settings.commissionBase,
      },
      devMode: quoteReviewOn,
      aiLiveBuilderReady: !!aiReady(),
      geminiLiveReady: !!liveReady(user, "gitmapp"), openaiRealtimeReady: !!realtimeReady(user, "gitmapp"),
      havale: billing?.havale ? billing.havale() : null,
      cardOn: billing?.cardOn ? billing.cardOn() : false,
    };
  });

  route("GET", "/api/field/templates", ({ user }) => {
    requireFieldAccess(user);
    return {
      templates: FIELD_DEMO_TEMPLATES.map((t) => ({
        ...templateMetaList().find((m) => m.id === t.id),
        offlineHtml: t.render({ customer_name: t.title, brand_colors: "#0f4c81", brief: t.summary, demo_version: 1 }, { version: 1 }),
      })),
      premiumShowcases: PREMIUM_SHOWCASES.map((s) => ({
        ...premiumShowcaseMetaList().find((m) => m.id === s.id),
        offlineHtml: renderPremiumShowcase({ customer_name: s.title, brand_colors: s.accentDefault, brief: s.summary, demo_version: 1 }, s.id, { version: 1 }).html,
      })),
      sectorPlaybooks: SECTOR_USAGE_PLAYBOOKS,
      designPrinciples: PREMIUM_DESIGN_PRINCIPLES,
      visuals: DEMO_VISUAL_LIBRARY,
    };
  });

  route("GET", "/api/field/today", ({ user }) => {
    const rep = requireFieldAccess(user);
    const deals = q("SELECT * FROM field_deals WHERE rep_id=? ORDER BY updated DESC LIMIT 100").all(user.id);
    const summaries = deals.map((d) => dealSummary(d));
    const openDeals = summaries.filter((d) => !["tamamlandi", "iptal", "kayip"].includes(d.stage));
    const followupsDue = summaries.filter((d) => d.followupOverdue || d.stage === "takip");
    const activeClaims = q("SELECT * FROM field_prospect_claims WHERE status='active' ORDER BY claimed_at DESC LIMIT 60").all().map((c) => ({
      prospectId: c.prospect_id, businessName: c.business_name, teamId: c.team_id,
      repId: c.rep_id, repCode: c.rep_code, repName: c.rep_name, dealId: c.deal_id,
      isMine: c.rep_id === user.id, claimedAt: c.claimed_at,
    }));
    return {
      rep: { code: rep.code, name: rep.name || user.name || "", teamId: rep.team_id || "istanbul-anadolu" },
      assignedDeals: openDeals,
      openDeals,
      followupsDue,
      activeClaims,
      trainingDrills: [
        { id: "drill-no-voice", title: "Prova 1 · Müşteri ses izni vermez", summary: "Ses iznini reddet, elle not ekle ve aynı taslakta yazılı Dot revizyonu üret." },
        { id: "drill-offline", title: "Prova 2 · İnternet kesilir", summary: "Çevrimdışı moda geç, önbellekteki hazır şablon demosunu iPad'de kesintisiz aç." },
        { id: "drill-budget", title: "Prova 3 · Demo bütçesi aşılır", summary: "Ücretsiz demo limiti dolduğunda kapsamı küçült veya hazır şablona dön; gerekirse merkeze istisna ilet." },
      ],
    };
  });

  const loadAllProspects = () => {
    const customRows = q("SELECT * FROM field_custom_prospects ORDER BY created DESC LIMIT 100").all().map((r) => ({
      id: r.id,
      businessName: r.business_name,
      category: r.category || "kafe-restoran",
      sector: r.sector || "restoran",
      region: r.region || "istanbul-anadolu",
      district: r.district || r.address || "Saha kaydı",
      address: r.address || "",
      lat: Number.isFinite(Number(r.lat)) ? Number(r.lat) : null,
      lng: Number.isFinite(Number(r.lng)) ? Number(r.lng) : null,
      whyRecommended: r.why_recommended || "Saha temsilcisi tarafından eklendi.",
      verifiableObservations: (() => { try { return JSON.parse(r.observations_json || "[]"); } catch { return []; } })(),
      estimatedNeeds: (() => { try { return JSON.parse(r.estimated_needs_json || "[]"); } catch { return []; } })(),
      recommendedTemplates: (() => { try { return JSON.parse(r.recommended_templates_json || '["kafe-qr-menu"]'); } catch { return ["kafe-qr-menu"]; } })(),
      custom: true,
    }));
    return [...customRows, ...DEV_FIELD_PROSPECTS];
  };

  // Sihirli Müşteri Bulucu: yalnız kullanıcı istediğinde konum kullanır; manuel bölge seçimi ve gerçek saha adayı ekleme vardır; otomatik arama/mesaj YOKTUR.
  route("GET", "/api/field/prospects", ({ user, url }) => {
    const rep = requireFieldAccess(user);
    const settings = readSettings();
    const region = clip(url.searchParams.get("region"), 40);
    const category = clip(url.searchParams.get("category"), 40);
    const term = clip(url.searchParams.get("q"), 80).toLocaleLowerCase("tr-TR");
    const latRaw = url.searchParams.get("lat");
    const lngRaw = url.searchParams.get("lng");
    const hasGeo = latRaw !== null && lngRaw !== null && Number.isFinite(Number(latRaw)) && Number.isFinite(Number(lngRaw));
    const lat = hasGeo ? Number(latRaw) : null;
    const lng = hasGeo ? Number(lngRaw) : null;

    const claims = Object.fromEntries(
      q("SELECT * FROM field_prospect_claims WHERE status='active'").all().map((c) => [c.prospect_id, c])
    );

    const list = loadAllProspects()
      .filter((p) => (!region || p.region === region || p.district.toLocaleLowerCase("tr-TR").includes(region.toLocaleLowerCase("tr-TR")))
        && (!category || p.category === category)
        && (!term || p.businessName.toLocaleLowerCase("tr-TR").includes(term) || p.district.toLocaleLowerCase("tr-TR").includes(term) || p.whyRecommended.toLocaleLowerCase("tr-TR").includes(term)))
      .map((p) => {
        const distanceKm = hasGeo && p.lat != null && p.lng != null ? haversineKm(lat, lng, p.lat, p.lng) : null;
        const claim = claims[p.id] || null;
        const needScore = p.verifiableObservations.length * 25 + p.recommendedTemplates.length * 10;
        const distPenalty = distanceKm != null ? Math.min(40, distanceKm * 1.5) : 0;
        const rankScore = Math.round(Math.max(10, Math.min(100, 50 + needScore - distPenalty)));
        const mapsQuery = encodeURIComponent(`${p.businessName} ${p.address || p.district || ""}`.trim());
        return {
          ...p,
          distanceKm,
          rankScore,
          mapsUrl: `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`,
          recommendedDemos: p.recommendedTemplates.map((tid) => {
            const t = findDemoTemplate(tid, p.sector);
            return { id: t.id, title: t.title, estimatedMinutes: t.estimatedMinutes, offlineReady: t.offlineReady };
          }),
          claimedBy: claim ? {
            repId: claim.rep_id, repCode: claim.rep_code, repName: claim.rep_name,
            teamId: claim.team_id, dealId: claim.deal_id, isMine: claim.rep_id === user.id, claimedAt: claim.claimed_at,
          } : null,
          autoOutreachDisabled: true,
        };
      })
      .sort((a, b) => (a.distanceKm != null && b.distanceKm != null ? a.distanceKm - b.distanceKm : b.rankScore - a.rankScore));

    const regionList = [
      { id: "", label: "Tüm bölgeler" },
      ...(settings.teams || DEFAULT_FIELD_TEAMS).map((t) => ({ id: t.id, label: t.name })),
    ];
    return {
      prospects: list,
      locationUsed: hasGeo,
      regions: regionList,
      policyNote: "Konum yalnız sizin izninizle kullanılır. Tahmini ihtiyaçlar görüşmede doğrulanmalıdır; otomatik arama veya mesaj gönderilmez.",
      repTeamId: rep.team_id || "istanbul-anadolu",
    };
  });

  route("POST", "/api/field/prospects", ({ user, body }) => tx(() => {
    const rep = requireFieldAccess(user);
    const businessName = clip(body.businessName, 120);
    need(businessName.length >= 2, 400, "İşletme adı en az 2 karakter olmalı.");
    const category = body.category === "sanayi" ? "sanayi" : "kafe-restoran";
    const sector = clip(body.sector, 40) || (category === "sanayi" ? "sanayi" : "restoran");
    const region = clip(body.region, 40) || rep.team_id || "istanbul-anadolu";
    const district = clip(body.district, 80) || region;
    const address = clip(body.address, 200);
    const observation = clip(body.observation, 240);
    const estimatedNeed = clip(body.estimatedNeed, 240);
    const tpl = findDemoTemplate(body.templateId || `${businessName} ${observation}`, sector);
    const id = "prs-custom-" + rid(6).toLowerCase();
    const lat = Number.isFinite(Number(body.lat)) ? Number(body.lat) : null;
    const lng = Number.isFinite(Number(body.lng)) ? Number(body.lng) : null;
    q(`INSERT INTO field_custom_prospects(id, business_name, category, sector, region, district, address, lat, lng, why_recommended, observations_json, estimated_needs_json, recommended_templates_json, created_by, team_id)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      id, businessName, category, sector, region, district, address, lat, lng,
      clip(body.whyRecommended, 240) || `${district} bölgesinde sahadan eklendi.`,
      JSON.stringify(observation ? [observation] : ["Sahada gözlemlenen potansiyel işletme"]),
      JSON.stringify(estimatedNeed ? [estimatedNeed] : ["Görüşmede dijital akış ihtiyacı doğrulanacak"]),
      JSON.stringify([tpl.id]),
      user.id, rep.team_id || "istanbul-anadolu"
    );
    addEvent(null, user.id, user, "prospect_added", `Sahadan yeni aday işletme eklendi: ${businessName} (${district})`);
    return { ok: true, id, businessName };
  }));

  route("POST", "/api/field/prospects/:pid/claim", ({ user, params, body }) => tx(() => {
    const rep = requireFieldAccess(user);
    const prospect = loadAllProspects().find((p) => p.id === params.pid);
    need(prospect, 404, "Aday işletme bulunamadı.");
    const existing = q("SELECT * FROM field_prospect_claims WHERE prospect_id=? AND status='active'").get(prospect.id);
    if (existing && existing.rep_id !== user.id && !isAdmin(user)) {
      need(false, 409, `Bu işletme ziyareti zaten ${existing.rep_name} (${existing.rep_code}) tarafından üstlenilmiş.`);
    }
    const now = nowSql();
    let dealId = existing?.deal_id || null;
    if (body.startDeal && !dealId) {
      const settings = readSettings();
      const tpl = findDemoTemplate(body.templateId || prospect.recommendedTemplates[0], prospect.sector);
      const pack = settings.packs.find((p) => p.id === tpl.suggestedPackId) || settings.packs[0];
      const fin = computeDealFinancials({
        listPrice: pack?.price || 1490000, discountPct: 0, vatRate: settings.defaultVatRate,
        depositPct: pack?.depositPct ?? settings.defaultDepositPct,
      });
      dealId = "FD" + rid(8).toUpperCase();
      const sessionId = "SES-" + rid(6).toUpperCase();
      const draftId = "DRF-" + rid(6).toUpperCase();
      q(`INSERT INTO field_deals(
        id, rep_id, team_id, session_id, draft_id, prospect_id, template_id,
        customer_name, contact_name, phone, email, sector, target_kind, brief, brand_colors,
        scope_text, exclusions_text, open_questions, delivery_date, revision_limit,
        demo_budget_kurus, demo_ops_limit, visit_cost_kurus,
        stage, package_id, package_title, list_price, discount_pct, discount_status, discount_requested_pct,
        net_price, vat_rate, vat_amount, total_amount, deposit_pct, deposit_amount, balance_amount,
        delivery_code, public_token, created, updated
      ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
        dealId, user.id, rep.team_id || "istanbul-anadolu", sessionId, draftId, prospect.id, tpl.id,
        prospect.businessName, clip(body.contactName, 80), clip(body.phone, 40), clip(body.email, 120).toLowerCase(),
        prospect.sector, prospect.targetKind, prospect.verifiableObservations.join(" "), prospect.brandColor || "#0f4c81",
        tpl.defaultScope, tpl.defaultExclusions, prospect.estimatedNeeds.join(" "), "", 2,
        settings.defaultDemoBudgetKurus || 1500, settings.defaultDemoOpsLimit || 5, settings.defaultVisitCostKurus || 35000,
        "kesif", pack?.id || "", pack?.title || "Özel Paket", fin.listPrice, 0, "none", 0,
        fin.netPrice, fin.vatRate, fin.vatAmount, fin.totalAmount, fin.depositPct, fin.depositAmount, fin.balanceAmount,
        String(crypto.randomInt(100000, 999999)), tok(16), now, now
      );
      if (quoteReviewOn) q("INSERT INTO field_quote_review(deal_id) VALUES(?)").run(dealId);
      q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text) VALUES(?,?,?,?,?)")
        .run(dealId, user.id, "dot", "shared", `${prospect.businessName} ziyareti üstlenildi. Önerilen hazır şablon: ${tpl.title}. İlk ücretsiz demoyu tek dokunuşla açabilirsin.`);
      addEvent(dealId, user.id, user, "prospect_claimed", `Ziyaret üstlenildi ve görüşme açıldı: ${prospect.businessName} (${rep.code})`);
    }
    q(`INSERT INTO field_prospect_claims(prospect_id, business_name, team_id, rep_id, rep_code, rep_name, deal_id, status, claimed_at, updated)
       VALUES(?,?,?,?,?,?,?,'active',?,?)
       ON CONFLICT(prospect_id) DO UPDATE SET rep_id=excluded.rep_id, rep_code=excluded.rep_code, rep_name=excluded.rep_name,
       team_id=excluded.team_id, deal_id=COALESCE(excluded.deal_id, field_prospect_claims.deal_id), status='active', updated=excluded.updated`)
      .run(prospect.id, prospect.businessName, rep.team_id || "istanbul-anadolu", user.id, rep.code, rep.name || user.name || rep.code, dealId, now, now);
    return {
      ok: true,
      claim: q("SELECT * FROM field_prospect_claims WHERE prospect_id=?").get(prospect.id),
      deal: dealId ? dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(dealId)) : null,
    };
  }));

  route("POST", "/api/field/presence", ({ user, body }) => {
    requireFieldAccess(user);
    const status = REP_STATUSES[body.status] ? body.status : "cevrimici";
    const dealId = body.activeDealId ? clip(body.activeDealId, 40) : null;
    if (dealId) ownDeal(user, dealId);
    const exists = q("SELECT user_id FROM field_reps WHERE user_id=?").get(user.id);
    if (exists) {
      q("UPDATE field_reps SET status=?, active_deal_id=?, last_seen=?, updated=? WHERE user_id=?")
        .run(status, dealId, nowSql(), nowSql(), user.id);
    }
    return { ok: true, status, activeDealId: dealId, at: nowSql() };
  });

  route("GET", "/api/field/deals", ({ user, url }) => {
    requireFieldAccess(user);
    const stage = url.searchParams.get("stage") || "";
    const term = clip(url.searchParams.get("q"), 80).toLowerCase();
    const rows = q("SELECT * FROM field_deals WHERE rep_id=? ORDER BY updated DESC LIMIT 100").all(user.id)
      .filter((d) => (!stage || d.stage === stage) && (!term || d.customer_name.toLowerCase().includes(term) || (d.contact_name || "").toLowerCase().includes(term)))
      .map((d) => dealSummary(d));
    return { deals: rows };
  });

  route("POST", "/api/field/deals", ({ user, body }) => {
    const rep = requireFieldAccess(user);
    const settings = readSettings();
    const customerName = clip(body.customerName || body.customer_name, 140);
    need(customerName.length >= 2, 400, "İşletme veya müşteri adı en az 2 karakter olmalı.");
    const prospectId = clip(body.prospectId || body.prospect_id, 60);
    if (prospectId) {
      const claim = q("SELECT * FROM field_prospect_claims WHERE prospect_id=? AND status='active'").get(prospectId);
      if (claim && claim.rep_id !== user.id && !isAdmin(user)) {
        need(false, 409, `Bu işletme zaten ${claim.rep_name} (${claim.rep_code}) tarafından üstlenilmiş.`);
      }
    }
    const sector = SECTORS.some((s) => s.id === body.sector) ? body.sector : "restoran";
    const targetKind = TARGET_KINDS[body.targetKind || body.target_kind] ? (body.targetKind || body.target_kind) : "site";
    const tpl = resolveTemplateOrShowcase(body.templateId || body.template_id || `${customerName} ${body.brief || ""}`, sector);
    const pack = settings.packs.find((p) => p.id === body.packageId) || settings.packs.find((p) => p.kind === targetKind) || settings.packs[0];
    const fin = computeDealFinancials({
      listPrice: !quoteReviewOn && body.listPrice != null ? Math.round(Number(body.listPrice) * 100) : (pack?.price || 1490000),
      discountPct: 0,
      vatRate: settings.defaultVatRate,
      depositPct: body.depositPct ?? pack?.depositPct ?? settings.defaultDepositPct,
    });
    const id = "FD" + rid(8).toUpperCase();
    const sessionId = "SES-" + rid(6).toUpperCase();
    const draftId = "DRF-" + rid(6).toUpperCase();
    const deliveryCode = String(crypto.randomInt(100000, 999999));
    const publicToken = tok(16);
    const color = /^#[0-9a-f]{3,6}$/i.test(String(body.brandColors || "")) ? String(body.brandColors) : "#0f4c81";
    const teamId = rep.team_id || "istanbul-anadolu";
    const now = nowSql();

    tx(() => {
      q(`INSERT INTO field_deals(
        id, rep_id, team_id, session_id, draft_id, prospect_id, template_id,
        customer_name, contact_name, phone, email, sector, target_kind, brief, brand_colors,
        scope_text, exclusions_text, open_questions, delivery_date, revision_limit,
        demo_budget_kurus, demo_ops_limit, visit_cost_kurus,
        stage, package_id, package_title, list_price, discount_pct, discount_status, discount_requested_pct,
        net_price, vat_rate, vat_amount, total_amount, deposit_pct, deposit_amount, balance_amount,
        delivery_code, public_token, created, updated
      ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
        id, user.id, teamId, sessionId, draftId, prospectId, tpl.id,
        customerName, clip(body.contactName, 80), clip(body.phone, 40), clip(body.email, 120).toLowerCase(),
        sector, targetKind, clip(body.brief, 2000), color,
        clip(body.scopeText, 2000) || tpl.defaultScope,
        clip(body.exclusionsText, 2000) || tpl.defaultExclusions,
        clip(body.openQuestions, 1000),
        clip(body.deliveryDate, 30),
        clampInt(body.revisionLimit ?? 2, 1, 10, 2),
        settings.defaultDemoBudgetKurus || 1500,
        settings.defaultDemoOpsLimit || 5,
        settings.defaultVisitCostKurus || 35000,
        "kesif", pack?.id || "", pack?.title || "Özel Paket",
        fin.listPrice, 0, "none", 0, fin.netPrice, fin.vatRate, fin.vatAmount, fin.totalAmount,
        fin.depositPct, fin.depositAmount, fin.balanceAmount, deliveryCode, publicToken, now, now
      );
      if (quoteReviewOn) q("INSERT INTO field_quote_review(deal_id) VALUES(?)").run(id);
      if (prospectId) {
        q(`INSERT INTO field_prospect_claims(prospect_id, business_name, team_id, rep_id, rep_code, rep_name, deal_id, status, claimed_at, updated)
           VALUES(?,?,?,?,?,?,?,'active',?,?)
           ON CONFLICT(prospect_id) DO UPDATE SET deal_id=excluded.deal_id, updated=excluded.updated`)
          .run(prospectId, customerName, teamId, user.id, rep.code, rep.name || user.name || rep.code, id, now, now);
      }

      q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text) VALUES(?,?,?,?,?)")
        .run(id, user.id, "dot", "shared", body.autoDemo
          ? `${customerName} görüşmesi hazır (${sessionId}). ${tpl.title} başlangıç demosu v1 olarak açıldı; müşterinin isteğini söyleyerek veya yazarak aynı taslağı güncelleyebilirsin.`
          : `${customerName} görüşmesi hazır (${sessionId}). Hazır şablonla ücretsiz demoyu açabilir veya müşterinin isteğini yazarak aynı taslağı güncelleyebilirsin.`);
      if (body.autoDemo) {
        const createdDeal = q("SELECT * FROM field_deals WHERE id=?").get(id);
        const rendered = renderAnyTemplateOrShowcase(createdDeal, tpl.id, {
          prompt: clip(body.brief, 400),
          additions: body.brief ? [clip(body.brief, 400)] : [],
          brandColor: color,
          compact: false,
          version: 1,
        });
        const revId = "REV-" + rid(6).toUpperCase();
        q(`UPDATE field_deals SET demo_html=?, demo_title=?, demo_version=1, template_id=?, demo_state='ready',
            demo_additions_json=?, first_demo_at=?, stage='demo', updated=? WHERE id=?`)
          .run(rendered.html, `${customerName} · Demo v1`, tpl.id,
            JSON.stringify(body.brief ? [clip(body.brief, 400)] : []), now, now, id);
        q(`INSERT INTO field_demo_revisions(
            id, deal_id, draft_id, session_id, version, template_id, prompt, summary,
            model_used, tools_json, rationale, est_cost_kurus, actual_cost_kurus, tier, actor_id, actor_role, html, created
          ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
          revId, id, draftId, sessionId, 1, tpl.id,
          clip(body.brief, 400) || "Başlangıç şablonu açıldı",
          `Başlangıç hazır şablonu (${tpl.title}) ile demo v1 oluşturuldu.`,
          "dot-local-template", JSON.stringify(["template_renderer", "visual_library"]),
          "Yeni görüşme açılışında çevrimdışı uyumlu hazır şablon uygulandı (0 ₺ ek AI maliyeti).",
          0, 0, "free_demo", user.id, isAdmin(user) ? "admin" : "rep", rendered.html, now
        );
      }
      addEvent(id, user.id, user, "deal_created", `Yeni saha görüşmesi açıldı: ${customerName} (${rep.code})`, { sessionId, teamId });
      try { q("UPDATE field_reps SET status=?, active_deal_id=?, last_seen=?, updated=? WHERE user_id=?").run(body.autoDemo ? "demo_sunum" : "gorusmede", id, now, now, user.id); } catch {}
    });
    return { deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(id)) };
  });

  route("GET", "/api/field/deals/:id", ({ user, params }) => {
    requireFieldAccess(user);
    const d = ownDeal(user, params.id);
    return { deal: dealDetail(d, { includeInternal: true }) };
  });

  // Müşteri sesli görüşme açık onayı (yoksa elle not modu kullanılır)
  route("POST", "/api/field/deals/:id/voice-consent", ({ user, params, body }) => tx(() => {
    requireFieldAccess(user);
    const d = ownDeal(user, params.id);
    const status = body.status === "granted" ? "granted" : "denied";
    const note = clip(body.note, 240);
    const now = nowSql();
    q("UPDATE field_deals SET voice_consent=?, voice_consent_at=?, voice_consent_note=?, updated=? WHERE id=?")
      .run(status, now, note, now, d.id);
    addEvent(d.id, d.rep_id, user, status === "granted" ? "voice_consent_granted" : "voice_consent_denied",
      status === "granted" ? "Müşteri uygulama içi sesli görüşme onayı verdi." : "Ses izni verilmedi; elle not moduna geçildi.");
    return { deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id)) };
  }));

  // Çevrimdışı kaydın yanıtı kaybolursa, aynı hesabın aynı işteki tekrarı yeni not/revizyon oluşturmaz.
  const offlineDotInFlight = new Map();
  function offlineActionId(body) {
    if (body.offlineActionId == null) return null;
    const id = String(body.offlineActionId);
    need(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id), 400, "Çevrimdışı kayıt kimliği geçersiz.");
    return id;
  }
  function offlineReceipt(deal, user, role, id) {
    return id && q(`SELECT id FROM field_messages WHERE deal_id=? AND sender_role=?
      AND json_extract(meta_json,'$.offlineActorId')=?
      AND json_extract(meta_json,'$.offlineActionId')=? LIMIT 1`).get(deal.id, role, String(user.id), id);
  }

  // Elle görüşme notu (ses izni reddedildiğinde de tam çalışır)
  route("POST", "/api/field/deals/:id/notes", ({ user, params, body }) => tx(() => {
    requireFieldAccess(user);
    const d = ownDeal(user, params.id);
    const actionId = offlineActionId(body);
    if (offlineReceipt(d, user, "rep", actionId)) return { deal: dealDetail(d), alreadySynced: true };
    const text = clip(body.text, 2000);
    need(text.length >= 2, 400, "Görüşme notu en az 2 karakter olmalı.");
    const visibility = body.visibility === "internal" ? "internal" : "shared";
    q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text, meta_json) VALUES(?,?,?,?,?,?)")
      .run(d.id, d.rep_id, "rep", visibility, text, JSON.stringify({ manualNote: true, ...(actionId && { offlineActionId: actionId, offlineActorId: String(user.id) }) }));
    if (body.openQuestions !== undefined) {
      q("UPDATE field_deals SET open_questions=?, updated=? WHERE id=?").run(clip(body.openQuestions, 1000), nowSql(), d.id);
    } else {
      touchDeal(d.id);
    }
    addEvent(d.id, d.rep_id, user, "manual_note_added", `Elle görüşme notu eklendi (${visibility === "internal" ? "dahili" : "ortak"}).`);
    return { deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id)) };
  }));

  // Satış olmazsa sonraki adım, tarih ve neden kaydı (döndüğünde aynı not ve demo açılır)
  route("POST", "/api/field/deals/:id/followup", ({ user, params, body }) => tx(() => {
    requireFieldAccess(user);
    const d = ownDeal(user, params.id);
    need(d.stage !== "iptal" && d.stage !== "tamamlandi", 409, "Kapalı dosyada takip güncellenemez.");
    const nextStep = clip(body.nextStep || body.followupNextStep, 300);
    const reason = clip(body.reason || body.followupReason, 300);
    const followupAt = clip(body.followupAt, 32);
    need(nextStep.length >= 2, 400, "Sonraki adım açıklaması gerekli.");
    need(/^\d{4}-\d{2}-\d{2}/.test(followupAt), 400, "Takip tarihi YYYY-AA-GG biçiminde olmalı.");
    const stage = body.outcome === "kayip" ? "kayip" : (["kesif", "demo", "teklif", "takip"].includes(d.stage) ? "takip" : d.stage);
    q("UPDATE field_deals SET stage=?, followup_at=?, followup_next_step=?, followup_reason=?, updated=? WHERE id=?")
      .run(stage, followupAt, nextStep, reason, nowSql(), d.id);
    q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text, meta_json) VALUES(?,?,?,?,?,?)")
      .run(d.id, d.rep_id, "rep", "internal", `Takip planlandı (${followupAt}): ${nextStep}${reason ? " · Neden: " + reason : ""}`, JSON.stringify({ followup: true }));
    addEvent(d.id, d.rep_id, user, "followup_scheduled", `Takip kaydedildi (${followupAt}) · ${nextStep}`);
    return { deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id)) };
  }));

  route("POST", "/api/field/deals/:id/quote-accept", ({ user, params, body }) => tx(() => {
    requireFieldAccess(user);
    const d = ownDeal(user, params.id);
    const review = reviewRow(d.id);
    need(review && d.stage !== "iptal" && d.deposit_amount >= 100, 409, "Bu dosyada kabul edilebilir bir teklif yok.");
    need((d.demo_version || 0) >= 1, 409, "Müşteri ücretsiz demoyu görmeden teklif kabulü ve ödeme aşamasına geçilemez.");
    const key = quoteKey(d, review);
    need(body.key === key, 409, "Müşteri kabulünü güncel teklif için kaydedin.");
    if (review.accepted_key !== key) {
      q("UPDATE field_quote_review SET accepted_key=? WHERE deal_id=?").run(key, d.id);
      if (["kesif", "demo", "takip"].includes(d.stage)) {
        q("UPDATE field_deals SET stage='teklif', updated=? WHERE id=?").run(nowSql(), d.id);
      } else {
        touchDeal(d.id);
      }
      addEvent(d.id, d.rep_id, user, "quote_customer_acceptance_recorded", `Temsilci teklif v${review.revision} için müşteri kabulünü kaydetti.`);
    }
    return { deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id)) };
  }));

  route("PATCH", "/api/field/deals/:id", ({ user, params, body }) => tx(() => {
    const rep = requireFieldAccess(user);
    const d = ownDeal(user, params.id);
    const review = reviewRow(d.id);
    need(d.stage !== "iptal", 409, "İptal edilmiş kayıt değiştirilemez.");
    const settings = readSettings();

    const customerName = body.customerName !== undefined ? clip(body.customerName, 140) : d.customer_name;
    need(customerName.length >= 2, 400, "İşletme adı gerekli.");
    const contactName = body.contactName !== undefined ? clip(body.contactName, 80) : d.contact_name;
    const phone = body.phone !== undefined ? clip(body.phone, 40) : d.phone;
    const email = body.email !== undefined ? clip(body.email, 120).toLowerCase() : d.email;
    const sector = body.sector && SECTORS.some((s) => s.id === body.sector) ? body.sector : d.sector;
    const targetKind = body.targetKind && TARGET_KINDS[body.targetKind] ? body.targetKind : d.target_kind;
    const templateId = isKnownTemplateId(body.templateId) ? body.templateId : (d.template_id || "kafe-qr-menu");
    const brief = body.brief !== undefined ? clip(body.brief, 2000) : d.brief;
    const scopeText = body.scopeText !== undefined ? clip(body.scopeText, 2000) : (d.scope_text || "");
    const exclusionsText = body.exclusionsText !== undefined ? clip(body.exclusionsText, 2000) : (d.exclusions_text || "");
    const openQuestions = body.openQuestions !== undefined ? clip(body.openQuestions, 1000) : (d.open_questions || "");
    const deliveryDate = body.deliveryDate !== undefined ? clip(body.deliveryDate, 30) : (d.delivery_date || "");
    const revisionLimit = body.revisionLimit != null ? clampInt(body.revisionLimit, 1, 10, d.revision_limit ?? 2) : (d.revision_limit ?? 2);
    const brandColors = body.brandColors && /^#[0-9a-f]{3,6}$/i.test(body.brandColors) ? body.brandColors : d.brand_colors;

    let packageId = d.package_id, packageTitle = d.package_title, listPrice = d.list_price;
    if (body.packageId && body.packageId !== d.package_id) {
      const pack = settings.packs.find((p) => p.id === body.packageId);
      need(pack, 404, "Seçilen paket bulunamadı.");
      packageId = pack.id; packageTitle = pack.title; listPrice = pack.price;
    } else if (body.customPriceTl != null && isAdmin(user)) {
      const p = Math.round(Number(body.customPriceTl) * 100);
      need(Number.isFinite(p) && p >= 10000 && p <= 500000000, 400, "Tutar geçersiz.");
      listPrice = p;
    }

    let discountPct = d.discount_pct, discountStatus = d.discount_status, discountRequestedPct = d.discount_requested_pct;
    if (body.discountPct != null) {
      const reqDisc = clampInt(body.discountPct, 0, 50, 0);
      if (review) {
        discountPct = reqDisc;
        discountStatus = reqDisc > 0 ? "quote_review" : "none";
        discountRequestedPct = reqDisc;
      } else if (reqDisc <= rep.max_discount_pct || isAdmin(user)) {
        discountPct = reqDisc;
        discountStatus = reqDisc > 0 ? "approved" : "none";
        discountRequestedPct = reqDisc;
      } else {
        discountStatus = "pending";
        discountRequestedPct = reqDisc;
        addEvent(d.id, d.rep_id, user, "discount_requested", `%${reqDisc} indirim talebi Merkez onayına gönderildi (tavan %${rep.max_discount_pct}).`);
        q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text) VALUES(?,?,?,?,?)")
          .run(d.id, d.rep_id, "rep", "internal", `%${reqDisc} özel indirim talebi Merkez onayına iletildi.`);
      }
    }

    const depositPct = body.depositPct != null ? clampInt(body.depositPct, 10, 100, d.deposit_pct) : d.deposit_pct;
    const fin = computeDealFinancials({ listPrice, discountPct, vatRate: d.vat_rate, depositPct });

    let stage = d.stage;
    if (body.stage && ["kesif", "demo", "teklif", "takip", "kayip"].includes(body.stage) && ["kesif", "demo", "teklif", "takip", "kayip"].includes(d.stage)) {
      stage = body.stage;
    }

    const after = {
      ...d, customer_name: customerName, sector, brief, brand_colors: brandColors, target_kind: targetKind,
      scope_text: scopeText, exclusions_text: exclusionsText, delivery_date: deliveryDate, revision_limit: revisionLimit,
      package_id: packageId, package_title: packageTitle, list_price: fin.listPrice, discount_pct: discountPct, deposit_pct: fin.depositPct,
    };
    const changedQuote = review && quoteTerms(after) !== quoteTerms(d);
    need(!changedQuote || !activePayment(d.id, "deposit"), 409, "Aktif ön ödeme varken teklif değiştirilemez.");
    q(`UPDATE field_deals SET
      customer_name=?, contact_name=?, phone=?, email=?, sector=?, target_kind=?, template_id=?, brief=?, brand_colors=?,
      scope_text=?, exclusions_text=?, open_questions=?, delivery_date=?, revision_limit=?,
      stage=?, package_id=?, package_title=?, list_price=?, discount_pct=?, discount_status=?, discount_requested_pct=?,
      net_price=?, vat_amount=?, total_amount=?, deposit_pct=?, deposit_amount=?, balance_amount=?, updated=?
      WHERE id=?`).run(
      customerName, contactName, phone, email, sector, targetKind, templateId, brief, brandColors,
      scopeText, exclusionsText, openQuestions, deliveryDate, revisionLimit,
      stage, packageId, packageTitle, fin.listPrice, discountPct, discountStatus, discountRequestedPct,
      fin.netPrice, fin.vatAmount, fin.totalAmount, fin.depositPct, fin.depositAmount,
      Math.max(0, fin.totalAmount - (d.deposit_paid || 0) - (d.balance_paid || 0)), nowSql(), d.id
    );
    if (changedQuote) {
      q("UPDATE field_quote_review SET revision=revision+1, accepted_key=NULL, approved_key=NULL, approved_by=NULL, approved_at=NULL, costs_json=NULL WHERE deal_id=?").run(d.id);
      addEvent(d.id, d.rep_id, user, "quote_revised", `Teklif v${review.revision + 1} kaydedildi; önceki onay/QR geçersiz oldu.`);
    }
    return { deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id)) };
  }));

  // Canlı Dot Saha Asistanı + Aynı Taslakta Revizyon Üretimi (Bütçe & Model Yönetişimli)
  route("POST", "/api/field/deals/:id/dot", async ({ user, params, body }) => {
    const rep = requireFieldAccess(user);
    const d = ownDeal(user, params.id);
    const actionId = offlineActionId(body);
    if (!actionId) return runFieldDot(user, rep, d, body, null);
    if (offlineReceipt(d, user, "dot", actionId)) return { deal: dealDetail(d), alreadySynced: true };
    const key = JSON.stringify([user.id, d.id, actionId]);
    if (offlineDotInFlight.has(key)) return offlineDotInFlight.get(key);
    // İlk eşzamanlı isteği kaydet, sonra sağlayıcının çalışmasına izin ver.
    const pending = Promise.resolve().then(() => runFieldDot(user, rep, d, body, actionId));
    offlineDotInFlight.set(key, pending);
    try { return await pending; } finally { offlineDotInFlight.delete(key); }
  });

  async function runFieldDot(user, rep, d, body, actionId) {
    const text = clip(body.message, 3000);
    need(text.length >= 2, 400, "Dot için kısa bir istek veya müşteri notu yazın.");
    if (body.source === "voice") {
      need(d.voice_consent === "granted", 403, "Sesli görüşme için müşterinin açık onayı kaydedilmeli; onay yoksa elle not veya yazı kullanın.");
    }
    const customerMode = !!body.customerMode;
    const fallbackMode = ["compact", "ready_template"].includes(body.fallbackMode) ? body.fallbackMode : null;
    const wantDemo = body.generateDemo === true || !!fallbackMode || /\b(demo|tasarla|tasarım|oluştur|göster|ekle|değiştir|renk|sayfa|uygulama|menü|şablon|kahve)\b/i.test(text);
    const templateId = isKnownTemplateId(body.templateId)
      ? body.templateId
      : (isKnownTemplateId(d.template_id) ? d.template_id : findDemoTemplate(`${d.customer_name} ${d.brief} ${text}`, d.sector).id);

    const isPaidTier = d.deposit_paid >= d.deposit_amount && d.deposit_amount > 0;
    const tier = isPaidTier ? "paid_dev" : (d.demo_exception_status === "approved" ? "exception_demo" : "free_demo");
    const policy = DEFAULT_MODEL_POLICY[tier];
    const requestedModel = clip(body.model, 60);
    if (requestedModel && !policy.allowedModels.includes(requestedModel)) {
      need(false, 403, `Seçilen model (${requestedModel}) bu iş aşaması (${policy.tierLabel}) için izinli değil. İzinli modeller: ${policy.allowedModels.join(", ")}`);
    }

    const budgetCap = effectiveDemoBudget(d);
    const spent = Number(d.demo_spent_kurus) || 0;
    const opsCount = Number(d.demo_ops_count) || 0;
    const opsLimit = Number(d.demo_ops_limit) || 5;
    const paidCap = Number(d.paid_ai_budget_kurus) || policy.maxCostKurus;
    const paidSpent = Number(d.paid_ai_spent_kurus) || 0;

    let budgetReached = false;
    let budgetFallback = false;
    let estCostKurus = wantDemo ? (fallbackMode ? 0 : policy.estCostKurus) : 50;

    if (wantDemo && !isPaidTier && !fallbackMode && (spent + estCostKurus > budgetCap || opsCount >= opsLimit)) {
      budgetReached = true;
      budgetFallback = true;
      estCostKurus = 0;
    } else if (wantDemo && isPaidTier && paidSpent + estCostKurus > paidCap) {
      budgetReached = true;
      budgetFallback = true;
      estCostKurus = 0;
    }

    q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text, meta_json) VALUES(?,?,?,?,?,?)")
      .run(d.id, d.rep_id, customerMode ? "customer" : "rep", "shared", text, JSON.stringify({ source: body.source || "text" }));

    let prevAdditions = [];
    try { prevAdditions = JSON.parse(d.demo_additions_json || "[]"); } catch {}
    const nextAdditions = wantDemo ? [...prevAdditions.filter((x) => x !== text), text].slice(-12) : prevAdditions;

    const sectorLabel = SECTORS.find((s) => s.id === d.sector)?.ad || d.sector;
    const kindLabel = TARGET_KINDS[d.target_kind] || d.target_kind;
    let reply = "";
    let demoHtml = null;
    const hasAi = aiReady() && (typeof chatForModel === "function" || typeof chat === "function");
    let modelUsed = requestedModel || (hasAi ? (policy.aiModel || policy.defaultModel) : policy.defaultModel);
    let toolsUsed = ["template_renderer", "visual_library"];
    let rationale = policy.rationale;
    let actualCostKurus = estCostKurus;

    if (budgetFallback || fallbackMode) {
      modelUsed = "dot-local-template";
      toolsUsed = fallbackMode === "compact" ? ["template_renderer", "scope_compact"] : ["template_renderer", "visual_library"];
      actualCostKurus = 0;
      rationale = fallbackMode === "compact"
        ? "Demo bütçesini korumak için kapsam küçültülerek yerel hazır şablonda revizyon üretildi (0 ₺ ek AI maliyeti)."
        : "Ücretsiz demo bütçe sınırına ulaşıldı; müşteri akışını kesmeden yerel hazır demoya dönüldü (isteğe bağlı merkez istisnası iletilebilir).";
    } else if (hasAi && modelUsed !== "dot-local-template") {
      try {
        const invokeAi = (msgs, maxTokens) => (typeof chatForModel === "function"
          ? chatForModel(msgs, { maxTokens, model: modelUsed })
          : chat(msgs, maxTokens));
        if (wantDemo) {
          const existingHtmlSnippet = d.demo_html ? String(d.demo_html).slice(0, 16000) : "";
          const promptParts = [
            `Sen Dot'sun — Gitmapp'in saha müşteri sunum ve canlı web/uygulama tasarım asistanısın.`,
            `İşletme: ${d.customer_name} | Sektör: ${sectorLabel} | Hedef: ${kindLabel} | Marka rengi: ${d.brand_colors || "#0f4c81"}`,
            `Mevcut taslak kimliği: ${d.draft_id || "DRF-" + d.id} | Sürüm: v${(d.demo_version || 0) + 1}`,
            `Kapsam ve özet: ${d.scope_text || d.brief || "-"}`,
            nextAdditions.length ? `Önceki müşteri istekleri: ${nextAdditions.slice(-6).join(" · ")}` : "",
            `Müşterinin YENİ isteği: ${text}`,
            existingHtmlSnippet
              ? `ÖNEMLİ — MEVCUT TASLAĞI KORU VE ÜZERİNE GELİŞTİR: Aşağıdaki mevcut HTML taslağını sıfırdan silme; marka kimliğini, mevcut bölümleri ve çalışan etkileşimleri koruyarak müşterinin yeni isteğini eksiksiz entegre et:\n\`\`\`html\n${existingHtmlSnippet}\n\`\`\``
              : `Müşteri için ilk çalışan, modern, ferah, tıklanabilir ve gerçekçi bir canlı web/uygulama demosu oluştur.`,
            PREMIUM_AI_CRAFT_GUIDE,
            `KURALLAR:`,
            `- SADECE iki bölüm üret: 1) İlk satırda "OZET:" ile başlayan en fazla 2 cümlelik net, sıcak Türkçe açıklama. 2) Ardından \`\`\`html ... \`\`\` bloğu içinde tam ve eksiksiz tek dosyalık HTML5 + CSS + vanilla JS.`,
            `- Harici CDN/kütüphane veya kırık görsel URL'si kullanma; görseller için temiz inline SVG veya CSS gradient kullan.`,
            `- iPad, masaüstü ve telefona tam uyumlu olsun; sekmeler, sepet/rezervasyon/teklif/arama gibi tıklanabilir gerçek JS etkileşimleri çalışsın.`,
            `- Müşteri ekranında kesinlikle şirket içi maliyet, komisyon, yönetici notu veya sistem kuralı geçmesin.`,
          ].filter(Boolean);
          const out = await invokeAi([{ role: "user", content: promptParts.join("\n") }], 8192);
          const raw = String(out?.text || "");
          demoHtml = extractDemoHtml(raw);
          const m = raw.match(/OZET:\s*([^\n`]+)/i);
          if (demoHtml) {
            reply = m ? m[1].trim() : `${d.customer_name} taslağı isteğinize göre canlı güncellendi.`;
            toolsUsed = [...policy.allowedTools, "live_ai_builder", "premium_craft_guide"];
            rationale = `${policy.tierLabel} aşamasında ${modelUsed} ile ${existingHtmlSnippet ? "mevcut taslak korunarak artımlı" : "sıfırdan"} premium canlı web/uygulama demosu üretildi.`;
          }
        } else {
          const history = q("SELECT sender_role, text FROM field_messages WHERE deal_id=? AND visibility='shared' ORDER BY id DESC LIMIT 8").all(d.id).reverse();
          const msgs = [
            {
              role: "system",
              content: `Sen Dot'sun — Gitmapp'in profesyonel saha tasarım ve çözüm asistanısın. ${customerMode ? "Şu an müşteri ekrana bakıyor: şirket içi not, komisyon veya maliyet konuşma; sıcak, ciddi ve güven veren Türkçe kullan." : "Saha temsilcisine müşteri görüşmesinde hızlı, net ve sonuç odaklı destek ver."} İşletme: ${d.customer_name} (${sectorLabel}, ${kindLabel}).`,
            },
            ...history.map((m) => ({ role: m.sender_role === "dot" ? "assistant" : "user", content: m.text })),
          ];
          const out = await invokeAi(msgs, 800);
          reply = clip(out?.text, 1800) || "İsteği not aldım; isterseniz hemen aynı taslakta canlı demoya yansıtayım.";
        }
      } catch {
        modelUsed = "dot-local-template";
        actualCostKurus = 0;
        rationale = "Yapay zekâ geçici erişilemez olduğu için görüşme kesilmeden yerel şablon motoru devraldı.";
      }
    } else if (wantDemo) {
      modelUsed = "dot-local-template";
      toolsUsed = ["template_renderer", "visual_library", "menu_merge"];
      actualCostKurus = isPaidTier ? Math.min(250, paidCap - paidSpent) : Math.min(300, Math.max(0, budgetCap - spent));
      rationale = `Ücretsiz demo aşaması için düşük maliyetli yerel şablon motoru (${templateId}) seçildi; aynı taslakta revizyon üretildi.`;
    }

    let demoVersion = d.demo_version || 0;
    const nextVersion = demoVersion + 1;
    if (wantDemo && !demoHtml) {
      const rendered = renderAnyTemplateOrShowcase(
        { ...d, template_id: templateId },
        templateId,
        { prompt: text, additions: nextAdditions, brandColor: d.brand_colors, compact: fallbackMode === "compact", version: nextVersion }
      );
      demoHtml = rendered.html;
      if (!reply) {
        reply = budgetFallback
          ? `${d.customer_name} taslağı v${nextVersion} hazır şablon yedeğiyle güncellendi (demo limiti korundu). İstersen kapsamı küçültebilir veya merkeze istisna talebi iletebilirsin.`
          : `${d.customer_name} aynı taslakta (v${nextVersion}) güncellendi (“${text.slice(0, 70)}”). Önizlemeden hemen deneyebilirsin.`;
      }
    } else if (!reply) {
      reply = `${d.customer_name} için notunuzu aldım. İsteği hemen canlı önizlemeye yansıtabilirim.`;
    }

    return tx(() => {
      const now = nowSql();
      const draftId = d.draft_id || `DRF-${d.id}`;
      const sessionId = d.session_id || `SES-${d.id}`;
      let revisionId = null;

      if (demoHtml) {
        demoVersion = nextVersion;
        revisionId = "REV-" + rid(6).toUpperCase();
        const nextStage = d.stage === "kesif" ? "demo" : d.stage;
        const newDemoSpent = isPaidTier ? spent : spent + actualCostKurus;
        const newPaidSpent = isPaidTier ? paidSpent + actualCostKurus : paidSpent;
        const newOpsCount = isPaidTier ? opsCount : opsCount + (budgetFallback || fallbackMode ? 0 : 1);
        q(`UPDATE field_deals SET
            demo_html=?, demo_title=?, demo_version=?, template_id=?, demo_state='ready',
            demo_additions_json=?, demo_spent_kurus=?, demo_ops_count=?, paid_ai_spent_kurus=?,
            first_demo_at=COALESCE(first_demo_at, ?),
            stage=?, brief=CASE WHEN brief='' THEN ? ELSE brief END, updated=?
           WHERE id=?`).run(
          demoHtml, `${d.customer_name} · Demo v${demoVersion}`, demoVersion, templateId,
          JSON.stringify(nextAdditions), newDemoSpent, newOpsCount, newPaidSpent,
          now, nextStage, text.slice(0, 500), now, d.id
        );
        q(`INSERT INTO field_demo_revisions(
            id, deal_id, draft_id, session_id, version, template_id, prompt, summary,
            model_used, tools_json, rationale, est_cost_kurus, actual_cost_kurus, tier, actor_id, actor_role, html, created
          ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
          revisionId, d.id, draftId, sessionId, demoVersion, templateId, text, reply,
          modelUsed, JSON.stringify(toolsUsed), rationale, estCostKurus, actualCostKurus,
          tier, user.id, isAdmin(user) ? "admin" : "rep", demoHtml, now
        );
        addEvent(d.id, d.rep_id, user, "demo_generated", `Aynı taslakta demo v${demoVersion} üretildi (${modelUsed}) · ${d.customer_name}`);
        try { q("UPDATE field_reps SET status='demo_sunum', active_deal_id=?, last_seen=?, updated=? WHERE user_id=?").run(d.id, now, now, rep.user_id); } catch {}
      } else {
        touchDeal(d.id);
      }

      q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text, meta_json) VALUES(?,?,?,?,?,?)")
        .run(d.id, d.rep_id, "dot", "shared", reply, JSON.stringify({
          demoUpdated: !!demoHtml, demoVersion, revisionId, draftId, modelUsed, budgetReached, budgetFallback,
          ...(actionId && { offlineActionId: actionId, offlineActorId: String(user.id) }),
        }));

      return {
        reply,
        demoUpdated: !!demoHtml,
        demoVersion,
        revisionId,
        draftId,
        modelUsed,
        rationale,
        budgetReached,
        budgetFallback,
        fallbackOptions: budgetReached ? ["compact", "ready_template", "request_exception"] : [],
        deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id)),
      };

    });
  }

  // Canlı Demoyu Müşteri Telefonuna QR ile Paylaş (0 iç bilgi, salt canlı önizleme)
  route("POST", "/api/field/deals/:id/demo-share", ({ user, params }) => {
    requireFieldAccess(user);
    const d = ownDeal(user, params.id);
    need(d.demo_html && d.demo_version > 0, 409, "Paylaşmadan önce en az bir canlı demo sürümü oluşturun.");
    const demoPublicUrl = `${cfg.api}/api/field/demo/${d.public_token}`;
    const qrSvg = renderQrSvg(demoPublicUrl);
    addEvent(d.id, d.rep_id, user, "demo_shared_qr", `Müşteri telefonu için canlı demo QR oluşturuldu (v${d.demo_version})`);
    return {
      demoPublicUrl,
      qrSvg,
      demoVersion: d.demo_version,
      title: d.demo_title || `${d.customer_name} · Canlı Demo`,
    };
  });

  // Önceki Demo Sürümüne Tek Dokunuşla Geri Dön (0 ₺ · denetim geçmişi korunur)
  route("POST", "/api/field/deals/:id/revisions/:revId/restore", ({ user, params }) => tx(() => {
    requireFieldAccess(user);
    const d = ownDeal(user, params.id);
    const rev = q("SELECT * FROM field_demo_revisions WHERE id=? AND deal_id=?").get(params.revId, d.id);
    need(rev && rev.html, 404, "Geri yüklenecek taslak sürümü bulunamadı.");
    const nextVersion = (d.demo_version || 0) + 1;
    const now = nowSql();
    const newRevId = "REV-" + rid(6).toUpperCase();
    const draftId = d.draft_id || `DRF-${d.id}`;
    const sessionId = d.session_id || `SES-${d.id}`;
    const summary = `v${rev.version} sürümüne geri dönüldü (yeni sürüm v${nextVersion}, 0 ₺).`;
    q("UPDATE field_deals SET demo_html=?, demo_title=?, demo_version=?, template_id=?, demo_state='ready', updated=? WHERE id=?")
      .run(rev.html, `${d.customer_name} · Demo v${nextVersion}`, nextVersion, rev.template_id || d.template_id, now, d.id);
    q(`INSERT INTO field_demo_revisions(
        id, deal_id, draft_id, session_id, version, template_id, prompt, summary,
        model_used, tools_json, rationale, est_cost_kurus, actual_cost_kurus, tier, actor_id, actor_role, html, created
      ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      newRevId, d.id, draftId, sessionId, nextVersion, rev.template_id || d.template_id,
      `Sürüm v${rev.version} geri yüklendi`, summary,
      "revision-restore", JSON.stringify(["revision_restore"]),
      `Müşteri tercihiyle v${rev.version} sürümü geri yüklendi (0 ₺ ek maliyet).`,
      0, 0, "free_demo", user.id, isAdmin(user) ? "admin" : "rep", rev.html, now
    );
    q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text) VALUES(?,?,?,?,?)")
      .run(d.id, d.rep_id, "dot", "shared", summary);
    addEvent(d.id, d.rep_id, user, "demo_restored", `${d.customer_name}: v${rev.version} geri yüklendi → v${nextVersion}`);
    return { deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id)), demoVersion: nextVersion, revisionId: newRevId };
  }));

  // Gemini 4 Live canlı ses (uygulama geneliyle aynı motor); müşteri ses onayı ve temsilci yetkisi her bağlantıda denetlenir.
  // Canlı ses talimatı ve aracı: birincil Gemini 4 Live ve OpenAI yedeği aynı kimlik ve kuralları kullanır.
  const fieldVoiceSession = (d, engine) => {
      const sectorLabel = SECTORS.find((s) => s.id === d.sector)?.ad || d.sector;
      const kindLabel = TARGET_KINDS[d.target_kind] || d.target_kind;
      const systemInstruction = [
        `Sen Oti'sin — Gitmapp'in saha satış görüşmelerindeki canlı sesli tasarım asistanısın. Gitmapp'in ses motoruyla (${engine}) çalışırsın.`,
        `Kimliğin: Adın Oti. Kendini asla ChatGPT, OpenAI, GPT veya başka bir asistan olarak tanıtma. Kim olduğun sorulursa "Ben Oti, Gitmapp'in tasarım asistanıyım" de.`,
        `Şu an saha temsilcisi ile birlikte müşteri (${d.customer_name} · ${sectorLabel} · ${kindLabel}) yanındasın.`,
        `Mevcut taslak: ${d.draft_id || d.id} (sürüm v${d.demo_version || 0}). Kapsam: ${d.scope_text || d.brief || "Belirleniyor"}.`,
        `Kurallar:`,
        `- Sıcak, kısa, anlaşılır Türkçe konuş (en fazla 2-3 cümle).`,
        `- Müşteri veya temsilci web sayfasında / uygulamada herhangi bir ekleme, düzenleme, renk, menü, form veya yeni özellik istediğinde HEMEN "saha_taslak_guncelle" aracını çağır ve "Hemen canlı önizlemeye uyguluyorum" de.`,
        `- Asla şirket içi maliyet, komisyon, marj veya yönetici notundan bahsetme.`,
        `- Aynı görüşmede özel CRM/ERP veya mağaza yayını teslim sözü verme; 30-60 dakikada çalışan demo ve net teklif odağında kal.`,
      ].join("\n");
      const tools = [{
        type: "function", name: "saha_taslak_guncelle",
        description: "Müşterinin konuşma sırasında istediği web sitesi veya uygulama değişikliğini aynı saha taslağına anında uygular ve önizlemeyi günceller.",
        parameters: {
          type: "object",
          properties: {
            instruction: { type: "string", description: "Canlı web sayfası veya uygulamada yapılacak net Türkçe değişiklik / üretim isteği" },
          },
          required: ["instruction"],
        },
      }];
      return { systemInstruction, tools };
  };
  const liveVoice = async ({ user, params, body, res }) => {
    requireFieldAccess(user);
    const d = ownDeal(user, params.id);
    need(d.voice_consent === "granted", 403, "Canlı sesli görüşme için önce müşterinin açık ses onayını kaydedin.");
    const provider = body?.provider || "gitmapp";
    need(["gitmapp", "gemini"].includes(provider), 400, "Sesli görüşme yalnız Gemini 4 Live ile açılır.");
    need(typeof createLiveToken === "function" && liveReady(user, provider), 503, "Gemini 4 Live sesli görüşmesi hazır değil. Yazarak devam edebilirsin.");
    const { systemInstruction, tools } = fieldVoiceSession(d, "Gemini 4 Live");
    let result;
    try {
      result = await voiceQuota.run({ userId: user.id, body, provider: "gemini-live", route: "/api/field/deals/" + d.id + "/live-token", res }, signal =>
        createLiveToken({ user, provider, instructions: systemInstruction, tools, voice: body?.voice, resumptionHandle: typeof body?.resumptionHandle === "string" ? body.resumptionHandle : "", signal }));
    } catch (error) {
      if (error?.scope === "provider" && Number.isInteger(error.status)) throw voiceQuota.makeError(error.status, error.message, { userId: user.id, res, code: error.code, scope: "provider", retryable: error.retryable, retryAfter: error.retryAfter });
      throw error;
    }
    res?.setHeader?.("Cache-Control", "no-store");
    addEvent(d.id, d.rep_id, user, "voice_live_started", "Gemini 4 Live canlı sesli görüşmesi başlatıldı.");
    return result;
  };
  route("POST", "/api/field/deals/:id/live-token", liveVoice);
  // OpenAI Realtime yalnız yedek: Gemini 4 Live bağlanamadığında istemci otomatik buraya geçer.
  route("POST", "/api/field/deals/:id/voice", async ({ user, params, body, res }) => {
    requireFieldAccess(user);
    const d = ownDeal(user, params.id);
    need(d.voice_consent === "granted", 403, "Canlı sesli görüşme için önce müşterinin açık ses onayını kaydedin.");
    const provider = body?.provider || "gitmapp";
    need(["gitmapp", "openai"].includes(provider), 400, "Yedek sesli görüşme yalnız OpenAI hesabıyla açılır.");
    need(typeof createRealtimeCall === "function" && realtimeReady(user, provider), 503, "Yedek ses bağlantısı da hazır değil. Yazarak devam edebilirsin.");
    const { systemInstruction, tools } = fieldVoiceSession(d, "yedek motor");
    let result;
    try {
      result = await voiceQuota.run({ userId: user.id, body, provider: "openai-realtime", route: "/api/field/deals/" + d.id + "/voice", res }, signal =>
        createRealtimeCall({ user, provider, sdp: body?.sdp, instructions: systemInstruction, tools, voice: "marin", signal }));
    } catch (error) {
      if (error?.scope === "provider" && Number.isInteger(error.status)) throw voiceQuota.makeError(error.status, error.message, { userId: user.id, res, code: error.code, scope: "provider", retryable: error.retryable, retryAfter: error.retryAfter });
      throw error;
    }
    res?.setHeader?.("Cache-Control", "no-store");
    addEvent(d.id, d.rep_id, user, "voice_live_started", "Gemini 4 Live bağlanamadı; canlı görüşme OpenAI yedeğiyle başlatıldı.");
    return result;
  });

  // Pahalı demo istisnası talebi (müşteri akışını durdurmadan merkeze iletilir)
  route("POST", "/api/field/deals/:id/demo-exception", ({ user, params, body }) => tx(() => {
    requireFieldAccess(user);
    const d = ownDeal(user, params.id);
    const reason = clip(body.reason, 400);
    need(reason.length >= 4, 400, "İstisna talebi için kısa bir gerekçe yazın.");
    const requestedExtra = clampInt(body.requestedExtraKurus ?? 2000, 500, 5000, 2000);
    q("UPDATE field_deals SET demo_exception_status='pending', demo_exception_reason=?, demo_exception_extra_kurus=?, updated=? WHERE id=?")
      .run(reason, requestedExtra, nowSql(), d.id);
    q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text) VALUES(?,?,?,?,?)")
      .run(d.id, d.rep_id, "rep", "internal", `Pahalı demo bütçe istisnası (+${tl(requestedExtra)}) merkeze iletildi: ${reason}`);
    addEvent(d.id, d.rep_id, user, "demo_exception_requested", `Pahalı demo istisnası istendi (+${tl(requestedExtra)})`);
    return { deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id)) };
  }));

  // Manuel anlık demo / hazır şablon veya premium vitrin uygulama (aynı taslak üzerinde yeni sürüm)
  route("POST", "/api/field/deals/:id/demo", ({ user, params, body }) => tx(() => {
    requireFieldAccess(user);
    const d = ownDeal(user, params.id);
    const templateId = isKnownTemplateId(body.templateId) ? body.templateId : (isKnownTemplateId(d.template_id) ? d.template_id : "kafe-qr-menu");
    const isPremium = isPremiumShowcaseId(templateId);
    const note = clip(body.note, 400);
    const demoVersion = (d.demo_version || 0) + 1;
    let prevAdditions = [];
    try { prevAdditions = JSON.parse(d.demo_additions_json || "[]"); } catch {}
    const nextAdditions = note ? [...prevAdditions, note].slice(-12) : prevAdditions;
    const rendered = typeof body.html === "string" && body.html.trim().length > 40
      ? { html: body.html.slice(0, 350000), meta: resolveTemplateOrShowcase(templateId, d.sector), isPremium }
      : renderAnyTemplateOrShowcase({ ...d, template_id: templateId }, templateId, {
        prompt: note, additions: nextAdditions, brandColor: d.brand_colors, compact: !!body.compact, version: demoVersion,
      });
    const html = rendered.html;
    const nextStage = d.stage === "kesif" ? "demo" : d.stage;
    const now = nowSql();
    const draftId = d.draft_id || `DRF-${d.id}`;
    const sessionId = d.session_id || `SES-${d.id}`;
    const revId = "REV-" + rid(6).toUpperCase();
    const tplLabel = rendered.meta?.title || templateId;
    q(`UPDATE field_deals SET demo_html=?, demo_title=?, demo_version=?, template_id=?, demo_state='ready',
        demo_additions_json=?, first_demo_at=COALESCE(first_demo_at, ?), stage=?, updated=? WHERE id=?`)
      .run(html, clip(body.title, 120) || `${d.customer_name} · Demo v${demoVersion}`, demoVersion, templateId,
        JSON.stringify(nextAdditions), now, nextStage, now, d.id);
    q(`INSERT INTO field_demo_revisions(
        id, deal_id, draft_id, session_id, version, template_id, prompt, summary,
        model_used, tools_json, rationale, est_cost_kurus, actual_cost_kurus, tier, actor_id, actor_role, html, created
      ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      revId, d.id, draftId, sessionId, demoVersion, templateId, note || (isPremium ? `Premium vitrin: ${tplLabel}` : "Hazır şablon açıldı"),
      `${isPremium ? "Premium vitrin" : "Hazır şablon"} (${tplLabel}) ile demo v${demoVersion} kaydedildi.`,
      isPremium ? "premium-showcase-engine" : "dot-local-template",
      JSON.stringify(isPremium ? ["premium_showcase", "visual_library"] : ["template_renderer", "visual_library"]),
      isPremium ? "Çevrimdışı uyumlu ajans seviyesi premium vitrin uygulandı (0 ₺ ek AI maliyeti)." : "Çevrimdışı uyumlu hazır şablon seçildi (0 ₺ ek AI maliyeti).",
      0, 0, "free_demo", user.id, isAdmin(user) ? "admin" : "rep", html, now
    );
    q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text, meta_json) VALUES(?,?,?,?,?,?)")
      .run(d.id, d.rep_id, "dot", "shared", `${d.customer_name} için “${tplLabel}” v${demoVersion} olarak canlı önizlemeye yüklendi. İstersen konuşarak veya yazarak özelleştirebilirsin.`, JSON.stringify({ demoUpdated: true, demoVersion, revisionId: revId, templateId, isPremium }));
    addEvent(d.id, d.rep_id, user, "demo_saved", `Demo v${demoVersion} (${templateId}) kaydedildi · ${d.customer_name}`);
    try { q("UPDATE field_reps SET status='demo_sunum', active_deal_id=?, last_seen=?, updated=? WHERE user_id=?").run(d.id, now, now, d.rep_id); } catch {}
    return { deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id)) };
  }));

  // Gitmapp Keşfet (apps tablosu) güvenli sütun denetimi
  let _appsColsCache = undefined;
  function getAppsColumns() {
    if (_appsColsCache !== undefined) return _appsColsCache;
    try {
      const exists = q("SELECT name FROM sqlite_master WHERE type='table' AND name='apps'").get();
      if (!exists) { _appsColsCache = null; return null; }
      const cols = new Set(q("PRAGMA table_info(apps)").all().map((c) => c.name));
      _appsColsCache = cols;
      return cols;
    } catch {
      _appsColsCache = null;
      return null;
    }
  }

  // Keşfet’teki herkese açık uygulamaları (+ temsilcinin kendi uygulamalarını) listele
  route("GET", "/api/field/discover", ({ user, url }) => {
    requireFieldAccess(user);
    const cols = getAppsColumns();
    if (!cols) return { apps: [], categories: [] };
    const term = clip(url.searchParams.get("q"), 80).toLocaleLowerCase("tr-TR");
    const cat = clip(url.searchParams.get("category"), 40).toLocaleLowerCase("tr-TR");
    const hasListed = cols.has("listed");
    const selectFields = [
      "id", "owner_id", "title",
      cols.has("slug") ? "slug" : "'' AS slug",
      cols.has("description") ? "description" : "'' AS description",
      cols.has("category") ? "category" : "'genel' AS category",
      cols.has("emoji") ? "emoji" : "'✨' AS emoji",
      cols.has("color") ? "color" : "'#0f4c81' AS color",
      cols.has("status") ? "status" : "'published' AS status",
      hasListed ? "listed" : "1 AS listed",
      cols.has("downloads") ? "downloads" : "0 AS downloads",
      cols.has("opens") ? "opens" : "0 AS opens",
      cols.has("updated") ? "updated" : "'' AS updated",
    ].join(", ");
    const whereSql = hasListed
      ? "WHERE ((status='published' AND listed=1) OR owner_id=?) AND length(COALESCE(html,'')) > 40"
      : "WHERE (status='published' OR owner_id=?) AND length(COALESCE(html,'')) > 40";
    const orderSql = cols.has("downloads") ? "ORDER BY (owner_id=?) DESC, downloads DESC, updated DESC" : "ORDER BY (owner_id=?) DESC, updated DESC";
    const rows = q(`SELECT ${selectFields} FROM apps ${whereSql} ${orderSql} LIMIT 80`).all(user.id, user.id);
    const filtered = rows.filter((r) => {
      if (cat && String(r.category || "").toLocaleLowerCase("tr-TR") !== cat) return false;
      if (term) {
        const hay = `${r.title || ""} ${r.description || ""} ${r.category || ""} ${r.slug || ""}`.toLocaleLowerCase("tr-TR");
        if (!hay.includes(term)) return false;
      }
      return true;
    }).map((r) => ({
      id: r.id,
      title: r.title || "Uygulama",
      slug: r.slug || "",
      description: clip(r.description, 220),
      category: r.category || "genel",
      emoji: r.emoji || "✨",
      color: /^#[0-9a-f]{3,8}$/i.test(String(r.color || "")) ? r.color : "#0f4c81",
      downloads: Number(r.downloads) || 0,
      opens: Number(r.opens) || 0,
      isOwn: r.owner_id === user.id,
      isPublic: r.status === "published" && Number(r.listed ?? 1) === 1,
      updated: r.updated || "",
    }));
    const categories = Array.from(new Set(rows.map((r) => r.category || "genel").filter(Boolean))).sort();
    return { apps: filtered, categories };
  });

  // Keşfet’ten bir uygulamayı müşterinin AYNI taslağına 0 ₺ ile içeri al (yetki ve görünürlük denetimli)
  route("POST", "/api/field/deals/:id/import-discover", ({ user, params, body }) => tx(() => {
    requireFieldAccess(user);
    const d = ownDeal(user, params.id);
    const cols = getAppsColumns();
    need(cols, 404, "Keşfet uygulama kataloğu bu ortamda hazır değil.");
    const appId = clip(body.appId || body.id, 80);
    need(appId.length >= 2, 400, "İçeri alınacak Keşfet uygulaması seçilmedi.");
    const hasListed = cols.has("listed");
    const app = q(`SELECT id, owner_id, title, category, html, status${hasListed ? ", listed" : ""} FROM apps WHERE id=?`).get(appId);
    need(app, 404, "Seçilen Keşfet uygulaması bulunamadı.");
    const isPublicListed = app.status === "published" && (!hasListed || Number(app.listed) === 1);
    const isOwner = app.owner_id === user.id;
    need(isPublicListed || isOwner, 403, "Bu uygulama Keşfet’te herkese açık değil; yalnızca herkese açık veya kendi uygulamalarınızı taslağa alabilirsiniz.");
    need(typeof app.html === "string" && app.html.trim().length > 40, 409, "Seçilen uygulamanın kullanılabilir HTML içeriği boş.");

    const now = nowSql();
    const nextVersion = (d.demo_version || 0) + 1;
    const draftId = d.draft_id || `DRF-${d.id}`;
    const sessionId = d.session_id || `SES-${d.id}`;
    const revId = "REV-" + rid(6).toUpperCase();
    const nextStage = d.stage === "kesif" ? "demo" : d.stage;
    const html = app.html.slice(0, 350000);
    const summary = `Keşfet’teki “${app.title}” uygulaması taslak başlangıcı olarak v${nextVersion} sürümüne içeri alındı (0 ₺). Artık müşteri adına özelleştirebilirsin.`;

    q(`UPDATE field_deals SET demo_html=?, demo_title=?, demo_version=?, template_id=?, demo_state='ready',
        first_demo_at=COALESCE(first_demo_at, ?), stage=?, updated=? WHERE id=?`)
      .run(html, `${d.customer_name} · ${clip(app.title, 60)} (v${nextVersion})`, nextVersion, `discover:${app.id}`, now, nextStage, now, d.id);
    q(`INSERT INTO field_demo_revisions(
        id, deal_id, draft_id, session_id, version, template_id, prompt, summary,
        model_used, tools_json, rationale, est_cost_kurus, actual_cost_kurus, tier, actor_id, actor_role, html, created
      ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      revId, d.id, draftId, sessionId, nextVersion, `discover:${app.id}`,
      `Keşfet’ten içeri alındı: ${app.title}`, summary,
      "discover-import", JSON.stringify(["discover_import"]),
      `Gitmapp Keşfet uygulaması (${app.id}) müşterinin aynı taslağına 0 ₺ maliyetle başlangıç olarak aktarıldı.`,
      0, 0, "free_demo", user.id, isAdmin(user) ? "admin" : "rep", html, now
    );
    q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text, meta_json) VALUES(?,?,?,?,?,?)")
      .run(d.id, d.rep_id, "dot", "shared", summary, JSON.stringify({ demoUpdated: true, demoVersion: nextVersion, revisionId: revId, importedAppId: app.id }));
    addEvent(d.id, d.rep_id, user, "demo_imported_discover", `Keşfet’ten içeri alındı: ${app.title} → v${nextVersion} (${d.customer_name})`);
    try { q("UPDATE field_reps SET status='demo_sunum', active_deal_id=?, last_seen=?, updated=? WHERE user_id=?").run(d.id, now, now, d.rep_id); } catch {}

    return {
      deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id)),
      importedApp: { id: app.id, title: app.title, category: app.category || "genel" },
      demoVersion: nextVersion,
      revisionId: revId,
    };
  }));

  // Referans Görselden (Ekran Görüntüsü / Katalog / Vitrin Fotoğrafı) Canlı Uygulama Üret
  route("POST", "/api/field/deals/:id/from-image", async ({ user, params, body }) => {
    const rep = requireFieldAccess(user);
    const d = ownDeal(user, params.id);
    const rawImg = typeof body.imageDataUrl === "string" ? body.imageDataUrl.trim() : "";
    const headerMatch = rawImg.match(/^data:image\/(png|jpeg|jpg|webp);base64,/i);
    need(headerMatch, 400, "Yalnızca PNG, JPG veya WebP görsel dosyaları desteklenir.");
    need(rawImg.length >= 60 && rawImg.length <= 5_500_000, 400, "Görsel boyutu çok küçük veya 4 MB sınırını aşıyor.");
    const b64Payload = rawImg.slice(headerMatch[0].length);
    need(b64Payload.length >= 24 && /^[A-Za-z0-9+/=\s]+$/.test(b64Payload.slice(0, 2048)), 400, "Görsel verisi geçersiz.");

    const instruction = clip(body.instruction, 1200);
    const fileName = clip(body.fileName, 120) || "Referans Görsel";

    const isPaidTier = d.deposit_paid >= d.deposit_amount && d.deposit_amount > 0;
    const tier = isPaidTier ? "paid_dev" : (d.demo_exception_status === "approved" ? "exception_demo" : "free_demo");
    const policy = DEFAULT_MODEL_POLICY[tier];
    const budgetCap = effectiveDemoBudget(d);
    const spent = Number(d.demo_spent_kurus) || 0;
    const opsCount = Number(d.demo_ops_count) || 0;
    const opsLimit = Number(d.demo_ops_limit) || 5;
    const paidCap = Number(d.paid_ai_budget_kurus) || policy.maxCostKurus;
    const paidSpent = Number(d.paid_ai_spent_kurus) || 0;

    let budgetReached = false;
    let budgetFallback = false;
    let estCostKurus = policy.estCostKurus;
    if (!isPaidTier && (spent + estCostKurus > budgetCap || opsCount >= opsLimit)) {
      budgetReached = true; budgetFallback = true; estCostKurus = 0;
    } else if (isPaidTier && paidSpent + estCostKurus > paidCap) {
      budgetReached = true; budgetFallback = true; estCostKurus = 0;
    }

    const nextVersion = (d.demo_version || 0) + 1;
    const sectorLabel = SECTORS.find((s) => s.id === d.sector)?.ad || d.sector;
    const hasAi = aiReady() && (typeof chatForModel === "function" || typeof chat === "function");
    let modelUsed = hasAi && !budgetFallback ? (policy.aiModel || policy.defaultModel) : "vision-local-adapter";
    let actualCostKurus = budgetFallback ? 0 : estCostKurus;
    let toolsUsed = ["vision_image_analyzer", "premium_craft_guide"];
    let rationale = budgetFallback
      ? "Ücretsiz demo bütçe sınırında görsel uyarlama yerel şablonla tamamlandı (0 ₺ ek maliyet)."
      : "Müşterinin paylaştığı referans görseldeki renk, düzen ve hiyerarşi analiz edilerek canlı uygulama üretildi.";
    let demoHtml = null;
    let reply = "";

    if (hasAi && !budgetFallback && modelUsed !== "dot-local-template") {
      try {
        const invokeAi = (msgs, maxTokens) => (typeof chatForModel === "function"
          ? chatForModel(msgs, { maxTokens, model: modelUsed })
          : chat(msgs, maxTokens));
        const visionPrompt = [
          `Sen Dot'sun — Gitmapp'in saha görsel-to-uygulama tasarım asistanısın.`,
          `Müşteri (${d.customer_name} · ${sectorLabel}) ekteki örnek görseli ("${fileName}") paylaştı.`,
          `Görselin renk paletini, düzen hiyerarşisini, kart yapılarını, tipografik havasını ve işlevlerini dikkatle incele ve ${d.customer_name} markasına uyarlanmış TAM ÇALIŞAN etkileşimli bir web sitesi / uygulama üret.`,
          instruction ? `Müşterinin özel uyarlama notu: ${instruction}` : "",
          PREMIUM_AI_CRAFT_GUIDE,
          `KURALLAR:`,
          `- İlk satırda "OZET:" ile başlayan 2 cümlelik sıcak Türkçe açıklama yaz (görselden hangi renk/düzen öğelerini aldığını kısaca söyle).`,
          `- Ardından \`\`\`html ... \`\`\` bloğu içinde tam, harici CDN'siz, tek dosyalık HTML5 + CSS + çalışan vanilla JS üret.`,
          `- Müşteri ekranında kesinlikle iç maliyet, komisyon veya sistem kuralı geçmesin.`,
        ].filter(Boolean).join("\n");
        const out = await invokeAi([{
          role: "user",
          content: [
            { type: "text", text: visionPrompt },
            { type: "image_url", image_url: { url: rawImg } },
          ],
        }], 8192);
        const raw = String(out?.text || "");
        demoHtml = extractDemoHtml(raw);
        const m = raw.match(/OZET:\s*([^\n`]+)/i);
        if (demoHtml) {
          reply = m ? m[1].trim() : `“${fileName}” görselindeki tasarım dili analiz edilerek ${d.customer_name} için canlı v${nextVersion} uygulaması üretildi.`;
          toolsUsed = ["vision_image_analyzer", "live_ai_builder", "premium_craft_guide"];
        }
      } catch {
        modelUsed = "vision-local-adapter";
        actualCostKurus = 0;
        rationale = "Görsel analiz modeli geçici yanıt veremediği için yerel görsel uyarlama şablonuyla kesintisiz v" + nextVersion + " üretildi.";
      }
    } else if (!budgetFallback) {
      modelUsed = "vision-local-adapter";
      actualCostKurus = 0;
      rationale = "Yerel geliştirme/çevrimdışı modda referans görsel uyarlama taslağı üretildi (0 ₺).";
    }

    if (!demoHtml) {
      demoHtml = renderImageReferenceDemo(d, { instruction, fileName, brandColor: d.brand_colors }, nextVersion);
      if (!reply) {
        reply = `“${fileName}” referans görseli baz alınarak ${d.customer_name} için v${nextVersion} taslağı hazırlandı.${instruction ? ` İsteğiniz (“${instruction.slice(0, 80)}”) uygulandı.` : ""}`;
      }
    }

    return tx(() => {
      const now = nowSql();
      const draftId = d.draft_id || `DRF-${d.id}`;
      const sessionId = d.session_id || `SES-${d.id}`;
      const revId = "REV-" + rid(6).toUpperCase();
      const nextStage = d.stage === "kesif" ? "demo" : d.stage;
      const newDemoSpent = isPaidTier ? spent : spent + actualCostKurus;
      const newPaidSpent = isPaidTier ? paidSpent + actualCostKurus : paidSpent;
      const newOpsCount = isPaidTier ? opsCount : opsCount + (actualCostKurus > 0 ? 1 : 0);

      q(`UPDATE field_deals SET demo_html=?, demo_title=?, demo_version=?, demo_state='ready',
          demo_spent_kurus=?, demo_ops_count=?, paid_ai_spent_kurus=?,
          first_demo_at=COALESCE(first_demo_at, ?), stage=?, updated=? WHERE id=?`)
        .run(demoHtml, `${d.customer_name} · Görsel Tasarım v${nextVersion}`, nextVersion,
          newDemoSpent, newOpsCount, newPaidSpent, now, nextStage, now, d.id);
      q(`INSERT INTO field_demo_revisions(
          id, deal_id, draft_id, session_id, version, template_id, prompt, summary,
          model_used, tools_json, rationale, est_cost_kurus, actual_cost_kurus, tier, actor_id, actor_role, html, created
        ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
        revId, d.id, draftId, sessionId, nextVersion, "image-reference",
        `Görsel referans (${fileName})${instruction ? ": " + instruction : ""}`, reply,
        modelUsed, JSON.stringify(toolsUsed), rationale, estCostKurus, actualCostKurus,
        tier, user.id, isAdmin(user) ? "admin" : "rep", demoHtml, now
      );
      q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text, meta_json) VALUES(?,?,?,?,?,?)")
        .run(d.id, d.rep_id, "rep", "shared", `Referans görsel yüklendi (${fileName})${instruction ? " · " + instruction : ""}`, JSON.stringify({ source: "image_reference", fileName }));
      q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text, meta_json) VALUES(?,?,?,?,?,?)")
        .run(d.id, d.rep_id, "dot", "shared", reply, JSON.stringify({ demoUpdated: true, demoVersion: nextVersion, revisionId: revId, modelUsed, budgetReached, budgetFallback }));
      addEvent(d.id, d.rep_id, user, "demo_from_image", `Referans görselden demo v${nextVersion} üretildi (${modelUsed}) · ${d.customer_name}`);
      try { q("UPDATE field_reps SET status='demo_sunum', active_deal_id=?, last_seen=?, updated=? WHERE user_id=?").run(d.id, now, now, rep.user_id); } catch {}

      return {
        reply,
        demoVersion: nextVersion,
        revisionId: revId,
        modelUsed,
        rationale,
        budgetReached,
        budgetFallback,
        deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id)),
      };
    });
  });

  // Web Sitesi Adresinden (URL) Stil, Renk, Font ve Özellik Analizi ile Birebir Uyarlama (SSRF Korumalı)
  route("POST", "/api/field/deals/:id/from-url", async ({ user, params, body }) => {
    const rep = requireFieldAccess(user);
    const d = ownDeal(user, params.id);
    const rawUrl = clip(body.url, 400);
    need(rawUrl.length >= 3, 400, "Analiz edilecek web sitesi adresini yazın (ör. ornekfirma.com).");

    const normalizedRawUrl = /^[a-z][a-z0-9+.-]*:/i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const safeParsedUrl = publicUrl(normalizedRawUrl);
    need(safeParsedUrl, 400, "Geçersiz veya yerel ağ adresi güvenlik gereği engellendi. Yalnızca herkese açık http/https adresleri analiz edilebilir.");

    let refData;
    try {
      refData = await fetchReferenceFn(safeParsedUrl.toString());
    } catch (err) {
      const msg = String(err?.message || "");
      const isBadUrl = /geçersiz|yerel|özel|adres|protokol|engellendi|private|loopback/i.test(msg);
      throw new HttpErr(isBadUrl ? 400 : 502, msg || "Web sitesi analiz edilemedi; adresi kontrol edip tekrar deneyin.");
    }
    need(refData && typeof refData === "object", 502, "Web sitesi içeriği okunamadı.");

    const instruction = clip(body.instruction, 1200);
    const isPaidTier = d.deposit_paid >= d.deposit_amount && d.deposit_amount > 0;
    const tier = isPaidTier ? "paid_dev" : (d.demo_exception_status === "approved" ? "exception_demo" : "free_demo");
    const policy = DEFAULT_MODEL_POLICY[tier];
    const budgetCap = effectiveDemoBudget(d);
    const spent = Number(d.demo_spent_kurus) || 0;
    const opsCount = Number(d.demo_ops_count) || 0;
    const opsLimit = Number(d.demo_ops_limit) || 5;
    const paidCap = Number(d.paid_ai_budget_kurus) || policy.maxCostKurus;
    const paidSpent = Number(d.paid_ai_spent_kurus) || 0;

    let budgetReached = false;
    let budgetFallback = false;
    let estCostKurus = policy.estCostKurus;
    if (!isPaidTier && (spent + estCostKurus > budgetCap || opsCount >= opsLimit)) {
      budgetReached = true; budgetFallback = true; estCostKurus = 0;
    } else if (isPaidTier && paidSpent + estCostKurus > paidCap) {
      budgetReached = true; budgetFallback = true; estCostKurus = 0;
    }

    const nextVersion = (d.demo_version || 0) + 1;
    const sectorLabel = SECTORS.find((s) => s.id === d.sector)?.ad || d.sector;
    const hasAi = aiReady() && (typeof chatForModel === "function" || typeof chat === "function");
    let modelUsed = hasAi && !budgetFallback ? (policy.aiModel || policy.defaultModel) : "url-style-cloner";
    let actualCostKurus = budgetFallback ? 0 : estCostKurus;
    let toolsUsed = ["web_reference_analyzer", "url_style_cloner", "premium_craft_guide"];
    let rationale = budgetFallback
      ? "Ücretsiz demo bütçe sınırında web sitesinden çıkarılan gerçek renk ve bölümler yerel stil klonlayıcıyla uygulandı (0 ₺)."
      : `${refData.url} adresinden çıkarılan gerçek renk paleti, yazı tipleri ve bölüm yapısı ${d.customer_name} markasına uyarlandı.`;
    let demoHtml = null;
    let reply = "";

    const rawSections = Array.isArray(refData.sections) ? refData.sections.slice(0, 12) : [];
    const rawLinks = Array.isArray(refData.links) ? refData.links.slice(0, 10) : [];
    const safeRefSummary = {
      url: String(refData.url || safeParsedUrl.toString()),
      title: clip(refData.title, 140),
      description: clip(refData.description, 280),
      palette: Array.isArray(refData.palette) ? refData.palette.slice(0, 8) : [],
      fonts: Array.isArray(refData.fonts) ? refData.fonts.slice(0, 6) : [],
      sections: rawSections.map((s) => clip(typeof s === "string" ? s : (s?.heading || ""), 120)).filter(Boolean),
      links: rawLinks.map((l) => clip(typeof l === "string" ? l : (l?.label || ""), 80)).filter(Boolean),
    };

    if (hasAi && !budgetFallback && modelUsed !== "dot-local-template") {
      try {
        const invokeAi = (msgs, maxTokens) => (typeof chatForModel === "function"
          ? chatForModel(msgs, { maxTokens, model: modelUsed })
          : chat(msgs, maxTokens));
        const clonePrompt = [
          `Sen Dot'sun — Gitmapp'in saha web sitesi stil klonlama ve canlı tasarım asistanısın.`,
          `Müşteri: ${d.customer_name} (${sectorLabel}).`,
          `Müşteri şu referans web sitesinin tasarım stilini, renk paletini, tipografi atmosferini ve özelliklerini kendi markası için birebir istiyor:`,
          `- Referans Adres: ${safeRefSummary.url}`,
          `- Site Başlığı: ${safeRefSummary.title || "-"}`,
          `- Açıklama: ${safeRefSummary.description || "-"}`,
          `- Çıkarılan Gerçek Renk Paleti (HEX): ${safeRefSummary.palette.join(", ") || d.brand_colors || "#0f4c81"}`,
          `- Yazı Tipleri: ${safeRefSummary.fonts.join(", ") || "Modern sans-serif"}`,
          `- Sayfa Bölümleri & Başlıklar: ${safeRefSummary.sections.join(" | ") || "Ana vitrin, Hizmetler, İletişim"}`,
          `- Menü / Eylem Öğeleri: ${safeRefSummary.links.join(", ") || "Hizmetler, Katalog, Teklif Al"}`,
          instruction ? `- Müşterinin Ek Uyarlama İsteği: ${instruction}` : "",
          PREMIUM_AI_CRAFT_GUIDE,
          `KURALLAR:`,
          `- Çıkarılan HEX renklerini, görsel oranları, sayfa yapısını ve fonksiyonel bileşenleri sadakatle uygula; ancak marka adını, içerikleri ve iletişim alanlarını ${d.customer_name} için Türkçe ve gerçekçi olarak yeniden oluştur (telifli logo/metin kopyalama).`,
          `- İlk satırda "OZET:" ile başlayan 2 cümlelik Türkçe açıklama yaz; ardından \`\`\`html ... \`\`\` bloğu içinde tam çalışan tek dosyalık HTML5 + CSS + vanilla JS üret.`,
          `- Harici CDN veya kırık görsel URL'si kullanma; etkileşimli filtre/sepet/form çalışsın.`,
        ].filter(Boolean).join("\n");
        const out = await invokeAi([{ role: "user", content: clonePrompt }], 8192);
        const raw = String(out?.text || "");
        demoHtml = extractDemoHtml(raw);
        const m = raw.match(/OZET:\s*([^\n`]+)/i);
        if (demoHtml) {
          reply = m ? m[1].trim() : `${safeRefSummary.url} sitesinin renkleri ve yapısı analiz edilerek ${d.customer_name} için v${nextVersion} tasarımı oluşturuldu.`;
          toolsUsed = ["web_reference_analyzer", "live_ai_builder", "premium_craft_guide"];
        }
      } catch {
        modelUsed = "url-style-cloner";
        actualCostKurus = 0;
        rationale = "Yapay zekâ geçici yanıt veremediği için çıkarılan gerçek renk ve bölümlerle yerel stil uyarlayıcı devraldı.";
      }
    } else if (!budgetFallback) {
      modelUsed = "url-style-cloner";
      actualCostKurus = 0;
      rationale = "Çıkarılan gerçek site renkleri, yazı tipleri ve bölüm yapısıyla yerel stil klonu oluşturuldu (0 ₺).";
    }

    if (!demoHtml) {
      demoHtml = renderUrlClonedDemo(d, { ...safeRefSummary, sections: rawSections, links: rawLinks }, instruction, nextVersion);
      if (!reply) {
        reply = `${safeRefSummary.url} analiz edildi (${safeRefSummary.palette.length} renk, ${safeRefSummary.sections.length} bölüm). ${d.customer_name} için birebir uyarlanmış v${nextVersion} canlı önizlemede hazır.`;
      }
    }

    return tx(() => {
      const now = nowSql();
      const draftId = d.draft_id || `DRF-${d.id}`;
      const sessionId = d.session_id || `SES-${d.id}`;
      const revId = "REV-" + rid(6).toUpperCase();
      const nextStage = d.stage === "kesif" ? "demo" : d.stage;
      const newDemoSpent = isPaidTier ? spent : spent + actualCostKurus;
      const newPaidSpent = isPaidTier ? paidSpent + actualCostKurus : paidSpent;
      const newOpsCount = isPaidTier ? opsCount : opsCount + (actualCostKurus > 0 ? 1 : 0);

      q(`UPDATE field_deals SET demo_html=?, demo_title=?, demo_version=?, demo_state='ready',
          demo_spent_kurus=?, demo_ops_count=?, paid_ai_spent_kurus=?,
          first_demo_at=COALESCE(first_demo_at, ?), stage=?, updated=? WHERE id=?`)
        .run(demoHtml, `${d.customer_name} · Stil Klonu v${nextVersion}`, nextVersion,
          newDemoSpent, newOpsCount, newPaidSpent, now, nextStage, now, d.id);
      q(`INSERT INTO field_demo_revisions(
          id, deal_id, draft_id, session_id, version, template_id, prompt, summary,
          model_used, tools_json, rationale, est_cost_kurus, actual_cost_kurus, tier, actor_id, actor_role, html, created
        ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
        revId, d.id, draftId, sessionId, nextVersion, "url-style-clone",
        `Web referansı (${safeRefSummary.url})${instruction ? ": " + instruction : ""}`, reply,
        modelUsed, JSON.stringify(toolsUsed), rationale, estCostKurus, actualCostKurus,
        tier, user.id, isAdmin(user) ? "admin" : "rep", demoHtml, now
      );
      q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text, meta_json) VALUES(?,?,?,?,?,?)")
        .run(d.id, d.rep_id, "rep", "shared", `Web sitesi stil referansı: ${safeRefSummary.url}${instruction ? " · " + instruction : ""}`, JSON.stringify({ source: "url_reference", url: safeRefSummary.url }));
      q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text, meta_json) VALUES(?,?,?,?,?,?)")
        .run(d.id, d.rep_id, "dot", "shared", reply, JSON.stringify({ demoUpdated: true, demoVersion: nextVersion, revisionId: revId, modelUsed, referencePalette: safeRefSummary.palette.slice(0, 4), budgetReached, budgetFallback }));
      addEvent(d.id, d.rep_id, user, "demo_from_url", `Web sitesi stil klonu v${nextVersion} üretildi (${safeRefSummary.url}) · ${d.customer_name}`);
      try { q("UPDATE field_reps SET status='demo_sunum', active_deal_id=?, last_seen=?, updated=? WHERE user_id=?").run(d.id, now, now, rep.user_id); } catch {}

      return {
        reply,
        reference: safeRefSummary,
        demoVersion: nextVersion,
        revisionId: revId,
        modelUsed,
        rationale,
        budgetReached,
        budgetFallback,
        deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id)),
      };
    });
  });

  // İzinli canlı ekran paylaşımı / canlı dinleme oturumu (varsayılan kapalı, ayrı oturum, kim ne zaman katıldı kayıtlı)
  function handleAssistAction(d, actor, body) {
    const kind = body.kind === "live_listen" ? "live_listen" : "screen_share";
    const action = clip(body.action, 24) || "request";
    const now = nowSql();
    const sessionId = d.session_id || `SES-${d.id}`;
    const teamId = d.team_id || "istanbul-anadolu";
    const actorName = actor.name || actor.email || actor.code || "Kullanıcı";

    if (action === "request") {
      const id = "AST-" + rid(6).toUpperCase();
      const repConsented = actor.isRep ? (body.repConsented ? 1 : 0) : 0;
      const custConsented = actor.isRep ? (body.customerConsented ? 1 : 0) : 0;
      const status = (repConsented && custConsented) ? "active" : "requested";
      q(`INSERT INTO field_assist_sessions(
          id, deal_id, session_id, team_id, kind, status, requested_by, requested_by_name,
          rep_consented, customer_consented, joined_by, joined_by_name, joined_at, note, created
        ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
        id, d.id, sessionId, teamId, kind, status, actor.userId, actorName,
        repConsented, custConsented,
        status === "active" ? actor.userId : null,
        status === "active" ? actorName : "",
        status === "active" ? now : null,
        clip(body.note, 200), now
      );
      addEvent(d.id, d.rep_id, actor.user, "assist_" + action,
        `${kind === "screen_share" ? "Canlı ekran paylaşımı" : "Canlı dinleme"} istendi (${actorName}) · Durum: ${status === "active" ? "izinli aktif" : "onay bekliyor"}`);
      return q("SELECT * FROM field_assist_sessions WHERE id=?").get(id);
    }

    const row = body.assistId
      ? q("SELECT * FROM field_assist_sessions WHERE id=? AND deal_id=?").get(clip(body.assistId, 40), d.id)
      : q("SELECT * FROM field_assist_sessions WHERE deal_id=? AND kind=? AND status IN ('requested','active') ORDER BY created DESC LIMIT 1").get(d.id, kind);
    need(row, 404, "İlgili canlı destek oturumu bulunamadı.");

    if (action === "consent") {
      need(actor.isRep, 403, "Temsilci ve müşteri iznini yalnız görüşmedeki saha temsilcisi kaydedebilir.");
      const repC = body.repConsented !== undefined ? (body.repConsented ? 1 : 0) : row.rep_consented;
      const custC = body.customerConsented !== undefined ? (body.customerConsented ? 1 : 0) : row.customer_consented;
      const nextStatus = (repC && custC) ? "active" : "requested";
      q("UPDATE field_assist_sessions SET rep_consented=?, customer_consented=?, status=? WHERE id=?").run(repC, custC, nextStatus, row.id);
      addEvent(d.id, d.rep_id, actor.user, "assist_consent",
        `${row.kind === "screen_share" ? "Ekran paylaşımı" : "Canlı dinleme"} izinleri güncellendi (temsilci:${repC ? "evet" : "hayır"}, müşteri:${custC ? "evet" : "hayır"}).`);
    } else if (action === "join") {
      need(row.rep_consented === 1 && row.customer_consented === 1, 409, "İlgili kişilerin (temsilci ve müşteri) izni olmadan canlı oturuma katılınamaz.");
      q("UPDATE field_assist_sessions SET status='active', joined_by=?, joined_by_name=?, joined_at=? WHERE id=?")
        .run(actor.userId, actorName, now, row.id);
      addEvent(d.id, d.rep_id, actor.user, "assist_joined",
        `${actorName} izinli ${row.kind === "screen_share" ? "canlı ekran paylaşımına" : "canlı dinlemeye"} katıldı (${now}).`);
    } else if (action === "decline" || action === "end") {
      const nextStatus = action === "decline" ? "declined" : "ended";
      q("UPDATE field_assist_sessions SET status=?, ended_at=? WHERE id=?").run(nextStatus, now, row.id);
      addEvent(d.id, d.rep_id, actor.user, "assist_" + nextStatus,
        `${row.kind === "screen_share" ? "Canlı ekran paylaşımı" : "Canlı dinleme"} ${action === "decline" ? "reddedildi" : "kapatıldı"} (${actorName}).`);
    }
    return q("SELECT * FROM field_assist_sessions WHERE id=?").get(row.id);
  }

  route("POST", "/api/field/deals/:id/assist", ({ user, params, body }) => tx(() => {
    const rep = requireFieldAccess(user);
    const d = ownDeal(user, params.id);
    const assist = handleAssistAction(d, { user, userId: user.id, name: rep.name || user.name || rep.code, code: rep.code, isRep: true }, body);
    return { assist, deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id)) };
  }));

  // İki Aşamalı QR Ödeme Oluşturma (deposit: Ön Ödeme | balance: Teslim Sonrası Bakiye)
  route("POST", "/api/field/deals/:id/qr", ({ user, params, body }) => tx(() => {
    requireFieldAccess(user);
    const d = ownDeal(user, params.id);
    need(d.stage !== "iptal", 409, "İptal edilmiş dosyada ödeme oluşturulamaz.");
    const kind = body.kind === "balance" ? "balance" : "deposit";
    const review = reviewRow(d.id);
    const qrResult = (payment, deal) => ({
      payment: paymentView(payment, true),
      havale: deal.havale,
      cardOn: deal.cardOn,
      deal,
    });
    if (review) {
      requireReview(d, review);
      if (kind === "balance") {
        need(d.delivery_signed_at && d.deposit_paid >= d.deposit_amount, 409, "Teslim ve ön ödeme onayı gerekli.");
      }
      const prior = activePayment(d.id, kind);
      if (prior) {
        need(prior.status !== "paid", 409, "Bu teklif için ödeme zaten alındı.");
        requireReview(d, review, prior);
        return qrResult(prior, dealDetail(d));
      }
    }
    const remaining = remainingTotal(d);
    need(remaining > 0, 400, "Bu dosyanın kalan tahsilat tutarı yok.");
    const remDeposit = Math.max(0, d.deposit_amount - d.deposit_paid);
    const amount = kind === "deposit" && remDeposit > 0 ? remDeposit : remaining;
    need(amount >= 100, 400, "Ödeme tutarı en az 1 ₺ olmalı.");
    const payment = newPayment(d, kind, amount, clip(body.note, 200), review);

    if (kind === "deposit" && ["kesif", "demo"].includes(d.stage)) {
      q("UPDATE field_deals SET stage='teklif', updated=? WHERE id=?").run(nowSql(), d.id);
    } else {
      touchDeal(d.id);
    }
    q("UPDATE field_reps SET status='odeme_asamasinda', active_deal_id=?, last_seen=?, updated=? WHERE user_id=?")
      .run(d.id, nowSql(), nowSql(), user.id);
    addEvent(d.id, d.rep_id, user, "qr_created", `${kind === "deposit" ? "Ön ödeme" : "Bakiye"} QR kodu oluşturuldu: ${tl(amount)}`);

    return qrResult(payment, dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id)));
  }));

  // Saha temsilcisi yerinde FAST / POS / Nakit tahsilatını Merkez onayına bildirir (kendi kendine kesinleştirmez!)
  route("POST", "/api/field/deals/:id/payments/:pid/report", ({ user, params, body }) => tx(() => {
    requireFieldAccess(user);
    const d = ownDeal(user, params.id);
    const p = q("SELECT * FROM field_payments WHERE id=? AND deal_id=?").get(params.pid, d.id);
    need(p, 404, "Ödeme kaydı bulunamadı.");
    const review = reviewRow(d.id);
    if (review) requireReview(d, review, p);
    need(p.status === "pending", 400, "Bu ödeme zaten bildirilmiş veya kapanmış.");
    const method = review ? "qr" : ["havale", "pos", "nakit", "qr"].includes(body.method) ? body.method : "havale";
    const ref = review ? p.reference : clip(body.reference, 120) || p.reference;
    const note = clip(body.note, 240);
    q("UPDATE field_payments SET status='notified', method=?, reference=?, note=? WHERE id=? AND status='pending'")
      .run(method, ref, note, p.id);
    touchDeal(d.id);
    addEvent(d.id, d.rep_id, user, "payment_reported", `${review ? "Deneme tahsilatı" : "Tahsilat"} bildirildi (${method.toUpperCase()} · ${tl(p.amount)}) — Merkez onayı bekliyor.`);
    return { payment: paymentView(q("SELECT * FROM field_payments WHERE id=?").get(p.id), true), deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id)) };
  }));

  // Teslimat & Müşteri Dijital Teslim Onayı
  route("POST", "/api/field/deals/:id/deliver", ({ user, params, body }) => tx(() => {
    requireFieldAccess(user);
    const d = ownDeal(user, params.id);
    const review = reviewRow(d.id);
    if (review) {
      requireReview(d, review);
      need(d.deposit_paid >= d.deposit_amount && d.live_url, 409, "Ön ödeme ve Merkez teslim bağlantısı gerekli.");
    } else {
      need(["on_odeme_alindi", "teslim_hazir", "teslim_edildi"].includes(d.stage) || isAdmin(user),
        400, "Teslim onayı için önce ön ödemenin alınmış olması gerekir.");
    }
    const signedBy = clip(body.signedBy || body.customerName, 100);
    need(signedBy.length >= 2, 400, "Teslim alan müşteri yetkilisinin adı soyadı gerekli.");
    const code = clip(body.deliveryCode, 12);
    need(code === d.delivery_code, 400, "6 haneli teslim onay kodu eşleşmiyor.");
    if (review && d.delivery_signed_at) {
      need(signedBy === d.delivery_signed_by, 409, "Teslim onayı daha önce kaydedildi.");
      return { deal: dealDetail(d) };
    }
    const checklist = Array.isArray(body.checklist) ? body.checklist.slice(0, 12).map((x) => clip(x, 120)).filter(Boolean) : ["Canlı ürün kontrol edildi", "Mobil ve masaüstü görünüm doğrulandı", "Yönetim bilgileri teslim edildi"];
    const signedAt = nowSql();
    q("UPDATE field_deals SET stage='teslim_edildi', delivery_signed_by=?, delivery_signed_at=?, delivery_checklist=?, updated=? WHERE id=?")
      .run(signedBy, signedAt, JSON.stringify(checklist), signedAt, d.id);
    q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text) VALUES(?,?,?,?,?)")
      .run(d.id, d.rep_id, "dot", "shared", `Teslimat müşteri yetkilisi (${signedBy}) tarafından dijital onay kodu ile kabul edildi. Fatura kesip yerinde QR ile bakiye kapatabilirsiniz.`);
    addEvent(d.id, d.rep_id, user, "delivered", `Teslimat onaylandı · ${d.customer_name}`);
    return { deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id)) };
  }));

  // Resmi Sıralı Faturalandırma + Otomatik Bakiye QR Üretimi
  route("POST", "/api/field/deals/:id/invoice", ({ user, params, body }) => {
    requireFieldAccess(user);
    const d = ownDeal(user, params.id);
    const review = reviewRow(d.id);
    if (review) {
      requireReview(d, review);
      need(d.delivery_signed_at, 409, "Deneme faturası için teslim onayı gerekli.");
    }
    need(["teslim_edildi", "teslim_hazir", "on_odeme_alindi", "tamamlandi"].includes(d.stage), 400, "Fatura kesmek için ön ödeme alınmış veya teslimat yapılmış olmalı.");
    const customerTitle = clip(body.customerTitle || d.customer_name, 160);
    const taxOffice = clip(body.taxOffice, 100);
    const taxNo = String(body.taxNo || "").replace(/\s+/g, "");
    const address = clip(body.address, 260);
    const email = clip(body.email || d.email, 120).toLowerCase();
    need(customerTitle.length >= 2, 400, "Fatura unvanı gerekli.");
    need(validTaxId(taxNo), 400, "Geçerli bir 10 haneli VKN veya 11 haneli TCKN girin.");

    const result = tx(() => {
      const existing = q("SELECT * FROM field_invoices WHERE deal_id=? AND status!='void'").get(d.id);
      need(!existing, 409, `Bu dosya için zaten geçerli fatura kesilmiş (${existing?.invoice_no}).`);
      const year = new Date().getFullYear();
      const prefix = `GMF-${year}-`;
      const last = q("SELECT invoice_no FROM field_invoices WHERE invoice_no LIKE ? ORDER BY invoice_no DESC LIMIT 1").get(prefix + "%");
      const seq = last ? (Number(last.invoice_no.slice(prefix.length)) || 0) + 1 : 1;
      const invoiceNo = prefix + String(seq).padStart(4, "0");
      const invId = "INV" + rid(8).toUpperCase();
      const invToken = tok(16);
      const depositDeducted = d.deposit_paid || 0;
      const balanceDue = Math.max(0, d.total_amount - depositDeducted - (d.balance_paid || 0));
      const status = balanceDue === 0 ? "paid" : "issued";
      const items = [
        {
          description: `${d.package_title || "Dijital Ürün Paketi"} (${TARGET_KINDS[d.target_kind] || d.target_kind})`,
          quantity: 1,
          unitPrice: d.net_price,
          vatRate: d.vat_rate,
          vatAmount: d.vat_amount,
          total: d.total_amount,
        },
      ];
      q(`INSERT INTO field_invoices(
        id, invoice_no, deal_id, customer_title, tax_office, tax_no, address, email,
        subtotal, vat_rate, vat_amount, grand_total, deposit_deducted, balance_due,
        status, public_token, items_json, issued_by, issued_at
      ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
        invId, invoiceNo, d.id, customerTitle, taxOffice, taxNo, address, email,
        d.net_price, d.vat_rate, d.vat_amount, d.total_amount, depositDeducted, balanceDue,
        status, invToken, JSON.stringify(items), clip(user.name || user.email || "Saha", 80), nowSql()
      );

      let balancePayment = null;
      if (balanceDue > 0) {
        balancePayment = (review && activePayment(d.id, "balance"))
          || newPayment(d, "balance", balanceDue, `Fatura ${invoiceNo} bakiye tahsilatı`, review, invoiceNo);
      } else {
        q("UPDATE field_deals SET stage='tamamlandi', updated=? WHERE id=?").run(nowSql(), d.id);
      }
      addEvent(d.id, d.rep_id, user, "invoice_issued", `Fatura kesildi: ${invoiceNo} · Genel toplam ${tl(d.total_amount)} · Kalan ${tl(balanceDue)}`);
      return { invoice: q("SELECT * FROM field_invoices WHERE id=?").get(invId), balancePayment };
    });

    return {
      invoice: invoiceView(result.invoice),
      balancePayment: result.balancePayment ? paymentView(result.balancePayment, true) : null,
      deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id)),
    };
  });

  // Hafif canlı senkronizasyon (iPad ↔ Merkez anlık haberleşme · knownDemoVersion ile gereksiz HTML tekrarı önlenir)
  route("GET", "/api/field/sync", ({ user, url }) => {
    requireFieldAccess(user);
    const dealId = url.searchParams.get("deal") || "";
    const sinceId = Math.max(0, Number(url.searchParams.get("sinceEvent") || 0));
    const knownDemoVersion = url.searchParams.get("knownDemoVersion");
    const events = q("SELECT id, deal_id, actor_role, kind, summary, created FROM field_events WHERE rep_id=? AND id>? ORDER BY id ASC LIMIT 40")
      .all(user.id, sinceId);
    const deal = dealId ? dealDetail(ownDeal(user, dealId), { includeInternal: true, omitDemoHtmlIfVersion: knownDemoVersion }) : null;
    const latestEventId = q("SELECT COALESCE(MAX(id),0) n FROM field_events WHERE rep_id=?").get(user.id).n;
    return { serverTime: nowSql(), latestEventId, events, deal };
  });

  // ==================== KONTROL MERKEZİ ORTAK İŞLEYİCİLERİ ====================

  function buildControlOverview({ teamFilter = "", repFilter = "", stageFilter = "", dateFrom = "", dateTo = "", qTerm = "" } = {}) {
    const settings = readSettings();
    const rawReps = q(`SELECT r.*, u.email, u.name FROM field_reps r JOIN users u ON u.id=r.user_id ORDER BY r.active DESC, r.code ASC`).all()
      .filter((r) => !teamFilter || (r.team_id || "istanbul-anadolu") === teamFilter);

    const reps = rawReps.map((r) => {
      const deals = q("SELECT stage, total_amount, deposit_paid, balance_paid, demo_version FROM field_deals WHERE rep_id=? AND stage!='iptal'").all(r.user_id);
      const activeDeal = r.active_deal_id ? q("SELECT id, customer_name, stage FROM field_deals WHERE id=?").get(r.active_deal_id) : null;
      return {
        userId: r.user_id, code: r.code, name: r.name || "", email: r.email, territory: r.territory,
        teamId: r.team_id || "istanbul-anadolu", role: r.role || "rep",
        monthlySalaryKurus: Number(r.monthly_salary_kurus) || 0,
        maxDiscountPct: r.max_discount_pct, commissionPct: r.commission_pct, dailyDemoLimit: r.daily_demo_limit,
        active: !!r.active, status: r.status, statusLabel: REP_STATUSES[r.status] || r.status, lastSeen: r.last_seen,
        activeDeal: activeDeal ? { id: activeDeal.id, customerName: activeDeal.customer_name, stage: activeDeal.stage, stageLabel: FIELD_STAGES[activeDeal.stage] || activeDeal.stage } : null,
        dealCount: deals.length,
        demoCount: deals.filter((x) => x.demo_version > 0).length,
        collected: deals.reduce((s, x) => s + (x.deposit_paid || 0) + (x.balance_paid || 0), 0),
        pipeline: deals.filter((x) => x.stage !== "tamamlandi").reduce((s, x) => s + (x.total_amount || 0), 0),
      };
    });

    const repLookup = new Map(reps.map((r) => [r.userId, `${r.code} ${r.name} ${r.email}`.toLowerCase()]));
    const needle = clip(qTerm, 80).toLowerCase();

    const allDealRows = q("SELECT * FROM field_deals ORDER BY updated DESC LIMIT 300").all()
      .filter((d) => !teamFilter || (d.team_id || "istanbul-anadolu") === teamFilter);

    const filteredRows = allDealRows.filter((d) => {
      if (repFilter && d.rep_id !== repFilter) return false;
      if (stageFilter && d.stage !== stageFilter) return false;
      if (dateFrom && String(d.created || "").slice(0, 10) < dateFrom) return false;
      if (dateTo && String(d.created || "").slice(0, 10) > dateTo) return false;
      if (needle) {
        const hay = `${d.customer_name || ""} ${d.contact_name || ""} ${d.session_id || ""} ${d.draft_id || ""} ${d.sector || ""} ${repLookup.get(d.rep_id) || ""}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });

    const deals = filteredRows.map((d) => dealSummary(d, { showCosts: true }));
    const dealIdSet = new Set(allDealRows.map((d) => d.id));

    const pendingPayments = q(`SELECT p.*, d.customer_name, d.rep_id, d.team_id FROM field_payments p JOIN field_deals d ON d.id=p.deal_id WHERE p.status IN ('pending','notified') ORDER BY (p.status='notified') DESC, p.created DESC LIMIT 60`)
      .all()
      .filter((p) => !teamFilter || (p.team_id || "istanbul-anadolu") === teamFilter)
      .map((p) => ({ ...paymentView(p, false), customerName: p.customer_name, repId: p.rep_id, teamId: p.team_id || "istanbul-anadolu" }));

    const allSummaries = allDealRows.map((d) => dealSummary(d, { showCosts: true }));
    const pendingDiscounts = allSummaries.filter((d) => d.discountStatus === "pending");
    const pendingExceptions = allSummaries.filter((d) => d.demoExceptionStatus === "pending");
    const pendingQuotes = q(`SELECT d.id, d.customer_name AS customerName, d.net_price AS netPrice, d.team_id AS teamId, d.rep_id AS repId, r.revision
      FROM field_quote_review r JOIN field_deals d ON d.id=r.deal_id
      WHERE d.stage!='iptal' AND r.accepted_key IS NOT NULL AND r.approved_key IS NULL
      ORDER BY d.updated DESC LIMIT 60`).all()
      .filter((x) => !teamFilter || (x.teamId || "istanbul-anadolu") === teamFilter);

    const recentEvents = q("SELECT id, deal_id, rep_id, actor_role, kind, summary, session_id, team_id, created FROM field_events ORDER BY id DESC LIMIT 60").all()
      .filter((ev) => !teamFilter || !ev.team_id || ev.team_id === teamFilter || (ev.deal_id && dealIdSet.has(ev.deal_id)))
      .slice(0, 40);

    const activeDeals = allSummaries.filter((d) => !["iptal", "kayip", "tamamlandi"].includes(d.stage));
    const totals = {
      repsActive: reps.filter((r) => r.active).length,
      repsMax: settings.maxReps,
      repsOnline: reps.filter((r) => r.active && r.status !== "cevrimdisi").length,
      totalDeals: allSummaries.filter((d) => d.stage !== "iptal").length,
      activeMeetings: activeDeals.filter((d) => ["kesif", "demo", "teklif"].includes(d.stage)).length,
      demoPreparing: activeDeals.filter((d) => d.stage === "demo" || d.demoState === "processing").length,
      demosCreated: allSummaries.filter((d) => d.stage !== "iptal" && d.hasDemo).length,
      awaitingDeposit: activeDeals.filter((d) => d.depositPaid < d.depositAmount && (d.stage === "teklif" || d.pendingPayments > 0)).length,
      followupsOverdue: activeDeals.filter((d) => d.followupOverdue).length,
      depositsCollected: allSummaries.reduce((s, d) => s + (d.depositPaid || 0), 0),
      balancesCollected: allSummaries.reduce((s, d) => s + (d.balancePaid || 0), 0),
      pendingBalanceTotal: allSummaries.filter((d) => !["tamamlandi", "iptal", "kayip"].includes(d.stage)).reduce((s, d) => s + (d.balanceAmount || 0), 0),
      approvalsWaiting: pendingQuotes.length + pendingDiscounts.length + pendingExceptions.length + pendingPayments.filter((p) => p.status === "notified").length,
    };

    const pilotMetrics = computePilotMetrics(allDealRows, settings);
    return {
      reps, deals, pendingPayments, pendingDiscounts, pendingQuotes, pendingExceptions,
      recentEvents, totals, pilotMetrics, settings, teams: settings.teams,
      modelPolicy: DEFAULT_MODEL_POLICY, stages: FIELD_STAGES, statuses: REP_STATUSES, devMode: quoteReviewOn,
    };
  }

  function approveQuoteInternal(d, user, body, { isSuperAdmin }) {
    const review = reviewRow(d.id);
    need(review && d.stage !== "iptal", 409, "Bu dosya teklif onayına açık değil.");
    const settings = readSettings();
    if (!isSuperAdmin && d.net_price > (settings.managerApprovalLimitKurus || 3000000)) {
      need(false, 403, `Bu tutar (${tl(d.net_price)}) ekip yöneticisi onay sınırını (${tl(settings.managerApprovalLimitKurus)}) aşıyor; üst yönetici onayı gerekli.`);
    }
    const key = quoteKey(d, review);
    need(body.key === key && review.accepted_key === key, 409, "Güncel teklif ve müşteri kabulü gerekli.");
    if (review.approved_key === key) return dealDetail(d, { showCosts: true });
    const input = body.costs;
    need(input && costsKeys.every((k) => Number.isSafeInteger(input[k]) && input[k] >= 0 && input[k] <= 500000000),
      400, "Tüm maliyet kalemleri tamsayı kuruş olarak girilmeli; bilinmeyen kalem bırakılmamalı.");
    const costs = Object.fromEntries(costsKeys.map((k) => [k, input[k]]));
    if (input.other !== undefined) {
      need(Number.isSafeInteger(input.other) && input.other >= 0 && input.other <= 500000000, 400, "Diğer gider kalemi geçersiz.");
      costs.other = input.other;
    }
    q("UPDATE field_quote_review SET approved_key=?, approved_by=?, approved_at=?, costs_json=? WHERE deal_id=?")
      .run(key, user.id, nowSql(), JSON.stringify(costs), d.id);
    addEvent(d.id, d.rep_id, user, "quote_review_approved", `Teklif v${review.revision} ${isSuperAdmin ? "merkezce" : "ekip yöneticisince"} onaylandı.`);
    return dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id), { showCosts: true });
  }

  function decideDemoExceptionInternal(d, user, body) {
    need(d.demo_exception_status === "pending", 409, "Bekleyen demo istisna talebi yok.");
    const approve = !!body.approve;
    const extra = approve ? clampInt(body.approvedExtraKurus ?? d.demo_exception_extra_kurus ?? 2000, 500, 5000, 2000) : 0;
    const extraOps = approve ? clampInt(body.extraOps ?? 3, 1, 10, 3) : 0;
    q(`UPDATE field_deals SET demo_exception_status=?, demo_exception_extra_kurus=?,
        demo_ops_limit=demo_ops_limit+?, updated=? WHERE id=?`)
      .run(approve ? "approved" : "rejected", extra, extraOps, nowSql(), d.id);
    q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text) VALUES(?,?,?,?,?)")
      .run(d.id, d.rep_id, "hq", "internal", approve
        ? `Pahalı demo istisnası onaylandı (+${tl(extra)}, +${extraOps} üretim hakkı).`
        : "Pahalı demo istisnası reddedildi; hazır şablon veya dar kapsamla devam edin.");
    addEvent(d.id, d.rep_id, user, approve ? "demo_exception_approved" : "demo_exception_rejected",
      approve ? `Demo istisnası onaylandı (+${tl(extra)})` : "Demo istisnası reddedildi");
    return dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id), { showCosts: true });
  }

  function reassignDealInternal(d, user, targetRepId, { mgr }) {
    const target = repRecord(String(targetRepId || ""));
    need(target && target.active, 404, "Atanacak aktif saha temsilcisi bulunamadı.");
    if (mgr && !mgr.isSuperAdmin) {
      need((target.team_id || "istanbul-anadolu") === mgr.teamId, 403, "Yalnız yetkili olduğunuz ekipteki temsilciye atama yapabilirsiniz.");
    }
    const now = nowSql();
    q("UPDATE field_deals SET rep_id=?, team_id=?, updated=? WHERE id=?").run(target.user_id, target.team_id || d.team_id, now, d.id);
    if (d.prospect_id) {
      q("UPDATE field_prospect_claims SET rep_id=?, rep_code=?, rep_name=?, team_id=?, updated=? WHERE prospect_id=?")
        .run(target.user_id, target.code, target.name || target.code, target.team_id || d.team_id, now, d.prospect_id);
    }
    q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text) VALUES(?,?,?,?,?)")
      .run(d.id, target.user_id, "hq", "internal", `Görüşme ${target.code} (${target.name || target.email}) temsilcisine atandı.`);
    addEvent(d.id, target.user_id, user, "deal_reassigned", `Görüşme atandı: ${d.customer_name} → ${target.code}`);
    return dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id), { showCosts: true });
  }

  // ==================== EKİP YÖNETİCİSİ UÇ NOKTALARI (/api/field/team/*) ====================

  route("GET", "/api/field/team/overview", ({ user, url }) => {
    const mgr = requireTeamManager(user);
    const requestedTeam = clip(url.searchParams.get("teamId"), 60);
    if (!mgr.isSuperAdmin && requestedTeam && requestedTeam !== mgr.teamId) {
      need(false, 403, "Başka ekibin oturumlarına erişim yetkiniz yok.");
    }
    return buildControlOverview({
      teamFilter: mgr.isSuperAdmin ? requestedTeam : mgr.teamId,
      repFilter: clip(url.searchParams.get("repId"), 60),
      stageFilter: clip(url.searchParams.get("stage"), 40),
      dateFrom: clip(url.searchParams.get("dateFrom"), 20),
      dateTo: clip(url.searchParams.get("dateTo"), 20),
      qTerm: clip(url.searchParams.get("q"), 80),
    });
  });

  route("GET", "/api/field/team/deals/:id", ({ user, params, url }) => {
    const mgr = requireTeamManager(user);
    const d = teamDeal(mgr, params.id);
    return { deal: dealDetail(d, { showCosts: true, omitDemoHtmlIfVersion: url.searchParams.get("knownDemoVersion") }) };
  });

  route("POST", "/api/field/team/deals/:id/quote-approve", ({ user, params, body }) => tx(() => {
    const mgr = requireTeamManager(user);
    const d = teamDeal(mgr, params.id);
    return { deal: approveQuoteInternal(d, user, body, { isSuperAdmin: mgr.isSuperAdmin }) };
  }));

  route("POST", "/api/field/team/deals/:id/demo-exception", ({ user, params, body }) => tx(() => {
    const mgr = requireTeamManager(user);
    const d = teamDeal(mgr, params.id);
    return { deal: decideDemoExceptionInternal(d, user, body) };
  }));

  route("POST", "/api/field/team/deals/:id/assign", ({ user, params, body }) => tx(() => {
    const mgr = requireTeamManager(user);
    const d = teamDeal(mgr, params.id);
    return { deal: reassignDealInternal(d, user, body.repId, { mgr }) };
  }));

  route("POST", "/api/field/team/deals/:id/message", ({ user, params, body }) => tx(() => {
    const mgr = requireTeamManager(user);
    const d = teamDeal(mgr, params.id);
    const text = clip(body.text, 2000);
    need(text.length >= 2, 400, "Mesaj boş olamaz.");
    const visibility = body.visibility === "shared" ? "shared" : "internal";
    q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text) VALUES(?,?,?,?,?)")
      .run(d.id, d.rep_id, "hq", visibility, text);
    touchDeal(d.id);
    addEvent(d.id, d.rep_id, user, "hq_message", `Yönetici ${visibility === "shared" ? "müşteri ekranına" : "temsilciye"} mesaj gönderdi.`);
    return { deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id), { showCosts: true }) };
  }));

  route("POST", "/api/field/team/deals/:id/assist", ({ user, params, body }) => tx(() => {
    const mgr = requireTeamManager(user);
    const d = teamDeal(mgr, params.id);
    const assist = handleAssistAction(d, { user, userId: user.id, name: mgr.name, code: mgr.code, isRep: false }, body);
    return { assist, deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id), { showCosts: true }) };
  }));

  // ==================== MERKEZ KOMUTA UÇ NOKTALARI (/api/admin/field/*) ====================

  route("GET", "/api/admin/field/overview", ({ url }) => {
    return buildControlOverview({
      teamFilter: clip(url.searchParams.get("teamId"), 60),
      repFilter: clip(url.searchParams.get("repId"), 60),
      stageFilter: clip(url.searchParams.get("stage"), 40),
      dateFrom: clip(url.searchParams.get("dateFrom"), 20),
      dateTo: clip(url.searchParams.get("dateTo"), 20),
      qTerm: clip(url.searchParams.get("q"), 80),
    });
  });

  route("POST", "/api/admin/field/reps", ({ user, body }) => {
    const settings = readSettings();
    const activeCount = q("SELECT COUNT(*) n FROM field_reps WHERE active=1").get().n;
    const email = clip(body.email, 120).toLowerCase();
    const name = clip(body.name, 80);
    need(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 400, "Geçerli bir e-posta adresi girin.");

    let target = q("SELECT * FROM users WHERE lower(email)=?").get(email);
    let generatedPassword = null;
    if (!target) {
      need(activeCount < settings.maxReps, 409, `Aktif saha temsilcisi sınırına (${settings.maxReps}) ulaşıldı. Ayarlardan sınırı artırabilirsiniz.`);
      const uid = rid(12);
      const pw = body.password && String(body.password).length >= 8 ? String(body.password) : crypto.randomBytes(9).toString("base64url");
      generatedPassword = body.password ? null : pw;
      q("INSERT INTO users(id, email, name, pass, email_verified, role) VALUES(?,?,?,?,1,'saha')")
        .run(uid, email, name || email.split("@")[0], hashPw(pw));
      target = q("SELECT * FROM users WHERE id=?").get(uid);
    } else {
      const already = q("SELECT * FROM field_reps WHERE user_id=?").get(target.id);
      if (!already) need(activeCount < settings.maxReps, 409, `Aktif saha temsilcisi sınırına (${settings.maxReps}) ulaşıldı.`);
    }

    const seq = q("SELECT COUNT(*) n FROM field_reps").get().n + 1;
    const code = clip(body.code, 20).toUpperCase().replace(/[^A-Z0-9_-]/g, "") || `SAHA-${String(seq).padStart(2, "0")}`;
    const territory = clip(body.territory, 80);
    const teamId = clip(body.teamId, 60).replace(/[^a-z0-9_-]/gi, "") || "istanbul-anadolu";
    const role = body.role === "manager" ? "manager" : "rep";
    const monthlySalaryKurus = clampInt(body.monthlySalaryKurus ?? 0, 0, 500000000, 0);
    const maxDisc = clampInt(body.maxDiscountPct ?? settings.defaultMaxDiscountPct, 0, 50, 10);
    const comm = clampInt(body.commissionPct ?? settings.defaultCommissionPct, 0, 50, 10);
    const dailyLim = clampInt(body.dailyDemoLimit ?? 30, 1, 200, 30);

    q(`INSERT INTO field_reps(user_id, code, territory, team_id, role, monthly_salary_kurus, max_discount_pct, commission_pct, daily_demo_limit, active, status, updated)
       VALUES(?,?,?,?,?,?,?,?,?,1,'cevrimdisi',?)
       ON CONFLICT(user_id) DO UPDATE SET territory=excluded.territory, team_id=excluded.team_id, role=excluded.role,
       monthly_salary_kurus=excluded.monthly_salary_kurus, max_discount_pct=excluded.max_discount_pct,
       commission_pct=excluded.commission_pct, daily_demo_limit=excluded.daily_demo_limit, active=1, updated=excluded.updated`)
      .run(target.id, code, territory, teamId, role, monthlySalaryKurus, maxDisc, comm, dailyLim, nowSql());

    addEvent(null, target.id, user, "rep_created", `Saha personeli yetkilendirildi: ${code} (${role === "manager" ? "Ekip Yöneticisi" : "Temsilci"} · ${teamId})`, { teamId });
    coreLog(`Saha temsilcisi eklendi: ${code}`);
    return { ok: true, rep: repRecord(target.id), generatedPassword };
  });

  route("PATCH", "/api/admin/field/reps/:userId", ({ user, params, body }) => {
    const r = repRecord(params.userId);
    need(r, 404, "Saha temsilcisi bulunamadı.");
    const territory = body.territory !== undefined ? clip(body.territory, 80) : r.territory;
    const teamId = body.teamId !== undefined ? (clip(body.teamId, 60).replace(/[^a-z0-9_-]/gi, "") || r.team_id) : (r.team_id || "istanbul-anadolu");
    const role = body.role === "manager" ? "manager" : body.role === "rep" ? "rep" : (r.role || "rep");
    const monthlySalaryKurus = body.monthlySalaryKurus !== undefined ? clampInt(body.monthlySalaryKurus, 0, 500000000, r.monthly_salary_kurus || 0) : (r.monthly_salary_kurus || 0);
    const maxDisc = body.maxDiscountPct !== undefined ? clampInt(body.maxDiscountPct, 0, 50, r.max_discount_pct) : r.max_discount_pct;
    const comm = body.commissionPct !== undefined ? clampInt(body.commissionPct, 0, 50, r.commission_pct) : r.commission_pct;
    const dailyLim = body.dailyDemoLimit !== undefined ? clampInt(body.dailyDemoLimit, 1, 200, r.daily_demo_limit) : r.daily_demo_limit;
    const active = body.active !== undefined ? (body.active ? 1 : 0) : r.active;

    tx(() => {
      q("UPDATE field_reps SET territory=?, team_id=?, role=?, monthly_salary_kurus=?, max_discount_pct=?, commission_pct=?, daily_demo_limit=?, active=?, status=CASE WHEN ?=0 THEN 'cevrimdisi' ELSE status END, updated=? WHERE user_id=?")
        .run(territory, teamId, role, monthlySalaryKurus, maxDisc, comm, dailyLim, active, active, nowSql(), r.user_id);
      if (r.active && !active) {
        q("UPDATE users SET session_version=session_version+1 WHERE id=?").run(r.user_id);
      }
    });
    addEvent(null, r.user_id, user, active ? "rep_updated" : "rep_revoked", `${r.code} ${active ? "güncellendi" : "pasife alındı ve aktif iPad oturumu kapatıldı"}`, { teamId });
    return { ok: true, rep: repRecord(r.user_id) };
  });

  route("GET", "/api/admin/field/deals/:id", ({ params, url }) => {
    const d = q("SELECT * FROM field_deals WHERE id=?").get(params.id);
    need(d, 404, "Müşteri kaydı bulunamadı.");
    return { deal: dealDetail(d, { showCosts: true, omitDemoHtmlIfVersion: url.searchParams.get("knownDemoVersion") }) };
  });

  // Onaylı veya canlı saha demosunu tek tıkla Gitmapp Stüdyo projesine (apps) aktar
  route("POST", "/api/admin/field/deals/:id/handoff-studio", ({ user, params }) => tx(() => {
    const d = q("SELECT * FROM field_deals WHERE id=?").get(params.id);
    need(d, 404, "Müşteri kaydı bulunamadı.");
    need(d.demo_html, 409, "Stüdyo’ya aktarmak için önce en az bir demo sürümü üretilmiş olmalı.");
    const appId = handoffDealToStudio(d, user?.id || d.rep_id);
    need(appId, 500, "Stüdyo projesi oluşturulamadı.");
    addEvent(d.id, d.rep_id, user, "studio_handoff", `Saha demosu Gitmapp Stüdyo projesine aktarıldı (${appId}) · ${d.customer_name}`);
    return { ok: true, studioProjectId: appId, deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id), { showCosts: true }) };
  }));

  // Merkezden sahadaki iPad'e canlı mesaj / direktif (yalnızca iç görünüm — Müşteri Modunda GİZLİ)
  route("POST", "/api/admin/field/deals/:id/message", ({ user, params, body }) => {
    const d = q("SELECT * FROM field_deals WHERE id=?").get(params.id);
    need(d, 404, "Müşteri kaydı bulunamadı.");
    const text = clip(body.text, 2000);
    need(text.length >= 2, 400, "Mesaj boş olamaz.");
    const visibility = body.visibility === "shared" ? "shared" : "internal";
    q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text) VALUES(?,?,?,?,?)")
      .run(d.id, d.rep_id, "hq", visibility, text);
    touchDeal(d.id);
    addEvent(d.id, d.rep_id, user, "hq_message", `Merkez ${visibility === "shared" ? "müşteri ekranına" : "temsilciye"} mesaj gönderdi.`);
    return { deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id), { showCosts: true }) };
  });

  // Müşteri kabulü sonrasında güncel teklif için merkez kararı.
  route("POST", "/api/admin/field/deals/:id/quote-approve", ({ user, params, body }) => tx(() => {
    need(isAdmin(user), 403, "Bu kararı yalnız merkez yetkilisi verebilir.");
    const d = q("SELECT * FROM field_deals WHERE id=?").get(params.id);
    need(d, 404, "Müşteri kaydı bulunamadı.");
    return { deal: approveQuoteInternal(d, user, body, { isSuperAdmin: true }) };
  }));

  route("POST", "/api/admin/field/deals/:id/demo-exception", ({ user, params, body }) => tx(() => {
    const d = q("SELECT * FROM field_deals WHERE id=?").get(params.id);
    need(d, 404, "Müşteri kaydı bulunamadı.");
    return { deal: decideDemoExceptionInternal(d, user, body) };
  }));

  route("POST", "/api/admin/field/deals/:id/assign", ({ user, params, body }) => tx(() => {
    const d = q("SELECT * FROM field_deals WHERE id=?").get(params.id);
    need(d, 404, "Müşteri kaydı bulunamadı.");
    return { deal: reassignDealInternal(d, user, body.repId, { mgr: { isSuperAdmin: true } }) };
  }));

  route("POST", "/api/admin/field/deals/:id/assist", ({ user, params, body }) => tx(() => {
    const d = q("SELECT * FROM field_deals WHERE id=?").get(params.id);
    need(d, 404, "Müşteri kaydı bulunamadı.");
    const assist = handleAssistAction(d, { user, userId: user.id, name: user.name || "Yönetici", code: "MERKEZ", isRep: false }, body);
    return { assist, deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id), { showCosts: true }) };
  }));

  // Dev Pilot Yükleyici: 3 satışçı (2 ekip) + 10 görüşme + 10 ayrı iş akışlı demo (yalnız izole Dev ortamında)
  route("POST", "/api/admin/field/pilot/seed", ({ user }) => tx(() => {
    need(quoteReviewOn, 409, "Pilot örnek verisi yalnız izole Dev ortamında (GITMAPP_FIELD_QUOTE_REVIEW=1) yüklenebilir.");
    const settings = readSettings();
    const now = nowSql();
    const repMap = {};
    const credentials = [];

    for (const r of PILOT_SEED_BLUEPRINT.reps) {
      let u = q("SELECT * FROM users WHERE lower(email)=?").get(r.email);
      let password = null;
      if (!u) {
        const uid = rid(12);
        password = crypto.randomBytes(9).toString("base64url");
        q("INSERT INTO users(id, email, name, pass, email_verified, role) VALUES(?,?,?,?,1,'saha')").run(uid, r.email, r.name, hashPw(password));
        u = q("SELECT * FROM users WHERE id=?").get(uid);
      }
      q(`INSERT INTO field_reps(user_id, code, territory, team_id, role, max_discount_pct, commission_pct, daily_demo_limit, active, status, last_seen, updated)
         VALUES(?,?,?,?,?,?,?,?,1,'gorusmede',?,?)
         ON CONFLICT(user_id) DO UPDATE SET territory=excluded.territory, team_id=excluded.team_id, active=1, status='gorusmede', last_seen=excluded.last_seen, updated=excluded.updated`)
        .run(u.id, r.code, r.territory, r.teamId, r.role, settings.defaultMaxDiscountPct, settings.defaultCommissionPct, 30, now, now);
      repMap[r.key] = { ...r, userId: u.id };
      credentials.push({ code: r.code, name: r.name, email: r.email, teamId: r.teamId, password });
    }

    const createdDeals = [];
    for (const item of PILOT_SEED_BLUEPRINT.deals) {
      const rep = repMap[item.repKey];
      const prospect = DEV_FIELD_PROSPECTS.find((p) => p.id === item.prospectId);
      const tpl = findDemoTemplate(item.templateId, prospect?.sector);
      const existing = q("SELECT * FROM field_deals WHERE prospect_id=? AND rep_id=?").get(item.prospectId, rep.userId);
      if (existing) { createdDeals.push(dealSummary(existing)); continue; }

      const pack = settings.packs.find((p) => p.id === tpl.suggestedPackId) || settings.packs[0];
      const fin = computeDealFinancials({ listPrice: pack?.price || 1490000, discountPct: 0, vatRate: settings.defaultVatRate, depositPct: pack?.depositPct ?? 40 });
      const id = "FD" + rid(8).toUpperCase();
      const sessionId = "SES-" + rid(6).toUpperCase();
      const draftId = "DRF-" + rid(6).toUpperCase();
      const demoHtml = tpl.render({
        customer_name: prospect.businessName, brand_colors: prospect.brandColor, brief: item.brief, demo_version: 1,
      }, { version: 1 });
      q(`INSERT INTO field_deals(
        id, rep_id, team_id, session_id, draft_id, prospect_id, template_id,
        customer_name, contact_name, phone, email, sector, target_kind, brief, brand_colors,
        scope_text, exclusions_text, open_questions, delivery_date, revision_limit,
        demo_html, demo_title, demo_version, demo_state, demo_budget_kurus, demo_spent_kurus, demo_ops_count, demo_ops_limit,
        first_demo_at, visit_cost_kurus, last_action_summary, last_action_at,
        stage, package_id, package_title, list_price, discount_pct, discount_status, discount_requested_pct,
        net_price, vat_rate, vat_amount, total_amount, deposit_pct, deposit_amount, balance_amount,
        delivery_code, public_token, created, updated
      ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
        id, rep.userId, rep.teamId, sessionId, draftId, prospect.id, tpl.id,
        prospect.businessName, item.contactName, "", "", prospect.sector, prospect.targetKind, item.brief, prospect.brandColor,
        tpl.defaultScope, tpl.defaultExclusions, prospect.estimatedNeeds.join(" "), "", 2,
        demoHtml, `${prospect.businessName} · Demo v1`, 1, "ready", settings.defaultDemoBudgetKurus || 1500, 300, 1, settings.defaultDemoOpsLimit || 5,
        now, settings.defaultVisitCostKurus || 35000, `Pilot başlangıç demosu (${tpl.title}) hazır`, now,
        item.stage, pack?.id || "", pack?.title || "Özel Paket", fin.listPrice, 0, "none", 0,
        fin.netPrice, fin.vatRate, fin.vatAmount, fin.totalAmount, fin.depositPct, fin.depositAmount, fin.balanceAmount,
        String(crypto.randomInt(100000, 999999)), tok(16), now, now
      );
      q("INSERT INTO field_quote_review(deal_id) VALUES(?)").run(id);
      q(`INSERT INTO field_demo_revisions(
          id, deal_id, draft_id, session_id, version, template_id, prompt, summary,
          model_used, tools_json, rationale, est_cost_kurus, actual_cost_kurus, tier, actor_id, actor_role, html, created
        ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
        "REV-" + rid(6).toUpperCase(), id, draftId, sessionId, 1, tpl.id, item.brief,
        `${prospect.businessName} için ${tpl.title} başlangıç demosu hazırlandı.`,
        "dot-local-template", JSON.stringify(["template_renderer", "visual_library"]),
        "Pilot ücretsiz demo için düşük maliyetli yerel şablon motoru kullanıldı.", 300, 300, "free_demo",
        rep.userId, "rep", demoHtml, now
      );
      q(`INSERT INTO field_prospect_claims(prospect_id, business_name, team_id, rep_id, rep_code, rep_name, deal_id, status, claimed_at, updated)
         VALUES(?,?,?,?,?,?,?,'active',?,?)
         ON CONFLICT(prospect_id) DO UPDATE SET deal_id=excluded.deal_id, updated=excluded.updated`)
        .run(prospect.id, prospect.businessName, rep.teamId, rep.userId, rep.code, rep.name, id, now, now);
      q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text) VALUES(?,?,?,?,?)")
        .run(id, rep.userId, "dot", "shared", `${prospect.businessName} pilot oturumu hazır (${tpl.title}). Aynı taslak üzerinden değişiklik yapabilirsin.`);
      addEvent(id, rep.userId, user, "pilot_seeded", `Pilot oturumu oluşturuldu: ${prospect.businessName} (${tpl.id})`, { sessionId, teamId: rep.teamId });
      createdDeals.push(dealSummary(q("SELECT * FROM field_deals WHERE id=?").get(id)));
    }

    return { ok: true, reps: credentials, dealsCount: createdDeals.length, deals: createdDeals };
  }));

  // Önceki fırsatlar için ayrı indirim kararı.
  route("POST", "/api/admin/field/deals/:id/discount", ({ user, params, body }) => {
    const d = q("SELECT * FROM field_deals WHERE id=?").get(params.id);
    need(d, 404, "Müşteri kaydı bulunamadı.");
    need(!reviewRow(d.id), 409, "İndirim bu dosyada tek teklif kararıyla değerlendirilir.");
    need(d.discount_status === "pending", 400, "Bekleyen indirim talebi yok.");
    const approve = !!body.approve;
    const nextDisc = approve ? clampInt(body.approvedPct ?? d.discount_requested_pct, 0, 50, d.discount_requested_pct) : d.discount_pct;
    const fin = computeDealFinancials({ listPrice: d.list_price, discountPct: nextDisc, vatRate: d.vat_rate, depositPct: d.deposit_pct });
    q(`UPDATE field_deals SET discount_pct=?, discount_status=?, net_price=?, vat_amount=?, total_amount=?, deposit_amount=?, balance_amount=?, updated=? WHERE id=?`)
      .run(nextDisc, approve ? "approved" : "rejected", fin.netPrice, fin.vatAmount, fin.totalAmount, fin.depositAmount,
        Math.max(0, fin.totalAmount - (d.deposit_paid || 0) - (d.balance_paid || 0)), nowSql(), d.id);
    q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text) VALUES(?,?,?,?,?)")
      .run(d.id, d.rep_id, "hq", "internal", approve ? `Merkez %${nextDisc} indirimi onayladı. Yeni toplam: ${tl(fin.totalAmount)}.` : `Merkez %${d.discount_requested_pct} indirim talebini reddetti.`);
    addEvent(d.id, d.rep_id, user, approve ? "discount_approved" : "discount_rejected", `Merkez indirim kararı: ${approve ? "%" + nextDisc + " onaylandı" : "reddedildi"}`);
    return { deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id)) };
  });

  // Merkez tamamlanan canlı ürün adresini temsilcinin iPad'ine iter (Teslime Hazır)
  route("POST", "/api/admin/field/deals/:id/push-live", ({ user, params, body }) => {
    const d = q("SELECT * FROM field_deals WHERE id=?").get(params.id);
    need(d, 404, "Müşteri kaydı bulunamadı.");
    const review = reviewRow(d.id);
    if (review) {
      requireReview(d, review);
      need(d.deposit_paid >= d.deposit_amount, 409, "Ön ödeme doğrulanmadan teslim bağlantısı gönderilemez.");
    }
    const liveUrl = clip(body.liveUrl, 300);
    need(/^https?:\/\/[^\s]{4,}$/i.test(liveUrl), 400, "Geçerli bir canlı adres (https://...) girin.");
    const nextStage = ["tamamlandi", "teslim_edildi"].includes(d.stage) ? d.stage : "teslim_hazir";
    q("UPDATE field_deals SET live_url=?, stage=?, updated=? WHERE id=?").run(liveUrl, nextStage, nowSql(), d.id);
    if (d.order_id) {
      try { q("UPDATE orders SET live_url=?, status='Teslime hazır', updated=? WHERE id=?").run(liveUrl, nowSql(), d.order_id); } catch {}
    }
    q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text) VALUES(?,?,?,?,?)")
      .run(d.id, d.rep_id, "hq", "shared", `Projenin canlı sürümü hazırlandı: ${liveUrl}. Müşteriyle inceleyip dijital teslim onayını alabilirsiniz.`);
    addEvent(d.id, d.rep_id, user, "live_pushed", `Merkez canlı ürün adresini sahaya aktardı · ${d.customer_name}`);
    return { deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id), { showCosts: true }) };
  });

  // Merkez kesin tahsilat onayı (Ön Ödeme veya Bakiye)
  route("POST", "/api/admin/field/payments/:pid/confirm", ({ user, params, body }) => {
    const res = confirmPaymentInternal(params.pid, {
      reference: clip(body.reference, 120),
      confirmedBy: user?.name || "Yönetici",
    });
    return { ok: true, alreadyPaid: res.alreadyPaid, payment: paymentView(res.payment, false), deal: dealDetail(res.deal, { showCosts: true }) };
  });

  // Hatalı ödemeyi silmeden iptal (void) et
  route("POST", "/api/admin/field/payments/:pid/void", ({ user, params, body }) => tx(() => {
    const p = q("SELECT * FROM field_payments WHERE id=?").get(params.pid);
    need(p, 404, "Ödeme kaydı bulunamadı.");
    need(p.status !== "void", 409, "Bu ödeme zaten iptal edilmiş.");
    need(!paymentBinding(p.id) || (p.status === "pending" && !p.stripe_session), 409, "Bildirilen deneme tahsilatı iptal edilemez.");
    const reason = clip(body.reason, 200) || "Merkez iptali";
    const wasPaid = p.status === "paid";
    q("UPDATE field_payments SET status='void', note=? WHERE id=?").run(`${p.note ? p.note + " · " : ""}İptal: ${reason}`, p.id);
    if (wasPaid) {
      const d = q("SELECT * FROM field_deals WHERE id=?").get(p.deal_id);
      if (d) {
        if (p.kind === "deposit") {
          q("UPDATE field_deals SET deposit_paid=MAX(0, deposit_paid-?), updated=? WHERE id=?").run(p.amount, nowSql(), d.id);
        } else {
          q("UPDATE field_deals SET balance_paid=MAX(0, balance_paid-?), updated=? WHERE id=?").run(p.amount, nowSql(), d.id);
        }
      }
    }
    addEvent(p.deal_id, null, user, "payment_voided", `Ödeme iptal edildi: ${p.id} · ${tl(p.amount)}`);
    return { ok: true };
  }));

  // Fatura iptali (silinmez, void olur)
  route("POST", "/api/admin/field/invoices/:id/void", ({ user, params, body }) => {
    const inv = q("SELECT * FROM field_invoices WHERE id=?").get(params.id);
    need(inv, 404, "Fatura bulunamadı.");
    need(inv.status !== "void", 409, "Bu fatura zaten iptal.");
    const reason = clip(body.reason, 200) || "Merkez tarafından iptal edildi";
    q("UPDATE field_invoices SET status='void', voided_at=?, void_reason=? WHERE id=?").run(nowSql(), reason, inv.id);
    addEvent(inv.deal_id, null, user, "invoice_voided", `Fatura iptal edildi: ${inv.invoice_no}`);
    return { ok: true };
  });

  route("PUT", "/api/admin/field/settings", ({ user, body }) => {
    const cur = readSettings();
    const next = { ...cur };
    if (body.maxReps != null) next.maxReps = clampInt(body.maxReps, 1, 100, cur.maxReps);
    if (body.defaultDepositPct != null) next.defaultDepositPct = clampInt(body.defaultDepositPct, 10, 100, cur.defaultDepositPct);
    if (body.defaultVatRate != null) next.defaultVatRate = clampInt(body.defaultVatRate, 0, 30, cur.defaultVatRate);
    if (body.defaultMaxDiscountPct != null) next.defaultMaxDiscountPct = clampInt(body.defaultMaxDiscountPct, 0, 50, cur.defaultMaxDiscountPct);
    if (body.defaultCommissionPct != null) next.defaultCommissionPct = clampInt(body.defaultCommissionPct, 0, 50, cur.defaultCommissionPct);
    if (["net_price", "profit", "gross_total"].includes(body.commissionBase)) next.commissionBase = body.commissionBase;
    if (body.defaultDemoBudgetKurus != null) next.defaultDemoBudgetKurus = clampInt(body.defaultDemoBudgetKurus, 200, 50000, cur.defaultDemoBudgetKurus);
    if (body.defaultDemoOpsLimit != null) next.defaultDemoOpsLimit = clampInt(body.defaultDemoOpsLimit, 1, 50, cur.defaultDemoOpsLimit);
    if (body.managerApprovalLimitKurus != null) next.managerApprovalLimitKurus = clampInt(body.managerApprovalLimitKurus, 100000, 500000000, cur.managerApprovalLimitKurus);
    if (body.defaultVisitCostKurus != null) next.defaultVisitCostKurus = clampInt(body.defaultVisitCostKurus, 0, 50000000, cur.defaultVisitCostKurus);
    for (const k of ["companyTitle", "taxOffice", "taxNo", "companyAddress"]) {
      if (body[k] !== undefined) next[k] = clip(body[k], 200);
    }
    if (Array.isArray(body.packs) && body.packs.length >= 1 && body.packs.length <= 12) {
      next.packs = body.packs.map((p, i) => {
        const price = Math.round(Number(p.priceTl ?? (p.price / 100)) * 100);
        need(Number.isFinite(price) && price >= 10000 && price <= 500000000, 400, "Paket tutarı 100 ₺ ile 5.000.000 ₺ arası olmalı.");
        return {
          id: clip(p.id, 30).replace(/[^a-z0-9_-]/gi, "") || `pack-${i + 1}`,
          title: clip(p.title, 80) || `Paket ${i + 1}`,
          kind: TARGET_KINDS[p.kind] ? p.kind : "site",
          price,
          depositPct: clampInt(p.depositPct ?? next.defaultDepositPct, 10, 100, next.defaultDepositPct),
          summary: clip(p.summary, 180),
        };
      });
    }
    if (Array.isArray(body.teams) && body.teams.length >= 1 && body.teams.length <= 24) {
      next.teams = body.teams.map((t, i) => ({
        id: clip(t.id, 40).toLowerCase().replace(/[^a-z0-9_-]/g, "") || `ekip-${i + 1}`,
        name: clip(t.name, 80) || `Ekip ${i + 1}`,
      }));
    }
    writeSettings(next);
    addEvent(null, null, user, "settings_updated", "Saha operasyon ayarları güncellendi.");
    return { ok: true, settings: readSettings() };
  });

  // ==================== MÜŞTERİ QR ÖDEME, CANLI DEMO & FATURA SAYFALARI (Public Tokenized) ====================

  const publicHtml = (res, code, body) => {
    res.writeHead(code, {
      "Content-Type": "text/html; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; form-action 'self'",
    });
    res.end(body);
    return null;
  };

  // Müşteri telefonundan QR okutarak canlı demoyu açma (iç maliyet, yönetici notu ve temsilci bilgisi kesinlikle yoktur)
  route("GET", "/api/field/demo/:token", ({ params, res }) => {
    const token = String(params.token || "");
    const d = /^[a-f0-9]{24,64}$/i.test(token) ? q("SELECT customer_name, demo_html, demo_title, demo_version FROM field_deals WHERE public_token=?").get(token) : null;
    if (!d || !d.demo_html) {
      return publicHtml(res, 404, `<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Canlı Demo Hazırlanıyor</title><body style="font-family:system-ui;max-width:480px;margin:48px auto;padding:0 18px"><h1>Canlı demo henüz hazırlanıyor</h1><p>Temsilciniz demoyu oluşturduğunda bu sayfayı yenileyerek telefonunuzdan hemen deneyebilirsiniz.</p></body></html>`);
    }
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "SAMEORIGIN",
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: https:; font-src data: https:; connect-src 'none'; form-action 'none'",
    });
    res.end(d.demo_html);
    return null;
  });

  const payByToken = (token) => (/^[a-f0-9]{32}$/.test(String(token || "")) ? q("SELECT * FROM field_payments WHERE qr_token=?").get(token) : null);

  route("GET", "/api/field/pay/:token", ({ params, res }) => {
    const p = payByToken(params.token);
    if (!p) return publicHtml(res, 404, `<!doctype html><meta charset="utf-8"><title>Geçersiz Bağlantı</title><body style="font-family:system-ui;max-width:480px;margin:48px auto;padding:0 18px"><h1>Ödeme bağlantısı bulunamadı</h1><p>Lütfen saha temsilcinizden güncel QR kodu isteyin.</p></body>`);
    const d = q("SELECT * FROM field_deals WHERE id=?").get(p.deal_id);
    const review = reviewRow(p.deal_id);
    if (review) {
      if (p.status === "void") return publicHtml(res, 409, "<h1>Bu deneme bağlantısı geçerli değil</h1>");
      try { requireReview(d, review, p); } catch { return publicHtml(res, 409, "<h1>Bu deneme bağlantısı geçerli değil</h1>"); }
      const kind = p.kind === "deposit" ? "Ön Ödeme" : "Bakiye";
      return publicHtml(res, 200, `<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Deneme tahsilatı</title><h1>${esc(d.customer_name)} · ${kind}</h1><p>${tl(p.amount)} · Gerçek ödeme alınmaz.</p></html>`);
    }
    const settings = readSettings();
    const hv = billing?.havale ? billing.havale() : null;
    const card = billing?.cardOn ? billing.cardOn() : false;
    const stageText = p.kind === "deposit" ? "Ön Ödeme (Başlangıç Kaporası)" : "Teslimat Sonrası Bakiye Ödemesi";
    const done = p.status === "paid";
    const notified = p.status === "notified";

    return publicHtml(res, 200, `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(settings.companyTitle)} · ${esc(stageText)}</title>
<style>
  body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Inter","Segoe UI",sans-serif;background:#f8fafc;color:#0f172a;padding:24px 16px}
  .card{max-width:480px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:24px;box-shadow:0 8px 28px rgba(15,23,42,.06)}
  .top{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e2e8f0;padding-bottom:14px;margin-bottom:16px}
  .badge{font-size:12px;font-weight:700;padding:4px 10px;border-radius:99px;background:#eff6ff;color:#1d4ed8}
  .badge.ok{background:#ecfdf5;color:#047857}
  .amt{font-size:32px;font-weight:800;letter-spacing:-.03em;margin:8px 0 4px}
  .sub{color:#475569;font-size:14px;margin:0 0 18px}
  .box{background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px;margin:14px 0;font-size:14px}
  .row{display:flex;justify-content:space-between;gap:12px;margin:6px 0}
  .btn{width:100%;border:0;background:#0f172a;color:#fff;padding:14px 16px;border-radius:10px;font:600 15px inherit;cursor:pointer;margin-top:10px}
  .btn.sec{background:#fff;color:#0f172a;border:1px solid #cbd5e1}
  .mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:700}
</style></head><body>
<div class="card">
  <div class="top"><strong>${esc(settings.companyTitle)}</strong><span class="badge ${done ? "ok" : ""}">${done ? "Ödendi ✓" : notified ? "Onay Bekliyor" : "QR Ödeme"}</span></div>
  <div style="font-size:13px;color:#64748b">${esc(stageText)}</div>
  <div class="amt">${esc(tl(p.amount))}</div>
  <p class="sub">${esc(d?.customer_name || "")} · ${esc(d?.package_title || "Dijital Çözüm")}</p>
  <div class="box">
    <div class="row"><span>Toplam Proje Tutarı (KDV dahil)</span><b>${esc(tl(d?.total_amount || 0))}</b></div>
    <div class="row"><span>Referans Kodu</span><span class="mono">${esc(p.reference)}</span></div>
  </div>
  ${done ? `<div class="box" style="background:#ecfdf5;border-color:#a7f3d0;color:#065f46"><b>Ödemeniz onaylandı.</b> Teşekkür ederiz; işleminiz anında merkeze ve saha temsilcinize iletildi.</div>`
    : notified ? `<div class="box" style="background:#fffbeb;border-color:#fde68a;color:#92400e"><b>Ödeme bildiriminiz alındı.</b> Merkez finans ekibi kontrol edip saniyeler içinde onaylayacaktır.</div>`
    : `
      ${card ? `<form method="post" action="${esc(cfg.api)}/api/field/pay/${p.qr_token}/checkout"><input type="hidden" name="method" value="stripe"><button class="btn" type="submit">Kredi / Banka Kartı ile Hemen Öde</button></form>` : ""}
      <div class="box">
        <b>FAST / Havale / EFT ile Anında Ödeme</b>
        ${hv ? `<div class="row" style="margin-top:10px"><span>IBAN</span><span class="mono" id="iban">${esc(hv.iban)}</span></div>
          <div class="row"><span>Alıcı</span><span>${esc(hv.name)}</span></div>
          <div class="row"><span>Banka</span><span>${esc(hv.bank)}</span></div>
          <div class="row"><span>Açıklama</span><span class="mono">${esc(p.reference)}</span></div>
          <button type="button" class="btn sec" onclick="navigator.clipboard&&navigator.clipboard.writeText(document.getElementById('iban').textContent);this.textContent='IBAN Kopyalandı ✓'">IBAN'ı Kopyala</button>`
          : `<p style="margin:8px 0 0;color:#64748b">Banka IBAN bilgisi Merkez ayarlarından eklendiğinde burada görünür.</p>`}
        <form method="post" action="${esc(cfg.api)}/api/field/pay/${p.qr_token}/checkout">
          <input type="hidden" name="method" value="havale">
          <button class="btn ${card ? "sec" : ""}" type="submit">FAST / Havale Ödemesini Yaptım · Bildir</button>
        </form>
      </div>
    `}
</div></body></html>`);
  });

  route("POST", "/api/field/pay/:token/checkout", async ({ params, body, res }) => {
    const p = payByToken(params.token);
    if (!p) return publicHtml(res, 404, "<h1>Ödeme bağlantısı bulunamadı</h1>");
    const d = q("SELECT * FROM field_deals WHERE id=?").get(p.deal_id);
    if (reviewRow(p.deal_id)) return publicHtml(res, 409, "<h1>Bu Dev bağlantısı gerçek ödeme kabul etmez</h1>");
    if (p.status === "paid") {
      res.writeHead(303, { Location: `${cfg.api}/api/field/pay/${p.qr_token}` });
      res.end(); return null;
    }
    if (body.method === "stripe" && billing?.cardOn && billing.cardOn()) {
      const ses = await billing.stripe("POST", "/checkout/sessions", {
        mode: "payment",
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": "try",
        "line_items[0][price_data][unit_amount]": String(p.amount),
        "line_items[0][price_data][product_data][name]": `${d?.customer_name || "Gitmapp"} · ${p.kind === "deposit" ? "Ön Ödeme" : "Bakiye"}`,
        "metadata[field_payment_id]": p.id,
        ...(d?.email ? { customer_email: d.email } : {}),
        success_url: `${cfg.api}/api/field/pay/${p.qr_token}/done`,
        cancel_url: `${cfg.api}/api/field/pay/${p.qr_token}`,
        locale: "tr",
      });
      q("UPDATE field_payments SET method='stripe', stripe_session=? WHERE id=?").run(ses.id, p.id);
      res.writeHead(303, { Location: ses.url });
      res.end(); return null;
    }
    q("UPDATE field_payments SET method='havale', status='notified' WHERE id=? AND status='pending'").run(p.id);
    addEvent(p.deal_id, d?.rep_id, null, "customer_notified", `Müşteri QR üzerinden FAST/Havale bildirdi: ${tl(p.amount)}`);
    res.writeHead(303, { Location: `${cfg.api}/api/field/pay/${p.qr_token}` });
    res.end(); return null;
  });

  route("GET", "/api/field/pay/:token/done", async ({ params, res }) => {
    const p = payByToken(params.token);
    if (!p) return publicHtml(res, 404, "<h1>Ödeme bulunamadı</h1>");
    if (!reviewRow(p.deal_id) && p.status !== "paid" && p.stripe_session && billing?.stripe) {
      try {
        const s = await billing.stripe("GET", "/checkout/sessions/" + encodeURIComponent(p.stripe_session));
        if (s.payment_status === "paid") {
          confirmPaymentInternal(p.id, { reference: s.payment_intent || s.id, confirmedBy: "Stripe", stripeIntent: s.payment_intent || null });
        }
      } catch {}
    }
    res.writeHead(303, { Location: `${cfg.api}/api/field/pay/${p.qr_token}` });
    res.end(); return null;
  });

  // Resmi Yazdırılabilir Fatura & e-Arşiv JSON
  route("GET", "/api/field/invoice/:token", ({ params, url, res }) => {
    const inv = /^[a-f0-9]{32}$/.test(String(params.token || ""))
      ? q("SELECT * FROM field_invoices WHERE public_token=?").get(params.token)
      : null;
    need(inv, 404, "Fatura bulunamadı.");
    const settings = readSettings();
    const view = invoiceView(inv);
    const sandbox = Boolean(reviewRow(inv.deal_id));
    if (url.searchParams.get("format") === "json") {
      return {
        schema: "gitmapp-ubl-tr-ready-v1",
        ...(sandbox ? { sandbox: true } : {}),
        supplier: { title: settings.companyTitle, taxOffice: settings.taxOffice, taxNo: settings.taxNo, address: settings.companyAddress },
        invoice: view,
      };
    }
    return publicHtml(res, 200, `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${sandbox ? "Deneme faturası" : "Fatura"} ${esc(inv.invoice_no)}</title>
<style>
  body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Inter","Segoe UI",sans-serif;background:#f1f5f9;color:#0f172a;padding:24px 16px}
  .sheet{max-width:760px;margin:0 auto;background:#fff;border:1px solid #cbd5e1;border-radius:14px;padding:32px}
  .head{display:flex;justify-content:space-between;gap:20px;border-bottom:2px solid #0f172a;padding-bottom:18px;margin-bottom:22px}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:22px;font-size:14px}
  table{width:100%;border-collapse:collapse;margin:18px 0;font-size:14px}
  th,td{padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:left}
  th:last-child,td:last-child{text-align:right}
  .totals{max-width:340px;margin-left:auto;font-size:14px}
  .totals div{display:flex;justify-content:space-between;padding:6px 0}
  .totals .grand{border-top:2px solid #0f172a;margin-top:6px;padding-top:10px;font-size:18px;font-weight:800}
  .actions{margin-top:24px;display:flex;gap:10px;justify-content:flex-end}
  .btn{border:1px solid #0f172a;background:#0f172a;color:#fff;padding:10px 16px;border-radius:8px;font:600 14px inherit;cursor:pointer;text-decoration:none}
  .btn.g{background:#fff;color:#0f172a}
  @media print{body{background:#fff;padding:0}.sheet{border:0;border-radius:0}.actions{display:none}}
</style></head><body>
<div class="sheet">
  ${sandbox ? "<p><strong>Deneme belgesi</strong></p>" : ""}
  <div class="head">
    <div><h1 style="margin:0;font-size:22px">${esc(settings.companyTitle)}</h1><div style="font-size:13px;color:#475569">${esc(settings.taxOffice)}${settings.taxNo ? " · VKN: " + esc(settings.taxNo) : ""}<br>${esc(settings.companyAddress)}</div></div>
    <div style="text-align:right"><div style="font-size:12px;color:#64748b">FATURA NO</div><strong style="font-size:20px">${esc(inv.invoice_no)}</strong><div style="font-size:13px;color:#475569">${esc(inv.issued_at)} · ${inv.status === "paid" ? "ÖDENDİ" : inv.status === "void" ? "İPTAL" : "AÇIK"}</div></div>
  </div>
  <div class="grid">
    <div><div style="font-size:12px;color:#64748b;font-weight:700">ALICI / MÜŞTERİ</div><b>${esc(inv.customer_title)}</b><div>${esc(inv.tax_office)} · VKN/TCKN: ${esc(inv.tax_no)}</div><div>${esc(inv.address)}</div><div>${esc(inv.email)}</div></div>
    <div style="text-align:right"><div style="font-size:12px;color:#64748b;font-weight:700">BELGE DURUMU</div><div>Saha Dosya No: <b>${esc(inv.deal_id)}</b></div><div>Düzenleyen: ${esc(inv.issued_by)}</div></div>
  </div>
  <table>
    <thead><tr><th>Hizmet / Ürün Açıklaması</th><th>Adet</th><th>KDV</th><th>Tutar</th></tr></thead>
    <tbody>${view.items.map((it) => `<tr><td>${esc(it.description)}</td><td>${it.quantity}</td><td>%${it.vatRate}</td><td>${esc(tl(it.unitPrice))}</td></tr>`).join("")}</tbody>
  </table>
  <div class="totals">
    <div><span>Ara Toplam</span><b>${esc(tl(inv.subtotal))}</b></div>
    <div><span>KDV (%${inv.vat_rate})</span><b>${esc(tl(inv.vat_amount))}</b></div>
    <div><span>Genel Toplam</span><b>${esc(tl(inv.grand_total))}</b></div>
    <div><span>Mahsup Edilen Ön Ödeme</span><b>− ${esc(tl(inv.deposit_deducted))}</b></div>
    <div class="grand"><span>Kalan Ödenecek Bakiye</span><span>${esc(tl(inv.balance_due))}</span></div>
  </div>
  <div class="actions">
    <a class="btn g" href="${esc(cfg.api)}/api/field/invoice/${inv.public_token}?format=json">e-Arşiv JSON</a>
    <button class="btn" type="button" onclick="window.print()">Yazdır / PDF Kaydet</button>
  </div>
</div></body></html>`);
  });

  return { isFieldRep, repInfo, confirmPaymentInternal };
}
