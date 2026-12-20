/* Gitmapp Apple 50 — 50 benzersiz kategori ve özellikte premium uygulama kataloğu.
 * Her kayıt farklı bir Apple/App Store uygulamasından ilham alır, özgün Türkçe markaya,
 * ayrı kategoriye, ayrı etkileşim mekaniğine, yüksek kontrastlı Apple HIG paletine ve
 * Stüdyo’da geliştirme önerilerine sahiptir. Emoji ikon kullanılmaz.
 */
(function (root) {
  "use strict";

  const GROUPS = [
    { id: "all", label: "Tümü (50)" },
    { id: "uretkenlik", label: "Üretkenlik" },
    { id: "saglik", label: "Sağlık & Yaşam" },
    { id: "finans", label: "Finans & İş" },
    { id: "medya", label: "Medya & Tasarım" },
    { id: "seyahat", label: "Seyahat & Doğa" },
    { id: "araclar", label: "Günlük Araçlar" },
    { id: "egitim", label: "Eğitim & Bilim" },
    { id: "ev", label: "Akıllı Ev & Yaşam" }
  ];

  const ICONS = {
    "apple-notes": '<path d="M5 4h11l3 3v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/><path d="M8 10h8M8 14h8M8 18h5"/>',
    "apple-calendar": '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/><circle cx="8" cy="14" r="1"/><circle cx="12" cy="14" r="1"/><circle cx="16" cy="14" r="1"/>',
    "apple-reminders": '<circle cx="6" cy="7" r="2"/><path d="M11 7h9"/><circle cx="6" cy="12" r="2"/><path d="M11 12h9"/><circle cx="6" cy="17" r="2"/><path d="M11 17h9"/>',
    "apple-clock": '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    "apple-shortcuts": '<rect x="4" y="4" width="11" height="11" rx="3"/><rect x="9" y="9" width="11" height="11" rx="3"/>',
    "apple-files": '<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 11h18"/>',
    "apple-passwords": '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.2"/>',
    "apple-kanban": '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="9.5" y="4" width="5" height="11" rx="1.5"/><rect x="16" y="4" width="5" height="14" rx="1.5"/>',
    "apple-transcript": '<path d="M4 6h16M4 10h12M4 14h16M4 18h8"/><circle cx="18" cy="17" r="2.5"/>',
    "apple-pomodoro": '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6M12 2v3"/>',
    "apple-fitness": '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="3"/>',
    "apple-sleep": '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/><path d="M16 5h3l-3 3h3"/>',
    "apple-breath": '<circle cx="12" cy="12" r="3"/><path d="M12 3a4 4 0 0 1 0 6 4 4 0 0 1 0-6zM21 12a4 4 0 0 1-6 0 4 4 0 0 1 6 0zM12 21a4 4 0 0 1 0-6 4 4 0 0 1 0 6zM3 12a4 4 0 0 1 6 0 4 4 0 0 1-6 0z"/>',
    "apple-journal": '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 0-3 3V4z"/><path d="M9 9h6M9 13h5"/>',
    "apple-habits": '<rect x="3" y="3" width="5" height="5" rx="1"/><rect x="9.5" y="3" width="5" height="5" rx="1"/><rect x="16" y="3" width="5" height="5" rx="1"/><rect x="3" y="9.5" width="5" height="5" rx="1"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/><rect x="16" y="9.5" width="5" height="5" rx="1"/><rect x="3" y="16" width="5" height="5" rx="1"/>',
    "apple-nutrition": '<path d="M12 3v18M5 8a7 7 0 0 0 14 0H5z"/><path d="M9 21h6"/>',
    "apple-recipe": '<path d="M4 11h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/><path d="M7 7a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2M12 3v2"/>',
    "apple-grocery": '<path d="M3 5h2l2.4 10.5a2 2 0 0 0 2 1.5h7.6a2 2 0 0 0 2-1.5L21 8H6.5"/><circle cx="10" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/>',
    "apple-wardrobe": '<path d="M12 6a2 2 0 1 0-2-2"/><path d="M12 6L3 14h18L12 6z"/><path d="M5 14v5h14v-5"/>',
    "apple-petcare": '<circle cx="8" cy="8" r="1.7"/><circle cx="16" cy="8" r="1.7"/><circle cx="5.5" cy="12.5" r="1.5"/><circle cx="18.5" cy="12.5" r="1.5"/><path d="M8.5 16.5c0-2.4 1.6-3.8 3.5-3.8s3.5 1.4 3.5 3.8c0 1.8-1.4 2.8-3.5 2.8s-3.5-1-3.5-2.8z"/>',
    "apple-wallet": '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M15 14.5h3"/>',
    "apple-stocks": '<path d="M4 17l5-5 4 4 7-8"/><path d="M15 8h5v5"/>',
    "apple-budget": '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 9l9 5 9-5"/>',
    "apple-invoice": '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    "apple-split": '<circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M3 19a5 5 0 0 1 9-3 5 5 0 0 1 9 3"/>',
    "apple-calculator": '<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M8 7h8M8 12h2M14 12h2M8 16h2M14 16h2"/>',
    "apple-measure": '<path d="M3 14L14 3l7 7-11 11H3v-7z"/><path d="M10 7l2 2M7 10l2 2M13 10l2 2"/>',
    "apple-qr": '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM18 18h3v3h-3zM18 14h3M14 18v3"/>',
    "apple-cargarage": '<path d="M5 17V10l2.5-4h9L19 10v7"/><path d="M3 17h18M7 17v2M17 17v2M7 13h2M15 13h2"/>',
    "apple-eventpass": '<path d="M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V8z"/><path d="M12 8v8"/>',
    "apple-music": '<path d="M9 17V6l11-2v11"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="15.5" r="2.5"/>',
    "apple-podcasts": '<circle cx="12" cy="11" r="2.5"/><path d="M12 13.5V20M7.5 15.5a6.5 6.5 0 1 1 9 0M5 18a10 10 0 1 1 14 0"/>',
    "apple-voicememos": '<path d="M4 12v1M8 8v9M12 5v15M16 9v7M20 11v3"/>',
    "apple-beatpad": '<rect x="3" y="3" width="4.5" height="4.5" rx="1"/><rect x="9.75" y="3" width="4.5" height="4.5" rx="1"/><rect x="16.5" y="3" width="4.5" height="4.5" rx="1"/><rect x="3" y="9.75" width="4.5" height="4.5" rx="1"/><rect x="9.75" y="9.75" width="4.5" height="4.5" rx="1"/><rect x="16.5" y="9.75" width="4.5" height="4.5" rx="1"/><rect x="3" y="16.5" width="4.5" height="4.5" rx="1"/><rect x="9.75" y="16.5" width="4.5" height="4.5" rx="1"/><rect x="16.5" y="16.5" width="4.5" height="4.5" rx="1"/>',
    "apple-tuner": '<path d="M12 3v12M8 7h8M9 19a3 3 0 1 0 6 0 3 3 0 0 0-6 0z"/>',
    "apple-photos": '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="9.5" r="1.8"/><path d="M4 17l5-4 4 3 3-2.5 4 3.5"/>',
    "apple-freeform": '<path d="M4 19c2-7 5-12 9-12 2.5 0 3.5 2 3.5 4S14 15 11 15c-1.5 0-2 1-1 2.5 1.2 1.8 4 1.8 9-1.5"/><circle cx="19" cy="7" r="2"/>',
    "apple-books": '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v17H6.5A2.5 2.5 0 0 0 4 22zM20 5.5A2.5 2.5 0 0 0 17.5 3H12v17h5.5a2.5 2.5 0 0 1 2.5 2z"/>',
    "apple-news": '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h4v4H7zM14 12h3M14 15.5h3"/>',
    "apple-colorstudio": '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1.4"/><circle cx="14.5" cy="9" r="1.4"/><circle cx="15" cy="14.5" r="1.4"/><circle cx="9.5" cy="15.5" r="1.4"/>',
    "apple-weather": '<path d="M6 17h11a4 4 0 0 0 .8-7.9A5.5 5.5 0 0 0 7.2 8 3.8 3.8 0 0 0 6 17z"/><path d="M12 2v1M4.5 5l.8.8"/>',
    "apple-maps": '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z"/><path d="M9 4v14M15 6v14"/>',
    "apple-flight": '<path d="M21 15l-8-3V5.5a1.5 1.5 0 0 0-3 0V12l-8 3v2l8-1.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-3.5l8 1.5v-2z"/>',
    "apple-evpark": '<rect x="4" y="4" width="11" height="16" rx="2"/><path d="M15 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0v-6l-2-2M10 8l-2.5 4H10l-1.5 4"/>',
    "apple-homekit": '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-9z"/><path d="M9 21v-6h6v6"/>',
    "apple-translate": '<path d="M4 6h10M9 4v2M6 6c0 4 2.5 7 6 8M12 6c-.5 3.5-2.5 6-5.5 8M14 20l3.5-9 3.5 9M15.2 17h4.6"/>',
    "apple-flashcards": '<rect x="4" y="6" width="13" height="13" rx="2.5"/><path d="M9 3h9a2 2 0 0 1 2 2v11"/>',
    "apple-sky": '<path d="M12 3l1.9 5.3L19.5 10l-5.6 1.7L12 17l-1.9-5.3L4.5 10l5.6-1.7L12 3z"/><circle cx="19" cy="18" r="1.3"/><circle cx="5" cy="17" r="1"/>',
    "apple-tide": '<path d="M3 13c2.5-2.5 5-2.5 7.5 0s5 2.5 7.5 0 2.5-1.5 3-2M3 18c2.5-2.5 5-2.5 7.5 0s5 2.5 7.5 0 2.5-1.5 3-2M7 8a5 5 0 0 1 10 0"/>',
    "apple-plantcare": '<path d="M12 21v-9"/><path d="M12 12c-5 0-8-3-8-8 5 0 8 3 8 8zM12 14c5 0 8-3 8-8-5 0-8 3-8 8z"/>'
  };

  // Compact tuple: [id, name, appleRef, category, group, mechanic, isDark, palette, summary, features, nextSteps, tabs, heroKind, heroValue]
  const RAW = [
    // === ÜRETKENLİK (10) ===
    [
      "apple-notes", "NotDefteri Pro", "Apple Notes", "Akıllı Not & Klasör", "uretkenlik", "notes-folders", false,
      { bg: "#f6f5f0", surface: "#ffffff", card: "#fffdf5", accent: "#c78600", accent2: "#2c2b28", ink: "#1d1b16", muted: "#625d50" },
      "Klasör, sabitleme, anlık arama ve kontrol listesi desteğiyle sade bir not alma çalışma alanı.",
      ["Klasör filtreleme ve canlı arama", "Yeni not ekleme ve sabitleme", "Düzenlenebilir metin ve silme", "Otomatik kelime ve karakter sayımı"],
      ["Etiket bulutu ve Markdown dışa aktarma ekle", "Ses kaydı eki ve hızlı çizim bloğu ekle", "Notları paylaşılan ekip klasörüne dönüştür"],
      ["Notlar", "Sabitli", "Yeni Not"], "paper", "12 Not"
    ],
    [
      "apple-calendar", "TakvimAkış", "Fantastical", "Aylık Takvim & Etkinlik", "uretkenlik", "calendar-grid", false,
      { bg: "#f7f7fb", surface: "#ffffff", card: "#f2f4ff", accent: "#d93829", accent2: "#2858c7", ink: "#1a1c24", muted: "#5a6070" },
      "Aylık takvim ızgarasında gün seç, renkli etkinlik noktalarını incele ve hızlıca yeni ajanda kaydı ekle.",
      ["Etkileşimli aylık takvim ızgarası", "Gün bazlı etkinlik listesi ve saat", "Kategori renkli yeni etkinlik ekleme", "Yaklaşan 7 gün ajanda özeti"],
      ["Sürükle-bırak haftalık zaman çizelgesi ekle", "Google/iCloud .ics içe aktarma desteği kur", "Tekrarlayan etkinlik kuralları tanımla"],
      ["Takvim", "Ajanda", "Ekle"], "calendar", "Aralık"
    ],
    [
      "apple-reminders", "Hatırlatıcı Akıllı", "Apple Reminders", "Akıllı Görev & Bayrak", "uretkenlik", "smart-reminders", false,
      { bg: "#f4f6fa", surface: "#ffffff", card: "#eef3fb", accent: "#0066cc", accent2: "#d97706", ink: "#141923", muted: "#556072" },
      "Bugün, Planlı ve Bayraklı akıllı görünümlerle öncelikli görevlerini kaçırmadan tamamla.",
      ["Akıllı filtre sayaçları (Bugün/Planlı/Bayraklı)", "Tamamlama işareti ve canlı sayaç", "Öncelik ve bayrakla hızlı görev ekleme", "Tamamlananları gizle/göster anahtarı"],
      ["Konum tabanlı hatırlatma simülatörü ekle", "Alt görev (checklist) hiyerarşisi ekle", "Haftalık tamamlanma istatistik grafiği çiz"],
      ["Listeler", "Bugün", "Ekle"], "list", "4 Açık"
    ],
    [
      "apple-clock", "DünyaSaati Pro", "Apple Clock", "Dünya Saati & Kronometre", "uretkenlik", "world-stopwatch", true,
      { bg: "#0d0f14", surface: "#161a23", card: "#1e2430", accent: "#ff9f0a", accent2: "#30d158", ink: "#f4f6fa", muted: "#9ea6b8" },
      "Anlık dünya saatleri, tur kayıtlı yüksek hassasiyetli kronometre ve geri sayım sayacı bir arada.",
      ["Canlı güncellenen 5 şehir dünya saati", "Tur (lap) kayıtlı kronometre", "Başlat/duraklat/sıfırla geri sayım sayacı", "Hazır hızlı süre seçicileri"],
      ["Saat dilimi fark karşılaştırma kaydırıcısı ekle", "Alarm listesi ve zil sesi önizlemesi ekle", "Uyku vakti hatırlatma hedefi bağla"],
      ["Saat", "Kronometre", "Sayaç"], "dial", "00:00"
    ],
    [
      "apple-shortcuts", "Kestirme Stüdyo", "Apple Shortcuts", "Görsel Otomasyon Akışı", "uretkenlik", "workflow-runner", true,
      { bg: "#10131a", surface: "#191e2a", card: "#222938", accent: "#5e5ce6", accent2: "#32ade6", ink: "#f3f5fc", muted: "#9ba6bd" },
      "Hazır adım bloklarını sırayla çalıştırarak günlük işlerini otomatikleştiren mini akış stüdyosu.",
      ["Hazır otomasyon kartlarını adım adım yürütme", "Canlı çalıştırma günlüğü ve süre ölçümü", "Adım sırası değiştirme ve aç/kapa", "Yeni kestirme akışı oluşturma"],
      ["Koşullu 'Eğer/Değilse' mantık blokları ekle", "Webhook / URL açma eylem şablonu tanımla", "Akışları JSON olarak dışa ve içe aktar"],
      ["Galerim", "Oluştur", "Günlük"], "nodes", "6 Akış"
    ],
    [
      "apple-files", "DosyaKasa", "Apple Files", "Belge & Etiket Gezgini", "uretkenlik", "file-explorer", false,
      { bg: "#f5f7fb", surface: "#ffffff", card: "#edf2fa", accent: "#0a68d8", accent2: "#6b7280", ink: "#141a24", muted: "#586375" },
      "Klasör yolu, renkli etiket filtreleri ve liste/ızgara görünümüyle belgelerini düzenli tut.",
      ["Ekmek kırıntılı (breadcrumb) klasör gezintisi", "Liste ve ızgara görünüm anahtarı", "Renkli etiket ve dosya türü filtresi", "Depolama dağılım çubuğu ve önizleme"],
      ["Sürükle-bırak klasör taşıma ekle", "Dosya yeniden adlandırma ve versiyon geçmişi kur", "PDF sayfa sayısı ve meta bilgi kartı ekle"],
      ["Göz At", "Etiketler", "Alan"], "folder", "48 Dosya"
    ],
    [
      "apple-passwords", "ŞifreKasa Pro", "Apple Passwords", "Kriptografik Parola & Kasa", "uretkenlik", "crypto-vault", true,
      { bg: "#0e1116", surface: "#171c25", card: "#1f2633", accent: "#30d158", accent2: "#64d2ff", ink: "#f2f5fa", muted: "#9aa4b6" },
      "Güçlü parola üretici, entropi ölçer, maskeli kasa kayıtları ve güvenlik denetimi.",
      ["Kriptografik rastgele parola ve parola cümlesi üretici", "Uzunluk, rakam ve sembol anahtarları", "Maskele/göster ve tek tık kopyalama", "Zayıf/tekrarlanan parola denetim raporu"],
      ["TOTP 6 haneli doğrulama kodu sayacı ekle", "Passkey (Geçiş Anahtarı) simülasyon kartı ekle", "Acil durum şifreli yedek dışa aktarımı ekle"],
      ["Kasa", "Üretici", "Denetim"], "shield", "Güçlü"
    ],
    [
      "apple-kanban", "SprintAkış", "Linear", "Çevik Sprint & Kanban", "uretkenlik", "kanban-sprint", true,
      { bg: "#101218", surface: "#181c24", card: "#212733", accent: "#5e6ad2", accent2: "#26b5ce", ink: "#f2f4f8", muted: "#98a2b3" },
      "Sırada, Yapılıyor ve Tamamlandı sütunları arasında iş kartlarını taşıyıp sprint hızını izle.",
      ["Üç sütunlu etkileşimli Kanban panosu", "Kartı ileri/geri aşamaya tek tıkla taşıma", "Öncelik rozetli yeni görev oluşturma", "Canlı sprint tamamlanma yüzdesi"],
      ["Sorumlu kişi ve hikâye puanı filtresi ekle", "Burndown hız grafiği sekmesi ekle", "GitHub PR durum rozetleri bağla"],
      ["Pano", "Liste", "Özet"], "columns", "%62"
    ],
    [
      "apple-transcript", "ToplantıDeşifre", "Otter", "Sesli Deşifre & Eylem", "uretkenlik", "transcript-search", false,
      { bg: "#f6f8fc", surface: "#ffffff", card: "#edf2fb", accent: "#2563eb", accent2: "#0d9488", ink: "#121826", muted: "#566176" },
      "Toplantı dökümünde anlık arama yap, konuşmacıya göre süz ve satırlardan eylem maddesi çıkar.",
      ["Vurgulanan canlı metin araması", "Konuşmacı filtresi ve zaman damgaları", "Metin satırını eylem maddesine dönüştürme", "Toplantı karar özeti oluşturucu"],
      ["Canlı mikrofonla Web Speech dikte desteği ekle", "SRT/TXT çıktı indirme düğmesi ekle", "Katılımcı konuşma süresi grafiği ekle"],
      ["Döküm", "Eylemler", "Özet"], "lines", "38 dk"
    ],
    [
      "apple-pomodoro", "OdakZamanı", "Endel", "Pomodoro & Ortam Sesi", "uretkenlik", "pomodoro-ambient", true,
      { bg: "#0c1412", surface: "#14211e", card: "#1c2d29", accent: "#34d399", accent2: "#fbbf24", ink: "#eef7f4", muted: "#93b0a7" },
      "Odak ve mola döngüleri, Web Audio ile sentezlenen yağmur/beyaz gürültü ve seans günlüğü.",
      ["25/5/15 dk odak ve mola geri sayım halkası", "Web Audio ortam sesi (Yağmur, Rüzgâr, Kahve)", "Ses seviyesi kaydırıcısı ve zil uyarısı", "Günlük tamamlanan odak seansı sayacı"],
      ["Görev etiketine göre odak süresi raporu ekle", "Otomatik 'Rahatsız Etme' tam ekran kipi ekle", "Haftalık odak serisi takvimi oluştur"],
      ["Odak", "Sesler", "Geçmiş"], "ring", "25:00"
    ],

    // === SAĞLIK & YAŞAM (10) ===
    [
      "apple-fitness", "AktiviteHalkası", "Apple Fitness", "Konsantrik Aktivite Halkaları", "saglik", "activity-rings", true,
      { bg: "#0a0a0c", surface: "#16161a", card: "#1f1f24", accent: "#fa2d55", accent2: "#a4ff00", ink: "#f7f7fa", muted: "#9e9eab" },
      "Hareket, Egzersiz ve Duruş halkalarını canlı artır, haftalık trendleri ve rozetlerini izle.",
      ["Hareket, Egzersiz ve Duruş SVG halkaları", "Hızlı antrenman ekleme ve anlık halka artışı", "Günlük hedef düzenleme kaydırıcıları", "Kazanılan seri ve başarı rozetleri"],
      ["Antrenman türüne göre kalori hesaplayıcı ekle", "Haftalık arkadaş meydan okuma tablosu kur", "İçe aktarılabilir GPX koşu özeti kartı ekle"],
      ["Özet", "Egzersiz", "Ödüller"], "rings", "540 kcal"
    ],
    [
      "apple-sleep", "UykuRitmi", "Apple Sleep", "Uyku Döngüsü & Gece", "saglik", "sleep-cycles", true,
      { bg: "#0c1020", surface: "#151c33", card: "#1d2642", accent: "#6e8bff", accent2: "#a78bfa", ink: "#eef2ff", muted: "#9aa5c8" },
      "Uyanma saatine göre 90 dakikalık ideal uyku döngülerini hesapla ve uyku evrelerini görselleştir.",
      ["Hedef uyanma saatine göre 90 dk döngü önerisi", "Gece boyu evre grafiği (REM/Derin/Hafif)", "Yatış hazırlığı kontrol listesi", "Haftalık uyku kalitesi skoru"],
      ["Akıllı uyanma penceresi alarmı ekle", "Kafein/ekran süresi etki analizi ekle", "Haftalık uyku borcu hesaplayıcısı kur"],
      ["Bu Gece", "Evreler", "Planla"], "bars", "7sa 40dk"
    ],
    [
      "apple-breath", "NefesDenge", "Apple Mindfulness", "Biyogeribildirim Nefes", "saglik", "breath-pacer", true,
      { bg: "#0a171c", surface: "#11242c", card: "#18323d", accent: "#2dd4bf", accent2: "#60a5fa", ink: "#ecfaf8", muted: "#8eb4bc" },
      "4-7-8, Kutu Nefesi ve Sakinleş ritimleriyle genişleyen nefes küresi ve seans tamamlayıcı.",
      ["Animasyonlu genişleyen/daralan nefes halkası", "3 bilimsel teknik (Kutu, 4-7-8, Denge)", "Tur süresi ve nazik Web Audio geçiş sesi", "Tamamlanan dakika ve seri takibi"],
      ["Vagus siniri soğuma egzersizi rehberi ekle", "Seans öncesi/sonrası nabız notu ekle", "Tam ekran karanlık uyku modu oluştur"],
      ["Nefes", "Teknik", "İstatistik"], "orb", "4 · 7 · 8"
    ],
    [
      "apple-journal", "Günlükİz", "Apple Journal", "Ruh Hali & Yansıma Günlüğü", "saglik", "mood-journal", false,
      { bg: "#faf6f2", surface: "#ffffff", card: "#f5eee7", accent: "#8c4a2f", accent2: "#3b7a6b", ink: "#241d18", muted: "#6b5f55" },
      "Ruh hali seçimi, hazır yansıma soruları ve fotoğrafsız sade günlük akışıyla zihnini toparla.",
      ["5 kademeli ruh hali seçici ve etiketler", "Rastgele gelen günlük yansıma soruları", "Yeni anı ekleme, arama ve filtreleme", "Aylık duygu dağılım özeti"],
      ["Sesli günlük kaydı ve otomatik özet ekle", "PIN kilidiyle gizli günlük koruması kur", "Yıl sonu PDF anı defteri çıktısı oluştur"],
      ["Akış", "Yaz", "Ruh Hali"], "paper", "18 Kayıt"
    ],
    [
      "apple-habits", "AlışkanlıkIsı", "Streaks", "28 Günlük Isı Haritası", "saglik", "habit-heatmap", true,
      { bg: "#121010", surface: "#1c1817", card: "#27211f", accent: "#ff6b35", accent2: "#4ade80", ink: "#faf6f2", muted: "#a99e98" },
      "Günlük alışkanlıklarını tek dokunuşla işaretle, 28 günlük ısı haritasında serilerini büyüt.",
      ["28 günlük tıklanabilir ısı haritası ızgarası", "Alışkanlık başına aktif seri ve rekor hesabı", "Yeni alışkanlık ekleme ve renk seçici", "Günlük tamamlanma halkası"],
      ["Esnek haftalık hedef (ör. haftada 3 gün) ekle", "Mola/tatil dondurma hakkı tanımla", "CSV dışa aktarma ve yıllık özet görünümü ekle"],
      ["Bugün", "Isı Haritası", "Yeni"], "grid", "14 Gün"
    ],
    [
      "apple-nutrition", "MakroTabak", "Yazio", "Kalori, Makro & Su Takibi", "saglik", "macro-counter", false,
      { bg: "#f4faf5", surface: "#ffffff", card: "#eaf6ec", accent: "#16803d", accent2: "#ea580c", ink: "#122117", muted: "#4e6b57" },
      "Protein, karbonhidrat ve yağ hedeflerini takip et; öğün ve su bardaklarını tek dokunuşla kaydet.",
      ["Canlı makro oran çubukları ve kalan kalori", "Kahvaltı, öğle ve akşam öğün ekleme", "Tek dokunuşlu su bardağı sayacı", "Kişisel hedef kalori hesaplama"],
      ["Barkod okuyucu simülatörü ve favori yemekler ekle", "Aralıklı oruç zamanlayıcısı entegre et", "Haftalık kilo eğrisi grafiği oluştur"],
      ["Günlük", "Öğün Ekle", "Hedef"], "bars", "1.640 kcal"
    ],
    [
      "apple-recipe", "ŞefMutfak", "Mela", "Porsiyon Ölçekli Tarif", "saglik", "recipe-scaler", false,
      { bg: "#fbf8f3", surface: "#ffffff", card: "#f5eee3", accent: "#b45309", accent2: "#15803d", ink: "#241b12", muted: "#6b5d4c" },
      "Kişi sayısını değiştirerek tüm malzemeleri anında ölçekle, adım adım pişirme ve sayaç kullan.",
      ["Anlık porsiyon çarpanı (1–12 kişi)", "İşaretlenebilir ölçekli malzeme listesi", "Adım adım pişirme modu ve satır içi sayaç", "Farklı tarifler arasında hızlı geçiş"],
      ["Kendi tarifini ekleme ve JSON kaydetme kur", "Eksik malzemeleri alışveriş listesine aktar", "Mutfak birim dönüştürücü (bardak/gram) ekle"],
      ["Tarifler", "Malzeme", "Pişir"], "list", "4 Porsiyon"
    ],
    [
      "apple-grocery", "MarketReyon", "AnyList", "Reyon Bazlı Alışveriş", "saglik", "aisle-grocery", false,
      { bg: "#f5f8f6", surface: "#ffffff", card: "#eaf2ed", accent: "#0f766e", accent2: "#d97706", ink: "#14201c", muted: "#536962" },
      "Ürünleri Manav, Süt, Fırın ve Temizlik reyonlarına ayır; tahmini sepet bütçesini anlık izle.",
      ["Otomatik reyon gruplama ve filtreleme", "Adet/fiyat girişli yeni ürün ekleme", "Alınanları en alta indirip toplamı güncelleme", "Hızlı temizleme ve şablon listeler"],
      ["Aile üyeleriyle canlı paylaşılan sepet akışı ekle", "Birim fiyat (₺/kg) karşılaştırma aracı ekle", "Kiler stok takibi ile otomatik ekleme yap"],
      ["Reyonlar", "Ekle", "Bütçe"], "list", "14 Ürün"
    ],
    [
      "apple-wardrobe", "KapsülDolap", "Stylebook", "Kombin & Giyim Maliyeti", "saglik", "outfit-mixer", false,
      { bg: "#f8f6f7", surface: "#ffffff", card: "#f0ebee", accent: "#7c2d5e", accent2: "#44403c", ink: "#21191d", muted: "#685a62" },
      "Üst, alt ve ayakkabı parçalarını karıştırıp kombin oluştur, giyim başı maliyeti hesapla.",
      ["3 katmanlı rastgele/manuel kombin karıştırıcı", "Mevsim filtresi ve favori kombin kaydetme", "Otomatik giyim başı maliyet (Cost-per-Wear)", "Gardırop kategori sayımı"],
      ["Hava durumuna göre günlük kombin önerisi ekle", "Bavul hazırlama kontrol listesi bağla", "Renk uyumu öneri algoritması ekle"],
      ["Kombin", "Parçalar", "Maliyet"], "cards", "24 Parça"
    ],
    [
      "apple-petcare", "PatiSağlık", "11pets", "Evcil Hayvan Aşı & Kilo", "saglik", "pet-vet-log", false,
      { bg: "#f9f7f2", surface: "#ffffff", card: "#f2ede1", accent: "#c2410c", accent2: "#0d9488", ink: "#241d16", muted: "#6b5f52" },
      "Kedi veya köpeğinin aşı takvimini, veteriner notlarını ve kilo değişim grafiğini takip et.",
      ["Çoklu evcil hayvan profil seçici", "Aşı/parazit takvimi ve tamamlandı işareti", "SVG kilo takip grafiği ve yeni ölçüm ekleme", "Günlük mama ve su hatırlatıcı"],
      ["Veteriner PDF karne çıktısı ekle", "İlaç dozaj hesaplayıcı ve alarm ekle", "Mikroçip ve acil klinik kartı oluştur"],
      ["Profil", "Aşılar", "Kilo"], "bars", "6,4 kg"
    ],

    // === FİNANS & İŞ (5) ===
    [
      "apple-wallet", "CüzdanPass", "Apple Wallet", "Dijital Kartlar & NFC", "finans", "wallet-stack", true,
      { bg: "#090b10", surface: "#141822", card: "#1c2230", accent: "#3b82f6", accent2: "#22c55e", ink: "#f5f7fc", muted: "#98a3b8" },
      "Katmanlı kart destesinden banka, ulaşım veya sadakat kartını seç; hareketleri ve NFC durumunu gör.",
      ["Etkileşimli katmanlı kart destesi seçici", "Kart dondurma ve temassız limit ayarı", "Seçili karta göre son işlemler listesi", "Hızlı NFC ödeme simülasyon görünümü"],
      ["Biniş kartı ve etkinlik bileti QR sekmesi ekle", "Abonelik tekrarlayan ödeme tespitçisi ekle", "Aylık kategori harcama pasta grafiği çiz"],
      ["Kartlar", "Hareket", "Limit"], "cards", "4 Kart"
    ],
    [
      "apple-stocks", "PiyasaNabız", "Apple Stocks", "Canlı Borsa & Portföy", "finans", "stock-sim", true,
      { bg: "#0b0d10", surface: "#14181e", card: "#1c222b", accent: "#30d158", accent2: "#ff453a", ink: "#f3f6fa", muted: "#9aa4b2" },
      "Hisse/fon izleme listesi, SVG fiyat eğrisi ve sanal alım-satım ile portföy değerini hesapla.",
      ["Seçilebilir zaman aralıklı SVG fiyat grafiği", "5 enstrümanlı canlı simüle izleme listesi", "Sanal alım/satım emri ve bakiye hesabı", "Kâr/zarar yüzdesi ve portföy dağılımı"],
      ["Temettü takvimi ve hedef fiyat alarmı ekle", "USD/EUR/TRY döviz geçişi sağla", "Kıyaslamalı BIST 100 endeks çizgisi çiz"],
      ["Piyasa", "Portföy", "Emir"], "chart", "+%4,2"
    ],
    [
      "apple-budget", "ZarfBütçe", "YNAB", "Sıfır Tabanlı Zarf Bütçe", "finans", "envelope-budget", false,
      { bg: "#f4f7fb", surface: "#ffffff", card: "#e9eff7", accent: "#1e40af", accent2: "#059669", ink: "#121a2a", muted: "#526079" },
      "Aylık gelirini zarflara dağıt, harcama girdikçe kalan tutarı ve bütçe sağlığını anında izle.",
      ["Gelir dağıtım (sıfıra kalan) canlı hesabı", "Kategori zarflarına bütçe artırma/azaltma", "Hızlı gider kaydı ve zarf düşümü", "Aşım uyarısı ve tasarruf oranı"],
      ["Maaş günü otomatik zarf doldurma şablonu ekle", "Aylık karşılaştırma çubuk grafiği çiz", "Banka ekstresi CSV içe aktarma kur"],
      ["Zarflar", "Harcama", "Özet"], "bars", "₺48.500"
    ],
    [
      "apple-invoice", "SerbestFatura", "Harvest", "Süre Sayacı & KDV/Stopaj", "finans", "invoice-timer", false,
      { bg: "#f7f8fb", surface: "#ffffff", card: "#eef1f7", accent: "#0f172a", accent2: "#2563eb", ink: "#0f172a", muted: "#566177" },
      "Çalışma süreni canlı kronometreyle ölç; KDV, stopaj ve net tahsilat hesabıyla fatura taslağı çıkar.",
      ["Canlı proje süre sayacı ve saatlik ücret hesabı", "KDV (%10/%20) ve %20 stopaj anahtarları", "Dinamik kalem ekleme ve silme", "Yazdırılabilir fatura önizleme görünümü"],
      ["Müşteri rehberi ve e-Arşiv numara serisi ekle", "PDF çıktı indirme ve e-posta metni kopyala", "Ödeme vade hatırlatıcısı oluştur"],
      ["Sayaç", "Kalemler", "Fatura"], "paper", "₺18.400"
    ],
    [
      "apple-split", "HesapBöl", "Splitwise", "Grup Masrafı Çözücü", "finans", "expense-settle", false,
      { bg: "#f4faf8", surface: "#ffffff", card: "#e7f4ef", accent: "#0d7f6e", accent2: "#c2410c", ink: "#122320", muted: "#4d6b66" },
      "Tatil veya ev arkadaşlığı masraflarını gir; en az sayıda transferle kimin kime ödeyeceğini bul.",
      ["Kişi ve tutar girerek ortak masraf ekleme", "Net bakiye tablosu (alacaklı/borçlu)", "Açgözlü algoritma ile minimum transfer planı", "Ödendi işareti ve özeti kopyalama"],
      ["Yüzdesel veya eşit olmayan paylaşım kipi ekle", "Çoklu döviz ve kur çevirme desteği kur", "Grup harcama pasta grafiği ekle"],
      ["Masraflar", "Bakiye", "Plan"], "list", "3 Transfer"
    ],

    // === GÜNLÜK ARAÇLAR (5) ===
    [
      "apple-calculator", "HesapPro Bilimsel", "Apple Calculator", "Bilimsel Hesap & Çevirici", "araclar", "sci-calc", true,
      { bg: "#0a0a0b", surface: "#161618", card: "#242428", accent: "#ff9f0a", accent2: "#5e5ce6", ink: "#f7f7f9", muted: "#9e9ea6" },
      "Temel ve bilimsel tuş takımı, işlem geçmişi ve anlık uzunluk/ağırlık/sıcaklık çevirici.",
      ["Bilimsel işlevler (sin, cos, √, x², π, %)", "Tıklanabilir hesaplama geçmişi bandı", "Canlı birim çevirici (Uzunluk, Ağırlık, Isı)", "Klavye dostu büyük dokunmatik tuşlar"],
      ["Para birimi ve KDV dahil/hariç tuşu ekle", "Formül grafiği çizici sekmesi ekle", "Hafıza tuşları (M+, MR, MC) ekle"],
      ["Hesap", "Geçmiş", "Çevirici"], "calc", "3,1416"
    ],
    [
      "apple-measure", "OdaÖlçü & Boya", "Apple Measure", "2D Kroki & Boya Hesabı", "araclar", "room-blueprint", false,
      { bg: "#f4f6f9", surface: "#ffffff", card: "#eaf0f7", accent: "#1d4ed8", accent2: "#d97706", ink: "#131c2e", muted: "#536079" },
      "Oda en, boy ve tavan yüksekliğini gir; canlı 2D kroki, metrekare, süpürgelik ve boya ihtiyacını hesapla.",
      ["Ölçekli canlı 2D SVG oda krokisi", "Zemin m², duvar alanı ve süpürgelik hesabı", "Pencere/kapı düşümü ve kat sayısına göre litre", "Tahmini malzeme bütçesi kırılımı"],
      ["L-şekilli oda ve çoklu oda proje listesi ekle", "Parke ve seramik kutu adedi hesaplayıcısı kur", "Mobilya yerleşim kutuları sürükleme ekle"],
      ["Kroki", "Ölçüler", "Malzeme"], "grid", "28,4 m²"
    ],
    [
      "apple-qr", "QRKart Stüdyo", "Apple Clips", "Prosedürel QR & Kartvizit", "araclar", "qr-vcard", false,
      { bg: "#f5f5f7", surface: "#ffffff", card: "#ededf2", accent: "#111827", accent2: "#2563eb", ink: "#111827", muted: "#5a606e" },
      "Dijital kartvizit bilgilerini gir, özgün SVG desenli QR kodu ve renkli kart tasarımını anında üret.",
      ["Anlık güncellenen deterministik SVG QR matris", "4 kartvizit tema rengi ve ön/arka görünüm", "vCard metin önizlemesi ve tek tık kopyalama", "Etkinlik/Wi-Fi/Web bağlantı kipleri"],
      ["Gerçek Reed-Solomon QR kodlayıcı entegre et", "PNG/SVG indirme ve yazdırma kartı ekle", "Tarama istatistik özeti sayfası ekle"],
      ["Kart", "QR Kod", "vCard"], "qr", "vCard"
    ],
    [
      "apple-cargarage", "GarajYakıt", "Fuelly", "Yakıt & Araç Bakım", "araclar", "fuel-garage", true,
      { bg: "#0f1218", surface: "#171c26", card: "#202735", accent: "#38bdf8", accent2: "#f59e0b", ink: "#f2f6fc", muted: "#98a6bc" },
      "Dolum kayıtlarıyla L/100 km tüketimi ve km başı maliyeti izle; periyodik bakım kilometresini takip et.",
      ["Yakıt dolumu ekleme ve L/100 km hesabı", "SVG tüketim trend çizgisi", "Bakım geri sayımı (yağ, lastik, muayene)", "Kilometre başı ₺ maliyet özeti"],
      ["Çoklu araç garaj geçişi ve sigorta hatırlatıcı ekle", "Yakıt türüne göre aylık grafik ekle", "Belge fotoğrafı ve servis fişi arşivi kur"],
      ["Dolum", "Tüketim", "Bakım"], "bars", "6,8 L/100"
    ],
    [
      "apple-eventpass", "EtkinlikGeriSayım", "Dice", "Canlı Geri Sayım & Bilet", "araclar", "event-countdown", true,
      { bg: "#100d17", surface: "#1a1426", card: "#241d35", accent: "#ff4f79", accent2: "#ffb703", ink: "#f8f4ff", muted: "#ada2c2" },
      "Konser, tatil ve özel günlere saniye saniye geri say; dijital giriş biletini kartta sakla.",
      ["Canlı gün/saat/dakika/saniye geri sayımı", "Yeni etkinlik ekleme ve kategori seçici", "Görsel dijital bilet kartı ve koltuk detayı", "Yaklaşan etkinlik sıralama"],
      ["Hediye ve hazırlık kontrol listesi ekle", "Hatırlatma bildirimi eşikleri (7g/1g/2sa) ekle", "Arkadaşlarla geri sayım paylaşım kartı üret"],
      ["Sayım", "Bilet", "Ekle"], "ticket", "12 Gün"
    ],

    // === MEDYA & TASARIM (10) ===
    [
      "apple-music", "MüzikStüdyo EQ", "Apple Music", "Müzik Çalar & 5 Bant EQ", "medya", "music-eq", true,
      { bg: "#110d12", surface: "#1c151e", card: "#271e2a", accent: "#fa2d48", accent2: "#ff7a90", ink: "#fcf5f7", muted: "#b49eab" },
      "Albüm listesi, zaman çizelgeli oynatıcı, senkron şarkı sözü akışı ve çalışan 5 bant Web Audio EQ.",
      ["Parça değiştirme ve ilerleme çubuğu", "5 bant etkileşimli ekolayzır ve ön ayarlar", "Web Audio ile hafif sentezlenmiş önizleme tonu", "Vurgulanan canlı söz satırları"],
      ["Çalma listesi oluşturma ve sıralama ekle", "Çapraz geçiş (crossfade) kaydırıcısı kur", "Ses dalgası spektrum analizörü çiz"],
      ["Çalıyor", "Ekolayzır", "Sözler"], "wave", "EQ · Açık"
    ],
    [
      "apple-podcasts", "PodcastAkış", "Overcast", "Akıllı Hız & Bölüm İşaretleri", "medya", "podcast-chapters", false,
      { bg: "#f9f6f2", surface: "#ffffff", card: "#f3ece4", accent: "#c2410c", accent2: "#1f2937", ink: "#1f1914", muted: "#685c51" },
      "Oynatma hızı, uyku zamanlayıcısı ve tıklanabilir bölüm işaretleriyle derinlemesine dinle.",
      ["0.75×–2.5× oynatma hızı ve ilerleme simülatörü", "Tıklanabilir zaman damgalı bölüm işaretleri", "Bölüm içi not ekleme ve kuyruk yönetimi", "Uyku zamanlayıcısı seçicisi"],
      ["Ses yükseltme ve sessizlik kesme anahtarı ekle", "RSS akışından bölüm çekme arayüzü tasarla", "Bölüm transkript arama sekmesi bağla"],
      ["Bölümler", "Kısımlar", "Notlar"], "wave", "1.5× Hız"
    ],
    [
      "apple-voicememos", "SesKayıt Pro", "Apple Voice Memos", "Dalga Formu & Kırpma", "medya", "voice-waveform", true,
      { bg: "#0d0d0f", surface: "#17171b", card: "#222228", accent: "#ff3b30", accent2: "#e5e5ea", ink: "#f5f5f7", muted: "#9898a1" },
      "Canlı animasyonlu dalga formuyla kayıt al, başlangıç/bitiş kırpma aralıklarını ayarla ve arşivle.",
      ["Simüle canlı kayıt ve hareketli SVG dalga formu", "Başlangıç ve bitiş kırpma sürgüleri", "Kayıt yeniden adlandırma, yıldızlama ve silme", "Oynatma zaman imleci"],
      ["Gerçek MediaRecorder mikrofon kaydı bağla", "Otomatik gürültü azaltma filtresi ekle", "Kayıt içi işaretçi ve metin dökümü ekle"],
      ["Kayıt", "Kırp", "Arşiv"], "wave", "01:42"
    ],
    [
      "apple-beatpad", "RitimPad 16", "GarageBand", "16 Adımlı Ritim Sıralayıcı", "medya", "step-sequencer", true,
      { bg: "#0e1017", surface: "#171a26", card: "#212636", accent: "#f97316", accent2: "#22d3ee", ink: "#f4f6fc", muted: "#99a4be" },
      "Kick, Snare, Hi-Hat ve Synth satırlarında 16 adımlı ritimler yaz ve Web Audio ile canlı çal.",
      ["4 kanallı × 16 adımlı tıklanabilir ızgara", "Gerçek zamanlı Web Audio davul ve synth sentezi", "BPM kaydırıcısı ve 3 hazır ritim deseni", "Aktif adım ışık imleci ve temizle düğmesi"],
      ["MIDI/WAV dışa aktarma modülü ekle", "Swing ve kanal ses seviyesi karıştırıcısı ekle", "8 barlık şarkı bölümü zinciri oluştur"],
      ["Ritim", "Desenler", "Mikser"], "grid", "120 BPM"
    ],
    [
      "apple-tuner", "AkorTuner", "Guitar Wiz", "Gitar Akort & Metronom", "medya", "chord-tuner", true,
      { bg: "#101414", surface: "#181f1f", card: "#212b2b", accent: "#2dd4bf", accent2: "#facc15", ink: "#eef7f5", muted: "#90aba6" },
      "Standart tel referans tonları, görsel sapma göstergesi, temel akor diyagramları ve metronom.",
      ["6 tel (E-A-D-G-B-E) Web Audio referans sesi", "Canlı iğneli akort sapma simülatörü", "Etkileşimli SVG gitar akor klavye diyagramı", "Tap-tempo ve sesli metronom"],
      ["Gerçek mikrofon pitch algılama (autocorrelation) ekle", "Alternatif akortlar (Drop D, DADGAD) ekle", "Akor geçiş alıştırma sayacı kur"],
      ["Akort", "Akorlar", "Metronom"], "dial", "440 Hz"
    ],
    [
      "apple-photos", "KaranlıkOda Foto", "Darkroom", "Canlı Filtre & Önce/Sonra", "medya", "photo-filters", true,
      { bg: "#0e0e11", surface: "#17171c", card: "#22222a", accent: "#f59e0b", accent2: "#38bdf8", ink: "#f6f6f8", muted: "#9f9fa9" },
      "Pozlama, kontrast, doygunluk ve sıcaklık sürgüleriyle prosedürel sahnede canlı önce/sonra yap.",
      ["5 gerçek zamanlı CSS/Canvas renk ayarı", "4 hazır film ön ayarı (Sinema, Kuzey, Sıcak, S/B)", "Etkileşimli Önce / Sonra karşılaştırma sürgüsü", "Histogram önizleme çubukları ve sıfırla"],
      ["Yerel fotoğraf dosyası yükleyip düzenleme ekle", "JPEG/PNG indirme ve filigran seçeneği ekle", "Özel renk ön ayarı (LUT) kaydetme kur"],
      ["Ayarlar", "Filtre", "Histogram"], "photo", "RAW"
    ],
    [
      "apple-freeform", "SerbestTuval", "Apple Freeform", "Canvas Çizim & Tahta", "medya", "freeform-canvas", false,
      { bg: "#f7f7f9", surface: "#ffffff", card: "#f0f1f5", accent: "#2563eb", accent2: "#16a34a", ink: "#181a20", muted: "#5c616e" },
      "HTML5 Canvas üzerinde serbest çiz, renk ve fırça kalınlığını değiştir, geri al ve yapışkan not bırak.",
      ["Çalışan dokunmatik/fare HTML5 Canvas çizimi", "5 renk paleti, kalınlık seçici ve silgi", "Çok adımlı geri al (undo) ve temizle", "Sürüklenebilir/düzenlenebilir fikir notu kartları"],
      ["Şekil araçları (dikdörtgen, ok, daire) ekle", "Tuvali PNG olarak indirme düğmesi ekle", "Sonsuz tuval yakınlaştırma/kaydırma ekle"],
      ["Tuval", "Notlar", "Araçlar"], "nodes", "3 Katman"
    ],
    [
      "apple-books", "KitapOkur", "Apple Books", "Tipografik E-Kitap Okuyucu", "medya", "book-reader", false,
      { bg: "#f7f1e3", surface: "#fffaf0", card: "#f2e9d5", accent: "#7c4a1d", accent2: "#2f3e46", ink: "#282018", muted: "#6c5d4c" },
      "Kağıt, Sepya ve Gece okuma temalarıyla tipografik bölüm okuyucu, yazı boyutu ayarı ve alıntılar.",
      ["Kağıt, Sepya ve Koyu okuma teması anahtarı", "Yazı boyutu ve satır aralığı kaydırıcıları", "Bölüm geçişi ve canlı okuma yüzdesi", "Seçili pasajı alıntı olarak kaydetme"],
      ["Yerel ePub/TXT dosya yükleme ekle", "Tam metin arama ve sözlük kutusu bağla", "Günlük okuma hedefi sayacı ekle"],
      ["Oku", "Bölümler", "Alıntı"], "paper", "%42"
    ],
    [
      "apple-news", "GündemBülten", "Apple News", "Kürasyonlu Haber Okuyucu", "medya", "news-reader", false,
      { bg: "#f8f8fb", surface: "#ffffff", card: "#efeff5", accent: "#d92b4b", accent2: "#1d4ed8", ink: "#18181e", muted: "#5b5b6b" },
      "Teknoloji, Bilim, Tasarım ve Ekonomi gündemini süz, manşetleri aç ve daha sonra oku listene ekle.",
      ["Kategori çipleriyle anlık haber filtreleme", "Karttan tam okuma çekmecesi/görünümü", "Okuma listesine kaydetme ve okundu işareti", "Tahmini okuma süresi toplamı"],
      ["Özel RSS kaynak aboneliği ekranı ekle", "Günlük 3 dakikalık sesli bülten oynatıcı ekle", "Anahtar kelime sessize alma filtresi kur"],
      ["Manşet", "Konular", "Kayıtlı"], "lines", "9 Haber"
    ],
    [
      "apple-colorstudio", "RenkKontrast WCAG", "Sip", "Renk Uyumu & WCAG", "medya", "wcag-palette", true,
      { bg: "#111216", surface: "#191b22", card: "#22252f", accent: "#60a5fa", accent2: "#34d399", ink: "#f3f5fa", muted: "#9aa1b2" },
      "Ön/arka plan renklerini seç, gerçek WCAG kontrast oranını hesapla ve uyumlu 5 tonlu palet üret.",
      ["Gerçek göreli parlaklık ve WCAG AA/AAA oranı", "Tek tıkla renk değiştirme (swap) ve HEX kopyala", "Otomatik 5'li ton skalası üretimi", "Açık/koyu canlı tipografi önizleme kartı"],
      ["Renk körlüğü (deuteranopia/protanopia) filtresi ekle", "CSS değişkenleri olarak dışa aktarma ekle", "Görselden baskın renk çıkarma aracı ekle"],
      ["Kontrast", "Palet", "Önizleme"], "palette", "8.4:1"
    ],

    // === SEYAHAT & DOĞA (4) ===
    [
      "apple-weather", "HavaRadar", "Apple Weather", "Çok Şehirli Hava & Eğri", "seyahat", "weather-radar", true,
      { bg: "#0e1d36", surface: "#16294a", card: "#1f3761", accent: "#5ac8fa", accent2: "#ffd60a", ink: "#f2f7ff", muted: "#9cb5d9" },
      "Şehirler arasında geçiş yap; saatlik sıcaklık eğrisi, UV indeksi, rüzgâr ve 5 günlük tahmini incele.",
      ["4 Türk şehri arasında anlık geçiş", "Saatlik SVG sıcaklık eğrisi ve yağış olasılığı", "UV, Nem, Rüzgâr ve Hissedilen kartları", "5 günlük min–maks çubuk aralığı"],
      ["Hava kalitesi (AQI) ve alerjen göstergesi ekle", "Katmanlı yağış/rüzgâr radar haritası ekle", "Giysi önerisi ve koşu saati asistanı ekle"],
      ["Bugün", "Saatlik", "5 Gün"], "weather", "19°C"
    ],
    [
      "apple-maps", "KentRota Harita", "Apple Maps", "Çoklu Ulaşım & Rota", "seyahat", "transit-map", false,
      { bg: "#f3f6f4", surface: "#ffffff", card: "#e8efea", accent: "#15803d", accent2: "#2563eb", ink: "#132018", muted: "#51665a" },
      "Kalkış ve varış durağını seç; yürüyüş, bisiklet ve metro seçeneklerini süre/CO₂ ile karşılaştır.",
      ["Şematik etkileşimli SVG kent haritası", "Yürüyüş, bisiklet, metro ve araç karşılaştırması", "Durak seçimine göre canlı rota vurgusu", "Kayıtlı favori yerler ve hızlı rota"],
      ["Adım adım sokak tarifi ve erişilebilirlik kipi ekle", "Karbon tasarruf aylık sayacı ekle", "Çevrimdışı durak listesi görünümü ekle"],
      ["Harita", "Rotalar", "Yerler"], "map", "22 dk"
    ],
    [
      "apple-flight", "UçuşPanosu", "Flighty", "Uçuş Takibi & Biniş Kartı", "seyahat", "flight-boarding", true,
      { bg: "#0a0e1a", surface: "#131a2e", card: "#1c2540", accent: "#38bdf8", accent2: "#a78bfa", ink: "#f2f6ff", muted: "#9aa8c7" },
      "Uçuş aşaması ilerleme çubuğu, kapı ve gecikme özeti, etkileşimli koltuk haritası ve biniş kartı.",
      ["Canlı uçuş ilerleme yayı ve kapı bilgisi", "Tıklanabilir koltuk seçimi (cam/koridor)", "Dijital QR biniş kartı görünümü", "Bagaj ve check-in kontrol listesi"],
      ["Çoklu uçuş aktarma zaman çizelgesi ekle", "Uçak tipi ve kabin özellikleri kartı ekle", "Havaalanı lounge ve kapı yürüme süresi ekle"],
      ["Uçuş", "Koltuk", "Biniş"], "ticket", "IST→ADB"
    ],
    [
      "apple-evpark", "Şarj & Otopark", "PlugShare", "EV Şarj & Otopark Sayacı", "seyahat", "ev-parking", true,
      { bg: "#0b1512", surface: "#12231e", card: "#1a3029", accent: "#34d399", accent2: "#38bdf8", ink: "#eefaf5", muted: "#8eb0a4" },
      "İstasyon seç, kWh ve süreye göre şarj maliyetini hesapla; park yerini ve süresini zamanlayıcıyla izle.",
      ["AC/DC istasyon filtresi ve doluluk rozetleri", "Batarya % hedefi ile şarj süresi/tutar hesabı", "Canlı park süresi sayacı ve araç notu", "Otopark ücret kırılımı"],
      ["Harita pin görünümü ve rota üzeri durak ekle", "Aylık kWh ve benzin tasarruf grafiği ekle", "Park katı/kolon fotoğraf alanı ekle"],
      ["İstasyon", "Şarj Hesap", "Park"], "bolt", "%80 · 28 dk"
    ],

    // === AKILLI EV & YAŞAM (2) ===
    [
      "apple-homekit", "AkıllıEv Hub", "Apple Home", "Oda Kontrol & Sahneler", "ev", "homekit-scenes", true,
      { bg: "#121012", surface: "#1d191c", card: "#292327", accent: "#fbbf24", accent2: "#38bdf8", ink: "#faf6f0", muted: "#b3a79c" },
      "Tek dokunuşlu ev sahneleri, oda bazlı ışık dimmerleri, termostat ayarı ve anlık kW tüketimi.",
      ["4 hızlı sahne (Günaydın, Film, Çalışma, Uyku)", "Oda bazlı ışık anahtarı ve parlaklık sürgüsü", "Artır/azalt kontrollü oda termostatı", "Canlı toplam enerji tüketimi (kW) göstergesi"],
      ["Saat bazlı otomasyon takvimi ekranı ekle", "Kapı/pencere güvenlik sensör günlüğü ekle", "Günlük kWh maliyet grafiği ekle"],
      ["Ev", "Odalar", "Enerji"], "home", "1,4 kW"
    ],
    [
      "apple-plantcare", "BitkiBakım", "Planta", "Botanik Sulama & Işık", "ev", "botany-care", false,
      { bg: "#f3f8f2", surface: "#ffffff", card: "#e6f2e4", accent: "#2d6a4f", accent2: "#b5832c", ink: "#13231a", muted: "#4e6b58" },
      "Ev bitkilerinin sulama takvimini takip et, ışık koşuluna göre yerleşim önerisi ve bakım notları tut.",
      ["Geciken/bugünkü sulama kartları ve 'Suladım' düğmesi", "Oda ışık seviyesi tanılama sihirbazı", "Bitki detayında nem, gübre ve toprak notları", "Yeni bitki ekleme formu"],
      ["Mevsime göre otomatik sulama aralığı ayarla", "Yaprak sararması sorun giderme rehberi ekle", "Büyüme fotoğraf günlüğü zaman çizelgesi kur"],
      ["Takvim", "Bitkiler", "Işık"], "leaf", "6 Bitki"
    ],

    // === EĞİTİM & BİLİM (4) ===
    [
      "apple-translate", "ÇeviriAsistan", "Apple Translate", "5 Dilli Sözlük & İfade", "egitim", "multi-translate", false,
      { bg: "#f5f7fc", surface: "#ffffff", card: "#eaf0fa", accent: "#0066cc", accent2: "#0d9488", ink: "#121a2b", muted: "#54627a" },
      "5 dil arasında karşılıklı konuşma ifadelerini anında çevir, telaffuz notlarını incele ve yıldızla.",
      ["TR/EN/DE/FR/ES dil çifti ve tek tık yön değiştir", "Kategorili seyahat/iş konuşma kartları", "Canlı anahtar kelime araması", "Favori ifade defteri ve kopyalama"],
      ["Web Speech API ile sesli okuma düğmesi ekle", "Karşılaştırmalı yüz yüze diyalog modu ekle", "Yeni kişisel ifade ekleme formu kur"],
      ["Çevir", "Kılavuz", "Favori"], "chat", "5 Dil"
    ],
    [
      "apple-flashcards", "KartTekrar SRS", "Anki", "3D Çevirme & Aralıklı Tekrar", "egitim", "srs-flashcards", true,
      { bg: "#10121a", surface: "#181d2a", card: "#22293b", accent: "#818cf8", accent2: "#34d399", ink: "#f2f4fc", muted: "#9aa5c2" },
      "3D dönen çalışma kartlarını çevir; Zor/İyi/Kolay değerlendirmesiyle tekrar aralığını otomatik planla.",
      ["Pürüzsüz 3D çevirmeli (flip) bilgi kartı", "Gerçek SM-2 benzeri aralık güncellemesi", "Deste seçici ve yeni kart ekleme", "Günlük ilerleme çubuğu ve seri özeti"],
      ["CSV/Anki deste içe aktarma aracı ekle", "Sesli telaffuz ve görsel ipucu desteği ekle", "30 günlük tekrar yoğunluk grafiği çiz"],
      ["Çalış", "Desteler", "Ekle"], "cards", "12 Kart"
    ],
    [
      "apple-sky", "Gökyüzü Atlası", "Sky Guide", "Takımyıldız & Ay Evresi", "egitim", "sky-constellation", true,
      { bg: "#070b14", surface: "#0e1526", card: "#151f36", accent: "#a5b4fc", accent2: "#fcd34d", ink: "#f0f4ff", muted: "#8c9ec2" },
      "Etkileşimli SVG yıldız haritasında takımyıldızları keşfet, ay evresini ve gözlem saatini incele.",
      ["Çizgili etkileşimli SVG takımyıldız haritası", "Yıldız kümesi seçince efsane/parlaklık kartı", "Ay günü sürgüsüyle canlı SVG ay evresi", "Görünürlük ve ışık kirliliği notları"],
      ["Mevsim/enleme göre gökyüzü döndürme ekle", "ISS ve meteor yağmuru takvimi ekle", "Kırmızı gece görüşü koruma modu ekle"],
      ["Atlas", "Ay Evresi", "Gözlem"], "stars", "Dolunay"
    ],
    [
      "apple-tide", "Gelgit & Rüzgâr", "Tide Guide", "Denizcilik Gelgit & Beaufort", "seyahat", "marine-tide", true,
      { bg: "#071821", surface: "#0d2531", card: "#143444", accent: "#22d3ee", accent2: "#fbbf24", ink: "#edfaff", muted: "#8db4c4" },
      "24 saatlik SVG gelgit eğrisini, rüzgâr hızını, Beaufort ölçeğini ve kıyı koşullarını incele.",
      ["24 saatlik sinüsoidal SVG gelgit grafiği", "Saat sürgüsüyle anlık yükseklik ve akıntı", "Rüzgâr pusulası ve Beaufort deniz durumu", "4 kıyı noktası arasında geçiş"],
      ["Ay çekimi ile 7 günlük med-cezir tablosu ekle", "Dalga yüksekliği ve deniz suyu sıcaklığı ekle", "Tekne çıkış güvenlik kontrol listesi kur"],
      ["Gelgit", "Rüzgâr", "Kıyılar"], "wave", "14 kn"
    ]
  ];

  // Ensure uniqueness checks are clean and provide full rich object shape.
  const APPS = RAW.map(
    ([id, name, appleRef, category, group, mechanic, isDark, palette, summary, features, nextSteps, tabs, heroKind, heroValue]) => ({
      id,
      key: id.replace(/^apple-/, ""),
      name,
      appleRef,
      category,
      sector: category,
      group,
      mechanic,
      type: "Mobil",
      appleApp: true,
      isDark,
      palette,
      icon: ICONS[id] || '<circle cx="12" cy="12" r="8"/>',
      summary,
      features,
      nextSteps,
      tabs,
      heroKind,
      heroValue
    })
  );

  root.GitmappApple50Catalog = { GROUPS, APPS };
})(typeof window !== "undefined" ? window : globalThis);
