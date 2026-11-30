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
- Yapay zekâ anahtarı ortaktır: testte yapılan üretimler gerçek kredi harcar.
- Canlıya doğrudan bir değişiklik girerse **main → develop senkron** iş akışı onu test ortamına da taşır.

## Kurulum (bir kez)

1. hPanel › Alan adları › gitmapp.com › DNS: `dev`, `api-dev`, `app-dev` için A kaydı → `69.62.117.217`.
2. VPS'te: `curl -fsSL https://raw.githubusercontent.com/nikocan/gitmapsite/main/deploy/setup-dev.sh | sudo bash`
3. Durum: `gitmapp-ortam` · Kayıtlar: `tail -f /var/log/gitmapp-dev.log`
4. Önerilen: GitHub › Settings › General › Default branch → `develop` (yeni PR'lar önce teste gider).
