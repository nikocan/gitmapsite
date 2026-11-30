# Gitmapp tasarım sistemi

Uygulamanın `index.html` stillerinden (v5.0 "Apple dengesi" katmanı ve sonrası) ve `brand/` klasöründen çıkarıldı. Canlı marka kitabı, bileşen önizlemeleri ve logolar: https://claude.ai/artifact/PRMT9tBdybzdXAhsP68iAZ

- `tokens.json` — renk (koyu tema), yazı, boşluk, köşe ve gölge token'ları; her birinin kullanım notu var.
- `tokens.css` — aynı token'lar CSS değişkeni olarak (`--bg`, `--acc`, `--font-ui` …). Elle düzenleme; `tokens.json` değişince yeniden üret.
- `components.css` — uygulamadaki sınıf adlarıyla bileşenler: `.btn`, `.btn.g`, `.getbtn`, `.ib`, `.chip`, `.pill`, `.seg`, `.in`, `.bar`, `.card`, `.tag`, `.grade`, `.side`/`.nav`, `.tab`, `.st`, `.toast`, `.status`, `.mu`/`.ma-t`, `.empty`.

Ana kurallar: arayüz nötr gri, Citrus (`--acc` #e4ff3d) yalnız marka, bağlantı, odak halkası ve gerçek vurgu içindir; butonlar beyaz (`--ink`) ya da gri (`--fill1`). Uygulama yalnız koyu temadır. Hareket üç tanedir (150 ms solma, 200 ms panel, çalışan adım nabzı) ve `prefers-reduced-motion`'a uyar.

## Stüdyo kalite kontrolleri

Stüdyo önizlemesi düz sRGB yüzeylerde normal metin için 4,5:1 ve büyük metin için 3:1 kontrast eşiğini kullanır. Tema veya önizleme boyutu değiştiğinde rapor yenilenir. Fotoğraf ve degrade üzerindeki metinler görsel inceleme gerektirir. [WCAG 2.2 kontrast ölçütü](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)

Playwright ve Chromium bulunan bir ortamda, depo kökünden şu kontroller çalıştırılabilir.

```sh
python tools/acceptance/preview_quality.py
python tools/acceptance/catalog_consistency.py
```

İlk kontrol kontrast uyarılarını, tema ve boyut geçişlerini sınar. İkinci kontrol katalogdaki dört şablonun açık ve koyu görünümünü, Stüdyo’ya aktarımını ve Mola Seans randevu kaydının yeniden açılmasını sınar.
