# Gitmapp 6.28.3 — menü yerleşimi kabul kaydı

Tarih: 1 Aralık 2026. Taban: 6.28.2, `34d2b84a4612f5eb1b8d2157abe383ef3edd3cd3`.

## Bulgu ve düzeltme

6.28.2 canlı doğrulamasında masaüstü sol menüsü açıkken üst başlığın menünün altında kaldığı görüldü. Açık menü `position:fixed` ile flex akışından çıkıyor, ana içerik ekranın tamamını kaplıyordu.

`catalog/clean-workspace.css` içindeki yalnız 821 px ve üzeri açık menü kuralı düzeltildi: menü `position:sticky` ve mevcut tasarım boşluklarıyla akışta yer ayırıyor. Sabit bir içerik ofseti eklenmedi. Dar menü zaten akışta; telefon açılır menüsü ve tasarım odağında navigasyonun gizlenmesi aynı kaldı. CSS sürüm parametresi 6.28.3'e yükseltildi.

## Otomatik kontroller

| Kontrol | Sonuç |
| --- | --- |
| `node --test server/*.test.mjs` | 222/222 geçti; başarısız, atlanan veya iptal edilen test yok. |
| `node tools/acceptance/v6283.mjs --logic` | 128/128 geçti; önceki hesap, medya ve çalışma alanı regresyonları. |
| Ana uygulama JavaScript sözdizimi | `node --check` geçti. |
| Fark biçimi | `git diff --check` geçti. |

Bu küçük CSS değişikliği için CSS metnini tekrar eden birim testi eklenmedi; davranış gerçek bileşenler üzerinde tarayıcı ölçümleriyle doğrulandı. GitHub Node 22 ve kural kapısı sonuçları yayın PR'sinde ayrıca kayıtlıdır.

## Tarayıcı ölçümleri

`v6283.mjs --prepare` ile güncel kaynak ve izole örnek hesap hazırlandı. Aşağıdaki ölçümler desteklenen tarayıcı üzerinden okundu.

| Akış / ekran | Sonuç |
| --- | --- |
| Masaüstü Stüdyo, 1363 px, açık menü | Menü x=12–244; ana içerik ve başlık x=256–1363. Arada 12 px boşluk, yatay taşma yok. |
| Masaüstü genel sohbet, açık menü | Aynı 256 px başlangıç; tek görünür mesaj kutusu, menüyle çakışma yok. |
| Masaüstü dar menü | Menünün genişliği 54 px; başlık ve ana içerik x=54, genişlik 1309 px. |
| Tablet, 1194 px, açık menü | Ana içerik x=256, genişlik 938 px; 12 px menü boşluğu, yatay taşma yok. |
| Telefon, 390 × 700 | Ana içerik x=0, genişlik 390 px. Açılır menü açıldı; Geliştir seçimiyle kapanıp çalışma alanına döndü. |
| Telefon tasarım odağı | Ana içerik ve tasarım genişliği 390 px; yatay taşma yok. |
| Masaüstü tasarım odağı | Ana içerik ve tasarım x=0, genişlik 1363 px; tek mesaj kutusu. Sohbete dönünce menü ve başlık doğru konumlarına döndü. |

## Yeniden üretme

```sh
node tools/acceptance/v6283.mjs --logic
node tools/acceptance/v6283.mjs --prepare /absolute/qa-folder --vendor /absolute/pinned-vendor
```

Hazırlanan `responsive.html` üzerinden masaüstü/tablet/telefon seçilir. Sol menüde Sohbet ve Geliştir, açık/dar menü, mobil menü ve tasarım odağı kontrol edilir. Gerçek sağlayıcı isteği veya ücretli üretim yapılmaz. Ekran görüntüleri açık depoya eklenmez.

## Canlı yayın kanıtı

Bu kayıt yayın öncesi kabulü belgeler. Birleştirme, GitHub Actions ve gerçek site/API sürüm doğrulaması yayın PR'sine eklenir.
