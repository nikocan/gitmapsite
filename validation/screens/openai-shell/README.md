# OpenAI çalışma alanı — arayüz kabulü

**15 Aralık 2026 · sürüm 9.0.0 · 8.16 oyun/dağıtım ve 8.17 sade sohbet arayüzüyle bütünleştirilmiş.**

`tools/acceptance/openai-shell.mjs` gerçek Chromium'da **32/32 ekran/durum kontrolünü** tamamladı. Dört ekran ölçüsü kullanıldı: 1440×1000, 834×1194, 390×844 ve 360×800. Her ölçüde başlangıç sohbeti, ortak metin/ses geçmişi, model seçimi, hesap, AI yönetimi, Kreatör, proje önizlemesi ve açık tema kontrol edildi.

Tüm 32 durumda yatay taşma, dış sayfada ikinci kaydırma ve yakalanmamış JavaScript hatası **0**. iPad ve telefonların toplam **24 dokunmatik durumunda** görünür düğme/bağlantı/seçici hedefleri en az **36 px**. Masaüstü fare görünümündeki küçük yardımcı kontroller raporda ayrıca tutulur; bunlar dokunmatik görünümdeki hedef ölçüsünün yerine sayılmaz.

## Doğrulanan davranışlar

- Ana sohbetin yazı alanı çok satırda büyür; model değişimi yazılmamış taslağı korur.
- Katalog dışı eski sağlayıcı test girdisi görünür model listesinden çıkarılır. Otomatik/Hızlı/Ayrıntılı seçenekleri sunucu kataloğundan gelir. ChatGPT aboneliği ile API faturalandırmasının ayrı olduğu metin doğrulanır.
- Final ses olayları ana sohbet geçmişine eklenir; aynı ses olayı iki kez gönderilince tek kayıt kalır. Yeni konuşmaya geçince eski konuşma köprüsü yazmayı reddeder.
- Masaüstünde gerçek Oti paneli açılır, aynı ses geçmişi görünür ve Oti'nin yazılı mesajı ortak `/api/ai/copilot` akışına gider. İkinci bir `/dot/chat` isteği oluşmaz.
- Normal sohbet veya ses metni sağ çalışma panelini kendiliğinden açmaz.
- Hiçbir adım kullanıcı istemeden mikrofon açmaz: her ekranda `microphoneRequests=0`.
- Kreatör yalnız OpenAI görsel uç noktasını kullanır. Örnek 100 krediden metin maliyeti 1 ve görsel maliyeti 2 düşünce hesap 97 gösterir; görselin işlem maliyeti hesap bakiyesi yerine yazılmaz.
- Kaydedilen görsel taslağı veri URL'si yerine `assetId` içerir. Taslağı tekrar açmak yetkili asset okuma sözleşmesini kullanır.
- Yeni video üretimi açıkça kullanılamaz olarak belirtilir; mevcut dosya yükleme ve kurgu yolu erişilebilir kalır. Yeni Higgsfield üretim isteği yapılmaz.
- Otomasyon açıklamasında görsel teslim bağlantısının bir saat geçerli olduğu belirtilir. Webhook teslimi sosyal platformda yayımlanmış olma kanıtı olarak sunulmaz.
- Önizlemede sayaç gerçek tıklama ile artırılır. Formun çalışma anındaki değeri iframe içinde `input`/`change` olaylarıyla test verisi olarak kurulur. Panel kapatılıp açıldığında aynı iframe belgesi, aynı form öğesi, sayaç ve form değeri korunur. **Bu kontrol sandbox iframe'e klavye enjeksiyonu veya gerçek cihaz klavyesi testi değildir.**

## Gerçek çalışan kısım ve örnek veriler

Bu kabul **gerçek uygulama HTML/CSS/JavaScript'ini gerçek Chromium ile** çalıştırır. React, ReactDOM ve htm'in projede sabitlenmiş dosyaları yerel kopyalarından yüklenir. API yanıtları `tools/acceptance/v6280-fixture.js` tarafından kontrollü örnek verilerle sağlanır. Kullanıcı kimliği, bakiye, GPT model listesi, üretilen görsel ve konuşma yanıtları test verisidir. Model listesinin bir canlı OpenAI hesabında kullanılabilir olduğu bu ekranlardan çıkarılamaz.

Ses metinleri final olay sözleşmesi üzerinden test edilir; gerçek mikrofon kaydı, OpenAI Realtime bağlantısı, ses kalitesi, canlı model üretimi, ücret tahsilatı, gerçek webhook gönderimi veya sosyal yayın yapılmaz. iPad ve telefon ölçüleri Chromium emülasyonudur; Safari/WebKit veya gerçek cihaz kabulü yerine geçmez. Sunucu/API ve Realtime protokol testlerinin sonuçları ana değişiklik incelemesinde ayrıca raporlanır.

## Yerel üretilen altı PNG

| Dosya | Gösterdiği durum |
| --- | --- |
| `chat-390.png` | Telefonda mevcut Oti sohbet başlangıcı ve composer |
| `conversation-1440.png` | Masaüstünde ortak metin/ses geçmişi; çalışma paneli kapalı |
| `models-1440.png` | Yalnız OpenAI modelleri ve doğru API ücret açıklaması |
| `light-390.png` | Telefonda açık tema |
| `creator-390.png` | Telefonda taslaktan geri yüklenmiş görsel sahnesi |
| `project-834.png` | iPad ölçüsünde mevcut proje önizlemesi ve sohbet |

Bu altı PNG testte oluşturulur; herkese açık kaynak deposuna eklenmez. `.gitignore` bu ekran görüntülerini dışarıda tutar. Kullanıcı teslimindeki görseller özel Kütüphane'de saklanır. `report.json` bütün 32 durumun ölçümlerini saklar; `screenshotSaved:false` olan satırlar için PNG oluşturulmaz. `acceptance.log` son başarılı 32 durumun çıktısıdır. `navigation.log`, 8.17 geçmiş menüsünün **6/6** sonucunu; `unit-tests.log`, son bütünleşik sunucu/yayın/kurulum testlerinin **819/819** özetini içerir. `studio-seven.log` ilk 9.0 Stüdyo regresyon kontrolünün kaydıdır; aynı Stüdyo testi son 819 testin içinde de başarıyla çalışmıştır.

Son bütünleşik çalışma `cc1f144e4ea2e8c754838d47922656afefed7f28` üzerinde yapıldı. Ardından yalnız aynı kaynak ağacına sahip 8.17 yayın commit'i birleştirildi ve bu metin/kanıt dosyaları güncellendi. Yeni sohbet menüsü 390, 768, 834, 1194, 1440 ve 320 px genişliklerde sınandı; 320 px kontrolü azaltılmış hareket tercihini kullandı. Uzun Stüdyo sohbetinin belge bağlantısı korunur; normal sohbet sonucu belge panelini otomatik açmaz. Bu son koşul ayrıca kaynakta incelendi; 800+ karakter için ayrı tarayıcı senaryosu olarak raporlanmaz.

36 durumluk genel arayüz denetimi, ayrı bir yerel API sunucusu ve geçici veritabanıyla çalıştırıldı; ayrıntıları `../openai-audit/README.md` ve `../openai-audit/report.json` içindedir. Böylece sunucuya bağlanan genel ekran denetimi ile deterministik uçtan uca arayüz akışı birbirine karıştırılmaz.

## Yeniden çalıştırma

```sh
GIT8_CHROMIUM=/tmp/chromium GIT8_CDN_DIR=/tmp/gitmapp-cdn node tools/acceptance/openai-shell.mjs
node --test server/openai-workspace.test.mjs server/dot-spatial.test.mjs tools/acceptance/v6932-conversation-tools.test.mjs
GIT8_CHROMIUM=/tmp/chromium GIT8_CDN_DIR=/tmp/gitmapp-cdn node --test server/studio-seven.test.mjs
```

Chromium yolu ve sabitlenmiş CDN dosyalarının dizini ortama göre değiştirilir. Test bir canlı API anahtarı istemez.
