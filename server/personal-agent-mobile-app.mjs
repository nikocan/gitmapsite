import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import {
  MOBILE_AI_MODELS,
  MOBILE_COLOR_PALETTES,
  MOBILE_RADAR_TOPICS,
  MOBILE_VOICE_STYLES,
  buildSectorRadarDigest,
  clipPlainText,
  fetchSectorRadarDigest,
  normalizeMobileUi,
  resolveMobileAiModel,
  resolveMobileColorPalette,
  resolveMobileRadarTopics,
  resolveMobileVoiceStyle,
  sanitizeVisualUrl,
} from "./a2ui-catalog.mjs";
import { mintGeminiLiveToken } from "./gemini-live.mjs";
import {
  agentAndroidPackageId,
  buildCapacitorMobileZip,
  buildIosMobileConfig,
  buildSignedAndroidApk,
  ensureApkSigningMaterial,
  generateAgentIconPng,
} from "./mobile-packager.mjs";

const clip = (v, max = 300) => String(v ?? "").trim().slice(0, max);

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
  const safeName = escHtml(clipPlainText(agent?.name || "Kişisel Asistan", 56) || "Kişisel Asistan");
  const safeRole = escHtml(clipPlainText(agent?.roleTitle || agent?.role_title || "Sesli Kişisel Yapay Zekâ Asistanı", 90));
  const initialTheme = ui.surfaceTheme === "light" ? "light" : "dark";
  const initialPalette = pal.id;
  const safeAvatarUrl = sanitizeVisualUrl(agent?.avatarUrl || agent?.avatar_url || "");
  const initialThemeColor = initialTheme === "light" ? pal.lightBg : pal.darkBg;
  const logoHtml = safeAvatarUrl
    ? `<img src="${escHtml(safeAvatarUrl)}" alt="" class="logo-img">`
    : renderAgentLogoSvg({
        emblem: ui.emblem || "orb",
        accent: pal.accent,
        accent2: pal.accent2,
        accent3: pal.accent3,
        uid: "aglogo",
      });

  const activeAiModel = resolveMobileAiModel(ui.aiModel);
  const bootstrap = safeJsonForHtml({
    agentId: String(agent?.id || ""),
    agentName: clipPlainText(agent?.name || "Kişisel Asistan", 56),
    roleTitle: clipPlainText(agent?.roleTitle || agent?.role_title || "", 90),
    surfaceTheme: initialTheme,
    colorPalette: initialPalette,
    aiModel: activeAiModel.id,
    templateId: ui.templateId,
    templateName: ui.templateName,
    emblem: ui.emblem || "orb",
    showOrb: ui.showOrb !== false,
    greeting: ui.greeting || `${clipPlainText(agent?.name || "Asistan", 36)} dinliyor. Nasıl yardımcı olayım?`,
    apiBase: String(apiBase || "").replace(/\/$/, ""),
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
    aiModels: MOBILE_AI_MODELS.map((m) => ({
      id: m.id,
      name: m.name,
      shortName: m.shortName,
      provider: m.provider,
      badge: m.badge,
      summary: m.tagline || m.summary || "",
    })),
    radarTopics: resolveMobileRadarTopics(ui.radarTopics, agent),
    radarTopicsCatalog: MOBILE_RADAR_TOPICS.map((t) => ({ id: t.id, label: t.label })),
    voiceStyle: resolveMobileVoiceStyle(ui.voiceStyle || agent?.voiceStyle || agent?.voice_style).id,
    voiceStyles: MOBILE_VOICE_STYLES.map((v) => ({ id: v.id, label: v.label, voiceName: v.voiceName, desc: v.desc })),
    quickPrompts: (ui.quickActions || []).slice(0, 4).map((qa) => ({
      label: clipPlainText(qa.label, 28),
      command: clipPlainText(qa.command, 160),
    })),
    home: initialData || null,
  });

  return `<!DOCTYPE html>
<html lang="tr" data-theme="${initialTheme}" data-palette="${escHtml(initialPalette)}" data-template="${escHtml(ui.templateId)}">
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
    --app-h:100vh;
    --safe-t:env(safe-area-inset-top,0px);
    --safe-b:env(safe-area-inset-bottom,0px);
    --safe-l:env(safe-area-inset-left,0px);
    --safe-r:env(safe-area-inset-right,0px);
    --gem-ease:cubic-bezier(0.22,1,0.36,1);
    --target-size:40px;

    /* Default vivid palette: okyanus (Electric Cyan + Cobalt + Warm Coral) */
    --bg:#061120;
    --bg-deep:#030913;
    --surf:rgba(14,27,48,0.78);
    --surf-solid:#0F1E36;
    --surf2:rgba(22,40,69,0.82);
    --surf3:rgba(32,56,94,0.88);
    --ink:#F4F8FF;
    --mut:#B6C8E2;
    --mut2:#7E97B8;
    --line:rgba(148,205,255,0.16);
    --line-strong:rgba(125,211,252,0.32);
    --blue:#22D3EE;
    --blue2:#3B82F6;
    --accent3:#FF6B4A;
    --blue-ink:#041524;
    --blue-tint:rgba(34,211,238,0.16);
    --accent3-tint:rgba(255,107,74,0.18);
    --green:#34D399;
    --green-tint:rgba(52,211,153,0.17);
    --amber:#FBBF24;
    --amber-tint:rgba(251,191,36,0.18);
    --danger:#FB7185;
    --glow-a:rgba(37,99,235,0.42);
    --glow-b:rgba(6,182,212,0.34);
    --glow-c:rgba(255,107,74,0.22);
    --hero-bg:linear-gradient(140deg,rgba(37,99,235,0.28) 0%,rgba(6,182,212,0.18) 54%,rgba(255,107,74,0.16) 100%);
    --pri-grad:linear-gradient(135deg,#06B6D4 0%,#2563EB 100%);
    --pri-grad-ink:#FFFFFF;
    --shadow:0 16px 40px rgba(2,8,20,0.48);
    --card-shadow:0 10px 30px rgba(2,10,24,0.34),inset 0 1px 0 rgba(255,255,255,0.10);
  }

  /* Palette: gunes (Solar Amber + Tangerine + Coral Rose) */
  html[data-palette="gunes"]{
    --bg:#150E08;
    --bg-deep:#0C0704;
    --surf:rgba(38,25,15,0.82);
    --surf-solid:#271A10;
    --surf2:rgba(54,35,21,0.86);
    --surf3:rgba(72,46,27,0.92);
    --ink:#FFF8F0;
    --mut:#E5C6A8;
    --mut2:#AD8B6C;
    --line:rgba(251,191,36,0.18);
    --line-strong:rgba(251,146,60,0.36);
    --blue:#FBBF24;
    --blue2:#F97316;
    --accent3:#FB7185;
    --blue-ink:#241103;
    --blue-tint:rgba(251,191,36,0.18);
    --accent3-tint:rgba(251,113,133,0.18);
    --glow-a:rgba(249,115,22,0.38);
    --glow-b:rgba(245,158,11,0.30);
    --glow-c:rgba(251,113,133,0.24);
    --hero-bg:linear-gradient(140deg,rgba(245,158,11,0.28) 0%,rgba(249,115,22,0.20) 56%,rgba(251,113,133,0.18) 100%);
    --pri-grad:linear-gradient(135deg,#F59E0B 0%,#EA580C 100%);
    --pri-grad-ink:#FFFFFF;
  }

  /* Palette: zumrut (Vivid Emerald + Electric Teal + Warm Gold) */
  html[data-palette="zumrut"]{
    --bg:#051411;
    --bg-deep:#030B09;
    --surf:rgba(12,35,30,0.80);
    --surf-solid:#0D241F;
    --surf2:rgba(18,50,43,0.84);
    --surf3:rgba(25,68,58,0.90);
    --ink:#EFFDF7;
    --mut:#A9D6C6;
    --mut2:#71A493;
    --line:rgba(52,211,153,0.18);
    --line-strong:rgba(52,211,153,0.36);
    --blue:#34D399;
    --blue2:#0EA5E9;
    --accent3:#FBBF24;
    --blue-ink:#032219;
    --blue-tint:rgba(52,211,153,0.18);
    --accent3-tint:rgba(251,191,36,0.18);
    --glow-a:rgba(16,185,129,0.36);
    --glow-b:rgba(14,165,233,0.30);
    --glow-c:rgba(245,158,11,0.20);
    --hero-bg:linear-gradient(140deg,rgba(16,185,129,0.26) 0%,rgba(14,165,233,0.18) 56%,rgba(251,191,36,0.15) 100%);
    --pri-grad:linear-gradient(135deg,#10B981 0%,#0284C7 100%);
    --pri-grad-ink:#FFFFFF;
  }

  /* Palette: kuzey (Luminous Sky + Aqua Mint + Cobalt) */
  html[data-palette="kuzey"]{
    --bg:#07101F;
    --bg-deep:#040812;
    --surf:rgba(15,28,50,0.80);
    --surf-solid:#101E36;
    --surf2:rgba(23,41,72,0.84);
    --surf3:rgba(32,57,98,0.90);
    --ink:#F2F8FF;
    --mut:#B5CBE6;
    --mut2:#7D98BA;
    --line:rgba(56,189,248,0.18);
    --line-strong:rgba(45,212,191,0.36);
    --blue:#38BDF8;
    --blue2:#14B8A6;
    --accent3:#60A5FA;
    --blue-ink:#041A2C;
    --blue-tint:rgba(56,189,248,0.18);
    --accent3-tint:rgba(20,184,166,0.18);
    --glow-a:rgba(56,189,248,0.36);
    --glow-b:rgba(20,184,166,0.30);
    --glow-c:rgba(59,130,246,0.24);
    --hero-bg:linear-gradient(140deg,rgba(56,189,248,0.26) 0%,rgba(20,184,166,0.20) 56%,rgba(59,130,246,0.18) 100%);
    --pri-grad:linear-gradient(135deg,#0EA5E9 0%,#0D9488 100%);
    --pri-grad-ink:#FFFFFF;
  }

  /* Palette: mercan (Coral Crimson + Sunset Orange + Electric Cyan) */
  html[data-palette="mercan"]{
    --bg:#170A10;
    --bg-deep:#0E0509;
    --surf:rgba(40,18,28,0.82);
    --surf-solid:#29121C;
    --surf2:rgba(57,25,39,0.86);
    --surf3:rgba(76,34,52,0.92);
    --ink:#FFF4F7;
    --mut:#E6BCC9;
    --mut2:#AF7E90;
    --line:rgba(251,113,133,0.20);
    --line-strong:rgba(251,146,60,0.38);
    --blue:#FB7185;
    --blue2:#FB923C;
    --accent3:#22D3EE;
    --blue-ink:#2B0610;
    --blue-tint:rgba(251,113,133,0.18);
    --accent3-tint:rgba(34,211,238,0.18);
    --glow-a:rgba(244,63,94,0.38);
    --glow-b:rgba(251,146,60,0.30);
    --glow-c:rgba(6,182,212,0.22);
    --hero-bg:linear-gradient(140deg,rgba(244,63,94,0.28) 0%,rgba(251,146,60,0.20) 56%,rgba(6,182,212,0.16) 100%);
    --pri-grad:linear-gradient(135deg,#F43F5E 0%,#F97316 100%);
    --pri-grad-ink:#FFFFFF;
  }

  /* Palette: gunduz (Dark mode fallback when toggled to dark) */
  html[data-palette="gunduz"]{
    --bg:#091526;
    --bg-deep:#050C17;
    --surf:rgba(16,33,58,0.80);
    --surf-solid:#11233D;
    --surf2:rgba(24,47,81,0.86);
    --surf3:rgba(33,63,107,0.92);
    --ink:#F4F9FF;
    --mut:#B6CCE5;
    --mut2:#7D98BA;
    --line:rgba(56,189,248,0.18);
    --line-strong:rgba(56,189,248,0.34);
    --blue:#38BDF8;
    --blue2:#10B981;
    --accent3:#FB923C;
    --blue-ink:#041A2C;
    --blue-tint:rgba(56,189,248,0.18);
    --accent3-tint:rgba(251,146,60,0.18);
    --glow-a:rgba(2,132,199,0.36);
    --glow-b:rgba(5,150,105,0.28);
    --glow-c:rgba(234,88,12,0.20);
    --hero-bg:linear-gradient(140deg,rgba(2,132,199,0.26) 0%,rgba(5,150,105,0.18) 58%,rgba(234,88,12,0.14) 100%);
    --pri-grad:linear-gradient(135deg,#0284C7 0%,#059669 100%);
    --pri-grad-ink:#FFFFFF;
  }

  /* ==================== Light Theme Overrides (Vibrant Daylight Surfaces) ==================== */
  html[data-theme="light"]{
    color-scheme:light;
    --bg:#F2F7FF;
    --bg-deep:#E6EFFD;
    --surf:rgba(255,255,255,0.88);
    --surf-solid:#FFFFFF;
    --surf2:#EDF4FF;
    --surf3:#DFEAFC;
    --ink:#0C1B33;
    --mut:#3D5270;
    --mut2:#617796;
    --line:rgba(15,40,80,0.10);
    --line-strong:rgba(2,132,199,0.28);
    --blue:#0369A1;
    --blue2:#1D4ED8;
    --accent3:#EA580C;
    --blue-ink:#FFFFFF;
    --blue-tint:rgba(3,105,161,0.11);
    --accent3-tint:rgba(234,88,12,0.12);
    --green:#047857;
    --green-tint:rgba(4,120,87,0.12);
    --amber:#B45309;
    --amber-tint:rgba(180,83,9,0.12);
    --danger:#BE123C;
    --glow-a:rgba(37,99,235,0.18);
    --glow-b:rgba(6,182,212,0.20);
    --glow-c:rgba(255,107,74,0.16);
    --hero-bg:linear-gradient(140deg,rgba(37,99,235,0.13) 0%,rgba(6,182,212,0.14) 55%,rgba(255,107,74,0.11) 100%);
    --pri-grad:linear-gradient(135deg,#0284C7 0%,#2563EB 100%);
    --pri-grad-ink:#FFFFFF;
    --shadow:0 14px 36px rgba(15,35,70,0.12);
    --card-shadow:0 8px 24px rgba(15,35,70,0.07),inset 0 1px 0 rgba(255,255,255,0.92);
  }
  html[data-theme="light"][data-palette="gunes"]{
    --bg:#FFF8F0;
    --bg-deep:#FDEEDB;
    --surf2:#FFF0DE;
    --surf3:#FDE2C4;
    --ink:#261407;
    --mut:#6E4526;
    --mut2:#916545;
    --blue:#C2410C;
    --blue2:#D97706;
    --accent3:#E11D48;
    --blue-tint:rgba(194,65,12,0.11);
    --glow-a:rgba(245,158,11,0.22);
    --glow-b:rgba(249,115,22,0.18);
    --glow-c:rgba(251,113,133,0.16);
    --hero-bg:linear-gradient(140deg,rgba(245,158,11,0.16) 0%,rgba(249,115,22,0.13) 56%,rgba(251,113,133,0.11) 100%);
    --pri-grad:linear-gradient(135deg,#D97706 0%,#EA580C 100%);
  }
  html[data-theme="light"][data-palette="zumrut"]{
    --bg:#F0FBF6;
    --bg-deep:#DFF5EB;
    --surf2:#E4F7EE;
    --surf3:#D0EFE1;
    --ink:#06241B;
    --mut:#2C5E4E;
    --mut2:#4D7E6E;
    --blue:#047857;
    --blue2:#0284C7;
    --accent3:#D97706;
    --blue-tint:rgba(4,120,87,0.11);
    --glow-a:rgba(16,185,129,0.20);
    --glow-b:rgba(14,165,233,0.18);
    --glow-c:rgba(245,158,11,0.14);
    --hero-bg:linear-gradient(140deg,rgba(16,185,129,0.15) 0%,rgba(14,165,233,0.12) 56%,rgba(245,158,11,0.10) 100%);
    --pri-grad:linear-gradient(135deg,#059669 0%,#0284C7 100%);
  }
  html[data-theme="light"][data-palette="kuzey"]{
    --bg:#F1F9FF;
    --bg-deep:#E1F1FE;
    --surf2:#E6F4FF;
    --surf3:#D4ECFE;
    --ink:#0B1E36;
    --mut:#375575;
    --mut2:#5A7898;
    --blue:#0284C7;
    --blue2:#0D9488;
    --accent3:#2563EB;
    --blue-tint:rgba(2,132,199,0.11);
    --glow-a:rgba(56,189,248,0.22);
    --glow-b:rgba(20,184,166,0.18);
    --glow-c:rgba(59,130,246,0.14);
    --hero-bg:linear-gradient(140deg,rgba(56,189,248,0.16) 0%,rgba(20,184,166,0.14) 56%,rgba(59,130,246,0.10) 100%);
    --pri-grad:linear-gradient(135deg,#0284C7 0%,#0D9488 100%);
  }
  html[data-theme="light"][data-palette="mercan"]{
    --bg:#FFF4F6;
    --bg-deep:#FDE4E9;
    --surf2:#FFE9EE;
    --surf3:#FCD7E0;
    --ink:#2B0A16;
    --mut:#6E3348;
    --mut2:#91566A;
    --blue:#BE123C;
    --blue2:#EA580C;
    --accent3:#0891B2;
    --blue-tint:rgba(190,18,60,0.11);
    --glow-a:rgba(244,63,94,0.18);
    --glow-b:rgba(251,146,60,0.18);
    --glow-c:rgba(6,182,212,0.14);
    --hero-bg:linear-gradient(140deg,rgba(244,63,94,0.15) 0%,rgba(251,146,60,0.13) 56%,rgba(6,182,212,0.11) 100%);
    --pri-grad:linear-gradient(135deg,#E11D48 0%,#EA580C 100%);
  }
  html[data-theme="light"][data-palette="gunduz"]{
    --bg:#F4F9FF;
    --bg-deep:#E6F0FD;
    --surf2:#EBF4FF;
    --surf3:#DCEBFE;
    --ink:#0A1D37;
    --mut:#3A5373;
    --mut2:#5C7696;
    --blue:#0369A1;
    --blue2:#047857;
    --accent3:#C2410C;
    --blue-tint:rgba(3,105,161,0.11);
    --glow-a:rgba(2,132,199,0.18);
    --glow-b:rgba(5,150,105,0.16);
    --glow-c:rgba(234,88,12,0.12);
    --hero-bg:linear-gradient(140deg,rgba(2,132,199,0.14) 0%,rgba(5,150,105,0.13) 58%,rgba(234,88,12,0.09) 100%);
    --pri-grad:linear-gradient(135deg,#0284C7 0%,#059669 100%);
  }

  @media (pointer:coarse){
    :root{--target-size:44px}
  }

  *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
  html,body{
    margin:0;padding:0;height:100%;overflow:hidden;
    background:var(--bg-deep);color:var(--ink);
    font-family:"Plus Jakarta Sans","Inter","Google Sans",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
    font-size:15px;line-height:1.45;overflow-wrap:break-word;
    -webkit-font-smoothing:antialiased;
  }

  /* Atmospheric Layered Mobile Shell */
  .app{
    position:relative;display:flex;flex-direction:column;
    width:100%;max-width:520px;height:var(--app-h);margin:0 auto;
    background:var(--bg);overflow:hidden;isolation:isolate;
  }
  @media (min-width:560px){
    body{display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 20% 15%,var(--glow-a),transparent 52%),radial-gradient(circle at 82% 85%,var(--glow-b),transparent 52%),var(--bg-deep)}
    .app{height:min(var(--app-h),920px);border-radius:30px;border:1px solid var(--line-strong);box-shadow:var(--shadow)}
  }
  .app::before{
    content:"";position:absolute;inset:0;z-index:0;pointer-events:none;
    background:
      radial-gradient(115% 68% at 10% -6%,var(--glow-a) 0%,transparent 58%),
      radial-gradient(95% 62% at 96% 12%,var(--glow-b) 0%,transparent 56%),
      radial-gradient(90% 58% at 78% 96%,var(--glow-c) 0%,transparent 58%),
      linear-gradient(180deg,transparent 0%,rgba(0,0,0,0.06) 100%);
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
    box-shadow:0 8px 22px -6px var(--glow-a),0 0 0 1px rgba(255,255,255,0.18);
  }
  .spark svg,.spark .logo-img{width:100%;height:100%;display:block;object-fit:cover;border-radius:14px}
  .brand-txt{min-width:0;flex:1}
  .brand-row{display:flex;align-items:center;gap:6px;min-width:0}
  .brand-row h1{
    margin:0;font-size:16px;font-weight:750;letter-spacing:-0.02em;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  }
  .live-pill{
    display:inline-flex;align-items:center;gap:4px;flex:none;
    padding:2px 7px;border-radius:999px;font-size:10.5px;font-weight:700;
    background:var(--green-tint);color:var(--green);letter-spacing:0.01em;
  }
  .live-dot{width:6px;height:6px;border-radius:999px;background:var(--green);box-shadow:0 0 8px var(--green);flex:none}
  .brand-sub{font-size:12px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px}

  .top-actions{display:flex;align-items:center;gap:6px;flex:none}
  .ico-btn{
    width:var(--target-size);height:var(--target-size);min-width:38px;min-height:38px;
    border-radius:13px;border:1px solid var(--line);
    background:var(--surf2);color:var(--ink);
    display:grid;place-items:center;cursor:pointer;flex:none;
    transition:transform .16s var(--gem-ease),border-color .2s,background .2s;
  }
  .ico-btn:hover,.ico-btn:focus-visible{border-color:var(--line-strong);outline:none;transform:translateY(-1px)}
  .ico-btn:active{transform:scale(0.95)}
  .pal-dot{
    width:18px;height:18px;border-radius:999px;display:block;
    background:var(--pri-grad);box-shadow:0 0 0 2px rgba(255,255,255,0.28);
  }

  /* Segmented Tab Bar */
  .seg{
    width:100%;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));
    align-items:center;background:var(--surf2);
    border:1px solid var(--line);border-radius:16px;padding:3px;gap:3px;
  }
  .seg button{
    border:0;background:transparent;color:var(--mut);
    font:650 12.5px/1 inherit;padding:8px 8px;min-height:38px;
    border-radius:13px;cursor:pointer;
    display:inline-flex;align-items:center;justify-content:center;gap:5px;
    transition:background .22s var(--gem-ease),color .22s var(--gem-ease),box-shadow .22s var(--gem-ease);
    min-width:0;
  }
  .seg button svg{width:14px;height:14px;flex:none;opacity:0.86}
  .seg button.on{
    background:var(--pri-grad);color:var(--pri-grad-ink);
    box-shadow:0 6px 18px -6px var(--glow-a);
  }
  .seg button.on svg{opacity:1}
  .pill-badge{
    font-size:10.5px;font-weight:800;padding:2px 6px;border-radius:999px;
    background:var(--accent3);color:#FFFFFF;line-height:1.1;
  }
  .seg button.on .pill-badge{background:rgba(255,255,255,0.24);color:#FFFFFF}

  /* Swipeable Main Views */
  .pager{position:relative;flex:1;min-height:0;overflow:hidden}
  .track{display:flex;width:300%;height:100%;transition:transform .34s var(--gem-ease);will-change:transform}
  .pane{
    width:33.3333%;height:100%;overflow-y:auto;overflow-x:hidden;
    overscroll-behavior-y:contain;
    padding:14px max(14px,var(--safe-r)) calc(122px + var(--safe-b)) max(14px,var(--safe-l));
    scroll-padding-bottom:calc(126px + var(--safe-b));
    display:flex;flex-direction:column;gap:13px;-webkit-overflow-scrolling:touch;
  }
  .app.is-live .pane{padding-bottom:calc(182px + var(--safe-b));scroll-padding-bottom:calc(186px + var(--safe-b))}
  .ptr-bar{flex:none;display:flex;align-items:center;justify-content:center;gap:6px;height:0;overflow:hidden;color:var(--mut);font-size:12.5px;transition:height .22s var(--gem-ease)}
  .ptr-bar.open{height:34px}

  /* Characterful Hero Spotlight Stage */
  .hero{
    flex:none;position:relative;overflow:hidden;
    padding:16px 16px 14px;border-radius:24px;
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
    font-size:11px;font-weight:700;letter-spacing:0.03em;text-transform:uppercase;
    color:var(--blue);margin-bottom:6px;
  }
  .hero h2{
    margin:0 0 6px;font-size:clamp(20px,5.6vw,24px);font-weight:750;
    letter-spacing:-0.025em;line-height:1.18;text-wrap:balance;
  }
  .hero p{margin:0;color:var(--mut);font-size:13.5px;line-height:1.45;text-wrap:pretty}

  /* Interactive Luminous Voice Orb inside Hero */
  .hero-orb{
    width:54px;height:54px;border-radius:18px;border:1px solid rgba(255,255,255,0.28);
    background:var(--pri-grad);color:var(--pri-grad-ink);
    display:grid;place-items:center;cursor:pointer;flex:none;position:relative;
    box-shadow:0 12px 26px -8px var(--glow-a),inset 0 1px 1px rgba(255,255,255,0.42);
    transition:transform .2s var(--gem-ease),box-shadow .2s var(--gem-ease);
  }
  .hero-orb:active{transform:scale(0.94)}
  .hero-orb.speaking{animation:orbPulse 1.8s ease-in-out infinite}
  html[data-template="orb-ses"] .hero-orb{width:62px;height:62px;border-radius:999px}

  /* Live Pulse Strip inside Hero */
  .pulse-strip{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
  .pulse-stat{
    border:1px solid var(--line);background:rgba(255,255,255,0.05);
    border-radius:14px;padding:8px 10px;
    display:flex;flex-direction:column;gap:2px;text-align:left;
    color:inherit;font:inherit;cursor:pointer;min-width:0;
    transition:background .18s,border-color .18s,transform .16s var(--gem-ease);
  }
  html[data-theme="light"] .pulse-stat{background:rgba(255,255,255,0.72)}
  .pulse-stat:active{transform:scale(0.97)}
  .pulse-stat small{font-size:11px;font-weight:600;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .pulse-stat strong{font-size:15.5px;font-weight:750;font-variant-numeric:tabular-nums;color:var(--ink)}
  .pulse-stat.is-hot strong{color:var(--accent3)}
  .pulse-stat.is-good strong{color:var(--green)}

  /* Quick Action Chips & Saha 2-Col Action Deck */
  .chips{flex:none;display:flex;gap:8px;overflow-x:auto;padding:2px 0;scrollbar-width:none}
  .chips::-webkit-scrollbar{display:none}
  .chip{
    flex:none;border:1px solid var(--line);background:var(--surf);color:var(--ink);
    font:600 13px/1.2 inherit;padding:9px 13px 9px 10px;min-height:44px;
    border-radius:16px;cursor:pointer;white-space:nowrap;
    display:inline-flex;align-items:center;gap:8px;
    box-shadow:var(--card-shadow);
    transition:transform .16s var(--gem-ease),border-color .2s,background .2s;
  }
  .chip:hover{border-color:var(--line-strong)}
  .chip:active{transform:scale(0.97)}
  .chip-ico{
    width:26px;height:26px;border-radius:9px;flex:none;
    display:grid;place-items:center;
    background:var(--blue-tint);color:var(--blue);
  }
  .chip[data-tone="warm"] .chip-ico{background:var(--accent3-tint);color:var(--accent3)}
  .chip[data-tone="good"] .chip-ico{background:var(--green-tint);color:var(--green)}
  .chip[data-tone="amber"] .chip-ico{background:var(--amber-tint);color:var(--amber)}

  /* Template specialization: Saha & Hızlı İşlem uses bold thumb-ready 2-column action tiles */
  html[data-template="saha-hizli"] .chips{
    display:grid;grid-template-columns:repeat(2,minmax(0,1fr));
    overflow-x:visible;gap:9px;
  }
  html[data-template="saha-hizli"] .chip{
    white-space:normal;text-align:left;align-items:center;
    padding:11px 12px;min-height:54px;border-radius:18px;
    background:linear-gradient(155deg,var(--surf2) 0%,var(--surf) 100%);
  }
  html[data-template="saha-hizli"] .chip:last-child:nth-child(odd){grid-column:1 / -1}
  html[data-template="saha-hizli"] .chip-ico{width:32px;height:32px;border-radius:11px}

  /* Cards (Frosted Depth, Symmetric KPIs, Zero Side Borders) */
  .card{
    flex:none;background:var(--surf);
    backdrop-filter:blur(16px) saturate(135%);
    -webkit-backdrop-filter:blur(16px) saturate(135%);
    border:1px solid var(--line);border-radius:22px;padding:15px 16px;
    display:flex;flex-direction:column;gap:12px;
    box-shadow:var(--card-shadow);
    animation:gemEnter .36s var(--gem-ease) both;
  }
  .card-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
  .card-head h3{margin:0;font-size:15px;font-weight:700;letter-spacing:-0.015em;text-wrap:balance;min-width:0;flex:1}
  .tag{
    font-size:11.5px;font-weight:700;padding:4px 10px;border-radius:999px;
    background:var(--surf2);color:var(--mut);border:1px solid var(--line);
    display:inline-flex;align-items:center;gap:5px;flex:none;
  }
  .tag::before{content:"";width:6px;height:6px;border-radius:999px;background:currentColor;opacity:0.85}
  .tag.blue{background:var(--blue-tint);color:var(--blue);border-color:transparent}
  .tag.green{background:var(--green-tint);color:var(--green);border-color:transparent}
  .tag.warm{background:var(--accent3-tint);color:var(--accent3);border-color:transparent}
  .prose{margin:0;font-size:14px;line-height:1.58;color:var(--mut);text-wrap:pretty}

  /* Symmetric Auto-Fit KPI Row (No Empty Gap for 2 KPIs!) */
  .kpi-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(104px,1fr));gap:9px}
  .kpi{
    background:var(--surf2);border:1px solid var(--line);border-radius:16px;
    padding:11px 13px;display:flex;flex-direction:column;gap:3px;min-width:0;
  }
  .kpi small{font-size:11.5px;font-weight:600;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .kpi strong{font-size:20px;font-weight:750;letter-spacing:-0.02em;font-variant-numeric:tabular-nums;color:var(--ink)}
  .kpi.is-accent strong{color:var(--blue)}
  .kpi.is-warm strong{color:var(--accent3)}

  /* Gmail-style Mail Rows with Swipe Gestures */
  .gm-list{flex:none;display:flex;flex-direction:column;gap:9px}
  .gm-swipe{flex:none;position:relative;border-radius:18px;overflow:hidden;touch-action:pan-y}
  .gm-bg{position:absolute;inset:0;display:flex;align-items:center;justify-content:space-between;padding:0 18px;font-size:13px;font-weight:700;pointer-events:none;background:var(--surf2)}
  .gm-bg .act-r{color:var(--blue)}
  .gm-bg .act-l{color:var(--green)}
  .gm-row{
    position:relative;z-index:2;background:var(--surf-solid);border:1px solid var(--line);
    border-radius:18px;padding:12px 13px;display:flex;align-items:flex-start;gap:12px;
    cursor:pointer;transition:transform .26s var(--gem-ease),background .2s;user-select:none;
  }
  .gm-row.is-unread{background:color-mix(in oklab,var(--surf-solid) 86%,var(--blue) 14%);border-color:var(--line-strong)}
  .gm-avatar{
    width:42px;height:42px;border-radius:14px;display:grid;place-items:center;
    font-weight:800;font-size:15px;color:#0B1220;flex:none;
    box-shadow:0 6px 14px -6px rgba(0,0,0,0.35);
  }
  .gm-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
  .gm-top{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .gm-sender{font-size:14px;font-weight:550;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .gm-row.is-unread .gm-sender{font-weight:750}
  .gm-time{font-size:11.5px;color:var(--mut);flex:none}
  .gm-subj{font-size:13.5px;font-weight:550;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .gm-row.is-unread .gm-subj{font-weight:750}
  .gm-snip{font-size:12.5px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .gm-star{width:40px;height:40px;border-radius:12px;border:0;background:transparent;color:var(--mut2);display:grid;place-items:center;cursor:pointer;flex:none;font-size:18px}
  .gm-star.on{color:var(--amber)}

  .card-foot{display:flex;gap:8px;flex-wrap:wrap}
  .btn-pill{
    min-height:42px;padding:10px 16px;border-radius:999px;border:1px solid var(--line);
    background:var(--surf2);color:var(--ink);font:650 13.5px/1 inherit;
    cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;
    transition:transform .16s var(--gem-ease),background .2s,box-shadow .2s;
  }
  .btn-pill:active{transform:scale(0.97)}
  .btn-pill.pri{background:var(--pri-grad);color:var(--pri-grad-ink);border-color:transparent;box-shadow:0 8px 20px -8px var(--glow-a)}
  .btn-pill.good{background:var(--green-tint);color:var(--green);border-color:transparent}

  /* Filter Pills */
  .filters{display:flex;gap:8px;flex-wrap:wrap}
  .flt{
    border:1px solid var(--line);background:var(--surf);color:var(--mut);
    padding:8px 14px;min-height:40px;border-radius:999px;font:650 13px/1 inherit;cursor:pointer;
    transition:background .18s,color .18s;
  }
  .flt.on{background:var(--pri-grad);color:var(--pri-grad-ink);border-color:transparent;box-shadow:0 6px 16px -6px var(--glow-a)}

  /* Activity Items */
  .act-item{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 12px;border-radius:16px;background:var(--surf2);border:1px solid var(--line)}
  .act-item b{display:block;font-size:13.5px;font-weight:650;color:var(--ink)}
  .act-item small{display:block;font-size:12px;color:var(--mut)}

  /* Bottom Floating Voice & Type Dock */
  .dock{
    position:absolute;left:0;right:0;bottom:0;
    padding:10px max(12px,var(--safe-r)) max(12px,var(--safe-b)) max(12px,var(--safe-l));
    background:linear-gradient(180deg,transparent 0%,var(--bg) 34%);
    z-index:30;display:flex;flex-direction:column;gap:8px;
  }
  .live-bar{
    display:none;align-items:center;justify-content:space-between;gap:10px;
    padding:10px 12px;border-radius:20px;
    background:var(--surf-solid);border:1px solid var(--line-strong);
    box-shadow:var(--shadow);animation:gemEnter .25s var(--gem-ease) both;
  }
  .live-bar.on{display:flex}
  .wave{display:flex;align-items:center;gap:3px;height:22px;flex:none}
  .wave span{width:3.5px;height:8px;border-radius:4px;background:var(--blue);animation:waveDance 1s ease-in-out infinite}
  .wave span:nth-child(2){animation-delay:.14s;height:16px;background:var(--blue2)}
  .wave span:nth-child(3){animation-delay:.28s;height:21px;background:var(--accent3)}
  .wave span:nth-child(4){animation-delay:.42s;height:13px;background:var(--green)}
  .live-txt{flex:1;min-width:0;font-size:13px;font-weight:550;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

  .pill-composer{
    display:flex;align-items:center;gap:6px;padding:6px 7px;border-radius:28px;
    background:var(--surf-solid);border:1px solid var(--line-strong);
    box-shadow:var(--shadow);
  }
  .pill-composer:focus-within{border-color:var(--blue);box-shadow:0 0 0 3px var(--blue-tint),var(--shadow)}
  .pill-composer input{
    flex:1;min-width:0;border:0;background:transparent;color:var(--ink);
    font:450 16px/1.3 inherit;padding:8px 4px;outline:none;min-height:44px;
  }
  .pill-composer input::placeholder{color:var(--mut2)}
  .c-btn{
    width:44px;height:44px;border-radius:999px;border:0;
    background:transparent;color:var(--mut);
    display:grid;place-items:center;cursor:pointer;flex:none;
    transition:transform .16s var(--gem-ease),background .2s,color .2s;
  }
  .c-btn:active{transform:scale(0.94)}
  .c-btn:hover{background:var(--surf3);color:var(--ink)}
  .c-btn.live{background:var(--pri-grad);color:var(--pri-grad-ink);box-shadow:0 8px 20px -6px var(--glow-a)}
  .c-btn.live.on{box-shadow:0 0 0 4px var(--blue-tint),0 10px 24px -6px var(--glow-a)}
  .c-btn.send{background:var(--pri-grad);color:var(--pri-grad-ink)}

  /* Slide-up Bottom Sheet */
  .sheet-bg{position:fixed;inset:0;background:rgba(2,8,20,0.62);backdrop-filter:blur(6px);z-index:50;display:none;align-items:flex-end;justify-content:center}
  .sheet-bg.on{display:flex}
  .sheet{
    width:100%;max-width:520px;max-height:84vh;background:var(--surf-solid);
    border-radius:28px 28px 0 0;border-top:1px solid var(--line-strong);
    padding:10px 18px max(22px,var(--safe-b));
    display:flex;flex-direction:column;gap:12px;overflow-y:auto;
    animation:sheetUp .32s var(--gem-ease) both;touch-action:pan-y;
  }
  .grab{width:40px;height:4px;border-radius:999px;background:var(--mut2);opacity:0.45;margin:2px auto 6px;flex:none}
  .sheet h3{margin:0;font-size:18px;font-weight:700;line-height:1.3;text-wrap:balance}
  .sheet-meta{font-size:13px;color:var(--mut)}
  .sheet-body{font-size:14.5px;line-height:1.62;color:var(--ink);white-space:pre-wrap;text-wrap:pretty}

  .toast{
    position:fixed;left:50%;bottom:calc(138px + var(--safe-b));transform:translateX(-50%);
    background:var(--surf-solid);color:var(--ink);border:1px solid var(--line-strong);
    padding:10px 16px;border-radius:999px;font-size:13px;font-weight:600;
    box-shadow:var(--shadow);z-index:70;display:none;max-width:90%;text-align:center;
  }
  .toast.on{display:block;animation:gemEnter .22s var(--gem-ease) both}

  /* Güven & Yetki Pasaportu + Çoklu Model Seçici */
  .card.passport-card{
    background:radial-gradient(130% 95% at 100% 0%,var(--green-tint),transparent 58%),var(--surf-solid);
  }
  .card.passport-card .kpi-row{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
  .card.passport-card .kpi{padding:10px 9px}
  .card.passport-card .kpi small{font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .card.passport-card .kpi strong{font-size:19px}
  .lock-strip{display:flex;flex-wrap:wrap;gap:6px}
  .lock-pill{
    display:inline-flex;align-items:center;gap:5px;
    padding:5px 10px;border-radius:999px;
    background:var(--green-tint);color:var(--green);
    border:1px solid color-mix(in oklab,var(--green) 28%,transparent);
    font-size:11.5px;font-weight:650;line-height:1.25;
  }
  .lock-pill svg{width:12px;height:12px;flex:none}
  .perm-list{display:flex;flex-direction:column;gap:8px}
  .perm-row{
    display:flex;align-items:center;justify-content:space-between;gap:10px;
    padding:10px 12px;border-radius:14px;
    background:var(--surf2);border:1px solid var(--line);
  }
  .perm-copy{min-width:0;flex:1}
  .perm-copy b{display:block;font-size:13px;font-weight:650;color:var(--ink);line-height:1.3}
  .perm-copy small{display:block;font-size:11.5px;color:var(--mut);line-height:1.35;margin-top:2px}
  .sw-btn{
    min-width:48px;min-height:44px;padding:0;border:0;background:transparent;
    display:inline-flex;align-items:center;justify-content:flex-end;cursor:pointer;flex:none;
  }
  .sw-btn:focus-visible .sw-track{outline:2px solid var(--blue);outline-offset:2px}
  .sw-track{
    width:44px;height:26px;border-radius:999px;position:relative;display:block;
    background:var(--surf3);border:1px solid var(--line-strong);
    transition:background .2s var(--gem-ease),border-color .2s;
  }
  .sw-thumb{
    position:absolute;top:2px;left:2px;width:20px;height:20px;border-radius:50%;
    background:var(--mut);box-shadow:0 2px 6px rgba(0,0,0,0.28);
    transition:transform .2s var(--gem-ease),background .2s;
  }
  .sw-btn[aria-checked="true"] .sw-track{background:var(--pri-grad);border-color:transparent}
  .sw-btn[aria-checked="true"] .sw-thumb{transform:translateX(18px);background:var(--pri-grad-ink)}
  .model-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  .model-btn{
    display:flex;flex-direction:column;align-items:flex-start;gap:4px;text-align:left;
    padding:11px 12px;min-height:44px;border-radius:15px;
    border:1px solid var(--line);background:var(--surf2);color:var(--ink);
    cursor:pointer;font:inherit;
    transition:border-color .18s,background .18s,transform .14s var(--gem-ease),box-shadow .2s;
  }
  .model-btn:active{transform:scale(0.98)}
  .model-btn.on{
    border-color:var(--blue);
    background:color-mix(in oklab,var(--surf2) 76%,var(--blue) 24%);
    box-shadow:0 8px 20px -10px var(--glow-a);
  }
  .model-btn-top{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:5px;width:100%}
  .model-btn b{font-size:12.5px;font-weight:700;line-height:1.25;color:var(--ink);white-space:nowrap}
  .model-btn small{font-size:11px;color:var(--mut);line-height:1.35}
  .model-tag{
    font-size:10px;font-weight:700;padding:2px 7px;border-radius:999px;
    background:var(--surf3);color:var(--mut);white-space:nowrap;flex:none;
  }
  .model-btn.on .model-tag{background:var(--pri-grad);color:var(--pri-grad-ink)}

  /* Günlük Haber & Sektör Radarı */
  .card.radar-card{
    background:radial-gradient(125% 90% at 100% 0%,var(--blue-tint),transparent 58%),var(--surf-solid);
  }
  .radar-topics{display:flex;flex-wrap:wrap;gap:6px}
  .radar-pill{
    display:inline-flex;align-items:center;gap:5px;min-height:36px;
    padding:6px 11px;border-radius:999px;border:1px solid var(--line);
    background:var(--surf2);color:var(--mut);font:650 12px/1.2 inherit;
    cursor:pointer;transition:background .18s,color .18s,border-color .18s,transform .14s var(--gem-ease);
  }
  .radar-pill:active{transform:scale(0.96)}
  .radar-pill.on{
    border-color:var(--blue);
    background:var(--pri-grad);color:var(--pri-grad-ink);
  }
  .radar-list{display:flex;flex-direction:column;gap:8px}
  .radar-item{
    display:flex;flex-direction:column;gap:5px;
    padding:11px 12px;border-radius:14px;
    background:var(--surf2);border:1px solid var(--line);
  }
  .radar-item-top{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}
  .radar-item b{font-size:13px;font-weight:650;line-height:1.35;color:var(--ink);text-wrap:pretty}
  .radar-item small{font-size:11.5px;line-height:1.4;color:var(--mut)}
  .radar-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
  .radar-link{
    display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:650;
    color:var(--blue);text-decoration:none;min-height:32px;padding:4px 2px;
  }
  .radar-link:hover{text-decoration:underline}

  /* Tam Ekran Canlı Sesli Asistan Sahnesi */
  .voice-stage{
    position:fixed;inset:0;z-index:60;display:none;flex-direction:column;
    height:var(--app-h);background:var(--bg);color:var(--ink);
    isolation:isolate;overflow:hidden;
    padding:max(14px,var(--safe-t)) 16px max(18px,var(--safe-b));
  }
  .voice-stage::before{
    content:"";position:absolute;inset:0;z-index:0;pointer-events:none;
    background:
      radial-gradient(100% 60% at 50% 24%,var(--glow-a) 0%,transparent 62%),
      radial-gradient(85% 55% at 15% 78%,var(--glow-b) 0%,transparent 58%),
      radial-gradient(85% 55% at 88% 72%,var(--glow-c) 0%,transparent 58%);
  }
  .voice-stage > *{position:relative;z-index:1;width:100%;max-width:520px;margin-left:auto;margin-right:auto}
  .voice-stage.on{display:flex;animation:gemEnter .26s var(--gem-ease) both}
  .vs-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex:none}
  .vs-id{display:flex;align-items:center;gap:10px;min-width:0}
  .vs-id-txt{min-width:0}
  .vs-id-txt b{display:block;font-size:15px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .vs-id-txt small{display:block;font-size:11.5px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .vs-orb-zone{
    flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;
    padding:16px 0 10px;gap:12px;
  }
  .vs-orb-wrap{position:relative;width:136px;height:136px;display:grid;place-items:center}
  .vs-ring{
    position:absolute;inset:0;border-radius:50%;
    border:1.5px solid color-mix(in oklab,var(--blue) 42%,transparent);
    opacity:0.65;animation:vsRipple 2.8s var(--gem-ease) infinite;
  }
  .vs-ring.r2{inset:10px;border-color:color-mix(in oklab,var(--accent3) 40%,transparent);animation-delay:1.1s}
  .vs-orb{
    position:relative;width:96px;height:96px;border-radius:50%;border:0;
    background:linear-gradient(135deg,var(--blue2) 0%,var(--blue) 52%,var(--accent3) 100%);
    color:var(--pri-grad-ink);display:grid;place-items:center;cursor:pointer;
    box-shadow:0 0 0 10px var(--blue-tint),0 18px 42px -8px var(--glow-a);
    transition:transform .2s var(--gem-ease),filter .2s;
  }
  .vs-orb:active{transform:scale(0.95)}
  .voice-stage.is-muted .vs-orb{filter:saturate(0.35) brightness(0.82)}
  .voice-stage.is-muted .vs-ring{animation:none;opacity:0.25}
  .vs-waves{display:flex;align-items:center;gap:5px;height:30px}
  .vs-waves span{width:4.5px;border-radius:99px;background:var(--pri-grad-ink);animation:waveDance 1s ease-in-out infinite}
  .vs-waves span:nth-child(1){height:14px}
  .vs-waves span:nth-child(2){height:26px;animation-delay:.12s}
  .vs-waves span:nth-child(3){height:30px;animation-delay:.24s}
  .vs-waves span:nth-child(4){height:22px;animation-delay:.36s}
  .vs-waves span:nth-child(5){height:13px;animation-delay:.48s}
  .voice-stage.is-muted .vs-waves span{animation:none;height:8px}
  .vs-state{font-size:13.5px;font-weight:650;color:var(--ink);text-align:center;max-width:92%;text-wrap:balance}
  .vs-voices{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;flex:none;margin-bottom:8px}
  .vs-vpill{
    display:inline-flex;align-items:center;gap:5px;min-height:36px;padding:6px 11px;
    border-radius:999px;border:1px solid var(--line);background:var(--surf2);color:var(--mut);
    font:650 11.5px/1.2 inherit;cursor:pointer;transition:background .18s,color .18s,border-color .18s;
  }
  .vs-vpill.on{border-color:var(--blue);background:var(--pri-grad);color:var(--pri-grad-ink)}
  .vs-transcript{
    flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;
    display:flex;flex-direction:column;gap:8px;padding:8px 2px;
  }
  .vs-msg{
    max-width:88%;padding:10px 13px;border-radius:16px;font-size:13.5px;line-height:1.45;
    border:1px solid var(--line);background:var(--surf-solid);color:var(--ink);
  }
  .vs-msg.is-user{
    align-self:flex-end;background:color-mix(in oklab,var(--surf-solid) 76%,var(--blue) 24%);
    border-color:color-mix(in oklab,var(--blue) 40%,transparent);
  }
  .vs-msg small{display:block;font-size:10.5px;color:var(--mut);margin-bottom:3px;font-weight:650}
  .vs-prompts{display:flex;gap:7px;overflow-x:auto;scrollbar-width:none;padding:6px 0;flex:none}
  .vs-prompts::-webkit-scrollbar{display:none}
  .vs-pbtn{
    flex:none;min-height:38px;padding:7px 12px;border-radius:999px;
    border:1px solid var(--line-strong);background:var(--surf2);color:var(--ink);
    font:600 12px/1.2 inherit;cursor:pointer;white-space:nowrap;
  }
  .vs-controls{
    flex:none;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;
    padding-top:8px;
  }
  .vs-ctrl{
    min-height:48px;border-radius:999px;border:1px solid var(--line-strong);
    background:var(--surf-solid);color:var(--ink);font:650 13px/1 inherit;
    display:inline-flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;
  }
  .vs-ctrl.is-pri{background:var(--pri-grad);color:var(--pri-grad-ink);border-color:transparent}
  .vs-ctrl.is-stop{background:#ef4444;color:#ffffff;border-color:transparent}

  @media (max-width:360px){
    .topbar{padding-left:11px;padding-right:11px}
    .pane{padding-left:11px;padding-right:11px}
    .hero{padding:14px 13px 12px}
    .hero-orb{width:48px;height:48px}
    .seg button{font-size:12px;padding:7px 5px}
    .pulse-stat{padding:7px 8px}
    .model-grid{gap:6px}
    .model-btn{padding:9px 10px}
    .vs-orb-wrap{width:116px;height:116px}
    .vs-orb{width:84px;height:84px}
    .vs-ctrl{font-size:12px;padding:0 8px}
  }

  @keyframes gemEnter{from{opacity:0;transform:translateY(10px) scale(0.99)}to{opacity:1;transform:none}}
  @keyframes sheetUp{from{transform:translateY(32px);opacity:0}to{transform:none;opacity:1}}
  @keyframes waveDance{0%,100%{transform:scaleY(0.55)}50%{transform:scaleY(1.18)}}
  @keyframes vsRipple{0%{transform:scale(0.86);opacity:0.75}70%{transform:scale(1.12);opacity:0.12}100%{transform:scale(1.18);opacity:0}}
  @keyframes orbPulse{0%,100%{box-shadow:0 0 0 0 var(--blue-tint),0 12px 26px -8px var(--glow-a)}50%{box-shadow:0 0 0 10px transparent,0 14px 30px -6px var(--glow-b)}}
  @media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
  @media (forced-colors:active){
    .card,.hero,.pill-composer,.live-bar,.seg,.chip,.ico-btn,.btn-pill,.perm-row,.model-btn,.lock-pill,.radar-pill,.radar-item,.vs-vpill,.vs-msg,.vs-ctrl,.vs-pbtn{border:1px solid CanvasText!important;background:Canvas!important;color:CanvasText!important}
    .seg button.on,.btn-pill.pri,.c-btn.live,.flt.on,.model-btn.on,.radar-pill.on,.vs-vpill.on,.vs-ctrl.is-pri{background:Highlight!important;color:HighlightText!important}
  }
</style>
</head>
<body>
<div class="app" id="appRoot">
  <header class="topbar">
    <div class="top-row">
      <div class="brand">
        <span class="spark" id="brandLogo">${logoHtml}</span>
        <div class="brand-txt">
          <div class="brand-row">
            <h1 id="agName">${safeName}</h1>
            <span class="live-dot" title="7/24 Aktif"></span>
          </div>
          <div class="brand-sub" id="agRole">7/24 · ${safeRole}</div>
        </div>
      </div>
      <div class="top-actions">
        <button type="button" class="ico-btn" id="paletteBtn" aria-label="Renk paletini değiştir" title="Renk paleti">
          <span class="pal-dot" aria-hidden="true"></span>
        </button>
        <button type="button" class="ico-btn" id="themeBtn" aria-label="Temayı değiştir" title="Açık / koyu tema">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
        </button>
      </div>
    </div>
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
  </header>

  <main class="pager" id="pager">
    <div class="track" id="track">
      <section class="pane" id="paneHome" aria-label="Asistan">
        <div class="ptr-bar" id="ptrBar">Yenileniyor…</div>
        <div class="hero">
          <div class="hero-top">
            <div class="hero-copy">
              <div class="hero-eyebrow" id="heroEyebrow">${escHtml(ui.templateName || "Canlı Asistan")} · ${escHtml(activeAiModel.shortName)}</div>
              <h2 id="heroGreeting">Merhaba</h2>
              <p id="heroSub">Konuşarak veya yazarak günlük işlerini, postalarını ve notlarını yönet.</p>
            </div>
            <button type="button" class="hero-orb" id="heroVoiceBtn" aria-label="Sesli konuşmayı başlat">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/></svg>
            </button>
          </div>
          <div class="pulse-strip" id="heroPulse" aria-label="Anlık özet">
            <button type="button" class="pulse-stat" id="pulseMailBtn">
              <small>Posta</small>
              <strong id="pulseMailVal">0</strong>
            </button>
            <button type="button" class="pulse-stat" id="pulseApprovalBtn">
              <small>Onay</small>
              <strong id="pulseApprovalVal">0</strong>
            </button>
            <button type="button" class="pulse-stat is-good" id="pulseCloudBtn">
              <small>Bulut 7/24</small>
              <strong id="pulseCloudVal">Aktif</strong>
            </button>
          </div>
        </div>
        <div class="chips" id="promptChips" aria-label="Hızlı sesli komutlar"></div>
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

  <footer class="dock">
    <div class="live-bar" id="liveBar" role="status">
      <div class="wave" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
      <div class="live-txt" id="liveStatusText">Gemini Live dinliyor… Konuşabilir veya yazabilirsin.</div>
      <button type="button" class="btn-pill" id="liveExpandBtn" style="min-height:36px;padding:6px 11px" aria-label="Tam ekran sesli sahneyi aç">Sahne</button>
      <button type="button" class="btn-pill" id="liveMuteBtn" style="min-height:36px;padding:6px 11px">Sustur</button>
      <button type="button" class="btn-pill pri" id="liveStopBtn" style="min-height:36px;padding:6px 11px">Bitir</button>
    </div>
    <form class="pill-composer" id="composerForm">
      <button type="button" class="c-btn" id="plusBtn" aria-label="Hızlı işlemler">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
      </button>
      <input id="promptInput" type="text" autocomplete="off" aria-label="Asistana yaz" placeholder="Konuş veya bir şey iste…">
      <button type="submit" class="c-btn send" id="sendBtn" aria-label="Gönder" style="display:none">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
      </button>
      <button type="button" class="c-btn live" id="liveVoiceBtn" aria-label="Canlı sesli konuşmayı başlat" aria-pressed="false">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/></svg>
      </button>
    </form>
  </footer>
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

<section class="voice-stage" id="voiceStage" role="dialog" aria-modal="true" aria-label="Canlı Sesli Asistan Sahnesi">
  <div class="vs-head">
    <div class="vs-id">
      <span class="spark" aria-hidden="true">${logoHtml}</span>
      <div class="vs-id-txt">
        <b id="vsAgentName">${safeName}</b>
        <small id="vsMeta">Canlı Sesli Sahne · ${escHtml(activeAiModel.shortName)}</small>
      </div>
    </div>
    <button type="button" class="btn-pill" id="vsMinBtn" style="min-height:38px;padding:6px 13px" aria-label="Sesli sahneyi küçült">Küçült</button>
  </div>
  <div class="vs-orb-zone">
    <div class="vs-orb-wrap">
      <span class="vs-ring" aria-hidden="true"></span>
      <span class="vs-ring r2" aria-hidden="true"></span>
      <button type="button" class="vs-orb" id="vsOrbBtn" aria-label="Sesli dinlemeyi yenile">
        <span class="vs-waves" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></span>
      </button>
    </div>
    <div class="vs-state" id="vsStatusText">Gemini 4 Live dinliyor… Konuş veya hızlı komut seç.</div>
  </div>
  <div class="vs-voices" id="vsVoices" role="group" aria-label="Ses karakteri seçimi"></div>
  <div class="vs-transcript" id="vsTranscript" aria-live="polite"></div>
  <div class="vs-prompts" id="vsPrompts" aria-label="Hızlı sesli istekler"></div>
  <div class="vs-controls">
    <button type="button" class="vs-ctrl" id="vsMuteBtn" aria-pressed="false">Sustur</button>
    <button type="button" class="vs-ctrl is-pri" id="vsListenBtn">Dinle</button>
    <button type="button" class="vs-ctrl is-stop" id="vsStopBtn">Bitir</button>
  </div>
</section>

<div class="toast" id="toastEl" role="status"></div>

<script>
(function(){
  "use strict";
  var B = ${bootstrap};
  var root = document.documentElement;
  function measureH(){
    var h = (window.visualViewport && window.visualViewport.height) ? Math.round(window.visualViewport.height) : window.innerHeight;
    root.style.setProperty("--app-h", h + "px");
  }
  measureH();
  window.addEventListener("resize", measureH);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", measureH);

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

  var AI_MODELS = Array.isArray(B.aiModels) && B.aiModels.length ? B.aiModels : [
    { id:"auto", name:"Otomatik (Akıllı Yönlendirme)", shortName:"Otomatik", provider:"Gitmapp Router", badge:"Önerilen", summary:"Göreve göre en hızlı ve en doğru modeli seçer." },
    { id:"gemini-4-neon", name:"Gemini 4 Neon", shortName:"Gemini 4", provider:"Google", badge:"Canlı Ses", summary:"Düşük gecikmeli canlı sesli sohbet ve çoklu ortam." },
    { id:"gpt-6.3-astra", name:"GPT-6.3 Astra", shortName:"GPT-6.3", provider:"OpenAI", badge:"Derin Analiz", summary:"Karmaşık planlama, strateji ve tablo yorumlama." },
    { id:"claude-sonnet-5-5", name:"Claude Sonnet 5.5", shortName:"Sonnet 5.5", provider:"Anthropic", badge:"Yazım & Kod", summary:"Doğal Türkçe metin, e-posta taslağı ve özenli denetim." }
  ];

  var RADAR_TOPICS = Array.isArray(B.radarTopicsCatalog) && B.radarTopicsCatalog.length ? B.radarTopicsCatalog : [
    { id:"yapay-zeka", label:"Yapay Zekâ" },
    { id:"satis-ticaret", label:"Satış & Ticaret" },
    { id:"finans-kobi", label:"Finans & KOBİ" },
    { id:"urun-tasarim", label:"Ürün & Tasarım" },
    { id:"saglik-eczane", label:"Sağlık & Eczane" }
  ];

  var VOICE_STYLES = Array.isArray(B.voiceStyles) && B.voiceStyles.length ? B.voiceStyles : [
    { id:"samimi", label:"Samimi", voiceName:"Zephyr", desc:"Sıcak ve akıcı sohbet" },
    { id:"kurumsal", label:"Yönetici", voiceName:"Aoede", desc:"Net iş brifingi" },
    { id:"enerjik", label:"Enerjik", voiceName:"Puck", desc:"Dinamik saha tonu" },
    { id:"sakin", label:"Sakin", voiceName:"Kore", desc:"Yumuşak rehber tonu" }
  ];

  var savedPal = "";
  try { savedPal = localStorage.getItem("gm_mob_pal_" + B.agentId) || ""; } catch {}

  var state = {
    view: 0,
    filter: "all",
    data: B.home || { agent:{}, cards:[], mail:{ unreadCount:0, items:[] }, approvals:[], capabilities:[], feed:[] },
    liveActive: false,
    liveMuted: false,
    voiceStageOpen: false,
    voiceLog: [],
    liveWs: null,
    speechRec: null,
    passportBusy: false,
    radarBusy: false,
    localTheme: B.surfaceTheme || "dark",
    localPalette: (PALETTES.some(function(p){ return p.id === savedPal; }) ? savedPal : (B.colorPalette || "okyanus"))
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
    var pal = PALETTES.find(function(p){ return p.id === state.localPalette; }) || PALETTES[0];
    var tc = document.querySelector('meta[name="theme-color"]');
    if (tc) tc.setAttribute("content", state.localTheme === "light" ? (pal.lightBg || "#f2f7ff") : (pal.darkBg || "#061120"));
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

  function applyTheme(t){
    state.localTheme = t === "light" ? "light" : "dark";
    root.setAttribute("data-theme", state.localTheme);
    syncThemeColorMeta();
  }

  function applyPalette(palId, announce){
    var pal = PALETTES.find(function(p){ return p.id === palId; }) || PALETTES[0];
    state.localPalette = pal.id;
    root.setAttribute("data-palette", pal.id);
    syncThemeColorMeta();
    syncLogoGradient(pal);
    try { localStorage.setItem("gm_mob_pal_" + B.agentId, pal.id); } catch {}
    if (announce) showToast("Renk paleti: " + pal.name);
  }

  applyTheme(state.localTheme);
  applyPalette(state.localPalette, false);

  document.getElementById("themeBtn").addEventListener("click", function(){
    applyTheme(state.localTheme === "light" ? "dark" : "light");
  });
  document.getElementById("paletteBtn").addEventListener("click", function(){
    var idx = PALETTES.findIndex(function(p){ return p.id === state.localPalette; });
    var next = PALETTES[(idx + 1) % PALETTES.length];
    applyPalette(next.id, true);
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

  function apiReq(method, path, body){
    var base = (B.apiBase || window.location.origin).replace(/\\/$/, "");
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
      credentials: "include",
      body: body ? JSON.stringify(body) : undefined
    }).then(function(r){
      return r.json().catch(function(){ return {}; }).then(function(j){
        if (!r.ok) throw new Error(j.error || "İşlem tamamlanamadı");
        return j;
      });
    });
  }

  function switchView(idx){
    state.view = Math.max(0, Math.min(2, Number(idx) || 0));
    document.getElementById("track").style.transform = "translate3d(-" + (state.view * 33.3333) + "%,0,0)";
    document.querySelectorAll(".seg button").forEach(function(b){
      var active = Number(b.getAttribute("data-view")) === state.view;
      b.classList.toggle("on", active);
      b.setAttribute("aria-selected", active ? "true" : "false");
    });
  }

  document.querySelectorAll(".seg button").forEach(function(b){
    b.addEventListener("click", function(){ switchView(Number(b.getAttribute("data-view"))); });
  });
  document.getElementById("pulseMailBtn").addEventListener("click", function(){ switchView(1); });
  document.getElementById("pulseApprovalBtn").addEventListener("click", function(){ switchView(0); });
  document.getElementById("pulseCloudBtn").addEventListener("click", function(){ switchView(2); });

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

  function speakTextAloud(txt){
    if (!txt || state.liveMuted) return;
    try {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(String(txt).slice(0, 600));
        u.lang = "tr-TR";
        window.speechSynthesis.speak(u);
      }
    } catch {}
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
            speakTextAloud(res.reply);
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
        if (!moved) openMailDetail(msg);
      }
    }
    row.addEventListener("pointerup", endSwipe);
    row.addEventListener("pointercancel", function(){ dragging = false; row.style.transition = ""; row.style.transform = ""; });
    row.addEventListener("keydown", function(e){ if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openMailDetail(msg); } });

    wrap.appendChild(row);
    return wrap;
  }

  function renderCard(c){
    var card = el("article", "card");
    var head = el("div", "card-head");
    head.appendChild(el("h3", "", c.title || "Özet"));
    if (c.badge) head.appendChild(el("span", "tag " + (c.tone || "blue"), c.badge));
    card.appendChild(head);
    if (c.subtitle) card.appendChild(el("p", "prose", c.subtitle));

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
        var r = el("div", "act-item");
        var l = el("div");
        l.style.minWidth = "0";
        l.appendChild(el("b", "", it.title || it.subject || "Öğe"));
        if (it.subtitle) l.appendChild(el("small", "", it.subtitle));
        r.appendChild(l);
        if (it.badge) r.appendChild(el("span", "tag", it.badge));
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

  function sendPrompt(text, channel){
    var msg = String(text || "").trim();
    if (!msg) return;
    var inp = document.getElementById("promptInput");
    inp.value = "";
    document.getElementById("sendBtn").style.display = "none";
    state.voiceLog.push({ role: "user", text: msg });
    if (state.voiceLog.length > 16) state.voiceLog = state.voiceLog.slice(-16);
    setLiveStatus("Yanıt hazırlanıyor…");
    renderVoiceStage();
    apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/speak", {
      message: msg,
      channel: channel === "voice" ? "voice" : "text"
    }).then(function(res){
      if (res.home) state.data = res.home;
      var hasSameCard = res.card && Array.isArray(state.data.cards) && state.data.cards.some(function(c){
        return c.id === res.card.id || (String(c.subtitle || "").trim() && String(c.subtitle || "").trim() === String(res.card.subtitle || "").trim());
      });
      if (res.card && !hasSameCard) {
        state.data.cards = [res.card].concat(state.data.cards || []).slice(0, 8);
      }
      renderAll();
      if (!state.voiceStageOpen) switchView(0);
      if (res.reply) {
        state.voiceLog.push({ role: "agent", text: res.reply });
        if (state.voiceLog.length > 16) state.voiceLog = state.voiceLog.slice(-16);
        setLiveStatus(res.reply);
        renderVoiceStage();
        if (channel === "voice" || state.liveActive) speakTextAloud(res.reply);
      }
    }).catch(function(err){ showToast(err.message); });
  }

  function refreshHome(){
    return apiReq("GET", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/home")
      .then(function(res){ state.data = res; renderAll(); })
      .catch(function(){});
  }

  function updatePassport(payload){
    if (state.passportBusy) return;
    state.passportBusy = true;
    apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/passport", payload)
      .then(function(res){
        state.passportBusy = false;
        if (res.home) state.data = res.home;
        renderAll();
        showToast(res.summary || "Güven pasaportu güncellendi");
      })
      .catch(function(err){
        state.passportBusy = false;
        showToast(err.message || "Pasaport güncellenemedi");
      });
  }

  function refreshRadar(){
    if (state.radarBusy) return;
    state.radarBusy = true;
    renderAll();
    apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/radar/refresh", {})
      .then(function(res){
        state.radarBusy = false;
        if (res.home) state.data = res.home;
        renderAll();
        showToast(res.summary || "Güncel sektör haberleri tarandı");
      })
      .catch(function(err){
        state.radarBusy = false;
        renderAll();
        showToast(err.message || "Haber taraması tamamlanamadı");
      });
  }

  function makeLockSvg(){
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2.2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    var r = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    r.setAttribute("x", "5");
    r.setAttribute("y", "11");
    r.setAttribute("width", "14");
    r.setAttribute("height", "10");
    r.setAttribute("rx", "2");
    var p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", "M8 11V7a4 4 0 0 1 8 0v4");
    svg.appendChild(r);
    svg.appendChild(p);
    return svg;
  }

  function renderAll(){
    var d = state.data || {};
    var ag = d.agent || {};
    var tp = d.trustPassport || {};
    var activeModelId = (tp.aiModel && tp.aiModel.id) || ag.aiModel || B.aiModel || "auto";
    var activeModel = (tp.aiModel && tp.aiModel.shortName)
      ? tp.aiModel
      : (AI_MODELS.find(function(m){ return m.id === activeModelId; }) || AI_MODELS[0]);

    var eb = document.getElementById("heroEyebrow");
    if (eb) eb.textContent = (B.templateName || "Canlı Asistan") + (activeModel && activeModel.shortName ? " · " + activeModel.shortName : "");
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

    var mails = (d.mail?.items || []);
    if (mails.length) {
      var mailPreview = el("article", "card");
      var mh = el("div", "card-head");
      mh.appendChild(el("h3", "", "Gelen Kutusu (Gmail)"));
      var more = el("button", "btn-pill", "Tümünü Aç");
      more.type = "button";
      more.style.cssText = "min-height:36px;padding:6px 12px;font-size:12px";
      more.addEventListener("click", function(){ switchView(1); });
      mh.appendChild(more);
      mailPreview.appendChild(mh);
      var gl = el("div", "gm-list");
      mails.slice(0, 3).forEach(function(m){ gl.appendChild(buildGmailRow(m)); });
      mailPreview.appendChild(gl);
      hc.appendChild(mailPreview);
    }

    (d.cards || []).forEach(function(c){ hc.appendChild(renderCard(c)); });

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

    // Feed / Trust Passport / Multi-Model / Capabilities view
    var fc = document.getElementById("feedCards");
    fc.innerHTML = "";

    // 1. Güven & Yetki Pasaportu
    var passCard = el("article", "card passport-card");
    passCard.setAttribute("data-passport", "true");
    var pHead = el("div", "card-head");
    pHead.appendChild(el("h3", "", "Güven & Yetki Pasaportu"));
    pHead.appendChild(el("span", "tag green", tp.shieldScore || "%100 Korumalı"));
    passCard.appendChild(pHead);
    passCard.appendChild(el("p", "prose", "Dış mesaj, para hareketi ve kayıt silme adımları sunucuda kilitlidir; yalnız senin onayınla çalışır."));

    var pStats = tp.stats || {};
    var pKpis = el("div", "kpi-row");
    [
      { label: "Kalkan Engeli", value: String(pStats.blockedCount || 0), cls: "kpi is-accent" },
      { label: "İnsan Onayı", value: String(pStats.approvedCount || 0), cls: "kpi" },
      { label: "Denetim İzi", value: String(pStats.totalAudits || (d.feed || []).length), cls: "kpi" }
    ].forEach(function(k){
      var kEl = el("div", k.cls);
      kEl.appendChild(el("small", "", k.label));
      kEl.appendChild(el("strong", "", k.value));
      pKpis.appendChild(kEl);
    });
    passCard.appendChild(pKpis);

    var guards = Array.isArray(tp.guards) && tp.guards.length ? tp.guards : [
      { id: "require_approval_external", label: "Dış Mesaj & E-Posta", locked: true },
      { id: "require_approval_money", label: "Ödeme & Para Hareketi", locked: true },
      { id: "require_approval_archive", label: "Kayıt Silme / Arşiv", locked: true }
    ];
    var lockStrip = el("div", "lock-strip");
    lockStrip.setAttribute("aria-label", "Sunucu kilitli güvenlik kalkanları");
    guards.forEach(function(g){
      var lp = el("span", "lock-pill");
      lp.appendChild(makeLockSvg());
      lp.appendChild(el("span", "", g.label || "Kilitli Kalkan"));
      lockStrip.appendChild(lp);
    });
    passCard.appendChild(lockStrip);

    var perms = Array.isArray(tp.permissions) && tp.permissions.length ? tp.permissions : [
      { key: "read_records", label: "Kayıt Okuma", desc: "Kendi modüllerindeki verileri özetler", enabled: true },
      { key: "write_records", label: "Kayıt Yazma", desc: "Sesle veya yazıyla yeni not/kayıt ekler", enabled: true },
      { key: "summarize_mail", label: "Posta Özetleme", desc: "Gelen kutusundan acil maddeleri ayırır", enabled: true },
      { key: "create_modules", label: "Modül Kurma", desc: "İhtiyaca göre yeni takip ekranı oluşturur", enabled: true },
      { key: "evolve_schema", label: "Şema Geliştirme", desc: "Mevcut modüllere veri silmeden alan ekler", enabled: true }
    ];
    var permList = el("div", "perm-list");
    perms.forEach(function(pm){
      var row = el("div", "perm-row");
      var copy = el("div", "perm-copy");
      copy.appendChild(el("b", "", pm.label || pm.key));
      if (pm.desc) copy.appendChild(el("small", "", pm.desc));
      row.appendChild(copy);

      var sw = el("button", "sw-btn");
      sw.type = "button";
      sw.setAttribute("role", "switch");
      sw.setAttribute("aria-checked", pm.enabled ? "true" : "false");
      sw.setAttribute("aria-label", (pm.label || pm.key) + " yetkisi");
      sw.setAttribute("data-perm-key", pm.key);
      var track = el("span", "sw-track");
      track.appendChild(el("span", "sw-thumb"));
      sw.appendChild(track);
      sw.addEventListener("click", function(){
        var next = {};
        next[pm.key] = !pm.enabled;
        updatePassport({ permissions: next });
      });
      row.appendChild(sw);
      permList.appendChild(row);
    });
    passCard.appendChild(permList);
    fc.appendChild(passCard);

    // 2. Çoklu Yapay Zekâ Modeli Seçici
    var modCard = el("article", "card");
    modCard.setAttribute("data-model-picker", "true");
    var mHead = el("div", "card-head");
    mHead.appendChild(el("h3", "", "Yapay Zekâ Modeli"));
    mHead.appendChild(el("span", "tag blue", (activeModel && activeModel.shortName) || "Otomatik"));
    modCard.appendChild(mHead);
    modCard.appendChild(el("p", "prose", "Hızlı sesli yanıt veya derin analiz için aktif modeli tek dokunuşla değiştirebilirsin."));
    var mGrid = el("div", "model-grid");
    AI_MODELS.forEach(function(m){
      var isOn = m.id === activeModelId;
      var mbEl = el("button", "model-btn" + (isOn ? " on" : ""));
      mbEl.type = "button";
      mbEl.setAttribute("data-model-id", m.id);
      mbEl.setAttribute("aria-pressed", isOn ? "true" : "false");
      var mTop = el("div", "model-btn-top");
      mTop.appendChild(el("b", "", m.shortName || m.name));
      if (m.badge) mTop.appendChild(el("span", "model-tag", m.badge));
      mbEl.appendChild(mTop);
      mbEl.appendChild(el("small", "", m.provider + " · " + (m.summary || "")));
      mbEl.addEventListener("click", function(){
        if (m.id === activeModelId) return;
        updatePassport({ aiModel: m.id });
      });
      mGrid.appendChild(mbEl);
    });
    modCard.appendChild(mGrid);
    fc.appendChild(modCard);

    // 3. Günlük Haber & Sektör Radarı
    var rd = d.radar || {};
    var activeTopics = Array.isArray(rd.topics) && rd.topics.length ? rd.topics : (Array.isArray(B.radarTopics) && B.radarTopics.length ? B.radarTopics : ["yapay-zeka", "satis-ticaret"]);
    var radarItems = Array.isArray(rd.items) ? rd.items : [];
    var rdCard = el("article", "card radar-card");
    rdCard.setAttribute("data-sector-radar", "true");
    var rHead = el("div", "card-head");
    rHead.appendChild(el("h3", "", "Haber & Sektör Radarı"));
    var scanBtn = el("button", "btn-pill pri", state.radarBusy ? "Taranıyor…" : "Şimdi Tara");
    scanBtn.type = "button";
    scanBtn.id = "radarRefreshBtn";
    scanBtn.style.cssText = "min-height:36px;padding:6px 12px;font-size:12px";
    scanBtn.disabled = !!state.radarBusy;
    scanBtn.addEventListener("click", refreshRadar);
    rHead.appendChild(scanBtn);
    rdCard.appendChild(rHead);
    rdCard.appendChild(el("p", "prose", rd.summary || "Seçtiğin sektör başlıklarındaki güncel gelişmeleri tarayıp uygulanabilir öneriler hazırlar."));

    var topicWrap = el("div", "radar-topics");
    topicWrap.setAttribute("role", "group");
    topicWrap.setAttribute("aria-label", "Takip edilen sektör başlıkları");
    RADAR_TOPICS.forEach(function(tpItem){
      var isOn = activeTopics.indexOf(tpItem.id) >= 0;
      var pb = el("button", "radar-pill" + (isOn ? " on" : ""), tpItem.label);
      pb.type = "button";
      pb.setAttribute("aria-pressed", isOn ? "true" : "false");
      pb.setAttribute("data-radar-topic", tpItem.id);
      pb.addEventListener("click", function(){
        var next = activeTopics.slice();
        var idx = next.indexOf(tpItem.id);
        if (idx >= 0) {
          if (next.length <= 1) { showToast("En az 1 sektör başlığı seçili olmalı"); return; }
          next.splice(idx, 1);
        } else {
          if (next.length >= 3) next.shift();
          next.push(tpItem.id);
        }
        updatePassport({ radarTopics: next });
      });
      topicWrap.appendChild(pb);
    });
    rdCard.appendChild(topicWrap);

    if (radarItems.length) {
      var rList = el("div", "radar-list");
      radarItems.slice(0, 4).forEach(function(it){
        var ri = el("div", "radar-item");
        var rTop = el("div", "radar-item-top");
        rTop.appendChild(el("b", "", it.title || "Sektör Sinyali"));
        if (it.badge) rTop.appendChild(el("span", "tag " + (rd.mode === "canli" ? "green" : "blue"), it.badge));
        ri.appendChild(rTop);
        if (it.subtitle) ri.appendChild(el("small", "", it.subtitle));
        var rFoot = el("div", "radar-foot");
        if (it.link && String(it.link).slice(0, 8).toLowerCase() === "https://") {
          var aLink = el("a", "radar-link", "Haberi Aç ↗");
          aLink.href = String(it.link);
          aLink.target = "_blank";
          aLink.rel = "noopener noreferrer";
          rFoot.appendChild(aLink);
        }
        var askBtn = el("button", "btn-pill", "Öneri İste");
        askBtn.type = "button";
        askBtn.style.cssText = "min-height:34px;padding:5px 11px;font-size:11.5px";
        askBtn.addEventListener("click", function(){
          sendPrompt("Şu gelişmeyi işime göre yorumla ve 3 somut aksiyon öner: " + (it.title || ""), "text");
        });
        rFoot.appendChild(askBtn);
        ri.appendChild(rFoot);
        rList.appendChild(ri);
      });
      rdCard.appendChild(rList);
    }
    fc.appendChild(rdCard);

    // 4. Arka Plan Otomasyonu & Denetim İzi
    fc.appendChild(renderCard({
      badge: ag.cloudActive === false ? "Duraklatıldı" : "7/24 Aktif",
      tone: ag.cloudActive === false ? "blue" : "green",
      title: "Arka Plan Otomasyonu & Denetim İzi",
      subtitle: "Uygulama kapalıyken bile sabah brifingleri, acil e-posta taraması ve güvenlik kayıtları eksiksiz işlenir.",
      kpis: [
        { label: "Aktif Yetki", value: String((d.capabilities || []).length) },
        { label: "Okunmamış", value: String(unread) },
        { label: "Onay Bekleyen", value: String(approvalCount) }
      ],
      items: (d.feed || []).slice(0, 6)
    }));
    if (typeof renderVoiceStage === "function") renderVoiceStage();
  }

  document.querySelectorAll(".flt").forEach(function(b){
    b.addEventListener("click", function(){
      state.filter = b.getAttribute("data-filter") || "all";
      document.querySelectorAll(".flt").forEach(function(x){ x.classList.toggle("on", x === b); });
      renderAll();
    });
  });

  // Composer + Gemini Live Voice
  var inp = document.getElementById("promptInput");
  var sendBtn = document.getElementById("sendBtn");
  inp.addEventListener("input", function(){
    sendBtn.style.display = inp.value.trim() ? "grid" : "none";
  });
  document.getElementById("composerForm").addEventListener("submit", function(e){
    e.preventDefault();
    sendPrompt(inp.value, "text");
  });

  document.getElementById("plusBtn").addEventListener("click", function(){
    openSheet("Hızlı Komutlar", B.agentName || "Kişisel Asistan", "Tek dokunuşla çalıştırmak istediğin işlemi seç:", [
      { label: "Günü Özetle", tone: "pri", onClick: function(){ closeSheet(); sendPrompt("Bugünkü durumu ve görevleri özetle", "text"); } },
      { label: "Mailleri Özetle", onClick: function(){ closeSheet(); sendPrompt("Bugünkü mailleri özetle", "text"); } },
      { label: "Sesli Not Al", onClick: function(){ closeSheet(); inp.focus(); inp.placeholder = "Notunu konuşarak veya yazarak ekle…"; } },
      { label: "Kapat", onClick: closeSheet }
    ]);
  });

  function setLiveStatus(txt){
    var msg = String(txt || "");
    var lb = document.getElementById("liveStatusText");
    if (lb) lb.textContent = msg;
    var vs = document.getElementById("vsStatusText");
    if (vs) vs.textContent = msg;
  }

  function currentVoiceStyleId(){
    var d = state.data || {};
    return (d.agent && d.agent.voiceStyle) || B.voiceStyle || "samimi";
  }

  function renderVoiceStage(){
    var stEl = document.getElementById("voiceStage");
    if (!stEl) return;
    stEl.classList.toggle("on", !!state.voiceStageOpen);
    stEl.classList.toggle("is-muted", !!state.liveMuted);
    var d = state.data || {};
    var activeVoiceId = currentVoiceStyleId();
    var activeVoice = VOICE_STYLES.find(function(v){ return v.id === activeVoiceId; }) || VOICE_STYLES[0];
    var tp = d.trustPassport || {};
    var activeModelName = (tp.aiModel && tp.aiModel.shortName) || "Otomatik";
    var vm = document.getElementById("vsMeta");
    if (vm) vm.textContent = "Canlı Sesli Sahne · " + activeVoice.label + " (" + activeVoice.voiceName + ") · " + activeModelName;

    var vv = document.getElementById("vsVoices");
    if (vv) {
      vv.innerHTML = "";
      VOICE_STYLES.forEach(function(v){
        var isOn = v.id === activeVoiceId;
        var b = el("button", "vs-vpill" + (isOn ? " on" : ""), v.label + " · " + v.voiceName);
        b.type = "button";
        b.setAttribute("aria-pressed", isOn ? "true" : "false");
        b.setAttribute("data-voice-style", v.id);
        b.addEventListener("click", function(){
          if (v.id === activeVoiceId) return;
          updatePassport({ voiceStyle: v.id });
        });
        vv.appendChild(b);
      });
    }

    var tr = document.getElementById("vsTranscript");
    if (tr) {
      tr.innerHTML = "";
      var logs = state.voiceLog.length ? state.voiceLog : [
        { role: "agent", text: B.greeting || ((B.agentName || "Asistan") + " dinliyor. Nasıl yardımcı olayım?") }
      ];
      logs.slice(-8).forEach(function(item){
        var row = el("div", "vs-msg" + (item.role === "user" ? " is-user" : ""));
        row.appendChild(el("small", "", item.role === "user" ? "Sen" : (B.agentName || "Asistan")));
        row.appendChild(el("div", "", item.text));
        tr.appendChild(row);
      });
      tr.scrollTop = tr.scrollHeight;
    }

    var vp = document.getElementById("vsPrompts");
    if (vp) {
      vp.innerHTML = "";
      var quickList = (B.quickPrompts && B.quickPrompts.length ? B.quickPrompts.slice(0, 3) : [
        { label: "Günü Özetle", command: "Bugünkü durumu ve öncelikleri özetle" },
        { label: "Acil Mailler", command: "Bugünkü mailleri özetle" },
        { label: "Sektör Radarı", command: "Sektördeki güncel yeniliklere göre bugün ne yapmalıyım?" }
      ]);
      quickList.forEach(function(qItem){
        var qb = el("button", "vs-pbtn", qItem.label);
        qb.type = "button";
        qb.addEventListener("click", function(){ sendPrompt(qItem.command, "voice"); });
        vp.appendChild(qb);
      });
    }

    var vmBtn = document.getElementById("vsMuteBtn");
    if (vmBtn) {
      vmBtn.textContent = state.liveMuted ? "Sesi Aç" : "Sustur";
      vmBtn.setAttribute("aria-pressed", state.liveMuted ? "true" : "false");
    }
  }

  function openVoiceStage(){
    state.voiceStageOpen = true;
    renderVoiceStage();
    if (!state.liveActive) startLiveVoice(true);
  }

  function minimizeVoiceStage(){
    state.voiceStageOpen = false;
    renderVoiceStage();
  }

  function toggleMute(){
    state.liveMuted = !state.liveMuted;
    var lm = document.getElementById("liveMuteBtn");
    if (lm) lm.textContent = state.liveMuted ? "Sesi Aç" : "Sustur";
    if (state.liveMuted && "speechSynthesis" in window) { try { window.speechSynthesis.cancel(); } catch {} }
    renderVoiceStage();
  }

  function stopLiveVoice(){
    state.liveActive = false;
    state.voiceStageOpen = false;
    document.getElementById("appRoot").classList.remove("is-live");
    document.getElementById("liveBar").classList.remove("on");
    var vb = document.getElementById("liveVoiceBtn");
    vb.classList.remove("on");
    vb.setAttribute("aria-pressed", "false");
    var orb = document.getElementById("heroVoiceBtn");
    if (orb) orb.classList.remove("speaking");
    try { state.speechRec?.abort?.(); } catch {}
    state.speechRec = null;
    try { state.liveWs?.close?.(); } catch {}
    state.liveWs = null;
    if ("speechSynthesis" in window) { try { window.speechSynthesis.cancel(); } catch {} }
    renderVoiceStage();
  }

  function startSpeechRecLoop(){
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setLiveStatus("Gemini Live hazır · Konuşmak için hızlı komut seç veya yaz.");
      return;
    }
    try { state.speechRec?.abort?.(); } catch {}
    var rec = new SR();
    rec.lang = "tr-TR";
    rec.interimResults = true;
    rec.continuous = true;
    rec.onresult = function(ev){
      var fin = "", interim = "";
      for (var i = ev.resultIndex; i < ev.results.length; i++) {
        var r = ev.results[i];
        if (r.isFinal) fin += r[0].transcript + " ";
        else interim += r[0].transcript;
      }
      if (interim.trim()) setLiveStatus("Duyuyorum: " + interim.trim());
      if (fin.trim()) sendPrompt(fin.trim(), "voice");
    };
    rec.onerror = function(){ setLiveStatus("Sesli bağlantı hazır · İstediğini yaz veya konuş."); };
    state.speechRec = rec;
    try { rec.start(); } catch {}
  }

  function startLiveVoice(openFullStage){
    if (state.liveActive) {
      if (openFullStage && !state.voiceStageOpen) {
        state.voiceStageOpen = true;
        renderVoiceStage();
        return;
      }
      stopLiveVoice();
      return;
    }
    state.liveActive = true;
    if (openFullStage) state.voiceStageOpen = true;
    document.getElementById("appRoot").classList.add("is-live");
    document.getElementById("liveBar").classList.add("on");
    var vb = document.getElementById("liveVoiceBtn");
    vb.classList.add("on");
    vb.setAttribute("aria-pressed", "true");
    var orb = document.getElementById("heroVoiceBtn");
    if (orb) orb.classList.add("speaking");
    setLiveStatus("Gemini 4 Live bağlanıyor…");
    renderVoiceStage();

    apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/live-token", { voiceStyle: currentVoiceStyleId() })
      .then(function(tok){
        if (!state.liveActive) return;
        setLiveStatus("Gemini 4 Live aktif · Konuş veya yaz");
        startSpeechRecLoop();
        if (tok && tok.token && tok.wsUrl) {
          showToast("Gemini Live ses bağlantısı hazır");
        }
      }).catch(function(){
        if (!state.liveActive) return;
        setLiveStatus("Sesli mod hazır · Konuş veya yaz");
        startSpeechRecLoop();
      });
  }

  document.getElementById("liveVoiceBtn").addEventListener("click", function(){ startLiveVoice(false); });
  document.getElementById("heroVoiceBtn").addEventListener("click", function(){ startLiveVoice(true); });
  document.getElementById("liveExpandBtn").addEventListener("click", openVoiceStage);
  document.getElementById("liveStopBtn").addEventListener("click", stopLiveVoice);
  document.getElementById("liveMuteBtn").addEventListener("click", toggleMute);
  document.getElementById("vsMinBtn").addEventListener("click", minimizeVoiceStage);
  document.getElementById("vsMuteBtn").addEventListener("click", toggleMute);
  document.getElementById("vsStopBtn").addEventListener("click", stopLiveVoice);
  document.getElementById("vsListenBtn").addEventListener("click", function(){ setLiveStatus("Seni dinliyorum…"); startSpeechRecLoop(); });
  document.getElementById("vsOrbBtn").addEventListener("click", function(){ setLiveStatus("Seni dinliyorum…"); startSpeechRecLoop(); });
  document.addEventListener("keydown", function(e){ if (e.key === "Escape" && state.voiceStageOpen) minimizeVoiceStage(); });

  renderAll();
  renderVoiceStage();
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
  speakForAgent = null,
  decideApprovalForAgent = null,
  geminiKeys = () => [],
  geminiLiveModel = () => "",
  geminiBaseUrl = () => "https://generativelanguage.googleapis.com",
  fetchImpl = fetch,
}) {
  const q = (sql) => db.prepare(sql);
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
  `);

  try {
    const cols = db.prepare("PRAGMA table_info(dot_agents)").all();
    if (!cols.some((c) => c.name === "mobile_token_ver")) {
      db.exec("ALTER TABLE dot_agents ADD COLUMN mobile_token_ver INTEGER DEFAULT 1");
    }
  } catch {}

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

  function issueDeviceToken(agent, label = "Android APK") {
    const rawTok = "gma_" + rid(24).replace(/[^a-zA-Z0-9]/g, "") + hashToken(agent.id + Date.now() + rid(8)).slice(0, 16);
    const id = "DT" + rid(8).toUpperCase();
    q("INSERT INTO dot_agent_device_tokens(id, agent_id, owner_id, token_hash, label) VALUES(?,?,?,?,?)")
      .run(id, agent.id, agent.owner_id, hashToken(rawTok), clip(label, 60));
    return rawTok;
  }

  function extractReqToken(req, url) {
    const authHdr = String(req?.headers?.authorization || "");
    const bearer = authHdr.startsWith("Bearer ") ? authHdr.slice(7).trim() : "";
    const devHdr = String(req?.headers?.["x-agent-device-token"] || "").trim();
    const qTok = String(url?.searchParams?.get("t") || "").trim();
    return { bearer, devHdr, qTok };
  }

  function resolveAuthorizedAgent(agentId, { req, user, url }) {
    const a = q("SELECT * FROM dot_agents WHERE id=?").get(String(agentId || ""));
    need(a, 404, "Kişisel ajan bulunamadı.");
    if (user && user.id === a.owner_id) {
      return { agent: a, ownerUser: user, scopedToken: signAppToken(a) };
    }
    const { bearer, devHdr, qTok } = extractReqToken(req, url);
    if (verifyAppToken(a, qTok) || verifyAppToken(a, devHdr) || verifyAppToken(a, bearer)) {
      const ownerRow = q("SELECT id, email, name FROM users WHERE id=?").get(a.owner_id) || { id: a.owner_id, email: "" };
      return { agent: a, ownerUser: ownerRow, scopedToken: qTok || devHdr || bearer };
    }
    for (const candidate of [devHdr, bearer].filter((x) => x.startsWith("gma_"))) {
      const tokRow = q("SELECT * FROM dot_agent_device_tokens WHERE agent_id=? AND token_hash=? AND revoked=0").get(a.id, hashToken(candidate));
      if (tokRow) {
        try { q("UPDATE dot_agent_device_tokens SET last_used=datetime('now') WHERE id=?").run(tokRow.id); } catch {}
        const ownerRow = q("SELECT id, email, name FROM users WHERE id=?").get(a.owner_id) || { id: a.owner_id, email: "" };
        return { agent: a, ownerUser: ownerRow, scopedToken: signAppToken(a) };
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

  async function buildHomePayload(a) {
    const mobileUi = normalizeMobileUi(jparse(a.mobile_ui_json, {}), { category: a.category, name: a.name, goal: a.persona });
    const mailItems = await loadUserMailRows(a.owner_id);
    const unreadCount = mailItems.filter((m) => m.unread).length;

    let approvals = [];
    try {
      approvals = q("SELECT id, kind, summary, created FROM dot_factory_approvals WHERE agent_id=? AND owner_id=? AND status='pending' ORDER BY created DESC LIMIT 4")
        .all(a.id, a.owner_id);
    } catch {}

    let turns = [];
    try {
      turns = q("SELECT id, role, text, a2ui_json, created FROM dot_factory_turns WHERE agent_id=? AND owner_id=? ORDER BY id DESC LIMIT 12")
        .all(a.id, a.owner_id);
    } catch {}

    const cards = [];
    for (const t of turns) {
      if (t.role !== "dot") continue;
      const a2 = jparse(t.a2ui_json, null);
      if (a2 && a2.title) {
        cards.push({
          id: "t-" + t.id,
          badge: a2.badge || "Asistan",
          tone: a2.requiresApproval ? "blue" : "green",
          title: a2.title,
          subtitle: a2.subtitle || t.text,
          kpis: a2.kpis || [],
          items: a2.items || [],
        });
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
        badge: "Gemini Tarzı Asistan",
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

    const rawPerms = jparse(a.permissions_json, {}) || {};
    const safePerms = {
      read_records: rawPerms.read_records !== false,
      write_records: rawPerms.write_records !== false,
      create_modules: rawPerms.create_modules !== false,
      evolve_schema: rawPerms.evolve_schema !== false,
      summarize_mail: rawPerms.summarize_mail !== false,
      require_approval_external: true,
      require_approval_money: true,
      require_approval_archive: true,
    };
    const activeModel = resolveMobileAiModel(mobileUi.aiModel);

    let feed = [];
    let totalAudits = 0;
    let blockedCount = 0;
    let approvedCount = 0;
    try {
      const audits = q("SELECT id, kind, summary, created FROM dot_factory_audit WHERE agent_id=? AND owner_id=? ORDER BY id DESC LIMIT 10")
        .all(a.id, a.owner_id);
      const badgeForKind = (k) => {
        if (k === "guard_blocked") return "Kalkan";
        if (k === "approval_granted") return "Onaylandı";
        if (k === "approval_rejected") return "Reddedildi";
        if (k === "passport_updated") return "Pasaport";
        if (k === "radar_refreshed") return "Radar";
        if (k === "self_evolve" || k === "ui_evolved") return "Gelişti";
        return "İşlem";
      };
      feed = audits.map((ev) => ({
        title: clipPlainText(ev.summary, 90),
        subtitle: ev.created,
        kind: ev.kind,
        badge: badgeForKind(ev.kind),
      }));
      totalAudits = Number(q("SELECT COUNT(*) n FROM dot_factory_audit WHERE agent_id=? AND owner_id=?").get(a.id, a.owner_id)?.n || feed.length);
      blockedCount = Number(q("SELECT COUNT(*) n FROM dot_factory_audit WHERE agent_id=? AND owner_id=? AND kind='guard_blocked'").get(a.id, a.owner_id)?.n || 0);
      approvedCount = Number(q("SELECT COUNT(*) n FROM dot_factory_approvals WHERE agent_id=? AND owner_id=? AND status='approved'").get(a.id, a.owner_id)?.n || 0);
    } catch {}

    const activeRadarTopics = resolveMobileRadarTopics(mobileUi.radarTopics, a);
    let radar = null;
    try {
      const lastRadar = q("SELECT a2ui_json, created FROM dot_factory_turns WHERE agent_id=? AND owner_id=? AND channel='radar' ORDER BY id DESC LIMIT 1")
        .get(a.id, a.owner_id);
      const parsed = jparse(lastRadar?.a2ui_json, null);
      if (parsed && Array.isArray(parsed.items) && parsed.items.length) {
        const sameTopics = Array.isArray(parsed.topics) && parsed.topics.join(",") === activeRadarTopics.join(",");
        if (sameTopics) {
          radar = {
            ...parsed,
            topics: activeRadarTopics,
            availableTopics: MOBILE_RADAR_TOPICS.map((t) => ({ id: t.id, label: t.label })),
            updatedAt: parsed.updatedAt || lastRadar.created || "",
          };
        }
      }
    } catch {}
    if (!radar) {
      const fallbackDigest = buildSectorRadarDigest({ topics: activeRadarTopics, agentName: a.name });
      radar = {
        ...fallbackDigest,
        availableTopics: MOBILE_RADAR_TOPICS.map((t) => ({ id: t.id, label: t.label })),
      };
    }

    const trustPassport = {
      shieldScore: "%100 Korumalı",
      aiModel: {
        id: activeModel.id,
        name: activeModel.name,
        shortName: activeModel.shortName,
        provider: activeModel.provider,
        badge: activeModel.badge,
      },
      guards: [
        { id: "require_approval_external", label: "Dış Mesaj & E-Posta", locked: true },
        { id: "require_approval_money", label: "Ödeme & Para Hareketi", locked: true },
        { id: "require_approval_archive", label: "Kayıt Silme / Arşiv", locked: true },
      ],
      permissions: [
        { key: "read_records", label: "Kayıt Okuma", desc: "Kendi modüllerindeki verileri özetler", enabled: safePerms.read_records },
        { key: "write_records", label: "Kayıt Yazma", desc: "Sesle veya yazıyla yeni not/kayıt ekler", enabled: safePerms.write_records },
        { key: "summarize_mail", label: "Posta Özetleme", desc: "Gelen kutusundan acil maddeleri ayırır", enabled: safePerms.summarize_mail },
        { key: "create_modules", label: "Modül Kurma", desc: "İhtiyaca göre yeni takip ekranı oluşturur", enabled: safePerms.create_modules },
        { key: "evolve_schema", label: "Şema Geliştirme", desc: "Mevcut modüllere veri silmeden alan ekler", enabled: safePerms.evolve_schema },
      ],
      stats: {
        totalAudits,
        blockedCount,
        approvedCount,
        pendingCount: approvals.length,
      },
    };

    const activeVoice = resolveMobileVoiceStyle(mobileUi.voiceStyle || a.voice_style);

    return {
      agent: {
        id: a.id,
        name: a.name,
        roleTitle: a.role_title,
        cloudActive: !!a.cloud_active,
        surfaceTheme: mobileUi.surfaceTheme,
        colorPalette: mobileUi.colorPalette,
        aiModel: activeModel.id,
        voiceStyle: activeVoice.id,
        voiceName: activeVoice.voiceName,
        radarTopics: activeRadarTopics,
      },
      mail: { unreadCount, items: mailItems },
      approvals,
      cards,
      capabilities: Object.entries(safePerms).filter(([, v]) => !!v).map(([k]) => k),
      trustPassport,
      radar,
      feed,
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
    const { agent: a, scopedToken } = resolveAuthorizedAgent(params.id, { req, user, url });
    const urls = buildPackageUrls(a);
    const mobileUi = normalizeMobileUi(jparse(a.mobile_ui_json, {}), { category: a.category, name: a.name, goal: a.persona });
    const initialData = await buildHomePayload(a);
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
      initialData,
    });
    res.writeHead(200, {
      ...(cors || {}),
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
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
    const icon180 = generateAgentIconPng(iconOpts);
    const plist = buildIosMobileConfig({
      agent: a,
      appUrl: urls.standaloneAppUrl,
      iconPng: icon180,
      organization: "Gitmapp",
    });
    const buf = Buffer.from(plist, "utf8");
    res.writeHead(200, {
      ...(cors || {}),
      "Content-Type": "application/x-apple-aspen-config; charset=utf-8",
      "Content-Length": buf.length,
      "Content-Disposition": `attachment; filename="${urls.slug}-ios.mobileconfig"`,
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

  route("GET", "/api/dot-factory/mobile/:id/home", async ({ req, user, params, url }) => {
    const { agent: a } = resolveAuthorizedAgent(params.id, { req, user, url });
    return await buildHomePayload(a);
  });

  route("POST", "/api/dot-factory/mobile/:id/speak", async ({ req, user, params, url, body }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    need(typeof speakForAgent === "function", 503, "Konuşma servisi şu an hazır değil.");
    const res = await speakForAgent({ user: ownerUser, agentId: a.id, body: body || {} });
    const home = await buildHomePayload(a);
    const a2 = res?.a2ui || null;
    const card = a2
      ? {
          id: "live-" + Date.now().toString(36),
          badge: a2.badge || "Yanıt",
          tone: a2.requiresApproval ? "blue" : "green",
          title: a2.title || a.name,
          subtitle: a2.subtitle || res.reply,
          kpis: a2.kpis || [],
          items: a2.items || [],
        }
      : {
          id: "live-" + Date.now().toString(36),
          badge: "Asistan",
          tone: "blue",
          title: clipPlainText(a.name, 40),
          subtitle: res?.reply || "",
        };
    return { ok: true, reply: res?.reply || "", card, home };
  });

  route("POST", "/api/dot-factory/mobile/:id/live-token", async ({ req, user, params, url, body }) => {
    const { agent: a } = resolveAuthorizedAgent(params.id, { req, user, url });
    const keys = typeof geminiKeys === "function" ? geminiKeys({ id: a.owner_id }) : [];
    const sysText = [
      `Sen ${clipPlainText(a.name, 50)} adında kişisel yapay zekâ asistanısın.`,
      a.role_title ? `Görevin: ${clipPlainText(a.role_title, 120)}.` : "",
      a.persona ? `Kişilik & Amaç: ${clipPlainText(a.persona, 400)}.` : "",
      "Yalnızca Türkçe, kısa, net ve doğal konuş. Tasarım veya yönetim aracı anlatma; kullanıcının e-postalarını, notlarını ve günlük işlerini sade kartlarla özetle.",
    ].filter(Boolean).join("\n");

    const uiCfg = jparse(a.mobile_ui_json, {}) || {};
    const voiceObj = resolveMobileVoiceStyle(body?.voiceStyle || uiCfg.voiceStyle || a.voice_style);

    const tok = await mintGeminiLiveToken({
      apiKeys: keys,
      baseUrl: typeof geminiBaseUrl === "function" ? geminiBaseUrl() : "https://generativelanguage.googleapis.com",
      model: typeof geminiLiveModel === "function" ? geminiLiveModel() : "",
      systemInstruction: sysText,
      voiceName: voiceObj.voiceName,
      resumptionHandle: String(body?.resumptionHandle || ""),
      fetchImpl,
    });
    return { ...tok, voiceStyle: voiceObj.id, voiceName: voiceObj.voiceName };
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

  route("POST", "/api/dot-factory/mobile/:id/passport", async ({ req, user, params, url, body }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    const curPerms = jparse(a.permissions_json, {}) || {};
    const nextPerms = {
      read_records: curPerms.read_records !== false,
      write_records: curPerms.write_records !== false,
      create_modules: curPerms.create_modules !== false,
      evolve_schema: curPerms.evolve_schema !== false,
      summarize_mail: curPerms.summarize_mail !== false,
      require_approval_external: true,
      require_approval_money: true,
      require_approval_archive: true,
    };
    const SAFE_KEYS = ["read_records", "write_records", "create_modules", "evolve_schema", "summarize_mail"];
    const changes = [];

    if (body?.permissions && typeof body.permissions === "object") {
      for (const k of SAFE_KEYS) {
        if (typeof body.permissions[k] === "boolean" && body.permissions[k] !== nextPerms[k]) {
          nextPerms[k] = body.permissions[k];
          changes.push(`${k}=${nextPerms[k] ? "açık" : "kapalı"}`);
        }
      }
    }

    const curUi = normalizeMobileUi(jparse(a.mobile_ui_json, {}), {
      category: a.category,
      atmosphere: a.atmosphere,
      name: a.name,
      goal: a.persona,
    });
    const nextUi = { ...curUi };
    if (typeof body?.aiModel === "string" && body.aiModel.trim()) {
      const resolved = resolveMobileAiModel(body.aiModel);
      if (resolved.id !== curUi.aiModel) {
        nextUi.aiModel = resolved.id;
        changes.push(`model=${resolved.name}`);
      }
    }
    let nextVoiceStyle = curUi.voiceStyle || resolveMobileVoiceStyle(a.voice_style).id;
    if (typeof body?.voiceStyle === "string" && body.voiceStyle.trim()) {
      const resolvedVoice = resolveMobileVoiceStyle(body.voiceStyle);
      if (resolvedVoice.id !== nextVoiceStyle) {
        nextVoiceStyle = resolvedVoice.id;
        nextUi.voiceStyle = resolvedVoice.id;
        changes.push(`ses=${resolvedVoice.label}`);
      }
    }
    if (Array.isArray(body?.radarTopics)) {
      const resolvedTopics = resolveMobileRadarTopics(body.radarTopics, a);
      if (resolvedTopics.join(",") !== (curUi.radarTopics || []).join(",")) {
        nextUi.radarTopics = resolvedTopics;
        changes.push(`radar=${resolvedTopics.join("+")}`);
      }
    }

    const stamp = new Date().toISOString().replace("T", " ").slice(0, 19);
    q("UPDATE dot_agents SET permissions_json=?, mobile_ui_json=?, voice_style=?, version=COALESCE(version,1)+1, updated=? WHERE id=?")
      .run(JSON.stringify(nextPerms), JSON.stringify(nextUi), nextVoiceStyle, stamp, a.id);

    if (changes.length) {
      try {
        q("INSERT INTO dot_factory_audit(owner_id, agent_id, kind, summary) VALUES(?,?,?,?)")
          .run(ownerUser.id, a.id, "passport_updated", clip(`Güven Pasaportu güncellendi: ${changes.join(", ")}`, 240));
      } catch {}
    }

    const updatedAgent = q("SELECT * FROM dot_agents WHERE id=?").get(a.id) || a;
    const home = await buildHomePayload(updatedAgent);
    return {
      ok: true,
      summary: changes.length ? `Güven pasaportu güncellendi (${changes.join(" · ")})` : "Güven pasaportu güncel.",
      trustPassport: home.trustPassport,
      radar: home.radar,
      home,
    };
  });

  route("POST", "/api/dot-factory/mobile/:id/radar/refresh", async ({ req, user, params, url, body }) => {
    const { agent: a, ownerUser } = resolveAuthorizedAgent(params.id, { req, user, url });
    const curUi = normalizeMobileUi(jparse(a.mobile_ui_json, {}), {
      category: a.category,
      atmosphere: a.atmosphere,
      name: a.name,
      goal: a.persona,
    });
    const activeTopics = Array.isArray(body?.radarTopics)
      ? resolveMobileRadarTopics(body.radarTopics, a)
      : resolveMobileRadarTopics(curUi.radarTopics, a);

    if (Array.isArray(body?.radarTopics) && activeTopics.join(",") !== (curUi.radarTopics || []).join(",")) {
      const stamp = new Date().toISOString().replace("T", " ").slice(0, 19);
      const nextUi = { ...curUi, radarTopics: activeTopics };
      q("UPDATE dot_agents SET mobile_ui_json=?, version=COALESCE(version,1)+1, updated=? WHERE id=?")
        .run(JSON.stringify(nextUi), stamp, a.id);
    }

    const digest = await fetchSectorRadarDigest({
      topics: activeTopics,
      agentName: a.name,
      fetchImpl,
    });

    try {
      q("INSERT INTO dot_factory_turns(owner_id, agent_id, role, channel, text, surface_json, a2ui_json) VALUES(?,?,?,?,?,?,?)")
        .run(ownerUser.id, a.id, "dot", "radar", digest.summary, JSON.stringify({ kind: "sector_radar" }), JSON.stringify(digest));
    } catch {}
    try {
      q("INSERT INTO dot_factory_audit(owner_id, agent_id, kind, summary) VALUES(?,?,?,?)")
        .run(ownerUser.id, a.id, "radar_refreshed", clip(digest.summary, 240));
    } catch {}

    const updatedAgent = q("SELECT * FROM dot_agents WHERE id=?").get(a.id) || a;
    const home = await buildHomePayload(updatedAgent);
    return {
      ok: true,
      summary: digest.summary,
      radar: home.radar,
      home,
    };
  });

  return {
    verifyAppToken,
    signAppToken,
    buildPackageUrls,
    buildHomePayload,
  };
}
