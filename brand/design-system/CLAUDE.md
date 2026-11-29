# Tasarım kuralları (Gitmapp tasarım sistemi)

Kök `CLAUDE.md` önce gelir; bu dosya arayüze özel ayrıntıdır. Canlı marka kitabı: README.md'deki bağlantı.

## Kaynak
- `tokens.json` tek kaynaktır; `tokens.css` ondan üretilir ve `index.html` bunu her stilden önce yükler. Yeni renk, boşluk ya da köşe önce `tokens.json`'a eklenir (kullanım notuyla), sonra `tokens.css` yeniden üretilir.
- Stil içinde ham renk kodu yerine değişken: `#e4ff3d` → `var(--acc)`, `#a3e635` → `var(--acc2)`, `#f4f4ef` → `var(--txt)`, `#767671`/`#858580` → `var(--label3)`. `tools/rules-check.mjs` yeni eklenen satırlarda bunu denetler.
- Bileşen sınıfları uygulamadakiyle aynıdır (`.btn`, `.btn.g`, `.getbtn`, `.chip`, `.pill`, `.seg`, `.in`, `.card`, `.tag`, `.grade`, `.nav`, `.tab`, `.st`, `.toast`); yeni bileşen önce bunlardan biriyle karşılanmaya çalışılır.

## Kurallar
- **Nötr arayüz, tek limon.** Citrus (`--acc`) yalnız marka, bağlantı, odak halkası, eyebrow ve gerçek vurgu. Birincil düğme beyaz (`--ink` üstünde `--on-ink`), ikincil gri (`--fill1`). Limon zeminde metin her zaman `--on-acc`.
- **Ana çalışma alanında koyu tema.** Bağımsız sektör ve mobil tasarım seçkileri ile örnek uygulamalar kendi renk değişkenleriyle açık tema gösterebilir. Yüzeyler `bg` → `bg2` → `card` → `fill1` → `fill2` → `fill3` sırasıyla yükselir.
- **Yazı.** Arayüz: sistem yazı tipi/Inter; marka ve başlık: Inter 800; asistan yanıtı: Source Serif 4; kod: JetBrains Mono.
- **Hareket.** Yalnız 150 ms solma, 200 ms panel, çalışan adım nabzı; `cubic-bezier(.2,.8,.2,1)`; `prefers-reduced-motion`'da kapalı.
- **Erişilebilirlik.** Metin ≥ 4.5:1 (24 px üstü ≥ 3:1); her düğme/alan adlı; dokunmatik hedef ≥ 36 px; telefonda yatay taşma yok; renk tek başına anlam taşımaz.
- **Gezinme.** Bir bölüm tek adla anılır (ör. "Keşfet"); aynı sayfada iki sekme satırı olmaz.

## Doğrulama
- Arayüz değişikliğinden sonra `node tools/ui-audit.mjs` çalıştır: etiketsiz alan, adsız düğme, küçük hedef, taşma ve sayfa hatası raporlanır; bulgular Core agent'a gönderilebilir.
- Görünümü değiştirmeyen düzenlemelerde (ör. değişkene taşıma) önce/sonra ekran görüntüsü piksel farkı 0 olmalı.
