# Gitmapp Next geliştirme kaydı

Stil Stüdyosu başlangıç ve proje uygulama paketleri [PR #253](https://github.com/nikocan/gitmapsite/pull/253) içinde. İlk denetim tabanı `2fb7c08` (v6.57.0) ve güncel kabul tabanı `e0d87c1` (v6.61.1).

## Kaynak ve ortam denetimi

| Kaynak | Gözlenen durum |
| --- | --- |
| `main`, `develop` | İkisi de `2fb7c08`. Tabanın GitHub Testler ve Canlıya Yayınla kayıtları başarılı. Canlı ana sayfa ve API v6.57.0 döndürdü. |
| Spectrum v6.51.0, [#211](https://github.com/nikocan/gitmapsite/pull/211) | `develop` dalına `6cc1fe3` ile birleştirildi ve güncel tabanın geçmişinde. Ev, yan menü, Magic Workspace, model seçimi ve uzmanlık yamaları tekrar açılmayacak. |
| Creative Collection, [#251](https://github.com/nikocan/gitmapsite/pull/251) | Açık. Baş `8baae94`. Taban tarafında 8, özellik tarafında 2 commit var. Ortak değişiklik alanı `spectrum/discovery.css` ve `spectrum/discovery.js`. Git deneme birleştirmesi temiz. Yeni ana sayfayla efekt davranışı birlikte sınanacak. |
| Next Workspace, [#252](https://github.com/nikocan/gitmapsite/pull/252) | Açık. Baş `51d6c25`. Taban tarafında 8, özellik tarafında 6 commit var. Değişiklik `spectrum/workspace.css`, `spectrum/workspace.js` ve `tools/acceptance/next-workspace.test.mjs` ile sınırlı. Git deneme birleştirmesi temiz. Statik kaynak seçimi sunuyor. |
| `design-intelligence-engine-v1` | Güncel tabanla aynı commit. Tasarım zekâsı, Stüdyo planı, önizleme düzeltme döngüsü ve ortak model seçimi tabanda mevcut. Ayrı bir birleştirme gerekmiyor. |
| Diğer açık işler | #203, #204, #207, #208 ve #210 aynı Spectrum alanlarını kapsıyor. #198 tasarım tuvalini, #180 beceri kataloğunu, #183 model yönlendirmesini etkiliyor. İlgili bölüm açılırken güncel diff karşılaştırılmalı. |
| Test ortamı | `dev.gitmapp.com/` herkese açık istekte 404 JSON döndürdü. `dev.gitmapp.com/api/health` v6.57.0 ile 200 döndürdü. Staging arayüzü ve aday sürüm orada doğrulanamadı. |
| Yayın altyapısı | `.github/workflows/ci.yml` Node 22 sunucu testlerini ve kural kapısını çalıştırıyor. `release-preflight.yml`, `sync-develop.yml` ve `release.yml` dal uyumu ve insan onaylı yayın akışını yönetiyor. Hostinger nginx ve systemd kurulumu `deploy/` altında. Üretim sunucusunda yönetim işlemi yapılmadı. |

### v6.61.1 üzerinde yeniden inceleme

- [#255](https://github.com/nikocan/gitmapsite/pull/255) birleşti. Tasarım kütüphanesi, ortak istem denetimleri, açılış efektleri ve kompakt tasarım tuvali güncel tabanda. Tabanın `v6580.mjs` katalog testi korundu ve Stil Stüdyosu testi `next-style-studio.mjs` adıyla taşındı.
- `main` ve `develop` aynı `e0d87c1` commit’inde. Masaüstü, tablet ve telefon önizleme sığdırması v6.61.1’de tabanda. Canlı HTML ve geliştirme sağlık ucu v6.61.1 döndürdü. Geliştirme arayüzünün kök yolu 404 dönüyor.
- [#254](https://github.com/nikocan/gitmapsite/pull/254) canlı öğe düzenleyicisini ayrı dalda ele alıyor. `spectrum/element-tools.js`, `spectrum/workspace.css` ve ilgili kabul testleri incelenecek. Canlı seçici ve kaynak seçici için açık PR’ların kapsamı çalışma alanı paketinde yeniden karşılaştırılacak.

### Mimari ve görsel borç

- `index.html` yaklaşık 2,5 MB ve 17 bin satır. React/htm bileşenleri, gezinme, Stüdyo, proje belleği ve uygulama stili aynı dosyada. Başta kabuk tokenları ve görünüm yönetimi, ardından gömülü eski CSS, en sonda katalog, referans arayüzü, Spectrum ve ana sayfa katmanları yükleniyor. Yeni işlev modülleri ayrı dosyada ve kapsamlı seçicilerle başlatılabilir.
- `catalog/workspace-appearance.js` kabuk tercihini yönetiyor. `spectrum/theme.js` aynı tercihi yayımlıyor. `spectrum/motion.js` görünürlük ve azaltılmış hareketi izliyor. Yeni proje tokenları yalnız Stil Stüdyosu örneğinde uygulanıyor ve dışa aktarılan `.next-project-theme` alanına ait.
- Güncel `AGENTS.md`, `CLAUDE.md` ve `brand/design-system/CLAUDE.md` görsel tercihleri zaten değiştirilebilir kabul ediyor. Yeni çalışma, sabit renk ve kart biçimi dayatmadan bu önceliği kullanır. Güvenlik, erişilebilirlik, veri ve yayın hükümleri aynı belgelerde yürürlükte.
- `DiscoveryExtras` varsayılan galeride kapalı bir ayrıntı alanından çağrılıyor. Dört eski katalog teması çalışan örneklerle kullanılabiliyor. Bu parçalar ve `catalog/corporate-ui.css` ile `catalog/dribbble-skin.css` gibi katmanlar çağrı yerleri bakımından incelenmeli. Kullanılmadığı doğrulanmış bir üretim bileşeni belirlenmedi. Eski görünüm kodu temizliği, rotalar ve eş zamanlı PR’lar karşılaştırıldıktan sonra yapılacak.
- `server/server.mjs` API/SQLite, kimlik, yönetici ve kullanıcı yayın uçlarını içeriyor. Uzmanlık, Core Agent, Kod Ajanı, bağlantı sağlık denetimleri ve model ilkesi ayrı sunucu modülleri kullanıyor. `docs/YETKI_CERCEVESI.md` dal yazımı, izin sınırları ve yayın onayları için kaynak. Sunucu testleri bu kodun davranışını denetler. Gerçek sağlayıcı hesabı ve ayrı staging verisiyle uçtan uca kabul açık.

## 39 bölümün durumu

Tabloda “Mevcut” doğrulanan taban davranışını, “Kısmi” açık kabul kapsamını, “Açık” geliştirme gereksinimini gösterir. Bu çalışma paketinde dosyası değişen bölümler ilk sütunda “Paket 1” olarak işaretlendi. Diğer satırlardaki yollar mevcut modülü tanımlar. Ortak test, ekran görüntüsü, commit, PR ve yayın kaydı alt bölümde yer alır. Bir satırda test belirtilmemişse o bölüm için yeni kabul testi yürütülmemiştir.

| No | Bölüm ve durum | Sorumlu modül · dosya | Bağımlılık, kanıt ve kalan işler |
| ---: | --- | --- | --- |
| 1 | Kaynak ve tasarım denetimi · Paket 1 | Bu belge, `GITMAPP-NEXT-RESEARCH.md` | Uzak dallar, açık ve birleştirilmiş PR’lar, CI, önceki rehberler, HTTP ve yerel tarayıcı incelendi. Eski CSS için sayfa bazlı kullanım ve temizleme listesi açık. |
| 2 | Next Design System · Paket 1–2, kısmi | `next-design/tokens.js`, `next-design/studio.css`, `index.html` | 15 karakter, ayrı açık/koyu paletler ve sistem tercihi. Palet, biçim ve hareket bağımsız birleştirilebiliyor. Tam kapsamlı bileşen tokenları ve diğer düzenleyicilere aktarım açık. |
| 3 | Düğme ve ikon sistemi · Paket 1, kısmi | `next-design/studio.js`, `next-design/studio.css`, `index.html` Icon | 14 düğme karakteri, ikonlu erişilebilir eylem, odak, hover ve basma. Split, bağlamsal, yıkıcı, yükleme ve hata örnekleri ile ikon yükleme açık. |
| 4 | Ana sayfa · Mevcut, kısmi kabul | `index.html` HomePage, `spectrum/home.css` | v6.57.0 giriş ekranı, istem, model, depo bağlamı ve kartlar 390/768/1440’ta Spectrum kabulü. Son projeler ve ek biçimlerin tam kabulü açık. |
| 5 | Navigasyon · Kısmi | `spectrum/sidebar.*`, `index.html` | Akıllı arama ve menü mevcut. Son bilgi mimarisi, panel boyutu ve sabitleme kabulü açık. |
| 6 | Sohbet ve istem · Kısmi | `index.html` HomePage ve Studio, `catalog/prompt-composer.css` | Yeni çalışma ve mevcut taslak korunuyor. @ ve / keşfi, ortak kaynak ekleme ve bağlam matrisi açık. |
| 7 | Next Workspace · Kısmi | `spectrum/workspace.*`, `index.html` Studio | Magic Workspace, form çıktıları ve v6.61.1 görünüm sığdırması kabulde geçti. #252 ve #254 seçici geliştirmelerini içeriyor. Sabit çalışma paneli ve tüm çıktı görünümlerinin kabulü açık. |
| 8 | Responsive platform · Paket 1, kısmi | `next-design/studio.css`, `tools/acceptance/next-style-studio.mjs` | Stil Stüdyosu 320/390/768/1024/1440. Uygulama geneli aynı genişliklerde tam tarama açık. |
| 9 | Live Browser · Açık | İzole tarayıcı hizmeti | Kullanıcı/proje izolasyonu, erişim politikası, ağ sınırı ve oturum yaşam döngüsü gerekli. |
| 10 | Point & Build · Kısmi | `spectrum/workspace.js`, #252 ve #254 | #252 taslak kaynak seçiciyi, #254 canlı öğe düzenleyicisini içeriyor. Güncel tabanla canlı çoklu seçim ve kaynak eşleme kabulü açık. |
| 11 | Design Studio · Kısmi | `index.html` tasarım görünümü, `catalog/design-activity.js` | Görsel ve tasarım seçenekleri mevcut. Canvas, katman, sürüm ve cihaz geçişlerinin ortak kabulü açık. |
| 12 | Code Studio · Kısmi | `index.html` Studio ve Kod Ajanı | Kod inceleme ve dal düzenleme altyapısı var. İzole terminal/build ve tutarlı diff kabulü açık. |
| 13 | Agent Timeline · Kısmi | `catalog/design-activity.js`, `server/agent-hub.mjs` | Gerçek işlem kayıtları ve Stüdyo durumu var. Kaynak, dosya, test ve yayın olaylarının ortak şeması açık. |
| 14 | Artifact Viewer · Kısmi | `spectrum/workspace.js`, Stüdyo çıktı yüzeyleri | HTML, kod, form ve medya görüntülenebiliyor. Belge/sunum düzenleme ve sürüm karşılaştırma kabulü açık. |
| 15 | Context Engine · Kısmi | `index.html` Studio kapsamı, `server/workspace-connectors.mjs` | Proje ve hesap kapsamı var. Çoklu kaynak ve ajanlar arasında sürümlü bağlam açık. |
| 16 | Design Intelligence Engine · Kısmi | `server/design-intelligence.mjs`, `DESIGN-INTELLIGENCE.md` | Sektör, görsel yön, bileşen ve teknoloji önerileri sunucu testinde var. Görsel analiz, onarım ve tasarım belleği açık. |
| 17 | Sektörel şablonlar · Kısmi | `catalog/sector-studio/`, `templates/` | Geniş sektör kataloğu mevcut. Özgün şablonların canlı akış, lisans ve test kanıtı tek tek doğrulanacak. |
| 18 | Component Studio · Kısmi | `elements/`, `index.html` UI Kitler | Mevcut katalog ve canlı örnekler var. Tekil düzenleme ve projeye güvenli aktarım açık. |
| 19 | Style Studio · Paket 1–2, kısmi | `next-design/`, `index.html` Temalar | Karakter birleştirme ve uyumlu açık taslağa geri alınabilir uygulama mevcut. Uyumlu projeler Forma ve tema sözleşmesini kullanan belgelerdir. Başka şablonlara uyarlama ve proje bazlı tema kütüphanesi açık. |
| 20 | Motion Engine · Kısmi | `spectrum/motion.js`, `spectrum/discovery.js`, `next-design/studio.css` | Etkileşim ve azaltılmış hareket var. #251’in yeni örnekleri bekliyor. 3B, WebGL, ses ve katalog kabulü açık. |
| 21 | Skill Marketplace ve Design Bag · Kısmi | `skills/`, `index.html` beceri kataloğu | Beceri kitaplığı mevcut. Sürümlü pazar ve sürükle-bırak tasarım çantası açık. |
| 22 | Core Agent · Kısmi | `server/core-agent.mjs`, `server/code-agent.mjs` | Mevcut yetki ve uzmanlık testleri çalışıyor. Tüm uzmanlar için paylaşılan bağlam, maliyet ve sonuç kabulü açık. |
| 23 | Model Gateway · Kısmi | `server/model-policy.mjs`, ortak ModelPicker | Açık model tercihi ve parametreler mevcut. Gerçek hesaplarda tüm sağlayıcıların ve hata politikasının kabulü açık. |
| 24 | MCP ve bağlantılar · Kısmi | `server/workspace-connectors.mjs`, Bağlantılar | Sağlık, yetki ve hesap testleri mevcut. Genel MCP kayıtları ve eksik servis adaptörleri açık. |
| 25 | GitHub entegrasyonu · Kısmi | `server/code-agent.mjs`, `tools/release-check.mjs` | Depo, dal, commit ve PR akışları var. Özellik-kullanıcı staging uçtan uca kabulü açık. |
| 26 | Veritabanı ve API · Kısmi | `server/server.mjs`, `server/*.test.mjs` | SQLite ve uygulama API’leri var. Genel proje veritabanı ve izole servis yaşam döngüsü açık. |
| 27 | İzole çalıştırma · Açık | Proje runtime | Kaynak/ağ/dosya sınırları, iş başına kimlik ve temizleme gerekli. |
| 28 | Hostinger · Kısmi | `deploy/`, bağlantı sağlık API’si | Yayın kurulumu ve bağlantı durumu mevcut. Dev arayüzü 404. Aday sürüm barındırmada bekliyor. |
| 29 | Proje hafızası · Kısmi | `index.html` Stüdyo kapsamı, `server/server.mjs` | Taslak, geçmiş ve hesap kapsamı mevcut. Tasarım tercihleri için proje bazlı sürüm ve kullanıcı yönetimi açık. |
| 30 | Auto Improve · Kısmi | Stüdyo önizleme denetimi, `docs/URETIM-AKISI-DENETIMI.md` | Aynı koşullarda yeniden ölçüm ve onaylı onarım var. Ortak kalite toplama ve kullanıcı senaryoları açık. |
| 31 | Görsel denetim · Kısmi | `tools/ui-audit.mjs`, canlı önizleme | Taşma, hata ve kontrast sinyalleri var. Referans görüntü analizi ve önce/sonra ekran karşılaştırma açık. |
| 32 | UX denetimi · Kısmi | `tools/acceptance/`, `tools/ui-audit.mjs` | İnsan akışları belirli kabul testlerinde var. Üretilen projeler için akış tanımlama ve otomatik yürütme açık. |
| 33 | Mobil testler · Paket 1, kısmi | `tools/acceptance/next-style-studio.mjs` | Beş genişlikte Chromium. Gerçek iPhone, Android ve tablet cihazları için kabul açık. |
| 34 | İşlevsel testler · Paket 1–2, kısmi | `tools/acceptance/next-style-studio.mjs`, `server/*.test.mjs` | Stil örneği, tema kaydı, indirme ve istem aktarımı. Forma’da görünüm, örnek sepet, sipariş ve geri alma. Canlı hesaplı işlev kabulü açık. |
| 35 | Performans ve erişilebilirlik · Paket 1, kısmi | `tools/acceptance/next-design.test.mjs`, `validation/spectrum/` | Yerleşik iki palette kontrast, taşma ve azaltılmış hareket kontrolleri. axe/Lighthouse ve cihaz performansı ölçümü açık. |
| 36 | Otomatik hata düzeltme · Kısmi | `catalog/studio-live.js`, `tools/acceptance/v6540.mjs` | Seçili önizleme sinyallerinde düzeltme davranışı var. Genel regresyon senaryosu ve onaylı geniş kapsam açık. |
| 37 | Güvenlik denetimi · Kısmi | `server/CLAUDE.md`, `docs/YETKI_CERCEVESI.md`, `server/*.test.mjs` | Yetki, ayırma ve yayın testleri var. Yeni tarayıcı ve çalıştırma hizmetlerinde savunma denetimi açık. |
| 38 | CI/CD ve yayın · Kısmi | `.github/workflows/`, `deploy/` | Taban CI ve yayın başarılı. Paket 1 inceleme, staging ve insan yayın onayını bekler. |
| 39 | Rollback ve son kabul · Kısmi | `tools/release-check.mjs`, `docs/GELISTIRME_MODU.md` | Dal yarışı ve atomik yayın testleri mevcut. Aday sürüm dev/canlı son kontrolü ve operasyonel geri alma tatbikatı açık. |

## Paket 1 · Stil Stüdyosu v6.58.0

- **Kod ve dosyalar.** `index.html`, `next-design/tokens.js`, `next-design/studio.js`, `next-design/studio.css`, `tools/acceptance/next-design.test.mjs`, `tools/acceptance/v6580.mjs`, `README.md` ve bu geliştirme kayıtları. Tema ayarı hesaba göre bu cihazda tutulur. CSS, `.next-project-theme` kapsamına uygulanır. Tasarım isteği mevcut Stüdyo istem alanına eklenir ve kullanıcı tarafından gözden geçirilir.
- **Commit ve PR.** `codex/gitmapp-next-design-system` dalı, `develop` hedefi. [Uygulama commit’i `7aa8d03`](https://github.com/nikocan/gitmapsite/commit/7aa8d03bf137128706a297eaea90ecac49404abc), [taslak PR #253](https://github.com/nikocan/gitmapsite/pull/253).
- **Başarılı testler.** 304 sunucu testi, 27 tasarım/Spectrum/yayın birim testi. `v6580.mjs` beş genişlikte geçti. `spectrum-discovery.mjs`, `v6540.mjs`, `v6550.mjs` ve `v6560.mjs` 390/768/1440 genişliklerinde geçti. `tools/ui-audit.mjs` Temalar için 390 ve 1440’ta sıfır araç bulgusu üretti.
- **Başarısız test ve açık hata.** Eski `spectrum-workspace.mjs` ilk `Çalışma` düğmesini beklerken zaman aşımına uğradı. Aynı hata değiştirilmemiş `2fb7c08` tabanında tekrarlandı. Güncel geliştirme dalındaki test giriş akışıyla v6.61.1 üzerinde yeniden çalıştırıldı ve geçti.
- **Ekranlar.** [320](../validation/screens/v6580/stil-studyosu-320.jpg), [390](../validation/screens/v6580/stil-studyosu-390.jpg), [768](../validation/screens/v6580/stil-studyosu-768.jpg), [1024](../validation/screens/v6580/stil-studyosu-1024.jpg), [1440](../validation/screens/v6580/stil-studyosu-1440.jpg).
- **Yayın.** Paket için staging/canlı yayın yapılmadı. Staging arayüzüne erişim ve mevcut onay kapısı gerekli. Son kabul 39 bölümün gerçek akışları ve yetkilendirmesi üzerinden ayrı ayrı kaydedilecek.

## Paket 2 · Karakter birleştirme ve projeye tema uygulama v6.62.0

- **Geliştirme.** `next-design/tokens.js` kaynak karakterin palet, biçim veya hareket grubunu alıyor. `next-design/studio.js` ve `studio.css` ilgili kontrolleri sunuyor. `index.html` uyumlu projede kapsam ve belge kontrolünden sonra yerel taslağı güncelliyor. Tema kaldırıldığında yalnız Stil Stüdyosu’nun eklediği CSS bloğu siliniyor.
- **Düzeltilen hata.** `catalog/template-theme.js` kapanış etiketinin konumunu özgün HTML üzerinden buluyor. Türkçe büyük İ içeren Forma kaynağında görünen bozuk kapanış etiketi giderildi ve tarayıcı kabulüne eklendi.
- **Kapsam.** Forma uyarlaması mevcut katalog taslaklarının paletini, yazı tipini, metin ağırlığını, aralıklarını, köşelerini ve temel kontrollerini düzenliyor. Sözleşmeyi kullanan diğer belgelerde bileşenler kendi değişkenlerini tüketiyor. Kullanıcı açık projesini Temalar’da adıyla görüyor. Uyumsuz projeler için düzenlenebilir Stüdyo isteği kullanılabiliyor.
- **Commit ve PR.** [Uygulama commit’i `287466f`](https://github.com/nikocan/gitmapsite/commit/287466f), [v6.61.1 eşitlemesi `dc7e828`](https://github.com/nikocan/gitmapsite/commit/dc7e828) ve [PR #253](https://github.com/nikocan/gitmapsite/pull/253).
- **Doğrulama.** 304 sunucu ve 29 tasarım/Spectrum/yayın testi geçti. Stil Stüdyosu 320, 390, 768, 1024 ve 1440 pikselde çalıştı. Forma’nın temalı sipariş akışı ve temayı kaldırdıktan sonra sipariş kaydının korunması 390 ve 1440’ta doğrulandı. Tabanın katalog, önizleme sığdırma ve Spectrum çalışma alanı testleri geçti.
- **Ekranlar.** [Stil Stüdyosu 390](../validation/screens/v6620/stil-studyosu-390.jpg), [Stil Stüdyosu 1440](../validation/screens/v6620/stil-studyosu-1440.jpg), [Forma 390](../validation/screens/v6620/forma-tema-390.jpg), [Forma 1440](../validation/screens/v6620/forma-tema-1440.jpg).
- **Yayın.** Staging arayüzü 404 dönüyor. Bu paket inceleme, erişilebilir staging ortamı ve yayın onayı bekliyor.
