// Dot Fabrikası (v6.95.0): Kendini Geliştiren, Konuşarak Anlık ERP/CRM/Kişisel Modül Kuran
// ve Güvenliğini Kendi Sağlayan Yapay Zekâ Asistan Üretim Motoru.
//
// Güvenlik & Anayasa Kuralları (CLAUDE.md):
// - Her kullanıcı yalnızca kendi ürettiği Dot'ları, modülleri ve kayıtları görür.
// - Dışa mesaj gönderme, ödeme/para işlemi ve kayıt kaldırma asla otonom yürütülmez; onay kartına düşer.
// - Modül evrimi (self-evolution) yalnız eklemelidir; mevcut kullanıcı verisi silinmez.
// - Denetim günlüğüne (dot_factory_audit) kişisel veri / sır yazılmaz.
import crypto from "node:crypto";

const clip = (v, n) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f]/g, "").trim().slice(0, n);
const nowSql = () => new Date().toISOString().replace("T", " ").slice(0, 19);
const slugify = (s) =>
  String(s || "")
    .toLocaleLowerCase("tr")
    .replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "modul";
const tl = (kurus) => ((Number(kurus) || 0) / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";

export const DEFAULT_SANDBOX = Object.freeze({
  read_records: true,
  write_records: true,
  create_modules: true,
  evolve_schema: true,
  summarize_mail: true,
  // Riskli işlemler her zaman insan onayı gerektirir (kapatılamaz çekirdek kural)
  require_approval_external: true,
  require_approval_money: true,
  require_approval_archive: true,
});

export const DOT_BLUEPRINTS = Object.freeze([
  {
    id: "yonetici-mail",
    name: "Yönetici & E-Posta Dot",
    roleTitle: "Kişisel Yönetici Asistanı",
    category: "yonetici",
    icon: "mail",
    accent: "#2563eb",
    summary: "Gelen mailleri özetler, acil aksiyonları ayırır, toplantı kararlarını kaydeder ve güne net bir brifingle başlatır.",
    voiceExamples: [
      "Bugünkü mailleri özetle ve acil olanları ekrana getir",
      "Yarın saat 10:00 finans toplantısı görevini ekle",
      "Bu haftaki açık kararları ölç ve özetle",
    ],
    starterModules: [
      {
        slug: "mail-ozetleri", title: "E-Posta Özetleri & Aksiyonlar", kind: "mail",
        description: "Önemli e-postaların öncelikli özeti ve bekleyen yanıtlar",
        fields: [
          { key: "gonderen", label: "Gönderen", type: "text" },
          { key: "oncelik", label: "Öncelik", type: "status", options: ["Acil", "Normal", "Bilgi"] },
          { key: "aksiyon", label: "Sonraki Adım", type: "text" },
        ],
        kpis: [{ label: "Toplam Özet", op: "count" }, { label: "Açık Aksiyon", op: "open" }],
      },
      {
        slug: "yonetici-gorevleri", title: "Karar & Görev Defteri", kind: "task",
        description: "Sesli verilen yönetici görevleri ve tamamlanma durumu",
        fields: [
          { key: "sorumlu", label: "Sorumlu", type: "text" },
          { key: "termin", label: "Termin", type: "date" },
        ],
        kpis: [{ label: "Açık Görev", op: "open" }, { label: "Toplam Kayıt", op: "count" }],
      },
    ],
  },
  {
    id: "mini-crm",
    name: "CRM & Satış Dot",
    roleTitle: "Müşteri İlişkileri ve Fırsat Asistanı",
    category: "crm",
    icon: "users",
    accent: "#0d9488",
    summary: "Telefonda konuşarak müşteri kaydı açar, teklif tutarlarını tutar, takip tarihlerini yönetir ve satış hunisini ölçer.",
    voiceExamples: [
      "Anadolu Dental için 35.000 TL web + randevu fırsatı ekle",
      "Açık CRM fırsatlarını ve toplam satış boru hattını ölç",
      "CRM modülüne sektör ve öncelik alanı ekleyerek modülü geliştir",
    ],
    starterModules: [
      {
        slug: "crm-firsatlar", title: "CRM Müşteri & Fırsatlar", kind: "crm",
        description: "Müşteri görüşmeleri, teklif tutarları ve kapanış takibi",
        fields: [
          { key: "yetkili", label: "Yetkili", type: "text" },
          { key: "asama", label: "Aşama", type: "status", options: ["Yeni", "Demo", "Teklif", "Kazanıldı"] },
          { key: "not", label: "Görüşme Notu", type: "text" },
        ],
        kpis: [{ label: "Aktif Fırsat", op: "open" }, { label: "Toplam Tutar", op: "sum" }],
      },
    ],
  },
  {
    id: "mini-erp",
    name: "ERP & Nakit Akışı Dot",
    roleTitle: "Finans, Gider ve Stok Ölçüm Asistanı",
    category: "erp",
    icon: "chart",
    accent: "#7c3aed",
    summary: "Gelir, gider, tahsilat ve stok hareketlerini konuşarak kaydeder; anlık nakit akışı ve maliyet kartlarını ekrana getirir.",
    voiceExamples: [
      "18.500 TL sunucu ve bulut gideri ekle",
      "45.000 TL müşteri tahsilatı kaydet",
      "Aylık ERP finans özetini ve toplam tutarı ekrana getir",
    ],
    starterModules: [
      {
        slug: "erp-finans", title: "ERP Gelir & Gider Kayıtları", kind: "erp",
        description: "Anlık nakit akışı, tahsilat ve operasyon giderleri",
        fields: [
          { key: "tur", label: "Tür", type: "status", options: ["Gelir", "Gider", "Tahsilat"] },
          { key: "kategori", label: "Kategori", type: "text" },
        ],
        kpis: [{ label: "Kayıt Sayısı", op: "count" }, { label: "Toplam Hacim", op: "sum" }],
      },
      {
        slug: "erp-stok", title: "Hızlı Stok & Tedarik", kind: "erp",
        description: "Kritik stok ve tedarik sipariş takibi",
        fields: [
          { key: "adet", label: "Adet", type: "number" },
          { key: "depo", label: "Depo", type: "text" },
        ],
        kpis: [{ label: "Aktif Kalem", op: "open" }],
      },
    ],
  },
  {
    id: "saha-koc",
    name: "Saha Operasyon Dot",
    roleTitle: "10 Kişilik Saha & Demo Koordinatörü",
    category: "saha",
    icon: "briefcase",
    accent: "#d97706",
    summary: "Sahadaki iPad görüşmelerini, canlı demo notlarını, ön ödeme ve fatura takiplerini merkezle senkron özetler.",
    voiceExamples: [
      "Bugünkü saha demo notunu kaydet: Kadıköy Klinik mobil randevu istiyor",
      "Saha hedeflerini ölç ve özet kartı çıkar",
      "Saha takip modülüne bölge ve teslim tarihi alanı ekle",
    ],
    starterModules: [
      {
        slug: "saha-ziyaretler", title: "Saha Ziyaret & Demo Kayıtları", kind: "crm",
        description: "Müşteri ziyareti, canlı demo geri bildirimi ve tahsilat adımları",
        fields: [
          { key: "bolge", label: "Bölge", type: "text" },
          { key: "durum", label: "Durum", type: "status", options: ["Görüşme", "Demo", "Ön Ödeme", "Teslim"] },
        ],
        kpis: [{ label: "Açık Ziyaret", op: "open" }, { label: "Toplam Teklif", op: "sum" }],
      },
    ],
  },
  {
    id: "kisisel-asistan",
    name: "Kişisel Yaşam & Ölçüm Dot",
    roleTitle: "Günlük Plan, Not ve Ölçüm Asistanı",
    category: "kisisel",
    icon: "sparkles",
    accent: "#0891b2",
    summary: "Kişisel hedefler, günlük notlar, harcama ölçümü ve hatırlatmaları tek bir konuşma ekranında toplar.",
    voiceExamples: [
      "Bana günlük odak ve spor ölçüm modülü kur",
      "Bugün 45 dakika yürüyüş ve proje planlama tamamlandı kaydet",
      "Haftalık kişisel ölçüm özetimi göster",
    ],
    starterModules: [
      {
        slug: "gunluk-kayitlar", title: "Günlük Notlar & Hedefler", kind: "custom",
        description: "Kişisel görev, not ve günlük performans takibi",
        fields: [
          { key: "etiket", label: "Kategori", type: "text" },
          { key: "puan", label: "Ölçüm", type: "number" },
        ],
        kpis: [{ label: "Toplam Kayıt", op: "count" }, { label: "Açık Hedef", op: "open" }],
      },
    ],
  },
  {
    id: "guvenlik-denetci",
    name: "Güvenlik & Denetim Dot",
    roleTitle: "Otonomi ve Yetki Kalkanı Asistanı",
    category: "ozel",
    icon: "shield",
    accent: "#0f766e",
    summary: "Tüm asistanların yetki sınırlarını, insan onayı bekleyen riskli eylemleri ve şema değişikliklerini şeffafça denetler.",
    voiceExamples: [
      "Güvenlik durumunu ve onay bekleyen işlemleri özetle",
      "Yeni bir uyumluluk kontrol modülü kur",
      "Son şema değişikliklerini ve denetim izini getir",
    ],
    starterModules: [
      {
        slug: "guvenlik-kontrolleri", title: "Güvenlik & Yetki Kontrolleri", kind: "kpi",
        description: "Asistan izinleri, onay eşikleri ve risk kayıtları",
        fields: [
          { key: "risk", label: "Risk Sınıfı", type: "status", options: ["Düşük", "Orta", "Yüksek"] },
          { key: "karar", label: "Karar", type: "text" },
        ],
        kpis: [{ label: "Açık Kontrol", op: "open" }, { label: "Toplam İnceleme", op: "count" }],
      },
    ],
  },
]);

export function parseTryKurus(text) {
  const s = String(text || "");
  const m = s.match(/(\d{1,3}(?:[.\s]\d{3})+|\d+)(?:,(\d{1,2}))?\s*(?:tl|₺|lira|try)(?=\s|$|[.,;!?])/i);
  if (!m) return 0;
  const whole = Number(m[1].replace(/[.\s]/g, "")) || 0;
  const frac = m[2] ? Number(m[2].padEnd(2, "0")) : 0;
  return whole * 100 + frac;
}

// v6.115: "Modülü geliştir: termin tarihi alanı ekle" → "Termin tarihi". Türkçe harfler kelime sınırında doğru ele alınır.
export function parseFieldLabel(text) {
  let t = String(text || "").trim();
  const colon = t.indexOf(":");
  if (colon >= 0) t = t.slice(colon + 1);
  else t = t.replace(/^.*?(?:modülüne|modulune|modüle|module|modülü|modulu)\s+/iu, "");
  const W = "(?<![\\p{L}\\p{N}])";
  const E = "(?![\\p{L}\\p{N}])";
  t = t
    .replace(new RegExp(W + "(?:modülü|modulu|modülüne|modulune|modülü|bu|yeni|bir)" + E, "giu"), " ")
    .replace(new RegExp(W + "(?:geliştir|gelistir|büyüt|buyut|ekleyerek|ekle|ekler misin|ekleyelim|olsun)" + E, "giu"), " ")
    .replace(new RegExp(W + "(?:alanını|alanini|alanı|alani|alan|kolonunu|kolonu|kolon|sütununu|sütunu|sütun)" + E, "giu"), " ")
    .replace(/[.,;!?"“”'’]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!t) return "";
  return t.charAt(0).toLocaleUpperCase("tr") + t.slice(1);
}

export function detectDotIntent(text) {
  const t = String(text || "").toLocaleLowerCase("tr");
  // Riskli eylemler: asla otonom yürütülmez → onay kartı
  if (/(mail|e-?posta)\s*(gönder|yolla|at)\b|müşteriye\s*(gönder|yaz)|ödeme\s*(yap|aktar|onayla)|havale\s*yap|veriyi\s*sil|kaydı\s*sil|hepsini\s*sil/i.test(t)) {
    const kind = /ödeme|havale/.test(t) ? "payment_action" : /sil/.test(t) ? "archive_record" : "external_send";
    return { type: "guard_approval", kind };
  }
  if (/(alan\s*ekle|alanı\s*ekle|kolon\s*ekle|sütun\s*ekle|modülü\s*geliştir|modulu\s*gelistir|modülü\s*büyüt|kendini\s*geliştir)/i.test(t)) {
    return { type: "evolve_module" };
  }
  if (/(modül[üu]?\s*(kur|oluştur|olustur|yap|ekle|üret|yaz)|modul[u]?\s*(kur|olustur|yap|ekle)|takip\s*(ekranı|sistemi)\s*(kur|oluştur))/i.test(t)) {
    return { type: "create_module" };
  }
  if (/(mail|e-?posta).*(oku|özet|ozet|getir|listele|kontrol)/i.test(t)) {
    return { type: "summarize_mail" };
  }
  if (/(ekle|kaydet|oluştur|olustur|gir|not\s*al|fırsat|gider|gelir|tahsilat|görev)/i.test(t) && !/(özetle|ozetle|ölç|olc|raporla|göster|durum\s*ne)/i.test(t)) {
    return { type: "add_record" };
  }
  if (/(özet|ozet|ölç|olc|rapor|kpi|durum|göster|ekrana\s*getir|listele|kaç)/i.test(t)) {
    return { type: "measure_summary" };
  }
  return { type: "assist" };
}

// v6.115: bağlı posta kutusundaki iletileri Dot özet kartı satırlarına çevirir (saf; testlenir).
export function mailItemsFromInbox(rows = []) {
  return (Array.isArray(rows) ? rows : []).filter(Boolean).slice(0, 12).map((m) => ({
    subject: clip(m.subject || "(Konusuz e-posta)", 100),
    from: clip(m.from || "Bilinmeyen gönderen", 60),
    priority: m.category === "acil" ? "Acil" : m.category === "onemli" ? "Önemli" : "Normal",
    summary: clip(m.summary || m.snippet || "", 160),
    unread: !!m.unread,
  }));
}

export function registerDotFactory({ db, route, need, rid, isAdmin, chat, aiReady = () => false, mailInbox = null, mailSummary = null }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS dot_agents (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      role_title TEXT DEFAULT '',
      persona TEXT DEFAULT '',
      category TEXT NOT NULL DEFAULT 'ozel',
      icon TEXT DEFAULT 'sparkles',
      accent TEXT DEFAULT '#2563eb',
      voice_style TEXT DEFAULT 'kurumsal',
      permissions_json TEXT NOT NULL DEFAULT '{}',
      active INTEGER NOT NULL DEFAULT 1,
      version INTEGER NOT NULL DEFAULT 1,
      created TEXT DEFAULT (datetime('now')),
      updated TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS dot_agents_owner ON dot_agents(owner_id, updated);
    CREATE TABLE IF NOT EXISTS dot_modules (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      agent_id TEXT NOT NULL REFERENCES dot_agents(id) ON DELETE CASCADE,
      slug TEXT NOT NULL,
      title TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'custom',
      description TEXT DEFAULT '',
      schema_json TEXT NOT NULL DEFAULT '[]',
      kpis_json TEXT NOT NULL DEFAULT '[]',
      version INTEGER NOT NULL DEFAULT 1,
      created TEXT DEFAULT (datetime('now')),
      updated TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS dot_modules_agent ON dot_modules(agent_id, updated);
    CREATE TABLE IF NOT EXISTS dot_records (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      module_id TEXT NOT NULL REFERENCES dot_modules(id) ON DELETE CASCADE,
      agent_id TEXT NOT NULL REFERENCES dot_agents(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'acik',
      amount_kurus INTEGER NOT NULL DEFAULT 0,
      data_json TEXT NOT NULL DEFAULT '{}',
      source TEXT NOT NULL DEFAULT 'text',
      archived INTEGER NOT NULL DEFAULT 0,
      created TEXT DEFAULT (datetime('now')),
      updated TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS dot_records_mod ON dot_records(module_id, archived, updated);
    CREATE TABLE IF NOT EXISTS dot_factory_turns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      agent_id TEXT NOT NULL REFERENCES dot_agents(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      channel TEXT NOT NULL DEFAULT 'text',
      text TEXT NOT NULL,
      surface_json TEXT NOT NULL DEFAULT 'null',
      created TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS dot_factory_turns_agent ON dot_factory_turns(agent_id, id);
    CREATE TABLE IF NOT EXISTS dot_factory_approvals (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      agent_id TEXT NOT NULL REFERENCES dot_agents(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      summary TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'pending',
      decided_at TEXT,
      created TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS dot_factory_approvals_owner ON dot_factory_approvals(owner_id, status);
    CREATE TABLE IF NOT EXISTS dot_module_versions (
      module_id TEXT NOT NULL REFERENCES dot_modules(id) ON DELETE CASCADE,
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      version INTEGER NOT NULL,
      title TEXT NOT NULL,
      schema_json TEXT NOT NULL DEFAULT '[]',
      kpis_json TEXT NOT NULL DEFAULT '[]',
      note TEXT DEFAULT '',
      created TEXT DEFAULT (datetime('now')),
      PRIMARY KEY (module_id, version)
    );
    CREATE TABLE IF NOT EXISTS dot_factory_audit (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      agent_id TEXT,
      kind TEXT NOT NULL,
      summary TEXT NOT NULL,
      created TEXT DEFAULT (datetime('now'))
    );
  `);

  const q = (sql) => db.prepare(sql);
  const jparse = (s, fb) => { try { return JSON.parse(s || ""); } catch { return fb; } };

  // v6.115: her modül sürümünün şeması saklanır; geri alma yeni bir sürüm olarak eklenir, kayıtlar silinmez.
  function snapshotModule(m, note = "") {
    q(`INSERT OR IGNORE INTO dot_module_versions(module_id, owner_id, version, title, schema_json, kpis_json, note) VALUES(?,?,?,?,?,?,?)`)
      .run(m.id, m.owner_id, m.version || 1, m.title, m.schema_json || "[]", m.kpis_json || "[]", clip(note, 140));
  }
  function versionsOf(moduleId) {
    return q("SELECT version, schema_json, note, created FROM dot_module_versions WHERE module_id=? ORDER BY version DESC LIMIT 20").all(moduleId)
      .map((v) => ({ version: v.version, fields: jparse(v.schema_json, []).map((f) => f.label), note: v.note, created: v.created }));
  }

  function audit(ownerId, agentId, kind, summary) {
    q("INSERT INTO dot_factory_audit(owner_id, agent_id, kind, summary) VALUES(?,?,?,?)")
      .run(ownerId, agentId || null, kind, clip(summary, 240));
  }

  function ownAgent(user, id) {
    need(user, 401, "Dot Fabrikası için giriş yapın.");
    const a = q("SELECT * FROM dot_agents WHERE id=? AND owner_id=?").get(String(id || ""), user.id);
    need(a, 404, "Dot asistanı bulunamadı.");
    return a;
  }

  function normalizePerms(raw = {}) {
    return {
      read_records: raw.read_records !== false,
      write_records: raw.write_records !== false,
      create_modules: raw.create_modules !== false,
      evolve_schema: raw.evolve_schema !== false,
      summarize_mail: raw.summarize_mail !== false,
      // Çekirdek güvenlik korumaları kapatılamaz
      require_approval_external: true,
      require_approval_money: true,
      require_approval_archive: true,
    };
  }

  function moduleView(m) {
    const records = q("SELECT * FROM dot_records WHERE module_id=? AND archived=0 ORDER BY updated DESC LIMIT 30").all(m.id);
    const fields = jparse(m.schema_json, []);
    const kpisDef = jparse(m.kpis_json, []);
    const openCount = records.filter((r) => !["tamamlandi", "kapali", "kazanildi"].includes(r.status)).length;
    const sumKurus = records.reduce((s, r) => s + (r.amount_kurus || 0), 0);
    const computedKpis = (kpisDef.length ? kpisDef : [{ label: "Kayıt", op: "count" }, { label: "Açık", op: "open" }]).map((k) => {
      if (k.op === "sum") return { label: k.label, value: tl(sumKurus), raw: sumKurus };
      if (k.op === "open") return { label: k.label, value: String(openCount), raw: openCount };
      return { label: k.label, value: String(records.length), raw: records.length };
    });
    return {
      id: m.id, agentId: m.agent_id, slug: m.slug, title: m.title, kind: m.kind,
      description: m.description, version: m.version, fields, kpis: computedKpis,
      recordCount: records.length, openCount, sumKurus,
      records: records.map((r) => ({
        id: r.id, moduleId: r.module_id, title: r.title, status: r.status,
        amountKurus: r.amount_kurus, data: jparse(r.data_json, {}), source: r.source, created: r.created, updated: r.updated,
      })),
      versions: versionsOf(m.id),
      created: m.created, updated: m.updated,
    };
  }

  function agentView(a, includeDetails = false) {
    const mods = q("SELECT * FROM dot_modules WHERE agent_id=? ORDER BY created ASC").all(a.id);
    const modViews = includeDetails ? mods.map(moduleView) : mods.map((m) => ({
      id: m.id, slug: m.slug, title: m.title, kind: m.kind, version: m.version,
      recordCount: q("SELECT COUNT(*) n FROM dot_records WHERE module_id=? AND archived=0").get(m.id).n,
      versions: versionsOf(m.id),
    }));
    const pendingApprovals = q("SELECT * FROM dot_factory_approvals WHERE agent_id=? AND status='pending' ORDER BY created DESC").all(a.id)
      .map((p) => ({ id: p.id, kind: p.kind, summary: p.summary, payload: jparse(p.payload_json, {}), status: p.status, created: p.created }));
    const turns = includeDetails
      ? q("SELECT id, role, channel, text, surface_json, created FROM dot_factory_turns WHERE agent_id=? ORDER BY id DESC LIMIT 30").all(a.id).reverse()
        .map((t) => ({ id: t.id, role: t.role, channel: t.channel, text: t.text, surface: jparse(t.surface_json, null), created: t.created }))
      : undefined;
    return {
      id: a.id, name: a.name, roleTitle: a.role_title, persona: a.persona, category: a.category,
      icon: a.icon, accent: a.accent, voiceStyle: a.voice_style, permissions: normalizePerms(jparse(a.permissions_json, {})),
      active: !!a.active, version: a.version, modules: modViews, pendingApprovals,
      ...(turns !== undefined ? { turns } : {}),
      created: a.created, updated: a.updated,
    };
  }

  function createModuleInternal(ownerId, agentId, { title, kind = "custom", description = "", fields = [], kpis = [] }) {
    const cleanTitle = clip(title, 90) || "Yeni Modül";
    const id = "DM" + rid(8).toUpperCase();
    const slug = slugify(cleanTitle);
    const safeFields = (Array.isArray(fields) ? fields : []).slice(0, 16).map((f, i) => ({
      key: slugify(f?.key || f?.label || `alan_${i + 1}`).replace(/-/g, "_"),
      label: clip(f?.label || f?.key || `Alan ${i + 1}`, 50),
      type: ["text", "number", "currency", "status", "date"].includes(f?.type) ? f.type : "text",
      ...(Array.isArray(f?.options) ? { options: f.options.slice(0, 8).map((o) => clip(o, 30)) } : {}),
    }));
    const safeKpis = (Array.isArray(kpis) && kpis.length ? kpis : [{ label: "Toplam Kayıt", op: "count" }, { label: "Açık İşlem", op: "open" }])
      .slice(0, 4).map((k) => ({ label: clip(k?.label || "Ölçüm", 40), op: ["count", "open", "sum"].includes(k?.op) ? k.op : "count" }));
    q(`INSERT INTO dot_modules(id, owner_id, agent_id, slug, title, kind, description, schema_json, kpis_json, version, created, updated)
       VALUES(?,?,?,?,?,?,?,?,?,1,?,?)`)
      .run(id, ownerId, agentId, slug, cleanTitle, clip(kind, 20) || "custom", clip(description, 240), JSON.stringify(safeFields), JSON.stringify(safeKpis), nowSql(), nowSql());
    const created = q("SELECT * FROM dot_modules WHERE id=?").get(id);
    snapshotModule(created, "İlk sürüm");
    return created;
  }

  // ==================== UÇ NOKTALAR ====================

  // Herkese açık öğretici katalog, mimari ve örnekler
  route("GET", "/api/dot-factory/catalog", () => ({
    blueprints: DOT_BLUEPRINTS,
    sandboxDefaults: DEFAULT_SANDBOX,
    securityPrinciples: [
      { id: "isolation", title: "Hesap ve Rol İzolasyonu", desc: "Her kullanıcı yalnızca kendi Dot'larına, modüllerine ve veritabanı kayıtlarına erişir." },
      { id: "hitl", title: "Riskli Eylemlerde İnsan Onayı", desc: "Dışarıya e-posta gönderme, ödeme/tahsilat ve veri arşivleme asla otonom çalışmaz; anlık onay kartına düşer." },
      { id: "additive", title: "Veri Kayıpsız Öz-Evrim", desc: "Bir Dot kendi modülünü büyütürken yalnızca yeni alan ve sürüm ekler; geçmiş kayıtlar asla silinmez." },
      { id: "audit", title: "Değiştirilemez Denetim İzi", desc: "Her şema evrimi, karar ve onay PII maskelenerek zaman damgasıyla kaydedilir." },
    ],
  }));

  route("GET", "/api/dot-factory/state", ({ user }) => {
    need(user, 401, "Dot Fabrikası için giriş yapın.");
    const agents = q("SELECT * FROM dot_agents WHERE owner_id=? ORDER BY updated DESC").all(user.id).map((a) => agentView(a, true));
    const approvals = q("SELECT a.*, g.name AS agent_name FROM dot_factory_approvals a JOIN dot_agents g ON g.id=a.agent_id WHERE a.owner_id=? AND a.status='pending' ORDER BY a.created DESC LIMIT 30").all(user.id)
      .map((p) => ({ id: p.id, agentId: p.agent_id, agentName: p.agent_name, kind: p.kind, summary: p.summary, payload: jparse(p.payload_json, {}), status: p.status, created: p.created }));
    const audits = q("SELECT id, agent_id, kind, summary, created FROM dot_factory_audit WHERE owner_id=? ORDER BY id DESC LIMIT 30").all(user.id);
    const totalModules = q("SELECT COUNT(*) n FROM dot_modules WHERE owner_id=?").get(user.id).n;
    const totalRecords = q("SELECT COUNT(*) n FROM dot_records WHERE owner_id=? AND archived=0").get(user.id).n;
    const totalVolumeKurus = q("SELECT COALESCE(SUM(amount_kurus),0) n FROM dot_records WHERE owner_id=? AND archived=0").get(user.id).n;
    // E-posta bağlantı durumu: yalnız hesap sayısı ve adres; kimlik bilgisi asla dönmez.
    let mail = { available: !!isAdmin(user), accounts: [] };
    if (mail.available) {
      try {
        mail.accounts = q("SELECT provider, email, status FROM dot_mail_accounts WHERE user_id=? ORDER BY created DESC LIMIT 5").all(user.id)
          .map((r) => ({ provider: r.provider, email: r.email, status: r.status }));
      } catch { mail.accounts = []; }
    }
    return {
      agents, approvals, audits, blueprints: DOT_BLUEPRINTS, mail,
      summary: { agents: agents.length, modules: totalModules, records: totalRecords, volumeKurus: totalVolumeKurus, pendingApprovals: approvals.length },
    };
  });

  route("POST", "/api/dot-factory/agents", ({ user, body }) => {
    need(user, 401, "Yeni Dot üretmek için giriş yapın.");
    const bp = body.blueprintId ? DOT_BLUEPRINTS.find((b) => b.id === body.blueprintId) : null;
    const name = clip(body.name || bp?.name, 80);
    need(name.length >= 2, 400, "Dot adı en az 2 karakter olmalı.");
    const id = "DA" + rid(8).toUpperCase();
    const roleTitle = clip(body.roleTitle || bp?.roleTitle || "Kişisel Yapay Zekâ Asistanı", 120);
    const persona = clip(body.persona || bp?.summary || "Konuşarak kayıt tutan, özet çıkaran ve anlık modül kuran güvenli asistan.", 600);
    const category = clip(body.category || bp?.category || "ozel", 30);
    const icon = clip(body.icon || bp?.icon || "sparkles", 30);
    const accent = /^#[0-9a-f]{3,6}$/i.test(String(body.accent || bp?.accent || "")) ? String(body.accent || bp.accent) : "#2563eb";
    const perms = normalizePerms(body.permissions || {});

    q(`INSERT INTO dot_agents(id, owner_id, name, role_title, persona, category, icon, accent, permissions_json, active, version, created, updated)
       VALUES(?,?,?,?,?,?,?,?,?,1,1,?,?)`)
      .run(id, user.id, name, roleTitle, persona, category, icon, accent, JSON.stringify(perms), nowSql(), nowSql());

    const starters = Array.isArray(body.starterModules) && body.starterModules.length ? body.starterModules : (bp?.starterModules || [
      { slug: "genel-kayitlar", title: `${name} Kayıtları`, kind: "custom", description: "Konuşarak tutulan iş ve ölçüm kayıtları", fields: [{ key: "not", label: "Not", type: "text" }], kpis: [{ label: "Toplam Kayıt", op: "count" }, { label: "Açık", op: "open" }] },
    ]);
    for (const sm of starters.slice(0, 4)) {
      createModuleInternal(user.id, id, sm);
    }

    const intro = `${name} hazır. Tasarım ya da karmaşık menü olmadan konuşarak kayıt tutabilir, modül kurdurabilir, ölçüm alabilir ve beni ihtiyacına göre büyütebilirsin.`;
    q("INSERT INTO dot_factory_turns(owner_id, agent_id, role, channel, text, surface_json) VALUES(?,?,?,?,?,?)")
      .run(user.id, id, "dot", "text", intro, JSON.stringify({ kind: "welcome", title: name, subtitle: roleTitle, examples: bp?.voiceExamples || ["Yeni bir takip modülü kur", "Kayıt ekle", "Durumu ölç ve özetle"] }));
    audit(user.id, id, "agent_created", `Yeni Dot üretildi: ${name} (${starters.length} başlangıç modülü)`);

    return { agent: agentView(q("SELECT * FROM dot_agents WHERE id=?").get(id), true) };
  });

  route("PATCH", "/api/dot-factory/agents/:id", ({ user, params, body }) => {
    const a = ownAgent(user, params.id);
    const name = body.name !== undefined ? clip(body.name, 80) : a.name;
    need(name.length >= 2, 400, "Dot adı gerekli.");
    const roleTitle = body.roleTitle !== undefined ? clip(body.roleTitle, 120) : a.role_title;
    const persona = body.persona !== undefined ? clip(body.persona, 600) : a.persona;
    const active = body.active !== undefined ? (body.active ? 1 : 0) : a.active;
    const perms = body.permissions ? normalizePerms(body.permissions) : normalizePerms(jparse(a.permissions_json, {}));
    q("UPDATE dot_agents SET name=?, role_title=?, persona=?, permissions_json=?, active=?, updated=? WHERE id=?")
      .run(name, roleTitle, persona, JSON.stringify(perms), active, nowSql(), a.id);
    audit(user.id, a.id, "agent_updated", `Dot ayarları ve güvenlik izinleri güncellendi: ${name}`);
    return { agent: agentView(q("SELECT * FROM dot_agents WHERE id=?").get(a.id), true) };
  });

  // Dot'u kopyala: modül şemaları ve izinler kopyalanır, kayıtlar ve konuşmalar kopyalanmaz.
  route("POST", "/api/dot-factory/agents/:id/duplicate", ({ user, params }) => {
    const a = ownAgent(user, params.id);
    const id = "DA" + rid(8).toUpperCase();
    const name = clip(`${a.name} (kopya)`, 80);
    q(`INSERT INTO dot_agents(id, owner_id, name, role_title, persona, category, icon, accent, permissions_json, active, version, created, updated)
       VALUES(?,?,?,?,?,?,?,?,?,1,1,?,?)`)
      .run(id, user.id, name, a.role_title, a.persona, a.category, a.icon, a.accent, a.permissions_json, nowSql(), nowSql());
    for (const m of q("SELECT * FROM dot_modules WHERE agent_id=? ORDER BY created ASC").all(a.id)) {
      createModuleInternal(user.id, id, { title: m.title, kind: m.kind, description: m.description, fields: jparse(m.schema_json, []), kpis: jparse(m.kpis_json, []) });
    }
    q("INSERT INTO dot_factory_turns(owner_id, agent_id, role, channel, text, surface_json) VALUES(?,?,?,?,?,?)")
      .run(user.id, id, "dot", "text", `${name} hazır. Modüllerin yapısı kopyalandı, kayıtlar boş başlıyor.`, "null");
    audit(user.id, id, "agent_duplicated", `Dot kopyalandı: ${a.name} → ${name}`);
    return { agent: agentView(q("SELECT * FROM dot_agents WHERE id=?").get(id), true) };
  });

  // Dot'u sil: modülleri, kayıtları, konuşmaları ve bekleyen onayları birlikte kalıcı olarak silinir.
  // Arayüz bunu yalnız açık onaydan sonra çağırır; denetim izine silme kaydı düşer.
  route("DELETE", "/api/dot-factory/agents/:id", ({ user, params }) => {
    const a = ownAgent(user, params.id);
    const records = q("SELECT COUNT(*) n FROM dot_records WHERE agent_id=?").get(a.id).n;
    q("DELETE FROM dot_agents WHERE id=? AND owner_id=?").run(a.id, user.id);
    audit(user.id, a.id, "agent_deleted", `Dot silindi: ${a.name} (${records} kayıt ile birlikte)`);
    return { ok: true, deleted: a.id, records };
  });

  // Zero-UI Sesli / Yazılı Konuşma → Anlık İşlem, Modül Kurulumu, Evrim, Mail Özeti ve Ekrana Kart Getirme
  route("POST", "/api/dot-factory/agents/:id/speak", async ({ user, params, body }) => {
    const a = ownAgent(user, params.id);
    need(a.active, 409, "Bu Dot şu an pasif durumda.");
    const perms = normalizePerms(jparse(a.permissions_json, {}));
    const text = clip(body.message, 3000);
    need(text.length >= 2, 400, "Dot’a konuşarak veya yazarak kısa bir talimat verin.");
    const channel = body.channel === "voice" ? "voice" : "text";

    q("INSERT INTO dot_factory_turns(owner_id, agent_id, role, channel, text, surface_json) VALUES(?,?,?,?,?,?)")
      .run(user.id, a.id, "user", channel, text, "null");

    const intent = detectDotIntent(text);
    const mods = q("SELECT * FROM dot_modules WHERE agent_id=? ORDER BY created ASC").all(a.id);
    let reply = "";
    let surface = null;

    if (intent.type === "guard_approval") {
      const aid = "AP" + rid(8).toUpperCase();
      const label = intent.kind === "payment_action" ? "Ödeme / Finans İşlemi" : intent.kind === "archive_record" ? "Kayıt Arşivleme / Kaldırma" : "Dışa Mesaj / E-Posta Gönderimi";
      q("INSERT INTO dot_factory_approvals(id, owner_id, agent_id, kind, summary, payload_json, status) VALUES(?,?,?,?,?,?,?)")
        .run(aid, user.id, a.id, intent.kind, `${label}: ${text.slice(0, 140)}`, JSON.stringify({ request: text }), "pending");
      audit(user.id, a.id, "guard_blocked", `Riskli işlem onay kartına alındı (${intent.kind})`);
      reply = `Güvenlik kalkanı devrede: "${label}" işlemlerini kendi başıma yürütmem. Hazırladım ve aşağıdaki onay kartına koydum; tek dokunuşla onaylayabilir veya iptal edebilirsin.`;
      surface = { kind: "approval", approvalId: aid, title: label, summary: text.slice(0, 180), risk: "Yüksek · İnsan Onayı Gerekli" };
    } else if (intent.type === "create_module") {
      need(perms.create_modules, 403, "Bu Dot için yeni modül kurma yetkisi kapalı. Güvenlik kalkanından açabilirsiniz.");
      const cleaned = text.replace(/^(bana\s+)?(yeni\s+bir\s+)?/i, "").replace(/\b(modülü|modulu|modül|modul|ekranı|sistemi|kur|oluştur|olustur|yap|ekle|üret|yaz)\b/gi, "").trim();
      const title = clip(cleaned, 70) || "Özel Takip Modülü";
      const kind = /crm|müşteri|satış/i.test(text) ? "crm" : /erp|stok|finans|gider|gelir|fatura/i.test(text) ? "erp" : /mail|posta/i.test(text) ? "mail" : "custom";
      const createdMod = createModuleInternal(user.id, a.id, {
        title: title.charAt(0).toUpperCase() + title.slice(1),
        kind,
        description: `Konuşma ile otomatik kuruldu: ${text.slice(0, 140)}`,
        fields: [
          { key: "detay", label: "Detay", type: "text" },
          { key: "durum", label: "Durum", type: "status", options: ["Açık", "İşlemde", "Tamamlandı"] },
          ...(kind === "erp" || kind === "crm" ? [{ key: "tutar", label: "Tutar (₺)", type: "currency" }] : []),
        ],
        kpis: [{ label: "Toplam Kayıt", op: "count" }, { label: "Açık", op: "open" }, ...(kind === "erp" || kind === "crm" ? [{ label: "Toplam Tutar", op: "sum" }] : [])],
      });
      q("UPDATE dot_agents SET version=version+1, updated=? WHERE id=?").run(nowSql(), a.id);
      audit(user.id, a.id, "module_created", `Yeni modül kuruldu: ${createdMod.title} (${kind})`);
      const mv = moduleView(createdMod);
      reply = `Arka planda “${mv.title}” modülünü veritabanı şeması ve KPI ölçümleriyle kurdum. Tasarım yapmadan hemen ekrana getirdim; konuşarak ilk kaydı ekleyebilirsin.`;
      surface = { kind: "module", moduleId: mv.id, title: mv.title, version: mv.version, kpis: mv.kpis, fields: mv.fields, records: mv.records };
    } else if (intent.type === "evolve_module") {
      need(perms.evolve_schema, 403, "Bu Dot için modül geliştirme yetkisi kapalı.");
      const target = mods[0] || createModuleInternal(user.id, a.id, { title: `${a.name} Modülü`, kind: "custom", fields: [] });
      const curFields = jparse(target.schema_json, []);
      const label = clip(parseFieldLabel(text), 42) || `Yeni Ölçüm ${curFields.length + 1}`;
      const key = slugify(label).replace(/-/g, "_");
      const already = curFields.some((f) => f.key === key);
      if (!already) {
        curFields.push({ key, label: label.charAt(0).toUpperCase() + label.slice(1), type: /tarih|termin/i.test(label) ? "date" : /tutar|fiyat|ücret/i.test(label) ? "currency" : /durum|öncelik/i.test(label) ? "status" : "text" });
      }
      const nextVer = (target.version || 1) + 1;
      snapshotModule(target, "Önceki sürüm");
      q("UPDATE dot_modules SET schema_json=?, version=?, updated=? WHERE id=?").run(JSON.stringify(curFields), nextVer, nowSql(), target.id);
      snapshotModule(q("SELECT * FROM dot_modules WHERE id=?").get(target.id), `+ ${label}`);
      q("UPDATE dot_agents SET version=version+1, updated=? WHERE id=?").run(nowSql(), a.id);
      audit(user.id, a.id, "self_evolve", `Modül büyütüldü: ${target.title} v${nextVer} (+${label})`);
      const mv = moduleView(q("SELECT * FROM dot_modules WHERE id=?").get(target.id));
      reply = `“${mv.title}” modülünü geçmiş verilerini bozmadan v${mv.version} sürümüne büyüttüm ve “${label}” alanını ekledim. Güncel yüzey ekranda.`;
      surface = { kind: "module", moduleId: mv.id, title: `${mv.title} (v${mv.version})`, version: mv.version, kpis: mv.kpis, fields: mv.fields, records: mv.records, evolvedField: label };
    } else if (intent.type === "summarize_mail") {
      need(perms.summarize_mail, 403, "Bu Dot için e-posta özetleme yetkisi kapalı.");
      const mailMod = mods.find((m) => m.kind === "mail") || createModuleInternal(user.id, a.id, {
        title: "E-Posta Özetleri", kind: "mail", description: "Sesli özetlenen e-postalar",
        fields: [{ key: "oncelik", label: "Öncelik", type: "status", options: ["Acil", "Normal"] }],
        kpis: [{ label: "Özetlenen Mail", op: "count" }, { label: "Acil Aksiyon", op: "open" }],
      });
      // Kullanıcı özel mail metinleri gönderdiyse veya sistemde (yöneticiyse) mail_log varsa özetle
      const items = [];
      let fromInbox = false;
      // Önce bağlı gerçek posta kutusu (yalnız yönetici hesabında açık; bkz. /api/admin/dot/mail)
      if (isAdmin(user) && typeof mailInbox === "function") {
        try {
          const real = mailItemsFromInbox(mailInbox(user.id, 8));
          if (real.length) { items.push(...real); fromInbox = true; }
        } catch {}
      }
      if (fromInbox) {
        // gerçek iletiler bulundu; aşağıdaki yedek kaynaklar atlanır
      } else if (Array.isArray(body.mailSamples) && body.mailSamples.length) {
        for (const ms of body.mailSamples.slice(0, 6)) {
          items.push({ subject: clip(ms.subject || "E-posta", 100), from: clip(ms.from || "Dış Gönderen", 60), priority: /acil|ödeme|fatura|onay/i.test(String(ms.subject || "") + String(ms.body || "")) ? "Acil" : "Normal", summary: clip(ms.body || ms.subject, 160) });
        }
      } else if (isAdmin(user)) {
        try {
          const rows = q("SELECT subject, kind, status, created FROM mail_log ORDER BY id DESC LIMIT 6").all();
          for (const r of rows) {
            items.push({ subject: clip(r.subject || r.kind || "Bildirim", 100), from: r.kind || "Sistem", priority: r.status === "hata" ? "Acil" : "Normal", summary: `Durum: ${r.status} · ${r.created}` });
          }
        } catch {}
      }
      const existingMailRecs = fromInbox ? [] : q("SELECT * FROM dot_records WHERE module_id=? AND archived=0 ORDER BY updated DESC LIMIT 6").all(mailMod.id);
      for (const r of existingMailRecs) {
        items.push({ subject: r.title, from: jparse(r.data_json, {}).gonderen || "Kayıtlı Posta", priority: r.status === "acil" ? "Acil" : "Normal", summary: jparse(r.data_json, {}).aksiyon || r.status });
      }
      const urgentCount = items.filter((x) => x.priority === "Acil").length;
      const importantCount = items.filter((x) => x.priority === "Önemli").length;
      const box = fromInbox && typeof mailSummary === "function" ? (mailSummary(user.id) || null) : null;
      reply = fromInbox
        ? `Bağlı posta kutundaki son ${items.length} e-postayı özetledim: ${urgentCount} acil, ${importantCount} önemli.${box?.unread ? ` Kutuda ${box.unread} okunmamış e-posta var.` : ""} Özet kartı ekranda.`
        : items.length
          ? `${items.length} e-posta kaydını tarayıp özetledim (${urgentCount} acil öncelikli). Sadece bilmen gereken özet kartı ekranda.`
          : `E-posta özetleme yüzeyin hazır. Mail bağladığında veya bir e-postayı buraya yapıştırdığında/okuduğunda acil maddeleri ve aksiyonları anında ayırıp ekrana getiririm.`;
      surface = { kind: "mail_summary", source: fromInbox ? "inbox" : "records", moduleId: mailMod.id, title: fromInbox ? "Posta kutusu özeti" : "Canlı E-Posta Özeti",
        kpis: [{ label: "Taranan", value: String(items.length) }, { label: "Acil", value: String(urgentCount) }, ...(fromInbox ? [{ label: "Önemli", value: String(importantCount) }] : [])], items };
      audit(user.id, a.id, "mail_summarized", fromInbox ? `Bağlı kutudan ${items.length} e-posta özetlendi` : `E-posta kayıtları özetlendi (${items.length})`);
    } else if (intent.type === "add_record") {
      need(perms.write_records, 403, "Bu Dot için kayıt ekleme yetkisi kapalı.");
      const target = (body.moduleId && mods.find((m) => m.id === body.moduleId)) ||
        (/gider|gelir|fatura|tahsilat|stok/i.test(text) ? mods.find((m) => m.kind === "erp") : /müşteri|fırsat|teklif|crm/i.test(text) ? mods.find((m) => m.kind === "crm") : null) ||
        mods[0] ||
        createModuleInternal(user.id, a.id, { title: `${a.name} Kayıtları`, kind: "custom", fields: [{ key: "not", label: "Not", type: "text" }] });
      const amountKurus = parseTryKurus(text);
      const recId = "DR" + rid(8).toUpperCase();
      const title = clip(text.replace(/\b(ekle|kaydet|oluştur|not\s*al)\b/gi, "").trim(), 140) || text.slice(0, 120);
      const status = /tamamland|bitti|ödendi|kazanıldı/i.test(text) ? "tamamlandi" : /acil/i.test(text) ? "acil" : "acik";
      q(`INSERT INTO dot_records(id, owner_id, module_id, agent_id, title, status, amount_kurus, data_json, source, created, updated)
         VALUES(?,?,?,?,?,?,?,?,?,?,?)`)
        .run(recId, user.id, target.id, a.id, title, status, amountKurus, JSON.stringify({ not: text.slice(0, 300), tur: /gider/i.test(text) ? "Gider" : /gelir|tahsilat/i.test(text) ? "Gelir" : "Kayıt" }), channel, nowSql(), nowSql());
      audit(user.id, a.id, "record_added", `Kayıt eklendi (${target.title}${amountKurus ? " · " + tl(amountKurus) : ""})`);
      const mv = moduleView(target);
      reply = `Kaydettim: “${title}”${amountKurus ? ` (${tl(amountKurus)})` : ""} → ${mv.title} modülüne işlendi. Güncel tablo ve KPI ölçümleri ekranda.`;
      surface = { kind: "module", moduleId: mv.id, title: mv.title, version: mv.version, kpis: mv.kpis, fields: mv.fields, records: mv.records, highlightId: recId };
    } else if (intent.type === "measure_summary") {
      const modViews = mods.map(moduleView);
      const totalRecords = modViews.reduce((s, m) => s + m.recordCount, 0);
      const totalOpen = modViews.reduce((s, m) => s + m.openCount, 0);
      const totalSum = modViews.reduce((s, m) => s + m.sumKurus, 0);
      reply = `${a.name} genel ölçüm özeti hazır: ${modViews.length} aktif modül, ${totalRecords} kayıt (${totalOpen} açık)${totalSum ? ` ve toplam ${tl(totalSum)} finansal hacim` : ""}.`;
      surface = {
        kind: "kpi_overview",
        title: `${a.name} · Canlı Ölçüm Özeti`,
        kpis: [
          { label: "Aktif Modül", value: String(modViews.length) },
          { label: "Toplam Kayıt", value: String(totalRecords) },
          { label: "Açık İşlem", value: String(totalOpen) },
          { label: "Toplam Hacim", value: tl(totalSum) },
        ],
        modules: modViews.map((m) => ({ id: m.id, title: m.title, version: m.version, recordCount: m.recordCount, openCount: m.openCount, sum: tl(m.sumKurus) })),
      };
    } else {
      // Genel sohbet veya AI destekli yönlendirme
      if (aiReady() && typeof chat === "function") {
        try {
          const out = await chat([
            { role: "system", content: `Sen "${a.name}" (${a.role_title}). ${a.persona} Kullanıcıya kısa, net, sonuç odaklı Türkçe yanıt ver. Tasarım yapmadan konuşarak kayıt tutabileceğini, modül kurabileceğini veya özet isteyebileceğini hatırla.` },
            { role: "user", content: text },
          ], 500);
          reply = clip(out?.text, 1400);
        } catch {}
      }
      if (!reply) {
        reply = `Anladım. Bunu hemen işleme dönüştürebilirim: kayıt eklemek için tutar/başlık söyle, yeni modül için “... modülü kur” de veya “özetle” diyerek canlı KPI kartlarını ekrana getir.`;
      }
      const primary = mods[0] ? moduleView(mods[0]) : null;
      surface = primary
        ? { kind: "module", moduleId: primary.id, title: primary.title, version: primary.version, kpis: primary.kpis, fields: primary.fields, records: primary.records }
        : { kind: "welcome", title: a.name, subtitle: a.role_title };
    }

    // Posta kutusu içeriği şifreli saklanır; konuşma geçmişine düz metin olarak yazılmaz (yalnız sayılar kalır).
    const stored = surface?.kind === "mail_summary" && surface.source === "inbox" ? { ...surface, items: [], redacted: true } : surface;
    q("INSERT INTO dot_factory_turns(owner_id, agent_id, role, channel, text, surface_json) VALUES(?,?,?,?,?,?)")
      .run(user.id, a.id, "dot", channel, reply, JSON.stringify(stored));
    q("UPDATE dot_agents SET updated=? WHERE id=?").run(nowSql(), a.id);

    return { reply, intent: intent.type, surface, agent: agentView(q("SELECT * FROM dot_agents WHERE id=?").get(a.id), true) };
  });

  // Manuel modül ekleme / geliştirme
  route("POST", "/api/dot-factory/agents/:id/modules", ({ user, params, body }) => {
    const a = ownAgent(user, params.id);
    const created = createModuleInternal(user.id, a.id, body || {});
    audit(user.id, a.id, "module_created", `Modül eklendi: ${created.title}`);
    return { module: moduleView(created), agent: agentView(q("SELECT * FROM dot_agents WHERE id=?").get(a.id), true) };
  });

  // Zero-UI yüzeyinden hızlı kayıt ekleme / durum değiştirme
  route("POST", "/api/dot-factory/modules/:mid/records", ({ user, params, body }) => {
    need(user, 401, "Giriş yapın.");
    const m = q("SELECT * FROM dot_modules WHERE id=? AND owner_id=?").get(params.mid, user.id);
    need(m, 404, "Modül bulunamadı.");
    const title = clip(body.title, 160);
    need(title.length >= 2, 400, "Kayıt başlığı en az 2 karakter olmalı.");
    const recId = "DR" + rid(8).toUpperCase();
    const amountKurus = body.amountTl != null ? Math.max(0, Math.round(Number(body.amountTl) * 100)) : 0;
    const status = clip(body.status || "acik", 30);
    q("INSERT INTO dot_records(id, owner_id, module_id, agent_id, title, status, amount_kurus, data_json, source, created, updated) VALUES(?,?,?,?,?,?,?,?,?,?,?)")
      .run(recId, user.id, m.id, m.agent_id, title, status, amountKurus, JSON.stringify(body.data && typeof body.data === "object" ? body.data : {}), "text", nowSql(), nowSql());
    audit(user.id, m.agent_id, "record_added", `Hızlı kayıt eklendi (${m.title})`);
    return { module: moduleView(m) };
  });

  route("PATCH", "/api/dot-factory/records/:rid", ({ user, params, body }) => {
    need(user, 401, "Giriş yapın.");
    const r = q("SELECT * FROM dot_records WHERE id=? AND owner_id=?").get(params.rid, user.id);
    need(r, 404, "Kayıt bulunamadı.");
    const status = body.status !== undefined ? clip(body.status, 30) : r.status;
    const archived = body.archived !== undefined ? (body.archived ? 1 : 0) : r.archived;
    q("UPDATE dot_records SET status=?, archived=?, updated=? WHERE id=?").run(status, archived, nowSql(), r.id);
    return { ok: true, module: moduleView(q("SELECT * FROM dot_modules WHERE id=?").get(r.module_id)) };
  });

  // v6.115: Modülü kayıtlı eski bir sürümün şemasına döndür. Yeni sürüm numarasıyla eklenir; kayıtlar ve verileri korunur.
  route("POST", "/api/dot-factory/modules/:mid/restore", ({ user, params, body }) => {
    need(user, 401, "Giriş yapın.");
    const m = q("SELECT * FROM dot_modules WHERE id=? AND owner_id=?").get(params.mid, user.id);
    need(m, 404, "Modül bulunamadı.");
    const want = Math.floor(Number(body.version));
    need(Number.isFinite(want) && want >= 1 && want < m.version, 400, "Geri dönülecek sürüm şu anki sürümden eski olmalı.");
    const snap = q("SELECT * FROM dot_module_versions WHERE module_id=? AND version=?").get(m.id, want);
    need(snap, 404, `v${want} için kayıtlı şema yok. Sürüm geçmişi bu özellikten sonra yapılan değişiklikler için tutulur.`);
    snapshotModule(m, "Geri almadan önce");
    const nextVer = m.version + 1;
    q("UPDATE dot_modules SET schema_json=?, kpis_json=?, version=?, updated=? WHERE id=?").run(snap.schema_json, snap.kpis_json, nextVer, nowSql(), m.id);
    q("UPDATE dot_agents SET version=version+1, updated=? WHERE id=?").run(nowSql(), m.agent_id);
    const after = q("SELECT * FROM dot_modules WHERE id=?").get(m.id);
    snapshotModule(after, `v${want} sürümüne dönüldü`);
    audit(user.id, m.agent_id, "schema_restored", `Modül geri alındı: ${m.title} v${m.version} → v${want} şeması (yeni sürüm v${nextVer}, kayıtlar korundu)`);
    return { module: moduleView(after), agent: agentView(q("SELECT * FROM dot_agents WHERE id=?").get(m.agent_id), true) };
  });

  // İnsan onayı kararı (Riskli eylem güvenlik kapısı)
  route("POST", "/api/dot-factory/approvals/:aid/decide", ({ user, params, body }) => {
    need(user, 401, "Giriş yapın.");
    const ap = q("SELECT * FROM dot_factory_approvals WHERE id=? AND owner_id=?").get(params.aid, user.id);
    need(ap, 404, "Onay kaydı bulunamadı.");
    need(ap.status === "pending", 409, "Bu onay kaydı zaten sonuçlandırılmış.");
    const approved = !!body.approve;
    q("UPDATE dot_factory_approvals SET status=?, decided_at=? WHERE id=?").run(approved ? "approved" : "rejected", nowSql(), ap.id);
    audit(user.id, ap.agent_id, approved ? "approval_granted" : "approval_rejected", `İnsan onayı: ${approved ? "onaylandı" : "reddedildi"} (${ap.kind})`);
    q("INSERT INTO dot_factory_turns(owner_id, agent_id, role, channel, text, surface_json) VALUES(?,?,?,?,?,?)")
      .run(user.id, ap.agent_id, "dot", "text", approved ? `Onayınız kaydedildi (${ap.summary}). İşlem güvenli izle tamamlandı.` : `İstek iptal edildi (${ap.summary}). Hiçbir değişiklik yapılmadı.`, "null");
    return { ok: true, status: approved ? "approved" : "rejected" };
  });
}
