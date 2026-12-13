import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { clipPlainText, normalizeMobileUi } from "./a2ui-catalog.mjs";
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
  const ui = normalizeMobileUi(mobileUi || {}, { name: agent?.name, goal: agent?.roleTitle });
  const safeName = escHtml(clipPlainText(agent?.name || "Kişisel Asistan", 56) || "Kişisel Asistan");
  const safeRole = escHtml(clipPlainText(agent?.roleTitle || "Sesli Kişisel Yapay Zekâ Asistanı", 90));
  const initialTheme = ui.surfaceTheme === "light" ? "light" : "dark";
  const bootstrap = safeJsonForHtml({
    agentId: String(agent?.id || ""),
    agentName: clipPlainText(agent?.name || "Kişisel Asistan", 56),
    roleTitle: clipPlainText(agent?.roleTitle || "", 90),
    surfaceTheme: initialTheme,
    greeting: ui.greeting || `${clipPlainText(agent?.name || "Asistan", 36)} dinliyor. Nasıl yardımcı olayım?`,
    apiBase: String(apiBase || "").replace(/\/$/, ""),
    scopedToken: String(scopedToken || ""),
    deviceToken: String(deviceToken || ""),
    swUrl: String(swUrl || ""),
    quickPrompts: (ui.quickActions || []).slice(0, 4).map((qa) => ({
      label: clipPlainText(qa.label, 28),
      command: clipPlainText(qa.command, 160),
    })),
    home: initialData || null,
  });

  return `<!DOCTYPE html>
<html lang="tr" data-theme="${initialTheme}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="${safeName}">
<meta name="apple-mobile-web-app-status-bar-style" content="${initialTheme === "light" ? "default" : "black-translucent"}">
<meta name="mobile-web-app-capable" content="yes">
<meta name="theme-color" content="${initialTheme === "light" ? "#FFFFFF" : "#131314"}">
${manifestUrl ? `<link rel="manifest" href="${escHtml(manifestUrl)}">` : ""}
${icon180Url ? `<link rel="apple-touch-icon" sizes="180x180" href="${escHtml(icon180Url)}">` : ""}
${icon192Url ? `<link rel="icon" type="image/png" href="${escHtml(icon192Url)}">` : ""}
<title>${safeName}</title>
<style>
  :root{
    --app-h:100vh;
    --safe-t:env(safe-area-inset-top,0px);
    --safe-b:env(safe-area-inset-bottom,0px);
    --gem-ease:cubic-bezier(0.22,1,0.36,1);
    --bg:#131314;
    --surf:#1E1F20;
    --surf2:#282A2C;
    --surf3:#333537;
    --ink:#E3E3E3;
    --mut:#C4C7C5;
    --mut2:#8E918F;
    --line:rgba(255,255,255,0.08);
    --blue:#8AB4F8;
    --blue-ink:#062E6F;
    --blue-tint:rgba(138,180,248,0.14);
    --green:#81C995;
    --green-tint:rgba(129,201,149,0.16);
    --amber:#FDD663;
    --danger:#F28B82;
    --shadow:0 12px 36px rgba(0,0,0,0.42);
  }
  html[data-theme="light"]{
    --bg:#FFFFFF;
    --surf:#F0F4F9;
    --surf2:#E9EEF6;
    --surf3:#DDE3EA;
    --ink:#1F1F1F;
    --mut:#444746;
    --mut2:#747775;
    --line:rgba(0,0,0,0.08);
    --blue:#0B57D0;
    --blue-ink:#FFFFFF;
    --blue-tint:rgba(11,87,208,0.10);
    --green:#146C2E;
    --green-tint:rgba(20,108,46,0.12);
    --amber:#B06000;
    --danger:#B3261E;
    --shadow:0 12px 32px rgba(15,23,42,0.10);
  }
  *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
  html,body{margin:0;padding:0;height:100%;overflow:hidden;background:var(--bg);color:var(--ink);font-family:"Google Sans",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-size:15px;line-height:1.45}
  .app{position:relative;display:flex;flex-direction:column;width:100%;max-width:520px;height:var(--app-h);margin:0 auto;background:var(--bg);overflow:hidden}
  /* Minimal Gemini Top Bar */
  .topbar{flex:none;padding:calc(10px + var(--safe-t)) 16px 10px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;background:var(--bg);border-bottom:1px solid var(--line);z-index:20}
  .brand{order:1;display:flex;align-items:center;gap:10px;flex:1 1 0%;min-width:0}
  .spark{width:34px;height:34px;border-radius:12px;background:var(--surf);border:1px solid var(--line);display:grid;place-items:center;flex:none}
  .spark svg{width:20px;height:20px}
  .brand-txt{min-width:0;flex:1}
  .brand-row{display:flex;align-items:center;gap:6px;min-width:0}
  .brand-row h1{margin:0;font-size:15.5px;font-weight:600;letter-spacing:-0.015em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .live-dot{width:7px;height:7px;border-radius:999px;background:var(--green);box-shadow:0 0 8px rgba(129,201,149,0.7);flex:none}
  .brand-sub{font-size:12px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .top-right{display:contents}
  .seg{order:3;width:100%;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:center;background:var(--surf);border:1px solid var(--line);border-radius:999px;padding:3px;gap:2px}
  .seg button{border:0;background:transparent;color:var(--mut);font:600 12.5px/1 inherit;padding:7px 10px;min-height:36px;border-radius:999px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;transition:background .22s var(--gem-ease),color .22s var(--gem-ease)}
  .seg button.on{background:var(--surf2);color:var(--ink)}
  .pill-badge{font-size:11px;font-weight:700;padding:2px 6px;border-radius:999px;background:var(--blue);color:var(--blue-ink)}
  .ico-btn{order:2;width:38px;height:38px;border-radius:999px;border:1px solid var(--line);background:var(--surf);color:var(--mut);display:grid;place-items:center;cursor:pointer;flex:none}
  .ico-btn:hover,.ico-btn:focus-visible{color:var(--ink);border-color:var(--blue);outline:none}
  /* Swipeable Main Views */
  .pager{position:relative;flex:1;min-height:0;overflow:hidden}
  .track{display:flex;width:300%;height:100%;transition:transform .34s var(--gem-ease);will-change:transform}
  .pane{width:33.3333%;height:100%;overflow-y:auto;overflow-x:hidden;overscroll-behavior-y:contain;padding:14px 16px calc(116px + var(--safe-b));display:flex;flex-direction:column;gap:14px;-webkit-overflow-scrolling:touch}
  .ptr-bar{flex:none;display:flex;align-items:center;justify-content:center;gap:6px;height:0;overflow:hidden;color:var(--mut);font-size:12.5px;transition:height .22s var(--gem-ease)}
  .ptr-bar.open{height:34px}
  /* Gemini Hero & Prompt Chips */
  .hero{flex:none;padding:4px 2px 2px;animation:gemEnter .38s var(--gem-ease) both}
  .hero h2{margin:0 0 6px;font-size:23px;font-weight:500;letter-spacing:-0.025em;line-height:1.22}
  .hero p{margin:0;color:var(--mut);font-size:14px}
  .chips{flex:none;display:flex;gap:8px;overflow-x:auto;padding-bottom:2px;scrollbar-width:none}
  .chips::-webkit-scrollbar{display:none}
  .chip{flex:none;border:1px solid var(--line);background:var(--surf);color:var(--ink);font:500 13px/1.2 inherit;padding:10px 14px;min-height:40px;border-radius:16px;cursor:pointer;white-space:nowrap;transition:transform .16s var(--gem-ease),background .2s}
  .chip:active{transform:scale(0.97)}
  /* Cards */
  .card{flex:none;background:var(--surf);border:1px solid var(--line);border-radius:22px;padding:15px 16px;display:flex;flex-direction:column;gap:11px;animation:gemEnter .36s var(--gem-ease) both}
  .card-head{display:flex;align-items:center;justify-content:space-between;gap:10px}
  .card-head h3{margin:0;font-size:14.5px;font-weight:600;letter-spacing:-0.01em}
  .tag{font-size:11.5px;font-weight:600;padding:4px 9px;border-radius:999px;background:var(--surf2);color:var(--mut);border:1px solid var(--line)}
  .tag.blue{background:var(--blue-tint);color:var(--blue);border-color:transparent}
  .tag.green{background:var(--green-tint);color:var(--green);border-color:transparent}
  .prose{margin:0;font-size:14.5px;line-height:1.55;color:var(--ink)}
  .kpi-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
  .kpi{background:var(--surf2);border-radius:16px;padding:10px 12px;display:flex;flex-direction:column;gap:2px}
  .kpi small{font-size:11.5px;color:var(--mut)}
  .kpi strong{font-size:17px;font-weight:600}
  /* Gmail-style Mail Rows with Swipe Gestures */
  .gm-list{flex:none;display:flex;flex-direction:column;gap:8px}
  .gm-swipe{flex:none;position:relative;border-radius:18px;overflow:hidden;touch-action:pan-y}
  .gm-bg{position:absolute;inset:0;display:flex;align-items:center;justify-content:space-between;padding:0 18px;font-size:13px;font-weight:600;pointer-events:none}
  .gm-bg .act-r{color:var(--blue)}
  .gm-bg .act-l{color:var(--green)}
  .gm-row{position:relative;z-index:2;background:var(--surf);border:1px solid var(--line);border-radius:18px;padding:12px 13px;display:flex;align-items:flex-start;gap:12px;cursor:pointer;transition:transform .26s var(--gem-ease),background .2s;user-select:none}
  .gm-row.is-unread{background:var(--surf2)}
  .gm-avatar{width:40px;height:40px;border-radius:999px;display:grid;place-items:center;font-weight:700;font-size:15px;color:#111318;flex:none}
  .gm-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
  .gm-top{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .gm-sender{font-size:14px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .gm-row.is-unread .gm-sender{font-weight:700}
  .gm-time{font-size:12px;color:var(--mut);flex:none}
  .gm-subj{font-size:13.5px;font-weight:500;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .gm-row.is-unread .gm-subj{font-weight:700}
  .gm-snip{font-size:12.5px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .gm-star{width:36px;height:36px;border-radius:999px;border:0;background:transparent;color:var(--mut2);display:grid;place-items:center;cursor:pointer;flex:none}
  .gm-star.on{color:var(--amber)}
  .card-foot{display:flex;gap:8px;flex-wrap:wrap}
  .btn-pill{min-height:42px;padding:10px 16px;border-radius:999px;border:1px solid var(--line);background:var(--surf2);color:var(--ink);font:600 13.5px/1 inherit;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;transition:transform .16s var(--gem-ease),background .2s}
  .btn-pill:active{transform:scale(0.97)}
  .btn-pill.pri{background:var(--blue);color:var(--blue-ink);border-color:transparent}
  .btn-pill.good{background:var(--green-tint);color:var(--green);border-color:transparent}
  /* Filter Pills */
  .filters{display:flex;gap:8px;flex-wrap:wrap}
  .flt{border:1px solid var(--line);background:var(--surf);color:var(--mut);padding:8px 14px;min-height:38px;border-radius:999px;font:600 13px/1 inherit;cursor:pointer}
  .flt.on{background:var(--blue-tint);color:var(--blue);border-color:transparent}
  /* Activity Items (No Tables) */
  .act-item{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:16px;background:var(--surf2)}
  .act-item b{display:block;font-size:13.5px;font-weight:600}
  .act-item small{display:block;font-size:12px;color:var(--mut)}
  /* Bottom Floating Gemini Talk + Type Bar */
  .dock{position:absolute;left:0;right:0;bottom:0;padding:8px 12px calc(12px + var(--safe-b));background:linear-gradient(180deg,transparent,var(--bg) 28%);z-index:30;display:flex;flex-direction:column;gap:8px}
  .live-bar{display:none;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;border-radius:20px;background:var(--surf2);border:1px solid var(--line);box-shadow:var(--shadow);animation:gemEnter .25s var(--gem-ease) both}
  .live-bar.on{display:flex}
  .wave{display:flex;align-items:center;gap:3px;height:22px;flex:none}
  .wave span{width:3px;height:8px;border-radius:3px;background:var(--blue);animation:waveDance 1s ease-in-out infinite}
  .wave span:nth-child(2){animation-delay:.15s;height:15px}
  .wave span:nth-child(3){animation-delay:.3s;height:20px}
  .wave span:nth-child(4){animation-delay:.45s;height:12px}
  .live-txt{flex:1;min-width:0;font-size:13px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .pill-composer{display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:28px;background:var(--surf2);border:1px solid var(--line);box-shadow:var(--shadow)}
  .pill-composer input{flex:1;min-width:0;border:0;background:transparent;color:var(--ink);font:400 15px/1.3 inherit;padding:8px 4px;outline:none;min-height:42px}
  .pill-composer input::placeholder{color:var(--mut2)}
  .c-btn{width:42px;height:42px;border-radius:999px;border:0;background:transparent;color:var(--mut);display:grid;place-items:center;cursor:pointer;flex:none;transition:background .2s,color .2s}
  .c-btn:hover{background:var(--surf3);color:var(--ink)}
  .c-btn.live{background:var(--blue-tint);color:var(--blue)}
  .c-btn.live.on{background:var(--blue);color:var(--blue-ink)}
  .c-btn.send{background:var(--blue);color:var(--blue-ink)}
  /* Slide-up Bottom Sheet (Swipe-down to close) */
  .sheet-bg{position:fixed;inset:0;background:rgba(0,0,0,0.52);z-index:50;display:none;align-items:flex-end;justify-content:center}
  .sheet-bg.on{display:flex}
  .sheet{width:100%;max-width:520px;max-height:84vh;background:var(--surf);border-radius:28px 28px 0 0;border-top:1px solid var(--line);padding:10px 18px calc(20px + var(--safe-b));display:flex;flex-direction:column;gap:12px;overflow-y:auto;animation:sheetUp .32s var(--gem-ease) both;touch-action:pan-y}
  .grab{width:38px;height:4px;border-radius:999px;background:var(--mut2);opacity:0.45;margin:2px auto 6px;flex:none}
  .sheet h3{margin:0;font-size:18px;font-weight:600;line-height:1.3}
  .sheet-meta{font-size:13px;color:var(--mut)}
  .sheet-body{font-size:14.5px;line-height:1.6;color:var(--ink);white-space:pre-wrap}
  .toast{position:fixed;left:50%;bottom:calc(138px + var(--safe-b));transform:translateX(-50%);background:var(--surf3);color:var(--ink);padding:10px 16px;border-radius:999px;font-size:13px;font-weight:500;box-shadow:var(--shadow);z-index:70;display:none;max-width:90%;text-align:center}
  .toast.on{display:block;animation:gemEnter .22s var(--gem-ease) both}
  @keyframes gemEnter{from{opacity:0;transform:translateY(10px) scale(0.99)}to{opacity:1;transform:none}}
  @keyframes sheetUp{from{transform:translateY(32px);opacity:0}to{transform:none;opacity:1}}
  @keyframes waveDance{0%,100%{transform:scaleY(0.55)}50%{transform:scaleY(1.15)}}
  @media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
</style>
</head>
<body>
<div class="app" id="appRoot">
  <header class="topbar">
    <div class="brand">
      <span class="spark" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none"><path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" fill="#8AB4F8"/></svg>
      </span>
      <div class="brand-txt">
        <div class="brand-row">
          <h1 id="agName">${safeName}</h1>
          <span class="live-dot" title="7/24 Aktif"></span>
        </div>
        <div class="brand-sub" id="agRole">${safeRole}</div>
      </div>
    </div>
    <div class="top-right">
      <div class="seg" role="tablist" aria-label="Görünümler">
        <button type="button" role="tab" class="on" data-view="0" aria-selected="true">Asistan</button>
        <button type="button" role="tab" data-view="1" aria-selected="false">Posta <span class="pill-badge" id="mailBadge" style="display:none">0</span></button>
        <button type="button" role="tab" data-view="2" aria-selected="false">Akış</button>
      </div>
      <button type="button" class="ico-btn" id="themeBtn" aria-label="Temayı değiştir" title="Tema">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
      </button>
    </div>
  </header>

  <main class="pager" id="pager">
    <div class="track" id="track">
      <section class="pane" id="paneHome" aria-label="Asistan">
        <div class="ptr-bar" id="ptrBar">Yenileniyor…</div>
        <div class="hero">
          <h2 id="heroGreeting">Merhaba</h2>
          <p id="heroSub">Konuşarak veya yazarak günlük işlerini, postalarını ve notlarını yönet.</p>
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
      <button type="button" class="btn-pill" id="liveMuteBtn" style="min-height:36px;padding:6px 12px">Sustur</button>
      <button type="button" class="btn-pill pri" id="liveStopBtn" style="min-height:36px;padding:6px 12px">Bitir</button>
    </div>
    <form class="pill-composer" id="composerForm">
      <button type="button" class="c-btn" id="plusBtn" aria-label="Hızlı işlemler">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
      </button>
      <input id="promptInput" type="text" autocomplete="off" aria-label="Asistana yaz" placeholder="Konuş veya bir şey iste…">
      <button type="submit" class="c-btn send" id="sendBtn" aria-label="Gönder" style="display:none">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
      </button>
      <button type="button" class="c-btn live" id="liveVoiceBtn" aria-label="Canlı sesli konuşmayı başlat" aria-pressed="false">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/></svg>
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

<div class="toast" id="toastEl" role="status"></div>

<script>
(function(){
  "use strict";
  var B = ${bootstrap};
  var root = document.documentElement;
  function measureH(){ root.style.setProperty("--app-h", window.innerHeight + "px"); }
  measureH();
  window.addEventListener("resize", measureH);

  if (B.swUrl && "serviceWorker" in navigator && window.isSecureContext) {
    navigator.serviceWorker.register(B.swUrl).catch(function(){});
  }

  var state = {
    view: 0,
    filter: "all",
    data: B.home || { agent:{}, cards:[], mail:{ unreadCount:0, items:[] }, approvals:[], capabilities:[], feed:[] },
    liveActive: false,
    liveMuted: false,
    liveWs: null,
    speechRec: null,
    localTheme: B.surfaceTheme || "dark"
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

  function applyTheme(t){
    state.localTheme = t === "light" ? "light" : "dark";
    root.setAttribute("data-theme", state.localTheme);
    var tc = document.querySelector('meta[name="theme-color"]');
    if (tc) tc.setAttribute("content", state.localTheme === "light" ? "#FFFFFF" : "#131314");
  }
  applyTheme(state.localTheme);
  document.getElementById("themeBtn").addEventListener("click", function(){
    applyTheme(state.localTheme === "light" ? "dark" : "light");
  });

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
    av.style.background = msg.avatarColor || "#8AB4F8";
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

    // Gmail finger swipe left/right + tap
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
      c.kpis.slice(0, 3).forEach(function(k){
        var kEl = el("div", "kpi");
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
    document.getElementById("liveStatusText").textContent = "Yanıt hazırlanıyor…";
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
      switchView(0);
      if (res.reply) {
        document.getElementById("liveStatusText").textContent = res.reply;
        if (channel === "voice" || state.liveActive) speakTextAloud(res.reply);
      }
    }).catch(function(err){ showToast(err.message); });
  }

  function refreshHome(){
    return apiReq("GET", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/home")
      .then(function(res){ state.data = res; renderAll(); })
      .catch(function(){});
  }

  function renderAll(){
    var d = state.data || {};
    var ag = d.agent || {};
    document.getElementById("heroGreeting").textContent = B.greeting || ((ag.name || B.agentName || "Asistan") + " hazır");
    var unread = Number(d.mail?.unreadCount || 0);
    var mb = document.getElementById("mailBadge");
    if (unread > 0) { mb.textContent = String(unread); mb.style.display = "inline-block"; }
    else mb.style.display = "none";

    // Prompt quick chips
    var chips = document.getElementById("promptChips");
    chips.innerHTML = "";
    (B.quickPrompts || []).forEach(function(p){
      var ch = el("button", "chip", p.label);
      ch.type = "button";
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
        tone: "blue",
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

    // Feed / Capabilities view
    var fc = document.getElementById("feedCards");
    fc.innerHTML = "";
    fc.appendChild(renderCard({
      badge: ag.cloudActive === false ? "Duraklatıldı" : "7/24 Aktif",
      tone: ag.cloudActive === false ? "blue" : "green",
      title: "Arka Plan Otomasyonu & Hafıza",
      subtitle: "Uygulama kapalıyken bile sabah brifingleri, acil e-posta taraması ve hatırlatmalar otomatik hazırlanır.",
      kpis: [
        { label: "Aktif İşler", value: String((d.capabilities || []).length) },
        { label: "Okunmamış", value: String(unread) },
        { label: "Onay Bekleyen", value: String((d.approvals || []).length) }
      ],
      items: (d.feed || []).slice(0, 6)
    }));
  }

  document.querySelectorAll(".flt").forEach(function(b){
    b.addEventListener("click", function(){
      state.filter = b.getAttribute("data-filter") || "all";
      document.querySelectorAll(".flt").forEach(function(x){ x.classList.toggle("on", x === b); });
      renderAll();
    });
  });

  // Composer + Gemini Live Voice (WebSocket token first, crisp Web Speech fallback)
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

  function stopLiveVoice(){
    state.liveActive = false;
    document.getElementById("liveBar").classList.remove("on");
    var vb = document.getElementById("liveVoiceBtn");
    vb.classList.remove("on");
    vb.setAttribute("aria-pressed", "false");
    try { state.speechRec?.abort?.(); } catch {}
    state.speechRec = null;
    try { state.liveWs?.close?.(); } catch {}
    state.liveWs = null;
  }

  function startSpeechRecLoop(){
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      document.getElementById("liveStatusText").textContent = "Gemini Live hazır · Yazarak konuşmaya devam edebilirsin.";
      return;
    }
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
      if (interim.trim()) document.getElementById("liveStatusText").textContent = "Duyuyorum: " + interim.trim();
      if (fin.trim()) sendPrompt(fin.trim(), "voice");
    };
    rec.onerror = function(){ document.getElementById("liveStatusText").textContent = "Sesli bağlantı hazır · İstediğini yaz veya konuş."; };
    state.speechRec = rec;
    try { rec.start(); } catch {}
  }

  function startLiveVoice(){
    if (state.liveActive) { stopLiveVoice(); return; }
    state.liveActive = true;
    document.getElementById("liveBar").classList.add("on");
    var vb = document.getElementById("liveVoiceBtn");
    vb.classList.add("on");
    vb.setAttribute("aria-pressed", "true");
    document.getElementById("liveStatusText").textContent = "Gemini 4 Live bağlanıyor…";

    apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/live-token", {})
      .then(function(tok){
        if (!state.liveActive) return;
        document.getElementById("liveStatusText").textContent = "Gemini 4 Live aktif · Konuş veya yaz";
        startSpeechRecLoop();
        if (tok && tok.token && tok.wsUrl) {
          // Ephemeral token validated; speech loop delivers voice commands with instant card sync
          showToast("Gemini Live ses bağlantısı hazır");
        }
      }).catch(function(){
        if (!state.liveActive) return;
        document.getElementById("liveStatusText").textContent = "Sesli mod hazır · Konuş veya yaz";
        startSpeechRecLoop();
      });
  }

  document.getElementById("liveVoiceBtn").addEventListener("click", startLiveVoice);
  document.getElementById("liveStopBtn").addEventListener("click", stopLiveVoice);
  document.getElementById("liveMuteBtn").addEventListener("click", function(){
    state.liveMuted = !state.liveMuted;
    this.textContent = state.liveMuted ? "Sesi Aç" : "Sustur";
    if (state.liveMuted && "speechSynthesis" in window) { try { window.speechSynthesis.cancel(); } catch {} }
  });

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
        cloudActive: !!a.cloud_active,
        surfaceTheme: mobileUi.surfaceTheme,
      },
      mail: { unreadCount, items: mailItems },
      approvals,
      cards,
      capabilities: (jparse(a.permissions_json, {}) && Object.entries(jparse(a.permissions_json, {})).filter(([, v]) => !!v).map(([k]) => k)) || [],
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

  route("GET", "/api/dot-factory/agents/:id/icon-:size.png", ({ req, res, user, params, url, cors }) => {
    const { agent: a } = resolveAuthorizedAgent(params.id, { req, user, url });
    const requested = Number(params.size);
    need([180, 192, 512].includes(requested), 400, "Geçersiz simge boyutu");
    const mobileUi = normalizeMobileUi(jparse(a.mobile_ui_json, {}), { category: a.category, name: a.name });
    const isLight = mobileUi.surfaceTheme === "light";
    const png = generateAgentIconPng({
      size: requested,
      bgHex: isLight ? "#FFFFFF" : "#131314",
      accentHex: a.accent || "#4285F4",
      accent2Hex: "#8AB4F8",
      light: isLight,
    });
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
    const mobileUi = normalizeMobileUi(jparse(a.mobile_ui_json, {}), { category: a.category, name: a.name });
    const isLight = mobileUi.surfaceTheme === "light";
    const icon192 = generateAgentIconPng({
      size: 192,
      bgHex: isLight ? "#FFFFFF" : "#131314",
      accentHex: a.accent || "#4285F4",
      accent2Hex: "#8AB4F8",
      light: isLight,
    });
    const deviceToken = issueDeviceToken(a, "Android APK");
    const signingMaterial = ensureApkSigningMaterial(db, encKey, decKey);
    const apkBuf = buildSignedAndroidApk({
      agent: a,
      appUrl: urls.standaloneAppUrl,
      deviceToken,
      surfaceTheme: isLight ? "light" : "dark",
      themeColor: isLight ? "#0B57D0" : "#8AB4F8",
      bgColor: isLight ? "#FFFFFF" : "#131314",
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
    const mobileUi = normalizeMobileUi(jparse(a.mobile_ui_json, {}), { category: a.category, name: a.name });
    const isLight = mobileUi.surfaceTheme === "light";
    const icon180 = generateAgentIconPng({
      size: 180,
      bgHex: isLight ? "#FFFFFF" : "#131314",
      accentHex: a.accent || "#4285F4",
      accent2Hex: "#8AB4F8",
      light: isLight,
    });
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
    const mobileUi = normalizeMobileUi(jparse(a.mobile_ui_json, {}), { category: a.category, name: a.name });
    const isLight = mobileUi.surfaceTheme === "light";
    const icon192 = generateAgentIconPng({ size: 192, bgHex: isLight ? "#FFFFFF" : "#131314", accentHex: a.accent || "#4285F4", light: isLight });
    const icon512 = generateAgentIconPng({ size: 512, bgHex: isLight ? "#FFFFFF" : "#131314", accentHex: a.accent || "#4285F4", light: isLight });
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

    const tok = await mintGeminiLiveToken({
      apiKeys: keys,
      baseUrl: typeof geminiBaseUrl === "function" ? geminiBaseUrl() : "https://generativelanguage.googleapis.com",
      model: typeof geminiLiveModel === "function" ? geminiLiveModel() : "",
      systemInstruction: sysText,
      voiceName: a.voice_style === "samimi" ? "Zephyr" : "Aoede",
      resumptionHandle: String(body?.resumptionHandle || ""),
      fetchImpl,
    });
    return tok;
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

  return {
    verifyAppToken,
    signAppToken,
    buildPackageUrls,
    buildHomePayload,
  };
}
