# Gitmapp tasarım sistemi

Uygulamanın `index.html` stillerinden (v5.0 "Apple dengesi" katmanı ve sonrası) ve `brand/` klasöründen çıkarıldı. Canlı marka kitabı, bileşen önizlemeleri ve logolar: https://claude.ai/artifact/PRMT9tBdybzdXAhsP68iAZ

- `tokens.json` — renk (açık ve koyu görünüm), yazı, boşluk, köşe ve gölge token'ları; her birinin kullanım notu var.
- `tokens.css` — aynı token'lar CSS değişkeni olarak (`--bg`, `--acc`, `--font-ui` …). Elle düzenleme; `tokens.json` değişince yeniden üret.
- `components.css` — uygulamadaki sınıf adlarıyla bileşenler: `.btn`, `.btn.g`, `.getbtn`, `.ib`, `.chip`, `.pill`, `.seg`, `.in`, `.bar`, `.card`, `.tag`, `.grade`, `.side`/`.nav`, `.tab`, `.st`, `.toast`, `.status`, `.mu`/`.ma-t`, `.empty`.

Ana kurallar: arayüz nötr yüzeylerden oluşur. Kullanıcının 1 Aralık 2026 talebiyle varsayılan **Sistem**, cihazın açık/koyu görünümünü izler; hesap menüsündeki **Sistem / Açık / Koyu** seçimi kullanıcıya aittir. Elle seçilen görünüm cihaz değişiminden etkilenmez. Citrus (`--acc` #e4ff3d) marka vurgusudur. Metin ve eylemler görünümün kontrast tokenlarını (`--txt`, `--workspace-action`) kullanır. Hareket üç tanedir (150 ms solma, 200 ms panel, çalışan adım nabzı) ve `prefers-reduced-motion`'a uyar.

## Çalışma alanı görünümü (v6.27.8)

`catalog/workspace-appearance.js`, ilk boyamadan önce görünümü çözer ve Sistem seçiliyken `prefers-color-scheme` değişimlerini izler. `workspaceAppearanceVersion=2` geçişi, önceki sürümün kendiliğinden kaydettiği işaretsiz açık tercihi Sistem'e çevirir; koyu tercihi korur. Saklama anahtarları `gms_workspaceAppearance` ve `gms_workspaceAppearanceVersion` olur. Geçişten sonra yapılan elle seçimler korunur.

`catalog/appearance-overlays.css`, ortak kabuğun dışına portal olarak açılan pencere ve menülere aynı tema tokenlarını uygular. Renk değerleri burada tekrar tanımlanmaz; `tokens.json` kaynak olarak kalır. Önizleme iframe'i ve üretilen tasarımın kendi renkleri kabuk görünümüyle değiştirilmez.

`catalog/canvas-workspace.css`, düzenlemede tuvali önceliklendirir: kısa çalışma/araç başlıkları, kompakt tek mesaj kutusu ve gerektiğinde açılan sohbet/özellik alanı. Bu geçişler mevcut iframe'i, form değerlerini, kaydırmayı ve taslağı korumalıdır.

Mantık kontrolü: `node --test tools/acceptance/v6278-appearance.test.mjs`. Sistem/Açık/Koyu menüleri, portal pencere kontrastı, 1194 × 702 iPad alanı ve 390 × 700 telefon düzeni tarayıcıda incelendi; eski kayıt ve cihaz tema olayı mantık testinde doğrulandı. [6.27.8 doğrulama raporu](../../validation/ui-6.27.8/README.md) ölçümleri ve fiziksel iOS klavye testi sınırını kaydeder.

## Stüdyo kalite kontrolleri

Stüdyo önizlemesi düz sRGB yüzeylerde normal metin için 4,5:1 ve büyük metin için 3:1 kontrast eşiğini kullanır. Tema veya önizleme boyutu değiştiğinde rapor yenilenir. Fotoğraf ve degrade üzerindeki metinler görsel inceleme gerektirir. [WCAG 2.2 kontrast ölçütü](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)

Playwright ve Chromium bulunan bir ortamda, depo kökünden şu kontroller çalıştırılabilir.

```sh
python tools/acceptance/preview_quality.py
python tools/acceptance/catalog_consistency.py
```

İlk kontrol kontrast uyarılarını, tema ve boyut geçişlerini sınar. İkinci kontrol katalogdaki dört şablonun açık ve koyu görünümünü, Stüdyo’ya aktarımını ve Mola Seans randevu kaydının yeniden açılmasını sınar.
