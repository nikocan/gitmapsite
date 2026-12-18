import crypto from "node:crypto";

export const LEGAL_VERSION = "2026-12-18";
export const REPORT_CATEGORIES = ["ai_harmful", "store_abuse", "copyright", "privacy", "security", "other"];
export const REPORT_STATUSES = ["acik", "inceleniyor", "cozuldu", "reddedildi"];

const SUBPROCESSORS = [
  { name: "OpenAI", role: "Metin, kod ve ses üretimi dil modelleri", region: "ABD / Küresel", dpa: "https://openai.com/policies/business-terms" },
  { name: "Google Gemini", role: "Çok kipli yapay zekâ modelleri ve Workspace bağlantısı", region: "ABD / AB", dpa: "https://cloud.google.com/terms/data-processing-addendum" },
  { name: "OpenRouter", role: "Çoklu model yönlendirme ve yedekleme (yalnız yapılandırıldığında)", region: "ABD / Küresel", dpa: "https://openrouter.ai/privacy" },
  { name: "Stripe", role: "Kart ile kredi ve hizmet ödemeleri (PCI-DSS Level 1)", region: "AB / ABD / Küresel", dpa: "https://stripe.com/privacy" },
  { name: "GitHub", role: "Kod deposu senkronizasyonu, dallar ve PR iş akışları", region: "ABD / Küresel", dpa: "https://docs.github.com/site-policy/privacy-policies" },
  { name: "Hostinger / VPS Altyapısı", role: "Uygulama barındırma, API sunucusu ve yedekleme", region: "AB / Litvanya & Almanya", dpa: "https://www.hostinger.com/privacy-policy" },
];

export function registerCompliance({ db, route, need, rid, isAdmin, checkPw, adminEmail = "", siteUrl = "https://gitmapp.com" }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS compliance_reports(
      id TEXT PRIMARY KEY,
      created TEXT DEFAULT (datetime('now')),
      user_id TEXT,
      reporter_email TEXT,
      category TEXT NOT NULL,
      target_type TEXT,
      target_id TEXT,
      details TEXT NOT NULL,
      status TEXT DEFAULT 'acik',
      resolution_note TEXT,
      resolved_at TEXT
    );
    CREATE INDEX IF NOT EXISTS compliance_reports_status ON compliance_reports(status, created);
    CREATE TABLE IF NOT EXISTS account_deletions(
      id TEXT PRIMARY KEY,
      deleted_at TEXT DEFAULT (datetime('now')),
      user_hash TEXT NOT NULL,
      reason TEXT,
      anonymized_payments INTEGER DEFAULT 0,
      anonymized_orders INTEGER DEFAULT 0
    );
  `);

  for (const col of ["terms_accepted_at TEXT", "terms_version TEXT", "privacy_version TEXT"]) {
    try { db.exec(`ALTER TABLE users ADD COLUMN ${col}`); } catch {}
  }

  const q = (sql) => db.prepare(sql);
  const cleanSite = String(siteUrl || "https://gitmapp.com").replace(/\/+$/, "");

  const existingTables = () => {
    try {
      return new Set(q("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name));
    } catch {
      return new Set();
    }
  };

  const columnsOf = (table) => {
    try {
      return new Set(q(`PRAGMA table_info("${String(table).replace(/"/g, "")}")`).all().map((c) => c.name));
    } catch {
      return new Set();
    }
  };

  const safeAll = (table, sql, ...args) => {
    if (!existingTables().has(table)) return [];
    try { return q(sql).all(...args); } catch { return []; }
  };

  const reportBuckets = new Map();
  const checkReportRate = (key) => {
    const now = Date.now();
    const list = (reportBuckets.get(key) || []).filter((ts) => now - ts < 3600_000);
    need(list.length < 15, 429, "Çok fazla bildirim gönderildi. Lütfen daha sonra tekrar deneyin.");
    list.push(now);
    reportBuckets.set(key, list);
  };

  route("GET", "/api/legal/meta", () => ({
    ok: true,
    version: LEGAL_VERSION,
    effectiveDate: LEGAL_VERSION,
    controller: {
      name: "Gitmapp Platform Yönetimi (İnflueTech / Gitmapp)",
      contactEmail: "destek@gitmapp.com",
      privacyEmail: "kvkk@gitmapp.com",
      securityEmail: "security@gitmapp.com",
      website: cleanSite,
    },
    docs: {
      portal: `${cleanSite}/yasal/`,
      privacy: `${cleanSite}/yasal/#gizlilik`,
      kvkk: `${cleanSite}/yasal/#kvkk`,
      terms: `${cleanSite}/yasal/#kullanim-kosullari`,
      distanceSales: `${cleanSite}/yasal/#mesafeli-satis`,
      cookies: `${cleanSite}/yasal/#cerez`,
      aiTransparency: `${cleanSite}/yasal/#yapay-zeka`,
      accountDeletion: `${cleanSite}/yasal/#hesap-silme`,
      security: `${cleanSite}/yasal/#guvenlik`,
    },
    subprocessors: SUBPROCESSORS,
    aiDisclosure: {
      regulation: "EU AI Act Article 50",
      statement: "Gitmapp üzerindeki kod, arayüz, metin, görsel ve sesli yanıtlar yapay zekâ modelleri tarafından üretilir ve insan incelemesine tabidir.",
      humanApprovalGates: ["payment_checkout", "external_email_send", "live_publish", "account_deletion"],
    },
    reportCategories: REPORT_CATEGORIES,
  }));

  route("POST", "/api/me/consent", ({ user, body }) => {
    need(user, 401, "Giriş yapın.");
    const termsVersion = String(body?.termsVersion || LEGAL_VERSION).trim().slice(0, 32) || LEGAL_VERSION;
    const privacyVersion = String(body?.privacyVersion || LEGAL_VERSION).trim().slice(0, 32) || LEGAL_VERSION;
    const acceptedAt = new Date().toISOString().replace("T", " ").slice(0, 19);
    q("UPDATE users SET terms_accepted_at=?, terms_version=?, privacy_version=? WHERE id=?")
      .run(acceptedAt, termsVersion, privacyVersion, user.id);
    return {
      ok: true,
      termsAcceptedAt: acceptedAt,
      termsVersion,
      privacyVersion,
    };
  });

  route("GET", "/api/me/export", ({ user }) => {
    need(user, 401, "Verilerinizi indirmek için giriş yapın.");
    const fresh = q("SELECT id,email,name,nickname,role,instructions,email_verified,github_login,google_sub,credits,prefs,created,terms_accepted_at,terms_version,privacy_version FROM users WHERE id=?").get(user.id);
    need(fresh, 404, "Hesap bulunamadı.");

    let prefs = {};
    try { prefs = JSON.parse(fresh.prefs || "{}"); } catch {}

    return {
      exportedAt: new Date().toISOString(),
      legalVersion: LEGAL_VERSION,
      format: "GDPR-Art20 / KVKK-Art11",
      profile: {
        id: fresh.id,
        email: fresh.email,
        name: fresh.name || "",
        nickname: fresh.nickname || "",
        role: fresh.role || "",
        instructions: fresh.instructions || "",
        emailVerified: !!fresh.email_verified,
        githubLogin: fresh.github_login || null,
        googleConnected: !!fresh.google_sub,
        credits: fresh.credits ?? 0,
        prefs,
        createdAt: fresh.created,
      },
      consent: {
        termsAcceptedAt: fresh.terms_accepted_at || null,
        termsVersion: fresh.terms_version || null,
        privacyVersion: fresh.privacy_version || null,
      },
      connectedKeyProviders: safeAll("user_keys", "SELECT provider,last4,created FROM user_keys WHERE user_id=?", user.id),
      billingProfile: safeAll("billing_profiles", "SELECT full_name,company_name,tax_office,tax_id,country,city,address,email,phone,updated FROM billing_profiles WHERE user_id=?", user.id)[0] || null,
      licenses: safeAll("user_licenses", "SELECT id,plan,license_key,status,payment_id,price_cents,currency,activated_at,revoked_at FROM user_licenses WHERE user_id=? ORDER BY activated_at DESC", user.id),
      apps: safeAll("apps", "SELECT id,title,slug,description,category,status,listed,github_repo,pages_url,created,updated,published_at FROM apps WHERE owner_id=? ORDER BY updated DESC", user.id),
      personalAgents: safeAll("dot_agents", "SELECT id,name,role_title,category,active,created,updated FROM dot_agents WHERE owner_id=? ORDER BY updated DESC", user.id),
      orders: safeAll("orders", "SELECT id,created,updated,status,brand,total,monthly,live_url FROM orders WHERE user_id=? ORDER BY created DESC", user.id),
      payments: safeAll("payments", "SELECT id,pack_id,credits,amount,currency,method,status,created,paid,reference FROM payments WHERE user_id=? ORDER BY created DESC", user.id),
      creditLog: safeAll("credit_log", "SELECT created,amount,reason FROM credit_log WHERE user_id=? ORDER BY id DESC LIMIT 500", user.id),
      usage: safeAll("usage", "SELECT created,kind,provider,model,tokens,credits FROM usage WHERE user_id=? ORDER BY id DESC LIMIT 500", user.id),
    };
  });

  function deleteAccountHandler({ user, body }) {
    need(user, 401, "Giriş yapın.");
    const adminLower = String(adminEmail || "").trim().toLowerCase();
    const userLower = String(user.email || "").trim().toLowerCase();
    need(!(adminLower && userLower === adminLower), 403, "Sistem yönetici hesabı uygulama içinden silinemez; sunucu yönetiminden devredilmelidir.");

    const fresh = q("SELECT * FROM users WHERE id=?").get(user.id);
    need(fresh, 404, "Hesap bulunamadı.");

    if (fresh.pass) {
      const pw = typeof body?.password === "string" ? body.password : "";
      need(pw && checkPw(pw, fresh.pass), 403, "Hesabı kalıcı olarak silmek için mevcut şifreni doğru girmelisin.");
    } else {
      const normConfirm = String(body?.confirm || "").trim().replace(/İ/g, "I").replace(/ı/g, "i").toUpperCase();
      need(["HESABIMI SIL", "DELETE MY ACCOUNT"].includes(normConfirm), 400, 'Hesabı silmek için onay alanına "HESABIMI SIL" yazmalısın.');
    }

    const reason = String(body?.reason || "").trim().slice(0, 300) || "kullanici_talebi";
    const userHash = crypto.createHash("sha256").update(`${fresh.id}:${userLower}`).digest("hex");
    const tables = existingTables();

    let anonymizedPayments = 0;
    let anonymizedOrders = 0;

    db.exec("BEGIN IMMEDIATE");
    try {
      // 1) Yasal muhasebe/fatura kayıtlarını (VUK/TTK) anonimleştirerek koru, kişisel bağı kaldır.
      if (tables.has("payments")) {
        const payCols = columnsOf("payments");
        if (payCols.has("user_id")) {
          const snapSql = payCols.has("billing_snapshot") ? ", billing_snapshot=NULL" : "";
          anonymizedPayments = q(`UPDATE payments SET user_id=NULL, note=COALESCE(NULLIF(note,''),'[hesap silindi]')${snapSql} WHERE user_id=?`).run(fresh.id).changes;
        }
      }
      if (tables.has("orders")) {
        const ordCols = columnsOf("orders");
        if (ordCols.has("user_id")) {
          anonymizedOrders = q("UPDATE orders SET user_id=NULL, customer_name='[silindi]', email=NULL, phone=NULL WHERE user_id=?").run(fresh.id).changes;
        }
      }
      if (tables.has("compliance_reports")) {
        q("UPDATE compliance_reports SET user_id=NULL, reporter_email=NULL WHERE user_id=?").run(fresh.id);
      }

      // 2) Önce users satırını sil — ON DELETE CASCADE tüm ilişkili tabloları bağımlılık sırasıyla temizler.
      const deletedUsers = q("DELETE FROM users WHERE id=?").run(fresh.id).changes;
      need(deletedUsers > 0, 404, "Hesap silinemedi.");

      // 3) FK cascade kapsamı dışındaki kalan tablolarda artık kişisel kayıt kalmadığından emin ol.
      const preserveTables = new Set(["users", "payments", "orders", "compliance_reports", "account_deletions", "user_licenses"]);
      const cleanResiduals = () => {
        for (const tbl of tables) {
          if (preserveTables.has(tbl)) continue;
          const cols = columnsOf(tbl);
          const safeTbl = `"${tbl.replace(/"/g, "")}"`;
          if (cols.has("user_id")) {
            try { q(`DELETE FROM ${safeTbl} WHERE user_id=?`).run(fresh.id); } catch {}
          }
          if (cols.has("owner_id")) {
            try { q(`DELETE FROM ${safeTbl} WHERE owner_id=?`).run(fresh.id); } catch {}
          }
        }
      };
      cleanResiduals();
      cleanResiduals();

      // 4) Anonim SHA-256 silme denetim kaydı oluştur (kişisel veri tutmaz).
      q("INSERT INTO account_deletions(id,user_hash,reason,anonymized_payments,anonymized_orders) VALUES(?,?,?,?,?)")
        .run(rid(12), userHash, reason, anonymizedPayments, anonymizedOrders);

      db.exec("COMMIT");
    } catch (e) {
      try { db.exec("ROLLBACK"); } catch {}
      throw e;
    }

    return {
      ok: true,
      deleted: true,
      anonymizedPayments,
      anonymizedOrders,
      deletedAt: new Date().toISOString(),
    };
  }

  route("DELETE", "/api/me", deleteAccountHandler);
  route("POST", "/api/me/delete", deleteAccountHandler);

  route("POST", "/api/legal/report", ({ req, user, body }) => {
    const ip = String(req?.headers?.["x-real-ip"] || req?.headers?.["x-forwarded-for"] || req?.socket?.remoteAddress || "local").split(",")[0].trim();
    checkReportRate(user?.id || ip || "anon");

    const category = String(body?.category || "").trim();
    need(REPORT_CATEGORIES.includes(category), 400, "Geçerli bir bildirim kategorisi seçin.");
    const details = String(body?.details || "").trim();
    need(details.length >= 10 && details.length <= 2000, 400, "Açıklama 10 ile 2000 karakter arasında olmalı.");

    const targetType = String(body?.targetType || "other").trim().slice(0, 40);
    const targetId = String(body?.targetId || "").trim().slice(0, 120);
    const rawEmail = String(body?.email || user?.email || "").trim().toLowerCase().slice(0, 200);
    const reporterEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) ? rawEmail : null;

    const id = "RPT-" + rid(10);
    q("INSERT INTO compliance_reports(id,user_id,reporter_email,category,target_type,target_id,details) VALUES(?,?,?,?,?,?,?)")
      .run(id, user?.id || null, reporterEmail, category, targetType, targetId, details);

    return { ok: true, reportId: id, status: "acik" };
  });

  route("GET", "/api/admin/compliance/reports", ({ user, url }) => {
    need(user, 401, "Giriş yapın.");
    need(isAdmin(user), 403, "Yönetici yetkisi gerekli.");
    const st = String(url?.searchParams?.get("status") || "").trim();
    const rows = REPORT_STATUSES.includes(st)
      ? q("SELECT * FROM compliance_reports WHERE status=? ORDER BY created DESC LIMIT 100").all(st)
      : q("SELECT * FROM compliance_reports ORDER BY created DESC LIMIT 100").all();
    return { ok: true, reports: rows };
  });

  route("PATCH", "/api/admin/compliance/reports/:id", ({ user, params, body }) => {
    need(user, 401, "Giriş yapın.");
    need(isAdmin(user), 403, "Yönetici yetkisi gerekli.");
    const row = q("SELECT * FROM compliance_reports WHERE id=?").get(params.id);
    need(row, 404, "Bildirim bulunamadı.");
    const nextStatus = String(body?.status || row.status).trim();
    need(REPORT_STATUSES.includes(nextStatus), 400, "Geçersiz bildirim durumu.");
    const note = String(body?.resolutionNote ?? body?.note ?? "").trim().slice(0, 500);
    const resolvedAt = ["cozuldu", "reddedildi"].includes(nextStatus) ? new Date().toISOString().replace("T", " ").slice(0, 19) : row.resolved_at;
    q("UPDATE compliance_reports SET status=?, resolution_note=?, resolved_at=? WHERE id=?")
      .run(nextStatus, note || row.resolution_note, resolvedAt, row.id);
    return { ok: true, report: q("SELECT * FROM compliance_reports WHERE id=?").get(row.id) };
  });
}
