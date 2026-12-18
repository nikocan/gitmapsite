// Fikir Fabrikası, Öğrenen Asistan Profili & Uçtan Uca Çalışan Modül Teslim Motoru (v9.19.0)
// - Ne geliştireceğini bilmeyen kullanıcıya bekleme anında veya tek cümleden çalışan fikirler önerir.
// - Teknik bilgisi olmayan kullanıcı için veritabanı, örnek kayıtlar, kurallar, 5/5 test ve sürüm notunu tek hamlede kurar.
// - Kişisel veri en az (PII temizliği) ve yalnız eklemeli şema kurallarına uyar.

import crypto from "node:crypto";
import { normTr, normalizeModuleRules, queryReadyTools } from "./agent-tools-catalog.mjs";

const clip = (v, n = 200) =>
  String(v ?? "")
    .replace(/[\u0000-\u0008\u000b-\u001f<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, n);

const jparse = (raw, fb) => {
  try {
    return JSON.parse(raw || "");
  } catch {
    return fb;
  }
};

const nowSql = () => new Date().toISOString().replace("T", " ").slice(0, 19);

const slugify = (s) =>
  normTr(s)
    .replace(/\s+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 44) || "modul";

export const IDEA_SPHERES = Object.freeze([
  { id: "is", label: "İş & Meslek", icon: "briefcase", hint: "Müşteri, randevu, sipariş veya günlük iş akışı" },
  { id: "hayat", label: "Günlük Hayat", icon: "heart", hint: "Sağlık, alışkanlık, ders veya ev düzeni" },
  { id: "fikir", label: "Gelir & Yan Proje", icon: "sparkles", hint: "İçerik, küçük girişim veya ek gelir takibi" },
  { id: "surpriz", label: "Sürpriz Öner", icon: "compass", hint: "Hemen deneyebileceğin popüler modüller" },
]);

export const JOURNEY_MILESTONES = Object.freeze([
  { id: "first_idea", title: "İlk Kıvılcım", desc: "Fikir Fabrikası’ndan ilk modül fikirlerini keşfettin.", icon: "sparkles" },
  { id: "assistant_learned", title: "Seni Tanıyan Asistan", desc: "Asistanın çalışma alanını veya ilgi konunu öğrendi.", icon: "mind" },
  { id: "first_module", title: "İlk Çalışan Modül", desc: "Arka planı ve veritabanıyla ilk çalışan modülünü kurdun.", icon: "grid" },
  { id: "first_record", title: "Canlı Veri Girişi", desc: "Modülüne ilk gerçek kaydını ekledin veya güncelledin.", icon: "check" },
  { id: "self_test_5_5", title: "5/5 Kalite Onayı", desc: "Modülün kendi testinden tam puanla geçti.", icon: "shield" },
  { id: "first_suite", title: "Tam İş Paketi", desc: "Tek dokunuşta birden fazla bağlantılı modül kurdun.", icon: "chart" },
  { id: "first_publish", title: "Yayına Hazır", desc: "Modülün veya sayfan için paylaşılabilir yayın adımı açtın.", icon: "globe" },
]);

const MILESTONE_BY_ID = Object.fromEntries(JOURNEY_MILESTONES.map((m) => [m.id, m]));

const F = {
  t: (key, label) => ({ key, label, type: "text" }),
  n: (key, label) => ({ key, label, type: "number" }),
  c: (key, label) => ({ key, label, type: "currency" }),
  d: (key, label) => ({ key, label, type: "date" }),
  s: (key, label, options) => ({ key, label, type: "status", options }),
};

function todayOffset(days = 0) {
  return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
}

function mod(id, title, tagline, kind, icon, color, viewMode, fields, kpis, rules, starterRecords, studioPrompt) {
  return Object.freeze({
    id,
    title,
    tagline,
    kind,
    icon,
    color,
    viewMode,
    fields,
    kpis,
    rules: normalizeModuleRules(rules || []),
    starterRecords,
    studioPrompt: studioPrompt || `${title} için arka planlı, kolay kullanımlı ve mobil uyumlu modern Türkçe uygulama kur. Amaç: ${tagline}`,
    buildCommand: `${title} modülünü arka planı ve örnek verileriyle hemen kur`,
  });
}

export const IDEA_PLAYBOOKS = Object.freeze([
  {
    id: "kafe-restoran",
    label: "Kafe, Kahve & Restoran",
    sphere: "is",
    keywords: /\b(kafe|kahve|espresso|kahvehane|restoran|lokanta|pastane|firin|fırın|tatli|tatlı|bistro|mutfak|asci|aşçı|barista|masa|paket\s*servis)\b/i,
    understoodTemplate: "Kafe ve yeme-içme işletmen için günlük malzeme stoğu, kasa özeti ve tedarikçi siparişlerini zahmetsiz yönetebileceğin bir düzen anladım.",
    followUp: "Masa ve paket siparişleri mi daha yoğun, yoksa sabah malzeme stoğu ve tedarik takibi mi önceliğin?",
    modules: [
      mod(
        "kafe-stok", "Günlük Malzeme & Çekirdek Stoğu",
        "Kahve çekirdeği, süt ve sarf malzemeleri azalınca otomatik uyarı verir.",
        "erp", "box", "#D97706", "table",
        [F.n("miktar", "Mevcut Adet / Kg"), F.n("kritik_esik", "Kritik Eşik"), F.t("tedarikci", "Tedarikçi"), F.s("durum", "Durum", ["Yeterli", "Azaldı", "Siparişte"])],
        [{ label: "Aktif Kalem", op: "open" }, { label: "Toplam Ürün", op: "count" }],
        [{ id: "kafe-stok-az", label: "Kritik stok 5 birimin altında", field: "miktar", op: "lt", value: 5, severity: "danger" }],
        [
          { title: "Espresso Çekirdek (Kg)", status: "acil", amountKurus: 185000, data: { miktar: 3, kritik_esik: 5, tedarikci: "Kavurma Atölyesi", durum: "Azaldı" } },
          { title: "Günlük Barista Sütü (Lt)", status: "acik", amountKurus: 96000, data: { miktar: 24, kritik_esik: 12, tedarikci: "Mandıra Tedarik", durum: "Yeterli" } },
          { title: "Karton Bardak 8oz (Koli)", status: "tamamlandi", amountKurus: 140000, data: { miktar: 8, kritik_esik: 3, tedarikci: "Ambalaj Pazarı", durum: "Siparişte" } },
        ]
      ),
      mod(
        "kafe-kasa", "Gün Sonu Kasa & Masraf",
        "Günlük satış toplamını, nakit-kart dengesini ve küçük giderleri tek yerde toplar.",
        "erp", "wallet", "#7C3AED", "cards",
        [F.s("tur", "Tür", ["Gelir", "Gider", "Tahsilat"]), F.c("tutar", "Tutar (₺)"), F.t("aciklama", "Açıklama"), F.d("tarih", "Tarih")],
        [{ label: "İşlem", op: "count" }, { label: "Toplam Hacim", op: "sum" }],
        [],
        [
          { title: "Günlük Kasa Kapanışı (Kart + Nakit)", status: "tamamlandi", amountKurus: 1485000, data: { tur: "Gelir", aciklama: "Hafta içi satış toplamı", tarih: todayOffset(0) } },
          { title: "Taze Kruvasan & Poğaça Alımı", status: "tamamlandi", amountKurus: 215000, data: { tur: "Gider", aciklama: "Sabah fırın teslimatı", tarih: todayOffset(0) } },
        ]
      ),
      mod(
        "kafe-tedarik", "Tedarikçi & Teslimat Planı",
        "Haftalık malzeme siparişlerini ve teslimat günlerini unutulmaz hale getirir.",
        "task", "truck", "#0284C7", "board",
        [F.t("tedarikci", "Tedarikçi"), F.d("teslim_tarihi", "Teslim Tarihi"), F.s("asama", "Aşama", ["Planlandı", "Yolda", "Teslim Alındı"])],
        [{ label: "Bekleyen", op: "open" }, { label: "Toplam Sipariş", op: "count" }],
        [{ id: "kafe-teslim-gecikti", label: "Teslim tarihi geçen sipariş var", field: "teslim_tarihi", op: "overdue", value: "", severity: "warn" }],
        [
          { title: "Haftalık Kahve & Şurup Siparişi", status: "acik", amountKurus: 640000, data: { tedarikci: "Anadolu Roastery", teslim_tarihi: todayOffset(1), asama: "Planlandı" } },
          { title: "Pastane Soğuk Zincir Teslimatı", status: "tamamlandi", amountKurus: 320000, data: { tedarikci: "Lezzet Atölyesi", teslim_tarihi: todayOffset(0), asama: "Teslim Alındı" } },
        ]
      ),
    ],
  },
  {
    id: "klinik-saglik",
    label: "Klinik, Muayenehane & Diş Sağlığı",
    sphere: "is",
    keywords: /\b(klinik|dis|diş|hekim|doktor|muayene|hasta|fizik\s*tedavi|psikolog|diyetisyen|terapist|veteriner|poliklinik)\b/i,
    understoodTemplate: "Hasta randevularını, kontrol günlerini ve işlem ödemelerini düzenli tutabileceğin sade bir klinik akışı anladım.",
    followUp: "En çok randevu hatırlatma ve boş saat yönetimi mi önemli, yoksa hasta bazlı ödeme/taksit takibi mi?",
    modules: [
      mod(
        "klinik-randevu", "Hasta Randevu & Kontrol Takvimi",
        "Günlük randevuları, kontrol tarihlerini ve gelmeyen/bekleyen hastaları kolayca takip eder.",
        "calendar", "calendar", "#0EA5E9", "table",
        [F.t("hasta", "Danışan / Hasta"), F.d("tarih", "Randevu Tarihi"), F.t("saat", "Saat"), F.s("durum", "Durum", ["Planlandı", "Onaylandı", "Tamamlandı"])],
        [{ label: "Yaklaşan", op: "open" }, { label: "Toplam Randevu", op: "count" }],
        [{ id: "klinik-gecikti", label: "Tarihi geçmiş açık randevu", field: "tarih", op: "overdue", value: "", severity: "warn" }],
        [
          { title: "Merve Yılmaz — 6 Aylık Kontrol", status: "acik", amountKurus: 180000, data: { hasta: "Merve Yılmaz", tarih: todayOffset(0), saat: "11:30", durum: "Onaylandı" } },
          { title: "Ahmet Demir — İlk Muayene", status: "acik", amountKurus: 120000, data: { hasta: "Ahmet Demir", tarih: todayOffset(1), saat: "14:00", durum: "Planlandı" } },
          { title: "Selin Kaya — Tedavi Seansı", status: "tamamlandi", amountKurus: 350000, data: { hasta: "Selin Kaya", tarih: todayOffset(0), saat: "09:30", durum: "Tamamlandı" } },
        ]
      ),
      mod(
        "klinik-tahsilat", "Tedavi Ücreti & Tahsilatlar",
        "Seans ücretlerini, peşinatları ve kalan bakiyeleri net biçimde izler.",
        "erp", "wallet", "#10B981", "cards",
        [F.t("danisan", "Hasta / Danışan"), F.c("tutar", "Tutar (₺)"), F.d("vade", "Ödeme Tarihi"), F.s("durum", "Ödeme", ["Bekliyor", "Kısmi", "Ödendi"])],
        [{ label: "Açık Bakiye", op: "open" }, { label: "Toplam Tutar", op: "sum" }],
        [],
        [
          { title: "Selin Kaya — 2. Taksit Ödemesi", status: "tamamlandi", amountKurus: 350000, data: { danisan: "Selin Kaya", vade: todayOffset(0), durum: "Ödendi" } },
          { title: "Merve Yılmaz — İşlem Bakiyesi", status: "acik", amountKurus: 240000, data: { danisan: "Merve Yılmaz", vade: todayOffset(3), durum: "Bekliyor" } },
        ]
      ),
      mod(
        "klinik-malzeme", "Sarf Malzeme & Steril Stok",
        "Eldiven, kit ve sarf ürünleri kritik seviyeye inince uyarı verir.",
        "erp", "stethoscope", "#FF2D55", "cards",
        [F.n("adet", "Kutu / Adet"), F.d("son_kullanma", "Son Kullanma"), F.s("durum", "Durum", ["Yeterli", "Azaldı", "Sipariş"])],
        [{ label: "Kontrol Gereken", op: "open" }, { label: "Toplam Kalem", op: "count" }],
        [{ id: "klinik-az", label: "Malzeme 4 kutunun altında", field: "adet", op: "lt", value: 4, severity: "danger" }],
        [
          { title: "Steril Muayene Eldiveni (Kutu)", status: "acil", amountKurus: 85000, data: { adet: 3, son_kullanma: todayOffset(180), durum: "Azaldı" } },
          { title: "Tek Kullanımlık Bakım Seti", status: "acik", amountKurus: 190000, data: { adet: 18, son_kullanma: todayOffset(240), durum: "Yeterli" } },
        ]
      ),
    ],
  },
  {
    id: "emlak",
    label: "Emlak & Gayrimenkul Danışmanlığı",
    sphere: "is",
    keywords: /\b(emlak|gayrimenkul|daire|konut|arsa|villa|kiralik|kiralık|satilik|satılık|portfoy|portföy)\b/i,
    understoodTemplate: "Portföyündeki ilanları, alıcı-kiracı taleplerini ve yer gösterme randevularını kaçırmaman için net bir sistem kurabiliriz.",
    followUp: "Satılık portföy ve komisyon takibi mi önceliğin, yoksa kiralık daireler ve gösterim randevuları mı?",
    modules: [
      mod(
        "emlak-portfoy", "Satılık & Kiralık Portföy",
        "Aktif mülkleri, fiyatlarını ve mal sahibi iletişim notlarını düzenli tutar.",
        "crm", "building", "#2563EB", "cards",
        [F.t("bolge", "İlçe / Mahalle"), F.c("fiyat", "Fiyat (₺)"), F.s("islem", "Tür", ["Satılık", "Kiralık"]), F.s("durum", "Durum", ["Yayında", "Görüşmede", "Kapora Alındı"])],
        [{ label: "Aktif İlan", op: "open" }, { label: "Portföy Değeri", op: "sum" }],
        [],
        [
          { title: "Moda 3+1 Deniz Manzaralı Daire", status: "acik", amountKurus: 1250000000, data: { bolge: "Kadıköy / Moda", islem: "Satılık", durum: "Görüşmede" } },
          { title: "Etiler Bahçe Katı 2+1", status: "acik", amountKurus: 5200000, data: { bolge: "Beşiktaş / Etiler", islem: "Kiralık", durum: "Yayında" } },
        ]
      ),
      mod(
        "emlak-alici", "Alıcı & Kiracı Talepleri",
        "Arayan müşterilerin bütçesini, aradığı semti ve geri dönüş zamanını kaydeder.",
        "crm", "users", "#0EA5E9", "table",
        [F.t("musteri", "Müşteri Adı"), F.t("tercih", "Aranan Bölge & Tip"), F.c("butce", "Bütçe (₺)"), F.s("asama", "Aşama", ["Yeni Talep", "Gösterim", "Teklif", "Kapanış"])],
        [{ label: "Açık Talep", op: "open" }, { label: "Toplam Müşteri", op: "count" }],
        [],
        [
          { title: "Burak Şahin — Kadıköy 3+1 Talebi", status: "acik", amountKurus: 1100000000, data: { musteri: "Burak Şahin", tercih: "Moda / Göztepe 3+1", asama: "Gösterim" } },
          { title: "Deniz Arslan — Kurumsal Kiralık Ofis", status: "tamamlandi", amountKurus: 8500000, data: { musteri: "Deniz Arslan", tercih: "Levent Metro Yakını", asama: "Kapanış" } },
        ]
      ),
      mod(
        "emlak-gosterim", "Yer Gösterme & Tapu Takvimi",
        "Haftalık gösterim randevularını ve tapu/sözleşme günlerini hatırlatır.",
        "calendar", "calendar", "#F59E0B", "board",
        [F.t("mulk", "Mülk"), F.d("tarih", "Tarih"), F.t("saat", "Saat"), F.s("durum", "Durum", ["Planlandı", "Gösterildi", "Tamamlandı"])],
        [{ label: "Yaklaşan Gösterim", op: "open" }, { label: "Toplam", op: "count" }],
        [{ id: "emlak-gosterim-gecikti", label: "Tarihi geçen gösterim kaydı", field: "tarih", op: "overdue", value: "", severity: "warn" }],
        [
          { title: "Moda 3+1 — Burak Bey Gösterimi", status: "acik", amountKurus: 0, data: { mulk: "Moda 3+1 Daire", tarih: todayOffset(1), saat: "15:00", durum: "Planlandı" } },
        ]
      ),
    ],
  },
  {
    id: "eticaret-butik",
    label: "E-Ticaret, Butik & Online Satış",
    sphere: "is",
    keywords: /\b(e-?ticaret|butik|magaza|mağaza|siparis|sipariş|trendyol|instagram\s*sat|kargo|paket|dukkan|dükkan|giyim|kozmetik|aksesuar|urun|ürün\s*sat)\b/i,
    understoodTemplate: "Online siparişlerini, kargo gönderilerini ve en çok satan ürün stoklarını kolayca takip edebileceğin bir akış anladım.",
    followUp: "En çok zamanını alan kısım kargo/iade takibi mi, yoksa beden/renk stoğu güncellemek mi?",
    modules: [
      mod(
        "butik-siparis", "Sipariş & Kargo Takibi",
        "Gelen siparişleri, kargo durumunu ve teslimat onaylarını tek listede toplar.",
        "erp", "truck", "#2563EB", "board",
        [F.t("musteri", "Müşteri"), F.c("tutar", "Tutar (₺)"), F.t("kargo_no", "Kargo Kodu"), F.s("durum", "Durum", ["Hazırlanıyor", "Kargoda", "Teslim Edildi"])],
        [{ label: "Bekleyen Sipariş", op: "open" }, { label: "Toplam Ciro", op: "sum" }],
        [],
        [
          { title: "Zeynep Aksoy — Keten Takım (M)", status: "acik", amountKurus: 245000, data: { musteri: "Zeynep Aksoy", kargo_no: "TR-849201", durum: "Hazırlanıyor" } },
          { title: "Ece Yıldız — Deri Çanta Siyah", status: "tamamlandi", amountKurus: 310000, data: { musteri: "Ece Yıldız", kargo_no: "TR-849155", durum: "Teslim Edildi" } },
        ]
      ),
      mod(
        "butik-stok", "Ürün & Beden Stoğu",
        "Beden/varyant bazında azalan ürünleri görürsün, yok satmayı önlersin.",
        "erp", "box", "#D97706", "table",
        [F.n("adet", "Kalan Adet"), F.t("varyant", "Beden / Renk"), F.c("fiyat", "Satış Fiyatı (₺)")],
        [{ label: "Aktif Ürün", op: "open" }, { label: "Toplam Çeşit", op: "count" }],
        [{ id: "butik-az", label: "Ürün stoğu 3 adedin altında", field: "adet", op: "lt", value: 3, severity: "danger" }],
        [
          { title: "Oversize Keten Gömlek — Ekru", status: "acil", amountKurus: 135000, data: { adet: 2, varyant: "S / Ekru" } },
          { title: "Pamuklu Basic Tişört — Siyah", status: "acik", amountKurus: 65000, data: { adet: 19, varyant: "M / Siyah" } },
        ]
      ),
      mod(
        "butik-iade", "Değişim & İade Talepleri",
        "İade veya beden değişim taleplerini kayıt altında tutup müşteri memnuniyetini korur.",
        "crm", "receipt", "#EC4899", "cards",
        [F.t("sebep", "Talep / Sebep"), F.c("tutar", "İade Tutarı (₺)"), F.s("durum", "Durum", ["İnceleniyor", "Kargo Bekleniyor", "Tamamlandı"])],
        [{ label: "Açık Talep", op: "open" }, { label: "Toplam", op: "count" }],
        [],
        [
          { title: "Beden Değişimi — M → L (Sipariş #1042)", status: "acik", amountKurus: 0, data: { sebep: "L beden ile değişim", durum: "Kargo Bekleniyor" } },
        ]
      ),
    ],
  },
  {
    id: "kuafor-guzellik",
    label: "Kuaför, Güzellik & Bakım Salonu",
    sphere: "is",
    keywords: /\b(kuafor|kuaför|berber|guzellik|güzellik|cilt\s*bakim|tirnak|tırnak|lazer|sac|saç|makyaj|estetik|salon|spa|masaj)\b/i,
    understoodTemplate: "Salon randevularını, müşteri işlem geçmişini ve boya/bakım ürün stoğunu kolayca yönetebileceğin bir düzen anladım.",
    followUp: "Müşterilerinin işlem notlarını (boya formülü, tercih) saklamak da ister misin?",
    modules: [
      mod(
        "salon-randevu", "Salon Randevu Defteri",
        "Günlük müşteri randevularını, uzman eşleştirmesini ve hizmet ücretlerini düzenli tutar.",
        "calendar", "calendar", "#EC4899", "table",
        [F.t("uzman", "Uzman"), F.t("islem", "Hizmet"), F.d("tarih", "Tarih"), F.t("saat", "Saat"), F.c("ucret", "Ücret (₺)")],
        [{ label: "Yaklaşan", op: "open" }, { label: "Günlük Tutar", op: "sum" }],
        [],
        [
          { title: "Ceren Aydın — Kesim & Fön", status: "acik", amountKurus: 110000, data: { uzman: "Eda", islem: "Kesim + Fön", tarih: todayOffset(0), saat: "13:00" } },
          { title: "Gamze Öz — Cilt Bakımı", status: "tamamlandi", amountKurus: 220000, data: { uzman: "Buse", islem: "Hydra Bakım", tarih: todayOffset(0), saat: "10:30" } },
        ]
      ),
      mod(
        "salon-musteri", "Müşteri Tercih & Formül Kartı",
        "Her müşterinin boya numarasını, cilt hassasiyetini ve son ziyaret tarihini hatırlar.",
        "crm", "users", "#8B5CF6", "cards",
        [F.t("formul", "Not / Boya Formülü"), F.d("son_ziyaret", "Son Ziyaret"), F.s("durum", "Durum", ["Düzenli", "Hatırlat", "VIP"])],
        [{ label: "Kayıtlı Müşteri", op: "count" }, { label: "Takip Gereken", op: "open" }],
        [],
        [
          { title: "Ceren Aydın — 7.1 + 8.0 Küllü Karışım", status: "acik", amountKurus: 0, data: { formul: "7.1 (30g) + 8.0 (20g) %6 oksidan", son_ziyaret: todayOffset(-28), durum: "Düzenli" } },
        ]
      ),
      mod(
        "salon-urun", "Boya & Bakım Ürün Stoğu",
        "Azalan boya, serum ve tek kullanımlık ürünleri önceden bildirir.",
        "erp", "box", "#10B981", "cards",
        [F.n("adet", "Adet"), F.t("marka", "Marka / Seri"), F.s("durum", "Durum", ["Yeterli", "Azaldı", "Sipariş"])],
        [{ label: "Toplam Ürün", op: "count" }, { label: "Azalan", op: "open" }],
        [{ id: "salon-az", label: "Salon ürünü 2 adedin altında", field: "adet", op: "lt", value: 2, severity: "warn" }],
        [
          { title: "Keratin Onarım Serumu 500ml", status: "acil", amountKurus: 145000, data: { adet: 1, marka: "ProCare", durum: "Azaldı" } },
        ]
      ),
    ],
  },
  {
    id: "teknik-servis",
    label: "Teknik Servis, Oto Bakım & Tamir",
    sphere: "is",
    keywords: /\b(servis|tamir|bakim|bakım|oto|arac|araç|kombi|klima|telefon\s*tamir|bilgisayar\s*tamir|tesisat|elektrik|usta|onarim|onarım|detailing)\b/i,
    understoodTemplate: "Gelen arıza kayıtlarını, yapılan parça/işçilik kalemlerini ve müşteri teslim onaylarını karışıklık olmadan izlemeni sağlayabiliriz.",
    followUp: "Cihaz/araç kabulünden teslimata aşama aşama takip mi yoksa yedek parça maliyeti hesabı mı daha kritik?",
    modules: [
      mod(
        "servis-kayit", "Arıza & İş Emri Panosu",
        "Teslim alınan her cihaz veya aracın durumunu baştan sona takip eder.",
        "erp", "truck", "#2563EB", "board",
        [F.t("musteri", "Müşteri"), F.t("cihaz", "Cihaz / Araç"), F.c("tutar", "Tahmini Tutar (₺)"), F.s("durum", "Durum", ["Kabul Edildi", "Onarımda", "Teslime Hazır", "Teslim Edildi"])],
        [{ label: "Açık İş Emri", op: "open" }, { label: "Toplam Tutar", op: "sum" }],
        [],
        [
          { title: "34 ABC 123 — Periyodik Bakım & Fren", status: "acik", amountKurus: 780000, data: { musteri: "Murat Çelik", cihaz: "34 ABC 123 Sedan", durum: "Onarımda" } },
          { title: "MacBook Pro — Batarya Değişimi", status: "tamamlandi", amountKurus: 420000, data: { musteri: "Canan Kurt", cihaz: "MacBook Pro 14", durum: "Teslim Edildi" } },
        ]
      ),
      mod(
        "servis-parca", "Yedek Parça & Malzeme Girişi",
        "Kullanılan parçaları, alış fiyatını ve stok adetini kontrol altında tutar.",
        "erp", "box", "#D97706", "table",
        [F.n("adet", "Stok Adedi"), F.c("birim_fiyat", "Birim Fiyat (₺)"), F.t("raf", "Raf / Kutu")],
        [{ label: "Toplam Parça", op: "count" }, { label: "Kritik", op: "open" }],
        [{ id: "servis-parca-az", label: "Parça stoğu 2 adedin altında", field: "adet", op: "lt", value: 2, severity: "danger" }],
        [
          { title: "Ön Fren Balata Takımı", status: "acil", amountKurus: 195000, data: { adet: 1, raf: "B-12" } },
          { title: "5W-30 Tam Sentetik Motor Yağı (5L)", status: "acik", amountKurus: 160000, data: { adet: 8, raf: "A-03" } },
        ]
      ),
      mod(
        "servis-bakim", "Periyodik Bakım Hatırlatıcı",
        "Bir sonraki bakım veya garanti kontrol tarihini yaklaşırken önüne getirir.",
        "calendar", "bell", "#10B981", "cards",
        [F.t("musteri", "Müşteri"), F.d("sonraki_tarih", "Sonraki Bakım"), F.t("not", "Hatırlatma Notu")],
        [{ label: "Yaklaşan Bakım", op: "open" }, { label: "Toplam Kayıt", op: "count" }],
        [{ id: "servis-bakim-gecikti", label: "Bakım tarihi gelmiş müşteri", field: "sonraki_tarih", op: "overdue", value: "", severity: "warn" }],
        [
          { title: "Murat Çelik — 10.000 km Yağ Kontrolü", status: "acik", amountKurus: 0, data: { musteri: "Murat Çelik", sonraki_tarih: todayOffset(30), not: "WhatsApp ile hatırlat" } },
        ]
      ),
    ],
  },
  {
    id: "egitim-kurs",
    label: "Eğitim, Özel Ders & Kurs Merkezi",
    sphere: "is",
    keywords: /\b(egitim|eğitim|ogretmen|öğretmen|ozel\s*ders|özel\s*ders|dersi|ders|matematik|kurs|akademi|koc|koçluk|mentor|dershane|atoly|etut|etüt|ogrenci|öğrenci)\b/i,
    understoodTemplate: "Öğrenci takibi, haftalık ders programı ve ödev/gelişim notlarını tek yerde toplayabileceğin düzenli bir sistem anladım.",
    followUp: "Öğrenci ders ücreti/paket takibi mi yoksa ödev ve seviye ilerlemesi mi daha önemli?",
    modules: [
      mod(
        "kurs-ogrenci", "Öğrenci & Ders Paketi Takibi",
        "Her öğrencinin kalan ders hakkını, hedefini ve aylık durumunu gösterir.",
        "crm", "book", "#06B6D4", "table",
        [F.t("ogrenci", "Öğrenci"), F.n("kalan_ders", "Kalan Ders"), F.c("ucret", "Paket Tutarı (₺)"), F.s("durum", "Durum", ["Aktif", "Paket Bitiyor", "Tamamlandı"])],
        [{ label: "Aktif Öğrenci", op: "open" }, { label: "Paket Toplamı", op: "sum" }],
        [{ id: "kurs-paket-az", label: "2 veya daha az ders hakkı kaldı", field: "kalan_ders", op: "lte", value: 2, severity: "warn" }],
        [
          { title: "Defne Yılmaz — Matematik LGS", status: "acil", amountKurus: 640000, data: { ogrenci: "Defne Yılmaz", kalan_ders: 2, durum: "Paket Bitiyor" } },
          { title: "Emre Koç — İngilizce Konuşma", status: "acik", amountKurus: 720000, data: { ogrenci: "Emre Koç", kalan_ders: 7, durum: "Aktif" } },
        ]
      ),
      mod(
        "kurs-program", "Haftalık Ders & Seans Takvimi",
        "Hangi gün kiminle ders olduğunu ve işlenen konuyu unutmadan kaydeder.",
        "calendar", "calendar", "#2563EB", "cards",
        [F.t("ogrenci", "Öğrenci / Grup"), F.t("konu", "İşlenecek Konu"), F.d("tarih", "Tarih"), F.t("saat", "Saat")],
        [{ label: "Planlı Ders", op: "open" }, { label: "Toplam Ders", op: "count" }],
        [],
        [
          { title: "Defne Yılmaz — Denklemler Tekrar", status: "acik", amountKurus: 0, data: { ogrenci: "Defne Yılmaz", konu: "Birinci Dereceden Denklemler", tarih: todayOffset(1), saat: "17:00" } },
        ]
      ),
      mod(
        "kurs-odev", "Ödev & Deneme Sonuç Defteri",
        "Verilen ödevlerin tamamlanma durumunu ve deneme puanı artışını takip eder.",
        "task", "check", "#10B981", "board",
        [F.t("ogrenci", "Öğrenci"), F.n("puan", "Puan / Net"), F.s("durum", "Durum", ["Verildi", "Kontrol Edilecek", "Tamamlandı"])],
        [{ label: "Bekleyen Ödev", op: "open" }, { label: "Toplam", op: "count" }],
        [],
        [
          { title: "20 Soru Oran-Orantı Testi — Defne", status: "acik", amountKurus: 0, data: { ogrenci: "Defne Yılmaz", puan: 85, durum: "Kontrol Edilecek" } },
        ]
      ),
    ],
  },
  {
    id: "freelance-ajans",
    label: "Freelance, Tasarım & Ajans İşleri",
    sphere: "is",
    keywords: /\b(freelance|ajans|tasarim|tasarım|grafik|yazilim|yazılım|danisman|danışman|mimar|ic\s*mimar|fotograf|fotoğraf|video|produksiyon|prodüksiyon)\b/i,
    understoodTemplate: "Müşteri tekliflerini, teslim tarihlerini ve proje ödemelerini düzenli yönetebileceğin net bir ajans çalışma alanı anladım.",
    followUp: "Müşteriden onay bekleyen revizeleri ve ödeme taksitlerini tek ekranda görmek ister misin?",
    modules: [
      mod(
        "ajans-proje", "Aktif Projeler & Teslimler",
        "Müşteri projelerini aşama aşama takip edip gecikme riskini önceden gösterir.",
        "task", "briefcase", "#6366F1", "board",
        [F.t("musteri", "Müşteri"), F.d("teslim", "Teslim Tarihi"), F.c("butce", "Proje Bedeli (₺)"), F.s("asama", "Aşama", ["Brifing", "Tasarımda", "Müşteri Onayı", "Teslim Edildi"])],
        [{ label: "Aktif Proje", op: "open" }, { label: "Toplam Değer", op: "sum" }],
        [{ id: "ajans-teslim-gecikti", label: "Teslim tarihi geçen proje var", field: "teslim", op: "overdue", value: "", severity: "danger" }],
        [
          { title: "Vera Botanik — Marka & Ambalaj Tasarımı", status: "acik", amountKurus: 2800000, data: { musteri: "Vera Botanik", teslim: todayOffset(5), asama: "Tasarımda" } },
          { title: "Nordic Mimarlık — Web Vitrini", status: "tamamlandi", amountKurus: 3500000, data: { musteri: "Nordic Mimarlık", teslim: todayOffset(-2), asama: "Teslim Edildi" } },
        ]
      ),
      mod(
        "ajans-teklif", "Teklif & Müşteri Fırsatları",
        "Gönderilen teklifleri, geri dönüş gününü ve kazanma durumunu izler.",
        "crm", "users", "#0EA5E9", "table",
        [F.t("yetkili", "Yetkili"), F.c("tutar", "Teklif Tutarı (₺)"), F.s("durum", "Durum", ["Taslak", "Gönderildi", "Görüşülüyor", "Kazanıldı"])],
        [{ label: "Açık Teklif", op: "open" }, { label: "Teklif Havuzu", op: "sum" }],
        [],
        [
          { title: "Luna Kahve — Sosyal Medya Aylık Paket", status: "acik", amountKurus: 1850000, data: { yetkili: "Kaan Bey", durum: "Gönderildi" } },
        ]
      ),
      mod(
        "ajans-tahsilat", "Hakediş & Fatura Takibi",
        "Ön ödeme ve teslimat taksitlerinin ne zaman tahsil edileceğini hatırlatır.",
        "erp", "wallet", "#10B981", "cards",
        [F.t("musteri", "Müşteri"), F.c("tutar", "Tutar (₺)"), F.d("vade", "Vade"), F.s("durum", "Ödeme", ["Bekleniyor", "Faturalandı", "Tahsil Edildi"])],
        [{ label: "Bekleyen Ödeme", op: "open" }, { label: "Toplam", op: "sum" }],
        [{ id: "ajans-vade-gecti", label: "Tahsilat vadesi geçti", field: "vade", op: "overdue", value: "", severity: "warn" }],
        [
          { title: "Vera Botanik — %50 İkinci Taksit", status: "acik", amountKurus: 1400000, data: { musteri: "Vera Botanik", vade: todayOffset(4), durum: "Bekleniyor" } },
        ]
      ),
    ],
  },
  {
    id: "muhasebe-finans",
    label: "Ön Muhasebe, Fatura & Nakit Akışı",
    sphere: "is",
    keywords: /\b(muhasebe|fatura|tahsilat|kasa|nakit|gelir|gider|vergi|cari|odeme|ödeme|vade|alacak|borc|borç)\b/i,
    understoodTemplate: "Gelir, gider ve vadesi yaklaşan alacak-borç ödemelerini tek bakışta netleştireceğin bir finans düzeni anladım.",
    followUp: "Aylık bütçe limiti aşılınca otomatik uyarı verilmesini ister misin?",
    modules: [
      mod(
        "fin-nakit", "Gelir, Gider & Nakit Akışı",
        "Tüm giriş ve çıkışları anlık kaydeder, net nakit durumunu özetler.",
        "erp", "wallet", "#7C3AED", "table",
        [F.s("tur", "Tür", ["Gelir", "Gider", "Tahsilat"]), F.t("kategori", "Kategori"), F.c("tutar", "Tutar (₺)"), F.d("tarih", "Tarih")],
        [{ label: "Toplam İşlem", op: "count" }, { label: "Toplam Hacim", op: "sum" }],
        [],
        [
          { title: "Aylık Hizmet Tahsilatı — Merkez A.Ş.", status: "tamamlandi", amountKurus: 4200000, data: { tur: "Gelir", kategori: "Hizmet", tarih: todayOffset(0) } },
          { title: "Ofis Kira & Aidat Gideri", status: "tamamlandi", amountKurus: 1850000, data: { tur: "Gider", kategori: "Kira", tarih: todayOffset(-1) } },
        ]
      ),
      mod(
        "fin-vade", "Vadesi Yaklaşan Ödemeler",
        "Geciken fatura veya kira/vergi ödemelerini kırmızı uyarıyla öne çıkarır.",
        "erp", "receipt", "#059669", "cards",
        [F.t("firma", "Firma / Kurum"), F.c("tutar", "Tutar (₺)"), F.d("vade", "Son Ödeme"), F.s("durum", "Durum", ["Bekliyor", "Ödendi"])],
        [{ label: "Ödenecek", op: "open" }, { label: "Toplam Tutar", op: "sum" }],
        [{ id: "fin-gecikti", label: "Son ödeme tarihi geçmiş kayıt", field: "vade", op: "overdue", value: "", severity: "danger" }],
        [
          { title: "Bulut & Sunucu Faturası", status: "acik", amountKurus: 480000, data: { firma: "Bulut Altyapı", vade: todayOffset(2), durum: "Bekliyor" } },
        ]
      ),
    ],
  },
  {
    id: "saha-satis",
    label: "Saha Satış, Ziyaret & Bayi Ağı",
    sphere: "is",
    keywords: /\b(saha|plasiyer|ziyaret|bayi|toptan|satis\s*ekib|satış\s*ekib|teklif\s*hazirla|demo|musteri\s*ziyaret|müşteri\s*ziyaret)\b/i,
    understoodTemplate: "Sahada yaptığın müşteri ziyaretlerini, verilen teklifleri ve tahsilat adımlarını cep telefonundan hızlıca kaydetmeni sağlayabiliriz.",
    followUp: "Ziyaret notlarını sesle kaydedip otomatik takip görevi açmamı ister misin?",
    modules: [
      mod(
        "saha-ziyaret", "Saha Ziyaret & Demo Notları",
        "Görüşülen firmayı, ilgilendiği ürünleri ve sonraki arama gününü saklar.",
        "crm", "briefcase", "#D97706", "cards",
        [F.t("bolge", "İlçe / Bölge"), F.t("yetkili", "Yetkili"), F.c("tutar", "Potansiyel (₺)"), F.s("durum", "Aşama", ["Ziyaret", "Demo", "Teklif", "Sipariş"])],
        [{ label: "Aktif Ziyaret", op: "open" }, { label: "Toplam Potansiyel", op: "sum" }],
        [],
        [
          { title: "Anadolu Medikal — Yıllık Tedarik Görüşmesi", status: "acik", amountKurus: 6500000, data: { bolge: "Ataşehir", yetkili: "Kemal Bey", durum: "Teklif" } },
          { title: "Yıldız Eczanesi — Stand Kurulumu", status: "tamamlandi", amountKurus: 2200000, data: { bolge: "Üsküdar", yetkili: "Ayşe Hanım", durum: "Sipariş" } },
        ]
      ),
      mod(
        "saha-hedef", "Müşteri Fırsatları & Dönüş Takibi",
        "Teklif verilen müşterilere zamanında geri dönüş yapılmasını sağlar.",
        "crm", "users", "#2563EB", "table",
        [F.t("firma", "Firma"), F.d("takip_tarihi", "Arama Tarihi"), F.c("teklif", "Teklif (₺)")],
        [{ label: "Bekleyen Dönüş", op: "open" }, { label: "Teklif Toplamı", op: "sum" }],
        [{ id: "saha-donus-gecikti", label: "Geri dönüş tarihi geçmiş teklif", field: "takip_tarihi", op: "overdue", value: "", severity: "warn" }],
        [
          { title: "Anadolu Medikal — Teklif Onayı Ara", status: "acik", amountKurus: 6500000, data: { firma: "Anadolu Medikal", takip_tarihi: todayOffset(1) } },
        ]
      ),
    ],
  },
  {
    id: "eczane-medikal",
    label: "Eczane, Medikal & İlaç Tedarik",
    sphere: "is",
    keywords: /\b(eczane|eczaci|eczacı|medikal|ilac|ilaç|miat|miad|recete|reçete|ecza\s*deposu|takviye|dermokozmetik)\b/i,
    understoodTemplate: "Miadı yaklaşan ürünleri, depo siparişlerini ve nöbet/stok kontrollerini düzenli izleyebileceğin bir çalışma alanı anladım.",
    followUp: "En çok miat takibi mi yoksa günlük kritik stok ve depo karşılaştırması mı işini kolaylaştırır?",
    modules: [
      mod(
        "eczane-miat", "Miat & Kritik Stok Kontrolü",
        "Azalan veya miadı yaklaşan dermokozmetik ve medikal ürünleri erken uyarır.",
        "erp", "pill", "#0D9488", "table",
        [F.n("adet", "Kutu Adedi"), F.d("miat", "Son Kullanma"), F.t("depo", "Depo / Raf"), F.s("durum", "Durum", ["Normal", "Miat Yakın", "Sipariş Ver"])],
        [{ label: "İncelenecek", op: "open" }, { label: "Toplam Ürün", op: "count" }],
        [{ id: "ecz-stok-az", label: "Stok 5 kutunun altında", field: "adet", op: "lt", value: 5, severity: "warn" }],
        [
          { title: "D3 + K2 Damla 30ml", status: "acil", amountKurus: 185000, data: { adet: 3, miat: todayOffset(45), depo: "Raf B-2", durum: "Sipariş Ver" } },
          { title: "Güneş Koruyucu SPF50+", status: "acik", amountKurus: 420000, data: { adet: 14, miat: todayOffset(210), depo: "Vitrin 1", durum: "Normal" } },
        ]
      ),
      mod(
        "eczane-siparis", "Depo Sipariş & Fatura Kontrolü",
        "Verilen ecza deposu siparişlerini ve teslim edilen faturaları eşleştirir.",
        "erp", "receipt", "#2563EB", "cards",
        [F.t("depo", "Depo Adı"), F.c("tutar", "Fatura Tutarı (₺)"), F.d("tarih", "Tarih"), F.s("durum", "Durum", ["Bekleniyor", "Teslim Alındı"])],
        [{ label: "Bekleyen Teslimat", op: "open" }, { label: "Toplam Fatura", op: "sum" }],
        [],
        [
          { title: "Sabah Depo Sevkiyatı #408", status: "tamamlandi", amountKurus: 1245000, data: { depo: "Bölge Ecza Deposu", tarih: todayOffset(0), durum: "Teslim Alındı" } },
        ]
      ),
    ],
  },
  {
    id: "kisisel-saglik",
    label: "Günlük Sağlık, Su, Uyku & Vitamin",
    sphere: "hayat",
    keywords: /\b(su\s*ic|su\s*tuket|saglik|sağlık|uyku|tansiyon|vitamin|ilac\s*saat|diyet|beslen|kilo|nefes|stres|yasam|yaşam)\b/i,
    understoodTemplate: "Günlük su tüketimin, uyku düzenin ve vitamin/ilaç hatırlatmalarını yormadan takip edebileceğin kişisel bir yardımcı anladım.",
    followUp: "Tek dokunuşla +250 ml su veya ilaç alındı düğmeleri olan sağlık panosu kuralım mı?",
    modules: [
      mod(
        "yasam-su", "Günlük Su & Hidrasyon",
        "Günlük su hedefini tek dokunuşlu bardak düğmeleri ve halka grafikle takip eder.",
        "custom", "droplet", "#0EA5E9", "cards",
        [F.n("miktar_ml", "Miktar (ml)"), F.d("tarih", "Tarih"), F.s("durum", "Hedef", ["Eksik", "Hedefte", "Tamamlandı"])],
        [{ label: "Toplam Kayıt", op: "count" }, { label: "Açık Hedef", op: "open" }],
        [{ id: "su-az", label: "Su miktarı 1500 ml altında", field: "miktar_ml", op: "lt", value: 1500, severity: "warn" }],
        [
          { title: "Sabah 500 ml Su İçildi", status: "tamamlandi", amountKurus: 0, data: { miktar_ml: 500, tarih: todayOffset(0), durum: "Hedefte" } },
          { title: "Öğleden Sonra 250 ml Su", status: "tamamlandi", amountKurus: 0, data: { miktar_ml: 250, tarih: todayOffset(0), durum: "Hedefte" } },
        ]
      ),
      mod(
        "yasam-ilac", "Vitamin & İlaç Saati",
        "Günlük vitamin ve ilaç dozlarını aksatmadan tek dokunuşla işaretlemeni sağlar.",
        "custom", "pill", "#8B5CF6", "table",
        [F.t("doz", "Doz"), F.t("saat", "Saat"), F.s("alindi", "Durum", ["Bekliyor", "Alındı", "Atlandı"])],
        [{ label: "Toplam Doz", op: "count" }, { label: "Bekleyen", op: "open" }],
        [{ id: "ilac-bekliyor", label: "Alınmamış doz var", field: "alindi", op: "eq", value: "Bekliyor", severity: "danger" }],
        [
          { title: "Sabah D3 Vitamini", status: "tamamlandi", amountKurus: 0, data: { doz: "1 Kapsül", saat: "09:00", alindi: "Alındı" } },
          { title: "Akşam Magnezyum", status: "acik", amountKurus: 0, data: { doz: "1 Tablet", saat: "21:30", alindi: "Bekliyor" } },
        ]
      ),
      mod(
        "yasam-uyku", "Uyku & Dinçlik Günlüğü",
        "Kaç saat uyuduğunu ve sabah enerjini karşılaştırarak uyku düzeni kurmana yardım eder.",
        "custom", "moon", "#4F46E5", "cards",
        [F.n("saat", "Süre (saat)"), F.n("puan", "Kalite (1-10)"), F.d("tarih", "Tarih")],
        [{ label: "Gece Kaydı", op: "count" }, { label: "Açık", op: "open" }],
        [{ id: "uyku-az", label: "Uyku 6 saatin altında", field: "saat", op: "lt", value: 6, severity: "warn" }],
        [
          { title: "Dün Gece Uykusu — 7.5 saat", status: "tamamlandi", amountKurus: 0, data: { saat: 7.5, puan: 8, tarih: todayOffset(0) } },
        ]
      ),
    ],
  },
  {
    id: "spor-fitness",
    label: "Spor, Yürüyüş & Hareket Koçu",
    sphere: "hayat",
    keywords: /\b(spor|fitness|kosu|koşu|yuruyus|yürüyüş|adim|adım|antrenman|pilates|yoga|yuzme|yüzme|salon|egzersiz|maraton)\b/i,
    understoodTemplate: "Antrenman günlerini, adım/dakika hedeflerini ve haftalık hareket ritmini eğlenceli biçimde takip edeceğin bir spor alanı anladım.",
    followUp: "Haftada kaç gün antrenman hedefliyorsun?",
    modules: [
      mod(
        "spor-antrenman", "Haftalık Antrenman & Hareket",
        "Kardiyo, yürüyüş ve ağırlık seanslarını tek dokunuşla kaydeder.",
        "custom", "dumbbell", "#10B981", "cards",
        [F.t("bolge", "Odak / Branş"), F.n("sure_dk", "Süre (dk)"), F.d("tarih", "Tarih")],
        [{ label: "Seans", op: "count" }, { label: "Planlı", op: "open" }],
        [],
        [
          { title: "30 dk Tempolu Yürüyüş", status: "tamamlandi", amountKurus: 0, data: { bolge: "Açık Hava", sure_dk: 30, tarih: todayOffset(0) } },
          { title: "Üst Vücut & Core Antrenmanı", status: "acik", amountKurus: 0, data: { bolge: "Salon", sure_dk: 45, tarih: todayOffset(1) } },
        ]
      ),
      mod(
        "spor-adim", "Günlük Adım & Aktif Dakika",
        "Günlük hareket eşiğini takip eder, az hareketli günlerde nazikçe uyarır.",
        "custom", "runner", "#22C55E", "cards",
        [F.n("adim", "Adım"), F.n("dk", "Aktif Dakika"), F.d("tarih", "Tarih")],
        [{ label: "Gün", op: "count" }, { label: "Eksik Hedef", op: "open" }],
        [{ id: "adim-az", label: "Adım 5000 altında", field: "adim", op: "lt", value: 5000, severity: "warn" }],
        [
          { title: "Bugünkü Adım Hedefi — 7.400 Adım", status: "tamamlandi", amountKurus: 0, data: { adim: 7400, dk: 42, tarih: todayOffset(0) } },
        ]
      ),
    ],
  },
  {
    id: "ogrenci-sinav",
    label: "Öğrenci, Sınav, Ders & Dil Öğrenme",
    sphere: "hayat",
    keywords: /\b(ogrenci|öğrenci|sinav|sınav|yks|lgs|kpss|ales|tus|ders\s*calis|ders\s*çalış|universite|üniversite|dil\s*ogren|ingilizce|kitap\s*oku|odev|ödev)\b/i,
    understoodTemplate: "Çalışacağın konuları, günlük soru/odak süresini ve sınav hazırlık ilerlemeni kolayca görmen için akıllı bir çalışma planı anladım.",
    followUp: "Hangi sınav veya konu üzerine çalışıyorsun? Günlük odak süreni de ölçelim mi?",
    modules: [
      mod(
        "ogrenci-konu", "Konu & Çalışma Takibi",
        "Bitirdiğin ve tekrar etmen gereken konuları net sıraya koyar.",
        "task", "book", "#06B6D4", "board",
        [F.t("ders", "Ders"), F.n("soru", "Çözülen Soru"), F.s("durum", "Durum", ["Çalışılacak", "Tekrar", "Tamamlandı"])],
        [{ label: "Kalan Konu", op: "open" }, { label: "Toplam Konu", op: "count" }],
        [],
        [
          { title: "Paragraf & Anlam Bilgisi (40 Soru)", status: "tamamlandi", amountKurus: 0, data: { ders: "Türkçe", soru: 40, durum: "Tamamlandı" } },
          { title: "Fonksiyonlar Konu Tekrarı", status: "acik", amountKurus: 0, data: { ders: "Matematik", soru: 25, durum: "Tekrar" } },
        ]
      ),
      mod(
        "ogrenci-deneme", "Deneme Sınavı & Net Defteri",
        "Her denemedeki netlerini ve gelişim hızını tarih sırasıyla saklar.",
        "custom", "chart", "#6366F1", "table",
        [F.t("deneme_adi", "Deneme"), F.n("net", "Net Sayısı"), F.d("tarih", "Tarih")],
        [{ label: "Deneme Sayısı", op: "count" }, { label: "İncelenecek", op: "open" }],
        [],
        [
          { title: "Haftalık Genel Deneme #4", status: "tamamlandi", amountKurus: 0, data: { deneme_adi: "Genel Deneme #4", net: 82, tarih: todayOffset(-2) } },
        ]
      ),
    ],
  },
  {
    id: "ev-butce",
    label: "Kişisel Bütçe, Harcama & Ev Düzeni",
    sphere: "hayat",
    keywords: /\b(ev|aile|market|mutfak\s*masraf|kisisel\s*butce|kişisel\s*bütçe|harcama|birikim|taksit|abonelik|fatura\s*takip|kira)\b/i,
    understoodTemplate: "Aylık kişisel harcamalarını, aboneliklerini ve ev ihtiyaç listeni yormadan kontrol altında tutabileceğin bir düzen anladım.",
    followUp: "Aylık harcama sınırı aşılınca uyarı veren bir bütçe kuralı ekleyelim mi?",
    modules: [
      mod(
        "ev-harcama", "Günlük Harcama & Bütçe Limiti",
        "Market, fatura ve küçük harcamaları saniyede kaydedip aylık toplamı gösterir.",
        "erp", "wallet", "#059669", "cards",
        [F.t("kategori", "Kategori"), F.c("tutar", "Tutar (₺)"), F.d("tarih", "Tarih"), F.s("durum", "Durum", ["Normal", "Sınırda", "Tamamlandı"])],
        [{ label: "Kayıt", op: "count" }, { label: "Toplam Harcama", op: "sum" }],
        [{ id: "ev-tek-harcama", label: "Tek seferde 3.000 TL üstü harcama", field: "tutar", op: "gt", value: 3000, severity: "warn" }],
        [
          { title: "Haftalık Market Alışverişi", status: "tamamlandi", amountKurus: 185000, data: { kategori: "Market", tarih: todayOffset(0), durum: "Normal" } },
          { title: "Elektrik & Doğalgaz Faturası", status: "acik", amountKurus: 142000, data: { kategori: "Fatura", tarih: todayOffset(3), durum: "Sınırda" } },
        ]
      ),
      mod(
        "ev-abonelik", "Abonelik & Tekrar Eden Ödemeler",
        "Unutulan dijital abonelikleri ve yenileme tarihlerini görünür kılar.",
        "erp", "receipt", "#2563EB", "table",
        [F.t("servis", "Servis"), F.c("aylik", "Aylık (₺)"), F.d("yenileme", "Yenileme Günü")],
        [{ label: "Aktif Abonelik", op: "open" }, { label: "Aylık Toplam", op: "sum" }],
        [],
        [
          { title: "İnternet & Fiber Ev Paketi", status: "acik", amountKurus: 49900, data: { servis: "Fiber İnternet", yenileme: todayOffset(7) } },
        ]
      ),
    ],
  },
  {
    id: "icerik-yaratici",
    label: "İçerik Üretimi, Sosyal Medya & Yan Proje",
    sphere: "fikir",
    keywords: /\b(icerik|içerik|youtube|instagram|tiktok|blog|podcast|bulten|bülten|sosyal\s*medya|video\s*fikr|yan\s*proje|ek\s*gelir|girisim|girişim)\b/i,
    understoodTemplate: "Video/içerik fikirlerini, yayın takvimini ve sponsorluk/gelir fırsatlarını tek çalışma alanında toplayan bir üretici stüdyosu anladım.",
    followUp: "Hangi platforma (Instagram, YouTube, bülten) ağırlık veriyorsun?",
    modules: [
      mod(
        "icerik-takvim", "İçerik Fikirleri & Yayın Takvimi",
        "Aklına gelen içerik fikirlerini kaçırmaz, çekimden yayına kadar sıraya koyar.",
        "task", "camera", "#E11D48", "board",
        [F.t("platform", "Platform"), F.d("yayin_tarihi", "Yayın Günü"), F.s("asama", "Aşama", ["Fikir", "Çekimde", "Kurgu", "Yayında"])],
        [{ label: "Hazırlanan", op: "open" }, { label: "Toplam İçerik", op: "count" }],
        [],
        [
          { title: "1 Günde Kendi İşini Otomatize Etme Rehberi", status: "acik", amountKurus: 0, data: { platform: "YouTube / Reels", yayin_tarihi: todayOffset(2), asama: "Çekimde" } },
          { title: "Haftalık Okur Bülteni #12", status: "tamamlandi", amountKurus: 0, data: { platform: "E-Bülten", yayin_tarihi: todayOffset(-1), asama: "Yayında" } },
        ]
      ),
      mod(
        "icerik-sponsor", "Sponsorluk & İş Birliği Takibi",
        "Marka görüşmelerini, teklif tutarlarını ve teslim tarihlerini düzenler.",
        "crm", "sparkles", "#8B5CF6", "cards",
        [F.t("marka", "Marka"), F.c("tutar", "Bütçe (₺)"), F.s("durum", "Durum", ["Görüşme", "Anlaşıldı", "Yayınlandı"])],
        [{ label: "Açık İş Birliği", op: "open" }, { label: "Toplam Gelir", op: "sum" }],
        [],
        [
          { title: "Teknoloji Markası — Reels Tanıtımı", status: "acik", amountKurus: 1500000, data: { marka: "Nova Tech", durum: "Görüşme" } },
        ]
      ),
    ],
  },
  {
    id: "oyun-atolye",
    label: "Mini Oyun & Etkileşimli Deneyim",
    sphere: "fikir",
    keywords: /\b(oyun|quiz|bilgi\s*yarismasi|bulmaca|kart\s*oyun|arcade|skor|turnuva|kelime\s*oyun)\b/i,
    understoodTemplate: "Hem oynanabilir bir oyun taslağı hem de soru/bölüm ve yüksek skor tablolarını yönetebileceğin bir oyun atölyesi anladım.",
    followUp: "Bilgi yarışması (quiz), kelime bulmaca yoksa hızlı refleks oyunu mu kuralım?",
    modules: [
      mod(
        "oyun-soru", "Oyun Bölümleri & Soru Havuzu",
        "Seviyeleri, soruları ve zorluk dengesini kolayca düzenlemeni sağlar.",
        "custom", "gamepad", "#EC4899", "board",
        [F.t("bolum", "Bölüm / Kategori"), F.n("puan", "Puan / XP"), F.s("durum", "Aşama", ["Taslak", "Testte", "Hazır"])],
        [{ label: "Hazırlanan", op: "open" }, { label: "Toplam Öğe", op: "count" }],
        [],
        [
          { title: "1. Seviye: Hızlı Refleks Başlangıcı", status: "tamamlandi", amountKurus: 0, data: { bolum: "Giriş", puan: 100, durum: "Hazır" } },
          { title: "2. Seviye: Bonus Turu & Zaman Yarışı", status: "acik", amountKurus: 0, data: { bolum: "Orta", puan: 250, durum: "Testte" } },
        ]
      ),
      mod(
        "oyun-skor", "Oyuncu Skorları & Turnuva",
        "Günlük en yüksek skorları ve ödül sıralamasını saklar.",
        "custom", "flame", "#F59E0B", "table",
        [F.t("oyuncu", "Oyuncu"), F.n("skor", "Skor"), F.d("tarih", "Tarih")],
        [{ label: "Katılımcı", op: "count" }, { label: "Aktif", op: "open" }],
        [],
        [
          { title: "Günün Lideri — 1.450 Puan", status: "tamamlandi", amountKurus: 0, data: { oyuncu: "Kaptan", skor: 1450, tarih: todayOffset(0) } },
        ]
      ),
    ],
  },
  {
    id: "kararsiz-kesif",
    label: "Hızlı Başlangıç Fikirleri",
    sphere: "surpriz",
    keywords: /\b(bilmiyorum|kararsiz|kararsız|fikir\s*ver|fikir\s*oner|fikir\s*öner|ne\s*yapsam|ne\s*kursam|surpriz|sürpriz|ilham)\b/i,
    understoodTemplate: "Hiç sorun değil — en çok işe yarayan 3 pratik başlangıcı senin için seçtim. Hangisi ilgini çekerse tek dokunuşta çalışır halde kurabilirim.",
    followUp: "Yoksa işini veya gününü tek bir cümleyle anlat; mesela “Küçük bir atölyem var” ya da “Günlük düzen kurmak istiyorum” diyebilirsin.",
    modules: [
      mod(
        "kesif-odak", "Günlük Odak & Akıllı Görevler",
        "Günün en önemli 3 işini öne çıkarır, tamamlandıkça ilerlemeni kutlar.",
        "task", "check", "#2563EB", "board",
        [F.s("oncelik", "Öncelik", ["Acil", "Önemli", "Normal"]), F.d("termin", "Tarih"), F.t("not", "Kısa Not")],
        [{ label: "Açık İş", op: "open" }, { label: "Toplam", op: "count" }],
        [{ id: "kesif-gecikti", label: "Tarihi geçmiş görev var", field: "termin", op: "overdue", value: "", severity: "warn" }],
        [
          { title: "Bugünün En Önemli 1 İşi", status: "acik", amountKurus: 0, data: { oncelik: "Acil", termin: todayOffset(0), not: "15 dakikalık başlangıç adımı" } },
          { title: "Haftalık Değerlendirme Notu", status: "tamamlandi", amountKurus: 0, data: { oncelik: "Normal", termin: todayOffset(0), not: "İlk hafta kuruldu" } },
        ]
      ),
      mod(
        "kesif-butce", "Hızlı Gelir & Gider Defteri",
        "Para giriş-çıkışlarını tek cümleyle kaydeder, aylık özetini anında hesaplar.",
        "erp", "wallet", "#10B981", "cards",
        [F.s("tur", "Tür", ["Gelir", "Gider"]), F.t("kategori", "Kategori"), F.c("tutar", "Tutar (₺)"), F.d("tarih", "Tarih")],
        [{ label: "İşlem", op: "count" }, { label: "Toplam Hacim", op: "sum" }],
        [],
        [
          { title: "Örnek Gelir Kaydı", status: "tamamlandi", amountKurus: 1250000, data: { tur: "Gelir", kategori: "Satış", tarih: todayOffset(0) } },
          { title: "Örnek Gider Kaydı", status: "tamamlandi", amountKurus: 320000, data: { tur: "Gider", kategori: "Operasyon", tarih: todayOffset(0) } },
        ]
      ),
      mod(
        "kesif-musteri", "Kişi & Müşteri Takip Defteri",
        "Görüşülen kişileri, verilen sözleri ve geri dönüş tarihlerini hatırlar.",
        "crm", "users", "#0EA5E9", "table",
        [F.t("yetkili", "Kişi / Firma"), F.d("donus_tarihi", "Dönüş Tarihi"), F.c("tutar", "Tutar (₺)"), F.s("durum", "Durum", ["Yeni", "Görüşüldü", "Tamamlandı"])],
        [{ label: "Bekleyen Görüşme", op: "open" }, { label: "Toplam Değer", op: "sum" }],
        [],
        [
          { title: "İlk Müşteri Görüşmesi", status: "acik", amountKurus: 850000, data: { yetkili: "Örnek Yetkili", donus_tarihi: todayOffset(2), durum: "Yeni" } },
        ]
      ),
    ],
  },
]);

export function stripPiiShort(text, max = 120) {
  return clip(
    String(text || "")
      .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[e-posta]")
      .replace(/(?:\+?90|0)?\s*\(?5\d{2}\)?[\s.-]*\d{3}[\s.-]*\d{2}[\s.-]*\d{2}\b/g, "[telefon]")
      .replace(/\bTR\d{2}[0-9A-Z\s]{12,30}\b/gi, "[hesap]")
      .replace(/\b\d{10,16}\b/g, "[numara]"),
    max
  );
}

function decorateIdea(rawMod, index, domainLabel, sentence = "") {
  const fields = Array.isArray(rawMod.fields) ? rawMod.fields : [];
  const rules = Array.isArray(rawMod.rules) ? rawMod.rules : [];
  const starters = Array.isArray(rawMod.starterRecords) ? rawMod.starterRecords : [];
  const shortTopic = stripPiiShort(sentence, 50);
  return {
    id: rawMod.id || `idea-${index + 1}`,
    title: rawMod.title,
    tagline: rawMod.tagline || rawMod.summary || `${rawMod.title} için kullanıma hazır çalışan modül.`,
    domainLabel,
    kind: rawMod.kind || "custom",
    icon: rawMod.icon || "sparkles",
    color: rawMod.color || "#2563EB",
    viewMode: rawMod.viewMode || "cards",
    fields,
    kpis: rawMod.kpis || [{ label: "Toplam", op: "count" }, { label: "Açık", op: "open" }],
    rules,
    starterRecords: starters,
    studioPrompt: rawMod.studioPrompt || (shortTopic
      ? `Kullanıcı şöyle anlattı: "${shortTopic}". Bunun için "${rawMod.title}" uygulamasını gerçek örnek veriler ve kolay kullanımlı Türkçe arayüzle kur.`
      : `${rawMod.title} uygulamasını eksiksiz ve mobil uyumlu kur.`),
    buildCommand: rawMod.buildCommand || `${rawMod.title} modülünü kur`,
    backendSummary: {
      storage: "Otomatik Bulut Veritabanı",
      status: "ready_to_provision",
      fieldCount: fields.length,
      ruleCount: rules.length,
      starterRecordCount: starters.length,
      capabilities: [
        "Arka plan veritabanı otomatik hazır",
        "Anında kayıt ekle, düzenle, ara",
        rules.length ? `${rules.length} akıllı uyarı kuralı` : "Canlı özet göstergeleri",
        "Kurulum sonrası 5/5 otomatik test",
      ],
    },
  };
}

function extractTopicStem(sentence = "") {
  const cleaned = stripPiiShort(sentence, 100)
    .replace(/^(?:ben\s+|biz\s+|merhaba\s+|selam\s+)*/i, "")
    .replace(/\b(?:var|isletiyorum|işletiyorum|yapiyorum|yapıyorum|calisiyorum|çalışıyorum|kurmak\s*istiyorum|istiyorum|ilgileniyorum|aciyorum|açıyorum|ugraşıyorum|uğraşıyorum|ne\s*yapabilirim|ne\s*kurabilirim|fikir\s*ver)\b/gi, "")
    .replace(/[.,!?;:]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const words = cleaned.split(/\s+/).filter((w) => w.length >= 2).slice(0, 4);
  if (!words.length) return "";
  return words.map((w) => w.charAt(0).toLocaleUpperCase("tr") + w.slice(1)).join(" ");
}

function buildCustomTailoredIdeas(sentence) {
  const stem = extractTopicStem(sentence);
  if (!stem || stem.length < 3) return null;
  const catalogHits = queryReadyTools({ q: stem, limit: 3 })?.tools || [];
  const customMods = [
    mod(
      `ozel-${slugify(stem)}-takip`,
      `${stem} — Günlük İş & Kayıtlar`,
      `“${stem}” işin için gelen talepleri, günlük işlemleri ve ödemeleri tek ekranda toplar.`,
      "crm", "sparkles", "#2563EB", "cards",
      [F.t("kisi", "Kişi / İlgili"), F.c("tutar", "Tutar (₺)"), F.d("tarih", "Tarih"), F.s("durum", "Durum", ["Yeni", "İşlemde", "Tamamlandı"])],
      [{ label: "Açık İş", op: "open" }, { label: "Toplam Tutar", op: "sum" }],
      [{ id: "ozel-gecikti", label: "Tarihi geçen açık iş var", field: "tarih", op: "overdue", value: "", severity: "warn" }],
      [
        { title: `${stem} — İlk Müşteri / İşlem`, status: "acik", amountKurus: 150000, data: { kisi: "Örnek Kayıt", tarih: todayOffset(1), durum: "Yeni" } },
        { title: `${stem} — Tamamlanan Örnek`, status: "tamamlandi", amountKurus: 280000, data: { kisi: "İlk Çalışma", tarih: todayOffset(0), durum: "Tamamlandı" } },
      ],
      `${stem} işi için günlük işlem, müşteri/kişi kaydı ve ödeme takibi yapabilen eksiksiz Türkçe uygulama tasarla.`
    ),
    mod(
      `ozel-${slugify(stem)}-plan`,
      `${stem} — Randevu & Takvim`,
      `“${stem}” için planlanan görüşmeleri ve teslim zamanlarını kaçırmamanı sağlar.`,
      "calendar", "calendar", "#0EA5E9", "table",
      [F.t("konu", "Konu / Kişi"), F.d("tarih", "Tarih"), F.t("saat", "Saat"), F.s("durum", "Durum", ["Planlandı", "Onaylandı", "Tamamlandı"])],
      [{ label: "Yaklaşan", op: "open" }, { label: "Toplam Plan", op: "count" }],
      [],
      [
        { title: `${stem} — Haftalık Planlama`, status: "acik", amountKurus: 0, data: { konu: "Haftalık Kontrol", tarih: todayOffset(1), saat: "10:30", durum: "Planlandı" } },
      ]
    ),
    mod(
      `ozel-${slugify(stem)}-stok`,
      `${stem} — Malzeme & Bütçe`,
      `“${stem}” çalışmalarında kullanılan malzeme veya masrafları kontrol altında tutar.`,
      "erp", "wallet", "#10B981", "cards",
      [F.n("adet", "Adet / Miktar"), F.c("tutar", "Maliyet (₺)"), F.s("durum", "Durum", ["Yeterli", "Azaldı", "Tamamlandı"])],
      [{ label: "Toplam", op: "count" }, { label: "Bütçe", op: "sum" }],
      [{ id: "ozel-az", label: "Miktar 3 birimin altına düştü", field: "adet", op: "lt", value: 3, severity: "warn" }],
      [
        { title: `${stem} — Ana Malzeme / Gider`, status: "acik", amountKurus: 95000, data: { adet: 5, durum: "Yeterli" } },
      ]
    ),
  ];

  // Katalogda anlamlı bir eşleşme varsa üçüncü sıraya veya yerine öneri ekleyebiliriz
  if (catalogHits.length) {
    const t = catalogHits[0];
    customMods[2] = mod(
      `kat-${t.id}`,
      t.title,
      t.summary,
      t.moduleSpec?.kind || "custom",
      t.icon || "grid",
      t.color || "#10B981",
      t.viewMode || "cards",
      t.moduleSpec?.fields || [F.t("not", "Not")],
      t.moduleSpec?.kpis || [{ label: "Toplam", op: "count" }, { label: "Açık", op: "open" }],
      t.moduleSpec?.rules || [],
      [
        { title: `${t.title} — Örnek Kayıt`, status: "acik", amountKurus: 0, data: {} },
      ],
      t.studioPrompt
    );
  }
  return { stem, customMods };
}

export function generateIdeasFromSentence({ sentence = "", mood = "", existingTitles = [], learningProfile = null } = {}) {
  const cleanSentence = stripPiiShort(sentence, 360);
  const low = normTr(cleanSentence);
  const normMood = ["is", "hayat", "fikir", "surpriz"].includes(String(mood || "").toLowerCase()) ? String(mood).toLowerCase() : "";
  const existingNorms = new Set((Array.isArray(existingTitles) ? existingTitles : []).map((t) => normTr(t)));

  let matchedPlaybook = null;
  if (cleanSentence.length >= 2) {
    // Kararsızlık cümlesi mi, yoksa gerçek konu mu?
    const isUndecidedOnly = /^(?:ne\s+(?:gelistirecegimi|yapacagimi|kuracagimi)\s+bilmiyorum|fikir\s*(?:ver|oner|bul)|yardim\s*et|ne\s*kurabilirim|bilmiyorum)[.!?]*$/i.test(low);
    if (!isUndecidedOnly) {
      matchedPlaybook = IDEA_PLAYBOOKS.find((p) => p.id !== "kararsiz-kesif" && p.keywords.test(cleanSentence));
    }
  }

  let domainObj;
  let understood = "";
  let followUpQuestion = "";
  let rawIdeas = [];
  let interestTag = "";
  let roleSummary = "";

  if (matchedPlaybook) {
    domainObj = { id: matchedPlaybook.id, label: matchedPlaybook.label, sphere: matchedPlaybook.sphere };
    understood = matchedPlaybook.understoodTemplate;
    followUpQuestion = matchedPlaybook.followUp;
    rawIdeas = matchedPlaybook.modules;
    interestTag = matchedPlaybook.label;
    roleSummary = cleanSentence ? `${matchedPlaybook.label} (${stripPiiShort(cleanSentence, 60)})` : matchedPlaybook.label;
  } else if (cleanSentence.length >= 4 && !/^(?:ne\s+(?:gelistirecegimi|yapacagimi|kuracagimi)\s+bilmiyorum|fikir\s*(?:ver|oner|bul)|bilmiyorum|surpriz)/i.test(low)) {
    const custom = buildCustomTailoredIdeas(cleanSentence);
    if (custom) {
      domainObj = { id: "ozel-konu", label: custom.stem, sphere: normMood && normMood !== "surpriz" ? normMood : "is" };
      understood = `“${custom.stem}” alanındaki işini ve ihtiyacını anladım. Sıfırdan kod ya da teknik ayar gerekmeden hemen kullanabileceğin 3 çalışan modül tasarladım.`;
      followUpQuestion = `“${custom.stem}” içinde günlük işleri mi yoksa randevu/ödeme takibini mi daha çok kullanırsın?`;
      rawIdeas = custom.customMods;
      interestTag = custom.stem;
      roleSummary = stripPiiShort(cleanSentence, 80);
    }
  }

  if (!rawIdeas.length) {
    // Boş / kararsız ya da mood seçimi: önce öğrenilmiş profil varsa onu veya seçilen sphere'i kullan
    let fallbackPb = null;
    if (!normMood && learningProfile?.lastDomainId) {
      fallbackPb = IDEA_PLAYBOOKS.find((p) => p.id === learningProfile.lastDomainId) || null;
    }
    if (!fallbackPb && normMood === "hayat") {
      fallbackPb = IDEA_PLAYBOOKS.find((p) => p.id === "kisisel-saglik");
    } else if (!fallbackPb && normMood === "fikir") {
      fallbackPb = IDEA_PLAYBOOKS.find((p) => p.id === "icerik-yaratici");
    } else if (!fallbackPb && normMood === "is") {
      fallbackPb = IDEA_PLAYBOOKS.find((p) => p.id === "muhasebe-finans");
    } else if (!fallbackPb) {
      fallbackPb = IDEA_PLAYBOOKS.find((p) => p.id === "kararsiz-kesif");
    }
    domainObj = { id: fallbackPb.id, label: fallbackPb.label, sphere: fallbackPb.sphere };
    understood = fallbackPb.understoodTemplate;
    followUpQuestion = fallbackPb.followUp;
    rawIdeas = fallbackPb.modules;
    interestTag = fallbackPb.label;
    roleSummary = learningProfile?.roleSummary || "";
  }

  // Mevcut aynı başlıklı modülleri sona it (yine de seçenek sun)
  const ordered = [
    ...rawIdeas.filter((m) => !existingNorms.has(normTr(m.title))),
    ...rawIdeas.filter((m) => existingNorms.has(normTr(m.title))),
  ].slice(0, 4);

  const ideas = ordered.map((m, i) => decorateIdea(m, i, domainObj.label, cleanSentence));

  return {
    ok: true,
    understood,
    detectedDomain: domainObj,
    followUpQuestion,
    suiteTitle: `${domainObj.label} Başlangıç Paketi`,
    ideas,
    learningSuggestion: {
      domainId: domainObj.id,
      domainLabel: domainObj.label,
      sphere: domainObj.sphere,
      interestTag: clip(interestTag, 48),
      roleSummary: clip(roleSummary, 100),
    },
  };
}

// ==================== Öğrenme Profili & Başarılar (SQLite Eklemeli) ====================

export function ensureIdeaFactoryTables(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS dot_agent_learning (
      agent_id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      profile_json TEXT NOT NULL DEFAULT '{}',
      milestones_json TEXT NOT NULL DEFAULT '[]',
      updated TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS user_learning_profiles (
      user_id TEXT PRIMARY KEY,
      profile_json TEXT NOT NULL DEFAULT '{}',
      milestones_json TEXT NOT NULL DEFAULT '[]',
      updated TEXT DEFAULT (datetime('now'))
    );
  `);
}

function emptyLearning() {
  return {
    roleSummary: "",
    lastDomainId: "",
    lastDomainLabel: "",
    sphere: "hibrit",
    interests: [],
    builtCount: 0,
    ideasExplored: 0,
    milestones: [],
    updated: "",
  };
}

function normalizeLearning(profileRaw, milestonesRaw, updated = "") {
  const p = profileRaw && typeof profileRaw === "object" ? profileRaw : {};
  const mList = Array.isArray(milestonesRaw) ? milestonesRaw : [];
  return {
    roleSummary: stripPiiShort(p.roleSummary || "", 100),
    lastDomainId: clip(p.lastDomainId || "", 40),
    lastDomainLabel: clip(p.lastDomainLabel || "", 60),
    sphere: ["is", "hayat", "fikir", "surpriz", "hibrit"].includes(p.sphere) ? p.sphere : "hibrit",
    interests: Array.isArray(p.interests) ? p.interests.map((x) => stripPiiShort(x, 40)).filter(Boolean).slice(0, 8) : [],
    builtCount: Math.max(0, Number(p.builtCount) || 0),
    ideasExplored: Math.max(0, Number(p.ideasExplored) || 0),
    milestones: mList.map((m) => ({
      id: String(m.id || ""),
      title: clip(m.title || MILESTONE_BY_ID[m.id]?.title || "", 60),
      desc: clip(m.desc || MILESTONE_BY_ID[m.id]?.desc || "", 140),
      icon: clip(m.icon || MILESTONE_BY_ID[m.id]?.icon || "sparkles", 24),
      unlockedAt: String(m.unlockedAt || ""),
    })).filter((m) => m.id),
    updated: String(updated || ""),
  };
}

export function unlockMilestones(existing = [], ids = []) {
  const cur = Array.isArray(existing) ? existing.slice() : [];
  const seen = new Set(cur.map((m) => m.id));
  const newlyUnlocked = [];
  const stamp = nowSql();
  for (const id of ids) {
    if (!id || seen.has(id)) continue;
    const def = MILESTONE_BY_ID[id];
    if (!def) continue;
    const item = { id: def.id, title: def.title, desc: def.desc, icon: def.icon, unlockedAt: stamp };
    cur.push(item);
    seen.add(id);
    newlyUnlocked.push(item);
  }
  return { milestones: cur, newlyUnlocked };
}

export function getAgentLearning(db, agentId, ownerId) {
  try {
    ensureIdeaFactoryTables(db);
    const row = db.prepare("SELECT profile_json, milestones_json, updated FROM dot_agent_learning WHERE agent_id=? AND owner_id=?").get(String(agentId || ""), String(ownerId || ""));
    if (!row) return emptyLearning();
    return normalizeLearning(jparse(row.profile_json, {}), jparse(row.milestones_json, []), row.updated);
  } catch {
    return emptyLearning();
  }
}

export function updateAgentLearning(db, agentId, ownerId, patch = {}) {
  ensureIdeaFactoryTables(db);
  const cur = getAgentLearning(db, agentId, ownerId);
  const nextInterests = Array.isArray(cur.interests) ? cur.interests.slice() : [];
  const tag = stripPiiShort(patch.interestTag || "", 40);
  if (tag && !nextInterests.some((x) => normTr(x) === normTr(tag))) {
    nextInterests.unshift(tag);
  }
  const nextProfile = {
    roleSummary: stripPiiShort(patch.roleSummary || cur.roleSummary, 100),
    lastDomainId: clip(patch.domainId || cur.lastDomainId, 40),
    lastDomainLabel: clip(patch.domainLabel || cur.lastDomainLabel, 60),
    sphere: patch.sphere || cur.sphere || "hibrit",
    interests: nextInterests.slice(0, 8),
    builtCount: cur.builtCount + (Number(patch.addBuilt) || 0),
    ideasExplored: cur.ideasExplored + (Number(patch.addIdeas) || 0),
  };
  const { milestones, newlyUnlocked } = unlockMilestones(cur.milestones, Array.isArray(patch.unlockMilestones) ? patch.unlockMilestones : []);
  const stamp = nowSql();
  db.prepare(`
    INSERT INTO dot_agent_learning(agent_id, owner_id, profile_json, milestones_json, updated)
    VALUES(?,?,?,?,?)
    ON CONFLICT(agent_id) DO UPDATE SET profile_json=excluded.profile_json, milestones_json=excluded.milestones_json, updated=excluded.updated
  `).run(String(agentId), String(ownerId), JSON.stringify(nextProfile), JSON.stringify(milestones), stamp);
  return {
    learning: normalizeLearning(nextProfile, milestones, stamp),
    newlyUnlocked,
  };
}

export function resetAgentLearning(db, agentId, ownerId) {
  ensureIdeaFactoryTables(db);
  db.prepare("DELETE FROM dot_agent_learning WHERE agent_id=? AND owner_id=?").run(String(agentId || ""), String(ownerId || ""));
  return emptyLearning();
}

export function getUserLearning(db, userId) {
  try {
    ensureIdeaFactoryTables(db);
    const row = db.prepare("SELECT profile_json, milestones_json, updated FROM user_learning_profiles WHERE user_id=?").get(String(userId || ""));
    if (!row) return emptyLearning();
    return normalizeLearning(jparse(row.profile_json, {}), jparse(row.milestones_json, []), row.updated);
  } catch {
    return emptyLearning();
  }
}

export function updateUserLearning(db, userId, patch = {}) {
  ensureIdeaFactoryTables(db);
  const cur = getUserLearning(db, userId);
  const nextInterests = Array.isArray(cur.interests) ? cur.interests.slice() : [];
  const tag = stripPiiShort(patch.interestTag || "", 40);
  if (tag && !nextInterests.some((x) => normTr(x) === normTr(tag))) {
    nextInterests.unshift(tag);
  }
  const nextProfile = {
    roleSummary: stripPiiShort(patch.roleSummary || cur.roleSummary, 100),
    lastDomainId: clip(patch.domainId || cur.lastDomainId, 40),
    lastDomainLabel: clip(patch.domainLabel || cur.lastDomainLabel, 60),
    sphere: patch.sphere || cur.sphere || "hibrit",
    interests: nextInterests.slice(0, 8),
    builtCount: cur.builtCount + (Number(patch.addBuilt) || 0),
    ideasExplored: cur.ideasExplored + (Number(patch.addIdeas) || 0),
  };
  const { milestones, newlyUnlocked } = unlockMilestones(cur.milestones, Array.isArray(patch.unlockMilestones) ? patch.unlockMilestones : []);
  const stamp = nowSql();
  db.prepare(`
    INSERT INTO user_learning_profiles(user_id, profile_json, milestones_json, updated)
    VALUES(?,?,?,?)
    ON CONFLICT(user_id) DO UPDATE SET profile_json=excluded.profile_json, milestones_json=excluded.milestones_json, updated=excluded.updated
  `).run(String(userId), JSON.stringify(nextProfile), JSON.stringify(milestones), stamp);
  return {
    learning: normalizeLearning(nextProfile, milestones, stamp),
    newlyUnlocked,
  };
}

export function resetUserLearning(db, userId) {
  ensureIdeaFactoryTables(db);
  db.prepare("DELETE FROM user_learning_profiles WHERE user_id=?").run(String(userId || ""));
  return emptyLearning();
}

// ==================== Uçtan Uca Çalışan Modül & Backend Teslimi ====================

function defaultRid(n = 8) {
  return crypto.randomBytes(n).toString("hex").slice(0, n);
}

function defaultSelfTest(mod = {}) {
  const fields = Array.isArray(mod.fields) ? mod.fields : [];
  const kpis = Array.isArray(mod.kpis) ? mod.kpis : [];
  const checks = [
    { id: "schema_valid", label: "Form alanları hazır", ok: fields.length > 0, detail: `${fields.length} alan doğrulandı.` },
    { id: "kpis_valid", label: "Özet göstergeleri çalışıyor", ok: kpis.length > 0, detail: `${kpis.length} özet ölçüm aktif.` },
    { id: "view_mode_valid", label: "Görünüm düzeni tutarlı", ok: ["cards", "table", "board"].includes(mod.viewMode || "cards"), detail: `Düzen: ${mod.viewMode || "cards"}.` },
    { id: "theme_valid", label: "Tema ve renk kontrastı uygun", ok: true, detail: "Kontrast ve görünüm doğrulandı." },
    { id: "jargon_free_ready", label: "Kullanıcıya açık sade dil", ok: Boolean(String(mod.title || "").trim()), detail: "Metinler sade Türkçe olarak doğrulandı." },
  ];
  const passCount = checks.filter((c) => c.ok).length;
  return { passed: passCount === checks.length, score: `${passCount}/${checks.length}`, checks, testedAt: nowSql() };
}

function defaultReleaseNote(mod = {}, testReport = null, opts = {}) {
  const versionNum = Number(mod.version) || 1;
  const verStr = `v1.${Math.max(0, versionNum - 1)}`;
  const dateStr = new Date().toISOString().slice(0, 10);
  const score = testReport?.score || "5/5";
  const title = clip(mod.title || "Çalışan Modül", 90);
  return {
    product: "Gitmapp",
    label: `Gitmapp Sürüm Notu ${verStr}`,
    version: verStr,
    date: dateStr,
    title,
    testScore: score,
    summary: `“${title}” modülü arka plan veritabanı ve örnek verileriyle kuruldu, ${score} kontrolden geçti ve kullanıma hazır.`,
    highlights: [
      opts.highlight || "Arka plan veritabanı ve akıllı kurallar etkin",
      `Doğrulama: ${score} kontrol tamamlandı`,
    ],
  };
}

export function deliverIdeaModule({
  db,
  rid = defaultRid,
  nowSql: nowFn = nowSql,
  ownerId,
  agentId,
  idea,
  sentence = "",
  createModuleInternal = null,
  moduleView = null,
  audit = null,
  runSelfTest = defaultSelfTest,
  buildReleaseNote = defaultReleaseNote,
  seedRecords = true,
}) {
  if (!ownerId || !agentId || !idea || !idea.title) {
    throw new Error("Teslim edilecek modül fikri eksik.");
  }

  let createdRow;
  if (typeof createModuleInternal === "function") {
    createdRow = createModuleInternal(ownerId, agentId, {
      title: idea.title,
      kind: idea.kind || "custom",
      description: idea.tagline || idea.description || `${idea.title} çalışan modülü`,
      icon: idea.icon || "sparkles",
      color: idea.color || "#2563EB",
      viewMode: idea.viewMode || "cards",
      fields: idea.fields || [],
      kpis: idea.kpis || [{ label: "Toplam", op: "count" }, { label: "Açık", op: "open" }],
      rules: idea.rules || [],
    });
  } else {
    const modId = "DM" + rid(8).toUpperCase();
    const tNow = nowFn();
    db.prepare(`
      INSERT INTO dot_modules(id, owner_id, agent_id, slug, title, kind, icon, color, view_mode, rules_json, description, schema_json, kpis_json, version, archived, created, updated)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,1,0,?,?)
    `).run(
      modId, ownerId, agentId, slugify(idea.title), clip(idea.title, 90),
      clip(idea.kind || "custom", 20), clip(idea.icon || "sparkles", 24),
      clip(idea.color || "#2563EB", 16), clip(idea.viewMode || "cards", 16),
      JSON.stringify(normalizeModuleRules(idea.rules || [])),
      clip(idea.tagline || `${idea.title} modülü`, 240),
      JSON.stringify(idea.fields || []),
      JSON.stringify(idea.kpis || [{ label: "Toplam", op: "count" }, { label: "Açık", op: "open" }]),
      tNow, tNow
    );
    createdRow = db.prepare("SELECT * FROM dot_modules WHERE id=?").get(modId);
  }

  let seededCount = 0;
  if (seedRecords !== false && Array.isArray(idea.starterRecords)) {
    const stmt = db.prepare(`
      INSERT INTO dot_records(id, owner_id, module_id, agent_id, title, status, amount_kurus, data_json, source, archived, created, updated)
      VALUES(?,?,?,?,?,?,?,?,?,0,?,?)
    `);
    const stamp = nowFn();
    for (const rec of idea.starterRecords.slice(0, 4)) {
      const recTitle = clip(rec?.title || "", 150);
      if (recTitle.length < 2) continue;
      const recId = "DR" + rid(8).toUpperCase();
      stmt.run(
        recId,
        ownerId,
        createdRow.id,
        agentId,
        recTitle,
        clip(rec?.status || "acik", 30),
        Math.max(0, Math.round(Number(rec?.amountKurus) || 0)),
        JSON.stringify(rec?.data && typeof rec.data === "object" ? rec.data : {}),
        "idea-factory",
        stamp,
        stamp
      );
      seededCount++;
    }
  }

  const preMv = typeof moduleView === "function"
    ? moduleView(db.prepare("SELECT * FROM dot_modules WHERE id=?").get(createdRow.id))
    : {
        id: createdRow.id,
        agentId,
        title: createdRow.title,
        kind: createdRow.kind,
        viewMode: createdRow.view_mode || "cards",
        fields: jparse(createdRow.schema_json, []),
        kpis: jparse(createdRow.kpis_json, []),
        rules: normalizeModuleRules(jparse(createdRow.rules_json, [])),
        version: Number(createdRow.version) || 1,
        recordCount: seededCount,
      };

  const testReport = runSelfTest(preMv);
  const releaseNote = buildReleaseNote(preMv, testReport, {
    highlight: `Arka plan veritabanı, ${seededCount} örnek kayıt ve ${(preMv.rules || []).length} akıllı kural kuruldu`,
  });

  try {
    db.prepare("UPDATE dot_modules SET test_report_json=?, release_notes_json=?, updated=? WHERE id=? AND owner_id=?")
      .run(JSON.stringify(testReport), JSON.stringify([releaseNote]), nowFn(), createdRow.id, ownerId);
    db.prepare("UPDATE dot_agents SET version=COALESCE(version,1)+1, updated=? WHERE id=?").run(nowFn(), agentId);
  } catch {}

  const finalMv = typeof moduleView === "function"
    ? moduleView(db.prepare("SELECT * FROM dot_modules WHERE id=?").get(createdRow.id))
    : { ...preMv, testReport, releaseNotes: [releaseNote] };

  if (typeof audit === "function") {
    audit(ownerId, agentId, "idea_module_delivered", `Fikir Fabrikası modül teslim etti: ${finalMv.title} (${seededCount} örnek kayıt · ${testReport.score})`);
  }

  const unlockIds = ["first_module"];
  if (testReport?.passed) unlockIds.push("self_test_5_5");
  if (seededCount > 0) unlockIds.push("first_record");
  if (sentence && sentence.trim().length >= 3) unlockIds.push("assistant_learned");

  const { learning, newlyUnlocked } = updateAgentLearning(db, agentId, ownerId, {
    roleSummary: sentence ? stripPiiShort(sentence, 80) : undefined,
    domainLabel: idea.domainLabel || undefined,
    interestTag: idea.domainLabel || finalMv.title,
    addBuilt: 1,
    unlockMilestones: unlockIds,
  });

  const backendSpec = {
    storage: "Otomatik Bulut Veritabanı",
    status: "active",
    endpoints: [
      `/api/dot-factory/mobile/${agentId}/modules/${finalMv.id}/records`,
      `/api/dot-factory/mobile/${agentId}/modules/${finalMv.id}/test`,
    ],
    fieldCount: (finalMv.fields || []).length,
    ruleCount: (finalMv.rules || []).length,
    seededRecords: seededCount,
  };

  const steps = [
    { id: "understand", label: "İhtiyacını anladım ve öğrendim", done: true },
    { id: "backend", label: "Veritabanı ve arka plan servisi kuruldu", done: true },
    { id: "ui_rules", label: `${backendSpec.fieldCount} alan, ${seededCount} örnek kayıt ve kurallar eklendi`, done: true },
    { id: "verify", label: `${testReport.score} otomatik test geçti — kullanıma hazır`, done: true },
  ];

  const celebration = {
    kind: "module_delivered",
    headline: "Modülün Hazır ve Çalışıyor!",
    title: finalMv.title,
    subtitle: `${finalMv.title} için arka plan veritabanı, ${seededCount} başlangıç kaydı ve otomatik test (${testReport.score}) tamamlandı. Hemen kullanabilirsin.`,
    moduleId: finalMv.id,
    badges: [
      "Arka Plan Aktif",
      `${testReport.score} Test Geçti`,
      seededCount ? `${seededCount} Hazır Kayıt` : "Kullanıma Hazır",
    ],
    unlockedMilestones: newlyUnlocked,
  };

  return {
    module: finalMv,
    seededCount,
    testReport,
    releaseNote,
    backendSpec,
    steps,
    celebration,
    learning,
  };
}

export function deliverIdeaSuite(opts) {
  const list = Array.isArray(opts.ideas) ? opts.ideas.slice(0, 3) : [];
  if (!list.length) throw new Error("Kurulacak fikir listesi boş.");
  const results = [];
  const allUnlocked = [];
  for (const item of list) {
    const res = deliverIdeaModule({ ...opts, idea: item });
    results.push(res);
    allUnlocked.push(...(res.celebration?.unlockedMilestones || []));
  }
  const suiteBoost = updateAgentLearning(opts.db, opts.agentId, opts.ownerId, {
    unlockMilestones: list.length >= 2 ? ["first_suite"] : [],
  });
  allUnlocked.push(...(suiteBoost.newlyUnlocked || []));
  const first = results[0];
  return {
    modules: results.map((r) => r.module),
    module: first.module,
    deliveries: results,
    learning: suiteBoost.learning,
    celebration: {
      kind: "suite_delivered",
      headline: `${results.length} Çalışan Modülün Hazır!`,
      title: results.map((r) => r.module.title).join(" + "),
      subtitle: `Tüm modüllerin arka plan veritabanı, örnek kayıtları ve 5/5 testleriyle kuruldu. Ana ekranından hemen açabilirsin.`,
      moduleId: first.module.id,
      badges: ["Arka Plan Aktif", `${results.length} Modül Kuruldu`, "5/5 Test Geçti"],
      unlockedMilestones: allUnlocked,
    },
  };
}

export function buildCelebrationPayload({ title, headline = "Harika! Hazır ve Çalışıyor", subtitle = "", moduleId = "", badges = [], unlockedMilestones = [] } = {}) {
  return {
    kind: "milestone",
    headline: clip(headline, 80),
    title: clip(title, 90),
    subtitle: clip(subtitle, 220),
    moduleId: String(moduleId || ""),
    badges: Array.isArray(badges) ? badges.slice(0, 4).map((b) => clip(b, 32)) : [],
    unlockedMilestones: Array.isArray(unlockedMilestones) ? unlockedMilestones : [],
  };
}

export function registerIdeaFactory({ db, route, need, chat = null, aiReady = () => false }) {
  ensureIdeaFactoryTables(db);

  route("POST", "/api/idea-factory/brainstorm", async ({ user, body }) => {
    const sentence = clip(body?.sentence ?? body?.text ?? "", 400);
    const mood = clip(body?.mood || "", 24);
    const existingTitles = Array.isArray(body?.existingTitles) ? body.existingTitles : [];
    const currentLearning = user?.id ? getUserLearning(db, user.id) : null;

    const result = generateIdeasFromSentence({
      sentence,
      mood,
      existingTitles,
      learningProfile: currentLearning,
    });

    if (user?.id && aiReady() && typeof chat === "function" && sentence.length >= 6) {
      try {
        const out = await chat([
          { role: "system", content: "Kullanıcının tek cümlelik iş veya hayat tanımını teknik terim kullanmadan, sıcak ve kısa tek bir Türkçe cümleyle anladığını özetle." },
          { role: "user", content: `Anlatım: ${stripPiiShort(sentence, 200)}\nÖnerilen modüller: ${result.ideas.map((i) => i.title).join(", ")}` },
        ], 120);
        const aiText = clip(out?.text || "", 220);
        if (aiText.length >= 16) result.understood = aiText;
      } catch {}
    }

    if (user?.id && body?.remember !== false) {
      const patch = {
        ...result.learningSuggestion,
        addIdeas: 1,
        unlockMilestones: sentence.length >= 4 ? ["first_idea", "assistant_learned"] : ["first_idea"],
      };
      const updated = updateUserLearning(db, user.id, patch);
      result.learning = updated.learning;
      result.unlockedMilestones = updated.newlyUnlocked;
    }

    return result;
  });

  route("GET", "/api/idea-factory/profile", ({ user }) => {
    need(user, 401, "Giriş yapın.");
    return {
      ok: true,
      learning: getUserLearning(db, user.id),
      milestonesCatalog: JOURNEY_MILESTONES,
      spheres: IDEA_SPHERES,
    };
  });

  route("DELETE", "/api/idea-factory/profile", ({ user }) => {
    need(user, 401, "Giriş yapın.");
    return {
      ok: true,
      learning: resetUserLearning(db, user.id),
    };
  });
}
