// A2UI v1.0 Kart Kataloğu, Canlı 3B Atmosferler, Hazır Kurulum Paketleri ve İhtiyaç Keşfi
// Gitmapp Kişisel Ajan Stüdyosu için bildirimsel, XSS-güvenli arayüz şeması.
import crypto from "node:crypto";

export const A2UI_CARD_TYPES = Object.freeze([
  "briefing",
  "mail_summary",
  "note",
  "visual",
  "suggestion",
  "notice",
  "module",
  "preview_publish",
  "connector_setup",
  "approval"
]);

const CARD_TYPE_SET = new Set(A2UI_CARD_TYPES);

export const AGENT_ATMOSPHERES = Object.freeze([
  Object.freeze({
    id: "aurora",
    name: "Aurora",
    tagline: "Camgöbeği ve kuzey ışığı derinliği",
    accent: "#38bdf8",
    colors: Object.freeze(["#38bdf8", "#818cf8", "#c084fc"]),
    backdrop: "radial-gradient(circle at 30% 20%, rgba(56,189,248,0.22), rgba(129,140,248,0.12) 48%, rgba(10,14,26,0.96))"
  }),
  Object.freeze({
    id: "safir",
    name: "Safir",
    tagline: "Derin odak ve kurumsal netlik",
    accent: "#2563eb",
    colors: Object.freeze(["#2563eb", "#60a5fa", "#0ea5e9"]),
    backdrop: "radial-gradient(circle at 35% 22%, rgba(37,99,235,0.26), rgba(14,165,233,0.12) 50%, rgba(9,13,24,0.96))"
  }),
  Object.freeze({
    id: "amber",
    name: "Amber",
    tagline: "Sıcak asistan enerjisi ve hızlı aksiyon",
    accent: "#f59e0b",
    colors: Object.freeze(["#f59e0b", "#fb923c", "#fde047"]),
    backdrop: "radial-gradient(circle at 30% 25%, rgba(245,158,11,0.24), rgba(251,146,60,0.11) 50%, rgba(17,13,10,0.96))"
  }),
  Object.freeze({
    id: "minimal",
    name: "Minimal",
    tagline: "Sakin, gümüş tonlu dingin çalışma alanı",
    accent: "#94a3b8",
    colors: Object.freeze(["#94a3b8", "#cbd5e1", "#64748b"]),
    backdrop: "radial-gradient(circle at 32% 22%, rgba(148,163,184,0.20), rgba(100,116,139,0.10) 52%, rgba(15,17,21,0.96))"
  })
]);

const ATMOSPHERE_IDS = new Set(AGENT_ATMOSPHERES.map((a) => a.id));

export function clipPlainText(value, max = 300) {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000b-\u001f<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function sanitizeVisualUrl(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return "";
  if (/^data:image\/(?:png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/i.test(s) && s.length <= 2_100_000) {
    return s;
  }
  if (/^(?:brand|pwa)\/[A-Za-z0-9._/-]+\.(?:png|jpe?g|webp|svg)$/i.test(s) && !s.includes("..")) {
    return s;
  }
  return "";
}

function cleanAction(act, idx) {
  if (!act || typeof act !== "object") return null;
  const label = clipPlainText(act.label || "Devam Et", 48);
  if (!label) return null;
  const kind = ["command", "approve", "reject", "open_view", "open_url", "publish_preview", "connect", "dismiss"].includes(act.kind)
    ? act.kind
    : "command";
  const rawUrl = String(act.url || "").trim();
  const safeUrl = /^https?:\/\/[^\s"'<>]{4,400}$/i.test(rawUrl) ? rawUrl : "";
  return {
    id: clipPlainText(act.id || `act_${idx + 1}`, 40),
    label,
    kind,
    tone: ["primary", "success", "danger", "ghost"].includes(act.tone) ? act.tone : "ghost",
    command: act.command ? clipPlainText(act.command, 240) : "",
    target: act.target ? clipPlainText(act.target, 80) : "",
    ...(safeUrl ? { url: safeUrl } : {})
  };
}

function cleanKpi(k) {
  if (!k || typeof k !== "object") return null;
  const label = clipPlainText(k.label, 40);
  const value = clipPlainText(k.value, 40);
  if (!label && !value) return null;
  return {
    label: label || "Ölçüm",
    value: value || "0",
    ...(k.raw !== undefined && Number.isFinite(Number(k.raw)) ? { raw: Number(k.raw) } : {})
  };
}

function cleanItem(item) {
  if (typeof item === "string") {
    const text = clipPlainText(item, 220);
    return text ? { title: text, subtitle: "", badge: "", status: "acik" } : null;
  }
  if (!item || typeof item !== "object") return null;
  const title = clipPlainText(item.title || item.subject || item.label || item.name, 140);
  if (!title) return null;
  return {
    ...(item.id ? { id: clipPlainText(item.id, 48) } : {}),
    title,
    subtitle: clipPlainText(item.subtitle || item.summary || item.from || item.detail || item.created || "", 200),
    badge: clipPlainText(item.badge || item.priority || item.status || "", 32),
    status: clipPlainText(item.status || "acik", 32),
    ...(Number.isFinite(Number(item.amountKurus)) ? { amountKurus: Number(item.amountKurus) } : {}),
    ...(item.tone && ["ok", "warn", "info", "danger"].includes(item.tone) ? { tone: item.tone } : {})
  };
}

function cleanMeta(rawMeta) {
  if (!rawMeta || typeof rawMeta !== "object" || Array.isArray(rawMeta)) return {};
  const out = {};
  for (const key of ["moduleId", "approvalId", "kind", "version", "evolvedField", "highlightId", "previewTitle", "previewSummary", "previewSlug", "liveUrl", "packId", "atmosphere"]) {
    if (rawMeta[key] !== undefined && rawMeta[key] !== null) {
      out[key] = typeof rawMeta[key] === "number" ? rawMeta[key] : clipPlainText(rawMeta[key], 360);
    }
  }
  if (Array.isArray(rawMeta.highlights)) {
    out.highlights = rawMeta.highlights.slice(0, 6).map((h) => clipPlainText(h, 120)).filter(Boolean);
  }
  if (rawMeta.connectors && typeof rawMeta.connectors === "object") {
    out.connectors = {
      google: !!rawMeta.connectors.google,
      crm: !!rawMeta.connectors.crm,
      erp: !!rawMeta.connectors.erp,
      webPublish: !!rawMeta.connectors.webPublish
    };
  }
  if (Array.isArray(rawMeta.fields)) {
    out.fields = rawMeta.fields.slice(0, 12).map((f) => ({
      key: clipPlainText(f?.key, 40),
      label: clipPlainText(f?.label, 48),
      type: clipPlainText(f?.type || "text", 24)
    })).filter((f) => f.key || f.label);
  }
  if (Array.isArray(rawMeta.records)) {
    out.records = rawMeta.records.slice(0, 20).map((r) => ({
      id: clipPlainText(r?.id, 48),
      title: clipPlainText(r?.title, 140),
      status: clipPlainText(r?.status || "acik", 30),
      amountKurus: Number.isFinite(Number(r?.amountKurus)) ? Number(r.amountKurus) : 0,
      created: clipPlainText(r?.created || "", 40)
    })).filter((r) => r.id && r.title);
  }
  return out;
}

export function normalizeA2UISurface(raw = {}) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const type = CARD_TYPE_SET.has(src.type) ? src.type : "briefing";
  const visualSrc = src.visual && typeof src.visual === "object" ? src.visual : null;
  const visualUrl = visualSrc ? sanitizeVisualUrl(visualSrc.url || visualSrc.data || "") : "";
  const visual = visualUrl
    ? {
        url: visualUrl,
        alt: clipPlainText(visualSrc?.alt || src.title || "Ajan görseli", 120),
        caption: clipPlainText(visualSrc?.caption || "", 160),
        style: clipPlainText(visualSrc?.style || "", 32)
      }
    : null;

  return {
    version: "1.0",
    id: clipPlainText(src.id || ("a2ui-" + crypto.randomUUID().slice(0, 8)), 48),
    type,
    badge: clipPlainText(src.badge || "Canlı A2UI Kartı", 48),
    title: clipPlainText(src.title || "Kişisel Ajan Özeti", 120),
    subtitle: clipPlainText(src.subtitle || src.summary || "", 240),
    kpis: (Array.isArray(src.kpis) ? src.kpis : []).map(cleanKpi).filter(Boolean).slice(0, 6),
    items: (Array.isArray(src.items) ? src.items : []).map(cleanItem).filter(Boolean).slice(0, 20),
    visual,
    actions: (Array.isArray(src.actions) ? src.actions : []).map(cleanAction).filter(Boolean).slice(0, 5),
    requiresApproval: src.requiresApproval !== undefined ? Boolean(src.requiresApproval) : (type === "approval" || type === "preview_publish"),
    meta: cleanMeta(src.meta)
  };
}

export const READY_AGENT_PACKS = Object.freeze([
  Object.freeze({
    id: "yonetici-mail",
    name: "Yönetici & E-Posta Ajanı",
    roleTitle: "Sabah Brifingi, Mail ve Toplantı Koordinatörü",
    category: "yonetici",
    tagline: "Gelen kutunu acil/önemli olarak ayırır, toplantı notlarından aksiyon çıkarır ve Google Takvimle senkronlar.",
    atmosphere: "aurora",
    stylePreset: "mascot3d",
    accent: "#38bdf8",
    voiceStyle: "yonetici",
    connectors: Object.freeze({ google: true, crm: true, erp: false, webPublish: false }),
    nanoPrompt: "Futuristic calm translucent cyan and indigo 3D glass owl mascot assistant holding a floating holographic envelope, studio rim lighting, clean dark background",
    voiceExamples: Object.freeze([
      "Bugünkü mailleri özetle ve acil olanları öne çıkar",
      "Toplantı notu al: Yarın saat 10:00 finans sunumu",
      "Önemli aksiyonlardan yeni takip modülü kur"
    ]),
    starterModules: Object.freeze([
      {
        slug: "mail-ozetleri",
        title: "E-Posta Özetleri & Aksiyonlar",
        kind: "mail",
        description: "Acil ve önemli e-posta özetleri",
        fields: [
          { key: "gonderen", label: "Gönderen", type: "text" },
          { key: "oncelik", label: "Öncelik", type: "status", options: ["Acil", "Normal", "Bilgi"] },
          { key: "aksiyon", label: "Sonraki Adım", type: "text" }
        ],
        kpis: [{ label: "Taranan Mail", op: "count" }, { label: "Acil Aksiyon", op: "open" }]
      },
      {
        slug: "yonetici-notlari",
        title: "Toplantı & Karar Notları",
        kind: "task",
        description: "Sesli alınan yönetici notları ve kararlar",
        fields: [
          { key: "sorumlu", label: "Sorumlu", type: "text" },
          { key: "termin", label: "Termin", type: "date" }
        ],
        kpis: [{ label: "Açık Karar", op: "open" }, { label: "Toplam Not", op: "count" }]
      }
    ]),
    demoCards: Object.freeze([
      normalizeA2UISurface({
        id: "demo-ym-1",
        type: "mail_summary",
        badge: "Sabah Brifingi · Gmail Bağlı",
        title: "Bugünün Öncelikli Postaları",
        subtitle: "14 yeni ileti tarandı; 2 acil konu hızlı yanıt bekliyor.",
        kpis: [{ label: "Acil İleti", value: "2" }, { label: "Açık Karar", value: "4" }],
        items: [
          { title: "Acil: Anadolu Klinik Sözleşme Onayı", subtitle: "finans@anadoluklinik.com · Son imza ve alan adı teyidi bekleniyor", badge: "Acil", tone: "warn" },
          { title: "Toplantı: Haftalık Ürün Yol Haritası", subtitle: "ekip@gitmapp.com · Saat 14:30 sunum taslağı hazır", badge: "Önemli", tone: "info" }
        ],
        actions: [
          { id: "reply", label: "Yanıt Taslağı Hazırla", kind: "command", tone: "primary", command: "Anadolu Klinik mailine yanıt taslağı hazırla" },
          { id: "note", label: "Notlara Kaydet", kind: "command", tone: "ghost", command: "Toplantı notu al: Anadolu Klinik sözleşme takibi" }
        ]
      }),
      normalizeA2UISurface({
        id: "demo-ym-2",
        type: "suggestion",
        badge: "Proaktif Öneri",
        title: "Tekrarlayan Fatura Mailleri Algılandı",
        subtitle: "Son 3 günde 3 farklı tedarik faturası geldi; otomatik gider kaydı kuralı açayım mı?",
        items: [{ title: "Her fatura mailini ERP taslağına çevir (onaylı)", badge: "Öneri", tone: "info" }],
        actions: [{ id: "auto", label: "Takip Modülünü Kur", kind: "command", tone: "primary", command: "Fatura takip modülü kur" }]
      })
    ])
  }),
  Object.freeze({
    id: "kobi-crm-erp",
    name: "KOBİ CRM + ERP Ajanı",
    roleTitle: "Satış Fırsatı, Tahsilat ve Nakit Akışı Uzmanı",
    category: "erp",
    tagline: "Konuşarak müşteri kaydı açar, teklif tutarlarını ve giderleri ölçer, tek tıkla teklif web sayfası üretir.",
    atmosphere: "safir",
    stylePreset: "mascot3d",
    accent: "#2563eb",
    voiceStyle: "kurumsal",
    connectors: Object.freeze({ google: true, crm: true, erp: true, webPublish: true }),
    nanoPrompt: "Sleek sapphire blue 3D translucent geometric core orb mascot with subtle golden orbit rings, minimalist studio lighting, dark navy background",
    voiceExamples: Object.freeze([
      "Anadolu Dental için 45.000 TL CRM fırsatı ekle",
      "18.500 TL bulut sunucu gideri kaydet",
      "Müşteriye özel web teklif sayfası yap"
    ]),
    starterModules: Object.freeze([
      {
        slug: "crm-firsatlar",
        title: "CRM Müşteri & Fırsatlar",
        kind: "crm",
        description: "Müşteri görüşmeleri ve teklif hunisi",
        fields: [
          { key: "yetkili", label: "Yetkili", type: "text" },
          { key: "asama", label: "Aşama", type: "status", options: ["Yeni", "Demo", "Teklif", "Kazanıldı"] }
        ],
        kpis: [{ label: "Aktif Fırsat", op: "open" }, { label: "Toplam Tutar", op: "sum" }]
      },
      {
        slug: "erp-finans",
        title: "ERP Nakit Akışı & Tahsilat",
        kind: "erp",
        description: "Gelir, gider ve tahsilat takibi",
        fields: [
          { key: "tur", label: "Tür", type: "status", options: ["Gelir", "Gider", "Tahsilat"] },
          { key: "kategori", label: "Kategori", type: "text" }
        ],
        kpis: [{ label: "Kayıt", op: "count" }, { label: "Hacim", op: "sum" }]
      }
    ]),
    demoCards: Object.freeze([
      normalizeA2UISurface({
        id: "demo-kce-1",
        type: "briefing",
        badge: "CRM & ERP · Canlı",
        title: "Bugünün İş Özeti",
        subtitle: "4 yeni satış fırsatı ve güncel nakit akışı tek bakışta hazır.",
        kpis: [{ label: "Aktif Fırsat", value: "4" }, { label: "Teklif Hacmi", value: "68.500 ₺" }, { label: "Net Nakit", value: "+42.100 ₺" }],
        items: [
          { title: "Anadolu Dental · Web + Randevu Sistemi", subtitle: "Teklif aşaması · 45.000 ₺", badge: "Teklif", tone: "info" },
          { title: "Mavi Lojistik · Saha Takip", subtitle: "Demo tamamlandı · 23.500 ₺", badge: "Sıcak", tone: "ok" }
        ],
        actions: [
          { id: "web", label: "Teklif Sayfası Hazırla", kind: "command", tone: "primary", command: "Anadolu Dental için teklif web sayfası yap" }
        ]
      })
    ])
  }),
  Object.freeze({
    id: "eticaret-siparis",
    name: "E-Ticaret & Sipariş Gözcüsü",
    roleTitle: "Sipariş, Stok Uyarısı ve Kampanya Asistanı",
    category: "crm",
    tagline: "Günlük siparişleri özetler, kritik stok düşüşlerini yakalar ve Nano Banana ile ürün görseli hazırlar.",
    atmosphere: "amber",
    stylePreset: "sticker",
    accent: "#f59e0b",
    voiceStyle: "enerjik",
    connectors: Object.freeze({ google: false, crm: true, erp: true, webPublish: true }),
    nanoPrompt: "Warm golden amber playful 3D glass cube buddy mascot with glowing emerald checkmark badge, soft rim light, dark background",
    voiceExamples: Object.freeze([
      "24.000 TL günlük online sipariş kaydet",
      "Stok modülünü geliştir: kritik eşik alanı ekle",
      "Yeni ürün lansmanı için web sayfası hazırla"
    ]),
    starterModules: Object.freeze([
      {
        slug: "siparis-akisi",
        title: "Sipariş & Teslimat Takibi",
        kind: "erp",
        description: "Günlük sipariş ve kargo durumu",
        fields: [
          { key: "kanal", label: "Kanal", type: "text" },
          { key: "durum", label: "Durum", type: "status", options: ["Yeni", "Hazırlanıyor", "Kargoda", "Teslim"] }
        ],
        kpis: [{ label: "Açık Sipariş", op: "open" }, { label: "Ciro", op: "sum" }]
      }
    ]),
    demoCards: Object.freeze([
      normalizeA2UISurface({
        id: "demo-ec-1",
        type: "module",
        badge: "E-Ticaret · Amber Mod",
        title: "Sipariş & Kritik Stok Özeti",
        subtitle: "3 yeni sipariş bekliyor; 1 üründe kritik stok sinyali var.",
        kpis: [{ label: "Açık Sipariş", value: "3" }, { label: "Günlük Ciro", value: "19.800 ₺" }],
        items: [
          { title: "Sipariş #1042 · İstanbul Kadıköy", subtitle: "Kargoya hazır · 4.200 ₺", badge: "Yeni", tone: "ok" },
          { title: "Kritik Stok: Özel Kutu Ambalaj", subtitle: "Kalan: 12 adet · Tedarik önerisi hazır", badge: "Uyarı", tone: "warn" }
        ],
        actions: [
          { id: "evolve", label: "Kargo Takip Alanı Ekle", kind: "command", tone: "primary", command: "Modülü geliştir: kargo takip kodu alanı ekle" }
        ]
      })
    ])
  }),
  Object.freeze({
    id: "saha-satis",
    name: "Saha Satış & Demo Ajanı",
    roleTitle: "Mobil Müşteri Ziyareti ve Teklif Ajanı",
    category: "saha",
    tagline: "Müşteri ziyaretinden sesle not alır, anında canlı demo web sayfası kurar ve ödeme onayı hazırlar.",
    atmosphere: "safir",
    stylePreset: "mascot3d",
    accent: "#0ea5e9",
    voiceStyle: "enerjik",
    connectors: Object.freeze({ google: true, crm: true, erp: false, webPublish: true }),
    nanoPrompt: "Electric sky blue futuristic 3D compass sphere AI companion mascot floating with soft glowing orbit ring, dark slate background",
    voiceExamples: Object.freeze([
      "Kadıköy Klinik 35.000 TL demo fırsatı ekle",
      "Müşteriye özel randevu web sayfası yap",
      "Bugünkü saha özetini ekrana getir"
    ]),
    starterModules: Object.freeze([
      {
        slug: "saha-ziyaretler",
        title: "Saha Ziyaret & Demo Kayıtları",
        kind: "crm",
        description: "Ziyaret notları, canlı demo ve teklif adımları",
        fields: [
          { key: "bolge", label: "Bölge", type: "text" },
          { key: "durum", label: "Durum", type: "status", options: ["Görüşme", "Demo", "Teklif", "Teslim"] }
        ],
        kpis: [{ label: "Açık Ziyaret", op: "open" }, { label: "Toplam Teklif", op: "sum" }]
      }
    ]),
    demoCards: Object.freeze([
      normalizeA2UISurface({
        id: "demo-ss-1",
        type: "preview_publish",
        badge: "Anlık Web Çözümü · İnsan Onaylı",
        title: "Kadıköy Klinik · Mobil Randevu Sayfası",
        subtitle: "Müşteri isteğine göre mobil uyumlu randevu sayfası ve CRM kaydı hazırlandı.",
        kpis: [{ label: "Mobil Skor", value: "100/100" }, { label: "CRM Bağlantısı", value: "Hazır" }],
        items: [
          { title: "Tek dokunuşla randevu formu + WhatsApp yönlendirme", badge: "Önizleme", tone: "ok" },
          { title: "Yayın öncesi insan onayı bekleniyor", badge: "Güvenli", tone: "info" }
        ],
        requiresApproval: true,
        actions: [
          { id: "pub", label: "Onayla ve Yayınla", kind: "approve", tone: "success" }
        ],
        meta: { previewTitle: "Kadıköy Klinik Randevu", previewSlug: "kadikoy-klinik-randevu" }
      })
    ])
  }),
  Object.freeze({
    id: "kisisel-koc",
    name: "Kişisel Yaşam & Odak Ajanı",
    roleTitle: "Günlük Plan, Sesli Not ve Alışkanlık Koçu",
    category: "kisisel",
    tagline: "Dağınık düşünceleri sesle notlara ve hedeflere dönüştürür; Google Takvimle güne sade bir akış kurar.",
    atmosphere: "minimal",
    stylePreset: "appicon",
    accent: "#94a3b8",
    voiceStyle: "sakin",
    connectors: Object.freeze({ google: true, crm: false, erp: false, webPublish: false }),
    nanoPrompt: "Calm pearl silver and soft ice glass 3D pebble mascot emitting gentle harmonic light waves, ultra minimalist dark charcoal background",
    voiceExamples: Object.freeze([
      "Sesli not kaydet: Akşam 19:00 yürüyüş ve kitap okuma",
      "Bana günlük odak ve harcama takip modülü kur",
      "Haftalık kişisel ölçüm özetimi göster"
    ]),
    starterModules: Object.freeze([
      {
        slug: "gunluk-odak",
        title: "Günlük Odak & Alışkanlıklar",
        kind: "custom",
        description: "Kişisel hedefler, sesli notlar ve günlük ölçüm",
        fields: [
          { key: "etiket", label: "Kategori", type: "text" },
          { key: "puan", label: "Ölçüm", type: "number" }
        ],
        kpis: [{ label: "Toplam Kayıt", op: "count" }, { label: "Açık Hedef", op: "open" }]
      }
    ]),
    demoCards: Object.freeze([
      normalizeA2UISurface({
        id: "demo-kk-1",
        type: "note",
        badge: "Kişisel Koç · Minimal",
        title: "Günün Sade Odak Planı",
        subtitle: "3 öncelikli hedef seçildi; akşam 20:00 özet hatırlatması aktif.",
        kpis: [{ label: "Tamamlanan", value: "2 / 3" }, { label: "Odak Süresi", value: "90 dk" }],
        items: [
          { title: "Proje mimari notlarını gözden geçir", badge: "Tamam", tone: "ok" },
          { title: "45 dk akşam yürüyüşü", badge: "Sırada", tone: "info" }
        ]
      })
    ])
  }),
  Object.freeze({
    id: "kreator-web",
    name: "Kreatör, Nano Banana & Web Ajanı",
    roleTitle: "Görsel Kimlik ve Anlık Web Yayın Uzmanı",
    category: "ozel",
    tagline: "Nano Banana ile ürün/marka görselleri üretir, saniyeler içinde vitrin web sayfası kurar ve yayına hazırlar.",
    atmosphere: "aurora",
    stylePreset: "sticker",
    accent: "#c084fc",
    voiceStyle: "yaratici",
    connectors: Object.freeze({ google: true, crm: false, erp: false, webPublish: true }),
    nanoPrompt: "Playful iridescent violet and mint 3D creative studio mascot orb holding a glowing brush prism, editorial studio rim light, dark background",
    voiceExamples: Object.freeze([
      "Yeni marka lansmanım için web sayfası tasarla",
      "Görsel içerik takvimi modülü kur",
      "Öne çıkan fikirleri özetle"
    ]),
    starterModules: Object.freeze([
      {
        slug: "icerik-takvimi",
        title: "Görsel & Web Yayın Akışı",
        kind: "custom",
        description: "Nano Banana görselleri ve hızlı web lansmanları",
        fields: [
          { key: "kanal", label: "Platform", type: "text" },
          { key: "durum", label: "Durum", type: "status", options: ["Taslak", "Hazır", "Yayında"] }
        ],
        kpis: [{ label: "Üretilen İçerik", op: "count" }, { label: "Taslak", op: "open" }]
      }
    ]),
    demoCards: Object.freeze([
      normalizeA2UISurface({
        id: "demo-kw-1",
        type: "visual",
        badge: "Nano Banana × Kreatör",
        title: "Marka Görseli & Vitrin Hazır",
        subtitle: "Konuşarak ürettiğin görseli doğrudan yeni web sayfasına yerleştirebilirsin.",
        visual: { url: "brand/ecosystem/dot-ecosystem-hero.jpg", alt: "Kreatör Ajanı Örnek Sahnesi", caption: "Nano Banana stüdyo önizlemesi" },
        actions: [
          { id: "mkweb", label: "Bu Görselle Web Sayfası Kur", kind: "command", tone: "primary", command: "Yeni ürün lansman web sayfası yap" }
        ]
      })
    ])
  })
]);

export function findReadyPack(packId) {
  return READY_AGENT_PACKS.find((p) => p.id === packId) || null;
}

export function normalizeAtmosphere(value) {
  const key = String(value || "").trim().toLowerCase();
  return ATMOSPHERE_IDS.has(key) ? key : "aurora";
}

export const MOBILE_COLOR_PALETTES = Object.freeze([
  Object.freeze({
    id: "okyanus",
    name: "Okyanus & Mercan",
    tagline: "Elektrik camgöbeği, derin kobalt ve sıcak mercan enerjisi",
    accent: "#06b6d4",
    accent2: "#2563eb",
    accent3: "#ff6b4a",
    darkBg: "#061120",
    lightBg: "#f2f7ff",
    swatches: Object.freeze(["#06b6d4", "#2563eb", "#ff6b4a"])
  }),
  Object.freeze({
    id: "gunes",
    name: "Güneş & Kehribar",
    tagline: "Canlı altın, mandalina ve mercan parıltısı",
    accent: "#f59e0b",
    accent2: "#f97316",
    accent3: "#fb7185",
    darkBg: "#150e08",
    lightBg: "#fff8f0",
    swatches: Object.freeze(["#f59e0b", "#f97316", "#fb7185"])
  }),
  Object.freeze({
    id: "zumrut",
    name: "Zümrüt & Safir",
    tagline: "Parlak zümrüt yeşili, deniz turkuazı ve net safir",
    accent: "#10b981",
    accent2: "#0ea5e9",
    accent3: "#f59e0b",
    darkBg: "#051411",
    lightBg: "#f0fbf6",
    swatches: Object.freeze(["#10b981", "#0ea5e9", "#f59e0b"])
  }),
  Object.freeze({
    id: "kuzey",
    name: "Kuzey Işığı",
    tagline: "Işıltılı gök mavisi, akuamarin ve canlı kobalt",
    accent: "#38bdf8",
    accent2: "#14b8a6",
    accent3: "#3b82f6",
    darkBg: "#07101f",
    lightBg: "#f1f9ff",
    swatches: Object.freeze(["#38bdf8", "#14b8a6", "#3b82f6"])
  }),
  Object.freeze({
    id: "mercan",
    name: "Mercan & Gün Batımı",
    tagline: "Cesur mercan kırmızısı, sıcak kayısı ve elektrik turkuaz",
    accent: "#f43f5e",
    accent2: "#fb923c",
    accent3: "#06b6d4",
    darkBg: "#170a10",
    lightBg: "#fff4f6",
    swatches: Object.freeze(["#f43f5e", "#fb923c", "#06b6d4"])
  }),
  Object.freeze({
    id: "gunduz",
    name: "Ferah Gündüz",
    tagline: "Canlı gök mavisi, taze zümrüt ve sıcak turuncu dokunuş",
    accent: "#0284c7",
    accent2: "#059669",
    accent3: "#ea580c",
    darkBg: "#091526",
    lightBg: "#f4f9ff",
    swatches: Object.freeze(["#0284c7", "#059669", "#ea580c"])
  })
]);

const MOBILE_PALETTE_MAP = new Map(MOBILE_COLOR_PALETTES.map((p) => [p.id, p]));

export function resolveMobileColorPalette({ colorPalette = "", templateId = "", atmosphere = "", category = "" } = {}) {
  const direct = MOBILE_PALETTE_MAP.get(String(colorPalette || "").trim().toLowerCase());
  if (direct) return direct;
  const tpl = MOBILE_UI_MAP.get(String(templateId || "").trim());
  if (tpl?.colorPalette && MOBILE_PALETTE_MAP.has(tpl.colorPalette)) {
    return MOBILE_PALETTE_MAP.get(tpl.colorPalette);
  }
  const cat = String(category || "").trim().toLowerCase();
  if (cat === "saha") return MOBILE_PALETTE_MAP.get("okyanus");
  if (cat === "erp" || cat === "crm") return MOBILE_PALETTE_MAP.get("zumrut");
  if (cat === "creator" || cat === "ozel") return MOBILE_PALETTE_MAP.get("mercan");
  if (cat === "kisisel") return MOBILE_PALETTE_MAP.get("gunduz");
  const atmo = String(atmosphere || "").trim().toLowerCase();
  if (atmo === "amber") return MOBILE_PALETTE_MAP.get("gunes");
  if (atmo === "safir") return MOBILE_PALETTE_MAP.get("okyanus");
  if (atmo === "minimal") return MOBILE_PALETTE_MAP.get("gunduz");
  return MOBILE_PALETTE_MAP.get("kuzey");
}

export const MOBILE_UI_TEMPLATES = Object.freeze([
  Object.freeze({
    id: "orb-ses",
    name: "Canlı Ses & Kuzey Işığı",
    tagline: "Işıltılı etkileşimli ses küresi, atmosferik arka plan ve canlı özet kartları",
    surfaceTheme: "dark",
    colorPalette: "kuzey",
    emblem: "orb",
    density: "ferah",
    showOrb: true,
    showKpis: true,
    tabs: Object.freeze(["Ana", "Konuş", "İşler", "Bulut"]),
    bestFor: Object.freeze(["yonetici-mail", "kisisel-koc"]),
    quickActions: Object.freeze([
      Object.freeze({ label: "Günü Özetle", command: "Bugünkü durumu ve KPI özetini ekrana getir" }),
      Object.freeze({ label: "Mailleri Oku", command: "Bugünkü mailleri özetle" }),
      Object.freeze({ label: "Hızlı Not Al", command: "Toplantı notu al: Günün önemli kararları" })
    ])
  }),
  Object.freeze({
    id: "komuta-kart",
    name: "Yönetici Komuta Kartları",
    tagline: "Zümrüt-safir telemetri şeridi, öncelikli posta/onay akışı ve güçlü yönetim kartları",
    surfaceTheme: "dark",
    colorPalette: "zumrut",
    emblem: "command",
    density: "kompakt",
    showOrb: true,
    showKpis: true,
    tabs: Object.freeze(["Özet", "Ajan", "Modüller", "Bulut"]),
    bestFor: Object.freeze(["kobi-crm-erp"]),
    quickActions: Object.freeze([
      Object.freeze({ label: "KPI Ölç", command: "Durumu ölç ve KPI özetini ekrana getir" }),
      Object.freeze({ label: "Acil Mailler", command: "Bugünkü mailleri özetle" }),
      Object.freeze({ label: "Teklif Sayfası Yap", command: "Müşterilerim için mobil teklif web sayfası yap" })
    ])
  }),
  Object.freeze({
    id: "saha-hizli",
    name: "Saha & Hızlı İşlem Paneli",
    tagline: "Canlı okyanus-mercan aksiyon karoları, tek elle hızlı sesli komut ve net saha özeti",
    surfaceTheme: "dark",
    colorPalette: "okyanus",
    emblem: "compass",
    density: "ferah",
    showOrb: false,
    showKpis: true,
    tabs: Object.freeze(["Hızlı", "Kayıtlar", "Ajan", "Bulut"]),
    bestFor: Object.freeze(["saha-satis", "eticaret-siparis"]),
    quickActions: Object.freeze([
      Object.freeze({ label: "Yeni Kayıt Ekle", command: "Yeni müşteri ziyareti ve notu ekle" }),
      Object.freeze({ label: "Sorun Çözücü", command: "Stok ve teslimat gecikmesi sorunu yaşıyorum, çözüm kur" }),
      Object.freeze({ label: "Günlük Ölçüm", command: "Durumu ölç ve KPI özetini ekrana getir" })
    ])
  }),
  Object.freeze({
    id: "vitrin-kreator",
    name: "Kreatör & Müşteri Vitrini",
    tagline: "Mercan-gün batımı stüdyo atmosferi, canlı vitrin kartları ve anında sayfa üretici",
    surfaceTheme: "dark",
    colorPalette: "mercan",
    emblem: "prism",
    density: "ferah",
    showOrb: true,
    showKpis: false,
    tabs: Object.freeze(["Vitrin", "Sayfalar", "Ajan", "Bulut"]),
    bestFor: Object.freeze(["kreator-web"]),
    quickActions: Object.freeze([
      Object.freeze({ label: "Web Sayfası Yap", command: "Yeni ürün lansman web sayfası yap" }),
      Object.freeze({ label: "Vitrin Özeti", command: "Durumu ölç ve KPI özetini ekrana getir" })
    ])
  }),
  Object.freeze({
    id: "gunduz-sade",
    name: "Ferah Gündüz & Odak",
    tagline: "Işıltılı gündüz zemini, canlı gök mavisi-zümrüt vurgular ve yüksek okunabilirlik",
    surfaceTheme: "light",
    colorPalette: "gunduz",
    emblem: "sun",
    density: "ferah",
    showOrb: true,
    showKpis: true,
    tabs: Object.freeze(["Bugün", "Notlar", "Ajan", "Bulut"]),
    bestFor: Object.freeze(["kisisel", "beginner"]),
    quickActions: Object.freeze([
      Object.freeze({ label: "Bugünü Planla", command: "Bugünkü öncelikli görevleri özetle" }),
      Object.freeze({ label: "Hızlı Not", command: "Toplantı notu al: Bugün tamamlanacak adımlar" })
    ])
  })
]);

const MOBILE_UI_MAP = new Map(MOBILE_UI_TEMPLATES.map((t) => [t.id, t]));

export function recommendMobileUiTemplate({ packId = "", category = "", goal = "" } = {}) {
  const g = String(goal || "").toLocaleLowerCase("tr");
  if (/(gündüz|gunduz|aydınlık|aydinlik|açık\s*tema|acik\s*tema|sade|acemi|kolay)/i.test(g)) {
    return MOBILE_UI_MAP.get("gunduz-sade");
  }
  if (/(saha|ziyaret|sipariş|siparis|stok|kurye|restoran|kafe|mağaza|magaza|hızlı\s*işlem)/i.test(g) || packId === "saha-satis" || packId === "eticaret-siparis") {
    return MOBILE_UI_MAP.get("saha-hizli");
  }
  if (/(crm|erp|finans|tahsilat|fatura|komuta|kpi|rapor|satış|satis|müşteri|musteri)/i.test(g) || packId === "kobi-crm-erp" || category === "crm" || category === "erp") {
    return MOBILE_UI_MAP.get("komuta-kart");
  }
  if (/(vitrin|kreatör|kreator|web\s*sayfa|tasarım|tasarim|görsel|gorsel|nano\s*banana)/i.test(g) || packId === "kreator-web" || category === "creator") {
    return MOBILE_UI_MAP.get("vitrin-kreator");
  }
  return MOBILE_UI_MAP.get("orb-ses");
}

export const MOBILE_AI_MODELS = Object.freeze([
  Object.freeze({
    id: "auto",
    name: "Otomatik (Akıllı)",
    shortName: "Otomatik",
    provider: "Çoklu Sağlayıcı",
    badge: "Önerilen",
    tagline: "Göreve göre en hızlı ve verimli modeli otomatik seçer"
  }),
  Object.freeze({
    id: "gemini-4-neon",
    name: "Gemini 4 Neon",
    shortName: "Gemini 4",
    provider: "Google",
    badge: "Ultra Hızlı",
    tagline: "Düşük gecikmeli canlı sesli yanıtlar ve anlık günlük özetler"
  }),
  Object.freeze({
    id: "gpt-6.3-astra",
    name: "GPT-6.3 Astra",
    shortName: "GPT-6.3",
    provider: "OpenAI",
    badge: "Tasarım & Kod",
    tagline: "Yüksek hassasiyetli teklif, tablo, görsel tasarım ve web üretimi"
  }),
  Object.freeze({
    id: "claude-sonnet-5-5",
    name: "Claude Sonnet 5.5",
    shortName: "Claude 5.5",
    provider: "Anthropic",
    badge: "Derin Analiz",
    tagline: "Yönetici yazışmaları, uzun belge özeti ve stratejik karar desteği"
  })
]);

const MOBILE_AI_MODEL_MAP = new Map(MOBILE_AI_MODELS.map((m) => [m.id, m]));

export function resolveMobileAiModel(modelId = "") {
  const key = String(modelId || "").trim().toLowerCase();
  return MOBILE_AI_MODEL_MAP.get(key) || MOBILE_AI_MODELS[0];
}

export const MOBILE_RADAR_TOPICS = Object.freeze([
  Object.freeze({
    id: "yapay-zeka",
    label: "Yapay Zekâ",
    query: "yapay zeka ajan modelleri",
    actionHint: "Yeni model ve ajan akışlarını Güven Pasaportu sekmesinden test et.",
    fallbackTitle: "Çoklu model yönlendirme ve sesli kişisel ajan akışları öne çıkıyor",
    fallbackNote: "Sesli brifing + onaylı aksiyon zinciriyle günlük işlerde hız kazanabilirsin."
  }),
  Object.freeze({
    id: "satis-ticaret",
    label: "Satış & Ticaret",
    query: "e-ticaret satış crm teknoloji",
    actionHint: "Hızlı mobil teklif ve ziyaret notlarıyla müşteri dönüş süresini kısalt.",
    fallbackTitle: "Saha satış ve e-ticarette tek ekranlı mobil teklif hızı belirleyici oluyor",
    fallbackNote: "Bugünkü açık fırsatlara sesle kısa takip notu ekleyip önceliklendir."
  }),
  Object.freeze({
    id: "finans-kobi",
    label: "Finans & KOBİ",
    query: "kobi finans ödeme teknolojileri",
    actionHint: "Geciken tahsilat ve nakit akışı özetini sabah brifingine sabitle.",
    fallbackTitle: "KOBİ finans yönetiminde otomatik tahsilat takibi ve nakit uyarısı yaygınlaşıyor",
    fallbackNote: "Onay kalkanı açıkken vadesi yaklaşan alacakları düzenli tarat."
  }),
  Object.freeze({
    id: "urun-tasarim",
    label: "Ürün & Tasarım",
    query: "mobil uygulama tasarım kullanıcı deneyimi",
    actionHint: "Canlı renk paletleri ve 320px+ mobil yerleşimle marka karakterini güçlendir.",
    fallbackTitle: "Mobil uygulamalarda yüksek kontrastlı atmosferik arayüz ve sesli geçişler yükseliyor",
    fallbackNote: "Stüdyo önizlemesinde farklı paletleri karşılaştırıp tek dokunuşla uygula."
  }),
  Object.freeze({
    id: "saglik-eczane",
    label: "Sağlık & Eczane",
    query: "sağlık teknolojileri dijital eczane",
    actionHint: "Stok, tedarik ve hasta bilgilendirme notlarını düzenli özetlet.",
    fallbackTitle: "Sağlık ve eczacılıkta dijital tedarik ve hızlı stok takibi hız kazanıyor",
    fallbackNote: "Kritik stok ve tedarikçi e-postalarını acil etiketiyle öne çıkar."
  })
]);

const MOBILE_RADAR_TOPIC_MAP = new Map(MOBILE_RADAR_TOPICS.map((t) => [t.id, t]));

export function resolveMobileRadarTopics(rawTopics, fallbackMeta = {}) {
  if (Array.isArray(rawTopics)) {
    const clean = [];
    for (const id of rawTopics) {
      const k = String(id || "").trim().toLowerCase();
      if (MOBILE_RADAR_TOPIC_MAP.has(k) && !clean.includes(k)) clean.push(k);
      if (clean.length >= 3) break;
    }
    if (clean.length) return clean;
  }
  const hay = `${fallbackMeta?.roleTitle || ""} ${fallbackMeta?.role_title || ""} ${fallbackMeta?.name || ""} ${fallbackMeta?.category || ""} ${fallbackMeta?.goal || ""}`.toLocaleLowerCase("tr");
  if (/(ecza|sağlık|saglik|klinik|ilaç|ilac|medikal)/i.test(hay)) return ["saglik-eczane", "yapay-zeka"];
  if (/(finans|muhasebe|nakit|tahsilat|fatura|kobi)/i.test(hay)) return ["finans-kobi", "yapay-zeka"];
  if (/(tasarım|tasarim|kreatör|kreator|vitrin|ui|ux|web)/i.test(hay)) return ["urun-tasarim", "yapay-zeka"];
  return ["yapay-zeka", "satis-ticaret"];
}

function decodeXmlEntities(str) {
  return String(str || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) && code >= 32 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    });
}

function safeHttpsNewsUrl(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  try {
    const u = new URL(s);
    if (u.protocol !== "https:") return "";
    return u.toString().slice(0, 420);
  } catch {
    return "";
  }
}

export function parseNewsRssXml(xmlText = "", limit = 5) {
  const xml = String(xmlText || "");
  if (!xml || xml.length > 2_000_000) return [];
  const items = [];
  const itemRe = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let m;
  while ((m = itemRe.exec(xml)) !== null && items.length < Math.max(1, Math.min(10, Number(limit) || 5))) {
    const block = m[1] || "";
    const tag = (name) => {
      const r = new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)<\\/${name}>`, "i").exec(block);
      return r ? decodeXmlEntities(r[1]) : "";
    };
    const rawTitle = clipPlainText(tag("title"), 150);
    if (!rawTitle) continue;
    const rawSource = clipPlainText(tag("source"), 56);
    // Google News RSS titles often end with " - Source Name"; strip duplicate suffix cleanly
    const cleanTitle = rawSource && rawTitle.endsWith(` - ${rawSource}`)
      ? rawTitle.slice(0, -(` - ${rawSource}`).length).trim()
      : rawTitle;
    const link = safeHttpsNewsUrl(tag("link"));
    const pubDate = clipPlainText(tag("pubDate"), 48);
    items.push({
      title: cleanTitle || rawTitle,
      source: rawSource || "Güncel Haber",
      link,
      pubDate
    });
  }
  return items;
}

export function buildSectorRadarDigest({ topics = [], liveItems = [], agentName = "Kişisel Asistan", updatedAt = "" } = {}) {
  const activeIds = resolveMobileRadarTopics(topics);
  const topicObjs = activeIds.map((id) => MOBILE_RADAR_TOPIC_MAP.get(id)).filter(Boolean);
  const safeLive = Array.isArray(liveItems) ? liveItems.filter((it) => it && it.title).slice(0, 4) : [];
  const mode = safeLive.length ? "canli" : "rehber";

  const items = safeLive.length
    ? safeLive.map((it, idx) => {
        const refTopic = topicObjs[idx % Math.max(1, topicObjs.length)] || MOBILE_RADAR_TOPICS[0];
        return {
          title: clipPlainText(it.title, 130),
          subtitle: clipPlainText(`${it.source || "Güncel Haber"} · Öneri: ${refTopic.actionHint}`, 190),
          badge: "Canlı Haber",
          source: clipPlainText(it.source || "Güncel Haber", 48),
          topicId: refTopic.id,
          link: safeHttpsNewsUrl(it.link)
        };
      })
    : topicObjs.map((t) => ({
        title: t.fallbackTitle,
        subtitle: clipPlainText(`${t.label} · ${t.fallbackNote}`, 190),
        badge: "Radar Önerisi",
        source: "Gitmapp Radar",
        topicId: t.id,
        link: ""
      }));

  const topicNames = topicObjs.map((t) => t.label).join(", ");
  const summary = mode === "canli"
    ? `${clipPlainText(agentName, 40)} ${topicNames} başlıklarında ${items.length} güncel haber taradı ve aksiyon önerilerini hazırladı.`
    : `${clipPlainText(agentName, 40)} ${topicNames} başlıkları için günlük sektör önerilerini hazırladı.`;

  return {
    mode,
    topics: activeIds,
    topicLabels: topicObjs.map((t) => t.label),
    updatedAt: updatedAt || new Date().toISOString().replace("T", " ").slice(0, 16),
    summary,
    items
  };
}

export async function fetchSectorRadarDigest({ topics = [], agentName = "Kişisel Asistan", fetchImpl = fetch, timeoutMs = 4200 } = {}) {
  const activeIds = resolveMobileRadarTopics(topics);
  const topicObjs = activeIds.map((id) => MOBILE_RADAR_TOPIC_MAP.get(id)).filter(Boolean);
  const query = topicObjs.map((t) => t.query).join(" OR ");
  const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=tr&gl=TR&ceid=TR:tr`;

  let liveItems = [];
  if (typeof fetchImpl === "function") {
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => { try { controller.abort(); } catch {} }, timeoutMs) : null;
    try {
      const resp = await fetchImpl(rssUrl, {
        method: "GET",
        headers: { "Accept": "application/rss+xml, application/xml, text/xml;q=0.9", "User-Agent": "GitmappSectorRadar/1.0" },
        ...(controller ? { signal: controller.signal } : {})
      });
      if (resp && resp.ok) {
        const xml = await resp.text();
        liveItems = parseNewsRssXml(xml, 4);
      }
    } catch {
      liveItems = [];
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  return buildSectorRadarDigest({ topics: activeIds, liveItems, agentName });
}

export const MOBILE_VOICE_STYLES = Object.freeze([
  Object.freeze({
    id: "samimi",
    label: "Samimi",
    voiceName: "Zephyr",
    desc: "Sıcak, akıcı ve doğal günlük sohbet tonu"
  }),
  Object.freeze({
    id: "kurumsal",
    label: "Yönetici",
    voiceName: "Aoede",
    desc: "Net, dengeli ve profesyonel iş brifingi tonu"
  }),
  Object.freeze({
    id: "enerjik",
    label: "Enerjik",
    voiceName: "Puck",
    desc: "Dinamik, hızlı ve motive edici saha tonu"
  }),
  Object.freeze({
    id: "sakin",
    label: "Sakin",
    voiceName: "Kore",
    desc: "Yumuşak, odaklanmış ve rehberlik eden ton"
  })
]);

const MOBILE_VOICE_STYLE_MAP = new Map(MOBILE_VOICE_STYLES.map((v) => [v.id, v]));

export function resolveMobileVoiceStyle(styleId = "") {
  const key = String(styleId || "").trim().toLowerCase();
  if (MOBILE_VOICE_STYLE_MAP.has(key)) return MOBILE_VOICE_STYLE_MAP.get(key);
  if (key === "yonetici" || key === "yönetici") return MOBILE_VOICE_STYLE_MAP.get("kurumsal");
  return MOBILE_VOICE_STYLES[0];
}

export function normalizeMobileUi(raw = {}, fallbackMeta = {}) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const recommended = recommendMobileUiTemplate(fallbackMeta);
  const tpl = MOBILE_UI_MAP.get(String(src.templateId || src.id || "").trim()) || recommended;
  const surfaceTheme = ["dark", "light", "auto"].includes(src.surfaceTheme) ? src.surfaceTheme : tpl.surfaceTheme;
  const paletteObj = resolveMobileColorPalette({
    colorPalette: src.colorPalette,
    templateId: tpl.id,
    atmosphere: fallbackMeta?.atmosphere,
    category: fallbackMeta?.category
  });
  const modelObj = resolveMobileAiModel(src.aiModel);
  const voiceObj = resolveMobileVoiceStyle(src.voiceStyle || fallbackMeta?.voiceStyle || fallbackMeta?.voice_style);
  const radarTopics = resolveMobileRadarTopics(src.radarTopics, fallbackMeta);
  const density = ["ferah", "kompakt"].includes(src.density) ? src.density : tpl.density;
  const fallbackName = clipPlainText(fallbackMeta?.name || "Kişisel Ajanım", 42) || "Kişisel Ajanım";
  const greeting = clipPlainText(src.greeting || `${fallbackName} hazır. Dokun veya konuş.`, 120);
  const showOrb = src.showOrb !== undefined ? Boolean(src.showOrb) : tpl.showOrb;
  const showKpis = src.showKpis !== undefined ? Boolean(src.showKpis) : tpl.showKpis;

  const rawTabs = Array.isArray(src.tabs) ? src.tabs.map((t) => clipPlainText(t, 16)).filter(Boolean) : [];
  const tabs = rawTabs.length === 4 ? rawTabs : [...tpl.tabs];

  const rawActions = Array.isArray(src.quickActions)
    ? src.quickActions
        .map((a) => ({
          label: clipPlainText(a?.label || "", 36),
          command: clipPlainText(a?.command || a?.label || "", 180)
        }))
        .filter((a) => a.label && a.command)
        .slice(0, 6)
    : [];
  const quickActions = rawActions.length ? rawActions : tpl.quickActions.map((a) => ({ ...a }));

  return {
    templateId: tpl.id,
    templateName: tpl.name,
    surfaceTheme,
    colorPalette: paletteObj.id,
    aiModel: modelObj.id,
    voiceStyle: voiceObj.id,
    radarTopics,
    emblem: tpl.emblem || "orb",
    density,
    greeting,
    showOrb,
    showKpis,
    tabs,
    quickActions
  };
}

export function evolveMobileUiFromCommand(currentUi = {}, commandText = "", agentMeta = {}) {
  const current = normalizeMobileUi(currentUi, agentMeta);
  const next = {
    ...current,
    tabs: [...current.tabs],
    radarTopics: [...(current.radarTopics || [])],
    quickActions: current.quickActions.map((a) => ({ ...a }))
  };
  const changes = [];
  const t = String(commandText || "").toLocaleLowerCase("tr");

  let nextTpl = null;
  if (/(gündüz\s*sade|gunduz\s*sade|sade\s*arayüz|sade\s*tasarım|acemi\s*modu)/i.test(t)) nextTpl = MOBILE_UI_MAP.get("gunduz-sade");
  else if (/(komuta\s*kart|yönetici\s*panel|kpi\s*kart)/i.test(t)) nextTpl = MOBILE_UI_MAP.get("komuta-kart");
  else if (/(saha\s*hızlı|hızlı\s*işlem\s*panel|büyük\s*buton|büyük\s*düğme)/i.test(t)) nextTpl = MOBILE_UI_MAP.get("saha-hizli");
  else if (/(vitrin|kreatör\s*arayüz|galeri\s*modu)/i.test(t)) nextTpl = MOBILE_UI_MAP.get("vitrin-kreator");
  else if (/(küre\s*odaklı|3b\s*küre|ses\s*odaklı|orb\s*modu)/i.test(t)) nextTpl = MOBILE_UI_MAP.get("orb-ses");

  if (nextTpl && nextTpl.id !== next.templateId) {
    next.templateId = nextTpl.id;
    next.templateName = nextTpl.name;
    next.surfaceTheme = nextTpl.surfaceTheme;
    next.colorPalette = nextTpl.colorPalette;
    next.density = nextTpl.density;
    next.showOrb = nextTpl.showOrb;
    next.showKpis = nextTpl.showKpis;
    next.tabs = [...nextTpl.tabs];
    changes.push(`Şablon “${nextTpl.name}” olarak değiştirildi`);
  }

  if (/(gpt[\s-]*6\.?3|astra)/i.test(t)) {
    next.aiModel = "gpt-6.3-astra";
    changes.push("Yapay zekâ modeli GPT-6.3 Astra olarak ayarlandı");
  } else if (/(claude|sonnet)/i.test(t)) {
    next.aiModel = "claude-sonnet-5-5";
    changes.push("Yapay zekâ modeli Claude Sonnet 5.5 olarak ayarlandı");
  } else if (/(gemini\s*4|neon)/i.test(t)) {
    next.aiModel = "gemini-4-neon";
    changes.push("Yapay zekâ modeli Gemini 4 Neon olarak ayarlandı");
  } else if (/(otomatik\s*model|akıllı\s*model)/i.test(t)) {
    next.aiModel = "auto";
    changes.push("Yapay zekâ modeli Otomatik (Akıllı) olarak ayarlandı");
  }

  if (/(haber|radar|gündem|gundem|yenilik|sektör|sektor)/i.test(t)) {
    const addTopic = (id, label) => {
      if (!next.radarTopics.includes(id)) {
        if (next.radarTopics.length >= 3) next.radarTopics.pop();
        next.radarTopics.push(id);
        changes.push(`Sektör radarına “${label}” eklendi`);
      }
    };
    if (/(finans|kobi|ekonomi|ödeme|odeme)/i.test(t)) addTopic("finans-kobi", "Finans & KOBİ");
    if (/(sağlık|saglik|eczane|ilaç|ilac)/i.test(t)) addTopic("saglik-eczane", "Sağlık & Eczane");
    if (/(tasarım|tasarim|ürün|urun|mobil)/i.test(t)) addTopic("urun-tasarim", "Ürün & Tasarım");
    if (/(satış|satis|ticaret|crm)/i.test(t)) addTopic("satis-ticaret", "Satış & Ticaret");
    if (/(yapay\s*zek|ai\b|ajan)/i.test(t)) addTopic("yapay-zeka", "Yapay Zekâ");
  }

  if (/(mercan|gün\s*batımı|kırmızı|pembe)/i.test(t)) {
    next.colorPalette = "mercan";
    changes.push("Mercan & Gün Batımı renk paleti uygulandı");
  } else if (/(zümrüt|zumrut|yeşil|yesil|mint)/i.test(t)) {
    next.colorPalette = "zumrut";
    changes.push("Zümrüt & Safir renk paleti uygulandı");
  } else if (/(güneş|gunes|kehribar|amber|turuncu|altın|altin|sıcak\s*renk)/i.test(t)) {
    next.colorPalette = "gunes";
    changes.push("Güneş & Kehribar renk paleti uygulandı");
  } else if (/(okyanus|kobalt|canlı\s*mavi|canli\s*renk)/i.test(t)) {
    next.colorPalette = "okyanus";
    changes.push("Okyanus & Mercan renk paleti uygulandı");
  } else if (/(kuzey|aurora|turkuaz)/i.test(t)) {
    next.colorPalette = "kuzey";
    changes.push("Kuzey Işığı renk paleti uygulandı");
  }

  if (/(aydınlık|açık\s*tema|açık\s*mod|gündüz|beyaz)/i.test(t)) {
    next.surfaceTheme = "light";
    changes.push("Aydınlık gündüz teması açıldı");
  } else if (/(karanlık|koyu\s*tema|koyu\s*mod|gece)/i.test(t)) {
    next.surfaceTheme = "dark";
    changes.push("Koyu gece teması açıldı");
  }

  if (/(kompakt|sıkışık|küçük\s*kart)/i.test(t)) {
    next.density = "kompakt";
    changes.push("Kompakt yerleşime geçildi");
  } else if (/(ferah|geniş\s*aralık|rahat)/i.test(t)) {
    next.density = "ferah";
    changes.push("Ferah yerleşim uygulandı");
  }

  if (/küre(?:yi)?\s*(?:gizle|kapat)/i.test(t)) {
    next.showOrb = false;
    changes.push("3B küre gizlendi");
  } else if (/küre(?:yi)?\s*(?:göster|aç)/i.test(t)) {
    next.showOrb = true;
    changes.push("3B küre açıldı");
  }

  const actionPhraseRe = /(?:ana\s*ekrana\s+|ekrana\s+)?["“]?([A-Za-zçğıöşüÇĞIÖŞÜ0-9\s/&-]{2,34})["”]?\s*(?:düğmesi|dugmesi|butonu|kısayolu|kisayolu|aksiyonu)\s*(?:ekle|koy|yap)/i;
  const clauses = String(commandText || "").split(/(?:\s+ve\s+|[,.;\n]+)/i).map((c) => c.trim()).filter(Boolean);
  const targetClause = clauses.find((c) => actionPhraseRe.test(c)) || String(commandText || "");
  const addMatch = targetClause.match(actionPhraseRe);
  if (addMatch) {
    const rawLabel = addMatch[1]
      .replace(/^(?:ana\s*ekrana|ekrana|yeni\s*bir|yeni)\s+/i, "")
      .trim();
    const label = clipPlainText(rawLabel, 34);
    if (label.length >= 2) {
      const cmd = `${label} işlemini başlat`;
      if (!next.quickActions.some((a) => a.label.toLocaleLowerCase("tr") === label.toLocaleLowerCase("tr"))) {
        if (next.quickActions.length >= 6) next.quickActions.pop();
        next.quickActions.push({ label, command: cmd });
        changes.push(`“${label}” hızlı aksiyon düğmesi eklendi`);
      }
    }
  }

  const normalized = normalizeMobileUi(next, agentMeta);
  const summary = changes.length
    ? changes.join(" · ")
    : `Telefon arayüzü güncellendi (${normalized.templateName}).`;
  return { mobileUi: normalized, summary, changes };
}

export function buildDiscoveryPlan(goalText = "", answers = {}) {
  const rawGoal = clipPlainText(goalText, 600);
  const g = rawGoal.toLocaleLowerCase("tr");
  const ans = answers && typeof answers === "object" ? answers : {};

  let packId = "yonetici-mail";
  let domainLabel = "Yönetici & E-Posta";
  if (/(sipariş|siparis|stok|ürün|urun|mağaza|magaza|e-ticaret|eticaret|pastane|kafe|restoran|kargo)/i.test(g)) {
    packId = "eticaret-siparis";
    domainLabel = "Sipariş, Stok & Müşteri Akışı";
  } else if (/(saha|ziyaret|demo|randevu|klinik|plasiyer|emlak|bayi)/i.test(g)) {
    packId = "saha-satis";
    domainLabel = "Saha Satış, Randevu & CRM";
  } else if (/(crm|erp|fatura|tahsilat|gelir|gider|nakit|teklif|satış|satis|muhasebe|müşteri|musteri)/i.test(g)) {
    packId = "kobi-crm-erp";
    domainLabel = "CRM, ERP & Finans";
  } else if (/(tasarım|tasarim|görsel|gorsel|web\s*sitesi|web\s*sayfa|kreatör|kreator|sosyal\s*medya|nano\s*banana)/i.test(g)) {
    packId = "kreator-web";
    domainLabel = "Görsel Tasarım & Anlık Web";
  } else if (/(kişisel|kisisel|odak|spor|alışkanlık|aliskanlik|günlük|gunluk|yaşam|yasam|koç|koc|notlar)/i.test(g)) {
    packId = "kisisel-koc";
    domainLabel = "Kişisel Plan & Odak";
  }

  const basePack = findReadyPack(packId) || READY_AGENT_PACKS[0];
  const tone = clipPlainText(ans.tone || basePack.voiceStyle || "kurumsal", 32);
  const rhythm = clipPlainText(ans.rhythm || "sabah-aksam", 32);
  const priority = clipPlainText(ans.priority || "", 120);
  const atmosphere = normalizeAtmosphere(ans.atmosphere || basePack.atmosphere);

  const customConnectors = ans.connectors && typeof ans.connectors === "object"
    ? {
        google: ans.connectors.google !== undefined ? !!ans.connectors.google : basePack.connectors.google,
        crm: ans.connectors.crm !== undefined ? !!ans.connectors.crm : basePack.connectors.crm,
        erp: ans.connectors.erp !== undefined ? !!ans.connectors.erp : basePack.connectors.erp,
        webPublish: ans.connectors.webPublish !== undefined ? !!ans.connectors.webPublish : basePack.connectors.webPublish
      }
    : { ...basePack.connectors };

  const customName = rawGoal.length >= 4
    ? clipPlainText(
        rawGoal.split(/[,.;!?]/)[0].split(/\s+/).slice(0, 3).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ") + " Ajanım",
        60
      )
    : basePack.name;

  const personaParts = [
    basePack.tagline,
    rawGoal ? `Kullanıcı hedefi: ${rawGoal}.` : "",
    priority ? `Öncelikli odak: ${priority}.` : "",
    `Çalışma ritmi: ${rhythm === "anlik" ? "Anlık proaktif uyarılar" : rhythm === "haftalik" ? "Haftalık derin özet" : "Sabah/akşam düzenli özet"}.`,
    `Ses ve iletişim tonu: ${tone}.`
  ].filter(Boolean);

  const questions = [
    {
      id: "priority",
      prompt: "Ajanın en çok hangi işi otomatik kolaylaştırmasını istersin?",
      options: [
        "Gelen mail ve talepleri özetleyip acil olanları ayırsın",
        "CRM / sipariş / nakit kayıtlarını konuşarak tutsun",
        "Sorun anında çözüm modülü ve web sayfası üretsin",
        "Günlük notlarımı ve hedeflerimi düzenli takip etsin"
      ]
    },
    {
      id: "rhythm",
      prompt: "Arka planda seni nasıl ve ne zaman bilgilendirsin?",
      options: [
        { id: "sabah-aksam", label: "Sabah brifingi + akşam özeti" },
        { id: "anlik", label: "Önemli sinyal yakalayınca anlık öneri" },
        { id: "haftalik", label: "Haftalık performans ve fırsat raporu" }
      ]
    },
    {
      id: "tone",
      prompt: "Kişisel ajanın seninle nasıl konuşsun?",
      options: [
        { id: "enerjik", label: "Samimi & Enerjik" },
        { id: "yonetici", label: "Kısa & Yönetici Netliği" },
        { id: "sakin", label: "Sakin & Rehber" },
        { id: "yaratici", label: "Yaratıcı & İlham Veren" }
      ]
    }
  ];

  const atmoObj = AGENT_ATMOSPHERES.find((a) => a.id === atmosphere) || AGENT_ATMOSPHERES[0];
  const recommendedTpl = recommendMobileUiTemplate({ packId: basePack.id, category: basePack.category, goal: rawGoal });
  const mobileUi = normalizeMobileUi(
    ans.uiTemplateId ? { templateId: ans.uiTemplateId } : { templateId: recommendedTpl.id },
    { packId: basePack.id, category: basePack.category, name: customName, goal: rawGoal }
  );

  return {
    summary: `${domainLabel} odağı algılandı. ${basePack.name} ve “${mobileUi.templateName}” telefon arayüzü uyarlandı.`,
    domainLabel,
    questions,
    sampleCommand: basePack.voiceExamples[0],
    mobileUiTemplates: MOBILE_UI_TEMPLATES,
    recommended: {
      packId: basePack.id,
      name: customName,
      roleTitle: basePack.roleTitle,
      category: basePack.category,
      persona: clipPlainText(personaParts.join(" "), 580),
      atmosphere,
      stylePreset: basePack.stylePreset,
      accent: atmoObj.accent,
      voiceStyle: tone,
      connectors: customConnectors,
      starterModules: basePack.starterModules,
      mobileUiTemplateId: mobileUi.templateId,
      mobileUi,
      nanoPrompt: `${basePack.nanoPrompt}${rawGoal ? ", inspired by " + rawGoal.slice(0, 80) : ""}`
    }
  };
}
