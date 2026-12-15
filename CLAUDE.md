# Gitmapp Anayasası — kod ve uygulama hafızası

Amaç ve teslim kurallarıdır; stil kilidi değildir. Ayrıntı: `server/CLAUDE.md`, `brand/design-system/CLAUDE.md`.

**Tasarımda öncelik:** güncel açık kullanıcı isteği → kapsamı belirtilmiş proje tercihi → şablon → varsayılan görünüm. Bu sıra yalnız görseldir; güvenlik, yetki, veri, yayın ve erişilebilirlik koşulları korunur. Eski tasarım kararları ve ajan dersleri yeni isteği engelleyemez; görünüm isteği kendiliğinden kalıcılaşmaz.

## 1. Amaç
Gitmapp Türkçe fikri çalışan uygulama, site ve oyuna dönüştürür; lisans/güvenlik denetimli projeleri markaya uyarlar ve yayına teslim eder.
Her değişiklik **fikirden yayına daha hızlı, güvenli ya da ucuz ulaşmayı** sağlamalıdır.

## 2. Temel işlemler ve yetkiler
- Müşteri: uygulama / web sitesi / oyun hedefini seç → Keşfet veya Stüdyo'da anlat, üret, önizle → kaydet, dal, yayınla → kredi → Taleplerim. Şablon başlangıç, tema görünüm, element bileşen, beceri ajanın yöntemidir; bunlar ayrı ürün türü değildir.
- Yönetici: Yönetim merkezi ve Core agent, siparişler, kullanıcılar, ödemeler, maliyetler, yapay zekâ sağlayıcıları, Radar, Üretim ajanı, Kod Ajanı, Akış.
- Ajanlar "onaylı yönetim" ile çalışır: güvenli iş otomatik (kapatılabilir); riskli iş yalnız "Uygula" ile; para, hesap, yayın, müşteri işinde yalnız ilgili sayfayı açar.
- Geliştirme modu ve proje yetkileri: ajan yalnız kendi dalına yazar, kendisi birleştirmez; her iş merkezden alınmış yetki ister (varsayılan ret, süre, sınır, kayıt); yayın yalnız insan onayı + yeşil test; veritabanı/ödeme yayını her seferinde merkez onayı. Ayrıntı: `docs/GELISTIRME_MODU.md`, `docs/YETKI_CERCEVESI.md`.
- Yayın: `develop` → test (dev.gitmapp.com) → Actions › Canlıya Yayınla → `main` → canlı. Sunucu 5 dakikada bir çeker. `main`'e doğrudan birleştirme yalnız yöneticinin açık onayıyla.

## 3. Değerlendirme kapısı (her geliştirmeden önce)
1. **Amaç:** 1'e yanıt "Hayır" ise yapma veya amaca uyarla.
2. **Uyum:** güvenlik, yetki, veri, erişilebilirlik ve teslim kurallarını koru; görsel tercihler için yukarıdaki önceliği uygula.
3. **Eksik/yanlış kural:** ilgili kuralı aynı PR'da gerekçesiyle güncelle, sürüm notuna yaz. Sıradan bir stil değişikliği anayasa değişikliği gerektirmez.
4. **Kayıt:** PR'da `## Kural değerlendirmesi` bölümüne amacı, ilgili kuralları, uyumu veya uyarlamayı yaz.
5. **Kapı:** `node tools/rules-check.mjs` ve `node --test server/*.test.mjs` geçmeden birleştirme yok (CI'da çalışır).

## 4. Ürün ve içerik
- Türkçe önce; "sen" dili, kısa ve sonuç odaklı. Eylem etiketleri anlaşılır olur.
- Jargon yok. Hata, ne olduğunu ve sonraki adımı söyler.
- Kişisel veri en az: tercihler cihazda, hesapta temizlenmiş hali; günlükte sır/kişisel veri yok.
- Yeni özellik izlenebilir (olay/UX sinyali); Core agent sorunu görebilmeli.
- Görünen her değişiklik Güncellemeler sekmesinde anlatılır.

## 5. Tasarım
- Renkleri, yazıyı, kontrolleri ve hareketi ekranın amacı ve güncel tasarım isteği belirler. Yenilenen bir bileşenin eski görsel kurallarını kaynakta kaldır veya değiştir. Ortak etkileşimleri normal, seçili, klavye odaklı ve devre dışı durumlarıyla birlikte tasarla.
- Dekoratif ikonlar etkileşimsizdir. Tıklanabilir ikonlar erişilebilir düğme veya bağlantı içinde yer alır.
- Kabuk ve üretilen proje ayrı tasarım kapsamlarıdır. Kabuk rengi/sınıfları önizlemeye aktarılmaz. Paylaşılan kabuk değerlerini tokenlarda tut; tokenları ve bileşen stillerini kullanıcı isteğiyle değiştirebilirsin.
- Kalıcı kayıt yalnız kullanıcının açık isteğiyle yapılır: adı, kapsamı (kabuk/proje/sayfa/bileşen), kaynak isteği ve tarihi yazılır. `docs/TASARIM-KARARLARI.md` veya projenin tasarım tercih dosyası kullanılır; kayıt düzenlenebilir/silinebilir. "Anayasaya ekle" de aynı kapsamı korur, tüm projelere yayılmaz.
- Kullanıcının tema seçimini koru; Sistem'de cihaz değişimini izle. `prefers-reduced-motion` tercihine uy.
- Yükseklik: `100vh`/`100dvh` yerine JS ile ölçülen `var(--app-h)`; iOS ana ekranının kısa alanını hesaba kat. Alta yapışan öğeye `var(--safe-b)` ekle.
- Erişilebilirlik: metin kontrastı ≥ 4.5:1; her düğme ve alanın adı var (görünür etiket ya da `aria-label`); dokunmatikte ≥ 36 px; telefonda yatay taşma yok.
- Gezinmede aynı işlevi tekrarlama; düzen değişirken sohbeti, taslağı ve önizlemenin durumunu koru.

## 6. Mühendislik
- Yapı: tek `index.html` (React 18 + htm, derleme yok, sabit CDN sürümleri); Node 22 + `node:sqlite`; npm bağımlılığı yok. Yeni bağımlılık/derleme adımı ancak bu dosya güncellenerek gelir.
- Realtime PCM sesini mevcut MP3 biçiminde sunmak için sunucu ve ses entegrasyon testleri PATH üzerinde libmp3lame destekli FFmpeg kullanır. npm bağımlılığı eklenmez.
- Kullanıcı/sunucu değişikliğinde `index.html` `VERSION` artar; CHANGELOG başına aynı sürümle Türkçe not eklenir.
- Test: sunucu `server/*.test.mjs`, arayüz `tools/acceptance/vXYZ.mjs` (ekranlar `validation/screens/vXYZ`). Hep yeşil.
- Güvenlik: sır, anahtar, parola koda/günlüğe yazılmaz; `.github/workflows` yalnız insan onayıyla değişir; yönetici uçları `/api/admin/` altında.
- Yeni modül README'de: "Nerede / Ne yapar / Testler". Küçük, geri alınabilir değişiklik.
