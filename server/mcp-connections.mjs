import crypto from "node:crypto";
import { registerAgentMcpActions } from "./agent-mcp-actions.mjs";

// Kullanıcı MCP sunucuları ve tasarım köprüleri (Canva, Figma, GitHub, Supabase ve özel MCP).
// Sırlar yalnız encKey/decKey ile şifreli tutulur; GET yanıtlarında veya günlüklerde asla düz metin dönmez.

export const MCP_PRESETS = Object.freeze([
  {
    id: "canva",
    name: "Canva MCP",
    category: "creative",
    monogram: "C",
    defaultUrl: "https://mcp.canva.com/mcp",
    docsUrl: "https://www.canva.dev/docs/connect/",
    authHint: "Canva MCP erişim belirteci veya OAuth anahtarı (opsiyonel — Gitmapp Canva hesabı bağlıysa birlikte çalışır)",
    description: "Canva tasarımlarını doğrudan MCP üzerinden listele, oluştur, dışa aktar ve Gitmapp Stüdyo ile Tasarım Sahnesi akışlarına otomatik bağla.",
    flows: ["Tasarım oluştur & düzenle", "Mevcut tasarımları projeye al", "Tasarım Sahnesi'ne kart olarak aktar", "AI ile sayfaya yerleştir"]
  },
  {
    id: "figma",
    name: "Figma MCP",
    category: "creative",
    monogram: "F",
    defaultUrl: "https://mcp.figma.com/mcp",
    docsUrl: "https://help.figma.com/hc/en-us/articles/32132100833559",
    authHint: "Figma Personal Access Token (PAT)",
    description: "Figma çerçevelerini, bileşenlerini ve tasarım değişkenlerini (tokens) okuyarak Gitmapp kod üretimine birebir aktar.",
    flows: ["Çerçeve & bileşen oku", "Renk ve tipografi tokenlarını çıkar", "Stüdyo koduna dönüştür"]
  },
  {
    id: "github",
    name: "GitHub MCP",
    category: "development",
    icon: "github",
    defaultUrl: "https://api.githubcopilot.com/mcp/",
    docsUrl: "https://github.com/settings/tokens",
    authHint: "GitHub Personal Access Token (repo / read:org)",
    description: "GitHub depoları, PR'lar, issue kayıtları ve iş akışlarını MCP araçlarıyla sorgula ve Kod Ajanı ile eşle.",
    flows: ["Depo ve PR incele", "Issue bağlamını sohbete al", "Dal değişikliklerini yönet"]
  },
  {
    id: "supabase",
    name: "Supabase MCP",
    category: "development",
    monogram: "S",
    defaultUrl: "https://mcp.supabase.com/mcp",
    docsUrl: "https://supabase.com/dashboard/account/tokens",
    authHint: "Supabase Access Token",
    description: "Veritabanı tabloları, kimlik doğrulama ve Edge Functions yapılarını MCP üzerinden okuyup uygulamana bağla.",
    flows: ["Tablo şemasını oku", "RLS ve Auth akışını bağla", "Veri modelini projeye uygula"]
  },
  {
    id: "custom",
    name: "Özel MCP Sunucusu",
    category: "other",
    icon: "server",
    defaultUrl: "",
    docsUrl: "https://modelcontextprotocol.io/",
    authHint: "Opsiyonel Bearer belirteci veya API anahtarı",
    description: "Streamable HTTP (JSON-RPC 2.0) destekleyen herhangi bir harici MCP sunucusunu Gitmapp ajanına ve çalışma alanına bağla.",
    flows: ["Araç keşfi (tools/list)", "Sohbet ve Stüdyo bağlamına ekle", "Güvenli araç çağrısı (tools/call)"]
  }
]);

const PRESET_MAP = new Map(MCP_PRESETS.map(p => [p.id, p]));
const RETIRED_AI_PRESETS = new Set(["higgsfield", "gemini", "anthropic", "claude", "openrouter", "lmstudio", "lmstudio-cloud", "ollama", "deepseek"]);
const RETIRED_AI_HOSTS = ["higgsfield.ai", "anthropic.com", "claude.ai", "openrouter.ai", "generativelanguage.googleapis.com", "aiplatform.googleapis.com", "lmstudio.ai", "deepseek.com", "ollama.com"];
const RETIRED_AI_MESSAGE = "Yapay zekâ model sağlayıcıları MCP sunucusu olarak değil, Yapay Zekâ Sağlayıcıları bölümünden yönetilir. Bu kayıt devre dışıdır; kaldırabilirsiniz.";
function retiredAi(row) {
  if (RETIRED_AI_PRESETS.has(String(row?.preset || "").toLowerCase())) return true;
  let host;
  try { host = new URL(row?.url || "").hostname.toLowerCase().replace(/\.$/, ""); } catch { return false; }
  return RETIRED_AI_HOSTS.some(domain => host === domain || host.endsWith("." + domain));
}
const PRIVATE_HOST_RE = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.0\.0\.0|::1|\[::1\]|172\.(1[6-9]|2\d|3[01])\.|.*\.local$|.*\.internal$)/i;

export function validateMcpUrl(raw, { allowLocal = false } = {}) {
  const s = String(raw || "").trim();
  if (!s || s.length > 500) return { ok: false, error: "Geçerli bir MCP sunucu adresi gir (en fazla 500 karakter)." };
  let parsed;
  try { parsed = new URL(s); } catch { return { ok: false, error: "MCP adresi geçerli bir URL değil." }; }
  if (parsed.username || parsed.password) return { ok: false, error: "URL içinde kullanıcı adı veya parola bulunamaz; belirteci ayrı alana gir." };
  if (!allowLocal && parsed.protocol !== "https:") return { ok: false, error: "MCP sunucu adresi yalnızca https:// olabilir." };
  if (allowLocal && !["http:", "https:"].includes(parsed.protocol)) return { ok: false, error: "Geçersiz protokol." };
  if (!allowLocal && PRIVATE_HOST_RE.test(parsed.hostname)) return { ok: false, error: "Yerel ağ veya özel IP adreslerine bağlanılamaz." };
  return { ok: true, url: parsed.href };
}

export function parseMcpRpcBody(rawText, contentType = "") {
  const text = String(rawText || "").trim();
  if (!text) return null;
  if (/text\/event-stream/i.test(contentType) || /^event:|^data:/m.test(text)) {
    const chunks = [];
    for (const line of text.split(/\r?\n/)) {
      if (line.startsWith("data:")) {
        const data = line.slice(5).trim();
        if (!data || data === "[DONE]") continue;
        try { chunks.push(JSON.parse(data)); } catch {}
      }
    }
    return chunks.find(c => c && (c.result !== undefined || c.error !== undefined)) || chunks[0] || null;
  }
  try { return JSON.parse(text); } catch { return null; }
}

function normalizeTools(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 60).map(item => {
    if (!item || typeof item !== "object" || !item.name) return null;
    return {
      name: String(item.name).slice(0, 120),
      description: String(item.description || "").replace(/\s+/g, " ").trim().slice(0, 240),
      inputSchema: item.inputSchema && typeof item.inputSchema === "object" ? item.inputSchema : undefined
    };
  }).filter(Boolean);
}

function safeJson(str, fallback) {
  try { return JSON.parse(str); } catch { return fallback; }
}

export function registerMcpConnections({ db, route, need, encKey, decKey, fetchImpl = fetch, allowLocal = false }) {
  db.exec(`CREATE TABLE IF NOT EXISTS user_mcp_servers(
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    preset TEXT NOT NULL DEFAULT 'custom',
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    auth_header TEXT NOT NULL DEFAULT 'Authorization',
    auth_prefix TEXT NOT NULL DEFAULT 'Bearer ',
    enc_token TEXT,
    last4 TEXT,
    enabled INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'saved',
    status_msg TEXT NOT NULL DEFAULT '',
    tools_json TEXT NOT NULL DEFAULT '[]',
    last_checked TEXT,
    created TEXT NOT NULL DEFAULT (datetime('now'))
  )`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_user_mcp_user ON user_mcp_servers(user_id)`);

  const q = sql => db.prepare(sql);

  const mcpActions = registerAgentMcpActions({db,route,need,retiredAi,buildHeaders});

  function pubRow(r) {
    const retired = retiredAi(r);
    const preset = PRESET_MAP.get(r.preset) || PRESET_MAP.get("custom");
    const tools = safeJson(r.tools_json, []);
    return {
      id: r.id,
      preset: r.preset,
      name: r.name,
      url: r.url,
      category: preset?.category || "other",
      enabled: !retired && !!r.enabled,
      hasAuth: !!r.enc_token,
      last4: r.last4 || null,
      authHeader: r.auth_header || "Authorization",
      status: retired ? "disabled" : r.status || "saved",
      statusMessage: retired ? RETIRED_AI_MESSAGE : r.status_msg || "",
      tools: !retired && Array.isArray(tools) ? tools : [],
      toolCount: !retired && Array.isArray(tools) ? tools.length : 0,
      flows: retired ? [] : preset?.flows || [],
      lastChecked: r.last_checked || null,
      created: r.created
    };
  }

  function listActiveForUser(userId) {
    if (!userId) return [];
    return q("SELECT * FROM user_mcp_servers WHERE user_id=? AND enabled=1 ORDER BY created DESC").all(userId).filter(row => !retiredAi(row)).map(pubRow);
  }

  function buildHeaders(row) {
    const headers = {
      "Content-Type": "application/json",
      "Accept": "application/json, text/event-stream",
      "User-Agent": "Gitmapp-MCP-Client/1.0"
    };
    if (row.enc_token) {
      const token = decKey(row.enc_token);
      if (token) {
        const hdr = /^[A-Za-z0-9-]{2,40}$/.test(row.auth_header || "") ? row.auth_header : "Authorization";
        const prefix = typeof row.auth_prefix === "string" ? row.auth_prefix : "Bearer ";
        headers[hdr] = prefix + token;
      }
    }
    return headers;
  }

  async function rpc(row, method, params = {}, sessionId = null) {
    need(!retiredAi(row), 409, RETIRED_AI_MESSAGE);
    const headers = buildHeaders(row);
    if (sessionId) headers["Mcp-Session-Id"] = sessionId;
    const response = await fetchImpl(row.url, {
      method: "POST",
      headers,
      body: JSON.stringify({ jsonrpc: "2.0", id: crypto.randomUUID(), method, params }),
      signal: AbortSignal.timeout(15000)
    });
    const nextSession = response.headers?.get?.("mcp-session-id") || sessionId;
    const ct = response.headers?.get?.("content-type") || "";
    const text = await response.text().catch(() => "");
    return { response, sessionId: nextSession, body: parseMcpRpcBody(text, ct), rawText: text };
  }

  async function probeServer(row) {
    need(!retiredAi(row), 409, RETIRED_AI_MESSAGE);
    const now = new Date().toISOString();
    try {
      const init = await rpc(row, "initialize", {
        protocolVersion: "2024-11-05",
        capabilities: {},
        clientInfo: { name: "gitmapp", version: "1.0.0" }
      });
      if (init.response.status === 401 || init.response.status === 403) {
        const status = "auth_required";
        const msg = `${row.name} yetkilendirme istedi (HTTP ${init.response.status}). Erişim belirtecini veya API anahtarını ekleyip tekrar dene.`;
        q("UPDATE user_mcp_servers SET status=?,status_msg=?,last_checked=? WHERE id=?").run(status, msg, now, row.id);
        return { ok: false, status, message: msg, tools: [] };
      }
      if (!init.response.ok) {
        const status = "error";
        const msg = `${row.name} yanıt vermedi (HTTP ${init.response.status}). Sunucu adresini kontrol edip tekrar dene.`;
        q("UPDATE user_mcp_servers SET status=?,status_msg=?,last_checked=? WHERE id=?").run(status, msg, now, row.id);
        return { ok: false, status, message: msg, tools: [] };
      }
      const list = await rpc(row, "tools/list", {}, init.sessionId);
      if (list.response.status === 401 || list.response.status === 403) {
        const status = "auth_required";
        const msg = `${row.name} araç listesi için yetki istedi (HTTP ${list.response.status}).`;
        q("UPDATE user_mcp_servers SET status=?,status_msg=?,last_checked=? WHERE id=?").run(status, msg, now, row.id);
        return { ok: false, status, message: msg, tools: [] };
      }
      const tools = normalizeTools(list.body?.result?.tools || init.body?.result?.tools || []);
      const serverName = init.body?.result?.serverInfo?.name || row.name;
      const msg = tools.length
        ? `${serverName} doğrulandı · ${tools.length} MCP aracı keşfedildi ve çalışma akışına hazır.`
        : `${serverName} bağlantısı doğrulandı · araç listesi boş döndü.`;
      q("UPDATE user_mcp_servers SET status='connected',status_msg=?,tools_json=?,last_checked=? WHERE id=?").run(msg, JSON.stringify(tools), now, row.id);
      return { ok: true, status: "connected", message: msg, tools };
    } catch {
      const msg = `${row.name} sunucusuna ulaşılamadı. Adresi ve internet bağlantısını kontrol edip tekrar dene.`;
      q("UPDATE user_mcp_servers SET status='error',status_msg=?,last_checked=? WHERE id=?").run(msg, now, row.id);
      return { ok: false, status: "error", message: msg, tools: [] };
    }
  }

  route("GET", "/api/me/mcp-servers", ({ user, res }) => {
    res?.setHeader?.("Cache-Control", "no-store");
    need(user, 401, "Giriş yapın");
    const rows = q("SELECT * FROM user_mcp_servers WHERE user_id=? ORDER BY created DESC").all(user.id);
    return { presets: MCP_PRESETS, servers: rows.map(pubRow) };
  });

  route("POST", "/api/me/mcp-servers", async ({ user, body }) => {
    need(user, 401, "Giriş yapın");
    need(!retiredAi(body), 409, RETIRED_AI_MESSAGE);
    const presetId = PRESET_MAP.has(body?.preset) ? body.preset : "custom";
    const preset = PRESET_MAP.get(presetId);
    const name = String(body?.name || preset?.name || "").trim().slice(0, 80);
    need(name.length >= 2, 400, "MCP sunucusu için en az 2 karakterlik bir ad gir.");
    const urlCheck = validateMcpUrl(body?.url || preset?.defaultUrl, { allowLocal });
    need(urlCheck.ok, 400, urlCheck.error);
    need(!retiredAi({ preset: presetId, url: urlCheck.url }), 409, RETIRED_AI_MESSAGE);
    const count = q("SELECT COUNT(*) as n FROM user_mcp_servers WHERE user_id=?").get(user.id).n;
    need(count < 25, 400, "En fazla 25 MCP sunucusu ekleyebilirsin.");
    const rawToken = typeof body?.token === "string" ? body.token.trim() : "";
    need(rawToken.length <= 2000, 400, "Belirteç çok uzun.");
    const authHeader = /^[A-Za-z0-9-]{2,40}$/.test(body?.authHeader || "") ? body.authHeader : "Authorization";
    const authPrefix = typeof body?.authPrefix === "string" ? body.authPrefix.slice(0, 20) : (authHeader.toLowerCase() === "authorization" ? "Bearer " : "");
    const id = "mcp_" + crypto.randomBytes(6).toString("hex");
    const enc = rawToken ? encKey(rawToken) : null;
    const last4 = rawToken ? rawToken.slice(-4) : null;
    q("INSERT INTO user_mcp_servers(id,user_id,preset,name,url,auth_header,auth_prefix,enc_token,last4,enabled,status,status_msg) VALUES(?,?,?,?,?,?,?,?,?,1,'saved',?)")
      .run(id, user.id, presetId, name, urlCheck.url, authHeader, authPrefix, enc, last4, "Kaydedildi; doğrulamak için bağlantıyı test et.");
    let row = q("SELECT * FROM user_mcp_servers WHERE id=?").get(id);
    let probe = null;
    if (body?.autoTest !== false) {
      probe = await probeServer(row);
      row = q("SELECT * FROM user_mcp_servers WHERE id=?").get(id);
    }
    return { server: pubRow(row), probe };
  });

  route("PATCH", "/api/me/mcp-servers/:id", ({ user, params, body }) => {
    need(user, 401, "Giriş yapın");
    const row = q("SELECT * FROM user_mcp_servers WHERE id=? AND user_id=?").get(params.id, user.id);
    need(row, 404, "MCP sunucusu bulunamadı.");
    let name = row.name, url = row.url, enabled = row.enabled, enc = row.enc_token, last4 = row.last4;
    if (body?.name !== undefined) {
      name = String(body.name || "").trim().slice(0, 80);
      need(name.length >= 2, 400, "Geçerli bir ad gir.");
    }
    if (body?.url !== undefined) {
      const check = validateMcpUrl(body.url, { allowLocal });
      need(check.ok, 400, check.error);
      url = check.url;
    }
    if (typeof body?.enabled === "boolean") enabled = body.enabled ? 1 : 0;
    const retired = retiredAi({ ...row, url });
    // Historical credentials remain removable; an edit cannot reactivate a retired model host.
    need(!retired || (body?.enabled !== true && !body?.token && body?.url === undefined), 409, RETIRED_AI_MESSAGE);
    if (retired) enabled = 0;
    if (typeof body?.token === "string" && body.token.trim()) {
      const tok = body.token.trim();
      need(tok.length <= 2000, 400, "Belirteç çok uzun.");
      enc = encKey(tok);
      last4 = tok.slice(-4);
    } else if (body?.clearToken === true) {
      enc = null; last4 = null;
    }
    q("UPDATE user_mcp_servers SET name=?,url=?,enabled=?,enc_token=?,last4=? WHERE id=? AND user_id=?")
      .run(name, url, enabled, enc, last4, row.id, user.id);
    if(url!==row.url || enc!==row.enc_token || !enabled){
      q("UPDATE user_mcp_servers SET status='saved', tools_json='[]', last_checked=NULL WHERE id=? AND user_id=?").run(row.id,user.id);
      q("DELETE FROM agent_mcp_grants WHERE server=? AND owner=?").run(row.id,user.id);
    }
    return { server: pubRow(q("SELECT * FROM user_mcp_servers WHERE id=?").get(row.id)) };
  });

  route("DELETE", "/api/me/mcp-servers/:id", ({ user, params }) => {
    need(user, 401, "Giriş yapın");
    q("DELETE FROM agent_mcp_grants WHERE server=? AND owner=?").run(params.id,user.id);
    const r = q("DELETE FROM user_mcp_servers WHERE id=? AND user_id=?").run(params.id, user.id);
    need(r.changes > 0, 404, "MCP sunucusu bulunamadı.");
    return { ok: true };
  });

  route("POST", "/api/me/mcp-servers/:id/test", async ({ user, params }) => {
    need(user, 401, "Giriş yapın");
    const row = q("SELECT * FROM user_mcp_servers WHERE id=? AND user_id=?").get(params.id, user.id);
    need(row, 404, "MCP sunucusu bulunamadı.");
    const probe = await probeServer(row);
    const updated = q("SELECT * FROM user_mcp_servers WHERE id=?").get(row.id);
    return { server: pubRow(updated), probe };
  });

  route("POST", "/api/me/mcp-servers/:id/call", async ({ user, params, body }) => {
    need(user, 401, "Giriş yapın");
    const row = q("SELECT * FROM user_mcp_servers WHERE id=? AND user_id=?").get(params.id, user.id);
    need(row, 404, "MCP sunucusu bulunamadı.");
    need(row.enabled, 400, "Bu MCP sunucusu devre dışı.");
    const tool = String(body?.tool || "").trim();
    need(/^[A-Za-z0-9._:/-]{1,120}$/.test(tool), 400, "Geçerli bir MCP araç adı gir.");
    const args = body?.arguments && typeof body.arguments === "object" && !Array.isArray(body.arguments) ? body.arguments : {};
    try {
      const init = await rpc(row, "initialize", { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "gitmapp", version: "1.0.0" } });
      need(init.response.ok, init.response.status === 401 || init.response.status === 403 ? 400 : 502, `${row.name} yetkilendirmesi başarısız (HTTP ${init.response.status}).`);
      const res = await rpc(row, "tools/call", { name: tool, arguments: args }, init.sessionId);
      need(res.response.ok, 502, `${row.name} araç çağrısı tamamlanamadı (HTTP ${res.response.status}).`);
      need(!res.body?.error, 400, String(res.body?.error?.message || "MCP aracı hata döndürdü.").slice(0, 240));
      return { ok: true, server: row.name, tool, result: res.body?.result || null };
    } catch (e) {
      if (e.status) throw e;
      need(false, 502, `${row.name} araç çağrısı sırasında bağlantı kesildi.`);
    }
  });

  return {
    listActiveForUser,
    promptContextForUser(userId) {
      const active = listActiveForUser(userId);
      if (!active.length) return "";
      return active.map(s => {
        const toolNames = s.tools.slice(0, 10).map(t => t.name).join(", ");
        return `- ${s.name} (${s.preset}, durum: ${s.status}${toolNames ? `, araçlar: ${toolNames}` : ""})`;
      }).join("\n");
    },
    close: () => mcpActions?.close?.()
  };
}
