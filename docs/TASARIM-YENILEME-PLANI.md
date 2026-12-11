# Gitmapp tasarım yenileme planı — "Sıcak, sade, çerçevesiz"

Kaynak: kullanıcı isteği ve Sohbet ekranı görüntüsü, 2026-12-11 (v6.113.0).
Kapsam: Gitmapp **kabuğu** (Sohbet, Stüdyo, Çalışma paneli, sol menü, Dot, tüm sayfalar). Üretilen projeler ayrı kapsamdır; bu plan onlara uygulanmaz.
Durum: **F1 (v6.114.0), F2 (v6.115.0) ve F3 (v6.116.0) tamam**, F4–F7 plan. Her faz ayrı PR, ayrı sürüm ve Güncellemeler notuyla gelir.

---

## 1. Ekran görüntüsünde bulunan sorunlar

### 1.1 Yerleşim ve boşluk
| # | Sorun | Etki | Çözüm |
|---|---|---|---|
| Y1 | Orta sohbet sütunu ~440 px; sağında ve solunda ~300 px boş alan var. | Uzun yanıtlar dar sütunda uzayıp gidiyor, kod ve listeler sıkışıyor. | Sütun genişliği `clamp(560px, 62vw, 860px)`; panel açıkken kalan alanın %92'si, panel kapalıyken 860 px. Kod blokları ve tablolar sütundan taşabilsin (`--chat-wide: 1040px`). |
| Y2 | İstem kutusu sohbet sütunuyla aynı hizada değil; sağ kenarı Çalışma paneline değiyor. | Göz iki farklı eksen görüyor. | İstem kutusu sohbet sütununun aynı genişliğini ve merkezini kullanır; panel açıldığında birlikte kayar. |
| Y3 | Sağ panelde "Bu iş için adım kaydı yok" altında ~600 px boşluk. | Panel boş ve amaçsız görünüyor. | Boş durumda kısa açıklama + "Önizlemeyi aç / Kodu gör" önerileri; adım yoksa panel otomatik açılmaz. |
| Y4 | Panelle sohbet arasındaki sürükleme tutamacı (dikey çubuk) sürekli görünüyor. | Görsel gürültü. | Yalnız üzerine gelince belirir. |

### 1.2 Durum ve veri tutarsızlıkları (hata)
| # | Sorun | Çözüm |
|---|---|---|
| D1 | Yanıt yarıda kesiliyor: "…mavi, mor ve pembe tonlarda akan y" ve panel özetinde "1. Işıklı ızgara zemin: Koy". | Akış bitince son parça yazılmıyor ya da özet sabit karakterde kesiliyor. Özet cümle sonunda "…" ile kesilsin; akış `done` olayında tam metin yeniden yazılsın. Kabul testi eklenecek. |
| D2 | Sol menüde iş **Sürüyor**, sağ panelde **Tamamlandı · 0 adım**, başlıkta "değerlendiriliyor". | Tek durum kaynağı: başlık, rozet ve panel aynı `job.status` değerinden okunur; başlık zamanı duruma göre değişir ("değerlendirildi"). |
| D3 | Yanıt başlığında ham model kimliği `claude-opus-5-5`, istem kutusunda "Opus 5.5". | Her yerde görünen ad ("Opus 5.5"); ham kimlik yalnız ipucunda. |
| D4 | "Yanıt hazır" iki kez yazıyor (başlık ve özet kartı). | Tek satır: model adı · durum · süre · "Çalışma paneli ›". |
| D5 | Geçmiş başlığının yanında açıklamasız "1" ve "1" rozetleri. | Rozet ne saydığını söyler (ör. "1 sürüyor", "1 yeni") ya da yalnız nokta olur; ipucu eklenir. |

### 1.3 Düğmeler, ikonlar, etiketler
| # | Sorun | Çözüm |
|---|---|---|
| B1 | Adım listesinin sağındaki ☰ ve üç kısa çizgi neyin ne olduğunu söylemiyor. | Adım haritası ise etiketli ve ipuçlu olur; değilse kaldırılır. |
| B2 | "Geliştirmeye başla · kredi kullanır" devre dışı bir satır gibi duruyor. | Gerçek bir birincil düğme: "Geliştirmeye başla (≈ N kredi)"; bekleme sebebi altında tek satır. |
| B3 | Sağ paneldeki sekmeler yalnız ikon (göz, küre, kod, veritabanı, fiş). | Seçili sekmede ikon + ad; diğerlerinde ipucu ve `aria-label`. |
| B4 | Üst gezinmede "Çalışma", panelde de "Çalışma" — aynı ad iki farklı şeyde. | Panel sekmesi "Adımlar" olur. |
| B5 | Projelerdeki bulut ve "+" ikonları silik, her satırda tekrar ediyor. | Yalnız satır üzerine gelince görünür; bulut durumu küçük renkli nokta olur. |
| B6 | Hata simgesi kırmızı kutu içinde üçgen. | Kutusuz, yumuşak mercan renkli küçük simge + ipucu "Tamamlanamadı". |
| B7 | "Sürüyor" rozeti sabit. | Dönen mini halka (12 px) + akan metin parıltısı; hareket azaltılmışsa sabit nokta. |

### 1.4 Sol menü
- Proje ile altındaki iş satırları arasındaki bağ belli değil; girinti tutarsız.
- Satır aralıkları eşit değil (Ray Koşusu bloğu ile Nova CRM arası farklı).
- Uzun başlıklar çok erken kesiliyor ("Gitmapp - Depo geç…").
- **Çözüm:** 8 px ızgara; proje satırı 36 px, alt iş satırı 32 px; alt işlerde 12 px girinti + ince dal çizgisi yerine renkli durum noktası; bölümler arası 20 px; başlık kesilmesi ipucuyla tamamlanır; seçili satır dolgu tonu, çerçeve yok.

### 1.5 Renk ve hava
- Kullanıcı balonu koyu lacivert, ağır; genel palet soğuk ve gri.
- Her şey ince çizgi kutu içinde (adım listesi, özet kartı, panel bölümleri, istem kutusu) → "set", sert bir görünüm.

---

## 2. Tasarım dili: sıcak, sade, çerçevesiz

### 2.1 Çerçeve kuralı (değişiklik)
- **Varsayılan: çerçeve yok.** Ayrım boşlukla, yüzey tonuyla ve yumuşak gölgeyle sağlanır.
- Çerçeve yalnız şu yerlerde kalır: odaklanmış yazı alanı (yumuşak halka), tablo hücre ayırıcıları, kod farkı. Bunlar bile tam opak çizgi değil, %8 tonlu.
- Kalın sol vurgu çizgisi yasağı sürer.
- Kayıt: `docs/TASARIM-KARARLARI.md` › "Çerçevesiz yüzeyler".

### 2.2 Renk tokenları (öneri — `spectrum/tokens.css`)
| Rol | Koyu tema | Açık tema | Not |
|---|---|---|---|
| Zemin | `#15131A` (sıcak mürdüm-siyah) | `#FBF8F4` (krem) | Saf siyah/beyaz yok |
| Yüzey 1 | `#1D1A23` | `#FFFFFF` | Kartlar, istem kutusu |
| Yüzey 2 | `#26222E` | `#F4EFE9` | Seçili satır, kullanıcı balonu |
| Metin | `#F3EEF6` | `#231F29` | ≥ 4.5:1 |
| İkincil metin | `#B5ADBF` | `#6B6475` | ≥ 4.5:1 kontrol edilecek |
| Vurgu (marka) | `#9B8CFF` lavanta | `#6E5BEA` | Birincil düğme, seçili sekme |
| Sıcak vurgu | `#FF9E7A` şeftali | `#E86F4C` | Bildirim, yeni rozeti |
| Başarı | `#7FD8A6` nane | `#2F9E66` | |
| Uyarı | `#FFD36E` bal | `#B7800F` | |
| Hata | `#FF8A8A` mercan | `#D64545` | |
| Üretim ışığı | lavanta → pembe `#F39BD0` → şeftali → mavi `#7CC4FF` | aynı, %60 doygunluk | Yalnız hareket katmanında |

Kullanıcı balonu: Yüzey 2 + 18 px köşe; kenarlık yok.

### 2.3 Yazı
- Sistem yazı tipi (Inter varsa Inter). Ölçek: 12 / 13 / 14 / 15 (gövde) / 17 / 20 / 24 / 30.
- Satır yüksekliği gövdede 1.6; başlıklarda 1.25; başlık ağırlığı 600 (700 değil, daha yumuşak).
- Sohbet yanıtında paragraf arası 12 px, liste maddesi arası 6 px.

### 2.4 Şekil ve gölge
- Köşe: 10 (küçük), 14 (kart), 20 (istem kutusu, balon), 999 (hap).
- Gölge: `0 1px 2px rgb(0 0 0/.12), 0 8px 24px rgb(0 0 0/.10)` yalnız yüzen öğelerde (menü, istem kutusu, bildirim).

### 2.5 İkon seti
- Tek set: 1.75 px çizgi, yuvarlak uç, 20 px ızgara (sohbet ve menü), 16 px (satır içi).
- Dolu sürüm yalnız seçili durumda (ör. seçili sekme ikonu dolu).
- Tıklanabilir ikon her zaman `button` içinde, 36 px dokunma alanı, görünür kutu yok; üzerine gelince yumuşak ton dairesi.
- `tools/build_ui_icons.js` ile üretilir; eski karışık ikonlar listelenip değiştirilir.

---

## 3. Hareket ve "üretim ışığı"

Tümü `prefers-reduced-motion: reduce` olduğunda durur veya tek kare olur. CSS ağırlıklı, GPU dostu (`transform`, `opacity`), canvas yalnız ızgarada.

| Efekt | Nerede | Davranış |
|---|---|---|
| **Işıklı ızgara zemin** | Ana sayfa, boş sohbet | Soluk 28 px ızgara; imleç çevresinde 220 px yumuşak hale ızgara çizgilerini parlatır, 120 ms gecikmeyle izler. Dokunmatikte kapalı. |
| **Kart ışığı** | Proje/şablon kartları | İmleç noktasında `radial-gradient` parıltı; çerçeve/gölge eklenmez. |
| **Başlangıç dalgası** | Gönder'e basıldığı an | İstem kutusunun içinden dışa doğru 600 ms su/cam halkası (blur + saydam gradyan), sonra kaybolur. |
| **Üretim ışığı (Gemini tarzı)** | İş sürerken istem kutusunun arkası ve yanıt alanının üstü | Lavanta-pembe-şeftali-mavi gradyan yavaş akar (8 sn döngü), 40 px blur; iş bitince 400 ms'de söner. |
| **Metin parıltısı** | "Düşünüyor", "Sürüyor" etiketleri | Soldan sağa akan açık ton (1.6 sn). |
| **Mini dönen halka** | Sol menü iş satırı, panel adımları | 12 px, 0.9 sn dönüş; bitince yeşil tike yumuşak dönüşür. |
| **Sayfa geçişi** | Sekme/sayfa değişimi | 160 ms opaklık + 4 px kayma; sohbet, taslak ve önizleme durumu korunur. |
| **Bildirim** | Sağ alt | 200 ms aşağıdan yukarı; 5 sn sonra kendiliğinden kapanır; hata bildirimi kapanmaz, sonraki adımı söyler. |

---

## 4. Stüdyo akışı — Claude Code gibi sade

Hedef: kullanıcı ne olduğunu tek bakışta görür; ayrıntı yalnız isterse açılır.

1. **Tek akış:** Mesaj → kısa plan cümlesi → adımlar → sonuç. Ayrı "Tamamlandı" kartı, ayrı özet kutusu yok.
2. **Adım satırı:** `● Dosya okunuyor  index.html` — durum simgesi, fiil, hedef; süre yalnız 3 sn'den uzunsa sağda. Tamamlanan adımlar tek satıra katlanır ("6 adım · 18 sn ›").
3. **Ayrıntı:** satıra tıklayınca fark, çıktı veya kod girintili açılır; tekrar tıklayınca kapanır.
4. **Onay:** riskli adımda satır altında iki düğme: "Uygula" (birincil) ve "Vazgeç". Kredi tutarı düğmede yazar.
5. **Durdur:** iş sürerken istem kutusundaki gönder düğmesi "Durdur" olur.
6. **Sıra:** iş sürerken yazılan istek "Sırada" diye mesaj altında görünür, iptal edilebilir.
7. Çalışma paneli isteğe bağlı derin görünümdür; sohbetteki adım akışı kendi başına yeterlidir.

---

## 5. Dot — anlık konuşma

| Durum | Görünüm | Ses |
|---|---|---|
| Kapalı | İstem kutusunda mikrofon ikonu | — |
| Dinliyor | İstem kutusu yerine yumuşak renkli küre; sesle büyüyüp küçülür | Kısa açılış sesi (kapatılabilir) |
| Düşünüyor | Küre yavaş döner, üretim ışığı renkleri | — |
| Konuşuyor | Küre dalgalanır; altında canlı alt yazı | Konuşmayı kesmek için konuşmaya başlaman yeter |
| Hata | Küre mercana döner, tek cümle neden + "Tekrar dene" | — |

- **Aç/kapa:** mikrofon düğmesine tek dokunuş açar, tekrar dokunuş kapatır; Boşluk tuşu basılı tutunca bas-konuş. Klavyede `Ctrl/⌘ + .`.
- Dot çalışırken iş adımları sohbette normal akar; Dot sesli olarak yalnız önemli olayları söyler ("Önizleme hazır", "Onayın gerekiyor").
- Mikrofon izni reddedilirse: ne olduğunu ve tarayıcıdan nasıl açılacağını söyleyen tek satır.
- Ses kaydı sunucuda saklanmaz; yalnız metin dökümü sohbete yazılır.

---

## 6. Sayfa yerleşimleri

| Sayfa | Yerleşim |
|---|---|
| Ana Sayfa | Işıklı ızgara zemin, ortada büyük istem kutusu, altında 3 hedef çipi (Uygulama / Web sitesi / Oyun), altında son projeler kartları (kart ışığı). |
| Sohbet | Sol menü 264 px (kompakt 56 px), sohbet sütunu `clamp(560px,62vw,860px)`, istem kutusu altta yüzen, panel sağda 420–560 px. |
| Stüdyo / Tasarım | Tuval ortada tam genişlik; sohbet solda 380 px çekmece; araçlar tuval üstünde tek yüzen çubuk. |
| Keşfet / Şablonlar | 3–4 sütun kart ızgarası, kartlar çerçevesiz, görsel üstte 16:10, başlık + tek satır açıklama. |
| Taleplerim / Hesabım | Tek sütun 720 px, bölümler boşlukla ayrılır, kutu yok. |
| Yönetim merkezi | 12 sütun ızgara, KPI kutuları yerine sayı + etiket + küçük eğri; tablolar satır ayırıcılı, dış çerçevesiz. |
| Telefon | Alt gezinme 5 öğe, istem kutusu `var(--safe-b)` ile; panel tam ekran çekmece; yatay taşma yok. |

Gezinme: Üst sekmeler ve "Menü" aynı işlevleri tekrarlamaz; "Menü" yalnız sekmelerde olmayanları içerir.

---

## 7. Bildirimler ve yazılar
- Başarı: "Önizleme hazır." + "Aç" bağlantısı.
- Hata: ne oldu + ne yapmalısın: "Yayın durdu: test geçmedi. Hatalı testi görmek için Çalışma paneline bak."
- Süreler insan diliyle: "18 sn", "3 dk önce".
- Etiketler fiil: "Yayınla", "Kaydet", "Dal oluştur" — "İşlem", "Tamam" gibi belirsiz etiketler yok.

---

## 8. Uygulama fazları

| Faz | İçerik | Ölçüt |
|---|---|---|
| **F1 — Hatalar** ✅ v6.114.0 | D1, D3, D4, B1, B4, Y1, Y2 yapıldı; sabit panelin sohbeti örtmesi düzeltildi. D2’nin başlık kısmı ("değerlendirildi") yapıldı; sol menü ↔ panel tek durum kaynağı, D5 (Geçmiş rozetleri) ve B2 (Geliştirmeye başla düğmesi) F3/F5'e taşındı | `tools/acceptance/v6114-chat-fit.mjs`, `server/chat-cut.test.mjs` |
| **F2 — Tokenlar ve çerçevesiz yüzey** ✅ v6.115.0 (renk, gölge, çerçevesiz kabuk; yazı ölçeği ve köşe değerleri F7 sayfa düzenleriyle) | 2.1–2.4: renk, yazı, köşe, gölge tokenları; kabuk genelinde kenarlık temizliği | `ui-audit` kontrastı ≥ 4.5:1; açık/koyu ekran görüntüleri |
| **F3 — Sol menü ve ikon seti** ✅ v6.116.0 | 1.4, B5–B7, D5, D2'nin sol menü kısmı ve 2.5 yapıldı: 36/32 px satırlar, 20 px bölüm aralığı, çizgisiz 12 px girinti ve durum noktası, 12 px dönen halka (hareket azaltmada sabit nokta), kutusuz hata ikonu, kaynak noktası, yalnız üzerine gelince + ve sabitle, açıklamalı Geçmiş rozetleri, tek durum kaynağı (`sessSt`), tüm çizgi ikonlar 1.75. B3 (panel sekmeleri) önceki sürümlerdeki haliyle yeterli bulundu | `tools/acceptance/v6116-sidebar.mjs`; `validation/screens/v6116` |
| **F4 — Hareket** | Bölüm 3 | Hareket azaltılmışta durur; 60 fps (Performance kaydı) |
| **F5 — Stüdyo akışı** | Bölüm 4 | Bir iş baştan sona tek akışta okunur |
| **F6 — Dot anlık konuşma** | Bölüm 5 | Aç/kapa, kesme, izin reddi senaryoları test edilir |
| **F7 — Sayfa yerleşimleri** | Bölüm 6, 7 | Her sayfa için masaüstü + telefon ekran görüntüsü `validation/screens/` |

Her faz: `VERSION` artar, CHANGELOG başına Türkçe not, Güncellemeler sekmesinde görünür, `node tools/rules-check.mjs` ve `node --test server/*.test.mjs` yeşil.

## 9. İzlenebilirlik
- Yeni olaylar: `ui.motion.reduced`, `studio.step.expand`, `dot.voice.start/stop/interrupt/error`, `chat.reply.truncated` (D1 tekrar ederse Core agent görür).
- Kişisel veri ve ses kaydı günlüğe yazılmaz.
