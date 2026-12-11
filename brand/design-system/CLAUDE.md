# Tasarım rehberi — değiştirilebilir görünüm

Kök `CLAUDE.md` güvenlik, yetki, veri, yayın ve erişilebilirlik koşullarını belirler. Bu dosya görsel tercihleri kilitlemez. Kullanıcının güncel açık tasarım isteği → kapsamlı proje tercihi → seçilen şablon → varsayılan görünüm sırası uygulanır. Eski karar veya ajan dersi yeni isteğin önüne geçmez.

## Kapsam ve kaynak
- Gitmapp kabuğu ile üretilen uygulama, web sitesi ve oyun ayrı tasarım kapsamlarıdır. Kabuk CSS'i/tokenları önizleme iframe'ine, sektör örneğine veya müşteri projesine zorla uygulanmaz.
- Güncel Spectrum renk ve durum değerleri `spectrum/tokens.css` içindedir. `brand/design-system/tokens.json` eski ortak özellikleri kullanan yüzeylerin kaynağıdır.
- Bir görünüm değiştiğinde onu üreten eski bileşen kuralını kaynağında değiştir veya kaldır. Yeni ve ortak renk rolleri için Spectrum değerlerini kullan. Bileşene uygun şekil, etiket, ikon ve ölçüyü ekranın işlevine göre seç.
- Şablon başlangıç yapısıdır; tema görünüm değerleri, element yeniden kullanılabilir parça, beceri ajanın yöntemidir. Bunlar uygulama/web sitesi/oyun üretim hedefleriyle karıştırılmaz.

## Görsel davranış
- Renk, yazı tipi, köşe, düğme biçimi, kart, çizgi, gölge ve hareket seçilebilir. Bir referansın geçmişte kullanılması bütün yeni projelerde aynı biçimi zorunlu kılmaz.
- İkon yalnız görsel simgedir. Dekoratif ikon etkileşimsiz olur; işlem yapan ikon `<button>`/bağlantı gibi doğru semantik içinde olabilir. Semantik kontrol, görünür düğme kutusu anlamına gelmez: dolgu, çerçeve ve kalıcı gölge olmadan erişilebilir hit alanı korunabilir.
- Düğmenin varsayılan, seçili, etkileşimli, odaklanmış ve devre dışı hallerini birlikte kontrol et. Klavye odağı görünür ve seçili durumdan ayırt edilebilir olsun.
- Tema değişiminde kullanıcının açık seçimini koru. Sistem seçiliyse cihaz değişimini izle. Tuval veya panel geçişi iframe'i yeniden kurup formu, kaydırmayı, seçimi veya taslağı sıfırlamamalıdır.

## Kalıcı tercih
- **Etkin:** "Yan vurgu çizgisi yok" (kabuk, 2026-12-11). Kartlarda, alıntılarda, notlarda ve durum kutularında kalın sol çizgi kullanma; hafif ton (`--ag-surface`, `--ag-radius`) kullan.
- **Etkin:** "Çerçevesiz yüzeyler" (kabuk, 2026-12-11). Varsayılan çerçeve yok; ayrım boşluk, ton ve yüzen öğede yumuşak gölgeyle. İnce çizgi yalnız odak halkası, tablo ayırıcısı ve kod farkında. Plan: `docs/TASARIM-YENILEME-PLANI.md`. Ayrıntı ve kapsam: `docs/TASARIM-KARARLARI.md`.
- Bir görevde verilen stil isteği kendiliğinden anayasaya veya sonraki görevlerin zorunlu dersine yazılmaz.
- Yalnız açık "kalıcı kaydet / anayasaya ekle" isteğinde ad, kapsam (kabuk/proje/sayfa/bileşen), kaynak isteği ve tarih ile düzenlenebilir kayıt oluştur. `docs/TASARIM-KARARLARI.md` veya projenin tasarım tercih dosyası kullanılır. Kullanıcı kaydı değiştirebilir veya kaldırabilir; güncel görevde farklı görünüm de isteyebilir.
- Kapsamı bütün projelere genişletme. Kalıcı stil tercihi güvenlik, yetki veya yayın onayı vermez. Geçmiş uygulama kayıtları yalnız bağlamdır; aktif tercih değildir.

## Korunan kullanılabilirlik ve doğrulama
- Metin kontrastı en az 4.5:1 (büyük metinde 3:1); her etkileşimli kontrolün erişilebilir adı, klavye kullanımı ve görünür odak durumu olur. Dokunmatik hedef en az 36 px; telefonda yatay taşma yok; anlam yalnız renkle verilmez.
- `prefers-reduced-motion` tercihine uy. Aynı işlevi tekrarlayan araç satırları ekleme; telefon ve tablette tuval için kalan alanı kontrol et.
- İlgili görünüm kontrollerini ve `node tools/ui-audit.mjs` aracını kullan; araç sonuçlarını gözlenen sınırlarıyla bildir. Sadece token taşıma gibi görünümü değiştirmeyen işlerde önce/sonra farkını kontrol et; istenen tasarım değişikliğini eski ekranla aynı kalmaya zorlama.
