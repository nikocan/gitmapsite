# AGENTS.md

Bu depoda çalışan her ajan (Claude Code, Gitmapp Kod Ajanı, diğerleri) önce `CLAUDE.md`'deki **Gitmapp Anayasası**'nı uygular: amaç, temel işlemler, değerlendirme kapısı, ürün, tasarım ve mühendislik ilkeleri. Ayrıntılar `server/CLAUDE.md` ve `brand/design-system/CLAUDE.md` dosyalarındadır.

Kısaca:
1. Değişiklik amaca hizmet etmiyorsa yapma; ilkelerle çelişiyorsa yeniden düzenle; kural yanlışsa kuralı aynı PR'da gerekçesiyle güncelle.
2. PR açıklamasında `## Kural değerlendirmesi` bölümü olsun.
3. `node tools/rules-check.mjs` ve `node --test server/*.test.mjs` geçmeden birleştirme yok.
