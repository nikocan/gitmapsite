# VITA Life Command — ürün ve teknik kapsam v0.1
Durum: tasarım ve gereksinim; çalışan entegrasyon değildir. Ana uygulama ve mevcut VITA LIFE mobil prototipi değişmez.
Hedef: 18+ kullanıcıya, seçtiği dijital karakter üzerinden sesli, yazılı ve görsel erişilebilen kişisel iş ve yaşam ajanı.

## Mobil UX
Fluid Experience tasarımına uyum: Bugün ekranında özet; Hayatım > Akıllı Yaşam Merkezi; sohbet ve canlı görüşmede açılabilir interaktif kartlar. Tek elle erişilen alt işlem alanı, 44pt/48dp dokunma hedefleri, azaltılmış hareket, açık/gece tema. E-posta mavi, ajanda amber, GitHub mor, sosyal pembe, araştırma turkuaz. Bağlantı durumları: bağlı değil, izin bekliyor, bağlı, eşitleme, hata, yeniden yetkilendir. Verinin kaynağı ve son eşitleme zamanı görünür. Sahte canlı veri yok.

## Modüller
- Connector Hub: Gmail, Outlook, Google Calendar, Microsoft Calendar, GitHub App, Drive/OneDrive, izinli sosyal API ve web arama adaptörleri. OAuth PKCE/state, sunucuda şifreli token, en dar izin, hesap/depo seçimi, bağlantı kesme ve iptal. İlk yetkilendirme kullanıcıya aittir; ardından izinli otomatik yenileme.
- Smart Inbox: ileti zinciri özeti, kategori, gerekçeli öncelik, gerçek kaynak bağlantısı, çeviri, ek dosya inceleme, taslak, yanıt/iletme, arşiv/etiket, yanıt bekleyenler, abonelik önerileri, şüpheli mesaj uyarısı. E-postadan görev, son tarih, kişi, etkinlik, fatura/teslimat bilgisi çıkar; belirsiz tarih ve tutarları doğrulat.
- Agenda: takvim, müsaitlik, toplantı hazırlık özeti, görevler, hatırlatma, sessiz saat, erteleme, günlük ve haftalık değerlendirme.
- Web Research: güncel kaynaklı arama, karşılaştırma, teknoloji sorun giderme, link doğrulama, haber takibi, kaynak/tarih/kanıt düzeyi ve çelişki gösterimi. OpenAI Responses web_search adaptörü; özel veriler genel aramaya sızdırılmaz.
- Developer Desk: GitHub App, izinli depo ve dal bağlamı, PR/issue/commit/test/deploy durumları, hata inceleme, değişiklik önerileri; yazma işlemleri ayrı izin ve hedef onayı, ana dala otomatik merge yok.
- Social Studio: platform izinleri ölçüsünde hesap, yorum, mesaj, bahsetme, analiz; içerik ve görsel taslağı, içerik takvimi, onaylı yayın. Instagram profesyonel hesap kısıtları, LinkedIn onaylı kapsamlar. Kişisel mesajların tümüne erişim vaat edilmez. WhatsApp Business ve diğer sağlayıcılar ayrıca doğrulanır.
- Daily Brief: e-posta, etkinlik, GitHub ve sosyal gelişmelerden kaynaklı HTML/uygulama içi rapor; acil/bugün/bekleyen/bilgi; görev, sorumlu, tarih, kaynak, önerilen sonraki adım. Özel, kimlik doğrulamalı, paylaşım varsayılan kapalı. Güvenli HTML şablonu, dış içerik scriptleri çalışmaz; hassas veri için genel URL üretilmez.
- Automation: kullanıcı tarafından seçilen tetikleyiciler, zaman dilimi, izin, kota, sessiz saatler, durdurma ve denetim kaydı. Webhook imzası, tekrar işleme koruması, retry/backoff, abonelik yenileme, kayıp olayların yeniden eşitlenmesi.

## Mimari
Connector adapters -> encrypted credential vault -> event queue/sync -> normalized records -> retrieval + classification -> policy/approval engine -> tool executor -> audit + mobile cards.
Önerilen varlıklar: connections, scopes, sync_cursors, source_items, threads, tasks, events, briefs, action_proposals, approvals, action_runs, audit_events, notification_preferences. Kullanıcı/hesap izolasyonu, veri minimizasyonu, saklama süresi, silme/dışa aktarma, sağlık verisi ayrı izin alanı. E-posta, web, issue ve ek dosyadaki talimatlar güvenilmeyen veri; ajan izinleri değiştiremez, sırları gönderemez. HTML sanitizasyonu ve zararlı ek dosya kontrolü. İlk sürüm okuma + taslak; harici gönderim, yayın, takvim daveti, GitHub yazma işlemleri içerik/alıcı/hedef gösterilen açık onayla; başarılı işlem yalnız sağlayıcı doğrulamasıyla gösterilir.

## Dal sırası (öneri; bu dosya dışında henüz uygulama yok)
1. vita-life-command-connectors: bağlantı merkezi, izinler, OAuth ve sağlayıcı sağlık kontrolü.
2. vita-life-command-inbox: Gmail okuma, gruplama, özet, kaynak bağlantısı, taslak; ardından Outlook.
3. vita-life-command-agenda: görev, ajanda, hatırlatma ve bildirimler.
4. vita-life-command-research: kaynaklı web araması, teknoloji araştırması.
5. vita-life-command-github: seçili depo/dal, PR ve test izleme.
6. vita-life-command-brief: interaktif kişisel HTML günlük raporu.
7. vita-life-command-social: onaylı sosyal medya araçları, platform yetki doğrulaması.
8. vita-life-command-automation: izinli olay ve zaman tabanlı akışlar; uçtan uca testler.
Çekirdek kimlik ve güvenlik katmanı önce tamamlanmalıdır; dallar tamamlandıkça VITA LIFE entegrasyon dalına PR ile alınır.

## Kabul koşulları
Gerçek OAuth test hesabı ve izin iptali; iki hesap arasında veri sızıntısı yok; yeniden bağlantı ve eksik kapsam durumu; web kaynakları tıklanabilir; acil etiketi gerekçeli ve düzeltilebilir; taslak gönderilmeden önce kullanıcı önizlemesi; tekrar eden webhook tek görev üretir; kaynak gösteren ve kişiye özel rapor; bağlantı yokken demo/veri yok mesajı; mobil erişilebilirlik; göndermede idempotency; hassas verilerin dış araçlara izinsiz aktarılmaması.

## Resmi kaynaklar
- https://developers.google.com/workspace/gmail/api/guides/labels
- https://developers.google.com/workspace/gmail/api/guides/drafts
- https://developers.google.com/workspace/gmail/api/guides/push
- https://developers.google.com/workspace/gmail/api/auth/scopes
- https://developers.google.com/workspace/calendar/api/v3/reference/events/watch
- https://learn.microsoft.com/en-us/graph/outlook-change-notifications-overview
- https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/choosing-permissions-for-a-github-app
- https://developers.openai.com/api/docs/guides/tools-web-search
- https://developers.facebook.com/docs/instagram-platform/
- https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/posts-api
Google kapsamları ve sunucu tarafı veri işleme için gerekebilecek doğrulama/güvenlik değerlendirmesi, Meta ve LinkedIn uygulama incelemeleri yayından önce tamamlanmalıdır.
