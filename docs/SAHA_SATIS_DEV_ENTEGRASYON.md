# Saha Satış Stüdyosu ve Saha Kontrol Merkezi · Dev Entegrasyon & Pilot Rehberi (v7.11.0)

## 1. Ekran ve Rota Haritası (Mevcut Kodla Birleşim)

| Ekran / Yüzey | Rota / Uç Nokta | Rol ve Erişim Sınırı | Mevcut Altyapı Bağlantısı |
| --- | --- | --- | --- |
| **iPad Saha Stüdyosu** | `#saha` · `/api/field/*` | Aktif saha temsilcisi (`field_reps.active=1`) veya yönetici; yalnız kendi `rep_id` kayıtları | Mevcut Gitmapp oturumu (`gms_tok`), Dot ses kilidi (`gm:voice-stop-all`, `gm:dot-voice-busy`), `qr-svg.mjs` |
| **Bugün & 3 Eğitim Provası** | `#saha` (Bugün sekmesi) · `GET /api/field/today` | Temsilcinin açık görüşmeleri, geciken takipler, çakışma korumalı ziyaret üstlenmeleri | `field_deals`, `field_prospect_claims` |
| **Sihirli Müşteri Bulucu** | `#saha` (Bulucu sekmesi) · `GET /api/field/prospects`, `POST /api/field/prospects/:pid/claim` | İzinli konum (yalnız tıklayınca) + manuel bölge; doğrulanabilir gözlem vs tahmini ihtiyaç ayrımı; otomatik arama/mesaj yok | `server/field-sales-templates.mjs` Dev aday havuzu |
| **Görüşme & 10 Çevrimdışı Demo** | `#saha` (Görüşme sekmesi) · `GET /api/field/templates`, `POST /api/field/deals/:id/{dot,demo,voice-consent,notes,demo-exception,assist,followup}` | Aynı `session_id` ve `draft_id` üzerinde sürümleme (`REV-*`); bütçe dolunca 0 ₺ hazır şablona/dar kapsama dönüş | `server/field-sales-templates.mjs`, `localStorage` çevrimdışı önbellek, native `<dialog>` önizleme |
| **Ekip Kontrol Merkezi** | `#saha` → Ekip Kontrol Merkezi · `/api/field/team/*` | Ekip yöneticisi (`field_reps.role='manager'`); sunucu tarafında yalnız kendi `team_id` kayıtları, üst sınır içi kârlılık onayı | `field_deals.team_id`, `field_reps.team_id` |
| **Gitmapp Saha Kontrol Merkezi** | `#saha-merkez` · `/api/admin/field/*` | Yalnız doğrulanmış üst yönetici (`isAdmin`); tüm ekipler, filtreler, üst sınır üstü onaylar, kesin tahsilat, ayarlar, Dev pilot yükleyici | `server/server.mjs` `/api/admin/` kapısı, `orders`, `portfolio_collections` |

## 2. Geçiş Sırası ve Mali Güvenlik (`GITMAPP_FIELD_QUOTE_REVIEW=1`)

1. **Ücretsiz demo zorunluluğu:** `demo_version >= 1` olmadan teklif kabulü (`quote-accept`) ve ön ödeme QR’ı açılamaz.
2. **Müşteri kabulü ve tek kârlılık onayı:** Güncel `dealId:revision` sürümü kabul edilir; yetkili kişi (iş büyüklüğüne göre ekip yöneticisi veya üst yönetici) 7+1 iç maliyet kalemiyle KDV hariç `Kâr = Satış − Toplam Maliyet` ve `Marj = Kâr ÷ Satış` hesabını onaylar.
3. **Revizyon geçersizleştirme:** Fiyat, indirim, paket, kapsam, hariçler, teslim tarihi veya revizyon hakkı değiştiğinde yeni sürüm açılır; eski onay ve eski deneme QR otomatik geçersiz kalır.
4. **Tekillik ve Dev koruması:** Yinelenen ödeme bildirimi veya eşzamanlı onay isteği ikinci `orders`, ikinci `portfolio_collections` veya ikinci `field_commission_entries` kaydı yaratmaz. Dev’de gerçek kart tahsilatı, alan adı satın alma ve canlı yayın kapalıdır.

## 3. Pilot (3 Satışçı, 10 Görüşme, 10 Ayrı İş Akışı Demosu)

İzole Dev ortamında `POST /api/admin/field/pilot/seed` (veya `#saha-merkez` → **10 Oturumlu Pilot Yükle (Dev)**) 3 temsilci (`SAHA-01` Merve Demir, `SAHA-02` Emre Karahan, `SAHA-03` Zeynep Arslan — 2 ayrı ekip) ve 10 özgün iş akışı demosunu yükler:

- **Kafe / Restoran (5):** QR Menü (`kafe-qr-menu` · Ada Kahve), Masa Rezervasyonu (`restoran-rezervasyon`), Gel-Al Sipariş (`kafe-gel-al`), Etkinlik Talebi (`mekan-etkinlik`), Günlük Ürün Ön Siparişi (`firin-on-siparis`).
- **Sanayi / B2B (5):** Barkodlu Stok (`sanayi-barkod-stok`), Parça Uyumluluğu (`sanayi-parca-uyum`), Fotoğraflı Servis İş Emri (`sanayi-servis-emri`), Müşteri Onayı & Garanti Takibi (`sanayi-garanti-onay`), Bayi Teklif & Sipariş Portalı (`sanayi-bayi-portal`).

## 4. Doğrulama ve Açık Kalan Gerçek Cihaz Adımları

- Sunucu ve pilot testleri: `node --test server/field-sales-templates.test.mjs server/field-sales.test.mjs server/field-sales-pilot.test.mjs server/qr-svg.test.mjs`
- Tüm sunucu regresyonu: `node --test server/*.test.mjs`
- Kural kapısı: `node tools/rules-check.mjs origin/develop HEAD`
- Chromium kabul provası (simüle tablet dikey 834×1194 / yatay 1194×834 + masaüstü 1440×900): `python3 tools/acceptance/v7110-field-sales-pilot.py`
- **Henüz doğrulanmayan (fiziksel cihaz / dış ortam):** Fiziksel iPad Safari (yatay/dikey dokunmatik + gerçek mikrofonla sesli oturum), gerçek ödeme sağlayıcısı/mutabakat, gerçek saha internet kopması testi ve 3 satışçı ile saha eğitim provaları.
