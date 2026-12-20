# AGENTS.md

Bu depoda çalışan her ajan (Claude Code, Gitmapp Kod Ajanı, diğerleri) `CLAUDE.md`'deki amaç, güvenlik, yetki, veri, erişilebilirlik ve teslim kurallarını uygular. Ayrıntılar `server/CLAUDE.md` ve `brand/design-system/CLAUDE.md` dosyalarındadır. Görsel tercihler bu kurallarla aynı türden değildir.

Kısaca:
1. Değişiklik amaca hizmet etmiyorsa yapma. Tasarımda güncel açık kullanıcı isteği, kapsamlı proje tercihi, seçilen şablon ve varsayılan görünüm sırasını uygula. Eski tasarım kararları veya ajan dersleri yeni isteği engelleyemez; güvenlik/yetki/yayın koşulları değişmez.
2. PR açıklamasında `## Kural değerlendirmesi` bölümü olsun.
3. `node tools/rules-check.mjs` ve `node --test server/*.test.mjs` geçmeden birleştirme yok.
4. Renk, düğme, ikon zemini, çerçeve, kart ve tablo biçimleri değişebilir; her stil değişikliğinde anayasayı değiştirme. Tasarımı yalnız açık kalıcı kayıt isteğiyle, adı ve kapsamıyla düzenlenebilir tercih olarak kaydet.
5. Uygulama, web sitesi ve oyun üretim hedefidir. Şablon, tema, element ve beceri bu hedefe yardımcı kaynaklardır; kabuk stili üretilen projeye zorla aktarılmaz.
6. Arayüze dokunan işte önce kökteki `DESIGN.md` dosyasını oku: Gitmapp kabuğunun varsayılan görünümü ve üretilen projeler için Özgünlük kuralı oradadır. Bu dosya da stil kilidi değildir; 1. maddedeki öncelik geçerlidir.
7. Metin, sekme ve düğme etiketlerinde `docs/ARAYUZ-SOZLUGU.md` (`K10: arayuz-dili`) uy: tek doğru Türkçe terim kullan, eş anlamlı yığma (`X / Y`), aktif sekme-başlık tekrarı ve iç kimlik/kişisel depo adı sızıntısı yapma.
