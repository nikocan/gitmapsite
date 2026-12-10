import { readFileSync } from "node:fs";

export const normalize = text => String(text ?? "").toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").replaceAll("ı", "i").replace(/[^a-z0-9]+/g, " ").trim();
export const DESIGN_PACKAGE = "design-intelligence";
export const hasDesignIntent = value => /\b(?:ui ux|ux ui|ui tasarimi|ux tasarimi|arayuz(?:u|un)? (?:tasarim\w*|gelistir\w*|iyilestir\w*|yenile\w*)|kullanici deneyimi|tasarim dili|gorsel hiyerarsi|mobil uyum|erisebilirlik|tipografi|responsive|accessibility|design review)\b/.test(normalize(value));

const { groups } = JSON.parse(readFileSync(new URL("../catalog/sector-taxonomy.json", import.meta.url), "utf8"));
const sectorNames = new Map(groups.flatMap(group => group.sectors.map(({ id, name }) => [id, name])));

const styles = [
  { id: "cinematic", name: "Cinematic Experience", terms: ["sinematik", "cinematic", "cinematic experience", "scrollytelling"],
    guidance: "Görsel anlatıyı sahnelere böl. Ana metin ve eylem ilk karede okunabilsin. Hareket azaltıldığında aynı içeriği sabit karelerle göster." },
  { id: "liquid", name: "Liquid Experience", terms: ["liquid experience", "liquid glass", "glassmorphism", "cam efekti", "cam yüzey", "akışkan cam"],
    guidance: "Saydamlığı gezinme veya ikincil yüzeylerle sınırla. Metin ve formlarda kontrastlı düz yüzey, bulanıklaştırma yoksa opak zemin kullan." },
  { id: "editorial", name: "Editorial Luxury", terms: ["editorial luxury", "lüks editoryal", "editoryal", "editorial"],
    guidance: "Büyük başlıklar, belirgin tipografi hiyerarşisi, geniş boşluk ve amaca uygun özgün fotoğraflarla içerik sırası kur." },
  { id: "creative", name: "Creative Playground", terms: ["creative playground", "oyuncu tasarım", "eğlenceli tasarım", "playful"],
    guidance: "Canlı vurguları ve illüstrasyonları etkileşim geri bildirimi için kullan. Durumları yazı veya simgeyle de anlat." },
  { id: "business", name: "Intelligent Business", terms: ["intelligent business", "kurumsal tasarım", "business dashboard", "bento grid"],
    guidance: "Önce ana görevi, sonra istisnaları ve ayrıntıları göster. Sayıları hizala, veri durumlarını etiketle ve yoğun tabloları küçük ekranda yeniden düzenle." },
  { id: "spatial", name: "Spatial Future", terms: ["spatial future", "spatial computing", "mekansal", "holografik", "holographic", "webgl", "3d sahne"],
    guidance: "Derinliği içeriği gruplamak için kullan. Gezinme klavye ile çalışsın ve sahne yüklenmediğinde aynı bilgiye düz görünümden ulaşılabilsin." }
];

const sectors = [
  { id: 4, terms: ["crm", "erp", "saas", "kurumsal yazılım"], style: "business",
    site: ["ürün faydaları", "örnek iş akışı", "demo çağrısı"], app: ["ölçüm özeti", "filtrelenebilir kayıt listesi", "kayıt ayrıntısı"] },
  { id: 21, terms: ["klinik", "hastane", "poliklinik", "clinic", "hospital"], style: "business",
    site: ["hizmetler ve uzmanlar", "ziyaret bilgileri", "randevu bağlantısı"], app: ["birim ve uzman seçimi", "uygun saatler", "randevu durumu"] },
  { id: 61, terms: ["e-ticaret", "ecommerce", "online mağaza", "pazaryeri", "marketplace"], style: "editorial",
    site: ["kategori gezinmesi", "ürün vitrini", "ürün ayrıntısı"], app: ["arama ve filtreler", "ürün ayrıntısı", "sepet özeti"] },
  { id: 74, terms: ["emlak", "gayrimenkul", "real estate"], style: "editorial",
    site: ["öne çıkan ilanlar", "konum ve özellikler", "ziyaret bağlantısı"], app: ["ilan filtreleri", "ilan ayrıntısı", "ziyaret durumu"] },
  { id: 76, terms: ["lojistik", "sevkiyat", "kargo takibi", "logistics"], style: "business",
    site: ["hizmet kapsamı", "teslimat bölgeleri", "takip bağlantısı"], app: ["sevkiyat listesi", "durum zaman çizelgesi", "istisna görünümü"] },
  { id: 89, terms: ["etkinlik", "festival", "konferans", "event website"], style: "cinematic",
    site: ["tarih ve mekân", "program", "katılım bağlantısı"], app: ["günlere göre program", "oturum ayrıntısı", "katılım durumu"] },
  { id: 93, terms: ["edtech", "çevrimiçi kurs", "online kurs", "online course", "öğrenme platformu"], style: "creative",
    site: ["kurs kataloğu", "öğrenme çıktıları", "örnek ders"], app: ["ders akışı", "ilerleme durumu", "kaldığın yerden devam"] },
  { id: 94, terms: ["otel", "otelcilik", "konaklama", "hotel", "boutique hotel"], style: "editorial",
    site: ["oda galerisi", "konum ve olanaklar", "müsaitlik çağrısı"], app: ["tarih seçimi", "oda ve fiyat karşılaştırması", "rezervasyon özeti"] },
  { id: 96, terms: ["restoran", "kafe", "restaurant", "cafe"], style: "editorial",
    site: ["menü", "çalışma saatleri ve konum", "rezervasyon bağlantısı"], app: ["menü kategorileri", "seçim özeti", "rezervasyon veya sipariş durumu"] }
];

function rankedMatch(text, entries, { style = false, negated = false } = {}) {
  const source = ` ${text} `;
  let best, weight = 0, last = -1;
  for (const entry of entries) {
    for (const term of entry.terms) {
      const phrase = normalize(term);
      const index = source.lastIndexOf(` ${phrase} `);
      if (index < 0) continue;
      const before = source.slice(0, index).trimEnd();
      const after = source.slice(index + phrase.length + 2);
      const rejected = /\b(?:no|without|avoid|instead of)$/.test(before) ||
        /^(?:(?:experience|tasarim(?:i)?|stil(?:i)?|gorunum(?:u)?) )?(?:yerine|olmasin|istemiyorum|kullanma|kullanmayin)\b/.test(after);
      if (style && rejected !== negated) continue;
      if (style ? index > last || (index === last && phrase.length > weight) : phrase.length > weight || (phrase.length === weight && index > last)) {
        best = entry;
        weight = phrase.length;
        last = index;
      }
    }
  }
  return best;
}

export const requestedDesignStyle = text => rankedMatch(text, styles, { style: true });
export const hasDesignSector = text => Boolean(rankedMatch(text, sectors));
const kinds = [
  { id: "mobile", terms: ["mobil uygulama", "mobile app", "ios uygulaması", "android uygulaması", "react native", "flutter"] },
  { id: "business", terms: ["crm", "erp", "dashboard", "yönetim paneli", "işletme uygulaması"] },
  { id: "site", terms: ["web sitesi", "website", "landing page", "tanıtım sitesi", "portfolyo"] },
  { id: "game", terms: ["oyun", "game"] }
];

function outputKind(kind, prompt, goal) {
  if (kind === "site" || kind === "game") return kind;
  const inferred = rankedMatch(prompt, kinds) ?? rankedMatch(goal, kinds);
  if (kind === "app" && !["mobile", "business"].includes(inferred?.id)) return "app";
  return inferred?.id ?? "app";
}

const technologyCatalog = {
  "browser-css": { name: "CSS ve yerleşik tarayıcı API’leri", guidance: "CSS Grid/Flexbox, uyarlanabilir medya ve prefers-reduced-motion kullan. Etkileşim gerekiyorsa yerleşik tarayıcı API’lerinden yararlan." },
  "project-stack": { name: "Projenin mevcut araçları", guidance: "İlgili uygulamanın mevcut bileşenlerini ve yerleşim araçlarını doğrula ve yeniden kullan." },
  "react-native": { name: "React Native", guidance: "Yerel View, Text, Pressable ve StyleSheet yapılarını kullan. Hareket ve ekran okuyucu tercihlerini AccessibilityInfo ile ele al." },
  motion: { name: "Motion", guidance: "Mevcut Motion API’siyle kısa durum geçişleri kur ve hareket azaltma tercihini uygula." },
  "framer-motion": { name: "Framer Motion", guidance: "Mevcut Framer Motion API’siyle kısa geçişler kur ve hareket azaltma tercihini uygula." },
  gsap: { name: "GSAP", guidance: "Sahne dizisini mevcut GSAP zaman çizelgesiyle kur. Hareketi azaltanlar için sabit akış sağla." },
  three: { name: "Three.js", guidance: "Mevcut Three.js sahnesini isteğe bağlı yükle. Klavyeyle kullanılabilen düz içerik ve WebGL yoksa yedek görünüm sağla." }
};

function chooseTechnology({ output, style, target, manifest }) {
  if (output === "standalone-html") return "browser-css";
  const dependencies = { ...manifest?.dependencies, ...manifest?.devDependencies };
  const has = id => Object.hasOwn(dependencies, id) && typeof dependencies[id] === "string" && dependencies[id].trim() !== "";
  if (has("react-native")) return "react-native";
  if (style === "spatial" && has("three")) return "three";
  if (style === "cinematic" && has("gsap")) return "gsap";
  if (["liquid", "creative", "cinematic"].includes(style) && (has("react") || has("next"))) {
    if (has("motion")) return "motion";
    if (has("framer-motion")) return "framer-motion";
  }
  return target === "site" ? "browser-css" : "project-stack";
}

const componentsByKind = {
  site: ["başlık ve ana eylem", "içerik bölümleri", "erişilebilir gezinme"],
  mobile: ["tek elle erişilebilir ana eylem", "durum görünümü", "erişilebilir gezinme"],
  business: ["ölçüm özeti", "filtrelenebilir kayıt listesi", "kayıt ayrıntısı"],
  app: ["ana görev görünümü", "liste ve ayrıntı", "yükleme, boş ve hata durumları"],
  game: ["oyun sahnesi", "oyun durumu göstergesi", "duraklat ve yeniden başlat denetimleri"]
};

export function recommendDesign({ prompt, goal, kind, output, manifest, existing, explicitStyle, visualReference = false }) {
  const preserve = !!existing && !explicitStyle;
  if (preserve && !hasDesignIntent(prompt)) return null;
  const useReference = visualReference && !existing && !explicitStyle;
  const target = outputKind(kind, prompt, goal);
  const sector = target === "game" ? null : rankedMatch(prompt, sectors) ?? rankedMatch(goal, sectors);
  const fallbackStyle = (existing ? null : requestedDesignStyle(goal)) ??
    styles.find(item => item.id === (sector?.style ?? { site: "editorial", mobile: "liquid", game: "creative" }[target] ?? "business"));
  const rejectedStyle = rankedMatch(prompt, styles, { style: true, negated: true });
  const neutral = { id: "neutral", name: "Sade görsel yön", guidance: "İçerik ve ana eylemi okunaklı tipografi, belirgin hiyerarşi ve düzenli boşlukla öne çıkar." };
  const simple = /\b(?:minimalist|minimal tasarim|sade tasarim|sade gorunum)\b/.test(prompt);
  const adaptive = preserve
    ? { id: "preserve", name: "Mevcut tasarım dili", guidance: "Mevcut bileşenler, yazı, renk ve içerik düzenine dayan. Kullanıcının istediği yerleşim ve etkileşim sorunlarını hedefle." }
    : { id: "reference", name: "Görsel referanstan özgün tasarım", guidance: "Referansın kompozisyonunu ve tipografi hiyerarşisini yorumla. Kullanıcının ürün amacı ve özgün içeriğiyle yeni ekranlar tasarla." };
  const style = explicitStyle ?? (preserve || useReference ? adaptive : simple || rejectedStyle?.id === fallbackStyle.id ? neutral : fallbackStyle);
  const technologyId = chooseTechnology({ output, style: style.id, target, manifest });
  const technology = technologyCatalog[technologyId];
  const components = existing ? [] : sector?.[target === "site" ? "site" : "app"] ?? componentsByKind[target];
  const template = !existing && !useReference && sector ? `${sector.id}-${target === "site" ? "web" : target === "business" ? "premium" : "mobile"}` : null;
  const plan = { target, style: { id: style.id, name: style.name }, technology: { id: technologyId, name: technology.name },
    sector: sector ? { id: sector.id, name: sectorNames.get(sector.id) } : null, template, components: [...components] };
  const text = [
    "\nTasarım önerisi (son istek, kayıtlı proje tercihi ve seçili şablon önceliklidir).",
    `${style.name}. ${style.guidance}`,
    sector && `Sektör örneği ${plan.sector.name}${template ? ` (${template})` : ""}.`,
    components.length && `Ürün kapsamıyla örtüşen bileşenler. ${components.join(", ")}.`,
    existing && "Öneriyi yalnız istenen değişikliğe uygula ve mevcut tasarımın diğer bölümlerini koru.",
    `${technology.name}. ${technology.guidance} Mevcut sürüm ve lisansı doğrula. Uzmanlık önerisi yeni bağımlılık ekleme yetkisi vermez.`,
    "Klavye odağını, metin kontrastını, küçük ekranda taşmayı ve hareket azaltma tercihini doğrula.\n"
  ].filter(Boolean).join("\n");
  return { plan, text };
}
