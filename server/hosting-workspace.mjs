// Sunucu, Barındırma (Hostinger & Özel Sunucu), Mail/SMTP ve GitHub Dosya Ağacı çalışma alanı modülü.
// Yalnız Node.js yerleşik modülleri; sırlar encKey/decKey ile şifreli saklanır ve düz metin döndürülmez.
import crypto from "node:crypto";
import net from "node:net";
import dns from "node:dns/promises";
import { sendMail, layout } from "./mail.mjs";
import { registerDotSupabase } from "./dot-supabase.mjs";

const PROVIDERS = new Set(["hostinger", "custom_ssh", "custom_ftp", "cpanel", "vps", "github_pages"]);
const MAIL_PROVIDERS = new Set(["hostinger", "custom_smtp", "yandex", "google_workspace", "zoho", "resend"]);
const ALLOWED_SMTP_PORTS = new Set([465, 587, 2525, 25]);
const ALLOWED_SERVER_PORTS = { hostinger: 443, custom_ssh: 22, custom_ftp: 21, cpanel: 2083, vps: 22, github_pages: 443 };

const APP_PRESETS = {
  studio: { name: "Aktif Stüdyo Projesi", desc: "Stüdyo'daki mevcut HTML/CSS/JS uygulamanı seçili dizine yerleştirir." },
  static_site: { name: "Kurumsal Statik Site", desc: "index.html, assets/style.css, assets/app.js ve .htaccess (HTTPS + SPA yönlendirme)." },
  maintenance: { name: "Bakım / Yakında Sayfası", desc: "Temiz, mobil uyumlu bakım ve iletişim bilgilendirme ekranı." },
  node_api: { name: "Node.js API Başlangıç", desc: "server.mjs, package.json (bağımlılıksız) ve .env.example taslağı." },
  wp_bridge: { name: "WordPress / PHP Kurulum Paketi", desc: "wp-config-sample.php rehberi, .htaccess güvenlik kuralları ve kurulum kontrol listesi." }
};

function isPrivateIp(ip) {
  if (!ip) return true;
  if (ip === "::1" || ip === "::" || /^fe80:/i.test(ip) || /^fc|^fd/i.test(ip)) return true;
  const v4 = ip.startsWith("::ffff:") ? ip.slice(7) : ip;
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(v4);
  if (!m) return false;
  const [a, b] = [+m[1], +m[2]];
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
}

async function hostAllowed(host, allowLocal) {
  const h = String(host || "").trim().toLowerCase();
  if (!h || h.length > 220 || !/^[a-z0-9.-]+$/.test(h)) return false;
  if (allowLocal) return true;
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || h.endsWith(".localhost")) return false;
  if (net.isIP(h)) return !isPrivateIp(h);
  try {
    const addrs = await dns.lookup(h, { all: true });
    if (!addrs.length) return false;
    return addrs.every((a) => !isPrivateIp(a.address));
  } catch {
    return false;
  }
}

export function cleanServerPath(raw, fallback = "/public_html") {
  let s = String(raw ?? "").trim().replace(/\\/g, "/");
  if (!s) s = fallback;
  if (!s.startsWith("/")) s = "/" + s;
  s = s.replace(/\/{2,}/g, "/");
  if (s.length > 1 && s.endsWith("/")) s = s.slice(0, -1);
  if (/[\x00-\x1f]/.test(s) || /(^|\/)\.\.(\/|$)/.test(s) || s.length > 240) return null;
  return s;
}

function tcpProbe(host, port, timeoutMs = 6000) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    let settled = false;
    let banner = "";
    const done = (res) => {
      if (settled) return;
      settled = true;
      try { sock.destroy(); } catch {}
      resolve({ ...res, ms: Date.now() - t0 });
    };
    const sock = net.connect({ host, port });
    sock.setTimeout(timeoutMs, () => done({ ok: false, error: "Bağlantı zaman aşımına uğradı" }));
    sock.on("connect", () => {
      setTimeout(() => done({ ok: true, banner: banner.trim().slice(0, 120) }), 350);
    });
    sock.on("data", (chunk) => {
      banner += String(chunk || "");
      if (banner.includes("\n") || banner.length >= 96) done({ ok: true, banner: banner.trim().slice(0, 120) });
    });
    sock.on("error", (err) => done({ ok: false, error: err?.code || err?.message || "Bağlantı kurulamadı" }));
  });
}

function mailDnsChecklist(domain, provider = "hostinger", smtpHost = "") {
  const dom = String(domain || "").trim().toLowerCase() || "alanadin.com";
  if (provider === "hostinger") {
    return [
      { type: "MX", host: "@", priority: 5, value: "mx1.hostinger.com", note: "Birincil Hostinger posta sunucusu" },
      { type: "MX", host: "@", priority: 10, value: "mx2.hostinger.com", note: "Yedek Hostinger posta sunucusu" },
      { type: "TXT", host: "@", value: "v=spf1 include:_spf.mail.hostinger.com ~all", note: "SPF gönderici doğrulaması" },
      { type: "TXT", host: "_dmarc", value: `v=DMARC1; p=quarantine; rua=mailto:postmaster@${dom}`, note: "DMARC koruma politikası" },
      { type: "CNAME", host: "autodiscover", value: "autodiscover.mail.hostinger.com", note: "Otomatik istemci yapılandırması" }
    ];
  }
  const mx = smtpHost ? smtpHost.replace(/^smtp\./i, "mail.") : `mail.${dom}`;
  return [
    { type: "MX", host: "@", priority: 10, value: mx, note: "Gelen posta sunucusu" },
    { type: "TXT", host: "@", value: `v=spf1 mx a:${mx} ~all`, note: "SPF gönderici doğrulaması" },
    { type: "TXT", host: "_dmarc", value: `v=DMARC1; p=none; rua=mailto:postmaster@${dom}`, note: "DMARC raporlama kaydı" }
  ];
}

function splitStudioHtml(rawHtml) {
  const src = String(rawHtml || "");
  if (!src.trim()) return { html: "<!doctype html><html lang=\"tr\"><head><meta charset=\"utf-8\"><title>Yeni Site</title></head><body><h1>Hazır</h1></body></html>", css: "", js: "" };
  const cssParts = [];
  const jsParts = [];
  const styleRe = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  const scriptRe = /<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = styleRe.exec(src))) if (m[1].trim()) cssParts.push(m[1].trim());
  while ((m = scriptRe.exec(src))) if (m[1].trim()) jsParts.push(m[1].trim());
  return { html: src, css: cssParts.join("\n\n"), js: jsParts.join("\n\n") };
}

function buildPresetFiles(kind, rootPath, appTitle, studioHtml) {
  const title = String(appTitle || "Gitmapp Uygulaması").replace(/[<>]/g, "").slice(0, 80);
  const root = cleanServerPath(rootPath, "/public_html") || "/public_html";
  const join = (rel) => cleanServerPath(root + "/" + rel, root + "/" + rel);
  if (kind === "maintenance") {
    return [
      { path: join("index.html"), kind: "file", content: `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · Bakım</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0e1015;color:#eef2ff;font:16px/1.6 system-ui;padding:24px}main{max-width:460px;background:#161a23;border:1px solid #262c3a;border-radius:20px;padding:32px;text-align:center}h1{margin:0 0 10px;font-size:24px}p{margin:0;color:#9aa4b8}</style></head><body><main><h1>${title}</h1><p>Sitemiz şu anda güncelleniyor. Kısa süre içinde yeniden yayında olacağız.</p></main></body></html>` },
      { path: join(".htaccess"), kind: "file", content: "RewriteEngine On\nRewriteCond %{HTTPS} !=on\nRewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]\n" }
    ];
  }
  if (kind === "node_api") {
    return [
      { path: join("server.mjs"), kind: "file", content: `import http from "node:http";\nconst PORT = Number(process.env.PORT || 3000);\nhttp.createServer((req, res) => {\n  res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });\n  res.end(JSON.stringify({ ok: true, app: ${JSON.stringify(title)}, path: req.url }));\n}).listen(PORT, () => console.log("Listening on :" + PORT));\n` },
      { path: join("package.json"), kind: "file", content: JSON.stringify({ name: title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "gitmapp-api", version: "1.0.0", type: "module", scripts: { start: "node server.mjs" } }, null, 2) },
      { path: join(".env.example"), kind: "file", content: "PORT=3000\nNODE_ENV=production\n" }
    ];
  }
  if (kind === "wp_bridge") {
    return [
      { path: join(".htaccess"), kind: "file", content: "# WordPress güvenli başlangıç\nRewriteEngine On\nRewriteBase /\nRewriteRule ^index\\.php$ - [L]\nRewriteCond %{REQUEST_FILENAME} !-f\nRewriteCond %{REQUEST_FILENAME} !-d\nRewriteRule . /index.php [L]\n" },
      { path: join("KURULUM-REHBERI.md"), kind: "file", content: `# ${title} — WordPress / PHP Kurulum Rehberi\n\n1. Hostinger hPanel › Veritabanları bölümünden MySQL veritabanı oluştur.\n2. Bu klasördeki .htaccess dosyasını \`${root}\` içine yükle.\n3. SSL sertifikasını etkinleştir ve \`wp-config.php\` içindeki DB bilgilerini tanımla.\n` }
    ];
  }
  if (kind === "static_site") {
    return [
      { path: join("assets"), kind: "dir", content: "" },
      { path: join("index.html"), kind: "file", content: `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><link rel="stylesheet" href="assets/style.css"></head><body><main class="hero"><h1>${title}</h1><p>Gitmapp Sunucu Çalışma Alanı ile yayına hazır.</p></main><script src="assets/app.js"></script></body></html>` },
      { path: join("assets/style.css"), kind: "file", content: "body{margin:0;font:16px/1.6 system-ui;background:#0f1117;color:#f3f4f6}.hero{max-width:720px;margin:14vh auto;padding:24px;text-align:center}" },
      { path: join("assets/app.js"), kind: "file", content: "console.log('Gitmapp statik site hazır');" },
      { path: join(".htaccess"), kind: "file", content: "RewriteEngine On\nRewriteCond %{HTTPS} !=on\nRewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]\n" }
    ];
  }
  const parts = splitStudioHtml(studioHtml);
  const files = [
    { path: join("index.html"), kind: "file", content: parts.html },
    { path: join(".htaccess"), kind: "file", content: "RewriteEngine On\nRewriteCond %{HTTPS} !=on\nRewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]\n" }
  ];
  if (parts.css) {
    files.push({ path: join("styles"), kind: "dir", content: "" });
    files.push({ path: join("styles/extracted.css"), kind: "file", content: parts.css });
  }
  if (parts.js) {
    files.push({ path: join("scripts"), kind: "dir", content: "" });
    files.push({ path: join("scripts/extracted.js"), kind: "file", content: parts.js });
  }
  return files;
}

export function registerHostingWorkspace({
  db, route, need, encKey, decKey, readKey, base, siteUrl = "https://gitmapp.com",
  fetchFn = fetch, probeTcp = tcpProbe, mailSender = sendMail, allowLocal = false, mailOutbox = ""
}) {
  registerDotSupabase({
    db, route, need, encKey, decKey, site: siteUrl,
    api: process.env.API_URL || "https://api.gitmapp.com",
    clientId: process.env.SUPABASE_OAUTH_CLIENT_ID, clientSecret: process.env.SUPABASE_OAUTH_CLIENT_SECRET,
  });
  db.exec(`CREATE TABLE IF NOT EXISTS user_servers(
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    provider TEXT NOT NULL,
    host TEXT DEFAULT '',
    port INTEGER DEFAULT 22,
    username TEXT DEFAULT '',
    auth_type TEXT DEFAULT 'api_key',
    secret_enc TEXT DEFAULT '',
    secret_last4 TEXT DEFAULT '',
    root_path TEXT DEFAULT '/public_html',
    domain TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    last_status TEXT DEFAULT '',
    last_checked TEXT DEFAULT '',
    created TEXT DEFAULT (datetime('now')),
    updated TEXT DEFAULT (datetime('now'))
  )`);
  db.exec("CREATE INDEX IF NOT EXISTS user_servers_uid ON user_servers(user_id, updated)");

  db.exec(`CREATE TABLE IF NOT EXISTS user_mail_configs(
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    server_id TEXT DEFAULT '',
    label TEXT NOT NULL,
    provider TEXT DEFAULT 'hostinger',
    domain TEXT DEFAULT '',
    smtp_host TEXT NOT NULL,
    smtp_port INTEGER DEFAULT 465,
    smtp_user TEXT DEFAULT '',
    smtp_pass_enc TEXT DEFAULT '',
    smtp_pass_set INTEGER DEFAULT 0,
    from_addr TEXT DEFAULT '',
    imap_host TEXT DEFAULT '',
    imap_port INTEGER DEFAULT 993,
    last_test_ok INTEGER DEFAULT 0,
    last_test_msg TEXT DEFAULT '',
    last_tested TEXT DEFAULT '',
    created TEXT DEFAULT (datetime('now')),
    updated TEXT DEFAULT (datetime('now'))
  )`);
  db.exec("CREATE INDEX IF NOT EXISTS user_mail_uid ON user_mail_configs(user_id, updated)");

  db.exec(`CREATE TABLE IF NOT EXISTS user_server_files(
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    server_id TEXT NOT NULL,
    path TEXT NOT NULL,
    kind TEXT DEFAULT 'file',
    content TEXT DEFAULT '',
    size INTEGER DEFAULT 0,
    source TEXT DEFAULT 'server',
    status TEXT DEFAULT 'synced',
    updated TEXT DEFAULT (datetime('now')),
    UNIQUE(user_id, server_id, path)
  )`);
  db.exec("CREATE INDEX IF NOT EXISTS user_server_files_idx ON user_server_files(user_id, server_id, path)");

  db.exec(`CREATE TABLE IF NOT EXISTS user_server_deployments(
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    server_id TEXT NOT NULL,
    app_id TEXT DEFAULT '',
    app_title TEXT NOT NULL,
    template_kind TEXT DEFAULT 'studio',
    target_path TEXT DEFAULT '/public_html',
    file_count INTEGER DEFAULT 1,
    status TEXT DEFAULT 'ready',
    summary TEXT DEFAULT '',
    created TEXT DEFAULT (datetime('now'))
  )`);
  db.exec("CREATE INDEX IF NOT EXISTS user_server_dep_idx ON user_server_deployments(user_id, server_id, created)");

  const q = (sql) => db.prepare(sql);
  const pubServer = (r) => ({
    id: r.id, name: r.name, provider: r.provider, host: r.host, port: r.port,
    username: r.username, authType: r.auth_type, secretSet: !!r.secret_enc,
    secretLast4: r.secret_last4 || "", rootPath: r.root_path || "/public_html",
    domain: r.domain || "", notes: r.notes || "",
    lastStatus: r.last_status || "", lastChecked: r.last_checked || "",
    created: r.created, updated: r.updated
  });
  const pubMail = (r) => ({
    id: r.id, serverId: r.server_id || "", label: r.label, provider: r.provider,
    domain: r.domain || "", smtpHost: r.smtp_host, smtpPort: r.smtp_port,
    smtpUser: r.smtp_user || "", passSet: !!r.smtp_pass_set,
    fromAddr: r.from_addr || "", imapHost: r.imap_host || "", imapPort: r.imap_port || 993,
    lastTestOk: !!r.last_test_ok, lastTestMsg: r.last_test_msg || "", lastTested: r.last_tested || "",
    dnsRecords: mailDnsChecklist(r.domain || (r.smtp_user.split("@")[1] || ""), r.provider, r.smtp_host),
    updated: r.updated
  });
  const ownServer = (user, id) => {
    need(user, 401, "Giriş yapın");
    const row = q("SELECT * FROM user_servers WHERE id=?").get(id);
    need(row, 404, "Sunucu profili bulunamadı");
    need(row.user_id === user.id, 403, "Bu sunucu profiline erişim yetkin yok");
    return row;
  };
  const ownMail = (user, id) => {
    need(user, 401, "Giriş yapın");
    const row = q("SELECT * FROM user_mail_configs WHERE id=?").get(id);
    need(row, 404, "Mail ayarı bulunamadı");
    need(row.user_id === user.id, 403, "Bu mail ayarına erişim yetkin yok");
    return row;
  };

  function hostingerTokenFor(user, serverRow = null) {
    if (serverRow?.secret_enc) {
      try { const v = decKey(serverRow.secret_enc); if (v) return v; } catch {}
    }
    try { const k = readKey?.(user.id, "hostinger"); if (k?.key) return k.key; } catch {}
    return "";
  }

  async function hostingerGet(token, endpoint) {
    const url = base("hostinger") + endpoint;
    const r = await fetchFn(url, {
      headers: { Authorization: "Bearer " + token, Accept: "application/json", "User-Agent": "gitmapp" },
      signal: AbortSignal.timeout(12000)
    }).catch(() => null);
    if (!r) return { ok: false, status: 0, data: null };
    const data = await r.json().catch(() => null);
    return { ok: r.ok, status: r.status, data };
  }

  // ---------- 1. Sunucu Profilleri ----------
  route("GET", "/api/me/servers", ({ user }) => {
    need(user, 401, "Giriş yapın");
    const rows = q("SELECT * FROM user_servers WHERE user_id=? ORDER BY updated DESC").all(user.id);
    const hasHostingerKey = !!hostingerTokenFor(user);
    return { servers: rows.map(pubServer), hostingerConnected: hasHostingerKey, presets: APP_PRESETS };
  });

  route("POST", "/api/me/servers", ({ user, body }) => {
    need(user, 401, "Giriş yapın");
    const id = typeof body.id === "string" && /^srv_[a-z0-9]{6,24}$/.test(body.id) ? body.id : "srv_" + crypto.randomBytes(6).toString("hex");
    const existing = q("SELECT * FROM user_servers WHERE id=?").get(id);
    if (existing) need(existing.user_id === user.id, 403, "Bu sunucu profilini düzenleme yetkin yok");
    const provider = String(body.provider || existing?.provider || "hostinger").trim();
    need(PROVIDERS.has(provider), 400, "Geçersiz sunucu türü");
    const name = String(body.name ?? existing?.name ?? "").trim().slice(0, 80);
    need(name.length >= 2, 400, "Sunucu adı en az 2 karakter olmalı");
    const host = String(body.host ?? existing?.host ?? (provider === "hostinger" ? "developers.hostinger.com" : "")).trim().toLowerCase().slice(0, 200);
    need(!host || /^[a-z0-9.-]+$/.test(host), 400, "Sunucu adresi (host/IP) biçimi geçersiz");
    const port = Number(body.port ?? existing?.port ?? ALLOWED_SERVER_PORTS[provider] ?? 22);
    need(Number.isSafeInteger(port) && port >= 1 && port <= 65535, 400, "Port 1 ile 65535 arasında olmalı");
    const username = String(body.username ?? existing?.username ?? "").trim().slice(0, 120);
    const authType = ["api_key", "password", "ssh_key", "token"].includes(body.authType) ? body.authType : (existing?.auth_type || (provider === "hostinger" ? "api_key" : "ssh_key"));
    const rootPath = cleanServerPath(body.rootPath ?? existing?.root_path ?? "/public_html", "/public_html");
    need(rootPath, 400, "Kök klasör yolu geçersiz (ör. /public_html)");
    const domain = String(body.domain ?? existing?.domain ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").slice(0, 160);
    need(!domain || /^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain), 400, "Alan adı biçimi geçersiz (ör. sitem.com)");
    const notes = String(body.notes ?? existing?.notes ?? "").trim().slice(0, 500);

    let secretEnc = existing?.secret_enc || "";
    let secretLast4 = existing?.secret_last4 || "";
    if (typeof body.secret === "string" && body.secret.trim()) {
      const raw = body.secret.trim().slice(0, 4000);
      secretEnc = encKey(raw);
      secretLast4 = raw.slice(-4);
    } else if (body.clearSecret === true) {
      secretEnc = "";
      secretLast4 = "";
    }

    if (existing) {
      q(`UPDATE user_servers SET name=?, provider=?, host=?, port=?, username=?, auth_type=?, secret_enc=?, secret_last4=?, root_path=?, domain=?, notes=?, updated=datetime('now') WHERE id=? AND user_id=?`)
        .run(name, provider, host, port, username, authType, secretEnc, secretLast4, rootPath, domain, notes, id, user.id);
    } else {
      const count = q("SELECT COUNT(*) n FROM user_servers WHERE user_id=?").get(user.id).n;
      need(count < 30, 400, "En fazla 30 sunucu profili kaydedebilirsin");
      q(`INSERT INTO user_servers(id,user_id,name,provider,host,port,username,auth_type,secret_enc,secret_last4,root_path,domain,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(id, user.id, name, provider, host, port, username, authType, secretEnc, secretLast4, rootPath, domain, notes);
      // Varsayılan kök klasör yapısını başlat
      q("INSERT OR IGNORE INTO user_server_files(id,user_id,server_id,path,kind,content,size,source,status) VALUES(?,?,?,?,?,?,?,?,?)")
        .run("sf_" + crypto.randomBytes(6).toString("hex"), user.id, id, rootPath, "dir", "", 0, provider, "synced");
    }
    return { server: pubServer(q("SELECT * FROM user_servers WHERE id=?").get(id)) };
  });

  route("DELETE", "/api/me/servers/:id", ({ user, params }) => {
    const row = ownServer(user, params.id);
    q("DELETE FROM user_server_files WHERE user_id=? AND server_id=?").run(user.id, row.id);
    q("DELETE FROM user_server_deployments WHERE user_id=? AND server_id=?").run(user.id, row.id);
    q("DELETE FROM user_servers WHERE id=? AND user_id=?").run(row.id, user.id);
    return { ok: true };
  });

  route("POST", "/api/me/servers/:id/test", async ({ user, params }) => {
    const row = ownServer(user, params.id);
    let result;
    if (row.provider === "hostinger") {
      const token = hostingerTokenFor(user, row);
      need(token, 400, "Önce Hostinger API anahtarını bağla (hPanel › Hesap › API)");
      const sub = await hostingerGet(token, "/api/billing/v1/subscriptions");
      if (!sub.ok) {
        const msg = sub.status === 401 || sub.status === 403 ? "Hostinger anahtarı yetkisiz veya süresi dolmuş" : "Hostinger API yanıt vermedi";
        q("UPDATE user_servers SET last_status=?, last_checked=datetime('now') WHERE id=?").run("error:" + msg, row.id);
        return { ok: false, message: msg, status: sub.status };
      }
      const list = Array.isArray(sub.data) ? sub.data : Array.isArray(sub.data?.data) ? sub.data.data : [];
      result = { ok: true, message: `Hostinger bağlantısı doğrulandı · ${list.length} plan görünüyor`, plans: list.length };
    } else {
      need(row.host, 400, "Bağlantı testi için sunucu adresi (host/IP) gerekli");
      const allowed = await hostAllowed(row.host, allowLocal);
      need(allowed, 400, "Bu sunucu adresi güvenlik politikası gereği test edilemez (özel/yerel IP)");
      const probe = await probeTcp(row.host, row.port || 22);
      result = probe.ok
        ? { ok: true, ms: probe.ms, banner: probe.banner || "", message: `${row.host}:${row.port} erişilebilir (${probe.ms} ms)` }
        : { ok: false, ms: probe.ms, message: `${row.host}:${row.port} erişilemedi: ${probe.error}` };
    }
    q("UPDATE user_servers SET last_status=?, last_checked=datetime('now') WHERE id=?").run((result.ok ? "ok:" : "error:") + result.message, row.id);
    return { ...result, server: pubServer(q("SELECT * FROM user_servers WHERE id=?").get(row.id)) };
  });

  // ---------- 2. Hostinger Canlı Özet & DNS ----------
  route("GET", "/api/me/hostinger/overview", async ({ user }) => {
    need(user, 401, "Giriş yapın");
    const srv = q("SELECT * FROM user_servers WHERE user_id=? AND provider='hostinger' ORDER BY updated DESC LIMIT 1").get(user.id);
    const token = hostingerTokenFor(user, srv);
    if (!token) return { connected: false, subscriptions: [], domains: [], websites: [], message: "Hostinger API anahtarı henüz bağlı değil." };
    const [subs, doms, sites] = await Promise.all([
      hostingerGet(token, "/api/billing/v1/subscriptions"),
      hostingerGet(token, "/api/domains/v1/portfolio"),
      hostingerGet(token, "/api/hosting/v1/websites")
    ]);
    const toList = (r) => !r.ok ? [] : Array.isArray(r.data) ? r.data : Array.isArray(r.data?.data) ? r.data.data : [];
    const subscriptions = toList(subs).slice(0, 30).map((x) => ({
      id: String(x.id || ""), name: String(x.name || x.product_name || "Barındırma planı"),
      status: String(x.status || "active"), expiresAt: x.expires_at || x.next_billing_at || null
    }));
    const domains = toList(doms).slice(0, 50).map((d) => ({
      domain: String(d.domain || d.name || ""), status: String(d.status || "active"),
      expiresAt: d.expires_at || null, type: String(d.type || "domain")
    })).filter((d) => d.domain);
    const websites = toList(sites).slice(0, 50).map((w) => ({
      domain: String(w.domain || w.name || ""), status: String(w.is_enabled === false ? "paused" : "active"),
      rootPath: String(w.root_directory || "/public_html"), phpVersion: w.php_version || null
    })).filter((w) => w.domain);
    const authError = [subs, doms, sites].some((x) => x.status === 401);
    return {
      connected: !authError,
      authError,
      subscriptions,
      domains,
      websites,
      message: authError ? "Hostinger API anahtarı kabul edilmedi; yeniden bağla." : `${subscriptions.length} plan · ${domains.length} alan adı · ${websites.length} site`
    };
  });

  route("GET", "/api/me/hostinger/dns", async ({ user, url }) => {
    need(user, 401, "Giriş yapın");
    const domain = String(url.searchParams.get("domain") || "").trim().toLowerCase();
    need(/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain), 400, "Geçerli bir alan adı gir (ör. sitem.com)");
    const srv = q("SELECT * FROM user_servers WHERE user_id=? AND provider='hostinger' ORDER BY updated DESC LIMIT 1").get(user.id);
    const token = hostingerTokenFor(user, srv);
    need(token, 400, "DNS kayıtlarını okumak için önce Hostinger API anahtarını bağla");
    const r = await hostingerGet(token, "/api/dns/v1/zones/" + encodeURIComponent(domain));
    need(r.ok, r.status === 401 || r.status === 403 ? 403 : 502, "Hostinger DNS kayıtları okunamadı (anahtar izinlerini kontrol et)");
    const records = Array.isArray(r.data) ? r.data : Array.isArray(r.data?.data) ? r.data.data : [];
    return { domain, records: records.slice(0, 200) };
  });

  // ---------- 3. Sunucu Dosya Yönetimi & Uygulama Kurulumu ----------
  route("GET", "/api/me/servers/:id/files", ({ user, params, url }) => {
    const srv = ownServer(user, params.id);
    const prefix = cleanServerPath(url.searchParams.get("path") || "", "/");
    need(prefix, 400, "Geçersiz klasör yolu");
    const rows = q("SELECT id,path,kind,size,source,status,updated,content FROM user_server_files WHERE user_id=? AND server_id=? ORDER BY kind DESC, path ASC").all(user.id, srv.id);
    const filtered = prefix === "/" ? rows : rows.filter((r) => r.path === prefix || r.path.startsWith(prefix + "/"));
    return {
      server: pubServer(srv),
      rootPath: srv.root_path || "/public_html",
      files: filtered.map((r) => ({ id: r.id, path: r.path, kind: r.kind, size: r.size, source: r.source || srv.provider, status: r.status, updated: r.updated, preview: r.kind === "file" ? String(r.content || "").slice(0, 200000) : "" }))
    };
  });

  route("PUT", "/api/me/servers/:id/files", ({ user, params, body }) => {
    const srv = ownServer(user, params.id);
    const filePath = cleanServerPath(body.path, "");
    need(filePath && filePath !== "/", 400, "Geçerli bir dosya veya klasör yolu gir (ör. /public_html/index.html)");
    const kind = body.kind === "dir" ? "dir" : "file";
    const content = kind === "dir" ? "" : String(body.content ?? "");
    need(content.length <= 512000, 413, "Dosya boyutu en fazla 500 KB olabilir");
    const size = Buffer.byteLength(content, "utf8");
    // Üst klasörleri otomatik oluştur
    const segs = filePath.split("/").filter(Boolean);
    let acc = "";
    for (let i = 0; i < segs.length - 1; i++) {
      acc += "/" + segs[i];
      q("INSERT OR IGNORE INTO user_server_files(id,user_id,server_id,path,kind,content,size,source,status) VALUES(?,?,?,?,?,?,?,?,?)")
        .run("sf_" + crypto.randomBytes(6).toString("hex"), user.id, srv.id, acc, "dir", "", 0, srv.provider, "synced");
    }
    const existing = q("SELECT id FROM user_server_files WHERE user_id=? AND server_id=? AND path=?").get(user.id, srv.id, filePath);
    if (existing) {
      q("UPDATE user_server_files SET kind=?, content=?, size=?, status='modified', updated=datetime('now') WHERE id=?").run(kind, content, size, existing.id);
    } else {
      const total = q("SELECT COUNT(*) n FROM user_server_files WHERE user_id=? AND server_id=?").get(user.id, srv.id).n;
      need(total < 250, 400, "Bu sunucu alanında en fazla 250 dosya/klasör saklanabilir");
      q("INSERT INTO user_server_files(id,user_id,server_id,path,kind,content,size,source,status) VALUES(?,?,?,?,?,?,?,?,?)")
        .run("sf_" + crypto.randomBytes(6).toString("hex"), user.id, srv.id, filePath, kind, content, size, srv.provider, "added");
    }
    return { ok: true, path: filePath, kind, size };
  });

  route("DELETE", "/api/me/servers/:id/files", ({ user, params, url, body }) => {
    const srv = ownServer(user, params.id);
    const filePath = cleanServerPath(url.searchParams.get("path") || body?.path || "", "");
    need(filePath && filePath !== "/", 400, "Silinecek yol geçersiz");
    const r = q("DELETE FROM user_server_files WHERE user_id=? AND server_id=? AND (path=? OR path LIKE ?)").run(user.id, srv.id, filePath, filePath + "/%");
    return { ok: true, removed: r.changes };
  });

  route("POST", "/api/me/servers/:id/deploy-app", ({ user, params, body }) => {
    const srv = ownServer(user, params.id);
    const kind = Object.hasOwn(APP_PRESETS, body.kind) ? body.kind : "studio";
    const targetPath = cleanServerPath(body.targetPath || srv.root_path || "/public_html", "/public_html");
    need(targetPath, 400, "Hedef klasör yolu geçersiz");
    const appTitle = String(body.title || "Gitmapp Projesi").trim().slice(0, 80);
    const appId = String(body.appId || "").trim().slice(0, 60);
    const studioHtml = typeof body.html === "string" ? body.html.slice(0, 500000) : "";
    if (kind === "studio") need(studioHtml.trim().length > 0, 400, "Dağıtılacak aktif proje kodu bulunamadı");

    const files = buildPresetFiles(kind, targetPath, appTitle, studioHtml);
    // Kök klasörü kaydet
    q("INSERT OR IGNORE INTO user_server_files(id,user_id,server_id,path,kind,content,size,source,status) VALUES(?,?,?,?,?,?,?,?,?)")
      .run("sf_" + crypto.randomBytes(6).toString("hex"), user.id, srv.id, targetPath, "dir", "", 0, srv.provider, "synced");

    let count = 0;
    for (const f of files) {
      if (!f.path) continue;
      const size = f.kind === "file" ? Buffer.byteLength(f.content || "", "utf8") : 0;
      const ex = q("SELECT id FROM user_server_files WHERE user_id=? AND server_id=? AND path=?").get(user.id, srv.id, f.path);
      if (ex) {
        q("UPDATE user_server_files SET kind=?, content=?, size=?, status='deployed', updated=datetime('now') WHERE id=?").run(f.kind, f.content || "", size, ex.id);
      } else {
        q("INSERT INTO user_server_files(id,user_id,server_id,path,kind,content,size,source,status) VALUES(?,?,?,?,?,?,?,?,?)")
          .run("sf_" + crypto.randomBytes(6).toString("hex"), user.id, srv.id, f.path, f.kind, f.content || "", size, srv.provider, "deployed");
      }
      if (f.kind === "file") count++;
    }
    const depId = "dep_" + crypto.randomBytes(6).toString("hex");
    const summary = `${APP_PRESETS[kind].name} · ${count} dosya ${targetPath} dizinine hazırlandı`;
    q("INSERT INTO user_server_deployments(id,user_id,server_id,app_id,app_title,template_kind,target_path,file_count,status,summary) VALUES(?,?,?,?,?,?,?,?,?,?)")
      .run(depId, user.id, srv.id, appId, appTitle, kind, targetPath, count, "ready", summary);

    const deployCmd = srv.provider === "hostinger"
      ? `# Hostinger hPanel veya SFTP ile aktarım\nsftp -P ${srv.port || 65002} ${srv.username || "u123456789"}@${srv.host || srv.domain || "sunucu.hostinger.com"}:${targetPath}`
      : `rsync -avz -e "ssh -p ${srv.port || 22}" ./dist/ ${srv.username || "root"}@${srv.host || "sunucu.alanadin.com"}:${targetPath}/`;

    return { ok: true, deployment: { id: depId, appTitle, kind, targetPath, fileCount: count, status: "ready", summary }, deployCmd };
  });

  route("GET", "/api/me/servers/:id/deployments", ({ user, params }) => {
    const srv = ownServer(user, params.id);
    const items = q("SELECT * FROM user_server_deployments WHERE user_id=? AND server_id=? ORDER BY created DESC LIMIT 30").all(user.id, srv.id);
    return { deployments: items };
  });

  // ---------- 4. Kullanıcı Sunucu Mail / SMTP Ayarları & Canlı Test ----------
  route("GET", "/api/me/mail-config", ({ user }) => {
    need(user, 401, "Giriş yapın");
    const rows = q("SELECT * FROM user_mail_configs WHERE user_id=? ORDER BY updated DESC").all(user.id);
    return { configs: rows.map(pubMail) };
  });

  route("PUT", "/api/me/mail-config", ({ user, body }) => {
    need(user, 401, "Giriş yapın");
    const id = typeof body.id === "string" && /^ml_[a-z0-9]{6,24}$/.test(body.id) ? body.id : "ml_" + crypto.randomBytes(6).toString("hex");
    const existing = q("SELECT * FROM user_mail_configs WHERE id=?").get(id);
    if (existing) need(existing.user_id === user.id, 403, "Bu mail ayarına erişim yetkin yok");

    const label = String(body.label ?? existing?.label ?? "Sunucu Mail").trim().slice(0, 80);
    need(label.length >= 2, 400, "Mail profil adı en az 2 karakter olmalı");
    const provider = MAIL_PROVIDERS.has(body.provider) ? body.provider : (existing?.provider || "hostinger");
    const smtpHost = String(body.smtpHost ?? existing?.smtp_host ?? (provider === "hostinger" ? "smtp.hostinger.com" : "")).trim().toLowerCase().slice(0, 200);
    need(smtpHost && /^[a-z0-9.-]{3,200}$/.test(smtpHost), 400, "SMTP sunucu adresi geçersiz (ör. smtp.hostinger.com)");
    const smtpPort = Number(body.smtpPort ?? existing?.smtp_port ?? 465);
    need(ALLOWED_SMTP_PORTS.has(smtpPort), 400, "SMTP portu 465, 587, 2525 veya 25 olmalı");
    const smtpUser = String(body.smtpUser ?? existing?.smtp_user ?? "").trim().slice(0, 200);
    const fromAddr = String(body.fromAddr ?? existing?.from_addr ?? (smtpUser ? `${label} <${smtpUser}>` : "")).trim().slice(0, 200);
    need(!fromAddr || /^([^<>\r\n]{0,80}<)?[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+>?$/.test(fromAddr), 400, "Gönderen biçimi geçersiz (ör. Destek <destek@alanadin.com>)");
    const domain = String(body.domain ?? existing?.domain ?? (smtpUser.split("@")[1] || "")).trim().toLowerCase().slice(0, 160);
    const imapHost = String(body.imapHost ?? existing?.imap_host ?? (provider === "hostinger" ? "imap.hostinger.com" : "")).trim().toLowerCase().slice(0, 200);
    const imapPort = Number(body.imapPort ?? existing?.imap_port ?? 993);
    need(Number.isSafeInteger(imapPort) && imapPort >= 1 && imapPort <= 65535, 400, "IMAP portu geçersiz");
    const serverId = String(body.serverId ?? existing?.server_id ?? "").trim().slice(0, 40);

    let passEnc = existing?.smtp_pass_enc || "";
    let passSet = existing?.smtp_pass_set ? 1 : 0;
    if (typeof body.smtpPass === "string" && body.smtpPass.length > 0) {
      passEnc = encKey(body.smtpPass.slice(0, 300));
      passSet = 1;
    }

    if (existing) {
      q(`UPDATE user_mail_configs SET server_id=?, label=?, provider=?, domain=?, smtp_host=?, smtp_port=?, smtp_user=?, smtp_pass_enc=?, smtp_pass_set=?, from_addr=?, imap_host=?, imap_port=?, updated=datetime('now') WHERE id=? AND user_id=?`)
        .run(serverId, label, provider, domain, smtpHost, smtpPort, smtpUser, passEnc, passSet, fromAddr, imapHost, imapPort, id, user.id);
    } else {
      const count = q("SELECT COUNT(*) n FROM user_mail_configs WHERE user_id=?").get(user.id).n;
      need(count < 20, 400, "En fazla 20 mail ayarı kaydedebilirsin");
      q(`INSERT INTO user_mail_configs(id,user_id,server_id,label,provider,domain,smtp_host,smtp_port,smtp_user,smtp_pass_enc,smtp_pass_set,from_addr,imap_host,imap_port) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(id, user.id, serverId, label, provider, domain, smtpHost, smtpPort, smtpUser, passEnc, passSet, fromAddr, imapHost, imapPort);
    }
    return { config: pubMail(q("SELECT * FROM user_mail_configs WHERE id=?").get(id)) };
  });

  route("DELETE", "/api/me/mail-config/:id", ({ user, params }) => {
    const row = ownMail(user, params.id);
    q("DELETE FROM user_mail_configs WHERE id=? AND user_id=?").run(row.id, user.id);
    return { ok: true };
  });

  route("POST", "/api/me/mail-config/:id/test", async ({ user, params, body }) => {
    const row = ownMail(user, params.id);
    const to = String(body.to || user.email || "").trim();
    need(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to), 400, "Deneme e-postası için geçerli bir alıcı adresi gir");
    if (!mailOutbox) {
      const allowed = await hostAllowed(row.smtp_host, allowLocal);
      need(allowed, 400, "Bu SMTP sunucu adresi güvenlik politikası gereği kullanılamaz");
    }
    let pass = "";
    if (row.smtp_pass_enc) {
      try { pass = decKey(row.smtp_pass_enc); } catch { pass = ""; }
    }
    const cfg = mailOutbox
      ? { outbox: mailOutbox, from: row.from_addr || row.smtp_user }
      : { host: row.smtp_host, port: row.smtp_port, user: row.smtp_user, pass, from: row.from_addr || row.smtp_user };
    const { html, text } = layout({
      title: `${row.label} — Sunucu mail denemesi`,
      intro: "Bu e-postayı görüyorsan Gitmapp Sunucu Çalışma Alanı üzerinden tanımladığın SMTP ayarları başarıyla çalışıyor.",
      rows: [["SMTP Sunucu", `${row.smtp_host}:${row.smtp_port}`], ["Gönderen", row.from_addr || row.smtp_user || "-"]],
      button: "Gitmapp'e dön",
      url: siteUrl
    });
    const t0 = Date.now();
    try {
      const r = await mailSender(cfg, { to, subject: `${row.label} · SMTP bağlantı denemesi`, html, text });
      const msg = `Gönderildi (${r.via || "smtp"} · ${Date.now() - t0} ms)`;
      q("UPDATE user_mail_configs SET last_test_ok=1, last_test_msg=?, last_tested=datetime('now') WHERE id=?").run(msg, row.id);
      return { ok: true, message: msg, config: pubMail(q("SELECT * FROM user_mail_configs WHERE id=?").get(row.id)) };
    } catch (err) {
      const msg = String(err?.message || "SMTP bağlantısı başarısız").slice(0, 220);
      q("UPDATE user_mail_configs SET last_test_ok=0, last_test_msg=?, last_tested=datetime('now') WHERE id=?").run(msg, row.id);
      return { ok: false, message: msg, config: pubMail(q("SELECT * FROM user_mail_configs WHERE id=?").get(row.id)) };
    }
  });

  // ---------- 5. GitHub Depo Dosya Ağacı ve Dosya Okuyucu (Kod Alanı için) ----------
  route("GET", "/api/me/github/tree", async ({ user, url }) => {
    need(user, 401, "Giriş yapın");
    need(user.github_token, 412, "GitHub hesabın bağlı değil");
    const repo = String(url.searchParams.get("repo") || "").trim();
    need(/^[\w.-]+\/[\w.-]+$/.test(repo) && !repo.includes(".."), 400, "Geçerli bir GitHub deposu seç (sahip/depo)");
    let branch = String(url.searchParams.get("branch") || "").trim().slice(0, 120);
    const ghHeaders = { Authorization: "Bearer " + user.github_token, Accept: "application/vnd.github+json", "User-Agent": "gitmapp" };
    if (!branch) {
      const infoRes = await fetchFn(base("github") + "/repos/" + repo, { headers: ghHeaders, signal: AbortSignal.timeout(10000) }).catch(() => null);
      need(infoRes && infoRes.ok, infoRes?.status === 401 ? 412 : 502, "GitHub depo bilgisi okunamadı");
      const info = await infoRes.json().catch(() => ({}));
      branch = info.default_branch || "main";
    }
    const treeRes = await fetchFn(base("github") + `/repos/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`, { headers: ghHeaders, signal: AbortSignal.timeout(12000) }).catch(() => null);
    need(treeRes && treeRes.ok, treeRes?.status === 401 ? 412 : 502, "GitHub dosya ağacı alınamadı");
    const data = await treeRes.json().catch(() => null);
    const raw = Array.isArray(data?.tree) ? data.tree : [];
    const items = raw
      .filter((x) => x && x.path && (x.type === "blob" || x.type === "tree"))
      .slice(0, 600)
      .map((x) => ({ path: x.path, kind: x.type === "tree" ? "dir" : "file", size: x.size || 0, sha: x.sha || "" }));
    return { repo, branch, truncated: !!data?.truncated || raw.length > 600, items };
  });

  route("GET", "/api/me/github/file", async ({ user, url }) => {
    need(user, 401, "Giriş yapın");
    need(user.github_token, 412, "GitHub hesabın bağlı değil");
    const repo = String(url.searchParams.get("repo") || "").trim();
    need(/^[\w.-]+\/[\w.-]+$/.test(repo) && !repo.includes(".."), 400, "Geçerli bir GitHub deposu seç");
    const filePath = String(url.searchParams.get("path") || "").trim().replace(/^\/+/, "");
    need(filePath && !filePath.includes("..") && filePath.length <= 300, 400, "Dosya yolu geçersiz");
    const ref = String(url.searchParams.get("ref") || "").trim().slice(0, 120);
    const encodedPath = filePath.split("/").map(encodeURIComponent).join("/");
    const qs = ref ? "?ref=" + encodeURIComponent(ref) : "";
    const r = await fetchFn(base("github") + `/repos/${repo}/contents/${encodedPath}${qs}`, {
      headers: { Authorization: "Bearer " + user.github_token, Accept: "application/vnd.github+json", "User-Agent": "gitmapp" },
      signal: AbortSignal.timeout(12000)
    }).catch(() => null);
    need(r && r.ok, r?.status === 404 ? 404 : r?.status === 401 ? 412 : 502, "GitHub dosyası okunamadı");
    const data = await r.json().catch(() => null);
    need(data && data.type === "file", 400, "Seçilen öğe bir dosya değil");
    need((data.size || 0) <= 360000, 413, "Dosya önizlemek için çok büyük (>350 KB)");
    const content = data.encoding === "base64" && data.content
      ? Buffer.from(String(data.content).replace(/\n/g, ""), "base64").toString("utf8")
      : String(data.content || "");
    return { repo, path: data.path, sha: data.sha, size: data.size || content.length, content };
  });

  route("GET", "/api/me/github/branches", async ({ user, url }) => {
    need(user, 401, "Giriş yapın");
    need(user.github_token, 412, "GitHub hesabın bağlı değil");
    const repo = String(url.searchParams.get("repo") || "").trim();
    need(/^[\w.-]+\/[\w.-]+$/.test(repo) && !repo.includes(".."), 400, "Geçerli bir GitHub deposu seç (sahip/depo)");
    const ghHeaders = { Authorization: "Bearer " + user.github_token, Accept: "application/vnd.github+json", "User-Agent": "gitmapp" };
    const [infoRes, listRes] = await Promise.all([
      fetchFn(base("github") + "/repos/" + repo, { headers: ghHeaders, signal: AbortSignal.timeout(10000) }).catch(() => null),
      fetchFn(base("github") + `/repos/${repo}/branches?per_page=60`, { headers: ghHeaders, signal: AbortSignal.timeout(10000) }).catch(() => null)
    ]);
    need(listRes && listRes.ok, listRes?.status === 401 ? 412 : 502, "GitHub dalları alınamadı");
    const info = infoRes && infoRes.ok ? await infoRes.json().catch(() => ({})) : {};
    const list = await listRes.json().catch(() => []);
    const defaultBranch = info.default_branch || (Array.isArray(list) && list[0]?.name) || "main";
    const branches = (Array.isArray(list) ? list : [])
      .map((b) => ({ name: b?.name || "", sha: b?.commit?.sha || "", protected: !!b?.protected, isDefault: b?.name === defaultBranch }))
      .filter((b) => b.name);
    branches.sort((a, b) => (a.isDefault === b.isDefault ? a.name.localeCompare(b.name) : a.isDefault ? -1 : 1));
    return { repo, defaultBranch, branches };
  });

  return { APP_PRESETS };
}
