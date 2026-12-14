# Gitmapp Live — Aurora (8.8.1)

8.8.1, ses sağlayıcısı seçimini, ortak kota sayımını ve bağlantı yenilemesini düzeltir. Önceki açılış, hesap yalıtımı ve sesli geçmiş korumalarını içerir.

8.7.2, yenilemeden sonraki ilk açma isteğini, Gemini Live kullanıcı konuşmalarının kalıcı kaydını ve görüşme sırasında ekran bağlamının güvenli aktarılmasını düzeltir. Sağlayıcı kapanışı yedek sesli yanıtı da durdurur. 8.7.1 açılış düzeltmesini içerir.

8.7.1, canlıda sesli konuşma geçmişi yüklenirken oluşan açılış çökmesini giderir. Önceki sesli asistan mesajları da ortak Aurora simgesini kullanır; var olan kayıtlar korunur. Açılış denemeleri artık yalnız boş sohbeti değil, sunucudan dönen sesli/yazılı geçmişi de içerir.

## Kullanım

Üst çubuktaki veya yazı alanındaki ışık küresi Gitmapp Live penceresini açar. Yeni açılışta kısa bir karşılama duyulur; kullanıcının sesli yanıtı kapatma tercihi korunur. Başlat görüşmeyi başlatır, Duraklat mikrofonu ve konuşmayı kapatır, Devam et aynı hesaptaki görüşmeye yeni bir bağlantı açar, Bitir oturumu sonlandırır. Kısa duraklatma aynı bağlantı penceresinde ek hak tüketmez; hesap değişimi eski görüşmenin kimliğini taşımaz. Pencereyi kapatmak tüm ses kaynaklarını ve bekleyen ses isteklerini kapatır. Yazılı taslak, sesli görünüm ile sohbet arasında veya simgeye küçültülürken korunur.

Başlık sürüklenebilir; odaklanan başlıkta ok tuşlarıyla da taşınır. Konum görünür ekranın sınırlarında tutulur. Otomatik çalışma kipinde gerçek sayfa/sekme geçişi pencereyi üç boyutlu küçük simgeye dönüştürür. Yetki, hesap, yayın ve para işlemlerinin mevcut onayları değişmez.

Taşınabilir görüşme penceresi açıkken ana sayfa kullanılabilir. Geniş etkileşimli tuval açıldığında mevcut odak koruması sürer; tuval kapatılınca, simgeye küçültülünce veya asistan kapanınca ana çalışma alanı yeniden erişilebilir olur.

Üst çubuktaki ilk dokunuş hesap hazırlanırken gelirse açma isteği oturum hazır olana kadar bekler. Aynı düğmeye ikinci kez dokunmak bekleyen isteği iptal eder. İstek mevcut oturum girişine ve kimlik doğrulamasına bağlıdır; başka hesaba aktarılmaz. Hesaba göre asistanın yeniden oluşturulması ve veri yalıtımı korunur.

### Ses bağlantısı (v8.10.2 — yönetim panelinden)

Canlı panelde ses seçeneği yoktur. **Yönetim › Yapay zekâ › Sesli asistan** bölümünden ayarlanır ve tüm Dot ile yönetim asistanına uygulanır:

- **Ana ses modeli:** Gemini Live (varsayılan) veya ChatGPT Realtime.
- **Otomatik geçiş:** Açıkken ana model bağlanamazsa görüşme bir kez diğer modelle açılır. Ortak kota, oturum/yetki hatası veya mikrofon engeli geçiş başlatmaz.
- **Ses:** Kadın (Gemini Aoede · ChatGPT Marin) veya Erkek (Gemini Charon · ChatGPT Cedar). Metin okuma da aynı cinsiyette bulut sesiyle yapılır.
- **Model adları:** Boş bırakılırsa Gemini `gemini-4-live`, ChatGPT `gpt-realtime-2` ile başlar ve sırayla yedek modellere iner.
- **Bağlantıyı test et:** Anahtarın ve modelin erişilebilir olduğunu oturum açmadan ve kota harcamadan denetler.

Cihazın yerel (tarayıcı) sesi kullanılmaz; açılışta sesli selam yoktur, yalnız kısa uyanma tonu çalar. Gemini oturumu kurulumda reddederse gerçek kapanış kodu gösterilir; sistem önce sade kurulumla, sonra sıradaki Live modeliyle yeniden dener.

### Kota ve başarısız bağlantı ayrımı

Üyeler için varsayılan günlük sınır **40 sesli görüşme hakkıdır** ve yönetim panelinden değiştirilebilir; yönetici asistanı bu sınıra takılmaz. Gün UTC 00.00'da, Türkiye saatiyle **03.00'te** yenilenir. Eski sayaç yalnız toplam deneme içerdiği için önceki güncellemelerdeki başarısız denemeler geriye dönük güvenle ayrılamaz; eski kullanım kendiliğinden sıfırlanmaz.

Her açık Başlat eylemi bir `voiceSessionId`, her sağlayıcı hazırlığı ayrı bir `renewalId` taşır. İlk hazırlıkta atomik hak ayrılır; sunucu geçerli bir token veya SDP döndürürse hak kesinleşir. Sağlayıcı reddi, ağ/zaman aşımı veya bozuk yanıt bu hazırlığın hakkını geri bırakır. Başarılı token/SDP sonrasındaki tarayıcı WebSocket, mikrofon veya ses çıkış hatası için istemcinin bildirimine dayalı hak iadesi yapılmaz. Dolayısıyla yeni sayaç konuşulan dakika veya kesin işitilen ses ölçümü değildir.

Oturum ve deneme kayıtları hesaba bağlıdır. Sağlayıcı değişimi ve otomatik yenileme, görüşmenin aynı 30 dakikalık bağlantı penceresinde ikinci günlük hak kullanmaz. Bu pencere canlı sesi zamanlayıcıyla kapatmaz: sonraki pencerenin ilk sağlayıcı hazırlığı normal günlük sınırdan atomik yeni hak ayırır. Hak varsa görüşme otomatik sürer; yoksa gerçek kota uyarısıyla durur. Aynı denemenin eşzamanlı kopyaları tek sağlayıcı işlemini paylaşır; farklı içerikle aynı kimlik kullanımı reddedilir. Token/SDP 45 saniyelik bellek önbelleğinde kalır, veritabanına yazılmaz. Sunucu yeniden başladıktan sonra tamamlanmış denemeyi tekrar oynatmak yeni sağlayıcı işlemi üretmez.

Kötüye kullanım koruması hesap başına 60 saniyede en fazla sekiz yeni sağlayıcı hazırlığı, görüşmenin bağlantı penceresi başına en fazla sekiz denemedir. Hazırlık toplam 12 saniyeyle sınırlıdır. Sahipsiz rezervasyon 60 saniye sonunda yalnız kendi gününe ve denemesine bağlı olarak temizlenir; eski bir hata yeni bağlantının hakkını geri alamaz.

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

Gemini bağlantısı sağlayıcı tarafından kapatılırsa metinden üretilen yedek sesli yanıt da durdurulur. Kapanan oturumun geç olayı daha sonra başlatılan görüşmenin sesini durduramaz.

Gemini `GoAway` bildirimi geldiğinde mevcut model yanıtı, araç işlemi ve yerel ses kuyruğu bitişi beklenir. Bekleme sağlayıcının `timeLeft` süresinden 250 ms önce, en çok iki dakika içinde sonlandırılır; yinelenen bildirim süreyi uzatamaz. Bu nedenle sağlayıcı son tarihi zorladığında tamamen kesintisiz ses garantisi verilmez. Normal yenileme “süresi doldu” hatası olarak sunulmaz. `resumable:false` veya boş yeni anahtar önceki devam anahtarını siler. [Google oturum yönetimi](https://aistudio.google.com/docs/live-api/session-management).

Gerçek zamanlı akış ve çözülen bulut sesinde küre ölçülen ses seviyesine tepki verir. Yerleşik `speechSynthesis` ham ses dalgası sunmaz; bu yolda başlama ve sözcük olaylarıyla konuşma hareketi gösterilir. Tarayıcının mikrofon/ses izinleri aşılmaz. Engellenen ses için Sesi yeniden aç veya Başlat kullanılır.

Gemini kullanıcı metninde ara tanıma yalnız önizlemedir. Kesin parçalar ayrı bir tamponda birikir; `finished` işareti geldiğinde sabit bölüm kimliğiyle bir kez kaydedilir. Bu işareti göndermeyen akışlarda eldeki metin kapanışta kaydedilir; sunucunun 4.000 karakter sınırını aşan metin kayıpsız bölümlenir. Modelin `turnComplete` olayı kullanıcı metnini tamamlamaz, çünkü bu akışlar arasında sıralama garantisi yoktur. Panel kapanırken son kayıt sekiz saniyelik ayrı iptal sinyali kullanır. Oturumun hesap kimliği doğrulanır; hesap değişiminden sonra eski kayıt ve yanıtlar uygulanmaz.

Ekran bağlamı kuyruğu yalnız son ekranı tutar. `clientContent` aktif üretimi kesebildiğinden, model/araç/ses çalışırken bu güncelleme gönderilmez. Bağlantı kurulumu, sunucunun doğruladığı tur bitişi ve yerel sesin bitişi güvenli aktarım noktalarıdır; sonraki açık yazılı isteğe de eklenebilir. Sessiz bir aralıkta sayfa değiştirmek tek başına sunucunun boşta olduğunu kanıtlamadığı için bağlam aktarımı bir sonraki güvenli noktaya kalabilir. Referans: [Google Live API](https://ai.google.dev/api/live).

## Doğrulama

```sh
node --test server/dot-audio-lifecycle.test.mjs server/dot-live-lifecycle.test.mjs server/dot-live-panel.test.mjs server/dot-session.test.mjs server/gemini-live.test.mjs server/dot-aurora.test.mjs server/dot-voice-quota.test.mjs server/dot-voice-api.test.mjs
node --test server/*.test.mjs tools/release-check.test.mjs
node tools/rules-check.mjs origin/develop HEAD
GIT8_CDN_DIR=/path/to/pinned-umd DOT_QA_DIR=/path/to/output node tools/acceptance/v870-dot.mjs
```

Arayüz denemesi gerçek uygulama dosyalarını WebKit'te açar. API, konuşma ve mikrofon yanıtları yerel kontrollü örneklerdir. Telefon, iPad dikey/yatay ve masaüstü açık/koyu görünümleri; karşılama, görünüm geçişleri, konumlama, taslak koruma ve ses iptal yarışları kontrol edilir. Bu test gerçek cihazdaki mikrofon, hoparlör, Bluetooth yönlendirmesi veya canlı ücretli sağlayıcı doğrulaması yerine geçmez.

8.7.1 canlı denetiminde kayıtlı sesli geçmişle açılış, kapatıp açma, küçültüp büyütme ve sürükleme doğrulandı. Asistana yazılan Keşfet ve Ana sayfa komutları hedef sayfayı açtı ve Auto modda küçük simgeye geçti; yeni uygulama hatası oluşmadı. Canlı tarayıcıda mikrofon bulunmadığı için görüşme başlatma doğru hata durumuna geçti; gerçek ses alışverişi bu ortamda doğrulanamadı.

Birincil tarayıcı referansları: [Web Audio kullanıcı etkileşimi](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices), [Web Speech yaşam döngüsü](https://webaudio.github.io/web-speech-api/), [WebKit ses sonrası tanıma raporu](https://bugs.webkit.org/show_bug.cgi?id=321436). WebKit raporu olası bir platform sorununu gösterir; Gitmapp'teki her kesintinin aynı nedenle oluştuğunu kanıtlamaz.
