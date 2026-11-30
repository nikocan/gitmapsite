# Geliştirme modu: Core agent uygulamanın içinden geliştirme yapar

Bu belge, Core agent bir uygulamaya (ilk örnek **EczaB2B**, içindeki yönetici asistanı **Oti Yönetim**) yerleştiğinde açılan **geliştirme modunun** kurallarını, çalışma şeklini ve EczaB2B'de yapılacak işleri anlatır. Gitmapp tarafı v6.15'te kuruldu. EczaB2B tarafı bu belgedeki plana göre yapılacak.

## 1. Amaç

Uygulamanın yöneticisi, uygulamadan çıkmadan şunu yazabilsin: “Sipariş listesine ilaç adıyla arama ekle”. Ardından Claude Code'daki gibi şunları izleyebilsin: ajan dosyaları okur, değişikliği yapar, testleri çalıştırır, sonucu sade dille anlatır. Yönetici “Yayına al” deyince değişiklik canlıya çıkar.

Değerlendirme kapısı (Gitmapp Anayasası §1) için yanıt: **evet**. İşletme fikirden yayındaki değişikliğe uygulamanın içinden, teknik bilgi gerektirmeden ve her adımı denetlenmiş biçimde ulaşır.

## 2. Bugünkü durum (araştırma)

| | EczaB2B (nikocan/eczab2b) | Gitmapp |
|---|---|---|
| Asistan | Oti Yönetim (`src/lib/oti-admin`), yalnız platform yöneticisi (`has_role admin`) | Kod Ajanı (`server/code-agent.mjs`) |
| Bağlantı | `GITMAPP_AGENT_KEY` + `GITMAPP_AGENT_URL`, sunucuda `/etc/otcpazar/otcpazar.env` (“Gitmapp ajan anahtari” iş akışı) | Proje anahtarı (`x-gitmapp-agent-key`), yalnız o projeye görev gönderir |
| Akış | Oti `prepare_gitmapp_development` ile **taslak** hazırlar, yönetici `OtiGitmappCard`'da “Gönder”e basar | `POST /api/agent/runs`: tek görev, tek PR |
| Kalite kapısı | `verify-pr.yml` (tip denetimi, testler, geçiş bütünlüğü), `deploy-vps.yml` (main = canlı, başarısızsa geri döner) | PR testleri (`test_check`) beklenir |

**Eksikler** (v6.15 öncesi):
1. Her istek ayrı bir PR'dı. “Şunu da düzelt” demek yeni, bağımsız bir PR açıyordu; Claude Code'daki gibi aynı iş üzerinde konuşarak ilerlemek yoktu.
2. Proje ayarında `auto_deploy` açıksa ajan testler geçince **kendisi** main'e birleştiriyordu. EczaB2B'de main canlıdır. Kural ise “main'e ancak siz ‘yayına al’ dediğinizde aktarılır” (docs/GELISTIRME_SURECI.md).
3. Veritabanı geçişi ya da ödeme/fatura dosyası değiştiğinde ayrıca uyarı yoktu.
4. Merkez (Gitmapp) hangi uygulamada ne geliştirildiğini görmüyordu.
5. İstek, yöneticinin hangi sayfadayken yazdığını taşımıyordu.

## 3. Mimari

```
EczaB2B (yönetici, Oti Yönetim › Geliştirme)         Gitmapp merkez (api.gitmapp.com)            GitHub (nikocan/eczab2b)
────────────────────────────────────────────         ───────────────────────────────            ────────────────────────
“Sipariş listesine arama ekle”  (sayfa: /sales)
  └─ sunucu fn (anahtar yalnız sunucuda) ──────────▶  POST /api/agent/sessions                   
                                                       Kod Ajanı: oku → düzenle → finish ───────▶ gitmapp-agent/<tarih> dalı + PR
                                                       testleri bekle ◀────────────────────────── verify-pr.yml
  ◀── canlı adımlar (2 sn'de bir okunur) ────────────  durum: hazir · dosyalar · uyarılar
“Arama kutusu üstte olsun”  ──────────────────────▶  …/message  (aynı dal, aynı PR) ──────────▶  yeni commit, testler yeniden
“Yayına al” (+ gerekiyorsa ek onay) ──────────────▶  …/publish: testler yeşil mi? onay tamam mı? ▶ squash merge → main
                                                       yayın izlenir ◀─────────────────────────── deploy-vps.yml (geri dönüşlü)
  ◀── “Yayında” ───────────────────────────────────  Ajan filosu › EczaB2B › Geliştirme: tüm oturumlar
```

İki bağlantı yolu var. İkisi de aynı oturum motorunu kullanır:
- **Proje anahtarı** (bugün EczaB2B'de kurulu olan `GITMAPP_AGENT_KEY`): `/api/agent/sessions/*`. **Yeni anahtar gerekmez**, ilk aşama için önerilen yol budur.
- **Filo anahtarı** (v6.14 Ajan filosu): `/api/fleet/dev/*`. Merkezdeki Ajan filosunda ajana bir Kod Ajanı projesi bağlanınca açılır. Oturumlar ve yayınlar filonun olay kaydına düşer. İkinci aşamada EczaB2B sinyal (çalışma süresi, sağlık) de gönderirse tek anahtar yeter.

### Uç noktalar (Gitmapp)

| Yöntem | Yol (`/api/agent/sessions` ya da `/api/fleet/dev/sessions`) | Ne yapar |
|---|---|---|
| GET | `` | Bu projedeki son 30 oturum |
| POST | `` `{text, page}` | Yeni oturum, ilk çalıştırma hemen başlar |
| GET | `/:id?after=N` | Oturum: durum, PR, değişen dosyalar, uyarılar, mesajlar, canlı adımlar (N'den sonrası) |
| POST | `/:id/message` `{text}` | Devam isteği: aynı dalda yeni çalıştırma |
| POST | `/:id/answer` `{answers}` | Ajanın çoktan seçmeli sorusuna yanıt |
| POST | `/:id/stop` | Çalışan ajanı durdur |
| POST | `/:id/publish` `{confirm:[…], by}` | Yayına al: testler yeşil + gerekli onaylar → birleştir, yayını izle |
| POST | `/:id/close` | Vazgeç: PR kapanır, main'e dokunulmaz |

Oturum durumları: `calisiyor`, `soru`, `test`, `hazir`, `sorun`, `durduruldu`, `yayinlaniyor`, `yayinda`, `yayin_hatasi`, `kapali`.

## 4. Kurallar (kesin)

v6.16 ile her iş ayrıca projenin merkezdeki yetkisine bağlıdır: `gelistir.oturum`, `yayin.kod`, `yayin.veritabani`, `yayin.hassas`. Varsayılan profilde yayın merkez onayıyla yapılır. Ayrıntı: `docs/YETKI_CERCEVESI.md`.


1. **Kim kullanır:** Yalnız platform yöneticisi. EczaB2B'de `has_role(admin)` her sunucu fonksiyonunda yeniden denetlenir. Firma sahipleri ve personel geliştirme modunu görmez. Oti'nin izinleri (`oti_capabilities`) geliştirme yetkisi vermez.
2. **Model gönderemez, insan gönderir:** Oti yalnız taslak hazırlar. Gönder, yanıtla, durdur, yayına al ve vazgeç düğmeleri yalnız insanın dokunuşuyla çalışır. Modelin “onaylandı” demesi onay değildir (CANO risk matrisi).
3. **Main'e dokunulmaz:** Ajan yalnız kendi `gitmapp-agent/*` dalına yazar. Bir oturumdaki bütün istekler aynı dal ve aynı PR'da birikir. Oturumda ajan, proje ayarı ne olursa olsun **asla kendisi birleştirmez**.
4. **Yayın kapısı:** Yayın için deponun kendi testleri (`verify`) yeşil olmalı ve yönetici açık “Yayına al” demelidir. Testler kırmızıysa ya da bitmediyse yayın reddedilir.
5. **Ek onay:** Değişiklik veritabanı geçişi (`drizzle/…`, `.sql`) ya da ödeme, iyzico, fatura, defter, iade, yetki, personel dosyası içeriyorsa yayın, o uyarının ayrıca onaylanmasını ister (sunucu 428 döner). EczaB2B'nin para kuralları (AGENTS.md) depoda durur; ajan her çalıştırmada onları okur.
6. **Korumalı yollar:** `.github/workflows`, `.env`, anahtar ve kilit dosyalarına ajan yazamaz (`PROTECTED`). Gizli anahtar istek metnine giremez: EczaB2B'de `gitmappDraftProblem` süzer, Gitmapp tarafı da günlüğe yazmaz.
7. **Veri en az:** İstekle birlikte yalnız sayfa yolu (`/sales`) gider. Müşteri verisi, sipariş içeriği ve kişi adı gitmez. Yayınlayanın adı filoda maskelenir.
8. **Tek iş:** Bir projede aynı anda tek ajan çalışır. İkinci istek “ajan çalışıyor” yanıtı alır.
9. **İz:** Oturum başlangıcı, devam isteği, yayın ve vazgeçme Ajan filosunun olay kaydına yazılır. EczaB2B tarafında her tamamlanan değişiklik `release_notes` kaydı ekler (depo kuralı), böylece Güncellemeler'de görünür.
10. **Geri alma:** “Vazgeç” PR'ı kapatır. Yayından sonra sorun çıkarsa `deploy-vps` önceki sürüme kendisi döner. Elle geri almak için yeni oturumda “son değişikliği geri al” istenir; geçmiş silinmez, geri alma commit'i eklenir.

## 5. Kullanana göre tasarım: kolay, güven veren, hızlı

Kullanıcı yazılımcı değil, işletme yöneticisi. Ekran Claude Code'un düzenini taşır ama dili sadedir.

**Yerleşim (Oti Yönetim › Geliştirme):**
- Üstte tek satır güven notu: “Değişiklikler önce ayrı bir taslakta yapılır. Sen ‘Yayına al’ demeden canlı site değişmez.”
- Solda oturum listesi (başlık + durum rozeti). Sağda seçili oturum.
- Altta tek giriş kutusu (“Ne değişsin?”). Açıldığı sayfa kutunun üstünde etiket olarak görünür: “Şu sayfa için: Satışlar”.
- Oti'nin taslağı bu kutuyu doldurur. Yönetici düzenleyip “Başlat”a basar.

**Çalışırken (Claude Code gibi canlı akış):**
- Adımlar sade dille akar: “Satışlar sayfasını okuyorum”, “Arama kutusunu ekliyorum”, “Testler çalışıyor…”. Dosya yolları katlanır ayrıntıdadır.
- Ajan soru sorarsa seçenekler düğme olarak çıkar (en çok 3 soru, 4 seçenek).
- Her zaman görünen “Durdur” düğmesi.

**Bitince (sonuç kartı):**
- Ne değişti: ajanın özeti, iki-üç cümle.
- Kontroller: “Testler geçti ✓”, “Canlı site değişmedi”.
- Uyarılar: “Veritabanı değişikliği”, “Ödeme dosyası”. Her biri bir onay kutusu; işaretlenmeden “Yayına al” kapalı kalır.
- Değişen dosyalar: sayı ve katlanır liste.
- Üç düğme: **Yayına al** (beyaz), **Düzelt** (devam kutusuna odaklanır), **Vazgeç** (gri, onay sorar).
- Önizleme: PR'daki ekran görüntüleri (EczaB2B'de `screens.yml` iş akışı). EczaB2B'nin “main preview” ortamı canlı veriyi paylaştığı için önizleme hiçbir zaman veri yazmaz.

**Hız:**
- İstek gönderilir gönderilmez oturum açılır ve ilk adım 1–2 saniyede görünür.
- Çalışırken 2 saniyede bir yalnız yeni adımlar okunur (`?after=N`).
- İş bitince Oti bildirim gösterir; yönetici başka sayfadayken de görür.

**Erişilebilirlik:** Dokunma alanı ≥ 44 px (EczaB2B kuralı), durumlar renk ve metinle birlikte verilir, canlı akış `aria-live="polite"`.

## 6. EczaB2B'de yapılanlar (dal: `claude/oti-gelistirme-modu-20261130`)

Yapıldı: `/admin-gelistirme` (Yönetim › Sistem › Geliştirme), `src/lib/oti-admin/gitmapp-dev.ts` + `.functions.ts` + testler, Oti taslak kartının bu alanı açması, `set-agent-key.sh`'nin filo anahtarını (`gfa_`) kabul etmesi, 0641 sürüm kaydı. Tip denetimi, tüm testler (2674) ve VPS derlemesi geçti. Ekran yerelde görsel olarak denenmedi (uygulama canlı veriyi paylaşıyor); ilk görsel kontrol PR'daki ekran görüntüleriyle ya da yayından sonra yapılmalı.

**Kurulum (bir kez):**
1. Gitmapp › Ajan filosu › Yeni ajan ekle: “EczaB2B”, ortam “Canlı”. Bağlantı kodunun altındaki “Sunucu ayarıyla bağlamak istersen” bölümünden `FLEET_TOKEN` (gfa_…) değerini kopyala.
2. Ajan › Geliştirme: depo olarak EczaB2B'yi seç (Geliştirici profili gelir: yayın merkez onayıyla).
3. GitHub › nikocan/eczab2b › Settings › Secrets: `GITMAPP_AGENT_KEY` değerini bu `gfa_…` anahtarıyla değiştir.
4. Actions › “Gitmapp ajan anahtari” › Kur. Betik anahtarı merkezde dener, `GITMAPP_FLEET_TOKEN` olarak yazar ve uygulamayı yeniden başlatır.

**Sonraki adım:** EczaB2B henüz merkeze sinyal (çalışma süresi, sağlık) göndermiyor; filo kartında “Henüz bağlanmadı” görünür. Zamanlanmış işlere küçük bir sinyal işi eklenmeli.

### İlk plan (başvuru için)

Bu oturumda EczaB2B deposuna yalnız okuma izni vardı. Aşağıdaki iş, depoya yazma izni verildiğinde ya da EczaB2B'nin kendi Claude Code oturumunda yapılabilir:

1. `src/lib/oti-admin/gitmapp-dev.ts` (saf): oturum yanıtını güvenli görünüme indiren `devSessionView`, durum etiketleri, uyarı adları. Mevcut `gitmappRunView` deseniyle aynı.
2. `src/lib/oti-admin/gitmapp-dev.functions.ts`: `createServerFn` ile `listDev`, `startDev({text, page})`, `readDev({id, after})`, `continueDev`, `answerDev`, `stopDev`, `publishDev({id, confirm})`, `closeDev`. Her biri `requireSupabaseAuth` + `requireAdmin` kullanır, sır süzgecinden (`gitmappDraftProblem`) geçer ve mevcut `GITMAPP_AGENT_KEY` ile `/api/agent/sessions/*` uçlarını çağırır. Yeni sır gerekmez.
3. `src/components/admin/OtiDevWorkspace.tsx`: 5. bölümdeki ekran. `OtiAdminPanel` içinde “Geliştirme” sekmesi olarak açılır; mevcut `OtiGitmappCard` bu alana yönlendirir.
4. `prepare_gitmapp_development` aracı taslağı bu alana aktarır (sayfa yolu dahil). Model hâlâ yalnız taslak hazırlar.
5. Testler (`vitest`): görünüm süzgeci, yönetici dışı ret, sır içeren metnin reddi, onaysız yayının düğmede kapalı kalması.
6. `drizzle/migrations/NNNN_gelistirme_modu.sql`: `release_notes` kaydı (“Oti Yönetim'de Geliştirme alanı”).
7. Gitmapp'te: Kod Ajanı projesinde EczaB2B için `test_check = verify` ve `deploy_workflow = deploy-vps.yml` ayarlı olmalı. Merkez filosunda izlemek için Ajan filosu › EczaB2B › Geliştirme › depo seçilir.

## 7. Bilinen sınırlar

- Ajan metin modeliyle çalışır; yöneticinin eklediği ekran görüntüsünü bugün doğrudan görmez. Görüntü istekle birlikte saklanabilir, ama ajana yalnız sayfa yolu ve yazılı tarif gider.
- EczaB2B'de veriden yalıtılmış bir önizleme sunucusu yok. Bu yüzden önizleme yalnız ekran görüntüleriyle yapılır. Ayrı bir önizleme ortamı (ör. `dev.eczab2b.com`) kurulursa “Önizle” düğmesi canlı denemeye dönüşebilir.
- Oturum motoru Gitmapp sunucusu yeniden başlarsa yarım kalan çalıştırmayı “yarıda kaldı” olarak işaretler. Yönetici “Düzelt” ile aynı dalda devam ettirebilir.

## 8. Oti geliştirmeye ne zaman ve nasıl geçer?

Ayrı bir “geliştirme moduna geç” adımı yok. Yönetici Oti Yönetim ile normal konuşurken bir değişiklik ister (“Sipariş listesine ilaç adıyla arama ekle”, “bu ekrandaki hatayı düzelt”). Oti bunun bir geliştirme isteği olduğunu anlar ve taslağı sohbetin içinde kart olarak hazırlar.

1. **Başlat:** Yönetici karttaki “Başlat”a dokunur. Model kendi başına başlatamaz; dokunuş insanın onayıdır.
2. **Geliştirme:** Kod Ajanı ayrı bir dalda çalışır. Adımlar sohbette akar: okuyor, düzenliyor, testler çalışıyor. Gitmapp merkezinde aynı iş aşama aşama izlenir.
3. **Önizleme:** Taslak testlerden geçince kart “İncele ve yayına al” olur. Geliştirme sayfasında ne değiştiği, değişen dosyalar, uyarılar, ajanın önerileri ve harcanan kredi görünür. Yönetici “Düzelt” ile aynı taslakta devam eder.
4. **Canlıya al:** “Yayına al” yalnız testler yeşilse çalışır. Veritabanı ya da ödeme dosyası varsa ek onay, proje yetkisi “merkez onayıyla” ise merkezde onay istenir.

**Yalnız değişen kısım:** Yayın, canlıdaki koda yalnız bu taslağın değişikliğini ekler; diğer bölümlerin kodu aynı kalır. Yeni sürüm sağlık kontrolünden geçemezse önceki sürüme kendiliğinden dönülür.

**Sınır:** Yayın, uygulamanın tamamını yeniden derleyip yükler. Bölüm bazında ayrı yayın (özellik anahtarı) bugün yok.

**Sayfalar kendiliğinden güncellenir:** Yeni sürüm çıkınca arka plandaki sekmeler kendiliğinden yenilenir. Açık sayfada “Yenile” bildirimi çıkar; yarım bir form kaybolmasın diye zorla yenilenmez.

**Bilgi ve öneri:** Ajan her işin sonunda sade dille ne yaptığını ve en çok üç sonraki adım önerisini yazar. Oti “geliştirmeler ne durumda?” sorusunu bu bilgilerle yanıtlar.

## 9. Durum ve yön (takip tablosu)

Son güncelleme: 30 Kasım 2026.

| Parça | Durum | Nerede |
|---|---|---|
| Core agent “Neye bakıyor” (v6.13) | Canlıda | gitmapp.com › Yönetim merkezi |
| Ajan filosu: sinyal, olay, ekran görüntüsü, merkez komutları (v6.14) | Canlıda | gitmapp.com › Ajan filosu |
| Geliştirme modu: Kod Ajanı oturumu, tek dal + PR, yayın kapısı (v6.15) | Canlıda | Gitmapp API |
| Proje yetkileri: kapalı / merkez onayıyla / açık, süre, sınır, istekler (v6.16) | Canlıda | Ajan filosu › Yetkiler |
| EczaB2B Geliştirme alanı (0641) | Canlıda | eczab2b.com › Yönetim › Sistem › Geliştirme |
| Merkez: Uygulama kartı, canlı sayfa, geliştirme izleme ve müdahale, notlar (v6.18) | PR #110 | Ajan filosu › Uygulama / Geliştirme |
| Merkez: Müşteri portföyü, sözleşme/tahsilat, yapay zekâ harcaması, geliştirme maliyeti ve öneriler (v6.19) | PR #110 | Yönetim › Müşteri portföyü |
| EczaB2B: Oti ile takip, notlar, kimlik sinyali (0642) | PR #227 | Oti Yönetim, Geliştirme sayfası |
| EczaB2B: sohbetten “Başlat”, öneriler, yeni sürüm bildirimi, Oti kullanım özeti (0643) | PR #227 | Oti sohbeti |
| EczaB2B'nin merkeze bağlanması (anahtar + “Zamanlanmış işleri kur”) | Yöneticinin kurulumunu bekliyor | §6 kurulum adımları |

**Yön (sıradaki adımlar):**
1. Kurulum tamamlanınca ilk gerçek geliştirmeyi uçtan uca denemek: EczaB2B'de istek → merkezde izleme → yayın onayı → canlı.
2. Ekran görüntülü önizleme: taslak hazır olunca EczaB2B'nin `screens.yml` iş akışıyla değişen sayfanın görüntüsünü alıp sonuç kartına ve merkeze koymak (izleme ekranındaki “canlı sayfa” bugün yalnız yayındaki hâli gösteriyor).
3. Gerçek önizleme ortamı (ör. dev.eczab2b.com, canlı veriden yalıtılmış) ve bölüm bazında yayın için özellik anahtarları.
5. Müşteri faturalandırması: yıllık ücret yenileme hatırlatması e-postası ve yapay zekâ harcamasının müşteriye yansıtılması kuralı (bugün yalnız görünüyor, otomatik borçlandırma yok).
4. Görsel girdi: yöneticinin eklediği ekran görüntüsünü ajana iletmek (metin modelinin sınırı, §7).

**Bilinen test sorunu:** Kabul testlerinde yaklaşık üç denemede bir, sayfa açılırken yerel API isteklerinin (`/api/auth/me`, `/api/ai/models`, `/api/events`) tarayıcıda 90 saniyeden uzun beklediği görüldü. Aynı anda sunucu doğrudan yoklandığında her uç milisaniyeler içinde yanıt veriyor. Kök neden bulunamadı; tarayıcı bağlantı havuzu ya da test ortamının ağ ayarı inceleniyor. Canlı sitede görülmedi.

