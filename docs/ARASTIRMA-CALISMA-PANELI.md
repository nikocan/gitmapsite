# Araştırma: Çalışma paneli (sohbet yanında akan iş özeti)

**Tarih:** 2026-12-11 · **Sürüm:** 6.108.0
**Kaynak istek:** "Bir işlem yaptığında yanda otomatik bir panel açılıyor ve akışta yaptığı işleri bu sayfada özetleyip açıklama yaparak ilerliyor; böylece prompt alanı kalabalık olmuyor. Bu sistemi Gitmapp için uygula."

## 1. İncelenen davranış (Claude masaüstü)
- İş başlayınca sağda panel kendiliğinden açılır; sohbet solda okunur kalır.
- Sohbette yalnız kısa satırlar kalır ("Kullanıldı: … ve 2 adım daha ›"); tıklanınca ayrıntı açılır.
- Panel işi bölüm bölüm doldurur, her bölümde ne yapıldığını açıklar; sonuç aynı yerde kalır.

## 2. Gitmapp'teki durum (önce)
- `WorkJournal` (v6.97) son altı adımı **sohbetin içinde** gösteriyordu; uzun işlerde akış ve istem alanı kalabalıklaşıyordu.
- Sağda tek birleşik panel vardı (Önizleme · Web · Kod · Sunucu · Bağlan). Anayasa §5 "aynı işlevi tekrarlama" gereği yeni bir panel açmak yerine bu panele **Çalışma** sekmesi eklendi.

## 3. Uygulanan tasarım
| Parça | Karar |
| --- | --- |
| Sohbet izi | `WorkTrail`: durum, o anki/son adım, adım sayısı, süre ve "Çalışma paneli ›". Ekran okuyucu için `role=status`. |
| Panel | `WorkPanelView`: kaynak (Sohbet/Stüdyo/Kod Ajanı), başlık, durum, "Şu an" kartı, bitince özet + sonuç + sonraki adım, aşamalar (açıklamalı, açılır), değişen dosyalar, çıktılar (PR, önizleme, kod). |
| Aşamalar | Araç türünden: plan, inceleme, üretim, kontrol, kaydetme/yayın. Her aşamanın sabit, jargon içermeyen açıklaması var. |
| Otomatik açılma | Yalnız yeni başlayan işte ve ≥960 px ekranda. Kullanıcı başka bir sağ panelde veya Stüdyo bölmesindeyse ekranı değiştirmez; sekmede nokta görünür. Panelin altından kapatılabilir; tercih cihazda. |
| Yerleşim | Çalışma sekmesi ≥1240 px'te sohbetin yanında sabit; iğne ile üzerine açmaya geçilir. Telefonda izden açılır. |
| Geçmiş | Son 12 iş panelin üstündeki listeden seçilebilir. |
| İzlenebilirlik | `gm:track` → `work_panel` (open, auto-open, auto:on/off). |

## 4. Sonraki adımlar (öneri)
- Sunucu tarafında ajanın kendi "neden yaptım" açıklamalarını (`activity.explain`) göndermesi; şimdilik aşama açıklamaları sabit.
- Stüdyo önizleme bölmesi açıkken Çalışma'yı bölmenin içinde ikinci sekme olarak gösterme.
- İş bitince panelde "Sohbete özet ekle" düğmesi.
