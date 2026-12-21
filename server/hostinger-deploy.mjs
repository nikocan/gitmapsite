// Hostinger VPS otomatik deploy, GitHub push ve Caddy Domain + SSL bağlama modülü.
// Yalnız Node.js yerleşik modülleri; sırlar encKey/decKey ile şifreli saklanır ve günlüğe yazılmaz.
import crypto from "node:crypto";
import net from "node:net";
import dns from "node:dns/promises";
import fs from "node:fs";
import path from "node:path";
import { appUsesFullstackBackend, buildFullstackProjectFiles } from "./fullstack-bundle.mjs";

const DEFAULT_DOCKERFILE = [
  "FROM nginx:alpine",
  "COPY . /usr/share/nginx/html",
  "RUN rm -f /usr/share/nginx/html/.env /usr/share/nginx/html/Dockerfile",
  "EXPOSE 80",
  'CMD ["nginx", "-g", "daemon off;"]'
].join("\n") + "\n";

function isPrivateIp(ip) {
  if (!ip) return true;
  if (ip === "::1" || ip === "::" || /^fe80:/i.test(ip) || /^fc|^fd/i.test(ip)) return true;
  const v4 = ip.startsWith("::ffff:") ? ip.slice(7) : ip;
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(v4);
  if (!m) return false;
  const [a, b] = [+m[1], +m[2]];
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
  );
}

export async function hostAllowed(host, allowLocal = false) {
  const h = String(host || "").trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!h || h.length > 220 || !/^[a-z0-9.:-]+$/.test(h)) return false;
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

export function cleanDomain(raw) {
  const d = String(raw || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (!d || d.length > 253) return null;
  if (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(d)) return null;
  return d;
}

export function cleanVpsIp(raw) {
  const s = String(raw || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/[/:].*$/, "");
  if (!s || s.length > 220) return null;
  if (net.isIP(s)) return s;
  if (/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(s) || s === "localhost") return s;
  return null;
}

export function resolveAgentUrl(rawAgentUrl, vpsIp) {
  const candidate = String(rawAgentUrl || "").trim() || (vpsIp ? `http://${vpsIp}:9090/deploy` : "");
  if (!candidate) return null;
  let u;
  try {
    u = new URL(candidate);
  } catch {
    return null;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  if (!u.hostname) return null;
  return u.toString();
}

export function cleanAppName(raw) {
  const s = String(raw || "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
  return /^[a-z0-9][a-z0-9-]{0,47}$/.test(s) ? s : "gitmapp-app";
}

function parseExtraEnv(raw) {
  const out = {};
  if (!raw) return out;
  if (typeof raw === "object" && !Array.isArray(raw)) {
    for (const [k, v] of Object.entries(raw)) {
      if (/^[A-Z0-9_]{1,80}$/.test(k) && v != null && String(v).trim() !== "") out[k] = String(v).trim().slice(0, 2000);
    }
    return out;
  }
  for (const line of String(raw).split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq <= 0) continue;
    const k = t.slice(0, eq).trim();
    const v = t.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (/^[A-Z0-9_]{1,80}$/.test(k) && v) out[k] = v.slice(0, 2000);
  }
  return out;
}

function mergeEnv(body, saved = {}) {
  const env = { ...saved };
  if (body.supabaseUrl !== undefined) {
    const url = String(body.supabaseUrl || "").trim().slice(0, 400);
    if (url !== (env.NEXT_PUBLIC_SUPABASE_URL || "")) {
      delete env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      delete env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      delete env.SUPABASE_SERVICE_ROLE_KEY;
    }
    if (url) env.NEXT_PUBLIC_SUPABASE_URL = url;
    else delete env.NEXT_PUBLIC_SUPABASE_URL;
  }
  if (body.supabaseAnonKey) {
    const key = String(body.supabaseAnonKey).trim().slice(0, 1200);
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY = key;
    if (key.startsWith("sb_publishable_")) env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = key;
    else delete env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  }
  if (body.supabaseServiceKey) env.SUPABASE_SERVICE_ROLE_KEY = String(body.supabaseServiceKey).trim().slice(0, 1200);
  Object.assign(env, parseExtraEnv(body.extraEnv));
  return env;
}

function safeDecryptJson(raw, decKey) {
  if (!raw) return {};
  try {
    return JSON.parse(decKey(raw)) || {};
  } catch {
    return {};
  }
}

export function registerHostingerDeploy({
  db,
  route,
  need,
  ownApp,
  ghApi,
  slugify,
  encKey,
  decKey,
  requireApproval,
  appHost = "app.gitmapp.com",
  fetchImpl = globalThis.fetch,
  allowLocal = false,
  getAppFunctions = null,
  getAppBilling = null,
  getProjectWorkspace = null,
  verifyLive = null,
  tlsProbe = null,
  scriptPath = path.resolve(process.cwd(), "scripts/setup-hostinger-vps.sh")
}) {
  const q = (sql) => db.prepare(sql);
  const now = () => new Date().toISOString();

  db.exec(`
    CREATE TABLE IF NOT EXISTS hostinger_deploy_configs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      app_id TEXT NOT NULL DEFAULT '',
      vps_ip TEXT NOT NULL DEFAULT '',
      agent_url TEXT NOT NULL DEFAULT '',
      secret_enc TEXT NOT NULL DEFAULT '',
      domain TEXT NOT NULL DEFAULT '',
      env_enc TEXT NOT NULL DEFAULT '',
      last_deploy_at TEXT,
      last_status TEXT,
      last_url TEXT,
      updated TEXT NOT NULL,
      UNIQUE(user_id, app_id)
    );
    CREATE TABLE IF NOT EXISTS hostinger_deploy_runs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      app_id TEXT NOT NULL,
      domain TEXT NOT NULL,
      repo_url TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL,
      live_url TEXT,
      error TEXT,
      steps_json TEXT NOT NULL DEFAULT '[]',
      created TEXT NOT NULL,
      finished TEXT
    );
  `);

  function getConfigRow(userId, appId) {
    if (appId) {
      const exact = q("SELECT * FROM hostinger_deploy_configs WHERE user_id=? AND app_id=?").get(userId, appId);
      if (exact) return exact;
    }
    return q("SELECT * FROM hostinger_deploy_configs WHERE user_id=? ORDER BY updated DESC LIMIT 1").get(userId) || null;
  }

  function publicConfig(row, appId) {
    if (!row) {
      return {
        vpsIp: "",
        agentUrl: "",
        secretSet: false,
        domain: "",
        supabaseUrl: "",
        supabaseAnonKeySet: false,
        supabaseServiceKeySet: false,
        envKeys: [],
        lastUrl: null,
        lastStatus: null,
        lastDeployAt: null
      };
    }
    const sameApp = !appId || row.app_id === appId;
    const env = sameApp ? safeDecryptJson(row.env_enc, decKey) : {};
    return {
      vpsIp: row.vps_ip || "",
      agentUrl: row.agent_url || "",
      secretSet: !!row.secret_enc,
      domain: sameApp ? row.domain || "" : "",
      supabaseUrl: sameApp ? (env.NEXT_PUBLIC_SUPABASE_URL || "") : "",
      supabaseAnonKeySet: sameApp ? !!env.NEXT_PUBLIC_SUPABASE_ANON_KEY : false,
      supabaseServiceKeySet: sameApp ? !!env.SUPABASE_SERVICE_ROLE_KEY : false,
      envKeys: sameApp ? Object.keys(env) : [],
      lastUrl: sameApp ? row.last_url || null : null,
      lastStatus: sameApp ? row.last_status || null : null,
      lastDeployAt: sameApp ? row.last_deploy_at || null : null
    };
  }

  function fnOpts(appId) {
    const api = typeof getAppFunctions === "function" ? getAppFunctions() : null;
    const billApi = typeof getAppBilling === "function" ? getAppBilling() : null;
    const wsApi = typeof getProjectWorkspace === "function" ? getProjectWorkspace() : null;
    return {
      routes: api?.listRoutes ? api.listRoutes(appId) : [],
      secretKeys: api?.listSecrets ? api.listSecrets(appId).map((s) => s.key) : [],
      plans: billApi?.listPlans ? billApi.listPlans(appId) : [],
      workspaceFiles: wsApi?.listFilesWithContent ? wsApi.listFilesWithContent(appId) : [],
    };
  }

  function saveConfig(userId, appId, { vpsIp, agentUrl, webhookSecret, domain, env, lastStatus, lastUrl }) {
    const prev = q("SELECT * FROM hostinger_deploy_configs WHERE user_id=? AND app_id=?").get(userId, appId || "");
    const fallback = !prev ? getConfigRow(userId, "") : null;
    const secretEnc = webhookSecret ? encKey(webhookSecret) : (prev?.secret_enc || fallback?.secret_enc || "");
    const envEnc = encKey(JSON.stringify(env || {}));
    const ts = now();
    q(`
      INSERT INTO hostinger_deploy_configs (user_id, app_id, vps_ip, agent_url, secret_enc, domain, env_enc, last_deploy_at, last_status, last_url, updated)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, app_id) DO UPDATE SET
        vps_ip=excluded.vps_ip,
        agent_url=excluded.agent_url,
        secret_enc=excluded.secret_enc,
        domain=excluded.domain,
        env_enc=excluded.env_enc,
        last_deploy_at=COALESCE(excluded.last_deploy_at, hostinger_deploy_configs.last_deploy_at),
        last_status=COALESCE(excluded.last_status, hostinger_deploy_configs.last_status),
        last_url=COALESCE(excluded.last_url, hostinger_deploy_configs.last_url),
        updated=excluded.updated
    `).run(
      userId,
      appId || "",
      vpsIp || "",
      agentUrl || "",
      secretEnc,
      domain || "",
      envEnc,
      lastStatus ? ts : null,
      lastStatus || null,
      lastUrl || null,
      ts
    );
  }

  async function pushAppToGitHub(user, app, emit, opts = {}) {
    need(user.github_token, 412, "Önce GitHub hesabını bağla (Bağlantılar › GitHub).");
    const login = user.github_login;
    need(login, 412, "GitHub kullanıcı adı bulunamadı; GitHub bağlantını yenile.");

    const existingSlug = app.github_repo && String(app.github_repo).match(/github\.com\/([^/]+)\/([^/]+?)(?:\.git)?$/i);
    let repoOwner = existingSlug ? existingSlug[1] : login;
    const repoName = existingSlug ? existingSlug[2] : "gitmapp-" + (app.slug || slugify(app.title || "uygulama"));

    emit({ type: "log", line: `GitHub deposu kontrol ediliyor: ${repoOwner}/${repoName}` });
    let repo = await ghApi(user.github_token, "GET", `/repos/${repoOwner}/${repoName}`);
    if (repo.status === 404) {
      emit({ type: "log", line: `Yeni GitHub deposu oluşturuluyor: ${repoName}` });
      repo = await ghApi(user.github_token, "POST", "/user/repos", {
        name: repoName,
        description: ((app.title || "Gitmapp uygulaması") + " — Gitmapp ile üretildi").slice(0, 300),
        homepage: app.slug ? `https://${appHost}/${app.slug}` : undefined,
        auto_init: false
      });
      need(repo.ok, 502, "GitHub deposu oluşturulamadı: " + (repo.data?.message || repo.status));
      repoOwner = repo.data?.owner?.login || login;
    } else {
      need(repo.ok, 502, "GitHub deposuna erişilemedi: " + (repo.data?.message || repo.status));
    }

    const extraOpts = fnOpts(app.id);
    const fullstack = opts.mode === "fullstack" || extraOpts.workspaceFiles.length > 0 || (opts.mode !== "static" && appUsesFullstackBackend(app.html));
    if (fullstack) {
      emit({ type: "log", line: "Full-stack Node.js 22 + SQLite + GitmappAuth Docker paketi GitHub'a yükleniyor..." });
      const files = buildFullstackProjectFiles(app, { slug: app.slug || repoName, ...extraOpts });
      for (const f of files) {
        const ex = await ghApi(user.github_token, "GET", `/repos/${repoOwner}/${repoName}/contents/${f.path}`);
        const put = await ghApi(user.github_token, "PUT", `/repos/${repoOwner}/${repoName}/contents/${f.path}`, {
          message: `Gitmapp Full-Stack: ${f.path}`,
          content: Buffer.from(f.content, "utf8").toString("base64"),
          ...(ex.ok && ex.data?.sha ? { sha: ex.data.sha } : {})
        });
        need(put.ok, 502, `${f.path} GitHub'a yüklenemedi: ` + (put.data?.message || put.status));
      }
      emit({ type: "log", line: `${files.length} full-stack proje dosyası (server.mjs, public/index.html, Dockerfile, docker-compose.yml) yüklendi.` });
    } else {
      const htmlContent = String(app.html || "<!doctype html><html lang=\"tr\"><body><h1>Gitmapp</h1></body></html>");
      const exHtml = await ghApi(user.github_token, "GET", `/repos/${repoOwner}/${repoName}/contents/index.html`);
      const putHtml = await ghApi(user.github_token, "PUT", `/repos/${repoOwner}/${repoName}/contents/index.html`, {
        message: "Gitmapp: Hostinger VPS yayını güncellendi",
        content: Buffer.from(htmlContent, "utf8").toString("base64"),
        ...(exHtml.ok && exHtml.data?.sha ? { sha: exHtml.data.sha } : {})
      });
      need(putHtml.ok, 502, "index.html GitHub'a yüklenemedi: " + (putHtml.data?.message || putHtml.status));

      // Dockerfile yoksa varsayılan nginx:alpine Dockerfile ekle
      const exDf = await ghApi(user.github_token, "GET", `/repos/${repoOwner}/${repoName}/contents/Dockerfile`);
      if (exDf.status === 404) {
        emit({ type: "log", line: "Depoda Dockerfile yoktu; üretim için nginx:alpine Dockerfile eklendi." });
        await ghApi(user.github_token, "PUT", `/repos/${repoOwner}/${repoName}/contents/Dockerfile`, {
          message: "Gitmapp: otomatik Docker yayın dosyası eklendi",
          content: Buffer.from(DEFAULT_DOCKERFILE, "utf8").toString("base64")
        });
      }
    }

    const repoMeta = await ghApi(user.github_token, "GET", `/repos/${repoOwner}/${repoName}`);
    const branch = repoMeta.data?.default_branch || "main";
    const repoUrl = `https://github.com/${repoOwner}/${repoName}`;
    q("UPDATE apps SET github_repo=? WHERE id=?").run(repoUrl, app.id);
    return { repoUrl, repoName, branch };
  }

  async function callVpsAgent({ agentUrl, webhookSecret, payload, emit }) {
    const raw = JSON.stringify(payload);
    const sig = "sha256=" + crypto.createHmac("sha256", webhookSecret).update(raw).digest("hex");

    let resp;
    try {
      resp = await fetchImpl(agentUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream, application/json",
          "X-Gitmapp-Secret": webhookSecret,
          "X-Hub-Signature-256": sig
        },
        body: raw
      });
    } catch (err) {
      throw new Error(`Hostinger VPS ajanına ulaşılamadı (${agentUrl}): ${err?.message || err}`);
    }

    if (!resp.ok) {
      const txt = await resp.text().catch(() => "");
      let msg = txt.slice(0, 240);
      try { msg = JSON.parse(txt).error || msg; } catch {}
      throw new Error(`VPS ajanı hata döndürdü (HTTP ${resp.status}): ${msg || "Bilinmeyen hata"}`);
    }

    const ct = String(resp.headers?.get?.("content-type") || "");
    if (ct.includes("text/event-stream") && resp.body) {
      const reader = resp.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      let finalResult = null;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const parts = buf.split("\n\n");
        buf = parts.pop() || "";
        for (const chunk of parts) {
          for (const line of chunk.split("\n")) {
            if (!line.startsWith("data:")) continue;
            const jsonStr = line.slice(5).trim();
            if (!jsonStr) continue;
            let ev;
            try { ev = JSON.parse(jsonStr); } catch { continue; }
            if (ev.type === "error") throw new Error(ev.error || "VPS deploy hatası");
            if (ev.type === "done") finalResult = ev;
            else emit(ev);
          }
        }
      }
      return finalResult || { ok: true, url: `https://${payload.domain}` };
    }

    const data = await resp.json().catch(() => ({}));
    if (Array.isArray(data.logs)) {
      for (const item of data.logs) {
        if (item && typeof item === "object") emit(item);
        else if (typeof item === "string") emit({ type: "log", line: item });
      }
    }
    if (data.ok === false) throw new Error(data.error || "VPS deploy başarısız oldu");
    return data;
  }

  // Kurulum betiğini arayüzden kopyalamak için
  route("GET", "/api/deploy/hostinger/script", ({ user }) => {
    need(user, 401, "Giriş yapın");
    need(fs.existsSync(scriptPath), 404, "Hostinger VPS kurulum betiği bulunamadı");
    return { filename: "setup-hostinger-vps.sh", script: fs.readFileSync(scriptPath, "utf8") };
  });

  // Kayıtlı VPS yapılandırması ve son yayın kayıtları
  route("GET", "/api/deploy/hostinger/config", ({ user, url }) => {
    need(user, 401, "Giriş yapın");
    const appId = String(url?.searchParams?.get("appId") || "").trim();
    if (appId) ownApp(user, appId);
    const row = getConfigRow(user.id, appId);
    const runs = appId
      ? q("SELECT id, app_id, domain, repo_url, status, live_url, error, created, finished FROM hostinger_deploy_runs WHERE user_id=? AND app_id=? ORDER BY created DESC LIMIT 10").all(user.id, appId)
      : q("SELECT id, app_id, domain, repo_url, status, live_url, error, created, finished FROM hostinger_deploy_runs WHERE user_id=? ORDER BY created DESC LIMIT 10").all(user.id);
    return { config: publicConfig(row, appId), runs };
  });

  // VPS yapılandırmasını kaydet (sırlar şifreli saklanır)
  route("PUT", "/api/deploy/hostinger/config", async ({ user, body }) => {
    need(user, 401, "Giriş yapın");
    const appId = String(body.appId || "").trim();
    if (appId) ownApp(user, appId);
    const vpsIp = body.vpsIp ? cleanVpsIp(body.vpsIp) : "";
    need(!body.vpsIp || vpsIp, 400, "Geçerli bir Hostinger VPS IP adresi veya sunucu adı gir.");
    const agentUrl = body.agentUrl || vpsIp ? resolveAgentUrl(body.agentUrl, vpsIp) : "";
    need((!body.agentUrl && !vpsIp) || agentUrl, 400, "Geçerli bir Agent URL gir (ör. http://VPS_IP:9090/deploy).");
    if (agentUrl) {
      const u = new URL(agentUrl);
      need(await hostAllowed(u.hostname, allowLocal), 400, "Özel ağ veya yerel sunucu adresine (SSRF) izin verilmez.");
    }
    const domain = body.domain ? cleanDomain(body.domain) : "";
    need(!body.domain || domain, 400, "Geçerli bir alan adı gir (ör. uygulamam.com).");

    const prev = getConfigRow(user.id, appId);
    const sameApp = !!(prev && prev.app_id === appId);
    const savedEnv = sameApp ? safeDecryptJson(prev?.env_enc, decKey) : {};
    const mergedEnv = mergeEnv(body, savedEnv);
    const secret = String(body.webhookSecret || "").trim();
    need(!secret || secret.length >= 12, 400, "Webhook Secret en az 12 karakter olmalıdır.");

    saveConfig(user.id, appId, { vpsIp, agentUrl, webhookSecret: secret, domain, env: mergedEnv });
    return { ok: true, config: publicConfig(getConfigRow(user.id, appId), appId) };
  });

  // Canlıya Al: GitHub Push -> Hostinger VPS Docker Build -> Caddy SSL & Domain
  route("POST", "/api/deploy/hostinger", async ({ user, body, res, cors = {} }) => {
    need(user, 401, "Giriş yapın");
    const appId = String(body.appId || "").trim();
    need(appId, 400, "Yayınlanacak proje seçilmedi (appId gerekli).");
    const app = ownApp(user, appId);
    if (requireApproval) requireApproval(app);

    const prev = getConfigRow(user.id, appId);
    const sameApp = !!(prev && prev.app_id === appId);
    const vpsIp = cleanVpsIp(body.vpsIp || prev?.vps_ip || "");
    const agentUrl = resolveAgentUrl(body.agentUrl || prev?.agent_url || "", vpsIp);
    need(agentUrl, 400, "Hostinger VPS IP adresi veya Agent URL gir.");

    const agentHost = new URL(agentUrl).hostname;
    need(await hostAllowed(agentHost, allowLocal), 400, "Özel ağ veya yerel sunucu adresine (SSRF) bağlanılamaz.");

    const domain = cleanDomain(body.domain || (sameApp ? prev?.domain : "") || "");
    need(domain, 400, "Geçerli bir alan adı gir (ör. uygulamam.com).");

    const webhookSecret = String(body.webhookSecret || "").trim() || (prev?.secret_enc ? decKey(prev.secret_enc) : "");
    need(webhookSecret && webhookSecret.length >= 12, 400, "Webhook Secret gerekli (kurulum betiği çıktısından kopyala).");

    const savedEnv = sameApp ? safeDecryptJson(prev?.env_enc, decKey) : {};
    const env = mergeEnv(body, savedEnv);

    // Yapılandırmayı şifreli kaydet
    saveConfig(user.id, appId, { vpsIp: vpsIp || agentHost, agentUrl, webhookSecret, domain, env });

    const runId = "hd_" + crypto.randomBytes(6).toString("hex");
    const createdAt = now();
    q("INSERT INTO hostinger_deploy_runs (id, user_id, app_id, domain, status, created) VALUES (?, ?, ?, ?, 'running', ?)").run(
      runId,
      user.id,
      appId,
      domain,
      createdAt
    );

    const wantsStream = !!res && body.stream !== false;
    const collectedSteps = [];
    const collectedLogs = [];

    const emit = (ev) => {
      if (ev.type === "step") collectedSteps.push(ev);
      if (ev.type === "log") collectedLogs.push(ev.line);
      if (wantsStream && !res.destroyed && !res.writableEnded) {
        res.write("data: " + JSON.stringify(ev) + "\n\n");
      }
    };

    if (wantsStream) {
      res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
        Connection: "keep-alive",
        ...cors
      });
    }

    try {
      // ADIM 1: GitHub Repo Oluştur / Pushla
      emit({
        type: "step",
        step: 1,
        status: "running",
        title: "Adım 1: GitHub Deposuna Gönderiliyor",
        detail: "Proje kodları GitHub'a aktarılıyor..."
      });

      let repoUrl;
      let repoName;
      let branch = "main";

      if (user.github_token) {
        const pushed = await pushAppToGitHub(user, app, emit, { mode: body.mode });
        repoUrl = pushed.repoUrl;
        repoName = pushed.repoName;
        branch = pushed.branch;
      } else if (body.repoUrl && /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+(?:\.git)?$/i.test(String(body.repoUrl).trim())) {
        repoUrl = String(body.repoUrl).trim().replace(/\.git$/, "");
        repoName = repoUrl.split("/").pop();
        emit({ type: "log", line: `Mevcut GitHub deposu kullanılıyor: ${repoUrl}` });
      } else {
        throw new Error("Önce GitHub hesabını bağla (Bağlantılar › GitHub) ya da mevcut bir GitHub depo adresi gir.");
      }

      emit({
        type: "step",
        step: 1,
        status: "done",
        title: "Adım 1: GitHub Repo Oluşturuldu",
        detail: repoUrl,
        repoUrl
      });

      // ADIM 2 & 3: Hostinger VPS Agent -> Docker Build -> Caddy SSL & Domain
      emit({
        type: "step",
        step: 2,
        status: "running",
        title: "Adım 2: Docker Build Alınıyor",
        detail: `Hostinger VPS ajanına (${agentHost}) deploy isteği gönderiliyor...`
      });

      if (/^http:\/\//i.test(agentUrl) && !/^http:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::|\/|$)/i.test(agentUrl)) {
        emit({ type: "log", line: "[uyarı] VPS ajanı düz HTTP üzerinden çağrılıyor; üretim ortamında HTTPS (Caddy ters vekil) önerilir." });
      }
      const appName = cleanAppName(repoName || app.slug || app.title);
      const agentRes = await callVpsAgent({
        agentUrl,
        webhookSecret,
        payload: {
          appName,
          repoUrl: repoUrl.endsWith(".git") ? repoUrl : repoUrl + ".git",
          branch,
          domain,
          env,
          ...(user.github_token ? { gitToken: user.github_token } : {})
        },
        emit
      });

      const liveUrl = agentRes.url || `https://${domain}`;
      if (!collectedSteps.some((s) => s.step === 2 && s.status === "done")) {
        emit({ type: "step", step: 2, status: "done", title: "Adım 2: Docker Build Tamamlandı", detail: agentRes.port ? `Port ${agentRes.port}` : "Konteyner çalışıyor" });
      }
      if (!collectedSteps.some((s) => s.step === 3 && s.status === "done")) {
        emit({ type: "step", step: 3, status: "done", title: "Adım 3: Caddy ve Alan Adı Yönlendirildi", detail: liveUrl });
      }

      let verification = null;
      if (typeof verifyLive === "function" || typeof tlsProbe === "function") {
        emit({ type: "step", step: 4, status: "running", title: "Adım 4: Canlı Site & TLS Doğrulaması", detail: `${liveUrl} kontrol ediliyor...` });
        const [httpRes, tlsRes] = await Promise.all([
          typeof verifyLive === "function"
            ? Promise.resolve().then(() => verifyLive(liveUrl)).catch((e) => ({ ok: false, error: e?.message || "HTTP kontrolü başarısız" }))
            : null,
          typeof tlsProbe === "function" && domain && !/^(?:127\.0\.0\.1|localhost)$/i.test(domain)
            ? Promise.resolve().then(() => tlsProbe(domain, 4000)).catch((e) => ({ ok: false, error: e?.message || "TLS kontrolü başarısız" }))
            : null,
        ]);
        const okHttp = httpRes ? !!httpRes.ok : true;
        const okTls = tlsRes ? !!tlsRes.ok : true;
        const vOk = okHttp && okTls;
        const detailParts = [];
        if (httpRes) detailParts.push(httpRes.ok ? `HTTP ${httpRes.status} (${httpRes.ms || 0} ms)` : `HTTP hata: ${httpRes.error || httpRes.status || "?"}`);
        if (tlsRes) detailParts.push(tlsRes.ok ? "TLS geçerli" : `TLS bekleniyor${tlsRes.error ? " (" + tlsRes.error + ")" : ""}`);
        verification = { ok: vOk, http: httpRes, tls: tlsRes };
        emit({
          type: "step",
          step: 4,
          status: vOk ? "done" : "error",
          title: vOk ? "Adım 4: Canlı Site & TLS Doğrulandı" : "Adım 4: Canlı Doğrulama Eksik/Başarısız",
          detail: detailParts.join(" · ") || liveUrl,
        });
      }

      const finishedAt = now();
      q("UPDATE hostinger_deploy_runs SET repo_url=?, status='ok', live_url=?, steps_json=?, finished=? WHERE id=?").run(
        repoUrl,
        liveUrl,
        JSON.stringify(collectedSteps.slice(-12)),
        finishedAt,
        runId
      );
      saveConfig(user.id, appId, { vpsIp: vpsIp || agentHost, agentUrl, webhookSecret, domain, env, lastStatus: "ok", lastUrl: liveUrl });

      const donePayload = { ok: true, runId, liveUrl, repoUrl, domain, port: agentRes.port || null, ...(verification ? { verification } : {}) };
      if (wantsStream) {
        emit({ type: "done", ...donePayload });
        if (!res.writableEnded) res.end();
        return null;
      }
      return { ...donePayload, steps: collectedSteps, logs: collectedLogs };
    } catch (err) {
      const msg = err?.message || String(err);
      const finishedAt = now();
      q("UPDATE hostinger_deploy_runs SET status='error', error=?, steps_json=?, finished=? WHERE id=?").run(
        msg.slice(0, 500),
        JSON.stringify(collectedSteps.slice(-12)),
        finishedAt,
        runId
      );
      saveConfig(user.id, appId, { vpsIp: vpsIp || agentHost, agentUrl, webhookSecret, domain, env, lastStatus: "error", lastUrl: null });

      if (wantsStream) {
        emit({ type: "error", error: msg });
        if (!res.writableEnded) res.end();
        return null;
      }
      const status = err?.status || 502;
      need(false, status, msg);
    }
  });
}
