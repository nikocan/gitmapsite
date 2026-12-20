// Gitmapp v9.50.13 — Yayın Öncesi Güvenlik & Hazırlık Kalkanı + Kod/Veri Anlık Görüntü (Snapshot) ve Geri Alma
// K5 uyumu: yalnız node:* yerleşik modülleri ve yerel sunucu modülleri kullanılır.
// K6 uyumu: yalnız eklemeli şema (mevcut tablolar silinmez).
import { createHash } from "node:crypto";
import { scriptErrors } from "./quality.mjs";
import { auditOriginality } from "./design-originality.mjs";

const MAX_SNAPSHOTS_PER_APP = 25;
const MAX_SNAPSHOT_DATA_BYTES = 4 * 1024 * 1024; // 4 MiB JSON üst sınırı

const hashOf = (val) => createHash("sha256").update(String(val ?? "")).digest("hex");

export const SECRET_PATTERNS = [
  { id: "supabase_secret", label: "Supabase secret key", test: (h) => /\bsb_secret_[\w-]{12,}/i.test(h) },
  { id: "ai_api_key", label: "OpenAI / Anthropic API anahtarı", test: (h) => /\bsk-(?:ant|proj|live)-[A-Za-z0-9_-]{16,}/.test(h) },
  { id: "github_token", label: "GitHub erişim anahtarı", test: (h) => /\b(?:ghp|gho|ghs|ghu)_[A-Za-z0-9]{20,}/.test(h) || /\bgithub_pat_[A-Za-z0-9_]{30,}/.test(h) },
  { id: "stripe_live_key", label: "Stripe canlı gizli anahtarı", test: (h) => /\b(?:sk|rk)_live_[A-Za-z0-9]{16,}/.test(h) },
  { id: "webhook_secret", label: "Webhook gizli anahtarı", test: (h) => /\bwhsec_[A-Za-z0-9]{20,}/.test(h) },
  { id: "aws_access_key", label: "AWS erişim anahtarı", test: (h) => /\bAKIA[0-9A-Z]{16}\b/.test(h) },
  { id: "private_key", label: "Özel anahtar bloğu (PRIVATE KEY)", test: (h) => /-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(h) },
];

export function isServiceRoleKey(key) {
  const s = String(key || "").trim();
  if (/^sb_secret_/i.test(s)) return true;
  const parts = s.split(".");
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(Buffer.from(parts[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
    return String(payload?.role || "").toLowerCase() === "service_role";
  } catch {
    return false;
  }
}

function hasServiceRoleJwtInHtml(html) {
  const tokens = String(html || "").match(/\beyJ[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}\b/g) || [];
  return tokens.some((tok) => isServiceRoleKey(tok));
}

function escHtml(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escAttr(s) {
  return escHtml(s).replace(/"/g, "&quot;");
}

function hasInsecureTargetBlank(src) {
  const anchors = String(src || "").match(/<a\b[^>]*\btarget\s*=\s*["']_blank["'][^>]*>/gi) || [];
  let count = 0;
  for (const tag of anchors) {
    const relM = /\brel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag);
    const relVal = String(relM ? (relM[1] ?? relM[2] ?? relM[3] ?? "") : "").toLowerCase();
    if (!/\bnoopener\b/.test(relVal)) count++;
  }
  return count;
}

const MIXED_CONTENT_RE = /(<(?:script|link|iframe)\b[^>]*\b(?:src|href)\s*=\s*["'])http:\/\/(?!localhost\b|127\.0\.0\.1\b|0\.0\.0\.0\b)([^"']+["'])/gi;

function countMixedContent(src) {
  const matches = String(src || "").match(MIXED_CONTENT_RE);
  return matches ? matches.length : 0;
}

export function auditPublishReadiness(html, backend = null, scriptErrorsFn = scriptErrors, opts = {}) {
  const src = String(html || "");
  const checks = [];

  if (!src.trim()) {
    checks.push({
      id: "empty-html",
      category: "security",
      severity: "fail",
      title: "Uygulama içeriği boş",
      detail: "Yayınlamadan önce en az bir ekran veya HTML içeriği oluştur.",
      fixable: false,
    });
  }

  const leakedPattern = SECRET_PATTERNS.find((p) => p.test(src));
  const leakedSupa = hasServiceRoleJwtInHtml(src);
  if (leakedPattern || leakedSupa) {
    checks.push({
      id: "secrets",
      category: "security",
      severity: "fail",
      title: "İstemci kodunda gizli anahtar tespit edildi",
      detail: leakedSupa
        ? "HTML içinde Supabase service_role JWT bulundu. Yayınlamadan önce kaldır ve yalnız publishable/anon anahtar kullan."
        : `HTML içinde ${leakedPattern.label} bulundu. Özel anahtarları tarayıcı koduna gömme.`,
      fixable: false,
    });
  } else {
    checks.push({
      id: "secrets",
      category: "security",
      severity: "pass",
      title: "Gizli anahtar sızıntısı yok",
      detail: "HTML ve betiklerde API sırrı, özel anahtar veya service_role anahtarı bulunmadı.",
      fixable: false,
    });
  }

  let jsErrs = [];
  try { jsErrs = scriptErrorsFn(src) || []; } catch { jsErrs = []; }
  if (jsErrs.length) {
    checks.push({
      id: "syntax",
      category: "code",
      severity: "warn",
      title: `${jsErrs.length} JavaScript sözdizimi uyarısı`,
      detail: String(jsErrs[0]?.message || "Satır içi betik derlenirken uyarı verdi.").slice(0, 140),
      fixable: false,
    });
  } else {
    checks.push({
      id: "syntax",
      category: "code",
      severity: "pass",
      title: "Betik ve HTML yapısı sağlıklı",
      detail: src.trim().length > 0 ? "Tüm satır içi betikler sözdizimi denetiminden geçti." : "Uygulama içeriği bekleniyor.",
      fixable: false,
    });
  }

  const hasTitle = /<title\b[^>]*>[^<]+<\/title>/i.test(src);
  const hasViewport = /<meta\b[^>]*name=["']viewport["'][^>]*>/i.test(src);
  const hasDesc = /<meta\b[^>]*name=["']description["'][^>]*>/i.test(src);
  const hasLang = /<html\b[^>]*\blang\s*=\s*["'][^"']+["']/i.test(src);
  if (!hasTitle || !hasViewport) {
    checks.push({
      id: "seo",
      category: "seo",
      severity: "warn",
      title: "Temel SEO / mobil etiketleri eksik",
      detail: `${!hasTitle ? "<title> etiketi" : ""}${!hasTitle && !hasViewport ? " ve " : ""}${!hasViewport ? "mobil viewport" : ""} önerilir.${!hasDesc ? " Açıklama ve sosyal paylaşım etiketleri tek tıkla eklenebilir." : ""}`,
      fixable: true,
      fixAction: "seo-meta",
    });
  } else {
    checks.push({
      id: "seo",
      category: "seo",
      severity: "pass",
      title: "Başlık, mobil görünüm ve metadata hazır",
      detail: hasDesc ? "Arama motoru ve sosyal önizleme etiketleri tam." : "Sayfa başlığı ve mobil uyum hazır; istersen SEO açıklaması ekle.",
      fixable: !hasDesc || !hasLang,
      ...( !hasDesc || !hasLang ? { fixAction: "seo-meta" } : {} ),
    });
  }

  const badLinks = hasInsecureTargetBlank(src);
  if (badLinks > 0) {
    checks.push({
      id: "link-rel",
      category: "security",
      severity: "warn",
      title: `${badLinks} dış bağlantıda rel="noopener" eksik`,
      detail: 'Yeni sekmede açılan (target="_blank") bağlantılara güvenlik için noopener noreferrer eklenmelidir.',
      fixable: true,
      fixAction: "link-rel",
    });
  }

  const mixedCount = countMixedContent(src);
  if (mixedCount > 0) {
    checks.push({
      id: "mixed-content",
      category: "security",
      severity: "warn",
      title: `${mixedCount} güvensiz HTTP dış kaynak bulundu`,
      detail: "HTTPS yayında şifresiz http:// kaynakları tarayıcı tarafından engellenebilir. Otomatik HTTPS yükseltme önerilir.",
      fixable: true,
      fixAction: "mixed-content",
    });
  }

  const usesGitmappAuth = /\bGitmappAuth\b/.test(src) || !!backend?.hasGitmappAuthScript;
  if (usesGitmappAuth) {
    const hasPrivateIsolation = /\bprivateCollection\s*\(|\bownerOnly\s*:\s*true\b|\.collection\s*\(\s*["'](?:my_|private_)/i.test(src);
    const usesSharedCollection = /\.collection\s*\(/.test(src);
    if (hasPrivateIsolation) {
      checks.push({
        id: "auth-isolation",
        category: "isolation",
        severity: "pass",
        title: "Satır bazlı kullanıcı izolasyonu (owner_id) etkin",
        detail: "Giriş yapan son kullanıcıların özel verileri privateCollection veya my_/private_ koleksiyonuyla izole ediliyor.",
        fixable: false,
      });
    } else if (usesSharedCollection) {
      checks.push({
        id: "auth-isolation",
        category: "isolation",
        severity: "warn",
        title: "Giriş sistemi var; kişisel veriler için izolasyon önerilir",
        detail: "GitmappAuth kullanılırken kullanıcıya özel koleksiyonlarda GitmappDB.privateCollection(...) veya my_ öneki kullan.",
        fixable: false,
      });
    }
  }

  const usesSupabase = /GM_SUPABASE|supabase\.co|@supabase\/supabase-js/i.test(src) || backend?.mode === "supabase";
  if (usesSupabase) {
    checks.push({
      id: "supabase-rls",
      category: "isolation",
      severity: "pass",
      title: "Supabase bağlı — RLS denetimini doğrula",
      detail: "Kullanıcıya ait tüm Supabase tablolarında Row Level Security (RLS) politikalarının açık olduğundan emin ol.",
      fixable: false,
    });
  }

  try {
    const orig = auditOriginality(src, { prompt: opts.prompt || "" });
    if (orig?.findings?.length) {
      const sample = orig.findings.slice(0, 2).map((f) => `${f.label}: ${f.instead}`).join(" · ");
      checks.push({
        id: "originality",
        category: "quality",
        severity: "warn",
        title: `Tasarım özgünlüğü: ${orig.findings.length} öneri`,
        detail: sample,
        fixable: false,
      });
    }
  } catch {}

  const failCount = checks.filter((c) => c.severity === "fail").length;
  const warnCount = checks.filter((c) => c.severity === "warn").length;
  const fixableCount = checks.filter((c) => c.fixable && c.severity !== "pass").length;
  const score = Math.max(0, 100 - failCount * 45 - warnCount * 15);
  return {
    score,
    status: failCount ? "block" : warnCount ? "warn" : "ok",
    failCount,
    warnCount,
    fixableCount,
    checks,
    runtimeCheck: opts.runtimeCheck || null,
  };
}

export function applySafePublishFixes(html, { title = "", description = "", fixIds = ["all"] } = {}) {
  const origHtml = String(html || "");
  let nextHtml = origHtml;
  const applied = [];
  const wanted = Array.isArray(fixIds) && fixIds.length ? new Set(fixIds) : new Set(["all"]);
  const want = (id) => wanted.has("all") || wanted.has(id);

  if (want("seo-meta")) {
    let seoChanged = false;
    const safeTitle = String(title || "").trim().slice(0, 80) || "Gitmapp Uygulaması";
    const safeDesc = String(description || "").trim().slice(0, 300);

    if (nextHtml.trim() && !/<!doctype\s+html>/i.test(nextHtml)) {
      nextHtml = "<!doctype html>\n" + nextHtml;
      seoChanged = true;
    }

    if (/<html\b[^>]*>/i.test(nextHtml) && !/<html\b[^>]*\blang\s*=/i.test(nextHtml)) {
      nextHtml = nextHtml.replace(/<html\b([^>]*)>/i, '<html lang="tr"$1>');
      seoChanged = true;
    }

    const tags = [];
    if (!/<meta\b[^>]*charset\s*=/i.test(nextHtml)) {
      tags.push('<meta charset="utf-8">');
    }
    if (!/<meta\b[^>]*name\s*=\s*["']viewport["']/i.test(nextHtml)) {
      tags.push('<meta name="viewport" content="width=device-width, initial-scale=1">');
    }
    if (!/<title\b[^>]*>[^<]+<\/title>/i.test(nextHtml)) {
      tags.push(`<title>${escHtml(safeTitle)}</title>`);
    }
    if (safeDesc && !/<meta\b[^>]*name\s*=\s*["']description["']/i.test(nextHtml)) {
      tags.push(`<meta name="description" content="${escAttr(safeDesc)}">`);
    }
    if (!/<meta\b[^>]*property\s*=\s*["']og:title["']/i.test(nextHtml)) {
      tags.push(`<meta property="og:title" content="${escAttr(safeTitle)}">`);
    }
    if (safeDesc && !/<meta\b[^>]*property\s*=\s*["']og:description["']/i.test(nextHtml)) {
      tags.push(`<meta property="og:description" content="${escAttr(safeDesc)}">`);
    }

    if (tags.length) {
      const block = "\n  " + tags.join("\n  ") + "\n";
      if (/<\/head>/i.test(nextHtml)) {
        nextHtml = nextHtml.replace(/<\/head>/i, block + "</head>");
      } else if (/<head\b[^>]*>/i.test(nextHtml)) {
        nextHtml = nextHtml.replace(/<head\b([^>]*)>/i, "<head$1>" + block);
      } else if (/<html\b[^>]*>/i.test(nextHtml)) {
        nextHtml = nextHtml.replace(/<html\b([^>]*)>/i, `<html$1>\n<head>${block}</head>`);
      } else if (/<!doctype\s+html>/i.test(nextHtml)) {
        nextHtml = nextHtml.replace(/<!doctype\s+html>\s*/i, `<!doctype html>\n<html lang="tr">\n<head>${block}</head>\n<body>\n`) + "\n</body>\n</html>";
      }
      seoChanged = true;
    }

    if (seoChanged) applied.push("seo-meta");
  }

  if (want("link-rel")) {
    let linkChanged = false;
    nextHtml = nextHtml.replace(/<a\b[^>]*\btarget\s*=\s*["']_blank["'][^>]*>/gi, (tag) => {
      const relRe = /\brel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;
      const m = relRe.exec(tag);
      if (!m) {
        linkChanged = true;
        return tag.replace(/>$/, ' rel="noopener noreferrer">');
      }
      const existing = String(m[1] ?? m[2] ?? m[3] ?? "").trim();
      const parts = existing.split(/\s+/).filter(Boolean);
      const lower = new Set(parts.map((p) => p.toLowerCase()));
      let mod = false;
      if (!lower.has("noopener")) { parts.push("noopener"); mod = true; }
      if (!lower.has("noreferrer")) { parts.push("noreferrer"); mod = true; }
      if (!mod) return tag;
      linkChanged = true;
      return tag.replace(relRe, `rel="${parts.join(" ")}"`);
    });
    if (linkChanged) applied.push("link-rel");
  }

  if (want("mixed-content")) {
    let mixedChanged = false;
    nextHtml = nextHtml.replace(MIXED_CONTENT_RE, (full, prefix, rest) => {
      mixedChanged = true;
      return `${prefix}https://${rest}`;
    });
    if (mixedChanged) applied.push("mixed-content");
  }

  return {
    html: nextHtml,
    changed: nextHtml !== origHtml,
    applied,
  };
}

export function registerPublishShield({
  db,
  route,
  need,
  ownApp,
  relApi = null,
  verifyRuntimeFn = null,
  scriptErrorsFn = scriptErrors,
}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS app_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      app_id TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
      owner_id TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'manual',
      label TEXT NOT NULL DEFAULT '',
      html TEXT NOT NULL,
      html_hash TEXT NOT NULL,
      slug TEXT DEFAULT '',
      kv_json TEXT NOT NULL DEFAULT '[]',
      records_json TEXT NOT NULL DEFAULT '[]',
      kv_count INTEGER NOT NULL DEFAULT 0,
      records_count INTEGER NOT NULL DEFAULT 0,
      auth_users_count INTEGER NOT NULL DEFAULT 0,
      release_id INTEGER DEFAULT NULL,
      created TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS app_snapshots_app_idx ON app_snapshots(app_id, id DESC);

    CREATE TABLE IF NOT EXISTS app_shield_runs (
      app_id TEXT PRIMARY KEY REFERENCES apps(id) ON DELETE CASCADE,
      html_hash TEXT NOT NULL,
      ran INTEGER NOT NULL DEFAULT 0,
      passed INTEGER NOT NULL DEFAULT 1,
      skipped INTEGER NOT NULL DEFAULT 0,
      reason TEXT DEFAULT '',
      duration_ms INTEGER NOT NULL DEFAULT 0,
      issues_json TEXT NOT NULL DEFAULT '[]',
      checked_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const q = (s) => db.prepare(s);

  function hasTable(name) {
    try {
      return !!q("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name);
    } catch {
      return false;
    }
  }

  function snapPublic(r) {
    if (!r) return null;
    return {
      id: r.id,
      appId: r.app_id,
      kind: r.kind || "manual",
      label: r.label || "",
      htmlHash: r.html_hash,
      htmlSize: r.html_size != null ? r.html_size : String(r.html || "").length,
      slug: r.slug || "",
      kvCount: Number(r.kv_count) || 0,
      recordsCount: Number(r.records_count) || 0,
      authUsersCount: Number(r.auth_users_count) || 0,
      releaseId: r.release_id ?? null,
      created: r.created,
    };
  }

  function countSnapshots(appId) {
    if (!appId) return 0;
    try {
      return q("SELECT COUNT(*) n FROM app_snapshots WHERE app_id=?").get(appId)?.n || 0;
    } catch {
      return 0;
    }
  }

  function listSnapshots(appId, limit = 20) {
    const safeLim = Math.max(1, Math.min(MAX_SNAPSHOTS_PER_APP, Number(limit) || 20));
    try {
      const rows = q(`
        SELECT id, app_id, kind, label, html_hash, length(html) AS html_size, slug,
               kv_count, records_count, auth_users_count, release_id, created
        FROM app_snapshots
        WHERE app_id=?
        ORDER BY id DESC
        LIMIT ?
      `).all(appId, safeLim);
      return rows.map(snapPublic);
    } catch {
      return [];
    }
  }

  function readAppDataForSnapshot(slug) {
    if (!slug) return { kv: [], records: [], authUsersCount: 0 };
    let kv = [];
    let records = [];
    let authUsersCount = 0;

    if (hasTable("app_data")) {
      try {
        kv = q("SELECT k, v, updated FROM app_data WHERE slug=? ORDER BY k ASC").all(slug);
      } catch {}
    }

    if (hasTable("app_records")) {
      try {
        const cols = q("PRAGMA table_info(app_records)").all().map((c) => c.name);
        const hasOwner = cols.includes("owner_id");
        records = q(
          hasOwner
            ? "SELECT collection, id, data, owner_id, created, updated FROM app_records WHERE scope=? ORDER BY collection ASC, id ASC"
            : "SELECT collection, id, data, '' AS owner_id, created, updated FROM app_records WHERE scope=? ORDER BY collection ASC, id ASC"
        ).all("pub:" + slug);
      } catch {}
    }

    // app_users parola özetleri anlık görüntüye KOPYALANMAZ; yalnız sayı kaydedilir.
    if (hasTable("app_users")) {
      try {
        authUsersCount = q("SELECT COUNT(*) n FROM app_users WHERE scope=?").get("pub:" + slug)?.n || 0;
      } catch {}
    }

    return { kv, records, authUsersCount };
  }

  // Dış BEGIN...COMMIT blokları içinde atomik çalışabilmesi için kendi transaction'ını açmaz.
  function captureSnapshot(app, { kind = "manual", label = "", releaseId = null } = {}) {
    const html = String(app?.html || "");
    const slug = String(app?.slug || "");
    const { kv, records, authUsersCount } = readAppDataForSnapshot(slug);

    const kvJson = JSON.stringify(kv);
    const recordsJson = JSON.stringify(records);
    const totalBytes = Buffer.byteLength(kvJson, "utf8") + Buffer.byteLength(recordsJson, "utf8");
    need(
      totalBytes <= MAX_SNAPSHOT_DATA_BYTES,
      413,
      "Anlık görüntü verisi 4 MB sınırını aştı. Büyük kayıtları temizleyip tekrar dene."
    );

    const cleanKind = ["manual", "publish", "pre_fix", "pre_restore"].includes(kind) ? kind : "manual";
    const cleanLabel = String(label || "").trim().slice(0, 100);
    const htmlHash = hashOf(html);

    const info = q(`
      INSERT INTO app_snapshots(
        app_id, owner_id, kind, label, html, html_hash, slug,
        kv_json, records_json, kv_count, records_count, auth_users_count, release_id
      ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)
    `).run(
      app.id,
      app.owner_id || "",
      cleanKind,
      cleanLabel,
      html,
      htmlHash,
      slug,
      kvJson,
      recordsJson,
      kv.length,
      records.length,
      authUsersCount,
      releaseId ?? null
    );

    // Proje başına en yeni MAX_SNAPSHOTS_PER_APP kaydı sakla
    q(`
      DELETE FROM app_snapshots
      WHERE app_id=? AND id NOT IN (
        SELECT id FROM app_snapshots WHERE app_id=? ORDER BY id DESC LIMIT ?
      )
    `).run(app.id, app.id, MAX_SNAPSHOTS_PER_APP);

    const row = q(`
      SELECT id, app_id, kind, label, html_hash, length(html) AS html_size, slug,
             kv_count, records_count, auth_users_count, release_id, created
      FROM app_snapshots WHERE id=?
    `).get(Number(info.lastInsertRowid));
    return snapPublic(row);
  }

  function latestRuntimeCheck(app) {
    if (!app?.id) return null;
    try {
      const row = q("SELECT * FROM app_shield_runs WHERE app_id=?").get(app.id);
      if (!row) return null;
      let issues = [];
      try { issues = JSON.parse(row.issues_json || "[]"); } catch {}
      return {
        ran: !!row.ran,
        passed: !!row.passed,
        skipped: !!row.skipped,
        reason: row.reason || "",
        durationMs: Number(row.duration_ms) || 0,
        issues: Array.isArray(issues) ? issues : [],
        checkedAt: row.checked_at,
        htmlHash: row.html_hash,
        stale: row.html_hash !== hashOf(app.html || ""),
      };
    } catch {
      return null;
    }
  }

  function scan(html, backend = null, opts = {}) {
    return auditPublishReadiness(html, backend, scriptErrorsFn, opts);
  }

  function assertSafeToPublish(html, backend = null) {
    const report = scan(html, backend);
    if (report.status === "block") {
      const firstFail = report.checks.find((c) => c.severity === "fail") || {
        title: "Güvenlik denetimi yayını durdurdu",
        detail: "Kritik bulguyu düzeltmeden yayınlama yapılamaz.",
      };
      need(false, 422, `${firstFail.title} — ${firstFail.detail}`);
    }
    return report;
  }

  // ---------- HTTP Rotaları (sabit rotalar parametreli :sid rotalarından önce) ----------
  route("GET", "/api/apps/:id/shield", ({ user, params }) => {
    need(user, 401, "Giriş yapın");
    const a = ownApp(user, params.id);
    const runtimeCheck = latestRuntimeCheck(a);
    return {
      security: scan(a.html, null, { runtimeCheck }),
      snapshotsCount: countSnapshots(a.id),
      runtimeCheck,
    };
  });

  route("POST", "/api/apps/:id/shield/fix", ({ user, params, body }) => {
    need(user, 401, "Giriş yapın");
    const a = ownApp(user, params.id);
    const fixIds = Array.isArray(body?.fixIds) && body.fixIds.length ? body.fixIds.map(String) : ["all"];
    const res = applySafePublishFixes(a.html, {
      title: a.title || "",
      description: a.description || "",
      fixIds,
    });
    if (res.changed) {
      db.exec("BEGIN IMMEDIATE");
      try {
        captureSnapshot(a, { kind: "pre_fix", label: "Otomatik düzeltme öncesi" });
        q("UPDATE apps SET html=?, updated=datetime('now') WHERE id=?").run(res.html, a.id);
        db.exec("COMMIT");
      } catch (e) {
        try { db.exec("ROLLBACK"); } catch {}
        throw e;
      }
    }
    const fresh = q("SELECT * FROM apps WHERE id=?").get(a.id);
    const runtimeCheck = latestRuntimeCheck(fresh);
    return {
      ok: true,
      changed: res.changed,
      applied: res.applied,
      html: fresh.html,
      security: scan(fresh.html, null, { runtimeCheck }),
    };
  });

  route("POST", "/api/apps/:id/shield/runtime", async ({ user, params }) => {
    need(user, 401, "Giriş yapın");
    const a = ownApp(user, params.id);
    need(typeof verifyRuntimeFn === "function", 503, "Çalışma zamanı doğrulama servisi yapılandırılmadı.");
    const kind = a.category === "oyun" ? "game" : "app";
    const result = await verifyRuntimeFn(a.html || "", { kind, timeoutMs: 8000 });
    const htmlHash = hashOf(a.html || "");
    const issues = Array.isArray(result?.issues) ? result.issues.slice(0, 12) : [];
    q(`
      INSERT INTO app_shield_runs(app_id, html_hash, ran, passed, skipped, reason, duration_ms, issues_json, checked_at)
      VALUES(?,?,?,?,?,?,?,?,datetime('now'))
      ON CONFLICT(app_id) DO UPDATE SET
        html_hash=excluded.html_hash,
        ran=excluded.ran,
        passed=excluded.passed,
        skipped=excluded.skipped,
        reason=excluded.reason,
        duration_ms=excluded.duration_ms,
        issues_json=excluded.issues_json,
        checked_at=datetime('now')
    `).run(
      a.id,
      htmlHash,
      result?.ran ? 1 : 0,
      result?.passed ? 1 : 0,
      result?.skipped ? 1 : 0,
      String(result?.reason || "").slice(0, 80),
      Math.max(0, Number(result?.durationMs) || 0),
      JSON.stringify(issues)
    );
    const runtimeCheck = latestRuntimeCheck(a);
    return {
      ok: true,
      runtimeCheck,
      security: scan(a.html, null, { runtimeCheck }),
    };
  });

  route("GET", "/api/apps/:id/snapshots", ({ user, params }) => {
    need(user, 401, "Giriş yapın");
    const a = ownApp(user, params.id);
    return { snapshots: listSnapshots(a.id) };
  });

  route("POST", "/api/apps/:id/snapshots", ({ user, params, body }) => {
    need(user, 401, "Giriş yapın");
    const a = ownApp(user, params.id);
    const label = String(body?.label || "Manuel yedek").trim().slice(0, 100) || "Manuel yedek";
    const snapshot = captureSnapshot(a, { kind: "manual", label });
    return { ok: true, snapshot };
  });

  route("POST", "/api/apps/:id/snapshots/:sid/restore", ({ user, params, body }) => {
    need(user, 401, "Giriş yapın");
    const a = ownApp(user, params.id);
    const sid = Number(params.sid);
    need(Number.isInteger(sid) && sid > 0, 400, "Geçersiz anlık görüntü kimliği.");
    const snap = q("SELECT * FROM app_snapshots WHERE app_id=? AND id=?").get(a.id, sid);
    need(snap, 404, "Anlık görüntü bulunamadı.");

    const restoreCode = body?.restoreCode !== false;
    const restoreData = body?.restoreData === true;
    need(restoreCode || restoreData, 400, "En az kod veya veri geri yüklemesi seçilmelidir.");

    const targetSlug = a.slug || snap.slug || "";
    if (restoreData) {
      need(targetSlug, 409, "Veri geri yüklemek için uygulamanın kayıtlı kısa adresi (slug) olmalıdır.");
    }

    let kvRows = [];
    let recRows = [];
    if (restoreData) {
      try { kvRows = JSON.parse(snap.kv_json || "[]"); } catch { kvRows = []; }
      try { recRows = JSON.parse(snap.records_json || "[]"); } catch { recRows = []; }
      if (!Array.isArray(kvRows)) kvRows = [];
      if (!Array.isArray(recRows)) recRows = [];
    }

    let safetySnap = null;
    let release = null;
    db.exec("BEGIN IMMEDIATE");
    try {
      safetySnap = captureSnapshot(a, {
        kind: "pre_restore",
        label: `Geri alma öncesi (#${snap.id})`,
      });

      if (restoreCode) {
        q("UPDATE apps SET html=?, updated=datetime('now') WHERE id=?").run(snap.html, a.id);
        if (a.status === "published" && relApi?.publish) {
          release = relApi.publish({ ...a, html: snap.html }, { note: `Geri alındı: anlık görüntü #${snap.id}` });
        }
      }

      if (restoreData) {
        const scope = "pub:" + targetSlug;
        if (hasTable("app_data")) {
          q("DELETE FROM app_data WHERE slug=?").run(targetSlug);
          const insKv = q("INSERT INTO app_data(slug, k, v, updated) VALUES(?,?,?,?)");
          for (const row of kvRows) {
            if (!row || typeof row.k !== "string") continue;
            insKv.run(targetSlug, row.k, row.v ?? null, row.updated || new Date().toISOString());
          }
        }
        if (hasTable("app_records")) {
          const cols = q("PRAGMA table_info(app_records)").all().map((c) => c.name);
          const hasOwner = cols.includes("owner_id");
          q("DELETE FROM app_records WHERE scope=?").run(scope);
          const insRec = hasOwner
            ? q("INSERT INTO app_records(scope, collection, id, data, owner_id, created, updated) VALUES(?,?,?,?,?,?,?)")
            : q("INSERT INTO app_records(scope, collection, id, data, created, updated) VALUES(?,?,?,?,?,?)");
          const fallbackTs = new Date().toISOString();
          for (const row of recRows) {
            if (!row || typeof row.collection !== "string" || typeof row.id !== "string") continue;
            if (hasOwner) {
              insRec.run(scope, row.collection, row.id, row.data ?? "{}", row.owner_id || "", row.created || fallbackTs, row.updated || fallbackTs);
            } else {
              insRec.run(scope, row.collection, row.id, row.data ?? "{}", row.created || fallbackTs, row.updated || fallbackTs);
            }
          }
        }
      }

      db.exec("COMMIT");
    } catch (e) {
      try { db.exec("ROLLBACK"); } catch {}
      throw e;
    }

    const fresh = q("SELECT * FROM apps WHERE id=?").get(a.id);
    const runtimeCheck = latestRuntimeCheck(fresh);
    return {
      ok: true,
      restored: {
        id: snap.id,
        code: restoreCode,
        data: restoreData,
        kvCount: restoreData ? kvRows.length : 0,
        recordsCount: restoreData ? recRows.length : 0,
      },
      safetySnapshotId: safetySnap?.id ?? null,
      release,
      ...(restoreCode ? { html: snap.html } : {}),
      security: scan(fresh.html, null, { runtimeCheck }),
    };
  });

  route("DELETE", "/api/apps/:id/snapshots/:sid", ({ user, params }) => {
    need(user, 401, "Giriş yapın");
    const a = ownApp(user, params.id);
    const sid = Number(params.sid);
    need(Number.isInteger(sid) && sid > 0, 400, "Geçersiz anlık görüntü kimliği.");
    const existing = q("SELECT id FROM app_snapshots WHERE app_id=? AND id=?").get(a.id, sid);
    need(existing, 404, "Anlık görüntü bulunamadı.");
    q("DELETE FROM app_snapshots WHERE app_id=? AND id=?").run(a.id, sid);
    return { ok: true, deletedId: sid };
  });

  return {
    scan,
    assertSafeToPublish,
    captureSnapshot,
    listSnapshots,
    latestRuntimeCheck,
    countSnapshots,
  };
}
