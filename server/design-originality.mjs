// Özgünlük (AI görünümü) denetimi: üretilen projede yapay zekânın "ortalama" tasarım izlerini bulur.
// Yalnız öneridir: kullanıcı bu kalıplardan birini açıkça isterse o kalıp denetlenmez ve üretim durdurulmaz.
// Gitmapp kabuğunun görünümü bu modülün kapsamı dışındadır; kabuk için DESIGN.md geçerlidir.
import { normalize } from "./design-intelligence.mjs";

export const ORIGINALITY_RULE = `- ÖZGÜNLÜK (AI GÖRÜNÜMÜNDEN KAÇIN; kullanıcı açıkça isterse uygula): Ürünün amacına ve içeriğine özgü karar ver. Mor-pembe hazır gradyan, başlık ve düğmelerde emoji ikon, her yüzeyde cam/bulanıklık efekti, değiştirilmemiş varsayılan Tailwind paleti, "Lorem ipsum / John Doe / Acme" gibi yer tutucular ve "Unlock the power / Geleceği bugün keşfet" gibi kalıp başlıklar kullanma. Yerine: belirli bir tip ölçeği (clamp), 4 veya 8 px tabanlı boşluk, CSS değişkenleriyle tanımlı 4-6 rollü palet, ekran başına tek belirgin öncelik, gerçekçi Türkçe içerik ve çizgi ikon (SVG).`;

// terms: kullanıcı isteğinde geçerse bu kalıp kasıtlıdır ve denetlenmez (normalize edilmiş biçimde aranır).
export const SLOP_PATTERNS = [
  {
    id: "mor-gradyan",
    label: "Hazır mor-pembe gradyan",
    instead: "Markaya ve sektöre özgü palet; gradyan gerekiyorsa aynı renk ailesinde yumuşak geçiş.",
    terms: ["mor", "purple", "violet", "mor tonlari", "pembe", "gradyan", "gradient", "neon"],
    test: html => /(?:linear|radial|conic)-gradient\([^)]*(?:#(?:8b5cf6|7c3aed|a855f7|9333ea|6366f1|6d28d9|c084fc)|purple|violet)[^)]*\)/i.test(html) ||
      /\bfrom-(?:purple|violet|indigo)-\d{3}\b[^"']*\bto-(?:pink|fuchsia|purple)-\d{3}\b/i.test(html)
  },
  {
    id: "emoji-ikon",
    label: "Başlık ve düğmelerde emoji ikon",
    instead: "Aynı çizgi kalınlığında SVG ikon seti; dekoratif ikon aria-hidden.",
    terms: ["emoji"],
    test: html => /<(?:h[1-4]|button|a)\b[^>]*>[^<]{0,40}(?:\u{1F680}|\u{1F4A1}|\u2728|\u{1F525}|\u26A1|\u{1F3AF}|\u{1F4C8}|\u{1F31F}|\u2B50|\u{1F48E}|\u{1F6E1})/u.test(html)
  },
  {
    id: "cam-her-yerde",
    label: "Her yüzeyde cam/bulanıklık efekti",
    instead: "Saydamlığı yalnız gezinme veya ikincil yüzeyde kullan; metin alanlarında opak zemin.",
    terms: ["cam", "glass", "glassmorphism", "liquid", "liquid glass", "bulanik", "blur", "akiskan cam"],
    test: html => (html.match(/backdrop-filter\s*:\s*blur|\bbackdrop-blur(?:-\w+)?\b/gi) || []).length >= 4
  },
  {
    id: "varsayilan-tailwind",
    label: "Değiştirilmemiş varsayılan Tailwind paleti",
    instead: "tailwind.config veya CSS değişkenleriyle projeye özgü renk rolleri tanımla.",
    terms: ["tailwind varsayilan", "default tailwind"],
    test: html => /cdn\.tailwindcss\.com/i.test(html) && !/tailwind\.config\s*=/.test(html) &&
      new Set((html.match(/--[a-z0-9-]{2,32}\s*:/gi) || []).map(x => x.toLowerCase())).size < 3
  },
  {
    id: "yer-tutucu",
    label: "Yer tutucu metin ve adlar",
    instead: "Ürünün amacına uygun gerçekçi Türkçe içerik, ad ve sayılar.",
    terms: ["lorem ipsum", "yer tutucu", "placeholder"],
    test: html => /\blorem ipsum\b|\bjohn doe\b|\bjane doe\b|\bacme (?:inc|corp|co)\b|\byour (?:company|brand) name\b/i.test(stripCode(html))
  },
  {
    id: "kalip-baslik",
    label: "Kalıp pazarlama başlığı",
    instead: "Ürünün kime, ne kazandırdığını söyleyen somut başlık.",
    terms: [],
    test: html => /\bunlock the (?:power|potential)\b|\brevolutioni[sz]e (?:the way|your)\b|\belevate your\b|\bgeleceği bugün keşfet|\bsınırları zorlayın\b|\bdijital dönüşümün gücü/i.test(stripCode(html))
  }
];

function stripCode(html) {
  return String(html || "").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ");
}

function requested(prompt, terms) {
  const text = ` ${normalize(prompt)} `;
  return terms.some(term => text.includes(` ${normalize(term)} `));
}

// Döner: { checked, findings:[{id,label,instead}], skipped:[id] }. Bulgu yalnız uyarıdır.
export function auditOriginality(rawHtml, { prompt = "" } = {}) {
  const html = String(rawHtml || "").replace(/<!--[\s\S]*?-->/g, "");
  const findings = [], skipped = [];
  for (const pattern of SLOP_PATTERNS) {
    if (requested(prompt, pattern.terms)) { skipped.push(pattern.id); continue; }
    if (pattern.test(html)) findings.push({ id: pattern.id, label: pattern.label, instead: pattern.instead });
  }
  return { checked: SLOP_PATTERNS.length - skipped.length, findings, skipped };
}
