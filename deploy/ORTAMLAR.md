# Gitmapp ortamları: Test → Canlı

| | Test (geliştirme) | Canlı |
|---|---|---|
| Dal | `develop` | `main` |
| Site | https://dev.gitmapp.com (şifreli, arama motorlarına kapalı) | https://gitmapp.com |
| API | https://api-dev.gitmapp.com | https://api.gitmapp.com |
| Uygulamalar | https://app-dev.gitmapp.com | https://app.gitmapp.com |
| Sunucu klasörü | `/var/www/gitmapp-dev` | `/var/www/gitmapp` |
| Veri | `/var/lib/gitmapp-dev` (canlının kopyası) | `/var/lib/gitmapp` |
| Servis | `gitmapp-api-dev` (8788) | `gitmapp-api` (8787) |
| Güncelleme | develop'a her push → 2 dk | yalnız **Canlıya Yayınla** → 5 dk |

## Günlük akış

1. **Geliştir:** Değişiklikler `develop` dalına gider (doğrudan veya PR ile). GitHub testleri otomatik çalıştırır.
2. **Dene:** 2 dakika içinde https://dev.gitmapp.com güncellenir. Sol altta “TEST ORTAMI” etiketi görünür.
3. **Yayınla:** GitHub › Actions › **Canlıya Yayınla** › Run workflow. Testler tekrar çalışır; geçerse `develop` canlıya taşınır, sürüm etiketi (ör. `v6.2.0`) ve sürüm notu oluşur. Canlı 5 dakika içinde güncellenir.
4. **Devam et:** Yayından sonra test ortamı aynı sürümle kaldığı yerden devam eder.

## Test ortamını canlıdan yeniden klonlamak

GitHub › Actions › **Test Ortamını Canlıdan Yenile** › kapsam seç:

- **kod ve veri:** develop canlı koda döner, veritabanı canlıdan kopyalanır.
- **sadece kod / sadece veri:** yalnız biri yenilenir.

develop'ta yayınlanmamış değişiklik varsa silinmez; `yedek/develop-<zaman>` dalına yedeklenir. Sunucuda elle: `sudo gitmapp-dev-reset`.

## Güvenlik kilitleri

- Test ortamı ayrı `SECRET` kullanır: canlıdaki şifreli Stripe ve e-posta anahtarları testte çözülemez, test ortamı gerçek ödeme alamaz.
- E-postalar gönderilmez, `/var/lib/gitmapp-dev/outbox` klasörüne dosya olarak yazılır. Kopyalanan bekleyen e-postalar iptal edilir.
- Stripe, SMTP, Resend, GitHub/Google/Canva giriş sırları test ayarlarına kopyalanmaz. Testte e-posta ve şifre ile giriş yapılır.
- Yeni test kurulumuna canlı dosyadaki açık `OPENAI_API_KEY` kopyalanırsa iki ortam aynı OpenAI projesini kullanır; testteki başarılı istekler de gerçek API kullanımıdır. Ayrı bir test projesi kullanmak için test ortamının Yönetim → Yapay zekâ alanından kendi anahtarını tanımla. Eski yönlendirici anahtarları ve ChatGPT plan OAuth ayarları yeni test dosyasına kopyalanmaz.
- Canlıya doğrudan bir değişiklik girerse **main → develop senkron** iş akışı onu test ortamına da taşır.

## Kurulum (bir kez)

1. hPanel › Alan adları › gitmapp.com › DNS: `dev`, `api-dev`, `app-dev` için A kaydı → `69.62.117.217`.
2. VPS'te: `curl -fsSL https://raw.githubusercontent.com/nikocan/gitmapsite/main/deploy/setup-dev.sh | sudo bash`
3. Durum: `gitmapp-ortam` · Kayıtlar: `tail -f /var/log/gitmapp-dev.log`
4. Önerilen: GitHub › Settings › General › Default branch → `develop` (yeni PR'lar önce teste gider).

### OpenAI bağlantısı

Yeni API kurulumunda `deploy/setup-api.sh` yalnız OpenAI API anahtarı ister; boş bırakıldığında sunucu açılır, yapay zekâ işlemleri bağlantı kurulana kadar kullanılamaz. ChatGPT aboneliği bu API hesabının ücretini karşılamaz. Anahtar gizli okunur, `/etc/gitmapp/api.env` dosyası `600` izniyle oluşturulur. Var olan dosya üzerine yazılmaz.

Metin, kod, ajan, ses ve görsel üretimi doğrudan `https://api.openai.com/v1` kullanır. `OPENAI_API_KEY` platform hesabını seçer; kullanıcının bağladığı OpenAI anahtarı yalnız kullanıcı o hesabı seçtiğinde kullanılır. Bir hesap hata verdiğinde diğer hesaba geçilmez. Hostinger yönetim anahtarı alan adı ve barındırma işlemleri içindir; OpenAI anahtarı alanına girilmez.

Metin için `AI_MODEL` ve `AI_MODELS` boş bırakıldığında sunucu hesabın gerçek `/models` kataloğundan desteklenen modeli seçer. Varsayılan canlı ses modeli `gpt-realtime-2.1`, seslendirme modeli `gpt-4o-mini-tts`, ses `nova` olur. Görsel listesi seçilen OpenAI hesabının kataloğundan alınır. Eski `TTS_BASE` farklı bir adrese ayarlıysa ses kapalı kalır; standart OpenAI adresine ayarla veya değişkeni kaldır.

**Seslendirme geçişi:** OpenAI, `gpt-4o-mini-tts`, `tts-1` ve `tts-1-hd` modellerini **6 Ocak 2027** tarihinde kapatıyor. Bu sürümün dosya/MP3 döndüren `/audio/speech` yolu o tarihe kadar mevcut sözleşmeyle çalışır. Önerilen `gpt-realtime-2.1-mini` aynı uç noktada desteklenmez; yalnız `TTS_MODEL` adını değiştirmek geçiş değildir. Realtime protokolüne ayrı geçişte ses dosyası yanıtı ve desteklenen ses seçimi de ele alınmalı; mevcut `nova` sesi Realtime'da bulunmaz. [Resmî TTS geçiş açıklaması](https://developers.openai.com/api/docs/guides/text-to-speech.md) ve [kapanış takvimi](https://developers.openai.com/api/docs/deprecations.md).

Yönetim → Yapay zekâ üzerinden anahtar/model değişikliği yeniden başlatmadan uygulanır. Ortam dosyasını elle değiştirdiğinde ilgili `gitmapp-api` veya `gitmapp-api-dev` servisini yeniden başlat. Yeni dosyalarda `NODE_ENV=production` bulunur; geliştirici test adresleri gerçek kurulumda etkinleşmez. Eski şifreli sağlayıcı kayıtları ve geçmiş veriler silinmez. Model erişimi, kota veya anahtar hatasında sistem açık hata döndürür; üretime yayınlamadan önce seçilen hesabı panelden doğrula.
