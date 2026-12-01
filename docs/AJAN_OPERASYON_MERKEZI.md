# Gitmapp ajan operasyon merkezi

1 Aralık 2026 — ürün kararı, kaynak incelemesi ve geliştirme sözleşmesi.

## Hedef

Bir işletme uygulaması veya sunucusu Gitmapp'e bağlanır. Yönetici bu hedefe görevli atar; her görevlinin rolünü, araçlarını, modelini, yetkisini, çalışma zamanını ve harcama sınırını belirler. Kullanıcı uygulamasında Oti gibi tek bir asistanla konuşabilir. Asistan günlük işlerle ilgili araçları kullanır; geliştirme isteğini kimliği ve proje bağlamıyla geliştirme motoruna aktarır. Bir görevli birden fazla rol taşıyabilir, fakat rol değiştirmek kendiliğinden yeni yetki kazandırmaz.

Bu belge hedef mimariyi mevcut uygulamadan ayırır. Hermes bağlantısı henüz uygulanmış veya canlıda kurulmuş değildir. Yerel test sonucu, müşteri sunucusunda başarılı kurulum kanıtı sayılmaz.

## Mevcut parçalar ve görevleri

| Parça | Mevcut görev | Çalışma yeri ve sınır |
| --- | --- | --- |
| Oti | EczaB2B kullanıcısıyla konuşur; uygulama araçlarını çağırır ve geliştirme isteği hazırlar. | EczaB2B arayüzü ve sunucu işlevleri. Geliştirme kodunu kendi sunucusunda otomatik olarak yazdığı sonucu çıkarılamaz. |
| Gitmapp sohbet ve yardım yüzeyleri | Genel sohbet, yayın desteği, Fındık rehberi ve GitmappGT teknik destek. | Ayrı arayüz/istek yolları; tek ve ortak oturum belleğine sahipmiş gibi sunulmaz. |
| Kod Ajanı | Depoyu okur; dalda değişiklik, PR ve test akışı yürütür. | `server/code-agent.mjs`, Gitmapp merkezinde. Uygulama geliştirme oturumları tek dal ve tek PR ile sürer; yayın ayrı işlemdir. |
| Core Agent denetimi | Kurallarla sistem bulguları üretir; izinli yönetim işlemlerini yürütür. | `server/core-agent.mjs`. Dil modeli veya Oti'nin eşanlamlısı değildir. |
| Sunucu bağlayıcısı | Dosya ağacı, sağlık, günlükler ve izin verilen yerel görevleri yürütür. | `core-agent/core_agent.py` ile hedef sunucuda. Yerel yazma/komut/push izinleri ayrı denetlenir. |
| Ajan Merkezi uzmanları | Güvenlik, performans, geliştirme incelemesi, bakım, olay müdahale, SEO/erişilebilirlik ve ERP danışmanlığı. | `server/agent-hub.mjs` ve `skills/agent-templates.js`. Yedi hazır rol şablonu vardır; etkin ajan sayısı değildir. Çalıştırma tarama ve rapordur. |
| Uygulama yapay zekâ bağlantısı | Sohbet, özet ve anlamsal arama. | `server/app-ai.mjs`. Bir uygulamanın sayfalarını ve iş kurallarını kendiliğinden öğrenen genel işlem motoru değildir. |

Bir modeli, rol şablonunu, görevlendirmeyi ve çalışan süreci farklı say. Ekrandaki “oluşturulan ajan” kayıtlardan, “çalışıyor” ise gerçek çalıştırma durumundan gelir. Hesaba özel etkin sayı üretim verisi okunmadan tahmin edilmez.

## Bu geliştirme paketinin sınırı

- Ajan yapılandırmasında açık model seçimi, yanıt token sınırı, günlük çalıştırma ve kredi sınırı.
- Görevlendirmede site, görev açıklaması, günlük/haftalık sıklık, saat, saat dilimi ve hafta günü.
- Bir sonraki çalışma, son gerçek çalışma ve son zamanlama hatası görünürlüğü.
- Duraklatma yeni çalıştırmaları engeller; sürmekte olan komutun zorla iptal edildiği iddia edilmez.
- “Eğitim” etiketlerinin talimat, araç, senaryo değerlendirmesi ve sürümleme olarak açıklanması. Bunlar temel dil modelinin ağırlıklarının eğitildiği anlamına gelmez.
- Kod Ajanı yayınında eksiksiz dosya incelemesi, güncel PR başı kontrolü ve SHA ile birleştirme.
- Filo onayının aynı proje ve PR sürümüne bağlanması; bekleme sırasında değişen bağlantı/yetkinin yeniden denetlenmesi.
- Gerçek dosya sistemi yalıtımı olmayan yerel Python betik yürütmesinin kapatılması. Yerel Node izinleri dosya/ortam erişimini sınırlar; ağ/işletim sistemi kum havuzu olarak sunulmaz.

Saat tanımlanmamış eski görevlendirmeler kendi aralık davranışını korur. Yeni saatli görevler belirtilen saat diliminde hesaplanır. Aynı saatin iki kez yaşandığı günlerde tek tetikleme; yerel saatin bulunmadığı günlerde bir sonraki geçerli tarih seçilir. Kaçırılan çok sayıda çalışma yığılma halinde tekrar oynatılmaz.

## Tek Oti için kalan entegrasyon işleri

EczaB2B kaynak incelemesinde yazılı yönetici sohbeti geliştirme taslağı için ayrı kart oluşturuyor. Gerçek zamanlı sesli yönetici akışı aynı araç sonucunu aynı kart/eylem akışına bağlamıyor. Ayrıca sayfa açma aracı bir izinli bağlantı döndürebilir; ekranın gerçekten açılması istemci tarafının bu sonucu işlemesine bağlıdır.

Ortak araç sonucu sözleşmesi oluşturulmalı: mesaj, sayfa bağlantısı, iş önerisi, geliştirme taslağı, geliştirme oturumu ve işlem sonucu. Yazılı ve sesli Oti aynı sözleşmeyi kullanmalı; görev kimliği kaybolmamalı. Bu paketin yalnız Gitmapp Ajan Merkezi düzenlemesi bu EczaB2B davranışını değiştirmez.

EczaB2B'deki `gma_` proje anahtarı ile `gfa_` filo anahtarı farklı yollardır. Kurulum geçişi tek etkin bağlantı bırakmalı. Filo sinyali bağlantının yaşadığını gösterir; gerçek tarama sonucu, çalışan görev, son başarılı işlem ve ajan sürümü ayrıca bildirilmelidir. “Bağlı” göstergesi “sağlıklı” veya “iş yapıyor” yerine kullanılamaz.

## Hedef görevlendirme kaydı

Bir görevlendirmede şu bilgiler birlikte taşınmalı:

| Alan | Amaç |
| --- | --- |
| Müşteri, proje, ortam, sunucu | İşin hangi veride ve çalışma alanında yapılacağını sabitler. |
| Görevli kimliği, rol ve yapılandırma sürümü | “Oti” adı değişse bile görev geçmişini aynı kimliğe bağlar. |
| Motor | Yerel bağlayıcı, merkezî Kod Ajanı veya gelecekteki Hermes adaptörü. |
| Model ve sağlayıcı politikası | İstenen model ile fiilen kullanılan modeli ayrı kaydeder. |
| Araç yetkileri ve bitiş zamanı | Modele yazılmış talimata ek olarak sunucuda uygulanır. |
| Bağlantı kimliği | Gizli anahtarın kendisi yerine yönetilebilir anahtar kaydı. |
| Görev ve zamanlama | Görev açıklaması, saat dilimi, tetikleyici ve yinelenme kimliği. |
| Bütçe | Model tokenları, kredi/maliyet, süre ve tekrar sınırı. |
| Durum ve kanıt | Kuyruk, çalışıyor, yanıt/onay bekliyor, tamamlandı, hata; olaylar, PR ve test sonucu. |

Bağlantı anahtarı kimlik doğrulamak içindir; model tokenı kullanım ölçüsüdür. İkisi arayüzde farklı başlıkla gösterilir. Müşteri/proje başına ayrı erişim ve veri sınırı gerekir; farklı ajan adları tek başına veri yalıtımı sağlamaz.

## Hermes değerlendirmesi

Hermes Agent, Nous Research'ün ajan çalıştırma altyapısıdır. Model seçimi, araç kullanımı, kalıcı hafıza, beceriler, alt görevliler ve zamanlanmış görevler sunar. Bot Mode/profiller her görevlinin modelini ve durumunu ayırır. Terminal aracı yerel, Docker, SSH ve başka çalışma ortamlarını destekler. Bu özellikler hedef operasyon merkezi için uygun adaydır; uygulamaya özel araçlar ve Gitmapp yetki politikası ayrıca bağlanmalıdır.

Önerilen yerleşim: Gitmapp görev ve yetki sahibi olur; Hermes, isteğe bağlı ve ayrı çalışan bir yürütme hizmeti olarak görev alır. Node sunucusuna Hermes'i taklit eden bir modül veya kontrolsüz shell komutu eklenmez. İlk pilot test ortamında tek proje ve ayrı çalışma diziniyle yapılır.

Pilotun kabul ölçütleri:

1. Aynı görev kimliği yeniden gönderildiğinde ikinci işlem başlamaz; bağlantı kesilirse bilinen sonuç yeniden kullanılır.
2. Yalnız izin verilen proje dosyaları/araçları erişilebilirdir; kimlik, yetki ve bütçe modelin dışında doğrulanır.
3. Oti'nin uygulama işlemi ile kod değişikliği farklı yetkilere bağlıdır; kod yazan rol günlük kullanıcı rolüne taşınmaz.
4. Değişiklik ayrı dalda hazırlanır; PR ve test sonucu Gitmapp'e döner. Yayın hakkı motorun kendisine örtük verilmez.
5. Saatli görev için tek zamanlama sahibi seçilir; Gitmapp ve Hermes aynı işi bağımsız olarak planlayıp çift çalıştırmaz.
6. Hafıza/beceri güncellemeleri müşteriler arasında karışmaz; prosedür değişiklikleri sürümlenir ve geri alınabilir.
7. İstenen/gerçek model, girdi/çıktı tokenları, süre, maliyet ve bitiş nedeni raporlanır.

Hermes'in hafıza ve beceri oluşturması, temel modelin kendi ağırlıklarını sürekli eğitmesi olarak sunulmamalıdır. Kurulum tek başına EczaB2B'nin ekranlarını, iş kurallarını veya yetkilerini Hermes'e kazandırmaz.

### Resmî kaynaklar

- [Genel belgeler](https://hermes-agent.nousresearch.com/docs)
- [Bot Mode](https://hermes-agent.nousresearch.com/docs/user-guide/bot-mode)
- [Profiller](https://hermes-agent.nousresearch.com/docs/user-guide/profiles)
- [Araçlar ve çalışma ortamları](https://hermes-agent.nousresearch.com/docs/user-guide/features/tools)
- [Zamanlanmış işler](https://hermes-agent.nousresearch.com/docs/user-guide/features/cron)
- [MCP bağlantıları](https://hermes-agent.nousresearch.com/docs/user-guide/features/mcp)
- [Güvenlik sınırları](https://hermes-agent.nousresearch.com/docs/user-guide/security)
- [Hafıza](https://hermes-agent.nousresearch.com/docs/user-guide/features/memory)
- [Lisans](https://github.com/NousResearch/hermes-agent/blob/main/LICENSE)

## Sonraki uygulama sırası

Mevcut bağlantı ve yayın hataları → Ajan Merkezi model/zamanlama/bütçe → Oti yazı/ses ortak araç sonuçları → proje ve ortama bağlı motor adaptörü → test ortamında Hermes pilotu → sonuçlara göre ek roller. Android/iOS ürünleştirme, önceki karar doğrultusunda son aşamada kalır.
