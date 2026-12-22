// Kredi paketleri, Gitmapp Pro ($199) lisansı, ödemeler (Stripe Checkout + Havale/EFT) ve fatura profilleri.
// Bir ödeme yalnızca bir kez krediye/lisansa dönüşür: durum "pending" → "paid" geçişi tek SQL koşuluyla yapılır.
import crypto from "node:crypto";

const DEFAULT_PACKS = [
  { id: "p100", credits: 100, bonus: 0, price: 14900, label: "Başlangıç", popular: 0, sort: 1 },
  { id: "p300", credits: 300, bonus: 30, price: 39900, label: "Popüler", popular: 1, sort: 2 },
  { id: "p1000", credits: 1000, bonus: 150, price: 119000, label: "Profesyonel", popular: 0, sort: 3 },
];
const STATUS = ["pending", "paid", "cancelled", "refunded", "failed"];

const PRO_FEATURES = [
  { title: "Tüm Gitmapp Sahne Modları", desc: "Geliştirici, Hazır Asistan Oluşturucu ve Eğlenceli Gitmapp temaları ile tam akış erişimi." },
  { title: "Store & Mobil Paketleme", desc: "Web, PWA, Android APK/AAB ve iOS/Capacitor Store yayın kontrol listesi ve release ZIP." },
  { title: "2.000 Pro Başlangıç Kredisi", desc: "Lisans aktivasyonuyla hesaba anında tanımlanan yüksek kapasiteli üretim kredisi." },
  { title: "Ticari Kullanım & Ömür Boyu Güncelleme", desc: "Ürettiğin uygulamaları sınırsız sat, müşterine devret ve tüm v9.x+ güncellemelerini al." }
];

const APP_EDITION_FEATURES = [
  { title: "Oti + 3 Bölmeli Canlı Stüdyo", desc: "Sohbet, Geliştirme ve Tasarım bölmelerinde sesli ya da yazılı olarak uygulama, web sitesi ve oyun üret." },
  { title: "Çoklu Platform İndirme Paketi", desc: "Android APK (v2 imzalı), iOS WebClip profili, masaüstü PWA ve Capacitor Store ZIP tek lisans altında." },
  { title: "Sürekli Güncelleme Kanalı", desc: "İndirdikten sonra canlı /api/app/updates kanalından tüm v9.x+ sürümlerini ve iyileştirmelerini al." },
  { title: "Gitmapp Tarafından Geliştirilebilir", desc: "İndirilen paket gitmapp-manifest.json ve düzenlenebilir HTML5 kabuğuyla Gitmapp Stüdyo’da doğrudan geliştirilir." },
  { title: "5.000 Başlangıç Kredisi", desc: "Lisans aktivasyonunda hesabına tanımlanan 5.000 üretim kredisi ve ömür boyu ticari kullanım hakkı." }
];

const KOCARI_FEATURES = [
  { title: "Salon, POS & Atomik Masa Yönetimi", desc: "Salon/Teras/Bahçe masa haritası, kurs bazlı sipariş, ürün notu, ikram/iptal ve atomik masa taşıma/birleştirme." },
  { title: "Canlı Mutfak & Bar (KDS) + Fiş", desc: "İstasyon bazlı canlı biletler, gecikme uyarıları, sesli hazır bildirimi ve 80/58 mm termal fiş yazdırma." },
  { title: "QR Masa Siparişi & Garson Asistan", desc: "Her masa için QR kartı, alerjen/kalori içeren mobil misafir menüsü ve doğrudan mutfağa düşen sipariş." },
  { title: "Kasa, Stok, Reçete, Fire & Satın Alma", desc: "Reçeteye bağlı otomatik stok düşümü, kalan porsiyon uyarısı, tedarikçi mal kabul ve kör sayımlı kasa kapanışı." },
  { title: "Kâr-Zarar, AI Danışman & 3 Tema", desc: "Dönem karşılaştırmalı kâr-zarar, CSV dışa aktarma, canlı veriden yanıtlayan AI Danışman, Docker + SQL kurulum paketi." }
];

export function registerPayments({ db, route, need, HttpErr, encKey, decKey, cfg, tiers, isAdmin }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS credit_packs(id TEXT PRIMARY KEY, credits INTEGER NOT NULL, bonus INTEGER DEFAULT 0, price INTEGER NOT NULL,
      label TEXT, popular INTEGER DEFAULT 0, active INTEGER DEFAULT 1, sort INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS payments(id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id) ON DELETE SET NULL, pack_id TEXT, credits INTEGER NOT NULL,
      amount INTEGER NOT NULL, currency TEXT DEFAULT 'try', method TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
      created TEXT DEFAULT (datetime('now')), paid TEXT, notified TEXT, reference TEXT, session TEXT, intent TEXT, note TEXT,
      product_type TEXT DEFAULT 'credits', product_code TEXT, billing_snapshot TEXT,
      consent_at TEXT, consent_version TEXT);
    CREATE INDEX IF NOT EXISTS payments_user ON payments(user_id, created);
    CREATE INDEX IF NOT EXISTS payments_status ON payments(status, created);
    CREATE TABLE IF NOT EXISTS user_licenses(id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      plan TEXT NOT NULL DEFAULT 'pro', license_key TEXT UNIQUE NOT NULL, status TEXT NOT NULL DEFAULT 'active',
      payment_id TEXT, seats INTEGER DEFAULT 1, price_cents INTEGER NOT NULL DEFAULT 19900, currency TEXT NOT NULL DEFAULT 'usd',
      activated_at TEXT DEFAULT (datetime('now')), expires_at TEXT, revoked_at TEXT, note TEXT);
    CREATE INDEX IF NOT EXISTS user_licenses_user ON user_licenses(user_id, status);
    CREATE TABLE IF NOT EXISTS billing_profiles(user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      full_name TEXT DEFAULT '', company_name TEXT DEFAULT '', tax_office TEXT DEFAULT '', tax_id TEXT DEFAULT '',
      country TEXT DEFAULT 'TR', city TEXT DEFAULT '', address TEXT DEFAULT '', email TEXT DEFAULT '', phone TEXT DEFAULT '',
      updated TEXT DEFAULT (datetime('now')));
  `);
  const q = (sql) => db.prepare(sql);
  // Mevcut veritabanları için geriye dönük sütun ekleme (eklemeli şema kuralı)
  const payCols = new Set(q("PRAGMA table_info(payments)").all().map((c) => c.name));
  if (!payCols.has("product_type")) db.exec("ALTER TABLE payments ADD COLUMN product_type TEXT DEFAULT 'credits'");
  if (!payCols.has("product_code")) db.exec("ALTER TABLE payments ADD COLUMN product_code TEXT");
  if (!payCols.has("billing_snapshot")) db.exec("ALTER TABLE payments ADD COLUMN billing_snapshot TEXT");
  if (!payCols.has("consent_at")) db.exec("ALTER TABLE payments ADD COLUMN consent_at TEXT");
  if (!payCols.has("consent_version")) db.exec("ALTER TABLE payments ADD COLUMN consent_version TEXT");

  if (!q("SELECT COUNT(*) n FROM credit_packs").get().n) for (const p of DEFAULT_PACKS)
    q("INSERT INTO credit_packs(id,credits,bonus,price,label,popular,sort) VALUES(?,?,?,?,?,?,?)").run(p.id, p.credits, p.bonus, p.price, p.label, p.popular, p.sort);

  // ---------- Ayarlar (server_settings: billing) ----------
  const DEF = {
    iban: "", accountName: "", bank: "", usdIban: "", swiftCode: "",
    card: true, havale: true, signupCredits: +(process.env.SIGNUP_CREDITS || 5), refCredits: +(process.env.REF_CREDITS || 50),
    inviteCredits: +(process.env.INVITE_CREDITS || 20), inviteDailyCap: +(process.env.INVITE_DAILY_CAP || 10), freeAppLimit: +(process.env.FREE_APP_LIMIT ?? 2),
    tiers: null, stripeSecret: "", stripeWebhook: "",
    proEnabled: true, proTitle: "Gitmapp Pro",
    proSubtitle: "Ömür boyu stüdyo lisansı, Store yayın paketi ve 2.000 başlangıç kredisi",
    proPriceUsdCents: 19900, proCredits: 2000, usdTryRate: 35.5,
    appEditionEnabled: true,
    appEditionTitle: "Gitmapp Uygulaması · Tam Sürüm",
    appEditionSubtitle: "İndirilebilir çok platformlu Gitmapp paketi, sürekli güncellemeler, Gitmapp Stüdyo geliştirilebilirliği ve 5.000 başlangıç kredisi",
    appEditionPriceUsdCents: 99000,
    appEditionCredits: 5000,
    kocariEnabled: true,
    kocariTitle: "Koçari · Restoran & Mutfak Yönetim Sistemi",
    kocariSubtitle: "Salon, POS, Mutfak KDS, QR Masa Siparişi, Kasa, Stok, Reçete, Fire, Raporlar ve AI Danışman — tek seferlik tam ticari lisans",
    kocariPriceUsdCents: 40000,
    kocariCredits: 0,
    supportEmail: "destek@gitmapp.com", companyLegalName: "Gitmapp Teknoloji", companyTaxId: "", companyAddress: "İstanbul, Türkiye"
  };
  const readS = () => { const r = q("SELECT v FROM server_settings WHERE k='billing'").get(); let v = {}; try { v = r ? JSON.parse(r.v) : {}; } catch { } return { ...DEF, ...v }; };
  const writeS = (v) => q("INSERT INTO server_settings(k,v) VALUES('billing',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").run(JSON.stringify(v));
  const secret = (s, k) => { const env = k === "stripeSecret" ? process.env.STRIPE_SECRET_KEY : process.env.STRIPE_WEBHOOK_SECRET; if (env) return env; try { return s[k] ? decKey(s[k]) : ""; } catch { return ""; } };
  const applyTiers = () => { const s = readS(); if (s.tiers) for (const k of ["hizli", "dengeli", "guclu"]) if (Number.isInteger(s.tiers[k]) && s.tiers[k] >= 0) tiers[k] = s.tiers[k]; };
  applyTiers();
  const stripeKey = () => secret(readS(), "stripeSecret");
  const cardOn = () => { const s = readS(); return s.card !== false && !!stripeKey(); };
  const havaleOn = () => { const s = readS(); return s.havale !== false && !!(s.iban || s.usdIban); };

  // ---------- Yardımcılar ----------
  const ALLOWED_CHECKOUT_LOCALES = ["auto", "tr", "en", "de", "fr", "es", "nl", "it", "pt"];
  const packs = (all = false) => q("SELECT * FROM credit_packs " + (all ? "" : "WHERE active=1 ") + "ORDER BY sort,price").all()
    .map((p) => ({ id: p.id, credits: p.credits, bonus: p.bonus || 0, price: p.price, label: p.label || "", popular: !!p.popular, active: !!p.active, sort: p.sort }));
  const pubPay = (p) => p && {
    id: p.id, credits: p.credits, amount: p.amount, currency: p.currency, method: p.method, status: p.status,
    created: p.created, paid: p.paid, notified: p.notified,
    productType: p.product_type || "credits", productCode: p.product_code || p.pack_id || null,
    reference: p.method === "havale" ? p.reference : undefined,
    ...(p.consent_at ? { consentAt: p.consent_at } : {}),
    ...(p.consent_version ? { consentVersion: p.consent_version } : {})
  };
  const pubLicense = (l) => l && ({
    id: l.id, plan: l.plan, licenseKey: l.license_key, status: l.status, paymentId: l.payment_id || null,
    seats: l.seats || 1, priceCents: l.price_cents, currency: l.currency, activatedAt: l.activated_at, revokedAt: l.revoked_at || null, note: l.note || ""
  });
  const pubProfile = (r, user) => ({
    fullName: r?.full_name || user?.name || "",
    companyName: r?.company_name || "",
    taxOffice: r?.tax_office || "",
    taxId: r?.tax_id || "",
    country: r?.country || "TR",
    city: r?.city || "",
    address: r?.address || "",
    email: r?.email || user?.email || "",
    phone: r?.phone || "",
    updated: r?.updated || null
  });
  const cleanStr = (v, max = 140) => String(v == null ? "" : v).trim().slice(0, max);
  function saveProfile(userId, body, user) {
    const cur = q("SELECT * FROM billing_profiles WHERE user_id=?").get(userId);
    const next = {
      full_name: body.fullName !== undefined ? cleanStr(body.fullName, 120) : (cur?.full_name ?? user?.name ?? ""),
      company_name: body.companyName !== undefined ? cleanStr(body.companyName, 140) : (cur?.company_name ?? ""),
      tax_office: body.taxOffice !== undefined ? cleanStr(body.taxOffice, 80) : (cur?.tax_office ?? ""),
      tax_id: body.taxId !== undefined ? cleanStr(body.taxId, 40) : (cur?.tax_id ?? ""),
      country: body.country !== undefined ? cleanStr(body.country, 40).toUpperCase() || "TR" : (cur?.country ?? "TR"),
      city: body.city !== undefined ? cleanStr(body.city, 80) : (cur?.city ?? ""),
      address: body.address !== undefined ? cleanStr(body.address, 300) : (cur?.address ?? ""),
      email: body.email !== undefined ? cleanStr(body.email, 140) : (cur?.email ?? user?.email ?? ""),
      phone: body.phone !== undefined ? cleanStr(body.phone, 40) : (cur?.phone ?? "")
    };
    if (next.email) need(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.email), 400, "Fatura e-posta adresi geçersiz.");
    q(`INSERT INTO billing_profiles(user_id,full_name,company_name,tax_office,tax_id,country,city,address,email,phone,updated)
       VALUES(?,?,?,?,?,?,?,?,?,?,datetime('now'))
       ON CONFLICT(user_id) DO UPDATE SET
         full_name=excluded.full_name, company_name=excluded.company_name, tax_office=excluded.tax_office,
         tax_id=excluded.tax_id, country=excluded.country, city=excluded.city, address=excluded.address,
         email=excluded.email, phone=excluded.phone, updated=datetime('now')`)
      .run(userId, next.full_name, next.company_name, next.tax_office, next.tax_id, next.country, next.city, next.address, next.email, next.phone);
    return pubProfile(q("SELECT * FROM billing_profiles WHERE user_id=?").get(userId), user);
  }
  const newId = () => "GM" + Date.now().toString(36).toUpperCase().slice(-6) + crypto.randomBytes(2).toString("hex").toUpperCase();
  const newLicId = () => "LIC" + crypto.randomBytes(6).toString("hex").toUpperCase();
  const newLicenseKey = () => "GM-PRO-" + crypto.randomBytes(2).toString("hex").toUpperCase() + "-" + crypto.randomBytes(2).toString("hex").toUpperCase() + "-" + crypto.randomBytes(2).toString("hex").toUpperCase();
  const newAppLicenseKey = () => "GM-APP-" + crypto.randomBytes(2).toString("hex").toUpperCase() + "-" + crypto.randomBytes(2).toString("hex").toUpperCase() + "-" + crypto.randomBytes(2).toString("hex").toUpperCase();
  const newKocariLicenseKey = () => "GM-KOC-" + crypto.randomBytes(2).toString("hex").toUpperCase() + "-" + crypto.randomBytes(2).toString("hex").toUpperCase() + "-" + crypto.randomBytes(2).toString("hex").toUpperCase();
  const log = (uid, amount, reason) => q("INSERT INTO credit_log(user_id,amount,reason) VALUES(?,?,?)").run(uid, amount, reason);

  function userProSummary(userId) {
    if (!userId) return { active: false, plan: null, licenseKey: null };
    const row = q("SELECT * FROM user_licenses WHERE user_id=? AND plan='pro' ORDER BY CASE WHEN status='active' THEN 0 ELSE 1 END, activated_at DESC LIMIT 1").get(userId);
    if (!row) return { active: false, plan: null, licenseKey: null };
    return { active: row.status === "active", plan: row.plan, licenseKey: row.license_key, status: row.status, activatedAt: row.activated_at };
  }

  // Ödemeyi tamamla: krediyi ve gerekiyorsa Pro / Tam Sürüm / Koçari lisansını yükle (tek sefer)
  function finalize(id, reference, extra = {}) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const p = q("SELECT * FROM payments WHERE id=?").get(id);
      if (!p || p.status !== "pending") { db.exec("COMMIT"); return { done: false, payment: p }; }
      q("UPDATE payments SET status='paid', paid=datetime('now'), reference=COALESCE(?,reference), intent=COALESCE(?,intent) WHERE id=? AND status='pending'").run(reference || null, extra.intent || null, id);
      const isPro = p.product_type === "pro_license";
      const isAppEdition = p.product_type === "app_edition";
      const isKocari = p.product_type === "kocari_app";
      if (p.user_id && p.credits > 0) {
        q("UPDATE users SET credits=COALESCE(credits,0)+? WHERE id=?").run(p.credits, p.user_id);
        const label = isKocari ? "Koçari ($400) lisansı · " : isAppEdition ? "Gitmapp Uygulaması ($990) lisansı · " : isPro ? "Gitmapp Pro lisansı · " : "Kredi satın alma · ";
        log(p.user_id, p.credits, label + p.id + (p.method === "stripe" ? " · kart" : " · havale"));
      }
      if (isPro || isAppEdition || isKocari) {
        const already = q("SELECT id FROM user_licenses WHERE payment_id=?").get(p.id);
        if (!already) {
          const planName = isKocari ? "kocari_app" : isAppEdition ? "app_edition" : "pro";
          const licKey = isKocari ? newKocariLicenseKey() : isAppEdition ? newAppLicenseKey() : newLicenseKey();
          q("INSERT INTO user_licenses(id,user_id,plan,license_key,status,payment_id,price_cents,currency,note) VALUES(?,?,?,?,?,?,?,?,?)")
            .run(newLicId(), p.user_id || null, planName, licKey, "active", p.id, p.amount, p.currency || "usd", p.method === "stripe" ? "Stripe Checkout" : "Havale/EFT");
        }
      }
      db.exec("COMMIT"); return { done: true, payment: q("SELECT * FROM payments WHERE id=?").get(id) };
    } catch (e) { db.exec("ROLLBACK"); throw e; }
  }

  async function stripe(method, path, form) {
    const key = stripeKey(); need(key, 503, "Kart ile ödeme henüz yapılandırılmadı.");
    let r; try {
      r = await fetch((process.env.STRIPE_API_BASE || "https://api.stripe.com/v1") + path, { method, headers: { Authorization: "Bearer " + key, "Content-Type": "application/x-www-form-urlencoded" }, body: form ? new URLSearchParams(form).toString() : undefined, signal: AbortSignal.timeout(20000) });
    } catch { throw new HttpErr(504, "Ödeme sağlayıcısına ulaşılamadı, tekrar deneyin."); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new HttpErr(502, "Stripe: " + String(j.error?.message || r.status).slice(0, 200));
    return j;
  }
  const safeReturn = (u) => { try { const x = new URL(String(u || "")); if (cfg.cors.includes(x.origin)) return x.origin + x.pathname; } catch { } return cfg.site + "/"; };

  function matchesCheckout(p,s) {
    return p.method === "stripe" && p.session === s.id && p.amount === s.amount_total &&
      p.currency === s.currency && s.mode === "payment" &&
      s.metadata?.payment_id === p.id && s.client_reference_id === p.id;
  }

  async function verifyStripe(p) {
    if (!p || p.method !== "stripe" || p.status !== "pending" || !p.session) return p;
    const s = await stripe("GET", "/checkout/sessions/" + encodeURIComponent(p.session));
    if (s.payment_status === "paid") need(matchesCheckout(p,s),409,"Ödeme bilgileri eşleşmedi. Tekrar ödeme yapmadan destek iste.");
    if (s.payment_status === "paid") return finalize(p.id, s.payment_intent || s.id, { intent: s.payment_intent }).payment;
    if (s.status === "expired") { q("UPDATE payments SET status='failed', note='Ödeme süresi doldu' WHERE id=? AND status='pending'").run(p.id); return q("SELECT * FROM payments WHERE id=?").get(p.id); }
    return p;
  }

  const proProductInfo = (s) => {
    const usdCents = Math.max(100, Math.round(+s.proPriceUsdCents || 19900));
    const rate = Math.max(1, +s.usdTryRate || 35.5);
    return {
      id: "gitmapp-pro",
      title: s.proTitle || DEF.proTitle,
      subtitle: s.proSubtitle || DEF.proSubtitle,
      priceUsdCents: usdCents,
      usdTryRate: rate,
      priceTryKurus: Math.round((usdCents / 100) * rate * 100),
      credits: Math.max(0, Math.round(+s.proCredits ?? DEF.proCredits)),
      enabled: s.proEnabled !== false
    };
  };

  const appEditionProductInfo = (s) => {
    const usdCents = Math.max(100, Math.round(+s.appEditionPriceUsdCents || 99000));
    const rate = Math.max(1, +s.usdTryRate || 35.5);
    return {
      id: "gitmapp-app",
      title: s.appEditionTitle || DEF.appEditionTitle,
      subtitle: s.appEditionSubtitle || DEF.appEditionSubtitle,
      priceUsdCents: usdCents,
      usdTryRate: rate,
      priceTryKurus: Math.round((usdCents / 100) * rate * 100),
      credits: Math.max(0, Math.round(+s.appEditionCredits ?? DEF.appEditionCredits)),
      enabled: s.appEditionEnabled !== false,
      updatesOpen: true,
      developableInGitmapp: true
    };
  };

  const kocariProductInfo = (s) => {
    const usdCents = Math.max(100, Math.round(+s.kocariPriceUsdCents || 40000));
    const rate = Math.max(1, +s.usdTryRate || 35.5);
    return {
      id: "kocari-app",
      slug: "kocari",
      title: s.kocariTitle || DEF.kocariTitle,
      subtitle: s.kocariSubtitle || DEF.kocariSubtitle,
      priceUsd: Math.round(usdCents / 100),
      priceUsdCents: usdCents,
      usdTryRate: rate,
      priceTryKurus: Math.round((usdCents / 100) * rate * 100),
      credits: Math.max(0, Math.round(+s.kocariCredits ?? DEF.kocariCredits)),
      enabled: s.kocariEnabled !== false,
      demoOpen: true,
      updatesOpen: true,
      developableInGitmapp: true
    };
  };

  // ---------- Herkese açık / kullanıcı ----------
  route("GET", "/api/billing", ({ user }) => {
    const s = readS();
    const out = {
      packs: packs(),
      pro: proProductInfo(s),
      methods: { card: cardOn(), havale: havaleOn() ? { iban: s.iban, usdIban: s.usdIban, swiftCode: s.swiftCode, name: s.accountName, bank: s.bank } : null },
      tiers: { ...tiers },
      signupCredits: s.signupCredits, inviteCredits: s.inviteCredits, freeAppLimit: s.freeAppLimit
    };
    if (user) {
      out.balance = q("SELECT credits FROM users WHERE id=?").get(user.id)?.credits ?? 0;
      out.payments = q("SELECT * FROM payments WHERE user_id=? ORDER BY created DESC LIMIT 20").all(user.id).map(pubPay);
      out.log = q("SELECT created,amount,reason FROM credit_log WHERE user_id=? ORDER BY id DESC LIMIT 40").all(user.id);
      out.month = q("SELECT COALESCE(-SUM(amount),0) n FROM credit_log WHERE user_id=? AND amount<0 AND created>=datetime('now','start of month')").get(user.id).n;
      out.license = pubLicense(q("SELECT * FROM user_licenses WHERE user_id=? AND plan='pro' ORDER BY CASE WHEN status='active' THEN 0 ELSE 1 END, activated_at DESC LIMIT 1").get(user.id));
    }
    return out;
  });

  route("GET", "/api/pro", ({ user }) => {
    const s = readS();
    const out = {
      product: proProductInfo(s),
      features: PRO_FEATURES,
      methods: {
        card: cardOn(),
        havale: havaleOn() ? { iban: s.iban, usdIban: s.usdIban, swiftCode: s.swiftCode, name: s.accountName, bank: s.bank } : null
      },
      seller: {
        legalName: s.companyLegalName,
        taxId: s.companyTaxId,
        address: s.companyAddress,
        supportEmail: s.supportEmail
      }
    };
    if (user) {
      out.license = pubLicense(q("SELECT * FROM user_licenses WHERE user_id=? AND plan='pro' ORDER BY CASE WHEN status='active' THEN 0 ELSE 1 END, activated_at DESC LIMIT 1").get(user.id));
      out.billingProfile = pubProfile(q("SELECT * FROM billing_profiles WHERE user_id=?").get(user.id), user);
      out.payments = q("SELECT * FROM payments WHERE user_id=? AND product_type='pro_license' ORDER BY created DESC LIMIT 10").all(user.id).map(pubPay);
      out.balance = q("SELECT credits FROM users WHERE id=?").get(user.id)?.credits ?? 0;
    }
    return out;
  });

  route("GET", "/api/me/billing-profile", ({ user }) => {
    need(user, 401, "Giriş yapın.");
    return { profile: pubProfile(q("SELECT * FROM billing_profiles WHERE user_id=?").get(user.id), user) };
  });

  route("PUT", "/api/me/billing-profile", ({ user, body }) => {
    need(user, 401, "Giriş yapın.");
    return { profile: saveProfile(user.id, body || {}, user) };
  });

  route("POST", "/api/billing/pro-checkout", async ({ user, body }) => {
    need(user, 401, "Gitmapp Pro satın almak için giriş yapın.");
    const s = readS();
    const prod = proProductInfo(s);
    need(prod.enabled, 403, "Gitmapp Pro satışı şu an kapalı.");
    need(["card", "havale"].includes(body.method), 400, "Ödeme yöntemini seç.");
    const method = body.method === "havale" ? "havale" : "stripe";
    need(method === "havale" ? havaleOn() : cardOn(), 400, method === "havale" ? "Havale/EFT şu an kullanılamıyor." : "Kart ile ödeme şu an kullanılamıyor.");

    let snapshot = null;
    if (body.billingProfile && typeof body.billingProfile === "object") {
      snapshot = saveProfile(user.id, body.billingProfile, user);
    } else {
      snapshot = pubProfile(q("SELECT * FROM billing_profiles WHERE user_id=?").get(user.id), user);
    }

    const currency = method === "stripe"
      ? "usd"
      : (body.currency === "usd" && s.usdIban ? "usd" : (s.iban ? "try" : "usd"));
    const amount = currency === "usd" ? prod.priceUsdCents : prod.priceTryKurus;
    if (body.quote) {
      need(body.quote.amount === amount && body.quote.currency === currency, 409, "Güncel fiyat değişti. Sayfayı yenileyip tekrar dene.");
    }

    const open = q("SELECT COUNT(*) n FROM payments WHERE user_id=? AND status='pending' AND created>datetime('now','-1 day')").get(user.id).n;
    need(open < 5, 429, "Bekleyen çok fazla ödeme talebin var. Önce onları tamamla ya da iptal et.");

    const id = newId();
    const consentAt = body.termsAccepted === true ? new Date().toISOString() : null;
    const consentVersion = body.termsAccepted === true ? String(body.termsVersion || "2026-12-18").slice(0, 40) : null;
    q("INSERT INTO payments(id,user_id,pack_id,credits,amount,currency,method,reference,product_type,product_code,billing_snapshot,consent_at,consent_version) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .run(id, user.id, null, prod.credits, amount, currency, method, method === "havale" ? id : null, "pro_license", "gitmapp-pro", JSON.stringify(snapshot), consentAt, consentVersion);

    if (method === "havale") {
      const iban = currency === "usd" && s.usdIban ? s.usdIban : (s.iban || s.usdIban);
      return {
        payment: pubPay(q("SELECT * FROM payments WHERE id=?").get(id)),
        havale: { iban, swiftCode: s.swiftCode, name: s.accountName, bank: s.bank, currency }
      };
    }

    const anchor = body.returnHash === "#hesabim" ? "#hesabim" : "#pro";
    const back = safeReturn(body.returnUrl) + anchor;
    const reqLocale = String(body.locale || "").trim().toLowerCase();
    const checkoutLocale = ALLOWED_CHECKOUT_LOCALES.includes(reqLocale) ? reqLocale : "tr";
    try {
      const ses = await stripe("POST", "/checkout/sessions", {
        mode: "payment", client_reference_id: id, customer_email: snapshot.email || user.email,
        "metadata[payment_id]": id, "metadata[product_type]": "pro_license", "payment_intent_data[metadata][payment_id]": id,
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": "usd",
        "line_items[0][price_data][unit_amount]": String(amount),
        "line_items[0][price_data][product_data][name]": prod.title + " — Ömür Boyu Lisans (" + prod.credits + " kredi dahil)",
        success_url: back + "?odeme=" + id + "&urun=pro",
        cancel_url: back + "?odeme=" + id + "&urun=pro&iptal=1",
        locale: checkoutLocale,
      });
      q("UPDATE payments SET session=? WHERE id=?").run(ses.id, id);
      return { payment: pubPay(q("SELECT * FROM payments WHERE id=?").get(id)), url: ses.url };
    } catch (e) {
      q("UPDATE payments SET status='failed', note=? WHERE id=?").run(String(e.message).slice(0, 200), id);
      throw e;
    }
  });

  route("POST", "/api/billing/pro-activate", ({ user, body }) => {
    need(user, 401, "Lisans etkinleştirmek için giriş yapın.");
    const key = String(body.licenseKey || "").trim().toUpperCase();
    need(/^GM-PRO-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(key), 400, "Lisans anahtarı biçimi geçersiz (GM-PRO-XXXX-XXXX-XXXX).");
    db.exec("BEGIN IMMEDIATE");
    try {
      const row = q("SELECT * FROM user_licenses WHERE license_key=?").get(key);
      if (!row) { db.exec("COMMIT"); throw new HttpErr(404, "Lisans anahtarı bulunamadı."); }
      if (row.status !== "active") { db.exec("COMMIT"); throw new HttpErr(400, "Bu lisans anahtarı iptal edilmiş veya pasif."); }
      if (row.user_id && row.user_id !== user.id) { db.exec("COMMIT"); throw new HttpErr(409, "Bu lisans anahtarı başka bir hesaba tanımlı."); }
      if (!row.user_id) {
        q("UPDATE user_licenses SET user_id=?, activated_at=datetime('now') WHERE id=? AND user_id IS NULL").run(user.id, row.id);
      }
      db.exec("COMMIT");
      return { ok: true, alreadyActive: row.user_id === user.id, license: pubLicense(q("SELECT * FROM user_licenses WHERE id=?").get(row.id)) };
    } catch (e) {
      try { db.exec("ROLLBACK"); } catch {}
      throw e;
    }
  });

  // ---------- Gitmapp Uygulaması ($990 Tam Sürüm) ----------
  route("GET", "/api/app/edition", ({ user }) => {
    const s = readS();
    const out = {
      product: appEditionProductInfo(s),
      features: APP_EDITION_FEATURES,
      methods: {
        card: cardOn(),
        havale: havaleOn() ? { iban: s.iban, usdIban: s.usdIban, swiftCode: s.swiftCode, name: s.accountName, bank: s.bank } : null
      },
      seller: {
        legalName: s.companyLegalName,
        taxId: s.companyTaxId,
        address: s.companyAddress,
        supportEmail: s.supportEmail
      }
    };
    if (user) {
      out.license = pubLicense(q("SELECT * FROM user_licenses WHERE user_id=? AND plan='app_edition' ORDER BY CASE WHEN status='active' THEN 0 ELSE 1 END, activated_at DESC LIMIT 1").get(user.id));
      out.billingProfile = pubProfile(q("SELECT * FROM billing_profiles WHERE user_id=?").get(user.id), user);
      out.payments = q("SELECT * FROM payments WHERE user_id=? AND product_type='app_edition' ORDER BY created DESC LIMIT 10").all(user.id).map(pubPay);
      out.balance = q("SELECT credits FROM users WHERE id=?").get(user.id)?.credits ?? 0;
    }
    return out;
  });

  route("POST", "/api/billing/app-edition-checkout", async ({ user, body }) => {
    need(user, 401, "Satın almak için giriş yap.");
    const s = readS();
    const prod = appEditionProductInfo(s);
    need(prod.enabled, 400, "Gitmapp Uygulaması satışı şu an kapalı.");
    need(["card", "havale"].includes(body.method), 400, "Ödeme yöntemini seç.");
    const method = body.method === "havale" ? "havale" : "stripe";
    need(method === "havale" ? havaleOn() : cardOn(), 400, method === "havale" ? "Havale/EFT şu an kullanılamıyor." : "Kart ile ödeme şu an kullanılamıyor.");

    let snapshot = null;
    if (body.billingProfile && typeof body.billingProfile === "object") {
      snapshot = saveProfile(user.id, body.billingProfile, user);
    } else {
      snapshot = pubProfile(q("SELECT * FROM billing_profiles WHERE user_id=?").get(user.id), user);
    }

    const currency = method === "stripe"
      ? "usd"
      : (body.currency === "usd" && s.usdIban ? "usd" : (s.iban ? "try" : "usd"));
    const amount = currency === "usd" ? prod.priceUsdCents : prod.priceTryKurus;
    if (body.quote) {
      need(body.quote.amount === amount && body.quote.currency === currency, 409, "Güncel fiyat değişti. Sayfayı yenileyip tekrar dene.");
    }

    const open = q("SELECT COUNT(*) n FROM payments WHERE user_id=? AND status='pending' AND created>datetime('now','-1 day')").get(user.id).n;
    need(open < 5, 429, "Bekleyen çok fazla ödeme talebin var. Önce onları tamamla ya da iptal et.");

    const id = newId();
    const consentAt = body.termsAccepted === true ? new Date().toISOString() : null;
    const consentVersion = body.termsAccepted === true ? String(body.termsVersion || "2026-12-20").slice(0, 40) : null;
    q("INSERT INTO payments(id,user_id,pack_id,credits,amount,currency,method,reference,product_type,product_code,billing_snapshot,consent_at,consent_version) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .run(id, user.id, null, prod.credits, amount, currency, method, method === "havale" ? id : null, "app_edition", "gitmapp-app", JSON.stringify(snapshot), consentAt, consentVersion);

    if (method === "havale") {
      const iban = currency === "usd" && s.usdIban ? s.usdIban : (s.iban || s.usdIban);
      return {
        payment: pubPay(q("SELECT * FROM payments WHERE id=?").get(id)),
        havale: { iban, swiftCode: s.swiftCode, name: s.accountName, bank: s.bank, currency }
      };
    }

    const back = safeReturn(body.returnUrl) + "#app/gitmapp";
    const reqLocale = String(body.locale || "").trim().toLowerCase();
    const checkoutLocale = ALLOWED_CHECKOUT_LOCALES.includes(reqLocale) ? reqLocale : "tr";
    try {
      const ses = await stripe("POST", "/checkout/sessions", {
        mode: "payment", client_reference_id: id, customer_email: snapshot.email || user.email,
        "metadata[payment_id]": id, "metadata[product_type]": "app_edition", "payment_intent_data[metadata][payment_id]": id,
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": "usd",
        "line_items[0][price_data][unit_amount]": String(amount),
        "line_items[0][price_data][product_data][name]": prod.title + " — $990 Lisans (" + prod.credits + " kredi dahil)",
        success_url: back + "?odeme=" + id + "&urun=gitmapp-app",
        cancel_url: back + "?odeme=" + id + "&urun=gitmapp-app&iptal=1",
        locale: checkoutLocale,
      });
      q("UPDATE payments SET session=? WHERE id=?").run(ses.id, id);
      return { payment: pubPay(q("SELECT * FROM payments WHERE id=?").get(id)), url: ses.url };
    } catch (e) {
      q("UPDATE payments SET status='failed', note=? WHERE id=?").run(String(e.message).slice(0, 200), id);
      throw e;
    }
  });

  route("POST", "/api/billing/app-edition-activate", ({ user, body }) => {
    need(user, 401, "Lisans etkinleştirmek için giriş yap.");
    const key = String(body.licenseKey || "").trim().toUpperCase();
    need(/^GM-APP-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(key), 400, "Lisans anahtarı biçimi geçersiz (GM-APP-XXXX-XXXX-XXXX).");
    db.exec("BEGIN IMMEDIATE");
    try {
      const row = q("SELECT * FROM user_licenses WHERE license_key=? AND plan='app_edition'").get(key);
      if (!row) { db.exec("COMMIT"); throw new HttpErr(404, "Lisans anahtarı bulunamadı."); }
      if (row.status !== "active") { db.exec("COMMIT"); throw new HttpErr(400, "Bu lisans anahtarı iptal edilmiş veya pasif."); }
      if (row.user_id && row.user_id !== user.id) { db.exec("COMMIT"); throw new HttpErr(409, "Bu lisans anahtarı başka bir hesaba tanımlı."); }
      if (!row.user_id) {
        q("UPDATE user_licenses SET user_id=?, activated_at=datetime('now') WHERE id=? AND user_id IS NULL").run(user.id, row.id);
      }
      db.exec("COMMIT");
      return { ok: true, alreadyActive: row.user_id === user.id, license: pubLicense(q("SELECT * FROM user_licenses WHERE id=?").get(row.id)) };
    } catch (e) {
      try { db.exec("ROLLBACK"); } catch {}
      throw e;
    }
  });

  // ---------- Koçari · Hazır Uygulama ($400 Tam Ticari Lisans) ----------
  route("GET", "/api/ready-apps/kocari", ({ user }) => {
    const s = readS();
    const out = {
      product: kocariProductInfo(s),
      demoUrl: "templates/kocari.html",
      features: KOCARI_FEATURES,
      methods: {
        card: cardOn(),
        havale: havaleOn() ? { iban: s.iban, usdIban: s.usdIban, swiftCode: s.swiftCode, name: s.accountName, bank: s.bank } : null
      },
      seller: {
        legalName: s.companyLegalName,
        taxId: s.companyTaxId,
        address: s.companyAddress,
        supportEmail: s.supportEmail
      }
    };
    if (user) {
      const lic = q("SELECT * FROM user_licenses WHERE user_id=? AND plan='kocari_app' ORDER BY CASE WHEN status='active' THEN 0 ELSE 1 END, activated_at DESC LIMIT 1").get(user.id);
      out.license = pubLicense(lic);
      out.owned = Boolean((lic && lic.status === "active") || isAdmin(user));
      out.billingProfile = pubProfile(q("SELECT * FROM billing_profiles WHERE user_id=?").get(user.id), user);
      out.payments = q("SELECT * FROM payments WHERE user_id=? AND product_type='kocari_app' ORDER BY created DESC LIMIT 10").all(user.id).map(pubPay);
    }
    return out;
  });

  route("POST", "/api/billing/kocari-checkout", async ({ user, body }) => {
    need(user, 401, "Satın almak için giriş yap.");
    const s = readS();
    const prod = kocariProductInfo(s);
    need(prod.enabled, 400, "Koçari satışı şu an kapalı.");
    need(["card", "havale"].includes(body.method), 400, "Ödeme yöntemini seç.");
    const method = body.method === "havale" ? "havale" : "stripe";
    need(method === "havale" ? havaleOn() : cardOn(), 400, method === "havale" ? "Havale/EFT şu an kullanılamıyor." : "Kart ile ödeme şu an kullanılamıyor.");

    let snapshot = null;
    if (body.billingProfile && typeof body.billingProfile === "object") {
      snapshot = saveProfile(user.id, body.billingProfile, user);
    } else {
      snapshot = pubProfile(q("SELECT * FROM billing_profiles WHERE user_id=?").get(user.id), user);
    }

    const currency = method === "stripe"
      ? "usd"
      : (body.currency === "usd" && s.usdIban ? "usd" : (s.iban ? "try" : "usd"));
    const amount = currency === "usd" ? prod.priceUsdCents : prod.priceTryKurus;
    if (body.quote) {
      need(body.quote.amount === amount && body.quote.currency === currency, 409, "Güncel fiyat değişti. Sayfayı yenileyip tekrar dene.");
    }

    const open = q("SELECT COUNT(*) n FROM payments WHERE user_id=? AND status='pending' AND created>datetime('now','-1 day')").get(user.id).n;
    need(open < 5, 429, "Bekleyen çok fazla ödeme talebin var. Önce onları tamamla ya da iptal et.");

    const id = newId();
    const consentAt = body.termsAccepted === true ? new Date().toISOString() : null;
    const consentVersion = body.termsAccepted === true ? String(body.termsVersion || "2026-12-21").slice(0, 40) : null;
    q("INSERT INTO payments(id,user_id,pack_id,credits,amount,currency,method,reference,product_type,product_code,billing_snapshot,consent_at,consent_version) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .run(id, user.id, null, prod.credits, amount, currency, method, method === "havale" ? id : null, "kocari_app", "kocari-app", JSON.stringify(snapshot), consentAt, consentVersion);

    if (method === "havale") {
      const iban = currency === "usd" && s.usdIban ? s.usdIban : (s.iban || s.usdIban);
      return {
        payment: pubPay(q("SELECT * FROM payments WHERE id=?").get(id)),
        havale: { iban, swiftCode: s.swiftCode, name: s.accountName, bank: s.bank, currency }
      };
    }

    const back = safeReturn(body.returnUrl) + "#app/kocari";
    const reqLocale = String(body.locale || "").trim().toLowerCase();
    const checkoutLocale = ALLOWED_CHECKOUT_LOCALES.includes(reqLocale) ? reqLocale : "tr";
    try {
      const ses = await stripe("POST", "/checkout/sessions", {
        mode: "payment", client_reference_id: id, customer_email: snapshot.email || user.email,
        "metadata[payment_id]": id, "metadata[product_type]": "kocari_app", "payment_intent_data[metadata][payment_id]": id,
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": "usd",
        "line_items[0][price_data][unit_amount]": String(amount),
        "line_items[0][price_data][product_data][name]": prod.title + " — $400 Tam Ticari Lisans",
        success_url: back + "?odeme=" + id + "&urun=kocari-app",
        cancel_url: back + "?odeme=" + id + "&urun=kocari-app&iptal=1",
        locale: checkoutLocale,
      });
      q("UPDATE payments SET session=? WHERE id=?").run(ses.id, id);
      return { payment: pubPay(q("SELECT * FROM payments WHERE id=?").get(id)), url: ses.url };
    } catch (e) {
      q("UPDATE payments SET status='failed', note=? WHERE id=?").run(String(e.message).slice(0, 200), id);
      throw e;
    }
  });

  route("POST", "/api/billing/kocari-activate", ({ user, body }) => {
    need(user, 401, "Lisans etkinleştirmek için giriş yap.");
    const key = String(body.licenseKey || "").trim().toUpperCase();
    need(/^GM-KOC-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(key), 400, "Lisans anahtarı biçimi geçersiz (GM-KOC-XXXX-XXXX-XXXX).");
    db.exec("BEGIN IMMEDIATE");
    try {
      const row = q("SELECT * FROM user_licenses WHERE license_key=? AND plan='kocari_app'").get(key);
      if (!row) { db.exec("COMMIT"); throw new HttpErr(404, "Lisans anahtarı bulunamadı."); }
      if (row.status !== "active") { db.exec("COMMIT"); throw new HttpErr(400, "Bu lisans anahtarı iptal edilmiş veya pasif."); }
      if (row.user_id && row.user_id !== user.id) { db.exec("COMMIT"); throw new HttpErr(409, "Bu lisans anahtarı başka bir hesaba tanımlı."); }
      if (!row.user_id) {
        q("UPDATE user_licenses SET user_id=?, activated_at=datetime('now') WHERE id=? AND user_id IS NULL").run(user.id, row.id);
      }
      db.exec("COMMIT");
      return { ok: true, alreadyActive: row.user_id === user.id, license: pubLicense(q("SELECT * FROM user_licenses WHERE id=?").get(row.id)) };
    } catch (e) {
      try { db.exec("ROLLBACK"); } catch {}
      throw e;
    }
  });

  route("POST", "/api/billing/checkout", async ({ user, body }) => {
    need(user, 401, "Kredi yüklemek için giriş yapın.");
    const pack = q("SELECT * FROM credit_packs WHERE id=? AND active=1").get(String(body.pack || ""));
    need(pack, 404, "Paket bulunamadı.");
    need(["card","havale"].includes(body.method),400,"Ödeme yöntemini seç.");
    if (body.quote) need(body.quote.amount === pack.price && body.quote.credits === pack.credits + (pack.bonus||0),409,"Paket değişti. Güncel tutarı görmek için yeniden aç.");
    const method = body.method === "havale" ? "havale" : "stripe";
    need(method === "havale" ? havaleOn() : cardOn(), 400, method === "havale" ? "Havale/EFT şu an kullanılamıyor." : "Kart ile ödeme şu an kullanılamıyor.");
    const open = q("SELECT COUNT(*) n FROM payments WHERE user_id=? AND status='pending' AND created>datetime('now','-1 day')").get(user.id).n;
    need(open < 5, 429, "Bekleyen çok fazla ödeme talebin var. Önce onları tamamla ya da iptal et.");
    const id = newId(); const credits = pack.credits + (pack.bonus || 0);
    const consentAt = body.termsAccepted === true ? new Date().toISOString() : null;
    const consentVersion = body.termsAccepted === true ? String(body.termsVersion || "2026-12-18").slice(0, 40) : null;
    q("INSERT INTO payments(id,user_id,pack_id,credits,amount,method,reference,product_type,product_code,consent_at,consent_version) VALUES(?,?,?,?,?,?,?,?,?,?,?)").run(id, user.id, pack.id, credits, pack.price, method, method === "havale" ? id : null, "credits", pack.id, consentAt, consentVersion);
    if (method === "havale") { const s = readS(); return { payment: pubPay(q("SELECT * FROM payments WHERE id=?").get(id)), havale: { iban: s.iban, name: s.accountName, bank: s.bank } }; }
    const back = safeReturn(body.returnUrl) + (body.resumeStudio === true ? "#studio" : "#hesabim");
    const reqLocale = String(body.locale || "").trim().toLowerCase();
    const checkoutLocale = ALLOWED_CHECKOUT_LOCALES.includes(reqLocale) ? reqLocale : "tr";
    try {
      const ses = await stripe("POST", "/checkout/sessions", {
        mode: "payment", client_reference_id: id, customer_email: user.email, "metadata[payment_id]": id, "payment_intent_data[metadata][payment_id]": id,
        "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": "try", "line_items[0][price_data][unit_amount]": String(pack.price),
        "line_items[0][price_data][product_data][name]": "Gitmapp " + credits + " kredi" + (pack.bonus ? " (" + pack.bonus + " bonus dahil)" : ""),
        success_url: back + "?odeme=" + id, cancel_url: back + "?odeme=" + id + "&iptal=1", locale: checkoutLocale,
      });
      q("UPDATE payments SET session=? WHERE id=?").run(ses.id, id);
      return { payment: pubPay(q("SELECT * FROM payments WHERE id=?").get(id)), url: ses.url };
    } catch (e) { q("UPDATE payments SET status='failed', note=? WHERE id=?").run(String(e.message).slice(0, 200), id); throw e; }
  });

  const mine = (user, id) => { need(user, 401, "Giriş yapın."); const p = q("SELECT * FROM payments WHERE id=?").get(id); need(p && (p.user_id === user.id || isAdmin(user)), 404, "Ödeme bulunamadı."); return p; };
  route("POST", "/api/billing/payments/:id/verify", async ({ user, params }) => {
    const payment = await verifyStripe(mine(user, params.id));
    const out = { payment: pubPay(payment) };
    if ((payment?.product_type === "pro_license" || payment?.product_type === "app_edition" || payment?.product_type === "kocari_app") && payment?.status === "paid") {
      out.license = pubLicense(q("SELECT * FROM user_licenses WHERE payment_id=?").get(payment.id));
    }
    return out;
  });
  route("POST", "/api/billing/payments/:id/notify", ({ user, params }) => {
    const p = mine(user, params.id); need(p.method === "havale" && p.status === "pending", 400, "Bu ödeme için bildirim yapılamaz.");
    q("UPDATE payments SET notified=datetime('now') WHERE id=?").run(p.id); return { payment: pubPay(q("SELECT * FROM payments WHERE id=?").get(p.id)) };
  });
  route("POST", "/api/billing/payments/:id/cancel", ({ user, params }) => {
    const p = mine(user, params.id); need(p.method === "havale",400,"Kart işlemini ödeme sayfasından yönet."); need(p.status === "pending", 400, "Yalnızca bekleyen ödemeler iptal edilebilir.");
    q("UPDATE payments SET status='cancelled', note='Kullanıcı iptal etti' WHERE id=? AND status='pending'").run(p.id); return { payment: pubPay(q("SELECT * FROM payments WHERE id=?").get(p.id)) };
  });

  // Stripe bildirimi: imza doğrulanır, ödeme tamamlanır
  route("POST", "/api/payments/stripe/webhook", ({ req }) => {
    const whs = secret(readS(), "stripeWebhook"); need(whs, 503, "Webhook yapılandırılmadı.");
    const raw = req.rawBody || Buffer.alloc(0); const sig = String(req.headers["stripe-signature"] || "");
    const parts = Object.fromEntries(sig.split(",").map((x) => x.split("=")).filter((x) => x.length === 2).map(([k, v]) => [k, v])); const t = +parts.t;
    const v1s = sig.split(",").filter((x) => x.startsWith("v1=")).map((x) => x.slice(3));
    const want = crypto.createHmac("sha256", whs).update(t + "." + raw.toString("utf8")).digest("hex");
    need(t && Math.abs(Date.now() / 1000 - t) < 600 && v1s.some((v) => v.length === want.length && crypto.timingSafeEqual(Buffer.from(v), Buffer.from(want))), 400, "İmza geçersiz");
    let ev; try { ev = JSON.parse(raw.toString("utf8")); } catch { need(false, 400, "Geçersiz gövde"); }
    const o = ev.data?.object || {};
    if ((ev.type === "checkout.session.completed" || ev.type === "checkout.session.async_payment_succeeded") && o.payment_status === "paid") {
      const id = o.metadata?.payment_id || o.client_reference_id; const p = id && q("SELECT * FROM payments WHERE id=? AND session=?").get(id, o.id);
      if (p && matchesCheckout(p,o)) finalize(p.id, o.payment_intent || o.id, { intent: o.payment_intent });
    }
    if (ev.type === "checkout.session.expired") { const id = o.metadata?.payment_id; if (id) q("UPDATE payments SET status='failed', note='Ödeme süresi doldu' WHERE id=? AND status='pending'").run(id); }
    return { received: true };
  });

  // ---------- Yönetim ----------
  route("GET", "/api/admin/billing", ({ url }) => {
    const s = readS(); const st = url.searchParams.get("status"); const term = String(url.searchParams.get("q") || "").trim().toLowerCase();
    const where = [], args = [];
    if (STATUS.includes(st)) { where.push("p.status=?"); args.push(st); }
    if (term) { where.push("(LOWER(u.email) LIKE ? OR p.id LIKE ?)"); args.push("%" + term + "%", "%" + term.toUpperCase() + "%"); }
    const rows = q("SELECT p.*, u.email, u.name FROM payments p LEFT JOIN users u ON u.id=p.user_id " + (where.length ? "WHERE " + where.join(" AND ") : "") + " ORDER BY (p.status='pending' AND p.notified IS NOT NULL) DESC, p.created DESC LIMIT 200").all(...args);
    const sum = (w) => q("SELECT COUNT(*) n, COALESCE(SUM(amount),0) a, COALESCE(SUM(credits),0) c FROM payments WHERE " + w).get();
    const used = (w) => q("SELECT COALESCE(-SUM(amount),0) n FROM credit_log WHERE amount<0 AND " + w).get().n;
    const licenses = q("SELECT l.*, u.email, u.name FROM user_licenses l LEFT JOIN users u ON u.id=l.user_id ORDER BY l.activated_at DESC LIMIT 100").all()
      .map((l) => ({ ...pubLicense(l), email: l.email || null, name: l.name || null }));
    return {
      rows: rows.map((r) => ({ ...pubPay(r), reference: r.reference, email: r.email, name: r.name, note: r.note, session: r.session ? "…" + r.session.slice(-6) : null })),
      stats: {
        month: sum("status='paid' AND paid>=datetime('now','start of month')"),
        all: sum("status='paid'"),
        pending: sum("status='pending'"),
        notified: q("SELECT COUNT(*) n FROM payments WHERE status='pending' AND notified IS NOT NULL").get().n,
        usedMonth: used("created>=datetime('now','start of month')"),
        balance: q("SELECT COALESCE(SUM(credits),0) n FROM users").get().n,
        proActive: q("SELECT COUNT(*) n FROM user_licenses WHERE plan='pro' AND status='active'").get().n,
        proRevenueUsdCents: q("SELECT COALESCE(SUM(amount),0) a FROM payments WHERE product_type='pro_license' AND currency='usd' AND status='paid'").get().a,
        kocariActive: q("SELECT COUNT(*) n FROM user_licenses WHERE plan='kocari_app' AND status='active'").get().n,
        kocariRevenueUsdCents: q("SELECT COALESCE(SUM(amount),0) a FROM payments WHERE product_type='kocari_app' AND currency='usd' AND status='paid'").get().a
      },
      packs: packs(true),
      licenses,
      settings: {
        iban: s.iban, usdIban: s.usdIban, swiftCode: s.swiftCode, accountName: s.accountName, bank: s.bank,
        card: s.card !== false, havale: s.havale !== false, signupCredits: s.signupCredits, refCredits: s.refCredits, inviteCredits: s.inviteCredits, inviteDailyCap: s.inviteDailyCap, freeAppLimit: s.freeAppLimit, tiers: { ...tiers },
        proEnabled: s.proEnabled !== false, proTitle: s.proTitle, proSubtitle: s.proSubtitle,
        proPriceUsdCents: s.proPriceUsdCents, proCredits: s.proCredits, usdTryRate: s.usdTryRate,
        supportEmail: s.supportEmail, companyLegalName: s.companyLegalName, companyTaxId: s.companyTaxId, companyAddress: s.companyAddress,
        stripe: {
          secret: !!stripeKey(), secretFromEnv: !!process.env.STRIPE_SECRET_KEY, mode: stripeKey().startsWith("sk_live") ? "live" : stripeKey() ? "test" : null, last4: stripeKey() ? stripeKey().slice(-4) : null,
          webhook: !!secret(s, "stripeWebhook"), webhookUrl: cfg.api + "/api/payments/stripe/webhook"
        }
      },
    };
  });
  route("POST", "/api/admin/billing/settings", ({ body }) => {
    const s = readS(); const n = { ...s };
    for (const k of ["iban", "usdIban", "accountName", "bank", "proTitle", "proSubtitle", "supportEmail", "companyLegalName", "companyTaxId", "companyAddress"]) {
      if (typeof body[k] === "string") n[k] = body[k].trim().slice(0, 160);
    }
    if (n.iban) { n.iban = n.iban.replace(/\s+/g, "").toUpperCase(); need(/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(n.iban), 400, "IBAN geçersiz görünüyor."); n.iban = n.iban.replace(/(.{4})/g, "$1 ").trim(); }
    if (n.usdIban) { n.usdIban = n.usdIban.replace(/\s+/g, "").toUpperCase(); need(/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(n.usdIban), 400, "USD IBAN geçersiz görünüyor."); n.usdIban = n.usdIban.replace(/(.{4})/g, "$1 ").trim(); }
    if (typeof body.swiftCode === "string") {
      const sc = body.swiftCode.replace(/\s+/g, "").toUpperCase().slice(0, 16);
      need(!sc || /^[A-Z0-9]{8,11}$/.test(sc), 400, "SWIFT / BIC kodu 8–11 karakter olmalı.");
      n.swiftCode = sc;
    }
    for (const k of ["card", "havale", "proEnabled"]) if (typeof body[k] === "boolean") n[k] = body[k];
    for (const k of ["signupCredits", "refCredits", "proCredits", "inviteCredits", "inviteDailyCap", "freeAppLimit"]) if (body[k] != null) { const v = Math.floor(+body[k]); need(Number.isFinite(v) && v >= 0 && v <= 100000, 400, "Kredi miktarı 0–100000 olmalı."); n[k] = v; }
    if (body.proPriceUsdCents != null) {
      const v = Math.round(+body.proPriceUsdCents);
      need(Number.isFinite(v) && v >= 100 && v <= 10000000, 400, "Pro fiyatı 1–100000 USD arasında olmalı.");
      n.proPriceUsdCents = v;
    }
    if (body.usdTryRate != null) {
      const v = +body.usdTryRate;
      need(Number.isFinite(v) && v >= 1 && v <= 500, 400, "USD/TRY kuru 1–500 arasında olmalı.");
      n.usdTryRate = Math.round(v * 100) / 100;
    }
    if (body.tiers && typeof body.tiers === "object") { const t = {}; for (const k of ["hizli", "dengeli", "guclu"]) { const v = Math.floor(+body.tiers[k]); need(Number.isFinite(v) && v >= 0 && v <= 1000, 400, "İşlem kredisi 0–1000 olmalı."); t[k] = v; } n.tiers = t; }
    if (typeof body.stripeSecret === "string") { const v = body.stripeSecret.trim(); need(!v || /^(sk|rk)_(test|live)_[A-Za-z0-9]{10,}$/.test(v), 400, "Stripe gizli anahtarı sk_test_… ya da sk_live_… ile başlamalı."); n.stripeSecret = v ? encKey(v) : ""; }
    if (typeof body.stripeWebhook === "string") { const v = body.stripeWebhook.trim(); need(!v || /^whsec_[A-Za-z0-9]{10,}$/.test(v), 400, "Webhook imza anahtarı whsec_… ile başlamalı."); n.stripeWebhook = v ? encKey(v) : ""; }
    writeS(n); applyTiers(); return { ok: true };
  });
  route("POST", "/api/admin/billing/stripe-test", async () => {
    const j = await stripe("GET", "/balance"); return { ok: true, mode: stripeKey().startsWith("sk_live") ? "live" : "test", currencies: (j.available || []).map((b) => b.currency) };
  });
  route("POST", "/api/admin/billing/packs", ({ body }) => {
    need(Array.isArray(body.packs) && body.packs.length >= 1 && body.packs.length <= 8, 400, "1 ile 8 arasında paket olmalı.");
    const clean = body.packs.map((p, i) => {
      const credits = Math.floor(+p.credits), bonus = Math.floor(+(p.bonus || 0)), price = Math.round(+p.price * 100);
      need(credits > 0 && credits <= 1000000 && bonus >= 0 && bonus <= 1000000, 400, "Kredi miktarları geçersiz.");
      need(price >= 1000 && price <= 100000000, 400, "Fiyat en az 10 ₺ olmalı (Stripe alt sınırı).");
      const id = /^[a-z0-9_-]{2,20}$/i.test(p.id || "") ? p.id : "p" + credits + "-" + crypto.randomBytes(2).toString("hex");
      return { id, credits, bonus, price, label: String(p.label || "").slice(0, 30), popular: p.popular ? 1 : 0, active: p.active === false ? 0 : 1, sort: i + 1 };
    });
    need(new Set(clean.map((p) => p.id)).size === clean.length, 400, "Paket kimlikleri benzersiz olmalı.");
    db.exec("BEGIN IMMEDIATE");
    try {
      const keep = new Set(clean.map((p) => p.id));
      for (const p of packs(true)) if (!keep.has(p.id)) q("UPDATE credit_packs SET active=0, sort=99 WHERE id=?").run(p.id); // eski ödemeler için silinmez, gizlenir
      for (const p of clean) q("INSERT INTO credit_packs(id,credits,bonus,price,label,popular,active,sort) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET credits=excluded.credits,bonus=excluded.bonus,price=excluded.price,label=excluded.label,popular=excluded.popular,active=excluded.active,sort=excluded.sort").run(p.id, p.credits, p.bonus, p.price, p.label, p.popular, p.active, p.sort);
      db.exec("COMMIT");
    } catch (e) { db.exec("ROLLBACK"); throw e; }
    return { packs: packs(true) };
  });
  route("POST", "/api/admin/billing/licenses/grant", ({ body }) => {
    const email = String(body.email || "").trim().toLowerCase();
    const userIdParam = String(body.userId || "").trim();
    const unassigned = body.unassigned === true;
    const credits = Math.max(0, Math.min(100000, Math.floor(+(body.credits ?? 0))));
    const note = cleanStr(body.note || "Yönetici lisansı", 120);
    let targetUser = null;
    if (userIdParam) targetUser = q("SELECT id, email, name FROM users WHERE id=?").get(userIdParam);
    else if (email) targetUser = q("SELECT id, email, name FROM users WHERE LOWER(email)=?").get(email);
    if (!unassigned) need(targetUser, 404, "Kullanıcı bulunamadı. Boş anahtar üretmek için atanmamış seçeneğini kullan.");
    const licId = newLicId();
    const plan = ["pro", "app_edition", "kocari_app"].includes(body.plan) ? body.plan : "pro";
    const key = plan === "kocari_app" ? newKocariLicenseKey() : plan === "app_edition" ? newAppLicenseKey() : newLicenseKey();
    const s = readS();
    const priceCents = plan === "kocari_app" ? s.kocariPriceUsdCents : plan === "app_edition" ? s.appEditionPriceUsdCents : s.proPriceUsdCents;
    const label = plan === "kocari_app" ? "Koçari yönetici tanımlaması · " : plan === "app_edition" ? "Gitmapp Uygulaması yönetici tanımlaması · " : "Gitmapp Pro yönetici tanımlaması · ";
    db.exec("BEGIN IMMEDIATE");
    try {
      q("INSERT INTO user_licenses(id,user_id,plan,license_key,status,price_cents,currency,note) VALUES(?,?,?,?,?,?,?,?)")
        .run(licId, targetUser?.id || null, plan, key, "active", priceCents, "usd", note);
      if (targetUser && credits > 0) {
        q("UPDATE users SET credits=COALESCE(credits,0)+? WHERE id=?").run(credits, targetUser.id);
        log(targetUser.id, credits, label + key);
      }
      db.exec("COMMIT");
    } catch (e) { db.exec("ROLLBACK"); throw e; }
    return { license: pubLicense(q("SELECT * FROM user_licenses WHERE id=?").get(licId)), email: targetUser?.email || null };
  });
  route("POST", "/api/admin/billing/licenses/:id/revoke", ({ params, body }) => {
    const row = q("SELECT * FROM user_licenses WHERE id=?").get(params.id);
    need(row, 404, "Lisans bulunamadı.");
    need(row.status === "active", 400, "Yalnızca aktif lisans iptal edilebilir.");
    const note = cleanStr(body?.note || "Yönetici iptali", 120);
    q("UPDATE user_licenses SET status='revoked', revoked_at=datetime('now'), note=? WHERE id=? AND status='active'").run(note, row.id);
    return { license: pubLicense(q("SELECT * FROM user_licenses WHERE id=?").get(row.id)) };
  });

  const adminPay = (id) => { const p = q("SELECT * FROM payments WHERE id=?").get(id); need(p, 404, "Ödeme bulunamadı."); return p; };
  route("POST", "/api/admin/billing/payments/:id/confirm", ({ params, body }) => {
    const p = adminPay(params.id); need(p.status === "pending", 400, "Yalnızca bekleyen ödeme onaylanabilir.");
    const ref = String(body.reference || "").trim().slice(0, 120) || "Yönetici onayı";
    return { payment: pubPay(finalize(p.id, ref).payment) };
  });
  route("POST", "/api/admin/billing/payments/:id/verify", async ({ params }) => ({ payment: pubPay(await verifyStripe(adminPay(params.id))) }));
  route("POST", "/api/admin/billing/payments/:id/cancel", ({ params }) => {
    const p = adminPay(params.id); need(p.status === "pending", 400, "Yalnızca bekleyen ödeme iptal edilebilir.");
    q("UPDATE payments SET status='cancelled', note='Yönetici iptal etti' WHERE id=? AND status='pending'").run(p.id); return { ok: true };
  });
  route("POST", "/api/admin/billing/payments/:id/refund", async ({ params, body }) => {
    const p = adminPay(params.id); need(p.status === "paid", 400, "Yalnızca tamamlanmış ödeme iade edilebilir.");
    if (p.method === "stripe" && body.stripe !== false) { need(p.intent, 400, "Stripe ödeme kimliği yok; iadeyi Stripe panelinden yapıp burada “yalnızca kayıt” seçin."); await stripe("POST", "/refunds", { payment_intent: p.intent, "metadata[payment_id]": p.id }); }
    db.exec("BEGIN IMMEDIATE");
    try {
      if (!q("UPDATE payments SET status='refunded', note=? WHERE id=? AND status='paid'").run("İade · " + String(body.note || "").slice(0, 100), p.id).changes) { db.exec("COMMIT"); return { ok: false }; }
      if (p.user_id && p.credits > 0) {
        const bal = q("SELECT COALESCE(credits,0) c FROM users WHERE id=?").get(p.user_id)?.c || 0;
        const take = Math.min(bal, p.credits);
        if (take) { q("UPDATE users SET credits=credits-? WHERE id=?").run(take, p.user_id); log(p.user_id, -take, "İade · " + p.id); }
      }
      if (p.product_type === "pro_license" || p.product_type === "app_edition" || p.product_type === "kocari_app") {
        q("UPDATE user_licenses SET status='revoked', revoked_at=datetime('now'), note=? WHERE payment_id=? AND status='active'")
          .run("Ödeme iadesi · " + p.id, p.id);
      }
      db.exec("COMMIT");
    } catch (e) { db.exec("ROLLBACK"); throw e; }
    return { ok: true };
  });

  // Müşteri Avı modülü ve Store Launch modülü aynı billing yapısını kullanır
  return {
    signupCredits: () => readS().signupCredits,
    refCredits: () => readS().refCredits,
    stripe,
    cardOn,
    havale: () => { const s = readS(); return havaleOn() ? { iban: s.iban, usdIban: s.usdIban, swiftCode: s.swiftCode, name: s.accountName, bank: s.bank } : null; },
    userProSummary,
    proProductInfo: () => proProductInfo(readS()),
    appEditionProductInfo: () => appEditionProductInfo(readS()),
    kocariProductInfo: () => kocariProductInfo(readS()),
    readSettings: readS
  };
}
