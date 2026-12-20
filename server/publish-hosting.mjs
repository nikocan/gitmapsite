// Gitmapp v9.5.0 — Yayınlama, Özel Alan Adı, DNS Doğrulama, Hosting & Supabase Bağlantı Merkezi
import { randomBytes } from "node:crypto";
import dnsPromises from "node:dns/promises";
import tls from "node:tls";
import { scriptErrors } from "./quality.mjs";
import { injectConnectorIntoHtml } from "./repo-pipeline.mjs";

export function probeDomainTls(domain, timeoutMs = 3000) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (res) => {
      if (settled) return;
      settled = true;
      try { socket.destroy(); } catch {}
      resolve(res);
    };
    const socket = tls.connect({ host: domain, port: 443, servername: domain, rejectUnauthorized: true }, () => {
      finish(socket.authorized ? { ok: true } : { ok: false, reason: String(socket.authorizationError || "unauthorized") });
    });
    socket.setTimeout(timeoutMs, () => finish({ ok: false, reason: "timeout" }));
    socket.on("error", (err) => finish({ ok: false, reason: String(err?.code || err?.message || "tls_error") }));
  });
}

const DOMAIN_LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const DOMAIN_TLD_RE = /^[a-z]{2,24}$/;
const TWO_PART_SUFFIX = /\.(?:com|net|org|edu|gov|bel|pol|av|dr|gen|biz|info|tv|web|name)\.tr$|\.(?:co|org|ac|gov)\.uk$/i;
const SAFE_SUPA_URL = /^https:\/\/([a-z0-9-]{4,64})\.supabase\.(co|in|net)\/?$/i;
const SAFE_PUBLISHABLE_KEY = /^(sb_publishable_[\w-]{12,240}|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,})$/;

const SECRET_PREFIXES = [
  { label: "Supabase secret key", test: (h) => /\bsb_secret_[\w-]{12,}/i.test(h) },
  { label: "OpenAI / Anthropic API anahtarı", test: (h) => /\bsk-(?:ant|proj|live)-[A-Za-z0-9_-]{16,}/.test(h) },
  { label: "GitHub erişim anahtarı", test: (h) => /\b(?:ghp|gho|ghs|ghu)_[A-Za-z0-9]{20,}/.test(h) },
  { label: "Özel anahtar bloğu (PRIVATE KEY)", test: (h) => /-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(h) }
];

export function normalizeDomain(raw, appHost = "app.gitmapp.com") {
  let d = String(raw || "").trim().toLowerCase();
  d = d.replace(/^https?:\/\//i, "").split(/[/?#]/)[0].replace(/\.+$/, "").trim();
  if (!d || d.length < 4 || d.length > 253) return "";
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(d) || d.includes(":")) return "";
  if (d === "localhost" || d.endsWith(".local") || d.endsWith(".internal") || d.endsWith(".localhost")) return "";
  const hostBare = String(appHost || "app.gitmapp.com").toLowerCase();
  if (d === "gitmapp.com" || d.endsWith(".gitmapp.com") || d === hostBare) return "";
  const labels = d.split(".");
  if (labels.length < 2) return "";
  if (!labels.every((l) => DOMAIN_LABEL_RE.test(l))) return "";
  if (!DOMAIN_TLD_RE.test(labels[labels.length - 1])) return "";
  return d;
}

export function splitDomainZone(domain) {
  const parts = String(domain || "").split(".").filter(Boolean);
  const keepApex = TWO_PART_SUFFIX.test(domain) ? 3 : 2;
  if (parts.length <= keepApex) return { apex: domain, recordHost: "@", isSubdomain: false };
  const apex = parts.slice(-keepApex).join(".");
  const recordHost = parts.slice(0, parts.length - keepApex).join(".");
  return { apex, recordHost, isSubdomain: true };
}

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

export function scanPublishSecurity(html, backend = null, scriptErrorsFn = scriptErrors) {
  const src = String(html || "");
  const checks = [];

  const leakedPrefix = SECRET_PREFIXES.find((p) => p.test(src));
  const leakedSupa = hasServiceRoleJwtInHtml(src);
  if (leakedPrefix || leakedSupa) {
    checks.push({
      id: "secrets",
      severity: "fail",
      title: "İstemci kodunda gizli anahtar tespit edildi",
      detail: leakedSupa
        ? "HTML içinde Supabase service_role JWT bulundu. Yayınlamadan önce kaldır ve yalnız publishable/anon anahtar kullan."
        : `HTML içinde ${leakedPrefix.label} bulundu. Özel anahtarları tarayıcı koduna gömme.`
    });
  } else {
    checks.push({
      id: "secrets",
      severity: "pass",
      title: "Gizli anahtar sızıntısı yok",
      detail: "HTML ve betiklerde API sırrı veya service_role anahtarı bulunmadı."
    });
  }

  let jsErrs = [];
  try { jsErrs = scriptErrorsFn(src) || []; } catch { jsErrs = []; }
  if (jsErrs.length) {
    checks.push({
      id: "syntax",
      severity: "warn",
      title: `${jsErrs.length} JavaScript sözdizimi uyarısı`,
      detail: String(jsErrs[0]?.message || "Satır içi betik derlenirken uyarı verdi.").slice(0, 140)
    });
  } else {
    checks.push({
      id: "syntax",
      severity: "pass",
      title: "Betik ve HTML yapısı sağlıklı",
      detail: src.trim().length > 0 ? "Tüm satır içi betikler sözdizimi denetiminden geçti." : "Uygulama içeriği bekleniyor."
    });
  }

  const hasTitle = /<title\b[^>]*>[^<]+<\/title>/i.test(src);
  const hasViewport = /<meta\b[^>]*name=["']viewport["'][^>]*>/i.test(src);
  const hasDesc = /<meta\b[^>]*name=["']description["'][^>]*>/i.test(src);
  if (!hasTitle || !hasViewport) {
    checks.push({
      id: "seo",
      severity: "warn",
      title: "Temel SEO / mobil etiketleri eksik",
      detail: `${!hasTitle ? "<title> etiketi" : ""}${!hasTitle && !hasViewport ? " ve " : ""}${!hasViewport ? "mobil viewport" : ""} önerilir.${!hasDesc ? " SEO sekmesinden açıklama ekleyebilirsin." : ""}`
    });
  } else {
    checks.push({
      id: "seo",
      severity: "pass",
      title: "Başlık, mobil görünüm ve metadata hazır",
      detail: hasDesc ? "Arama motoru ve sosyal önizleme etiketleri tam." : "Sayfa başlığı ve mobil uyum hazır; istersen SEO açıklaması ekle."
    });
  }

  const usesSupabase = /GM_SUPABASE|supabase\.co|@supabase\/supabase-js/i.test(src) || backend?.mode === "supabase";
  if (usesSupabase) {
    checks.push({
      id: "supabase-rls",
      severity: "pass",
      title: "Supabase bağlı — RLS denetimini doğrula",
      detail: "Kullanıcıya ait tüm Supabase tablolarında Row Level Security (RLS) politikalarının açık olduğundan emin ol."
    });
  }

  const failCount = checks.filter((c) => c.severity === "fail").length;
  const warnCount = checks.filter((c) => c.severity === "warn").length;
  const score = Math.max(0, 100 - failCount * 45 - warnCount * 15);
  return {
    score,
    status: failCount ? "block" : warnCount ? "warn" : "ok",
    failCount,
    warnCount,
    checks
  };
}

export function buildDnsRecords(domain, verifyToken, publicIp = "69.62.117.217", appHost = "app.gitmapp.com") {
  const { recordHost, isSubdomain } = splitDomainZone(domain);
  const txtHost = recordHost === "@" ? "_gitmapp" : "_gitmapp." + recordHost;
  const records = [
    { type: "A", host: recordHost, value: publicIp, ttl: 300, purpose: "Ana trafik yönlendirmesi" },
    { type: "TXT", host: txtHost, value: "gitmapp-verify=" + verifyToken, ttl: 300, purpose: "Alan adı sahiplik doğrulaması" }
  ];
  if (!isSubdomain) {
    records.push({ type: "CNAME", host: "www", value: appHost, ttl: 300, purpose: "www ön eki yönlendirmesi" });
  }
  return records;
}

const rid = () => randomBytes(12).toString("hex");
const withTimeout = (promise, ms = 5000) => Promise.race([
  promise,
  new Promise((_, rej) => setTimeout(() => rej(new Error("DNS timeout")), ms))
]);

export function registerPublishHosting({
  db, route, need, ownApp, encKey, decKey, readKey, slugify,
  appHost = "app.gitmapp.com",
  publicIp = "69.62.117.217",
  siteUrl = "https://gitmapp.com",
  base = () => "https://developers.hostinger.com",
  fetchFn = fetch,
  dnsResolver = dnsPromises,
  tlsProbe = null,
  relApi = null,
  hostingerDeployInfo = null,
  injectConnector = injectConnectorIntoHtml,
  scriptErrorsFn = scriptErrors,
  supabaseOAuthConfigured = false,
  getAppFunctions = null,
  getAppBilling = null,
  getAppStorage = null,
  getAppCron = null
}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS app_domains (
      id TEXT PRIMARY KEY,
      app_id TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
      owner_id TEXT NOT NULL,
      domain TEXT UNIQUE NOT NULL,
      is_primary INTEGER DEFAULT 0,
      verify_token TEXT NOT NULL,
      status TEXT DEFAULT 'pending_dns',
      ssl_status TEXT DEFAULT 'pending',
      dns_snapshot TEXT DEFAULT '{}',
      last_checked TEXT,
      last_error TEXT DEFAULT '',
      created TEXT DEFAULT (datetime('now')),
      updated TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS app_domains_app_idx ON app_domains(app_id, is_primary);
    CREATE INDEX IF NOT EXISTS app_domains_host_idx ON app_domains(domain, status);

    CREATE TABLE IF NOT EXISTS app_backends (
      app_id TEXT PRIMARY KEY REFERENCES apps(id) ON DELETE CASCADE,
      owner_id TEXT NOT NULL,
      mode TEXT DEFAULT 'gitmapp_cloud',
      supabase_ref TEXT DEFAULT '',
      supabase_name TEXT DEFAULT '',
      supabase_url TEXT DEFAULT '',
      supabase_anon_enc TEXT DEFAULT '',
      last_test_ok INTEGER DEFAULT 0,
      last_test_msg TEXT DEFAULT '',
      last_tested TEXT,
      updated TEXT DEFAULT (datetime('now'))
    );
  `);

  const q = (s) => db.prepare(s);

  function domainRowPublic(r) {
    if (!r) return null;
    let dnsSnapshot = {};
    try { dnsSnapshot = JSON.parse(r.dns_snapshot || "{}"); } catch {}
    return {
      id: r.id,
      appId: r.app_id,
      domain: r.domain,
      isPrimary: !!r.is_primary,
      status: r.status || "pending_dns",
      sslStatus: r.ssl_status || "pending",
      verifyToken: r.verify_token,
      records: buildDnsRecords(r.domain, r.verify_token, publicIp, appHost),
      dnsSnapshot,
      lastChecked: r.last_checked || null,
      lastError: r.last_error || "",
      created: r.created,
      updated: r.updated
    };
  }

  function listDomains(appId) {
    return q("SELECT * FROM app_domains WHERE app_id=? ORDER BY is_primary DESC, created ASC").all(appId).map(domainRowPublic);
  }

  function primaryDomainFor(appId) {
    if (!appId) return null;
    try {
      const row = q("SELECT domain FROM app_domains WHERE app_id=? AND status='active' ORDER BY is_primary DESC, created ASC LIMIT 1").get(appId);
      return row?.domain || null;
    } catch {
      return null;
    }
  }

  function resolveDomainApp(rawHost) {
    const clean = String(rawHost || "").trim().toLowerCase().split(":")[0].replace(/\.+$/, "");
    if (!clean || clean === String(appHost || "").toLowerCase()) return null;
    const alt = clean.startsWith("www.") ? clean.slice(4) : "www." + clean;
    try {
      const row = q(`
        SELECT a.*, d.id AS _dom_id, d.domain AS _dom_name
        FROM app_domains d
        JOIN apps a ON a.id = d.app_id
        WHERE d.domain IN (?, ?) AND d.status = 'active' AND a.status = 'published'
        ORDER BY (d.domain = ?) DESC, d.is_primary DESC
        LIMIT 1
      `).get(clean, alt, clean);
      return row || null;
    } catch {
      return null;
    }
  }

  function extractSupabaseFromHtml(html) {
    const src = String(html || "");
    const match = /(?:var\s+cfg|window\.GM_SUPABASE_CONFIG)\s*=\s*(\{[^\n;]*?"url"\s*:\s*"[^"]+"[^\n;]*\})\s*;/.exec(src);
    if (!match) {
      const urlOnly = /https:\/\/([a-z0-9-]{4,64})\.supabase\.(co|in|net)/i.exec(src);
      return urlOnly && /GM_SUPABASE|createClient/.test(src)
        ? { url: `https://${urlOnly[1].toLowerCase()}.supabase.${urlOnly[2].toLowerCase()}`, ref: urlOnly[1].toLowerCase() }
        : { url: "", ref: "" };
    }
    try {
      const parsed = JSON.parse(match[1]);
      const u = String(parsed?.url || "").trim();
      const refM = SAFE_SUPA_URL.exec(u);
      return { url: u, ref: refM ? refM[1].toLowerCase() : "" };
    } catch {
      return { url: "", ref: "" };
    }
  }

  function countGitmappDbKeys(slug) {
    if (!slug) return 0;
    try { return q("SELECT COUNT(*) n FROM app_data WHERE slug=?").get(slug)?.n || 0; } catch { return 0; }
  }
  function countGitmappDbRecords(slug) {
    if (!slug) return { records: 0, collections: 0 };
    try {
      const scope = "pub:" + slug;
      const records = q("SELECT COUNT(*) n FROM app_records WHERE scope=?").get(scope)?.n || 0;
      const collections = q("SELECT COUNT(DISTINCT collection) n FROM app_records WHERE scope=?").get(scope)?.n || 0;
      return { records, collections };
    } catch { return { records: 0, collections: 0 }; }
  }
  function countGitmappAuthUsers(slug) {
    if (!slug) return 0;
    try { return q("SELECT COUNT(*) n FROM app_users WHERE scope=?").get("pub:" + slug)?.n || 0; } catch { return 0; }
  }
  function countGitmappOrgs(slug) {
    if (!slug) return 0;
    try { return q("SELECT COUNT(*) n FROM app_orgs WHERE scope=?").get("pub:" + slug)?.n || 0; } catch { return 0; }
  }

  function getVpsInfo(userId, appId) {
    if (typeof hostingerDeployInfo === "function") {
      try { return hostingerDeployInfo(userId, appId); } catch {}
    }
    try {
      const row = q("SELECT * FROM hostinger_deploy_configs WHERE user_id=? AND app_id=?").get(userId, appId)
        || q("SELECT * FROM hostinger_deploy_configs WHERE user_id=? ORDER BY updated DESC LIMIT 1").get(userId);
      if (!row) return null;
      return {
        vpsIp: row.vps_ip || "",
        agentUrl: row.agent_url || "",
        secretSet: !!row.secret_enc,
        domain: row.app_id === appId ? row.domain || "" : "",
        lastUrl: row.app_id === appId ? row.last_url || null : null,
        lastStatus: row.app_id === appId ? row.last_status || null : null,
        lastDeployAt: row.app_id === appId ? row.last_deploy_at || null : null
      };
    } catch {
      return null;
    }
  }

  function backendSummary(a, domains) {
    const row = q("SELECT * FROM app_backends WHERE app_id=?").get(a.id);
    const htmlSupa = extractSupabaseFromHtml(a.html);
    const mode = row?.mode || (htmlSupa.url ? "supabase" : "gitmapp_cloud");
    const url = row?.supabase_url || htmlSupa.url || "";
    const ref = row?.supabase_ref || htmlSupa.ref || "";
    let hasAnon = false;
    let anonPreview = "";
    if (row?.supabase_anon_enc) {
      try {
        const plain = decKey(row.supabase_anon_enc);
        hasAnon = !!plain;
        anonPreview = plain ? plain.slice(0, 14) + "…" + plain.slice(-4) : "";
      } catch {}
    }
    const slug = a.slug || slugify(a.title);
    const liveUrl = `https://${appHost}/${slug}`;
    const redirectUrls = [liveUrl, liveUrl + "/"];
    for (const d of domains) {
      redirectUrls.push(`https://${d.domain}`, `https://${d.domain}/*`);
    }
    const dashboardLinks = ref ? {
      overview: `https://supabase.com/dashboard/project/${ref}`,
      tables: `https://supabase.com/dashboard/project/${ref}/editor`,
      auth: `https://supabase.com/dashboard/project/${ref}/auth/url-configuration`,
      sql: `https://supabase.com/dashboard/project/${ref}/sql/new`,
      storage: `https://supabase.com/dashboard/project/${ref}/storage/buckets`,
      functions: `https://supabase.com/dashboard/project/${ref}/functions`
    } : null;

    const recStats = countGitmappDbRecords(a.slug);
    const authUsers = countGitmappAuthUsers(a.slug);
    const orgCount = countGitmappOrgs(a.slug);
    const fnApi = typeof getAppFunctions === "function" ? getAppFunctions() : null;
    const secretCount = fnApi?.countSecrets ? fnApi.countSecrets(a.id) : 0;
    const routeCount = fnApi?.countRoutes ? fnApi.countRoutes(a.id) : 0;
    const billApi = typeof getAppBilling === "function" ? getAppBilling() : null;
    const planCount = billApi?.countPlans ? billApi.countPlans(a.id) : 0;
    const activeSubscriptionCount = billApi?.countActiveSubscriptions ? billApi.countActiveSubscriptions(a.id) : 0;
    const storApi = typeof getAppStorage === "function" ? getAppStorage() : null;
    const fileCount = storApi?.countFiles ? storApi.countFiles(a.id) : 0;
    const storageBytes = storApi?.sumBytes ? storApi.sumBytes(a.id) : 0;
    const cronApi = typeof getAppCron === "function" ? getAppCron() : null;
    const cronJobCount = cronApi?.countJobs ? cronApi.countJobs(a.id) : 0;
    return {
      mode,
      gitmappDbKeys: countGitmappDbKeys(a.slug),
      gitmappDbLimit: 200,
      gitmappDbRecords: recStats.records,
      gitmappDbCollections: recStats.collections,
      gitmappDbRecordLimit: 2000,
      gitmappAuthUsers: authUsers,
      gitmappAuthUserLimit: 5000,
      gitmappOrgCount: orgCount,
      secretCount,
      routeCount,
      planCount,
      activeSubscriptionCount,
      fileCount,
      storageBytes,
      cronJobCount,
      hasGitmappDbScript: /GitmappDB|GitmappBackend|GitmappAuth|GitmappOrg|GitmappFn|GitmappBilling|GitmappStorage|GitmappCron|GitmappAI/i.test(String(a.html || "")),
      hasGitmappAuthScript: /GitmappAuth/i.test(String(a.html || "")),
      hasGitmappOrgScript: /GitmappOrg|\/_org\//i.test(String(a.html || "")),
      hasGitmappFnScript: /\bGitmappFn\b|\/_fn\//i.test(String(a.html || "")),
      hasGitmappBillingScript: /\bGitmappBilling\b|\/_billing\//i.test(String(a.html || "")),
      hasGitmappStorageScript: /\bGitmappStorage\b|\/_files\//i.test(String(a.html || "")),
      hasGitmappCronScript: /\bGitmappCron\b|\/_cron\//i.test(String(a.html || "")),
      supabase: {
        connected: !!(url && (hasAnon || htmlSupa.url)),
        injectedInHtml: !!htmlSupa.url,
        ref,
        name: row?.supabase_name || ref || "",
        url,
        hasAnon,
        anonPreview,
        lastTestOk: !!row?.last_test_ok,
        lastTestMsg: row?.last_test_msg || "",
        lastTested: row?.last_tested || null,
        oauthConfigured: !!supabaseOAuthConfigured,
        redirectUrls: [...new Set(redirectUrls)],
        dashboardLinks
      }
    };
  }

  function releaseSummary(a) {
    if (relApi?.latest) {
      const live = relApi.latest(a.id);
      return live ? { liveId: live.id, liveCreated: live.created, liveNote: live.note || null, liveHash: live.hash } : null;
    }
    try {
      const live = q("SELECT id, hash, note, created FROM app_releases WHERE app_id=? ORDER BY id DESC LIMIT 1").get(a.id);
      return live ? { liveId: live.id, liveCreated: live.created, liveNote: live.note || null, liveHash: live.hash } : null;
    } catch {
      return null;
    }
  }

  function ownDomain(app, did) {
    const row = q("SELECT * FROM app_domains WHERE id=? AND app_id=?").get(did, app.id);
    need(row, 404, "Alan adı kaydı bulunamadı.");
    return row;
  }

  // ---------- 1. Birleşik Yayın, Domain, Hosting ve Supabase Özeti ----------
  route("GET", "/api/apps/:id/hosting", ({ user, params }) => {
    need(user, 401, "Giriş yapın");
    const a = ownApp(user, params.id);
    const domains = listDomains(a.id);
    const primary = domains.find((d) => d.isPrimary && d.status === "active")?.domain || domains.find((d) => d.status === "active")?.domain || null;
    const backend = backendSummary(a, domains);
    const security = scanPublishSecurity(a.html, backend, scriptErrorsFn);
    const vps = getVpsInfo(user.id, a.id);
    return {
      app: {
        id: a.id,
        title: a.title,
        slug: a.slug,
        suggestedSlug: a.slug || slugify(a.title),
        description: a.description || "",
        category: a.category || "diger",
        emoji: a.emoji || "✨",
        color: a.color || "#4f8cff",
        status: a.status || "draft",
        listed: !!a.listed,
        price: a.price || 0,
        url: a.slug && a.status === "published" ? `https://${appHost}/${a.slug}` : null,
        customDomain: primary,
        customUrl: primary ? `https://${primary}` : null,
        githubRepo: a.github_repo || null,
        pagesUrl: a.pages_url || null,
        publishedAt: a.published_at || null
      },
      appHost,
      publicIp,
      release: releaseSummary(a),
      security,
      domains,
      hostingerConnected: !!readKey?.(user.id, "hostinger")?.key,
      vps,
      backend
    };
  });

  // ---------- 2. SEO, Metadata & Yayın Adresi (Slug) ----------
  route("PUT", "/api/apps/:id/seo", ({ user, params, body }) => {
    need(user, 401, "Giriş yapın");
    const a = ownApp(user, params.id);
    const nextTitle = body?.title !== undefined ? String(body.title || "").trim().slice(0, 80) : a.title;
    need(nextTitle.length >= 1, 400, "Başlık boş olamaz.");
    const nextDesc = body?.description !== undefined ? String(body.description || "").trim().slice(0, 400) : (a.description || "");
    const nextEmoji = body?.emoji !== undefined ? String(body.emoji || "✨").trim().slice(0, 8) || "✨" : (a.emoji || "✨");
    const nextColor = /^#[0-9a-f]{6}$/i.test(body?.color || "") ? body.color : (a.color || "#4f8cff");
    const nextListed = body?.listed !== undefined ? (body.listed ? 1 : 0) : (a.listed ? 1 : 0);
    const nextPrice = body?.price !== undefined ? Math.max(0, Math.min(100000, Math.round(+body.price || 0))) : (a.price || 0);
    const nextCat = typeof body?.category === "string" && /^[a-z0-9_-]{1,32}$/i.test(body.category) ? body.category : (a.category || "diger");

    let nextSlug = a.slug;
    if (body?.slug !== undefined) {
      const cleaned = slugify(body.slug);
      need(cleaned && cleaned.length >= 2, 400, "Geçerli bir kısa adres (slug) girin (en az 2 karakter).");
      const conflict = q("SELECT id FROM apps WHERE slug=? AND id<>?").get(cleaned, a.id);
      need(!conflict, 409, `“${cleaned}” adresi başka bir uygulama tarafından kullanılıyor.`);
      nextSlug = cleaned;
    }

    q("UPDATE apps SET title=?, description=?, emoji=?, color=?, category=?, listed=?, price=?, slug=?, updated=datetime('now') WHERE id=?")
      .run(nextTitle, nextDesc, nextEmoji, nextColor, nextCat, nextListed, nextPrice, nextSlug, a.id);
    const upd = q("SELECT * FROM apps WHERE id=?").get(a.id);
    return {
      ok: true,
      app: {
        id: upd.id, title: upd.title, slug: upd.slug, description: upd.description || "",
        category: upd.category, emoji: upd.emoji, color: upd.color, listed: !!upd.listed, price: upd.price || 0,
        status: upd.status, url: upd.slug && upd.status === "published" ? `https://${appHost}/${upd.slug}` : null
      }
    };
  });

  // ---------- 3. Özel Alan Adları (Custom Domains + Canlı DNS + Hostinger Zone) ----------
  route("GET", "/api/apps/:id/domains", ({ user, params }) => {
    need(user, 401, "Giriş yapın");
    const a = ownApp(user, params.id);
    return { appHost, publicIp, domains: listDomains(a.id) };
  });

  route("POST", "/api/apps/:id/domains", ({ user, params, body }) => {
    need(user, 401, "Giriş yapın");
    const a = ownApp(user, params.id);
    const domain = normalizeDomain(body?.domain, appHost);
    need(domain, 400, "Geçerli bir alan adı girin (ör. uygulamam.com veya app.markam.com).");
    const conflict = q("SELECT app_id FROM app_domains WHERE domain=?").get(domain);
    need(!conflict, 409, conflict?.app_id === a.id ? "Bu alan adı bu projeye zaten ekli." : "Bu alan adı başka bir Gitmapp projesine bağlı.");
    const existingCount = q("SELECT COUNT(*) n FROM app_domains WHERE app_id=?").get(a.id)?.n || 0;
    need(existingCount < 10, 409, "Bir projeye en fazla 10 alan adı bağlanabilir.");
    const id = rid();
    const token = rid();
    const isPrimary = existingCount === 0 || body?.isPrimary === true ? 1 : 0;
    if (isPrimary && existingCount > 0) {
      q("UPDATE app_domains SET is_primary=0 WHERE app_id=?").run(a.id);
    }
    q("INSERT INTO app_domains(id,app_id,owner_id,domain,is_primary,verify_token,status,ssl_status) VALUES(?,?,?,?,?,?,'pending_dns','pending')")
      .run(id, a.id, user.id, domain, isPrimary, token);
    return { domain: domainRowPublic(q("SELECT * FROM app_domains WHERE id=?").get(id)) };
  });

  route("PATCH", "/api/apps/:id/domains/:did", ({ user, params, body }) => {
    need(user, 401, "Giriş yapın");
    const a = ownApp(user, params.id);
    const row = ownDomain(a, params.did);
    if (body?.isPrimary === true) {
      db.exec("BEGIN IMMEDIATE");
      try {
        q("UPDATE app_domains SET is_primary=0 WHERE app_id=?").run(a.id);
        q("UPDATE app_domains SET is_primary=1, updated=datetime('now') WHERE id=? AND app_id=?").run(row.id, a.id);
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    }
    return { domain: domainRowPublic(q("SELECT * FROM app_domains WHERE id=?").get(row.id)) };
  });

  route("DELETE", "/api/apps/:id/domains/:did", ({ user, params }) => {
    need(user, 401, "Giriş yapın");
    const a = ownApp(user, params.id);
    const row = ownDomain(a, params.did);
    q("DELETE FROM app_domains WHERE id=? AND app_id=?").run(row.id, a.id);
    if (row.is_primary) {
      const next = q("SELECT id FROM app_domains WHERE app_id=? ORDER BY created ASC LIMIT 1").get(a.id);
      if (next) q("UPDATE app_domains SET is_primary=1 WHERE id=?").run(next.id);
    }
    return { ok: true, deletedId: row.id };
  });

  route("POST", "/api/apps/:id/domains/:did/verify", async ({ user, params }) => {
    need(user, 401, "Giriş yapın");
    const a = ownApp(user, params.id);
    const row = ownDomain(a, params.did);
    const { recordHost } = splitDomainZone(row.domain);
    const txtLookupHost = "_gitmapp." + row.domain;

    const safeLookup = async (fn) => {
      try { return (await withTimeout(fn(), 5000)) || []; } catch { return []; }
    };
    const [aRecordsRaw, cnameRecordsRaw, txtRecordsRaw] = await Promise.all([
      safeLookup(() => dnsResolver.resolve4(row.domain)),
      safeLookup(() => dnsResolver.resolveCname(row.domain)),
      safeLookup(() => dnsResolver.resolveTxt(txtLookupHost))
    ]);

    const aRecords = Array.isArray(aRecordsRaw) ? aRecordsRaw.map(String) : [];
    const cnameRecords = Array.isArray(cnameRecordsRaw) ? cnameRecordsRaw.map((c) => String(c).toLowerCase().replace(/\.+$/, "")) : [];
    const txtRecords = (Array.isArray(txtRecordsRaw) ? txtRecordsRaw : []).map((entry) => Array.isArray(entry) ? entry.join("") : String(entry));

    const vpsIp = getVpsInfo(user.id, a.id)?.vpsIp || "";
    const acceptedIps = new Set([publicIp, ...(vpsIp ? [vpsIp] : [])].filter(Boolean));
    const routingVerified = aRecords.some((ip) => acceptedIps.has(ip)) || cnameRecords.includes(String(appHost).toLowerCase());
    const expectedTxt = "gitmapp-verify=" + row.verify_token;
    const txtVerified = txtRecords.some((val) => val.includes(expectedTxt));

    let nextStatus = "pending_dns";
    let nextSsl = "pending";
    let lastError = "";
    let sslMeta = {};
    if (routingVerified && txtVerified) {
      nextStatus = "active";
      if (typeof tlsProbe === "function") {
        const tlsRes = await withTimeout(tlsProbe(row.domain), 4000).catch(() => ({ ok: false }));
        const sslOk = !!tlsRes?.ok;
        nextSsl = sslOk ? "ready" : "provisioning";
        sslMeta = { sslChecked: true, sslOk };
      } else {
        nextSsl = "ready";
      }
    } else if (routingVerified || txtVerified) {
      nextStatus = "verifying";
      lastError = routingVerified
        ? `A/CNAME yönlendirmesi tamam; ${txtLookupHost} TXT doğrulama kaydı bekleniyor.`
        : `Sahiplik TXT kaydı doğrulandı; ${recordHost} için A (${publicIp}) kaydı henüz yayılmadı.`;
    } else if (aRecords.length > 0 || cnameRecords.length > 0) {
      nextStatus = "needs_attention";
      lastError = `Alan adı şu anda farklı bir hedefe (${aRecords[0] || cnameRecords[0]}) yönleniyor. A kaydını ${publicIp} olarak güncelle.`;
    } else {
      nextStatus = "pending_dns";
      lastError = `Henüz DNS kaydı algılanmadı. A (@ → ${publicIp}) ve TXT (_gitmapp) kayıtlarını ekle.`;
    }

    const snapshot = { aRecords, cnameRecords, txtRecords, routingVerified, txtVerified, ...sslMeta, checkedAt: new Date().toISOString() };
    q("UPDATE app_domains SET status=?, ssl_status=?, dns_snapshot=?, last_error=?, last_checked=datetime('now'), updated=datetime('now') WHERE id=?")
      .run(nextStatus, nextSsl, JSON.stringify(snapshot), lastError, row.id);

    return {
      domain: domainRowPublic(q("SELECT * FROM app_domains WHERE id=?").get(row.id)),
      checks: snapshot
    };
  });

  route("POST", "/api/apps/:id/domains/:did/hostinger-dns", async ({ user, params, body }) => {
    need(user, 401, "Giriş yapın");
    const a = ownApp(user, params.id);
    const row = ownDomain(a, params.did);
    need(body?.confirm === true, 400, "DNS kayıtlarını uygulamak için açık onay gerekir.");
    const hostinger = readKey?.(user.id, "hostinger");
    need(hostinger?.key, 412, "Hostinger hesabını Bağlantılar bölümünden eklemeden otomatik DNS yazılamaz.");

    const { apex, recordHost } = splitDomainZone(row.domain);
    const txtHost = recordHost === "@" ? "_gitmapp" : "_gitmapp." + recordHost;
    const zoneRecords = [
      { name: recordHost, type: "A", ttl: 300, records: [{ content: publicIp }] },
      { name: txtHost, type: "TXT", ttl: 300, records: [{ content: "gitmapp-verify=" + row.verify_token }] }
    ];
    const url = `${base("hostinger")}/api/dns/v1/zones/${encodeURIComponent(apex)}`;
    const r = await fetchFn(url, {
      method: "PUT",
      headers: {
        Authorization: "Bearer " + hostinger.key,
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({ overwrite: false, zone: zoneRecords }),
      signal: AbortSignal.timeout(12000)
    }).catch(() => null);
    need(r && r.ok, r?.status === 401 ? 412 : 502, `Hostinger DNS bölgesi (${apex}) güncellenemedi. Alan adının aynı Hostinger hesabında olduğundan emin ol.`);
    q("UPDATE app_domains SET status=CASE WHEN status='pending_dns' THEN 'verifying' ELSE status END, last_error='', updated=datetime('now') WHERE id=?").run(row.id);
    return {
      ok: true,
      apex,
      domain: domainRowPublic(q("SELECT * FROM app_domains WHERE id=?").get(row.id)),
      applied: zoneRecords
    };
  });

  // ---------- 4. Backend & Supabase Bağlantısı (GitmappDB vs Harici Supabase) ----------
  route("PUT", "/api/apps/:id/backend", ({ user, params, body }) => {
    need(user, 401, "Giriş yapın");
    const a = ownApp(user, params.id);
    const mode = body?.mode === "supabase" ? "supabase" : "gitmapp_cloud";
    if (mode === "gitmapp_cloud") {
      q(`INSERT INTO app_backends(app_id,owner_id,mode,updated) VALUES(?,?,?,datetime('now'))
        ON CONFLICT(app_id) DO UPDATE SET mode='gitmapp_cloud', updated=datetime('now')`).run(a.id, user.id, mode);
      const domains = listDomains(a.id);
      return { ok: true, backend: backendSummary(q("SELECT * FROM apps WHERE id=?").get(a.id), domains), injected: false };
    }

    const rawUrl = String(body?.supabaseUrl || "").trim().replace(/\/+$/, "");
    const urlMatch = SAFE_SUPA_URL.exec(rawUrl);
    need(urlMatch, 400, "Geçerli bir Supabase proje adresi girin (ör. https://proje-id.supabase.co).");
    const ref = urlMatch[1].toLowerCase();
    const rawKey = String(body?.anonKey || "").trim();
    const existingRow = q("SELECT supabase_anon_enc FROM app_backends WHERE app_id=?").get(a.id);
    let anonPlain = rawKey;
    if (!anonPlain && existingRow?.supabase_anon_enc) {
      try { anonPlain = decKey(existingRow.supabase_anon_enc); } catch { anonPlain = ""; }
    }
    need(anonPlain, 400, "Supabase publishable (anon) anahtarını girin.");
    need(!isServiceRoleKey(anonPlain), 400, "service_role veya gizli anahtar istemciye eklenemez; yalnızca publishable/anon anahtar kullanın.");
    need(SAFE_PUBLISHABLE_KEY.test(anonPlain), 400, "Geçerli bir Supabase publishable (sb_publishable_… veya anon JWT) anahtarı girin.");

    const cleanName = String(body?.supabaseName || ref).trim().slice(0, 120) || ref;
    const anonEnc = encKey(anonPlain);
    q(`INSERT INTO app_backends(app_id,owner_id,mode,supabase_ref,supabase_name,supabase_url,supabase_anon_enc,updated)
      VALUES(?,?,?,?,?,?,?,datetime('now'))
      ON CONFLICT(app_id) DO UPDATE SET
        mode='supabase',
        supabase_ref=excluded.supabase_ref,
        supabase_name=excluded.supabase_name,
        supabase_url=excluded.supabase_url,
        supabase_anon_enc=excluded.supabase_anon_enc,
        updated=datetime('now')`).run(a.id, user.id, "supabase", ref, cleanName, rawUrl, anonEnc);

    let updatedHtml = null;
    let injected = false;
    if (body?.injectIntoHtml === true) {
      const res = injectConnector(a.html || "<!doctype html><html><head><title>" + a.title + "</title></head><body></body></html>", {
        connector: "supabase",
        supabaseUrl: rawUrl,
        supabaseAnonKey: anonPlain,
        appTitle: a.title
      });
      updatedHtml = res.html;
      injected = !!res.applied;
      q("UPDATE apps SET html=?, updated=datetime('now') WHERE id=?").run(updatedHtml, a.id);
    }

    const freshApp = q("SELECT * FROM apps WHERE id=?").get(a.id);
    return {
      ok: true,
      injected,
      ...(injected ? { html: updatedHtml } : {}),
      backend: backendSummary(freshApp, listDomains(a.id))
    };
  });

  route("POST", "/api/apps/:id/backend/test", async ({ user, params }) => {
    need(user, 401, "Giriş yapın");
    const a = ownApp(user, params.id);
    const row = q("SELECT * FROM app_backends WHERE app_id=?").get(a.id);
    if (!row || row.mode !== "supabase") {
      const keysCount = countGitmappDbKeys(a.slug);
      const recStats = countGitmappDbRecords(a.slug);
      const authUsers = countGitmappAuthUsers(a.slug);
      return {
        ok: true,
        mode: "gitmapp_cloud",
        message: `Gitmapp Yerleşik Bulut (GitmappDB + GitmappAuth + GitmappAI) aktif · ${keysCount}/200 anahtar, ${recStats.records}/2000 kayıt, ${authUsers}/5000 kullanıcı.`
      };
    }

    const urlMatch = SAFE_SUPA_URL.exec(String(row.supabase_url || "").trim());
    need(urlMatch, 400, "Kayıtlı Supabase proje adresi geçersiz.");
    let anonKey = "";
    try { anonKey = row.supabase_anon_enc ? decKey(row.supabase_anon_enc) : ""; } catch {}
    need(anonKey && !isServiceRoleKey(anonKey), 400, "Geçerli publishable/anon anahtar bulunamadı.");

    const targetUrl = `https://${urlMatch[1].toLowerCase()}.supabase.${urlMatch[2].toLowerCase()}/rest/v1/`;
    const t0 = Date.now();
    try {
      const r = await fetchFn(targetUrl, {
        method: "GET",
        headers: { apikey: anonKey, Authorization: "Bearer " + anonKey, Accept: "application/json" },
        redirect: "error",
        signal: AbortSignal.timeout(8000)
      });
      const ms = Date.now() - t0;
      const ok = r.ok || r.status === 200;
      const msg = ok
        ? `Supabase REST API yanıt verdi (${r.status} · ${ms} ms).`
        : `Supabase ${r.status} döndürdü (${ms} ms). Proje durumunu ve anahtarı kontrol et.`;
      q("UPDATE app_backends SET last_test_ok=?, last_test_msg=?, last_tested=datetime('now') WHERE app_id=?").run(ok ? 1 : 0, msg, a.id);
      return { ok, mode: "supabase", status: r.status, ms, message: msg, backend: backendSummary(a, listDomains(a.id)) };
    } catch (e) {
      const msg = "Supabase bağlantısı kurulamadı: " + String(e?.message || "Ağ hatası").slice(0, 140);
      q("UPDATE app_backends SET last_test_ok=0, last_test_msg=?, last_tested=datetime('now') WHERE app_id=?").run(msg, a.id);
      return { ok: false, mode: "supabase", message: msg, backend: backendSummary(a, listDomains(a.id)) };
    }
  });

  return {
    resolveDomainApp,
    primaryDomainFor,
    listDomains
  };
}
