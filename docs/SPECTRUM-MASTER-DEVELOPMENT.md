# Gitmapp Spectrum — kaynak denetimi ve geliştirme paketleri

Denetim: 6 Aralık 2026. Kaynak: `develop@b7b3a5ead3baf4acb05adc68361e1e335ff7f165`.
Bu bölüm geliştirme öncesi denetim kaydıdır. Son teslim ve test durumu için [Spectrum 6.51.0 kabul raporu](../validation/spectrum/README.md) esas alınır.

## Kapsam ve korunan sözleşmeler

Kullanıcının MASTER DEVELOPMENT isteğindeki 12 madde kapsam kabul edildi; kaynak ağacında ayrıca adlandırılmış bir Spectrum Master Plan belgesi bulunmadı.
Kök AGENTS.md, CLAUDE.md, server/CLAUDE.md ve brand/design-system/CLAUDE.md okundu.
Görsel kararlar değiştirilebilir. Saklanan proje/sürüm/sohbet verisi, hesap izolasyonu, şifreli anahtarlar, kredi kayıtları, varsayılan ret yetkileri, onay sınıfları, iframe izolasyonu ve insan onaylı yayın korunur.
Mevcut modüller bağımlılık haritası çıkarılmadan silinmez. Açık kullanıcı model ve tema seçimi göçle sıfırlanmaz.

## Kaynak ve CSS bulguları

- Ana index.html yaklaşık 2,5 milyon karakter; sürüm 6.42.1. React 18.3.1 + htm 3.1.1, derlemesiz yapı.
- index.html doğrudan 33 yerel stil dosyası yükler (yazı tipi bağlantısı ve dinamik önizleme şablonları hariç); kabuk için birden çok tarihsel görünüm birlikte etkin.
- İncelenen catalog/*.css ve brand/design-system/*.css dosyalarında 785, index.html'in ilk stil bloğunda 680 adet literal `!important` bulunuyor. Bu statik metin sayımıdır; hesaplanan stil veya tüm uygulama için performans ölçümü değildir.
- conversation-shell.css, clean-workspace.css, corporate-ui.css, reference-controls.css ve claude-code-shell.css aynı .cc-side gezinme alanını değiştiriyor. Örnek: ikon ölçüsü 24px → 20px; satır boşlukları ve yazı boyutu birden fazla kaynakta.
- prompt-composer.css .gbox.prompt-shell için şeffaf zemin ve sıfır gölge tanımlarken workspace-focus.css yeniden composer zemini ve gölge ekliyor; claude-code-shell.css .gbox geneline başka zemin/kenar uyguluyor. Sonuç yükleme sırası ve özgüllüğe bağlı.
- studio-showcase.css ana sayfa atmosferini ve .home-hero::before içeriğini kapatıyor. #203 atmosferi index.html'in daha erken stil bloğuna ekliyor; bu nedenle kapsam ayrıştırması çözülmüş sayılmaz.
- Tasarımda sabit renk/düğme/kart zorunluluğu güncel anayasada yok. Korunacak görsel kullanılabilirlik koşulları: açık tema seçimi, Sistem takibi, kontrast, adlandırılmış kontroller, klavye odağı, ≥36px dokunma hedefi, azaltılmış hareket, --app-h ve --safe-b.
- Kabuk tokenları üretilen proje iframe'ine taşınmamalı. Tema kataloğu örnekleri kabuk temasından bağımsız kalmalı.
- Mevcut “Efor” kisa/dengeli/ayrintili değerleriyle yanıt ayrıntısını değiştiriyor. Bu gerçek sağlayıcı reasoning effort sözleşmesi değil; arayüz ve API'de ayrı alan gerekir.
- OpenAI GPT-5+ için max_completion_tokens uyarlaması var. Yeni model desteği, katalogda sunulan tam kimliği korumalı; GPT-6.2 Sol için uydurma kimlik veya başka modele sessiz eşleme yapılmamalı.

## Açık PR envanteri

Durum anlık GitHub metadata gözlemidir; çakışma nedeni dosya bazında çözülmeden birleştirme kararı verilmez.

| PR | Konu | Taban | Gözlem / Spectrum ile ilişki |
| --- | --- | --- | --- |
| [203](https://github.com/nikocan/gitmapsite/pull/203) | Spectrum Foundation | develop | Taslak; tek index.html, 29 ek satır. Testler çalıştırılmamış. Tema motoru ayrıştırması içermiyor. |
| [202](https://github.com/nikocan/gitmapsite/pull/202) | Kapak oyun prototipi | develop | Birleştirilebilir görünüyor; oyun dosyaları korunmalı, sürüm notu çakışması gözetilmeli. |
| [198](https://github.com/nikocan/gitmapsite/pull/198) | Çoklu cihaz tuvali ve sürükleme | develop | Çakışmalı. Stüdyo yeniden tasarımında katman, undo/redo, kaynak taşıma, izinli stil kontrolleri karşılaştırılmalı. |
| [183](https://github.com/nikocan/gitmapsite/pull/183) | Ajan model yönlendirmesi | develop | Çakışmalı. Sağlayıcı+model seçimini çalışma kaydına taşıma korunmalı. |
| [180](https://github.com/nikocan/gitmapsite/pull/180) | Uzman modüller | develop | Çakışmalı taslak. 12 modül, açık seçim önceliği, lisans ve kaynak kayıtları; mevcut expertise sistemiyle birlikte değerlendirilmeli. |
| [165](https://github.com/nikocan/gitmapsite/pull/165) | LM Studio Cloud | develop | Çakışmalı; mevcut develop'ta bağlantı ve pilot belgeleri var. Kopya entegrasyon yapılmamalı. |
| [157](https://github.com/nikocan/gitmapsite/pull/157) | Stüdyo araç çubukları | develop | Çakışmalı; tek cihaz seçicisi ve tuvali örtmeyen araçlar regresyon koşulu. |
| [148](https://github.com/nikocan/gitmapsite/pull/148) | Sağ araç çubuğu | develop | Çakışmalı; yerleşim tercihleri ve taslak korunmalı. |
| [131](https://github.com/nikocan/gitmapsite/pull/131) | OpenAI hesap/model doğruluğu | develop | Çakışmalı; açık hesap seçimi, kişisel hesapta durma ve gerçek model raporlama kritik. |
| [125](https://github.com/nikocan/gitmapsite/pull/125) | Kaynak aktarım yaması | develop | Çakışmalı taslak; eski tabana ait transfer yaması körlemesine uygulanmaz. |
| [116](https://github.com/nikocan/gitmapsite/pull/116) | iOS menü yüksekliği | develop | Çakışmalı; --app-h koşulu geçerli. |
| [101](https://github.com/nikocan/gitmapsite/pull/101) | Tam sayfa sohbet | develop | Çakışmalı; mevcut sohbet/stüdyo geçişiyle karşılaştırılmalı. |
| [87](https://github.com/nikocan/gitmapsite/pull/87) | Beceri/çalışma alanı pilotu | main | Çakışmalı, eski taban. AUTO_SKILLS pilotu ve onay revizyonu doğrulamaları; bütünü ana dala taşınmaz. |
| [69](https://github.com/nikocan/gitmapsite/pull/69) | Beceri detay zemini | main | Çakışmalı; diyalog opaklığı regresyonu. |
| [66](https://github.com/nikocan/gitmapsite/pull/66) | GT sektör başlangıçları | main | Birleştirilebilir görünüyor; ayrı GT akışı korunmalı. |
| [44](https://github.com/nikocan/gitmapsite/pull/44) | Eski çıktı koruması/yerleşim | main | Çakışmalı; mevcut güvenli çıktı ve dil akışları üzerinden değerlendirilir. |
| [1](https://github.com/nikocan/gitmapsite/pull/1) | Görsel düzenleyici | main | Çakışmalı; mevcut DesignScene ile işlev karşılaştırması gerekir. |

17 açık PR: 14 çakışmalı, 3 birleştirilebilir olarak raporlandı. Bu denetim hiçbir PR'ı kapatmaz, birleştirmez veya onaylamaz.
#203, #198, #183, #180, #131 ve #87'nin kod yamaları ayrıca okundu; diğer PR'ların açıklama ve metadata denetimi yapıldı.

## Bağımsız geliştirme paketleri

Her paket güncel develop tabanlı ayrı dal/PR, Türkçe sürüm notu ve gerçek doğrulama kaydıyla teslim edilir. Paketlerin eşzamanlı index.html sürüm düzenlemeleri entegrasyonda tekrar doğrulanır.

1. **Denetim:** bu belge. Ürün tamamlanması değildir.
2. **Spectrum motoru:** tema/token/bileşen sınırları, CSS yükleme ve bağımlılık envanteri, tek Motion Engine. Eski katmanları silmeden önce kapsama ve hesaplanan stil karşılaştırması.
3. **Ana sayfa ve katalog:** [Adobe Firefly](https://www.adobe.com/products/firefly.html) referanslı yaratım girişi, Keşfet/şablon/tema/beceri/efekt sayfaları; arama, filtre ve mevcut başlangıç eylemleri korunur.
4. **Smart Sidebar:** bağlamsal proje ve oturumlar, arama, daraltma, klavye, hesap ve role göre doğru gezinme. Çalışan/bitmiş/hatalı durumlar yalnız renkle verilmez.
5. **Magic Workspace ve Stüdyo:** tek proje bağlamında sohbet, canlı önizleme, kod, form ve tasarım; panel geçişlerinde iframe/form/scroll/taslak/model ve kaydetme durumu korunur. #198 işlevleri karşılaştırılır.
6. **Model uyarlaması:** mevcut sağlayıcı kataloğundan tam model kimliği; ayrı reasoning effort alanı; kişisel hesapta sessiz yedek yok; istek ve gerçek model kaydı. Gerçek sağlayıcı testi ayrıca raporlanır.
7. **Güvenli uzmanlık:** mevcut skills/expertise ve #180/#87 karşılaştırması; açık seçim ve kapatma önceliği, bütçe, lisans, kaynak, güvenilmeyen araştırma metni, onay revizyonları, yetki reddi ve kayıt.
8. **Entegrasyon kabulü:** telefon/tablet/masaüstü, API, performans ve güvenlik sonuçları. Başarılı kontroller sürüm notuna yazılır; kalanlar açıkça listelenir.

## 6.58 uygulama paketi

| Ekran | Yapılan düzenleme | Kabul ölçütü |
| --- | --- | --- |
| Genel kabuk ve Stüdyo araçları | Eski alt çizgi, gölge ve kapsül kuralları kaynakta değiştirildi. Ortak mavi eylem rengi, dolgulu seçim ve tek klavye odak halkası. | “Metni düzenle”, cihaz seçimi, çalışma sekmeleri ve menülerde seçili durum okunur. Klavye odağı görünür. |
| Tasarım galerisi, Şablonlar ve Temalar | Yeni arka planlar, daha geniş gerçek ekranlar, görünüm ayarları açılır bölümde. Telefonda tek sütun. | Örnek türü, filtreler, tema karşılaştırması, canlı önizleme ve Stüdyo’da açma işlevleri kullanılabilir. |
| Bağlantılar ve katalog menüsü | İçerik üstünde kompakt gezinme. İkincil bölümler menüde. Arama ve durum filtreleri yakın konumda. | Küçük ekranda içerik taşmaz. Hesap, bağlantı ve yetki durumları açıkça okunur. |
| Sohbet, Stüdyo, Tasarım ve Kod | Model, ekler, ses ve gönderme ortak istem satırında. Stüdyo istek türü aynı satırda. Tuval başlığındaki tekrar kaldırıldı. | Mod, model, taslak ve önizleme durumu görünüm geçişlerinde korunur. Azaltılmış harekette kontrollere animasyon uygulanmaz. |
| Akış ve sağ panel | Plan, yürütme, kontrol bekleme, tamamlanma, hata ve durdurma renk, simge ve metinle gösteriliyor. | Durumlar gerçek çalışma kayıtlarından gelir. Bağlantısı kesilen iş yürütülüyor görünmez. |

Fiziksel iPhone/Safari, gerçek sağlayıcı bağlantıları ve çoklu cihaz tuvali ana planın açık doğrulama ve geliştirme konularıdır.

## Kabul ve yayın kapısı

- Her kaynak PR'ı: node tools/rules-check.mjs origin/develop HEAD ve node --test server/*.test.mjs.
- İlgili arayüz mantık testleri, gerçek tarayıcıda 390/768/1440px (gerektiğinde 320px), açık/koyu/sistem, azaltılmış hareket, klavye ve yatay taşma.
- Proje ve sohbetin hesap değişiminde izolasyonu; aynı projede panel/cihaz geçişinde durum sürekliliği.
- Yönetim API'lerinde girişsiz 401, üye 403, yönetici 200; yetki/limit/izin süresi ve riskli yayın onayı.
- Gerçek sağlayıcı erişimi olmadan sahte sağlayıcı sonucu canlı GPT-6.2 Sol testi olarak yazılmaz.
- Performans için taban ve aday aynı koşullarda ölçülür: istek/varlık boyutu, yüklenme ve etkileşim süreleri; Motion Engine görünmez sekmede durmalı, kare başına en fazla bir pointer güncellemesi.
- Ekranlar validation/screens/<paket> altında; sonuçlar başarısız/atlanmış kontrolleri de içerir.
- Bu belge hazırlanırken Cloud ortamı starting durumundaydı; yerel test, ekran görüntüsü veya canlı doğrulama yapıldığı iddia edilmez.
- Yayın develop → test → insan onaylı Actions → main. Test edilmemiş değişiklik canlıya alınmaz.
