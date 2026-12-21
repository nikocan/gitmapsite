import { createGeminiLiveToken, geminiLiveModel } from "./gemini-live.mjs";
import { createOpenAIRealtimeCall, openAIRealtimeSession } from "./openai-realtime.mjs";
import { createDotVoiceQuota } from "./dot-voice-quota.mjs";
import {
  JOURNEY_MILESTONES,
  ensureIdeaFactoryTables,
  generateIdeasFromSentence,
  getAgentLearning,
  updateAgentLearning,
  resetAgentLearning,
  deliverIdeaModule,
  deliverIdeaSuite,
} from "./idea-factory.mjs";
import { createHash, createHmac, scryptSync, timingSafeEqual } from "node:crypto";
import {
  clipPlainText,
  normalizeMobileUi,
  resolveMobileColorPalette,
} from "./a2ui-catalog.mjs";
import {
  agentAndroidPackageId,
  buildCapacitorMobileZip,
  buildIosMobileConfig,
  buildSignedAndroidApk,
  ensureApkSigningMaterial,
  generateAgentIconPng,
} from "./mobile-packager.mjs";
import {
  inferModuleSpec,
  ASSISTANT_THEMES,
  APP_MOTION_PRESETS,
  sanitizeModuleFields,
  sanitizeModuleKpis,
  runAssistantAppSelfTest,
  buildGitmappReleaseNote,
} from "./dot-factory.mjs";
import { findReadyTool, normalizeModuleRules, evaluateModuleRules } from "./agent-tools-catalog.mjs";
import { extractWebTarget, persistAgentMedia } from "./agent-os-tools.mjs";
import { publicUrl } from "./web-reference.mjs";
import {
  SYSTEM_APP_KEYS,
  defaultModuleIcon,
  defaultModuleColor,
  escHtml,
  jparse,
  formatGmailRow,
  injectAssistantBridgeScript,
  agentSlug,
  renderAgentLogoSvg,
  renderPersonalAgentLoginHtml,
  renderPersonalAgentMobileAppHtml,
  renderPersonalAgentSwJs,
} from "./personal-agent-mobile-html.mjs";

export {
  formatGmailRow,
  injectAssistantBridgeScript,
  renderPersonalAgentLoginHtml,
  renderPersonalAgentMobileAppHtml,
  renderPersonalAgentSwJs,
};

const clip = (v, max = 300) => String(v ?? "").trim().slice(0, max);
const tl = (kurus) => ((Number(kurus) || 0) / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";
const slugifyMod = (s) =>
  String(s || "")
    .toLocaleLowerCase("tr")
    .replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "modul";

export function registerPersonalAgentMobileApp({
  db,
  route,
  need,
  rid,
  secret = "",
  encKey = null,
  decKey = null,
  siteUrl = "https://gitmapp.com",
  apiBase = "",
  getMailSnapshot = null,
  webSearch = null,
  generateImage = null,
  speakForAgent = null,
  decideApprovalForAgent = null,
  createModuleInternal = null,
  moduleView = null,
  audit = null,
  replyAudio = null,
  mp3Ready = () => true,
  checkPw = null,
  googleOAuthConfigured = () => false,
  geminiKeys = () => [], liveModel = () => undefined, openaiKeys = () => [], realtimeModel = () => undefined, fetchImpl = fetch,
}) {
  ensureIdeaFactoryTables(db);
  const q = (sql) => db.prepare(sql);
  const voiceQuota = createDotVoiceQuota({ db, need });
  const ttsWindows = new Map();
  const loginAttempts = new Map();
  const voiceProvider = value => {
    const provider = value ?? "gitmapp";
    need(["gitmapp", "gemini"].includes(provider), 400, "Metin seslendirme artık Gemini ile çalışır. Ses hesabını yeniden seç.");
    return provider;
  };
  // Canlı ses uygulama genelinde Gemini 4 Live: Gitmapp hesabı veya asistan sahibinin kendi Gemini anahtarı.
  const liveProvider = value => {
    const provider = value ?? "gitmapp";
    need(["gitmapp", "gemini"].includes(provider), 400, "Canlı sesli görüşme yalnız Gemini 4 Live ile açılır.");
    return provider;
  };
  const audioForOwner = async (owner, text, provider, voice, res, wav = false) => {
    const clean = String(text || "").trim();
    need(clean.length > 0 && clean.length <= 6000, 400, "Seslendirilecek metin 1–6000 karakter olmalı.");
    need(typeof replyAudio === "function", 503, "Gemini seslendirme bağlantısı hazır değil.");
    const now = Date.now(), previous = ttsWindows.get(owner.id);
    const window = previous && now - previous.at < 60000 ? previous : { at: now, count: 0 };
    need(window.count < 12, 429, "Seslendirme sınırına ulaştın. Bir dakika sonra tekrar dene.");
    window.count++; ttsWindows.set(owner.id, window);
    if (ttsWindows.size > 512) ttsWindows.delete(ttsWindows.keys().next().value);
    let audio;
    try {
      audio = await replyAudio(owner, clean, { provider, ...(wav ? { wav } : {}), ...(voice ? { voice } : {}), ...(res ? { res } : {}) });
    } catch (error) {
      const status = [429, 503, 504].includes(error?.code) ? error.code : 502;
      need(false, status, "Gemini seslendirmesi tamamlanamadı. Metni sohbette okuyabilirsin.");
    }
    need(audio?.length > 0 && audio.length <= (wav ? 8_640_044 : 5_000_000), 502, "Gemini geçerli bir ses yanıtı döndürmedi.");
    return Buffer.from(audio);
  };
  const tokenSecret = String(secret || "gitmapp-mobile-app-secret");

  db.exec(`
    CREATE TABLE IF NOT EXISTS dot_agent_device_tokens(
      id TEXT PRIMARY KEY,
      agent_id TEXT NOT NULL,
      owner_id TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      label TEXT DEFAULT '',
      revoked INTEGER DEFAULT 0,
      created TEXT DEFAULT (datetime('now')),
      last_used TEXT DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS idx_dot_agent_dev_tok ON dot_agent_device_tokens(agent_id, revoked);

    CREATE TABLE IF NOT EXISTS dot_agent_mail_flags(
      user_id TEXT NOT NULL,
      msg_id TEXT NOT NULL,
      starred INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(user_id, msg_id)
    );

    CREATE TABLE IF NOT EXISTS dot_agent_springboard(
      agent_id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      layout_json TEXT NOT NULL DEFAULT '{}',
      updated TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS dot_agent_media(
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      agent_id TEXT NOT NULL,
      asset_id TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'image',
      prompt TEXT NOT NULL DEFAULT '',
      model TEXT NOT NULL DEFAULT '',
      mime_type TEXT NOT NULL DEFAULT 'image/png',
      source_url TEXT NOT NULL DEFAULT '',
      archived INTEGER NOT NULL DEFAULT 0,
      created TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_dot_agent_media_agent ON dot_agent_media(agent_id, archived, created);
  `);

  try {
    const dtokCols = db.prepare("PRAGMA table_info(dot_agent_device_tokens)").all();
    if (!dtokCols.some((c) => c.name === "user_session_version")) {
      db.exec("ALTER TABLE dot_agent_device_tokens ADD COLUMN user_session_version INTEGER");
    }
  } catch {}

  const hasTableName = (name) => !!q("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name);
  const ensureModuleColumns = () => {
    try {
      const acols = new Set(db.prepare("PRAGMA table_info(dot_agents)").all().map((c) => c.name));
      if (!acols.has("pending_plan_json")) db.exec("ALTER TABLE dot_agents ADD COLUMN pending_plan_json TEXT NOT NULL DEFAULT 'null'");
      if (!acols.has("assistant_theme")) db.exec("ALTER TABLE dot_agents ADD COLUMN assistant_theme TEXT NOT NULL DEFAULT 'aurora'");
    } catch {}
    if (!hasTableName("dot_modules")) return;
    try {
      const mcols = new Set(db.prepare("PRAGMA table_info(dot_modules)").all().map((c) => c.name));
      if (!mcols.has("icon")) db.exec("ALTER TABLE dot_modules ADD COLUMN icon TEXT NOT NULL DEFAULT ''");
      if (!mcols.has("color")) db.exec("ALTER TABLE dot_modules ADD COLUMN color TEXT NOT NULL DEFAULT ''");
      if (!mcols.has("archived")) db.exec("ALTER TABLE dot_modules ADD COLUMN archived INTEGER NOT NULL DEFAULT 0");
      if (!mcols.has("view_mode")) db.exec("ALTER TABLE dot_modules ADD COLUMN view_mode TEXT NOT NULL DEFAULT 'cards'");
      if (!mcols.has("rules_json")) db.exec("ALTER TABLE dot_modules ADD COLUMN rules_json TEXT NOT NULL DEFAULT '[]'");
      if (!mcols.has("theme_id")) db.exec("ALTER TABLE dot_modules ADD COLUMN theme_id TEXT NOT NULL DEFAULT 'aurora'");
      if (!mcols.has("motion_preset")) db.exec("ALTER TABLE dot_modules ADD COLUMN motion_preset TEXT NOT NULL DEFAULT 'calm'");
      if (!mcols.has("custom_style_json")) db.exec("ALTER TABLE dot_modules ADD COLUMN custom_style_json TEXT NOT NULL DEFAULT '{}'");
      if (!mcols.has("release_notes_json")) db.exec("ALTER TABLE dot_modules ADD COLUMN release_notes_json TEXT NOT NULL DEFAULT '[]'");
      if (!mcols.has("test_report_json")) db.exec("ALTER TABLE dot_modules ADD COLUMN test_report_json TEXT NOT NULL DEFAULT 'null'");
      if (!mcols.has("published_url")) db.exec("ALTER TABLE dot_modules ADD COLUMN published_url TEXT NOT NULL DEFAULT ''");
      if (!mcols.has("published_slug")) db.exec("ALTER TABLE dot_modules ADD COLUMN published_slug TEXT NOT NULL DEFAULT ''");
    } catch {}
  };
  const ensureModuleTables = () => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS dot_modules(
        id TEXT PRIMARY KEY,
        owner_id TEXT NOT NULL,
        agent_id TEXT NOT NULL,
        slug TEXT NOT NULL,
        title TEXT NOT NULL,
        kind TEXT NOT NULL DEFAULT 'custom',
        icon TEXT NOT NULL DEFAULT '',
        color TEXT NOT NULL DEFAULT '',
        view_mode TEXT NOT NULL DEFAULT 'cards',
        rules_json TEXT NOT NULL DEFAULT '[]',
        theme_id TEXT NOT NULL DEFAULT 'aurora',
        motion_preset TEXT NOT NULL DEFAULT 'calm',
        custom_style_json TEXT NOT NULL DEFAULT '{}',
        release_notes_json TEXT NOT NULL DEFAULT '[]',
        test_report_json TEXT NOT NULL DEFAULT 'null',
        published_url TEXT NOT NULL DEFAULT '',
        published_slug TEXT NOT NULL DEFAULT '',
        description TEXT DEFAULT '',
        schema_json TEXT NOT NULL DEFAULT '[]',
        kpis_json TEXT NOT NULL DEFAULT '[]',
        version INTEGER NOT NULL DEFAULT 1,
        archived INTEGER NOT NULL DEFAULT 0,
        created TEXT DEFAULT (datetime('now')),
        updated TEXT DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS dot_modules_agent ON dot_modules(agent_id, updated);
      CREATE TABLE IF NOT EXISTS dot_records(
        id TEXT PRIMARY KEY,
        owner_id TEXT NOT NULL,
        module_id TEXT NOT NULL,
        agent_id TEXT NOT NULL,
        title TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'acik',
        amount_kurus INTEGER NOT NULL DEFAULT 0,
        data_json TEXT NOT NULL DEFAULT '{}',
        source TEXT NOT NULL DEFAULT 'text',
        archived INTEGER NOT NULL DEFAULT 0,
        created TEXT DEFAULT (datetime('now')),
        updated TEXT DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS dot_records_mod ON dot_records(module_id, archived, updated);
    `);
    ensureModuleColumns();
  };
  ensureModuleColumns();

  try {
    const cols = db.prepare("PRAGMA table_info(dot_agents)").all();
    if (!cols.some((c) => c.name === "mobile_token_ver")) {
      db.exec("ALTER TABLE dot_agents ADD COLUMN mobile_token_ver INTEGER DEFAULT 1");
    }
  } catch {}

  let cachedOwnerCols = null;
  function loadOwnerRow(ownerId) {
    try {
      if (!cachedOwnerCols) {
        const cols = new Set(db.prepare("PRAGMA table_info(users)").all().map((c) => c.name));
        const wanted = ["id", "email", "name", "pass", "session_version", "google_sub"].filter((c) => cols.has(c));
        cachedOwnerCols = wanted.length ? wanted.join(",") : "id";
      }
      const row = q(`SELECT ${cachedOwnerCols} FROM users WHERE id=?`).get(ownerId);
      return row || { id: ownerId, email: "", name: "" };
    } catch {
      return { id: ownerId, email: "", name: "" };
    }
  }

  const verifyPassword = (pw, h) => {
    if (typeof checkPw === "function") return Boolean(checkPw(pw, h));
    if (!h || typeof h !== "string" || !h.includes(":")) return false;
    const [salt, hex] = h.split(":");
    if (!salt || !hex) return false;
    try {
      const a = scryptSync(String(pw || ""), salt, 64);
      const b = Buffer.from(hex, "hex");
      return a.length === b.length && timingSafeEqual(a, b);
    } catch {
      return false;
    }
  };

  const agentCookieName = (agentId) => "gm_as_" + String(agentId || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32);

  function parseCookies(req) {
    const raw = String(req?.headers?.cookie || "");
    const out = Object.create(null);
    if (!raw) return out;
    for (const part of raw.split(";")) {
      const idx = part.indexOf("=");
      if (idx <= 0) continue;
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      if (!k) continue;
      try { out[k] = decodeURIComponent(v); } catch { out[k] = v; }
    }
    return out;
  }

  const isSecureRequest = (req) =>
    String(apiBase || "").startsWith("https://") ||
    String(req?.headers?.["x-forwarded-proto"] || "").toLowerCase().includes("https");

  function buildAgentCookieHeader(agentId, value, { req = null, clear = false } = {}) {
    const name = agentCookieName(agentId);
    const val = clear ? "" : encodeURIComponent(String(value || ""));
    const maxAge = clear ? 0 : 2592000;
    return `${name}=${val}; Path=/api/dot-factory; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${isSecureRequest(req) ? "; Secure" : ""}`;
  }

  const clientIpOf = (req) =>
    String(req?.headers?.["x-real-ip"] || req?.headers?.["x-forwarded-for"] || req?.socket?.remoteAddress || "local")
      .split(",")[0]
      .trim() || "local";

  function checkLoginRateLimit(agentId, req) {
    const key = `${clientIpOf(req)}:${agentId}`;
    const nowMs = Date.now();
    const cur = loginAttempts.get(key);
    if (cur && nowMs - cur.at < 15 * 60 * 1000 && cur.count >= 10) {
      need(false, 429, "Çok fazla başarısız giriş denemesi. Lütfen 15 dakika sonra tekrar dene.");
    }
    return {
      fail() {
        const latest = loginAttempts.get(key);
        const next = latest && nowMs - latest.at < 15 * 60 * 1000 ? { at: latest.at, count: latest.count + 1 } : { at: nowMs, count: 1 };
        loginAttempts.set(key, next);
        if (loginAttempts.size > 1024) loginAttempts.delete(loginAttempts.keys().next().value);
      },
      clear() {
        loginAttempts.delete(key);
      },
    };
  }

  const signAppToken = (agent) => {
    const ver = Number(agent?.mobile_token_ver) || 1;
    return createHmac("sha256", tokenSecret)
      .update(`gm-mobile-app:${agent.id}:${agent.owner_id}:v${ver}`)
      .digest("base64url")
      .slice(0, 28);
  };

  const verifyAppToken = (agent, candidate) => {
    const raw = String(candidate || "").trim();
    if (!raw) return false;
    const expected = signAppToken(agent);
    if (raw.length !== expected.length) return false;
    try {
      return timingSafeEqual(Buffer.from(raw), Buffer.from(expected));
    } catch {
      return false;
    }
  };

  const hashToken = (tok) => createHash("sha256").update(String(tok || "")).digest("hex");

  function issueDeviceToken(agent, label = "Android APK", userSessionVersion = null) {
    const rawTok = "gma_" + rid(24).replace(/[^a-zA-Z0-9]/g, "") + hashToken(agent.id + Date.now() + rid(8)).slice(0, 16);
    const id = "DT" + rid(8).toUpperCase();
    const ver = userSessionVersion != null && Number.isFinite(Number(userSessionVersion)) ? Number(userSessionVersion) : null;
    q("INSERT INTO dot_agent_device_tokens(id, agent_id, owner_id, token_hash, label, user_session_version) VALUES(?,?,?,?,?,?)")
      .run(id, agent.id, agent.owner_id, hashToken(rawTok), clip(label, 60), ver);
    return rawTok;
  }

  function issueSessionCookieForAgent(agent, { req = null, label = "Web Oturumu" } = {}) {
    const ownerRow = loadOwnerRow(agent.owner_id);
    const ver = ownerRow && ownerRow.session_version !== undefined ? (Number(ownerRow.session_version) || 0) : null;
    const rawTok = issueDeviceToken(agent, label, ver);
    const cookieHeader = buildAgentCookieHeader(agent.id, rawTok, { req, clear: false });
    return { rawTok, cookieHeader };
  }

  function extractReqToken(req, url, agentId = "") {
    const authHdr = String(req?.headers?.authorization || "");
    const bearer = authHdr.startsWith("Bearer ") ? authHdr.slice(7).trim() : "";
    const devHdr = String(req?.headers?.["x-agent-device-token"] || "").trim();
    const qTok = String(url?.searchParams?.get("t") || "").trim();
    const cookies = parseCookies(req);
    const cookieTok = agentId ? String(cookies[agentCookieName(agentId)] || "").trim() : "";
    return { bearer, devHdr, qTok, cookieTok };
  }

  function resolveAuthorizedAgent(agentId, { req, user, url }) {
    const a = q("SELECT * FROM dot_agents WHERE id=?").get(String(agentId || ""));
    need(a, 404, "Kişisel ajan bulunamadı.");
    const ownerRow = loadOwnerRow(a.owner_id);
    if (user && user.id === a.owner_id) {
      return { agent: a, ownerUser: { ...ownerRow, ...user }, scopedToken: signAppToken(a), authMethod: "user" };
    }
    const { bearer, devHdr, qTok, cookieTok } = extractReqToken(req, url, a.id);
    if (verifyAppToken(a, qTok) || verifyAppToken(a, devHdr) || verifyAppToken(a, bearer)) {
      return { agent: a, ownerUser: ownerRow, scopedToken: qTok || devHdr || bearer, authMethod: "app_token" };
    }
    const ownerVer = ownerRow && ownerRow.session_version !== undefined ? (Number(ownerRow.session_version) || 0) : null;
    for (const candidate of [devHdr, bearer, cookieTok].filter((x) => x && x.startsWith("gma_"))) {
      const tokRow = q("SELECT * FROM dot_agent_device_tokens WHERE agent_id=? AND token_hash=? AND revoked=0").get(a.id, hashToken(candidate));
      if (tokRow) {
        if (tokRow.user_session_version != null && ownerVer != null && Number(tokRow.user_session_version) !== ownerVer) {
          continue;
        }
        try { q("UPDATE dot_agent_device_tokens SET last_used=datetime('now') WHERE id=?").run(tokRow.id); } catch {}
        return {
          agent: a,
          ownerUser: ownerRow,
          scopedToken: signAppToken(a),
          deviceTokenId: tokRow.id,
          authMethod: candidate === cookieTok ? "cookie" : "device_token",
        };
      }
    }
    need(false, 403, "Bu kişisel ajana erişim yetkiniz yok veya cihaz oturumu iptal edilmiş.");
  }

  function ownAgent(user, id) {
    need(user, 401, "Giriş yapın.");
    const a = q("SELECT * FROM dot_agents WHERE id=? AND owner_id=?").get(String(id || ""), user.id);
    need(a, 404, "Kişisel ajan bulunamadı.");
    return a;
  }

  async function loadUserMailRows(userId) {
    let starredSet = new Set();
    try {
      const flags = q("SELECT msg_id FROM dot_agent_mail_flags WHERE user_id=? AND starred=1").all(userId);
      starredSet = new Set(flags.map((f) => f.msg_id));
    } catch {}

    const safeDec = (v) => {
      if (!v) return "";
      if (typeof decKey === "function") {
        try { return decKey(v); } catch { return ""; }
      }
      return String(v);
    };

    try {
      const hasTbl = q("SELECT 1 FROM sqlite_master WHERE type='table' AND name='dot_mail_messages'").get();
      if (hasTbl) {
        const rows = q(
          "SELECT id, from_enc, subject_enc, summary_enc, snippet_enc, body_enc, category, priority, unread, received_at FROM dot_mail_messages WHERE user_id=? AND archived=0 AND sent=0 ORDER BY received_at DESC LIMIT 30"
        ).all(userId);
        return rows.map((r) => formatGmailRow({
          id: r.id,
          from: safeDec(r.from_enc) || "Gelen Posta",
          subject: safeDec(r.subject_enc) || "Konu",
          summary: safeDec(r.summary_enc) || safeDec(r.snippet_enc),
          snippet: safeDec(r.snippet_enc),
          body: safeDec(r.body_enc),
          category: r.category,
          priority: r.priority,
          unread: !!r.unread,
          receivedAt: r.received_at,
        }, starredSet.has(r.id)));
      }
    } catch {}

    if (typeof getMailSnapshot === "function") {
      try {
        const snap = await Promise.resolve(getMailSnapshot(userId));
        if (Array.isArray(snap?.messages)) {
          return snap.messages.map((m) => formatGmailRow(m, starredSet.has(m.id)));
        }
      } catch {}
    }
    return [];
  }

  function loadAgentModules(agentId) {
    if (!hasTableName("dot_modules")) return [];
    ensureModuleColumns();
    let mods = [];
    try {
      mods = q("SELECT * FROM dot_modules WHERE agent_id=? AND COALESCE(archived,0)=0 ORDER BY created ASC").all(agentId);
    } catch {
      return [];
    }
    const hasRecs = hasTableName("dot_records");
    return mods.map((m) => {
      let recs = [];
      if (hasRecs) {
        try {
          recs = q("SELECT * FROM dot_records WHERE module_id=? AND COALESCE(archived,0)=0 ORDER BY updated DESC LIMIT 40").all(m.id);
        } catch {}
      }
      const fields = jparse(m.schema_json, []);
      const kpisDef = jparse(m.kpis_json, []);
      const rules = normalizeModuleRules(jparse(m.rules_json, []));
      const formattedRecords = recs.map((r) => ({
        id: r.id,
        moduleId: r.module_id,
        title: r.title,
        status: r.status,
        amountKurus: Number(r.amount_kurus) || 0,
        data: jparse(r.data_json, {}),
        source: r.source || "text",
        created: r.created,
        updated: r.updated,
      }));
      const ruleEval = evaluateModuleRules(rules, formattedRecords);
      const openCount = recs.filter((r) => !["tamamlandi", "kapali", "kazanildi"].includes(r.status)).length;
      const sumKurus = recs.reduce((s, r) => s + (Number(r.amount_kurus) || 0), 0);
      const computedKpis = (kpisDef.length ? kpisDef : [{ label: "Kayıt", op: "count" }, { label: "Açık", op: "open" }]).map((k) => {
        if (k.op === "sum") return { label: k.label, value: tl(sumKurus), raw: sumKurus };
        if (k.op === "open") return { label: k.label, value: String(openCount), raw: openCount };
        return { label: k.label, value: String(recs.length), raw: recs.length };
      });
      return {
        id: m.id,
        slug: m.slug,
        title: m.title,
        kind: m.kind || "custom",
        icon: m.icon || defaultModuleIcon(m.kind),
        color: m.color || defaultModuleColor(m.kind),
        viewMode: ["cards", "table", "board"].includes(m.view_mode) ? m.view_mode : "cards",
        rules,
        alerts: ruleEval.alerts,
        ruleBreachCount: ruleEval.breachCount,
        ruleHits: ruleEval.byRecordId,
        themeId: ASSISTANT_THEMES.some((t) => t.id === m.theme_id) ? m.theme_id : "aurora",
        motionPreset: APP_MOTION_PRESETS.some((p) => p.id === m.motion_preset) ? m.motion_preset : "calm",
        customStyle: jparse(m.custom_style_json, {}),
        releaseNotes: Array.isArray(jparse(m.release_notes_json, [])) ? jparse(m.release_notes_json, []) : [],
        testReport: jparse(m.test_report_json, null),
        publishedUrl: String(m.published_url || ""),
        publishedSlug: String(m.published_slug || ""),
        description: m.description || "",
        version: Number(m.version) || 1,
        fields: Array.isArray(fields) ? fields : [],
        kpis: computedKpis,
        kpiDefs: sanitizeModuleKpis(kpisDef),
        recordCount: recs.length,
        openCount,
        sumKurus,
        records: formattedRecords,
      };
    });
  }

  function loadAgentLinkedApps(agent) {
    if (!agent || !hasTableName("dot_agent_linked_apps") || !hasTableName("apps")) return [];
    try {
      const rows = q(`
        SELECT l.id, l.agent_id, l.app_id, l.label, l.icon, l.color, l.created,
               a.title AS app_title, a.slug, a.category, a.emoji, a.color AS app_color, a.status, a.description
        FROM dot_agent_linked_apps l
        JOIN apps a ON a.id = l.app_id
        WHERE l.agent_id = ? AND a.owner_id = ?
        ORDER BY l.created DESC
      `).all(agent.id, agent.owner_id);
      return rows.map((r) => ({
        id: r.id,
        key: "app:" + r.app_id,
        appId: r.app_id,
        title: r.label || r.app_title,
        appTitle: r.app_title,
        icon: r.icon || "grid",
        color: /^#[0-9a-f]{6}$/i.test(r.color || "") ? r.color : (/^#[0-9a-f]{6}$/i.test(r.app_color || "") ? r.app_color : "#2563eb"),
        category: r.category || "is",
        emoji: r.emoji || "✨",
        status: r.status || "draft",
        slug: r.slug || "",
        description: clipPlainText(r.description, 120),
      }));
    } catch {
      return [];
    }
  }

  function loadSpringboardLayout(agentId, modules = [], linkedApps = []) {
    const modKeys = modules.map((m) => "mod:" + m.id);
    const appKeys = linkedApps.map((x) => x.key);
    const valid = new Set([...SYSTEM_APP_KEYS, ...modKeys, ...appKeys]);
    let raw = {};
    try {
      const row = q("SELECT layout_json FROM dot_agent_springboard WHERE agent_id=?").get(agentId);
      raw = jparse(row?.layout_json, {});
    } catch {}
    const order = [];
    const seenOrder = new Set();
    for (const k of (Array.isArray(raw?.order) ? raw.order : [])) {
      if (typeof k === "string" && valid.has(k) && !seenOrder.has(k)) {
        seenOrder.add(k);
        order.push(k);
      }
    }
    for (const k of [...SYSTEM_APP_KEYS, ...modKeys, ...appKeys]) {
      if (!seenOrder.has(k)) {
        seenOrder.add(k);
        order.push(k);
      }
    }
    const dock = [];
    const seenDock = new Set();
    for (const k of (Array.isArray(raw?.dock) ? raw.dock : [])) {
      if (typeof k === "string" && valid.has(k) && !seenDock.has(k) && dock.length < 4) {
        seenDock.add(k);
        dock.push(k);
      }
    }
    if (!dock.length) {
      const defDock = modules.length ? ["asistan", "posta", "mod:" + modules[0].id, "akis"] : ["asistan", "posta", "notlar", "akis"];
      for (const k of defDock) {
        if (valid.has(k) && !seenDock.has(k) && dock.length < 4) {
          seenDock.add(k);
          dock.push(k);
        }
      }
    }
    const pinnedRaw = typeof raw?.widgets?.pinnedModuleId === "string" ? raw.widgets.pinnedModuleId : "";
    const pinnedModuleId = modules.some((m) => m.id === pinnedRaw) ? pinnedRaw : (modules[0]?.id || "");
    return {
      order,
      dock,
      widgets: {
        showPulse: raw?.widgets?.showPulse !== false,
        pinnedModuleId,
      },
    };
  }

  function mobileMediaUrl(agentId, assetId, tok) {
    return `/api/dot-factory/mobile/${encodeURIComponent(agentId)}/media/${encodeURIComponent(assetId)}?t=${encodeURIComponent(tok)}`;
  }

  function formatMobileCard(a2, a, tok, { id, fallbackTitle = "", fallbackSubtitle = "" } = {}) {
    if (!a2) {
      return {
        id: id || "live-" + Date.now().toString(36),
        badge: "Asistan",
        tone: "blue",
        title: clipPlainText(fallbackTitle || a.name, 42),
        subtitle: fallbackSubtitle || "",
      };
    }
    const rawAssetId = a2.meta?.assetId || (String(a2.visual?.url || "").match(/\/api\/media\/assets\/(img_[0-9a-f-]{36})/)?.[1] || "");
    const visual = rawAssetId
      ? { url: mobileMediaUrl(a.id, rawAssetId, tok), alt: a2.visual?.alt || a2.title, caption: a2.visual?.caption || "" }
      : (a2.visual || null);
    return {
      id: id || "live-" + Date.now().toString(36),
      type: a2.meta?.cardKind || a2.type || "briefing",
      badge: a2.badge || "Yanıt",
      tone: a2.requiresApproval ? "blue" : "green",
      title: a2.title || a.name,
      subtitle: a2.subtitle || fallbackSubtitle || "",
      kpis: a2.kpis || [],
      items: a2.items || [],
      ...(visual ? { visual } : {}),
      ...(Array.isArray(a2.meta?.tools) && a2.meta.tools.length ? { tools: a2.meta.tools } : {}),
      ...(Array.isArray(a2.meta?.ideas) && a2.meta.ideas.length ? { ideas: a2.meta.ideas } : {}),
      ...(Array.isArray(a2.actions) && a2.actions.length ? { actions: a2.actions } : {}),
    };
  }

  function loadAgentMedia(a, tok) {
    if (!hasTableName("dot_agent_media")) return [];
    try {
      return q("SELECT id, asset_id, kind, prompt, model, mime_type, source_url, created FROM dot_agent_media WHERE agent_id=? AND owner_id=? AND COALESCE(archived,0)=0 ORDER BY created DESC, rowid DESC LIMIT 30")
        .all(a.id, a.owner_id)
        .map((r) => ({
          id: r.id,
          assetId: r.asset_id,
          kind: r.kind || "image",
          prompt: r.prompt || "",
          model: r.model || "",
          mimeType: r.mime_type || "image/png",
          sourceUrl: r.source_url || "",
          url: r.asset_id ? mobileMediaUrl(a.id, r.asset_id, tok) : "",
          created: r.created || "",
        }));
    } catch {
      return [];
    }
  }

  async function buildHomePayload(a) {
    const mobileUi = normalizeMobileUi(jparse(a.mobile_ui_json, {}), { category: a.category, name: a.name, goal: a.persona });
    const mailItems = await loadUserMailRows(a.owner_id);
    const unreadCount = mailItems.filter((m) => m.unread).length;
    const modules = loadAgentModules(a.id);
    const linkedApps = loadAgentLinkedApps(a);
    const springboard = loadSpringboardLayout(a.id, modules, linkedApps);
    const urls = buildPackageUrls(a);
    const media = loadAgentMedia(a, urls.tok);

    let approvals = [];
    try {
      approvals = q("SELECT id, kind, summary, created FROM dot_factory_approvals WHERE agent_id=? AND owner_id=? AND status='pending' ORDER BY created DESC LIMIT 4")
        .all(a.id, a.owner_id);
    } catch {}

    let turns = [];
    try {
      turns = q("SELECT id, role, text, a2ui_json, created FROM dot_factory_turns WHERE agent_id=? AND owner_id=? ORDER BY id DESC LIMIT 30")
        .all(a.id, a.owner_id);
    } catch {}

    const cards = [];
    for (const t of turns) {
      if (t.role !== "dot") continue;
      const a2 = jparse(t.a2ui_json, null);
      if (a2 && a2.title) {
        cards.push(formatMobileCard(a2, a, urls.tok, { id: "t-" + t.id, fallbackSubtitle: t.text }));
      } else if (t.text) {
        cards.push({
          id: "t-" + t.id,
          badge: "Yanıt",
          tone: "blue",
          title: clipPlainText(a.name, 42),
          subtitle: t.text,
        });
      }
      if (cards.length >= 6) break;
    }

    if (!cards.length) {
      cards.push({
        id: "welcome-" + a.id,
        badge: "Asistan",
        tone: "blue",
        title: `${clipPlainText(a.name, 40)} Konuşmaya Hazır`,
        subtitle: mobileUi.greeting || "Aşağıdaki ses düğmesine basıp konuşabilir veya sağa kaydırıp maillerini Gmail düzeninde yönetebilirsin.",
        kpis: [
          { label: "Okunmamış", value: String(unreadCount) },
          { label: "Bekleyen Onay", value: String(approvals.length) },
          { label: "Bulut 7/24", value: a.cloud_active ? "Aktif" : "Pasif" },
        ],
      });
    }

    let feed = [];
    try {
      const audits = q("SELECT id, kind, summary, created FROM dot_factory_audit WHERE agent_id=? AND owner_id=? ORDER BY id DESC LIMIT 8")
        .all(a.id, a.owner_id);
      feed = audits.map((ev) => ({
        title: clipPlainText(ev.summary, 90),
        subtitle: ev.created,
        badge: ev.kind === "self_evolve" ? "Gelişti" : "İşlem",
      }));
    } catch {}

    return {
      agent: {
        id: a.id,
        name: a.name,
        roleTitle: a.role_title,
        scope: a.scope || "hibrit",
        cloudActive: !!a.cloud_active,
        phoneTheme: mobileUi.phoneTheme || 0,
        surfaceTheme: mobileUi.surfaceTheme,
        assistantTheme: ASSISTANT_THEMES.some((t) => t.id === a.assistant_theme) ? a.assistant_theme : "aurora",
        wallpaper: mobileUi.wallpaper,
        platformStyle: mobileUi.platformStyle,
      },
      turns: turns.slice().reverse().filter(t => t.role === "user" || t.role === "dot")
        .map(({ id, role, text }) => ({ id, role, text })),
      mail: { unreadCount, items: mailItems },
      approvals,
      cards,
      capabilities: (jparse(a.permissions_json, {}) && Object.entries(jparse(a.permissions_json, {})).filter(([, v]) => !!v).map(([k]) => k)) || [],
      feed,
      modules,
      linkedApps,
      media,
      springboard,
      learning: getAgentLearning(db, a.id, a.owner_id),
      milestonesCatalog: JOURNEY_MILESTONES,
      iosShortcutBase: urls.packages.ios.downloadUrl,
    };
  }

  function buildPackageUrls(a) {
    const cleanApi = String(apiBase || siteUrl || "https://gitmapp.com").replace(/\/$/, "");
    const tok = signAppToken(a);
    const encId = encodeURIComponent(a.id);
    const encTok = encodeURIComponent(tok);
    const slug = agentSlug(a.name);
    const standaloneAppUrl = `${cleanApi}/api/dot-factory/agents/${encId}/app?t=${encTok}`;
    const manifestUrl = `${cleanApi}/api/dot-factory/agents/${encId}/pwa-manifest?t=${encTok}`;
    const swUrl = `${cleanApi}/api/dot-factory/agents/${encId}/sw.js?t=${encTok}`;
    return {
      slug,
      tok,
      standaloneAppUrl,
      manifestUrl,
      swUrl,
      iconUrls: {
        i180: `${cleanApi}/api/dot-factory/agents/${encId}/icon-180.png?t=${encTok}`,
        i192: `${cleanApi}/api/dot-factory/agents/${encId}/icon-192.png?t=${encTok}`,
        i512: `${cleanApi}/api/dot-factory/agents/${encId}/icon-512.png?t=${encTok}`,
      },
      packages: {
        android: {
          format: "apk",
          label: "Android Uygulaması (.apk)",
          filename: `${slug}.apk`,
          packageId: agentAndroidPackageId(a.id),
          downloadUrl: `${cleanApi}/api/dot-factory/agents/${encId}/download/android.apk?t=${encTok}`,
          minSdk: 24,
          signed: "APK v2",
        },
        ios: {
          format: "mobileconfig",
          label: "iPhone / iPad Uygulama Profili (.mobileconfig)",
          filename: `${slug}-ios.mobileconfig`,
          downloadUrl: `${cleanApi}/api/dot-factory/agents/${encId}/download/ios.mobileconfig?t=${encTok}`,
          fullScreen: true,
        },
        store: {
          format: "zip",
          label: "Mağaza Projesi · Capacitor (.zip)",
          filename: `${slug}-capacitor.zip`,
          downloadUrl: `${cleanApi}/api/dot-factory/agents/${encId}/download/capacitor.zip?t=${encTok}`,
        },
      },
    };
  }

  // ==================== Standalone Mobile App, Icons, SW & Packages ====================

  route("GET", "/api/dot-factory/agents/:id/app", async ({ req, res, user, params, url, cors }) => {
    const a = q("SELECT * FROM dot_agents WHERE id=?").get(String(params.id || ""));
    need(a, 404, "Kişisel ajan bulunamadı.");
    if (user && user.id !== a.owner_id) {
      need(false, 403, "Bu kişisel ajana erişim yetkiniz yok veya cihaz oturumu iptal edilmiş.");
    }
    let resolved = null;
    try {
      resolved = resolveAuthorizedAgent(params.id, { req, user, url });
    } catch (err) {
      const { bearer, devHdr, qTok } = extractReqToken(req, url, a.id);
      if (!res || bearer || devHdr) throw err;
      const errCode = String(url?.searchParams?.get("err") || "");
      const loggedOut = url?.searchParams?.get("cikis") === "1";
      const errorMsg = errCode === "yetkisiz"
        ? "Bu Google hesabı bu asistanın sahibi değil. Asistanı oluşturduğun Gitmapp hesabıyla giriş yap."
        : errCode === "google_kapali"
          ? "Google girişi bu sunucuda henüz yapılandırılmadı. Gitmapp e-postan/kullanıcı kimliğin ve şifrenle giriş yapabilirsin."
          : errCode === "auth_hata"
            ? "Google girişi tamamlanamadı, lütfen tekrar dene."
            : qTok
              ? "Oturumun sona erdi veya bağlantı geçersiz. Tekrar giriş yap."
              : "";
      const statusMsg = loggedOut ? "Çıkış yapıldı. Devam etmek için tekrar giriş yap." : "";
      const loginHtml = renderPersonalAgentLoginHtml({
        agentId: a.id,
        apiBase: String(apiBase || siteUrl || "").replace(/\/$/, ""),
        siteUrl,
        googleEnabled: Boolean(googleOAuthConfigured?.()),
        statusMsg,
        errorMsg,
      });
      res.writeHead(qTok ? 401 : 200, {
        ...(cors || {}),
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(loginHtml);
      return null;
    }

    const { agent: authorizedAgent, ownerUser, scopedToken, authMethod } = resolved;
    const urls = buildPackageUrls(authorizedAgent);
    const mobileUi = normalizeMobileUi(jparse(authorizedAgent.mobile_ui_json, {}), {
      category: authorizedAgent.category,
      name: authorizedAgent.name,
      goal: authorizedAgent.persona,
    });
    const initialData = await buildHomePayload(authorizedAgent);
    const initialApp = clip(url?.searchParams?.get("app") || "", 64);
    const headers = {
      ...(cors || {}),
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
    };
    if (res && authMethod !== "cookie") {
      const { cookieHeader } = issueSessionCookieForAgent(authorizedAgent, {
        req,
        label: authMethod === "app_token" ? "QR / Web Oturumu" : "Gitmapp Web",
      });
      headers["Set-Cookie"] = cookieHeader;
    }
    const html = renderPersonalAgentMobileAppHtml({
      agent: authorizedAgent,
      apiBase: String(apiBase || siteUrl || "").replace(/\/$/, ""),
      appUrl: urls.standaloneAppUrl,
      manifestUrl: urls.manifestUrl,
      swUrl: urls.swUrl,
      icon180Url: urls.iconUrls.i180,
      icon192Url: urls.iconUrls.i192,
      scopedToken,
      mobileUi,
      initialData,
      initialApp,
      ownerInfo: {
        id: ownerUser?.id || authorizedAgent.owner_id,
        email: ownerUser?.email || "",
        name: ownerUser?.name || "",
      },
      siteUrl,
      googleEnabled: Boolean(googleOAuthConfigured?.()),
    });
    res.writeHead(200, headers);
    res.end(html);
    return null;
  });

  function iconSpecFor(a, size = 192) {
    const mobileUi = normalizeMobileUi(jparse(a.mobile_ui_json, {}), {
      category: a.category,
      atmosphere: a.atmosphere,
      name: a.name,
      goal: a.persona,
    });
    const isLight = mobileUi.surfaceTheme === "light";
    const pal = resolveMobileColorPalette({
      colorPalette: mobileUi.colorPalette,
      templateId: mobileUi.templateId,
      atmosphere: a.atmosphere,
      category: a.category,
    });
    return {
      mobileUi,
      isLight,
      pal,
      iconOpts: {
        size,
        bgHex: isLight ? pal.lightBg : pal.darkBg,
        accentHex: pal.accent,
        accent2Hex: pal.accent2,
        accent3Hex: pal.accent3,
        light: isLight,
      },
    };
  }

  route("GET", "/api/dot-factory/agents/:id/icon-:size.png", ({ req, res, user, params, url, cors }) => {
    const { agent: a } = resolveAuthorizedAgent(params.id, { req, user, url });
    const requested = Number(params.size);
    need([180, 192, 512].includes(requested), 400, "Geçersiz simge boyutu");
    const { iconOpts } = iconSpecFor(a, requested);
    const png = generateAgentIconPng(iconOpts);
    res.writeHead(200, {
      ...(cors || {}),
      "Content-Type": "image/png",
      "Content-Length": png.length,
      "Cache-Control": "public, max-age=3600",
    });
    res.end(png);
    return null;
  });

  route("GET", "/api/dot-factory/agents/:id/sw.js", ({ req, res, user, params, url, cors }) => {
    const { agent: a } = resolveAuthorizedAgent(params.id, { req, user, url });
    const sw = renderPersonalAgentSwJs(a.id);
    res.writeHead(200, {
      ...(cors || {}),
      "Content-Type": "application/javascript; charset=utf-8",
      "Service-Worker-Allowed": `/api/dot-factory/agents/${encodeURIComponent(a.id)}/`,
      "Cache-Control": "no-store",
    });
    res.end(sw);
    return null;
  });

  route("GET", "/api/dot-factory/agents/:id/download/android.apk", ({ req, res, user, params, url, cors }) => {
    const { agent: a } = resolveAuthorizedAgent(params.id, { req, user, url });
    const urls = buildPackageUrls(a);
    const { isLight, pal, iconOpts } = iconSpecFor(a, 192);
    const icon192 = generateAgentIconPng(iconOpts);
    const deviceToken = issueDeviceToken(a, "Android APK");
    const signingMaterial = ensureApkSigningMaterial(db, encKey, decKey);
    const apkBuf = buildSignedAndroidApk({
      agent: a,
      appUrl: urls.standaloneAppUrl,
      deviceToken,
      surfaceTheme: isLight ? "light" : "dark",
      themeColor: pal.accent,
      bgColor: isLight ? pal.lightBg : pal.darkBg,
      iconPng192: icon192,
      signingMaterial,
    });
    res.writeHead(200, {
      ...(cors || {}),
      "Content-Type": "application/vnd.android.package-archive",
      "Content-Length": apkBuf.length,
      "Content-Disposition": `attachment; filename="${urls.slug}.apk"`,
      "Cache-Control": "no-store",
    });
    res.end(apkBuf);
    return null;
  });

  route("GET", "/api/dot-factory/agents/:id/download/ios.mobileconfig", ({ req, res, user, params, url, cors }) => {
    const { agent: a } = resolveAuthorizedAgent(params.id, { req, user, url });
    const urls = buildPackageUrls(a);
    const { iconOpts } = iconSpecFor(a, 180);
    const appParam = clip(url?.searchParams?.get("app") || "", 64);
    let targetUrl = urls.standaloneAppUrl;
    let targetAgent = a;
    let targetFilename = `${urls.slug}-ios.mobileconfig`;
    let customIconOpts = iconOpts;

    if (appParam) {
      const sysMeta = {
        asistan: { title: "Asistan", slug: "asistan" },
        posta: { title: "Posta", slug: "posta" },
        akis: { title: "Akış", slug: "akis" },
        notlar: { title: "Notlar", slug: "notlar" },
      }[appParam.toLowerCase()];
      const mods = loadAgentModules(a.id);
      const matchedMod = mods.find((m) => m.id === appParam || m.slug === appParam);
      if (matchedMod || sysMeta) {
        const label = matchedMod ? matchedMod.title : sysMeta.title;
        const appSlug = matchedMod ? (matchedMod.slug || matchedMod.id) : sysMeta.slug;
        const sep = targetUrl.includes("?") ? "&" : "?";
        targetUrl = `${targetUrl}${sep}app=${encodeURIComponent(appSlug)}`;
        targetAgent = {
          ...a,
          id: `${a.id}-${appSlug}`,
          name: clipPlainText(label, 42) || a.name,
        };
        targetFilename = `${urls.slug}-${slugifyMod(appSlug)}-ios.mobileconfig`;
        if (matchedMod?.color && /^#[0-9a-f]{3,6}$/i.test(matchedMod.color)) {
          customIconOpts = { ...iconOpts, accentHex: matchedMod.color };
        }
      }
    }

    const icon180 = generateAgentIconPng(customIconOpts);
    const plist = buildIosMobileConfig({
      agent: targetAgent,
      appUrl: targetUrl,
      iconPng: icon180,
      organization: "Gitmapp",
    });
    const buf = Buffer.from(plist, "utf8");
    res.writeHead(200, {
      ...(cors || {}),
      "Content-Type": "application/x-apple-aspen-config; charset=utf-8",
      "Content-Length": buf.length,
      "Content-Disposition": `attachment; filename="${targetFilename}"`,
      "Cache-Control": "no-store",
    });
    res.end(buf);
    return null;
  });

  route("GET", "/api/dot-factory/agents/:id/download/capacitor.zip", ({ req, res, user, params, url, cors }) => {
    const { agent: a, scopedToken } = resolveAuthorizedAgent(params.id, { req, user, url });
    const urls = buildPackageUrls(a);
    const { mobileUi, iconOpts } = iconSpecFor(a, 192);
    const icon192 = generateAgentIconPng(iconOpts);
    const icon512 = generateAgentIconPng({ ...iconOpts, size: 512 });
    const html = renderPersonalAgentMobileAppHtml({
      agent: a,
      apiBase: String(apiBase || siteUrl || "").replace(/\/$/, ""),
      appUrl: urls.standaloneAppUrl,
      manifestUrl: urls.manifestUrl,
      swUrl: urls.swUrl,
      icon180Url: urls.iconUrls.i180,
      icon192Url: urls.iconUrls.i192,
      scopedToken,
      mobileUi,
    });
    const zipBuf = buildCapacitorMobileZip({
      agent: a,
      appUrl: urls.standaloneAppUrl,
      manifestUrl: urls.manifestUrl,
      iconPng192: icon192,
      iconPng512: icon512,
      standaloneAppHtml: html,
    });
    res.writeHead(200, {
      ...(cors || {}),
      "Content-Type": "application/zip",
      "Content-Length": zipBuf.length,
      "Content-Disposition": `attachment; filename="${urls.slug}-capacitor.zip"`,
      "Cache-Control": "no-store",
    });
    res.end(zipBuf);
    return null;
  });

  route("POST", "/api/dot-factory/agents/:id/device-tokens/revoke", ({ user, params }) => {
    const a = ownAgent(user, params.id);
    q("UPDATE dot_agent_device_tokens SET revoked=1 WHERE agent_id=? AND owner_id=?").run(a.id, user.id);
    q("UPDATE dot_agents SET mobile_token_ver=COALESCE(mobile_token_ver,1)+1 WHERE id=?").run(a.id);
    const refreshed = q("SELECT * FROM dot_agents WHERE id=?").get(a.id);
    return {
      ok: true,
      tokenVersion: refreshed.mobile_token_ver,
      ...buildPackageUrls(refreshed),
    };
  });

  // ==================== Scoped Mobile Runtime API ====================

  route("POST", "/api/dot-factory/mobile/:id/login", ({ req, res, params, body, cors }) => {
    const a = q("SELECT * FROM dot_agents WHERE id=?").get(String(params.id || ""));
    need(a, 404, "Kişisel ajan bulunamadı.");
    const limiter = checkLoginRateLimit(a.id, req);
    const ident = String(body?.identifier || body?.email || "").trim();
    const pw = String(body?.password || "");
    need(ident && pw, 400, "E-posta/kullanıcı kimliği ve şifre gerekli.");

    const owner = loadOwnerRow(a.owner_id);
    const idOk = Boolean(
      owner &&
      ((owner.email && owner.email.toLowerCase() === ident.toLowerCase()) || (owner.id && owner.id === ident))
    );
    const pwOk = Boolean(idOk && owner.pass && verifyPassword(pw, owner.pass));
    if (!pwOk) {
      limiter.fail();
      need(false, 401, "E-posta/kullanıcı kimliği veya şifre hatalı. Google ile kayıt olduysan aşağıdaki Google girişini kullanabilirsin.");
    }
    limiter.clear();

    const { cookieHeader } = issueSessionCookieForAgent(a, { req, label: "Şifre ile Web Girişi" });
    const cleanApi = String(apiBase || siteUrl || "").replace(/\/$/, "");
    const cleanAppUrl = `${cleanApi}/api/dot-factory/agents/${encodeURIComponent(a.id)}/app`;
    const payload = { ok: true, agentId: a.id, appUrl: cleanAppUrl };
    if (res) {
      res.writeHead(200, {
        ...(cors || {}),
        "Content-Type": "application/json; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
        "Set-Cookie": cookieHeader,
      });
      res.end(JSON.stringify(payload));
      return null;
    }
    return { ...payload, setCookie: cookieHeader };
  });

  route("POST", "/api/dot-factory/mobile/:id/logout", ({ req, res, user, params, url, body, cors }) => {
    const a = q("SELECT * FROM dot_agents WHERE id=?").get(String(params.id || ""));
    need(a, 404, "Kişisel ajan bulunamadı.");
    const clearCookie = buildAgentCookieHeader(a.id, "", { req, clear: true });
    const { bearer, devHdr, cookieTok } = extractReqToken(req, url, a.id);

    for (const tok of [cookieTok, devHdr, bearer].filter((x) => x && x.startsWith("gma_"))) {
      try {
        q("UPDATE dot_agent_device_tokens SET revoked=1 WHERE agent_id=? AND token_hash=?").run(a.id, hashToken(tok));
      } catch {}
    }

    if (body?.all === true) {
      resolveAuthorizedAgent(a.id, { req, user, url });
      q("UPDATE dot_agent_device_tokens SET revoked=1 WHERE agent_id=?").run(a.id);
      q("UPDATE dot_agents SET mobile_token_ver=COALESCE(mobile_token_ver,1)+1 WHERE id=?").run(a.id);
    }

    const cleanApi = String(apiBase || siteUrl || "").replace(/\/$/, "");
    const loginUrl = `${cleanApi}/api/dot-factory/agents/${encodeURIComponent(a.id)}/app?cikis=1`;
    const payload = { ok: true, loginUrl };
    if (res) {
      res.writeHead(200, {
        ...(cors || {}),
        "Content-Type": "application/json; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
        "Set-Cookie": clearCookie,
      });
      res.end(JSON.stringify(payload));
      return null;
    }
    return { ...payload, setCookie: clearCookie };
  });

  route("GET", "/api/dot-factory/mobile/:id/home", async ({ req, user, params, url }) => {
    const { agent: a } = resolveAuthorizedAgent(params.id, { req, user, url });
    return await buildHomePayload(a);
  });

  // Canlı ses talimatı ve aracı: birincil Gemini 4 Live ve OpenAI yedeği aynı kimlik ve kuralları kullanır.
  const agentVoiceSession = (a, ownerUser) => {
    const learned = getAgentLearning(db, a.id, ownerUser.id);
    const learnedBits = [
      learned?.lastDomainLabel ? `Odak alanı: ${learned.lastDomainLabel}` : "",
      learned?.roleSummary ? `Kullanıcı anlatımı: ${learned.roleSummary}` : "",
      Array.isArray(learned?.interests) && learned.interests.length ? `İlgi/modüller: ${learned.interests.join(", ")}` : "",
      learned?.builtCount ? `Şimdiye kadar kurulan modül: ${learned.builtCount}` : "",
    ].filter(Boolean);
    const instructions = [
      `Sen ${a.name}, ${a.role_title || "kişisel çalışma asistanısın"}. ${String(a.persona || "").slice(0, 2000)}`,
      `Kimliğin: Adın ${a.name}; Gitmapp üzerinde çalışan kişisel bir asistansın. Kendini asla ChatGPT, OpenAI, GPT veya başka bir asistan olarak tanıtma.`,
      learnedBits.length ? `Kullanıcı hakkında öğrendiklerin -> ${learnedBits.join(" · ")}.` : "",
      "Kısa, sade ve teknik jargondan arındırılmış Türkçe konuş. Kullanıcının her yeni isteğini, özgün anlamını ve bağlamını koruyarak agent_command aracına bir kez ilet; selamlaşma dışında yanıt vermeden önce aracı çağır.",
      "Kullanıcı ne kuracağını bilmediğini söylerse veya yaptığı işi tek cümleyle anlatırsa Fikir Fabrikası’ndan ona uygun 2-3 çalışan modül fikri öner ve birini seçtiğinde agent_command ile hemen kur.",
      "Yeni uygulama istendiğinde önce başladığını açıkça söyle, kısa numaralı planı özetle ve onay iste; 'Onayla, başla' denince sessizce kur, kendi testinden geçir ve tarihli Gitmapp Sürüm Notu paylaş.",
      "Araç çalışmadan görev yaptığını veya değişiklik tamamladığını söyleme. Onay gereken işlemler için mevcut onay kartını göster; yayın, ödeme veya ileti gönderimini sesli onay varsayarak asla yürütme."
    ].filter(Boolean).join("\n");
    const tools = [{ type: "function", name: "agent_command", description: "Kullanıcının isteğini aynı kişisel asistan sohbetinde mevcut izin ve onay kontrolleriyle yürütür.",
      parameters: { type: "object", properties: { message: { type: "string", description: "Kullanıcının isteği ve gerekli sohbet bağlamı." } }, required: ["message"] } }];
    return { instructions, tools };
  };
  route("POST", "/api/dot-factory/mobile/:id/live-token", async ({ req, user, params, url, body, res }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    need(a.active, 409, "Bu asistan şu an pasif durumda.");
    const provider = liveProvider(body?.provider);
    const { instructions, tools } = agentVoiceSession(a, ownerUser);
    let result;
    try {
      result = await voiceQuota.run({ userId: ownerUser.id, body, provider: "gemini-live", route: "/api/dot-factory/mobile/" + a.id + "/live-token", res }, signal =>
        createGeminiLiveToken({ apiKeys: geminiKeys(ownerUser, provider), model: geminiLiveModel(liveModel()), instructions, tools, voice: body?.voice, userId: ownerUser.id,
          resumptionHandle: typeof body?.resumptionHandle === "string" ? body.resumptionHandle : "", fetchImpl, signal }));
    } catch (error) {
      if (error?.scope === "provider" && Number.isInteger(error.status)) throw voiceQuota.makeError(error.status, error.message, { userId: ownerUser.id, res, code: error.code, scope: "provider", retryable: error.retryable, retryAfter: error.retryAfter });
      throw error;
    }
    res?.setHeader?.("Cache-Control", "no-store");
    return { ...result, voiceAccount: provider };
  });
  // OpenAI Realtime yalnız yedek: Gemini 4 Live bağlanamadığında istemci otomatik buraya geçer.
  route("POST", "/api/dot-factory/mobile/:id/voice", async ({ req, user, params, url, body, res }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    need(a.active, 409, "Bu asistan şu an pasif durumda.");
    const provider = body?.provider ?? "gitmapp";
    need(["gitmapp", "openai"].includes(provider), 400, "Yedek sesli görüşme yalnız OpenAI hesabıyla açılır.");
    const { instructions, tools } = agentVoiceSession(a, ownerUser);
    const session = openAIRealtimeSession({ voice: "marin", instructions, tools: tools.map(tool => ({ ...tool, parameters: { ...tool.parameters, additionalProperties: false } })) });
    session.tool_choice = "required";
    let result;
    try {
      result = await voiceQuota.run({ userId: ownerUser.id, body, provider: "openai-realtime", route: "/api/dot-factory/mobile/" + a.id + "/voice", res }, signal =>
        createOpenAIRealtimeCall({ apiKeys: openaiKeys(ownerUser, provider), sdp: body?.sdp, model: realtimeModel(), session, userId: ownerUser.id, fetchImpl, signal }));
    } catch (error) {
      if (error?.scope === "provider" && Number.isInteger(error.status)) throw voiceQuota.makeError(error.status, error.message, { userId: ownerUser.id, res, code: error.code, scope: "provider", retryable: error.retryable, retryAfter: error.retryAfter });
      throw error;
    }
    res?.setHeader?.("Cache-Control", "no-store");
    return { ...result, voiceAccount: provider };
  });
  route("POST", "/api/dot-factory/mobile/:id/audio", async ({ req, user, params, url, body, res }) => {
    const { agent, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    need(agent.active, 409, "Bu asistan şu an pasif durumda.");
    const wav = body?.acceptWav === true && !mp3Ready();
    const audio = await audioForOwner(ownerUser, body?.text, voiceProvider(body?.provider), body?.voice, res, wav);
    res?.setHeader?.("Cache-Control", "no-store");
    return { audio: audio.toString("base64"), mimeType: wav ? "audio/wav" : "audio/mpeg", provider: "gemini" };
  });

  route("POST", "/api/dot-factory/mobile/:id/speak", async ({ req, user, params, url, body, res: response }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    need(typeof speakForAgent === "function", 503, "Konuşma servisi şu an hazır değil.");
    const reqBody = {
      ...(body || {}),
      ...(body?.moduleId ? { moduleId: clip(body.moduleId, 64) } : {}),
    };
    const res = await speakForAgent({ user: ownerUser, agentId: a.id, body: reqBody });
    const freshAgent = q("SELECT * FROM dot_agents WHERE id=?").get(a.id) || a;
    const tok = signAppToken(freshAgent);
    const home = await buildHomePayload(freshAgent);
    const card = formatMobileCard(res?.a2ui, freshAgent, tok, { fallbackSubtitle: res?.reply || "" });
    const createdModuleId = res?.createdModuleId || (res?.intent === "create_module" ? (res?.surface?.moduleId || "") : "");
    const touchedModuleId = res?.touchedModuleId || createdModuleId || "";
    const mediaItem = res?.mediaItem?.assetId
      ? { ...res.mediaItem, url: mobileMediaUrl(a.id, res.mediaItem.assetId, tok) }
      : (res?.mediaItem || null);
    const result = {
      ok: true,
      reply: res?.reply || "",
      intent: res?.intent || "",
      ...(createdModuleId ? { createdModuleId } : {}),
      ...(touchedModuleId ? { touchedModuleId } : {}),
      ...(res?.plan ? { plan: res.plan } : {}),
      ...(res?.testReport ? { testReport: res.testReport } : {}),
      ...(res?.releaseNote ? { releaseNote: res.releaseNote } : {}),
      ...(res?.celebration ? { celebration: res.celebration } : {}),
      ...(Array.isArray(res?.ideas) ? { ideas: res.ideas } : {}),
      ...(res?.ideaFactory ? { ideaFactory: res.ideaFactory } : {}),
      ...(res?.learning ? { learning: res.learning } : {}),
      ...(res?.surface?.themeId ? { themeId: res.surface.themeId } : {}),
      ...(Array.isArray(res?.sources) && res.sources.length ? { sources: res.sources } : {}),
      ...(mediaItem ? { mediaItem } : {}),
      ...(Array.isArray(res?.toolTrace) && res.toolTrace.length ? { toolTrace: res.toolTrace } : {}),
      card,
      home,
    };
    if (body?.channel === "voice" && body.audio === true && result.reply && replyAudio) {
      // Text must remain usable even when speech is unavailable or rate-limited.
      try {
        response?.setHeader?.("Cache-Control", "no-store");
        const wav = body.acceptWav === true && !mp3Ready();
        const audio = await audioForOwner(ownerUser, result.reply, voiceProvider(body.provider), body.voice, response, wav);
        if (audio?.length) { result.audio = audio.toString("base64"); result.mimeType = wav ? "audio/wav" : "audio/mpeg"; }
      } catch { /* Never leak provider details to a linked device. */ }
    }
    return result;
  });

  route("POST", "/api/dot-factory/mobile/:id/ideas", async ({ req, user, params, url, body }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    const sentence = clipPlainText(body?.sentence ?? body?.text ?? "", 400);
    const mood = clipPlainText(body?.mood || "", 24);
    const existingTitles = hasTableName("dot_modules")
      ? q("SELECT title FROM dot_modules WHERE agent_id=? AND COALESCE(archived,0)=0").all(a.id).map((m) => m.title)
      : [];
    const learningProfile = getAgentLearning(db, a.id, ownerUser.id);
    const gen = generateIdeasFromSentence({ sentence, mood, existingTitles, learningProfile });
    const upd = updateAgentLearning(db, a.id, ownerUser.id, {
      ...gen.learningSuggestion,
      addIdeas: 1,
      unlockMilestones: sentence.length >= 4 ? ["first_idea", "assistant_learned"] : ["first_idea"],
    });
    const home = await buildHomePayload(a);
    return {
      ...gen,
      learning: upd.learning,
      newlyUnlocked: upd.newlyUnlocked,
      home,
    };
  });

  route("POST", "/api/dot-factory/mobile/:id/deliver", async ({ req, user, params, url, body }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    const perms = jparse(a.permissions_json, {});
    need(perms.create_modules !== false, 403, "Bu asistan için yeni uygulama kurma yetkisi kapalı.");
    ensureModuleTables();
    ensureModuleColumns();
    const nowSqlFn = () => new Date().toISOString().replace("T", " ").slice(0, 19);
    const sentence = clipPlainText(body?.sentence ?? body?.text ?? "", 400);
    const isSuite = body?.suite === true || (Array.isArray(body?.ideas) && body.ideas.length > 1);
    let delivered;
    if (isSuite) {
      delivered = deliverIdeaSuite({
        db,
        rid,
        nowSql: nowSqlFn,
        ownerId: ownerUser.id,
        agentId: a.id,
        ideas: body.ideas,
        sentence,
        createModuleInternal,
        moduleView,
        audit,
        runSelfTest: runAssistantAppSelfTest,
        buildReleaseNote: buildGitmappReleaseNote,
        seedRecords: body?.seedRecords !== false,
      });
    } else {
      let targetIdea = (body?.idea && typeof body.idea === "object" && body.idea.title)
        ? body.idea
        : (Array.isArray(body?.ideas) && body.ideas[0]?.title ? body.ideas[0] : null);
      if (!targetIdea) {
        const gen = generateIdeasFromSentence({
          sentence: sentence || "Günlük İş Takibi",
          mood: clipPlainText(body?.mood || "", 24),
        });
        targetIdea = gen.ideas[0];
      }
      delivered = deliverIdeaModule({
        db,
        rid,
        nowSql: nowSqlFn,
        ownerId: ownerUser.id,
        agentId: a.id,
        idea: targetIdea,
        sentence,
        createModuleInternal,
        moduleView,
        audit,
        runSelfTest: runAssistantAppSelfTest,
        buildReleaseNote: buildGitmappReleaseNote,
        seedRecords: body?.seedRecords !== false,
      });
    }
    const freshAgent = q("SELECT * FROM dot_agents WHERE id=?").get(a.id) || a;
    const home = await buildHomePayload(freshAgent);
    return {
      ok: true,
      ...delivered,
      home,
    };
  });

  route("DELETE", "/api/dot-factory/mobile/:id/learning", async ({ req, user, params, url }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    const learning = resetAgentLearning(db, a.id, ownerUser.id);
    const home = await buildHomePayload(a);
    return { ok: true, learning, home };
  });

  route("POST", "/api/dot-factory/mobile/:id/mail/:msgId/action", async ({ req, user, params, url, body }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    const msgId = String(params.msgId || "").trim();
    const act = String(body?.action || "").toLowerCase();
    need(["archive", "read", "unread", "star", "summarize", "draft_reply"].includes(act), 400, "Geçersiz e-posta işlemi.");

    const mailRows = await loadUserMailRows(a.owner_id);
    const target = mailRows.find((m) => m.id === msgId);
    need(target, 404, "E-posta bulunamadı.");

    let hasTable = false;
    try { hasTable = !!q("SELECT 1 FROM sqlite_master WHERE type='table' AND name='dot_mail_messages'").get(); } catch {}

    if (act === "archive" && hasTable) {
      q("UPDATE dot_mail_messages SET archived=1, unread=0 WHERE id=? AND user_id=?").run(msgId, ownerUser.id);
    } else if (act === "read" && hasTable) {
      q("UPDATE dot_mail_messages SET unread=0 WHERE id=? AND user_id=?").run(msgId, ownerUser.id);
    } else if (act === "unread" && hasTable) {
      q("UPDATE dot_mail_messages SET unread=1 WHERE id=? AND user_id=?").run(msgId, ownerUser.id);
    } else if (act === "star") {
      const ex = q("SELECT starred FROM dot_agent_mail_flags WHERE user_id=? AND msg_id=?").get(ownerUser.id, msgId);
      const next = ex?.starred ? 0 : 1;
      q("INSERT INTO dot_agent_mail_flags(user_id, msg_id, starred) VALUES(?,?,?) ON CONFLICT(user_id,msg_id) DO UPDATE SET starred=excluded.starred")
        .run(ownerUser.id, msgId, next);
    }

    let reply = "";
    let card = null;
    if (act === "summarize") {
      reply = `${target.fromDisplay}: “${target.subject}” — ${target.summary || target.snippet || "İçerik özeti hazır."}`;
      card = {
        id: "mail-sum-" + msgId,
        badge: "E-Posta Özeti",
        tone: "blue",
        title: target.subject,
        subtitle: reply,
      };
    } else if (act === "draft_reply") {
      reply = `Merhaba ${target.fromDisplay}, "${target.subject}" konulu mesajını inceledim; uygun zamanda net dönüş yapacağım.`;
      card = {
        id: "mail-draft-" + msgId,
        badge: "Yanıt Taslağı",
        tone: "green",
        title: `Yanıt: ${target.subject}`,
        subtitle: reply,
      };
    }

    const home = await buildHomePayload(a);
    return { ok: true, action: act, ...(reply ? { reply } : {}), ...(card ? { card } : {}), home };
  });

  route("POST", "/api/dot-factory/mobile/:id/approvals/:aid/decide", async ({ req, user, params, url, body }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    need(typeof decideApprovalForAgent === "function", 503, "Onay servisi hazır değil.");
    const res = await decideApprovalForAgent({ user: ownerUser, approvalId: params.aid, body: body || {} });
    const home = await buildHomePayload(a);
    return { ...res, home };
  });

  // ==================== SpringBoard Mini-App & Layout APIs ====================

  const parseAmountKurus = (amountTl, amountKurus, dataObj = {}) => {
    if (amountKurus !== undefined && amountKurus !== null && amountKurus !== "") {
      const n = Number(amountKurus);
      if (Number.isFinite(n)) return Math.max(0, Math.round(n));
    }
    if (amountTl !== undefined && amountTl !== null && amountTl !== "") {
      const n = Number(String(amountTl).replace(/\s+/g, "").replace(",", "."));
      if (Number.isFinite(n)) return Math.max(0, Math.round(n * 100));
    }
    if (dataObj && typeof dataObj === "object") {
      for (const k of ["tutar", "fiyat", "ucret", "bedel"]) {
        if (dataObj[k] !== undefined && dataObj[k] !== null && dataObj[k] !== "") {
          const n = Number(String(dataObj[k]).replace(/[^\d.,-]/g, "").replace(",", "."));
          if (Number.isFinite(n)) return Math.max(0, Math.round(n * 100));
        }
      }
    }
    return 0;
  };

  const cleanRecordData = (raw) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const out = {};
    for (const [k, v] of Object.entries(raw).slice(0, 20)) {
      const key = slugifyMod(k).replace(/-/g, "_");
      if (!key) continue;
      if (typeof v === "number" && Number.isFinite(v)) out[key] = v;
      else if (typeof v === "boolean") out[key] = v;
      else out[key] = clipPlainText(String(v ?? ""), 300);
    }
    return out;
  };

  route("POST", "/api/dot-factory/mobile/:id/modules", async ({ req, user, params, url, body }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    const perms = jparse(a.permissions_json, {});
    need(perms.create_modules !== false, 403, "Bu asistan için yeni uygulama kurma yetkisi kapalı.");
    ensureModuleTables();
    ensureModuleColumns();

    const rawTitle = clipPlainText(body?.title || body?.goal || "", 90);
    need(rawTitle.length >= 2, 400, "Uygulama adı en az 2 karakter olmalı.");
    const inferred = inferModuleSpec(rawTitle);
    const kind = ["crm", "erp", "calendar", "task", "mail", "custom"].includes(body?.kind) ? body.kind : inferred.kind;
    const icon = String(body?.icon || "").replace(/[^a-z0-9-]/gi, "").slice(0, 24) || inferred.icon || defaultModuleIcon(kind);
    const color = /^#[0-9a-f]{3,6}$/i.test(String(body?.color || "").trim()) ? String(body.color).trim() : (inferred.color || defaultModuleColor(kind));
    const viewMode = ["cards", "table", "board"].includes(body?.viewMode) ? body.viewMode : (inferred.viewMode || "cards");
    const rules = normalizeModuleRules(Array.isArray(body?.rules) ? body.rules : (inferred.rules || []));
    const fields = Array.isArray(body?.fields) && body.fields.length
      ? body.fields.slice(0, 16).map((f, i) => ({
          key: slugifyMod(f?.key || f?.label || `alan_${i + 1}`).replace(/-/g, "_"),
          label: clipPlainText(f?.label || f?.key || `Alan ${i + 1}`, 50),
          type: ["text", "number", "currency", "status", "date"].includes(f?.type) ? f.type : "text",
          ...(Array.isArray(f?.options) ? { options: f.options.slice(0, 8).map((o) => clipPlainText(o, 30)) } : {}),
        }))
      : inferred.fields;
    const kpis = Array.isArray(body?.kpis) && body.kpis.length
      ? body.kpis.slice(0, 4).map((k) => ({ label: clipPlainText(k?.label || "Ölçüm", 40), op: ["count", "open", "sum"].includes(k?.op) ? k.op : "count" }))
      : inferred.kpis;

    const modId = "DM" + rid(8).toUpperCase();
    const slug = slugifyMod(rawTitle);
    const desc = clipPlainText(body?.description || `${rawTitle} mini uygulaması`, 240);
    q(`INSERT INTO dot_modules(id, owner_id, agent_id, slug, title, kind, icon, color, view_mode, rules_json, description, schema_json, kpis_json, version, archived, created, updated)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,1,0,datetime('now'),datetime('now'))`)
      .run(modId, ownerUser.id, a.id, slug, rawTitle, kind, icon, color, viewMode, JSON.stringify(rules), desc, JSON.stringify(fields), JSON.stringify(kpis));

    try {
      q("UPDATE dot_agents SET version=COALESCE(version,1)+1, updated=datetime('now') WHERE id=?").run(a.id);
      if (hasTableName("dot_factory_audit")) {
        q("INSERT INTO dot_factory_audit(owner_id, agent_id, kind, summary) VALUES(?,?,?,?)")
          .run(ownerUser.id, a.id, "module_created", clip(`Mobil uygulama kuruldu: ${rawTitle} (${kind})`, 240));
      }
    } catch {}

    const home = await buildHomePayload(a);
    const createdModule = home.modules.find((m) => m.id === modId) || null;
    return { ok: true, module: createdModule, home };
  });

  route("PATCH", "/api/dot-factory/mobile/:id/modules/:mid", async ({ req, user, params, url, body }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    need(hasTableName("dot_modules"), 404, "Uygulama bulunamadı.");
    ensureModuleColumns();
    const mid = String(params.mid || "");
    const m = q("SELECT * FROM dot_modules WHERE id=? AND agent_id=? AND owner_id=?").get(mid, a.id, ownerUser.id);
    need(m, 404, "Uygulama bulunamadı.");

    const title = body?.title !== undefined ? clipPlainText(body.title, 90) : m.title;
    need(title.length >= 2, 400, "Uygulama adı en az 2 karakter olmalı.");
    const description = body?.description !== undefined ? clipPlainText(body.description, 240) : (m.description || "");
    const icon = body?.icon !== undefined ? (String(body.icon || "").replace(/[^a-z0-9-]/gi, "").slice(0, 24) || m.icon) : m.icon;
    const color = body?.color !== undefined && /^#[0-9a-f]{3,6}$/i.test(String(body.color).trim()) ? String(body.color).trim() : m.color;
    const viewMode = body?.viewMode !== undefined && ["cards", "table", "board"].includes(body.viewMode) ? body.viewMode : (m.view_mode || "cards");
    const themeId = body?.themeId !== undefined
      ? (ASSISTANT_THEMES.some((t) => t.id === body.themeId) ? body.themeId : (m.theme_id || "aurora"))
      : (m.theme_id || "aurora");
    const motionPreset = body?.motionPreset !== undefined
      ? (APP_MOTION_PRESETS.some((p) => p.id === body.motionPreset) ? body.motionPreset : (m.motion_preset || "calm"))
      : (m.motion_preset || "calm");
    const prevStyle = jparse(m.custom_style_json, {});
    const customStyle = body?.customStyle && typeof body.customStyle === "object"
      ? { ...(prevStyle && typeof prevStyle === "object" ? prevStyle : {}), ...body.customStyle }
      : (prevStyle && typeof prevStyle === "object" ? prevStyle : {});
    const prevFields = jparse(m.schema_json, []);
    const nextFields = body?.fields !== undefined ? sanitizeModuleFields(body.fields, prevFields) : prevFields;
    const prevKpis = jparse(m.kpis_json, []);
    const nextKpis = body?.kpis !== undefined ? sanitizeModuleKpis(body.kpis) : prevKpis;
    const rulesJson = body?.rules !== undefined ? JSON.stringify(normalizeModuleRules(body.rules)) : (m.rules_json || "[]");
    const archived = body?.archived !== undefined ? (body.archived ? 1 : 0) : (Number(m.archived) || 0);
    const bumped = body?.fields !== undefined || body?.kpis !== undefined || body?.rules !== undefined;
    const nextVer = bumped ? (Number(m.version) || 1) + 1 : (Number(m.version) || 1);

    q("UPDATE dot_modules SET title=?, slug=?, description=?, icon=?, color=?, view_mode=?, theme_id=?, motion_preset=?, custom_style_json=?, schema_json=?, kpis_json=?, rules_json=?, version=?, archived=?, updated=datetime('now') WHERE id=? AND agent_id=? AND owner_id=?")
      .run(title, slugifyMod(title), description, icon, color, viewMode, themeId, motionPreset, JSON.stringify(customStyle), JSON.stringify(nextFields), JSON.stringify(nextKpis), rulesJson, nextVer, archived, m.id, a.id, ownerUser.id);

    if (archived && hasTableName("dot_factory_audit")) {
      try {
        q("INSERT INTO dot_factory_audit(owner_id, agent_id, kind, summary) VALUES(?,?,?,?)")
          .run(ownerUser.id, a.id, "module_archived", clip(`Uygulama arşivlendi: ${title}`, 240));
      } catch {}
    } else if ((body?.fields !== undefined || body?.kpis !== undefined) && hasTableName("dot_factory_audit")) {
      try {
        q("INSERT INTO dot_factory_audit(owner_id, agent_id, kind, summary) VALUES(?,?,?,?)")
          .run(ownerUser.id, a.id, "schema_updated", clip(`Şema/KPI güncellendi (${title}): v${nextVer} · ${nextFields.length} alan · ${nextKpis.length} özet`, 240));
      } catch {}
    }

    const home = await buildHomePayload(a);
    return { ok: true, home };
  });

  route("POST", "/api/dot-factory/mobile/:id/modules/:mid/test", async ({ req, user, params, url }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    need(hasTableName("dot_modules"), 404, "Uygulama bulunamadı.");
    ensureModuleColumns();
    const mid = String(params.mid || "");
    const m = q("SELECT * FROM dot_modules WHERE id=? AND agent_id=? AND owner_id=? AND COALESCE(archived,0)=0").get(mid, a.id, ownerUser.id);
    need(m, 404, "Uygulama bulunamadı.");

    const modList = loadAgentModules(a);
    const modObj = modList.find((x) => x.id === m.id) || {
      id: m.id,
      title: m.title,
      description: m.description,
      viewMode: m.view_mode || "cards",
      themeId: m.theme_id || "aurora",
      motionPreset: m.motion_preset || "calm",
      version: Number(m.version) || 1,
      fields: jparse(m.schema_json, []),
      kpis: jparse(m.kpis_json, []),
    };
    const testReport = runAssistantAppSelfTest(modObj);
    const prevNotes = Array.isArray(jparse(m.release_notes_json, [])) ? jparse(m.release_notes_json, []) : [];
    const releaseNote = prevNotes.length ? prevNotes[0] : buildGitmappReleaseNote(modObj, testReport);
    const nextNotes = prevNotes.length ? prevNotes : [releaseNote];
    q("UPDATE dot_modules SET test_report_json=?, release_notes_json=?, updated=datetime('now') WHERE id=? AND agent_id=? AND owner_id=?")
      .run(JSON.stringify(testReport), JSON.stringify(nextNotes), m.id, a.id, ownerUser.id);

    if (hasTableName("dot_factory_audit")) {
      try {
        q("INSERT INTO dot_factory_audit(owner_id, agent_id, kind, summary) VALUES(?,?,?,?)")
          .run(ownerUser.id, a.id, "app_self_tested", clip(`Uygulama test edildi (${m.title}): ${testReport.score}`, 240));
      } catch {}
    }

    const home = await buildHomePayload(a);
    return { ok: true, testReport, releaseNote, home };
  });

  route("POST", "/api/dot-factory/mobile/:id/modules/:mid/publish", async ({ req, user, params, url }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    need(hasTableName("dot_modules"), 404, "Uygulama bulunamadı.");
    ensureModuleColumns();
    const mid = String(params.mid || "");
    const m = q("SELECT * FROM dot_modules WHERE id=? AND agent_id=? AND owner_id=? AND COALESCE(archived,0)=0").get(mid, a.id, ownerUser.id);
    need(m, 404, "Uygulama bulunamadı.");
    need(hasTableName("dot_factory_approvals"), 409, "Yayın onay servisi şu an kullanılamıyor.");

    const approvalId = "AP" + rid(8).toUpperCase();
    const payloadObj = { moduleId: m.id, previewTitle: m.title, previewSlug: m.slug || slugifyMod(m.title) };
    q("INSERT INTO dot_factory_approvals(id, owner_id, agent_id, kind, summary, payload_json, status) VALUES(?,?,?,?,?,?,?)")
      .run(approvalId, ownerUser.id, a.id, "publish_preview", clip(`Uygulama Yayını: ${m.title}`, 180), JSON.stringify(payloadObj), "pending");

    if (hasTableName("dot_factory_audit")) {
      try {
        q("INSERT INTO dot_factory_audit(owner_id, agent_id, kind, summary) VALUES(?,?,?,?)")
          .run(ownerUser.id, a.id, "publish_approval_requested", clip(`Yayın için onay istendi: ${m.title}`, 240));
      } catch {}
    }

    const home = await buildHomePayload(a);
    return { ok: true, requiresApproval: true, approvalId, home };
  });

  route("POST", "/api/dot-factory/mobile/:id/modules/:mid/records", async ({ req, user, params, url, body }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    const perms = jparse(a.permissions_json, {});
    need(perms.write_records !== false, 403, "Bu asistan için kayıt ekleme yetkisi kapalı.");
    ensureModuleTables();
    const mid = String(params.mid || "");
    const m = q("SELECT * FROM dot_modules WHERE id=? AND agent_id=? AND owner_id=? AND COALESCE(archived,0)=0").get(mid, a.id, ownerUser.id);
    need(m, 404, "Uygulama bulunamadı.");

    const title = clipPlainText(body?.title || "", 160);
    need(title.length >= 2, 400, "Kayıt başlığı en az 2 karakter olmalı.");
    const status = clipPlainText(body?.status || "acik", 30) || "acik";
    const data = cleanRecordData(body?.data);
    const amountKurus = parseAmountKurus(body?.amountTl, body?.amountKurus, data);
    const recId = "DR" + rid(8).toUpperCase();

    q(`INSERT INTO dot_records(id, owner_id, module_id, agent_id, title, status, amount_kurus, data_json, source, archived, created, updated)
       VALUES(?,?,?,?,?,?,?,?,?,0,datetime('now'),datetime('now'))`)
      .run(recId, ownerUser.id, m.id, a.id, title, status, amountKurus, JSON.stringify(data), "mobile");

    if (hasTableName("dot_factory_audit")) {
      try {
        q("INSERT INTO dot_factory_audit(owner_id, agent_id, kind, summary) VALUES(?,?,?,?)")
          .run(ownerUser.id, a.id, "record_added", clip(`Kayıt eklendi (${m.title}): ${title}`, 240));
      } catch {}
    }

    const home = await buildHomePayload(a);
    const mod = home.modules.find((x) => x.id === m.id);
    const record = mod?.records?.find((r) => r.id === recId) || null;
    return { ok: true, record, home };
  });

  route("PATCH", "/api/dot-factory/mobile/:id/records/:rid", async ({ req, user, params, url, body }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    const perms = jparse(a.permissions_json, {});
    need(perms.write_records !== false, 403, "Bu asistan için kayıt düzenleme yetkisi kapalı.");
    need(hasTableName("dot_records"), 404, "Kayıt bulunamadı.");
    const ridParam = String(params.rid || "");
    const r = q("SELECT * FROM dot_records WHERE id=? AND agent_id=? AND owner_id=?").get(ridParam, a.id, ownerUser.id);
    need(r, 404, "Kayıt bulunamadı.");

    const title = body?.title !== undefined ? clipPlainText(body.title, 160) : r.title;
    need(title.length >= 2, 400, "Kayıt başlığı en az 2 karakter olmalı.");
    const status = body?.status !== undefined ? (clipPlainText(body.status, 30) || r.status) : r.status;
    const prevData = jparse(r.data_json, {});
    const data = body?.data !== undefined ? cleanRecordData(body.data) : prevData;
    const amountKurus = (body?.amountTl !== undefined || body?.amountKurus !== undefined || body?.data !== undefined)
      ? parseAmountKurus(body?.amountTl, body?.amountKurus, data)
      : (Number(r.amount_kurus) || 0);
    const archived = body?.archived !== undefined ? (body.archived ? 1 : 0) : (Number(r.archived) || 0);

    q("UPDATE dot_records SET title=?, status=?, amount_kurus=?, data_json=?, archived=?, updated=datetime('now') WHERE id=? AND agent_id=? AND owner_id=?")
      .run(title, status, amountKurus, JSON.stringify(data), archived, r.id, a.id, ownerUser.id);

    const home = await buildHomePayload(a);
    return { ok: true, home };
  });

  route("PATCH", "/api/dot-factory/mobile/:id/layout", async ({ req, user, params, url, body }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    const modules = loadAgentModules(a.id);
    const linkedApps = loadAgentLinkedApps(a);
    if (body?.phoneTheme !== undefined) need(Number.isInteger(body.phoneTheme) && body.phoneTheme >= 0 && body.phoneTheme <= 50, 400, "Telefon teması geçersiz");
    const valid = new Set([...SYSTEM_APP_KEYS, ...modules.map((m) => "mod:" + m.id), ...linkedApps.map((x) => x.key)]);
    const current = loadSpringboardLayout(a.id, modules, linkedApps);

    let nextOrder = current.order;
    if (Array.isArray(body?.order)) {
      const cleaned = [];
      const seen = new Set();
      for (const k of body.order) {
        if (typeof k === "string" && valid.has(k) && !seen.has(k)) {
          seen.add(k);
          cleaned.push(k);
        }
      }
      for (const k of current.order) {
        if (valid.has(k) && !seen.has(k)) {
          seen.add(k);
          cleaned.push(k);
        }
      }
      nextOrder = cleaned;
    }

    let nextDock = current.dock;
    if (Array.isArray(body?.dock)) {
      const cleaned = [];
      const seen = new Set();
      for (const k of body.dock) {
        if (typeof k === "string" && valid.has(k) && !seen.has(k) && cleaned.length < 4) {
          seen.add(k);
          cleaned.push(k);
        }
      }
      if (cleaned.length) nextDock = cleaned;
    }

    const nextWidgets = {
      showPulse: body?.widgets?.showPulse !== undefined ? !!body.widgets.showPulse : current.widgets.showPulse,
      pinnedModuleId: body?.widgets?.pinnedModuleId !== undefined
        ? (modules.some((m) => m.id === body.widgets.pinnedModuleId) ? body.widgets.pinnedModuleId : "")
        : current.widgets.pinnedModuleId,
    };

    const nextLayout = { order: nextOrder, dock: nextDock, widgets: nextWidgets };
    q(`INSERT INTO dot_agent_springboard(agent_id, owner_id, layout_json, updated)
       VALUES(?,?,?,datetime('now'))
       ON CONFLICT(agent_id) DO UPDATE SET layout_json=excluded.layout_json, updated=datetime('now')`)
      .run(a.id, ownerUser.id, JSON.stringify(nextLayout));

    let agentForHome = a;
    if (body?.phoneTheme !== undefined || body?.wallpaper !== undefined || body?.platformStyle !== undefined || body?.surfaceTheme !== undefined || body?.assistantTheme !== undefined) {
      ensureModuleColumns();
      const prevUi = jparse(a.mobile_ui_json, {});
      const mergedUi = normalizeMobileUi({
        ...prevUi,
        ...(body?.phoneTheme !== undefined ? { phoneTheme: body.phoneTheme } : {}),
        ...(body?.wallpaper !== undefined ? { wallpaper: String(body.wallpaper) } : {}),
        ...(body?.platformStyle !== undefined ? { platformStyle: body.platformStyle === "android" ? "android" : "apple" } : {}),
        ...(body?.surfaceTheme !== undefined ? { surfaceTheme: body.surfaceTheme === "light" ? "light" : "dark" } : {}),
      }, { category: a.category, atmosphere: a.atmosphere, name: a.name, goal: a.persona });
      const nextAstTheme = body?.assistantTheme !== undefined
        ? (ASSISTANT_THEMES.some((t) => t.id === body.assistantTheme) ? body.assistantTheme : (a.assistant_theme || "aurora"))
        : (a.assistant_theme || "aurora");
      try {
        q("UPDATE dot_agents SET mobile_ui_json=?, assistant_theme=?, updated=datetime('now') WHERE id=? AND owner_id=?")
          .run(JSON.stringify(mergedUi), nextAstTheme, a.id, ownerUser.id);
        agentForHome = q("SELECT * FROM dot_agents WHERE id=?").get(a.id) || { ...a, mobile_ui_json: JSON.stringify(mergedUi), assistant_theme: nextAstTheme };
      } catch {
        if (body?.phoneTheme !== undefined) need(false, 500, "Telefon teması kaydedilemedi");
        agentForHome = { ...a, mobile_ui_json: JSON.stringify(mergedUi), assistant_theme: nextAstTheme };
      }
    }

    const springboard = loadSpringboardLayout(agentForHome.id, modules, linkedApps);
    const home = await buildHomePayload(agentForHome);
    return { ok: true, springboard, home };
  });

  route("POST", "/api/dot-factory/mobile/:id/install-tool", async ({ req, user, params, url, body }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    const perms = jparse(a.permissions_json, {});
    need(perms.create_modules !== false, 403, "Bu asistan için yeni uygulama kurma yetkisi kapalı.");
    const tool = findReadyTool(body?.toolId || body?.id || body?.query || "");
    need(tool, 404, "Hazır araç bulunamadı.");

    ensureModuleTables();
    ensureModuleColumns();
    const spec = tool.moduleSpec || {};
    const title = clipPlainText(body?.title || tool.title, 90) || tool.title;
    const kind = ["crm", "erp", "calendar", "task", "mail", "custom"].includes(spec.kind) ? spec.kind : "custom";
    const icon = String(tool.icon || "grid").replace(/[^a-z0-9-]/gi, "").slice(0, 24) || "grid";
    const color = /^#[0-9a-f]{3,6}$/i.test(String(tool.color || "")) ? tool.color : "#2563eb";
    const viewMode = ["cards", "table", "board"].includes(spec.viewMode || tool.viewMode) ? (spec.viewMode || tool.viewMode) : "cards";
    const rules = normalizeModuleRules(spec.rules || []);
    const fields = Array.isArray(spec.fields) ? spec.fields : [];
    const kpis = Array.isArray(spec.kpis) ? spec.kpis : [];
    const modId = "DM" + rid(8).toUpperCase();
    const slug = slugifyMod(title);
    const desc = clipPlainText(tool.summary || `${title} aracı`, 240);

    q(`INSERT INTO dot_modules(id, owner_id, agent_id, slug, title, kind, icon, color, view_mode, rules_json, description, schema_json, kpis_json, version, archived, created, updated)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,1,0,datetime('now'),datetime('now'))`)
      .run(modId, ownerUser.id, a.id, slug, title, kind, icon, color, viewMode, JSON.stringify(rules), desc, JSON.stringify(fields), JSON.stringify(kpis));

    try {
      q("UPDATE dot_agents SET version=COALESCE(version,1)+1, updated=datetime('now') WHERE id=?").run(a.id);
      if (hasTableName("dot_factory_audit")) {
        q("INSERT INTO dot_factory_audit(owner_id, agent_id, kind, summary) VALUES(?,?,?,?)")
          .run(ownerUser.id, a.id, "module_created", clip(`Hazır araç kuruldu: ${title}`, 240));
      }
    } catch {}

    const home = await buildHomePayload(a);
    const module = home.modules.find((m) => m.id === modId) || null;
    return { ok: true, tool, module, home };
  });

  route("GET", "/api/dot-factory/mobile/:id/linked-apps/:appId/render", async ({ req, res, user, params, url }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    need(hasTableName("dot_agent_linked_apps") && hasTableName("apps"), 404, "Bağlı proje bulunamadı.");
    const appId = String(params.appId || "").trim();
    need(appId, 400, "Proje kimliği gerekli.");

    const appRow = q(`
      SELECT a.id, a.title, a.status, a.html, l.label
      FROM dot_agent_linked_apps l
      JOIN apps a ON a.id = l.app_id
      WHERE l.agent_id = ? AND l.app_id = ? AND a.owner_id = ?
    `).get(a.id, appId, ownerUser.id);
    need(appRow, 404, "Bağlı proje bulunamadı.");

    let html = String(appRow.html || "");
    if (!html && hasTableName("app_releases")) {
      try {
        const rel = q("SELECT html FROM app_releases WHERE app_id=? ORDER BY id DESC LIMIT 1").get(appRow.id);
        if (rel?.html) html = String(rel.html);
      } catch {}
    }
    if (!html) {
      html = `<!doctype html><meta charset="utf-8"><body style="font-family:system-ui,sans-serif;padding:24px;color:#0f172a;background:#f8fafc"><h2>${clipPlainText(appRow.label || appRow.title, 60)}</h2><p>Bu proje henüz HTML çıktısı üretmedi.</p></body>`;
    }

    const perms = jparse(a.permissions_json, {});
    const permissions = { read: perms.read_records !== false, write: perms.write_records !== false };
    let linkedModuleId = "";
    if (hasTableName("dot_modules")) {
      try {
        const modRows = q("SELECT id, custom_style_json FROM dot_modules WHERE agent_id=? AND owner_id=? AND COALESCE(archived,0)=0 ORDER BY created ASC").all(a.id, ownerUser.id);
        const matched = modRows.find((mr) => jparse(mr.custom_style_json, {})?.mobileLabApp === appRow.id);
        linkedModuleId = matched?.id || "";
      } catch {}
    }
    const wantBridge = url.searchParams.get("bridge") === "1";
    const bridgeNonce = wantBridge ? String(url.searchParams.get("nonce") || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64) : "";
    if (wantBridge && bridgeNonce) {
      html = injectAssistantBridgeScript(html, {
        bridgeNonce,
        appId: appRow.id,
        agentId: a.id,
        moduleId: linkedModuleId,
      });
    }

    if (url.searchParams.get("format") === "json") {
      return {
        ok: true,
        appId: appRow.id,
        title: appRow.label || appRow.title,
        status: appRow.status || "draft",
        linkedModuleId,
        permissions,
        bridged: Boolean(wantBridge && bridgeNonce),
        html,
      };
    }
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Cache-Control": "no-store",
    });
    res.end(html);
    return null;
  });

  route("GET", "/api/dot-factory/mobile/:id/media/:assetId", ({ req, res, user, params, url, cors }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    const assetId = String(params.assetId || "").trim();
    need(/^img_[0-9a-f-]{36}$/.test(assetId), 400, "Geçersiz görsel kimliği.");
    const mediaRow = q("SELECT id, mime_type FROM dot_agent_media WHERE agent_id=? AND owner_id=? AND asset_id=? AND COALESCE(archived,0)=0")
      .get(a.id, ownerUser.id, assetId);
    need(mediaRow, 404, "Görsel bulunamadı.");
    need(hasTableName("generated_media"), 404, "Görsel deposu bulunamadı.");
    const assetRow = q("SELECT mime_type, body FROM generated_media WHERE id=? AND user_id=?").get(assetId, ownerUser.id);
    need(assetRow && assetRow.body, 404, "Görsel dosyası bulunamadı.");
    const mimeType = /^(?:image\/png|image\/jpeg|image\/webp|image\/svg\+xml)$/.test(String(assetRow.mime_type || ""))
      ? String(assetRow.mime_type)
      : "image/png";
    const buf = Buffer.isBuffer(assetRow.body) ? assetRow.body : Buffer.from(assetRow.body);
    res.writeHead(200, {
      ...(cors || {}),
      "Content-Type": mimeType,
      "Content-Length": buf.length,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      ...(mimeType === "image/svg+xml" ? { "Content-Security-Policy": "sandbox" } : {}),
    });
    res.end(buf);
    return null;
  });

  route("POST", "/api/dot-factory/mobile/:id/media/generate", async ({ req, user, params, url, body }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    const perms = jparse(a.permissions_json, {});
    need(perms.generate_media !== false, 403, "Bu asistan için görsel üretim yetkisi kapalı.");
    need(typeof generateImage === "function", 503, "Görsel üretim servisi şu an hazır değil.");

    const prompt = clipPlainText(body?.prompt || "", 1200);
    need(prompt.length >= 3, 400, "Görsel tarifi en az 3 karakter olmalı.");
    const aspect = ["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3"].includes(String(body?.aspect || ""))
      ? String(body.aspect)
      : "1:1";
    const style = clipPlainText(body?.style || "editorial", 32) || "editorial";
    const sourceUrl = clip(body?.sourceUrl || "", 400);

    const gres = await generateImage({ user: ownerUser, body: { prompt, aspect, style } });
    const first = gres?.images?.[0];
    need(first?.assetId, 502, "Görsel varlığı oluşturulamadı.");

    const saved = persistAgentMedia({
      q,
      rid,
      user: ownerUser,
      agentId: a.id,
      prompt,
      assetId: first.assetId,
      mimeType: first.mimeType || "image/png",
      model: gres?.model || "",
      sourceUrl,
    });
    try {
      if (hasTableName("dot_factory_audit")) {
        q("INSERT INTO dot_factory_audit(owner_id, agent_id, kind, summary) VALUES(?,?,?,?)")
          .run(ownerUser.id, a.id, "media_generated", clip(`Mobil görsel üretildi: ${prompt}`, 240));
      }
    } catch {}

    const tok = signAppToken(a);
    const home = await buildHomePayload(a);
    const item = home.media.find((m) => m.id === saved.id) || {
      ...saved,
      url: mobileMediaUrl(a.id, saved.assetId, tok),
    };
    return { ok: true, item, home };
  });

  route("PATCH", "/api/dot-factory/mobile/:id/media/:mid", async ({ req, user, params, url, body }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    need(hasTableName("dot_agent_media"), 404, "Görsel bulunamadı.");
    const mid = String(params.mid || "").trim();
    const row = q("SELECT * FROM dot_agent_media WHERE id=? AND agent_id=? AND owner_id=?").get(mid, a.id, ownerUser.id);
    need(row, 404, "Görsel bulunamadı.");
    const archived = body?.archived !== undefined ? (body.archived ? 1 : 0) : (Number(row.archived) || 0);
    const prompt = body?.prompt !== undefined ? (clipPlainText(body.prompt, 400) || row.prompt) : row.prompt;
    q("UPDATE dot_agent_media SET archived=?, prompt=? WHERE id=? AND agent_id=? AND owner_id=?")
      .run(archived, prompt, row.id, a.id, ownerUser.id);
    if (archived && hasTableName("dot_factory_audit")) {
      try {
        q("INSERT INTO dot_factory_audit(owner_id, agent_id, kind, summary) VALUES(?,?,?,?)")
          .run(ownerUser.id, a.id, "media_archived", clip(`Görsel arşivlendi: ${prompt}`, 240));
      } catch {}
    }
    const home = await buildHomePayload(a);
    return { ok: true, home };
  });

  route("POST", "/api/dot-factory/mobile/:id/research", async ({ req, user, params, url, body }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    const perms = jparse(a.permissions_json, {});
    need(perms.web_research !== false, 403, "Bu asistan için web araştırma yetkisi kapalı.");
    need(typeof webSearch === "function", 503, "Web araştırma servisi şu an hazır değil.");

    const rawUrl = clipPlainText(body?.url || "", 500);
    const rawQuery = clipPlainText(body?.query || rawUrl || "", 400);
    need(rawQuery.length >= 2, 400, "Arama ifadesi veya geçerli bir web adresi girin.");

    if (rawUrl) {
      need(publicUrl(rawUrl), 400, "Yalnız herkese açık genel web sayfalarına (http/https) erişilebilir.");
    }
    const wt = extractWebTarget(rawUrl || rawQuery);
    const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(rawQuery) || /^(?:javascript|data|file|vbscript):/i.test(rawQuery);
    const looksInternal = /^(?:https?:\/\/)?(?:\[?::1\]?|::ffff:|127\.|10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.|0\.0\.0\.0|localhost(?::|\/|$))/i.test(rawQuery)
      || /^\S+\.(?:local|internal|localhost|test|onion|lan)(?:\/|:|$)/i.test(rawQuery);
    if (wt.isUrl || hasScheme || looksInternal) {
      const candidate = hasScheme ? rawQuery : (/^https?:\/\//i.test(wt.query) ? wt.query : `https://${rawQuery}`);
      need(publicUrl(candidate), 400, "Yalnız herkese açık genel web sayfalarına (http/https) erişilebilir.");
    }

    const searchType = ["web", "images"].includes(String(body?.type || "")) ? String(body.type) : wt.type;
    const targetQuery = rawUrl || wt.query || rawQuery;
    const wres = await webSearch(targetQuery, { type: searchType });
    const sources = Array.isArray(wres?.sources)
      ? wres.sources.slice(0, 8).map((s) => ({
          title: clipPlainText(s?.title || s?.siteName || s?.url || "", 140),
          url: /^https?:\/\//i.test(String(s?.url || "")) ? String(s.url) : "",
          snippet: clipPlainText(s?.snippet || "", 260),
          siteName: clipPlainText(s?.siteName || "", 60),
        })).filter((s) => s.url || s.title)
      : [];

    try {
      if (hasTableName("dot_factory_audit")) {
        q("INSERT INTO dot_factory_audit(owner_id, agent_id, kind, summary) VALUES(?,?,?,?)")
          .run(ownerUser.id, a.id, "web_research", clip(`Mobil web araştırma: ${targetQuery}`, 240));
      }
    } catch {}

    return {
      ok: true,
      provider: clipPlainText(wres?.provider || "web", 40),
      sources,
      ...(wres?.page ? {
        page: {
          url: /^https?:\/\//i.test(String(wres.page.url || "")) ? String(wres.page.url) : "",
          title: clipPlainText(wres.page.title || "", 160),
          text: clipPlainText(wres.page.text || "", 2200),
        },
      } : {}),
      ...(Array.isArray(wres?.images) ? { images: wres.images.slice(0, 8) } : {}),
    };
  });

  return {
    verifyAppToken,
    signAppToken,
    buildPackageUrls,
    buildHomePayload,
    issueSessionCookieForAgent,
    agentCookieName,
  };
}
