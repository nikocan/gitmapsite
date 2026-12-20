// Gitmapp Canlı Web Explorer — sağ yan panelde canlı web önizleme vekili, gezinme takibi,
// derin sayfa yakalama (HTML/CSS/efekt/script/ikon/görsel), Tasarım DNA çıkarımı,
// mobil dönüşüm ve sıralı çoklu sayfa paketleyici. Harici bağımlılık yok.
import { BlockList, isIP } from "node:net";
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { attrs, blocks, classify, decode, makeFetcher, sniff, srcsetBest, theme, themeCss } from "./depo.mjs";

const LIMITS = {
  html: 2_500_000,
  css: 1_200_000,
  cssFiles: 12,
  script: 500_000,
  scripts: 10,
  assets: 80,
  assetBytes: 4_000_000,
  totalAssetsBytes: 30_000_000,
  maxOutputHtml: 1_450_000,
  maxPagesInBundle: 12,
};

const DESKTOP_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const MOBILE_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";

const blocked = new BlockList();
for (const [ip, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 3],
]) blocked.addSubnet(ip, bits, "ipv4");
for (const [ip, bits] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20]]) blocked.addSubnet(ip, bits, "ipv6");
const globalV6 = new BlockList();
globalV6.addSubnet("2000::", 3, "ipv6");

export function isPrivateIp(address) {
  const family = isIP(address);
  if (family === 4) return blocked.check(address, "ipv4");
  return family !== 6 || !globalV6.check(address, "ipv6") || blocked.check(address, "ipv6");
}

export function publicUrl(raw, base, allowLocal = false) {
  if (typeof raw !== "string" || !raw.trim() || raw.length > 2000) return null;
  try {
    const url = new URL(raw.trim(), base);
    const host = url.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "");
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
    if (!allowLocal) {
      if (url.port) return null;
      if (isIP(host) ? isPrivateIp(host) : !host.includes(".") || /(?:^|\.)(?:localhost|local|internal|test|invalid|onion)$/i.test(host)) return null;
    }
    return url;
  } catch {
    return null;
  }
}

const escHtml = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const absUrl = (u, base) => {
  try {
    const s = String(u || "").trim();
    if (!s || /^(javascript|vbscript|mailto|tel|blob):/i.test(s)) return null;
    if (s.startsWith("data:")) return s;
    const x = new URL(s, base);
    return /^https?:$/.test(x.protocol) ? x.href : null;
  } catch {
    return null;
  }
};
const cleanText = (h, max = 180) =>
  decode(String(h || "").replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

// ---------- İzleme / reklam / düşman betik tespiti ----------
const TRACKER_URL = /(googletagmanager|google-analytics|gtag\/js|analytics\.js|doubleclick|googlesyndication|facebook\.net\/.*fbevents|connect\.facebook|hotjar|clarity\.ms|intercom|crisp\.chat|tawk\.to|zendesk|hubspot|segment\.com|mixpanel|amplitude|sentry\.io|datadoghq|newrelic|matomo|yandex\.ru\/metrika|mc\.yandex|tiktok\.com\/i18n|snapchat\.com\/scevent|cookielaw|onetrust|cookiebot|usercentrics|quantserve|scorecardresearch|ads-twitter|linkedin\.com\/px)/i;
const TRACKER_ONLY_INLINE = /(gtag\s*\(|fbq\s*\(|hj\s*\(|clarity\s*\(|_paq\.push|dataLayer\.push|OneTrust|Cookiebot|Intercom\s*\()/i;
const TRACKER_INLINE = new RegExp(TRACKER_ONLY_INLINE.source + "|serviceWorker\\.register", "i");
const FRAME_BUST = /\b(top|parent)\s*\.\s*location\b|window\.top\s*!==?\s*window\.self/i;
const SAFE_UI_LIB = /(gsap|scrolltrigger|swiper|splide|flickity|aos|anime|lottie|three|chart|lucide|feather|alpine|htmx|tailwindcss|bootstrap|prism|highlight|typed|lenis|locomotive|particles|confetti|vanilla-tilt|isotope|masonry|plyr|video\.js|glider|embla|flicking)/i;

// ---------- CSS yardımcıları ----------
function rewriteCssUrls(css, base, mapFn) {
  return String(css || "").replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (m, q, u) => {
    const trimmed = u.trim();
    if (!trimmed || /^data:|^#/.test(trimmed)) return m;
    const full = absUrl(trimmed, base);
    if (!full) return m;
    const mapped = mapFn ? mapFn(full) : full;
    return `url("${mapped}")`;
  });
}

function extractCssImports(css, base) {
  const urls = [];
  for (const m of String(css || "").matchAll(/@import\s+(?:url\(\s*)?['"]([^'"]+)['"]\s*\)?[^;]*;/gi)) {
    const u = absUrl(m[1], base);
    if (u && !u.startsWith("data:")) urls.push({ raw: m[0], url: u });
  }
  return urls;
}

// ---------- CSS tipografi ve yerleşim yardımcıları ----------
function pickCssBlockProp(css, selectorRe, propRe) {
  const m = css.match(selectorRe);
  if (!m) return "";
  const pm = m[1].match(propRe);
  return pm ? pm[1].trim() : "";
}

function extractFontWeights(css, fontLinks, liveScale) {
  const set = new Set();
  const addW = (w) => {
    const raw = String(w || "").trim().toLowerCase();
    const num = raw === "normal" || raw === "regular" ? 400
      : raw === "medium" ? 500
      : raw === "semibold" || raw === "demibold" ? 600
      : raw === "bold" ? 700
      : raw === "extrabold" || raw === "heavy" ? 800
      : raw === "black" ? 900
      : raw === "light" ? 300
      : Number(raw);
    if (Number.isInteger(num) && num >= 100 && num <= 900 && num % 100 === 0) set.add(num);
  };
  for (const fl of fontLinks) {
    for (const m of fl.matchAll(/(?:wght@|:)([0-9;,]+)/gi)) {
      for (const part of m[1].split(/[;,]/)) addW(part);
    }
  }
  for (const m of css.matchAll(/font-weight\s*:\s*([0-9]{3}|bold|semibold|medium|normal|light|extrabold|black)\b/gi)) {
    addW(m[1]);
  }
  if (liveScale && typeof liveScale === "object") {
    for (const k of ["bodyWeight", "h1Weight", "h2Weight", "navWeight", "buttonWeight"]) addW(liveScale[k]);
  }
  if (!set.size) { set.add(400); set.add(600); set.add(700); }
  return [...set].sort((a, b) => a - b).slice(0, 7);
}

function inspectTemplateAndBanner(html, css, sections, liveMeta) {
  const liveLayout = liveMeta?.layout && typeof liveMeta.layout === "object" ? liveMeta.layout : {};
  const stickyHeader = Boolean(liveLayout.headerSticky) || /(?:header|nav|\.navbar|\.topbar|\.site-header)[^{]{0,80}\{[^}]{0,360}position\s*:\s*(?:sticky|fixed)/i.test(css) || /<(?:header|nav)\b[^>]*class=["'][^"']*\b(?:sticky|fixed)\b/i.test(html);
  const headerGlass = Boolean(liveLayout.headerGlass) || /(?:header|nav|\.navbar|\.topbar)[^{]{0,80}\{[^}]{0,420}backdrop-filter\s*:\s*blur/i.test(css) || /<(?:header|nav)\b[^>]*class=["'][^"']*\bbackdrop-blur/i.test(html);

  const headerSec = sections.find((s) => s.tag === "header" || s.tag === "nav");
  const headerHtml = headerSec?.html || (html.match(/<(?:header|nav)\b[\s\S]{0,12000}?<\/(?:header|nav)>/i) || [""])[0];
  const navLinkCount = Math.min(20, (headerHtml.match(/<a\b/gi) || []).length);
  const headerCtaCount = Math.min(6, (headerHtml.match(/<(?:button)\b|<a\b[^>]*class=["'][^"']*(?:btn|button|cta|rounded-full|bg-)/gi) || []).length);

  const heroSec = sections.find((s) => s.kind === "Kapak (Hero)") || sections.find((s) => /<h1\b/i.test(s.html || ""));
  const heroHtml = heroSec?.html || (html.match(/<section\b[\s\S]{0,20000}?<h1\b[\s\S]{0,20000}?<\/section>/i) || [html.slice(0, 25000)])[0];
  const h1Match = heroHtml.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  const h1Inner = h1Match ? h1Match[1] : "";
  const twoToneHeading = Boolean(liveLayout.twoToneHeading) || /<(?:span|strong|em|mark|b)\b[^>]*>/i.test(h1Inner) || /background-clip\s*:\s*text|-webkit-background-clip\s*:\s*text/i.test(css);
  const beforeH1 = h1Match ? heroHtml.slice(0, h1Match.index) : "";
  const hasEyebrow = Boolean(liveLayout.hasEyebrow) || /<(?:span|div|p|a)\b[^>]*class=["'][^"']*(?:badge|pill|eyebrow|kicker|tag|chip|label|eyebrow)[^"']*["']/i.test(beforeH1);
  const heroCtaCount = liveLayout.heroCtaCount || Math.min(4, (heroHtml.match(/<(?:button)\b|<a\b[^>]*class=["'][^"']*(?:btn|button|cta|primary|secondary|inline-flex)/gi) || []).length);

  const hasSplitGrid = Boolean(liveLayout.heroLayout === "split") || (
    /(?:grid-cols-2|lg:grid-cols-2|md:grid-cols-2|grid-template-columns|hero-split|two-col|col-lg-6|flex-row)/i.test(heroHtml) ||
    (/<(?:img|svg|canvas|video|picture)\b/i.test(heroHtml) && !/text-center|align-items:\s*center[^;]*text-align:\s*center/i.test(heroHtml.slice(0, 800)))
  );
  const isCenteredHero = Boolean(liveLayout.heroLayout === "centered") || (!hasSplitGrid && /text-center|text-align\s*:\s*center/i.test(heroHtml.slice(0, 1800)));
  const heroLayout = liveLayout.heroLayout || (hasSplitGrid ? "split" : isCenteredHero ? "centered" : "editorial");

  const angledDividers = /skewY\s*\(|skew\s*\(|clip-path\s*:\s*polygon\(/i.test(css + "\n" + heroHtml);
  const heroVisual =
    /<canvas\b/i.test(heroHtml) || (/gradient/i.test(css) && angledDividers) ? "Diyagonal Ağ Gradyanı / Canvas Sahnesi"
    : /<video\b/i.test(heroHtml) ? "Video Arka Plan / Vitrin"
    : (heroHtml.match(/<svg\b/gi) || []).length >= 2 ? "Özel SVG Grafik / Arayüz Diyagramı"
    : /<img\b/i.test(heroHtml) ? "Görsel & Ürün Önizleme Kartı"
    : /linear-gradient|radial-gradient|conic-gradient/i.test(css) ? "Çok Katmanlı Renk Gradyanı"
    : "Tipografi Odaklı Minimal Vitrin";

  const hasLogoStrip = Boolean(liveLayout.hasLogoStrip) ||
    sections.some((s) => s.kind === "Marka / Güven şeridi") ||
    /(?:logo-?(?:cloud|strip|grid|bar|wall|list)|trusted-by|partners|clients|brands)/i.test(html.slice(0, 90000));

  const maxWidths = [...css.matchAll(/max-width\s*:\s*(1[0-4]\d{2}px|(?:6[4-9]|7\d|8\d|90)rem)/gi)].map((m) => m[1]);
  const containerWidth = liveLayout.containerWidth || maxWidths[0] || (/\bmax-w-7xl\b/.test(html) ? "1280px" : /\bmax-w-6xl\b/.test(html) ? "1152px" : "1200px");

  const has4Col = /grid-cols-4|repeat\(\s*4\b|col-lg-3/i.test(html + "\n" + css);
  const has3Col = /grid-cols-3|repeat\(\s*3\b|col-lg-4|minmax\(\s*2[4-9]0px/i.test(html + "\n" + css);
  const hasBento = /col-span-2|row-span-2|grid-area|bento/i.test(html + "\n" + css);
  const gridStyle = hasBento ? "Bento & Asimetrik Kart Izgarası" : has4Col ? "3–4 Sütunlu Kart Izgarası" : has3Col ? "3 Sütunlu Kart Izgarası" : "2 Sütunlu Esnek Izgara";

  const sectionFlow = sections.slice(0, 14).map((s, i) => {
    const hints = [];
    if (s.kind === "Üst menü") {
      if (stickyHeader) hints.push("yapışkan");
      if (headerGlass) hints.push("cam bulanıklıklı");
    } else if (s.kind === "Kapak (Hero)") {
      hints.push(heroLayout === "split" ? "iki sütunlu" : heroLayout === "centered" ? "ortalı" : "editoryal");
      if (twoToneHeading) hints.push("çift tonlu başlık");
      if (heroCtaCount >= 2) hints.push("çift CTA");
      hints.push(heroVisual);
    } else {
      if (s.cards >= 2) hints.push(`${s.cards} kart`);
      if (s.hasForm) hints.push("form");
      if (s.hasMedia) hints.push("görsel/grafik");
    }
    const cleanName = String(s.name && s.name !== s.kind ? s.name : "").slice(0, 34);
    return `${i + 1}. ${s.kind}${cleanName ? ` (${cleanName})` : ""}${hints.length ? ` [${hints.join(", ")}]` : ""}`;
  });

  return {
    headerSticky: stickyHeader,
    headerGlass,
    navLinkCount,
    headerCtaCount,
    heroLayout,
    hasEyebrow,
    twoToneHeading,
    heroCtaCount,
    heroVisual,
    hasLogoStrip,
    angledDividers,
    containerWidth,
    gridStyle,
    sectionCount: sections.length,
    sectionFlow,
  };
}

// ---------- Bölüm Çıkarıcı (Erken tanım: Tasarım DNA şablon mimarisinde de kullanılır) ----------
function extractSections(html) {
  const body = (html.match(/<body\b[^>]*>([\s\S]*)<\/body>/i) || [, html])[1];
  const found = [];
  for (const tag of ["header", "nav", "section", "main", "article", "footer", "aside", "form"]) {
    for (const b of blocks(body, tag)) {
      // <main> içinde çok sayıda <section> varsa dış <main> tüm sayfayı tek blok diye yutmasın
      if (tag === "main" && (b.html.match(/<section\b/gi) || []).length >= 2) continue;
      found.push({ ...b, tag });
    }
  }
  found.sort((a, b) => a.start - b.start || b.end - a.end);
  const sections = [];
  let last = -1;
  let seenHero = false;
  for (const b of found) {
    if (b.start < last) continue;
    last = b.end;
    if (b.html.length < 30 || b.html.length > 450_000) continue;
    const a = attrs((b.html.match(/^<[^>]+>/) || [""])[0]);
    const heading = cleanText((b.html.match(/<h[1-4]\b[^>]*>([\s\S]*?)<\/h[1-4]>/i) || [])[1] || "", 60);
    const low = b.html.slice(0, 3500).toLowerCase();
    const svgOrImgCount = (b.html.match(/<(?:svg|img)\b/gi) || []).length;
    const cardCount = Math.min(16, (b.html.match(/<(?:article|li)\b|class=["'][^"']*\b(?:card|feature|item|plan|tier|step|box|tile)\b/gi) || []).length);
    const hasForm = /<form\b|<input\b[^>]*type=["'](?:email|text|tel|search)/i.test(b.html);
    const hasMedia = /<(?:img|svg|canvas|video|picture)\b/i.test(b.html);
    let kind =
      b.tag === "header" || b.tag === "nav" ? "Üst menü"
      : b.tag === "footer" ? "Alt bilgi"
      : (!seenHero && (/<h1\b/i.test(b.html) || /hero|banner|cover|kapak|masthead/.test(low.slice(0, 700)))) ? "Kapak (Hero)"
      : (!heading && svgOrImgCount >= 4 && b.html.length < 28000) || /logo-?(?:cloud|strip|grid|bar)|trusted|partner|client|markalar/.test(low.slice(0, 900)) ? "Marka / Güven şeridi"
      : /fiyat|pricing|paket|plan\b|tarife/.test(low) ? "Fiyatlandırma"
      : hasForm || /iletisim|iletişim|contact|rezervasyon|randevu/.test(low) ? "Form / İletişim"
      : /testimonial|yorum|review|musteri|müşteri/.test(low) ? "Yorumlar"
      : /sss|faq|sikca|sıkça/.test(low) ? "SSS"
      : /stat|metric|counter|rakam|%/i.test(low.slice(0, 900)) && /\b\d+[+%kKmM]\b/.test(b.html) ? "İstatistik / Metrikler"
      : cardCount >= 3 ? "Özellik / Kart Izgarası"
      : /cta|call-to-action|hemen başla|get started/.test(low.slice(0, 900)) ? "Eylem Çağrısı (CTA)"
      : "Bölüm";
    if (kind === "Kapak (Hero)") seenHero = true;
    sections.push({
      id: "sec-" + (sections.length + 1),
      tag: b.tag,
      kind,
      name: heading || a.id || String(a.class || "").split(/\s+/)[0] || kind,
      bytes: b.html.length,
      cards: cardCount,
      hasForm,
      hasMedia,
      html: b.html,
    });
    if (sections.length >= 64) break;
  }
  return sections;
}

// ---------- Tasarım DNA Çıkarımı ----------
export function extractDesignDNA(rawHtml, cssAll, pageUrl, liveMeta = null) {
  const html = String(rawHtml || "");
  const css = String(cssAll || "");
  const metas = [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => attrs(m[0]));
  const metaColor = metas.find((m) => /theme-color/i.test(m.name || ""))?.content || "";
  const viewportMeta = metas.find((m) => /viewport/i.test(m.name || ""))?.content || "";
  const description = cleanText(metas.find((m) => /^(description|og:description)$/i.test(m.name || m.property || ""))?.content || "", 320);
  const title = cleanText((html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "", 160);

  const links = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => attrs(m[0]));
  const altMobile = links.find((l) => /alternate/i.test(l.rel || "") && /max-width|handheld/i.test(l.media || "") && l.href);
  const fontLinks = [];
  for (const l of links) {
    if (/stylesheet/i.test(l.rel || "") && /fonts\.googleapis\.com|fonts\.bunny\.net|use\.typekit\.net/i.test(l.href || "")) {
      const u = absUrl(l.href, pageUrl);
      if (u && !fontLinks.includes(u)) fontLinks.push(u);
    }
  }

  // Renk teması + canlı hesaplanmış renk birleştirme
  const baseTheme = theme(css, metaColor);
  if (liveMeta?.computedColors && typeof liveMeta.computedColors === "object") {
    const c = liveMeta.computedColors;
    const isHex = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
    if (isHex(c.background)) baseTheme.roles.background = c.background.toLowerCase();
    if (isHex(c.text)) baseTheme.roles.text = c.text.toLowerCase();
    if (isHex(c.primary)) baseTheme.roles.primary = c.primary.toLowerCase();
    if (isHex(c.accent)) baseTheme.roles.accent = c.accent.toLowerCase();
    if (isHex(c.muted)) baseTheme.roles.muted = c.muted.toLowerCase();
  }
  const rawSurface = liveMeta?.computedColors?.surface || baseTheme.vars["--surface"] || baseTheme.vars["--card"] || baseTheme.vars["--bg-secondary"] || baseTheme.roles.background;
  const surface = /^#[0-9a-f]{6}$/i.test(String(rawSurface || "")) ? String(rawSurface).toLowerCase() : baseTheme.roles.background;
  const border = liveMeta?.computedColors?.border || baseTheme.vars["--border"] || baseTheme.vars["--line"] || "rgba(128,128,128,0.22)";
  const roles = { ...baseTheme.roles, surface, border };

  // Gradyanlar (banner, buton, arka plan ağ gradyanları)
  const gradients = [];
  const seenGrad = new Set();
  for (const m of css.matchAll(/(?:linear|radial|conic)-gradient\([^;}{]{10,240}\)/gi)) {
    const g = m[0].replace(/\s+/g, " ").trim();
    if (!seenGrad.has(g) && gradients.length < 10) {
      seenGrad.add(g);
      gradients.push(g);
    }
  }
  if (Array.isArray(liveMeta?.gradients)) {
    for (const g of liveMeta.gradients) {
      const cleanG = String(g || "").replace(/\s+/g, " ").trim();
      if (/^(?:linear|radial|conic)-gradient\(/i.test(cleanG) && !seenGrad.has(cleanG) && gradients.length < 10) {
        seenGrad.add(cleanG);
        gradients.unshift(cleanG);
      }
    }
  }

  // Yazı tipleri + Font ağırlıkları + Tipografi ölçeği
  const fontMap = new Map(baseTheme.fonts.map((f) => [f.name, f.n]));
  for (const fl of fontLinks) {
    for (const m of fl.matchAll(/family=([A-Za-z0-9+_-]+)/g)) {
      const name = decodeURIComponent(m[1].replace(/\+/g, " ")).split(":")[0].trim();
      if (name) fontMap.set(name, (fontMap.get(name) || 0) + 10);
    }
  }
  if (Array.isArray(liveMeta?.fonts)) {
    for (const f of liveMeta.fonts) {
      const name = String(f || "").trim().slice(0, 40);
      if (name && !/^(system-ui|sans-serif|serif|monospace|-apple-system)$/i.test(name)) {
        fontMap.set(name, (fontMap.get(name) || 0) + 8);
      }
    }
  }
  const fonts = [...fontMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, n]) => ({ name, n }));
  const liveScale = liveMeta?.typographyScale && typeof liveMeta.typographyScale === "object" ? liveMeta.typographyScale : {};
  const weights = extractFontWeights(css, fontLinks, liveScale);
  const typographyScale = {
    h1Size: liveScale.h1Size || pickCssBlockProp(css, /\bh1\s*\{([^}]{1,400})\}/i, /font-size\s*:\s*([^;}{]+)/i) || "",
    h1Weight: liveScale.h1Weight || pickCssBlockProp(css, /\bh1\s*\{([^}]{1,400})\}/i, /font-weight\s*:\s*([^;}{]+)/i) || String(weights.at(-1) || 700),
    h1LineHeight: liveScale.h1LineHeight || pickCssBlockProp(css, /\bh1\s*\{([^}]{1,400})\}/i, /line-height\s*:\s*([^;}{]+)/i) || "",
    h1LetterSpacing: liveScale.h1LetterSpacing || pickCssBlockProp(css, /\bh1\s*\{([^}]{1,400})\}/i, /letter-spacing\s*:\s*([^;}{]+)/i) || "",
    h2Size: liveScale.h2Size || pickCssBlockProp(css, /\bh2\s*\{([^}]{1,400})\}/i, /font-size\s*:\s*([^;}{]+)/i) || "",
    h2Weight: liveScale.h2Weight || pickCssBlockProp(css, /\bh2\s*\{([^}]{1,400})\}/i, /font-weight\s*:\s*([^;}{]+)/i) || "",
    bodySize: liveScale.bodySize || pickCssBlockProp(css, /\bbody\s*\{([^}]{1,400})\}/i, /font-size\s*:\s*([^;}{]+)/i) || "16px",
    bodyWeight: liveScale.bodyWeight || pickCssBlockProp(css, /\bbody\s*\{([^}]{1,400})\}/i, /font-weight\s*:\s*([^;}{]+)/i) || "400",
    bodyLineHeight: liveScale.bodyLineHeight || pickCssBlockProp(css, /\bbody\s*\{([^}]{1,400})\}/i, /line-height\s*:\s*([^;}{]+)/i) || "1.6",
    buttonWeight: liveScale.buttonWeight || "600",
  };

  // Köşe yuvarlaklıkları, gölgeler, cam efekti
  const radiiCount = new Map();
  for (const m of css.matchAll(/border-radius\s*:\s*([^;}{]{1,36})/gi)) {
    const v = m[1].trim().split(/\s+/)[0];
    if (/^\d+(?:\.\d+)?(px|rem|em|%)$/.test(v) && v !== "0px" && v !== "0") {
      radiiCount.set(v, (radiiCount.get(v) || 0) + 1);
    }
  }
  const radii = [...radiiCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([value, n]) => ({ value, n }));
  const pxNums = radii.map((r) => parseFloat(r.value) * (r.value.endsWith("rem") ? 16 : 1)).filter((n) => n > 0 && n < 200);
  const avgRadius = pxNums.length ? Math.round(pxNums.reduce((a, b) => a + b, 0) / pxNums.length) : 12;
  const radiusProfile = avgRadius <= 4 ? "Keskin" : avgRadius <= 14 ? "Dengeli" : "Yuvarlak";

  const shadows = [];
  const seenSh = new Set();
  for (const m of css.matchAll(/box-shadow\s*:\s*([^;}{]{6,140})/gi)) {
    const v = m[1].trim();
    if (!/^none$/i.test(v) && !seenSh.has(v) && shadows.length < 6) {
      seenSh.add(v);
      shadows.push(v);
    }
  }
  const glassValues = [...css.matchAll(/backdrop-filter\s*:\s*([^;}{]{4,80})/gi)].map((m) => m[1].trim()).filter((v) => !/^none$/i.test(v));

  // Animasyonlar, geçiş eğrileri ve etkileşim/hareket mekanikleri
  const keyframes = [];
  const seenKf = new Set();
  for (const m of css.matchAll(/@(?:-webkit-)?keyframes\s+([a-zA-Z0-9_-]{2,50})/gi)) {
    const name = m[1];
    if (!seenKf.has(name) && keyframes.length < 24) {
      seenKf.add(name);
      keyframes.push(name);
    }
  }
  const easings = [...new Set([...css.matchAll(/cubic-bezier\([^)]{5,48}\)/gi)].map((m) => m[0].replace(/\s+/g, "")))].slice(0, 4);
  const transitions = (css.match(/transition\s*:/gi) || []).length;
  const hoverCount = (css.match(/:hover\b/gi) || []).length;
  const hasMediaQueries = /@media\s*\([^)]*(?:max-width|min-width)/i.test(css);

  // Kütüphane ve ikon font tespiti
  const libSource = html.slice(0, 220_000) + "\n" + css.slice(0, 80_000);
  const libraries = [];
  for (const [label, re] of [
    ["Tailwind CSS", /tailwind|--tw-ring-|--tw-translate-/i],
    ["Bootstrap", /bootstrap|\.btn-primary|\.container-fluid/i],
    ["GSAP", /gsap|ScrollTrigger/i],
    ["Framer Motion", /framer-motion|data-projection-id/i],
    ["Swiper", /swiper/i],
    ["AOS Animasyon", /data-aos|aos\.css/i],
    ["Lottie", /lottie/i],
    ["Lenis / Yumuşak Kaydırma", /lenis|locomotive-scroll/i],
    ["Three.js / WebGL", /three(\.min)?\.js|<canvas/i],
    ["Chart / Veri Grafiği", /chart(\.min)?\.js|recharts|apexcharts|d3\./i],
    ["Alpine / HTMX", /x-data=|hx-get=|alpinejs/i],
    ["Font Awesome", /font-?awesome|\bfa-[a-z]/i],
    ["Lucide / Feather İkon", /lucide|feather-icons/i],
    ["Heroicons / Phosphor", /heroicons|phosphor/i],
    ["Material İkon", /material-icons|material-symbols/i],
    ["Tabler İkon", /tabler-icons|\bti-[a-z]/i],
  ]) {
    if (re.test(libSource)) libraries.push(label);
  }

  // Buton örnekleri (HTML + canlı meta: ok ikonu, ağırlık, hap/köşe şekli dahil)
  const buttons = [];
  const seenBtn = new Set();
  if (Array.isArray(liveMeta?.buttons) && liveMeta.buttons.length) {
    for (const b of liveMeta.buttons.slice(0, 8)) {
      const label = String(b.label || "").trim().slice(0, 40);
      if (!label || seenBtn.has(label.toLowerCase())) continue;
      seenBtn.add(label.toLowerCase());
      buttons.push({
        label,
        bg: String(b.bg || roles.primary).slice(0, 40),
        color: String(b.color || "#ffffff").slice(0, 40),
        radius: String(b.radius || avgRadius + "px").slice(0, 24),
        border: String(b.border || "none").slice(0, 60),
        weight: String(b.weight || typographyScale.buttonWeight || "600").slice(0, 12),
        hasArrow: Boolean(b.hasArrow) || /[›→↗>]/.test(label),
      });
    }
  }
  if (!buttons.length) {
    for (const m of html.matchAll(/<(button|a)\b([^>]*)>([\s\S]{1,220}?)<\/\1>/gi)) {
      const a = attrs("<" + m[1] + " " + m[2] + ">");
      if (m[1].toLowerCase() === "a" && !/btn|button|cta|primary|action|rounded-full/i.test(a.class || "")) continue;
      const label = cleanText(m[3], 36);
      if (!label || seenBtn.has(label.toLowerCase())) continue;
      seenBtn.add(label.toLowerCase());
      const isSecondary = /secondary|outline|ghost|light/i.test(a.class || "");
      const isPill = /rounded-full|pill/i.test(a.class || "");
      buttons.push({
        label,
        bg: isSecondary ? "transparent" : roles.primary,
        color: isSecondary ? roles.text : "#ffffff",
        radius: isPill ? "999px" : avgRadius + "px",
        border: isSecondary ? `1px solid ${roles.primary}` : "none",
        weight: typographyScale.buttonWeight || "600",
        hasArrow: /[›→↗>]/.test(label) || /<svg\b|arrow|chevron/i.test(m[3]),
      });
      if (buttons.length >= 6) break;
    }
  }

  // Satır içi SVG ikonlar ve ikon/grafik stili analizi
  const icons = [];
  const seenSvg = new Set();
  let strokeIcons = 0;
  let filledIcons = 0;
  const strokeWidths = new Map();
  for (const b of blocks(html, "svg")) {
    if (b.html.length < 40 || b.html.length > 16_000) continue;
    const key = b.html.replace(/\s+/g, " ").slice(0, 180);
    if (seenSvg.has(key)) continue;
    seenSvg.add(key);
    if (/stroke\s*=\s*["'](?!none)/i.test(b.html)) strokeIcons++;
    else filledIcons++;
    const sw = (b.html.match(/stroke-width\s*=\s*["']([0-9.]+)["']/i) || [])[1];
    if (sw) strokeWidths.set(sw, (strokeWidths.get(sw) || 0) + 1);
    const a = attrs((b.html.match(/<svg\b[^>]*>/i) || [""])[0]);
    const safeSvg = b.html
      .replace(/<script\b[\s\S]*?<\/script>/gi, "")
      .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
    icons.push({
      id: "svg-" + (icons.length + 1),
      label: a["aria-label"] || a.id || (a.class || "").split(/\s+/)[0] || "İkon " + (icons.length + 1),
      viewBox: a.viewbox || "0 0 24 24",
      svg: /xmlns=/.test(safeSvg) ? safeSvg : safeSvg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"'),
    });
    if (icons.length >= 24) break;
  }

  // Şablon ve banner yerleşim mimarisi
  const sectionsForDna = extractSections(html);
  const layout = inspectTemplateAndBanner(html, css, sectionsForDna, liveMeta);

  const iconStyle = strokeIcons > 0 && filledIcons > 0 && Math.abs(strokeIcons - filledIcons) <= 3
    ? "duotone"
    : strokeIcons >= filledIcons ? "stroke" : "filled";
  const dominantStrokeWidth = [...strokeWidths.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "1.75";
  const iconLibrary = libraries.find((l) => /İkon|Awesome|Heroicons/i.test(l)) || (icons.length ? "Özel Satır İçi SVG" : "Temiz Çizgisel SVG");

  const graphicPatterns = [];
  const addGraphic = (g) => { if (!graphicPatterns.includes(g)) graphicPatterns.push(g); };
  if (gradients.length > 0) addGraphic(layout.angledDividers ? "Diyagonal / Ağ Gradyan Sahnesi" : "Çok Renkli Gradyan Yüzeyler");
  if (glassValues.length > 0) addGraphic("Buzlu Cam Kartlar (Backdrop Blur)");
  if (icons.length > 0) addGraphic(iconStyle === "stroke" ? `Çizgisel SVG İkonlar (${dominantStrokeWidth}px)` : iconStyle === "duotone" ? "Çift Tonlu SVG İkonlar" : "Dolgulu Vektör İkonlar");
  if (buttons.some((b) => b.hasArrow)) addGraphic("Ok İkonlu (› / →) Eylem Düğmeleri");
  if (layout.hasLogoStrip) addGraphic("Marka / Referans Logo Şeridi");
  if (layout.angledDividers) addGraphic("Eğik (Diyagonal) Bölüm Kesimleri");
  if (/<canvas\b/i.test(html)) addGraphic("Canlı Canvas / Grafik Sahnesi");
  if (/chart|sparkline|polyline|<rect\b[^>]*height=/i.test(html)) addGraphic("Veri & İstatistik Grafik Kartları");
  if (shadows.length > 0) addGraphic("Katmanlı Yüzen Kart Gölgeleri");
  if (layout.hasEyebrow) addGraphic("Üst Vurgu Rozeti (Eyebrow Pill)");

  // Etkileşimli özellikler ve script/hareket mekanikleri
  const features = [];
  const addFeat = (name) => { if (!features.includes(name)) features.push(name); };
  if (/<nav\b|hamburger|menu-toggle|mobile-menu|drawer/i.test(html)) addFeat("Gezinme / Mobil menü");
  if (/role=["']tablist|nav-tabs|tab-pane|data-tab/i.test(html)) addFeat("Sekmeler");
  if (/<details\b|accordion|faq|sss|collapse/i.test(html)) addFeat("Akordeon / SSS");
  if (/swiper|carousel|slider|splide|slick/i.test(html)) addFeat("Slider / Karusel");
  if (/<dialog\b|role=["']dialog|modal/i.test(html)) addFeat("Modal / Pencere");
  if (/<form\b/i.test(html)) addFeat("Form / İletişim");
  if (/type=["']search|search-input|searchbar/i.test(html)) addFeat("Arama");
  if (/dark-mode|theme-toggle|data-theme|prefers-color-scheme/i.test(libSource)) addFeat("Açık / Koyu tema");
  if (keyframes.length > 0 || /data-aos|scroll-reveal|IntersectionObserver/i.test(libSource)) addFeat("Animasyon & Efektler");
  if (/<canvas\b|<video\b/i.test(html)) addFeat("Medya / Canvas");

  const interactions = [];
  const addInteraction = (name) => { if (!interactions.includes(name)) interactions.push(name); };
  if (layout.headerSticky) addInteraction("Kaydırmada Sabitlenen Üst Menü");
  if (/IntersectionObserver|data-aos|scroll-reveal|ScrollTrigger|animate-fade/i.test(libSource) || keyframes.length > 0) {
    addInteraction("Kaydırdıkça Beliren Bölümler (Scroll Reveal)");
  }
  if (hoverCount > 0 || /translateY\(-|scale\(1\.0/i.test(css)) addInteraction("Hover Kart Yükselmesi & Yumuşak Geçiş");
  if (buttons.some((b) => b.hasArrow)) addInteraction("Buton Üzerinde İleri Kayan Ok Hareketi");
  if (features.includes("Sekmeler")) addInteraction("Anlık Sekme / Görünüm Değiştirici");
  if (features.includes("Akordeon / SSS")) addInteraction("Açılır/Kapanır Akordeon Geçişi");
  if (features.includes("Slider / Karusel")) addInteraction("Kaydırmalı Vitrin / Karusel");
  if (/requestAnimationFrame|<canvas\b/i.test(libSource)) addInteraction("Canlı Arka Plan / Grafik Döngüsü");
  if (/countup|data-count|data-target/i.test(libSource)) addInteraction("Canlı Sayı / İstatistik Sayacı");
  if (!interactions.length && transitions > 0) addInteraction("Yumuşak Mikro Etkileşim Geçişleri");

  // Mobil uyumluluk değerlendirmesi
  const hasViewportMeta = /width\s*=\s*device-width/i.test(viewportMeta);
  const overflowX = Boolean(liveMeta?.mobile?.overflowX);
  const mobileReady = (hasViewportMeta && (hasMediaQueries || !overflowX)) || Boolean(altMobile);

  const themeObj = { roles, palette: baseTheme.palette, vars: baseTheme.vars, fonts };
  return {
    url: pageUrl,
    host: (() => { try { return new URL(pageUrl).hostname; } catch { return ""; } })(),
    title: title || (() => { try { return new URL(pageUrl).hostname; } catch { return "Web Sayfası"; } })(),
    description,
    palette: {
      roles,
      colors: baseTheme.palette.slice(0, 18),
      vars: baseTheme.vars,
      gradients,
    },
    typography: {
      fonts,
      fontLinks,
      weights,
      scale: typographyScale,
    },
    styles: {
      radii,
      avgRadius,
      radiusProfile,
      shadows,
      glass: glassValues.length > 0,
      glassValues: glassValues.slice(0, 4),
      hasGrid: /display\s*:\s*grid/i.test(css),
      hasFlex: /display\s*:\s*flex/i.test(css),
      stickyHeader: layout.headerSticky,
      angledDividers: layout.angledDividers,
    },
    layout,
    graphics: {
      iconStyle,
      strokeWidth: dominantStrokeWidth,
      iconLibrary,
      iconCount: icons.length,
      patterns: graphicPatterns,
    },
    effects: {
      keyframes,
      easings,
      transitions,
      hoverCount,
      libraries,
      interactions,
    },
    buttons,
    icons,
    features,
    mobile: {
      hasViewportMeta,
      hasMediaQueries,
      hasAlternateMobile: altMobile ? absUrl(altMobile.href, pageUrl) : null,
      overflowX,
      mobileReady,
      recommendedDevice: mobileReady ? "phone" : "desktop",
    },
    themeCss: themeCss(themeObj),
  };
}

// Opaque-origin previews keep their sandbox. Storage exists only inside this frame,
// is bounded and ephemeral; it never reads cookies or storage from the host page.
function explorerCompatibilityScript(pageUrl) {
  const safeUrl = JSON.stringify(String(pageUrl || "")).replace(/</g, "\\u003c");
  return `<script data-gm-explorer-compat="1">
(function(){
  if (window.__gmExplorerCompat) return;
  window.__gmExplorerCompat = true;
  var PAGE_URL = ${safeUrl}, memory = false, errors = 0, lastStatus = "", settled = false;
  function memoryStorage(){
    var values = new Map(), bytes = 0, target = Object.create(null);
    function quota(){ var error = new Error("Önizleme depolama sınırı aşıldı."); error.name = "QuotaExceededError"; throw error; }
    function setItem(key, value){
      key = String(key); value = String(value);
      var old = values.has(key) ? (key.length + values.get(key).length) * 2 : 0;
      var next = bytes - old + (key.length + value.length) * 2;
      if (next > 262144 || !values.has(key) && values.size >= 256) quota();
      values.set(key, value); bytes = next;
    }
    function removeItem(key){ key = String(key); if (values.has(key)) { bytes -= (key.length + values.get(key).length) * 2; values.delete(key); } }
    Object.defineProperties(target, {
      getItem: { configurable: true, value: function(key){ key = String(key); return values.has(key) ? values.get(key) : null; } },
      setItem: { configurable: true, value: setItem },
      removeItem: { configurable: true, value: removeItem },
      clear: { configurable: true, value: function(){ values.clear(); bytes = 0; } },
      key: { configurable: true, value: function(index){ index = Number(index) >>> 0; var value = Array.from(values.keys())[index]; return value === undefined ? null : value; } },
      length: { configurable: true, get: function(){ return values.size; } },
      toString: { configurable: true, value: function(){ return "[object Storage]"; } }
    });
    if (typeof Symbol !== "undefined") Object.defineProperty(target, Symbol.toStringTag, { configurable: true, value: "Storage" });
    return new Proxy(target, {
      get: function(object, key){ return Reflect.has(object, key) ? Reflect.get(object, key) : typeof key === "string" && values.has(key) ? values.get(key) : undefined; },
      set: function(object, key, value){ if (typeof key !== "string") return false; setItem(key, value); return true; },
      deleteProperty: function(object, key){ if (Reflect.has(object, key)) return false; removeItem(key); return true; },
      has: function(object, key){ return Reflect.has(object, key) || values.has(key); },
      ownKeys: function(object){ var keys = Reflect.ownKeys(object); values.forEach(function(value, key){ if (keys.indexOf(key) < 0) keys.push(key); }); return keys; },
      getOwnPropertyDescriptor: function(object, key){ return Reflect.getOwnPropertyDescriptor(object, key) || (values.has(key) ? { configurable: true, enumerable: true, writable: true, value: values.get(key) } : undefined); }
    });
  }
  ["localStorage", "sessionStorage"].forEach(function(name){
    try { var storage = window[name]; if (!storage || typeof storage.getItem !== "function") throw new Error("unavailable"); storage.getItem("__gm_preview_probe__"); }
    catch(error){ try { Object.defineProperty(window, name, { configurable: true, value: memoryStorage() }); memory = true; } catch(ignored){} }
  });
  // A preview never installs a worker. A harmless container preserves common PWA
  // capability checks and promise chains without granting an origin or controller.
  try {
    var registration = { active: null, installing: null, waiting: null, scope: "", updateViaCache: "none",
      addEventListener: function(){}, removeEventListener: function(){}, update: function(){ return Promise.resolve(registration); }, unregister: function(){ return Promise.resolve(false); } };
    var worker = { controller: null, ready: new Promise(function(){}),
      addEventListener: function(){}, removeEventListener: function(){}, startMessages: function(){},
      register: function(){ return Promise.resolve(registration); }, getRegistration: function(){ return Promise.resolve(undefined); }, getRegistrations: function(){ return Promise.resolve([]); } };
    Object.defineProperty(window.navigator, "serviceWorker", { configurable: true, value: worker });
  } catch(ignored){}
  // BrowserRouter defaults to document.defaultView. In srcdoc its native path is
  // "srcdoc", which cannot match the source site's "/" route. Supply only that
  // view with isolated routing state; the real Location/origin/history stay intact.
  try {
    if (/^about:srcdoc(?:[?#]|$)/.test(window.location.href)) {
      var source = new URL(PAGE_URL);
      if (/^https?:$/.test(source.protocol) && !source.username && !source.password) {
        var sourceOrigin = source.origin, entries = [{ url: source.href, json: "null", bytes: source.href.length * 2 + 8 }], position = 0, historyBytes = entries[0].bytes;
        function routingError(name, message){ var error = new Error(message); error.name = name; return error; }
        function routeUrl(value){
          var url = value == null ? new URL(entries[position].url) : new URL(String(value), entries[position].url);
          if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.href.length > 2000) throw routingError("SecurityError", "Önizleme bu adrese gidemez.");
          return url;
        }
        function requestNavigation(value){
          var url = routeUrl(value);
          // The parent validates every destination before fetching. Never change
          // this frame's virtual origin to a foreign site or reuse its local state.
          try { parent.postMessage({ gm: "explorer", type: "nav", url: url.href, label: url.pathname.slice(0, 80) }, "*"); } catch(ignored){}
        }
        function stateJson(state){
          try {
            var json = JSON.stringify(state == null ? null : state, function(key, value){
              if (typeof value === "function" || typeof value === "symbol" || typeof value === "bigint") throw new Error("unsupported");
              return value;
            });
            if (typeof json !== "string") throw new Error("unsupported");
            return json;
          } catch(error){ throw routingError("DataCloneError", "Önizleme geçmişi yalnızca JSON uyumlu veri taşıyabilir."); }
        }
        function storeHistory(state, url, replace){
          var nextUrl = routeUrl(url);
          if (nextUrl.origin !== sourceOrigin) throw routingError("SecurityError", "Geçmiş yalnızca kaynak site içinde değişebilir.");
          var json = stateJson(state), bytes = (json.length + nextUrl.href.length) * 2;
          if (bytes > 131072) throw routingError("QuotaExceededError", "Önizleme geçmişi boyut sınırını aştı.");
          var entry = { url: nextUrl.href, json: json, bytes: bytes };
          if (replace) { historyBytes -= entries[position].bytes; entries[position] = entry; }
          else {
            entries.splice(position + 1).forEach(function(old){ historyBytes -= old.bytes; });
            entries.push(entry); position++;
          }
          historyBytes += bytes;
          while (entries.length > 30 || historyBytes > 131072) {
            var remove = position > 0 ? 0 : entries.length - 1;
            historyBytes -= entries[remove].bytes; entries.splice(remove, 1);
            if (remove < position) position--;
          }
        }
        function goHistory(delta){
          delta = Number(delta || 0);
          if (!Number.isFinite(delta)) return;
          delta = Math.trunc(delta);
          if (!delta) { requestNavigation(entries[position].url); return; }
          var next = position + delta;
          if (next < 0 || next >= entries.length) return;
          position = next;
          var state = JSON.parse(entries[position].json);
          try {
            var event = typeof window.PopStateEvent === "function" ? new window.PopStateEvent("popstate", { state: state }) : new window.Event("popstate");
            if (!("state" in event)) Object.defineProperty(event, "state", { value: state });
            window.dispatchEvent(event);
          } catch(ignored){}
        }
        var virtualHistory = { pushState: function(state, title, url){ storeHistory(state, url, false); }, replaceState: function(state, title, url){ storeHistory(state, url, true); },
          go: goHistory, back: function(){ goHistory(-1); }, forward: function(){ goHistory(1); }, scrollRestoration: "auto" };
        Object.defineProperties(virtualHistory, { state: { get: function(){ return JSON.parse(entries[position].json); } }, length: { get: function(){ return entries.length; } } });
        var virtualLocation = { assign: requestNavigation, replace: requestNavigation, reload: function(){ requestNavigation(entries[position].url); }, toString: function(){ return entries[position].url; } };
        Object.defineProperty(virtualLocation, "href", { get: function(){ return entries[position].url; }, set: requestNavigation });
        ["origin", "protocol", "host", "hostname", "port", "pathname", "search", "hash"].forEach(function(name){
          Object.defineProperty(virtualLocation, name, { get: function(){ return new URL(entries[position].url)[name]; } });
        });
        var methodCache = Object.create(null);
        var receiverMethods = /^(?:getComputedStyle|getSelection|matchMedia|requestAnimationFrame|cancelAnimationFrame|requestIdleCallback|cancelIdleCallback|addEventListener|removeEventListener|dispatchEvent|setTimeout|clearTimeout|setInterval|clearInterval|scroll|scrollTo|scrollBy|focus|blur|atob|btoa|postMessage|fetch|structuredClone)$/;
        var routingWindow = new Proxy(window, {
          get: function(target, name){
            if (name === "location") return virtualLocation;
            if (name === "history") return virtualHistory;
            var value = Reflect.get(target, name, target);
            if (typeof name === "string" && receiverMethods.test(name) && typeof value === "function") {
              var cached = methodCache[name];
              if (!cached || cached.original !== value) methodCache[name] = { original: value, bound: value.bind(target) };
              return methodCache[name].bound;
            }
            return value; // Constructors/prototypes and page-defined functions keep their identity.
          },
          set: function(target, name, value){ if (name === "location") { requestNavigation(value); return true; } if (name === "history") return false; return Reflect.set(target, name, value, target); }
        });
        Object.defineProperty(document, "defaultView", { configurable: true, value: routingWindow });
      }
    }
  } catch(ignored){}
  function send(status){
    if (lastStatus === status) return;
    lastStatus = status;
    try { parent.postMessage({ gm: "explorer", type: "runtime-status", url: PAGE_URL, status: status, storage: memory ? "memory" : "native", errors: errors }, "*"); } catch(error){}
  }
  function hasContent(){
    var body = document.body;
    if (!body) return false;
    if (String(body.innerText || "").trim().length >= 2) return true;
    var media = body.querySelectorAll("img,svg,canvas,video,iframe");
    for (var i = 0; i < media.length && i < 100; i++) {
      if (media[i].closest("[data-gm-clip-ui]")) continue;
      var box = media[i].getBoundingClientRect();
      if (box.width > 16 && box.height > 16) return true;
    }
    return false;
  }
  function inspect(){ try { if (hasContent()) send("ready"); else if (settled) send(errors ? "error" : "blank"); } catch(error){} }
  function recordError(){ errors = Math.min(10, errors + 1); if (settled) inspect(); }
  window.addEventListener("error", recordError, true);
  window.addEventListener("unhandledrejection", recordError);
  window.addEventListener("load", inspect, { once: true });
  send("loading");
  setTimeout(inspect, 600); setTimeout(inspect, 1800);
  setTimeout(function(){ settled = true; inspect(); }, 7000);
  if (typeof MutationObserver !== "undefined" && document.documentElement) {
    var scheduled = false;
    var observer = new MutationObserver(function(){
      if (scheduled) return; scheduled = true;
      setTimeout(function(){ scheduled = false; inspect(); }, 250);
    });
    observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    setTimeout(function(){ observer.disconnect(); }, 30000);
  }
})();
</script>`;
}

function workerRegistrationScript(src, base) {
  try { return /\/(?:registerSW|register-sw|registerServiceWorker|service-worker-register)(?:[.-][\w-]+)?\.m?js$/i.test(new URL(src, base).pathname); }
  catch { return false; }
}

// ---------- Canlı Önizleme Köprü Betiği (iframe içinde çalışır, origin: null) ----------
function explorerBridgeScript(pageUrl) {
  const safeUrl = JSON.stringify(String(pageUrl || "")).replace(/</g, "\\u003c");
  return `<script data-gm-explorer-bridge="1">
(function(){
  if (window.__gmExplorerBridge) return;
  window.__gmExplorerBridge = true;
  var PAGE_URL = ${safeUrl};
  function send(msg){ try { parent.postMessage(Object.assign({ gm: "explorer" }, msg), "*"); } catch(e){} }
  function toHex(color){
    if (!color || color === "transparent" || color === "rgba(0, 0, 0, 0)") return "";
    var m = color.match(/rgba?\\((\\d+)\\s*,\\s*(\\d+)\\s*,\\s*(\\d+)/i);
    if (!m) return "";
    return "#" + [m[1], m[2], m[3]].map(function(n){ return Math.max(0, Math.min(255, +n)).toString(16).padStart(2, "0"); }).join("");
  }
  function measureMobile(){
    var vp = document.querySelector('meta[name="viewport" i]');
    var hasVp = !!(vp && /device-width/i.test(vp.getAttribute("content") || ""));
    var sw = document.documentElement ? document.documentElement.scrollWidth : 0;
    var iw = window.innerWidth || 0;
    return {
      hasViewportMeta: hasVp,
      overflowX: iw > 0 && sw > iw + 8,
      scrollWidth: sw,
      innerWidth: iw,
      height: document.documentElement ? document.documentElement.scrollHeight : 0
    };
  }
  function collectLiveMeta(){
    var body = document.body;
    var bs = body ? getComputedStyle(body) : null;
    var h1 = document.querySelector("h1");
    var h1s = h1 ? getComputedStyle(h1) : null;
    var h2 = document.querySelector("h2");
    var h2s = h2 ? getComputedStyle(h2) : null;
    var navLink = document.querySelector("header a, nav a");
    var navs = navLink ? getComputedStyle(navLink) : null;
    var headerEl = document.querySelector("header, nav");
    var hs = headerEl ? getComputedStyle(headerEl) : null;
    var cardEl = document.querySelector("article, [class*='card' i], section > div > div");
    var cs = cardEl ? getComputedStyle(cardEl) : null;
    var mutedEl = document.querySelector("h1 + p, section p");
    var ms = mutedEl ? getComputedStyle(mutedEl) : null;
    var buttons = [];
    var seen = new Set();
    var btns = document.querySelectorAll("button, a[class*='btn' i], a[class*='button' i], a[class*='cta' i], input[type='submit']");
    for (var i = 0; i < btns.length && buttons.length < 8; i++) {
      var el = btns[i];
      var lbl = (el.innerText || el.value || el.getAttribute("aria-label") || "").trim().slice(0, 40);
      if (!lbl || seen.has(lbl.toLowerCase())) continue;
      seen.add(lbl.toLowerCase());
      var st = getComputedStyle(el);
      buttons.push({
        label: lbl,
        bg: toHex(st.backgroundColor) || st.backgroundColor,
        color: toHex(st.color) || st.color,
        radius: st.borderRadius,
        weight: st.fontWeight || "",
        hasArrow: /[›→↗>]/.test(lbl) || !!el.querySelector("svg"),
        border: st.borderWidth !== "0px" ? (st.borderWidth + " " + st.borderStyle + " " + st.borderColor) : "none"
      });
    }
    var fonts = [];
    if (bs && bs.fontFamily) fonts.push(bs.fontFamily.split(",")[0].replace(/['"]/g, "").trim());
    if (h1s && h1s.fontFamily) fonts.push(h1s.fontFamily.split(",")[0].replace(/['"]/g, "").trim());
    var primaryBtn = buttons.find(function(b){ return /^#[0-9a-f]{6}$/i.test(b.bg) && b.bg !== "#ffffff" && b.bg !== "#000000"; });
    var gradients = [];
    try {
      var gradNodes = document.querySelectorAll("header, section, main, [class*='hero' i], [class*='gradient' i], [class*='banner' i]");
      for (var gi = 0; gi < gradNodes.length && gi < 20 && gradients.length < 5; gi++) {
        var bgi = getComputedStyle(gradNodes[gi]).backgroundImage || "";
        if (/gradient\\(/i.test(bgi) && gradients.indexOf(bgi) < 0) gradients.push(bgi.slice(0, 240));
      }
    } catch(e){}
    var heroLayout = "";
    var twoToneHeading = false;
    var hasEyebrow = false;
    var hasLogoStrip = false;
    try {
      if (h1) {
        var h1Spans = h1.querySelectorAll("span, strong, em");
        for (var si = 0; si < h1Spans.length; si++) {
          if (toHex(getComputedStyle(h1Spans[si]).color) !== toHex(h1s.color)) { twoToneHeading = true; break; }
        }
        var heroRoot = h1.closest("section, header, main") || h1.parentElement;
        if (heroRoot) {
          var hr = heroRoot.getBoundingClientRect();
          var h1r = h1.getBoundingClientRect();
          if (hr.width > 720 && h1r.width < hr.width * 0.68 && Math.abs((h1r.left + h1r.width / 2) - (hr.left + hr.width / 2)) > 80) {
            heroLayout = "split";
          } else if (h1s && h1s.textAlign === "center") {
            heroLayout = "centered";
          }
          if (h1.previousElementSibling && (h1.previousElementSibling.innerText || "").trim().length < 60) hasEyebrow = true;
        }
      }
      hasLogoStrip = !!document.querySelector("[class*='logo' i] svg, [class*='partner' i], [class*='client' i], [class*='brand' i]");
    } catch(e){}
    var computedCss = "";
    try {
      for (var s = 0; s < document.styleSheets.length; s++) {
        var sheet = document.styleSheets[s];
        try {
          var rules = sheet.cssRules;
          if (!rules) continue;
          for (var r = 0; r < rules.length && computedCss.length < 350000; r++) {
            computedCss += rules[r].cssText + "\\n";
          }
        } catch(e){}
      }
    } catch(e){}
    return {
      url: PAGE_URL,
      title: document.title || "",
      mobile: measureMobile(),
      computedColors: {
        background: bs ? toHex(bs.backgroundColor) : "",
        surface: cs ? toHex(cs.backgroundColor) : "",
        text: bs ? toHex(bs.color) : "",
        muted: ms ? toHex(ms.color) : "",
        primary: primaryBtn ? primaryBtn.bg : ""
      },
      gradients: gradients,
      fonts: fonts.filter(Boolean),
      typographyScale: {
        bodySize: bs ? bs.fontSize : "",
        bodyWeight: bs ? bs.fontWeight : "",
        bodyLineHeight: bs ? bs.lineHeight : "",
        h1Size: h1s ? h1s.fontSize : "",
        h1Weight: h1s ? h1s.fontWeight : "",
        h1LineHeight: h1s ? h1s.lineHeight : "",
        h1LetterSpacing: h1s ? h1s.letterSpacing : "",
        h2Size: h2s ? h2s.fontSize : "",
        h2Weight: h2s ? h2s.fontWeight : "",
        navWeight: navs ? navs.fontWeight : "",
        buttonWeight: primaryBtn ? primaryBtn.weight : ""
      },
      layout: {
        headerSticky: !!(hs && (hs.position === "sticky" || hs.position === "fixed")),
        headerGlass: !!(hs && hs.backdropFilter && hs.backdropFilter !== "none"),
        heroLayout: heroLayout,
        twoToneHeading: twoToneHeading,
        hasEyebrow: hasEyebrow,
        hasLogoStrip: hasLogoStrip
      },
      buttons: buttons,
      computedCss: computedCss
    };
  }
  function notifyReady(){
    send({ type: "ready", url: PAGE_URL, title: document.title || "", mobile: measureMobile() });
  }
  if (document.readyState === "complete") notifyReady();
  else window.addEventListener("load", notifyReady, { once: true });
  setTimeout(notifyReady, 600);

  // ---------- Etkileşimli Bölüm / Alan Kesici (Beyaz Tasarım Sahnesi için) ----------
  var clipActive = false;
  var referenceActive = false, workshopActive = false;
  var clipOverlay = null;
  var clipBadge = null;
  var lastHover = null;

  function ensureClipOverlay(){
    if (clipOverlay) return;
    clipOverlay = document.createElement("div");
    clipOverlay.setAttribute("data-gm-clip-ui", "1");
    clipOverlay.style.cssText = "position:fixed;pointer-events:none;z-index:2147483646;border:2px solid #4285f4;background:rgba(66,133,244,0.14);border-radius:10px;transition:all 90ms ease;display:none;box-shadow:0 0 0 1px rgba(255,255,255,0.55) inset;";
    clipBadge = document.createElement("div");
    clipBadge.style.cssText = "position:absolute;top:-26px;left:0;padding:3px 9px;border-radius:999px;background:#1a68d6;color:#fff;font:600 11px/1.2 system-ui,sans-serif;white-space:nowrap;box-shadow:0 4px 12px rgba(26,104,214,0.35);";
    clipOverlay.appendChild(clipBadge);
    document.documentElement.appendChild(clipOverlay);
  }
  function hideClipOverlay(){
    if (clipOverlay) clipOverlay.style.display = "none";
    lastHover = null;
  }
  function pickClipTarget(el){
    if (!el || !el.closest) return null;
    if (el.closest("[data-gm-clip-ui]")) return null;
    var cur = el;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      var r = cur.getBoundingClientRect();
      if (r.width >= 48 && r.height >= 28 && r.width <= window.innerWidth * 1.1) {
        if (/^(SECTION|HEADER|NAV|ARTICLE|ASIDE|MAIN|FOOTER|FORM|FIGURE|CARD|LI|UL|BUTTON|A|H1|H2)$/i.test(cur.tagName) || (r.width >= 120 && r.height >= 64)) {
          return cur;
        }
      }
      cur = cur.parentElement;
    }
    return el !== document.documentElement ? el : null;
  }
  function extractClipColors(rootEl){
    var found = [];
    var seen = new Set();
    function add(c){
      var hx = toHex(c);
      if (hx && !seen.has(hx)) { seen.add(hx); found.push(hx); }
    }
    var nodes = [rootEl];
    try {
      var kids = rootEl.querySelectorAll("*");
      for (var i = 0; i < kids.length && i < 60; i++) nodes.push(kids[i]);
    } catch(e){}
    for (var j = 0; j < nodes.length && found.length < 6; j++) {
      try {
        var st = getComputedStyle(nodes[j]);
        add(st.backgroundColor);
        add(st.color);
        add(st.borderColor);
      } catch(e){}
    }
    return found;
  }
  function effectiveBg(el){
    var cur = el;
    while (cur && cur.nodeType === 1) {
      try {
        var bg = getComputedStyle(cur).backgroundColor;
        var m = bg && bg.match(/^rgba?\\(\\s*(\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\s*\\)/i);
        if (m && (m[4] === undefined || parseFloat(m[4]) > 0.08)) {
          var hx = toHex(bg);
          if (hx) return hx;
        }
      } catch(e){}
      cur = cur.parentElement;
    }
    var scheme = "";
    try { scheme = getComputedStyle(document.documentElement).colorScheme || ""; } catch(e){}
    return /dark/i.test(scheme) ? "#0f1117" : "#ffffff";
  }
  function effectiveFg(el, fallbackBg){
    var cur = el;
    while (cur && cur.nodeType === 1) {
      try {
        var fg = toHex(getComputedStyle(cur).color);
        if (fg && fg.toLowerCase() !== String(fallbackBg || "").toLowerCase()) return fg;
      } catch(e){}
      cur = cur.parentElement;
    }
    return /^#0|^#1|^#2/i.test(String(fallbackBg || "")) ? "#f3f4f6" : "#111827";
  }
  function readPageCssBrief(){
    var out = "";
    try {
      for (var s = 0; s < document.styleSheets.length; s++) {
        try {
          var rules = document.styleSheets[s].cssRules;
          if (!rules) continue;
          for (var r = 0; r < rules.length && out.length < 240000; r++) out += rules[r].cssText + "\\n";
        } catch(e){}
      }
    } catch(e){}
    return out;
  }
  function wakeFullPageDom(){
    try {
      var imgs = document.querySelectorAll("img[data-src],img[data-lazy-src],img[data-original],img[loading='lazy'],source[data-srcset]");
      for (var i = 0; i < imgs.length; i++) {
        var im = imgs[i];
        im.removeAttribute("loading");
        var ds = im.getAttribute("data-src") || im.getAttribute("data-lazy-src") || im.getAttribute("data-original");
        if (ds && (!im.getAttribute("src") || /^data:image\\/(gif|svg)/i.test(im.getAttribute("src") || ""))) im.setAttribute("src", ds);
        var dss = im.getAttribute("data-srcset");
        if (dss && !im.getAttribute("srcset")) im.setAttribute("srcset", dss);
      }
      var bgs = document.querySelectorAll("[data-bg],[data-background],[data-background-image]");
      for (var b = 0; b < bgs.length; b++) {
        var bel = bgs[b];
        var bgUrl = bel.getAttribute("data-bg") || bel.getAttribute("data-background") || bel.getAttribute("data-background-image");
        if (bgUrl && !bel.style.backgroundImage) bel.style.backgroundImage = "url(" + JSON.stringify(bgUrl) + ")";
      }
    } catch(e){}
  }

  var pickScope = "auto";
  function readText(el) {
    return String(el && el.innerText || "").trim().slice(0, 8000);
  }
  function readLinks(el) {
    var links = [], seen = new Set();
    if (!el) return links;
    var anchors = el.querySelectorAll("a[href]");
    for (var i=0; i<Math.min(anchors.length, 120) && links.length<12; i++) {
      var anchor = anchors[i], title = readText(anchor).slice(0, 90);
      if (!title || !anchor.getClientRects().length || seen.has(anchor.href)) continue;
      try {
        var u = new URL(anchor.href);
        if (!["https:", "http:"].includes(u.protocol) || u.username || u.password || u.href.length>2000) continue;
        links.push({url:u.href,title:title});
        seen.add(u.href);
      } catch(e){}
    }
    return links;
  }
  function referenceTarget(e){
    if (pickScope === "element") return e.target.closest("[data-gm-clip-ui]") ? null : e.target;
    if (pickScope === "section") return e.target.closest("section,article,header,footer,nav,aside,figure,main") || pickClipTarget(e.target);

    var el = e.target;
    var tag = el && el.closest ? el.closest("img,table,[role=table],[role=grid]") : null;
    var below = document.elementsFromPoint ? document.elementsFromPoint(e.clientX, e.clientY) : [];
    return tag || below.find(function(node){ return node.matches("img"); }) || pickClipTarget(el);
  }
  function sendReference(target, extra){
    extra = extra || {};
    var img = target.matches("img") ? target : target.querySelector("picture img,img");
    var r = target.getBoundingClientRect();
    var style = getComputedStyle(target);
    var textNode = target.querySelector("h1,h2,h3,th,p") || target;
    var type = getComputedStyle(textNode);
    var table = target.matches("table,[role=table],[role=grid]") ? target : target.querySelector("table,[role=table],[role=grid]");
    var layout = style.display;
    if (style.display.includes("grid")) layout += " / " + style.gridTemplateColumns;
    if (style.display.includes("flex")) layout += " / " + style.flexDirection;
    var imgUrl = img && (img.currentSrc || img.src);
    if (!imgUrl && style.backgroundImage.startsWith('url("') && style.backgroundImage.endsWith('")')) {
      imgUrl = style.backgroundImage.slice(5, -2);
    }
    var cut = buildCut(target);
    if (!extra.dragged) { try { mcCutEffect(target); } catch(e){} }
    var payload = {
      type: "reference",
      excerpt: readText(target), links: readLinks(target),
      cut: cut && !cut.tooBig ? cut : null,
      cutTooBig: !!(cut && cut.tooBig),
      dragged: !!extra.dragged,
      pageUrl: PAGE_URL,
      rect: { x: r.left, y: r.top, w: r.width, h: r.height },
      label: ((img && img.alt) || target.getAttribute("aria-label") || target.tagName.toLowerCase()).slice(0, 72),
      imageUrl: typeof imgUrl === "string" && imgUrl.length <= 2000 && /^https?:/i.test(imgUrl) ? imgUrl : "",
      width: Math.round(r.width),
      height: Math.round(r.height),
      font: type.fontFamily.slice(0, 100),
      fontSize: type.fontSize,
      weight: type.fontWeight,
      lineHeight: type.lineHeight,
      colors: extractClipColors(target),
      layout: layout.slice(0, 120),
      gap: style.gap,
      radius: style.borderRadius,
      table: table ? { rows: table.querySelectorAll("tr,[role=row]").length, headers: table.querySelectorAll("th,[role=columnheader]").length } : null
    };
    send(payload);
  }

  // ---------- Sihirli Kesim: seçilen bölümün ağacı, hesaplanmış stilleri, sürükleme ve kesim efekti ----------
  var MC_PROPS = ["display","position","top","right","bottom","left","z-index","float","clear","box-sizing","width","height",
    "min-width","min-height","max-width","max-height","margin-top","margin-right","margin-bottom","margin-left",
    "padding-top","padding-right","padding-bottom","padding-left","flex-direction","flex-wrap","justify-content","justify-items",
    "align-items","align-content","align-self","justify-self","flex-grow","flex-shrink","flex-basis","order","row-gap","column-gap",
    "grid-template-columns","grid-template-rows","grid-template-areas","grid-column","grid-row","grid-auto-flow","grid-auto-columns","grid-auto-rows",
    "font-family","font-size","font-weight","font-style","line-height","letter-spacing","text-align","text-transform",
    "text-decoration-line","text-decoration-color","text-indent","text-overflow","text-shadow","white-space","word-break","color",
    "background-color","background-image","background-size","background-position","background-repeat","background-clip",
    "border-top-width","border-right-width","border-bottom-width","border-left-width","border-top-style","border-right-style",
    "border-bottom-style","border-left-style","border-top-color","border-right-color","border-bottom-color","border-left-color",
    "border-top-left-radius","border-top-right-radius","border-bottom-right-radius","border-bottom-left-radius",
    "box-shadow","opacity","overflow-x","overflow-y","object-fit","object-position","aspect-ratio","transform","transform-origin",
    "transition","animation-name","animation-duration","animation-timing-function","animation-iteration-count","animation-delay",
    "animation-direction","animation-fill-mode","filter","backdrop-filter","list-style-type","cursor","vertical-align","visibility",
    "clip-path","mix-blend-mode","fill","stroke","-webkit-background-clip","-webkit-text-fill-color","-webkit-line-clamp","-webkit-box-orient"];
  var MC_INHERIT = {"color":1,"font-family":1,"font-size":1,"font-weight":1,"font-style":1,"line-height":1,"letter-spacing":1,
    "text-align":1,"text-transform":1,"white-space":1,"word-break":1,"visibility":1,"cursor":1,"list-style-type":1,"text-indent":1,
    "fill":1,"stroke":1,"-webkit-text-fill-color":1,"text-shadow":1};
  var MC_PSEUDO = ["display","position","top","right","bottom","left","width","height","margin-top","margin-right","margin-bottom",
    "margin-left","padding-top","padding-right","padding-bottom","padding-left","background-color","background-image","background-size",
    "background-position","background-repeat","border-top-width","border-right-width","border-bottom-width","border-left-width",
    "border-top-style","border-right-style","border-bottom-style","border-left-style","border-top-color","border-right-color",
    "border-bottom-color","border-left-color","border-top-left-radius","border-top-right-radius","border-bottom-right-radius",
    "border-bottom-left-radius","color","font-size","font-weight","line-height","transform","opacity","box-shadow","z-index"];
  var MC_TRIVIAL = {"auto":1,"none":1,"normal":1,"0px":1,"rgba(0, 0, 0, 0)":1,"static":1,"visible":1,"0s":1};
  var mcDefaults = {}, mcFrame = null, mcCount = 0, mcTrunc = false, mcAnims = {}, mcFamilies = {};
  var mcSuppressClick = false, mcDrag = null;

  function mcDefault(tag){
    if (mcDefaults[tag]) return mcDefaults[tag];
    var out = {};
    try {
      if (!mcFrame) {
        mcFrame = document.createElement("iframe");
        mcFrame.setAttribute("data-gm-clip-ui", "1");
        mcFrame.setAttribute("aria-hidden", "true");
        mcFrame.setAttribute("tabindex", "-1");
        mcFrame.style.cssText = "position:absolute;left:-9999px;top:0;width:10px;height:10px;border:0;visibility:hidden;pointer-events:none";
        document.documentElement.appendChild(mcFrame);
      }
      var d = mcFrame.contentDocument;
      if (!d.body) { d.open(); d.write("<!doctype html><html><body></body></html>"); d.close(); }
      var el = d.createElement(tag);
      if (tag === "a") el.setAttribute("href", "#");
      d.body.appendChild(el);
      var cs = mcFrame.contentWindow.getComputedStyle(el);
      for (var i = 0; i < MC_PROPS.length; i++) out[MC_PROPS[i]] = cs.getPropertyValue(MC_PROPS[i]);
      el.remove();
    } catch(e){}
    mcDefaults[tag] = out;
    return out;
  }
  function mcNum(v){ return parseFloat(v) || 0; }
  function mcStyles(el, cs, parentCs, isRoot, rect, parentRect){
    var tag = el.tagName.toLowerCase();
    var def = mcDefault(tag);
    var hasDef = !!def.display;
    var out = {};
    for (var i = 0; i < MC_PROPS.length; i++) {
      var p = MC_PROPS[i], v = cs.getPropertyValue(p);
      if (!v) continue;
      if (MC_INHERIT[p] && !isRoot) {
        if (parentCs && parentCs.getPropertyValue(p) === v) continue;
      } else if (hasDef ? def[p] === v : MC_TRIVIAL[v]) continue;
      out[p] = v;
    }
    var media = /^(img|svg|video|canvas|iframe|hr|input|textarea|select|button|picture)$/.test(tag);
    if (isRoot) {
      ["width","height","top","right","bottom","left","margin-top","margin-right","margin-bottom","margin-left","transform","float","grid-column","grid-row","align-self","justify-self","order","flex-grow","flex-shrink","flex-basis"].forEach(function(k){ delete out[k]; });
      if (out.position === "absolute" || out.position === "fixed" || out.position === "sticky") delete out.position;
    } else if (!media) {
      var disp = cs.display || "";
      if (disp === "inline") { delete out.width; delete out.height; }
      else {
        var pdisp = parentCs ? parentCs.display : "";
        var pw = parentRect && parentCs ? parentRect.width - mcNum(parentCs.paddingLeft) - mcNum(parentCs.paddingRight) - mcNum(parentCs.borderLeftWidth) - mcNum(parentCs.borderRightWidth) : 0;
        var abs = cs.position === "absolute" || cs.position === "fixed";
        if (!abs && (Math.abs(rect.width - pw) < 2 || pdisp.indexOf("grid") >= 0 || (pdisp.indexOf("flex") >= 0 && mcNum(cs.flexGrow) > 0))) delete out.width;
        var filled = el.children.length > 0 || (el.textContent || "").trim().length > 0;
        if (filled && !abs && (cs.overflowY === "visible" || cs.overflowY === "") && cs.backgroundImage === "none") delete out.height;
      }
    }
    if (out["animation-name"]) out["animation-name"].split(",").forEach(function(n){ n = n.trim(); if (n && n !== "none") mcAnims[n] = 1; });
    if (cs.fontFamily) mcFamilies[cs.fontFamily.split(",")[0].replace(/["']/g, "").trim().toLowerCase()] = 1;
    return out;
  }
  function mcPseudo(el, which){
    try {
      var ps = getComputedStyle(el, which);
      var c = ps.getPropertyValue("content");
      if (!c || c === "none" || c === "normal" || ps.display === "none") return null;
      var out = { content: c };
      for (var i = 0; i < MC_PSEUDO.length; i++) {
        var v = ps.getPropertyValue(MC_PSEUDO[i]);
        if (v && !MC_TRIVIAL[v]) out[MC_PSEUDO[i]] = v;
      }
      return out;
    } catch(e){ return null; }
  }
  function mcIsLogo(el, rect){
    var a = el.closest ? el.closest("a") : null;
    var txt = [el.getAttribute("alt"), el.getAttribute("src"), el.getAttribute("class"), el.id, el.getAttribute("aria-label"),
      a && a.getAttribute("aria-label"), a && a.getAttribute("class")].join(" ").toLowerCase();
    if (/logo|brand|wordmark/.test(txt)) return true;
    var head = el.closest ? el.closest("header,nav,[role=banner]") : null;
    if (head && a) {
      try { var u = new URL(a.getAttribute("href") || "", document.baseURI); if (u.pathname === "/" || u.pathname === "") return rect.width >= 24; } catch(e){}
    }
    return false;
  }
  function mcAttrs(el, tag){
    var out = {}, keep = ["role","aria-label","aria-hidden","title","lang","dir"];
    if (tag === "a") keep.push("target");
    if (tag === "img") keep.push("alt","sizes","loading");
    if (tag === "input") keep.push("type","placeholder","name","autocomplete");
    if (tag === "textarea") keep.push("placeholder","name","rows");
    if (tag === "button") keep.push("type");
    if (tag === "th" || tag === "td") keep.push("colspan","rowspan","scope");
    if (tag === "ol") keep.push("start");
    for (var i = 0; i < keep.length; i++) { var v = el.getAttribute(keep[i]); if (v !== null) out[keep[i]] = String(v).slice(0, 400); }
    if (tag === "a" && el.href) out.href = String(el.href).slice(0, 2000);
    if (tag === "img") {
      var src = el.currentSrc || el.src || "";
      if (/^https?:/i.test(src) || /^data:image/i.test(src)) out.src = src.slice(0, 4000);
      var set = el.getAttribute("srcset");
      if (set) out.srcset = set.slice(0, 2000);
    }
    if (tag === "input" && (el.type === "checkbox" || el.type === "radio") && el.checked) out.checked = "checked";
    return out;
  }
  function mcSvg(el, cs, rect){
    var clone = el.cloneNode(true);
    clone.setAttribute("width", String(Math.round(rect.width)));
    clone.setAttribute("height", String(Math.round(rect.height)));
    clone.style.color = cs.color;
    var uses = clone.querySelectorAll("use");
    for (var i = 0; i < uses.length; i++) {
      var u = uses[i], href = u.getAttribute("href") || u.getAttribute("xlink:href") || "";
      if (href.charAt(0) !== "#") continue;
      var sym = document.getElementById(href.slice(1));
      if (!sym) continue;
      var g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      g.innerHTML = sym.innerHTML;
      if (sym.getAttribute("viewBox") && !clone.getAttribute("viewBox")) clone.setAttribute("viewBox", sym.getAttribute("viewBox"));
      u.parentNode.replaceChild(g, u);
    }
    return clone.outerHTML.slice(0, 60000);
  }
  function mcNode(el, depth, parentCs, parentRect){
    if (el.nodeType !== 1) return null;
    if (mcCount >= 1400 || depth > 44) { mcTrunc = true; return null; }
    if (el.hasAttribute("data-gm-clip-ui") || el.hasAttribute("data-gm-explorer-bridge")) return null;
    var tag = el.tagName.toLowerCase();
    if (/^(script|style|noscript|template|link|meta|iframe|object|embed)$/.test(tag)) return null;
    var cs = getComputedStyle(el);
    if (cs.display === "none") return null;
    var rect = el.getBoundingClientRect();
    mcCount++;
    var node = { t: tag, w: Math.round(rect.width), h: Math.round(rect.height) };
    node.s = mcStyles(el, cs, parentCs, depth === 0, rect, parentRect);
    if (tag === "svg") { node.raw = mcSvg(el, cs, rect); node.logo = mcIsLogo(el, rect); return node; }
    node.a = mcAttrs(el, tag);
    var be = mcPseudo(el, "::before"); if (be) node.be = be;
    var af = mcPseudo(el, "::after"); if (af) node.af = af;
    if (tag === "img") { node.logo = mcIsLogo(el, rect); return node; }
    node.c = [];
    var kids = el.childNodes;
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      if (k.nodeType === 3) {
        var tx = (k.nodeValue || "").replace(/\\s+/g, " ");
        if (tx.trim() || (tx && node.c.length)) node.c.push(tx.slice(0, 4000));
      } else if (k.nodeType === 1) {
        var ch = mcNode(k, depth + 1, cs, rect);
        if (ch) node.c.push(ch);
      }
    }
    return node;
  }
  function mcRules(){
    var kf = [], ff = [];
    try {
      for (var s = 0; s < document.styleSheets.length; s++) {
        var rules;
        try { rules = document.styleSheets[s].cssRules; } catch(e){ continue; }
        if (!rules) continue;
        for (var r = 0; r < rules.length; r++) {
          var rule = rules[r];
          if (rule.type === 7 && mcAnims[rule.name] && kf.length < 40) kf.push(rule.cssText);
          else if (rule.type === 5 && ff.length < 20) {
            var fam = (rule.style.getPropertyValue("font-family") || "").replace(/["']/g, "").trim().toLowerCase();
            if (mcFamilies[fam]) ff.push(rule.cssText);
          }
        }
      }
    } catch(e){}
    return { keyframes: kf, fonts: ff };
  }
  function buildCut(target){
    try {
      mcCount = 0; mcTrunc = false; mcAnims = {}; mcFamilies = {};
      var r = target.getBoundingClientRect();
      var parent = target.parentElement;
      var root = mcNode(target, 0, parent ? getComputedStyle(parent) : null, parent ? parent.getBoundingClientRect() : null);
      if (!root) return null;
      var rules = mcRules();
      var bg = effectiveBg(target);
      var cut = { v: 1, width: Math.round(r.width), height: Math.round(r.height), bg: bg, fg: effectiveFg(target, bg),
        root: root, keyframes: rules.keyframes, fonts: rules.fonts, truncated: mcTrunc, nodes: mcCount };
      if (JSON.stringify(cut).length > 3000000) return { tooBig: true, nodes: mcCount };
      return cut;
    } catch(e){ return null; }
  }
  function mcLabel(target){
    var h = target.querySelector ? target.querySelector("h1,h2,h3,h4") : null;
    var t = ((h && h.innerText) || target.getAttribute("aria-label") || target.tagName.toLowerCase()).replace(/\\s+/g, " ").trim();
    return t.slice(0, 48);
  }
  function mcCutEffect(target){
    ensureClipOverlay();
    var r = target.getBoundingClientRect();
    clipOverlay.style.display = "block";
    clipOverlay.style.left = Math.max(0, r.left) + "px";
    clipOverlay.style.top = Math.max(0, r.top) + "px";
    clipOverlay.style.width = Math.max(24, r.width) + "px";
    clipOverlay.style.height = Math.max(24, r.height) + "px";
    clipOverlay.style.borderStyle = "dashed";
    clipOverlay.style.borderColor = "#e0a800";
    clipOverlay.style.background = "rgba(245,197,24,0.14)";
    if (clipBadge) { clipBadge.style.background = "#1f2937"; clipBadge.textContent = "Kesiliyor ✂"; }
    var reduce = false;
    try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch(e){}
    if (!reduce && clipOverlay.animate) {
      try {
        clipOverlay.animate([{ transform: "scale(1)", opacity: 1 }, { transform: "scale(1.02)", opacity: 1 }, { transform: "scale(1)", opacity: 0 }],
          { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" });
      } catch(e){}
    }
    setTimeout(function(){
      hideClipOverlay();
      if (clipOverlay) {
        clipOverlay.style.borderStyle = "solid";
        clipOverlay.style.borderColor = "#e0a800";
        clipOverlay.style.background = "rgba(245,197,24,0.12)";
      }
    }, reduce ? 0 : 420);
    return reduce ? 0 : 240;
  }
  function mcShowHover(target, hint){
    if (!target) { hideClipOverlay(); return; }
    lastHover = target;
    ensureClipOverlay();
    var r = target.getBoundingClientRect();
    clipOverlay.style.display = "block";
    clipOverlay.style.borderStyle = "solid";
    clipOverlay.style.borderColor = "#e0a800";
    clipOverlay.style.background = "rgba(245,197,24,0.12)";
    clipOverlay.style.left = Math.max(0, r.left) + "px";
    clipOverlay.style.top = Math.max(0, r.top) + "px";
    clipOverlay.style.width = Math.max(24, r.width) + "px";
    clipOverlay.style.height = Math.max(24, r.height) + "px";
    if (clipBadge) {
      clipBadge.style.background = "#1f2937";
      clipBadge.textContent = "<" + target.tagName.toLowerCase() + "> · " + Math.round(r.width) + "×" + Math.round(r.height) + (hint ? " · " + hint : "");
    }
  }
  window.addEventListener("keydown", function(e){
    if (!referenceActive || !lastHover) return;
    var next = null;
    if (e.key === "ArrowUp") {
      next = lastHover.parentElement;
      if (next === document.body || next === document.documentElement) next = null;
    } else if (e.key === "ArrowDown") {
      var kids = lastHover.children;
      for (var i = 0; i < kids.length; i++) { var kr = kids[i].getBoundingClientRect(); if (kr.width >= 24 && kr.height >= 16) { next = kids[i]; break; } }
    } else if (e.key === "Enter") {
      e.preventDefault();
      var picked = lastHover;
      stopReference();
      sendReference(picked, {});
      return;
    } else return;
    e.preventDefault();
    if (next) mcShowHover(next, "↑ üst · ↓ alt · Enter seç");
  }, true);
  document.addEventListener("pointerdown", function(e){
    if (!referenceActive || e.pointerType !== "mouse" || e.button !== 0) return;
    var t = referenceTarget(e);
    if (t) { mcDrag = { target: t, x: e.clientX, y: e.clientY, on: false, id: e.pointerId }; e.preventDefault(); }
  }, true);
  document.addEventListener("pointermove", function(e){
    if (!mcDrag) return;
    if (!mcDrag.on) {
      if (Math.abs(e.clientX - mcDrag.x) + Math.abs(e.clientY - mcDrag.y) < 8) return;
      mcDrag.on = true;
      try { document.documentElement.setPointerCapture(mcDrag.id); } catch(err){}
      var r = mcDrag.target.getBoundingClientRect();
      mcShowHover(mcDrag.target, "Sahneye sürükle");
      send({ type: "cut-drag", phase: "start", x: e.clientX, y: e.clientY, label: mcLabel(mcDrag.target),
        rect: { x: r.left, y: r.top, w: r.width, h: r.height }, vw: window.innerWidth });
      return;
    }
    e.preventDefault();
    send({ type: "cut-drag", phase: "move", x: e.clientX, y: e.clientY });
  }, true);
  function mcEndDrag(e, cancel){
    var d = mcDrag;
    mcDrag = null;
    if (!d || !d.on) return;
    mcSuppressClick = true;
    setTimeout(function(){ mcSuppressClick = false; }, 400);
    try { document.documentElement.releasePointerCapture(d.id); } catch(err){}
    send({ type: "cut-drag", phase: cancel ? "cancel" : "end", x: e.clientX, y: e.clientY });
    if (!cancel) { stopReference(); sendReference(d.target, { dragged: true }); }
    else hideClipOverlay();
  }
  document.addEventListener("pointerup", function(e){ mcEndDrag(e, false); }, true);
  document.addEventListener("pointercancel", function(e){ mcEndDrag(e, true); }, true);
  document.addEventListener("dragstart", function(e){ if (referenceActive) e.preventDefault(); }, true);
  window.addEventListener("click", function(e){
    if (!mcSuppressClick) return;
    mcSuppressClick = false;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);

  function stopReference(){
    referenceActive = false;
    document.documentElement.style.cursor = "";
    hideClipOverlay();
  }

  document.addEventListener("pointermove", function(e){
    if (!clipActive && !referenceActive) return;
    if (mcDrag && mcDrag.on) return;
    var target = referenceActive ? referenceTarget(e) : pickClipTarget(e.target);
    if (!target) { hideClipOverlay(); return; }
    if (referenceActive) { mcShowHover(target, "Seç · sürükle · ↑ üst"); return; }
    lastHover = target;
    ensureClipOverlay();
    var r = target.getBoundingClientRect();
    clipOverlay.style.display = "block";
    clipOverlay.style.left = Math.max(0, r.left) + "px";
    clipOverlay.style.top = Math.max(0, r.top) + "px";
    clipOverlay.style.width = Math.max(24, r.width) + "px";
    clipOverlay.style.height = Math.max(24, r.height) + "px";
    var tag = (target.tagName || "div").toLowerCase();
    clipBadge.textContent = "<" + tag + "> · " + Math.round(r.width) + "×" + Math.round(r.height) + " · Seç";
  }, true);

  // Tıklanan bağlantıları yakala veya clipActive ise seçili bölümü üst pencereye gönder
  window.addEventListener("keydown", function(e){
    if (e.key === "Escape" && referenceActive) {
      stopReference();
      send({ type: "reference-cancel" });
    }
  });
  window.addEventListener("click", function(e){
    if (workshopActive) {
      // Select the image beneath gallery overlays. Leave ordinary links alone.
      var stack = document.elementsFromPoint ? document.elementsFromPoint(e.clientX, e.clientY) : [e.target];
      var media = stack.find(function(node){ return node.matches("img,video[poster]"); });
      var src = media && (media.poster || media.currentSrc || media.src);
      if (!src) {
        media = stack.slice(0, 6).find(function(node){
          if (node.matches("html,body")) return false;
          var bg = getComputedStyle(node).backgroundImage;
          if (!bg.startsWith('url("') || !bg.endsWith('")')) return false;
          src = bg.slice(5, -2);
          return true;
        });
      }
      if (media) {
        e.preventDefault();
        e.stopImmediatePropagation();
        mcShowHover(media, "Seçildi");
        setTimeout(hideClipOverlay, 900);
        send({type:"workshop-image",url:PAGE_URL,imageUrl:src && src.length <= 2000 && /^https?:/i.test(src) ? src : "",
          label:(media.alt || media.getAttribute("aria-label") || document.title || "Web görseli").slice(0,80)});
        return;
      }
    }
    if (referenceActive) {
      var reference = referenceTarget(e);
      if (!reference) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      stopReference();
      sendReference(reference, {});
      return;
    }
  }, true);

  document.addEventListener("click", function(e){
    if (clipActive) {
      var target = pickClipTarget(e.target) || lastHover;
      if (!target) return;
      e.preventDefault();
      e.stopPropagation();
      try {
        var r = target.getBoundingClientRect();
        var st = getComputedStyle(target);
        var clone = target.cloneNode(true);
        var scripts = clone.querySelectorAll("script");
        for (var i = 0; i < scripts.length; i++) scripts[i].remove();
        var colors = extractClipColors(target);
        var font = st.fontFamily ? st.fontFamily.split(",")[0].replace(/['"]/g, "").trim() : "";
        var text = (target.innerText || "").replace(/\\s+/g, " ").trim().slice(0, 260);
        var tag = (target.tagName || "div").toLowerCase();
        var heading = target.querySelector("h1,h2,h3,h4,button,a");
        var label = ((heading && heading.innerText) || text || tag).replace(/\\s+/g, " ").trim().slice(0, 48);
        var resolvedBg = effectiveBg(target);
        var resolvedFg = effectiveFg(target, resolvedBg);
        ensureClipOverlay();
        if (clipOverlay) {
          clipOverlay.style.display = "block";
          clipOverlay.style.left = Math.max(0, r.left) + "px";
          clipOverlay.style.top = Math.max(0, r.top) + "px";
          clipOverlay.style.width = Math.max(24, r.width) + "px";
          clipOverlay.style.height = Math.max(24, r.height) + "px";
          clipOverlay.style.borderColor = "#147a44";
          clipOverlay.style.background = "rgba(20,122,68,0.16)";
          if (clipBadge) {
            clipBadge.style.background = "#147a44";
            clipBadge.textContent = "Seçildi ✓";
          }
          setTimeout(function(){
            if (clipOverlay) {
              clipOverlay.style.borderColor = "#4285f4";
              clipOverlay.style.background = "rgba(66,133,244,0.14)";
              if (clipBadge) clipBadge.style.background = "#1a68d6";
            }
          }, 650);
        }
        send({
          type: "clip",
          url: PAGE_URL,
          title: document.title || "",
          tag: tag,
          label: label,
          html: clone.outerHTML.slice(0, 80000),
          css: readPageCssBrief(),
          colors: colors,
          font: font,
          radius: st.borderRadius || "",
          bg: resolvedBg,
          fg: resolvedFg,
          htmlClass: document.documentElement.className || "",
          htmlTheme: document.documentElement.getAttribute("data-theme") || "",
          width: Math.round(r.width),
          height: Math.round(r.height),
          text: text
        });
      } catch(err) {}
      return;
    }
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a) return;
    var raw = (a.getAttribute("href") || "").trim();
    if (!raw || raw.startsWith("#") || /^(javascript|mailto|tel):/i.test(raw)) return;
    try {
      var targetUrl = new URL(raw, document.baseURI);
      if (targetUrl.protocol !== "http:" && targetUrl.protocol !== "https:") return;
      e.preventDefault();
      e.stopPropagation();
      send({ type: "nav", url: targetUrl.href, label: (a.innerText || a.getAttribute("aria-label") || targetUrl.pathname).trim().slice(0, 80) });
    } catch(err){}
  }, true);

  window.addEventListener("message", function(ev){
    var d = ev.data;
    if (ev.source !== parent || !d || d.gm !== "explorer-cmd") return;
    if (d.cmd === "cut-drop" || d.cmd === "cut-cancel") {
      var dragged = mcDrag;
      mcDrag = null;
      if (!dragged || !dragged.on) return;
      mcSuppressClick = true;
      setTimeout(function(){ mcSuppressClick = false; }, 400);
      if (d.cmd === "cut-drop") { stopReference(); sendReference(dragged.target, { dragged: true }); }
      else hideClipOverlay();
      return;
    }
    if (d.cmd === "read-page") {
      var selected = String(window.getSelection() || "").trim().slice(0, 8000);
      send({type:"page-text",requestId:d.requestId,selected:!!selected,
        excerpt:selected || readText(document.body),links:selected ? [] : readLinks(document.body)});
      return;
    }
    if (d.cmd === "workshop-mode") {
      workshopActive = d.on === true;
      if (!workshopActive) hideClipOverlay();
      return;
    }
    if (d.cmd === "reference-mode") {
      pickScope = d.scope || "auto";
      if (!d.on) { stopReference(); return; }
      referenceActive = true;
      document.documentElement.style.cursor = "crosshair";
      return;
    }
    if (d.cmd === "clip-mode") {
      clipActive = !!d.on;
      document.documentElement.style.cursor = clipActive ? "crosshair" : "";
      if (!clipActive) hideClipOverlay();
      return;
    }
    if (d.cmd === "snapshot") {
      try {
        var prevX = window.scrollX || 0, prevY = window.scrollY || 0;
        wakeFullPageDom();
        var maxH = Math.max(document.documentElement.scrollHeight || 0, document.body ? document.body.scrollHeight : 0);
        var step = Math.max(480, window.innerHeight || 720);
        for (var y = 0; y <= maxH && y <= 24000; y += step * 2) {
          try { window.scrollTo(0, y); } catch(e){}
        }
        try { window.scrollTo(prevX, prevY); } catch(e){}
        wakeFullPageDom();
        var clone = document.documentElement.cloneNode(true);
        var br = clone.querySelector('script[data-gm-explorer-bridge]');
        if (br) br.remove();
        var compatibility = clone.querySelector('script[data-gm-explorer-compat]');
        if (compatibility) compatibility.remove();
        var ui = clone.querySelector('[data-gm-clip-ui]');
        if (ui) ui.remove();
        var liveMeta = collectLiveMeta();
        send({
          type: "snapshot",
          requestId: d.requestId,
          url: PAGE_URL,
          title: document.title || "",
          html: "<!doctype html>\\n" + clone.outerHTML,
          liveMeta: liveMeta
        });
      } catch(err) {
        send({ type: "snapshot", requestId: d.requestId, url: PAGE_URL, error: String(err) });
      }
    }
  });
})();
</script>`;
}

// ---------- Canlı Vekil HTML Hazırlama ----------
export async function buildLiveProxyPage(rawHtml, finalUrl, { get, allowLocal = false }) {
  const baseTag = rawHtml.match(/<base\b[^>]*>/i);
  const base = baseTag ? absUrl(attrs(baseTag[0]).href || "", finalUrl) || finalUrl : finalUrl;

  // Dış CSS dosyalarını indir ve göm (böylece iframe içinde CSSOM 100% okunur + hotlink kırılmaz)
  const links = [...rawHtml.matchAll(/<link\b[^>]*>/gi)].map((m) => ({ raw: m[0], a: attrs(m[0]) }));
  const cssSheets = new Map();
  let cssTotal = 0;
  const cssBudget = AbortSignal.timeout(7000);
  for (const l of links.filter((x) => /stylesheet/i.test(x.a.rel || "") && x.a.href).slice(0, LIMITS.cssFiles)) {
    const cu = absUrl(l.a.href, base);
    if (!cu || cu.startsWith("data:") || !publicUrl(cu, undefined, allowLocal)) continue;
    try {
      const res = await get(cu, { max: LIMITS.css, accept: "text/css,*/*;q=0.5", signal: cssBudget });
      if (res.status < 400 && cssTotal + res.buf.length <= LIMITS.css * 3) {
        let cssText = res.buf.toString("utf8");
        // 1 seviye @import çözümü
        for (const imp of extractCssImports(cssText, res.url).slice(0, 4)) {
          if (!publicUrl(imp.url, undefined, allowLocal)) continue;
          try {
            const ir = await get(imp.url, { max: 400_000, accept: "text/css", signal: cssBudget });
            if (ir.status < 400) cssText = cssText.replace(imp.raw, rewriteCssUrls(ir.buf.toString("utf8"), ir.url));
          } catch {}
        }
        cssText = rewriteCssUrls(cssText, res.url);
        cssTotal += cssText.length;
        cssSheets.set(cu, cssText);
      }
    } catch {}
  }

  let h = rawHtml
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?(?:content-security-policy|x-frame-options|refresh)[^>]*>/gi, "")
    .replace(/<base\b[^>]*>/gi, "");

  // Frame-busting ve ağır tracker scriptlerini canlı önizlemeden de temizle
  h = h.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (full, attrStr, body) => {
    const a = attrs("<script " + attrStr + ">");
    if (a.src && (TRACKER_URL.test(a.src) || workerRegistrationScript(a.src, base))) return "";
    if (!a.src && (TRACKER_ONLY_INLINE.test(body) || FRAME_BUST.test(body))) return "";
    return full;
  });

  // Stylesheet linklerini gömülü <style> ile değiştir
  h = h.replace(/<link\b[^>]*>/gi, (tag) => {
    const a = attrs(tag);
    if (!/stylesheet/i.test(a.rel || "") || !a.href) return tag;
    const cu = absUrl(a.href, base);
    if (cu && cssSheets.has(cu)) {
      return `<style data-gm-src="${escHtml(cu)}">${cssSheets.get(cu)}</style>`;
    }
    return tag;
  });

  // Satır içi <style> içindeki göreli url'leri çöz
  h = h.replace(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi, (m, a, css) => `<style${a}>${rewriteCssUrls(css, base)}</style>`);

  // Lazy görsellerin canlı görünmesi için data-src -> src yedeği (varsa sahte data:image placeholder src'yi temizle)
  h = h.replace(/<img\b[^>]*>/gi, (tag) => {
    const a = attrs(tag);
    const lazy = a["data-src"] || a["data-lazy-src"] || a["data-original"];
    if (lazy && (!a.src || /^data:image\/(gif|svg\+xml)/i.test(a.src))) {
      const full = absUrl(lazy, base);
      if (full) {
        const cleaned = tag.replace(/\s+src\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i, "");
        return cleaned.replace(/<img\b/i, `<img src="${escHtml(full)}"`);
      }
    }
    return tag;
  });

  const baseInsert = `<base href="${escHtml(base)}">`;
  const compatibility = explorerCompatibilityScript(finalUrl);
  const bridge = explorerBridgeScript(finalUrl);
  if (/<head\b[^>]*>/i.test(h)) h = h.replace(/<head\b[^>]*>/i, (m) => m + baseInsert + compatibility);
  else h = baseInsert + compatibility + h;

  if (/<\/body>/i.test(h)) h = h.replace(/<\/body>/i, () => bridge + "</body>");
  else h += bridge;

  const cssAll = [
    ...cssSheets.values(),
    ...[...rawHtml.matchAll(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi)].map((m) => m[2]),
  ].join("\n");

  const pickBestSrcset = (srcset) => {
    if (!srcset) return "";
    let bestUrl = "";
    let bestScore = -1;
    for (const part of String(srcset).split(",")) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const pieces = trimmed.split(/\s+/);
      const u = pieces[0];
      if (!u || /^data:/i.test(u)) continue;
      const desc = (pieces[1] || "").trim().toLowerCase();
      let score = 1;
      if (/^\d+(?:\.\d+)?x$/.test(desc)) score = parseFloat(desc) * 1000;
      else if (/^\d+w$/.test(desc)) score = parseInt(desc, 10);
      if (score > bestScore) {
        bestScore = score;
        bestUrl = u;
      }
    }
    return bestUrl;
  };

  const detectPageComponents = (htmlSrc, dnaObj, secList, imgList) => {
    const comps = [];
    const addComp = (id, kind, label, count = 1) => {
      if (count > 0) comps.push({ id, kind, label, count });
    };
    const headerCount = (htmlSrc.match(/<header\b/gi) || []).length;
    const navCount = (htmlSrc.match(/<nav\b/gi) || []).length;
    if (headerCount || navCount) addComp("header", "navigation", "Üst Menü", Math.max(headerCount, 1));
    const h1Count = (htmlSrc.match(/<h1\b/gi) || []).length;
    if (h1Count || dnaObj?.layout?.heroLayout) addComp("hero", "hero", "Kapak / Hero", Math.max(h1Count, 1));
    const cardHits = (htmlSrc.match(/<(?:article)\b|\bclass=["'][^"']*\b(?:card|shot|tile|grid-item|product-card)\b/gi) || []).length;
    if (cardHits >= 2) addComp("cards", "grid", "Kart Izgarası", Math.min(cardHits, 99));
    if (imgList.length >= 3) addComp("gallery", "media", "Görsel Galeri", imgList.length);
    const formCount = (htmlSrc.match(/<form\b/gi) || []).length;
    const inputCount = (htmlSrc.match(/<(?:input|select|textarea)\b/gi) || []).length;
    if (formCount || inputCount >= 2) addComp("form", "input", "Form & Giriş", Math.max(formCount, 1));
    const tableCount = (htmlSrc.match(/<table\b/gi) || []).length;
    const listCount = (htmlSrc.match(/<ul\b/gi) || []).length;
    if (tableCount || listCount >= 2) addComp("list", "data", tableCount ? "Tablo & Liste" : "Liste Yapısı", tableCount || Math.min(listCount, 20));
    const kpiHits = (htmlSrc.match(/\b(?:metric|kpi|stat|counter|badge-num)\b/gi) || []).length;
    if (kpiHits >= 2) addComp("kpi", "stats", "İstatistik / KPI", Math.min(kpiHits, 24));
    if (/\b(?:pricing|fiyat|plan|paket|subscription|billing|ücret|abonelik)/i.test(htmlSrc)) addComp("pricing", "commerce", "Fiyatlandırma", 1);
    if (/\b(?:faq|sss|accordion|akordeon|frequently\s+asked|sıkça\s+sorulan)\b/i.test(htmlSrc) || /<details\b/i.test(htmlSrc)) addComp("faq", "accordion", "SSS / Akordeon", Math.max((htmlSrc.match(/<details\b/gi) || []).length, 1));
    const footerCount = (htmlSrc.match(/<footer\b/gi) || []).length;
    if (footerCount) addComp("footer", "footer", "Alt Bilgi", footerCount);
    if (!comps.length && Array.isArray(secList) && secList.length) {
      addComp("sections", "layout", "İçerik Bölümleri", secList.length);
    }
    return comps;
  };

  const inferProductDirections = ({ title, host: hostName, description, sections: secList, components: compList, images: imgList, layout: lay }) => {
    const labelBase = cleanText(title || hostName || "Seçilen tasarım", 54);
    const compNames = compList.map((c) => c.label);
    const secPreview = secList.slice(0, 4).join(", ");
    const hasGallery = imgList.length >= 3;
    const hasForm = compList.some((c) => c.id === "form");
    const hasKpi = compList.some((c) => c.id === "kpi");
    const hasCards = compList.some((c) => c.id === "cards");
    const hasPricing = compList.some((c) => c.id === "pricing");
    const heroKind = lay?.heroLayout === "split" ? "iki sütunlu kapak" : lay?.heroLayout === "centered" ? "ortalı vitrin kapağı" : "editoryal kapak";
    const siteComps = compNames.filter((n) => /Üst Menü|Kapak|Kart|Görsel|Fiyat|SSS|Alt Bilgi/.test(n)).slice(0, 4);
    const appComps = compNames.filter((n) => /Üst Menü|Kart|Form|Tablo|Liste|İstatistik|Görsel/.test(n)).slice(0, 4);
    const gameComps = [hasCards ? "Seviye Kartları" : "Bölüm Seçici", hasKpi ? "Skor & Can HUD" : "Skor Göstergesi", hasGallery ? "Görsel Sahne" : "Canlı Tuval", "Kontrol Paneli"];
    return [
      {
        id: "site",
        kind: "site",
        badge: "Web Sitesi",
        title: `${hasGallery ? "Vitrin / Portföy Sitesi" : hasPricing ? "Ürün & SaaS Tanıtım Sitesi" : "Marka & Açılış Sitesi"}`,
        summary: `${heroKind} ve ${secList.length || 1} bölüm yapısını koruyarak hızlı, dönüşüm odaklı Türkçe bir web sitesi kurar.`,
        components: siteComps.length ? siteComps : ["Üst Menü", "Kapak / Hero", "Bölüm Kartları", "Alt Bilgi"],
        prompt: `“${labelBase}” tasarımının renk paleti, tipografi ve ${heroKind} düzeninden ilham alarak modern, mobil uyumlu Türkçe bir web sitesi oluştur.${secPreview ? ` Öne çıkan bölümler: ${secPreview}.` : ""}${description ? ` Bağlam: ${cleanText(description, 160)}.` : ""} Eski marka adlarını kopyalama; tüm gezinme, form ve etkileşimleri eksiksiz çalıştır.`
      },
      {
        id: "app",
        kind: "app",
        badge: "Uygulama",
        title: `${hasKpi ? "Analitik & Yönetim Paneli" : hasForm ? "İşlem & Form Uygulaması" : "Koleksiyon & Görev Uygulaması"}`,
        summary: `Bileşen hiyerarşisini gerçek kayıt ekleme/düzenleme/silme (CRUD), arama ve filtreli çalışan bir web uygulamasına dönüştürür.`,
        components: appComps.length ? appComps : ["Gezinme", "Özet Kartları", "Form & Arama", "Veri Listesi"],
        prompt: `“${labelBase}” tasarımının görsel dilini ve bileşen düzenini kullanarak tam çalışan Türkçe bir web uygulaması geliştir.${compNames.length ? ` Bileşenler: ${compNames.slice(0, 5).join(", ")}.` : ""} Gerçek ekleme/düzenleme/silme (CRUD), arama/filtreleme, doğrulamalı formlar ve window.GitmappDB.collection(...) kalıcı veri katmanını kur; eski marka metinlerini kopyalama.`
      },
      {
        id: "game",
        kind: "game",
        badge: "Oyun",
        title: `${hasGallery ? "Görsel Keşif & Refleks Oyunu" : "Tema Tabanlı Arcade Oyunu"}`,
        summary: `Aynı renk paleti, kontrast ve görsel atmosferi klavye + dokunmatik destekli oynanabilir bir mini oyuna uyarlar.`,
        components: gameComps,
        prompt: `“${labelBase}” tasarımının renk paletini, ışık/kontrast havasını ve kart estetiğini kullanarak Türkçe, oynanabilir bir web oyunu oluştur. Başlangıç ekranı, akıcı oyun döngüsü, klavye + dokunmatik kontroller, çarpışma/puanlama, ses aç/kapat ve en yüksek skor kaydı ekle.`
      }
    ];
  };

  const dna = extractDesignDNA(rawHtml, cssAll, finalUrl);
  let host = "";
  try { host = new URL(finalUrl).hostname.replace(/^www\./i, ""); } catch {}
  const images = [];
  const seenImages = new Set();
  const skipImgRe = /(?:^|\/)(?:favicon|pixel|tracking|spacer|blank|1x1|sprite|analytics)(?:[._-]|$|\?)/i;
  const pushImg = (rawSrc, altRaw, source, wAttr = "", hAttr = "") => {
    if (images.length >= 24 || !rawSrc) return;
    const trimmed = String(rawSrc).trim();
    if (!trimmed || /^data:/i.test(trimmed)) return;
    const full = absUrl(trimmed, base);
    if (!full || seenImages.has(full) || !publicUrl(full, undefined, allowLocal)) return;
    if (skipImgRe.test(full)) return;
    const wNum = Number(wAttr) || 0;
    const hNum = Number(hAttr) || 0;
    if ((wNum > 0 && wNum <= 32) || (hNum > 0 && hNum <= 32)) return;
    if (/\.svg(?:[?#]|$)/i.test(full) && ((wNum > 0 && wNum <= 48) || (hNum > 0 && hNum <= 48))) return;
    seenImages.add(full);
    const alt = cleanText(altRaw || "", 80);
    let label = alt;
    if (!label) {
      try {
        const seg = decodeURIComponent(new URL(full).pathname.split("/").pop() || "").replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[-_]+/g, " ").trim();
        label = seg.slice(0, 48);
      } catch {}
    }
    images.push({
      url: full,
      alt: alt || label || "Sayfa görseli",
      label: label || `Görsel ${images.length + 1}`,
      source
    });
  };
  for (const m of rawHtml.matchAll(/<meta\b[^>]*>/gi)) {
    const a = attrs(m[0]);
    const prop = String(a.property || a.name || "").toLowerCase();
    if (prop === "og:image" || prop === "twitter:image" || prop === "twitter:image:src") {
      pushImg(a.content || "", dna.title || host || "Kapak görseli", "og");
    }
  }
  const htmlWithoutPictures = rawHtml.replace(/<picture\b[^>]*>([\s\S]*?)<\/picture>/gi, (_, inner = "") => {
    const imgMatch = inner.match(/<img\b[^>]*>/i);
    const imgAttrs = imgMatch ? attrs(imgMatch[0]) : {};
    let bestPictureUrl = "";
    for (const sm of inner.matchAll(/<source\b[^>]*>/gi)) {
      const sa = attrs(sm[0]);
      const best = pickBestSrcset(sa.srcset || sa["data-srcset"] || "");
      if (best) {
        bestPictureUrl = best;
        break;
      }
    }
    if (bestPictureUrl) {
      pushImg(bestPictureUrl, imgAttrs.alt || imgAttrs.title || "", "picture", imgAttrs.width, imgAttrs.height);
    } else if (imgMatch) {
      const bestSet = pickBestSrcset(imgAttrs.srcset || imgAttrs["data-srcset"] || "");
      const src = bestSet || imgAttrs.src || imgAttrs["data-src"] || imgAttrs["data-lazy-src"] || imgAttrs["data-original"] || imgAttrs["data-resize-src"] || "";
      pushImg(src, imgAttrs.alt || imgAttrs.title || "", bestSet ? "srcset" : "img", imgAttrs.width, imgAttrs.height);
    }
    return "";
  });
  for (const m of htmlWithoutPictures.matchAll(/<img\b[^>]*>/gi)) {
    const a = attrs(m[0]);
    const bestSet = pickBestSrcset(a.srcset || a["data-srcset"] || "");
    const src = bestSet || a.src || a["data-src"] || a["data-lazy-src"] || a["data-original"] || a["data-resize-src"] || "";
    pushImg(src, a.alt || a.title || "", bestSet ? "srcset" : "img", a.width, a.height);
  }
  for (const m of rawHtml.matchAll(/style=["'][^"']*background-image\s*:\s*url\(\s*['"]?([^"')]+)['"]?\s*\)[^"']*["']/gi)) {
    pushImg(m[1] || "", "Arka plan görseli", "bg");
  }
  const sections = [];
  const seenSec = new Set();
  const pushSec = (val) => {
    const txt = cleanText(val, 48);
    if (!txt || txt.length < 2 || seenSec.has(txt.toLowerCase()) || sections.length >= 10) return;
    seenSec.add(txt.toLowerCase());
    sections.push(txt);
  };
  if (Array.isArray(dna.layout?.sectionFlow)) {
    for (const s of dna.layout.sectionFlow) pushSec(s);
  }
  if (sections.length < 10) {
    for (const m of rawHtml.matchAll(/<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>/gi)) {
      pushSec(m[1]);
    }
  }
  const components = detectPageComponents(rawHtml, dna, sections, images);
  const productIdeas = inferProductDirections({
    title: dna.title,
    host,
    description: dna.description,
    sections,
    components,
    images,
    layout: dna.layout
  });
  return {
    html: h,
    finalUrl,
    host,
    title: dna.title,
    description: dna.description,
    mobile: dna.mobile,
    palette: dna.palette.roles,
    colors: (dna.palette.colors || []).map((c) => c.hex).slice(0, 10),
    fonts: dna.typography.fonts.map((f) => f.name),
    weights: dna.typography.weights,
    gradients: (dna.palette.gradients || []).slice(0, 4),
    layout: dna.layout,
    graphics: dna.graphics,
    images,
    sections,
    components,
    productIdeas,
    iconCount: (dna.icons || []).length,
    effects: {
      libraries: dna.effects.libraries,
      interactions: dna.effects.interactions,
      keyframes: dna.effects.keyframes.slice(0, 10),
    },
  };
}

// ---------- Güvenli 3 Katmanlı Script Temizleyici + Etkileşim Rehidrasyonu ----------
function processScripts(html, base, { includeScripts = true } = {}) {
  let total = 0, kept = 0, stripped = 0;
  let out = html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (full, attrStr, body) => {
    total++;
    const a = attrs("<script " + attrStr + ">");
    if (a.type && /^application\/(ld\+json|json)$/i.test(a.type)) return full;
    if (!includeScripts) { stripped++; return ""; }
    if (a.src) {
      const fullSrc = absUrl(a.src, base);
      if (!fullSrc || TRACKER_URL.test(fullSrc)) { stripped++; return ""; }
      // Bilinen SPA webpack/Next/Nuxt/Vite bundle parçaları srcdoc içinde CORS/yol hatası verir;
      // UI kütüphanelerini ve tekil sayfa betiklerini koru
      if (/\/(_next\/static|_nuxt|webpack|chunk-|vendor\.|runtime\.)/i.test(fullSrc) && !SAFE_UI_LIB.test(fullSrc)) {
        stripped++;
        return "";
      }
      kept++;
      return `<script${attrStr.replace(/\bsrc\s*=\s*(['"])[^'"]*\1/i, `src="${escHtml(fullSrc)}"`)}>${body}</script>`;
    }
    if (TRACKER_INLINE.test(body) || FRAME_BUST.test(body) || /__NEXT_DATA__|__NUXT__/.test(body)) {
      stripped++;
      return "";
    }
    if (body.length > 220_000) { stripped++; return ""; }
    kept++;
    return full;
  });

  if (!includeScripts) {
    out = out.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  } else {
    // Yalnız tehlikeli navigasyon/top.location inline handler'larını temizle
    out = out.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, (m) => (FRAME_BUST.test(m) ? "" : m));
  }
  return { html: out, stats: { total, kept, stripped } };
}

// Klonlanan sayfada UI etkileşimlerinin (mobil menü, tab, akordeon, modal, yumuşak kaydırma) her zaman çalışması için hafif yardımcı
const INTERACTIVE_REHYDRATOR = `<script data-gm-rehydrate="1">
(function(){
  if (window.__gmRehydrated) return;
  window.__gmRehydrated = true;
  // Yumuşak iç bağlantı kaydırma & kırık dış link koruması
  document.addEventListener("click", function(e){
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (a) {
      var href = (a.getAttribute("href") || "").trim();
      if (href.startsWith("#") && href.length > 1) {
        var el = document.querySelector(href);
        if (el) { e.preventDefault(); el.scrollIntoView({ behavior: "smooth" }); }
      }
    }
    // Sekme (tab) desteği
    var tab = e.target && e.target.closest ? e.target.closest('[role="tab"][aria-controls]') : null;
    if (tab) {
      var list = tab.closest('[role="tablist"]');
      var id = tab.getAttribute("aria-controls");
      var panel = id && document.getElementById(id);
      if (list && panel) {
        list.querySelectorAll('[role="tab"]').forEach(function(t){
          var on = t === tab;
          t.setAttribute("aria-selected", String(on));
          var pid = t.getAttribute("aria-controls");
          var p = pid && document.getElementById(pid);
          if (p) p.hidden = !on;
        });
      }
    }
    // Akordeon / toggle desteği
    var tog = e.target && e.target.closest ? e.target.closest('button[aria-expanded][aria-controls]') : null;
    if (tog && !tog.hasAttribute("data-gm-native")) {
      var tid = tog.getAttribute("aria-controls");
      var target = tid && document.getElementById(tid);
      if (target) {
        var next = tog.getAttribute("aria-expanded") !== "true";
        tog.setAttribute("aria-expanded", String(next));
        target.hidden = !next;
      }
    }
  });
})();
</script>`;

// Yakalanan sayfanın en başından en sonuna (footer dahil) kaydırılabilir ve görünür kalmasını sağlayan katman
const FULL_PAGE_REVEAL_CSS = `<style data-gm-fullpage="1">
html{overflow-y:auto!important;height:auto!important}
body{overflow-y:visible!important;min-height:100%;height:auto!important}
[data-aos],[data-animate],[data-reveal],[data-scroll],.aos-init:not(.aos-animate){opacity:1!important;visibility:visible!important;transform:none!important}
section,article,header,footer,main{content-visibility:visible!important}
</style>`;

// Mobil uyumlu olmayan sayfayı anında mobil uyumlu hâle getiren güvenli CSS katmanı
const MOBILE_ADAPT_CSS = `<style data-gm-mobile-adapt="1">
html,body{max-width:100vw!important;overflow-x:hidden!important}
img,video,svg,canvas,iframe{max-width:100%!important;height:auto}
table{display:block;max-width:100%;overflow-x:auto}
@media(max-width:640px){
  body{font-size:clamp(14px,3.8vw,16px)}
  section,header,footer,main,.container,[class*="container"],[class*="wrapper"]{max-width:100%!important;padding-inline:clamp(12px,4vw,20px)!important}
  [style*="grid-template-columns"]{grid-template-columns:1fr!important}
  h1{font-size:clamp(26px,7vw,40px)!important;line-height:1.15!important}
  h2{font-size:clamp(22px,5.6vw,32px)!important}
}
</style>`;

// ---------- SVG Sprite Çözücü (<use href="sprite.svg#id">) ----------
async function inlineSvgSprites(html, base, { get, allowLocal }) {
  const spriteUrls = new Set();
  for (const m of html.matchAll(/<use\b[^>]*?(?:xlink:)?href\s*=\s*["']([^"'#]+)#([^"']+)["']/gi)) {
    const u = absUrl(m[1], base);
    if (u && publicUrl(u, undefined, allowLocal)) spriteUrls.add(u);
  }
  if (!spriteUrls.size) return html;
  const symbols = [];
  for (const u of [...spriteUrls].slice(0, 4)) {
    try {
      const r = await get(u, { max: 400_000, accept: "image/svg+xml,*/*;q=0.5", signal: AbortSignal.timeout(5000) });
      if (r.status < 400) {
        const txt = r.buf.toString("utf8").replace(/<script\b[\s\S]*?<\/script>/gi, "");
        for (const s of blocks(txt, "symbol")) symbols.push(s.html);
      }
    } catch {}
  }
  if (!symbols.length) return html;
  let out = html.replace(/(<use\b[^>]*?(?:xlink:)?href\s*=\s*["'])[^"'#]+(#[^"']+["'])/gi, "$1$2");
  const hiddenSprite = `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden">${symbols.join("")}</svg>`;
  return /<body\b[^>]*>/i.test(out) ? out.replace(/<body\b[^>]*>/i, (m) => m + hiddenSprite) : hiddenSprite + out;
}

// ---------- Derin Yakalama Motoru (Birebir Çalıştırılabilir Sayfa + Tasarım DNA) ----------
export async function capturePage(targetUrl, {
  get,
  allowLocal = false,
  device = "desktop",
  liveSnapshot = null,
  saveAsset = null,
  options = {},
} = {}) {
  const ua = device === "mobile" ? MOBILE_UA : DESKTOP_UA;
  let raw = "";
  let finalUrl = targetUrl;

  if (liveSnapshot && typeof liveSnapshot.html === "string" && liveSnapshot.html.length > 80) {
    raw = liveSnapshot.html;
    finalUrl = liveSnapshot.url || targetUrl;
  } else {
    const res = await get(targetUrl, { max: LIMITS.html, accept: "text/html,application/xhtml+xml", ua, signal: AbortSignal.timeout(14000) });
    if (res.status >= 400 || !/html/.test(res.type || "text/html")) {
      throw Object.assign(new Error("Sayfa okunamadı (HTTP " + res.status + ")"), { status: 422 });
    }
    raw = res.buf.toString("utf8");
    finalUrl = res.url;
  }

  const baseTag = raw.match(/<base\b[^>]*>/i);
  const base = baseTag ? absUrl(attrs(baseTag[0]).href || "", finalUrl) || finalUrl : finalUrl;

  // Dış CSS dosyalarını indir ve birleştir
  const cssSheets = new Map();
  let cssAll = [...raw.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join("\n");
  if (liveSnapshot?.liveMeta?.computedCss) {
    cssAll += "\n" + String(liveSnapshot.liveMeta.computedCss).slice(0, 350_000);
  }
  const links = [...raw.matchAll(/<link\b[^>]*>/gi)].map((m) => attrs(m[0]));
  let fetchedCssBytes = 0;
  for (const l of links.filter((x) => /stylesheet/i.test(x.rel || "") && x.href).slice(0, LIMITS.cssFiles)) {
    const cu = absUrl(l.href, base);
    if (!cu || cu.startsWith("data:") || !publicUrl(cu, undefined, allowLocal)) continue;
    try {
      const r = await get(cu, { max: LIMITS.css, accept: "text/css,*/*;q=0.5", ua, signal: AbortSignal.timeout(7000) });
      if (r.status < 400 && fetchedCssBytes + r.buf.length <= LIMITS.css * 3) {
        let text = r.buf.toString("utf8");
        for (const imp of extractCssImports(text, r.url).slice(0, 4)) {
          if (!publicUrl(imp.url, undefined, allowLocal)) continue;
          try {
            const ir = await get(imp.url, { max: 400_000, accept: "text/css", ua, signal: AbortSignal.timeout(4000) });
            if (ir.status < 400) text = text.replace(imp.raw, rewriteCssUrls(ir.buf.toString("utf8"), ir.url));
          } catch {}
        }
        fetchedCssBytes += text.length;
        cssSheets.set(cu, { url: r.url, css: text });
        cssAll += "\n" + text;
      }
    } catch {}
  }

  // İsteğe bağlı görsel yerelleştirme
  const assetUrlMap = new Map();
  const imgMetaMap = new Map();
  const localizedAssets = [];
  for (const m of raw.matchAll(/<(img|source|video)\b[^>]*>/gi)) {
    const a = attrs(m[0]);
    const best = srcsetBest(a.srcset || a["data-srcset"], base);
    const src = absUrl(a["data-src"] || a["data-lazy-src"] || a["data-original"] || a.src || a.poster || "", base);
    const chosen = (best && !best.startsWith("data:")) ? best : (src && !src.startsWith("data:") ? src : "");
    if (chosen && !imgMetaMap.has(chosen)) {
      const cleanAlt = String(a.alt || a["aria-label"] || a.title || "").replace(/\s+/g, " ").trim().slice(0, 80);
      imgMetaMap.set(chosen, cleanAlt);
    }
  }
  if (typeof saveAsset === "function" && options.includeImages !== false) {
    const candidates = new Set(imgMetaMap.keys());
    for (const m of cssAll.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi)) {
      const u = absUrl(m[2], base);
      if (u && !u.startsWith("data:") && !/\.(woff2?|ttf|otf|eot)(\?|$)/i.test(u)) candidates.add(u);
    }
    const list = [...candidates].filter((u) => publicUrl(u, undefined, allowLocal)).slice(0, LIMITS.assets);
    let totalBytes = 0;
    let idx = 0;
    async function worker() {
      while (idx < list.length) {
        const u = list[idx++];
        try {
          const r = await get(u, { max: LIMITS.assetBytes, accept: "image/avif,image/webp,image/svg+xml,image/*,*/*;q=0.5", ua, signal: AbortSignal.timeout(6000) });
          if (r.status >= 400 || r.buf.length < 40 || totalBytes + r.buf.length > LIMITS.totalAssetsBytes) continue;
          const info = sniff(r.buf);
          if (!info) continue;
          totalBytes += r.buf.length;
          const saved = await saveAsset({ url: u, ...info, bytes: r.buf.length, category: classify({ url: u, ...info }) }, r.buf);
          if (saved?.publicUrl) {
            assetUrlMap.set(u, saved.publicUrl);
            localizedAssets.push({ ...saved, alt: imgMetaMap.get(u) || "" });
          }
        } catch {}
      }
    }
    await Promise.all(Array.from({ length: 4 }, worker));
  }

  const mapAsset = (u) => assetUrlMap.get(u) || u;

  // HTML temizleme & birebir paketleme (gereksiz yorum ve SEO/hidrasyon JSON yükleri temizlenir)
  const compactCapturedCss = (css) =>
    String(css || "")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\r?\n\s*\r?\n+/g, "\n")
      .replace(/[ \t]{2,}/g, " ")
      .trim();

  let h = raw
    .replace(/<script\b[^>]*data-gm-explorer-(?:bridge|compat)[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<script\b[^>]*\btype\s*=\s*["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<script\b[^>]*\bid\s*=\s*["'](?:__NEXT_DATA__|__NUXT_DATA__)["'][^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<!--(?![\s\S]*?ÖZET:)[\s\S]*?-->/g, "")
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?(?:content-security-policy|x-frame-options|refresh)[^>]*>/gi, "")
    .replace(/<base\b[^>]*>/gi, "")
    .replace(/<noscript\b[^>]*>([\s\S]*?)<\/noscript>/gi, "$1");

  // SVG sprite <use> gömme
  if (options.includeIcons !== false) {
    h = await inlineSvgSprites(h, base, { get, allowLocal });
  }

  // Görsel yolları + lazy-load çözümü (sayfanın en altına kadarki tüm lazy görseller ve arka planlar açılır)
  h = h.replace(/<(img|source|video)\b[^>]*>/gi, (tag) => {
    const a = attrs(tag);
    let t = tag.replace(/\sloading\s*=\s*(["'])lazy\1/gi, "");
    const lazy = a["data-src"] || a["data-lazy-src"] || a["data-original"];
    if (lazy) {
      const full = absUrl(lazy, base);
      if (full) {
        const mapped = mapAsset(full);
        if (/\ssrc\s*=/i.test(t)) t = t.replace(/\ssrc\s*=\s*(["'])[^"']*\1/i, ` src="${escHtml(mapped)}"`);
        else t = t.replace(/^<(\w+)/, `<$1 src="${escHtml(mapped)}"`);
      }
    }
    t = t.replace(/\s(src|poster)\s*=\s*(["'])([^"']*)\2/gi, (m, k, q, v) => {
      const full = absUrl(decode(v), base);
      return full ? ` ${k}="${escHtml(mapAsset(full))}"` : m;
    });
    t = t.replace(/\s(srcset|data-srcset)\s*=\s*(["'])([^"']*)\2/gi, (m, k, q, v) => {
      const best = srcsetBest(decode(v), base);
      return best ? ` srcset="${escHtml(mapAsset(best))}"` : "";
    });
    return t;
  });
  h = h.replace(/<([a-z0-9-]+)\b([^>]*\bdata-(?:bg|background|background-image)\s*=\s*["'][^"']+["'][^>]*)>/gi, (tag, name, rest) => {
    const a = attrs(tag);
    const rawBg = a["data-bg"] || a["data-background"] || a["data-background-image"];
    const full = rawBg ? absUrl(rawBg, base) : null;
    if (!full || /background(?:-image)?\s*:/i.test(a.style || "")) return tag;
    const bgDecl = `background-image:url('${escHtml(mapAsset(full)).replace(/'/g, "")}')`;
    if (/\sstyle\s*=/i.test(rest)) {
      return `<${name}${rest.replace(/\sstyle\s*=\s*(["'])([^"']*)\1/i, (_, q, st) => ` style=${q}${st};${bgDecl}${q}`)}>`;
    }
    return `<${name}${rest} style="${bgDecl}">`;
  });

  // Dış stylesheet'leri gömülü <style> yap
  h = h.replace(/<link\b[^>]*>/gi, (tag) => {
    const a = attrs(tag);
    if (/icon|preconnect|dns-prefetch|modulepreload|manifest/i.test(a.rel || "") && !/stylesheet/i.test(a.rel || "")) return "";
    if (!/stylesheet/i.test(a.rel || "") || !a.href) return tag;
    const cu = absUrl(a.href, base);
    if (cu && /fonts\.googleapis\.com|fonts\.bunny\.net/i.test(cu)) {
      return options.includeFonts === false ? "" : `<link rel="stylesheet" href="${escHtml(cu)}">`;
    }
    if (options.includeStyles === false) return "";
    if (cu && cssSheets.has(cu)) {
      const sheet = cssSheets.get(cu);
      return `<style data-gm-src="${escHtml(cu)}">${compactCapturedCss(rewriteCssUrls(sheet.css, sheet.url, mapAsset))}</style>`;
    }
    return cu ? `<link rel="stylesheet" href="${escHtml(cu)}">` : "";
  });

  h = h.replace(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi, (m, a, css) =>
    options.includeStyles === false ? "" : `<style${a}>${compactCapturedCss(rewriteCssUrls(css, base, mapAsset))}</style>`
  );
  h = h.replace(/style\s*=\s*"([^"]*)"/gi, (m, v) => `style="${rewriteCssUrls(decode(v), base, mapAsset).replace(/"/g, "'")}"`);

  // Efekt kapatılmışsa @keyframes/transition temizle
  if (options.includeEffects === false) {
    h = h.replace(/@(?:-webkit-)?keyframes\s+[^{]+\{(?:[^{}]|\{[^{}]*\})*\}/gi, "");
  }

  // 3 katmanlı script işleme
  const scriptRes = processScripts(h, base, { includeScripts: options.includeScripts !== false });
  h = scriptRes.html;

  // Viewport meta güvencesi + isteğe bağlı mobil uyumluluk katmanı
  if (!/<meta\b[^>]*name\s*=\s*["']?viewport/i.test(h)) {
    const vp = '<meta name="viewport" content="width=device-width,initial-scale=1">';
    h = /<head\b[^>]*>/i.test(h) ? h.replace(/<head\b[^>]*>/i, (m) => m + vp) : vp + h;
  }

  // Tasarım DNA & bölümler
  const dna = extractDesignDNA(raw, cssAll, finalUrl, liveSnapshot?.liveMeta || null);
  dna.scripts = scriptRes.stats;
  const sections = extractSections(h);

  // Renk üzerine yazma (kullanıcı paletten renk değiştirdiyse)
  const overrides = options.colorOverrides && typeof options.colorOverrides === "object" ? options.colorOverrides : null;
  let overrideCss = "";
  if (overrides) {
    const lines = [];
    const safeHex = (v) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : "");
    if (safeHex(overrides.primary)) {
      lines.push(`--renk-ana:${overrides.primary};--primary:${overrides.primary};`);
      dna.palette.roles.primary = overrides.primary;
    }
    if (safeHex(overrides.accent)) {
      lines.push(`--renk-vurgu:${overrides.accent};--accent:${overrides.accent};`);
      dna.palette.roles.accent = overrides.accent;
    }
    if (safeHex(overrides.background)) {
      lines.push(`--renk-zemin:${overrides.background};`);
      dna.palette.roles.background = overrides.background;
    }
    if (safeHex(overrides.text)) {
      lines.push(`--renk-metin:${overrides.text};`);
      dna.palette.roles.text = overrides.text;
    }
    if (lines.length) {
      overrideCss = `<style data-gm-theme-override="1">:root{${lines.join("")}}${safeHex(overrides.background) ? `body{background:${overrides.background}!important}` : ""}${safeHex(overrides.text) ? `body{color:${overrides.text}!important}` : ""}</style>`;
    }
  }

  // Rehidrasyon + tam sayfa görünürlük + mobil adaptasyon ekle
  const headExtras =
    `<style data-gm-dna-tokens="1">${dna.themeCss}</style>` +
    FULL_PAGE_REVEAL_CSS +
    overrideCss +
    (options.mobileConvert ? MOBILE_ADAPT_CSS : "");
  if (/<\/head>/i.test(h)) h = h.replace(/<\/head>/i, headExtras + "</head>");
  else h = headExtras + h;

  if (options.includeScripts !== false) {
    if (/<\/body>/i.test(h)) h = h.replace(/<\/body>/i, INTERACTIVE_REHYDRATOR + "</body>");
    else h += INTERACTIVE_REHYDRATOR;
  }

  // Boyut sınırı koruması: sayfanın alt bölümlerini (footer) kesmek yerine önce şişkin gömülü font/CSS bloklarını daralt
  if (h.length > LIMITS.maxOutputHtml) {
    h = h.replace(/url\(\s*['"]?data:(?:font|application\/(?:x-)?font|application\/octet-stream)[^)'"]+['"]?\s*\)/gi, 'url("")');
  }
  if (h.length > LIMITS.maxOutputHtml) {
    h = h.replace(/(<style\b[^>]*data-gm-src=[^>]*>)([\s\S]*?)(<\/style>)/gi, (m, open, css, close) => {
      if (css.length <= 90_000) return m;
      const cut = css.lastIndexOf("}", 90_000);
      return `${open}${cut > 10_000 ? css.slice(0, cut + 1) : css.slice(0, 90_000)}${close}`;
    });
  }
  if (h.length > LIMITS.maxOutputHtml) {
    h = h.slice(0, LIMITS.maxOutputHtml - 32) + "\n</body></html>";
  }

  const headCss = (h.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i) || [, ""])[1]
    .replace(/<title[\s\S]*?<\/title>/gi, "")
    .replace(/<meta\b[^>]*>/gi, "");

  const localizedImages = [];
  const seenImgUrls = new Set();
  for (const a of localizedAssets) {
    if (!a?.publicUrl || seenImgUrls.has(a.publicUrl)) continue;
    seenImgUrls.add(a.publicUrl);
    localizedImages.push({
      id: a.id || a.file || `img-${localizedImages.length + 1}`,
      file: a.file || "",
      originalUrl: a.url || "",
      publicUrl: a.publicUrl,
      mime: a.mime || "image/png",
      alt: a.alt || "",
      name: a.alt ? a.alt.slice(0, 48) : (a.file || `gorsel-${localizedImages.length + 1}.${a.ext || "png"}`),
    });
  }
  if (localizedImages.length < 16) {
    for (const [origUrl, altTxt] of imgMetaMap.entries()) {
      if (localizedImages.length >= 16) break;
      const resolvedUrl = mapAsset(origUrl);
      if (!resolvedUrl || seenImgUrls.has(resolvedUrl)) continue;
      seenImgUrls.add(resolvedUrl);
      localizedImages.push({
        id: `ext-${localizedImages.length + 1}`,
        file: "",
        originalUrl: origUrl,
        publicUrl: resolvedUrl,
        mime: "image/*",
        alt: altTxt || "",
        name: altTxt || `Sayfa görseli ${localizedImages.length + 1}`,
      });
    }
  }

  return {
    url: finalUrl,
    title: dna.title,
    html: h,
    headCss,
    dna,
    sections: sections.map(({ html: _sh, ...meta }) => meta),
    sectionHtmlMap: Object.fromEntries(sections.map((s) => [s.id, s.html])),
    localizedCount: localizedAssets.length,
    localizedImages,
    bytes: h.length,
  };
}

// ---------- Web DNA → Düzenlenebilir Örnek HTML Sayfası ----------
export function buildDnaSampleHtml(dna = {}, {
  title = "",
  sourceUrl = "",
  kind = "site",
  colorOverrides = null,
  screenshots = [],
  images = [],
  mobileConvert = false,
} = {}) {
  const safeHex = (v, fb) => (/^#[0-9a-f]{6}$/i.test(String(v || "").trim()) ? String(v).trim() : fb);
  const rawRoles = dna?.roles || dna?.palette?.roles || {};
  const paletteList = Array.isArray(dna?.palette)
    ? dna.palette.map((c) => (typeof c === "string" ? { hex: c } : c))
    : (Array.isArray(dna?.palette?.colors) ? dna.palette.colors : []);
  const roles = { ...rawRoles, ...(colorOverrides || {}) };
  const primary = safeHex(roles.primary || paletteList[0]?.hex, "#4f8cff");
  const accent = safeHex(roles.accent || paletteList[1]?.hex, primary);
  const background = safeHex(roles.background, "#0f172a");
  const surface = safeHex(roles.surface, "#16213e");
  const text = safeHex(roles.text, "#f8fafc");
  const muted = safeHex(roles.muted, "#94a3b8");
  const isLightHex = (hex) => {
    const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
    if (!m) return false;
    const r = parseInt(m[1], 16), g = parseInt(m[2], 16), b = parseInt(m[3], 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) > 155;
  };
  const onPrimary = isLightHex(primary) ? "#0b1120" : "#ffffff";
  const fontsRaw = Array.isArray(dna?.typography?.fonts)
    ? dna.typography.fonts.map((f) => (typeof f === "string" ? f : f?.name)).filter(Boolean)
    : (Array.isArray(dna?.fonts) ? dna.fonts.filter(Boolean) : []);
  const mainFont = fontsRaw[0] || "Inter";
  const headFont = fontsRaw[1] || mainFont;
  const fontLinksList = dna?.typography?.fontLinks || dna?.fontLinks || [];
  const fontLinks = (Array.isArray(fontLinksList) ? fontLinksList : []).slice(0, 3).map((u) => `<link rel="stylesheet" href="${escHtml(u)}">`).join("\n");
  const radius = Number.isFinite(dna?.styles?.avgRadius) ? dna.styles.avgRadius : (Number.isFinite(dna?.avgRadius) ? dna.avgRadius : 14);
  const glassOn = !!(dna?.styles?.glass || dna?.glass);
  const gradients = (dna?.gradients || dna?.palette?.gradients || []).filter(Boolean);
  const heroGradient = gradients[0] || `radial-gradient(120% 90% at 85% 15%, color-mix(in srgb, ${accent} 34%, transparent), transparent 60%), linear-gradient(135deg, color-mix(in srgb, ${primary} 22%, ${surface}), ${surface})`;
  const shadows = (dna?.styles?.shadows || dna?.shadows || []).filter(Boolean);
  const cardShadow = shadows[0] || "0 18px 40px -18px rgba(0,0,0,0.45)";
  const pageTitle = escHtml(title || dna?.title || (dna?.host ? `${dna.host} · DNA Şablonu` : "Gitmapp DNA Şablonu"));
  const hostBadge = escHtml(dna?.host || (() => { try { return sourceUrl ? new URL(sourceUrl).hostname : ""; } catch { return ""; } })() || "Web DNA");
  const iconsPreview = (dna?.icons || []).slice(0, 8).map((ic) => `<span class="gm-ic" title="${escHtml(ic.label || "")}">${ic.svg || ""}</span>`).join("");
  const swatchSource = paletteList.length ? paletteList : [{ hex: primary }, { hex: accent }, { hex: background }, { hex: surface }, { hex: text }];
  const paletteSwatches = swatchSource.slice(0, 12).map((c) => {
    const hx = typeof c === "string" ? c : c?.hex;
    return hx ? `<div class="gm-sw"><i style="background:${escHtml(hx)}"></i><code>${escHtml(hx)}</code></div>` : "";
  }).filter(Boolean).join("");
  const featTags = (dna?.features || []).slice(0, 6);
  const interactionTags = (dna?.interactions || dna?.effects?.interactions || dna?.effects || []).slice(0, 6);
  const heroVisual = (Array.isArray(screenshots) && screenshots.find((s) => s?.publicUrl || s?.url)) || (Array.isArray(images) && images.find((i) => i?.publicUrl || i?.url)) || null;
  const heroImgSrc = heroVisual ? (heroVisual.publicUrl || heroVisual.url) : "";
  const heroSplit = (dna?.layout?.heroLayout || "") === "split" || !!heroImgSrc;
  const defaultFeatures = [
    ["Çıkarılan Marka Paleti", `Ana (${primary}), vurgu (${accent}) ve yüzey katmanları tek tema altında birebir korundu.`],
    ["Tipografi & Ritmik Dikey Akış", `${mainFont} / ${headFont} font eşleşmesi, ${radius}px köşe yarıçapı ve dengeli boşluk oranı.`],
    ["Canlı Düzenlemeye Hazır", kind === "app" ? "Yönetim kartları, filtreli liste görünümü ve hızlı aksiyonlarla üretime hazır panel iskelesi." : "Hero alanı, hizmet kartları ve çalışma içi iletişim formuyla anında özelleştirilebilir."]
  ];
  const cards = (dna?.sections?.length ? dna.sections.slice(0, 3).map((s, idx) => [
    s.name || defaultFeatures[idx]?.[0] || `Bölüm ${idx + 1}`,
    s.kind ? `${s.kind} düzeni · çıkarılan tasarım DNA'sı ile uyarlandı.` : (defaultFeatures[idx]?.[1] || "")
  ]) : defaultFeatures);

  return `<!doctype html>
<html lang="tr" data-gm-dna-template="1">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${pageTitle}</title>
${fontLinks}
${mobileConvert ? MOBILE_ADAPT_CSS : ""}
<style>
:root{
  --renk-ana:${primary};--renk-vurgu:${accent};--renk-zemin:${background};--renk-yuzey:${surface};
  --renk-metin:${text};--renk-soluk:${muted};--on-ana:${onPrimary};--kose:${radius}px;
  --golge:${cardShadow};--yazi-govde:"${escHtml(mainFont)}",system-ui,sans-serif;--yazi-baslik:"${escHtml(headFont)}",system-ui,sans-serif;
}
*{box-sizing:border-box}
body{margin:0;background:var(--renk-zemin);color:var(--renk-metin);font-family:var(--yazi-govde);line-height:1.62;-webkit-font-smoothing:antialiased}
.w{max-width:1160px;margin:0 auto;padding:0 22px}
header{position:sticky;top:0;z-index:20;background:color-mix(in srgb,var(--renk-zemin) 86%,transparent);backdrop-filter:blur(14px);border-bottom:1px solid color-mix(in srgb,var(--renk-metin) 12%,transparent)}
header .w{display:flex;align-items:center;justify-content:space-between;min-height:68px;gap:16px;flex-wrap:wrap}
.brand{font-family:var(--yazi-baslik);font-weight:750;font-size:19px;display:flex;align-items:center;gap:10px;text-decoration:none;color:inherit}
.brand i{width:12px;height:12px;border-radius:50%;background:var(--renk-ana);box-shadow:0 0 0 4px color-mix(in srgb,var(--renk-ana) 22%,transparent);display:inline-block}
nav{display:flex;gap:18px;align-items:center;flex-wrap:wrap}
nav a{color:inherit;text-decoration:none;font-weight:550;font-size:14px;opacity:.85}
nav a:hover{color:var(--renk-ana);opacity:1}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:12px 22px;border-radius:var(--kose);border:1px solid transparent;background:var(--renk-ana);color:var(--on-ana);font:600 14px/1.2 var(--yazi-govde);cursor:pointer;text-decoration:none;transition:transform 160ms ease,opacity 160ms ease}
.btn:hover{opacity:.92;transform:translateY(-1px)}
.btn.sec{background:color-mix(in srgb,var(--renk-yuzey) 84%,transparent);color:var(--renk-metin);border-color:color-mix(in srgb,var(--renk-metin) 20%,transparent)}
.hero{padding:clamp(42px,8vw,86px) 0;display:grid;gap:28px;align-items:center;grid-template-columns:${heroSplit ? "minmax(0,1.08fr) minmax(0,.92fr)" : "minmax(0,1fr)"};text-align:${heroSplit ? "left" : "center"}}
.hero-badge{display:inline-flex;align-items:center;gap:7px;padding:5px 12px;border-radius:999px;background:color-mix(in srgb,var(--renk-ana) 14%,var(--renk-yuzey));border:1px solid color-mix(in srgb,var(--renk-ana) 32%,transparent);color:var(--renk-ana);font-size:12px;font-weight:650;margin-bottom:16px}
.hero h1{font-family:var(--yazi-baslik);font-size:clamp(30px,5.2vw,54px);line-height:1.08;letter-spacing:-.03em;margin:0 0 16px}
.hero p{max-width:600px;margin:${heroSplit ? "0 0 26px" : "0 auto 26px"};color:var(--renk-soluk);font-size:clamp(15px,2vw,18px)}
.acts{display:flex;gap:12px;justify-content:${heroSplit ? "flex-start" : "center"};flex-wrap:wrap}
.hero-visual{border-radius:calc(var(--kose) + 4px);border:1px solid color-mix(in srgb,var(--renk-metin) 14%,transparent);background:${heroGradient};box-shadow:var(--golge);padding:16px;min-height:260px;display:flex;flex-direction:column;justify-content:space-between;gap:12px;overflow:hidden;${glassOn ? "backdrop-filter:blur(16px);" : ""}}
.hero-visual img{width:100%;height:auto;max-height:360px;object-fit:cover;border-radius:var(--kose);display:block}
.dna-meta{display:flex;flex-wrap:wrap;gap:8px}
.dna-chip{padding:4px 10px;border-radius:999px;background:color-mix(in srgb,var(--renk-zemin) 65%,var(--renk-yuzey));border:1px solid color-mix(in srgb,var(--renk-metin) 12%,transparent);font-size:12px;color:var(--renk-metin)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:18px;padding:12px 0 42px}
.card{background:var(--renk-yuzey);border:1px solid color-mix(in srgb,var(--renk-metin) 12%,transparent);border-radius:var(--kose);padding:22px;box-shadow:var(--golge);${glassOn ? "backdrop-filter:blur(14px);" : ""}}
.card h3{margin:0 0 8px;font-family:var(--yazi-baslik);font-size:18px}
.card p{margin:0;color:var(--renk-soluk);font-size:14px}
.sw-grid{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}
.gm-sw{display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:10px;border:1px solid color-mix(in srgb,var(--renk-metin) 12%,transparent);font-size:12px;background:color-mix(in srgb,var(--renk-zemin) 45%,var(--renk-yuzey))}
.gm-sw i{width:18px;height:18px;border-radius:6px;display:inline-block}
.ic-row{display:flex;flex-wrap:wrap;gap:12px;margin-top:14px}
.gm-ic{width:38px;height:38px;display:grid;place-items:center;border-radius:10px;border:1px solid color-mix(in srgb,var(--renk-metin) 12%,transparent)}
.gm-ic svg{width:20px;height:20px}
.cta-form{display:grid;grid-template-columns:1fr auto;gap:10px;margin-top:14px}
.cta-form input{min-height:44px;padding:10px 14px;border-radius:var(--kose);border:1px solid color-mix(in srgb,var(--renk-metin) 18%,transparent);background:color-mix(in srgb,var(--renk-zemin) 65%,var(--renk-yuzey));color:var(--renk-metin);font:inherit}
footer{border-top:1px solid color-mix(in srgb,var(--renk-metin) 12%,transparent);padding:26px 0 42px;color:var(--renk-soluk);font-size:13px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px}
@media(max-width:780px){.hero{grid-template-columns:1fr;text-align:left}.cta-form{grid-template-columns:1fr}}
@media(prefers-reduced-motion:reduce){.btn{transition:none}}
</style>
</head>
<body>
<header><div class="w"><a class="brand" href="#basla"><i></i><span>${pageTitle}</span></a><nav><a href="#ozellikler">Bölümler</a><a href="#palet">Tasarım DNA</a><a href="#iletisim">İletişim</a><a class="btn" href="#basla">Başla</a></nav></div></header>
<main class="w">
  <section class="hero" id="basla">
    <div>
      <span class="hero-badge">${hostBadge} · Tasarım DNA Şablonu</span>
      <h1>${pageTitle}</h1>
      <p>${escHtml(dna?.description || "Kaynak sitenin tüm renk rolleri, gradyanları, yazı tipi ölçeği ve bileşen kurallarıyla oluşturulmuş düzenlenebilir örnek HTML şablonu.")}</p>
      <div class="acts"><a class="btn" href="#ozellikler">Bölümleri İncele</a><a class="btn sec" href="#palet">Renk & Tipografi</a></div>
    </div>
    <div class="hero-visual">
      ${heroImgSrc ? `<img src="${escHtml(heroImgSrc)}" alt="${pageTitle} önizleme görseli"/>` : `<div style="padding:24px 10px"><strong style="display:block;font-size:20px;margin-bottom:8px">${pageTitle}</strong><span style="color:var(--renk-soluk);font-size:14px">${escHtml(mainFont)} · Köşe ~${radius}px</span></div>`}
      <div class="dna-meta">
        ${featTags.map((f) => `<span class="dna-chip">${escHtml(f)}</span>`).join("")}
        ${interactionTags.slice(0, 3).map((e) => `<span class="dna-chip">${escHtml(e)}</span>`).join("")}
      </div>
    </div>
  </section>
  <section class="grid" id="ozellikler">
    ${cards.map(([h, d]) => `<article class="card"><h3>${escHtml(h)}</h3><p>${escHtml(d)}</p></article>`).join("\n    ")}
  </section>
  <section class="card" id="palet" style="margin-bottom:24px">
    <h3>Çıkarılan Tasarım Sistemi ve Palet</h3>
    <div class="sw-grid">${paletteSwatches}</div>
    ${iconsPreview ? `<div class="ic-row">${iconsPreview}</div>` : ""}
  </section>
  <section class="card" id="iletisim" style="margin-bottom:44px">
    <h3>Hızlı Teklif & Başlangıç Formu</h3>
    <p>Bu şablon üzerindeki renk, başlık, görsel ve bileşenleri Stüdyo’da doğrudan uyarlayabilirsin.</p>
    <form class="cta-form" onsubmit="event.preventDefault();document.getElementById('gm-dna-status').textContent='Talebiniz alındı · Stüdyo şablonu kullanıma hazır.';this.reset()">
      <input type="text" required placeholder="Adınız veya işletme adı"/>
      <button type="submit" class="btn">Gönder</button>
    </form>
    <p id="gm-dna-status" role="status" aria-live="polite" style="margin-top:10px;color:var(--renk-ana)"></p>
  </section>
  <footer><span>${pageTitle}</span><span>Kaynak: ${hostBadge} · Gitmapp DNA Şablonu</span></footer>
</main>
</body>
</html>`;
}

// ---------- Seçici Paketleyici (Tam sayfa / Seçili bölümler / Yalnızca Tasarım Sistemi) ----------
export function assembleSelection(capture, {
  mode = "clone",
  sectionIds = [],
  title = "",
  mobileConvert = false,
  colorOverrides = null,
} = {}) {
  const dna = capture.dna;
  const pageTitle = escHtml(title || capture.title || dna?.title || "Gitmapp Tasarım");

  if (mode === "sections" && Array.isArray(sectionIds) && sectionIds.length) {
    const pickedHtml = sectionIds.map((id) => capture.sectionHtmlMap?.[id] || "").filter(Boolean).join("\n");
    if (pickedHtml) {
      return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${pageTitle}</title>
${capture.headCss || ""}
${mobileConvert ? MOBILE_ADAPT_CSS : ""}
</head>
<body>
${pickedHtml}
${INTERACTIVE_REHYDRATOR}
</body>
</html>`;
    }
  }

  if (mode === "design-system") {
    return buildDnaSampleHtml(dna, {
      title: title || capture.title || dna?.title || "Gitmapp Tasarım",
      sourceUrl: capture.url || "",
      colorOverrides,
      images: capture.localizedImages || [],
      mobileConvert,
    });
  }

  // Varsayılan: Birebir tam sayfa (gerekirse mobil uyumluluk + renk override eklenmiş hâli)
  let out = capture.html;
  if (mobileConvert && !out.includes("data-gm-mobile-adapt")) {
    out = /<\/head>/i.test(out) ? out.replace(/<\/head>/i, MOBILE_ADAPT_CSS + "</head>") : MOBILE_ADAPT_CSS + out;
  }
  return out;
}

// ---------- Sıralı Çoklu Sayfa Paketleyici (Tek index.html içinde çalışan Router) ----------
export function buildMultiPageBundle(pages, { title = "Çok Sayfalı Site", mobileConvert = false } = {}) {
  const list = (Array.isArray(pages) ? pages : []).filter((p) => p && typeof p.html === "string" && p.html.trim()).slice(0, LIMITS.maxPagesInBundle);
  if (!list.length) throw Object.assign(new Error("Birleştirilecek sayfa bulunamadı"), { status: 400 });
  if (list.length === 1) return list[0].html;

  const sharedStyles = new Map();
  const sharedLinks = new Set();
  const routeMap = new Map();
  const entries = [];

  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    let routeKey = "/sayfa-" + (i + 1);
    try {
      const u = new URL(p.url);
      routeKey = (u.pathname || "/").replace(/\/+$/, "") || "/";
      if (routeMap.has(routeKey)) routeKey = routeKey + "-" + (i + 1);
    } catch {}
    routeMap.set(routeKey, i);
    if (p.url) routeMap.set(p.url, routeKey);

    const head = (p.html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i) || [, ""])[1];
    const bodyMatch = p.html.match(/<body\b([^>]*)>([\s\S]*)<\/body>/i);
    const bodyHtml = bodyMatch ? bodyMatch[2] : p.html;

    for (const m of head.matchAll(/<link\b[^>]*rel\s*=\s*["']?stylesheet[^>]*>/gi)) sharedLinks.add(m[0]);
    for (const m of head.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
      const css = m[1].trim();
      if (!css) continue;
      const hash = crypto.createHash("sha1").update(css).digest("hex").slice(0, 12);
      if (!sharedStyles.has(hash)) sharedStyles.set(hash, m[0]);
    }
    entries.push({
      id: "gm-page-" + i,
      route: routeKey,
      url: p.url || "",
      title: String(p.title || routeKey).slice(0, 80),
      bodyHtml,
    });
  }

  // İç bağlantıları yakalanan rotalara bağla
  const routeLookup = Object.fromEntries(entries.map((e) => [e.route, e.route]));
  const urlLookup = Object.fromEntries(entries.filter((e) => e.url).map((e) => [e.url.replace(/\/+$/, ""), e.route]));

  const templates = entries.map((e, idx) =>
    `<template id="${e.id}" data-gm-route="${escHtml(e.route)}" data-gm-title="${escHtml(e.title)}" data-gm-index="${idx}">${e.bodyHtml}</template>`
  ).join("\n");

  const routerScript = `<script data-gm-multipage-router="1">
(function(){
  var ROUTES = ${JSON.stringify(routeLookup)};
  var URLS = ${JSON.stringify(urlLookup)};
  var PAGES = ${JSON.stringify(entries.map((e) => ({ id: e.id, route: e.route, title: e.title, url: e.url })))};
  var host = document.getElementById("gm-mp-root");
  var nav = document.getElementById("gm-mp-switcher");
  var current = PAGES[0].route;

  function resolveRoute(href, baseUrl){
    if (!href || href.startsWith("#")) return null;
    var clean = href.replace(/\/+$/, "") || "/";
    if (ROUTES[clean]) return clean;
    if (URLS[clean]) return URLS[clean];
    try {
      var u = new URL(href, baseUrl || PAGES[0].url || location.href);
      var full = (u.origin + u.pathname).replace(/\/+$/, "");
      if (URLS[full]) return URLS[full];
      var p = (u.pathname || "/").replace(/\/+$/, "") || "/";
      if (ROUTES[p]) return p;
    } catch(e){}
    return null;
  }

  function show(route, push){
    var item = PAGES.find(function(x){ return x.route === route; }) || PAGES[0];
    var tpl = document.getElementById(item.id);
    if (!tpl || !host) return;
    current = item.route;
    host.innerHTML = "";
    host.appendChild(tpl.content.cloneNode(true));
    document.title = item.title;
    window.scrollTo(0, 0);
    if (nav) {
      nav.querySelectorAll("button[data-route]").forEach(function(b){
        b.setAttribute("aria-current", b.getAttribute("data-route") === current ? "page" : "false");
      });
    }
    if (push) { try { location.hash = "#" + current; } catch(e){} }
  }

  document.addEventListener("click", function(e){
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a) return;
    var curItem = PAGES.find(function(x){ return x.route === current; });
    var target = resolveRoute(a.getAttribute("href"), curItem && curItem.url);
    if (target) {
      e.preventDefault();
      show(target, true);
    }
  }, true);

  window.addEventListener("hashchange", function(){
    var r = location.hash.replace(/^#/, "");
    if (ROUTES[r] && r !== current) show(r, false);
  });

  if (nav) {
    nav.addEventListener("click", function(e){
      var btn = e.target && e.target.closest ? e.target.closest("button[data-route]") : null;
      if (btn) show(btn.getAttribute("data-route"), true);
    });
  }
  show(PAGES[0].route, false);
})();
</script>`;

  const switcherCss = `<style data-gm-mp-bar="1">
#gm-mp-switcher{position:fixed;right:12px;bottom:12px;z-index:2147483000;display:flex;align-items:center;gap:4px;flex-wrap:wrap;max-width:calc(100vw - 24px);padding:5px;border-radius:999px;background:rgba(17,17,20,.88);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.14);font:500 12px/1 system-ui,sans-serif}
#gm-mp-switcher button{border:0;background:transparent;color:#d4d4dc;padding:7px 11px;border-radius:999px;cursor:pointer;font:inherit;white-space:nowrap}
#gm-mp-switcher button[aria-current="page"]{background:#4f8cff;color:#fff}
</style>`;

  const switcherHtml = `<nav id="gm-mp-switcher" aria-label="Yakalanan sayfalar">${entries.map((e, i) => `<button type="button" data-route="${escHtml(e.route)}" aria-current="${i === 0 ? "page" : "false"}">${i + 1}. ${escHtml(e.title.slice(0, 24))}</button>`).join("")}</nav>`;

  let bundle = `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escHtml(title)}</title>
${[...sharedLinks].join("\n")}
${[...sharedStyles.values()].join("\n")}
${mobileConvert ? MOBILE_ADAPT_CSS : ""}
${switcherCss}
</head>
<body>
<div id="gm-mp-root"></div>
${templates}
${switcherHtml}
${INTERACTIVE_REHYDRATOR}
${routerScript}
</body>
</html>`;

  if (bundle.length > LIMITS.maxOutputHtml) {
    bundle = bundle.slice(0, LIMITS.maxOutputHtml - 32) + "\n</body></html>";
  }
  return bundle;
}

// ---------- Opsiyonel Headless Chromium CDP Yakalayıcı (sıfır npm bağımlılığı — Node 22 WebSocket) ----------
export async function captureWithChromium(url, { chromiumPath, device = "desktop", timeoutMs = 15000 } = {}) {
  if (!chromiumPath || !fs.existsSync(chromiumPath) || typeof globalThis.WebSocket !== "function") return null;
  const port = 9222 + Math.floor(Math.random() * 600);
  const proc = spawn(chromiumPath, [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    `--remote-debugging-port=${port}`,
    `--window-size=${device === "mobile" ? "390,844" : "1280,800"}`,
    "about:blank",
  ], { stdio: "ignore" });

  try {
    let wsUrl = "";
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline && !wsUrl) {
      await new Promise((r) => setTimeout(r, 180));
      try {
        const res = await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(1000) });
        const list = await res.json();
        wsUrl = list.find((t) => t.type === "page" && t.webSocketDebuggerUrl)?.webSocketDebuggerUrl || "";
      } catch {}
    }
    if (!wsUrl) return null;

    return await new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      let seq = 0;
      const pending = new Map();
      const timer = setTimeout(() => { ws.close(); reject(new Error("Chromium zaman aşımı")); }, timeoutMs);
      const call = (method, params = {}) => new Promise((ok, bad) => {
        const id = ++seq;
        pending.set(id, { ok, bad });
        ws.send(JSON.stringify({ id, method, params }));
      });
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data));
          if (msg.id && pending.has(msg.id)) {
            const p = pending.get(msg.id);
            pending.delete(msg.id);
            if (msg.error) p.bad(new Error(msg.error.message || "CDP hatası"));
            else p.ok(msg.result);
          }
        } catch {}
      };
      ws.onerror = () => { clearTimeout(timer); reject(new Error("CDP bağlantı hatası")); };
      ws.onopen = async () => {
        try {
          await call("Page.enable");
          await call("Network.setUserAgentOverride", { userAgent: device === "mobile" ? MOBILE_UA : DESKTOP_UA });
          await call("Page.navigate", { url });
          await new Promise((r) => setTimeout(r, 2200));
          const evalRes = await call("Runtime.evaluate", {
            expression: `(() => ({ url: location.href, title: document.title, html: "<!doctype html>\\n" + document.documentElement.outerHTML }))()`,
            returnByValue: true,
          });
          clearTimeout(timer);
          ws.close();
          resolve(evalRes?.result?.value || null);
        } catch (err) {
          clearTimeout(timer);
          ws.close();
          reject(err);
        }
      };
    });
  } catch {
    return null;
  } finally {
    try { proc.kill("SIGKILL"); } catch {}
  }
}

export function resolveChromiumBinary(preferred = "") {
  const candidates = [
    preferred,
    process.env.EXPLORER_CHROMIUM,
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter((p) => typeof p === "string" && p.trim());
  for (const bin of candidates) {
    try {
      if (fs.existsSync(bin.trim())) return bin.trim();
    } catch {}
  }
  return "";
}

export async function capturePageScreenshots(url, {
  chromiumPath = "",
  capDir,
  captureId,
  publicBase = "",
  db = null,
  userId = "",
  host = "",
  timeoutMs = 20000,
} = {}) {
  const bin = resolveChromiumBinary(chromiumPath);
  if (!bin || !capDir || !captureId || typeof globalThis.WebSocket !== "function") {
    return { screenshots: [], note: "Headless tarayıcı bu sunucuda mevcut değil." };
  }
  fs.mkdirSync(capDir, { recursive: true });
  const slug = String(host || (() => { try { return new URL(url).hostname; } catch { return "site"; } })())
    .toLowerCase()
    .replace(/^www\./, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 28) || "site";

  const port = 9300 + Math.floor(Math.random() * 500);
  const proc = spawn(bin, [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    `--remote-debugging-port=${port}`,
    "--window-size=1440,900",
    "about:blank",
  ], { stdio: "ignore" });

  try {
    let wsUrl = "";
    const deadline = Date.now() + 6000;
    while (Date.now() < deadline && !wsUrl) {
      await new Promise((r) => setTimeout(r, 180));
      try {
        const res = await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(1000) });
        const list = await res.json();
        wsUrl = list.find((t) => t.type === "page" && t.webSocketDebuggerUrl)?.webSocketDebuggerUrl || "";
      } catch {}
    }
    if (!wsUrl) return { screenshots: [], note: "Tarayıcı oturumu başlatılamadı." };

    const buffers = await new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      let seq = 0;
      const pending = new Map();
      const timer = setTimeout(() => { try { ws.close(); } catch {} reject(new Error("Ekran görüntüsü zaman aşımı")); }, timeoutMs);
      const call = (method, params = {}) => new Promise((ok, bad) => {
        const id = ++seq;
        pending.set(id, { ok, bad });
        ws.send(JSON.stringify({ id, method, params }));
      });
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data));
          if (msg.id && pending.has(msg.id)) {
            const p = pending.get(msg.id);
            pending.delete(msg.id);
            if (msg.error) p.bad(new Error(msg.error.message || "CDP hatası"));
            else p.ok(msg.result);
          }
        } catch {}
      };
      ws.onerror = () => { clearTimeout(timer); reject(new Error("CDP bağlantı hatası")); };
      ws.onopen = async () => {
        try {
          await call("Page.enable");
          await call("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
          await call("Network.setUserAgentOverride", { userAgent: DESKTOP_UA });
          await call("Page.navigate", { url });
          await new Promise((r) => setTimeout(r, 2200));

          const deskShot = await call("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
          const fullShot = await call("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });

          await call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
          await call("Network.setUserAgentOverride", { userAgent: MOBILE_UA });
          await new Promise((r) => setTimeout(r, 700));
          const mobShot = await call("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });

          clearTimeout(timer);
          ws.close();
          resolve([
            { kind: "desktop", suffix: "masaustu", label: "Masaüstü Ekranı", width: 1440, height: 900, data: deskShot?.data },
            { kind: "mobile", suffix: "mobil", label: "Mobil Ekranı", width: 390, height: 844, data: mobShot?.data },
            { kind: "fullpage", suffix: "tam-sayfa", label: "Tam Sayfa Görünümü", width: 1440, height: 900, data: fullShot?.data },
          ]);
        } catch (err) {
          clearTimeout(timer);
          try { ws.close(); } catch {}
          reject(err);
        }
      };
    });

    const screenshots = [];
    const ins = db ? db.prepare("INSERT INTO explorer_assets(id,capture_id,user_id,file,mime,bytes) VALUES(?,?,?,?,?,?)") : null;
    for (const item of (buffers || [])) {
      if (!item?.data) continue;
      const buf = Buffer.from(item.data, "base64");
      if (!buf.length) continue;
      const aid = crypto.randomBytes(8).toString("base64url").replace(/[-_]/g, "").slice(0, 10) || String(Date.now());
      const file = `${slug}-${item.suffix}-${aid.slice(0, 6)}.png`;
      await fs.promises.writeFile(path.join(capDir, file), buf);
      if (ins) ins.run(aid, captureId, userId, file, "image/png", buf.length);
      screenshots.push({
        id: aid,
        kind: item.kind,
        label: item.label,
        file,
        width: item.width,
        height: item.height,
        bytes: buf.length,
        publicUrl: `${publicBase}/api/explorer/f/${captureId}/${file}`,
      });
    }
    return { screenshots, note: screenshots.length ? "" : "Ekran görüntüsü üretilemedi." };
  } catch (err) {
    return { screenshots: [], note: err?.message || "Ekran görüntüsü alınamadı." };
  } finally {
    try { proc.kill("SIGKILL"); } catch {}
  }
}

// ---------- Sunucu Rota Kaydı ----------
export function registerWebExplorer({
  db,
  route,
  need,
  dir,
  allowLocal = false,
  publicBase = "",
  chromiumPath = process.env.EXPLORER_CHROMIUM || "",
  get: customGet = null,
  now = Date.now,
}) {
  const resolvedChromium = resolveChromiumBinary(chromiumPath);
  if (db) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS explorer_assets(
        id TEXT PRIMARY KEY,
        capture_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        file TEXT NOT NULL,
        mime TEXT NOT NULL,
        bytes INTEGER DEFAULT 0,
        created TEXT DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS explorer_assets_cap ON explorer_assets(capture_id);
      CREATE TABLE IF NOT EXISTS user_templates(
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        sector TEXT DEFAULT 'Web DNA',
        kind TEXT DEFAULT 'site',
        source_url TEXT DEFAULT '',
        host TEXT DEFAULT '',
        html TEXT NOT NULL,
        dna_json TEXT DEFAULT '{}',
        screenshots_json TEXT DEFAULT '[]',
        colors_json TEXT DEFAULT '[]',
        created TEXT DEFAULT (datetime('now')),
        updated TEXT DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS user_templates_user ON user_templates(user_id, updated);
    `);
  }
  const root = dir ? path.resolve(dir) : null;
  if (root) fs.mkdirSync(root, { recursive: true });

  const baseGet = customGet || makeFetcher({
    allowLocal,
    isPrivate: isPrivateIp,
    validateUrl(u) {
      if (!publicUrl(u.href, undefined, allowLocal)) {
        throw Object.assign(new Error("Bu adres canlı web panelinde açılamaz."), { code: "EPRIVATE" });
      }
    },
  });

  const rid = (n = 14) => crypto.randomBytes(n * 2).toString("base64url").replace(/[-_]/g, "").slice(0, n);
  const counts = new Map();
  let windowStart = 0;
  let active = 0;

  function checkRate(user, maxPerMin = 30) {
    const t = now();
    if (!windowStart || t - windowStart >= 60_000) { counts.clear(); windowStart = t; }
    const n = counts.get(user.id) || 0;
    need(active < 16 && n < maxPerMin && (counts.has(user.id) || counts.size < 1000), 429, "Canlı web paneli şu an yoğun. Kısa süre sonra tekrar dene.");
    counts.set(user.id, n + 1);
  }

  function normalizeTarget(raw) {
    const s = typeof raw === "string" ? raw.trim() : "";
    const withProto = s && !/^[a-z][a-z+.-]*:\/\//i.test(s) ? "https://" + s : s;
    const u = publicUrl(withProto, undefined, allowLocal);
    need(u, 400, "Herkese açık geçerli bir web sitesi adresi gir (ör. ornek.com).");
    u.hash = "";
    return u;
  }

  // 1) Canlı Web Vekil Önizleme
  route("POST", "/api/explorer/live", async ({ user, body }) => {
    need(user, 401, "Canlı web ekranını açmak için giriş yap.");
    const target = normalizeTarget(body?.url);
    const userAgent = body?.device === "mobile" ? MOBILE_UA : DESKTOP_UA;
    const device = body?.device === "mobile" ? "mobile" : "desktop";
    checkRate(user, 40);
    active++;
    try {
      let res = null;
      let fetchErr = null;
      try {
        res = await baseGet(target, { max: LIMITS.html, accept: "text/html,application/xhtml+xml", userAgent, signal: AbortSignal.timeout(12000) });
      } catch (err) {
        fetchErr = err;
        if (err.code === "EPRIVATE") {
          need(false, 400, "Bu adres iç ağa ait; canlı web panelinde açılamaz.");
        }
      }
      let source = res ? res.buf.toString("utf8") : "";
      let finalUrl = res?.url || target.href;
      let resType = res?.type || "text/html";
      const verification = !res || [401,403,429].includes(res.status) ||
        (source.length < 80000 && /verify that you(?:'|’|&#39;)re not a robot|enable javascript and cookies to continue|<title>just a moment\.{3}<\/title>/i.test(source));
      const canBrowserFallback = resolvedChromium && (!allowLocal && !customGet || body?.spa === true);
      if ((verification || !res || res.status >= 400) && canBrowserFallback) {
        const rendered = await captureWithChromium(target.href, { chromiumPath: resolvedChromium, device }).catch(() => null);
        if (rendered?.html && rendered.html.length > 300) {
          source = rendered.html;
          finalUrl = rendered.url || target.href;
          resType = "text/html";
          res = { status: 200, url: finalUrl, type: resType };
        }
      }
      if (!res) {
        need(false, 422, fetchErr?.message ? "Sayfa yüklenemedi. Site erişimi engelliyor olabilir veya adresi kontrol et." : "Sayfa yüklenemedi. Site erişimi engelliyor olabilir veya adresi kontrol et.");
      }
      const blockedAfter = [401,403,429].includes(res.status) ||
        (source.length < 80000 && /verify that you(?:'|’|&#39;)re not a robot|enable javascript and cookies to continue|<title>just a moment\.{3}<\/title>/i.test(source));
      need(!blockedAfter, 422, "Site erişimi kısıtladı veya doğrulama istiyor. Yeni sekmede açıp ekran görüntüsünü Atölye’ye aktarabilirsin.");
      need(res.status >= 200 && res.status < 400 && /html|xhtml/.test(resType || "text/html"), 422, "Bu adreste herkese açık bir HTML sayfası açılamadı.");
      need(publicUrl(finalUrl, undefined, allowLocal), 422, "Yönlendirilen adres canlı web panelinde açılamadı.");
      const live = await buildLiveProxyPage(source, finalUrl, { get: baseGet, allowLocal });
      return { page: live };
    } finally {
      active--;
    }
  });

  // Yalnızca seçilen raster görseli al. Referans bir proje varlığı olarak kaydedilmez.
  route("POST", "/api/explorer/reference-image", async ({ user, body }) => {
    need(user, 401, "Web görselini almak için giriş yap.");
    const target = publicUrl(body?.url, undefined, allowLocal);
    need(target, 400, "Herkese açık bir görsel adresi gerekli.");
    checkRate(user, 30);
    active++;
    try {
      const res = await baseGet(target, {
        max: LIMITS.assetBytes,
        accept: "image/webp,image/png,image/jpeg,image/gif",
        signal: AbortSignal.timeout(8000),
      });
      const image = res.status === 200 ? sniff(res.buf) : null;
      need(image && ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(image.mime)
        && image.w > 0 && image.h > 0 && image.w * image.h <= 24_000_000,
      422, "Görsel açılamadı. Bunun yerine ekran görüntüsü ekleyebilirsin.");
      return { data: `data:${image.mime};base64,${res.buf.toString("base64")}` };
    } catch (err) {
      if (err.status) throw err;
      need(false, err.code === "EPRIVATE" ? 400 : 422, "Görsel alınamadı. Bunun yerine ekran görüntüsü ekleyebilirsin.");
    } finally {
      active--;
    }
  });

  // 2) Sihirli Yakalama: Derin Klon + Tasarım DNA + Mobil Dönüşüm + Seçici Paketleme
  route("POST", "/api/explorer/capture", async ({ user, body }) => {
    need(user, 401, "Sayfayı yakalamak için giriş yap.");
    const target = normalizeTarget(body?.url);
    need(body?.consent === true, 400, "Bu sayfanın tasarımını veya içeriğini kullanma sorumluluğunu onaylayın.");
    const device = body?.device === "mobile" ? "mobile" : "desktop";
    const options = body?.options && typeof body.options === "object" ? body.options : {};
    const useSpa = body?.spa === true && !!resolvedChromium;
    checkRate(user, 16);
    active++;
    try {
      const captureId = rid(14);
      let liveSnapshot = body?.liveSnapshot && typeof body.liveSnapshot === "object" ? body.liveSnapshot : null;
      if (!liveSnapshot?.html && useSpa) {
        const rendered = await captureWithChromium(target.href, { chromiumPath: resolvedChromium, device });
        if (rendered?.html) liveSnapshot = rendered;
      }

      let saveAsset = null;
      if (db && root && options.localizeAssets !== false) {
        const capDir = path.join(root, captureId);
        fs.mkdirSync(capDir, { recursive: true });
        const ins = db.prepare("INSERT INTO explorer_assets(id,capture_id,user_id,file,mime,bytes) VALUES(?,?,?,?,?,?)");
        saveAsset = async (item, buf) => {
          const aid = rid(12);
          const file = aid + "." + item.ext;
          await fs.promises.writeFile(path.join(capDir, file), buf);
          ins.run(aid, captureId, user.id, file, item.mime, buf.length);
          return { ...item, id: aid, file, publicUrl: `${publicBase}/api/explorer/f/${captureId}/${file}` };
        };
      }

      const captured = await capturePage(target.href, {
        get: baseGet,
        allowLocal,
        device,
        liveSnapshot,
        saveAsset,
        options,
      });

      const mode = ["clone", "sections", "design-system"].includes(options.mode) ? options.mode : "clone";
      const finalHtml = mode === "clone" && !options.mobileConvert
        ? captured.html
        : assembleSelection(captured, {
            mode,
            sectionIds: Array.isArray(options.sectionIds) ? options.sectionIds : [],
            title: typeof options.title === "string" ? options.title.slice(0, 80) : captured.title,
            mobileConvert: options.mobileConvert === true,
            colorOverrides: options.colorOverrides || null,
          });

      return {
        capture: {
          id: captureId,
          url: captured.url,
          title: captured.title,
          html: finalHtml,
          dna: captured.dna,
          sections: captured.sections,
          sectionHtmlMap: captured.sectionHtmlMap,
          headCss: captured.headCss,
          localizedCount: captured.localizedCount,
          localizedImages: captured.localizedImages || [],
          bytes: finalHtml.length,
        },
      };
    } catch (err) {
      if (err.status) throw err;
      need(false, err.code === "EPRIVATE" ? 400 : 422,
        err.code === "EPRIVATE" ? "Bu adres iç ağa ait; yakalanamaz." : (err.message || "Sayfa yakalanamadı."));
    } finally {
      active--;
    }
  });

  // 2b) Farklı Cihaz & Tam Sayfa Ekran Görüntüsü Yakalama (Headless Chrome CDP)
  route("POST", "/api/explorer/screenshots", async ({ user, body }) => {
    need(user, 401, "Ekran görüntüsü almak için giriş yap.");
    const target = normalizeTarget(body?.url);
    need(root && db, 503, "Depolama alanı hazır değil.");
    checkRate(user, 12);
    active++;
    try {
      const captureId = rid(14);
      const capDir = path.join(root, captureId);
      const result = await capturePageScreenshots(target.href, {
        chromiumPath: resolvedChromium,
        capDir,
        captureId,
        publicBase,
        db,
        userId: user.id,
        host: target.hostname,
      });
      return {
        captureId,
        host: target.hostname,
        screenshots: result.screenshots || [],
        note: result.note || "",
      };
    } finally {
      active--;
    }
  });

  // 2c) Web DNA → Örnek HTML Oluştur & Kullanıcı Şablonlarına Kaydet
  route("POST", "/api/explorer/dna-template", ({ user, body }) => {
    need(user, 401, "DNA şablonu oluşturmak için giriş yap.");
    need(db, 503, "Şablon veritabanı hazır değil.");
    const dna = body?.dna && typeof body.dna === "object" ? body.dna : {};
    const kind = ["app", "site"].includes(body?.kind) ? body.kind : "site";
    const sourceUrl = String(body?.sourceUrl || dna?.url || "").slice(0, 500);
    const host = String(body?.host || dna?.host || (() => { try { return sourceUrl ? new URL(sourceUrl).hostname : ""; } catch { return ""; } })()).slice(0, 120);
    const name = String(body?.title || body?.name || dna?.title || (host ? `${host} Tasarım Şablonu` : "Web DNA Şablonu")).trim().slice(0, 100);
    const sector = String(body?.sector || "Web DNA").trim().slice(0, 60) || "Web DNA";
    const screenshots = Array.isArray(body?.screenshots) ? body.screenshots.slice(0, 8) : [];
    const images = Array.isArray(body?.images) ? body.images.slice(0, 12) : [];
    const html = buildDnaSampleHtml(dna, {
      title: name,
      sourceUrl,
      kind,
      colorOverrides: body?.colorOverrides && typeof body.colorOverrides === "object" ? body.colorOverrides : null,
      screenshots,
      images,
      mobileConvert: body?.mobileConvert === true,
    });
    const colors = [...new Set([
      ...Object.values(dna?.roles || dna?.palette?.roles || {}),
      ...((Array.isArray(dna?.palette) ? dna.palette : dna?.palette?.colors || []).map((c) => typeof c === "string" ? c : c?.hex)),
    ].filter((hx) => /^#[0-9a-f]{6}$/i.test(hx || "")))].slice(0, 8);

    let template = null;
    if (body?.saveToTemplates !== false) {
      const id = "dna-" + rid(10);
      db.prepare(`
        INSERT INTO user_templates(id,user_id,name,sector,kind,source_url,host,html,dna_json,screenshots_json,colors_json)
        VALUES(?,?,?,?,?,?,?,?,?,?,?)
      `).run(
        id,
        user.id,
        name,
        sector,
        kind,
        sourceUrl,
        host,
        html,
        JSON.stringify(dna).slice(0, 50000),
        JSON.stringify(screenshots).slice(0, 20000),
        JSON.stringify(colors)
      );
      template = {
        id,
        name,
        sector,
        kind,
        type: kind === "app" ? "panel" : "site",
        sourceUrl,
        host,
        pr: colors[0] || "#4f8cff",
        ac: colors[1] || colors[0] || "#22c55e",
        colors,
        screenshots,
        dna,
        customHtml: html,
        isCustom: true,
        feat: ["Web DNA Paleti", "Örnek HTML Sayfası", ...(dna?.features || []).slice(0, 2)],
        desc: `${host || "Web sitesi"} renkleri ve tasarım DNA'sıyla oluşturulan örnek HTML şablonu.`,
      };
    }
    return { html, template };
  });

  // 2d) Kullanıcı & Web DNA Şablonları CRUD
  route("GET", "/api/templates/custom", ({ user }) => {
    need(user, 401, "Kayıtlı şablonlarını görmek için giriş yap.");
    if (!db) return { templates: [] };
    const rows = db.prepare("SELECT * FROM user_templates WHERE user_id=? ORDER BY updated DESC, created DESC LIMIT 100").all(user.id);
    const templates = rows.map((r) => {
      let dna = {};
      let screenshots = [];
      let colors = [];
      try { dna = JSON.parse(r.dna_json || "{}"); } catch {}
      try { screenshots = JSON.parse(r.screenshots_json || "[]"); } catch {}
      try { colors = JSON.parse(r.colors_json || "[]"); } catch {}
      const pr = colors[0] || dna?.roles?.primary || dna?.palette?.roles?.primary || "#4f8cff";
      const ac = colors[1] || dna?.roles?.accent || dna?.palette?.roles?.accent || "#22c55e";
      return {
        id: r.id,
        name: r.name,
        sector: r.sector || "Web DNA",
        kind: r.kind || "site",
        type: r.kind === "app" ? "panel" : "site",
        sourceUrl: r.source_url || "",
        host: r.host || "",
        pr,
        ac,
        colors,
        screenshots,
        dna,
        customHtml: r.html,
        isCustom: true,
        feat: ["Web DNA Şablonu", ...(dna?.features || []).slice(0, 2)],
        desc: r.host ? `${r.host} tasarım DNA’sından oluşturuldu.` : "Özel tasarım şablonu.",
        created: r.created,
        updated: r.updated,
      };
    });
    return { templates };
  });

  route("POST", "/api/templates/custom", ({ user, body }) => {
    need(user, 401, "Şablon kaydetmek için giriş yap.");
    need(db, 503, "Şablon veritabanı hazır değil.");
    const html = typeof body?.html === "string" ? body.html.trim() : "";
    need(html.length >= 40 && html.length <= 2_000_000, 400, "Geçerli bir HTML şablonu gerekli.");
    const id = "tpl-" + rid(10);
    const name = String(body?.name || body?.title || "Özel Tasarım Şablonu").trim().slice(0, 100);
    const sector = String(body?.sector || "Özel Şablon").trim().slice(0, 60) || "Özel Şablon";
    const kind = ["app", "site"].includes(body?.kind) ? body.kind : "site";
    const sourceUrl = String(body?.sourceUrl || "").slice(0, 500);
    const host = String(body?.host || "").slice(0, 120);
    const colors = Array.isArray(body?.colors) ? body.colors.filter((hx) => /^#[0-9a-f]{6}$/i.test(hx || "")).slice(0, 8) : [];
    const screenshots = Array.isArray(body?.screenshots) ? body.screenshots.slice(0, 8) : [];
    const dna = body?.dna && typeof body.dna === "object" ? body.dna : {};
    db.prepare(`
      INSERT INTO user_templates(id,user_id,name,sector,kind,source_url,host,html,dna_json,screenshots_json,colors_json)
      VALUES(?,?,?,?,?,?,?,?,?,?,?)
    `).run(id, user.id, name, sector, kind, sourceUrl, host, html, JSON.stringify(dna).slice(0, 50000), JSON.stringify(screenshots).slice(0, 20000), JSON.stringify(colors));
    return {
      template: {
        id,
        name,
        sector,
        kind,
        type: kind === "app" ? "panel" : "site",
        sourceUrl,
        host,
        pr: colors[0] || "#4f8cff",
        ac: colors[1] || colors[0] || "#22c55e",
        colors,
        screenshots,
        dna,
        customHtml: html,
        isCustom: true,
        feat: ["Özel Şablon", "Düzenlenebilir HTML"],
        desc: host ? `${host} tasarım DNA’sından kaydedildi.` : "Kaydedilen özel HTML şablonu.",
      },
    };
  });

  route("DELETE", "/api/templates/custom/:id", ({ user, params }) => {
    need(user, 401, "Giriş gerekli.");
    need(db, 503, "Veritabanı hazır değil.");
    const info = db.prepare("DELETE FROM user_templates WHERE id=? AND user_id=?").run(String(params.id || ""), user.id);
    need(info.changes > 0, 404, "Şablon bulunamadı.");
    return { ok: true };
  });

  // 3) Sıralı Çoklu Sayfa Birleştirici
  route("POST", "/api/explorer/bundle", ({ user, body }) => {
    need(user, 401, "Sayfaları birleştirmek için giriş yap.");
    const pages = Array.isArray(body?.pages) ? body.pages : [];
    need(pages.length >= 1 && pages.length <= LIMITS.maxPagesInBundle, 400, "En az 1, en fazla 12 sayfa birleştirilebilir.");
    const html = buildMultiPageBundle(pages, {
      title: typeof body?.title === "string" ? body.title.slice(0, 80) : pages[0]?.title || "Çok Sayfalı Site",
      mobileConvert: body?.mobileConvert === true,
    });
    return { html, pages: pages.length, bytes: html.length };
  });

  // 4) Yerelleştirilmiş Yakalama Varlığı Sunumu (SVG betiksiz + nosniff + sandbox CSP)
  route("GET", "/api/explorer/f/:cid/:file", ({ params, res }) => {
    need(db && root, 404, "Bulunamadı");
    need(/^[A-Za-z0-9]{8,32}$/.test(params.cid) && /^[A-Za-z0-9_-]{4,72}\.(png|jpg|jpeg|gif|webp|avif|ico|svg)$/.test(params.file), 404, "Bulunamadı");
    const row = db.prepare("SELECT mime FROM explorer_assets WHERE capture_id=? AND file=?").get(params.cid, params.file);
    need(row, 404, "Bulunamadı");
    const f = path.join(root, params.cid, path.basename(params.file));
    need(fs.existsSync(f), 404, "Bulunamadı");
    const buf = fs.readFileSync(f);
    res.writeHead(200, {
      "Content-Type": row.mime,
      "Content-Length": buf.length,
      "Cache-Control": "public, max-age=31536000, immutable",
      "Access-Control-Allow-Origin": "*",
      "Cross-Origin-Resource-Policy": "cross-origin",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox",
    });
    res.end(buf);
    return null;
  });
}
