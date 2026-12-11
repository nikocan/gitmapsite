# Açık konular ve uyarılar

Yeni bir işe başlamadan önce bu listeye bak. İlgili bir konuya dokunulduğunda kullanıcıya hatırlat; konu kapanınca satırı “Kapananlar”a taşı.

## Canlıda doğrulanması gerekenler
- [ ] **Yapay zekâ ile çalışan kısımlar test edilmedi** (geliştirme ortamında yapay zekâ anahtarı yoktu): Ajan Merkezi senaryo sınavı, “Geri bildirimden iyileştir”, ajan çalıştırmalarındaki yapay zekâ analizi, Core Agent analizi. Canlıda bir ajanla bir kez denenmeli. (v6.21–v6.23)
- [ ] **Raporlarda model bilgileri gerçek değerle görülmedi**: model, sağlayıcı, token, model süresi alanları canlıda bir çalıştırmadan sonra kontrol edilmeli; özellikle Anthropic yanıtında token alanlarının (`input_tokens`/`output_tokens`) doğru okunduğu. (v6.23)
- [ ] **E-posta gönderimi**: raporlar, yetkili onayları ve **değişiklik onayları** (normal ve acil değişiklikler e-postasız onaylanamaz) için Yönetim › E-posta (SMTP ya da Resend) ayarlı olmalı; ayar yoksa raporlar yalnız bağlantıyla paylaşılır. (v6.23)

## Karar bekleyenler
- [ ] **Kredi ve paketler**: zamanlanmış ajan çalıştırmaları ve sınavlar kullanıcının kredisinden düşüyor; şirket paketlerine nasıl yansıyacağı belirlenmeli. (v6.22)
- [ ] **Sözleşme maddesi**: şirketlerle yapılan sözleşmeye tarama ve sunucu erişim izni maddesi eklenmeli (uygulama sahiplik doğrulamasını zaten zorunlu tutuyor). (v6.21)
- [ ] **Mikro modül eşlemesi**: Mikro'nun paket bazında resmi modül listesi bulunamadı; Run/Jump/Fly eşlemesi tipik kapsamdır, resmi kaynakla doğrulanmalı. (v6.20)
- [ ] **SLA varsayılanları**: kritik 7 / yüksek 30 / orta 90 / düşük 180 gün sektör şablonlarından alındı; şirket sözleşmelerinde taahhüt edilecek süreler belirlenmeli. (v6.24)
- [ ] **ITIL 4 ve SOC 2 metinleri**: araştırma ikincil kaynaklara dayanıyor (docs/ARASTIRMA-YONETISIM.md); kurumsal müşteriye denetim iddiasında bulunmadan önce resmî metin ve denetçiyle teyit edilmeli. (v6.24)

## Sonraki adım olarak önerilenler
- [ ] **SLA ihlali bildirimi**: süresi dolan bulgu ve 48 saat içinde sonradan onaylanmayan acil değişiklik için yetkiliye otomatik uyarı e-postası henüz yok; şimdilik raporlarda görünüyor. (v6.24)
- [ ] **Zincir başını dış depoya sabitleme**: şu an e-postayla sabitleniyor; istenirse günlük olarak bir Git deposuna commit edilebilir. (v6.24)
- [ ] **Panel API yöntemi**: cPanel UAPI ve Plesk REST ile dosya/SSL/veritabanı yönetimi henüz bağlı değil; şu an yalnız tarama ve kurulum rehberi var. (v6.21)

## Geliştirici notları (tekrar etmesin)
- Dış (üçüncü taraf) içerik gösteren iframe'de `allow-scripts` ve `allow-same-origin` birlikte kullanılmaz: `srcdoc` ana sayfanın kökenini devralır ve yabancı script oturum anahtarını okuyabilir. Köprü `postMessage` ile çalışır. (v6.107.0)
- Sihirli Kesim parçasının CSS seçicisi kökün kendisini de kapsamalı (`:is([data-gm-part],[data-gm-part] *).sınıf`); yalnız alt öğe seçicisi kökün düzenini düşürür. (v6.107.0)
- İstemcideki `api()` yanıtın en üst düzeyindeki `credits` alanını kullanıcı bakiyesi sayar (`crEvent`). Harcanan tutar için `spent` ya da `cost` kullan.
- `htm` şablonlarında boş elemanlar kapalı yazılmalı: `<br/>`, `<input/>`, `<img/>`. `<br>` sayfayı bozar.
- Yeni `GET /api/x/:id` rotası eklerken aynı önekteki sabit rotaları (`/api/x/usage` gibi) ondan önce kaydet.

## Kapananlar
- (henüz yok)
