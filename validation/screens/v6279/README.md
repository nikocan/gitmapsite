# Gitmapp 6.27.9 — kabul ve regresyon kaydı

Tarih: **1 Aralık 2026**. Kaynak: `fix/workspace-ux-flow-20261201`; taban `f2d84c4` (GitHub 6.26.4), kurtarılan çalışma alanı `d619455` (6.27.8). Bu kayıt kaynak doğrulaması ve yalıtılmış tarayıcı kabulüdür. Canlı yayın veya gerçek sağlayıcı cevap kalitesi kanıtı değildir.

## Otomatik doğrulama

Yerel Node **24.22.3** altında:

| Komut / kapsam | Sonuç |
| --- | --- |
| `node --test server/*.test.mjs` | **206/206** geçti, sıfır hata/atlama. |
| `node tools/acceptance/v6279.mjs --logic` | **63/63** geçti; 43 yeni sohbet/iş kurtarma/arama/plan/beceri regresyonu ve 20 önceki tasarım/görünüm/kullanım testi. |
| `node tools/acceptance/v6274.mjs --state-only` | 6 proje geçişi ve 12 başlangıç/oturum senaryosu; medya bütçesi ve gecikmiş kayıt korumaları geçti. |
| `node tools/acceptance/v6273.mjs --logic` | 17 mobil menü jest sınırı geçti. |
| JavaScript sözdizimi ve `git diff --check` | Geçti. |

Üretim ortamının Node 22 denetimi GitHub PR kontrollerinde ayrıca izlenir. Yerel Node 24 sonucu bunun yerine sunulmaz. Mevcut workflow değiştirilmedi; arayüz mantığı ve tarayıcı kabulü ayrıca çalıştırıldı.

### Özellikle doğrulanan hatalar

- Türkçe sözcük içindeki `yap` / `yaz` parçaları soru yerine üretim başlatmıyor. Uzun sorular ve seçili öğe hakkında sorular da salt sohbet yolunda.
- Mevcut projede plan HTML/geçmiş bağlamını alıyor; onay verilmeden üretim çağrısı yok. Geçmişten açılışta plan korunuyor; başka kullanıcı/proje/sohbete taşınmıyor.
- Kopan SSE akışında ilk üretim POST'u tekrarlanmıyor. Aynı iş GET ile en fazla üç kez okunuyor; belirsiz sonuç iş kimliğiyle korunuyor. İptal/terminal hatasında yeniden bağlanma duruyor.
- Bekleyen iş, yeni üretimi ve kuyruk tüketimini engelliyor. Kuyruk zamanlayıcısından sonra gelen bekleyen iş de sıradaki istemi silemiyor.
- Reddedilen HTML, uygulanmış önizleme gibi görünmüyor. Bekleme/çalışma/ret durumu bulut sohbet kaydında korunuyor.
- Uyumsuz Qwen model ayarı native Anthropic'e gönderilmiyor. Seçili sağlayıcı/model ve BYOK sahipliği denetleniyor; görsel içeren istek uygun yedek modele yönleniyor.
- Stüdyo görsel nesneleri ve eski data URL biçimi sahte sağlayıcıya gönderilen API mesajında görsel parçalarına dönüşüyor. Normal JSON soruları korunurken sohbet çıktısındaki uygulama eylemleri temizleniyor.
- Beceri araması, aynı sayıda güncellenmiş katalog ve tür filtreleri; proje/şablon/popüler liste araması; komut menüsü seçimi ve hata sonrası yeniden deneme doğrulandı.
- Ajan günlük bütçesi, eşzamanlı rezervasyon, saat dilimi, yetki, PR dosya sayfalaması ve onaydan sonra değişen SHA reddi doğrulandı.

## Gerçek tarayıcı gözlemleri

Uygulamanın gerçek HTML/CSS/JavaScript dosyaları desteklenen bulut tarayıcıda çalıştırıldı. `v6279-fixture.js` yalnız yerel örnek hesap ve API yanıtları verir; gerçek model, ödeme, müşteri verisi, depo veya yayın çağrısı yapmaz. Model cevabı bu nedenle önizleme olduğunu açıkça söylüyor.

| Senaryo | Gözlenen sonuç / kanıt |
| --- | --- |
| Stüdyo'da **Yapay zekâ nedir?** | Aynı konuşmada yanıt; açık Forma önizlemesi korundu. İstek `mode:sohbet`, seçili model ve mevcut HTML ile `/api/ai/copilot`'a gitti. |
| Geçmişten çalışmayı yeniden açma | Onay bekleyen üç maddeli plan ve **Geliştirmeyi başlat** düğmesi yeniden görünür; metin yanıtlarında liste/kalın biçim korunur. |
| Mevcut uygulama için **Planlı** istek | Üç maddeli onay kartı, **Geliştirmeyi başlat / Yeniden planla / Vazgeç** geldi. `/api/ai/generate` çağrısı yapılmadı. |
| Komut aramasında 15 aşağı ok | `Keşfet` seçili, kaydırma 197 px, satır görünür ve odak arama alanında. |
| Projeler → Gitmapp şablonları → `stok` | Aynı sekmede **GitSap Üretim Mutabakatı** ve **Depom** kaldı. |
| Beceri bul → `bordro` → ERP → `otel` | Eski ERP filtresi temizlendi; **Tümü** seçildi ve iki yerel otel iş akışı göründü. Canlı katalog sayısı farklı olabilir. |
| Becerileri yönet → API yükleme hatası | **Beceri listesi yüklenemedi / Tekrar dene** görünür; etiketli native pencere ve kapatma denetimi var. |
| Masaüstü 1363 × 936 | Yatay taşma yok; tek mesaj kutusu. İstek izinde yalnız sohbet ve plan çağrıları, uygulama hata listesi boş. |
| Tablet çerçevesi 1194 × 702 | Tasarım tuvali **1184 × 543 px**, tek mesaj kutusu; yatay taşma yok. |
| Telefon çerçevesi 390 × 700 | Tasarım tuvali **464 px** yüksekliğinde; tek mesaj kutusu; sayfa genişliği **390 px**, yatay taşma yok. |

Ölçümler: [masaüstü istek izi](desktop-request-trace.json), [tablet ölçümü](tablet-metrics.json), [telefon ölçümü](phone-metrics.json). Tablet/telefon ölçümleri aynı tarayıcıda gerçek CSS viewport'u olan çerçevede yapıldı; fiziksel iPhone/iPad donanımı ve sanal klavye testi değildir.

### Ekranlar

## Kalan doğrulama sınırları

- Canlı model anahtarları/yönetici ayarları değiştirilmedi. Son model seçimi, sağlayıcı hesabı bakiyesi ve gerçek soru-cevap kalitesi canlı ortamda ayrıca denenmeli.
- Gerçek müşteri projesinde kaydetme, ücretli üretim, ödeme ve yayın yapılmadı. Ajan denetimleri yerel sağlayıcı ve GitHub fixture'larıyla doğrulandı.
- Fiziksel iOS klavyesi, ekran okuyucu ve geniş kapsamlı tüm ekran kontrast ölçümü bu kabulün dışında.
- #87 ajan runtime, #44 çoklu dil/para birimi ve #66 sektör seçici ayrı geliştirme kapsamları olarak kaldı. Eski PR'lar birleştirilmedi veya kapatılmadı.

## Yeniden çalıştırma

`node tools/acceptance/v6279.mjs --prepare /absolute/qa-checkout --vendor /absolute/pinned-vendor` ile bağımsız önizleme hazırlanır. Yönetilen ortamda `sites-preview start /absolute/qa-checkout`, ardından dönen adres desteklenen tarayıcıyla açılır. `responsive.html` tablet/telefon çerçevesini sağlar. API hata senaryosu `?skillError=1` ile açılır. Fixture dosyası üretim sayfasına dahil edilmez.

Ekran görüntüleri bu açık kaynak paketine eklenmedi; tekrar üretim adımları ve ölçüm sonuçları yukarıda korunur. Güncel kabul: [6.28.2 raporu](../v6282/README.md).
