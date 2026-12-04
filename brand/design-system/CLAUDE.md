# Tasarım kuralları (Gitmapp tasarım sistemi)

Kök `CLAUDE.md` önce gelir; bu dosya arayüze özel ayrıntıdır. Canlı marka kitabı: README.md'deki bağlantı.

## Kaynak
- `tokens.json` tek kaynaktır; `tokens.css` ondan üretilir ve `index.html` bunu her stilden önce yükler. Yeni renk, boşluk ya da köşe önce `tokens.json`'a eklenir (kullanım notuyla), sonra `tokens.css` yeniden üretilir.
- Stil içinde ham renk kodu yerine değişken: `#e4ff3d` → `var(--acc)`, `#a3e635` → `var(--acc2)`, `#f4f4ef` → `var(--txt)`, `#767671`/`#858580` → `var(--label3)`. `tools/rules-check.mjs` yeni eklenen satırlarda bunu denetler.
- Bileşen sınıfları uygulamadakiyle aynıdır (`.btn`, `.btn.g`, `.getbtn`, `.chip`, `.pill`, `.seg`, `.in`, `.card`, `.tag`, `.grade`, `.nav`, `.tab`, `.st`, `.toast`); yeni bileşen önce bunlardan biriyle karşılanmaya çalışılır.

## Kurallar
- **Nötr çalışma alanı ve tek limon.** Kullanıcının 1 Aralık 2026 son talebiyle kabuk nötr kömür grisi zemin ve opak paneller kullanır. Geniş ekranda gezinme ve içerik ayrı sütunlardır. Çalışma alanı dekoratif kart, tablo ve bölüm çizgileriyle parçalanmaz; ayrım boşluk ve yüzey tonlarıyladır. Citrus (`--acc`) yalnız marka, bağlantı, odak halkası, eyebrow ve gerçek vurgu. Düğmeler görünümün `--ink`/`--on-ink`, `--fill1` veya ChatGPT referanslı eylemlerde `--workspace-action` tokenlarını kullanır. Limon zeminde metin her zaman `--on-acc`.
- **Işık süzmeli marka ve ambient (v6.35, 4 Aralık 2026).** Marka ikonu siyah/antrasit zemin + açık sincap; `ambient-*`, `brand-paper`, `beam-light` token'ları. Ambient yalnız açılış/boş ekran ve durum ışığıdır; panel opak kalır. Çalışırken sıcak (kırmızı), bitince mavi/yeşil.
- **Koyu başlangıç; Sistem/Açık/Koyu seçimi.** Yeni başlangıç Koyu'dur. v2'de kaydedilmiş üç açık tercih korunur; eski işaretsiz varsayılan kayıt Koyu'ya geçer. `workspaceAppearanceVersion=3`; anahtarlar `gms_workspaceAppearance` ve `gms_workspaceAppearanceVersion`. Sistem seçiliyken cihazın değişimi izlenir. İlk boyamadan önce uygulanır.
- **Tema kapsamı.** Sohbet, tasarım araçları, yönetim ve `document.body` içine portal olarak açılan menü/pencereler ortak tokenları kullanır. Üretilen uygulama iframe'i, sektör/mobil örnekleri ve tasarım içeriği kendi temasını korur; kabuk tercihi bunlara zorla uygulanmaz. Yüzeyler `bg` → `bg2` → `card` → `fill1` → `fill2` → `fill3` sırasıyla yükselir.
- **Tuval önceliği.** Düzenleme görünümünde tek çalışma başlığı, kısa bağlamsal araç satırı ve kompakt mesaj kutusu kullanılır. Sohbet/özellikler ihtiyaç olduğunda açılır; aynı araçlar üst üste satırlarda tekrarlanmaz. Panel açma ve sekme değişimi iframe'i yeniden oluşturarak form, kaydırma, seçim veya taslağı sıfırlamamalıdır. Tablet ve telefonda araçların kapladığı alan ayrıca ölçülür. Geniş ekranda proje geçmişi sol sütunda, tek mesaj kutusu iki sütunun altında yer alır. Sonuç oluşması ana sohbeti otomatik bölmez.
- **Yazı.** Arayüz: sistem yazı tipi/Inter; marka ve başlık: Inter 800; asistan yanıtı: sohbet ve geliştirici çalışma alanında sistem yazı tipi (kullanıcının ChatGPT/Codex yerleşimi talebi), diğer bağımsız yüzeylerde Source Serif 4; kod: JetBrains Mono.
- **Hareket.** 150 ms solma, 200 ms panel, çalışan adım nabzı; v6.35'ten itibaren ayrıca yavaş ambient kayması, yörüngeli etkinlik ikonu ve tamamlanma ışığı (yalnız `catalog/ambient-motion.css`); `cubic-bezier(.2,.8,.2,1)`; `prefers-reduced-motion`'da kapalı.
- **Erişilebilirlik.** Metin ≥ 4.5:1 (24 px üstü ≥ 3:1); her düğme/alan adlı; dokunmatik hedef ≥ 36 px; telefonda yatay taşma yok; renk tek başına anlam taşımaz.
- **Gezinme.** Bir bölüm tek adla anılır (ör. "Keşfet"); aynı sayfada iki sekme satırı olmaz.

## Doğrulama
- Görünüm mantığı: `node --test tools/acceptance/v6278-appearance.test.mjs`. Hedefli tarayıcı kontrolü Sistem/Açık/Koyu, eski tercih geçişi, portal pencere kontrastı ve 1194 × 702 iPad tuval alanını kapsar; çalıştırma sonuçları ayrıca kaydedilir.
- Arayüz değişikliğinden sonra `node tools/ui-audit.mjs` çalıştır: etiketsiz alan, adsız düğme, küçük hedef, taşma ve sayfa hatası raporlanır; bulgular Core agent'a gönderilebilir.
- Görünümü değiştirmeyen düzenlemelerde (ör. değişkene taşıma) önce/sonra ekran görüntüsü piksel farkı 0 olmalı.
- **Sekmeler ve gezinme (v6.38.1).** Bölüm/katalog sekmeleri yalnız yazıdır; ikon yok (ikon yalnız yazısız araç düğmesinde, adıyla). Etkin sekme dolgulu hap olur; alt çizgi veya sarı ışık yok.
