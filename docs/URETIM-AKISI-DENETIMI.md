# Tasarım becerileri ve üretim akışı

6 Aralık 2026 · `design-intelligence-engine-v1`

Denetimin kaynağı önceki Gitmapp sohbetindeki YouTube incelemesi özeti, Spectrum kaynak denetimi ve geliştirme dalındaki koddur. Erişilebilen özette özgün video adresi yer almıyor. Aşağıdaki durumlar bu yüzden video başına atıf yerine Gitmapp’te görülen uygulama ve test kanıtını esas alır. [Önceki inceleme](https://chatgpt.com/c/6b15906e-1f68-83eb-87a6-bbab0d2da7bf), [Spectrum kaynak denetimi](https://github.com/nikocan/gitmapsite/blob/codex/spectrum-source-audit/docs/SPECTRUM-MASTER-DEVELOPMENT.md)

## Kazanılan beceriler

| Beceri | Kodda doğrulanan davranış |
| --- | --- |
| Görsel yön seçimi | Cinematic Experience, Liquid Experience, Editorial Luxury, Creative Playground, Intelligent Business ve Spatial Future arasından isteğe uygun öneri sunulur. Güncel stil isteği önce gelir. |
| Sektöre göre başlangıç | Dokuz sektör profili mevcut katalogdaki başlangıç örneğiyle eşleşir. Örneğin otel web sitesi `94-web`, oda galerisi ve müsaitlik çağrısı önerir. Şablon kimliği üretim bağlamında referans olarak kullanılır. |
| Görselle yönlendirme | Stüdyo ekli görseli yerleşim çizimi, stil veya içerik olarak kullanabilir. Stil görselinden renk paleti çıkarabilir. |
| Hareket ve teknoloji seçimi | Stüdyo tek dosyalık HTML için CSS ve tarayıcı API’leri önerir. Kod Ajanı proje bağımlılıkları uygunsa Motion, Framer Motion, GSAP, Three.js veya React Native önerir. Efekt kataloğundaki örnek hareketler düzenlenebilir isteğe dönüşür. |
| Birlikte planlama | Tasarım kararları, kısa gerekçeler, varsayımlar ve kabul kontrolleri konuşmada görülebilir. Önemli bir karar eksikse kullanıcı yanıtlar. Seçili öğe ve son düzenlenen plan üretime aktarılır. |
| Önizleme ve kanıta dayalı düzeltme | Açık önizlemede boş ekran, JavaScript hatası, yatay taşma ve ölçülebilen metin kontrastı gibi sinyaller kontrol edilir. Düzeltme sonucunun raporu, ilk ölçümle aynı önizleme boyutunda ve temada hazırlanır. |

React Bits, Aceternity UI, Magic UI, shadcn/ui, Lenis ve Rive önceki özette aday olarak geçiyor. Bu araçlar için otomatik kurulum, kütüphanelere özel üretim ve çalışır çıktı kanıtı bekliyor. Three.js ve GSAP için mevcut kanıt bağlama göre teknoloji önerisi seviyesinde. Playwright, Gitmapp’in kabul testlerinde kullanılıyor. [Tasarım motoru](DESIGN-INTELLIGENCE.md), [Creative Collection](https://github.com/nikocan/gitmapsite/tree/spectrum-creative-collection-v1)

## Bir istek sonuca nasıl ilerler?

1. **İsteği anlama.** Stüdyo son isteği, ürün türünü, proje hedefini, ekli görselleri ve seçili öğeyi değerlendirir. Hızlı modda açık değişiklik isteği üretime gider. Planlı mod ve tasarım seçeneklerini açıkça isteyen istekler önce plan kartına gider. Ajan modu düzenlenebilir bir adım listesi çıkarır.
2. **Tasarım kararı ve onay.** Önerilen sektör, stil, bileşen ve teknoloji planı besler. Kullanıcı gerekçeyi sorabilir, açık kararı yanıtlayabilir ve adımı düzenleyebilir. Açık onaydan sonra son plan uygulanır.
3. **Üretim ve dosya kontrolü.** Stüdyo yeni uygulamada tek dosyalık HTML üretir. Mevcut projede uygun olduğunda değişen parçaları uygular. Dosya bütünlüğü ve JavaScript sözdizimi kontrol edilir. Önizleme için uygun olmayan çıktı çalışan sürümün yerini almaz.
4. **Canlı önizleme ve yeniden ölçüm.** Tarayıcı önizlemesindeki sinyaller raporlanır. Kullanıcı ölçülen sorunların düzeltilmesini isteyebilir. Otomatik düzeltme açılmışsa kritik boş ekran ve JavaScript hatalarında bir deneme başlar. Aynı HTML bu oturumda sohbet mesajlarıyla yeniden otomatik düzeltmeye girmez. Yeni taslak aynı boyutta ve temada yeniden ölçülür. Önceki ve sonraki bulgu sayıları işlem kaydına eklenir.
5. **İnceleme ve yayın.** Kullanıcı önizlemeyi kontrol edip çalışmayı kaydedebilir. Kod Ajanı dal, CI ve onaylı yayın adımlarını izler. Ürün akışlarını tıklayarak doğrulama, ekran görüntüsü karşılaştırması ve sağlayıcıyla canlı kabul testi ayrı geliştirme maddeleridir. [Stüdyo planlama](STUDYO-PLANLAMA.md), [Kod Ajanı geliştirme modu](GELISTIRME_MODU.md)

Replit’ın tarayıcı testi yaklaşımında ajan gerçek kullanıcı akışlarını çalıştırıyor ve sonuçları düzeltmeye bağlıyor. Gitmapp’te bu geliştirme, mevcut önizleme denetiminin ölçüm ve düzeltme adımlarını birbirine bağlar. Düğme, form ve gezinme senaryolarının otomatik yürütülmesi bir sonraki doğrulama düzeyidir. [Replit App Testing](https://docs.replit.com/fr/references/agent/app-testing)

## Doğrulama

- `node --test tools/acceptance/v6278-preview-qa.test.mjs` önizleme raporunun çerçeveye ve sürüme bağlanmasını, eski raporların elenmesini ve karşılaştırma koşullarını doğrular.
- `tools/acceptance/v6540.mjs` gerçek Chromium önizlemesi ve yerel test yanıtlarıyla yeniden ölçümü, kalan bulguların raporlanmasını ve tek otomatik denemeyi sınar.
