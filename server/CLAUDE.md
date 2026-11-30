# Sunucu kuralları (Gitmapp API)

Kök `CLAUDE.md` önce gelir; bu dosya sunucuya özel ayrıntıdır.

## Yapı
- `server/server.mjs` tek giriş noktasıdır; özellikler `register<Ad>({ db, route, need, … })` biçiminde ayrı modüllerdedir (`ux.mjs`, `core-agent.mjs`, `payments.mjs` …).
- Uç nokta: `route("GET", "/api/...", ({ params, body, user, url }) => …)`. Hata: `need(koşul, durumKodu, "Türkçe mesaj")`.
- `/api/admin/` ile başlayan her yol yalnız doğrulanmış yöneticiye açıktır (`isAdmin`). Yönetici işi bu önekin dışına konmaz.
- Yalnız `node:` modülleri; npm bağımlılığı yok.

## Veri
- Tablolar modülün kendi kayıt fonksiyonunda `CREATE TABLE IF NOT EXISTS` ile kurulur.
- Şema değişikliği yalnız eklemelidir (`ALTER TABLE … ADD COLUMN`, varlığı denetlenerek). `DROP TABLE` ve veri silen geçiş yazılmaz.
- Kredi değişikliği her zaman `credit_log` kaydıyla; ödeme durumu yalnız `payments.mjs` üzerinden değişir. Bir ödeme yalnız bir kez krediye döner.
- Sırlar (`ai_secrets`, kullanıcı anahtarları, e-posta içeriği) `encKey`/`decKey` ile şifreli saklanır; düz metin günlüğe yazılmaz.
- E-posta yalnız `mailTo` ile kuyruğa girer.

## Ajanlar ve otomasyon
- Zamanlı iş: `setInterval(...).unref()`; ilk çalışma gecikmeli ve ortam değişkeniyle ayarlanabilir (`CORE_SCAN_MS` gibi).
- Her otomatik iş bir risk sınıfı taşır: `safe` (kendisi yapar, kapatılabilir), `approval` (yalnız yönetici "Uygula" ile), `link` (yalnız sayfayı açar).
- Para, ödeme, sipariş, kullanıcı hesabı, yayın ve müşteriye giden mesaj `safe` olamaz.
- Her otomatik iş ve karar `core_log` ya da modülün kendi kaydına yazılır; geri izlenebilir olmalı.
- Ajan filosu (`fleet.mjs`): merkezden ajana giden komut yalnız `FLEET_OPS` beyaz listesindendir ve ajan kendi kurallarıyla yeniden denetler. Para, ödeme, sipariş, hesap, yayın ve müşteriye giden iş merkezden tetiklenmez; bağlantılı (`link`) işe merkezden “Uygula” yoktur. Ajan anahtarı yalnız özetiyle saklanır; ajandan merkeze giden metinde e-posta adresi maskelenir; merkez adresi https olur (yalnız yerel testte http).
- Geliştirme oturumu (`code-agent.mjs` `sessions`, `/api/agent/sessions/*`, `/api/fleet/dev/*`): oturum tek dal + tek PR; devam istekleri aynı dala eklenir; oturumda `auto_deploy` yok sayılır. `publish` testler yeşil değilse 409, veritabanı/hassas dosya onayı eksikse 428 döner. Filo ajanı yalnız kendisine bağlı projede (`dev_project`) oturum açabilir.
- Proje yetkileri (`fleet-perms.mjs`): filo ajanı uç noktası işten önce `perms.require` ile yetki denetler; kapalı yetki 403 + `yetki_red` olayı, günlük sınır 429. `ask` kipindeki iş istek kaydına (`fleet_requests`) dönüşür ve onay gelince merkez yürütür. Risk 4 yetkilerde (`yayin.veritabani`, `yayin.hassas`) `on` kipi tanımlanmaz. Yeni yetki önce `CAPS` kataloğuna ve `docs/YETKI_CERCEVESI.md` belgesine eklenir.
- Merkezden müdahale (`/api/admin/fleet/agents/:id/sessions/:sid/*`): yalnız o ajanın kendi oturumunda; durdur, yanıtla, yönlendir (devam isteği), not. Merkez bu yoldan yayın yapmaz. Not ve yönlendirme Olaylar'a yazılır; notlar ajanın görev metnine bağlam olarak eklenir.
- Müşteri portföyü (`portfolio.mjs`): para hareketi yapmaz; tahsilat elle girilen muhasebe kaydıdır, silinmez, `void` ile iptal edilir; Gitmapp ödemeleri yalnız okunur. Tutarlar kuruş (TRY), yapay zekâ maliyeti USD saklanır. Müşteri e-postası ve telefonu günlüğe yazılmaz.
- Maliyet bağlama: Kod Ajanı çağrısı `cost_events.ref` = çalıştırma kimliği ile yazılır; çalıştırma model/token/krediyi `agent_runs`'a toplar.

## Test
- Yeni modül → `server/<modül>.test.mjs`. Saf mantık için `new DatabaseSync(":memory:")` ve sahte `route`; uç nokta ve yetki için `admin.test.mjs`'teki gibi gerçek sunucu (`create-admin`, `PORT=0`).
- Yetki testi şart: girişsiz 401, üye 403, yönetici 200.
- `node --test server/*.test.mjs` her PR'da yeşil.

## Sürüm
- `/api/health` içindeki `build`, `index.html` `VERSION` değerinden okunur; sunucu sürümü ayrıca elle yazılmaz.
