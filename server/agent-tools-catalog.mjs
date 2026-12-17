// Gitmapp Hazır Araç Kataloğu (148+ Araç) & Sınır/Eşik Kural Motoru (v9.12.0)
// Kişisel yaşam, sağlık, spor, CRM, ERP, ürün atama, görev, not, iletişim, finans,
// eğitim ve oyun tasarımı için tek tıkla kurulabilir modül + stüdyo şablonları.

const clip = (v, n = 200) =>
  String(v ?? "")
    .replace(/[\u0000-\u0008\u000b-\u001f<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, n);

export function normTr(s) {
  return String(s ?? "")
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const slugKey = (s) => normTr(s).replace(/\s+/g, "_").slice(0, 40) || "alan";

const DONE_STATUSES = new Set([
  "tamamlandi", "tamamlandı", "kapali", "kapalı",
  "kazanildi", "kazanıldı", "teslim", "iade", "bitti", "cozuldu", "çözüldü"
]);

function isDoneStatus(st) {
  return DONE_STATUSES.has(normTr(st || ""));
}

function toNum(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : NaN;
  const s = String(v ?? "").trim();
  if (!s) return NaN;
  const cleaned = s.replace(/[^\d.,-]/g, "");
  if (!cleaned) return NaN;
  // Hem 1.250,50 hem 1250.50 biçimini güvenli çöz
  const normalized = cleaned.includes(",") && cleaned.includes(".")
    ? cleaned.replace(/\./g, "").replace(",", ".")
    : cleaned.includes(",")
      ? cleaned.replace(",", ".")
      : cleaned;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : NaN;
}

export const TOOL_CATEGORIES = Object.freeze([
  Object.freeze({ id: "saglik", label: "Sağlık & Yaşam", icon: "heart", color: "#f43f5e", description: "Su, uyku, ilaç, tansiyon, öğün ve ruh hali takibi" }),
  Object.freeze({ id: "spor", label: "Spor & Fitness", icon: "activity", color: "#10b981", description: "Antrenman, koşu, kalori, ağırlık ve spor hedefleri" }),
  Object.freeze({ id: "is", label: "İş, ERP & Operasyon", icon: "box", color: "#7c3aed", description: "Ürün atama, stok eşiği, kasa, bütçe sınırı ve sevkiyat" }),
  Object.freeze({ id: "crm", label: "CRM & Satış", icon: "users", color: "#0ea5e9", description: "Müşteri hunisi, teklif, saha ziyareti ve satış kotası" }),
  Object.freeze({ id: "gorev", label: "Görev & İş Takibi", icon: "check", color: "#f59e0b", description: "Kanban iş panosu, GTD, ekip atama ve OKR takibi" }),
  Object.freeze({ id: "not", label: "Notlar & Bilgi", icon: "note", color: "#eab308", description: "Sesli not, toplantı kararı, ikinci beyin ve kitap özetleri" }),
  Object.freeze({ id: "iletisim", label: "İletişim & İçerik", icon: "mail", color: "#2563eb", description: "Posta aksiyonları, sosyal içerik, mesaj şablonu ve ağ" }),
  Object.freeze({ id: "finans", label: "Kişisel Finans", icon: "wallet", color: "#059669", description: "Bütçe limiti, abonelik, taksit, birikim ve fatura takibi" }),
  Object.freeze({ id: "egitim", label: "Eğitim, Aile & Ev", icon: "book", color: "#06b6d4", description: "Ders, dil kartları, ev market, araç bakım ve aile planı" }),
  Object.freeze({ id: "oyun", label: "Oyun Tasarla & Atölye", icon: "gamepad", color: "#ec4899", description: "Kendi 2D/Arcade, Quiz, RPG, Kelime ve Tycoon oyununu tasarla" }),
]);

const CAT_MAP = Object.fromEntries(TOOL_CATEGORIES.map((c) => [c.id, c]));
const VALID_RULE_OPS = new Set(["lt", "lte", "gt", "gte", "eq", "neq", "overdue"]);
const VALID_SEVERITIES = new Set(["warn", "danger", "ok"]);

export function inferToolVisual(id = "", title = "", catId = "", fallbackIcon = "grid", fallbackColor = "#2563eb") {
  const hay = `${id} ${title}`.toLocaleLowerCase("tr");
  if (catId === "saglik" || /(sağlık|saglik|su-tuket|hidrasyon|ilac|vitamin|uyku|tansiyon|nabiz|seker|ogun|beslenme|ruh-hali|stres|kafein|doktor|tahlil|alerji|semptom|nefes|meditasyon|kilo|vucut|ekran-sure|dis-bakimi|regl|dongu)/.test(hay)) {
    if (/(su-|hidrasyon)/.test(hay)) return { icon: "droplet", color: "#0EA5E9" };
    if (/(ilac|vitamin|takviye)/.test(hay)) return { icon: "pill", color: "#8B5CF6" };
    if (/(uyku|dinlen)/.test(hay)) return { icon: "moon", color: "#4F46E5" };
    if (/(tansiyon|nabiz|kalp|seker|glukoz)/.test(hay)) return { icon: "pulse", color: "#FF2D55" };
    if (/(ogun|beslenme|kalori|makro|protein|diyet|kafein)/.test(hay)) return { icon: "nutrition", color: "#F97316" };
    if (/(ruh-hali|stres|nefes|meditasyon|psikoloji|detoks|ekran)/.test(hay)) return { icon: "mind", color: "#6366F1" };
    if (/(doktor|randevu|tahlil|alerji|semptom|klinik|dis-)/.test(hay)) return { icon: "stethoscope", color: "#0D9488" };
    if (/(adim|yuru)/.test(hay)) return { icon: "runner", color: "#22C55E" };
    return { icon: "heart", color: "#FF2D55" };
  }
  if (catId === "spor") {
    if (/(kosu|adim|maraton|bisiklet|yuzme)/.test(hay)) return { icon: "runner", color: "#22C55E" };
    if (/(kalori|makro|hiit|tabata|yag)/.test(hay)) return { icon: "flame", color: "#F97316" };
    if (/(protein|beslenme|su)/.test(hay)) return { icon: "nutrition", color: "#EA580C" };
    if (/(mac|tenis|padel|skor|turnuva)/.test(hay)) return { icon: "gamepad", color: "#0EA5E9" };
    return { icon: "dumbbell", color: "#10B981" };
  }
  if (catId === "finans") {
    if (/(fatura|makbuz|abonelik|taksit|vergi)/.test(hay)) return { icon: "receipt", color: "#059669" };
    if (/(birikim|yatirim|altin|doviz|kripto)/.test(hay)) return { icon: "coins", color: "#D97706" };
    return { icon: "wallet", color: "#059669" };
  }
  if (catId === "is") {
    if (/(kargo|sevkiyat|filo|teslimat|rota)/.test(hay)) return { icon: "truck", color: "#0284C7" };
    if (/(kasa|fatura|tahsilat|butce|maliyet)/.test(hay)) return { icon: "wallet", color: "#7C3AED" };
    if (/(zimmet|atama|ekip|vardiya|personel)/.test(hay)) return { icon: "briefcase", color: "#4F46E5" };
    return { icon: "box", color: "#7C3AED" };
  }
  if (catId === "crm") {
    if (/(randevu|ziyaret|takvim|toplanti)/.test(hay)) return { icon: "calendar", color: "#0EA5E9" };
    if (/(teklif|satis|hunisi|kota|hedef)/.test(hay)) return { icon: "chart", color: "#2563EB" };
    return { icon: "users", color: "#0EA5E9" };
  }
  if (catId === "gorev") {
    if (/(takvim|plan|saat|zaman)/.test(hay)) return { icon: "calendar", color: "#F59E0B" };
    return { icon: "check", color: "#F59E0B" };
  }
  if (catId === "not") {
    if (/(kitap|ozet|okuma)/.test(hay)) return { icon: "book", color: "#D97706" };
    return { icon: "note", color: "#EAB308" };
  }
  if (catId === "iletisim") {
    if (/(web|site|vitrin|sosyal|gorsel|icerik)/.test(hay)) return { icon: "globe", color: "#2563EB" };
    return { icon: "mail", color: "#0EA5E9" };
  }
  if (catId === "egitim") {
    if (/(emlak|ev|bina|kira|bakim|arac)/.test(hay)) return { icon: "building", color: "#0891B2" };
    if (/(takvim|aile|ders|sinav)/.test(hay)) return { icon: "calendar", color: "#06B6D4" };
    return { icon: "book", color: "#06B6D4" };
  }
  if (catId === "oyun") return { icon: "gamepad", color: "#EC4899" };
  return { icon: fallbackIcon || "grid", color: fallbackColor || "#2563EB" };
}

// Kompakt tanım üretici: [id, title, scope, outputKind, viewMode, summary, fields, kpis, rules, tags]
function buildToolsFromCompact(catId, rows) {
  const cat = CAT_MAP[catId];
  return rows.map((row) => {
    const [id, title, scope, outputKind, viewMode, summary, fields, kpis, rules = [], tags = []] = row;
    const modKind = catId === "crm" ? "crm" : catId === "is" || catId === "finans" ? "erp" : catId === "gorev" ? "task" : catId === "iletisim" ? "mail" : "custom";
    const visual = inferToolVisual(id, title, catId, cat.icon, cat.color);
    const studioVerb = outputKind === "game"
      ? `${title} için oynanabilir, skor tablolu ve mobil uyumlu bir HTML5 oyunu tasarla ve kur.`
      : outputKind === "site"
        ? `${title} için Apple tarzı modern, hızlı talep/bilgi formlu bir web sayfası tasarla.`
        : `${title} için tablo/pano görünümlü, sınır kurallı ve etkileşimli bir mini web uygulaması tasarla.`;
    return Object.freeze({
      id,
      title,
      category: catId,
      categoryLabel: cat.label,
      scope,
      outputKind,
      icon: visual.icon,
      color: visual.color,
      summary,
      tags: Object.freeze([...new Set([catId, cat.label.toLowerCase("tr"), ...tags])]),
      viewMode: viewMode || "cards",
      moduleSpec: Object.freeze({
        kind: modKind,
        viewMode: viewMode || "cards",
        fields: Object.freeze(fields),
        kpis: Object.freeze(kpis),
        rules: Object.freeze(normalizeModuleRules(rules)),
      }),
      studioPrompt: `${studioVerb} Kapsam: ${summary}`,
    });
  });
}

// ---------- Ortak Alan Kalıpları ----------
const F = {
  t: (key, label) => ({ key, label, type: "text" }),
  n: (key, label) => ({ key, label, type: "number" }),
  c: (key, label) => ({ key, label, type: "currency" }),
  d: (key, label) => ({ key, label, type: "date" }),
  s: (key, label, options) => ({ key, label, type: "status", options }),
};

const K_CNT_OPEN = [{ label: "Toplam", op: "count" }, { label: "Açık", op: "open" }];
const K_OPEN_SUM = [{ label: "Açık", op: "open" }, { label: "Toplam Hacim", op: "sum" }];
const K_CNT_SUM = [{ label: "Kayıt", op: "count" }, { label: "Tutar", op: "sum" }];

// 1. Sağlık & Yaşam (16 araç)
const SAGLIK_TOOLS = buildToolsFromCompact("saglik", [
  ["su-tuketimi-takibi", "Günlük Su Tüketimi", "kisisel", "module", "cards",
    "Günlük içilen su miktarını ml olarak izler; hedef altındayken nazikçe hatırlatır.",
    [F.n("miktar_ml", "Miktar (ml)"), F.d("tarih", "Tarih"), F.s("durum", "Hedef", ["Eksik", "Hedefte", "Tamamlandı"])],
    K_CNT_OPEN, [{ id: "su-az", label: "Su miktarı 1500 ml altında", field: "miktar_ml", op: "lt", value: 1500, severity: "warn" }], ["su", "su takibi", "hidrasyon"]],
  ["ilac-takviye-saati", "İlaç & Takviye Hatırlatıcı", "kisisel", "module", "table",
    "Düzenli kullanılan ilaç ve vitaminlerin doz ve alınma saatlerini takip eder.",
    [F.t("doz", "Doz"), F.t("saat", "Saat"), F.d("son_tarih", "Son Kullanım"), F.s("alindi", "Durum", ["Bekliyor", "Alındı", "Atlandı"])],
    K_CNT_OPEN, [{ id: "ilac-bekliyor", label: "Alınmamış ilaç dozu var", field: "alindi", op: "eq", value: "Bekliyor", severity: "danger" }], ["ilaç", "vitamin"]],
  ["uyku-kalitesi-gunlugu", "Uyku Süresi & Kalitesi", "kisisel", "module", "table",
    "Uyku saati, uyanma süresi ve sabah dinçlik puanını karşılaştırır.",
    [F.n("saat", "Süre (saat)"), F.n("puan", "Kalite (1-10)"), F.d("tarih", "Tarih"), F.t("not", "Not")],
    K_CNT_OPEN, [{ id: "uyku-az", label: "Uyku 6 saatin altında", field: "saat", op: "lt", value: 6, severity: "warn" }], ["uyku", "dinlenme"]],
  ["tansiyon-nabiz-olcum", "Tansiyon & Nabız Defteri", "kisisel", "module", "table",
    "Büyük/küçük tansiyon ve dinlenik nabız ölçümlerini tarih sırasıyla kaydeder.",
    [F.n("buyuk", "Büyük (mmHg)"), F.n("kucuk", "Küçük (mmHg)"), F.n("nabiz", "Nabız"), F.d("tarih", "Tarih")],
    K_CNT_OPEN, [{ id: "tansiyon-yuksek", label: "Büyük tansiyon 140 üzerinde", field: "buyuk", op: "gte", value: 140, severity: "danger" }], ["tansiyon", "nabız"]],
  ["kan-sekeri-izleme", "Kan Şekeri (Glukoz) Takibi", "kisisel", "module", "table",
    "Açlık ve tokluk kan şekeri değerlerini kaydedip sınır aşımında uyarır.",
    [F.n("deger", "Değer (mg/dL)"), F.s("ogun", "Ölçüm", ["Açlık", "Tokluk", "Gece"]), F.d("tarih", "Tarih")],
    K_CNT_OPEN, [{ id: "seker-yuksek", label: "Ölçüm 180 mg/dL üzerinde", field: "deger", op: "gte", value: 180, severity: "danger" }], ["şeker", "diyabet"]],
  ["ogun-beslenme-kaydi", "Öğün & Beslenme Günlüğü", "kisisel", "module", "cards",
    "Kahvaltı, öğle, akşam öğünlerini ve protein/kalori dengesini not alır.",
    [F.s("ogun", "Öğün", ["Kahvaltı", "Öğle", "Akşam", "Ara"]), F.n("kalori", "Kalori"), F.n("protein", "Protein (g)"), F.d("tarih", "Tarih")],
    K_CNT_OPEN, [], ["beslenme", "diyet"]],
  ["ruh-hali-stres-olcer", "Ruh Hali & Stres Ölçeri", "kisisel", "module", "cards",
    "Günlük enerji, stres düzeyi ve tetikleyici olayları kaydeder.",
    [F.s("duygu", "Ruh Hali", ["Çok İyi", "Sakin", "Yorgun", "Stresli"]), F.n("stres", "Stres (1-10)"), F.t("sebep", "Not")],
    K_CNT_OPEN, [{ id: "stres-yuksek", label: "Stres seviyesi 8 üzerinde", field: "stres", op: "gte", value: 8, severity: "warn" }], ["psikoloji", "stres"]],
  ["kafein-sinir-sayaci", "Günlük Kafein Sınırı", "kisisel", "module", "cards",
    "Kahve, çay ve espresso tüketimini mg cinsinden günlük limit içinde tutar.",
    [F.t("icecek", "İçecek"), F.n("mg", "Kafein (mg)"), F.t("saat", "Saat")],
    K_CNT_OPEN, [{ id: "kafein-limit", label: "Tek seferde 200 mg kafein üstü", field: "mg", op: "gt", value: 200, severity: "warn" }], ["kahve", "kafein"]],
  ["doktor-randevu-dosyasi", "Doktor Randevu & Tahlil", "kisisel", "module", "table",
    "Muayene tarihleri, doktor önerileri ve kontrol randevularını düzenler.",
    [F.t("doktor", "Doktor / Bölüm"), F.d("tarih", "Tarih"), F.t("ozet", "Karar / Tahlil")],
    K_CNT_OPEN, [{ id: "randevu-gecti", label: "Randevu tarihi geçmiş açık kayıt", field: "tarih", op: "overdue", value: "", severity: "warn" }], ["doktor", "tahlil"]],
  ["alerji-semptom-gunlugu", "Alerji & Semptom İzleyici", "kisisel", "module", "cards",
    "Baş ağrısı, alerji veya mevsimsel belirtilerin şiddetini ve süresini izler.",
    [F.t("belirti", "Belirti"), F.n("siddet", "Şiddet (1-10)"), F.t("tetik", "Olası Tetikleyici"), F.d("tarih", "Tarih")],
    K_CNT_OPEN, [{ id: "semptom-agir", label: "Belirti şiddeti 7 ve üzeri", field: "siddet", op: "gte", value: 7, severity: "danger" }], ["alerji", "semptom"]],
  ["nefes-meditasyon-molasi", "Nefes & Farkındalık Molası", "kisisel", "app", "cards",
    "4-7-8 nefes egzersizi süresi ve zihinsel rahatlama seanslarını kaydeder.",
    [F.t("teknik", "Teknik"), F.n("dakika", "Süre (dk)"), F.d("tarih", "Tarih")],
    K_CNT_OPEN, [], ["meditasyon", "nefes"]],
  ["kilo-vucut-olcum", "Kilo & Vücut Ölçümü", "kisisel", "module", "table",
    "Haftalık kilo, bel çevresi ve yağ oranı değişimini düzenli grafikler için saklar.",
    [F.n("kilo", "Kilo (kg)"), F.n("bel", "Bel (cm)"), F.d("tarih", "Tarih")],
    K_CNT_OPEN, [], ["kilo", "diyet"]],
  ["ekran-suresi-detoks", "Ekran Süresi & Dijital Detoks", "kisisel", "module", "cards",
    "Günlük telefon/ekran saatini ölçer; belirlenen saat sınırını aşarsa uyarır.",
    [F.n("saat", "Ekran (saat)"), F.t("kategori", "Yoğun Alan"), F.d("tarih", "Tarih")],
    K_CNT_OPEN, [{ id: "ekran-fazla", label: "Ekran süresi 6 saat sınırını aştı", field: "saat", op: "gt", value: 6, severity: "warn" }], ["detoks", "ekran"]],
  ["dis-bakimi-kontrol", "Diş Bakımı & Kontrol", "kisisel", "module", "cards",
    "6 aylık diş hekimi kontrollerini ve günlük bakım rutinlerini hatırlatır.",
    [F.t("islem", "Bakım / İşlem"), F.d("tarih", "Tarih"), F.s("durum", "Durum", ["Planlandı", "Tamamlandı"])],
    K_CNT_OPEN, [{ id: "dis-gecikti", label: "Planlanan bakım tarihi geçti", field: "tarih", op: "overdue", value: "", severity: "warn" }], ["diş", "bakım"]],
  ["regl-dongu-takvimi", "Döngü & Enerji Takvimi", "kisisel", "module", "cards",
    "Kişisel döngü günleri, enerji durumu ve semptom notlarını gizlice tutar.",
    [F.d("baslangic", "Tarih"), F.s("enerji", "Enerji", ["Yüksek", "Dengeli", "Düşük"]), F.t("not", "Not")],
    K_CNT_OPEN, [], ["döngü", "takvim"]],
  ["gunluk-adim-hareket", "Günlük Adım & Aktif Dakika", "kisisel", "module", "cards",
    "Günlük adım sayısı ve masa başından kalkma molalarını takip eder.",
    [F.n("adim", "Adım"), F.n("dk", "Aktif Dakika"), F.d("tarih", "Tarih")],
    K_CNT_OPEN, [{ id: "adim-az", label: "Adım sayısı 5000 altında", field: "adim", op: "lt", value: 5000, severity: "warn" }], ["adım", "yürüyüş"]],
]);

// 2. Spor & Fitness (14 araç)
const SPOR_TOOLS = buildToolsFromCompact("spor", [
  ["antrenman-programi", "Haftalık Antrenman Planı", "kisisel", "app", "board",
    "Günlere bölünmüş kuvvet/kardiyo programını set ve tekrarlarla yönetir.",
    [F.t("bolge", "Kas / Tür"), F.n("set_sayisi", "Toplam Set"), F.d("tarih", "Tarih"), F.s("durum", "Durum", ["Planlandı", "Yapıldı", "Dinlenme"])],
    K_CNT_OPEN, [], ["fitness", "gym"]],
  ["agirlik-pr-rekor", "Kişisel Rekor (PR) & Ağırlık", "kisisel", "module", "table",
    "Squat, bench press, deadlift ve diğer hareketlerde kaldırılan maksimum ağırlıkları tutar.",
    [F.t("hareket", "Hareket"), F.n("kg", "Ağırlık (kg)"), F.n("tekrar", "Tekrar"), F.d("tarih", "Tarih")],
    K_CNT_OPEN, [], ["ağırlık", "pr"]],
  ["kosu-tempo-kaydi", "Koşu Mesafe & Tempo (Pace)", "kisisel", "module", "table",
    "Koşu mesafesi (km), süre ve kilometre başına tempoyu izler.",
    [F.n("km", "Mesafe (km)"), F.n("sure_dk", "Süre (dk)"), F.t("tempo", "Tempo"), F.d("tarih", "Tarih")],
    K_CNT_OPEN, [], ["koşu", "kardiyo"]],
  ["kalori-makro-dengesi", "Günlük Kalori & Makro Sayacı", "kisisel", "module", "table",
    "Günlük alınan kalori, protein, karbonhidrat ve yağ hedeflerini izler.",
    [F.n("kalori", "Kalori (kcal)"), F.n("protein", "Protein (g)"), F.n("karb", "Karb (g)"), F.d("tarih", "Tarih")],
    K_CNT_OPEN, [{ id: "kalori-ust", label: "Kalori 2800 kcal üstüne çıktı", field: "kalori", op: "gt", value: 2800, severity: "warn" }], ["makro", "kalori"]],
  ["protein-hedef-takibi", "Günlük Protein Hedef Ölçeri", "kisisel", "module", "cards",
    "Kas gelişimi veya koruma için günlük gram bazlı protein alımını izler.",
    [F.t("kaynak", "Besin / Takviye"), F.n("gram", "Protein (g)"), F.d("tarih", "Tarih")],
    K_CNT_OPEN, [{ id: "protein-az", label: "Kayıt 20g altında", field: "gram", op: "lt", value: 20, severity: "warn" }], ["protein", "kas"]],
  ["pilates-esneme-rutini", "Pilates & Esneme Seansları", "kisisel", "module", "cards",
    "Mobilite, esneme ve omurga rahatlatma seanslarını düzenli tutar.",
    [F.t("odak", "Odak Bölge"), F.n("dakika", "Süre (dk)"), F.s("zorluk", "Zorluk", ["Hafif", "Orta", "Yoğun"])],
    K_CNT_OPEN, [], ["pilates", "yoga"]],
  ["bisiklet-surus-gunlugu", "Bisiklet Sürüş & Yükseklik", "kisisel", "module", "table",
    "Bisiklet rotası, km, tırmanış (m) ve ortalama hız bilgilerini kaydeder.",
    [F.t("rota", "Rota"), F.n("km", "Mesafe (km)"), F.n("tirmanis", "Tırmanış (m)"), F.d("tarih", "Tarih")],
    K_CNT_OPEN, [], ["bisiklet", "tur"]],
  ["yuzme-kulac-kaydi", "Yüzme Kulvar & Mesafe", "kisisel", "module", "table",
    "Havuz veya açık su yüzme mesafesini ve stil dağılımını izler.",
    [F.n("metre", "Mesafe (m)"), F.s("stil", "Stil", ["Serbest", "Kurbağalama", "Sırtüstü", "Kelebek"]), F.n("sure", "Süre (dk)")],
    K_CNT_OPEN, [], ["yüzme", "havuz"]],
  ["hiit-interval-zamanlayici", "HIIT & Tabata Antrenman Kartı", "kisisel", "app", "cards",
    "Yüksek yoğunluklu çalışma/dinlenme turlarını ve toplam nabız yükünü kaydeder.",
    [F.n("tur", "Tur Sayısı"), F.n("calisma_sn", "Çalışma (sn)"), F.n("dinlenme_sn", "Dinlenme (sn)")],
    K_CNT_OPEN, [], ["hiit", "interval"]],
  ["mac-tenis-skor-defteri", "Tenis / Padel / Halı Saha Skor", "kisisel", "module", "table",
    "Arkadaşlarla yapılan maç skorlarını, kort bilgisini ve performans notunu tutar.",
    [F.t("rakip", "Rakip / Takım"), F.t("skor", "Skor"), F.s("sonuc", "Sonuç", ["Galibiyet", "Beraberlik", "Mağlubiyet"]), F.d("tarih", "Tarih")],
    K_CNT_OPEN, [], ["maç", "skor"]],
  ["toparlanma-agri-takibi", "Kas Toparlanma & Ağrı Skoru", "kisisel", "module", "cards",
    "Antrenman sonrası kas yorgunluğu ve dinlenme ihtiyacını ölçer; aşırı yüklenmeyi önler.",
    [F.t("bolge", "Bölge"), F.n("agri", "Yorgunluk (1-10)"), F.s("hazirlik", "Hazırlık", ["Hazır", "Hafif Tempo", "Dinlenmeli"])],
    K_CNT_OPEN, [{ id: "asiri-yuk", label: "Kas ağrısı 8 üzerinde (dinlen)", field: "agri", op: "gte", value: 8, severity: "danger" }], ["toparlanma", "ağrı"]],
  ["ayakkabi-km-omru", "Koşu Ayakkabısı Km Ömrü", "kisisel", "module", "table",
    "Spor ayakkabılarının toplam koşu kilometresini izler; taban ömrü dolunca uyarır.",
    [F.t("model", "Ayakkabı Modeli"), F.n("toplam_km", "Toplam Km"), F.n("limit_km", "Ömür Limiti")],
    K_CNT_OPEN, [{ id: "ayakkabi-eski", label: "Ayakkabı 650 km sınırını geçti", field: "toplam_km", op: "gte", value: 650, severity: "warn" }], ["ekipman", "koşu"]],
  ["turnuva-yaris-hazirlik", "Maraton & Yarış Hazırlık Planı", "kisisel", "module", "board",
    "Hedef yarış tarihine göre haftalık uzun koşu ve beslenme aşamalarını planlar.",
    [F.t("hafta", "Hafta"), F.n("hedef_km", "Hedef Km"), F.d("yaris_tarihi", "Tarih"), F.s("asama", "Aşama", ["Temel", "Yükleme", "Taper", "Tamamlandı"])],
    K_CNT_OPEN, [], ["maraton", "yarış"]],
  ["spor-salon-uyelik-devam", "Salon Devam & Seri Takibi", "kisisel", "module", "cards",
    "Haftalık spor salonu ziyaret günlerini ve devam serisini canlı tutar.",
    [F.d("tarih", "Tarih"), F.t("aktivite", "Aktivite"), F.n("sure_dk", "Süre (dk)")],
    K_CNT_OPEN, [], ["seri", "devam"]],
]);

// 3. İş, ERP & Operasyon (18 araç — Ürün Atama, Stok Eşiği, Kasa, Bütçe Sınırı dahil)
const IS_TOOLS = buildToolsFromCompact("is", [
  ["urun-atama-zimmet", "Ürün Atama & Zimmet Takibi", "is", "app", "table",
    "Ürün, cihaz veya demirbaşları personel/müşteriye atar; miktar, teslim tarihi ve iade sınırını izler.",
    [F.t("urun", "Ürün / Demirbaş"), F.t("sorumlu", "Atanan Kişi / Birim"), F.n("miktar", "Miktar"), F.d("teslim_tarihi", "Teslim / İade Tarihi"), F.s("atama_durumu", "Durum", ["Atandı", "Bekliyor", "Teslim Alındı"])],
    K_CNT_OPEN,
    [
      { id: "zimmet-bekliyor", label: "Teslim bekleyen ürün ataması var", field: "atama_durumu", op: "eq", value: "Bekliyor", severity: "warn" },
      { id: "zimmet-gecikti", label: "Teslim/iade tarihi geçmiş zimmet", field: "teslim_tarihi", op: "overdue", value: "", severity: "danger" }
    ],
    ["ürün atama", "zimmet", "demirbaş", "personel"]],
  ["kritik-stok-esigi", "Kritik Stok & Depo Eşiği", "is", "app", "table",
    "Depo ve raf stoklarını takip eder; ürün adedi belirlenen kritik sınırın altına inince alarm üretir.",
    [F.t("depo", "Depo / Raf"), F.n("adet", "Mevcut Adet"), F.n("kritik_esik", "Kritik Eşik"), F.c("birim_fiyat", "Birim Fiyat (₺)"), F.s("stok_durumu", "Durum", ["Yeterli", "Kritik", "Siparişte"])],
    K_OPEN_SUM,
    [{ id: "stok-kritik", label: "Kritik stok sınırı: adet ≤ 10", field: "adet", op: "lte", value: 10, severity: "danger" }],
    ["stok", "envanter", "depo", "eşik"]],
  ["erp-kasa-nakit", "ERP Kasa & Nakit Akışı", "is", "app", "table",
    "Günlük gelir, gider ve tahsilatları kuruş hassasiyetiyle kaydeder; yüksek giderlerde uyarır.",
    [F.s("tur", "Tür", ["Gelir", "Gider", "Tahsilat"]), F.t("kategori", "Kategori"), F.c("tutar", "Tutar (₺)"), F.d("vade", "Vade")],
    K_OPEN_SUM,
    [
      { id: "gider-sinir", label: "Yüksek tutar sınırı: 25.000 ₺ üstü", field: "tutar", op: "gte", value: 25000, severity: "warn" },
      { id: "vade-gecti", label: "Vadesi geçmiş tahsilat/ödeme", field: "vade", op: "overdue", value: "", severity: "danger" }
    ],
    ["erp", "kasa", "nakit", "finans"]],
  ["butce-harcama-limiti", "Departman Bütçe & Limit Kalkanı", "is", "module", "table",
    "Birimlerin harcama taleplerini bütçe limiti kurallarıyla denetler.",
    [F.t("departman", "Departman"), F.c("tutar", "Talep Tutarı (₺)"), F.c("aylik_limit", "Bütçe Limiti"), F.s("onay", "Onay", ["Bekliyor", "Onaylandı", "Reddedildi"])],
    K_OPEN_SUM,
    [{ id: "butce-asimi", label: "Talep 15.000 ₺ bütçe sınırını aştı", field: "tutar", op: "gt", value: 15000, severity: "danger" }],
    ["bütçe", "limit", "harcama"]],
  ["tedarikci-siparis-takip", "Tedarikçi Satın Alma & Termin", "is", "module", "table",
    "Tedarikçilere verilen satın alma siparişlerini ve teslim terminlerini izler.",
    [F.t("tedarikci", "Tedarikçi"), F.n("kalem", "Kalem Adedi"), F.c("tutar", "Toplam (₺)"), F.d("termin", "Termin"), F.s("durum", "Durum", ["Siparişte", "Yolda", "Depoda"])],
    K_OPEN_SUM,
    [{ id: "tedarik-gecikti", label: "Tedarikçi teslim termini geçti", field: "termin", op: "overdue", value: "", severity: "danger" }],
    ["tedarik", "satın alma"]],
  ["fatura-alacak-vade", "Fatura & Vade Takip Defteri", "is", "module", "table",
    "Kesilen ve alınan faturaların ödeme vadelerini izleyerek gecikmeleri yakalar.",
    [F.t("cari", "Firma / Cari"), F.t("fatura_no", "Fatura No"), F.c("tutar", "Tutar (₺)"), F.d("vade", "Vade Tarihi"), F.s("odeme", "Ödeme", ["Açık", "Kısmi", "Ödendi"])],
    K_OPEN_SUM,
    [{ id: "fatura-gecikti", label: "Vadesi geçmiş açık fatura", field: "vade", op: "overdue", value: "", severity: "danger" }],
    ["fatura", "alacak", "vade"]],
  ["sevkiyat-kargo-panosu", "Sevkiyat & Kargo Operasyonu", "is", "module", "board",
    "Hazırlanan, kargoya verilen ve teslim edilen siparişleri tek panoda izler.",
    [F.t("alici", "Alıcı"), F.t("kargo", "Kargo / Takip No"), F.d("cikis", "Çıkış Tarihi"), F.s("asama", "Aşama", ["Hazırlanıyor", "Kargoda", "Teslim Edildi"])],
    K_CNT_OPEN, [], ["sevkiyat", "kargo"]],
  ["uretim-is-emri", "Üretim İş Emri & Fire Takibi", "is", "module", "table",
    "Üretim partilerini, hedeflenen adedi ve fire oranını kontrol altında tutar.",
    [F.t("urun", "Ürün / Parti"), F.n("hedef", "Hedef Adet"), F.n("fire_yuzde", "Fire (%)"), F.d("termin", "Termin")],
    K_CNT_OPEN, [{ id: "fire-yuksek", label: "Fire oranı %5 sınırını aştı", field: "fire_yuzde", op: "gt", value: 5, severity: "danger" }], ["üretim", "fire"]],
  ["vardiya-mesai-cizelgesi", "Personel Vardiya & Mesai", "is", "module", "table",
    "Ekip üyelerinin vardiya saatlerini ve fazla mesai yükünü dengeler.",
    [F.t("personel", "Personel"), F.t("vardiya", "Vardiya"), F.n("fazla_saat", "Ek Mesai (saat)"), F.d("tarih", "Tarih")],
    K_CNT_OPEN, [{ id: "mesai-sinir", label: "Ek mesai 12 saat sınırını aştı", field: "fazla_saat", op: "gt", value: 12, severity: "warn" }], ["vardiya", "ik"]],
  ["izin-talep-onay", "Ekip İzin & Rapor Takibi", "is", "module", "board",
    "Yıllık izin ve mazeret taleplerini onay akışıyla planlar.",
    [F.t("calisan", "Çalışan"), F.n("gun", "Gün"), F.d("baslangic", "Başlangıç"), F.s("onay", "Durum", ["Bekliyor", "Onaylandı", "Tamamlandı"])],
    K_CNT_OPEN, [], ["izin", "ik"]],
  ["fiyat-kar-marji-hesap", "Ürün Fiyat & Kâr Marjı Tablosu", "is", "app", "table",
    "Maliyet, komisyon ve satış fiyatından net kâr marjını ölçer; düşük marjda uyarır.",
    [F.c("maliyet", "Maliyet (₺)"), F.c("satis", "Satış (₺)"), F.n("marj", "Net Marj (%)")],
    K_CNT_SUM, [{ id: "marj-dusuk", label: "Kâr marjı %15 sınırının altında", field: "marj", op: "lt", value: 15, severity: "danger" }], ["fiyat", "marj", "kâr"]],
  ["bayi-sube-performans", "Şube & Bayi Performans Tablosu", "is", "module", "table",
    "Şubelerin aylık ciro, sipariş sayısı ve hedef gerçekleşme oranını izler.",
    [F.t("sube", "Şube / Bayi"), F.c("ciro", "Aylık Ciro (₺)"), F.n("hedef_pct", "Hedef (%)")],
    K_OPEN_SUM, [{ id: "hedef-alt", label: "Hedef gerçekleşme %70 altında", field: "hedef_pct", op: "lt", value: 70, severity: "warn" }], ["şube", "bayi"]],
  ["cari-hesap-ekstresi", "Müşteri & Tedarikçi Cari Hesap", "is", "module", "table",
    "Borç/alacak hareketlerini ve açık bakiye sınırını takip eder.",
    [F.t("unvan", "Cari Unvan"), F.s("yon", "Yön", ["Alacak", "Borç", "Tahsilat"]), F.c("tutar", "Tutar (₺)"), F.d("vade", "Vade")],
    K_OPEN_SUM, [], ["cari", "muhasebe"]],
  ["sozlesme-yenileme-radari", "Sözleşme & Lisans Yenileme", "is", "module", "table",
    "Kira, yazılım ve tedarik sözleşmelerinin bitiş tarihlerini izler.",
    [F.t("taraf", "Karşı Taraf"), F.c("bedel", "Yıllık Bedel (₺)"), F.d("bitis", "Bitiş Tarihi"), F.s("yenileme", "Durum", ["Aktif", "Yenilenecek", "İptal"])],
    K_OPEN_SUM, [{ id: "sozlesme-bitti", label: "Yenileme tarihi geçmiş sözleşme", field: "bitis", op: "overdue", value: "", severity: "danger" }], ["sözleşme", "lisans"]],
  ["kalite-kontrol-checklist", "Kalite Kontrol & Muayene", "is", "module", "table",
    "Üretim veya teslim öncesi kalite kontrol adımlarını ve hata sayısını kaydeder.",
    [F.t("parti", "Parti / İş"), F.n("hata", "Hata Sayısı"), F.s("karar", "Karar", ["Geçti", "Düzeltme", "Red"])],
    K_CNT_OPEN, [{ id: "kalite-red", label: "Hata sayısı 0 üzerinde", field: "hata", op: "gt", value: 0, severity: "warn" }], ["kalite", "kontrol"]],
  ["arac-filo-bakim", "Şirket Araç & Filo Bakımı", "is", "module", "table",
    "Araç plakalarını, km bilgisini, bakım tarihlerini ve yakıt giderini izler.",
    [F.t("plaka", "Plaka"), F.n("km", "Güncel Km"), F.d("bakim_tarihi", "Sonraki Bakım"), F.c("masraf", "Masraf (₺)")],
    K_CNT_SUM, [{ id: "filo-bakim", label: "Bakım tarihi geçmiş araç", field: "bakim_tarihi", op: "overdue", value: "", severity: "danger" }], ["filo", "araç"]],
  ["bakim-ariza-talepleri", "Ekipman Bakım & Arıza Kaydı", "is", "module", "board",
    "Ofis veya atölye cihaz arızalarını öncelik ve teknisyen atamasıyla çözer.",
    [F.t("cihaz", "Cihaz / Makine"), F.t("teknisyen", "Atanan"), F.s("oncelik", "Öncelik", ["Acil", "Orta", "Planlı"])],
    K_CNT_OPEN, [{ id: "ariza-acil", label: "Acil arıza kaydı açık", field: "oncelik", op: "eq", value: "Acil", severity: "danger" }], ["arıza", "bakım"]],
  ["e-ticaret-iade-yonetimi", "E-Ticaret İade & Değişim", "is", "module", "table",
    "Müşteri iade taleplerini, kargo durumunu ve iade sebebini tek tabloda toplar.",
    [F.t("siparis_no", "Sipariş No"), F.t("sebep", "İade Sebebi"), F.c("tutar", "Tutar (₺)"), F.s("asama", "Aşama", ["Talep", "Kargoda", "İncelendi", "Tamamlandı"])],
    K_OPEN_SUM, [], ["iade", "eticaret"]],
]);

// 4. CRM & Satış (16 araç)
const CRM_TOOLS = buildToolsFromCompact("crm", [
  ["musteri-firsat-hunisi", "CRM Müşteri & Fırsat Hunisi", "is", "app", "board",
    "Potansiyel müşterileri Yeni, Demo, Teklif ve Kazanıldı aşamalarında yönetir.",
    [F.t("yetkili", "Yetkili"), F.t("telefon", "Telefon"), F.c("tutar", "Teklif (₺)"), F.d("takip", "Sonraki Takip"), F.s("asama", "Aşama", ["Yeni", "Demo", "Teklif", "Kazanıldı"])],
    K_OPEN_SUM, [{ id: "crm-takip", label: "Takip tarihi geçmiş fırsat", field: "takip", op: "overdue", value: "", severity: "warn" }], ["crm", "satış", "huni"]],
  ["teklif-onay-izleyici", "Teklif Hazırlama & Dönüş Takibi", "is", "module", "table",
    "Gönderilen ticari tekliflerin tutarını, geçerlilik tarihini ve dönüş durumunu izler.",
    [F.t("firma", "Firma"), F.c("tutar", "Teklif (₺)"), F.d("gecerlilik", "Geçerlilik"), F.s("durum", "Durum", ["Taslak", "Gönderildi", "Onaylandı"])],
    K_OPEN_SUM, [{ id: "teklif-suresi", label: "Geçerlilik tarihi dolan teklif", field: "gecerlilik", op: "overdue", value: "", severity: "warn" }], ["teklif", "satış"]],
  ["saha-ziyaret-demo", "Saha Müşteri Ziyareti & Demo", "is", "app", "cards",
    "Saha ekiplerinin müşteri ziyaretlerini, bölge bilgisini ve canlı demo sonuçlarını kaydeder.",
    [F.t("bolge", "Bölge"), F.t("yetkili", "Görüşülen Kişi"), F.c("tutar", "Tahmini Tutar (₺)"), F.s("durum", "Aşama", ["Ziyaret", "Demo", "Ön Ödeme", "Tamamlandı"])],
    K_OPEN_SUM, [], ["saha", "demo"]],
  ["musteri-destek-bilet", "Müşteri Destek & SLA Takibi", "is", "module", "board",
    "Gelen müşteri şikayet ve destek taleplerini SLA süresine göre önceliklendirir.",
    [F.t("musteri", "Müşteri"), F.n("yanit_saat", "Bekleme (saat)"), F.s("oncelik", "Öncelik", ["Kritik", "Normal", "Düşük"])],
    K_CNT_OPEN, [{ id: "sla-asimi", label: "Bekleme süresi 24 saati geçti", field: "yanit_saat", op: "gt", value: 24, severity: "danger" }], ["destek", "sla"]],
  ["satis-temsilci-kotasi", "Satış Ekibi Kota & Prim Tablosu", "is", "module", "table",
    "Temsilcilerin aylık satış hedefini, gerçekleşen tutarı ve kota oranını izler.",
    [F.t("temsilci", "Temsilci"), F.c("gerceklesen", "Satış (₺)"), F.n("kota_pct", "Kota (%)")],
    K_CNT_SUM, [{ id: "kota-dusuk", label: "Kota gerçekleşme %60 altında", field: "kota_pct", op: "lt", value: 60, severity: "warn" }], ["kota", "prim"]],
  ["randevu-seans-yonetici", "Müşteri Randevu & Seans Defteri", "is", "app", "table",
    "Klinik, güzellik, danışmanlık veya ofis randevularını saat ve ödeme ile düzenler.",
    [F.t("danisan", "Müşteri / Danışan"), F.d("tarih", "Tarih"), F.t("saat", "Saat"), F.c("ucret", "Ücret (₺)"), F.s("durum", "Durum", ["Planlandı", "Onaylandı", "Tamamlandı"])],
    K_OPEN_SUM, [], ["randevu", "seans"]],
  ["lead-kaynak-roi", "Reklam & Lead Dönüşüm Ölçümü", "is", "module", "table",
    "Instagram, Google ve referans kanallarından gelen potansiyel müşteri maliyetini ölçer.",
    [F.t("kanal", "Kanal"), F.n("lead", "Lead Sayısı"), F.c("harcama", "Harcama (₺)"), F.n("satis", "Satış Adedi")],
    K_CNT_SUM, [], ["reklam", "lead"]],
  ["vip-musteri-sadakat", "VIP Müşteri & Özel Gün Takibi", "is", "module", "cards",
    "Önemli müşterilerin tercihlerini, son sipariş tarihini ve özel günlerini hatırlar.",
    [F.t("musteri", "Müşteri"), F.t("tercih", "Özel Not / Tercih"), F.d("son_temas", "Son Temas"), F.c("hacim", "Yıllık Hacim (₺)")],
    K_CNT_SUM, [], ["vip", "sadakat"]],
  ["churn-risk-radari", "Müşteri Kayıp (Churn) Radarı", "is", "module", "table",
    "Uzun süredir sipariş vermeyen veya memnuniyet puanı düşen müşterileri işaretler.",
    [F.t("firma", "Firma"), F.n("pasif_gun", "Pasif Gün"), F.n("nps", "Memnuniyet (1-10)")],
    K_CNT_OPEN, [{ id: "churn-yuksek", label: "Müşteri 45 gündür pasif", field: "pasif_gun", op: "gte", value: 45, severity: "danger" }], ["churn", "kayıp"]],
  ["satis-sonrasi-onboarding", "Müşteri Kurulum (Onboarding)", "is", "module", "board",
    "Yeni satın alan müşterinin eğitim, teslim ve canlıya geçiş adımlarını yönetir.",
    [F.t("firma", "Müşteri"), F.t("uzman", "Sorumlu"), F.d("hedef", "Canlıya Geçiş"), F.s("adim", "Aşama", ["Hoş Geldin", "Kurulum", "Eğitim", "Canlıda"])],
    K_CNT_OPEN, [], ["onboarding", "kurulum"]],
  ["emlak-portfoy-eslestirme", "Emlak Portföy & Talep Eşleştirme", "is", "module", "table",
    "Satılık/kiralık portföyleri müşteri bütçesi ve oda kriterleriyle eşleştirir.",
    [F.t("ilan", "Bölge / İlan"), F.t("musteri", "İlgili Müşteri"), F.c("fiyat", "Fiyat (₺)"), F.s("durum", "Durum", ["Aktif", "Gösterim", "Kapora", "Satıldı"])],
    K_OPEN_SUM, [], ["emlak", "portföy"]],
  ["anket-nps-geri-bildirim", "Müşteri Memnuniyet (NPS) Anketi", "is", "module", "cards",
    "Teslimat veya hizmet sonrası müşteri puanlarını ve yorumlarını toplar.",
    [F.t("musteri", "Müşteri"), F.n("puan", "Puan (0-10)"), F.t("yorum", "Yorum")],
    K_CNT_OPEN, [{ id: "nps-dusuk", label: "Düşük NPS puanı (≤ 6)", field: "puan", op: "lte", value: 6, severity: "danger" }], ["nps", "anket"]],
  ["b2b-bayi-ziyaret-notu", "B2B Bayi & Kurumsal Görüşme", "is", "module", "cards",
    "Kurumsal alıcılarla yapılan fiyat, iskonto ve vade görüşmelerini özetler.",
    [F.t("bayi", "Bayi / Firma"), F.t("iskonto", "İskonto / Vade"), F.d("sonraki", "Takip Tarihi")],
    K_CNT_OPEN, [], ["b2b", "kurumsal"]],
  ["abone-yenileme-takibi", "Kurumsal Abonelik Yenileme", "is", "module", "table",
    "SaaS veya bakım anlaşmalarının aylık/yıllık yenileme tarihlerini takip eder.",
    [F.t("musteri", "Müşteri"), F.c("paket", "Paket Tutarı (₺)"), F.d("yenileme", "Yenileme Tarihi"), F.s("durum", "Durum", ["Aktif", "Riskli", "Yenilendi"])],
    K_OPEN_SUM, [{ id: "abone-vade", label: "Yenileme tarihi geçmiş hesap", field: "yenileme", op: "overdue", value: "", severity: "danger" }], ["abonelik", "saas"]],
  ["hizli-teklif-vitrini", "Müşteri Hızlı Teklif & Talep Sayfası", "is", "site", "cards",
    "Müşterilerin mobil cihazdan doğrudan teklif ve randevu talep edebileceği vitrin sayfası.",
    [F.t("ad", "Müşteri Adı"), F.t("iletisim", "Telefon / E-posta"), F.c("butce", "Tahmini Bütçe (₺)"), F.s("durum", "Durum", ["Yeni Talep", "Arandı", "Teklif Verildi"])],
    K_OPEN_SUM, [], ["vitrin", "web", "form"]],
  ["garanti-servis-takip", "Servis & Garanti Takip Kartı", "is", "module", "board",
    "Servise gelen ürünlerin arıza tespit, parça bekleme ve teslim süreçlerini izler.",
    [F.t("urun", "Ürün / Seri No"), F.t("musteri", "Müşteri"), F.d("teslim", "Tahmini Teslim"), F.s("durum", "Aşama", ["Kabul", "İncelemede", "Parça Bekliyor", "Teslim"])],
    K_CNT_OPEN, [], ["servis", "garanti"]],
]);

// 5. Görev & İş Takibi (16 araç)
const GOREV_TOOLS = buildToolsFromCompact("gorev", [
  ["gunluk-odak-gtd", "Günlük Odak & GTD Listesi", "hibrit", "module", "cards",
    "Bugün mutlaka bitirilmesi gereken 3 ana görevi ve hızlı işleri düzenler.",
    [F.s("oncelik", "Öncelik", ["İlk 3 Odak", "Normal", "Ertele"]), F.n("tahmin_dk", "Süre (dk)"), F.d("tarih", "Tarih")],
    K_CNT_OPEN, [], ["gtd", "odak"]],
  ["eisenhower-matrisi", "Eisenhower Öncelik Matrisi", "hibrit", "app", "board",
    "İşleri Acil-Önemli, Planla, Delege Et ve Ele sütunlarında netleştirir.",
    [F.s("kadran", "Kadran", ["Hemen Yap", "Planla", "Delege Et", "Ele"]), F.d("termin", "Termin"), F.t("sorumlu", "Sorumlu")],
    K_CNT_OPEN, [{ id: "eisenhower-gec", label: "Termini geçen öncelikli iş", field: "termin", op: "overdue", value: "", severity: "danger" }], ["öncelik", "matris"]],
  ["kanban-is-panosu", "Ekip Kanban İş Takip Panosu", "is", "app", "board",
    "Yapılacak, Sürüyor, İnceleme ve Tamamlandı sütunlarıyla görsel iş akışı.",
    [F.t("sorumlu", "Atanan"), F.s("asama", "Aşama", ["Yapılacak", "Sürüyor", "İnceleme", "Tamamlandı"]), F.d("termin", "Termin")],
    K_CNT_OPEN, [{ id: "kanban-gec", label: "Termini geçmiş Kanban görevi", field: "termin", op: "overdue", value: "", severity: "warn" }], ["kanban", "pano"]],
  ["ekip-gorev-atama", "Ekip İş Dağıtımı & Atama Tablosu", "is", "app", "table",
    "Ekip üyelerine görev atar, iş yükünü ve geciken teslimleri tek tabloda gösterir.",
    [F.t("sorumlu", "Sorumlu Kişi"), F.s("oncelik", "Öncelik", ["Acil", "Yüksek", "Normal"]), F.d("termin", "Son Tarih"), F.s("durum", "Durum", ["Atandı", "Çalışılıyor", "Tamamlandı"])],
    K_CNT_OPEN, [{ id: "atama-gec", label: "Teslim tarihi geçen ekip görevi", field: "termin", op: "overdue", value: "", severity: "danger" }], ["iş atama", "ekip"]],
  ["pomodoro-odak-sayaci", "Pomodoro Odak & Mola Kaydı", "hibrit", "app", "cards",
    "25 dakikalık kesintisiz çalışma bloklarını ve tamamlanan odak turlarını sayar.",
    [F.t("gorev", "Çalışılan İş"), F.n("blok", "Tamamlanan Blok"), F.d("tarih", "Tarih")],
    K_CNT_OPEN, [], ["pomodoro", "zaman"]],
  ["aliskanlik-zinciri", "Alışkanlık Zinciri (Streak)", "kisisel", "app", "cards",
    "Her gün tekrarlamak istediğin rutinlerde zinciri kırmadan ilerlemeni ölçer.",
    [F.t("rutin", "Alışkanlık"), F.n("seri", "Gün Serisi"), F.s("bugun", "Bugün", ["Bekliyor", "Yapıldı"])],
    K_CNT_OPEN, [], ["alışkanlık", "streak"]],
  ["haftalik-okr-hedefler", "Aylık & Çeyreklik OKR Hedefleri", "is", "module", "table",
    "Ana hedefleri ve ölçülebilir anahtar sonuçların yüzde ilerlemesini takip eder.",
    [F.t("hedef", "Ana Hedef"), F.n("ilerleme", "İlerleme (%)"), F.t("sahip", "Sorumlu"), F.d("bitis", "Dönem Sonu")],
    K_CNT_OPEN, [{ id: "okr-geride", label: "İlerleme %30 altında", field: "ilerleme", op: "lt", value: 30, severity: "warn" }], ["okr", "hedef"]],
  ["sprint-proje-takip", "Yazılım & Ürün Sprint Takibi", "is", "module", "board",
    "Özellik, hata düzeltme ve yayın görevlerini puan ve aşamayla takip eder.",
    [F.n("puan", "Efor Puanı"), F.t("gelistirici", "Geliştirici"), F.s("asama", "Sprint", ["Backlog", "Geliştirme", "Test", "Canlı"])],
    K_CNT_OPEN, [], ["sprint", "proje"]],
  ["gun-sonu-degerlendirme", "Gün Sonu Kapanış & Yarın Planı", "hibrit", "module", "cards",
    "Akşam 5 dakikada bugün bitenleri kapatır ve yarının ilk 3 işini seçer.",
    [F.t("basari", "Günün Kazanımı"), F.t("yarin_ilk", "Yarın İlk İş"), F.d("tarih", "Tarih")],
    K_CNT_OPEN, [], ["gün sonu", "plan"]],
  ["seyahat-valiz-kontrol", "Seyahat & Toplantı Hazırlık", "kisisel", "module", "cards",
    "İş veya tatil yolculuğu öncesi pasaport, bilet, şarj ve evrak kontrol listesi.",
    [F.t("kategori", "Kategori"), F.s("durum", "Durum", ["Alınacak", "Hazır"]), F.d("tarih", "Yolculuk")],
    K_CNT_OPEN, [], ["seyahat", "kontrol"]],
  ["lansman-yayin-checklist", "Ürün Lansmanı Kontrol Listesi", "is", "module", "table",
    "Web sitesi, ödeme, test, duyuru ve destek hazırlıklarını eksiksiz doğrular.",
    [F.t("alan", "Birim"), F.t("sorumlu", "Sorumlu"), F.s("durum", "Hazırlık", ["Eksik", "Testte", "Hazır"])],
    K_CNT_OPEN, [{ id: "lansman-eksik", label: "Lansman öncesi eksik madde var", field: "durum", op: "eq", value: "Eksik", severity: "warn" }], ["lansman", "yayın"]],
  ["ev-isleri-rutin-paylasimi", "Ev & Ortak Yaşam Görevleri", "kisisel", "module", "board",
    "Haftalık ev düzeni, temizlik ve fatura görevlerini sade sırayla böler.",
    [F.t("kisi", "Sorumlu"), F.s("periyot", "Tekrar", ["Günlük", "Haftalık", "Aylık"]), F.s("durum", "Durum", ["Yapılacak", "Tamamlandı"])],
    K_CNT_OPEN, [], ["ev", "rutin"]],
  ["sabah-rutini-sayaci", "Sabah Rutini Başlangıç Akışı", "kisisel", "module", "cards",
    "Uyanıştan masa başına kadar su, spor, mail özeti ve gün planını sıralar.",
    [F.n("sira", "Adım Sırası"), F.n("dk", "Dakika"), F.s("durum", "Durum", ["Bekliyor", "Tamam"])],
    K_CNT_OPEN, [], ["sabah", "rutin"]],
  ["proje-risk-engel-panosu", "Proje Risk & Engel Takipçisi", "is", "module", "table",
    "Projeyi yavaşlatan engelleri, etki derecesini ve çözüm sahibini izler.",
    [F.t("engel", "Engel"), F.t("cozum_sahibi", "Çözüm Sorumlusu"), F.s("etki", "Etki", ["Kritik", "Orta", "Düşük"])],
    K_CNT_OPEN, [{ id: "engel-kritik", label: "Kritik proje engeli çözülmedi", field: "etki", op: "eq", value: "Kritik", severity: "danger" }], ["risk", "engel"]],
  ["etkinlik-dugun-plan", "Etkinlik & Organizasyon Planı", "hibrit", "module", "table",
    "Mekan, davetli, ikram ve bütçe kalemlerini tek etkinlik çizelgesinde yönetir.",
    [F.t("kalem", "Kalem"), F.c("butce", "Bütçe (₺)"), F.d("tarih", "Termin"), F.s("durum", "Durum", ["Araştırma", "Anlaşıldı", "Ödendi"])],
    K_OPEN_SUM, [], ["etkinlik", "organizasyon"]],
  ["onay-bekleyen-isler", "Yönetici Onay Kuyruğu", "is", "module", "table",
    "Karar ve imza bekleyen işleri tek ekranda toplayıp bekleme süresini azaltır.",
    [F.t("talep_eden", "Talep Eden"), F.s("tur", "Tür", ["Bütçe", "İzin", "Yayın", "Satın Alma"]), F.d("talep_tarihi", "Tarih")],
    K_CNT_OPEN, [], ["onay", "yönetici"]],
]);

// 6. Notlar & Bilgi (14 araç)
const NOT_TOOLS = buildToolsFromCompact("not", [
  ["sesli-hizli-notlar", "Sesli Hızlı Notlar & Fikirler", "hibrit", "module", "cards",
    "Yürürken veya toplantıda söylenen her fikri etiketleyip anında düzenler.",
    [F.t("etiket", "Etiket"), F.t("ozet", "Not İçeriği"), F.d("tarih", "Tarih")],
    K_CNT_OPEN, [], ["sesli not", "hızlı"]],
  ["toplanti-karar-tutanagi", "Toplantı Karar & Aksiyon Defteri", "is", "app", "table",
    "Toplantıda alınan kararları, sorumlu kişiyi ve termin tarihini yapılandırır.",
    [F.t("toplanti", "Toplantı"), F.t("karar", "Alınan Karar"), F.t("sorumlu", "Sorumlu"), F.d("termin", "Termin")],
    K_CNT_OPEN, [{ id: "karar-gecikti", label: "Toplantı aksiyonu gecikti", field: "termin", op: "overdue", value: "", severity: "warn" }], ["toplantı", "karar"]],
  ["ikinci-beyin-para", "İkinci Beyin (PARA) Bilgi Arşivi", "hibrit", "module", "board",
    "Bilgiyi Projeler, Alanlar, Kaynaklar ve Arşiv yapısında düzenli saklar.",
    [F.s("para", "PARA Bölümü", ["Projeler", "Alanlar", "Kaynaklar", "Arşiv"]), F.t("etiket", "Konu"), F.t("ozet", "Özet")],
    K_CNT_OPEN, [], ["ikinci beyin", "para"]],
  ["kitap-makale-ozetleri", "Kitap & Makale Özet Defteri", "kisisel", "module", "cards",
    "Okunan kitap ve makalelerden öne çıkan alıntıları ve puanları saklar.",
    [F.t("yazar", "Yazar"), F.n("puan", "Puan (1-5)"), F.t("alinti", "Ana Fikir / Alıntı"), F.s("durum", "Durum", ["Okunuyor", "Bitti", "Listede"])],
    K_CNT_OPEN, [], ["kitap", "okuma"]],
  ["fikir-ilham-panosu", "Proje & Ürün Fikir Panosu", "hibrit", "module", "board",
    "Yeni uygulama, iş veya içerik fikirlerini etki puanına göre sıralar.",
    [F.s("tur", "Tür", ["Uygulama", "Oyun", "İş", "İçerik"]), F.n("etki", "Etki (1-10)"), F.s("asama", "Aşama", ["Ham Fikir", "Araştırılıyor", "Geliştiriliyor"])],
    K_CNT_OPEN, [], ["fikir", "inovasyon"]],
  ["yemek-tarifi-katalogu", "Kişisel Yemek Tarifi Defteri", "kisisel", "module", "cards",
    "Favori tarifleri hazırlık süresi, malzeme listesi ve püf noktasıyla saklar.",
    [F.t("mutfak", "Kategori"), F.n("sure_dk", "Süre (dk)"), F.t("malzeme", "Malzemeler")],
    K_CNT_OPEN, [], ["yemek", "tarif"]],
  ["sukran-gunluk-yansima", "Günlük Şükran & Yansıma", "kisisel", "module", "cards",
    "Günün iyi geçen 3 anını ve öğrenilen dersi kısa cümlelerle kaydeder.",
    [F.t("iyi_an", "Günün Güzelliği"), F.t("ders", "Öğrenilen"), F.d("tarih", "Tarih")],
    K_CNT_OPEN, [], ["günlük", "şükran"]],
  ["arastirma-kaynak-kasasi", "Web Araştırma & Kaynak Kasası", "hibrit", "module", "table",
    "Asistanın web araştırmasından getirdiği linkleri, özetleri ve notları saklar.",
    [F.t("konu", "Konu"), F.t("kaynak", "Kaynak / URL"), F.t("bulgu", "Önemli Bulgu")],
    K_CNT_OPEN, [], ["araştırma", "kaynak"]],
  ["marka-prompt-kutuphanesi", "AI Prompt & Şablon Koleksiyonu", "hibrit", "module", "cards",
    "En iyi sonuç veren görsel, kod ve metin istemlerini tekrar kullanım için arşivler.",
    [F.t("kullanim", "Kullanım Alanı"), F.t("sablon", "İstem Şablonu"), F.n("puan", "Verim (1-10)")],
    K_CNT_OPEN, [], ["prompt", "ai"]],
  ["hukuk-resmi-evrak-notu", "Resmi Evrak & Belge Özeti", "is", "module", "table",
    "Önemli belgelerin geçerlilik tarihlerini, numaralarını ve özet maddelerini tutar.",
    [F.t("kurum", "Kurum / Tür"), F.t("belge_no", "Belge No"), F.d("gecerlilik", "Son Geçerlilik")],
    K_CNT_OPEN, [{ id: "evrak-vade", label: "Belge geçerlilik tarihi doldu", field: "gecerlilik", op: "overdue", value: "", severity: "danger" }], ["evrak", "belge"]],
  ["film-dizi-izleme", "Film, Dizi & Podcast Listesi", "kisisel", "module", "cards",
    "Önerilen film, dizi ve podcast bölümlerini platform ve puanla listeler.",
    [F.s("tur", "Tür", ["Film", "Dizi", "Podcast", "Belgesel"]), F.t("platform", "Platform"), F.n("puan", "Puan (1-10)")],
    K_CNT_OPEN, [], ["film", "podcast"]],
  ["gezi-mekan-rehberi", "Kafe, Restoran & Gezi Rehberi", "kisisel", "module", "cards",
    "Beğenilen veya gidilecek şehir/mekan önerilerini semt ve notla saklar.",
    [F.t("sehir", "Şehir / Semt"), F.s("tur", "Tür", ["Kafe", "Restoran", "Müze", "Doğa"]), F.n("puan", "Puan (1-5)")],
    K_CNT_OPEN, [], ["gezi", "mekan"]],
  ["musteri-gorusme-sozlugu", "Sektör Terimleri & SSS Bankası", "is", "module", "cards",
    "Ekibin sık sorulan sorulara vereceği standart, net yanıtları toplar.",
    [F.t("konu", "Konu"), F.t("cevap", "Standart Yanıt"), F.t("guncelleyen", "Hazırlayan")],
    K_CNT_OPEN, [], ["sss", "bilgi bankası"]],
  ["sifre-olmayan-hesap-envanteri", "Dijital Hesap & Domain Envanteri", "hibrit", "module", "table",
    "Şifre yazmadan hangi alan adı ve aboneliğin hangi e-postada olduğunu izler.",
    [F.t("hizmet", "Hizmet / Domain"), F.t("hesap_ozeti", "Kayıtlı Hesap"), F.d("yenileme", "Yenileme")],
    K_CNT_OPEN, [{ id: "domain-yenile", label: "Alan adı / hesap yenileme tarihi yakın", field: "yenileme", op: "overdue", value: "", severity: "warn" }], ["domain", "envanter"]],
]);

// 7. İletişim & İçerik (14 araç)
const ILETISIM_TOOLS = buildToolsFromCompact("iletisim", [
  ["oncelikli-posta-aksiyon", "Öncelikli E-Posta Aksiyonları", "is", "module", "table",
    "Bağlı gelen kutusundan çıkan acil mailleri yanıt ve terminle eşleştirir.",
    [F.t("gonderen", "Gönderen"), F.s("oncelik", "Öncelik", ["Acil", "Normal", "Bilgi"]), F.t("aksiyon", "Sonraki Adım"), F.d("termin", "Termin")],
    K_CNT_OPEN, [{ id: "mail-acil", label: "Yanıt bekleyen acil e-posta", field: "oncelik", op: "eq", value: "Acil", severity: "danger" }], ["posta", "gmail"]],
  ["sosyal-medya-takvimi", "Sosyal Medya İçerik Takvimi", "is", "app", "board",
    "Instagram, LinkedIn, YouTube ve X paylaşımlarını fikir aşamasından yayına taşır.",
    [F.s("platform", "Platform", ["Instagram", "LinkedIn", "YouTube", "X"]), F.d("yayin_tarihi", "Yayın Tarihi"), F.s("asama", "Aşama", ["Fikir", "Tasarım", "Onayda", "Yayında"])],
    K_CNT_OPEN, [], ["sosyal medya", "içerik"]],
  ["musteri-geri-donus-takibi", "Cevap Bekleyen Görüşmeler", "is", "module", "table",
    "WhatsApp, telefon veya e-posta üzerinden dönüş beklenen kişileri unutturmaz.",
    [F.t("kisi", "Kişi / Firma"), F.s("kanal", "Kanal", ["Telefon", "WhatsApp", "E-Posta"]), F.d("son_tarih", "Dönüş Tarihi")],
    K_CNT_OPEN, [{ id: "donus-gecikti", label: "Geri dönüş tarihi geçmiş kişi", field: "son_tarih", op: "overdue", value: "", severity: "warn" }], ["iletişim", "takip"]],
  ["mesaj-sablon-bankasi", "Hazır E-Posta & Mesaj Şablonları", "is", "module", "cards",
    "Teklif sunumu, teşekkür, hatırlatma ve destek mesajı kalıplarını hazır tutar.",
    [F.s("senaryo", "Senaryo", ["İlk Tanışma", "Teklif", "Hatırlatma", "Teşekkür"]), F.t("metin", "Şablon Metni")],
    K_CNT_OPEN, [], ["şablon", "mesaj"]],
  ["is-agi-network-defteri", "Kişi & İş Ağı (Network) Defteri", "hibrit", "module", "cards",
    "Tanışılan sektör kişilerini, ortak konuları ve yeniden iletişim tarihini tutar.",
    [F.t("kurum", "Kurum / Rol"), F.t("konu", "Tanışma Konusu"), F.d("hatirlat", "Tekrar İletişim")],
    K_CNT_OPEN, [], ["network", "kişiler"]],
  ["bulten-kampanya-plan", "E-Bülten & Duyuru Planlayıcı", "is", "module", "table",
    "Haftalık müşteri bülteni başlıklarını, hedef kitleyi ve açılma hedeflerini yönetir.",
    [F.t("konu", "Konu Başlığı"), F.t("kitle", "Hedef Kitle"), F.d("tarih", "Tarih"), F.n("acilma_pct", "Açılma (%)")],
    K_CNT_OPEN, [], ["bülten", "pazarlama"]],
  ["video-podcast-senaryo", "Video / Reels / Podcast Akışı", "hibrit", "module", "board",
    "Kısa video veya podcast bölümlerini senaryo, çekim ve kurgu aşamalarıyla yönetir.",
    [F.t("konsept", "Kanca / Konu"), F.n("sure_sn", "Hedef Süre (sn)"), F.s("asama", "Aşama", ["Senaryo", "Çekim", "Kurgu", "Yayınlandı"])],
    K_CNT_OPEN, [], ["video", "reels"]],
  ["basin-influencer-listesi", "Basın & İçerik Üretici İletişimi", "is", "module", "table",
    "İş birliği yapılacak içerik üreticileri ve editör görüşmelerini izler.",
    [F.t("hesap", "İsim / Hesap"), F.t("platform", "Platform"), F.c("butce", "Bütçe (₺)"), F.s("durum", "Durum", ["Listede", "İletişimde", "Anlaşıldı"])],
    K_OPEN_SUM, [], ["influencer", "pr"]],
  ["dogum-gunu-kutlama", "Özel Gün & Doğum Günü Hatırlatıcı", "kisisel", "module", "table",
    "Aile, arkadaş ve önemli müşterilerin doğum günü ve yıldönümlerini kaçırmaz.",
    [F.t("kisi", "Kişi"), F.d("tarih", "Tarih"), F.t("hediye", "Hediye / Not Fikri")],
    K_CNT_OPEN, [], ["özel gün", "hediye"]],
  ["toplanti-davet-ajandasi", "Sunum & Konuşma Hazırlık Kartı", "is", "module", "cards",
    "Önemli sunumlar öncesi ana mesajları, demo sırasını ve soru hazırlığını toplar.",
    [F.t("sunum", "Etkinlik / Müşteri"), F.d("tarih", "Tarih"), F.t("ana_mesaj", "Ana Mesaj")],
    K_CNT_OPEN, [], ["sunum", "konuşma"]],
  ["ekip-duyuru-panosu", "İç İletişim & Duyuru Panosu", "is", "module", "cards",
    "Ekip içi haftalık duyuruları ve okundu onaylarını tek yerde toplar.",
    [F.t("birim", "Hedef Birim"), F.d("tarih", "Tarih"), F.s("onem", "Önem", ["Kritik", "Bilgi"])],
    K_CNT_OPEN, [], ["duyuru", "ekip"]],
  ["referans-yorum-kasasi", "Müşteri Yorumu & Referans Kasası", "is", "module", "cards",
    "Web sitesinde veya sunumlarda kullanılacak mutlu müşteri alıntılarını saklar.",
    [F.t("musteri", "Müşteri / Firma"), F.t("alinti", "Yorum Metni"), F.n("puan", "Puan (1-5)")],
    K_CNT_OPEN, [], ["referans", "yorum"]],
  ["dil-ceviri-ifade-notu", "Çok Dilli İş Yazışma Kalıpları", "is", "module", "cards",
    "Türkçe-İngilizce profesyonel e-posta ve teklif cümlelerini kategoriler.",
    [F.t("turkce", "Türkçe Anlam"), F.t("ingilizce", "İngilizce Karşılık"), F.t("baglam", "Bağlam")],
    K_CNT_OPEN, [], ["ingilizce", "yazışma"]],
  ["link-qr-vitrin-sayfasi", "Kişisel İletişim & Bio Link Sayfası", "hibrit", "site", "cards",
    "Sosyal medya, WhatsApp ve randevu bağlantılarını şık bir mobil kartvizitte toplar.",
    [F.t("buton_adi", "Bağlantı Başlığı"), F.t("hedef", "Bağlantı / Kanal"), F.s("gorunur", "Durum", ["Aktif", "Gizli"])],
    K_CNT_OPEN, [], ["bio", "kartvizit", "web"]],
]);

// 8. Kişisel Finans (12 araç)
const FINANS_TOOLS = buildToolsFromCompact("finans", [
  ["aylik-butce-kalkani", "Aylık Bütçe & Harcama Limiti", "kisisel", "app", "table",
    "Günlük kişisel harcamaları kategorilere ayırır; bütçe limiti aşılırsa uyarır.",
    [F.s("kategori", "Kategori", ["Market", "Yemek", "Ulaşım", "Fatura", "Keyif"]), F.c("tutar", "Tutar (₺)"), F.d("tarih", "Tarih")],
    K_CNT_SUM, [{ id: "tek-harcama-sinir", label: "Tek kalemde 5.000 ₺ harcama sınırı aşıldı", field: "tutar", op: "gt", value: 5000, severity: "warn" }], ["bütçe", "harcama"]],
  ["abonelik-avcisi", "Abonelik & Dijital Üyelik Takibi", "kisisel", "module", "table",
    "Streaming, bulut ve yazılım aboneliklerinin yenileme tarihini ve maliyetini gösterir.",
    [F.t("servis", "Servis"), F.c("aylik", "Aylık (₺)"), F.d("yenileme", "Çekim Günü"), F.s("karar", "Karar", ["Kullanıyorum", "İptal Et"])],
    K_OPEN_SUM, [{ id: "abone-iptal", label: "İptal edilecek abonelik var", field: "karar", op: "eq", value: "İptal Et", severity: "warn" }], ["abonelik", "tasarruf"]],
  ["kredi-karti-taksit", "Kredi Kartı & Taksit Çizelgesi", "kisisel", "module", "table",
    "Aktif taksitleri, kalan ay sayısını ve aylık kart yükünü netleştirir.",
    [F.t("kart", "Kart"), F.c("taksit", "Aylık Taksit (₺)"), F.n("kalan_ay", "Kalan Ay"), F.d("ekstre", "Son Ödeme")],
    K_OPEN_SUM, [{ id: "kart-gec", label: "Son ödeme tarihi geçen kart", field: "ekstre", op: "overdue", value: "", severity: "danger" }], ["kredi kartı", "taksit"]],
  ["ev-faturalari-aidat", "Ev Faturaları & Aidat Takibi", "kisisel", "module", "table",
    "Elektrik, su, doğalgaz, internet ve site aidatı ödemelerini vadesiyle izler.",
    [F.s("tur", "Fatura", ["Elektrik", "Su", "Doğalgaz", "İnternet", "Aidat"]), F.c("tutar", "Tutar (₺)"), F.d("son_odeme", "Son Ödeme")],
    K_OPEN_SUM, [{ id: "fatura-vade", label: "Son ödeme tarihi geçmiş fatura", field: "son_odeme", op: "overdue", value: "", severity: "danger" }], ["fatura", "aidat"]],
  ["birikim-kumbarasi", "Hedef Birikim Kumbarası", "kisisel", "app", "cards",
    "Acil fon, tatil veya yeni cihaz hedeflerine yapılan düzenli birikimleri izler.",
    [F.t("hedef", "Hedef Adı"), F.c("biriken", "Eklenen (₺)"), F.c("hedef_tutar", "Hedef Tutar (₺)"), F.d("tarih", "Tarih")],
    K_CNT_SUM, [], ["birikim", "tasarruf"]],
  ["borc-alacak-defteri", "Kişisel Borç & Alacak Defteri", "kisisel", "module", "table",
    "Arkadaş veya aile arası borç/alacak kayıtlarını unutturmadan takip eder.",
    [F.t("kisi", "Kişi"), F.s("yon", "Tür", ["Alacak", "Borç"]), F.c("tutar", "Tutar (₺)"), F.d("tarih", "Söz Tarihi")],
    K_OPEN_SUM, [{ id: "borc-gec", label: "Tarihi geçen borç/alacak", field: "tarih", op: "overdue", value: "", severity: "warn" }], ["borç", "alacak"]],
  ["yatirim-portfoy-notu", "Yatırım & Varlık Dağılım Notu", "kisisel", "module", "table",
    "Altın, döviz, fon ve hisse hedeflerinin dağılım notunu ve giriş fiyatını saklar.",
    [F.t("varlik", "Varlık"), F.n("miktar", "Adet / Gram"), F.c("maliyet", "Toplam Maliyet (₺)"), F.d("tarih", "Tarih")],
    K_CNT_SUM, [], ["yatırım", "portföy"]],
  ["arac-yakit-tuketimi", "Yakıt & Şarj Maliyeti Hesabı", "kisisel", "module", "table",
    "Araç yakıt/elektrik dolumlarını km başına maliyetle kaydeder.",
    [F.n("km", "Kilometre"), F.c("tutar", "Tutar (₺)"), F.n("litre", "Litre / kWh"), F.d("tarih", "Tarih")],
    K_CNT_SUM, [], ["yakıt", "araç"]],
  ["market-fiyat-kiyas", "Market & Ürün Fiyat Kıyaslama", "kisisel", "module", "table",
    "Sık alınan ürünlerin farklı marketlerdeki birim fiyatlarını karşılaştırır.",
    [F.t("market", "Market"), F.c("fiyat", "Fiyat (₺)"), F.t("birim", "Birim / Gramaj"), F.d("tarih", "Tarih")],
    K_CNT_OPEN, [], ["market", "fiyat"]],
  ["vergi-beyan-takvimi", "Vergi, MTV & Beyan Takvimi", "hibrit", "module", "table",
    "MTV, emlak vergisi, KDV ve gelir vergisi dönemlerini tarih sırasıyla hatırlatır.",
    [F.t("vergi", "Vergi Türü"), F.c("tutar", "Tahmini Tutar (₺)"), F.d("son_gun", "Son Gün")],
    K_OPEN_SUM, [{ id: "vergi-gec", label: "Son günü geçen vergi kaydı", field: "son_gun", op: "overdue", value: "", severity: "danger" }], ["vergi", "mtv"]],
  ["gelir-ek-kazanc", "Ek Gelir & Freelance Kazançlar", "kisisel", "module", "table",
    "Ek iş, danışmanlık veya telif gelirlerini aylık bazda takip eder.",
    [F.t("kaynak", "Kaynak"), F.c("tutar", "Kazanç (₺)"), F.d("tarih", "Tarih"), F.s("durum", "Tahsilat", ["Bekliyor", "Yattı"])],
    K_OPEN_SUM, [], ["freelance", "gelir"]],
  ["ortak-harcama-bolusturme", "Grup & Ev Arkadaşı Masraf Bölüşme", "kisisel", "module", "table",
    "Tatil veya ev ortak masraflarını kimin ödediğini kaydedip dengeyi gösterir.",
    [F.t("odeyen", "Ödeyen"), F.c("tutar", "Tutar (₺)"), F.t("kisiler", "Paylaşanlar"), F.d("tarih", "Tarih")],
    K_CNT_SUM, [], ["ortak masraf", "tatil"]],
]);

// 9. Eğitim, Aile & Ev (12 araç)
const EGITIM_TOOLS = buildToolsFromCompact("egitim", [
  ["sinav-ders-programi", "Sınav & Ders Çalışma Programı", "kisisel", "app", "board",
    "Konu tekrarlarını, soru çözümlerini ve deneme puanlarını sınava kadar planlar.",
    [F.t("ders", "Ders"), F.n("soru", "Çözülen Soru"), F.d("hedef_tarih", "Hedef Tarih"), F.s("durum", "Durum", ["Konu", "Test", "Tekrar", "Tamamlandı"])],
    K_CNT_OPEN, [], ["sınav", "yks", "ders"]],
  ["yabanci-dil-kelime", "Yabancı Dil Kelime & Deyim Kartları", "kisisel", "app", "cards",
    "Yeni öğrenilen kelimeleri örnek cümle ve tekrar seviyesiyle pekiştirir.",
    [F.t("anlam", "Türkçe Anlamı"), F.t("ornek", "Örnek Cümle"), F.s("seviye", "Pekiştirme", ["Yeni", "Tekrar Et", "Öğrendim"])],
    K_CNT_OPEN, [], ["ingilizce", "dil"]],
  ["deneme-net-analizi", "Deneme Sınavı Net & Puan Takibi", "kisisel", "module", "table",
    "Deneme sınavlarındaki doğru, yanlış ve net gelişimini tarihle karşılaştırır.",
    [F.t("yayin", "Sınav / Yayın"), F.n("net", "Toplam Net"), F.n("yanlis", "Yanlış"), F.d("tarih", "Tarih")],
    K_CNT_OPEN, [{ id: "net-uyari", label: "Net sayısı 50 sınırının altında", field: "net", op: "lt", value: 50, severity: "warn" }], ["deneme", "net"]],
  ["ev-market-eksik-listesi", "Ev Market & Eksik Alışveriş Listesi", "kisisel", "module", "cards",
    "Evde biten malzemeleri anında ekler, acil eksikleri ayırır.",
    [F.s("reyon", "Reyon", ["Manav", "Süt/Kahvaltı", "Temizlik", "Kuru Gıda"]), F.n("adet", "Adet"), F.s("durum", "Durum", ["Alınacak", "Sepette", "Alındı"])],
    K_CNT_OPEN, [], ["market", "ev"]],
  ["kiler-dolap-tuketim", "Kiler & Son Kullanma Tarihi", "kisisel", "module", "table",
    "Evdeki gıda ve ürünlerin son kullanma tarihini izleyerek israfı önler.",
    [F.t("yer", "Raf / Dolap"), F.n("adet", "Adet"), F.d("skt", "Son Kullanma")],
    K_CNT_OPEN, [{ id: "skt-gecti", label: "Son kullanma tarihi yaklaşan/geçen ürün", field: "skt", op: "overdue", value: "", severity: "danger" }], ["kiler", "skt"]],
  ["cocuk-okul-odev", "Çocuk Okul, Ödev & Etkinlik", "kisisel", "module", "board",
    "Ödev teslimlerini, veli toplantılarını ve kurs saatlerini tek ekranda toplar.",
    [F.t("ders", "Ders / Kurs"), F.d("tarih", "Tarih"), F.s("durum", "Durum", ["Yapılacak", "Kontrol", "Tamamlandı"])],
    K_CNT_OPEN, [{ id: "odev-gecikti", label: "Teslim tarihi geçen ödev", field: "tarih", op: "overdue", value: "", severity: "warn" }], ["okul", "çocuk"]],
  ["evcil-hayvan-bakim", "Evcil Hayvan Aşı & Mama Takibi", "kisisel", "module", "table",
    "Kedi/köpek aşı tarihlerini, veteriner ziyaretini ve mama stoğunu izler.",
    [F.t("isim", "Dostumuz"), F.t("islem", "Aşı / Bakım"), F.d("tarih", "Tarih"), F.n("mama_gun", "Kalan Mama (gün)")],
    K_CNT_OPEN, [{ id: "mama-az", label: "Mama stoğu 5 günden az kaldı", field: "mama_gun", op: "lte", value: 5, severity: "warn" }], ["kedi", "köpek", "aşı"]],
  ["bitki-sulama-takvimi", "Ev Bitkileri Sulama & Bakım", "kisisel", "module", "cards",
    "Salon ve balkon bitkilerinin sulama ve gübreleme sıklığını takip eder.",
    [F.t("konum", "Konum"), F.n("aralik_gun", "Sulama (gün)"), F.d("sonraki", "Sonraki Sulama")],
    K_CNT_OPEN, [{ id: "sulama-gecikti", label: "Sulama günü gelen bitki var", field: "sonraki", op: "overdue", value: "", severity: "warn" }], ["bitki", "çiçek"]],
  ["kisisel-arac-sigorta", "Araç Muayene, Kasko & Sigorta", "kisisel", "module", "table",
    "TÜVTÜRK muayene, trafik sigortası, kasko ve lastik değişim tarihlerini izler.",
    [F.t("islem", "Muayene / Poliçe"), F.c("tutar", "Tutar (₺)"), F.d("bitis", "Bitiş Tarihi")],
    K_CNT_SUM, [{ id: "muayene-vade", label: "Tarihi geçen araç poliçe/muayene", field: "bitis", op: "overdue", value: "", severity: "danger" }], ["muayene", "kasko"]],
  ["egitim-kurs-sertifika", "Online Kurs & Sertifika İlerleme", "kisisel", "module", "table",
    "İzlenen eğitim serilerinin ders ilerlemesini ve proje notlarını kaydeder.",
    [F.t("platform", "Platform"), F.n("ilerleme", "İlerleme (%)"), F.d("hedef", "Hedef Bitiş")],
    K_CNT_OPEN, [], ["kurs", "sertifika"]],
  ["ev-garanti-fatura-kutusu", "Ev Cihazları Garanti & Fatura", "kisisel", "module", "table",
    "Beyaz eşya ve elektronik cihazların garanti bitiş tarihini ve servis bilgisini saklar.",
    [F.t("marka", "Marka / Model"), F.c("fiyat", "Alış Tutarı (₺)"), F.d("garanti_son", "Garanti Bitiş")],
    K_CNT_SUM, [], ["garanti", "elektronik"]],
  ["pomodoro-akademik-tez", "Tez, Makale & Akademik Kaynakça", "kisisel", "module", "board",
    "Bölüm yazımını, okunan makaleleri ve danışman düzeltmelerini yönetir.",
    [F.t("bolum", "Bölüm / Kaynak"), F.s("durum", "Aşama", ["Okuma", "Taslak", "Düzeltme", "Onaylı"])],
    K_CNT_OPEN, [], ["tez", "akademik"]],
]);

// 10. Oyun Tasarla & Atölye (16 araç — Kendi oyununu tasarlama & oynama)
const OYUN_TOOLS = buildToolsFromCompact("oyun", [
  ["oyun-2d-arcade-kosu", "2D Arcade Koşu Oyunu Tasarımcısı", "hibrit", "game", "board",
    "Engel, hız eğrisi, güçlendirici ve skor kurallarını tasarlayıp Stüdyo'da anında oynanabilir 2D oyun üretir.",
    [F.t("mekanik", "Oyun Mekaniği"), F.n("hiz", "Başlangıç Hızı"), F.s("tema", "Görsel Stil", ["Neon Uzay", "Retro Piksel", "Orman Macera", "Siber Şehir"])],
    K_CNT_OPEN, [], ["oyun", "2d", "arcade"]],
  ["oyun-quiz-yarisma", "Bilgi Yarışması (Quiz) Tasarımcısı", "hibrit", "game", "table",
    "Kategorili sorular, süre sınırı ve joker kuralları ekleyerek canlı Quiz oyunu oluşturur.",
    [F.t("soru", "Soru"), F.t("dogru_cevap", "Doğru Cevap"), F.n("puan", "Puan"), F.s("zorluk", "Zorluk", ["Kolay", "Orta", "Zor"])],
    K_CNT_OPEN, [], ["quiz", "bilgi yarışması"]],
  ["oyun-kelime-bulmaca", "Türkçe Kelime & Anagram Oyunu", "kisisel", "game", "table",
    "Kendi kelime listenden veya sektör terimlerinden günlük tahmin/bulmaca oyunu üretir.",
    [F.t("kelime", "Hedef Kelime"), F.t("ipucu", "İpucu"), F.s("seviye", "Seviye", ["Başlangıç", "Orta", "Usta"])],
    K_CNT_OPEN, [], ["kelime", "bulmaca"]],
  ["oyun-hafiza-kart", "Hafıza & Eşleştirme Kart Oyunu", "kisisel", "game", "cards",
    "Özel simge veya kelime çiftleriyle süreli hafıza kart oyunu tasarlar.",
    [F.t("kart_cifti", "Kart Çifti / Tema"), F.n("kart_sayisi", "Kart Adedi"), F.n("sure_sn", "Hedef Süre (sn)")],
    K_CNT_OPEN, [], ["hafıza", "kart"]],
  ["oyun-kule-savunma", "Kule Savunma (Tower Defense) Planı", "kisisel", "game", "table",
    "Kule türleri, dalga zorlukları ve altın ekonomisini dengeleyip HTML5 oyununa dönüştürür.",
    [F.t("kule", "Kule / Dalga Adı"), F.n("maliyet", "Altın Maliyeti"), F.n("hasar", "Hasar"), F.s("durum", "Denge", ["Testte", "Dengeli", "Güçlü"])],
    K_CNT_OPEN, [{ id: "oyun-op", label: "Hasar 500 üstü: oyun dengesi kontrolü", field: "hasar", op: "gt", value: 500, severity: "warn" }], ["tower defense", "strateji"]],
  ["oyun-tycoon-isletme", "İşletme / Kafe Tycoon Oyunu", "hibrit", "game", "board",
    "Müşteri akışı, yükseltme seviyeleri ve sanal kasa dengesiyle işletme simülasyonu kurar.",
    [F.t("birim", "İstasyon / Yükseltme"), F.n("maliyet", "Fiyat"), F.n("gelir", "Saniye Geliri"), F.s("asama", "Seviye", ["Seviye 1", "Seviye 2", "Seviye 3"])],
    K_CNT_OPEN, [], ["tycoon", "simülasyon"]],
  ["oyun-hikaye-secim", "İnteraktif Hikâye & Seçim Oyunu", "kisisel", "game", "board",
    "Dallanan sahneler, karakter kararları ve birden fazla sonla metin/görsel macera oluşturur.",
    [F.t("sahne", "Sahne Başlığı"), F.t("secenekler", "Kararlar"), F.s("son", "Tür", ["Başlangıç", "Düğüm", "İyi Son", "Gizli Son"])],
    K_CNT_OPEN, [], ["hikaye", "macera"]],
  ["oyun-rpg-karakter-gorev", "RPG Karakter, Eşya & Görev Defteri", "kisisel", "game", "table",
    "RPG dünyası karakter sınıflarını, nadir eşyaları ve XP ödüllerini dengeler.",
    [F.t("oge", "Karakter / Görev"), F.n("xp", "XP Ödülü"), F.n("seviye", "Seviye"), F.s("nadirlik", "Nadirlik", ["Normal", "Nadir", "Destansı"])],
    K_CNT_OPEN, [], ["rpg", "karakter"]],
  ["oyun-uzay-nisanci", "Retro Uzay Nişancı (Space Shooter)", "kisisel", "game", "cards",
    "Gemi hızı, mermi paterni ve boss dalgalarını ayarlayıp akıcı Canvas oyunu üretir.",
    [F.t("dalga", "Dalga / Boss"), F.n("can", "Can Puanı"), F.n("hiz", "Hız")],
    K_CNT_OPEN, [], ["uzay", "shooter"]],
  ["oyun-bulmaca-2048-sayisal", "Sayı & Mantık Bulmaca Tasarımı", "kisisel", "game", "cards",
    "Tahta boyutu, birleştirme kuralı ve kombo çarpanlarıyla rahatlatıcı mantık oyunu üretir.",
    [F.t("kural", "Tahta / Kural"), F.n("izgara", "Izgara (4x4)"), F.n("hedef", "Hedef Puan")],
    K_CNT_OPEN, [], ["mantık", "bulmaca"]],
  ["oyun-masa-skor-sayaci", "Masa & Kutu Oyunu Skor Sayacı", "kisisel", "app", "table",
    "Okey, Monopoly, Catan veya kart oyunlarında arkadaş puanlarını canlı tutar.",
    [F.t("oyuncu", "Oyuncu"), F.n("puan", "Toplam Puan"), F.n("tur", "El / Tur")],
    K_CNT_OPEN, [], ["masa oyunu", "skor"]],
  ["oyun-gdd-tasarim-belgesi", "Oyun Tasarım Belgesi (GDD) & Seviye", "hibrit", "module", "board",
    "Oyunun ana döngüsünü, kazanma/kaybetme koşullarını ve bölüm akışını planlar.",
    [F.t("bolum", "Bölüm / Sistem"), F.t("amac", "Oyuncu Amacı"), F.s("durum", "Durum", ["Taslak", "Prototip", "Test", "Hazır"])],
    K_CNT_OPEN, [], ["gdd", "seviye"]],
  ["oyun-cark-odul-kampanya", "Markalı Çark & Şans Oyunu", "is", "game", "table",
    "Web siten veya mağazan için kupon ve ödül oranları ayarlı çark oyunu üretir.",
    [F.t("odul", "Ödül / İndirim"), F.n("olasilik", "Ağırlık (%)"), F.n("stok", "Kalan Adet")],
    K_CNT_OPEN, [{ id: "odul-bitti", label: "Ödül stoğu 5 adedin altında", field: "stok", op: "lte", value: 5, severity: "warn" }], ["çark", "kampanya", "pazarlama"]],
  ["oyun-cocuk-egitici-matematik", "Eğitici Çocuk Matematik Oyunu", "kisisel", "game", "cards",
    "Toplama, çarpma ve hızlı zihin egzersizlerini ödüllü mini oyuna çevirir.",
    [F.t("konu", "İşlem / Konu"), F.n("seviye", "Sınıf Düzeyi"), F.n("sure", "Süre (sn)")],
    K_CNT_OPEN, [], ["eğitici", "çocuk", "matematik"]],
  ["oyun-refleks-ritim", "Refleks & Ritim Dokunma Oyunu", "kisisel", "game", "cards",
    "Tempo hızı artan hedeflere tam zamanında dokunma ve kombo oyunu üretir.",
    [F.t("seviye", "Tempo / Seviye"), F.n("bpm", "Tempo (BPM)"), F.n("hedef_kombo", "Hedef Kombo")],
    K_CNT_OPEN, [], ["ritim", "refleks"]],
  ["oyun-esports-turnuva-fikstur", "Turnuva Fikstür & Sıralama Tablosu", "hibrit", "app", "table",
    "Takım veya bireysel oyun turnuvalarının eşleşmelerini, galibiyetlerini ve puanlarını yönetir.",
    [F.t("takim", "Takım / Oyuncu"), F.n("galibiyet", "Galibiyet"), F.n("puan", "Puan"), F.s("tur", "Tur", ["Eleme", "Çeyrek", "Yarı", "Final"])],
    K_CNT_OPEN, [], ["turnuva", "fikstür"]],
]);

export const READY_TOOLS_CATALOG = Object.freeze([
  ...SAGLIK_TOOLS,
  ...SPOR_TOOLS,
  ...IS_TOOLS,
  ...CRM_TOOLS,
  ...GOREV_TOOLS,
  ...NOT_TOOLS,
  ...ILETISIM_TOOLS,
  ...FINANS_TOOLS,
  ...EGITIM_TOOLS,
  ...OYUN_TOOLS,
]);

const TOOL_BY_ID = new Map(READY_TOOLS_CATALOG.map((t) => [t.id, t]));

export function normalizeModuleRules(rawRules) {
  if (!Array.isArray(rawRules)) return [];
  const out = [];
  const seen = new Set();
  for (let i = 0; i < rawRules.length && out.length < 10; i++) {
    const r = rawRules[i];
    if (!r || typeof r !== "object") continue;
    const op = VALID_RULE_OPS.has(r.op) ? r.op : "lte";
    const field = slugKey(r.field || "amount");
    const label = clip(r.label || `${field} sınır kuralı`, 80);
    if (!label) continue;
    const id = clip(r.id || `rule_${i + 1}_${field}`, 40).replace(/\s+/g, "_");
    if (seen.has(id)) continue;
    seen.add(id);
    const severity = VALID_SEVERITIES.has(r.severity) ? r.severity : (op === "overdue" || op === "lte" || op === "lt" ? "danger" : "warn");
    let value = "";
    if (op !== "overdue") {
      if (typeof r.value === "number" && Number.isFinite(r.value)) value = r.value;
      else {
        const sVal = clip(r.value ?? "", 60);
        const num = toNum(sVal);
        value = ["lt", "lte", "gt", "gte"].includes(op) && Number.isFinite(num) ? num : sVal;
      }
    }
    out.push({ id, label, field, op, value, severity });
  }
  return out;
}

function extractRecordFieldValue(rec, field) {
  const f = slugKey(field);
  const data = rec?.data && typeof rec.data === "object" ? rec.data : {};
  if (f === "status" || f === "durum") {
    if (data[f] !== undefined && data[f] !== "") return data[f];
    return rec?.status || "";
  }
  if (f === "amount" || f === "amount_tl") {
    return (Number(rec?.amountKurus) || 0) / 100;
  }
  if (f === "tutar" || f === "fiyat" || f === "butce" || f === "maliyet") {
    if (data[f] !== undefined && data[f] !== null && String(data[f]).trim() !== "") return data[f];
    if (Number(rec?.amountKurus) > 0) return Number(rec.amountKurus) / 100;
    return "";
  }
  if (data[f] !== undefined) return data[f];
  // Esnek anahtar arama (ornek: stok vs adet)
  if (f === "stok" && data.adet !== undefined) return data.adet;
  if (f === "adet" && data.miktar !== undefined) return data.miktar;
  return "";
}

export function evaluateModuleRules(rules, records = [], nowMs = Date.now()) {
  const cleanRules = normalizeModuleRules(rules);
  if (!cleanRules.length || !Array.isArray(records) || !records.length) {
    return { alerts: [], breachCount: 0, byRecordId: {} };
  }
  const todayStr = new Date(nowMs).toISOString().slice(0, 10);
  const alerts = [];
  const byRecordId = {};

  for (const rule of cleanRules) {
    const matched = [];
    for (const rec of records) {
      if (!rec || rec.archived) continue;
      const rawVal = extractRecordFieldValue(rec, rule.field);
      const hasVal = rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== "";
      let hit = false;

      if (rule.op === "overdue") {
        if (!isDoneStatus(rec.status) && hasVal) {
          const m = String(rawVal).trim().match(/^(\d{4}-\d{2}-\d{2})/);
          if (m && m[1] < todayStr) hit = true;
        }
      } else if (rule.op === "lt" || rule.op === "lte" || rule.op === "gt" || rule.op === "gte") {
        if (hasVal) {
          const lv = toNum(rawVal);
          const rv = toNum(rule.value);
          if (Number.isFinite(lv) && Number.isFinite(rv)) {
            if (rule.op === "lt") hit = lv < rv;
            else if (rule.op === "lte") hit = lv <= rv;
            else if (rule.op === "gt") hit = lv > rv;
            else hit = lv >= rv;
          }
        }
      } else if (rule.op === "eq") {
        if (hasVal) hit = normTr(rawVal) === normTr(rule.value);
      } else if (rule.op === "neq") {
        if (hasVal) hit = normTr(rawVal) !== normTr(rule.value);
      }

      if (hit) {
        matched.push(rec);
        if (!byRecordId[rec.id]) byRecordId[rec.id] = [];
        byRecordId[rec.id].push({ ruleId: rule.id, label: rule.label, severity: rule.severity });
      }
    }
    if (matched.length > 0) {
      alerts.push({
        ruleId: rule.id,
        label: rule.label,
        severity: rule.severity,
        count: matched.length,
        recordIds: matched.map((r) => r.id),
        sampleTitle: clip(matched[0].title, 80),
      });
    }
  }

  return {
    alerts,
    breachCount: Object.keys(byRecordId).length,
    byRecordId,
  };
}

export function parseNaturalRule(text, fields = []) {
  const s = String(text || "").trim();
  const low = normTr(s);
  if (!low || low.length < 4) return null;

  const list = Array.isArray(fields) ? fields : [];
  const findFieldByType = (t) => list.find((f) => f.type === t)?.key || "";
  const findFieldByHint = (re) => list.find((f) => re.test(normTr(`${f.key} ${f.label}`)))?.key || "";

  // 1) Gecikme / termin / son tarih kurali
  if (/(termin|son\s*tarih|vade|teslim|tarih).*(gec|gecerse|dol|asarsa|gecik)|(gecikme|vade)\s*(uyar|kural)/i.test(low)) {
    const field = findFieldByHint(/termin|vade|teslim|tarih|bitis/) || findFieldByType("date") || "termin";
    return {
      id: `rule_overdue_${field}`,
      label: clip("Tarihi geçen açık kayıtları uyar", 80),
      field,
      op: "overdue",
      value: "",
      severity: "danger",
    };
  }

  // 2) Sayisal esik (altina duserse / ustune cikarsa / asarsa)
  const numMatch = s.match(/(\d{1,3}(?:[.\s]\d{3})+|\d+(?:,\d{1,2})?)/);
  if (numMatch) {
    const val = toNum(numMatch[1]);
    if (Number.isFinite(val)) {
      const isLower = /(altin|altina|dus|az\s*kal|asagi|kucuk|eksik)/.test(low);
      const isUpper = /(ustun|ustune|cik|asarsa|asim|fazla|buyuk|limit|sinir)/.test(low);
      if (isLower || isUpper) {
        const op = isLower ? "lte" : "gte";
        const isMoney = /(tutar|fiyat|harcama|butce|tl|lira|₺|gider|maliyet|limit)/.test(low);
        const field = isMoney
          ? (findFieldByType("currency") || findFieldByHint(/tutar|fiyat|butce|maliyet/) || "tutar")
          : (findFieldByHint(/adet|miktar|stok|puan|say|sure|saat|nabiz|seker/) || findFieldByType("number") || "adet");
        const fieldLabel = list.find((f) => f.key === field)?.label || field;
        const label = clip(
          isLower ? `${fieldLabel} ≤ ${val} sınır uyarısı` : `${fieldLabel} ≥ ${val} limit uyarısı`,
          80
        );
        return {
          id: `rule_${op}_${field}_${String(val).replace(/\W/g, "")}`,
          label,
          field,
          op,
          value: val,
          severity: isLower ? "danger" : "warn",
        };
      }
    }
  }

  // 3) Durum eslesmesi ("durum beklemede olursa uyar", "acil olursa uyar")
  const statusMatch = s.match(/(?:durum[u]?|aşaması|asamasi)\s+["'“]?([A-Za-zÇĞIİÖŞÜçğıöşü0-9\s]{2,24})["'”]?\s*(?:olursa|ise|olunca)/i);
  if (statusMatch) {
    const val = clip(statusMatch[1], 30);
    const field = findFieldByType("status") || "status";
    return {
      id: `rule_eq_${slugKey(val)}`,
      label: clip(`Durum “${val}” olduğunda uyar`, 80),
      field,
      op: "eq",
      value: val,
      severity: "warn",
    };
  }

  return null;
}

const GENERIC_QUERY_WORDS = new Set([
  "takibi", "takip", "listesi", "defteri", "panosu", "plani", "sayaci",
  "araci", "modulu", "uygulamasi", "yonetimi", "programi", "sistemi",
  "kur", "olustur", "ekle", "yap"
]);

export function findReadyTool(idOrQuery) {
  const raw = String(idOrQuery || "").trim();
  if (!raw) return null;
  if (TOOL_BY_ID.has(raw)) return TOOL_BY_ID.get(raw);
  const needle = normTr(raw);
  if (!needle || needle.length < 2) return null;

  let best = null;
  let bestScore = 0;
  const words = needle.split(/\s+/).filter((w) => w.length >= 2);
  const hasWord = (str, tokens, w) => tokens.includes(w) || (w.length >= 4 && str.includes(w));

  for (const t of READY_TOOLS_CATALOG) {
    const titleN = normTr(t.title);
    const idN = normTr(t.id);
    const tagsN = normTr(t.tags.join(" "));
    const sumN = normTr(t.summary);
    if (titleN === needle || idN === needle) return t;
    const titleTokens = titleN.split(/\s+/);
    const idTokens = idN.split(/\s+/);
    const tagTokens = tagsN.split(/\s+/);
    const sumTokens = sumN.split(/\s+/);

    let score = 0;
    if (titleN.includes(needle)) score += 16;
    else if (tagsN.includes(needle)) score += 12;
    else if (idN.includes(needle)) score += 10;
    else if (sumN.includes(needle)) score += 5;

    for (const w of words) {
      const mult = GENERIC_QUERY_WORDS.has(w) ? 0.25 : 1;
      if (titleTokens.includes(w)) score += 8 * mult;
      else if (tagTokens.includes(w)) score += 6 * mult;
      else if (idTokens.includes(w)) score += 5 * mult;
      else if (hasWord(titleN, titleTokens, w)) score += 4 * mult;
      else if (hasWord(tagsN, tagTokens, w)) score += 3 * mult;
      else if (hasWord(sumN, sumTokens, w)) score += 1 * mult;
    }
    if (score > bestScore) {
      bestScore = score;
      best = t;
    }
  }
  return bestScore >= 4 ? best : null;
}

export function queryReadyTools({ category = "", scope = "", outputKind = "", q = "", limit = 60, offset = 0 } = {}) {
  const cat = String(category || "").trim();
  const sc = String(scope || "").trim();
  const ok = String(outputKind || "").trim();
  const needle = normTr(q || "");
  const words = needle ? needle.split(/\s+/).filter((w) => w.length >= 2) : [];

  const filtered = READY_TOOLS_CATALOG.filter((t) => {
    if (cat && t.category !== cat) return false;
    if (sc && sc !== "all" && t.scope !== sc) return false;
    if (ok && ok !== "all" && t.outputKind !== ok) return false;
    if (needle) {
      const hay = normTr(`${t.title} ${t.summary} ${t.categoryLabel} ${t.tags.join(" ")}`);
      if (!hay.includes(needle) && !words.every((w) => hay.includes(w))) return false;
    }
    return true;
  });

  const lim = Math.max(1, Math.min(200, Number(limit) || 60));
  const off = Math.max(0, Number(offset) || 0);
  const countsByCat = {};
  for (const t of READY_TOOLS_CATALOG) countsByCat[t.category] = (countsByCat[t.category] || 0) + 1;

  return {
    total: filtered.length,
    totalCatalog: READY_TOOLS_CATALOG.length,
    categories: TOOL_CATEGORIES.map((c) => ({ ...c, count: countsByCat[c.id] || 0 })),
    tools: filtered.slice(off, off + lim),
  };
}

export function registerToolsCatalog({ route, need }) {
  route("GET", "/api/tools-catalog", ({ url }) => {
    const sp = url?.searchParams;
    return queryReadyTools({
      category: sp?.get("category") || "",
      scope: sp?.get("scope") || "",
      outputKind: sp?.get("outputKind") || "",
      q: sp?.get("q") || "",
      limit: sp?.get("limit") || 160,
      offset: sp?.get("offset") || 0,
    });
  });

  route("GET", "/api/tools-catalog/:id", ({ params }) => {
    const tool = TOOL_BY_ID.get(String(params.id || ""));
    need(tool, 404, "Araç katalogda bulunamadı.");
    return { tool };
  });
}
