// Saha Satış Sektör Kullanım Katmanları, Sanayi Oto Yedek Parça AI Asistanı,
// 6 Premium Vitrin Tasarımı, GitHub/Craft Tasarım İlkeleri ve URL/Görsel Yerel Üreticileri (v9.5.0)
// Sıfır dış bağımlılık: tüm premium demolar iPad Safari/Chromium'da çevrimdışı çalışan tek dosyalık HTML üretir.

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const safeColor = (c, fallback = "#0f4c81") => (/^#[0-9a-f]{3,6}$/i.test(String(c || "").trim()) ? String(c).trim() : fallback);

// ==================== 1) GITHUB & ÜRETİM SEVİYESİ PREMİUM TASARIM İLKELERİ ====================
export const PREMIUM_DESIGN_PRINCIPLES = Object.freeze([
  {
    id: "craft-typography",
    title: "Editoryal Tipografi ve Akışkan Ölçek",
    githubRef: "clamp() başlık ölçeği · -0.03em tracking · tabular-nums fiyatlar",
    summary: "Ana başlıklar akışkan clamp() ile ekrana uyum sağlar; fiyat, stok ve OEM kodları tabular-nums ile hizalı ve kolay taranır görünür.",
  },
  {
    id: "craft-bento",
    title: "Bento Izgara ve 8px Boşluk Ritmi",
    githubRef: "CSS Grid auto-fit · dengeli boşluk · iç içe karmaşa yok",
    summary: "Kartlar tek seviyeli net yüzey ayrımıyla nefes alır; kalın sol şeritler veya kalabalık çerçeveler yerine açık hiyerarşi kullanılır.",
  },
  {
    id: "craft-palette",
    title: "1 Baskın Yüzey + 1 Marka Rengi + AA/AAA Kontrast",
    githubRef: "Semantik CSS değişkenleri · yüksek kontrast oranı (>= 4.5:1)",
    summary: "Göz yoran karışık renkler yerine sektör karakterine uygun sakin zemin, net marka rengi ve yüksek okunabilirlik sağlanır.",
  },
  {
    id: "craft-interactive",
    title: "Statik Maket Değil, Gerçek Çalışan Etkileşim",
    githubRef: "Canlı filtre, AI sohbet, sepet/teklif hesaplayıcı, anlık arama",
    summary: "Müşteri demoyu açtığında düğmelere basar: parça arar, sepete ekler, randevu saati seçer veya canlı AI asistanına soru sorar.",
  },
  {
    id: "craft-responsive",
    title: "iPad, Telefon ve Masaüstü Dokunmatik Ergonomi",
    githubRef: ">= 44px dokunma hedefi · tek dosya sıfır kırık görsel",
    summary: "Harici kırık link veya ağır kütüphane olmadan inline SVG ikonlar ve her ekran boyutuna oturan esnek yerleşim kullanılır.",
  },
]);

export const PREMIUM_AI_CRAFT_GUIDE = [
  "PREMİUM TASARIM VE GITHUB ÜRETİM STANDARTLARI:",
  "- Tipografi: Akışkan clamp() başlıklar, -0.025em başlık sıkılığı, net gövde satır yüksekliği (1.55), fiyat/stok/kodlarda font-variant-numeric:tabular-nums.",
  "- Yerleşim: 8px boşluk ritmi, ferah bento/2-3 sütun CSS Grid, yapışkan (sticky) modern üst bar, net hero + etkileşimli çalışma alanı + güven şeridi + temiz altbilgi.",
  "- Renk & Yüzey: En fazla 1 ana marka rengi + 1 yumuşak yardımcı vurgu; kalın sol kenar şeridi (border-left) kullanma; yüksek kontrast (WCAG AA) koru.",
  "- Gerçek Etkileşim: Sayfada en az 2 gerçek çalışan vanilla JS özelliği olsun (arama/filtre, canlı AI asistan/hesaplayıcı, sepet/teklif/randevu formu, sekme geçişi).",
  "- Sıfır kırık varlık: Harici CDN veya rastgele görsel URL koyma; temiz inline SVG ikonlar ve mimari CSS gradyanlar kullan.",
].join("\n");

// ==================== 2) TÜM SEKTÖRLERİN UYGULAMA KULLANIM KATMANLARI & İHTİYAÇ REHBERİ ====================
export const SECTOR_USAGE_PLAYBOOKS = Object.freeze([
  {
    id: "oto-sanayi",
    sectorId: "oto",
    name: "Oto Yedek Parça & Sanayi Bölgesi",
    badge: "Öncelikli · AI Asistanlı",
    showcaseId: "premium-oto-parca-ai",
    templateIds: ["sanayi-parca-uyum", "sanayi-barkod-stok", "sanayi-bayi-portal"],
    summary: "Sanayi sitelerindeki (İkitelli, Bostancı, Ostim, 3. Sanayi) oto parça toptancı ve perakendecileri için şasi/OEM uyumluluğu, AI parça asistanı ve hızlı usta teklif akışı.",
    layers: [
      { name: "1. Müşteri & Usta Sorgu Katmanı", detail: "Marka-model-yıl, plaka/şasi (VIN) veya OEM numarasıyla 5 saniyede doğru parça ve muadil eşleştirme." },
      { name: "2. Yapay Zekâ Parça Asistanı", detail: "Usta doğal Türkçe ile '2018 Passat 1.6 TDI ön balata + disk' yazar; AI uyumlu orijinal/muadil/ekonomik 3 seçeneği ve raf stoğunu çıkarır." },
      { name: "3. Depo, Raf & Barkod Katmanı", detail: "Anlık raf konumu (Raf A-14), kritik stok uyarısı ve merkez depo transfer süresi." },
      { name: "4. Bayi / Usta Teklif & Kurye Katmanı", detail: "Usta/toptancı iskontosu, KDV hesabı, tek tık WhatsApp teklif metni ve sanayi içi moto-kurye hazırlık takibi." },
    ],
    painPoints: [
      "Telefon ve WhatsApp’tan gelen parça sorularında yanlış muadil verme ve iade maliyeti",
      "Ustaların akşam/yoğun saatte fiyat ve stok beklerken rakip parçacıya dönmesi",
      "Orijinal, 1. kalite muadil ve ekonomik alternatifleri tek tek hesaplama zaman kaybı",
    ],
    discoveryQuestions: [
      "Günde kaç usta veya müşteri WhatsApp’tan şasi/OEM numarasıyla fiyat soruyor?",
      "En çok hangi araç gruplarında (VAG, Fiat/Renault, Japon-Kore, Ticari) stok tutuyorsunuz?",
      "Anlaşmalı ustalarınız için ayrı iskonto kademeniz ve sanayi içi kuryeniz var mı?",
    ],
  },
  {
    id: "restoran-kafe",
    sectorId: "restoran",
    name: "Kafe, Restoran & Pastane",
    badge: "Hızlı Kapanış",
    showcaseId: "premium-editorial-gastro",
    templateIds: ["kafe-qr-menu", "restoran-rezervasyon", "kafe-gel-al", "firin-on-siparis"],
    summary: "Komisyonsuz QR menü, masa rezervasyonu, gel-al sipariş ve günlük taze üretim ön siparişiyle masa başı sepeti ve sadakati artırır.",
    layers: [
      { name: "1. Görsel QR Menü & Alerjen Katmanı", detail: "Sıcak/soğuk/tatlı kategorileri, anlık fiyat güncelleme ve alerjen bilgilendirmesi." },
      { name: "2. Sipariş & Gel-Al Katmanı", detail: "Sıra beklemeden gel-al teslim saati seçimi, özelleştirme ve sepet özeti." },
      { name: "3. Masa & Etkinlik Rezervasyonu", detail: "Teras/salon seçimi, kişi sayısına göre anlık ön bütçe ve onay kodu." },
      { name: "4. Günlük Parti & Müdavim Katmanı", detail: "Tükenmeden ön sipariş kotası ve WhatsApp hızlı onay akışı." },
    ],
    painPoints: [
      "Fiyat değişince basılı menü maliyeti ve yüksek yemek platformu komisyonları",
      "Yoğun saatlerde telefonla masa rezervasyonu ve gel-al sırası kaçırma",
    ],
    discoveryQuestions: [
      "Menü fiyatlarını yılda kaç kez güncelliyorsunuz; gel-al veya ön sipariş talebi oluyor mu?",
      "Teras/grup rezervasyonlarını şu an defterden mi WhatsApp’tan mı takip ediyorsunuz?",
    ],
  },
  {
    id: "saglik-klinik",
    sectorId: "saglik",
    name: "Sağlık, Diş, Klinik & Estetik",
    badge: "Yüksek Sepet",
    showcaseId: "premium-klinik-saglik",
    templateIds: ["restoran-rezervasyon", "mekan-etkinlik"],
    summary: "Diş klinikleri, güzellik merkezleri ve uzman muayenehaneleri için güven veren hekim vitrini, canlı randevu saat seçimi ve ön değerlendirme formu.",
    layers: [
      { name: "1. Güven & Uzman Vitrini", detail: "Hekim kadrosu, uzmanlık alanları, klinik standartları ve sterilizasyon güven rozetleri." },
      { name: "2. Canlı Randevu & Saat Seçici", detail: "İşlem ve hekime göre uygun gün/saat dilimi seçimi ve anında randevu özeti." },
      { name: "3. İşlem & Ön Bütçe Hesaplama", detail: "Tedavi/bakım paketlerini şeffaf biçimde inceleyip ön görüşme talebi bırakma." },
      { name: "4. Hasta Takip & Hatırlatma", detail: "Randevu teyidi, kontrol hatırlatma ve WhatsApp danışma hattı." },
    ],
    painPoints: [
      "Mesai dışında web sitesine giren hastaların randevu alamadan çıkması",
      "Instagram’dan gelen tekrarlayan fiyat ve uygun saat sorularının sekreterliği kilitlemesi",
    ],
    discoveryQuestions: [
      "Hastalarınız en çok hangi işlemler için akşam saatlerinde mesaj atıyor?",
      "Birden fazla hekim/uzman için ayrı takvim ve ön görüşme formu gerekiyor mu?",
    ],
  },
  {
    id: "sanayi-uretim",
    sectorId: "sanayi",
    name: "Sanayi, Makine & B2B Üretim",
    badge: "B2B Yüksek Değer",
    showcaseId: "premium-sanayi-b2b",
    templateIds: ["sanayi-servis-emri", "sanayi-garanti-onay", "sanayi-bayi-portal"],
    summary: "İmalatçılar, makine servisleri ve teknik ekipman tedarikçileri için teknik katalog, fotoğraflı servis iş emri ve B2B teklif portalı.",
    layers: [
      { name: "1. Teknik Ürün & Spesifikasyon Kataloğu", detail: "Ölçü, malzeme, basınç/güç ve sertifika filtreli mühendislik ürün vitrini." },
      { name: "2. Anlık B2B Teklif (RFQ) Katmanı", detail: "Adet kademesine göre iskonto, termin tahmini ve tek tık kurumsal teklif talebi." },
      { name: "3. Servis İş Emri & Garanti Katmanı", detail: "Fotoğraflı arıza kaydı, müşteri dijital onayı ve garanti takibi." },
      { name: "4. Bayi Sipariş & Cari Özeti", detail: "Bayilerin PDF katalog yerine güncel stok ve fiyatla sipariş geçmesi." },
    ],
    painPoints: [
      "Eski PDF katalogların güncel fiyat/stok göstermemesi ve e-posta ile teklif gecikmesi",
      "Servis teknisyenlerinin iş emri ve müşteri onayını kâğıt formla kaybetmesi",
    ],
    discoveryQuestions: [
      "Bayileriniz veya kurumsal müşterileriniz teklif isterken kaç gün bekliyor?",
      "Saha servis ekibinizde fotoğraflı teslim/garanti onayına ihtiyaç var mı?",
    ],
  },
  {
    id: "emlak-insaat",
    sectorId: "emlak",
    name: "Emlak, Gayrimenkul & İnşaat",
    badge: "Prestij Vitrin",
    showcaseId: "premium-emlak-vitrin",
    templateIds: ["mekan-etkinlik"],
    summary: "Müteahhitler ve gayrimenkul ofisleri için ilan portalı bağımlılığını azaltan prestijli portföy, ödeme planı hesaplayıcı ve yerinde sunum randevusu.",
    layers: [
      { name: "1. Mimari Proje & Portföy Vitrini", detail: "Oda sayısı, ilçe, metrekare ve teslim durumuna göre anlık portföy filtreleme." },
      { name: "2. Peşinat & Taksit Hesaplayıcı", detail: "Müşterinin bütçesine göre peşinat, vade ve aylık taksit simülasyonu." },
      { name: "3. Yerinde Gösterim Randevusu", detail: "İlgilenilen portföy için doğrudan danışmana gün/saat randevusu oluşturma." },
      { name: "4. Yatırımcı & Kurumsal Güven Katmanı", detail: "Tamamlanan projeler, kat planları ve konum avantajları." },
    ],
    painPoints: [
      "Sadece ilan portallarına bağlı kalıp kendi marka kimliğini ve projelerini öne çıkaramama",
      "Müşterinin ödeme planını göremeden telefon açmaktan çekinmesi",
    ],
    discoveryQuestions: [
      "Aktif kaç proje veya portföyünüzü kendi markanızla yatırımcılara sunmak istiyorsunuz?",
      "Peşinat/vade hesaplayıcı veya yabancı yatırımcı için çoklu dil ihtiyacı var mı?",
    ],
  },
  {
    id: "eticaret-perakende",
    sectorId: "eticaret",
    name: "Butik Perakende & E-Ticaret",
    badge: "Doğrudan Satış",
    showcaseId: "premium-eticaret-vitrin",
    templateIds: ["firin-on-siparis", "kafe-gel-al"],
    summary: "Moda, kozmetik, gıda ve tasarım markaları için pazaryeri komisyonsuz, hikâye odaklı butik mağaza, varyant seçici ve hızlı sepet.",
    layers: [
      { name: "1. Editoryal Koleksiyon Vitrini", detail: "Kategori filtreli, marka hikâyesini öne çıkaran premium ürün kartları." },
      { name: "2. Beden / Renk Varyant & Stok Katmanı", detail: "Tek dokunuşla varyant seçimi, kargo eşiği ve kalan stok göstergesi." },
      { name: "3. Hızlı Sepet & Sipariş Özeti", detail: "Adet güncelleme, ücretsiz kargo çubuğu ve tek adımda sipariş onayı." },
      { name: "4. Kampanya & WhatsApp Destek", detail: "Sezon indirimi kupon kodu ve doğrudan marka danışmanına erişim." },
    ],
    painPoints: [
      "Pazaryerlerinde yüksek komisyon ve müşteri verisini sahiplenememe",
      "Instagram DM üzerinden beden/stok sormaktan siparişin yarım kalması",
    ],
    discoveryQuestions: [
      "Satışlarınızın yüzde kaçı Instagram DM veya pazaryerlerinden geliyor?",
      "En çok satan 20 ürününüz için komisyonsuz kendi mağaza vitrininiz olsun ister misiniz?",
    ],
  },
  {
    id: "egitim-akademi",
    sectorId: "egitim",
    name: "Eğitim, Kurs & Akademi",
    badge: "Kayıt Dönüşümü",
    showcaseId: "premium-klinik-saglik",
    templateIds: ["mekan-etkinlik", "restoran-rezervasyon"],
    summary: "Dil okulları, sınav kursları, sanat/spor akademileri için program kataloğu, seviye/deneme dersi randevusu ve veli bilgilendirme akışı.",
    layers: [
      { name: "1. Program & Müfredat Vitrini", detail: "Yaş grubu ve seviyeye göre ders programları, eğitmen profilleri ve başarı hikâyeleri." },
      { name: "2. Ücretsiz Deneme Dersi Randevusu", detail: "Veli/öğrencinin 30 saniyede uygun saat seçip deneme dersi ayırtması." },
      { name: "3. Dönem Ücreti & Taksit Özeti", detail: "Şeffaf eğitim paketi seçenekleri ve erken kayıt avantajları." },
      { name: "4. Veli İletişim & Duyuru Katmanı", detail: "Sık sorulan sorular, servis/konum bilgisi ve tek tık iletişim." },
    ],
    painPoints: [
      "Kayıt dönemlerinde velilerin program ve saat bilgisini bulamayıp aramaktan vazgeçmesi",
      "Deneme dersi taleplerinin dağınık notlarda takipsiz kalması",
    ],
    discoveryQuestions: [
      "Yeni öğrenci kayıtlarınız daha çok deneme dersi veya seviye tespiti sonrası mı kesinleşiyor?",
      "Kaç farklı yaş grubu veya branş için ayrı program sayfası gerekiyor?",
    ],
  },
  {
    id: "lojistik-servis",
    sectorId: "hizmet",
    name: "Lojistik, Teknik Servis & Saha",
    badge: "Operasyon Hızı",
    showcaseId: "premium-sanayi-b2b",
    templateIds: ["sanayi-servis-emri", "sanayi-garanti-onay", "sanayi-barkod-stok"],
    summary: "Teknik servisler, iklimlendirme/asansör bakım firmaları ve filo/lojistik işletmeleri için arıza kaydı, fotoğraflı iş emri ve müşteri onay ekranı.",
    layers: [
      { name: "1. Hızlı Servis / Teklif Talep Katmanı", detail: "Cihaz/plaka/adres bilgisiyle 1 dakikada arıza veya nakliye talebi oluşturma." },
      { name: "2. Saha İş Emri & Kontrol Listesi", detail: "Teknisyenin yapılan işlemleri, değişen parçaları ve fotoğrafları işaretlemesi." },
      { name: "3. Müşteri Onay & Garanti Katmanı", detail: "İşlem sonunda şeffaf tutar onayı ve dijital garanti kaydı." },
      { name: "4. Periyodik Bakım Takibi", detail: "Bir sonraki bakım tarihini kayıt altına alıp düzenli gelir oluşturma." },
    ],
    painPoints: [
      "Müşterinin 'servisim ne aşamada' diye günde onlarca kez telefon etmesi",
      "Saha teknisyeninin kâğıt formunun ofise geç ulaşması ve fatura gecikmesi",
    ],
    discoveryQuestions: [
      "Günlük kaç servis veya teslimat işini telefonla koordine ediyorsunuz?",
      "Müşterilere işlem öncesi fiyat onayı ve garanti belgesi sunuyor musunuz?",
    ],
  },
]);

// ==================== 3) 6 PREMİUM VİTRİN TASARIMI (MÜŞTERİYE ÖRNEKLERLE GÖSTERİM) ====================
export const PREMIUM_SHOWCASES = Object.freeze([
  {
    id: "premium-oto-parca-ai",
    title: "Oto Yedek Parça AI Asistan & Sanayi B2B",
    badge: "Flagship · Sanayi Özel",
    sector: "oto",
    category: "sanayi",
    categoryLabel: "Oto Yedek Parça · AI",
    targetKind: "app",
    suggestedPackId: "web-pwa",
    accentDefault: "#d97706",
    styleTag: "Industrial Pro · Koyu Karbon & Kehribar",
    estimatedMinutes: 20,
    summary: "Sanayi bölgesi oto parça satıcıları için doğal Türkçe konuşan Yapay Zekâ Parça Asistanı, şasi/OEM çapraz referans, raf stok ve usta/bayi teklif sepeti.",
    highlights: ["Canlı AI Parça Asistanı", "Araç + OEM + Şasi Sorgu", "3 Kalite Kademesi & Raf Stok", "Usta/Bayi İskontolu Teklif Sepeti"],
    defaultScope: "Yapay zekâ destekli parça bulma asistanı, marka-model-OEM uyumluluk arama, orijinal/muadil/ekonomik 3 fiyat kademesi, raf stok göstergesi ve usta/bayi teklif sepeti.",
    defaultExclusions: "Aynı görüşmede mevcut muhasebe/Logo/Mikro ERP çift yönlü canlı senkronu ve kargo barkod yazıcı sürücüsü dahil değildir.",
  },
  {
    id: "premium-editorial-gastro",
    title: "Lüks Kafe & Fine Dining Deneyim Sitesi",
    badge: "Editoryal Premium",
    sector: "restoran",
    category: "kafe-restoran",
    categoryLabel: "Gastronomi · Editoryal",
    targetKind: "site",
    suggestedPackId: "kurumsal-web",
    accentDefault: "#92400e",
    styleTag: "Warm Editorial · Krem & Kavrulmuş Kahve",
    estimatedMinutes: 15,
    summary: "Butik kahve kavurucuları ve şef restoranları için editoryal tipografi, kategori/alerjen filtreli dijital menü, masa rezervasyonu ve tadım sepeti.",
    highlights: ["Editoryal Hero & Marka Hikâyesi", "İnteraktif QR Menü & Alerjen", "Masa Rezervasyon Formu", "Canlı Masa Özeti Sepeti"],
    defaultScope: "Editoryal marka vitrini, mobil QR menü, alerjen etiketleri, online masa rezervasyonu ve tek dokunuşla konum/WhatsApp erişimi.",
    defaultExclusions: "Aynı görüşmede yazarkasa POS entegrasyonu ve çok şubeli stok ERP dahil değildir.",
  },
  {
    id: "premium-klinik-saglik",
    title: "Modern Klinik & Sağlık Randevu Platformu",
    badge: "Swiss Clinical",
    sector: "saglik",
    category: "hizmet",
    categoryLabel: "Sağlık & Klinik",
    targetKind: "randevu",
    suggestedPackId: "web-pwa",
    accentDefault: "#0d9488",
    styleTag: "Swiss Clean · Beyaz & Klinik Turkuaz",
    estimatedMinutes: 15,
    summary: "Diş klinikleri, estetik merkezleri ve özel muayenehaneler için hekim seçimi, canlı randevu saat takvimi ve şeffaf işlem ön bilgilendirmesi.",
    highlights: ["Uzman Hekim Filtresi", "Canlı Gün & Saat Seçici", "İşlem Ön Bütçe Hesaplama", "Anında Randevu Kodu"],
    defaultScope: "Klinik kurumsal vitrin, uzman hekim kartları, işlem bazlı canlı randevu saat seçici ve hasta ön bilgi formu.",
    defaultExclusions: "Aynı görüşmede e-Nabız/HBYS resmi entegrasyonu ve medikal görüntüleme (PACS) dahil değildir.",
  },
  {
    id: "premium-sanayi-b2b",
    title: "Sanayi & Fabrika B2B Katalog + RFQ Portalı",
    badge: "Mühendislik B2B",
    sector: "sanayi",
    category: "sanayi",
    categoryLabel: "Sanayi & İmalat",
    targetKind: "app",
    suggestedPackId: "web-pwa",
    accentDefault: "#1d4ed8",
    styleTag: "Precision Slate · Mühendislik Mavi",
    estimatedMinutes: 18,
    summary: "Üreticiler ve teknik toptancılar için ölçü/standart filtreli ürün kataloğu, adet kademeli B2B teklif (RFQ) hesaplayıcı ve termin takibi.",
    highlights: ["Teknik Ölçü & Standart Filtre", "Adet Kademeli Otomatik İskonto", "Kurumsal RFQ Teklif Sepeti", "ISO / Sertifika Güven Bandı"],
    defaultScope: "Teknik ürün kataloğu, kademeli B2B fiyat/iskonto hesaplayıcı, toplu teklif talep formu ve bayi bilgi ekranı.",
    defaultExclusions: "Aynı görüşmede ERP üretim planlama (MRP) ve e-Fatura entegrasyonu dahil değildir.",
  },
  {
    id: "premium-emlak-vitrin",
    title: "Mimari Emlak & Proje Portföy Vitrini",
    badge: "Mimari Minimal",
    sector: "emlak",
    category: "hizmet",
    categoryLabel: "Emlak & İnşaat",
    targetKind: "site",
    suggestedPackId: "kurumsal-web",
    accentDefault: "#1e293b",
    styleTag: "Architectural · Antrasit & Kum Taşı",
    estimatedMinutes: 15,
    summary: "Gayrimenkul ofisleri ve inşaat projeleri için ilçe/oda filtreli portföy vitrini, canlı peşinat/taksit hesaplayıcı ve yerinde gösterim randevusu.",
    highlights: ["Anlık Oda & Bölge Filtresi", "Canlı Peşinat & Taksit Simülatörü", "Portföy Karşılaştırma", "Yerinde Gösterim Randevusu"],
    defaultScope: "Markalı proje ve portföy vitrini, interaktif ödeme planı hesaplayıcı ve danışman randevu formu.",
    defaultExclusions: "Aynı görüşmede tapu/kadastro entegrasyonu ve üçüncü parti ilan portalı otomatik XML aktarımı dahil değildir.",
  },
  {
    id: "premium-eticaret-vitrin",
    title: "Butik Marka & Premium E-Ticaret Mağazası",
    badge: "Luxury Commerce",
    sector: "eticaret",
    category: "eticaret",
    categoryLabel: "Perakende & E-Ticaret",
    targetKind: "eticaret",
    suggestedPackId: "eticaret-pro",
    accentDefault: "#7c2d12",
    styleTag: "Luxury Stone · Sıcak Taş & Siyah",
    estimatedMinutes: 16,
    summary: "Komisyonsuz doğrudan satış yapan markalar için koleksiyon filtreli vitrin, renk/beden varyant seçimi, ücretsiz kargo çubuğu ve canlı sepet.",
    highlights: ["Kategori & Koleksiyon Filtresi", "Canlı Beden / Varyant Seçimi", "Ücretsiz Kargo İlerleme Çubuğu", "Tek Adımda Sipariş Özeti"],
    defaultScope: "Markalı e-ticaret vitrini, varyant/stok yönetimi, kampanya kuponu ve hızlı sepet/sipariş özeti.",
    defaultExclusions: "Aynı görüşmede çoklu kargo entegrasyonu ve sanal POS canlı banka onayı dahil değildir.",
  },
]);

export function findPremiumShowcase(idOrHint) {
  const raw = String(idOrHint || "").trim();
  return PREMIUM_SHOWCASES.find((p) => p.id === raw) || null;
}

// ==================== 4) FLAGSHIP: SANAYİ OTO YEDEK PARÇA AI ASİSTAN UYGULAMASI ====================
function renderAutoPartsAiApp(deal, { prompt = "", additions = [], brandColor = "", version = 1 } = {}) {
  const brand = deal.customer_name || deal.customerName || "Anadolu Oto Yedek Parça";
  const phone = deal.phone || "0212 555 01 44";
  const accent = safeColor(brandColor || deal.brand_colors || "#d97706", "#d97706");
  const rawNotes = [deal.brief || "", prompt || "", ...(additions || [])]
    .map((s) => String(s || "").trim())
    .filter((s) => s && !/^hazır şablon/i.test(s));
  const noteText = Array.from(new Set(rawNotes)).slice(-2).join(" · ");
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(brand)} — Yapay Zekâ Oto Parça Asistanı & B2B</title>
<style>
  :root{
    --accent:${accent};--accent-soft:color-mix(in srgb,var(--accent) 14%,transparent);
    --bg:#0b1120;--panel:#111a2e;--card:#ffffff;--surface:#f8fafc;
    --ink:#0f172a;--muted:#475569;--line:#e2e8f0;--dark-line:rgba(148,163,184,.2);
    --ok:#059669;--warn:#d97706;--danger:#dc2626;
  }
  *{box-sizing:border-box}
  body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Inter","Segoe UI",Roboto,sans-serif;background:var(--surface);color:var(--ink);line-height:1.5}
  .num{font-variant-numeric:tabular-nums}
  .hero-shell{background:radial-gradient(circle at 85% 15%,color-mix(in srgb,var(--accent) 28%,transparent),transparent 52%),linear-gradient(160deg,#0b1120 0%,#13203b 100%);color:#f8fafc;padding:0 0 28px}
  header{max-width:1180px;margin:0 auto;padding:16px 20px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;border-bottom:1px solid var(--dark-line)}
  .brand{display:flex;align-items:center;gap:12px}
  .mark{width:42px;height:42px;border-radius:12px;background:var(--accent);color:#fff;display:grid;place-items:center;box-shadow:0 8px 20px rgba(0,0,0,.28)}
  .brand strong{display:block;font-size:17px;letter-spacing:-.02em}
  .brand small{color:#94a3b8;font-size:12px}
  .top-badges{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
  .dpill{display:inline-flex;align-items:center;gap:6px;padding:5px 11px;border-radius:999px;background:rgba(255,255,255,.08);border:1px solid var(--dark-line);font:600 12px inherit;color:#e2e8f0}
  .hero{max-width:1180px;margin:0 auto;padding:24px 20px 6px;display:grid;grid-template-columns:minmax(0,1.2fr) minmax(300px,.9fr);gap:20px;align-items:center}
  .hero h1{margin:8px 0 10px;font-size:clamp(24px,3.2vw,36px);line-height:1.12;letter-spacing:-.03em}
  .hero p{margin:0;color:#cbd5e1;font-size:14.5px;max-width:580px}
  .kpi-strip{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:16px}
  .kpi-box{background:rgba(255,255,255,.06);border:1px solid var(--dark-line);border-radius:13px;padding:11px 13px}
  .kpi-box b{display:block;font-size:18px;letter-spacing:-.02em;color:#fff}
  .kpi-box small{color:#94a3b8;font-size:11.5px}
  .ai-panel{background:rgba(15,23,42,.86);border:1px solid rgba(255,255,255,.16);border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:10px;box-shadow:0 20px 48px rgba(0,0,0,.35)}
  .ai-head{display:flex;justify-content:space-between;align-items:center;gap:8px}
  .ai-dot{width:8px;height:8px;border-radius:50%;background:#10b981;box-shadow:0 0 0 4px rgba(16,185,129,.22)}
  .ai-feed{max-height:215px;overflow:auto;display:flex;flex-direction:column;gap:8px;padding-right:2px}
  .ai-msg{padding:10px 12px;border-radius:12px;font-size:13px;line-height:1.45}
  .ai-msg.bot{background:rgba(255,255,255,.08);border:1px solid var(--dark-line);color:#f1f5f9}
  .ai-msg.usr{background:var(--accent);color:#fff;align-self:flex-end;max-width:88%}
  .ai-chips{display:flex;gap:6px;flex-wrap:wrap}
  .ai-chip{padding:5px 10px;border-radius:999px;border:1px solid var(--dark-line);background:rgba(255,255,255,.06);color:#e2e8f0;font:600 11.5px inherit;cursor:pointer}
  .ai-chip:hover{border-color:var(--accent);color:#fff}
  .ai-form{display:flex;gap:8px}
  .ai-input{flex:1;min-height:42px;padding:8px 12px;border-radius:11px;border:1px solid var(--dark-line);background:#0f172a;color:#fff;font:13.5px inherit}
  .btn{min-height:40px;padding:0 14px;border-radius:11px;border:1px solid var(--line);background:#fff;color:var(--ink);font:600 13px inherit;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap}
  .btn.primary{background:var(--accent);border-color:var(--accent);color:#fff}
  .btn.ok{background:var(--ok);border-color:var(--ok);color:#fff}
  .btn.sm{min-height:34px;padding:0 11px;font-size:12px}
  main{max-width:1180px;margin:-12px auto 0;padding:0 20px 40px;display:grid;grid-template-columns:minmax(0,1.45fr) minmax(300px,.85fr);gap:18px;align-items:start}
  .card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:18px;box-shadow:0 4px 16px rgba(15,23,42,.05);display:flex;flex-direction:column;gap:14px}
  .card h2{margin:0;font-size:17px;letter-spacing:-.02em}
  .filters{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px}
  .input,.select{width:100%;min-height:42px;padding:8px 11px;border-radius:10px;border:1px solid #cbd5e1;background:#fff;color:var(--ink);font:13.5px inherit}
  .part-list{display:flex;flex-direction:column;gap:10px}
  .part-card{border:1px solid var(--line);border-radius:14px;padding:14px;background:var(--surface);display:flex;flex-direction:column;gap:10px}
  .part-top{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap}
  .tag{display:inline-flex;align-items:center;padding:3px 9px;border-radius:999px;font:700 11px inherit;background:#e2e8f0;color:#1e293b}
  .tag.ok{background:#ecfdf5;color:#047857}
  .tag.warn{background:#fffbeb;color:#b45309}
  .tiers{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
  .tier{border:1px solid var(--line);border-radius:11px;background:#fff;padding:10px;display:flex;flex-direction:column;gap:5px}
  .tier b{font-size:15px}
  .tier small{font-size:11.5px;color:var(--muted)}
  .cart-sticky{position:sticky;top:14px}
  .cart-row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 11px;border:1px solid var(--line);border-radius:11px;background:var(--surface);font-size:13px}
  .sum-rows{display:flex;flex-direction:column;gap:7px;font-size:13.5px}
  .sum-rows div{display:flex;justify-content:space-between}
  .sum-rows .tot{border-top:1px solid var(--line);padding-top:9px;margin-top:4px;font-size:18px;font-weight:800}
  .okbox{padding:12px 14px;border-radius:12px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font:600 13px/1.45 inherit;display:none}
  .ai-match-row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 9px;margin-top:6px;border-radius:9px;background:rgba(255,255,255,.07);border:1px solid var(--dark-line)}
  footer{max-width:1180px;margin:0 auto;padding:14px 20px 28px;color:var(--muted);font-size:12px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px}
  @media(max-width:920px){.hero,main{grid-template-columns:1fr}.tiers{grid-template-columns:1fr}.cart-sticky{position:static}}
</style>
</head>
<body>
<div class="hero-shell">
  <header>
    <div class="brand">
      <div class="mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="3.5"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3m-2.9-7.1-2.1 2.1M7 17l-2.1 2.1m0-14.2L7 7m10 10 2.1 2.1"/></svg>
      </div>
      <div>
        <strong>${esc(brand)}</strong>
        <small>Sanayi Bölgesi Oto Yedek Parça · Yapay Zekâ Uyumluluk & B2B Portalı</small>
      </div>
    </div>
    <div class="top-badges">
      <span class="dpill">Sanayi İçi 45 dk Moto-Kurye</span>
      <span class="dpill">OEM %100 Uyum Garantisi</span>
      <span class="dpill">Tel: ${esc(phone)} · Demo v${version}</span>
    </div>
  </header>

  <section class="hero">
    <div>
      <span class="dpill" style="border-color:var(--accent)">Yapay Zekâ Destekli Yedek Parça Bulucu</span>
      <h1>Şasi, Plaka veya OEM Yazın — 5 Saniyede Doğru Parça & Raf Stoğu</h1>
      <p>${esc(noteText || "Ustalar ve bayiler için orijinal, 1. kalite muadil ve ekonomik alternatifleri tek ekranda karşılaştırın; anında iskonto hesaplayıp kuryeye çıkarın.")}</p>
      <div class="kpi-strip">
        <div class="kpi-box"><b class="num">48.500+</b><small>OEM Çapraz Referans</small></div>
        <div class="kpi-box"><b class="num">3 Kademe</b><small>Orijinal · Muadil · Eko</small></div>
        <div class="kpi-box"><b class="num">45 dk</b><small>Sanayi İçi Teslimat</small></div>
      </div>
    </div>

    <div class="ai-panel" aria-label="Yapay Zekâ Parça Asistanı">
      <div class="ai-head">
        <div style="display:flex;align-items:center;gap:8px"><span class="ai-dot"></span><b>${esc(brand)} AI Parça Asistanı</b></div>
        <span class="dpill" style="font-size:11px">7/24 Usta Hattı</span>
      </div>
      <div class="ai-feed" id="ai-feed">
        <div class="ai-msg bot">Merhaba usta! Araç marka/model, OEM kodu veya şasi (VIN) numarasını yaz; uyumlu parçaları, raf stoğunu ve 3 fiyat kademesini hemen çıkarayım.</div>
      </div>
      <div class="ai-chips" id="ai-chips">
        <button type="button" class="ai-chip" data-q="2018 Passat 1.6 TDI ön fren balata ve disk">Passat 1.6 TDI ön fren</button>
        <button type="button" class="ai-chip" data-q="Fiat Egea 1.3 Multijet bakım filtre seti">Egea 1.3 bakım seti</button>
        <button type="button" class="ai-chip" data-q="Renault Megane 4 debriyaj baskı balata">Megane 4 debriyaj</button>
        <button type="button" class="ai-chip" data-q="OEM 5Q0698151B uyumlu balata">OEM 5Q0698151B</button>
      </div>
      <form class="ai-form" id="ai-form">
        <input class="ai-input" id="ai-q" aria-label="AI parça asistanına sor" placeholder="Örn. 2019 Corolla ön amortisör veya OEM kodu…">
        <button type="submit" class="btn primary">Bul</button>
      </form>
    </div>
  </section>
</div>

<main>
  <section class="card" aria-label="Araç ve OEM Parça Kataloğu">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
      <h2>Araç / Şasi / OEM Canlı Stok Kataloğu</h2>
      <span class="tag ok" id="res-count">8 parça grubu</span>
    </div>
    <div class="filters">
      <input class="input" id="f-q" aria-label="OEM, şasi veya parça ara" placeholder="OEM, parça adı veya şasi (WVW…) ara…">
      <select class="select" id="f-brand" aria-label="Araç markası">
        <option value="">Tüm Markalar</option>
        <option value="Volkswagen">Volkswagen / Audi / Seat</option>
        <option value="Fiat">Fiat / Tofaş</option>
        <option value="Renault">Renault / Dacia</option>
        <option value="Ford">Ford / Ticari</option>
        <option value="Toyota">Toyota / Japon</option>
      </select>
      <select class="select" id="f-cat" aria-label="Parça grubu">
        <option value="">Tüm Gruplar</option>
        <option value="Fren">Fren Sistemi</option>
        <option value="Bakım">Periyodik Bakım & Filtre</option>
        <option value="Debriyaj">Debriyaj & Aktarma</option>
        <option value="Süspansiyon">Süspansiyon & Ön Takım</option>
        <option value="Motor">Motor & Triger</option>
      </select>
    </div>
    <div class="part-list" id="part-list"></div>
  </section>

  <aside class="card cart-sticky" aria-label="Usta ve Bayi Teklif Sepeti">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
      <h2>Usta / Bayi Teklif Sepeti</h2>
      <span class="tag warn" id="cart-badge">0 kalem</span>
    </div>
    <label style="font-size:12px;font-weight:600;color:var(--muted)">Müşteri / İskonto Kademesi
      <select class="select" id="tier-disc" style="margin-top:5px">
        <option value="0">Perakende Liste Fiyatı (%0)</option>
        <option value="12" selected>Anlaşmalı Usta / Servis (-%12)</option>
        <option value="20">Toptan Sanayi Bayisi (-%20)</option>
      </select>
    </label>
    <div class="part-list" id="cart-items">
      <div style="font-size:13px;color:var(--muted);padding:10px;background:var(--surface);border-radius:10px">Soldan veya AI Asistan’dan parça seçerek anında teklif oluşturun.</div>
    </div>
    <div class="sum-rows num">
      <div><span>Liste Toplamı</span><span id="c-list">0,00 ₺</span></div>
      <div><span>Usta/Bayi İskontosu</span><span id="c-disc" style="color:var(--ok)">0,00 ₺</span></div>
      <div><span>Ara Toplam</span><span id="c-net">0,00 ₺</span></div>
      <div><span>KDV (%20)</span><span id="c-vat">0,00 ₺</span></div>
      <div class="tot"><span>Genel Toplam</span><span id="c-tot">0,00 ₺</span></div>
    </div>
    <div style="display:flex;flex-direction:column;gap:8px">
      <button type="button" class="btn ok" id="btn-order">Sanayi Kuryesiyle Hazırla / Onayla</button>
      <div style="display:flex;gap:8px">
        <button type="button" class="btn sm" style="flex:1" id="btn-copy">WhatsApp Teklifi Kopyala</button>
        <button type="button" class="btn sm" id="btn-clear">Temizle</button>
      </div>
    </div>
    <div class="okbox" id="cart-ok"></div>
  </aside>
</main>

<footer>
  <span>${esc(brand)} · Sanayi Bölgesi Yapay Zekâ Oto Parça & B2B Platformu</span>
  <span>Gitmapp Saha Satış İnteraktif Premium Demosu · Çevrimdışı uyumlu</span>
</footer>

<script>
const PARTS = [
  { id:"p1", brand:"Volkswagen", models:"Passat B8 · Golf 7 · Tiguan · Octavia (1.6 TDI / 1.5 TSI)", cat:"Fren", oem:"5Q0698151B", vin:"WVW", name:"Ön Fren Balata Takımı (Fişli)", rack:"Raf A-14", stock:18,
    tiers:[{k:"Orijinal", m:"VW AG Genuine", p:3450}, {k:"1. Kalite Muadil", m:"Bosch / Brembo", p:1890}, {k:"Ekonomik", m:"Kale / MGA", p:1190}] },
  { id:"p2", brand:"Volkswagen", models:"Passat B8 · Golf 7 · Superb (312mm Hava Kanallı)", cat:"Fren", oem:"1K0615301AA", vin:"WVW", name:"Ön Fren Diski Takımı (2 Adet)", rack:"Raf A-16", stock:9,
    tiers:[{k:"Orijinal", m:"VW AG Genuine", p:5600}, {k:"1. Kalite Muadil", m:"Brembo Coated", p:3480}, {k:"Ekonomik", m:"Ferodo Eco", p:2390}] },
  { id:"p3", brand:"Fiat", models:"Egea · Doblo · Fiorino (1.3 / 1.6 Multijet)", cat:"Bakım", oem:"71754237-SET", vin:"ZFA", name:"4'lü Periyodik Bakım Filtre Seti (Yağ+Hava+Polen+Mazot)", rack:"Raf B-04", stock:32,
    tiers:[{k:"Orijinal", m:"Opar / Mopar", p:2650}, {k:"1. Kalite Muadil", m:"Mann-Filter", p:1920}, {k:"Ekonomik", m:"Filtron", p:1340}] },
  { id:"p4", brand:"Renault", models:"Megane 4 · Clio 5 · Talisman (1.5 dCi / 1.3 TCe)", cat:"Debriyaj", oem:"302050901R", vin:"VF1", name:"Debriyaj Baskı Balata & Hidrolik Bilya Seti", rack:"Raf C-09", stock:6,
    tiers:[{k:"Orijinal", m:"Mais Genuine", p:11400}, {k:"1. Kalite Muadil", m:"LuK / Valeo", p:7850}, {k:"Ekonomik", m:"Sachs Service", p:6490}] },
  { id:"p5", brand:"Ford", models:"Transit Custom · Tourneo · Focus 3 (2.0 EcoBlue / 1.5 TDCi)", cat:"Motor", oem:"GK2Q-6K288-AA", vin:"WF0", name:"Triger Kayış & Devirdaim Komple Seti", rack:"Raf D-02", stock:11,
    tiers:[{k:"Orijinal", m:"Ford FoMoCo", p:8900}, {k:"1. Kalite Muadil", m:"INA / Continental", p:5750}, {k:"Ekonomik", m:"Dayco Kit", p:4450}] },
  { id:"p6", brand:"Toyota", models:"Corolla E210 · C-HR · Auris (1.6 / 1.8 Hybrid)", cat:"Süspansiyon", oem:"48510-02A40", vin:"NMT", name:"Ön Amortisör Takımı (Sağ + Sol)", rack:"Raf E-11", stock:7,
    tiers:[{k:"Orijinal", m:"Toyota Genuine", p:7600}, {k:"1. Kalite Muadil", m:"KYB Excel-G", p:4680}, {k:"Ekonomik", m:"Monroe", p:3590}] },
  { id:"p7", brand:"Fiat", models:"Egea · Linea · Punto (1.3 / 1.4)", cat:"Süspansiyon", oem:"51939957", vin:"ZFA", name:"Ön Salıncak Rotilli & Z-Rot Takımı", rack:"Raf E-05", stock:15,
    tiers:[{k:"Orijinal", m:"Opar", p:3950}, {k:"1. Kalite Muadil", m:"Teknorot / Lemförder", p:2480}, {k:"Ekonomik", m:"Ayd", p:1790}] },
  { id:"p8", brand:"Renault", models:"Clio 4 · Megane 4 · Duster (1.5 dCi)", cat:"Bakım", oem:"152095084R-5W30", vin:"VF1", name:"5W-30 DPF Motor Yağı (5L) + Filtre Paketi", rack:"Raf B-12", stock:24,
    tiers:[{k:"Orijinal", m:"Elf Evolution + Mais", p:3150}, {k:"1. Kalite Muadil", m:"Castrol Edge + Mann", p:2690}, {k:"Ekonomik", m:"Motul / Filtron", p:2150}] },
];

const fmt = (n) => Number(n || 0).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";
const cart = [];

function renderParts() {
  const q = document.getElementById("f-q").value.trim().toLowerCase();
  const br = document.getElementById("f-brand").value;
  const ct = document.getElementById("f-cat").value;
  const rows = PARTS.filter((p) => {
    if (br && p.brand !== br) return false;
    if (ct && p.cat !== ct) return false;
    if (q) {
      const hay = (p.brand + " " + p.models + " " + p.cat + " " + p.oem + " " + p.vin + " " + p.name).toLowerCase();
      if (!q.split(/\\s+/).every((tok) => hay.includes(tok))) return false;
    }
    return true;
  });
  document.getElementById("res-count").textContent = rows.length + " parça grubu";
  document.getElementById("part-list").innerHTML = rows.length ? rows.map((p) =>
    '<article class="part-card">' +
      '<div class="part-top">' +
        '<div><b>' + p.name + '</b><div style="font-size:12.5px;color:#475569;margin-top:2px">' + p.brand + ' · ' + p.models + '</div></div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
          '<span class="tag num">OEM: ' + p.oem + '</span>' +
          '<span class="tag ' + (p.stock <= 7 ? 'warn' : 'ok') + '">' + p.rack + ' · ' + p.stock + ' adet</span>' +
        '</div>' +
      '</div>' +
      '<div class="tiers">' +
        p.tiers.map((t, idx) =>
          '<div class="tier"><small>' + t.k + ' · ' + t.m + '</small><b class="num">' + fmt(t.p) + '</b>' +
          '<button type="button" class="btn sm ' + (idx === 1 ? 'primary' : '') + '" data-add="' + p.id + '" data-t="' + idx + '">+ Teklife Ekle</button></div>'
        ).join("") +
      '</div>' +
    '</article>'
  ).join("") : '<div style="padding:18px;text-align:center;color:#475569">Aramaya uyan parça bulunamadı; üstteki AI Asistan’a yazın veya filtreyi temizleyin.</div>';
}

function renderCart() {
  const discPct = Number(document.getElementById("tier-disc").value || 0);
  const itemsEl = document.getElementById("cart-items");
  document.getElementById("cart-badge").textContent = cart.length + " kalem";
  if (!cart.length) {
    itemsEl.innerHTML = '<div style="font-size:13px;color:#475569;padding:10px;background:#f8fafc;border-radius:10px">Soldan veya AI Asistan’dan parça seçerek anında teklif oluşturun.</div>';
  } else {
    itemsEl.innerHTML = cart.map((c, i) =>
      '<div class="cart-row"><div><b>' + c.name + '</b><div style="font-size:11.5px;color:#475569">' + c.oem + ' · ' + c.tierLabel + ' (' + c.rack + ')</div></div>' +
      '<div style="display:flex;align-items:center;gap:8px"><b class="num">' + fmt(c.price) + '</b><button type="button" class="btn sm" data-rm="' + i + '">×</button></div></div>'
    ).join("");
  }
  const listSum = cart.reduce((s, x) => s + x.price, 0);
  const discAmt = listSum * (discPct / 100);
  const net = listSum - discAmt;
  const vat = net * 0.2;
  const tot = net + vat;
  document.getElementById("c-list").textContent = fmt(listSum);
  document.getElementById("c-disc").textContent = "− " + fmt(discAmt);
  document.getElementById("c-net").textContent = fmt(net);
  document.getElementById("c-vat").textContent = fmt(vat);
  document.getElementById("c-tot").textContent = fmt(tot);
}

function addPart(pid, tIdx) {
  const p = PARTS.find((x) => x.id === pid);
  if (!p) return;
  const t = p.tiers[tIdx] || p.tiers[1];
  cart.push({ id: p.id, name: p.name, oem: p.oem, rack: p.rack, tierLabel: t.k + " (" + t.m + ")", price: t.p });
  document.getElementById("cart-ok").style.display = "none";
  renderCart();
}

function askAi(query) {
  const q = String(query || "").trim();
  if (!q) return;
  const feed = document.getElementById("ai-feed");
  feed.innerHTML += '<div class="ai-msg usr">' + q.replace(/</g, "&lt;") + '</div>';
  const tokens = q.toLowerCase().replace(/[^a-z0-9çğıöşü]+/gi, " ").split(/\\s+/).filter((t) => t.length >= 2);
  const scored = PARTS.map((p) => {
    const hay = (p.brand + " " + p.models + " " + p.cat + " " + p.oem + " " + p.vin + " " + p.name).toLowerCase();
    const hits = tokens.filter((t) => hay.includes(t)).length;
    return { p, hits };
  }).filter((x) => x.hits > 0).sort((a, b) => b.hits - a.hits).slice(0, 3);
  const matches = scored.length ? scored.map((x) => x.p) : [PARTS[0], PARTS[2]];
  const htmlRows = matches.map((p) => {
    const best = p.tiers[1];
    return '<div class="ai-match-row"><div><b>' + p.name + '</b><div style="font-size:11px;color:#cbd5e1">OEM ' + p.oem + ' · ' + p.rack + ' (' + p.stock + ' adet) · ' + best.m + ' ' + fmt(best.p) + '</div></div>' +
      '<button type="button" class="btn sm primary" data-add="' + p.id + '" data-t="1">+ Ekle</button></div>';
  }).join("");
  feed.innerHTML += '<div class="ai-msg bot"><b>' + matches.length + ' uyumlu parça buldum:</b>' + htmlRows + '</div>';
  feed.scrollTop = feed.scrollHeight;
}

document.getElementById("f-q").oninput = renderParts;
document.getElementById("f-brand").onchange = renderParts;
document.getElementById("f-cat").onchange = renderParts;
document.getElementById("tier-disc").onchange = renderCart;
document.addEventListener("click", (e) => {
  const addBtn = e.target.closest("[data-add]");
  if (addBtn) { addPart(addBtn.dataset.add, Number(addBtn.dataset.t)); return; }
  const rmBtn = e.target.closest("[data-rm]");
  if (rmBtn) { cart.splice(Number(rmBtn.dataset.rm), 1); renderCart(); return; }
  const chip = e.target.closest("[data-q]");
  if (chip) { askAi(chip.dataset.q); return; }
});
document.getElementById("ai-form").onsubmit = (e) => {
  e.preventDefault();
  const inp = document.getElementById("ai-q");
  askAi(inp.value);
  inp.value = "";
};
document.getElementById("btn-clear").onclick = () => { cart.length = 0; document.getElementById("cart-ok").style.display = "none"; renderCart(); };
document.getElementById("btn-order").onclick = () => {
  if (!cart.length) { addPart("p1", 1); }
  const box = document.getElementById("cart-ok");
  box.style.display = "block";
  box.textContent = "✓ Teklif #OTO-" + Math.floor(1000 + Math.random() * 8999) + " raftan ayrıldı (" + cart.length + " kalem · " + document.getElementById("c-tot").textContent + "). Sanayi içi moto-kurye 45 dk içinde çıkışa hazır.";
};
document.getElementById("btn-copy").onclick = () => {
  const lines = ["${esc(brand)} Parça Teklifi:", ...cart.map((c) => "• " + c.name + " (" + c.oem + " · " + c.tierLabel + "): " + fmt(c.price)), "Genel Toplam (KDV dahil): " + document.getElementById("c-tot").textContent];
  navigator.clipboard?.writeText(lines.join("\\n"));
  const box = document.getElementById("cart-ok");
  box.style.display = "block";
  box.textContent = "✓ WhatsApp teklif metni kopyalandı — ustaya tek dokunuşla gönderebilirsiniz.";
};
renderParts();
renderCart();
</script>
</body>
</html>`;
}

// ==================== 5) DİĞER 5 PREMİUM VİTRİN TASARIMI ====================
function renderEditorialGastro(deal, { brandColor = "", version = 1 } = {}) {
  const brand = deal.customer_name || deal.customerName || "Atelier Roastery & Kitchen";
  const accent = safeColor(brandColor || deal.brand_colors || "#92400e", "#92400e");
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(brand)} — Editoryal Gastronomi & Dijital Menü</title>
<style>
  :root{--accent:${accent};--bg:#faf7f2;--surf:#fff;--ink:#1c1917;--muted:#57534e;--line:#e7e0d5}
  *{box-sizing:border-box}body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Inter",sans-serif;background:var(--bg);color:var(--ink);line-height:1.55}
  header{position:sticky;top:0;z-index:10;background:rgba(250,247,242,.92);backdrop-filter:blur(10px);border-bottom:1px solid var(--line);padding:14px 22px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
  .serif{font-family:Georgia,"Times New Roman",serif;letter-spacing:-.02em}
  main{max-width:1080px;margin:0 auto;padding:28px 20px 44px;display:flex;flex-direction:column;gap:24px}
  .hero{background:linear-gradient(135deg,#1c1917 0%,#292524 100%);color:#faf7f2;border-radius:22px;padding:34px 28px;display:grid;grid-template-columns:1.2fr .8fr;gap:20px;align-items:center}
  .hero h1{margin:8px 0 10px;font-size:clamp(28px,4vw,44px);line-height:1.08}
  .pill{display:inline-flex;padding:5px 12px;border-radius:999px;border:1px solid rgba(255,255,255,.2);font-size:12px;font-weight:600}
  .tabs{display:flex;gap:8px;flex-wrap:wrap}
  .tab,.btn{min-height:42px;padding:0 16px;border-radius:999px;border:1px solid var(--line);background:var(--surf);color:var(--ink);font:600 13.5px inherit;cursor:pointer}
  .tab.on,.btn.primary{background:var(--accent);border-color:var(--accent);color:#fff}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px}
  .card{background:var(--surf);border:1px solid var(--line);border-radius:18px;padding:18px;display:flex;flex-direction:column;gap:10px}
  .price{font-variant-numeric:tabular-nums;font-weight:800;font-size:17px;color:var(--accent)}
  .okbox{padding:12px 14px;border-radius:12px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-weight:600;display:none}
  .input{width:100%;min-height:42px;padding:8px 12px;border-radius:11px;border:1px solid var(--line);font:14px inherit}
  @media(max-width:820px){.hero{grid-template-columns:1fr}}
</style></head><body>
<header><strong class="serif" style="font-size:21px">${esc(brand)}</strong><span style="font-size:12.5px;color:var(--muted)">Editoryal QR Menü & Rezervasyon · v${version}</span></header>
<main>
  <section class="hero">
    <div>
      <span class="pill">Günlük Taze Kavrum & Şef Mutfağı</span>
      <h1 class="serif">Her Fincanda ve Tabakta Özenle Hazırlanan İmza Tatlar</h1>
      <p style="margin:0;color:#d6d3d1">${esc(deal.brief || "Mevsimlik soğuk kahveler, ekşi mayalı fırın ürünleri ve komisyonsuz anında masa rezervasyonu.")}</p>
    </div>
    <div class="card" style="background:#faf7f2;color:var(--ink)">
      <b class="serif" style="font-size:18px">Hızlı Masa Ayırt</b>
      <input class="input" id="r-n" value="Ece Yılmaz" aria-label="Misafir adı">
      <div style="display:flex;gap:8px"><input class="input" id="r-s" value="20:00" aria-label="Saat"><input class="input" id="r-g" value="4 Kişi" aria-label="Kişi sayısı"></div>
      <button type="button" class="btn primary" id="r-go">Rezervasyonu Onayla</button>
      <div class="okbox" id="r-ok"></div>
    </div>
  </section>
  <div class="tabs" id="gtabs"><button class="tab on" data-c="Tümü">Tümü</button><button class="tab" data-c="Soğuk Kahveler">Soğuk Kahveler</button><button class="tab" data-c="İmza Kahveler">İmza Kahveler</button><button class="tab" data-c="Fırın & Tatlı">Fırın & Tatlı</button></div>
  <div class="grid" id="gmenu"></div>
  <div class="card" style="flex-direction:row;justify-content:space-between;align-items:center;flex-wrap:wrap">
    <div><b>Masa Tadım Özeti:</b> <span id="gsum">Henüz ürün seçilmedi</span></div>
    <button type="button" class="btn primary" id="gclear">Özeti Temizle</button>
  </div>
</main>
<script>
const M=[{c:"Soğuk Kahveler",n:"Cold Brew Portakal Kabuklu",d:"18 saat soğuk demleme · ferah narenciye",p:145},{c:"Soğuk Kahveler",n:"Iced Spanish Latte",d:"Çift shot espresso · yoğun süt",p:160},{c:"İmza Kahveler",n:"Cortado Özel Harman",d:"Etiyopya & Kolombiya dengeli kavrum",p:130},{c:"Fırın & Tatlı",n:"Fıstıklı Kruvasan",d:"Sabah fırını · gerçek tereyağlı",p:155},{c:"Fırın & Tatlı",n:"San Sebastian Cheesecake",d:"Belçika çikolata sos ile",p:185}];
let cat="Tümü", bag=[];
function draw(){
  const list=cat==="Tümü"?M:M.filter(x=>x.c===cat);
  document.getElementById("gmenu").innerHTML=list.map(x=>'<div class="card"><small style="color:var(--muted)">'+x.c+'</small><b class="serif" style="font-size:19px">'+x.n+'</b><div style="font-size:13px;color:var(--muted)">'+x.d+'</div><div style="display:flex;justify-content:space-between;align-items:center;margin-top:auto"><span class="price">'+x.p+' ₺</span><button class="btn" data-add="'+x.n+'|'+x.p+'">+ Ekle</button></div></div>').join("");
}
document.getElementById("gtabs").onclick=e=>{const b=e.target.closest("[data-c]");if(!b)return;cat=b.dataset.c;document.querySelectorAll("#gtabs .tab").forEach(t=>t.classList.toggle("on",t===b));draw();};
document.getElementById("gmenu").onclick=e=>{const b=e.target.closest("[data-add]");if(!b)return;const[n,p]=b.dataset.add.split("|");bag.push({n,p:+p});document.getElementById("gsum").textContent=bag.length+" ürün · "+bag.reduce((s,x)=>s+x.p,0)+" ₺";};
document.getElementById("gclear").onclick=()=>{bag=[];document.getElementById("gsum").textContent="Henüz ürün seçilmedi";};
document.getElementById("r-go").onclick=()=>{const o=document.getElementById("r-ok");o.style.display="block";o.textContent="✓ Masa ayrıldı: "+document.getElementById("r-n").value+" · "+document.getElementById("r-s").value+" ("+document.getElementById("r-g").value+")";};
draw();
</script></body></html>`;
}

function renderKlinikShowcase(deal, { brandColor = "", version = 1 } = {}) {
  const brand = deal.customer_name || deal.customerName || "Vera Sağlık & Diş Kliniği";
  const accent = safeColor(brandColor || deal.brand_colors || "#0d9488", "#0d9488");
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(brand)} — Online Randevu & Uzman Kadro</title>
<style>
  :root{--accent:${accent};--bg:#f4f9f9;--surf:#fff;--ink:#0f172a;--muted:#475569;--line:#dbe7e7}
  *{box-sizing:border-box}body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Inter",sans-serif;background:var(--bg);color:var(--ink);line-height:1.55}
  header{background:#fff;border-bottom:1px solid var(--line);padding:14px 22px;display:flex;justify-content:space-between;align-items:center}
  main{max-width:1060px;margin:0 auto;padding:24px 20px 40px;display:flex;flex-direction:column;gap:20px}
  .hero{background:#fff;border:1px solid var(--line);border-radius:20px;padding:28px;display:grid;grid-template-columns:1.1fr .9fr;gap:20px}
  .hero h1{margin:8px 0;font-size:clamp(24px,3.4vw,36px);line-height:1.14;letter-spacing:-.03em}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px}
  .card{background:#fff;border:1px solid var(--line);border-radius:16px;padding:18px;display:flex;flex-direction:column;gap:10px}
  .slots{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
  .slot,.btn{min-height:40px;padding:0 14px;border-radius:10px;border:1px solid var(--line);background:#fff;color:var(--ink);font:600 13px inherit;cursor:pointer}
  .slot.on,.btn.primary{background:var(--accent);border-color:var(--accent);color:#fff}
  .input,.select{width:100%;min-height:42px;padding:8px 12px;border-radius:10px;border:1px solid var(--line);font:14px inherit}
  .okbox{padding:12px;border-radius:12px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-weight:600;display:none}
  @media(max-width:820px){.hero{grid-template-columns:1fr}}
</style></head><body>
<header><b style="font-size:18px;color:var(--accent)">${esc(brand)}</b><span style="font-size:12.5px;color:var(--muted)">Online Randevu · Demo v${version}</span></header>
<main>
  <section class="hero">
    <div>
      <span style="font-size:12px;font-weight:700;color:var(--accent)">7/24 DİJİTAL RANDEVU & ÖN DEĞERLENDİRME</span>
      <h1>Uzman Ekibimizle 30 Saniyede Randevunuzu Planlayın</h1>
      <p style="color:var(--muted)">${esc(deal.brief || "Şeffaf tedavi planı, dijital röntgen değerlendirmesi ve SMS/WhatsApp hatırlatmalı modern klinik deneyimi.")}</p>
      <div class="grid" style="margin-top:16px">
        <div class="card" style="background:var(--bg)"><b>Dt. Selin Arslan</b><small style="color:var(--muted)">Estetik Diş & Gülüş Tasarımı</small></div>
        <div class="card" style="background:var(--bg)"><b>Uzm. Dr. Kerem Kaya</b><small style="color:var(--muted)">İmplant & Cerrahi</small></div>
      </div>
    </div>
    <div class="card" style="background:var(--bg)">
      <b>Canlı Randevu Oluştur</b>
      <select class="select" id="k-srv" aria-label="İşlem seç"><option>İlk Muayene & Dijital Planlama</option><option>Diş Beyazlatma & Estetik</option><option>İmplant Ön Görüşmesi</option></select>
      <input class="input" id="k-name" value="Mert Aydın" aria-label="Hasta adı">
      <div class="slots" id="k-slots">${["10:00", "11:30", "14:00", "15:30", "17:00", "18:30"].map((s, i) => `<button type="button" class="slot ${i === 1 ? "on" : ""}" data-s="${s}">${s}</button>`).join("")}</div>
      <button type="button" class="btn primary" id="k-go">Randevuyu Onayla</button>
      <div class="okbox" id="k-ok"></div>
    </div>
  </section>
</main>
<script>
let slot="11:30";
document.getElementById("k-slots").onclick=e=>{const b=e.target.closest("[data-s]");if(!b)return;slot=b.dataset.s;document.querySelectorAll("#k-slots .slot").forEach(x=>x.classList.toggle("on",x===b));};
document.getElementById("k-go").onclick=()=>{const o=document.getElementById("k-ok");o.style.display="block";o.textContent="✓ Randevu #KL-"+Math.floor(1000+Math.random()*8999)+": "+document.getElementById("k-name").value+" · "+document.getElementById("k-srv").value+" ("+slot+")";};
</script></body></html>`;
}

function renderSanayiB2bShowcase(deal, { brandColor = "", version = 1 } = {}) {
  const brand = deal.customer_name || deal.customerName || "Nordic Hidrolik & Makine B2B";
  const accent = safeColor(brandColor || deal.brand_colors || "#1d4ed8", "#1d4ed8");
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(brand)} — B2B Teknik Katalog & RFQ</title>
<style>
  :root{--accent:${accent};--bg:#f1f5f9;--surf:#fff;--ink:#0f172a;--muted:#475569;--line:#cbd5e1}
  *{box-sizing:border-box}body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Inter",sans-serif;background:var(--bg);color:var(--ink);line-height:1.5}
  header{background:#0f172a;color:#fff;padding:14px 22px;display:flex;justify-content:space-between;align-items:center}
  main{max-width:1100px;margin:0 auto;padding:24px 20px 40px;display:grid;grid-template-columns:1.3fr .8fr;gap:18px}
  .card{background:#fff;border:1px solid var(--line);border-radius:16px;padding:18px;display:flex;flex-direction:column;gap:12px}
  .item{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px;border:1px solid var(--line);border-radius:12px;background:#f8fafc;flex-wrap:wrap}
  .btn{min-height:38px;padding:0 14px;border-radius:10px;border:1px solid var(--line);background:#fff;color:var(--ink);font:600 13px inherit;cursor:pointer}
  .btn.primary{background:var(--accent);border-color:var(--accent);color:#fff}
  .input{width:100%;min-height:40px;padding:8px 11px;border-radius:10px;border:1px solid var(--line);font:14px inherit}
  .okbox{padding:12px;border-radius:11px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-weight:600;display:none}
  @media(max-width:860px){main{grid-template-columns:1fr}}
</style></head><body>
<header><b>${esc(brand)}</b><span style="font-size:12px;color:#94a3b8">ISO 9001 · B2B Teknik Katalog & Anlık RFQ · v${version}</span></header>
<main>
  <section class="card">
    <h2 style="margin:0">Teknik Ürün Kataloğu & Kademeli Fiyat</h2>
    <input class="input" id="sq" aria-label="Ürün kodu veya ölçü ara" placeholder="Kod, bar basıncı veya çap ara (Örn. DN25, 250 Bar)…">
    <div id="slist" style="display:flex;flex-direction:column;gap:9px"></div>
  </section>
  <aside class="card">
    <h2 style="margin:0">Kurumsal RFQ Teklif Özeti</h2>
    <div id="scart" style="font-size:13.5px;color:var(--muted)">Soldan teknik ürün ekleyin (10+ adette otomatik %15 bayi iskontosu).</div>
    <div style="font-size:20px;font-weight:800;font-variant-numeric:tabular-nums" id="stot">0 ₺ + KDV</div>
    <button type="button" class="btn primary" id="sgo">Kurumsal Teklif & Termin İste</button>
    <div class="okbox" id="sok"></div>
  </aside>
</main>
<script>
const P=[{c:"HD-250",n:"Yüksek Basınç Hidrolik Valf DN25 · 250 Bar",p:4200},{c:"PN-080",n:"Pnömatik Silindir ISO 15552 · Ø80x200",p:3150},{c:"FL-400",n:"Paslanmaz 316L Flanşlı Hat Filtresi",p:5400},{c:"RL-6205",n:"Ağır Hizmet Rulman Seti (10'lu Kutu)",p:2850}];
const bag=[];
function draw(){const q=document.getElementById("sq").value.toLowerCase();const rows=P.filter(x=>(x.c+" "+x.n).toLowerCase().includes(q));
document.getElementById("slist").innerHTML=rows.map((x,i)=>'<div class="item"><div><b>'+x.n+'</b><div style="font-size:12px;color:var(--muted)">Kod: '+x.c+' · Stokta · 24 saat sevk</div></div><div style="display:flex;align-items:center;gap:8px"><b>'+x.p.toLocaleString("tr-TR")+' ₺</b><button class="btn primary" data-i="'+P.indexOf(x)+'">+5 Adet</button></div></div>').join("");}
function sum(){const qty=bag.reduce((s,x)=>s+x.q,0);const gross=bag.reduce((s,x)=>s+x.p*x.q,0);const disc=qty>=10?gross*0.15:0;
document.getElementById("scart").innerHTML=bag.length?bag.map(x=>x.c+" × "+x.q+" adet").join("<br>")+(disc?"<br><b style='color:#047857'>%15 Toptan İskonto Uygulandı</b>":""):"Soldan teknik ürün ekleyin.";
document.getElementById("stot").textContent=Math.round(gross-disc).toLocaleString("tr-TR")+" ₺ + KDV";}
document.getElementById("sq").oninput=draw;
document.getElementById("slist").onclick=e=>{const b=e.target.closest("[data-i]");if(!b)return;const x=P[+b.dataset.i];bag.push({...x,q:5});sum();};
document.getElementById("sgo").onclick=()=>{const o=document.getElementById("sok");o.style.display="block";o.textContent="✓ RFQ #B2B-"+Math.floor(1000+Math.random()*8999)+" oluşturuldu · Proforma e-posta ve WhatsApp’a hazır.";};
draw();
</script></body></html>`;
}

function renderEmlakShowcase(deal, { brandColor = "", version = 1 } = {}) {
  const brand = deal.customer_name || deal.customerName || "Ares Mimari & Gayrimenkul";
  const accent = safeColor(brandColor || deal.brand_colors || "#1e293b", "#1e293b");
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(brand)} — Mimari Portföy & Ödeme Planı</title>
<style>
  :root{--accent:${accent};--bg:#f8f7f4;--surf:#fff;--ink:#18181b;--muted:#52525b;--line:#e4e4e7}
  *{box-sizing:border-box}body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Inter",sans-serif;background:var(--bg);color:var(--ink);line-height:1.5}
  header{background:#18181b;color:#fff;padding:15px 22px;display:flex;justify-content:space-between;align-items:center}
  main{max-width:1100px;margin:0 auto;padding:24px 20px 40px;display:flex;flex-direction:column;gap:20px}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px}
  .card{background:#fff;border:1px solid var(--line);border-radius:18px;padding:18px;display:flex;flex-direction:column;gap:10px}
  .btn{min-height:40px;padding:0 15px;border-radius:10px;border:1px solid var(--line);background:#fff;color:var(--ink);font:600 13px inherit;cursor:pointer}
  .btn.primary{background:var(--accent);border-color:var(--accent);color:#fff}
  .okbox{padding:11px;border-radius:10px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-weight:600;display:none}
</style></head><body>
<header><b>${esc(brand)}</b><span style="font-size:12px;color:#a1a1aa">Seçkin Portföy & Ödeme Simülatörü · v${version}</span></header>
<main>
  <div class="grid">
    ${[
      { t: "Bağdat Caddesi Teraslı 3+1", m: "165 m² · Caddeye 2 dk · Otoparklı", p: 18500000 },
      { t: "Kalamış Marina Manzaralı 4+1", m: "215 m² · Akıllı Ev · Hazır Tapu", p: 29400000 },
      { t: "Urla Bağ Evi Müstakil Villa", m: "280 m² · Özel Havuz · 650 m² Arsa", p: 24900000 },
    ].map((x) => `<article class="card"><small style="color:var(--muted)">${x.m}</small><b style="font-size:18px">${x.t}</b><div style="font-size:20px;font-weight:800;font-variant-numeric:tabular-nums">${x.p.toLocaleString("tr-TR")} ₺</div><button type="button" class="btn primary" data-pick="${x.p}|${x.t}">Ödeme Planını Hesapla</button></article>`).join("")}
  </div>
  <section class="card">
    <h2 style="margin:0" id="ep-title">Ödeme Planı Simülatörü · Bağdat Caddesi Teraslı 3+1</h2>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px">
      <label>Peşinat Oranı: <b id="dp-l">%40</b><input type="range" id="dp" min="20" max="70" value="40" style="width:100%"></label>
      <label>Vade (Ay): <b id="mo-l">36 Ay</b><input type="range" id="mo" min="12" max="60" step="6" value="36" style="width:100%"></label>
      <div><small style="color:var(--muted)">Tahmini Aylık Ödeme</small><div id="ep-res" style="font-size:22px;font-weight:800;font-variant-numeric:tabular-nums">—</div></div>
    </div>
    <button type="button" class="btn primary" style="align-self:flex-start" id="ep-book">Yerinde Sunum Randevusu İste</button>
    <div class="okbox" id="ep-ok"></div>
  </section>
</main>
<script>
let price=18500000;
function calc(){const dp=+document.getElementById("dp").value, mo=+document.getElementById("mo").value;
document.getElementById("dp-l").textContent="%"+dp; document.getElementById("mo-l").textContent=mo+" Ay";
const rem=price*(1-dp/100); document.getElementById("ep-res").textContent=Math.round(rem/mo).toLocaleString("tr-TR")+" ₺ / ay (Peşinat: "+Math.round(price*dp/100).toLocaleString("tr-TR")+" ₺)";}
document.addEventListener("click",e=>{const b=e.target.closest("[data-pick]");if(!b)return;const[p,t]=b.dataset.pick.split("|");price=+p;document.getElementById("ep-title").textContent="Ödeme Planı Simülatörü · "+t;calc();});
document.getElementById("dp").oninput=calc; document.getElementById("mo").oninput=calc;
document.getElementById("ep-book").onclick=()=>{const o=document.getElementById("ep-ok");o.style.display="block";o.textContent="✓ Yerinde gösterim talebiniz alındı; kıdemli portföy danışmanımız gün içinde arayacak.";};
calc();
</script></body></html>`;
}

function renderEticaretShowcase(deal, { brandColor = "", version = 1 } = {}) {
  const brand = deal.customer_name || deal.customerName || "Maison Solis Atelier";
  const accent = safeColor(brandColor || deal.brand_colors || "#7c2d12", "#7c2d12");
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(brand)} — Butik Koleksiyon & Mağaza</title>
<style>
  :root{--accent:${accent};--bg:#f9f8f6;--surf:#fff;--ink:#111827;--muted:#6b7280;--line:#e5e7eb}
  *{box-sizing:border-box}body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Inter",sans-serif;background:var(--bg);color:var(--ink);line-height:1.5}
  header{background:#fff;border-bottom:1px solid var(--line);padding:14px 22px;display:flex;justify-content:space-between;align-items:center}
  main{max-width:1080px;margin:0 auto;padding:24px 20px 40px;display:flex;flex-direction:column;gap:18px}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px}
  .card{background:#fff;border:1px solid var(--line);border-radius:18px;padding:18px;display:flex;flex-direction:column;gap:10px}
  .swatch{height:110px;border-radius:12px;background:linear-gradient(135deg,#f3efe8,#e5ddd0);display:grid;place-items:center;font-weight:700;color:var(--accent)}
  .btn{min-height:38px;padding:0 14px;border-radius:999px;border:1px solid var(--line);background:#fff;color:var(--ink);font:600 13px inherit;cursor:pointer}
  .btn.primary{background:#111827;border-color:#111827;color:#fff}
  .bar{height:7px;border-radius:999px;background:#e5e7eb;overflow:hidden}.bar div{height:100%;background:var(--accent);transition:width .2s}
</style></head><body>
<header><b style="letter-spacing:.08em;text-transform:uppercase">${esc(brand)}</b><span id="top-bag" style="font-weight:700;font-size:13px">Sepet (0)</span></header>
<main>
  <div class="card">
    <div style="display:flex;justify-content:space-between;font-size:13px"><b id="ship-msg">3.000 ₺ üzeri ücretsiz hızlı kargo</b><span id="ship-sum" style="font-variant-numeric:tabular-nums">0 ₺</span></div>
    <div class="bar"><div id="ship-bar" style="width:0%"></div></div>
  </div>
  <div class="grid">
    ${[
      { n: "Keten Kruvaze Ceket", v: "S · M · L", p: 2890 },
      { n: "El Yapımı Deri Çanta", v: "Taba · Siyah", p: 3450 },
      { n: "Organik Pamuk Gömlek", v: "S · M · L · XL", p: 1650 },
    ].map((x) => `<article class="card"><div class="swatch">${esc(brand)}</div><b>${x.n}</b><small style="color:var(--muted)">Seçenek: ${x.v}</small><div style="display:flex;justify-content:space-between;align-items:center;margin-top:auto"><b style="font-variant-numeric:tabular-nums">${x.p.toLocaleString("tr-TR")} ₺</b><button type="button" class="btn primary" data-buy="${x.p}">Sepete Ekle</button></div></article>`).join("")}
  </div>
</main>
<script>
let total=0, cnt=0;
document.addEventListener("click",e=>{const b=e.target.closest("[data-buy]");if(!b)return;total+=+b.dataset.buy;cnt++;
document.getElementById("top-bag").textContent="Sepet ("+cnt+")";
document.getElementById("ship-sum").textContent=total.toLocaleString("tr-TR")+" ₺";
document.getElementById("ship-bar").style.width=Math.min(100,Math.round(total/3000*100))+"%";
document.getElementById("ship-msg").textContent=total>=3000?"✓ Ücretsiz hızlı kargo hakkı kazandınız!":(3000-total).toLocaleString("tr-TR")+" ₺ daha ekleyin, kargo ücretsiz olsun";});
</script></body></html>`;
}

export function renderPremiumShowcase(deal, showcaseId, opts = {}) {
  const meta = findPremiumShowcase(showcaseId) || PREMIUM_SHOWCASES[0];
  let html = "";
  if (meta.id === "premium-oto-parca-ai") html = renderAutoPartsAiApp(deal, opts);
  else if (meta.id === "premium-editorial-gastro") html = renderEditorialGastro(deal, opts);
  else if (meta.id === "premium-klinik-saglik") html = renderKlinikShowcase(deal, opts);
  else if (meta.id === "premium-sanayi-b2b") html = renderSanayiB2bShowcase(deal, opts);
  else if (meta.id === "premium-emlak-vitrin") html = renderEmlakShowcase(deal, opts);
  else html = renderEticaretShowcase(deal, opts);
  return { showcase: meta, html };
}

// ==================== 6) URL STİL KLON & GÖRSELDEN UYGULAMA YEREL YEDEK ÜRETİCİLERİ ====================
export function renderUrlClonedDemo(deal, refData, customNote = "", version = 1) {
  const brand = deal.customer_name || deal.customerName || refData.title || "Müşteri Markası";
  const palette = Array.isArray(refData.palette) && refData.palette.length ? refData.palette : [safeColor(deal.brand_colors, "#0f4c81"), "#0f172a", "#f8fafc"];
  const primary = safeColor(palette[0], safeColor(deal.brand_colors, "#0f4c81"));
  const secondary = safeColor(palette[1], "#1e293b");
  const fonts = Array.isArray(refData.fonts) && refData.fonts.length ? refData.fonts : ["Inter"];
  const sections = (Array.isArray(refData.sections) ? refData.sections : []).slice(0, 6);
  const navLinks = (Array.isArray(refData.links) ? refData.links : []).slice(0, 5);
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(brand)} — Referans Stil Uyarlaması</title>
<style>
  :root{--primary:${primary};--secondary:${secondary};--bg:#f8fafc;--surf:#fff;--ink:#0f172a;--muted:#475569;--line:#e2e8f0}
  *{box-sizing:border-box}body{margin:0;font-family:${esc(fonts[0])},-apple-system,BlinkMacSystemFont,"Inter",sans-serif;background:var(--bg);color:var(--ink);line-height:1.55}
  header{position:sticky;top:0;z-index:10;background:rgba(255,255,255,.95);backdrop-filter:blur(8px);border-bottom:1px solid var(--line);padding:14px 22px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
  nav{display:flex;gap:14px;flex-wrap:wrap;font-size:13.5px;color:var(--muted)}
  main{max-width:1100px;margin:0 auto;padding:26px 20px 44px;display:flex;flex-direction:column;gap:20px}
  .hero{background:linear-gradient(135deg,var(--primary),var(--secondary));color:#fff;border-radius:20px;padding:34px 28px}
  .hero h1{margin:8px 0 10px;font-size:clamp(26px,3.6vw,40px);line-height:1.12;letter-spacing:-.03em}
  .swatches{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
  .sw{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:rgba(255,255,255,.16);font-size:12px;font-weight:600}
  .sw i{width:12px;height:12px;border-radius:50%;display:inline-block;border:1px solid rgba(255,255,255,.5)}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:14px}
  .card{background:var(--surf);border:1px solid var(--line);border-radius:16px;padding:18px;display:flex;flex-direction:column;gap:8px}
  .btn{min-height:42px;padding:0 16px;border-radius:11px;border:0;background:var(--primary);color:#fff;font:600 13.5px inherit;cursor:pointer}
  .input{width:100%;min-height:42px;padding:8px 12px;border-radius:10px;border:1px solid var(--line);font:14px inherit}
  .okbox{padding:12px;border-radius:11px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-weight:600;display:none}
</style></head><body>
<header>
  <strong style="font-size:18px;color:var(--primary)">${esc(brand)}</strong>
  <nav>${navLinks.length ? navLinks.map((l) => `<span>${esc(typeof l === "string" ? l : (l?.label || ""))}</span>`).join("") : "<span>Çözümler</span><span>Ürünler</span><span>İletişim</span>"}</nav>
</header>
<main>
  <section class="hero">
    <div style="font-size:12px;opacity:.88;font-weight:700">STİL REFERANSI: ${esc(refData.url || refData.title)} · SÜRÜM v${version}</div>
    <h1>${esc(brand)} — ${esc(customNote || refData.title || "Modern Dijital Deneyim")}</h1>
    <p style="margin:0;opacity:.92;max-width:680px">${esc(deal.brief || refData.description || "Referans web sitesinin renk paleti, tipografi dili ve bölüm yapısından uyarlanan etkileşimli müşteri demosu.")}</p>
    <div class="swatches">${palette.slice(0, 5).map((hx) => `<span class="sw"><i style="background:${esc(hx)}"></i>${esc(hx)}</span>`).join("")}<span class="sw">Font: ${esc(fonts.join(", "))}</span></div>
  </section>
  <div class="grid">
    ${(sections.length ? sections.map((s) => typeof s === "string"
      ? { heading: s, text: `${brand} için referans site yapısından uyarlanmış etkileşimli bölüm.` }
      : { heading: s?.heading || "Bölüm", text: s?.text || "" }) : [
      { heading: "Öne Çıkan Özellikler", text: "Referans sitenin tasarım dili ve kullanıcı akışına uyumlu vitrin." },
      { heading: "Hızlı Talep & Etkileşim", text: "Müşterilerinizin tek dokunuşla teklif veya randevu bırakabileceği form." },
      { heading: "Mobil & iPad Uyum", text: "Tüm ekran boyutlarında yüksek okunabilirlik ve hızlı yükleme." },
    ]).map((s) => `<article class="card"><h3 style="margin:0;font-size:16px">${esc(s.heading)}</h3><p style="margin:0;font-size:13.5px;color:var(--muted)">${esc(String(s.text || "").slice(0, 220))}</p></article>`).join("")}
  </div>
  <section class="card">
    <h3 style="margin:0">${esc(brand)} Hızlı Bilgi & Teklif Formu</h3>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px">
      <input class="input" id="u-n" placeholder="Adınız Soyadınız" value="Ahmet Demir">
      <input class="input" id="u-p" placeholder="Telefon" value="0532 000 00 00">
      <button type="button" class="btn" id="u-go">Hızlı Talep Gönder</button>
    </div>
    <div class="okbox" id="u-ok"></div>
  </section>
</main>
<script>
document.getElementById("u-go").onclick=()=>{const o=document.getElementById("u-ok");o.style.display="block";o.textContent="✓ Talebiniz ${esc(brand)} ekibine iletildi ("+document.getElementById("u-n").value+").";};
</script></body></html>`;
}

export function renderImageReferenceDemo(deal, { instruction = "", fileName = "Referans Görsel", brandColor = "" } = {}, version = 1) {
  const brand = deal.customer_name || deal.customerName || "Müşteri Projesi";
  const accent = safeColor(brandColor || deal.brand_colors || "#0f4c81", "#0f4c81");
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(brand)} — Görselden Üretilen Tasarım v${version}</title>
<style>
  :root{--accent:${accent};--bg:#f8fafc;--surf:#fff;--ink:#0f172a;--muted:#475569;--line:#e2e8f0}
  *{box-sizing:border-box}body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Inter",sans-serif;background:var(--bg);color:var(--ink);line-height:1.55}
  header{background:#fff;border-bottom:1px solid var(--line);padding:14px 22px;display:flex;justify-content:space-between;align-items:center}
  main{max-width:1060px;margin:0 auto;padding:24px 20px 40px;display:flex;flex-direction:column;gap:18px}
  .hero{background:linear-gradient(135deg,#0f172a,var(--accent));color:#fff;border-radius:20px;padding:30px 26px}
  .hero h1{margin:8px 0;font-size:clamp(24px,3.4vw,36px);line-height:1.14}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}
  .card{background:#fff;border:1px solid var(--line);border-radius:16px;padding:18px;display:flex;flex-direction:column;gap:10px}
  .btn{min-height:40px;padding:0 16px;border-radius:10px;border:0;background:var(--accent);color:#fff;font:600 13.5px inherit;cursor:pointer}
  .okbox{padding:12px;border-radius:10px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-weight:600;display:none}
</style></head><body>
<header><strong style="color:var(--accent);font-size:18px">${esc(brand)}</strong><span style="font-size:12px;color:var(--muted)">Görsel Referans Tasarımı (${esc(fileName)}) · v${version}</span></header>
<main>
  <section class="hero">
    <div style="font-size:12px;opacity:.85;font-weight:700">MÜŞTERİ GÖRSELİNDEN UYARLANAN CANLI TASLAK</div>
    <h1>${esc(brand)} — Özel Uygulama & Web Vitrini</h1>
    <p style="margin:0;opacity:.92">${esc(instruction || deal.brief || "Yüklenen örnek görselin düzeni ve marka rengiyle hazırlanmış etkileşimli müşteri uygulaması.")}</p>
  </section>
  <div class="grid">
    <div class="card"><b>1. Görsel Hiyerarşi & Vitrin</b><p style="margin:0;font-size:13.5px;color:var(--muted)">Referans görseldeki ana odak alanları mobil ve iPad’e uyumlu modern kart yapısına dönüştürüldü.</p></div>
    <div class="card"><b>2. Hızlı Müşteri İşlemi</b><p style="margin:0;font-size:13.5px;color:var(--muted)">Ziyaretçiler tek dokunuşla bilgi, sipariş veya randevu talebi iletebilir.</p><button type="button" class="btn" id="im-go">Örnek Etkileşimi Dene</button><div class="okbox" id="im-ok"></div></div>
    <div class="card"><b>3. Oti ile Canlı Revizyon</b><p style="margin:0;font-size:13.5px;color:var(--muted)">Müşteri yanında renk, menü, form veya yeni modül isteyerek aynı taslağı saniyeler içinde güncelleyin.</p></div>
  </div>
</main>
<script>
document.getElementById("im-go").onclick=()=>{const o=document.getElementById("im-ok");o.style.display="block";o.textContent="✓ Canlı etkileşim doğrulandı — ${esc(brand)} taslağı sunuma hazır.";};
</script></body></html>`;
}
