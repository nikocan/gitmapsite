# DESIGN.md — Gitmapp kabuğu

Bu dosya, ajanların Gitmapp kabuğunun (Sohbet, Stüdyo, Kod Ajanı, paneller, yönetim ekranları) bugünkü görünümünü tek yerden okuması içindir. Biçim, Google Stitch'in başlattığı DESIGN.md geleneğini izler.

**Bu dosya bir stil kilidi değildir.** Kök `CLAUDE.md` önceliği geçerlidir: kullanıcının güncel açık tasarım isteği → kapsamı belirtilmiş proje tercihi → seçilen şablon → bu dosyadaki varsayılan görünüm. Değerlerin kaynağı `spectrum/tokens.css` dosyasıdır; burada yalnız özetlenir. Token değişince bu özet aynı PR'da güncellenir.

**Kapsam:** yalnız Gitmapp kabuğu. Üretilen uygulama, web sitesi ve oyun kendi tasarım kapsamındadır; bu renkler ve sınıflar önizlemeye aktarılmaz. Üretilen projeler için ortak kalite kuralı aşağıdaki "Özgünlük" bölümündedir.

## 1. Görsel tema ve atmosfer
Sakin kömür (koyu) ve kâğıt (açık) yüzeyler. Vurgu renkleri yalnız bağlantıyı, odağı ve durumu gösterir; birincil eylemler nötr kalır. Antigravity tarzı sade yüzey: ince çizgi + hafif ton, düğme gibi görünen kutu hissi yok. Hareket, sayfayı canlı hissettirecek kadar kısadır; dikkat dağıtmaz.

## 2. Renk rolleri

| Rol | Token | Koyu | Açık |
| --- | --- | --- | --- |
| Zemin | `--spectrum-bg` | `#111110` | `#fafbfc` |
| Panel | `--spectrum-panel` | `#181816` | `#ffffff` |
| Metin | `--spectrum-text` | `#f2f1ed` | `#20252c` |
| İkincil metin | `--spectrum-muted` | `#a6a298` | `#586372` |
| Çizgi | `--spectrum-line` | `rgba(255,252,240,.10)` | `#d9dfe6` |
| Vurgu / odak | `--spectrum-accent`, `--spectrum-focus` | `#e09145` | `#3c5f8c` |
| Birincil eylem | `--spectrum-button-primary` | `#f2f1ed` | `#20252c` |
| Sade yüzey | `--ag-surface`, `--ag-surface-strong` | metnin %4 / %7 tonu | aynı |
| İnce çizgi | `--ag-hairline` | metnin %10 tonu | aynı |

Durum renkleri: plan ve çalışıyor `--spectrum-state-running`, bekliyor `--spectrum-state-waiting`, bitti `--spectrum-state-done`, hata `--spectrum-state-failed`, durdu `--spectrum-state-stopped`. Anlam yalnız renkle verilmez; nokta veya kısa etiket eşlik eder.

## 3. Tipografi
- Gövde: `Inter, system-ui, sans-serif`, 14 px. Kod ve günlük: `ui-monospace, SFMono-Regular, Menlo, monospace`.
- Hiyerarşi boyut ve ağırlıkla kurulur; italik ve serif-sans karışımı kullanılmaz.
- Ekran başına tek belirgin başlık; bölüm başlıkları gövdeden açıkça ayrışır.

## 4. Biçim, boşluk, derinlik
- Köşe: kart ve panel `--spectrum-radius` (16 px), kontrol `--spectrum-control-radius` (12 px), sade yüzey `--ag-radius` (12 px), hap `--spectrum-pill-radius`.
- Boşluk 4 px tabanlıdır; yoğun listelerde 8, bölümlerde 16-24 px.
- Derinlik ince çizgi ve ton farkıyla verilir. Gölge yalnız açılır pencere ve kapsül gibi yüzen öğelerde (`--spectrum-shadow`, `--gm-capsule-shadow`).

## 5. Bileşen ilkeleri
- **Prompt kutusu:** içerikle büyür, hiçbir zaman tek satıra kilitlenmez; taslak ve önizleme durumu düzen değişince korunur.
- **İş akışı:** iş çalışırken sohbetin yanında açılan panel adımları özetler; her işlem türünün kendi küçük göstergesi vardır. Tablo yerine sade yüzey ve ince çizgi.
- **İkonlar:** aynı çizgi kalınlığında Apple tarzı SVG seti; emoji ikon kullanılmaz. Dekoratif ikon etkileşimsizdir; tıklanan ikon erişilebilir adı olan düğme içindedir.
- **Düğme durumları:** varsayılan, üzerine gelme, seçili, klavye odağı ve devre dışı birlikte tasarlanır; odak seçili durumdan ayırt edilir.
- **Menüler:** kompakt ve temiz, Claude'un "+" menüsü sadeliğinde.

## 6. Hareket
- Süre `--spectrum-fast` (150 ms) ve `--spectrum-enter` (240 ms), eğri `--spectrum-ease`.
- Canlı iş için nefes alan nokta, metin parıltısı ve alttan akan ince ışık kullanılabilir.
- `prefers-reduced-motion` açıkken hareket kapanır, bilgi sabit kalır. Düzen kayması (layout shift) yaratan animasyon yok.

## 7. Mobil
- Yükseklik `var(--app-h)` ile ölçülür; alta yapışan öğe `var(--safe-b)` ekler.
- Dokunmatik hedef en az 36 px; telefonda yatay taşma yok; ekranlar ferah ve sade.
- Yan panel telefonda alttan açılan sayfaya dönüşür.

## 8. Etkin kalıcı tercihler
Ayrıntı ve kaynak: `docs/TASARIM-KARARLARI.md`.
- **Yan vurgu çizgisi yok** (kabuk, 2026-12-11): kart, alıntı, not ve durum kutularında kalın sol çizgi kullanılmaz. Kural kapısı K2b denetler.

## 9. Kaçınılacaklar (kabuk)
Kalın sol vurgu şeridi; düğme gibi görünen kutu ikon; sert ofset veya alt gölge; tek kenar çizgisi olan yuvarlatılmış öğe; aynı işlevi tekrarlayan araç satırı; kendiliğinden açılan ve işi bölen pencere (iş paneli hariç); sabit `100vh`.

## 10. Özgünlük — üretilen projeler için ortak kalite
Kaynak: `server/design-originality.mjs`. Kural her üretim ve Kod Ajanı isteminde `DESIGN_POLICY` içinden gider; üretim sonunda "Özgünlük denetimi" adımı aşağıdaki izleri tarar ve sonucu iş akışında gösterir. Bulgular uyarıdır, üretimi durdurmaz. **Kullanıcı bu kalıplardan birini açıkça isterse o kalıp denetlenmez.**

| İz | Yerine |
| --- | --- |
| Hazır mor-pembe gradyan | Markaya ve sektöre özgü palet |
| Başlık ve düğmelerde emoji ikon | Aynı çizgi kalınlığında SVG ikon seti |
| Her yüzeyde cam/bulanıklık efekti | Saydamlık yalnız gezinme veya ikincil yüzeyde |
| Değiştirilmemiş varsayılan Tailwind paleti | CSS değişkenleriyle 4-6 rollü palet |
| Lorem ipsum, John Doe, Acme gibi yer tutucular | Gerçekçi Türkçe içerik |
| "Unlock the power", "Geleceği bugün keşfet" gibi kalıp başlıklar | Kime ne kazandırdığını söyleyen somut başlık |

Yeni bir iz eklemek: `SLOP_PATTERNS` dizisine `id`, `label`, `instead`, `terms` (kullanıcı isterse atlanacak sözcükler) ve `test` ekle; `server/design-originality.test.mjs` içine örnek koy; bu tabloyu güncelle.
