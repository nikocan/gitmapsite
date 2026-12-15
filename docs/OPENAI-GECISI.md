# Gitmapp 9 — OpenAI geçişi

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

Ana sesli görüşme OpenAI Realtime 2.1 kullanır. Mevcut bir metni ses dosyası olarak okuyan `/api/ai/tts` ve mobil seslendirme yanıtları ise ayrı `/v1/audio/speech` sözleşmesini, MP3 çıktısını ve seçilmiş hesabın anahtarını korur.

OpenAI'nin [resmî kapanış takvimine](https://developers.openai.com/api/docs/deprecations.md) göre `gpt-4o-mini-tts`, `tts-1` ve `tts-1-hd` **6 Ocak 2027** tarihinde kapanır. Bu sürümün metin seslendirme yolu o tarihe kadar desteklenen Speech modeliyle çalışır; sonrasında kullanılabilmesi için ayrı protokol geçişi gerekir. [Resmî TTS kılavuzu](https://developers.openai.com/api/docs/guides/text-to-speech.md), önerilen `gpt-realtime-2.1-mini` modelinin `/v1/audio/speech` üzerinde desteklenmediğini açıkça belirtir. Model adını tek başına değiştirmek geçerli bir geçiş değildir. Realtime geçişinde dosya yanıtı ve ses seçimi de ele alınmalıdır; mevcut `nova` sesi Realtime'da yoktur.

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
