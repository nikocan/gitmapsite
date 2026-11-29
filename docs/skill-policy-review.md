# PR #87 — Beceri denetimi ve geri alma incelemesi

| Bilgi | Değer |
|---|---|
| Tarih | 30 Kasım 2026, Türkiye saati |
| Depo / PR | [nikocan/gitmapsite — PR #87](https://github.com/nikocan/gitmapsite/pull/87) |
| Temel sürüm | `e08af0dafc1a850384b6e4d90c28461e44e4b91d` |
| Hedef dal | `feature/unified-skill-workspace` |
| Yerel inceleme dalı | `review/skill-policy-complete` |

## Sonuç

Beceri edinme, düzenleme, bağımsız değerlendirme, etkinleştirme, otomatik seçme,
çalıştırma ve sonucu kaydetme yollarındaki belirlenen denetim boşlukları kapatıldı.
Genel yerel test çalışmasında **286 test geçti; 0 test başarısız oldu; Docker
gerektiren 3 test atlandı**. Kontrol ortamı **Node v24.22.3** idi.

Değişiklikler yerelde hazırdır. Bu çalışma sırasında GitHub'a gönderim, PR
birleştirmesi, canlı veri değişikliği veya VPS dağıtımı yapılmadı. Kullanıcının
önceki açık talimatı gereği GitHub'a gönderim ve canlı yayın öncesinde somut
değişiklikler gösterilip onay beklenmektedir.

## Ortak karar kuralı

`AGENT_SKILL_LAB=1` açıkken kullanılabilir bir beceri için aşağıdaki koşulların
tamamı sağlanmalıdır:

1. Beceri ve sürüm etkin olmalı.
2. Bağımsız inceleme kaydı geri alınmamış olmalı.
3. Beceri kimliği, sürümü, içerik özeti ve tüm incelenmiş özelliklerin özeti
   kayıtla birebir eşleşmeli.
4. Kaynak dışarıdan geliyorsa tam Git commit'iyle sabitlenmiş kaynak, sunucunun
   doğruladığı metin ve uygun lisans kanıtı bulunmalı.
5. Karşılaştırma en az üç bağımsız test vakasında hem mevcut sürüme hem becerisiz
   duruma karşı yapılmalı. Güvenlik veya zorunlu işlev gerilemesi kabul edilmez.

Yeni bir becerinin ilk etkinleştirmesi, eski kataloğun incelemeye alınması ve
güvenli sürümü kalmadığı için kapatılmış becerinin düzeltilmesi becerisiz temel
duruma göre değerlendirilir. Performans için mevcut pilot eşikler korunur:
ortalama en az 3 puan iyileşme ve karşılaştırma maliyetinin en fazla %115'i.
Bu eşikler ölçülmüş üretim performansı iddiası değildir.

İnceleme kaydına yalnızca güvenilir sunucu değerlendirme bileşeni yazabilir.
Tarayıcı, yönetici isteğinin gövdesi veya modelin gönderdiği `review`/test puanı
onay sayılmaz. Üretim değerlendirme hizmeti bu değişiklikle kurulmuş değildir.

## Düzeltilen yollar

| Yol | Yeni davranış | İlgili dosyalar |
|---|---|---|
| Topluluk deposundan içe alma | Tam commit SHA'sındaki kaynak ve lisans bağlantısı doğrulanır. Sunucunun imzaladığı tarama kanıtı kullanıcıya, metne ve kaynak bilgilerine bağlıdır. Yeni beceri etkinleştirilmeden aday olarak kaydedilir. | `server/skill-import.mjs` |
| Dosya, yapıştırılmış metin ve ZIP | Verilen sabit kaynak sunucu tarafından yeniden okunur. Uyarlanacak metin eşleşirse tarama kanıtı verilir; değişmiş veya doğrulanamamış içerik etkin beceriye dönüşmez. | `server/skill-import.mjs`, `index.html` |
| İlk adayın düzenlenmesi | Henüz yayımlanmamış ithal adayın kaynak, lisans ve içerik kanıtı yeni düzenlemeye taşınır. | `server/skills.mjs` |
| Beceri avcısı ve iyileştirme | README ve lisans aynı commit'e bağlanır. Dış kaynaktan türeyen sürüm kendisini dahili sürüm olarak gösteremez. Adaylar bağımsız inceleme olmadan etkinleşmez. | `server/skills.mjs`, `server/agent-skill-lab.mjs` |
| Manuel yayın ve otomatik yükseltme | Aynı bağımsız inceleme koşulunu kullanır. Eski HTML puanı bu koşulu aşamaz. Yayınlama tek veritabanı işlemi içinde tamamlanır. | `server/skills.mjs` |
| Yöneticiyle yeniden açma | Kapalı beceri, geçerli incelemesi olmadan yeniden etkinleştirilemez. | `server/skills.mjs` |
| Katalog, yönlendirme ve bağlı tasarım/kalite becerileri | Yalnızca mevcut onaylı sürümler listelenir ve üretime eklenir. Denetlenmemiş odak alanı beceri rehberine eklenmez. | `server/skills.mjs` |
| Tarayıcıdan gelen katalog talimatı | Birleştirilmiş istemci beceri metni strict modda kullanılmaz. Kullanıcının kendi ek isteği kullanıcı mesajında korunur. | `index.html`, `server/server.mjs` |
| Paralel tasarım, işletme ve yetenek katalogları | Sürüme bağlı incelemesi bulunmayan rehberler strict üretime eklenmez. Kişisel tasarım becerisi açma/kullanma yolu aynı nedenle kapalıdır. | `server/server.mjs` |
| Ajanın araması ve yüklemesi | Modele gösterilmiş beceri açıklaması bile inceleme kanıtına bağlanır. Aynı metnin farklı açıklamayla yeniden onaylanması eski oturum kanıtını geçerli kılmaz. | `server/agent-skill-tools.mjs`, `server/agent-workflow.mjs` |
| JSON, SSE ve arka plan üretimi | Sağlayıcı çağrısı, yeniden deneme, akış parçası, sözdizimi onarımı ve sonuçlandırma sırasında onay tekrar kontrol edilir. Geri alma fark edilirse sonuç başarılı ilan edilmez. | `server/server.mjs` |
| Yönetici tanılama testi | İnceleme kanıtı model çağrısına taşınır. Çağrı sırasında geri alınan becerinin puanı ve raporu kaydedilmez. | `server/skills.mjs`, `server/server.mjs` |
| Ajan çalışma alanı ve kaydı | Yetki beklerken, araç çalışmadan önce, doğrulamadan sonra, kalıcı sonuç okunurken ve uzak Git işlemlerinin her iki tarafında onay denetlenir. | `server/agent-workflow.mjs` |
| Eski arka plan iş kaydı, tekrar deneme ve yeniden başlatma | İşin inceleme kanıtı SQLite'a yazılır. Sonradan strict mod kapatılsa da kayıtlı kanıt zorunluluğu sürer. Strict modda eski, kanıtsız bekleyen işler reddedilir. | `server/version-control.mjs` |
| Yarım kalmış iş kimliğinin yeniden kullanılması | İş kimliği kullanıcıya, projeye, hedef dala, başlangıç commit'ine ve yakalanmış inceleme kanıtına bağlıdır. Yeni sonuç eski boş kanıtı devralamaz; HTTP katmanı da mevcut kayıt kimliğini yeniden kullanmaz. | `server/version-control.mjs`, `server/server.mjs` |
| Geri alma | Hâlâ incelenmiş önceki sürüme dönülür; böyle bir sürüm yoksa beceri kapatılır. Geri alınmış dış sürüm, geri dönülen dahili sürümün sonraki düzenlemelerini yanlış kaynağa bağlamaz. | `server/skills.mjs`, `server/agent-skill-lab.mjs` |

## Veritabanı ve uyumluluk

Geçişler mevcut tablolara yalnızca eksik sütunları ekler:

- `agent_skill_reviews`: `manifest`, `release_version`.
- `skill_versions`: `source_hash`, `license_url`, `source_verified`.
- `job_commits`: `skill_evidence`.

Yalnızca metin özetini kapsayan eski inceleme kayıtları yeni politikanın onayı
sayılmaz. Eski katalog becerileri strict modda kullanılmadan önce yeniden
incelemeye alınmalıdır. Bu nedenle özellik bayrağını hazırlıksız açmak mevcut
beceri listesini azaltabilir veya boş gösterebilir.

Strict mod kapalıyken mevcut katalog ve puanlama davranışı korunur. Ancak daha
önce strict modda yakalanmış bir işin inceleme kanıtı, bayrak sonradan kapatılsa
bile kayıt sırasında yeniden doğrulanır. Bir istemci kendi `skillEvidence`
alanını göndererek iş onayı oluşturamaz.

İçe aktarma, yayın ve geri alma işlemlerinin veritabanında yarım kalmaması da
regresyon testleriyle doğrulanmıştır.

## Doğrulama

Tam test komutu:

```bash
node --test server/*.test.mjs
```

Son çalışmanın özeti:

```text
Node:      v24.22.3
Tests:     289
Passed:    286
Failed:    0
Cancelled: 0
Skipped:   3
```

Atlanan üç test `server/agent-executor.docker.test.mjs` içindeki gerçek Docker
izolasyon testleridir; bu ortamda Docker bulunmuyor. Bunlar başarılı kabul
edilmemiştir.

Ek doğrulamalar:

- Değişen yedi sunucu modülünün `node --check` sözdizimi kontrolü başarılı.
- `index.html` içindeki çalıştırılabilir modül betiği başarıyla ayrıştırıldı.
- `git diff --check` temiz.
- Gerçek yerel HTTP sunucusu ve SQLite kullanıldı; model sağlayıcısı ile uzak
  GitHub yanıtları test sunucuları ve adaptörleriyle taklit edildi.
- Sahte inceleme gövdesi, yönetici olmayan kullanıcı, değişmiş kaynak,
  değiştirilmiş metadata, bayrak değişimi, yeniden başlatma, bekleyen yetki,
  model yanıtı, onarım, doğrulama ve uzak kayıt sırasında geri alma senaryoları
  kapsandı.

Ana regresyon dosyaları:

- `server/agent-skill-lab.test.mjs`
- `server/agent-skill-policy.test.mjs`
- `server/agent-skill-tools.test.mjs`
- `server/agent-skill-http.test.mjs`
- `server/agent-workflow.test.mjs`
- `server/job-commits.test.mjs`
- `server/version-control.test.mjs`

CI tanımına yeni HTTP politikası ile iş kaydı/sürüm kontrolü testleri eklendi.
Mevcut CI, Node 22 kullanmaktadır. Bu yerel değişiklikler gönderilmediğinden
Node 22 CI sonucu ve Docker kabul sonucu henüz bu sürüm için mevcut değildir.

## Pratik sınırlar ve yayın öncesi kalan işler

1. **Bağımsız üretim değerlendiricisi:** Gerçek lisans/güvenlik inceleyicisi ve
   bağımsız karşılaştırma testlerini çalıştıran hizmet bağlanmalı. Birim testinde
   güvenilir kanıt oluşturulması bu hizmetin üretimde çalıştığını göstermez.
2. **Katalog geçişi:** Gerekli mevcut beceriler yeni incelemeye alınmadan strict
   bayrak üretimde açılmamalı. Eski kanıtların geçersizleşmesi tasarlanmış
   davranıştır.
3. **Node 22 ve Docker:** Onaylanan gönderimin ardından GitHub CI ve gerçek
   izolasyon testleri izlenmeli.
4. **Staging ve gerçek sağlayıcı:** Canlı ücretli model, gerçek kullanıcı
   tarayıcısı ve VPS dağıtımı bu çalışmada denenmedi. Arayüz için sözdizimi
   kontrolü yapıldı; görsel/cihaz testi yapıldığı iddia edilmiyor.
5. **Başlatılmış yan etkiler:** Geri alma gerçekleşmeden iletilmiş SSE parçası
   geri çekilemez. Uzak servise gönderilmiş bir yazma isteği tamamlanabilir;
   sonraki işlemler ve geçersiz başarı bildirimi engellenir. Böyle bir durumda
   uzak dalın gerçek durumu ayrıca uzlaştırılmalıdır.
6. **Maliyet sınırı:** Üretim sonuçlandırılmadan fark edilen geri alma kullanıcı
   kredi düşümünü ve başarı kaydını engeller. Üretim tamamlandıktan sonra kayıt
   aşamasında gerçekleşen geri alma, daha önce gerçekleşmiş sağlayıcı maliyetini
   veya kredi işlemini otomatik olarak geri çevirmez.

## İnceleme sonrası somut adım

Bu değişiklikleri PR #87'nin `feature/unified-skill-workspace` dalına göndermek
ve yeni CI sonucunu izlemek. Ana dala birleştirme ve canlı yayın bu gönderimle
tamamlanmış sayılmaz; yukarıdaki kalan doğrulamalarla ayrıca değerlendirilir.

Kullanıcının daha önce istediği açık onay alınmadan GitHub'a gönderim veya canlı
yayın yapılmaz.
