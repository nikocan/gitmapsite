# Proje yetki çerçevesi: ajan merkezden ne alır, merkez neyi görür

Core agent merkezinin (Gitmapp › Ajan filosu) filoya bağladığı her uygulama ya da site bir **projedir**. İlk örnek EczaB2B'dir. Projenin içinde çalışan ajan (EczaB2B'de Oti Yönetim) bir işi yapmadan önce o iş için merkezden **yetki** almış olmalıdır. Merkez yetkileri tanımlar, istekleri karara bağlar ve her olayı kaydeder. Gitmapp tarafı v6.16'da kuruldu (`server/fleet-perms.mjs`).

## 1. Araştırma: hangi yaklaşımı seçtik, neden

| Yaklaşım | Nerede kullanılır | Bize uyan yanı | Neden tek başına yetmez |
|---|---|---|---|
| Rol tabanlı (RBAC) | Uygulama içi kullanıcı rolleri | Basit | Rol, “bu proje bu hafta yayın yapabilir” gibi proje başına ince ayarı taşımaz |
| Yetenek/izin listesi (capability, OAuth kapsamları) | OAuth kapsamları, GitHub App izinleri | Her iş için tek tek, adı konmuş izin; kaynağa (projeye) bağlı | Süre ve onay akışı ayrıca gerekir |
| Varsayılan ret + en az yetki | Bulut erişim politikaları | Tanımlanmamış her şey kapalı | — |
| Süreli yükseltme (just-in-time) | Kritik sistemlere geçici erişim | “7 gün yayın açık” gibi süre sonunda kendiliğinden kapanma | — |
| İki kişi kuralı | Para ve üretim değişiklikleri | Kritik iş için ikinci bir insanın onayı | Her işte uygulanırsa hızı öldürür; yalnız risk 4'te zorunlu |
| Denetim kaydı | Her ciddi sistem | Kim, ne zaman, neyi yaptı/istedi/reddetti | — |

**Seçim:** proje başına adı konmuş yetkiler, üç kip (kapalı / merkez onayıyla / açık), süre ve günlük sınır, varsayılan ret ve her olayın kaydı. Risk ölçeği EczaB2B'nin CANO işlem risk matrisiyle (0–4) aynı tutuldu, böylece iki taraf aynı dili konuşuyor. EczaB2B'de Oti'nin personel araçları zaten “açık izin listesi, her çağrıda yeniden denetim” ilkesiyle çalışıyor; merkez de aynı ilkeyi proje düzeyinde uyguluyor.

## 2. Kavramlar

- **Proje:** Filodaki bir uygulama ya da site (`fleet_agents`). Geliştirme modu açıksa bir Kod Ajanı deposuna (`dev_project`) bağlıdır.
- **Yetki:** Adı konmuş tek bir iş (`gelistir.oturum`, `yayin.kod` …).
- **Kip:**
  - `off`: Kapalı.
  - `ask`: **Merkez onayıyla.** Her kullanım merkezde bir insanın onayına düşer; onay gelince işi merkez yürütür.
  - `on`: Açık.
- **Süre:** Yetki 1, 7 ya da 30 günlüğüne verilebilir. Süresi dolunca kapanır ve kayda “Süresi doldu” düşer.
- **Sınır:** Günlük kullanım hakkı (ör. günde en çok 20 geliştirme isteği). Dolunca 429 döner.
- **İstek:** Ajanın merkezden yetki ya da tek seferlik onay istemesi. Türleri: yetki, geliştirme, yayın.
- **Profil:** Hazır yetki takımı. Profil uygulamak mevcut yetkilerin yerini alır.

## 3. Yetki kataloğu

| Yetki | Grup | Ne izin verir | Risk | Seçilebilen kipler |
|---|---|---|---|---|
| `izle.sinyal` | İzleme | Çalışma süresi, sürüm, bulgular, olay kaydı göndermek | 0 | kapalı / açık |
| `izle.ekran` | İzleme | Ekran görüntüsü göndermek (kişisel veri içeren ekran gönderilmez) | 0 | kapalı / açık |
| `merkez.komut` | İzleme | Merkezin tarama, otomatik aç/kapat, bulgu kararı komutlarını almak | 1 | kapalı / açık |
| `gelistir.oturum` | Geliştirme | Uygulamanın içinden Kod Ajanı'na istek yazmak (ayrı dal + PR, canlı değişmez) | 2 | kapalı / onaylı / açık · günlük sınır |
| `gelistir.is_akisi` | Geliştirme | Projenin izinli GitHub iş akışlarını çalıştırmak | 3 | kapalı / açık |
| `yayin.kod` | Yayın | Testleri geçmiş taslağı canlıya almak | 3 | kapalı / onaylı / açık |
| `yayin.veritabani` | Yayın | Veritabanı geçişi içeren taslağı yayına almak | 4 | kapalı / **yalnız onaylı** |
| `yayin.hassas` | Yayın | Ödeme, iyzico, fatura, defter, iade, yetki ya da personel dosyası içeren taslağı yayına almak | 4 | kapalı / **yalnız onaylı** |

Risk 4 işlerde “açık” seçeneği **yoktur**. Bu işler her seferinde merkezde bir insanın onayını ister (iki kişi kuralı): biri uygulamada ister, diğeri merkezde onaylar.

Bir iş birden çok yetki gerektiriyorsa **en kısıtlayıcı kip** geçerlidir. Örnek: veritabanı geçişi içeren bir yayın `yayin.kod` ve `yayin.veritabani` ister. Kod yayını açık olsa da işlem merkez onayına düşer.

## 4. Profiller

| Profil | Ne zaman | İçerik |
|---|---|---|
| **Yalnız izleme** | Yeni proje (varsayılan) | Sinyal, ekran görüntüsü, merkez komutları |
| **Geliştirici** | Geliştirme modu ilk açıldığında kendiliğinden | + geliştirme isteği (günde 20); kod, veritabanı ve hassas yayın merkez onayıyla |
| **Güvenilir yönetici** | Projeye güven oturduğunda, elle | + iş akışları, kod yayını açık (günde 50); veritabanı ve hassas yayın yine merkez onayıyla |

## 5. Kurallar (kesin)

1. **Varsayılan ret.** Tanımlanmamış, kapalı ya da süresi dolmuş yetkiyle istek 403 alır. Ret, merkezin olay kaydına “Yetki yok: …” diye yazılır.
2. **Görev ayrılığı.** Ajan kendi yetkisini değiştiremez. Yetki uçları yalnız `/api/admin/` altındadır ve merkez yöneticisinin oturumunu ister. Ajan yalnız `POST /api/fleet/permissions/request` ile isteyebilir.
3. **Her kullanımda yeniden denetim.** Yetki istek anında okunur; önbelleğe alınmaz. Merkezde kapatılan yetki bir sonraki istekte geçersizdir.
4. **Onaylı işi merkez yürütür.** “Merkez onayıyla” kipinde ajanın isteği bir karar kaydına dönüşür. Yönetici onaylarsa işi (oturum başlatma, yayın) merkez yapar; ajana tekrar yetki verilmez. Reddedilen istek hiçbir iş yapmaz.
5. **Yayın kapısı korunur.** Yetki, testleri ve uygulamadaki açık onayı (veritabanı/hassas uyarısı) **atlatmaz**; ikisi birlikte aranır. Merkez onayı da testler kırmızıysa yayın yapamaz: istek “Onaylandı ama yapılamadı” olarak kapanır.
6. **Proje sınırı.** Ajan yalnız kendi projesinin (kendi `dev_project` deposunun) ve yalnız kendi başlattığı oturumların içinde çalışır. Başka projenin oturumu 404 döner.
7. **İz.** Verilen, değiştirilen, süresi dolan, istenen, onaylanan ve reddedilen her yetki ile yetkisiz her deneme merkezde ajanın Olaylar kaydına yazılır. Kararı verenin adı yazılır, e-posta maskelenir.
8. **En az veri.** İstek gerekçesi ve iş özeti merkeze gider. Müşteri verisi, sipariş içeriği ve kişi adı gitmez.
9. **Geçiş.** Yetki çerçevesinden önce kurulmuş projeler ilk açılışta en az yetkiye geçer: geliştirmesi açıksa Geliştirici, değilse Yalnız izleme.

### 5.1 Dot Koruyucu (v6.116–v6.117)
Dot Koruyucu, filo ajanı değil, yöneticinin kendi tarayıcısında çalışan "güvenli" otomasyondur. Panelden kapatılabilir (`gm.dot.guardian`).
- **Kendisi yapar (Auto kip):** başarısız Stüdyo işini en çok 3 kez yeniden dener, model kaynaklı hatada Gitmapp'te Neon Orkestratör'e geçer. Tükenince 10 sn geri sayımla (Vazgeç ile durur) şunlardan birini başlatır: Kod Ajanı'na devir (yalnız Stüdyo deposuna bağlı projede; kendi dalı + PR, `workflows: false`), Ajan modunda adımlara bölme (liste onayla uygulanır) ya da açık taslağı kontrol.
- **Onaylı kipte:** hiçbirini kendisi başlatmaz; düğme gösterir.
- **Asla kendisi yapmaz:** birleştirme, canlıya yayın, `.github/workflows` değişikliği, ödeme, hesap ve kredi/anahtar işleri. Bu hatalarda Dot'u açıp onay ister.

## 6. Uç noktalar

**Ajan (filo anahtarıyla, `Authorization: Bearer gfa_…`)**

| Yöntem | Yol | Ne yapar |
|---|---|---|
| GET | `/api/fleet/permissions` | Projenin yetkileri, kipleri, bugünkü kullanımı ve istekleri (uygulama düğmelerini buna göre gösterir) |
| POST | `/api/fleet/permissions/request` `{cap, reason, mode?}` | Yetki ister |
| POST | `/api/fleet/dev/sessions` | `gelistir.oturum`: açıksa başlatır, onaylıysa `{status:"onay_bekliyor", request}` döner |
| POST | `/api/fleet/dev/sessions/:id/publish` | `yayin.*`: açıksa yayınlar, onaylıysa istek oluşturur |

**Merkez (`/api/admin/`, yönetici)**

| Yöntem | Yol | Ne yapar |
|---|---|---|
| PUT | `/api/admin/fleet/agents/:id/grants/:cap` `{mode, limit?, days?}` | Yetkiyi ayarlar |
| POST | `/api/admin/fleet/agents/:id/profile` `{profile}` | Profil uygular |
| POST | `/api/admin/fleet/requests/:rid/decide` `{approve, note?}` | İsteği onaylar ya da reddeder; onaylanan işi yürütür |

## 7. Merkezde görünenler (Ajan filosu)

- Filo kartında ve özet sayılarda “N istek kararını bekliyor”.
- Ajan › **Yetkiler** sekmesi:
  - Profil düğmeleri.
  - Karar bekleyen istekler: gerekçe, veritabanı/hassas uyarısı, PR bağlantısı, not alanı, Onayla / Reddet.
  - Gruplara ayrılmış yetki listesi: kip, süre ve günlük sınır seçimi; bugünkü kullanım, bitiş tarihi ve son değiştiren.
  - Geçmiş istekler.
- Ajan › **Olaylar**: bütün yetki olayları, diğer olaylarla aynı zaman çizgisinde.

## 8. EczaB2B'de yapılanlar

Aşağıdakiler `nikocan/eczab2b` deposunda `claude/oti-gelistirme-modu-20261130` dalında yapıldı (kurulum: `docs/GELISTIRME_MODU.md` §6).


1. Oti Yönetim › Geliştirme ekranı açılırken `GET /api/fleet/permissions` okunur. Kapalı yetkinin düğmesi gizlenmez, **“Merkezden iste”** düğmesine dönüşür (gerekçe sorulur). Kullanıcı neyin neden yapılamadığını görür.
2. “Merkez onayıyla” kipindeki işten sonra ekranda “Merkezin onayını bekliyor” kartı çıkar. Onay ya da ret düşünce kart güncellenir (oturum listesi ve istekler 5 sn'de bir okunur).
3. Bugünkü kullanım (`usedToday/limit`) giriş kutusunun altında küçük yazıyla gösterilir: “Bugün 3/20 istek”.
4. Bağlantı anahtarı: EczaB2B merkezde bir filo projesi olarak eklenir. Bağlantı kodundaki anahtar EczaB2B sunucusunda GitHub Secrets › iş akışı yoluyla saklanır, tıpkı bugünkü `GITMAPP_AGENT_KEY` gibi. Anahtar tarayıcıya ve modele hiç gitmez.
