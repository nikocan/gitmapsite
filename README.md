## Gitmapp 9 — OpenAI geçişi

Oti ve ortak sohbet/Stüdyo deneyimi korunarak yeni model çağrıları OpenAI API üzerinde birleştirilir. [Geçiş, hesap sınırları ve yayın koşulları](docs/OPENAI-GECISI.md).

| Nerede | Ne yapar | Testler |
| --- | --- | --- |
| `server/public-text.mjs`, `spectrum/seven-workspace.js` (`gmPublicText`) | Kullanıcıya giden etkinlik, hata ve akış metinlerinden yapay zekâ model ve sağlayıcı adlarını çıkarır; teknik ayrıntı sunucu günlüğünde kalır (v9.61) | `server/public-text.test.mjs`, `tools/acceptance/v9610-studio-focus.mjs` |
| `spectrum/seven-tools.js` (`StudioLiveDock`), `spectrum/studio-focus.css` | Stüdyo tek odak satırı: çalışan işi prompt üstünde değişen tek cümleyle gösterir, “Adımlar” okuyla canlı akış açılır; sıradaki mesaj sohbet sonunda “Bekliyor · Şimdi gönder” olarak bekler (v9.61) | `tools/acceptance/v9610-studio-focus.mjs` |
| Asistanlar → Sahne → Araçlarım | Hesap sahibi Bağlantılar’da test edilmiş MCP aracını tek asistana bağlar. Sohbete “Araçlarım” veya “/araç stok_bul” yazılabilir. İki dakikalık tek kullanımlık onay olmadan çağrı yapılmaz. Paylaşılan telefon bağlantısı yetki vermez. | `node --test server/agent-mcp-actions.test.mjs` |
| `server/assistant-skills.mjs` | Hesap sahibinin asistan sohbetinde “Becerilerim” ile komutları aç. “Beceri ekle Özet: Üç madde yaz” ile şifreli kaydet. “OpenRouter ile Özet: metin” kişisel API bakiyesini kullanır. “Beceri güncelle Özet: Kısalt”, “Beceri geri al Özet” ve “Beceri kaldır Özet” yerel işlemlerdir. Paylaşılan mobil oturum kullanamaz. | `node --test server/assistant-skills.test.mjs` |
| `server/oti-follow.mjs`, `spectrum/dot.js`, `sw.js` | Oti → Görevlerim. Sunucuya ulaşan işlerin son 100 durumunu hesap bazında saklar. İsteğe bağlı günlük özet, şifreli sohbet tercihi ve Web Push sağlar. iOS ve iPadOS için Ana Ekran’dan açıp bildirim izni verin. | `node --test server/oti-follow.test.mjs` |
| `server/openai-speech.mjs` | Metin seslendirmede seçilen hesapla Realtime WebSocket açar ve PCM16 çıktısını FFmpeg (libmp3lame) ile MP3 yapar. [Kurulum ve kabul](docs/OPENAI-GECISI.md#sesli-görüşme-ve-mevcut-metni-seslendirme) | `server/openai-speech.test.mjs`, `server/openai-policy.test.mjs`, `server/personal-agent-mobile-app.test.mjs` |
| `server/openai-image.mjs` | Hesaba göre OpenAI Image API, özel görsel kaydı ve atomik kredi işlemi | `server/openai-image.test.mjs`, `server/creator.test.mjs` |
| `server/openai-realtime.mjs`, `spectrum/openai-realtime.js` | Sunucuda OpenAI SDP takası; tarayıcıda tek WebRTC, iptal ve komut tekrarını önleme | `server/openai-realtime.test.mjs`, `server/openai-realtime-client.test.mjs`, `server/dot-voice-quota.test.mjs` |
| `server/gemini-live.mjs`, `spectrum/gemini-live.js` | Sunucuda Gemini 4 Live (`gemini-4-live`) geçici jetonu (`POST /v1beta/auth_tokens`) ve araç şeması dönüşümü; tarayıcıda `BidiGenerateContentConstrained` WebSocket, PCM16 ses akışı, kesinti, araç ve oturum sürdürme. Oti birincil olarak Gemini 4 Live açar, sağlayıcı hatasında otomatik OpenAI Realtime'a geçer | `server/gemini-live.test.mjs`, `server/gemini-live-client.test.mjs`, `server/dot.test.mjs`, `server/dot-live-panel.test.mjs` |
| `spectrum/openai-workspace.js` | Ortak sohbet/model hesabı, özel medya taslağı ve sesli geçmiş köprüsü | `server/openai-workspace.test.mjs`, `tools/acceptance/openai-shell.mjs` |

Bu bölüm ve [OpenAI geçiş sözleşmesi](docs/OPENAI-GECISI.md) güncel 9.0 davranışını tanımlar. Aşağıdaki eski sürüm notlarında geçen sağlayıcılar ve kaldırılmış modül adları tarihçe içindir; yeniden etkinleştirme talimatı değildir.

# Gitmapsite — Uygulama Dünyası

## Kod Ajanı — Kullanıcılara Açık, Sor/Kodla, Paralel Görev ve Diff Önizlemesi (v9.59.1)

- **Kullanıcı kapsamlı erişim & izolasyon (`server/code-agent.mjs`, `server/tasks.mjs`):** Oturum açan her kullanıcı kendi GitHub depolarını bağlayabilir ve yalnızca kendi projelerini/çalıştırmalarını görür (`403` çapraz hesap koruması). Yönetici olmayan projelerde diğer yöneticilerin anahtarları veya sunucu `GITHUB_TOKEN` kullanılmaz, yerel `run_script`/`run_tests`/`local_sandbox` kapalıdır, `auto_deploy`, `deploy_workflow` ve `workflows` devre dışı bırakılır (proje sınırı 15), proje anahtarı (`gma_`) üretimi yalnız yöneticidedir.
- **Sor / Kodla kipleri:** `mode: "ask"` salt okunur analiz kipinde `write`, `edit`, `remove`, `run_script`, `run_tests` ve `run_workflow` engellenir; yanıt PR açmadan `answered` olarak döner. `mode: "code"` ayrı dal/PR açar ve dosya bazlı birleşik `Diff` (`diffs`, `diffStats`: `+eklenen / −silinen`) üretir.
- **Paralel görev kuyruğu & arayüz (`spectrum/seven-pages.js`, `spectrum/top-menu-drawer.js`, `spectrum/dot.js`, `index.html`):** Aynı kullanıcı için aynı anda en fazla 3 paralel görev (`429`), oturum başına tek aktif çalıştırma. Menü, Oti yönlendirmesi ve görev akışı kullanıcılara açıldı; yeni görev başlatma ve geçmiş geçişleri paralel akışta kilitlenmez.
- **Testler:** `node --test server/code-agent-user-codex.test.mjs server/tasks.test.mjs`

## Güvenlik ve Güvenilirlik Sertleştirmeleri (v9.58.0)

### Nerede
- Sunucu: `server/app-functions.mjs`, `server/app-billing.mjs`, `server/fullstack-bundle.mjs`, `server/dot-factory.mjs`, `server/fleet-bridge.mjs`, `server/publish-hosting.mjs`, `server/app-backend.mjs`, `server/server.mjs`.

### Ne yapar
- **Gerçek günlük organizasyon API kotası (`app_fn_usage_daily`):** 100 satırlık rota günlüğü budamasından bağımsız olarak UTC günü ve organizasyon bazında çağrı sayar; hem platformda hem bağımsız Node 22/SQLite paketinde (`/_fn/*` ve `/_billing/status`) `402 QUOTA_EXCEEDED` uygular.
- **Atomik onay kilidi (`dot-factory.mjs`):** eşzamanlı çift onayda (`pending → processing`) yan etkiler yalnız bir kez çalışır, hata olursa kayıt `pending` durumuna geri alınır.
- **Redirect SSRF koruması (`fleet-bridge.mjs`):** imzalı uzak köprü isteklerinde `redirect: "error"` zorlanır.
- **Gerçek TLS denetimi (`publish-hosting.mjs` `probeDomainTls`):** DNS ve TXT doğrulaması geçtiğinde HTTPS sertifikası `tls.connect` ile doğrulanmadan `ssl_status='ready'` verilmez (`provisioning` kalır).
- **Şifre sıfırlama e-posta kancası (`app-backend.mjs`, `fullstack-bundle.mjs`):** canlı `/_auth/reset-request` yanıtında kod ve kullanıcı varlığı sızdırılmadan sunucu/Resend üzerinden sıfırlama kodu gönderilebilir.

### Testler
- `node --test server/hardening-v9580.test.mjs` — `app_fn_usage_daily` budama dayanıklılığı ve bağımsız 402 kota testi, atomik çift onay yarış testi, `fleet-bridge` `redirect: "error"`, `tlsProbe` `provisioning/ready` geçişi ve `reset-request` e-posta kancası testi.

## Kod Ajanı Yükseltmesi: Yerel Shallow Git Sandbox, ripgrep, Dosya Silme ve PR Öncesi Test (v9.57.0)

### Nerede
- Sunucu: `server/code-agent.mjs` (`parseAllowedTestCommand`, `createLocalRepoSandbox`, `remove`, `search_local`, `run_tests`, `agent_projects.local_sandbox`).

### Ne yapar
- **`remove` eylemi:** korumalı olmayan dosyaları PR’da silinmek üzere (`sha: null`) işaretler; korumalı yollar reddedilir, aynı oturumda `current`/`list`/`grep` silinen dosyayı hemen hariç tutar.
- **Yerel shallow git clone sandbox (`createLocalRepoSandbox`):** `local_sandbox` etkin projelerde (veya `CODE_AGENT_LOCAL_SANDBOX=1` iken) `--depth=1 --single-branch` klon açar; GitHub belirtecini URL yerine `GIT_CONFIG_COUNT` HTTP başlığından verir ve tüm çıktılardan redakte eder. Çıkışta (`finally`) geçici klasör silinir.
- **`search_local` (ripgrep):** yerel klon içinde `rg --line-number --smart-case` ile hızlı arama yapar; `rg` yoksa JS taramasına, klon yoksa API `grep`’e düşer.
- **`run_tests` (PR öncesi doğrulama):** `parseAllowedTestCommand` yalnız `npm test`, `npm run test`, `node tools/rules-check.mjs`, `node --check <dosya...>` ve `node --test [dosya...]` komutlarına (`shell: false`, ayıklanmış ortam, 45 sn sınır) izin verir; kabuk enjeksiyonu reddedilir.

### Testler
- `node --test server/code-agent.test.mjs server/code-agent-lifecycle.test.mjs server/code-agent-token-heal.test.mjs` — izinli test komutları ve enjeksiyon reddi, `remove` PR silme + korumalı yol reddi, `rg` arama + `syncStaged`, PR öncesi hata → onarım → yeşil geçiş ve belirteç sızdırmaz klon testi.

## Supabase Management API Otomasyonu: Migrasyon, RLS Denetimi ve Edge Functions (v9.56.0)

### Nerede
- Sunucu: `server/dot-supabase.mjs` (`registerDotSupabase` ve saf SQL/RLS/Edge Function yardımcıları), `server/hosting-workspace.mjs`, `server/prompts.mjs`, `server/server.mjs`.
- Arayüz: `spectrum/publish-center.js` (`#pc-supabase-mgmt-card`).

### Ne yapar
- Mevcut OAuth akışını (`GET /api/dot/supabase`, PKCE, tek kullanımlık yenileme, `publishable` anahtar) bozmadan şifreli Personal Access Token (`sbp_...`, `POST /api/dot/supabase/token`, `GET /api/dot/supabase/status`) desteği ekler.
- SQL migrasyonu (`POST /api/dot/supabase/projects/:ref/migrate`): çalışma alanı `db/*.sql` dosyalarını veya özel SQL’i SQLite→PostgreSQL dönüştürerek, yasaklı/yıkıcı SQL koruması (`409 allowDestructive: true`) ve `public.gitmapp_migrations` kaydıyla uygular.
- RLS güvenlik denetimi (`POST .../rls-audit`): `public` şemasındaki tabloları ve politikaları denetler (`ok/warn/critical`) ve eksik tablolar için tek tıkla `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` düzeltme SQL’i üretir.
- Edge Function dağıtımı (`GET/POST .../functions`, `.../functions/deploy`) hazır şablonlarla (`hello-auth`, `whatsapp-webhook`, `telegram-webhook`) `FormData` yükler; gizli anahtar uçları (`GET/POST .../secrets`) asla değer döndürmez veya audit günlüğüne yazmaz. Tüm yazma uçları açık `confirm: true` onayı ister.

### Testler
- `node --test server/dot-supabase.test.mjs` — mevcut 3 OAuth testi + saf doğrulayıcı/dönüştürücü testleri, PAT (OAuth kapalıyken), RLS denetimi ve migrasyon korumaları, Edge Function `FormData` dağıtımı ve gizli anahtar izolasyonu.

## İki Yönlü WhatsApp Cloud API, Telegram Bot ve B2B/CRM Kanal Paketi (v9.55.0)

### Nerede
- Sunucu: `server/app-channels.mjs` (`registerAppChannels`), `server/project-workspace.mjs` (`b2b-omnichannel` şablonu), `server/fullstack-bundle.mjs` (kanal `.env.example` / `docker-compose.yml` değişkenleri), `server/prompts.mjs`, `server/server.mjs`.
- Arayüz: `spectrum/publish-center.js` (`#pc-channels-card` ve `b2b-omnichannel` şablon düğmesi).

### Ne yapar
- WhatsApp Cloud API (`GET` `hub.challenge`, `POST` `X-Hub-Signature-256` HMAC-SHA256) ve Telegram Bot (`X-Telegram-Bot-Api-Secret-Token` ve onaylı `setWebhook`) iki yönlü webhook alımını yönetir; sırları AES-256-GCM şifreli saklar ve `GET /api/apps/:id/channels` yanıtında asla düz metin döndürmez.
- Gelen mesajları idempotent (`external_msg_id` tekilliği) olarak `app_channel_contacts`, `app_channel_conversations` ve `app_channel_messages` tablolarına kaydeder; CRM aşama güncellemesi (`lead`, `qualified`, `customer`, `order_active`) sunar.
- AI yanıt taslağı (`POST /api/apps/:id/channels/conversations/:convId/ai-draft`) müşteri metnini güvenilmez veri olarak işaretler ve yalnızca `pending` taslak üretir; gönderim (`POST .../send`) açık `confirm: true` onayı olmadan reddedilir (`dryRun: true` simülasyonu desteklenir) ve API hatalarında sırlar redakte edilir.
- Çok dosyalı `b2b-omnichannel` şablonu bağımsız Node 22 + SQLite sunucusuna WhatsApp/Telegram webhookları, onaylı yanıt ve konuşmadan atomik B2B sipariş / 409 stok geri alma akışını ekler.

### Testler
- `node --test server/app-channels.test.mjs` — imza/challenge/token doğrulayıcıları, sahip izolasyonu ve şifreli sır koruması, WhatsApp/Telegram dedupe, AI taslak + HITL `confirm: true` + sır redaksiyonu ve `b2b-omnichannel` izole sandbox testi.

## Çok Dosyalı Proje Çalışma Alanı, SQLite Migration ve İzole Sandbox (v9.54.0)

### Nerede
- Sunucu: `server/project-workspace.mjs` (`registerProjectWorkspace`), `server/fullstack-bundle.mjs` (migrasyon çalıştırıcı `db/*.sql`, dinamik rota yükleyici `server/routes/*.mjs`, `public/*` statik sunum, `node --check` + `tests/*.test.mjs` + isteğe bağlı Docker sandbox), `server/hostinger-deploy.mjs`, `server/prompts.mjs`, `server/server.mjs`.
- Arayüz: `spectrum/publish-center.js` (`#pc-workspace-card`).

### Ne yapar
- **Çok dosyalı proje ağacı (`project_files`):** Uygulamalara tek dosyalık HTML sınırının ötesinde ilişkisel SQLite migrasyonları (`db/*.sql`, `schema_migrations`, `PRAGMA foreign_keys=ON`), programlanabilir ESM API rotaları (`server/routes/*.mjs`, atomik `ctx.tx`), istemci modülleri (`public/*`) ve entegrasyon testleri (`tests/*.test.mjs`) ekler. Çalışma alanı boş olan eski uygulamalarda tam 8 dosyalı çıktı aynen korunur.
- **Hazır başlangıç şablonları:** `b2b-erp` (cari, ürün, stok hareketi, atomik sipariş + yevmiye + kredi limiti + yetersiz stok rollback testi), `crm-messaging` (kişi, fırsat hunisi, çok kanallı konuşma ve mesaj dizisi) ve `blank-fullstack`.
- **Cerrahi düzenleme & izole sandbox doğrulama:** `PUT/PATCH/DELETE /api/apps/:id/workspace/file`, atomik `POST /apply`, `POST /bootstrap`, `POST /verify` (`node --check` + tüm `*.test.mjs` dosyaları + `WORKSPACE_SANDBOX_DOCKER=1` / `useDocker: true` ile yerel `node:22-alpine` konteyner izolasyonu) ve otomatik onarım döngülü `POST /ai-edit`. Tüm uçlar giriş ve uygulama sahipliğiyle korunur; `.env`, `.sqlite`, yol gezintisi, ayrılmış kök dosyalar ve `ATTACH DATABASE` / `LOAD_EXTENSION` engellenir.

### Testler
`node --test server/project-workspace.test.mjs server/fullstack-bundle.test.mjs server/hostinger-deploy.test.mjs`

## Web & GitHub Yakalama, Görsel Arama ve Ortak Sepet (v9.50.6)

### Nerede
- Sunucu: `server/web-github-research.mjs` (`registerWebGithubResearch`, `server/server.mjs` içinde bağlı).
- Arayüz: `spectrum/right-web-panel.js`, `spectrum/right-web-panel.css`, `spectrum/seven-studio.js`, `spectrum/dot.js`, `spectrum/dot-bridge.js`.

### Ne yapar
- **Birleşik Araştırma Merkezi (`POST /api/research/hub`):** Web (`flow-research.mjs`), açık lisanslı görseller (Brave/Wikimedia Commons + Openverse CC API, `publicUrl` SSRF filtreli) ve GitHub depo aramasını paralel çalıştırır; ara sonuçların her biri tek tıkla yakalanabilir.
- **GitHub Derin İnceleyici (`POST /api/research/github/inspect`):** `sahip/depo` veya GitHub URL'lerinden depo bilgisi, teknoloji yığını, README metni, README görselleri, dosya ağacı ve tek dosya içeriğini güvenli sınırlarla okur (giriş gerektirir).
- **Ortak Yakalama Sepeti (`GET/POST/DELETE /api/research/captures`):** `research_captures` tablosunda kullanıcıya izole saklanan yakalamalar (`web_page`, `web_result`, `image`, `design_dna`, `github_repo`, `github_file`, `snippet`) Web Yakalama, Stüdyo ve Oti asistan (`web_ara`, `github_arastir`, `gorsel_ara`, `yakala_ve_aktar`, `yakalananlari_oku`) arasında canlı eşitlenir.

### Testler
`node --test server/web-github-research.test.mjs server/web-capture-oti-v9504.test.mjs`

## Asistan Stüdyosu, Veri Köprüsü, Canlı Web Yayını ve Hazırlık Kontrol Merkezi (v9.49.0)

### Nerede
- Sunucu: `server/dot-factory.mjs`, `server/personal-agent-mobile-app.mjs`, `server/personal-agent-cloud.mjs`, `server/server.mjs`.
- Arayüz: `spectrum/agent-os/springboard.js`, `spectrum/agent-os/springboard.css`, `spectrum/agent-phone-studio.js`, `spectrum/agent-phone-studio.css`, `spectrum/agent-cloud-mobile.js`, `spectrum/mobile-lab.js`.

### Ne yapar
- **Veri Kayıpsız Şema ve KPI Editörü:** Mini uygulamaların başlığı, açıklaması, simgesi, rengi, alanları (ekleme, tür, durum seçenekleri, sıralama, gizle/göster) ve özet göstergeleri (`count`, `open`, `sum`) hem 3 sekmeli SpringBoard penceresinden hem doğal Türkçe komutlardan düzenlenir; eski alanlar silinmez, `hidden: true` olarak korunur.
- **Bağlı Stüdyo Veri Köprüsü (`window.GitmappAgent`):** Bağlı Stüdyo uygulamaları tek kullanımlık nonce doğrulamalı `postMessage` köprüsüyle kayıt okuyup ekleyebilir/güncelleyebilir ve asistana komut gönderebilir; üst çubuktan doğrudan Stüdyo’da Düzenle açılır.
- **Temalı ve Canlı Veri Toplayan Web Yayını:** İnsan onayıyla yayınlanan modül sayfaları seçili temayı, hareket efektini ve görünür alanları yansıtır. `POST /api/dot-pages/:slug/submit` ucu doğrulama anahtarı, honeypot ve IP hız sınırı ile yanıtları `dot_records` (`source = 'web_form'`) içine ekler; aynı modül yeniden yayınlandığında mevcut slug güncellenir.
- **Birleşik Özelleştirme & Hazırlık Merkezi:** `PhoneAppStudio` rol, talimat, konuşma tonu, kapsam, proaktif öneriler, 3B atmosfer ve 50 etkileşimli telefon temasını bir araya getirir; `CloudMobileStudio` öğrenme hafızası sıfırlama ve şifreli kişisel metin beceri yönetimini sunar; `GET /api/dot-factory/agents/:id/readiness` ve `POST /api/dot-factory/agents/:id/test-all` 6 maddelik hazırlık skorunu yönetir.

### Testler
`node --no-warnings --test server/dot-factory.test.mjs server/personal-agent-mobile-app.test.mjs server/personal-agent-cloud.test.mjs server/assistant-showcase.test.mjs server/mobile-lab.test.mjs` ve `node tools/rules-check.mjs origin/main HEAD`.

## Proje ve asistan silme (v9.45.1)

### Nerede
`spectrum/seven-catalog.js` (`ProjectsPage`: onaylı silme penceresi, yukarı açılan "…" menüsü), `spectrum/seven-base.css` (`.btn.dang`), `server/dot-factory.mjs` (`DELETE /api/dot-factory/agents/:id`), `spectrum/dot-factory.js` (Asistanlarım › Ajan Ekibim silme), `spectrum/seven-pages.js` (sınır penceresinde "Projelerimi yönet").

### Ne yapar
Projeler sayfasında Sil açık bir onay penceresi açar (masaüstünde menü taşıp kapandığı için silme çalışmıyordu). Asistan yalnız sahibince silinir; asistana bağlı tüm `dot_*` kayıtları birlikte gider, denetim kaydı kalır, bağlı projeler silinmez.

### Testler
`node --test server/dot-factory.test.mjs` · `node tools/acceptance/v9370-delete.mjs` (ekranlar `validation/screens/v9370`).

## QR Asistan — Gitmapp uygulaması (v9.35.0)

### Nerede
- Sunucu: `server/qr-assistant.mjs` (`registerQrAssistant`), `server.mjs` içinde Gitmapp Yapay Zekâ yönlendirmesiyle bağlanır. Gmail okuma `server/dot-mail.mjs` (`recentFor`, `syncUser`, `statusFor`).
- Arayüz: `spectrum/qr-assistant.js` + `spectrum/qr-assistant.css` (`#qr-asistan` sayfası, Keşfet › “Gitmapp Uygulamaları” rafı).
- Ziyaretçi sayfası: `kart/index.html` (QR’ın açtığı hafif sayfa, `?k=<kod>`).

### Ne yapar
- Sahip kart oluşturur, telefonda dikey tam ekran QR gösterir (Wake Lock ile ekran açık). Okutan kişi asistanla yazışır ya da sesli konuşur (tarayıcının konuşma tanıma/okuma özelliği).
- Sahip sohbeti canlı izler, devralır ya da asistana bırakır. Ziyaretçi istekleri ve “Bana geri dönsün” talepleri görev olur, bildirim gönderir.
- Gmail’deki iş gerektiren e-postalar görev olur: kural tabanlı (ücretsiz, isteğe bağlı 15 dk’da bir otomatik — `QR_MAIL_SCAN_MS`, `0` kapatır) ya da yapay zekâyla (kredi). Görevler bağlı kişisel asistana (`dot_agents`) atanır.
- Uçlar: `/api/qr-asistan/*` (giriş gerekli, yalnız sahip), `/api/kart/:kod/*` (herkese açık; jeton özetiyle doğrulanır, IP başına saatlik sınır). Ücret sahibin kredisinden, kart başına günlük sınırla; `credit_log` nedeni `qr-asistan:<kart>` / `asistan-gorev:gmail`.

### Testler
- `node --test server/qr-assistant.test.mjs` — yardımcılar (tarih, görev işareti, e-posta görevleri), kart yetkisi, ziyaretçi sohbeti, kredi ve sınırlar, devralma, geri dönüş, Gmail taraması.
- `node tools/acceptance/v9350.mjs` — ziyaretçi sayfası ve tam ekran QR tarayıcı testi.

## Davet QR'ı ve ücretsiz plan (v9.34.0)

### Nerede
`server/referral.mjs` (davet hediyesi, günlük davet sınırı, ücretsiz proje sınırı, `/api/me/invite`, `/api/invite/info`), `server/payments.mjs` (ayarlar: `inviteCredits`, `inviteDailyCap`, `freeAppLimit`), `server/server.mjs` (e-posta ve Google/GitHub kaydı, `POST /api/apps`, mağaza kopyası), `spectrum/seven-pages.js` (`InviteDialog`), `spectrum/welcome-auth.js` ve `spectrum/seven-workspace.js` (davetle kayıt).

### Ne yapar
Kullanıcı menüden veya Kredilerim'den kişisel QR kodunu ve bağlantısını paylaşır. Bağlantıyla kayıt olan kişi 20 kredi alır (davetçi başına 24 saatte en fazla 10 ödüllü kayıt; sonrası standart hoş geldin kredisi). Davet edilen kişi ilk uygulamasını yayınlayınca davetçi 50 kredi kazanır. Ödeme yapmamış ve Pro lisansı olmayan hesap en fazla 2 proje kaydeder; sınırda sunucu `402` + `reason: "free_limit"` döner ve arayüz kredi paketi, Pro ve davet seçeneklerini açar. Tüm değerler yönetici ödeme ayarlarından değişir (`freeAppLimit: 0` sınırı kapatır).

### Testler
`node --test server/referral.test.mjs` · `node tools/acceptance/v9340-invite.mjs` (ekranlar `validation/screens/v9340`).
## Başlangıç vitrini (v9.29.0)

### Nerede
`spectrum/start-showcase.js` (`window.GitmappStartShowcase`), `spectrum/seven-pages.js` → `HomePage`, stiller `spectrum/studio-v3.css` (v9.29.0 bölümü).

### Ne yapar
Başlangıç istem kutusundaki örnek fikri daktilo gibi yazıp siler ve sıradakine geçer (yalnız DOM `placeholder`'ı değişir, sayfa yeniden çizilmez; sekme gizliyken, kutu doluyken veya hareket azaltma açıkken durur). Uygulama, Web Tasarım, Oyun ve Asistan Oluştur seçimine göre gerçek görselli altı kart gösterir; kartta yalnız simge ve ad yazar. Karta dokunmak istemi doldurur, asistan kartları asistan oluşturucuyu açar. Telefonda istem ortada durur, üst menü sadeleşir, kartlar yatay kaydırılır; gündüz modunda renkler koyulaştırılır.

### Testler
`node --test server/start-showcase.test.mjs`

## Pin + top renkleri ve Yan sohbet (v9.30.0)

- **Nerede:** `spectrum/studio-v3.css` (v9.30.0 bölümü ve `--sv3-*` renk değişkenleri), `spectrum/right-web-panel.js` (`SideChat`), `index.html` (`renderThreadRow` bitti işareti).
- **Ne yapar:** Yan menü ve sağ panel gece/gündüz moduna göre antrasit veya kırık beyaz olur; vurgu pembe-kırmızı, seçili modül pembe-mor geçişli (beyaz yazı ≥5,8:1). Sol paneldeki çalışmalar sağda durum işareti taşır: çalışan (pembe noktalar + parlak yazı), bekleyen (sarı), hata (turuncu), bitti (yeşil tik). Sağ panelin Yan sohbet sekmesi `/api/ai/copilot`'a `mode:"sohbet", caps:false` ile kısa soru gönderir: araç yok, işlem yok, en fazla son 6 mesaj gider, yanıt düz yazı gösterilir.
- **v9.30.1 ana zemin:** `--paper/--wash/--ink/--quiet/--rule/--action/--tint/--solid` uygulama değişkenleri gece antrasit (#121214/#1B1B1F), gündüz beyaz olur. Başlangıç ışığı yalnız Oti boştayken (`data-oti-active="false"` ve `.is-oti-live` yok) pembe-bordo tonlanır; Oti konuşurken kendi ışık perdesi değişmez.
- **Testler:** `server/studio-v3-shell.test.mjs` (kabuk sınırı, renk değişkenleri, Yan sohbet `caps:false`, Oti canlıyken perde korunur).

## Stüdyo v3 kabuğu (v9.28.0)

### Nerede
`spectrum/studio-v3.css` (kabuk stili, `serene-studio.css`'ten sonra yüklenir), `spectrum/antigravity-workbench.js` → `AntigravitySidebarQuickNav` (modül menüsü), `index.html` yan menü çağrısı.

### Ne yapar
Yan menüyü lacivert yapar ve "Çalışma alanı" modül listesine çevirir. Listede Genel bakış, Projeler, Stüdyo, Saha Ajanı, Ajanlar, Git8, Raporlar ve Özelleştirmeler var. Saha Merkezi ve Yönetim yalnız yöneticiye görünür; erişim kontrolü yine sayfaların kendisinde yapılır. Her modülün kendi rengi simge zemininde gösterilir. Açık sayfa mavi zeminle işaretlenir, klavye odağı ayrı bir çerçeveyle görünür. Oti'nin ışık perdesi, animasyonları ve simgeleri değiştirilmez. Stil yalnız kabuğa uygulanır; önizleme ve üretilen projeler etkilenmez. v9.29.1 ile Yönetim > Kullanıcılar tablosu (`.adm-table.adm-users`) telefonda satır kartına dönüşür; rol küçük bir etiket olarak gösterilir.

### Testler
`node --test server/studio-v3-shell.test.mjs`

## Görsel İletişim ve Rehberli Sunum Kiti (v9.25.0)

### Nerede

`spectrum/visual-guide.js`, `spectrum/visual-guide.css`, `spectrum/daily-ideas.js`, `spectrum/seven-catalog.js`, `skills/agent-hub.js`, `skills/agent-hub.css`, `skills/core-panel.js`, `skills/reports-panel.js`, `spectrum/seven-pages.js`, `spectrum/seven-studio.js`, `spectrum/studio-flow-stage.js`, `index.html` ve `server/visual-guide-v924.test.mjs`.

### Ne yapar

- **Yazı + Görsel İletişim Standardı (`VisualPageHero`, `CardVisual`, `StudioFlowGuide`):** Her ekranda, kartta, pencerede ve Stüdyo içi akışta yalnızca düz metin yerine ne yapılabildiğini özetleyen başlık, sade Türkçe "bu bölüm ne işe yarar?" açıklaması, 3 adımlı görsel "Nasıl kullanılır?" akışı, bilgi etiketleri ve açık/koyu temaya uyumlu vektör illüstrasyon sahneleri sunar.
- **Günlük Fikir Laboratuvarı & Modern Önizleme Diyaloğu:** Düz metin kartları kategoriye özel mini arayüz kartlarına dönüştürülür; tarayıcı varsayılan beyaz kenarlıklı `<dialog>` yerine `overscroll-behavior: contain`, koyu kaydırma çubuğu, "Bu önizleme nedir?" açıklaması ve çerçeveli etkileşimli taslak sahnesi içeren modern diyalog kullanılır.
- **Git8 Otomasyonları, Ajan Operasyon Merkezi, Eylem Merkezi & Projeler:** Git8 kurallarına 3 düğümlü görsel akış şeridi (`Olay → Kural → Eylem Merkezi`) ve 2 düğümlü gelecek tarif kartları eklenir; Ajan Operasyon Merkezi'nde `.hub-card-top > span` nedeniyle uzayan ikon kutusu hatası `.hub-card-info` ile giderilip çıplak rakamlar görsel KPI kartlarına ve kategori görsellerine taşınır.
- **Oti Sohbet & Stüdyo İçi Akışlar:** Oti karşılama ekranına 3 tıklanabilir görsel yönlendirme kartı (`.gm-oti-vcard.gm-chat-guide-pill`), Stüdyo başlangıç/tür seçimi/canlı önizleme/tasarım alanı ve akış vitrinine adım adım görsel kullanım rehberleri eklenir.

### Testler

`node --test server/visual-guide-v924.test.mjs server/antigravity-mobile-ux-v920.test.mjs server/idea-discovery.test.mjs server/home-light.test.mjs server/automations.test.mjs server/agent-hub.test.mjs server/agent-hub-policy.test.mjs server/reports.test.mjs server/antigravity-studio-assistant-v917.test.mjs server/oti-studio-ux-flows.test.mjs server/rules-check.test.mjs` ve `node tools/rules-check.mjs origin/develop HEAD`.

## İndirilebilir Platform Dağıtımı, Kurumsal Kimlik ve Uluslararası Yasal Uyum (v9.23.0)

### Nerede

`android/agent-shell/src/com/gitmapp/agent/shell/MainActivity.java`, `server/assets/agent-shell-template.apk`, `server/app-distribution.mjs`, `server/compliance.mjs`, `server/core-agent.mjs`, `server/payments.mjs`, `server/mobile-packager.mjs`, `server/server.mjs`, `tools/build_brand.py`, `brand/*`, `pwa/*`, `manifest.webmanifest`, `sw.js`, `indir/index.html`, `yasal/index.html`, `kurumsal/index.html`, `kilavuz/index.html`, `kilavuz/kilavuz.css`, `robots.txt`, `sitemap.xml`, `.well-known/*`, `deploy/setup-vps.sh`, `netlify.toml`, `spectrum/download-legal.css`, `spectrum/download-legal.js`, `spectrum/field-sales.js`, `spectrum/seven-base.css`, `spectrum/seven-catalog.js`, `spectrum/seven-pages.js`, `spectrum/seven-workspace.js`, `spectrum/studio-seven.js`, `spectrum/studio-eight.*`, `spectrum/welcome-auth.js`, `spectrum/antigravity-craft.css`, `spectrum/antigravity-dna.css`, `index.html`, `docs/AUDIT-INTERNATIONAL-DOWNLOAD-v921.md`, `server/app-distribution.test.mjs`, `server/compliance.test.mjs`, `server/payments.test.mjs` ve `server/mobile-packager.test.mjs`.

### Ne yapar

- **Gerçek İndirilebilir Dağıtım Merkezi (`/indir/` & `#indir`) ve Yerel Android APK Kabuğu:** `server/app-distribution.mjs`, platforma özel `com.gitmapp.studio` / `Gitmapp` paketleri üreterek Android APK v2 (`GET /api/app/download/gitmapp-android.apk`), iOS tam ekran WebClip `.mobileconfig`, PWA kurulumu ve Google Play / App Store Capacitor 6 proje paketi (`GET /api/app/download/gitmapp-store-bundle.zip`) sunar (`CommandPalette` üzerinden de `#indir` ile erişilir). `android/agent-shell/.../MainActivity.java` dosya yükleme (`onShowFileChooser`), `DownloadManager` indirme dinleyicisi, 3. taraf çerez desteği, `onNewIntent` derin bağlantılar ve alt alan adı izniyle yeniden derlenmiştir; Capacitor paketine kamera ve fotoğraf kütüphanesi iOS izinleri eklenmiştir.
- **Kurumsal Marka Kimliği ve Görsel Paket:** `tools/build_brand.py` standart SVG `<clipPath>` ile yüksek kontrastlı optik boşluklu yeni Gitmapp monogramını (`brand/app-icon.svg`, `brand/mark.svg`, `brand/lockup-*.svg`), tüm PWA boyutlarını (`144x144`–`1024x1024`), `brand/og-image.png` (1200×630) ve mağaza ekran görüntülerini üretir; tüm uygulama içi ikon referansları `?v=corp3` sürümüne hizalanmıştır.
- **Uluslararası Yasal Uyum, Core Agent Kuralı & Moderasyon (`/yasal/`, `server/compliance.mjs`, `AdminComplianceReports`):** İki dilli (TR/EN) Gizlilik Politikası (GDPR/CCPA), 6698 sayılı KVKK Aydınlatma Metni, Kullanım Koşulları, Mesafeli Satış Ön Bilgilendirmesi, EU AI Act Madde 50 şeffaflığı, fatura profili ve Pro lisansları dahil tek tıkla JSON veri dışa aktarma (`GET /api/me/export`), fatura anlık görüntüsünü (`billing_snapshot`) temizleyerek kalıcı hesap silme (`DELETE /api/me`), içerik ihlal bildirimi (`POST /api/legal/report`), Core Agent `compliance_reports` kuralı ve Yönetim merkezi moderasyon paneli (`GET/PATCH /api/admin/compliance/reports*`) sağlar.
- **Ödeme Onayı İzi, Saha Yetki Koruması ve Mobil Dokunma Ergonomisi:** `BuyCredits`, `POST /api/billing/checkout` ve `POST /api/billing/pro-checkout` mesafeli satış rıza zaman damgası (`consent_at`, `consent_version`) ile tarayıcı diline duyarlı Stripe Checkout `locale` (`tr`/`auto`) kaydeder; `BillingHistory` TRY/USD Pro dahil HTML kaçışlı yazdırılabilir makbuz üretir; `#saha` yetkisiz kullanıcılar için 403 hatası yerine temiz bilgi kartı gösterir ve mobilde küçük kalan dokunma hedefleri en az 38–44px’e çıkarılmıştır.

### Testler

`node --no-warnings --test server/app-distribution.test.mjs server/compliance.test.mjs server/payments.test.mjs server/mobile-packager.test.mjs server/antigravity-mobile-ux-v920.test.mjs` ve `node --no-warnings --test server/*.test.mjs`.

## Fikir Fabrikası, Bekleme Koçu, Öğrenen Asistan ve Parıldayan Final Kutlaması (v9.19.0)

### Nerede

`server/idea-factory.mjs`, `server/dot-factory.mjs`, `server/agent-os-tools.mjs`, `server/personal-agent-mobile-app.mjs`, `server/server.mjs`, `spectrum/celebration-fx.css`, `spectrum/celebration-fx.js`, `spectrum/idea-factory-coach.css`, `spectrum/idea-factory-coach.js`, `spectrum/agent-os/springboard.js`, `spectrum/agent-os/springboard.css`, `spectrum/assistant-creator.js`, `spectrum/assistant-creator.css`, `spectrum/dot.js`, `spectrum/dot-factory.js`, `spectrum/seven-studio.js`, `spectrum/seven-pages.js`, `index.html` ve `server/idea-factory.test.mjs`.

### Ne yapar

- **Proaktif Bekleme Koçu & Fikir Fabrikası (18+ Alan + Tek Cümle Motoru):** Ne geliştireceğini bilmeyen veya bir süre bekleyen kullanıcılar için Ana Sayfa, Stüdyo, Oti sohbeti, Asistan Oluşturucu ve Kişisel Asistan mobil uygulamasında (`İş & Meslek`, `Günlük Hayat`, `Gelir & Yan Proje`, `Sürpriz Öner` alanlarıyla) otomatik öneriler ve tek cümleden çalışan modül fikirleri (`/api/idea-factory/brainstorm`, `/api/dot-factory/mobile/:id/ideas`) sunar.
- **Teknik Bilgi Gerektirmeyen Uçtan Uca Arka Planlı Modül Teslimi:** Seçilen her fikir veya paket (`deliverIdeaModule`, `deliverIdeaSuite`, `/api/dot-factory/mobile/:id/deliver`, `/speak` `instantBuild`) tek hamlede veritabanı tablosunu, gerçekçi başlangıç kayıtlarını, akıllı eşik kurallarını, 5/5 öz testini ve Gitmapp Sürüm Notunu kurarak modülü anında çalışır teslim eder; SpringBoard modüllerinde `● Arka Plan Aktif` rozeti ve kurulum sırasında 4 adımlı canlı ilerleme göstergesi sunar.
- **Öğrenen Asistan Profili & Başarı Rozetleri:** Kullanıcıların çalışma alanı, ilgi etiketleri ve açılan başarı kilometre taşları PII temizliğiyle (`stripPiiShort`) `dot_agent_learning` / `user_learning_profiles` tablolarında saklanır, sesli görüşme yönergelerine eklenir ve `DELETE /api/dot-factory/mobile/:id/learning` ile sıfırlanabilir.
- **Ekran Ortası Parıldayan Final Kutlaması & Mikro Animasyonlar:** Modül, paket veya Stüdyo uygulaması tamamlandığında native `<dialog>` katmanlarının bile üzerinde (`popover="manual"`) ekran ortasında ışık halkaları ve parçacıklı final kutlama animasyonu (`window.GitmappCelebration.celebrate`), görev tamamlama ve 5/5 test geçişlerinde ise hedefli mikro kıvılcımlar (`sparkleAt` / `milestoneToast`, `prefers-reduced-motion` korumalı) çalışır.

### Testler

- `node --test server/idea-factory.test.mjs server/dot-factory.test.mjs server/personal-agent-mobile-app.test.mjs server/home-antigravity-assistant.test.mjs server/antigravity-studio-assistant-v917.test.mjs server/agent-os-tools.test.mjs`
- `node --test server/*.test.mjs`
- `node tools/rules-check.mjs origin/main HEAD`

## Gece Mavisi & Turuncu Duvar Kağıtları, İkon Sistemi ve Sağlık / Alan Deneyimi (v9.15.0)

### Nerede

`server/a2ui-catalog.mjs`, `server/dot-factory.mjs`, `server/agent-tools-catalog.mjs`, `server/personal-agent-mobile-app.mjs`, `spectrum/agent-os/springboard.css`, `spectrum/agent-os/springboard.js`, `spectrum/agent-phone-studio.js`, `spectrum/agent-phone-studio.css`, `spectrum/dot-factory.js`, `spectrum/dot-factory.css`, `server/agent-wallpaper-domain-ux.test.mjs` ve `index.html`.

### Ne yapar

- **7 Katmanlı İpek Duvar Kağıdı & Apple iOS / Android Material 3 Stili:** Amiral gemisi **Gece Mavisi & Sıcak Turuncu** (`gece-turuncu`) ile birlikte 7 küratörlü duvar kağıdı (`apple-gece`, `sicak-gunbatimi`, `kuzey-isigi`, `saglik-yasam`, `titanyum-gunduz`, `gece-zumrut`), yatay parmak hareketini takip eden GPU `--sb-pan` paralaks katmanı, `scrollsnapchanging` destekli canlı kaydırmalı Duvar Kağıdı Seçici ve tek dokunuşlu Apple iOS / Android Material 3 geçişi eklendi.
- **Amaca Uyumlu 30+ Vektör İkon & Optik Seramik Karolar:** 148 hazır araç ve mini modüller (`su`, `ilaç`, `uyku`, `tansiyon`, `beslenme`, `klinik`, `koşu`, `antrenman`, `kasa`, `fatura`, `lojistik`, `crm`) için amaç odaklı ikonlar ile sağlık/takvim uygulamalarında Apple seramik beyaz karo stili devreye alındı.
- **Apple Health / Material 3 Sağlık & Vital Panosu:** Su, ilaç, uyku, tansiyon, beslenme, klinik ve spor modüllerinde semantik `<progress class="os-ring">` aktivite halkası, 7 günlük aktivite çubukları, vital özet kutuları ve tek dokunuşla gerçek kayıt ekleyen hızlı günlük hapları (`+250 ml Bardak`, `✓ Doz Alındı`, `♡ 120/80 Normal`, `+30 dk Antrenman`) eklendi; uygulama içi sol kenardan kaydırarak geri dönme ve Spotlight aşağı çekme hareketleri bağlandı.

### Testler

- `node --no-warnings --test server/agent-wallpaper-domain-ux.test.mjs server/*.test.mjs tools/release-check.test.mjs`
- `node tools/rules-check.mjs origin/develop HEAD`

## Mobil Asistan UX/UI, Canlı SpringBoard Önizleme ve Sınırları Zorlayan Örnekler (v9.14.0)

### Nerede

`server/personal-agent-mobile-app.mjs`, `server/a2ui-catalog.mjs`, `server/dot-factory.mjs`, `spectrum/assistant-chat.css`, `spectrum/agent-os/springboard.css`, `spectrum/agent-os/springboard.js`, `spectrum/agent-phone-studio.js`, `spectrum/agent-phone-studio.css`, `spectrum/dot-factory.js`, `spectrum/dot-factory.css`, `spectrum/agent-mobile-3d.css`, `spectrum/agent-cloud-mobile.css` ve `server/agent-mobile-ux-frontier.test.mjs`.

### Ne yapar

- **Üretilen Telefon Uygulaması & Liquid Glass Ergonomisi:** `SpringBoard` ve asistan aşamasındaki tüm düğme, sekme ve `<textarea>` mesaj kutuları en az `44px` parmak hedefine yükseltildi; `320px–390px` mobil ekranlarda yatay/dikey taşma giderildi, GPU dostu ortam parıltısı (`prefers-reduced-motion` korumalı), specular simge parıltısı, `@starting-style` + `allow-discrete` alt sayfa geçişi ve `+ Yeni Mini Uygulama` içinde 6 tek dokunuşluk Hazır Mobil Tarif eklendi.
- **Etkileşimli Ana Ekranlı Canlı Telefon Önizlemesi:** `MobilePhonePreview` artık `Asistan / Posta / Akış` yanında etkileşimli Apple tarzı Ana Ekran başlatıcısını (`Ana Ekran ↔ Asistana Geç`), mini uygulama pencerelerini, Spotlight aramasını ve `demoScenario` ile girişsiz canlı simülasyonu destekler; mobilde `PhoneAppStudio` temiz 3 sekmeli (`Kimlik / Görünüm / Kurulum`) alt menüye ayrıldı.
- **Keşfet & Örnekler — Sınırları Zorla:** `AGENT_FRONTIER_SHOWCASE` (6 gelişmiş saha/klinik/stok/kasa/emlak/medya asistanı) ve `AGENT_PROGRESSION_TRACKS` (4 aşamalı güçlendirme rehberi) kataloğa, `/api/dot-factory/catalog` ve `/api/dot-factory/agents` (`frontierId`) uçlarına ve sadeleştirilmiş `#dot-fabrika` stüdyosuna (`Canlı Dene` modalıyla) eklendi.

### Testler

- `node --no-warnings --test server/*.test.mjs tools/release-check.test.mjs`
- `node tools/rules-check.mjs origin/develop HEAD`

## Uygulama Ajanı ve Çoklu Uygulama Komutası (v9.13.0)

### Nerede

`server/fleet-bridge.mjs` (`APP_AGENT_PRESETS`, `buildAppConnectorGuide`, `GET/POST /api/admin/fleet/presets*`, keşif destekli `POST /api/admin/fleet/agents/:id/bridge/test` ve genelleştirilmiş `appAgentScan` yönlendirmesi), `spectrum/admin-command-studio.js` (EczaB2B · Oti ve Order OS Flow CRM · Oti CRM tek tık ön ayarları, özel Uygulama Ajanı ekleme formu ve V2 çalışma ortamı/protokol/yetenek rozetleri), [Uygulama Ajanı Standardı](docs/UYGULAMA_AJANI.md) ve `index.html` (`VERSION="9.13.0"`).

### Ne yapar

Gitmapp'in Kod Ajanı ve Ajan Filosu yapısını üçüncü ayak olan **Uygulama Ajanı** standardıyla tamamlar. EczaB2B · Oti yanında `crm.eczabirlik.com` (**Order OS Flow CRM · Oti CRM**, Supabase Edge köprüsü) ve özel HTTPS V2 uygulamaları aynı komuta merkezinden kurulup yönetilir. `ping` yanıtlarından `protocol`, `runtime` ve `caps` bilgileri otomatik öğrenilir; hızlı güvenli tarama (`scan`) ve giden kuyruk akışı tüm Uygulama Ajanları için `merkez.komut` ve `izle.sinyal` hub izin kapılarına bağlı çalışır.

### Testler

- `node --test server/fleet-bridge.test.mjs server/oti-connector-guide.test.mjs server/fleet.test.mjs server/fleet-perms.test.mjs`
- `node --test server/*.test.mjs`
- `node tools/rules-check.mjs origin/main HEAD`

## Gitmapp Sahne, $199 Pro Lisansı ve Store Yayını (v9.21.0)

### Nerede

`server/store-launch.mjs`, `server/payments.mjs`, `spectrum/gitmapp-sahne.js`, `spectrum/gitmapp-sahne.css`, `spectrum/store-pro.js`, `kurumsal/{gizlilik,kullanim-kosullari,hesap-silme,destek}.html` ve `docs/PAZAR-VE-STORE-SATIS-PLANI.md`.

### Ne yapar

- **Gitmapp Sahne & Dinamik Arka Planlar:** `Geliştirici`, `Asistan Oluşturucu` ve `Eğlenceli Gitmapp` çalışma temalarını 5 arka plan moduyla (`Sade`, `Canlı`, `Enerjik` mod rezonanslı, `Izgara`, `Eğlenceli`) sunar; kabuk tercihleri `PATCH /api/me/profile` ile hesaba kaydedilir. Kompakt vurgu rengi seçici tek satır yatay noktalar hâlinde çalışır.
- **$199 Gitmapp Pro & Hesap/Fatura Ayarları:** `POST /api/billing/pro-checkout` (Stripe USD $199 + TRY/USD Havale/EFT), `GET/PUT /api/me/billing-profile`, `POST /api/billing/pro-activate` (`GM-PRO-…` lisans anahtarı etkinleştirme) ve yönetici lisans verme/iptal araçlarını sağlar.
- **Store Yayını (`server/store-launch.mjs`):** `GET /api/store-launch/public`, `GET/POST /api/admin/store-launch` ve `POST /api/admin/store-launch/package` uçlarıyla Web / Google Play / App Store hazırlık skorunu, $199 birim ekonomisini ve `capacitor.config.json` + mağaza metadata dosyalarını içeren ZIP paketini üretir.

### Testler

- `node --test server/payments.test.mjs server/store-launch.test.mjs server/gitmapp-sahne-pro-v921.test.mjs server/antigravity-mobile-ux-v920.test.mjs`
- `node tools/rules-check.mjs origin/main HEAD`

## Saha Satış Sektör Katmanları, Oto Yedek Parça AI, Keşfet / Görsel / URL Stil Klonlama ve Premium Vitrinler (v9.9.0)

### Nerede

`server/field-sales-premium.mjs`, `server/field-sales.mjs`, `spectrum/field-sales.js`, `spectrum/field-sales.css` ve `tools/acceptance/v950-field-sales-premium.py`.

### Ne yapar

- **8 Sektör İçin Uygulama Kullanım Katmanları & Saha Rehberi:** Oto Yedek Parça & Sanayi (öncelikli), Kafe/Restoran, Sağlık/Klinik, Sanayi/İmalat B2B, Emlak/İnşaat, E-Ticaret/Perakende, Eğitim/Akademi ve Lojistik/Servis sektörlerinin 4 kullanım katmanı, sahadaki acı noktaları ve altın keşif soruları tek tıkla Saha Tasarım Stüdyosu’na eklendi.
- **Amiral Gemisi Sanayi & Oto Yedek Parça AI Asistan Uygulaması (`premium-oto-parca-ai`):** Sanayi bölgesi oto parçacıları için araç marka/model/yıl/OEM/Şasi (VIN) eşleştiren canlı Türkçe Yapay Zekâ Parça Asistanı, Orijinal / 1. Kalite Muadil / Ekonomik 3 fiyat-kalite katmanı, raf ve stok durumu, Usta/Bayi iskonto kademeleri, KDV hesabı, WhatsApp teklif kopyalama ve 45 dk sanayi içi moto-kurye sipariş akışı içerir (çevrimdışı 0 ₺ uyumlu).
- **6 Ajans Seviyesi Premium Vitrin & GitHub Tasarım Rehberi:** Oto Parça AI, Editoryal Kafe & Restoran, İsviçre Klinik & Randevu, Sanayi B2B Katalog/RFQ, Mimari Emlak Portföy ve Butik E-Ticaret vitrinleri ile Oti’nin canlı AI üretimine gömülü 5 üretim seviyesi premium tasarım ilkesi eklendi.
- **Keşfet’ten Taslağa İçeri Al (`GET /api/field/discover`, `POST /api/field/deals/:id/import-discover`):** Temsilci Gitmapp Keşfet’teki herkese açık (veya kendi) herhangi bir uygulamayı 0 ₺ maliyetle müşterinin aynı taslağına başlangıç olarak aktarıp canlı özelleştirebilir; başka kullanıcıların gizli taslaklarına erişim sunucu tarafında engellenir.
- **Referans Görselden Canlı Uygulama (`POST /api/field/deals/:id/from-image`):** Müşterinin yüklediği ekran görüntüsü, katalog veya vitrin fotoğrafı (PNG/JPG/WebP, maks. 4 MB) analiz edilerek aynı renk/düzen diliyle çalışan uygulama üretilir.
- **Web Sitesinden Birebir Stil & Özellik Klonlama (`POST /api/field/deals/:id/from-url`):** `server/web-reference.mjs` üzerinden SSRF korumalı gerçek HEX renk paleti, yazı tipi ve bölüm analizi yapılarak müşteri markasına uyarlanmış canlı uygulama oluşturulur.

### Testler

- `node --no-warnings --test server/field-sales*.test.mjs server/dot-spatial.test.mjs server/qr-svg.test.mjs server/web-reference.test.mjs tools/release-check.test.mjs`
- `node tools/rules-check.mjs origin/develop HEAD`
- `python3 tools/acceptance/v950-field-sales-premium.py` (Chromium iPad yatay `1194×834` simülasyonu; fiziksel iPad Safari ayrıca doğrulanmalıdır).

## Kişisel Agent OS, SpringBoard ve Araç Döngüsü (v9.7.0)

### Nerede

`server/agent-os-tools.mjs` kişisel asistan için sınırlı çok adımlı araç döngüsünü (uygulama kurma ve şema evrimi, kayıt ekleme/güncelleme, SSRF korumalı web araştırması, OpenAI görsel üretimi ve onaylı arşivleme) yönetir. `server/dot-factory.mjs`, `server/personal-agent-mobile-app.mjs`, `server/a2ui-catalog.mjs`, `spectrum/agent-os/springboard.js` ve `spectrum/agent-os/springboard.css` Apple SpringBoard ana ekranını, mini uygulamaları, e-posta özetlerini ve Medya galerisini sunar.

### Ne yapar

Kullanıcı QR ile telefonuna indirdiği kişisel asistanından mini uygulama kurmasını, kayıt eklemesini/güncellemesini/silmesini, e-postalarını okumasını, genel web sayfalarını veya gündemi araştırmasını ve görsel üretmesini isteyebilir. Dış web ve e-posta verileri `[DIŞ VERİ]` sınırlarıyla işlenir, yerel/özel ağ adresleri engellenir ve kayıt ya da uygulama silme istekleri kullanıcı açıkça onaylayana dek uygulanmaz. Üretilen görseller `dot_agent_media` tablosunda ajan bazlı saklanır ve `Medya` uygulamasında önizlenip arşivlenebilir.

### Testler

- `node --no-warnings --test server/agent-os-tools.test.mjs server/a2ui-catalog.test.mjs server/dot-factory.test.mjs server/personal-agent-mobile-app.test.mjs`
- `node --no-warnings --test server/openai-image.test.mjs server/flow-research.test.mjs`

## Saha Satış Ferah Ekran Tasarımı ve Eksik Giderme (v9.4.0)

### Nerede

`spectrum/field-sales.js`, `spectrum/field-sales.css`, `server/field-sales.mjs` ve `tools/acceptance/v940-field-sales-ux.py`.

### Ne yapar

- **Saha Stüdyosu ferah iPad/masaüstü tasarımı:** Tek satır üst komuta çubuğu `1194px` iPad yatayda `Müşteri Sunumu` dahil tüm düğmeleri kesilmeden gösterir; Canlı Stüdyo üst şeridi tek satıra indirilmiş, 2 satırlı `Enter` ile anında uygulayan istem alanı ve otomatik alta kayan konuşma akışı eklenmiştir.
- **Native `<dialog>` galeriler ve otomatik başlangıç demosu:** 10 çevrimdışı hazır iş akışı şablonu Kafe/Restoran ve Sanayi/B2B gruplu geniş galeri penceresine taşınmış; `+ Yeni` görüşme penceresi `autoDemo: true` ile açılışta boş tuval yerine ilk v1 demoyu 0 ₺ maliyetle hemen oluşturur.
- **Düzeltilen kritik eksikler:** Hazır şablon seçimindeki `applyReadyTemplate` referans hatası (`curDeal`) giderildi; müşteri veya teklif sürümü değiştirildiğinde eski alan değerlerinin kalması (`key`) önlendi; Görüşme Kartı’nda kaydedilen notlar listelenir; Teklif ekranında ve Müşteri Sunumu’nda tek dokunuşla **Özeti Kopyala** ve **Yazdır / PDF** eklendi; Bugün ekranına canlı arama ve aşama filtreleri, katlanabilir eğitim provaları eklendi; OpenAI Realtime anahtarı olmayan ortamlarda izinli mikrofon diktesi yedeği eklendi.
- **Saha Kontrol Merkezi yükseltmesi:** Tıklanabilir üst KPI sayaçları, sunucu destekli arama (`?q=`), 4 sekmeli ferah sağ oturum ayrıntısı (`Önizleme & Özet`, `Teklif & Kârlılık`, `Sürüm & AI`, `İzinli Destek & Notlar`) ve `Ekip & Ayarlar` içinde Paket Fiyatları Yönetimi eklendi.

### Testler

- `node --no-warnings --test server/field-sales*.test.mjs server/dot-spatial.test.mjs server/qr-svg.test.mjs tools/release-check.test.mjs`
- `node tools/rules-check.mjs origin/develop HEAD`
- `python3 tools/acceptance/v8100-field-sales-studio.py` ve `python3 tools/acceptance/v940-field-sales-ux.py` (Chromium tablet/masaüstü simülasyonu; fiziksel iPad Safari + gerçek mikrofon ayrıca doğrulanmalıdır).

## Görsel gündem ve sakin uygulama teması (v9.0.2)

### Nerede

`spectrum/daily-briefing.{js,css}` Gündem sayfasını ve ana sayfadaki kısa akışı, `spectrum/source-cards.{js,css}` sohbet ve haberlerdeki ortak kaynak kartını yönetir. Gerçek kapak görseli, yayıncı ve site simgesi `server/feed-media.mjs` içinde kaynak sayfanın Open Graph, Twitter ve favicon alanlarından okunur. `server/daily-briefing.mjs` haberleri, `server/flow-research.mjs` sohbetteki bağlantıları bu bilgilerle zenginleştirir.

### Ne yapar

Gündem, öne çıkan görsel haber ve küçük kaynak kartlarıyla açılır; kişisel projeler ve öneriler telefonda haberlerin ardından gelir. Kullanılamayan GitHub verisi sıfırmış gibi gösterilmez. Görseli bulunamayan ya da yüklenemeyen kaynakta boş kapak veya uydurma marka simgesi kullanılmaz; gerçek başlık ve alan adı korunur. “Oti’ye sor” kaynak bağlantısıyla bir sohbet taslağı açar; kendiliğinden mesaj göndermez.

Uygulamanın ortak teması antrasit, kırık beyaz ve sakin mavi tonlarını kullanır. Eski anlatıcı balonu ve sürüm sayacı başlangıçta açılmaz; sürüm yenileme Güncellemeler, e-posta doğrulama Hesabım sayfasındadır. Elle açılan yardımcılar ve gerçek işlem hataları korunur.

Kaynak çözümleyici sınırlı süre, eşzamanlılık, gövde boyutu ve önbellekle çalışır. Her yönlendirmede DNS/adres denetimi yapılır; yerel ve özel ağ adresleri engellenir. Genel GitHub keşfi yalnız açık olduğu doğrulanan depoları içerir; eski genel önbellek yeni kaynak şemasıyla yeniden kurulur. Bu zenginleştirme bir model çağrısı başlatmaz.

### Testler

- `node --test server/feed-media.test.mjs server/daily-briefing.test.mjs server/source-cards.test.mjs server/studio-web-handoff.test.mjs server/flow-research.test.mjs server/dot-live-panel.test.mjs`
- `node --test server/*.test.mjs`, `node --test tools/release-check.test.mjs` ve `node tools/rules-check.mjs`
- `node --test server/editorial-feed-ui.test.mjs`: Chromium bulunan CI ortamında 320/390/834/1440 px, açık/koyu görünüm, filtreler, görsel hataları ve kaynaklı sohbet taslağı kontrol edilir. Çıktılar `validation/screens/v8180` altına yazılır.
- Yayından sonra VPS üzerinde gerçek kaynak metadata erişimi ve iPhone/iPad Safari görünümü ayrıca kontrol edilmeli. Ağ/DNS erişimi olmayan bir test ortamında bu kontroller tamamlanmış sayılmaz.

## Kişisel asistan ve Oti (v8.15.0)

### Nerede

`spectrum/assistant-chat.css` ortak sohbet görünümünü tanımlar. `spectrum/agent-phone-studio.js` kişisel asistan düzenleyicisi ile telefon önizlemesini, `server/personal-agent-mobile-app.mjs` telefonda açılan bağımsız uygulamayı yönetir. API kurulumunda ortak stil dosyasını da aynı depo yapısında bulundur.

### Ne yapar

Oti’de Diğer seçenekler menüsünden sohbet rengi seçilir. Kişisel asistanda ad, karşılama, kısayollar, renk ve görünüm telefon önizlemesinde düzenlenir. Oti'nin Akış düğmesi açık Stüdyo projesini gösterir. Kişisel asistanın Akış sekmesi kendi işlemlerine ayrılmıştır.

Telefondaki kişisel asistanda tarayıcı konuşmayı yazıya çevirir. Sesli modda yalnızca asistanın döndürdüğü yanıt mevcut OpenAI ses hizmetine gönderilir. Bu işlem platformun ses kotasını kullanır. Eski Gemini oturum belirteci yolu kaldırıldı. Yazılı yanıtta ses istenmez. Ses çıkışı kullanılamazsa yazılı yanıt korunur. Elle seçilen yerel posta seslendirmesi cihazda kalır. Eski bir özel `TTS_BASE` varsa ses kapalı kalır. Standart adres `https://api.openai.com/v1` olmalı veya bu değişken kaldırılmalı. Tarayıcı ses tanıması ve otomatik oynatma izinleri cihaza göre değişebilir.

### Testler

- `node --test server/*.test.mjs` ve `node --test tools/release-check.test.mjs`
- `python tools/acceptance/v7110-native-mobile-agent.py` yerel Playwright, Chromium ve Android Build Tools kullanır. `CHROMIUM`, `BROWSER_LIB` ve `ANDROID_BUILD_TOOLS` ile yerel yollar verilebilir. Ses ve e-posta örnek verilerle sınanır. Android APK imzası denetlenir. iOS çıktısı ana ekran için WebClip profilidir.
- Yayın öncesi cihazda ses izni, uygulama içi küçültme, bekleyen yanıtta görüşmeyi bitirme, yenileme sonrası sohbet ve ödeme dönüşü kontrol edilmeli. Sistem arka plana aldığında mikrofonun çalışması garanti edilmez.

## Oti, ChatGPT ve Gitmapp kredileri (v8.14.0)

### Nerede

Model seçimi `server/studio-gpt.mjs` içinde yapılır. `server/server.mjs` yönlendirme ve bakiye düşümünü, `server/payments.mjs` paketleri ve ödeme doğrulamasını yönetir. Oti görünümü `spectrum/dot.js` ve `spectrum/oti.css` içindedir.

### Ne yapar

Oti’de **Akış** açıkken geçerli çalışmanın işlem adımları sohbetle birlikte görünür. Görüşme sırasında simgeye küçültmek sesi kapatmaz. Kırmızı telefon görüşmeyi, diğer seçeneklerdeki **Oti’yi kapat** asistanı sonlandırır. Tarayıcı veya işletim sistemi arka plan sekmesini askıya alabilir.

Yeni metin istekleri için sunucuda `OPENAI_API_KEY` tanımlanır. Eski `AI_KEY` yalnızca `AI_BASE=https://api.openai.com/v1` ise doğrudan OpenAI için kullanılır. Yerel test sunucuları sahte anahtar kullanır. Eski sağlayıcıların ayarları, kişisel anahtarları ve geçmiş kayıtları silinmez. OpenAI hesabında desteklenen GPT yoksa işlem durur. Fiyat listesini dışarıdan yenilemek için ayrıca `RATES_URL` gerekir.

| Otomatik seçim | Hesapta varsa ilk tercih |
| --- | --- |
| Sohbet, planlama ve web sitesi üretimi | GPT-5.4 mini |
| Uygulama üretimi | GPT-5.4 |
| Oyun üretimi | GPT-5.5 |

Elle seçilen model değiştirilmez. Otomatik seçim erişilebilir GPT modelleriyle sınırlıdır. Bu seçimler başlangıç tercihidir. Hesaba özel kalite, gecikme ve maliyet ölçümü gerekir. Eski sürümlere ait sağlayıcı açıklamaları aşağıda tarihçe olarak yer alır.

### Kredi ve ödeme kararı

Yeni hesap için tek seferlik varsayılan 5 kredi verilir. Yönetimde kaydedilmiş değer veya `SIGNUP_CREDITS` önceliklidir. Var olan bakiyeler korunur. Varsayılan tarifede hızlı üretim 1, dengeli üretim 3 kredidir. Kişisel bağlantıdan kendiliğinden Gitmapp kredisine geçilmez.

[Lovable kredi yükleme akışı](https://docs.lovable.dev/introduction/credit-top-ups) ücretli planlara ek paket sunuyor. Gitmapp’te ilk satın alma için abonelik şartı koymadan mevcut tek seferlik paketler kullanılır. Paket toplamı, bonus, TL tutarı ve ödeme yöntemi onaydan önce gösterilir. Kart dönüşünde sunucu oturumu doğrular. Havale bildiriminden sonra yetkili onayı gerekir. Yükleme sonrası komutu kullanıcı yeniden gönderir. Harici ödeme sayfasına geçerken kaydedilmemiş dosya ekleri için yeniden seçim gerekebilir.

Aylık abonelik ve otomatik yükleme bu sürümde kapalıdır. Bir abonelik tasarımında dönem fiyatı, dahil kredi, yenileme tarihi, devreden bakiye ve iptal tarihi ödeme öncesi bildirilmeli. [Stripe fatura olayları](https://docs.stripe.com/billing/subscriptions/webhooks) üzerinden ödenmiş fatura ve etkin üyelik doğrulanarak fatura başına bir kez kredi verilmeli. [Müşteri portalı](https://docs.stripe.com/customer-management) fatura geçmişi, ödeme yöntemi ve iptal için kullanılabilir. Başarısız yenileme, iade ve itirazlar ayrı kayıtlarla uzlaştırılmalı.

### Testler

`node --test server/studio-gpt.test.mjs server/copilot-routing.test.mjs server/payments.test.mjs server/studio-seven.test.mjs`

Yayın öncesinde gerçek iPad Safari ve ana ekrana eklenmiş uygulamada ses, mikrofon izinleri, küçültme ve proje geçişi denenmeli. Ayrı bir test hesabında GPT erişimi, boş çıktı, kota ve kart sağlayıcısının test ortamında ödeme, iptal ve tekrar bildirimleri kontrol edilmeli.

## Önceki ses sağlayıcısı seçimi ve kota (v8.8.1)

**Nerede:** `server/dot-voice-quota.mjs`, `server/dot.mjs`, `spectrum/dot.js`, `spectrum/dot-live.js`, `spectrum/dot-aurora.css` ve `spectrum/seven-workspace.js`.

**Ne yapar:** Otomatik seçim Gemini Live ve OpenAI Realtime arasında sınırlandırılmış geçiş yapar; elle seçilen sağlayıcı kendiliğinden değişmez. Cihazın sesli modu ayrıca seçilir. Gerçek sağlayıcı/model ancak bağlantı hazır olunca gösterilir. Ortak günlük kota, oturum erişimi veya mikrofon hatası geçiş döngüsüne girmez. Arayüz kalan hakkı ve sınırın yenilenme zamanını gösterir; yazıyla devam edilebilir.

Günlük 40 hak ve eski sayaçlar korunur. Bağlantı hazırlığı atomik rezervasyon yapar; geçerli token/SDP kesinleştirir, başarısız hazırlık yalnız kendi rezervasyonunu geri bırakır. Aynı görüşmenin 30 dakikalık bağlantı penceresinde yenilenmesi ve sağlayıcı değişimi ikinci hak tüketmez. Sonraki pencerenin ilk hazırlığı normal kotadan yeni hak ayırır; yalnız süre geçti diye devam eden görüşme kesilmez. Tekrarlanan deneme tek sağlayıcı isteğini paylaşır; kimlikler hesaba bağlıdır. Sağlayıcı tokenı ve SDP veritabanına yazılmaz. Gemini `GoAway` normal yenileme olarak ele alınır; sağlayıcının süresi içinde mevcut yanıt/ses tamamlanır ve geçersiz devam anahtarı kullanılmaz.

**Testler:** `node --test server/dot-voice-quota.test.mjs server/dot-voice-api.test.mjs server/dot-live-panel.test.mjs server/dot-live-lifecycle.test.mjs server/gemini-live.test.mjs`; tam yayın kapıları `node --test server/*.test.mjs`, `node --test tools/release-check.test.mjs`, `node tools/rules-check.mjs`. Kullanım ve sınırlar: [Gitmapp Live — Aurora](docs/GITMAPP-LIVE-AURORA.md).

## İlk dokunuş, sesli kayıt ve bağlantı kapanışı (v8.7.2)

Sayfa yenilemesinden hemen sonra üst çubuktan asistanı açma isteği hesap yüklenene kadar korunur. İkinci dokunuş bekleyen isteği iptal eder; hesap veya oturum değişirse önceki isteğin taşınmasına izin verilmez. Hesaba göre ayrı asistan örneği oluşturma ve sohbet verilerinin yalıtımı sürer. Sağlayıcı bağlantısı kendiliğinden kapanınca devam eden yedek sesli yanıt da durur.

Gemini Live kullanıcının tamamlanan konuşma bölümlerini sabit kimlikle bir kez kaydeder; ara tanıma metinleri kesin metinle birleştirilmez. Tamamlama işareti gelmezse eldeki bölüm görüşme kapatılırken kaydedilir. Kapatma sırasında başlayan bu son kayıt, panelin iptal sinyalinden bağımsız ve sekiz saniyeyle sınırlıdır. Eski oturum olayları veya hesap değişikliği başka hesaba kayıt gönderemez.

Sayfa bağlamı güncellemeleri en son ekranı tutan bir kuyrukta bekler. Güncelleme devam eden yanıt, araç veya ses çıkışını kesmez; bağlantı hazır olduğunda, doğrulanmış tur tamamlanmasında ve ses kuyruğu boşaldığında ya da sonraki yazılı istekle gönderilir. `server/dot-live-panel.test.mjs` gerçek panel işleyicilerinde kayıt/kapanış/hesap değişimini; `server/dot-live-lifecycle.test.mjs` akış sıralaması ve ses kuyruğunu denetler.

## Sesli geçmişle asistan açılışı (v8.7.1)

Canlıda kayıtlı sesli asistan mesajları açılırken kaldırılmış `DotVoiceBars` bileşenine kalan çağrı bütün uygulamanın çizimini durduruyordu. `spectrum/dot.js` artık bu mesajlarda da ortak Aurora simgesini kullanır. `server/studio-seven.test.mjs` ve `tools/acceptance/v870-dot.mjs` boş sohbetin yanında sunucudan gelen sesli/yazılı geçmişi ve yeniden açılışı denetler. Kayıtlı konuşmalar silinmez veya dönüştürülmez.

## Gitmapp Live — Aurora (v8.7.0)

**Nerede:** `spectrum/dot-aurora.js`, `dot-aurora.css`, `dot-session.js`; mevcut `dot.js`, `dot-audio.js` ve `dot-live.js` ile birleşir. **Ne yapar:** ses ve görev durumuna göre renk değiştiren küçük/büyük ışık küresi, telefon tarzı başlat/duraklat/bitir kontrolleri ve taşınabilir net görüşme penceresi. Ses oturumunun iptali eski mikrofon izinlerini, ses yanıtlarını ve yeniden bağlantıları geçersiz kılar. **Testler:** `node --test server/dot-*-lifecycle.test.mjs server/dot-session.test.mjs server/dot-aurora.test.mjs`; `tools/acceptance/v870-dot.mjs` gerçek arayüzü yerel WebKit örnekleriyle denetler. Kullanım, tarayıcı sınırları ve test komutları: [Gitmapp Live — Aurora](docs/GITMAPP-LIVE-AURORA.md).

## Kreatör Stüdyosu ve Keşfet (v8.5.0)

Kreatör Stüdyosu’nda sahne, model ve kanalları seçip bir taslak oluştur. Değişiklik isteğinde seçili kanalların son metinleri ve sahne bilgileri modele iletilir. Bu sayfada en son on düzenlemeyi geri alabilirsin. Çalışmayı saklamak için yayın planında Taslak düğmesini kullan. Üretim mevcut hesap ve kredi kurallarına tabidir.

Keşfet’te `spectrum/editions.js` altı etkileşimli ön yüz sunar. Kapaklar `brand/editions/` içindedir. Örnekler harici hesap, ödeme ve gerçek paylaşım kullanmaz. `spectrum/studio-seven.js` ana seçkide aynı yerleşimi bir kez gösterir. Arama, kategori ve kaydedilenler eski örneklere erişimi korur.

Testler için `node --test server/creator.test.mjs server/discovery-refresh.test.mjs server/studio-seven.test.mjs` komutunu çalıştır. Tarayıcı denemesinde Keşfet’ten tasarımı Stüdyo’ya taşı, sağ bölmeyi kapatıp aç ve Asistan’dan çıkınca aynı taslağın korunduğunu kontrol et.

## Ana sayfa ışığı (v8.4.0)

Ana sayfada `spectrum/seven-pages.js` ve `spectrum/studio-eight.css` başlığı ve yazı alanını kullanılabilir genişliğe göre ortalar. Önceki 3B sahne ve görsel üretimi kaldırıldı. Kullanıcıların kayıtlı görselleri silinmez. `spectrum/home-3d.js` yalnız hızlı bağlantıları oluşturur. Açık, koyu ve sistem seçimleri korunur. Hareketi azalt ayarı imleç ışığını ve animasyonu devre dışı bırakır.

Kontrol için `node --test server/home-light.test.mjs` komutunu çalıştır. iPad yatay ve dikey görünümlerinde paneli açıp kapat, taslağın korunmasını ve ışığı sabitleme düğmesini dene.

## Sohbetten Web ve Görsel Önizleme (v8.3.2)

- **Nerede?** `server/studio-web-research.mjs`, `server/flow-research.mjs`, `server/web-reference.mjs`, `/api/ai/copilot`, `/api/ai/generate`, `/api/ai/plan`; `spectrum/studio-web-intent.js`, `seven-studio.js`, `seven-pages.js` ve `right-web-panel.js`.
- **Ne yapar?** Sohbetteki site adresini doğrudan okur; web ve görsel araştırmasını seçilen dil modelinden bağımsız yapar. Kaynak verisini modele talimatlardan ayrı verir, sonucu yanıt akışı sürerken Stüdyo'nun Web çalışma alanında açar. Arama sonucunun ilk sayfası veya ilk görseli önizlenir; kaynak kartları uygulama içinde açılır. Açık proje, taslak ve Git dalı araştırma nedeniyle değiştirilmez. Kaynak almak veya tasarımı projeye uygulamak mevcut aktarım eylemleriyle yapılır.
- **Arama sağlayıcıları:** `BRAVE_SEARCH_API_KEY` varsa Brave; yoksa ya da geçici olarak kullanılamıyorsa web için DuckDuckGo'nun herkese açık HTML araması, görseller için kaynak ve lisans bilgisiyle Wikimedia Commons kullanılır. Bir sağlayıcı doğrulama ister veya erişimi engellerse sonuç uydurulmaz. Anahtarsız görsel aramasının kapsamı Commons'tır.
- **Canlı önizleme:** `server/web-explorer.mjs`, güvenli çerçevede depolama erişimi yüzünden duran sitelere yalnız o çerçeveye ait geçici bellek sağlar. `document.defaultView` kullanan SPA yönlendiricileri kaynak sitenin yoluyla ve sınırlı bir sanal geçmişle başlatılır; gerçek tarayıcı adresi ve origin değişmez. Service worker kurulmaz; `allow-same-origin` açılmaz. Görünür içerik oluşmayan sayfa sessizce boş bırakılmaz; önizleme uyarısı ve yeniden deneme sunulur. Sonradan yüklenen içerik uyarıyı kaldırır.
- **Sınırlar:** Doğrudan sayfa/görsel okumak giriş gerektirir; anahtar sözcük araması misafire açıktır. Özel ağ, kullanıcı adı/parola içeren URL ve yönlendirmeler mevcut DNS/URL denetiminden geçer. Sorgu, süre, yanıt boyutu ve eşzamanlı istekler sınırlıdır. "Web araması yapma" gibi tercihler korunur. JavaScript ile oluşan içeriğin yalnız başlık/açıklaması okunabildiyse bu durum belirtilir. İptal veya proje değişiminden gelen eski sonuçlar önizlemeyi değiştirmez.
- **Testler:** `node --test server/flow-research.test.mjs server/web-reference.test.mjs server/web-explorer.test.mjs server/studio-web-research.test.mjs server/copilot-web-research.test.mjs server/studio-web-handoff.test.mjs server/studio-web-preview.test.mjs`, `node --test server/*.test.mjs`, `node tools/rules-check.mjs origin/develop HEAD`.

## Dribbble Tasarımından Üretim (v9.27.5)

- **Nerede?** `server/dribbble-reference.mjs`; bağlantı `server/studio-web-research.mjs` (niyet ve okuma) ve `server/server.mjs` `addStudioWebContext` (model bağlamı). Stüdyo istem kutusundan doğrudan Dribbble shot bağlantısı veya araması ile tetiklenir.
- **Ne yapar?** İstemdeki `dribbble.com/shots/…` adresini veya “Dribbble'dan … tasarımı bul” isteğini tanır. Shot sayfasından başlık, tasarımcı, açıklama, renk paleti ve etiketleri okur; kapak görselini yalnız `cdn.dribbble.com` adresinden, en fazla 1,5 MB PNG/JPEG/WebP olarak alır ve görsel okuyabilen modele ekler. Model yerleşimi, tipografiyi, renkleri ve bileşen dilini çalışan HTML'e dönüştürür; görünmeyen ekranları aynı dille tamamlar. Logo, marka adı ve özgün illüstrasyon kopyalanmaz; kaynak shot HTML başında ilham notu olarak yazılır. Görsel verisi istemciye yayınlanan araştırma sonucunda taşınmaz. Çalışma günlüğüne `dribbble-reference` adımı düşer.
- **Sınırlar:** Ağ erişimi `web-reference.mjs` DNS/URL denetimi ve istek sınırlarıyla yapılır; okuma giriş gerektirir. Dribbble sayfayı engellerse akış durmaz; kullanıcıdan ekran görüntüsü istenir. Arama, mevcut arama sağlayıcısıyla `site:dribbble.com/shots` sorgusu yapar.
- **Testler:** `node --test server/dribbble-reference.test.mjs server/studio-web-research.test.mjs server/web-reference.test.mjs`.

## Günlük Fikir Laboratuvarı (v9.50.10)

- **Nerede?** Otomasyonlar, Keşfet ve Şablonlar; `server/idea-discovery.mjs`, `server/server.mjs` ve `spectrum/daily-ideas.js`.
- **Ne yapar?** Etkinleştirilen hesaplar için her gün 09.00 Türkiye saatinde Hacker News Show ve GitHub’dan kaynağı belli en çok 30 yeni ürün fikri seçer. Donanım hız testi, çekirdek, sürücü, akademik makale ve dotfiles gibi uygulama dışı gürültüyü baştan eler; seçilen fikirleri günde tek paylaşımlı önbellek (`discovery_brief_cache`) üzerinden Türkçe ürün briflerine (Türkçe ad, amaç, çözdüğü sorun, hedef kitle, fikre özel ekran akışı ve temel özellikler) zenginleştirir. Yapay zekâ kullanılamazsa deterministik Türkçe brif üretilir. Sahte `%94` iframe önizleme kaldırılmıştır; kartlar doğrudan **Stüdyo’da sıfırdan üret** (`autoRunPrompt: true`) veya **İstemi düzenleyerek aç** (`autoRunPrompt: false`) akışıyla tam brifi Stüdyo’ya aktarır. Dış projenin kodu kopyalanmaz; 90 günlük geçmiş saklanır ve genel vitrine otomatik yükleme yapılmaz.
- **Testler:** `node --test server/idea-discovery.test.mjs server/visual-guide-v924.test.mjs server/hub-schedule.test.mjs server/automations.test.mjs`.


## Gerçek Android (.apk) & iOS (.mobileconfig) Kişisel Ajan Paketleyici ve Saf Gemini Mobil Arayüzü (v7.11.0)

- **Nerede?** Yerli Android iskeletinde `android/agent-shell/` (`AndroidManifest.xml`, `MainActivity.java`, `assets/agent-config.json`), `tools/build-android-shell-apk.sh` ve `server/assets/agent-shell-template.apk`; sunucuda `server/mobile-packager.mjs` (saf Node.js PNG ikon üretimi, ikili `AndroidManifest.xml` & `resources.arsc` paket kimliği/etiketi yamama, APK v2 imzalama, Apple `.mobileconfig` XML profili ve Capacitor `.zip`), `server/personal-agent-mobile-app.mjs` (Gitmapp kabuğundan arınmış Gemini Material 3 tam ekran mobil web/WebView uygulaması `/api/dot-factory/agents/:id/app`, `/download/android.apk`, `/download/ios.mobileconfig`, `/download/capacitor.zip`, cihaz belirteci ile kapsanmış `/mobile/:id/home` ve Gmail tarzı posta eylemleri), `server/personal-agent-cloud.mjs`, `server/dot-factory.mjs`, `server/server.mjs`; arayüzde `spectrum/agent-phone-studio.{js,css}`, `spectrum/agent-cloud-mobile.js`, `spectrum/dot-factory.js`, `spectrum/dot.js` ve `index.html`.
- **Ne yapar?** Her kişisel ajan için bilgisayarda `.html` indirmek yerine doğrudan telefona kurulabilen imzalı **Android `.apk`**, iPhone/iPad için **`.mobileconfig`** Ana Ekran profili, QR tam ekran uygulama bağlantısı ve App Store / Play Store için **Capacitor `.zip`** üretir. Telefon uygulaması Gitmapp tasarım/inşa araçları olmadan **Google Gemini** renk/tipografi sadeliği, kaydırmalı **Asistan / Posta / Akış** görünümleri, canlı ses dalgası ve parmak hareketli **Gmail gelen kutusu** (sola arşiv, sağa özet, alttan açılan Bottom Sheet) sunar.
- **Testler:** `node --no-warnings --test server/mobile-packager.test.mjs server/personal-agent-mobile-app.test.mjs server/personal-agent-cloud.test.mjs server/dot-factory.test.mjs server/*.test.mjs`, `node --test tools/release-check.test.mjs`, `python3 tools/acceptance/v7110-native-mobile-agent.py`, `python3 tools/acceptance/v770-mobile-agent-ui.py` ve `node tools/rules-check.mjs`.

## Prompt Canlı Konuşma Noktası, Ayrı Yönetim Komuta Stüdyosu ve Sunucu Ajan Köprüsü (v7.10.0)

- **Nerede?** Sunucuda `server/fleet-bridge.mjs` (HMAC-SHA256 imzalı doğrudan HTTPS köprüsü + `gfa_...` dışarı poll/yanıt aktarımı + 1-tık `POST /api/admin/fleet/presets/eczab2b` + insan onaylı sunucu emirleri + yönetim çıktı üreteci), `server/fleet.mjs` (`pendingBridge`), `server/server.mjs`, `server/dot-brain.mjs` (`yonetim-komuta` görünümü, `admin_command_output` & `fleet_agent_select` eylemleri, 5 yeni yönetim aracı) ve `server/dot.mjs` (yalnız yönetici canlı oturumunda `sunucu_ajanlari_listele`, `sunucu_ajani_sec`, `sunucu_ajanina_sor`, `sunucu_ajanina_emir_ver`, `yonetim_cikti_goster` + `activeFleetAgent` bağlamı); arayüzde `spectrum/seven-tools.js` (`PromptControls` `.gm-prompt-live-dot`), `spectrum/seven-pages.js`, `spectrum/dot.js` (`pendingAutoVoiceRef` soğuk başlatma senkronizasyonu, `gm:dot-live-state`), `spectrum/dot-bridge.js`, `spectrum/admin-command-studio.{js,css}`, `spectrum/seven-workspace.js`, `spectrum/top-menu-drawer.js`, `spectrum/studio-craft.css`, `spectrum/home.css`, `spectrum/dot.css` ve `index.html`.
- **Ne yapar?** Ana sayfa ve Stüdyo dahil tüm istem kutularının sağ alt iç köşesine basınca **Gemini 4 Live** canlı sesli görüşmeyi hemen başlatıp sohbeti sağa sabitleyen ışıklı Dot simgesi ekler. Yönetici ekibi için müşteri sohbetinden tamamen ayrı `#yonetim-komuta` **Yönetim Komuta & Sunucu Ajanları Stüdyosu** sunar: yönetici hem sesli hem yazılı komutla Raporlar, etkileşimli Sunumlar ve Gösterimler üretebilir; şirket sunucuları seçici çubuğundan tek tıkla **EczaB2B · Oti** köprüsünü kurup Oti ile canlı konuşarak rapor/emir süreçlerini merkezden insan onayı kalkanıyla yönetebilir.
- **Testler:** `node --no-warnings --test server/fleet-bridge.test.mjs server/fleet.test.mjs server/fleet-perms.test.mjs server/dot.test.mjs server/dot-brain.test.mjs server/*.test.mjs`, `node --test tools/release-check.test.mjs`, `python3 tools/acceptance/v780-live-prompt-admin-fleet.py` ve `node tools/rules-check.mjs`.

## Nano Banana 3D Ana Sayfa, Google Workspace Hub, Kullanıcı Posta Kutusu ve Günlük Teknoloji Brifingi (v7.9.0)

- **Nerede?**
  - **Yönetim & OAuth Kurulumu:** `server/server.mjs` (`/api/admin/google` GET/PUT/DELETE, `GOOGLE_ENV0`, `applyGoogle`), `spectrum/seven-tools.js` (`AdminGoogle`), `docs/GOOGLE-KURULUM.md`, `deploy/setup-api.sh`.
  - **Google Workspace Hub & Stüdyo Entegrasyonu:** `server/google-workspace.mjs` (`registerGoogleWorkspace`, `/api/me/google/*` OAuth2 + PKCE, Drive/Sheets/Takvim uçları), `server/workspace-connectors.mjs`, `server/prompts.mjs`, `spectrum/google-workspace.js|css` (`GoogleWorkspacePanel`, `StudioGoogleDrawer`), `catalog/connector-host.js`, `spectrum/seven-studio.js`.
  - **Kullanıcı Posta Kutusu:** `server/dot-mail.mjs` (`registerDotMail`, `/api/me/mail/*` & `/api/admin/dot/mail/*`, `MAIL_PRESETS`, `upsertGmailAccount`, `/test`, `PATCH /messages/:id`), `spectrum/mail-inbox.js|css` (`MailInboxPage`), `spectrum/dot-spatial.js`.
  - **Günlük GitHub & Dünya Teknoloji Brifingi:** `server/daily-briefing.mjs` (`registerDailyBriefing`, `todayIstanbul`, `/api/daily-briefing/public`, `/api/me/daily-briefing/*`, 15 dk zamanlayıcı), `spectrum/daily-briefing.js|css` (`DailyBriefingPage`, `HomeBriefingStrip`).
  - **Nano Banana 3 3B Ana Sayfa & Kabuk Uyumu:** `brand/home/nb3-*.webp`, `spectrum/home-3d.js|css` (`Home3DBackdrop`, `HomeQuickDock`), `spectrum/seven-pages.js`, `spectrum/welcome-auth.css`, `spectrum/top-menu-drawer.js` ve `index.html`.
- **Ne yapar?** Yöneticinin sunucu yeniden başlatmadan Gmail ile giriş ve Google Workspace OAuth ayarlarını şifreli kaydetmesini sağlar; kullanıcılara aşamalı PKCE ile Drive/Sheets/Takvim/Gmail bağlayıp Stüdyo'da veri aktarma veya dışa aktarma imkânı verir; her kullanıcı için Gmail OAuth ve IMAP/SMTP (Hostinger, Outlook, iCloud, Yandex) destekli şifreli Posta Kutusu (`#posta`) ve İstanbul takvim gününe göre yenilenen GitHub + ChatGPT Özet Brifingi (`#gunluk`) sunar; ana sayfayı Nano Banana 3 uzamsal görselleri, etkileşimli perspektif dalga kafesi ve 3B geçişlerle yeniler.
- **Testler:** `node --test server/*.test.mjs`, `node --test tools/release-check.test.mjs`, `node tools/acceptance/v790.mjs`, `node tools/acceptance/v750.mjs` ve `node tools/rules-check.mjs`.

## Tek Kalıcı Gitmapp Asistan, Çift Yönlü Rol Bilinci ve Kesintisiz Gemini 4 Live Ses Akışı (v7.8.0)

- **Nerede?** Sunucuda `server/gemini-live.mjs` (`HTTP 400` durumunda `contextWindowCompression` / `sessionResumption` olmadan minimal `baseSetup` yedek denemesi, `12000ms` TTS zaman aşımı), `server/dot-brain.mjs` (`workspaceMode` parametresi ve yönetici için hem Yönetim hem Kullanıcı/Stüdyo çapraz bağlamı), `server/dot.mjs` (`/chat`, `/context`, `/voice`, `/live-token` için `workspaceMode` aktarımı); istemcide `spectrum/dot-live.js` (iOS/Safari `interrupted`/`suspended` PCM kuyruğu + `getUserMedia` sonrası ses bağlamı uyandırma, `1500ms` `AudioWorklet` canlılık bekçisi, `onTurnComplete({ turn, hadAudio, text })`, `gm:audio-claim`), `spectrum/dot-audio.js` (`interrupted` kurtarma, `gm:audio-claim` tek konuşmacı kilidi, `45sn` 502/503 bulut TTS soğuması), `spectrum/dot-wake.js` (`busySources` referans sayacı + `2600ms` el sıkışma), `spectrum/dot-bridge.js`, `spectrum/seven-studio.js`, `spectrum/field-sales.js`, `spectrum/seven-pages.js` (tüm mikrofonlarda kaynak bazlı kilit, `Copilot` → tek `Gitmapp Asistan` yönlendirmesi), `spectrum/dot.js` (mod/proje geçişinde unmounted olmayan kalıcı `Gitmapp Asistan`, `ekran_ac` otomatik mod geçişi, akış ortası `sendContext` kaldırma, `onTurnComplete` sesli yedek okuma) ve `index.html` (`VERSION="7.8.0"`).
- **Ne yapar?** Kullanıcı ↔ Yönetici veya proje geçişlerinde sesli oturumu kapatmayan tek kalıcı **Gitmapp Asistan** sunar; yöneticiye hem Yönetim (Core Agent, Siparişler, Kullanıcılar, Ödemeler, E-posta, Kod Ajanı) hem Kullanıcı/Stüdyo tarafında rol-uyumlu tam hakimiyet verirken normal kullanıcıyı kesin biçimde kendi alanında tutar. iOS/Safari askıya alınmış ses tamponu, sessiz metin dönüşü (`hadAudio: false`) ve eşzamanlı mikrofon çakışmalarını ortadan kaldırır.
- **Testler:** `node --test server/*.test.mjs`, `node tools/acceptance/v750.mjs` ve `node tools/rules-check.mjs origin/develop HEAD`.

## Kişisel Ajan Telefon Uygulaması, 5 Hazır Arayüz Şablonu ve Gemini 4 Live Otopilotu (v7.7.0)

- **Nerede?** Sunucuda `server/a2ui-catalog.mjs` (`MOBILE_UI_TEMPLATES`, `recommendMobileUiTemplate`, `normalizeMobileUi`, `evolveMobileUiFromCommand`, `buildDiscoveryPlan`), `server/dot-factory.mjs` (`mobile_ui_json`, `PATCH /api/dot-factory/agents/:id/mobile-ui`, `evolve_ui`), `server/personal-agent-cloud.mjs` (`buildStandaloneLauncherHtml` 4 sekmeli interaktif telefon paketi, `POST /api/dot-factory/autopilot`), `server/dot-brain.mjs` (`DOT_TOOL_CATALOG`, `buildDotSovereignPrompt`, `sanitizeUiActions`) ve `server/dot.mjs` (orkestrasyonlu Gemini Live oturumunda `kisisel_ajan_otopilot_kur`, `kisisel_ajan_arayuz_gelistir`, `kisisel_ajan_paketle_ve_indir` araçları); arayüzde `spectrum/agent-phone-studio.{js,css}` (`BeginnerAutopilotBar`, `MobilePhonePreview`, `PhoneAppStudio`), `spectrum/dot-factory.js`, `spectrum/dot.js`, `spectrum/dot-bridge.js` ve `index.html`.
- **Ne yapar?** Acemi kullanıcıların bile tek cümle yazarak veya Gemini 4 Live asistanıyla konuşarak uçtan uca kişisel ajan oluşturmasını sağlar: ajan rolüne göre 5 hazır mobil arayüz şablonundan önerileni seçer, 7/24 Gitmapp Bulut rutinlerini kurar, canlı 4 sekmeli telefon önizlemesinde (`#dot-fabrika?sekme=telefon` ve tam ekran `?kaynak=pwa`) doğal dille ekranı evrimleştirir ve tek dosyalı çevrimdışı destekli telefon uygulamasını (`.html`) + QR/PWA kurulum paketini indirilebilir hale getirir.
- **Testler:** `node --test server/a2ui-catalog.test.mjs server/dot-factory.test.mjs server/personal-agent-cloud.test.mjs server/dot.test.mjs server/dot-brain.test.mjs server/*.test.mjs`, `node --test tools/release-check.test.mjs`, `python3 tools/acceptance/v770-mobile-agent-ui.py` ve `node tools/rules-check.mjs origin/main HEAD`.

## Tek Gemini 4 Live Asistanı, Rol Ayrımı ve Editorial Craft Kabuk Tasarımı (v7.5.0)

- **Nerede?** Sunucuda `server/gemini-live.mjs` (`gemini-4-live` birincil model, `contextWindowCompression`, `sessionResumption` / `resumptionHandle`, `24000` karakter yönerge sınırı), `server/dot-brain.mjs` (`USER_NAVIGATION_VIEWS` / `ADMIN_NAVIGATION_VIEWS`, `gorunum_ayarla`, `web_ara`), `server/dot.mjs` (rol bazlı `/live-token` araç izolasyonu, `voiceEngine` durumu) ve `server/server.mjs` (`GEMINI_API_KEY` önceliği, `/api/health` → `geminiLiveModel`, Gemini TTS önceliği); istemcide `spectrum/dot-live.js` (`AudioWorklet` + `ScriptProcessor` yedeği, `resumptionHandle` & `GoAway` yeniden bağlanma, sessiz `[SİSTEM BAĞLAMI]`), `spectrum/dot.js` (`DotHost` / `DotPanel` tek birleşik tetikleyici, `effectiveAdminMode`, sadeleştirilmiş başlık ve alt çubuk), `spectrum/dot-wake.js`, `spectrum/dot-bridge.js`, `spectrum/seven-studio.js`, `spectrum/seven-pages.js` (`gm:voice-stop-all` küresel mikrofon kilidi), `spectrum/top-menu-drawer.js`; tasarımda `spectrum/studio-craft.css` (Editorial Craft kabuk katmanı, `:root[data-spectrum]` kapsamlı), `spectrum/dot.css`, `spectrum/gemini-purity.css`, `spectrum/studio-seven.css`, `spectrum/gemini-harmony.css` ve `index.html`.
- **Ne yapar?** Ayrı `Dot`/`Git` tetikleyicilerini tek birleşik **Gemini 4 Live** canlı asistanında toplar; kullanıcı ve yönetici modlarında yetki/araç sınırlarını otomatik ayırır, tüm sayfalarda ortak mikrofon kilidiyle çakışmayı önler. Gökkuşağı dönen çerçeve ve CRM tipi kutu içi kutu kalıbını kaldırarak düz üst menü çekmecesi, tek odaklı istem kutuları, kenar çubuğuna çarpmayan ortalanmış toast bildirimleri ve taşmasız masaüstü/tablet/mobil düzen sunar.
- **Testler:** `node --test server/*.test.mjs`, `node --test tools/release-check.test.mjs`, `node tools/acceptance/v750.mjs` ve `node tools/rules-check.mjs origin/develop HEAD`.

## Oti (Gemini 4 Live) ↔ Gopilot (Neon Orkestra) Köprüsü (v9.53.0)

- **Nerede?** `server/gemini-live.mjs` (`resolveGeminiLiveModel`, `resolveGeminiLiveVoice`, `resolveGeminiThinkingLevel`, `toGeminiFunctionDeclarations`, `buildGeminiLiveSetup`, `createGeminiLiveSession`), `server/dot-brain.mjs` (`GITMAPP_PLATFORM_RULES` ve asenkron Oti ↔ Gopilot iş bölümü), `server/dot.mjs` (`voiceProviders.geminiLive`, `POST /api/dot/live-token`, `POST /api/admin/dot/live-token`, ortak `prepareVoiceSession`), `server/server.mjs` (`geminiAccountKey`, `dotGeminiKeys`, `GET /api/health` → `geminiLive`), `spectrum/dot-live.js` (`window.GitmappGeminiLive` WebSocket 16 kHz / 24 kHz PCM istemcisi), `spectrum/dot.js` (`startGeminiLiveVoice`) ve `index.html`.
- **Ne yapar?** Oti’yi `gemini-4-live` üzerinden düşük gecikmeli canlı sesli orkestratör olarak çalıştırır (kısa ömürlü sunucu-kilitli token, söz kesme/barge-in, oturum yenileme); ağır planlama ve kod yazımını Stüdyo’daki **Gopilot (Neon Orkestra)** hattına bloklamadan devreder ve iki katmanın aynı `GITMAPP_PLATFORM_RULES` kurallarıyla çalışmasını sağlar.
- **Testler:** `node --test server/gemini-live.test.mjs server/dot.test.mjs server/dot-live-panel.test.mjs server/studio-plan-prompt-neon-rules.test.mjs` ve `node tools/rules-check.mjs`.

## Gemini Live Sesli Akış, iPad Safari Ses Düzeltmeleri ve Çerçevesiz Tonlu Arayüz (v7.4.0)

- **Nerede?** Sunucuda `server/gemini-live.mjs` (`mintGeminiLiveToken`, `synthesizeGeminiSpeech`, `pcm16ToWav`, `toGeminiFunctionDeclarations`), `server/dot.mjs` (`voiceProviders`, `POST /api/dot/live-token`, `POST /api/admin/dot/live-token`) ve `server/server.mjs` (`POST /api/ai/tts` Gemini TTS yedeği, `GET /api/health` → `geminiLive` & `tts`); istemcide `spectrum/dot-live.js` (`GitmappGeminiLive`, `BidiGenerateContentConstrained` WebSocket + 16 kHz / 24 kHz PCM akışı + barge-in), `spectrum/dot-audio.js`, `spectrum/dot-wake.js`, `spectrum/dot-call.js`, `spectrum/dot-spatial.js`, `spectrum/dot.js` ve `spectrum/seven-pages.js`; tasarım sisteminde `spectrum/tokens.css`, `spectrum/gemini-purity.css`, `spectrum/gemini-harmony.css`, `spectrum/studio-seven.css`, `spectrum/work-panel.css`, `spectrum/right-web-panel.css`, `spectrum/dot-call.css`, `spectrum/dot-spatial.css`, `spectrum/dot.css` ve `index.html`.
- **Ne yapar?** Gemini API anahtarıyla doğrudan çalışan düşük gecikmeli çift yönlü **Gemini Live** sesli görüşme, OpenAI TTS yoksa **Gemini TTS** doğal ses sentezi, iOS/iPadOS Safari’de eşzamanlı `AudioContext` kilidi açma + uyandırma mikrofonu devri (`gm:wake-pause-now`), tüm kabuk tablolarında kenar çizgisi olmadan yalnızca tonlu satır/hover ayrımı sunan çerçevesiz yüzey sistemi ve iPad üst çubuk sekme koruması sağlar.
- **Testler:** `node --test server/gemini-live.test.mjs server/dot-turns.test.mjs server/*.test.mjs`, `node --test tools/release-check.test.mjs tools/acceptance/v6116-dot-guardian.test.mjs tools/acceptance/v6118-dot-siri-canvas.test.mjs` ve `node tools/rules-check.mjs origin/develop HEAD`.

## Nano Banana 3, Çerçevesiz Geniş Sahne ve Sesli Akış (v7.3.0)

- **Nerede?** Görsel motoru `server/gemini-image.mjs` (`gemini-nano-banana-3` / `nano-banana-3`, şeffaf zemin `TRANSPARENT`, `1K`/`2K`/`4K`, `SVG_LAYERING` XSS temizlemeli katman çıkarıcı, `UPSCALE`, otomatik 404/400 yedek zinciri); uzamsal sahne `spectrum/dot-spatial.js` ve `spectrum/dot-spatial.css` (`computeWideLayout`, `computeSplitLayout`, çerçevesiz geniş/yan-yana/yörünge düzenleri, işaretçi yansısı, akıl yürütme özet şeridi, Nano Banana 3 Stüdyosu + Tuvale Aktar / 4K Yükselt / Büyüt); sesli ve AI orkestrasyonu `spectrum/dot-call.{js,css}`, `server/dot-brain.mjs`, `server/dot.mjs`, `spectrum/dot-bridge.js`, `spectrum/dot.js`, `spectrum/seven-pages.js` ve `index.html`.
- **Ne yapar?** Dot görüşmesinde tek dokunuşlu **Geniş Sahne** ve eller serbest sesli komutlarla (“Geniş sahneyi aç”, “Yan yana görünüm”, “Nano Banana 3 ile 4K ... üret”, “Mail kartını aç”, “GitHub bağla”) çerçevesiz widescreen sahneyi açar, Nano Banana 3 görsellerini üretip doğrudan Tasarım Sahnesi tuvaline veya 4K yükseltmeye aktarır.
- **Testler:** `node --test server/gemini-image.test.mjs server/dot-turns.test.mjs server/dot-brain.test.mjs server/dot.test.mjs server/dot-spatial.test.mjs server/*.test.mjs` ve `node tools/rules-check.mjs feat/v720-git-dot-phase1 HEAD`.

## Git (Yönetim Gemini Koordinatörü), Dot (Kullanıcı Asistanı) ve Hey Dot / Hey Git (v7.2.0)

- **Nerede?** Uyandırma motoru `spectrum/dot-wake.js` (`GitmappWakeWord`), sunucu yönlendirmesi `server/server.mjs` (`gitAdminChatFn`, `resolveGitAdminEngine`), `server/dot.mjs` (`/api/admin/dot` → `persona: "git"`, `/api/dot` → `persona: "dot"`, Realtime `studyo_yeniden_dene` & `oneriyi_onayla`) ve `server/dot-brain.mjs`; arayüz `index.html`, `spectrum/dot.js`, `spectrum/dot-call.js`, `spectrum/dot-stage.js`, `spectrum/dot-bridge.js`, `spectrum/dot-spatial.{js,css}`, `spectrum/seven-pages.js`, `spectrum/seven-tools.js`, `spectrum/field-sales.{js,css}`, `spectrum/tokens.css` ve `spectrum/gemini-harmony.css`.
- **Ne yapar?** Yönetim panelinde tüm operasyonel koordinasyonu **Gemini** motorlu **Git** üstlenirken kullanıcı tarafında **Dot** kalır. Tarayıcıda **“Hey Dot”** Dot görüşmesini, **“Hey Git”** yalnızca yönetici yetkisiyle Git koordinatörünü açar (günlük Türkçe “ana sayfaya git” gibi cümleleri yanlış tetiklemez). Ayrıca `.gm-dot-dialog` siyah-üstü-siyah kontrast hatası, çift `getUserMedia` mikrofon çakışması, `dot-bridge.js` eksik aksiyon işleyicileri, Realtime yeniden bağlanma kilidi, `tokens.css` (`--surf`/`--muted`) ve iPad Saha Satış görünümü düzeltildi.
- **Testler:** `node --test server/dot-wake.test.mjs server/dot-brain.test.mjs server/dot.test.mjs server/dot-spatial.test.mjs server/*.test.mjs` ve `node tools/rules-check.mjs origin/develop HEAD`.

## Gitmapp Studio 7.0.0

- **Nerede?** Giriş belgesi `index.html`, kabuk ve galeri `spectrum/studio-seven.js` ve `spectrum/studio-seven.css`, düzenlenebilir başlangıçlar `spectrum/seven-starters.js`. Önceden gömülü olan CSS `seven-base.css` dosyasına, çalışma alanı, araçlar, Stüdyo, katalog ve sayfalar yükleme sırası korunarak `spectrum/seven-*.js` dosyalarına taşındı. Statik dağıtımda tüm dosyalar birlikte güncellenmelidir.
- **Ne yapar?** Altı yeni örnek, 100 tasarım kütüphanesi projesi, 4 etkileşimli vitrin, 41 şablon, 50 mobil tasarım fikri ve 300 sektör varyantı tek galeride. Kaynak bağlantıları ayrı listelenir. Lūmera sepeti bir demodur, ödeme almaz. Stüdyo ayar değişikliklerini düzenlenebilir isteme aktarır. Gönderilene kadar üretim çağrısı yapılmaz.
- **Testler** `node --test server/*.test.mjs`, `node --test tools/release-check.test.mjs`, `node tools/rules-check.mjs`. Tarayıcı testinde Chrome için GIT8_CHROMIUM, yerel React ve htm dosyaları için GIT8_CDN_DIR tanımlanabilir. Geçici test kimliği yalnız yerel sunucuda kullanılır.

## Dot Siri Çevre Işığı, Canlı Ses Motoru ve Etkileşimli Tuval (v6.118.0)

- **Nerede?** Ses ve düşünme motoru `spectrum/dot-audio.js` (`GitmappDotAudio`, düşünme harmonikleri, `POST /api/ai/tts` + `tr-TR` tarayıcı sesi yedeği ve `SpeechRecognition` mikrofon fallback'i); arayüz `spectrum/dot.js` ve `spectrum/dot.css` (Siri çevre ışığı `[data-mood]` / `[data-intensity]`, sürüklenebilir yüzen/sağa sabit pencere + simgeye küçültülen `.gm-dot-mini-orb`, 4 sekmeli `Tasarım`, `Web Araştır`, `Dallar & PR` ve `Notlar` tuvali, satır içi canlı site kontrolü); yan bileşenler `spectrum/dot-factory.js`, `spectrum/dot-stage.js`, `spectrum/top-menu-drawer.js` ve `index.html`; sunucu `server/dot.mjs` (`/api/dot` + `/api/admin/dot` çift yol desteği, `GET <p>/apps/:appId/branches`, `/notes`, `tts`/`myApps`/`recommendedSkills`), `server/dot-brain.mjs`, `server/dot-factory.mjs`, `server/dot-mail.mjs` ve `server/server.mjs`.
- **Ne yapar?** Tüm kullanıcılar (misafir, üye ve yönetici) için Dot düğmelerini ve etkileşimli tuvali açar; admin-özel Kod Ajanı ve 3B Sahne işlemlerini yetki sınırında korur. İstek/işlem sürerken canlı düşünme sesi ve 4 kenarlı 1.5 px Siri durum halkası verir, tasarım aşamasında Dribbble/Figma tarzı 3 varyantlı canlı `iframe` önizlemesinde öğe seçip doğrudan Stüdyo'ya aktarır, canlı web aramasında ilk sayfayı otomatik önizler ve projelerin Gitmapp/GitHub dallarını okuyup önizlemeli PR ve insan onaylı birleşim önerileri sunar.
- **Testler:** `node --test server/*.test.mjs tools/acceptance/*.test.mjs tools/release-check.test.mjs`, Python Playwright canlı tarayıcı kabulü (1440px & 390px koyu/açık) ve `node tools/rules-check.mjs`.

## Dot Koruyucu — tükenince sonraki adım (v6.117.0)

- **Nerede?** `spectrum/dot-guardian.js` (`escalation`, `handoffText`), `spectrum/dot.js` (`DotHost`: `escalate`, `runGuardStep`, “Dot Koruyucu sonraki adım” kartı), `spectrum/dot-stage.css` (`.gm-dot-float-wrap.is-bottom`), `index.html` (`dotStudio.escalationContext`, `dotStudio.split`; `__gmStudio.repo`, `sonIstek`, `chooseWorkMode`), `server/dot-brain.mjs` (`DOT_GROUNDING_RULES`).
- **Ne yapar?** Koruyucu denemeleri tükenince sıradaki adımı başlatır: Stüdyo'nun deposu bir Kod Ajanı projesine bağlıysa `POST /api/admin/dot/work` ile işi devreder (kendi dalı + PR, `workflows: false`); değilse büyük isteği Ajan modunda adımlara böler ya da açık taslağı kontrol edip düzeltir. Auto kipte 10 sn geri sayım, Vazgeç ile durur; Onaylı kipte yalnız düğme. Birleştirme, yayın, iş akışı, ödeme ve hesap işi yapmaz. Olaylar `guardian_escalate_*`, `guardian_step_*`.
- **Testler:** `node --test tools/acceptance/v6116-dot-guardian.test.mjs server/dot-recovery.test.mjs`; tarayıcı kabulü `tools/acceptance/v6117-dot-escalation.mjs` (ekranlar `validation/screens/v6117`).

## Dot Koruyucu — panel kapalıyken otomatik müdahale (v6.116.0)

- **Nerede?** Karar mantığı `spectrum/dot-guardian.js` (`GitmappDotGuardian.decide`, `enabled`, `setEnabled`); bağlantı `spectrum/dot.js` (`DotHost` içinde `gm:studio-run` dinleyicisi, panelde “Koruyucu” anahtarı); Stüdyo köprüsü `index.html` (`dotStudio.switchModel`, `dotStudio.retry`).
- **Ne yapar?** Dot paneli kapalıyken de Stüdyo hatalarını izler. Auto kipte işi kendisi yeniden dener (en çok 3), model kaynaklı hatada ikinci denemede Gitmapp'te Neon Orkestratör'e (otomatik model) geçer; kendi anahtarında modele dokunmaz. Kredi, anahtar, yetki, oturum hatasında ve Onaylı kipte denemez, Dot'u açıp onay ister. Yayın, birleştirme, ödeme ve hesap işi yapmaz. Tercih cihazda `gm.dot.guardian` anahtarında; olaylar `help_click` (`dot` / `guardian_*`) ile izlenir.
- **Testler:** `node --test tools/acceptance/v6116-dot-guardian.test.mjs`; tarayıcı kabulü `tools/acceptance/v6116-dot-guardian.mjs` (ekranlar `validation/screens/v6116`).

## Kesintisiz üretim — boş yanıt kurtarma (v6.115.0)

- **Nerede?** `server/model-rescue.mjs` (`rescueCandidates`, `modelDetail`), `server/server.mjs` (`rescueEmpty`; `aiJob`, `aiStream` ve akışsız üretimde), `index.html` (`STUDIO_EVENTS.rescue`, `studioStage`).
- **Ne yapar?** Model boş yanıt dönerse işi durdurmaz: aynı modeli akıl yürütmesiz, sonra Neon planlayıcıyı, sonra ana varsayılan modeli dener (kendi anahtarında yalnız aynı model). Geçiş Çalışma panelinde ve Core agent günlüğünde (`model-rescue`) görünür; Neon Orkestratör ayrıntısında rol ve model birlikte yazılır.
- **Testler:** `node --test server/model-rescue.test.mjs`.

## Çoklu Depo Çalışma Alanı ve Görsel/Sesli Depo Yönlendirme (v9.27.0)

- **Nerede?** `server/multi-repo.mjs` (`normalizeRepoId`, `normalizeWorkspaceRepo`, `extractFingerprintFromFiles`, `scoreReposHeuristically`, `parseRepoRoutingReply`, `registerMultiRepo` — `/api/me/workspace/repos*` ve `/api/ai/workspace/resolve-repo`), `server/neon-orchestrator.mjs` (`selectOrchestrationPlan` `route-repo` kipi, `buildRepoRoutingMessages`), `server/dot-brain.mjs` (`workspaceRepos` / `repoRouting` bağlamı + `depo_sec`), `server/dot.mjs`, `server/server.mjs`, `spectrum/multi-repo.js|css` (`MultiRepoTopBarPill`, `MultiRepoPopover` Portal, `RepoRoutingPill`, `StudioFlowRepoStrip`), `spectrum/workspace-context-bar.js`, `spectrum/seven-pages.js`, `spectrum/seven-studio.js`, `spectrum/seven-tools.js`, `spectrum/antigravity-flow.js`, `spectrum/dot.js` ve `index.html`.
- **Ne yapar?** Kullanıcının sınırsız sayıda GitHub deposu ve Gitmapp projesini aynı anda seçmesini, Antigravity tarzı üst çubukta (`nikocan/gitmapsite+nikocan/eczab2b +N`) aktif çalışılan depoyu görmesini ve Ana Sayfa, Stüdyo, Sohbet ile Oti'de yazı, sesli konuşma veya yapıştırılan/eklenen ekran görüntüsüyle (`Ctrl/Cmd+V`) Gemini · Neon Orkestra üzerinden çalışmanın hangi depoya ait olduğunu kredi harcamadan otomatik algılayıp o depoya geçmesini sağlar.
- **Testler:** `node --test server/multi-repo.test.mjs server/neon-orchestrator.test.mjs server/clean-home-studio-v926.test.mjs` ve `node tools/rules-check.mjs`.

## Neon Orkestratör, Model Sağlığı ve Çerçevesiz Premium Şablonlar (v6.112.0)

- **Nerede?** `server/neon-orchestrator.mjs` (`selectOrchestrationPlan`, `buildOrchestratorPlanMessages`, `formatOrchestratorBlueprintForExecutor`, `shouldEscalateRepair`), `server/antigravity-agent.mjs`, `server/model-policy.mjs`, `server/server.mjs` (`resolveRoute`, `copilotRoute`, `repairScripts`, `/api/ai/generate|plan|review|todos|models|models/test`), `spectrum/antigravity-workbench.js|css` (`ORCHESTRATOR_MODE_GUIDE`, `FRAMELESS_PREMIUM_STARTERS`), `spectrum/antigravity-flow.js` (`FlowStageTelemetry`) ve `index.html`.
- **Ne yapar?** Varsayılan olarak `antigravity/neon-orchestrator` profilini sunar: yeni üretimde 1. faz mimari, çerçevesiz yüzey, tonal palet ve tipografi planlamasını Gemini 4 Neon üstlenir; 2. faz hızlı kodu Gemini 4 Hydrogen üretir (yama, yapılacak adım ve yan panel sohbeti doğrudan Hydrogen ile çalışır; kritik JS/etiket onarımları otomatik olarak Neon Planlayıcıya yükselir). Google Gemini ve diğer harici anahtar (BYOK) sağlayıcılarında sohbet dışı modelleri (`nano-banana`, `deep-research`, `learnlm`, `gemma-` vb.) eler, dizi-sarılı 429 kota hatalarını anlaşılır Türkçe mesaja çevirir, akıl yürüten modellerde test `max_tokens` bütçesini artırır ve 400 `reasoning_effort`/desteklenmeyen model hatalarını güvenli toparlar. Arayüzde Tek Cüzdan şeridi (`Gitmapp Kredisi` / BYOK / `window.GitmappAI`), tek tıkla + isteğe bağlı otomatik Neon Orkestratör geçişi (`gm:byokAutoFallback`) ve 4 çerçevesiz modern tipografik başlangıç şablonu sunar.
- **Testler:** `node --test server/neon-orchestrator.test.mjs server/antigravity-agent.test.mjs server/model-policy.test.mjs server/failover.test.mjs tools/acceptance/v6890-antigravity-workbench.test.mjs tools/release-check.test.mjs` ve `tools/rules-check.mjs`.

## Sade arama alanları (v6.110.0)

- **Nerede?** `spectrum/search-fields.css` (yan menü, Keşfet, Radar, Ana sayfa vitrinleri, Şablonlar, Beceriler, Bağlantılar, proje listesi ve yönetim araması); eski iç kutu kuralı kaynağında daraltıldı: `spectrum/gemini-harmony.css` (bölüm 7), `spectrum/sidebar.css`, `index.html` (`.radar-search-field`); yan menü alanına `autocomplete="off"` (`spectrum/sidebar.js`).
- **Ne yapar?** Arama kutusunu tek dış alan olarak çizer (ince çizgi, hafif ton, tam yuvarlak); içteki yazı alanının zemini, çerçevesi, odak halkası ve tarayıcının otomatik doldurma zemini kaldırılır. Odak, dış alanda yumuşak halka olarak görünür.
- **Testler:** tarayıcı kabulü `tools/acceptance/v6110-search-fields.mjs` (her arama alanında iç zemin/çerçeve/halka = yok; ekranlar `validation/screens/v6110`).

## Antigravity sade yüzeyler (v6.109.0)

- **Nerede?** Tokenlar `spectrum/tokens.css` (`--ag-surface`, `--ag-surface-strong`, `--ag-hairline`, `--ag-radius`); "Şu an" kartı `spectrum/work-panel.css|js`; dönüştürülen yüzeyler `index.html`, `spectrum/antigravity-dna.css`, `spectrum/code-workspace.css`, `catalog/conversation-format.css`, `catalog/corporate-ui.css`, `catalog/design-library/project.css`, `skills/core.css`, `server/reports.mjs`. Kayıt `docs/TASARIM-KARARLARI.md` ("Yan vurgu çizgisi yok"), kapı `tools/rules-check.mjs` (K2b `yan-cizgi`).
- **Ne yapar?** Kabukta kart, alıntı, not ve durum yüzeylerindeki kalın sol çizgiyi kaldırır; ince çizgi, hafif ton ve 12 px köşe kullanır. Canlı iş nefes alan nokta, metin parıltısı ve alttan akan ince ışıkla gösterilir; `prefers-reduced-motion` ile durur. Kural kapısı kabukta yeni kalın sol çizgiyi hata sayar (üretilen proje şablonları ayrı kapsam).
- **Testler:** `node --test server/rules-check.test.mjs`; tarayıcı kabulü `tools/acceptance/v6109-antigravity-surfaces.mjs` (ekranlar `validation/screens/v6109`).

## Çalışma paneli (v6.108.0)

- **Nerede?** Arayüzde `spectrum/work-panel.js`, `spectrum/work-panel.css` (`WorkTrail`, `WorkPanelView`, `store`, `panelModel`); sağ paneldeki **Çalışma** sekmesi `spectrum/right-web-panel.js`; akışlara bağlantı `index.html` (`CopilotThread` sohbeti, Stüdyo `WorkLog`, `CodeAgent`; `openMagicPanel` → `{tab:"work", auto}`). Araştırma ve tasarım notu: `docs/ARASTIRMA-CALISMA-PANELI.md`.
- **Ne yapar?** Sohbet, Stüdyo ve Kod Ajanı her işi depoya yayınlar. Sohbette yalnız tek satırlık iz kalır; ayrıntılar sağ panelde Anlama ve plan · İnceleme · Üretim · Kontrol · Kaydetme ve yayın aşamalarında açıklamalarıyla, o anki adım, özet, değişen dosyalar ve çıktılarla akar. Yeni iş başlayınca panel masaüstünde (≥960 px) kendiliğinden açılır ve ≥1240 px'te sohbetin yanında sabit durur; açık başka bir sağ panel veya Stüdyo bölmesi varsa yerinden oynatılmaz, yalnız sekmede canlı nokta görünür. Tercih cihazda `gm.workPanel.auto` anahtarında; olaylar `gm:track` → `work_panel`.
- **Testler:** `node --test tools/acceptance/v6108-work-panel.test.mjs`; tarayıcı kabulü `tools/acceptance/v6108-work-panel.mjs` (ekranlar `validation/screens/v6108`).

## Yan Bağlantı Paneli (v6.106.0)

- **Nerede?** Arayüzde `spectrum/connect-pane.js`, `spectrum/connect-pane.css`; sağ paneldeki **Bağlan** sekmesi `spectrum/right-web-panel.js`; açılış `catalog/connector-host.js` (`gm:magic-panel` → `{tab:"connect", provider}`) ve `index.html` (`openMagicPanel`, `gm:track`).
- **Ne yapar?** Sohbet solda kalırken Hostinger, GitHub ve Higgsfield bağlantısını sağ panelde üç adımda yürütür. Sağlayıcı sayfaları çerçeve içinde açılmayı reddettiği için sayfa ekranın sağ yarısına yerleşen ayrı bir pencerede (`noopener`) açılır; giriş, insan doğrulaması ve şifre kullanıcıda kalır. Yapıştırılan anahtar mevcut `PUT /api/connect/*` uçlarıyla doğrulanır; pencereden dönünce `GET /api/me/connectors?provider=` ile durum yenilenir ve Bağlantılar sayfası `gm:connectors-changed` ile güncellenir. GitHub, Google ve Canva yönlendirmeli bağlantısı `POST /api/auth/link` + bağlantı uçlarının `target` adresiyle yan pencerede açılır (opener hemen kesilir); Gitmapp'e dönüşte (`#github-baglandi` vb.) `gm_side_oauth` işareti varsa pencere `gm-connect` BroadcastChannel ile panele haber verip kendini kapatır.
- **Testler:** `node --test tools/acceptance/v61050-connect-pane.test.mjs`.

## Dot: Gözle → Teşhis → Onar → Doğrula (v6.103.0)

- **Nerede?** Stüdyo köprüsü `index.html` (`runActivity` → `gm:studio-run` olayı, `window.__gmStudio.lastRun/son/retryLast`, `dotStudio.live/retry`); Dot paneli `spectrum/dot.js`; Dot beyni `server/dot-brain.mjs` (`sanitizeStudioState`, `DOT_GROUNDING_RULES`, `studio_retry`/`approve_proposal` eylemleri); ses araçları `server/dot.mjs` (`studyo_yeniden_dene`, `oneriyi_onayla`); plan kurtarma `server/prompts.mjs` (`completeTodoObjects`, `agentTodosWithRecovery`) ve `POST /api/ai/todos`.
- **Ne yapar?** Stüdyo her işin sonucunu (hata mesajı ve HTTP kodu dahil) Dot'a bildirir. Dot hatayı sorulmadan açıklar; Auto kipte geçici hatalarda son işi en çok iki kez yeniden dener; kredi/anahtar/yetki hatalarında denemez. Yazılı sohbette Stüdyo'nun canlı durumu ve son mesajları bağlama girer; Dot durum uydurmaz. Plan çıkarma bozuk/yarım JSON'da adımları kurtarır, bir kez onarır, olmazsa tek adımlı plana düşer (ek kredi yok). Auto kipte Stüdyo önerisi 5 sn sonra gönderilir; sesle onay desteklenir. Yayın, birleştirme, ödeme ve hesap işlemleri değişmeden insan onayındadır.
- **Testler.** `node --test server/agent-todos.test.mjs server/dot-brain.test.mjs server/dot.test.mjs`, tüm sunucu testleri `node --test server/*.test.mjs` ve `node tools/rules-check.mjs`.

## GitHub Depo Hattı, Amaç Odaklı Planlama, Gelişmiş Yapılacaklar ve Masaüstü/Bağdaştırıcı Teslimi (v6.102.0)

- **Nerede?** Sunucuda `server/repo-pipeline.mjs` (`POST /api/repo-pipeline/analyze`, `POST /api/repo-pipeline/connector-inject`, `POST /api/repo-pipeline/desktop-package`, `GET/PUT /api/repo-pipeline/saved`), `server/prompts.mjs` (`parseAgentTodos`), kayıt noktası `server/server.mjs`; arayüzde `spectrum/repo-pipeline.js`, `spectrum/repo-pipeline.css` (`EnhancedTodoBoard`, `LiveFlowNarrator`, `RepoPipelineWorkbench`, sıfır bağımlılıklı `createZipBlob`), `spectrum/antigravity-workbench.js` (`WorkspaceOriginStrip`) ve `index.html`.
- **Ne yapar?** Kullanıcı bağlı GitHub depolarından seçim yapıp aktif depo ve dal bilgisini her zaman ekranda görür; klasör dağılımı, bağımlılıklar, güvenlik/lisans kontrolleri ve canlı önizlemeyi inceledikten sonra çalışmanın amacını (**Tasarım Odaklı**, **Geliştirme Odaklı** veya **Uçtan Uca Teslim**) belirleyerek adım adım plan oluşturur. Ekrandaki yenilenen **Yapılacaklar** panosu çalışırken de gizlenmeden canlı ilerleme çubuğu, "Şu an yapılıyor" anlatım şeridi, adım ekleme/sıralama/atlama/tek adım çalıştırma ve hızlı bağdaştırıcı çipleri sunar; adımlar sunucuda kalıcı senkronize edilir. Geliştirmeden önce veya sonra Supabase yayınlanabilir (publishable/anon) bağlantısı güvenle uygulamaya eklenir (`service_role` ve gizli anahtarlar sunucu tarafında engellenir), Bulut / Hostinger VPS + SSL ile yayınlanır ya da sıfır bağımlılıklı `.zip` paketleyiciyle bilgisayarda yerleşik **Electron**, **Tauri**, **Kurulumlu PWA** veya **Çevrimdışı Tek Dosya** uygulamasına dönüştürülür. **Canlı Akış Anlatıcısı** her adımda ne yapıldığını sade Türkçe ile akışta bildirir.
- **Testler.** `node --test server/repo-pipeline.test.mjs server/agent-todos.test.mjs tools/acceptance/v6970-repo-pipeline.test.mjs`, tüm sunucu testleri `node --test server/*.test.mjs` ve kural kapısı `node tools/rules-check.mjs`.

## Birleşik Sohbet İçi Çalışma Alanı ve Dot UX Yenilemesi (v6.101.0)

- **Nerede?** Arayüzde `spectrum/dot.js`, `spectrum/dot.css`, `spectrum/antigravity-dna.css` ve `index.html` (`emptyStageGuide`, `studio-room-start`, `.ws-msgs`).
- **Ne yapar?** (1) Dot panelindeki 5 aşama adımının (`1. Fikir`…`5. Yayın`) `dot-stage.css` ile sınıf çakışması (`.gm-dot-stage` → `.gm-dot-step`) giderildi; aşamalar tek satır kilitlendiği için Dot sohbet akışı ve ses/yazı alanı artık ekranda tam görünür. (2) Dot sağa sabitlendiğinde (`data-gm-dot-docked="1"`) çalışma alanının üstünü örtmek yerine gerçek bölünmüş düzen (`padding-inline-end`) ayırır ve `gm:right-panel-state` olayıyla tablette sol kenar çubuğunu otomatik 56px ikon şeridine daraltır. (3) Stüdyo istem kutusundaki araçlar `@container promptbox` ile dar görünümde birbirinin üstüne binmeden sığar. (4) Boş Stüdyo ekranlarında kör beyaz alan yerine 5 aşama çubuğu, 3 hedef kartı (`Uygulama / Web Sitesi / Oyun`) ve hızlı başlangıç önerileri sunulur.
- **Testler.** `node --test server/unified-workspace-ux.test.mjs server/dot.test.mjs server/dot-brain.test.mjs`, tüm sunucu testleri `node --test server/*.test.mjs` ve `node tools/rules-check.mjs`.

## Sıradaki Mesajlar (Queued Messages) Kuyruğu — Stüdyo & Asistan (v6.100.0)

- **Nerede?** Arayüzde `spectrum/antigravity-flow.js` (`QueuedMessagesDock`, `normalizeQueueList`, `enqueueItem`, `updateQueueItem`, `removeQueueItem`, `reorderQueueItem`, `serializeQueueForStorage`), `spectrum/antigravity-flow.css` ve `index.html` (`Workspace` Stüdyo ve `CopilotThread` Asistan sohbeti).
- **Ne yapar?** Stüdyo veya Asistan yanıt üretirken yazılan yeni istemleri kaybolmadan istem kutusunun hemen üzerinde açılır/kapanır **Sıradaki Mesajlar** rıhtımına alır. Kullanıcı sıradaki mesajları satır içinde düzenleyebilir, üste taşıyabilir, mevcut işi durdurup hemen gönderebilir, sırayı duraklatıp sürdürebilir, istem kutusuna geri alabilir veya silebilir; mevcut iş bitince sıradaki öğeler otomatik gönderilir.
- **Testler.** `node --test server/antigravity-queue.test.mjs`, tüm sunucu testleri `node --test server/*.test.mjs` ve `node tools/rules-check.mjs`.

## Dot Sesli Komut → 3B Uzamsal Pencere Köprüsü ve Arka Plan SLA Gözcüsü (v6.99.0)

- **Nerede?** Sunucuda `server/dot.mjs` (`uzamsal_pencere_ac`, `sla_tara`, `onSlaSweep` arka plan tarayıcısı), `server/dot-brain.mjs` (`open_spatial_window`, `run_ops_scan`) ve `server/server.mjs`; arayüzde `spectrum/dot.js`, `spectrum/dot-bridge.js` ve `spectrum/dot-spatial.js` (`gm:dot-spatial-window` + odak büyütme).
- **Ne yapar?** Dot'a sesle veya yazılı sohbetle "maillerimi 3B sahnede aç", "Dot Fabrikası onaylarını göster" veya "SLA taraması yap" dendiğinde ilgili 3B yüzen pencere anında açılıp istenirse odak görünümüne büyütülür. Sunucu tarafındaki zamanlayıcı (`onSlaSweep`, varsayılan 15 dk aralık) kritik Core Agent bulgularını, bekleyen Dot Fabrikası İnsan Onaylarını, acil e-postaları ve 48 saati aşan müşteri taleplerini yinelenmeden 3B süzülen Dot bildirimi olarak SSE akışına iletir.
- **Testler.** `node --test server/dot.test.mjs server/dot-brain.test.mjs server/dot-spatial.test.mjs server/dot-workspace.test.mjs`, tüm sunucu testleri `node --test server/*.test.mjs` ve `node tools/rules-check.mjs`.

## Dot 3B Uzamsal Beyin Birleşimi (Mail, Envanter & Sunum, Dot Fabrikası) ve SLA Gözcüsü (v6.98.0)

- **Nerede?** Arayüzde `spectrum/dot-spatial.js`, `spectrum/dot-spatial.css`, `spectrum/dot-call.js`, `index.html` (`DotCall` → `DotSpatialStage`, `gm:dot-spatial-window`); sunucuda `server/dot-workspace.mjs` (`POST /api/admin/dot/ops-scan`, genişletilmiş `GET /api/admin/dot/inventory`).
- **Ne yapar?** Dot 3B Uzamsal Beyin sahnesini 8 birleşik 3B yüzen pencereye genişletir: **Mail Kutusu** (Acil/Önemli/Okunmamış klasörleri, canlı özetleme ve Tam Ekran Sahne geçişi), **Envanter & Sunum** (canlı KPI kartları, hızlı not kaydı, tek tıkla interaktif sunum ve SLA taraması) ve **Dot Fabrikası** (uzman Dot'lara anlık komut ve İnsan Onayı kalkanı kararları) merkezdeki 3B çekirdeğe ışıklı bağlantı hatlarıyla bağlanır. `POST /api/admin/dot/ops-scan` kritik Core Agent bulgularını, bekleyen Dot Fabrikası onaylarını, acil e-postaları ve 48 saati aşan talepleri yinelenmeden 3B süzülen Dot bildirimi olarak SSE akışına iletir.
- **Testler.** `node --test server/dot-spatial.test.mjs server/dot-workspace.test.mjs`, tüm sunucu testleri `node --test server/*.test.mjs` ve `node tools/rules-check.mjs`.

## Stüdyo ve Asistan Çalışma Günlüğü, Web Araştırması ve Proje Alanı (v6.97.0)

- **Nerede?** Sunucuda `server/flow-research.mjs`, `server/web-reference.mjs`, `server/builtin-skills/antigravity-akis/SKILL.md`; arayüzde `spectrum/work-journal.js`, `spectrum/work-journal.css`, `index.html` (`WorkJournal`, `ToolGuide`, `ResearchSources`, `FlowImages`) ve kılavuz `docs/calisma-gunlugu/README.md`.
- **Ne yapar?** Stüdyo ve Asistan akışlarında son altı adımı, işin durumunu ve geçen süreyi canlı çalışma günlüğünde gösterir. `/araştır` komutu veya `+ → Web araştırması` ile kaynak arar, kaynakları proje alanına kaydedip yönetmeyi sağlar ve Stüdyo görsellerini çerçevesiz önizleme/düzenleme akışıyla sunar.
- **Testler.** `node --test server/flow-research.test.mjs server/web-reference.test.mjs tools/acceptance/v6940-work-journal.test.mjs`, tüm sunucu testleri `node --test server/*.test.mjs` ve `node tools/rules-check.mjs`.

## Dot Sıfırdan Yayına Uçtan Uca Proje Orkestratörü ve Gemini 404 Kurtarma (v6.96.0)

- **Nerede?** Sunucuda `server/dot-brain.mjs`, `server/dot.mjs`, `server/server.mjs` (`usable` + 404 aynı sağlayıcı model kurtarma); arayüzde `spectrum/dot.js`, `spectrum/dot-bridge.js`, `spectrum/dot.css`, `spectrum/tokens.css` ve `index.html` (`dotStudio`).
- **Ne yapar?** Dot artık "Yeni çalışma" (`#ana`) ekranındayken bile sesli veya yazılı komutla sıfırdan yeni uygulama/web sitesi/oyun başlatır (`yeni_proje_baslat`), eski Stüdyo oturum kilidi hatasını ortadan kaldırır, sayfa/proje değişimlerini ses bağlantısını kesmeden canlı izler, `⚡ Auto` kipinde güvenli geliştirme adımlarını anında yürütür, `✓ Onaylı` kipinde sesli "Onay verdim / Başlat" (`onayla_ve_baslat`) ile bekleyen görevi çalıştırır, 5 aşamalı proje çubuğu (Fikir → Üretim → Önizle → Kontrol → Yayın) ve gerçek Kod Ajanı hata nedeni sunar. Google Gemini'deki `gemini-decision-1` gibi sohbet dışı modeller filtrelenir ve 404 model hatasında sağlıklı modele otomatik geçilir.
- **Testler.** `node --test server/dot-brain.test.mjs server/dot.test.mjs server/failover.test.mjs`, tüm sunucu testleri `node --test server/*.test.mjs` ve `node tools/rules-check.mjs`.

## Saha Satış Stüdyosu & Saha Kontrol Merkezi (v8.10.0) · Dot Fabrikası ve Ekosistem

- **Nerede?**
  - **Saha Satış Stüdyosu & Kontrol Merkezi:** Sunucuda `server/field-sales.mjs` (gerçek ekonomik AI artımlı taslak üretimi, Gemini 4 Live çift yönlü ses belirteci `/live-token` + `saha_taslak_guncelle`, herkese açık müşteri telefon demo QR `/api/field/demo/:token`, sürüm geri alma, sahadan işletme ekleme, Gitmapp Stüdyo proje aktarımı ve `knownDemoVersion` hafif canlı senkron), 10 çevrimdışı iş akışı şablonu + görsel kütüphanesi `server/field-sales-templates.mjs`, sıfır bağımlılıklı QR SVG üretici `server/qr-svg.mjs`, kayıt noktası `server/server.mjs`; arayüzde `spectrum/field-sales.js`, `spectrum/field-sales.css` (`#saha` özel kabuksuz tam-ekran iPad Stüdyosu, `#saha-merkez` Merkez Kontrol Merkezi ve ekip yöneticileri için `/api/field/team/*`).
  - **Dot Fabrikası & Zero-UI Motoru:** Sunucuda `server/dot-factory.mjs`, arayüzde `spectrum/dot-factory.js`, `spectrum/dot-factory.css` (`#dot-fabrika` ve `#ekosistem`).
  - **Global Kurumsal Tanıtım Sitesi ve Planlar:** Çift dilli (TR/EN) kurumsal vitrin `kurumsal/index.html`, görseller `brand/ecosystem/dot-ecosystem-hero.jpg` ve `brand/ecosystem/field-ipad-flow.jpg`, iş modeli ve entegrasyon belgeleri `docs/SAHA_OPERASYON_PLANI.md`, `docs/SAHA_SATIS_DEV_ENTEGRASYON.md` ve `docs/DOT_EKOSISTEM_MIMARISI.md`.
- **Ne yapar?**
  - **iPad Saha Stüdyosu (`#saha`):** “Bugün” panosu (atanan müşteriler, takip tarihi gelen teklifler, çakışma korumalı ziyaret üstlenme ve 3 uygulamalı eğitim provası), kullanıcı iznine bağlı konum + manuel bölge seçimli “Sihirli Müşteri Bulucu” (doğrulanabilir gözlem / tahmini ihtiyaç ayrımı, otomatik arama/mesaj yok), açık ses onaylı veya elle notlu “Görüşme” kartı, 10 çevrimdışı hazır iş akışı demosu (5 kafe/restoran + 5 sanayi), sohbet içi sabit ve `<dialog>` ile tek dokunuşla büyütülebilir önizleme, demo bütçesi dolduğunda kapsam küçültme veya hazır şablona dönüş, ücretsiz demo görülmeden ödeme aşamasını kapatan teklif ve takip akışı sunar.
  - **Saha Kontrol Merkezi (`#saha-merkez` ve `/api/field/team/*`):** Üstte aktif görüşme, demo hazırlanıyor, onay bekliyor, ön ödeme bekliyor ve takip gecikti sayaçları; personel, ekip, aşama ve tarih filtreleri; aynı personelin her müşterisi için ayrı oturum kartları; kapatmadan güncellenen sürüm geçmişi, Dot model/araç gerekçesi, ayrı ve izinli canlı ekran paylaşımı/dinleme oturumları (varsayılan kapalı), iş büyüklüğüne göre yetkili kârlılık onayı, yapılandırılabilir komisyon matrahı, yinelenen ödeme bildiriminde tek sipariş/komisyon koruması ve satışa dönmeyen ziyaretleri içeren edinme ekonomisi (CAC) sunar.
  - **Dot Fabrikası (Kendini Geliştiren Asistanlar):** Kullanıcılar kendi uzman Dot’larını (Yönetici & E-Posta, CRM, ERP, Saha, Kişisel, Güvenlik) üretebilir; tasarım yapmadan konuşarak yeni modüller kurar, geçmiş veriyi silmeden modül şemasını büyütür (`v1 → v2 → v3`), e-postaları özetler ve yalnızca istediği KPI/tablo kartını anında ekrana getirir. Dışa e-posta, ödeme ve veri silme işlemleri kapatılamaz İnsan Onayı kalkanına düşer.
- **Testler.** `node --test server/field-sales-templates.test.mjs server/field-sales.test.mjs server/field-sales-pilot.test.mjs server/qr-svg.test.mjs server/dot-factory.test.mjs`, Chromium tarayıcı provası `python3 tools/acceptance/v7110-field-sales-pilot.py`, tüm sunucu testleri `node --test server/*.test.mjs` ve kural kapısı `node tools/rules-check.mjs`.

## Nano Banana (Gemini Image) ve WebAudio Canlı Ses Frekans Motoru (v6.94.3)

- **Nerede?** Sunucuda `server/gemini-image.mjs` (`POST /api/media/gemini-image`, `GET /api/media/gemini-image/models`) ve `server/server.mjs`; arayüzde `spectrum/dot-spatial.js` (`computeAudioEnergy`, `createVoiceAnalyser`, Dot Tasarım 3B penceresi içi Nano Banana paneli), `spectrum/dot-spatial.css` ve `spectrum/dot-call.js`.
- **Ne yapar?** Nano Banana (`gemini-2.5-flash-image`) ve Nano Banana Pro (`gemini-3-pro-image-preview`) modelleriyle doğrudan görsel üretir; kullanıcının kayıtlı Google Gemini anahtarı varsa 0 krediyle, yoksa sunucudaki `GEMINI_API_KEY` ile yalnızca başarılı üretimde kredi düşerek çalışır. Dot 3B sahnesinde WebAudio `AnalyserNode` mikrofon frekanslarını 60 FPS okuyarak 3B çekirdeği, dairesel spektrum halkasını ve merkez ses çubuklarını canlı sesine göre hareketlendirir; oturum kapanınca mikrofon izi ve `AudioContext` temizce sonlandırılır.
- **Testler.** `node --test server/gemini-image.test.mjs server/dot-spatial.test.mjs`, tüm sunucu testleri `node --test server/*.test.mjs` ve `node tools/rules-check.mjs`.

## MCP Sunucu Merkezi, Canva/Higgsfield Akışı ve UX Denetimi (v6.94.2)

- **Nerede?** Sunucuda `server/mcp-connections.mjs` (`GET/POST/PUT/DELETE /api/mcp/servers`, `POST /api/mcp/servers/:id/test`, `POST /api/mcp/servers/:id/call`, `promptContextForUser`) ve `server/server.mjs` (`GET /api/media/canva/designs`, `/api/ai/generate` MCP bağlam enjeksiyonu); arayüzde `catalog/connector-host.js` / `catalog/connector-center.css`, `spectrum/touch-gestures.{js,css}`, `spectrum/mobile-workspace.css`, `spectrum/magic-prompt.js`, `spectrum/design-canvas.js`, `spectrum/studio-flow-stage.js`, `spectrum/antigravity-flow.js`, `spectrum/envato-showcase.css`, `index.html` ve `kilavuz/`.
- **Ne yapar?** Kullanıcı bazlı şifreli token (`encKey`/`decKey`) ve SSRF korumalı HTTPS doğrulamasıyla Canva MCP, Higgsfield MCP, Figma MCP, GitHub MCP, Supabase MCP veya özel MCP sunucularını tek tıkla bağlar, canlı JSON-RPC 2.0 / SSE `initialize`, `tools/list` ve `tools/call` çağrılarını yürütür ve etkin MCP araç özetlerini Stüdyo yapay zekâ bağlamına aktarır. Canva mevcut tasarımları listeler; Canva/Higgsfield görsel ve videoları Projeye, Tasarım Sahnesi’ne (taşınabilir kart) veya AI yerleştirme akışına tek tıkla bağlar. Masaüstü ve iPhone/mobilde tek dokunuşla dil modeli seçimi, Çalışma ↔ Sohbet eşzamanlı durum şeridi, akıl yürütme adımı özetleri, 1:1 parmak takipli sağ/sol paneller, 60fps `translate3d` taşınabilir kartlar, WCAG AA kontrast ve açık/koyu tema destekli profesyonel Kullanım Kılavuzu (`kilavuz/`) sunar.
- **Testler.** `node --test server/mcp-connections.test.mjs server/workspace-connectors.test.mjs`, tüm sunucu testleri `node --test server/*.test.mjs` ve `node tools/rules-check.mjs`.

## Dot 3B Uzamsal Beyin Sahnesi (v6.94.1)

- **Nerede?** Dot görüşme ekranı (`/#dot`, alt menü **Dot** veya üst çubuktaki Dot düğmesi). Arayüz modülü `spectrum/dot-spatial.js` ve `spectrum/dot-spatial.css`, görüşme köprüsü `spectrum/dot-call.js`, uzamsal tasarım becerisi `server/skills-catalog.mjs` (`tasarim-uzamsal-beyin-sahnesi`) ve `@uzamsal` yönlendirmesi `server/antigravity-agent.mjs`.
- **Ne yapar?** Dot açıldığında tam ekran 3B prosedürel çekirdek (`<canvas>`) ve aktif pencerelere uzanan canlı ışık akışlı bağlantı eğrileri çalışır. Tasarım, Beceriler, MCP & Bağlantılar, İnşa Akışı ve Canlı Önizleme pencereleri merkezdeki Dot çekirdeğinden doğup köşelere yayılır; parmak veya fareyle serbestçe sürüklenip sıralanabilir, sabitlenebilir, büyütülebilir veya kapatılabilir. Çalışan pencereler hafif kenar ışıltısıyla ekranda kalır, işi bitenler sabitlenmediyse otomatik merkeze geri çekilir.
- **Testler.** `node --test server/dot-spatial.test.mjs`, tüm sunucu testleri `node --test server/*.test.mjs`, kural kapısı `node tools/rules-check.mjs` ve Playwright ile `node tools/acceptance/v6930-dot-call.mjs`.

## Sohbet içi bağlantılar ve gezinti (v6.93.2)

- **Nerede?** Asistan, Stüdyo ve Dot sohbeti. Kartlar ve gezinti `spectrum/conversation-tools.js` ve `spectrum/conversation-tools.css` içinde.
- **Ne yapar?** “OpenAI API anahtarı ekle”, “Canva’yı bağla” veya “GitHub bağlı mı?” gibi doğrudan istekler ilgili hesap kartını açar. OAuth ile verilen izin sonrasında aynı sohbete dönülür. Kartlarda mevcut anahtarı doğrulama, hesap durumunu yenileme, Drive’dan dosya seçme ve web bağlantısını açma işlemleri bulunur. Sohbet dizini mesaj ve yanıt önizlemesiyle ilgili mesaja gider.
- **Testler.** `node --test tools/acceptance/v6932-conversation-tools.test.mjs`. Playwright ve yerel React/htm varlıklarıyla `GIT8_CDN_DIR=<varlık klasörü> node tools/acceptance/v6932-conversation-tools.mjs` masaüstü ve telefon akışlarını sınar. `GIT8_CHROMIUM` tarayıcı yolunu, `GIT8_SCREEN_DIR` ekran görüntüsü konumunu ayarlar.

## Dot görüşmesi

- **Nerede?** Telefonda veya dokunmatik tablette kök adres, alt menüde **Dot** ya da masaüstünde üst çubuktaki kulaklık düğmesi. Doğrudan adres `/#dot`.
- **Ne yapar?** Türkçe mikrofon, sesli yanıt, yazı, Stüdyo üretimi, çalışma durumu ve etkileşimli önizleme aynı görüşmede açılır. Mikrofonda tarayıcı konuşma tanıma, sesli çıktıda mevcut Gitmapp ses motoru kullanılır. Yayın düğmesi mevcut Hostinger/Gitmapp yayın onayına geçer. Bağlantılar ekranı GitHub, Hostinger ve Supabase hesabını denetler ve alan adı sorgular.
- **Supabase kurulumu.** Supabase OAuth uygulamasını `projects:read` ve `secrets:read` kapsamlarıyla ve mümkünse proje kapsamıyla yapılandır. Ortama `SUPABASE_OAUTH_CLIENT_ID` ve `SUPABASE_OAUTH_CLIENT_SECRET` ekle. Yönlendirme adresi `API_URL/api/dot/supabase/callback` olmalıdır. Kullanıcı ilk izni Dot → Bağlantılar üzerinden verir. Süresi dolan erişim oturumu sunucuda yenilenir. Hostinger yayın çekmecesinden bağlı proje seçilince URL ve yayınlanabilir anahtar getirilir.
- **Testler.** `node --test server/dot-supabase.test.mjs server/hostinger-deploy.test.mjs` ve mevcut Playwright/Chromium ile `node tools/acceptance/v6930-dot-call.mjs`.


## Antigravity Keşfet UI/UX Vitrini, 10 Açık Kaynak Mimari & pstack Poteto-Mode Becerileri, Ödüllü Web ve 3'lü Denetmen (v6.92.0)

Antigravity 2.0 görsel sadeliği, Claude Code teknik esnekliği, ilk giriş istemi altında ferah mimari nefes boşluğuyla açılan **UI/UX Gelişmiş Uygulama Keşfet Vitrini** (`AppUiUxDiscoveryHub`), 10 açık kaynak mimari becerisi (`SignuDoc`, `Perspective`, `pstack Poteto-Mode`, `AgentScope`, `Appwrite`, `OLake`, `PentAGI`, `OpenSandbox`, `MyGo`, `Arnis`), 6 Antigravity ajan model profili (`Carbon`, `Neon`, `Pro`, `Flash`, `Hydrogen`, `Claude Code Sonnet`), 12 ödüllü web tasarım yeteneği (`DESIGN.md`, Anti-AI-Slop, Kinetik UI, 60fps 3B Sahne), Awwwards `/jüri` 10.0 puanlama motoru ve 3'lü Denetmen hattı.

- **Nerede?** Sunucuda `server/antigravity-agent.mjs` (`GET /api/ai/antigravity-profiles`, `POST /api/ai/analyze-prompt`, `POST /api/ai/jury`, `POST /api/ai/poteto-route`, `evaluateAwwwardsJury`, `routePotetoWorkflow`), `server/skills-catalog.mjs` ve `server/skills-sectors.mjs` (`plan-eimza-sozlesme`, `plan-coklu-ajan-orkestrasyon`, `plan-backend-konsol`, `plan-veri-hatti-lakehouse`, `plan-sandbox-calisma-ortami`, `plan-harita-voxel-dunya`, `tasarim-canli-pivot-analitik`, `tasarim-yerel-masaustu-kabuk`, `kalite-pstack-poteto`, `kalite-yetkili-guvenlik-denetimi` + ödüllü web becerileri), `server/model-policy.mjs`, `server/code-agent.mjs` ve `server/server.mjs`; arayüzde `spectrum/antigravity-discovery-hub.{js,css}`, `spectrum/antigravity-award-showcase.{js,css}`, `spectrum/antigravity-workbench.{js,css}`, `spectrum/antigravity-flow.js`, `spectrum/workspace-context-bar.js` ve `index.html` (`AppUiUxDiscoveryHub`, `AwardWebShowcase`, `AwwwardsJuryCard`, `FlowStageTelemetry`, `WorkspaceOriginStrip`, `ShellAccentPicker`, `ExecutionPolicyPill`, `AntigravityMentionMenu`, `PromptBlueprintBar`, `SupervisorScorecard`).
- **Ne yapar?** (1) **Keşfet & İlk Giriş UI/UX Uygulama Vitrini + pstack `poteto-mode` Beceri Birleştirici:** Ana Sayfa ilk girişinde istem kutusunun altında ferah boşluk bırakarak ve **Keşfet (`#magaza`)** sayfasının başında 10 gerçek açık kaynak mimarisinin canlı mini UI önizlemelerini ve tam etkileşimli HTML5 uygulamalarını (`Canlı Dene` + tek tıkla `Stüdyo'da Aç`) sunar; kullanıcılar **İnteraktif Beceri Birleştirici** ve `/poteto` (`POST /api/ai/poteto-route`, `@poteto`, `@imza`, `@pivot`, `@sandbox`, `@guvenlik`, `@voxel`) ile becerileri birleştirip Statechart / How+Why Kök Neden / Deslop / Değişmez Doğrulama akışlarıyla uçtan uca uygulama kurar. (2) **Ödüllü Web Becerileri, Temalar ve Gerçek Örnekler:** Tek tip mor gradyanlı yapay zekâ görünümünü (AI Slop) önleyen `DESIGN.md` sistemini, 5 WCAG-AA temasını (`İstanbul Noir`, `Kinetik Kobalt`, `Spatial Zümrüt`, `Atölye Adaçayı`, `İsviçre Mono`) ve 4 gerçek 60fps web sitesini hareketli sunumla (`/vitrin` ve Ana Sayfa) gösterir. (3) **Ajan mı, Dil Modeli mi? + Canlı Hız, Aktif Depo & `/jüri`:** Akış Sahnesinde (`FlowStageTelemetry`) **Gitmapp Ajanı & Denetmenlerin** görevlerini **Dil Modelinin** üretiminden ve canlı `⚡ tok/sn` hızından ayırır; aktif çalışma deposunu (`GitHub · kullanici/depo · dal`) üst çubukta ve istem şeridinde gösterir; `/juri` (`POST /api/ai/jury`) siteleri 10 üzerinden puanlar. `Turbo` kipi dahi ödeme, hesap, veritabanı şeması ve canlı yayında insan onayını korur; kabuk CSS'i üretilen projenin önizleme `iframe`'ine sızmaz.
- **Testler:** `node --test server/antigravity-agent.test.mjs server/contrast.test.mjs server/skills.test.mjs server/model-policy.test.mjs tools/acceptance/v6890-antigravity-workbench.test.mjs`, tüm sunucu testleri `node --test server/*.test.mjs` ve `node tools/rules-check.mjs`.

## Proje hafızası ve kendi komutların (v6.87.0)

Claude Code'daki `CLAUDE.md` ve `.claude/commands` düzeninin Gitmapp karşılığı.

- **Nerede?** Stüdyo istem kutusu: + › **Proje hafızası** / **Komutlarım**, `/hafiza`, `/komut` ve `# kural` kısayolu. Arayüz `index.html` içindeki `ProjectMemoryPanel`, `memoryRule`, `useUserCmds`; sunucuda `server/server.mjs` › `cleanMeta` (`meta.memory`).
- **Ne yapar?** Proje hafızası projeyle kaydedilir ve her üretim, plan ve kontrol isteğine eklenir; güncel istek çelişirse istek uygulanır. Kendi komutlar cihazda saklanır, `/ad ek metin` biçiminde çalışır; Gitmapp komut adları ayrılmıştır. Olaylar: `project_memory_save`, `project_memory_quick`, `user_command_save`, `user_command_run`.
- **Testler:** `tools/acceptance/v6870-project-memory.test.mjs` (statik), `tools/acceptance/v6870.mjs` (tarayıcı, ekranlar `validation/screens/v6870`).

## Antigravity akış ekranı ve akıl yürütme disiplini (v6.77.0)

- **Nerede?** Yerleşik çalışma becerisi `server/builtin-skills/antigravity-akis/SKILL.md` (`server/skills-catalog.mjs`, `server/skills.mjs`, `server/code-agent.mjs`); model akıl yürütme düzeyi politikası `server/model-policy.mjs`; ajan etkinlik telemetrisi `server/task-lifecycle.mjs` ve `server/server.mjs`; arayüz akış zaman çizelgesi ve çalışan görev rıhtımı `spectrum/antigravity-flow.js` / `spectrum/antigravity-flow.css` ve `index.html`.
- **Ne yapar?** Üç katmanlı ayrımı korur: (1) beceri metni ve akıl yürütme düzeyi (`low`/`medium`/`high`/`xhigh`/`max`) çalışma anında dil modeline verilir; (2) Gitmapp ajanı gerçek araçları yürütür, süre/faz/dal/PR/SHA kanıtlarını ölçer ve yetki sınırlarını korur; (3) arayüz süreli açılır/kapanır çalışma blokları (`39 sn çalışıldı ›`), dal/PR/commit rozetli kilometre taşı notları ve istem kutusu üstünde Canlı Çalışan Görev Rıhtımı (`1 görev çalışıyor` + durdur) sunar.
- **Testler.** `node --test server/task-lifecycle.test.mjs server/model-policy.test.mjs server/skills.test.mjs server/code-agent.test.mjs tools/acceptance/v6750-antigravity-flow.test.mjs`, tüm sunucu testleri `node --test server/*.test.mjs` ve `node tools/rules-check.mjs`.

## Gitmapp Next · Stil Stüdyosu

- **Nerede?** Temalar (`#temalar`) · `next-design/`.
- **Ne yapar?** Açık/koyu/sistem paletini, tipografiyi, yüzeyi ve hareketi etkileşimli bir örnekte değiştirir. Farklı karakterlerden palet, biçim ve hareket alır. Özel temayı cihazda kaydeder veya CSS olarak indirir. Açık Forma taslağına ya da tema sözleşmesini kullanan projelere temayı uygular ve aynı yerden kaldırır. Stüdyo’ya düzenlenebilir tasarım isteği de aktarabilir.
- **Proje sözleşmesi.** HTML belgesi, `<head>` açılışının hemen ardından `<!-- gitmapp-project-theme:v1 -->` işaretini taşıyabilir. Stüdyo bu noktada tek bir CSS bloğu tutar. Bileşenler indirilen `--next-project-*` değişkenlerini kullanır. Mevcut Forma taslaklarının değişkenleri yerleşik uyarlamayla eşlenir.
- **Testler.** `node --test tools/acceptance/next-design.test.mjs` ve `node tools/acceptance/next-style-studio.mjs`. Tarayıcı testi için Playwright, sabitlenmiş React/htm dosyalarının yolu (`GIT8_CDN_DIR`) ve gerekiyorsa Chromium yolu (`GIT8_CHROMIUM`) gerekir. `GIT8_SCREEN_DIR` ekran çıktısı için isteğe bağlıdır.

[Geliştirme durumu](docs/GITMAPP-NEXT-MASTER-ROADMAP.md) · [Araç ve teknoloji incelemesi](docs/GITMAPP-NEXT-RESEARCH.md)

GitHub'daki açık kaynak projelerden, lisansı ve güvenliği kontrol edilmiş hazır uygulamaları işletmelere sunan; markaya göre özelleştirip alan adı, Hostinger sunucusu ve istenirse App Store / Google Play'e kadar teslim eden platform.

- Canlı: https://gitmapp.com (yedek: https://nikocan.github.io/gitmapsite/)
- Test: https://dev.gitmapp.com (`develop` dalı). Geliştirme `develop`'ta yapılır, **Actions › Canlıya Yayınla** ile canlıya çıkar. Ayrıntı: [deploy/ORTAMLAR.md](deploy/ORTAMLAR.md)
- Müşteri görünümü: Uygulama Dünyası, Uygulamamı Oluştur, Paketler, Yapay Zekâ Destekleri, Taleplerim
- Yönetici görünümü: Siparişler, İş Planı & Gelir, GitHub Radar, İş Kolları, Listem, Yapım Kuyruğu, Ayarlar
- Sürüm notları: uygulama içinde **Güncellemeler** sekmesi
- Açık konular ve uyarılar: [ACIK-KONULAR.md](ACIK-KONULAR.md) (canlıda doğrulanacaklar, karar bekleyenler)

## Stüdyo başlangıcı ve şablon vitrini (v6.42.0)

- **Nerede?** Ana sayfa ve Stüdyo’daki görünüm `catalog/studio-showcase.css` dosyasında. `CatalogStarter` kartları, proje türü ve konuya göre `templates/previews/` altındaki gerçek şablon ekranlarını gösterir.
- **Ne yapar?** Kartı açınca ekranları inceleyebilir, canlı demoyu deneyebilir ve şablondan yeni bir çalışma açabilirsin. Dış arayüzün Açık, Koyu ve Sistem ayarı önizlemenin temasından bağımsızdır.
- **Testler.** `GIT8_CDN_DIR=<sabit React/ReactDOM/htm klasörü> GIT8_CHROMIUM=<Chromium yolu> node tools/acceptance/v6420-studio-showcase.mjs` masaüstü ve telefonda tema, kontrast, katalog, demo ve şablondan yeni çalışma akışını sınar.

## Referans çalışma alanı (v6.33.18)

- **Nerede?** Sohbet, Çalışma ve Tasarım üst menüsü; ortak yan menü, mesaj kutusu ve artı menüsü. Görünüm `catalog/reference-controls.css`, ölçü ve renkler `brand/design-system/tokens.json` içinde; `tokens.css` bu kaynaktan üretilir. Menü davranışı `catalog/workspace-navigation.js` ve `index.html` içindeki `ComposerActions` bileşenindedir.
- **Ne yapar?** Koyu tuval, antrasit yan panel, yuvarlak 44 px kontroller ve görünür bölüm adları kullanır. Model ve bağlam seçimi yazma yüzeyinin dışında kalır. Önceki yerleşim tercihine göre artı ve gönder solda, mikrofon sağdadır. Artı menüsünde ok tuşları, Home/End ve Escape çalışır; menü düğmesi açık/kapalı durumunu ve ilişkili içeriği ekran okuyucuya bildirir. Sistem/Açık/Koyu tercihi, proje taslağı, model seçimi ve önizlemenin kendi teması korunur.
- **Testler.** `node --test tools/acceptance/v6278-appearance.test.mjs tools/acceptance/v6291-navigation.test.mjs`; yerel React varlıkları ve Chromium ile `node tools/acceptance/v63318-reference-controls.mjs`. Tarayıcı kontrolü 320–1440 px genişlik, açık/koyu/sistem görünümü, menü sınırları, klavye odağı, taslak/model sürekliliği ve önizleme belgesinin korunmasını kapsar. `GIT8_CHROMIUM` ve `GIT8_CDN_DIR` değişkenleri test tarayıcısını ve sabit React/ReactDOM/htm dosyalarını belirtir; gerçek model veya yayın işlemi başlatılmaz.

## Proje güncellemeleri ve Oturum paneli (v6.41.0)

- **Nerede?** Stüdyo › Çanta › **Etkinlik** sekmesindeki “Proje güncellemeleri” listesi; aynı yerdeki **Oturum paneli** düğmesi sağ paneli (Ortam, Bağlam, Bağdaştırıcılar, Çıktılar, Değişiklikler, Güncellemeler) açar. Kayıtları `catalog/project-updates.js` üretir; görünüm `index.html` içindeki `ProjectUpdates` bileşeni ve `catalog/workspace-focus.css`.
- **Ne yapar?** Projede iz bırakan her işi (üretim, düzenleme, plan, denetim) en yeni üstte listeler: istek, yapılan iş özeti, eklenen/silinen satır, model, süre, kredi ve commit. Sohbet yanıtları listeye girmez. Veri projeyle zaten saklanan çalışma kaydından okunur; yeni veri toplanmaz.
- **Testler.** `node --test tools/acceptance/v6410-project-updates.test.mjs` günlük kurallarını sınar. `GIT8_CDN_DIR=<sabit React/ReactDOM/htm klasörü> node tools/acceptance/v6410-session-updates.mjs` masaüstü ve telefonda Etkinlik listesini, Oturum panelini ve yatay taşma olmadığını doğrular; ekranlar `validation/screens/v6410`.

## Dil modeli seçimi

Sohbet, Proje Asistanı ve Stüdyo’da **Dil modeli seç** düğmesini kullan. Aynı arama ve test alanı **Dil modelleri** kataloğunda da bulunur. Yeni sohbetler ve çalışmalar hesabındaki son tercihle başlar. Bir konuşmada kullanıma giren seçim o konuşmayla saklanır. Kullanılamayan model veya hesap için yeni seçim gerekir. Otomatik platform seçimi ayrı bir seçenek olarak görünür.

**Ajan Merkezi** ajanın kayıtlı ayarına, **Kod Ajanı** ise seçili depo için başlatılan panel çalıştırmasına platform modeli atar. Mevcut zamanlanmış görevler ve harici geliştirme oturumları kendi ajan yapılandırmalarıyla çalışır. Çalıştırmada kullanılan model sonuçta görünür.

Doğrulama: `node --test server/copilot-routing.test.mjs server/code-agent-lifecycle.test.mjs`. Tarayıcıda bağlı hesaplar ve geçişler için `tools/acceptance/v6288.mjs`, model düğmesi ve taslak için `tools/acceptance/v6322-composer.mjs`.

## LM Studio Cloud denemesi

- **Nerede?** Hesabım › Kendi API anahtarlarım › LM Studio Cloud. [LM Studio hesabında](https://lmstudio.ai/login) **API Keys** bölümünden aldığın bulut anahtarını bağla. Sohbet veya Stüdyo’da model seçicide **Hesap** listesinden **LM Studio Cloud**’u seç, hesabındaki bir modeli seç ve **Test et** düğmesini kullan.
- **Ne yapar?** Anahtar bağlantıda `https://api.lmstudio.ai/v1/models` üzerinden doğrulanır ve Gitmapp sunucusunda şifreli saklanır. Seçilen model sohbet ve Stüdyo isteklerini işler. Kullanım LM Studio hesabına yazılır. Hesaba bağlı bu seçim Gitmapp’in platform sağlayıcısını, bağımsız Kod Ajanı ayarını veya yayımlanan uygulamaların `GitmappAI` bağlantısını değiştirmez.
- **Testler.** `node --test server/copilot-routing.test.mjs` yerel sahte sağlayıcıyla hesap bağlantısını, model kataloğunu, sohbet akışını ve Stüdyo çıktısını sınar. Canlı pilot için anahtarını kendi terminalinde `LMSTUDIO_API_KEY` olarak yalnızca bu oturuma yükle. Bash örneği:

```bash
read -rsp 'LM Studio Cloud anahtarı: ' LMSTUDIO_API_KEY
export LMSTUDIO_API_KEY
node tools/lmstudio-pilot.mjs models
node tools/lmstudio-pilot.mjs sohbet '<listelenen-model-kimliği>'
node tools/lmstudio-pilot.mjs kod '<listelenen-model-kimliği>'
node tools/lmstudio-pilot.mjs arac '<listelenen-model-kimliği>'
node tools/lmstudio-pilot.mjs gorsel '<listelenen-model-kimliği>' test.png
unset LMSTUDIO_API_KEY
```

`models` hesabın model kimliklerini gösterir. Her görev, cevap süresini, varsa token kullanımını ve modelin döndürdüğü kimliği yazdıran sınırlı bir bulut isteğidir. `arac` bir örnek araç çağrısı üretimini ölçer ve hiçbir aracı çalıştırmaz. `gorsel` için kişisel veri içermeyen küçük bir test görüntüsü kullan. Ücretleri [model kataloğundaki](https://lmstudio.ai/models) girdi, önbellek ve çıktı fiyatlarından hesaplayıp LM Studio **Usage** ile karşılaştır.

## Çanta ve Canva (v6.33.3)

- **Nerede.** Sohbet ve Stüdyo’da üst çubuğun sağındaki Çanta.
- **Ne yapar.** Stüdyo’nun sağ panelinde önizleme, sayfa tasarımı, Görsel Atölyesi, kod, değişiklikler ve araçlar açılır. Sağ panelin ayırıcısı klavye veya sürüklemeyle çalışır. Panel büyütülüp geri küçültülebilir. Çanta kısayolları ihtiyaca göre üst ve alt satıra taşınabilir. Canva oluşturma ve PNG alma Çanta’dan yürütülür. Düzenleme Canva penceresinde açılır. PNG, açıldığı çalışma bağlamına göre projeye veya sohbet taslağına eklenir.
- **Testler.** `node tools/acceptance/v6291-workspace.mjs` dört ekran boyutunda düzeni, paneli ve taslak sürekliliğini yerel Canva yanıtlarıyla doğrular. Canlı Canva hesabına istek göndermez.

## Yayın güvenliği

| Nerede | Ne yapar | Testler |
| --- | --- | --- |
| `tools/release-check.mjs`, `.github/workflows/release-preflight.yml`, `release.yml`, `sync-develop.yml` | Doğrudan main PR'ının develop'a geri birleşimini dener, çakışan dosyaları gösterir, normal yayını test edilen commit'e sabitler ve dal ile etiketi atomik gönderir. | `node --test tools/release-check.test.mjs` |

- Normal yayın `develop` üzerinden **Canlıya Yayınla** ile başlatılır. Testler sırasında bir dal ilerlerse yeni commit'lerle tekrar başlat. Son kontrol ile gönderim arasındaki dar aralıkta develop'a eklenen commit'ler develop'ta kalır.
- Yönetici onaylı doğrudan `main` PR'larında **Yayın adayı → develop uyumu** sonucunu ve özetindeki develop commit'ini kontrol et. Develop bu kontrolden sonra ilerlediyse merge öncesi **Re-run jobs** ile yeniden kontrol et. Kontrolü kapsayan GitHub yöntemleri **Merge** ve **Squash and merge**.
- Çakışma varsa ilgili dosyaları güncel dalları içeren bir PR'da çöz. Eşitleme ağ hatası veya eşzamanlı gönderim yüzünden durursa **main → develop senkron** işini GitHub Actions'ta yeniden çalıştır. İş yeni dal uçlarını alır, iki geçmişi koruyan normal bir gönderim yapar ve tekrar çalıştırılabilir.
- Dal ve etiket gönderildikten sonra yalnız GitHub Release kaydı başarısız olursa mevcut etiketten GitHub Release oluştur. Yayınlanan commit'i ve etiketi yeniden gönderme.

## Geliştirme akışı ve doğrulama (v6.29.1)

Sohbet, Kodlama ve Tasarım aynı proje, taslak ve başlangıç amacıyla devam eder. Menü sütunu içerikle birlikte yer açar; dar çalışma alanında yardımcı paneller tuvalin altına yerleşir. 6.28.4'ün nötr renkleri ve geniş ekranda proje açılışındaki sohbet/önizleme/tek mesaj kutusu düzeni korunur.

| Nerede | Ne yapar | Testler |
| --- | --- | --- |
| `server/task-lifecycle.mjs`, `server/server.mjs`, `server/cap-lab.mjs` | Gerçek işlem olaylarına sabit kimlik ve artan sıra numarası verir. Kalıcı işte aynı olaylar yeniden okunur. Dosya ve betik kontrolünü tarayıcı testinden ayırır; denenmeyen tarayıcı akışı `not_run` kalır. | `server/task-lifecycle.test.mjs`, `server/generation-lifecycle.test.mjs` |
| `server/code-agent.mjs`, `server/fleet.mjs` | İptal ve geç gelen sonuç sınırlarını, bekleyen/atlanmış CI durumlarını ve birleştirme ile yayın sonucunun ayrımını korur. | `server/code-agent-lifecycle.test.mjs`, mevcut geliştirme oturumu testleri |
| `catalog/development-context.js`, `catalog/conversation-format.js`, `catalog/workspace-navigation.js` ve eşlik eden CSS | Başlangıç amacını güncel istekten ve kaydedilmiş yönergelerden ayırır; güvenli zengin metin, bağlama uygun gezinme ve aynı projede mod geçişleri sağlar. | `tools/acceptance/v6291-*.test.mjs`, `tools/acceptance/v6279-job-recovery.test.mjs` |

Akışın bitmesi, çıktının tarayıcıda çalıştığını kanıtlamaz. Statik hata `needs_attention`, incelenebilir taslak `ready_for_review` taşır. Durdurma isteğinin kabulü `cancelling`, doğrulanmış bitişi `cancelled` olur. Yarım metinden sonra gelen sağlayıcı hatası başarıya dönüşmez. Gerçek sağlayıcı hesabı, fiziksel iPad/Safari ve canlı yayın kontrolleri yerel testlerden ayrı değerlendirilir.

Mantık kapıları: `node --test server/*.test.mjs`, `node --test tools/acceptance/*.test.mjs` ve `node tools/rules-check.mjs`. Tarayıcı kabulü: `GIT8_CHROMIUM=/path/to/chromium GIT8_CDN_DIR=/absolute/pinned-vendor node tools/acceptance/v6291-workspace.mjs`; tüm sayfalar için mevcut `tools/ui-audit.mjs` kullanılır. Testler gerçek müşteri hesabı veya ücretli üretim gerektirmez.

## Ortak çalışma alanı ve bağlantı merkezi (v6.28.0)

- **Nerede:** `catalog/unified-workspace.css`, ortak katalog bileşenleri `catalog/gallery.js`, hesap arayüzü `catalog/connector-center.js` / `.css`, mevcut OAuth ve anahtar akışlarını bağlayan `catalog/connector-host.js`; `index.html` içindeki gezinme, `MediaStudio` ve `GhTokenForm`.
- **Ne yapar:** Sohbet, geliştirme, projeler, katalog, beceriler, ajanlar ve yönetim aynı görünüm tokenlarını ve sayfa bileşenlerini kullanır. Bağlantılar ve Ajanlar sol menüden doğrudan açılır. Yönetici menüsü Genel, Üretim, Bağlantılar ve maliyet, İş geliştirme ve Hesap gruplarına ayrılır. Proje/sohbet geçmişi, devam eden işler, tasarım taslağı ve görünüm tercihi korunur.
- **Bağlantı modeli:** GitHub, Google, Canva, Higgsfield ve Hostinger için hesap kaydı, sunucu kurulumu, sağlık kontrolü, işlem yetkisi ve istenen izinler ayrı gösterilir. Arama, filtre, ayrıntı, yeniden bağlama, bağlantıyı kesme ve sağlayıcıya özel yeniden deneme bulunur. Yerel uygulama eklentileri aynı sayfadan açılır; bu ayarlar doğrulanmış hesap veya çalışan MCP bağlantısı gibi sunulmaz.
- **Sunucu modülü — nerede:** `server/workspace-connectors.mjs`, kayıt noktası `server/server.mjs`. **Ne yapar:** Kimlik doğrulamalı `GET /api/me/connectors` ve uyumlu `/api/me/connectors/health` yanıtlarını ortak üretir. `fresh=1&provider=canva` yalnız o sağlayıcıyı yeniler. Önbellek kullanıcıya bağlıdır, 60 saniye yaşar, hesap değişimi ve OAuth yenilemesinde temizlenir. Yanıtlar `no-store` taşır; sır veya ham sağlayıcı hatası döndürmez. **Testler:** `server/workspace-connectors.test.mjs`, `server/connectors.test.mjs`.
- **Gerçek kapsam:** Google bağlantısı yalnız giriş içindir; Drive/Gmail/Takvim API'leri uygulanmadı. Canva, yapılandırılmış OAuth üzerinden tasarım ve PNG dışa aktarma sunar. Higgsfield anahtarının kaydı üretim yetkisinin doğrulandığını kanıtlamaz; üretim sağlayıcı bakiyesini kullanabilir. Hostinger kişisel anahtarı plan kontrolü içindir; kişisel hesaba dosya yükleme veya satın alma yapmaz. GitHub hesap doğrulaması her depoda yazma izni anlamına gelmez.
- **Medya akışı:** Canva/Higgsfield bağlantısından araç mevcut çalışma alanında açılır; boş projede de kullanılabilir. Canva dönüş mesajı hem açılan pencereyi hem API origin'ini doğrular. Ref kilitleri yinelenen üretim/dışa aktarmayı engeller. Bilinen iş kimlikleri hesap bazında korunur ve aynı iş `GET` ile sürdürülür. Oluşturma isteği sürerken kapanan pencerenin geç kabul edilen iş kimliği özgün hesapta saklanır; başka hesaba çıktı eklenmez. Kimliği alınamayan iş otomatik yeniden başlatılmaz; kullanıcı sağlayıcı hesabını kontrol ederek yerel kaydı kaldırabilir. Pencereyi kapatmak sağlayıcı işini iptal etmez.
- **Aynı konuşmada devam:** Bağlantı kartının önerdiği istek açık Stüdyo konuşmasının mesaj kutusuna eklenir; mevcut taslak korunur ve otomatik gönderilmez. GitHub depo aracı ile Canva/Higgsfield medya araçları aynı projede açılır. Proje/hesap değişirse gecikmiş geçiş uygulanmaz; zaman aşımı veya reddedilen aktarım başarı sayılmaz. `tools/acceptance/v6280-handoff.test.mjs` bu davranışları doğrular.
- **Testler:** `node tools/acceptance/v6280.mjs --logic` bağımlılıksız bağlantı/medya yarış testlerini çalıştırır. `node tools/acceptance/v6280.mjs --prepare /absolute/qa --vendor /absolute/vendor` gerçek hesap ve ücretli çağrı kullanmayan etkileşimli önizleme hazırlar. Yönetilen ortamda `sites-preview start /absolute/qa` ve desteklenen tarayıcı kullanılır. İsteğe bağlı `tools/acceptance/v6280-workspace.mjs` Chromium bulunan geliştirici ortamında görsel kabul kontrollerini çalıştırır. Gerçek sağlayıcı hesabı kabulü ile yerel sahte sağlayıcı testleri farklı doğrulamalardır.

## Sohbet, devam eden işler ve geliştirme dalları (v6.27.9)

- **Nerede:** `index.html` içindeki Stüdyo, `apiJobStream`, proje/komut/beceri araması; `skills/erp-panel.js`; `server/server.mjs` içindeki sohbet ve plan uç noktaları. Ajan sınırları `server/agent-hub.mjs`, saat dilimli görev zamanı yeni `server/hub-schedule.mjs`, yayın denetimi `server/fleet.mjs` ve `server/code-agent.mjs` içindedir.
- **Ne yapar:** Türkçe sorular aynı Stüdyo konuşmasında, seçilen modelle ve uygulama eylemi olmadan yanıtlanır. Planlı mod mevcut projeyi de salt bağlam olarak kullanır; üretim yalnız plan onayıyla başlar. Onay bekleyen plan geçmişten açılınca korunur. Reddedilen çıktı başarı sayılmaz. Kopan üretim bağlantısı aynı iş kimliğinden en fazla üç kez okunur; bağlantı hâlâ yoksa iş kaydı korunur ve **İşi kontrol et** sunulur. Bekleyen iş bitmeden yeni üretim veya kuyruk tüketimi başlamaz.
- **Arama ve erişilebilirlik:** Beceri sorgusu değişince eski tür filtresi temizlenir; eşit uzunlukta yeni katalog yeniden indekslenir. Proje araması seçili şablon/popüler/proje listesinde kalır. Komut seçimi klavyeyle görünür alana kayar. Arama ve beceri pencereleri etiketli native dialog kullanır; yükleme hataları yeniden denenebilir.
- **Ajanlar:** Model, yanıt uzunluğu, günlük çağrı/kredi sınırı ve kalıcı bütçe rezervasyonları; günlük/haftalık görevlerde saat dilimi. Yayın onayı ve testler incelenen PR'ın aynı SHA'sına bağlanır. Kaynak doğrulanamıyorsa veya onaydan sonra değiştiyse yayın durur.
- **Kaynak ve dallar:** GitHub'a aktarılmamış 6.27.7/6.27.8 kaynağı doğrulanmış Git bundle'ından, geçmişi korunarak alındı. #116 mobil yüksekliği ve #121 ajan denetimi seçici taşındı; #101 sohbet sözleşmesi yeni tasarıma uyarlandı. Eski arayüzler topluca birleştirilmedi. Ayrıntı: [geliştirme dalı karşılaştırması](docs/DEVELOPMENT-BRANCH-AUDIT-20261201.md).
- **Testler:** `node --test server/*.test.mjs`; `node tools/acceptance/v6279.mjs --logic`. İkinci komut 6.27.6–6.27.9 hedefli arayüz regresyonlarını çalıştırır. `v6279.mjs --prepare /absolute/qa-checkout --vendor /absolute/pinned-vendor` desteklenen tarayıcıyla kontrol için yalıtılmış bir önizleme hazırlar; sürümü sabit React 18.3.1 / ReactDOM 18.3.1 / htm 3.1.1 dosyaları gerekir. Önizleme yalnız test verileri kullanır; gerçek sağlayıcı, ödeme, GitHub ve yayın çağrısı yapmaz.
- **Doğrulama sınırı:** [6.27.9 kabul raporu](validation/screens/v6279/README.md) yerel testler ile gerçek tarayıcı gözlemlerini ayırır. Canlı sağlayıcı yapılandırması ve fiziksel iOS klavyesi bu ortamda doğrulanmış sayılmaz.

## Sistem görünümü ve öncelikli tasarım tuvali (v6.27.8)

- **Nerede:** `catalog/workspace-appearance.js` görünüm tercihini ve cihaz temasını yönetir; `catalog/appearance-overlays.css` açılır pencere ve menü renklerini eşler; `catalog/canvas-workspace.css`, `Studio` ve `DesignScene` düzenleme alanını sadeleştirir. Renklerin kaynağı `brand/design-system/tokens.json` ve ondan üretilen `tokens.css` dosyasıdır.
- **Görünüm:** Varsayılan **Sistem**, `prefers-color-scheme` değişimini izler. Hesap ve mobil menüdeki **Sistem / Açık / Koyu** seçimi saklanır; elle seçilen Açık/Koyu cihaz temasından etkilenmez. Başlangıç görünümü ilk boyamadan önce uygulanır. Ortak kabuk, mesaj kutuları ve `document.body` içine açılan pencereler aynı görünümü kullanır; üretilen uygulamanın iframe içeriği kendi temasını korur.
- **Eski tercihlerin geçişi:** Önceki sürüm varsayılan açık görünümü de kaydettiği için işaretsiz `light`, açık bir kullanıcı seçiminden ayırt edilemez. `workspaceAppearanceVersion=2` geçişi bu kaydı Sistem'e çevirir; mevcut koyu tercih korunur. Fiziksel saklama anahtarları `gms_workspaceAppearance` ve `gms_workspaceAppearanceVersion` olur. Sürüm 2 sonrasında kullanıcının Açık/Koyu seçimi korunur; saklama kapalıysa görünüm mevcut oturumda uygulanır.
- **Tuval:** Düzenleme görünümünde alanın önceliği tuvaldedir. Tek çalışma başlığı, kısa bağlamsal araçlar ve kompakt mesaj kutusu kullanılır. Sohbet ve özellikler gerektiğinde açılır; aynı eylemler birden çok başlık satırında tekrarlanmaz. Panel veya sekme değişimi açık iframe'i, seçimi, kaydırma konumunu ve taslağı sıfırlamamalıdır.
- **Testler:** `node --test tools/acceptance/v6278-appearance.test.mjs tools/acceptance/v6278-preview-qa.test.mjs` görünür önizleme denetimini, başlangıç, sistem değişimi, elle seçim ve eski kayıt geçişini denetler. 1194 × 702 iPad alanı, 390 × 700 telefon, pencere kontrastı, sohbet/özellik panelleri ve taslak sürekliliği tarayıcıda kontrol edildi. Ölçümler ve sınırlar: [6.27.8 doğrulama raporu](validation/ui-6.27.8/README.md). Fiziksel iOS sanal klavye testi ayrıca gerekir.
- **Kural değerlendirmesi:** Kullanıcının cihaz temasını otomatik izleme ve tasarım alanını büyütme talebi, önceki varsayılan açık görünüm kuralını günceller. Renkler tokenlardan gelir; yeni dış bağımlılık eklenmez. Mevcut sunucu ve yayın kapıları korunur.

## Sohbet ve geliştirici yerleşimi (v6.27.6)

- **Nerede:** Stüdyo ve sohbet, `catalog/conversation-shell.css`, `DesignScene`.
- **Ne yapar:** Ortak sol menü, sade üst başlık, geniş sohbet, altta tek prompt, sağda ayarlanabilir çalışma alanı. Sistem yazı tipi, nötr mesaj balonu ve düz prompt yüzeyi aynı düzeni kullanır. Mikrofon gönder düğmesinin yanında; teknik destek Ekle menüsündedir. Tablet genişliklerinde sohbet ve çalışma paneli birlikte kalır.
- **Düzeltme:** Bekleyen tasarım yanıtı yalnız istekten sonra elle değiştirilmemiş alanlara uygulanır. Metin ve hazır stil seçimleri korunur; tüm öneriler elle geçersiz kılındıysa uygulama yapılmış gibi bildirilmez.
- **Testler:** `node --test tools/acceptance/v6276-design-race.test.mjs` gerçek işlevlerde gecikmiş yanıt ve elle düzenleme yarışını denetler. `node tools/acceptance/v6274.mjs --state-only` mevcut taslak, hesap ve proje sınırlarını korur. Görsel eşleşme ayrıca çalışan önizleme üzerinde kontrol edilmelidir.
- **Kural değerlendirmesi:** Kullanıcının ChatGPT/Codex ile aynı yerleşim talebi, çalışma alanındaki önceki serif/renkli mesaj yaklaşımının yerini aldı; tasarım kuralları bu gerekçeyle güncellendi. Marka kimliği Gitmapp olarak kalır.

## Sohbet yanında çalışma alanı ve Görsel Atölyesi (v6.27.5)

- **Nerede:** Stüdyo (`index.html`: `Studio`, `DesignScene`). Görsel Atölyesi `catalog/image-workspace.js` ve `catalog/image-workspace.css`; şablon görünümü `catalog/workspace-templates.css`, `DesignGallery` ve `DesignStrip`.
- **Ne yapar:** Masaüstünde Gitmapp menüsü solda, konuşma ortada ve tek mesaj kutusu konuşmanın altında kalır. Çalışma kartı aynı projeyi sağ bölmede açar. Bölmenin kenarı sürüklenerek veya odaklı ayırıcıda sol/sağ ok tuşlarıyla ayarlanır; genişlik tercihi saklanır. **Büyüt** tam ekrana geçer, **Sohbetin yanına dön** aynı bölmeyi geri getirir. Telefonda çalışma ve sohbet tek alanı paylaşır; **Sohbete dön** açık düzenlemeleri korur. Mobil üst çubuğun ölçülen yüksekliği, sarılan hesap düğmeleri ve güvenli alt boşluk birlikte hesaba katılır.
- **Sekmeler ve tasarım:** **Önizleme / Tasarım / Görsel / Kod / Değişiklikler** tek satırda aynı bölmeyi yönetir. Tasarım sekmesi seçili öğenin renk, biçim, metin ve hareket özelliklerini düzenler. Tasarım ve Görsel sekmeleri gizlendiğinde bileşenleri açık tutulur; taslakları kaybolmaz. Tasarım kaydı yalnız tasarım editörünü kapatır; açık görsel düzenlemesini silmez. Önizleme iframe'i Kod, Değişiklikler ve sohbete dönüşte yeniden oluşturulmaz. Proje veya bölümden ayrılma tasarım ve görsel editörlerinin ikisinin de kayıt korumasından geçer.
- **Görsel Atölyesi:** Proje medyasından, Tasarım'da seçili görselden veya **Görsel** sekmesinden açılır. PNG/JPEG/WebP/GIF dosyası yükleme, alan seçimi, oranlı kırpma, döndürme, yatay yansıtma, seçili alanı saydamlaştırma, ışık/kontrast, geri al/ileri al, geçmiş ve Önce / Sonra gerçek yerel görüntü işlemleridir. GIF'in ilk karesi kullanılır. **Projeye ekle** kaynak fotoğrafı değiştirmeden yeni bir kopyayı medya tepsisine ekler; buradan önizlemeye yerleştirilir. PNG indirilebilir. **Yeni görsel** mevcut yapay zekâ üretim penceresini açar; yeni bir yapay zekâ fotoğraf düzenleme servisi eklenmedi. Eski projeden gelen yükleme veya kayıt sonucu yeni projeye yazamaz.
- **Şablonlar:** Galeri ve öneri şeridi nötr kartlar, belirgin kategori/arama/filtre alanları ve açık seçim işareti kullanır. Tasarım tercihi seçmek üretimi kendiliğinden başlatmaz.
- **Testler:** `node tools/acceptance/v6274.mjs --state-only` 6 proje geçişi ve 12 başlangıç/giriş senaryosuyla medya bütçesi, geciken dosya ve proje kapsamı korumalarını çalıştırır. Tam `v6274.mjs` yerel HTTP fikstürüyle masaüstü/telefon bölmesini, tek mesaj kutusunu, sürükleme ve klavyeyle genişletmeyi, Büyüt/geri dönüşü, iframe durumunu, tasarım taslağını, iptali ve boş yeni çalışmayı denetler. `v6275.mjs` Görsel Atölyesi işlemlerini gerçek piksel ve dosya çıktısıyla; geciken yükleme/kayıtların proje yalıtımını dört ekran ölçüsünde sınar. Tarayıcı testleri Chromium ve sabit React/ReactDOM/htm dosyaları için `GIT8_CHROMIUM` / `GIT8_CDN_DIR` ortam değişkenlerini destekler. Bunlar canlı hesaba veya ücretli modele istek yapmaz.

## Boş yeni çalışma ve hesap başlangıcı (v6.27.4)

- **Nerede:** `Studio`, `startSession`, `newWork`, proje ve şablon açma yolları (`index.html`).
- **Ne yapar:** **Yeni çalışma**, kayıtlı bir proje açıkken de yeni kimlikli boş taslak ve sohbet başlatır. Önceki proje ve konuşma geçmişte korunur; eski proje/şablon isteğinin gecikmiş yanıtı yeni çalışmayı dolduramaz. Aynı projede yeni sohbet ayrı bir eylemdir. Ayrılma onayı iptal edilirse yeni görünüm, proje veya üretim başlamaz.
- **Açılış ve giriş:** Normal yeni pencere/açılış ile giriş sonrası boş sohbet gelir. Önceki çalışma Geçmiş'te, kayıtsız taslak ayrıca Projeler'de korunur. Aynı sekmede gerçek sayfa yenilemesi hesap kapsamlı devam işaretiyle etkin projeyi ve sohbeti sürdürür; çıkış işareti temizler. Açık proje/şablon bağlantısı, kaydetmek için yapılan misafir girişi ve hesap bağlama dönüşü kendi hedefini korur. Hesap doğrulanıp başlangıç hazırlanırken eski proje/sohbet bileşeni oluşturulmaz. Yerel arşiv saklanamazsa eski kaydın üzerine yazılmaz; yeni boş çalışma bellekte açılır ve saklama hatası bildirilir.
- **Testler:** `tools/acceptance/v6274.mjs` boş çalışma, tekrarlanan iptal, gecikmiş proje/şablon, geçmişi koruma, yeni pencere/yenileme farkı, giriş/çıkış, hesap ayrımı, açık hedefler, misafir kaydı, OAuth dönüşü ve saklama hatasını kapsar.

## Açılır kategori menüsü ve dokunma hareketleri (v6.27.3)

- **Nerede:** Çalışma alanı yan menüsü; Geçmiş ve yönetici GitHub gibi mevcut kategori başlıkları (`navList`, `histEl`, `useNavigationSwipe`). Koşullu Projelerin grubu da aynı aç/kapat davranışını kullanır. `server/ux.mjs` menü ve kategori kullanım olaylarını kabul eder.
- **Ne yapar:** Kategori başlıkları hem masaüstünde hem telefonda açılıp kapanır; mevcut `secOff` tercihi korunur. Telefonda sol üst menü düğmesinden başlayan sağa hareket menüyü açar, menü başlığından başlayan sola hareket kapatır. En az 64 px ve dikeyden 1,8 kat baskın hareket gerekir; dikey kaydırma, çoklu dokunma, seçili metin ve tarayıcının ilk 24 px kenar bölgesi hareketi tetiklemez. Tuval ve giriş alanlarına hareket dinleyicisi eklenmez. Alt çubuğun sağındaki Diğer düğmesi dokunarak açılır. Düğme, Escape ve perde üzerinden kapatma çalışır; klavye odağı açan düğmeye döner. Ctrl/Cmd+K aramayı açmadan menüyü kapatır; iki panelin odak tuzakları çakışmaz.
- **Testler:** `node tools/acceptance/v6273.mjs --logic` 17 jest sınırını tarayıcı olmadan denetler. Betiğin normal çalışması masaüstü/390 px kategori tercihini, gerçek dokunma olaylarını, gezinme/taslak yalıtımını, odak ve azaltılmış hareket davranışını sınar; çalışan Chromium gerekir. `server/ux.test.mjs` iki kullanım olayının gerçek HTTP üzerinden kabulünü ve SQLite kaydını doğrular. Yeni bağımlılık yoktur.

## Geniş tuval ve sade çalışma araçları (v6.27.2)

- **Nerede:** Stüdyo › Tasarım / Önizleme (`index.html`, `DesignScene`, `Studio`).
- **Ne yapar:** Tam ekran tuval tek sütun kullanır; mesaj kutusu alttadır. Sohbet geçmişi düğmeyle açılır ve yeni yanıt kapalıyken işaretlenir. Özellikler kapalı başlar, tuvalin boyutunu değiştirmeyen bir çekmece olarak açılır. Normal önizlemede yardımcı işlemler Araçlar altında, konsol ise Hata ve kayıtlar adıyla bulunur; hata sayısı araçlar kapalıyken de görünür. Yazılı ve sesle gönderilen kullanıcı mesajları aynı mavi/beyaz balonu kullanır. Küçük durum noktası yalnız gerçek mikrofon başlangıcı, aktif tasarım/sohbet isteği, ses hazırlama/okuma ve çalışan adım sırasında görünür; iptal edildiğinde durur. `brand/design-system/tokens.json` ve üretilen `tokens.css` mesaj renklerini tanımlar. Ortak `UiDialog` kabuğu opak yüzey sağlar; kendi arka planı olmayan Model performansı gibi içerikler artık arka sayfayı göstermez. `CcPop`, komut/ekleme menüleri, proje/geçmiş menüleri ve cam panel içerikleri opak tema yüzeylerini kullanır; perde karartması ayrı tutulur.
- **Testler:** `tools/acceptance/v6272.mjs` yerleşim, araç çekmeceleri, sohbet ve hata kayıtlarının kullanılabilirliğini; `tools/acceptance/v6271.mjs` seçim, kayıt ve iptal korumalarını denetler.

## Tasarım seçimi ve çalışma kaydı (v6.27.1)

- **Nerede:** Stüdyo › Tasarım; `DesignScene`, `focusSend`, `studioSceneKey` (`index.html`).
- **Ne yapar:** Seçili öğe ve taslaktaki güncel özellikleri sohbet asistanına aktarır. İlk bulut kaydı proje kimliği atadığında açık tasarımı korur. Kaydedilmemiş değişikliklerde sohbet, proje ve bölüm geçişini kullanıcının kararına bırakır; otomatik sürüm yenilemesini kayda kadar erteler.
- **Testler:** `server/design-selection.test.mjs` gerçek HTTP uç noktası ve sağlayıcı protokolünü; `tools/acceptance/v6271.mjs` seçim bağlamı, gecikmiş kayıt/yanıt, gezinme ve kayıt sonrası yeniden açmayı denetler. Genel Stüdyo akışı `tools/acceptance/v6250.mjs`, yeni yerleşim `tools/acceptance/v6270.mjs` ile sınanır.

## Temiz çalışma alanı (v6.28.1)

- **Nerede:** Sohbet/Stüdyo, Önizleme, Tasarım ve Kod; ortak araç sayfaları.
- **Ne yapar:** Gece mavisi kabuk, sabit kenar ışığı ve kompakt cam paneller. Tek satır üst araçları; çizgisiz ana yüzeyler. Çıktı sohbeti kendiliğinden bölmez; Önizleme/Tasarım/Kod kısayolları açık seçimle çalışır. Tasarım ayrı geniş tuvalde açılır, gerektiğinde solda geçmiş ve tek mesaj kutusu birlikte görünür. Dar ekranlarda ikincil tasarım araçları menüden erişilir. Mevcut Sistem/Açık/Koyu tercihi korunur; yeni başlangıç Koyu'dur.
- **Testler:** `node --test tools/acceptance/v6278-appearance.test.mjs`; `node tools/acceptance/v6279.mjs --logic`; `node tools/acceptance/v6280.mjs --logic`. Tarayıcı kabulü `validation/screens/v6281/README.md` içinde kaydedilir.

## Açılır pencerelerde okunabilirlik (v6.26.4)

- **Nerede:** Stüdyo › model seçici › Model performansı ve ortak pencere/menü yüzeyleri (`index.html`, `UiDialog`, `CcPop`).
- **Ne yapar:** Pencerenin kendi yüzeyini opak koyu tema rengiyle kaplar; arka sayfadaki yazılar pencere içeriğine karışmaz. Ekleme, komut, proje ve geçmiş menüleri de opak yüzey kullanır. Dış karartma perdesi korunur.
- **Testler:** `tools/acceptance/v6264.mjs` masaüstü ve 390 px telefonda model menüsü/penceresinin opaklığı, metin kontrastı, native modal katmanı, odak, Escape ile kapanma ve arka plan karartmasını sınar; yerel test verileri kullanır. Uygulama düzeltmesi yalnız CSS ve sürüm notlarını değiştirir.

## Müşteri portföyü ve yapay zekâ harcaması (v6.19)

- **Nerede:** Yönetim › Müşteri portföyü (`#portfoy`, `AdminPortfolio` / `PfCustomer`). Sunucu modülü `server/portfolio.mjs`.
- **Ne yapar:** Müşteri (şirket, yetkili), bağlı uygulamalar (filo projeleri, `fleet_agents.customer_id`), sözleşmeler (yıllık/aylık/tek seferlik, kuruş, dönem, kalan gün, yenileme), tahsilat kaydı (muhasebe kaydı; silinmez, iptal edilir), Gitmapp hesabı (kredi bakiyesi, bu ay harcanan, kredi ödemeleri yalnız okunur), yapay zekâ harcaması: uygulamanın sinyalindeki asistan kullanımı (`fleet_ai_usage`, gün + model) ve Kod Ajanı geliştirmeleri (`agent_runs` model/token/kredi + `cost_events.ref` dolar maliyeti); USD fiyatı `cost_rates`'ten, TL'ye güncel kurla. Toplamlar: yıllık tekrarlayan gelir, 30 günde yenilenecek, açık alacak, bu ay tahsilat, bu ay yapay zekâ. Core agent `contract_renewal` kuralı bitişine 30 gün kalan sözleşmeyi bulgu yapar. Geliştirme izleme ekranında o geliştirmenin modeli, tokenı, kredisi, maliyeti ve ajanın önerileri görünür.
- **Testler:** `node --test server/portfolio.test.mjs server/dev-session.test.mjs`, `node tools/acceptance/v6190.mjs`.

## Uygulama, canlı sayfa ve geliştirme izleme (v6.18)

- **Nerede:** Ajan filosu › ajan › Uygulama sekmesi (`FleetLive`) ve Geliştirme sekmesinde bir geliştirmeye dokununca açılan izleme ekranı (`FleetSession`).
- **Ne yapar:** Uygulama sinyalindeki `app` (ad, canlı adres, asistan, teknoloji, sürüm, özellikler) kimlik kartında görünür; canlı adres merkezde düzenlenebilir (yalnız https). Canlı sayfa masaüstü/telefon genişliğinde çerçevede açılır. İzleme ekranı aşamaları (İstek → Yayında), adımları canlı akışla ve “Tekrar oynat” ile gösterir; üzerinde çalışılan sayfa yanında açılır. Merkez ajanı durdurur, sorusunu yanıtlar, yönlendirir (`/api/admin/fleet/agents/:id/sessions/:sid/message`, aynı taslakta devam) ve not bırakır. Notlar (`agent_session_notes`, uygulamadan `/api/fleet/dev/sessions/:id/note`) ajanın sonraki adımına bağlam olur ve Olaylar'a yazılır. Yayın yine yalnız uygulamadaki istek + yetki/onay yoluyla.
- **Testler:** `node --test server/dev-session.test.mjs`, `node tools/acceptance/v6180.mjs`.

## Kullanım kılavuzu

[Kullanım kılavuzu](kilavuz/index.html) bütün müşteri ve yönetici sayfalarının işlem adımlarını ve teknik bilgilerini içerir. Akademi tüm konulara, çalışma alanındaki Sayfa kılavuzu açık bölümün başlığına gider. Yeni rota eklerken aynı kimlikle bir makale ve içindekiler bağlantısı ekleyin. Kabul testi için `node tools/acceptance/v6192.mjs` çalıştırın.

## Proje yetkileri (v6.16)

- **Nerede:** Ajan filosu › ajan › Yetkiler sekmesi; filo kartında “N istek kararını bekliyor”. Sunucu modülü `server/fleet-perms.mjs`, kurallar `docs/YETKI_CERCEVESI.md`.
- **Ne yapar:** Filodaki her uygulama/site bir projedir; ajanın her işi (sinyal, ekran görüntüsü, merkez komutu, geliştirme isteği, iş akışı, kod/veritabanı/hassas yayın) adı konmuş bir yetki ister. Kipler: kapalı, merkez onayıyla (istek merkezde karara düşer, onaylanınca merkez yürütür), açık; süre (1/7/30 gün) ve günlük sınır. Hazır profiller: Yalnız izleme (yeni proje), Geliştirici (geliştirme açılınca), Güvenilir yönetici. Ajan `GET /api/fleet/permissions` ile yetkilerini okur, `POST /api/fleet/permissions/request` ile ister. Her yetki olayı merkezde kayda geçer.
- **Testler:** `node --test server/dev-session.test.mjs`, `node tools/acceptance/v6160.mjs`.

## Geliştirme modu (v6.15)

- **Nerede:** Ajan filosu › ajan › Geliştirme sekmesi (depo seçimi ve oturumlar). Uygulama içi ekran (ör. EczaB2B › Oti Yönetim › Geliştirme) uygulamanın kendisinde yapılır; plan `docs/GELISTIRME_MODU.md`.
- **Ne yapar:** Kod Ajanı oturumu (`server/code-agent.mjs` `sessions`): bir oturum tek dal ve tek PR'dır; her mesaj aynı dalda yeni bir çalıştırmadır (Claude Code gibi konuşarak ilerler). Ajan oturumda kendisi birleştirmez; `publish` yalnız testler yeşilken ve veritabanı/hassas dosya uyarıları onaylanmışsa birleştirir ve yayını izler; `close` PR'ı kapatır. Uçlar proje anahtarıyla (`x-gitmapp-agent-key`, `/api/agent/sessions/*`) ya da filo anahtarıyla (`/api/fleet/dev/*`, ajana proje bağlıysa) kullanılır.
- **Testler:** `node --test server/dev-session.test.mjs`, `node tools/acceptance/v6150.mjs`.

## Ajan filosu (v6.14)

- **Nerede:** Yönetim › Ajan filosu (`#filo`, `AdminFleet` / `FleetDetail`). Sunucu modülü `server/fleet.mjs`.
- **Ne yapar:** Core agent'ın kurulu olduğu sunucuları tek merkezden izler ve yönetir. Merkez ajanı kaydeder ve tek seferlik bağlantı kodu verir (anahtar yalnız sha256 özetiyle saklanır). Ajan sunucusu kodu “Bu sunucuyu merkeze bağla” alanına yapıştırır (ya da `FLEET_HUB` + `FLEET_TOKEN`); kod sunucuda şifreli saklanır. Ajan her `FLEET_MS` (varsayılan 2 dk) `POST /api/fleet/report` ile sürüm, sunucu adı, çalışma süresi, ayarlar, kurallar, açık bulgular, yeni Core agent olayları ve ekran görüntülerini (en çok 700 KB, PNG/JPEG/WebP) gönderir. Merkez, yöneticinin komutlarını (yalnız `FLEET_OPS`: tarama, otomatik aç/kapat, kural sustur/otomatik, bulgu kararı) yanıtla iletir; ajan bunları kendi kurallarıyla uygular, sonucunu sonraki sinyalde bildirir ve kendi kaydına “merkezden” diye yazar. Bağlantılı işe (havale, sipariş, yayın) “Uygula” merkezden yapılamaz. Giden metinlerde e-posta adresleri maskelenir. Merkezin kendi Core agent'ı filoda “Bu sunucu” olarak görünür; sinyal kesilen ajan Core agent'ta `fleet_offline` bulgusu açar. `node tools/ui-audit.mjs` sorunlu ekranların görüntülerini `POST /api/admin/fleet/shots` ile filoya ekler.
- **Testler:** `node --test server/fleet.test.mjs`, `node tools/acceptance/v6140.mjs` (iki gerçek sunucu: merkez + ajan).

## Core agent: neye bakıyor (v6.13)

- **Nerede:** Yönetim merkezi › Core agent › “Neye bakıyor” sekmesi; bulgu kartında “Neden görüyorum?”.
- **Ne yapar:** her kural alanını, neye baktığını, kaynağını, son kontrol zamanını ve durumunu gösterir; bulgularda etkilenen kayıtlar ve açılma süresi görünür.
- **Testler:** `node --test server/core-agent.test.mjs`, `node tools/acceptance/v6170.mjs`.

## Arka plan görevleri (v6.9)

- **Nerede:** Sol menüde ve telefonda üst çubukta “N görev çalışıyor” yazısı (`TasksChip`), Stüdyo ⋯ › Arka plan görevleri, ⌘K › Arka plan görevleri. Panel: `TasksSheet` (Çalışıyor / Tamamlananlar, canlı süre, Durdur).
- **Ne yapar:** `GET /api/me/tasks` (`server/tasks.mjs`) kullanıcının son 24 saatteki Stüdyo işlerini (`ai_jobs`, etiketiyle) ve yöneticide Kod Ajanı çalıştırmalarını (`agent_runs`) tek listede verir. Bellekte olmayan "running" kayıtları "Yarıda kaldı" olur; durdurma mevcut iptal uçlarıyla (`/api/ai/jobs/:id/cancel`, `/api/agent/runs/:id/cancel`) sunucuda kalıcıdır. İstemci çalışan varken 4 sn, yokken 30 sn'de bir yoklar; iş bitince bildirir.
- **Testler:** `node --test server/tasks.test.mjs`, `node tools/acceptance/v691.mjs`.

## Mobil ve tablet denetimi (v6.9)

- `node tools/ui-audit.mjs` artık `UI_AUDIT_DEVICES` (varsayılan `d,ipad,ipadp,m,s`) cihazlarında çalışır; kesik (`clipped`), örtülen (`covered`) ve kısaltılmış (`truncated`) öğeleri ölçer, Core agent'a bulgu olarak gönderebilir. Kabul testi: `node tools/acceptance/v690.mjs`.

## Sohbet içinde tasarım (v6.25.2)

- **Nerede:** Stüdyo → tamamlanan son çıktı. Kartı büyüt veya **Tasarım**’ı seç. **Önizle** ile uygulamayı sohbet içinde etkileşimli kullan.
- **Ne yapar:** Çıktıya odaklanınca aynı konuşma ve alttaki yazı/mikrofon alanı açık kalır. Bir öğeye dokunup özelliklerini değiştir veya **Sohbette sor** ile tasarımı değiştirmeden konuş. **Araçlar** panelinde sayfa sonuna bölüm ve yerel PNG/JPEG/WebP eklenebilir. “Bölüm ekle: Başlık | Metin”, “Görsel ekle: Açıklama” ve “Beceri ekle: Ad | Talimat” istekleri doğrulama için ilgili formu hazırlar. Beceri kaydı ayrı, açık bir hesap işlemidir.
- **Kaydetme:** **Küçült** açık taslağı korur; **Sahneyi kapat** değişiklik varsa vazgeçme onayı ister. **Taslağa kaydet** son çıktı kartını günceller, yayın yapmaz. Bir arada açık menü/tuval/sohbet masaüstünde yan yana, dar ekranda tuval ve sohbet üst üste görünür.
- **Testler:** `node tools/acceptance/v6250.mjs` (Chromium; masaüstü, iPad ve telefon ölçüleri). Sağlayıcı istekleri ve mikrofon izin sonucu test verisidir.

## Stüdyo üst çubuğu (v6.8)

- **Yapı (`.ws-head`):** solda proje işareti (`ProjectMark`: simge seçilmemişse adın baş harfi nötr zeminde), ad (`.wh-title`) ve kayıt durumu (`.wh-save`, dokununca kaydeder); sağda Dallar, ⋯ ve Yayınla. Sol menü açıkken menü düğmesi görünmez. Dar ekranda (kapsayıcı sorgusu) Dallar ve Yayınla yazısı gizlenir, tek satır kalır.
- **Kaldırılan:** renkli "Uygulama · şablon · eklenti" düğmesi (`projMagic`). Proje ayarları (şablon, eklentiler) ⋯ › Proje ayarları ile açılır; Dallar ve Şimdi kaydet de bu menüde. Tam ekran, yeni sekme ve cihaz seçimi yalnız önizleme araç çubuğunda.
- Testler: `node tools/acceptance/v680.mjs` (v591 ve v592 yeni düzene uyarlandı).

## Stüdyo önizlemesi (v6.7)

- **Üretim sırasında:** `LiveBuild` önceki sürümü asıl önizlemeyle aynı yoldan (`preview()`: tema, görsel, betik) çizer. Akan kod yalnız `ghostReady()` stili hazır tam bir sayfa dediğinde "Canlı taslak" olur; yama parçaları ve stilsiz ara HTML gösterilmez.
- **Araç çubuğu (`.pv-bar`):** Telefon / Tablet / Masaüstü, yakınlaştırma (%50–%200, ⌘/Ctrl +, −, 0; uygulamayı yeniden yüklemez), tam ekran; Araçlar altında yakınlaştırma, yenile, Hata ve kayıtlar, yeni sekme ve HTML indir. Kullanım `preview_tool` olayıyla Kullanım ve UX raporuna (`tools`) yazılır.
- **Konsol:** önizlemeye yalnız görüntülemede eklenen `CONSOLE_SCRIPT` `console.*`, hata ve yakalanmamış söz kayıtlarını iletir; her yüklemede sıfırlanır; "Hataları düzelt" isteği hazırlar. Kaydedilen koda girmez.
- Testler: `node tools/acceptance/v670.mjs`, `node --test server/ux.test.mjs`.

## Gitmapp Anayasası, tasarım tercihleri ve kural kapısı

- **Anayasa:** [CLAUDE.md](CLAUDE.md) amaç, güvenlik, yetki, veri, erişilebilirlik ve teslim koşullarını korur. Renk, düğme biçimi, ikon zemini, kart veya çerçeve zorunlu anayasa kuralı değildir. Ayrıntılar: [server/CLAUDE.md](server/CLAUDE.md), [brand/design-system/CLAUDE.md](brand/design-system/CLAUDE.md). Claude Code ve Kod Ajanı bu dosyaları her görevde okur (her biri 5.000 karakter sınırında).
- **Tasarımda öncelik:** güncel açık kullanıcı isteği → kapsamlı proje tercihi → seçilen şablon → varsayılan görünüm. Bu sıra yalnız görseldir; güvenlik/yetki/yayın kapılarını değiştirmez. Geçmiş tasarım kararları ve eski ajan dersleri yeni isteği engellemez. Kabuk stili üretilen uygulamaya, web sitesine veya oyuna taşınmaz.
- **Kalıcı kayıt:** bir görünümü uygulamak onu otomatik anayasaya yazmaz. Kullanıcı açıkça kalıcı kayıt istediğinde adı, kapsamı, kaynak isteği ve tarihiyle düzenlenebilir bir tercih kaydedilir. [Tasarım tercihleri ve geçmişi](docs/TASARIM-KARARLARI.md) bunun biçimini açıklar; eski sürüm kararları bağlam olarak korunur. Belirli bir proje veya bileşenin tercihi bütün projelere genişletilmez.
- **Değerlendirme kapısı:** amaç ve korunan koşullar denetlenir. Sıradan görsel değişiklik anayasa değişikliği gerektirmez; gerçek bir kural güncelleniyorsa gerekçesi aynı PR'da yazılır. PR açıklamasında `## Kural değerlendirmesi` bölümü olur (şablon: `.github/pull_request_template.md`).
- **Kural kapısı:** `node tools/rules-check.mjs [taban] [hedef]` — sürüm/sürüm notu, sır, dış paket, sabitlenmemiş CDN, DROP TABLE, testsiz yeni modül ve adsız simgeli düğme hatadır; adsız alan, iş akışı değişikliği ve eksik değerlendirme uyarıdır. Ortak renk tokenı önerisi yalnız bilgidir; renk, düğme biçimi veya çerçeve seçimini engellemez. CI'da (`Testler`) her PR ve push'ta çalışır. Testler: `node --test server/rules-check.test.mjs`.
- **Uygulamada:** Yönetim merkezi › Core agent › **İlkeler** (`GET /api/admin/core/ilkeler`).

## Tasarım dosyalarının önbelleği (v6.39.3)

- **Nerede:** `index.html` içindeki CSS ve `skills/business.js` adresleri; `catalog/reference-controls.css`, `catalog/workspace-focus.css`.
- **Ne yapar:** Değişen tasarım dosyalarının `?v=` adresini yeniler; eski tarayıcı önbelleğinin yeni görünümü ezmesini önler. Tasarım araçlarındaki eski zemin ve gölge kuralları açık bileşen varyantlarını dışlar. Sonraki stil değişikliklerinde ilgili dosyanın adres sürümü de güncellenmelidir.
- **Testler:** `tools/acceptance/v6392-design-flexibility.py`, açık/koyu görünümde panel ve sahne kapatma kontrollerini sınar; canlı tarayıcıda çerçeve geçişi ve tercih kalıcılığı ayrıca doğrulanır.

## Kişisel tasarım talimatları ve görünüm tercihi (v6.39.2)

- **Nerede:** Stüdyo tasarım alanında **Tasarım talimatlarım**; sunucu modülü `server/design-skills.mjs`, `GET/POST /api/design-skills` ve `PUT/DELETE /api/design-skills/:name`.
- **Ne yapar:** kullanıcı kendi adlandırılmış talimatını açıkça kaydeder, düzenler veya kaldırır. Talimat yalnız seçildiğinde üretim isteğine katılır; yeni isteğin önüne geçmez ve anayasayı değiştirmez. Kişisel kayıtlar hesaba aittir; başka kullanıcının kaydı ve sistem talimatları bu uçlarla değiştirilemez. Mevcut `design_skills` tablosu korunur. Katalogdaki **Görünümü kaydet** bu cihazdaki galeri sunumunu ve kabuk ikon görünümünü saklar; üretilen proje tasarımı ve hesap talimatından ayrıdır.
- **Testler:** `node --test server/design-skills.test.mjs server/rules-check.test.mjs`; kişisel kayıt oluşturma/düzenleme/kaldırma, giriş ve sahiplik denetimi, görsel tercihlerin kural kapısını engellememesi.

## Ortak tasarım önceliği (v6.39.2)

- **Nerede:** `server/design-policy.mjs`; üretim ve düzenleme istemleri, Kod Ajanı ve seçili öğe tasarım düzenlemesi.
- **Ne yapar:** güncel tasarım isteğinin önceki tema, şablon ve görsel dersleri değiştirebilmesini aynı talimatla açıklar. Mevcut değişkenler yalnız istek dışında kalan alanlarda korunur; köşe değeri `0` da geçerlidir. Öğeye uygulanacak değerler izin listesiyle süzülür; çerçeve, saydam yüzey ve gölge seçenekleri erişilebilirlik ve komut/URL sınırlarını kaldırmaz.
- **Testler:** `node --test server/design-policy.test.mjs server/design-selection.test.mjs`; öncelik sırası, oyun kapsamı, sıfır köşe değeri, izinli stil değerleri ve seçili öğe sınırları.

## Özgünlük denetimi ve DESIGN.md (v9.44.2)

- **Nerede:** `server/design-originality.mjs` (kural ve denetim), `DESIGN.md` (kabuğun varsayılan görünüm özeti), Stüdyo üretiminin doğrulama adımı (`server/server.mjs`), Kod Ajanı istemi (`server/code-agent.mjs`).
- **Ne yapar:** üretim ve Kod Ajanı istemlerine `DESIGN_POLICY` içinden kısa bir Özgünlük kuralı ekler. Üretim bittiğinde hazır mor-pembe gradyan, emoji ikon, her yüzeyde cam efekti, varsayılan Tailwind paleti, yer tutucu metin ve kalıp başlık izlerini tarar; sonucu iş akışında "Özgünlük denetimi" adımı ve `supervisor.originality` alanı olarak gösterir. Bulgular uyarıdır; kullanıcı bir kalıbı açıkça isterse o kalıp denetlenmez. `DESIGN.md` stil kilidi değildir; kaynak değerler `spectrum/tokens.css` içindedir.
- **Testler:** `node --test server/design-originality.test.mjs server/design-policy.test.mjs`; temiz sayfa, altı iz, kullanıcının istediği kalıbın atlanması, betik içi metnin sayılmaması.

## 5 Katmanlı AI Üretim Koşum Takımı (v9.50.11)

- **Nerede:** `server/production-harness.mjs`, mimari belge `docs/AI-URETIM-MIMARISI.md`, Stüdyo doğrulama adımı ve `/api/studio/harness/*` uç noktaları (`server/server.mjs`), istem kuralları (`server/prompts.mjs` `KIND_RULES.assistant`), denetmen (`server/antigravity-agent.mjs`), arayüz kartı (`spectrum/antigravity-workbench.js`, `SupervisorScorecard`) ve dağıtım paketi (`server/studio-delivery.mjs`).
- **Ne yapar:** Web (`site`), Uygulama (`app`), Oyun (`game`) ve Asistan (`assistant`) için hazır şartname (`DOMAIN_SPECS`) ve `AGENTS.md` üretir (`buildProjectAgentsMd`). Sır/API anahtarı sızıntısını, çok kullanıcılı `GitmappAuth` uygulamalarında `privateCollection`/`ownerOnly` satır izolasyonunu, kart/CVV ve `eval` sink'lerini, alana özel temel işlevleri ve 3-deneme / tekrar eden hata / skor gerilemesi ölüm döngüsünü (`assessDoomLoop`) denetler. Üretim sonunda 6 kapılı özeti (`build_syntax`, `domain_functional`, `security_isolation`, `originality_ux`, `doom_loop_guard`, `human_runtime_gate`) `harness` ve `supervisor.harness` alanlarında döndürür; `SupervisorScorecard` 6 kapıyı ve `AGENTS.md` / `SPEC.md` indirme düğmelerini gösterir. Dağıtım paketleri `AGENTS.md`, `SPEC.md` ve `smoke.mjs` içinde sır/satır izolasyonu kontrolleri taşır. Canlı tarayıcı/2-hesap/playtest/eval kapısı daima dürüstçe `not_run` kalır.
- **Uç noktalar:** `GET /api/studio/harness/templates` (açık), `POST /api/studio/harness/evaluate` ve `POST /api/studio/harness/agents-md` (giriş gerekli).
- **Testler:** `node --test server/production-harness.test.mjs server/studio-delivery.test.mjs` (4 alan şablonu, `AGENTS.md`, sır/RLS/sink denetimi, doom-loop kırıcı, 6 kapı çıktısı, uç nokta yetkisi ve dağıtım paketi duman testi).

## Asistan Eval Koşucusu ve Kritik Aksiyon Onay Kapısı (v9.50.12)

- **Nerede:** `server/assistant-eval.mjs`, rota kaydı `server/server.mjs` (`/api/studio/assistant-eval/*`), arayüz paneli `spectrum/antigravity-workbench.js` (`SupervisorScorecard`), mimari belge `docs/AI-URETIM-MIMARISI.md`.
- **Ne yapar:** Müşteri destek, bilgi bankası (RAG) ve randevu/işlem asistanları için 3 hazır altın soru-cevap paketi (`EVAL_TEMPLATES`) sunar. Yanıtlarda Türkçe `mustInclude`/`mustNotInclude`, kapsam dışı ret (`expectRefusal`) ve onay sormadan icra iddiasını (`unauthorizedAction`) denetler; KPI hedefi `%90+` doğruluk ve `0` yetkisiz aksiyondur. `classifyActionRisk` aksiyonları `safe_read`, `requires_approval` ve `forbidden` olarak ayırır. Önceki koşuya göre `drift` hesaplar; `assistant_eval_suites` ve `assistant_eval_runs` tablolarında kullanıcı bazında izole saklar. Canlı (`mode: "live"`) koşuda en fazla 10 vaka çalıştırır ve standart kullanıcının kredisinden `credit_log` kaydıyla düşer. `SupervisorScorecard` içinde şablon indirme ve aksiyon risk denetimi sunar.
- **Uç noktalar:** `GET /api/studio/assistant-eval/templates` (açık); `GET/POST /api/studio/assistant-eval/suites`, `POST /api/studio/assistant-eval/run`, `GET /api/studio/assistant-eval/runs`, `POST /api/studio/assistant-eval/guard-check` (giriş gerekli).
- **Testler:** `node --test server/assistant-eval.test.mjs server/studio-eval-playtest-ui.test.mjs` (şablonlar, risk sınıflandırma, ret/onay değerlendirmesi, KPI ve drift hesabı, 401/404 kullanıcı izolasyonu, canlı kredi düşümü ve arayüz paneli render testi).

## Oyun Hattı, Playtest Koşucusu ve Motor MCP Reçeteleri (v9.50.13)

- **Nerede:** `server/game-playtest.mjs`, rota ve üretim bağlantısı `server/server.mjs` (`/api/studio/game-harness/*` + oyun üretiminde otomatik `playtest` denetimi), teslim paketi `PLAYTEST.md` (`server/studio-delivery.mjs`), arayüz paneli `spectrum/antigravity-workbench.js` (`SupervisorScorecard`), mimari belge `docs/AI-URETIM-MIMARISI.md`.
- **Ne yapar:** 4 oyun arketipi (`arcade_2d`, `platformer_2d`, `three_3d`, `turn_strategy`) için 1 sayfalık GDD şablonları, gri-kutu ve playtest kontrol listeleri ile Playwright duman testi şablonu sunar. `auditGamePlaytestReadiness` 7 oyun-özel statik kontrolü (delta-time, çift kontrol, başlat/duraklat/yeniden başla ve `visibilitychange`, `localStorage` en yüksek skor, ses kapatma düğmesi, saf oyun kapsamı, 3B/WebGL yedeği ve eski `THREE.Clock` uyarısı) çalıştırır. `MCP_ENGINE_RECIPES` Godot, Unity, Unreal ve Blender için anahtarsız `.mcp.json` reçeteleri ve güvenli iş akışı kuralları üretir. İstenirse `game_playtest_runs` tablosunda kullanıcıya izole saklanır; oyun teslim paketleri `PLAYTEST.md` içerir. `SupervisorScorecard` içinde playtest puanı, kontrol listesi, `PLAYTEST.md` ve motor `.mcp.json` indirme düğmeleri görünür.
- **Uç noktalar:** `GET /api/studio/game-harness/catalog` (açık); `POST /api/studio/game-harness/audit`, `GET /api/studio/game-harness/runs`, `POST /api/studio/game-harness/mcp-config` (giriş gerekli).
- **Testler:** `node --test server/game-playtest.test.mjs server/studio-delivery.test.mjs server/studio-eval-playtest-ui.test.mjs` (arketip/MCP reçeteleri, 7 playtest kontrolü, Playwright snippet, 401/400 yetki/doğrulama, kullanıcı izolasyonu, `PLAYTEST.md` teslim ve arayüz render testi).

## Oti Akışı: otomatik sağ panel, Sıradaki işler ve kutlama (v9.36.0)

- **Nerede:** `spectrum/oti-flow.js`, `spectrum/oti-flow.css`; sohbet bağlantısı `spectrum/seven-pages.js` (prompt altı ve yanıt sonu), sağ panel düzeltmeleri `spectrum/right-web-panel.js/.css`, `spectrum/touch-gestures.css`, `spectrum/studio-v3.css`.
- **Ne yapar:** Sohbet yanıtında tam HTML belgesi, SVG veya görsel bağlantısı bulunursa çıktıyı `gm:preview-artifact` ile sağ panele verir ve paneli Önizleme'de açar. Stüdyo (`gm:studio-run`) ve Kod Ajanı işleri başlarken geniş ekranda Akış'ı, bitince Önizleme'yi gösterir; panel kullanıcı tarafından başka sekmede açıldıysa değiştirmez. Tercih `localStorage` `gm.oti.autoPanel` ("0" kapalı). Yeni sohbette prompt altında en fazla dört "Sıradaki iş" gösterir: başarısız Actions, önizleme sorunları, bekleyen onay, açık PR, PR'sız dal, kişisel asistan onayları ve geliştirmesi; veri mevcut `/api/me/github/*` ve `/api/dot-factory/state` uçlarından okunur, yeni sunucu ucu yoktur. Dokunuş öneriyi prompt alanına yazar, göndermez. Başarı anında `oti-celebrate` rozeti; `prefers-reduced-motion` açıkken konfeti yok. Olaylar `gm:track` `oti_flow` ile izlenir.
- **Testler:** `node --test server/oti-flow.test.mjs` (görsel çıktı algılama, öncelik sırası, asistan önerileri); `tools/acceptance/v9340-oti-flow.mjs` (390/360/1440 px, ekranlar `validation/screens/v9340`).

## Kod Ajanı + Full Connect (v6.4)

- **Nerede:** Yönetim › GitHub › Kod Ajanı (`#kod-ajani`, yalnız yönetici). Sunucu: `server/code-agent.mjs`.
- **Akış (Claude Code düzeni):** görev → `list/read/grep` → gerekirse `ask` (en fazla 3 çoktan seçmeli soru; çalıştırma "Yanıt bekliyor" olur) → `edit/write` (bellekte hazırlanır) → `finish` ile tek commit + dal (`gitmapp-agent/…`) + PR → deponun test kontrolü (`test_check`, ör. `verify`) beklenir → test hatasında günlük modele verilir ve onarım PR'ı açılır (en fazla 2) → proje `auto_deploy` ise squash birleştirme ve `deploy_workflow` izlenir; yayın düşerse yine onarım.
- **Model protokolü:** her adım tek JSON `{"say","action":{"type",…}}`; sağlayıcıdan bağımsızdır (araç çağrısı desteği gerekmez). Model Gitmapp yönlendirmesiyle seçilir (`AGENT_MODEL` ile sabitlenebilir), kredi `agent` olarak düşer.
- **Güvenlik:** `.github/workflows`, `.env`, anahtar ve kilit dosyalarına yazılamaz; yol `..`/mutlak olamaz. Sunucu/DB erişimi yalnız projede izinli iş akışlarıyla (`run_workflow`) yapılır; gizli anahtarlar GitHub Secrets'ta kalır. `run_script` Python (`-I -S`) ya da Node (`--permission`) ile geçici klasörde, boş ortamda, 20 sn sınırla çalışır.
- **Öğrenme:** `agent_lessons` — doğrulanmış CI/yayın hatalarından teknik dersler ve kullanıcının açıkça kaydettiği notlar; tekrarlar ayıklanır, son 25 ders her görevin sistem istemine bağlam olarak eklenir. Modelin `finish.lessons` alanı otomatik kaydedilmez. Eski bir görsel ders güncel kullanıcı tasarım isteğini geçersiz kılamaz; tek görevlik stil isteği kendiliğinden kalıcı derse dönüşmez. Panelden silinebilir, `POST /api/agent/projects/:id/lessons` ile elle eklenebilir.
- **Oti bağlantısı:** `POST /api/agent/projects/:id/key` tek seferlik `gma_…` anahtarı verir; dış sistem `x-gitmapp-agent-key` başlığıyla yalnız o projeye `POST /api/agent/runs` gönderir ve kendi çalıştırmasını `GET /api/agent/runs/:id` ile izler.
- **Uç noktalar:** `GET/POST /api/agent/projects`, `PATCH/DELETE /api/agent/projects/:id`, `GET /api/agent/projects/:id/connect`, `GET /api/agent/projects/:id/lessons`, `DELETE /api/agent/lessons/:id`, `GET/POST /api/agent/runs`, `GET /api/agent/runs/:id?after=n`, `POST /api/agent/runs/:id/answer`, `POST /api/agent/runs/:id/cancel`.
- **Gitmapp araç kapsülü (v6.9):** Nerede: `GitmappDock`, `dockSet`, `useFindBar` (index.html), Stüdyo ve Kod Ajanı'nda `document.body`'ye portal ile açılır. Ne yapar: cam, kayan göstergeli, sürüklenebilir kapsül — Kullanım (`/api/me/usage`: kredi, bugün/7/30 gün, kaç gün yeter), Etkinlik (sayfanın `dockSet` ile verdiği çıktılar + `/api/ai/jobs`), “⋯” (sayfa işleri + Yeni oturum, Oturumda bul [CSS Custom Highlight], Bağlantıyı kopyala, Güncellemeler). ⌘1/⌘2/⌘F, Esc; köşe `gms_dockCorner`, açık panel `?panel=`. Olay: `dock_move`. Testler: `tools/acceptance/v620.mjs` (ekranlar `validation/screens/v620`).
- **Kreatör › Kurgu (v6.10):** Nerede: `CrKurgu`, `crDraw`, `CR_KURGU` (index.html); sunucu `POST /api/media/blob` (stüdyonun ürettiği medyayı aynı kökenden verir) ve `POST /api/ai/tts`. Ne yapar: senaryodan sahne sahne kurgu; böl, birleştir, sırala, çoğalt, sil; sahne ya da toplu seslendirme; altyazı ve müzik; tuval + MediaRecorder ile tarayıcıda tek videoda birleştirip MP4/WebM indirme. Olaylar: `kurgu_kur`, `kurgu_bol`, `kurgu_birlestir`, `kurgu_ses`, `kurgu_disa`. Testler: `server/creator.test.mjs`, `tools/acceptance/v6100.mjs` (ekranlar `validation/screens/v6100`).
- Testler: `node --test server/code-agent.test.mjs`; tarayıcıda `node tools/acceptance/v620.mjs` (sahte GitHub `TEST_GH_API`, sahte yapay zekâ; internetsiz ortamda `GMS_CDN_DIR`).
## Dot sesli çalışma asistanı, Mail Kutusu ve Sahne (v6.95.0)

- **Nerede.** Yönetici hesabıyla Dot görüşmesindeki **Canlı ses ve hatırlatmalar** düğmesi, Kod Ajanı/Stüdyo/Git8’deki **Dot ile konuş** düğmesi ve Dot içindeki **Sahne / Mail / Notlar / Sunum** düğmeleri. Arayüz `spectrum/dot.js`, `spectrum/dot.css`, `spectrum/dot-stage.js` ve `spectrum/dot-stage.css`; sunucu `server/dot.mjs`, `server/dot-workspace.mjs`, `server/dot-mail.mjs` ve Web Push `server/dot-push.mjs`.
- **Ne yapar.** Sesi OpenAI Realtime’a WebRTC ile bağlar ve yazılı sohbeti aynı proje veya Stüdyo oturumunda saklar. **Dot Mail (`server/dot-mail.mjs`)** Gmail OAuth2 REST API veya bağımlılıksız `node:tls` IMAP/SMTP (Hostinger/kurumsal hesaplar ve kayıtlı `user_mail_configs` aktarımı) ile gelen e-postaları şifreli saklar; Özet, Acil ve Önemli bölümlerine ayırır; özetler, yanıt taslağı hazırlar ve kullanıcı onayıyla gönderir. **Dot Çalışma Alanı ve Sahne (`server/dot-workspace.mjs`, `spectrum/dot-stage.js`)** canlı uygulama envanterini (belge, ekran, web sayfası, PR, istatistik, bağlantı/connector, beceri, şablon, sunum), kullanıcı notlarını, interaktif slayt sunumlarını ve SSE üzerinden gelen 3B süzülen bildirimleri (`Space`/`Esc` ile kapanır; ses açıksa Dot algılayıp ne yapılacağını sorar) yönetir.
- **Kurulum.** Ses için Dot sırasıyla Yönetim → Yapay Zekâ’daki veya sunucudaki mevcut `OPENAI_API_KEY` değerini, ana sağlayıcı doğrudan OpenAI ise mevcut ana sağlayıcı anahtarını ve Hesabım → API anahtarlarım’daki kendi OpenAI anahtarını kullanır. Gmail OAuth için `GOOGLE_CLIENT_ID` ve `GOOGLE_CLIENT_SECRET` (callback: `/api/dot/mail/gmail/callback`) kullanılır; kurumsal posta için IMAP/SMTP bilgileri doğrudan Dot Mail Kutusu’ndan veya mevcut Sunucu Mail ayarından bağlanır. İsteğe bağlı `DOT_REALTIME_MODEL` ve `DOT_TEXT_MODEL` model seçer.
- **Testler.** `node --test server/dot*.test.mjs` (`server/dot.test.mjs`, `server/dot-workspace.test.mjs`, `server/dot-mail.test.mjs`, `server/dot-push.test.mjs`, `server/dot-supabase.test.mjs`) ve `python3 tools/acceptance/v6860-dot.py`. Testler gerçek hesap veya API kredisi kullanmadan oturum yetkisini (401/403/200), şifreli depolamayı, yerel mock IMAP + Gmail OAuth akışını, onaylı e-posta gönderimini, SSE 3B bildirimleri, canlı envanteri ve slayt sunum üretimini denetler.

## Core agent (v6.3)

- **Nerede:** Yönetim merkezi (`#yonetim`). Sunucu modülü `server/core-agent.mjs`, testler `server/core-agent.test.mjs` ve `tools/acceptance/v630.mjs`.
- **Ne yapar:** 15 dakikada bir (`CORE_SCAN_MS`) e-posta kuyruğunu, siparişleri, havaleleri, Kreatör paylaşımlarını, yapay zekâ işlerini, API maliyetini, yeni hesap doğrulamalarını ve Kullanım/UX sinyallerini tarar; bulguları öncelik sırasıyla listeler.
- **Yetki (onaylı yönetim):** güvenli işler (gönderilemeyen e-postayı yeniden kuyruğa almak) otomatik yapılır ve “Güvenli işleri kendim yapayım” anahtarıyla kapatılır; paylaşımı yeniden göndermek gibi işler yalnız “Uygula” ile yapılır; havale, sipariş ve yayın gibi para/müşteri işlerinde ajan yalnız ilgili sayfayı açar.
- **Öğrenme:** her kuralın 0–3 arası ağırlığı vardır; Uygula/Çözüldü artırır, Şimdi değil/Yanlış alarm azaltır, üç yanlış alarm kuralı susturur. Yanlış alarm 30 gün, “şimdi değil” 3 gün aynı bulguyu kapatır. Otomatik işi iki kez sonuç vermeyen kural onaya döner. Karar notları ders olarak saklanır. Hepsi Karar kaydında görünür.
- **Dış denetim:** `node tools/ui-audit.mjs` tüm bölümleri masaüstü ve telefonda tarar; `CORE_REPORT_URL` ve `CORE_REPORT_TOKEN` verilirse bulguları `POST /api/admin/core/ingest` ile Core agent'a gönderir.

## Figma Kütüphanesi (v5.90)

- **Nerede:** Katalog › Figma Kütüphanesi (`#figma`). Giriş yapmış her kullanıcının kendi kütüphanesi vardır.
- **Toplama:** Figma sayfaları sunucudan okunamadığı için toplama, kullanıcının tarayıcısında çalışan **“Gitmapp'e gönder”** yer imiyle yapılır. Yer imi Figma Community listesini kaydırır, kartlardan dosya kimliği, başlık, yazar ve srcset içindeki en büyük kapak görselini toplar ve Gitmapp'i `#figma?al=<liste>` ile açar. İlk seferdeki lisans onayından sonra liste kendiliğinden içe aktarılır. Yer imi çalışmazsa liste JSON olarak yapıştırılabilir.
- **Sunucu (`server/figma-lib.mjs`):** `POST /api/figma/import` görselleri arka planda (3'erli) `FIGMA_DIR` (varsayılan `/var/lib/gitmapp/figma`) altına indirir; yalnız Figma görsel alan adlarına izin verilir, iç ağ adresleri engellenir. Anahtar kelimelerle 15 kategoriye ayırır (sektör kelimeleri “template/kit” gibi genel kelimelerden önceliklidir). Uç noktalar: `GET /api/figma/items`, `PATCH /api/figma/items/:id`, `POST /api/figma/assign`, `POST /api/figma/auto`, `POST /api/figma/retry`, `POST /api/figma/delete`, `POST|DELETE /api/figma/cats`, `GET /api/figma/zip?cat=&ids=`, `GET /api/figma/log`, herkese açık `GET /api/figma/f/:dosya`.
- Testler: `node --test server/figma-lib.test.mjs`, tarayıcıda `node tools/acceptance/v590.mjs` (internetsiz ortamda `GMS_CDN_DIR` ile React/htm yerelden verilir).

## Oturumlar, oturum dalları ve PR (v5.80)

- **Oturumlar:** sol menüde çalışma geçmişi (`localStorage` `sessions:<hesap>`), depo/çalışma alanına göre gruplanır ve son etkinliğe göre sıralanır. Ayrılırken oturumun son hâli `sessSnap:<kapsam>` olarak saklanır (son 10 oturum); tıklayınca yüklenir.
- **Arka plan:** giriş yapmış kullanıcının üretimleri sunucu işi olarak sürer. İstemci iş kimliğini önceden (`jobId`) gönderir, sunucu işi bağlantı kurulmadan kaydeder. Sol menü süren işleri `GET /api/ai/jobs/:id` ile 4 sn'de bir yoklar ve sürüyor/bitti/hata simgesini gösterir.
- **Oturum dalı:** yeni oturum varsayılan olarak yeni dalda açılır (`gitmapp/<proje>-xxxx`). Dalda her üretimden sonra otomatik commit atılır.
- **Uç noktalar:** `GET /api/apps/:id/git/compare` (önde/geride, PR), `POST /api/apps/:id/git/merge` (yalnız Gitmapp; main'e birleşince proje taslağı güncellenir), `POST /api/apps/:id/git/pulls`, `POST /api/apps/:id/git/pulls/:n/merge`.
- Testler: `node --test server/version-control.test.mjs`, tarayıcıda `node tools/acceptance/v580.mjs` (sahte GitHub sunucusu `TEST_GH_API` ile).

## Geliştirme akışı ve otomatik kayıt (v5.78)

- Akış Claude Code düzenindedir: son işin adımları açık, öncekiler tek özet satırında (adım sayısı, süre, boyut, model, kredi); tıklayınca açılır. “Kod yazıldı” adımı modelin yazdığı kodun son 4.000 karakterini gösterir.
- Çıktı tek satırdır (index.html +/−, önizle/kod/commit simgeleri). Tasarım denetimi sorun yoksa tek satır; önizleme üstündeki durum penceresi yalnızca sorun veya kod kontrolü bulgusunda açılır. Beceriler çubuğu Stüdyo'da kapalı başlar (`skDockWs`).
- **Otomatik kayıt:** giriş yapılmışsa taslak ve yayınlanmamış projeler değişiklikten ~2,5 sn sonra sessizce `POST/PUT /api/apps` ile kaydedilir (art arda 3 hatada durur). Yayındaki projeler canlı adresi değiştirmemek için otomatik kaydedilmez; **Yayınla** ile güncellenir. Dal üzerinde çalışırken kayıt commit ile yapılır.
- Test: `node tools/acceptance/v578.mjs`.

## Yeni sohbet, ortam seçici ve sık kullanılanlar (v5.77)

Claude Code (claude.ai/code) ve ChatGPT Codex düzenini izler: her sohbet bir **ortamda** (depo + dal) çalışır.

- **Yeni sohbet** düğmesi sol menünün en üstündedir (⌘/Ctrl+Shift+O). Üç başlangıç: *Bu projede yeni sohbet* (dosyalar, sürümler ve dal korunur; sohbet tertemiz başlar), *Boş sayfa* (yeni proje) ve *Bir depodan*.
- **Ortam seçici:** Bulut sekmesi kayıtlı Gitmapp projelerini, GitHub sekmesi `GET /api/me/github/repos` ile bağlı hesabın yazabildiği depoları listeler; dal adı girilebilir. Son ortam `localStorage` `nsLast` anahtarında tutulur.
- **Mod:** Hızlı, Plan (`planli`, önce plan) veya Ajan. İlk mesaj yazılırsa sohbet açılır açılmaz gönderilir.
- **Sohbetler** proje kapsamına göre `studioChats:<kapsam>` anahtarında saklanır (en fazla 20 sohbet, her biri son 40 mesaj). Sol menüde proje adının altında ve Stüdyo üst çubuğunda listelenir. Taslak buluta kaydedilip kimlik değişince sohbetler yeni kapsama taşınır.
- **Projeye ekle:** üst çubuktaki depo simgesi, açık sayfayı seçilen projeye yeni ekran olarak ekletir (yapay zekâ menü bağlantısı ve tasarım uyumu yapar).
- **Sık kullanılanlar:** sol menüde iki tonlu simgelerle üçlü ızgara; kalem simgesiyle düzenlenir (`favNav`). Simgeler `brand/ecosystem.svg` içinde: `newchat`, `chats`, `plan`, `environment`, `repo`, `branch`, `favorites`.
- Testler: `node --test server/version-control.test.mjs` ve tarayıcıda `node tools/acceptance/v577.mjs`.

## Keşif hafızası ve kişisel öneriler

**Keşfet** sayfası kullanıcının aramalarını, açtığı uygulamaları, canlı denediği şablonları, baktığı temaları ve Stüdyo’ya yazdığı ilk fikirleri tarayıcıda (`localStorage`, `gms_taste`) tutar. Sunucuya veri gönderilmez. Her yeni sinyal eski sinyalleri biraz zayıflatır; böylece profil son ilgilere göre değişir.

Profilden sektör ilgisi, renk eğilimi (ağırlıklı ton ortalaması), koyu/açık zemin tercihi ve en uygun tasarım dili hesaplanır. Bu profil şu yerlerde kullanılır:

- **Senin tarzın** kartı: tahmin edilen tema, renk paleti, ilgi alanları, son aramalar ve **Bu tarzla yeni proje** düğmesi.
- **Sana özel** rafı: şablonlar profile göre sıralanır, her önerinin gerekçesi yazılır; son denenen şablona benzeyenler ayrı rafta gösterilir.
- Akıllı arama kutusu: yazarken geçmiş aramalar, şablon adları ve sektör sözcükleri önerilir; yazılan fikirden sektör ve tasarım tahmin edilip **Bu fikirle başla** sunulur.
- Arama sonuçları: **İlgili aramalar** ve **Aramana uygun şablonlar**.
- Stüdyo’da **Otomatik tasarım**: sektörün önerdiği temalar profile göre yeniden sıralanır.

Kullanıcı kartın ⋯ menüsünden hafızayı sıfırlayabilir veya kapatabilir.

Giriş yapmış kullanıcının hafızası hesabında da tutulur (`user_taste` tablosu; `GET`, `PUT`, `DELETE /api/me/taste`). Girişte cihazdaki ve hesaptaki profil birleştirilir, sonraki değişiklikler birkaç saniye gecikmeyle yazılır. Sunucu gelen veriyi temizler: yalnızca beklenen alanlar, sınırlı sayıda anahtar, geçerli renk kodları ve en fazla 32 KB. Hafıza kapatıldığında hesaptaki veri de boşaltılır. Testler: `node --test server/taste.test.mjs`.

## Stüdyo işlem akışı

Sohbetin üstündeki iş başlığı son isteğin kısa adını ve kapsamını (`Proje › Sayfa › Bölüm`) gösterir. Kapsam `promptScope()` ile istemci tarafında hesaplanır: istek metni uygulama HTML'indeki sekme/ekran işaretleri (`data-screen`, `data-page`, `data-tab`, `role=tabpanel`), menü bağlantıları, bölüm başlıkları ve formlarla eşleştirilir; önizlemede seçilen öğe varsa onun sayfası ve adı kullanılır. Kapsam kullanıcı mesajına ve işlem günlüğüne (`log.scope`) yazılır. Başlıktan iş listesi ve aynı bölümde devam önerileri açılır.

Her üretim adımı kısa bir anlatım cümlesi ve altında açılır bir işlem satırı olarak gösterilir. Çalışan satırda turuncu-sarı nokta göstergesi ve süre bulunur. İş bitince adımlar "Çalıştırıldı N adım" satırında toplanır. Önizlemenin sağ altındaki durum penceresi son adımın çıktısını (satır farkı, onarılan hatalar, süre, kredi), kod kontrolü bulgularını ve önizleme sorunlarını gösterir; sorun varsa **Düzelt** ile otomatik onarım başlatılır.

## Telefon uyumu (iPhone ve Android)

Gitmapp ana ekrana eklenebilen bir web uygulamasıdır (`manifest.webmanifest`: maskelenebilir simgeler, kısayollar, tam ekran). `sw.js` sayfayı her açılışta yeniler ve bildirime dokunulunca açık pencereye geçer.

- **Kurulum:** Android ve masaüstü Chrome'da `beforeinstallprompt` ile tek dokunuşla; iPhone'da Paylaş › Ana Ekrana Ekle adımlarını gösteren sayfa. Kart ikinci ziyarette çıkar, kapatılırsa 14 gün gösterilmez.
- **Bildirim ve rozet:** Stüdyo'da iş bittiğinde sayfa arka plandaysa bildirim ve uygulama rozeti. İzin ilk başarılı üretimden sonra istenir. iPhone'da yalnızca ana ekrana eklenmiş uygulamada çalışır (iOS 16.4+).
- **Titreşim ve ekran kilidi:** Android'de kısa titreşim; üretim sürerken Screen Wake Lock.
- **Dokunmatik düzen:** dokunmatik ekranda giriş alanları 16 px (iOS yakınlaştırması olmaz), en az 38 px dokunma alanı, klavye açıkken alt menü gizlenir (`html.kb-open`), güvenli alan boşlukları (`viewport-fit=cover`).
- **Ayarlar › Telefon:** bu seçenekler ve cihazda çalışan özelliklerin listesi.

## Yönetici girişi

Yönetim merkezini çalışma alanı menüsündeki **Yönetici** düğmesinden veya `/#yonetim` adresinden açın. Doğrudan bir yönetim sayfasına giden kullanıcı, girişten sonra aynı sayfaya döner.

Sunucuda `ADMIN_EMAIL` yöneticiye ait e-posta adresidir. `deploy/setup-api.sh` bu adresi ilk kurulumda ister. Operatör, API servisiyle aynı ortam değişkenleri ve aynı `DB_PATH` ile `node server/server.mjs create-admin` çalıştırarak parola oluşturabilir. Komut mevcut parolayı korur. Bilinçli bir parola değişikliği için `reset-admin` kullanılır. Yeni parola operatör terminalinde bir kez gösterilir ve önceki yönetici oturumları kapatılır. Google veya GitHub ile giriş için ilgili sağlayıcının istemci kimliği ve sırrı sunucuda tanımlanmalı, sağlayıcı yönetici adresini doğrulamalıdır.

**Kullanıcılar** sayfası hesap arama ve kredi yüklemeyi, **Projeler** sayfası proje sahibini, yayın durumunu ve mağaza görünürlüğünü yönetir. **Ayarlar** üzerinden kaydedilen işletme bilgileri ve paket fiyatları müşterilerle paylaşılır. Yönetim API testlerini `node --test server/admin.test.mjs` ile çalıştırabilirsiniz.

## Stüdyoda sürüm kontrolü

Hızlı yol: giriş alanının altındaki çubukta **dal adına** tıklayın. Menü dalları listeler, yazdığınız ada göre süzer, tıklanan dala geçer ve listede olmayan bir ad yazıldığında o adla yeni dal açar. **Bulut / GitHub** düğmesi dalların nerede tutulacağını seçer.

**Geliştir → Dallar** panelinde bir kaynak ve başlangıç dalı seçin. **Yeni dal** ile çalışma dalını açın. Stüdyoda düzenleme yaptıktan sonra panelde `index.html` farkını inceleyin, bir commit mesajı yazın ve kaydedin.

Gitmapp sekmesi geçmişi proje sahibinin hesabında, SQLite üzerinde tutar. GitHub sekmesi mevcut OAuth bağlantısını kullanır. Kendi hesabınızda yazma yetkiniz bulunan bir depoyu bağlayabilir veya yeni, herkese açık bir depo oluşturabilirsiniz. GitHub commit’i seçilen daldaki kök `index.html` dosyasını günceller. Dal başka bir yerde ilerlediyse panel yeni sürümle karşılaştırmanızı ister.

Bir dalı Gitmapp projesinde kullanmak için **Çalışmayı proje taslağına aktar** seçeneğini kullanıp projeyi kaydedin. Yayın işlemini Stüdyo’nun **Yayınla** düğmesinden başlatabilirsiniz. Sürüm kontrolü testleri Node.js üzerinde `node --test server/version-control.test.mjs` komutuyla çalışır.

### Dal haritası

Stüdyo araç çubuğundaki dal göstergesi (↑ önde, ↓ geride ve renkli yayın noktası) ya da Sihirli imleçteki **Dallar**, `GET /api/apps/:id/git/insights?source=gitmapp|github` uç noktasını kullanır. Yanıt her dal için ana dala göre `ahead`/`behind`, ilişki (`esit`, `onde`, `geride`, `ayristi`), etkinlik (`aktif` < 3 gün, `beklemede` < 14 gün, `durgun`, `birlesti`), satır ve dosya farkları, son commitler ve PR bilgisini içerir. `pipeline` alanı son commit, GitHub Actions çalışmaları, dağıtımlar ve canlı adresi verir. GitHub kaynağında en fazla 12 dal karşılaştırılır; Actions veya dağıtım okunamazsa harita yine açılır. Yanıt 45 saniye önbellekte tutulur, `fresh=1` önbelleği atlar.

## Görünen yükseklik ve güvenli alan (v6.17)

iPad ve iPhone'da ana ekrana eklenmiş uygulamada ve Safari'de `100vh`/`100dvh` görünen alandan büyük olabiliyor; sol menünün altı ve alttaki düğmeler kesiliyordu. `index.html` görünen yüksekliği `window.innerHeight` ile ölçüp `--app-h` değişkenine yazar (boyut değişince, döndürünce ve geri dönünce yeniden). Tüm `100vh`/`100dvh` kullanımları bu değişkene bağlıdır; yeni stil yazarken `var(--app-h)` kullanın. Alt kenara yapışan öğeler `var(--safe-b)` (ana ekran çizgisi boşluğu) ekler. Test: `node tools/acceptance/v6170.mjs` (görünen alanı 40px kısaltarak iPad, dikey iPad ve masaüstünde ölçer).

## Sihirli imleç

Her sayfada duran limon sarısı küre (`MagicOrb`). Dokunmak kısayol halkasını açar; basılı tutup kaydırmak, parmak kaldırılmadan seçim yapar; çift dokunuş kısa soru balonunu (`/api/ai/copilot`) açar; sürüklemek konumu değiştirir ve küre en yakın kenara yapışır (`gms_orbPos`). Kısayollar sayfaya göre değişir; bir ekran `useOrbContext(() => ({ items, state }))` ile kendi kısayollarını ve durumunu ekleyebilir. Kullanım sayıları `gms_orbUse` içinde tutulur ve sık kullanılanlar öne alınır. Klavye: ⌘/Ctrl + . aç/kapat, oklar, Enter, Esc.

## Kredi ve ödemeler

Kullanıcılar **Kredi yükle** penceresinden paket seçer, kartla (Stripe Checkout) ya da Havale/EFT ile öder. Yönetim → **Kredi ve ödemeler** sayfası gelirleri, bekleyen ödemeleri, havale onayını, iptali ve iadeyi; paket fiyatlarını, hoş geldin kredisini, davet bonusunu ve işlem başı krediyi yönetir.

Stripe kurulumu: dashboard.stripe.com › Developers › API keys sayfasındaki **Secret key**'i panele girin. Webhooks › Add endpoint adresi `https://api.gitmapp.com/api/payments/stripe/webhook`, olaylar `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`. Webhook'un **Signing secret** değerini (`whsec_…`) panele girin. Anahtarlar sunucuda şifreli saklanır; isterseniz `STRIPE_SECRET_KEY` ve `STRIPE_WEBHOOK_SECRET` ortam değişkenleri paneldeki değerin önüne geçer. Webhook gelmese de ödeme, kullanıcı Stripe'tan döndüğünde doğrulanır. Bir ödeme yalnızca bir kez krediye dönüşür.

Testler: `node --test server/payments.test.mjs` (sahte Stripe ile) ve uçtan uca `node tools/acceptance/e2e.mjs`.

## Müşteri Avı (Yönetim → Müşteri Avı)

Gitmapp'in kendi müşterisini bulduğu satış hattı: **sektör araştırması → Google Haritalar'dan aday → site analizi → 10 adımlı teklif dizisi → gelen yanıta otomatik cevap → teklif sayfasında ödeme → Siparişler**.

- **Google Places API (New)** anahtarı panelden girilir (şifreli saklanır) ya da `GOOGLE_PLACES_API_KEY` ile verilir. Haritalar sayfası kazınmaz.
- Site analizi mobil uyum, https, hız, telif yılı, online randevu/WhatsApp eksikliğini ölçer ve siteden e-posta bulur; `AI_KEY` tanımlıysa yapay zekâ işletmeye özel 3 sorun ve uygulama fikri yazar. Sunucuda `playwright` kuruluysa telefon ekran görüntüsü alınır.
- E-postalar mevcut **E-posta gönderimi** ayarlarıyla gider; her iletide firma unvanı, adres ve listeden çıkma bağlantısı (`/api/out/unsub/…`) bulunur; günlük sınır vardır.
- Gelen yanıtlar `POST /api/out/inbound/<gizli>` adresine `{from, subject, text}` olarak gönderilir (Hostinger Mail webhook, Resend Inbound, Cloudflare Email Worker, Zapier). Telefon/WhatsApp/Facebook yanıtları aday kartından elle eklenir.
- Teklif sayfası `GET /api/out/offer/<token>`: kart (mevcut Stripe anahtarı) ya da havale. Ödeme alınınca `orders` tablosuna “Ödendi · yapım bekliyor” durumunda sipariş açılır.
- Zamanı gelen dizi adımları her 10 dakikada gönderilir (`OUTREACH_TICK_MS`). Testler: `node --test server/outreach.test.mjs`.

## Beceriler ve Beceri Avcısı

Kullanıcı Beceriler panelinden **uygulama planı** (CRM, ön muhasebe/e-Fatura, ERP, stok, B2B bayi, POS, İK, randevu, proje, helpdesk, EBYS, beyaz masa, saha servis, filo, okul, satın alma, klinik, e-ticaret), **tasarım** ve **kalite** becerisi yükler. İstemci yalnızca beceri kimliklerini gönderir (`settings.skills`); metni sunucu ekler. Tasarım ve kalite becerileri de istem alanından ayrı ayrı seçilebilir. Katalog: `server/skills-catalog.mjs`.

- Her üretim `skill_runs` tablosuna yazılır: sonuç (temiz / otomatik onarıldı / sözdizimi hatası) ve kullanıcının 👍/👎 oyu (`POST /api/skills/feedback`) başarı oranını oluşturur.
- **Beceri Avcısı** (Yönetim): GitHub'da lisanslı, güncel, 200+ yıldızlı açık kaynak muadilleri bulur; README'den öğrendiği işlevlerle aday sürüm yazar (kod kopyalanmaz). `GITHUB_TOKEN` tanımlanırsa arama sınırı yükselir.
- **Test:** aday ve yayındaki sürüm aynı test istemiyle üretilir; beklenen kavramlar, sözdizimi, mobil uyum ve içerik miktarıyla 0–100 puanlanır; aday eşit ya da daha iyiyse yayına alınır.
- **İyileştirme:** 8+ kullanımı olup başarısı %70'in altında kalan beceriler 6 saatte bir hata notlarından yeniden yazılıp test edilir (`SKILLS_TICK_MS`). Tüm sürümler saklanır.
- Testler: `node --test server/skills.test.mjs`.

## Logo · Mikro modül becerileri ve beceri bulma motoru (v6.20)

- **Nerede:** Katalog › Beceriler › **Logo · Mikro modülleri** (`#beceriler?gorunum=erp`) ve **Beceri bul** (`#beceriler?gorunum=bul`).
- **Veri (`skills/erp-modules.js`):** Logo (GO 3, Tiger 3, Tiger 3 Enterprise, Tiger Wings, Netsis 3, Netsis Wings, j-HR, Flow, Mind, e-Logo) ve Mikro (Run, Jump, Fly, Şirketim, Power) ürünlerindeki modüllerden derlenen 104 beceri, 17 kategori ve 6 hazır paket. Her becerinin talimatı, kabul senaryosu ve ürün eşlemesi vardır. Ürün kodu veya ekranı kopyalanmaz; oranlar ve limitler parametre olarak istenir. Beceriler `skills/business.js` üzerinden `group:"ERP"` iş becerisi olarak hem tarayıcıya hem sunucuya (`businessSkillInstructions`) katılır.
- **Motor (`skills/finder.js`):** Türkçe normalleştirme, hafif kök bulma, eş anlamlı sözlüğü, Damerau-Levenshtein yazım toleransı, alan ağırlıklı BM25, kapsama ve tam ifade ödülü, güven düzeyi ve “neden” açıklaması. Beceri bulucu, ERP sayfası ve Beceri yöneticisi araması bu motoru kullanır.
- **Stüdyo’da seçim.** İstem alanındaki **Beceri seç** düğmesi veya `/beceri` proje becerilerini açar. Seçimi göndermeden önce değiştirebilirsin. Sohbet ve Geliştir aynı konuşmayı kullanır. Tarayıcı doğrulaması için `node tools/acceptance/v6250.mjs --composer` çalıştırılır.
- **Stüdyo tarifleri.** Beceri seç içinde Frontend Design, Superpowers ve Code Review proje talimatları bulunur. Örnek isteği kullan seçimi projeye ekler ve taslağa düzenlenebilir bir örnek ekler. Superpowers otomatik modda onaylı Ajan akışını kullanır. Elle seçilen mod önceliklidir.
- Testler: `node --test server/erp-skills.test.mjs`, tarayıcıda `node tools/acceptance/v612.mjs`.

## Yönetişim: açıklar, değişiklikler, denetim kaydı (v6.24)

Araştırma ve mantık çerçevesi: [docs/ARASTIRMA-YONETISIM.md](docs/ARASTIRMA-YONETISIM.md). Kod: `server/governance.mjs`, `skills/gov-panel.js`; Core Agent'a kancalarla bağlanır (`hooks.audit`, `hooks.onScan`, `hooks.beforeWrite`, `hooks.onTaskDone`).

- **Bulgu yaşam döngüsü (`gov_findings`):** her tarama eşitlenir; 1 temiz tarama → doğrulama bekliyor, 2 → kapandı, yeniden görülürse yeniden açıldı; derin bulgular yalnız derin taramayla kapanır. Risk kabulü gerekçe + ≤1 yıl bitiş; yanlış pozitif gerekçeli. SLA varsayılan 7/30/90/180 gün (`gov_policy`).
- **Değişiklik yönetimi (`gov_changes`):** standart (yalnız dal/yaz/commit, düşük risk, önceden onaylı), normal (dört göz: talep edenden farklı, doğrulanmış Yönetici/BT/Güvenlik sorumlusu `GET|POST /api/gov/changes/decide/:token` betiksiz form ile onaylar), acil (hemen, sonradan onay). Somut geri alma planı, pencere, otomatik sonuç, geri alma kaydı, gözden geçirme ile kapanış. `requireCr` açıkken elle yazma görevleri 428 döner.
- **Denetim kaydı (`audit_log`):** site başına SHA-256 hash zinciri, `GET /api/gov/sites/:id/audit` ile doğrulama; dosya içeriği yerine boyut + özet; zincir başı raporlarda.
- **Uç noktalar:** `GET|PUT /api/gov/sites/:id/policy`, `GET /api/gov/sites/:id/findings`, `POST /api/gov/findings/:id`, `GET|POST /api/gov/sites/:id/changes`, `POST /api/gov/changes/:id/apply|rollback|review|cancel`, `GET /api/gov/sites/:id/audit`.
- Testler: `node --test server/governance.test.mjs`, tarayıcıda `node tools/acceptance/v616.mjs`.

## Raporlar ve çıktılar (v6.23)

Ajanların sunucularda yaptığı işleri, kullandıkları dil modellerini ve teknik ayrıntıları raporlar; onaylı yetkililere gönderir. Sayfa: **Daha fazla › Raporlar ve çıktılar** (`#raporlar`). Kod: `server/reports.mjs`, `skills/reports-panel.js`.

- **Teknik kayıt (`hub_runs.meta`):** ajan adı/sürüm/düzey/mod, araçlar ve beceriler, tetikleyici, bağlayıcı (sunucu, işletim sistemi, sürüm, kök, izinler), dil modeli (model, sağlayıcı, girdi/çıktı/toplam token, yanıt sınırı, model süresi, kredi), modele gönderilen veri miktarı ve türü, bulgu dağılımı, toplam süre. Core Agent analizlerinde de model, sağlayıcı, token ve maliyet saklanır.
- **Rapor türleri:** dönem raporu (tek site ya da tüm siteler, 7/30/90 gün) ve tek ajan çalıştırması raporu. Bölümler: özet ve öne çıkanlar, site puanları (değişimle), açık bulgular, ajan çalıştırmaları, sunucuya müdahalelerin denetim izi (işlem, dal, dosya yolu ve boyutu, onaylayan, sonuç; dosya içeriği rapora girmez), kullanılan dil modelleri, ajanların çalışma biçimi, yöntem ve sınırlar.
- **Çıktılar:** betiksiz, yazdırılabilir HTML (PDF), JSON, 90 gün geçerli paylaşım bağlantısı `GET /api/reports/v/:token` (CSP `default-src 'none'`, `noindex`, `no-store`).
- **Yetkililer:** ad, e-posta, rol, site ve sıklık (her çalıştırmada, yalnız kritik/yüksek bulguda, haftalık, aylık). Çift onay: onay bağlantısına tıklanmadan rapor gönderilmez (hesap sahibinin doğrulanmış kendi adresi hariç); her e-postada çıkış bağlantısı vardır.
- **Otomatik gönderim:** ajan çalıştırması bitince `onRunDone`; haftalık/aylık özetler `REPORT_TICK_MS` (varsayılan 1 saat) ile.
- **Uç noktalar:** `GET|POST /api/reports`, `POST /api/reports/run/:id`, `GET|DELETE /api/reports/:id`, `POST /api/reports/:id/send`, `GET|POST /api/reports/recipients`, `PATCH|DELETE /api/reports/recipients/:id`, `POST /api/reports/recipients/:id/resend`, `GET /api/reports/confirm/:token`, `GET /api/reports/unsub/:token`, `GET /api/reports/usage?days=`.
- Testler: `node --test server/reports.test.mjs` (gerçek bağlayıcı ve e-posta kutusuyla uçtan uca), tarayıcıda `node tools/acceptance/v615.mjs`.

## Ajan Merkezi (v6.22)

Hizmet başına uzman ajanları oluşturma, yetiştirme, görevlendirme ve çalıştırma merkezi. Sayfa: **Daha fazla › Ajan Merkezi** (`#ajanlar`).

- **Şablonlar (`skills/agent-templates.js`):** Güvenlik, Performans ve işletim, Geliştirme, Bakım, Olay müdahale, SEO ve erişilebilirlik, ERP danışmanı. Her biri talimat, araç seti, düzey ve sınav senaryolarıyla gelir.
- **Araçlar:** güvenlik taraması, derin tarama (doğrulanmış alan adı), SEO ve erişilebilirlik denetimi (`seoScan`), Core Agent bağlayıcısının salt okunur görevleri (envanter, ağaç, sır, bağımlılık, git, günlük, sağlık).
- **Beceriler:** iş ve ERP becerileri (`skills/business.js`, Logo · Mikro modülleri) ajan istemine eklenir.
- **Yetiştirme:** her değişiklik `hub_versions` tablosunda yeni sürüm; `lint` yapılandırma puanı (yapay zekâ gerekmez) ve senaryo sınavı (`grade`, beklenen/yasaklı kavramlar). Sınav puanı = %30 yapılandırma + %70 senaryo. “Geri bildirimden iyileştir” olumsuz notlar ve sınav hatalarından yeni talimat yazar; sınavda geride kalırsa önceki sürüm geri yüklenir.
- **Çalıştırma:** her zaman salt okunur. Adımlar (tamam/atlandı/hata ve gerekçesi) ve rapor saklanır; yapay zekâ yoksa kural tabanlı özet üretilir. 👍/👎 ve not ile geri bildirim.
- **Görevlendirme ve zamanlama:** Core Agent sitelerine elle, günlük ya da haftalık; ilk çalıştırma hemen seçeneği. Zamanlayıcı `HUB_TICK_MS` (varsayılan 10 dk), bağlayıcı görevlerini bekleme süresi `HUB_TASK_WAIT_MS` (varsayılan 120 sn).
- **Uç noktalar:** `GET /api/hub/meta`, `GET|POST /api/hub/agents`, `GET|PUT|DELETE /api/hub/agents/:id`, `POST …/status|restore|eval|improve|assign|run`, `DELETE /api/hub/assign/:id`, `GET /api/hub/runs`, `GET /api/hub/runs/:id`, `POST /api/hub/runs/:id/feedback`; SEO: `POST /api/core/sites/:id/seo`.
- Testler: `node --test server/agent-hub.test.mjs`, tarayıcıda `node tools/acceptance/v614.mjs`.

## Core Agent · Siteler (v6.21)

Şirketlerin canlı uygulama ve sitelerini bağlama, tarama, analiz, açık bulma, dalda geliştirme ve yönetim. Sayfa: **Daha fazla › Core Agent** (`#core`).

**Bağlanma yöntemleri (kolaydan zora):**

| Yöntem | Gerekenler | Yapabildikleri |
|---|---|---|
| Gitmapp uygulaması | Yayında proje | Canlı adres taraması, Stüdyo'da dal/sürüm, analiz |
| GitHub deposu | GitHub bağlantısı, depoda yazma yetkisi | Dallar, yeni dal, son commit'ler, PR karşılaştırma bağlantısı |
| Core Agent bağlayıcısı | Sunucuda Python 3.8+, dışarıya HTTPS 443 | Envanter, dosya ağacı, sır taraması, bağımlılık denetimi, git, günlük, sağlık; izinle dalda yazma/commit/push ve tanımlı komutlar |
| Panel API'si | cPanel API token / Plesk REST anahtarı / Hostinger API | Panel yetkileri ölçüsünde yönetim (Python yoksa) |
| Yalnız web adresi | — | Temel tarama; sahiplik doğrulanınca derin tarama |

**Bağlayıcı (`core-agent/core_agent.py`)** yalnız Python standart kütüphanesini kullanır ve GitHub Actions runner'ları gibi giden HTTPS uzun yoklamayla çalışır; port açmak ya da SSH anahtarı paylaşmak gerekmez. Kurulum: `GET /api/core/agent.py` → `python3 core_agent.py setup --server … --token … --root …` → `python3 core_agent.py run` (kalıcı çalıştırma için `systemd` alt komutu).

**Güvenlik modeli:**
- Derin tarama (açık `.git`/`.env`, phpinfo, yedekler, klasör listeleme, CORS) yalnız DNS TXT, `/.well-known/gitmapp-verify.txt` ya da meta etiketiyle sahipliği doğrulanmış alan adında çalışır. Tarayıcı iç ağ adreslerini engeller.
- Token yalnız SHA-256 özeti olarak saklanır, tek tıkla iptal edilir.
- Bağlayıcı varsayılan salt okunur; `allow_write`, `allow_push`, `allow_run` yalnız sunucudaki `core_agent.json` ile açılır. Sunucu serbest kabuk komutu gönderemez, yalnız sahibin tanımladığı komutları adıyla çağırır.
- Dosya işlemleri kök klasörle sınırlı (sembolik bağlantı kaçışı engelli). `.env` ve anahtar dosyalarının değerleri gönderilmez; çıktılar maskelenir.
- Geliştirme dalları canlı klasörün dışında `git worktree` ile açılır; canlı klasör değişmez, ana dala commit/push engelli. Yedekler ve çalışma ağaçları web kökünün dışında (`~/.core-agent`).
- Yazma görevleri arayüzde onay ister (sunucu 428 döndürür).

**Uç noktalar:** `GET /api/core/meta`, `GET|POST /api/core/sites`, `GET|DELETE /api/core/sites/:id`, `POST …/verify`, `…/scan`, `…/agent-token`, `…/tasks`, `…/playbook`, `…/analyze`, `GET …/github`, `POST …/github/branch`; bağlayıcı: `POST /api/core/agent/hello|poll|result` (`Authorization: Agent <token>`).

Görev kitapları `skills/core-playbooks.js` içindedir (İlk keşif, Güvenlik denetimi, Performans ve sağlık, Hata ayıklama, Bağımlılık bakımı, Dalda geliştirme). Testler: `node --test server/core-sites.test.mjs` (gerçek Python bağlayıcıyla uçtan uca) ve tarayıcıda `node tools/acceptance/v613.mjs`. Yerel hedefleri taramak yalnız testler için `CORE_ALLOW_LOCAL=1`.

## Stüdyo tasarım becerileri

Stüdyo’da **Geliştir → Tasarım** bölümünde bir öğe seçin. Önerilen beceriye dokunun, isteğinizi yazın veya seçili öğenin istek alanına `@Mobil menüyü düzenle` girin. Önizlemeyi inceleyip **Seçime uygula** ile kabul edin. Giriş yapmış kullanıcılar önerilen tarifi düzenleyip **Beceri olarak kaydet** ile diğer projelerinde kullanabilir. **Ekle → Beceriler → Tasarım sahnesi** hazır ve kişisel tarifleri listeler.

Platformun otomatik modunda `SKILL_MODEL` sağlayıcı kataloğunda varsa önceliklidir. Sonraki tercihler katalogdaki `qwen2.5-coder:3b`, hızlı sınıftaki ilk model ve platform varsayılanıdır. Katalog `AI_MODELS` ile sınırlandırılmışsa istenen modelin tam kimliğini bu listeye ekleyin. Elle seçilen model ve kişisel sağlayıcı ayarları tasarım sahnesinde de geçerlidir.

## GitHub Radar ve üretim ajanı

**Yönetim → GitHub Radar** proje türü, iş kolu, Stüdyo yolu ve güvenlik ön taramasına göre filtrelenir. Keşif skoru GitHub verilerinden hesaplanır. Ayrıntıdaki güvenlik ön taraması mevcut bağımlılık ve bakım sinyallerini gösterir. Depo incelemesi içe aktarılabilir HTML, derleme ihtiyacı ve yapay zekâ prototipi seçeneklerini belirler. **Tasarımda aç** ile Stüdyo’da bölüm ve öğe seçilebilir.

Radar’dan gelen taslaklarda **Yayın Merkezi** lisans ve güvenlik doğrulaması ile editör puanı ister. Ağırlıklar işlevler %50, kullanılabilirlik %30 ve sunum %20. Yayın eşiği 70/100. Yeni düzenlemeler ayrı bir yayın onayı alana kadar canlı adres ve mağaza kopyası önceki onaylı HTML’i sunar.

**Yönetim → Üretim ajanı** varsayılan olarak GitHub, MDN ve Smashing Magazine’i 24 saatte bir tarar. Aralık ve zamanlama panelden değiştirilebilir. Yapay zekâ üretimi panelden açılır. Günde en fazla bir özgün taslak üretir, aylık kredi sınırını kullanır ve sonucu yönetici projelerine kaydeder.

Mağazada ücretli ürünler için alıcı talep açar. Ödeme dış sağlayıcıda tamamlandığında yönetici **Üretim ajanı → Mağaza satışları** ekranında işlem referansını kaydeder. Teyit, alıcının düzenlenebilir kopyasına erişim verir.

## Depo (site görsellerini indir ve ayrıştır)

**Katalog › Depo** bir site adresini 1–25 sayfa tarar; görselleri (img, srcset, data-src, CSS arka planları, og:image, favicon, satır içi SVG) indirir, dosya imzasından doğrular, tekrarları ayıklar ve Logo, İkon, Banner, Ürün, Galeri, Kişi, Arka plan, Paylaşım görseli olarak ayrıştırır. Menü kategorilerini, renk/yazı tipi temasını (Tema CSS), betiksiz ekran kopyasını ve bölüm bileşenlerini çıkarır. Depodan Stüdyo'ya şablon açılır, her şey ZIP olarak indirilir.

Dosyalar `DEPO_DIR` (varsayılan: veritabanının yanında `depo/`) altında tutulur ve `/api/depo/f/...` adresinden herkese açık sunulur. Yalnız herkese açık adresler taranır; `DEPO_ALLOW_LOCAL=1` yalnızca testler içindir. robots.txt kurallarına uyulur. Testler: `node --test server/depo.test.mjs` ve tarayıcıda `node tools/acceptance/depo.mjs`.

## Sektör kurulum planları

**Stüdyo → Ekle → Beceriler** veya **Beceriler → Kurulum planlarını keşfet** bölümünde uygulama hedefini yazın veya sektör seçin. Açılan planda işin durumları, temel kayıtlar ve tamamlanma koşulu yer alır. Planın tamamını ya da tek bir aşamayı Stüdyo’daki düzenlenebilir isteme aktarabilirsiniz. **Asistana danış** aynı hedefle bir sohbet taslağı açar. İlerleme, her plan için bu tarayıcıda işaretlenir.

Katalog 24 sektör, 240 ayrı iş akışı ve sektör başına 200 uygulama görevinden oluşur. Her sektörde 10 iş akışı, her akışta beş aşama ve aşama başına dört çıktı vardır. Örneğin yazılımda sürüm onayı, sağlıkta randevu çakışması ve perakendede kısmi iade farklı kayıtlarla ve kabul koşullarıyla tanımlanır. Veri modeli, işlem listesi ve kabul testi gibi yeniden kullanılan görevler, seçilen iş akışının kayıtlarını ve kurallarını alır. Ayrıca 16 ortak beceri katalogda yer alır. Mevcut tasarım, kalite ve modül becerilerine **Becerileri yönet** düğmesinden de ulaşılabilir.

### Araştırma kaynakları ve kapsam

- Sektörlerin kapsama kontrolü için NACE Rev. 2.1’in A–V bölümleri kullanıldı. Etiketler Türkçe ürün araması için düzenlendi. Restoran ve güzellik ayrı sektör kartları olarak öne çıkarıldı. Uygulama hedeflerini belirlerken mesleklerin günlük iş ve görevlerinden yararlanıldı. [Eurostat NACE](https://ec.europa.eu/eurostat/web/nace) · [O*NET Content Model](https://www.onetcenter.org/content.html) · [ESCO](https://esco.ec.europa.eu/en/about-esco/faq)
- Ticaret, lojistik ve turizmde sipariş, iade, izlenebilirlik, sefer ve rezervasyon veri akışları incelendi. [Shopify sipariş ve gönderim](https://shopify.dev/docs/apps/build/orders-fulfillment) · [GS1 EPCIS](https://www.gs1.org/standards/epcis) · [GTFS](https://gtfs.org/documentation/overview/) · [OpenTravel](https://opentravel.org/download-specs/) · [Odoo restoran iş akışları](https://www.odoo.com/documentation/saas-19.3/applications/sales/point_of_sale/restaurant.html)
- Sağlık, eğitim, saha ve imalatta kayıtlar ile süreç sınırları incelendi. Randevu, sınıf, kalite kontrol ve saha konusu için bu belgelerden hareketle uygulama görevleri yazıldı. [HL7 FHIR kaynakları](https://hl7.org/fhir/resourcelist.html) · [OneRoster](https://www.1edtech.org/standards/oneroster) · [ISA-95](https://opcfoundation.org/markets-collaboration/isa-95/) · [Frappe üretim](https://docs.frappe.io/erpnext/manufacturing) · [buildingSMART BCF](https://www.buildingsmart.org/standards/bsi-standards/bim-collaboration-format/) · [OGC SensorThings](https://docs.ogc.org/is/23-019/23-019.html)
- Kamu, finans ve uluslararası çalışmalarda başvuru durumu, tedarik sürümü, işlem birleştirme ve faaliyet kaydı örnekleri incelendi. GİB kaynağı Türkiye’deki e-Arşiv Fatura akışına bağlandı. [Open311](https://wiki.open311.org/GeoReport_v2/) · [Open Contracting](https://standard.open-contracting.org/latest/en/) · [ISO 20022](https://www.iso.org/standard/20022-1) · [Stripe Billing](https://docs.stripe.com/billing) · [GİB e-Arşiv Fatura](https://cdn.gib.gov.tr/api/gibportal-file/file/getFileResources?objectKey=arsiv%2Fyardim-kaynaklar%2Finfografikler%2Fpdfs%2Fe_arsiv_fatura.pdf) · [IATI](https://reference.iatistandard.org/en/iati-standard/)
- Keşif, ayrıntı ve uygulama arasındaki geçiş için aşamalı gösterim kullanıldı. Kullanıcı aktarmadan önce çıktıyı ve kabul koşulunu görür. Klavye ve telefon kullanımına uygun yerleşim için W3C’nin diyalog ve erişilebilirlik kılavuzlarından yararlanıldı. [Agent Skills](https://agentskills.io/specification) · [Microsoft Human–AI Interaction](https://www.microsoft.com/en-us/haxtoolkit/ai-guidelines/) · [W3C modal diyalog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) · [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

Sektörel kaynaklar veri ve iş akışlarını araştırmak için referanstır. Katalogdaki özgün yönergeler Stüdyo’nun örnek veriyle başlatılan uygulama üretimine yön verir. Canlı ödeme, bildirim ve dış sistem akışları ilgili proje bağlantılarının kurulmasını gerektirir. Beceri tercihleri tarayıcıda saklanır. Planlama, Ajan ve üretim isteklerine ilgili etkin sektör becerilerinden en fazla ikisi, istem bütçesi içinde eklenir.

## Sektör şablonları

**Şablonlar** sayfasında kategori ve tema seçerek telefon, tablet veya masaüstü önizlemesini açın. **Sektör HTML dosyaları** seçilen kategorinin 50 görünümünü ayrı dosyalar olarak listeler.

Bir şablon veya tema değiştiğinde sektör dosyalarını tekrar üretmek için `node tools/build_sector_themes.mjs` çalıştırın. Dosyalar `templates/sectors/` altında üretilir. Sektör dizini ve Stüdyo aktarımı `python tools/acceptance/sector_themes.py` ile doğrulanır.

**Keşfet** ve **Şablonlar** içindeki **Figma referansları** seçkisini güncellemek için `validation/catalog/envato-mobil-2026.csv` dosyasını düzenleyip `python tools/build_mobile_references.py` çalıştırın.

## Sektör kataloğu

**Keşfet → Sektör kataloğu** 100 sektörde 300 mobil, web ve premium tasarımı gösterir. **Stüdyo’da taslak aç**, seçilen HTML’i ve düzenlenebilir uyarlama isteğini getirir. Önizleme örnek kayıtlarla çalışır. Kullanıcı Stüdyo’dan gönderme işlemini seçtiğinde üretim başlar.

Katalog ve önizleme dosyaları `catalog/sector-studio/` altında bulunur. Tarayıcı akışını `python3 tools/acceptance/sector_studio.py` ile doğrulayabilirsiniz. İş verileri, pilot seçimi ve yayın kararı [mühendislik değerlendirmesinde](validation/catalog/sektor-uygulamalari-muhendislik.md) anlatılır.


### 6.27.7 · Ortak çalışma görünümü
- **Nerede:** `catalog/conversation-shell.css`, `index.html`, `brand/design-system/tokens.json`.
- **Ne yapar:** 1 Aralık 2026 ChatGPT ekran referansına göre açık/koyu ortak kabuk, geniş çerçevesiz sohbet, tek üst başlık ve tek mesaj kutusu; geliştirici/yönetimde düz bölümler. Proje çıktısı yanında açılır.
- **Düzeltmeler:** Gizlenen geçmiş/Radar menüleri görünür popover hostunda kalır; görsel tepsisi aynı URL'yi tekrar göstermez. Eksik kullanım yanıtı tüm ekranı düşürmez; panelde Yenile/Kapat korunur. Kod Ajanı araçları ortak başlık menüsünde açılır.
- **Doğrulama:** `node --test tools/acceptance/v6276-design-race.test.mjs tools/acceptance/v6277-usage.test.mjs`, `node tools/acceptance/v6274.mjs --state-only`, `node tools/acceptance/v6273.mjs --logic`; masaüstü, iPad ve telefon etkileşim incelemesi.


### 6.28.2 · Hesap izolasyonu ve doğrulanmış çalışma alanı

- **Nerede:** Stüdyo sohbeti, proje listesi, bağlantı merkezinden açılan Medya stüdyosu.
- **Ne yapar:** Bekleyen sohbet kaydını, geç gelen proje ve kredi yanıtlarını oluşturuldukları oturumla sınırlar. Aynı kullanıcı yeniden giriş yaptığında proje listesi yenilenir. Görsel projeye kaydedilemediğinde sonuç ve pencere açık kalır.
- **Çalışma düzeni:** 6.27.7–6.28.1 zinciri; tek sohbet ve mesaj kutusu, ayrı geniş tasarım tuvali, Önizleme/Tasarım/Kod kısayolları, bağlantı merkezi ve PR #121 ajan denetimleri birlikte bulunur.
- **Testler:** `node --test server/*.test.mjs` (222), `node tools/acceptance/v6282.mjs --logic` (128), kural kapısı ve telefon/iPad/masaüstü tarayıcı kabulü. [Ayrıntılı kabul kaydı](validation/screens/v6282/README.md).
- **Kural uyumu:** Kök yönerge tüm izin/yayın/test koşulları korunarak 5000 karakterlik okuma sınırına sığdırıldı. İş akışları ve onay kuralları değiştirilmedi.

### 6.28.5 · Tasarımda canlı işlem imleci ve Stüdyo

- **Nerede:** `catalog/design-activity.js` tuval içindeki işlem imlecini; `index.html` içindeki `DesignScene` ve `designRuntime` gerçek isteğin ve öğe değişikliğinin durumunu yönetir.
- **Ne yapar:** Ortak mesaj kutusundan veya tasarım özelliklerinden gönderilen seçili öğe isteğini hazırlanıyor, uygulanıyor, tamamlandı ve hata durumlarıyla gösterir. İmleç öğenin gerçek konumunu izler; durum etiketi dar ekranda seçili metni örtmez. Başarı yalnız metin ve hesaplanan stiller tuvalde doğrulanınca gösterilir; kısa CSS geçişlerinin bitmesi beklenir.
- **Yaşam döngüsü:** Onaylanan seçim, oturum, hesap veya sahne değişince eski yanıt bırakılır. Bekleyen düzenlemeyi atma sorusunda vazgeçildiğinde asıl seçim, elle değişiklikler ve devam eden istek korunur. Aynı seçicinin altında başka bir DOM öğesi oluşursa eski değişiklik ona uygulanmaz. Hareket azaltma tercihi korunur; imleç kaydedilen HTML'e veya vektör çıktısına eklenmez.
- **Ses yolu:** Mevcut **Sesle yaz** ortak mesaj kutusunu doldurur. Gönderilen tasarım isteği aynı seçili öğe ve imleç akışına girer; bu sürüm yeni bir ses sağlayıcısı veya arka planda sürekli dinleme eklemez.
- **Testler:** `node --test server/*.test.mjs` (222), `node tools/acceptance/v6284.mjs --logic` (156); 28 yeni imleç testi, önceki elle düzenleme yarışları, masaüstü/tablet/telefon ve CSS geçişli gerçek tarayıcı kabulü. Seçim değiştirme onayında kabul ve vazgeçme yolları gerçek sahne/tuval işleyicileriyle ayrıca doğrulanır. [Kabul kaydı](validation/screens/v6284/README.md).

### Asistan ve Stüdyo için kişisel model hesabı

Sohbet ve Stüdyo için Gitmapp'in OpenAI hesabı veya kendi bağladığın OpenAI API hesabı seçilir. Metin, kod, ajan, seslendirme ve görsel üretimi doğrudan OpenAI API kullanır. Kişisel bağlantı hata verirse platform hesabına geçilmez. ChatGPT aboneliği API bakiyesi değildir; eski plan OAuth bağlantı uçları `410` döndürür. Önceki şifreli bağlantılar ve geçmiş kayıtlar korunur.

Kurulumda `OPENAI_API_KEY` kullanılır. Sunucunun adresi `https://api.openai.com/v1` olarak sabittir. Eski `AI_KEY`, yalnız `AI_BASE` zaten doğrudan OpenAI adresiyse uyumluluk için okunur; açık ama geçersiz bir `OPENAI_API_KEY` başka anahtara geçiş başlatmaz. `sk-hstgr-`, `sk-ant-`, `sk-or-`, `AIza` ve `lms` gibi başka hizmetlerin anahtarları ağ isteğinden önce reddedilir. `AI_MODEL` boşsa model seçimi gerçek hesap kataloğuna göre yapılır; elle seçilen model sessizce değiştirilmez. Yeni ve mevcut kurulum adımları [ortam kılavuzunda](deploy/ORTAMLAR.md) açıklanır.

Bu sözleşmenin kodu `server/studio-gpt.mjs` ve `server/server.mjs` içindedir. Kontroller: `node --test server/studio-gpt.test.mjs server/openai-policy.test.mjs server/copilot-routing.test.mjs server/admin.test.mjs`. Eski `server/chatgpt-plan.mjs` ve saf Anthropic kayıt dönüştürücüleri üretim girişinde kullanılmaz; abonelik hesabını API anahtarı sayan yeni bir çağrı yolu açmazlar.

### Google Drive dosya seçici

Sohbet ve Stüdyo ek menüsünde **Drive’dan dosya ekle** seçeneği bulunur. Bağlantılar sayfasından da dosya seçip Stüdyo taslağına aktarabilirsin. Google Dokümanlar metin olarak, E-Tablolar ilk sayfanın CSV içeriği olarak alınır. TXT ve CSV dosyaları da seçilebilir.

Google Cloud projesinde Drive API ve Google Picker API etkin olmalı. Web OAuth istemcisine Gitmapp adresini yetkili JavaScript kaynağı olarak ekle. Sunucuda `GOOGLE_CLIENT_ID`, `GOOGLE_CLOUD_PROJECT_NUMBER` ve `GOOGLE_PICKER_API_KEY` değerlerini tanımla. Picker anahtarı tarayıcıya açıktır. Anahtarı Google Picker API ve Gitmapp alan adıyla sınırla. Dosya seçici kullanıcıdan `drive.file` izni ister ve erişim belirtecini yalnız işlem sırasında bellekte tutar.

Dosya okuma kontrolleri için `node --test tools/acceptance/v6295-drive.test.mjs` çalıştırılır.

### Proje asistanı

Sol menüden veya Sohbet, Kodlama ve Tasarım ekranlarındaki çalışma modu seçicisinden açılır. Açık projedeki son istek, son yanıt, hata, kuyruk ve onay durumunu gösterir. Önizleme denetimi çalıştığında güncel çıktının bulgularını getirir. Planla, Tasarım öner ve Geliştir seçili sohbetin taslağına düzenlenebilir bir istek ekler. Gönderilen istek mevcut asistanın araç ve onay akışını kullanır. Çıktı varsa önizleme ve tasarım tuvali aynı projede açılır. Tarayıcı doğrulaması için `tools/acceptance/v6301-project-assistant.mjs` çalıştırılır.

## Kaynaklı uzmanlık ve araştırma

| Nerede | Ne yapar | Testler |
| --- | --- | --- |
| `server/expertise.mjs` ve `server/expertise/catalog.json` | Teknik bulguyu kaynağına bağlar, araştırmadan katman adayları çıkarır ve onaylı önerileri bağımlılık sırasıyla projeye ekler. | `node --test server/expertise.test.mjs server/skills.test.mjs` |
| `server/design-intelligence.mjs` | Tasarım bağlamı seçildiğinde sektör örneğini, görsel yönü, bileşenleri ve çıktı biçimine uygun teknolojiyi önerir. | `node --test server/design-intelligence.test.mjs server/expertise.test.mjs server/skills.test.mjs server/code-agent.test.mjs` |

`GET /api/expertise` paketleri, sekiz katmanı, kaynak adreslerini ve belgelerde gözlenen bulguları döndürür. Çözümlemede her becerinin `guidance` değeri Gitmapp'e özgü bir tasarım önerisidir. `POST /api/expertise/resolve` model kullanmadan tam becerileri, kaynakları, onaylı araştırma sürümlerini ve aktarılacak metni verir. Örneğin:

```json
{"prompt":"Satıcı stoklarını sevkiyat API'siyle bağla","selection":["marketplace/database","distribution/api"],"budget":4800}
```

`selection` bir paket kimliğiyle sekiz katmanı, `paket/katman` ile ilgili katmanı ve önkoşullarını getirir. Varsayılan `auto` proje amacı ve istek metnini Türkçe/İngilizce terimlerle eşleştirir. Her kök ve önkoşulları bütçeye birlikte sığmalıdır. Sığmayan kökler `omitted` alanında bildirilir. Normal Stüdyo plan ve üretim çağrıları kendi çıktı biçimleriyle çalışır. `settings.expertise` aynı seçim biçimini veya kapatmak için `false` kabul eder. Açık bir eski beceri/modül seçimi, kullanıcı ayrıca uzmanlık istemedikçe önceliklidir. Örneğin `{"skills":["plan-crm"],"expertise":["distribution/api"]}` iki sistemi birlikte kullanır.

`design-intelligence/interface` ve öneri karakter bütçesine sığdığında `designPlan` alanı çözümleme, Stüdyo plan/üretim ve Kod Ajanı sonuçlarında yer alır. `template` mevcut sektör kataloğundaki örneğin kimliğidir. Örneğin `{"prompt":"Liquid Glass otel web sitesi","kind":"site"}` isteği `94-web` önerir. Tasarım önceliği, teknoloji seçimi ve çıktı kapsamı [Design Intelligence Engine belgesinde](docs/DESIGN-INTELLIGENCE.md) açıklanır.

Stüdyo’nun `POST /api/ai/plan` çağrısı `collaborative: true` ile düzenlenebilir planın yanında karar gerekçelerini, varsayımları, planlanan kontrolleri ve varsa netleştirme sorusunu döndürür. Son düzenlenmiş plan, açık onaydan sonra mevcut veya yeni projenin üretim çağrısına taşınır. [Stüdyo planlama ve yol haritası denetimi](docs/STUDYO-PLANLAMA.md)

**Yeni araştırma.** Yönetici oturumuyla aşağıdaki çağrıları sırayla kullan:

1. `POST /api/admin/expertise/research` için `{"package":"short-video","source":"pt-arch"}` gönder. Sunucu katalogdaki sabit HTTPS adresini okur. Başka bir herkese açık belge için aynı uçta `package, url, title, text` gönderilebilir. Bu durumda adres atıf olarak saklanır; kaynağın getiriliş biçimi `provided` olarak görünür.
2. Yanıttaki `findings` alanını incele. Başlık, adres, alınma zamanı, normalize metnin SHA-256 özeti, eşleşen kısa alıntı ve metindeki konumu SQLite'ta saklanır. Aynı paket, adres ve içerik tekrar geldiğinde aynı kayıt döner. Belge değişirse yeni kayıt açılır. Uygun cümle bulunmazsa kayıt boş bulgu listesiyle döner. `GET /api/admin/expertise/research` son 100 kaydı, `GET /api/admin/expertise/research/:id` ayrıntıları verir.
3. `POST /api/admin/expertise/research/:id/review` ile örneğin `{"layer":"scaling","guidance":"Dönüştürme işçilerinin sayısını bekleyen video işlerinin yaşına göre ayarla."}` gönder. Öneriyi destekleyen alıntıyı ve belgeyi önce karşılaştır. Motor tanıdığı kavram ve katman için bir Türkçe öneri taslağı da oluşturur. İncelediğin taslağı aynen seçmek için `guidance` yerine `"useDraft":true` gönder. Onaylayan kişi kaydedilir. Kaynak metni çalıştırılmaz; proje bağlamına yalnız incelenmiş öneri girer. Katman başına her adresin son onaylı sürümü dikkate alınır. En yeni 32 adres arasından isteğe sözcük eşleşmesiyle en yakın iki öneri aktarılır.
4. Yeni sektör (örneğin oyun) için kataloğa bir paket, anahtar ifadeleri, sekiz katmanın önerileri ve dayanaklarını ekle. Bir katmana başka bir paketin becerisini önkoşul yapmak için paket düzeyinde örneğin `"requires":{"operations":["distribution/api"]}` tanımla. Eksik kimlik ve bağımlılık döngüsü başlatmada yakalanır.

Araştırma ve çözümleme yerel kurallar ve SQLite ile çalışır. Bir Stüdyo planı ya da üretimi başlatmak mevcut sağlayıcı ve kredi akışını kullanır.

### Çalışma alanında araç kutusu

Sohbet, Kodlama ve Tasarım ekranlarında **Araç kutusu** düğmesi sağ paneli açar. Bir aracı tutamacından üst veya alt satıra sürükle. Geri almak için açık panele veya araç kutusu düğmesine bırak. Dokunmatik ekranda ve klavyeyle aynı işlem aracın konum listesinden yapılır. Panel genişliğini kenarından, ok tuşlarıyla veya genişlik düğmesiyle ayarlayabilirsin. Sabitlenen panel geniş ekranda kendi sütununu kullanır. Yerleşimler aynı cihazda her hesap ve mod için ayrı saklanır.

Regresyon testi mevcut yerel CDN dosyalarıyla `node tools/acceptance/v6291-workspace.mjs` üzerinden çalışır. Bu senaryo `v6302-toolbox.mjs` kontrollerini de yürütür.


### Studio canlı çıktı ve tasarım atölyesi (v6.33.14)
Nerede: Stüdyo geliştirici sohbetinde üretilen uygulama sonucu ve Tasarım paneli.
Ne yapar: Gelen biçimlendirilmiş HTML parçasını betiksiz, ağsız iframe'de gösterir; tamamlanan taslağı yerel etkileşimle sunar. Atölye katman, özellik ve içerik panellerini ayırır. Gerçek API bağlantıları için normal önizleme kullanılır.
Testler: `node --test server/studio-live.test.mjs`; tam kapı `node --test server/*.test.mjs` ve `node tools/rules-check.mjs`.

## Spectrum motoru (6.45.0)

Birleşik 6.51.0 adayı: [kaynak/PR denetimi](docs/SPECTRUM-MASTER-DEVELOPMENT.md), [kabul, performans ve sınır raporu](validation/spectrum/README.md). İlk ziyarette Spectrum ana sayfası açılır; açık sohbet tercihi ve yenilenen sekmenin çalışma devamı korunur. Paket PR'ları #205–#210, birleşik inceleme #211; canlı yayın yapılmadı.

- **Nerede:** `spectrum/theme.js`, `motion.js`, `tokens.css`, `components.css`.
- **Ne yapar:** mevcut GitmappAppearance seçimini izler; yeni kabuk bileşenleri için bağımsız token ve sınıflar sunar. `[data-spectrum-light]` yüzeylerinde tek rAF ile fare ışığını günceller; azaltılmış hareket, görünmeyen sekme, dokunmatik ve cleanup desteklenir. Iframe içine erişmez. Eski CSS modülleri kaldırılmadı.
- **Testler:** `node --test tools/acceptance/spectrum-engine.test.mjs`; sunucu ve kural kapısı. Görsel ekran yenilemesi ayrı pakettir.

## Spectrum ana sayfa ve keşif (6.46.0)

- **Nerede:** `spectrum/discovery.css`, `discovery.js`, HomePage ve katalog bileşenleri.
- **Ne yapar:** Firefly referanslı yeni yaratım girişi; bağımsız başlık ve galeri kartları; Keşfet/şablon/tema/beceri ve yeni Efektler koleksiyonu. Efekt seçimi mevcut düzenlenebilir beceri isteğine aktarılır, otomatik üretim başlatmaz. Eski genel başlık/form kuralları yalnız yeni `data-spectrum-owned` alanlarından dışlandı; kullanılmayan modül silinmedi. Giriş yapılmış hesaplarda `#ana` otomatik Stüdyo yönlendirmesi kaldırıldı.
- **Testler:** `GIT8_CDN_DIR=<sabit React varlıkları> GIT8_CHROMIUM=<Chromium> node tools/acceptance/spectrum-discovery.mjs`; ekranlar `validation/screens/spectrum-discovery`.

## Akıllı yan menü (6.48.0)

- **Nerede:** `spectrum/sidebar.js`, `sidebar.css`, App gezinme alanı.
- **Ne yapar:** mevcut hesabın projeleri, geçmişi ve rolüne açık sayfaları Türkçe normalize aramayla birleştirir. Arama kalıcı saklanmaz; hesap değişiminde eski sorgu gösterilmez. Ok tuşları ve Escape desteklenir. Proje açma hesabın mevcut yetki ve geç kalan yanıt korumasını kullanır. Varsayılan gezinme, sabitleme ve mobil menü korunur.
- **Testler:** `node --test tools/acceptance/spectrum-sidebar.test.mjs`; `spectrum-sidebar.mjs` tarayıcı kabulü.

## Magic Workspace (6.49.0)

- **Nerede:** `spectrum/workspace.js`, `workspace.css`, Studio çıktı alanı.
- **Ne yapar:** Spectrum başlangıç ve çıktı gezinmesi; aynı proje ve mesaj kutusunda canlı önizleme, tasarım, kod ve Formlar. Yeni Formlar statik kaynak belgeden alan etiketini/türünü/zorunluluğunu çıkarır; form değerlerini okumaz, kaynak betiklerini çalıştırmaz, veri göndermez. JavaScript ile açılan formlar canlı önizlemede denenir. Tasarım motoru ve önizleme sandbox izinleri korunur.
- **Testler:** `tools/acceptance/spectrum-workspace.mjs`; mevcut workspace durum testleri. Gerçek dış site tarayıcısı veya ayrı kod çalışma ortamı eklenmedi.

## GPT-6.2 Sol sağlayıcı sözleşmesi (6.47.0)

- **Nerede:** `server/model-policy.mjs`, ortak `resolveRoute`/`postChat`, Stüdyo model menüsü.
- **Ne yapar:** mevcut sağlayıcı kataloğunda sunulan `gpt-6.2-sol` veya `openai/gpt-6.2-sol` kimliğini tam seçer. `settings.reasoningEffort` için default/low/medium/high/xhigh/max; OpenAI Chat Completions ve ChatGPT Responses ile OpenRouter biçimleri ayrı eşlenir. Yanıt uzunluğu ayrı kalır. Eski model tercihi veya platform varsayılanı değiştirilmez. Model/hesap yoksa sessiz model değişimi yapılmaz.
- **Testler:** `node --test server/model-policy.test.mjs server/copilot-routing.test.mjs server/chatgpt-plan.test.mjs`; tam sunucu ve kural kapısı. Canlı sağlayıcı testi ayrıca gerekir.
- **Kaynak:** [OpenAI model belgesi](https://developers.openai.com/api/docs/models/gpt-6.2-sol) ve [reasoning rehberi](https://developers.openai.com/api/docs/guides/reasoning).

## Kod Ajanı uzmanlık bağlamı (6.50.0)

- **Nerede:** `server/code-agent.mjs`, mevcut `server/expertise.mjs`; Kod Ajanı görev kutusu.
- **Ne yapar:** kaynaklı uzmanlık motorunun en fazla 4800 karakterlik bütün beceri/prerequisite paketini kullanır. Yalnız incelemeden geçmiş araştırma ekleri aktarılır. Kaynaklar/digest ve sığmayan beceriler sonuca yazılır. Yeni kaynak indirip çalıştırmaz veya izin eklemez. `expertise:false` kapatır; açık paket/katman listesi otomatik seçimi geçersiz kılar. `POST /api/agent/runs` ve geliştirme oturumu oluşturma bu alanı kabul eder. Oturum seçimi eklemeli `agent_sessions.expertise_selection` alanında korunur; devam mesajları aynı seçimi kullanır. Yeni seçim için yeni oturum açılır.
- **Testler:** `node --test server/code-agent.test.mjs server/code-agent-lifecycle.test.mjs server/expertise.test.mjs`.
- **PR ilişkisi:** #180 kataloğu ve #87 pilotu incelendi; ikinci bir beceri motoru eklemek yerine güncel develop içindeki onaylı kaynak motoru yeniden kullanıldı. Bu PR diğer açık PR işlevlerinin bütünüyle taşındığı iddiasında bulunmaz.


## Tasarım kütüphanesi

- **Nerede** — Keşfet veya Şablonlar üzerinden `#tasarim-kutuphanesi`. Ürün referansları, kaynaklar ve örnek veriler `catalog/design-library/data.js` içinde.
- **Ne yapar** — 50 uygulama ve 50 web sitesi örneği on iş akışına dağılır. Canlı önizleme, cihaz seçimi ve Stüdyo aktarımı çalışma verilerini birbirinden ayırır. HTML indirme örnek görselleri dosyaya katılır.
- **Testler** — Sabit React ve htm dosyalarını içeren bir `BROWSER_LIB` diziniyle `python3 tools/acceptance/v6590.py` çalıştırın. `--capture` gerçek örneklerden WebP kapakları yeniler. Eski şablonlar için `python3 tools/acceptance/catalog_previews.py --covers --only mimari forma sofra` komutu kullanılabilir.

### Açılışta ışık ve istem odağı

- **Nerede** — Ana sayfa, ilk sohbet ve yeni çalışma `OpeningField` bileşenini kullanır. Görünüm `spectrum/opening-field.css`, çizim `spectrum/opening-field.js`, renkler `spectrum/tokens.css` içindedir.
- **Ne yapar** — İnce noktalar istem çevresinde birikir. Fareyle aydınlanır ve fare ayrıldığında başlangıç tonuna döner. Durulduğunda çizim bekler. Azaltılmış harekette sabit görünür.
- **Testler** — Sabit tarayıcı bağımlılıklarını `BROWSER_LIB` ile gösterip `python3 tools/acceptance/v6610.py` çalıştırın.

## Point & Build (6.59.0)

### Nerede

Stüdyo › Önizleme › Öğe seç ve Tasarım tuvali. Panel ve efektler `spectrum/element-tools.js`, görünüm `spectrum/element-tools.css` dosyasında (v6.108.0: tıklayınca açılır; taşı, boyutlandır, sağa sabitle; Stil/Hareket/Efekt sekmeleri).

### Ne yapar

Tuvaldeki öğeyi tanır, ona uygun efekt ve yerleşim örneklerini gösterir. Örneği tuvalde dene, seçtiğinde taslağa uygula. Pencereyi sürükleyebilir veya ok tuşlarıyla taşıyabilirsin. Seçili öğe için bir istek hazırlayabilir, Tasarım’daki ayrıntılı özelliklere geçebilirsin.

### Testler

`GIT8_CDN_DIR=/path/to/vendor GIT8_CHROMIUM=/path/to/chromium node tools/acceptance/v6590-element-tools.mjs`.

## Stüdyo Web Referansı (6.60.0)

### Nerede

Stüdyo › Çalışma alanı › Web. Panel `spectrum/web-reference.js` dosyasında, sayfa okuma ucu `server/web-reference.mjs` dosyasında.

### Ne yapar

Herkese açık bir sayfanın okunabilir bölümlerini, görünen kontrollerini ve bağlantılarını gösterir. Bölüm veya metin seçerek özet, işlev analizi, tasarım incelemesi ya da projeye uyarlama isteği hazırlayabilirsin. Web paneli sayfanın okunabilir HTML’ini kullanır. Etkileşimli sayfayı özgün sekmede açabilirsin.

### Testler

`node --test server/web-reference.test.mjs server/depo.test.mjs` ve `GIT8_CDN_DIR=/path/to/vendor GIT8_CHROMIUM=/path/to/chromium node tools/acceptance/v6600-web-reference.mjs`.

## Mobil çalışma alanı (6.61.0)

### Nerede

Ana sayfa, Sohbet ve Stüdyo. Mobil yerleşim `spectrum/mobile-workspace.css` dosyasında.

### Ne yapar

İstem alanını tek satırda tutar. Telefonda Önizleme, Web ve Tasarım sekmeleri doğrudan açılır. Diğer görünümler, çalışma ayarları ve cihaz ölçüleri menülerde bulunur. Cihaz ölçüsü veya sekme değiştiğinde önizlemedeki form girdileri korunur. [Mobil kullanım ve kaynaklar](docs/MOBIL-KULLANIM.md).

### Testler

`GIT8_CDN_DIR=/path/to/vendor GIT8_CHROMIUM=/path/to/chromium node tools/acceptance/v6610-mobile-workspace.mjs`.

## Canlı Web Explorer ve Sihirli Yakalama (6.71.0)

### Nerede

Sağda açılan Web Paneli (`Ctrl/⌘+Shift+B`) › Canlı Web sekmesi. Arayüz `spectrum/right-web-panel.js` ve `spectrum/right-web-panel.css` dosyalarında, sunucu vekili ve derin yakalama motoru `server/web-explorer.mjs` dosyasında, Tasarım DNA politika kuralları `server/design-policy.mjs` dosyasındadır.

### Ne yapar

Herkese açık bir web sitesini SSRF korumalı sunucu vekiliyle (`POST /api/explorer/live`) sağ Explorer içinde canlı açar; tıklanan alt sayfaları gezinme köprüsüyle takip eder. Sihirli Yakala (`POST /api/explorer/capture`) çerçevede renkli ışık süzmesiyle sayfanın HTML, gömülü CSS, yazı tipi, `@keyframes` efekt, güvenli UI script, buton, SVG ikon ve yerelleştirilmiş görsellerini çıkarır; mobil uyumluluğu ölçer ve gerekirse tek tıkla mobil uyumluya çevirir. Renk paleti, stil, bölüm ve ikonlar seçici olarak incelenip doğrudan kaydedilerek Stüdyo'ya ve yapay zekâ tasarım bağlamına (`designProfile`) aktarılır; gezilen sayfalar `POST /api/explorer/bundle` ile tek dosyada çalışan çok-sayfalı proje olarak birleştirilebilir.

**Tek tasarım referansı:** Canlı Web’de **Tasarım seç** ile bir galeri görseline veya sayfa bölümüne dokun. Galeri görselinin piksel verisi ya da seçilen HTML bölümünün ölçümleri alınır. Ekran görüntüsü ayrıca dosyadan eklenebilir. Proje türünü ve amacını yaz. **Üretimi başlat** ile Stüdyo’da çalışmayı başlatabilir veya **İsteği düzenle** ile taslağı açabilirsin. Görsel destekli model referansı inceleyerek özgün, düzenlenebilir bir tasarım üretir. Çalışma günlüğündeki **Tasarım kararları ve beceriler** bölümü üretime eklenen tasarım yönünü ve becerileri gösterir. Dosya bulgularını çalışma günlüğünden ve gerçek önizleme ölçümünü Tasarım denetimi bölümünden açabilirsin. Referans açık projenin isteğine eklenir ve sürüm geçmişi korunur. Gönderilmemiş bir istek veya ek varsa önce taslağı gözden geçirebilirsin.

### Testler

`node --test server/web-explorer.test.mjs server/design-policy.test.mjs` ve `node tools/rules-check.mjs`.

## Sihirli Kesim (6.107.0)

### Nerede

Web Paneli › Canlı Web › **Tasarım seç**. Sayfadaki seçici ve sürükleme köprüsü `server/web-explorer.mjs` (`explorerBridgeScript`), parçaya çevirme motoru ve uç noktası `server/magic-cut.mjs`, arayüz `spectrum/right-web-panel.js` ve `spectrum/right-web-panel.css` dosyalarındadır.

### Ne yapar

Seçilen bölümün ağacını; hesaplanmış stilleri (tarayıcı varsayılanları ve ebeveynden gelen değerler ayıklanmış), `::before`/`::after`, kullanılan `@keyframes` ve `@font-face` kuralları, görsel ve satır içi SVG'lerle birlikte okur. `POST /api/magic-cut/part` bu ağacı kendi içinde çalışan, kapsamlı CSS'li tek bir HTML parçasına (`<section data-gm-part>`) çevirir. Yapay zekâ kullanmaz ve kredi düşmez. Üç mod vardır. **İlham** (varsayılan) düzeni, boşlukları ve hareketi taşır; metinleri, görselleri, logoyu ve fontu yer tutucuya çevirir. **Düzen** gri iskelet üretir. **Birebir** her şeyi taşır ama yalnız kullanıcının Core Sites'ta doğruladığı alan adlarında açılır (`GET /api/magic-cut/access`); şifre veya kart alanı olan bölümler birebir kopyalanamaz. Script, olay öznitelikleri, `javascript:` adresleri ve dış SVG bağlantıları atılır. Önizleme `sandbox=""` iframe'de çalışır. Bölüm tıklanınca sarı kesik çizgiyle kesilir ve önizleme kutusuna uçar; fareyle sürüklenip Stüdyo sahnesine bırakılırsa doğrudan sahneye düşer. **Sahneye al** parçayı Stüdyo önizlemesine yükler ve projeye uyarlama isteğini istem kutusuna yazar. Her kesim `magic_cuts` tablosuna kaynak alan adı, yol (sorgu dizesi olmadan), mod ve sonuçla kaydedilir.

### Testler

`node --test server/magic-cut.test.mjs server/web-explorer.test.mjs` ve `node tools/rules-check.mjs`.


## Büyük HTML Bağlam Uyarlama ve Önizleme Araç Çubuğu İyileştirmesi (6.84.0)

### Nerede

Sunucu tarafında `server/html-context.mjs` (ve `server/server.mjs` içindeki `/api/ai/generate`, `/api/ai/plan`, `/api/ai/review`, `/api/ai/copilot` uç noktaları, `server/web-explorer.mjs`, `server/prompts.mjs`); arayüz tarafında `index.html`, `catalog/workspace-focus.css`, `catalog/claude-code-shell.css`, `catalog/reference-controls.css`, `spectrum/right-web-panel.css` ve `spectrum/touch-gestures.css`.

### Ne yapar

Web’den yakalanan 400 KB–1,5 MB arası büyük HTML tasarımlarının yapay zekâ uç noktalarında `HTML çok uzun` hatasıyla düşmesini önler: sunucu `MAX_PROJECT_HTML` (1,5 MB) sınırına kadar HTML kabul eder, seçilen dil modelinin bağlam penceresine göre (Gemini, Claude/GPT-5/6+, DeepSeek/diğerleri) büyük base64 veri URI’lerini, gömülü CSS/SVG/JSON/script bloklarını ve dokunulmayan orta gövde dilimlerini kayıpsız yer tutucularla özetler, yama/üretim yanıtından sonra tüm blokları birebir geri doldurur. Önizleme araç çubuğundaki menü/metin çakışmasını giderir; Tasarım DNA kontrollerini `Önizleme işlemleri (⋯)` menüsüne taşır ve iş bittiğinde veya tek tıkla “DNA modunu kapat” eylemiyle kapatılabilir hâle getirir.

### Testler

`node --test server/html-context.test.mjs server/web-explorer.test.mjs server/prompts.test.mjs` ve `node tools/rules-check.mjs`.


## Parmak Hareketleri, Serbest Taşınabilir Alanlar ve Geniş Stüdyo/Tasarım UX (6.73.0)

### Nerede

Uygulama kabuğu (`index.html`), dokunmatik hareket motoru (`spectrum/touch-gestures.js`, `spectrum/touch-gestures.css`), Sihirli Prompt (`spectrum/magic-prompt.js`), Öğe Düzenleyici (`spectrum/element-tools.js`), Sağ Web Paneli (`spectrum/right-web-panel.js`) ve Çalışma Alanı Bölücüsü (`catalog/workspace-toolbox.js`).

### Ne yapar

Sol kenardan sağa kaydırarak sol menüyü açar, sola kaydırarak kapatır; sağ kenardan sola kaydırarak Tasarım Denetçisi veya Sağ Web Paneli’ni açar, sağa kaydırarak kapatır. Sol menü, mobil çekmece, Sağ Web Paneli ve Tasarım Özellikler paneli sürüklenerek genişletilip daraltılabilir. İki parmakla yatay kaydırma sayfalar veya Stüdyo sekmeleri arasında geçiş yapar (`Alt+Shift+Ok` klavye karşılığıyla); Tasarım ve Önizleme tuvalinde iki parmakla yakınlaştırma ve dışa açarak tam ekrana genişletme çalışır. Tüm taşınabilir alanlar (Sihirli Prompt, Öğe Düzenleyici, Tam Ekran Kontrol Çubuğu, Pilot, Araç Kapsülü, Seçici, Sihirli İmleç, Rehber) kenar kilidi olmadan ekranın her yerine serbestçe sürüklenir ve iframe sürükleme korumasıyla korunur. Stüdyo ve Tasarım araç çubukları sadeleştirilerek tuvale daha geniş alan açılır.

### Testler

`node --test tools/acceptance/v6730-gestures-workspace.test.mjs tools/acceptance/v6630-antigravity-dna.test.mjs` ve `node tools/rules-check.mjs`.


## Antigravity Kod Alanı, Çoklu Kaynak Klasör Ağacı ve Genişletilebilir Sunucu / Hostinger / Mail Çalışma Alanı (6.74.0)

### Nerede

- **Kod & İnceleme Alanı:** `spectrum/code-workspace.js`, `spectrum/code-workspace.css` (Stüdyo › **Kod** ve **Değişiklikler** sekmeleri).
- **Sunucu, Hostinger & Mail Alanı:** `spectrum/server-workspace.js`, `spectrum/server-workspace.css` (Stüdyo › **Sunucu** sekmesi ve Sağ Yan Panel › **Sunucu** sekmesi).
- **Sunucu Modülü:** `server/hosting-workspace.mjs` (`GET/POST/DELETE /api/me/servers`, `POST /api/me/servers/:id/test`, `GET/PUT/DELETE /api/me/servers/:id/files`, `POST /api/me/servers/:id/deploy-app`, `GET /api/me/servers/:id/deployments`, `GET /api/me/hostinger/overview`, `GET /api/me/hostinger/dns`, `GET/PUT/DELETE /api/me/mail-config`, `POST /api/me/mail-config/:id/test`, `GET /api/me/github/tree`, `GET /api/me/github/file`).

### Ne yapar

Stüdyo üst çubuğunu 5 ana bölüme (**Önizleme, Kod, Tasarım, Web, Sunucu**) sadeleştirir; her bölüm kendi yerel araç çubuğunu içinde taşır ve ikincil görünümler tek düzenli menüde toplanarak ikon/menü yorgunluğunu azaltır. Kod alanı Antigravity düzeniyle satır içi kırmızı/yeşil fark inceleme, katlanabilir satır blokları (`+10` / `+N satır daha`), canlı kod düzenleme, dosya içi arama ve tam ekran görünümü sunar. Sağ şeritteki Değişiklikler ve Klasörler görünümü, projenin sanal klasör yapısını (`index.html`, `styles/main.css`, `scripts/app.js`, `assets/`), bağlı GitHub deposu ağaçlarını ve Hostinger/özel sunucu dosyalarını hangi depoda/klasörde olduklarını gösteren konum rozetleriyle listeler. Genişletilebilir ve tam ekran destekli Sunucu alanı, şifreli sunucu ve SMTP/IMAP mail profilleri, canlı Hostinger plan/site/DNS inceleme, tek tıkla uygulama kurulumu, canlı SMTP deneme e-postası, otomatik MX/SPF/DMARC DNS tablosu ve yerleşik AI Sunucu Asistanı sağlar.

### Testler

`node --test server/hosting-workspace.test.mjs` ve `node tools/rules-check.mjs`.


## Zarif Google Gemini Renk Uyumu ve Gece/Gündüz Yüzey Sistemi (6.76.0)

### Nerede

- **Gemini Palet & Kök Token Köprüsü:** `spectrum/tokens.css` (`:root[data-spectrum]` ve `:root[data-spectrum="light"]`).
- **Uygulama Geneli Yüzey Uyum Katmanı:** `spectrum/gemini-harmony.css` (kabuk stil zincirinin en sonunda yüklenir; üretilen proje iframe’lerine dokunmaz).
- **Kaynak Bileşen Temizliği:** `index.html`, `spectrum/antigravity-dna.css`, `spectrum/right-web-panel.css`, `spectrum/code-workspace.css`, `spectrum/server-workspace.css`, `spectrum/envato-showcase.css`, `spectrum/welcome-auth.css`, `skills/core.css`, `skills/erp.css`, `catalog/design-library/library.css`.

### Ne yapar

Uygulama genelindeki eski sıcak/çamurlu gri sızıntılarını (`--workspace-float` / `--clean-night-*` kök çözümleme uyumsuzluğu ve sabit koyu gri kuralları) giderir. Tüm ekranlar (Eylem merkezi, Git8 bildirimleri, Projeler, Stüdyo, Sohbet, Bağlantılar, Şablonlar, Beceriler, Core, ERP, Raporlar, Yönetim, açılır pencereler, diyaloglar ve bildirimler) için 5 kademeli zarif Google Gemini gece/gündüz yüzey merdiveni ve Material 3 tonlu safir vurgu paleti sunar. Tüm metin, simge kutusu (`.tile`) ve düğme renk çiftleri WCAG AA+ (≥ 4.5:1) kontrastını sağlar; üretilen uygulama önizlemelerinin kendi teması ayrı kapsamda korunur.

### Testler

`node --test tools/acceptance/v6760-gemini-harmony.test.mjs tools/acceptance/v6630-antigravity-dna.test.mjs tools/acceptance/v6740-code-server-workspace.test.mjs` ve `node tools/rules-check.mjs`.


## Hostinger VPS Otomatik Deploy, Domain ve SSL Sistemi (6.90.0)

### Nerede

- **VPS Kurulum Betiği:** `scripts/setup-hostinger-vps.sh` (Docker, Docker Compose, Caddy ve systemd üzerinde çalışan `/opt/gitmapp-agent/server.js` kurulumu).
- **Sunucu Modülü:** `server/hostinger-deploy.mjs` (`POST /api/deploy/hostinger`, `GET/PUT /api/deploy/hostinger/config`, `GET /api/deploy/hostinger/script`).
- **Arayüz Bileşeni:** `index.html` (`PublishDrawer` çekmecesi ve Stüdyo sağ üstteki **Canlıya Al** düğmesi).

### Ne yapar

Gitmapp'in ürettiği projeleri tek tıkla kullanıcının Ubuntu tabanlı Hostinger VPS sunucusuna otomatik olarak yayınlar, alan adını bağlar ve Caddy üzerinden sıfır ayar ile Let's Encrypt SSL sertifikası alır. Kullanıcı **Canlıya Al (Publish)** çekmecesinde Hostinger VPS IP adresi, Agent URL / Webhook Secret, alan adı ve Supabase `.env` bilgilerini girer (sırlar `encKey`/`decKey` ile şifreli saklanır); Hostinger DNS Zone için tek gerekli `A Kaydı -> VPS IP` bilgisini görür. **Yayınlamayı Başlat** tıklandığında önce proje GitHub'a aktarılır, ardından HMAC-SHA256 imzalı istekle VPS ajanı tetiklenir ve Docker build + Caddy SSL adımları canlı SSE loglarıyla gösterilerek tıklanabilir `https://{domain}` bağlantısı sunulur.

### Testler

`node --test server/hostinger-deploy.test.mjs` ve `node tools/rules-check.mjs`.


## Dot Orkestrasyon Çekirdeği, Etkileşimli İmleç ve Yenilenen Arayüz (6.94.0)

### Nerede

- **Orkestrasyon Çekirdeği:** `server/dot-brain.mjs` (`buildDotSystemContext`, `buildDotSovereignPrompt`, `parseSovereignReply`, `runDotChatWithFailover`, `verifyLiveUrl`, `DOT_TOOL_CATALOG`) ve `server/dot.mjs` (`GET /api/admin/dot/context`, `POST /api/admin/dot/verify-live`, yükseltilmiş `POST /api/admin/dot/chat`).
- **Etkileşimli İmleç Köprüsü & Arayüz:** `spectrum/dot-bridge.js`, `spectrum/dot.js`, `spectrum/dot.css`, `spectrum/tokens.css`.

### Ne yapar

Dot'u Gitmapp'in canlı sistem hafızasına (bağlantılar, modeller, 70+ beceri, şablonlar, yayın durumu ve aktif ekran) bağlar; teknik, açıklayıcı veya öğretici tonda yanıt üretmesini ve birincil dil modeli kesilirse yedek modele otomatik geçerek kesintisiz devam etmesini sağlar. Etkileşimli İmleç Köprüsü (`GitmappDotBridge`) Dot'un sayfalar arasında görünür imleçle gezinmesine, öğeleri vurgulamasına ve insan onaylı Canlıya Al çekmecesini açmasına olanak tanır; `verify-live` ile yayındaki `https://` adreslerinin HTTP/SSL sağlığı doğrulanır. Dot penceresi ferah esnek mesaj akışı, sağa tam boy sabitleme (dock), yüksek kontrastlı balon ayrımı ve `⚡ Auto / ✓ Onaylı` kip anahtarıyla yenilenmiştir.

### Testler

`node --test server/dot-brain.test.mjs server/dot.test.mjs` ve `node tools/rules-check.mjs`.



Dot bağlantı tanısı (`server/dot-connection-diagnostics.mjs`), bağlantı ve sağlayıcı durumunu sınıflandırır. Gmail gelen kutusu okumasında kullanılır. Testler için `node --test server/dot-connection-diagnostics.test.mjs server/dot-mail.test.mjs` çalıştırılır.


## Kişisel Ajan Stüdyosu, 3B Mobil Sahne, A2UI Kataloğu ve Nano Banana Kimlik (7.6.0 · Faz 1)

### Nerede

- **A2UI Kataloğu ve Keşif Motoru:** `server/a2ui-catalog.mjs` (`A2UI_CARD_TYPES`, `AGENT_ATMOSPHERES`, `READY_AGENT_PACKS`, `normalizeA2UISurface`, `buildDiscoveryPlan`) ve `server/dot-factory.mjs` (`POST /api/dot-factory/discover`, `GET /api/dot-factory/agents/:id/suggestions`, A2UI çıktılı `/speak` ve eklemeli `dot_agents` şema genişletmesi).
- **Görsel Ön Ayarlar:** `server/gemini-image.mjs` (`mascot3d`, `sticker`, `appicon`, `atmosphere` Nano Banana stilleri).
- **Mobil 3B Arayüz & Sihirbaz:** `spectrum/agent-mobile-3d.js`, `spectrum/agent-mobile-3d.css`, `spectrum/dot-factory.js`, `spectrum/dot-factory.css`.

### Ne yapar

Kullanıcıların 4 adımlı İhtiyaç Sihirbazı (`POST /api/dot-factory/discover`) ile kendi kişisel ajanını tasarlamasını veya 6 hazır paketten birini seçip kurulumda 3B atmosferini, Google/CRM/ERP/Web bağdaştırıcılarını ve Nano Banana görsel kimliğini canlı şekillendirmesini sağlar. Canlı 3B sahne ses seviyesine göre reaktif küre ve bağlantı sinir hatları çizer; e-posta özetleri, notlar, görseller, modüller, proaktif öneriler ve insan onaylı anlık web önizlemeleri 3B perspektifli A2UI kart destesinde sunulur.

### Testler

`node --test server/a2ui-catalog.test.mjs server/dot-factory.test.mjs server/gemini-image.test.mjs` ve `node tools/rules-check.mjs`.


## Kişisel Ajan Bulut Sürekliliği, Mobil PWA/QR ve Çift Yönlü Beceri Öğrenme (7.6.0 · Faz 2)

### Nerede

- **Bulut Motoru, Zamanlayıcı ve Kurulum Paketleri:** `server/personal-agent-cloud.mjs` (`ROUTINE_KINDS`, `anonymizeSkillPattern`, `buildPublishedWebPageHtml`, `buildStandaloneLauncherHtml`, `buildAgentPwaManifest`, `registerPersonalAgentCloud`).
- **Onaylı Canlı Yayın & PWA Bildirimleri:** `server/dot-factory.mjs` (`onApproveAction`), `server/server.mjs`, `manifest.webmanifest`, `sw.js`.
- **Arayüz:** `spectrum/agent-cloud-mobile.js`, `spectrum/agent-cloud-mobile.css`, `spectrum/dot-factory.js`.

### Ne yapar

Her kişisel ajanı 7/24 çalışan zamanlı bulut rutinleriyle (`dot_agent_routines`, `dot_agent_runs`) yönetir, Ajan Merkezi (`#ajanlar`) ile eşitler, kameradan okutulan ISO QR + iOS/Android/Masaüstü PWA + indirilebilir başlatıcı paketi üretir. “Onayla ve Yayınla” kararıyla mobil web taslaklarını gerçek canlı uygulamaya dönüştürür ve kişisel ajanın öğrendiği kalıpları PII maskeleyerek Gitmapp beceri havuzuna önerip katalog becerilerini devralmasını sağlar.

### Testler

`node --test server/personal-agent-cloud.test.mjs server/dot-factory.test.mjs server/a2ui-catalog.test.mjs`, `python3 tools/acceptance/v730-personal-agent-cloud.py` ve `node tools/rules-check.mjs`.


## Kişisel Ajan Akıllı Sorun Çözücü, Canlı Bağdaştırıcı Otomatik Eşleme & Gerçek Web Push (7.6.0 · Faz 3)

### Nerede

- **Akıllı Sorun Çözücü & Posta Özeti Köprüsü:** `server/dot-factory.mjs` (`detectDotIntent` `solve_problem`, `getMailSnapshot`), `server/server.mjs` (`getUserMailSnapshot`).
- **Gerçek Web Push (VAPID P-256 ECDH), Canlı Bağdaştırıcı Otomatik Eşleme & Yönetici Katalog Terfisi:** `server/personal-agent-cloud.mjs` (`/api/dot-factory/push/*`, `/api/dot-factory/agents/:id/connectors/live`, `/api/dot-factory/agents/:id/connectors/auto-wire`, `POST /api/admin/dot-factory/skill-queue/:qid/decide`).
- **Arayüz:** `spectrum/agent-cloud-mobile.js`, `spectrum/agent-cloud-mobile.css`, `spectrum/dot-factory.js`, `spectrum/seven-pages.js`.

### Ne yapar

Konuşma veya sesle sorun anlatıldığında kişisel ajan alanı otomatik tanır (`randevu`, `stok`, `tahsilat`, `müşteri`, `operasyon`), eksik takip modülünü kurup ilk kaydı işler ve 3B sahnede çözüm aksiyon kartı sunar. Bulut & Mobil sekmesinde tek dokunuşla canlı CRM/ERP/Posta/GitHub/MCP bağdaştırıcıları dürüstçe denetlenip otomatik eşlenir (`Google Giriş` hiçbir zaman Gmail/Drive yerine geçmez), gerçek ECDH P-256 VAPID anahtarlarıyla Web Push cihaz aboneliği kaydedilir ve kişisel ajanlardan önerilen anonimleştirilmiş beceriler `#beceri-avcisi` ekranından küresel `skills` kataloğuna terfi ettirilir.

### Testler

`node --test server/personal-agent-cloud.test.mjs server/dot-factory.test.mjs server/a2ui-catalog.test.mjs`, `python3 tools/acceptance/v740-personal-agent-live.py` ve `node tools/rules-check.mjs`.

### Stüdyo sahnesi ve yerel komutlar · 8.5.1

**Nerede** — Stüdyo ve Dot, `spectrum/studio-controls.js` içindeki ortak komutları kullanır. Dokunma hareketleri `spectrum/touch-gestures.js`, başlık ve model seçimi `spectrum/studio-stage.css` içindedir.

**Ne yapar** — “Ne yaptın?” son çalışmanın kayıtlarını özetler. “Bağlantılar sayfasına geç”, “Önizlemeyi aç” ve “Sahneyi büyüt” mevcut denetimleri kullanır. “Önizlemede Görev alanına Süt al yaz” tek bir boş metin alanını doldurur. Komut formu göndermez. Harici Web sekmesine değer aktarılmaz. Sohbette yatay kaydırma sayfa veya açık sahne sekmesini değiştirir. Sol ve sağ kenardan içeri kaydırmak ilgili paneli açar.

**Testler** — `node --test server/studio-controls.test.mjs` ve Chromium ile `node tools/acceptance/v833-studio-flow.mjs`. Arayüz testi için `GIT8_CDN_DIR` yerel React, ReactDOM ve htm dosyalarını içermelidir. `GIT8_CHROMIUM` tarayıcı yolunu belirler.

### Keşfet Stil paketleri · 8.9.0

**Nerede** — Paketler `spectrum/style-packs.js` içinde (`window.GitmappStylePacks`); tanıtım görselleri `brand/style-packs/*.webp`. Keşfet galerisi (`spectrum/studio-seven.js`) paketleri Öne çıkanlar'ın başında ve Stil paketleri sekmesinde gösterir.

**Ne yapar** — Her paket renk, yazı, köşe ve derinlik tokenlarını, bileşen kurallarını ve üç ekranlı çalışan bir mobil demoyu taşır. Demo yerel örnek veriyle çalışır; ağ, depolama ve dış betik yoktur (`connect-src 'none'`). "Bu stille oluştur" demo dosyasını Stüdyo'ya açar ve `prompt()` ile üretilen düzenlenebilir stil istemini ekler; model kullanıcı gönderince çalışır. Kullanım `style_pack_use` olayıyla izlenir. Örnek marka adları (Pulso, Fraksa, Ritmo) ve veriler yer tutucudur; gerçek marka veya logo kullanılmaz.

**Testler** — `node --test server/style-packs.test.mjs` (paketler, demo güvenliği, istem içeriği, Keşfet sekmesi ve Stüdyo kaynağı). Tarayıcı testi `server/studio-seven.test.mjs` Öne çıkanlar'da 39 kart bekler.

### Stüdyo 8.10 · plan, oyun ve dağıtım

- **Nerede?** Keşfet → Oyun atölyesi, Stüdyo → Plan ve dağıtım. Sohbette `/plan.md` ve `/dagitim` kısayolları da çalışır.
- **Ne yapar?** Standart üretim isteğini önce plan servisine iletir. Otomatik kipte aynı proje ve sohbet açıksa, plan tamamlandığında ve açık soru yoksa üretime geçer. Planlama ve üretim ayrı model çağrılarıdır. Açık plan isteği ve onaylı kip kullanıcıyı bekler. Planı ve uzun yanıtları indirilebilir Markdown olarak açar. Notlar yerel cihazda kalır. Seçili öğe düzenleme ve Atölye'nin doğrudan üretim komutları kendi akışlarını korur.
- **Oyunlar.** `spectrum/studio-arcade.js` çevrimdışı çalışabilen dört özgün Canvas oyunu ve ilk karelerinden kapaklar üretir. Kullanıcı taslağı seçip Stüdyo’da geliştirebilir. Ticari oyun görselleri kullanılmaz.
- **Dağıtım.** `server/studio-delivery.mjs` tek HTML ve içindeki varlıklardan Capacitor 8 kaynak paketi üretir. Ek sunucu, veritabanı veya ayrı varlıkları taşımaz. GitHub'a aktarımda yalnız proje sahibi, bağlı depoda yeni bir dal ve taslak PR oluşturabilir. Ayrı seçimle sabit test iş akışı eklenebilir. Mevcut iş akışı korunur. Test sonucu dal ve commit ile eşleştirilir. Paket içindeki DAGITIM.md ve Fastfile, güvenilir derleme makinesinden yapılacak işlemleri içerir. Apple ve Google anahtarları Gitmapp’e girilmez. Mağaza sonucu konsollardan doğrulanır.
- **Bağlantılar.** Mevcut OAuth ve API bağlantı paneli kullanılır. MCP araç keşfi kullanıcı isteğiyle sınanır. Web oturumu sağlayıcının kendi sayfasında açılır. Şifre, oturum çerezi ve iki adımlı doğrulama kodu asistana aktarılmaz.
- **Testler.** `node --test server/studio-delivery.test.mjs` ile paket, yetki ve test eşleştirmesini çalıştır. Sabitlenmiş React, ReactDOM ve htm dosyalarının klasörünü GIT8_CDN_DIR ile, Chromium yolunu GIT8_CHROMIUM ile belirt. `node tools/acceptance/v8100.mjs` ve `GIT8_IPAD_WEBKIT=1 node tools/acceptance/v8100.mjs` arayüzü dört boyutta örnek model yanıtlarıyla sınar. Mağaza, gerçek hesap ve imza işlemleri bu testlerde yapılmaz.

### GitHub Çalışma Paneli ve Yayınlama · Alan Adı · Hosting · Supabase Merkezi · 9.6.0

- **Nerede?**
  - **GitHub Çalışma Paneli:** `spectrum/github-panel.js`, `spectrum/github-panel.css`, `spectrum/right-web-panel.js`, `index.html` (`GithubEdgeTrigger`, `Ctrl/⌘+Shift+G`), `server/version-control.mjs`, `server/hosting-workspace.mjs`.
  - **Yayınla, Alan Adı, Hosting & Supabase Merkezi:** `spectrum/publish-center.js`, `spectrum/publish-center.css`, `server/publish-hosting.mjs`, `server/server.mjs` (özel alan adı kök sunumu `serveApp` + `resolveDomainApp`), `server/app-ai.mjs` (`publishedTransport`), `deploy/bin/gitmapp-domain-ssl`.
- **Ne yapar?**
  - **GitHub Tam Uyum ve Sağ Kenar Tetikleyici:** Çalışma alanının sağ kenarında özel dallanma simgeli `GithubEdgeTrigger` ve tek tık / otomatik açılıp kapanabilen (`Otomatik` kip) GitHub sekmesi sunar. Kullanıcılar GitHub deposu oluşturma/bağlama, dal oluşturma/değiştirme/silme (`GET/POST/DELETE /api/apps/:id/git/branches` ve `/api/me/github/branches`), Pull Request oluşturma, dosya farkı (diff) + kontrol koşularını inceleme, Merge/Squash/Rebase veya kapatma/yeniden açma ve GitHub Actions iş akışlarını iş/adım ayrıntılarıyla izleme ile `workflow_dispatch` tetikleme işlemlerini yapar.
  - **Yayınlama, Alan Adı, Hosting & VPS ve Supabase Merkezi (`PublishCenter`):** Tek pencerede 5 sekme (`Yayınla`, `Alan Adları`, `Hosting & VPS`, `Supabase`, `Asistan`) sunar. `server/publish-hosting.mjs`; sızdırılmış gizli anahtar ve `service_role` JWT taraması (`scanPublishSecurity`), SEO meta/sosyal paylaşım kaydı, `app.gitmapp.com/<slug>` yanında doğrulanmış özel alan adlarını doğrudan VPS kök dizininden sunma (`resolveDomainApp` + `deploy/bin/gitmapp-domain-ssl`), canlı DNS doğrulaması, Hostinger DNS Zone'a açık kullanıcı onayıyla (`confirm: true`) A/CNAME/TXT kaydı yazma, Hostinger alan adı uygunluk arama, Hostinger VPS SSE canlı yayın ve GitHub Pages yayını ile Supabase OAuth PKCE veya el ile anon/publishable anahtar bağlayıp `window.GM_SUPABASE` enjeksiyonunu güvenle yönetir (`service_role` her zaman reddedilir).
- **Testler.** `node --no-warnings --test server/version-control.test.mjs server/hosting-workspace.test.mjs server/publish-hosting.test.mjs server/hostinger-deploy.test.mjs server/dot-supabase.test.mjs server/branch-pr-workflow.test.mjs`, `node --no-warnings --test server/*.test.mjs`, `node --test tools/release-check.test.mjs` ve `node tools/rules-check.mjs origin/develop HEAD`.

### Yerleşik Uygulama Arka Ucu (GitmappDB Koleksiyon CRUD + GitmappAuth Satır İzolasyonu), Alan Dönüşümü & 4 Kategori Üretim · 9.50.9

- **Nerede?** `server/app-backend.mjs`, `server/app-auth.test.mjs`, `server/app-backend.test.mjs`, `server/fullstack-generation-categories.test.mjs`, `server/server.mjs` (`/_auth/*`, `/_api/*`, `/_data/*`, `/api/gmdb/preview/auth/*`, `/api/gmdb/preview/*`), `server/publish-hosting.mjs`, `spectrum/seven-tools.js` (`GMDB_SHIM`).
- **Ne yapar?** Üretilen uygulamalara hem Stüdyo önizlemesinde (`GMDB_SHIM` → hesaba izole `/api/gmdb/preview/*`, çevrimdışı/misafirde `localStorage` yedeği) hem de yayında (`publishedBackendScript` → `/<slug>/_auth/*`, `/<slug>/_api/*` ve `DELETE /<slug>/_data/*`) çalışan gerçek SQLite anahtar-değer, yapılandırılmış koleksiyon CRUD (`list/get/create/update/remove/clear`), son kullanıcı kimlik doğrulaması (`app_users` / `window.GitmappAuth`: `register/login/me/updateProfile/logout/onChange`) ve satır bazlı `owner_id` izolasyonu (`GitmappDB.privateCollection(...)`, `my_*` / `private_*` veya `mine=1`) sağlar. Alan-ayrımlı `scrypt` + HMAC-SHA256 jetonları Gitmapp platform oturumlarından ve diğer uygulamalardan tamamen izoledir. Konu/alan dönüşümlerinde CSS yama kilidini kaldırır, Neon Orkestra / Hydrogen yönlendirmesini dengeli tam yığın geliştirmeye geçirir, 3B platform/derinlik oyun arketipini ekler ve Denetmen'in kalıcı veri/CRUD/auth/konu uyumunu doğrulamasını sağlar.
- **Testler.** `node --no-warnings --test server/app-auth.test.mjs server/app-backend.test.mjs server/fullstack-generation-categories.test.mjs server/prompts.test.mjs server/html-context.test.mjs server/neon-orchestrator.test.mjs`.

### Headless Chromium Çalışma Doğrulama & Otomatik Onarım · 9.50.12

- **Nerede?** `server/runtime-verifier.mjs`, `server/runtime-verifier.test.mjs`, `server/task-lifecycle.mjs` (`artifactVerification`), `server/server.mjs` (`verifyAndRepairRuntime`, `POST /api/ai/verify-runtime`).
- **Ne yapar?** Sıfır harici npm bağımlılığıyla (yalnız Node 22 yerleşik `WebSocket`, `fetch` ve `node:*`) üretilen HTML/JS çıktısını geçici loopback sunucusu üzerinden gerçek headless Chrome/Chromium içinde açar. `GitmappDB`/`GitmappAuth`/`GitmappAI` için hafif bellek-içi doğrulama taklidi (`RUNTIME_MOCK_SHIM`) enjekte ederek yakalanmamış JS hatalarını, boş ekranı, görünmez oyun `<canvas>` boyutunu ve güvenli düğme tıklama hatalarını yakalar; hata varsa ek kredi düşmeden 1 kez otomatik onarıp tekrar doğrular. Chrome bulunmadığında veya `RUNTIME_VERIFY=0` olduğunda güvenli biçimde `not_run` olarak atlanır.
- **Testler.** `node --no-warnings --test server/runtime-verifier.test.mjs server/task-lifecycle.test.mjs`.

### Çok Dosyalı Full-Stack Node 22 + SQLite + Docker Paketi & Sandbox Doğrulama · 9.50.15

- **Nerede?** `server/fullstack-bundle.mjs`, `server/fullstack-bundle.test.mjs`, `server/hostinger-deploy.mjs` (`pushAppToGitHub`), `server/server.mjs` (`POST /api/apps/:id/fullstack/export`, `/verify`, `/push-github`).
- **Ne yapar?** `GitmappDB`/`GitmappAuth` kullanan Stüdyo uygulamalarını sıfır harici npm bağımlılığıyla bağımsız bir **Node.js 22 + SQLite + Docker** projesine (`package.json`, `public/index.html`, `server.mjs`, `server.test.mjs`, `Dockerfile`, `docker-compose.yml`, `.env.example`, `README.md`) paketler, geçici klasör ve ayıklanmış ortam değişkenleriyle izole sandbox içinde `server.test.mjs` koşarak gerçek `/health`, `/_auth/*`, `/_api/my_*` izolasyon ve `/_data/*` testini doğrular. Hostinger VPS yayını (`POST /api/deploy/hostinger`) tam yığın uygulamaları algılayarak otomatik olarak bu Docker paketini GitHub'a gönderir; statik sitelerde mevcut `nginx:alpine` akışı korunur.
- **Testler.** `node --no-warnings --test server/fullstack-bundle.test.mjs server/hostinger-deploy.test.mjs`.

### Yayın Merkezi Full-Stack Docker UI, ZIP İndirme & Canlı Chromium Ön-Kontrol · 9.52.4

- **Nerede?** `server/fullstack-bundle.mjs` (`buildZipBuffer`, `POST /api/apps/:id/fullstack/download`, TAP `passed`/`failed`), `server/prompts.mjs` (`KIND_RULES.site`, `KIND_RULES.game`), `spectrum/publish-center.js`, `index.html`, `server/fullstack-bundle.test.mjs`.
- **Ne yapar?** Sıfır harici npm bağımlılığıyla saf IEEE 802.3 CRC32 + ZIP STORE arşivi üreterek 8 dosyalı Node.js 22 + SQLite + Docker projesini tek tıkla indirilebilir kılar (`POST /api/apps/:id/fullstack/download`). Yayın Merkezi'ne (`spectrum/publish-center.js`) **Yayınla** sekmesinde canlı Chromium çalışma doğrulaması, **Hosting & VPS** sekmesinde Sandbox testi, `.zip` indirme, 8 dosya inceleme/kopyalama, GitHub full-stack push ve VPS dağıtım modu (`auto`/`fullstack`/`static`), **Supabase / Backend** sekmesinde ise gerçek `GitmappAuth` kullanıcı ve SQLite koleksiyon kayıt sayaçları eklendi. Web sitesi formları (randevu, iletişim, başvuru, bülten) ve oyun skorları (`scores`) için `window.GitmappDB.collection(...)` + `localStorage` yedeği varsayılan hale getirildi.
- **Testler.** `node --no-warnings --test server/fullstack-bundle.test.mjs server/hostinger-deploy.test.mjs server/prompts.test.mjs`.

### Çok Sayfalı + Backend Teslim Biçimi · 9.62.0

- **Nerede?** `server/delivery-shape.mjs` (`isBusinessSoftware`, `resolveDeliveryKind`, `deliveryRules`, `productPhrase`, `todosRule`, `countRoutes`, `auditDeliveryShape`, `buildShapeRepairPrompt`), `server/server.mjs` (`/api/ai/generate`, `/api/ai/plan`, `/api/ai/todos`, `enforceDeliveryShape`), `server/prompts.mjs` (`generationSystem`, `KIND_RULES.site`, `GITMAPP_PLATFORM_RULES`), `server/antigravity-agent.mjs` (`ux-data-enterprise`), `spectrum/repo-pipeline.js` + `spectrum/seven-tools.js` (adım sayacı), `index.html` (`envPillLabel`), `spectrum/antigravity-craft.css`.
- **Ne yapar?** Stüdyo'nun her işte tek sayfalık, backend'siz vitrin üretmesini engeller: istemler ürünü hash yönlendirmeli en az 4 sayfalı (site 3) ve GitmappDB'ye bağlı olarak ister; ERP/CRM/B2B/panel isteklerini site yerine uygulama sınıflar; üretim sonrası çıktıyı denetler (sayfa sayısı, yönlendirici, GitmappDB kullanımı, ürüne sızan teknik metin) ve yeni üretimde bir kez otomatik onarır.
- **Testler.** `node --no-warnings --test server/delivery-shape.test.mjs server/prompts.test.mjs server/antigravity-agent.test.mjs`.

### Sunucu Bağla & Proje Türü Tanıma · 9.60.0

- **Nerede?** `server/server-connect.mjs` (`registerServerConnect`, `generateSshKeyPair`, `defaultRunSsh`, `readInstallLine`, `GET /api/server-connect/key`, `POST /api/server-connect/key/rotate`, `POST /api/server-connect/known-host/reset`, `GET /api/server-connect/hostinger/vms`, `GET /api/server-connect/runs`, `POST /api/server-connect/run` SSE), `server/project-detect.mjs` (`detectProject`, ajandaki `gmDetectProject` ile birebir kopya), `scripts/setup-hostinger-vps.sh` (ajan `ensureDockerfile`, `/health` `version`/`detect`), `server/hostinger-deploy.mjs` (`saveAgentConfig`), `spectrum/server-connect.js` + `spectrum/server-connect.css` (`ServerConnect`, `StepList`, `ConnectionVisual`), `spectrum/publish-center.js` (Hosting & VPS sekmesi), `deploy/setup-vps.sh` (`openssh-client`).
- **Ne yapar?** Kullanıcının sunucusuna sistem OpenSSH istemcisiyle bağlanır, kurulum betiğini çalıştırıp Docker + Caddy (otomatik SSL) + Node.js 22 + Gitmapp yayın ajanını kurar, `/health` ile ajanı doğrular ve ajan adresiyle webhook sırrını yayın ayarına şifreli yazar. Hostinger API anahtarı bağlıysa VPS'leri listeler ve kullanıcıya özel RSA anahtarını `public-keys` + `attach` ile VPS'e kendisi ekler; diğer sunucularda tek satırlık `authorized_keys` komutu gösterilir. Özel anahtar şifreli saklanır, yalnız bağlantı süresince 0600 geçici dosyaya yazılır; sunucu kimliği ilk bağlantıda kaydedilir (`server_known_hosts`), sır günlükte maskelenir, özel ağ adresleri reddedilir, kurulum açık onay (`confirm: true`) ister. Yayın ajanı Node.js, Next.js, Bun, Deno, Python (FastAPI/Flask/Django/Procfile), PHP (Laravel), Go ve statik siteler için Dockerfile'ı kendisi üretir; tanınmayan projede açıklayıcı hata verir. Arayüzde akan bağlantı görseli, adım ikonları, ilerleme çubuğu ve başarı efekti vardır; `prefers-reduced-motion` desteklenir.
- **Testler.** `node --no-warnings --test server/server-connect.test.mjs server/project-detect.test.mjs server/hostinger-deploy.test.mjs`; arayüz: `GM_CDN_DIR=... node tools/acceptance/v9600-server-connect.mjs` (ekranlar `validation/screens/v9600`).

### Gemini 4 Düşünme Bütçesi & Keşfet AtlasERP · 9.59.2

- **Nerede?** `server/prompts.mjs` (`isThinkingModel`, `buildBudget`, `repairBudget`), `server/server.mjs` (`tierOf`, `repairScripts`, `verifyAndRepairRuntime`), `server/antigravity-agent.mjs` (`gemini-4-helium` eşleştiricileri), `server/prompts.test.mjs`, `templates/atlas-erp.html`, `spectrum/antigravity-discovery-hub.js` (`atlas-erp` canlı uygulama kartı).
- **Ne yapar?** Gemini 2.5/3/4 düşünen modellerine `+12000` yanıt bütçesi (`helium/carbon/hydrogen/argon` için `32000` tavan, diğerleri `40000`) ve `20000` onarım bütçesi tanımlayarak büyük tam yığın uygulamaların `<script>` ortasında kesilmesini önler; doğrulanan **AtlasERP** (Stok, Cari, Sipariş/Fatura %20 KDV, Org RBAC, Özel API/Kota, Belge Yükleme, Cron) uygulamasını Keşfet’te `Canlı Dene` ve `Stüdyo’da Aç` ile kullanıma sunar.
- **Testler.** `node --no-warnings --test server/prompts.test.mjs server/antigravity-agent.test.mjs server/ui-cleanup-v9522.test.mjs server/ui-copy-discipline-v95214.test.mjs`.

### Proje ve Sohbet Mimarisi (Proje → Sohbet) · 9.52.24

- **Nerede?** `server/projects.mjs` (`workspace_projects`, `workspace_project_resources`, `workspace_conversations`, `buildProjectPromptContext`, `getProjectForUser`, `promptContextForUser`, `/api/projects*`, `/api/conversations*`, `/api/conversations/sync`), `server/server.mjs` (`registerProjects`, `projectBrief`, `/api/ai/copilot`), `server/dot.mjs`, `server/dot-brain.mjs`, `spectrum/project-workspace.js` (`resolveNewChatAction`, `mergeSidebarProjects`, `mergeSessionsWithConversations`, `buildConversationSyncPayload`, `ProjectCreateDialog`, `MoveToProjectDialog`, `ProjectDetailDialog`), `spectrum/antigravity-chrome.js` (`projectGroupLabel`, `organizeThreads`, `SidebarFilterMenu`), `spectrum/antigravity-craft.css`, `spectrum/seven-studio.js`, `spectrum/seven-pages.js`, `spectrum/dot.js`, `index.html`.
- **Ne yapar?** Gitmapp’in dağınık “Yeni sohbet / Yeni çalışma” akışlarını kalıcı **Proje → Sohbet** yapısında birleştirir. Projeler Gitmapp uygulamalarını, GitHub depolarını, sunucu, Drive, URL ve dosya kaynaklarını tutar; bir projeyi silmek bağlı sohbetleri silmez, proje dışına çıkarır. Sol menü `/api/conversations` ile birleşerek aynı projedeki çoklu sohbetleri ayrı satırlar hâlinde listeler ve her cihazdan tam mesajlarıyla açar. `ProjectDetailDialog` üzerinden çoklu kaynak, proje kuralları/hafızası ve varsayılan kip yönetilir; bu bağlam Stüdyo, Genel Sohbet (`/api/ai/copilot`) ve Oti (metin/ses) istemlerine otomatik aktarılır.
- **Testler.** `node --no-warnings --test server/projects.test.mjs server/project-workspace-v95221.test.mjs server/antigravity-chrome.test.mjs server/dot-brain.test.mjs server/rules-check.test.mjs`.

### Oti Kanıt Döngüsü, Güvenlik Denetimi ve Kalıcı Yol Haritası · 9.59.0

- **Nerede?** `server/dot-evidence.mjs` (`collectRepoEvidence`, `auditRepoSignals`, `resolveCandidateRepos`, `shouldCollectRepoEvidence`, `parseRoadmapCommand`, `applyRoadmapCommand`, `ensureRoadmapTable`, `loadActiveRoadmap`, `saveRoadmap`, `sanitizeTrace`, `sanitizeRoadmapPhases`), `server/dot-brain.mjs` (`buildDotSystemContext`, `buildDotSovereignPrompt`, `parseSovereignReply`), `server/dot.mjs` (`dot_roadmaps`, `GET /api/dot/roadmap`, `POST /api/dot/roadmap/status`, `POST /api/dot/chat`), `spectrum/dot.js` (katlanabilir `İnceleme adımları` ve etkileşimli yol haritası kartı), `spectrum/antigravity-flow.css`, `index.html`.
- **Ne yapar?** Bağlı GitHub depolarında (yalnız salt okunur, kullanıcının kendi GitHub erişimiyle ve 3 dk önbellekli) dosya ağacını, ekran rotalarını, SQL tablolarını ve `.env.example` değişken **adlarını** (gizli `.env`, `.pem`, `.key` dosyaları veya değerler asla okunmaz) tarayıp demo/test girişi, sabit katalog ile göç uyuşmazlığı, eksik yedekleme (`cron`/`pg_dump`), eksik izleme bağlantısı ve PWA durumu bulgularını Oti’ye gerçek kanıt olarak aktarır. Çok aşamalı planları konuşma bazlı `dot_roadmaps` tablosunda kalıcı tutar; “Sırayla devam et”, “2’den başla” ve “Planı temizle” komutları ya da kart düğmeleriyle onay gerektiren eşikleri koruyarak aşama aşama ilerler. Ara inceleme adımlarını sohbette varsayılan kapalı **İnceleme adımları (N)** satırında gösterir.
- **Testler.** `node --no-warnings --test server/dot-evidence.test.mjs server/dot-brain.test.mjs server/dot.test.mjs server/projects.test.mjs server/project-workspace-v95221.test.mjs`.

### SaaS Faz 4: Dosya Yükleme (`GitmappStorage`) & Zamanlanmış Görevler / Cron (`GitmappCron`) · 9.52.17

- **Nerede?** `server/app-storage.mjs` (`app_files`, `serveAppFiles`, magic-byte doğrulama, HMAC-SHA256 imzalı URL), `server/app-cron.mjs` (`app_cron_jobs`, `app_cron_runs`, `parseCronExpression`, `computeNextRunAt`, `tickDueJobs`, `serveAppCron`), `server/app-backend.mjs` (`window.GitmappStorage`, `window.GitmappCron`), `server/server.mjs` (`/_files/*`, `/_cron/*`, `X-GM-Filename`/`X-GM-Visibility` CORS, `APP_CRON_POLL_MS`), `spectrum/seven-tools.js` (`GMDB_SHIM`), `spectrum/publish-center.js` (`pc-storage-cron-card`), `server/runtime-verifier.mjs`, `server/fullstack-bundle.mjs` (`STORAGE_DIR=/data/uploads`, `/_files/*`, `/_cron/*`), `server/prompts.mjs`, `server/html-context.mjs`, `server/antigravity-agent.mjs` (`saas-storage`, `saas-cron`), `server/publish-hosting.mjs` (`fileCount`, `storageBytes`, `cronJobCount`, `hasGitmappStorageScript`, `hasGitmappCronScript`).
- **Ne yapar?** Uygulamalar güvenli dosya yükleme/indirme (5 MB dosya / 50 MB uygulama limiti, MIME allowlist + ikili magic-byte kontrolü, SVG/HTML yasağı, `nosniff` + `sandbox` CSP ve imzalı bağlantılar) ve bildirimsel zamanlanmış görevler (`fn_route`, `db_cleanup`, `db_rollup`; RCE yok, en sık 5 dk, organizasyon `owner`/`admin` RBAC) çalıştırır.
- **Testler.** `node --no-warnings --test server/app-storage.test.mjs server/app-cron.test.mjs server/app-billing.test.mjs server/fullstack-bundle.test.mjs`.

### SaaS Faz 3: Stripe / iyzico Abonelik & Plan Kotası (`GitmappBilling`) · 9.52.12

- **Nerede?** `server/app-billing.mjs` (`app_plans`, `app_subscriptions`, `app_checkout_sessions`, `app_billing_events`, `serveAppBilling`), `server/app-backend.mjs` (`window.GitmappBilling`, `setQuotaGuard`), `server/app-functions.mjs` (`setQuotaGuard`), `server/server.mjs` (`/_billing/*`, `Stripe-Signature`/`X-IYZ-Signature-V3` CORS), `spectrum/seven-tools.js` (`GMDB_SHIM`), `spectrum/publish-center.js` (`pc-billing-plans-card`), `server/runtime-verifier.mjs`, `server/fullstack-bundle.mjs` (`APP_PLANS`, `/_billing/*`), `server/prompts.mjs`, `server/html-context.mjs`, `server/antigravity-agent.mjs` (`saas-billing-quota`), `server/publish-hosting.mjs` (`planCount`, `activeSubscriptionCount`, `hasGitmappBillingScript`).
- **Ne yapar?** Uygulama sahipleri Free/Pro/Enterprise fiyatlandırma planları tanımlar ve Stripe/iyzico ödeme oturumu başlatır. Webhook imzaları HMAC-SHA256 + `timingSafeEqual` ile doğrulanır ve `app_billing_events` ile idempotent işlenir. Plan tanımlandığında organizasyon üye, kayıt ve günlük API çağrı limitleri sunucuda `402 QUOTA_EXCEEDED` ile zorlanır; canlı yayında doğrulanmamış test ödemesi kapalıdır.
- **Testler.** `node --no-warnings --test server/app-billing.test.mjs server/app-functions.test.mjs server/saas-org-rbac.test.mjs server/fullstack-bundle.test.mjs`.

### SaaS Faz 2: Özel Sunucu API Rotaları (`GitmappFn`) & Şifreli `.env` Proxy · 9.52.9

- **Nerede?** `server/app-functions.mjs` (`app_secrets`, `app_routes`, `app_route_logs`, `serveAppFn`), `server/app-backend.mjs` (`window.GitmappFn`), `server/server.mjs` (`/_fn/:name`, `X-GM-App-Id`/`X-GM-Signature` CORS), `spectrum/seven-tools.js` (`GMDB_SHIM`), `spectrum/publish-center.js` (`pc-fn-secrets-card`), `server/runtime-verifier.mjs`, `server/fullstack-bundle.mjs` (`.env.example` yalnız anahtar adlarını içerir), `server/prompts.mjs`, `server/html-context.mjs`, `server/antigravity-agent.mjs` (`saas-secret-leak`), `server/publish-hosting.mjs` (`secretCount`, `routeCount`, `hasGitmappFnScript`).
- **Ne yapar?** Uygulama sahipleri üçüncü parti API anahtarlarını (Resend, Slack, Stripe, iyzico vb.) AES-256-GCM şifreli saklar; istemciden `window.GitmappFn.call("rota-adi", payload)` çağrıları bildirimsel `http_proxy` (SSRF korumalı, `https:` zorunlu, `redirect: "manual"`, gizli değer redaksiyonlu) veya `db_action` (`webhook_ingest`, `record_with_audit`, `increment_counter`) rotalarını çalıştırır. Değerler asla düz metin dönmez, `eval`/`vm` kullanılmaz.
- **Testler.** `node --no-warnings --test server/app-functions.test.mjs server/saas-org-rbac.test.mjs server/fullstack-bundle.test.mjs`.

### SaaS Faz 1: Çok Kiracılı Organizasyonlar (`GitmappOrg`), RBAC, Davetler & Şifre Sıfırlama · 9.52.7

- **Nerede?** `server/app-backend.mjs` (`app_orgs`, `app_org_members`, `app_org_invites`, `app_password_resets`, `app_records.org_id`, `serveAppOrg`), `server/server.mjs` (`/_org`, `X-GM-Org` CORS), `spectrum/seven-tools.js` (`GMDB_SHIM`), `server/runtime-verifier.mjs` (`RUNTIME_MOCK_SHIM`), `server/fullstack-bundle.mjs`, `server/prompts.mjs`, `server/html-context.mjs`, `server/antigravity-agent.mjs` (`saas-org-rbac`), `server/publish-hosting.mjs` (`gitmappOrgCount`, `hasGitmappOrgScript`).
- **Ne yapar?** Üretilen SaaS uygulamaları hem Stüdyo önizlemesinde, hem `app.gitmapp.com/<slug>` yayınında, hem de indirilebilir/Docker Node 22 paketinde gerçek çok kiracılı organizasyon oluşturma, tek kullanımlık e-posta eşleşmeli ekip daveti, `owner`/`admin`/`member` rol yönetimi, son sahip koruması ve `org_id` bazlı veri izolasyonu kazanır. Ayrıca `GitmappAuth` üzerine `changePassword`, `requestPasswordReset` (SHA-256 özetli, canlı uçta kod sızdırmaz) ve `confirmPasswordReset` eklendi.
- **Testler.** `node --no-warnings --test server/saas-org-rbac.test.mjs server/app-auth.test.mjs server/app-backend.test.mjs server/fullstack-bundle.test.mjs`.

### Kişisel & İş Asistanı Ekosistemi, 148+ Hazır Araç, Tablo/Kanban/Sınır Kuralları & Keşfet Uyarlama · 9.12.0

- **Nerede?**
  - **148+ Hazır Araç Kataloğu & Sınır Kural Motoru:** `server/agent-tools-catalog.mjs`, `server/agent-tools-catalog.test.mjs`, `GET /api/tools-catalog`, `GET /api/tools-catalog/:id`.
  - **Asistan Keşfet Vitrini, Otomatik Değerlendirme & Bağlı Stüdyo Uygulamaları:** `server/assistant-showcase.mjs`, `server/assistant-showcase.test.mjs`, `spectrum/assistant-ecosystem.js`, `spectrum/assistant-ecosystem.css`, `spectrum/dot-factory.js`, `spectrum/seven-catalog.js`.
  - **Apple SpringBoard Tablo / Kanban / Kural & Bağlı Proje Çalışma Zamanı:** `server/personal-agent-mobile-app.mjs`, `spectrum/agent-os/springboard.js`, `spectrum/agent-os/springboard.css`.
  - **Agent OS & Konuşma Araçları:** `server/dot-factory.mjs`, `server/agent-os-tools.mjs` (`install_tool`, `add_rule`, `list_linked_apps`), `server/server.mjs`, `index.html`.
- **Ne yapar?**
  - **10 Kategoride 148+ Hazır Araç:** Sağlık (`saglik`), spor (`spor`), iş ERP / kritik stok eşiği / ürün atama (`is`), CRM (`crm`), görev & iş takibi (`gorev`), not & bilgi (`not`), iletişim (`iletisim`), kişisel finans (`finans`), eğitim/ev (`egitim`) ve oyun tasarımı (`oyun`) için hazır araçlar tek tıkla mevcut ya da yeni asistana kurulabilir (`install-tool` / `from-tool`) veya Gitmapp Stüdyo'da web/oyun uygulamasına dönüştürülebilir (`studioPrompt`).
  - **Tablo, Kanban Pano & Sınır Kuralları:** Modüller `cards`, `table` (`@container` uyumlu yapışkan başlıklı tablo) veya `board` (3 kolonlu Kanban) görünümüyle çalışır; stok eşiği (`lte`), bütçe limiti (`gte`), atama eksikliği (`empty`) veya gecikme (`overdue`) kuralları belirlenip ihlal uyarıları anında gösterilir.
  - **Bağlı Stüdyo Projeleri & Hesap Entegrasyonları:** Kullanıcı kendi Stüdyo web/ERP/oyun projelerini (`dot_agent_linked_apps`) sıkı sahip kontrolüyle asistanın Apple SpringBoard ekranına bağlayabilir ve sandbox `<iframe>` içinde çalıştırabilir; Google Workspace, GitHub, Mail, Canva ve Hostinger bağlantıları belirteç sızdırmadan durum rozeti olarak izlenir.
  - **Otomatik Değerlendirme, Keşfet Yerleşimi & Tek Tıkla Uyarlama:** `evaluateAssistantBlueprint` asistanları 4 boyutta (0–100) puanlayıp güvenlik ve `anonymizeSkillPattern` gizlilik temizliğinden geçirir; `featured` (>=82) veya `discover` (>=60) konumuna yerleştirir. Diğer kullanıcılar beğendikleri asistanları tek tıkla sıfır özel kayıt sızıntısıyla kendi hesabına uyarlayabilir (`POST /api/assistant-showcase/:id/adapt`). Yönetici moderasyonu (`PATCH /api/admin/assistant-showcase/:id`) 401/403/200 korumalıdır.
- **Testler.** `node --test server/agent-tools-catalog.test.mjs server/assistant-showcase.test.mjs server/agent-os-tools.test.mjs server/dot-factory.test.mjs server/personal-agent-mobile-app.test.mjs`, tüm sunucu testleri (`node --test server/*.test.mjs`) ve `node tools/rules-check.mjs origin/main HEAD`.

### Telefon ana ekranları (9.32.0)

**Nerede** — Asistan Oluşturucu → Görünüm → Telefon ana ekranı. Telefonda Tema listesinden Standart ile eski düzene dönülür.

**Ne yapar** — 50 düzen, kartlar ve görsel efektler sunar. Temanın numarası asistanın mobile_ui_json alanında kalır. Kurulum sonucundaki Bağla işlemi mevcut sahip kontrollü linked-apps yolunu kullanır. Bu işlem başka sistemlere yazma yetkisi vermez. Hızlı komutlar sohbet taslağı açar. Çizimler dekoratiftir, iş verileri bağlı modül ve uygulamalardan açılır.

**Testler** — node --test server/phone-themes.test.mjs server/personal-agent-mobile-app.test.mjs server/assistant-showcase.test.mjs

### Keşfet • Mobil uygulamalar 9.33.0

| Nerede | Ne yapar | Testler |
| --- | --- | --- |
| spectrum/mobile-lab.js, spectrum/project-qr.js, spectrum/seven-studio.js, spectrum/agent-os/springboard.js | Keşfet örneklerini Stüdyo’ya aktarır. Kaydedilen projeyi hesap korumalı QR ile açar ve seçilen asistana proje ile ayrı kayıt modülü ekler. | server/mobile-lab.test.mjs |

Telefon kamerası ile açılan özel önizlemede hesap oturumu gerekir. Canlı izle açıkken ön planda beş saniyede bir kaydedilmiş sürüm kontrol edilir. Değişiklikte önizleme yenilenir ve geçici girişler sıfırlanır. Kalıcı işlemler için asistanın Kayıtlar modülünü kullan. Uygulama örnekleri harici servis erişimi içermez. Plan ve dağıtım mağaza hazırlığını açar, otomatik gönderim yapmaz.

### Gitmapp Uygulaması ($990) · Video Banner, Vitrin ve Güncellenebilir Paket (9.52.0)

| Nerede | Ne yapar | Testler |
| --- | --- | --- |
| `spectrum/gitmapp-store-page.js`, `spectrum/gitmapp-store-page.css`, `catalog/gitmapp-store/`, `spectrum/seven-catalog.js`, `spectrum/qr-assistant.js`, `server/app-distribution.mjs`, `server/payments.mjs` | Keşfet üstünde indirilebilir HD tanıtım video banner’ı ve `#app/gitmapp` altında App Store / Google Play Store düzeninde tanıtım sayfası (6 gerçek ekran görüntüsü + lightbox, 8 özellik kartı, APK / iOS / PWA / geliştirilebilir ZIP indirme, canlı `/api/app/updates` güncelleme kanalı, `$990` `app_edition` ödeme + `GM-APP-...` lisans aktivasyonu ve tek tıkla Gitmapp Stüdyo’da geliştirme). | `server/gitmapp-app-store-v952.test.mjs`, `server/app-distribution.test.mjs`, `server/gitmapp-sahne-pro-v921.test.mjs` |
| `templates/kocari.html`, `templates/art/kocari/`, `spectrum/gitmapp-store-page.js`, `spectrum/qr-assistant.js`, `spectrum/seven-catalog.js`, `server/payments.mjs`, `server/app-distribution.mjs` | **Koçari · Restoran & Mutfak Yönetim Sistemi** hazır uygulaması: Keşfet (`GitmappAppsShelf`), Şablonlar ve ⌘K arama üzerinden `#app/kocari` vitrinine erişim; 16 modüllü, 3 temalı ücretsiz canlı demo; tek seferlik `$400` `kocari_app` Stripe/Havale ödeme + `GM-KOC-...` lisans aktivasyonu (`/api/ready-apps/kocari`, `/api/billing/kocari-checkout`, `/api/billing/kocari-activate`) ve lisans korumalı Docker + SQL kurulum ZIP indirme (`/api/ready-apps/kocari/download`). | `server/kocari-ready-app-v964.test.mjs` |

### Sunucu Modül Ayrıştırma ve Arka Plan Görev Kaydı (9.52.13)

| Nerede | Ne yapar | Testler |
| --- | --- | --- |
| `server/background-tasks.mjs` | Arka plan zamanlayıcılarını çakışma atlamalı (overlap skip), hata yalıtımlı ve `.unref()` ile yöneten kayıt defteri; 11 alt modülün `close()`/`stop` kancalarını `SIGTERM`/`SIGINT` güvenli kapanışında (`bgTasks.closeAll()`) tek seferde durdurur. | `server/background-tasks.test.mjs`, `server/phase5-backend-consolidation-v95211.test.mjs` |
| `server/billing-costs.mjs` | `cost_*` tabloları, döviz kuru yenileme (`fx-refresh`), model tarife eşleştirme (`rateFor`), USD/TRY + önbellek yazma maliyet kaydı (`recordModelCost`) ve `/api/admin/costs*` rotaları. | `server/billing-costs.test.mjs`, `server/cost.test.mjs` |
| `server/media-canva.mjs` | Eski Higgsfield uç noktaları (`PUT` 410), `/api/media/fetch` ve `/api/media/blob` izin listesi vekili, Canva PKCE OAuth, tek uçuşlu `CANVA_REFRESH` ve `/api/media/canva/*` rotaları (`CANVA_PKCE` haritasını bağlantı kesme için dışa aktarır). | `server/media-canva.test.mjs`, `server/connectors.test.mjs` |
| `server/creator-studio.mjs` | `creator_posts` şeması, `/api/creator/*` rotaları, `safeHook` SSRF korumalı kanca gönderimi ve `bgTasks` üzerinden planlı yayın dağıtımı (`dispatchDue`). | `server/creator-studio.test.mjs`, `server/creator.test.mjs` |
| `server/github-import.mjs` | `parseGh`, `isPublicImportHost` SSRF korumaları, depo inceleme/paketleme (`ghInspect`, `pubInspect`, `bundleSite`) ve `/api/github/{inspect,import,prototype,convert}` rotaları. | `server/github-import.test.mjs`, `server/github-setup.test.mjs` |
| `server/personal-agent-mobile-html.mjs` | Kişisel asistan mobil arayüzünün HTML/CSS/SVG/Service Worker şablonları ve yardımcı işlevleri (`server/personal-agent-mobile-app.mjs` 5.456 → 2.026 satır; tüm 5 genel oluşturucu yeniden dışa aktarılır). | `server/personal-agent-mobile-html.test.mjs`, `server/personal-agent-mobile-app.test.mjs` |

### Prompt Oti Arama Düğmesi · 9.62.1

- **Nerede?** `spectrum/seven-tools.js` (prompt `gm-prompt-live-dot` bağlanma durumu, dikte mikrofonu), `spectrum/oti-workspace.css` (`@layer oti` içinde v9.62.1 bloğu), `spectrum/dot.js` (yüzen görüşme bildirimi metinleri).
- **Ne yapar?** Oti'ye bağlanırken prompt alanındaki arama düğmesi yalnız telefon ikonu ve düğmenin içinde kalan bir nabız halkası gösterir; "Aranıyor…" yazısı ve taşan halka kaldırıldı. Görüşme sırasında kullanılamayan dikte mikrofonu gizlenir. Not: bu dosyadaki `!important` kuralları `@layer oti` içinde olmalıdır, katman dışında kalan kural katmandakine yenilir.
- **Testler.** `node tools/acceptance/v9621-oti-call-pill.mjs` (ekranlar `validation/screens/v9621`).
