# Gopilot işlem kredileri (9.2.3)

- **Nerede?** Yönetim → Ödemeler → Kredi paketleri ve Gopilot işlem kredileri. Sunucu kuralları `server/gopilot-pricing.mjs`, `server/payments.mjs` ve `server/gopilot-voice.mjs` içinde.
- **Ne yapar?** Paketler bonus dahil 100 / 330 / 1.150 kredi için 299 / 699 / 2.099 TL. İlk açılış geçişi yalnız eski varsayılanlarla eşleşen etkin satırları bir kez günceller. Ödeme geçmişi ve bakiyeler değişmez. Geri dönüşte fiyatları panelden eski değerlerine getirin.
- Sohbet 0, Oti sesli görüşme başlayan dakika başına 6, görsel 4, site 5, uygulama 16, oyun 41 kredi. Stüdyo içindeki ortak plan ve Neon aşamaları üretim bedeline dahildir. Her başarılı üretim veya revizyon bir işlemdir. Bağımsız plan, inceleme ve diğer araçlar mevcut sınıf tarifesini kullanır. Kişisel API krediden muaftır.
- Oti ses ücreti veri kanalı açıldığında başlar. Sunucu süreyi denetler. Bağlantı veya bakiye kaybında görüşmeyi sonlandırır. Tek süreçli SQLite kurulumunda yeniden başlatma sonrası açık çağrıları kapatmayı dener. MP3 okuma, ayrı Persona ve saha uygulamaları bu görüşme tarifesinin dışındadır.
- **Testler** `node --test server/*.test.mjs`, `node --test tools/release-check.test.mjs` ve `node tools/rules-check.mjs`. Yayından önce test ortamında ödeme sağlayıcısı ile WebRTC çağrı kapatmasını ayrıca doğrulayın.
