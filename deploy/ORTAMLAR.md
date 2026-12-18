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
- Yeni test kurulumuna canlı dosyadaki açık `GEMINI_API_KEY` veya `OPENROUTER_API_KEY` kopyalanırsa iki ortam aynı sağlayıcı kotasını kullanır; testteki başarılı istekler de gerçek API kullanımıdır. Ayrı bir test anahtarı kullanmak için test ortamının Yönetim → Yapay zekâ alanından kendi anahtarını tanımla.
- Canlıya doğrudan bir değişiklik girerse **main → develop senkron** iş akışı onu test ortamına da taşır.

## Kurulum (bir kez)

1. hPanel › Alan adları › gitmapp.com › DNS: `dev`, `api-dev`, `app-dev` için A kaydı → `69.62.117.217`.
2. VPS'te: `curl -fsSL https://raw.githubusercontent.com/nikocan/gitmapsite/main/deploy/setup-dev.sh | sudo bash`
3. Durum: `gitmapp-ortam` · Kayıtlar: `tail -f /var/log/gitmapp-dev.log`
4. Önerilen: GitHub › Settings › General › Default branch → `develop` (yeni PR'lar önce teste gider).

### Antigravity bağlantısı (Google Gemini + OpenRouter)

Yeni API kurulumunda `deploy/setup-api.sh` birincil motor için `GEMINI_API_KEY` ister; boş bırakıldığında sunucu açılır, yapay zekâ işlemleri Yönetim → Yapay zekâ üzerinden anahtar girilene kadar kullanılamaz. Anahtar gizli okunur, `/etc/gitmapp/api.env` dosyası `600` izniyle oluşturulur. Var olan dosya üzerine yazılmaz.

Metin, kod, ajan, canlı ses ve görsel üretimi **Antigravity · Neon Orkestra** üzerinden birincil **Google Gemini** (`GEMINI_API_KEY`), yedek olarak **OpenRouter** (`OPENROUTER_API_KEY`) kullanır. Dil modeli yönetimi ve sağlayıcı anahtarları yalnız yönetici panelindeki `#yapay-zeka` ekranından yönetilir; kullanıcı arayüzünde harici dil modeli seçici veya kişisel API formu bulunmaz.

Varsayılan canlı ses modeli `gemini-2.5-flash-native-audio-preview-12-2025`, seslendirme modeli `gemini-2.5-flash-preview-tts`, varsayılan ses `Aoede` olur. Görsel üretimi Gemini Image API üzerinden çalışır.

Yönetim → Yapay zekâ üzerinden anahtar/model değişikliği yeniden başlatmadan uygulanır. Ortam dosyasını elle değiştirdiğinde ilgili `gitmapp-api` veya `gitmapp-api-dev` servisini yeniden başlat. Yeni dosyalarda `NODE_ENV=production` bulunur; geliştirici test adresleri gerçek kurulumda etkinleşmez. Eski şifreli kayıtlar silinmez; model erişimi veya anahtar hatasında sistem açık hata döndürür.
