// v9.13.0 — Federe Uygulama Ajanı Köprüsü (EczaB2B · Oti, Order OS Flow CRM · Oti CRM, Özel Uygulama Ajanları) + Yönetim Komuta Çıktı Motoru
// Güvenlik:
// - SSRF koruması: uzak köprü URL'si yalnızca HTTPS (yerel test/geliştirme izni hariç); özel/loopback/metadata IP'leri engellenir.
// - İmzalı iletişim: doğrudan HTTPS köprüsüne giden her istek HMAC-SHA256 V2 ile imzalanır. Eski V1 imza tek başına geçersizdir.
// - Dış ajandan merkeze gelen çağrılar mevcut gfa_<id>_<secret> taşıyıcı anahtarının sha256 timingSafeEqual doğrulamasıyla çalışır.
// - Emir/aksiyonlarda risk >= 2 özel işletme komutları her zaman "onay_bekliyor" olarak açılır; insan onayı olmadan karşı sunucuya gitmez.
// - E-posta adresleri maskelenir; gizli anahtarlar encKey ile şifreli saklanır ve istemciye asla dönülmez.
import crypto from "node:crypto";
import net from "node:net";
import dns from "node:dns/promises";
import { maskEmail, FLEET_OPS } from "./fleet.mjs";

const clip = (v, n = 400) => maskEmail(String(v ?? "").replace(/[<>`]/g, "")).replace(/\s+/g, " ").trim().slice(0, n);
const iso = (d = new Date()) => d.toISOString().replace("T", " ").slice(0, 19);
const rid = (n = 10) => crypto.randomBytes(n).toString("base64url").slice(0, n);
const sha = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");

function isPrivateIp(ip) {
  const clean = String(ip || "").replace(/^\[|\]$/g, "");
  if (clean.startsWith("::ffff:")) return isPrivateIp(clean.slice(7));
  if (net.isIPv4(clean)) {
    const [a, b] = clean.split(".").map(Number);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (net.isIPv6(clean)) {
    const low = clean.toLowerCase();
    if (low === "::1" || low === "::") return true;
    if (low.startsWith("fc") || low.startsWith("fd") || low.startsWith("fe80")) return true;
    return false;
  }
  return true;
}

export function validateBridgeUrl(rawUrl, { allowLocal = false } = {}) {
  const s = String(rawUrl || "").trim();
  if (!s) return { ok: true, url: "" };
  let u;
  try { u = new URL(s); } catch { return { ok: false, error: "Geçerli bir köprü URL adresi girin." }; }
  const host = u.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  const isLocalHost = ["127.0.0.1", "localhost", "::1"].includes(host);
  if (u.protocol !== "https:" && !(u.protocol === "http:" && allowLocal && isLocalHost)) {
    return { ok: false, error: "Uzak ajan köprü adresi https:// ile başlamalıdır." };
  }
  if (u.username || u.password) return { ok: false, error: "URL içinde kullanıcı adı/şifre kullanılamaz." };
  if (!allowLocal && (isLocalHost || (net.isIP(host) && isPrivateIp(host)))) {
    return { ok: false, error: "Özel ağ ve yerel adreslere köprü kurulamaz." };
  }
  return { ok: true, url: u.toString() };
}

export async function assertSafeBridgeTarget(rawUrl, { allowLocal = false } = {}) {
  const syn = validateBridgeUrl(rawUrl, { allowLocal });
  if (!syn.ok || !syn.url) return syn;
  const u = new URL(syn.url);
  const host = u.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (allowLocal) return syn;
  if (net.isIP(host)) {
    if (isPrivateIp(host)) return { ok: false, error: "Özel IP hedeflerine izin verilmiyor." };
    return syn;
  }
  try {
    const addrs = await dns.lookup(host, { all: true });
    if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) {
      return { ok: false, error: "Köprü alan adı özel/iç ağ IP adresine çözümlenemez." };
    }
  } catch {
    return { ok: false, retryable: true, error: "Köprü alan adı DNS üzerinden çözümlenemedi." };
  }
  return syn;
}

export function signBridgePayload(secret, payloadStr) {
  if (!secret) return "";
  return crypto.createHmac("sha256", String(secret)).update(String(payloadStr || "")).digest("hex");
}

export function deriveFleetBridgeSecret(tokenHash) {
  if (!tokenHash) return "";
  return crypto.createHmac("sha256", String(tokenHash)).update("gitmapp-bridge-v1").digest("hex");
}

export function buildOtiConnectorGuide({ agentId = "", agentName = "EczaB2B", assistantName = "Oti", hubOrigin = "https://api.gitmapp.com", siteUrl = "https://eczab2b.com" } = {}) {
  const cleanHub = String(hubOrigin || "https://api.gitmapp.com").replace(/\/$/, "");
  const cleanSite = String(siteUrl || "https://eczab2b.com").replace(/\/$/, "");
  // Bağlantı ekranındaki metin kopyalanabilir. Anahtar değeri veya çalıştırılabilir emir üretme.
  const snippet = [
    "EczaB2B · Oti | Salt okunur sistem tanısı",
    `GITMAPP_AGENT_URL=${cleanHub}`,
    "GITMAPP_FLEET_TOKEN sunucuda saklanır. Anahtarı bu metne eklemeyin.",
    "",
    "Doğrudan bağlantı",
    "X-Gitmapp-Agent-Id = gfa_<id>_<gizli> içindeki id. Her istekte gönderin.",
    "Oti kimliği anahtardan alır. Dolu ve farklı başlık 401 döndürür.",
    "X-Gitmapp-Timestamp = Unix saniyesi (T). Kabul edilen sapma ±300 saniye.",
    "X-Gitmapp-Signature-V2 = HMAC-SHA256(K, T + '.' + ham UTF-8 JSON) → hex.",
    "İmzalanan gövdeyi tekrar serileştirmeyin. X-Gitmapp-Signature tek başına geçersizdir.",
    "H = SHA256(filo anahtarı) → hex. K = HMAC-SHA256(H, 'gitmapp-bridge-v1') → hex.",
    "Hex değerlerini metin olarak kullanın. Özel sır tanımlıysa merkez onu kullanır.",
    "Oti türetilmiş K değerini ve varsa GITMAPP_BRIDGE_SECRET değerini kabul eder.",
    "ping yalnızca imzayı ve erişimi sınar. chat ve order için merkez.komut=on gerekir.",
    "Yalnızca teknik durum raporu ve salt okunur tarama desteklenir. Diğer emirler HTTP 422 alır.",
    "",
    "Kuyruk · mevcut jobs/gitmapp-signal görevi",
    "Tüm merkez çağrılarında Authorization: Bearer <filo anahtarı> kullanılır.",
    "POST /api/fleet/report başarılı olmalı (izle.sinyal=on).",
    "Oti, GET /api/fleet/permissions ile merkez.komut=on koşulunu doğrular.",
    "GET /api/fleet/bridge/poll → en çok 10 bekleyen mesaj ve 10 onaylı özel emir.",
    "Oti hızlı taraması poll kipinde kuyruktan alınır. Hibrit kipte geçici iletim hatasında kuyruğa geçer.",
    "POST /api/fleet/bridge/reply → mesaj için {messageId, reply, output},",
    "emir için {orderId, status: 'tamam' | 'hata', reply, output?}.",
    "Yanıtta HTTP 2xx ve ok=true teslimi doğrular. Emrin sonucunu gönderilen status belirler.",
  ].join("\n");
  return {
    agentId,
    agentName,
    assistantName,
    siteUrl,
    directEndpoint: `${cleanSite}/api/public/gitmapp-bridge`,
    pollEndpoint: `${cleanHub}/api/fleet/bridge/poll`,
    replyEndpoint: `${cleanHub}/api/fleet/bridge/reply`,
    webhookSpec: "HTTPS POST JSON · X-Gitmapp-Agent-Id · X-Gitmapp-Timestamp · X-Gitmapp-Signature-V2 (HMAC-SHA256)",
    snippet,
  };
}

export const APP_AGENT_PRESETS = Object.freeze({
  eczab2b: Object.freeze({
    id: "eczab2b",
    label: "EczaB2B · Oti",
    description: "B2B eczane ticaret platformu — VPS Node köprüsü",
    name: "EczaB2B",
    assistantName: "Oti",
    env: "canli",
    siteUrl: "https://eczab2b.com",
    bridgeUrl: "https://eczab2b.com/api/public/gitmapp-bridge",
    runtime: "node-vps",
    protocol: "gitmapp-bridge/v2",
    repoPattern: "nikocan/eczab2b",
    stack: "TanStack Start · Drizzle · PostgreSQL",
    caps: Object.freeze(["rapor_ozet", "siparis_durum", "stok_kritik", "finans_ozet", "sistem_saglik", "emir_calistir"]),
    features: Object.freeze([
      Object.freeze({ name: "Oti Yönetim", desc: "EczaB2B içi yapay zekâ yönetim asistanı" }),
      Object.freeze({ name: "Geliştirme Modu", desc: "Gitmapp Kod Ajanı dal + PR akışı" }),
    ]),
  }),
  "order-os-flow": Object.freeze({
    id: "order-os-flow",
    label: "Order OS Flow CRM · Oti CRM",
    description: "Saha, sipariş ve stok CRM (crm.eczabirlik.com) — Supabase Edge köprüsü",
    name: "Order OS Flow CRM",
    assistantName: "Oti CRM",
    env: "canli",
    siteUrl: "https://crm.eczabirlik.com",
    bridgeUrl: "https://xwgifzvpyjsxhkmalenr.supabase.co/functions/v1/gitmapp-bridge",
    runtime: "supabase-edge",
    protocol: "gitmapp-bridge/v2",
    repoPattern: "nikocan/order-os-flow",
    stack: "React · Vite · Supabase Edge",
    caps: Object.freeze(["rapor_ozet", "siparis_durum", "stok_kritik", "sistem_saglik", "emir_calistir"]),
    features: Object.freeze([
      Object.freeze({ name: "Oti CRM Live", desc: "Gemini 4 Live sesli CRM ve kayıt arama" }),
      Object.freeze({ name: "Geliştirme Modu", desc: "Ayarlar › Geliştirme Gitmapp Kod Ajanı akışı" }),
    ]),
  }),
  custom: Object.freeze({
    id: "custom",
    label: "Özel Uygulama Ajanı",
    description: "Kendi HTTPS V2 köprüsü ve gfa_ anahtarıyla çalışan özel uygulama",
    name: "",
    assistantName: "Uygulama Ajanı",
    env: "canli",
    siteUrl: "",
    bridgeUrl: "",
    runtime: "custom-https",
    protocol: "gitmapp-bridge/v2",
    repoPattern: "",
    stack: "HTTPS · Gitmapp Bridge V2",
    caps: Object.freeze(["rapor_ozet", "sistem_saglik", "emir_calistir"]),
    features: Object.freeze([
      Object.freeze({ name: "Uygulama Ajanı", desc: "Gitmapp V2 köprüsü ve merkez emir akışı" }),
    ]),
  }),
});

export function buildAppConnectorGuide({
  agentId = "",
  agentName = "Uygulama",
  assistantName = "Uygulama Ajanı",
  hubOrigin = "https://api.gitmapp.com",
  siteUrl = "",
  bridgeUrl = "",
  runtime = "",
  protocol = "gitmapp-bridge/v2",
} = {}) {
  const cleanHub = String(hubOrigin || "https://api.gitmapp.com").replace(/\/$/, "");
  const cleanSite = String(siteUrl || "").replace(/\/$/, "");
  const cleanBridge = String(bridgeUrl || "").trim().replace(/\/$/, "");
  const cleanProto = protocol || "gitmapp-bridge/v2";
  const isEcza = /eczab2b/i.test(String(agentName || "")) || /^oti$/i.test(String(assistantName || "").trim());
  if (isEcza && (!cleanBridge || /eczab2b\.com/i.test(cleanBridge))) {
    const base = buildOtiConnectorGuide({
      agentId,
      agentName: agentName || "EczaB2B",
      assistantName: assistantName || "Oti",
      hubOrigin: cleanHub,
      siteUrl: cleanSite || "https://eczab2b.com",
    });
    return {
      ...base,
      directEndpoint: cleanBridge || base.directEndpoint,
      runtime: runtime || "node-vps",
      protocol: cleanProto,
    };
  }
  const directEndpoint = cleanBridge || (cleanSite ? `${cleanSite}/api/public/gitmapp-bridge` : "");
  const effRuntime = runtime || (/supabase\.co\/functions\/v1/i.test(directEndpoint) ? "supabase-edge" : "custom-https");
  const asst = assistantName || "Uygulama Ajanı";
  const runtimeHint = effRuntime === "supabase-edge"
    ? "Çalışma ortamı: Supabase Edge (gitmapp-bridge + Ayarlar › Geliştirme · verify_jwt = false)."
    : "Çalışma ortamı: HTTPS V2 Uygulama Köprüsü.";
  const snippet = [
    `${agentName || "Uygulama"} · ${asst} | Gitmapp Uygulama Ajanı (${cleanProto})`,
    runtimeHint,
    `GITMAPP_AGENT_URL=${cleanHub}`,
    "GITMAPP_FLEET_TOKEN (veya GITMAPP_AGENT_KEY) sunucu ortam sırlarında saklanır. Anahtarı bu metne eklemeyin.",
    "",
    "Doğrudan V2 köprüsü",
    `Köprü ucu: ${directEndpoint || "(Köprü Ayarlarından HTTPS V2 uç noktasını tanımlayın)"}`,
    "X-Gitmapp-Agent-Id = gfa_<id>_<gizli> içindeki id. Her istekte gönderin.",
    "X-Gitmapp-Timestamp = Unix saniyesi (T). Kabul edilen sapma ±300 saniye.",
    "X-Gitmapp-Signature-V2 = HMAC-SHA256(K, T + '.' + ham UTF-8 JSON) → hex.",
    "İmzalanan gövdeyi tekrar serileştirmeyin. X-Gitmapp-Signature tek başına geçersizdir.",
    "H = SHA256(filo anahtarı) → hex. K = HMAC-SHA256(H, 'gitmapp-bridge-v1') → hex.",
    "Özel GITMAPP_BRIDGE_SECRET tanımlıysa merkez onu kullanır; aksi hâlde türetilmiş K doğrulanır.",
    "ping imzayı, protokolü ve çalışma ortamını doğrular. chat ve scan için merkez.komut=on gerekir.",
    "Yalnız salt okunur tarama (scan) desteklenir; değişiklik isteyen emirler HTTP 422 alır.",
    "",
    "Kuyruk ve telemetri",
    "POST /api/fleet/report (izle.sinyal=on, sıfır müşteri/KVKV verisi)",
    "GET /api/fleet/bridge/poll → en çok 10 bekleyen mesaj ve 10 onaylı emir",
    "POST /api/fleet/bridge/reply → {messageId} veya {orderId, status: 'tamam' | 'hata', reply, output?}",
    "Yanıtta HTTP 2xx ve ok=true teslimi doğrular.",
  ].join("\n");
  return {
    agentId,
    agentName: agentName || "Uygulama",
    assistantName: asst,
    siteUrl: cleanSite,
    directEndpoint,
    pollEndpoint: `${cleanHub}/api/fleet/bridge/poll`,
    replyEndpoint: `${cleanHub}/api/fleet/bridge/reply`,
    webhookSpec: "HTTPS POST JSON · X-Gitmapp-Agent-Id · X-Gitmapp-Timestamp · X-Gitmapp-Signature-V2 (HMAC-SHA256)",
    runtime: effRuntime,
    protocol: cleanProto,
    snippet,
  };
}

export function registerFleetBridge({
  db,
  route,
  need,
  fleet,
  core = null,
  dev = null,
  dotWorkspace = null,
  encKey = (s) => s,
  decKey = (s) => s,
  hubUrl = "",
  allowLocal = false,
  adminChatDot = null,
  now = () => new Date(),
  fetchImpl = (...a) => fetch(...a),
}) {
  const q = (sql) => db.prepare(sql);
  const jparse = (s, d) => { try { return s ? JSON.parse(s) : d; } catch { return d; } };
  const byOf = (user) => clip(user?.name || user?.email || "Yönetici", 80);

  // Additive schema on fleet_agents + conversation/orders tables
  const existingCols = new Set(q("PRAGMA table_info(fleet_agents)").all().map((c) => c.name));
  const addCols = [
    ["assistant_name", "TEXT DEFAULT ''"],
    ["bridge_url", "TEXT DEFAULT ''"],
    ["bridge_secret_enc", "TEXT DEFAULT ''"],
    ["bridge_mode", "TEXT DEFAULT 'hybrid'"],
    ["bridge_caps", "TEXT DEFAULT '[]'"],
    ["bridge_last_ok", "TEXT"],
    ["bridge_last_err", "TEXT"],
    ["bridge_protocol", "TEXT DEFAULT ''"],
    ["bridge_runtime", "TEXT DEFAULT ''"],
  ];
  for (const [col, def] of addCols) {
    if (!existingCols.has(col)) db.exec(`ALTER TABLE fleet_agents ADD COLUMN ${col} ${def}`);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS fleet_agent_messages(
      id TEXT PRIMARY KEY,
      agent_id TEXT NOT NULL,
      role TEXT NOT NULL,
      channel TEXT DEFAULT 'text',
      kind TEXT DEFAULT 'chat',
      text TEXT NOT NULL,
      payload_json TEXT DEFAULT '{}',
      status TEXT DEFAULT 'tamam',
      by TEXT DEFAULT '',
      created TEXT DEFAULT (datetime('now')),
      answered_at TEXT
    );
    CREATE INDEX IF NOT EXISTS fleet_agent_msg_idx ON fleet_agent_messages(agent_id, created);

    CREATE TABLE IF NOT EXISTS fleet_agent_orders(
      id TEXT PRIMARY KEY,
      agent_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      command_text TEXT NOT NULL,
      risk INTEGER DEFAULT 2,
      status TEXT DEFAULT 'onay_bekliyor',
      requires_approval INTEGER DEFAULT 1,
      payload_json TEXT DEFAULT '{}',
      result_text TEXT DEFAULT '',
      by TEXT DEFAULT '',
      approved_by TEXT DEFAULT '',
      created TEXT DEFAULT (datetime('now')),
      updated TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS fleet_agent_orders_idx ON fleet_agent_orders(agent_id, status, created);
  `);

  const safeCount = (sql, ...args) => { try { return Number(q(sql).get(...args)?.n || 0); } catch { return 0; } };
  const safeAll = (sql, ...args) => { try { return q(sql).all(...args) || []; } catch { return []; } };
  const hubOrigin = () => { try { return new URL(String(hubUrl || "https://api.gitmapp.com")).origin; } catch { return "https://api.gitmapp.com"; } };
  const logFleet = (agentId, kind, text) => {
    try {
      q("INSERT INTO fleet_events(agent_id,remote_id,created,kind,rule,text) VALUES(?,NULL,?,?,?,?)")
        .run(agentId, iso(now()), kind, "kopru", clip(text, 500));
    } catch {}
  };

  function agentRowOr404(id) {
    const a = q("SELECT * FROM fleet_agents WHERE id=?").get(String(id || ""));
    need(a, 404, "Sunucu ajanı bulunamadı.");
    return a;
  }

  function authAgentBearer(req) {
    const m = String(req?.headers?.authorization || "").match(/^Bearer (gfa_([a-z0-9]+)_[A-Za-z0-9_-]{20,})$/);
    need(m, 401, "Ajan anahtarı eksik");
    const a = q("SELECT * FROM fleet_agents WHERE id=?").get(m[2]);
    const ok = a && a.token_hash && !a.revoked && crypto.timingSafeEqual(Buffer.from(sha(m[1])), Buffer.from(a.token_hash));
    need(ok, 401, "Ajan anahtarı geçersiz ya da iptal edildi");
    fleet.requireBridgeCommand(a.id);
    return a;
  }

  const isEczaAgent = (a) => /eczab2b/i.test(String(a?.name || "")) || /^oti$/i.test(String(a?.assistantName ?? a?.assistant_name ?? "").trim());
  const isCrmAgent = (a) => /order\s*os\s*flow/i.test(String(a?.name || "")) || /^oti\s+crm$/i.test(String(a?.assistantName ?? a?.assistant_name ?? "").trim()) || /crm\.eczabirlik\.com/i.test(String(a?.siteUrl ?? a?.site_url ?? ""));

  function sanitizeBridgeView(row, det = null) {
    const app = jparse(row.app, null);
    const caps = jparse(row.bridge_caps, []);
    const bridgeUrl = row.bridge_url || "";
    const bridgeProtocol = row.bridge_protocol || (bridgeUrl ? "gitmapp-bridge/v2" : "");
    const bridgeRuntime = row.bridge_runtime || app?.runtime || (/supabase\.co\/functions\/v1/i.test(bridgeUrl) ? "supabase-edge" : "");
    return {
      id: row.id,
      name: row.name,
      assistantName: row.assistant_name || app?.assistant || (row.id === "yerel" ? "Git / Core" : "Ajan"),
      env: row.env || "canli",
      siteUrl: row.site_url || app?.url || "",
      bridgeUrl,
      hasBridgeUrl: !!bridgeUrl,
      hasBridgeSecret: !!row.bridge_secret_enc,
      bridgeMode: row.bridge_mode || "hybrid",
      bridgeCaps: Array.isArray(caps) ? caps : [],
      bridgeProtocol,
      bridgeRuntime,
      isAppAgent: row.id !== "yerel" && !!(row.assistant_name || bridgeUrl || row.bridge_protocol || app?.assistant),
      bridgeLastOk: row.bridge_last_ok || null,
      bridgeLastErr: row.bridge_last_err || null,
      online: det?.agent ? !!det.agent.online : !!(row.last_seen && !row.revoked),
      revoked: !!row.revoked,
      lastSeen: row.last_seen || null,
      counts: det?.agent?.counts || jparse(row.counts, {}),
      app,
      devProject: row.dev_project || null,
    };
  }

  function getAgentContext(agentId) {
    const row = q("SELECT * FROM fleet_agents WHERE id=?").get(String(agentId || ""));
    if (!row) return null;
    let det = null;
    try { det = fleet.detail(row.id); } catch {}
    const bv = sanitizeBridgeView(row, det);
    const pendingOrders = safeCount("SELECT COUNT(*) n FROM fleet_agent_orders WHERE agent_id=? AND status='onay_bekliyor'", row.id);
    const openFindings = (det?.agent?.open || []).slice(0, 8).map((f) => ({
      id: f.id, title: f.title, level: f.level, area: f.area, risk: f.risk
    }));
    const recentEvents = (det?.events || []).slice(0, 8).map((e) => ({
      kind: e.kind, text: e.text, created: e.created
    }));
    return {
      ...bv,
      openCount: Number(bv.counts?.open || openFindings.length || 0),
      pendingOrders,
      openFindings,
      recentEvents,
      dev: det?.dev ? { project: det.dev.project, sessionCount: det.dev.sessions?.length || 0 } : null,
    };
  }

  function normalizeOutputPayload(rawOut, fallbackKind = "report") {
    if (!rawOut || typeof rawOut !== "object") return null;
    const k = ["report", "presentation", "showcase"].includes(rawOut.kind) ? rawOut.kind : fallbackKind;
    return {
      id: clip(rawOut.id || ("out-" + rid(6)), 40),
      kind: k,
      title: clip(rawOut.title || "Canlı Yönetim Çıktısı", 120),
      subtitle: clip(rawOut.subtitle || "", 220),
      source: clip(rawOut.source || "canli_kopru", 40),
      generatedAt: rawOut.generatedAt || iso(now()),
      kpis: Array.isArray(rawOut.kpis) ? rawOut.kpis.slice(0, 6).map((x) => ({
        label: clip(x?.label || "", 40),
        value: clip(x?.value ?? "0", 40),
        tone: ["ok", "warn", "bad", "info"].includes(x?.tone) ? x.tone : "info",
      })) : [],
      sections: Array.isArray(rawOut.sections) ? rawOut.sections.slice(0, 5).map((s) => ({
        title: clip(s?.title || "Bölüm", 80),
        items: Array.isArray(s?.items) ? s.items.slice(0, 8).map((it) => ({
          title: clip(it?.title || "", 140),
          detail: clip(it?.detail || "", 240),
          badge: clip(it?.badge || "", 32),
          tone: ["ok", "warn", "bad", "info"].includes(it?.tone) ? it.tone : "info",
        })) : [],
      })) : [],
      slides: Array.isArray(rawOut.slides) ? rawOut.slides.slice(0, 8).map((sl) => ({
        title: clip(sl?.title || "Slayt", 100),
        subtitle: clip(sl?.subtitle || "", 160),
        bullets: Array.isArray(sl?.bullets) ? sl.bullets.slice(0, 6).map((b) => clip(b, 180)).filter(Boolean) : [],
        metric: sl?.metric && typeof sl.metric === "object"
          ? { label: clip(sl.metric.label || "", 40), value: clip(sl.metric.value ?? "", 40) }
          : null,
      })) : [],
      charts: Array.isArray(rawOut.charts) ? rawOut.charts.slice(0, 3).map((ch) => ({
        title: clip(ch?.title || "Gösterim", 80),
        bars: Array.isArray(ch?.bars) ? ch.bars.slice(0, 8).map((b) => ({
          label: clip(b?.label || "", 40),
          value: Number(b?.value) || 0,
          max: Math.max(1, Number(b?.max) || 10),
          tone: ["ok", "warn", "bad", "info"].includes(b?.tone) ? b.tone : "info",
        })) : [],
      })) : [],
      warnings: Array.isArray(rawOut.warnings) ? rawOut.warnings.slice(0, 4).map((w) => clip(w, 240)).filter(Boolean) : [],
    };
  }

  function buildExecutiveOutput({ kind = "report", fleetAgentId = "", topic = "" } = {}) {
    const cleanKind = ["report", "presentation", "showcase"].includes(kind) ? kind : "report";
    const stamp = iso(now());

    if (fleetAgentId) {
      const ctx = getAgentContext(fleetAgentId);
      need(ctx, 404, "Sunucu ajanı bulunamadı.");
      const asst = ctx.assistantName || "Ajan";
      const warnings = [];
      if (!ctx.online) {
        warnings.push(`${ctx.name} sunucusu şu an merkeze canlı kalp atışı göndermiyor; gösterilen bulgular en son kayıtlı telemetriye dayanır.`);
      }
      if (!ctx.hasBridgeUrl) {
        warnings.push(`${asst} için doğrudan HTTPS köprüsü tanımlı değil; yazdığın mesajlar/onaylı emirler kuyruğa alınır ve ajan gfa_... anahtarıyla çekebilir.`);
      }
      const orderRows = safeAll("SELECT title, status, created, result_text FROM fleet_agent_orders WHERE agent_id=? ORDER BY created DESC LIMIT 5", ctx.id);
      const openFindings = ctx.openFindings || [];
      const kpis = [
        { label: "Ajan / Asistan", value: `${ctx.name} · ${asst}`, tone: "info" },
        { label: "Bağlantı", value: ctx.hasBridgeUrl && ctx.bridgeLastOk ? "Canlı Köprü" : ctx.online ? "Sinyal Çevrimiçi" : "Beklemede", tone: ctx.online || ctx.bridgeLastOk ? "ok" : "warn" },
        { label: "Açık Bulgu", value: String(ctx.openCount || 0), tone: (ctx.openCount || 0) > 0 ? "warn" : "ok" },
        { label: "Bekleyen Emir", value: String(ctx.pendingOrders || 0), tone: (ctx.pendingOrders || 0) > 0 ? "warn" : "info" },
      ];
      const sections = [
        {
          title: `${ctx.name} (${asst}) Operasyon & Bulgu Özeti`,
          items: openFindings.length
            ? openFindings.map((f) => ({ title: f.title, detail: `${f.area} · Risk: ${f.risk}`, badge: f.level || "orta", tone: f.level === "yuksek" ? "bad" : "warn" }))
            : [{ title: "Açık kritik bulgu yok", detail: ctx.lastSeen ? `Son sinyal: ${ctx.lastSeen}` : "İlk sinyal bekleniyor", badge: "Temiz", tone: "ok" }],
        },
        {
          title: "Son Emirler & Karar Akışı",
          items: orderRows.length
            ? orderRows.map((o) => ({ title: o.title, detail: o.result_text || o.created, badge: o.status, tone: o.status === "tamam" ? "ok" : o.status === "onay_bekliyor" ? "warn" : "info" }))
            : [{ title: "Henüz emir kaydı yok", detail: `${asst}'ye emir vererek onay akışını başlatabilirsin.`, badge: "Hazır", tone: "info" }],
        },
      ];
      const slides = [
        {
          title: `${ctx.name} · ${asst} Yönetici Özeti`,
          subtitle: topic ? clip(topic, 120) : "Sunucu sağlığı, olaylar ve canlı köprü durumu",
          bullets: [
            `Canlı adres: ${ctx.siteUrl || "Tanımlanmadı"}`,
            `Asistan: ${asst} · Köprü kipi: ${ctx.bridgeMode}`,
            `Açık bulgu: ${ctx.openCount || 0} · Bekleyen emir: ${ctx.pendingOrders || 0}`,
          ],
          metric: { label: "Durum", value: ctx.online ? "Çevrimiçi" : "Kurulumda" },
        },
        {
          title: "Bulgular ve Olay Akışı",
          subtitle: `${ctx.recentEvents.length} son olay incelendi`,
          bullets: ctx.recentEvents.slice(0, 4).map((e) => `[${e.kind}] ${e.text}`).concat(ctx.recentEvents.length ? [] : ["Henüz olay akışı kaydedilmedi; sinyal ya da köprü testi çalıştırın."]),
          metric: { label: "Açık Bulgu", value: String(ctx.openCount || 0) },
        },
        {
          title: "Geliştirme ve Yetki Durumu",
          subtitle: ctx.dev?.project ? `Bağlı depo: ${ctx.dev.project.repo}` : "Kod Ajanı deposu bağlı değil",
          bullets: [
            ctx.dev?.project ? `${ctx.dev.sessionCount} aktif geliştirme oturumu` : "Filo › Geliştirme sekmesinden depo bağlanabilir",
            "Riskli komutlar her zaman merkez İnsan Onayı kalkanından geçer",
          ],
          metric: { label: "Geliştirme", value: String(ctx.dev?.sessionCount || 0) },
        },
      ];
      const maxVal = Math.max(5, ctx.openCount || 0, ctx.pendingOrders || 0, ctx.recentEvents.length || 0);
      const charts = [
        {
          title: `${ctx.name} Operasyon Göstergeleri`,
          bars: [
            { label: "Açık Bulgu", value: ctx.openCount || 0, max: maxVal, tone: (ctx.openCount || 0) > 0 ? "warn" : "ok" },
            { label: "Son Olaylar", value: ctx.recentEvents.length || 0, max: maxVal, tone: "info" },
            { label: "Bekleyen Emir", value: ctx.pendingOrders || 0, max: maxVal, tone: (ctx.pendingOrders || 0) > 0 ? "warn" : "ok" },
          ],
        },
      ];
      return {
        id: "out-" + rid(6),
        kind: cleanKind,
        title: `${ctx.name} (${asst}) · ${cleanKind === "presentation" ? "Yönetim Sunumu" : cleanKind === "showcase" ? "Canlı Gösterim" : "Durum Raporu"}`,
        subtitle: topic ? clip(topic, 140) : `Üretim zamanı: ${stamp}`,
        source: ctx.hasBridgeUrl && ctx.bridgeLastOk ? "canli_kopru" : "telemetri",
        generatedAt: stamp,
        kpis,
        sections,
        slides,
        charts,
        warnings,
      };
    }

    // Gitmapp Merkez Rapor / Sunum / Gösterim
    const usersCount = safeCount("SELECT COUNT(*) n FROM users");
    const appsCount = safeCount("SELECT COUNT(*) n FROM apps");
    const fleetCount = safeCount("SELECT COUNT(*) n FROM fleet_agents WHERE revoked=0");
    const fleetList = fleet.list();
    const pendingOrders = safeCount("SELECT COUNT(*) n FROM fleet_agent_orders WHERE status='onay_bekliyor'");
    const personalAgentsCount = safeCount("SELECT COUNT(*) n FROM dot_agents WHERE active=1");
    const openFindings = Number(fleetList?.totals?.open || 0);
    const highFindings = Number(fleetList?.totals?.high || 0);
    const coreOpen = core ? (core.state()?.open || []).slice(0, 6) : [];

    const kpis = [
      { label: "Aktif Kullanıcı", value: String(usersCount), tone: "info" },
      { label: "Projeler", value: String(appsCount), tone: "info" },
      { label: "Kişisel Ajan", value: String(personalAgentsCount), tone: "ok" },
      { label: "Sunucu Filosu", value: `${fleetList?.totals?.online || 0} / ${fleetCount}`, tone: "ok" },
      { label: "Açık Bulgu", value: String(openFindings), tone: highFindings > 0 ? "bad" : openFindings > 0 ? "warn" : "ok" },
      { label: "Bekleyen Emir", value: String(pendingOrders), tone: pendingOrders > 0 ? "warn" : "ok" },
    ];
    const sections = [
      {
        title: "Gitmapp Sunucu Filosu & Şirket Ajanları",
        items: (fleetList?.agents || []).slice(0, 8).map((a) => ({
          title: `${a.name}${a.app?.assistant ? " (" + a.app.assistant + ")" : ""}`,
          detail: `${a.env} · Açık bulgu: ${a.counts?.open || 0} · Son sinyal: ${a.lastSeen || "henüz yok"}`,
          badge: a.online ? "Çevrimiçi" : "Beklemede",
          tone: a.online ? "ok" : "warn",
        })),
      },
      {
        title: "Core Agent Öncelikli Bulgular",
        items: coreOpen.length
          ? coreOpen.map((f) => ({ title: f.title, detail: f.detail || f.area, badge: f.level || "orta", tone: f.level === "yuksek" ? "bad" : "warn" }))
          : [{ title: "Core Agent açık kritik bulgu bildirmedi", detail: "Tüm yerel denetimler normal", badge: "Normal", tone: "ok" }],
      },
    ];
    const slides = [
      {
        title: "Gitmapp Yönetim Özeti",
        subtitle: topic ? clip(topic, 120) : "Platform geneli canlı durum, kullanıcılar ve ajan filosu",
        bullets: [
          `Kayıtlı kullanıcı: ${usersCount} · Proje sayısı: ${appsCount}`,
          `Aktif kişisel ajan: ${personalAgentsCount}`,
          `Bağlı sunucu filosu: ${fleetList?.totals?.online || 0} çevrimiçi / ${fleetCount} toplam`,
        ],
        metric: { label: "Toplam Proje", value: String(appsCount) },
      },
      {
        title: "Filo & Şirket Sunucuları Koordinasyonu",
        subtitle: "EczaB2B · Oti ve şirket sunucuları",
        bullets: (fleetList?.agents || []).slice(0, 4).map((a) => `${a.name}: ${a.online ? "Çevrimiçi" : "Beklemede"} (${a.counts?.open || 0} bulgu)`),
        metric: { label: "7 Gün Düzeltme", value: String(fleetList?.totals?.fixes7 || 0) },
      },
      {
        title: "Güvenlik ve İnsan Onayı",
        subtitle: "Riskli işlemler için kilitli denetim",
        bullets: [
          `Onay bekleyen uzak sunucu emri: ${pendingOrders}`,
          `Toplam açık filo bulgusu: ${openFindings} (${highFindings} yüksek öncelik)`,
          "Yayın, veritabanı ve özel emirler insan onayıyla yürütülür",
        ],
        metric: { label: "Bekleyen Emir", value: String(pendingOrders) },
      },
    ];
    const maxChart = Math.max(5, usersCount, appsCount, personalAgentsCount, fleetCount, openFindings);
    const charts = [
      {
        title: "Platform Dağılımı (Canlı Veritabanı)",
        bars: [
          { label: "Kullanıcılar", value: usersCount, max: maxChart, tone: "info" },
          { label: "Projeler", value: appsCount, max: maxChart, tone: "ok" },
          { label: "Kişisel Ajanlar", value: personalAgentsCount, max: maxChart, tone: "ok" },
          { label: "Sunucu Ajanları", value: fleetCount, max: maxChart, tone: "info" },
          { label: "Açık Bulgular", value: openFindings, max: maxChart, tone: openFindings > 0 ? "warn" : "ok" },
        ],
      },
    ];
    return {
      id: "out-" + rid(6),
      kind: cleanKind,
      title: `Gitmapp Merkez · ${cleanKind === "presentation" ? "Yönetici Sunumu" : cleanKind === "showcase" ? "Canlı Sistem Gösterimi" : "Operasyon Raporu"}`,
      subtitle: topic ? clip(topic, 140) : `Canlı veritabanı anlık görüntüsü (${stamp})`,
      source: "merkez_veritabani",
      generatedAt: stamp,
      kpis,
      sections,
      slides,
      charts,
      warnings: [],
    };
  }

  async function callDirectBridge(row, bodyObj) {
    if (!row.bridge_url) return { ok: false, error: "Doğrudan köprü URL'si ayarlı değil." };
    const safeCheck = await assertSafeBridgeTarget(row.bridge_url, { allowLocal });
    if (!safeCheck.ok) return { ok: false, retryable: safeCheck.retryable === true, error: safeCheck.error };
    const explicitSecret = row.bridge_secret_enc ? decKey(row.bridge_secret_enc) : "";
    const secret = explicitSecret || deriveFleetBridgeSecret(row.token_hash);
    const payloadStr = JSON.stringify(bodyObj);
    const ts = String(Math.floor(now().getTime() / 1000));
    const sig = signBridgePayload(secret, payloadStr);
    const sigV2 = secret ? signBridgePayload(secret, `${ts}.${payloadStr}`) : "";
    const started = Date.now();
    try {
      const resp = await fetchImpl(safeCheck.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Gitmapp-Agent-Id": row.id,
          "X-Gitmapp-Timestamp": ts,
          ...(sig ? { "X-Gitmapp-Signature": sig, "X-Gitmapp-Signature-V2": sigV2 } : {}),
        },
        body: payloadStr,
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      });
      const text = await resp.text().catch(() => "");
      let json = null;
      try { json = text ? JSON.parse(text) : null; } catch {}
      const stamp = iso(now());
      if (!resp.ok) {
        const err = `Uzak ajan HTTP ${resp.status} döndü${json?.error ? ": " + clip(json.error, 140) : ""}`;
        q("UPDATE fleet_agents SET bridge_last_err=? WHERE id=?").run(err, row.id);
        return { ok: false, status: resp.status, latencyMs: Date.now() - started, error: err };
      }
      q("UPDATE fleet_agents SET bridge_last_ok=?, bridge_last_err=NULL, last_seen=COALESCE(last_seen,?) WHERE id=?").run(stamp, stamp, row.id);
      return { ok: true, status: resp.status, latencyMs: Date.now() - started, data: json || { ok: true, reply: clip(text, 600) } };
    } catch (e) {
      const err = `Uzak köprüye ulaşılamadı: ${clip(e?.message || "bağlantı hatası", 140)}`;
      q("UPDATE fleet_agents SET bridge_last_err=? WHERE id=?").run(err, row.id);
      return { ok: false, retryable: true, latencyMs: Date.now() - started, error: err };
    }
  }

  // ==================== YÖNETİCİ KOMUTA MERKEZİ & UYGULAMA AJANLARI UÇLARI ====================

  route("GET", "/api/admin/command-center/overview", () => {
    const fl = fleet.list();
    const agents = q("SELECT * FROM fleet_agents ORDER BY (id='yerel') DESC, revoked, name").all().map((row) => {
      const match = fl.agents.find((x) => x.id === row.id);
      return { ...sanitizeBridgeView(row, match ? { agent: match } : null), online: match ? match.online : false };
    });
    const ecza = agents.find(isEczaAgent);
    const crm = agents.find(isCrmAgent);
    return {
      stats: {
        users: safeCount("SELECT COUNT(*) n FROM users"),
        apps: safeCount("SELECT COUNT(*) n FROM apps"),
        personalAgents: safeCount("SELECT COUNT(*) n FROM dot_agents WHERE active=1"),
        fleetAgents: agents.filter((a) => !a.revoked).length,
        fleetOnline: agents.filter((a) => a.online && !a.revoked).length,
        pendingOrders: safeCount("SELECT COUNT(*) n FROM fleet_agent_orders WHERE status='onay_bekliyor'"),
      },
      fleetAgents: agents,
      defaultOutput: buildExecutiveOutput({ kind: "report" }),
      eczaAgentId: ecza?.id || "",
      crmAgentId: crm?.id || "",
      presets: Object.values(APP_AGENT_PRESETS),
    };
  });

  route("POST", "/api/admin/command-center/output", ({ body }) => {
    const kind = ["report", "presentation", "showcase"].includes(body?.kind) ? body.kind : "report";
    const fleetAgentId = String(body?.fleetAgentId || "").trim();
    const topic = clip(body?.topic || "", 200);
    return { ok: true, output: buildExecutiveOutput({ kind, fleetAgentId, topic }) };
  });

  function grantDefaultAppPermissions(agentId, actorName) {
    for (const [cap, mode, lim] of [
      ["izle.sinyal", "on", null],
      ["izle.ekran", "on", null],
      ["merkez.komut", "on", null],
      ["gelistir.oturum", "on", 20],
      ["yayin.kod", "ask", null],
      ["yayin.veritabani", "ask", null],
      ["yayin.hassas", "ask", null],
    ]) {
      try {
        q("INSERT OR IGNORE INTO fleet_grants(agent_id,cap,mode,lim,by) VALUES(?,?,?,?,?)")
          .run(agentId, cap, mode, lim, actorName);
      } catch {}
    }
  }

  function setupBuiltinPreset(presetKey, user) {
    const preset = APP_AGENT_PRESETS[presetKey];
    need(preset && preset.id !== "custom", 404, "Bilinmeyen Uygulama Ajanı ön ayarı.");
    const devProj = preset.repoPattern
      ? (dev?.projects?.().find((p) => String(p.repo || "").toLowerCase().includes(preset.repoPattern))?.id || null)
      : null;
    const existing = presetKey === "eczab2b"
      ? q("SELECT * FROM fleet_agents WHERE LOWER(name) LIKE '%eczab2b%' OR LOWER(TRIM(assistant_name))='oti' ORDER BY created DESC LIMIT 1").get()
      : q("SELECT * FROM fleet_agents WHERE LOWER(name) LIKE '%order os flow%' OR LOWER(TRIM(assistant_name))='oti crm' OR LOWER(site_url) LIKE '%crm.eczabirlik.com%' ORDER BY created DESC LIMIT 1").get();

    if (existing) {
      q(`UPDATE fleet_agents
         SET assistant_name=COALESCE(NULLIF(assistant_name,''),?),
             site_url=COALESCE(NULLIF(site_url,''),?),
             bridge_url=COALESCE(NULLIF(bridge_url,''),?),
             bridge_protocol=COALESCE(NULLIF(bridge_protocol,''),?),
             bridge_runtime=COALESCE(NULLIF(bridge_runtime,''),?),
             bridge_caps=CASE WHEN COALESCE(bridge_caps,'') IN ('','[]') THEN ? ELSE bridge_caps END,
             dev_project=COALESCE(NULLIF(dev_project,''),?)
         WHERE id=?`)
        .run(
          preset.assistantName,
          preset.siteUrl,
          preset.bridgeUrl,
          preset.protocol,
          preset.runtime,
          JSON.stringify(preset.caps),
          devProj,
          existing.id,
        );
      const fresh = agentRowOr404(existing.id);
      const bv = sanitizeBridgeView(fresh);
      return {
        ok: true,
        created: false,
        preset: presetKey,
        agent: bv,
        connectorGuide: buildAppConnectorGuide({
          agentId: fresh.id,
          agentName: fresh.name,
          assistantName: bv.assistantName,
          hubOrigin: hubOrigin(),
          siteUrl: bv.siteUrl,
          bridgeUrl: bv.bridgeUrl,
          runtime: bv.bridgeRuntime,
          protocol: bv.bridgeProtocol,
        }),
      };
    }

    const id = crypto.randomBytes(6).toString("hex");
    const token = `gfa_${id}_${crypto.randomBytes(24).toString("base64url")}`;
    const appMeta = {
      name: preset.name,
      url: preset.siteUrl,
      assistant: preset.assistantName,
      runtime: preset.runtime,
      stack: preset.stack,
      version: preset.env,
      features: preset.features,
    };
    q(`INSERT INTO fleet_agents(id,name,env,token_hash,site_url,assistant_name,bridge_url,bridge_mode,bridge_caps,bridge_protocol,bridge_runtime,dev_project,app,note)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(
        id,
        preset.name,
        preset.env,
        sha(token),
        preset.siteUrl,
        preset.assistantName,
        preset.bridgeUrl,
        "hybrid",
        JSON.stringify(preset.caps),
        preset.protocol,
        preset.runtime,
        devProj,
        JSON.stringify(appMeta),
        `Hazır kurulum (${byOf(user)})`,
      );
    grantDefaultAppPermissions(id, byOf(user));
    logFleet(id, "ayar", `${preset.label} uygulama ajanı köprüsü hazırlandı — ${byOf(user)}`);
    const row = agentRowOr404(id);
    const bv = sanitizeBridgeView(row);
    const encodePayload = Buffer.from(JSON.stringify({ hub: hubOrigin(), token, name: preset.name })).toString("base64url");
    return {
      ok: true,
      created: true,
      preset: presetKey,
      agent: bv,
      token,
      code: encodePayload,
      hub: hubOrigin(),
      connectorGuide: buildAppConnectorGuide({
        agentId: id,
        agentName: preset.name,
        assistantName: preset.assistantName,
        hubOrigin: hubOrigin(),
        siteUrl: preset.siteUrl,
        bridgeUrl: preset.bridgeUrl,
        runtime: preset.runtime,
        protocol: preset.protocol,
      }),
    };
  }

  route("GET", "/api/admin/fleet/presets", () => ({
    ok: true,
    presets: Object.values(APP_AGENT_PRESETS),
  }));

  // 1-Tık EczaB2B · Oti Hazır Uygulama Ajanı Kurulumu (idempotent, senkron test uyumlu)
  route("POST", "/api/admin/fleet/presets/eczab2b", ({ user }) => setupBuiltinPreset("eczab2b", user));

  route("POST", "/api/admin/fleet/presets/:preset", async ({ params, body, user }) => {
    const presetKey = String(params.preset || "").trim().toLowerCase();
    if (presetKey === "eczab2b" || presetKey === "order-os-flow") {
      return setupBuiltinPreset(presetKey, user);
    }
    need(presetKey === "custom", 404, "Bilinmeyen Uygulama Ajanı ön ayarı.");

    const name = clip(body?.name || "", 80);
    need(name.length >= 2, 400, "Uygulama veya sunucu adı en az 2 karakter olmalı.");
    const assistantName = clip(body?.assistantName || APP_AGENT_PRESETS.custom.assistantName, 48) || APP_AGENT_PRESETS.custom.assistantName;
    const env = ["canli", "musteri", "test"].includes(body?.env) ? body.env : "canli";
    const runtime = ["node-vps", "supabase-edge", "custom-https"].includes(body?.runtime)
      ? body.runtime
      : (clip(body?.runtime || "custom-https", 40) || "custom-https");
    const rawSiteUrl = String(body?.siteUrl || "").trim();
    let siteUrlVal = "";
    if (rawSiteUrl) {
      const siteCheck = validateBridgeUrl(rawSiteUrl, { allowLocal });
      need(siteCheck.ok, 400, siteCheck.error);
      siteUrlVal = siteCheck.url;
    }
    let bridgeUrlVal = "";
    if (String(body?.bridgeUrl || "").trim()) {
      const resUrl = await assertSafeBridgeTarget(body.bridgeUrl, { allowLocal });
      need(resUrl.ok, 400, resUrl.error);
      bridgeUrlVal = resUrl.url;
    }
    const bridgeMode = ["direct", "poll", "hybrid"].includes(body?.bridgeMode) ? body.bridgeMode : "hybrid";
    const bridgeProtocol = clip(body?.bridgeProtocol || "gitmapp-bridge/v2", 40) || "gitmapp-bridge/v2";
    const caps = Array.isArray(body?.bridgeCaps) && body.bridgeCaps.length
      ? body.bridgeCaps.slice(0, 20).map((c) => clip(c, 40)).filter(Boolean)
      : [...APP_AGENT_PRESETS.custom.caps];
    const secretEnc = typeof body?.bridgeSecret === "string" && body.bridgeSecret.trim()
      ? encKey(body.bridgeSecret.trim().slice(0, 256))
      : "";
    const devProj = body?.devProject ? clip(body.devProject, 80) : null;

    const id = crypto.randomBytes(6).toString("hex");
    const token = `gfa_${id}_${crypto.randomBytes(24).toString("base64url")}`;
    const appMeta = {
      name,
      url: siteUrlVal,
      assistant: assistantName,
      runtime,
      stack: clip(body?.stack || (runtime === "supabase-edge" ? "Supabase Edge · V2" : "HTTPS · Gitmapp Bridge V2"), 80),
      version: env,
      features: APP_AGENT_PRESETS.custom.features,
    };
    q(`INSERT INTO fleet_agents(id,name,env,token_hash,site_url,assistant_name,bridge_url,bridge_secret_enc,bridge_mode,bridge_caps,bridge_protocol,bridge_runtime,dev_project,app,note)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(
        id,
        name,
        env,
        sha(token),
        siteUrlVal || null,
        assistantName,
        bridgeUrlVal,
        secretEnc,
        bridgeMode,
        JSON.stringify(caps),
        bridgeProtocol,
        runtime,
        devProj,
        JSON.stringify(appMeta),
        `Özel uygulama ajanı (${byOf(user)})`,
      );
    grantDefaultAppPermissions(id, byOf(user));
    logFleet(id, "ayar", `${name} · ${assistantName} uygulama ajanı eklendi — ${byOf(user)}`);
    const row = agentRowOr404(id);
    const bv = sanitizeBridgeView(row);
    const encodePayload = Buffer.from(JSON.stringify({ hub: hubOrigin(), token, name })).toString("base64url");
    return {
      ok: true,
      created: true,
      preset: "custom",
      agent: bv,
      token,
      code: encodePayload,
      hub: hubOrigin(),
      connectorGuide: buildAppConnectorGuide({
        agentId: id,
        agentName: name,
        assistantName,
        hubOrigin: hubOrigin(),
        siteUrl: siteUrlVal,
        bridgeUrl: bridgeUrlVal,
        runtime,
        protocol: bridgeProtocol,
      }),
    };
  });

  route("PUT", "/api/admin/fleet/agents/:id/bridge", async ({ params, body, user }) => {
    const a = agentRowOr404(params.id);
    const assistantName = body?.assistantName !== undefined ? clip(body.assistantName, 48) : (a.assistant_name || "");
    const siteUrlVal = body?.siteUrl !== undefined ? String(body.siteUrl || "").trim() : (a.site_url || "");
    if (siteUrlVal) {
      const siteCheck = validateBridgeUrl(siteUrlVal, { allowLocal });
      need(siteCheck.ok, 400, siteCheck.error);
    }
    let bridgeUrlVal = a.bridge_url || "";
    if (body?.bridgeUrl !== undefined) {
      const resUrl = await assertSafeBridgeTarget(body.bridgeUrl, { allowLocal });
      need(resUrl.ok, 400, resUrl.error);
      bridgeUrlVal = resUrl.url;
    }
    const bridgeMode = ["direct", "poll", "hybrid"].includes(body?.bridgeMode) ? body.bridgeMode : (a.bridge_mode || "hybrid");
    const bridgeCaps = Array.isArray(body?.bridgeCaps)
      ? body.bridgeCaps.slice(0, 20).map((c) => clip(c, 40)).filter(Boolean)
      : jparse(a.bridge_caps, []);
    const bridgeRuntime = body?.bridgeRuntime !== undefined ? clip(body.bridgeRuntime, 40) : (a.bridge_runtime || "");
    const bridgeProtocol = body?.bridgeProtocol !== undefined ? clip(body.bridgeProtocol, 40) : (a.bridge_protocol || (bridgeUrlVal ? "gitmapp-bridge/v2" : ""));
    let secretEnc = a.bridge_secret_enc || "";
    if (body?.clearSecret === true) secretEnc = "";
    else if (typeof body?.bridgeSecret === "string" && body.bridgeSecret.trim()) {
      secretEnc = encKey(body.bridgeSecret.trim().slice(0, 256));
    }

    q(`UPDATE fleet_agents SET assistant_name=?, site_url=?, bridge_url=?, bridge_secret_enc=?, bridge_mode=?, bridge_caps=?, bridge_runtime=?, bridge_protocol=? WHERE id=?`)
      .run(assistantName, siteUrlVal || null, bridgeUrlVal, secretEnc, bridgeMode, JSON.stringify(bridgeCaps), bridgeRuntime, bridgeProtocol, a.id);
    logFleet(a.id, "ayar", `Köprü ayarları güncellendi (${bridgeMode}${bridgeUrlVal ? " · doğrudan uç tanımlı" : ""}) — ${byOf(user)}`);

    const fresh = agentRowOr404(a.id);
    const bv = sanitizeBridgeView(fresh);
    return {
      ok: true,
      agent: bv,
      connectorGuide: buildAppConnectorGuide({
        agentId: fresh.id,
        agentName: fresh.name,
        assistantName: bv.assistantName,
        hubOrigin: hubOrigin(),
        siteUrl: bv.siteUrl,
        bridgeUrl: bv.bridgeUrl,
        runtime: bv.bridgeRuntime,
        protocol: bv.bridgeProtocol,
      }),
    };
  });

  route("POST", "/api/admin/fleet/agents/:id/bridge/test", async ({ params }) => {
    const a = agentRowOr404(params.id);
    need(a.bridge_url, 400, "Önce bu sunucu ajanı için Doğrudan Köprü URL'si kaydedin (veya gfa_ anahtarıyla poll döngüsünü çalıştırın).");
    const pingRes = await callDirectBridge(a, {
      type: "ping",
      agentId: a.id,
      assistantName: a.assistant_name || "Uygulama Ajanı",
      hub: hubOrigin(),
      at: new Date().toISOString(),
    });
    if (pingRes.ok && pingRes.data && typeof pingRes.data === "object") {
      const d = pingRes.data;
      const proto = clip(d.protocol || "", 40);
      const rt = clip(d.runtime || "", 40);
      const asst = clip(d.assistant || d.assistantName || "", 48);
      const caps = Array.isArray(d.caps) ? d.caps.slice(0, 20).map((c) => clip(c, 40)).filter(Boolean) : null;
      if (proto || rt || asst || caps) {
        q(`UPDATE fleet_agents
           SET bridge_protocol=COALESCE(NULLIF(?,''), bridge_protocol),
               bridge_runtime=COALESCE(NULLIF(?,''), bridge_runtime),
               assistant_name=COALESCE(NULLIF(assistant_name,''), ?),
               bridge_caps=COALESCE(?, bridge_caps)
           WHERE id=?`)
          .run(proto, rt, asst, caps ? JSON.stringify(caps) : null, a.id);
      }
    }
    const fresh = agentRowOr404(a.id);
    return { ...pingRes, agent: sanitizeBridgeView(fresh) };
  });

  route("GET", "/api/admin/fleet/agents/:id/conversation", ({ params }) => {
    const a = agentRowOr404(params.id);
    let det = null;
    try { det = fleet.detail(a.id); } catch {}
    const messages = q("SELECT id, role, channel, kind, text, payload_json, status, by, created, answered_at FROM fleet_agent_messages WHERE agent_id=? ORDER BY rowid ASC LIMIT 120")
      .all(a.id)
      .map((m) => ({ ...m, payload: jparse(m.payload_json, {}) }));
    const orders = q("SELECT id, kind, title, command_text, risk, status, requires_approval, payload_json, result_text, by, approved_by, created, updated FROM fleet_agent_orders WHERE agent_id=? ORDER BY rowid DESC LIMIT 40")
      .all(a.id)
      .map((o) => ({ ...o, requiresApproval: !!o.requires_approval, payload: jparse(o.payload_json, {}) }));
    const bv = sanitizeBridgeView(a, det);
    return {
      agent: bv,
      detail: det,
      messages,
      orders,
      connectorGuide: buildAppConnectorGuide({
        agentId: a.id,
        agentName: a.name,
        assistantName: bv.assistantName,
        hubOrigin: hubOrigin(),
        siteUrl: bv.siteUrl,
        bridgeUrl: bv.bridgeUrl,
        runtime: bv.bridgeRuntime,
        protocol: bv.bridgeProtocol,
      }),
      latestOutput: buildExecutiveOutput({ kind: "report", fleetAgentId: a.id }),
    };
  });

  route("POST", "/api/admin/fleet/agents/:id/chat", async ({ params, body, user }) => {
    const a = agentRowOr404(params.id);
    const text = clip(body?.text || "", 4000);
    need(text.length >= 1, 400, "Konuşma mesajı boş olamaz.");
    const channel = body?.channel === "voice" ? "voice" : "text";
    const requestedKind = ["report", "presentation", "showcase", "chat"].includes(body?.requestedOutput) ? body.requestedOutput : "chat";
    const by = byOf(user);
    const msgId = "FM" + rid(8);
    const stamp = iso(now());

    q("INSERT INTO fleet_agent_messages(id,agent_id,role,channel,kind,text,status,by,created) VALUES(?,?,?,?,?,?,?,?,?)")
      .run(msgId, a.id, "user", channel, requestedKind, text, a.bridge_url && a.bridge_mode !== "poll" ? "gonderiliyor" : "ajan_bekliyor", by, stamp);

    const inferOutKind = /sunum|slayt/i.test(text) ? "presentation" : /gösterim|grafik|pano|ekran/i.test(text) ? "showcase" : /rapor|özet|ozet|durum|sipariş|siparis|stok/i.test(text) ? "report" : "";
    const outKind = requestedKind !== "chat" ? requestedKind : inferOutKind;

    let replyText = "";
    let outPayload = null;
    let mode = "telemetri_kuyruk";
    let bridgeError = "";
    let orderProposal = null;

    if (a.bridge_url && a.bridge_mode !== "poll") {
      const direct = await callDirectBridge(a, {
        type: "chat",
        messageId: msgId,
        agentId: a.id,
        assistantName: a.assistant_name || "Uygulama Ajanı",
        message: text,
        channel,
        requestedOutput: outKind || "chat",
        admin: by,
      });
      if (direct.ok && direct.data && (direct.data.reply || direct.data.text)) {
        mode = "canli_kopru";
        replyText = clip(direct.data.reply || direct.data.text, 3600);
        outPayload = normalizeOutputPayload(
          direct.data.output || direct.data.report || direct.data.presentation || direct.data.showcase,
          outKind || "report"
        );
        if (direct.data.orderProposal && typeof direct.data.orderProposal === "object") {
          const oid = "FO" + rid(8);
          const ot = clip(direct.data.orderProposal.title || "Önerilen Sunucu Emri", 120);
          const oc = clip(direct.data.orderProposal.command || ot, 1000);
          q("INSERT INTO fleet_agent_orders(id,agent_id,kind,title,command_text,risk,status,requires_approval,by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?)")
            .run(oid, a.id, "custom", ot, oc, 3, "onay_bekliyor", 1, a.assistant_name || a.name, stamp, stamp);
          orderProposal = { id: oid, title: ot, command: oc, status: "onay_bekliyor" };
        }
        q("UPDATE fleet_agent_messages SET status='tamam', answered_at=? WHERE id=?").run(stamp, msgId);
      } else {
        bridgeError = direct.error || "Uzak köprü yanıt vermedi.";
        q("UPDATE fleet_agent_messages SET status='ajan_bekliyor' WHERE id=?").run(msgId);
      }
    }

    if (!replyText) {
      // Dürüst telemetri yanıtı + isteğe bağlı AI özeti + kuyruğa alım
      const ctx = getAgentContext(a.id);
      const fallbackOutput = outKind ? buildExecutiveOutput({ kind: outKind, fleetAgentId: a.id, topic: text }) : null;
      outPayload = fallbackOutput;
      const facts = [
        `${a.name} (${ctx?.assistantName || "Ajan"}) için kaydedilen en son durum: ${ctx?.online ? "Sinyal çevrimiçi" : "Uzak ajan bağlantısı/sinyali bekleniyor"}.`,
        `Açık bulgu: ${ctx?.openCount || 0} · Bekleyen emir: ${ctx?.pendingOrders || 0}.`,
        bridgeError ? `Köprü notu: ${bridgeError}.` : "Mesajınız sunucu ajan kuyruğuna (ajan_bekliyor) alındı; ajan bir sonraki poll çağrısında doğrudan yanıt verecektir.",
      ].join(" ");
      replyText = facts;
      if (typeof adminChatDot === "function" && process.env.NODE_ENV !== "test") {
        // Not calling external LLM inside unit tests unless desired; telemetry facts stay primary & truthful
      }
    }

    const repId = "FM" + rid(8);
    q("INSERT INTO fleet_agent_messages(id,agent_id,role,channel,kind,text,payload_json,status,by,created) VALUES(?,?,?,?,?,?,?,?,?,?)")
      .run(repId, a.id, "assistant", channel, outPayload ? outPayload.kind : "chat", replyText, JSON.stringify(outPayload ? { output: outPayload, orderProposal } : {}), mode === "canli_kopru" ? "canli_kopru" : "telemetri_kuyruk", a.assistant_name || a.name, iso(now()));

    logFleet(a.id, "karar", `Komuta sohbeti (${mode}): ${clip(text, 120)}`);
    const fresh = agentRowOr404(a.id);
    return {
      ok: true,
      mode,
      bridgeError,
      agent: sanitizeBridgeView(fresh),
      userMessage: { id: msgId, role: "user", text, channel, status: mode === "canli_kopru" ? "tamam" : "ajan_bekliyor", created: stamp },
      replyMessage: { id: repId, role: "assistant", text: replyText, channel, kind: outPayload ? outPayload.kind : "chat", payload: { output: outPayload, orderProposal }, status: mode, created: stamp },
      output: outPayload,
      orderProposal,
    };
  });

  route("POST", "/api/admin/fleet/agents/:id/orders", async ({ params, body, user }) => {
    const a = agentRowOr404(params.id);
    need(!a.revoked, 400, "Bu sunucu ajanının bağlantısı iptal edildi.");
    const op = String(body?.op || "").trim();
    const commandText = clip(body?.commandText || body?.command || (FLEET_OPS[op] || ""), 1200);
    const title = clip(body?.title || commandText, 120);
    need(commandText.length >= 3, 400, "Emir metni en az 3 karakter olmalı.");
    const by = byOf(user);
    const oid = "FO" + rid(8);
    const stamp = iso(now());

    // Uygulama Ajanları (EczaB2B · Oti, Order OS Flow · Oti CRM ve V2 köprülü özel ajanlar)
    // sinyal yanıtındaki fleet_cmds listesini işlemez; bu taramanın tek kaydı köprü emridir.
    const asstTrim = String(a.assistant_name || "").trim();
    const appAgentScan = op === "scan" && a.id !== "yerel" && (
      /^eczab2b$/i.test(a.name) ||
      /^oti(?:\s|$)/i.test(asstTrim) ||
      a.bridge_protocol === "gitmapp-bridge/v2" ||
      !!a.bridge_url
    );
    if (appAgentScan) {
      fleet.requireBridgeCommand(a.id);
      const mode = a.bridge_mode || "hybrid";
      const asstLabel = asstTrim || "Uygulama Ajanı";
      // Eski düğmenin parantezli etiketi ajan tanı sözlüğünde bulunmuyor.
      const scanTitle = title === "Güvenli sistem taraması (scan)" ? "Güvenli sistem taraması" : title;
      let status = "onaylandi_kuyrukta";
      let result = `Salt okunur tarama ${asstLabel} yanıtını bekliyor.`;
      if (mode === "direct" && !a.bridge_url) {
        need(false, 400, `Doğrudan tarama için önce ${asstLabel} köprü adresini kaydedin.`);
      }
      if (mode !== "poll" && a.bridge_url) {
        const direct = await callDirectBridge(a, {
          type: "order", orderId: oid, op, title: scanTitle, commandText, admin: by,
        });
        const retryable = !direct.ok && (direct.status >= 500 || direct.status === 408 ||
          direct.status === 429 || direct.retryable === true);
        if (direct.ok && direct.data?.ok === true && direct.data.status === "tamam") {
          status = "tamam";
          result = clip(direct.data.reply || "Salt okunur tarama tamamlandı.", 600);
        } else if (mode !== "hybrid" || !retryable) {
          status = "hata";
          result = direct.error || `${asstLabel} taramanın tamamlandığını doğrulamadı.`;
        }
      }
      q(`INSERT INTO fleet_agent_orders(id,agent_id,kind,title,command_text,risk,status,requires_approval,payload_json,result_text,by,created,updated)
         VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(oid, a.id, "oti_scan", scanTitle, commandText, 1, status, 0, JSON.stringify({ op }), result, by, stamp, iso(now()));
      logFleet(a.id, "karar", `Salt okunur ${asstLabel} taraması (${a.name}) ${oid} · ${status}`);
      return { ok: true, order: q("SELECT * FROM fleet_agent_orders WHERE id=?").get(oid) };
    }

    // Güvenli yerleşik filo operasyonu (örn: scan)
    if (op && FLEET_OPS[op]) {
      const cmdRes = q("INSERT INTO fleet_cmds(agent_id,op,args,label,by) VALUES(?,?,?,?,?)")
        .run(a.id, op, JSON.stringify(body?.args || {}), title, by);
      let status = "iletildi";
      let resultText = a.id === "yerel" ? "Yerel Core Agent üzerinde hemen çalıştırıldı." : "Filo komut kuyruğuna eklendi.";
      if (a.id === "yerel") {
        try { fleet.localTick(); status = "tamam"; } catch {}
      } else if (a.bridge_url && a.bridge_mode !== "poll") {
        const direct = await callDirectBridge(a, { type: "order", orderId: oid, op, args: body?.args || {}, commandText, admin: by });
        if (direct.ok) {
          status = "tamam";
          resultText = clip(direct.data?.reply || direct.data?.result || resultText, 600);
        }
      }
      q("INSERT INTO fleet_agent_orders(id,agent_id,kind,title,command_text,risk,status,requires_approval,payload_json,result_text,by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)")
        .run(oid, a.id, "fleet_op", title, commandText, 1, status, 0, JSON.stringify({ fleetCmdId: Number(cmdRes.lastInsertRowid), op }), resultText, by, stamp, stamp);
      return { ok: true, order: q("SELECT * FROM fleet_agent_orders WHERE id=?").get(oid) };
    }

    // İşletme/uygulama içi özel emir → İnsan Onayı zorunlu (onay_bekliyor)
    q("INSERT INTO fleet_agent_orders(id,agent_id,kind,title,command_text,risk,status,requires_approval,payload_json,by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)")
      .run(oid, a.id, "custom", title, commandText, 3, "onay_bekliyor", 1, JSON.stringify({ op: "" }), by, stamp, stamp);
    logFleet(a.id, "yetki_istek", `İnsan onayı bekleyen sunucu emri: ${title} — ${by}`);
    const row = q("SELECT * FROM fleet_agent_orders WHERE id=?").get(oid);
    return { ok: true, order: { ...row, requiresApproval: true } };
  });

  route("POST", "/api/admin/fleet/agents/:id/orders/:oid/decide", async ({ params, body, user }) => {
    const a = agentRowOr404(params.id);
    const ord = q("SELECT * FROM fleet_agent_orders WHERE id=? AND agent_id=?").get(String(params.oid || ""), a.id);
    need(ord, 404, "Sunucu emri bulunamadı.");
    need(ord.status === "onay_bekliyor", 409, "Bu emir zaten karara bağlanmış.");
    const approve = body?.approve === true;
    const by = byOf(user);
    const stamp = iso(now());

    if (!approve) {
      q("UPDATE fleet_agent_orders SET status='reddedildi', approved_by=?, result_text=?, updated=? WHERE id=?")
        .run(by, clip(body?.note || "Yönetici tarafından reddedildi.", 300), stamp, ord.id);
      logFleet(a.id, "karar", `Sunucu emri reddedildi: ${ord.title} — ${by}`);
      return { ok: true, order: q("SELECT * FROM fleet_agent_orders WHERE id=?").get(ord.id) };
    }

    need(!a.revoked, 409, "Sunucu bağlantısı iptal edildi.");
    // Claim before awaiting the bridge so two open tabs cannot dispatch the same order.
    const claimed = q("UPDATE fleet_agent_orders SET status='gonderiliyor', approved_by=?, updated=? WHERE id=? AND status='onay_bekliyor'")
      .run(by, stamp, ord.id);
    need(claimed.changes === 1, 409, "Bu emir zaten karara bağlanmış.");
    let finalStatus = "onaylandi_kuyrukta";
    let resultText = "Yönetici onayladı; uzak sunucu ajanının bir sonraki çekiminde çalıştırılacak.";
    if (a.bridge_url && a.bridge_mode !== "poll") {
      const direct = await callDirectBridge(a, {
        type: "order",
        orderId: ord.id,
        title: ord.title,
        commandText: ord.command_text,
        approvedBy: by,
        note: clip(body?.note || "", 300),
      });
      if (direct.ok) {
        finalStatus = "tamam";
        resultText = clip(direct.data?.reply || direct.data?.result || "Uzak ajan tarafından çalıştırıldı.", 1200);
      }
    }
    q("UPDATE fleet_agent_orders SET status=?, approved_by=?, result_text=?, updated=? WHERE id=?")
      .run(finalStatus, by, resultText, stamp, ord.id);
    q("INSERT INTO fleet_agent_messages(id,agent_id,role,channel,kind,text,status,by,created) VALUES(?,?,?,?,?,?,?,?,?)")
      .run("FM" + rid(8), a.id, "assistant", "text", "order_result", `[Emir · ${finalStatus}] ${ord.title}: ${resultText}`, finalStatus, a.assistant_name || a.name, stamp);
    logFleet(a.id, "karar", `Sunucu emri onaylandı (${finalStatus}): ${ord.title} — ${by}`);
    return { ok: true, order: q("SELECT * FROM fleet_agent_orders WHERE id=?").get(ord.id) };
  });

  // ==================== UZAK ŞİRKET SUNUCU AJANI (gfa_...) KÖPRÜ UÇLARI ====================

  route("GET", "/api/fleet/bridge/poll", ({ req }) => {
    const a = authAgentBearer(req);
    const stamp = iso(now());
    q("UPDATE fleet_agents SET bridge_last_ok=?, last_seen=COALESCE(last_seen,?) WHERE id=?").run(stamp, stamp, a.id);
    const prompts = q("SELECT id, kind, text, by, created FROM fleet_agent_messages WHERE agent_id=? AND role='user' AND status='ajan_bekliyor' ORDER BY rowid ASC LIMIT 10").all(a.id);
    const orders = q("SELECT id, kind, title, command_text, approved_by, created FROM fleet_agent_orders WHERE agent_id=? AND status='onaylandi_kuyrukta' ORDER BY rowid ASC LIMIT 10").all(a.id);
    return { ok: true, agentId: a.id, assistantName: a.assistant_name || "Uygulama Ajanı", prompts, orders };
  });

  route("POST", "/api/fleet/bridge/reply", ({ req, body }) => {
    const a = authAgentBearer(req);
    const stamp = iso(now());
    const reply = clip(body?.reply || body?.text || "", 4000);
    const outPayload = normalizeOutputPayload(body?.output || body?.report || body?.presentation || body?.showcase, "report");

    const ord = body?.orderId ? q("SELECT id, kind, status FROM fleet_agent_orders WHERE id=? AND agent_id=?")
      .get(String(body.orderId), a.id) : null;
    if (body?.orderId) need(ord, 404, "Emir bulunamadı.");
    if (ord?.kind === "oti_scan") {
      need(!body.messageId && ["tamam", "hata"].includes(body.status) && reply, 400, "Tarama sonucu ve yanıt gerekli.");
      // Eşzamanlı iki çekim veya kaybolan teslim teyidi ikinci bir sonuç yazmasın.
      if (ord.status === body.status) return { ok: true, agentId: a.id, orderId: ord.id, duplicate: true };
      need(ord.status === "onaylandi_kuyrukta", 409, "Bu tarama zaten sonuçlandı.");
    }

    if (body?.messageId) {
      const m = q("SELECT id FROM fleet_agent_messages WHERE id=? AND agent_id=?").get(String(body.messageId), a.id);
      need(m, 404, "Mesaj bulunamadı.");
      q("UPDATE fleet_agent_messages SET status='tamam', answered_at=? WHERE id=?").run(stamp, m.id);
    }

    if (ord) {
      const nextSt = ["tamam", "hata"].includes(body?.status) ? body.status : "tamam";
      q("UPDATE fleet_agent_orders SET status=?, result_text=?, updated=? WHERE id=?")
        .run(nextSt, reply || "Tamamlandı", stamp, ord.id);
    }

    let replyMsgId = "";
    if (reply || outPayload) {
      replyMsgId = "FM" + rid(8);
      q("INSERT INTO fleet_agent_messages(id,agent_id,role,channel,kind,text,payload_json,status,by,created) VALUES(?,?,?,?,?,?,?,?,?,?)")
        .run(replyMsgId, a.id, "assistant", "text", outPayload ? outPayload.kind : "chat", reply || (outPayload?.title || "Canlı çıktı iletildi."), JSON.stringify(outPayload ? { output: outPayload } : {}), "canli_kopru", a.assistant_name || a.name, stamp);
    }

    q("UPDATE fleet_agents SET bridge_last_ok=?, bridge_last_err=NULL, last_seen=? WHERE id=?").run(stamp, stamp, a.id);
    logFleet(a.id, "karar", `Uzak ajan yanıtı alındı: ${clip(reply || "çıktı", 120)}`);
    return { ok: true, agentId: a.id, replyMessageId: replyMsgId || null, messageId: body?.messageId || null, orderId: body?.orderId || null };
  });

  return { getAgentContext, buildExecutiveOutput };
}
