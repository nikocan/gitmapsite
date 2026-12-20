import { readFileSync } from "node:fs";
import { createOpenAIRealtimeCall, openAIRealtimeSession } from "./openai-realtime.mjs";
import { createDotVoiceQuota } from "./dot-voice-quota.mjs";
const realtimeClientSource = readFileSync(new URL("../spectrum/openai-realtime.js", import.meta.url), "utf8");
const assistantChatCss = readFileSync(new URL("../spectrum/assistant-chat.css", import.meta.url), "utf8");
const springboardCss = readFileSync(new URL("../spectrum/agent-os/springboard.css", import.meta.url), "utf8");
const springboardJs = readFileSync(new URL("../spectrum/agent-os/springboard.js", import.meta.url), "utf8");
const celebrationCss = readFileSync(new URL("../spectrum/celebration-fx.css", import.meta.url), "utf8");
const celebrationJs = readFileSync(new URL("../spectrum/celebration-fx.js", import.meta.url), "utf8");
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
  MOBILE_COLOR_PALETTES,
  MOBILE_WALLPAPERS,
  clipPlainText,
  normalizeMobileUi,
  resolveMobileColorPalette,
  resolveMobileWallpaper,
  sanitizeVisualUrl,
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
  ASSISTANT_READY_COMMANDS,
  runAssistantAppSelfTest,
  buildGitmappReleaseNote,
} from "./dot-factory.mjs";
import { findReadyTool, normalizeModuleRules, evaluateModuleRules } from "./agent-tools-catalog.mjs";
import { extractWebTarget, persistAgentMedia } from "./agent-os-tools.mjs";
import { publicUrl } from "./web-reference.mjs";

const clip = (v, max = 300) => String(v ?? "").trim().slice(0, max);
const tl = (kurus) => ((Number(kurus) || 0) / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";
const slugifyMod = (s) =>
  String(s || "")
    .toLocaleLowerCase("tr")
    .replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "modul";
const SYSTEM_APP_KEYS = Object.freeze(["asistan", "posta", "akis", "notlar", "medya"]);
function defaultModuleIcon(kind) {
  if (kind === "crm") return "users";
  if (kind === "erp") return "chart";
  if (kind === "calendar") return "calendar";
  if (kind === "mail") return "mail";
  if (kind === "task") return "check";
  return "grid";
}
function defaultModuleColor(kind) {
  if (kind === "crm") return "#0ea5e9";
  if (kind === "erp") return "#7c3aed";
  if (kind === "calendar") return "#f43f5e";
  if (kind === "mail") return "#0284c7";
  if (kind === "task") return "#f59e0b";
  return "#2563eb";
}

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function jparse(raw, fb) {
  try {
    return JSON.parse(raw);
  } catch {
    return fb;
  }
}

const AVATAR_PALETTE = Object.freeze([
  "#8AB4F8", "#81C995", "#F28B82", "#FDD663",
  "#C58AF9", "#78D9EC", "#FCAD70", "#F48FB1",
]);

function senderAvatarColor(name = "") {
  const s = String(name || "A");
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h * 31) + s.charCodeAt(i)) >>> 0;
  return AVATAR_PALETTE[h % AVATAR_PALETTE.length];
}

function cleanSenderDisplay(rawFrom = "") {
  const s = String(rawFrom || "").trim();
  if (!s) return "Gönderen";
  const m = s.match(/^"?([^"<]+)"?\s*</);
  if (m && m[1].trim()) return clipPlainText(m[1].trim(), 48);
  return clipPlainText(s.replace(/[<>]/g, ""), 48);
}

function formatMailTimeLabel(receivedAt) {
  if (!receivedAt) return "";
  const ts = typeof receivedAt === "number" ? receivedAt : Date.parse(String(receivedAt));
  if (!Number.isFinite(ts) || ts <= 0) return "";
  try {
    const d = new Date(ts);
    const now = new Date();
    if (d.toDateString() === now.toDateString()) {
      return d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
    }
    return d.toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
  } catch {
    return "";
  }
}

export function formatGmailRow(msg, starred = false) {
  const fromDisplay = cleanSenderDisplay(msg?.from || msg?.sender || "Gelen Posta");
  const initial = (fromDisplay.match(/[A-Za-zÇĞIİÖŞÜçğıöşü0-9]/)?.[0] || "G").toUpperCase();
  const bodyText = clip(msg?.body || msg?.summary || msg?.snippet || "", 3000);
  const summaryText = clipPlainText(msg?.summary || msg?.snippet || msg?.body || "", 180);
  return {
    id: String(msg?.id || ""),
    from: String(msg?.from || fromDisplay),
    fromDisplay,
    fromInitial: initial,
    avatarColor: senderAvatarColor(fromDisplay),
    subject: clipPlainText(msg?.subject || "(Konu yok)", 120),
    snippet: summaryText,
    summary: summaryText,
    body: bodyText || summaryText,
    unread: Boolean(msg?.unread),
    starred: Boolean(starred || msg?.starred),
    priority: Number(msg?.priority) || 0,
    category: clip(msg?.category || "ozet", 24),
    timeLabel: formatMailTimeLabel(msg?.receivedAt),
    receivedAt: msg?.receivedAt || 0,
  };
}

function safeJsonForHtml(obj) {
  return JSON.stringify(obj ?? {})
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function agentSlug(name) {
  return String(name || "kisisel-ajan")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "kisisel-ajan";
}

function renderAgentLogoSvg({ emblem = "orb", accent = "#06B6D4", accent2 = "#2563EB", accent3 = "#FF6B4A", uid = "lg" } = {}) {
  const g1 = `${uid}g1`;
  const g2 = `${uid}g2`;
  const g3 = `${uid}g3`;
  let mark = "";
  if (emblem === "compass") {
    mark = `
      <circle cx="24" cy="24" r="13.2" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="1.4" stroke-dasharray="3 2.5"/>
      <path d="M24 9.5L28.6 19.6L38.5 24L28.6 28.4L24 38.5L19.4 28.4L9.5 24L19.4 19.6Z" fill="url(#${g2})"/>
      <path d="M24 14.2L26.9 21.1L33.8 24L26.9 26.9L24 33.8L21.1 26.9L14.2 24L21.1 21.1Z" fill="#FFFFFF"/>
      <circle cx="24" cy="24" r="3.1" fill="${escHtml(accent2)}"/>
      <path d="M35.5 10.5L36.7 13.3L39.5 14.5L36.7 15.7L35.5 18.5L34.3 15.7L31.5 14.5L34.3 13.3Z" fill="#FFF7ED"/>`;
  } else if (emblem === "command") {
    mark = `
      <rect x="11" y="25" width="5.2" height="11.5" rx="2.6" fill="rgba(255,255,255,0.82)"/>
      <rect x="18.8" y="18.5" width="5.2" height="18" rx="2.6" fill="#FFFFFF"/>
      <rect x="26.6" y="12.5" width="5.2" height="24" rx="2.6" fill="url(#${g2})"/>
      <path d="M35.6 10L37 13.2L40.2 14.6L37 16L35.6 19.2L34.2 16L31 14.6L34.2 13.2Z" fill="#FEF3C7"/>`;
  } else if (emblem === "prism") {
    mark = `
      <polygon points="24,8.8 37.5,24 24,39.2 10.5,24" fill="url(#${g2})" opacity="0.94"/>
      <polygon points="24,13 32.8,24 24,35 15.2,24" fill="#FFFFFF"/>
      <polygon points="24,13 32.8,24 24,24" fill="${escHtml(accent3)}" opacity="0.32"/>
      <path d="M36 9.5L37.2 12.4L40 13.6L37.2 14.8L36 17.7L34.8 14.8L32 13.6L34.8 12.4Z" fill="#FFFFFF"/>`;
  } else if (emblem === "sun") {
    mark = `
      <circle cx="24" cy="24" r="7.4" fill="#FFFFFF"/>
      <circle cx="24" cy="24" r="12.4" fill="none" stroke="rgba(255,255,255,0.58)" stroke-width="1.8" stroke-dasharray="4 3"/>
      <path d="M24 7.5v4M24 36.5v4M7.5 24h4M36.5 24h4M12.4 12.4l2.8 2.8M32.8 32.8l2.8 2.8M35.6 12.4l-2.8 2.8M15.2 32.8l-2.8 2.8" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>`;
  } else {
    mark = `
      <circle cx="24" cy="24" r="13.5" fill="none" stroke="rgba(255,255,255,0.34)" stroke-width="1.6"/>
      <path d="M24 9.5C25.6 17.2 30.8 22.4 38.5 24C30.8 25.6 25.6 30.8 24 38.5C22.4 30.8 17.2 25.6 9.5 24C17.2 22.4 22.4 17.2 24 9.5Z" fill="#FFFFFF"/>
      <path d="M35.2 10.2C35.8 12.6 37.4 14.2 39.8 14.8C37.4 15.4 35.8 17 35.2 19.4C34.6 17 33 15.4 30.6 14.8C33 14.2 34.6 12.6 35.2 10.2Z" fill="#FFF7ED"/>`;
  }

  return `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="${g1}" x1="4" y1="3" x2="45" y2="46" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="${escHtml(accent2)}"/>
        <stop offset="52%" stop-color="${escHtml(accent)}"/>
        <stop offset="100%" stop-color="${escHtml(accent3)}"/>
      </linearGradient>
      <linearGradient id="${g2}" x1="10" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#FFFFFF"/>
        <stop offset="100%" stop-color="#FFE4D6"/>
      </linearGradient>
      <radialGradient id="${g3}" cx="28%" cy="18%" r="68%">
        <stop offset="0%" stop-color="rgba(255,255,255,0.44)"/>
        <stop offset="100%" stop-color="rgba(255,255,255,0)"/>
      </radialGradient>
    </defs>
    <rect width="48" height="48" rx="15" fill="url(#${g1})"/>
    <rect width="48" height="48" rx="15" fill="url(#${g3})"/>
    <rect x="1" y="1" width="46" height="46" rx="14" stroke="rgba(255,255,255,0.34)" stroke-width="1.2"/>
    ${mark}
  </svg>`;
}

export function renderPersonalAgentLoginHtml({
  agentId = "",
  apiBase = "",
  siteUrl = "https://gitmapp.com",
  googleEnabled = false,
  statusMsg = "",
  errorMsg = "",
}) {
  const cleanApi = String(apiBase || "").replace(/\/$/, "");
  const cleanSite = String(siteUrl || "https://gitmapp.com").replace(/\/$/, "");
  const encId = encodeURIComponent(String(agentId || ""));
  const appPath = `${cleanApi}/api/dot-factory/agents/${encId}/app`;
  const googleHref = `/api/auth/oauth/google/start?agent=${encId}`;
  const loginBoot = safeJsonForHtml({
    agentId: String(agentId || ""),
    apiBase: cleanApi,
    siteUrl: cleanSite,
    appUrl: appPath,
    googleEnabled: Boolean(googleEnabled),
  });

  return `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<title>Asistan Girişi · Gitmapp</title>
<style>
  :root{
    color-scheme:light dark;
    --app-h:100vh;
    --bg:#090d16;
    --panel:#111726;
    --raised:#182034;
    --ink:#f4f7ff;
    --mut:#9fb0cc;
    --line:rgba(255,255,255,0.12);
    --focus:#60a5fa;
    --pri:#2563eb;
    --pri-ink:#ffffff;
    --err-bg:rgba(244,63,94,0.14);
    --err-ink:#fda4af;
    --err-line:rgba(244,63,94,0.34);
    --ok-bg:rgba(56,189,248,0.12);
    --ok-ink:#bae6fd;
    --ok-line:rgba(56,189,248,0.28);
  }
  @media (prefers-color-scheme:light){
    :root{
      --bg:#f8fafc;
      --panel:#ffffff;
      --raised:#f1f5f9;
      --ink:#0f172a;
      --mut:#475569;
      --line:rgba(15,23,42,0.12);
      --focus:#2563eb;
      --pri:#1d4ed8;
      --pri-ink:#ffffff;
      --err-bg:#fff1f2;
      --err-ink:#be123c;
      --err-line:#fecdd3;
      --ok-bg:#eff6ff;
      --ok-ink:#1e40af;
      --ok-line:#bfdbfe;
    }
  }
  *{box-sizing:border-box}
  html,body{margin:0;padding:0;min-height:var(--app-h);background:var(--bg);color:var(--ink);font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow-wrap:break-word}
  .ag-login-shell{
    min-height:var(--app-h);
    display:grid;
    place-items:center;
    padding:max(20px,env(safe-area-inset-top)) 16px max(24px,env(safe-area-inset-bottom));
    background:
      radial-gradient(64% 48% at 50% 0%,rgba(37,99,235,0.14),transparent 72%),
      var(--bg);
  }
  .ag-login-card{
    width:min(100%,410px);
    background:var(--panel);
    border:1px solid var(--line);
    border-radius:22px;
    padding:26px 22px 22px;
    display:flex;
    flex-direction:column;
    gap:16px;
    box-shadow:0 20px 50px -24px rgba(2,8,24,0.45);
  }
  .ag-login-head{display:flex;flex-direction:column;gap:6px;text-align:center}
  .ag-login-mark{
    width:42px;height:42px;margin:0 auto 4px;border-radius:13px;
    display:grid;place-items:center;
    background:linear-gradient(135deg,#2563eb,#06b6d4);color:#fff;
  }
  .ag-login-head h1{margin:0;font-size:22px;font-weight:650;letter-spacing:-0.03em;line-height:1.2}
  .ag-login-head p{margin:0;font-size:14px;line-height:1.45;color:var(--mut)}
  .ag-msg{padding:11px 13px;border-radius:12px;font-size:13.5px;line-height:1.4;border:1px solid transparent}
  .ag-msg.err{background:var(--err-bg);color:var(--err-ink);border-color:var(--err-line)}
  .ag-msg.ok{background:var(--ok-bg);color:var(--ok-ink);border-color:var(--ok-line)}
  .ag-msg[hidden]{display:none}
  .ag-google-btn{
    display:inline-flex;align-items:center;justify-content:center;gap:10px;
    width:100%;min-height:46px;padding:10px 14px;border-radius:12px;
    border:1px solid var(--line);background:var(--raised);color:var(--ink);
    font-family:inherit;font-size:14.5px;font-weight:600;line-height:1.2;text-decoration:none;cursor:pointer;
    transition:border-color .16s ease,background-color .16s ease;
  }
  .ag-google-btn:hover{border-color:var(--focus)}
  .ag-sep{
    display:flex;align-items:center;gap:10px;color:var(--mut);font-size:12.5px;
  }
  .ag-sep::before,.ag-sep::after{content:"";flex:1;height:1px;background:var(--line)}
  .ag-form{display:flex;flex-direction:column;gap:12px}
  .ag-field{display:flex;flex-direction:column;gap:6px}
  .ag-field label{font-size:13px;font-weight:600;color:var(--ink)}
  .ag-field input{
    width:100%;min-height:46px;padding:10px 13px;border-radius:12px;
    border:1px solid var(--line);background:var(--raised);color:var(--ink);
    font-family:inherit;font-size:16px;font-weight:400;line-height:1.35;outline:none;
  }
  .ag-field input:focus{border-color:var(--focus);box-shadow:0 0 0 3px rgba(37,99,235,0.18)}
  .ag-pw-wrap{position:relative;display:flex;align-items:center}
  .ag-pw-wrap input{padding-inline-end:76px}
  .ag-pw-toggle{
    position:absolute;right:6px;min-height:36px;padding:0 10px;border:0;border-radius:8px;
    background:transparent;color:var(--mut);font-family:inherit;font-size:12.5px;font-weight:600;line-height:1;cursor:pointer;
  }
  .ag-pw-toggle:hover{color:var(--ink)}
  .ag-submit{
    width:100%;min-height:48px;border:0;border-radius:12px;
    background:var(--pri);color:var(--pri-ink);font-family:inherit;font-size:15px;font-weight:650;line-height:1.2;
    cursor:pointer;margin-top:2px;
  }
  .ag-submit:disabled{opacity:0.55;cursor:default}
  .ag-foot{text-align:center;font-size:13px;color:var(--mut)}
  .ag-foot a{color:var(--focus);text-decoration:none;font-weight:500;display:inline-flex;align-items:center;min-height:36px}
  .ag-foot a:hover{text-decoration:underline}
  :focus-visible{outline:2px solid var(--focus);outline-offset:2px}
  @media (prefers-reduced-motion:reduce){*{transition:none!important}}
</style>
</head>
<body>
<main class="ag-login-shell">
  <section class="ag-login-card" aria-labelledby="agLoginTitle">
    <div class="ag-login-head">
      <span class="ag-login-mark" aria-hidden="true">
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9z"/></svg>
      </span>
      <h1 id="agLoginTitle">Asistanına giriş yap</h1>
      <p>Gitmapp şifren, kullanıcı kimliğin veya Google hesabınla devam et.</p>
    </div>

    <div class="ag-msg ok" id="agStatusMsg" role="status" ${statusMsg ? "" : "hidden"}>${escHtml(statusMsg)}</div>
    <div class="ag-msg err" id="agErrorMsg" role="alert" ${errorMsg ? "" : "hidden"}>${escHtml(errorMsg)}</div>

    ${googleEnabled
      ? `<a class="ag-google-btn" href="${escHtml(googleHref)}">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M22.6 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z"/>
            <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1-3.7 1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"/>
            <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8z"/>
            <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z"/>
          </svg>
          <span>Google ile devam et</span>
        </a>`
      : `<button type="button" class="ag-google-btn" id="agGoogleInfoBtn">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M22.6 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z"/>
            <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1-3.7 1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"/>
            <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8z"/>
            <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z"/>
          </svg>
          <span>Google ile devam et</span>
        </button>`}

    <div class="ag-sep">veya kimlik ve şifre ile</div>

    <form class="ag-form" id="agLoginForm">
      <div class="ag-field">
        <label for="agLoginId">E-posta veya kullanıcı kimliği</label>
        <input id="agLoginId" name="identifier" type="text" inputmode="email" autocomplete="username" spellcheck="false" autocapitalize="none" autocorrect="off" enterkeyhint="next" placeholder="ornek@posta.com veya kullanıcı kimliğin" required autofocus>
      </div>
      <div class="ag-field">
        <label for="agLoginPw">Gitmapp şifren</label>
        <div class="ag-pw-wrap">
          <input id="agLoginPw" name="password" type="password" autocomplete="current-password" enterkeyhint="done" placeholder="Gitmapp şifren" required>
          <button type="button" class="ag-pw-toggle" id="agPwToggle" aria-pressed="false" aria-label="Şifreyi göster">Göster</button>
        </div>
      </div>
      <button type="submit" class="ag-submit" id="agLoginBtn">Asistana giriş yap</button>
    </form>

    <div class="ag-foot">
      <a href="${escHtml(cleanSite)}/#ana" target="_blank" rel="noopener noreferrer">Şifreni mi unuttun? Gitmapp'ten sıfırla</a>
    </div>
  </section>
</main>
<script>
(function(){
  "use strict";
  var B = ${loginBoot};
  function measureH(){
    var h = (window.visualViewport && window.visualViewport.height) ? Math.round(window.visualViewport.height) : window.innerHeight;
    document.documentElement.style.setProperty("--app-h", h + "px");
  }
  measureH();
  window.addEventListener("resize", measureH);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", measureH);

  var errEl = document.getElementById("agErrorMsg");
  var stEl = document.getElementById("agStatusMsg");
  var form = document.getElementById("agLoginForm");
  var idInp = document.getElementById("agLoginId");
  var pwInp = document.getElementById("agLoginPw");
  var btn = document.getElementById("agLoginBtn");
  var toggle = document.getElementById("agPwToggle");
  var gInfo = document.getElementById("agGoogleInfoBtn");

  if (toggle) {
    toggle.addEventListener("click", function(){
      var next = pwInp.type === "password";
      pwInp.type = next ? "text" : "password";
      toggle.setAttribute("aria-pressed", next ? "true" : "false");
      toggle.setAttribute("aria-label", next ? "Şifreyi gizle" : "Şifreyi göster");
      toggle.textContent = next ? "Gizle" : "Göster";
    });
  }
  if (gInfo) {
    gInfo.addEventListener("click", function(){
      errEl.hidden = true;
      stEl.textContent = "Google girişi bu sunucuda henüz yapılandırılmadı; yukarıdaki Gitmapp e-posta/kimlik ve şifrenle giriş yapabilirsin.";
      stEl.hidden = false;
    });
  }
  form.addEventListener("submit", function(e){
    e.preventDefault();
    if (btn.disabled) return;
    errEl.hidden = true;
    btn.disabled = true;
    btn.textContent = "Giriş yapılıyor…";
    var isHttp = window.location.protocol === "http:" || window.location.protocol === "https:";
    var apiRoot = isHttp ? window.location.origin : (B.apiBase || "").replace(/\\/$/, "");
    var url = apiRoot + "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/login";
    fetch(url, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: idInp.value.trim(), password: pwInp.value })
    }).then(function(r){
      return r.json().catch(function(){ return {}; }).then(function(j){
        if (!r.ok || !j.ok) throw new Error(j.error || "Giriş yapılamadı.");
        var nextUrl = j.appUrl || B.appUrl;
        if (isHttp && nextUrl) {
          try { nextUrl = window.location.origin + new URL(nextUrl, window.location.origin).pathname; } catch {}
        }
        window.location.replace(nextUrl);
      });
    }).catch(function(err){
      errEl.textContent = err && err.message ? err.message : "Giriş yapılamadı.";
      errEl.hidden = false;
      btn.disabled = false;
      btn.textContent = "Asistana giriş yap";
    });
  });
})();
</script>
</body>
</html>`;
}

export function renderPersonalAgentMobileAppHtml({
  agent,
  apiBase = "",
  appUrl = "",
  manifestUrl = "",
  swUrl = "",
  icon180Url = "",
  icon192Url = "",
  scopedToken = "",
  deviceToken = "",
  mobileUi = null,
  initialData = null,
  initialApp = "",
  ownerInfo = null,
  siteUrl = "https://gitmapp.com",
  googleEnabled = false,
}) {
  const ui = normalizeMobileUi(mobileUi || {}, {
    category: agent?.category,
    atmosphere: agent?.atmosphere,
    name: agent?.name,
    goal: agent?.roleTitle || agent?.role_title,
  });
  const pal = resolveMobileColorPalette({
    colorPalette: ui.colorPalette,
    templateId: ui.templateId,
    atmosphere: agent?.atmosphere,
    category: agent?.category,
  });
  const wp = resolveMobileWallpaper({
    wallpaper: ui.wallpaper,
    templateId: ui.templateId,
    atmosphere: agent?.atmosphere,
    category: agent?.category,
    name: agent?.name,
    goal: agent?.roleTitle || agent?.role_title,
  });
  const safeName = escHtml(clipPlainText(agent?.name || "Kişisel Asistan", 56) || "Kişisel Asistan");
  const safeRole = escHtml(clipPlainText(agent?.roleTitle || agent?.role_title || "Sesli Kişisel Yapay Zekâ Asistanı", 90));
  const initialTheme = ui.surfaceTheme === "light" ? "light" : "dark";
  const initialPalette = pal.id;
  const initialWallpaper = ui.wallpaper || wp.id;
  const initialPlatform = ui.platformStyle === "android" ? "android" : "apple";
  const safeAvatarUrl = sanitizeVisualUrl(agent?.avatarUrl || agent?.avatar_url || "");
  const initialThemeColor = initialTheme === "light" ? (wp.lightBg || pal.lightBg) : (wp.darkBg || pal.darkBg);
  const logoHtml = safeAvatarUrl
    ? `<img src="${escHtml(safeAvatarUrl)}" alt="" class="logo-img">`
    : renderAgentLogoSvg({
        emblem: ui.emblem || "orb",
        accent: pal.accent,
        accent2: pal.accent2,
        accent3: pal.accent3,
        uid: "aglogo",
      });

  const initialAssistantTheme = ASSISTANT_THEMES.some((t) => t.id === agent?.assistant_theme) ? agent.assistant_theme : "aurora";
  const cleanApi = String(apiBase || "").replace(/\/$/, "");
  const cleanAppUrl = String(appUrl || "").split("?")[0] || `${cleanApi}/api/dot-factory/agents/${encodeURIComponent(String(agent?.id || ""))}/app`;
  const bootstrap = safeJsonForHtml({
    agentId: String(agent?.id || ""),
    agentName: clipPlainText(agent?.name || "Kişisel Asistan", 56),
    roleTitle: clipPlainText(agent?.roleTitle || agent?.role_title || "", 90),
    surfaceTheme: initialTheme,
    assistantTheme: initialAssistantTheme,
    colorPalette: initialPalette,
    wallpaper: initialWallpaper,
    platformStyle: initialPlatform,
    templateId: ui.templateId,
    templateName: ui.templateName,
    emblem: ui.emblem || "orb",
    characterStyle: ["aurora-orb", "crystal-node", "neon-mascot", "minimal-spark"].includes(String(ui.characterStyle || "")) ? String(ui.characterStyle) : "aurora-orb",
    userPersona: ["girisimci", "esnaf", "calisan", "kisisel", "ogrenci", "yaratici"].includes(String(ui.userPersona || "")) ? String(ui.userPersona) : "",
    showOrb: ui.showOrb !== false,
    greeting: ui.greeting || `${clipPlainText(agent?.name || "Asistan", 36)} dinliyor. Nasıl yardımcı olayım?`,
    apiBase: cleanApi,
    cleanAppUrl,
    siteUrl: String(siteUrl || "https://gitmapp.com").replace(/\/$/, ""),
    googleEnabled: Boolean(googleEnabled),
    ownerId: clipPlainText(ownerInfo?.id || "", 80),
    ownerEmail: clipPlainText(ownerInfo?.email || "", 120),
    ownerName: clipPlainText(ownerInfo?.name || "", 80),
    scopedToken: String(scopedToken || ""),
    deviceToken: String(deviceToken || ""),
    swUrl: String(swUrl || ""),
    palettes: MOBILE_COLOR_PALETTES.map((p) => ({
      id: p.id,
      name: p.name,
      darkBg: p.darkBg,
      lightBg: p.lightBg,
      swatches: p.swatches,
    })),
    wallpapers: MOBILE_WALLPAPERS.map((w) => ({
      id: w.id,
      name: w.name,
      subtitle: w.subtitle || w.tagline || "",
      badge: w.badge || w.mood || "",
      darkBg: w.darkBg || "#040B1C",
      lightBg: w.lightBg || "#FFF5EE",
      accent: w.accent || w.swatches?.[1] || "#2563EB",
      accent2: w.accent2 || w.swatches?.[2] || "#FF6B2B",
      swatches: w.swatches,
      previewBg: w.previewBg || w.previewGrad || "",
      lightPreviewBg: w.lightPreviewBg || w.previewGrad || "",
    })),
    assistantThemes: ASSISTANT_THEMES,
    motionPresets: APP_MOTION_PRESETS,
    readyCommands: ASSISTANT_READY_COMMANDS,
    quickPrompts: (ui.quickActions || []).slice(0, 4).map((qa) => ({
      label: clipPlainText(qa.label, 28),
      command: clipPlainText(qa.command, 160),
    })),
    home: initialData || null,
    initialApp: String(initialApp || ""),
  });

  return `<!DOCTYPE html>
<html lang="tr" data-theme="${initialTheme}" data-assistant-theme="${escHtml(initialAssistantTheme)}" data-palette="${escHtml(initialPalette)}" data-wallpaper="${escHtml(initialWallpaper)}" data-platform-style="${escHtml(initialPlatform)}" data-template="${escHtml(ui.templateId)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="${safeName}">
<meta name="apple-mobile-web-app-status-bar-style" content="${initialTheme === "light" ? "default" : "black-translucent"}">
<meta name="mobile-web-app-capable" content="yes">
<meta name="theme-color" content="${escHtml(initialThemeColor)}">
${manifestUrl ? `<link rel="manifest" href="${escHtml(manifestUrl)}">` : ""}
${icon180Url ? `<link rel="apple-touch-icon" sizes="180x180" href="${escHtml(icon180Url)}">` : ""}
${icon192Url ? `<link rel="icon" type="image/png" href="${escHtml(icon192Url)}">` : ""}
<title>${safeName}</title>
<style>
  :root{
    color-scheme:dark;
    --app-h:100dvh;
    --safe-t:env(safe-area-inset-top,0px);
    --safe-b:env(safe-area-inset-bottom,0px);
    --safe-l:env(safe-area-inset-left,0px);
    --safe-r:env(safe-area-inset-right,0px);
    --gem-ease:cubic-bezier(0.22,1,0.36,1);
    --target-size:44px;
    --r-xs:8px;
    --r-sm:10px;
    --r-md:12px;
    --r-lg:16px;
    --r-xl:20px;
    --r-2xl:24px;
    --font-sans:"Inter",-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",Roboto,sans-serif;

    /* Default refined dark palette: okyanus (Crisp Slate + Luminous Blue + Coral) */
    --bg:#0B1120;
    --bg-deep:#070C18;
    --surf:rgba(19,28,49,0.92);
    --surf-solid:#131C31;
    --surf2:#1A2540;
    --surf3:#243354;
    --ink:#F8FAFC;
    --mut:#CBD5E1;
    --mut2:#94A3B8;
    --line:rgba(148,163,184,0.18);
    --line-strong:rgba(148,163,184,0.34);
    --blue:#60A5FA;
    --blue2:#38BDF8;
    --accent3:#FB923C;
    --blue-ink:#071326;
    --blue-tint:rgba(96,165,250,0.16);
    --accent3-tint:rgba(251,146,60,0.18);
    --green:#34D399;
    --green-tint:rgba(52,211,153,0.16);
    --amber:#FBBF24;
    --amber-tint:rgba(251,191,36,0.18);
    --danger:#FB7185;
    --danger-tint:rgba(251,113,133,0.16);
    --glow-a:rgba(37,99,235,0.34);
    --glow-b:rgba(14,165,233,0.26);
    --glow-c:rgba(249,115,22,0.18);
    --hero-bg:linear-gradient(145deg,rgba(37,99,235,0.22) 0%,rgba(14,165,233,0.14) 54%,rgba(249,115,22,0.10) 100%);
    --pri-grad:linear-gradient(135deg,#2563EB 0%,#0EA5E9 100%);
    --pri-grad-ink:#FFFFFF;
    --shadow:0 18px 42px -12px rgba(2,6,23,0.56);
    --card-shadow:0 1px 2px rgba(2,6,23,0.28),0 8px 24px -14px rgba(2,6,23,0.45),inset 0 1px 0 rgba(255,255,255,0.06);
  }

  /* Palette: gunes (Warm Espresso + Luminous Amber + Coral) */
  html[data-palette="gunes"]{
    --bg:#140E0A;
    --bg-deep:#0C0805;
    --surf:rgba(34,24,17,0.92);
    --surf-solid:#221811;
    --surf2:#2E2118;
    --surf3:#3D2C20;
    --ink:#FFF9F2;
    --mut:#E7D0BA;
    --mut2:#B8997D;
    --line:rgba(251,191,36,0.18);
    --line-strong:rgba(251,146,60,0.36);
    --blue:#FBBF24;
    --blue2:#FB923C;
    --accent3:#FB7185;
    --blue-ink:#241103;
    --blue-tint:rgba(251,191,36,0.18);
    --accent3-tint:rgba(251,113,133,0.18);
    --glow-a:rgba(249,115,22,0.34);
    --glow-b:rgba(245,158,11,0.26);
    --glow-c:rgba(251,113,133,0.20);
    --hero-bg:linear-gradient(145deg,rgba(245,158,11,0.22) 0%,rgba(249,115,22,0.16) 56%,rgba(251,113,133,0.12) 100%);
    --pri-grad:linear-gradient(135deg,#D97706 0%,#EA580C 100%);
    --pri-grad-ink:#FFFFFF;
  }

  /* Palette: zumrut (Deep Pine + Bright Emerald + Sky) */
  html[data-palette="zumrut"]{
    --bg:#061612;
    --bg-deep:#040E0B;
    --surf:rgba(13,34,28,0.92);
    --surf-solid:#0D221C;
    --surf2:#143129;
    --surf3:#1C4238;
    --ink:#ECFDF5;
    --mut:#B6E3D2;
    --mut2:#7DB8A3;
    --line:rgba(52,211,153,0.18);
    --line-strong:rgba(52,211,153,0.34);
    --blue:#34D399;
    --blue2:#38BDF8;
    --accent3:#FBBF24;
    --blue-ink:#042118;
    --blue-tint:rgba(52,211,153,0.16);
    --accent3-tint:rgba(251,191,36,0.18);
    --glow-a:rgba(16,185,129,0.32);
    --glow-b:rgba(14,165,233,0.24);
    --glow-c:rgba(245,158,11,0.16);
    --hero-bg:linear-gradient(145deg,rgba(16,185,129,0.22) 0%,rgba(14,165,233,0.14) 56%,rgba(251,191,36,0.10) 100%);
    --pri-grad:linear-gradient(135deg,#059669 0%,#0284C7 100%);
    --pri-grad-ink:#FFFFFF;
  }

  /* Palette: kuzey (Nordic Night + Sky Blue + Teal) */
  html[data-palette="kuzey"]{
    --bg:#081221;
    --bg-deep:#050B16;
    --surf:rgba(16,29,51,0.92);
    --surf-solid:#101D33;
    --surf2:#182A47;
    --surf3:#21385D;
    --ink:#F4F9FF;
    --mut:#C2D5EC;
    --mut2:#8AA5C5;
    --line:rgba(56,189,248,0.18);
    --line-strong:rgba(56,189,248,0.34);
    --blue:#38BDF8;
    --blue2:#2DD4BF;
    --accent3:#60A5FA;
    --blue-ink:#041A2C;
    --blue-tint:rgba(56,189,248,0.16);
    --accent3-tint:rgba(45,212,191,0.16);
    --glow-a:rgba(56,189,248,0.32);
    --glow-b:rgba(20,184,166,0.24);
    --glow-c:rgba(59,130,246,0.20);
    --hero-bg:linear-gradient(145deg,rgba(56,189,248,0.22) 0%,rgba(20,184,166,0.16) 56%,rgba(59,130,246,0.14) 100%);
    --pri-grad:linear-gradient(135deg,#0284C7 0%,#0D9488 100%);
    --pri-grad-ink:#FFFFFF;
  }

  /* Palette: mercan (Velvet Plum + Vivid Rose + Amber) */
  html[data-palette="mercan"]{
    --bg:#160B11;
    --bg-deep:#0E060B;
    --surf:rgba(36,18,28,0.92);
    --surf-solid:#24121C;
    --surf2:#331A28;
    --surf3:#442335;
    --ink:#FFF5F7;
    --mut:#ECC7D3;
    --mut2:#BC8E9E;
    --line:rgba(251,113,133,0.20);
    --line-strong:rgba(251,146,60,0.36);
    --blue:#FB7185;
    --blue2:#FB923C;
    --accent3:#38BDF8;
    --blue-ink:#2B0610;
    --blue-tint:rgba(251,113,133,0.18);
    --accent3-tint:rgba(56,189,248,0.16);
    --glow-a:rgba(244,63,94,0.32);
    --glow-b:rgba(251,146,60,0.24);
    --glow-c:rgba(6,182,212,0.18);
    --hero-bg:linear-gradient(145deg,rgba(244,63,94,0.22) 0%,rgba(251,146,60,0.16) 56%,rgba(6,182,212,0.12) 100%);
    --pri-grad:linear-gradient(135deg,#E11D48 0%,#EA580C 100%);
    --pri-grad-ink:#FFFFFF;
  }

  /* Palette: gunduz (Dark mode fallback) */
  html[data-palette="gunduz"]{
    --bg:#0A1526;
    --bg-deep:#060D19;
    --surf:rgba(17,32,56,0.92);
    --surf-solid:#112038;
    --surf2:#192E4F;
    --surf3:#233F6B;
    --ink:#F8FAFC;
    --mut:#C4D6EC;
    --mut2:#8BA4C4;
    --line:rgba(56,189,248,0.18);
    --line-strong:rgba(56,189,248,0.34);
    --blue:#38BDF8;
    --blue2:#34D399;
    --accent3:#FB923C;
    --blue-ink:#041A2C;
    --blue-tint:rgba(56,189,248,0.16);
    --accent3-tint:rgba(251,146,60,0.18);
    --glow-a:rgba(2,132,199,0.30);
    --glow-b:rgba(5,150,105,0.24);
    --glow-c:rgba(234,88,12,0.16);
    --hero-bg:linear-gradient(145deg,rgba(2,132,199,0.22) 0%,rgba(5,150,105,0.16) 58%,rgba(234,88,12,0.12) 100%);
    --pri-grad:linear-gradient(135deg,#0284C7 0%,#059669 100%);
    --pri-grad-ink:#FFFFFF;
  }

  /* ==================== Light Theme Overrides (Crisp Figma Daylight Surfaces) ==================== */
  html[data-theme="light"]{
    color-scheme:light;
    --bg:#F5F7FB;
    --bg-deep:#EBF0F7;
    --surf:rgba(255,255,255,0.94);
    --surf-solid:#FFFFFF;
    --surf2:#F1F5F9;
    --surf3:#E2E8F0;
    --ink:#0F172A;
    --mut:#475569;
    --mut2:#64748B;
    --line:rgba(15,23,42,0.10);
    --line-strong:rgba(15,23,42,0.20);
    --blue:#1D4ED8;
    --blue2:#0284C7;
    --accent3:#C2410C;
    --blue-ink:#FFFFFF;
    --blue-tint:rgba(29,78,216,0.10);
    --accent3-tint:rgba(194,65,12,0.11);
    --green:#047857;
    --green-tint:rgba(4,120,87,0.11);
    --amber:#B45309;
    --amber-tint:rgba(180,83,9,0.12);
    --danger:#BE123C;
    --danger-tint:rgba(190,18,60,0.10);
    --glow-a:rgba(37,99,235,0.14);
    --glow-b:rgba(14,165,233,0.14);
    --glow-c:rgba(249,115,22,0.10);
    --hero-bg:linear-gradient(145deg,rgba(37,99,235,0.09) 0%,rgba(14,165,233,0.09) 55%,rgba(249,115,22,0.07) 100%);
    --pri-grad:linear-gradient(135deg,#2563EB 0%,#0284C7 100%);
    --pri-grad-ink:#FFFFFF;
    --shadow:0 16px 38px -14px rgba(15,23,42,0.16);
    --card-shadow:0 1px 2px rgba(15,23,42,0.05),0 6px 18px -10px rgba(15,23,42,0.10);
  }
  html[data-theme="light"][data-palette="gunes"]{
    --bg:#FAF6F1;
    --bg-deep:#F3EBE1;
    --surf2:#F6EFE6;
    --surf3:#ECE0D1;
    --ink:#1F130A;
    --mut:#5C3D24;
    --mut2:#825E40;
    --blue:#C2410C;
    --blue2:#B45309;
    --accent3:#BE123C;
    --blue-tint:rgba(194,65,12,0.11);
    --glow-a:rgba(245,158,11,0.18);
    --glow-b:rgba(249,115,22,0.14);
    --glow-c:rgba(251,113,133,0.12);
    --hero-bg:linear-gradient(145deg,rgba(245,158,11,0.12) 0%,rgba(249,115,22,0.10) 56%,rgba(251,113,133,0.08) 100%);
    --pri-grad:linear-gradient(135deg,#D97706 0%,#EA580C 100%);
  }
  html[data-theme="light"][data-palette="zumrut"]{
    --bg:#F4FAF7;
    --bg-deep:#E6F4ED;
    --surf2:#ECF7F1;
    --surf3:#DBEFE5;
    --ink:#07231A;
    --mut:#2D594B;
    --mut2:#4D7A6B;
    --blue:#047857;
    --blue2:#0284C7;
    --accent3:#B45309;
    --blue-tint:rgba(4,120,87,0.11);
    --glow-a:rgba(16,185,129,0.16);
    --glow-b:rgba(14,165,233,0.14);
    --glow-c:rgba(245,158,11,0.10);
    --hero-bg:linear-gradient(145deg,rgba(16,185,129,0.11) 0%,rgba(14,165,233,0.09) 56%,rgba(245,158,11,0.07) 100%);
    --pri-grad:linear-gradient(135deg,#059669 0%,#0284C7 100%);
  }
  html[data-theme="light"][data-palette="kuzey"]{
    --bg:#F4F8FD;
    --bg-deep:#E7F0FA;
    --surf2:#EDF4FC;
    --surf3:#DCE9F8;
    --ink:#0B1E36;
    --mut:#3B5472;
    --mut2:#5C7696;
    --blue:#0369A1;
    --blue2:#0F766E;
    --accent3:#1D4ED8;
    --blue-tint:rgba(3,105,161,0.11);
    --glow-a:rgba(56,189,248,0.16);
    --glow-b:rgba(20,184,166,0.14);
    --glow-c:rgba(59,130,246,0.10);
    --hero-bg:linear-gradient(145deg,rgba(56,189,248,0.12) 0%,rgba(20,184,166,0.10) 56%,rgba(59,130,246,0.08) 100%);
    --pri-grad:linear-gradient(135deg,#0284C7 0%,#0D9488 100%);
  }
  html[data-theme="light"][data-palette="mercan"]{
    --bg:#FDF5F7;
    --bg-deep:#F8E7EC;
    --surf2:#FAEEF1;
    --surf3:#F4DDE4;
    --ink:#2B0A16;
    --mut:#683346;
    --mut2:#8C5568;
    --blue:#BE123C;
    --blue2:#C2410C;
    --accent3:#0369A1;
    --blue-tint:rgba(190,18,60,0.11);
    --glow-a:rgba(244,63,94,0.14);
    --glow-b:rgba(251,146,60,0.14);
    --glow-c:rgba(6,182,212,0.10);
    --hero-bg:linear-gradient(145deg,rgba(244,63,94,0.11) 0%,rgba(251,146,60,0.10) 56%,rgba(6,182,212,0.08) 100%);
    --pri-grad:linear-gradient(135deg,#E11D48 0%,#EA580C 100%);
  }
  html[data-theme="light"][data-palette="gunduz"]{
    --bg:#F5F8FC;
    --bg-deep:#E8EFF8;
    --surf2:#EDF3FA;
    --surf3:#DCE7F5;
    --ink:#0A1D37;
    --mut:#3D5472;
    --mut2:#5F7896;
    --blue:#0369A1;
    --blue2:#047857;
    --accent3:#C2410C;
    --blue-tint:rgba(3,105,161,0.11);
    --glow-a:rgba(2,132,199,0.14);
    --glow-b:rgba(5,150,105,0.12);
    --glow-c:rgba(234,88,12,0.09);
    --hero-bg:linear-gradient(145deg,rgba(2,132,199,0.10) 0%,rgba(5,150,105,0.09) 58%,rgba(234,88,12,0.07) 100%);
    --pri-grad:linear-gradient(135deg,#0284C7 0%,#059669 100%);
  }

  /* 7 Built-in Assistant & Mini-App Themes (WCAG AA+ Contrast Verified) */
  html[data-assistant-theme="aurora"][data-assistant-themed="1"]{
    color-scheme:dark;--bg:#0B1120;--bg-deep:#070C18;--surf:rgba(19,28,49,0.94);--surf-solid:#131C31;--surf2:#1B2742;--surf3:#243456;--ink:#F8FAFC;--mut:#CBD5E1;--mut2:#94A3B8;--line:rgba(148,163,184,0.18);--line-strong:rgba(148,163,184,0.34);--blue:#60A5FA;--blue2:#38BDF8;--accent3:#FB923C;--blue-tint:rgba(96,165,250,0.16);--green:#34D399;--green-tint:rgba(52,211,153,0.16);--danger:#FB7185;--danger-tint:rgba(251,113,133,0.16);--pri-grad:linear-gradient(135deg,#2563EB 0%,#0EA5E9 100%);--pri-grad-ink:#FFFFFF;
  }
  html[data-assistant-theme="editorial"]{
    color-scheme:light;--bg:#FAF8F4;--bg-deep:#F2EDE4;--surf:rgba(255,255,255,0.96);--surf-solid:#FFFFFF;--surf2:#F4EFE6;--surf3:#E9E0D2;--ink:#18181B;--mut:#4B4B53;--mut2:#71717A;--line:rgba(24,24,27,0.11);--line-strong:rgba(24,24,27,0.22);--blue:#B45309;--blue2:#0F766E;--accent3:#0F766E;--blue-tint:rgba(180,83,9,0.11);--green:#047857;--green-tint:rgba(4,120,87,0.11);--danger:#BE123C;--danger-tint:rgba(190,18,60,0.10);--pri-grad:linear-gradient(135deg,#B45309 0%,#0F766E 100%);--pri-grad-ink:#FFFFFF;
  }
  html[data-assistant-theme="emerald"]{
    color-scheme:dark;--bg:#061712;--bg-deep:#030F0C;--surf:rgba(13,36,29,0.94);--surf-solid:#0D241D;--surf2:#14352B;--surf3:#1D483B;--ink:#ECFDF5;--mut:#B8E6D5;--mut2:#7EBFA9;--line:rgba(52,211,153,0.20);--line-strong:rgba(52,211,153,0.36);--blue:#34D399;--blue2:#38BDF8;--accent3:#FBBF24;--blue-tint:rgba(52,211,153,0.16);--green:#34D399;--green-tint:rgba(52,211,153,0.16);--danger:#FB7185;--danger-tint:rgba(251,113,133,0.16);--pri-grad:linear-gradient(135deg,#059669 0%,#0284C7 100%);--pri-grad-ink:#FFFFFF;
  }
  html[data-assistant-theme="coral"]{
    color-scheme:light;--bg:#FFF8F6;--bg-deep:#FCECE7;--surf:rgba(255,255,255,0.96);--surf-solid:#FFFFFF;--surf2:#FFF0EC;--surf3:#FDE0D7;--ink:#1C1917;--mut:#57534E;--mut2:#78716C;--line:rgba(28,25,23,0.11);--line-strong:rgba(225,29,72,0.28);--blue:#BE123C;--blue2:#EA580C;--accent3:#EA580C;--blue-tint:rgba(190,18,60,0.10);--green:#047857;--green-tint:rgba(4,120,87,0.11);--danger:#BE123C;--danger-tint:rgba(190,18,60,0.10);--pri-grad:linear-gradient(135deg,#E11D48 0%,#EA580C 100%);--pri-grad-ink:#FFFFFF;
  }
  html[data-assistant-theme="obsidian"]{
    color-scheme:dark;--bg:#09090B;--bg-deep:#040406;--surf:rgba(20,20,24,0.95);--surf-solid:#141418;--surf2:#1E1E24;--surf3:#2A2A33;--ink:#FAFAFA;--mut:#D4D4D8;--mut2:#A1A1AA;--line:rgba(255,255,255,0.12);--line-strong:rgba(255,255,255,0.24);--blue:#A78BFA;--blue2:#60A5FA;--accent3:#38BDF8;--blue-tint:rgba(167,139,250,0.18);--green:#34D399;--green-tint:rgba(52,211,153,0.16);--danger:#FB7185;--danger-tint:rgba(251,113,133,0.16);--pri-grad:linear-gradient(135deg,#7C3AED 0%,#2563EB 100%);--pri-grad-ink:#FFFFFF;
  }
  html[data-assistant-theme="minimal"]{
    color-scheme:light;--bg:#F8FAFC;--bg-deep:#EEF2F6;--surf:rgba(255,255,255,0.98);--surf-solid:#FFFFFF;--surf2:#F1F5F9;--surf3:#E2E8F0;--ink:#0F172A;--mut:#475569;--mut2:#64748B;--line:rgba(15,23,42,0.10);--line-strong:rgba(15,23,42,0.20);--blue:#1D4ED8;--blue2:#0F766E;--accent3:#0F766E;--blue-tint:rgba(29,78,216,0.10);--green:#047857;--green-tint:rgba(4,120,87,0.11);--danger:#BE123C;--danger-tint:rgba(190,18,60,0.10);--pri-grad:linear-gradient(135deg,#2563EB 0%,#0F766E 100%);--pri-grad-ink:#FFFFFF;
  }
  html[data-assistant-theme="sunset"]{
    color-scheme:dark;--bg:#170E16;--bg-deep:#0F080E;--surf:rgba(36,23,34,0.94);--surf-solid:#241722;--surf2:#322030;--surf3:#432B40;--ink:#FFF7ED;--mut:#F5D0B5;--mut2:#CCA08A;--line:rgba(251,191,36,0.20);--line-strong:rgba(251,191,36,0.36);--blue:#FBBF24;--blue2:#F472B6;--accent3:#FB923C;--blue-tint:rgba(251,191,36,0.16);--green:#34D399;--green-tint:rgba(52,211,153,0.16);--danger:#FB7185;--danger-tint:rgba(251,113,133,0.16);--pri-grad:linear-gradient(135deg,#D97706 0%,#DB2777 100%);--pri-grad-ink:#FFFFFF;
  }

  @media (pointer:coarse), (max-width:560px){
    :root{--target-size:44px}
  }

  *,*::before,*::after{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
  html,body{
    margin:0;padding:0;width:100%;max-width:100%;height:100%;
    overflow:hidden;overflow-x:clip;
    background:var(--bg);color:var(--ink);
    font-family:var(--font-sans);
    font-size:15px;line-height:1.48;overflow-wrap:break-word;
    -webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;
    -webkit-text-size-adjust:100%;
  }

  /* Atmospheric Layered Mobile Shell */
  .app{
    position:relative;display:flex;flex-direction:column;
    width:100%;max-width:520px;height:var(--app-h,100dvh);margin:0 auto;
    background:var(--bg);overflow:hidden;overflow-x:clip;isolation:isolate;
  }
  @media (min-width:560px){
    body{display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 20% 15%,var(--glow-a),transparent 52%),radial-gradient(circle at 82% 85%,var(--glow-b),transparent 52%),var(--bg-deep)}
    .app{height:min(var(--app-h,100dvh),920px);border-radius:30px;border:1px solid var(--line-strong);box-shadow:var(--shadow)}
  }
  .app::before{
    content:"";position:absolute;inset:0;z-index:0;pointer-events:none;
    background:
      radial-gradient(115% 68% at 10% -6%,var(--glow-a) 0%,transparent 58%),
      radial-gradient(95% 62% at 96% 12%,var(--glow-b) 0%,transparent 56%),
      radial-gradient(90% 58% at 78% 96%,var(--glow-c) 0%,transparent 58%),
      linear-gradient(180deg,transparent 0%,rgba(0,0,0,0.04) 100%);
  }
  .app > *{position:relative;z-index:1}

  /* Top Header & Colorful Logo */
  .topbar{
    flex:none;
    padding:calc(10px + var(--safe-t)) max(14px,var(--safe-r)) 10px max(14px,var(--safe-l));
    display:flex;flex-direction:column;gap:10px;
    background:linear-gradient(180deg,var(--surf) 0%,rgba(0,0,0,0) 100%);
    backdrop-filter:blur(22px) saturate(145%);
    -webkit-backdrop-filter:blur(22px) saturate(145%);
    border-bottom:1px solid var(--line);
    z-index:20;
  }
  .top-row{display:flex;align-items:center;justify-content:space-between;gap:10px;min-width:0}
  .brand{display:flex;align-items:center;gap:11px;flex:1 1 0%;min-width:0}
  .spark{
    width:42px;height:42px;border-radius:14px;flex:none;
    display:grid;place-items:center;position:relative;overflow:hidden;
    box-shadow:0 8px 20px -6px var(--glow-a),0 0 0 1px rgba(255,255,255,0.18);
  }
  .spark svg,.spark .logo-img{width:100%;height:100%;display:block;object-fit:cover;border-radius:14px}
  .brand-txt{min-width:0;flex:1}
  .brand-row{display:flex;align-items:center;gap:6px;min-width:0}
  .brand-row h1{
    margin:0;font-size:17px;font-weight:700;letter-spacing:-0.02em;line-height:1.22;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  }
  .live-pill{
    display:inline-flex;align-items:center;gap:5px;flex:none;
    padding:3px 8px;border-radius:999px;font-size:12px;font-weight:650;
    background:var(--green-tint);color:var(--green);letter-spacing:0.01em;
  }
  .live-dot{width:6px;height:6px;border-radius:999px;background:var(--green);box-shadow:0 0 8px var(--green);flex:none}
  .brand-sub{font-size:12.5px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px;line-height:1.3}

  .top-actions{display:flex;align-items:center;gap:6px;flex:none}
  .ico-btn{
    width:var(--target-size);height:var(--target-size);min-width:var(--target-size);min-height:var(--target-size);
    border-radius:var(--r-md);border:1px solid var(--line);
    background:var(--surf2);color:var(--ink);
    display:grid;place-items:center;cursor:pointer;flex:none;
    transition:transform .16s var(--gem-ease),border-color .18s,background .18s;
  }
  .ico-btn:hover,.ico-btn:focus-visible{border-color:var(--line-strong);background:var(--surf3);outline:none}
  .ico-btn:focus-visible{box-shadow:0 0 0 2px var(--blue)}
  .ico-btn:active{transform:scale(0.95)}
  .pal-dot{
    width:20px;height:20px;border-radius:999px;display:block;
    background:var(--wp-dot,linear-gradient(135deg,#0D2454 0%,#2563EB 44%,#FF6B2B 100%));
    box-shadow:0 0 0 2px rgba(255,255,255,0.34);
  }

  /* Segmented Tab Bar */
  .seg{
    width:100%;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));
    align-items:center;background:var(--surf2);
    border:1px solid var(--line);border-radius:14px;padding:4px;gap:4px;
  }
  .seg button{
    border:0;background:transparent;color:var(--mut);
    font-family:var(--font-sans,inherit);font-size:13.5px;font-weight:600;line-height:1;padding:10px 8px;min-height:44px;
    border-radius:10px;cursor:pointer;
    display:inline-flex;align-items:center;justify-content:center;gap:6px;
    transition:background .2s var(--gem-ease),color .2s var(--gem-ease),box-shadow .2s var(--gem-ease);
    min-width:0;
  }
  .seg button svg{width:16px;height:16px;flex:none;opacity:0.88}
  .seg button.on{
    background:var(--pri-grad);color:var(--pri-grad-ink);
    box-shadow:0 4px 12px -4px var(--glow-a);
  }
  .seg button.on svg{opacity:1}
  .pill-badge{
    font-size:11.5px;font-weight:750;padding:2px 7px;border-radius:999px;
    background:var(--accent3);color:#FFFFFF;line-height:1.15;
  }
  .seg button.on .pill-badge{background:rgba(255,255,255,0.24);color:#FFFFFF}

  /* Swipeable Main Views */
  .pager{position:relative;flex:1;min-height:0;overflow:hidden}
  .track{display:flex;width:300%;height:100%;transition:transform .34s var(--gem-ease);will-change:transform}
  .pane{
    width:33.3333%;height:100%;overflow-y:auto;overflow-x:hidden;
    overscroll-behavior-y:contain;scrollbar-width:none;
    padding:14px max(16px,var(--safe-r)) calc(122px + var(--safe-b)) max(16px,var(--safe-l));
    scroll-padding-bottom:calc(126px + var(--safe-b));
    display:flex;flex-direction:column;gap:14px;-webkit-overflow-scrolling:touch;
  }
  .pane::-webkit-scrollbar{display:none}
  .ptr-bar{flex:none;display:flex;align-items:center;justify-content:center;gap:6px;height:0;overflow:hidden;color:var(--mut);font-size:13px;transition:height .22s var(--gem-ease)}
  .ptr-bar.open{height:34px}

  /* Characterful Hero Spotlight Stage */
  .hero{
    flex:none;position:relative;overflow:hidden;
    padding:18px 16px 16px;border-radius:var(--r-xl);
    background:var(--hero-bg),var(--surf);
    border:1px solid var(--line-strong);
    box-shadow:var(--card-shadow);
    display:flex;flex-direction:column;gap:12px;
    animation:gemEnter .38s var(--gem-ease) both;
  }
  .hero::after{
    content:"";position:absolute;top:-38px;right:-32px;width:136px;height:136px;
    border-radius:999px;background:radial-gradient(circle,var(--glow-b) 0%,transparent 70%);
    pointer-events:none;z-index:0;
  }
  .hero > *{position:relative;z-index:1}
  .hero-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
  .hero-copy{flex:1;min-width:0}
  .hero-eyebrow{
    display:inline-flex;align-items:center;gap:6px;
    font-size:12px;font-weight:700;letter-spacing:0.03em;text-transform:uppercase;
    color:var(--blue);margin-bottom:6px;
  }
  .hero h2{
    margin:0 0 6px;font-size:clamp(21px,5.6vw,25px);font-weight:750;
    letter-spacing:-0.025em;line-height:1.2;text-wrap:balance;
  }
  .hero p{margin:0;color:var(--mut);font-size:14.5px;line-height:1.5;text-wrap:pretty}

  /* Interactive Luminous Voice Orb inside Hero */
  .hero-orb{
    width:54px;height:54px;border-radius:16px;border:1px solid rgba(255,255,255,0.24);
    background:var(--pri-grad);color:var(--pri-grad-ink);
    display:grid;place-items:center;cursor:pointer;flex:none;position:relative;
    box-shadow:0 12px 26px -8px var(--glow-a),inset 0 1px 1px rgba(255,255,255,0.36);
    transition:transform .2s var(--gem-ease),box-shadow .2s var(--gem-ease);
  }
  .hero-orb:active{transform:scale(0.94)}
  .hero-orb.speaking{animation:orbPulse 1.8s ease-in-out infinite}
  html[data-template="orb-ses"] .hero-orb{width:62px;height:62px;border-radius:999px}

  /* Live Pulse Strip inside Hero */
  .pulse-strip{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
  .pulse-stat{
    border:1px solid var(--line);background:rgba(255,255,255,0.04);
    border-radius:var(--r-md);padding:8px 10px;
    display:flex;flex-direction:column;gap:2px;text-align:left;
    color:inherit;font:inherit;cursor:pointer;min-width:0;
    transition:background .18s,border-color .18s,transform .16s var(--gem-ease);
  }
  html[data-theme="light"] .pulse-stat{background:rgba(241,245,249,0.85)}
  .pulse-stat:active{transform:scale(0.97)}
  .pulse-stat small{font-size:12px;font-weight:600;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .pulse-stat strong{font-size:16px;font-weight:750;font-variant-numeric:tabular-nums;color:var(--ink)}
  .pulse-stat.is-hot strong{color:var(--accent3)}
  .pulse-stat.is-good strong{color:var(--green)}

  /* Quick Action Chips & Saha 2-Col Action Deck */
  .chips{flex:none;display:flex;gap:8px;overflow-x:auto;padding:2px 0;scrollbar-width:none}
  .chips::-webkit-scrollbar{display:none}
  .chip{
    flex:none;border:1px solid var(--line);background:var(--surf-solid);color:var(--ink);
    font-family:var(--font-sans,inherit);font-size:13.5px;font-weight:600;line-height:1.25;padding:9px 14px 9px 10px;min-height:44px;
    border-radius:var(--r-md);cursor:pointer;white-space:nowrap;
    display:inline-flex;align-items:center;gap:8px;
    box-shadow:var(--card-shadow);
    transition:transform .16s var(--gem-ease),border-color .2s,background .2s;
  }
  .chip:hover{border-color:var(--line-strong)}
  .chip:active{transform:scale(0.97)}
  .chip-ico{
    width:28px;height:28px;border-radius:8px;flex:none;
    display:grid;place-items:center;
    background:var(--blue-tint);color:var(--blue);
  }
  .chip[data-tone="warm"] .chip-ico{background:var(--accent3-tint);color:var(--accent3)}
  .chip[data-tone="good"] .chip-ico{background:var(--green-tint);color:var(--green)}
  .chip[data-tone="amber"] .chip-ico{background:var(--amber-tint);color:var(--amber)}

  /* Template specialization: Saha & Hızlı İşlem uses bold thumb-ready 2-column action tiles */
  html[data-template="saha-hizli"] .chips{
    display:grid;grid-template-columns:repeat(2,minmax(0,1fr));
    overflow-x:visible;gap:10px;
  }
  html[data-template="saha-hizli"] .chip{
    white-space:normal;text-align:left;align-items:center;
    padding:12px;min-height:54px;border-radius:14px;
    background:linear-gradient(155deg,var(--surf2) 0%,var(--surf-solid) 100%);
  }
  html[data-template="saha-hizli"] .chip:last-child:nth-child(odd){grid-column:1 / -1}
  html[data-template="saha-hizli"] .chip-ico{width:32px;height:32px;border-radius:10px}

  /* Cards (Figma Elevated Depth, Symmetric KPIs, Zero Side Borders) */
  .card{
    flex:none;background:var(--surf-solid);
    border:1px solid var(--line);border-radius:var(--r-lg);padding:16px;
    display:flex;flex-direction:column;gap:12px;
    box-shadow:var(--card-shadow);
    animation:gemEnter .32s var(--gem-ease) both;
    min-width:0;max-width:100%;
  }
  .card-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;min-width:0}
  .card-head h3{margin:0;font-size:16px;font-weight:700;letter-spacing:-0.015em;line-height:1.3;text-wrap:balance;min-width:0;flex:1}
  .tag{
    font-size:12.5px;font-weight:650;padding:4px 10px;border-radius:999px;
    background:var(--surf2);color:var(--mut);border:1px solid var(--line);
    display:inline-flex;align-items:center;gap:5px;flex:none;line-height:1.2;
  }
  .tag::before{content:"";width:6px;height:6px;border-radius:999px;background:currentColor;opacity:0.9}
  .tag.blue{background:var(--blue-tint);color:var(--blue);border-color:transparent}
  .tag.green{background:var(--green-tint);color:var(--green);border-color:transparent}
  .tag.warm{background:var(--accent3-tint);color:var(--accent3);border-color:transparent}
  .prose{margin:0;font-size:14.5px;line-height:1.58;color:var(--mut);text-wrap:pretty}

  /* Symmetric Auto-Fit KPI Row (Crisp Figma Metric Cards) */
  .kpi-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;min-width:0}
  .kpi{
    background:var(--surf-solid);border:1px solid var(--line);border-radius:var(--r-lg);
    padding:14px 15px;display:flex;flex-direction:column;gap:5px;min-width:0;
    box-shadow:var(--card-shadow);
  }
  .kpi small{font-size:12.5px;font-weight:600;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.25}
  .kpi strong{font-size:23px;font-weight:750;letter-spacing:-0.025em;line-height:1.15;font-variant-numeric:tabular-nums;color:var(--ink)}
  .kpi.is-accent strong{color:var(--blue)}
  .kpi.is-warm strong{color:var(--accent3)}

  /* Gmail-style Mail Rows with Swipe Gestures */
  .gm-list{flex:none;display:flex;flex-direction:column;gap:10px}
  .gm-swipe{flex:none;position:relative;border-radius:var(--r-lg);overflow:hidden;touch-action:pan-y}
  .gm-bg{position:absolute;inset:0;display:flex;align-items:center;justify-content:space-between;padding:0 18px;font-size:13.5px;font-weight:700;pointer-events:none;background:var(--surf2)}
  .gm-bg .act-r{color:var(--blue)}
  .gm-bg .act-l{color:var(--green)}
  .gm-row{
    position:relative;z-index:2;background:var(--surf-solid);border:1px solid var(--line);
    border-radius:var(--r-lg);padding:13px 14px;display:flex;align-items:flex-start;gap:12px;
    cursor:pointer;transition:transform .26s var(--gem-ease),background .2s;user-select:none;
  }
  .gm-row.is-unread{background:color-mix(in oklab,var(--surf-solid) 90%,var(--blue) 10%);border-color:var(--line-strong)}
  .gm-avatar{
    width:42px;height:42px;border-radius:12px;display:grid;place-items:center;
    font-weight:750;font-size:15.5px;color:#0B1220;flex:none;
    box-shadow:0 4px 12px -6px rgba(0,0,0,0.32);
  }
  .gm-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
  .gm-top{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .gm-sender{font-size:14.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .gm-row.is-unread .gm-sender{font-weight:750}
  .gm-time{font-size:12px;color:var(--mut);flex:none}
  .gm-subj{font-size:14px;font-weight:550;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .gm-row.is-unread .gm-subj{font-weight:700}
  .gm-snip{font-size:13px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .gm-star{width:44px;height:44px;border-radius:var(--r-md);border:0;background:transparent;color:var(--mut2);display:grid;place-items:center;cursor:pointer;flex:none;font-size:18px}
  .gm-star.on{color:var(--amber)}

  /* Figma Action Buttons (Crisp Rounded-Rect Hierarchy) */
  .card-foot{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
  .btn-pill{
    min-height:44px;padding:10px 16px;border-radius:var(--r-md);border:1px solid var(--line-strong);
    background:var(--surf2);color:var(--ink);font-family:var(--font-sans,inherit);font-size:14px;font-weight:600;line-height:1.15;
    cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:7px;
    transition:transform .22s cubic-bezier(0.22,1,0.36,1),background .18s,border-color .18s,box-shadow .18s;
    transition:transform .34s linear(0, 0.45 12%, 0.92 32%, 1.06 54%, 0.99 78%, 1),background .18s,border-color .18s,box-shadow .18s;
  }
  .btn-pill:hover{background:var(--surf3)}
  .btn-pill:active{transform:scale(0.97)}
  .btn-pill:focus-visible{outline:2px solid var(--blue);outline-offset:2px}
  .btn-pill.pri{
    background:var(--pri-grad);color:var(--pri-grad-ink);border-color:transparent;
    box-shadow:0 4px 14px -4px var(--glow-a),inset 0 1px 0 rgba(255,255,255,0.22);
  }
  .btn-pill.good{background:var(--green-tint);color:var(--green);border-color:color-mix(in srgb,var(--green) 32%,transparent)}

  /* Single-Row Scrollable Filter Rail on Mobile */
  .filters{
    display:flex;gap:7px;flex-wrap:nowrap;overflow-x:auto;overflow-y:hidden;
    padding:2px 0 4px;scrollbar-width:none;-webkit-overflow-scrolling:touch;
    max-width:100%;min-width:0;
  }
  .filters::-webkit-scrollbar{display:none}
  .flt{
    flex:none;white-space:nowrap;
    border:1px solid var(--line);background:var(--surf-solid);color:var(--mut);
    padding:0 14px;min-height:40px;border-radius:10px;font-family:var(--font-sans,inherit);font-size:13.5px;font-weight:600;line-height:1;cursor:pointer;
    display:inline-flex;align-items:center;justify-content:center;gap:6px;
    transition:background .18s,color .18s,border-color .18s;
  }
  .flt:hover{color:var(--ink);border-color:var(--line-strong)}
  .flt.on{
    background:var(--blue-tint);color:var(--blue);
    border-color:color-mix(in srgb,var(--blue) 45%,transparent);font-weight:700;
  }

  /* Activity Items */
  .act-item{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 13px;border-radius:var(--r-md);background:var(--surf2);border:1px solid var(--line);min-width:0}
  .act-item b{display:block;font-size:14px;font-weight:650;color:var(--ink);line-height:1.3}
  .act-item small{display:block;font-size:12.5px;color:var(--mut);line-height:1.35}

  /* Bottom Floating Voice & Type Dock */
  .dock{
    position:absolute;left:0;right:0;bottom:0;
    padding:10px max(14px,var(--safe-r)) max(12px,var(--safe-b)) max(14px,var(--safe-l));
    background:linear-gradient(180deg,transparent 0%,var(--bg) 34%);
    z-index:30;display:flex;flex-direction:column;gap:8px;
  }
  .ready-strip{
    display:flex;gap:7px;overflow-x:auto;padding:2px 2px 0;scrollbar-width:none;align-items:center;
  }
  .ready-strip::-webkit-scrollbar{display:none}
  .ready-pill{
    flex:none;display:inline-flex;align-items:center;gap:5px;min-height:38px;padding:6px 12px;
    border-radius:10px;border:1px solid var(--line);background:var(--surf-solid);color:var(--ink);
    font-family:var(--font-sans,inherit);font-size:12.5px;font-weight:600;line-height:1;cursor:pointer;white-space:nowrap;
  }
  .ready-pill.is-skill{background:var(--blue-tint);color:var(--blue);border-color:color-mix(in srgb,var(--blue) 32%,transparent)}
  .live-bar{
    display:none;align-items:center;justify-content:space-between;gap:10px;
    padding:10px 12px;border-radius:18px;
    background:var(--surf-solid);border:1px solid var(--line-strong);
    box-shadow:var(--shadow);animation:gemEnter .25s var(--gem-ease) both;
  }
  .live-bar.on{display:flex}
  .wave{display:flex;align-items:center;gap:3px;height:22px;flex:none}
  .wave span{width:3.5px;height:8px;border-radius:4px;background:var(--blue);animation:waveDance 1s ease-in-out infinite}
  .wave span:nth-child(2){animation-delay:.14s;height:16px;background:var(--blue2)}
  .wave span:nth-child(3){animation-delay:.28s;height:21px;background:var(--accent3)}
  .wave span:nth-child(4){animation-delay:.42s;height:13px;background:var(--green)}
  .live-txt{flex:1;min-width:0;font-size:13.5px;font-weight:600;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

  .pill-composer{
    display:flex;align-items:center;gap:6px;padding:6px 7px;border-radius:22px;
    background:var(--surf-solid);border:1px solid var(--line-strong);
    box-shadow:var(--shadow);
  }
  .pill-composer:focus-within{border-color:var(--blue);box-shadow:0 0 0 3px var(--blue-tint),var(--shadow)}
  .pill-composer :is(input,textarea){
    flex:1;min-width:0;border:0;background:transparent;color:var(--ink);
    font-family:var(--font-sans,inherit);font-size:16px;font-weight:450;line-height:1.35;padding:10px 6px;outline:none;min-height:44px;max-height:110px;
    resize:none;box-sizing:border-box;
  }
  .pill-composer :is(input,textarea)::placeholder{color:var(--mut2)}
  .c-btn{
    width:44px;height:44px;border-radius:999px;border:0;
    background:transparent;color:var(--mut);
    display:grid;place-items:center;cursor:pointer;flex:none;
    transition:transform .16s var(--gem-ease),background .2s,color .2s;
  }
  .c-btn:active{transform:scale(0.94)}
  .c-btn:hover{background:var(--surf3);color:var(--ink)}
  .c-btn.live{background:var(--pri-grad);color:var(--pri-grad-ink);box-shadow:0 6px 16px -6px var(--glow-a)}
  .c-btn.live.on{box-shadow:0 0 0 4px var(--blue-tint),0 8px 20px -6px var(--glow-a)}
  .c-btn.send{background:var(--pri-grad);color:var(--pri-grad-ink)}

  /* Slide-up Bottom Sheet */
  .sheet-bg{position:fixed;inset:0;background:rgba(2,6,23,0.58);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);z-index:50;display:none;align-items:flex-end;justify-content:center}
  .sheet-bg.on{display:flex}
  .sheet{
    width:100%;max-width:min(100vw,520px);max-height:84dvh;background:var(--surf-solid);
    border-radius:24px 24px 0 0;border-top:1px solid var(--line-strong);
    padding:12px 18px max(22px,var(--safe-b));
    display:flex;flex-direction:column;gap:12px;overflow-y:auto;overflow-x:hidden;
    animation:sheetUp .3s var(--gem-ease) both;touch-action:pan-y;
  }
  .grab{width:38px;height:4px;border-radius:999px;background:var(--mut2);opacity:0.45;margin:2px auto 4px;flex:none}
  .sheet h3{margin:0;font-size:18px;font-weight:700;line-height:1.3;text-wrap:balance}
  .sheet-meta{font-size:13px;color:var(--mut);line-height:1.35}
  .sheet-body{font-size:15px;line-height:1.62;color:var(--ink);white-space:pre-wrap;text-wrap:pretty}

  .toast{
    position:absolute;inset-inline:0;margin:auto;width:fit-content;bottom:calc(100% + 6px);pointer-events:none;overflow-wrap:anywhere;
    background:var(--surf-solid);color:var(--ink);border:1px solid var(--line-strong);
    padding:10px 16px;border-radius:12px;font-size:13.5px;font-weight:600;
    box-shadow:var(--shadow);z-index:70;display:none;max-width:90%;text-align:center;
  }
  .toast.on{display:block;animation:gemEnter .22s var(--gem-ease) both}

  @media (max-width:360px){
    .topbar{padding-left:12px;padding-right:12px}
    .pane{padding-left:12px;padding-right:12px}
    .hero{padding:14px 13px 12px}
    .hero-orb{width:48px;height:48px}
    .seg button{font-size:12.5px;padding:8px 5px}
    .pulse-stat{padding:7px 8px}
  }

  @keyframes gemEnter{from{opacity:0;transform:translateY(10px) scale(0.99)}to{opacity:1;transform:none}}
  @keyframes sheetUp{from{transform:translateY(32px);opacity:0}to{transform:none;opacity:1}}
  @keyframes waveDance{0%,100%{transform:scaleY(0.55)}50%{transform:scaleY(1.18)}}
  @keyframes orbPulse{0%,100%{box-shadow:0 0 0 0 var(--blue-tint),0 12px 26px -8px var(--glow-a)}50%{box-shadow:0 0 0 10px transparent,0 14px 30px -6px var(--glow-b)}}
  @media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
  @media (forced-colors:active){
    .card,.hero,.pill-composer,.live-bar,.seg,.chip,.ico-btn,.btn-pill{border:1px solid CanvasText!important;background:Canvas!important;color:CanvasText!important}
    .seg button.on,.btn-pill.pri,.c-btn.live,.flt.on{background:Highlight!important;color:HighlightText!important}
  }
${assistantChatCss}
${springboardCss}
${celebrationCss}
  .os-idle-coach-host{margin:0 0 12px;padding:0 max(14px,var(--safe-r)) 0 max(14px,var(--safe-l))}
  .os-idle-coach-host:empty,.mob-coach-host:empty,#buildProgressHost:empty{display:none}
  .mob-coach-host{margin:0 0 12px}
  .mob-coach-card{border-radius:var(--r-lg);border:1px solid var(--line-strong);background:var(--surf-solid);box-shadow:var(--card-shadow);padding:16px;display:flex;flex-direction:column;gap:11px;color:var(--ink);min-width:0}
  .mob-coach-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}
  .mob-coach-kicker{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:var(--blue-tint);color:var(--blue);font-size:12px;font-weight:700}
  .mob-coach-title{margin:5px 0 0;font-size:16px;font-weight:700;line-height:1.3;color:var(--ink)}
  .mob-coach-sub{margin:4px 0 0;font-size:13.5px;line-height:1.48;color:var(--mut)}
  .mob-coach-close{flex:none;min-width:40px;min-height:40px;border-radius:10px;border:1px solid var(--line);background:var(--surf2);color:var(--mut);display:grid;place-items:center;cursor:pointer;font-size:16px}
  .mob-coach-spheres{display:flex;flex-wrap:wrap;gap:7px}
  .mob-sphere-btn{min-height:40px;padding:7px 12px;border-radius:10px;border:1px solid var(--line);background:var(--surf2);color:var(--ink);font-size:13px;font-weight:600;cursor:pointer}
  .mob-sphere-btn.is-active{background:var(--pri-grad);color:var(--pri-grad-ink);border-color:transparent}
  .mob-coach-form{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .mob-coach-input{flex:1 1 180px;min-width:0;min-height:46px;padding:10px 13px;border-radius:var(--r-md);border:1px solid var(--line-strong);background:var(--surf2);color:var(--ink);font-size:16px;font-family:inherit}
  .mob-coach-btn{min-height:46px;padding:0 15px;border-radius:var(--r-md);border:0;background:var(--pri-grad);color:var(--pri-grad-ink);font-size:14px;font-weight:650;cursor:pointer;white-space:nowrap}
  .mob-coach-understood{padding:11px 13px;border-radius:var(--r-md);border:1px solid var(--line);background:var(--blue-tint);font-size:13.5px;line-height:1.48;color:var(--ink)}
  .mob-idea-list{display:grid;grid-template-columns:1fr;gap:10px}
  .mob-idea-card{border-radius:var(--r-md);border:1px solid var(--line);background:var(--surf2);padding:13px;display:flex;flex-direction:column;gap:8px}
  .mob-idea-top{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}
  .mob-idea-top strong{font-size:14.5px;line-height:1.3;color:var(--ink)}
  .mob-idea-badge{flex:none;padding:3px 9px;border-radius:999px;background:var(--green-tint);color:var(--green);font-size:12px;font-weight:700}
  .mob-idea-desc{margin:0;font-size:13px;line-height:1.45;color:var(--mut)}
  .mob-idea-caps{display:flex;flex-wrap:wrap;gap:6px}
  .mob-idea-cap{font-size:12px;padding:3px 8px;border-radius:8px;border:1px solid var(--line);color:var(--mut);background:var(--surf-solid)}
  .mob-idea-actions{display:flex;flex-wrap:wrap;gap:7px;margin-top:2px}
  .mob-learn-card{border-radius:var(--r-lg);border:1px solid var(--line-strong);background:var(--surf-solid);padding:16px;display:flex;flex-direction:column;gap:11px}
  .mob-learn-badges{display:flex;flex-wrap:wrap;gap:7px}
  .mob-milestone-pill{display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:999px;border:1px solid var(--line);background:var(--surf2);color:var(--mut);font-size:12px;font-weight:600}
  .mob-milestone-pill.is-unlocked{border-color:color-mix(in srgb,var(--green) 42%,transparent);background:var(--green-tint);color:var(--green)}
  /* Antigravity Alt Prompt & Asistan Öz-Gelişim Animasyon Rehberi (v9.20.0) */
  .os-bottom-chrome{padding-bottom:max(10px,var(--safe-b))}
  .os-bottom-chrome .os-ios-dock{order:1}
  .os-bottom-chrome .os-spotlight{order:2}
  .os-stage .os-home-ind{min-height:calc(20px + var(--safe-b));height:auto;padding:6px 0 max(6px,var(--safe-b))}
  .os-stage .dock{padding-bottom:6px}
  .evo-welcome-orb{
    width:56px;height:56px;margin:0 auto 2px;border-radius:18px;display:grid;place-items:center;
    background:var(--pri-grad);color:var(--pri-grad-ink);position:relative;
    box-shadow:0 12px 26px -10px var(--glow-a);
  }
  .hero.oti-welcome .evo-welcome-sub{
    margin:-8px auto 0;max-width:34ch;font-size:14.5px;line-height:1.5;color:var(--mut);text-align:center;text-wrap:pretty;
  }
  .evo-welcome-cta{
    display:inline-flex;align-items:center;justify-content:center;gap:7px;
    margin:0 auto;min-height:44px;padding:10px 18px;border-radius:var(--r-md);
    border:1px solid color-mix(in srgb,var(--blue) 42%,var(--line));
    background:var(--blue-tint);
    color:var(--blue);font-family:var(--font-sans,inherit);font-size:14px;font-weight:650;line-height:1;cursor:pointer;
    transition:transform .18s ease,background-color .18s ease,border-color .18s ease;
  }
  .evo-welcome-cta:active{transform:scale(0.96)}
  .evo-guide-host:empty{display:none}
  .evo-guide-host{margin:0 0 12px}
  .evo-guide-card{
    border-radius:var(--r-lg);border:1px solid var(--line-strong);
    background:radial-gradient(90% 70% at 92% 6%,color-mix(in srgb,var(--blue) 12%,transparent),transparent 60%),var(--surf-solid);
    box-shadow:var(--card-shadow);padding:16px;display:flex;flex-direction:column;gap:12px;color:var(--ink);
  }
  .evo-guide-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}
  .evo-guide-kicker{
    display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;
    background:var(--blue-tint);color:var(--blue);font-size:12px;font-weight:700;
  }
  .evo-guide-title{margin:6px 0 2px;font-size:16.5px;font-weight:750;line-height:1.25;letter-spacing:-0.02em}
  .evo-guide-sub{margin:0;font-size:13.5px;line-height:1.48;color:var(--mut)}
  .evo-guide-steps{display:grid;grid-template-columns:1fr;gap:9px}
  .evo-step-card{
    border-radius:var(--r-md);border:1px solid var(--line);background:var(--surf2);
    padding:12px 13px;display:flex;flex-direction:column;gap:8px;
  }
  .evo-step-top{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .evo-step-top strong{font-size:14.5px;font-weight:700;line-height:1.3;color:var(--ink)}
  .evo-step-badge{
    flex:none;padding:3px 9px;border-radius:999px;background:var(--blue-tint);color:var(--blue);
    font-size:12px;font-weight:700;
  }
  .evo-step-desc{margin:0;font-size:13px;line-height:1.45;color:var(--mut)}
  .evo-step-acts{display:flex;flex-wrap:wrap;gap:7px}
  .evo-step-acts .btn-pill{min-height:40px;padding:8px 13px;font-size:13px}
  .evo-guide-tip{
    display:none;align-items:center;justify-content:center;gap:6px;
    margin:0 auto 2px;padding:6px 12px;border-radius:10px;
    background:var(--blue);color:var(--blue-ink);font-size:12.5px;font-weight:650;
    box-shadow:0 8px 20px -8px var(--glow-a);
  }
  .evo-guide-tip.is-visible{display:inline-flex}
  .pill-composer.is-prompt-guided,
  .os-spotlight.is-prompt-guided{
    border-color:var(--blue)!important;
    box-shadow:0 0 0 4px color-mix(in srgb,var(--blue) 24%,transparent),var(--shadow)!important;
  }
  @media (prefers-reduced-motion:no-preference){
    .evo-welcome-orb{animation:evoOrbFloat 4.2s ease-in-out infinite}
    .evo-welcome-cta{animation:evoSoftPulse 3.4s ease-in-out infinite}
    .evo-guide-card{animation:gemEnter .28s var(--gem-ease) both}
    .evo-step-card{animation:evoStepRise .32s var(--gem-ease) both}
    .evo-step-card:nth-child(2){animation-delay:60ms}
    .evo-step-card:nth-child(3){animation-delay:120ms}
    .evo-step-card:nth-child(4){animation-delay:180ms}
    .pill-composer.is-prompt-guided,
    .os-spotlight.is-prompt-guided{animation:evoPromptBeacon 1.35s ease-in-out 2}
    .evo-guide-tip.is-visible{animation:evoTipBounce .9s ease-in-out 2}
  }
  @keyframes evoOrbFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
  @keyframes evoSoftPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.02)}}
  @keyframes evoStepRise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
  @keyframes evoPromptBeacon{0%,100%{transform:scale(1)}50%{transform:scale(1.015)}}
  @keyframes evoTipBounce{0%,100%{transform:translateY(0)}50%{transform:translateY(3px)}}
</style>
</head>
<body>
<div class="app os-shell" id="appRoot" data-oti-chat="phone" data-density="${ui.density}">
  <div class="toast" id="toastEl" role="status"></div>

  <div class="os-springboard" id="osSpringboard" data-jiggle="0">
    <header class="os-topbar">
      <div class="brand">
        <span class="spark" id="brandLogo">${logoHtml}</span>
        <div class="brand-txt">
          <div class="brand-row">
            <h1 id="agName">${safeName}</h1>
          </div>
          <div class="brand-sub" id="agRole">${safeRole}</div>
        </div>
      </div>
      <div class="top-actions">
        <a class="ico-btn gm-mini-link" href="${escHtml(String(siteUrl || "https://gitmapp.com").replace(/\/$/, ""))}" target="_blank" rel="noopener noreferrer" aria-label="Gitmapp'e bağlan" title="Mini Gitmapp" style="display:inline-grid;place-items:center;padding:0;overflow:hidden;border-radius:12px;">
          <svg width="26" height="26" viewBox="0 0 96 96" aria-hidden="true">
            <defs>
              <linearGradient id="gmmBg" x1="8%" y1="0%" x2="92%" y2="100%"><stop offset="0%" stop-color="#13224a"/><stop offset="100%" stop-color="#050814"/></linearGradient>
              <linearGradient id="gmmAcc" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#22d3ee"/><stop offset="55%" stop-color="#60a5fa"/><stop offset="100%" stop-color="#c084fc"/></linearGradient>
            </defs>
            <rect width="96" height="96" rx="22" fill="url(#gmmBg)"/>
            <g transform="translate(4.8 5.2) scale(0.9)">
              <path d="M46.5 29A22 22 0 1 0 68.5 51H50.5" fill="none" stroke="#f8fafc" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M47 51L66.5 27.5" fill="none" stroke="url(#gmmAcc)" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
              <circle cx="68.5" cy="24.5" r="6" fill="url(#gmmAcc)"/>
              <circle cx="47" cy="51" r="4.6" fill="#f8fafc"/>
            </g>
          </svg>
        </a>
        <button type="button" class="os-edit-pill" id="osEditBtn" aria-pressed="false">Düzenle</button>
        <button type="button" class="ico-btn" id="paletteBtn" aria-label="Duvar kağıdı ve stil seç" title="Duvar kağıdı ve stil">
          <span class="pal-dot" aria-hidden="true"></span>
        </button>
        <button type="button" class="ico-btn" id="themeBtn" aria-label="Temayı değiştir" title="Açık / koyu tema">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
        </button>
        <button type="button" class="ico-btn" id="accountBtn" aria-label="Hesap ve çıkış" title="Hesap ve çıkış">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
        </button>
      </div>
    </header>

    <div class="os-home-scroll">
      <button type="button" id="gmCompanionBtn" aria-label="Canlı 3B asistan karakteriyle etkileşime geç" style="width:100%;display:flex;align-items:center;gap:12px;margin:0 0 12px;padding:10px 14px;border-radius:18px;border:1px solid rgba(125,211,252,.28);background:linear-gradient(135deg,rgba(15,23,42,.62),rgba(49,46,129,.42));color:inherit;text-align:left;cursor:pointer;box-sizing:border-box;box-shadow:0 14px 32px -18px rgba(56,189,248,.55);">
        <canvas id="gmCompanionCanvas" width="84" height="84" aria-hidden="true" style="width:48px;height:48px;flex:none;display:block;"></canvas>
        <span style="min-width:0;display:flex;flex-direction:column;gap:2px;flex:1;">
          <strong id="gmCompanionTitle" style="font-size:13.5px;font-weight:700;letter-spacing:-.01em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${safeName} · Canlı 3B Eşlikçi</strong>
          <span id="gmCompanionSub" style="font-size:11.5px;opacity:.82;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">Dokun · sana özel kısa öneri al</span>
        </span>
        <span id="gmCompanionDot" aria-hidden="true" style="width:8px;height:8px;border-radius:50%;background:#22d3ee;box-shadow:0 0 10px #22d3ee;flex:none;"></span>
      </button>

      <section class="os-widgets" aria-label="Özet Widgetlar">
        <div class="os-widget-card">
          <div class="os-widget-head">
            <span class="os-widget-kicker">Günlük Özet</span>
            <span class="os-widget-badge">Canlı</span>
          </div>
          <div id="heroPulse" class="pulse-strip">
            <button type="button" class="pulse-stat" id="pulseMailBtn"><small>Posta</small><strong id="pulseMailVal">0</strong></button>
            <button type="button" class="pulse-stat" id="pulseApprovalBtn"><small>Onay</small><strong id="pulseApprovalVal">0</strong></button>
            <button type="button" class="pulse-stat" id="pulseCloudBtn"><small>Bulut</small><strong id="pulseCloudVal">—</strong></button>
          </div>
        </div>
        <button type="button" class="os-widget-card os-widget-mod" id="osPinnedWidget" aria-label="Sabitlenmiş uygulama widgetı"></button>
      </section>

      <div id="osIdleCoachHost" class="os-idle-coach-host"></div>

      <section class="os-pages-wrap" aria-label="Uygulamalar">
        <div class="os-pages" id="osPages" tabindex="-1"></div>
        <nav class="os-dots" id="osDots" aria-label="Ana ekran sayfaları"></nav>
      </section>
    </div>

    <div class="os-bottom-chrome">
      <nav class="os-ios-dock" id="osDock" aria-label="Sabit Uygulamalar"></nav>
      <div class="evo-guide-tip" id="osSpotGuideTip" role="status" aria-live="polite"></div>
      <form class="os-spotlight" id="osSpotForm" role="search">
        <input type="search" id="osSpotInput" maxlength="1000" aria-label="Asistana sor veya yeni uygulama oluştur" placeholder="Bir şey sor, modül kur ya da asistanı geliştir…">
        <button type="submit" class="os-spot-btn" aria-label="Çalıştır">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9z"/></svg>
        </button>
        <button type="button" class="os-spot-btn is-ghost" id="osSpotVoiceBtn" aria-label="Sesli komut">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/></svg>
        </button>
      </form>
      <div class="gm-mob-ver-bar" style="display:flex;align-items:center;justify-content:center;gap:8px;padding:6px 8px 0;font-size:11px;opacity:.82;letter-spacing:.02em;">
        <span>Gitmapp v9.33.0</span>
        <span aria-hidden="true">·</span>
        <button type="button" id="gmRulesBtn" style="border:0;background:transparent;color:inherit;font-family:inherit;font-size:11px;font-weight:600;line-height:1.2;padding:4px 6px;min-height:36px;cursor:pointer;text-decoration:underline;text-underline-offset:3px;">Kurallar &amp; Uygulamalar</button>
      </div>
    </div>
  </div>

  <div class="os-stage" id="osStage" inert>
    <header class="os-nav">
      <button type="button" class="os-back-btn" id="osBackBtn" aria-label="Ana Ekrana dön">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>
        <span>Ana Ekran</span>
      </button>
      <div class="os-nav-title-wrap">
        <span class="os-nav-ico" id="osNavIco"></span>
        <h2 id="osNavTitle" tabindex="-1">Asistan</h2>
      </div>
      <div class="os-nav-actions" id="osNavActions"></div>
    </header>

    <div class="os-sys-seg-wrap" id="osSysSegWrap">
      <div class="seg" role="tablist" aria-label="Görünümler">
        <button type="button" role="tab" class="on" data-view="0" aria-selected="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9z"/></svg>
          <span>Asistan</span>
        </button>
        <button type="button" role="tab" data-view="1" aria-selected="false">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 7l9 6 9-6"/></svg>
          <span>Posta</span>
          <span class="pill-badge" id="mailBadge" style="display:none">0</span>
        </button>
        <button type="button" role="tab" data-view="2" aria-selected="false">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h4l2.5-6 3 12 2.5-6H20"/></svg>
          <span>Akış</span>
        </button>
      </div>
    </div>

    <main class="pager" id="pager">
      <div class="track" id="track">
        <section class="pane" id="paneHome" aria-label="Asistan">
          <div class="ptr-bar" id="ptrBar">Yenileniyor…</div>
          <div class="hero oti-welcome">
            <div class="evo-welcome-orb" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9z"/></svg>
            </div>
            <h2 id="heroGreeting">Merhaba</h2>
            <p class="evo-welcome-sub">İstediğini en alttaki alana yaz; yeni modül kurabilir, animasyon &amp; temamı değiştirebilir veya görevlerini yönetebilirim.</p>
            <button type="button" class="evo-welcome-cta" id="openEvoGuideBtn">✦ Kendimi Nasıl Geliştiririm?</button>
            <div class="chips" id="promptChips" aria-label="Hızlı komutlar"></div>
          </div>
          <div id="evolutionGuideHost" class="evo-guide-host"></div>
          <div id="ideaCoachHost" class="mob-coach-host"></div>
          <div id="buildProgressHost"></div>
          <div class="oti-thread" role="log" aria-label="Sohbet" id="messages"></div>
          <div id="homeCards" style="display:flex;flex-direction:column;gap:12px"></div>
        </section>

        <section class="pane" id="paneMail" aria-label="Posta">
          <div class="filters" role="group" aria-label="Posta süzgeci">
            <button type="button" class="flt on" data-filter="all">Tümü</button>
            <button type="button" class="flt" data-filter="unread">Okunmamış</button>
            <button type="button" class="flt" data-filter="priority">Öncelikli</button>
          </div>
          <div class="gm-list" id="mailList" aria-label="Gelen kutusu"></div>
        </section>

        <section class="pane" id="paneFeed" aria-label="Akış ve Yetenekler">
          <div id="feedCards" style="display:flex;flex-direction:column;gap:12px"></div>
        </section>
      </div>
    </main>

    <footer class="dock" id="chatDock">
      <div class="evo-guide-tip" id="chatPromptGuideTip" role="status" aria-live="polite"></div>
      <div class="live-bar" id="liveBar" role="status">
        <div class="wave" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
        <div class="live-txt" id="liveStatusText">Dinliyorum…</div>
        <button type="button" class="btn-pill" id="liveMuteBtn" style="padding:8px 14px">Sustur</button>
        <button type="button" class="btn-pill pri" id="liveStopBtn" style="padding:8px 14px">Bitir</button>
      </div>
      <div class="ready-strip" id="readyCommandStrip" aria-label="Hazır komutlar ve otomatik beceriler"></div>
      <form class="pill-composer" id="composerForm">
        <button type="button" class="c-btn" id="plusBtn" aria-label="Hızlı işlemler">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
        </button>
        <textarea id="promptInput" rows="1" maxlength="3000" aria-label="Asistana yaz" placeholder="Bir şey sor veya görev ver…"></textarea>
        <button type="submit" class="c-btn send" id="sendBtn" aria-label="Gönder" style="display:none">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V4M5 11l7-7 7 7"/></svg>
        </button>
        <button type="button" class="c-btn live" id="liveVoiceBtn" aria-label="Canlı sesli konuşmayı başlat" aria-pressed="false">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/></svg>
        </button>
      </form>
    </footer>

    <section class="os-mod-pane" id="osModPane" aria-label="Mini Uygulama" hidden>
      <div class="os-mod-scroll" id="osModScroll"></div>
      <form class="os-mod-dock" id="osModDockForm">
        <input type="text" id="osModAskInput" maxlength="1000" aria-label="Bu uygulama hakkında asistana sor" placeholder="Bu uygulama için asistana yaz…">
        <button type="submit" class="os-spot-btn" aria-label="Gönder">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20V4M5 11l7-7 7 7"/></svg>
        </button>
        <button type="button" class="os-spot-btn is-ghost" id="osModVoiceBtn" aria-label="Sesli konuş">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/></svg>
        </button>
      </form>
    </section>

    <button type="button" class="os-home-ind" id="osHomeIndBtn" aria-label="Ana Ekrana dön"><span aria-hidden="true"></span></button>
  </div>
</div>

<div class="sheet-bg" id="sheetBg" role="dialog" aria-modal="true" aria-labelledby="sheetTitle">
  <div class="sheet" id="sheetBox">
    <div class="grab" aria-hidden="true"></div>
    <h3 id="sheetTitle">Detay</h3>
    <div class="sheet-meta" id="sheetMeta"></div>
    <div class="sheet-body" id="sheetBody"></div>
    <div class="card-foot" id="sheetActions"></div>
  </div>
</div>

<dialog class="os-dialog" id="osModal" closedby="any" aria-labelledby="osModalTitle">
  <div class="grab" aria-hidden="true"></div>
  <div class="os-dialog-head">
    <h1 id="osModalTitle">Detay</h1>
    <button type="button" class="os-dialog-close" id="osModalClose" aria-label="Kapat">✕</button>
  </div>
  <div id="osModalBody"></div>
</dialog>

<script>${realtimeClientSource}</script>
<script>${celebrationJs}</script>
<script>${springboardJs}</script>
<script>
(function(){
  "use strict";
  var B = ${bootstrap};
  var root = document.documentElement;
  function measureH(){
    var vh = (window.visualViewport && window.visualViewport.height) ? Math.round(window.visualViewport.height) : window.innerHeight;
    var h = Math.max(320, vh || window.innerHeight || 640);
    root.style.setProperty("--app-h", h + "px");
  }
  measureH();
  window.addEventListener("resize", measureH);
  window.addEventListener("orientationchange", function(){ setTimeout(measureH, 120); });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", measureH);
    window.visualViewport.addEventListener("scroll", function(){
      if (window.scrollX !== 0) window.scrollTo(0, window.scrollY || 0);
    });
  }
  document.addEventListener("focusout", function(){
    setTimeout(function(){
      measureH();
      if (window.scrollX !== 0 || window.scrollY !== 0) window.scrollTo(0, 0);
    }, 120);
  });

  if (B.swUrl && "serviceWorker" in navigator && window.isSecureContext) {
    navigator.serviceWorker.register(B.swUrl).catch(function(){});
  }

  var PALETTES = Array.isArray(B.palettes) && B.palettes.length ? B.palettes : [
    { id:"okyanus", name:"Okyanus & Mercan", darkBg:"#061120", lightBg:"#f2f7ff", swatches:["#06b6d4","#2563eb","#ff6b4a"] },
    { id:"gunes", name:"Güneş & Kehribar", darkBg:"#150e08", lightBg:"#fff8f0", swatches:["#f59e0b","#f97316","#fb7185"] },
    { id:"zumrut", name:"Zümrüt & Safir", darkBg:"#051411", lightBg:"#f0fbf6", swatches:["#10b981","#0ea5e9","#f59e0b"] },
    { id:"kuzey", name:"Kuzey Işığı", darkBg:"#07101f", lightBg:"#f1f9ff", swatches:["#38bdf8","#14b8a6","#3b82f6"] },
    { id:"mercan", name:"Mercan & Gün Batımı", darkBg:"#170a10", lightBg:"#fff4f6", swatches:["#f43f5e","#fb923c","#06b6d4"] },
    { id:"gunduz", name:"Ferah Gündüz", darkBg:"#091526", lightBg:"#f4f9ff", swatches:["#0284c7","#059669","#ea580c"] }
  ];

  var WALLPAPERS = Array.isArray(B.wallpapers) && B.wallpapers.length ? B.wallpapers : [
    { id:"gece-turuncu", name:"Gece Mavisi & Sıcak Turuncu", subtitle:"İmza Katmanlı İpek", badge:"İmza", darkBg:"#040B1C", lightBg:"#FFF5EE", swatches:["#0D2454","#2563EB","#FF6B2B"] },
    { id:"apple-gece", name:"Apple Gece İpeği", subtitle:"Akışkan Koyu Metalik", badge:"Apple Tarzı", darkBg:"#050B18", lightBg:"#EEF5FF", swatches:["#0A84FF","#38BDF8","#5E5CE6"] },
    { id:"sicak-gunbatimi", name:"Sıcak Gün Batımı", subtitle:"Kehribar & Mercan Parıltısı", badge:"Sıcak", darkBg:"#140A06", lightBg:"#FFF6EE", swatches:["#FF6B2B","#FF9F43","#FB7185"] },
    { id:"kuzey-isigi", name:"Kuzey Işığı", subtitle:"Buzul Cam & Turkuaz", badge:"Ferah", darkBg:"#061322", lightBg:"#F0F9FF", swatches:["#38BDF8","#14B8A6","#3B82F6"] },
    { id:"saglik-yasam", name:"Canlı Sağlık & Dinçlik", subtitle:"Apple Health / Vital", badge:"Sağlık", darkBg:"#08121E", lightBg:"#FFF4F6", swatches:["#FF2D55","#34C759","#38BDF8"] },
    { id:"titanyum-gunduz", name:"Titanyum Gündüz", subtitle:"Temiz Doğal Işık", badge:"Aydınlık", darkBg:"#0E1726", lightBg:"#F2F6FC", swatches:["#2563EB","#0EA5E9","#F97316"] },
    { id:"gece-zumrut", name:"Gece Zümrüt & Safir", subtitle:"Odak & Akış", badge:"Odak", darkBg:"#041311", lightBg:"#EFFCF7", swatches:["#10B981","#0EA5E9","#F59E0B"] }
  ];

  var savedPal = "";
  var savedWp = "";
  var savedPlat = "";
  var savedAst = "";
  try {
    savedPal = localStorage.getItem("gm_mob_pal_" + B.agentId) || "";
    savedWp = localStorage.getItem("gm_mob_wp_" + B.agentId) || "";
    savedPlat = localStorage.getItem("gm_mob_plat_" + B.agentId) || "";
    savedAst = localStorage.getItem("gm_mob_ast_theme_" + B.agentId) || "";
  } catch {}
  var AST_THEMES = Array.isArray(B.assistantThemes) && B.assistantThemes.length ? B.assistantThemes : [
    { id:"aurora", name:"Aurora", mode:"dark" },
    { id:"editorial", name:"Editoryal", mode:"light" },
    { id:"emerald", name:"Zümrüt", mode:"dark" },
    { id:"coral", name:"Mercan", mode:"light" },
    { id:"obsidian", name:"Gece Siyahı", mode:"dark" },
    { id:"minimal", name:"Sade Beyaz", mode:"light" },
    { id:"sunset", name:"Gün Batımı", mode:"dark" }
  ];

  var agentOs = null;
  var state = {
    view: 0,
    filter: "all",
    data: B.home || { agent:{}, cards:[], mail:{ unreadCount:0, items:[] }, approvals:[], capabilities:[], feed:[] },
    liveActive: false,
    liveMuted: false,
    voiceEpoch: 0,
    output: null,
    liveSession: null,
    audioRequest: null,
    localTheme: B.surfaceTheme || "dark",
    localAssistantTheme: (AST_THEMES.some(function(t){ return t.id === savedAst; }) ? savedAst : (B.assistantTheme || "aurora")),
    localPalette: (PALETTES.some(function(p){ return p.id === savedPal; }) ? savedPal : (B.colorPalette || "okyanus")),
    localWallpaper: (WALLPAPERS.some(function(w){ return w.id === savedWp; }) ? savedWp : (B.wallpaper || "gece-turuncu")),
    localPlatform: ((savedPlat === "android" || savedPlat === "apple") ? savedPlat : (B.platformStyle === "android" ? "android" : "apple"))
  };

  function el(tag, cls, txt){
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt !== undefined && txt !== null) n.textContent = String(txt);
    return n;
  }

  var toastTimer = null;
  function showToast(msg){
    var t = document.getElementById("toastEl");
    t.textContent = String(msg || "");
    t.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){ t.classList.remove("on"); }, 2600);
  }

  function syncThemeColorMeta(){
    var wp = WALLPAPERS.find(function(w){ return w.id === state.localWallpaper; });
    var pal = PALETTES.find(function(p){ return p.id === state.localPalette; }) || PALETTES[0];
    var tc = document.querySelector('meta[name="theme-color"]');
    var bg = state.localTheme === "light" ? ((wp && wp.lightBg) || pal.lightBg || "#f2f7ff") : ((wp && wp.darkBg) || pal.darkBg || "#040b1c");
    if (tc) tc.setAttribute("content", bg);
  }

  function syncLogoGradient(pal){
    var stops = document.querySelectorAll("#aglogog1 stop");
    var sw = pal && Array.isArray(pal.swatches) ? pal.swatches : null;
    if (stops.length >= 3 && sw && sw.length >= 3) {
      stops[0].setAttribute("stop-color", sw[1]);
      stops[1].setAttribute("stop-color", sw[0]);
      stops[2].setAttribute("stop-color", sw[2]);
    }
  }

  function applyTheme(t, persistRemote){
    state.localTheme = t === "light" ? "light" : "dark";
    root.setAttribute("data-theme", state.localTheme);
    try { localStorage.setItem("gm_mob_theme_" + B.agentId, state.localTheme); } catch {}
    syncThemeColorMeta();
    if (persistRemote) {
      apiReq("PATCH", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/layout", {
        surfaceTheme: state.localTheme
      }).catch(function(){});
    }
  }

  function applyPalette(palId, announce){
    var pal = PALETTES.find(function(p){ return p.id === palId; }) || PALETTES[0];
    state.localPalette = pal.id;
    root.setAttribute("data-palette", pal.id);
    syncThemeColorMeta();
    syncLogoGradient(pal);
    if (announce) try { localStorage.setItem("gm_mob_pal_" + B.agentId, pal.id); } catch {}
    if (announce) showToast("Renk paleti: " + pal.name);
  }

  function applyWallpaper(wpId, persistRemote){
    var wp = WALLPAPERS.find(function(w){ return w.id === wpId; }) || WALLPAPERS[0];
    state.localWallpaper = wp.id;
    root.setAttribute("data-wallpaper", wp.id);
    if (wp.swatches && wp.swatches.length >= 3) {
      root.style.setProperty("--wp-dot", "linear-gradient(135deg," + wp.swatches[0] + " 0%," + wp.swatches[1] + " 46%," + wp.swatches[2] + " 100%)");
    }
    syncThemeColorMeta();
    try { localStorage.setItem("gm_mob_wp_" + B.agentId, wp.id); } catch {}
    if (persistRemote) {
      apiReq("PATCH", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/layout", {
        wallpaper: wp.id
      }).catch(function(){});
    }
    return wp;
  }

  function applyPlatformStyle(style, persistRemote){
    var next = style === "android" ? "android" : "apple";
    state.localPlatform = next;
    root.setAttribute("data-platform-style", next);
    try { localStorage.setItem("gm_mob_plat_" + B.agentId, next); } catch {}
    if (persistRemote) {
      apiReq("PATCH", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/layout", {
        platformStyle: next
      }).catch(function(){});
    }
    return next;
  }

  function applyAssistantTheme(themeId, persistRemote){
    var next = AST_THEMES.find(function(t){ return t.id === themeId; }) || AST_THEMES[0];
    state.localAssistantTheme = next.id;
    root.setAttribute("data-assistant-theme", next.id);
    if (persistRemote || savedAst || next.id !== "aurora") {
      root.setAttribute("data-assistant-themed", "1");
      if (next.mode === "light" || next.mode === "dark") applyTheme(next.mode, false);
    }
    try { localStorage.setItem("gm_mob_ast_theme_" + B.agentId, next.id); } catch {}
    if (persistRemote) {
      apiReq("PATCH", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/layout", {
        assistantTheme: next.id
      }).catch(function(){});
    }
    return next;
  }

  var MOB_AUTO_SKILLS = [
    { id:"as-randevu", label:"Randevu & Takvim", re:/\brandevu|takvim|rezervasyon|seans\b/i, cmd:"Randevu takip listesini kontrol et" },
    { id:"as-finans", label:"Finans & Kasa", re:/\bkasa|gelir|gider|tahsilat|fatura|bütçe|butce\b/i, cmd:"Bugünkü gelir ve gider durumunu özetle" },
    { id:"as-crm", label:"Müşteri & CRM", re:/\bcrm|müşteri|musteri|satış|teklif|fırsat\b/i, cmd:"Açık müşteri taleplerini listele" },
    { id:"as-stok", label:"Stok & Sipariş", re:/\bstok|envanter|depo|ürün|urun|sipariş\b/i, cmd:"Kritik stok seviyesini kontrol et" },
    { id:"as-tema", label:"Tema & Görünüm", re:/\btema|renk|efekt|hareket|animasyon\b/i, cmd:"Temayı Zümrüt yap" },
    { id:"as-test", label:"Otomatik Test", re:/\btest|doğrula|kontrol|hata\b/i, cmd:"Uygulamayı baştan sona test et" }
  ];
  function readMobSkillUsage(){
    try { return JSON.parse(localStorage.getItem("gm_mob_skills_" + B.agentId) || "{}") || {}; } catch { return {}; }
  }
  function noteMobSkillUsage(text){
    var q = String(text || "");
    if (!q) return;
    var usage = readMobSkillUsage();
    var changed = false;
    MOB_AUTO_SKILLS.forEach(function(sk){
      if (sk.re.test(q)) { usage[sk.id] = (Number(usage[sk.id]) || 0) + 1; changed = true; }
    });
    if (changed) try { localStorage.setItem("gm_mob_skills_" + B.agentId, JSON.stringify(usage)); } catch {}
  }
  function detectMobAutoSkills(text){
    var q = String(text || "").trim();
    var usage = readMobSkillUsage();
    var hits = [];
    MOB_AUTO_SKILLS.forEach(function(sk){ if (q && sk.re.test(q)) hits.push(sk); });
    Object.keys(usage).sort(function(a, b){ return (Number(usage[b]) || 0) - (Number(usage[a]) || 0); }).forEach(function(id){
      if (hits.length >= 3) return;
      var found = MOB_AUTO_SKILLS.find(function(x){ return x.id === id; });
      if (found && !hits.some(function(h){ return h.id === found.id; })) hits.push(found);
    });
    return hits.slice(0, 3);
  }
  function renderReadyStrip(){
    var strip = document.getElementById("readyCommandStrip");
    if (!strip) return;
    strip.replaceChildren();
    var inpEl = document.getElementById("promptInput");
    var skills = detectMobAutoSkills(inpEl ? inpEl.value : "");
    skills.forEach(function(sk){
      var sb = el("button", "ready-pill is-skill", "✦ " + sk.label);
      sb.type = "button";
      sb.setAttribute("aria-label", sk.label + " otomatik becerisi");
      sb.addEventListener("click", function(){ sendPrompt(sk.cmd, "text"); });
      strip.appendChild(sb);
    });
    (Array.isArray(B.readyCommands) ? B.readyCommands : []).forEach(function(rc){
      var rb = el("button", "ready-pill", rc.label);
      rb.type = "button";
      rb.setAttribute("aria-label", rc.label);
      rb.addEventListener("click", function(){ sendPrompt(rc.command, "text"); });
      strip.appendChild(rb);
    });
  }

  try { state.localTheme = localStorage.getItem("gm_mob_theme_"+B.agentId) || state.localTheme; } catch {}
  applyTheme(state.localTheme, false);
  applyPalette(state.localPalette, false);
  if (savedAst || (B.assistantTheme && B.assistantTheme !== "aurora")) applyAssistantTheme(state.localAssistantTheme, false);
  applyWallpaper(state.localWallpaper, false);
  applyPlatformStyle(state.localPlatform, false);

  document.getElementById("themeBtn").addEventListener("click", function(){
    applyTheme(state.localTheme === "light" ? "dark" : "light", true);
  });
  document.getElementById("paletteBtn").addEventListener("click", function(){
    if (agentOs && typeof agentOs.openWallpaperModal === "function") {
      agentOs.openWallpaperModal();
      return;
    }
    var idx = WALLPAPERS.findIndex(function(w){ return w.id === state.localWallpaper; });
    var next = WALLPAPERS[(idx + 1) % WALLPAPERS.length] || WALLPAPERS[0];
    applyWallpaper(next.id, true);
    showToast("Duvar kağıdı: " + next.name);
  });

  function chipMetaFor(label){
    var t = String(label || "").toLocaleLowerCase("tr");
    if (/(kayıt|kayit|ekle|ziyaret|not)/.test(t)) return { tone:"pri", path:"M12 5v14M5 12h14" };
    if (/(sorun|çöz|coz|acil)/.test(t)) return { tone:"warm", path:"M13 2L4 14h7l-1 8 9-12h-7l1-8z" };
    if (/(ölç|olc|kpi|nakit|ciro|özet|ozet|durum)/.test(t)) return { tone:"good", path:"M4 19h16M7 15v-4M12 15V7M17 15v-6" };
    if (/(mail|posta)/.test(t)) return { tone:"amber", path:"M3 6h18v12H3zM3 7l9 6 9-6" };
    if (/(web|sayfa|teklif|vitrin)/.test(t)) return { tone:"warm", path:"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.7 2.5 15.3 0 18" };
    return { tone:"pri", path:"M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9z" };
  }

  function makeIconSvg(pathD){
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("width", "15");
    svg.setAttribute("height", "15");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2.2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    var p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", pathD);
    svg.appendChild(p);
    return svg;
  }

  function apiReq(method, path, body, signal){
    var isHttpPage = typeof window !== "undefined" && (window.location.protocol === "http:" || window.location.protocol === "https:") && window.location.pathname.indexOf("/api/dot-factory/agents/") === 0;
    var base = (isHttpPage ? window.location.origin : (B.apiBase || window.location.origin)).replace(/\\/$/, "");
    var sep = path.indexOf("?") >= 0 ? "&" : "?";
    var url = base + path + (B.scopedToken ? sep + "t=" + encodeURIComponent(B.scopedToken) : "");
    var hdrs = { "Content-Type": "application/json" };
    if (B.deviceToken) {
      hdrs["Authorization"] = "Bearer " + B.deviceToken;
      hdrs["X-Agent-Device-Token"] = B.deviceToken;
    }
    return fetch(url, {
      method: method,
      headers: hdrs,
      credentials: "include", signal: signal,
      body: body ? JSON.stringify(body) : undefined
    }).then(function(r){
      return r.json().catch(function(){ return {}; }).then(function(j){
        if (!r.ok) throw new Error(j.error || "İşlem tamamlanamadı");
        return j;
      });
    });
  }

  function switchView(idx, fromOs){
    state.view = Math.max(0, Math.min(2, Number(idx) || 0));
    document.getElementById("track").style.transform = "translate3d(-" + (state.view * 33.3333) + "%,0,0)";
    document.querySelectorAll(".pane").forEach(function(p,i){ p.inert = i !== state.view; });
    document.querySelectorAll(".seg button").forEach(function(b){
      var active = Number(b.getAttribute("data-view")) === state.view;
      b.classList.toggle("on", active);
      b.setAttribute("aria-selected", active ? "true" : "false");
    });
    if (!fromOs && agentOs && agentOs.activeAppKey()) agentOs.syncSystemHeader(state.view);
  }

  document.querySelectorAll(".seg button").forEach(function(b){
    b.addEventListener("click", function(){ switchView(Number(b.getAttribute("data-view"))); });
  });
  document.getElementById("pulseMailBtn").addEventListener("click", function(){ if (agentOs) agentOs.openView(1); else switchView(1); });
  document.getElementById("pulseApprovalBtn").addEventListener("click", function(){ if (agentOs) agentOs.openView(0); else switchView(0); });
  document.getElementById("pulseCloudBtn").addEventListener("click", function(){ refreshHome(); });

  // Horizontal page swipe gesture (avoid hijacking mail row horizontal swipe)
  (function(){
    var pager = document.getElementById("pager");
    var sx = 0, sy = 0, tracking = false;
    pager.addEventListener("pointerdown", function(e){
      if (e.target.closest(".gm-swipe") || e.target.closest(".chips")) { tracking = false; return; }
      sx = e.clientX; sy = e.clientY; tracking = true;
    });
    pager.addEventListener("pointerup", function(e){
      if (!tracking) return;
      tracking = false;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        switchView(dx < 0 ? state.view + 1 : state.view - 1);
      }
    });
  })();

  // Pull-to-refresh on Home pane
  (function(){
    var pane = document.getElementById("paneHome");
    var ptr = document.getElementById("ptrBar");
    var sy = 0, pulling = false;
    pane.addEventListener("touchstart", function(e){
      if (pane.scrollTop <= 0 && e.touches[0]) { sy = e.touches[0].clientY; pulling = true; }
    }, { passive: true });
    pane.addEventListener("touchmove", function(e){
      if (!pulling || !e.touches[0]) return;
      if (e.touches[0].clientY - sy > 52) ptr.classList.add("open");
    }, { passive: true });
    pane.addEventListener("touchend", function(){
      if (!pulling) return;
      pulling = false;
      if (ptr.classList.contains("open")) {
        refreshHome().finally(function(){ setTimeout(function(){ ptr.classList.remove("open"); }, 350); });
      }
    });
  })();

  function closeSheet(){ document.getElementById("sheetBg").classList.remove("on"); }
  function openSheet(title, meta, body, actions){
    document.getElementById("sheetTitle").textContent = title || "";
    document.getElementById("sheetMeta").textContent = meta || "";
    document.getElementById("sheetBody").textContent = body || "";
    var actEl = document.getElementById("sheetActions");
    actEl.innerHTML = "";
    (actions || []).forEach(function(a){
      var b = el("button", "btn-pill " + (a.tone || ""), a.label);
      b.type = "button";
      b.addEventListener("click", function(){ a.onClick?.(); });
      actEl.appendChild(b);
    });
    document.getElementById("sheetBg").classList.add("on");
  }
  document.getElementById("sheetBg").addEventListener("click", function(e){
    if (e.target === this) closeSheet();
  });
  (function(){
    var sb = document.getElementById("sheetBox"), sy = 0;
    sb.addEventListener("pointerdown", function(e){ sy = e.clientY; });
    sb.addEventListener("pointerup", function(e){ if (e.clientY - sy > 70 && sb.scrollTop <= 0) closeSheet(); });
  })();

  // Scope the preference to this installation and assistant. Never store credentials.
  function narrationAccount(){
    var value = localStorage.getItem("gm_narration_" + B.agentId) ?? "gitmapp";
    if (value !== "gitmapp" && value !== "openai") throw new Error("Metin seslendirme hesabını yeniden seç.");
    return value;
  }
  function chooseNarrationAccount(){
    function choose(value){
      try {
        localStorage.setItem("gm_narration_" + B.agentId, value);
        if (state.audioRequest || state.output) stopLiveVoice();
        closeSheet();
        showToast(value === "openai" ? "Asistan sahibinin OpenAI hesabı seçildi." : "Gitmapp hesabı seçildi.");
      } catch { showToast("Ses hesabı kaydedilemedi."); }
    }
    var selected;
    try { selected = narrationAccount(); } catch {}
    openSheet("Metin seslendirme", B.agentName,
      "Bu cihazda yapay zekâ sesinin ücretini seçtiğin hesap karşılar. Canlı görüşme ayarı değişmez.", [
        { label: "Gitmapp" + (selected === "gitmapp" ? " ✓" : ""), onClick: function(){ choose("gitmapp"); } },
        { label: "Asistan sahibinin OpenAI API hesabı" + (selected === "openai" ? " ✓" : ""), onClick: function(){ choose("openai"); } },
        { label: "Kapat", onClick: closeSheet }
      ]);
  }
  async function speakTextAloud(txt){
    if (!txt) return;
    stopLiveVoice();
    var controller = new AbortController(); state.audioRequest = controller;
    try {
      var narration = String(txt).trim().replace(/\\s+/g, " ");
      showToast(narration.length > 1200 ? "Yapay zekâ sesi ilk 1.200 karakteri okuyacak." : "Yapay zekâ sesi hazırlanıyor…");
      var result = await apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/audio", { text: narration.slice(0, 1200), provider: narrationAccount(), acceptWav: true }, controller.signal);
      if (controller.signal.aborted || state.audioRequest !== controller) return;
      if (!["audio/mpeg", "audio/wav"].includes(result.mimeType) || !result.audio) throw new Error("Ses dosyası alınamadı.");
      var player = state.output = new Audio("data:" + result.mimeType + ";base64," + result.audio);
      player.onended = function(){ if (state.output === player) stopLiveVoice(); };
      player.onerror = function(){
        if (state.output === player) { stopLiveVoice(); showToast("Ses oynatılamadı. Metni okuyabilirsin."); }
      };
      try { await player.play(); }
      catch (err) {
        if (controller.signal.aborted || state.output !== player) return;
        if (err.name !== "NotAllowedError") throw err;
        // A second tap reuses the same MP3. Never buy another response for autoplay.
        openSheet("Yapay zekâ sesi", B.agentName, "Ses hazır. Oynatmak için dokun.", [
          { label: "Oynat", tone: "pri", onClick: function(){
            closeSheet();
            if (state.output === player) player.play().catch(function(){ if (state.output === player) player.onerror?.(); });
          } },
          { label: "Vazgeç", onClick: function(){ closeSheet(); if (state.output === player) stopLiveVoice(); } }
        ]);
      }
    } catch (error) {
      if (!controller.signal.aborted && state.audioRequest === controller) {
        stopLiveVoice();
        showToast(error.message || "Ses oynatılamadı. Metni okuyabilirsin.");
      }
    }
  }

  function handleMailAction(msg, action){
    return apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/mail/" + encodeURIComponent(msg.id) + "/action", { action: action })
      .then(function(res){
        if (res.home) {
          state.data = res.home;
          renderAll();
        } else {
          if (action === "archive" && state.data.mail?.items) {
            state.data.mail.items = state.data.mail.items.filter(function(m){ return m.id !== msg.id; });
            renderAll();
          }
        }
        if (action === "archive") showToast("E-posta arşivlendi");
        else if (action === "star") showToast(msg.starred ? "Yıldız kaldırıldı" : "Önemli olarak işaretlendi");
        else if (action === "summarize" || action === "draft_reply") {
          if (res.card) {
            state.data.cards = [res.card].concat((state.data.cards || []).filter(function(c){ return c.id !== res.card.id; })).slice(0, 8);
            renderAll();
          }
          if (res.reply) {
            openSheet(action === "draft_reply" ? "Yanıt Taslağı Hazır" : msg.subject, msg.fromDisplay, res.reply, [
              { label: "Sesli Dinle", tone: "pri", onClick: function(){ speakTextAloud(res.reply); } },
              { label: "Kapat", onClick: closeSheet }
            ]);
          }
        }
      }).catch(function(err){ showToast(err.message); });
  }

  function openMailDetail(msg){
    if (msg.unread) {
      msg.unread = false;
      apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/mail/" + encodeURIComponent(msg.id) + "/action", { action: "read" }).catch(function(){});
      renderAll();
    }
    openSheet(msg.subject, msg.fromDisplay + (msg.timeLabel ? " · " + msg.timeLabel : ""), msg.body || msg.summary, [
      { label: "Sesli Dinle", tone: "pri", onClick: function(){ speakTextAloud(msg.subject + ". " + (msg.summary || msg.body)); } },
      { label: "Yanıt Taslağı", onClick: function(){ handleMailAction(msg, "draft_reply"); } },
      { label: "Arşivle", tone: "good", onClick: function(){ closeSheet(); handleMailAction(msg, "archive"); } }
    ]);
  }

  function buildGmailRow(msg){
    var wrap = el("div", "gm-swipe");
    var bg = el("div", "gm-bg");
    bg.appendChild(el("span", "act-r", "Özetle"));
    bg.appendChild(el("span", "act-l", "Arşivle"));
    wrap.appendChild(bg);

    var row = el("div", "gm-row" + (msg.unread ? " is-unread" : ""));
    row.setAttribute("role", "button");
    row.setAttribute("tabindex", "0");
    var av = el("div", "gm-avatar", msg.fromInitial || "G");
    av.style.background = msg.avatarColor || "#38BDF8";
    row.appendChild(av);

    var main = el("div", "gm-main");
    var top = el("div", "gm-top");
    top.appendChild(el("span", "gm-sender", msg.fromDisplay || "Gönderen"));
    top.appendChild(el("span", "gm-time", msg.timeLabel || ""));
    main.appendChild(top);
    main.appendChild(el("div", "gm-subj", msg.subject || ""));
    main.appendChild(el("div", "gm-snip", msg.snippet || ""));
    row.appendChild(main);

    var star = el("button", "gm-star" + (msg.starred ? " on" : ""), msg.starred ? "★" : "☆");
    star.type = "button";
    star.setAttribute("aria-label", msg.starred ? "Yıldızı kaldır" : "Yıldız ekle");
    star.addEventListener("click", function(e){ e.stopPropagation(); handleMailAction(msg, "star"); });
    row.appendChild(star);

    var sx = 0, sy = 0, dx = 0, dragging = false, moved = false;
    row.addEventListener("pointerdown", function(e){
      if (e.target.closest(".gm-star")) return;
      sx = e.clientX; sy = e.clientY; dx = 0; dragging = true; moved = false;
    });
    row.addEventListener("pointermove", function(e){
      if (!dragging) return;
      var curDx = e.clientX - sx, curDy = e.clientY - sy;
      if (!moved && Math.abs(curDy) > Math.abs(curDx) && Math.abs(curDy) > 10) { dragging = false; return; }
      if (Math.abs(curDx) > 8) {
        moved = true;
        dx = Math.max(-130, Math.min(130, curDx));
        row.style.transition = "none";
        row.style.transform = "translate3d(" + dx + "px,0,0)";
      }
    });
    function endSwipe(){
      if (!dragging) return;
      dragging = false;
      row.style.transition = "";
      if (dx <= -72) {
        row.style.transform = "translate3d(-100%,0,0)";
        setTimeout(function(){ handleMailAction(msg, "archive"); }, 180);
      } else if (dx >= 72) {
        row.style.transform = "translate3d(0,0,0)";
        handleMailAction(msg, "summarize");
      } else {
        row.style.transform = "translate3d(0,0,0)";
      }
    }
    row.addEventListener("pointerup", endSwipe);
    // On touch screens the click following pointerup can land on a newly opened backdrop.
    row.addEventListener("click", function(e){
      if (!moved && !e.target.closest(".gm-star")) openMailDetail(msg);
    });
    row.addEventListener("pointercancel", function(){ dragging = false; row.style.transition = ""; row.style.transform = ""; });
    row.addEventListener("keydown", function(e){ if (e.target === row && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openMailDetail(msg); } });

    wrap.appendChild(row);
    return wrap;
  }

  function renderCard(c){
    function resolveSafeAssetUrl(raw){
      var s = String(raw || "").trim();
      if (!s) return "";
      if (/^data:image\\/(?:png|jpeg|webp|svg\\+xml);base64,[A-Za-z0-9+/=]+$/i.test(s)) return s;
      if (/^(?:brand|pwa)\\/[A-Za-z0-9._\\/-]+\\.(?:png|jpe?g|webp|svg)$/i.test(s) && s.indexOf("..") === -1) return s;
      if (/^\\/api\\/(?:dot-factory\\/mobile|media\\/assets)\\/[A-Za-z0-9_\\/?=&.%-]{6,220}$/.test(s)) {
        return (B.apiBase ? B.apiBase.replace(/\\/$/, "") : "") + s;
      }
      return "";
    }
    var card = el("article", "card");
    var head = el("div", "card-head");
    head.appendChild(el("h3", "", c.title || "Özet"));
    if (c.badge) head.appendChild(el("span", "tag " + (c.tone || "blue"), c.badge));
    card.appendChild(head);
    if (Array.isArray(c.tools) && c.tools.length) {
      var toolsRow = el("div", "card-tools");
      c.tools.slice(0, 6).forEach(function(tlName){ toolsRow.appendChild(el("span", "tag", tlName)); });
      card.appendChild(toolsRow);
    }
    if (c.subtitle) card.appendChild(el("p", "prose", c.subtitle));

    var visUrl = c.visual && c.visual.url ? resolveSafeAssetUrl(c.visual.url) : "";
    if (visUrl) {
      var visBtn = el("button", "card-visual-btn");
      visBtn.type = "button";
      visBtn.setAttribute("aria-label", c.visual.alt || c.title || "Görseli büyüt");
      var imgEl = document.createElement("img");
      imgEl.className = "card-visual-img";
      imgEl.src = visUrl;
      imgEl.alt = c.visual.alt || c.title || "Üretilen görsel";
      imgEl.loading = "lazy";
      visBtn.appendChild(imgEl);
      visBtn.addEventListener("click", function(){
        if (agentOs && typeof agentOs.openMediaPreview === "function") {
          agentOs.openMediaPreview({ url: c.visual.url, prompt: c.visual.alt || c.title, model: "" });
        } else if (agentOs && typeof agentOs.openAppKey === "function") {
          agentOs.openAppKey("medya");
        }
      });
      card.appendChild(visBtn);
    }

    if (Array.isArray(c.kpis) && c.kpis.length) {
      var kr = el("div", "kpi-row");
      c.kpis.slice(0, 3).forEach(function(k, idx){
        var isWarm = /acil|bekleyen|uyar/i.test(String(k.label || "")) && Number(String(k.value || "0").replace(/[^0-9]/g, "")) > 0;
        var kEl = el("div", "kpi" + (isWarm ? " is-warm" : (idx === 0 ? " is-accent" : "")));
        kEl.appendChild(el("small", "", k.label || ""));
        kEl.appendChild(el("strong", "", k.value ?? "0"));
        kr.appendChild(kEl);
      });
      card.appendChild(kr);
    }

    if (Array.isArray(c.items) && c.items.length) {
      var list = el("div", "", "");
      list.style.cssText = "display:flex;flex-direction:column;gap:8px";
      c.items.slice(0, 5).forEach(function(it){
        var safeHref = it.url && /^https?:\\/\\/[^\\s"'<>]{4,500}$/i.test(String(it.url)) ? String(it.url) : "";
        var r = safeHref ? document.createElement("a") : el("div", "act-item");
        if (safeHref) {
          r.className = "act-item act-link";
          r.href = safeHref;
          r.target = "_blank";
          r.rel = "noopener noreferrer";
        }
        var l = el("div");
        l.style.minWidth = "0";
        l.appendChild(el("b", "", it.title || it.subject || "Öğe"));
        if (it.subtitle) l.appendChild(el("small", "", it.subtitle));
        r.appendChild(l);
        if (it.badge || safeHref) r.appendChild(el("span", "tag", safeHref ? ((it.badge || "Kaynak") + " ↗") : it.badge));
        list.appendChild(r);
      });
      card.appendChild(list);
    }

    if (c.approvalId) {
      var foot = el("div", "card-foot");
      var okB = el("button", "btn-pill good", "Onayla");
      okB.type = "button";
      okB.addEventListener("click", function(){ decideApproval(c.approvalId, true); });
      var noB = el("button", "btn-pill", "Reddet");
      noB.type = "button";
      noB.addEventListener("click", function(){ decideApproval(c.approvalId, false); });
      foot.appendChild(okB);
      foot.appendChild(noB);
      card.appendChild(foot);
    } else if (Array.isArray(c.actions) && c.actions.length) {
      var aFoot = el("div", "card-foot");
      c.actions.slice(0, 3).forEach(function(act){
        if (act.kind === "open_url" && act.url && /^https?:\\/\\/[^\\s"'<>]{4,400}$/i.test(act.url)) {
          var lnk = el("a", "btn-pill" + (act.tone === "primary" ? " pri" : ""), act.label || "Aç ↗");
          lnk.href = act.url;
          lnk.target = "_blank";
          lnk.rel = "noopener noreferrer";
          lnk.style.textDecoration = "none";
          aFoot.appendChild(lnk);
        } else if (act.kind === "open_app" && act.target) {
          var ob = el("button", "btn-pill" + (act.tone === "primary" ? " pri" : ""), act.label || "Uygulamayı Aç");
          ob.type = "button";
          ob.addEventListener("click", function(){
            if (agentOs && typeof agentOs.openAppKey === "function") agentOs.openAppKey("mod:" + act.target);
          });
          aFoot.appendChild(ob);
        } else if (act.kind === "deliver_idea") {
          var dbBtn = el("button", "btn-pill" + (act.tone === "primary" ? " pri" : ""), act.label || "Hemen Kur");
          dbBtn.type = "button";
          dbBtn.addEventListener("click", function(){
            if (typeof deliverIdeaFromMobile === "function") deliverIdeaFromMobile(act.idea || { title: act.label }, "");
          });
          aFoot.appendChild(dbBtn);
        } else if (act.kind === "command" && act.command) {
          var cb = el("button", "btn-pill" + (act.tone === "primary" ? " pri" : ""), act.label || "Çalıştır");
          cb.type = "button";
          cb.addEventListener("click", function(){ sendPrompt(act.command, "text"); });
          aFoot.appendChild(cb);
        }
      });
      if (aFoot.childElementCount) card.appendChild(aFoot);
    }
    return card;
  }

  function decideApproval(aid, approve){
    apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/approvals/" + encodeURIComponent(aid) + "/decide", { approve: approve })
      .then(function(res){
        showToast(approve ? "İşlem onaylandı" : "İstek iptal edildi");
        if (res.home) { state.data = res.home; renderAll(); } else refreshHome();
      }).catch(function(err){ showToast(err.message); });
  }

  function sendPrompt(text, channel, fromTool, moduleId){
    var msg = String(text || "").trim();
    if (msg.length < 2) { showToast("En az iki karakter yaz."); return Promise.resolve({ error: "İstek çok kısa." }); }
    if (typeof noteMobileActivity === "function") noteMobileActivity();
    if (!fromTool && state.liveSession) {
      if (state.liveSession.sendText(msg)) { if (msg === inp.value.trim()) inp.value = ""; fitInput(); return Promise.resolve({ queued: true }); }
      showToast("Ses bağlantısı hazırlanıyor. Biraz sonra tekrar gönder."); return Promise.resolve({ error: "Ses bağlantısı hazır değil." });
    }
    if (state.pending) { showToast("Önceki yanıtı bekle."); return Promise.resolve({ error: "Bir işlem sürüyor." }); }
    state.pending = msg;
    var sourceApp = agentOs ? agentOs.activeAppKey() : "asistan";
    var targetModId = moduleId || (sourceApp && sourceApp.indexOf("mod:") === 0 ? sourceApp.slice(4) : "");
    noteMobSkillUsage(msg);
    renderReadyStrip();
    var fromBox = channel === "text" && msg === inp.value.trim();
    if (fromBox) inp.value = "";
    fitInput();
    if (!agentOs || sourceApp === "asistan") { switchView(0, true); renderThread(true); }
    else { showToast("Asistan hazırlıyor…"); }
    document.getElementById("liveStatusText").textContent = "Yanıt hazırlanıyor…";
    return apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/speak", { message: msg, channel: channel === "voice" ? "voice" : "text", audio: false, moduleId: targetModId, planFirst: true }).then(function(res){
      state.pending = "";
      if (res.home) state.data = res.home;
      if (res.intent === "switch_theme" && (res.themeId || res.home?.agent?.assistantTheme)) {
        applyAssistantTheme(res.themeId || res.home?.agent?.assistantTheme, false);
      }
      var hasSameCard = res.card && Array.isArray(state.data.cards) && state.data.cards.some(function(c){ return c.id === res.card.id || (String(c.subtitle || "").trim() && String(c.subtitle || "").trim() === String(res.card.subtitle || "").trim()); });
      if (res.card && !hasSameCard) state.data.cards = [res.card].concat(state.data.cards || []).slice(0, 8);
      renderAll(); fitInput();
      if (agentOs) {
        agentOs.onPromptComplete(res, sourceApp);
        if (!sourceApp && !res.createdModuleId) agentOs.openView(0);
      }
      if (res.celebration && window.GitmappCelebration && typeof window.GitmappCelebration.celebrate === "function") {
        var modTarget = res.createdModuleId || res.celebration.moduleId || "";
        window.GitmappCelebration.celebrate({
          headline: res.celebration.headline || "Hazır ve Çalışıyor!",
          title: res.celebration.title || "",
          subtitle: res.celebration.subtitle || res.reply || "",
          badges: res.celebration.badges || [],
          unlockedMilestones: res.celebration.unlockedMilestones || [],
          moduleId: modTarget,
          primaryLabel: modTarget ? "Hemen Kullan" : "Devam Et",
          secondaryLabel: "Özelleştir",
          onPrimary: function(){
            if (modTarget && agentOs && typeof agentOs.openAppKey === "function") agentOs.openAppKey("mod:" + modTarget);
          },
          onSecondary: function(){
            if (agentOs && typeof agentOs.openAppKey === "function") agentOs.openAppKey("asistan");
            inp.focus();
          }
        });
      } else if (Array.isArray(res.ideas) && res.ideas.length && typeof openIdeaCoach === "function") {
        openIdeaCoach(false, res.ideaFactory || { ideas: res.ideas, understood: res.reply });
      } else if ((res.surface && res.surface.kind === "evolution_guide") || (res.card && res.card.meta && res.card.meta.cardKind === "evolution_guide")) {
        if (typeof openEvolutionGuide === "function") openEvolutionGuide();
        if (typeof guideBottomPrompt === "function") guideBottomPrompt("", "↓ Adımlardan birine dokun ya da kendi geliştirme isteğini yaz");
      }
      if (res.reply) document.getElementById("liveStatusText").textContent = res.reply;
      return res;
    }).catch(function(err){
      state.pending = ""; if (fromBox && !inp.value) inp.value = msg;
      fitInput(); renderThread(); showToast(err.message);
      return { error: err.message || "İşlem tamamlanamadı." };
    });
  }

  function refreshHome(){
    var before = state.data;
    return apiReq("GET", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/home")
      .then(function(res){ if (!state.pending && state.data === before) {state.data = res; renderAll();} })
      .catch(function(){ showToast("Sohbet yenilenemedi."); });
  }

  function renderThread(force){
    var pane = document.getElementById("paneHome");
    var log = document.getElementById("messages");
    var follow = force || !log.childElementCount || pane.scrollHeight-pane.scrollTop-pane.clientHeight < 64;
    var turns = state.data.turns || [];
    var firstQuestion = turns.findIndex(function(t){return t.role === "user";});
    var started = firstQuestion >= 0;
    pane.querySelector(".oti-welcome").hidden = started || !!state.pending;
    var nodes = document.createDocumentFragment();
    function line(role,text){
      var row = el("div", "oti-line " + role, text);
      row.setAttribute("aria-label", role === "user" ? "Sen" : B.agentName);
      nodes.appendChild(row);
    }
    if (started) turns.slice(turns.length < 30 ? firstQuestion : 0).forEach(function(t){line(t.role === "user" ? "user" : "assistant", t.text);});
    if (state.pending) { line("user",state.pending); line("assistant","Yanıt hazırlanıyor…"); }
    log.replaceChildren(nodes);
    if (follow) requestAnimationFrame(function(){pane.scrollTop = pane.scrollHeight;});
  }

  function renderAll(){
    var d = state.data || {};
    var ag = d.agent || {};
    document.getElementById("heroGreeting").textContent = B.greeting || ((ag.name || B.agentName || "Asistan") + " hazır");
    var unread = Number(d.mail?.unreadCount || 0);
    var approvalCount = Number((d.approvals || []).length);
    var mb = document.getElementById("mailBadge");
    if (unread > 0) { mb.textContent = String(unread); mb.style.display = "inline-block"; }
    else mb.style.display = "none";

    var pmVal = document.getElementById("pulseMailVal");
    var paVal = document.getElementById("pulseApprovalVal");
    var pcVal = document.getElementById("pulseCloudVal");
    if (pmVal) {
      pmVal.textContent = String(unread);
      document.getElementById("pulseMailBtn").classList.toggle("is-hot", unread > 0);
    }
    if (paVal) {
      paVal.textContent = String(approvalCount);
      document.getElementById("pulseApprovalBtn").classList.toggle("is-hot", approvalCount > 0);
    }
    if (pcVal) {
      pcVal.textContent = ag.cloudActive === false ? "Pasif" : "Aktif";
    }

    // Prompt quick chips with colorful icons
    var chips = document.getElementById("promptChips");
    chips.innerHTML = "";
    var ideaChip = el("button", "chip");
    ideaChip.type = "button";
    ideaChip.setAttribute("data-tone", "sky");
    var ideaIco = el("span", "chip-ico");
    ideaIco.appendChild(makeIconSvg("M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9z"));
    ideaChip.appendChild(ideaIco);
    ideaChip.appendChild(el("span", "", "Fikir Fabrikası"));
    ideaChip.addEventListener("click", function(){
      if (typeof openIdeaCoach === "function") openIdeaCoach(true);
    });
    chips.appendChild(ideaChip);
    (B.quickPrompts || []).forEach(function(p){
      var meta = chipMetaFor(p.label);
      var ch = el("button", "chip");
      ch.type = "button";
      ch.setAttribute("data-tone", meta.tone);
      var ico = el("span", "chip-ico");
      ico.appendChild(makeIconSvg(meta.path));
      ch.appendChild(ico);
      ch.appendChild(el("span", "", p.label));
      ch.addEventListener("click", function(){ sendPrompt(p.command, "text"); });
      chips.appendChild(ch);
    });

    // Home Cards
    var hc = document.getElementById("homeCards");
    hc.innerHTML = "";

    (d.approvals || []).forEach(function(ap){
      hc.appendChild(renderCard({
        id: ap.id,
        approvalId: ap.id,
        badge: "İnsan Onayı",
        tone: "warm",
        title: ap.summary || "Onay Bekleyen İşlem",
        subtitle: "Senin açık onayın olmadan işlem yürütülmez."
      }));
    });
    var topCard = Array.isArray(d.cards) && d.cards[0] ? d.cards[0] : null;
    var showTopCard = topCard && (
      ["plan", "test_report", "release_note", "module", "preview_publish", "theme", "motion", "evolution_guide"].indexOf(topCard.type) >= 0 ||
      (Array.isArray(topCard.actions) && topCard.actions.length) ||
      (topCard.visual && topCard.visual.url) ||
      (Array.isArray(topCard.items) && topCard.items.some(function(it){ return !!it.url; })) ||
      (Array.isArray(topCard.tools) && topCard.tools.length)
    );
    if (showTopCard) {
      hc.appendChild(renderCard(topCard));
    }

    var mails = (d.mail?.items || []);
    renderThread();
    renderReadyStrip();

    // Full Gmail Inbox view
    var ml = document.getElementById("mailList");
    ml.innerHTML = "";
    var filtered = mails.filter(function(m){
      if (state.filter === "unread") return m.unread;
      if (state.filter === "priority") return m.priority >= 2 || m.starred || m.category === "acil";
      return true;
    });
    if (!filtered.length) {
      ml.appendChild(renderCard({
        badge: "Posta",
        title: state.filter === "all" ? "Gelen kutun temiz" : "Bu süzgeçte e-posta yok",
        subtitle: "Asistana “Maillerimi özetle” diyerek ya da hesabına Gmail / IMAP bağlayarak öncelikli postalarını burada Gmail düzeninde yönetebilirsin."
      }));
    } else {
      filtered.forEach(function(m){ ml.appendChild(buildGmailRow(m)); });
    }

    // Feed / Capabilities view
    var fc = document.getElementById("feedCards");
    fc.innerHTML = "";
    if (typeof buildLearningCard === "function") {
      fc.appendChild(buildLearningCard(d.learning, d.milestonesCatalog));
    }
    (d.cards || []).forEach(function(c){ fc.appendChild(renderCard(c)); });
    fc.appendChild(renderCard({
      badge: ag.cloudActive === false ? "Duraklatıldı" : "7/24 Aktif",
      tone: ag.cloudActive === false ? "blue" : "green",
      title: "Arka Plan Otomasyonu & Hafıza",
      subtitle: "Uygulama kapalıyken bile sabah brifingleri, acil e-posta taraması ve hatırlatmalar otomatik hazırlanır.",
      kpis: [
        { label: "Aktif İşler", value: String((d.capabilities || []).length) },
        { label: "Okunmamış", value: String(unread) },
        { label: "Onay Bekleyen", value: String(approvalCount) }
      ],
      items: (d.feed || []).slice(0, 6)
    }));
    if (agentOs) agentOs.render();
  }

  document.querySelectorAll("#paneMail .flt").forEach(function(b){
    b.addEventListener("click", function(){
      state.filter = b.getAttribute("data-filter") || "all";
      document.querySelectorAll("#paneMail .flt").forEach(function(x){ x.classList.toggle("on", x === b); });
      renderAll();
    });
  });

  // Composer and browser speech controls
  var inp = document.getElementById("promptInput");
  var sendBtn = document.getElementById("sendBtn");
  function fitInput(){
    inp.style.height = "auto";
    if (inp.scrollHeight > 0) inp.style.height = Math.max(44, inp.scrollHeight) + "px";
    sendBtn.disabled = !!state.pending;
    sendBtn.style.display = inp.value.trim() ? "grid" : "none";
    document.getElementById("liveVoiceBtn").hidden = !!inp.value.trim() || state.liveActive;
  }
  inp.addEventListener("input", function(){ fitInput(); renderReadyStrip(); });
  inp.addEventListener("keydown", function(e){
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing && !matchMedia("(pointer:coarse)").matches) {
      e.preventDefault(); inp.form.requestSubmit();
    }
  });
  document.getElementById("composerForm").addEventListener("submit", function(e){
    e.preventDefault();
    sendPrompt(inp.value, "text");
  });

  var promptGuideTimer = null;
  function guideBottomPrompt(sampleText, tipText){
    var onHomeOs = agentOs && !agentOs.activeAppKey();
    var box = onHomeOs ? document.getElementById("osSpotForm") : document.getElementById("composerForm");
    var field = onHomeOs ? document.getElementById("osSpotInput") : inp;
    var tip = onHomeOs ? document.getElementById("osSpotGuideTip") : document.getElementById("chatPromptGuideTip");
    if (field && typeof sampleText === "string" && sampleText.trim()) {
      field.value = sampleText.trim();
      if (field === inp) { fitInput(); renderReadyStrip(); }
      field.focus();
    }
    if (box) {
      box.classList.remove("is-prompt-guided");
      void box.offsetWidth;
      box.classList.add("is-prompt-guided");
    }
    if (tip) {
      tip.textContent = tipText || "↓ Hazır komut eklendi · düzenleyip gönderebilirsin";
      tip.classList.add("is-visible");
    }
    if (promptGuideTimer) clearTimeout(promptGuideTimer);
    promptGuideTimer = setTimeout(function(){
      if (box) box.classList.remove("is-prompt-guided");
      if (tip) tip.classList.remove("is-visible");
    }, 4500);
  }

  function openEvolutionGuide(targetHost){
    var host = targetHost || document.getElementById("evolutionGuideHost") || document.getElementById("osIdleCoachHost");
    if (!host) return;
    var modsCount = Array.isArray(state.data?.modules) ? state.data.modules.length : 0;
    var themeObj = AST_THEMES.find(function(t){ return t.id === state.localAssistantTheme; }) || AST_THEMES[0];
    var steps = [
      {
        title: "1. Yeni Modül & Arka Plan Ekle",
        badge: modsCount + " modül",
        desc: "İşini veya ihtiyacını 1 cümleyle anlat; veritabanlı ekran, örnek kayıtlar ve 5/5 testle hemen kurayım.",
        cmd: "Bana düzenli bir randevu ve müşteri takip uygulaması planla",
        tip: "↓ İstediğin modülü yazıp gönder — hemen planlayıp kurayım",
        actionLabel: "✦ Fikir Öner",
        onRun: function(){
          host.replaceChildren();
          if (typeof openIdeaCoach === "function") openIdeaCoach(true);
          else sendPrompt("Bana ne geliştirebileceğim için fikir ver", "text");
        }
      },
      {
        title: "2. Tema & Animasyon Efekti Uygula",
        badge: themeObj.name,
        desc: "7 tema ve 5 hareket efektiyle görünümümü canlandır. Işık Parıltısı, Yaylı Kart veya Zümrüt temasını anında dene.",
        cmd: "Uygulamaya ışık parıltısı hareket efekti ekle",
        tip: "↓ Tema veya animasyon efektini yaz — canlı uygulayayım",
        actionLabel: "Tema & Efekt Aç",
        onRun: function(){
          if (agentOs && typeof agentOs.openWallpaperModal === "function") agentOs.openWallpaperModal();
          else sendPrompt("Uygulamaya ışık parıltısı hareket efekti ekle", "text");
        }
      },
      {
        title: "3. Akıllı Kural & Otomasyon Öğret",
        badge: "7/24 Aktif",
        desc: "Kritik stok, randevu uyarısı veya sabah brifingi kuralı ekleyerek arka planda seni proaktif bilgilendirmemi sağla.",
        cmd: "Kritik eşik 5 altına düşerse uyar kuralı ekle",
        tip: "↓ Kuralı düzenleyip gönder — arka plana kaydedeyim",
        actionLabel: "Kural Ekle",
        onRun: function(){
          host.replaceChildren();
          sendPrompt("Kritik eşik 5 altına düşerse uyar kuralı ekle", "text");
        }
      },
      {
        title: "4. 5/5 Öz-Test & Sürüm Notu",
        badge: "Kalite",
        desc: "Tüm modüllerimi, verilerimi ve akışlarımı otomatik kontrol edip tarihli Gitmapp Sürüm Notu üreteyim.",
        cmd: "Uygulamayı baştan sona test et",
        tip: "↓ Göndere dokun — 5/5 öz-testi başlatayım",
        actionLabel: "5/5 Test Et",
        onRun: function(){
          host.replaceChildren();
          sendPrompt("Uygulamayı baştan sona test et", "text");
        }
      }
    ];
    host.replaceChildren();
    var card = el("section", "evo-guide-card");
    card.setAttribute("aria-label", "Asistan Öz-Gelişim Rehberi");
    var head = el("div", "evo-guide-head");
    var headTxt = el("div", "");
    headTxt.appendChild(el("span", "evo-guide-kicker", "✦ Canlı Gelişim Rehberi"));
    headTxt.appendChild(el("h3", "evo-guide-title", "Kendimi Nasıl Geliştirebilirim?"));
    headTxt.appendChild(el("p", "evo-guide-sub", "Bir adım seçip hemen uygula ya da “Yönlendir” ile alt prompt çubuğunda dene."));
    head.appendChild(headTxt);
    var closeBtn = el("button", "mob-coach-close", "✕");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Gelişim rehberini kapat");
    closeBtn.addEventListener("click", function(){ host.replaceChildren(); });
    head.appendChild(closeBtn);
    card.appendChild(head);

    var grid = el("div", "evo-guide-steps");
    steps.forEach(function(st){
      var sc = el("article", "evo-step-card");
      var top = el("div", "evo-step-top");
      top.appendChild(el("strong", "", st.title));
      top.appendChild(el("span", "evo-step-badge", st.badge));
      sc.appendChild(top);
      sc.appendChild(el("p", "evo-step-desc", st.desc));
      var acts = el("div", "evo-step-acts");
      var runBtn = el("button", "btn-pill pri", st.actionLabel);
      runBtn.type = "button";
      runBtn.addEventListener("click", st.onRun);
      var guideBtn = el("button", "btn-pill", "Prompta Yönlendir ↓");
      guideBtn.type = "button";
      guideBtn.addEventListener("click", function(){
        guideBottomPrompt(st.cmd, st.tip);
      });
      acts.appendChild(runBtn);
      acts.appendChild(guideBtn);
      sc.appendChild(acts);
      grid.appendChild(sc);
    });
    card.appendChild(grid);
    host.appendChild(card);
    if (typeof card.scrollIntoView === "function") {
      card.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth", block: "nearest" });
    }
  }

  var openEvoBtn = document.getElementById("openEvoGuideBtn");
  if (openEvoBtn) {
    openEvoBtn.addEventListener("click", function(){
      openEvolutionGuide();
      guideBottomPrompt("", "↓ Rehberden seç ya da kendi isteğini buraya yaz");
    });
  }

  document.getElementById("plusBtn").addEventListener("click", function(){
    openSheet("Hızlı Komutlar", B.agentName || "Kişisel Asistan", "Tek dokunuşla çalıştırmak istediğin işlemi seç:", [
      { label: "✦ Kendimi Nasıl Geliştiririm?", tone: "pri", onClick: function(){ closeSheet(); if (agentOs && typeof agentOs.openAppKey === "function") agentOs.openAppKey("asistan"); openEvolutionGuide(); } },
      { label: "✦ Fikir Fabrikası (Ne Kurayım?)", onClick: function(){ closeSheet(); if (agentOs && typeof agentOs.openAppKey === "function") agentOs.openAppKey("asistan"); if (typeof openIdeaCoach === "function") openIdeaCoach(true); } },
      { label: "Günü Özetle", onClick: function(){ closeSheet(); sendPrompt("Bugünkü durumu ve görevleri özetle", "text"); } },
      { label: "Mailleri Özetle", onClick: function(){ closeSheet(); sendPrompt("Bugünkü mailleri özetle", "text"); } },
      { label: "Metin seslendirme hesabı", onClick: chooseNarrationAccount },
      { label: "Sesli Not Al", onClick: function(){ closeSheet(); inp.focus(); inp.placeholder = "Notunu konuşarak veya yazarak ekle…"; } },
      { label: "Kapat", onClick: closeSheet }
    ]);
  });

  function stopLiveVoice(){
    var session = state.liveSession; state.liveSession = null;
    state.liveActive = false; state.voiceEpoch++; state.liveMuted = false;
    session?.close();
    state.audioRequest?.abort(); state.audioRequest = null;
    if (state.output) { state.output.onerror = state.output.onended = null; state.output.pause(); state.output.removeAttribute("src"); state.output = null; }
    fitInput();
    document.getElementById("appRoot").classList.remove("is-live");
    document.getElementById("liveBar").classList.remove("on");
    var vb = document.getElementById("liveVoiceBtn"); vb.classList.remove("on"); vb.setAttribute("aria-pressed", "false");
  }
  function startLiveVoice(){
    if (state.liveSession) { stopLiveVoice(); return; }
    if (state.pending) return showToast("Önceki yanıtı bekle.");
    if (state.audioRequest || state.output) stopLiveVoice();
    state.voiceEpoch++; state.liveActive = true; state.liveMuted = false; fitInput();
    document.getElementById("liveMuteBtn").textContent = "Mikrofonu kapat";
    document.getElementById("appRoot").classList.add("is-live"); document.getElementById("liveBar").classList.add("on");
    var vb = document.getElementById("liveVoiceBtn"); vb.classList.add("on"); vb.setAttribute("aria-pressed", "true");
    document.getElementById("liveStatusText").textContent = "OpenAI ses bağlantısı hazırlanıyor…";
    var voiceSessionId = crypto.randomUUID(), renewalId = crypto.randomUUID();
    var session = window.GitmappOpenAIRealtime.createSession({
      connect: function(input){ return apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/voice", { sdp: input.sdp, voiceSessionId: voiceSessionId, renewalId: renewalId, provider: "gitmapp" }, input.signal); },
      history: function(){ return (state.data.turns || []).map(function(t){ return { role: t.role === "user" ? "user" : "assistant", text: t.text }; }); },
      toolResponse: { tools: [], tool_choice: "none" },
      onState: function(st){ if (state.liveSession === session) document.getElementById("liveStatusText").textContent = st === "connecting" ? "Bağlanıyor…" : st === "speaking" ? "Yanıt veriyorum…" : "Dinliyorum…"; },
      onInputTranscriptFinal: function(text){ if (state.liveSession === session) document.getElementById("liveStatusText").textContent = "Sen: " + text; },
      onOutputTranscript: function(text){ if (state.liveSession === session) document.getElementById("liveStatusText").textContent = text; },
      onToolCall: function(call){
        if (state.liveSession !== session || call.name !== "agent_command") return { error: "Bu ses oturumu kapandı veya araç kullanılamıyor." };
        return sendPrompt(call.args?.message || "", "voice", true);
      },
      onError: function(error){ if (state.liveSession === session) showToast(error.message || "OpenAI ses bağlantısı kapandı."); },
      onClose: function(){ if (state.liveSession === session) stopLiveVoice(); }
    });
    state.liveSession = session;
    session.ready.catch(function(){ if (state.liveSession === session) stopLiveVoice(); });
  }
  document.getElementById("liveVoiceBtn").addEventListener("click", startLiveVoice);
  window.addEventListener("pagehide", stopLiveVoice);
  document.addEventListener("visibilitychange", function(){ if (document.hidden) stopLiveVoice(); });
  document.getElementById("liveStopBtn").addEventListener("click", stopLiveVoice);
  document.getElementById("liveMuteBtn").addEventListener("click", function(){
    state.liveMuted = !state.liveMuted;
    this.textContent = state.liveMuted ? "Mikrofonu aç" : "Mikrofonu kapat";
    state.liveSession?.setMuted(state.liveMuted);
  });

  if (window.GitmappAgentOS && typeof window.GitmappAgentOS.init === "function") {
    agentOs = window.GitmappAgentOS.init({
      B: B, state: state, apiReq: apiReq, showToast: showToast,
      sendPrompt: sendPrompt, startLiveVoice: startLiveVoice,
      switchView: switchView, refreshHome: refreshHome, renderAll: renderAll,
      wallpapers: WALLPAPERS,
      applyWallpaper: applyWallpaper,
      applyAssistantTheme: applyAssistantTheme,
      applyPlatformStyle: applyPlatformStyle,
      applyTheme: applyTheme,
      getAppearanceState: function(){
        return {
          wallpaper: state.localWallpaper,
          assistantTheme: state.localAssistantTheme,
          platformStyle: state.localPlatform,
          theme: state.localTheme,
          palette: state.localPalette
        };
      }
    });
  }
  try {
    var curUrl = new URL(window.location.href);
    if (curUrl.searchParams.has("t")) {
      curUrl.searchParams.delete("t");
      var nextSearch = curUrl.searchParams.toString();
      window.history.replaceState(null, "", curUrl.pathname + (nextSearch ? "?" + nextSearch : "") + curUrl.hash);
    }
  } catch {}

  function doAssistantLogout(allDevices){
    stopLiveVoice();
    var sameHost = window.location.protocol.indexOf("http") === 0 && window.location.pathname.indexOf("/api/dot-factory/agents/") === 0;
    var targetLogin = (sameHost ? (window.location.origin + window.location.pathname) : (B.cleanAppUrl || (window.location.origin + window.location.pathname))) + "?cikis=1";
    apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/logout", { all: Boolean(allDevices) })
      .then(function(res){
        B.scopedToken = "";
        B.deviceToken = "";
        var nextLogin = (res && res.loginUrl) ? res.loginUrl : targetLogin;
        if (sameHost) nextLogin = targetLogin;
        window.location.replace(nextLogin);
      })
      .catch(function(){
        B.scopedToken = "";
        B.deviceToken = "";
        window.location.replace(targetLogin);
      });
  }

  var accountBtn = document.getElementById("accountBtn");
  if (accountBtn) {
    accountBtn.addEventListener("click", function(){
      var modal = document.getElementById("osModal");
      var modalTitle = document.getElementById("osModalTitle");
      var modalBody = document.getElementById("osModalBody");
      if (modal && modalTitle && modalBody && typeof modal.showModal === "function") {
        modalTitle.textContent = "Hesap ve Oturum";
        modalBody.replaceChildren();
        var wrap = el("div", "os-form");

        if (B.ownerName || B.ownerEmail) {
          var who = el("div", "os-field");
          who.appendChild(el("label", "", "Gitmapp Hesabı"));
          who.appendChild(el("div", "", [B.ownerName, B.ownerEmail].filter(Boolean).join(" · ")));
          wrap.appendChild(who);
        }

        if (B.ownerId) {
          var uidBox = el("div", "os-field");
          uidBox.appendChild(el("label", "", "Kullanıcı Kimliği"));
          var uidRow = el("div", "os-dialog-actions");
          var uidCode = el("code", "", B.ownerId);
          uidCode.style.padding = "8px 10px";
          uidCode.style.borderRadius = "10px";
          uidCode.style.background = "var(--surf2)";
          uidCode.style.border = "1px solid var(--line)";
          uidCode.style.fontSize = "13px";
          var copyBtn = el("button", "btn-pill", "Kimliği Kopyala");
          copyBtn.type = "button";
          copyBtn.addEventListener("click", function(){
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(B.ownerId).then(function(){ showToast("Kullanıcı kimliği kopyalandı"); }).catch(function(){ showToast(B.ownerId); });
            } else {
              showToast(B.ownerId);
            }
          });
          uidRow.appendChild(uidCode);
          uidRow.appendChild(copyBtn);
          uidBox.appendChild(uidRow);
          wrap.appendChild(uidBox);
        }

        var infoNote = el("p", "", "Asistan şifren Gitmapp hesabındaki şifrenle aynıdır. Çıkış yaptığında kullanıcı kimliğin, e-postan ve şifrenle ya da Google ile kolayca tekrar bağlanabilirsin.");
        infoNote.style.margin = "0";
        infoNote.style.fontSize = "13px";
        infoNote.style.lineHeight = "1.45";
        infoNote.style.color = "var(--mut)";
        wrap.appendChild(infoNote);

        var acts = el("div", "os-dialog-actions");
        var outBtn = el("button", "btn-pill pri", "Çıkış Yap");
        outBtn.type = "button";
        outBtn.addEventListener("click", function(){
          outBtn.disabled = true;
          outBtn.textContent = "Çıkış yapılıyor…";
          if (modal.open) modal.close("");
          doAssistantLogout(false);
        });
        var outAllBtn = el("button", "btn-pill os-danger-btn", "Tüm Cihazlardan Çık");
        outAllBtn.type = "button";
        outAllBtn.addEventListener("click", function(){
          outAllBtn.disabled = true;
          if (modal.open) modal.close("");
          doAssistantLogout(true);
        });
        acts.appendChild(outBtn);
        acts.appendChild(outAllBtn);
        wrap.appendChild(acts);
        modalBody.appendChild(wrap);
        if (!modal.open) modal.showModal();
        return;
      }
      openSheet("Hesap ve Oturum", B.ownerEmail || B.agentName || "Gitmapp", "Asistan şifren Gitmapp şifrenle aynıdır. Kimlik: " + (B.ownerId || "-"), [
        { label: "Çıkış Yap", tone: "pri", onClick: function(){ closeSheet(); doAssistantLogout(false); } },
        { label: "Tüm Cihazlardan Çık", onClick: function(){ closeSheet(); doAssistantLogout(true); } },
        { label: "Kapat", onClick: closeSheet }
      ]);
    });
  }

  function openRulesAndAppsModal(){
    var modal = document.getElementById("osModal");
    var modalTitle = document.getElementById("osModalTitle");
    var modalBody = document.getElementById("osModalBody");
    var mods = (state.data && Array.isArray(state.data.modules)) ? state.data.modules : [];
    if (!modal || !modalTitle || !modalBody || typeof modal.showModal !== "function") {
      showToast("Gitmapp v9.32.0 · Onaylı yönetim aktif");
      return;
    }
    modalTitle.textContent = "Kurallar ve Uygulamalar";
    modalBody.replaceChildren();
    var wrap = el("div", "os-form");

    var rulesBox = el("div", "os-field");
    rulesBox.appendChild(el("label", "", "Kullanım Kuralları ve Gizlilik (v9.33.0)"));
    var ruleLines = [
      "• Onaylı yönetim: Ödeme, silme ve dış paylaşım gibi kritik adımlar senin onayın olmadan yapılmaz.",
      "• Uygulama kaldırma: Oluşturduğun her uygulama ve kayıtları aşağıdan tek dokunuşla, onaylayarak kaldırabilirsin.",
      "• Gizlilik: Verilerin en az düzeyde tutulur ve yalnız hesabına bağlı olarak saklanır.",
      "• Mini Gitmapp: Üstteki yeni Gitmapp ikonuyla ana stüdyoya anında geçebilirsin."
    ];
    ruleLines.forEach(function(line){
      var p = el("p", "", line);
      p.style.margin = "0 0 6px";
      p.style.fontSize = "12.5px";
      p.style.lineHeight = "1.45";
      p.style.color = "var(--mut)";
      rulesBox.appendChild(p);
    });
    wrap.appendChild(rulesBox);

    var appsBox = el("div", "os-field");
    appsBox.appendChild(el("label", "", "Oluşturulan Uygulamalar (" + mods.length + ")"));
    if (!mods.length) {
      var emptyP = el("p", "", "Henüz ek uygulama oluşturulmadı. Alttaki kutudan yeni bir araç isteyebilirsin.");
      emptyP.style.margin = "0";
      emptyP.style.fontSize = "12.5px";
      emptyP.style.color = "var(--mut)";
      appsBox.appendChild(emptyP);
    } else {
      mods.forEach(function(m){
        var row = el("div", "");
        row.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border-radius:12px;border:1px solid var(--line);background:var(--surf2);margin-bottom:8px;";
        var info = el("div", "");
        info.style.cssText = "min-width:0;display:flex;flex-direction:column;gap:2px;";
        var titleEl = el("strong", "", m.title || "Uygulama");
        titleEl.style.cssText = "font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
        var metaEl = el("span", "", (m.records ? m.records.length : 0) + " kayıt");
        metaEl.style.cssText = "font-size:11.5px;color:var(--mut);";
        info.appendChild(titleEl);
        info.appendChild(metaEl);

        var delBtn = el("button", "btn-pill os-danger-btn", "Kaldır");
        delBtn.type = "button";
        delBtn.style.minHeight = "36px";
        delBtn.addEventListener("click", function(){
          var label = m.title || "Bu uygulama";
          if (!window.confirm("“" + label + "” uygulamasını ve tüm kayıtlarını kalıcı olarak kaldırmak istiyor musun?")) return;
          delBtn.disabled = true;
          delBtn.textContent = "Kaldırılıyor…";
          apiReq("DELETE", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/modules/" + encodeURIComponent(m.id))
            .then(function(res){
              if (res && res.home) {
                state.data = res.home;
                if (typeof renderAll === "function") renderAll();
              }
              showToast("“" + label + "” kaldırıldı");
              openRulesAndAppsModal();
            })
            .catch(function(err){
              delBtn.disabled = false;
              delBtn.textContent = "Kaldır";
              showToast((err && err.message) || "Uygulama kaldırılamadı.");
            });
        });

        row.appendChild(info);
        row.appendChild(delBtn);
        appsBox.appendChild(row);
      });
    }
    wrap.appendChild(appsBox);

    var foot = el("div", "os-dialog-actions");
    var closeBtn = el("button", "btn-pill", "Kapat");
    closeBtn.type = "button";
    closeBtn.addEventListener("click", function(){ if (modal.open) modal.close(""); });
    foot.appendChild(closeBtn);
    wrap.appendChild(foot);
    modalBody.appendChild(wrap);
    if (!modal.open) modal.showModal();
  }

  var gmRulesBtn = document.getElementById("gmRulesBtn");
  if (gmRulesBtn) {
    gmRulesBtn.addEventListener("click", openRulesAndAppsModal);
  }

  (function initCompanion3D(){
    var canvas = document.getElementById("gmCompanionCanvas");
    var btn = document.getElementById("gmCompanionBtn");
    var sub = document.getElementById("gmCompanionSub");
    var dot = document.getElementById("gmCompanionDot");
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext("2d");
    var styleId = B.characterStyle || "aurora-orb";
    var PAL = {
      "aurora-orb": { hi: "#e0f2fe", c1: "#38bdf8", c2: "#6366f1", c3: "#c084fc", ring: "#67e8f9", label: "Aurora Küre" },
      "crystal-node": { hi: "#f8fafc", c1: "#22d3ee", c2: "#0284c7", c3: "#1e3a8a", ring: "#a5f3fc", label: "Kristal Düğüm" },
      "neon-mascot": { hi: "#fef08a", c1: "#fb7185", c2: "#8b5cf6", c3: "#312e81", ring: "#f472b6", label: "Neon Maskot" },
      "minimal-spark": { hi: "#ffffff", c1: "#cbd5e1", c2: "#64748b", c3: "#334155", ring: "#e2e8f0", label: "Minimal Kıvılcım" }
    };
    var pal = PAL[styleId] || PAL["aurora-orb"];
    var TIPS = {
      girisimci: "Bugünkü teklif ve hedeflerini özetleyeyim mi?",
      esnaf: "Kritik stok ve günlük kasa özetin için hazırım.",
      calisan: "Gelen e-postalarını ve önceliklerini sıralayabilirim.",
      kisisel: "Alışkanlık, bütçe ve hatırlatmaların kontrolümde.",
      ogrenci: "Ders ve sınav planını birlikte güncelleyebiliriz.",
      yaratici: "Yeni fikir, içerik ve tasarım taslağı başlatabilirim."
    };
    var mood = "idle";
    var moodUntil = 0;
    function setMood(next, ms, msg){
      mood = next;
      moodUntil = Date.now() + (ms || 1800);
      if (sub && msg) sub.textContent = msg;
      if (dot) dot.style.background = next === "thinking" ? "#c084fc" : next === "happy" ? "#34d399" : pal.c1;
    }
    var reduce = false;
    try { reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch {}
    function draw(t){
      var w = canvas.width, h = canvas.height, cx = w * 0.5, cy = h * 0.5;
      if (mood !== "idle" && Date.now() > moodUntil) {
        mood = "idle";
        if (dot) dot.style.background = pal.c1;
      }
      var speed = mood === "thinking" ? 2.4 : mood === "happy" ? 1.8 : 0.9;
      var bob = reduce ? 0 : Math.sin(t * 2.2 * speed) * 2.6;
      var pulse = reduce ? 1 : (1 + Math.sin(t * 3.1 * speed) * (mood === "thinking" ? 0.08 : 0.04));
      var r = 19 * pulse;
      ctx.clearRect(0, 0, w, h);

      // Arka halka (3B derinlik)
      ctx.save();
      ctx.translate(cx, cy + bob);
      ctx.rotate(t * 0.45 * speed);
      ctx.beginPath();
      ctx.ellipse(0, 0, 31, 11, 0, Math.PI, Math.PI * 2);
      ctx.strokeStyle = pal.ring + "66";
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();

      // Hacimli 3B gövde
      var g = ctx.createRadialGradient(cx - 7, cy + bob - 8, 2, cx, cy + bob, r + 4);
      g.addColorStop(0, pal.hi);
      g.addColorStop(0.38, pal.c1);
      g.addColorStop(0.76, pal.c2);
      g.addColorStop(1, pal.c3);
      ctx.beginPath();
      ctx.arc(cx, cy + bob, r, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();

      // Kristal düğüm için geometrik ışık çizgileri
      if (styleId === "crystal-node") {
        ctx.save();
        ctx.translate(cx, cy + bob);
        ctx.rotate(-t * 0.35 * speed);
        ctx.strokeStyle = "rgba(255,255,255,0.45)";
        ctx.lineWidth = 1.3;
        ctx.strokeRect(-11, -11, 22, 22);
        ctx.restore();
      }

      // Neon maskot için minimal canlı göz noktaları
      if (styleId === "neon-mascot") {
        var blink = !reduce && (Math.sin(t * 0.9) > 0.97) ? 0.5 : 2.2;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.ellipse(cx - 6, cy + bob - 2, 2.1, blink, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(cx + 6, cy + bob - 2, 2.1, blink, 0, 0, Math.PI * 2); ctx.fill();
      }

      // Ön halka + yörünge kıvılcımı
      ctx.save();
      ctx.translate(cx, cy + bob);
      ctx.rotate(t * 0.45 * speed);
      ctx.beginPath();
      ctx.ellipse(0, 0, 31, 11, 0, 0, Math.PI);
      ctx.strokeStyle = pal.ring;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      var ang = t * 1.45 * speed;
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * 31, Math.sin(ang) * 11, 3.3, 0, Math.PI * 2);
      ctx.fillStyle = pal.hi;
      ctx.fill();
      ctx.restore();
    }
    if (reduce) {
      draw(0.8);
    } else {
      var start = performance.now();
      (function loop(now){
        if (document.hidden) { setTimeout(function(){ requestAnimationFrame(loop); }, 400); return; }
        draw((now - start) / 1000);
        requestAnimationFrame(loop);
      })(start);
    }
    if (sub && TIPS[B.userPersona]) sub.textContent = TIPS[B.userPersona];
    if (btn) {
      btn.addEventListener("click", function(){
        var msg = TIPS[B.userPersona] || (pal.label + " hazır · alttan bir görev veya uygulama iste.");
        setMood("happy", 2000, msg);
        showToast(msg);
      });
    }
    var spotForm = document.getElementById("osSpotForm");
    if (spotForm) {
      spotForm.addEventListener("submit", function(){
        setMood("thinking", 2600, "Düşünüyorum ve hazırlıyorum…");
      });
    }
  })();

  var mobileIdeaState = {
    open: false,
    sentence: "",
    mood: "",
    loading: false,
    building: false,
    data: null,
    voiceNote: ""
  };
  var mobIdleTimer = null;

  function resolveMobileIdleMs(){
    try {
      if (typeof window.__gmIdleCoachMs === "number" && window.__gmIdleCoachMs > 0) return window.__gmIdleCoachMs;
      var qs = new URLSearchParams(window.location.search || "");
      var raw = Number(qs.get("idleMs"));
      if (isFinite(raw) && raw > 0) return raw;
    } catch (_e) {}
    return 14000;
  }

  function idleDismissKey(){
    return "gm_mob_idle_dismissed_" + String(B.agentId || "agent");
  }

  function noteMobileActivity(){
    scheduleMobileIdleCoach();
  }

  function scheduleMobileIdleCoach(){
    if (mobIdleTimer) clearTimeout(mobIdleTimer);
    try {
      if (window.sessionStorage.getItem(idleDismissKey()) === "1") return;
    } catch (_e) {}
    mobIdleTimer = setTimeout(function(){
      try {
        if (window.sessionStorage.getItem(idleDismissKey()) === "1") return;
      } catch (_e) {}
      if (state.pending || mobileIdeaState.open || mobileIdeaState.building) return;
      if (document.querySelector("dialog[open]")) return;
      var onHomeOs = agentOs && !agentOs.activeAppKey();
      var host = onHomeOs ? document.getElementById("osIdleCoachHost") : document.getElementById("ideaCoachHost");
      if (!host) return;
      if (!onHomeOs && agentOs && agentOs.activeAppKey() !== "asistan") return;
      openIdeaCoach(false, null, host);
    }, resolveMobileIdleMs());
  }

  function fetchMobileIdeas(sentenceVal, moodVal, hostEl){
    mobileIdeaState.loading = true;
    mobileIdeaState.voiceNote = "";
    renderMobileIdeaHost(hostEl);
    return apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/ideas", {
      sentence: sentenceVal || mobileIdeaState.sentence || "",
      mood: moodVal || mobileIdeaState.mood || ""
    }).then(function(res){
      mobileIdeaState.loading = false;
      mobileIdeaState.data = res;
      if (res && res.home) {
        state.data = res.home;
      }
      renderMobileIdeaHost(hostEl);
      return res;
    }).catch(function(err){
      mobileIdeaState.loading = false;
      mobileIdeaState.voiceNote = (err && err.message) ? err.message : "Fikirler şu an yüklenemedi.";
      renderMobileIdeaHost(hostEl);
      return null;
    });
  }

  function deliverIdeaFromMobile(ideaOrList, sentenceUsed, targetHost){
    if (mobileIdeaState.building) return Promise.resolve(null);
    mobileIdeaState.building = true;
    var isSuite = Array.isArray(ideaOrList);
    var firstIdea = isSuite ? ideaOrList[0] : ideaOrList;
    var titleText = isSuite
      ? ((ideaOrList.length || 2) + " Modül Paketi")
      : ((firstIdea && firstIdea.title) ? firstIdea.title : "Yeni Çalışan Modül");
    var progressHost = targetHost || document.getElementById("buildProgressHost") || document.getElementById("osIdleCoachHost");
    var stepper = null;
    if (progressHost && window.GitmappCelebration && typeof window.GitmappCelebration.createBuildStepper === "function") {
      stepper = window.GitmappCelebration.createBuildStepper(progressHost, [
        "İhtiyacını anladım ve öğrendim",
        "Veritabanı ve arka plan servisi kuruluyor",
        "Örnek veriler ve akıllı kurallar ekleniyor",
        "5/5 otomatik test çalıştırılıyor"
      ], titleText + " kuruluyor");
    }
    var t1 = setTimeout(function(){ if (stepper) stepper.advance(1); }, 180);
    var t2 = setTimeout(function(){ if (stepper) stepper.advance(2); }, 360);
    var payload = isSuite
      ? { ideas: ideaOrList, sentence: sentenceUsed || mobileIdeaState.sentence || "", suite: true }
      : { idea: firstIdea, sentence: sentenceUsed || mobileIdeaState.sentence || (firstIdea && firstIdea.title) || "" };

    return apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/deliver", payload).then(function(res){
      clearTimeout(t1);
      clearTimeout(t2);
      if (stepper) stepper.complete();
      mobileIdeaState.building = false;
      mobileIdeaState.open = false;
      var idleHost = document.getElementById("osIdleCoachHost");
      if (idleHost) idleHost.innerHTML = "";
      var coachHost = document.getElementById("ideaCoachHost");
      if (coachHost) coachHost.innerHTML = "";
      if (res && res.home) {
        state.data = res.home;
        renderAll();
      } else {
        refreshHome();
      }
      var createdId = (res && res.module && res.module.id) || (res && res.celebration && res.celebration.moduleId) || "";
      if (createdId && agentOs && typeof agentOs.highlightNewModuleIcon === "function") {
        agentOs.highlightNewModuleIcon("mod:" + createdId);
      }
      if (progressHost && progressHost.id === "buildProgressHost") {
        setTimeout(function(){ progressHost.innerHTML = ""; }, 1200);
      }
      if (window.GitmappCelebration && typeof window.GitmappCelebration.celebrate === "function") {
        var cel = (res && res.celebration) ? res.celebration : {
          headline: "Modülün Hazır ve Çalışıyor!",
          title: titleText,
          subtitle: "Arka plan veritabanı, başlangıç verileri ve 5/5 otomatik test tamamlandı.",
          moduleId: createdId,
          badges: ["Arka Plan Aktif", "5/5 Test Geçti"]
        };
        window.GitmappCelebration.celebrate({
          headline: cel.headline || "Modülün Hazır ve Çalışıyor!",
          title: cel.title || titleText,
          subtitle: cel.subtitle || "",
          badges: cel.badges || [],
          unlockedMilestones: cel.unlockedMilestones || [],
          moduleId: createdId,
          primaryLabel: createdId ? "Hemen Kullan" : "Tamam",
          secondaryLabel: "Özelleştir",
          onPrimary: function(){
            if (createdId && agentOs && typeof agentOs.openAppKey === "function") {
              agentOs.openAppKey("mod:" + createdId);
            }
          },
          onSecondary: function(){
            if (agentOs && typeof agentOs.openAppKey === "function") {
              agentOs.openAppKey("asistan");
            }
            if (inp) inp.focus();
          }
        });
      }
      return res;
    }).catch(function(err){
      clearTimeout(t1);
      clearTimeout(t2);
      mobileIdeaState.building = false;
      if (progressHost && progressHost.id === "buildProgressHost") progressHost.innerHTML = "";
      showToast((err && err.message) ? err.message : "Modül kurulumu tamamlanamadı.");
      renderMobileIdeaHost(targetHost);
      return null;
    });
  }

  function renderMobileIdeaHost(targetHost){
    var host = targetHost || document.getElementById("ideaCoachHost");
    if (!host) return;
    if (!mobileIdeaState.open) {
      host.innerHTML = "";
      return;
    }
    host.innerHTML = "";
    var card = el("section", "mob-coach-card");
    card.setAttribute("aria-label", "Fikir Fabrikası");
    var head = el("div", "mob-coach-head");
    var headText = el("div", "");
    headText.appendChild(el("span", "mob-coach-kicker", "✦ Fikir Fabrikası"));
    headText.appendChild(el("h3", "mob-coach-title", "Ne kuracağımıza birlikte karar verelim"));
    headText.appendChild(el("p", "mob-coach-sub", "Teknik terim gerekmez. Yaptığın işi ya da günlük bir ihtiyacını tek cümleyle anlat; hemen çalışan modüller üreteyim."));
    head.appendChild(headText);
    var closeB = el("button", "mob-coach-close", "✕");
    closeB.type = "button";
    closeB.setAttribute("aria-label", "Fikir koçunu kapat");
    closeB.title = "Kapat";
    closeB.addEventListener("click", function(){
      try { window.sessionStorage.setItem(idleDismissKey(), "1"); } catch (_e) {}
      mobileIdeaState.open = false;
      host.innerHTML = "";
    });
    head.appendChild(closeB);
    card.appendChild(head);

    var spheresRow = el("div", "mob-coach-spheres");
    [
      { id: "is", label: "İş & Meslek" },
      { id: "hayat", label: "Günlük Hayat" },
      { id: "fikir", label: "Gelir & Yan Proje" },
      { id: "surpriz", label: "Sürpriz Öner" }
    ].forEach(function(sp){
      var sb = el("button", "mob-sphere-btn" + (mobileIdeaState.mood === sp.id ? " is-active" : ""), sp.label);
      sb.type = "button";
      sb.addEventListener("click", function(){
        mobileIdeaState.mood = mobileIdeaState.mood === sp.id ? "" : sp.id;
        fetchMobileIdeas(mobileIdeaState.sentence, mobileIdeaState.mood || sp.id, host);
      });
      spheresRow.appendChild(sb);
    });
    card.appendChild(spheresRow);

    var form = el("form", "mob-coach-form");
    var sInput = el("input", "mob-coach-input");
    sInput.type = "text";
    sInput.value = mobileIdeaState.sentence || "";
    sInput.placeholder = "Örn. Küçük bir kafe işletiyorum / Özel ders veriyorum";
    sInput.setAttribute("aria-label", "Yaptığın işi veya ilgilendiğin konuyu tek cümleyle yaz");
    sInput.addEventListener("input", function(){ mobileIdeaState.sentence = sInput.value; });
    form.appendChild(sInput);

    var micB = el("button", "mob-sphere-btn", "🎤");
    micB.type = "button";
    micB.setAttribute("aria-label", "Canlı sesle anlat");
    micB.title = "OpenAI Canlı Ses ile anlat";
    micB.addEventListener("click", function(){
      if (agentOs && typeof agentOs.openAppKey === "function") agentOs.openAppKey("asistan");
      if (typeof startLiveVoice === "function") startLiveVoice();
    });
    form.appendChild(micB);

    var goB = el("button", "mob-coach-btn", mobileIdeaState.loading ? "Hazırlanıyor…" : "Fikir Üret");
    goB.type = "submit";
    goB.disabled = !!mobileIdeaState.loading;
    form.appendChild(goB);
    form.addEventListener("submit", function(ev){
      ev.preventDefault();
      mobileIdeaState.sentence = sInput.value;
      fetchMobileIdeas(sInput.value, mobileIdeaState.mood, host);
    });
    card.appendChild(form);

    if (mobileIdeaState.voiceNote) {
      card.appendChild(el("p", "mob-idea-desc", mobileIdeaState.voiceNote));
    }

    var resData = mobileIdeaState.data;
    if (resData && resData.understood) {
      var uBox = el("div", "mob-coach-understood");
      uBox.appendChild(el("div", "", resData.understood));
      if (resData.followUpQuestion) {
        uBox.appendChild(el("div", "mob-idea-desc", "İstersen ekle: " + resData.followUpQuestion));
      }
      card.appendChild(uBox);
    }

    var ideas = (resData && Array.isArray(resData.ideas)) ? resData.ideas : [];
    if (ideas.length) {
      var list = el("div", "mob-idea-list");
      ideas.forEach(function(idea){
        var ic = el("article", "mob-idea-card");
        var top = el("div", "mob-idea-top");
        top.appendChild(el("strong", "", idea.title));
        top.appendChild(el("span", "mob-idea-badge", "Hazır Paket"));
        ic.appendChild(top);
        ic.appendChild(el("p", "mob-idea-desc", idea.tagline || ""));
        var caps = el("div", "mob-idea-caps");
        var capList = (idea.backendSummary && Array.isArray(idea.backendSummary.capabilities)) ? idea.backendSummary.capabilities.slice(0, 3) : ["Arka plan hazır", "Örnek verili"];
        capList.forEach(function(cp){ caps.appendChild(el("span", "mob-idea-cap", cp)); });
        ic.appendChild(caps);
        var acts = el("div", "mob-idea-actions");
        var runBtn = el("button", "btn-pill pri", mobileIdeaState.building ? "Kuruluyor…" : "Hemen Kur & Başlat");
        runBtn.type = "button";
        runBtn.disabled = !!mobileIdeaState.building;
        runBtn.addEventListener("click", function(){
          deliverIdeaFromMobile(idea, mobileIdeaState.sentence, document.getElementById("buildProgressHost") || host);
        });
        acts.appendChild(runBtn);
        var custBtn = el("button", "btn-pill", "Birlikte Özelleştir");
        custBtn.type = "button";
        custBtn.disabled = !!mobileIdeaState.building;
        custBtn.addEventListener("click", function(){
          if (agentOs && typeof agentOs.openAppKey === "function") agentOs.openAppKey("asistan");
          sendPrompt(idea.studioPrompt || (idea.title + " modülünü benim işime göre özelleştirerek kur"), "text");
        });
        acts.appendChild(custBtn);
        ic.appendChild(acts);
        list.appendChild(ic);
      });
      card.appendChild(list);

      if (ideas.length >= 2) {
        var suiteBtn = el("button", "mob-coach-btn", "Tek Dokunuşta Tam Paketi Kur (" + Math.min(3, ideas.length) + " Modül)");
        suiteBtn.type = "button";
        suiteBtn.disabled = !!mobileIdeaState.building;
        suiteBtn.addEventListener("click", function(){
          deliverIdeaFromMobile(ideas.slice(0, 3), mobileIdeaState.sentence, document.getElementById("buildProgressHost") || host);
        });
        card.appendChild(suiteBtn);
      }
    }

    host.appendChild(card);
  }

  function openIdeaCoach(focusInput, presetData, targetHost){
    mobileIdeaState.open = true;
    if (presetData) mobileIdeaState.data = presetData;
    var host = targetHost || document.getElementById("ideaCoachHost");
    if (!presetData) {
      fetchMobileIdeas(mobileIdeaState.sentence, mobileIdeaState.mood, host);
    } else {
      renderMobileIdeaHost(host);
    }
    if (focusInput && host) {
      setTimeout(function(){
        var elIn = host.querySelector(".mob-coach-input");
        if (elIn) elIn.focus();
      }, 40);
    }
  }

  function buildLearningCard(learning, milestonesCatalog){
    var ln = learning || {};
    var cat = Array.isArray(milestonesCatalog) ? milestonesCatalog : [];
    var unlockedIds = Array.isArray(ln.milestones) ? ln.milestones.map(function(m){ return m && m.id; }) : [];
    var card = el("section", "mob-learn-card");
    card.setAttribute("aria-label", "Asistan Öğrenme Profili ve Başarılar");
    var head = el("div", "mob-idea-top");
    head.appendChild(el("strong", "", "Asistanın Seni Tanıyor & Başarıların"));
    head.appendChild(el("span", "mob-idea-badge", String(ln.builtCount || 0) + " Modül Kuruldu"));
    card.appendChild(head);
    var domainText = ln.roleSummary || ln.lastDomainLabel || "Henüz çalışma alanını anlatmadın — yaptığın işi tek cümleyle yazman yeterli.";
    card.appendChild(el("p", "mob-idea-desc", domainText));
    if (Array.isArray(ln.interests) && ln.interests.length) {
      var intRow = el("div", "mob-learn-badges");
      ln.interests.forEach(function(tag){
        intRow.appendChild(el("span", "mob-idea-cap", tag));
      });
      card.appendChild(intRow);
    }
    if (cat.length) {
      var mRow = el("div", "mob-learn-badges");
      cat.forEach(function(ms){
        var has = unlockedIds.indexOf(ms.id) >= 0;
        var pill = el("span", "mob-milestone-pill" + (has ? " is-unlocked" : ""), (has ? "✓ " : "○ ") + ms.title);
        pill.title = ms.desc || ms.title;
        mRow.appendChild(pill);
      });
      card.appendChild(mRow);
    }
    var foot = el("div", "mob-idea-actions");
    var openCoachBtn = el("button", "btn-pill pri", "✦ Fikir Öner");
    openCoachBtn.type = "button";
    openCoachBtn.addEventListener("click", function(){
      if (agentOs && typeof agentOs.openAppKey === "function") agentOs.openAppKey("asistan");
      openIdeaCoach(true);
    });
    foot.appendChild(openCoachBtn);
    var resetBtn = el("button", "btn-pill", "Öğrenme Hafızasını Sıfırla");
    resetBtn.type = "button";
    resetBtn.addEventListener("click", function(){
      resetBtn.disabled = true;
      apiReq("DELETE", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/learning").then(function(res){
        resetBtn.disabled = false;
        showToast("Öğrenme hafızası sıfırlandı");
        if (res && res.home) { state.data = res.home; renderAll(); }
        else refreshHome();
      }).catch(function(err){
        resetBtn.disabled = false;
        showToast((err && err.message) ? err.message : "Sıfırlanamadı.");
      });
    });
    foot.appendChild(resetBtn);
    card.appendChild(foot);
    return card;
  }

  ["keydown", "input", "pointerdown", "touchstart"].forEach(function(evName){
    window.addEventListener(evName, noteMobileActivity, { passive: true });
  });
  scheduleMobileIdleCoach();
  window.__gmMobileApi = {
    deliverIdeaFromMobile: deliverIdeaFromMobile,
    openIdeaCoach: openIdeaCoach,
    fetchMobileIdeas: fetchMobileIdeas
  };

  switchView(0, true);
  renderAll();
  if (!B.home) refreshHome();
})();
</script>
</body>
</html>`;
}

export function renderPersonalAgentSwJs(agentId) {
  const cleanId = String(agentId || "agent").replace(/[^a-zA-Z0-9_-]/g, "");
  return `/* Gitmapp Kişisel Ajan Service Worker (${cleanId}) */
self.addEventListener("install", function(e){ self.skipWaiting(); });
self.addEventListener("activate", function(e){ e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", function(e){
  if (e.request.method !== "GET") return;
  var url = new URL(e.request.url);
  if (url.pathname.indexOf("/api/") === -1 || url.pathname.indexOf("/agents/${cleanId}/app") !== -1) {
    e.respondWith(fetch(e.request).catch(function(){ return new Response("Çevrimdışı", { status: 503 }); }));
  }
});
`;
}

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
  openaiKeys = () => [], realtimeModel = () => undefined, fetchImpl = fetch,
}) {
  ensureIdeaFactoryTables(db);
  const q = (sql) => db.prepare(sql);
  const voiceQuota = createDotVoiceQuota({ db, need });
  const ttsWindows = new Map();
  const loginAttempts = new Map();
  const voiceProvider = value => {
    const provider = value ?? "gitmapp";
    need(["gitmapp", "openai"].includes(provider), 400, "Sesli görüşme yalnız OpenAI hesabıyla açılır.");
    return provider;
  };
  const audioForOwner = async (owner, text, provider, voice, res, wav = false) => {
    const clean = String(text || "").trim();
    need(clean.length > 0 && clean.length <= 6000, 400, "Seslendirilecek metin 1–6000 karakter olmalı.");
    need(typeof replyAudio === "function", 503, "OpenAI seslendirme bağlantısı hazır değil.");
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
      need(false, status, "OpenAI seslendirmesi tamamlanamadı. Metni sohbette okuyabilirsin.");
    }
    need(audio?.length > 0 && audio.length <= (wav ? 8_640_044 : 5_000_000), 502, "OpenAI geçerli bir ses yanıtı döndürmedi.");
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

  route("POST", "/api/dot-factory/mobile/:id/voice", async ({ req, user, params, url, body, res }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    need(a.active, 409, "Bu asistan şu an pasif durumda.");
    const provider = voiceProvider(body?.provider);
    const learned = getAgentLearning(db, a.id, ownerUser.id);
    const learnedBits = [
      learned?.lastDomainLabel ? `Odak alanı: ${learned.lastDomainLabel}` : "",
      learned?.roleSummary ? `Kullanıcı anlatımı: ${learned.roleSummary}` : "",
      Array.isArray(learned?.interests) && learned.interests.length ? `İlgi/modüller: ${learned.interests.join(", ")}` : "",
      learned?.builtCount ? `Şimdiye kadar kurulan modül: ${learned.builtCount}` : "",
    ].filter(Boolean);
    const session = openAIRealtimeSession({ voice: "marin", instructions: [
      `Sen ${a.name}, ${a.role_title || "kişisel çalışma asistanısın"}. ${String(a.persona || "").slice(0, 2000)}`,
      learnedBits.length ? `Kullanıcı hakkında öğrendiklerin -> ${learnedBits.join(" · ")}.` : "",
      "Kısa, sade ve teknik jargondan arındırılmış Türkçe konuş. Kullanıcının her yeni isteğini, özgün anlamını ve bağlamını koruyarak agent_command aracına bir kez ilet.",
      "Kullanıcı ne kuracağını bilmediğini söylerse veya yaptığı işi tek cümleyle anlatırsa Fikir Fabrikası’ndan ona uygun 2-3 çalışan modül fikri öner ve birini seçtiğinde agent_command ile hemen kur.",
      "Yeni uygulama istendiğinde önce başladığını açıkça söyle, kısa numaralı planı özetle ve onay iste; 'Onayla, başla' denince sessizce kur, kendi testinden geçir ve tarihli Gitmapp Sürüm Notu paylaş.",
      "Araç çalışmadan görev yaptığını veya değişiklik tamamladığını söyleme. Onay gereken işlemler için mevcut onay kartını göster; yayın, ödeme veya ileti gönderimini sesli onay varsayarak asla yürütme."
    ].filter(Boolean).join("\n"), tools: [{ type: "function", name: "agent_command", description: "Kullanıcının isteğini aynı kişisel asistan sohbetinde mevcut izin ve onay kontrolleriyle yürütür.",
      parameters: { type: "object", properties: { message: { type: "string", description: "Kullanıcının isteği ve gerekli sohbet bağlamı." } }, required: ["message"], additionalProperties: false } }] });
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
    return { audio: audio.toString("base64"), mimeType: wav ? "audio/wav" : "audio/mpeg", provider: "openai" };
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
    const rulesJson = body?.rules !== undefined ? JSON.stringify(normalizeModuleRules(body.rules)) : (m.rules_json || "[]");
    const archived = body?.archived !== undefined ? (body.archived ? 1 : 0) : (Number(m.archived) || 0);

    q("UPDATE dot_modules SET title=?, slug=?, icon=?, color=?, view_mode=?, theme_id=?, motion_preset=?, custom_style_json=?, rules_json=?, archived=?, updated=datetime('now') WHERE id=? AND agent_id=? AND owner_id=?")
      .run(title, slugifyMod(title), icon, color, viewMode, themeId, motionPreset, JSON.stringify(customStyle), rulesJson, archived, m.id, a.id, ownerUser.id);

    if (archived && hasTableName("dot_factory_audit")) {
      try {
        q("INSERT INTO dot_factory_audit(owner_id, agent_id, kind, summary) VALUES(?,?,?,?)")
          .run(ownerUser.id, a.id, "module_archived", clip(`Uygulama arşivlendi: ${title}`, 240));
      } catch {}
    }

    const home = await buildHomePayload(a);
    return { ok: true, home };
  });

  route("DELETE", "/api/dot-factory/mobile/:id/modules/:mid", async ({ req, user, params, url }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    need(hasTableName("dot_modules"), 404, "Uygulama bulunamadı.");
    ensureModuleColumns();
    const mid = String(params.mid || "");
    const m = q("SELECT * FROM dot_modules WHERE id=? AND agent_id=? AND owner_id=?").get(mid, a.id, ownerUser.id);
    need(m, 404, "Uygulama bulunamadı.");

    if (hasTableName("dot_records")) {
      q("DELETE FROM dot_records WHERE module_id=? AND agent_id=? AND owner_id=?").run(m.id, a.id, ownerUser.id);
    }
    q("DELETE FROM dot_modules WHERE id=? AND agent_id=? AND owner_id=?").run(m.id, a.id, ownerUser.id);

    if (hasTableName("dot_factory_audit")) {
      try {
        q("INSERT INTO dot_factory_audit(owner_id, agent_id, kind, summary) VALUES(?,?,?,?)")
          .run(ownerUser.id, a.id, "module_deleted", clip(`Uygulama kaldırıldı: ${m.title}`, 240));
      } catch {}
    }

    const home = await buildHomePayload(a);
    return { ok: true, removedId: m.id, removedTitle: m.title, home };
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
    if (body?.wallpaper !== undefined || body?.platformStyle !== undefined || body?.surfaceTheme !== undefined || body?.assistantTheme !== undefined) {
      ensureModuleColumns();
      const prevUi = jparse(a.mobile_ui_json, {});
      const mergedUi = normalizeMobileUi({
        ...prevUi,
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

    if (url.searchParams.get("format") === "json") {
      return { ok: true, appId: appRow.id, title: appRow.label || appRow.title, status: appRow.status || "draft", html };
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
