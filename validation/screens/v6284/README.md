# Gitmapp 6.28.4 — canlı tasarım imleci kabul kaydı

Tarih: 1 Aralık 2026. Taban: 6.28.3, `e9ca7d7df0325c0ca5c842fa5c3eb27ec2be9d11`.

## Davranış ve sınırlar

Tasarım isteği beklerken imleç gerçek seçili DOM öğesine bağlanır. Sunucu önerisi gelince uygulanıyor durumuna geçer; tuval yeni metni ve hesaplanan stilleri doğruladıktan sonra başarı bildirir. Renk/yazı boyutu gibi CSS geçişleri için 40 ms aralıklarla en fazla yaklaşık bir saniye doğrulama yapılır. Tuval yanıtı alınamazsa üç saniye içinde doğrulama hatası gösterilir; taslak korunur.

Öğe değişikliği, onaylanan seçim, hesap/oturum değişimi, sahne kapanışı ve yeni istek eski işlemi geçersiz kılar. Seçim değişikliğinde bekleyen düzenlemeyi atma sorusundan vazgeçilirse asıl seçim, elle değişiklikler ve devam eden istek korunur. Tuvaldeki geçici seçim çerçevesi tek başına isteği iptal etmez; kabul kararında üst sahnenin mevcut iptal mesajı işlemi geçersiz kılar. Aynı seçicide farklı bir DOM öğesi varsa önceki işlem kuralları değiştirmeden reddedilir. Başarı, yalnız öneri yanıtının gelmesine veya zamanlayıcıya bağlanmaz. Beceri tarifi yalnız doğrulanmış uygulamadan sonra kaydedilebilir.

İmleç tuvalin kendi koordinatlarını kullanır; kaydırma, yeniden boyutlandırma ve yerleşim değişikliklerini izler. Durum etiketi 14 px'tir, seçili öğenin dışında yer bulur ve ekran kenarında yön değiştirir. `prefers-reduced-motion` animasyonu kapatır. Shadow DOM içindeki arayüz gövde dışında yaşar; vektör dışa aktarma onu dolaşmaz. Kaydedilen HTML'e imleç fabrikası eklenmez.

Mevcut **Sesle yaz → ortak mesaj kutusu → Tasarım isteği → seçili öğe** yolu korunur. Tarayıcı kabulünde metin girişi kullanıldı; gerçek mikrofon izni, konuşma servisi ve ücretli yapay zekâ çağrısı kullanılmadı. Yeni bir sürekli ses oturumu eklenmedi.

## Otomatik kontroller

| Kontrol | Sonuç |
| --- | --- |
| `node --test server/*.test.mjs` | 222/222 geçti. |
| `node tools/acceptance/v6284.mjs --logic` | 156/156 geçti: önceki 128 arayüz regresyonu ve 28 yeni imleç/tuval testi. |
| Ana uygulama ve yeni betikler | `node --check` geçti. |
| Fark biçimi | `git diff --check` geçti. |
| Kural kapısı | 6.28.3 tabanına karşı sürüm, belgeler, bağımlılık ve erişilebilirlik denetimi geçti. |

Yeni testler gerçek iframe fabrikasını hem modül olarak hem metne dönüştürülmüş haliyle çalıştırır. Eşleşmeyen kaynak/istek/yol, geciken veya eksik onay, yeniden seçilen/değiştirilen DOM öğesi, manuel alan yarışları, oturum iptali, söküm, kaydırma/ölçü değişikliği, azaltılmış hareket, CSS geçişi ve çıktı izolasyonu kapsanır. Önceki yedi elle düzenleme yarış testinin beklentileri değiştirilmedi; test düzeneği yeni tuval onayına uyarlandı.

Son bağımsız incelemede seçim çerçevesinin, düzenlemeleri atma onayından önce isteği iptal ettiği bulundu. İptal parent sahnenin kabul kararına bırakıldı. Eklenen iki regresyon gerçek `pick`, mesaj, geri yükleme ve sahne işleyicilerini birleştirir: vazgeçme yolu bekleyen yanıtı ve elle girilen alanı koruyup tuval onayıyla tamamlanır; kabul yolu eski yanıtı uygulamadan bırakır. Tam 156 testlik arayüz kontrolü bu son kaynakta tekrar geçti. Sunucu dosyaları değişmediği için 222 testlik kayıt aynı sunucu kaynağına aittir. Aşağıdaki görsel ölçümler önceki imleç görünümünü belgeler; bu son olay sırası düzeltmesi için yeni tarayıcı ölçümü yapıldığı iddia edilmez.

## Gerçek tarayıcı kabulü

Güncel kaynak `v6284.mjs --prepare` ile ayrı test hesabı ve yerel tasarım yanıtları kullanılarak hazırlandı. Desteklenen managed preview ve cloud browser üzerinden gerçek arayüzle aşağıdaki kontroller yapıldı.

| Akış | Gözlenen sonuç |
| --- | --- |
| Masaüstü 1363 px, seçili h1 | İstek beklerken gerçek h1 yanında hazırlanıyor durumu; imleç x=1321, öğenin sağ kenarı=1339. |
| Başarılı yanıt | Gerçek metin `Canlı tasarım hazır`, hesaplanan renk `rgb(161, 78, 38)`, yazı boyutu `30px`; imleç `applied`, ardından sohbet başarı bildirimi. |
| Başarısız sağlayıcı örneği | `error` durumu ve yeniden deneme açıklaması; önceki metin ve taslak korundu. |
| Telefon 390 × 700 | Tek mesaj kutusu, belge genişliği ve scrollWidth=390; yatay taşma yok. Tuvalin kaydırma çubuğu dışındaki genişliği 375 px. |
| Telefon durum etiketi | Etiket x=177.19–326, y=86.11–117; seçili h1 y=125–189.78. Etiket 14 px ve başlık metnini örtmüyor. |
| Kaydırma | Seçili h1 y=-56 ve alt kenarı=8.78 olduğunda imleç tuval üst sınırını izleyerek y=8'e geldi. |
| Bekleyen istekte seçim değiştirme | h1 isteği beklerken h2 seçildi; imleç temizlendi. Eski yanıt bırakıldı, h1 ve h2 metinleri değişmedi. |
| Yeni seçili h2 isteği | Yeni istek tamamlandı; h2 gerçek metin/renk/yazı boyutu ve `applied` durumu doğrulandı. |
| Tablet 1194 px | Tuval genişliği 1179 px; hedef sağ kenarı=507, imleç x=489; durum etiketi x=515–663.81 ve öğenin üstünde kaldı. |
| 250 ms CSS geçişi | Gerçek `color, font-size` geçişi olan h1 son değerlerine ulaştıktan sonra `applied` onayı alındı; erken hata çıkmadı. |
| Hata kaydı | Test ekranının uygulama hata kaydı `[]`; calisiyor=false ve bir mesaj kutusu. Tarayıcı eklentisinin metadata mesajları uygulama hatası olarak sayılmadı. |

Durumun geçici olduğu başarı/hata anları DOM'daki gerçek durum niteliği ve hesaplanan stillerle doğrulandı; ekran görüntüsü zamanlaması başarı kanıtı olarak kullanılmadı. Hazırlanıyor durumu ve tamamlanan masaüstü/mobil düzen görsel olarak da incelendi. Ekran görüntüleri açık depoya eklenmez.

## Yeniden üretme

```sh
node tools/acceptance/v6284.mjs --logic
node tools/acceptance/v6284.mjs --prepare /absolute/qa-folder --vendor /absolute/pinned-vendor
```

Managed ortamda `sites-preview start /absolute/qa-folder` komutunun döndürdüğü URL açılır. `?show=forma&designHold=1#studio`, yerel tasarım yanıtını bekletir. **Tasarım alanını aç**, tuvalde bir öğe seç, ortak mesaj kutusundan isteği gönder. **Test verileri → Tasarım yanıtını tamamla** veya **Tasarım hatasını göster** ile sonucu ver. `responsive.html` telefon/tablet/masaüstü çerçevelerini sağlar; buradaki **Yanıtı beklet** düğmesi aynı gecikme denemesini açar. Örnek h1/h2 öğelerinde 250 ms renk ve yazı boyutu geçişi bulunur.

Test verileri canlı hesaptan, sağlayıcıdan, GitHub'dan ve yayından ayrıdır. Önizleme bittiğinde `sites-preview stop` çalıştırılır.

## Yayın kaydı

Bu belge yayın öncesi kabulü kaydeder. GitHub birleştirmesi, CI ve gerçek site/API sürüm doğrulaması yayın PR'sine ayrıca eklenir.
