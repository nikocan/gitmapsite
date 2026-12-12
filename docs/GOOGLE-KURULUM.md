# Google Girişi ve Google Workspace Kurulum Rehberi

Bu belge Gitmapp üzerinde **Google ile Giriş**, **Gmail**, **Google Drive & Dokümanlar**, **Google E-Tablolar** ve **Google Takvim** özelliklerini etkinleştirmek için izlenecek adımları özetler.

## 1. Google Cloud İzin Ekranı (OAuth Consent Screen)

1. Google Cloud Console sayfasını aç: https://console.cloud.google.com/auth/overview (veya https://console.cloud.google.com/apis/credentials/consent)
2. **App name:** `Gitmapp`
3. **User support email:** Yönetici e-posta adresin.
4. **Audience / User Type:** **External (Harici)**.
5. Uygulama Google tarafından doğrulanana kadar **Test users** listesine kendi Gmail adresini ve test hesaplarını ekle.

## 2. Kullanılacak API'leri Etkinleştir

Aşağıdaki Google Cloud API'lerini ilgili projede etkinleştir:
- **Gmail API:** https://console.cloud.google.com/apis/library/gmail.googleapis.com
- **Google Drive API:** https://console.cloud.google.com/apis/library/drive.googleapis.com
- **Google Sheets API:** https://console.cloud.google.com/apis/library/sheets.googleapis.com
- **Google Calendar API:** https://console.cloud.google.com/apis/library/calendar-json.googleapis.com

## 3. OAuth Client ID ve Client Secret Oluştur

1. https://console.cloud.google.com/apis/credentials/oauthclient adresine git.
2. **Application type:** `Web application`, **Name:** `Gitmapp`.
3. **Authorized JavaScript origins** bölümüne ekle:
   - `https://gitmapp.com`
   - `https://dev.gitmapp.com` *(test ortamı kullanılıyorsa)*
4. **Authorized redirect URIs** bölümüne aşağıdaki 3 adresi eksiksiz ekle:
   - `https://api.gitmapp.com/api/auth/oauth/google/callback` *(Google / Gmail ile giriş)*
   - `https://api.gitmapp.com/api/me/google/callback` *(Google Workspace: Drive, Sheets, Gmail, Takvim)*
   - `https://api.gitmapp.com/api/dot/mail/gmail/callback` *(Dot ve Posta Gmail OAuth)*
   - Test ortamı (`dev.gitmapp.com`) için aynı 3 yolun `https://api-dev.gitmapp.com/...` karşılıklarını ekleyebilirsin.

## 4. Gitmapp Yönetim Panelinden Kaydet (Yeniden Başlatma Gerekmez)

1. Gitmapp'te yönetici hesabıyla oturum aç.
2. **Yönetim › Google & Workspace** (`#google-ayar`) sayfasına gir.
3. **Client ID** ve **Client Secret** alanlarını yapıştır (isteğe bağlı olarak Google Picker API Anahtarı ve Proje Numarasını da girebilirsin).
4. **Doğrula ve kaydet** düğmesine bas. Bilgiler Google OAuth sunucusuyla canlı doğrulanır, veritabanında AES-256-GCM ile şifreli saklanır ve sunucuyu yeniden başlatmadan hemen devreye girer.

> **Güvenlik:** Client Secret ve kullanıcı OAuth belirteçleri asla koda veya tarayıcıya yazılmaz; sunucuda şifreli saklanır.
