# Stüdyo yerleşim ve etkileşim kuralları

Bu kurallar Gitmapp’in Stüdyo kabuğu içindir. Üretilen proje kendi tasarımını korur.

## Öncelik ve gezinme

- Kullanıcının doğrudan istediği cihaz ve yeni sekme eylemleri, Önizleme ve Tasarım’da aynı sırada ve tek dokunuşla çalışır. Telefon 390, tablet 768, masaüstü 1280 CSS pikseli kullanır. Sığdır, cihaz sınırını kaldırır.
- Çalışma görünümleri üst sırada, açık görünüme ait eylemler alt sırada kalır. Kutu simgesi diğer çalışma görünümlerini, üç nokta mevcut görünümün ek işlemlerini açar.
- Seç düğmesi açıkken öğeler seçilir. Düğme kapatıldığında sayfada gezinilir. Bekleyen değişiklikleri silmeden önce kullanıcıya sorulur.
- Sol menüde Ana sayfa, Keşfet ve Projeler görünür. Saha temsilcisinin özel kısayolu korunur. Daha fazla içindeki sayfalar aramada da bulunur. Yetkili yönetim menüsü ayrı kalır.
- Kısayol sırası bir kullanım sıklığı ölçümü içermez. Yeni bir kalıcı düğme eklemeden önce mevcut bir eylemi tekrar edip etmediğini ve dar genişlikte kapladığı alanı kontrol et.

## Alan paylaşımı ve kapatma

- Yerleşim, menü ve sohbet açıldıktan sonra çalışma bölmesine kalan gerçek genişliğe göre değişir. Bölme 768 pikselden dar olduğunda tuval ve Özellikler alt alta, tam genişlikte yerleşir. Sağda boş sütun kalmaz.
- Daha geniş bölmede Özellikler sağda en az 288 piksel, tuval en az 390 piksel kullanır. Kayıtlı panel ölçüsü bu sınırları aşamaz. Sürükleme yönü ve yerleşim aynı CSS kuralını izler.
- Dokunma hedefi normalde 44, en dar durumda en az 36 pikseldir. Metin kalkarsa erişilebilir ad ve klavye odağı kalır. Seçim yalnız renkle anlatılmaz.
- Ek menü boşluk olan yöne açılır. Ekrana sığmayan seçenekler menünün içinde kaydırılır. Escape önce açık menüyü, sonra Özellikler panelini kapatır ve odağı açan düğmeye döndürür.
- Çalışma alanını gizlemek tasarımı silmez. Taslağa kaydet çıktıyı önizlemeye döndürür. Yeni sekme kaydetmeden mevcut tasarımı ayrı, kısıtlı bir çerçevede açar.
- Cihaz ve görsel geçişleri sayfanın çerçevesini yeniden kurmamalı. Deneme formuna yazılan metin geçişten sonra korunmalı.

## Değişiklik kontrolü

`server/studio-seven.test.mjs` otomatik testlerde cihaz kısayollarını ve tüm sayfa seçildiğinde açık Özellikler panelinin geometrisini denetler.

`tools/acceptance/v853-studio-layout.mjs` örnek mağaza ile Chromium ve WebKit üzerinde çalışır. Playwright, yerel React 18.3.1, ReactDOM 18.3.1 ve htm 3.1.1 dosyaları gerekir. `GIT8_CDN_DIR` bu üç dosyanın klasörünü gösterir.

```sh
node tools/acceptance/v853-studio-layout.mjs
GIT8_IPAD_WEBKIT=1 node tools/acceptance/v853-studio-layout.mjs
```

320, 390, 834, 1194 ve 1600 pikselde açık ve koyu görünümü, iki tablet yönünü, menü sınırlarını, panel kapatmayı, cihaz seçimini, görsel geçişini, form verisini ve yeni sekmeyi kontrol et. Fiziksel cihazda ekran klavyesi, iPad bölünmüş ekran ve ana ekrandan açılan uygulamayı ayrıca doğrula.
