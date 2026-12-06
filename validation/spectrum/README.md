# Spectrum 6.51.0 — birleşik kabul adayı

6 Aralık 2026. Taban: `develop@b7b3a5ead3baf4acb05adc68361e1e335ff7f165` (6.42.1). Bu rapor geliştirme adayını kapsar; üretime yayın veya canlı veri göçü yapılmadı. İnceleme: [#211](https://github.com/nikocan/gitmapsite/pull/211).

## Teslim kapsamı

| Master geliştirme maddesi | Somut sonuç | Sınır |
| --- | --- | --- |
| 1. Kaynak, açık PR ve kurallar | [Kaynak denetimi](../../docs/SPECTRUM-MASTER-DEVELOPMENT.md), #204; 17 açık PR'nın durumu, 6 ilgili yamanın ayrıntılı incelemesi | Eski PR'lar kapatılmadı/birleştirilmedi |
| 2. Sabit tasarım ve CSS | Çakışan kabuk/composer kuralları belgelendi; yeni ana sayfa/koleksiyon yüzeyleri kapsamla ayrıldı | Tarihsel CSS dosyaları ve monolit index bütünüyle taşınmadı |
| 3. Spectrum motoru | #205: bağımsız tema adaptörü, semantik tokenlar ve bileşen stilleri | Mevcut GitmappAppearance saklama sözleşmesi korunur |
| 4. Modern ana sayfa | #207: Firefly referanslı özgün atmosfer, yaratım paneli, gerçek şablon ekranları | İlk açılış düzeltmesi #211; kayıtlı sohbet tercihi korunur |
| 5. Keşif koleksiyonları | #207: ortak hero/kartlar; Keşfet, şablon, tema, beceri ve yeni Efektler | Beceri kataloğunun tarayıcı fixture'ı boş liste döndürür; gerçek zengin içerik canlıda doğrulanmadı |
| 6. Smart Sidebar | #208: hesap kapsamlı proje/oturum/sayfa arama, Türkçe normalizasyon ve klavye seçimi | Dosya sistemi araması veya yeni bir yetki alanı eklenmez |
| 7. Magic Workspace | #210: sohbet, kalıcı canlı önizleme, kod, tasarım ve Formlar aynı projede | Canlı tarayıcı mevcut uygulama önizlemesidir; dış siteleri gezen yeni tarayıcı veya ayrı kod yürütme ortamı yok |
| 8. Stüdyo | #210: yeni Spectrum başlangıcı, çıktı gezinmesi ve form çıktıları | Mevcut üretim/kayıt/tasarım motorları korundu; tüm editörlerin içi sıfırdan yazılmadı; #198 çoklu cihaz tuvali alınmadı |
| 9. Motion Engine | #205/#207: tek rAF fare ışığı, giriş animasyonu, efekt örnekleri; azaltılmış hareket ve cleanup | Dokunmatik cihazda fare izleme çalışmaz; iframe'e erişmez |
| 10. GPT-6.2 Sol | #206: tam model kimliği, OpenAI/Responses/OpenRouter reasoning eşlemesi, bağımsız yanıt uzunluğu ve xhigh | Canlı sağlayıcı/abonelik erişimi ve gerçek üretim kalitesi test edilmedi |
| 11. Güvenli uzmanlık | #209: mevcut kaynaklı uzmanlık motoru Kod Ajanı ve oturumlara bağlandı; açık kapatma/seçim ve kaynak makbuzu | Eklemeli `expertise_selection` şeması yalnız izole test DB'lerinde uygulandı; beceriler izin veya kod çalıştırma yetkisi vermez |
| 12. Doğrulama | Aşağıdaki API, durum, güvenlik, ekran ve performans sonuçları | Gerçek Safari, fiziksel cihazlar, canlı OAuth/ödeme/model servisleri bekliyor |

Paketler bağımsız dallarda ve PR'larda tutuldu: #205 → #207 → #208 → #210 yığını; #206 ve #209 develop tabanlı bağımsız paketler. #211 hepsinin birleşik inceleme yoludur; bu yol seçilirse paketler ikinci kez ayrıca birleştirilmemelidir. Her kaynak paketi Türkçe uygulama sürüm notu içerir. Yeni npm bağımlılığı veya workflow değişikliği yok.

## Test sonuçları

- Yerel Node 24.22.3: **334/334** sunucu, yayın, tema, motion ve gezinme testi; **136/136** hesap, medya, yarış durumu ve iframe yaşam döngüsü testi geçti; sıfır atlama/hata.
- GitHub Node 22.23.5 CI: birleşik adayın **298 sunucu + 17 yayın güvenliği** testi ve kural kapısı geçti ([ilk birleşik koşu](https://github.com/nikocan/gitmapsite/actions/runs/47601888353)). Son commit kontrolleri #211'in Checks sekmesinden izlenir.
- Beş Spectrum tarayıcı betiği: keşif, yan menü, çalışma alanı ve uzmanlık **1440/768/390 px**; model **1440/390 px**. Toplam **14 cihaz/senaryo koşusu** geçti. Bu sayı tekil assertion sayısı değildir.
- İlk ziyaret artık ana sayfada doğrulanıyor. Açık sohbet tercihi ve sekme devamı durum testlerinde korunuyor. Tema/model seçiminde proje taslağı silinmiyor. Efekt seçimi düzenlenebilir istek hazırlar; otomatik AI çağrısı yok.
- Kod/tasarım/form/önizleme geçişlerinde aynı iframe DOM düğümü, belgenin rastgele işareti ve girilmiş e-posta korunuyor. Sandbox'a `allow-same-origin` eklenmedi.
- Form şeması inert template içinde okunur. Kötücül img/iframe kaynaklarına ağ isteği yapılmadı; script çalışmadı; parola, gizli alan ve textarea varsayılan değerleri şemaya aktarılmadı.
- Ajan/API testleri: kimlik/yetki kapıları, geçersiz uzmanlığın iş oluşturulmadan reddi, beceri bütçesi, açık kapatma, oturum devamı ve korunan `.env` dosyası. Model testleri kişisel hesap, görsel giriş, tam model seçimi, yanlış reasoning, Responses ve sessiz fallback engelini sahte sağlayıcıyla sınar.

Tekrar çalıştırma:

```bash
node --test server/*.test.mjs tools/release-check.test.mjs tools/acceptance/spectrum-engine.test.mjs tools/acceptance/spectrum-sidebar.test.mjs tools/acceptance/v6278-appearance.test.mjs tools/acceptance/v6291-navigation.test.mjs
node tools/acceptance/v6282.mjs --logic
node tools/rules-check.mjs origin/develop HEAD
```

Tarayıcı betikleri `tools/acceptance/spectrum-{discovery,sidebar,workspace,model,expertise}.mjs` altında. `GIT8_CHROMIUM` Chromium yolunu, `GIT8_CDN_DIR` sabit React 18.3.1/ReactDOM 18.3.1/htm 3.1.1 dosyalarının klasörünü belirtir. Betikler gerçek sağlayıcı veya kullanıcı hesabını kullanmaz.

## Sayfa denetimi

`tools/ui-audit.mjs` izole SQLite ve yerel sahte modelle, ziyaretçi/kullanıcı/yönetici görünümlerinde **168 sayfa/rol/ekran durumu** gezdi (1440×900, 834×1194, 390×844). İlk açılış düzeltmesinden sonra etkilenen ana sayfa/Stüdyo için **12 durum** yeniden çalıştırıldı; [birleşik JSON](ui-audit.json) bu son sonuçları içerir. Sıfır sayfa exception'ı, yatay taşma, etiketsiz giriş, adsız kontrol, kesik veya örtülmüş kontrol bulundu. Denetleyicinin Core bulgu listesi boş: [ui-findings.json](ui-findings.json).

Bu sonuç tam erişilebilirlik sertifikası değildir. Akademi süre etiketleri için 4.24:1 kontrast oranıyla 12 uyarı var; aynı dört etiket üç ekranın her birinde raporlanıyor. [Değişmemiş develop karşılaştırması](ui-baseline-academy.json) aynı uyarıları veriyor; bu sürümde düzeltilmedi. Ayrıca kontrollü testte engellenen uzak yazı tipleri ve kapalı service worker konsol kaynak hatası üretir; bunlar sayfa exception'ı olarak sayılmadı ve baseline'da da görülür. Baseline'ın diğer 30 karşılaştırma durumu [ui-baseline.json](ui-baseline.json) içinde.

Denetim için `UI_AUDIT_CHROMIUM`, `UI_AUDIT_CDN_DIR`, `UI_AUDIT_DEVICES=d,ipadp,m`; baseline için `UI_AUDIT_ROOT` desteklenir. `CORE_REPORT_URL` ve `CORE_REPORT_TOKEN` kaldırılarak çalıştırıldı; test bulguları dış servise gönderilmedi. Denetleyicinin küçük hedef eşiği 32 px'dir; tek başına bütün kontrollerin 36 px olduğunu ispatlamaz.

## Performans karşılaştırması

[Ham örnekler ve koşullar](performance.json): aynı makinede sırayla beşer yeni Chromium bağlamı, aynı yerel kütüphaneler/API fixture'ı, 1440×1000, azaltılmış hareket, `#sablonlar` açılışı ve Mihenk araması.

| Medyan | Develop 6.42.1 | Spectrum 6.51.0 |
| --- | ---: | ---: |
| Açılış ve filtre hazır | 758.7 ms | 776.9 ms |
| DOMContentLoaded | 516.9 ms | 541.5 ms |
| Ham yerel yanıt boyutu | 4,107,602 B | 4,152,102 B |
| Yerel istek | 90 | 100 |
| En uzun long task | 82 ms | 82 ms |

Ek ham yük 44,500 B (~%1.08); hazır olma farkı +18.2 ms (~%2.4). Paylaşılan Cloud CPU üzerinde bu gözlemsel ölçümdür; üretim CDN sıkıştırması, ağ, Lighthouse puanı veya fiziksel mobil performansı ölçmez. Yeni motor eklenmesiyle büyük index ve eski CSS yükü ortadan kalkmadı. Tekrar: `SPECTRUM_BASELINE=<taban checkout> GIT8_CDN_DIR=<kütüphaneler> GIT8_CHROMIUM=<Chromium> node tools/acceptance/spectrum-performance.mjs`.

## Ekranlar ve yayın durumu

- [Ana sayfa koyu](../screens/spectrum-discovery/desktop-home-dark.png), [telefon açık](../screens/spectrum-discovery/phone-home-light.png), [şablonlar](../screens/spectrum-discovery/desktop-sablonlar.png)
- [Smart Sidebar](../screens/spectrum-sidebar/desktop-sidebar.png), [Sol xhigh](../screens/spectrum-model/desktop-model-xhigh.png)
- [Magic Workspace](../screens/spectrum-workspace/desktop-workspace.png), [telefon Formlar](../screens/spectrum-workspace/phone-forms.png), [uzmanlık seçimi](../screens/spectrum-expertise/desktop-expertise.png)

İnceleme adayı taslak PR olarak bırakıldı. Birleştirme, develop/main yayını, üretim veri göçü ve canlıya alma yapılmadı. Dış servis pilotları ve gerçek Safari doğrulaması tamamlanmadan bu rapor bütün Master kapsamının üretimde tamamlandığı şeklinde okunmamalıdır.
