# Gitmapp Yol Haritası (2027)

Bu yol haritası, Gitmapp'in Aralık 2026 itibarıyla mevcut çekirdek altyapısı (`v9.50.x`) ile global AI app builder / vibe coding ve kişisel ajan ekosistemindeki öne çıkan kullanıcı ihtiyaçları birleştirilerek hazırlanmıştır.

---

## Faz 1 — "Sıfır Hayal Kırıklığı" Stüdyo & Güven Kalkanı

Kullanıcıların global araçlarda en çok yaşadığı iki sorun olan **yayın güvenliği kaygısı** ve **kredi yakarak hata ayıklama** sarmalını doğrudan çözer.

### Paket 1A — Yayın Öncesi Güvenlik & Hazırlık Kalkanı + Kod/Veri Geri Alma (`v9.50.13`, geliştiriliyor)
- Çok katmanlı yayın denetimi: gizli anahtar sızıntısı (`service_role` JWT, API anahtarları, özel anahtar blokları), HTML/JS sözdizimi, `GitmappAuth` / `owner_id` izolasyonu, Supabase RLS hatırlatması, `target="_blank"` güvenliği, karma `http://` içerik, SEO/viewport etiketleri ve tasarım özgünlüğü.
- Kritik sır sızıntısında sunucu tarafında yayını durdurma (`HTTP 422`).
- Güvenli bulgular için **0 kredili tek tıkla otomatik düzeltme** (`POST /api/apps/:id/shield/fix`).
- Yayın merkezinden **isteğe bağlı headless Chromium canlı testi** (`POST /api/apps/:id/shield/runtime`).
- Yalnız HTML değil **Kod + `GitmappDB` (`app_data` + `app_records`)** kapsayan **Anlık Görüntüler (`app_snapshots`)** ve geri alma öncesi otomatik `pre_restore` yedekli **Kodu / Kod + Veriyi Geri Al** akışı.

### Paket 1B — Kredi Korumalı Otomatik Onarım + Kredi Tavanı + Dondurma Modu
- Sistem/üretim kaynaklı onarımlarda kredi düşmemesi ve günlük ücretsiz onarım hakkı.
- Uzun ajan işlerinde işlem başı ve aylık kredi tavanı; bakiye bitmeden otomatik duraklatma.
- Yayın öncesi salt-okunur **Dondurma (Plan)** modu: kullanıcı açıkça "Uygula" demeden dosya/veri değişikliği yapılmaması.

### Paket 1C — Önizlemede Kredisiz Görsel Düzenleme & Konumlu Blok Ekleme (*Visual Edits*)
- `docs/STUDYO-PLANLAMA.md` içindeki `A1–A2` açık kalemlerinin tamamlanması.
- Canlı önizlemede metin, renk, görsel ve boşlukları AI çağrısı ve kredi harcamadan doğrudan düzenleme.
- Bölümler arasına konumlu şablon bloğu ve element ekleme.

---

## Faz 2 — "Demodan Gerçek İşletmeye" Geçiş

Üretilen prototiplerin gerçek işletme ve gelir süreçlerine dönüşmesini hızlandırır.

1. **Excel / CSV / Google Sheets → 1 Dakikada Çalışan Uygulama:** Yüklenen tablodan şema çıkarıp `GitmappDB` + `GitmappAuth` üzerinde arama, filtre, KPI kartı, yetkili giriş ve form ekranı üretimi.
2. **Uygulama İçi Zamanlanmış Otomasyonlar & Ödeme Şablonları:** Form/randevu tetikleyicili e-posta/bildirim hatırlatmaları, haftalık özet raporları ve ödeme bağlantısı şablonları (iyzico / PayTR / Stripe).
3. **Canlı Uygulama Analitiği ve Sağlık Paneli:** Yayınlanan projelerde günlük ziyaretçi, dönüşüm, istemci JS hata sayısı ve çalışma durumu.

---

## Faz 3 — Tek Tıkla Mobil, Çoklu Çıktı ve Otonom Asistanlar

1. **QR ile Telefonda Anında Deneme + Mağaza Hazırlık Akışı:** Mevcut `mobile-packager.mjs` hattını Stüdyo merkezine taşıma, tek tıkla imzalı APK indirme ve mağaza varlık paketi.
2. **Tek Projede Bütünleşik Çoklu Çıktı:** Aynı marka ve veriyi paylaşan Uygulama + Tanıtım Sitesi + QR Müşteri/Destek Asistanı üretimi.
3. **Kişisel Asistanlarda Olay Tetikleyicileri ve Rutinler:** `dot-factory.mjs` asistanlarına zamanlanmış rutinler, webhook/e-posta/form tetikleyicileri ve dış etki öncesi 2 dakikalık onay kapısı.

---

## Faz 4 — Altyapı Temizliği ve Viral Büyüme Motoru *(Faz 1–3 ile paralel)*

1. **Operasyonel Borçların Kapatılması:** `dev.gitmapp.com` staging arayüz 404 sorunu ile `ACIK-KONULAR.md` içindeki canlı AI, token raporlama ve SMTP/Resend onay doğrulamalarının tamamlanması.
2. **"Remiksle & Yayınla" Büyüme Döngüsü:** Ücretsiz yayınlanan projelerde sade "Gitmapp ile üretildi · Kopyala" rozeti ve `referral.mjs` davet kredisi bağlantısı.
3. **Türkçe Sektörel Hazır Sistem Galerisi:** Klinik randevu, emlak portföy, restoran QR menü, saha satış ve teknik servis şablonlarının tek tıkla markaya uyarlanması.
