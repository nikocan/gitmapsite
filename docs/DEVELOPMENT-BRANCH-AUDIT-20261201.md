# Geliştirme dalları denetimi — 1 Aralık 2026

## Amaç ve karşılaştırma tabanı

Gitmapp'in sohbet, kodlama ve tasarım düzenini geliştirirken açık dallardaki yararlı değişiklikleri kaybetmemek; eski ekran düzenlerini ve sürüm numaralarını yeni çalışma alanına geri taşımamak.

- Doğrulanmış üretim/ana dal tabanı: `f2d84c44bacb2b474e995d1393d8f4c3a42047a3` — 6.26.4, PR #120.
- Denetimde `main` ve `develop` aynı commit'teydi.
- Yeni çalışma alanı tabanı: ayrı Sites önizlemesinden alınan 6.27.8 kaynakları.
- Birleştirme adayı çalışma dalı: `fix/workspace-ux-flow-20261201`.
- Hedef sürüm: 6.27.9. Sürüm/CHANGELOG ve ana ekran değişiklikleri çalışma alanı paketinde birlikte yönetilir.
- Bu kayıt hazırlarken açık PR'lar birleştirilmedi, kapatılmadı veya güncellenmedi; canlı yayın yapılmadı.

Kaynaklar: [main](https://github.com/nikocan/gitmapsite/tree/main), [PR #120](https://github.com/nikocan/gitmapsite/pull/120), [6.27.8 önizlemesi](https://gitmapp-calisma-alani-6277.nahitcan.chatgpt.site/).

## Açık dallar ve seçici entegrasyon kararı

| PR | Sabit ana dal kaynağıyla karşılaştırma | Karar |
| --- | --- | --- |
| [#121](https://github.com/nikocan/gitmapsite/pull/121) | Ajan modeli/bütçesi, saatli görev, yayın SHA doğrulaması ve yürütme sınırları ana dalda eksik. Kaynak commit `d1e478551990ba05e16435ca0f636250c370e3b5`, tabanı doğrudan `f2d84c4`. | Aşağıdaki 11 kod/test dosyası yeni çalışma alanına seçici uygulandı. Eski index/sürüm ve kabul dosyaları taşınmadı. |
| [#116](https://github.com/nikocan/gitmapsite/pull/116) | `skills/erp.css` içindeki kategori yüksekliği ana dalda hâlâ `calc(100dvh - 40px)`. | `var(--app-h)` düzeltmesi güncel UI paketine alındı; eski 6.26.2 sürümü taşınmadı. |
| [#101](https://github.com/nikocan/gitmapsite/pull/101) | Ana dalda `ChatPage`, `.mode-sw`, `CopilotThread` için `page`/`toStudio` ve sohbet modu sunucu kuralı yok. Kabul betiğinin depoda bulunması işlevin mevcut olduğunu kanıtlamıyor. | Eylemsiz sohbet sözleşmesi ve proje bağlamı 6.27.9 Stüdyo konuşmasına uyarlandı; eski index yerleşimi taşınmadı. |
| [#69](https://github.com/nikocan/gitmapsite/pull/69) | Opak beceri detay yüzeyi ana dalın `skills/erp.css` dosyasında mevcut; dosya index başında yükleniyor. PR #120 genel pencere yüzeylerini de düzeltmiş. | Eski CSS/sürüm patch'i yinelenmemeli. Yeni açık/koyu tema sorunları güncel tokenlar üzerinde çözülmeli. |
| [#1](https://github.com/nikocan/gitmapsite/pull/1) | Eski `StageInspector`, `design-stage.js` ve `/api/ai/element` adları yok; güncel `DesignScene` ve `/api/ai/design` aynı düzenleme ihtiyacını karşılıyor. | İkinci tasarım sistemi eklenmemeli. Yeni tasarım sahnesi üzerinde ilerlenmeli. |
| [#66](https://github.com/nikocan/gitmapsite/pull/66) | `GtSectorPicker`, `gtSectorQuestion`, `gtSectorProjects` ana dalda yok. 12 sektör için teknik soruya iş akışı ekleyen arayüzdür. | Sonraki ayrı kapsam. Bu işlev tam bir sektör uygulaması olarak sunulmamalı. |
| [#44](https://github.com/nikocan/gitmapsite/pull/44) | `GM_LANGS`, `I18N`, `creditMoney`, `extDeps` ve sunucu dil bağlamı ana dalda yok. Aynı patch eski `.sp2` panel düzenini de içeriyor. | Dil/para birimi davranışı ayrı paket olmalı; eski 5.70 arayüzü yeni düzenin üzerine taşınmamalı. |
| [#87](https://github.com/nikocan/gitmapsite/pull/87) | Ajan runtime, kalıcı oturum/kuyruk, çalışma alanı ve bağımsız beceri denetimi ana dalda yok. Güncel dal ucunda import, aktivasyon, eski enjeksiyon, iptal ve geri alma denetimleri de var. | Ayrı runtime entegrasyonu. UI onarımına topluca eklenmemeli; gerçek sağlayıcı, yürütücü, tarayıcı ve yayın bağlantıları için kalan kapılar denetlenmeli. |

## PR #121'den uygulanan dosyalar

Kaynak: `f2d84c44bacb2b474e995d1393d8f4c3a42047a3..d1e478551990ba05e16435ca0f636250c370e3b5` farkının aşağıdaki yolları. Önce `git apply --check` geçti, ardından yalnız bu yollar uygulandı. 6.27.8 kaynaklarıyla bu dosyalarda patch çakışması çıkmadı.

| Dosya | İşlev / doğrulama |
| --- | --- |
| `server/agent-hub.mjs` | Ajan başına model, yanıt sınırı, günlük çalıştırma/kredi sınırı; kalıcı kredi rezervasyonu; görev ve yeniden başlatma durumları. |
| `server/agent-hub-policy.test.mjs` | Eşzamanlı bütçe, model seçimi, geri alma, sahiplik, duraklatma ve yeniden başlatma regresyonları. |
| `server/hub-schedule.mjs` | Günlük/haftalık görev saatleri ve IANA saat dilimi hesabı. |
| `server/hub-schedule.test.mjs` | İstanbul takvimi, yaz saati ileri/geri geçişleri, eski kayıt uyumu ve bozuk girişler. |
| `server/code-agent.mjs` | Tam PR dosya listesi; PR/SHA kimliği; yerel Python kapatma; Node çalışma sınırları. |
| `server/code-agent.test.mjs` | Kod ajanı akışı, yürütme sınırları, ortam temizliği ve zaman aşımı. |
| `server/dev-session.test.mjs` | Aynı PR'da devam, dosya sayfalama, hassas yol adı değişimi, eski onay ve değişen SHA/yetki reddi. |
| `server/fleet.mjs` | Yayın isteğinin proje/oturum/PR/SHA/yetki bağlamına bağlanması ve son denetim. |
| `skills/agent-hub.js` | Rol/model/sınırlar, çalıştırma durumu, hedef ve saatli görev düzenleme arayüzleri. |
| `skills/agent-templates.js` | Uzman ajan ve eğitim açıklamalarının gerçek yeteneklerle uyumu. |
| `skills/core-panel.js` | Uygulama asistanı, Kod Ajanı ve sunucu bağlayıcısı rollerinin açıklanması. |

`server/server.mjs` bu seçici aktarımın parçası değildir; yeni sohbet davranışıyla ilgili değişiklikler ayrı çalışma kapsamında yönetilir.

### Eski aktarım eksikliğinin çözümü

PR #121 içindeki `validation/screens/v6265/index.patch` yalnız 24 satırlık sürüm/CHANGELOG ve Kod Ajanı açıklama farkıdır. **6.27.8 ekran tasarımı bu patch'in içinde değildir.**

Yeni çalışma dalına eski `index.patch`, `GITHUB_AKTARIM_DURUMU.md`, v6265 ekranları, `tools/acceptance/v6265.mjs`, eski README bölümü ve herhangi bir workflow taşınmadı. Sürüm notu ve Kod Ajanı açıklamasının anlamı mevcut index üzerinde 6.27.9 altında birleştirildi; sürüm geriye düşürülmedi.

Kod Ajanı için aktarılacak anlam:

> Bağlı projenin kodunu Gitmapp merkezinden geliştirir: okur, planlar, ayrı dalda değişiklik hazırlar, PR açar ve testleri izler. Uygulama içinden açılan geliştirme oturumlarında yayın, ayrı onay ister.

## Doğrulama kanıtları

### Geçmiş GitHub kanıtı

- Ana dal 6.26.4: [Testler 46555201347](https://github.com/nikocan/gitmapsite/actions/runs/46555201347) — Node 22, 168/168 sunucu testi ve kural kapısı başarılı.
- Ana dal 6.26.4: [Pages 46555199612](https://github.com/nikocan/gitmapsite/actions/runs/46555199612) — aynı commit için build/deploy başarılı. API/VPS sürümünü tek başına kanıtlamaz.
- PR #121: [Testler 46582993454](https://github.com/nikocan/gitmapsite/actions/runs/46582993454) — Node 22.23.5, 195/195 sunucu testi başarılı; uygulanmamış index VERSION/CHANGELOG nedeniyle kural kapısı başarısız.
- Bu geçmiş sonuçlar yeni 6.27.9 birleşik adayının test sonucu değildir.

### Seçici aktarım sonrası yerel doğrulama

Ortam: Node `v24.22.3`. Hedefli ajan testleri sahte sağlayıcı/izole test verileri kullanır; gerçek müşteri hesabında veya gerçek yayın üzerinde işlem yapılmaz.

```sh
node --test server/agent-hub.test.mjs server/agent-hub-policy.test.mjs server/hub-schedule.test.mjs server/code-agent.test.mjs server/dev-session.test.mjs
```

Sonuç: **44/44 geçti; başarısız ve atlanan test yok.** Kapsam: ajan oluşturma/yetiştirme/görevlendirme, eşzamanlı bütçe, saat dilimi, izin ve sahiplik, duraklatma, yarım kalan iş, PR dosya sayfalama, değişen commit/onay/yetki ve yerel yürütme sınırları.

```sh
node --test server/fleet.test.mjs server/fleet-perms.test.mjs
```

Sonuç: **7/7 geçti; başarısız ve atlanan test yok.** Filo kaydı, ajan anahtarı, sinyal/komut sonucu, yönetici yetkisi, varsayılan ret ve günlük yetki sınırları doğrulandı. İki hedefli çalıştırmanın toplamı **51 test**tir.

Üç değişen skill JavaScript dosyası ile dört sunucu modülünde `node --check` başarılı. `git diff --check` de geçti.

### Birleşik aday kaydı

| Kontrol | Durum / kanıt |
| --- | --- |
| Filo ve yetki regresyonları | Yerel Node 24.22.3: 7/7 başarılı; yukarıdaki komut. |
| Değişen JavaScript dosyalarının sözdizimi | 7 modülde `node --check` ve `git diff --check` başarılı. |
| Tüm sunucu testleri | Yerel Node 24.22.3: 206/206 geçti. |
| Kural kapısı | `node tools/rules-check.mjs origin/main HEAD`: `f2d84c4..d8fd1f3` aralığında başarılı; sıfır hata/uyarı. Son belge güncellemesinden sonra tekrar doğrulanır. |
| 6.27.9 arayüz kabulü | 63/63 mantık testi; sohbet, plan onayı, komut/şablon/beceri araması ve masaüstü/tablet/telefon tarayıcı gözlemleri. [Rapor](../validation/screens/v6279/README.md). Ajan işlemleri gerçek hesapta denenmedi. |
| Gerçek sağlayıcı davranışı | Erişilebilir ortamda doğrulanacak; sentetik testler gerçek yanıt kalitesi kanıtı değildir. |
| GitHub PR / CI | Bağlı GitHub hesabıyla aktarım ve `develop` hedefli PR hazırlanıyor; henüz Node 22 sonucu yok. |
| Yayın | Bu çalışma kapsamında canlı yayın yapılmadı. Aday `develop` incelemesi içindir; yayın ayrı adımda site/API build eşleşmesiyle doğrulanmalıdır. |

## Bilinen sınırlar

- Ajanı duraklatmak yeni işleri engeller; başlamış işi iptal edilmiş gibi göstermez.
- Günlük bütçe günü Europe/Istanbul'a göre hesaplanır; görevin seçilen saat dilimi ayrı tutulur.
- Yeniden başlatmada yarıda kalan işler hata durumuyla görünür; sonucu belirsiz model rezervasyonları tüketim sınırını korur.
- Node izin sınırı ağ erişimini kesen tam bir işletim sistemi sandbox'ı değildir. Bu aktarım böyle bir garanti vermez.
- Depodaki mevcut CI yalnız sunucu testleri ve kural kapısını çalıştırır; arayüz kabulü ayrıca kaydedilmelidir.
- Hermes kurulumu veya entegrasyonu bu aktarımın parçası değildir.
