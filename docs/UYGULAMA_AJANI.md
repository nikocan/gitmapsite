# Gitmapp Uygulama Ajanı (App Agent) Standardı · v9.13.0

Gitmapp artık üç tamamlayıcı ajan rolüyle çalışır:

1. **Kod Ajanı (`nikocan/*` geliştirme oturumları):** Uygulamaların kendi dalında (`claude/*` / çalışma dalı) testli geliştirme ve PR akışı yürütür; doğrulanmadan birleştirmez.
2. **Ajan Filosu (Merkez Komuta & İzin Kapıları):** Sunucu/uygulama kimliklerini, `gfa_<id>_<gizli>` anahtarlarını, `izle.sinyal`, `izle.ekran`, `merkez.komut`, `gelistir.oturum` ve `yayin.*` izinlerini yönetir.
3. **Uygulama Ajanı (EczaB2B · Oti, Order OS Flow CRM · Oti CRM ve Özel V2 Uygulamaları):** Yayınlanan uygulamaların içine yerleşen sesli/yazılı asistan katmanı ve `gitmapp-bridge/v2` köprüsüdür.

## Bağlantı ve Protokol (`gitmapp-bridge/v2`)

Uygulama Ajanı uç noktası doğrudan HTTPS çağrılarında şu üç başlıkla doğrulanır (`X-Gitmapp-Signature` tek başına geçersizdir):

- `X-Gitmapp-Agent-Id`: `gfa_<id>_<gizli>` içindeki ajan kimliği (sunucunun kendi anahtarından doğrulanır).
- `X-Gitmapp-Timestamp`: Unix saniyesi (`±300` saniye penceresi).
- `X-Gitmapp-Signature-V2`: `HMAC-SHA256(K, "<timestamp>.<ham UTF-8 JSON>")` (hex).
  - Anahtar türetme: `H = SHA256(gfa_...)` → `K = HMAC-SHA256(H, "gitmapp-bridge-v1")`.
  - Uygulama ortamında özel `GITMAPP_BRIDGE_SECRET` tanımlıysa merkez imzası onunla doğrulanır.

Desteklenen V2 eylemleri:

- `ping`: İmza ve erişimi sınar; yanıtındaki `protocol`, `runtime` (`node-vps`, `supabase-edge`, `custom-https`), `assistant` ve `caps` alanları Gitmapp'e otomatik kaydedilir.
- `chat`: `merkez.komut = "on"` gerektirir; uygulama içi özet/rapor/emir önerisi döndürür.
- `order` (`op: "scan"`): Yalnız salt okunur tanılama (`scan`) desteklenir (`merkez.komut = "on"`). Diğer emirler uygulama tarafından `422` döndürür; özel emirler Gitmapp tarafında insan onayından (`onay_bekliyor`) geçer.
- Giden kuyruk & telemetri (`izle.sinyal = "on"`): `POST /api/fleet/report`, `GET /api/fleet/bridge/poll`, `POST /api/fleet/bridge/reply`.

## Hazır Ön Ayarlar ve `crm.eczabirlik.com` (`Oti CRM`) Kurulumu

| Ön ayar | Uygulama | İçerideki asistan | Çalışma ortamı | Köprü ucu |
| --- | --- | --- | --- | --- |
| `eczab2b` | EczaB2B (`https://eczab2b.com`) | Oti | `node-vps` | `https://eczab2b.com/api/public/gitmapp-bridge` |
| `order-os-flow` | Order OS Flow CRM (`https://crm.eczabirlik.com`) | Oti CRM | `supabase-edge` | `https://xwgifzvpyjsxhkmalenr.supabase.co/functions/v1/gitmapp-bridge` |
| `custom` | Özel Uygulama | Kullanıcı tanımı | `custom-https` / seçili ortam | Yönetici formundan girilir (SSRF korumalı) |

### `crm.eczabirlik.com` Bağlantı Adımları (Yeni AI Anahtarı Almadan)

1. Gitmapp **Yönetim Komuta & Uygulama Ajanları** ekranından **CRM · Oti CRM Kur / Bağla** düğmesine basın (`POST /api/admin/fleet/presets/order-os-flow`). Üretilen tek seferlik `gfa_...` anahtarını kopyalayın.
2. Supabase (`xwgifzvpyjsxhkmalenr`) Edge Function sırlarında mevcut `GEMINI_API_KEY`’in yanında şu sırları tanımlayın:
   - `GITMAPP_FLEET_TOKEN` (kopyalanan `gfa_...` değeri)
   - `GITMAPP_AGENT_URL=https://api.gitmapp.com`
   - İsteğe bağlı `GITMAPP_BRIDGE_SECRET` (boş bırakılırsa `gfa_...` anahtarından V2 sırrı otomatik türetilir)
3. Order OS Flow içindeki `dot-crm` ve `gitmapp-bridge` Edge Function’larını dağıtın (`verify_jwt = false` `supabase/config.toml` içindedir) ve **Köprüyü Test Et (Ping)** ile doğrulayın.
4. Yönetici kullanıcılar CRM içinde **Ayarlar › Geliştirme** sekmesinden izin matrisini, sinyal gönderimini ve Gitmapp Kod Ajanı geliştirme oturumlarını doğrudan yönetebilir; **Oti CRM** içindeki canlı Gemini 4 Live sesli asistanı üzerinden `kayitAra`, `dailyBrief`, `settingsDevelopment` ve taslak `gelistirmeTaslak` akışlarını kullanabilir.
