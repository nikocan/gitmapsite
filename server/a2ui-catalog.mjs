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
  if (/^\/api\/dot-factory\/mobile\/[A-Za-z0-9_-]{3,40}\/media\/img_[0-9a-f-]{36}(?:\?t=[A-Za-z0-9_%-]{2,160})?$/.test(s)) {
    return s;
  }
  if (/^\/api\/media\/assets\/img_[0-9a-f-]{36}$/.test(s)) {
    return s;
  }
  return "";
}

function cleanAction(act, idx) {
  if (!act || typeof act !== "object") return null;
  const label = clipPlainText(act.label || "Devam Et", 48);
  if (!label) return null;
  const kind = ["command", "approve", "reject", "open_view", "open_url", "open_app", "publish_preview", "connect", "dismiss"].includes(act.kind)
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
  const rawUrl = String(item.url || "").trim();
  const safeUrl = /^https?:\/\/[^\s"'<>]{4,500}$/i.test(rawUrl) ? rawUrl : "";
  return {
    ...(item.id ? { id: clipPlainText(item.id, 48) } : {}),
    title,
    subtitle: clipPlainText(item.subtitle || item.summary || item.from || item.detail || item.created || "", 200),
    badge: clipPlainText(item.badge || item.priority || item.status || "", 32),
    status: clipPlainText(item.status || "acik", 32),
    ...(safeUrl ? { url: safeUrl } : {}),
    ...(Number.isFinite(Number(item.amountKurus)) ? { amountKurus: Number(item.amountKurus) } : {}),
    ...(item.tone && ["ok", "warn", "info", "danger"].includes(item.tone) ? { tone: item.tone } : {})
  };
}

function cleanMeta(rawMeta) {
  if (!rawMeta || typeof rawMeta !== "object" || Array.isArray(rawMeta)) return {};
  const out = {};
  for (const key of ["moduleId", "approvalId", "assetId", "kind", "version", "evolvedField", "highlightId", "previewTitle", "previewSummary", "previewSlug", "liveUrl", "packId", "atmosphere"]) {
    if (rawMeta[key] !== undefined && rawMeta[key] !== null) {
      out[key] = typeof rawMeta[key] === "number" ? rawMeta[key] : clipPlainText(rawMeta[key], 360);
    }
  }
  if (Array.isArray(rawMeta.tools)) {
    const cleanTools = rawMeta.tools.slice(0, 8).map((t) => clipPlainText(t, 48)).filter(Boolean);
    if (cleanTools.length) out.tools = cleanTools;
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

export const MOBILE_WALLPAPERS = Object.freeze([
  Object.freeze({
    id: "gece-turuncu",
    name: "Gece Mavisi & Sıcak Turuncu",
    subtitle: "İmza Katmanlı İpek",
    tagline: "Derin safir gece mavisi üstünde ipek gibi akan sıcak gün batımı turuncu ışık katmanı",
    badge: "İmza",
    mood: "İmza · Gece & Ateş",
    themeHint: "dark",
    suggestedPalette: "okyanus",
    darkBg: "#040B1C",
    lightBg: "#FFF5EE",
    swatches: Object.freeze(["#061433", "#1D4ED8", "#FF6B2B", "#FF9F43"]),
    previewGrad: "linear-gradient(138deg, #040B1C 0%, #0E2A66 44%, #D94814 78%, #FF9F43 100%)",
    previewBg: "radial-gradient(circle at 22% 20%, rgba(37,99,235,0.85), transparent 55%), radial-gradient(circle at 84% 78%, rgba(255,107,43,0.92), transparent 54%), linear-gradient(155deg, #040B1C 0%, #0D2454 100%)",
    lightPreviewBg: "radial-gradient(circle at 22% 20%, rgba(37,99,235,0.22), transparent 55%), radial-gradient(circle at 84% 78%, rgba(255,107,43,0.34), transparent 54%), linear-gradient(155deg, #FFF7F2 0%, #F2F6FF 100%)"
  }),
  Object.freeze({
    id: "apple-gece",
    name: "Apple Gece Mavisi",
    subtitle: "Akışkan Koyu Metalik",
    tagline: "iOS Pro tarzı derin safir okyanus, kobalt ufuk halkası ve yıldız ışığı katmanı",
    badge: "Apple Tarzı",
    mood: "Apple · Derin Safir",
    themeHint: "dark",
    suggestedPalette: "okyanus",
    darkBg: "#050B18",
    lightBg: "#EEF5FF",
    swatches: Object.freeze(["#04091A", "#0F2A5E", "#2563EB", "#38BDF8"]),
    previewGrad: "linear-gradient(142deg, #04091A 0%, #0F2A5E 48%, #2563EB 82%, #38BDF8 100%)",
    previewBg: "radial-gradient(circle at 24% 18%, rgba(10,132,255,0.84), transparent 56%), radial-gradient(circle at 80% 78%, rgba(94,92,230,0.82), transparent 54%), linear-gradient(160deg, #050B18 0%, #102B5C 100%)",
    lightPreviewBg: "radial-gradient(circle at 24% 18%, rgba(10,132,255,0.22), transparent 56%), radial-gradient(circle at 80% 78%, rgba(94,92,230,0.20), transparent 54%), linear-gradient(160deg, #EEF5FF 0%, #E7F0FF 100%)"
  }),
  Object.freeze({
    id: "sicak-gunbatimi",
    name: "Sıcak Turuncu & Amber",
    subtitle: "Kehribar & Mercan Parıltısı",
    tagline: "iOS 26 soyut kıvrımlı ateş turuncusu, kehribar altın ve yakut gün batımı katmanı",
    badge: "Sıcak",
    mood: "Sıcak · Gün Batımı",
    themeHint: "dark",
    suggestedPalette: "gunes",
    darkBg: "#140A06",
    lightBg: "#FFF6EE",
    swatches: Object.freeze(["#1A0904", "#9A3412", "#FF6B2B", "#FBBF24"]),
    previewGrad: "linear-gradient(140deg, #160704 0%, #8C2D0A 46%, #FF6B2B 78%, #FBBF24 100%)",
    previewBg: "radial-gradient(circle at 20% 25%, rgba(255,107,43,0.88), transparent 56%), radial-gradient(circle at 80% 76%, rgba(251,113,133,0.72), transparent 55%), linear-gradient(155deg, #140A06 0%, #2B120C 52%, #0D1633 100%)",
    lightPreviewBg: "radial-gradient(circle at 20% 25%, rgba(255,107,43,0.28), transparent 56%), radial-gradient(circle at 80% 76%, rgba(251,113,133,0.22), transparent 55%), linear-gradient(155deg, #FFF6EE 0%, #FFEFE8 100%)"
  }),
  Object.freeze({
    id: "kuzey-isigi",
    name: "Kuzey Işığı & İpek",
    subtitle: "Buzul Cam & Turkuaz",
    tagline: "Elektrik turkuaz, zümrüt ipek ve çivit gece kubbesi",
    badge: "Ferah",
    mood: "Aurora · İpek",
    themeHint: "dark",
    suggestedPalette: "kuzey",
    darkBg: "#061322",
    lightBg: "#F0F9FF",
    swatches: Object.freeze(["#05131E", "#0D9488", "#38BDF8", "#6366F1"]),
    previewGrad: "linear-gradient(140deg, #05131E 0%, #0F3B52 46%, #0D9488 76%, #6366F1 100%)",
    previewBg: "radial-gradient(circle at 22% 20%, rgba(56,189,248,0.8), transparent 56%), radial-gradient(circle at 82% 76%, rgba(20,184,166,0.75), transparent 55%), linear-gradient(160deg, #061322 0%, #0B334D 100%)",
    lightPreviewBg: "radial-gradient(circle at 22% 20%, rgba(56,189,248,0.24), transparent 56%), radial-gradient(circle at 82% 76%, rgba(20,184,166,0.2), transparent 55%), linear-gradient(160deg, #F0F9FF 0%, #E8FBF6 100%)"
  }),
  Object.freeze({
    id: "saglik-yasam",
    name: "Sağlık & Canlılık",
    subtitle: "Apple Health / Vital",
    tagline: "Apple Health ve Material 3 ilhamlı kalp mercanı, mint nefesi ve saf gök katmanı",
    badge: "Sağlık",
    mood: "Sağlık · Apple/Android",
    themeHint: "auto",
    suggestedPalette: "mercan",
    darkBg: "#08121E",
    lightBg: "#FFF4F6",
    swatches: Object.freeze(["#101828", "#FF2D55", "#30D158", "#38BDF8"]),
    previewGrad: "linear-gradient(140deg, #0D1628 0%, #4C1D42 46%, #FF2D55 78%, #30D158 100%)",
    previewBg: "radial-gradient(circle at 22% 24%, rgba(255,45,85,0.82), transparent 56%), radial-gradient(circle at 82% 74%, rgba(52,199,89,0.72), transparent 54%), linear-gradient(155deg, #08121E 0%, #16152B 52%, #0B2536 100%)",
    lightPreviewBg: "radial-gradient(circle at 22% 24%, rgba(255,45,85,0.2), transparent 56%), radial-gradient(circle at 82% 74%, rgba(52,199,89,0.18), transparent 54%), linear-gradient(155deg, #FFF5F7 0%, #F2FCF7 100%)"
  }),
  Object.freeze({
    id: "titanyum-gunduz",
    name: "Titanyum Gündüz",
    subtitle: "Temiz Doğal Işık",
    tagline: "Doğal titanyum porselen, buz mavisi cam yansıması ve sıcak şampanya dokunuşu",
    badge: "Aydınlık",
    mood: "Sade · Aydınlık",
    themeHint: "light",
    suggestedPalette: "gunduz",
    darkBg: "#0E1726",
    lightBg: "#F2F6FC",
    swatches: Object.freeze(["#F6F8FC", "#DBEAFE", "#FFEDD5", "#0284C7"]),
    previewGrad: "linear-gradient(138deg, #F8FAFC 0%, #DBEAFE 52%, #FFEDD5 84%, #BAE6FD 100%)",
    previewBg: "radial-gradient(circle at 24% 20%, rgba(37,99,235,0.68), transparent 55%), radial-gradient(circle at 82% 76%, rgba(249,115,22,0.52), transparent 54%), linear-gradient(155deg, #0E1726 0%, #1F3252 100%)",
    lightPreviewBg: "radial-gradient(circle at 24% 20%, rgba(37,99,235,0.16), transparent 55%), radial-gradient(circle at 82% 76%, rgba(249,115,22,0.16), transparent 54%), linear-gradient(155deg, #F8FAFC 0%, #EDF3FC 100%)"
  }),
  Object.freeze({
    id: "gece-zumrut",
    name: "Gece Zümrüt & Altın",
    subtitle: "Obsidiyen & Altın",
    tagline: "Obsidiyen koyu yeşim zemini üzerinde zümrüt parlaklığı ve sıcak altın vurgular",
    badge: "Odak",
    mood: "Finans · Kurumsal",
    themeHint: "dark",
    suggestedPalette: "zumrut",
    darkBg: "#041311",
    lightBg: "#EFFCF7",
    swatches: Object.freeze(["#041410", "#047857", "#10B981", "#F59E0B"]),
    previewGrad: "linear-gradient(142deg, #041410 0%, #064E3B 50%, #10B981 82%, #F59E0B 100%)",
    previewBg: "radial-gradient(circle at 22% 20%, rgba(16,185,129,0.82), transparent 56%), radial-gradient(circle at 82% 76%, rgba(14,165,233,0.74), transparent 54%), linear-gradient(158deg, #041311 0%, #0B2D38 100%)",
    lightPreviewBg: "radial-gradient(circle at 22% 20%, rgba(16,185,129,0.22), transparent 56%), radial-gradient(circle at 82% 76%, rgba(14,165,233,0.18), transparent 54%), linear-gradient(158deg, #EFFCF7 0%, #E9F7FE 100%)"
  })
]);

const MOBILE_WALLPAPER_MAP = new Map(MOBILE_WALLPAPERS.map((w) => [w.id, w]));

export function resolveMobileWallpaper({ wallpaper = "", surfaceTheme = "", colorPalette = "", category = "", goal = "" } = {}) {
  const direct = MOBILE_WALLPAPER_MAP.get(String(wallpaper || "").trim().toLowerCase());
  if (direct) return direct;
  const g = `${category || ""} ${goal || ""}`.toLocaleLowerCase("tr");
  if (/(sağlık|saglik|su\s*tüket|su\s*tuket|ilaç|ilac|uyku|tansiyon|nabız|nabiz|klinik|spor|fitness)/i.test(g)) {
    return MOBILE_WALLPAPER_MAP.get("saglik-yasam");
  }
  if (surfaceTheme === "light" || colorPalette === "gunduz") {
    return MOBILE_WALLPAPER_MAP.get("titanyum-gunduz");
  }
  return MOBILE_WALLPAPER_MAP.get("gece-turuncu");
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
  const wallpaperObj = resolveMobileWallpaper({
    wallpaper: src.wallpaper,
    surfaceTheme,
    colorPalette: paletteObj.id,
    category: fallbackMeta?.category,
    goal: fallbackMeta?.goal
  });
  const platformStyle = src.platformStyle === "android" ? "android" : "apple";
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
    ...(Number.isInteger(src.phoneTheme) && src.phoneTheme >= 1 && src.phoneTheme <= 50 ? { phoneTheme: src.phoneTheme } : {}),
    surfaceTheme,
    colorPalette: paletteObj.id,
    wallpaper: wallpaperObj.id,
    platformStyle,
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

  if (/(gece\s*mavisi[\w\sçğıöşü&,-]*turuncu|turuncu[\w\sçğıöşü&,-]*gece)/i.test(t)) {
    next.wallpaper = "gece-turuncu";
    next.surfaceTheme = "dark";
    changes.push("Gece Mavisi & Sıcak Turuncu duvar kağıdı uygulandı");
  } else if (/(apple\s*gece|safir\s*(?:arka\s*plan|duvar)|gece\s*mavisi)/i.test(t)) {
    next.wallpaper = "apple-gece";
    next.surfaceTheme = "dark";
    changes.push("Apple Gece Mavisi duvar kağıdı uygulandı");
  } else if (/(sıcak\s*turuncu|sicak\s*turuncu|turuncu\s*(?:arka\s*plan|duvar)|gün\s*batımı\s*arka\s*plan)/i.test(t)) {
    next.wallpaper = "sicak-gunbatimi";
    next.surfaceTheme = "dark";
    changes.push("Sıcak Turuncu & Amber duvar kağıdı uygulandı");
  } else if (/(kuzey\s*ışığı\s*arka\s*plan|aurora\s*(?:arka\s*plan|duvar))/i.test(t)) {
    next.wallpaper = "kuzey-isigi";
    next.surfaceTheme = "dark";
    changes.push("Kuzey Işığı & İpek duvar kağıdı uygulandı");
  } else if (/(sağlık\s*(?:arka\s*plan|duvar)|saglik\s*(?:arka\s*plan|duvar)|canlılık\s*arka\s*plan)/i.test(t)) {
    next.wallpaper = "saglik-yasam";
    changes.push("Sağlık & Canlılık duvar kağıdı uygulandı");
  } else if (/(titanyum|gündüz\s*(?:arka\s*plan|duvar)|gunduz\s*(?:arka\s*plan|duvar))/i.test(t)) {
    next.wallpaper = "titanyum-gunduz";
    next.surfaceTheme = "light";
    changes.push("Titanyum Gündüz duvar kağıdı uygulandı");
  } else if (/(zümrüt\s*(?:arka\s*plan|duvar)|zumrut\s*(?:arka\s*plan|duvar))/i.test(t)) {
    next.wallpaper = "gece-zumrut";
    next.surfaceTheme = "dark";
    changes.push("Gece Zümrüt & Altın duvar kağıdı uygulandı");
  }

  if (/(android|material\s*3|material\s*tasarım)/i.test(t)) {
    next.platformStyle = "android";
    changes.push("Android Material 3 tasarım diline geçildi");
  } else if (/(apple|ios|liquid\s*glass)/i.test(t)) {
    next.platformStyle = "apple";
    changes.push("Apple iOS tasarım diline geçildi");
  }

  if (/(aydınlık|açık\s*tema|açık\s*mod|gündüz|beyaz)/i.test(t)) {
    next.surfaceTheme = "light";
    changes.push("Aydınlık gündüz teması açıldı");
  } else if (/(karanlık|koyu\s*tema|koyu\s*mod|gece)/i.test(t) && !/gece\s*mavisi|gece\s*zümrüt/.test(t)) {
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

export const AGENT_FRONTIER_SHOWCASE = Object.freeze([
  Object.freeze({
    id: "frontier-crm-saha",
    packId: "saha-satis",
    category: "satis",
    categoryLabel: "Satış & CRM",
    name: "Saha Satış & CRM Şefi",
    roleTitle: "Sesli Müşteri Kartı, Teklif & Takip Kaptanı",
    badge: "Saha · Sesli CRM",
    metric: "Tek komut → 3 adım",
    atmosphere: "aurora",
    colorPalette: "okyanus",
    wallpaper: "gece-turuncu",
    templateId: "saha-hizli",
    accent: "#2563EB",
    voiceStyle: "hizli",
    stylePreset: "mascot3d",
    tagline: "Toplantı kapısından çıkarken konuş: müşteriyi kaydeder, teklifi fiyatlar ve hatırlatmayı kurar.",
    connectors: Object.freeze({ mail: true, web: true, calendar: true, media: false }),
    voiceExamples: Object.freeze([
      "Anadolu Dental'i 45 bin TL teklif aşamasına ekle, Cuma 14:00 takip kur",
      "Bu hafta kapanmaya yakın fırsatları listele",
      "Müşteri kartlarına Vergi No ve Yetkili Tel alanı ekle"
    ]),
    springboardApps: Object.freeze([
      Object.freeze({ id: "crm-musteri", title: "Müşteri CRM", icon: "users", color: "#2563EB", badge: 4 }),
      Object.freeze({ id: "crm-teklif", title: "Teklifler", icon: "briefcase", color: "#FF6B2B", badge: 2 }),
      Object.freeze({ id: "crm-rota", title: "Saha Rota", icon: "calendar", color: "#0D9488" }),
      Object.freeze({ id: "crm-onay", title: "Onay Kutusu", icon: "shield", color: "#F59E0B", badge: 1 })
    ]),
    starterModules: Object.freeze([
      Object.freeze({
        slug: "crm-musteriler",
        title: "Müşteri CRM",
        kind: "crm",
        description: "Sesli saha notlarıyla güncellenen aktif müşteri ve fırsat havuzu",
        fields: [
          { key: "firma", label: "Firma / Kişi", type: "text" },
          { key: "tutar", label: "Teklif Tutarı (TL)", type: "number" },
          { key: "takip", label: "Takip Tarihi", type: "text" }
        ],
        kpis: [{ label: "Aktif Fırsat", op: "count" }, { label: "Takip Bekleyen", op: "open" }]
      }),
      Object.freeze({
        slug: "teklif-hatirlatici",
        title: "Saha Ziyaret & Teklif",
        kind: "tasks",
        description: "Görüşme sonrası teklif taslakları ve takip görevleri",
        fields: [{ key: "ozet", label: "Görüşme Özeti", type: "text" }],
        kpis: [{ label: "Toplam", op: "count" }, { label: "Açık", op: "open" }]
      })
    ]),
    chainDemo: Object.freeze([
      Object.freeze({ step: "1", title: "Sesle Toplantı Notu Alır", detail: "\"Anadolu Dental 45 bin TL yıllık paket istedi, Cuma ara\" dediğinde kaydı ayıklar." }),
      Object.freeze({ step: "2", title: "CRM & Teklif Kartını Doldurur", detail: "Tutar, sektör, durum ve takip alarmını ilgili mini uygulamalara işler." }),
      Object.freeze({ step: "3", title: "Nazik Takip Taslağı Hazırlar", detail: "Müşteriye gidecek özet mail taslağını gönderimden önce tek dokunuş onayına sunar." })
    ]),
    progressionPrompts: Object.freeze([
      "Müşteri kartına Karar Verici ve Rakip Durumu sütunu ekle",
      "50 bin TL üstü teklifleri ayrı öncelik vitrininde topla",
      "Haftalık kapanma oranını özetleyen mini rapor çıkar"
    ]),
    demoCards: Object.freeze([
      Object.freeze({ type: "kpi", badge: "Saha Nabzı", title: "Bu Hafta Teklif Hacmi", kpis: [{ label: "Açık Fırsat", value: "12" }, { label: "Toplam Tutar", value: "₺284.500" }, { label: "Bekleyen Onay", value: "2 Taslak" }] }),
      Object.freeze({ type: "approval", badge: "İnsan Onayı", title: "Anadolu Dental — Teklif Taslağı Hazır", subtitle: "Cuma 14:00 takip öncesi gönderime hazır. Onaylarsan e-posta çıkacak.", tone: "warn" })
    ]),
    boundaryNote: "Müşteriye dış e-posta gönderimi ve fiyat indirimi hiçbir zaman kendiliğinden yapılmaz; önce senin dokunuşunu bekler."
  }),
  Object.freeze({
    id: "frontier-klinik-randevu",
    packId: "saha-satis",
    category: "saglik",
    categoryLabel: "Klinik & Randevu",
    name: "Klinik & Randevu Koordinatörü",
    roleTitle: "Randevu Akışı, Danışan Kartı & Kontrol Takipçisi",
    badge: "Klinik · Takvim",
    metric: "Boşlukları anında doldur",
    atmosphere: "minimal",
    colorPalette: "zumrut",
    wallpaper: "saglik-yasam",
    templateId: "gunduz-sade",
    accent: "#10B981",
    voiceStyle: "samimi",
    stylePreset: "sphere",
    tagline: "Bugünkü boş saatleri görür, iptal edilen slota yedek hastayı eşler ve nazik kontrol hatırlatması taslaklar.",
    connectors: Object.freeze({ mail: true, web: false, calendar: true, media: false }),
    voiceExamples: Object.freeze([
      "Yarın 15:30 slotuna Elif Yılmaz için kontrol randevusu aç",
      "Bugün boş kalan randevu saatlerini göster",
      "Danışan kartına Alerji / Not alanı ekle"
    ]),
    springboardApps: Object.freeze([
      Object.freeze({ id: "kl-saglik", title: "Sağlık Nabzı", icon: "heart", color: "#FF2D55", badge: 5 }),
      Object.freeze({ id: "kl-randevu", title: "Randevular", icon: "calendar", color: "#059669", badge: 2 }),
      Object.freeze({ id: "kl-danisan", title: "Klinik Kart", icon: "stethoscope", color: "#0D9488" }),
      Object.freeze({ id: "kl-ilac", title: "Su & Vitamin", icon: "droplet", color: "#0EA5E9" })
    ]),
    starterModules: Object.freeze([
      Object.freeze({
        slug: "klinik-randevular",
        title: "Sağlık & Klinik Takip",
        kind: "tasks",
        description: "Saatlik randevular, sağlık ölçümleri ve günlük su/takviye durumu",
        fields: [
          { key: "danisan", label: "Danışan / Konu", type: "text" },
          { key: "saat", label: "Tarih / Saat", type: "text" },
          { key: "miktar", label: "Ölçüm / Skor", type: "number" }
        ],
        kpis: [{ label: "Bugün", op: "count" }, { label: "Kontrol Bekleyen", op: "open" }]
      }),
      Object.freeze({
        slug: "danisan-kartlari",
        title: "Danışan Kartları",
        kind: "crm",
        description: "Görüşme geçmişi ve sonraki kontrol tarihleri",
        fields: [{ key: "not", label: "Kontrol Notu", type: "text" }],
        kpis: [{ label: "Toplam", op: "count" }, { label: "Kontrol Zamanı", op: "open" }]
      })
    ]),
    chainDemo: Object.freeze([
      Object.freeze({ step: "1", title: "İptali Anında Yakalar", detail: "\"14:00 randevusu iptal\" dediğinde bekleyen yedek listesini tarar." }),
      Object.freeze({ step: "2", title: "Yedek Slot Eşleşmesi", detail: "Uygun 2 danışanı öncelik ve mesafe notuyla ekrana getirir." }),
      Object.freeze({ step: "3", title: "Onaylı Hatırlatma", detail: "Gönderilecek kısa davet metnini senin onayına sunar." })
    ]),
    progressionPrompts: Object.freeze([
      "Randevulara 'Tedavi Oda No' ve 'Ücret Durumu' alanı ekle",
      "6 aydır kontrole gelmeyen danışanları listele",
      "Her sabah 08:15 günün randevu brifingini hazırla"
    ]),
    demoCards: Object.freeze([
      Object.freeze({ type: "briefing", badge: "Günlük Akış", title: "Bugün 11 Randevu · 1 Boş Slot", subtitle: "14:00 saati boşaldı. Bekleme listesinden 2 danışan uyumlu görünüyor." })
    ]),
    boundaryNote: "Danışan verileri sadece senin kişisel alanında kalır; dış bilgilendirme mesajları onay olmadan çıkmaz."
  }),
  Object.freeze({
    id: "frontier-eticaret-stok",
    packId: "eticaret-siparis",
    category: "operasyon",
    categoryLabel: "Stok & Sipariş",
    name: "E-Ticaret & Kritik Stok Kaptanı",
    roleTitle: "Kritik Stok Radarı, Sipariş & Tedarik Asistanı",
    badge: "Stok · Alarm",
    metric: "Kritik eşik → 1 tık talep",
    atmosphere: "safir",
    colorPalette: "kuzey",
    wallpaper: "apple-gece",
    templateId: "saha-hizli",
    accent: "#0284C7",
    voiceStyle: "hizli",
    stylePreset: "voxel",
    tagline: "Sayımı sesle veya listeyle girer; kritik seviyenin altına düşen ürünleri kırmızı alarmda toplar ve tedarik talebi taslaklar.",
    connectors: Object.freeze({ mail: true, web: true, calendar: false, media: false }),
    voiceExamples: Object.freeze([
      "Kutu Ambalaj M stokunu 180 adet düş, kritik sınırı 200 yap",
      "Kritik seviyenin altındaki tüm kalemleri göster",
      "Stok uygulamasına Tedarikçi Mail ve Raf Kodu alanı ekle"
    ]),
    springboardApps: Object.freeze([
      Object.freeze({ id: "st-kritik", title: "Kritik Stok", icon: "box", color: "#EA580C", badge: 3 }),
      Object.freeze({ id: "st-siparis", title: "Kargolar", icon: "truck", color: "#0284C7", badge: 9 }),
      Object.freeze({ id: "st-tedarik", title: "Tedarikçi", icon: "mail", color: "#0D9488" }),
      Object.freeze({ id: "st-sayim", title: "Hızlı Sayım", icon: "check", color: "#2563EB" })
    ]),
    starterModules: Object.freeze([
      Object.freeze({
        slug: "kritik-stoklar",
        title: "Stok & Kritik Alarm",
        kind: "stock",
        description: "Eşik bazlı stok takibi ve hızlı sayım güncelleme",
        fields: [
          { key: "urun", label: "Ürün Adı", type: "text" },
          { key: "adet", label: "Mevcut Adet", type: "number" },
          { key: "esik", label: "Kritik Eşik", type: "number" }
        ],
        kpis: [{ label: "Kalem", op: "count" }, { label: "Kritik", op: "open" }]
      }),
      Object.freeze({
        slug: "siparis-kuyrugu",
        title: "Sipariş Hazırlık",
        kind: "tasks",
        description: "Bekleyen ve kargoya hazır siparişler",
        fields: [{ key: "kargo", label: "Kargo / Müşteri", type: "text" }],
        kpis: [{ label: "Sipariş", op: "count" }, { label: "Hazırlanacak", op: "open" }]
      })
    ]),
    chainDemo: Object.freeze([
      Object.freeze({ step: "1", title: "Sayımı Anlık İşler", detail: "\"Cam şişe 50ml 42 adet kaldı\" dediğin anda sayacı günceller." }),
      Object.freeze({ step: "2", title: "Kritik Eşiği Yakalar", detail: "Alt sınırın (100) altına düştüğünü görünce kırmızı kritik listeye alır." }),
      Object.freeze({ step: "3", title: "Tedarik Sipariş Taslağı", detail: "Geçmiş birim maliyete göre yeniden sipariş mail taslağını açar." })
    ]),
    progressionPrompts: Object.freeze([
      "Stok kartına Son Alım Birim Fiyatı ve Raf Konumu ekle",
      "En hızlı tükenen ilk 5 kalem için haftalık tahmin çıkar",
      "Tedarikçi maili geldiğinde siparişle eşleştirip özetle"
    ]),
    demoCards: Object.freeze([
      Object.freeze({ type: "kpi", badge: "Depo Radarı", title: "3 Ürün Kritik Sınırın Altında", kpis: [{ label: "Kritik Kalem", value: "3" }, { label: "Kargoda", value: "14" }, { label: "Onay Taslağı", value: "1" }] })
    ]),
    boundaryNote: "Tedarikçi sipariş onayı ve ödeme tutarları her zaman insan onay kartıyla doğrulanır."
  }),
  Object.freeze({
    id: "frontier-kasa-cfo",
    packId: "kobi-crm-erp",
    category: "finans",
    categoryLabel: "Kasa & Finans",
    name: "Cep CFO & Kasa Kaptanı",
    roleTitle: "Tahsilat, Vade Takibi & Nakit Akış Asistanı",
    badge: "Finans · Anlık",
    metric: "Vade & Kasa Neti",
    atmosphere: "safir",
    colorPalette: "zumrut",
    wallpaper: "gece-zumrut",
    templateId: "komuta-kart",
    accent: "#7C3AED",
    voiceStyle: "resmi",
    stylePreset: "aurora",
    tagline: "Gelir-gider hareketlerini fişten veya sesten işler; yaklaşan vadeleri ve ay sonu kasa projeksiyonunu telefona özetler.",
    connectors: Object.freeze({ mail: true, web: false, calendar: true, media: false }),
    voiceExamples: Object.freeze([
      "Bugün 18.400 TL tahsilat, 4.200 TL kargo gideri kaydet",
      "Vadesi 7 gün içinde dolacak faturaları sırala",
      "Kasa uygulamasına KDV Oranı ve Banka Hesabı ekle"
    ]),
    springboardApps: Object.freeze([
      Object.freeze({ id: "cf-kasa", title: "Kasa Defteri", icon: "wallet", color: "#059669", badge: 2 }),
      Object.freeze({ id: "cf-vade", title: "Vadeler", icon: "receipt", color: "#7C3AED", badge: 3 }),
      Object.freeze({ id: "cf-ozet", title: "CFO Özeti", icon: "coins", color: "#D97706" }),
      Object.freeze({ id: "cf-onay", title: "Tahsilat Onay", icon: "shield", color: "#0EA5E9" })
    ]),
    starterModules: Object.freeze([
      Object.freeze({
        slug: "kasa-hareketleri",
        title: "Kasa & Nakit Akış",
        kind: "finance",
        description: "Günlük tahsilat, gider ve net bakiye kaydı",
        fields: [
          { key: "aciklama", label: "Açıklama", type: "text" },
          { key: "tutar", label: "Tutar (TL)", type: "number" },
          { key: "tip", label: "Gelir / Gider", type: "text" }
        ],
        kpis: [{ label: "İşlem", op: "count" }, { label: "Bekleyen Vade", op: "open" }]
      })
    ]),
    chainDemo: Object.freeze([
      Object.freeze({ step: "1", title: "Tahsilat & Gider Ayrıştırır", detail: "Söylediğin kalemi gelir/gider türü ve tutarıyla kasa modülüne işler." }),
      Object.freeze({ step: "2", title: "Vade Çakışmasını Hesaplar", detail: "Önümüzdeki 7 gün ödeme-tahsilat farkını tek kartta netleştirir." }),
      Object.freeze({ step: "3", title: "Nazik Hatırlatma Taslağı", detail: "Geciken alacaklar için kibar tahsilat hatırlatma maili hazırlar." })
    ]),
    progressionPrompts: Object.freeze([
      "Kasa hareketlerine Proje Kodu ve Vergi Kategori sütunu ekle",
      "Aylık sabit giderleri düşüp net serbest nakti hesapla",
      "Cuma günleri haftalık finans kapanış raporu hazırla"
    ]),
    demoCards: Object.freeze([
      Object.freeze({ type: "kpi", badge: "Nakit Nabzı", title: "7 Günlük Vade Dengesi", kpis: [{ label: "Beklenen Giriş", value: "₺94.000" }, { label: "Planlı Çıkış", value: "₺38.200" }, { label: "Net Fark", value: "+₺55.800" }] })
    ]),
    boundaryNote: "Para transferi, fatura iptali veya ödeme emri hiçbir zaman otonom çalışmaz; sadece hesaplar ve onay ister."
  }),
  Object.freeze({
    id: "frontier-emlak-vitrin",
    packId: "saha-satis",
    category: "satis",
    categoryLabel: "Emlak & Portföy",
    name: "Emlak Portföy & Eşleştirici",
    roleTitle: "Portföy, Alıcı Eşleştirme & Sunum Asistanı",
    badge: "Portföy · Eşleşme",
    metric: "İlan → Alıcı 1 sn",
    atmosphere: "amber",
    colorPalette: "mercan",
    wallpaper: "sicak-gunbatimi",
    templateId: "vitrin-kreator",
    accent: "#F43F5E",
    voiceStyle: "enerjik",
    stylePreset: "crystal",
    tagline: "Yeni portföy geldiğinde fiyat, m² ve konuma uyan kayıtlı alıcıları otomatik eşleştirir, sunum ve yer gösterim planı kurar.",
    connectors: Object.freeze({ mail: true, web: true, calendar: true, media: true }),
    voiceExamples: Object.freeze([
      "Caddebostan 3+1 145m2 12.5M TL portföy ekle ve alıcı eşleştir",
      "Yarın saat 16:00 yer gösterme randevusu oluştur",
      "Portföy kartına Krediye Uygunluk ve Tapu Tipi ekle"
    ]),
    springboardApps: Object.freeze([
      Object.freeze({ id: "em-portfoy", title: "Portföy", icon: "building", color: "#E11D48", badge: 6 }),
      Object.freeze({ id: "em-alici", title: "Alıcı Havuzu", icon: "users", color: "#F97316", badge: 3 }),
      Object.freeze({ id: "em-sunum", title: "Görsel Sunum", icon: "image", color: "#8B5CF6" }),
      Object.freeze({ id: "em-gosterim", title: "Gösterimler", icon: "calendar", color: "#10B981" })
    ]),
    starterModules: Object.freeze([
      Object.freeze({
        slug: "emlak-portfoy",
        title: "Portföy İlanları",
        kind: "crm",
        description: "Aktif daire/ticari portföy ve fiyat geçmişi",
        fields: [
          { key: "baslik", label: "Konum / Tip", type: "text" },
          { key: "fiyat", label: "Fiyat (TL)", type: "number" },
          { key: "m2", label: "Net m²", type: "number" }
        ],
        kpis: [{ label: "Aktif İlan", op: "count" }, { label: "Eşleşen Alıcı", op: "open" }]
      })
    ]),
    chainDemo: Object.freeze([
      Object.freeze({ step: "1", title: "Portföyü Kaydeder", detail: "Semt, m², oda ve fiyat bilgisiyle yeni portföy kartı açar." }),
      Object.freeze({ step: "2", title: "Bütçe Uyumu Taraması", detail: "Mevcut alıcı talepleri arasında bütçe ve bölge uyuşanları sıralar." }),
      Object.freeze({ step: "3", title: "Vitrin Görseli + Davet", detail: "Modern ilan kapak görseli ve yer gösterim mesaj taslağı hazırlar." })
    ]),
    progressionPrompts: Object.freeze([
      "Portföy modülüne Aidat ve Cephe bilgisi ekle",
      "Fiyatı düşen ilanları öne çıkaran özet akışı kur",
      "Sosyal medya için kare portföy kapak görseli üret"
    ]),
    demoCards: Object.freeze([
      Object.freeze({ type: "briefing", badge: "Alıcı Eşleşmesi", title: "Yeni 3+1 İlanına 4 Uygun Alıcı", subtitle: "Bütçe aralığı %95 uyumlu 4 kayıtlı müşteri bulundu. Sunum taslağı hazır." })
    ]),
    boundaryNote: "Müşteriye ilan bağlantısı veya sözleşme gönderimi öncesinde mutlaka onay kartı açılır."
  }),
  Object.freeze({
    id: "frontier-kreator-medya",
    packId: "kobi-crm-erp",
    category: "medya",
    categoryLabel: "Kreatör & Web",
    name: "Kreatör Web & Medya Yönetmeni",
    roleTitle: "Web Araştırma, Görsel Üretimi & İçerik Asistanı",
    badge: "Kreatif · Medya",
    metric: "Araştır + Üret + Planla",
    atmosphere: "amber",
    colorPalette: "gunes",
    wallpaper: "kuzey-isigi",
    templateId: "orb-ses",
    accent: "#D97706",
    voiceStyle: "enerjik",
    stylePreset: "mascot3d",
    tagline: "Web'den güncel gündemi okur, içerik takvimine seri fikri ekler, aynı anda marka renginde konsept kapak görseli üretir.",
    connectors: Object.freeze({ mail: true, web: true, calendar: true, media: true }),
    voiceExamples: Object.freeze([
      "Bu haftaki yapay zekâ trendlerini araştır, 3 içerik fikri ve kapak görseli üret",
      "Cuma yayınlanacak gönderi için başlık alternatifleri yaz",
      "İçerik takvimine Platform ve Performans Puanı ekle"
    ]),
    springboardApps: Object.freeze([
      Object.freeze({ id: "kr-takvim", title: "İçerik Akışı", icon: "calendar", color: "#D97706", badge: 4 }),
      Object.freeze({ id: "kr-medya", title: "Görsel Stüdyo", icon: "image", color: "#EA580C", badge: 2 }),
      Object.freeze({ id: "kr-web", title: "Web Kaynak", icon: "globe", color: "#0284C7" }),
      Object.freeze({ id: "kr-fikir", title: "Fikir Havuzu", icon: "note", color: "#059669" })
    ]),
    starterModules: Object.freeze([
      Object.freeze({
        slug: "icerik-takvimi",
        title: "İçerik Takvimi",
        kind: "tasks",
        description: "Araştırma kaynaklı içerik serileri ve yayın tarihleri",
        fields: [
          { key: "konu", label: "Konu Başlığı", type: "text" },
          { key: "kanal", label: "Platform", type: "text" },
          { key: "tarih", label: "Yayın Günü", type: "text" }
        ],
        kpis: [{ label: "Planlı", op: "count" }, { label: "Taslak", op: "open" }]
      })
    ]),
    chainDemo: Object.freeze([
      Object.freeze({ step: "1", title: "Web'i Tarayıp Kaynak Toplar", detail: "Doğrulanmış güncel makalelerden 3 ana içgörü çıkarır." }),
      Object.freeze({ step: "2", title: "Takvim & Metin Kartı Açar", detail: "Kanca cümlesi ve yayın günüyle içerik modülüne işler." }),
      Object.freeze({ step: "3", title: "Konsept Görsel Üretir", detail: "Marka tonunda kapak görselini oluşturup galeri uygulamana kaydeder." })
    ]),
    progressionPrompts: Object.freeze([
      "İçerik modülüne Okunma Süresi ve CTA Notu sütunu ekle",
      "Üretilen kapak görselini dikey hikaye oranına uyarla",
      "Bülten taslağını onay kutuma hazırla"
    ]),
    demoCards: Object.freeze([
      Object.freeze({ type: "briefing", badge: "Araştırma + Görsel", title: "3 Trend Konu & Konsept Görsel Hazır", subtitle: "Web kaynak özetlendi, 2 kare kapak görseli stüdyo galerisine kaydedildi." })
    ]),
    boundaryNote: "Telif ve yayın yetkisi her zaman sende; doğrudan yayın veya bülten çıkışı yapmadan onayına sunar."
  })
]);

export const AGENT_PROGRESSION_TRACKS = Object.freeze([
  Object.freeze({
    id: "stage-1-app",
    step: "1",
    badge: "30 Saniye",
    title: "Mini Uygulama Kur",
    summary: "QR okuttuğun ekranda + simgesine dokun ya da asistanına \"Bana CRM kur\" de; telefon ana ekranına özel ikonuyla yerleşsin.",
    examplePrompt: "Bana sade bir CRM müşteri takip ve teklif uygulaması kur",
    tip: "Hazır Mobil Tarifler tek dokunuşla başlar, ardından her ekranı kendine göre adlandırabilirsin."
  }),
  Object.freeze({
    id: "stage-2-evolve",
    step: "2",
    badge: "Sıfır Kod Evrim",
    title: "Konuşarak Uygulamayı Büyüt",
    summary: "İşin büyüdükçe asistanından mevcut uygulamana yeni alan, KPI kartı, renk veya kategori eklemesini iste.",
    examplePrompt: "Müşteri CRM uygulamama 'Vade Tarihi' ve 'Öncelik' alanı ekle",
    tip: "Şema evrimi eklemeli çalışır; eski kayıtların silinmez ve bozulmaz."
  }),
  Object.freeze({
    id: "stage-3-chain",
    step: "3",
    badge: "Çoklu Araç",
    title: "Web, Medya & E-Postayı Zincirle",
    summary: "Tek cümleyle web'den araştırma yaptır, elde ettiği bulgudan görsel ürettir, sonuçları ilgili mini uygulamana yazdır.",
    examplePrompt: "Sektör trendini araştır, özet kartı aç ve kapak görseli üret",
    tip: "Elde edilen her çıktı mini uygulamalarındaki ilgili karta ve galeriye otomatik bağlanır."
  }),
  Object.freeze({
    id: "stage-4-autopilot",
    step: "4",
    badge: "Güvenli Otonomi",
    title: "7/24 Brifing & Tek Dokunuş Onay",
    summary: "Asistanın sabah brifingini ve kritik uyarıları kendiliğinden hazırlasın; dış mail, silme ve ödeme her zaman senin onayından geçsin.",
    examplePrompt: "Her sabah 08:30 için bekleyen işler ve kritik stok özeti taslağı hazırla",
    tip: "Denetim günlüğünde hangi kararın neden alındığını her an şeffafça inceleyebilirsin."
  })
]);

export function findFrontierAgent(frontierId) {
  return AGENT_FRONTIER_SHOWCASE.find((item) => item.id === frontierId) || null;
}

export function buildFrontierAgentPayload(frontierId) {
  const item = findFrontierAgent(frontierId);
  if (!item) return null;
  const mobileUi = normalizeMobileUi({
    templateId: item.templateId,
    colorPalette: item.colorPalette,
    wallpaper: item.wallpaper || "",
    platformStyle: item.platformStyle || "apple",
    surfaceTheme: "dark",
    greeting: item.tagline,
    quickActions: item.voiceExamples.map((ex) => ({
      label: clipPlainText(ex, 32),
      command: ex
    }))
  }, { packId: item.packId, category: item.category, name: item.name, goal: item.tagline, atmosphere: item.atmosphere });
  return {
    frontierId: item.id,
    packId: item.packId,
    name: item.name,
    roleTitle: item.roleTitle,
    persona: clipPlainText(`${item.tagline} ${item.boundaryNote}`, 580),
    category: item.category,
    atmosphere: item.atmosphere,
    stylePreset: item.stylePreset,
    accent: item.accent,
    voiceStyle: item.voiceStyle,
    connectors: { ...item.connectors },
    starterModules: item.starterModules.map((m) => ({
      slug: m.slug,
      title: m.title,
      kind: m.kind,
      description: m.description,
      fields: Array.isArray(m.fields) ? [...m.fields] : [],
      kpis: Array.isArray(m.kpis) ? [...m.kpis] : []
    })),
    voiceExamples: [...item.voiceExamples],
    mobileUiTemplateId: mobileUi.templateId,
    mobileUi
  };
}

