# 6.33.18 — Referans çalışma alanı doğrulaması

Tarih: 4 Aralık 2026. Kapsam: Sohbet / Çalışma / Tasarım gezinmesi, ortak yazma yüzeyi, artı menüsü ve ana ikon kontrolleri. Önceki prompt iç/dış yerleşimi çalışması (#184) bu sürüme dahildir.

## Sonuçlar

| Kontrol | Sonuç |
| --- | --- |
| `node --no-warnings --test server/*.test.mjs` | 282 geçti, 0 başarısız |
| `node --test tools/release-check.test.mjs` | 17 geçti, 0 başarısız |
| Görünüm ve gezinme mantık testleri | 12 geçti, 0 başarısız |
| `v63318-reference-controls.mjs` | 7 cihaz/tema senaryosu geçti |
| `v6322-composer.mjs` | 1440, 1194, 834 ve 390 px: 4/4 geçti |
| `v6325-reply-flow.mjs` | 1440, 1194, 834 ve 390 px: 4/4 geçti |
| `node tools/rules-check.mjs origin/develop HEAD` | Tüm kurallar sağlandı |
| `node tools/ui-audit.mjs` | 55 sayfa, 2.432 görünür kontrol, 0 bulgu |
| JavaScript sözdizimi ve `git diff --check` | Başarılı |

Yeni kabul testi 320, 390, 834, 1194 ve 1440 px koyu görünümü; iPad ve telefon açık görünümünü ve sistem temasının değişmesini kontrol eder. Menülerin görünür ekran sınırları, 44 px ana dokunma hedefleri, ok tuşları/Home/End/Escape, dışarı tıklama, odağın geri dönmesi, metin alanının büyümesi, model/taslak sürekliliği ve önizlemedeki aynı iframe belgesinin korunması doğrulanır. Test edilen akışlarda JavaScript hatası veya yatay sayfa taşması görülmedi.

İncelemede iPad proje başlığının mod düğmelerini örtmesi bulundu. Proje açıkken mod seçiciye normal yerleşimde ayrı alan ayrıldı; düzeltmenin ardından tüm ilgili tarayıcı kontrolleri yeniden geçti.

Tam UI audit geçici yerel backend ile 1366 × 1024 boyutunda 2 ziyaretçi, 29 kullanıcı ve 24 yönetici sayfasını taradı. Yatay taşma, JavaScript hatası, adsız kontrol, etiketsiz alan, kesilmiş/örtülen kontrol veya düşük kontrast bulgusu yok. Dış ağ ve Core Agent'a rapor gönderimi kapatıldı; engellenen dış kaynaklar ve bilerek kapatılan service worker isteği konsol kaynak uyarıları oluşturdu, çalışma zamanı hatası oluşturmadı.

## Tekrar çalıştırma

Tarayıcı testleri uygulamanın gerçek HTML/CSS/JavaScript dosyalarını yerel API fixture'ıyla çalıştırır. Gerçek sağlayıcı hesabı veya model çağrısı kullanılmaz. `GIT8_CHROMIUM` Chromium yürütülebilir dosyasını, `GIT8_CDN_DIR` React 18.3.1, ReactDOM 18.3.1 ve htm 3.1.1 dosyalarının bulunduğu klasörü belirtir.

```sh
node --test tools/acceptance/v6278-appearance.test.mjs tools/acceptance/v6291-navigation.test.mjs
node tools/acceptance/v63318-reference-controls.mjs
node tools/acceptance/v6322-composer.mjs
node tools/acceptance/v6325-reply-flow.mjs
```

Yerel koşum Node 24 ve Chromium headless ile yapıldı; GitHub CI ayrıca deponun Node 22 ortamında çalışır. Mobil klavye kontrolü 375 px kullanılabilir yükseklik benzetimidir; fiziksel iOS klavyesi veya Safari üzerinde çalıştırılmadı.

## Ekran örnekleri

Ekranlarda yerel test içeriği kullanılmıştır.

![iPad koyu sohbet](ipad-chat.png)

![Telefon koyu sohbet](phone-chat.png)
