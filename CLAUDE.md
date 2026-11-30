# Gitmapp Anayasası — kod ve uygulama hafızası

Bu dosya Gitmapp'in kalıcı hafızasıdır. Claude Code ve Gitmapp Kod Ajanı her görevde okur; kurallar kesindir. Ayrıntı: `server/CLAUDE.md` (sunucu), `brand/design-system/CLAUDE.md` (tasarım).

## 1. Amaç
Gitmapp, işletmelerin ve üreticilerin fikirlerini Türkçe anlatarak dakikalar içinde çalışan uygulama, site ve oyuna dönüştürmesini; lisansı ve güvenliği denetlenmiş açık kaynak projeleri markalarına uyarlayıp alan adı, sunucu ve mağazaya kadar teslim almasını sağlar.
Her değişiklik şu soruya "evet" demeli: **Bu, bir işletmenin fikrinden yayındaki uygulamaya daha hızlı, daha güvenli ya da daha ucuz ulaşmasını sağlıyor mu?**

## 2. Temel işlemler (bozulmaz)
- Müşteri: Keşfet (şablon, tema, element, beceri) → Stüdyo'da anlat, üret, önizle → kaydet, dal, yayınla → kredi (kart/havale) → Taleplerim.
- Yönetici: Yönetim merkezi ve Core agent, siparişler, kullanıcılar, ödemeler, maliyetler, yapay zekâ sağlayıcıları, Radar, Üretim ajanı, Kod Ajanı, Akış.
- Ajanlar "onaylı yönetim" ile çalışır: güvenli iş otomatik (kapatılabilir); riskli iş yalnız "Uygula" ile; para, hesap, yayın ve müşteri işinde ajan yalnız ilgili sayfayı açar.
- Geliştirme modu ve proje yetkileri: ajan yalnız kendi dalına yazar, kendisi birleştirmez; her iş merkezden alınmış yetki ister (varsayılan ret, süre, sınır, kayıt); yayın yalnız insan onayı + yeşil test; veritabanı/ödeme yayını her seferinde merkez onayı. Ayrıntı: `docs/GELISTIRME_MODU.md`, `docs/YETKI_CERCEVESI.md`.
- Yayın: `develop` → test (dev.gitmapp.com) → Actions › Canlıya Yayınla → `main` → canlı. Sunucu 5 dakikada bir çeker. `main`'e doğrudan birleştirme yalnız yöneticinin açık onayıyla.

## 3. Değerlendirme kapısı (her geliştirmeden önce)
1. **Amaç:** 1. bölümdeki soruyu yanıtla. "Hayır" ise yapma ya da amaca bağlayacak şekilde yeniden tanımla.
2. **Uyum:** 4–6. bölümlerle karşılaştır. Çelişen değişikliği kurala uyacak şekilde yeniden düzenle.
3. **Kural eksik ya da yanlışsa:** kuralı sessizce çiğneme. Aynı PR'da bu dosyayı (gerekirse `tools/rules-check.mjs`'i) gerekçesiyle güncelle ve sürüm notuna yaz.
4. **Kayıt:** PR açıklamasına `## Kural değerlendirmesi` bölümü yaz: amaç, ilgili kurallar, uyum ya da yapılan uyarlama.
5. **Kapı:** `node tools/rules-check.mjs` ve `node --test server/*.test.mjs` geçmeden birleştirme yok (CI'da çalışır).

## 4. Ürün ve içerik ilkeleri
- Türkçe önce; "sen" diliyle, kısa, sonuç odaklı ("Uygulaman yayında"). Düğmelerde kısa fiil: Yayınla, Önizle, Kaydet.
- Kullanıcı teknik bilgi gerektirmez; jargon görmez. Hata mesajı ne olduğunu ve ne yapacağını söyler.
- Kişisel veri en az: tercih hafızası cihazda, hesapta yalnız temizlenmiş haliyle. Günlükte sır ve kişisel veri olmaz.
- Her yeni özellik izlenebilir olur (olay ya da UX sinyali); Core agent sorununu görebilmeli.
- Kullanıcıya görünen her değişiklik Güncellemeler sekmesinde anlatılır.

## 5. Tasarım ilkeleri
- Renk, boşluk, köşe yalnız tasarım sistemi değişkenleriyle (`var(--acc)`, `var(--txt)` …). Ana çalışma alanına ham renk kodu yazılmaz; yeni değer önce `brand/design-system/tokens.json`'a eklenir.
- Nötr arayüz, tek limon: Citrus yalnız marka, bağlantı, odak halkası, eyebrow ve gerçek vurgu. Butonlar beyaz (`.btn`) ya da gri (`.btn.g`).
- Gitmapp ana çalışma alanı yalnız koyu tema kullanır. Bağımsız tasarım seçkileri ve ürettikleri uygulama örnekleri, işletmenin seçtiği tasarım dilini göstermek için kapsamı yalnız kendi sayfalarına veya önizleme çerçevelerine ait açık tema ve renk değişkenleri kullanabilir. Hareket: 150 ms solma, 200 ms panel, çalışan adım nabzı; `prefers-reduced-motion`'a uy.
- Ekran yüksekliği: `100vh`/`100dvh` yazılmaz, `var(--app-h)` kullanılır (iOS ana ekran uygulamasında görünen alan daha kısadır; değer JS ile ölçülür). Alt kenara yapışan öğe `var(--safe-b)` boşluğunu ekler.
- Erişilebilirlik: metin kontrastı ≥ 4.5:1; her düğme ve alanın adı var (görünür etiket ya da `aria-label`); dokunmatikte ≥ 36 px; telefonda yatay taşma yok.
- Tek gezinme: bir bölüm tek adla ve tek sekme satırıyla anılır.

## 6. Mühendislik ilkeleri
- Yapı: tek `index.html` (React 18 + htm, derleme yok, CDN sürümleri sabit); sunucu Node 22 + `node:sqlite`; npm bağımlılığı yok. Yeni bağımlılık ya da derleme adımı ancak bu dosya güncellenerek gelir.
- Sürüm: kullanıcıya ya da sunucuya dokunan her değişiklikte `index.html` `VERSION` artar ve CHANGELOG'un en üstüne aynı sürümle Türkçe not eklenir. Sunucu sürümü buradan okur.
- Test: sunucu değişikliği `server/*.test.mjs` ile, arayüz değişikliği `tools/acceptance/vXYZ.mjs` ile (ekranlar `validation/screens/vXYZ`). Testler hep yeşil.
- Güvenlik: sır, anahtar, parola koda ve günlüğe yazılmaz; `.github/workflows` yalnız insan onayıyla değişir; yönetici uçları `/api/admin/` altında.
- Yeni modül README'de "Nerede / Ne yapar / Testler" ile anlatılır.
- Küçük, geri alınabilir değişiklik; var olan deseni ve adlandırmayı izle.
