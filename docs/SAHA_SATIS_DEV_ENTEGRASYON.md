# Saha Satış Stüdyosu · Ada Kahve Dev provası

`GITMAPP_FIELD_QUOTE_REVIEW=1` ayarı, izole Dev veritabanında bu ayar açıkken oluşturulan yeni saha fırsatlarında çalışır. Varsayılan akışta eski fırsatlar ve QR bağlantıları kendi ödeme davranışını sürdürür. Deneme fırsatı, ortam ayarı sonradan kapatılsa da deneme olarak kalır.

1. **Saha Stüdyosu** ekranında Ada Kahve görüşmesini aç. Dijital menü ve soğuk kahve kataloğu için yazılı Dot demosu oluştur. Deneme demosu yerel şablonla oluşturulur.
2. Teklif özetinden kapsam, fiyat, indirim ve ön ödeme oranını kontrol et. Müşterinin kabulünü temsilci kaydeder. Bu kayıt bağımsız müşteri imzası yerine geçmez.
3. **Saha Merkez Komuta → Onay & Tahsilat Kuyruğu** ekranında kabul edilen sürümü aç. Yedi maliyet kalemini gir ve KDV hariç kâr ile marjı inceleyerek kararı kaydet. Maliyet, kâr ve marj merkezde görünür. Teklif değiştiğinde yeni sürüm açılır ve yeniden kabul ile karar gerekir.
4. Saha ekranından deneme ön ödeme QR’ını açıp bildir. Merkez bildirimi onaylar ve deneme siparişi oluşur. Bekleyen veya kesinleşmiş ön ödeme teklif koşullarını kilitler. Aynı ödeme için yinelenen QR ve onay istekleri ikinci tahsilat yaratmaz. Deneme QR’ında gerçek kart işlemi ve havale kapalıdır.
5. Merkez teslim adresini gönderir. Temsilci teslim alan kişi ve altı haneli kodla dijital onayı kaydeder. Deneme faturası ve bakiye QR’ı teslimden sonra kullanılabilir.

## Doğrulama

- `node --test server/field-sales.test.mjs server/qr-svg.test.mjs` iki ayrı geçici SQLite veritabanında mevcut akışı ve deneme akışını sınar.
- `node tools/acceptance/v61033-field-sales.mjs` yerel API ile tablet ölçüsünde Chromium ve masaüstünde ayrı temsilci ve merkez oturumları açar. Mevcut tarayıcı testlerinde olduğu gibi Playwright, `GIT8_CDN_DIR` altında index.html’de sabitlenmiş React, ReactDOM ve htm dosyaları ve gerekirse `GIT8_CHROMIUM` ile bir Chromium çalıştırılabilir dosyası gerekir.
- Fiziksel iPad ve Safari, mikrofon izni ve çift yönlü ses, gerçek Stripe veya banka tahsilatı, ödeme bildirimi ve mutabakat ayrı doğrulama gerektirir.
