# Gitmapp Arayüz Sözlüğü ve İfade Disiplini

Bu belge Gitmapp kabuğunda (`index.html`, `spectrum/`, `catalog/`, `skills/`) kullanılan **tek doğru Türkçe terimleri** ve **yasaklı eş anlamlı / tekrar kalıplarını** tanımlar.

Kural kapısı `tools/rules-check.mjs` (`K10: arayuz-dili`) bu kuralların makineyle denetlenebilen kısmını her PR'da otomatik doğrular.

## 1. Tek Doğru Terim Tablosu

| Tek doğru terim | Bağlam | Kullanılmayacak eş anlamlı / jargon |
| --- | --- | --- |
| **Yayın** | Sekme / bölüm adı | `Dağıtım`, `Dağıtım ve Yayın`, `Yayın / Teslim`, `Yayın / Masaüstü`, `Web Adresi ve Yayınla` |
| **Yayınla** | Birincil eylem düğmesi | `Canlıya Al / Yayınla`, `Canlıya Al` |
| **Dallar** | Sekme adı (GitHub bölümü) | `Dallar & PR`, `Depo & PR` |
| **Dallar ve incelemeler** | Menü / eylem başlığı | `Dallar & PR Önerileri` |
| **Kaynaklar** | Web yakalama çekmecesi / düğmesi | `Sepet` (yakalama bağlamında) |
| **N kaynağı ekle** | Yakalanan referans ekleme çipi | `N yakalanan kaynağı ekle` |
| **İzinleri yenile** | Bağlı hesap izni yenileme | `İzinleri Güncelle / Yenile` |
| **Sunucu Profili** | Sunucu ayar kartı | `Sunucu / Hosting Profili` |
| **Oyun testi** / **Oyun Test Hazırlığı** | Stüdyo oyun kalite paneli | `Playtest`, `Oyun Playtest Hazırlığı` |
| **Asistan Kalite ve Risk Kapısı** | Stüdyo asistan kalite paneli | `Asistan Eval ve Risk Kapısı` |
| **Test şablonunu indir** | İndirme düğmesi / durum mesajı | `Eval JSON indir`, `Eval şablonu` |
| **ör. kullanici/proje** | Depo ekleme yer tutucusu | Canlı arayüzde kişisel depo adı (`nikocan/...`) |
| **Otomatik eşleştirme** | Müşteri arayüzündeki yönlendirme etiketi | `Gemini · Neon Orkestra`, `Antigravity · Neon Orkestra` |

## 2. Zorunlu Başlık ve İfade Kuralları

1. **Ham kopyalama yasağı:** Kullanıcının konuşma dilinde söylediği eş anlamlı çiftler (`X / Y`, `X ve Y`) düğme veya sekme etiketine aynen kopyalanmaz; yukarıdaki sözlükten tek, kısa ve net Türkçe terim seçilir.
2. **Sekme-başlık tekrarı yasağı:** Seçili sekmenin adı panel gövdesinde hemen altında aynı metinle tekrar edilmez. Aynı panelin üst sekme çubuğunda bulunan hedefler gövde içinde ikincil düğme olarak yinelenmez.
3. **Tek durum gösterimi:** Üst çubukta gösterilen aktif mod ve durum metni, alt bölme başlıklarında aynı kelimelerle tekrarlanmaz.
4. **İç veri sızıntısı yasağı:** Ham uygulama kimlikleri (`app:...`), dahili motor adları ve geliştiriciye ait gerçek depo adları müşteri arayüzünde gösterilmez.
5. **Türkçe önce, sade dil:** "Sen" dili kullanılır; teknik kısaltmalar yerine kullanıcının anladığı eylem adı seçilir.
