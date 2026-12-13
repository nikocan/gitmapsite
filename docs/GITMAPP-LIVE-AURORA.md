# Gitmapp Live — Aurora (8.7.1)

8.7.1, canlıda sesli konuşma geçmişi yüklenirken oluşan açılış çökmesini giderir. Önceki sesli asistan mesajları da ortak Aurora simgesini kullanır; var olan kayıtlar korunur. Açılış denemeleri artık yalnız boş sohbeti değil, sunucudan dönen sesli/yazılı geçmişi de içerir.

## Kullanım

Üst çubuktaki veya yazı alanındaki ışık küresi Gitmapp Live penceresini açar. Yeni açılışta kısa bir karşılama duyulur; kullanıcının sesli yanıtı kapatma tercihi korunur. Başlat görüşmeyi başlatır, Duraklat mikrofonu ve konuşmayı kapatır, Devam et yeni bir ses oturumu başlatır, Bitir oturumu sonlandırır. Pencereyi kapatmak tüm ses kaynaklarını ve bekleyen ses isteklerini kapatır. Yazılı taslak, sesli görünüm ile sohbet arasında veya simgeye küçültülürken korunur.

Başlık sürüklenebilir; odaklanan başlıkta ok tuşlarıyla da taşınır. Konum görünür ekranın sınırlarında tutulur. Otomatik çalışma kipinde gerçek sayfa/sekme geçişi pencereyi üç boyutlu küçük simgeye dönüştürür. Yetki, hesap, yayın ve para işlemlerinin mevcut onayları değişmez.

Taşınabilir görüşme penceresi açıkken ana sayfa kullanılabilir. Geniş etkileşimli tuval açıldığında mevcut odak koruması sürer; tuval kapatılınca, simgeye küçültülünce veya asistan kapanınca ana çalışma alanı yeniden erişilebilir olur.

| Durum | Görünüm | Kaynak |
| --- | --- | --- |
| Başlıyor / yeniden bağlanıyor | Buz mavisi ışık | Bağlantı/recognizer başlangıcı |
| Dinliyor | Turkuaz | Aktif dinleme |
| Düşünüyor | Mor | Bekleyen yanıt |
| Konuşuyor | Mavi, mor ve mercan | Ses çıkışı |
| Çalışıyor | Amber yörüngeler; iş sayısıyla artan hareket | Gerçek proje/görev durumu |
| Duraklatıldı | Sakin lavanta | Kullanıcının duraklatması veya mikrofonu kapatması |
| Çevrimdışı | Soluk gümüş-mavi | Tarayıcı bağlantı ipucu; yeniden başlatma açık eylemdir |
| Sayfaya geçiyor | Üç boyutlu açık mavi yüzeyler | Gerçek gezinme olayı |
| Ses engeli | Yumuşak mercan | Gerçek hata veya engellenen ses |

Anlam yalnız renkle verilmez; durum metni ve erişilebilir düğme adları vardır. Hareketi azalt tercihinde animasyon durur. Gizli sekmede dekoratif animasyon çalışmaz.

## Dosyalar

- `spectrum/dot-aurora.js` ve `.css`: ortak SVG küre, telefon ikonları, renk/durum eşlemesi ve ekran içinde konumlama.
- `spectrum/dot-session.js`: konuşma nesli, iptal edilen yeniden bağlantılar ve sırayla dinleme/yanıtlama denetimi.
- `spectrum/dot-audio.js`: bulut/tarayıcı ses çıkışı ve yerleşik tanıma sahipliği.
- `spectrum/dot-live.js`: gerçek zamanlı bağlantı, mikrofon ve ses bağlamının yaşam döngüsü.
- `spectrum/dot.js`: pencere, canlı durum, sesli tur iptali ve mevcut çalışma alanıyla bütünleşme.

## Güvenilirlik

Her ses oturumu bir nesil kimliği taşır. Bitir, Duraklat, kapatma ve görünürlük kesintisi önce bu kimliği geçersiz kılar. Eski izin yanıtları, ses olayları, yeniden bağlanma zamanlayıcıları ve sesli sohbet yanıtları yeni oturumu açamaz. Geç verilen mikrofon akışları durdurulur. Bir sesli sohbet turu kendi iptal sinyalini taşır; iptalden sonra gelen sonuçların ekran eylemleri uygulanmaz. Bir önceki turun tamamlanması yeni turun bekleme durumunu temizleyemez.

Yerleşik ses tanıma konuşma çıkışından önce durdurulur. Yanıtın tamamlanması beklendikten sonra dinleme başlar; hata kurtarma iki denemeyle sınırlıdır. İzin reddi sessizce yeniden denenmez. Başlamayan/tamamlanmayan ses ve tanıma oturumları zaman aşımıyla görünür hataya geçer.

Gerçek zamanlı akış ve çözülen bulut sesinde küre ölçülen ses seviyesine tepki verir. Yerleşik `speechSynthesis` ham ses dalgası sunmaz; bu yolda başlama ve sözcük olaylarıyla konuşma hareketi gösterilir. Tarayıcının mikrofon/ses izinleri aşılmaz. Engellenen ses için Sesi yeniden aç veya Başlat kullanılır.

## Doğrulama

```sh
node --test server/dot-audio-lifecycle.test.mjs server/dot-live-lifecycle.test.mjs server/dot-session.test.mjs server/dot-aurora.test.mjs
node --test server/*.test.mjs tools/release-check.test.mjs
node tools/rules-check.mjs origin/develop HEAD
GIT8_CDN_DIR=/path/to/pinned-umd DOT_QA_DIR=/path/to/output node tools/acceptance/v870-dot.mjs
```

Arayüz denemesi gerçek uygulama dosyalarını WebKit'te açar. API, konuşma ve mikrofon yanıtları yerel kontrollü örneklerdir. Telefon, iPad dikey/yatay ve masaüstü açık/koyu görünümleri; karşılama, görünüm geçişleri, konumlama, taslak koruma ve ses iptal yarışları kontrol edilir. Bu test gerçek cihazdaki mikrofon, hoparlör, Bluetooth yönlendirmesi veya canlı ücretli sağlayıcı doğrulaması yerine geçmez.

Birincil tarayıcı referansları: [Web Audio kullanıcı etkileşimi](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices), [Web Speech yaşam döngüsü](https://webaudio.github.io/web-speech-api/), [WebKit ses sonrası tanıma raporu](https://bugs.webkit.org/show_bug.cgi?id=321436). WebKit raporu olası bir platform sorununu gösterir; Gitmapp'teki her kesintinin aynı nedenle oluştuğunu kanıtlamaz.
