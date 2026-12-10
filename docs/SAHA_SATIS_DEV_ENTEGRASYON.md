# Saha Satış Dev: teklif kararı ve deneme ön ödeme

Yalıtılmış Dev veritabanında `GITMAPP_FIELD_QUOTE_REVIEW=1` ile **yalnız yeni** saha fırsatları için açılır. Varsayılan kapalı. Daha önceki kayıtlar ve ödeme bağlantıları değişmez. Ana dala alınmadı ve canlıda açılmadı.

Merkez ve saha mevcut #304 ekranlarını kullanır. Temsilci ücretsiz demo veya kapsam çalışmasında merkez onayı beklemez. Temsilci müşterinin kabulünü kaydeder; bu, bağımsız müşteri imzası değildir. Merkez net teklif ve yedi maliyet kaleminden kâr ve marjı görür, aynı teklif için tek karar verir. İndirim de bu karardadır. Fiyat veya kapsam değişince eski karar sıfırlanır; açık ön ödeme varken teklif değişmez. Yeni onaylı deneme QR'ı aynı teklif sürümüne bağlıdır. Yinelenen QR aynı kaydı verir; yinelenen kesinleştirme ikinci sipariş oluşturmaz. Onay ve deneme ön ödeme yoksa teslim bağlantısı paylaşılamaz.

Dev ödeme sayfası gerçek banka bilgisi sunmaz ve gerçek ödeme başlatmaz. Sağlayıcı tahsilatı, finans onay politikasının canlıya alınması, fiziksel iPad, ekip üyeliği ve cihazlar arası ses ayrıca doğrulanmalı. Önceki `projects/saha-pilot/index.html` bağımsız kabul provası olarak kalır. Test: `node --test server/field-sales.test.mjs server/saha-pilot-fixture.test.mjs`.
