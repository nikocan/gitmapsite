# Gitmapp 6.27.8 · Tuval öncelikli çalışma ve otomatik görünüm

## Amaç

1 Aralık 2026 tarihinde gönderilen IMG_0898/0899/0900 ekranlarında tasarım, dört üst satır ve büyük istem kutusu arasında daralıyor; medya penceresi açık/koyu tema renklerini karıştırıyordu. 6.27.8 aynı çalışma alanında tuvale öncelik verir, kontrolleri kısaltır ve tüm kabuk/pencere yüzeylerini ortak görünüm tokenlarına bağlar.

## Alan ölçümü

Görsellerin 2388×1668 fiziksel boyutu 2× ölçeğe çevrilip 132 CSS piksel tarayıcı üst alanı çıkarıldı. Eski iPad uygulama alanı 1194×702, görünür tasarım yüksekliği yaklaşık 300 CSS pikseldi. Yeni ölçümler gerçek uygulamanın aynı boyuttaki iframe görünümünde DOM dikdörtgenlerinden alındı; ekran görüntüleri bu görünümü kırpar.

| Alan | Önce, ekran görüntüsünden yaklaşık | 6.27.8 tarayıcı ölçümü |
|---|---:|---:|
| Uygulama yüksekliği | 702 px | 702 px |
| Üst başlık, sekmeler ve araçlar | 195 px | 93 px (48 + 45) |
| Alt istem bölümü | 207 px | 66 px |
| Tasarım tuvali | 300 px | 543 px |
| Tuvalin kullanılabilir yüksekliğe oranı | %42,7 | %77,4 |

Tuval yüksekliği yaklaşık %81 arttı. Sohbet açıkken iPad görünümünde sohbet 320 px; tasarım 864×543 px. Masaüstü 1363×936 görünümünde tuval 1353×777 px. Telefonda 390×700 görünümünde başlık/sekme 85 px, araçlar 85 px, istem 66 px ve tuval 390×464 px. Her iki dar görünümde yatay sayfa taşması yok. Tarayıcı klasik kaydırma çubuğu tablet/masaüstü ana içerikte 10 px ayırır.

## Tarayıcıda doğrulanan davranış

- Tasarım ve Görsel sekmeleri geniş çalışma alanında açılır. Sohbete dön → Çalışmayı aç mevcut tasarım sekmesini yeniden geniş açar.
- Sohbet düğmesi masaüstünde 320 px yan panel açar. Telefonda aynı panel yalnız tuval satırını örter; istem alanının üstünde biter. Sohbet açıkken istem yazılabilir; Escape paneli kapatıp odağı düğmeye geri verir.
- Yan yana görünümünde sol gezinme daralır, çalışma alanı %70 ayarlanır ve yatay taşma oluşmaz. Odakta yapılan başlık değişikliği geçiş sırasında korunur.
- Seçili başlık Metin alanından değiştirildi, Seçime uygula sonucu tuvalde görüldü ve Taslağa kaydet sonrası kayıt bildirimi alındı.
- Özellikler paneli gerektiğinde açılır; mobil 300 px panel ekrandan taşmaz. Sayfa ve bölümler menüsünden Günlük forma bölümüne gidilir.
- İstem alanı boşken 36 px, alt bölümü 66 px. Yedi satırlı içerikte alan 120 px ile sınırlanır ve kendi içinde kayar. Temizleyince küçülür; odaktan çıkınca normal sohbet yüksekliği geri gelir.
- Varsayılan Sistem tercihi tarayıcının açık görünümünü seçti. Koyu elle seçilip yenilemede korundu. Mobil menüden Sistem seçildiğinde açık görünüm geri geldi. Masaüstü ve mobil aynı seçiciyi kullanır.
- Medya stüdyosu açık ve koyu görünümde incelendi: başlık, açıklama, giriş ve sağlayıcı sekmelerinde ortak yüzey/kontrast. Gerçek anahtar girilmedi ve sağlayıcı üretim çağrısı yapılmadı.
- Tasarım açıkken gizli Önizleme iframe'inin ürettiği yanlış boş ekran uyarısı düzeltildi. Önizleme → Tasarım → Önizleme geçişinde sayaç 1 ve formdaki Kontrol değeri korundu; yeniden denetim sonrası Tasarım sohbetinde sorun yok durumu kaldı.
- Tema kabuğa uygulanır; tasarlanan web sayfasının yeşil/krem örnek renkleri kendi belgesine aittir ve arayüz temasıyla ters çevrilmez.

## Otomatik doğrulama

Yerel Node v24.22.3:

- `node --test tools/acceptance/v6278-appearance.test.mjs tools/acceptance/v6276-design-race.test.mjs`: 13/13 geçti. Sistem değişikliği, elle seçim, sürüm 2 geçişi, ilk açılış, depolama hataları, sekmeler arası eşitleme ve dinleyici temizliği kapsanır.
- `node tools/acceptance/v6274.mjs --state-only`: 6 proje ve 12 oturum durumu ile medya sınır kontrolleri geçti.
- `node --test server/rules-check.test.mjs`: 7/7 geçti.
- Gerçek GhostTA bileşeninin VM kontrolü: büyüme, sınır, daralma, yeniden akış ve odak çıkışı temizliği geçti.
- `node --test tools/acceptance/v6278-preview-qa.test.mjs`: 4/4 geçti. Görünmeyen dış iframe ölçümleri reddedilir; görünür boş/bozuk çıktı kabul edilir; yalnız üst pencere yeniden denetim isteyebilir.
- Ana uygulama JavaScript’i ve görünüm modülü sözdizimi kontrolünden geçti; `git diff --check` temiz.

Fiziksel iPad/iPhone veya iOS sanal klavyesi bu tarayıcı oturumunda sınanmadı. Cihazın tema değiştirme olayları gerçek görünüm modülünün otomatik testleriyle; menülerin render/etkileşimi tarayıcıyla doğrulandı. Üretim birleşimi öncesi mevcut Node 22 CI kapısı gerekir.

## Önizleme kapsamı

Yayınlanan Site aynı Gitmapp arayüz kodunu ve örnek Forma projesini sunar. Hesap, kredi ve sohbet yanıtları önizleme verisidir; canlı yapay zekâ/ödeme/GitHub değişikliği yapmaz. Bu arayüz yayını gitmapp.com üretim sunucusunu değiştirmez.

## Ekran görüntüleri


Ekran görüntüleri bu açık kaynak paketine eklenmedi; tekrar üretim adımları ve ölçüm sonuçları yukarıda korunur. Güncel kabul: [6.28.2 raporu](../screens/v6282/README.md).
