# Genel arayüz denetimi

**15 Aralık 2026 · 36 ekran/rol/ölçü durumu.** `tools/ui-audit.mjs`, mevcut uygulamayı geçici bir veritabanına sahip gerçek yerel API sunucusu üzerinden açtı. Kayıt/giriş ve ekran API çağrıları bu sunucuya gider. OpenAI upstream'i yerel model/yanıt fixture'ıdır; üretim anahtarı veya canlı ücretli servis kullanılmaz.

Denetim masaüstü 1440×900, iPad 834×1194, telefon 390×844 ve küçük telefon 360×740 ölçülerinde çalıştı. Her ölçüde ziyaretçi için ana sayfa/Stüdyo; kullanıcı için ana sayfa, Keşfet, Stüdyo, Kreatör, Modeller ve Hesabım; yönetici için AI bağlantısı kontrol edildi. Ham 36 kayıt `report.json` içinde korunur.

- Yatay taşma ve yakalanmamış JavaScript sayfa hatası bulunmadı.
- Etiketsiz giriş, adsız kontrol, eksik görsel `alt` metni veya eşik altı metin kontrastı bulunmadı.
- Mobil AI yönetimi sekmelerinin başlangıçta 20×44 px olan gerçek hedefleri dar bir CSS kuralıyla düzeltildi. 390 ve 360 px ölçülerinde yalnız bu ekran tekrar çalıştırıldı; son küçük hedef sayısı **0**, taşma **0**, kesik/örtülen kontrol **0**. Raporun bu iki satırı son ölçümle güncellendi ve `verification` alanında belirtildi.
- Ayrı OpenAI akış kabulünde iPad proje yeni konuşma düğmesi, istem eylemleri ve Kreatör tam ekran hedefi de ölçüldü. Dokunmatik görünümde en az 36 px sağlayan dar CSS düzeltmesinin son 24 dokunmatik durumda geçtiği `../openai-shell/report.json` içinde görülebilir.

## Heuristik bulguların değerlendirmesi

`core-items.json` içinde iPad ziyaretçi ana sayfasındaki iki galeri kartının yaklaşık %20 görünmesi korunur. Bunlar kart şeridinin uçlarında kısmen görünen komşu kartlardır; yatay sayfa taşması veya üstüne başka kontrol binmesi ölçülmedi. Mevcut 8.15 galerisi bu geçişin kapsamı dışında görsel olarak değiştirilmedi. Bu kayıt bir üretim sağlayıcı veya sohbet hatası değildir.

Masaüstü hesap menüsündeki uzun hesap adının kısaltılması `truncated` alanında ayrıca görünür; düğmenin erişilebilir adı korunur. Console listesindeki dış font `ERR_FAILED` kayıtları testin dış ağ isteğini bilerek engellemesinden, service worker 404 kaydı test sunucusunun service worker'ı kapatmasından kaynaklanır. `pageerror:` ile başlayan uygulama JavaScript hatası yoktur. Ham kayıtlar sessizce silinmedi.

## Görsel saklama

Denetim sırasında üretilen 36 ayrı PNG, inceleme paketini büyütmemek için kaldırıldı. Ölçümler, ekran/rol bilgisi ve ilk çekim adı JSON'da kalır; her kayıt `screenshotRetained:false` içerir. Sonuç görselleri **yalnız altı temsilci** olarak `../openai-shell/` altında tutulur. Bu klasördeki `shot` alanı artık var olan bir dosyaya bağlanma iddiası değildir.

## Yeniden çalıştırma

```sh
UI_AUDIT_CHROMIUM=/tmp/chromium UI_AUDIT_CDN_DIR=/tmp/gitmapp-cdn UI_AUDIT_DEVICES=d,ipadp,m,s UI_AUDIT_VIEWS=ana,studio,modeller,hesabim,kreator,magaza,yapay-zeka node tools/ui-audit.mjs validation/screens/openai-audit
```

Çalıştırma yeniden 36 PNG üretir. Son inceleme paketinde aynı altı temsilci saklama kuralı uygulanmalıdır.
