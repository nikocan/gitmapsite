// Sihirli Kesim — Web Önizleme'de seçilen bölümün ağacını (etiket, hesaplanmış stil, metin, görsel)
// kendi içinde çalışan, kapsamlı CSS'li tek bir HTML parçasına çevirir. Yapay zekâ kullanmaz, kredi düşmez.
// Modlar: "ilham" (varsayılan; marka metni, görseli, logosu ve fontu aktarılmaz), "duzen" (gri iskelet),
// "birebir" (yalnız kullanıcının doğruladığı alan adlarında). Çıktı sandbox'lı önizlemede ve Stüdyo'da çalışır.
import crypto from "node:crypto";

export const MAGIC_CUT_MODES = ["ilham", "duzen", "birebir"];
export const MAGIC_CUT_LIMITS = { nodes: 1500, depth: 48, text: 4000, svg: 60_000, svgTotal: 400_000, rules: 40, ruleText: 20_000, value: 600 };

const TAGS = new Set(["div", "span", "p", "a", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "img", "figure", "figcaption",
  "section", "header", "footer", "nav", "main", "article", "aside", "button", "label", "input", "textarea", "select", "option",
  "strong", "em", "b", "i", "u", "s", "small", "br", "hr", "table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption",
  "blockquote", "q", "code", "pre", "dl", "dt", "dd", "time", "mark", "sup", "sub", "abbr", "cite", "picture", "address", "details", "summary"]);
const DROP = new Set(["script", "style", "noscript", "template", "iframe", "object", "embed", "link", "meta", "head", "title", "canvas", "audio", "base"]);
const VOID = new Set(["img", "br", "hr", "input"]);
const INHERITED = new Set(["color", "font-family", "font-size", "font-weight", "font-style", "line-height", "letter-spacing",
  "text-align", "text-transform", "white-space", "word-break", "visibility", "cursor", "list-style-type", "text-indent", "direction"]);
const PROPS = new Set([
  "display", "position", "top", "right", "bottom", "left", "z-index", "float", "clear", "box-sizing", "width", "height",
  "min-width", "min-height", "max-width", "max-height", "margin-top", "margin-right", "margin-bottom", "margin-left",
  "padding-top", "padding-right", "padding-bottom", "padding-left", "flex-direction", "flex-wrap", "justify-content",
  "justify-items", "align-items", "align-content", "align-self", "justify-self", "flex-grow", "flex-shrink", "flex-basis", "order", "gap", "row-gap",
  "column-gap", "grid-template-columns", "grid-template-rows", "grid-template-areas", "grid-column", "grid-row", "grid-area", "grid-auto-flow",
  "grid-auto-columns", "grid-auto-rows", "font-family", "font-size", "font-weight", "font-style", "line-height", "letter-spacing",
  "text-align", "text-transform", "text-decoration-line", "text-decoration-color", "text-indent", "text-overflow", "text-shadow", "white-space", "word-break",
  "color", "background-color", "background-image", "background-size", "background-position", "background-repeat", "background-clip",
  "border-top-width", "border-right-width", "border-bottom-width", "border-left-width", "border-top-style", "border-right-style",
  "border-bottom-style", "border-left-style", "border-top-color", "border-right-color", "border-bottom-color", "border-left-color",
  "border-top-left-radius", "border-top-right-radius", "border-bottom-right-radius", "border-bottom-left-radius",
  "outline-width", "outline-style", "outline-color", "outline-offset",
  "box-shadow", "opacity", "overflow", "overflow-x", "overflow-y", "object-fit", "object-position", "aspect-ratio", "transform",
  "transform-origin", "transition", "animation-name", "animation-duration", "animation-timing-function", "animation-iteration-count",
  "animation-delay", "animation-direction", "animation-fill-mode", "filter", "backdrop-filter", "list-style-type", "cursor",
  "vertical-align", "visibility", "clip-path", "mix-blend-mode", "content", "fill", "stroke", "inset", "isolation", "direction",
  "-webkit-background-clip", "-webkit-text-fill-color", "-webkit-line-clamp", "-webkit-box-orient"
]);
const ATTRS = {
  "*": ["role", "aria-label", "aria-hidden", "title", "lang", "dir"],
  a: ["href", "target"], img: ["src", "alt", "srcset", "sizes", "width", "height", "loading"], input: ["type", "placeholder", "name", "autocomplete", "value", "checked"],
  textarea: ["placeholder", "name", "rows"], select: ["name"], option: ["value", "selected"], button: ["type"], label: ["for"],
  th: ["colspan", "rowspan", "scope"], td: ["colspan", "rowspan"], time: ["datetime"], ol: ["start", "reversed"], details: ["open"]
};

const WORDS = ["tasarım", "akış", "hızlı", "güvenli", "kolay", "modern", "çözüm", "ekip", "veri", "yeni", "deneyim", "plan",
  "proje", "uygulama", "destek", "özellik", "kontrol", "güçlü", "sade", "akıllı", "yönetim", "zaman", "her", "gün", "birlikte",
  "keşfet", "başla", "hizmet", "ürün", "detay", "fiyat", "paket", "müşteri", "sonuç", "rapor", "panel", "bağlantı", "adım"];
const SHORT = ["Başla", "Keşfet", "Detaylar", "Devam", "Katıl", "İncele", "Satın al", "Daha fazla"];
const UNSAFE_VALUE = /[<>{}\\;]|expression\s*\(|javascript:|vbscript:|@import|behavior\s*:|-moz-binding/i;
const SAFE_URL = /^(?:https?:\/\/[^\s"'()]+|data:image\/(?:png|jpe?g|gif|webp|svg\+xml)[;,][^\s"'()]*)$/i;
const PX = /^(-?\d+(?:\.\d+)?)px$/;

const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const hash = (s, n = 8) => crypto.createHash("sha256").update(String(s)).digest("hex").slice(0, n);
const hostOf = (raw) => { try { return new URL(raw).hostname.replace(/^www\./i, "").toLowerCase(); } catch { return ""; } };

export class MagicCutError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (status, message) => { throw new MagicCutError(status, message); };

export function safeUrl(raw, { images = false } = {}) {
  const v = String(raw || "").trim().slice(0, 4000);
  if (!SAFE_URL.test(v)) return "";
  if (/^data:/i.test(v) && !images) return "";
  if (/^data:image\/svg\+xml/i.test(v) && /<script|on\w+=|javascript:/i.test(decodeURIComponent(v.replace(/^data:[^,]*,/, "")).slice(0, 20000))) return "";
  return v;
}

// background-image gibi url() içeren değerlerde yalnız güvenli adresleri bırakır.
function cleanUrls(value, keep) {
  return value.replace(/url\(\s*(["']?)(.*?)\1\s*\)/gi, (m, q, u) => {
    const s = keep ? safeUrl(u, { images: true }) : "";
    return s ? `url("${s.replace(/"/g, "%22")}")` : "none";
  });
}

export function cleanValue(prop, raw, { keepUrls = true } = {}) {
  let v = String(raw ?? "").trim();
  if (!v || v.length > MAGIC_CUT_LIMITS.value) return "";
  if (prop === "content") {
    if (/url\(|attr\(|counter/i.test(v) || /[<>{}]/.test(v)) return v === "none" || v === "normal" ? v : '""';
    return v;
  }
  if (/url\(/i.test(v)) v = cleanUrls(v, keepUrls);
  if (UNSAFE_VALUE.test(v.replace(/url\("[^"]*"\)/g, ""))) return "";
  return v;
}

// Hesaplanmış ızgara izleri piksele döner ("384px 384px 384px"); bunları orantılı fr değerlerine çevirir.
export function gridTracks(value) {
  const parts = String(value).trim().split(/\s+/);
  if (parts.length < 2 || parts.length > 24 || !parts.every((p) => PX.test(p))) return null;
  const nums = parts.map((p) => Number(PX.exec(p)[1]));
  const min = Math.min(...nums);
  if (min <= 0) return null;
  if (nums.every((n) => Math.abs(n - nums[0]) < 1)) return `repeat(${nums.length}, minmax(0, 1fr))`;
  return nums.map((n) => `minmax(0, ${Math.round((n / min) * 100) / 100}fr)`).join(" ");
}

function fontStack(raw) {
  const f = String(raw || "").toLowerCase();
  if (/mono|code|courier|consolas/.test(f)) return 'ui-monospace, SFMono-Regular, Menlo, monospace';
  if (/serif/.test(f) && !/sans/.test(f) || /georgia|times|playfair|merriweather|lora|garamond/.test(f)) return 'Georgia, "Times New Roman", serif';
  return 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
}

function placeholderText(text, seed, { short = false } = {}) {
  const len = [...text].length;
  if (!len) return "";
  if (/^[\d\s.,:+%₺$€/-]+$/.test(text)) return text.replace(/\d/g, (d, i) => String((Number(d) + seed + i) % 10));
  if (short) {
    for (let k = 0; k < SHORT.length; k++) {
      const w = SHORT[(seed + k) % SHORT.length];
      if (w.toLocaleLowerCase("tr") !== text.toLocaleLowerCase("tr")) return w;
    }
  }
  let out = "", i = seed;
  while (!out || [...out].length < len * 0.85) {
    const w = WORDS[i % WORDS.length];
    if (out && [...out].length + w.length + 1 > len + 6) break;
    out += (out ? " " : "") + w;
    i += 7;
  }
  return out.charAt(0).toLocaleUpperCase("tr") + out.slice(1);
}

function placeholderImage(w, h, mode) {
  const W = Math.max(16, Math.min(2400, Math.round(Number(w) || 320))), H = Math.max(16, Math.min(2400, Math.round(Number(h) || 200)));
  const fill = mode === "duzen" ? "#e5e7eb" : "#e8ecf3";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="100%" height="100%" fill="${fill}"/>` +
    (mode === "duzen" ? "" : `<path d="M${W * 0.38} ${H * 0.62}l${W * 0.08}-${H * 0.12} ${W * 0.06} ${H * 0.08} ${W * 0.05}-${H * 0.06} ${W * 0.07} ${H * 0.1}z" fill="#c7cfdc"/><circle cx="${W * 0.6}" cy="${H * 0.4}" r="${Math.min(W, H) * 0.05}" fill="#c7cfdc"/>`) + "</svg>";
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

// Satır içi SVG'yi güvenli hale getirir: script, foreignObject, olay öznitelikleri ve dış bağlantılar atılır.
export function sanitizeSvg(raw) {
  let s = String(raw || "");
  if (!/^\s*<svg[\s>]/i.test(s) || s.length > MAGIC_CUT_LIMITS.svg) return "";
  s = s.replace(/<(script|foreignObject|iframe|object|embed|style|animate|set|animateMotion|animateTransform)\b[\s\S]*?(?:<\/\1\s*>|\/>)/gi, "")
    .replace(/<(script|foreignObject|iframe|object|embed|style)\b[^>]*>/gi, "")
    .replace(/\s(on[a-z]+)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/\s(?:xlink:)?href\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, (m, v) => /^["']?#/.test(v) ? m : "")
    .replace(/javascript:/gi, "");
  if (/<script|on\w+\s*=|javascript:|<foreignobject/i.test(s)) return "";
  return s;
}

function readNode(node, depth, state) {
  if (typeof node === "string") return node.length > MAGIC_CUT_LIMITS.text ? node.slice(0, MAGIC_CUT_LIMITS.text) : node;
  if (!isObj(node)) return null;
  if (depth > MAGIC_CUT_LIMITS.depth) fail(413, "Seçilen bölüm çok derin. Daha küçük bir bölüm seç.");
  if (++state.count > MAGIC_CUT_LIMITS.nodes) fail(413, `Seçilen bölüm çok büyük (en fazla ${MAGIC_CUT_LIMITS.nodes} öğe). Daha küçük bir bölüm seç.`);
  const tag = String(node.t || "div").toLowerCase().slice(0, 20);
  if (DROP.has(tag)) return null;
  const out = { t: tag, a: {}, s: {}, be: null, af: null, c: [], w: Number(node.w) || 0, h: Number(node.h) || 0, logo: !!node.logo };
  if (tag === "svg") {
    const raw = typeof node.raw === "string" ? node.raw : "";
    state.svgBytes += raw.length;
    if (state.svgBytes > MAGIC_CUT_LIMITS.svgTotal) fail(413, "Bölümdeki SVG çizimleri çok büyük. Daha küçük bir bölüm seç.");
    out.raw = raw;
  }
  if (isObj(node.a)) for (const [k, v] of Object.entries(node.a).slice(0, 24)) if (typeof v === "string" || typeof v === "boolean") out.a[k.toLowerCase().slice(0, 30)] = String(v).slice(0, 4000);
  if (isObj(node.s)) for (const [k, v] of Object.entries(node.s).slice(0, 140)) if (PROPS.has(k) && typeof v === "string") out.s[k] = v;
  for (const key of ["be", "af"]) if (isObj(node[key])) {
    const s = {};
    for (const [k, v] of Object.entries(node[key]).slice(0, 60)) if (PROPS.has(k) && typeof v === "string") s[k] = v;
    if (s.content && s.content !== "none" && s.content !== "normal") out[key] = s;
  }
  if (Array.isArray(node.c)) for (const child of node.c.slice(0, 400)) {
    const r = readNode(child, depth + 1, state);
    if (r !== null && r !== "") out.c.push(r);
  }
  return out;
}

export function validateCut(cut) {
  if (!isObj(cut) || !isObj(cut.root)) fail(400, "Seçim verisi okunamadı. Bölümü yeniden seç.");
  const state = { count: 0, svgBytes: 0 };
  const root = readNode(cut.root, 0, state);
  const list = (v) => Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.length <= MAGIC_CUT_LIMITS.ruleText).slice(0, MAGIC_CUT_LIMITS.rules) : [];
  return {
    root, nodes: state.count,
    width: Math.max(40, Math.min(2400, Math.round(Number(cut.width) || 0) || 960)),
    height: Math.max(20, Math.min(20000, Math.round(Number(cut.height) || 0) || 400)),
    bg: /^#[0-9a-f]{6}$/i.test(cut.bg || "") ? cut.bg : "#ffffff",
    fg: /^#[0-9a-f]{6}$/i.test(cut.fg || "") ? cut.fg : "#111827",
    keyframes: list(cut.keyframes), fonts: list(cut.fonts), truncated: !!cut.truncated
  };
}

const SENSITIVE = /password|passwd|şifre|parola|card|kart|cvv|cvc|iban|cc-|expiry|son-kullanma/i;
function isSensitive(node) {
  if (node.t !== "input") return false;
  const a = node.a;
  return a.type === "password" || /^cc-/i.test(a.autocomplete || "") || SENSITIVE.test(`${a.name || ""} ${a.autocomplete || ""}`);
}

function sanitizeKeyframes(text) {
  const m = /^@(?:-webkit-)?keyframes\s+([\w-]{1,60})\s*\{([\s\S]*)\}\s*$/.exec(String(text).trim());
  if (!m || /url\(|expression|javascript:|<|@import/i.test(m[2])) return null;
  return { name: m[1], body: m[2] };
}
function sanitizeFontFace(text) {
  const t = String(text).trim();
  if (!/^@font-face\s*\{[\s\S]*\}$/.test(t) || /<|javascript:|expression|@import/i.test(t)) return "";
  const urls = [...t.matchAll(/url\(\s*(["']?)(.*?)\1\s*\)/gi)].map((m) => m[2]);
  if (urls.some((u) => !/^https:\/\//i.test(u))) return "";
  return t;
}

/**
 * Seçim ağacını kapsamlı bir HTML parçasına çevirir.
 * @returns {{ id, mode, html, css, doc, stats }}
 */
export function buildPart(input, { mode = "ilham", title = "", sourceUrl = "" } = {}) {
  if (!MAGIC_CUT_MODES.includes(mode)) fail(400, "Bilinmeyen kesim modu.");
  const cut = input?.root?.c && input.nodes ? input : validateCut(input);
  const id = "mc-" + hash(JSON.stringify(cut.root).slice(0, 200000) + mode, 8);
  const scope = `[data-gm-part="${id}"]`;
  const own = (name) => `:is(${scope},${scope} *).${name}`;
  const keepUrls = mode === "birebir";
  const classes = new Map();
  const rules = [];
  const animNames = new Set();
  const gridNodes = new Set();
  const gridClasses = new Set();
  const stats = { nodes: cut.nodes, texts: 0, images: 0, svgs: 0, logos: 0, repeated: 0, sensitive: 0, droppedFonts: 0, truncated: cut.truncated };
  let seed = 0;

  const declOf = (styles, isRoot, node) => {
    const d = [];
    for (const [prop, raw] of Object.entries(styles)) {
      if (prop === "content") continue;
      if (mode === "duzen" && (/^animation-/.test(prop) || prop === "transition")) continue;
      let v = cleanValue(prop, raw, { keepUrls });
      if (!v) continue;
      if (prop === "position" && /fixed|sticky/.test(v)) v = "relative";
      if (prop === "font-family" && mode !== "birebir") v = fontStack(v);
      if (prop === "animation-name") v.split(",").map((x) => x.trim()).filter((x) => x && x !== "none").forEach((n) => animNames.add(n));
      if (prop === "animation-name" && v !== "none") v = v.split(",").map((x) => x.trim() === "none" ? "none" : "mc-" + x.trim()).join(", ");
      if (prop === "grid-template-columns" || prop === "grid-template-rows") {
        const tracks = gridTracks(v);
        if (prop === "grid-template-rows" && String(v).trim().split(/\s+/).every((t) => PX.test(t))) continue;
        if (tracks) {
          v = tracks;
          if (prop === "grid-template-columns" && node) gridNodes.add(node);
        }
      }
      if ((prop === "width" || prop === "min-width") && !isRoot) {
        const m = PX.exec(v);
        if (m && Number(m[1]) >= cut.width * 0.92) v = "100%";
      }
      if (mode === "duzen") {
        if (prop === "background-image") v = "none";
        else if (prop === "background-color" && !/rgba?\(0, 0, 0, 0\)|transparent/.test(v)) v = "#f3f4f6";
        else if (prop === "color") v = "#6b7280";
        else if (/^border-.*-color$/.test(prop)) v = "#d1d5db";
        else if (prop === "box-shadow" || prop === "text-shadow" || prop === "filter" || prop === "backdrop-filter") v = "none";
      } else if (mode === "ilham" && prop === "background-image" && /url\(/i.test(String(raw))) {
        v = /gradient/i.test(v) ? v.replace(/(?:,\s*)?none/g, "").replace(/^,\s*/, "") || "none" : "linear-gradient(135deg,#e8ecf3,#d5dbe6)";
      }
      d.push(`${prop}:${v}`);
    }
    if (isRoot) d.push(`max-width:${cut.width}px`, "width:100%", "margin-left:auto", "margin-right:auto", "box-sizing:border-box");
    if (node && (node.t === "img" || node.t === "svg")) d.push("max-width:100%");
    return d;
  };
  const classFor = (decls, pseudo = "") => {
    if (!decls.length) return "";
    const key = pseudo + decls.join(";");
    let name = classes.get(key);
    if (!name) {
      name = (pseudo ? "p" : "m") + classes.size.toString(36);
      classes.set(key, name);
      rules.push(`${own(name)}${pseudo}{${decls.join(";")}}`);
    }
    return name;
  };
  const signature = (n) => typeof n === "string" ? "#t" : n.t + ":" + n.c.length + ":" + Object.keys(n.s).length;

  const render = (node, depth, ctx) => {
    if (typeof node === "string") {
      const text = node.replace(/\s+/g, " ");
      if (!text.trim()) return text ? " " : "";
      stats.texts++;
      if (mode === "birebir") return esc(text);
      if (mode === "duzen") {
        const n = Math.max(2, Math.min(60, [...text.trim()].length));
        return `<span class="gm-bar" style="--n:${n}" aria-hidden="true"></span>`;
      }
      return esc((text.startsWith(" ") ? " " : "") + placeholderText(text.trim(), seed++, { short: ctx.short }) + (text.endsWith(" ") ? " " : ""));
    }
    let tag = TAGS.has(node.t) || node.t === "svg" ? node.t : (/^inline/.test(node.s.display || "") ? "span" : "div");
    if (node.t === "form") tag = "div";
    const isRoot = depth === 0;
    const cls = [classFor(declOf(node.s, isRoot, node))];
    if (gridNodes.has(node) && cls[0]) gridClasses.add(cls[0]);
    for (const [key, pseudo] of [["be", "::before"], ["af", "::after"]]) {
      if (!node[key]) continue;
      let content = cleanValue("content", node[key].content) || '""';
      if (mode !== "birebir" && content !== '""' && !/^["'][\s\S]{0,2}["']$/.test(content)) content = '""';
      const decls = [`content:${content}`, ...declOf(node[key], false)];
      cls.push(classFor(decls, pseudo));
    }
    const classAttr = cls.filter(Boolean).join(" ");
    const attrs = [];
    if (isRoot) attrs.push(`data-gm-part="${id}"`, `data-gm-source="${esc(hostOf(sourceUrl))}"`, `data-gm-mode="${mode}"`);
    if (classAttr) attrs.push(`class="${classAttr}"`);
    const allowed = new Set([...(ATTRS["*"]), ...(ATTRS[node.t] || [])]);
    const inHeader = ctx.header;

    if (tag === "svg") {
      const svg = sanitizeSvg(node.raw);
      if (!svg) return "";
      stats.svgs++;
      const big = (node.w || 0) > 96 || (node.h || 0) > 96;
      if ((mode !== "birebir" && (node.logo || (inHeader && ctx.link && (node.w || 0) > 40))) || (mode === "duzen" && big)) {
        stats.logos += node.logo ? 1 : 0;
        return `<span class="gm-logo${classAttr ? " " + classAttr : ""}" style="width:${Math.round(node.w || 96)}px;height:${Math.round(node.h || 32)}px" aria-label="Logo alanı" role="img"></span>`;
      }
      return svg.replace(/^<svg\b/i, `<svg${classAttr ? ` class="${classAttr}"` : ""}`);
    }

    for (const [k, v] of Object.entries(node.a)) {
      if (!allowed.has(k)) continue;
      if (k === "href") { attrs.push(`href="#"`); continue; }
      if (k === "target") continue;
      if (k === "src" || k === "srcset" || k === "sizes") continue;
      if (/^on/i.test(k)) continue;
      let val = v;
      if (mode !== "birebir" && (k === "alt" || k === "title" || k === "aria-label" || k === "placeholder" || k === "value")) {
        if (!val) { attrs.push(`${k}=""`); continue; }
        val = k === "alt" ? "Görsel alanı" : placeholderText(val, seed++, { short: true });
      }
      attrs.push(`${k}="${esc(val)}"`);
    }

    if (tag === "img") {
      stats.images++;
      const logo = node.logo || /logo|brand|marka/i.test(`${node.a.alt || ""} ${node.a.src || ""}`) || (inHeader && ctx.link);
      if (logo && mode !== "birebir") {
        stats.logos++;
        return `<span class="gm-logo${classAttr ? " " + classAttr : ""}" style="width:${Math.round(node.w || 120)}px;height:${Math.round(node.h || 36)}px" aria-label="Logo alanı" role="img"></span>`;
      }
      const src = mode === "birebir" ? safeUrl(node.a.src, { images: true }) : "";
      attrs.push(`src="${esc(src || placeholderImage(node.w, node.h, mode))}"`);
      if (mode === "birebir" && node.a.srcset) {
        const set = node.a.srcset.split(",").map((x) => x.trim()).filter((x) => safeUrl(x.split(/\s+/)[0], { images: true })).join(", ");
        if (set) attrs.push(`srcset="${esc(set)}"`);
      }
      if (!node.a.alt) attrs.push(`alt=""`);
      return `<img ${attrs.join(" ")}>`;
    }
    if (tag === "input") {
      if (isSensitive(node)) {
        stats.sensitive++;
        if (mode === "birebir") fail(409, "Bu bölümde şifre veya kart bilgisi alanı var. Birebir kopyalanamaz; İlham veya Düzen modunu kullan.");
        const kept = attrs.filter((a) => !/^(type|name|autocomplete|value)=/.test(a));
        return `<input ${kept.join(" ")} type="text" disabled placeholder="Alan">`;
      }
      if (mode === "duzen") return `<input ${attrs.filter((a) => !/^(placeholder|value)=/.test(a)).join(" ")} disabled>`;
    }
    if (VOID.has(tag)) return `<${tag}${attrs.length ? " " + attrs.join(" ") : ""}>`;

    const childCtx = {
      header: ctx.header || /^(header|nav)$/.test(node.t),
      link: ctx.link || node.t === "a",
      short: /^(button|a|label|option|th|li)$/.test(node.t) || ctx.short && node.t === "span"
    };
    const sigs = new Map();
    for (const ch of node.c) if (typeof ch !== "string") sigs.set(signature(ch), (sigs.get(signature(ch)) || 0) + 1);
    const most = Math.max(0, ...sigs.values());
    if (most >= 3) stats.repeated = Math.max(stats.repeated, most);
    const inner = node.c.map((ch) => render(ch, depth + 1, childCtx)).join("");
    return `<${tag}${attrs.length ? " " + attrs.join(" ") : ""}>${inner}</${tag}>`;
  };

  const body = render(cut.root, 0, { header: false, link: false, short: false });

  const frames = [];
  for (const kf of cut.keyframes) {
    const k = sanitizeKeyframes(kf);
    if (k && animNames.has(k.name)) frames.push(`@keyframes mc-${k.name}{${k.body}}`);
  }
  const fonts = [];
  if (mode === "birebir") for (const f of cut.fonts) { const t = sanitizeFontFace(f); if (t) fonts.push(t); }
  else stats.droppedFonts = cut.fonts.length;

  const base = [
    `${scope},${scope} *{box-sizing:border-box}`,
    `${scope} img,${scope} svg,${scope} video{max-width:100%;height:auto}`,
    `${scope} a{color:inherit}`,
    `${scope} .gm-logo{display:inline-block;flex:none;border-radius:8px;background:repeating-linear-gradient(135deg,#dfe4ec 0 8px,#eef1f6 8px 16px)}`,
    `${scope} .gm-bar{display:inline-block;width:calc(var(--n) * .55em);max-width:100%;height:.72em;border-radius:4px;background:#d9dce1;vertical-align:middle}`,
  ];
  const media = [
    `@media (max-width:${Math.max(480, Math.min(cut.width - 1, 860))}px){${scope} [class]{max-width:100%}}`,
    ...(gridClasses.size ? [`@media (max-width:640px){${[...gridClasses].map((c) => own(c)).join(",")}{grid-template-columns:minmax(0,1fr)}}`] : []),
    `@media (prefers-reduced-motion:reduce){${scope} *{animation:none!important;transition:none!important}}`
  ];
  const css = [...fonts, ...base, ...rules, ...frames, ...media].join("\n");
  const html = body;
  const pageBg = mode === "duzen" ? "#ffffff" : cut.bg;
  const pageFg = mode === "duzen" ? "#374151" : cut.fg;
  const name = String(title || "Sihirli Kesim").replace(/[\r\n<>]/g, " ").slice(0, 80);
  const doc = `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(name)}</title>
<style>
html,body{margin:0;padding:0}
body{background:${pageBg};color:${pageFg};font-family:${mode === "birebir" ? "system-ui,sans-serif" : fontStack("")};-webkit-font-smoothing:antialiased}
main.gm-cut{padding:clamp(12px,3vw,32px)}
${css}
</style>
</head>
<body>
<main class="gm-cut">
${html}
</main>
</body>
</html>`;
  return { id, mode, html, css, doc, stats };
}

/** Kullanıcının Core Sites'ta doğruladığı alan adlarından biriyse true. */
export function canCopyExact(db, userId, sourceUrl) {
  const host = hostOf(sourceUrl);
  if (!db || !userId || !host) return false;
  try {
    const rows = db.prepare("SELECT url FROM core_sites WHERE user_id=? AND verified_at IS NOT NULL").all(userId);
    return rows.some((r) => {
      const h = hostOf(r.url);
      return h && (host === h || host.endsWith("." + h));
    });
  } catch {
    return false;
  }
}

export function registerMagicCut({ db, route, need, rid = () => crypto.randomBytes(9).toString("base64url"), now = () => Date.now() }) {
  db.exec(`CREATE TABLE IF NOT EXISTS magic_cuts(
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, source_host TEXT, source_path TEXT, mode TEXT NOT NULL,
    nodes INTEGER, images INTEGER, sensitive INTEGER, status TEXT NOT NULL, created TEXT DEFAULT (datetime('now')))`);
  db.exec("CREATE INDEX IF NOT EXISTS magic_cuts_user ON magic_cuts(user_id, created)");
  const insert = db.prepare("INSERT INTO magic_cuts(id,user_id,source_host,source_path,mode,nodes,images,sensitive,status) VALUES(?,?,?,?,?,?,?,?,?)");
  const hits = new Map();

  route("POST", "/api/magic-cut/part", ({ user, body }) => {
    need(user, 401, "Sihirli Kesim için giriş yap.");
    const t = now(), list = (hits.get(user.id) || []).filter((x) => t - x < 10 * 60_000);
    need(list.length < 90, 429, "Kısa sürede çok fazla kesim yaptın. Birkaç dakika sonra tekrar dene.");
    list.push(t); hits.set(user.id, list);
    const mode = MAGIC_CUT_MODES.includes(body?.mode) ? body.mode : "ilham";
    let source = "";
    try { const u = new URL(String(body?.sourceUrl || "")); if (/^https?:$/.test(u.protocol)) source = u.origin + u.pathname; } catch {}
    const exact = canCopyExact(db, user.id, source);
    const record = (status, stats = {}) => insert.run(rid(), user.id, hostOf(source), source ? new URL(source).pathname.slice(0, 300) : "",
      mode, stats.nodes || 0, stats.images || 0, stats.sensitive || 0, status);
    if (mode === "birebir" && !exact) {
      record("ret");
      need(false, 403, "Birebir kopya yalnız sana ait, doğrulanmış alan adlarında açılır. Alan adını Core Agent › Siteler’de doğrula ya da İlham modunu kullan.");
    }
    let part;
    try {
      part = buildPart(validateCut(body?.cut), { mode, title: body?.title, sourceUrl: source });
    } catch (err) {
      if (err instanceof MagicCutError) { record("hata"); need(false, err.status, err.message); }
      throw err;
    }
    record("ok", part.stats);
    return { part: { id: part.id, mode: part.mode, doc: part.doc, html: part.html, css: part.css, stats: part.stats }, canExact: exact };
  });

  route("GET", "/api/magic-cut/access", ({ user, url }) => {
    need(user, 401, "Sihirli Kesim için giriş yap.");
    return { canExact: canCopyExact(db, user.id, url.searchParams.get("url") || "") };
  });
}
