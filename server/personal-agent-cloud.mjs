// Kişisel Ajan Bulut Sürekliliği, Mobil Kurulabilir PWA + QR Paketi,
// Onaylı Anlık Web Yayını, Ajan Merkezi Eşitleme ve Çift Yönlü Beceri Öğrenme (v7.3.0)
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { nextHubRun, validTimeZone, HUB_TIME_ZONE } from "./hub-schedule.mjs";
import { renderQrSvg } from "./qr-svg.mjs";
import { newPushKey, pushSubscription, sendDotPush } from "./dot-push.mjs";
import {
  AGENT_ATMOSPHERES,
  MOBILE_UI_TEMPLATES,
  buildDiscoveryPlan,
  clipPlainText,
  findReadyPack,
  normalizeA2UISurface,
  normalizeAtmosphere,
  normalizeMobileUi,
  recommendMobileUiTemplate,
  resolveMobileColorPalette,
} from "./a2ui-catalog.mjs";
import T from "../skills/agent-templates.js";
import business from "../skills/business.js";
import { renderPersonalAgentMobileAppHtml } from "./personal-agent-mobile-app.mjs";
import { agentAndroidPackageId } from "./mobile-packager.mjs";
import { ASSISTANT_THEMES, APP_MOTION_PRESETS, runAssistantAppSelfTest, buildGitmappReleaseNote } from "./dot-factory.mjs";

const clip = (v, n) => String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, n);
const jparse = (s, fb) => { try { return JSON.parse(s || ""); } catch { return fb; } };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const slugify = (s) => String(s || "sayfa").toLowerCase().replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ş/g, "s").replace(/ü/g, "u").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "sayfa";
const nowSql = (ms = Date.now()) => new Date(ms).toISOString().replace("T", " ").slice(0, 19);
const tl = (k) => ((Number(k) || 0) / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";

const SKILL_IDS = new Set((business?.businessSkills || []).map((s) => s.id));

export const ROUTINE_KINDS = Object.freeze([
  Object.freeze({ id: "sabah_brifingi", title: "Sabah Brifingi & Özet", desc: "Tüm modülleri ve açık işleri sabah özetler.", defaultSchedule: "gunluk", defaultAt: "09:00" }),
  Object.freeze({ id: "mail_tarama", title: "Öncelikli E-Posta Taraması", desc: "Acil gelen postaları ve onay bekleyenleri öne çıkarır.", defaultSchedule: "gunluk", defaultAt: "09:30" }),
  Object.freeze({ id: "kpi_kontrol", title: "KPI & Açık İş Kontrolü", desc: "Gün sonu tahsilat, gider ve açık kayıt dengesini ölçer.", defaultSchedule: "gunluk", defaultAt: "18:00" }),
  Object.freeze({ id: "proaktif_tarama", title: "Proaktif Fırsat & Risk Sinyali", desc: "Tekrarlayan kalıplardan modül ve aksiyon önerir.", defaultSchedule: "gunluk", defaultAt: "13:00" }),
  Object.freeze({ id: "beceri_ogrenme", title: "İş Akışından Beceri Damıtma", desc: "Kişisel kullanım kalıplarını anonim beceriye dönüştürür.", defaultSchedule: "haftalik", defaultAt: "10:00" }),
]);

const ROUTINE_KIND_MAP = new Map(ROUTINE_KINDS.map((r) => [r.id, r]));

const FALLBACK_CATALOG_SKILLS = [
  { id: "kisisel-sabah-ozeti", name: "Yönetici Sabah Brifingi Disiplini", cat: "otomasyon", who: "Acil e-postaları ve kritik KPI'ları 3 maddede toplar." },
  { id: "kobi-nakit-kalkan", name: "Nakit Akışı & Geciken Tahsilat İzleme", cat: "erp", who: "Vadesi yaklaşan alacakları günlük özetler." },
  { id: "hizli-web-donusum", name: "Mobil Teklif & Talep Sayfası Tasarımı", cat: "tasarim", who: "320px+ uyumlu tek ekran teklif ve talep formu kurar." },
  { id: "crm-takip-ritmi", name: "Fırsat & Müşteri Geri Dönüş Takibi", cat: "crm", who: "Yanıt bekleyen teklifleri öncelik sırasına sokar." },
];

export function anonymizeSkillPattern(text) {
  let out = clip(text, 2400);
  // E-posta adresleri
  out = out.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[e-posta]");
  // IBAN
  out = out.replace(/\b[A-Z]{2}\d{2}[A-Z0-9\s]{10,30}\b/g, "[iban]");
  // Web bağlantıları
  out = out.replace(/https?:\/\/[^\s"'<>]+/gi, "[baglanti]");
  // 11 haneli T.C. kimlik numaraları (0 ile başlamaz)
  out = out.replace(/\b[1-9]\d{10}\b/g, "[kimlik]");
  // Telefon numaraları (TR 05xx / +90 / ayraçlı veya parantezli)
  out = out.replace(/(?:(?:\+\d{1,3}[\s.-]?|0)\(?\d{3}\)?|\(\d{3}\))[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}\b/g, "[telefon]");
  // Kalan 10 haneli vergi/sicil numaraları
  out = out.replace(/\b\d{10}\b/g, "[kimlik]");
  // Parasal tutarlar (₺, TL, USD, EUR, $, €)
  out = out.replace(/(?:\$|€)\s*\d[\d.,]*|\b\d[\d.,]*\s*(?:₺|TL|TRY|USD|EUR|dolar|euro)\b/gi, "[tutar]");
  return clipPlainText(out, 1800);
}

function atmosphereTheme(atmosphere) {
  const id = normalizeAtmosphere(atmosphere);
  const found = AGENT_ATMOSPHERES.find((a) => a.id === id) || AGENT_ATMOSPHERES[0];
  return { id: found.id, accent: found.accent, c2: found.colors[1] || found.accent };
}

export function buildPublishedWebPageHtml({
  title = "Kişisel Ajan Vitrini",
  agentName = "Kişisel Ajan",
  roleTitle = "Akıllı Asistan",
  atmosphere = "aurora",
  themeId = "",
  motionPreset = "calm",
  description = "",
  requestText = "",
  highlights = [],
  modules = [],
  fields = [],
  submitUrl = "",
  submitToken = "",
}) {
  const theme = atmosphereTheme(atmosphere);
  const modTheme = themeId ? ASSISTANT_THEMES.find((t) => t.id === themeId) : null;
  const pal = modTheme
    ? {
        bg: modTheme.bg,
        surf: modTheme.surface,
        txt: modTheme.ink,
        mut: modTheme.muted,
        acc: modTheme.accent,
        acc2: modTheme.accent2,
        isLight: modTheme.mode === "light",
      }
    : {
        bg: "#090d18",
        surf: "#12192b",
        txt: "#f8fafc",
        mut: "#cbd5e1",
        acc: theme.accent,
        acc2: theme.c2,
        isLight: false,
      };
  const safeMotion = APP_MOTION_PRESETS.some((p) => p.id === motionPreset) ? motionPreset : "calm";
  const lineCol = pal.isLight ? "rgba(15,23,42,0.14)" : "rgba(148,163,184,0.22)";
  const itemBg = pal.isLight ? "rgba(15,23,42,0.035)" : "rgba(15,23,42,0.55)";
  const inputBg = pal.isLight ? "#ffffff" : "#0b1120";
  const badgeBg = pal.isLight ? "rgba(15,23,42,0.06)" : "rgba(56,189,248,0.14)";
  const badgeInk = pal.isLight ? pal.txt : "#bae6fd";
  const btnInk = "#ffffff";
  const safeTitle = esc(clipPlainText(title, 90) || "Kişisel Ajan Vitrini");
  const safeAgent = esc(clipPlainText(agentName, 60) || "Kişisel Ajan");
  const safeRole = esc(clipPlainText(roleTitle, 90) || "Akıllı Yapay Zekâ Asistanı");
  const safeDesc = esc(clipPlainText(description || requestText, 240) || `${safeAgent} ile doğrudan iletişim ve talep akışı.`);
  const hlList = (Array.isArray(highlights) && highlights.length ? highlights : ["320px+ mobil uyumlu akış", "Otomatik CRM & Talep kaydı", "Anında geri dönüş bildirimi"]).slice(0, 6);
  const modList = (Array.isArray(modules) ? modules : []).slice(0, 4);
  const customFields = (Array.isArray(fields) ? fields : []).filter((f) => f && f.key && f.label && !f.hidden).slice(0, 8);
  const cleanSubUrl = String(submitUrl || "");
  const hasLiveSubmit = Boolean(submitToken && (/^https?:\/\//i.test(cleanSubUrl) || cleanSubUrl.startsWith("/")));
  const submitUrlJson = JSON.stringify(hasLiveSubmit ? cleanSubUrl : "").replace(/</g, "\\u003c");
  const submitTokJson = JSON.stringify(hasLiveSubmit ? String(submitToken) : "").replace(/</g, "\\u003c");
  const customFieldKeysJson = JSON.stringify(customFields.map((f) => String(f.key))).replace(/</g, "\\u003c");

  const renderFieldHtml = (f) => {
    const fKey = esc(clipPlainText(f.key, 40));
    const fLabel = esc(clipPlainText(f.label, 50));
    if (f.type === "status" && Array.isArray(f.options) && f.options.length) {
      const opts = f.options.slice(0, 8).map((o) => `<option value="${esc(clipPlainText(o, 30))}">${esc(clipPlainText(o, 30))}</option>`).join("");
      return `<label>${fLabel}<select name="cf_${fKey}" aria-label="${fLabel}"><option value="">Seçiniz…</option>${opts}</select></label>`;
    }
    const iType = f.type === "number" || f.type === "currency" ? "number" : f.type === "date" ? "date" : "text";
    const stepAttr = f.type === "currency" ? ' step="0.01"' : "";
    return `<label>${fLabel}<input type="${iType}"${stepAttr} name="cf_${fKey}" aria-label="${fLabel}" placeholder="${fLabel}"></label>`;
  };

  return `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${safeTitle} · ${safeAgent}</title>
<meta name="theme-color" content="${esc(pal.acc)}">
<style>
  :root{--bg:${esc(pal.bg)};--surf:${esc(pal.surf)};--line:${lineCol};--txt:${esc(pal.txt)};--mut:${esc(pal.mut)};--acc:${esc(pal.acc)};--acc2:${esc(pal.acc2)}}
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;font:15px/1.6 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:var(--txt);background:var(--bg);padding:20px 16px 56px}
  .wrap{max-width:860px;margin:0 auto;display:flex;flex-direction:column;gap:20px}
  .hero,.card{background:var(--surf);border:1px solid var(--line);border-radius:18px;padding:24px}
  body[data-motion="spring"] .card{transition:transform .28s cubic-bezier(.22,1,.36,1)}
  body[data-motion="spring"] .card:hover{transform:translateY(-2px)}
  .badge{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:999px;font-size:12px;font-weight:700;background:${badgeBg};border:1px solid var(--line);color:${badgeInk}}
  h1{margin:12px 0 8px;font-size:clamp(24px,4vw,36px);line-height:1.15;letter-spacing:-0.02em}
  p{margin:0;color:var(--mut)}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
  .item{padding:14px 16px;border-radius:12px;border:1px solid var(--line);background:${itemBg}}
  .item b{display:block;margin-bottom:4px;font-size:14.5px}
  form{display:flex;flex-direction:column;gap:12px}
  label{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:600;color:var(--mut)}
  input,textarea,select{width:100%;min-height:44px;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:${inputBg};color:var(--txt);font:15px/1.4 inherit}
  textarea{min-height:92px;resize:vertical}
  .hp{position:absolute;left:-9999px;opacity:0;pointer-events:none;width:1px;height:1px}
  button{min-height:46px;padding:12px 18px;border-radius:12px;border:0;background:linear-gradient(135deg,var(--acc),var(--acc2));color:${btnInk};font:700 15px/1 inherit;cursor:pointer}
  button:disabled{opacity:.65;cursor:wait}
  .ok{padding:12px 14px;border-radius:12px;background:rgba(16,185,129,0.16);border:1px solid rgba(16,185,129,0.45);color:${pal.isLight ? "#065f46" : "#a7f3d0"};font-weight:600;display:none}
  .err{padding:12px 14px;border-radius:12px;background:rgba(239,68,68,0.14);border:1px solid rgba(239,68,68,0.45);color:${pal.isLight ? "#991b1b" : "#fecaca"};font-weight:600;display:none}
  @media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
</style>
</head>
<body data-theme="${esc(themeId || "default")}" data-motion="${esc(safeMotion)}">
<main class="wrap">
  <header class="hero">
    <span class="badge">${safeAgent} · ${safeRole}</span>
    <h1>${safeTitle}</h1>
    <p>${safeDesc}</p>
  </header>
  <section class="card" aria-label="Öne Çıkan Özellikler">
    <h2 style="margin:0 0 12px;font-size:18px">Hazır Akış &amp; Kapsam</h2>
    <div class="grid">
      ${hlList.map((h) => `<div class="item"><b>${esc(h)}</b><p style="font-size:13px">Otomatik doğrulandı ve mobil cihaza uyarlandı.</p></div>`).join("")}
      ${modList.map((m) => `<div class="item"><b>${esc(m.title)}</b><p style="font-size:13px">${esc(m.kind?.toUpperCase?.() || "MODÜL")} · v${Number(m.version) || 1} aktif</p></div>`).join("")}
    </div>
  </section>
  <section class="card" aria-label="Hızlı Talep Formu">
    <h2 style="margin:0 0 6px;font-size:18px">Hızlı Talep ve Bilgi Bırak</h2>
    <p style="margin-bottom:14px;font-size:13.5px">Form yanıtları ${safeAgent} kayıt defterine güvenli biçimde iletilir.</p>
    <div id="gm-ok" class="ok" role="status">Talebiniz kaydedildi. ${safeAgent} ekibi en kısa sürede dönüş yapacaktır.</div>
    <div id="gm-err" class="err" role="alert"></div>
    <form id="gm-lead">
      <div class="hp" aria-hidden="true"><label>Web siteniz<input name="_hp" tabindex="-1" autocomplete="off"></label></div>
      <label>Adınız Soyadınız<input name="name" required aria-label="Adınız Soyadınız" placeholder="Örn. Ayşe Yılmaz"></label>
      <label>İletişim (E-posta veya Telefon)<input name="contact" required aria-label="İletişim bilgisi" placeholder="ornek@firma.com"></label>
      ${customFields.map(renderFieldHtml).join("\n      ")}
      <label>Notunuz / İhtiyacınız<textarea name="note" aria-label="İhtiyaç veya notunuz" placeholder="Kısaca ihtiyacınızı yazın..."></textarea></label>
      <button type="submit" id="gm-submit">Talebi Gönder</button>
    </form>
  </section>
</main>
<script>
(function(){
  var SUBMIT_URL = ${submitUrlJson};
  var SUBMIT_TOKEN = ${submitTokJson};
  var FIELD_KEYS = ${customFieldKeysJson};
  var form = document.getElementById("gm-lead");
  var okEl = document.getElementById("gm-ok");
  var errEl = document.getElementById("gm-err");
  var btn = document.getElementById("gm-submit");
  form.addEventListener("submit", async function(e){
    e.preventDefault();
    okEl.style.display = "none";
    errEl.style.display = "none";
    var fd = new FormData(form);
    var data = {};
    for (var i = 0; i < FIELD_KEYS.length; i++) {
      var k = FIELD_KEYS[i];
      var val = fd.get("cf_" + k);
      if (val !== null && String(val).trim() !== "") data[k] = String(val).trim();
    }
    var item = { name: String(fd.get("name")||"").trim(), contact: String(fd.get("contact")||"").trim(), note: String(fd.get("note")||"").trim(), data: data, _hp: String(fd.get("_hp")||"") };
    if (SUBMIT_URL && SUBMIT_TOKEN) {
      btn.disabled = true;
      try {
        var r = await fetch(SUBMIT_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: SUBMIT_TOKEN, name: item.name, contact: item.contact, note: item.note, data: item.data, _hp: item._hp })
        });
        var j = await r.json().catch(function(){ return {}; });
        if (!r.ok) throw new Error(j.error || "Gönderim sırasında bir sorun oluştu.");
        form.reset();
        okEl.style.display = "block";
      } catch (err) {
        errEl.textContent = (err && err.message) ? err.message : "Bağlantı kurulamadı. Lütfen biraz sonra tekrar deneyin.";
        errEl.style.display = "block";
      } finally { btn.disabled = false; }
      return;
    }
    try {
      if (window.GitmappDB && window.GitmappDB.set) {
        await window.GitmappDB.set("lead_" + Date.now(), item);
      } else {
        var list = JSON.parse(localStorage.getItem("gm_agent_leads") || "[]");
        list.push(item);
        localStorage.setItem("gm_agent_leads", JSON.stringify(list.slice(-50)));
      }
    } catch (err) {}
    form.reset();
    okEl.style.display = "block";
  });
})();
</script>
</body>
</html>`;
}

export function buildStandaloneLauncherHtml({ agent, pwaUrl, manifestUrl, swUrl = "", icon180Url = "", icon192Url = "", apiBase = "", themeColor = "#8AB4F8", modules = [], mobileUi = null, initialData = null }) {
  const ui = normalizeMobileUi(mobileUi || {}, { name: agent?.name, goal: agent?.roleTitle });
  return renderPersonalAgentMobileAppHtml({
    agent,
    apiBase,
    appUrl: pwaUrl,
    manifestUrl,
    swUrl,
    icon180Url,
    icon192Url,
    mobileUi: ui,
    initialData,
  });
}

export function buildAgentPwaManifest({ agent, siteUrl = "https://gitmapp.com", apiBase = "", appUrl = "", iconUrls = null, surfaceTheme = "dark", colorPalette = "", templateId = "" }) {
  const cleanSite = String(siteUrl || "https://gitmapp.com").replace(/\/$/, "");
  const isLight = surfaceTheme === "light";
  const pal = resolveMobileColorPalette({ colorPalette, templateId, atmosphere: agent?.atmosphere, category: agent?.category });
  const name = clipPlainText(agent?.name || "Kişisel Ajanım", 45) || "Kişisel Ajanım";
  const shortName = clipPlainText(name, 12) || "Ajanım";
  const resolvedStartUrl = appUrl || `${cleanSite}/#dot-fabrika?agent=${encodeURIComponent(agent?.id || "")}&kaynak=pwa`;
  let resolvedScope = `${cleanSite}/`;
  if (appUrl) {
    try {
      const u = new URL(appUrl);
      resolvedScope = `${u.origin}${u.pathname.replace(/\/app$/, "/")}`;
    } catch {}
  }
  return {
    id: `${cleanSite}/agents/${encodeURIComponent(agent?.id || "")}`,
    name,
    short_name: shortName,
    description: clipPlainText(agent?.roleTitle || "Sesli Kişisel Yapay Zekâ Asistanı", 140),
    lang: "tr",
    dir: "ltr",
    start_url: resolvedStartUrl,
    scope: resolvedScope,
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "any",
    background_color: isLight ? pal.lightBg : pal.darkBg,
    theme_color: isLight ? pal.lightBg : pal.darkBg,
    categories: ["productivity", "business"],
    icons: iconUrls?.i192 && iconUrls?.i512
      ? [
          { src: iconUrls.i192, sizes: "192x192", type: "image/png", purpose: "any" },
          { src: iconUrls.i512, sizes: "512x512", type: "image/png", purpose: "any" },
        ]
      : [
          { src: `${cleanSite}/pwa/icon-192.png?v=corp2`, sizes: "192x192", type: "image/png", purpose: "any" },
          { src: `${cleanSite}/pwa/icon-512.png?v=corp2`, sizes: "512x512", type: "image/png", purpose: "any" },
          { src: `${cleanSite}/pwa/icon-maskable-192.png?v=corp2`, sizes: "192x192", type: "image/png", purpose: "maskable" },
          { src: `${cleanSite}/pwa/icon-maskable-512.png?v=corp2`, sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
    ...(apiBase ? { related_applications: [] } : {}),
  };
}

export function registerPersonalAgentCloud({
  db,
  route,
  need,
  rid,
  isAdmin,
  secret = "",
  encKey = (v) => v,
  decKey = (v) => v,
  getMailSnapshot = null,
  pushFetch = fetch,
  siteUrl = "https://gitmapp.com",
  apiBase = "",
  appHost = "app.gitmapp.com",
  publishApp = null,
  emitNotice = null,
  mobileAppKit = null,
  interval = 60_000,
  now = Date.now,
}) {
  const q = (sql) => db.prepare(sql);
  const tokenSecret = String(secret || "gitmapp-pwa-manifest-secret");

  // Yalnız eklemeli şema geçişi: bulut sürekliliği, rutinler, beceriler ve onaylı yayınlar
  const addDotColumns = (defs) => {
    const existing = new Set(q("PRAGMA table_info(dot_agents)").all().map((c) => c.name));
    for (const [col, def] of Object.entries(defs)) {
      if (!existing.has(col)) db.exec(`ALTER TABLE dot_agents ADD COLUMN ${col} ${def}`);
    }
  };
  addDotColumns({
    atmosphere: "TEXT NOT NULL DEFAULT 'aurora'",
    avatar_url: "TEXT NOT NULL DEFAULT ''",
    style_preset: "TEXT NOT NULL DEFAULT 'mascot3d'",
    connectors_json: "TEXT NOT NULL DEFAULT '{}'",
    onboarding_done: "INTEGER NOT NULL DEFAULT 0",
    proactive_on: "INTEGER NOT NULL DEFAULT 1",
    mobile_ui_json: "TEXT NOT NULL DEFAULT '{}'",
    permissions_json: "TEXT NOT NULL DEFAULT '{}'",
    version: "INTEGER NOT NULL DEFAULT 1",
    icon: "TEXT DEFAULT 'sparkles'",
    accent: "TEXT DEFAULT '#2563eb'",
    voice_style: "TEXT DEFAULT 'kurumsal'",
    created: "TEXT",
    hub_agent_id: "TEXT NOT NULL DEFAULT ''",
    cloud_active: "INTEGER NOT NULL DEFAULT 1",
    last_heartbeat: "TEXT",
  });

  db.exec(`
    CREATE TABLE IF NOT EXISTS dot_agent_routines (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      agent_id TEXT NOT NULL REFERENCES dot_agents(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      schedule TEXT NOT NULL DEFAULT 'gunluk',
      at_time TEXT DEFAULT '09:00',
      time_zone TEXT NOT NULL DEFAULT 'Europe/Istanbul',
      weekday INTEGER NOT NULL DEFAULT 1,
      enabled INTEGER NOT NULL DEFAULT 1,
      next_run TEXT,
      last_run TEXT,
      last_status TEXT,
      last_summary TEXT,
      last_error TEXT,
      created TEXT DEFAULT (datetime('now')),
      updated TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS dot_agent_routines_due ON dot_agent_routines(enabled, next_run);

    CREATE TABLE IF NOT EXISTS dot_agent_runs (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      agent_id TEXT NOT NULL REFERENCES dot_agents(id) ON DELETE CASCADE,
      routine_id TEXT,
      trigger TEXT NOT NULL DEFAULT 'manuel',
      kind TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'tamamlandi',
      summary TEXT NOT NULL,
      a2ui_json TEXT NOT NULL DEFAULT 'null',
      created TEXT DEFAULT (datetime('now')),
      done TEXT
    );
    CREATE INDEX IF NOT EXISTS dot_agent_runs_agent ON dot_agent_runs(agent_id, created);

    CREATE TABLE IF NOT EXISTS dot_agent_skills (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      agent_id TEXT NOT NULL REFERENCES dot_agents(id) ON DELETE CASCADE,
      source TEXT NOT NULL DEFAULT 'learned',
      catalog_skill_id TEXT,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'otomasyon',
      summary TEXT NOT NULL,
      pattern_md TEXT NOT NULL,
      contributed INTEGER NOT NULL DEFAULT 0,
      contribution_status TEXT NOT NULL DEFAULT '',
      created TEXT DEFAULT (datetime('now')),
      updated TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS dot_agent_skills_agent ON dot_agent_skills(agent_id, updated);

    CREATE TABLE IF NOT EXISTS dot_published_pages (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      agent_id TEXT NOT NULL REFERENCES dot_agents(id) ON DELETE CASCADE,
      approval_id TEXT,
      app_id TEXT,
      slug TEXT NOT NULL,
      title TEXT NOT NULL,
      live_url TEXT NOT NULL,
      created TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS dot_published_pages_agent ON dot_published_pages(agent_id, created);
    CREATE INDEX IF NOT EXISTS dot_published_pages_slug ON dot_published_pages(slug);
  `);
  const addPubPageColumns = (defs) => {
    const existing = new Set(q("PRAGMA table_info(dot_published_pages)").all().map((c) => c.name));
    for (const [col, def] of Object.entries(defs)) {
      if (!existing.has(col)) db.exec(`ALTER TABLE dot_published_pages ADD COLUMN ${col} ${def}`);
    }
  };
  addPubPageColumns({
    module_id: "TEXT NOT NULL DEFAULT ''",
    submit_token: "TEXT NOT NULL DEFAULT ''",
    accept_submissions: "INTEGER NOT NULL DEFAULT 1",
    submission_count: "INTEGER NOT NULL DEFAULT 0",
  });
  db.exec(`

    CREATE TABLE IF NOT EXISTS dot_ecosystem_skill_queue (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      agent_id TEXT NOT NULL,
      agent_skill_id TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      summary TEXT NOT NULL,
      pattern_md TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'aday',
      created TEXT DEFAULT (datetime('now')),
      reviewed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS dot_push_devices (
      endpoint TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      keys TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS dot_push_owner ON dot_push_devices(user_id);
    CREATE TABLE IF NOT EXISTS server_settings (
      k TEXT PRIMARY KEY,
      v TEXT
    );
  `);

  function pushKey() {
    const row = q("SELECT v FROM server_settings WHERE k='dot_push_key'").get();
    if (row) {
      try { return JSON.parse(decKey(row.v)); } catch {}
    }
    const proposed = newPushKey();
    q("INSERT OR IGNORE INTO server_settings(k,v) VALUES('dot_push_key',?)").run(encKey(JSON.stringify(proposed)));
    return JSON.parse(decKey(q("SELECT v FROM server_settings WHERE k='dot_push_key'").get().v));
  }

  async function sendAgentPushNotification(userId, agent, title, bodyText) {
    const devices = q("SELECT endpoint, keys FROM dot_push_devices WHERE user_id=? LIMIT 8").all(userId);
    if (!devices.length) return { sent: 0, failed: 0, total: 0 };
    let contact = "mailto:bildirim@gitmapp.com";
    try {
      const u = q("SELECT email FROM users WHERE id=?").get(userId);
      if (u?.email) contact = "mailto:" + u.email;
    } catch {}
    const keyPair = pushKey();
    let sent = 0;
    let failed = 0;
    for (const d of devices) {
      let status = 0;
      try {
        const keys = JSON.parse(decKey(d.keys));
        status = await sendDotPush(
          { endpoint: d.endpoint, keys },
          { type: "personal-agent", agentId: agent.id, title: clipPlainText(title, 70), body: clipPlainText(bodyText, 140) },
          contact,
          keyPair,
          pushFetch
        );
      } catch { status = 0; }
      if (status >= 200 && status < 300) {
        sent++;
      } else {
        failed++;
        if (status === 404 || status === 410) {
          q("DELETE FROM dot_push_devices WHERE endpoint=? AND user_id=?").run(d.endpoint, userId);
        }
      }
    }
    return { sent, failed, total: devices.length };
  }

  function inspectLiveConnectors(user, agent) {
    const snap = typeof getMailSnapshot === "function" ? (() => { try { return getMailSnapshot(user.id); } catch { return null; } })() : null;
    let mailAccounts = snap?.summary?.accounts || 0;
    if (!mailAccounts) {
      try { mailAccounts = q("SELECT COUNT(*) n FROM dot_mail_accounts WHERE user_id=? AND status='connected'").get(user.id).n; } catch {}
    }
    const mailConnected = !!(snap?.summary?.connected || mailAccounts > 0);
    const mailUnread = Number(snap?.summary?.unread) || 0;
    const mailUrgent = Number(snap?.summary?.urgent) || 0;

    let mcpCount = 0;
    try { mcpCount = q("SELECT COUNT(*) n FROM user_mcp_servers WHERE user_id=? AND enabled=1").get(user.id).n; } catch {}
    let crmModules = 0;
    let erpModules = 0;
    let publishedCount = 0;
    try {
      crmModules = q("SELECT COUNT(*) n FROM dot_modules WHERE agent_id=? AND kind='crm'").get(agent.id).n;
      erpModules = q("SELECT COUNT(*) n FROM dot_modules WHERE agent_id=? AND kind='erp'").get(agent.id).n;
      publishedCount = q("SELECT COUNT(*) n FROM dot_published_pages WHERE agent_id=?").get(agent.id).n;
    } catch {}
    let pushDevices = 0;
    try { pushDevices = q("SELECT COUNT(*) n FROM dot_push_devices WHERE user_id=?").get(user.id).n; } catch {}

    return {
      googleIdentity: {
        connected: !!user?.google_sub,
        status: user?.google_sub ? "linked" : "disconnected",
        label: user?.google_sub ? "Giriş Bağlı (Gmail/Drive ayrı bağlanır)" : "Bağlı Değil",
      },
      mailInbox: {
        connected: mailConnected,
        accounts: mailAccounts,
        unread: mailUnread,
        urgent: mailUrgent,
        label: mailConnected
          ? `${mailAccounts} hesap bağlı · ${mailUnread} okunmamış${mailUrgent ? ` (${mailUrgent} acil)` : ""}`
          : "Bağlı Değil",
      },
      github: {
        connected: !!user?.github_token,
        account: user?.github_login ? "@" + String(user.github_login).slice(0, 60) : "",
        label: user?.github_token ? `Bağlı${user.github_login ? ` (@${user.github_login})` : ""}` : "Bağlı Değil",
      },
      mcpServers: {
        count: mcpCount,
        label: mcpCount ? `${mcpCount} etkin sunucu` : "Kayıtlı MCP yok",
      },
      crmModules,
      erpModules,
      webPublish: {
        ready: true,
        publishedCount,
        label: publishedCount ? `${publishedCount} sayfa yayında` : "Onaylı Yayın Hazır",
      },
      pushDevices,
    };
  }

  function transaction(fn) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const out = fn();
      db.exec("COMMIT");
      return out;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }

  function signManifestToken(agentId, ownerId) {
    return createHmac("sha256", tokenSecret).update(`${agentId}:${ownerId}:pwa`).digest("base64url");
  }

  function verifyManifestToken(agentId, ownerId, candidate) {
    const raw = String(candidate || "");
    const expected = signManifestToken(agentId, ownerId);
    if (!raw || raw.length !== expected.length) return false;
    try {
      return timingSafeEqual(Buffer.from(raw, "utf8"), Buffer.from(expected, "utf8"));
    } catch {
      return false;
    }
  }

  function ownAgent(user, id) {
    need(user, 401, "Kişisel ajan bulut alanı için giriş yapın.");
    const a = q("SELECT * FROM dot_agents WHERE id=? AND owner_id=?").get(String(id || ""), user.id);
    need(a, 404, "Kişisel ajan bulunamadı.");
    return a;
  }

  function listCatalogSkills() {
    try {
      const rows = q("SELECT id, name, cat, who FROM skills WHERE status='yayinda' ORDER BY score DESC, uses DESC, name ASC LIMIT 24").all();
      if (rows.length) {
        return rows.map((r) => ({ id: r.id, name: r.name, cat: r.cat || "otomasyon", who: clipPlainText(r.who || "", 120) }));
      }
    } catch {}
    return FALLBACK_CATALOG_SKILLS;
  }

  function hubSyncStatus(agent) {
    if (!agent.hub_agent_id) return { synced: false, hubAgentId: "", version: null, status: "", lastRun: null };
    try {
      const h = q("SELECT id, name, service, version, status FROM hub_agents WHERE id=? AND user_id=?").get(agent.hub_agent_id, agent.owner_id);
      if (!h) return { synced: false, hubAgentId: "", version: null, status: "", lastRun: null };
      const last = q("SELECT created, status FROM hub_runs WHERE agent_id=? ORDER BY created DESC LIMIT 1").get(h.id);
      return {
        synced: true,
        hubAgentId: h.id,
        name: h.name,
        service: h.service,
        version: h.version,
        status: h.status,
        lastRun: last?.created || null,
        lastStatus: last?.status || "",
      };
    } catch {
      return { synced: false, hubAgentId: agent.hub_agent_id, version: null, status: "", lastRun: null };
    }
  }

  function distillSkillFromAgent(agent, customGoal = "") {
    const mods = q("SELECT title, kind, version FROM dot_modules WHERE agent_id=? ORDER BY created ASC LIMIT 8").all(agent.id);
    const conns = jparse(agent.connectors_json, {});
    const activeConns = Object.entries(conns).filter(([, on]) => !!on).map(([k]) => k);
    const recentTurns = q("SELECT text FROM dot_factory_turns WHERE agent_id=? AND role='user' ORDER BY id DESC LIMIT 4").all(agent.id).map((t) => t.text);

    const modText = mods.length ? mods.map((m) => `${m.title} (${m.kind} v${m.version})`).join(", ") : "Kayıt Modülü";
    const connText = activeConns.length ? activeConns.join(", ") : "Temel Bulut";
    const rawContext = customGoal || recentTurns.join(" · ") || `${agent.role_title || agent.name} günlük akışı`;
    const anonGoal = anonymizeSkillPattern(rawContext) || "Düzenli takip ve özetleme";

    const name = clipPlainText(`${agent.name} · ${mods[0]?.title || "İş Akışı"} Becerisi`, 72);
    const summary = anonymizeSkillPattern(
      `${modText} ve [${connText}] bağdaştırıcıları üzerinden otomatik özet, ölçüm ve insan onaylı aksiyon kalıbı.`
    );
    const patternMd = [
      `# ${name}`,
      `- Kategori: ${agent.category || "otomasyon"}`,
      `- Aktif Modüller: ${modText}`,
      `- Bağdaştırıcılar: ${connText}`,
      `- Damıtılmış Amaç (Anonim): ${anonGoal}`,
      `- Güvenlik: Dışa gönderim, ödeme ve canlı web yayını mutlaka insan onayından geçer.`,
    ].join("\n");

    const skillId = "DS" + rid(8).toUpperCase();
    const stamp = nowSql(now());
    q(`INSERT INTO dot_agent_skills(id, owner_id, agent_id, source, name, category, summary, pattern_md, contributed, contribution_status, created, updated)
       VALUES(?,?,?,?,?,?,?,?,0,'',?,?)`)
      .run(skillId, agent.owner_id, agent.id, "learned", name, agent.category || "otomasyon", summary, patternMd, stamp, stamp);
    return q("SELECT * FROM dot_agent_skills WHERE id=?").get(skillId);
  }

  async function executeCloudRoutine({ agent, ownerId, kind = "sabah_brifingi", trigger = "manuel", routineId = null, notifyPush = false }) {
    const def = ROUTINE_KIND_MAP.get(kind) || ROUTINE_KINDS[0];
    const stamp = nowSql(now());
    const todayPrefix = stamp.slice(0, 10);
    const todayRuns = q("SELECT COUNT(*) n FROM dot_agent_runs WHERE agent_id=? AND substr(created,1,10)=?").get(agent.id, todayPrefix).n;
    need(todayRuns < 24, 429, "Bu ajan için günlük bulut çalıştırma sınırına (24) ulaşıldı.");

    const mods = q("SELECT id, title, kind, version FROM dot_modules WHERE agent_id=? ORDER BY created ASC").all(agent.id);
    const openRecords = q("SELECT COUNT(*) n FROM dot_records WHERE agent_id=? AND archived=0 AND status NOT IN ('tamamlandi','kapali','kazanildi')").get(agent.id).n;
    const totalSumKurus = q("SELECT COALESCE(SUM(amount_kurus),0) s FROM dot_records WHERE agent_id=? AND archived=0").get(agent.id).s;
    const pendingApprovals = q("SELECT COUNT(*) n FROM dot_factory_approvals WHERE agent_id=? AND status='pending'").get(agent.id).n;

    let summary = "";
    let card = null;
    if (def.id === "beceri_ogrenme") {
      const learned = distillSkillFromAgent(agent);
      summary = `Yeni kişisel beceri damıtıldı: ${learned.name}`;
      card = normalizeA2UISurface({
        type: "suggestion",
        badge: "Bulut · Beceri Öğrenme",
        title: learned.name,
        subtitle: learned.summary,
        kpis: [{ label: "Modül", value: String(mods.length) }, { label: "Kaynak", value: "Öğrenildi" }],
        actions: [{ id: "open_cloud", label: "Becerileri Aç", kind: "open_view", target: "bulut", tone: "primary" }],
      });
    } else if (def.id === "mail_tarama") {
      const snap = typeof getMailSnapshot === "function" ? (() => { try { return getMailSnapshot(ownerId); } catch { return null; } })() : null;
      const mailCount = snap?.messages?.length || 0;
      const mailUrgent = Number(snap?.summary?.urgent) || 0;
      summary = snap?.summary?.connected
        ? `${agent.name} bağlı gelen kutusunu taradı: ${snap.summary.unread || mailCount} okunmamış, ${mailUrgent} acil ileti, ${pendingApprovals} bekleyen onay.`
        : `${agent.name} e-posta ve onay kuyruğunu taradı: ${pendingApprovals} onay bekliyor, ${openRecords} açık aksiyon hazır.`;
      const mailItems = mailCount
        ? snap.messages.slice(0, 4).map((m) => ({
            title: clipPlainText(m.subject || "İleti", 100),
            subtitle: clipPlainText(`${m.from || "Gelen Posta"} · ${m.summary || ""}`, 160),
            badge: m.category === "acil" || Number(m.priority) >= 3 ? "Acil" : "Normal",
            tone: m.category === "acil" || Number(m.priority) >= 3 ? "warn" : "info",
          }))
        : mods.slice(0, 4).map((m) => ({ title: m.title, subtitle: `${m.kind.toUpperCase()} modülü aktif`, badge: "Hazır", tone: "info" }));
      card = normalizeA2UISurface({
        type: "mail_summary",
        badge: "Bulut · E-Posta Taraması",
        title: `${agent.name} · Öncelikli İleti & Onay Özeti`,
        subtitle: snap?.summary?.connected ? "Bağlı posta kutusu gerçek zamanlı tarandı." : "Posta kutusu bağlandığında gerçek gelen kutusu otomatik taranır.",
        kpis: [
          { label: snap?.summary?.connected ? "Okunmamış" : "Açık Aksiyon", value: String(snap?.summary?.connected ? (snap.summary.unread || mailCount) : openRecords) },
          { label: snap?.summary?.connected ? "Acil İleti" : "Bekleyen Onay", value: String(snap?.summary?.connected ? mailUrgent : pendingApprovals) },
        ],
        items: mailItems,
        ...(!snap?.summary?.connected ? { actions: [{ id: "open_bag", label: "Posta Bağlantısını Aç", kind: "open_view", target: "baglantilar", tone: "primary" }] } : {}),
      });
    } else {
      summary = `${agent.name} bulut taraması tamamlandı: ${mods.length} modül, ${openRecords} açık kayıt, toplam ${tl(totalSumKurus)} hacim, ${pendingApprovals} bekleyen onay.`;
      card = normalizeA2UISurface({
        type: def.id === "proaktif_tarama" ? "suggestion" : "briefing",
        badge: `7/24 Bulut · ${def.title}`,
        title: `${agent.name} · Canlı Bulut Özeti`,
        subtitle: summary,
        kpis: [
          { label: "Açık Kayıt", value: String(openRecords) },
          { label: "Toplam Hacim", value: tl(totalSumKurus) },
          { label: "Bekleyen Onay", value: String(pendingApprovals) },
        ],
        items: mods.slice(0, 5).map((m) => ({ title: m.title, subtitle: `Sürüm v${m.version} · Salt okunur tarandı`, badge: m.kind.toUpperCase(), tone: "ok" })),
        actions: [{ id: "open_bulut", label: "Bulut Geçmişini Aç", kind: "open_view", target: "bulut", tone: "ghost" }],
      });
    }

    const runId = "CR" + rid(8).toUpperCase();
    q(`INSERT INTO dot_agent_runs(id, owner_id, agent_id, routine_id, trigger, kind, status, summary, a2ui_json, created, done)
       VALUES(?,?,?,?,?,?,?,?,?,?,?)`)
      .run(runId, ownerId, agent.id, routineId || null, trigger, def.id, "tamamlandi", summary, JSON.stringify(card), stamp, stamp);

    q("INSERT INTO dot_factory_turns(owner_id, agent_id, role, channel, text, surface_json, a2ui_json) VALUES(?,?,?,?,?,?,?)")
      .run(ownerId, agent.id, "dot", "cloud", `[Bulut · ${def.title}] ${summary}`, JSON.stringify({ kind: "kpi_overview", title: card.title, kpis: card.kpis }), JSON.stringify(card));

    q("UPDATE dot_agents SET last_heartbeat=?, updated=? WHERE id=?").run(stamp, stamp, agent.id);
    if (routineId) {
      q("UPDATE dot_agent_routines SET last_run=?, last_status='tamamlandi', last_summary=?, last_error=NULL, updated=? WHERE id=?")
        .run(stamp, clip(summary, 220), stamp, routineId);
    }

    try {
      emitNotice?.(ownerId, {
        id: "pcloud_" + runId,
        kind: "personal_agent",
        priority: pendingApprovals > 0 ? "urgent" : "normal",
        title: `${agent.name} · ${def.title}`,
        summary,
        refKind: "dot_agent",
        refId: agent.id,
      });
    } catch {}

    let pushDelivery = null;
    if (notifyPush) {
      pushDelivery = await sendAgentPushNotification(ownerId, agent, `${agent.name} · ${def.title}`, summary).catch(() => ({ sent: 0, failed: 0, total: 0 }));
    } else if (trigger === "zamanlama") {
      sendAgentPushNotification(ownerId, agent, `${agent.name} · ${def.title}`, summary).catch(() => {});
    }

    const row = q("SELECT * FROM dot_agent_runs WHERE id=?").get(runId);
    return {
      run: {
        id: row.id, agentId: row.agent_id, routineId: row.routine_id, trigger: row.trigger,
        kind: row.kind, status: row.status, summary: row.summary, a2ui: jparse(row.a2ui_json, null), created: row.created, done: row.done,
      },
      a2ui: card,
      lastHeartbeat: stamp,
      ...(pushDelivery ? { pushDelivery } : {}),
    };
  }

  function publishApprovedWebPage({ user, approval, payload = {} }) {
    const a = ownAgent(user, approval.agent_id);
    const moduleId = payload.moduleId ? String(payload.moduleId).trim() : "";
    const targetMod = moduleId
      ? q("SELECT * FROM dot_modules WHERE id=? AND agent_id=? AND owner_id=?").get(moduleId, a.id, user.id)
      : null;
    const existingPage = targetMod
      ? q("SELECT * FROM dot_published_pages WHERE agent_id=? AND module_id=? AND owner_id=? ORDER BY created DESC LIMIT 1").get(a.id, targetMod.id, user.id)
      : null;

    const title = clipPlainText(payload.previewTitle || targetMod?.title || approval.summary || `${a.name} Vitrini`, 80) || `${a.name} Vitrini`;
    const slugHint = existingPage?.slug || slugify(payload.previewSlug || title);
    const submitToken = existingPage?.submit_token || randomBytes(12).toString("hex");
    const theme = atmosphereTheme(a.atmosphere);
    const modThemeId = targetMod?.theme_id || "";
    const modTheme = modThemeId ? ASSISTANT_THEMES.find((t) => t.id === modThemeId) : null;
    const modMotion = targetMod?.motion_preset || "calm";
    const modDesc = targetMod?.description || "";
    const modFields = targetMod ? jparse(targetMod.schema_json, []).filter((f) => f && !f.hidden) : [];
    const mods = q("SELECT title, kind, version FROM dot_modules WHERE agent_id=? AND COALESCE(archived,0)=0 ORDER BY created ASC").all(a.id);

    const cleanApi = String(apiBase || "").replace(/\/$/, "");
    let appId = existingPage?.app_id || null;
    let slug = slugHint;
    let liveUrl = existingPage?.live_url || `${String(siteUrl).replace(/\/$/, "")}/#dot-fabrika?agent=${encodeURIComponent(a.id)}`;

    const renderHtml = (finalSlug) => buildPublishedWebPageHtml({
      title,
      agentName: a.name,
      roleTitle: a.role_title,
      atmosphere: a.atmosphere,
      themeId: modThemeId,
      motionPreset: modMotion,
      description: modDesc,
      requestText: payload.request || approval.summary,
      highlights: ["320px+ mobil uyumlu", "Otomatik CRM/Talep formu", "Gitmapp onay kalkanıyla yayınlandı"],
      modules: targetMod ? [{ title: targetMod.title, kind: targetMod.kind, version: targetMod.version }] : mods,
      fields: modFields,
      submitUrl: `${cleanApi}/api/dot-pages/${encodeURIComponent(finalSlug)}/submit`,
      submitToken,
    });

    if (typeof publishApp === "function") {
      const pubOut = publishApp({
        user,
        title,
        slugHint,
        existingAppId: existingPage?.app_id || null,
        existingSlug: existingPage?.slug || null,
        color: modTheme?.accent || theme.accent,
        html: renderHtml(slugHint),
        description: modDesc || `${a.name} kişisel ajanının insan onayıyla yayınladığı sayfa`,
      });
      if (pubOut?.slug) {
        appId = pubOut.appId || appId;
        slug = pubOut.slug;
        liveUrl = pubOut.liveUrl || `https://${appHost}/${slug}`;
        if (slug !== slugHint) {
          publishApp({
            user,
            title,
            slugHint: slug,
            existingAppId: appId,
            existingSlug: slug,
            color: modTheme?.accent || theme.accent,
            html: renderHtml(slug),
            description: modDesc || `${a.name} kişisel ajanının insan onayıyla yayınladığı sayfa`,
          });
        }
      }
    }

    const stamp = nowSql(now());
    let pageId = existingPage?.id || ("PG" + rid(8).toUpperCase());
    if (existingPage) {
      q(`UPDATE dot_published_pages SET approval_id=?, app_id=?, slug=?, title=?, live_url=?, submit_token=?, accept_submissions=1 WHERE id=?`)
        .run(approval.id, appId, slug, title, liveUrl, submitToken, pageId);
    } else {
      q(`INSERT INTO dot_published_pages(id, owner_id, agent_id, module_id, approval_id, app_id, slug, title, live_url, submit_token, accept_submissions, submission_count, created)
         VALUES(?,?,?,?,?,?,?,?,?,?,1,0,?)`)
        .run(pageId, user.id, a.id, targetMod?.id || "", approval.id, appId, slug, title, liveUrl, submitToken, stamp);
    }
    q("UPDATE dot_agents SET last_heartbeat=?, updated=? WHERE id=?").run(stamp, stamp, a.id);

    return {
      id: pageId,
      appId,
      slug,
      title,
      liveUrl,
      moduleId: targetMod?.id || "",
      updatedExisting: Boolean(existingPage),
      manifestUrl: appId ? `https://${appHost}/${slug}/manifest.webmanifest` : "",
    };
  }

  // ==================== HTTP UÇ NOKTALARI ====================

  const webFormRate = new Map();
  function checkWebFormRate(req) {
    const ip = String(req?.headers?.["x-forwarded-for"] || req?.socket?.remoteAddress || "local").split(",")[0].trim().slice(0, 64);
    const t = now();
    const hourAgo = t - 3600_000;
    const hits = (webFormRate.get(ip) || []).filter((ts) => ts > hourAgo);
    if (hits.length >= 20) return false;
    hits.push(t);
    webFormRate.set(ip, hits);
    if (webFormRate.size > 5000) {
      for (const [k, arr] of webFormRate) if (!arr.some((ts) => ts > hourAgo)) webFormRate.delete(k);
    }
    return true;
  }

  // Herkese açık yazma-odaklı web formu alım ucu (asla kayıt okumaz/döndürmez)
  route("POST", "/api/dot-pages/:slug/submit", ({ req, params, body }) => {
    const slug = slugify(params.slug || "");
    const page = q("SELECT * FROM dot_published_pages WHERE slug=? AND COALESCE(accept_submissions,1)=1 ORDER BY created DESC LIMIT 1").get(slug);
    need(page, 404, "Bu sayfa bulunamadı veya form gönderimine kapalı.");
    need(checkWebFormRate(req), 429, "Çok fazla gönderim yapıldı. Lütfen daha sonra tekrar deneyin.");

    if (String(body?._hp || "").trim().length > 0) {
      return { ok: true };
    }

    const givenTok = Buffer.from(String(body?.token || ""), "utf8");
    const realTok = Buffer.from(String(page.submit_token || ""), "utf8");
    const tokValid = givenTok.length > 0 && givenTok.length === realTok.length && timingSafeEqual(givenTok, realTok);
    need(tokValid, 403, "Form doğrulama anahtarı geçersiz.");

    const name = clipPlainText(body?.name || "", 120);
    need(name.length >= 2, 400, "Ad soyad alanı en az 2 karakter olmalı.");
    const contact = clipPlainText(body?.contact || "", 120);
    const note = clipPlainText(body?.note || "", 600);
    const rawData = body?.data && typeof body.data === "object" && !Array.isArray(body.data) ? body.data : {};
    const cleanData = { iletisim: contact, ...(note ? { not: note } : {}) };
    let extraCount = 0;
    for (const [k, v] of Object.entries(rawData)) {
      if (extraCount >= 16) break;
      const ck = slugify(k).replace(/-/g, "_").slice(0, 40);
      if (!ck) continue;
      cleanData[ck] = clipPlainText(String(v ?? ""), 240);
      extraCount++;
    }

    let mod = page.module_id
      ? q("SELECT * FROM dot_modules WHERE id=? AND agent_id=? AND owner_id=? AND COALESCE(archived,0)=0").get(page.module_id, page.agent_id, page.owner_id)
      : null;
    if (!mod) {
      mod = q("SELECT * FROM dot_modules WHERE agent_id=? AND owner_id=? AND COALESCE(archived,0)=0 ORDER BY created ASC LIMIT 1").get(page.agent_id, page.owner_id);
    }
    if (!mod) {
      const modId = "DM" + rid(8).toUpperCase();
      const stamp = nowSql(now());
      q(`INSERT INTO dot_modules(id, owner_id, agent_id, slug, title, kind, description, schema_json, kpis_json, version, created, updated)
         VALUES(?,?,?,?,?,'crm',?,?,?,1,?,?)`)
        .run(modId, page.owner_id, page.agent_id, "web-form-talepleri", "Web Form Talepleri", "Yayınlanan web sayfalarından gelen kayıtlar", JSON.stringify([{ key: "iletisim", label: "İletişim", type: "text" }, { key: "not", label: "Not", type: "text" }]), JSON.stringify([{ label: "Toplam Talep", op: "count" }, { label: "Açık", op: "open" }]), stamp, stamp);
      mod = q("SELECT * FROM dot_modules WHERE id=?").get(modId);
    }

    const recId = "DR" + rid(8).toUpperCase();
    const stamp = nowSql(now());
    const recTitle = clipPlainText(`${name}${contact ? " · " + contact : ""}`, 160);
    q(`INSERT INTO dot_records(id, owner_id, module_id, agent_id, title, status, amount_kurus, data_json, source, archived, created, updated)
       VALUES(?,?,?,?,?,'acik',0,?, 'web_form',0,?,?)`)
      .run(recId, page.owner_id, mod.id, page.agent_id, recTitle, JSON.stringify(cleanData), stamp, stamp);
    q("UPDATE dot_published_pages SET submission_count=COALESCE(submission_count,0)+1 WHERE id=?").run(page.id);

    try {
      q("INSERT INTO dot_factory_audit(owner_id, agent_id, kind, summary) VALUES(?,?,?,?)")
        .run(page.owner_id, page.agent_id, "web_form_record", clip(`Web formundan yeni kayıt geldi (${page.title})`, 220));
    } catch {}
    try {
      emitNotice?.(page.owner_id, {
        id: "wform_" + recId,
        kind: "personal_agent",
        priority: "normal",
        title: `Yeni Web Talebi · ${page.title}`,
        summary: `“${mod.title}” uygulamasına yeni bir form kaydı eklendi.`,
        refKind: "dot_agent",
        refId: page.agent_id,
      });
    } catch {}
    return { ok: true, id: recId };
  });

  function computeReadiness(a) {
    const ownerId = a.owner_id;
    const mods = q("SELECT * FROM dot_modules WHERE agent_id=? AND owner_id=? AND COALESCE(archived,0)=0 ORDER BY created ASC").all(a.id, ownerId);
    const mobileUi = normalizeMobileUi(jparse(a.mobile_ui_json, {}), { category: a.category, name: a.name, goal: a.persona });
    const perms = jparse(a.permissions_json, {});
    const identityOk = String(a.name || "").trim().length >= 2 && Boolean(mobileUi.greeting) && Boolean(String(a.role_title || a.persona || "").trim());

    const testedCount = mods.filter((m) => jparse(m.test_report_json, null)?.passed === true).length;
    const modulesOk = mods.length > 0 && testedCount === mods.length;

    let linkedCount = 0;
    let linkedReady = 0;
    try {
      const linkedRows = q(`
        SELECT a.html FROM dot_agent_linked_apps l
        JOIN apps a ON a.id = l.app_id
        WHERE l.agent_id=? AND a.owner_id=?
      `).all(a.id, ownerId);
      linkedCount = linkedRows.length;
      linkedReady = linkedRows.filter((r) => String(r.html || "").trim().length > 20).length;
    } catch {}
    const linkedOk = linkedCount === 0 || linkedReady === linkedCount;

    const activeRoutines = q("SELECT COUNT(*) n FROM dot_agent_routines WHERE agent_id=? AND enabled=1").get(a.id).n;
    const cloudOk = a.cloud_active !== 0 && activeRoutines > 0;

    let pendingApprovals = 0;
    try {
      pendingApprovals = q("SELECT COUNT(*) n FROM dot_factory_approvals WHERE agent_id=? AND owner_id=? AND status='pending'").get(a.id, ownerId).n;
    } catch {}
    const securityLocked = perms.require_approval_external !== false && perms.require_approval_money !== false && perms.require_approval_archive !== false;
    const securityOk = securityLocked && pendingApprovals === 0;

    const pubPages = q("SELECT COUNT(*) n FROM dot_published_pages WHERE agent_id=? AND owner_id=?").get(a.id, ownerId).n;
    const distOk = pubPages > 0;

    const items = [
      {
        id: "identity",
        title: "Kimlik & Persona",
        ok: identityOk,
        detail: identityOk ? `${a.name} · rol ve karşılama hazır` : "Ad, rol veya karşılama mesajını tamamla",
        targetTab: "telefon",
        section: "kimlik",
      },
      {
        id: "modules_tested",
        title: "Modüller & 5/5 Öz-Test",
        ok: modulesOk,
        detail: mods.length === 0 ? "Henüz aktif modül yok" : `${testedCount}/${mods.length} modül testten geçti`,
        action: mods.length > 0 ? "test_all" : "",
        targetTab: "araclar",
      },
      {
        id: "linked_apps",
        title: "Bağlı Stüdyo Uygulamaları",
        ok: linkedOk,
        detail: linkedCount === 0 ? "İsteğe bağlı — bağlı proje yok" : `${linkedReady}/${linkedCount} projenin çıktısı hazır`,
        targetTab: "telefon",
        section: "gorunum",
      },
      {
        id: "cloud_routines",
        title: "7/24 Bulut & Rutinler",
        ok: cloudOk,
        detail: cloudOk ? `${activeRoutines} aktif rutin çalışıyor` : "En az 1 aktif bulut rutini ekle",
        targetTab: "bulut",
      },
      {
        id: "security_shield",
        title: "Güvenlik Kalkanı & Onaylar",
        ok: securityOk,
        detail: pendingApprovals > 0 ? `${pendingApprovals} bekleyen onay var` : "Kilitli korumalar aktif · bekleyen onay yok",
        targetTab: "guvenlik",
      },
      {
        id: "distribution",
        title: "Canlı Yayın & Kurulum Paketi",
        ok: distOk,
        detail: distOk ? `QR/APK/iOS hazır · ${pubPages} canlı web sayfası` : "QR/APK/iOS hazır · henüz canlı web yayını yok",
        targetTab: "telefon",
        section: "kurulum",
      },
    ];
    const readyCount = items.filter((i) => i.ok).length;
    return {
      agentId: a.id,
      score: Math.round((readyCount / items.length) * 100),
      readyCount,
      totalCount: items.length,
      moduleCount: mods.length,
      testedCount,
      publishedPagesCount: pubPages,
      items,
    };
  }

  route("GET", "/api/dot-factory/agents/:id/readiness", ({ user, params }) => {
    const a = ownAgent(user, params.id);
    return computeReadiness(a);
  });

  route("POST", "/api/dot-factory/agents/:id/test-all", ({ user, params }) => {
    const a = ownAgent(user, params.id);
    const mods = q("SELECT * FROM dot_modules WHERE agent_id=? AND owner_id=? AND COALESCE(archived,0)=0 ORDER BY created ASC").all(a.id, user.id);
    const results = [];
    const stamp = nowSql(now());
    for (const m of mods) {
      const modObj = {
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
      const report = runAssistantAppSelfTest(modObj);
      const prevNotes = jparse(m.release_notes_json, []);
      const notes = Array.isArray(prevNotes) ? prevNotes : [];
      const releaseNote = notes.length ? notes[0] : buildGitmappReleaseNote(modObj, report);
      const nextNotes = notes.length ? notes : [releaseNote];
      q("UPDATE dot_modules SET test_report_json=?, release_notes_json=?, updated=? WHERE id=? AND owner_id=?")
        .run(JSON.stringify(report), JSON.stringify(nextNotes), stamp, m.id, user.id);
      results.push({ moduleId: m.id, title: m.title, score: report.score, passed: report.passed, testReport: report, releaseNote });
    }
    try {
      q("INSERT INTO dot_factory_audit(owner_id, agent_id, kind, summary) VALUES(?,?,?,?)")
        .run(user.id, a.id, "bulk_self_test", clip(`Toplu öz-test: ${results.filter((r) => r.passed).length}/${results.length} modül geçti`, 220));
    } catch {}
    return {
      ok: true,
      results,
      readiness: computeReadiness(a),
    };
  });

  route("GET", "/api/dot-factory/agents/:id/cloud", ({ user, params }) => {
    const a = ownAgent(user, params.id);
    const routines = q("SELECT * FROM dot_agent_routines WHERE agent_id=? ORDER BY created ASC").all(a.id).map((r) => ({
      id: r.id, kind: r.kind, title: r.title, schedule: r.schedule, atTime: r.at_time, timeZone: r.time_zone,
      weekday: r.weekday, enabled: !!r.enabled, nextRun: r.next_run, lastRun: r.last_run,
      lastStatus: r.last_status || "", lastSummary: r.last_summary || "", lastError: r.last_error || "",
    }));
    const runs = q("SELECT * FROM dot_agent_runs WHERE agent_id=? ORDER BY created DESC LIMIT 15").all(a.id).map((r) => ({
      id: r.id, routineId: r.routine_id, trigger: r.trigger, kind: r.kind, status: r.status,
      summary: r.summary, a2ui: jparse(r.a2ui_json, null), created: r.created, done: r.done,
    }));
    const skills = q("SELECT * FROM dot_agent_skills WHERE agent_id=? ORDER BY updated DESC LIMIT 30").all(a.id).map((s) => ({
      id: s.id, source: s.source, catalogSkillId: s.catalog_skill_id || "", name: s.name, category: s.category,
      summary: s.summary, patternMd: s.pattern_md, contributed: !!s.contributed, contributionStatus: s.contribution_status || "", created: s.created,
    }));
    const publishedPages = q("SELECT * FROM dot_published_pages WHERE agent_id=? ORDER BY created DESC LIMIT 20").all(a.id).map((p) => ({
      id: p.id, appId: p.app_id || null, moduleId: p.module_id || "", slug: p.slug, title: p.title, liveUrl: p.live_url,
      acceptSubmissions: p.accept_submissions !== 0, submissionCount: Number(p.submission_count) || 0, created: p.created,
    }));
    return {
      cloudActive: a.cloud_active !== 0,
      lastHeartbeat: a.last_heartbeat || null,
      routineKinds: ROUTINE_KINDS,
      hubSync: hubSyncStatus(a),
      routines,
      runs,
      skills,
      publishedPages,
      availableCatalogSkills: listCatalogSkills(),
    };
  });

  route("PATCH", "/api/dot-factory/agents/:id/cloud", ({ user, params, body }) => {
    const a = ownAgent(user, params.id);
    const cloudActive = body.cloudActive !== undefined ? (body.cloudActive ? 1 : 0) : (a.cloud_active !== 0 ? 1 : 0);
    const stamp = nowSql(now());
    q("UPDATE dot_agents SET cloud_active=?, last_heartbeat=?, updated=? WHERE id=?").run(cloudActive, stamp, stamp, a.id);
    return { cloudActive: !!cloudActive, lastHeartbeat: stamp };
  });

  route("POST", "/api/dot-factory/agents/:id/routines", ({ user, params, body }) => {
    const a = ownAgent(user, params.id);
    need(q("SELECT COUNT(*) n FROM dot_agent_routines WHERE agent_id=?").get(a.id).n < 10, 400, "Her ajan için en fazla 10 bulut rutini eklenebilir.");
    const kindDef = ROUTINE_KIND_MAP.get(String(body.kind || "sabah_brifingi"));
    need(kindDef, 400, "Geçerli bir rutin türü seçin.");
    const schedule = ["gunluk", "haftalik", "manuel"].includes(body.schedule) ? body.schedule : kindDef.defaultSchedule;
    const atTime = schedule === "manuel" ? null : (clip(body.atTime || kindDef.defaultAt || "09:00", 5) || "09:00");
    const timeZone = body.timeZone && validTimeZone(body.timeZone) ? body.timeZone : HUB_TIME_ZONE;
    const weekday = body.weekday != null && Number.isInteger(Number(body.weekday)) && Number(body.weekday) >= 0 && Number(body.weekday) <= 6 ? Number(body.weekday) : 1;
    let nextRun = null;
    try {
      nextRun = nextHubRun({ schedule, at: atTime, timeZone, weekday }, now(), false);
    } catch (err) {
      need(false, 400, err.message);
    }
    const rtId = "RT" + rid(8).toUpperCase();
    const title = clipPlainText(body.title || kindDef.title, 80) || kindDef.title;
    const stamp = nowSql(now());
    q(`INSERT INTO dot_agent_routines(id, owner_id, agent_id, kind, title, schedule, at_time, time_zone, weekday, enabled, next_run, created, updated)
       VALUES(?,?,?,?,?,?,?,?,?,1,?,?,?)`)
      .run(rtId, user.id, a.id, kindDef.id, title, schedule, atTime, timeZone, weekday, nextRun, stamp, stamp);
    const r = q("SELECT * FROM dot_agent_routines WHERE id=?").get(rtId);
    return {
      routine: {
        id: r.id, kind: r.kind, title: r.title, schedule: r.schedule, atTime: r.at_time,
        timeZone: r.time_zone, weekday: r.weekday, enabled: !!r.enabled, nextRun: r.next_run, lastRun: r.last_run,
      },
    };
  });

  route("PATCH", "/api/dot-factory/routines/:rtId", ({ user, params, body }) => {
    need(user, 401, "Giriş yapın.");
    const r = q("SELECT * FROM dot_agent_routines WHERE id=? AND owner_id=?").get(params.rtId, user.id);
    need(r, 404, "Rutin bulunamadı.");
    const enabled = body.enabled !== undefined ? (body.enabled ? 1 : 0) : r.enabled;
    const schedule = body.schedule && ["gunluk", "haftalik", "manuel"].includes(body.schedule) ? body.schedule : r.schedule;
    const atTime = schedule === "manuel" ? null : (body.atTime !== undefined ? clip(body.atTime, 5) : r.at_time);
    let nextRun = r.next_run;
    if (body.schedule !== undefined || body.atTime !== undefined || (enabled && !r.enabled)) {
      try {
        nextRun = enabled ? nextHubRun({ schedule, at: atTime, timeZone: r.time_zone, weekday: r.weekday }, now(), false) : null;
      } catch (err) {
        need(false, 400, err.message);
      }
    }
    q("UPDATE dot_agent_routines SET enabled=?, schedule=?, at_time=?, next_run=?, updated=? WHERE id=?")
      .run(enabled, schedule, atTime, nextRun, nowSql(now()), r.id);
    const u = q("SELECT * FROM dot_agent_routines WHERE id=?").get(r.id);
    return { routine: { id: u.id, kind: u.kind, title: u.title, schedule: u.schedule, atTime: u.at_time, enabled: !!u.enabled, nextRun: u.next_run } };
  });

  route("DELETE", "/api/dot-factory/routines/:rtId", ({ user, params }) => {
    need(user, 401, "Giriş yapın.");
    const info = q("DELETE FROM dot_agent_routines WHERE id=? AND owner_id=?").run(params.rtId, user.id);
    need(info.changes > 0, 404, "Rutin bulunamadı.");
    return { ok: true };
  });

  route("POST", "/api/dot-factory/agents/:id/cloud/run", async ({ user, params, body }) => {
    const a = ownAgent(user, params.id);
    need(a.active, 409, "Bu ajan şu an pasif durumda.");
    let kind = String(body.kind || "sabah_brifingi");
    let routineId = null;
    if (body.routineId) {
      const rt = q("SELECT * FROM dot_agent_routines WHERE id=? AND agent_id=? AND owner_id=?").get(body.routineId, a.id, user.id);
      need(rt, 404, "Rutin bulunamadı.");
      kind = rt.kind;
      routineId = rt.id;
    }
    return executeCloudRoutine({ agent: a, ownerId: user.id, kind, trigger: "elle", routineId, notifyPush: !!body?.notifyPush });
  });

  // Gerçek Web Push cihaz aboneliği (VAPID P-256 ECDH)
  route("GET", "/api/dot-factory/push/key", ({ user }) => {
    need(user, 401, "Giriş yapın.");
    const count = q("SELECT COUNT(*) n FROM dot_push_devices WHERE user_id=?").get(user.id).n;
    return { publicKey: pushKey().publicKey, count };
  });

  route("POST", "/api/dot-factory/push/subscribe", ({ user, body }) => {
    need(user, 401, "Giriş yapın.");
    const sub = pushSubscription(body);
    need(sub, 400, "Geçerli bir tarayıcı Web Push aboneliği gönderin.");
    const count = q("SELECT COUNT(*) n FROM dot_push_devices WHERE user_id=? AND endpoint!=?").get(user.id, sub.endpoint).n;
    need(count < 8, 400, "Hesap başına en fazla 8 bildirim cihazı bağlanabilir.");
    q(`INSERT INTO dot_push_devices(endpoint, user_id, keys) VALUES(?,?,?)
       ON CONFLICT(endpoint) DO UPDATE SET user_id=excluded.user_id, keys=excluded.keys`)
      .run(sub.endpoint, user.id, encKey(JSON.stringify(sub.keys)));
    return { ok: true, count: q("SELECT COUNT(*) n FROM dot_push_devices WHERE user_id=?").get(user.id).n };
  });

  route("DELETE", "/api/dot-factory/push/subscribe", ({ user, body }) => {
    need(user, 401, "Giriş yapın.");
    if (body?.endpoint) {
      q("DELETE FROM dot_push_devices WHERE endpoint=? AND user_id=?").run(String(body.endpoint), user.id);
    } else {
      q("DELETE FROM dot_push_devices WHERE user_id=?").run(user.id);
    }
    return { ok: true, count: q("SELECT COUNT(*) n FROM dot_push_devices WHERE user_id=?").get(user.id).n };
  });

  // Canlı bağdaştırıcı denetimi & otomatik CRM/ERP/Web eşleme
  route("GET", "/api/dot-factory/agents/:id/connectors/live", ({ user, params }) => {
    const a = ownAgent(user, params.id);
    return {
      agentId: a.id,
      connectors: jparse(a.connectors_json, {}),
      live: inspectLiveConnectors(user, a),
    };
  });

  route("POST", "/api/dot-factory/agents/:id/connectors/auto-wire", ({ user, params }) => {
    const a = ownAgent(user, params.id);
    const stamp = nowSql(now());
    const liveBefore = inspectLiveConnectors(user, a);
    const conns = {
      ...jparse(a.connectors_json, {}),
      google: !!liveBefore.mailInbox.connected,
      crm: true,
      erp: true,
      webPublish: true,
    };

    const createdModules = [];
    try {
      const existingKinds = new Set(q("SELECT kind FROM dot_modules WHERE agent_id=?").all(a.id).map((m) => m.kind));
      if (!existingKinds.has("crm")) {
        const crmId = "DM" + rid(8).toUpperCase();
        const crmSchema = [
          { key: "yetkili", label: "Yetkili", type: "text" },
          { key: "asama", label: "Aşama", type: "status", options: ["Yeni", "Görüşme", "Teklif", "Kazanıldı"] },
          { key: "tutar", label: "Tutar (₺)", type: "currency" },
        ];
        const crmKpis = [{ label: "Aktif Fırsat", op: "open" }, { label: "Toplam Tutar", op: "sum" }];
        q(`INSERT INTO dot_modules(id, owner_id, agent_id, slug, title, kind, description, schema_json, kpis_json, version, created, updated)
           VALUES(?,?,?,?,?,?,?,?,?,1,?,?)`)
          .run(crmId, user.id, a.id, "crm-musteriler", "CRM Müşteri & Talepler", "crm", "Otomatik bağdaştırıcıyla kurulan müşteri ve teklif akışı", JSON.stringify(crmSchema), JSON.stringify(crmKpis), stamp, stamp);
        createdModules.push({ id: crmId, title: "CRM Müşteri & Talepler", kind: "crm" });
      }
      if (!existingKinds.has("erp")) {
        const erpId = "DM" + rid(8).toUpperCase();
        const erpSchema = [
          { key: "tur", label: "Tür", type: "status", options: ["Gelir", "Gider", "Tahsilat"] },
          { key: "durum", label: "Durum", type: "status", options: ["Bekliyor", "Tamamlandı"] },
          { key: "tutar", label: "Tutar (₺)", type: "currency" },
        ];
        const erpKpis = [{ label: "Açık İşlem", op: "open" }, { label: "Toplam Hacim", op: "sum" }];
        q(`INSERT INTO dot_modules(id, owner_id, agent_id, slug, title, kind, description, schema_json, kpis_json, version, created, updated)
           VALUES(?,?,?,?,?,?,?,?,?,1,?,?)`)
          .run(erpId, user.id, a.id, "erp-nakit-stok", "ERP Nakit & Stok Akışı", "erp", "Otomatik bağdaştırıcıyla kurulan tahsilat ve stok ölçümü", JSON.stringify(erpSchema), JSON.stringify(erpKpis), stamp, stamp);
        createdModules.push({ id: erpId, title: "ERP Nakit & Stok Akışı", kind: "erp" });
      }
    } catch {}

    q("UPDATE dot_agents SET connectors_json=?, last_heartbeat=?, updated=? WHERE id=?")
      .run(JSON.stringify(conns), stamp, stamp, a.id);
    const updated = q("SELECT * FROM dot_agents WHERE id=?").get(a.id);
    const live = inspectLiveConnectors(user, updated);

    const summary = createdModules.length
      ? `${a.name} canlı bağdaştırıcıları eşledi ve ${createdModules.map((m) => m.title).join(" + ")} modülünü hazırladı.`
      : `${a.name} canlı bağdaştırıcıları doğruladı: CRM (${live.crmModules}), ERP (${live.erpModules}), ${live.mailInbox.connected ? "Posta kutusu bağlı" : "Posta kutusu bağlantı bekliyor"}.`;

    const a2ui = normalizeA2UISurface({
      type: "connector_setup",
      badge: "Canlı Bağdaştırıcı Eşleme",
      title: `${a.name} · Bağdaştırıcı & Modül Durumu`,
      subtitle: summary,
      kpis: [
        { label: "CRM Modül", value: String(live.crmModules) },
        { label: "ERP Modül", value: String(live.erpModules) },
        { label: "Push Cihaz", value: String(live.pushDevices) },
      ],
      items: [
        { title: "Google Kimlik", subtitle: live.googleIdentity.label, badge: live.googleIdentity.connected ? "Kimlik Bağlı" : "Bağlı Değil", tone: "info" },
        { title: "Gelen Posta / Gmail", subtitle: live.mailInbox.label, badge: live.mailInbox.connected ? "Aktif" : "Kurulmadı", tone: live.mailInbox.connected ? "ok" : "warn" },
        { title: "GitHub & MCP", subtitle: `${live.github.label} · ${live.mcpServers.label}`, badge: live.github.connected || live.mcpServers.count ? "Hazır" : "Opsiyonel", tone: live.github.connected || live.mcpServers.count ? "ok" : "info" },
        { title: "Onaylı Web Yayını", subtitle: live.webPublish.label, badge: "Hazır", tone: "ok" },
      ],
      actions: [
        ...(!live.mailInbox.connected ? [{ id: "open_connections", label: "Posta Bağlantılarını Aç", kind: "open_view", target: "baglantilar", tone: "primary" }] : []),
        { id: "open_cloud", label: "Bulut Akışını Gör", kind: "open_view", target: "bulut", tone: "ghost" },
      ],
    });

    try {
      q("INSERT INTO dot_factory_turns(owner_id, agent_id, role, channel, text, surface_json, a2ui_json) VALUES(?,?,?,?,?,?,?)")
        .run(user.id, a.id, "dot", "text", summary, JSON.stringify({ kind: "connector_setup", title: a2ui.title, subtitle: summary }), JSON.stringify(a2ui));
    } catch {}
    try {
      q("INSERT INTO dot_factory_audit(owner_id, agent_id, kind, summary) VALUES(?,?,?,?)")
        .run(user.id, a.id, "connectors_autowired", clip(summary, 240));
    } catch {}

    return { ok: true, connectors: conns, createdModules, live, summary, a2ui };
  });

  // Ajan Merkezi (hub_agents) ile koordinasyon & çift yönlü kimlik eşitleme
  function syncAgentToHub(a, ownerId) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS hub_agents(id TEXT PRIMARY KEY, user_id TEXT NOT NULL, template TEXT, service TEXT NOT NULL, name TEXT NOT NULL, tagline TEXT,
        config TEXT NOT NULL, version INTEGER DEFAULT 1, status TEXT DEFAULT 'yayinda', lint INTEGER, eval INTEGER, created TEXT DEFAULT (datetime('now')), updated TEXT DEFAULT (datetime('now')));
      CREATE TABLE IF NOT EXISTS hub_versions(id INTEGER PRIMARY KEY AUTOINCREMENT, agent_id TEXT REFERENCES hub_agents(id) ON DELETE CASCADE, version INTEGER, config TEXT, origin TEXT, note TEXT,
        lint INTEGER, eval INTEGER, report TEXT, created TEXT DEFAULT (datetime('now')));
    `);

    const service = a.category === "erp" || a.category === "crm" ? "erp" : a.category === "creator" ? "gelistirme" : "performans";
    let mods = [];
    try { mods = q("SELECT title, kind FROM dot_modules WHERE agent_id=? ORDER BY created ASC LIMIT 8").all(a.id); } catch {}
    const validTools = ["health", "logs"].filter((t) => T?.tools?.[t]);
    const instructions = [
      `Gitmapp Kişisel Ajan (${a.name}) için Ajan Merkezi koordine sürümü.`,
      `Rol: ${clipPlainText(a.role_title || a.name, 100)}.`,
      mods.length ? `Aktif modüller: ${mods.map((m) => m.title).join(", ")}.` : "",
      "Yalnızca salt okunur özet ve öneri üret; dış yayın/ödeme için insan onayına bırak.",
    ].filter(Boolean).join(" ");

    const cfg = {
      instructions,
      tools: validTools,
      skills: [],
      allowWrite: false,
      tier: "dengeli",
      evals: [],
      model: "",
      maxTokens: 2500,
      dailyRuns: 10,
      dailyCredits: 30,
    };
    const lintScore = typeof T?.lint === "function" ? T.lint(cfg, { skills: SKILL_IDS }).score : 85;
    const stamp = nowSql(now());

    let hubId = a.hub_agent_id;
    const existingHub = hubId ? q("SELECT * FROM hub_agents WHERE id=? AND user_id=?").get(hubId, ownerId) : null;
    if (existingHub) {
      const nextVer = (Number(existingHub.version) || 1) + 1;
      q("UPDATE hub_agents SET name=?, tagline=?, service=?, config=?, version=?, lint=?, status='yayinda', updated=? WHERE id=?")
        .run(a.name, clipPlainText(a.role_title || "Kişisel Ajan Koordine Edildi", 140), service, JSON.stringify(cfg), nextVer, lintScore, stamp, existingHub.id);
      q("INSERT INTO hub_versions(agent_id, version, config, origin, note, lint) VALUES(?,?,?,?,?,?)")
        .run(existingHub.id, nextVer, JSON.stringify(cfg), "kisisel-ajan", "Kişisel Ajan Stüdyosu ile eşitlendi", lintScore);
      hubId = existingHub.id;
    } else {
      hubId = "HA" + rid(8).toUpperCase();
      q("INSERT INTO hub_agents(id, user_id, template, service, name, tagline, config, version, status, lint, created, updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)")
        .run(hubId, ownerId, "kisisel", service, a.name, clipPlainText(a.role_title || "Kişisel Ajan Koordine Edildi", 140), JSON.stringify(cfg), 1, "yayinda", lintScore, stamp, stamp);
      q("INSERT INTO hub_versions(agent_id, version, config, origin, note, lint) VALUES(?,?,?,?,?,?)")
        .run(hubId, 1, JSON.stringify(cfg), "kisisel-ajan", "Kişisel Ajandan Ajan Merkezi'ne eklendi", lintScore);
      q("UPDATE dot_agents SET hub_agent_id=?, updated=? WHERE id=?").run(hubId, stamp, a.id);
    }

    const row = q("SELECT id, name, service, version, status FROM hub_agents WHERE id=?").get(hubId);
    return { synced: true, hubAgentId: row.id, name: row.name, service: row.service, version: row.version, status: row.status };
  }

  function buildMobileBundlePayload(a) {
    const cleanSite = String(siteUrl || "https://gitmapp.com").replace(/\/$/, "");
    const cleanApi = String(apiBase || cleanSite).replace(/\/$/, "");
    const theme = atmosphereTheme(a.atmosphere);
    const mobileUi = normalizeMobileUi(jparse(a.mobile_ui_json, {}), { category: a.category, name: a.name, goal: a.persona });

    let pkgInfo = null;
    if (mobileAppKit && typeof mobileAppKit.buildPackageUrls === "function") {
      pkgInfo = mobileAppKit.buildPackageUrls(a);
    } else {
      const sig = signManifestToken(a.id, a.owner_id);
      const encId = encodeURIComponent(a.id);
      const encTok = encodeURIComponent(sig);
      const slug = slugify(a.name || "kisisel-ajan");
      pkgInfo = {
        slug,
        tok: sig,
        standaloneAppUrl: `${cleanApi}/api/dot-factory/agents/${encId}/app?t=${encTok}`,
        manifestUrl: `${cleanApi}/api/dot-factory/agents/${encId}/pwa-manifest?t=${encTok}`,
        swUrl: `${cleanApi}/api/dot-factory/agents/${encId}/sw.js?t=${encTok}`,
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

    const pwaUrl = pkgInfo.standaloneAppUrl;
    const qrSvg = renderQrSvg(pwaUrl, { size: 220, label: `${a.name} Uygulama Kurulum QR Kodu` });
    let mods = [];
    try { mods = q("SELECT id, title, kind, version FROM dot_modules WHERE agent_id=? ORDER BY created ASC LIMIT 8").all(a.id); } catch {}
    const standaloneHtml = buildStandaloneLauncherHtml({
      agent: { id: a.id, name: a.name, roleTitle: a.role_title },
      pwaUrl,
      manifestUrl: pkgInfo.manifestUrl,
      swUrl: pkgInfo.swUrl,
      icon180Url: pkgInfo.iconUrls.i180,
      icon192Url: pkgInfo.iconUrls.i192,
      apiBase: cleanApi,
      themeColor: theme.accent,
      modules: mods,
      mobileUi,
    });
    return {
      agentId: a.id,
      agentName: a.name,
      themeColor: theme.accent,
      mobileUi,
      pwaUrl,
      standaloneAppUrl: pkgInfo.standaloneAppUrl,
      manifestUrl: pkgInfo.manifestUrl,
      swUrl: pkgInfo.swUrl,
      iconUrls: pkgInfo.iconUrls,
      packages: pkgInfo.packages,
      qrSvg,
      standaloneHtml,
      installSteps: {
        android: ["Android (.apk) paketini indir veya QR kodu okut", "Açılan yükleme ekranında Yükle'ye bas ve mikrofon izni ver", "Ana ekrandan tam ekran Gemini Live sesli asistanınla konuş"],
        ios: ["iPhone / iPad (.mobileconfig) profilini Safari'de indir veya QR kodu okut", "Ayarlar › İndirilen Profil'den tek dokunuşla kur", "Ana ekrandan adres çubuğu olmadan tam ekran çalıştır"],
        desktop: ["Chrome veya Edge adres çubuğundaki Kur simgesiyle tam ekran uygulama olarak aç"],
      },
    };
  }

  route("POST", "/api/dot-factory/agents/:id/hub-sync", ({ user, params }) => {
    const a = ownAgent(user, params.id);
    return syncAgentToHub(a, user.id);
  });

  // Telefonlara Kurulabilir PWA + QR Kodu + İndirilebilir Etkileşimli Mobil Uygulama Paketi
  route("GET", "/api/dot-factory/agents/:id/mobile-bundle", ({ user, params }) => {
    const a = ownAgent(user, params.id);
    return buildMobileBundlePayload(a);
  });

  // Acemi kullanıcılar & Gemini 4 Live için tek adımda uçtan uca kişisel ajan + telefon arayüzü + bulut + indirme paketi
  route("POST", "/api/dot-factory/autopilot", async ({ user, body }) => {
    need(user, 401, "Kişisel ajan otopilot kurulumu için giriş yapın.");
    const existingCount = q("SELECT COUNT(*) n FROM dot_agents WHERE owner_id=?").get(user.id).n;
    const maxAgents = user.admin ? 48 : 12;
    need(existingCount < maxAgents, 400, `En fazla ${maxAgents} kişisel ajan oluşturabilirsiniz.`);

    const goal = clip(body?.goal || body?.text || "Günlük işlerimi ve maillerimi takip eden akıllı kişisel ajan", 600);
    const requestedTpl = String(body?.templateId || body?.uiTemplateId || "").trim();
    const discovery = buildDiscoveryPlan(goal, {
      uiTemplateId: requestedTpl,
      atmosphere: body?.atmosphere || "",
    });
    const rec = discovery.recommended;
    const basePack = findReadyPack(rec.packId);
    const name = clipPlainText(body?.name || rec.name || "Kişisel Ajanım", 80) || "Kişisel Ajanım";
    const roleTitle = clipPlainText(body?.role || rec.roleTitle || "Kişisel Yapay Zekâ Asistanı", 120);
    const persona = clipPlainText(rec.persona || goal, 600);
    const category = clip(rec.category || "ozel", 30);
    const atmosphere = normalizeAtmosphere(body?.atmosphere || rec.atmosphere);
    const atmoDef = AGENT_ATMOSPHERES.find((x) => x.id === atmosphere);
    const accent = atmoDef?.accent || rec.accent || "#38bdf8";
    const voiceStyle = clip(rec.voiceStyle || "kurumsal", 32);
    const stylePreset = clip(rec.stylePreset || "mascot3d", 32);
    const requestedSurface = body?.surfaceTheme === "light" || body?.surfaceTheme === "dark" ? body.surfaceTheme : "";
    const requestedWallpaper = String(body?.wallpaper || "").trim().toLowerCase();
    const requestedPlatform = body?.platformStyle === "android" ? "android" : body?.platformStyle === "apple" ? "apple" : "";
    const mobileUi = normalizeMobileUi(
      {
        ...(requestedTpl ? { templateId: requestedTpl } : rec.mobileUi),
        phoneTheme: body?.phoneTheme,
        ...(requestedSurface ? { surfaceTheme: requestedSurface } : {}),
        ...(requestedWallpaper ? { wallpaper: requestedWallpaper } : {}),
        ...(requestedPlatform ? { platformStyle: requestedPlatform } : {}),
      },
      { packId: rec.packId, category, name, goal }
    );

    let hasMail = false;
    try { hasMail = q("SELECT COUNT(*) n FROM dot_mail_accounts WHERE user_id=? AND status='connected'").get(user.id).n > 0; } catch {}
    const connectors = { google: hasMail, crm: true, erp: true, webPublish: true };
    const defaultPerms = {
      read_records: true, write_records: true, create_modules: true, evolve_schema: true, summarize_mail: true,
      require_approval_external: true, require_approval_money: true, require_approval_archive: true,
    };

    const id = "DA" + rid(8).toUpperCase();
    const stamp = nowSql(now());
    q(`INSERT INTO dot_agents(id, owner_id, name, role_title, persona, category, icon, accent, voice_style, atmosphere, avatar_url, style_preset, connectors_json, onboarding_done, proactive_on, mobile_ui_json, permissions_json, cloud_active, last_heartbeat, active, version, created, updated)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,1,1,?,?,1,?,1,1,?,?)`)
      .run(
        id, user.id, name, roleTitle, persona, category,
        basePack?.icon || "sparkles", accent, voiceStyle, atmosphere, "", stylePreset,
        JSON.stringify(connectors), JSON.stringify(mobileUi), JSON.stringify(defaultPerms), stamp, stamp, stamp
      );

    const createdModules = [];
    const starters = Array.isArray(rec.starterModules) && rec.starterModules.length ? rec.starterModules : [];
    const seenKinds = new Set();
    try {
      for (const sm of starters.slice(0, 4)) {
        const modId = "DM" + rid(8).toUpperCase();
        const modKind = clip(sm.kind || "custom", 20) || "custom";
        seenKinds.add(modKind);
        q(`INSERT INTO dot_modules(id, owner_id, agent_id, slug, title, kind, description, schema_json, kpis_json, version, created, updated)
           VALUES(?,?,?,?,?,?,?,?,?,1,?,?)`)
          .run(modId, user.id, id, slugify(sm.slug || sm.title), clipPlainText(sm.title, 90), modKind, clipPlainText(sm.description || "", 220), JSON.stringify(sm.fields || []), JSON.stringify(sm.kpis || []), stamp, stamp);
        createdModules.push({ id: modId, title: sm.title, kind: modKind, version: 1 });
      }
      if (body?.autoWire !== false) {
        if (!seenKinds.has("crm")) {
          const crmId = "DM" + rid(8).toUpperCase();
          q(`INSERT INTO dot_modules(id, owner_id, agent_id, slug, title, kind, description, schema_json, kpis_json, version, created, updated)
             VALUES(?,?,?,?,?,?,?,?,?,1,?,?)`)
            .run(crmId, user.id, id, "crm-musteriler", "CRM Müşteri & Talepler", "crm", "Otopilot tarafından kurulan müşteri takip akışı", JSON.stringify([{ key: "yetkili", label: "Yetkili", type: "text" }, { key: "tutar", label: "Tutar (₺)", type: "currency" }]), JSON.stringify([{ label: "Aktif Fırsat", op: "open" }, { label: "Toplam Tutar", op: "sum" }]), stamp, stamp);
          createdModules.push({ id: crmId, title: "CRM Müşteri & Talepler", kind: "crm", version: 1 });
        }
        if (!seenKinds.has("erp")) {
          const erpId = "DM" + rid(8).toUpperCase();
          q(`INSERT INTO dot_modules(id, owner_id, agent_id, slug, title, kind, description, schema_json, kpis_json, version, created, updated)
             VALUES(?,?,?,?,?,?,?,?,?,1,?,?)`)
            .run(erpId, user.id, id, "erp-nakit-stok", "ERP Nakit & Operasyon", "erp", "Otopilot tarafından kurulan gider ve stok akışı", JSON.stringify([{ key: "tur", label: "Tür", type: "status", options: ["Gelir", "Gider", "Tahsilat"] }, { key: "tutar", label: "Tutar (₺)", type: "currency" }]), JSON.stringify([{ label: "Açık İşlem", op: "open" }, { label: "Toplam Hacim", op: "sum" }]), stamp, stamp);
          createdModules.push({ id: erpId, title: "ERP Nakit & Operasyon", kind: "erp", version: 1 });
        }
      }
    } catch {}

    const routines = [];
    let initialRun = null;
    if (body?.autoCloud !== false) {
      for (const [kind, atTime] of [["sabah_brifingi", "09:00"], ["proaktif_tarama", "13:00"]]) {
        const kindDef = ROUTINE_KIND_MAP.get(kind);
        const rtId = "RT" + rid(8).toUpperCase();
        const nextRun = nextHubRun({ schedule: "gunluk", at: atTime, timeZone: HUB_TIME_ZONE, weekday: 1 }, now(), false);
        q(`INSERT INTO dot_agent_routines(id, owner_id, agent_id, kind, title, schedule, at_time, time_zone, weekday, enabled, next_run, created, updated)
           VALUES(?,?,?,?,?,'gunluk',?,?,1,1,?,?,?)`)
          .run(rtId, user.id, id, kind, kindDef.title, atTime, HUB_TIME_ZONE, nextRun, stamp, stamp);
        routines.push({ id: rtId, kind, title: kindDef.title, schedule: "gunluk", atTime, enabled: true, nextRun });
      }
      const agentRow = q("SELECT * FROM dot_agents WHERE id=?").get(id);
      initialRun = await executeCloudRoutine({ agent: agentRow, ownerId: user.id, kind: "sabah_brifingi", trigger: "otopilot" }).catch(() => null);
    }

    let hubSync = { synced: false };
    if (body?.syncHub !== false) {
      const fresh = q("SELECT * FROM dot_agents WHERE id=?").get(id);
      hubSync = syncAgentToHub(fresh, user.id);
    }

    const finalRow = q("SELECT * FROM dot_agents WHERE id=?").get(id);
    const bundle = buildMobileBundlePayload(finalRow);

    const welcomeA2ui = normalizeA2UISurface({
      type: "briefing",
      badge: `${mobileUi.templateName} · Hazır`,
      title: `${name} Otopilot ile Kuruldu`,
      subtitle: `${createdModules.length} modül, ${routines.length} 7/24 bulut rutini ve telefon uygulaması kurulum paketi indirmeye hazır.`,
      kpis: [
        { label: "Modül", value: String(createdModules.length) },
        { label: "Bulut Rutin", value: String(routines.length) },
      ],
      actions: [
        { id: "open_phone", label: "Telefon Uygulamasını Aç", kind: "open_view", target: "telefon", tone: "primary" },
        { id: "open_cloud", label: "Kur & İndir (QR)", kind: "open_view", target: "bulut", tone: "ghost" },
      ],
    });
    try {
      q("INSERT INTO dot_factory_turns(owner_id, agent_id, role, channel, text, surface_json, a2ui_json) VALUES(?,?,?,?,?,?,?)")
        .run(user.id, id, "dot", "text", welcomeA2ui.subtitle, JSON.stringify({ kind: "welcome", title: name, subtitle: roleTitle }), JSON.stringify(welcomeA2ui));
    } catch {}
    try {
      q("INSERT INTO dot_factory_audit(owner_id, agent_id, kind, summary) VALUES(?,?,?,?)")
        .run(user.id, id, "autopilot_created", clip(`Otopilot kurulum tamamlandı: ${name} (${mobileUi.templateId})`, 240));
    } catch {}

    return {
      ok: true,
      agent: {
        id,
        name,
        roleTitle,
        category,
        atmosphere,
        accent,
        voiceStyle,
        mobileUi,
        connectors,
        cloudActive: true,
        hubAgentId: hubSync?.hubAgentId || "",
        lastHeartbeat: finalRow.last_heartbeat || stamp,
        version: 1,
        modules: createdModules,
      },
      discovery,
      mobileUi,
      modules: createdModules,
      routines,
      initialRun: initialRun?.run || null,
      hubSync,
      bundle,
      mobileBundle: bundle,
      ownerHint: {
        email: user.email || "",
        userId: user.id || "",
      },
      stepsSummary: [
        "Hedefe göre kişisel ajan tasarlandı",
        `Telefon arayüzü seçildi (${mobileUi.templateName})`,
        `${createdModules.length} iş modülü & bağdaştırıcı kuruldu`,
        "7/24 Bulut rutinleri & Ajan Merkezi eşitlendi",
        "QR kodu, PWA & Etkileşimli Telefon Paketi hazır",
      ],
    };
  });

  route("GET", "/api/dot-factory/agents/:id/pwa-manifest", ({ user, params, url, res, cors }) => {
    const a = q("SELECT * FROM dot_agents WHERE id=?").get(String(params.id || ""));
    need(a, 404, "Kişisel ajan bulunamadı.");
    const tok = url.searchParams.get("t");
    const authorized = (user && user.id === a.owner_id) || verifyManifestToken(a.id, a.owner_id, tok) || !!mobileAppKit?.verifyAppToken?.(a, tok);
    need(authorized, 403, "Bu ajanın mobil kurulum bildirimi için yetki gerekiyor.");
    const bundleMeta = buildMobileBundlePayload(a);
    const manifest = buildAgentPwaManifest({
      agent: { id: a.id, name: a.name, roleTitle: a.role_title, atmosphere: a.atmosphere, category: a.category },
      siteUrl,
      apiBase,
      appUrl: bundleMeta.standaloneAppUrl,
      iconUrls: bundleMeta.iconUrls,
      surfaceTheme: bundleMeta.mobileUi?.surfaceTheme || "dark",
      colorPalette: bundleMeta.mobileUi?.colorPalette || "",
      templateId: bundleMeta.mobileUi?.templateId || "",
    });
    res.writeHead(200, {
      ...(cors || {}),
      "Content-Type": "application/manifest+json; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(manifest, null, 2));
    return null;
  });

  // Çift Yönlü Beceri Öğrenme (Kişisel Ajan -> Öğren -> Gitmapp Ekosistemine Öner / Katalogdan Ekle)
  route("POST", "/api/dot-factory/agents/:id/skills/learn", ({ user, params, body }) => {
    const a = ownAgent(user, params.id);
    const skill = distillSkillFromAgent(a, clip(body?.goal || "", 500));
    return {
      skill: {
        id: skill.id, source: skill.source, name: skill.name, category: skill.category,
        summary: skill.summary, patternMd: skill.pattern_md, contributed: !!skill.contributed, contributionStatus: skill.contribution_status || "",
      },
    };
  });

  route("POST", "/api/dot-factory/agents/:id/skills/adopt", ({ user, params, body }) => {
    const a = ownAgent(user, params.id);
    const catalogId = clip(body?.skillId || "", 80).trim();
    need(catalogId, 400, "Eklenecek beceriyi seçin.");
    const existing = q("SELECT * FROM dot_agent_skills WHERE agent_id=? AND catalog_skill_id=?").get(a.id, catalogId);
    need(!existing, 409, "Bu Gitmapp becerisi ajanında zaten tanımlı.");

    const available = listCatalogSkills();
    const chosen = available.find((s) => s.id === catalogId);
    need(chosen, 404, "Seçilen Gitmapp becerisi bulunamadı.");

    const skillId = "DS" + rid(8).toUpperCase();
    const stamp = nowSql(now());
    const patternMd = `# ${chosen.name}\n- Kaynak: Gitmapp Katalog (${chosen.id})\n- Kapsam: ${chosen.who || chosen.name}`;
    q(`INSERT INTO dot_agent_skills(id, owner_id, agent_id, source, catalog_skill_id, name, category, summary, pattern_md, contributed, contribution_status, created, updated)
       VALUES(?,?,?,?,?,?,?,?,?,0,'',?,?)`)
      .run(skillId, user.id, a.id, "gitmapp_catalog", chosen.id, chosen.name, chosen.cat || "otomasyon", chosen.who || chosen.name, patternMd, stamp, stamp);
    const s = q("SELECT * FROM dot_agent_skills WHERE id=?").get(skillId);
    return {
      skill: {
        id: s.id, source: s.source, catalogSkillId: s.catalog_skill_id, name: s.name,
        category: s.category, summary: s.summary, patternMd: s.pattern_md, contributed: false, contributionStatus: "",
      },
    };
  });

  route("POST", "/api/dot-factory/agents/:id/skills/:sid/contribute", ({ user, params }) => {
    const a = ownAgent(user, params.id);
    const s = q("SELECT * FROM dot_agent_skills WHERE id=? AND agent_id=? AND owner_id=?").get(params.sid, a.id, user.id);
    need(s, 404, "Öğrenilmiş beceri bulunamadı.");
    need(!s.contributed, 409, "Bu beceri zaten Gitmapp havuzuna önerildi.");

    const sanitizedSummary = anonymizeSkillPattern(s.summary);
    const sanitizedPattern = anonymizeSkillPattern(s.pattern_md);
    const qid = "SQ" + rid(8).toUpperCase();
    const stamp = nowSql(now());
    q(`INSERT INTO dot_ecosystem_skill_queue(id, owner_id, agent_id, agent_skill_id, name, category, summary, pattern_md, status, created)
       VALUES(?,?,?,?,?,?,?,?, 'aday', ?)`)
      .run(qid, user.id, a.id, s.id, s.name, s.category, sanitizedSummary, sanitizedPattern, stamp);
    q("UPDATE dot_agent_skills SET contributed=1, contribution_status='aday', summary=?, pattern_md=?, updated=? WHERE id=?")
      .run(sanitizedSummary, sanitizedPattern, stamp, s.id);
    return {
      contribution: { id: qid, agentSkillId: s.id, name: s.name, status: "aday" },
      sanitizedSummary,
      sanitizedPattern,
    };
  });

  // Yönetici Ekosistem Beceri İnceleme Kuyruğu
  route("GET", "/api/admin/dot-factory/skill-queue", ({ user }) => {
    need(user, 401, "Giriş yapın.");
    need(isAdmin(user), 403, "Yönetici yetkisi gerekiyor.");
    const items = q("SELECT id, agent_id, agent_skill_id, name, category, summary, pattern_md, status, created, reviewed_at FROM dot_ecosystem_skill_queue ORDER BY created DESC LIMIT 40").all();
    return { items };
  });

  route("POST", "/api/admin/dot-factory/skill-queue/:qid/decide", ({ user, params, body }) => {
    need(user, 401, "Giriş yapın.");
    need(isAdmin(user), 403, "Yönetici yetkisi gerekiyor.");
    const item = q("SELECT * FROM dot_ecosystem_skill_queue WHERE id=?").get(params.qid);
    need(item, 404, "Beceri önerisi bulunamadı.");
    const approved = body.approve !== undefined ? !!body.approve : String(body.decision || "").toLowerCase() === "approve";
    const status = approved ? "yayinda" : "reddedildi";
    const stamp = nowSql(now());
    q("UPDATE dot_ecosystem_skill_queue SET status=?, reviewed_at=? WHERE id=?").run(status, stamp, item.id);
    q("UPDATE dot_agent_skills SET contribution_status=?, updated=? WHERE id=?").run(status, stamp, item.agent_skill_id);
    let promotedSkillId = "";
    if (approved) {
      promotedSkillId = "pa-" + (slugify(item.name).slice(0, 32) || "beceri") + "-" + item.id.slice(-4).toLowerCase();
      try {
        const skillKind = item.category === "tasarim" ? "tasarim" : "gelistirme";
        q(`INSERT OR IGNORE INTO skills(id, kind, cat, name, who, body, checks, version, status, score, uses, wins, fails, likes, dislikes, updated)
           VALUES(?,?,?,?,?,?,?,1,'yayinda',88,1,1,0,0,0,?)`)
          .run(
            promotedSkillId,
            skillKind,
            clip(item.category || "otomasyon", 32),
            clipPlainText(item.name, 90),
            clipPlainText(item.summary, 160),
            clip(item.pattern_md || item.summary, 1800),
            "[]",
            stamp
          );
      } catch {}
    }
    return { ok: true, id: item.id, status, promotedSkillId };
  });

  // ==================== 7/24 BULUT ZAMANLAYICI ====================

  function tick() {
    const time = now();
    const stamp = new Date(time).toISOString();
    const due = q(`SELECT r.* FROM dot_agent_routines r
                   JOIN dot_agents a ON a.id=r.agent_id
                   WHERE r.enabled=1 AND r.schedule!='manuel' AND r.next_run<=? AND a.active=1 AND a.cloud_active=1
                   ORDER BY r.next_run ASC LIMIT 12`).all(stamp);
    for (const r of due) {
      let nextRun = null;
      try {
        nextRun = nextHubRun({ schedule: r.schedule, at: r.at_time, timeZone: r.time_zone || HUB_TIME_ZONE, weekday: r.weekday ?? 1 }, time, false);
        const claimed = transaction(() => {
          const res = q("UPDATE dot_agent_routines SET next_run=? WHERE id=? AND next_run=? AND enabled=1").run(nextRun, r.id, r.next_run);
          if (!res.changes) return null;
          return q("SELECT * FROM dot_agents WHERE id=? AND active=1 AND cloud_active=1").get(r.agent_id);
        });
        if (claimed) {
          executeCloudRoutine({ agent: claimed, ownerId: claimed.owner_id, kind: r.kind, trigger: "zamanlama", routineId: r.id });
        }
      } catch (err) {
        q("UPDATE dot_agent_routines SET next_run=?, last_error=?, updated=? WHERE id=?")
          .run(nextRun, clip(err.message || "Zamanlı rutin hatası", 240), nowSql(time), r.id);
      }
    }
  }

  let timer = null;
  if (Number(interval) > 0) {
    timer = setInterval(tick, Number(interval));
    timer.unref();
  }

  return {
    tick,
    publishApprovedWebPage,
    sendAgentPushNotification,
    close: () => { if (timer) clearInterval(timer); },
  };
}
