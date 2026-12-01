# 6.27.7 · Sohbet ve çalışma alanı doğrulaması

## Amaç ve kaynak

1 Aralık 2026 tarihli kullanıcı ekran görüntüsü: açık ana yüzey, açık gri sol menü, geniş konuşma akışı ve tek yuvarlatılmış istem kutusu. 6.27.6 yerel prototip kaynağı mevcut develop tabanına taşındı; 6.27.7 ortak kabuk ve somut etkileşim düzeltmelerini ekler. Eski doğrulama dosyaları silinmedi. Sağlayıcı/fallback sunucu değişiklikleri alınmadı.

## Tarayıcıda doğrulananlar

- Masaüstü 1363 px, geniş tablet 1194 px ve telefon 390 px yerleşimleri incelendi. Telefonda içerik genişliği ile ekran genişliği eşit; yatay taşma yok.
- Çıktı kapalıyken konuşma ve istem alanı ana bölgenin yüzde 80 genişliğini kullanır. Ana konuşmada iç içe kart veya panel yok.
- Çalışmayı aç / Sohbete dön; Önizleme / Kod / Tasarım sekmeleri çalışır. İstem taslağı, önizleme sayacı ve form değeri kod sekmesine gidip gelince korunur.
- Metin alanı üzerinden seçili başlık değiştirildi. Hem Seçime uygula → Taslağa kaydet hem doğrudan Taslağa kaydet akışı sonucu görünür çıktı güncellendi. Kod içindeki tasarım kuralı ve native Önizlemeyi yenile sonrası başlık doğrulandı.
- Radar, Bu projedeki sohbetler ve sürüm kaydından sonra Sürüm geçmişi menüleri görünür ve başlığa bağlı açılır.
- Kullanım paneli Stüdyo ve Kod Ajanı başlıklarından açılır. Eksik yanıt tüm React ağacını düşürmez; Yenile ve Kapat çalışır.
- Kod Ajanı ortak açık/koyu kabuk, alttaki istem alanı ve tek üst araç menüsünü kullanır. Proje bağlantıları ayrıntı satırından açılır.
- Açık/koyu seçiminde sayfa yüzeyleri ve theme-color eşleşir.

Yerel önizleme kaynağı güncellenirken görülen geçici boş iframe, dosyalar sabitken iki ayrı kayıt/yenileme akışında tekrar oluşmadı. Tasarım mantığına kanıtsız bir yama eklenmedi.

## Otomatik kontroller

Yerel Node v24.22.3 üzerinde:

- Tasarım yanıt yarışı: 7/7.
- Gerçek Kullanım bileşeniyle eksik/bozuk yanıt, yenileme ve sıfır kullanım: 3/3.
- Proje geçişi 6/6; oturum ve giriş durumu 12/12; medya kapsam/boyut kontrolleri geçti.
- Hareket/menü mantığı 17/17.
- Kural regresyonları 7/7.
- Uygulamanın gerçek inline JavaScript'i ayrıştırıldı.
- İlk tam sunucu çalıştırması 169 testten168 geçti; tek hata CLAUDE.md uzunluğuydu. Belge kuralları korunarak sınır altına indirildi ve ilgili7 test tekrar geçti. Nihai birleştirme öncesi Node22 GitHub CI tam paketi zorunludur.

## Önizleme sınırı

Görseller gerçek kaynak kodundan oluşturulan etkileşimli arayüz önizlemesidir. Forma içeriği ve hesap sayaçları örnek veridir. Önizleme canlı yapay zekâ, ödeme veya GitHub değişikliği yapmaz; sohbet örnek yanıtını bunu belirterek gösterir. Üretim uygulamasının sunucu bağlantıları ve izin denetimleri korunur.


Ekran görüntüleri bu açık kaynak paketine eklenmedi; tekrar üretim adımları ve ölçüm sonuçları yukarıda korunur. Güncel kabul: [6.28.2 raporu](../screens/v6282/README.md).
