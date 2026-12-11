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

### Yan vurgu çizgisi yok — Antigravity sade yüzeyler

| Alan | Değer |
| --- | --- |
| Ad | Yan vurgu çizgisi yok |
| Kapsam | Gitmapp kabuğu (Sohbet, Stüdyo, Kod Ajanı, paneller, yönetim ekranları) ve kabuğun ürettiği arayüz parçaları (`index.html`, `spectrum/`, `catalog/`, `skills/`, sunucu raporları). Üretilen projelerin kendi şablon dosyaları (`templates/`, `projects/`) ayrı kapsamdır. |
| Tercih | Kart, alıntı, not, durum ve "Şu an" gibi yüzeylerde **kalın sol (inline-start) çizgi kullanılmaz**; düğme gibi görünen kutu hissi verilmez. Yerine Antigravity tarzı sade yüzey: 1 px ince çizgi (`--ag-hairline`), hafif ton (`--ag-surface`, `--ag-surface-strong`), 12 px köşe (`--ag-radius`), durum için küçük nokta/renk tonu, canlı işte nefes alan nokta, metin parıltısı ve alttan akan ince ışık. Fark satırları renkli zeminle gösterilir. |
| Kaynak ve tarih | Kullanıcı isteği, 2026-12-11: "Şu an bölümündeki sol tarafta uzun çizgi var, buton gibi duruyor; bu stili tasarımdan tamamen çıkar, asla hiçbir yerde kullanma; Antigravity tarzı sade stiller oluştur." |
| Durum | Etkin (v6.109.0). Kural kapısı K2b (`yan-cizgi`) kabukta yeni kalın sol çizgiyi hata sayar. Tercih kaldırılırsa kural da aynı PR'da kaldırılır. |

### Çerçevesiz yüzeyler — sıcak ve sade

| Alan | Değer |
| --- | --- |
| Ad | Çerçevesiz yüzeyler |
| Kapsam | Gitmapp kabuğu (yukarıdaki "Yan vurgu çizgisi yok" ile aynı kapsam). Üretilen projeler ayrıdır. |
| Tercih | Varsayılan olarak kart, panel, liste, düğme ve ikon çevresinde **çerçeve kullanılmaz**. Ayrım boşluk, yüzey tonu ve yalnız yüzen öğelerde yumuşak gölgeyle yapılır. İnce çizgi yalnız odaklanmış yazı alanı halkası, tablo satır ayırıcısı ve kod farkında, düşük tonla kalır. Bu kayıt "Yan vurgu çizgisi yok" kaydındaki "1 px ince çizgi (`--ag-hairline`)" önerisinin yerini alır; kalın sol çizgi yasağı sürer. Uygulama planı: `docs/TASARIM-YENILEME-PLANI.md`. |
| Kaynak ve tarih | Kullanıcı isteği, 2026-12-11: "Daha yumuşak, sıcak; buton, ikon veya çerçeve fazla olmasın, her yerde çerçeve kullanma; bu çerçeve konusunu da kurallardan çıkaralım." |
| Durum | Etkin (v6.115.0). Renkler `spectrum/tokens.css`; çerçevesiz kabuk kuralları `spectrum/gemini-purity.css` › "v6.115 Çerçevesiz yüzeyler". |

