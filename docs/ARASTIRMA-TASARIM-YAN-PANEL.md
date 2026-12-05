# Araştırma: Yan panel, etkileşimli tasarım ve blok ekleme

**Tarih:** 2026-12-05 · **Sürüm:** 6.42.1 (yalnız araştırma ve yol haritası; özellik henüz uygulanmadı)
**Kaynak istek:** "ChatGPT ve Claude gibi yan tarafta bağlantı açma ve çıktı verme; projede yaptığımız web sayfası/uygulamayı tasarla dediğimizde renk, düğme, resim, görsel, video gibi şeyleri yan pencereden komutla veya Tasarla bölümünden düzeltebilelim. Düzenlediğimiz sayfaya eklenti, yeni şablon, palet veya seçtiğimiz boş alana istediğimizi ekleyebileceğimiz araç ekleyelim."

## 1. Hedef (anayasa §1 ile uyum)

Fikirden yayına **daha hızlı** ulaşmak: küçük görsel düzeltmeler için tam yeniden üretim (kredi + bekleme) yerine doğrudan düzenleme; büyük değişiklikler için seçime bağlı yapay zekâ isteği. Bu üç parçadır:

1. **Yan panel (Çıktı paneli):** sohbetin yanında bağlantı, önizleme, çıktı ve tasarım aynı panelde; sohbet kaybolmaz.
2. **Etkileşimli düzenleme:** öğeyi seç → renk, düğme, yazı, görsel, video değiştir; ya da aynı seçime yazılı/sesli komut ver.
3. **Ekleme araçları:** seçtiğin boş alana veya iki bölüm arasına blok, şablon bölümü, palet, eklenti (form, harita, WhatsApp, ödeme düğmesi…) ekle.

## 2. Bugün Gitmapp'te olanlar (kodda doğrulandı)

| Yetenek | Nerede | Durum |
| --- | --- | --- |
| Tasarım sahnesi (tuval + Katmanlar / Özellikler / İçerik sekmeleri) | `index.html` › `DesignScene` | Var |
| Öğe seçme, üst öğeye çıkma, tüm sayfa seçimi | iframe betiği `design-pick`, `design-parent`, `design-page` | Var |
| Renk, zemin, yazı boyutu, köşe, kenarlık, gölge, boşluk, hizalama, yazı tipi, metin, simge | `designFields` + `design-rules` (CSS kuralları, `gitmapp-design:v1` işaretiyle kaynağa yazılır) | Var |
| Seçime yapay zekâ isteği ve tasarım becerileri (@beceri) | "Yapay zekâ ile düzenle" | Var |
| Bölüm/görsel ekleme | `insertContent` | **Yalnız sayfanın sonuna**; konum seçilemiyor |
| Görsel sürükle-bırak ile değiştirme | `stageDrop` | Var (önizlemede) |
| Önizlemede not bırakıp toplu gönderme | Seçici › Seç › Not ekle | Var |
| Element kitaplığı (Tabler vb.) | `server/elements-lib.mjs`, `elements/*.json` | Var ama Tasarım sahnesine bağlı değil |
| Temalar / paletler, şablonlar | Temalar, Şablonlar sayfaları | Var ama düzenleme sırasında uygulanamıyor |
| Figma'ya SVG / HTML aktarımı | Tasarım sahnesi | Var |

**Sonuç:** Temel "seç ve düzenle" altyapısı hazır. Eksik olanlar: (a) konumlu ekleme, (b) kitaplık/şablon/palet/eklentinin düzenleme anında kullanılması, (c) video ve bağlantı içerikleri, (d) sohbetle tuvalin aynı ekranda kalıcı yan panel olarak çalışması.

## 3. Rakipler nasıl yapıyor

| Ürün | Yaklaşım | Gitmapp için ders |
| --- | --- | --- |
| **ChatGPT / Claude** | Sohbet solda, çıktı (Canvas / Artifact, tarayıcı) sağ panelde; bağlantılar panelde açılır, sohbet bağlamı korunur. | Çıktı paneli sohbetin "yanında" olmalı, ayrı sayfa değil. |
| **Lovable** | Önizleme araç çubuğunda *Select elements* (S tuşu); öğe(ler) seçilir, doğal dille istenir. Çoklu seçim Cmd/Ctrl+tık veya kutu çizme. Metin yerinde düzenlenir; günlük 100 ücretsiz metin düzenlemesi. | Metin düzenleme yerinde ve kredisiz olmalı; çoklu seçim + tek istek. |
| **v0 Design Mode** | Üzerine gelince vurgu, tıklayınca tutamaçlar + tasarım paneli; panel ayarları ücretsiz, istem ücretli; geri al/yinele/sıfırla ve önce/sonra karşılaştırması; seçimin ekran görüntüsü isteğe eklenir. | Ücretsiz panel + ücretli istem ayrımı; önce/sonra düğmesi; seçimin görüntüsünü modele göndermek. |
| **GrapesJS** (BSD lisans) | Blok yöneticisi, stil yöneticisi, katman yöneticisi, eklenti altyapısı; iframe tuvalde sürükle-bırak. | Bağımlılık eklememek için kendi küçük blok yöneticimizi yazarız; GrapesJS'in "blok = ad + simge + güvenli HTML" modeli örnek alınır. |
| **Puck** (MIT) | React bileşenlerini JSON veriyle sürükle-bırak dizer. | Ürettiğimiz sayfalar serbest HTML olduğundan doğrudan uymaz; yapılandırılmış bölüm verisi fikri ileride. |

Anayasa §6 gereği npm bağımlılığı ve derleme adımı yok; bu yüzden GrapesJS/Puck **eklenmez**, yalnızca modelleri örnek alınır.

## 4. Önerilen tasarım

### 4.1 Çıktı paneli (sohbetin yanında)
- Stüdyo'da sağda tek panel: **Önizleme · Tasarım · Kod · Bağlantı** sekmeleri. Telefonda alttan açılan sayfa (`var(--app-h)`, `var(--safe-b)`).
- **Bağlantı sekmesi:** sohbette geçen URL'ye tıklanınca panelde açılır.
  - Gitmapp projeleri ve izin veren siteler iframe'de (sandbox) açılır.
  - Çoğu site (`X-Frame-Options`/CSP) iframe'e izin vermez; bu durumda sunucu tarafında **okuma görünümü** (başlık, metin, görseller) ve "yeni sekmede aç" gösterilir. Çekme `depo.mjs` içindeki iç ağ engelli `makeFetcher` ile yapılır (SSRF koruması).
  - "Bunu referans al" düğmesi: sayfanın renk/yazı/bölüm özetini (mevcut Depo ayrıştırıcısı) sohbete bağlam olarak ekler.
- Panel genişliği sürüklenir, hatırlanır; sohbet, taslak ve önizleme durumu düzen değişirken korunur (§5).

### 4.2 Etkileşimli düzenleme (mevcut `DesignScene` genişletilir)
- **Yerinde metin düzenleme:** çift tıkla → `contenteditable` → Enter ile kaydet. Kredisiz. Mevcut `text` kuralını kullanır.
- **Çoklu seçim:** Shift/Ctrl+tık; Özellikler paneli ortak alanları gösterir; yapay zekâ isteği tüm seçime tek istekle gider.
- **Görsel / video:** seçili `img`, `video` veya arka planlı öğede "Değiştir": dosya yükle, Medya Stüdyosu'nda üret (Higgsfield/Canva akışı zaten var), bağlantı yapıştır. Video için yalnız güvenli kaynaklar (yüklenen dosya veya YouTube/Vimeo `embed` adresi, `sandbox`'lı iframe); `autoplay` sessiz ve `prefers-reduced-motion`'a uyar.
- **Düğme ön ayarları:** Dolgu, Çerçeve, Metin, Hap; boyut S/M/L; bağlantı hedefi (sayfa içi bölüm, telefon, WhatsApp, e-posta, URL).
- **Önce/sonra** ve **geri al/yinele** (geri al var; yinele ve karşılaştırma eklenir).
- **Seçimin görüntüsü:** yapay zekâ isteğine seçili öğenin küçük ekran görüntüsü eklenir (v0 yaklaşımı) → daha isabetli düzeltme.

### 4.3 Ekleme araçları ("+" ekleyici)
- Tuvalde bölümler arasına gelince **"+" ekleme çizgisi** belirir; boş bir kapsayıcı seçilince "Buraya ekle". Konum `{path, where: "before"|"after"|"inside"}` olarak kaydedilir; `insertContent` sonu yerine bu konuma ekler.
- Ekle menüsü sekmeleri:
  1. **Bloklar:** Başlık, Metin, Görsel, Video, Düğme, Galeri, Fiyat tablosu, SSS, İletişim formu, Harita, Yorumlar, Alt bilgi.
  2. **Şablon bölümleri:** `templates/` ve `hazir_sablonlar/` içindeki sayfalardan çıkarılmış bölümler (kahraman, özellikler, fiyat…).
  3. **Elementler:** `elements/*.json` ve yöneticinin kaydettiği kitaplıklar (lisansı ve kaynağı gösterilir).
  4. **Paletler ve temalar:** seçince yalnız **proje** değişkenleri (`--pr`, `--ac`, `--bg`, `--tx`, `--font`) değişir; kabuk renkleri önizlemeye taşınmaz (§5). Kontrast < 4.5:1 ise uyarı (`server/contrast.mjs`).
  5. **Eklentiler:** WhatsApp düğmesi, rezervasyon formu, harita, ödeme bağlantısı, çerez bildirimi, analitik. Her eklenti: ad, açıklama, gerekli bağlantı (ör. ödeme hesabı), izinler ve güvenli HTML şablonu. Para/hesap gerektirenler yalnız ilgili bağlantı sayfasını açar (§2 onaylı yönetim).
  6. **Yapay zekâ ile oluştur:** "Buraya 3 kartlı hizmet bölümü ekle" → yalnız bu konum için üretim; sayfanın geri kalanı değişmez.
- Eklenen her blok güvenli DOM ile oluşturulur: betikler ve `on*` öznitelikleri temizlenir (`cleanLibrary` ile aynı kural), kullanıcı metni `textContent` ile yazılır.

### 4.4 Komutla düzenleme (sohbet ↔ tuval)
- Sohbette seçim varken yazılan istek otomatik olarak **seçime** gider ("bunu mavi yap"); seçim yoksa sayfaya.
- Kısa komutlar: `/ekle fiyat tablosu`, `/palet okyanus`, `/şablon restoran-kahraman`, `/video <bağlantı>`. Komut paleti (`CommandPalette`) aynı eylemleri listeler.
- Sesli istek mevcut ses girişinden gelir.

## 5. Teknik yaklaşım

- **İletişim:** mevcut `postMessage` protokolü genişletilir: `design-insert` (konum + blok), `design-hover-gap` (ekleme çizgisi), `design-inline-text`, `design-multi`, `design-media`. Ebeveyn tarafında her mesaj `validTarget` ile doğrulanır.
- **Kayıt modeli:** stil değişiklikleri bugünkü gibi kural listesi (`gitmapp-design:v1`); yapısal değişiklikler (ekleme, silme, taşıma) doğrudan kaynak HTML'e uygulanır ve her biri geri alma geçmişine kontrol noktası olarak girer.
- **Blok kataloğu:** yeni `catalog/design-blocks.js` (ad, kategori, simge, HTML şablonu, gerekli bağlantı, lisans). Sunucuya gerek yok; kitaplıklar mevcut `/api/elements/libs` ucundan gelir.
- **Bağlantı okuma görünümü:** yeni uç `GET /api/link/preview?url=` (giriş gerekli, hız sınırlı, `makeFetcher`, yalnız http(s), 1 MB sınır, betik yok).
- **İzlenebilirlik (§4):** `track("design_insert",{kind})`, `track("design_inline_text")`, `track("link_panel",{mode:"iframe"|"reader"})`; Core agent hata oranını görür.
- **Erişilebilirlik:** "+" çizgisi klavyeyle (Tab + Enter) erişilir; her ikonlu kontrolün `aria-label`'ı var; dokunmatik hedef ≥ 36 px.

## 6. Güvenlik ve sınırlar

- Önizleme iframe'i `sandbox="allow-scripts"` kalır; `allow-same-origin` eklenmez.
- Dış site iframe'i kullanıcının oturumunu taşımaz; çerez/oturum gerektiren sayfalar okunamaz, bu açıkça söylenir.
- Eklenti HTML'i yalnız katalogdan gelir; kullanıcı yapıştırdığı ham HTML/JS önce temizlenir, betik gerekiyorsa "Kod" sekmesine yönlendirilir.
- Görsel/video boyut sınırı (görsel 8 MB, mevcut kural; video 50 MB) ve proje çıktısı 2 MB sınırı korunur; büyük medya Depo'ya yüklenip bağlantıyla eklenir.

## 7. Aşamalar

| Aşama | Kapsam | Ölçüt |
| --- | --- | --- |
| **A1 — Konumlu ekleme** | "+" çizgisi, Buraya ekle, 8 temel blok, `insertContent` konum desteği | Kabul testi: bölümler arasına blok eklenir, geri alınır |
| **A2 — Yerinde metin ve çoklu seçim** | contenteditable, Shift-seçim, yinele, önce/sonra | Kredisiz metin düzenleme |
| **A3 — Palet, şablon bölümü, element kitaplığı** | Ekle menüsünün 2–4. sekmeleri, kontrast uyarısı | Palet değişince yalnız proje değişkenleri değişir |
| **A4 — Görsel/video ve eklentiler** | Medya değiştirme, video gömme, 6 eklenti | Ödeme/hesap eklentisi yalnız bağlantı sayfasını açar |
| **A5 — Çıktı paneli ve bağlantılar** | Sağ panel sekmeleri, okuma görünümü ucu, "referans al" | Sunucu testi: iç ağ adresleri reddedilir |
| **A6 — Komutla düzenleme** | Seçime giden sohbet isteği, `/` komutları | Seçim varken istek yalnız seçimi değiştirir |

Her aşama ayrı PR, `VERSION` artışı, CHANGELOG notu ve `tools/acceptance/vXYZ.mjs` ile gelir. Uygulama içinden takip: **Güncellemeler** (sürüm notları) ve **Strateji › Yol haritası**.

## 8. Kaynaklar

- [Lovable — Visual edit / önizleme araç çubuğu](https://docs.lovable.dev/features/visual-edit), [Lovable blog — Visual edits](https://lovable.dev/blog/visual-edits)
- [v0 — Design Mode belgeleri](https://v0.app/docs/design-mode), [v0 Design Mode duyurusu](https://community.vercel.com/t/introducing-design-mode-on-v0/13225)
- [GrapesJS README](https://unpkg.com/grapesjs@0.23.4/README.md), [Puck — Show HN](https://hn.svelte.dev/item/44115590), [React sayfa oluşturucuları karşılaştırması](https://dev.to/fede_bonel_tozzi/top-5-page-builders-for-react-190g)
