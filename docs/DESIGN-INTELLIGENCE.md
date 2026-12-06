# Design Intelligence Engine

Stüdyo plan ve üretim ile Kod Ajanı, mevcut uzmanlık altyapısı üzerinden tasarım önerisi alır. Öneri, `design-intelligence/interface` becerisi seçildiğinde ve karakter bütçesinde yer kaldığında `designPlan` alanına yazılır.

## Tasarım seçimi

Motor mobil uygulama, web sitesi, oyun ve işletme arayüzü için farklı bileşenler önerir. Sektör eşleştirmesi mevcut katalogdaki dokuz başlangıç profiline bağlanır. Örneğin `94-web` otel web sitesi örneğidir. Şablon kimliği referans olarak döner. Stüdyo bu öneriyi plan ve üretim bağlamında kullanır.

Altı görsel yön bulunur. Cinematic Experience, Liquid Experience, Editorial Luxury, Creative Playground, Intelligent Business ve Spatial Future. Son istekteki açık görsel yön, proje amacı ve sektörün varsayılanına göre önceliklidir. Kayıtlı proje tercihi ile kullanıcının seçtiği şablon öneriden önce gelir. Mevcut Stüdyo projesinde kullanıcı görsel bir yön istediğinde öneri yalnız düzenlenen bölümle sınırlanır.

## Teknoloji seçimi

Stüdyo tek dosyalı HTML çıktısına CSS ve yerleşik tarayıcı API’leri önerir. Kod Ajanı deponun kökündeki `package.json` dosyasında bildirilen paketlerden tasarıma uygun olanı seçebilir. Uygun bağlamlarda React Native, Motion, Framer Motion, GSAP ve Three.js desteklenen önerilerdir. Ajan hedef uygulamada sürümü, uyumluluğu ve lisansı doğrular. Öneri paket kurulumu, dosya çalıştırma veya yayın yetkisi vermez.

## Görsel doğrulama

Üretilen projeyi 390, 768 ve 1440 CSS pikselde gerçek ekran görüntüleriyle kontrol et. Klavye gezinmesini, kontrastı, hareket azaltma tercihini, taşmayı, temel işlevleri ve performansı doğrula. Yapılmamış kontrolleri belirt. Canlı yayın mevcut onay ve test kapılarını izler.

## Çözümleme örneği

`POST /api/expertise/resolve` isteği model çağrısı gerektirmez.

```json
{"prompt":"Liquid Glass otel web sitesi","kind":"site","selection":"auto"}
```

`selection: false` önerileri kapatır. Açık paket veya katman listesi otomatik eşleştirmenin yerini alır. Stüdyo plan kartı tasarım kararlarını ve gerekçelerini sohbette gözden geçirmeye açar. Düzeltme sonrası önizleme sinyalleri aynı boyut ve temada yeniden ölçülür. Ekran görüntüsü analizi ve kullanıcı senaryolarının otomatik işletilmesi sonraki geliştirme kapsamındadır. [Stüdyo planlama](STUDYO-PLANLAMA.md), [Üretim akışı denetimi](URETIM-AKISI-DENETIMI.md)
