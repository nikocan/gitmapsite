// Saha Satış, Canlı Dot Demo, Merkez Senkron, İki Aşamalı QR Ödeme ve Faturalandırma (v6.95.0)
// Kurallar (CLAUDE.md & server/CLAUDE.md):
// - Tüm tutarlar tamsayı kuruş (TRY) saklanır; ödeme ve fatura kayıtları silinmez, yalnızca iptal (void) edilir.
// - Kesin tahsilat onayı yalnız doğrulanmış Stripe ödemesi veya Merkez yöneticisi (/api/admin/field/*) tarafından yapılır.
// - Günlüklere (field_events / coreLog) müşteri telefonu, e-postası veya VKN/TCKN yazılmaz.
import crypto from "node:crypto";
import { renderQrSvg } from "./qr-svg.mjs";
import { SECTORS } from "./outreach.mjs";

export const FIELD_STAGES = Object.freeze({
  kesif: "Keşif ve görüşme",
  demo: "Canlı Dot & demo",
  teklif: "Teklif ve ön ödeme",
  on_odeme_alindi: "Ön ödeme alındı · üretimde",
  teslim_hazir: "Teslime hazır",
  teslim_edildi: "Teslim edildi · faturalandı",
  tamamlandi: "Tamamlandı · tahsil edildi",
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
  companyTitle: "Gitmapp Teknoloji A.Ş.",
  taxOffice: "Kadıköy Vergi Dairesi",
  taxNo: "",
  companyAddress: "İstanbul, Türkiye",
  packs: null,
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

export function buildInstantFieldDemo(deal, extraNote = "") {
  const name = esc(deal.customer_name || "Markanız");
  const sectorObj = SECTORS.find((s) => s.id === deal.sector);
  const sectorLabel = esc(sectorObj?.ad || deal.sector || "Kurumsal Hizmet");
  const kindLabel = esc(TARGET_KINDS[deal.target_kind] || "Dijital Çözüm");
  const accent = /^#[0-9a-f]{3,6}$/i.test(deal.brand_colors || "") ? deal.brand_colors : "#0f4c81";
  const briefText = esc((extraNote || deal.brief || sectorObj?.app || "Hızlı randevu, kurumsal vitrin ve anlık müşteri iletişimi.").slice(0, 360));
  const features = [
    ["Anlık Randevu & Talep", "Müşterileriniz 30 saniyede tarih seçip doğrudan onaylı talep oluşturur."],
    ["Mobil & iPad Öncelikli", "Telefon, tablet ve masaüstünde kesintisiz, hızlı ve kurumsal deneyim."],
    ["Canlı Bildirim & Takip", "Gelen sipariş ve talepler anında ekibinize ve yönetim paneline düşer."],
    ["Güvenli Bulut Yayını", "Özel alan adı, otomatik SSL sertifikası ve kesintisiz sunucu altyapısı."],
  ];
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${name} · Canlı Demo</title>
<style>
  :root{--accent:${accent};--bg:#f8fafc;--surface:#ffffff;--ink:#0f172a;--muted:#475569;--line:#e2e8f0}
  *{box-sizing:border-box}body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Inter","Segoe UI",sans-serif;background:var(--bg);color:var(--ink);line-height:1.55}
  header{position:sticky;top:0;z-index:10;background:rgba(255,255,255,.94);backdrop-filter:blur(10px);border-bottom:1px solid var(--line);padding:14px 24px;display:flex;align-items:center;justify-content:space-between;gap:16px}
  .brand{display:flex;align-items:center;gap:10px;font-weight:700;font-size:17px;letter-spacing:-.02em}
  .mark{width:34px;height:34px;border-radius:10px;background:var(--accent);color:#fff;display:grid;place-items:center;font-weight:800}
  nav{display:flex;gap:8px;flex-wrap:wrap}
  nav button{border:1px solid transparent;background:transparent;color:var(--muted);padding:8px 14px;border-radius:8px;font:600 14px inherit;cursor:pointer}
  nav button.on,nav button:hover{background:#f1f5f9;color:var(--ink)}
  .hero{max-width:1040px;margin:28px auto;padding:36px 28px;background:var(--surface);border:1px solid var(--line);border-radius:18px;display:grid;grid-template-columns:1.25fr .95fr;gap:28px;align-items:center}
  .pill{display:inline-block;padding:5px 12px;border-radius:99px;background:#eff6ff;color:var(--accent);font:600 12px inherit;letter-spacing:.02em;text-transform:uppercase}
  h1{margin:12px 0 10px;font-size:clamp(26px,4vw,38px);line-height:1.15;letter-spacing:-.03em}
  p.lead{color:var(--muted);font-size:16px;margin:0 0 22px}
  .cta{display:flex;gap:10px;flex-wrap:wrap}
  .btn{border:0;background:var(--accent);color:#fff;padding:12px 20px;border-radius:10px;font:600 15px inherit;cursor:pointer}
  .btn.ghost{background:#fff;color:var(--ink);border:1px solid var(--line)}
  .panel{background:#f8fafc;border:1px solid var(--line);border-radius:14px;padding:18px}
  .panel h3{margin:0 0 12px;font-size:15px}
  .field{display:flex;flex-direction:column;gap:5px;margin-bottom:10px}
  .field label{font-size:12px;font-weight:600;color:var(--muted)}
  .field input,.field select{padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;font:14px inherit;background:#fff}
  .grid{max-width:1040px;margin:0 auto 36px;padding:0 16px;display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px}
  .card{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:20px}
  .card h4{margin:0 0 6px;font-size:16px}
  .card p{margin:0;color:var(--muted);font-size:14px}
  .ok{margin-top:10px;padding:10px 12px;border-radius:8px;background:#ecfdf5;color:#065f46;font:600 13px inherit;display:none}
  footer{text-align:center;padding:24px;color:var(--muted);font-size:13px;border-top:1px solid var(--line);background:#fff}
  @media(max-width:760px){.hero{grid-template-columns:1fr;margin:16px}}
</style>
</head>
<body>
<header>
  <div class="brand"><span class="mark">${name.slice(0, 1).toUpperCase()}</span><span>${name}</span></div>
  <nav aria-label="Demo gezinme">
    <button class="on" type="button" onclick="showTab('genel',this)">Genel Bakış</button>
    <button type="button" onclick="showTab('hizmetler',this)">Hizmetler</button>
    <button type="button" onclick="showTab('randevu',this)">Hızlı Talep</button>
  </nav>
</header>
<main>
  <section class="hero" id="sec-genel">
    <div>
      <span class="pill">${sectorLabel} · ${kindLabel}</span>
      <h1>${name} için özel dijital deneyim</h1>
      <p class="lead">${briefText}</p>
      <div class="cta">
        <button class="btn" type="button" onclick="document.getElementById('demo-name').focus()">Hemen Randevu / Teklif Al</button>
        <button class="btn ghost" type="button" onclick="showTab('hizmetler')">Özellikleri İncele</button>
      </div>
    </div>
    <div class="panel" id="sec-randevu">
      <h3>Canlı Müşteri Talep Formu (Etkileşimli)</h3>
      <form onsubmit="event.preventDefault();document.getElementById('demo-ok').style.display='block';">
        <div class="field"><label for="demo-name">Ad Soyad</label><input id="demo-name" required placeholder="Örn. Ayşe Yılmaz"></div>
        <div class="field"><label for="demo-srv">Hizmet Seçimi</label><select id="demo-srv"><option>${kindLabel}</option><option>Online Randevu & Bilgi</option><option>Hızlı Destek</option></select></div>
        <button class="btn" style="width:100%" type="submit">Talebi Gönder</button>
        <div class="ok" id="demo-ok">✓ Talebiniz ${name} ekibine iletildi. Canlı sürümde anlık bildirim düşer.</div>
      </form>
    </div>
  </section>
  <section class="grid" id="sec-hizmetler">
    ${features.map(([t, d]) => `<article class="card"><h4>${t}</h4><p>${d}</p></article>`).join("")}
  </section>
</main>
<footer>${name} · Dot Canlı Demo Önizlemesi · Gitmapp ile dakikalar içinde yayına hazır</footer>
<script>
function showTab(id, btn){
  if(btn){document.querySelectorAll('nav button').forEach(b=>b.classList.remove('on'));btn.classList.add('on');}
  var el=document.getElementById('sec-'+id); if(el) el.scrollIntoView({behavior:'smooth',block:'start'});
}
</script>
</body>
</html>`;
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
  db, route, need, HttpErr, rid, hashPw, isAdmin, billing, chat, aiReady = () => false, cfg, coreLog = () => {},
}) {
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
  `);

  const q = (sql) => db.prepare(sql);
  const tx = (fn) => {
    db.exec("BEGIN IMMEDIATE");
    try { const r = fn(); db.exec("COMMIT"); return r; }
    catch (e) { db.exec("ROLLBACK"); throw e; }
  };

  function readSettings() {
    const r = q("SELECT v FROM server_settings WHERE k='field_sales'").get();
    let parsed = {};
    try { parsed = r ? JSON.parse(r.v) : {}; } catch {}
    return { ...DEFAULT_SETTINGS, ...parsed, packs: Array.isArray(parsed.packs) && parsed.packs.length ? parsed.packs : [...DEFAULT_FIELD_PACKS] };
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
    const r = q("SELECT code, territory, max_discount_pct, active FROM field_reps WHERE user_id=?").get(user.id);
    if (!r || !r.active) return null;
    return { code: r.code, territory: r.territory, maxDiscountPct: r.max_discount_pct };
  }

  function requireFieldAccess(user) {
    need(user, 401, "Saha paneli için giriş yapın.");
    if (isAdmin(user)) {
      const existing = repRecord(user.id);
      return existing || { user_id: user.id, code: "MERKEZ", territory: "Genel Merkez", max_discount_pct: 50, commission_pct: 0, daily_demo_limit: 999, active: 1, status: "cevrimici", email: user.email, name: user.name || "Yönetici" };
    }
    const r = repRecord(user.id);
    need(r && r.active, 403, "Bu hesap aktif bir saha temsilcisi değil. Merkez yöneticinizden yetki isteyin.");
    return r;
  }

  function addEvent(dealId, repId, user, kind, summary) {
    const actorRole = isAdmin(user) ? "admin" : user ? "rep" : "system";
    q("INSERT INTO field_events(deal_id, rep_id, actor_id, actor_role, kind, summary) VALUES(?,?,?,?,?,?)")
      .run(dealId || null, repId || null, user?.id || null, actorRole, kind, clip(summary, 280));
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
    const totalCost = costs ? costsKeys.reduce((n, k) => n + costs[k], 0) : null;
    return { key, revision: review.revision, accepted: review.accepted_key === key, approved, approvedAt: approved ? review.approved_at : null,
      ...(totalCost === null ? {} : { totalCost, profit: d.net_price - totalCost,
        margin: Math.round((d.net_price - totalCost) / d.net_price * 10000) / 100 }) };
  }
  function dealSummary(d) {
    const rep = q("SELECT r.code, r.territory, u.name FROM field_reps r JOIN users u ON u.id=r.user_id WHERE r.user_id=?").get(d.rep_id);
    const pendingPay = q("SELECT COUNT(*) n FROM field_payments WHERE deal_id=? AND status IN ('pending','notified')").get(d.id).n;
    const activeInv = q("SELECT invoice_no, status FROM field_invoices WHERE deal_id=? AND status!='void' ORDER BY issued_at DESC LIMIT 1").get(d.id);
    return {
      id: d.id, repId: d.rep_id, repCode: rep?.code || "MERKEZ", repName: rep?.name || "Yönetici", repTerritory: rep?.territory || "",
      customerName: d.customer_name, contactName: d.contact_name, sector: d.sector,
      sectorLabel: SECTORS.find((s) => s.id === d.sector)?.ad || d.sector,
      targetKind: d.target_kind, targetKindLabel: TARGET_KINDS[d.target_kind] || d.target_kind,
      stage: d.stage, stageLabel: FIELD_STAGES[d.stage] || d.stage,
      packageId: d.package_id, packageTitle: d.package_title,
      totalAmount: d.total_amount, depositAmount: d.deposit_amount, depositPaid: d.deposit_paid,
      balanceAmount: Math.max(0, d.total_amount - d.deposit_paid - d.balance_paid), balancePaid: d.balance_paid,
      discountPct: d.discount_pct, discountStatus: d.discount_status, discountRequestedPct: d.discount_requested_pct,
      hasDemo: !!d.demo_html, demoVersion: d.demo_version, liveUrl: d.live_url, orderId: d.order_id,
      invoiceNo: activeInv?.invoice_no || null, invoiceStatus: activeInv?.status || null, pendingPayments: pendingPay,
      created: d.created, updated: d.updated,
    };
  }

  function dealDetail(d, { includeInternal = true, showCosts = false } = {}) {
    const payments = q("SELECT * FROM field_payments WHERE deal_id=? ORDER BY created DESC").all(d.id).map((p, idx) => paymentView(p, idx < 2 && ["pending", "notified"].includes(p.status)));
    const invoices = q("SELECT * FROM field_invoices WHERE deal_id=? ORDER BY issued_at DESC").all(d.id).map(invoiceView);
    const msgSql = includeInternal
      ? "SELECT * FROM field_messages WHERE deal_id=? ORDER BY id ASC LIMIT 120"
      : "SELECT * FROM field_messages WHERE deal_id=? AND visibility='shared' ORDER BY id ASC LIMIT 120";
    const messages = q(msgSql).all(d.id).map((m) => ({
      id: m.id, senderRole: m.sender_role, visibility: m.visibility, text: m.text, created: m.created,
      meta: (() => { try { return JSON.parse(m.meta_json || "{}"); } catch { return {}; } })(),
    }));
    const events = includeInternal
      ? q("SELECT id, actor_role, kind, summary, created FROM field_events WHERE deal_id=? ORDER BY id DESC LIMIT 40").all(d.id)
      : [];
    let checklist = [];
    try { checklist = JSON.parse(d.delivery_checklist || "[]"); } catch {}
    const quoteReview = reviewView(d, showCosts);
    return {
      ...dealSummary(d),
      phone: d.phone, email: d.email, brief: d.brief, brandColors: d.brand_colors,
      listPrice: d.list_price, netPrice: d.net_price, vatRate: d.vat_rate, vatAmount: d.vat_amount, depositPct: d.deposit_pct,
      demoHtml: d.demo_html, demoTitle: d.demo_title,
      deliveryCode: includeInternal ? d.delivery_code : undefined,
      deliverySignedBy: d.delivery_signed_by, deliverySignedAt: d.delivery_signed_at, deliveryChecklist: checklist,
      payments, invoices, messages, events,
      quoteReview,
      havale: !quoteReview && billing?.havale ? billing.havale() : null,
      cardOn: !quoteReview && billing?.cardOn ? billing.cardOn() : false,
    };
  }

  // Ön ödeme veya bakiye kesinleştiğinde atomik güncelleme + Sipariş & Portföy senkronu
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
      q("UPDATE field_payments SET status='paid', paid_at=?, confirmed_by=?, reference=COALESCE(NULLIF(?,''), reference), stripe_intent=COALESCE(?, stripe_intent) WHERE id=? AND status IN ('pending','notified')")
        .run(paidAt, clip(confirmedBy, 80), clip(reference, 120), stripeIntent || null, p.id);

      let orderId = d.order_id;
      let portfolioId = d.portfolio_customer_id;

      if (p.kind === "deposit") {
        const newDepPaid = (d.deposit_paid || 0) + p.amount;
        const nextStage = ["kesif", "demo", "teklif"].includes(d.stage) ? "on_odeme_alindi" : d.stage;
        // İlk ön ödemede Siparişler (orders) tablosuna otomatik aktar
        if (!orderId) {
          orderId = "SH" + crypto.randomBytes(4).toString("hex").toUpperCase();
          try {
            q("INSERT INTO orders(id, user_id, status, data, customer_name, phone, email, brand, total) VALUES(?,?,?,?,?,?,?,?,?)")
              .run(orderId, d.rep_id, "Ön ödeme alındı · yapımda", JSON.stringify({
                kaynak: "Saha Satış", dealId: d.id, paket: d.package_title, sektor: d.sector, hedef: d.target_kind,
                toplamKurus: d.total_amount, onOdemeKurus: newDepPaid,
              }), d.customer_name, d.phone || "", d.email || "", d.customer_name, Math.round(d.total_amount / 100));
          } catch (error) {
            if (review) throw error;
          }
        }
        q("UPDATE field_deals SET deposit_paid=?, stage=?, order_id=?, updated=? WHERE id=?")
          .run(newDepPaid, nextStage, orderId, paidAt, d.id);
        q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text) VALUES(?,?,?,?,?)")
          .run(d.id, d.rep_id, "dot", "shared", `Ön ödeme (${tl(p.amount)}) onaylandı. Projeniz üretim hattına alındı${orderId ? " · Sipariş #" + orderId : ""}.`);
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

  route("GET", "/api/field/me", ({ user }) => {
    const rep = requireFieldAccess(user);
    const settings = readSettings();
    const myDeals = q("SELECT stage, total_amount, deposit_paid, balance_paid, discount_status FROM field_deals WHERE rep_id=? AND stage!='iptal'").all(user.id);
    const stats = {
      activeDeals: myDeals.filter((x) => x.stage !== "tamamlandi").length,
      completedDeals: myDeals.filter((x) => x.stage === "tamamlandi").length,
      pipelineTotal: myDeals.filter((x) => x.stage !== "tamamlandi").reduce((s, x) => s + (x.total_amount || 0), 0),
      collectedTotal: myDeals.reduce((s, x) => s + (x.deposit_paid || 0) + (x.balance_paid || 0), 0),
      pendingDiscounts: myDeals.filter((x) => x.discount_status === "pending").length,
    };
    return {
      rep: {
        userId: rep.user_id, code: rep.code, name: rep.name || user.name || "", email: rep.email || user.email,
        territory: rep.territory || "", maxDiscountPct: rep.max_discount_pct, commissionPct: rep.commission_pct,
        dailyDemoLimit: rep.daily_demo_limit, status: rep.status, activeDealId: rep.active_deal_id || null,
        isAdmin: isAdmin(user),
      },
      stats,
      packs: settings.packs,
      sectors: SECTORS.map((s) => ({ id: s.id, ad: s.ad, app: s.app, tpl: s.tpl })),
      targetKinds: TARGET_KINDS,
      stages: FIELD_STAGES,
      statuses: REP_STATUSES,
      defaults: { depositPct: settings.defaultDepositPct, vatRate: settings.defaultVatRate },
      havale: billing?.havale ? billing.havale() : null,
      cardOn: billing?.cardOn ? billing.cardOn() : false,
    };
  });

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
      .map(dealSummary);
    return { deals: rows };
  });

  route("POST", "/api/field/deals", ({ user, body }) => {
    const rep = requireFieldAccess(user);
    const settings = readSettings();
    const customerName = clip(body.customerName || body.customer_name, 140);
    need(customerName.length >= 2, 400, "İşletme veya müşteri adı en az 2 karakter olmalı.");
    const sector = SECTORS.some((s) => s.id === body.sector) ? body.sector : "restoran";
    const targetKind = TARGET_KINDS[body.targetKind || body.target_kind] ? (body.targetKind || body.target_kind) : "site";
    const pack = settings.packs.find((p) => p.id === body.packageId) || settings.packs.find((p) => p.kind === targetKind) || settings.packs[0];
    const fin = computeDealFinancials({
      listPrice: !quoteReviewOn && body.listPrice != null ? Math.round(Number(body.listPrice) * 100) : (pack?.price || 1490000),
      discountPct: 0,
      vatRate: settings.defaultVatRate,
      depositPct: body.depositPct ?? pack?.depositPct ?? settings.defaultDepositPct,
    });
    const id = "FD" + rid(8).toUpperCase();
    const deliveryCode = String(crypto.randomInt(100000, 999999));
    const publicToken = tok(16);
    const color = /^#[0-9a-f]{3,6}$/i.test(String(body.brandColors || "")) ? String(body.brandColors) : "#0f4c81";

    tx(() => {
      q(`INSERT INTO field_deals(
        id, rep_id, customer_name, contact_name, phone, email, sector, target_kind, brief, brand_colors,
        stage, package_id, package_title, list_price, discount_pct, discount_status, discount_requested_pct,
        net_price, vat_rate, vat_amount, total_amount, deposit_pct, deposit_amount, balance_amount,
        delivery_code, public_token, created, updated
      ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
        id, user.id, customerName, clip(body.contactName, 80), clip(body.phone, 40), clip(body.email, 120).toLowerCase(),
        sector, targetKind, clip(body.brief, 2000), color, "kesif", pack?.id || "", pack?.title || "Özel Paket",
        fin.listPrice, 0, "none", 0, fin.netPrice, fin.vatRate, fin.vatAmount, fin.totalAmount,
        fin.depositPct, fin.depositAmount, fin.balanceAmount, deliveryCode, publicToken, nowSql(), nowSql()
      );
      if (quoteReviewOn) q("INSERT INTO field_quote_review(deal_id) VALUES(?)").run(id);

      q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text) VALUES(?,?,?,?,?)")
        .run(id, user.id, "dot", "shared", `${customerName} görüşmesi hazır. Müşterinin isteklerini yazabilir veya konuşarak anında canlı demo oluşturabilirsin.`);
      addEvent(id, user.id, user, "deal_created", `Yeni saha görüşmesi açıldı: ${customerName} (${rep.code})`);
      try { q("UPDATE field_reps SET status='gorusmede', active_deal_id=?, last_seen=?, updated=? WHERE user_id=?").run(id, nowSql(), nowSql(), user.id); } catch {}
    });
    return { deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(id)) };
  });

  route("GET", "/api/field/deals/:id", ({ user, params }) => {
    requireFieldAccess(user);
    const d = ownDeal(user, params.id);
    return { deal: dealDetail(d, { includeInternal: true }) };
  });

  route("POST", "/api/field/deals/:id/quote-accept", ({ user, params, body }) => tx(() => {
    requireFieldAccess(user);
    const d = ownDeal(user, params.id);
    const review = reviewRow(d.id);
    need(review && d.stage !== "iptal" && d.deposit_amount >= 100, 409, "Bu dosyada kabul edilebilir bir teklif yok.");
    const key = quoteKey(d, review);
    need(body.key === key, 409, "Müşteri kabulünü güncel teklif için kaydedin.");
    if (review.accepted_key !== key) {
      q("UPDATE field_quote_review SET accepted_key=? WHERE deal_id=?").run(key, d.id);
      touchDeal(d.id);
      addEvent(d.id, d.rep_id, user, "quote_customer_acceptance_recorded", `Temsilci teklif v${review.revision} için müşteri kabulünü kaydetti.`);
    }
    return { deal: dealDetail(d) };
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
    const brief = body.brief !== undefined ? clip(body.brief, 2000) : d.brief;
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
        // Sınırı aşan indirim ayrı onaya gitmez: aynı teklif, tek merkez kararında değerlendirilir.
        discountPct = reqDisc;
        discountStatus = reqDisc > 0 ? "quote_review" : "none";
        discountRequestedPct = reqDisc;
      } else if (reqDisc <= rep.max_discount_pct || isAdmin(user)) {
        discountPct = reqDisc;
        discountStatus = reqDisc > 0 ? "approved" : "none";
        discountRequestedPct = reqDisc;
      } else {
        // Yetki tavanı aşıldı → Merkez onayına düşer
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
    if (body.stage && ["kesif", "demo", "teklif"].includes(body.stage) && ["kesif", "demo", "teklif"].includes(d.stage)) {
      stage = body.stage;
    }

    const after = { ...d, customer_name: customerName, sector, brief, brand_colors: brandColors, target_kind: targetKind,
      package_id: packageId, package_title: packageTitle, list_price: fin.listPrice, discount_pct: discountPct, deposit_pct: fin.depositPct };
    const changedQuote = review && quoteTerms(after) !== quoteTerms(d);
    need(!changedQuote || !activePayment(d.id, "deposit"), 409, "Aktif ön ödeme varken teklif değiştirilemez.");
    q(`UPDATE field_deals SET
      customer_name=?, contact_name=?, phone=?, email=?, sector=?, target_kind=?, brief=?, brand_colors=?,
      stage=?, package_id=?, package_title=?, list_price=?, discount_pct=?, discount_status=?, discount_requested_pct=?,
      net_price=?, vat_amount=?, total_amount=?, deposit_pct=?, deposit_amount=?, balance_amount=?, updated=?
      WHERE id=?`).run(
      customerName, contactName, phone, email, sector, targetKind, brief, brandColors,
      stage, packageId, packageTitle, fin.listPrice, discountPct, discountStatus, discountRequestedPct,
      fin.netPrice, fin.vatAmount, fin.totalAmount, fin.depositPct, fin.depositAmount,
      Math.max(0, fin.totalAmount - (d.deposit_paid || 0) - (d.balance_paid || 0)), nowSql(), d.id
    );
    if (changedQuote) {
      q("UPDATE field_quote_review SET revision=revision+1, accepted_key=NULL, approved_key=NULL, approved_by=NULL, approved_at=NULL, costs_json=NULL WHERE deal_id=?").run(d.id);
      addEvent(d.id, d.rep_id, user, "quote_revised", `Teklif v${review.revision + 1} kaydedildi.`);
    }
    return { deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id)) };
  }));

  // Canlı Dot Saha Asistanı + Anlık Demo Üretimi / Güncellemesi (Müşteri + Saha Temsilcisi + Merkez Senkron)
  route("POST", "/api/field/deals/:id/dot", async ({ user, params, body }) => {
    const rep = requireFieldAccess(user);
    const d = ownDeal(user, params.id);
    const text = clip(body.message, 3000);
    need(text.length >= 2, 400, "Dot için kısa bir istek veya müşteri notu yazın.");
    const customerMode = !!body.customerMode;
    const wantDemo = body.generateDemo === true || /\b(demo|tasarla|tasarım|oluştur|göster|ekle|değiştir|renk|sayfa|uygulama)\b/i.test(text);

    q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text) VALUES(?,?,?,?,?)")
      .run(d.id, d.rep_id, customerMode ? "customer" : "rep", "shared", text);

    const sectorLabel = SECTORS.find((s) => s.id === d.sector)?.ad || d.sector;
    const kindLabel = TARGET_KINDS[d.target_kind] || d.target_kind;
    let reply = "";
    let demoHtml = null;

    if (!reviewRow(d.id) && aiReady() && typeof chat === "function") {
      try {
        if (wantDemo) {
          const prompt = [
            `Sen Dot'sun — Gitmapp'in saha müşteri sunum ve canlı tasarım asistanısın.`,
            `İşletme: ${d.customer_name} | Sektör: ${sectorLabel} | Hedef: ${kindLabel} | Marka rengi: ${d.brand_colors}`,
            `Önceki özet: ${d.brief || "-"}`,
            `Müşterinin yeni isteği: ${text}`,
            `SADECE iki bölümden oluşan temiz bir yanıt üret:`,
            `1) İlk satırda "OZET:" ile başlayan en fazla 2 cümlelik net, kibar Türkçe açıklama.`,
            `2) Ardından \`\`\`html ... \`\`\` bloğu içinde tek dosyalık, harici kütüphanesiz, Türkçe, mobil ve iPad uyumlu, tıklanabilir ve ciddi kurumsal bir canlı demo HTML belgesi üret.`,
          ].join("\n");
          const out = await chat([{ role: "user", content: prompt }], 3800);
          const raw = String(out?.text || "");
          demoHtml = extractDemoHtml(raw);
          const m = raw.match(/OZET:\s*([^\n`]+)/i);
          reply = m ? m[1].trim() : `${d.customer_name} için canlı demo isteğinize göre güncellendi. Sağ ekranda hemen deneyebilirsiniz.`;
        } else {
          const history = q("SELECT sender_role, text FROM field_messages WHERE deal_id=? AND visibility='shared' ORDER BY id DESC LIMIT 8").all(d.id).reverse();
          const msgs = [
            {
              role: "system",
              content: `Sen Dot'sun — Gitmapp'in profesyonel saha tasarım ve çözüm asistanısın. ${customerMode ? "Şu an müşteri ekrana bakıyor: şirket içi not, komisyon veya maliyet konuşma; sıcak, ciddi ve güven veren Türkçe kullan." : "Saha temsilcisine müşteri görüşmesinde hızlı, net ve sonuç odaklı destek ver."} İşletme: ${d.customer_name} (${sectorLabel}, ${kindLabel}).`,
            },
            ...history.map((m) => ({ role: m.sender_role === "dot" ? "assistant" : "user", content: m.text })),
          ];
          const out = await chat(msgs, 700);
          reply = clip(out?.text, 1800) || "İsteği not aldım; isterseniz hemen canlı demoya yansıtayım.";
        }
      } catch {
        // Yapay zekâ geçici erişilemezse saha görüşmesi asla kesilmez: anlık sentetik demo devralır
      }
    }

    if (wantDemo && !demoHtml) {
      demoHtml = buildInstantFieldDemo(d, (d.brief ? d.brief + " · " : "") + text);
      if (!reply) reply = `${d.customer_name} için interaktif canlı demo hazırlandı (“${text.slice(0, 70)}”). Ekranda doğrudan deneyebilir, değişiklik isterseniz hemen söyleyebilirsiniz.`;
    } else if (!reply) {
      reply = `${d.customer_name} için notunuzu aldım. “Canlı Demo Üret” düğmesine dokunarak bu isteği saniyeler içinde interaktif önizlemeye dönüştürebilirsiniz.`;
    }

    let demoVersion = d.demo_version || 0;
    if (demoHtml) {
      demoVersion += 1;
      const nextStage = d.stage === "kesif" ? "demo" : d.stage;
      q("UPDATE field_deals SET demo_html=?, demo_title=?, demo_version=?, stage=?, brief=CASE WHEN brief='' THEN ? ELSE brief END, updated=? WHERE id=?")
        .run(demoHtml, `${d.customer_name} · Demo v${demoVersion}`, demoVersion, nextStage, text.slice(0, 500), nowSql(), d.id);
      addEvent(d.id, d.rep_id, user, "demo_generated", `Canlı Dot demosu üretildi (v${demoVersion}) · ${d.customer_name}`);
      try { q("UPDATE field_reps SET status='demo_sunum', active_deal_id=?, last_seen=?, updated=? WHERE user_id=?").run(d.id, nowSql(), nowSql(), rep.user_id); } catch {}
    } else {
      touchDeal(d.id);
    }

    q("INSERT INTO field_messages(deal_id, rep_id, sender_role, visibility, text, meta_json) VALUES(?,?,?,?,?,?)")
      .run(d.id, d.rep_id, "dot", "shared", reply, JSON.stringify({ demoUpdated: !!demoHtml, demoVersion }));

    return { reply, demoUpdated: !!demoHtml, demoVersion, deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id)) };
  });

  // Manuel anlık demo / şablon kaydetme
  route("POST", "/api/field/deals/:id/demo", ({ user, params, body }) => {
    requireFieldAccess(user);
    const d = ownDeal(user, params.id);
    const html = typeof body.html === "string" && body.html.trim().length > 40 ? body.html.slice(0, 350000) : buildInstantFieldDemo(d, clip(body.note, 400));
    const demoVersion = (d.demo_version || 0) + 1;
    const nextStage = d.stage === "kesif" ? "demo" : d.stage;
    q("UPDATE field_deals SET demo_html=?, demo_title=?, demo_version=?, stage=?, updated=? WHERE id=?")
      .run(html, clip(body.title, 120) || `${d.customer_name} · Demo v${demoVersion}`, demoVersion, nextStage, nowSql(), d.id);
    addEvent(d.id, d.rep_id, user, "demo_saved", `Demo v${demoVersion} kaydedildi · ${d.customer_name}`);
    return { deal: dealDetail(q("SELECT * FROM field_deals WHERE id=?").get(d.id)) };
  });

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

  // Hafif canlı senkronizasyon (iPad ↔ Merkez anlık haberleşme)
  route("GET", "/api/field/sync", ({ user, url }) => {
    requireFieldAccess(user);
    const dealId = url.searchParams.get("deal") || "";
    const sinceId = Math.max(0, Number(url.searchParams.get("sinceEvent") || 0));
    const events = q("SELECT id, deal_id, actor_role, kind, summary, created FROM field_events WHERE rep_id=? AND id>? ORDER BY id ASC LIMIT 40")
      .all(user.id, sinceId);
    const deal = dealId ? dealDetail(ownDeal(user, dealId), { includeInternal: true }) : null;
    const latestEventId = q("SELECT COALESCE(MAX(id),0) n FROM field_events WHERE rep_id=?").get(user.id).n;
    return { serverTime: nowSql(), latestEventId, events, deal };
  });

  // ==================== MERKEZ KOMUTA UÇ NOKTALARI (/api/admin/field/*) ====================

  route("GET", "/api/admin/field/overview", () => {
    const settings = readSettings();
    const reps = q(`SELECT r.*, u.email, u.name FROM field_reps r JOIN users u ON u.id=r.user_id ORDER BY r.active DESC, r.code ASC`).all().map((r) => {
      const deals = q("SELECT stage, total_amount, deposit_paid, balance_paid, demo_version FROM field_deals WHERE rep_id=? AND stage!='iptal'").all(r.user_id);
      const activeDeal = r.active_deal_id ? q("SELECT id, customer_name, stage FROM field_deals WHERE id=?").get(r.active_deal_id) : null;
      return {
        userId: r.user_id, code: r.code, name: r.name || "", email: r.email, territory: r.territory,
        maxDiscountPct: r.max_discount_pct, commissionPct: r.commission_pct, dailyDemoLimit: r.daily_demo_limit,
        active: !!r.active, status: r.status, statusLabel: REP_STATUSES[r.status] || r.status, lastSeen: r.last_seen,
        activeDeal: activeDeal ? { id: activeDeal.id, customerName: activeDeal.customer_name, stage: activeDeal.stage, stageLabel: FIELD_STAGES[activeDeal.stage] || activeDeal.stage } : null,
        dealCount: deals.length,
        demoCount: deals.filter((x) => x.demo_version > 0).length,
        collected: deals.reduce((s, x) => s + (x.deposit_paid || 0) + (x.balance_paid || 0), 0),
        pipeline: deals.filter((x) => x.stage !== "tamamlandi").reduce((s, x) => s + (x.total_amount || 0), 0),
      };
    });

    const deals = q("SELECT * FROM field_deals ORDER BY updated DESC LIMIT 200").all().map(dealSummary);
    const pendingPayments = q(`SELECT p.*, d.customer_name, d.rep_id FROM field_payments p JOIN field_deals d ON d.id=p.deal_id WHERE p.status IN ('pending','notified') ORDER BY (p.status='notified') DESC, p.created DESC LIMIT 60`)
      .all().map((p) => ({ ...paymentView(p, false), customerName: p.customer_name, repId: p.rep_id }));
    const pendingDiscounts = deals.filter((d) => d.discountStatus === "pending");
    const pendingQuotes = q(`SELECT d.id, d.customer_name AS customerName, d.net_price AS netPrice, r.revision
      FROM field_quote_review r JOIN field_deals d ON d.id=r.deal_id
      WHERE d.stage!='iptal' AND r.accepted_key IS NOT NULL AND r.approved_key IS NULL
      ORDER BY d.updated DESC LIMIT 60`).all();
    const recentEvents = q("SELECT id, deal_id, rep_id, actor_role, kind, summary, created FROM field_events ORDER BY id DESC LIMIT 40").all();

    const activeDeals = deals.filter((d) => d.stage !== "iptal");
    const totals = {
      repsActive: reps.filter((r) => r.active).length,
      repsMax: settings.maxReps,
      repsOnline: reps.filter((r) => r.active && r.status !== "cevrimdisi").length,
      totalDeals: activeDeals.length,
      demosCreated: activeDeals.filter((d) => d.hasDemo).length,
      depositsCollected: activeDeals.reduce((s, d) => s + (d.depositPaid || 0), 0),
      balancesCollected: activeDeals.reduce((s, d) => s + (d.balancePaid || 0), 0),
      pendingBalanceTotal: activeDeals.filter((d) => d.stage !== "tamamlandi").reduce((s, d) => s + (d.balanceAmount || 0), 0),
      approvalsWaiting: pendingQuotes.length + pendingDiscounts.length + pendingPayments.filter((p) => p.status === "notified").length,
    };

    return { reps, deals, pendingPayments, pendingDiscounts, pendingQuotes, recentEvents, totals, settings, stages: FIELD_STAGES, statuses: REP_STATUSES };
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
    const maxDisc = clampInt(body.maxDiscountPct ?? settings.defaultMaxDiscountPct, 0, 50, 10);
    const comm = clampInt(body.commissionPct ?? settings.defaultCommissionPct, 0, 50, 10);
    const dailyLim = clampInt(body.dailyDemoLimit ?? 30, 1, 200, 30);

    q(`INSERT INTO field_reps(user_id, code, territory, max_discount_pct, commission_pct, daily_demo_limit, active, status, updated)
       VALUES(?,?,?,?,?,?,1,'cevrimdisi',?)
       ON CONFLICT(user_id) DO UPDATE SET territory=excluded.territory, max_discount_pct=excluded.max_discount_pct,
       commission_pct=excluded.commission_pct, daily_demo_limit=excluded.daily_demo_limit, active=1, updated=excluded.updated`)
      .run(target.id, code, territory, maxDisc, comm, dailyLim, nowSql());

    addEvent(null, target.id, user, "rep_created", `Saha temsilcisi yetkilendirildi: ${code} (${territory || "Genel"})`);
    coreLog(`Saha temsilcisi eklendi: ${code}`);
    return { ok: true, rep: repRecord(target.id), generatedPassword };
  });

  route("PATCH", "/api/admin/field/reps/:userId", ({ user, params, body }) => {
    const r = repRecord(params.userId);
    need(r, 404, "Saha temsilcisi bulunamadı.");
    const territory = body.territory !== undefined ? clip(body.territory, 80) : r.territory;
    const maxDisc = body.maxDiscountPct !== undefined ? clampInt(body.maxDiscountPct, 0, 50, r.max_discount_pct) : r.max_discount_pct;
    const comm = body.commissionPct !== undefined ? clampInt(body.commissionPct, 0, 50, r.commission_pct) : r.commission_pct;
    const dailyLim = body.dailyDemoLimit !== undefined ? clampInt(body.dailyDemoLimit, 1, 200, r.daily_demo_limit) : r.daily_demo_limit;
    const active = body.active !== undefined ? (body.active ? 1 : 0) : r.active;

    tx(() => {
      q("UPDATE field_reps SET territory=?, max_discount_pct=?, commission_pct=?, daily_demo_limit=?, active=?, status=CASE WHEN ?=0 THEN 'cevrimdisi' ELSE status END, updated=? WHERE user_id=?")
        .run(territory, maxDisc, comm, dailyLim, active, active, nowSql(), r.user_id);
      // Pasife alındığında iPad oturumu anında sonlandırılır
      if (r.active && !active) {
        q("UPDATE users SET session_version=session_version+1 WHERE id=?").run(r.user_id);
      }
    });
    addEvent(null, r.user_id, user, active ? "rep_updated" : "rep_revoked", `${r.code} ${active ? "güncellendi" : "pasife alındı ve aktif iPad oturumu kapatıldı"}`);
    return { ok: true, rep: repRecord(r.user_id) };
  });

  route("GET", "/api/admin/field/deals/:id", ({ params }) => {
    const d = q("SELECT * FROM field_deals WHERE id=?").get(params.id);
    need(d, 404, "Müşteri kaydı bulunamadı.");
    return { deal: dealDetail(d, { showCosts: true }) };
  });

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
    const review = reviewRow(d.id);
    need(review && d.stage !== "iptal", 409, "Bu dosya teklif onayına açık değil.");
    const key = quoteKey(d, review);
    need(body.key === key && review.accepted_key === key, 409, "Güncel teklif ve müşteri kabulü gerekli.");
    if (review.approved_key === key) return { deal: dealDetail(d, { showCosts: true }) };
    const input = body.costs;
    need(input && costsKeys.every((k) => Number.isSafeInteger(input[k]) && input[k] >= 0 && input[k] <= 500000000),
      400, "Tüm maliyet kalemleri tamsayı kuruş olarak girilmeli; bilinmeyen kalem bırakılmamalı.");
    const costs = Object.fromEntries(costsKeys.map((k) => [k, input[k]]));
    q("UPDATE field_quote_review SET approved_key=?, approved_by=?, approved_at=?, costs_json=? WHERE deal_id=?")
      .run(key, user.id, nowSql(), JSON.stringify(costs), d.id);
    addEvent(d.id, d.rep_id, user, "quote_review_approved", `Teklif v${review.revision} merkezce onaylandı.`);
    return { deal: dealDetail(d, { showCosts: true }) };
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
    writeSettings(next);
    addEvent(null, null, user, "settings_updated", "Saha operasyon ayarları güncellendi.");
    return { ok: true, settings: readSettings() };
  });

  // ==================== MÜŞTERİ QR ÖDEME & FATURA SAYFALARI (Public Tokenized) ====================

  const publicHtml = (res, code, body) => {
    res.writeHead(code, {
      "Content-Type": "text/html; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; form-action 'self'",
    });
    res.end(body);
    return null;
  };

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
