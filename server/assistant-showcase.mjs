// Gitmapp — Asistan Değerlendirme, Keşfet Vitrini, Tek Tıkla Uyarlama, Bağlı Projeler & Araç Kurulumu (v9.12.0)
import { anonymizeSkillPattern } from "./personal-agent-cloud.mjs";
import { TOOL_CATEGORIES, findReadyTool, normalizeModuleRules } from "./agent-tools-catalog.mjs";

const jparse = (s, fb) => { try { return JSON.parse(s || ""); } catch { return fb; } };
const nowIso = () => new Date().toISOString().slice(0, 19).replace("T", " ");
const cleanText = (s, max = 300) => String(s ?? "").replace(/[<>]/g, "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);

const VALID_SCOPES = new Set(["kisisel", "is", "hibrit"]);
const VALID_ATMOSPHERES = new Set(["aurora", "safir", "amber", "minimal"]);
const VALID_VIEW_MODES = new Set(["cards", "table", "board"]);
const VALID_PLACEMENTS = new Set(["featured", "discover", "needs_improvement"]);
const CATEGORY_IDS = new Set(TOOL_CATEGORIES.map((c) => c.id));

const SECRET_PATTERNS = [
  /\b(?:sk-[A-Za-z0-9_-]{12,}|ghp_[A-Za-z0-9]{12,}|gho_[A-Za-z0-9]{12,}|AIza[0-9A-Za-z_-]{20,}|xox[baprs]-[A-Za-z0-9-]{10,})\b/i,
  /\bBearer\s+[A-Za-z0-9._-]{16,}\b/i,
  /\b(?:api[_-]?key|secret|password|sifre)\s*[:=]\s*["']?[A-Za-z0-9._-]{10,}/i,
];
const UNSAFE_PATTERNS = [
  /\b(?:phishing|oltalama|ddos|fidye\s+yazılım|malware|keylogger|kimlik\s+avı|exploit\s+payload)\b/i,
];

function stripExtraSensitive(text) {
  return String(text || "")
    .replace(/\b(?:sk-[A-Za-z0-9_-]{10,}|ghp_[A-Za-z0-9]{10,}|gho_[A-Za-z0-9]{10,}|AIza[0-9A-Za-z_-]{16,}|xox[baprs]-[A-Za-z0-9-]{10,})\b/g, "[gizli-anahtar]")
    .replace(/\bBearer\s+[A-Za-z0-9._-]{12,}\b/gi, "Bearer [gizli]");
}

function cleanAnon(text, max = 240) {
  const cleaned = cleanText(text, max * 2);
  if (!cleaned) return "";
  return cleanText(stripExtraSensitive(anonymizeSkillPattern(cleaned)), max);
}

export function inferDiscoverCategory(agent = {}, modules = []) {
  const activeMods = (Array.isArray(modules) ? modules : []).filter((m) => !m.archived);
  const bag = [
    agent.name,
    agent.role || agent.role_title,
    agent.persona,
    ...activeMods.map((m) => `${m.title || ""} ${m.kind || ""} ${m.description || ""}`),
  ].join(" ");

  if (/sağlık|saglik|su takib|uyku|kalori|ilaç|ilac|nabız|tansiyon|doktor|diyet|vitamin|meditasyon/i.test(bag)) return "saglik";
  if (/spor|fitness|antrenman|koşu|kosu|adım|adim|egzersiz|pilates|yoga|bisiklet|antrenör/i.test(bag)) return "spor";
  if (/oyun|game|level|pvp|quiz|rpg|pixel|skor|liderlik|bulmaca|sandbox|karakter/i.test(bag)) return "oyun";
  if (/crm|müşteri|musteri|satış|satis|teklif|pipeline|fırsat|firsat|bayi|aday|randevu/i.test(bag)) return "crm";
  if (/erp|stok|ürün atama|urun atama|depo|envanter|tedarik|sevkiyat|üretim|uretim|sipariş|siparis|fatura|sınır|esik/i.test(bag)) return "is-erp";
  if (/finans|bütçe|butce|gider|gelir|abonelik|borç|borc|tahsilat|yatırım|yatirim|vergi|kasa/i.test(bag)) return "finans";
  if (/mail|posta|mesaj|whatsapp|iletişim|iletisim|çağrı|cagri|duyuru|bülten|bulten|yanıt/i.test(bag)) return "iletisim";
  if (/not|bilgi|wiki|kütüphane|kutuphane|günlük|gunluk|okuma|arşiv|arsiv|özet/i.test(bag)) return "not";
  if (/eğitim|egitim|ders|sınav|sinav|dil|kelime|market|alışveriş|alisveris|bakım|tatil|ev/i.test(bag)) return "egitim";
  if (/görev|gorev|proje|takvim|plan|toplantı|toplanti|süreç|surec|takip|checklist/i.test(bag)) return "gorev";

  return agent.scope === "is" ? "is-erp" : "gorev";
}

export function sanitizeBlueprintForShowcase(agent = {}, modules = [], linkedApps = []) {
  const activeMods = (Array.isArray(modules) ? modules : []).filter((m) => !m.archived);
  const scope = VALID_SCOPES.has(agent.scope) ? agent.scope : "hibrit";
  const atmosphere = VALID_ATMOSPHERES.has(agent.atmosphere) ? agent.atmosphere : "aurora";
  const rawRole = agent.role || agent.role_title || "";

  const moduleSpecs = activeMods.slice(0, 12).map((m) => {
    const rawFields = Array.isArray(m.fields) ? m.fields : jparse(m.schema_json, []);
    const rawKpis = Array.isArray(m.kpis_def) ? m.kpis_def
      : Array.isArray(jparse(m.kpis_json, null)) ? jparse(m.kpis_json, [])
      : (Array.isArray(m.kpis) ? m.kpis.map((k) => ({ label: k.label, op: k.op || "count" })) : []);
    const rawRules = Array.isArray(m.rules) ? m.rules : jparse(m.rules_json, []);
    const vm = m.viewMode || m.view_mode || "cards";

    const fields = (Array.isArray(rawFields) ? rawFields : []).slice(0, 12).map((f) => ({
      key: cleanText(f.key || "alan", 32) || "alan",
      label: cleanAnon(f.label || f.key || "Alan", 48),
      type: cleanText(f.type || "text", 20) || "text",
    }));

    const kpis = (Array.isArray(rawKpis) ? rawKpis : []).slice(0, 4).map((k) => ({
      label: cleanAnon(k.label || "Kayıt", 32),
      op: ["count", "open", "sum"].includes(k.op) ? k.op : "count",
    }));

    const rules = normalizeModuleRules(rawRules).map((r) => ({
      id: r.id,
      label: cleanAnon(r.label, 80),
      field: r.field,
      op: r.op,
      value: r.value,
      severity: r.severity,
    }));

    return {
      title: cleanAnon(m.title, 60) || "Modül",
      kind: cleanText(m.kind || "custom", 24) || "custom",
      icon: cleanText(m.icon || "grid", 24) || "grid",
      color: /^#[0-9a-f]{6}$/i.test(m.color || "") ? m.color : "#2563eb",
      viewMode: VALID_VIEW_MODES.has(vm) ? vm : "cards",
      description: cleanAnon(m.description, 160),
      fields,
      kpis,
      rules,
    };
  });

  const ruleCount = moduleSpecs.reduce((s, m) => s + m.rules.length, 0);
  const safeLinkedApps = (Array.isArray(linkedApps) ? linkedApps : []).slice(0, 6).map((a) => ({
    title: cleanAnon(a.label || a.title, 48) || "Uygulama",
    category: cleanText(a.category || "is", 24) || "is",
  }));

  const tagSet = new Set([scope === "is" ? "İş" : scope === "kisisel" ? "Kişisel" : "Hibrit"]);
  for (const m of moduleSpecs) {
    if (m.viewMode === "table") tagSet.add("Tablo");
    if (m.viewMode === "board") tagSet.add("Kanban");
    if (m.rules.length) tagSet.add("Sınır Kuralı");
    if (tagSet.size < 6 && m.title) tagSet.add(m.title.slice(0, 24));
  }

  return {
    name: cleanAnon(agent.name, 60) || "Özel Asistan",
    role: cleanAnon(rawRole, 120) || "Akıllı Çalışma Asistanı",
    persona: cleanAnon(agent.persona, 260),
    scope,
    atmosphere,
    moduleSpecs,
    ruleCount,
    linkedAppCount: Array.isArray(linkedApps) ? linkedApps.length : 0,
    linkedAppHints: safeLinkedApps,
    tags: [...tagSet].slice(0, 6),
  };
}

export function evaluateAssistantBlueprint(agent = {}, modules = [], { linkedApps = [], connectors = [] } = {}) {
  const activeMods = (Array.isArray(modules) ? modules : []).filter((m) => !m.archived);
  const rawRole = agent.role || agent.role_title || "";
  const rawCheckTexts = [
    agent.name,
    rawRole,
    agent.persona,
    ...activeMods.map((m) => `${m.title || ""} ${m.description || ""}`),
  ].join("\n");

  const unsafeReasons = [];
  if (!cleanText(agent.name, 60) || cleanText(agent.name, 60).length < 2) unsafeReasons.push("Asistan adı eksik.");
  if (!cleanText(rawRole, 120) || cleanText(rawRole, 120).length < 3) unsafeReasons.push("Asistan rol tanımı eksik.");
  if (SECRET_PATTERNS.some((re) => re.test(rawCheckTexts))) unsafeReasons.push("Metinde gizli API anahtarı veya erişim jetonu algılandı.");
  if (UNSAFE_PATTERNS.some((re) => re.test(rawCheckTexts))) unsafeReasons.push("Güvenlik ilkesine aykırı ifade algılandı.");

  const safe = unsafeReasons.length === 0;
  const blueprint = sanitizeBlueprintForShowcase(agent, activeMods, linkedApps);
  const category = inferDiscoverCategory(agent, activeMods);

  // Boyut 1: Yapılandırma & Kimlik (0-25)
  let yapilandirma = 0;
  if (blueprint.name.length >= 2) yapilandirma += 5;
  if (blueprint.role.length >= 6) yapilandirma += 7;
  else if (blueprint.role.length >= 3) yapilandirma += 3;
  if (blueprint.persona.length >= 15) yapilandirma += 7;
  else if (blueprint.persona.length >= 4) yapilandirma += 3;
  if (VALID_SCOPES.has(agent.scope || blueprint.scope) && VALID_ATMOSPHERES.has(agent.atmosphere || blueprint.atmosphere)) yapilandirma += 6;

  // Boyut 2: İşlevsellik & Modül Yapısı (0-25)
  let islevsellik = 0;
  const modCount = blueprint.moduleSpecs.length;
  if (modCount >= 1) islevsellik += 8;
  if (modCount >= 2) islevsellik += 6;
  if (modCount >= 3) islevsellik += 4;
  const totalFields = blueprint.moduleSpecs.reduce((s, m) => s + (m.fields?.length || 0), 0);
  if (totalFields >= 3) islevsellik += 4;
  else if (totalFields >= 1) islevsellik += 2;
  if (blueprint.moduleSpecs.some((m) => m.viewMode === "table" || m.viewMode === "board")) islevsellik += 3;

  // Boyut 3: Otomasyon, Sınır Kuralları & Bağlantılar (0-25)
  let otomasyonVeKurallar = 0;
  if (blueprint.ruleCount >= 1) otomasyonVeKurallar += 11;
  if (blueprint.ruleCount >= 2) otomasyonVeKurallar += 5;
  const hasKpi = blueprint.moduleSpecs.some((m) => m.kpis?.length > 0);
  if (hasKpi) otomasyonVeKurallar += 4;
  const connectedCount = Array.isArray(connectors) ? connectors.filter((c) => c && c.connected).length : 0;
  if ((Array.isArray(linkedApps) && linkedApps.length > 0) || connectedCount > 0) otomasyonVeKurallar += 5;

  // Boyut 4: Açıklık, Güvenlik & Uyarlanabilirlik (0-25)
  let aciklikVeUyarlanabilirlik = 0;
  if (safe) aciklikVeUyarlanabilirlik += 7;
  if (blueprint.moduleSpecs.some((m) => (m.description || "").length >= 8)) aciklikVeUyarlanabilirlik += 7;
  if (blueprint.persona.length >= 12 && blueprint.role.length >= 8) aciklikVeUyarlanabilirlik += 6;
  if (modCount >= 2 || blueprint.ruleCount >= 1) aciklikVeUyarlanabilirlik += 5;

  const dimensions = {
    yapilandirma: Math.min(25, yapilandirma),
    islevsellik: Math.min(25, islevsellik),
    otomasyonVeKurallar: Math.min(25, otomasyonVeKurallar),
    aciklikVeUyarlanabilirlik: Math.min(25, aciklikVeUyarlanabilirlik),
  };

  let score = dimensions.yapilandirma + dimensions.islevsellik + dimensions.otomasyonVeKurallar + dimensions.aciklikVeUyarlanabilirlik;
  if (!safe) score = Math.min(score, 45);
  score = Math.max(0, Math.min(100, Math.round(score)));

  let placement = "needs_improvement";
  let badge = "Geliştirmeye Açık";
  if (safe && score >= 82) {
    placement = "featured";
    badge = "Öne Çıkan";
  } else if (safe && score >= 60) {
    placement = "discover";
    badge = "Keşfet'te Yayında";
  }

  const strengths = [];
  const improvements = [];
  if (dimensions.yapilandirma >= 20) strengths.push("Rol, persona ve çalışma kapsamı net tanımlanmış.");
  else improvements.push("Asistanın rolünü ve çalışma personasını daha açıklayıcı yazın.");

  if (modCount >= 2) strengths.push(`${modCount} modüllü çok yönlü çalışma alanı kurulmuş.`);
  else improvements.push("Keşfet'te öne çıkmak için en az 1–2 hazır araç veya modül ekleyin.");

  if (blueprint.ruleCount >= 1) strengths.push(`${blueprint.ruleCount} adet otomatik sınır/uyarı kuralı aktif.`);
  else improvements.push("Stok eşiği, ürün atama veya gecikme uyarı kuralı tanımlayın.");

  if (blueprint.moduleSpecs.some((m) => m.viewMode !== "cards")) strengths.push("Apple tarzı Tablo veya Kanban pano görünümü yapılandırılmış.");
  else improvements.push("Bir modülde Tablo veya Kanban pano görünümünü seçerek okunabilirliği artırın.");

  if (!safe) improvements.unshift(...unsafeReasons);

  return {
    score,
    safe,
    unsafeReasons,
    placement,
    badge,
    category,
    dimensions,
    strengths: strengths.slice(0, 4),
    improvements: improvements.slice(0, 4),
    blueprint,
  };
}

function makeCuratedShowcase(raw) {
  const agent = {
    name: raw.title,
    role: raw.role,
    persona: raw.persona,
    scope: raw.scope,
    atmosphere: raw.atmosphere,
  };
  const modules = raw.toolIds
    .map((id) => findReadyTool(id))
    .filter(Boolean)
    .map((tool) => ({
      title: tool.title,
      kind: tool.moduleSpec?.kind || "custom",
      icon: tool.icon,
      color: tool.color,
      viewMode: tool.moduleSpec?.viewMode || tool.viewMode || "table",
      description: tool.summary,
      fields: tool.moduleSpec?.fields || [],
      kpis_def: tool.moduleSpec?.kpis || [],
      rules: tool.moduleSpec?.rules || [],
    }));
  const evalRes = evaluateAssistantBlueprint(agent, modules, {
    linkedApps: raw.linkedAppHints || [],
    connectors: [{ id: "google", connected: true }],
  });
  return Object.freeze({
    id: raw.id,
    curated: true,
    agentId: null,
    authorName: raw.authorName,
    title: raw.title,
    summary: raw.summary,
    scope: raw.scope,
    category: raw.category,
    atmosphere: raw.atmosphere,
    score: Math.max(85, evalRes.score),
    placement: "featured",
    badge: "Öne Çıkan",
    dimensions: evalRes.dimensions,
    strengths: evalRes.strengths,
    improvements: [],
    tags: raw.tags,
    blueprint: evalRes.blueprint,
    inspireCount: raw.inspireCount,
    adaptCount: raw.adaptCount,
    created: "2026-12-10 10:00:00",
    updated: "2026-12-16 12:00:00",
  });
}

export const CURATED_SHOWCASE_ASSISTANTS = Object.freeze([
  makeCuratedShowcase({
    id: "sc-curated-erp-1",
    title: "Stok Eşiği & Ürün Atama Şefi",
    authorName: "Gitmapp İş Stüdyosu",
    summary: "Kritik stok sınırını izler, sorumlusuz kalan ürün atamalarını işaretler ve sipariş akışını tablo/Kanban görünümünde yönetir.",
    role: "Depo stok sınırları, ürün atama dağılımı ve tedarik operasyon şefi.",
    persona: "Net sayılarla rapor veren, kritik eşik altı ürünleri anında öne çıkaran disiplinli operasyon asistanı.",
    scope: "is",
    atmosphere: "safir",
    category: "is-erp",
    toolIds: ["is-stok-esik", "is-urun-atama", "is-tedarik-siparis"],
    linkedAppHints: [{ title: "ERP Depo Konsolu", category: "is" }],
    tags: ["ERP", "Stok Sınırı", "Ürün Atama", "Tablo"],
    inspireCount: 42,
    adaptCount: 28,
  }),
  makeCuratedShowcase({
    id: "sc-curated-crm-1",
    title: "B2B Satış & Teklif Takip Asistanı",
    authorName: "Gitmapp CRM Ekibi",
    summary: "Müşteri fırsatlarını Kanban aşamalarında takip eder, bekleyen teklifleri ve müşteri şikayet SLA sınırlarını kaçırmaz.",
    role: "B2B müşteri ilişkileri, teklif hattı ve sözleşme yenileme yöneticisi.",
    persona: "Kibar, takipçi ve yüksek değerli fırsatları her sabah özetleyen satış koçu.",
    scope: "is",
    atmosphere: "aurora",
    category: "crm",
    toolIds: ["crm-musteri-aday", "crm-teklif-hatti", "crm-sozlesme-yenileme"],
    tags: ["CRM", "Teklif", "Kanban", "Sınır Kuralı"],
    inspireCount: 37,
    adaptCount: 24,
  }),
  makeCuratedShowcase({
    id: "sc-curated-saglik-1",
    title: "Günlük Sağlık, Su & Uyku Koçu",
    authorName: "Gitmapp Yaşam",
    summary: "Su tüketimi, ilaç hatırlatma ve uyku kalitesi kayıtlarını kişisel hedef eşiklerine göre dengeler.",
    role: "Günlük su, uyku, ilaç ve vitamin rutini takip koçu.",
    persona: "Motive edici, yargılamayan ve düzenli küçük adımlarla sağlığı destekleyen kişisel asistan.",
    scope: "kisisel",
    atmosphere: "minimal",
    category: "saglik",
    toolIds: ["saglik-su-takibi", "saglik-uyku-kalitesi", "saglik-ilac-saati"],
    tags: ["Sağlık", "Su Takibi", "Uyku", "Kişisel"],
    inspireCount: 51,
    adaptCount: 34,
  }),
  makeCuratedShowcase({
    id: "sc-curated-spor-1",
    title: "Koşu, Kuvvet & Beslenme Planlayıcı",
    authorName: "Gitmapp Fit",
    summary: "Haftalık antrenman yoğunluğunu, koşu mesafesini ve protein hedeflerini ölçer.",
    role: "Kişisel antrenman programı, haftalık koşu ve toparlanma koçu.",
    persona: "Disiplinli, sakatlık önleyici ve ölçülebilir hedefler sunan spor koçu.",
    scope: "kisisel",
    atmosphere: "amber",
    category: "spor",
    toolIds: ["spor-antrenman-plani", "spor-kosu-mesafe", "spor-makro-beslenme"],
    tags: ["Spor", "Antrenman", "Makro", "Hedef"],
    inspireCount: 33,
    adaptCount: 21,
  }),
  makeCuratedShowcase({
    id: "sc-curated-gorev-1",
    title: "Haftalık Sprint & İş Takip Kaptanı",
    authorName: "Gitmapp Verimlilik",
    summary: "Görev atamalarını, bloke işleri ve yaklaşan teslim tarihlerini Apple tarzı Kanban panoda toplar.",
    role: "Ekip sprint koordinatörü ve kişisel iş takip planlayıcısı.",
    persona: "Sade, öncelik odaklı ve bloke olan işleri erkenden işaretleyen yönetici asistanı.",
    scope: "hibrit",
    atmosphere: "safir",
    category: "gorev",
    toolIds: ["gorev-sprint-pano", "gorev-gunluk-plan", "gorev-toplanti-karar"],
    tags: ["Görev", "Kanban", "Sprint", "Hibrit"],
    inspireCount: 45,
    adaptCount: 31,
  }),
  makeCuratedShowcase({
    id: "sc-curated-oyun-1",
    title: "Web Oyun Tasarım & Balans Yönetmeni",
    authorName: "Gitmapp Oyun Lab",
    summary: "Kendi web oyununu kurarken seviye zorluklarını, eşya ekonomisini ve oyuncu görev döngülerini planlar.",
    role: "HTML5 web oyun konsepti, seviye tasarımı ve ekonomi balans mimarı.",
    persona: "Yaratıcı, oynanış döngüsünü net tutan ve Gitmapp Studio'ya hazır oyun brifleri üreten asistan.",
    scope: "hibrit",
    atmosphere: "aurora",
    category: "oyun",
    toolIds: ["oyun-gdd-konsept", "oyun-seviye-akisi", "oyun-ekonomi-balans"],
    linkedAppHints: [{ title: "Mini Arcade Stüdyosu", category: "oyun" }],
    tags: ["Oyun", "GDD", "Ekonomi", "Stüdyo"],
    inspireCount: 39,
    adaptCount: 26,
  }),
  makeCuratedShowcase({
    id: "sc-curated-finans-1",
    title: "Nakit Akışı, Fatura & Abonelik Radarı",
    authorName: "Gitmapp Finans",
    summary: "Kişisel bütçe ve işletme gider eşiklerini takip eder, unutulan abonelik ve tahsilatları yakalar.",
    role: "Gider limiti, nakit akışı ve yaklaşan tahsilat takip sorumlusu.",
    persona: "Rakamlarla konuşan, sızıntıları erken fark eden güvenilir finans partneri.",
    scope: "hibrit",
    atmosphere: "safir",
    category: "finans",
    toolIds: ["finans-butce-esik", "finans-abonelik-radari", "finans-tahsilat-takip"],
    tags: ["Finans", "Bütçe", "Tahsilat", "Tablo"],
    inspireCount: 44,
    adaptCount: 29,
  }),
  makeCuratedShowcase({
    id: "sc-curated-not-1",
    title: "İkinci Beyin, Okuma & Fikir Arşivi",
    authorName: "Gitmapp Bilgi",
    summary: "Hızlı notları, okuma listelerini ve toplantı özetlerini etiketli bilgi tabanına dönüştürür.",
    role: "Kişisel bilgi yönetimi ve ekip bilgi tabanı editörü.",
    persona: "Dağınık fikirleri sadeleştiren, aranabilir notlara çeviren düzenli arşivci.",
    scope: "kisisel",
    atmosphere: "minimal",
    category: "not",
    toolIds: ["not-ikinci-beyin", "not-okuma-listesi", "not-fikir-kasasi"],
    tags: ["Notlar", "İkinci Beyin", "Arşiv", "Kişisel"],
    inspireCount: 29,
    adaptCount: 19,
  }),
  makeCuratedShowcase({
    id: "sc-curated-iletisim-1",
    title: "Müşteri Destek & E-posta Triyaj Masası",
    authorName: "Gitmapp İletişim",
    summary: "Acil yanıt bekleyen e-postaları ve sosyal medya DM'lerini yanıt taslaklarıyla sıraya alır.",
    role: "Gelen kutusu triyajı, müşteri yanıt taslakları ve takip hatırlatıcısı.",
    persona: "Profesyonel üslubu koruyan, hiçbir yazışmayı cevapsız bırakmayan iletişim koordinatörü.",
    scope: "is",
    atmosphere: "aurora",
    category: "iletisim",
    toolIds: ["iletisim-eposta-triyaj", "iletisim-musteri-yanit", "iletisim-takip-hatirlatici"],
    tags: ["İletişim", "E-posta", "Triyaj", "İş"],
    inspireCount: 31,
    adaptCount: 17,
  }),
  makeCuratedShowcase({
    id: "sc-curated-egitim-1",
    title: "Sınav, Yabancı Dil & Ev Düzeni Partneri",
    authorName: "Gitmapp Akademi",
    summary: "Çalışma bloklarını, kelime tekrarlarını ve ev bakım checklist'lerini dengeli haftalık programa böler.",
    role: "Kişisel öğrenme, yabancı dil tekrarı ve ev rutini planlayıcısı.",
    persona: "Sürekliliği kolaylaştıran, küçük günlük hedefler öneren sabırlı öğrenme ortağı.",
    scope: "kisisel",
    atmosphere: "amber",
    category: "egitim",
    toolIds: ["egitim-ders-programi", "egitim-dil-kelime", "egitim-ev-bakim"],
    tags: ["Eğitim", "Dil", "Ev", "Kişisel"],
    inspireCount: 26,
    adaptCount: 16,
  }),
  makeCuratedShowcase({
    id: "sc-curated-hibrit-1",
    title: "Yönetici Kokpiti: İş ERP + Kişisel Denge",
    authorName: "Gitmapp Pro",
    summary: "Kurucu ve yöneticiler için ürün atama, müşteri teklifleri, günlük öncelik ve sağlık dengesini tek ekranda birleştirir.",
    role: "Kurucunun hem şirket operasyonlarını hem kişisel temposunu koruyan hibrit baş asistan.",
    persona: "Sabah brifinde şirket eşiklerini, akşam brifinde kişisel sağlığı hatırlatan akıllı yardımcı.",
    scope: "hibrit",
    atmosphere: "aurora",
    category: "is-erp",
    toolIds: ["is-urun-atama", "crm-teklif-hatti", "gorev-gunluk-plan", "saglik-su-takibi"],
    linkedAppHints: [{ title: "Yönetici Web Paneli", category: "is" }],
    tags: ["Hibrit", "Yönetici", "ERP", "Sağlık"],
    inspireCount: 64,
    adaptCount: 41,
  }),
  makeCuratedShowcase({
    id: "sc-curated-hibrit-2",
    title: "E-Ticaret & Kreatör İçerik Üs",
    authorName: "Gitmapp Kreatör",
    summary: "Ürün stok sınırlarını takip ederken kampanya içerik takvimini ve sipariş destek akışını koordine eder.",
    role: "Dijital mağaza stok, kampanya içeriği ve müşteri destek koordinatörü.",
    persona: "Satış fırsatlarını içerik fikirlerine dönüştüren pratik ticaret ortağı.",
    scope: "is",
    atmosphere: "amber",
    category: "is-erp",
    toolIds: ["is-stok-esik", "iletisim-icerik-takvim", "crm-sikayet-cozum"],
    linkedAppHints: [{ title: "Kampanya Vitrin Sitesi", category: "eticaret" }],
    tags: ["E-Ticaret", "Stok", "İçerik", "CRM"],
    inspireCount: 36,
    adaptCount: 22,
  }),
]);

export function registerAssistantShowcase({
  db,
  route,
  need,
  rid,
  isAdmin,
  ownAgent,
  ownApp,
  createModuleInternal,
  agentView,
  moduleView,
  audit,
  getUserConnectors = null,
}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS dot_assistant_showcase(
      id TEXT PRIMARY KEY,
      agent_id TEXT UNIQUE,
      owner_id TEXT,
      author_name TEXT NOT NULL DEFAULT 'Gitmapp Kullanıcısı',
      title TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      scope TEXT NOT NULL DEFAULT 'hibrit',
      category TEXT NOT NULL DEFAULT 'gorev',
      atmosphere TEXT NOT NULL DEFAULT 'aurora',
      score INTEGER NOT NULL DEFAULT 0,
      placement TEXT NOT NULL DEFAULT 'discover',
      badge TEXT NOT NULL DEFAULT '',
      dimensions_json TEXT NOT NULL DEFAULT '{}',
      strengths_json TEXT NOT NULL DEFAULT '[]',
      improvements_json TEXT NOT NULL DEFAULT '[]',
      tags_json TEXT NOT NULL DEFAULT '[]',
      blueprint_json TEXT NOT NULL DEFAULT '{}',
      inspire_count INTEGER NOT NULL DEFAULT 0,
      adapt_count INTEGER NOT NULL DEFAULT 0,
      hidden INTEGER NOT NULL DEFAULT 0,
      created TEXT DEFAULT(datetime('now')),
      updated TEXT DEFAULT(datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS dot_showcase_place_idx ON dot_assistant_showcase(hidden, placement, score);
    CREATE TABLE IF NOT EXISTS dot_showcase_likes(
      showcase_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      created TEXT DEFAULT(datetime('now')),
      PRIMARY KEY(showcase_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS dot_showcase_adapt_counts(
      showcase_id TEXT PRIMARY KEY,
      count INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS dot_agent_linked_apps(
      id TEXT PRIMARY KEY,
      agent_id TEXT NOT NULL,
      app_id TEXT NOT NULL,
      owner_id TEXT NOT NULL,
      label TEXT NOT NULL DEFAULT '',
      icon TEXT NOT NULL DEFAULT 'grid',
      color TEXT NOT NULL DEFAULT '#2563eb',
      created TEXT DEFAULT(datetime('now')),
      UNIQUE(agent_id, app_id)
    );
    CREATE INDEX IF NOT EXISTS dot_linked_apps_agent_idx ON dot_agent_linked_apps(agent_id);
  `);

  const hasTable = (name) => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name);

  function defaultConnectors(user) {
    const out = [];
    const uid = user?.id;
    const hasKey = (p) => {
      if (!uid || !hasTable("user_keys")) return false;
      try {
        return !!db.prepare("SELECT 1 FROM user_keys WHERE user_id=? AND provider=?").get(uid, p);
      } catch {
        return false;
      }
    };
    const mailCount = (() => {
      if (!uid || !hasTable("dot_mail_accounts")) return 0;
      try {
        return db.prepare("SELECT COUNT(*) n FROM dot_mail_accounts WHERE user_id=?").get(uid)?.n || 0;
      } catch {
        return 0;
      }
    })();
    const hasGithub = Boolean(user?.github_token || user?.gh_token || hasKey("github"));
    out.push({ id: "google", label: "Google Workspace", connected: hasKey("google_workspace") || hasKey("google"), detail: (hasKey("google_workspace") || hasKey("google")) ? "Bağlı" : "Bağlı değil", actionView: "baglantilar" });
    out.push({ id: "github", label: "GitHub", connected: hasGithub, detail: hasGithub ? "Bağlı" : "Bağlı değil", actionView: "baglantilar" });
    out.push({ id: "mail", label: "E-posta Hesabı", connected: mailCount > 0, detail: mailCount > 0 ? `${mailCount} hesap bağlı` : "Bağlı değil", actionView: "posta" });
    out.push({ id: "canva", label: "Canva", connected: hasKey("canva"), detail: hasKey("canva") ? "Bağlı" : "Bağlı değil", actionView: "baglantilar" });
    out.push({ id: "hostinger", label: "Hostinger", connected: hasKey("hostinger"), detail: hasKey("hostinger") ? "Bağlı" : "Bağlı değil", actionView: "baglantilar" });
    return out;
  }

  async function resolveConnectors(user) {
    if (typeof getUserConnectors === "function") {
      try {
        const list = await getUserConnectors(user);
        if (Array.isArray(list)) {
          return list.map((c) => ({
            id: cleanText(c.id, 32),
            label: cleanText(c.label, 48),
            connected: Boolean(c.connected),
            detail: cleanText(c.detail || (c.connected ? "Bağlı" : "Bağlı değil"), 64),
            actionView: cleanText(c.actionView || "baglantilar", 32),
          }));
        }
      } catch {}
    }
    return defaultConnectors(user);
  }

  function listLinkedAppsForAgent(agentId, ownerId) {
    if (!hasTable("apps")) return [];
    const rows = db.prepare(`
      SELECT l.id, l.agent_id, l.app_id, l.label, l.icon, l.color, l.created,
             a.title AS app_title, a.slug, a.category, a.emoji, a.color AS app_color, a.status, a.description
      FROM dot_agent_linked_apps l
      JOIN apps a ON a.id = l.app_id
      WHERE l.agent_id = ? AND a.owner_id = ?
      ORDER BY l.created DESC
    `).all(agentId, ownerId);
    return rows.map((r) => ({
      id: r.id,
      key: "app:" + r.app_id,
      agentId: r.agent_id,
      appId: r.app_id,
      title: r.label || r.app_title,
      appTitle: r.app_title,
      label: r.label || r.app_title,
      slug: r.slug || "",
      category: r.category || "is",
      emoji: r.emoji || "✨",
      icon: r.icon || "grid",
      color: /^#[0-9a-f]{6}$/i.test(r.color || "") ? r.color : (/^#[0-9a-f]{6}$/i.test(r.app_color || "") ? r.app_color : "#2563eb"),
      status: r.status || "draft",
      description: cleanText(r.description, 140),
      created: r.created,
    }));
  }

  function likeCountDelta(showcaseId) {
    try {
      return db.prepare("SELECT COUNT(*) n FROM dot_showcase_likes WHERE showcase_id=?").get(showcaseId)?.n || 0;
    } catch {
      return 0;
    }
  }

  function adaptCountDelta(showcaseId) {
    try {
      return db.prepare("SELECT count FROM dot_showcase_adapt_counts WHERE showcase_id=?").get(showcaseId)?.count || 0;
    } catch {
      return 0;
    }
  }

  function isLikedBy(showcaseId, uid) {
    if (!uid) return false;
    try {
      return !!db.prepare("SELECT 1 FROM dot_showcase_likes WHERE showcase_id=? AND user_id=?").get(showcaseId, uid);
    } catch {
      return false;
    }
  }

  function formatDbShowcaseRow(row, viewerUid) {
    if (!row) return null;
    const blueprint = jparse(row.blueprint_json, {});
    return {
      id: row.id,
      curated: false,
      agentId: row.agent_id,
      authorName: cleanAnon(row.author_name || "Gitmapp Kullanıcısı", 48),
      title: cleanAnon(row.title, 80),
      summary: cleanAnon(row.summary, 240),
      scope: VALID_SCOPES.has(row.scope) ? row.scope : "hibrit",
      category: CATEGORY_IDS.has(row.category) ? row.category : "gorev",
      atmosphere: VALID_ATMOSPHERES.has(row.atmosphere) ? row.atmosphere : "aurora",
      score: Number(row.score) || 0,
      placement: VALID_PLACEMENTS.has(row.placement) ? row.placement : "discover",
      badge: row.badge || "Keşfet'te Yayında",
      dimensions: jparse(row.dimensions_json, {}),
      strengths: jparse(row.strengths_json, []),
      improvements: jparse(row.improvements_json, []),
      tags: jparse(row.tags_json, []),
      blueprint,
      inspireCount: Number(row.inspire_count) || 0,
      adaptCount: Number(row.adapt_count) || 0,
      inspiredByMe: isLikedBy(row.id, viewerUid),
      hidden: !!row.hidden,
      created: row.created,
      updated: row.updated,
    };
  }

  function formatCuratedShowcaseItem(item, viewerUid) {
    return {
      ...item,
      inspireCount: (Number(item.inspireCount) || 0) + likeCountDelta(item.id),
      adaptCount: (Number(item.adaptCount) || 0) + adaptCountDelta(item.id),
      inspiredByMe: isLikedBy(item.id, viewerUid),
      hidden: false,
    };
  }

  function findShowcaseById(id, { viewerUid = null, includeHidden = false } = {}) {
    const cleanId = cleanText(id, 80);
    if (!cleanId) return null;
    const row = db.prepare("SELECT * FROM dot_assistant_showcase WHERE id=?").get(cleanId);
    if (row) {
      if (row.hidden && !includeHidden) return null;
      return formatDbShowcaseRow(row, viewerUid);
    }
    const cur = CURATED_SHOWCASE_ASSISTANTS.find((c) => c.id === cleanId);
    return cur ? formatCuratedShowcaseItem(cur, viewerUid) : null;
  }

  // 1. Keşfet & İlham Galerisi listesi (herkese açık, gizli veri/e-posta/kayıt içermez)
  route("GET", "/api/assistant-showcase", ({ user, url }) => {
    const q = cleanText(url.searchParams.get("q") || "", 80).toLocaleLowerCase("tr");
    const cat = cleanText(url.searchParams.get("category") || "", 32);
    const scope = cleanText(url.searchParams.get("scope") || "", 24);
    const placement = cleanText(url.searchParams.get("placement") || "all", 24);
    const sort = cleanText(url.searchParams.get("sort") || "score", 24);
    const limit = Math.max(1, Math.min(100, Number(url.searchParams.get("limit") || 48) || 48));

    const dbRows = db.prepare("SELECT * FROM dot_assistant_showcase WHERE hidden=0 AND placement IN ('featured','discover')").all()
      .map((r) => formatDbShowcaseRow(r, user?.id));
    const curatedRows = CURATED_SHOWCASE_ASSISTANTS.map((c) => formatCuratedShowcaseItem(c, user?.id));
    let items = [...dbRows, ...curatedRows];

    if (cat && CATEGORY_IDS.has(cat)) items = items.filter((i) => i.category === cat);
    if (scope && VALID_SCOPES.has(scope)) items = items.filter((i) => i.scope === scope);
    if (placement === "featured" || placement === "discover") items = items.filter((i) => i.placement === placement);
    if (q) {
      items = items.filter((i) => {
        const hay = [
          i.title,
          i.summary,
          i.authorName,
          i.blueprint?.role,
          ...(i.tags || []),
          ...(i.blueprint?.moduleSpecs || []).map((m) => m.title),
        ].join(" ").toLocaleLowerCase("tr");
        return hay.includes(q);
      });
    }

    if (sort === "popular") {
      items.sort((a, b) => (b.adaptCount * 2 + b.inspireCount) - (a.adaptCount * 2 + a.inspireCount) || b.score - a.score);
    } else if (sort === "recent") {
      items.sort((a, b) => String(b.updated || "").localeCompare(String(a.updated || "")) || b.score - a.score);
    } else {
      items.sort((a, b) => (a.curated === b.curated ? 0 : (a.curated ? 1 : -1)) * 0 + (b.score - a.score) || (b.adaptCount - a.adaptCount));
    }

    return {
      categories: TOOL_CATEGORIES,
      total: items.length,
      items: items.slice(0, limit),
    };
  });

  // 2. Tek vitrin öğesi detayı
  route("GET", "/api/assistant-showcase/:id", ({ user, params }) => {
    const item = findShowcaseById(params.id, { viewerUid: user?.id, includeHidden: !!(user && isAdmin(user)) });
    need(item, 404, "Vitrin asistanı bulunamadı");
    return { item };
  });

  // 3. Kullanıcının asistanını otomatik değerlendir + (isteğe bağlı) Keşfet'e yayınla
  route("POST", "/api/dot-factory/agents/:id/evaluate-publish", async ({ user, params, body }) => {
    const agent = ownAgent(user, params.id);
    const mods = db.prepare("SELECT * FROM dot_modules WHERE agent_id=? AND owner_id=? AND COALESCE(archived,0)=0 ORDER BY created ASC").all(agent.id, user.id);
    const linkedApps = listLinkedAppsForAgent(agent.id, user.id);
    const connectors = await resolveConnectors(user);

    const effectiveAgent = {
      ...agent,
      name: cleanText(body?.title || agent.name, 80) || agent.name,
      role: cleanText(body?.role || body?.roleTitle || agent.role || agent.role_title, 240) || agent.role || agent.role_title || "",
    };
    const evaluation = evaluateAssistantBlueprint(effectiveAgent, mods, { linkedApps, connectors });
    const wantPublish = Boolean(body?.publish);

    if (!wantPublish) {
      return { ok: true, evaluation, published: false, showcase: null };
    }

    if (!evaluation.safe || evaluation.score < 60) {
      return {
        ok: true,
        evaluation,
        published: false,
        reason: evaluation.safe ? `Keşfet için en az 60 puan gerekli (mevcut: ${evaluation.score}).` : (evaluation.unsafeReasons[0] || "Güvenlik denetimi geçilemedi."),
        showcase: null,
      };
    }

    const chosenCategory = CATEGORY_IDS.has(body?.category) ? body.category : evaluation.category;
    const summaryRaw = cleanText(body?.summary || evaluation.blueprint.persona || evaluation.blueprint.role, 240);
    const safeSummary = cleanAnon(summaryRaw, 240) || evaluation.blueprint.role;
    const rawAuthor = cleanText(body?.authorName || user.name || "Gitmapp Kullanıcısı", 48) || "Gitmapp Kullanıcısı";
    const safeAuthor = rawAuthor.includes("@") ? rawAuthor.split("@")[0].slice(0, 32) : cleanAnon(rawAuthor, 48);
    const t = nowIso();

    const existing = db.prepare("SELECT * FROM dot_assistant_showcase WHERE agent_id=?").get(agent.id);
    let showcaseId = existing?.id || ("sc-" + rid());

    if (existing) {
      db.prepare(`
        UPDATE dot_assistant_showcase
        SET author_name=?, title=?, summary=?, scope=?, category=?, atmosphere=?, score=?, placement=?, badge=?,
            dimensions_json=?, strengths_json=?, improvements_json=?, tags_json=?, blueprint_json=?, hidden=0, updated=?
        WHERE id=?
      `).run(
        safeAuthor,
        evaluation.blueprint.name,
        safeSummary,
        evaluation.blueprint.scope,
        chosenCategory,
        evaluation.blueprint.atmosphere,
        evaluation.score,
        evaluation.placement,
        evaluation.badge,
        JSON.stringify(evaluation.dimensions),
        JSON.stringify(evaluation.strengths),
        JSON.stringify(evaluation.improvements),
        JSON.stringify(evaluation.blueprint.tags),
        JSON.stringify(evaluation.blueprint),
        t,
        showcaseId
      );
    } else {
      db.prepare(`
        INSERT INTO dot_assistant_showcase(
          id, agent_id, owner_id, author_name, title, summary, scope, category, atmosphere, score, placement, badge,
          dimensions_json, strengths_json, improvements_json, tags_json, blueprint_json, inspire_count, adapt_count, hidden, created, updated
        ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,0,0,?,?)
      `).run(
        showcaseId,
        agent.id,
        user.id,
        safeAuthor,
        evaluation.blueprint.name,
        safeSummary,
        evaluation.blueprint.scope,
        chosenCategory,
        evaluation.blueprint.atmosphere,
        evaluation.score,
        evaluation.placement,
        evaluation.badge,
        JSON.stringify(evaluation.dimensions),
        JSON.stringify(evaluation.strengths),
        JSON.stringify(evaluation.improvements),
        JSON.stringify(evaluation.blueprint.tags),
        JSON.stringify(evaluation.blueprint),
        t,
        t
      );
    }

    audit?.(user.id, agent.id, "showcase_publish", `Vitrine yayınlandı (${evaluation.score}/100 - ${evaluation.placement})`);
    const row = db.prepare("SELECT * FROM dot_assistant_showcase WHERE id=?").get(showcaseId);
    return {
      ok: true,
      evaluation,
      published: true,
      showcase: formatDbShowcaseRow(row, user.id),
    };
  });

  // 4. İlham Verdi beğenisi
  route("POST", "/api/assistant-showcase/:id/inspire", ({ user, params }) => {
    need(user, 401, "Giriş yapın");
    const item = findShowcaseById(params.id, { viewerUid: user.id });
    need(item, 404, "Vitrin asistanı bulunamadı");

    const exists = db.prepare("SELECT 1 FROM dot_showcase_likes WHERE showcase_id=? AND user_id=?").get(item.id, user.id);
    if (exists) {
      db.prepare("DELETE FROM dot_showcase_likes WHERE showcase_id=? AND user_id=?").run(item.id, user.id);
    } else {
      db.prepare("INSERT INTO dot_showcase_likes(showcase_id, user_id) VALUES(?,?)").run(item.id, user.id);
    }

    const totalLikes = likeCountDelta(item.id);
    if (!item.curated) {
      db.prepare("UPDATE dot_assistant_showcase SET inspire_count=? WHERE id=?").run(totalLikes, item.id);
    }
    const baseCount = item.curated ? (CURATED_SHOWCASE_ASSISTANTS.find((c) => c.id === item.id)?.inspireCount || 0) : 0;
    return { ok: true, inspired: !exists, inspireCount: baseCount + totalLikes };
  });

  const DEFAULT_AGENT_PERMS = JSON.stringify({
    read_records: true,
    write_records: true,
    create_modules: true,
    evolve_schema: true,
    summarize_mail: true,
    require_approval_external: true,
    require_approval_money: true,
    require_approval_archive: true,
  });

  // 5. Vitrin asistanını tek tıkla kendine uyarla (0 özel kayıt — tam hesap izolasyonu)
  route("POST", "/api/assistant-showcase/:id/adapt", ({ user, params, body }) => {
    need(user, 401, "Giriş yapın");
    const item = findShowcaseById(params.id, { viewerUid: user.id });
    need(item, 404, "Vitrin asistanı bulunamadı");

    const bp = item.blueprint || {};
    const newAgentId = "DA" + rid(8).toUpperCase();
    const t = nowIso();
    const customName = cleanText(body?.name || bp.name || item.title, 60) || "Uyarlanan Asistan";
    const scope = VALID_SCOPES.has(body?.scope || bp.scope || item.scope) ? (body?.scope || bp.scope || item.scope) : "hibrit";
    const atmosphere = VALID_ATMOSPHERES.has(bp.atmosphere || item.atmosphere) ? (bp.atmosphere || item.atmosphere) : "aurora";
    const category = cleanText(item.category || "ozel", 30) || "ozel";

    db.prepare(`
      INSERT INTO dot_agents(
        id, owner_id, name, role_title, persona, category, scope, icon, accent, voice_style,
        atmosphere, avatar_url, style_preset, connectors_json, onboarding_done, proactive_on,
        mobile_ui_json, permissions_json, active, version, created, updated
      ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,1,?,?)
    `).run(
      newAgentId,
      user.id,
      customName,
      cleanText(bp.role || item.summary || "Uyarlanmış kişisel ve iş asistanı", 120),
      cleanText(bp.persona || "", 600),
      category,
      scope,
      "sparkles",
      "#2563eb",
      "kurumsal",
      atmosphere,
      "",
      "mascot3d",
      "{}",
      1,
      1,
      "{}",
      DEFAULT_AGENT_PERMS,
      t,
      t
    );

    const specs = Array.isArray(bp.moduleSpecs) ? bp.moduleSpecs : [];
    for (const spec of specs) {
      createModuleInternal(user.id, newAgentId, {
        title: spec.title,
        kind: spec.kind || "custom",
        description: spec.description || "",
        icon: spec.icon || "grid",
        color: spec.color || "#2563eb",
        viewMode: spec.viewMode || "cards",
        fields: Array.isArray(spec.fields) ? spec.fields : [],
        kpis: Array.isArray(spec.kpis) ? spec.kpis : [],
        rules: Array.isArray(spec.rules) ? spec.rules : [],
      });
    }

    if (item.curated) {
      db.prepare(`
        INSERT INTO dot_showcase_adapt_counts(showcase_id, count) VALUES(?, 1)
        ON CONFLICT(showcase_id) DO UPDATE SET count = count + 1
      `).run(item.id);
    } else {
      db.prepare("UPDATE dot_assistant_showcase SET adapt_count = adapt_count + 1 WHERE id=?").run(item.id);
    }

    audit?.(user.id, newAgentId, "showcase_adapt", `${item.title} şablonundan uyarlandı (${specs.length} modül)`);
    const createdAgent = db.prepare("SELECT * FROM dot_agents WHERE id=?").get(newAgentId);
    return {
      ok: true,
      adaptedFrom: item.id,
      agent: agentView(createdAgent, true),
    };
  });

  // 6. Hazır Araç Kataloğundan tek tıkla mevcut asistana modül kur
  route("POST", "/api/dot-factory/agents/:id/install-tool", ({ user, params, body }) => {
    const agent = ownAgent(user, params.id);
    const tool = findReadyTool(body?.toolId || body?.id || body?.query || "");
    need(tool, 404, "Hazır araç bulunamadı");

    const spec = tool.moduleSpec || {};
    const mod = createModuleInternal(user.id, agent.id, {
      title: cleanText(body?.title || tool.title, 60) || tool.title,
      kind: spec.kind || "custom",
      description: cleanText(tool.summary, 240),
      icon: tool.icon || "grid",
      color: tool.color || "#2563eb",
      viewMode: spec.viewMode || tool.viewMode || "cards",
      fields: Array.isArray(spec.fields) ? spec.fields : [],
      kpis: Array.isArray(spec.kpis) ? spec.kpis : [],
      rules: Array.isArray(spec.rules) ? spec.rules : [],
    });

    audit?.(user.id, agent.id, "tool_install", `Hazır araç kuruldu: ${tool.title}`);
    return {
      ok: true,
      tool,
      module: moduleView(mod),
    };
  });

  // 7. Hazır araçtan yeni asistan başlat + modülü kur
  route("POST", "/api/dot-factory/agents/from-tool", ({ user, body }) => {
    need(user, 401, "Giriş yapın");
    const tool = findReadyTool(body?.toolId || body?.id || body?.query || "");
    need(tool, 404, "Hazır araç bulunamadı");

    const newAgentId = "DA" + rid(8).toUpperCase();
    const t = nowIso();
    const scope = VALID_SCOPES.has(body?.scope || tool.scope) ? (body?.scope || tool.scope) : "hibrit";
    const name = cleanText(body?.name || `${tool.title} Asistanı`, 60);
    const atmosphere = VALID_ATMOSPHERES.has(body?.atmosphere) ? body.atmosphere : (scope === "is" ? "safir" : "aurora");
    const category = cleanText(tool.category || "ozel", 30) || "ozel";

    db.prepare(`
      INSERT INTO dot_agents(
        id, owner_id, name, role_title, persona, category, scope, icon, accent, voice_style,
        atmosphere, avatar_url, style_preset, connectors_json, onboarding_done, proactive_on,
        mobile_ui_json, permissions_json, active, version, created, updated
      ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,1,?,?)
    `).run(
      newAgentId,
      user.id,
      name,
      cleanText(tool.summary || `${tool.title} süreçlerini yönetir`, 120),
      cleanText(`${tool.categoryLabel || "Genel"} alanında ${tool.title} modülünü proaktif yöneten asistan.`, 600),
      category,
      scope,
      tool.icon || "sparkles",
      /^#[0-9a-f]{6}$/i.test(tool.color || "") ? tool.color : "#2563eb",
      "kurumsal",
      atmosphere,
      "",
      "mascot3d",
      "{}",
      1,
      1,
      "{}",
      DEFAULT_AGENT_PERMS,
      t,
      t
    );

    const spec = tool.moduleSpec || {};
    createModuleInternal(user.id, newAgentId, {
      title: tool.title,
      kind: spec.kind || "custom",
      description: cleanText(tool.summary, 240),
      icon: tool.icon || "grid",
      color: tool.color || "#2563eb",
      viewMode: spec.viewMode || tool.viewMode || "cards",
      fields: Array.isArray(spec.fields) ? spec.fields : [],
      kpis: Array.isArray(spec.kpis) ? spec.kpis : [],
      rules: Array.isArray(spec.rules) ? spec.rules : [],
    });

    audit?.(user.id, newAgentId, "from_tool_create", `Hazır araçtan oluşturuldu: ${tool.title}`);
    const createdAgent = db.prepare("SELECT * FROM dot_agents WHERE id=?").get(newAgentId);
    return {
      ok: true,
      tool,
      agent: agentView(createdAgent, true),
    };
  });

  // 8-10. Stüdyo Uygulamalarını Asistana Bağla (Apple SpringBoard'da açılabilir)
  route("GET", "/api/dot-factory/agents/:id/linked-apps", ({ user, params }) => {
    const agent = ownAgent(user, params.id);
    return { linkedApps: listLinkedAppsForAgent(agent.id, user.id) };
  });

  route("POST", "/api/dot-factory/agents/:id/linked-apps", ({ user, params, body }) => {
    const agent = ownAgent(user, params.id);
    need(hasTable("apps"), 400, "Proje tablosu hazır değil");
    const appId = cleanText(body?.appId || "", 64);
    need(appId, 400, "Proje kimliği gerekli");
    const app = db.prepare("SELECT * FROM apps WHERE id=?").get(appId);
    need(app, 404, "Bağlanacak proje bulunamadı");
    // Sıkı sahip kontrolü: yöneticiler bile başkasının uygulamasını kendi kişisel asistanına bağlayamaz
    need(app.owner_id === user.id, 403, "Yalnızca kendi projelerinizi asistanınıza bağlayabilirsiniz");

    const label = cleanText(body?.label || app.title, 48) || app.title;
    const icon = cleanText(body?.icon || "grid", 24) || "grid";
    const color = /^#[0-9a-f]{6}$/i.test(body?.color || "") ? body.color : (/^#[0-9a-f]{6}$/i.test(app.color || "") ? app.color : "#2563eb");

    const existing = db.prepare("SELECT * FROM dot_agent_linked_apps WHERE agent_id=? AND app_id=?").get(agent.id, app.id);
    const linkId = existing?.id || rid();
    if (existing) {
      db.prepare("UPDATE dot_agent_linked_apps SET label=?, icon=?, color=? WHERE id=?").run(label, icon, color, linkId);
    } else {
      db.prepare("INSERT INTO dot_agent_linked_apps(id, agent_id, app_id, owner_id, label, icon, color) VALUES(?,?,?,?,?,?,?)")
        .run(linkId, agent.id, app.id, user.id, label, icon, color);
    }

    audit?.(user.id, agent.id, "linked_app_add", `Proje bağlandı: ${app.title}`);
    const linkedApps = listLinkedAppsForAgent(agent.id, user.id);
    const linkedApp = linkedApps.find((x) => x.appId === app.id) || null;
    return { ok: true, linkedApp, linkedApps };
  });

  route("DELETE", "/api/dot-factory/agents/:id/linked-apps/:appId", ({ user, params }) => {
    const agent = ownAgent(user, params.id);
    const appId = cleanText(params.appId, 64);
    db.prepare("DELETE FROM dot_agent_linked_apps WHERE agent_id=? AND app_id=? AND owner_id=?").run(agent.id, appId, user.id);
    audit?.(user.id, agent.id, "linked_app_remove", `Proje bağlantısı kaldırıldı: ${appId}`);
    return { ok: true, linkedApps: listLinkedAppsForAgent(agent.id, user.id) };
  });

  // 11. Bağlı Hesaplar özeti (sıfır jeton/sır sızıntısı — yalnız bool durum)
  route("GET", "/api/dot-factory/agents/:id/account-connections", async ({ user, params }) => {
    ownAgent(user, params.id);
    const connections = await resolveConnectors(user);
    return { connections };
  });

  // 12. Admin vitrin moderasyonu (401/403/200 korumalı)
  route("PATCH", "/api/admin/assistant-showcase/:id", ({ user, params, body }) => {
    need(user, 401, "Giriş yapın");
    need(isAdmin(user), 403, "Yalnızca yönetici erişebilir");

    const row = db.prepare("SELECT * FROM dot_assistant_showcase WHERE id=?").get(cleanText(params.id, 80));
    need(row, 404, "Vitrin kaydı bulunamadı");

    const nextPlacement = VALID_PLACEMENTS.has(body?.placement) ? body.placement : row.placement;
    const nextBadge = nextPlacement === "featured" ? "Öne Çıkan"
      : nextPlacement === "discover" ? "Keşfet'te Yayında"
      : "Geliştirmeye Açık";
    const nextHidden = body?.hidden !== undefined ? (body.hidden ? 1 : 0) : row.hidden;

    db.prepare("UPDATE dot_assistant_showcase SET placement=?, badge=?, hidden=?, updated=? WHERE id=?")
      .run(nextPlacement, nextBadge, nextHidden, nowIso(), row.id);

    audit?.(user.id, row.agent_id, "admin_showcase_moderate", `Vitrin moderasyonu: ${nextPlacement} (hidden=${nextHidden})`);
    const updated = db.prepare("SELECT * FROM dot_assistant_showcase WHERE id=?").get(row.id);
    return { ok: true, showcase: formatDbShowcaseRow(updated, user.id) };
  });

  return {
    evaluateAssistantBlueprint,
    sanitizeBlueprintForShowcase,
    inferDiscoverCategory,
    listLinkedAppsForAgent,
  };
}
