# Gitmapp 9 — OpenAI geçişi

> **v9.59.3 notu:** Metin seslendirme (`/api/ai/tts`, kişisel asistan `/audio` ve `/speak`) ve Saha ile kişisel asistanların canlı sesli görüşmesi artık Gemini ile çalışır (`server/gemini-speech.mjs`, `server/gemini-live.mjs`). Bu belgedeki OpenAI seslendirme bölümü geçmiş kaydı olarak duruyor; MP3/WAV paketleme ve FFmpeg koşulları aynen geçerli. Seslendirme için `GEMINI_API_KEY` gerekir; model `GEMINI_TTS_MODEL` ile değiştirilebilir.

Bu dal güncel 8.17.0 sürümüyle birleştirilmiştir. 8.16 oyun ve dağıtım akışı ile 8.17 sade sohbet geçmişi korunur. Oti adı, ortak asistan sohbeti, isteğe bağlı Stüdyo Akışı, proje verileri ve mevcut kredi bakiyeleri korunur.

## Hedef ve hesap sınırı

Yeni metin, kod, ses ve görsel üretimi doğrudan OpenAI API kullanır. Diğer model sağlayıcıları yedek olarak kullanılmaz. GitHub, Google Workspace, Canva ve Hostinger yönetim bağlantıları kendi iş araçları olarak kalır.

OpenAI API hesabı ChatGPT aboneliğinden ayrı ücretlendirilir. ChatGPT'nin özel ürün altyapısı, kişisel sohbet hafızası ve abonelik kotası bu uygulamaya otomatik taşınmaz. Gitmapp uygulama geçmişini, projeleri, görevleri ve izinleri kendi hesabında tutar.

Kişisel OpenAI hesabı açıkça seçilirse yalnız o hesabın anahtarı kullanılır. Platform ve kişisel hesap hataları başka bir hesaptan sessiz ücretlendirmeye yol açmaz. Yanlış hizmete ait anahtarlar ağ çağrısından önce reddedilir. Gerçek model kataloğunda bulunmayan kimlikler kullanılabilir gibi sunulmaz.

## Görsel üretimi

`server/openai-image.mjs` doğrudan Image API kullanır. GPT Image 2.6 Flare/Sunburst ve 2.5 Flare/Sunburst, hesaptaki gerçek `/models` yanıtıyla kesiştirilir. Model erişimi ayrıcalıklı çıktı biçimlerinin her hesapta açık olduğunu kanıtlamaz; sağlayıcı hatası açıklanır, başka hesaba geçilmez.

Referans görsel PNG/JPEG/WebP içeriğiyle doğrulanır ve çözümlenmiş 4 MB ile sınırlıdır. Base64 taşıması için yalnız görsel isteklerinde 6 MB JSON sınırı vardır. SVG betik, dış kaynak, alternatif namespace ve CSS kaçışları içeremez. Krediler, kullanım defteri ve özel görsel kaydı aynı veritabanı işleminde yazılır; hata halinde birlikte geri alınır.

Şeffaf arka plan PNG çıktısında kullanılır; SVG ile şeffaf raster arka plan birleşimi ağ çağrısından önce açıklayıcı hatayla durur. Yeni nginx kurulumları 6m gövde sınırı kullanır. Önceden kurulmuş dev/canlı proxy yapılandırmasında bu sınır ayrıca doğrulanmalıdır; Node sınırını büyütmek eski nginx dosyasını değiştirmez.

`generated_media` eklemeli tablo olarak kullanıcıya ait görsel baytlarını saklar. `GET /api/media/assets/:id` oturum ve sahiplik ister. Creator taslağı `assetId` saklar. Kullanıcı mevcut otomasyonuna gönderdiğinde yalnız ilgili kullanıcı, gönderi ve görsele bağlı, bir saatlik HTTPS indirme bağlantısı üretilir. Bu bağlantı hesap oturumu olarak kullanılamaz. Gönderi silinince veya görsel çıkarılınca erişim sona erer. Otomasyona teslim, sosyal platformda yayının doğrulandığı anlamına gelmez.

## Sesli görüşme ve mevcut metni seslendirme

[OpenAI kapanış takvimi](https://developers.openai.com/api/docs/deprecations.md) `tts-1`, `tts-1-hd`, `gpt-4o-mini-tts` ve 2025-03-20 ile 2025-12-15 tarihli iki mini TTS sürümü için **6 Ocak 2027** tarihini veriyor. [Seslendirme kılavuzu](https://developers.openai.com/api/docs/guides/text-to-speech.md) `gpt-realtime-2.1-mini` modelini Realtime API üzerinde öneriyor. Bu model `/v1/audio/speech` ile çalışmaz.

### Dosya üretimi

- Canlı görüşmenin WebRTC ve `gpt-realtime-2.1` akışı korunur. Dosya için sunucu [Realtime WebSocket](https://developers.openai.com/api/docs/guides/realtime-websocket.md) üzerinden yalnız [gpt-realtime-2.1-mini](https://developers.openai.com/api/docs/models/gpt-realtime-2.1-mini.md) ile bir yanıt ister. `TTS_MODEL` ve eski anahtarlar bu seçimi değiştiremez. Başka modele veya hesaba otomatik geçiş yapılmaz.
- [Olay sözleşmesi](https://developers.openai.com/api/docs/guides/realtime-conversations.md) uyarınca `session.update` sonrası ses ve biçim doğrulanır. `response.create` için araçlar kapalıdır. Mikrofon veya sohbet geçmişi gönderilmez. Verilen metin Türkçe anlatım talimatlarından ayrı tutulur. Model metni değiştirebilir. Gerçek kayıt üzerinden doğruluk denetlenir.
- Sesler `marin` (varsayılan), `cedar`, `alloy`, `ash`, `ballad`, `coral`, `echo`, `sage`, `shimmer` ve `verse`. Eski `nova` yerine `marin`, `onyx` yerine `cedar`, `fable` yerine `ballad` seçilir. Bunlar uygulama eşlemeleridir. İstekte ses yoksa `TTS_VOICE` okunur.
- Aynı yanıtın `response.output_audio.delta` olayları sırayla çözülür. `response.output_audio.done` ve başarılı `response.done` gelmeden dosya verilmez. 24 kHz, 16 bit, mono PCM bellekten 64 kbit/sn MP3'e dönüştürülür. Sunucu geçici ses dosyası yazmaz. Üretim ve kodlama birlikte 45 saniyeyle, ham ses 180 saniyeyle sınırlıdır. Bağlantı kapanırsa işlem durdurulur. O ana kadar yapılan API kullanımı ücretli olabilir.
- `/api/ai/tts` MP3 baytları döndürür. Kişisel asistanın `/audio` ve ses istenmişse `/speak` yanıtı Base64 ve `audio/mpeg` kullanır. Oynatma izni gerekiyorsa aynı ses ikinci dokunuşla çalınır. Üretilemeyen ses, `/speak` metnini engellemez. Önceki sınırlar korunur. Web okuyucu ilk 1.100 karakteri gönderir. Mobil uç en fazla 6.000 karakter kabul eder, ortak sunucu yalnız ilk 1.200 karakteri seslendirir. Ek ücretli parçalar otomatik başlatılmaz.

### Hesap ve kurulum

Gitmapp ve kişisel OpenAI API anahtarları ayrıdır. Web okuyucu oturumun seçimini izler. Bağımsız mobil uygulamada **+ → Metin seslendirme hesabı** tercihi cihaz ve asistan bazında saklanır. Başlangıç hesabı Gitmapp'tir. Kişisel hesap seçimi yetkili asistan sahibinin sunucudaki anahtarını kullanır. Canlı arama, kredi defteri ve kullanım sınırları ayrı kalır. Ses dosyası için ayrıca canlı görüşme kotası veya yeni Gitmapp kredisi alınmaz. OpenAI kullanım bedeli seçilen API hesabına aittir.

Yayın öncesinde CI ve sunucu ortamında güncel Node 22 ile yerleşik WebSocket yetkilendirme başlığını ve `ffmpeg` içindeki `libmp3lame` desteğini doğrula. Servis kullanıcısı için PATH ve OpenAI WebSocket erişimini kontrol et. Sağlık yanıtında `mp3` gerçek yerel kodlama denemesini, `tts` eski MP3 uyumluluğunu, `ttsWav` platform anahtarı ve WebSocket varlığını gösterir. Kodlayıcı yoksa yalnız `acceptWav: true` gönderen istemciler aynı PCM yanıtını WAV başlığı ve `audio/wav` ile alır. Diğer istemciler için MP3 şartı korunur ve kodlayıcı yoksa ücretli istek başlamaz. Kurulum düzeltildikten sonra servisi yeniden başlat. Sağlık bilgisi canlı model yetkisini kanıtlamaz.

```sh
node --input-type=module -e 'import {speechReady} from "./server/openai-speech.mjs"; if (!speechReady()) process.exit(1)'
node --test server/{openai-speech,openai-policy,failover,personal-agent-mobile-app,dot-audio-lifecycle,openai-realtime,openai-realtime-client,dot-voice-quota}.test.mjs
```

Ücretli doğrulama yalnız ayrı onaydan sonra yapılır. Kişisel veri içermeyen Türkçe metinde eksik veya fazla kelimeyi, soru tonunu, tutar ve tarih telaffuzunu dinle. iOS ve Android'de başlatma, durdurma, engellenen otomatik oynatma ve ikinci dokunuşu dene. Hesap kullanımını ve kredi defterini karşılaştır. Sorun çıkarsa dağıtımı durdur. 6 Ocak 2027 sonrasında eski Speech sürümüne dönmek seslendirmeyi geri getirmez.

## Doğrulama ve yayın

1. Yeni kaynak üzerinde sunucu testleri, yayın testleri ve gerçek tabanla kural kapısı çalıştırılır.
2. Mobil, iPad ve masaüstünde sohbet, model/hesap seçimi, taslak ve önizleme sürekliliği kontrol edilir.
3. GitHub'da aday commit'in CI sonucu doğrulanır; sonra `develop` ortamında servis kontrol edilir.
4. Geçerli OpenAI anahtarı, model erişimi ve kota; kısa metin, görsel, araç görevi ve izinli gerçek mikrofon ile ayrıca sınanır.
5. Normal yayın yolu `develop` → test → **Canlıya Yayınla** → `main` → VPS kontrolüdür.

Yerel sahte API/WebRTC yanıtları; protokol, iptal, hesap, ücret ve sahiplik davranışını doğrular. Gerçek OpenAI erişimini veya fiziksel iOS mikrofonunu kanıtlamaz. Tamamlanmamış canlı doğrulama, yerel test sonucu olarak gösterilmez. Geçici çalışma klasörü temizlenmeden önceki 9.0 denemelerinin sonuçları bu yeni adayın testi sayılmaz.

## Geri alma

Önceki doğrulanmış commit normal yayın yolu ile geri alınabilir. Kullanıcı verileri, eski anahtar kayıtları ve yeni eklemeli tablo silinmez. Önceki sürüm başka model sağlayıcılarını kullanabildiği için geri almada model politikası da gözden geçirilir.

## Resmî API kaynakları

- [OpenAI modelleri](https://developers.openai.com/api/docs/models)
- [Görsel oluşturma](https://developers.openai.com/api/reference/resources/images/methods/generate)
- [Görsel düzenleme](https://developers.openai.com/api/reference/resources/images/methods/edit)
- [Realtime WebRTC](https://developers.openai.com/api/docs/guides/realtime-webrtc)
- [ChatGPT ve API faturalandırması](https://help.openai.com/en/articles/9039756-billing-settings-in-chatgpt-vs-platform)

Bu belge uygulama ve yayın sözleşmesini tanımlar; tek başına yayın veya canlı upstream test kanıtı değildir.
