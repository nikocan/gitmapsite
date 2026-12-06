# Stüdyo’da birlikte planlama

## İncelenen geliştirme akışları

| Akış | Gitmapp’teki durum |
| --- | --- |
| Hızlı ve Otomatik | Hızlı, açık değişiklik isteğini doğrudan uygular. Otomatik, uzun yeni proje isteğine plan önerir. Yazarken gösterilen istek türü ile gönderim aynı kuralları kullanır. Tasarım seçeneklerini açıkça isteyen prompt Planlı akışa gider. |
| Planlı | Mevcut önizleme, proje amacı ve ekli görseller modele bağlam sağlar. Seçili öğe varsa hedef plan boyunca korunur. Kullanıcı soru sorabilir, kararı yanıtlayabilir, bir adımı değiştirebilir veya çıkarabilir. Üretime son düzenlenmiş plan gider. |
| Stüdyo Ajanı | Sıralı iş listesi sunar. Kullanıcı adımları elle düzenleyebilir ve açık onayla başlatır. Görsel bir işin adımı hedef öğeyi, küçük ekran davranışını ve kontrol ölçütünü tarif eder. |
| Kod Ajanı | Bağlı depoyu okur, kapsamı değiştiren belirsizlikte bir soru kartıyla bekler, yanıt alınca aynı çalıştırmayı sürdürür. Depo içindeki tasarım kılavuzları ve Design Intelligence önerisi görev bağlamı sağlar. Dal, kontrol ve yayın akışı geliştirme oturumu kurallarını izler. [Geliştirme modu](GELISTIRME_MODU.md) |

## Tasarım yol haritası denetimi

| Plan | Kodda görülen durum |
| --- | --- |
| A1 · Konumlu ekleme | Bölüm ve görsel ekleme çalışıyor. Ekleme hâlâ sayfa sonuna yapılıyor. Bölümler arasındaki ekleme çizgisi ve konum seçimi açık. |
| A2 · Yerinde metin ve çoklu seçim | Seçili tek öğe için özellik ve metin düzenleme, sürüm geçmişi ve geri alma var. Yerinde çoklu seçim ve toplu düzenleme açık. |
| A3 · Palet, şablon bölümü ve elementler | Tema, şablon ve element katalogları mevcut. Seçili konumda şablon bölümü ve element ekleme akışı açık. |
| A4 · Görsel, video ve eklentiler | Görsel ekleme ve seçili görseli değiştirme çalışıyor. Videoyu ve eklentiyi aynı öğe düzenleyicisinden ekleme akışı açık. |
| A5 · Çıktı paneli ve bağlantılar | Önizleme, Tasarım, Kod ve Formlar çalışma alanında kullanılabiliyor. Dış siteler için ortak okuma görünümü ve bağlantıyı tasarım referansına dönüştürme açık. |
| A6 · Komutla tasarım | Seçili öğeye doğal dille komut göndermek mümkün. Bu çalışma, seçimi planlama ve onaylanan üretim isteğine de taşıyor. Yol haritasındaki konumlu ekleme ve palet komutları açık. |
| Next Workspace ve Creative Collection | Kaynak öğe seçimi, düzenleme isteği aktarımı ve hareket örnekleri ayrı geliştirme dallarında bulunuyor. [Next Workspace](https://github.com/nikocan/gitmapsite/tree/next-workspace-foundation), [Creative Collection](https://github.com/nikocan/gitmapsite/tree/spectrum-creative-collection-v1) |
| Design Intelligence ve Auto Improve | Sektör, görsel yön, bileşen ve teknoloji önerileri alınabiliyor. Önizlemede JavaScript hatası, boş ekran, taşma ve kontrast sinyalleri var. Düzeltmeler aynı boyut ve temada yeniden ölçülüyor. Otomatik ekran görüntüsü incelemesi açık. [Design Intelligence](DESIGN-INTELLIGENCE.md), [Üretim akışı denetimi](URETIM-AKISI-DENETIMI.md) |

## Bir tasarım kararı nasıl ilerler?

1. Kullanıcı amacını, referansını ve varsa seçili öğeyi gönderir. Model ana görevi, değişikliğin kapsamını ve mevcut tasarım tercihlerini birlikte değerlendirir.
2. Plan, uygulanacak adımları ve kararların kullanıcı açısından kısa gerekçelerini gösterir. Örneğin tek sütun önerisi, 390 pikselde kartların okunmasını kolaylaştırdığı için açıklanır. Varsayımlar ve planlanan kontroller kartta görülebilir.
3. Önemli bir seçim eksikse tek bir netleştirme sorusu sunulur. Bir seçeneği tıklamak yanıtı giriş alanına yazar. Kullanıcı yanıtı düzenleyip gönderebilir. Bir tasarımın nedenini sorduğunda, yanıt taslağı değiştirmeden gösterilebilir.
4. Plan düzenlendikten sonra **Geliştirmeyi başlat** ile güncel kapsam üretime gider. Onaylanan kapsam işin **İstek** ayrıntısında görünür. Açık bir soru varken plan onay bekler. Plan açıkken otomatik önizleme onarımı bekler. Model ayarlarındaki akıl yürütme düzeyi seçili sağlayıcının ayarıdır. Plan kartı gözden geçirilebilen kararları ve gerekçelerini gösterir.

## Araştırma dayanakları

- Lovable’ın akışı, gözden geçirilen metnin doğrudan düzenlenmesini ve son sürümün onaylanmasını temel alıyor. Gitmapp’te düzenlenen adım bir sonraki plan isteğine ve üretime taşınır. [Lovable Plan mode](https://docs.lovable.dev/features/plan-mode)
- Replit, bir taslağı çalışma başlamadan önce tartışmaya ve sonraki sonuçları ayrı olarak incelemeye açıyor. Gitmapp’in plan isteği mevcut önizlemeyi okur ve uygulama onayını bekler. [Replit Plan Mode](https://replit.com/blog/introducing-plan-mode-a-safer-way-to-vibe-code), [Replit Task board](https://docs.replit.com/references/agent/task-board)
- v0’ın tasarım aracı, doğal dil isteğini canlı önizlemedeki seçili öğeye bağlıyor. Gitmapp seçimi plan ve üretim çağrılarına bağlam olarak gönderir. [v0 Design mode](https://v0.app/docs/design-mode)

## Claude Code ve Codex karşılaştırması · 6 Aralık 2026

Anthropic, Sonnet’i günlük geliştirme ve Opus’u karmaşık mimari kararlar için öneriyor. OpenAI, GPT-6.2 Sol’u günlük kod işleri ve GPT-6.2 Astra’yı birden çok bileşene yayılan işlerde konumlandırıyor. Stüdyo’da model ve akıl yürütme düzeyi, isteğin sohbet, planlama veya uygulama olarak işlenmesinden bağımsız seçilir. [Claude Code model ayarları](https://code.claude.com/docs/en/model-config), [ChatGPT Work ve Codex modelleri](https://learn.chatgpt.com/docs/models)

| Davranış | Resmî kaynakta gördüğümüz | Stüdyo uygulaması |
| --- | --- | --- |
| Sohbetten plan ve uygulamaya geçiş | Claude Code Plan Mode keşif ve öneriyi, kod düzenleme izninden ayırıyor. Codex de planı değişiklik öncesinde gözden geçirmeye açıyor. [Claude Code oturum ve izinleri](https://code.claude.com/docs/en/how-claude-code-works), [Codex çalışma akışları](https://developers.openai.com/blog/mastering-codex-remote-for-engineering) | Sohbet, Planla ve Geliştir tek istem kutusunda. Önizleme ve tuval aynı konuşmayı kullanır. Sohbet seçiliyken bir eylem cümlesi de yalnız yanıt isteğidir. Onaylanan plan işlem kaydına eklenir. |
| Bağlantı kopması ve işin devamı | Codex App Server, devam eden konuşmaya aynı kimlikle yeniden bağlanır. Kodun bulunduğu ortam ve izinler oturuma bağlıdır. Codex CLI 0.174.0 yeniden bağlantıda kaçan yanıtların alınmasını ve sıranın geçmiş güncellenene kadar beklemesini iyileştirdi. [Codex App Server](https://github.com/openai/codex/tree/main/codex-rs/app-server), [Codex CLI 0.174.0](https://github.com/openai/codex/releases/tag/rust-v0.174.0) | Stüdyo aynı bulut işini yeniden izler. Ajan tamamlanan adımı kaydeder. Sekme yenilenirse sonucu alınan adım tekrar gönderilmez. Kalan adımlar kullanıcı devam ettiğinde sırayla çalışır. |
| Hesap ile çalışma bağlamı | Claude Code bulut oturumu sohbeti ve bağlı araçlarda süren işleri izler. Codex bağlantı ve araç durumlarını oturum düzeyinde gösterir. [Claude Code bulut oturumları](https://code.claude.com/docs/en/claude-code-on-the-web), [Codex App Server bağlantı durumu](https://github.com/openai/codex/tree/main/codex-rs/app-server) | Bağlantılar’dan aynı projeye, sohbete ve açık çalışma görünümüne dönülür. Bağlantı kurulduğunda yeni bir uygulama isteği başlamaz. |
| Beceriler | Claude Code ve Codex görevle ilgili beceri açıklamalarını kullanıyor, gerektiğinde ayrıntıları yüklüyor. Claude Code 2.1.337 desteklenen oturumlarda çalışan bir beceriyi arka plana alma seçeneği ekledi. [Claude Code Skills](https://code.claude.com/docs/en/skills), [Anthropic beceri deposu](https://github.com/anthropics/skills), [Claude Code 2.1.337](https://github.com/anthropics/claude-code/releases/tag/v2.1.337), [Codex becerileri](https://learn.chatgpt.com/docs/build-skills) | Gitmapp mevcut beceri seçimini kullanır. Çalışma kaydı, sunucunun o adım için bildirdiği uzmanlıkları ve kaynaklarını gösterir. |

## Kod ve testler

- `index.html` istek türü, plan kartı, planın saklanması, geri bildirim ve onay akışını yönetir. `server/prompts.mjs` kullanıcıya gösterilen plan alanlarını doğrular. `server/server.mjs` plan ve üretim çağrılarına güncel kapsamı ekler.
- `node --test server/prompts.test.mjs server/skills.test.mjs tools/acceptance/v6279-conversation.test.mjs tools/acceptance/v6279-plan-persistence.test.mjs` planın yapısını, önceki projelerin uyumunu ve onay gereken akışı sınar.
- `tools/acceptance/v6530.mjs` yerel test sağlayıcısıyla 390, 768 ve 1440 pikselde soru, yanıt, elle düzenleme ve üretim onayı akışını sınar.
- `tools/acceptance/v6560.mjs` aynı sohbetin tuvalde kullanılmasını, açık plan onayını, bağlantıdan dönüşü ve bir bulut adımının yenilemeden sonra yeniden gönderilmeden tamamlanmasını sınar.
