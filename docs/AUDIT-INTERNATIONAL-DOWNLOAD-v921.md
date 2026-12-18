# Gitmapp İndirilebilirlik, Uluslararası Pazar, Marka ve Uyum Denetim Raporu (v9.21.0)

**Tarih:** 2026-12-18  
**Dal:** `feat/downloadable-global-readiness-v921`  
**Hedef Platformlar:** Android (APK v2 + Google Play AAB), iOS / iPadOS (Tam Ekran WebClip + App Store IPA), Masaüstü PWA (macOS / Windows / Linux), Web (`gitmapp.com`)

---

## 1. Yönetici Özeti

Bu çalışma, Gitmapp ekosistemini hem teknik olarak **her platformda gerçek indirilebilir** bir uygulama hâline getirmek hem de uluslararası pazarda (App Store, Google Play, AB GDPR/EU AI Act, ABD CCPA ve Türkiye 6698 sayılı KVKK / Mesafeli Sözleşmeler Yönetmeliği) yayın ve denetim standartlarına eksiksiz hazırlamak amacıyla gerçekleştirildi. Denetimde tespit edilen paketleme, görsel kimlik, çeviri, dokunma ergonomisi, yasal şeffaflık, ödeme ön bilgilendirmesi ve sunucu güvenliği açıklarının tamamı kapatıldı.

---

## 2. Tespit Edilen Eksikler ve Uygulanan Çözümler

| Alan | Tespit Edilen Sorun | Uygulanan Çözüm |
| --- | --- | --- |
| **İndirilebilir Dağıtım** | Web dışında kullanıcıya doğrudan sunulan Android APK, iOS profili, Mağaza Capacitor paketi ve SHA-256 doğrulamalı indirme merkezi yoktu; `mobile-packager.mjs` içindeki özel 144px/paket adı desteği eksikti. | `server/mobile-packager.mjs` `packageId` ve `iconPng144` destekli güncellendi. `server/app-distribution.mjs` ile `/api/app/download/{meta,gitmapp-android.apk,gitmapp-ios.mobileconfig,gitmapp-store-bundle.zip}` uçları eklendi; kalıcı `platform_apk_signing_v1` sertifikasıyla APK v2 imzası (`com.gitmapp.studio`) doğrulandı. İki dilli `/indir/` sayfası ve uygulama içi `#indir` ekranı (`DownloadCenterPage`) eklendi. |
| **Marka Kimliği & İkonlar** | `tools/build_brand.py` standart dışı CSS `clip-path="inset(...)"` kullanıyordu; OG (1200×630) görseli, `144x144` PWA ikonu ve mağaza `screenshots` alanları eksikti; ikon önbellek sürümleri uyumsuzdu. | Standart SVG `<clipPath id="gm-tile-clip">` ve >=7px optik boşluklu monogram ile `brand/*`, `pwa/favicon-32.png`, `pwa/icon-{144..1024}.png`, maskable ikonlar, `brand/og-image.png` ve masaüstü/mobil ekran görüntüleri yeniden üretildi; `manifest.webmanifest`, `sw.js` ve `index.html` `?v=corp3` sürümüne hizalandı. |
| **Kurumsal & Kılavuz Çeviri / UX** | `/kurumsal/` İngilizce modunda `SIM_DATA`, Saha Satışı maddeleri, Mimari satırları ve alt bilgi kısmen Türkçe kalıyordu; mobil dokunma hedefleri 44px altındaydı; açık/koyu tema geçişi ve indirme/yasal bağlantılar eksikti. | `/kurumsal/` %100 İngilizce kapsamına alındı, açık/koyu tema anahtarı eklendi, mobil hedefler `>=44px` yapıldı, `/indir/` ve `/yasal/` bağlantıları ile OG meta etiketleri eklendi. `/kilavuz/` header `v9.21.0` güncellendi, `#indir-dagitim` ve `#yasal-haklar` bölümleri eklendi. |
| **Yasal Uyum & Hesap Hakları** | Kayıt, ödeme ve Keşfet akışlarında zorunlu yasal dokümanlar, EU AI Act Madde 50 şeffaflığı, veri taşınabilirliği (JSON export), parolasız OAuth uyumlu kalıcı hesap silme ve içerik ihlal bildirimi eksikti. | `server/compliance.mjs` (`GET /api/legal/meta`, `POST /api/me/consent`, `GET /api/me/export`, `DELETE /api/me` / `POST /api/me/delete`, `POST /api/legal/report`, `/api/admin/compliance/reports*`) geliştirildi. `/yasal/` iki dilli yasal merkezi oluşturuldu. |
| **Ödeme & Kayıt Akışları** | `BuyCredits` ön bilgilendirme/mesafeli satış onayı olmadan ödeme başlatıyordu; ödenmiş ödemeler için yazdırılabilir makbuz yoktu; `WelcomeGate`/`AuthBox` kayıt formlarında rıza kaydı yoktu. | `BuyCredits` içine KDV dahil dijital teslimat & uluslararası kart notu + onay kutusu eklendi. `BillingHistory` satırlarına HTML kaçışlı yazdırılabilir `Makbuz` eklendi. `WelcomeGate`, `AuthBox` ve `POST /api/auth/register` rıza zaman damgası kaydetti. |
| **Sunucu Güvenliği & İndeksleme** | Nginx/Netlify yapılandırmaları `/server`, `/tools`, `/deploy`, `*.md` kaynak dosyalarını kapatmıyordu; API yanıtlarında `Cache-Control: no-store` ve güvenlik başlıkları eksikti; `robots.txt` / `.well-known/*` yoktu. | `server/server.mjs` içine `Referrer-Policy`, `X-Frame-Options: DENY` ve `/api/(auth|me|billing|admin)/` için `no-store` eklendi. `deploy/setup-vps.sh` ve `netlify.toml` iç dizinleri 404 ile kapattı, `/.well-known/*` ve `HSTS` / `Permissions-Policy` açıldı. |
| **Uygulama İçi PWA & Erişilebilirlik** | Çift `beforeinstallprompt` dinleyicisi ve fallback tutarsızlığı vardı; `.ag-top-fb-btn` mobilde küçüktü; çok satırlı `<label>` içindeki alanlarda `aria-label` eksikti. | `window.__gmInstallPrompt` tekilleştirildi ve fallback `#indir` ekranına bağlandı. Native `<dialog>.showModal()` ile `AccountDeletionDialog` ve `ContentReportDialog` eklendi, K7 `aria-label` kontrolleri tamamlandı ve mobil düğmeler >=44px'e yükseltildi. |

---

## 3. Uluslararası Pazar ve Rakip Karşılaştırması

| Yetenek / Platform | Gitmapp v9.21.0 | Lovable | Bolt.new | Replit | Cursor | v0 |
| --- | --- | --- | --- | --- | --- | --- |
| **Doğrudan APK v2 + iOS WebClip İndirme** | Var (`com.gitmapp.studio`, SHA-256) | Yok (yalnız web) | Yok (Expo Go gerekli) | Mobil uygulama sınırlı | Yok (masaüstü IDE) | Yok |
| **Tek Tuşla Google Play / App Store Capacitor ZIP** | Var (hazır ikon/izin paketi) | Yok | Kısmi (manuel Expo) | Kısmi | Yok | Yok |
| **Sesli & Çok Modelli AI Orkestra + BYOK** | Var (Gopilot + Gemini/OpenAI/OpenRouter) | Kısıtlı (kendi planı) | Kısıtlı | Var | Var (IDE içi) | Kısıtlı |
| **İki Dilli TR/EN Yasal & EU AI Act Şeffaflık Merkezi** | Var (`/yasal/`, alt işleyiciler) | Yalnız EN | Yalnız EN | Yalnız EN | Yalnız EN | Yalnız EN |
| **Self-Servis Tam JSON Dışa Aktarma & Anında Silme** | Var (`/api/me/export`, `DELETE /api/me`) | Destek bileti / kısmi | Hesap ayarları | Hesap ayarları | Hesap ayarları | Vercel hesabı |
| **Türkçe + Uluslararası Kart Ödemesi & Makbuz** | Var (Stripe TRY + Havale + Makbuz) | USD Kart (Stripe) | USD Kart | USD Kart | USD Kart | USD Kart |

Gitmapp'in uluslararası konumu; **web uygulamasından mobilde gerçek kurulabilen APK/iOS/Capacitor çıktılarına köprü kurması**, **çift dilli (TR/EN) KVKK + GDPR + EU AI Act uyumluluğu**, **BYOK (kendi API anahtarınla sıfır kredi)** ve **tek seferlik süresiz kredi modeli** ile abonelik yorgunluğu yaşayan geliştiriciler ve KOBİ ekiplerinde net bir farklılaşma sağlar.

---

## 4. Mağaza ve Mevzuat Uyum Matrisi

- **Google Play Store:**
  - *Account Deletion Policy:* Uygulama içi (`Hesabım -> Hesabımı Sil` & `Ayarlar -> Gizlilik`) ve web tabanlı silme rehberi (`https://gitmapp.com/yasal/#hesap-silme`) hazır; kişisel veriler silinirken ödenmiş muhasebe kayıtları anonimleştirilir (`user_id = NULL`).
  - *Data Safety & User Generated Content:* `GET /api/me/export` veri taşınabilirliği; `AppDetail` ve ayarlar üzerinden `POST /api/legal/report` uygunsuz içerik bildirimi çalışır.
  - *Android Manifest & App Links:* `com.gitmapp.studio` APK v2 imzalı (`apksigner` + `aapt2` doğrulamalı); `.well-known/assetlinks.json` şablonu hazır.
- **Apple App Store:**
  - *Guideline 5.1.1(v) Account Deletion:* OAuth-only hesaplar için parola gerektirmeyen `HESABIMI SIL` onaylı anında silme akışı mevcut.
  - *Guideline 1.2 UGC Reporting:* Keşfet/Mağaza uygulama detayında `Bildir` düğmesi ile moderasyon kuyruğu bağlı.
  - *Universal Links & WebClip:* `.well-known/apple-app-site-association` ve `gitmapp-ios.mobileconfig` hazır.
- **GDPR (AB) & 6698 Sayılı KVKK (TR):** Madde 15/17/20 erişim, silme, taşınabilirlik, kayıt anı açık rıza versiyonlaması (`terms_accepted_at`, `terms_version`, `privacy_version`) ve alt işleyici tablosu sunuldu.
- **EU AI Act (Madde 50):** Yapay zekâ üretimi şeffaflık bildirimi ve model/sağlayıcı listesi `/yasal/#yapay-zeka` altında yayımlandı.
- **Mesafeli Sözleşmeler Yönetmeliği:** `BuyCredits` modalında KDV dahil bedel, cayma/dijital anında ifa bilgilendirmesi, onay kutusu ve sunucu tarafında `consent_at` / `consent_version` zaman damgası kaydı (`POST /api/billing/checkout`) ile uluslararası tarayıcı diline duyarlı Stripe Checkout (`tr`/`auto`) zorunlu hâle getirildi.

---

## 5. Faz 2 (v9.23.0) Derin Denetim Bulguları ve Ek İyileştirmeler

1. **Yerel Android APK WebView Kabuğu (`android/agent-shell/MainActivity.java`):** Dosya yükleme (`onShowFileChooser` + çoklu seçim), `DownloadManager` üzerinden doğrudan indirme desteği, `CookieManager` ile 3. taraf çerez uyumu, `singleTask` için `onNewIntent` derin bağlantı yönlendirmesi ve alt alan adı (`www.` / `app.`) izni eklenerek `agent-shell-template.apk` Android SDK 35 + Java 21 ile yeniden derlendi.
2. **Capacitor Mağaza Paketi (`server/mobile-packager.mjs`):** Apple App Store uyumu için `NSCameraUsageDescription` ve `NSPhotoLibraryUsageDescription` plist girdileri, `*.gitmapp.com` navigasyon izni ve kurumsal koyu palet (`#0d1321` / `#38bdf8`) eklendi.
3. **Core Agent, Yönetici Moderasyonu & Pro/Sahne GDPR Uyumu:** `server/core-agent.mjs` içine açık `compliance_reports` kayıtlarını tespit eden `compliance_reports` kuralı, `Yönetim merkezi` (`AdminHome`) içine `AdminComplianceReports` paneli eklendi; `GET /api/me/export` ve `DELETE /api/me` PR #470 ile gelen `billing_profiles`, `user_licenses` ve `payments.billing_snapshot` alanlarını kapsayacak şekilde genişletildi (`pro-checkout` dahil isteğe bağlı rıza zaman damgası ve checkout `locale`).
4. **Tam Tarayıcı Denetimi Düzeltmeleri:** Kalan 4 adet `?v=corp2` görseli `?v=corp3` sürümüne yükseltildi; yetkisiz kullanıcıların `#saha` açılışındaki 403 ağ hataları temiz erişim bilgi kartıyla önlendi; `#studio`, `#tasarim-kutuphanesi`, `#kesfet`, `#musteri-avi`, `#siparislerim` ve `#indir` ekranlarındaki küçük dokunma hedefleri >=38–44px'e çıkarıldı; `spectrum/download-legal.css` yeni `unified.css` açık/koyu tema belirteçleriyle hizalandı.

---

## 6. Kalan Manuel / Operasyonel İşlemler (Depo Dışı)

Kod tabanı dışında geliştirici/işletmeci tarafından canlı ortama geçerken tamamlanması gereken dış hesap adımları:

1. **Google Play App Signing SHA-256:** Google Play Console'da ilk AAB yüklendikten sonra üretilen *App Signing key certificate SHA-256* değerini `.well-known/assetlinks.json` içindeki `00:00:...:00` yer tutucu parmak iziyle değiştirmek.
2. **Apple Developer Team ID & Xcode Archive:** Apple Developer Portal üzerindeki 10 haneli Team ID değerini `.well-known/apple-app-site-association` içindeki `TEAMID.com.gitmapp.studio` alanına yazmak ve macOS Xcode üzerinden `gitmapp-store-bundle.zip` ile `.ipa` derleyip App Store Connect'e yüklemek.
3. **Kurumsal Resmi Sicil Bilgileri:** `yasal/index.html` künye bölümündeki MERSİS, Vergi Dairesi/No ve KEP adresi alanlarını güncel resmi ticari sicil bilgileriyle doldurmak (alanlar placeholder olarak işaretlenmiştir).
4. **Üretim Ortamı & Web Dağıtımı:** `deploy/setup-vps.sh` Nginx sertleştirme kurallarını canlı sunucuda uygulamak ve `GMS_ENV=production`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` değişkenlerini doğrulamak.
