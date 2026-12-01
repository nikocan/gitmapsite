# Taslak aktarım durumu — 1 Aralık 2026

Bu dal, ajan operasyon merkezi ve güvenlik düzeltmelerinin inceleme taslağıdır; birleştirilmeye hazır değildir.

## Uygulanan ve bekleyen içerik

Sunucu, skill arayüzleri, testler ve belgeler dalda uygulanmıştır. Büyük index.html dosyasının GitHub aktarımı tekrarlanan bağlantı hataları nedeniyle tamamlanamamıştır. Tam, uygulanmamış index değişikliği aynı klasördeki `index.patch` içinde korunmuştur. Bu dosya sürüm 6.26.5, CHANGELOG ve Kod Ajanı açıklaması değişikliklerini içerir. Mevcut index.html henüz bu değişiklikleri içermez.

Taban commit: `f2d84c44bacb2b474e995d1393d8f4c3a42047a3`.
Beklenen index blob: `466de25f6fe60ada91b2cca21d785f462cde9be1`.
Aktarım notu ve index.patch kaldırılıp patch uygulandığında beklenen kaynak tree: `1cf3006cfb12cf5b813eccfab4df8d0b8cf24609`.

## Tamamlama

Çakışma kontrolünden sonra depo kökünde `git apply --check validation/screens/v6265/index.patch` ve `git apply validation/screens/v6265/index.patch` çalıştırılır. Bu aktarım notu ile patch dosyası kaldırılır ve değişiklikler ayrı bir commit olarak aynı dala aktarılır. Bu talimat otomatik çalışmaz.

Yereldeki tam kaynak üzerinde 195 sunucu testi geçti. Chromium eksikliği nedeniyle tarayıcı kabul testi tamamlanmadı; ayrıntı aynı klasördeki README.md'dedir. Sürüm aktarımı, başarılı arayüz kabul testi ve gerçek commit aralığında rules-check sonucu olmadan taslak inceleme tamamlanmış sayılmaz. Hermes kurulmadı; canlı yayın yapılmadı.
