# Stüdyo kullanılabilirlik notları

**Tarih:** 2026-12-01 · 1 Aralık 2026
**Kapsam:** Dal haritası, sürüm geçmişi ve GitHub bağlantısı
**Aşama:** Kullanıcı geri bildirimi ve tasarım önerisi; aşağıdaki yeni akış henüz uygulanmadı.

## Kullanıcının yaşadığı sorun

Nahit, **Dal haritası → kılavuz → sürüm paneli → Gitmapp / GitHub** arasında ilerlerken hangi bölümün ne işe yaradığını ve çalışmasının nerede tutulduğunu anlamakta zorlandığını belirtti. Aynı ekranda iki kaynak, dal, commit ve yayın kavramlarının görünmesi karar yükünü artırıyor. Kullanıcı, Gitmapp seçeneğinin gerekli olup olmadığını ve yalnız GitHub ile daha anlaşılır bir düzen kurulup kurulamayacağını sordu; bu geri bildirimin not alınmasını istedi.

Hedef: Kullanıcı tek bir yerden son kaydını, önceki sürümlerini ve bağlı deposunu görebilmeli. Yardım okumak, sürümlerine ulaşmasının ön koşulu olmamalı.

## Kodda doğrulanan mevcut durum

İnceleme, canlı 6.26.3 sürümünün kaynak ağacıyla aynı içeriğe sahip `be96d90397c760a8539fb28518136d0f20e285e7` üzerinden yapıldı.

| Bölüm | Mevcut işlev |
| --- | --- |
| **Gitmapp** | Sunucudaki veritabanında HTML anlık görüntülerini, önceki kayıt bağlantılarını ve dal başlarını saklıyor. GitHub hesabı olmadan sürüm geçmişi kullanılabiliyor. |
| **GitHub** | Bağlı depodaki gerçek dalları, commitleri ve çekme isteklerini kullanıyor. Stüdyo değişiklikleri bu akışta `index.html` dosyasına yazılıyor. |
| **Kaynak seçimi** | Hangi kaynağın dallarının ve geçmişinin gösterileceğini değiştiriyor. İki geçmişi birbirine taşımıyor veya eşitlemiyor; seçimi değiştirmek tek başına etkin çalışma dalını da değiştirmiyor. |
| **Mevcut depo bağlantısı** | Sürüm deposunu değiştirebiliyor; uygulamanın önceki dışa aktarım / Pages hedefini kendiliğinden değiştirmiyor. |
| **Yeni depo oluşturma** | Sunucu şu anda `private: false` ile herkese açık depo oluşturuyor. Düğmede de bu görünürlük belirtiliyor. |
| **Özel depo bağlama** | Yeterli erişimle mevcut özel depo bağlanabiliyor. Depo bağlı kullanıcının hesabına ait olmalı, yazma izni ve ilk commit bulunmalı. Arşivlenmiş veya devre dışı depolar kabul edilmiyor. |

Depo listesi ortak çalışılan depoları da gösterebiliyor; ancak bağlama denetimi depo sahibinin bağlı kullanıcıyla aynı olmasını istiyor. Bu nedenle kuruluş veya başka bir kullanıcıya ait depolar, listede görünse bile bu akışta bağlanamayabilir.

**Sonuç:** Gitmapp seçeneği işlevsiz değil; ayrı bir kayıt sistemi. Ekrandan kaldırılması ile geçmişin ve bu sisteme bağlı işlerin kaldırılması farklı kapsamlar taşıyor.

## Önerilen sade akış — henüz uygulanmadı

1. **Tek giriş: “Sürümler”.** Son kayıt, tarih ve kısa değişiklik açıklaması ilk bakışta görülsün. Önceki sürümü görüntüleme ve geri alma aynı bölümde bulunsun. Dal haritası ve teknik ayrıntılar ihtiyaç olduğunda açılsın.
2. **GitHub bağlantısı proje ayarında kurulsun.** Bağlı projede normal ekranda depo adı ve etkin dal gösterilsin. Sürekli Gitmapp / GitHub seçtirmek yerine hangi kaynağın kullanıldığı açıkça belirtilecek bir proje tercihi olsun.
3. **Bağlantısız projede “Proje geçmişi” kullanılsın.** Kullanıcı GitHub kurmadan kaydını koruyabilsin. GitHub'a geçiş, geçmişin otomatik taşındığı izlenimini vermesin; aktarım gerekiyorsa kapsamı ve sonucu ayrıca tasarlansın.
4. **Yardım ikincil olsun.** Kısa açıklama veya “Nasıl çalışır?” bağlantısı panelin içinde açılsın; temel işlem için kılavuzdan başka bir panele geçmek gerekmesin.
5. **Yeni deponun görünürlüğü açıkça seçilsin.** “Özel” ve “Herkese açık” seçenekleri, oluşturulacak depo adresiyle birlikte gösterilsin. Görünürlük sessizce belirlenmesin; gerekli bağlantı yetkisi seçime göre ele alınsın.
6. **Kayıt ve yayın durumu ayrı anlatılsın.** GitHub hatası olduğunda başka kayıt kaynağına sessizce geçilmesin. Kaynak veya depo değişikliği, yayın hedefini kendiliğinden değiştirmesin.

## Uygulama öncesi doğrulanacak koşullar

- Mevcut dahili geçmişler, dal başları, sohbetlerin çalışma bağlantıları ve bekleyen kayıt işleri korunmalı.
- Kullanıcı hangi depoda ve dalda çalıştığını, son kaydın başarılı olup olmadığını tek yerde görebilmeli.
- Kaynak değişimi, geçmiş aktarımı ve yayınlama birbirinden ayırt edilebilmeli.
- GitHub erişimi kesildiğinde hata ve devam adımı gösterilmeli; kayıt başka yere yapılmış gibi sunulmamalı.
- Özel depo ve kuruluş deposu desteğinin gerçek sınırları, yeni arayüzün vaatleriyle eşleşmeli.

Bu notun uygulanması için dahili kayıt sisteminin kaldırılması veya kullanıcı geçmişlerinin taşınması kararı alınmış değildir. Önce sade akış tasarlanıp doğrulanacak; veri geçişi gerekirse ayrı kapsam olarak ele alınacak.

## İncelemenin dayanakları

- [Sürüm işlemleri](../server/version-control.mjs): `registerVersions`, `source`, `binding`, `/link`, `/repository`, `localSave`, `remoteSave`.
- [Stüdyo arayüzü](../index.html): `VersionPanel`, `selectSource`, `BranchMenu`, `vcSource`, `workOnBranch`, `BranchMap`.
- [Sürüm testleri](../server/version-control.test.mjs): depo görünürlüğü, sahiplik, özel depo listesi ve mevcut yayın hedefinin korunması.
- [GitHub bağlantısı](../server/server.mjs): özel depo erişimi için OAuth kapsamı.
