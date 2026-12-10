# Gitmapp Dot Ekosistem Mimarisi — Kendini Geliştiren Zero-UI Yapay Zekâ İşletim Sistemi

## 1. Vizyon: Tasarım Olmadan Konuşarak Yaşanan Yazılım

Geleneksel ERP, CRM ve üretkenlik yazılımları kullanıcıyı onlarca menü, sabit form ve karmaşık kurulum ekranlarına hapseder. **Gitmapp Dot Fabrikası (`#dot-fabrika`, `server/dot-factory.mjs`)** bu yaklaşımı tersine çevirir:

- **Kullanıcı Kendi Dot'larını Üretir:** Yönetici & E-Posta Özeti, CRM & Satış, ERP & Nakit Akışı, Saha Koordinasyonu, Kişisel Ölçüm veya tamamen özel bir rol için saniyeler içinde bağımsız Dot asistanları oluşturulur.
- **Zero-UI Anlık Yüzey:** Kullanıcı telefonda veya ekranda konuşur (*"Bugünkü mailleri özetle"*, *"18.500 TL bulut gideri kaydet"*, *"Müşteri tahsilat takip modülü kur"*). Arka planda veritabanı şeması ve KPI formülleri otomatik kurulur; ekrana **sadece o an gereken kart, tablo veya ölçüm** gelir.
- **Veri Kayıpsız Öz-Evrim (Self-Evolution):** İhtiyaç büyüdüğünde *"Bu modüle ödeme vadesi ve öncelik alanı ekle"* denir. Dot geçmiş kayıtları bozmadan şemayı `v1 → v2 → v3` olarak genişletir ve denetim izine yazar.
- **Kapatılamaz Güvenlik Kalkanı:** Okuma, kayıt, özet ve eklemeli modül evrimi kullanıcı tercihine göre hızlı çalışırken; **dışarıya e-posta/mesaj gönderme, para/ödeme hareketi ve veri silme** her zaman **İnsan Onayı Kartına (`dot_factory_approvals`)** düşer.

## 2. Dört Katmanlı Teknik Mimari

1. **Ses ve Zero-UI Katmanı (`spectrum/dot-factory.js`, `spectrum/dot.js`, `spectrum/dot-call.js`):**
   - WebRTC Realtime ses ve Web Speech Türkçe sesli komut desteği.
   - Komut niyetine göre dinamik olarak çizilen KPI, tablo, e-posta özeti ve onay kartları.
2. **Orkestrasyon ve Öz-Evrim Çekirdeği (`server/dot-brain.mjs`, `server/dot-factory.mjs`):**
   - Çoklu dil modeli yedekleme (failover) + yerel Türkçe niyet ve tutar ayrıştırıcı (çevrimdışı/düşük bağlantıda bile kesintisiz çalışma).
   - Eklemeli (additive) şema sürümleme: `dot_agents`, `dot_modules`, `dot_records`, `dot_factory_turns`.
3. **Güvenlik, İzolasyon ve Denetim Katmanı (`dot_factory_approvals`, `dot_factory_audit`):**
   - Her kullanıcı yalnızca kendi `owner_id` kapsamındaki asistan ve kayıtlara erişebilir.
   - Kilitli yüksek-risk politikaları: `require_approval_external`, `require_approval_money`, `require_approval_archive` kapatılamaz.
4. **Saha ve Kurumsal Vitrin Katmanı (`server/field-sales.mjs`, `server/qr-svg.mjs`, `kurumsal/index.html`):**
   - Saha iPad Stüdyosu (`#saha`), Merkez Komuta (`#saha-merkez`), Uygulama içi Ekosistem Vitrini (`#ekosistem`) ve küresel pazar için çift dilli (TR/EN) kurumsal tanıtım sitesi (`kurumsal/index.html`).

## 3. Doğrulama ve Testler

- Birim & uçtan uca sunucu testleri: `node --test server/qr-svg.test.mjs server/field-sales.test.mjs server/dot-factory.test.mjs`
- Tüm sunucu regresyonu: `node --test server/*.test.mjs`
- Anayasa kural kapısı: `node tools/rules-check.mjs`
