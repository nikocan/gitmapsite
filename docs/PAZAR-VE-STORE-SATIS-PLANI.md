# Gitmapp Pazar Değerlendirmesi, $199 Pro Konumlandırması ve Store Yayın Planı

## 1. Pazar Konumlandırması ve Rakip Karşılaştırması

Yapay zekâ destekli uygulama geliştirme araçlarının büyük çoğunluğu ($20–$200/ay arası) tekrarlayan aylık abonelik modeliyle çalışır. **Gitmapp Pro ($199 tek seferlik lisans + 2.000 başlangıç kredisi + BYOK)** modeli, özellikle Türkiye ve gelişmekte olan pazarlardaki bağımsız geliştiriciler, KOBİ'ler ve dijital ajanslar için belirgin bir maliyet avantajı sağlar.

| Platform | Fiyatlandırma | Hazır Asistan + QR/Mobil | BYOK (Kendi API'n) | Eğlenceli/Oyun Sahnesi | Store Release ZIP |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Gitmapp Pro** | **$199 tek seferlik** | **Var (SpringBoard + 5/5 Test)** | **Var (AES-256-GCM)** | **Var (`Eğlenceli Gitmapp`)** | **Var (Capacitor + Metadata)** |
| Lovable / Bolt | $20–$100 / ay ($240–$1.200/yıl) | Kısıtlı | Yok / Sınırlı | Kısıtlı | Manuel |
| Cursor / Windsurf | $20–$40 / ay | Masaüstü IDE (No-Code yok) | Sınırlı | Yok | Yok |
| Replit Core | $20–$25 / ay | Yok | Yok | Var | Yok |

### Öne Çıkan Rekabet Avantajı ("Gitmapp Sahne + Antigravity Uyumu")
1. **Geliştirici Sahnesi (`Planla → Kodla → 3'lü Denetmen → Yayınla`):** Antigravity ajan akışını doğrudan kullanıcı arayüzüne taşır. Teknik kullanıcıya tam kontrol, BYOK desteği ve sıfır regresyon denetimi sunar.
2. **Asistan Oluşturucu Sahnesi (`Hedef Seç → Modül & Hafıza → 5/5 Öz-Test → Telefon & QR`):** Teknik bilgisi olmayan KOBİ sahipleri için birkaç dakikada çalışan AI asistanı kurup telefonlarına indirir.
3. **Eğlenceli Gitmapp Sahnesi (`Fikir Kıvılcımı → Hızlı Sahne → Canlı Oyna → Paylaş`):** Oyunlar ve interaktif mikro deneyimler üreten yaratıcı kullanıcılar için canlı enerjik arayüz.

---

## 2. Hedef Müşteri Segmentleri ve $199 Değer Önerisi

1. **Bağımsız Geliştiriciler & Freelancerlar (Türkiye + Global):** İlk müşteri projesinde $199 lisans maliyetini çıkarır; aylık kira ödemeden kendi API anahtarıyla sınırsız üretim yapar.
2. **Dijital Ajanslar & Saha Satış Ekipleri:** 15 dakika içinde canlı müşteri demosu ve sektöre özel Asistan/ERP modülü kurarak dönüşüm oranını artırır.
3. **Oyun & İçerik Üreticileri:** Tek sayfadan Canvas/3D mikro oyun üretip Store'a paketler.

---

## 3. Kanal Bazlı Birim Ekonomisi ($199 Satış Başında)

| Satış Kanalı | Brüt Satış | Tahmini Komisyon / Kesinti | Net Gelir | Net Marj |
| :--- | :---: | :---: | :---: | :---: |
| **Web Direkt (Stripe USD)** | $199.00 | ~$6.07 (%2.9 + $0.30) | **~$192.93** | **%96.9** |
| **Havale / EFT (TRY veya USD IBAN)** | $199.00 eşdeğeri | $0 – $1 | **~$198–$199** | **%99.5+** |
| **App Store / Google Play (%15 Small Business)** | $199.00 | $29.85 (%15) | **$169.15** | **%85.0** |
| **App Store / Google Play (%30 Standart)** | $199.00 | $59.70 (%30) | **$139.30** | **%70.0** |

> **Fiyatlandırma Tavsiyesi:** Web Checkout (Stripe USD + Havale/EFT) ana satış hunisi olarak öne çıkarılmalıdır. App Store / Google Play içinde ise Apple Small Business Program (%15 komisyon) başvurusu yapılıp $199 (`com.gitmapp.pro.lifetime` / `gitmapp_pro_lifetime`) Non-Consumable ürün bağlanmalıdır.

---

## 4. App Store & Google Play Uyumluluk Kontrolü

- **Apple Guideline 3.1.1 (Ödeme Kuralları):** iOS uygulaması içinde dijital özellik kilidi açılıyorsa Apple In-App Purchase (`com.gitmapp.pro.lifetime`) sunulur; web üzerinden alınan lisanslar hesap girişiyle otomatik senkronize olur (`Account > Hesabım`).
- **Apple Guideline 4.2.6 (Şablon Uygulamalar):** Müşterilerin ürettiği ticari uygulamalar müşterilerin kendi geliştirici hesaplarından yayınlanır; Gitmapp uygulaması ise kendi başına tam stüdyo + kişisel asistan yönetim aracıdır.
- **Zorunlu Mağaza Sayfaları (Hazırlandı):**
  - Gizlilik Politikası: `/kurumsal/gizlilik.html`
  - Kullanım Koşulları: `/kurumsal/kullanim-kosullari.html`
  - Hesap ve Veri Silme (Google Play Zorunlu): `/kurumsal/hesap-silme.html`
  - Destek URL'si: `/kurumsal/destek.html`

---

## 5. 30 Günlük Store Çıkış Yol Haritası

1. **1–5. Gün (Hesap & Ödeme Hazırlığı):** Admin › `Kredi ve ödemeler` › `$199 Pro ve Mağaza Yayını` sekmesinden Stripe Canlı Anahtarları (`sk_live_…`), TRY/USD IBAN + SWIFT, şirket ünvanı ve Vergi No girilir.
2. **6–12. Gün (Mağaza Hesapları & Görseller):** Google Play Console ($25 tek seferlik) ve Apple Developer Program ($99/yıl) hesapları açılır; `Geliştirici`, `Asistan Oluşturucu`, `Eğlenceli Gitmapp` modları için 6.7" ekran görüntüleri eklenir.
3. **13–18. Gün (Store Release ZIP & Derleme):** Admin panelden **Store Yayın Paketi İndir (ZIP)** alınır (`capacitor.config.json`, `google-play-tr.json`, `app-store-tr.json`, Data Safety & Privacy JSON hazır gelir). Android Studio (`AAB`) ve Xcode (`IPA`) testleri tamamlanır.
4. **19–30. Gün (Yayın & Lansman):** TestFlight + Google Play Closed Testing sonrası ilk 50 erken erişim müşterisine $199 ömür boyu Pro lisans ile lansman yapılır.
