// Antigravity Ajan Motoru: Antigravity model davranış profilleri (Gemini 4 Carbon / Pro / Flash + Claude Code),
// istemden 100 sektör + 70+ yazılım/tasarım becerisi + 8 oyun arketipi algılama ve 3'lü Denetmen (Supervisor) hattı.
// CLAUDE.md uyumu: yalnız node: modülleri, görsel öncelikte son açık kullanıcı isteği en üsttedir;
// yürütme kipleri (Onaylı / Otomatik / Turbo) para, ödeme, hesap, veritabanı ve canlı yayın insan onayını aşmaz.
import { readFileSync } from "node:fs";
import { ALL_SKILLS, HUNT_TERMS, ANTIGRAVITY_FLOW_ID } from "./skills-catalog.mjs";
import { detectLeakedCode, inspectScripts, scriptErrors } from "./quality.mjs";
import { hasDesignIntent } from "./design-intelligence.mjs";

export const normalizeTr = (value) =>
  String(value ?? "")
    .toLocaleLowerCase("tr")
    .replaceAll("ı", "i")
    .replaceAll("ğ", "g")
    .replaceAll("ü", "u")
    .replaceAll("ş", "s")
    .replaceAll("ö", "o")
    .replaceAll("ç", "c")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const taxonomy = JSON.parse(readFileSync(new URL("../catalog/sector-taxonomy.json", import.meta.url), "utf8"));
const TAXONOMY_SECTORS = taxonomy.groups.flatMap((group) =>
  group.sectors.map((sector) => {
    const phrase = normalizeTr(sector.name);
    const stop = STOP_WORDS();
    const nameTokens = [...new Set(phrase.split(" ").filter((w) => w.length >= 4 && !stop.has(w)))];
    const rawTokens = [sector.name, ...(sector.specialties || [])].map(normalizeTr).join(" ");
    const tokens = [...new Set(rawTokens.split(" ").filter((w) => w.length >= 4 && !stop.has(w)))];
    return {
      id: sector.id,
      groupId: group.id,
      groupName: group.name,
      name: sector.name,
      specialties: sector.specialties || [],
      phrase,
      nameTokens,
      specialtyPhrases: (sector.specialties || []).map(normalizeTr).filter((p) => p.length >= 5),
      tokens,
    };
  })
);

function STOP_WORDS() {
  return new Set([
    "icin", "veya", "olan", "gibi", "daha", "yeni", "uygulama", "uygulamasi", "sitesi", "sistemi",
    "sistemleri", "hizmetleri", "yonetimi", "yonetim", "platformu", "yazilim", "yazilimlari",
    "kurumsal", "dijital", "ozel", "genel", "temel", "modern", "profesyonel", "yap", "olustur",
    "tasarla", "gelistir", "sayfa", "ekran", "panel", "paneli", "portal", "portali", "teknolojileri"
  ]);
}

export const EXECUTION_POLICIES = Object.freeze({
  approved: {
    id: "approved",
    label: "Onaylı",
    badge: "✓ Onaylı",
    autoSkills: true,
    autoHeal: true,
    skipPlanGate: false,
    summary: "Büyük yeni işlerde plan onayı ister; para, hesap ve yayın işlemleri her zaman insan onaylıdır.",
  },
  auto: {
    id: "auto",
    label: "Otomatik",
    badge: "⚡ Otomatik",
    autoSkills: true,
    autoHeal: true,
    skipPlanGate: false,
    summary: "İsteme göre becerileri ve tasarımı bağlar; denetmen güvenli yapısal eksikleri onarır.",
  },
  turbo: {
    id: "turbo",
    label: "Turbo",
    badge: "🛡 Turbo",
    autoSkills: true,
    autoHeal: true,
    skipPlanGate: true,
    summary: "Antigravity uçtan uca iş bitirme kipi: beceri, düşünme düzeyi ve 3 denetmenle doğrudan tam ürün üretir; ödeme ve canlı yayın yine insan onayındadır.",
  },
});

export function normalizeExecutionPolicy(value) {
  const key = String(value || "").trim().toLowerCase();
  return Object.hasOwn(EXECUTION_POLICIES, key) ? key : "auto";
}

export const ANTIGRAVITY_PROFILES = Object.freeze([
  {
    id: "antigravity/neon-orchestrator",
    name: "Antigravity",
    shortName: "Antigravity",
    engine: "Antigravity",
    badge: "Otomatik · Neon & Carbon",
    isDefault: true,
    orchestrated: true,
    family: "gemini",
    tier: "dengeli",
    defaultEffort: "high",
    speedHint: "Otomatik · Neon + Hydrogen",
    efforts: ["default", "low", "medium", "high", "xhigh", "max"],
    capabilities: ["Uygulama Geliştirici", "Web Sitesi Geliştirici", "Oyun Geliştirici"],
    specialty: "İşi anlar: uygulama, tasarım, mimari ve oyunları Gemini 4 Neon ile kurar; sohbet ve küçük yamaları Hydrogen ile hızla tamamlar",
    plannerProfile: "antigravity/gemini-4-neon",
    executorProfile: "antigravity/gemini-4-hydrogen",
    matchers: [
      /gemini-4-neon/i,
      /gemini-[34].*pro/i,
      /gemini-2\.5-pro/i,
      /gemini-[234].*flash/i,
      /claude-sonnet-4\.[56]|claude-sonnet-5/i,
      /claude-opus/i,
      /gpt-5\.5|gpt-5\.4/i,
      /gpt-5|gpt-4\.1/i,
    ],
    behavior: `ANTIGRAVITY OTONOM MÜHENDİSLİK DİSİPLİNİ (PLANLA → UYGULA → DOĞRULA):
- Çerçevesiz Modern Arayüz & Tipografi: Ağır kutu-içinde-kutu çerçeveler ve kalın yan çizgiler yerine temiz tonal yüzey katmanları, ince 1px ayırıcılar, karakterli Google Fonts başlık/gövde eşleşmesi, akışkan clamp() tipografi ve sayılarda tabular-nums kullan.
- Hızlı Uygulamaya Dönüşüm: Görsel açıdan tatmin edici, ilk açılışta gerçekçi Türkçe verilerle dolu, her düğmesi/filtresi/formu çalışan uçtan uca uygulama veya editoryal site teslim et.
- Antigravity Akıl Yürütme: Kodu yazmadan önce veri modelini, ekran geçişlerini ve boş/hata uç durumlarını netleştir; yarım TODO, kırık görsel veya konsol hatası bırakma.`,
  },
  {
    id: "antigravity/gemini-4-carbon",
    name: "Gemini 4 Carbon",
    shortName: "Gemini 4 Carbon",
    badge: "Antigravity",
    family: "gemini",
    tier: "guclu",
    defaultEffort: "high",
    speedHint: "~75 tok/sn · Derin Mimari",
    efforts: ["default", "low", "medium", "high", "xhigh", "max"],
    specialty: "Derin mimari planlama, 100 sektör iş mantığı, üst düzey Web UI/UX ve 60fps oyun motoru",
    matchers: [
      /gemini-4-carbon/i,
      /gemini-[34].*pro/i,
      /gemini-2\.5-pro/i,
      /claude-opus/i,
      /gpt-6\.2-sol/i,
      /claude-sonnet/i,
      /gpt-5/i,
    ],
    behavior: `ANTIGRAVITY GEMINI 4 CARBON DAVRANIŞ DİSİPLİNİ:
- Derin Mimari Sentez: Kodu yazmadan önce veri şemasını, ekranlar arası durum makinesini (state machine), etkileşim akışlarını ve boş/hata/doğrulama uç durumlarını eksiksiz kurgula.
- Uçtan Uca İş Bitirme: Yarım fonksiyon, yer tutucu (TODO), çalışmayan sahte düğme veya boş sekme bırakma; her eylem gerçek durum değişikliği ve görsel geri bildirim üretsin.
- Tasarım Mükemmeliyeti: Ürünün birincil amacına hizmet eden sade, sezgisel bilgi hiyerarşisi, uyumlu HSL renk paleti ve okunaklı tipografi kur.`,
  },
  {
    id: "antigravity/gemini-4-neon",
    name: "Gemini 4 Neon",
    shortName: "Gemini 4 Neon",
    badge: "Antigravity · Tasarım",
    family: "gemini",
    tier: "guclu",
    defaultEffort: "high",
    speedHint: "~90 tok/sn · Ödüllü Web & 3B",
    efforts: ["default", "low", "medium", "high", "xhigh", "max"],
    specialty: "Awwwards ödüllü editoryal web tasarımı, Anti-AI-Slop tipografi, kinetik scroll/UI hareketi ve 3B Canvas/WebGL sahneleri",
    matchers: [
      /gemini-4-neon/i,
      /gemini-[34].*pro/i,
      /gemini-2\.5-pro/i,
      /gemini-2\.5-flash/i,
      /claude-sonnet-4\.[56]|claude-sonnet-5/i,
      /claude-opus/i,
      /gpt-5\.5/i,
      /gpt-5\.4(?!-mini)/i,
      /gpt-5(?!-mini)/i,
      /gpt-4\.1(?!-mini)/i,
    ],
    behavior: `ANTIGRAVITY GEMINI 4 NEON ÖDÜLLÜ TASARIM DİSİPLİNİ:
- Anti-AI-Slop & DESIGN.md: Sıradan mor gradyanları ve tekdüze 3 kart şablonunu asla kullanma; :root altında özgün 60-30-10 HSL tasarım tokenları ve clamp() editoryal tipografi ölçeği kur.
- Kinetik Koreografi & 3B Sahne: Akıcı kademeli belirmeler, işaretçi/scroll duyarlı mikro-etkileşimler, gerekiyorsa 60fps duyarlı Canvas/3B perspektif sahnesi ve @media (prefers-reduced-motion: reduce) uyumu üret.
- Awwwards /jüri Tamlığı: Tasarım (%40), Kullanılabilirlik (%30), Yaratıcılık (%20) ve İçerik/SEO (%10) kriterlerinde 9.0+ puan alacak eksiksiz gezinme, vaka derinliği, iletişim ve SEO meta etiketleri teslim et.`,
  },
  {
    id: "antigravity/gemini-4-pro",
    name: "Gemini 4 Pro",
    shortName: "Gemini 4 Pro",
    badge: "Antigravity",
    family: "gemini",
    tier: "dengeli",
    defaultEffort: "medium",
    speedHint: "~95 tok/sn · Dengeli",
    efforts: ["default", "low", "medium", "high"],
    specialty: "Çoklu ortam (çizim/görsel), zengin sektör uygulamaları, kurumsal web tasarımı ve şema doğrulama",
    matchers: [
      /gemini-4-pro/i,
      /gemini-[34](?!.*flash)/i,
      /gemini-2\.5-pro/i,
      /claude-sonnet/i,
      /gpt-5(?!.*(mini|nano))/i,
    ],
    behavior: `ANTIGRAVITY GEMINI 4 PRO DAVRANIŞ DİSİPLİNİ:
- Çoklu Ortam ve Sektör Uyumu: İstemdeki sektör iş kurallarını, veri doğrulamalarını ve varsa referans görsel/eskiz oranlarını tutarlı bir tasarım sistemiyle birleştir.
- Eksiksiz Akış: Liste, filtre/arama, detay, ekleme/düzenleme ve özet göstergelerini gerçekçi Türkçe başlangıç verileriyle çalışır teslim et.`,
  },
  {
    id: "antigravity/gemini-4-flash",
    name: "Gemini 4 Flash",
    shortName: "Gemini 4 Flash",
    badge: "Antigravity",
    family: "gemini",
    tier: "hizli",
    defaultEffort: "low",
    speedHint: "~125 tok/sn · Hızlı",
    efforts: ["default", "low", "medium", "high"],
    specialty: "Hızlı UI/UX iterasyonu, düşük gecikmeli önizleme düzenleme ve anlık bileşen prototipleme",
    matchers: [
      /gemini-4-flash/i,
      /gemini-4-helium/i,
      /gemini-[34].*flash/i,
      /gemini-2\.5-flash/i,
      /claude-haiku/i,
      /gpt-5-mini/i,
      /deepseek-chat/i,
    ],
    behavior: `ANTIGRAVITY GEMINI 4 FLASH DAVRANIŞ DİSİPLİNİ:
- Hızlı ve Odaklı Uygulama: İstenen UI/UX veya işlev değişikliğini gereksiz karmaşıklık eklemeden, temiz duyarlı CSS ve hızlı etkileşimlerle doğrudan tamamla.`,
  },
  {
    id: "antigravity/gemini-4-hydrogen",
    name: "Gemini 4 Hydrogen",
    shortName: "Gemini 4 Hydrogen",
    badge: "Antigravity · Ultra Hız",
    family: "gemini",
    tier: "hizli",
    defaultEffort: "low",
    speedHint: "~150 tok/sn · Anlık Cila",
    efforts: ["default", "low", "medium", "high"],
    specialty: "Impeccable tarzı seçili bölüm cilalama, öncesi/sonrası görsel iyileştirme ve ultra hızlı akış",
    matchers: [
      /gemini-4-hydrogen/i,
      /gemini-4-helium/i,
      /gemini-[34].*flash/i,
      /gemini-2\.5-flash/i,
      /claude-haiku/i,
      /gpt-5\.4-mini/i,
      /gpt-4\.1-mini/i,
      /gpt-5-mini/i,
    ],
    behavior: `ANTIGRAVITY GEMINI 4 HYDROGEN HIZLI TAM YIĞIN YÜRÜTME DİSİPLİNİ:
- Göreve Göre Yürütme: İstek yeni uygulama, backend/CRUD katmanı, alan dönüşümü veya oyun ise önce çalışan veri modelini (window.GitmappDB.collection + localStorage yedeği), tüm formları/ekranları ve iş mantığını eksiksiz uygula; eski ilgisiz marka/içeriği taşıma.
- Seçili Bölüm Cilalama (Impeccable): İstek yalnızca görsel düzenleme veya seçili bölüm iyileştirmesi ise mevcut çalışan işlevleri bozmadan yalnızca hedef bölümün tipografisini, hizalamasını, kontrastını ve mikro-hareketini parlat.`,
  },
  {
    id: "antigravity/claude-code-sonnet",
    name: "Claude Code Sonnet",
    shortName: "Claude Code",
    badge: "Claude Code",
    family: "claude",
    tier: "dengeli",
    defaultEffort: "high",
    speedHint: "~88 tok/sn · Cerrahi Yama",
    efforts: ["default", "low", "medium", "high"],
    specialty: "Claude Code esnekliğinde cerrahi kod yaması, temiz durum mimarisi ve sıfır regresyon",
    matchers: [
      /claude-sonnet-4\.[56]|claude-sonnet-5/i,
      /claude-sonnet/i,
      /claude/i,
      /gpt-5/i,
      /gemini-2\.5-pro/i,
    ],
    behavior: `CLAUDE CODE MÜHENDİSLİK DİSİPLİNİ:
- Cerrahi Kesinlik: Mevcut projede yalnızca kapsam dahilindeki bileşenleri değiştir; çalışan işlevleri, verileri ve ilgisiz stilleri bozma.
- Temiz Durum ve Doğrulama: Saf hesaplama fonksiyonlarını ve tekil state deposunu koru; sınır değerlerini ve hata durumlarını doğrula.`,
  },
]);

const PROFILE_MAP = new Map(ANTIGRAVITY_PROFILES.map((p) => [p.id.toLowerCase(), p]));

export function isAntigravityProfileId(modelId) {
  return /^antigravity\//i.test(String(modelId || "").trim());
}

export function getAntigravityProfile(modelId) {
  return PROFILE_MAP.get(String(modelId || "").trim().toLowerCase()) || null;
}

export function resolveAntigravityModel(requestedId, availableIds = [], envOverrides = {}) {
  const raw = String(requestedId || "").trim();
  if (!isAntigravityProfileId(raw)) return null;
  const profile = getAntigravityProfile(raw);
  if (!profile) return { unknownProfile: true, requestedProfile: raw };
  const ids = Array.isArray(availableIds) ? availableIds.filter(Boolean) : [];
  if (!ids.length) return { profile, resolvedModel: null, defaultEffort: profile.defaultEffort };

  const envKey = "ANTIGRAVITY_" + profile.id.split("/")[1].replace(/[^a-z0-9]/gi, "_").toUpperCase() + "_MODEL";
  const override = envOverrides[envKey];
  let resolved = override ? ids.find((id) => id === override || id.toLowerCase().endsWith("/" + String(override).toLowerCase())) : null;

  if (!resolved) {
    resolved = ids.find((id) => id.toLowerCase() === profile.id.toLowerCase()) || null;
  }
  if (!resolved) {
    for (const matcher of profile.matchers) {
      const candidates = ids.filter((id) => matcher.test(id));
      if (candidates.length) {
        const nonLite = candidates.filter((id) => !/(?:^|[-_/])(lite|nano)(?:[-_/.]|$)/i.test(id));
        const qualityPool = nonLite.length ? nonLite : candidates;
        const stable = qualityPool.filter((id) => !/(?:preview|exp)/i.test(id));
        const stablePool = stable.length ? stable : qualityPool;
        const direct = stablePool.filter((id) => !id.includes("/"));
        const pool = direct.length ? direct : stablePool;
        resolved = pool[pool.length - 1];
        break;
      }
    }
  }
  if (!resolved) resolved = ids[0];
  return { profile, resolvedModel: resolved, defaultEffort: profile.defaultEffort };
}

export function buildAntigravityCatalog(platformModels = [], tierCredits = { hizli: 1, dengeli: 3, guclu: 8 }, envOverrides = {}) {
  const ids = platformModels.map((m) => (typeof m === "string" ? m : m?.id)).filter(Boolean);
  const byId = new Map(platformModels.filter((m) => m && typeof m === "object").map((m) => [m.id, m]));
  return ANTIGRAVITY_PROFILES.map((profile) => {
    const res = resolveAntigravityModel(profile.id, ids, envOverrides);
    const plannerRes = profile.orchestrated && profile.plannerProfile
      ? resolveAntigravityModel(profile.plannerProfile, ids, envOverrides)
      : null;
    const executorRes = profile.orchestrated && profile.executorProfile
      ? resolveAntigravityModel(profile.executorProfile, ids, envOverrides)
      : null;
    const upstream = res?.resolvedModel ? byId.get(res.resolvedModel) : null;
    const effectiveTier = profile.orchestrated ? profile.tier : (upstream?.tier || profile.tier);
    const credits = profile.orchestrated
      ? (tierCredits[profile.tier] ?? 3)
      : (upstream?.credits ?? tierCredits[effectiveTier] ?? 3);
    return {
      id: profile.id,
      name: profile.name,
      shortName: profile.shortName,
      engine: profile.engine || "Antigravity",
      badge: profile.badge,
      isDefault: Boolean(profile.isDefault),
      orchestrated: Boolean(profile.orchestrated),
      ...(profile.capabilities ? { capabilities: [...profile.capabilities] } : {}),
      family: profile.family,
      tier: effectiveTier,
      credits,
      defaultEffort: profile.defaultEffort,
      speedHint: profile.speedHint || "",
      efforts: [...profile.efforts],
      specialty: profile.specialty,
      resolvedModel: res?.resolvedModel || null,
      ...(profile.orchestrated ? {
        plannerModel: plannerRes?.resolvedModel || res?.resolvedModel || null,
        executorModel: executorRes?.resolvedModel || res?.resolvedModel || null,
      } : {}),
      available: Boolean(res?.resolvedModel),
    };
  });
}

// ---------- UI/UX, Web Tasarım ve Oyun Motoru Arketipleri ----------
export const UI_UX_ARCHETYPES = Object.freeze([
  {
    id: "ux-editorial-luxury",
    name: "Editoryal ve Prestijli Web Deneyimi",
    terms: ["mimarlik", "mimari", "otel", "butik", "luks", "moda", "aki", "mucevher", "sanat", "galeri", "portfolyo", "tasarim ofisi", "mobilya", "dekorasyon", "editorial", "luxury", "restoran", "fine dining", "emlak", "gayrimenkul"],
    guidance: "Rafine tipografi hiyerarşisi (karakterli başlık + okunaklı gövde yazı tipi), dengeli negatif boşluk, sıcak taş/krem veya derin antrasit HSL paleti, tam genişlikli sahne bölümleri ve zarif hover geçişleri kullan.",
  },
  {
    id: "ux-linear-saas",
    name: "Modern SaaS ve Mühendislik Hassasiyeti",
    terms: ["saas", "yapay zeka", "ai", "developer", "yazilim", "bulut", "siber", "analitik", "api", "otomasyon", "ajan", "platform", "crm", "proje", "startup", "fintech"],
    guidance: "1px ince kenarlıklar, katmanlı yüzey derinliği, hizalı monospaced metrikler, klavye kısayolu hissi veren hızlı sekme/filtre kontrolleri ve net tek birincil aksiyon hiyerarşisi kur.",
  },
  {
    id: "ux-data-enterprise",
    name: "Kurumsal Operasyon ve Veri Berraklığı",
    terms: ["erp", "muhasebe", "fatura", "stok", "depo", "ik", "bordro", "lojistik", "filo", "satin alma", "tedarik", "denetim", "hukuk", "sigorta", "banka", "portfoy"],
    guidance: "Modül başına ayrı sayfa (#/musteriler, #/siparisler, #/stok gibi) kur; açılış ekranı pazarlama vitrini değil, backend verisinden hesaplanan özetlerle çalışan bir pano olsun. Gelişmiş arama/çoklu durum filtresi, sıralanabilir ve sağa hizalı sayısal tablolar, kayıt detay sayfası (#/modul/:id) ve satır içi doğrulamalı iki sütunlu formlar kur.",
  },
  {
    id: "ux-trust-clinical",
    name: "Güven Odaklı Sağlık ve Danışmanlık Arayüzü",
    terms: ["klinik", "hastane", "dis", "doktor", "saglik", "veteriner", "diyetisyen", "psikolog", "laboratuvar", "eczane", "evde bakim", "medikal", "randevu", "hamile", "hamilelik", "gebelik", "anne", "bebek", "trimester", "tekme", "kasilma", "dogum"],
    guidance: "Ferahlatıcı yüksek kontrastlı açık/yumuşak yüzeyler, adım adım randevu veya hasta/danışan zaman çizelgesi, net durum rozetleri ve erişilebilir 44px dokunma alanları kur.",
  },
  {
    id: "ux-commerce-conversion",
    name: "Dönüşüm Odaklı Mağaza ve Katalog",
    terms: ["e ticaret", "eticaret", "magaza", "alisveris", "sepet", "katalog", "pazaryeri", "bayi", "b2b", "urun", "cicek", "hediye", "butik pasta", "paket servis"],
    guidance: "Hızlı kategori ve özellik filtreleri, net fiyat/stok görünürlüğü, varyant seçici, anında güncellenen yan sepet çekmecesi ve sürtünmesiz sipariş özeti akışı kur.",
  },
  {
    id: "ux-touch-field",
    name: "Dokunmatik Kasa ve Saha Operasyon Arayüzü",
    terms: ["pos", "adisyon", "kasa", "garson", "mutfak", "teknisyen", "saha", "servis", "kurye", "barkod", "yoklama", "resepsiyon"],
    guidance: "52px+ büyük dokunmatik hedefler, tek dokunuşla hızlı durum/adet aksiyonları, renk+etiket kodlu durum kartları ve çevrimdışı/yerel kayıt dayanıklılığı kur.",
  },
  {
    id: "ux-interactive-learning",
    name: "Etkileşimli Eğitim ve İlerleme Deneyimi",
    terms: ["egitim", "kurs", "okul", "akademi", "ogrenci", "ders", "sinav", "lms", "dil", "ogrenme", "cocuk", "anaokulu", "spor kulubu"],
    guidance: "Net ilerleme çubukları, modül/ders akışı, anında geri bildirimli etkileşimli kartlar ve motive edici ama göz yormayan dengeli renk vurguları kullan.",
  },
  {
    id: "ux-civic-accessible",
    name: "Erişilebilir Kamu ve Vatandaş Hizmet Portalı",
    terms: ["belediye", "kamu", "vatandas", "beyaz masa", "ebys", "evrak", "basvuru", "dernek", "vakif", "oda", "kooperatif", "site yonetimi", "apartman"],
    guidance: "WCAG AA+ yüksek kontrast (≥16px gövde metni), numaralı adım göstergesi, her form alanında açık etiket + hata açıklaması ve kopyalanabilir başvuru/takip numarası sun.",
  },
]);

export const GAME_BLUEPRINTS = Object.freeze([
  {
    id: "game-3d-platformer",
    name: "3B Platform ve Derinlik Macera Motoru",
    terms: ["3 boyutlu", "3d", "3b", "derinlik", "drinlik", "threejs", "three js", "webgl", "3d mario", "3 boyutlu mario", "kamera acisi", "perspektif", "ucuncu sahis", "third person"],
    mechanics: "Three.js CDN (https://unpkg.com/three@0.160.0/build/three.min.js) ile gerçek 3B WebGL platform sahnesi (WebGL/CDN kullanılamazsa otomatik 2.5B perspektif <canvas> yedeği); canlı ayarlanabilir Derinlik / Kamera Mesafesi / FOV sürgüleri (hud içi panel); gerçek 3B AABB çarpışma, yerçekimi, coyote-time ve jump-buffer zıplama; en az 3 özgün 3B platform parkuru (yüzen bloklar, toplanabilir altın/yıldız, devriye engeller/düşmanlar, kontrol noktası ve bitiş bayrağı); klavye (WASD/Oklar/Boşluk) + mobil dokunmatik joystick/zıpla, duraklat/yeniden başla, prosedürel WebAudio ses (kapatma düğmeli) ve window.GitmappDB + localStorage yüksek skor kaydı. Telifli karakter/isim kullanma; özgün sevimli 3B kahraman çiz.",
  },
  {
    id: "game-arcade-shooter",
    name: "Arcade Uzay ve Dalga Aksiyon Motoru",
    terms: ["uzay", "shooter", "nisanci", "mermi", "lazer", "dalga", "savas", "arcade", "asteroit", "galaksi", "alien", "tank", "ucak"],
    mechanics: "60fps delta-time requestAnimationFrame döngüsü, devicePixelRatio ölçekli net Canvas, nesne havuzu (mermi/düşman/parçacık patlamaları), dalga ve boss ilerlemesi, güçlendirme (power-up) düşüşleri, ekran sarsıntısı (prefers-reduced-motion duyarlı), prosedürel WebAudio ses efektleri (sessize alma düğmeli), klavye (WASD/Oklar/Boşluk) + mobil dokunmatik kontrol ve localStorage rekor kaydı.",
  },
  {
    id: "game-platformer-physics",
    name: "2D Platform ve Fizik Macera Motoru",
    terms: ["platform", "zipla", "ziplama", "parkur", "macera", "kosu", "mario", "engel", "altin", "anahtar", "kapi", "bolumlu"],
    mechanics: "Akıcı yerçekimi, hızlanma/sürtünme, coyote-time ve jump-buffer zıplama hissi, hassas AABB çarpışma algılama, en az 3 farklı tasarlanmış bölüm (hareketli platform, tuzak, toplanabilir yıldız/altın, bitiş kapısı), can/kontrol noktası, kamera takibi ve mobil ekran üstü sol/sağ/zıpla dokunmatik tuşları.",
  },
  {
    id: "game-puzzle-logic",
    name: "Bulmaca, Zekâ ve Tahta Oyunu Motoru",
    terms: ["bulmaca", "puzzle", "eslestir", "2048", "tetris", "blok", "kelime", "sudoku", "satranc", "dama", "hafiza", "kutu", "zeka", "mayin", "labirent"],
    mechanics: "Temiz dokunmatik/klavye ızgara etkileşimi, hamle geri alma (Geri Al), zorluk veya seviye seçimi, geçerli/geçersiz hamle mikro-animasyonu, kombo/hamle sayacı, çözülebilirlik garantili başlangıç üretimi ve en iyi skor/süre kaydı.",
  },
  {
    id: "game-strategy-defense",
    name: "Strateji ve Kule Savunma Motoru",
    terms: ["strateji", "kule", "savunma", "tower defense", "ussu koru", "ordu", "taktik", "harita", "kaynak"],
    mechanics: "Yol/ızgara haritası, en az 3 farklı özellikte birim/kule kurma ve yükseltme (menzil, hasar, yavaşlatma), altın/enerji ekonomisi, dalga önizleme ve başlatma, 1x/2x hız kontrolü, menzil halkası göstergesi ve zafer/yenilgi istatistik ekranı.",
  },
  {
    id: "game-racing-runner",
    name: "Yarış, Drift ve Sonsuz Koşu Motoru",
    terms: ["yaris", "araba", "otomobil", "motor", "drift", "hiz", "trafik", "sonsuz kosu", "runner", "pist", "surus"],
    mechanics: "Akıcı şerit/direksiyon fiziği, hız ve nitro/enerji göstergesi, dinamik rakip/engel üretimi, çarpışma ve kalkan/yakıt toplama mekaniği, tur veya mesafe sayacı, klavye + dokunmatik yönlendirme ve en yüksek skor tablosu.",
  },
  {
    id: "game-simulation-tycoon",
    name: "Simülasyon ve İşletme (Tycoon) Motoru",
    terms: ["simulasyon", "tycoon", "isletme oyunu", "ciftlik", "sehir kurma", "kafe oyunu", "restoran oyunu", "fabrika", "idle", "yonetim oyunu"],
    mechanics: "Kaynak üretimi ve müşteri/talep döngüsü, istasyon/bina yükseltme ağacı, gelir/saniye göstergesi, rastgele mini görev/etkinlikler, görsel canlı sahne animasyonları ve localStorage otomatik oyun kaydı + sıfırlama.",
  },
  {
    id: "game-rpg-roguelite",
    name: "RPG, Zindan ve Kart/Yetenek Savaş Motoru",
    terms: ["rpg", "zindan", "roguelike", "roguelite", "karakter", "canavar", "ejderha", "kart oyunu", "sira tabanli", "yetenek", "envanter"],
    mechanics: "Kahraman HP/Enerji/XP/Seviye sistemi, düşman karşılaşmaları, seviye atlayınca 3'lü yetenek/eşya seçimi, hasar sayıları ve durum etkileri, tur/oda ilerlemesi ve kalıcı en yüksek oda/skor geçmişi.",
  },
  {
    id: "game-educational-quiz",
    name: "Eğitici Bilgi Yarışması ve Refleks Oyunu",
    terms: ["bilgi yarismasi", "quiz", "soru cevap oyunu", "matematik oyunu", "kelime oyunu", "egitici oyun", "cografya", "tarih oyunu"],
    mechanics: "Zengin soru/görev havuzu, kategori ve zorluk seçimi, süreli yanıt çubuğu, seri (streak) çarpanı, doğru/yanlış anlık görsel açıklama ve oyun sonu başarı karnesi.",
  },
]);

const ANTIGRAVITY_WEB_AESTHETICS = `ANTIGRAVITY GÖRSEL VE MÜHENDİSLİK KALİTE STANDARTLARI (kullanıcının açık isteği aksi yönde değilse uygula):
- Çerçevesiz Modern Yüzeyler & İşlev Odaklı Sade Tasarım: Kutu-içinde-kutu ağır çerçeveler ve kalın yan çizgiler yerine yumuşak tonal yüzey katmanları, ince 1px ayırıcılar ve geniş nefes alanları kullan; her piksel amacına hizmet etsin, gereksiz süs ve tekrar eden araç çubukları ekleme.
- Tipografik Karakter ve Renk: Ürünün sektörüne uygun uyumlu HSL renk paleti ve karakterli Google Fonts (başlık + gövde) eşleşmesi kur; başlıklarda akışkan clamp(), KPI/tablo/fiyat sayılarında font-variant-numeric: tabular-nums kullan; metin kontrastı en az 4.5:1 olsun.
- Yasaklı Klişeler (kullanıcı açıkça istemedikçe KULLANMA): Koyu zeminde mor/eflatun yazı; parlak neon kenarlıklı kutular; alakasız ikonlarla doldurulmuş bento kutuları; başlığın hemen üstünde nabız atan hap rozet ("● Yeni nesil..."); başlık kelimelerinde gökkuşağı CSS gradient yazı dolgusu; iç içe 3+ katmanlı yuvarlak kartlar; oyun veya tanıtım sitesini gereksiz yere yönetim paneline çevirme.
- Sıfır Kırık Öğe: Görünen her sekme, filtre, modal, form ve düğme gerçek JS durumuyla çalışsın; kırık göreli görsel yolu (./img.png, images/x.jpg) kullanma.`;

// Build a fast index over ALL_SKILLS once
const SKILL_INDEX = ALL_SKILLS.map((skill) => {
  const hunt = HUNT_TERMS[skill.cat] || "";
  const checks = (skill.checks || []).join(" ").replace(/[<|]/g, " ");
  const text = normalizeTr([skill.cat.replace(/-/g, " "), skill.name, skill.who, hunt, checks].join(" "));
  const tokens = [...new Set(text.split(" ").filter((t) => t.length >= 3 && !STOP_WORDS().has(t)))];
  return {
    id: skill.id,
    kind: skill.kind,
    cat: skill.cat,
    name: skill.name,
    body: skill.body,
    design: skill.design || null,
    phrase: normalizeTr(skill.cat.replace(/-/g, " ")),
    namePhrase: normalizeTr(skill.name),
    tokens,
  };
});

export function extractPromptMentions(rawPrompt) {
  const text = String(rawPrompt || "");
  const mentions = [];
  const skillHints = [];
  const contextFlags = new Set();
  const re = /(?:^|\s)@([a-zA-Z0-9çğıöşüÇĞİÖŞÜ_.:/-]{2,64})/g;
  let match;
  while ((match = re.exec(text)) !== null) {
    const token = match[1];
    const low = normalizeTr(token.replace(/[:/._-]+/g, " "));
    mentions.push("@" + token);
    if (/^(onizleme|preview|sayfa|ekran)\b/.test(low)) contextFlags.add("preview");
    else if (/^(hafiza|memory|claude|kural|kurallar)\b/.test(low)) contextFlags.add("memory");
    else if (/^(denetmen|supervisor|denetim|kalite)\b/.test(low)) contextFlags.add("supervisor");
    else if (/^(poteto|pstack|statechart)\b/.test(low)) { contextFlags.add("poteto"); skillHints.push("kalite-pstack-poteto"); }
    else if (/^(juri|jury|awwwards|odul)\b/.test(low)) { contextFlags.add("jury"); contextFlags.add("site"); }
    else if (/^(imza|eimza|signudoc|sozlesme)\b/.test(low)) skillHints.push("plan-eimza-sozlesme");
    else if (/^(pivot|analitik|perspective|bi)\b/.test(low)) skillHints.push("tasarim-canli-pivot-analitik");
    else if (/^(guvenlik|pentagi|owasp)\b/.test(low)) skillHints.push("kalite-yetkili-guvenlik-denetimi");
    else if (/^(sandbox|opensandbox|terminal)\b/.test(low)) skillHints.push("plan-sandbox-calisma-ortami");
    else if (/^(voxel|arnis|harita3b)\b/.test(low)) skillHints.push("plan-harita-voxel-dunya");
    else if (/^(masaustu|mygo|yerel)\b/.test(low)) skillHints.push("tasarim-yerel-masaustu-kabuk");
    else if (/^(3b|3d|threejs|webgl|blender|blueprint)\b/.test(low)) skillHints.push("tasarim-3b-sahne");
    else if (/^(uzamsal|spatial|beyin|dot3b)\b/.test(low)) skillHints.push("tasarim-uzamsal-beyin-sahnesi");
    else if (/^(hareket|kinetik|motion|animasyon)\b/.test(low)) skillHints.push("tasarim-kinetik-hareket");
    else if (/^(design md|design|taste|estetik)\b/.test(low)) skillHints.push("kalite-design-md");
    else if (/^(oyun|game)\b/.test(low)) contextFlags.add("game");
    else if (/^(web|site|landing)\b/.test(low)) contextFlags.add("site");
    else if (/^(uygulama|app|saas|panel)\b/.test(low)) contextFlags.add("app");
    else {
      const bare = token.replace(/^(?:beceri|skill|sablon|sektör|sektor):/i, "");
      skillHints.push(bare);
    }
  }
  return { mentions, skillHints, contextFlags: [...contextFlags] };
}

function scoreEntry(normText, wordsSet, entryTerms) {
  let score = 0;
  const padded = " " + normText + " ";
  for (const rawTerm of entryTerms) {
    const term = normalizeTr(rawTerm);
    if (!term) continue;
    if (padded.includes(" " + term + " ")) {
      score += term.includes(" ") ? 7 : 4;
    } else {
      const parts = term.split(" ").filter((p) => p.length >= 4);
      if (parts.length > 1 && parts.every((p) => wordsSet.has(p))) score += 5;
    }
  }
  return score;
}

function inferProductKind(explicitKind, normText, contextFlags) {
  if (contextFlags.includes("game")) return "game";
  if (contextFlags.includes("site")) return "site";
  if (contextFlags.includes("app")) return "app";
  if (explicitKind === "game" || explicitKind === "site") return explicitKind;

  const gameSignals = /\b(oyun|oyunu|game|arcade|platformer|platform oyunu|mario|3 boyutlu|3d|tower defense|kule savunma|bulmaca|puzzle|2048|tetris|satranc|sudoku|roguelike|roguelite|zindan|nisanci|shooter|sonsuz kosu|bilgi yarismasi|yarisma|duello|quiz|trivia|kelime oyunu|hafiza oyunu|yilan oyunu|snake|kart oyunu|refleks oyunu|labirent|mayin tarlasi|blackjack|okey|tavla|breakout|flappy|pong|xox|tic tac toe|skor tablosu)\b/.test(normText);
  if (gameSignals && !/\b(oyun magazasi|oyun haber|oyun forumu|e ticaret|randevu|fatura|muhasebe|3d yazici|3d modelleme ajansi|mimarlik)\b/.test(normText)) {
    return "game";
  }
  const siteSignals = /\b(web sitesi|web sayfasi|internet sitesi|website|landing page|tanitim sitesi|tanitim sayfasi|kurumsal site|kurumsal sayfa|portfolyo|portfolyo sitesi|portfoy|portfoy sitesi|blog sitesi|etkinlik sitesi|acilis sayfasi|vitrin sitesi|anasayfa)\b/.test(normText);
  if (siteSignals && !/\b(yonetim paneli|crm|erp|pos|adisyon|on muhasebe|randevu takip|stok takip)\b/.test(normText)) {
    return "site";
  }
  return explicitKind === "app" ? "app" : "app";
}

export function analyzePromptIntent({
  prompt = "",
  goal = "",
  kind = "app",
  existing = false,
  explicitSkills = [],
  executionPolicy = "auto",
  visualReference = false,
} = {}) {
  const policy = normalizeExecutionPolicy(executionPolicy);
  const { mentions, skillHints, contextFlags } = extractPromptMentions(prompt);
  const combinedRaw = [prompt, skillHints.join(" "), existing ? "" : goal].filter(Boolean).join(" ");
  const normPrompt = normalizeTr(prompt);
  const normAll = normalizeTr(combinedRaw);
  const words = normAll.split(" ").filter((w) => w.length >= 3);
  const wordsSet = new Set(words);

  const inferredKind = inferProductKind(kind, normPrompt || normAll, contextFlags);
  const targetKind = kind === "site" || kind === "game" ? kind : inferredKind;

  // 1. Match 100-Sector Taxonomy (skip business sectors for pure games)
  let matchedSector = null;
  if (targetKind !== "game") {
    let bestSectorScore = 0;
    const padded = " " + normAll + " ";
    for (const sec of TAXONOMY_SECTORS) {
      let sc = 0;
      if (sec.phrase && padded.includes(" " + sec.phrase + " ")) sc += 10;
      for (const sp of sec.specialtyPhrases) {
        if (padded.includes(" " + sp + " ")) sc += 8;
      }
      const primary = new Set(sec.nameTokens || []);
      for (const tok of sec.tokens) {
        if (wordsSet.has(tok)) sc += primary.has(tok) ? 4 : 2;
        else if (tok.length >= 5 && words.some((w) => w.startsWith(tok) || tok.startsWith(w))) sc += primary.has(tok) ? 2 : 1;
      }
      if (sc > bestSectorScore && sc >= 4) {
        bestSectorScore = sc;
        matchedSector = sec;
      }
    }
  }

  // 2. Match Game Blueprint OR UI/UX Archetype
  let gameBlueprint = null;
  let uxArchetype = null;
  if (targetKind === "game") {
    const wants3D = /\b(3 boyutlu|3d|3b|derinlik|drinlik|threejs|three js|webgl|perspektif|kamera acisi)\b/.test(normAll);
    if (wants3D) {
      gameBlueprint = GAME_BLUEPRINTS.find((gb) => gb.id === "game-3d-platformer") || GAME_BLUEPRINTS[0];
    } else {
      let bestGame = GAME_BLUEPRINTS.find((gb) => gb.id === "game-arcade-shooter") || GAME_BLUEPRINTS[0];
      let bestScore = -1;
      for (const gb of GAME_BLUEPRINTS) {
        if (gb.id === "game-3d-platformer") continue;
        const sc = scoreEntry(normAll, wordsSet, gb.terms);
        if (sc > bestScore) {
          bestScore = sc;
          bestGame = gb;
        }
      }
      gameBlueprint = bestGame;
    }
  } else {
    let bestUx = targetKind === "site" ? UI_UX_ARCHETYPES[0] : UI_UX_ARCHETYPES[1];
    let bestScore = 0;
    for (const ux of UI_UX_ARCHETYPES) {
      const sc = scoreEntry(normAll, wordsSet, ux.terms);
      if (sc > bestScore) {
        bestScore = sc;
        bestUx = ux;
      }
    }
    uxArchetype = bestUx;
  }

  // 3. Match Built-in Tested Skills (ALL_SKILLS)
  const chosenIds = [...new Set((Array.isArray(explicitSkills) ? explicitSkills : []).filter((x) => typeof x === "string" && x))];
  const autoDetectedSkills = [];

  // Explicit @beceri:<hint> resolution first
  for (const hint of skillHints) {
    const nh = normalizeTr(hint);
    const direct = SKILL_INDEX.find((s) => normalizeTr(s.id) === nh || normalizeTr(s.cat) === nh || s.namePhrase.includes(nh));
    if (direct && !chosenIds.includes(direct.id) && chosenIds.length + autoDetectedSkills.length < 5) {
      autoDetectedSkills.push(direct);
    }
  }

  if (targetKind !== "game" && EXECUTION_POLICIES[policy].autoSkills) {
    const padded = " " + normAll + " ";
    const rankedDev = SKILL_INDEX.filter((s) => s.kind === "gelistirme")
      .map((s) => {
        let sc = 0;
        if (s.phrase && padded.includes(" " + s.phrase + " ")) sc += 12;
        for (const tok of s.tokens) {
          if (wordsSet.has(tok)) sc += 3;
          else if (tok.length >= 5 && words.some((w) => w.startsWith(tok) || tok.startsWith(w))) sc += 1.5;
        }
        return { skill: s, score: sc };
      })
      .filter((x) => x.score >= 5)
      .sort((a, b) => b.score - a.score);

    const topDev = rankedDev[0]?.skill || null;
    if (topDev && !chosenIds.includes(topDev.id) && !autoDetectedSkills.some((x) => x.id === topDev.id)) {
      // Small tweaks on existing apps only pull full module skills if prompt explicitly names the domain
      if (!existing || rankedDev[0].score >= 8) {
        autoDetectedSkills.push(topDev);
      }
      if (!existing && topDev.design && targetKind === "app") {
        const designSkill = SKILL_INDEX.find((s) => s.id === topDev.design);
        if (designSkill && !chosenIds.includes(designSkill.id) && !autoDetectedSkills.some((x) => x.id === designSkill.id)) {
          autoDetectedSkills.push(designSkill);
        }
      }
    }
  }

  // Quality & Award-Winning Web Design skills auto-selection based on prompt signals
  if (EXECUTION_POLICIES[policy].autoSkills) {
    const pushAuto = (skillId) => {
      const sk = SKILL_INDEX.find((s) => s.id === skillId);
      if (sk && !chosenIds.includes(sk.id) && !autoDetectedSkills.some((x) => x.id === sk.id)) {
        autoDetectedSkills.push(sk);
      }
    };
    if (/\b(3d|3b|three js|threejs|webgl|blender|mekanizma|anymachine|blueprint|kat plani|perspektif|izometrik|voxel|arnis)\b/.test(normAll)) {
      pushAuto("tasarim-3b-sahne");
    }
    if (/\b(pivot|canli veri|akan veri|streaming veri|perspective|isi haritasi|lakehouse|iceberg|parquet|olake)\b/.test(normAll)) {
      pushAuto("tasarim-canli-pivot-analitik");
    }
    if (/\b(komut paleti|masaustu kabuk|yerel arayuz|mygo|split pane|sanal liste|ide|sandbox|terminal)\b/.test(normAll)) {
      pushAuto("tasarim-yerel-masaustu-kabuk");
    }
    if (contextFlags.includes("poteto") || /\b(poteto|pstack|statechart|durum makinesi|yaris durumu|race condition|idempotent|degismez|kok neden)\b/.test(normAll)) {
      pushAuto("kalite-pstack-poteto");
    }
    if (/\b(owasp|zafiyet|sizma testi|pentagi|guvenlik denetimi|guvenlik tarama|risk matrisi)\b/.test(normAll)) {
      pushAuto("kalite-yetkili-guvenlik-denetimi");
    }
    if (/\b(kinetik|hareketli|scroll|kaydirma|parallax|marquee|react bits|oil motion|manyetik|spot isigi|animasyonlu)\b/.test(normAll)) {
      pushAuto("tasarim-kinetik-hareket");
    }
    if (!existing && (targetKind === "site" || visualReference || contextFlags.includes("jury") || /\b(awwwards|odullu|editoryal|anti slop|impeccable|hallmark|luks portfolyo|vitrin sitesi)\b/.test(normAll))) {
      pushAuto("tasarim-awwwards-estetik");
      pushAuto("kalite-design-md");
    } else if (existing && (hasDesignIntent(normPrompt) || /\b(design md|tasarim dili|taste|oncesi sonrasi|impeccable)\b/.test(normAll))) {
      pushAuto("kalite-design-md");
    }
    if (!existing && /\b(tckn|vkn|vergi|iban|fatura|kdv|plaka|bordro|kira|tahsilat|odeme|taksit|kimlik|ucret)\b/.test(normAll)) {
      pushAuto("kalite-tr-dogrulama");
    }
    if (!existing && /\b(rol|yetki|yonetici|personel|onay zinciri|cok kullanicili|admin)\b/.test(normAll)) {
      pushAuto("kalite-rol-yetki");
    }
    if (!existing && targetKind === "app" && autoDetectedSkills.length < 3) {
      pushAuto("kalite-temiz-mimari");
    }
  }

  const finalAutoIds = autoDetectedSkills.map((s) => s.id).slice(0, Math.max(0, 4 - chosenIds.length));
  const effectiveSkillIds = [...chosenIds, ...finalAutoIds].slice(0, 5);

  // 4. Complexity & Recommended Thinking Effort
  const wordCount = normPrompt.split(" ").filter(Boolean).length;
  const multiFeatureCount = (normPrompt.match(/\b(rapor|grafik|kanban|takvim|sepet|filtre|onay|bildirim|harita|animasyon|seviye|bolum|ses|veritabani|backend|crud|export|csv|pdf|3b|3d|webgl|derinlik|kinetik)\b/g) || []).length;
  let complexity = "moderate";
  if (existing && wordCount <= 12 && multiFeatureCount <= 1) complexity = "simple";
  else if (!existing && (targetKind === "game" || multiFeatureCount >= 3 || wordCount >= 28 || autoDetectedSkills.length >= 2)) complexity = policy === "turbo" && multiFeatureCount >= 4 ? "flagship" : "complex";

  const recommendedEffort =
    complexity === "flagship" ? "max" :
    complexity === "complex" ? "high" :
    complexity === "moderate" ? "medium" : "low";

  // 5. Compose End-to-End Supervisor Blueprint Prompt
  const blueprintLines = [
    "\nANTIGRAVITY MİMARİ VE UÇTAN UCA TAMAMLAMA PLANI (kullanıcının açık isteği her zaman en üst önceliktedir):",
    `- Algılanan ürün hedefi: ${targetKind === "game" ? "ETKİLEŞİMLİ OYUN" : targetKind === "site" ? "MODERN WEB SİTESİ" : "ÇALIŞAN UYGULAMA"} · Karmaşıklık: ${complexity} · Yürütme kipi: ${EXECUTION_POLICIES[policy].label}.`,
  ];
  if (matchedSector) {
    blueprintLines.push(`- Sektör uzmanlığı: ${matchedSector.name} (${matchedSector.groupName}) · İlgili alanlar: ${matchedSector.specialties.slice(0, 4).join(", ")}. İçeriği ve örnek Türkçe kayıtları bu sektöre özgün kur.`);
  }
  if (targetKind === "app" || /\b(backend|veritabani|veri tabani|api|crud|senkron|bulut kayit)\b/.test(normAll)) {
    blueprintLines.push("- TAM YIĞIN VERİ & BACKEND MİMARİSİ: Sadece tasarım maketi üretme. window.GitmappDB.collection(\"...\") (list/get/create/update/remove) ve çevrimdışı localStorage yedeğiyle tekil DataService kur; formlarda doğrulama, ekleme/düzenleme/silme, canlı arama/filtre, gerçek hesaplamalar, JSON dışa/içe aktarma ve bağlantı/kayıt durumu göstergesi ekle.");
  }
  if (gameBlueprint) {
    blueprintLines.push(`- Oyun motoru arketipi (${gameBlueprint.name}): ${gameBlueprint.mechanics}`);
  }
  if (uxArchetype) {
    blueprintLines.push(`- UI/UX tasarım yönü (${uxArchetype.name}): ${uxArchetype.guidance}`);
  }
  const autoSelected = autoDetectedSkills.slice(0, finalAutoIds.length);
  const appliedAutoSkills = [];
  if (!chosenIds.length && autoSelected.length) {
    let budget = 3600;
    const blocks = [];
    for (const sk of autoSelected) {
      if (!sk.body) continue;
      const chunk = `### ${sk.name} (${sk.id})\n${sk.body}`;
      if (chunk.length > budget) continue;
      blocks.push(chunk);
      appliedAutoSkills.push({ id: sk.id, name: sk.name });
      budget -= chunk.length;
    }
    if (blocks.length) {
      blueprintLines.push("- İSTEMDEN OTOMATİK ALGILANAN BECERİ PLANLARI (isteğe uygun ölçüde uygula; kullanıcının son açık isteği her zaman önceliklidir):\n" + blocks.join("\n\n"));
    }
  }
  if (contextFlags.includes("supervisor")) {
    blueprintLines.push("- @denetmen etkin: Tüm düğmeleri, boş/hata durumlarını, erişilebilirlik etiketlerini ve mobil taşmayı ekstra sıkı doğrula.");
  }
  if (contextFlags.includes("jury")) {
    blueprintLines.push("- @jüri (Awwwards 10.0 standardı) etkin: %40 Tasarım (Anti-AI-Slop + clamp tipografi + DESIGN.md), %30 Kullanılabilirlik (duyarlı düzen + ARIA + iletişim), %20 Yaratıcılık (kinetik/Canvas koreografi + prefers-reduced-motion) ve %10 İçerik & SEO kriterlerinden tam puan hedefle.");
  }
  if (!existing || targetKind === "site" || contextFlags.includes("supervisor") || contextFlags.includes("jury")) {
    blueprintLines.push(ANTIGRAVITY_WEB_AESTHETICS);
  }

  return {
    kind: targetKind,
    inferredKind,
    policy,
    complexity,
    recommendedEffort,
    mentions,
    contextFlags,
    sector: matchedSector
      ? { id: matchedSector.id, name: matchedSector.name, group: matchedSector.groupName, specialties: matchedSector.specialties.slice(0, 4) }
      : null,
    uxArchetype: uxArchetype ? { id: uxArchetype.id, name: uxArchetype.name } : null,
    gameBlueprint: gameBlueprint ? { id: gameBlueprint.id, name: gameBlueprint.name } : null,
    autoSkills: autoDetectedSkills.slice(0, finalAutoIds.length).map((s) => ({ id: s.id, name: s.name, kind: s.kind })),
    effectiveSkillIds,
    appliedAutoSkills,
    blueprintPrompt: blueprintLines.join("\n"),
    supervisorHeadline: [
      targetKind === "game" ? gameBlueprint?.name : matchedSector?.name || uxArchetype?.name || "Uygulama Mimarisi",
      appliedAutoSkills.length ? `${appliedAutoSkills.length} otomatik beceri` : null,
    ].filter(Boolean).join(" · "),
  };
}

export function antigravityBehaviorPrompt(profile, effort) {
  if (!profile) return "";
  const effortNote = effort && effort !== "default"
    ? `\n- Düşünme ve Doğrulama Derinliği (${effort.toUpperCase()}): Yanıtı yazmadan önce veri akışını, bileşen sınırlarını ve hata olasılıklarını bu derinlikte içsel olarak doğrula; iç monoloğu çıktıya sızdırma.`
    : "";
  return "\n" + profile.behavior + effortNote;
}

// ---------- Güvenli Yapısal Onarım ve 3'lü Denetmen (Supervisors) ----------
const FALLBACK_IMG_ONERROR = "this.onerror=null;this.src='data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22640%22 height=%22400%22><defs><linearGradient id=%22g%22 x1=%220%22 y1=%220%22 x2=%221%22 y2=%221%22><stop stop-color=%22%231e293b%22/><stop offset=%221%22 stop-color=%22%23334155%22/></linearGradient></defs><rect width=%22100%25%22 height=%22100%25%22 fill=%22url(%23g)%22/></svg>'";

export function healArtifactMarkup(rawHtml, { kind = "app" } = {}) {
  let html = String(rawHtml || "");
  const healed = [];
  if (!html.trim()) return { html, healed };

  // 1. Eksik viewport meta etiketini tamamla
  if (/<head\b[^>]*>/i.test(html) && !/<meta\b[^>]*name\s*=\s*["']viewport["']/i.test(html)) {
    html = html.replace(/<head\b([^>]*)>/i, `<head$1>\n<meta name="viewport" content="width=device-width, initial-scale=1" />`);
    healed.push("Mobil duyarlılık için eksik viewport etiketi eklendi");
  }

  // 2. Eksik <title> etiketini ekle
  if (/<head\b[^>]*>/i.test(html) && !/<title\b[^>]*>[\s\S]*?\S[\s\S]*?<\/title>/i.test(html)) {
    html = html.replace(/<head\b([^>]*)>/i, `<head$1>\n<title>Gitmapp Uygulaması</title>`);
    healed.push("Eksik sayfa başlığı (<title>) eklendi");
  }

  // 3. Yatay taşmayı önleyen güvenli CSS koruması ekle (rapora yalnız geniş sabit boyut riski varsa yaz)
  if (/<\/head>/i.test(html) && !/data-gm-heal-overflow/i.test(html)) {
    const hasWideFixedRule = /(?:min-)?width\s*:\s*(?:[6-9]\d{2}|\d{4,})px/i.test(html);
    const overflowCss = `<style data-gm-heal-overflow="1">html,body{max-width:100%;overflow-x:clip}img,svg,video,canvas{max-width:100%}</style>`;
    html = html.replace(/<\/head>/i, overflowCss + "\n</head>");
    if (hasWideFixedRule) healed.push("Taşma koruması (overflow-x: clip) uygulandı");
  }

  // 4. Sadece ikon veya boş metinli düğmelere erişilebilirlik etiketi ekle
  let fixedBtns = 0;
  html = html.replace(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi, (full, attrs, inner) => {
    if (/\b(?:aria-label|aria-labelledby|title)\s*=/i.test(attrs)) return full;
    const textOnly = String(inner || "").replace(/<[^>]+>/g, "").trim();
    if (textOnly.length >= 2) return full;
    fixedBtns++;
    return `<button${attrs} aria-label="Eylem">${inner}</button>`;
  });
  if (fixedBtns > 0) {
    healed.push(`${fixedBtns} düğmeye erişilebilirlik etiketi (aria-label) eklendi`);
  }

  // 5. Boş/tehlikeli javascript: bağlantılarını güvenli yer tutucuya çevir
  let fixedLinks = 0;
  html = html.replace(/<a\b([^>]*)\bhref\s*=\s*["']\s*javascript:[^"']*["']([^>]*)>/gi, (full, before, after) => {
    fixedLinks++;
    return `<a${before} href="#icerik"${after}>`;
  });
  if (fixedLinks > 0) {
    healed.push(`${fixedLinks} kırık bağlantı onarıldı`);
  }

  // 6. Kırık göreli veya 404 verebilen harici <img> kaynaklarına güvenli SVG yedek ve eksik alt metni ekle
  let fixedImgs = 0;
  html = html.replace(/<img\b([^>]*)>/gi, (full, attrs) => {
    const srcMatch = attrs.match(/\bsrc\s*=\s*["']([^"']+)["']/i);
    if (!srcMatch) return full;
    const src = srcMatch[1].trim();
    const inlineSafe = /^(?:data:|blob:|\{\{IMG_\d+\}\})/i.test(src);
    let nextAttrs = attrs;
    let touched = false;
    if (!/\balt\s*=/i.test(nextAttrs)) {
      nextAttrs += ' alt="Görsel"';
      touched = true;
    }
    if (!inlineSafe && !/\bonerror\s*=/i.test(nextAttrs)) {
      nextAttrs += ` onerror="${FALLBACK_IMG_ONERROR}"`;
      touched = true;
    }
    if (touched) fixedImgs++;
    return `<img${nextAttrs}>`;
  });
  if (fixedImgs > 0) {
    healed.push(`${fixedImgs} görsele kırık bağlantı koruması ve alt etiketi eklendi`);
  }

  return { html, healed, kind };
}

const LEAKED_SECRET_RE = /(?:sk-ant-[A-Za-z0-9_-]{16,}|sk-(?:proj-)?[A-Za-z0-9]{32,}|ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,}|AKIA[0-9A-Z]{16}|AIza[A-Za-z0-9_-]{20,}|gsk_[A-Za-z0-9]{20,}|sk_live_[A-Za-z0-9]{16,}|whsec_[A-Za-z0-9]{20,})/;

export function auditArtifactWithSupervisors(rawHtml, { kind = "app", blueprint = null, healed = [], prompt = "", previousHtml = "" } = {}) {
  const html = String(rawHtml || "");
  const cleanHtml = html.replace(/<!--[\s\S]*?-->/g, "");
  const scriptAudit = inspectScripts(html);
  const leakAudit = detectLeakedCode(html);

  // 1. Mimari & Kapsam Denetmeni
  const hasDoctypeAndClose = /<!doctype\s+html/i.test(cleanHtml) && /<\/html\s*>/i.test(cleanHtml);
  const balancedTags = ["script", "style"].every(
    (tag) => (cleanHtml.match(new RegExp("<" + tag + "\\b", "gi")) || []).length === (cleanHtml.match(new RegExp("</" + tag + "\\s*>", "gi")) || []).length
  );
  const hasTitle = /<title\b[^>]*>[\s\S]*?\S[\s\S]*?<\/title>/i.test(cleanHtml);

  let domainOk = true;
  let domainDetail = "Hedef ürün bileşenleri mevcut.";
  const promptStr = String(prompt || "");
  const prevStr = String(previousHtml || "");
  if (kind === "game") {
    const hasCanvasOrLoop = /<canvas\b|requestAnimationFrame|setInterval|setTimeout/i.test(cleanHtml);
    const hasDomTurnGame = /(?:skor|score|puan|tur\b|round|hamle|kazan|kaybet|düello|soru|cevap|seçenek|tahmin|kart|oyuncu|yeniden\s+oyna|play\s*again)/i.test(cleanHtml) && /(?:addEventListener|onclick|function\s+[a-zA-Z_$])/i.test(cleanHtml);
    const hasControls = /keydown|keyup|pointerdown|touchstart|click|onchange/i.test(cleanHtml);
    const unwantedCorp = /wa\.me\/|bize\s+ulaşın|bülten\s+aboneliği/i.test(cleanHtml);
    const wants3D = /3\s*boyutlu|\b3d\b|\b3b\b|three\.?js|webgl/i.test(promptStr);
    const has3DSupport = !wants3D || /THREE\.|webgl|perspective|project3|fov|camera/i.test(cleanHtml);
    domainOk = (hasCanvasOrLoop || hasDomTurnGame) && hasControls && !unwantedCorp && has3DSupport;
    domainDetail = domainOk
      ? (wants3D ? "3B oyun sahnesi, kamera/derinlik, oyuncu kontrolleri ve saf oyun kapsamı doğrulandı." : "Oyun mekanikleri, oyuncu kontrolleri ve saf oyun kapsamı doğrulandı.")
      : !(hasCanvasOrLoop || hasDomTurnGame)
        ? "Oyun sahnesi, tur mantığı veya oyun döngüsü eksik."
        : !hasControls
          ? "Klavye veya dokunmatik oyuncu kontrol dinleyicisi bulunamadı."
          : !has3DSupport
            ? "3B/derinlik isteğine karşın WebGL/Three.js veya 3B perspektif motoru saptanmadı."
            : "Oyunda istenmeyen kurumsal iletişim öğeleri bulundu.";
  } else if (kind === "site") {
    const hasSemantic = /<(?:main|section|header|nav|footer)\b/i.test(cleanHtml) && /<h1\b/i.test(cleanHtml);
    domainOk = hasSemantic;
    domainDetail = hasSemantic
      ? "Semantik HTML5 bölümleri ve ana başlık (<h1>) hiyerarşisi doğrulandı."
      : "Semantik bölümleme (<main>/<section>) veya <h1> başlığı eksik.";
  } else if (kind === "assistant") {
    const hasAiBridge = /GitmappAI|window\.GitmappAI/i.test(cleanHtml);
    const hasContext = /\bsystem\s*:|\brol\b|asistan/i.test(cleanHtml);
    const hasHandling = /try\s*\{[\s\S]*?\}\s*catch/i.test(cleanHtml);
    const directLlm = /https:\/\/api\.(?:openai|anthropic)\.com\//i.test(cleanHtml);
    domainOk = hasAiBridge && hasContext && hasHandling && !directLlm;
    domainDetail = domainOk
      ? "Asistan köprüsü (GitmappAI), sistem/rol bağlamı ve hata yönetimi doğrulandı."
      : directLlm
        ? "Tarayıcıdan doğrudan OpenAI/Anthropic API çağrısı saptandı; GitmappAI kullanılmalı."
        : !hasAiBridge
          ? "Asistanda GitmappAI köprüsü bulunamadı."
          : !hasHandling
            ? "Asistan çağrılarında try/catch hata/limit yedeği eksik."
            : "Asistan sistem/rol bağlamı eksik.";
  } else {
    const hasInteractive = /<(?:button|input|select|textarea|form)\b/i.test(cleanHtml);
    const hasStateLogic = /addEventListener|onclick|onSubmit|render/i.test(cleanHtml);
    const hasPersistence = /GitmappDB|GitmappBackend|localStorage|indexedDB|supabase/i.test(cleanHtml);
    const hasCrudSignals = /(?:collection\s*\(|create\s*\(|update\s*\(|remove\s*\(|delete|kaydet|ekle|sil|düzenle|\.push\s*\(|\.filter\s*\()/i.test(cleanHtml);
    domainOk = hasInteractive && hasStateLogic && hasPersistence && hasCrudSignals;
    domainDetail = domainOk
      ? "Etkileşimli kontroller, CRUD iş mantığı ve kalıcı veri/backend katmanı doğrulandı."
      : !hasPersistence
        ? "Uygulamada kalıcı veri/backend katmanı (GitmappDB veya localStorage) bulunamadı."
        : !hasCrudSignals
          ? "Uygulama yalnız statik görsel gibi görünüyor; kayıt ekleme/düzenleme/silme mantığı eksik."
          : "Uygulama kontrolleri veya durum/etkileşim mantığı eksik.";
  }

  // Domain mismatch check (e.g. user requested pregnancy app while output stayed on Nocturne Bar)
  let domainMismatch = false;
  let mismatchDetail = "";
  if (promptStr) {
    const DOMAIN_CHECKS = [
      { label: "hamilelik/gebelik", askRe: /hamile|gebelik|trimester|tekme\s*say|bebek\s*geli/i, outRe: /hamile|gebelik|trimester|tekme|bebek|anne|doğum|doktor/i },
      { label: "emlak", askRe: /emlak|gayrimenkul/i, outRe: /emlak|gayrimenkul|ilan|daire|konut|mülk/i },
      { label: "stok/envanter", askRe: /stok\s*takip|envanter/i, outRe: /stok|ürün|depo|envanter|barkod/i },
    ];
    for (const dc of DOMAIN_CHECKS) {
      if (dc.askRe.test(promptStr) && !dc.outRe.test(cleanHtml)) {
        domainMismatch = true;
        const prevTitle = (prevStr.match(/<title[^>]*>([^<]{2,80})<\/title>/i) || [])[1] || "";
        const curTitle = (cleanHtml.match(/<title[^>]*>([^<]{2,80})<\/title>/i) || [])[1] || "";
        mismatchDetail = prevTitle && curTitle && prevTitle.trim().toLowerCase() === curTitle.trim().toLowerCase()
          ? `İstek ${dc.label} odaklı ancak çıktı hâlâ önceki “${curTitle.trim()}” başlığında ve konu terimlerini içermiyor.`
          : `İstek ${dc.label} odaklı ancak çıktıda bu alana ait içerik ve veri modeli bulunamadı.`;
        break;
      }
    }
  }

  const authRequested = kind === "app" && /(?:kullanıcı\s+giriş|hesap\s+oluştur|kayıt\s+ol|üyelik|kişisel\s+hesap|çok\s+kullanıcıl|her\s+(?:kullanıcı|anne|kişi|üye)\s+kendi|oturum\s+aç|gitmappauth|\bauth\b|\blogin\b|saas|organizasyon|ekip\s+davet|rol\s+bazl)/i.test(String(prompt || ""));
  const hasRealAuth = /GitmappAuth|\/_auth\/|supabase\.auth/i.test(cleanHtml);
  const saasOrgRequested = kind === "app" && /(?:saas|multi-?tenant|organizasyon|çalışma\s+alanı|workspace|ekip\s+(?:davet|yönet|crm|panel)|rol\s+(?:bazlı|yetki)|rbac|gitmapporg)/i.test(String(prompt || ""));
  const hasRealOrg = /GitmappOrg|\/_org\/|orgCollection\s*\(/i.test(cleanHtml);
  const usesPublicCollectionWithAuth = hasRealAuth && /GitmappDB\.collection\s*\(/i.test(cleanHtml) && !/privateCollection\s*\(|ownerOnly\s*:\s*true|orgCollection\s*\(|orgId\s*:|collection\s*\(\s*["'](?:my_|private_|org_|team_)/i.test(cleanHtml);

  const billingRequested = kind === "app" && /(?:abonelik|fiyatlandırma\s+plan|plan\s+kota|stripe|iyzico|faturalandırma|gitmappbilling)/i.test(String(prompt || ""));
  const hasRealBilling = /GitmappBilling|\/_billing\//i.test(cleanHtml);
  const storageRequested = kind === "app" && /(?:dosya\s*y[üu]kle|belge\s*y[üu]kle|dosya\s*depola|g[öo]rsel\s*y[üu]kle|pdf\s*y[üu]kle|gitmappstorage|\/_files\/)/i.test(String(prompt || ""));
  const hasRealStorage = /GitmappStorage|\/_files\//i.test(cleanHtml);
  const cronRequested = kind === "app" && /(?:\bcron\b|zamanlanm[ıi][şs]\s*g[öo]rev|periyodik\s*rapor|otomatik\s*temizlik|gitmappcron|\/_cron\/)/i.test(String(prompt || ""));
  const hasRealCron = /GitmappCron|\/_cron\//i.test(cleanHtml);
  const hasHardcodedSecret = /\b(?:sk_live_[A-Za-z0-9]{16,}|sk_test_[A-Za-z0-9]{16,}|re_[A-Za-z0-9]{16,}|xoxb-[A-Za-z0-9\-]{16,}|SG\.[A-Za-z0-9_\-]{16,})\b/.test(cleanHtml);

  const archChecks = [
    { id: "structure", label: "Belge ve etiket bütünlüğü", status: hasDoctypeAndClose && balancedTags ? "passed" : "failed", detail: hasDoctypeAndClose && balancedTags ? "HTML, script ve style blokları dengeli." : "Tamamlanmamış HTML veya kapanmamış blok var." },
    { id: "domain", label: "Ürün kapsamı ve mimari uyum", status: domainOk ? "passed" : "warn", detail: domainDetail },
    ...((authRequested || usesPublicCollectionWithAuth) ? [{
      id: "end-user-auth",
      label: "Son kullanıcı kimlik doğrulama ve veri izolasyonu",
      status: hasRealAuth && !usesPublicCollectionWithAuth ? "passed" : "warn",
      detail: usesPublicCollectionWithAuth
        ? "GitmappAuth kullanılıyor ancak privateCollection/ownerOnly veya orgCollection izolasyonu saptanmadı."
        : hasRealAuth
          ? "Gerçek uygulama kullanıcı oturumu (GitmappAuth / _auth) ve izolasyon akışı doğrulandı."
          : "İstek çok kullanıcılı hesap/giriş istiyor ancak GitmappAuth veya /_auth/ bağlantısı bulunamadı."
    }] : []),
    ...(saasOrgRequested ? [{
      id: "saas-org-rbac",
      label: "Çok kiracılı organizasyon ve RBAC (GitmappOrg)",
      status: hasRealOrg ? "passed" : "warn",
      detail: hasRealOrg
        ? "Gerçek organizasyon, davet ve rol bazlı veri izolasyonu (GitmappOrg / orgCollection) doğrulandı."
        : "İstek SaaS/organizasyon/ekip yetkisi istiyor ancak GitmappOrg veya orgCollection bağlantısı bulunamadı."
    }] : []),
    ...(billingRequested ? [{
      id: "saas-billing-quota",
      label: "SaaS abonelik ve plan kotası (GitmappBilling)",
      status: hasRealBilling ? "passed" : "warn",
      detail: hasRealBilling
        ? "Gerçek abonelik ve plan kotası entegrasyonu (GitmappBilling / _billing) doğrulandı."
        : "İstek abonelik/fiyatlandırma/kota istiyor ancak GitmappBilling veya /_billing/ bağlantısı bulunamadı."
    }] : []),
    ...(storageRequested ? [{
      id: "saas-storage",
      label: "Güvenli dosya yükleme ve depolama (GitmappStorage)",
      status: hasRealStorage ? "passed" : "warn",
      detail: hasRealStorage
        ? "Gerçek dosya yükleme/depolama entegrasyonu (GitmappStorage / _files) doğrulandı."
        : "İstek dosya/belge yükleme istiyor ancak GitmappStorage veya /_files/ bağlantısı bulunamadı."
    }] : []),
    ...(cronRequested ? [{
      id: "saas-cron",
      label: "Zamanlanmış görevler / Cron (GitmappCron)",
      status: hasRealCron ? "passed" : "warn",
      detail: hasRealCron
        ? "Gerçek zamanlanmış görev entegrasyonu (GitmappCron / _cron) doğrulandı."
        : "İstek zamanlanmış görev/cron istiyor ancak GitmappCron veya /_cron/ bağlantısı bulunamadı."
    }] : []),
    {
      id: "saas-secret-leak",
      label: "İstemci tarafında gömülü gizli anahtar taraması",
      status: hasHardcodedSecret ? "warn" : "passed",
      detail: hasHardcodedSecret
        ? "HTML içinde gömülü API anahtarı kalıbı saptandı; anahtarı Yayın Merkezi › Gizli Anahtarlar (.env) bölümüne taşıyıp GitmappFn.call(...) kullanın."
        : "İstemci kodunda gömülü gizli API anahtarı kalıbı bulunmadı."
    },
    ...(domainMismatch ? [{ id: "domain-match", label: "İstenen konu ile içerik uyumu", status: "failed", detail: mismatchDetail }] : []),
    { id: "title", label: "Sayfa kimliği (<title>)", status: hasTitle ? "passed" : "warn", detail: hasTitle ? "Başlık etiketi tanımlı." : "<title> etiketi eksik." },
  ];

  // 2. Kod & İşlev Denetmeni
  const syntaxOk = scriptAudit.errorCount === 0;
  const hasTodoPlaceholder = /\b(?:TODO|FIXME)\s*:|yakında\s+eklenecek|coming\s+soon/i.test(cleanHtml);
  const deadAnchors = (cleanHtml.match(/<a\b[^>]*href\s*=\s*["']#["'][^>]*>/gi) || []).filter(
    (tag) => !/\bonclick\s*=|\bdata-|\bid\s*=|\brole\s*=\s*["'](?:button|tab)/i.test(tag)
  ).length;

  const engChecks = [
    {
      id: "syntax",
      label: "JavaScript derleme kontrolü",
      status: syntaxOk ? "passed" : "failed",
      detail: syntaxOk
        ? `${scriptAudit.checked} satır içi betik hatasız derlendi.`
        : `${scriptAudit.errorCount} sözdizimi hatası bulundu.`,
    },
    ...(leakAudit.leaked
      ? [{
          id: "leaked-code",
          label: "Sayfaya sızan ham kod taraması",
          status: "failed",
          detail: "Sayfa gövdesinde <script> etiketi dışında ham JavaScript kodu tespit edildi.",
        }]
      : []),
    {
      id: "completeness",
      label: "Uçtan uca işlev tamlığı (TODO / yer tutucu taraması)",
      status: !hasTodoPlaceholder ? "passed" : "warn",
      detail: !hasTodoPlaceholder ? "Yarım bırakılmış TODO veya 'yakında' yer tutucusu yok." : "Metinde TODO veya 'yakında' yer tutucu ifadeleri bulundu.",
    },
    {
      id: "wiring",
      label: "Bağlantı ve eylem bağlaması",
      status: deadAnchors === 0 ? "passed" : "warn",
      detail: deadAnchors === 0 ? "İşlevsiz boş bağlantı (#) saptanmadı." : `${deadAnchors} adet olay dinleyicisiz '#' bağlantısı olası ölü düğme olabilir.`,
    },
  ];

  // 3. UI/UX, Erişilebilirlik & Güvenlik Denetmeni
  const hasViewport = /<meta\b[^>]*name\s*=\s*["']viewport["']/i.test(cleanHtml);
  const hasSecretLeak = LEAKED_SECRET_RE.test(cleanHtml);
  const unlabeledButtons = (cleanHtml.match(/<button\b[^>]*>\s*(?:<(?:svg|i|span)\b[^>]*>[\s\S]*?<\/(?:svg|i|span)>\s*)<\/button>/gi) || []).filter(
    (btn) => !/aria-label\s*=|title\s*=/i.test(btn) && !/>[^<]{2,}</.test(btn)
  ).length;

  const uxChecks = [
    { id: "security", label: "Sır ve anahtar sızıntı taraması", status: !hasSecretLeak ? "passed" : "failed", detail: !hasSecretLeak ? "Kod içinde açık API anahtarı bulunmadı." : "Kod içinde gizli anahtara benzeyen dizge tespit edildi!" },
    { id: "viewport", label: "Mobil ve masaüstü duyarlı görünüm", status: hasViewport ? "passed" : "warn", detail: hasViewport ? "Responsive viewport tanımlı." : "Viewport etiketi eksik." },
    { id: "a11y", label: "Erişilebilir düğme etiketleri", status: unlabeledButtons === 0 ? "passed" : "warn", detail: unlabeledButtons === 0 ? "İkon düğmeler erişilebilir etikete sahip." : `${unlabeledButtons} simge düğmesinde aria-label eksik olabilir.` },
  ];

  const allChecks = [...archChecks, ...engChecks, ...uxChecks];
  let score = 100;
  for (const ch of allChecks) {
    if (ch.status === "failed") score -= ch.id === "security" || ch.id === "syntax" || ch.id === "structure" || ch.id === "leaked-code" ? 30 : 18;
    else if (ch.status === "warn") score -= 6;
  }
  if (cleanHtml.length < 600) score -= 20;
  score = Math.max(0, Math.min(100, score));
  const grade = score >= 90 ? "A" : score >= 75 ? "B" : score >= 60 ? "C" : "D";
  const hasFailed = allChecks.some((c) => c.status === "failed");
  const warnCount = allChecks.filter((c) => c.status === "warn").length;

  const supervisorStatus = (checks) =>
    checks.some((c) => c.status === "failed") ? "failed" : checks.some((c) => c.status === "warn") ? "warn" : "passed";

  const supervisors = [
    { id: "architecture", name: "Mimari Denetmen", status: supervisorStatus(archChecks), checks: archChecks },
    { id: "engineering", name: "Kod & İşlev Denetmeni", status: supervisorStatus(engChecks), checks: engChecks },
    { id: "ux_security", name: "UI/UX & Güvenlik Denetmeni", status: supervisorStatus(uxChecks), checks: uxChecks },
  ];

  const summary = hasFailed
    ? `Denetmen kontrolünde kritik hata bulundu (${score}/100 · ${grade}).`
    : warnCount
      ? `3 Denetmen kontrolü tamamlandı (${score}/100 · ${grade}) · ${warnCount} iyileştirme notu.`
      : `3 Denetmen onayı tam (${score}/100 · ${grade}) · Mimari, Kod ve UI/UX kontrolleri geçti.`;

  const includeJury = kind === "site" || Boolean(blueprint?.contextFlags?.includes("jury"));
  const jury = includeJury ? evaluateAwwwardsJury(cleanHtml, { kind }) : null;

  return {
    score,
    grade,
    passed: !hasFailed,
    summary,
    healed,
    supervisors,
    ...(jury ? { jury } : {}),
    blueprint: blueprint
      ? {
          kind: blueprint.kind,
          sector: blueprint.sector,
          uxArchetype: blueprint.uxArchetype,
          gameBlueprint: blueprint.gameBlueprint,
          autoSkills: blueprint.autoSkills,
          recommendedEffort: blueprint.recommendedEffort,
          policy: blueprint.policy,
        }
      : null,
  };
}

// ---------- Awwwards + /jüri (/jury) 10.0 Puanlama Motoru (%40 Tasarım · %30 Kullanılabilirlik · %20 Yaratıcılık · %10 İçerik) ----------
export function evaluateAwwwardsJury(html, { kind = "site" } = {}) {
  const src = String(html || "");
  const clean = src.replace(/<!--[\s\S]*?-->/g, "");
  const textOnly = clean
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // 1. Tasarım (%40) — Anti-AI-Slop, akışkan tipografi, özel CSS değişkenleri, editoryal ritim
  const customVarCount = new Set((clean.match(/--[a-z0-9-]{2,32}\s*:/gi) || []).map((x) => x.toLowerCase())).size;
  const hasFluidType = /\bclamp\s*\(/i.test(clean);
  const hasEditorialFont = /Playfair|Instrument|Cormorant|Fraunces|Space Grotesk|Syne|Plus Jakarta|Clash|Cabinet|Satoshi|Outfit|DM Serif|Georgia/i.test(clean);
  const genericPurplePink = /#8b5cf6/i.test(clean) && /#ec4899/i.test(clean) && customVarCount < 4;
  const aiSlopFree = !genericPurplePink && (customVarCount >= 4 || hasFluidType);
  const hasFineGrid = /\bgrid-template-columns\b/i.test(clean);

  let designRaw = 5.4;
  if (customVarCount >= 5) designRaw += 1.4;
  else if (customVarCount >= 2) designRaw += 0.7;
  if (hasFluidType) designRaw += 1.2;
  if (hasEditorialFont) designRaw += 0.9;
  if (hasFineGrid) designRaw += 0.7;
  if (!aiSlopFree) designRaw -= 1.6;
  const designScore = Math.max(2.0, Math.min(9.9, Number(designRaw.toFixed(1))));

  // 2. Kullanılabilirlik (%30) — Duyarlı düzen, erişilebilir etiketler, gezinme, iletişim, ölü düğme yok
  const hasViewport = /<meta\b[^>]*name\s*=\s*["']viewport["']/i.test(clean);
  const hasMedia = /@media\s*\(/i.test(clean);
  const hasNav = /<(?:nav|header)\b/i.test(clean);
  const hasFooter = /<footer\b/i.test(clean);
  const hasContact = /\b(iletisim|iletişim|contact|e-posta|eposta|mailto:|tel:|teklif|randevu)\b/i.test(clean);
  const hasA11y = /\baria-label\s*=|\brole\s*=|<label\b/i.test(clean);
  const syntaxErrors = scriptErrors(clean);

  let usabilityRaw = 5.2;
  if (hasViewport && hasMedia) usabilityRaw += 1.4;
  if (hasNav && hasFooter) usabilityRaw += 1.0;
  if (hasContact) usabilityRaw += 0.9;
  if (hasA11y) usabilityRaw += 0.9;
  if (syntaxErrors.length === 0) usabilityRaw += 0.5;
  else usabilityRaw -= 2.2;
  const usabilityScore = Math.max(2.0, Math.min(9.9, Number(usabilityRaw.toFixed(1))));

  // 3. Yaratıcılık & Hareket (%20) — Kinetik koreografi, scroll/pointer etkileşimi, 3B/Canvas/SVG, reduced-motion
  const hasKeyframes = /@keyframes\s+[a-z0-9_-]+/i.test(clean);
  const hasCustomBezier = /cubic-bezier\s*\(/i.test(clean);
  const hasScrollOrObserver = /IntersectionObserver|scrollY|pageYOffset|pointermove|mousemove/i.test(clean);
  const hasCanvasOr3D = /<canvas\b|THREE\.|WebGL|requestAnimationFrame|<svg\b[\s\S]*?viewBox/i.test(clean);
  const hasReducedMotion = /prefers-reduced-motion\s*:\s*reduce/i.test(clean);

  let creativityRaw = 4.8;
  if (hasKeyframes || hasCustomBezier) creativityRaw += 1.3;
  if (hasScrollOrObserver) creativityRaw += 1.4;
  if (hasCanvasOr3D) creativityRaw += 1.5;
  if (hasReducedMotion) creativityRaw += 0.8;
  const creativityScore = Math.max(2.0, Math.min(9.9, Number(creativityRaw.toFixed(1))));

  // 4. İçerik & SEO (%10) — Başlık, meta description, h1/h2 hiyerarşisi, zengin ve gerçekçi metin
  const hasTitle = /<title>[^<]{4,}<\/title>/i.test(clean);
  const hasMetaDesc = /<meta\b[^>]*name\s*=\s*["']description["'][^>]*content\s*=\s*["'][^"']{20,}/i.test(clean);
  const hasH1 = /<h1\b[^>]*>[\s\S]*?<\/h1>/i.test(clean);
  const h2Count = (clean.match(/<h2\b/gi) || []).length;
  const hasLorem = /\blorem ipsum\b/i.test(textOnly);
  const has404OrEmpty = /\b(404|bulunamadi|bulunamadı|bos durum|sonuc yok|sonuç bulunamadı)\b/i.test(clean);

  let contentRaw = 5.0;
  if (hasTitle) contentRaw += 1.0;
  if (hasMetaDesc) contentRaw += 1.3;
  if (hasH1 && h2Count >= 2) contentRaw += 1.2;
  if (textOnly.length >= 450 && !hasLorem) contentRaw += 1.0;
  if (has404OrEmpty) contentRaw += 0.4;
  if (hasLorem) contentRaw -= 1.8;
  const contentScore = Math.max(2.0, Math.min(9.9, Number(contentRaw.toFixed(1))));

  const weighted = designScore * 0.4 + usabilityScore * 0.3 + creativityScore * 0.2 + contentScore * 0.1;
  const totalScore = Number(weighted.toFixed(1));
  const tierLabel =
    totalScore >= 8.5 ? "Site of the Day (SOTD) Adayı" :
    totalScore >= 7.3 ? "Honorable Mention (Mansiyon)" :
    totalScore >= 6.0 ? "Jüri Geliştirme Aşaması" :
    "Temel Taslak";

  const strengths = [];
  if (aiSlopFree) strengths.push("Anti-AI-Slop özgün renk ve tasarım dili");
  if (hasFluidType) strengths.push("Akışkan clamp() editoryal tipografi ölçeği");
  if (hasCanvasOr3D) strengths.push("Etkileşimli 3B / Canvas veya vektörel sahne");
  if (hasScrollOrObserver) strengths.push("Kaydırma ve işaretçi duyarlı kinetik hareket");
  if (hasReducedMotion) strengths.push("prefers-reduced-motion erişilebilir hareket uyumu");
  if (hasMetaDesc && hasH1) strengths.push("Tam SEO meta açıklaması ve başlık hiyerarşisi");

  const candidateMoves = [];
  if (!hasFluidType || !aiSlopFree) {
    candidateMoves.push({
      id: "move-editorial-anti-slop",
      title: "DESIGN.md tipografi ölçeği ve Anti-AI-Slop palet dönüşümü",
      impact: "+0.9 puan",
      weight: 0.95,
      actor: "Dil Modeli (Neon / Carbon)",
      prompt: "Mevcut içerik yapısını koruyarak tasarımı Awwwards editoryal seviyesine taşı: :root altında özgün 60-30-10 DESIGN.md renk değişkenleri tanımla, sıradan gradyanları kaldır, başlıklarda clamp(2.4rem, 5.6vw, 5.2rem) akışkan tipografi ve asimetrik Bento ızgarası uygula."
    });
  }
  if (!hasScrollOrObserver || !hasCanvasOr3D) {
    candidateMoves.push({
      id: "move-kinetic-3d-motion",
      title: "Kinetik scroll koreografisi ve etkileşimli Canvas / spot ışığı katmanı",
      impact: "+0.8 puan",
      weight: 0.85,
      actor: "Dil Modeli + Kinetik Beceri",
      prompt: "Kahraman bölümüne hafif ve 60fps çalışan etkileşimli bir HTML5 Canvas ışık/geometri sahnesi ekle; kartlara fare konumuna duyarlı spot ışığı, kaydırmada IntersectionObserver ile kademeli beliren bölümler ve @media (prefers-reduced-motion: reduce) koruması uygula."
    });
  }
  if (!hasMetaDesc || !hasContact || !has404OrEmpty) {
    candidateMoves.push({
      id: "move-seo-contact-404",
      title: "SEO meta etiketleri, etkileşimli iletişim/teklif ve 404/boş durum tamlığı",
      impact: "+0.6 puan",
      weight: 0.7,
      actor: "Gitmapp Ajanı + Denetmen",
      prompt: "Sayfaya eksiksiz SEO <meta name=\"description\"> ve Open Graph etiketleri, doğrulamalı hızlı iletişim/teklif çekmecesi, zengin altbilgi ve filtre aramalarında şık boş/404 durumu ekle."
    });
  }
  if (!hasReducedMotion || !hasA11y) {
    candidateMoves.push({
      id: "move-a11y-motion-guard",
      title: "Klavye odağı, ARIA etiketleri ve azaltılmış hareket (WCAG AA) cilası",
      impact: "+0.5 puan",
      weight: 0.55,
      actor: "Gitmapp Ajanı (Cerrahi Yama)",
      prompt: "Tüm etkileşimli düğme ve form alanlarına görünür klavye odak halkası ve eksiksiz aria-label ekle; animasyonları @media (prefers-reduced-motion: reduce) altında sarsıntısız tamamlanacak şekilde güncelle."
    });
  }
  if (candidateMoves.length < 2) {
    candidateMoves.push({
      id: "move-micro-case-drawer",
      title: "Derin vaka/ürün inceleme çekmecesi ve mikro-etkileşim cilası",
      impact: "+0.3 puan",
      weight: 0.4,
      actor: "Dil Modeli (Hydrogen / Neon)",
      prompt: "Kartlara tıklandığında sayfa yenilenmeden açılan detaylı inceleme çekmecesi, canlı metrik sayacı ve akıcı sekme geçişleri ekle."
    });
  }
  if (candidateMoves.length < 2) {
    candidateMoves.push({
      id: "move-before-after-impeccable",
      title: "Impeccable tarzı etkileşimli karşılaştırma ve ses/dokunsal geri bildirim katmanı",
      impact: "+0.2 puan",
      weight: 0.35,
      actor: "Dil Modeli (Neon) + Ajan Doğrulaması",
      prompt: "Öne çıkan vaka veya ürün bölümüne sürüklenebilir Öncesi/Sonrası (Before/After) karşılaştırma kaydırıcısı ve klavye ile erişilebilir sahne geçiş göstergesi ekle."
    });
  }

  const missing = [];
  if (!hasMetaDesc) missing.push("SEO meta description etiketi");
  if (!hasFluidType) missing.push("Akışkan clamp() tipografi ölçeği");
  if (!hasScrollOrObserver) missing.push("Scroll / işaretçi koreografisi");
  if (!hasReducedMotion) missing.push("prefers-reduced-motion hareket koruması");
  if (!hasContact) missing.push("İletişim veya dönüşüm (teklif/randevu) bölümü");
  if (!has404OrEmpty) missing.push("Özel 404 veya boş filtre durumu");

  return {
    totalScore,
    maxScore: 10,
    tierLabel,
    aiSlopFree,
    weights: { design: 40, usability: 30, creativity: 20, content: 10 },
    breakdown: [
      { id: "design", label: "Tasarım", weight: 40, score: designScore },
      { id: "usability", label: "Kullanılabilirlik", weight: 30, score: usabilityScore },
      { id: "creativity", label: "Yaratıcılık & Hareket", weight: 20, score: creativityScore },
      { id: "content", label: "İçerik & SEO", weight: 10, score: contentScore },
    ],
    strengths: strengths.slice(0, 5),
    missing,
    topTwoMoves: candidateMoves.sort((a, b) => b.weight - a.weight).slice(0, 2),
    kind,
  };
}

export function registerAntigravityAgent({ route, need }) {
  route("GET", "/api/ai/antigravity-profiles", () => ({
    profiles: ANTIGRAVITY_PROFILES.map(({ matchers, behavior, ...rest }) => rest),
    policies: Object.values(EXECUTION_POLICIES),
    uxArchetypes: UI_UX_ARCHETYPES.map(({ id, name }) => ({ id, name })),
    gameBlueprints: GAME_BLUEPRINTS.map(({ id, name }) => ({ id, name })),
    builtinFlowSkill: ANTIGRAVITY_FLOW_ID,
  }));

  route("POST", "/api/ai/analyze-prompt", ({ body }) => {
    const prompt = typeof body?.prompt === "string" ? body.prompt.slice(0, 4000) : "";
    need(prompt.trim().length > 0, 400, "Analiz edilecek istem metni gerekli.");
    const analysis = analyzePromptIntent({
      prompt,
      goal: typeof body?.goal === "string" ? body.goal.slice(0, 2400) : "",
      kind: body?.kind,
      existing: Boolean(body?.existing),
      explicitSkills: Array.isArray(body?.skills) ? body.skills : [],
      executionPolicy: body?.executionPolicy,
    });
    const { blueprintPrompt, ...publicAnalysis } = analysis;
    return { ok: true, analysis: publicAnalysis };
  });

  route("POST", "/api/ai/jury", ({ body }) => {
    const html = typeof body?.html === "string" ? body.html.slice(0, 1600000) : "";
    need(html.trim().length >= 40, 400, "Jüri değerlendirmesi için incelenecek HTML içeriği gerekli.");
    const jury = evaluateAwwwardsJury(html, { kind: body?.kind || "site" });
    return { ok: true, jury };
  });

  route("POST", "/api/ai/poteto-route", ({ body }) => {
    const goal = typeof body?.goal === "string" ? body.goal.slice(0, 3000) : "";
    need(goal.trim().length > 0 || (Array.isArray(body?.skills) && body.skills.length > 0), 400, "Yönlendirilecek hedef veya seçili beceri gerekli.");
    const routed = routePotetoWorkflow(goal, {
      skills: Array.isArray(body?.skills) ? body.skills : [],
      kind: body?.kind || "app",
    });
    return { ok: true, routed };
  });
}

export const POTETO_WORKFLOWS = Object.freeze([
  {
    id: "statechart-architect",
    name: "Statechart & Mimari Kurulum",
    command: "/poteto mimari",
    principle: "principle-model-the-domain · principle-experience-first",
    summary: "Uygulamayı açık durum makinesi (Statechart), temiz veri katmanı ve gerçekçi başlangıç verisiyle uçtan uca kurar.",
    steps: [
      "Veri varlıklarını ve izinli durum geçişlerini (Statechart) tek merkezde tanımla",
      "Ana çalışma ekranını, filtre/arama akışını ve boş/hata durumlarını kur",
      "Kritik değişmezleri (invariant) idempotent olay işleyicileriyle doğrula"
    ]
  },
  {
    id: "how-why-root-cause",
    name: "How + Why Kök Neden Onarımı",
    command: "/poteto hata",
    principle: "principle-fix-root-causes · principle-prove-it-works",
    summary: "Semptomu gizlemek yerine hatayı tetikleyen veri/durum akışını izole eder, kök nedeni çözer ve regresyon kontrolü bırakır.",
    steps: [
      "Hatayı tetikleyen girdi ve durum geçişini yeniden üret (How & Why)",
      "Etki yarıçapını (Blast Radius) koruyarak yalnız bozuk geçişi onar",
      "Aynı hatanın tekrarlanmadığını self-test senaryosuyla kanıtla"
    ]
  },
  {
    id: "deslop-ux-sharpen",
    name: "Deslop & UI/UX Keskinleştirme",
    command: "/poteto yalinlastir",
    principle: "principle-subtract-before-you-add · principle-minimize-reader-load",
    summary: "Kalabalık kartları, dolgu metinleri ve tek tip AI kalıplarını temizleyip okuma hızını ve etkileşim netliğini yükseltir.",
    steps: [
      "Gereksiz görsel gürültüyü ve tekrar eden konteynerleri çıkar (Subtract)",
      "Birincil kullanıcı eylemini, tipografik hiyerarşiyi ve klavye odağını öne çıkar",
      "WCAG AA kontrast ve mobil dokunma hedeflerini doğrula"
    ]
  },
  {
    id: "formal-invariant-verify",
    name: "Değişmez & Güvenlik Doğrulama",
    command: "/poteto dogrula",
    principle: "principle-boundary-discipline · create-formal-verification-skill",
    summary: "Yarış durumlarını, çift tıklama/kayıt risklerini, yetki sınırlarını ve veri bütünlüğü değişmezlerini sıkılaştırır.",
    steps: [
      "En riskli iş kuralını (bakiye, mühür, kontenjan, yetki) açık değişmez olarak yaz",
      "Çift gönderim, bozuk localStorage ve sınır değerlerini koruma altına al",
      "3'lü Denetmen ve kendi kendini sınayan kontrolle çıktıyı mühürle"
    ]
  }
]);

export function routePotetoWorkflow(goal = "", { skills = [], kind = "app" } = {}) {
  const norm = normalizeTr(goal);
  const chosenSkills = Array.isArray(skills) ? skills.filter((s) => typeof s === "string" && s) : [];

  let workflow = POTETO_WORKFLOWS[0];
  if (/\b(hata|bozuk|calismiyor|cokuyor|bug|fix|neden|sorun|duzelt)\b/.test(norm)) {
    workflow = POTETO_WORKFLOWS[1];
  } else if (/\b(sadelestir|temizle|karmasik|kalabalik|deslop|unslop|cilala|ux|hiyerarsi)\b/.test(norm)) {
    workflow = POTETO_WORKFLOWS[2];
  } else if (/\b(dogrula|guvenlik|owasp|yaris|race|yetki|imza|muhur|denetim|test)\b/.test(norm) || chosenSkills.some((s) => /eimza|guvenlik|denetim/.test(s))) {
    workflow = POTETO_WORKFLOWS[3];
  }

  const intent = analyzePromptIntent({
    prompt: goal || "Modern etkileşimli uygulama geliştir",
    kind,
    explicitSkills: [...new Set([...chosenSkills, "kalite-pstack-poteto"])].slice(0, 5),
    executionPolicy: "auto",
  });

  const skillMeta = intent.effectiveSkillIds
    .map((id) => SKILL_INDEX.find((s) => s.id === id))
    .filter(Boolean)
    .map((s) => ({ id: s.id, name: s.name, kind: s.kind }));

  const composedPrompt = [
    goal.trim() || (skillMeta[0] ? `${skillMeta[0].name} uygulaması geliştir.` : "Etkileşimli modern uygulama geliştir."),
    `Poteto-Mode Akışı (${workflow.name}): ${workflow.steps.join(" → ")}.`,
    skillMeta.length ? `Etkin Beceriler: ${skillMeta.map((s) => s.name).join(" + ")} (@poteto @denetmen).` : "@poteto @denetmen"
  ].join(" ");

  return {
    workflow,
    recommendedKind: intent.kind,
    recommendedEffort: intent.recommendedEffort,
    matchedSkills: skillMeta,
    composedPrompt,
  };
}
