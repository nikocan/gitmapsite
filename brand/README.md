# Gitmapp kurumsal simgeleri

G harfi ve yukarı uzanan bağlantı kolu Gitmapp’i temsil eder. Tek başına kullanılan logonun erişilebilir adı Gitmapp’tir. Aynı adı taşıyan metnin yanındaki dekoratif görseller boş alternatif metin kullanır.

- Menü, tanıtım sayfası ve tarayıcı sekmesi `app-icon.svg` kullanır. Yuvarlak yüzeylerde `mark.svg` kullanılır.
- Açık zeminde `lockup-light.svg`, koyu zeminde `lockup-dark.svg` kullanılır. Ürün turunun kendi SVG’sinde koyu zemin sürümü gömülüdür.
- `pwa/` klasöründe Apple için 180 px, diğer kurulumlar için 192 ve 512 px PNG dosyaları bulunur. Maskelenebilir simgelerin merkezinde güvenli boşluk bırakılır.
- Vektörler için `python3 tools/build_brand.py --svg-only` çalıştırılır. PNG dosyalarını da üretmek için Chrome veya Chromium kurulu ortamda aynı komut seçenek verilmeden çalıştırılır.
- `squirrel.svg` rehber Fındık için korunur. Gitmapp Live simgesi asistanın dinleme ve konuşma durumunu gösterir.
- `ecosystem.svg` contains the twelve interface symbols. GitHub account and repository actions keep their provider icon.

## Campaign film

*Small idea. Big appetite.* follows a maker adapting the Nova CRM template into a workspace for Acorn Studio. The 42-second English film uses localized captures from the working product and an original instrumental score. Open Keşfet and select **Tanıtım filmini izle**. The original campaign edition, including the bee and earlier brand artwork, is archived in `film/` with its caption track.

## Tasarım sistemi

Renk, yazı, boşluk, köşe token'ları ve bileşen stilleri `design-system/` klasöründedir (`tokens.json`, `tokens.css`, `components.css`). Ayrıntılar: `design-system/README.md`.
