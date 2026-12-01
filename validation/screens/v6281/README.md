# Gitmapp 6.28.1 — sade çalışma alanı kabulü

Tarih: 1 Aralık 2026. Çalışma, kurtarılan `f69519ffd866347ca514bca4c222a3fdf022f126` / 6.28.0 kaynağı üzerinde hazırlandı. Üretim tabanı `f2d84c44bacb2b474e995d1393d8f4c3a42047a3` / 6.26.4. Bu kayıt kendi başına GitHub aktarımı veya canlı yayın kanıtı değildir.

## Kapsam

- Gece mavisi çalışma alanı, sabit kenar ışıkları ve kompakt cam paneller.
- Tek satır üst alan, sade sohbet ve konuşmada kalan sonuç kısayolları.
- Ayrı, geniş tasarım tuvali; aynı konuşmanın gerektiğinde açılan yan paneli.
- Tasarım, önizleme ve kod arasında geçerken taslak ve iframe durumunun korunması.
- Yeni kullanıcı için Koyu varsayılanı; önceden açıkça seçilmiş Sistem/Açık/Koyu tercihlerinin korunması.

## Tekrarlanabilir hazırlık

Depo kökünde:

```bash
node tools/acceptance/v6281.mjs --logic
node tools/acceptance/v6281.mjs --prepare /absolute/qa-checkout --vendor /absolute/pinned-vendor
```

`--logic`, v6.27.6–v6.27.9, v6.28.0 ve `v6281-*.test.mjs` dosyalarını tek listede çalıştırır. Görünüm denetleyicisinin 7 testi v6.27 grubunun içindedir; iki kez sayılmaz.

`--prepare`, v6.28.0 hazırlayıcısını kullanarak gerçek uygulama kaynaklarını ayrı bir QA klasörüne kopyalar. Sabitlenmiş React 18.3.1, React DOM 18.3.1 ve htm 3.1.1 dosyaları `--vendor` klasöründen alınır. Kayıtlı bir Site kimliği içeren hedef klasör üzerine yazılmaz.

Üretilen fixture sürümü `6.28.1`, örnek hesap kimliği `qa-clean-workspace-6281` olur. Sonuç mesajı, çalışmayı Önizleme, Tasarım veya Kod kısayolundan açmayı anlatır. Arayüz, gerçek Gitmapp bileşenlerini kullanır; API yanıtları yalnız ayrı QA kopyasında kontrollü test verileridir. Gerçek hesap, ücretli üretim, e-posta gönderimi veya canlı yayın yapılmaz. Bu fixture üretim kaynaklarına yüklenmez.

Hazırlanan klasörü `sites-preview start /absolute/qa-checkout` ile açın. CLI'nin döndürdüğü URL'yi desteklenen tarayıcı aracında kullanın. Cihaz ölçüleri için hazırlayıcının `responsive.html` sayfası kullanılabilir. Bu hazırlayıcı kendi başına tarayıcı kontrolü başlatmaz.

## Otomatik kontroller

Aşağıdaki sonuçlar son kaynak üzerinde Node 24.22.3 ile alınmıştır. Sunucu dosyaları 6.28.1 UI düzenlemesinde değişmedi. GitHub CI ayrıca Node 22 ile çalışır.

| Kontrol | Kaydedilen sonuç |
| --- | --- |
| `node --test server/*.test.mjs` | 222/222 geçti |
| Görünüm denetleyicisi | 7/7 geçti; v6.27 mantık grubuna dahil |
| `node tools/acceptance/v6279.mjs --logic` | 64/64 geçti |
| `node tools/acceptance/v6280.mjs --logic` | 41/41 geçti |
| `node tools/acceptance/v6281.mjs --logic` | 111/111 geçti; önceki 105 + yeni 6 yaşam döngüsü regresyonu |
| Sözdizimi ve fark denetimi | Hazırlanan `app-main.js` için `node --check`, kaynak için `git diff --check` geçti |
| Node 22 GitHub CI | Yerel kabulden ayrı; PR üzerindeki sonuç esas alınır |

## Tarayıcı ölçümleri

Bu ölçümler desteklenen tarayıcıda gerçek uygulama bileşenleri ve ayrı QA API yanıtlarıyla gözlendi. Masaüstü ekranları aynı oturumdan kaydedildi.

| Görünüm | Gözlenen ölçüm / sonuç |
| --- | --- |
| Telefon sohbet — 390 × 700 | Üst satır 48 px; yatay taşma yok; son kontrolün sağ kenarı 378 px. |
| Telefon tasarım — 390 × 700 | Araç satırı 48 px; görünür tuval 390 × 589 px. |
| Telefon tasarım sohbeti açık | Sohbet 300 px genişliğinde örtüşen panel olarak açıldı. |
| Masaüstü tasarım — 1363 × 936, sohbet kapalı | Görünür tuval 1363 × 825 px. |
| Masaüstü tasarım — 1363 × 936, sohbet açık | Sohbet geçmişi 300 px; tuval 1063 × 888 px. |
| iPad tasarım — 1194 × 702 | Tasarım araç satırı 48 px; metin seçme/düzenleme/kaydetme çalıştı. |
| iPad önizleme — 1194 × 702 | Tek üst satır 48 px; tuval 1194 × 591 px. Kod içeriği de 48 px sonrasında başlıyor. |
| Telefon önizleme — 390 × 700 | Tek üst satır 48 px; tuval 390 × 589 px; dokuz kontrol 36 px; son sağ kenar 344 px; yatay taşma yok. |
| Tasarım metni düzenleme | Metin seçme, değiştirme, uygulama ve taslağa kaydetme çalıştı. |

## Akış kabulü

- Sonuç konuşmada kaldı; Önizleme/Tasarım/Kod kısayolları çalışma alanını kullanıcı eylemiyle açtı.
- Kısayollar geniş çalışma alanına açılır. İstenirse “Yan yana” ile sohbet ve çıktı birlikte gösterilir.
- Tasarımda başlık seçildi, Özellikler → Metin değiştirildi, Seçime uygula ve Taslağa kaydet kullanıldı. “Yeni sezon, temiz tasarım.” metni önizlemede doğru göründü.
- Önizlemede sayaç 1 yapıldı ve form alanına “QA taslak” yazıldı. Kod → Önizleme geçişinde ikisi de korundu.
- Önizleme araçları telefonda cihaz seçimlerini açtı. Escape menüyü kapattı ve odağı Araçlar düğmesine döndürdü.
- Yazılmış sohbet istemi, çalışma alanından Sohbete dön işleminden sonra aynı mesaj kutusunda korundu.
- Tasarım sohbeti masaüstünde 300 px yan kolonda, telefonda açılıp kapanan örtüşen panelde gösterildi.
- Son masaüstü tasarım kontrolünde 1363 px sayfa genişliğinde yatay taşma ve yinelenen DOM kimliği bulunmadı.

### Düzeltilen önizleme sorunu

İlk kontrolde tasarım kaydından sonra dış iframe görünür ve boyutlu olmasına rağmen iç belge 0 × 0 kalıyordu. Görünürken yenileme içeriği gösterdi. `StudioPreviewHost`, ilk belgeyi ve gizliyken gelen güncellemeleri görünür yerleşimden sonraki animation frame'e erteliyor; sıradan sekme geçişinde iframe'i koruyor. Aynı düzenle → uygula → kaydet akışı son tarayıcı kontrolünde geçti; sayaç ve form korunması ayrıca gözlendi.

## Ekranlar

Gerçek uygulama arayüzü, örnek Forma mağaza içeriği ve ayrı QA yanıtları kullanıldı. Görsel içerik üretilmiş bir maket değildir.

## Yayın sınırı

Yerel örnek yanıtlar gerçek yapay zekâ, OAuth, sağlayıcı hesabı veya üretim doğrulaması sayılmaz. Node 22 CI, geliştirme ortamı, GitHub yayın iş akışı ve canlı site/API sürüm eşleşmesi ayrıca doğrulanmalıdır. Bu belge arayüz kabulünü kaydeder; üretim durumunun kanıtı GitHub yayın sonucu ve canlı sürüm kontrolüdür.

Ekran görüntüleri bu açık kaynak paketine eklenmedi; tekrar üretim adımları ve ölçüm sonuçları yukarıda korunur. Güncel kabul: [6.28.2 raporu](../v6282/README.md).
