/* Gitmapp v6.82.0 — Stüdyo Akış Sahnesi (Envato Market Tarzı Yatay Kaydırmalı & Ajan Yönetimli Vitrin)
 * - Web sitesi, Mobil Uygulama, Oyun, Hazır Şablon ve Görsel/Resim akışlarını tek yatay sahnede birleştirir.
 * - Parmakla sağa-sola kaydırma (scroll-snap + momentum) ve sürükle-bırakla doğrudan istem kutusuna aktarma.
 * - Görsel tarifi yazma alanı: kullanıcı istediği görseli tarif eder, stil kartlarını kaydırır ve isteme sürükler.
 * - Ajan eşlikçisi: kartın üzerine gelince veya tıklayınca ne olduğunu açıklar, projeye göre öneri ve yeni fikirler sunar.
 */
(function (global) {
  "use strict";

  const FLOW_MIME = "application/x-gm-flow-card";
  const FLOW_DROP_EVENT = "gm:flow-card-drop";

  const FLOW_CATEGORIES = Object.freeze([
    { id: "all", label: "Tümü", icon: "sparkles" },
    { id: "app", label: "Uygulama", icon: "phone" },
    { id: "site", label: "Web", icon: "globe" },
    { id: "game", label: "Oyun", icon: "gamepad" },
    { id: "template", label: "Şablon", icon: "layers" },
    { id: "visual", label: "Görsel", icon: "image" }
  ]);

  const CATEGORY_META = Object.freeze({
    app: { label: "Mobil Uygulama", short: "Uygulama", icon: "phone", targetKind: "app" },
    site: { label: "Web Sitesi", short: "Web", icon: "globe", targetKind: "site" },
    game: { label: "Oyun Konsepti", short: "Oyun", icon: "gamepad", targetKind: "game" },
    template: { label: "Hazır Şablon", short: "Şablon", icon: "layers", targetKind: "app" },
    visual: { label: "Görsel & Resim", short: "Görsel", icon: "image", targetKind: null }
  });

  // Curated Web Showcase Presets (complementing TEMPLATE_LIB site templates)
  const CURATED_WEB_CARDS = Object.freeze([
    {
      id: "web-saas-launch",
      category: "site",
      sector: "saas",
      sectorLabel: "SaaS & Teknoloji",
      title: "Nebula SaaS Lansman",
      subtitle: "Etkileşimli ürün vitrini, fiyat tablosu ve canlı demo akışı",
      metric: "%38 Dönüşüm",
      previewImage: "catalog/curated/astrowind-dark-0.webp",
      palette: { bg: "#0b1020", surface: "#141c33", primary: "#3b82f6", accent: "#38bdf8", ink: "#f1f5f9" },
      features: ["Bento Özellik Izgarası", "Aylık/Yıllık Fiyatlama", "Demo Talep Akışı"],
      screens: ["Hero & Vitrin", "Özellikler", "Fiyatlar", "SSS"],
      prompt: "Modern bir SaaS ürün tanıtım web sitesi tasarla: koyu safir zemin, cam efektli hero, bento özellik ızgarası, aylık/yıllık geçişli fiyatlama tablosu, müşteri referansları ve canlı demo talep formu."
    },
    {
      id: "web-studio-portfolio",
      category: "site",
      sector: "emlak",
      sectorLabel: "Mimarlık & Ajans",
      title: "Atölye Noir Portföy",
      subtitle: "Büyük tipografi, vaka galerisi ve proje teklif sihirbazı",
      metric: "14 Seçkin Proje",
      previewImage: "templates/previews/mimari-noir.webp",
      palette: { bg: "#101216", surface: "#1a1d24", primary: "#c29070", accent: "#e5c3a6", ink: "#f5f4f0" },
      features: ["Kategori Filtreli Galeri", "Vaka İncelemesi", "Teklif Hesaplayıcı"],
      screens: ["Vitrin", "Projeler", "Stüdyo", "İletişim"],
      prompt: "Mimarlık ve yaratıcı tasarım stüdyosu için premium portföy web sitesi oluştur: büyük editoryal tipografi, filtrelenebilir proje galerisi, vaka detayı penceresi ve interaktif teklif hesaplama formu."
    },
    {
      id: "web-editorial-commerce",
      category: "site",
      sector: "eticaret",
      sectorLabel: "E-Ticaret & Marka",
      title: "Vela Butik Mağaza",
      subtitle: "Lookbook hero, hızlı beden seçimi ve kayan sepet çekmecesi",
      metric: "Yeni Koleksiyon",
      previewImage: "templates/previews/forma.webp",
      palette: { bg: "#f8f7f4", surface: "#ffffff", primary: "#18181b", accent: "#b45309", ink: "#18181b" },
      features: ["Filtreli Koleksiyon", "Hızlı Sepet Çekmecesi", "Favori Listesi"],
      screens: ["Koleksiyon", "Ürün Detay", "Sepet", "Ödeme"],
      prompt: "Minimalist butik e-ticaret web sitesi yap: editoryal lookbook vitrini, kategori ve renk filtresi, hızlı beden seçici, kayan sepet çekmecesi ve kupon hesaplamalı sipariş özeti."
    },
    {
      id: "web-academy-portal",
      category: "site",
      sector: "egitim",
      sectorLabel: "Eğitim & Akademi",
      title: "Kuzey Dijital Akademi",
      subtitle: "Kurs kataloğu, müfredat önizlemesi ve kayıt sihirbazı",
      metric: "24 Canlı Program",
      previewImage: "templates/previews/derslik.webp",
      palette: { bg: "#f4f7fb", surface: "#ffffff", primary: "#1d4ed8", accent: "#06b6d4", ink: "#0f172a" },
      features: ["Seviye Filtresi", "Müfredat Akordeonu", "Eğitmen Kartları"],
      screens: ["Programlar", "Müfredat", "Eğitmenler", "Kayıt"],
      prompt: "Modern eğitim akademisi web sitesi tasarla: seviye ve kategori filtreli kurs kataloğu, açılır müfredat detayları, eğitmen profilleri, öğrenci yorumları ve deneme dersi kayıt formu."
    }
  ]);

  // Curated Playable Game Showcase Cards
  const CURATED_GAME_CARDS = Object.freeze([
    {
      id: "game-nebula-racer",
      category: "game",
      sector: "oyun",
      sectorLabel: "Arcade & Yarış",
      title: "Nebula Hız Yarışı",
      subtitle: "Şerit değiştirme, turbo nitro, engel kaçışı ve canlı skor tablosu",
      metric: "60 FPS Canvas",
      previewImage: "catalog/oyun.webp",
      palette: { bg: "#090b18", surface: "#131833", primary: "#6366f1", accent: "#22d3ee", ink: "#f8fafc" },
      features: ["Dokunmatik & Klavye", "Nitro Güçlendirme", "En Yüksek Skor"],
      screens: ["Başlangıç HUD", "Yarış Arenası", "Liderlik"],
      controls: "← → veya Kaydır",
      prompt: "Uzay otoyolunda geçen akıcı bir yarış oyunu yap: HTML5 Canvas 60 FPS, klavye ve parmakla sağa-sola kaydırma kontrolü, hızlanan şeritler, nitro güçlendirmeleri, 3 kalkan hakkı ve en yüksek skor tablosu."
    },
    {
      id: "game-neon-breaker",
      category: "game",
      sector: "oyun",
      sectorLabel: "Arcade & Refleks",
      title: "Neon Blok Kırma",
      subtitle: "Parlak tuğlalar, çoklu top bonusu ve kademeli bölüm tasarımı",
      metric: "12 Bölüm",
      previewImage: "catalog/oyun-2.webp",
      palette: { bg: "#0c0a18", surface: "#181430", primary: "#ec4899", accent: "#38bdf8", ink: "#f8fafc" },
      features: ["Çoklu Top & Lazer", "Parçacık Efektleri", "3 Can & Kombo"],
      screens: ["Bölüm Seçimi", "Oyun Alanı", "Skor"],
      controls: "Fare / Parmak Sürükle",
      prompt: "Neon temalı blok kırma arcade oyunu geliştir: parmak ve fareyle hassas raket kontrolü, kombo çarpanı, çoklu top ve geniş raket güçlendirmeleri, parçacık patlamaları ve 5 farklı bölüm."
    },
    {
      id: "game-snake-arena",
      category: "game",
      sector: "oyun",
      sectorLabel: "Klasik & Arena",
      title: "Yılan Arena Pro",
      subtitle: "Akıcı ızgara, özel yemler, hız portalları ve zorluk modları",
      metric: "3 Zorluk Modu",
      previewImage: "catalog/curated/godot-dark-0.webp",
      palette: { bg: "#081412", surface: "#102420", primary: "#10b981", accent: "#a3e635", ink: "#ecfdf5" },
      features: ["Kaydırma & Ok Tuşları", "Altın Bonus Yem", "Yerel Skor Kaydı"],
      screens: ["Mod Seçimi", "Arena", "Skorlar"],
      controls: "Swipe / WASD",
      prompt: "Modern yılan arena oyunu oluştur: kaydırma (swipe) ve ok tuşları desteği, normal ve altın bonus yemler, büyüdükçe artan tempo, duraklatma ekranı, ses efektleri ve yerel en yüksek skor kaydı."
    },
    {
      id: "game-quiz-live",
      category: "game",
      sector: "oyun",
      sectorLabel: "Bilgi & Yarışma",
      title: "Bilgi Düellosu",
      subtitle: "15 saniyelik zamanlayıcı, joker hakları ve kategori seçimi",
      metric: "4 Kategori",
      previewImage: "catalog/egitim-2.webp",
      palette: { bg: "#0f1024", surface: "#1b1d3a", primary: "#f59e0b", accent: "#8b5cf6", ink: "#f8fafc" },
      features: ["%50 & Süre Jokeri", "Seri Kombo Puanı", "Sonuç Analizi"],
      screens: ["Kategoriler", "Soru Sahnesi", "Sonuç"],
      controls: "Tek Dokunuş",
      prompt: "Etkileşimli Türkçe bilgi yarışması oyunu yap: 4 kategori, 15 saniye dairesel sayaç, %50 eleme ve ekstra süre jokerleri, ardışık doğru seri çarpanı, animasyonlu geri bildirim ve sonuç karnesi."
    },
    {
      id: "game-tower-pulse",
      category: "game",
      sector: "oyun",
      sectorLabel: "Strateji & Savunma",
      title: "Kule Savunma Pulse",
      subtitle: "Izgara yerleşimli kuleler, dalga sistemi ve yükseltme ekonomisi",
      metric: "10 Dalga",
      previewImage: "catalog/teknoloji-2.webp",
      palette: { bg: "#0b111e", surface: "#151f33", primary: "#0ea5e9", accent: "#f43f5e", ink: "#f1f5f9" },
      features: ["3 Kule Türü", "Yükseltme & Satış", "Dalga Hızlandırma"],
      screens: ["Harita", "Kule Yükselt", "Zafer"],
      controls: "Tıkla & Yerleştir",
      prompt: "Tarayıcıda oynanabilir 2D kule savunma strateji oyunu tasarla: kıvrımlı düşman rotası, lazer/buz/topçu kuleleri, altın ekonomisi, kule yükseltme, 1x/2x hız geçişi ve dalga ilerleme göstergesi."
    },
    {
      id: "game-memory-vault",
      category: "game",
      sector: "oyun",
      sectorLabel: "Bulmaca & Hafıza",
      title: "Kart Eşleştirme Zen",
      subtitle: "3D dönen kartlar, hamle sayacı ve zamanlı meydan okuma",
      metric: "4×4 · 6×6",
      previewImage: "catalog/sosyal-2.webp",
      palette: { bg: "#11101d", surface: "#1c1a2e", primary: "#a855f7", accent: "#2dd4bf", ink: "#f8fafc" },
      features: ["3D Kart Çevirme", "Yıldız Derecesi", "Tema Seçimi"],
      screens: ["Seviye", "Masa", "Tebrik"],
      controls: "Dokun & Eşleştir",
      prompt: "3D kart çevirme animasyonlu hafıza ve eşleştirme oyunu yap: 4x4 ve 6x6 masa seçenekleri, hamle ve süre sayacı, eşleşme parıltısı, yıldız puanlama ve anında tekrar oyna akışı."
    }
  ]);

  // Curated Visual / Image Style & Art Direction Cards
  const CURATED_VISUAL_CARDS = Object.freeze([
    {
      id: "vis-hero-cinematic",
      category: "visual",
      sector: "tasarim",
      sectorLabel: "Web Hero Görseli",
      title: "Sinematik Hero Sahnesi",
      subtitle: "Web sitesi üst bandı için geniş açılı, derinlikli atmosferik görsel",
      ratio: "16:9",
      metric: "16:9 · Ultra Net",
      previewImage: "catalog/teknoloji.webp",
      palette: { bg: "#090f1d", surface: "#131d33", primary: "#3b82f6", accent: "#7dd3fc", ink: "#f1f5f9" },
      features: ["Geniş Açı Kompozisyon", "Metin İçin Boşluklu", "Sinematik Işık"],
      stylePrompt: "16:9 geniş açılı sinematik web hero görseli, yumuşak derinlik alanı, sol tarafta başlık metni için dengeli sakin alan, stüdyo kalitesinde ışık ve yüksek kontrast"
    },
    {
      id: "vis-product-studio",
      category: "visual",
      sector: "eticaret",
      sectorLabel: "Ürün Fotoğrafçılığı",
      title: "Stüdyo Ürün Çekimi",
      subtitle: "E-ticaret ve vitrin kartları için tertemiz softbox ürün fotoğrafı",
      ratio: "4:5",
      metric: "4:5 · Editoryal",
      previewImage: "templates/art/forma-lamp.webp",
      palette: { bg: "#171411", surface: "#26211c", primary: "#d97706", accent: "#fbbf24", ink: "#faf7f2" },
      features: ["Softbox Stüdyo Işığı", "Yumuşak Gölge", "Gerçekçi Doku"],
      stylePrompt: "4:5 dikey editoryal stüdyo ürün fotoğrafı, yumuşak softbox aydınlatma, doğal taş kaide üzerinde net odak, yüksek doku kalitesi, reklama hazır temiz kompozisyon"
    },
    {
      id: "vis-3d-isometric",
      category: "visual",
      sector: "saas",
      sectorLabel: "3D & Uygulama Görseli",
      title: "3D İzometrik Sahne & İkon",
      subtitle: "Mobil uygulama ve SaaS kartları için cam-kil dokulu 3D illüstrasyon",
      ratio: "1:1",
      metric: "1:1 · 3D Clay/Glass",
      previewImage: "catalog/teknoloji-2.webp",
      palette: { bg: "#0d1226", surface: "#172040", primary: "#6366f1", accent: "#38bdf8", ink: "#f8fafc" },
      features: ["İzometrik Perspektif", "Cam & Mat Doku", "Temiz Arka Plan"],
      stylePrompt: "1:1 kare 3D izometrik tasarım görseli, yumuşak mat kil ve yarı saydam cam malzeme, stüdyo kenar ışığı, modern Apple/Stripe tarzı temiz yüzey"
    },
    {
      id: "vis-game-keyart",
      category: "visual",
      sector: "oyun",
      sectorLabel: "Oyun & Karakter Sanatı",
      title: "Oyun Kapak & Karakter Konsepti",
      subtitle: "Oyun açılış ekranı, arena arka planı veya kahraman illüstrasyonu",
      ratio: "16:9",
      metric: "16:9 · Oyun Sanatı",
      previewImage: "catalog/oyun.webp",
      palette: { bg: "#110a1f", surface: "#1e1338", primary: "#a855f7", accent: "#ec4899", ink: "#faf5ff" },
      features: ["Dinamik Aksiyon Açısı", "Parlak Vurgu Işığı", "Zengin Atmosfer"],
      stylePrompt: "16:9 yüksek detaylı oyun kapak sanatı (key art), dramatik renk geçişi, enerjik ışık hüzmeleri, net ön plan karakter/nesne silueti ve derin atmosfer"
    },
    {
      id: "vis-food-gourmet",
      category: "visual",
      sector: "yemek",
      sectorLabel: "Yemek & Kafe Görseli",
      title: "Gurme Menü Fotoğrafı",
      subtitle: "Restoran, kafe ve pastane siteleri için iştah açıcı doğal ışık çekimi",
      ratio: "4:5",
      metric: "4:5 · Doğal Işık",
      previewImage: "templates/art/avlu-dining.webp",
      palette: { bg: "#1a130e", surface: "#2b1f17", primary: "#c2410c", accent: "#f59e0b", ink: "#fff7ed" },
      features: ["45° Masa Açısı", "Sıcak Sabah Işığı", "Sığ Alan Derinliği"],
      stylePrompt: "4:5 gurme yemek ve içecek fotoğrafı, 45 derece masa çekimi, sıcak pencere ışığı, taze malzemeler, doğal seramik sunum, sığ alan derinliği"
    },
    {
      id: "vis-arch-interior",
      category: "visual",
      sector: "emlak",
      sectorLabel: "Mimari & Mekân",
      title: "Mimari & İç Mekân Render",
      subtitle: "Emlak, mimarlık ve otel projeleri için foto-gerçekçi mekân sahnesi",
      ratio: "16:9",
      metric: "16:9 · Mimari",
      previewImage: "templates/art/mihenk-architecture.webp",
      palette: { bg: "#111917", surface: "#1d2926", primary: "#10b981", accent: "#d4b483", ink: "#f0fdf4" },
      features: ["Gün Işığı Dengesi", "Doğal Ahşap & Taş", "Düz Perspektif"],
      stylePrompt: "16:9 foto-gerçekçi çağdaş mimari ve iç mekân görüntüsü, sıcak gün ışığı, doğal ahşap ve traverten dokular, temiz mimari perspektif"
    },
    {
      id: "vis-social-poster",
      category: "visual",
      sector: "sosyal",
      sectorLabel: "Afiş & Kampanya",
      title: "Dikey Kampanya & Story Afişi",
      subtitle: "Sosyal medya duyurusu, mobil açılış ekranı ve promosyon görseli",
      ratio: "9:16",
      metric: "9:16 · Dikey Afiş",
      previewImage: "templates/art/etkinlik.webp",
      palette: { bg: "#130d1d", surface: "#221736", primary: "#f43f5e", accent: "#fb923c", ink: "#fff1f2" },
      features: ["Dikey Odak", "Yüksek Kontrast", "Tipografi Alanı"],
      stylePrompt: "9:16 dikey modern kampanya afişi arka planı, cesur renk uyumu, üst ve alt bölümde okunaklı metin yerleşimi için temiz alan, çağdaş grafik tasarım"
    },
    {
      id: "vis-ui-illustration",
      category: "visual",
      sector: "tasarim",
      sectorLabel: "UI İllüstrasyon",
      title: "Minimal Vektör & Boş Durum Seti",
      subtitle: "Onboarding, başarı ekranı ve kart içi zarif editoryal illüstrasyon",
      ratio: "4:3",
      metric: "4:3 · Vektör Stil",
      previewImage: "catalog/verimlilik.webp",
      palette: { bg: "#0f172a", surface: "#1e293b", primary: "#0ea5e9", accent: "#6dd58c", ink: "#f8fafc" },
      features: ["Temiz Çizgi Dili", "Tutarlı Palet", "Hafif Geometrik"],
      stylePrompt: "4:3 modern minimal editoryal UI illüstrasyonu, temiz vektör çizgiler, dengeli geometrik şekiller, yumuşak renk blokları, arayüz bileşeniyle bütünleşen stil"
    }
  ]);

  const SECTOR_FALLBACK_PREVIEWS = Object.freeze({
    fintech: "templates/previews/kasa-mobile.webp",
    saglik: "templates/previews/klinik-mobile.webp",
    eticaret: "templates/previews/forma-mobile.webp",
    yemek: "templates/previews/sofra-mobile.webp",
    seyahat: "templates/previews/konak-mobile.webp",
    emlak: "templates/previews/emlak-mobile.webp",
    egitim: "templates/previews/derslik-mobile.webp",
    saas: "templates/previews/crm-mobile.webp",
    sosyal: "templates/previews/etkinlik-mobile.webp",
    spor: "templates/previews/pilates-mobile.webp",
    oyun: "catalog/oyun.webp",
    tasarim: "catalog/teknoloji.webp"
  });

  function resolveCardPreviewImage(card) {
    if (!card) return "templates/previews/forma.webp";
    if (card.previewImage) return card.previewImage;
    if (card.templateId) {
      return card.category === "app"
        ? "templates/previews/" + card.templateId + "-mobile.webp"
        : "templates/previews/" + card.templateId + ".webp";
    }
    if (card.sector && SECTOR_FALLBACK_PREVIEWS[card.sector]) {
      return SECTOR_FALLBACK_PREVIEWS[card.sector];
    }
    if (card.category === "game") return "catalog/oyun.webp";
    if (card.category === "visual") return "catalog/teknoloji.webp";
    if (card.category === "site") return "templates/previews/mimari.webp";
    return "templates/previews/forma-mobile.webp";
  }

  const SECTOR_KEYWORDS = Object.freeze({
    fintech: ["finans", "banka", "cüzdan", "bütçe", "fatura", "kripto", "borsa", "hisse", "ödeme", "muhasebe", "kasa", "gelir", "gider"],
    saglik: ["sağlık", "klinik", "doktor", "diş", "randevu", "meditasyon", "diyet", "beslenme", "hastane", "muayene", "veteriner", "terapi"],
    eticaret: ["mağaza", "e-ticaret", "eticaret", "sepet", "ürün", "butik", "moda", "giyim", "dekor", "kozmetik", "alışveriş", "sipariş", "çiçek"],
    yemek: ["kafe", "kahve", "restoran", "lokanta", "menü", "yemek", "pasta", "fırın", "sipariş", "masa", "qr", "tarif", "pizza", "bistro"],
    seyahat: ["otel", "seyahat", "tatil", "pansiyon", "uçuş", "bilet", "tur", "rota", "konaklama", "rezervasyon"],
    emlak: ["emlak", "ev", "daire", "konut", "mimari", "mimarlık", "iç mekân", "ilan", "kiralık", "satılık", "dekorasyon"],
    egitim: ["eğitim", "kurs", "okul", "ders", "akademi", "öğrenci", "sınav", "koçluk", "ödev", "yoklama"],
    saas: ["crm", "saas", "panel", "dashboard", "yönetim", "stok", "depo", "ajans", "erp", "görev", "kanban", "operasyon", "rapor", "sigorta"],
    sosyal: ["sosyal", "medya", "etkinlik", "davet", "düğün", "fotoğraf", "blog", "topluluk", "afiş", "story"],
    spor: ["spor", "fitness", "pilates", "yoga", "antrenman", "salon", "seans", "koşu"],
    oyun: ["oyun", "yarış", "yılan", "blok", "arcade", "quiz", "bilgi yarışması", "kule", "kart", "hafıza", "skor", "bulmaca", "labirent"]
  });

  const INTENT_PATTERNS = Object.freeze({
    visual: /\b(görsel|gorsel|resim|fotoğraf|fotograf|afiş|afis|poster|logo|banner|kapak|ikon|illüstrasyon|illustrasyon|render|mockup|çizim|cizim|arka plan|stüdyo çekim)\w*/i,
    game: /\b(oyun|yarış|yaris|arcade|yılan|yilan|blok|quiz|bulmaca|labirent|skor|seviye|can hakkı|kule savunma|kart oyunu|hafıza oyunu|platformer)\w*/i,
    site: /\b(web\s*sitesi|website|web|site|landing|kurumsal|portföy|portfoy|tanıtım|tanitim|vitrin|blog|açılış sayfası|ana sayfa)\w*/i,
    template: /\b(şablon|sablon|template|yönetim paneli|yonetim paneli|dashboard|crm|erp|muhasebe|stok|adisyon|ajanda|tablo|form)\w*/i,
    app: /\b(uygulama|mobil|app|telefon|ios|android|cüzdan|randevu|takip|ekran)\w*/i
  });

  function normTr(s) {
    return String(s || "").toLocaleLowerCase("tr").trim();
  }

  function analyzeFlowContext(promptText, kind, hasProject) {
    const raw = String(promptText || "").trim();
    const low = normTr(raw);
    let detectedCategory = null;
    if (low) {
      if (INTENT_PATTERNS.visual.test(low)) detectedCategory = "visual";
      else if (INTENT_PATTERNS.game.test(low)) detectedCategory = "game";
      else if (INTENT_PATTERNS.template.test(low) && !INTENT_PATTERNS.site.test(low)) detectedCategory = "template";
      else if (INTENT_PATTERNS.site.test(low)) detectedCategory = "site";
      else if (INTENT_PATTERNS.app.test(low)) detectedCategory = "app";
    }
    if (!detectedCategory && kind) {
      if (kind === "site") detectedCategory = "site";
      else if (kind === "game") detectedCategory = "game";
      else if (kind === "app") detectedCategory = "app";
    }

    const matchedSectors = [];
    if (low) {
      for (const [sec, kws] of Object.entries(SECTOR_KEYWORDS)) {
        if (kws.some((kw) => low.includes(kw))) matchedSectors.push(sec);
      }
    }

    return {
      raw,
      low,
      detectedCategory: detectedCategory || "all",
      explicitIntent: !!(low && (INTENT_PATTERNS.visual.test(low) || INTENT_PATTERNS.game.test(low) || INTENT_PATTERNS.site.test(low) || INTENT_PATTERNS.template.test(low) || INTENT_PATTERNS.app.test(low))),
      matchedSectors,
      hasProject: !!hasProject
    };
  }

  function buildFlowCatalog({ mobileTemplates, templateLib, curatedThemes } = {}) {
    const cards = [];
    const seen = new Set();
    const push = (item) => {
      if (!item || !item.id || seen.has(item.id)) return;
      seen.add(item.id);
      cards.push(item);
    };

    // 1. Mobile Apps (50 Premium Mobile Templates)
    const mob = Array.isArray(mobileTemplates)
      ? mobileTemplates
      : (global.GM_PREMIUM_MOBILE_50?.TEMPLATES || []);
    for (const t of mob) {
      const previewImage = t.previewImage || resolveCardPreviewImage({ category: "app", sector: t.sector || "saas" });
      push({
        id: "app:" + t.id,
        sourceId: t.id,
        category: "app",
        sector: t.sector || "saas",
        sectorLabel: t.sectorLabel || "Mobil Uygulama",
        title: t.title,
        subtitle: t.subtitle,
        metric: t.metric || "Mobil UI",
        previewImage,
        mobilePreviewImage: previewImage,
        palette: t.palette || { bg: "#0f172a", surface: "#1e293b", primary: "#3b82f6", accent: "#38bdf8", ink: "#f8fafc" },
        features: Array.isArray(t.skills) ? t.skills.slice(0, 3) : [],
        screens: Array.isArray(t.screens) ? t.screens.slice(0, 4) : ["Ana Ekran", "Detay"],
        prompt: t.prompt || `${t.title} mobil uygulamasını tasarla: ${t.subtitle}.`,
        isDark: !!t.isDark
      });
    }

    // 2. Curated Modern Web Sites
    for (const w of CURATED_WEB_CARDS) {
      push({ ...w, previewImage: resolveCardPreviewImage(w) });
    }

    // 3. TEMPLATE_LIB entries -> split into live Web Sites & Templates/Panels
    const lib = Array.isArray(templateLib) ? templateLib : [];
    for (const tpl of lib) {
      const isSite = tpl.kind === "site" || tpl.type === "site";
      const pal = {
        bg: "#121622",
        surface: "#1a2030",
        primary: tpl.pr || "#3b82f6",
        accent: tpl.ac || "#7dd3fc",
        ink: "#f1f5f9"
      };
      const deskPreview = tpl.previewImage || ("templates/previews/" + tpl.id + ".webp");
      const mobPreview = tpl.mobilePreviewImage || ("templates/previews/" + tpl.id + "-mobile.webp");
      const baseCard = {
        templateId: tpl.id,
        sector: inferSectorFromText((tpl.sector || "") + " " + (tpl.name || "")),
        sectorLabel: tpl.sector || (isSite ? "Web Sitesi" : "Hazır Şablon"),
        title: tpl.name,
        subtitle: tpl.desc || "",
        metric: tpl.premium ? "Premium Şablon" : "0 Kredi Hazır",
        emoji: tpl.emoji || "",
        previewImage: deskPreview,
        mobilePreviewImage: mobPreview,
        palette: pal,
        features: Array.isArray(tpl.feat) ? tpl.feat.slice(0, 3) : [],
        screens: Array.isArray(tpl.feat) ? tpl.feat.slice(0, 3) : ["Ana Ekran", "Akış"],
        useHint: Array.isArray(tpl.use) ? tpl.use[0] : "",
        prompt: `“${tpl.name}” (${tpl.sector}) şablonunu temel alarak özelleştir: ${tpl.desc}. Özellikler: ${(tpl.feat || []).join(", ")}.`
      };
      if (isSite) {
        push({ ...baseCard, id: "site:" + tpl.id, category: "site" });
      }
      push({ ...baseCard, id: "tpl:" + tpl.id, category: "template" });
    }

    // 4. Playable Games
    for (const g of CURATED_GAME_CARDS) {
      push({ ...g, previewImage: resolveCardPreviewImage(g) });
    }

    // 5. Visual / Image Art-Direction Recipes
    for (const v of CURATED_VISUAL_CARDS) {
      push({ ...v, previewImage: resolveCardPreviewImage(v) });
    }

    // 6. Curated external themes if provided
    if (Array.isArray(curatedThemes)) {
      for (const ct of curatedThemes) {
        const cat = /oyun/i.test(ct.kind) ? "game" : /mobil/i.test(ct.kind) ? "app" : /panel/i.test(ct.kind) ? "template" : "site";
        const previewImage = ct.previewImage || ("catalog/curated/" + ct.id + "-dark-0.webp");
        push({
          id: "curated:" + ct.id,
          category: cat,
          sector: cat === "game" ? "oyun" : "saas",
          sectorLabel: ct.kind || "Referans",
          title: ct.name,
          subtitle: ct.audience || ct.setup || "",
          metric: ct.license || "MIT",
          previewImage,
          palette: { bg: "#0e1320", surface: "#182035", primary: "#6366f1", accent: "#38bdf8", ink: "#f1f5f9" },
          features: Array.isArray(ct.features) ? ct.features.slice(0, 3) : [],
          screens: Array.isArray(ct.screens) ? ct.screens.map((s) => (Array.isArray(s) ? s[0] : s)).slice(0, 4) : [],
          prompt: `${ct.name} (${ct.kind}) yapısından esinlenerek Türkçe bir tasarım oluştur: ${ct.audience}. Özellikler: ${(ct.features || []).join(", ")}.`
        });
      }
    }

    return cards;
  }

  function inferSectorFromText(text) {
    const low = normTr(text);
    for (const [sec, kws] of Object.entries(SECTOR_KEYWORDS)) {
      if (kws.some((kw) => low.includes(kw))) return sec;
    }
    return "saas";
  }

  function scoreFlowCard(card, ctx, searchQuery) {
    let score = 0;
    const hay = normTr([card.title, card.subtitle, card.sectorLabel, ...(card.features || []), ...(card.screens || [])].join(" "));
    const q = normTr(searchQuery);

    if (q) {
      if (normTr(card.title).includes(q)) score += 60;
      else if (hay.includes(q)) score += 35;
      else {
        const qTokens = q.split(/\s+/).filter((w) => w.length >= 2);
        const hits = qTokens.filter((w) => hay.includes(w)).length;
        if (!hits) return -1;
        score += hits * 18;
      }
    }

    if (ctx.detectedCategory && ctx.detectedCategory !== "all" && card.category === ctx.detectedCategory) {
      score += ctx.explicitIntent ? 34 : 16;
    }
    if (ctx.matchedSectors.includes(card.sector)) {
      score += 42;
    }
    if (ctx.low) {
      const tokens = ctx.low.split(/[\s,.;:!?()]+/).filter((w) => w.length >= 3);
      for (const tok of tokens.slice(0, 8)) {
        if (hay.includes(tok)) score += 14;
      }
    }
    if (card.templateId) score += 4;
    if (card.metric && /Premium|60 FPS|16:9/i.test(card.metric)) score += 3;
    return score;
  }

  function rankFlowItems(catalog, { category = "all", promptText = "", kind = "app", searchQuery = "", hasProject = false, limit = 24 } = {}) {
    const ctx = analyzeFlowContext(promptText, kind, hasProject);
    const list = [];
    for (let i = 0; i < catalog.length; i++) {
      const card = catalog[i];
      if (category !== "all" && card.category !== category) continue;
      const sc = scoreFlowCard(card, ctx, searchQuery);
      if (sc < 0) continue;
      list.push({ card, score: sc, idx: i });
    }
    list.sort((a, b) => b.score - a.score || a.idx - b.idx);

    // When showing "all" without explicit search, keep a balanced Envato showcase mix up front
    if (category === "all" && !normTr(searchQuery) && list.length > 6) {
      const hasPromptMatch = list[0].score >= 28;
      if (!hasPromptMatch) {
        const buckets = { app: [], site: [], game: [], template: [], visual: [] };
        for (const entry of list) {
          if (buckets[entry.card.category]) buckets[entry.card.category].push(entry.card);
        }
        const preferredOrder =
          ctx.detectedCategory === "site" ? ["site", "template", "visual", "app", "game"] :
          ctx.detectedCategory === "game" ? ["game", "visual", "app", "site", "template"] :
          ctx.detectedCategory === "visual" ? ["visual", "site", "app", "game", "template"] :
          ctx.detectedCategory === "template" ? ["template", "site", "app", "visual", "game"] :
          ["app", "site", "visual", "template", "game"];
        const mixed = [];
        for (let round = 0; round < 6 && mixed.length < limit; round++) {
          for (const cat of preferredOrder) {
            const pick = buckets[cat][round];
            if (pick && mixed.length < limit) mixed.push(pick);
          }
        }
        return { items: mixed, context: ctx };
      }
    }

    return { items: list.slice(0, limit).map((x) => x.card), context: ctx };
  }

  function buildVisualBrief(card, visualDesc, promptText) {
    const desc = String(visualDesc || "").trim() || String(promptText || "").trim();
    const subject = desc || card.title;
    return [
      `Görsel Tarifi (${card.title} · ${card.ratio || "16:9"}): ${subject}.`,
      card.stylePrompt ? `Stil ve ışık yönü: ${card.stylePrompt}.` : ""
    ].filter(Boolean).join(" ");
  }

  function buildFlowCardPayload(card, { visualDesc = "", promptText = "" } = {}) {
    if (!card) return null;
    const isVisual = card.category === "visual";
    const visualBrief = isVisual ? buildVisualBrief(card, visualDesc, promptText) : "";
    const previewImage = resolveCardPreviewImage(card);
    return {
      id: card.id,
      templateId: card.templateId || null,
      category: card.category,
      categoryLabel: CATEGORY_META[card.category]?.short || "Şablon",
      sectorLabel: card.sectorLabel || "",
      title: card.title,
      subtitle: card.subtitle || "",
      ratio: card.ratio || null,
      previewImage,
      mobilePreviewImage: card.mobilePreviewImage || previewImage,
      palette: card.palette || null,
      features: (card.features || []).slice(0, 4),
      screens: (card.screens || []).slice(0, 4),
      visualDesc: isVisual ? String(visualDesc || "").trim() : "",
      prompt: isVisual ? visualBrief : (card.prompt || `${card.title}: ${card.subtitle}`)
    };
  }

  function composePromptWithFlowRefs(userText, flowRefs) {
    const cleanText = String(userText || "").trim();
    const refs = Array.isArray(flowRefs) ? flowRefs.filter(Boolean) : [];
    if (!refs.length) return cleanText;

    const blocks = refs.map((ref, idx) => {
      const prefix = refs.length > 1 ? `${idx + 1}. ` : "";
      if (ref.category === "visual") {
        return `${prefix}[Görsel Referansı · ${ref.title}${ref.ratio ? " (" + ref.ratio + ")" : ""}] ${ref.prompt}`;
      }
      const pal = ref.palette ? `Renk paleti: ${ref.palette.bg}, ${ref.palette.primary}, ${ref.palette.accent}.` : "";
      const feats = ref.features?.length ? `Bileşenler: ${ref.features.join(", ")}.` : "";
      const scrs = ref.screens?.length ? `Ekranlar: ${ref.screens.join(" › ")}.` : "";
      return `${prefix}[${ref.categoryLabel || "Şablon"} · ${ref.title}] ${ref.subtitle || ref.prompt} ${feats} ${scrs} ${pal}`.replace(/\s+/g, " ").trim();
    });

    if (!cleanText) {
      if (refs.length === 1 && refs[0].prompt) return refs[0].prompt;
      return `Seçilen Stüdyo akış kartlarına göre eksiksiz, modern ve çalışır bir tasarım oluştur:\n${blocks.join("\n")}`;
    }

    return `${cleanText}\n\nUygulanacak Stüdyo Akış Referansları:\n${blocks.join("\n")}`;
  }

  function parseFlowTransfer(dataTransfer) {
    if (!dataTransfer || typeof dataTransfer.getData !== "function") return null;
    try {
      const raw = dataTransfer.getData(FLOW_MIME);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.id && parsed.title ? parsed : null;
    } catch {
      return null;
    }
  }

  function buildAgentNarration({ context, category, count, busy, hasProject, projectTitle, hoveredCard, activeCard }) {
    const focusCard = hoveredCard || activeCard;
    if (focusCard) {
      const meta = CATEGORY_META[focusCard.category] || CATEGORY_META.template;
      if (focusCard.category === "visual") {
        return `Görsel rehberi · “${focusCard.title}” (${focusCard.ratio || "16:9"}): ${focusCard.subtitle}. Üstteki görsel kutusuna istediğini yazıp bu kartı isteme sürükle ya da tıklayıp öneri al.`;
      }
      return `${meta.label} · “${focusCard.title}”: ${focusCard.subtitle}. İstersen doğrudan istem kutusuna sürükle, istersen tıklayıp projene özel fikir ve uyarlama önerisi al.`;
    }
    if (busy) {
      return "Üretim akışı sürüyor — beklerken sıradaki ekran, şablon veya görsel fikrini yana kaydırarak inceleyip isteme hazırlayabilirsin.";
    }
    if (context.raw.length >= 3) {
      const catName =
        category === "visual" || context.detectedCategory === "visual" ? "görsel yönlendirmelerini" :
        category === "game" || context.detectedCategory === "game" ? "oyun konseptlerini" :
        category === "site" || context.detectedCategory === "site" ? "web sitesi vitrinlerini" :
        category === "template" || context.detectedCategory === "template" ? "hazır şablonları" :
        "uygulama, web ve görsel örneklerini";
      const snippet = context.raw.length > 42 ? context.raw.slice(0, 42) + "…" : context.raw;
      return `“${snippet}” için en uyumlu ${count} seçkiyi (${catName}) öne çıkardım. Sağa-sola kaydır, beğendiğini isteme sürükle ya da tıklayıp benden fikir al.`;
    }
    if (hasProject) {
      const title = projectTitle ? `“${projectTitle}”` : "açık projen";
      return `${title} için yeni ekran, şablon, oyun mekaniği veya görsel eklemeye hazırım. Kartları kaydır, isteme sürükle veya tıklayarak uyarlama fikirleri al.`;
    }
    return "Ne üretmek istersen buradayım: uygulama, web sitesi, oyun, şablon veya görsel. Kartları parmağınla kaydır, beğendiğini isteme sürükle ya da tıklayıp birlikte fikir geliştirelim.";
  }

  function buildCardAgentGuide(card, { promptText = "", visualDesc = "", projectTitle = "", hasProject = false } = {}) {
    if (!card) return null;
    const meta = CATEGORY_META[card.category] || CATEGORY_META.template;
    const targetName = projectTitle || (promptText ? promptText.slice(0, 40) : "yeni projen");

    let whatItIs = `${card.title}, ${card.sectorLabel || meta.label} odaklı hazırlanmış bir ${meta.label.toLocaleLowerCase("tr")} örneğidir. ${card.subtitle}.`;
    let howItFits = "";
    let suggestions = [];

    if (card.category === "visual") {
      const subj = String(visualDesc || promptText || "").trim();
      whatItIs = `${card.title} (${card.ratio || "16:9"} oranında): ${card.subtitle}. ${card.features?.join(", ")} odaklı profesyonel görsel yönlendirmesi içerir.`;
      howItFits = subj
        ? `“${subj.slice(0, 60)}” tarifini bu görsel stiliyle birleştirip doğrudan isteme aktarabilir ya da Görsel Atölyesi’nde üretebilirsin.`
        : `Üstteki alana istediğin sahneyi kısaca tarif et; kartı isteme sürüklediğinde ışık, kadraj ve oran bilgisi otomatik eklenir.`;
      suggestions = [
        {
          label: "Marka renklerime uyarla",
          prompt: `${buildVisualBrief(card, visualDesc, promptText)} Renk tonlarını projenin ana paletine uyumlu tut, temiz kenar boşlukları bırak.`
        },
        {
          label: "Web hero arka planı olarak ekle",
          prompt: `Üst bölüme (hero) şu görsel atmosferini uygula: ${buildVisualBrief(card, visualDesc, promptText)} Üzerindeki başlık metni yüksek kontrastla okunsun.`
        },
        {
          label: "3 farklı sahne varyasyonu öner",
          prompt: `${card.title} stilinde "${subj || targetName}" için 3 farklı kamera açısı ve ışık varyasyonuyla görsel kart seti tasarla.`
        }
      ];
    } else if (card.category === "game") {
      howItFits = hasProject
        ? `“${targetName}” içine mini oyun/etkileşimli bölüm olarak eklenebilir veya sıfırdan bağımsız oynanabilir oyun olarak başlatılabilir.`
        : `Hem telefon hem masaüstünde akıcı çalışır (${card.controls || "dokunmatik + klavye"}). Kartı isteme sürükleyip zorluk, tema veya karakterini değiştirebilirsin.`;
      suggestions = [
        {
          label: "Türkçe liderlik & seviye ekle",
          prompt: `${card.prompt} Ek olarak artan zorluk seviyeleri, kombo çarpanı ve yerel en yüksek skor tablosu ekle.`
        },
        {
          label: "Mobil dokunmatik kontrolü güçlendir",
          prompt: `${card.prompt} Telefonda tek parmak kaydırma, net HUD puan göstergesi ve anında tekrar oyna düğmesi kusursuz çalışsın.`
        },
        {
          label: "Günlük görev & rozet sistemi ekle",
          prompt: `${card.prompt} Oyuncuyu bağlayan 3 mini görev, başarı rozeti ve ses efektleri (aç/kapa) ekle.`
        }
      ];
    } else if (card.category === "site") {
      howItFits = hasProject
        ? `“${targetName}” için bu vitrinin yerleşim ritmini, renk dengesini ve dönüşüm bölümlerini uyarlayabilirim.`
        : `Hero vitrini, ${(card.features || []).slice(0, 2).join(" ve ")} bloklarıyla yayına hazır bir web sitesi akışı kurar.`;
      suggestions = [
        {
          label: "WhatsApp & teklif formu ekle",
          prompt: `${card.prompt} Hızlı WhatsApp iletişim butonu ve anlık fiyat/teklif hesaplama bölümü ekle.`
        },
        {
          label: "Koyu cam efektli premium sürüm",
          prompt: `${card.prompt} Koyu safir zemin, zarif cam katmanlar, akıcı geçişler ve yüksek kontrastlı tipografiyle tasarla.`
        },
        {
          label: "Mobil-öncelikli sade akış",
          prompt: `${card.prompt} Telefonda tek elle rahat gezilen alt gezinme, hızlı açılan kartlar ve sıfır yatay taşma ile hazırla.`
        }
      ];
    } else if (card.category === "template") {
      howItFits = card.useHint
        ? `Özellikle ${card.useHint.toLocaleLowerCase("tr")} için tasarlandı. İstersen 0 krediyle hemen aç, istersen isteme sürükleyip kendi sektörüne çevir.`
        : `Çalışır ekran akışıyla hız kazandırır; kartı isteme sürükleyip kendi verilerinle özelleştirebilirsin.`;
      suggestions = [
        {
          label: "Kendi sektörüme uyarla",
          prompt: `“${card.title}” şablon yapısını temel al ama içerik, örnek veriler ve etiketleri "${promptText || targetName}" konusuna tamamen uyarla.`
        },
        {
          label: "Özet grafik & filtre ekle",
          prompt: `“${card.title}” düzenine canlı KPI özet kartları, hızlı arama/filtre çubuğu ve CSV dışa aktarma ekle.`
        },
        {
          label: "Sade mobil görünümle birleştir",
          prompt: `“${card.title}” şablonunu hem masaüstü panel hem telefonda kart tabanlı akıcı mobil uygulama olarak çalışacak biçimde geliştir.`
        }
      ];
    } else {
      // Mobile App
      howItFits = hasProject
        ? `“${targetName}” için bu mobil uygulamanın ekran geçişlerini (${(card.screens || []).join(" › ")}) ve tonal kart dilini aktarabilirsin.`
        : `${(card.screens || []).length || 3} etkileşimli ekran (${(card.screens || []).join(" · ")}) ve ${card.sectorLabel} becerileriyle doğrudan çalışır bir mobil deneyim üretir.`;
      suggestions = [
        {
          label: "Gerçekçi Türkçe verilerle doldur",
          prompt: `${card.prompt} Tüm ekranları gerçekçi Türkçe örnek veriler, çalışan arama/filtre ve yerel kaydetme (localStorage) ile doldur.`
        },
        {
          label: "Özel tema & marka rengi ver",
          prompt: `${card.prompt} Açık/koyu tema geçişi ve temiz tonal düğmelerle (sert gölgesiz) modern arayüz tasarla.`
        },
        {
          label: "Yönetici özet sekmesi ekle",
          prompt: `${card.prompt} Alt menüye günlük özet, bildirimler ve hızlı işlem ekleme penceresi ekle.`
        }
      ];
    }

    return {
      whatItIs,
      howItFits,
      suggestions
    };
  }

  function buildLocalBrainstormIdeas(card, promptText, visualDesc) {
    const topic = String(visualDesc || promptText || card.title).trim();
    if (card.category === "visual") {
      return [
        {
          title: "Editoryal Işık & Derinlik",
          detail: `“${topic}” için sıcak anahtar ışık + soğuk kenar vurgusuyla yüksek kaliteli vitrin görseli.`,
          prompt: `${buildVisualBrief(card, visualDesc, promptText)} Sıcak anahtar ışık, ince kenar vurgusu ve temiz arka plan derinliği kullan.`
        },
        {
          title: "Minimalist Marka Kompozisyonu",
          detail: "Bol nefes alanı, tek güçlü odak nesnesi ve metin yerleşimine hazır düzen.",
          prompt: `${buildVisualBrief(card, visualDesc, promptText)} Minimalist kompozisyon, geniş negatif alan, sade geometrik kaide ve keskin odak.`
        },
        {
          title: "Canlı Hareket & Atmosfer",
          detail: "Dinamik açı, derin renk paleti ve hikâye anlatan ortam detayları.",
          prompt: `${buildVisualBrief(card, visualDesc, promptText)} Dinamik kamera açısı, sinematik atmosfer ve hikâye anlatan çevre detayları ekle.`
        }
      ];
    }
    if (card.category === "game") {
      return [
        {
          title: "Hızlı Günlük Meydan Okuma",
          detail: "Her gün değişen hedef ve 60 saniyelik hızlı tur modu ekle.",
          prompt: `${card.prompt} 60 saniyelik hızlı meydan okuma modu, günlük hedef görevi ve skor paylaşım kartı ekle.`
        },
        {
          title: "Görsel & Ses Geri Bildirimi",
          detail: "Web Audio sentetik sesler, kombo parlama ve titreşimli dokunma hissi.",
          prompt: `${card.prompt} Web Audio ile hafif retro ses efektleri (kapatılabilir), kombo çarpanı ve parçacık patlamaları ekle.`
        },
        {
          title: "Karakter & Tema Seçici",
          detail: "Başlangıçta 3 farklı arena teması ve kilit açılabilir görünüm sun.",
          prompt: `${card.prompt} Başlangıç ekranında 3 farklı arena teması (Neon, Uzay, Gün Işığı) ve skorla açılan kostüm seçici ekle.`
        }
      ];
    }
    return [
      {
        title: "Hızlı Dönüşüm Akışı",
        detail: `“${topic}” için ilk ekranda tek net eylem, 2 adımda tamamlanan akış.`,
        prompt: `${card.prompt} İlk ekranda net değer önerisi, 2 adımda tamamlanan hızlı işlem akışı ve anlık geri bildirim ekle.`
      },
      {
        title: "Etkileşimli Canlı Veri & Filtre",
        detail: "Anlık arama, etiket filtreleri, favorileme ve cihazda kalıcı kayıt.",
        prompt: `${card.prompt} Anlık arama, kategori filtreleri, favori ekleme ve tüm verilerin localStorage'da kalıcı saklanmasını ekle.`
      },
      {
        title: "Görsel Vitrin & Detay Çekmecesi",
        detail: "Kartlara tıklandığında açılan detaylı inceleme paneli ve karşılaştırma.",
        prompt: `${card.prompt} Kartlara tıklandığında açılan zarif detay penceresi, adım adım önizleme ve karşılaştırma özelliği ekle.`
      }
    ];
  }

  function GitmappStudioFlowStage({ React, html, Icon, api, toast, track }) {
    const { useState, useEffect, useMemo, useRef, useCallback } = React;

    function CardPreviewStage({ card, visualDesc }) {
      const p = card.palette || { bg: "#0f172a", surface: "#1e293b", primary: "#3b82f6", accent: "#38bdf8", ink: "#f8fafc" };
      const imgSrc = resolveCardPreviewImage(card);
      const [imgBroken, setImgBroken] = useState(false);
      useEffect(() => { setImgBroken(false); }, [imgSrc]);
      const hasRealImg = !!imgSrc && !imgBroken;
      const vars = {
        "--sfs-bg": p.bg,
        "--sfs-surf": p.surface,
        "--sfs-pri": p.primary,
        "--sfs-acc": p.accent,
        "--sfs-ink": p.ink
      };

      if (card.category === "visual") {
        const caption = String(visualDesc || "").trim() || card.subtitle;
        return html`<div class="gm-sfs-visual gm-sfs-stage-visual" style=${vars} aria-hidden="true">
          <span class="gm-sfs-v-orb o1"></span>
          <span class="gm-sfs-v-orb o2"></span>
          <div class=${"gm-sfs-v-frame" + (hasRealImg ? " has-real-img" : "")}>
            <div class="gm-sfs-v-top">
              <span class="gm-sfs-v-ratio">${card.ratio || "16:9"}</span>
              <span class="gm-sfs-v-lens"><${Icon} n="camera" s=${11}/> AI Görsel</span>
            </div>
            <div class=${"gm-sfs-v-canvas" + (hasRealImg ? " has-real-img" : "")}>
              ${hasRealImg
                ? html`<img class="gm-sfs-real-img" src=${imgSrc} alt="" loading="lazy" decoding="async" draggable="false" onError=${() => setImgBroken(true)}/>`
                : html`<span class="gm-sfs-v-shape s1"></span><span class="gm-sfs-v-shape s2"></span><span class="gm-sfs-v-grid"></span>`}
            </div>
            <div class="gm-sfs-v-cap">${caption}</div>
          </div>
        </div>`;
      }

      if (card.category === "game") {
        return html`<div class="gm-sfs-visual gm-sfs-stage-game" style=${vars} aria-hidden="true">
          <div class=${"gm-sfs-game-hud" + (hasRealImg ? " has-real-img" : "")}>
            <div class="gm-sfs-game-bar">
              <span>SKOR <b>2.480</b></span>
              <span class="gm-sfs-game-lives">♥♥♥</span>
            </div>
            <div class=${"gm-sfs-game-arena" + (hasRealImg ? " has-real-img" : "")}>
              ${hasRealImg
                ? html`<img class="gm-sfs-real-img" src=${imgSrc} alt="" loading="lazy" decoding="async" draggable="false" onError=${() => setImgBroken(true)}/><span class="gm-sfs-game-scrim"></span>`
                : html`<span class="gm-sfs-game-grid"></span><span class="gm-sfs-game-orb"></span><span class="gm-sfs-game-ship"></span><span class="gm-sfs-game-target t1"></span><span class="gm-sfs-game-target t2"></span>`}
            </div>
            <div class="gm-sfs-game-foot">
              <span>${card.controls || "Dokunmatik & Klavye"}</span>
              <em>${card.metric || "Oynanabilir"}</em>
            </div>
          </div>
        </div>`;
      }

      if (card.category === "site") {
        return html`<div class="gm-sfs-visual gm-sfs-stage-web" style=${vars} aria-hidden="true">
          <div class=${"gm-sfs-browser" + (hasRealImg ? " has-real-img" : "")}>
            <div class="gm-sfs-b-bar">
              <i></i><i></i><i></i>
              <span>${card.title.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 14) || "site"}.com</span>
            </div>
            ${hasRealImg
              ? html`<div class="gm-sfs-real-frame"><img class="gm-sfs-real-img" src=${imgSrc} alt="" loading="lazy" decoding="async" draggable="false" onError=${() => setImgBroken(true)}/></div>`
              : html`<div class="gm-sfs-b-hero">
                  <small>${card.sectorLabel}</small>
                  <strong>${card.title}</strong>
                  <span class="gm-sfs-b-cta"></span>
                </div>
                <div class="gm-sfs-b-cards">
                  ${(card.features || ["Vitrin", "Akış", "İletişim"]).slice(0, 3).map((f, idx) => html`<span key=${idx}>${f}</span>`)}
                </div>`}
          </div>
        </div>`;
      }

      if (card.category === "template") {
        return html`<div class="gm-sfs-visual gm-sfs-stage-tpl" style=${vars} aria-hidden="true">
          <div class=${"gm-sfs-dash" + (hasRealImg ? " has-real-img" : "")}>
            ${hasRealImg
              ? html`<div class="gm-sfs-real-frame gm-sfs-tpl-shot"><img class="gm-sfs-real-img" src=${imgSrc} alt="" loading="lazy" decoding="async" draggable="false" onError=${() => setImgBroken(true)}/></div>`
              : html`<div class="gm-sfs-dash-side">
                  <b></b><i></i><i></i><i></i>
                </div>
                <div class="gm-sfs-dash-main">
                  <div class="gm-sfs-dash-kpis">
                    <div class="gm-sfs-dash-kpi">
                      <small>${card.sectorLabel}</small>
                      <strong>${card.emoji ? card.emoji + " " : ""}${card.metric || "Hazır"}</strong>
                    </div>
                    <div class="gm-sfs-dash-kpi sub">
                      <small>${(card.features && card.features[0]) || "Akış"}</small>
                      <b>%98</b>
                    </div>
                  </div>
                  <div class="gm-sfs-dash-rows">
                    <span><i></i><b></b></span>
                    <span><i></i><b></b></span>
                    <span><i></i><b></b></span>
                  </div>
                </div>`}
          </div>
        </div>`;
      }

      // Default: Mobile App Phone Mockup
      return html`<div class="gm-sfs-visual gm-sfs-stage-phone" style=${vars} aria-hidden="true">
        <div class=${"gm-sfs-phone" + (hasRealImg ? " has-real-img" : "")}>
          <div class="gm-sfs-p-notch"></div>
          ${hasRealImg
            ? html`<img class="gm-sfs-real-img" src=${imgSrc} alt="" loading="lazy" decoding="async" draggable="false" onError=${() => setImgBroken(true)}/>`
            : html`<div class="gm-sfs-p-top">
                <span>${card.title.split(" ")[0]}</span>
                <b></b>
              </div>
              <div class="gm-sfs-p-hero">
                <small>${(card.screens && card.screens[0]) || "Özet"}</small>
                <strong>${card.metric || "Hazır"}</strong>
              </div>
              <div class="gm-sfs-p-chips">
                ${(card.screens || ["Ana", "Akış", "Profil"]).slice(0, 3).map((s, idx) => html`<span key=${idx}>${s}</span>`)}
              </div>
              <div class="gm-sfs-p-rows">
                <span><i></i><b></b></span>
                <span><i></i><b></b></span>
              </div>`}
        </div>
      </div>`;
    }

    function FlowRefTray({ refs = [], onRemove, onClear }) {
      if (!refs || !refs.length) return null;
      return html`<div class="gm-sfs-ref-tray" role="list" aria-label="İsteme sürüklenen akış kartları">
        ${refs.map((ref) => {
          const meta = CATEGORY_META[ref.category] || CATEGORY_META.template;
          const thumbSrc = resolveCardPreviewImage(ref);
          return html`<div class="gm-sfs-ref-chip" role="listitem" key=${ref.id} data-cat=${ref.category}>
            <span class="gm-sfs-ref-thumb-wrap" aria-hidden="true">
              ${thumbSrc
                ? html`<img class="gm-sfs-ref-thumb" src=${thumbSrc} alt="" loading="lazy" decoding="async"/>`
                : html`<span class="gm-sfs-ref-dot" style=${{ background: ref.palette?.primary || "var(--spectrum-accent)" }}></span>`}
            </span>
            <span class="gm-sfs-ref-text">
              <b>${ref.title}</b>
              <small><${Icon} n=${meta.icon} s=${10}/> ${ref.category === "visual" && ref.visualDesc ? ref.visualDesc.slice(0, 36) : (ref.ratio ? meta.short + " · " + ref.ratio : meta.short)}</small>
            </span>
            <button type="button" class="gm-sfs-ref-x" aria-label=${ref.title + " referansını kaldır"} onClick=${() => onRemove && onRemove(ref.id)}>
              <${Icon} n="x" s=${11} w=${2.4}/>
            </button>
          </div>`;
        })}
        ${refs.length > 1 && html`<button type="button" class="gm-sfs-ref-clear" onClick=${onClear}>Temizle</button>`}
      </div>`;
    }

    function StudioFlowStage({
      variant = "start",
      promptText = "",
      kind = "app",
      hasProject = false,
      projectTitle = "",
      busy = false,
      templateLib = [],
      curatedThemes = [],
      auth = null,
      apiOnline = true,
      selectedIds = [],
      defaultExpanded = true,
      onClose = null,
      onDropToPrompt,
      onApplySuggestion,
      onLaunchCard,
      onOpenTemplate,
      onOpenVisualStudio
    }) {
      const [expanded, setExpanded] = useState(!!defaultExpanded);
      const [category, setCategory] = useState("all");
      const [userPickedCat, setUserPickedCat] = useState(false);
      const [search, setSearch] = useState("");
      const [visualDesc, setVisualDesc] = useState("");
      const [hoveredId, setHoveredId] = useState(null);
      const [activeId, setActiveId] = useState(null);
      const [draggingId, setDraggingId] = useState(null);
      const [aiIdeas, setAiIdeas] = useState({});
      const [ideaBusy, setIdeaBusy] = useState(false);
      const [scrollState, setScrollState] = useState({ left: false, right: true, index: 1 });
      const [touchGhost, setTouchGhost] = useState(null);

      const sectionRef = useRef(null);
      const trackRef = useRef(null);
      const dragPanRef = useRef({ down: false, startX: 0, startScroll: 0, moved: false });
      const prevBusyRef = useRef(!!busy);
      const isCoarsePointer = useMemo(() => {
        try { return !!global.matchMedia?.("(pointer: coarse)").matches; } catch { return false; }
      }, []);

      const catalog = useMemo(
        () => buildFlowCatalog({
          mobileTemplates: global.GM_PREMIUM_MOBILE_50?.TEMPLATES,
          templateLib,
          curatedThemes
        }),
        [templateLib, curatedThemes]
      );

      const context = useMemo(
        () => analyzeFlowContext(promptText, kind, hasProject),
        [promptText, kind, hasProject]
      );

      // Sync category subtly when user types an explicit visual/game/web/template intent (without jolting open mid-stream)
      useEffect(() => {
        if (userPickedCat) return;
        if (context.explicitIntent && context.detectedCategory !== "all") {
          setCategory(context.detectedCategory);
        }
      }, [context.explicitIntent, context.detectedCategory, userPickedCat]);

      // Antigravity flow continuity: when a prompt starts running inside an active Studio flow, dismiss/fold the inline deck so the live work timeline stays unobstructed
      useEffect(() => {
        if (variant === "inline" && busy && !prevBusyRef.current) {
          setActiveId(null);
          if (typeof onClose === "function") onClose();
          else setExpanded(false);
        }
        prevBusyRef.current = !!busy;
      }, [busy, variant, onClose]);

      const revealInlineStage = useCallback(() => {
        if (variant !== "inline") return;
        try {
          const raf = global.requestAnimationFrame || ((fn) => setTimeout(fn, 16));
          raf(() => {
            sectionRef.current?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
          });
        } catch {}
      }, [variant]);

      const ranked = useMemo(
        () => rankFlowItems(catalog, {
          category,
          promptText,
          kind,
          searchQuery: search,
          hasProject,
          limit: variant === "inline" ? 18 : 28
        }),
        [catalog, category, promptText, kind, search, hasProject, variant]
      );

      const items = ranked.items;
      const hoveredCard = useMemo(() => items.find((c) => c.id === hoveredId) || null, [items, hoveredId]);
      const activeCard = useMemo(() => items.find((c) => c.id === activeId) || catalog.find((c) => c.id === activeId) || null, [items, catalog, activeId]);

      const narration = useMemo(
        () => buildAgentNarration({
          context,
          category,
          count: items.length,
          busy,
          hasProject,
          projectTitle,
          hoveredCard,
          activeCard
        }),
        [context, category, items.length, busy, hasProject, projectTitle, hoveredCard, activeCard]
      );

      const activeGuide = useMemo(
        () => buildCardAgentGuide(activeCard, { promptText, visualDesc, projectTitle, hasProject }),
        [activeCard, promptText, visualDesc, projectTitle, hasProject]
      );

      const updateScrollIndicators = useCallback(() => {
        const el = trackRef.current;
        if (!el) return;
        const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
        const cardStep = variant === "inline" ? 248 : 276;
        const idx = Math.max(1, Math.min(items.length || 1, Math.round(el.scrollLeft / cardStep) + 1));
        setScrollState({
          left: el.scrollLeft > 8,
          right: maxScroll > 8 && el.scrollLeft < maxScroll - 8,
          index: idx
        });
      }, [items.length, variant]);

      useEffect(() => {
        updateScrollIndicators();
      }, [items.length, expanded, category, updateScrollIndicators]);

      // Escape closes active Agent Insight Drawer first, or dismisses on-demand inline vitrin
      useEffect(() => {
        if (!activeId && !(variant === "inline" && typeof onClose === "function")) return;
        const onKey = (e) => {
          if (e.key !== "Escape") return;
          if (activeId) { setActiveId(null); return; }
          if (variant === "inline" && typeof onClose === "function") onClose();
        };
        global.addEventListener?.("keydown", onKey);
        return () => global.removeEventListener?.("keydown", onKey);
      }, [activeId, variant, onClose]);

      const scrollByCards = (dir) => {
        const el = trackRef.current;
        if (!el) return;
        const step = Math.max(240, Math.round(el.clientWidth * 0.78));
        el.scrollBy({ left: dir * step, behavior: "smooth" });
      };

      const handleTrackWheel = (e) => {
        const el = trackRef.current;
        if (!el) return;
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && el.scrollWidth > el.clientWidth + 4) {
          if (e.shiftKey) {
            e.preventDefault();
            el.scrollLeft += e.deltaY;
          }
        }
      };

      // Smooth pointer swipe-to-pan on desktop mouse drag (touch uses native momentum scroll-snap)
      const handleTrackPointerDown = (e) => {
        if (e.pointerType !== "mouse" || e.button !== 0) return;
        if (e.target.closest("button, input, textarea, [draggable='true']")) return;
        const el = trackRef.current;
        if (!el) return;
        dragPanRef.current = { down: true, startX: e.clientX, startScroll: el.scrollLeft, moved: false };
      };
      const handleTrackPointerMove = (e) => {
        const st = dragPanRef.current;
        if (!st.down || !trackRef.current) return;
        const dx = e.clientX - st.startX;
        if (Math.abs(dx) > 5) st.moved = true;
        if (st.moved) {
          trackRef.current.scrollLeft = st.startScroll - dx;
        }
      };
      const handleTrackPointerUp = () => {
        dragPanRef.current.down = false;
      };

      const deliverCardToPrompt = useCallback((card, source = "click") => {
        const payload = buildFlowCardPayload(card, { visualDesc, promptText });
        if (!payload) return;
        onDropToPrompt && onDropToPrompt(payload, source);
        track && track("studio_flow_attach", { category: card.category, query: card.id, meta: { source } });
        if (variant === "inline") {
          setActiveId(null);
          if (typeof onClose === "function") onClose();
          else setExpanded(false);
        }
      }, [visualDesc, promptText, onDropToPrompt, track, variant, onClose]);

      // Desktop HTML5 Drag-to-Prompt
      const handleCardDragStart = (e, card) => {
        const payload = buildFlowCardPayload(card, { visualDesc, promptText });
        if (!payload) return;
        setDraggingId(card.id);
        try {
          e.dataTransfer.effectAllowed = "copy";
          e.dataTransfer.setData(FLOW_MIME, JSON.stringify(payload));
          e.dataTransfer.setData("text/plain", payload.prompt);
        } catch {}
        global.document?.documentElement?.classList?.add("gm-sfs-dragging-prompt");
        global.GitmappGestures?.setGlobalDrag?.(true);
      };

      const handleCardDragEnd = () => {
        setDraggingId(null);
        global.document?.documentElement?.classList?.remove("gm-sfs-dragging-prompt");
        global.GitmappGestures?.setGlobalDrag?.(false);
      };

      // Touch & Pointer Drag-Handle to Prompt Box (works on mobile & tablet where HTML5 DnD isn't supported!)
      const startTouchDragToPrompt = (e, card) => {
        e.stopPropagation();
        e.preventDefault();
        const payload = buildFlowCardPayload(card, { visualDesc, promptText });
        if (!payload) return;
        const doc = global.document;
        if (!doc) return;
        setDraggingId(card.id);
        setTouchGhost({
          title: card.title,
          cat: CATEGORY_META[card.category]?.short || "Şablon",
          color: card.palette?.primary || "#8ab4f8",
          previewImage: payload.previewImage || null,
          category: card.category,
          x: e.clientX,
          y: e.clientY,
          over: false
        });
        doc.documentElement.classList.add("gm-sfs-dragging-prompt");
        global.GitmappGestures?.setGlobalDrag?.(true);

        const isOverPrompt = (x, y) => {
          const targets = doc.querySelectorAll(".prompt-shell, .gbox, .home-reference-composer");
          for (const el of targets) {
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.height > 0 && x >= r.left - 20 && x <= r.right + 20 && y >= r.top - 24 && y <= r.bottom + 24) {
              return true;
            }
          }
          return false;
        };

        const onMove = (ev) => {
          const over = isOverPrompt(ev.clientX, ev.clientY);
          setTouchGhost((g) => (g ? { ...g, x: ev.clientX, y: ev.clientY, over } : null));
          doc.querySelectorAll(".prompt-shell, .home-reference-composer").forEach((el) => el.classList.toggle("gm-flow-drop-active", over));
        };

        const onUp = (ev) => {
          global.removeEventListener("pointermove", onMove);
          global.removeEventListener("pointerup", onUp);
          global.removeEventListener("pointercancel", onUp);
          setDraggingId(null);
          setTouchGhost(null);
          doc.documentElement.classList.remove("gm-sfs-dragging-prompt");
          doc.querySelectorAll(".prompt-shell, .home-reference-composer").forEach((el) => el.classList.remove("gm-flow-drop-active"));
          global.GitmappGestures?.setGlobalDrag?.(false);
          if (isOverPrompt(ev.clientX, ev.clientY)) {
            deliverCardToPrompt(card, "touch-drop");
            try {
              global.dispatchEvent(new CustomEvent(FLOW_DROP_EVENT, { detail: payload }));
            } catch {}
          }
        };

        global.addEventListener("pointermove", onMove);
        global.addEventListener("pointerup", onUp);
        global.addEventListener("pointercancel", onUp);
      };

      // Agent "Fikir al" (instant tailored ideas + optional live AI assist)
      const askAgentForIdeas = async (card) => {
        if (!card || ideaBusy) return;
        const localIdeas = buildLocalBrainstormIdeas(card, promptText, visualDesc);
        setAiIdeas((prev) => ({ ...prev, [card.id]: { items: localIdeas, live: false } }));
        track && track("studio_flow_idea", { category: card.category, query: card.id });

        if (!api || !apiOnline || !auth?.user) {
          toast && toast("Ajan fikirleri hazır — beğendiğine dokunup isteme ekle");
          return;
        }
        setIdeaBusy(true);
        try {
          const subject = String(visualDesc || promptText || projectTitle || card.title).trim();
          const ask = `Kullanıcı Gitmapp Stüdyo akışında "${card.title}" (${CATEGORY_META[card.category]?.label || "Şablon"}) kartını inceliyor. Konu: "${subject}". Bu kartı projeye dönüştürmek veya geliştirmek için tam 3 kısa, somut ve yaratıcı Türkçe öneri yaz. Her satır "Başlık: Kısa açıklama" biçiminde olsun, numaralandırma veya ekstra giriş yazma.`;
          const res = await api("POST", "/api/ai/assist", {
            messages: [{ role: "user", content: ask }],
            context: { page: "studio-flow", card: card.title, category: card.category }
          });
          const lines = String(res?.reply || "")
            .split("\n")
            .map((l) => l.replace(/^[-•*\d.)\s]+/, "").trim())
            .filter((l) => l.length > 8)
            .slice(0, 3);
          if (lines.length >= 2) {
            const parsed = lines.map((line, i) => {
              const sep = line.indexOf(":");
              const title = sep > 0 && sep < 48 ? line.slice(0, sep).trim() : `Ajan Önerisi ${i + 1}`;
              const detail = sep > 0 && sep < 48 ? line.slice(sep + 1).trim() : line;
              return {
                title,
                detail,
                prompt: `${buildFlowCardPayload(card, { visualDesc, promptText }).prompt} Ayrıca şu fikri uygula: ${title} — ${detail}`
              };
            });
            setAiIdeas((prev) => ({ ...prev, [card.id]: { items: parsed, live: true } }));
          }
        } catch {
          // Local ideas already visible — fail gracefully without interrupting flow
        } finally {
          setIdeaBusy(false);
        }
      };

      const selectCategory = (id) => {
        setCategory(id);
        setUserPickedCat(true);
        if (!expanded) {
          setExpanded(true);
          revealInlineStage();
        }
        track && track("studio_flow_category", { category: id });
      };

      const toggleExpanded = () => {
        setExpanded((v) => {
          const next = !v;
          if (next) revealInlineStage();
          return next;
        });
      };

      const isVisualMode = category === "visual" || (category === "all" && context.detectedCategory === "visual");
      const showVisualBar = isVisualMode || !!visualDesc.trim();
      const selectedSet = useMemo(() => new Set(selectedIds || []), [selectedIds]);
      const cardIdeas = activeCard ? aiIdeas[activeCard.id] : null;
      const compactInline = variant === "inline" && !expanded;

      return html`<section
        ref=${sectionRef}
        class=${"gm-sfs gm-sfs-" + variant + (expanded ? " is-open" : " is-compact") + (draggingId ? " is-dragging" : "")}
        data-spectrum-owned
        aria-label="Stüdyo Akış Sahnesi ve Ajan Vitrini"
      >
        <div class="gm-sfs-head">
          <div class="gm-sfs-agent-lead">
            <span class="gm-sfs-agent-badge" aria-hidden="true">
              <${Icon} n="gitmappAgent" s=${16}/>
            </span>
            <div class="gm-sfs-agent-copy">
              <div class="gm-sfs-agent-top">
                <strong class="gm-sfs-title">Stüdyo Akış Vitrini</strong>
                <span class="gm-sfs-pill-live">${compactInline ? (busy ? "Üretim sürüyor · eklemek için aç" : (projectTitle ? "“" + projectTitle + "” · şablon & görsel ekle" : "Şablon, ekran & görsel ekle")) : (items.length + " seçki · sürükle & kaydır")}</span>
              </div>
              ${!compactInline && html`<p class="gm-sfs-narration" aria-live="polite">${narration}</p>`}
            </div>
          </div>
          <div class="gm-sfs-head-actions">
            ${expanded && html`<div class="gm-sfs-arrows" role="group" aria-label="Kartları yana kaydır">
              <button
                type="button"
                class="gm-sfs-nav-btn"
                aria-label="Önceki kartlara kaydır"
                title="Sola kaydır"
                disabled=${!scrollState.left}
                onClick=${() => scrollByCards(-1)}
              ><${Icon} n="chevLeft" s=${16}/></button>
              <span class="gm-sfs-counter" aria-hidden="true">${Math.min(scrollState.index, items.length || 1)}/${items.length || 1}</span>
              <button
                type="button"
                class="gm-sfs-nav-btn"
                aria-label="Sonraki kartlara kaydır"
                title="Sağa kaydır"
                disabled=${!scrollState.right}
                onClick=${() => scrollByCards(1)}
              ><${Icon} n="chevRight" s=${16}/></button>
            </div>`}
            ${variant === "inline" && typeof onClose === "function"
              ? html`<button
                  type="button"
                  class="gm-sfs-toggle gm-sfs-close-btn"
                  aria-label="Akış vitrinini kapat"
                  title="Vitrini kapat (Esc)"
                  onClick=${onClose}
                >
                  <span>Kapat</span>
                  <${Icon} n="x" s=${15}/>
                </button>`
              : html`<button
                  type="button"
                  class="gm-sfs-toggle"
                  aria-expanded=${expanded}
                  aria-label=${expanded ? "Akış vitrinini daralt" : "Akış vitrinini yana aç"}
                  onClick=${toggleExpanded}
                >
                  <span>${expanded ? "Daralt" : "Vitrini Aç"}</span>
                  <${Icon} n=${expanded ? "chevUp" : "chevDown"} s=${15}/>
                </button>`}
          </div>
        </div>

        <div class="gm-sfs-toolbar">
          <div class="gm-sfs-cats" role="tablist" aria-label="Akış kategorileri" data-no-gesture="true">
            ${FLOW_CATEGORIES.map((cat) => html`<button
              type="button"
              role="tab"
              key=${cat.id}
              class="gm-sfs-cat"
              aria-selected=${expanded && category === cat.id}
              onClick=${() => selectCategory(cat.id)}
            >
              <${Icon} n=${cat.icon} s=${14}/>
              <span>${cat.label}</span>
            </button>`)}
          </div>
          ${expanded && html`<label class="gm-sfs-search">
            <${Icon} n="search" s=${14}/>
            <input
              type="search"
              aria-label="Akış vitrininde ara"
              placeholder="Vitrinde ara…"
              value=${search}
              onInput=${(e) => setSearch(e.target.value)}
            />
            ${search && html`<button type="button" class="gm-sfs-search-x" aria-label="Aramayı temizle" onClick=${() => setSearch("")}><${Icon} n="x" s=${12}/></button>`}
          </label>`}
        </div>

        ${expanded && showVisualBar && html`<div class="gm-sfs-visual-bar" role="region" aria-label="Görsel tarifi oluşturucu">
          <span class="gm-sfs-vb-ic" aria-hidden="true"><${Icon} n="wand" s=${15}/></span>
          <input
            type="text"
            class="gm-sfs-vb-in"
            aria-label="İstediğin görseli tarif et"
            placeholder="İstediğin görseli tarif et (örn. Mat siyah kahve paketi, sıcak stüdyo ışığı) — sonra beğendiğin stil kartını isteme sürükle…"
            value=${visualDesc}
            onInput=${(e) => setVisualDesc(e.target.value)}
          />
          ${visualDesc.trim() && onOpenVisualStudio && html`<button
            type="button"
            class="gm-sfs-vb-go"
            onClick=${() => {
              const firstVis = items.find((c) => c.category === "visual") || CURATED_VISUAL_CARDS[0];
              onOpenVisualStudio(buildVisualBrief(firstVis, visualDesc, promptText), firstVis);
            }}
          >
            <${Icon} n="image" s=${14}/>
            <span>Görsel Üret</span>
          </button>`}
        </div>`}

        ${expanded && html`<div class="gm-sfs-stage-body">
          <div
            ref=${trackRef}
            class="gm-sfs-track"
            role="list"
            aria-label="Yatay kaydırılabilir Stüdyo akış kartları"
            data-no-gesture="true"
            onScroll=${updateScrollIndicators}
            onWheel=${handleTrackWheel}
            onPointerDown=${handleTrackPointerDown}
            onPointerMove=${handleTrackPointerMove}
            onPointerUp=${handleTrackPointerUp}
            onPointerLeave=${handleTrackPointerUp}
          >
            ${items.map((card) => {
              const meta = CATEGORY_META[card.category] || CATEGORY_META.template;
              const isSelected = selectedSet.has(card.id);
              const isActive = activeId === card.id;
              return html`<article
                key=${card.id}
                role="listitem"
                class=${"gm-sfs-card" + (isSelected ? " is-picked" : "") + (isActive ? " is-active" : "") + (draggingId === card.id ? " is-dragging" : "")}
                data-cat=${card.category}
                draggable=${!isCoarsePointer}
                onDragStart=${(e) => handleCardDragStart(e, card)}
                onDragEnd=${handleCardDragEnd}
                onMouseEnter=${() => setHoveredId(card.id)}
                onMouseLeave=${() => setHoveredId((prev) => (prev === card.id ? null : prev))}
              >
                <div class="gm-sfs-card-top" onClick=${() => setActiveId((prev) => (prev === card.id ? null : card.id))}>
                  <span class="gm-sfs-cat-badge"><${Icon} n=${meta.icon} s=${11}/> ${meta.short}</span>
                  <span class="gm-sfs-metric-badge">${card.metric || card.sectorLabel}</span>
                  <${CardPreviewStage} card=${card} visualDesc=${visualDesc}/>
                </div>
                <div class="gm-sfs-card-body">
                  <button
                    type="button"
                    class="gm-sfs-card-open"
                    aria-expanded=${isActive}
                    onClick=${() => setActiveId((prev) => (prev === card.id ? null : card.id))}
                  >
                    <div class="gm-sfs-card-head">
                      <h3>${card.title}</h3>
                      <span class="gm-sfs-swatches" aria-hidden="true">
                        <i style=${{ background: card.palette?.bg || "#171b24" }}></i>
                        <i style=${{ background: card.palette?.primary || "#8ab4f8" }}></i>
                        <i style=${{ background: card.palette?.accent || "#7dd3fc" }}></i>
                      </span>
                    </div>
                    <p>${card.subtitle}</p>
                    <div class="gm-sfs-tags">
                      ${(card.features || []).slice(0, 2).map((f) => html`<span key=${f}>${f}</span>`)}
                    </div>
                  </button>
                  <div class="gm-sfs-card-foot">
                    <button
                      type="button"
                      class="gm-sfs-drag-pill"
                      title="İstem kutusuna sürükle veya tıkla"
                      aria-label=${card.title + " kartını isteme sürükle"}
                      onPointerDown=${(e) => {
                        if (e.pointerType !== "mouse") startTouchDragToPrompt(e, card);
                      }}
                      onClick=${(e) => { e.stopPropagation(); deliverCardToPrompt(card, "quick-add"); }}
                    >
                      <${Icon} n=${isSelected ? "check" : "move"} s=${13}/>
                      <span>${isSelected ? "İstemde" : "İsteme Sürükle"}</span>
                    </button>
                    <button
                      type="button"
                      class=${"gm-sfs-idea-btn" + (isActive ? " on" : "")}
                      aria-label=${card.title + " için ajan açıklaması ve fikir al"}
                      title="Ajan açıklaması ve fikir al"
                      onClick=${(e) => {
                        e.stopPropagation();
                        setActiveId(card.id);
                        if (!aiIdeas[card.id]) askAgentForIdeas(card);
                      }}
                    >
                      <${Icon} n="lightbulb" s=${14}/>
                      <span>Fikir Al</span>
                    </button>
                  </div>
                </div>
              </article>`;
            })}
            ${!items.length && html`<div class="gm-sfs-empty" role="status">
              <${Icon} n="search" s=${18}/>
              <span>“${search}” ile eşleşen akış kartı bulunamadı. Farklı bir kelime dene veya Tümü sekmesine geç.</span>
            </div>`}
          </div>

          ${activeCard && activeGuide && html`<div class="gm-sfs-agent-drawer" role="region" aria-label=${activeCard.title + " ajan rehberi"}>
            <div class="gm-sfs-ad-head">
              <div class="gm-sfs-ad-id">
                <span class=${"gm-sfs-ad-thumb-wrap" + (activeCard.category === "app" ? " is-portrait" : "")} aria-hidden="true">
                  <img class="gm-sfs-ad-thumb" src=${resolveCardPreviewImage(activeCard)} alt="" loading="lazy" decoding="async"/>
                </span>
                <div>
                  <strong>${activeCard.title}</strong>
                  <small>${CATEGORY_META[activeCard.category]?.label} · ${activeCard.sectorLabel}</small>
                </div>
              </div>
              <button type="button" class="gm-sfs-ad-close" aria-label="Ajan rehberini kapat" onClick=${() => setActiveId(null)}>
                <${Icon} n="x" s=${15}/>
              </button>
            </div>

            <div class="gm-sfs-ad-grid">
              <div class="gm-sfs-ad-col">
                <span class="gm-sfs-ad-kicker"><${Icon} n="gitmappAgent" s=${13}/> Ajan Açıklaması</span>
                <p class="gm-sfs-ad-p">${activeGuide.whatItIs}</p>
                <p class="gm-sfs-ad-fit">${activeGuide.howItFits}</p>
                <div class="gm-sfs-ad-ctas">
                  <button
                    type="button"
                    class="gm-sfs-cta-primary"
                    onClick=${() => deliverCardToPrompt(activeCard, "drawer-add")}
                  >
                    <${Icon} n="plus" s=${14}/>
                    <span>İsteme Ekle</span>
                  </button>
                  <button
                    type="button"
                    class="gm-sfs-cta-secondary"
                    disabled=${busy}
                    onClick=${() => {
                      const payload = buildFlowCardPayload(activeCard, { visualDesc, promptText });
                      onLaunchCard && onLaunchCard(payload);
                    }}
                  >
                    <${Icon} n="sparkles" s=${14}/>
                    <span>Hemen Üret</span>
                  </button>
                  ${activeCard.templateId && onOpenTemplate && html`<button
                    type="button"
                    class="gm-sfs-cta-secondary"
                    disabled=${busy}
                    onClick=${() => onOpenTemplate(activeCard.templateId, activeCard)}
                  >
                    <${Icon} n="play" s=${14}/>
                    <span>Hazır Aç (0 kredi)</span>
                  </button>`}
                  ${activeCard.category === "visual" && onOpenVisualStudio && html`<button
                    type="button"
                    class="gm-sfs-cta-secondary"
                    onClick=${() => onOpenVisualStudio(buildVisualBrief(activeCard, visualDesc, promptText), activeCard)}
                  >
                    <${Icon} n="image" s=${14}/>
                    <span>Görsel Atölyesi</span>
                  </button>`}
                </div>
              </div>

              <div class="gm-sfs-ad-col">
                <div class="gm-sfs-ad-subhead">
                  <span class="gm-sfs-ad-kicker"><${Icon} n="lightbulb" s=${13}/> Ajan Önerileri & Fikirler</span>
                  <button
                    type="button"
                    class="gm-sfs-refresh-idea"
                    disabled=${ideaBusy}
                    onClick=${() => askAgentForIdeas(activeCard)}
                  >
                    <${Icon} n="sparkles" s=${12}/>
                    <span>${ideaBusy ? "Düşünüyor…" : "Yeni Fikir Al"}</span>
                  </button>
                </div>

                <div class="gm-sfs-sugg-chips" role="group" aria-label="Hızlı ajan önerileri">
                  ${activeGuide.suggestions.map((sg) => html`<button
                    type="button"
                    key=${sg.label}
                    class="gm-sfs-sugg-chip"
                    onClick=${() => {
                      onApplySuggestion && onApplySuggestion(sg.prompt, activeCard);
                      track && track("studio_flow_suggestion", { category: activeCard.category, query: sg.label });
                    }}
                  >
                    <${Icon} n="wand" s=${12}/>
                    <span>${sg.label}</span>
                  </button>`)}
                </div>

                ${cardIdeas?.items?.length > 0 && html`<div class="gm-sfs-idea-list" aria-live="polite">
                  ${cardIdeas.items.map((idea, idx) => html`<button
                    type="button"
                    key=${idx}
                    class="gm-sfs-idea-item"
                    onClick=${() => {
                      onApplySuggestion && onApplySuggestion(idea.prompt, activeCard);
                      track && track("studio_flow_idea_apply", { category: activeCard.category, query: idea.title });
                    }}
                  >
                    <span>
                      <b>${idea.title}</b>
                      <small>${idea.detail}</small>
                    </span>
                    <${Icon} n="arrowRight" s=${14}/>
                  </button>`)}
                </div>`}
              </div>
            </div>
          </div>`}
        </div>`}

        ${touchGhost && html`<div
          class=${"gm-sfs-touch-ghost" + (touchGhost.over ? " is-over" : "")}
          style=${{ left: touchGhost.x + "px", top: touchGhost.y + "px" }}
          aria-hidden="true"
        >
          ${touchGhost.previewImage
            ? html`<img class=${"gm-sfs-ghost-thumb" + (touchGhost.category === "app" ? " is-portrait" : "")} src=${touchGhost.previewImage} alt=""/>`
            : html`<i style=${{ background: touchGhost.color }}></i>`}
          <span class="gm-sfs-ghost-copy">
            <b>${touchGhost.title}</b>
            <small>${touchGhost.over ? "İsteme bırak!" : touchGhost.cat}</small>
          </span>
        </div>`}
      </section>`;
    }

    return {
      StudioFlowStage,
      CardPreviewStage,
      FlowRefTray,
      FLOW_MIME,
      FLOW_DROP_EVENT,
      FLOW_CATEGORIES,
      buildFlowCatalog,
      resolveCardPreviewImage,
      analyzeFlowContext,
      rankFlowItems,
      buildFlowCardPayload,
      composePromptWithFlowRefs,
      parseFlowTransfer,
      buildAgentNarration,
      buildCardAgentGuide
    };
  }

  GitmappStudioFlowStage.FLOW_MIME = FLOW_MIME;
  GitmappStudioFlowStage.FLOW_DROP_EVENT = FLOW_DROP_EVENT;
  GitmappStudioFlowStage.FLOW_CATEGORIES = FLOW_CATEGORIES;
  GitmappStudioFlowStage.buildFlowCatalog = buildFlowCatalog;
  GitmappStudioFlowStage.resolveCardPreviewImage = resolveCardPreviewImage;
  GitmappStudioFlowStage.analyzeFlowContext = analyzeFlowContext;
  GitmappStudioFlowStage.rankFlowItems = rankFlowItems;
  GitmappStudioFlowStage.buildFlowCardPayload = buildFlowCardPayload;
  GitmappStudioFlowStage.composePromptWithFlowRefs = composePromptWithFlowRefs;
  GitmappStudioFlowStage.parseFlowTransfer = parseFlowTransfer;
  GitmappStudioFlowStage.buildAgentNarration = buildAgentNarration;
  GitmappStudioFlowStage.buildCardAgentGuide = buildCardAgentGuide;

  global.GitmappStudioFlowStage = GitmappStudioFlowStage;
})(typeof window !== "undefined" ? window : globalThis);
