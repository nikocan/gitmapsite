# Spectrum keşif kabulü

6.46.0, Node 24.22.3, yerel Chromium; sabit React 18.3.1/ReactDOM/htm varlıkları ve v6280 yerel API örnekleri.

1440×1000, 768×1024, 390×844: Açık/Koyu ana sayfa; Keşfet, Şablonlar, Temalar, Beceriler, Efektler. Sayfa ve içerikte yatay taşma yok; tarayıcı pageerror yok.
Şablon araması ve detay açma/kapatma, uygulama/site/oyun değişiminde taslak, azaltılmış hareket, efekt araması ve üretim başlatmadan Stüdyo'ya istek aktarımı geçti.
288/288 sunucu testi geçti. Canlı servis, gerçek cihaz Safari ve performans kıyaslaması bu paketin kabulü değildir. Beceri sayfası API örneği boş katalog döndürür; gerçek katalog yönetimi bu testte sınanmadı.

Komut: `GIT8_CDN_DIR=<sabit varlıklar> GIT8_CHROMIUM=<Chromium> node tools/acceptance/spectrum-discovery.mjs`.
