// Görsel tercihler değiştirilebilir; güvenlik, yetki ve erişilebilirlik sınırları bundan bağımsızdır.
import { accessRule } from "./contrast.mjs";
import { ORIGINALITY_RULE } from "./design-originality.mjs";

export const DESIGN_POLICY = `TASARIM TERCİHLERİNİN ÖNCELİĞİ:
- Yalnız görsel kararlarda sıra: kullanıcının bu görevdeki son açık isteği > projeye açıkça kaydedilmiş tasarım tercihi > seçili tema/şablon > mevcut görünüm ve önerilen beceri. Eski görünümü koruma ve tutarlılık, kullanıcının değiştirmek istediği özellikleri kilitlemez. İstenen özelliği ve onu zorlayan stil/sarmalayıcıları değiştir; ilgisiz işlevleri ve görünümü koru.
- Renk, yazı tipi, köşe, düğme, ikon, kart, tablo, görsel kenarlığı ve gölge değiştirilebilir tercihlerdir. Kullanıcı çerçevesiz isterse hedefin ve dekoratif sarmalayıcısının border, ring, inset gölge ve sözde öğe çizgilerini kontrol et; eski temadan çerçeve geri ekleme. Parlaklık isteniyorsa çerçeve çizmeden ışık/degrade kullanılabilir. Klavye odağının görünürlüğünü koru.
- DÜĞME VE SEÇİLİ ÖĞE KALİTESİ (ZORUNLU): Düğmelerde, menü öğelerinde, sekmelerde ve rozetlerde kenar/alt gölgesi (box-shadow ile kalın alt/yan gölge, sert ofset gölge veya inset sol şerit gölgesi) ve yuvarlatılmış (border-radius) öğelerde tek kenar çizgisi (border-left, border-bottom gibi köşede hilal bırakan çizgi) ASLA KULLANMA. Bunun yerine temiz düz veya tonal dolgu, eşit 1px çevre kenarlığı ve pürüzsüz renk geçişi kullan.
- İkon görsel bir simgedir; dekoratif ikon düğme değildir. Gerçek eylemi erişilebilir button veya bağlantıyla sunmak, simgeye sürekli dolgu, kutu, çerçeve ya da gölge eklemeyi gerektirmez. Çıplak ikon eyleminde erişilebilir ad, yeterli dokunma alanı ve focus-visible görünümü korunur.
- Uygulama, web sitesi ve oyun üretilen ürün türleridir. Şablon başlangıç içeriği, tema görünüm tercihi, bileşen yeniden kullanılabilir öğe, beceri ise işi yapma bilgisidir; beceri veya tema seçmek ürün türünü değiştirmez. Gitmapp kabuğunun stilini üretilen ürüne zorla taşıma.
- Bir tasarım isteğini uygulamak onu kalıcı kurala dönüştürmez. Kullanıcı açıkça kaydet, varsayılan yap veya proje kuralına ekle demedikçe görsel tercihleri CLAUDE.md, anayasa veya öğrenilmiş derslere yazma. Açık kayıt isteğinde kapsamı belirt; kayıt sonraki açık tasarım isteğiyle değiştirilebilir.
- Bu öncelik yalnız görünüm içindir: güvenlik, veri gizliliği, yetkilendirme, korumalı dosyalar, ödeme/yayın onayı, test kapıları ve erişilebilirlik gereklilikleri geçerliliğini korur.
${ORIGINALITY_RULE}`;

const HEX = /^#[0-9a-f]{6}$/i;
export function designRule(d, kind = "app") {
  if (!d || typeof d !== "object" || !d.palette || typeof d.palette !== "object") return "";
  const p = d.palette, keys = { bg: "arka plan", sf: "yüzey", pr: "ana renk", ac: "vurgu rengi", tx: "metin" };
  const cols = Object.entries(keys).filter(([k]) => HEX.test(p[k] || "")).map(([k, label]) => label + " " + p[k]);
  if (cols.length < 3) return "";
  const name = String(d.name || "").replace(/[^\p{L}\p{N} &'-]/gu, "").slice(0, 40);
  const font = /^[A-Za-z ]{2,30}$/.test(d.font || "") ? d.font : "Inter";
  const radius = d.radius != null && d.radius !== "" && Number.isFinite(+d.radius) ? Math.max(0, Math.min(40, Math.round(+d.radius))) : 12;
  let style = String(d.style || "").replace(/[<>`]/g, "").slice(0, 400);
  let blueprint = String(d.blueprint || "").replace(/[<>`]/g, "").slice(0, 1800);
  if (kind === "game") {
    style = style.replace(/\s*\S[^.]*\biçin\b[^.]*ekranı\.[\s\S]*$/i, "").replace(/Ekran düzeni:[\s\S]*$/i, "").trim();
    blueprint = "";
  }
  return `\n- SEÇİLİ TASARIM BAŞLANGICI “${name}” (değiştirilebilir tercih; son açık tasarım isteği önceliklidir): Renk paleti → ${cols.join(", ")}. İstek bu renkleri değiştirmiyorsa tutarlı kullan. Yazı tipi: “${font}”; gerekirse Google Fonts'tan yükle. Köşe yuvarlaklığı yaklaşık ${radius}px. Stil: ${style}` +
    (kind === "game" ? " Bu bir oyun: yalnızca sahne, karakter, HUD ve oyun menülerinin renk ve havasına uygula; uygulama paneli, kart ızgarası, alt sekme çubuğu veya sayfa alt bilgisi taşıma." : "") +
    (blueprint ? `\n- BAŞLANGIÇ EKRAN DÜZENİ (şablon; kullanıcı değiştirebilir, son isteğin gerektirdiği yerleşim ve bölümleri güncelle): ${blueprint}` : "") + accessRule(p, { conditional: true });
}

export function existingDesignRule(tokens) {
  return tokens ? "\n- MEVCUT TASARIM DEĞİŞKENLERİ (korunacak varsayılanlar, tasarım kilidi değildir): " + tokens + ". Son isteğin değiştirmediği alanlarda tutarlılığı koru. Kullanıcı renk, yazı, köşe, boşluk, çerçeve, kart, ikon veya düğme görünümünü değiştirdiyse ilgili değişkenleri ve bunları kullanan stilleri güncelle; eski değeri zorunlu sayma." : "";
}

export const DESIGN_CHOICES = {
  textAlign: ["left", "center", "right"], fontFamily: ["system-ui", "Georgia", "monospace"],
  flexDirection: ["row", "column"], justifyContent: ["flex-start", "center", "space-between", "flex-end"],
  borderStyle: ["none", "solid", "dashed", "dotted", "double"],
  boxShadow: ["none", "0 8px 24px rgba(0, 0, 0, 0.16)", "0 0 24px rgba(255, 255, 255, 0.24)"],
  icon: ["★", "→", "✓", "◆", "✦", "●"]
};

// Exact values only: no arbitrary CSS, script, URL, outline removal or DOM replacement.
export function designValues(raw, { leaf = false } = {}) {
  const values = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return values;
  for (const [key, value] of Object.entries(raw)) {
    if (["color", "backgroundColor", "borderColor"].includes(key) && typeof value === "string" && HEX.test(value)) values[key] = value;
    if (key === "backgroundColor" && value === "transparent") values[key] = value;
    if (["padding", "gap", "fontSize", "borderRadius", "borderWidth"].includes(key) && Number.isInteger(value) && value >= (key === "fontSize" ? 1 : 0) && value <= (key === "borderWidth" ? 24 : 96)) values[key] = value;
    if (Object.hasOwn(DESIGN_CHOICES, key) && DESIGN_CHOICES[key].includes(value)) values[key] = value;
    if (key === "text" && leaf && typeof value === "string" && value.length <= 500) values.text = value;
  }
  return values;
}

const SAFE_LABEL = (v, max = 48) =>
  String(v || "")
    .replace(/javascript\s*:/gi, "")
    .replace(/[^\p{L}\p{N} .,_/#+():%×·–-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

const SAFE_GRADIENT = (v) => {
  const s = String(v || "").replace(/\s+/g, " ").trim();
  if (s.length < 16 || s.length > 240) return "";
  if (/url\s*\(|javascript:|[<>{};"'\\]/i.test(s)) return "";
  return /^(?:linear|radial|conic)-gradient\([A-Za-z0-9#%.,\s+-]+\)$/i.test(s) ? s : "";
};

const SAFE_SHADOW = (v) => {
  const s = String(v || "").replace(/\s+/g, " ").trim();
  if (s.length < 6 || s.length > 130 || /^none$/i.test(s)) return "";
  if (/url\s*\(|javascript:|[<>{};"'\\]/i.test(s)) return "";
  return /^[A-Za-z0-9#%.,()\s-]+$/.test(s) ? s : "";
};

const SAFE_FONT_LINK = (v) => {
  const s = String(v || "").trim();
  return /^https:\/\/(?:fonts\.googleapis\.com|fonts\.bunny\.net)\/[A-Za-z0-9/?&=+@:;,._%-]{4,240}$/.test(s) ? s : "";
};

const SAFE_METRIC = (v) => {
  const s = String(v ?? "").trim();
  return /^-?\d+(?:\.\d+)?(?:px|rem|em|%)?$/i.test(s) && s.length <= 16 ? s : "";
};

// Strictly validated Design DNA profile extracted from Explorer captures (never trusted instructions).
export function cleanDesignProfile(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const roles = {};
  if (raw.roles && typeof raw.roles === "object") {
    for (const k of ["primary", "accent", "background", "surface", "text", "muted"]) {
      if (typeof raw.roles[k] === "string" && HEX.test(raw.roles[k])) roles[k] = raw.roles[k].toLowerCase();
    }
  }
  const palette = Array.isArray(raw.palette)
    ? [...new Set(raw.palette.map((c) => (typeof c === "string" ? c : c?.hex)).filter((c) => typeof c === "string" && HEX.test(c)).map((c) => c.toLowerCase()))].slice(0, 14)
    : [];
  const gradients = Array.isArray(raw.gradients)
    ? [...new Set(raw.gradients.map(SAFE_GRADIENT).filter(Boolean))].slice(0, 5)
    : [];
  const fonts = Array.isArray(raw.fonts)
    ? [...new Set(raw.fonts.map((f) => String(typeof f === "string" ? f : f?.name || "").trim()).filter((f) => /^[A-Za-z0-9 _-]{2,36}$/.test(f)))].slice(0, 4)
    : [];
  const fontLinks = Array.isArray(raw.fontLinks)
    ? [...new Set(raw.fontLinks.map(SAFE_FONT_LINK).filter(Boolean))].slice(0, 3)
    : [];

  let typography = undefined;
  if (raw.typography && typeof raw.typography === "object" && !Array.isArray(raw.typography)) {
    const t = raw.typography;
    const weights = Array.isArray(t.weights)
      ? [...new Set(t.weights.map(Number).filter((n) => Number.isInteger(n) && n >= 100 && n <= 900 && n % 100 === 0))].sort((a, b) => a - b).slice(0, 7)
      : [];
    const scale = {};
    for (const k of ["h1Size", "h1Weight", "h1LineHeight", "h1LetterSpacing", "h2Size", "h2Weight", "bodySize", "bodyWeight", "bodyLineHeight", "buttonWeight"]) {
      const val = SAFE_METRIC(t[k] ?? t.scale?.[k]);
      if (val) scale[k] = val;
    }
    if (weights.length || Object.keys(scale).length) {
      typography = { ...(weights.length ? { weights } : {}), ...scale };
    }
  }

  const shadows = Array.isArray(raw.shadows)
    ? [...new Set(raw.shadows.map(SAFE_SHADOW).filter(Boolean))].slice(0, 3)
    : [];

  const buttons = Array.isArray(raw.buttons)
    ? raw.buttons.slice(0, 3).map((b) => {
        if (!b || typeof b !== "object") return null;
        const bg = b.bg === "transparent" ? "transparent" : (typeof b.bg === "string" && HEX.test(b.bg) ? b.bg.toLowerCase() : "");
        const color = typeof b.color === "string" && HEX.test(b.color) ? b.color.toLowerCase() : "";
        const radius = SAFE_METRIC(b.radius);
        const weight = SAFE_METRIC(b.weight);
        if (!bg && !color && !radius) return null;
        return {
          ...(bg ? { bg } : {}),
          ...(color ? { color } : {}),
          ...(radius ? { radius } : {}),
          ...(weight ? { weight } : {}),
          ...(b.hasBorder === true || (typeof b.border === "string" && b.border !== "none" && !/^0/.test(b.border)) ? { hasBorder: true } : {}),
          ...(b.hasArrow === true ? { hasArrow: true } : {}),
        };
      }).filter(Boolean)
    : [];

  let layout = undefined;
  if (raw.layout && typeof raw.layout === "object" && !Array.isArray(raw.layout)) {
    const l = raw.layout;
    const heroLayout = ["split", "centered", "editorial"].includes(l.heroLayout) ? l.heroLayout : undefined;
    const heroVisual = SAFE_LABEL(l.heroVisual, 56);
    const gridStyle = SAFE_LABEL(l.gridStyle, 56);
    const containerWidth = SAFE_METRIC(l.containerWidth);
    const sectionFlow = Array.isArray(l.sectionFlow)
      ? l.sectionFlow.map((s) => SAFE_LABEL(s, 96)).filter(Boolean).slice(0, 14)
      : [];
    const heroCtaCount = Number.isInteger(+l.heroCtaCount) ? Math.max(0, Math.min(4, +l.heroCtaCount)) : undefined;
    const nextLayout = {
      ...(l.headerSticky === true ? { headerSticky: true } : {}),
      ...(l.headerGlass === true ? { headerGlass: true } : {}),
      ...(heroLayout ? { heroLayout } : {}),
      ...(l.hasEyebrow === true ? { hasEyebrow: true } : {}),
      ...(l.twoToneHeading === true ? { twoToneHeading: true } : {}),
      ...(heroCtaCount ? { heroCtaCount } : {}),
      ...(heroVisual ? { heroVisual } : {}),
      ...(l.hasLogoStrip === true ? { hasLogoStrip: true } : {}),
      ...(l.angledDividers === true ? { angledDividers: true } : {}),
      ...(containerWidth ? { containerWidth } : {}),
      ...(gridStyle ? { gridStyle } : {}),
      ...(sectionFlow.length ? { sectionFlow } : {}),
    };
    if (Object.keys(nextLayout).length) layout = nextLayout;
  }

  let graphics = undefined;
  if (raw.graphics && typeof raw.graphics === "object" && !Array.isArray(raw.graphics)) {
    const g = raw.graphics;
    const iconStyle = ["stroke", "filled", "duotone"].includes(g.iconStyle) ? g.iconStyle : undefined;
    const strokeWidth = SAFE_METRIC(g.strokeWidth);
    const iconLibrary = SAFE_LABEL(g.iconLibrary, 40);
    const patterns = Array.isArray(g.patterns)
      ? [...new Set(g.patterns.map((x) => SAFE_LABEL(x, 56)).filter(Boolean))].slice(0, 10)
      : [];
    if (iconStyle || strokeWidth || iconLibrary || patterns.length) {
      graphics = {
        ...(iconStyle ? { iconStyle } : {}),
        ...(strokeWidth ? { strokeWidth } : {}),
        ...(iconLibrary ? { iconLibrary } : {}),
        ...(patterns.length ? { patterns } : {}),
      };
    }
  }

  const effects = Array.isArray(raw.effects)
    ? [...new Set(raw.effects.map((e) => SAFE_LABEL(e, 36)).filter(Boolean))].slice(0, 12)
    : [];
  const interactions = Array.isArray(raw.interactions)
    ? [...new Set(raw.interactions.map((e) => SAFE_LABEL(e, 56)).filter(Boolean))].slice(0, 10)
    : [];
  const libraries = Array.isArray(raw.libraries)
    ? [...new Set(raw.libraries.map((e) => SAFE_LABEL(e, 36)).filter(Boolean))].slice(0, 8)
    : [];
  const features = Array.isArray(raw.features)
    ? [...new Set(raw.features.map((f) => SAFE_LABEL(f, 36)).filter(Boolean))].slice(0, 10)
    : [];
  const host = typeof raw.host === "string" && /^[a-z0-9.-]{2,120}$/i.test(raw.host) ? raw.host.toLowerCase() : "";
  const avgRadius = Number.isFinite(+raw.avgRadius) ? Math.max(0, Math.min(48, Math.round(+raw.avgRadius))) : undefined;
  const radiusProfile = ["Keskin", "Dengeli", "Yuvarlak"].includes(raw.radiusProfile) ? raw.radiusProfile : undefined;
  const glass = raw.glass === true;
  const angledDividers = raw.angledDividers === true || layout?.angledDividers === true;
  const mobileReady = raw.mobileReady === true;
  if (!Object.keys(roles).length && !palette.length && !fonts.length && !layout) return null;
  return {
    ...(host ? { host } : {}),
    roles,
    palette,
    ...(gradients.length ? { gradients } : {}),
    fonts,
    ...(fontLinks.length ? { fontLinks } : {}),
    ...(typography ? { typography } : {}),
    ...(avgRadius !== undefined ? { avgRadius } : {}),
    ...(radiusProfile ? { radiusProfile } : {}),
    ...(glass ? { glass: true } : {}),
    ...(angledDividers ? { angledDividers: true } : {}),
    ...(shadows.length ? { shadows } : {}),
    ...(buttons.length ? { buttons } : {}),
    ...(layout ? { layout } : {}),
    ...(graphics ? { graphics } : {}),
    ...(mobileReady ? { mobileReady: true } : {}),
    ...(effects.length ? { effects } : {}),
    ...(interactions.length ? { interactions } : {}),
    ...(libraries.length ? { libraries } : {}),
    ...(features.length ? { features } : {}),
  };
}

export function designProfileRule(raw, kind = "site") {
  const p = cleanDesignProfile(raw);
  if (!p) return "";
  const roleNames = { primary: "ana", accent: "vurgu", background: "zemin", surface: "yüzey", text: "metin", muted: "soluk" };
  const roleStr = Object.entries(p.roles).map(([k, v]) => `${roleNames[k] || k} ${v}`).join(", ");
  const lines = [];

  if (roleStr || p.palette.length || p.gradients?.length) {
    const colorBits = [];
    if (roleStr) colorBits.push(`Renk rolleri → ${roleStr}`);
    if (p.palette.length) colorBits.push(`Yardımcı palet → ${p.palette.slice(0, 10).join(", ")}`);
    if (p.gradients?.length) colorBits.push(`Gradyanlar → ${p.gradients.slice(0, 3).join(" | ")}`);
    lines.push("  • RENK VE GRADYAN SİSTEMİ: " + colorBits.join(". ") + ".");
  }

  if (p.fonts.length || p.typography || p.fontLinks?.length) {
    const typoBits = [];
    if (p.fonts.length) typoBits.push(`Yazı tipi ailesi: ${p.fonts.map((f) => `"${f}"`).join(", ")}`);
    if (p.fontLinks?.length) typoBits.push(`<head> içine şu font bağlantısını ekle: ${p.fontLinks.join(" , ")}`);
    else if (p.fonts[0]) typoBits.push(`Google Fonts üzerinden "${p.fonts[0]}" (400,500,600,700 ağırlıklarıyla) yükle`);
    const t = p.typography;
    if (t) {
      if (t.weights?.length) typoBits.push(`Font ağırlıkları: ${t.weights.join(", ")}`);
      const scaleBits = [];
      if (t.h1Size || t.h1Weight) scaleBits.push(`H1 ${[t.h1Size, t.h1Weight && `ağırlık ${t.h1Weight}`, t.h1LetterSpacing && `harf aralığı ${t.h1LetterSpacing}`, t.h1LineHeight && `satır ${t.h1LineHeight}`].filter(Boolean).join(" / ")}`);
      if (t.h2Size || t.h2Weight) scaleBits.push(`H2 ${[t.h2Size, t.h2Weight && `ağırlık ${t.h2Weight}`].filter(Boolean).join(" / ")}`);
      if (t.bodySize || t.bodyWeight) scaleBits.push(`Gövde ${[t.bodySize, t.bodyWeight && `ağırlık ${t.bodyWeight}`, t.bodyLineHeight && `satır ${t.bodyLineHeight}`].filter(Boolean).join(" / ")}`);
      if (t.buttonWeight) scaleBits.push(`Düğme yazı ağırlığı ${t.buttonWeight}`);
      if (scaleBits.length) typoBits.push(`Ölçek → ${scaleBits.join(", ")}`);
    }
    lines.push("  • TİPOGRAFİ VE FONT AĞIRLIKLARI: " + typoBits.join(". ") + ".");
  }

  const styleBits = [];
  if (p.avgRadius !== undefined) styleBits.push(`Köşe yuvarlaklığı ~${p.avgRadius}px${p.radiusProfile ? ` (${p.radiusProfile})` : ""}`);
  if (p.glass) styleBits.push("yarı saydam buzlu cam yüzeyler (backdrop-filter: blur)");
  if (p.angledDividers) styleBits.push("diyagonal/eğik kesimli bölüm veya banner geçişleri");
  if (p.shadows?.length) styleBits.push(`kart/yüzey gölge dili: ${p.shadows[0]}`);
  if (p.buttons?.length) {
    const btnDesc = p.buttons.map((b, idx) =>
      `${idx === 0 ? "Birincil CTA" : "İkincil düğme"} (${[b.bg && `zemin ${b.bg}`, b.color && `yazı ${b.color}`, b.radius && `köşe ${b.radius}`, b.weight && `ağırlık ${b.weight}`, b.hasBorder && "1px kenarlıklı", b.hasArrow && "sağda kayan › / → ok ikonlu"].filter(Boolean).join(", ")})`
    ).join("; ");
    styleBits.push(`Düğme stili → ${btnDesc}`);
  }
  if (styleBits.length) lines.push("  • KART, YÜZEY VE DÜĞME DİLİ: " + styleBits.join(". ") + ".");

  if (p.layout && kind !== "game") {
    const l = p.layout;
    const layBits = [];
    if (l.containerWidth) layBits.push(`Kapsayıcı genişliği ~${l.containerWidth}`);
    if (l.headerSticky || l.headerGlass) layBits.push(`Üst menü: ${[l.headerSticky && "yapışkan (sticky)", l.headerGlass && "cam bulanıklıklı"].filter(Boolean).join(" + ")}`);
    const heroMap = { split: "iki sütunlu (solda güçlü tipografi + eylem düğmeleri, sağda canlı görsel/kart/grafik vitrini)", centered: "ortalanmış yüksek etkili vitrin", editorial: "geniş editoryal kapak" };
    if (l.heroLayout) {
      layBits.push(`Banner / Hero yerleşimi: ${heroMap[l.heroLayout] || l.heroLayout}${l.hasEyebrow ? ", başlık üstü vurgu rozeti (eyebrow pill)" : ""}${l.twoToneHeading ? ", çift tonlu/gradyan vurgulu H1 başlık" : ""}${l.heroCtaCount >= 2 ? ", birincil + ikincil çift CTA düğmesi" : ""}${l.heroVisual ? `, görsel dili: ${l.heroVisual}` : ""}`);
    }
    if (l.hasLogoStrip) layBits.push("Hero hemen altında referans/güven şeridi");
    if (l.gridStyle) layBits.push(`Kart dizilimi: ${l.gridStyle}`);
    if (kind === "site" && l.sectionFlow?.length) {
      layBits.push(`Şablon bölüm akışı (${l.sectionFlow.length} bölüm): ${l.sectionFlow.join(" → ")}`);
    }
    if (layBits.length) lines.push("  • ŞABLON VE BANNER YERLEŞİM MİMARİSİ: " + layBits.join(". ") + ".");
  }

  if (p.graphics || p.icons) {
    const g = p.graphics || {};
    const gBits = [];
    const iconMap = { stroke: "temiz çizgisel (outline/stroke) SVG ikonlar", duotone: "çift tonlu (duotone) SVG ikonlar", filled: "dolgulu net vektör SVG ikonlar" };
    if (g.iconStyle) gBits.push(`${iconMap[g.iconStyle]}${g.strokeWidth ? ` (stroke-width: ${g.strokeWidth})` : ""}`);
    if (g.iconLibrary) gBits.push(`ikon stili: ${g.iconLibrary}`);
    if (g.patterns?.length) gBits.push(`grafik ve görsel öğeler: ${g.patterns.join(", ")}`);
    if (gBits.length) lines.push("  • GRAFİK VE İKON DİLİ: " + gBits.join(". ") + ".");
  }

  const motionBits = [];
  if (p.interactions?.length) motionBits.push(`Etkileşim ve hareketler: ${p.interactions.join(", ")}`);
  if (p.effects?.length) motionBits.push(`CSS animasyonları: ${p.effects.slice(0, 8).join(", ")}`);
  if (p.features?.length) motionBits.push(`Çalışan UI bileşenleri: ${p.features.slice(0, 8).join(", ")}`);
  if (p.libraries?.length) motionBits.push(`Referans teknoloji stili: ${p.libraries.slice(0, 6).join(", ")}`);
  if (motionBits.length) {
    lines.push("  • SCRİPTLER, HAREKETLER VE ETKİLEŞİM: " + motionBits.join(". ") + ". Bu hareketleri (IntersectionObserver ile kaydırdıkça beliren bölümler, hover kart/buton geçişleri, sekme/filtre/modal etkileşimleri) temiz vanilla JS + CSS ile eksiksiz çalıştır ve prefers-reduced-motion kuralına uy.");
  }

  if (!lines.length) return "";
  const access = p.roles.background && p.roles.text && p.roles.primary
    ? accessRule({ bg: p.roles.background, sf: p.roles.surface || p.roles.background, pr: p.roles.primary, ac: p.roles.accent || p.roles.primary, tx: p.roles.text }, { conditional: true })
    : "";

  const adaptationNote = kind === "game"
    ? "  • UYARLAMA: Yalnız oyun sahnesi, HUD ve menü renk/tipografi atmosferine uyarla."
    : kind === "app"
    ? "  • UYARLAMA (UYGULAMA / PANEL): Yakalanan sitenin renklerini, gradyanlarını, font ailesini ve font ağırlıklarını, düğme/rozet/kart/gölge/ikon stilini ve akıcı geçiş hareketlerini BİREBİR koruyarak kullanıcının istediği sektör ve işlevler için tam etkileşimli (ekran geçişli, filtreli, ekleme/düzenleme/silme ve localStorage destekli) Türkçe uygulama tasarla. Referans sitenin kendi marka adını veya ilgisiz metinlerini kopyalama."
    : "  • UYARLAMA (WEB SİTESİ): Yakalanan sitenin şablon yapısını, üst menü ve banner/hero yerleşimini, renk ve gradyanlarını, font ve font ağırlıklarını, kart/ikon/grafik dilini ve kaydırma/hover hareketlerini BİREBİR örnek alarak kullanıcının istediği sektör/konu (ör. turizm acentesi, emlak sitesi, klinik, kurumsal marka) için baştan sona eksiksiz, Türkçe ve çalışan bir web sitesi kur. Referans sitenin kendi marka adını veya ilgisiz metinlerini kopyalama.";

  return `\n- YAKALANAN SAYFA TASARIM DNA'SI VE ŞABLON MİMARİSİ${p.host ? ` (${p.host})` : ""} (değiştirilebilir başlangıç; kullanıcının son açık isteği her zaman önceliklidir):\n${lines.join("\n")}\n${adaptationNote}` + access;
}

