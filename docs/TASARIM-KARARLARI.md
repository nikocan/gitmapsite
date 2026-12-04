# Tasarım tercihleri ve geçmişi

Bu dosya görsel tercih ve uygulama geçmişidir; güvenlik veya yayın yetkisi vermez. Tasarımda kullanıcının güncel açık isteği → kapsamlı proje tercihi → seçilen şablon → varsayılan görünüm sırası geçerlidir. Bir geçmiş karar yeni görünümü engellemez.

## Kalıcı kayıt nasıl yapılır?

Bir stil değişikliğini uygulamak ve onu sonraki işlerde tercih olarak hatırlamak ayrı işlemlerdir. Kalıcı kayıt yalnız kullanıcının açık "kalıcı kaydet" veya "anayasaya ekle" isteğiyle yapılır. Kullanıcı kaydı daha sonra değiştirebilir, kaldırabilir veya tek görevde farklı bir tasarım isteyebilir.

Her kayıtta şu bilgiler bulunur:

| Alan | Anlamı |
| --- | --- |
| Ad | Kullanıcının tanıyacağı kısa tercih adı |
| Kapsam | Kabuk, belirli proje, sayfa veya bileşen |
| Tercih | Uygulanacak görünüm; zorunlu güvenlik kuralı değildir |
| Kaynak ve tarih | Kaydetme isteği ve tarihi |
| Durum | Etkin, değiştirilmiş veya kaldırılmış |

Projeye ait tercih o projenin tasarım tercih dosyasında tutulur. Bir şablonun görünümü veya tek görevdeki sonuç, bütün projelere ait kurala çevrilmez. Yeni tercih kapsamı dışındaki ekranları değiştirmez.

## Geçmiş uygulamalar — bağlam, zorunlu stil değil

- **v6.35, 4 Aralık 2026:** marka ikonu siyah/antrasit ve açık sincap olarak uygulanmış; `brand/app-icon.svg` ve `catalog/ambient-motion.css` kullanılmıştır. Boş ekranda ve durum ışığında ambient, çalışma panellerinde opak yüzey kullanılması o sürümün tercihidir.
- **v6.35:** ChatGPT/Codex referansıyla sistem yazı tipi, düz sohbet, tek mesaj kutusu ve isteğe bağlı Önizleme/Tasarım/Kod alanları uygulanmıştır. Taslağın ve önizleme durumunun korunması sürer; yerleşim değiştirilebilir.
- **v6.38:** Dribbble referansıyla pembe vurgu, pastel önizleme ve hap biçimleri `catalog/dribbble-skin.css` içinde uygulanmıştır. Bu görünüm mevcut bir varsayılandır; aynı renk veya biçimi koruma yükümlülüğü getirmez.
- **v6.38.1:** katalog sekmeleri yalnız yazı ve etkin durumda dolgu kullanmıştır. Bu karar ikonları her yerde düğmeye dönüştürmez; sekme biçimi de değiştirilebilir.

## Etkin kalıcı tercihler

Bu düzenlemede geçmiş stil kararları kendiliğinden etkin kalıcı tercihe dönüştürülmedi. Yeni bir kayıt ancak kullanıcı açıkça istediğinde, yukarıdaki kapsam ve kaynak bilgileriyle eklenir.
