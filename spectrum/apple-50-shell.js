/* Gitmapp Apple 50 — Ortak Apple HIG kabuğu, SVG kapak üreticisi, geliştirme brifi ve çalıştırıcı.
 * Üretilen her uygulama tek dosyada, sıfır ağ/depolama/dış betik bağımlılığıyla çalışır.
 */
(function (root) {
  "use strict";

  const catalog = root.GitmappApple50Catalog || { GROUPS: [], APPS: [] };
  const groups = catalog.GROUPS || [];
  const entries = catalog.APPS || [];
  const registry = new Map();

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[c]));
  }

  function hexToRgb(hex) {
    const clean = String(hex || "#111827").replace("#", "");
    const full = clean.length === 3 ? clean.split("").map((x) => x + x).join("") : clean;
    const n = parseInt(full, 16);
    if (!Number.isFinite(n)) return [17, 24, 39];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function luminance(hex) {
    const [r, g, b] = hexToRgb(hex).map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function onColor(hex) {
    return luminance(hex) > 0.44 ? "#111318" : "#ffffff";
  }

  function register(id, spec) {
    if (!id || !spec) return;
    registry.set(id, spec);
  }

  function find(id) {
    return entries.find((e) => e.id === id || e.key === id) || null;
  }

  const BASE_CSS = `
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;padding:0;min-height:100%}
body{
  font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text",Inter,system-ui,sans-serif;
  background:var(--bg);color:var(--ink);line-height:1.42;
  display:flex;justify-content:center;overflow-wrap:break-word;
  scroll-padding-bottom:calc(88px + env(safe-area-inset-bottom,0px));
}
.ap-shell{
  width:100%;max-width:460px;min-height:100svh;position:relative;
  background:var(--bg);display:flex;flex-direction:column;
  padding-bottom:calc(86px + env(safe-area-inset-bottom,0px));
}
.ap-status{
  position:sticky;top:0;z-index:20;
  padding:calc(8px + env(safe-area-inset-top,0px)) 18px 8px;
  display:flex;align-items:center;justify-content:space-between;
  font-size:12px;font-weight:650;letter-spacing:-0.01em;
  background:color-mix(in srgb,var(--bg) 86%,transparent);
  backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);
}
.ap-island{
  width:92px;height:24px;border-radius:999px;background:#09090b;
  display:flex;align-items:center;justify-content:flex-end;padding:0 8px;gap:5px;
}
.ap-island i{width:6px;height:6px;border-radius:50%;background:var(--accent)}
.ap-signal{display:inline-flex;align-items:center;gap:6px}
.ap-signal svg{display:block;width:15px;height:15px}
.ap-head{padding:8px 18px 12px;display:flex;align-items:flex-end;justify-content:space-between;gap:12px}
.ap-head h1{
  margin:0;font-size:28px;line-height:1.1;font-weight:750;letter-spacing:-0.035em;
  text-wrap:balance;
}
.ap-eyebrow{
  display:flex;align-items:center;gap:6px;font-size:11px;font-weight:650;
  letter-spacing:0.03em;text-transform:uppercase;color:var(--muted);margin-bottom:4px;
}
.ap-icon-badge{
  width:40px;height:40px;border-radius:12px;background:var(--accent);color:var(--on-accent);
  display:grid;place-items:center;flex:none;
}
.ap-icon-badge svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
.ap-main{padding:0 16px 20px;flex:1;display:flex;flex-direction:column;gap:12px}
.ap-panel[hidden]{display:none!important}
.ap-panel{display:flex;flex-direction:column;gap:12px}
.ap-card{
  background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:14px;
}
.ap-card-soft{
  background:var(--card);border:1px solid var(--line);border-radius:16px;padding:12px;
}
.ap-row{display:flex;align-items:center;justify-content:space-between;gap:10px}
.ap-row-wrap{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.ap-col{display:flex;flex-direction:column;gap:6px;min-width:0}
.ap-grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.ap-grid3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.ap-muted{color:var(--muted);font-size:12.5px}
.ap-kpi{font-size:30px;font-weight:750;letter-spacing:-0.04em;line-height:1.05;font-variant-numeric:tabular-nums}
.ap-h2{margin:0;font-size:16px;font-weight:700;letter-spacing:-0.02em;text-wrap:balance}
.ap-h3{margin:0;font-size:13.5px;font-weight:650;letter-spacing:-0.01em}
p{margin:0;text-wrap:pretty}
.ap-btn{
  font:inherit;font-size:13.5px;font-weight:650;cursor:pointer;
  min-height:40px;padding:8px 14px;border-radius:12px;border:1px solid var(--line);
  background:var(--card);color:var(--ink);display:inline-flex;align-items:center;justify-content:center;gap:6px;
  transition:transform .14s ease,opacity .14s ease,background-color .14s ease;
}
.ap-btn:active{transform:scale(0.97)}
.ap-btn:disabled{opacity:.48;cursor:not-allowed}
.ap-btn-primary{background:var(--accent);color:var(--on-accent);border-color:transparent}
.ap-btn-ghost{background:transparent;border-color:var(--line)}
.ap-btn-sm{min-height:36px;padding:6px 11px;font-size:12.5px;border-radius:10px}
.ap-pill{
  font:inherit;font-size:12px;font-weight:650;cursor:pointer;
  min-height:34px;padding:5px 12px;border-radius:999px;
  border:1px solid var(--line);background:var(--surface);color:var(--muted);
  white-space:nowrap;
}
.ap-pill[aria-pressed="true"],.ap-pill.is-active{
  background:var(--accent);color:var(--on-accent);border-color:transparent;
}
.ap-input,.ap-select,.ap-textarea{
  font:inherit;font-size:14px;width:100%;min-height:40px;padding:8px 12px;
  border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink);
}
.ap-textarea{min-height:88px;resize:vertical}
.ap-range{width:100%;accent-color:var(--accent);min-height:28px;cursor:pointer}
.ap-label{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:650;color:var(--muted)}
.ap-list{display:flex;flex-direction:column;gap:8px;margin:0;padding:0;list-style:none}
.ap-item{
  background:var(--surface);border:1px solid var(--line);border-radius:14px;
  padding:11px 12px;display:flex;align-items:center;justify-content:space-between;gap:10px;min-width:0;
}
.ap-item strong{display:block;font-size:14px;line-height:1.25}
.ap-item small{color:var(--muted);font-size:12px}
.ap-badge{
  display:inline-flex;align-items:center;padding:3px 9px;border-radius:999px;
  font-size:11px;font-weight:650;background:color-mix(in srgb,var(--accent) 16%,transparent);color:var(--accent-ink);
  white-space:nowrap;
}
.ap-divider{height:1px;background:var(--line);margin:4px 0}
.ap-tabbar{
  position:fixed;bottom:0;left:50%;transform:translateX(-50%);
  width:100%;max-width:460px;z-index:30;
  padding:8px 12px calc(10px + env(safe-area-inset-bottom,0px));
  background:color-mix(in srgb,var(--surface) 88%,transparent);
  backdrop-filter:blur(22px);-webkit-backdrop-filter:blur(22px);
  border-top:1px solid var(--line);
  display:grid;grid-template-columns:repeat(3,1fr);gap:6px;
}
.ap-tab{
  font:inherit;font-size:11.5px;font-weight:650;border:0;background:transparent;
  color:var(--muted);min-height:46px;padding:6px 4px;border-radius:14px;
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;cursor:pointer;
}
.ap-tab svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.85;stroke-linecap:round;stroke-linejoin:round}
.ap-tab[aria-selected="true"]{
  color:var(--accent-ink);background:color-mix(in srgb,var(--accent) 16%,transparent);
}
.ap-tab:focus-visible,.ap-btn:focus-visible,.ap-pill:focus-visible,.ap-input:focus-visible,.ap-select:focus-visible,.ap-textarea:focus-visible{
  outline:2px solid var(--accent);outline-offset:2px;
}
.ap-toast{
  position:fixed;bottom:calc(78px + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%);
  background:var(--ink);color:var(--bg);padding:8px 14px;border-radius:999px;
  font-size:12.5px;font-weight:600;z-index:40;max-width:calc(100% - 32px);
  opacity:0;pointer-events:none;transition:opacity .18s ease;
}
.ap-toast.show{opacity:1}
.ap-demo-pill{
  font-size:10.5px;font-weight:650;padding:2px 8px;border-radius:999px;
  background:var(--card);border:1px solid var(--line);color:var(--muted);
}
.ap-empty{padding:20px 14px;text-align:center;color:var(--muted);font-size:13px}
.ap-prog{height:8px;border-radius:999px;background:var(--line);overflow:hidden}
.ap-prog>i{display:block;height:100%;border-radius:999px;background:var(--accent);transition:width .24s ease}
.ap-scroll-x{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px}
.ap-scroll-x::-webkit-scrollbar{display:none}
@media(pointer:coarse){
  .ap-btn,.ap-pill,.ap-input,.ap-select,.ap-tab{min-height:44px}
}
@media(prefers-reduced-motion:no-preference){
  .ap-panel:not([hidden]){animation:ap-in .2s ease-out}
  @keyframes ap-in{from{opacity:.55;transform:translateY(4px)}to{opacity:1;transform:none}}
}
@media(prefers-reduced-motion:reduce){
  *{animation:none!important;transition:none!important}
}
`;

  function buildRuntimeHelpers() {
    return `
function $(s,el){return (el||document).querySelector(s)}
function $$(s,el){return Array.prototype.slice.call((el||document).querySelectorAll(s))}
function esc(v){return String(v==null?"":v).replace(/[&<>"']/g,function(c){return({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]})}
function fmtTRY(n){try{return Number(n||0).toLocaleString("tr-TR",{style:"currency",currency:"TRY",maximumFractionDigits:0})}catch(e){return Math.round(Number(n||0))+" ₺"}}
var _apToastT;
function toast(msg){
  var el=$("#ap-toast");if(!el)return;
  el.textContent=msg;el.classList.add("show");
  clearTimeout(_apToastT);_apToastT=setTimeout(function(){el.classList.remove("show")},2100);
}
var _apCtx=null;
function playTone(freq,dur,type,vol){
  try{
    var AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    if(!_apCtx)_apCtx=new AC();
    if(_apCtx.state==="suspended"&&_apCtx.resume)_apCtx.resume();
    var osc=_apCtx.createOscillator(),gain=_apCtx.createGain();
    osc.type=type||"sine";osc.frequency.value=freq||440;
    gain.gain.setValueAtTime(vol==null?0.08:vol,_apCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001,_apCtx.currentTime+(dur||0.16));
    osc.connect(gain);gain.connect(_apCtx.destination);
    osc.start();osc.stop(_apCtx.currentTime+(dur||0.16));
  }catch(e){}
}
function initTabs(onChange){
  var tabs=$$('[data-ap-tab]');
  var panels=$$('[data-ap-panel]');
  function show(i){
    tabs.forEach(function(t,idx){
      var on=idx===i;
      t.setAttribute("aria-selected",on?"true":"false");
      t.tabIndex=on?0:-1;
    });
    panels.forEach(function(p,idx){
      if(idx===i)p.removeAttribute("hidden");else p.setAttribute("hidden","");
    });
    if(onChange)onChange(i);
  }
  tabs.forEach(function(t,idx){
    t.addEventListener("click",function(){show(idx)});
    t.addEventListener("keydown",function(e){
      if(e.key==="ArrowRight"){e.preventDefault();var n=(idx+1)%tabs.length;show(n);tabs[n].focus()}
      if(e.key==="ArrowLeft"){e.preventDefault();var p=(idx-1+tabs.length)%tabs.length;show(p);tabs[p].focus()}
    });
  });
  show(0);
}
`;
  }

  const TAB_ICONS = [
    '<circle cx="12" cy="12" r="8"/><path d="M12 8v8M8 12h8"/>',
    '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    '<path d="M5 12h14M12 5l7 7-7 7"/>'
  ];

  function build(id) {
    const app = find(id);
    const spec = app && registry.get(app.id);
    if (!app || !spec) return "";
    const p = app.palette;
    const onAcc = onColor(p.accent);
    const accLum = luminance(p.accent);
    const bgLum = luminance(p.bg);
    const accentInk = Math.abs(accLum - bgLum) > 0.2 ? p.accent : p.ink;
    const line = app.isDark ? "rgba(255,255,255,0.12)" : "rgba(17,24,39,0.11)";
    const rawHtml = typeof spec.html === "function" ? spec.html(app) : spec.html || "";
    const rawCss = typeof spec.css === "function" ? spec.css(app) : spec.css || "";
    const rawJs = typeof spec.js === "function" ? spec.js(app) : spec.js || "";
    const tabs = app.tabs || ["Ana", "Araç", "Özet"];
    const tabButtons = tabs.map((label, i) =>
      `<button type="button" class="ap-tab" role="tab" id="tab-${i}" data-ap-tab="${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}"><svg viewBox="0 0 24 24" aria-hidden="true">${TAB_ICONS[i] || TAB_ICONS[0]}</svg><span>${esc(label)}</span></button>`
    ).join("");

    return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; connect-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:;">
<title>${esc(app.name)}</title>
<style>
:root{--bg:${p.bg};--surface:${p.surface};--card:${p.card};--accent:${p.accent};--accent2:${p.accent2};--ink:${p.ink};--muted:${p.muted};--line:${line};--on-accent:${onAcc};--accent-ink:${accentInk}}
${BASE_CSS}
${rawCss}
</style>
</head>
<body>
<div class="ap-shell" data-apple-app="${esc(app.id)}">
  <div class="ap-status" aria-hidden="true">
    <span>09:41</span>
    <span class="ap-island"><i></i></span>
    <span class="ap-signal">
      <svg viewBox="0 0 24 24" fill="currentColor"><rect x="2" y="14" width="3" height="6" rx="1"/><rect x="7" y="11" width="3" height="9" rx="1"/><rect x="12" y="8" width="3" height="12" rx="1"/><rect x="17" y="4" width="3" height="16" rx="1"/></svg>
      <span>%96</span>
    </span>
  </div>
  <header class="ap-head">
    <div style="min-width:0">
      <div class="ap-eyebrow"><span>${esc(app.category)}</span><span class="ap-demo-pill">Örnek veriler</span></div>
      <h1>${esc(app.name)}</h1>
    </div>
    <span class="ap-icon-badge" aria-hidden="true"><svg viewBox="0 0 24 24">${app.icon}</svg></span>
  </header>
  <main class="ap-main">
${rawHtml}
  </main>
  <nav class="ap-tabbar" role="tablist" aria-label="${esc(app.name)} sekmeleri">${tabButtons}</nav>
  <div id="ap-toast" class="ap-toast" role="status" aria-live="polite"></div>
</div>
<script>
(function(){
"use strict";
${buildRuntimeHelpers()}
${rawJs}
})();
</script>
</body>
</html>`;
  }

  function heroArtwork(app) {
    const p = app.palette;
    const ink = p.ink;
    const acc = p.accent;
    const acc2 = p.accent2;
    const muted = p.muted;
    const k = app.heroKind || "bars";
    const val = esc(app.heroValue || "");
    if (k === "rings") {
      return `<circle cx="290" cy="116" r="34" fill="none" stroke="${acc}" stroke-width="8" stroke-dasharray="178 40" stroke-linecap="round"/><circle cx="290" cy="116" r="23" fill="none" stroke="${acc2}" stroke-width="7" stroke-dasharray="106 42" stroke-linecap="round"/><circle cx="290" cy="116" r="12" fill="none" stroke="#38bdf8" stroke-width="6" stroke-dasharray="58 20" stroke-linecap="round"/>`;
    }
    if (k === "ring" || k === "orb" || k === "dial") {
      return `<circle cx="290" cy="114" r="33" fill="${acc}" opacity=".16"/><circle cx="290" cy="114" r="25" fill="none" stroke="${acc}" stroke-width="6" stroke-dasharray="116 44" stroke-linecap="round"/><text x="290" y="119" text-anchor="middle" fill="${ink}" font-family="-apple-system,Inter,sans-serif" font-size="11" font-weight="700">${val.slice(0, 7)}</text>`;
    }
    if (k === "chart") {
      return `<path d="M242 136 L260 120 L276 126 L296 98 L314 106 L338 80" fill="none" stroke="${acc}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M242 136 L260 120 L276 126 L296 98 L314 106 L338 80 L338 148 L242 148 Z" fill="${acc}" opacity=".16"/>`;
    }
    if (k === "wave") {
      const hs = [14, 28, 42, 22, 48, 34, 52, 26, 40, 18, 32, 16];
      return hs.map((h, i) => `<rect x="${242 + i * 8}" y="${114 - h / 2}" width="4.5" height="${h}" rx="2.2" fill="${i % 3 === 0 ? acc2 : acc}"/>`).join("");
    }
    if (k === "calendar") {
      let s = "";
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 5; c++) {
          const active = (r === 1 && c === 2) || (r === 2 && c === 4);
          s += `<rect x="${246 + c * 18}" y="${88 + r * 18}" width="13" height="13" rx="3.5" fill="${active ? acc : muted}" opacity="${active ? "1" : "0.24"}"/>`;
        }
      }
      return s;
    }
    if (k === "grid" || k === "calc" || k === "qr") {
      let s = "";
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const hit = (r + c + app.id.length) % 3 === 0;
          s += `<rect x="${252 + c * 19}" y="${82 + r * 17}" width="14" height="13" rx="3" fill="${hit ? acc : (r === 0 ? acc2 : muted)}" opacity="${hit ? "0.95" : "0.24"}"/>`;
        }
      }
      return s;
    }
    if (k === "stars") {
      return `<line x1="252" y1="126" x2="278" y2="96" stroke="${acc}" stroke-width="1.6" opacity=".6"/><line x1="278" y1="96" x2="312" y2="108" stroke="${acc}" stroke-width="1.6" opacity=".6"/><line x1="312" y1="108" x2="332" y2="86" stroke="${acc}" stroke-width="1.6" opacity=".6"/><circle cx="252" cy="126" r="4" fill="${acc2}"/><circle cx="278" cy="96" r="5" fill="#fff"/><circle cx="312" cy="108" r="3.5" fill="${acc}"/><circle cx="332" cy="86" r="4.5" fill="${acc2}"/><circle cx="295" cy="134" r="2.2" fill="#fff" opacity=".7"/>`;
    }
    if (k === "map" || k === "nodes") {
      return `<path d="M244 134 C268 128 274 96 298 98 C316 100 320 84 336 86" fill="none" stroke="${acc}" stroke-width="3" stroke-linecap="round"/><circle cx="244" cy="134" r="6" fill="${acc2}"/><circle cx="298" cy="98" r="5" fill="${acc}"/><circle cx="336" cy="86" r="6" fill="${acc}"/>`;
    }
    if (k === "cards" || k === "ticket") {
      return `<rect x="246" y="88" width="84" height="48" rx="10" fill="${acc2}" opacity=".35" transform="rotate(-6 288 112)"/><rect x="248" y="92" width="84" height="48" rx="10" fill="${acc}"/>`;
    }
    if (k === "weather") {
      return `<circle cx="308" cy="96" r="15" fill="${acc2}"/><path d="M254 128 h56 a14 14 0 0 0 2 -28 a18 18 0 0 0 -34 -4 a13 13 0 0 0 -24 32 z" fill="#ffffff" opacity=".9"/>`;
    }
    if (k === "photo") {
      return `<rect x="244" y="82" width="92" height="62" rx="10" fill="${acc2}" opacity=".28"/><circle cx="268" cy="100" r="8" fill="${acc2}"/><path d="M244 134 L274 108 L296 126 L312 114 L336 134 L336 144 L244 144 Z" fill="${acc}" opacity=".85"/>`;
    }
    if (k === "leaf") {
      return `<path d="M290 144 V100" stroke="${acc}" stroke-width="3.5" stroke-linecap="round"/><path d="M290 120 C268 118 258 100 260 84 C276 86 290 100 290 120 Z" fill="${acc}"/><path d="M290 128 C312 126 322 108 320 92 C304 94 290 108 290 128 Z" fill="${acc2}" opacity=".9"/>`;
    }
    if (k === "shield") {
      return `<path d="M290 78 L322 90 V116 C322 134 307 146 290 152 C273 146 258 134 258 116 V90 Z" fill="${acc}" opacity=".22" stroke="${acc}" stroke-width="2.5"/><path d="M279 114 L287 122 L303 105" fill="none" stroke="${acc}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    if (k === "home") {
      return `<path d="M254 114 L290 84 L326 114 V144 H254 Z" fill="${acc}" opacity=".2" stroke="${acc}" stroke-width="2.5" stroke-linejoin="round"/><rect x="281" y="122" width="18" height="22" rx="3" fill="${acc2}"/>`;
    }
    if (k === "bolt") {
      return `<path d="M296 80 L268 116 H290 L282 146 L314 108 H292 Z" fill="${acc}"/>`;
    }
    if (k === "palette") {
      return [acc, acc2, "#f59e0b", "#ec4899", ink].map((c, i) => `<rect x="${244 + i * 19}" y="86" width="16" height="58" rx="6" fill="${c}" stroke="${p.surface}" stroke-width="1"/>`).join("");
    }
    if (k === "paper" || k === "lines" || k === "list" || k === "folder" || k === "columns" || k === "chat") {
      return `<rect x="246" y="84" width="88" height="14" rx="5" fill="${acc}" opacity=".85"/><rect x="246" y="106" width="70" height="11" rx="4" fill="${muted}" opacity=".35"/><rect x="246" y="125" width="82" height="11" rx="4" fill="${acc2}" opacity=".48"/>`;
    }
    // default bars
    const heights = [24, 42, 30, 56, 46, 62, 38];
    return heights.map((h, i) => `<rect x="${244 + i * 13}" y="${146 - h}" width="9" height="${h}" rx="4" fill="${i === 5 ? acc2 : acc}" opacity="${i % 2 === 0 ? "0.7" : "1"}"/>`).join("");
  }

  function cover(id) {
    const app = find(id);
    if (!app) return "";
    const p = app.palette;
    const onAcc = onColor(p.accent);
    const frameLine = app.isDark ? "rgba(255,255,255,0.16)" : "rgba(15,23,42,0.14)";
    const chipBg = app.isDark ? "rgba(255,255,255,0.1)" : "rgba(15,23,42,0.06)";
    const idx = entries.indexOf(app) + 1;
    const num = String(idx).padStart(2, "0");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240" width="400" height="240">
<rect width="400" height="240" fill="${p.bg}"/>
<circle cx="356" cy="24" r="108" fill="${p.accent}" opacity="${app.isDark ? "0.18" : "0.1"}"/>
<rect x="20" y="20" width="44" height="44" rx="13" fill="${p.accent}"/>
<g transform="translate(30,30)" fill="none" stroke="${onAcc}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${app.icon}</g>
<rect x="74" y="26" width="128" height="22" rx="11" fill="${chipBg}"/>
<text x="86" y="41" fill="${p.ink}" font-family="-apple-system,Inter,sans-serif" font-size="10.5" font-weight="650">${esc(app.category.slice(0, 22))}</text>
<text x="20" y="96" fill="${p.ink}" font-family="-apple-system,Inter,sans-serif" font-size="22" font-weight="750" letter-spacing="-0.6">${esc(app.name)}</text>
<text x="20" y="117" fill="${p.muted}" font-family="-apple-system,Inter,sans-serif" font-size="11.5" font-weight="550">${esc(app.appleRef)} ilhamı · #${num}</text>
<text x="20" y="160" fill="${p.ink}" font-family="-apple-system,Inter,sans-serif" font-size="24" font-weight="750" letter-spacing="-0.8">${esc(app.heroValue)}</text>
<rect x="20" y="182" width="184" height="32" rx="10" fill="${p.surface}" stroke="${frameLine}"/>
<text x="32" y="202" fill="${p.muted}" font-family="-apple-system,Inter,sans-serif" font-size="11" font-weight="600">${esc(app.tabs.join(" · "))}</text>
<rect x="224" y="24" width="154" height="196" rx="24" fill="${p.surface}" stroke="${frameLine}" stroke-width="1.5"/>
<rect x="275" y="34" width="52" height="10" rx="5" fill="#09090b"/>
<text x="242" y="66" fill="${p.muted}" font-family="-apple-system,Inter,sans-serif" font-size="9.5" font-weight="700">${esc(app.tabs[0].toUpperCase())}</text>
${heroArtwork(app)}
<rect x="242" y="166" width="118" height="16" rx="6" fill="${p.card}" stroke="${frameLine}"/>
<rect x="242" y="188" width="84" height="12" rx="6" fill="${p.accent}" opacity="0.22"/>
<circle cx="348" cy="194" r="6" fill="${p.accent}"/>
</svg>`;
    return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
  }

  function prompt(id) {
    const app = find(id);
    if (!app) return "";
    const p = app.palette;
    return [
      `Uygulama: ${app.name} (${app.category}) — ilham: ${app.appleRef}`,
      `Amaç: ${app.summary}`,
      `Tema ve palet: ${app.isDark ? "Koyu" : "Açık"} Apple HIG görünümü · zemin ${p.bg}, yüzey ${p.surface}, kart ${p.card}, vurgu ${p.accent}, ikincil ${p.accent2}, metin ${p.ink}, soluk metin ${p.muted}.`,
      `Mevcut çalışan özellikler: ${app.features.join("; ")}.`,
      `Sekmeler: ${app.tabs.join(" / ")}.`,
      `Önerilen geliştirme adımları: ${app.nextSteps.join("; ")}.`,
      `Kalite kuralları: Tek dosyada çalışan HTML/CSS/JS yapısını koru; kontrast en az 4.5:1 olsun; emoji ikon yerine aynı çizgi kalınlığında SVG ikon kullan; dokunmatik hedefler en az 44px olsun; yatay taşma olmasın; prefers-reduced-motion tercihine uy; gerçekçi Türkçe örnek veriler kullan.`
    ].join("\n");
  }

  root.GitmappApple50 = {
    entries,
    groups,
    register,
    build,
    cover,
    prompt,
    find
  };
})(typeof window !== "undefined" ? window : globalThis);
