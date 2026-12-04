# Gitmapp Anayasası — kod ve uygulama hafızası

Kalıcı hafızadır; Claude Code ve Kod Ajanı her görevde okur, uygular. Ayrıntı: `server/CLAUDE.md` (sunucu), `brand/design-system/CLAUDE.md` (tasarım).

## 1. Amaç
Gitmapp, işletme ve üreticinin Türkçe fikrini dakikalar içinde çalışan uygulama, site ve oyuna dönüştürür; lisans/güvenlik denetimli açık kaynak projeleri markaya uyarlar, alan adı, sunucu ve mağazaya teslim eder.
Her değişiklikte "evet" aranır: **İşletmenin fikirden yayındaki uygulamaya daha hızlı, güvenli ya da ucuz ulaşmasını sağlıyor mu?**

## 2. Temel işlemler (bozulmaz)
- Müşteri: Keşfet (şablon, tema, element, beceri) → Stüdyo'da anlat, üret, önizle → kaydet, dal, yayınla → kredi (kart/havale) → Taleplerim.
- Yönetici: Yönetim merkezi ve Core agent, siparişler, kullanıcılar, ödemeler, maliyetler, yapay zekâ sağlayıcıları, Radar, Üretim ajanı, Kod Ajanı, Akış.
- Ajanlar "onaylı yönetim" ile çalışır: güvenli iş otomatik (kapatılabilir); riskli iş yalnız "Uygula" ile; para, hesap, yayın ve müşteri işinde ajan yalnız ilgili sayfayı açar.
- Geliştirme modu ve proje yetkileri: ajan yalnız kendi dalına yazar, kendisi birleştirmez; her iş merkezden alınmış yetki ister (varsayılan ret, süre, sınır, kayıt); yayın yalnız insan onayı + yeşil test; veritabanı/ödeme yayını her seferinde merkez onayı. Ayrıntı: `docs/GELISTIRME_MODU.md`, `docs/YETKI_CERCEVESI.md`.
- Yayın: `develop` → test (dev.gitmapp.com) → Actions › Canlıya Yayınla → `main` → canlı. Sunucu 5 dakikada bir çeker. `main`'e doğrudan birleştirme yalnız yöneticinin açık onayıyla.

## 3. Değerlendirme kapısı (her geliştirmeden önce)
1. **Amaç:** 1'e yanıt "Hayır" ise yapma veya amaca uyarla.
2. **Uyum:** 4–6'ya aykırı değişikliği kurala uyarla.
3. **Eksik/yanlış kural:** sessizce çiğneme; aynı PR'da bu dosyayı (gerekirse `tools/rules-check.mjs`'i) gerekçesiyle güncelle, sürüm notuna yaz.
4. **Kayıt:** PR'da `## Kural değerlendirmesi` bölümüne amacı, ilgili kuralları, uyumu veya uyarlamayı yaz.
5. **Kapı:** `node tools/rules-check.mjs` ve `node --test server/*.test.mjs` geçmeden birleştirme yok (CI'da çalışır).

## 4. Ürün ve içerik
- Türkçe önce; "sen" dili, kısa ve sonuç odaklı ("Uygulaman yayında"). Düğmeler kısa fiil: Yayınla, Önizle, Kaydet.
- Teknik bilgi gerekmez; jargon yok. Hata, ne olduğunu ve sonraki adımı söyler.
- Kişisel veri en az: tercihler cihazda, hesapta yalnız temizlenmiş hali; günlükte sır/kişisel veri yok.
- Yeni özellik izlenebilir (olay veya UX sinyali); Core agent sorununu görebilmeli.
- Görünen her değişiklik Güncellemeler sekmesinde anlatılır.

## 5. Tasarım
- Renk, boşluk, köşe yalnız tasarım değişkenleriyle (`var(--acc)`, `var(--txt)` …). Ana çalışma alanında ham renk kodu yok; yeni değer önce `brand/design-system/tokens.json`'a eklenir.
- 1 Aralık 2026 son kullanıcı talebi: nötr kömür grisi zemin, opak paneller ve geniş ekranda içeriğe yer ayıran gezinme sütunu; çalışma alanında dekoratif tablo/kart çizgileri yok. Tek limon: Citrus yalnız marka, bağlantı, odak halkası ve gerçek vurgu. Düğmeler `--ink`/`--on-ink`, `--fill1` veya `--workspace-action` kullanır.
- Aynı talebe göre varsayılan Koyu. Sistem/Açık/Koyu seçilebilir; v2'de açıkça seçilen tercihler v3'te korunur. Yeni/eski işaretsiz kayıt Koyu başlar. Sistem'de cihaz değişimi izlenir. Tema yalnız kabuğu etkiler; üretilen uygulama/tasarım kendi temasını korur. Hareket: 150 ms solma, 200 ms panel; `prefers-reduced-motion`'a uy.
- 4 Aralık 2026 kullanıcı talebi (v6.35): marka ikonu Citrus yuvarlak yerine siyahtan antrasite biten, ışık süzmeli ve açık sincaplı zemindir (`brand/app-icon.svg`). Kırmızıdan maviye kayan ambient ışık YALNIZ açılış/boş ekranlarda ve ince durum ışığında (`catalog/ambient-motion.css`) yaşar; çalışma alanı panelleri opak kalır. Citrus bağlantı, odak ve vurgu için sürer. Gerekçe: ürünün 'arkada güçlü sunucu var' hissini vermesi ve kullanıcının sıkılmadan sürdürmesi.
- Yükseklik: `100vh`/`100dvh` yerine JS ile ölçülen `var(--app-h)`; iOS ana ekranının kısa alanını hesaba kat. Alta yapışan öğeye `var(--safe-b)` ekle.
- Erişilebilirlik: metin kontrastı ≥ 4.5:1; her düğme ve alanın adı var (görünür etiket ya da `aria-label`); dokunmatikte ≥ 36 px; telefonda yatay taşma yok.
- Tek gezinme: bölümün tek adı ve tek sekme satırı olur.
- Aynı tarihli ChatGPT/Codex talebi: sistem yazı tipi, düz sohbet, tek mesaj kutusu. Sonuç konuşmada kalır; Önizleme/Tasarım/Kod kullanıcı eylemiyle açılır. Tasarım ayrı geniş tuvaldir: tek araç satırı, gerektiğinde açılan yan sohbet/özellikler paneli. Proje açılınca geniş ekranda geçmiş solda, önizleme sağda ve tek mesaj kutusu alttadır.

## 6. Mühendislik
- Yapı: tek `index.html` (React 18 + htm, derleme yok, sabit CDN sürümleri); Node 22 + `node:sqlite`; npm bağımlılığı yok. Yeni bağımlılık/derleme adımı ancak bu dosya güncellenerek gelir.
- Kullanıcı/sunucu değişikliğinde `index.html` `VERSION` artar; CHANGELOG başına aynı sürümle Türkçe not eklenir. Sunucu sürümü buradan okur.
- Test: sunucu için `server/*.test.mjs`, arayüz için `tools/acceptance/vXYZ.mjs` (ekranlar `validation/screens/vXYZ`). Testler hep yeşil.
- Güvenlik: sır, anahtar, parola koda/günlüğe yazılmaz; `.github/workflows` yalnız insan onayıyla değişir; yönetici uçları `/api/admin/` altında.
- Yeni modül README'de: "Nerede / Ne yapar / Testler".
- Küçük, geri alınabilir değişiklik; var olan desen/adlandırmayı izle.
