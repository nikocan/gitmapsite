# 6.26.4 — Opak panel doğrulaması

1 Aralık 2026. Canlı 6.26.3 tabanından hazırlanan yalnız okunaklılık düzeltmesi.

## Tarayıcıda doğrulananlar

Gerçek tarayıcı etkileşimleri, sahte hesap ve proje verileriyle ayrı önizlemede yapıldı. Canlı hesaba veya sağlayıcıya istek gönderilmedi.

- Model seçici menüsü: opak `rgb(28, 28, 30)` yüzey, opacity 1.
- Model performansı: masaüstünde 760 px genişlikte opak `rgb(15, 15, 15)` yüzey; başlık `rgb(244, 244, 239)`, açıklama `rgb(154, 154, 147)`.
- Pencere native modal olarak açılıyor; ilk odak Kapat düğmesinde. Escape pencereyi kapatıyor, yeniden açılabiliyor.
- Dış karartma `rgba(0, 0, 0, 0.64)` olarak korunuyor.
- 390 px telefon çerçevesinde pencere 356 px genişlikte, x=12, sağ=368; metinler pencere içinde kalıyor.
- Ekran görüntüleri bu klasördeki JPEG dosyalarıdır. Telefon görüntüsü 390×844 çerçevesini içerir.

## Otomatik kontroller ve sınır

JavaScript ve kabul betiği sözdizimi, git diff boşluk denetimi ve çalışma ağacını içeren kural kapısı geçti. Uygulama JavaScript'i VERSION ve sürüm notu dışında canlı tabanla aynı; sunucu kodu değişmedi.

`tools/acceptance/v6264.mjs` masaüstü/telefon, kontrast, modal katmanı, klavye ve opaklık regresyonlarını kapsar. Bu ortamda yerel Chromium bulunmadığı için betik çalıştırılmadı; yukarıdaki tarayıcı kontrolleri doğrudan yapıldı. Birleştirmeden önce CI sunucu testleri ve kural kapısı da geçmelidir.

Kod SHA-256: `0b62769b62dc5e09590e780a7ac8058ad4b907223020a763648a1d2269ca1df5`.

Bu paket yayınlanmadı. Canlı yayın için kullanıcı onayı bekleniyor.
