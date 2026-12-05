# Gitmapp tasarım sistemi

Uygulamanın `index.html` stillerinden (v5.0 "Apple dengesi" katmanı ve sonrası) ve `brand/` klasöründen çıkarıldı. Canlı marka kitabı, bileşen önizlemeleri ve logolar: https://claude.ai/artifact/PRMT9tBdybzdXAhsP68iAZ

- `tokens.json` — renk (açık ve koyu görünüm), yazı, boşluk, köşe ve gölge token'ları; her birinin kullanım notu var.
- `tokens.css` — aynı token'lar CSS değişkeni olarak (`--bg`, `--acc`, `--font-ui` …). Elle düzenleme; `tokens.json` değişince yeniden üret.
- `components.css` — uygulamadaki sınıf adlarıyla bileşenler: `.btn`, `.btn.g`, `.getbtn`, `.ib`, `.chip`, `.pill`, `.seg`, `.in`, `.bar`, `.card`, `.tag`, `.grade`, `.side`/`.nav`, `.tab`, `.st`, `.toast`, `.status`, `.mu`/`.ma-t`, `.empty`.

Bu dosyalar mevcut kabuğun değiştirilebilir varsayılanlarını sunar. Renk, düğme biçimi, köşe, çerçeve, kart, gölge veya ikon zemini anayasa kuralı değildir. Güncel açık kullanıcı tasarım isteği, kapsamlı proje tercihi, seçilen şablon ve varsayılan görünüm sırası uygulanır. Ortak değerler tokenlarda tutulur; tokenın ve bileşenin görünümü değiştirilebilir. İkon görsel simgedir; işlem yapıyorsa erişilebilir kontrol içinde bulunması görünür düğme kutusu gerektirmez. Güvenlik, yetki, erişilebilirlik ve yayın koşulları aynen korunur.

**Kapsam:** bu sistem Gitmapp kabuğuna aittir. Üretilen uygulama, web sitesi ve oyun kendi tasarımını kullanır. Şablon başlangıç yapısı, tema görünüm, element bileşen ve beceri ajanın yöntemidir. Kabuktaki `.btn`/`.card` sınıflarını üretilen projeye veya her yeni bileşene zorla ekleme.

**Kayıt:** bir görsel isteği uygulamak onu kalıcılaştırmaz. Yalnız açık kayıt isteğiyle, adı ve kapsamıyla düzenlenebilir tercih oluşturulur. [Tasarım rehberi](CLAUDE.md) ve [tercih geçmişi](../../docs/TASARIM-KARARLARI.md) bu ayrımı açıklar.

## Çalışma alanı görünümü

`catalog/workspace-appearance.js`, ilk boyamadan önce görünümü çözer. Şu anki varsayılan **Koyu**'dur; **Sistem / Açık / Koyu** seçimi kullanıcıya aittir. Sistem seçiliyken `prefers-color-scheme` değişimleri izlenir. `workspaceAppearanceVersion=3` geçişi v2/v3'te açıkça seçilmiş tercihi korur; eski işaretsiz başlangıç kaydı Koyu olur. Saklama anahtarları `gms_workspaceAppearance` ve `gms_workspaceAppearanceVersion` olur. Bu varsayılan bir uygulama tercihidir, değiştirilemez tasarım kuralı değildir.

`catalog/appearance-overlays.css`, ortak kabuğun dışına portal olarak açılan pencere ve menülere aynı tema tokenlarını uygular. Renk değerleri burada tekrar tanımlanmaz; `tokens.json` kaynak olarak kalır. Önizleme iframe'i ve üretilen tasarımın kendi renkleri kabuk görünümüyle değiştirilmez.

`catalog/claude-code-shell.css` (v6.40.0), Claude Code tarzı kabuk katmanıdır ve en son yüklenir: sıcak antrasit/krem palet (`clean-*` tokenları), kil vurgusu (`--clay`), istem kutusunun altındaki Ortam · Proje · Dal · Model/Efor · Çalışma modu çubuğu (`.ccf`) ve çalışma/tasarım araçlarında ikonla birlikte görünen adlar. Dar alanda ad ikonun altına geçer; çok dar alanda yalnız ikon ve erişilebilir ad kalır. Doğrulama: `tools/acceptance/v6400-claude-shell.mjs`.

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
