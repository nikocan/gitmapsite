# Şirket sistemlerinde ajanla çalışma: araştırma ve mantık çerçevesi

Bu belge, Core Agent ve Ajan Merkezi'nin şirketlerin canlı uygulama ve sunucularında nasıl çalışması gerektiğini, sektördeki örnek uygulamalara dayanarak tarif eder. Uygulamadaki karşılıkları v6.16.0 ile eklendi.

## Mantık çerçevesi

Bir şirketin canlı sistemine dokunan her iş dört soruya kanıtla cevap verebilmeli:

| Soru | Mekanizma | Gitmapp'teki karşılığı |
|---|---|---|
| **Ne buldun ve ne zaman kapanacak?** | Bulgu yaşam döngüsü + önem derecesine göre kapatma süresi (SLA) | Açıklar ve SLA sekmesi (`gov_findings`) |
| **Kim istedi, kim onayladı, nasıl geri alınır?** | Değişiklik yönetimi (ITIL 4): türler, risk, dört göz onayı, geri alma planı, pencere, gözden geçirme | Değişiklikler sekmesi (`gov_changes`) |
| **Ne oldu ve kayıt değiştirilmedi mi?** | Değiştirilemez (hash zincirli) denetim kaydı + dışarıya sabitleme | Denetim kaydı sekmesi (`audit_log`), raporlardaki zincir başı |
| **Ajan ne kadar yetkiliydi?** | En az yetki, insan onaylı birleştirme, salt okunur çalıştırma | Bağlayıcı izinleri, salt okunur ajanlar, dal çalışma ağacı |

İş akışı: **Tara → Bulguyu kayda al (SLA başlar) → Düzeltmeyi değişiklik talebiyle planla → Onay al → Pencerede uygula (dalda) → Yeniden tara (iki temiz tarama = kapandı) → Gözden geçir → Raporla (zincir başıyla).**

## 1. Bulgu yaşam döngüsü

**Sektör:** Tenable, Rapid7, Nucleus, Pentest-Tools, Contrast ve AccuKnox benzer durumlar kullanır, ayrıntılar farklıdır.
- Kabul edilen risk görünür kalır ve gerekçesi belgelenir.
- Yanlış pozitif, tarayıcı hatası olarak etkin listeden çıkar.
- Düzeltme en az bir temiz yeniden taramayla doğrulanır. AccuKnox bir temiz taramada "doğrulama bekliyor", üçüncüde "düzeltildi" der; Contrast beş taramada kapatır.
- Yeniden görülen bulgu kendiliğinden yeniden açılır.

**Bizim kararımız:**
- Durumlar: açık → düzeltiliyor → doğrulama bekliyor (1 temiz tarama) → kapandı (2 temiz tarama). Yeniden görülürse "yeniden açıldı".
- Derin tarama bulguları yalnız derin taramayla kapanır.
- Risk kabulü: gerekçe (en az 15 karakter, kritikte 40) ve en fazla 1 yıllık bitiş tarihi. Süre dolunca bulgu kendiliğinden açılır.
- Bilgi düzeyindeki bulgular izlenmez.

Kaynaklar:
- [Tenable bulgu yaşam döngüsü](https://docs.tenable.com/cloud-exposure/Content/core-concepts/overview/finding-lifecycle.htm)
- [Pentest-Tools bulgular](https://pentest-tools.com/docs/core/findings/findings)
- [Nucleus bulgu durumları](https://help.nucleussec.com/docs/finding-statuses)
- [AccuKnox yaşam döngüsü](https://help.accuknox.com/how-to/findings-lifecycle/)
- [Contrast durumları](https://docs.contrastsecurity.com/en/vulnerability-status.html)
- [Rapid7](https://insightappsec.help.rapid7.com/docs/work-with-vulnerabilities)

## 2. Kapatma süreleri (SLA)

**Sektör:**
- CISA BOD 19-02 internete açık sistemlerde kritik için 15, yüksek için 30 gün öngörüyordu. BOD 22-01 bilinen istismar edilen açıklarda (KEV) 14 gün ve 6 ay uyguladı. Her ikisinin yerini risk tabanlı BOD 26-04 aldı; en tehlikeli açıklarda bu süre 3 güne iniyor. Bu direktifler yalnız ABD federal kurumlarını bağlar, özel sektöre öneri niteliğindedir.
- PCI DSS yüksek riskli açıklar için 30 gün belirtir; kapsamı birincil metinden doğrulanmalı.
- Sektör şablonları kritik için 0–7 gün, yüksek için yaklaşık 30 gün kullanır.

**Bizim kararımız:**
- Varsayılan süreler kritik 7, yüksek 30, orta 90, düşük 180 gün; siteye göre ayarlanabilir.
- Daha önemli bulgunun süresi daha kısa olmak zorunda.
- Metrikler: açık, süresi geçen, süresinde kapanma oranı ve ortalama kapatma süresi (MTTR, ilk görülmeden kapanışa).

Kaynaklar:
- [CISA BOD 22-01](https://cisa.gov/binding-operational-directive-22-01)
- [Qualys: BOD 26-04 ve 3 günlük SLA](https://blog.qualys.com/product-tech/2026/07/09/cisa-bod-26-04-3-day-remediation-sla)
- [Tenable BOD 26-04 SSS](https://www.tenable.com/blog/cisa-bod-26-04-FAQ-vulnerability-remediation-impact)
- [Açık yönetimi tanımları şablonu](https://github.com/securitytemplates/sectemplates/blob/main/vulnerability-management/v1/Vulnerability_management_definitions.md)
- [Tenable SLA](https://docs.tenable.com/cyber-exposure-studies/cyber-exposure-insurance/Content/SLARemediation.htm)

## 3. Değişiklik yönetimi (ITIL 4)

**Sektör:**
- Standart değişiklik önceden onaylıdır.
- Normal değişiklik risk değerlendirmesi, uygulama planı ve etkisine uygun bir onay makamı ister. Onay makamı bir kişi, bir kurul (CAB) ya da otomatik bir kural olabilir.
- Acil değişiklik hızlandırılmış bir onay yolundan geçer (acil durum kurulu, ECAB).
- Geri alma planı belgelenmelidir. "Gerekirse geri al" bir plan değildir, bir dilektir.

**Bizim kararımız:**
- **Standart:** yalnız düşük riskli ve canlıya dokunmayan işler (dal aç, dosya yaz, commit). Önceden onaylıdır.
- **Normal:** canlıyı ya da uzak depoyu etkileyen işler (push, pull, komut). Talep edenden farklı, e-postası doğrulanmış bir Yönetici, BT sorumlusu ya da Güvenlik sorumlusu onaylar (dört göz ilkesi).
  - Onay sayfası betiksiz bir POST formudur. E-posta tarayıcıları bağlantıyı önceden açsa bile onay verilmiş olmaz.
  - Karar bir kez verilir, değiştirilemez.
- **Acil:** hemen uygulanır, onay sonradan istenir ve raporda işaretlenir.
- **Geri alma planı:** en az 30 karakter ve somut olmak zorunda; "geri al" gibi belirsiz ifadeler reddedilir.
- **Uygulama penceresi:** isteğe bağlıdır; pencere dışında uygulama reddedilir.
- **Kapanış:** uygulama bitince durum kendiliğinden "uygulandı" ya da "başarısız" olur. Geri alma kaydı tutulur. Kapanış için uygulama sonrası gözden geçirme notu zorunludur.
- **Site kuralı:** "Her değişiklik talep üzerinden yapılsın" seçeneği açıkken elle yazma görevleri reddedilir.

Kaynaklar:
- [ITSM.tools: ITIL 4 change enablement](https://itsm.tools/change-enablement/)
- [Atlassian: değişiklik yönetimi](https://www.atlassian.com/itsm/change-management)
- [BMC: change enablement](https://dev.blogs.bmc.com/change-enablement-process/)
- [Splunk: ITIL 4 değişiklik yönetimi](https://www.splunk.com/en_us/data-insider/it-change-management.html)
- [ServiceNow değişiklik türleri](https://www.servicenow.com/docs/r/Recj91eIo1YnsOabQjgskg/34cI1hXYOn4iFzQZ~DOwNg)
- [Virginia Tech operasyon kılavuzu](https://it.vt.edu/resources/policies/operational-standard/operational-guide.html)

Not: ITIL 4'ün resmî metnine erişilmedi. Kaynaklar ikincildir; PeopleCert yayınlarıyla doğrulanmalı.

## 4. Değiştirilemez denetim kaydı

**Sektör:**
- Yaygın teknik hash zinciridir: her kaydın SHA-256 özeti kendi içeriğini ve önceki kaydın özetini kapsar.
- Zincir yalnız bulunduğu yerde değişikliği belli eder. Tüm zinciri yeniden yazabilen biri izleri silebilir; bu yüzden zincir başı dışarıya sabitlenmelidir (ör. Git commit'i).
- Doğrulama düzenli çalıştırılmalıdır.
- SOC 2 değişiklik denetiminde her canlı değişikliğin onaylı bir talebe bağlanması beklenir. Hash zinciri tek başına bir denetim değildir, kanıt katmanıdır. Kriterin numarası (CC8.1 ya da CC7.2) denetçiyle teyit edilmeli.

**Bizim kararımız:**
- Kayıt site başına tutulan bir zincirdir. Kapsadığı işlemler:
  - taramalar ve görevler (kuyruk ve sonuç)
  - bulgu kararları
  - değişiklik talepleri, onaylar ve uygulamalar
  - politika değişiklikleri
  - bağlayıcı token'ı oluşturma ve iptal
  - sahiplik doğrulama
- Yazılan dosyanın içeriği kayda girmez; yalnız boyutu ve SHA-256 özeti tutulur.
- Zincir başı yetkililere giden her raporda ve e-postada yazılıdır. Böylece dış sabitleme alıcının gelen kutusunda olur.
- Kırık zincir raporda uyarı olarak en üste çıkar.

Kaynaklar:
- [Hash zincirli denetim kaydı mimarisi](https://dev.to/robertatkinson3570/the-architecture-behind-tamper-proof-audit-logs-56ek)
- [Mevcut tabloya kurcalama kanıtı eklemek](https://dev.to/137foundry/how-to-add-tamper-evidence-to-an-existing-audit-table-17f1)
- [Unleash: SOC 2 değişiklik yönetimi](https://www.getunleash.io/blog/streamlining-change-management-for-soc-2-compliance)
- [OpenTelemetry ile SOC 2 denetim izi](https://oneuptime.com/blog/post/2026-02-06-soc2-audit-trail-opentelemetry/markdown)

## 5. Yapay zekâ ajanlarında yetki ve insan onayı

**Sektör (GitHub Copilot kodlama ajanı):**
- Ajan yalnız tek bir dala yazabilir.
- Kendi PR'ını onaylayamaz ve birleştiremez.
- Ajanın açtığı PR'larda iş akışları ancak yazma yetkili bir insan onaylayınca çalışır.
- Erişim token'ları yalnız ilgili depoyla sınırlıdır.
- Dal koruma ve zorunlu inceleme açık tutulmalıdır.

**Bizim kararımız:**
- Ajan Merkezi çalıştırmaları her zaman salt okunurdur.
- Bağlayıcı varsayılan olarak salt okunurdur; yazma, push ve komut izinlerini yalnız sunucu sahibi açar.
- Değişiklik canlı klasörün dışında, ayrı bir çalışma ağacında yapılır; ana dala commit ve push engellidir.
- Birleştirme GitHub'da PR ile, insan tarafından yapılır.

Kaynaklar:
- [GitHub: Copilot ajanı riskler ve önlemler](https://docs.github.com/en/copilot/concepts/agents/cloud-agent/risks-and-mitigations)
- [GitHub ajan güvenlik ilkeleri](https://github.blog/security/how-githubs-agentic-security-principles-make-our-ai-agents-as-secure-as-possible/)
- [Microsoft Learn: Copilot ajanı güvenliği](https://learn.microsoft.com/en-us/training/modules/github-copilot-code-agent/2-security-risks-limitations-copilot-code-agent)

## 6. Raporlama (yönetilen hizmet sağlayıcıları)

**Sektör:**
- Aylık raporda MTTD ve MTTR eğilimi ile SLA uyumu birlikte gösterilir. MTTR tanımı (saatin başladığı an) raporda açıkça yazılmalıdır.
- Kitleye göre ayrım yapılır:
  - operasyon ekibine ayrıntı
  - yöneticilere eğilim
  - müşteriye hizmet düzeyine bağlı sonuç
- Bir öneriye göre operasyon raporu haftalık, yönetici raporu aylık olur.
- Yalnız araç etkinliği sayan "gösteriş metriklerinden" kaçınılır.

**Bizim kararımız:**
- Raporlar "Açık yönetimi ve SLA", "Değişiklik yönetimi" ve "Denetim kaydı bütünlüğü" bölümlerini içerir.
- MTTR tanımı raporda yazılıdır: ilk görülmeden kapanışa.
- Öne çıkanlar sonuç odaklıdır: süresi geçen açıklar, onay bekleyen değişiklikler, kırık zincir.
- Yetkili sıklıkları haftalık ve aylık olarak ayrılır.

Kaynaklar:
- [N-able: olay müdahale metrikleri](https://www.n-able.com/blog/security-incident-response-metrics)
- [Indusface: MSSP açık yönetimi KPI ve SLA](https://www.indusface.com/blog/mssp-vulnerability-management-kpis-slas/)
- [Todyl: gösteriş metriklerinin ötesinde](https://www.todyl.com/blog/msp-security-kpis-business-outcomes-metrics)
- [ConnectWise: MSP siber güvenlik metrikleri](https://www.connectwise.com/blog/cybersecurity-metrics-what-to-track-as-an-msp)

## Örnek senaryo: bir e-ticaret şirketi

1. **Bağlantı:** Firma sunucusuna Core Agent bağlayıcısı kurulur (salt okunur). Alan adı DNS TXT kaydıyla doğrulanır.
2. **Tarama:** Güvenlik Ajanı haftalık görevlendirilir. İlk taramada `.env` açık (kritik, 7 gün), CSP yok (orta, 90 gün) ve eski jQuery (orta) bulunur.
3. **Değişiklik talebi:** BT ekibi `.env` erişimini engellemek için normal bir talep açar. Talebin işlemleri:
   - dal aç
   - nginx yapılandırma dosyasını dalda düzenle
   - commit ve push
   - tanımlı `reload-nginx` komutu

   Geri alma planı: önceki yapılandırma dosyasına dönülür ve nginx yeniden yüklenir.
4. **Onay:** Şirketin BT müdürü e-postadaki sayfadan onaylar. Talep gece penceresinde uygulanır.
5. **Doğrulama:** Sonraki iki derin tarama `.env` bulgusunu kapatır; süresinde kapandığı için SLA uyumu %100 olur. Değişiklik gözden geçirme notuyla kapanır.
6. **Kabul edilen risk:** Eski jQuery tema bağımlılığı nedeniyle 90 gün süreyle gerekçeli olarak kabul edilir. Süre dolunca bulgu kendiliğinden açılır.
7. **Rapor:** Aylık rapor yöneticiye gider. İçinde SLA uyumu, ortalama kapatma süresi, değişiklik başarı oranı, onaylayanlar ve denetim zinciri başı yer alır. Bir sonraki ayın raporunda aynı zincir başının hâlâ zincirde olması geçmişin değişmediğini gösterir.
