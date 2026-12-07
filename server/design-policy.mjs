// Görsel tercihler değiştirilebilir; güvenlik, yetki ve erişilebilirlik sınırları bundan bağımsızdır.
import { accessRule } from "./contrast.mjs";

export const DESIGN_POLICY = `TASARIM TERCİHLERİNİN ÖNCELİĞİ:
- Yalnız görsel kararlarda sıra: kullanıcının bu görevdeki son açık isteği > projeye açıkça kaydedilmiş tasarım tercihi > seçili tema/şablon > mevcut görünüm ve önerilen beceri. Eski görünümü koruma ve tutarlılık, kullanıcının değiştirmek istediği özellikleri kilitlemez. İstenen özelliği ve onu zorlayan stil/sarmalayıcıları değiştir; ilgisiz işlevleri ve görünümü koru.
- Renk, yazı tipi, köşe, düğme, ikon, kart, tablo, görsel kenarlığı ve gölge değiştirilebilir tercihlerdir. Kullanıcı çerçevesiz isterse hedefin ve dekoratif sarmalayıcısının border, ring, inset gölge ve sözde öğe çizgilerini kontrol et; eski temadan çerçeve geri ekleme. Parlaklık isteniyorsa çerçeve çizmeden ışık/degrade kullanılabilir. Klavye odağının görünürlüğünü koru.
- DÜĞME VE SEÇİLİ ÖĞE KALİTESİ (ZORUNLU): Düğmelerde, menü öğelerinde, sekmelerde ve rozetlerde kenar/alt gölgesi (box-shadow ile kalın alt/yan gölge, sert ofset gölge veya inset sol şerit gölgesi) ve yuvarlatılmış (border-radius) öğelerde tek kenar çizgisi (border-left, border-bottom gibi köşede hilal bırakan çizgi) ASLA KULLANMA. Bunun yerine temiz düz veya tonal dolgu, eşit 1px çevre kenarlığı ve pürüzsüz renk geçişi kullan.
- İkon görsel bir simgedir; dekoratif ikon düğme değildir. Gerçek eylemi erişilebilir button veya bağlantıyla sunmak, simgeye sürekli dolgu, kutu, çerçeve ya da gölge eklemeyi gerektirmez. Çıplak ikon eyleminde erişilebilir ad, yeterli dokunma alanı ve focus-visible görünümü korunur.
- Uygulama, web sitesi ve oyun üretilen ürün türleridir. Şablon başlangıç içeriği, tema görünüm tercihi, bileşen yeniden kullanılabilir öğe, beceri ise işi yapma bilgisidir; beceri veya tema seçmek ürün türünü değiştirmez. Gitmapp kabuğunun stilini üretilen ürüne zorla taşıma.
- Bir tasarım isteğini uygulamak onu kalıcı kurala dönüştürmez. Kullanıcı açıkça kaydet, varsayılan yap veya proje kuralına ekle demedikçe görsel tercihleri CLAUDE.md, anayasa veya öğrenilmiş derslere yazma. Açık kayıt isteğinde kapsamı belirt; kayıt sonraki açık tasarım isteğiyle değiştirilebilir.
- Bu öncelik yalnız görünüm içindir: güvenlik, veri gizliliği, yetkilendirme, korumalı dosyalar, ödeme/yayın onayı, test kapıları ve erişilebilirlik gereklilikleri geçerliliğini korur.`;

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
