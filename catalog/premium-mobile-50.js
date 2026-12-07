/* Gitmapp v6.65.0 — 50 Premium Modern Mobile & Web App Templates (10 Sectors × 5)
 * Inspired by Dribbble modern-mobile-app-design layouts.
 * Every template includes a curated palette, clean flat/tonal buttons (zero edge/bottom
 * drop-shadow artifacts), sector skills, screen architecture, and one-click Studio prompt.
 */
(function (global) {
  "use strict";

  const SECTORS = [
    { id: "all", label: "Tümü (50)" },
    { id: "fintech", label: "Fintech & Finans" },
    { id: "saglik", label: "Sağlık & Wellness" },
    { id: "eticaret", label: "E-Ticaret & Moda" },
    { id: "yemek", label: "Yemek & Kafe" },
    { id: "seyahat", label: "Seyahat & Otel" },
    { id: "emlak", label: "Emlak & Mimari" },
    { id: "egitim", label: "Eğitim & Koçluk" },
    { id: "saas", label: "SaaS & CRM" },
    { id: "sosyal", label: "Sosyal & Medya" },
    { id: "spor", label: "Spor & Fitness" }
  ];

  // Compact tuple format: [id, sector, title, subtitle, bg, surface, primary, accent, ink, metric, skills, screens]
  const RAW = [
    // 1. FINTECH & FİNANS (5)
    ["fin-neo-wallet", "fintech", "NovaPay Cüzdan", "Çoklu döviz, anlık transfer ve sanal kart yönetimi", "#0b0f19", "#141b2d", "#2563eb", "#38bdf8", "#f1f5f9", "₺148.420", ["Hızlı Transfer", "Kart Kontrol", "Harcama Grafiği"], ["Ana Bakiye", "Kartlarım", "Analiz"]],
    ["fin-invest-pro", "fintech", "BorsaPulse Portföy", "Canlı hisse, fon ve temettü takip deneyimi", "#090d16", "#121826", "#10b981", "#34d399", "#f8fafc", "+%18,4", ["Canlı Grafik", "Alarm", "Portföy Dağılımı"], ["Piyasalar", "Portföy", "Emirler"]],
    ["fin-budget-zen", "fintech", "KasaZen Bütçe", "Aylık nakit akışı, abonelik ve birikim hedefleri", "#f8fafc", "#ffffff", "#0f172a", "#3b82f6", "#0f172a", "₺24.600", ["Kategori Bütçesi", "Hedef Barı", "Fatura Takibi"], ["Özet", "Harcamalar", "Hedefler"]],
    ["fin-invoice-go", "fintech", "FaturaAkış KOBİ", "Tek tık e-fatura, tahsilat ve cari hesap", "#f6f8fb", "#ffffff", "#1d4ed8", "#0ea5e9", "#111827", "42 Fatura", ["Cari Hesap", "PDF Çıktı", "Tahsilat Takvimi"], ["Faturalar", "Müşteriler", "Rapor"]],
    ["fin-crypto-vault", "fintech", "KriptoKasa Defi", "Temiz varlık özeti, takas ve fiyat alarmları", "#0b0c10", "#15171e", "#6366f1", "#22d3ee", "#f3f4f6", "$19.840", ["Takas Akışı", "Cüzdan Güvenliği", "Fiyat Alarmı"], ["Varlıklar", "Takas", "Geçmiş"]],

    // 2. SAĞLIK & WELLNESS (5)
    ["hlth-clinic-book", "saglik", "MedLine Randevu", "Uzman doktor seçimi, görüntülü muayene ve reçete", "#f4f9f9", "#ffffff", "#0d9488", "#14b8a6", "#0f172a", "14:30 Randevu", ["Doktor Takvimi", "Tahlil Arşivi", "Hatırlatıcı"], ["Doktorlar", "Randevular", "Raporlar"]],
    ["hlth-mind-calm", "saglik", "NefesLab Meditasyon", "Uyku sesleri, nefes egzersizi ve günlük ruh hali", "#0c1220", "#161f33", "#38bdf8", "#818cf8", "#f1f5f9", "12 Gün Seri", ["Nefes Zamanlayıcı", "Ses Oynatıcı", "Ruh Hali"], ["Bugün", "Seanslar", "İlerleme"]],
    ["hlth-vital-track", "saglik", "Nabızİz Sağlık", "Adım, uyku kalitesi, su ve kalp ritmi panosu", "#f7fafc", "#ffffff", "#0284c7", "#10b981", "#0f172a", "8.420 Adım", ["Sağlık Halkası", "Su Takibi", "Haftalık Trend"], ["Günlük", "Ölçümler", "Hedef"]],
    ["hlth-dental-care", "saglik", "DişKlinik Pro", "Tedavi planı, randevu ve bakım takibi", "#f8fafd", "#ffffff", "#2563eb", "#06b6d4", "#111827", "2 Kontrol", ["Tedavi Haritası", "Randevu Akışı", "Ödeme Planı"], ["Planım", "Klinik", "Mesajlar"]],
    ["hlth-nutri-plan", "saglik", "DiyetRota Beslenme", "Makro sayacı, öğün planı ve su hatırlatıcı", "#f7fbf7", "#ffffff", "#16a34a", "#84cc16", "#14532d", "1.640 kcal", ["Kalori Sayacı", "Öğün Listesi", "Alışveriş Listesi"], ["Öğünler", "Tarifler", "Analiz"]],

    // 3. E-TİCARET & MODA (5)
    ["ecom-atelier-lux", "eticaret", "AtölyeModa Butik", "Editorial lookbook, beden seçici ve hızlı sepet", "#faf9f7", "#ffffff", "#18181b", "#b45309", "#18181b", "Yeni Sezon", ["Lookbook Akışı", "Beden Rehberi", "Hızlı Sepet"], ["Keşfet", "Ürün", "Sepet"]],
    ["ecom-sneaker-drop", "eticaret", "KicksDrop Store", "Sınırlı seri ayakkabı vitrini ve çekiliş takvimi", "#0c0d10", "#16181f", "#ef4444", "#f97316", "#f8fafc", "02:14 Kaldı", ["Drop Sayacı", "360 Galeri", "Favoriler"], ["Vitrindekiler", "Takvim", "Sepet"]],
    ["ecom-home-decor", "eticaret", "NordikEv Dekor", "Minimal mobilya kataloğu, oda filtresi ve renk seçimi", "#f6f5f2", "#ffffff", "#3f3f46", "#0d9488", "#18181b", "240 Ürün", ["Oda Filtresi", "Renk Varyantı", "Sipariş Takibi"], ["Katalog", "Odalar", "Sepet"]],
    ["ecom-beauty-glow", "eticaret", "AuraCilt Kozmetik", "Cilt tipi testi, rutin önerisi ve abonelik", "#fdf8f6", "#ffffff", "#be185d", "#f43f5e", "#1f2937", "3 Adım Rutin", ["Cilt Analizi", "Rutin Oluşturucu", "Yorumlar"], ["Rutinim", "Ürünler", "Sepet"]],
    ["ecom-tech-gear", "eticaret", "MonoTech Elektronik", "Teknik karşılaştırma, stok durumu ve taksit hesabı", "#0a0c10", "#14171f", "#3b82f6", "#22d3ee", "#f1f5f9", "Stokta Var", ["Ürün Karşılaştır", "Taksit Hesapla", "Hızlı Ödeme"], ["Mağaza", "Karşılaştır", "Sepet"]],

    // 4. YEMEK & KAFE (5)
    ["food-coffee-craft", "yemek", "KavrumLab Kafe", "Çekirdek seçimi, gel-al sipariş ve sadakat yıldızı", "#faf7f2", "#ffffff", "#78350f", "#d97706", "#1c1917", "4/5 Yıldız", ["İçecek Özelleştir", "Gel-Al Saat", "Sadakat Kartı"], ["Menü", "Sipariş", "Kartım"]],
    ["food-bistro-menu", "yemek", "MasaQR Restoran", "Görsel dijital menü, alerjen filtresi ve masa siparişi", "#0f1014", "#191b22", "#f59e0b", "#fb923c", "#f9fafb", "Masa 12", ["Alerjen Filtresi", "Garson Çağır", "Hesap Böl"], ["Menü", "Siparişim", "Hesap"]],
    ["food-fast-deliver", "yemek", "HızSofra Teslimat", "Canlı kurye adımları, restoran filtresi ve kupon", "#f8fafc", "#ffffff", "#ea580c", "#f59e0b", "#0f172a", "18 dk", ["Canlı Durum", "Kupon Uygula", "Tekrar Sipariş"], ["Restoranlar", "Sepet", "Takip"]],
    ["food-bakery-art", "yemek", "FırınUsta Pastane", "Günlük ekşi maya, pasta siparişi ve teslimat saati", "#fbf8f4", "#ffffff", "#92400e", "#e11d48", "#292524", "Sıcak Çıktı", ["Pasta Tasarla", "Saat Seçimi", "Hediye Notu"], ["Vitrin", "Özel Sipariş", "Sepet"]],
    ["food-recipe-chef", "yemek", "ŞefDefteri Tarif", "Adım adım pişirme modu, malzeme ölçekleme ve sayaç", "#f9fafb", "#ffffff", "#15803d", "#22c55e", "#111827", "25 dk", ["Porsiyon Ölçekle", "Pişirme Sayacı", "Alışveriş Listesi"], ["Tarifler", "Pişir", "Kaydedilen"]],

    // 5. SEYAHAT & OTEL (5)
    ["trv-boutique-stay", "seyahat", "KıyıKonak Butik Otel", "Oda seçimi, tarih aralığı ve konsiyerj hizmetleri", "#f7f9fb", "#ffffff", "#0f766e", "#0284c7", "#0f172a", "2 Gece", ["Tarih Seçici", "Oda Karşılaştır", "Check-in"], ["Odalar", "Rezervasyon", "Hizmetler"]],
    ["trv-flight-pass", "seyahat", "Gökyüzü Bilet", "Biniş kartı, kapı bilgisi ve koltuk seçimi", "#0b1120", "#141d31", "#3b82f6", "#38bdf8", "#f8fafc", "Kapı B14", ["QR Biniş Kartı", "Koltuk Haritası", "Uçuş Durumu"], ["Uçuşlarım", "Bilet Ara", "Kart"]],
    ["trv-city-guide", "seyahat", "RotaKent Gezi", "Günlük gezi planı, durak listesi ve yürüyüş süresi", "#f8fafc", "#ffffff", "#2563eb", "#10b981", "#0f172a", "6 Durak", ["Günlük Plan", "Favori Mekanlar", "Bütçe Notu"], ["Keşfet", "Rotam", "Kayıtlı"]],
    ["trv-car-share", "seyahat", "SürüşGo Araç", "Dakikalık elektrikli araç kiralama ve batarya bilgisi", "#0c1017", "#151b26", "#10b981", "#34d399", "#f1f5f9", "%92 Şarj", ["Yakındaki Araç", "Kilit Aç", "Sürüş Özeti"], ["Harita", "Sürüş", "Geçmiş"]],
    ["trv-camp-nature", "seyahat", "DoğaKamp Bungalov", "Orman/göl kampları, hava durumu ve ekipman listesi", "#f4f7f4", "#ffffff", "#166534", "#65a30d", "#14532d", "19°C Açık", ["Bölge Filtresi", "Ekipman Kontrol", "Rezervasyon"], ["Kamplar", "Planım", "Rezervasyon"]],

    // 6. EMLAK & MİMARİ (5)
    ["est-home-finder", "emlak", "MekanBul Emlak", "Haritalı ilan filtresi, kredi hesabı ve tur randevusu", "#f7f8fa", "#ffffff", "#1d4ed8", "#0ea5e9", "#0f172a", "₺6.850.000", ["Kredi Hesapla", "Favori İlan", "Tur Randevusu"], ["İlanlar", "Detay", "Randevu"]],
    ["est-arch-studio", "emlak", "FormMimarlık Portföy", "Minimal mimari proje vitrini, kat planı ve malzeme", "#0b0c0e", "#15171c", "#e5e7eb", "#38bdf8", "#f9fafb", "28 Proje", ["Proje Galerisi", "Kat Planı", "Teklif Talebi"], ["Projeler", "Stüdyo", "İletişim"]],
    ["est-smart-home", "emlak", "AkıllıEv Kontrol", "Oda bazlı ışık, klima, güvenlik ve enerji tüketimi", "#0a0e17", "#131a29", "#3b82f6", "#22d3ee", "#f1f5f9", "22°C · 1.4kW", ["Oda Senaryosu", "Sıcaklık Ayarı", "Enerji Grafiği"], ["Odalar", "Senaryolar", "Enerji"]],
    ["est-rent-manage", "emlak", "KiraTakip Yönetim", "Daire portföyü, kira tahsilatı ve bakım talepleri", "#f8fafc", "#ffffff", "#0f172a", "#16a34a", "#111827", "14 Daire", ["Kira Takvimi", "Bakım Kaydı", "Gelir Özeti"], ["Portföy", "Ödemeler", "Talepler"]],
    ["est-interior-mood", "emlak", "İçMekan Pano", "Oda ölçüleri, mobilya yerleşimi ve bütçe listesi", "#faf8f5", "#ffffff", "#57534e", "#0d9488", "#1c1917", "4 Oda", ["Malzeme Panosu", "Bütçe Kalemi", "Görev Listesi"], ["Odalar", "Malzeme", "Bütçe"]],

    // 7. EĞİTİM & KOÇLUK (5)
    ["edu-course-hub", "egitim", "AkademiAkış LMS", "Video dersler, ilerleme halkası ve kısa sınavlar", "#f8fafd", "#ffffff", "#2563eb", "#06b6d4", "#0f172a", "%74 Tamam", ["Video Oynatıcı", "Quiz Modülü", "Sertifika"], ["Derslerim", "Oynat", "Sınav"]],
    ["edu-lang-flash", "egitim", "DilKıvılcım Pratik", "Günlük kelime kartı, seri takibi ve telaffuz pratiği", "#0c111d", "#151d2e", "#22c55e", "#38bdf8", "#f8fafc", "21 Gün Seri", ["Flashcard", "Seri Hedefi", "Hızlı Test"], ["Pratik", "Kelimeler", "Profil"]],
    ["edu-mentor-book", "egitim", "KoçSaat Danışmanlık", "1:1 seans takvimi, çalışma notları ve görev takibi", "#f7f8fb", "#ffffff", "#4f46e5", "#0ea5e9", "#111827", "3 Seans", ["Seans Takvimi", "Toplantı Notu", "Ödev Takibi"], ["Seanslar", "Notlar", "Hedefler"]],
    ["edu-exam-prep", "egitim", "SınavRota Hazırlık", "Deneme net grafiği, konu eksikleri ve pomodoro", "#f8fafc", "#ffffff", "#0284c7", "#f59e0b", "#0f172a", "84,5 Net", ["Pomodoro", "Net Analizi", "Konu Kontrol"], ["Bugün", "Denemeler", "Konular"]],
    ["edu-kids-math", "egitim", "SayıOyun Çocuk", "Eğlenceli matematik bulmacaları ve yıldız rozetleri", "#f5faff", "#ffffff", "#2563eb", "#f59e0b", "#0f172a", "120 Yıldız", ["Seviye Haritası", "Hızlı Soru", "Rozetler"], ["Oyna", "Ödüller", "Veli"]],

    // 8. SAAS & CRM (5)
    ["saas-crm-pipeline", "saas", "SatışHuni CRM", "Kanban fırsat panosu, müşteri kartı ve gelir tahmini", "#f8fafd", "#ffffff", "#1a73e8", "#10b981", "#0f172a", "₺1,8M Huni", ["Kanban Pano", "Müşteri Detay", "Satış Grafiği"], ["Genel Bakış", "Huni", "Müşteriler"]],
    ["saas-task-sprint", "saas", "SprintAkış Görev", "Minimal görev listesi, öncelik etiketi ve ekip yükü", "#0b0d12", "#141720", "#3b82f6", "#4dd0e1", "#f1f5f9", "16 Görev", ["Görev Kartı", "Durum Filtresi", "Sprint İlerleme"], ["Görevler", "Pano", "Ekip"]],
    ["saas-help-desk", "saas", "DestekMasası Yardım", "Müşteri talepleri, SLA süresi ve hazır yanıtlar", "#f8fafc", "#ffffff", "#0f766e", "#2563eb", "#0f172a", "4 dk Yanıt", ["Talep Kuyruğu", "Hazır Yanıt", "SLA Sayacı"], ["Talepler", "Sohbet", "Rapor"]],
    ["saas-stock-erp", "saas", "DepoPulse Stok", "Barkod/SKU arama, kritik stok uyarısı ve giriş-çıkış", "#0c0f16", "#161b26", "#0ea5e9", "#f59e0b", "#f8fafc", "3 Kritik", ["Stok Hareketi", "Kritik Uyarı", "Tedarikçi"], ["Envanter", "Hareket", "Sipariş"]],
    ["saas-analytics-kpi", "saas", "MetrikCam Analitik", "Gerçek zamanlı ziyaretçi, dönüşüm ve gelir grafikleri", "#090b10", "#131722", "#3b82f6", "#22c55e", "#f1f5f9", "%4,8 Dönüşüm", ["KPI Kartları", "Trend Grafiği", "Dışa Aktar"], ["Özet", "Kanallar", "Rapor"]],

    // 9. SOSYAL & MEDYA (5)
    ["soc-podcast-wave", "sosyal", "SesDalga Podcast", "Bölüm oynatıcı, hız ayarı ve zaman damgalı notlar", "#0a0c12", "#141824", "#3b82f6", "#22d3ee", "#f8fafc", "1.5x Hız", ["Mini Oynatıcı", "Bölüm Notu", "Kuyruk"], ["Keşfet", "Oynatıcı", "Kitaplık"]],
    ["soc-event-ticket", "sosyal", "SahneBilet Etkinlik", "Konser/atölye takvimi, QR bilet ve koltuk bilgisi", "#0c0d11", "#161822", "#e11d48", "#fb923c", "#f8fafc", "Cumartesi 20:00", ["QR Bilet", "Takvime Ekle", "Kategori Filtre"], ["Etkinlikler", "Biletlerim", "Keşfet"]],
    ["soc-creator-bio", "sosyal", "VitrinLink Üretici", "Minimal portföy, bağlantılar ve proje vitrin kartları", "#f8fafc", "#ffffff", "#111827", "#2563eb", "#0f172a", "12 Çalışma", ["Proje Kartı", "Bağlantı Listesi", "İletişim"], ["Profil", "İşler", "İletişim"]],
    ["soc-club-community", "sosyal", "ToplulukOda Forum", "Konu kanalları, oylama ve etkinlik duyuruları", "#f7f9fc", "#ffffff", "#2563eb", "#10b981", "#0f172a", "340 Üye", ["Konu Akışı", "Anket Oylama", "Etkinlikler"], ["Akış", "Odalar", "Üyeler"]],
    ["soc-photo-journal", "sosyal", "KareDefter Galeri", "Minimal fotoğraf günlüğü, EXIF kartı ve koleksiyon", "#0b0b0e", "#15151a", "#e5e7eb", "#38bdf8", "#f3f4f6", "48 Kare", ["Masonry Galeri", "EXIF Bilgisi", "Albüm"], ["Akış", "Albümler", "Profil"]],

    // 10. SPOR & FİTNESS (5)
    ["spr-workout-log", "spor", "GüçRota Antrenman", "Set/tekrar kaydı, dinlenme sayacı ve kas haritası", "#0a0d12", "#141a24", "#22c55e", "#38bdf8", "#f8fafc", "45 dk · 18 Set", ["Dinlenme Sayacı", "Ağırlık Takibi", "PR Kaydı"], ["Antrenman", "Program", "İlerleme"]],
    ["spr-run-pace", "spor", "TempoKoşu Tracker", "Mesafe, pace grafiği, haftalık hedef ve ayakkabı ömrü", "#090d14", "#131b29", "#0ea5e9", "#f97316", "#f8fafc", "8,4 km · 5:02", ["Pace Grafiği", "Haftalık Hedef", "Rota Özeti"], ["Koşu", "Geçmiş", "Hedef"]],
    ["spr-pilates-studio", "spor", "DengeStüdyo Ders", "Grup dersi rezervasyonu, paket kredisi ve eğitmen", "#faf8f7", "#ffffff", "#0f766e", "#f43f5e", "#1f2937", "6 Ders Kaldı", ["Ders Takvimi", "Kontenjan", "Paket Takibi"], ["Takvim", "Derslerim", "Stüdyo"]],
    ["spr-match-score", "spor", "SkorCanlı Spor", "Canlı maç skorları, istatistik çubuğu ve lig tablosu", "#0b0e14", "#151b26", "#16a34a", "#eab308", "#f8fafc", "72' · 2 - 1", ["Canlı Skor", "Maç İstatistiği", "Puan Durumu"], ["Maçlar", "Ligler", "Favori"]],
    ["spr-arcade-hub", "spor", "RefleksOyun Arena", "60fps Canvas mini oyun, liderlik tablosu ve günlük görev", "#090b12", "#141826", "#3b82f6", "#22d3ee", "#f8fafc", "En İyi: 4.820", ["Canvas Motoru", "Liderlik Tablosu", "Ses Kontrol"], ["Oyna", "Skorlar", "Görevler"]]
  ];

  const PREVIEW_IMAGES = Object.freeze({
    // Fintech & Finans
    "fin-neo-wallet": "templates/previews/kasa-noir-mobile.webp",
    "fin-invest-pro": "templates/previews/muhasebe-noir-mobile.webp",
    "fin-budget-zen": "templates/previews/kasa-mobile.webp",
    "fin-invoice-go": "templates/previews/fatura-mobile.webp",
    "fin-crypto-vault": "templates/previews/oracle-teshis-noir-mobile.webp",
    // Sağlık & Wellness
    "hlth-clinic-book": "catalog/mobile-concepts/images/saglik-preview.webp",
    "hlth-mind-calm": "catalog/mobile-concepts/images/nefes-preview.webp",
    "hlth-vital-track": "templates/previews/takip-mobile.webp",
    "hlth-dental-care": "templates/previews/klinik-mobile.webp",
    "hlth-nutri-plan": "templates/previews/muayene-mobile.webp",
    // E-Ticaret & Moda
    "ecom-atelier-lux": "catalog/mobile-concepts/images/mora-preview.webp",
    "ecom-sneaker-drop": "catalog/mobile-concepts/images/volt-preview.webp",
    "ecom-home-decor": "templates/previews/forma-mobile.webp",
    "ecom-beauty-glow": "templates/previews/percem-mobile.webp",
    "ecom-tech-gear": "templates/previews/dukkan-noir-mobile.webp",
    // Yemek & Kafe
    "food-coffee-craft": "catalog/mobile-concepts/images/dem-preview.webp",
    "food-bistro-menu": "templates/previews/sofra-noir-mobile.webp",
    "food-fast-deliver": "catalog/mobile-concepts/images/kor-preview.webp",
    "food-bakery-art": "templates/previews/kavurma-mobile.webp",
    "food-recipe-chef": "templates/previews/restoran-mobile.webp",
    // Seyahat & Otel
    "trv-boutique-stay": "catalog/mobile-concepts/images/kiyi-preview.webp",
    "trv-flight-pass": "templates/previews/konak-noir-mobile.webp",
    "trv-city-guide": "catalog/mobile-concepts/images/iz-preview.webp",
    "trv-car-share": "templates/previews/detaygaraj-noir-mobile.webp",
    "trv-camp-nature": "templates/previews/rota-mobile.webp",
    // Emlak & Mimari
    "est-home-finder": "templates/previews/emlak-mobile.webp",
    "est-arch-studio": "templates/previews/mimari-noir-mobile.webp",
    "est-smart-home": "templates/previews/ziyaret-noir-mobile.webp",
    "est-rent-manage": "templates/previews/kiyas-mobile.webp",
    "est-interior-mood": "templates/previews/mimari-mobile.webp",
    // Eğitim & Koçluk
    "edu-course-hub": "templates/previews/derslik-mobile.webp",
    "edu-lang-flash": "templates/previews/derslik-noir-mobile.webp",
    "edu-mentor-book": "templates/previews/molaseans-mobile.webp",
    "edu-exam-prep": "templates/previews/yoklama-mobile.webp",
    "edu-kids-math": "templates/previews/yoklama-studio-mobile.webp",
    // SaaS & CRM
    "saas-crm-pipeline": "templates/previews/crm-mobile.webp",
    "saas-task-sprint": "templates/previews/akisoperasyon-noir-mobile.webp",
    "saas-help-desk": "templates/previews/mesai-mobile.webp",
    "saas-stock-erp": "templates/previews/stok-noir-mobile.webp",
    "saas-analytics-kpi": "templates/previews/firsat-noir-mobile.webp",
    // Sosyal & Medya
    "soc-podcast-wave": "templates/previews/etkinlik-noir-mobile.webp",
    "soc-event-ticket": "catalog/curated/ionic-dark-0.webp",
    "soc-creator-bio": "templates/previews/fotostudyo-mobile.webp",
    "soc-club-community": "templates/previews/etkinlik-mobile.webp",
    "soc-photo-journal": "templates/previews/fotostudyo-noir-mobile.webp",
    // Spor & Fitness
    "spr-workout-log": "catalog/mobile-concepts/images/tempo-preview.webp",
    "spr-run-pace": "templates/previews/pilates-noir-mobile.webp",
    "spr-pilates-studio": "catalog/mobile-concepts/images/eksen-preview.webp",
    "spr-match-score": "templates/previews/molaseans-noir-mobile.webp",
    "spr-arcade-hub": "catalog/oyun.webp"
  });

  const TEMPLATES = RAW.map(([id, sector, title, subtitle, bg, surface, primary, accent, ink, metric, skills, screens]) => {
    const sectorObj = SECTORS.find((s) => s.id === sector) || { label: sector };
    const isDark = parseInt(bg.slice(1, 3), 16) < 80;
    const previewImage = PREVIEW_IMAGES[id] || "templates/previews/forma-mobile.webp";
    const prompt = [
      `“${title}” adlı modern, Dribbble kalitesinde mobil-öncelikli bir ${sectorObj.label} uygulaması tasarla ve eksiksiz çalışır hâlde kodla.`,
      `Özet: ${subtitle}.`,
      `Ekranlar ve akış: ${screens.join(" · ")}.`,
      `Öne çıkan beceriler ve etkileşimler: ${skills.join(", ")}.`,
      `Renk paleti: zemin ${bg}, kart yüzeyi ${surface}, ana renk ${primary}, vurgu ${accent}, ana metin ${ink} (${isDark ? "koyu" : "açık"} tema).`,
      `Tasarım standardı: Temiz tonal veya düz butonlar, eşit 1px çerçeveler, yüksek kontrast (≥4.5:1), pürüzsüz geçişler ve gerçekçi Türkçe veriler kullan. Butonlarda veya aktif menü öğelerinde ASLA kenar/alt gölgesi, sert ofset gölge veya sol kenar çizgisi (border-left) kullanma.`
    ].join("\n");
    return {
      id,
      sector,
      sectorLabel: sectorObj.label,
      title,
      subtitle,
      previewImage,
      palette: { bg, surface, primary, accent, ink },
      isDark,
      metric,
      skills,
      screens,
      prompt
    };
  });

  global.GM_PREMIUM_MOBILE_50 = { SECTORS, TEMPLATES, PREVIEW_IMAGES };
})(window);
