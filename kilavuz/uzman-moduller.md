# Gitmapp uzman modülleri

Bu katalog, GitHub'daki açık kaynak depoları Gitmapp'e nasıl bağlayacağımızı ve hangi görevlerde kullanacağımızı tanımlar. Kaynak depoların kodu Gitmapp'e kopyalanmaz. Yönetici seçtiği beceriyi GitHub'dan tarar, lisansını görür, Gitmapp'in Türkçe beceri biçimine uyarlar ve aday sürümü testten geçirir.

Katalog: [catalog/expert-modules.json](../catalog/expert-modules.json)

## Yönetici olarak kurulum

1. Yönetim → Beceriler → Topluluk becerileri bölümünü aç.
2. GitHub deposunun adresini seçilen modülün `sourceUrl` alanından al.
3. **GitHub'dan tara** akışına depo adresini ver. Gitmapp `POST /api/admin/skills/import/scan` ile `SKILL.md`, `skills/` ve ilgili ajan becerisi dosyalarını arar.
4. Bulunan dosyaları, kaynak adresini ve lisans bilgisini kontrol et.
5. Uygun dosyaları seçip içe aktar. Gitmapp metni Türkçe, en fazla 1.800 karakterlik üretim becerisine uyarlar.
6. Aday beceriyi test et. Söz dizimi hatası, mobil taşma veya uygulanabilir kural bulunmuyorsa yayınlama.
7. Yayındaki beceri Stüdyo'daki **Beceriler** seçicisinden seçilebilir. Kullanıcı seçimi `settings.skills` olarak kimlik gönderir, beceri metnini sunucu ekler.

Temel uç noktalar:

- `POST /api/admin/skills/import/scan` GitHub kaynağını tarar.
- `POST /api/admin/skills/import` seçilen adayları lisans bilgisiyle kaydeder.
- `GET /api/skills/community` yayınlanmış topluluk becerilerini listeler.
- `GET /api/skills` yerleşik, topluluk ve tasarım becerilerini Stüdyo seçicisine verir.
- `POST /api/skills/feedback` kullanım sonucunu ve kullanıcı oyunu kaydeder.

## Kullanıcı olarak kullanım

Kullanıcı GitHub deposunu bilmek zorunda kalmamalı. Stüdyo, isteğe göre uzman modülü önermeli.

- Yeni web sitesi isteğinde Hallmark veya Taste Skill.
- Mevcut ekranı güzelleştirme isteğinde Impeccable.
- Referans URL ile çalışma isteğinde Site Clone.
- Tasarım kurallarını kaydetme isteğinde Awesome DESIGN.md.
- React bileşeni isteğinde React Bits.
- Kaydırma veya imleç animasyonunda Oil Motion.
- Tanıtım videosunda Animate.
- 3B ürün veya Three.js isteğinde Blender to Web.
- Kat planı ve mimari görselleştirmede Blueprint.
- Yayın öncesi kalite kontrolünde Awwwards + Jury.

Kullanıcı akışı şu olmalı:

`İstek yaz → Gitmapp uygun uzmanlığı seçsin → planı göster → üret → önizlemede doğrula → geri bildirim al → beceri kullanım sonucunu kaydet`.

Örnek istemler:

- **Rebours:** `Ürün tanıtım sayfasını daha özgün, sakin ve premium yap. Mevcut marka dilini koru, hero görselini öne çıkar ve mobilde kontrol et.`
- **Eczab2b:** `Sipariş ekranına kargo durumu filtresi ekle. Mevcut tablo düzenini koru, iPad görünümünü kontrol et.`
- **3B ürün:** `Ürünün GLTF modelini döndürülebilen ve mobilde hafif çalışan bir ürün görüntüleyicisine dönüştür.`

## Otomatik kategorileme ve Kod Ajanına öğretme

Her depo dört ayrı alanda etiketlenir:

1. **Hedef:** web, web uygulaması, mobil uygulama, oyun, 3B veya medya.
2. **Uzmanlık:** tasarım kalitesi, tasarım sistemi, tema üretimi, referans analizi, bileşen, hareket, video, 3B ya da kalite denetimi.
3. **Çalışma ortamı:** doğrudan istem bağlamı, paket bağımlılığı veya ayrı Blender/video çalışma ortamı.
4. **Doğrulama:** erişilebilirlik, duyarlı görünüm, görsel regresyon, performans bütçesi ya da yayın öncesi denetim.

Kod Ajanı her görevde istek metnini ve deponun dosya yollarını `signals`, `targets` ve `capabilities` alanlarıyla karşılaştırır. En yüksek puanlı en fazla üç `autoTeach` modülü çalışma sistem istemine eklenir. Böylece ajan depodaki kaynak kodu ezberlemez; modülün yaklaşımını, sınırlarını ve doğrulama ölçütlerini o görev için kullanır.

`POST /api/agent/runs` ve geliştirme oturumu uç noktaları isteğe bağlı `experts: ["impeccable", "oil-motion"]` alanını kabul eder. Açık seçimler otomatik öneriden önce gelir. `GET /api/agent/experts` katalog görünümünü, `POST /api/agent/experts/resolve` ise bir görev için seçilecek modüllerin önizlemesini verir.

Akış:

`Görev + depo ağacı → hedef/uzmanlık eşleştirmesi → en fazla 3 modül → Kod Ajanı bağlamı → uygulama ve doğrulama → kullanılan modüllerin sonuçta kaydı`

Oyun projelerinde mevcut paket arayüz, hareket ve Three.js tarafını destekler. Oyun mekaniği, fizik, kayıt sistemi, seviye tasarımı ve Godot/Unity iş akışları için ayrıca bir oyun geliştirme uzmanlık paketi eklenmelidir.

## Modül sınıfları

- **Doğrudan içe aktarılabilir beceriler:** Impeccable, Taste Skill, Hallmark, Site Clone, Oil Motion, Animate, Blender to Web, Blueprint ve Awwwards/Jury.
- **Referans olarak kullanılacak kütüphaneler:** Awesome DESIGN.md, React Bits ve AnyMachine. Bunlarda Gitmapp'in tek dosyalık HTML üretimine doğrudan eklenmemesi gereken çalışma zamanı veya bağımlılık bulunabilir.
- **Ayrı çalışma ortamı isteyenler:** Blender ve video üretimi. Bu modüller önce görev planı üretmeli, sonra uygun üretim ortamı ve maliyet gösterilmelidir.

## Lisans ve güvenlik

İçe aktarma sırasında lisans bilinmiyorsa aday yayınlanmaz. Kaynak URL'si ve lisans sürüm kaydında tutulur. Depoların talimatları Gitmapp kurallarının yerine geçmez. `package.json`, kilit dosyaları, gizli dosyalar ve GitHub Actions iş akışları beceri metni olarak içe aktarılmaz. 3B, video, tarayıcı ve harici paket kullanan işler çalıştırılmadan önce gerekli ortam ve yaklaşık maliyet gösterilir.
