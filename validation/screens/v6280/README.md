# Gitmapp 6.28.0 — ortak çalışma ve bağlantı kabulü

Tarih: 1 Aralık 2026. Kaynak, kurtarılan 6.27.9 adayının `8df55a0` commit'i üzerine hazırlanmıştır. Üretim tabanı `f2d84c44bacb2b474e995d1393d8f4c3a42047a3` (6.26.4). Bu kayıt kendi başına canlı yayın kanıtı değildir.

## Otomatik kontroller

Ortam: Node 24.22.3. Hata ve atlanan test yok.

| Kontrol | Sonuç |
| --- | --- |
| `node --test server/*.test.mjs` | 222/222 geçti |
| `node tools/acceptance/v6279.mjs --logic` | 63/63 geçti |
| `node tools/acceptance/v6280.mjs --logic` | 41/41 geçti |
| `git diff --check` | Geçti |

6.28 testleri bağlantı durumlarının normalleştirilmesini, hata/yeniden deneme davranışını, hesap değişimini, OAuth dönüşünü, medya isteği yarışlarını, aynı iş kimliğiyle devamı, mevcut konuşmaya geçişi ve taslak korumayı kapsar. Sunucu regresyonları boş GitHub kapsamı, süresi dolan Canva izinleri ve süre bitiminde önbellek geçersizleşmesini de içerir.

## Gerçek tarayıcı gözlemleri

Desteklenen bulut tarayıcısında kaynakla hazırlanan `v6280-fixture.js` önizlemesi kullanıldı. Sağlayıcı yanıtları kontrollü test verileridir; gerçek hesap bağlantısı, ücretli üretim veya yayın işlemi yapılmadı.

| Senaryo | Gözlenen sonuç |
| --- | --- |
| Masaüstü — mevcut proje → Bağlantılar → GitHub → isteği sohbete taşı | Aynı Forma mağaza konuşmasına döndü. Önceden yazılmış “Mevcut tasarımı koru.” taslağı korundu; “GitHub depolarımı aç.” altına eklendi. İstek otomatik gönderilmedi. |
| GitHub ayrıntıları | Hesap doğrulaması ve depoya özel yazma izni ayrı anlatıldı. |
| Google ayrıntıları | Yalnız giriş hesabı olduğu; Drive, Gmail ve Takvim bağlantılarının uygulanmadığı görüldü. |
| Higgsfield — çalışma alanında aç → örnek üretim → pencereyi kapat | Araç mevcut Stüdyo'da açıldı; örnek çıktı aynı konuşmada Higgsfield kartına döndü. Taslak ve proje korundu. |
| Telefon — 390 × 700 | Mobil menüden Bağlantılar açıldı. Açık görünümde arama, filtreler ve kartlar görüldü. Belge yatay taşması 0 px. |
| Tablet — 1194 × 702 | Bağlantılar iki sütunla gösterildi. Belge yatay taşması 0 px; görünür bağlantı düğmeleri ve alanlarında 36 px altı yükseklik bulunmadı. |
| Canva — bağlantı kartı → çalışma alanında aç → örnek dışa aktarma | Canva seçili olarak açıldı. Örnek çıktı, Higgsfield çıktısının bulunduğu aynı Stüdyo konuşmasına Canva kartı olarak eklendi. |
| Masaüstü / tablet Stüdyo | Sonuç kartları, proje başlığı, konuşma ve önizleme birlikte korundu; yatay taşma 0 px. |

## Sınırlar ve sonraki kapılar

- Node 22 sonucu GitHub CI'da ayrıca doğrulanmalıdır; Node 24 testleri onun yerine sayılmaz.
- Gerçek OAuth uygulaması, sağlayıcı hesabı, bakiye ve depo yetkileri bu yerel kabulün kapsamı dışındadır.
- Google Drive/Gmail/Takvim API işlemleri uygulanmadı. Hostinger bağlantısı kişisel hesaba dosya yükleme veya satın alma yapmaz.
- Bu paket ortak araç merkezini ve mevcut araçların Stüdyo'ya dönüşünü sağlar. Tüm harici servisler için tek bir kalıcı görev çalıştırıcısı ve tamamı arka planda süren sağlayıcı işleri iddiası taşımaz.
