# Gitmapp tasarım sistemi

Uygulamanın `index.html` stillerinden (v5.0 "Apple dengesi" katmanı ve sonrası) ve `brand/` klasöründen çıkarıldı. Canlı marka kitabı, bileşen önizlemeleri ve logolar: https://claude.ai/artifact/PRMT9tBdybzdXAhsP68iAZ

- `tokens.json` — renk (koyu tema), yazı, boşluk, köşe ve gölge token'ları; her birinin kullanım notu var.
- `tokens.css` — aynı token'lar CSS değişkeni olarak (`--bg`, `--acc`, `--font-ui` …). Elle düzenleme; `tokens.json` değişince yeniden üret.
- `components.css` — uygulamadaki sınıf adlarıyla bileşenler: `.btn`, `.btn.g`, `.getbtn`, `.ib`, `.chip`, `.pill`, `.seg`, `.in`, `.bar`, `.card`, `.tag`, `.grade`, `.side`/`.nav`, `.tab`, `.st`, `.toast`, `.status`, `.mu`/`.ma-t`, `.empty`.

Ana kurallar: arayüz nötr gri, Citrus (`--acc` #e4ff3d) yalnız marka, bağlantı, odak halkası ve gerçek vurgu içindir; butonlar beyaz (`--ink`) ya da gri (`--fill1`). Uygulama yalnız koyu temadır. Hareket üç tanedir (150 ms solma, 200 ms panel, çalışan adım nabzı) ve `prefers-reduced-motion`'a uyar.
