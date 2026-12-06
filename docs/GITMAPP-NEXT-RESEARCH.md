# Geliştirme araçları ve tasarım teknolojileri

6 Aralık 2026. İnceleme ürünlerin resmi belgeleri, yayın notları ve paket sahiplerinin kayıtlarıyla sınırlı. Web hizmetleri için sabit bir sürüm yayımlanmadığında bağlı belge esas alındı. Özellikler hesap ve üründe seçilen ortama göre değişebilir.

## Ürün çalışma biçimleri

| Ürün | İstem, model ve ajan | Çalışma yüzeyi, kod ve işlem akışı | Entegrasyon, doğrulama ve yayın |
| --- | --- | --- | --- |
| OpenAI Codex | Doğal dil görevleri, model ve çalışma ortamı bağlamı. CLI sürümü v0.174.0. | Yerel veya bulut çalışma alanında dosya ve terminal. İşlemler, diff ve gizlilik sınırları görevle ilişkilidir. | Git tabanlı inceleme, test komutları, MCP yapılandırması. [Codex belgeleri](https://learn.chatgpt.com/docs) · [CLI sürümü](https://github.com/openai/codex/releases/tag/rust-v0.174.0) |
| ChatGPT | Sohbet ve Canvas üzerinden metin ve kod düzenleme. | Yan tuvalde seçim, odaklı düzenleme ve sürüm geçmişi. | Canvas’taki üretim ve düzenleme yaklaşımı örnek alındı. [Resmî Canvas incelemesi](https://openai.com/index/introducing-canvas/) |
| Claude Code | Terminal, IDE, masaüstü ve tarayıcıda proje bağlamıyla çalışan kod ajanı. v2.1.337. | Depoyu okuma, dosya düzenleme, komut çalıştırma ve izin istemleri. | Git iş akışları ve MCP. [Belgeler](https://code.claude.com/docs/en/overview) · [Sürüm notu](https://github.com/anthropics/claude-code/releases/tag/v2.1.337) |
| Cursor | Sürüm notlarında ajan ve düzenleyici değişiklikleri izleniyor. | Eski Cursor Agent adresi başka bir ürün belgesine yönlendi. Bu sayfadan özellik aktarılmadı. | Özellik bazlı doğrulama için yeni resmi belge ve erişim gerekli. [Cursor sürüm notları](https://cursor.com/changelog) |
| Google Antigravity | Ajan desteği, düşünme denetimi ve çoklu ajan orkestrasyonu ürün belgelerinde yer alıyor. | Ürün görev yüzeyleri ayrı. Tarayıcı düzeyindeki özellikler bu incelemede sınanmadı. | Ürün yüzeyi ve sürüm ayrımı resmi katalog üzerinden izlenir. [Antigravity belgeleri](https://antigravity.google/docs/overview/) |
| Gemini | Canvas’ta istemden uygulama, oyun veya görsel içerik prototipi. | Etkileşimli tuvalde metin, kod ve uygulama çıktılarıyla çalışır. | Ürün yüzeyi prototiplemeye örnek alındı. [Gemini Canvas](https://gemini.google/overview/canvas/) |
| Lovable | Doğal dil ile tam yığın geliştirme. | Önizleme, görsel düzenleme ve gerçek kod. | GitHub ve yayın belgeleri. Yönetişim ve üretim erişimleri çalışma alanına bağlı. [Lovable belgeleri](https://docs.lovable.dev/introduction/welcome) |
| Bolt | İstemden site veya uygulama oluşturmaya yönelik ürün akışı. | Yardım merkezi doğrulandı. Eski görsel seçim bağlantısı 404 verdi. | Veritabanı, barındırma ve yayın yardım konuları. [Bolt Yardım Merkezi](https://support.bolt.new/) |
| Replit Agent | Doğal dilden uygulama ve tasarım üretimi. | Çalışma alanı, canlı önizleme ve ajanla kullanıcı akışı testi. | Tarayıcı testi, değişiklik döngüsü ve Replit üzerinden yayın. [Agent](https://docs.replit.com/features/agent/overview) · [Uygulama testleri](https://docs.replit.com/fr/references/agent/app-testing) |
| v0 | Uygulama ve arayüz üretimine yönelik istem yüzeyi. | Önizleme ve tasarım dokümanları. Derin bağlantılar için adresler değişebilir. | Yayın ve bağlantı belgeleri ürün kataloğunda. [v0 belgeleri](https://v0.app/docs) |
| Windsurf | Cascade belgeleri artık Devin Desktop’ta “legacy” olarak işaretleniyor. | Modlar, bellek, kurallar, beceriler ve worktree desteği tarihsel olarak belgeleniyor. | MCP, hook ve iş akışı için güncel ürün sürümüne göre yeniden doğrulama gerekir. [Cascade belgeleri](https://docs.devin.ai/desktop/cascade) |
| Figma | Make ve yardımcı belgeler bu ortamda 403 döndürdü. | Resmî GitHub kuruluşu erişilebilir. Make ve tuvalin güncel kabulü bekliyor. | Bu inceleme Figma’ya güncel işlev veya sürüm atfetmiyor. [Resmî GitHub kuruluşu](https://github.com/figma) |
| Canva | Canva AI, istem, marka kiti, geçmiş tasarımlar ve şablonlarla başlangıç. | Görsel düzenleyici ve marka varlıkları. | Paylaşılabilir medya üretimine tasarım modeli. [Canva AI](https://www.canva.com/canva-ai/) |
| Framer | Site oluşturma istemi, tasarım ajanı ve tuval. | Üretim, tuvalde düzenleme ve önizleme birlikte sunuluyor. | Web sitesi yayını aynı yüzeyden yönetiliyor. [Framer AI](https://www.framer.com/ai/) |
| Webflow | Site ve tasarım için yapay zekâ işlevleri. | Görsel çalışma yüzeyi ve CMS odaklı ürün alanı. | Yayın ve site çalışma alanı. [Webflow AI](https://webflow.com/ai) |
| Adobe Firefly | İstemden görsel, ses ve video, sağlayıcı model seçimi. | Üretim ve medya düzenleme. | Görsel üretim ve medya inceleme için referans. [Adobe Firefly](https://www.adobe.com/products/firefly.html) |
| Higgsfield | Metin ve referansla medya üretimi, yaratıcı iş akışı ajanı. | Görsel, video ve ses ile düzenleme ve ölçekleme. | Web ve mobil yaratıcı çalışma biçimi. [Higgsfield AI](https://higgsfield.ai/) |

Gitmapp için ürün kararları şöyle sıralandı. İstem taslağı ve açık model seçimi panel geçişlerinde korunur. Görsel seçim canlı önizlemede yapılır, kaynak eşlemesi kullanıcıya görünür. Ajan paneli dosya, diff ve test sonucu gibi gerçekten oluşan kayıtları gösterir. Bağlantılar hesap ve izin kapsamına bağlanır. Telefonda araç ve önizleme ayrı çalışma yüzeyleri olarak açılabilir. Yayın kararı mevcut onay ve doğrulama adımlarını izler.

Ürün matrisi model seçimi, ajan, görsel öğe seçimi, canlı tarayıcı, yan panel, önizleme, dosyalar/depo, diff/etkinlik, tuval, mobil, MCP, test ve yayın açısından belgede gördüğümüz davranışları kaydeder. Sağ panel düzeni veya mobil cihaz davranışı belgelere dayanarak doğrulanamadığında deneyim kararı Gitmapp’in kendi prototipi ve gerçek tarayıcı kabulü üzerinden verilir.

## Kütüphane ve platform seçimi

Paket sürümleri npm `latest` kayıtlarının inceleme anındaki değerleridir. Aşağıdaki 14 kayıt için [OSV](https://osv.dev/) sorgusu doğrudan sürüm eşleşmesi döndürmedi. Transitif bağımlılık, kopyalanan bileşen ve hedef uygulama güvenlik denetimi seçim sırasında yapılmalıdır. Performans ve mobil kullanıma ilişkin notlar nitel değerlendirmedir. Ölçüm sonucu vermez.

| Teknoloji | Sürüm ve lisans | Uyum, bağımlılık ve maliyet | Gitmapp seçimi |
| --- | --- | --- | --- |
| [Three.js](https://threejs.org/) | `0.187.0` · MIT | JS ve WebGL, doğrudan runtime bağımlılığı bulunmuyor. GPU ve yük bütçesi mobilde ölçülmeli. | Gerçek 3B içerikte. |
| [React Three Fiber](https://github.com/pmndrs/react-three-fiber) | `9.8.2` · MIT | React 19 ve Three.js eş bağımlılıkları, React Native/Expo yolları. Sahne ve render maliyeti. | Uyumlu hedef React projesinde. |
| [GSAP](https://gsap.com/) | `3.15.1` · [Standart lisans](https://gsap.com/standard-license) | Çerçeveden bağımsız JS, doğrudan runtime bağımlılığı bulunmuyor. Kaydırma ve zaman çizelgesi mobilde ölçülmeli. | Karmaşık sekans ve lisans uygunluğu doğrulanınca. |
| [Motion](https://motion.dev/) | `15.0.1` · MIT | React 18/19 eş desteği ve framer-motion bağımlılığı. Paket boyutu ile animasyon bütçesi ölçülmeli. | React tabanlı karmaşık bölüm geçişlerinde. |
| [React Bits](https://github.com/DavidHDev/react-bits) | Repo lisansı GitHub’da `NOASSERTION` | React bileşeni başına kaynak, lisans ve bağımlılık doğrulanmalı. Mobil maliyet efektle değişir. | Bileşen bazında inceleme. |
| [Magic UI](https://github.com/magicuidesign/magicui) | CLI `0.1.6` · MIT | React odaklı bileşen kaydı. CLI Node araçlarına dayanıyor, kaynak ve hareket maliyeti bileşene göre. | Tek seçili bileşen için kaynak incelemesi. |
| [Aceternity UI](https://ui.aceternity.com/) | Ana site erişilebilir. Kurulum belgesi 403, tekil sürüm ve lisans teyidi bekliyor. | React, Tailwind ve Motion. Cihaz maliyeti kullanılan animasyona göre değişir. | Lisans ve kaynak bazında inceleme. |
| [shadcn/ui](https://ui.shadcn.com/) | CLI `4.24.1` · MIT | React/Tailwind odaklı kopyalanan kaynak. CLI bağımlılıkları hedef sayfanın paketine eşit değil. | Bileşen bazında değerlendirme. |
| [Radix UI](https://www.radix-ui.com/primitives) | React Dialog `1.3.2` · MIT | React 16.8–19 eş bağımlılığı ve ilgili Radix ilkel öğeleri. Temel etkileşim ve odak yönetimi. | React projelerinde diyalog ve menü. |
| [Tailwind CSS](https://tailwindcss.com/) | `4.3.5` · MIT | Derleme zamanı CSS aracı. Temel kabuk derleme gerektirmiyor. Çıktı ve tarayıcı desteği ayrıca doğrulanır. | Var olan hedef derleme düzeniyle. |
| [Lenis](https://github.com/darkroomengineering/lenis) | `1.3.30` · MIT | JS. Kare başına iş ve mobil kaydırma davranışı ölçülmeli. | Kaydırma etkisi açıkça gerekli olduğunda. |
| [Lottie](https://github.com/airbnb/lottie-web) | lottie-web `5.13.0` · MIT | Canvas/SVG oynatma. Öğe ve veri büyüklüğü mobil performansı etkiler. | Optimizasyonu yapılmış vektör animasyonları. |
| [Rive](https://github.com/rive-app/rive-react) | React Canvas `4.42.0` · MIT | React 16.8–19 ve Rive Canvas. Veri ve runtime yükü cihazda ölçülmeli. | Durum makineli etkileşim gerektiğinde. |
| [WebGL](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API) | Tarayıcı standardı, WebGL 1/2 | GPU ve cihaz özelliği gerekli. Uygun geri dönüş gerekir. | Gerçek 3B sahnelerde. |
| [SVG](https://developer.mozilla.org/en-US/docs/Web/SVG) | Tarayıcı standardı | Ölçeklenen vektör. Harici SVG güvenilmeyen giriş olarak doğrulanır. | İkon ve şema için. |
| [CSS View Transitions](https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API) | Tarayıcı API’si | Uygulama desteğine göre kademeli etkinleştirme ve azaltılmış hareket. | Uyumlu rotalarda doğal geçiş. |
| [Playwright](https://playwright.dev/) | `1.65.2` · Apache-2.0 | Test araç zinciri ve ayrı tarayıcılar. Uygulama paketine eklenmez. | İşlevsel ve çok boyutlu kabul. |
| [axe-core](https://github.com/dequelabs/axe-core) | `4.14.1` · MPL-2.0 | Erişilebilirlik test motoru. Klavye ve ekran okuyucu kontrolleri ayrıca yapılır. | Tarayıcı kabulünde otomatik tarama. |
| [Lighthouse](https://developer.chrome.com/docs/lighthouse/overview) | `13.7.0` · Apache-2.0 | Chrome ve Node ile test. Ölçümler tarayıcı, veri ve ağ koşullarına bağlı. | Üretime yakın ortamda performans ölçümü. |

İkonlarda depodaki Lucide/Phosphor lisans kayıtları ve mevcut `Icon` bileşeni başlangıçtır. Tabler 3.55.0 (MIT) aday olarak incelendi. Yeni ikon paketi eklenmedi. [Lucide](https://lucide.dev/) · [Phosphor](https://phosphoricons.com/) · [Tabler](https://tabler.io/icons)

İlk Stil Stüdyosu paketi yerleşik CSS, HTML kontrolleri ve mevcut React/htm altyapısını kullanıyor. Hafif görünüm geçişleri için dış animasyon paketi gerekmiyor. Önceki YouTube çalışmasının depo kaydı video adreslerini içermiyor. Bu inceleme ilgili kütüphaneleri resmi paket ve depo kaynaklarından ele aldı. [Önceki üretim denetimi](URETIM-AKISI-DENETIMI.md)
