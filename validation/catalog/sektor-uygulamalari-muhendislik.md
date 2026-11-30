# Sektör uygulamaları için mühendislik değerlendirmesi

**Durum** · Mühendislik ekibinin incelemesine hazır · 29 Kasım 2026

**Karar konusu** · Hangi şablonlar doğrudan web vitrini olarak kullanılabilir, hangileri ortak veri ve iş kuralları geliştirilerek ürüne dönüşebilir?

## Mevcut durum

- Katalog 100 sektörde 300 tasarım sunuyor. Her sektördeki mobil, web ve premium formatlar ortak bir HTML üreticisini kullanıyor. Katalog kartı, canlı önizleme ve Stüdyo’ya aktarılan dosya aynı kaynaktan geliyor. Birden fazla sektörü ilgilendiren bir arayüz iyileştirmesi ortak üreticide yapılabilir. [Şablon üreticisi](../../catalog/sector-studio/project.js:159) · [Sektör ve format eşlemesi](../../catalog/sector-studio/catalog.js:1)
- **Stüdyo’da taslak aç** yeni bir proje kopyası ve düzenlenebilir bir istek hazırlar. Proje anahtarı her kopyada yenilenir. Aynı şablondan başlayan iki taslak kendi önizleme kayıtlarını tutar. Üretim ancak kullanıcı **Gönder** dediğinde başlar. [Stüdyo aktarımı](../../index.html)
- Kayıt ekleme, düzenleme, arama ve durum filtreleri tarayıcıda çalışır. Müşteri veya ekip kayıtlarının cihazlar arasında paylaşılması için uygulamaya ayrı bir veri servisi eklenmesi gerekir. Mevcut Gitmapp Bulut Kayıt deposu yayımlanan uygulamalarda herkese açık anahtar-değer depolaması sağlar ve kimlik doğrulaması gerektiren müşteri kayıtlarına uygun değildir. [Önizleme veri saklama](../../catalog/sector-studio/project.js:114) · [Gitmapp Bulut Kayıt](../../server/server.mjs)
- Gitmapp’in yayın mekanizması onaylanan HTML sürümünü saklar. Sonraki taslak düzenlemeleri yeni yayın yapılıncaya kadar ziyaretçiye ulaşmaz. **Mağazada listeleme** ayarı katalogdaki görünürlüğü yönetir. Yayındaki uygulama adresi bağlantıyı bilen ziyaretçilere açıktır. Ekip içi pilotu erişim kontrollü bir test ortamında yürütün. [Yayın sürümleri](../../server/releases.mjs:24) · [Uygulama adresi](../../server/server.mjs)

## Üç pilot önerisi

| Pilot | Şablondan alınacak bölüm | Bir sonraki geliştirme | Karar için aranacak sonuç |
| --- | --- | --- | --- |
| **Konak Portföy · Web** (`94-web`) | Oda vitrini, hizmet kartları ve mobil uyumlu yerleşim | Gerçek oda içeriğini ve onaylı görselleri yerleştir. İlk sürümde talebi işletmenin mevcut iletişim kanalına yönlendir. | Ziyaretçi telefon ve masaüstünde odayı bulur, detayları anlar ve iletişim adımını tamamlar. Geçerse vitrin iş koluna yaygınlaştırılır. |
| **Garaj İşleri · Premium** (`31-premium`) | Servis kaydı, iş kuyruğu, durum filtreleri ve sayaçlar | Sunucu tarafı servis emri, sorumlu atama, işletme yetkileri ve işlem geçmişi ekle. | Kayıt iki yetkili cihazda aynı görünür. İşletme dışındaki hesap kayda erişemez. Geçerse ortak panel altyapısı servis ve bakım sektörlerine uyarlanır. |
| **Masa & Menü · Mobil** (`96-mobile`) | Menü seçenekleri, rezervasyon giriş ekranı ve alt gezinme | Masa ve saat kapasitesi, rezervasyon oluşturma ve iptal kuralları, işletme ekranı. | Kalan tek yer için eşzamanlı taleplerden yalnızca biri onay alır. İptal sonrasında kapasite tutarlı kalır. Geçerse aynı rezervasyon bileşeni uygun sektörlere uyarlanır. |

## Mühendisler pilotu nasıl yürütmeli?

1. **Temel sürümü kaydedin.** Katalogdan doğru formatı açın, mevcut akışı deneyin, Stüdyo’da taslak oluşturun ve bağlı depoda ayrı bir özellik dalı açın. Şablon kimliğini, temel sürümü, hedef kullanıcıyı ve tamamlaması beklenen ilk işi inceleme kaydına yazın.
2. **İsteği küçük ve doğrulanabilir yazın.** Örneğin `31-premium` için “Servis emrine sorumlu ve teslim tarihi ekle. Açık renkli yerleşimi ve filtreleri koru. Yetkili çalışan güncelleyebilsin. Aynı kayıt ikinci cihazda görünsün.” Değişikliği diff üzerinden inceleyin ve üretim çıktısının testini PR’a ekleyin.
3. **Gerçek veriyi kullanım amacına göre bağlayın.** İçerik vitrini onaylı içerik kaynağıyla çalışabilir. Birden fazla cihazın aynı veriyi değiştirdiği paneller ve rezervasyonlar, sunucu doğrulaması, işletme ve rol ayrımı, kalıcı kayıt ve eşzamanlılık kuralları gerektirir. Gerçek müşteri verisi kullanılmadan önce saklama, silme ve erişim sınırları işletme sahibiyle belirlenir.
4. **Yayın adayını ayrı inceleyin.** Erişim kontrollü ortamda ayrıntılı akışı ve başarısız istekten toparlanmayı deneyin. Kullanıcı verisini örnek kayıtlardan ayırın. Mobil etiketi, duyarlı tarayıcı sürümünü ifade eder. App Store veya Google Play dağıtımı istenirse paketleme ve mağaza onayı ayrı değerlendirilir. Yayın öncesi görsellerin hedef ortamdan yüklendiğini ve önceki yayın sürümüne dönüşü doğrulayın.

## Sonuçlar geliştirme kararını nasıl değiştirir?

| Ölçüm | Nasıl kaydedilir? | Karar |
| --- | --- | --- |
| Şablondan çalışan ilk değişikliğe süre | Taslağı açma ile kabul testini geçme arasındaki süre. Kıyas için aynı işi boş projede deneyin. | Şablon zaman kazandırıyorsa ortak bileşeni genişletin. Fark azsa ilk kurulumda zaman alan adımı sadeleştirin. |
| Bağımsız görev tamamlama | Hedef kullanıcıya tek bir görev verin. Yardımsız bitirme, süre ve takıldığı ekranı kaydedin. | Tıkanma gezinme, alan adı veya yazıdan kaynaklanıyorsa önce arayüzü düzeltip aynı görevi yeniden ölçün. |
| Veri tutarlılığı ve erişim | İki cihaz, farklı roller, bağlantı kesintisi ve eşzamanlı güncelleme senaryoları. | Veri kaybı, yetki aşımı veya mükerrer rezervasyon görülürse pilotu test ortamında tutun ve iş kuralını düzeltin. |
| Yayın ve geri dönüş | Aday sürüm, cihaz kontrolleri, çalışan görseller ve geri dönüş sonucu. | Sürüm ve veri geri dönüşü doğrulanırsa sınırlı pilot yayınına geçin. |

Pilot sonunda ürün sorumlusu hedef görevi, geliştirici uygulama ve test kapsamını, QA gözlenen sonuçları, yayın sorumlusu yayın ve geri dönüş kararını kaydeder. **Kayıt alanları** · Şablon kimliği · PR veya commit · Senaryo · Beklenen ve gözlenen sonuç · Açık iş ve sahibi · Karar · Yeniden değerlendirme tarihi.

## Bu incelemede doğrulananlar

- Sektör kataloğunda filtreleme, yardım videosu, Stüdyo aktarımı ve taslak kayıtlarının yeniden açılması 320, 390 ve 1440 pikseldeki Chromium kabul testini geçti. [Tarayıcı kabul testi](../../tools/acceptance/sector_studio.py:1)
- Üç pilotun HTML çıktısını geçici bir SQLite veritabanı ve yerel API üzerinde kaydetme, proje sahipliği, yayın, eski adayın reddi ve yayın sürümüne geri dönme adımlarıyla doğruladım. Listelenmemiş yayının URL üzerinden açıldığını, mağaza ayrıntısında görünmediğini ve kaydedilen taslak değişikliğinin yayınlanana kadar ziyaretçiye ulaşmadığını kontrol ettim. Bu deneme HTML sürümünün geri dönüşünü kapsar. Uygulamanın iş verileri ayrı pilot senaryosudur. [Yerel API yayın akışı](../../server/server.mjs) · [Sürüm geri dönüşü](../../server/releases.mjs:58)
- Sürüm kontrolü ve beceri paketinde 10 test, yayın farkı paketinde 1 test geçti. Gerçek müşteri sistemleriyle entegrasyon, ekip içi kullanım süresi ve üretim ortamı performansı pilot değerlendirmesine açıktır. [Sürüm kontrolü testleri](../../server/version-control.test.mjs:1) · [Beceri testleri](../../server/skills.test.mjs:1) · [Yayın farkı testi](../../server/releases.test.mjs:1)
