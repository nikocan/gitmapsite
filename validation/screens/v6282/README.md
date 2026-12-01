# Gitmapp 6.28.2 — yayın adayı kabul kaydı

Tarih: 1 Aralık 2026. Üretim tabanı `f2d84c44bacb2b474e995d1393d8f4c3a42047a3` / 6.26.4. Kurtarılan son kaynak `38a5e8ff4d0161657d1d70edc094a682ef6ee7a9` / 6.28.1; 6.27.7–6.28.1 arasındaki bütün kaynak değişiklikleri birlikte değerlendirildi.

## Tamamlanan düzeltmeler

1. Bekleyen sohbet kaydı, oluşturulduğu oturumun tokenı ile eşleştirilir. Hesap değişince önceki konuşma yeni hesaba gönderilmez; yerel taslak korunur.
2. Eski hesabın geciken proje listesi ve kredi yanıtı yeni hesap ekranına uygulanmaz. Aynı kullanıcı yeniden giriş yaptığında proje listesi yeni oturumla yüklenir.
3. Medya sonucunu projeye ekleme tamamlanmadan pencere kapanmaz. Başarısız veya reddedilen kayıt, eksik hedef ve hesap değişimi ayrı doğrulanır; sonuç yeniden denemek için korunur.
4. Kök `CLAUDE.md`, yeni ekran yönergelerinden sonra 5260 karaktere çıkmıştı. Tüm izin/yayın/test kuralları korunarak 4880 karaktere indirildi. Test veya okuma sınırı değiştirilmedi.

## Otomatik kabul

Yerel ortam Node 24.22.3. Testler gerçek üretim fonksiyonlarını ve izole sunucu/sağlayıcı yanıtlarını kullanır.

| Kontrol | Sonuç |
| --- | --- |
| `node --test server/*.test.mjs` | 222/222 geçti; başarısız, atlanan veya iptal edilen test yok. |
| `node tools/acceptance/v6282.mjs --logic` | 128/128 geçti: önceki 111 + 17 hesap/medya regresyonu. |
| Ana uygulama JavaScript sözdizimi | Hazırlanan `app-main.js` için `node --check` geçti. |
| Fark biçimi | `git diff --check` geçti. |
| GitHub Node 22 ve kural kapısı | Bu kayıttan bağımsız olarak yayın PR'sinin aynı kaynak ağacında çalıştırılır. PR üzerindeki sonuç esas alınır. |

İlk tekrar çalıştırmada sunucu testleri 221/222 sonucunu verdi; tek hata yönerge okuma sınırıydı. Yukarıdaki 222/222 sonucu kısaltılmış son yönergeyle alınmıştır. Önceki raporların test sayıları bu son çalıştırmaya eklenmez.

## Tarayıcı kabulü

Gerçek Gitmapp arayüz bileşenleri, ayrı QA kopyası ve örnek Forma mağazası kullanıldı. Üretim koduna QA yanıtları eklenmedi. Yerel önizleme `v6282.mjs --prepare` ile hazırlandı; desteklenen tarayıcı aracıyla kontrol edildi.

| Akış / ekran | Gözlenen sonuç |
| --- | --- |
| iPad sohbet, 1194 px | Belge genişliği 1194 px, yatay taşma yok. Tek görünür mesaj kutusu ve sıfır adsız düğme. Sonuç sohbeti kendiliğinden bölmüyor. |
| Önizleme → Kod → Önizleme | Formdaki metin ve 1'e yükseltilmiş sepet sayacı korundu. |
| Tasarım → Seçime uygula → Taslağa kaydet | Değiştirilen başlık yeniden açılan önizlemede görüldü. |
| Telefon önizleme, 390 × 700 | Belge genişliği 390 px. Tuval 390 × 589 px; üst araçlar 48 px. Görünür kontrollerde 36 px altında hedef veya adsız düğme bulunmadı. |
| Telefon tasarım sohbeti | 300 px sohbet paneli, tek mesaj kutusu, 390 px belge genişliği; yatay taşma yok. |
| iPad tasarım sohbeti | Yan sohbet ile geniş tuval birlikte açıldı; kaydedilen başlık korundu. |
| Masaüstü sohbet, 1363 px | Belge genişliği 1363 px, yatay taşma yok; tek görünür mesaj kutusu. |
| Bağlantı merkezi | Arama ve Canva ayrıntıları açıldı; Çalışma alanında aç aynı proje içinde Medya stüdyosunu açtı. |
| Uygulama hata günlükleri | Kontrol edilen kayıtlarda uygulama kaynağına ait hata yok. Tarayıcı eklentisinin kendi metadata hataları uygulama hatası sayılmadı. |

## Yeniden üretme

```sh
node tools/acceptance/v6282.mjs --logic
node tools/acceptance/v6282.mjs --prepare /absolute/qa-folder --vendor /absolute/pinned-vendor
```

Hazırlanan klasörü desteklenen önizlemede açın. `responsive.html` telefon ve iPad boyutlarını sağlar. Sabit React 18.3.1, React DOM 18.3.1 ve htm 3.1.1 dosyaları gerekir.

## Dal denetimi ve sınırlar

- PR #121'in 11 üretim/test dosyası bu kaynakta blob SHA düzeyinde aynıdır. Eski 6.26.5 index yaması yerine ilgili açıklamalar güncel sürüm zincirinde bulunur.
- PR #111, #106 ve #108 önceki ana dala birleştirilmiştir. Eski PR'ların tamamını yeniden birleştirmek gerekmez.
- PR #87'nin bağımsız runtime ve beceri değerlendirme sistemi ayrı entegrasyon kapsamıdır; bu sürümde mevcutmuş gibi sunulmaz.
- Gerçek OAuth ve ücretli yapay zekâ/medya sağlayıcı işlemleri yerel örnek yanıtlarla doğrulanmış sayılmaz.
- QA ekran görüntüleri açık GitHub paketine dahil edilmedi. Sayısal ölçümler ve tekrar üretilebilen testler korunur.
- Bu belge tek başına canlı yayın kanıtı değildir. Yayın PR'si, GitHub Actions ve site/API sürüm kontrolü ayrıca doğrulanır.
