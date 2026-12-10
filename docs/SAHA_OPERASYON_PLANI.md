# Gitmapp Saha Operasyon Planı — 10 Kişilik iPad Ekibi, Canlı Dot Demo ve QR Tahsilat İş Modeli

## 1. İş Modeli Özeti

Sahada görev yapan **10 satış ve çözüm temsilcisi**, yanlarında iPad ile doğrudan işletmelere (klinik, restoran, e-ticaret, emlak, oto servis, kurumsal hizmet vb.) gider. Geleneksel haftalar süren teklif-tasarım-sözleşme döngüsü yerine **tek bir 20 dakikalık görüşmede**:

1. **Keşif ve İstek Toplama (0–5 dk):** Müşterinin sektörü, marka rengi, hedef ürünü (web sitesi, mobil uygulama / PWA, e-ticaret, randevu/QR menü, özel yazılım) ve ihtiyaçları alınır.
2. **Canlı Dot Tasarımı ve Anlık Demo (5–15 dk):** Aynı Dot ekranı üzerinden müşteriyle konuşarak saniyeler içinde çalışan, tıklanabilir canlı demo üretilir. Tek dokunuşla **Müşteri Sunum Modu** açılarak şirket içi Merkez notları, komisyonlar ve diğer müşteriler gizlenir.
3. **Teklif ve Ön Ödeme QR (15–20 dk):** Merkez tarafından tanımlı paket seçilir; yetki tavanına kadar (ör. %10) anında indirim, aşımında tek dokunuşla Merkez onayı alınır. Ekranda sıfır bağımlılıklı **ISO/IEC 18004 QR Kod** açılır; müşteri telefonuyla okutup **Kredi Kartı (Stripe)** veya **FAST / Havale** ile ön ödemeyi (%40) anında yapar.
4. **Üretim ve Merkez Senkronu:** Ön ödeme Merkez tarafından onaylandığında (veya Stripe doğruladığında) otomatik olarak **Siparişler (`orders`)** kaydı açılır. Merkez üretim ekibi projeyi tamamlayıp canlı URL'yi doğrudan temsilcinin iPad'ine gönderir (`teslim_hazir`).
5. **Tam Teslimat, Sıralı Faturalandırma ve Yerinde Bakiye QR:** Temsilci tamamlanan ürünü müşteriye canlı gösterir, **6 haneli dijital teslim onay kodu** ile kabulü kaydeder, VKN/TCKN doğrulamalı sıralı resmi faturayı (`GMF-2026-0001`, KDV %20 + ön ödeme mahsubu) keser ve kalan bakiye için anında **Yerinde Bakiye QR Kodu** üretir. Ödeme onaylandığında dosya kapanır ve **Müşteri Portföyüne (`portfolio_collections`)** otomatik işlenir.

## 2. Rol, Yetki ve Güvenlik Matrisi

| Yetki / İşlem | Saha Temsilcisi (`/api/field/*`) | Merkez Yönetici (`/api/admin/field/*`) | Müşteri QR Sayfası (`/api/field/pay/:token`) |
| --- | --- | --- | --- |
| Kendi müşterilerini görme / yeni görüşme açma | ✅ Yalnız kendi `rep_id` | ✅ Tüm 10 temsilci | ❌ |
| Başka temsilcinin müşterisini görme | ❌ 404 İzolasyon | ✅ | ❌ |
| Canlı Dot & Demo üretimi | ✅ | ✅ | ❌ |
| Tavan içi indirim (%0–%10) | ✅ Otomatik | ✅ | ❌ |
| Tavan üstü özel indirim | ⚠️ Merkez onayına düşer | ✅ Onayla / Reddet | ❌ |
| Ön ödeme / bakiye QR oluşturma | ✅ | ✅ | ✅ Yalnız kendi token'ı |
| FAST / POS / Nakit kesin ödeme onayı | ❌ Yalnız "Bildir" | ✅ Kesin onay / Void | ⚠️ Yalnız "Ödedim" bildirimi |
| Fatura kesme (`GMF-YYYY-NNNN`) | ✅ VKN/TCKN doğrulamalı | ✅ Kes / İptal (void) | ✅ Yazdır / e-Arşiv JSON |
| Temsilci oturumunu uzaktan kapatma | ❌ | ✅ Anlık (`session_version++`) | ❌ |

## 3. Finansal ve Hukuki Güvenlik İlkeleri

- **Kuruş Hassasiyeti:** Tüm fiyat, indirim, KDV, ön ödeme ve bakiye hesapları tamsayı kuruş (TRY) olarak yapılır.
- **Silinmez Muhasebe İzi:** Ödeme ve faturalar veritabanından silinmez; hatalı kayıtlar yalnızca gerekçeli `void` (iptal) durumuna alınır.
- **Kişisel Veri Koruma:** Müşteri telefonu, e-postası ve VKN/TCKN bilgileri olay günlüklerine (`field_events`, `core_log`) yazılmaz.
- **Sıfır Dış QR Sızıntısı:** QR kodlar dış API'lere gönderilmeden doğrudan `server/qr-svg.mjs` ile sunucu içinde SVG olarak üretilir.
- **e-Arşiv / e-Fatura Hazır Çıktı:** Her fatura hem yazdırılabilir PDF-hazır HTML hem de `gitmapp-ubl-tr-ready-v1` JSON biçiminde dışa aktarılır.
