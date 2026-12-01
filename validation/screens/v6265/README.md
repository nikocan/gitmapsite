# v6.26.5 arayüz doğrulaması

Kabul testi: `node tools/acceptance/v6265.mjs`.

Test; masaüstü 1440 px, iPad 834 px ve telefon 390 px üzerinde ajan modeli/sınır kaydı, saatli görev oluşturma ve düzenleme, duraklatma, hata ve yatay taşmayı denetler. Başarılı çalıştırmada ekran görüntüleri bu dizine yazılır.

1 Aralık 2026 çalışma ortamında tarayıcı doğrulaması tamamlanamadı: `/usr/bin/chromium` sarmalayıcısının başlattığı `/usr/lib/chromium/chromium` bulunamadı. Playwright tarayıcısı indirme isteği de HTTP 403 döndü. Bu nedenle burada başarılı ekran görüntüsü veya görsel onay kaydı yoktur. Betiğin sözdizimi doğrulandı; çalışan Chromium olan ortamda aşağıdaki komutla gerçek kontrol yapılmalıdır:

```bash
GIT8_CHROMIUM=/path/to/chromium node tools/acceptance/v6265.mjs
```

Sabit React/htm dosyaları önceden indirilmişse `GIT8_CDN_DIR` ile klasörleri verilebilir. Testler yerel API yanıtları kullanır; model çağrısı, gerçek görev veya yayın başlatmaz.
