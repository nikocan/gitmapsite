// Beceri kataloğu: Türkiye'de işletmelerin, B2B şirketlerin ve kamu kurumlarının kullandığı yazılım türlerinin
// baştan sona nasıl yapılacağını anlatan "uygulama planı" becerileri (geliştirme), tasarım becerileri ve kalite becerileri.
// Bunlar belirli bir markanın kopyası değildir: o yazılım türünün işlevlerini, veri modelini ve iş kurallarını tarif eder.
// checks: test üretiminde çıktıda aranacak kavramlar (küçük harf; '|' ile alternatifler).

import { readFileSync } from "node:fs";
import { frontmatter } from "./skill-import.mjs";
import { SECTOR_SKILLS, SECTOR_HUNT } from "./skills-sectors.mjs";

const dev = (id, ad, kim, govde, checks, tasarim) => ({ id: "plan-" + id, kind: "gelistirme", cat: id, name: ad, who: kim, body: govde.trim(), checks, design: tasarim, test: ad + " uygulaması yap; örnek verilerle dolu olsun." });

export const CATALOG = [
  dev("crm", "CRM · müşteri ve satış takibi", "Satış ekipleri, ajanslar, B2B firmalar", `
MODÜLLER: Kişiler, Firmalar, Fırsatlar (satış hunisi), Teklifler, Aktiviteler (arama/görüşme/görev), Raporlar.
VERİ: firma{ad,vkn,sektor,sehir}, kisi{ad,unvan,tel,eposta,firmaId}, firsat{baslik,tutar,asama,olasilik,beklenenTarih,sorumlu}, aktivite{tur,tarih,not,firsatId,tamamlandi}, teklif{no,kalemler[],kdv,toplam,durum}.
EKRANLAR: Pano (açık fırsat toplamı, bu ay kazanılan, dönüşüm oranı), Kanban huni (Yeni→Görüşme→Teklif→Pazarlık→Kazanıldı/Kaybedildi, sürükle bırak), firma/kişi listesi + detay zaman çizelgesi, teklif oluşturucu (KDV %1/10/20, yazdır/PDF).
KURALLAR: aşama değişince olasılık otomatik güncellenir; kaybedilen fırsatta kayıp nedeni zorunlu; gecikmiş aktiviteler kırmızı; teklif numarası yıl-sıra (2026-0001).
ENTEGRASYON İPUCU: e-posta/WhatsApp bağlantısı, CSV içe aktarma, İYS onay alanı.`, ["fırsat|firsat", "teklif", "firma", "aktivite|görev"], "tasarim-kurumsal-panel"),

  dev("on-muhasebe", "Ön muhasebe ve e-Fatura", "KOBİ'ler, serbest meslek, mali müşavir müşterileri", `
MODÜLLER: Cari hesaplar, Satış/alış faturası, Tahsilat-ödeme, Kasa-banka, Gelir-gider, KDV özeti, e-Fatura/e-Arşiv taslağı.
VERİ: cari{unvan,vknTckn,vergiDairesi,adres,bakiye}, fatura{tip(satis|alis),seri,no,tarih,vade,cariId,kalemler[{urun,miktar,birim,fiyat,kdvOrani,iskonto}],araToplam,kdv,genelToplam,durum}, hareket{tarih,tur,tutar,hesap,aciklama}.
EKRANLAR: Pano (alacak/borç, vadesi geçen, bu ay KDV), fatura formu (satır ekle, KDV %0/1/10/20 ayrı ayrı toplanır, tevkifat seçeneği), cari ekstre, kasa/banka hareketleri, yazdırılabilir fatura.
KURALLAR: VKN 10, TCKN 11 hane ve algoritmayla doğrulanır; tutarlar kuruş tamsayı olarak hesaplanıp ₺ biçiminde gösterilir; fatura kesilince cari bakiye otomatik değişir; tahsilat faturaya bağlanır; e-Fatura için UBL-TR alanları (ETTN, senaryo TEMEL/TICARI) taslak olarak tutulur.
NOT: Gerçek GİB gönderimi bir özel entegratör API'siyle yapılır; uygulama gönderime hazır veriyi üretir.`, ["fatura", "cari", "kdv", "tahsilat|ödeme"], "tasarim-kurumsal-panel"),

  dev("stok", "Stok ve depo yönetimi", "Toptancılar, üreticiler, mağazalar", `
MODÜLLER: Ürün kartları, Depolar/raflar, Giriş-çıkış-transfer hareketleri, Sayım, Kritik stok, Barkod.
VERİ: urun{kod,barkod,ad,birim,kategori,alisFiyati,satisFiyati,kritikSeviye}, depo{ad,konum}, hareket{tarih,tur(giris|cikis|transfer|sayim),urunId,depoId,miktar,belgeNo}, stok = hareketlerden hesaplanır.
EKRANLAR: Pano (toplam stok değeri, kritik ürünler, son hareketler), ürün listesi (filtre, arama, CSV), hareket fişi, depo bazlı stok tablosu, sayım ekranı (fark raporu).
KURALLAR: stok asla doğrudan düzenlenmez, hareketten türetilir; eksiye düşüren çıkış uyarı verir; FIFO maliyet; sayım farkı düzeltme hareketi oluşturur; kamera ile barkod okuma (BarcodeDetector varsa).`, ["stok", "depo", "hareket|giriş|giris", "kritik"], "tasarim-kurumsal-panel"),

  dev("erp-uretim", "ERP · üretim ve iş emri", "İmalat atölyeleri, fabrikalar", `
MODÜLLER: Reçete (ürün ağacı/BOM), İş emirleri, Üretim planı, Malzeme ihtiyacı (MRP), Kalite kontrol, Maliyet.
VERİ: recete{mamulId,bilesenler[{urunId,miktar}],iscilikDk}, isEmri{no,mamulId,miktar,baslangic,bitis,durum(planlandi|uretimde|kalite|tamamlandi),istasyon}, kalite{isEmriId,sonuc,hataTuru}.
EKRANLAR: Pano (açık iş emri, geciken, kapasite doluluğu), iş emri kanbanı, Gantt benzeri zaman çizelgesi, malzeme ihtiyaç listesi (stok yetmezse satın alma önerisi), maliyet özeti.
KURALLAR: iş emri başlarken bileşen stoktan düşülür, bitince mamul stoğa girer; fire oranı kaydedilir; kalite reddi yeniden işleme açar.`, ["iş emri|is emri", "reçete|recete", "üretim|uretim", "malzeme"], "tasarim-kurumsal-panel"),

  dev("b2b-bayi", "B2B bayi ve sipariş portalı", "Distribütörler, üreticiler, toptancılar", `
MODÜLLER: Bayi girişi, Bayiye özel fiyat listesi ve iskonto, Ürün kataloğu, Sepet ve sipariş, Cari bakiye ve limit, Sipariş takibi, Duyurular.
VERİ: bayi{unvan,vkn,fiyatGrubu,iskonto,krediLimiti,bakiye}, fiyatListesi{grup,urunId,fiyat}, siparis{no,bayiId,kalemler[],toplam,durum(alindi|onaylandi|hazirlaniyor|sevk|teslim),kargoNo}.
EKRANLAR: katalog (stok durumu, koli içi adet, hızlı adet girişi), sepet (iskonto ve KDV dökümü), sipariş geçmişi, cari ekstre, yönetici tarafında sipariş onay kuyruğu.
KURALLAR: fiyat bayi grubuna göre gösterilir; kredi limiti aşan sipariş onaya düşer; minimum sipariş tutarı; tekrar sipariş (son siparişi kopyala).`, ["bayi", "sipariş|siparis", "iskonto", "limit"], "tasarim-b2b-katalog"),

  dev("pos-adisyon", "POS · adisyon ve kasa", "Restoran, kafe, büfe", `
MODÜLLER: Masa planı, Adisyon, Menü ve opsiyonlar, Mutfak ekranı, Ödeme (nakit/kart/bölüşme), Gün sonu (Z raporu benzeri özet).
VERİ: masa{no,bolum,durum}, adisyon{masaId,kalemler[{urun,adet,not,durum}],acilis,indirim,odemeler[]}, urun{ad,kategori,fiyat,kdv,opsiyonlar}.
EKRANLAR: dokunmatik masa planı (renkle durum), sipariş ekranı (büyük düğmeler, kategori sekmeleri), mutfak sırası, hesap bölme, gün sonu raporu.
KURALLAR: sipariş mutfağa gidince değiştirilemez, iptal gerekçeli; hesap kişi başı ya da ürün bazlı bölünür; servis ücreti/indirim yetkiye bağlı; gün sonu kapanmadan yeni gün açılmaz.`, ["masa", "adisyon|sipariş", "ödeme|odeme", "mutfak"], "tasarim-pos-dokunmatik"),

  dev("ik", "İK · personel, izin ve puantaj", "Her ölçekte şirket, kamu kurumu", `
MODÜLLER: Personel kartları, İzin talebi ve onayı, Puantaj (giriş-çıkış), Vardiya, Bordro ön hesaplama, Zimmet, Performans.
VERİ: personel{ad,tckn,departman,unvan,iseGiris,maas,yoneticiId}, izin{personelId,tur(yillik|mazeret|rapor|ucretsiz),baslangic,bitis,gun,durum}, puantaj{personelId,tarih,giris,cikis}.
EKRANLAR: personel listesi, izin takvimi, onay kuyruğu (yönetici), kişinin kalan izin bakiyesi, puantaj tablosu, bordro özeti.
KURALLAR: 4857'ye göre yıllık izin kıdeme göre 14/20/26 gün; hafta sonu ve resmî tatiller izin gününden düşülmez; brüt-net hesap yaklaşık olarak gösterilir ve "bilgi amaçlı" yazılır; KVKK: TCKN maskelenir.`, ["izin", "personel", "puantaj|vardiya", "onay"], "tasarim-kurumsal-panel"),

  dev("randevu", "Randevu ve rezervasyon", "Klinik, kuaför, danışmanlık, spor salonu", `
MODÜLLER: Hizmetler ve süreleri, Çalışanlar ve çalışma saatleri, Takvim, Online randevu sayfası, Hatırlatma, Müşteri kartı.
VERİ: hizmet{ad,sure,fiyat}, calisan{ad,hizmetler,mesai}, randevu{musteri,tel,hizmetId,calisanId,baslangic,bitis,durum(onayli|geldi|gelmedi|iptal)}.
EKRANLAR: günlük/haftalık takvim (çalışan sütunları), müşteri tarafı adım adım randevu (hizmet→çalışan→gün→saat→onay), müşteri geçmişi, gelmeyen oranı.
KURALLAR: çakışan randevu engellenir; mesai dışı ve molalar kapalı; iptal son 2 saatte yapılamaz; hatırlatma WhatsApp bağlantısıyla hazırlanır.`, ["randevu", "takvim", "hizmet", "saat"], "tasarim-mobil-musteri"),

  dev("proje", "Proje ve görev yönetimi", "Ajanslar, yazılım ekipleri, inşaat ofisleri", `
MODÜLLER: Projeler, Görevler (kanban/liste), Kilometre taşları, Zaman kaydı, Dosya notları, Müşteri onayı.
VERİ: proje{ad,musteri,baslangic,bitis,butce}, gorev{baslik,projeId,atanan,durum,oncelik,sonTarih,tahmin,harcanan}, zaman{gorevId,kisi,dakika,tarih}.
EKRANLAR: kanban, liste (filtre: bana atanan, geciken), proje özeti (ilerleme yüzdesi, bütçe/harcanan saat), zaman çizelgesi.
KURALLAR: geciken görev vurgulanır; tamamlanan görev ilerlemeyi günceller; saat kaydı faturalanabilir/olmayan diye ayrılır.`, ["görev|gorev", "proje", "kanban|durum", "zaman|saat"], "tasarim-kurumsal-panel"),

  dev("destek", "Destek talebi (helpdesk)", "Yazılım firmaları, servisler, kamu çağrı merkezleri", `
MODÜLLER: Talep oluşturma, Kuyruk, Atama, SLA süreleri, Hazır yanıtlar, Bilgi bankası, Memnuniyet anketi.
VERİ: talep{no,konu,aciklama,kategori,oncelik,durum(acik|beklemede|cozuldu|kapandi),atanan,olusturma,ilkYanit,cozum}, mesaj{talepId,kimden,metin,tarih}.
EKRANLAR: temsilci kuyruğu (SLA geri sayımı), talep detayı yazışma görünümü, müşteri portalı, rapor (ortalama ilk yanıt ve çözüm süresi).
KURALLAR: önceliğe göre SLA (acil 1 saat, yüksek 4, normal 24); süresi geçen talep yukarı taşınır; çözülen talep 3 gün yanıt gelmezse kapanır.`, ["talep", "sla|süre", "öncelik|oncelik", "kuyruk|atama"], "tasarim-kurumsal-panel"),

  dev("ebys", "EBYS · belge ve yazışma yönetimi", "Kamu kurumları, belediyeler, büyük şirketler", `
MODÜLLER: Gelen/giden evrak, Kayıt numarası, Havale (yönlendirme), Paraf ve onay zinciri, Dosya planı (standart dosya planı kodları), Arşiv, Arama.
VERİ: evrak{sayi,tarih,konu,tur(gelen|giden|iç),gonderen,alici,dosyaKodu,gizlilik,durum}, akis{evrakId,adim,kimde,islem(paraf|onay|iade),tarih,not}.
EKRANLAR: gelen kutusu (bende bekleyenler), evrak oluşturma (resmî yazı şablonu: sayı, konu, ilgi, dağıtım), onay zinciri görünümü, arşiv araması.
KURALLAR: Resmî Yazışma Yönetmeliği biçimi (antet, sayı, tarih, konu, imza bloğu); onaylanan evrak değiştirilemez; her işlem denetim izine yazılır; gizli evrak yalnızca yetkiliye görünür.
NOT: Gerçek e-imza ve KEP entegrasyonu dış hizmet gerektirir; uygulama süreç ve kaydı yönetir.`, ["evrak", "onay|paraf", "sayı|sayi", "arşiv|arsiv"], "tasarim-kamu-portali"),

  dev("beyaz-masa", "Vatandaş talep ve şikâyet (beyaz masa)", "Belediyeler, kamu kurumları", `
MODÜLLER: Başvuru formu (konum, fotoğraf), Başvuru takip numarası, Birimlere yönlendirme, Saha ekibi görevi, Sonuç bildirimi, İstatistik.
VERİ: basvuru{takipNo,tur(talep|sikayet|oneri|ihbar),kategori,aciklama,adres,konum,foto,ad,tel,durum(alindi|birimde|sahada|cozuldu|reddedildi),birim,yanit}.
EKRANLAR: vatandaş tarafı sade form ve takip sorgusu, operatör kuyruğu, birim ekranı, harita görünümü (konum işaretleri), mahalle/kategori istatistikleri.
KURALLAR: 3071/CİMER benzeri yasal yanıt süresi (30 gün) geri sayımı; kimlik bilgisi KVKK aydınlatmasıyla alınır; tekrar eden başvurular birleştirilir.`, ["başvuru|basvuru", "takip", "birim", "şikayet|şikâyet|sikayet"], "tasarim-kamu-portali"),

  dev("saha-servis", "Saha servis ve bakım", "Teknik servis, asansör, klima, güvenlik firmaları", `
MODÜLLER: İş emri, Teknisyen ataması, Rota/günlük plan, Periyodik bakım sözleşmesi, Servis formu (yapılan iş, parça, imza), Fotoğraf.
VERİ: musteri{ad,adres,konum}, cihaz{musteriId,tur,seriNo,sonBakim,periyotGun}, isEmri{no,cihazId,teknisyen,tarih,tur(ariza|bakim|kurulum),durum,yapilan,parcalar[],imza}.
EKRANLAR: dispeçer panosu, teknisyenin mobil günlük listesi (büyük düğmeler, çevrimdışı), servis formu (parmakla imza alanı), bakımı yaklaşan cihazlar.
KURALLAR: periyodu dolan cihaz için otomatik bakım iş emri; kullanılan parça stoktan düşer; imzasız form kapatılamaz.`, ["iş emri|is emri|servis", "teknisyen", "bakım|bakim", "imza"], "tasarim-mobil-saha"),

  dev("filo", "Filo ve araç takibi", "Lojistik, kargo, kurumsal araç filoları", `
MODÜLLER: Araçlar, Sürücüler, Muayene/sigorta/kasko takvimi, Yakıt, Bakım, Kilometre, Ceza ve hasar kayıtları.
VERİ: arac{plaka,marka,model,yil,km,muayeneTarihi,sigortaBitis,kaskoBitis}, yakit{aracId,tarih,litre,tutar,km}, bakim{aracId,tarih,km,yapilan,tutar}.
EKRANLAR: pano (yaklaşan muayene/sigorta, km başı maliyet), araç kartı zaman çizelgesi, yakıt tüketimi grafiği (L/100 km).
KURALLAR: plaka biçimi doğrulanır (34 ABC 123); süresi 30 gün içinde dolan belge uyarı verir; olağan dışı yakıt tüketimi işaretlenir.`, ["araç|arac|plaka", "yakıt|yakit", "muayene", "bakım|bakim"], "tasarim-kurumsal-panel"),

  dev("okul", "Okul ve kurs yönetimi", "Özel okullar, kurslar, eğitim kurumları", `
MODÜLLER: Öğrenci kayıt, Sınıf/şube, Ders programı, Yoklama, Not ve karne, Veli iletişimi, Taksit/ödeme takibi.
VERİ: ogrenci{ad,tckn,sinif,veli{ad,tel}}, ders{ad,ogretmen,sinif,gun,saat}, yoklama{tarih,dersId,ogrenciId,durum}, not{ogrenciId,ders,sinav,puan}, taksit{ogrenciId,vade,tutar,odendi}.
EKRANLAR: öğretmen yoklama ekranı (tek dokunuşla var/yok), haftalık ders programı tablosu, karne görünümü, veli tarafı özet, geciken taksitler.
KURALLAR: devamsızlık sınırı uyarısı; not ortalaması ağırlıklı hesaplanır; veliye toplu mesaj hazır metinle.`, ["öğrenci|ogrenci", "yoklama", "not|karne", "veli"], "tasarim-kurumsal-panel"),

  dev("satin-alma", "Satın alma ve tedarik", "Şirket satın alma birimleri, kamu ihale öncesi süreçler", `
MODÜLLER: Talep, Teklif toplama, Teklif karşılaştırma, Onay, Sipariş, Mal kabul, Tedarikçi değerlendirme.
VERİ: talep{no,talepEden,kalemler[],gerekce,durum}, teklif{talepId,tedarikci,kalemFiyatlari,teslimGun,vade}, siparis{teklifId,durum}, tedarikci{unvan,vkn,puan}.
EKRANLAR: talep formu, karşılaştırma tablosu (en düşük fiyat vurgulu, teslim ve vade dahil), onay zinciri (tutara göre yetki), mal kabul.
KURALLAR: tutar eşiğine göre onay seviyesi; en az 3 teklif kuralı; mal kabulde eksik/hasarlı kalem not edilir; kamu için 4734 eşikleri bilgi notu olarak gösterilir.`, ["talep", "teklif", "tedarikçi|tedarikci", "onay"], "tasarim-kurumsal-panel"),

  dev("klinik", "Klinik ve hasta yönetimi", "Poliklinik, diş kliniği, fizik tedavi, veteriner", `
MODÜLLER: Hasta kartı, Randevu, Muayene notu, Tedavi planı, Reçete taslağı, Tahsilat, Hatırlatma.
VERİ: hasta{ad,tckn,dogum,tel,alerji,notlar}, muayene{hastaId,tarih,sikayet,bulgu,tani,plan}, tedavi{hastaId,islem,seans,ucret,durum}, odeme{hastaId,tutar,tarih}.
EKRANLAR: günün hasta listesi, hasta zaman çizelgesi, tedavi planı ve seans takibi, borç/tahsilat özeti.
KURALLAR: sağlık verisi özel nitelikli kişisel veridir: KVKK açık rıza kutusu, ekranda TCKN maskeli; muayene notu kaydedildikten sonra yalnızca ek notla değiştirilir.`, ["hasta", "muayene|tedavi", "randevu", "tahsilat|ödeme"], "tasarim-kurumsal-panel"),

  dev("e-ticaret", "E-ticaret yönetimi", "Online mağazalar, pazaryeri satıcıları", `
MODÜLLER: Ürün ve varyant, Kategori, Sipariş, Kargo, İade, Kupon, Müşteri, Mağaza vitrini.
VERİ: urun{ad,slug,varyantlar[{beden,renk,stok,fiyat}],gorseller,kategori}, siparis{no,musteri,adres,kalemler,kargoFirmasi,takipNo,durum}, kupon{kod,oran,bitis}.
EKRANLAR: vitrin (filtre, sepet, ödeme adımı), yönetim: sipariş listesi ve durum değiştirme, stok uyarıları, iade talepleri.
KURALLAR: sepette stok tekrar kontrol edilir; Mesafeli Sözleşmeler Yönetmeliği: ön bilgilendirme ve 14 gün cayma hakkı metni; kargo ücreti eşiği; kupon tek kullanımlık olabilir.`, ["sepet", "sipariş|siparis", "kargo", "ürün|urun"], "tasarim-b2b-katalog"),

  dev("kurumsal-ai-merkezi", "Kurumsal yapay zekâ ve ajan çalışma merkezi", "Kurumsal ürün ve mühendislik ekipleri", `
MODÜLLER: Model yönlendirme, Ajan görev kuyruğu, Beceri kataloğu (Claude Code / Gemini / GitHub), Onay kapıları, Maliyet ve denetim izi.
VERİ: ajan{ad,saglayici(antigravity|gemini|claude|openrouter),model,rol}, gorev{baslik,mod(planli|hizli|ajan),durum(bekliyor|onay|tamamlandi|hata),adimlar[],maliyetKredi}, beceri{id,grup,aktif}.
EKRANLAR: ajan çalışma panosu, model/beceri seçici, insan onay bekleyen adımlar listesi, günlük kredi ve kullanım raporu.
KURALLAR: yazma ve yayın eylemleri kullanıcı onayı olmadan çalıştırılmaz; başarısız görev nedeni ve yeniden deneme adımıyla saklanır; kredi tüketimi oturum bazlı özetlenir.`, ["model|ajan", "beceri|görev|gorev", "onay", "maliyet|kredi|kullanım"], "tasarim-kurumsal-panel"),

  dev("github-surum-merkezi", "GitHub sürüm, PR ve yayın takip paneli", "Yazılım ekipleri, ürün yöneticileri, DevOps sorumluları", `
MODÜLLER: Depolar, Aktif dallar, Pull Request inceleme kuyruğu, CI kontrol kapısı, Sürüm etiketleri ve CHANGELOG.
VERİ: depo{ad,varsayilanDal,acikPrSayisi}, pr{no,baslik,dal,hedefDal,durum(acik|onayli|birlestirildi),testSonucu(gecti|bekliyor|hata)}, surum{etiket,tarih,notlar[]}.
EKRANLAR: dal/PR durum panosu, PR detay ve kural kontrol listesi, sürüm geçmişi zaman çizelgesi, değişiklik notu önizlemesi.
KURALLAR: test veya kural kapısı geçmeyen PR birleştirilemez; her yayın etiketi önceki sürümden büyük olmalı ve Türkçe sürüm notuyla eşleşmelidir; çakışan dosyalar birleştirme öncesi uyarılır.`, ["dal|branch", "pr|çekme", "yayın|sürüm|surum", "kontrol|test"], "tasarim-kurumsal-panel"),

  dev("odullu-ajans-vitrin", "Ödüllü dijital stüdyo ve 3B vaka vitrini", "Tasarım stüdyoları, mimarlık ofisleri, teknoloji markaları", `
MODÜLLER: Kinetik açılış sahnesi (etkileşimli Canvas/3B ışık veya tipografi), Seçkin vaka incelemeleri (kategori filtreli + derin çekmece), Tasarım süreci koreografisi, Kapsam ve bütçe simülatörü, İletişim ve özel 404 görünümü.
VERİ: vaka{id,baslik,musteri,yil,kategori,etiketler[],metrik,ozet,mimariNot}, hizmet{ad,sureHafta,tabanTutar}, teklif{secilenHizmetler[],sure,tahminiTutar,eposta}.
EKRANLAR: Tam ekran editoryal hero + canlı metrik şeridi, asimetrik Bento vaka galerisi, süreç zaman çizelgesi, etkileşimli proje bütçe hesaplayıcı, iletişim ve altbilgi.
KURALLAR: Sıradan mor gradyanlı yapay zekâ kalıbı (AI slop) yasak; akışkan clamp() tipografi, 60-30-10 renk dengesi, prefers-reduced-motion uyumlu hareket ve eksiksiz SEO meta etiketleri zorunlu.`, ["vaka|proje|portföy|portfoy", "süreç|surec|stüdyo|studyo", "teklif|bütçe|butce", "iletişim|iletisim"], "tasarim-awwwards-estetik"),

  dev("eimza-sozlesme", "E-imza, belge alanı yerleştirme ve denetim sertifikası", "Hukuk büroları, İK ekipleri, B2B satış ve sözleşme birimleri", `
MODÜLLER: Belge/sözleşme sayfası tuvali, Sürükle-tıkla imza/tarih/kaşe alanı yerleştirici, İmzacı sırası ve bağlantı paylaşımı, Canlı çizim/yazı imza pedi, Hash zincirli denetim sertifikası ve herkese açık Doğrulama (Verify) ekranı.
VERİ: belge{id,baslik,durum(taslak|bekliyor|muhurlu),alanlar[{id,tur(imza|tarih|paraf|unvan),x,y,imzaciId,deger}],muhurHash}, imzaci{id,ad,eposta,sira,durum,zamanDamgasi}, denetimKaydi{adim,olay,oncekiHash,kayitHash,zaman}.
EKRANLAR: Belge düzenleme ve alan yerleştirme sahnesi, imzacı gözünden imzalama ekranı (Canvas imza pedi), mühürlü denetim sertifikası özeti ve belge koduyla doğrulama sorgu sekmesi.
KURALLAR: Tüm zorunlu alanlar dolmadan belge mühürlenemez; mühürlenen belge salt okunur kilitlenir; her işlem bir önceki özeti içeren hash zinciriyle denetim izine yazılır; imzalayan dış katılımcı için hesap zorunluluğu aranmaz.`, ["imza", "belge|sözleşme|sozlesme", "mühür|muhur|sertifika|hash", "doğrula|dogrula|denetim"], "tasarim-kurumsal-panel"),

  dev("coklu-ajan-orkestrasyon", "Çok ajanlı TeamPipeline ve SOP görev servisi", "Yapay zekâ ürün ekipleri, operasyon otomasyonu ve araştırma birimleri", `
MODÜLLER: Lider ajan ve uzman üye ajan kadrosu (TeamPipeline), Standart İş Prosedürü (SOP) adım motoru, Görev türüne göre model yönlendirici, Çok oturumlu çalışma odaları, Araç/MCP çağrı günlüğü ve zamanlanmış işler.
VERİ: ajan{id,ad,rol(lider|arastirmaci|kodlayici|denetmen),model,durum}, sop{id,baslik,adimlar[{no,gorev,atananAjan,kabulOlcutu,durum,cikti}]}, oturum{id,hedef,mesajlar[],toplamSure,tokenMaliyet}.
EKRANLAR: Canlı ajan takım topolojisi ve akış grafiği, adım adım SOP yürütme panosu (ara çıktı ve onay kapılı), model yönlendirme kuralları sekmesi ve oturum geçmişi inceleyici.
KURALLAR: Lider ajan hedefi doğrulanabilir SOP adımlarına böler; bir adım kabul ölçütünü geçmeden sonraki adıma geçilmez; dış yazma veya yayın eylemleri insan onayında duraklar.`, ["ajan", "sop|adım|adim|pipeline", "lider|orkestrasyon|model", "onay|doğrula|dogrula"], "tasarim-kurumsal-panel"),

  dev("backend-konsol", "Hepsi-bir-arada BaaS uygulama konsolu (Auth, DB, Depolama, Realtime)", "SaaS kurucuları, mobil/web uygulama geliştiricileri ve platform ekipleri", `
MODÜLLER: Kimlik doğrulama (E-posta, Magic URL, OAuth, oturumlar), Koleksiyon ve öznitelik şema yöneticisi, Dosya kasası (Storage kovaları ve izinler), Canlı Realtime olay akışı izleyici ve MCP ajan erişim anahtarları.
VERİ: kullanici{id,eposta,yontem,durum,sonGiris}, koleksiyon{id,ad,alanlar[{ad,tip,zorunlu,indeks}],kayitlar[]}, kova{id,ad,dosyaSayisi,boyutKb,izin}, olay{kanal,tur,veri,zaman}.
EKRANLAR: Proje genel bakış metrikleri, Auth kullanıcı/oturum tablosu, etkileşimli veritabanı şema ve kayıt düzenleyici, dosya yükleme/önizleme kasası ve canlı akan Realtime WebSocket olay konsolu.
KURALLAR: Koleksiyon şemasına uymayan kayıt reddedilir; her koleksiyon ve dosya kovasında rol tabanlı okuma/yazma izni görünür; MCP/API anahtarları maskeli gösterilir ve tek tıkla iptal edilebilir.`, ["auth|oturum|kullanıcı|kullanici", "koleksiyon|tablo|şema|sema", "depolama|storage|dosya", "realtime|canlı|olay"], "tasarim-kurumsal-panel"),

  dev("veri-hatti-lakehouse", "CDC veri aktarım ve Lakehouse (Iceberg / Parquet) stüdyosu", "Veri mühendisliği, BI analitik ekipleri ve kurumsal veri platformları", `
MODÜLLER: Kaynak bağlayıcılar (PostgreSQL, MySQL, MongoDB, Kafka, S3), Otomatik şema keşfi ve şema evrimi izleyici, Tam yükleme + gerçek zamanlı CDC akış motoru, Apache Iceberg / Parquet bölümleme ayarları ve gecikme/hız telemetrisi.
VERİ: kaynak{id,tip,adres,durum}, hedef{format(iceberg|parquet),katalog(rest|glue|jdbc),bolumleme}, isAkisi{id,kaynakId,mod(tam|cdc),satirSn,aktarilanSatir,gecikmeMs,durum}, semaFarki{tablo,kolon,degisim,zaman}.
EKRANLAR: Kaynak→Hedef boru hattı topolojisi, saniyedeki satır hızı ve gecikme grafiği, tablo/kolon eşleme ve şema değişikliği uyarı ekranı, aktarım kontrol ve hata yeniden deneme günlüğü.
KURALLAR: Kaynak şemada kolon tipi değiştiğinde boru hattı veri bozmadan şema evrimi uyarısı üretir; CDC konum işareti (offset/LSN) saklanarak kesinti sonrası kaldığı yerden idempotent devam eder.`, ["cdc|aktarım|aktarim|hat", "şema|sema|tablo", "iceberg|parquet|kaynak", "satır|satir|gecikme"], "tasarim-canli-pivot-analitik"),

  dev("sandbox-calisma-ortami", "Yalıtılmış kod sandbox, sanal dosya ve terminal çalışma ortamı", "Kodlama ajanları, online IDE'ler, eğitim laboratuvarları ve QA ekipleri", `
MODÜLLER: Yalıtılmış konteyner/sandbox oturum yöneticisi (başlat, duraklat, sıfırla, snapshot al), CPU/bellek/ağ güvenlik kotaları, Sanal dosya ağacı ve kod düzenleyici, Etkileşimli komut/çıktı terminali ve port önizleme.
VERİ: sandbox{id,imaj,durum(calisiyor|duraklatildi|sifirlandi),cpuYuzde,bellekMb,agIzni(kapali|izinliListe)}, dosya{yol,icerik,boyut}, komutKaydi{komut,cikti,cikisKodu,sureMs}, snapshot{id,etiket,zaman}.
EKRANLAR: Üstte sandbox sağlık/kota şeridi ve yaşam döngüsü düğmeleri, solda sanal dosya gezgini, ortada sekme tabanlı dosya görüntüleyici, altta canlı komut çalıştırma ve çıktı konsolu.
KURALLAR: Her sandbox varsayılan olarak en düşük ağ ve dosya yetkisiyle açılır; zaman aşımı veya bellek üst sınırı aşıldığında süreç güvenle sonlandırılır; snapshot ile ortam tek tıkla önceki temiz duruma döner.`, ["sandbox|ortam|konteyner", "dosya|ağaç|agac", "terminal|komut|konsol", "kota|bellek|snapshot"], "tasarim-yerel-masaustu-kabuk"),

  dev("harita-voxel-dunya", "Coğrafi haritadan 3B voxel ve blok dünyası üretici", "Oyun tasarımcıları, şehir planlama atölyeleri, eğitim ve simülasyon projeleri", `
MODÜLLER: Coğrafi bölge (bounding-box koordinat) seçici, Yol/bina/su/yeşil alan ve arazi yükseltisi katman ayrıştırıcı, 60fps izometrik 3B voxel/blok dünya tuvali, Dünya ölçeği + bina içi üretimi + mevsim/ışık ayarları ve dışa aktarma özeti.
VERİ: bolge{ad,minLat,minLng,maxLat,maxLng,alanKm2}, ayar{olcek,binaIci,tema(gunduz|kis|gece),hedefMotor(java|bedrock|luanti|voxelJson)}, hucre{x,z,yukseklik,biyom(bina|yol|su|park|tepe)}.
EKRANLAR: Hazır şehir/bölge şablonları + koordinat kutusu seçici, canlı döndürülebilir 3B voxel şehir önizleme tuvali (<canvas>), katman/blok istatistik kartları ve üretim/dışa aktarma reçetesi.
KURALLAR: Çok büyük koordinat seçiminde tahmini blok sayısı ve bellek uyarısı gösterilir; sekme gizlendiğinde 3B çizim döngüsü duraklatılır; arazi yükseltisi ile bina kat yükseklikleri ayırt edici renk paletiyle çizilir.`, ["harita|koordinat|bölge|bolge", "voxel|blok|dünya|dunya", "<canvas|3b|izometrik", "ölçek|olcek|yükseklik|yukseklik"], "tasarim-3b-sahne"),
];

// Tasarım becerileri (arayüz kalıpları)
export const DESIGN = [
  { id: "tasarim-kurumsal-panel", kind: "tasarim", cat: "tasarim", name: "Kurumsal yönetim paneli", who: "ERP, CRM, İK, muhasebe", checks: ["<nav|sidebar|menü", "<table|tablo", "ara|filtre"], body: `DÜZEN: solda daraltılabilir menü, üstte sayfa başlığı + birincil eylem düğmesi + arama. İçerik: özet kartları satırı, ardından filtre çubuğu ve tablo.
TABLO: sabit başlık, sıralanabilir sütunlar, satır üstüne gelince eylemler, toplu seçim, sayfalama, sağa hizalı sayılar, durum için renkli rozet.
FORM: iki sütunlu ızgara, zorunlu alan işareti, satır içi doğrulama mesajı, kaydet/vazgeç sabit alt çubukta.
STİL: nötr gri zemin, tek vurgu rengi, 8px boşluk ızgarası, 14px gövde yazısı, yoğun ama nefes alan tablolar, koyu tema desteği.` },
  { id: "tasarim-kamu-portali", kind: "tasarim", cat: "tasarim", name: "Kamu portalı", who: "Belediye, kamu kurumu, vatandaş hizmeti", checks: ["<label", "aria-|alt=", "<h1"], body: `DÜZEN: sade üst bant (kurum adı/logo), büyük başlık, adım adım ilerleyen formlar (1/3, 2/3), her adımda açıklama.
ERİŞİLEBİLİRLİK zorunlu: WCAG AA kontrast, en az 16px yazı, tüm alanlarda label, klavyeyle tam kullanım, odak halkası, hata mesajı alanın altında ve açık dille.
DİL: resmî ama anlaşılır Türkçe; kısaltma yok; işlem sonunda takip numarası büyük ve kopyalanabilir.
STİL: beyaz zemin, lacivert/kırmızı ölçülü vurgu, süs yok, yazdırılabilir sonuç sayfası.` },
  { id: "tasarim-b2b-katalog", kind: "tasarim", cat: "tasarim", name: "B2B katalog ve sipariş", who: "Bayi portalı, e-ticaret", checks: ["sepet", "ara|filtre", "adet|miktar"], body: `DÜZEN: üstte arama + kategori menüsü + sepet özeti; liste/ızgara görünüm değiştirici; solda filtreler.
ÜRÜN SATIRI: kod, ad, stok rozeti, birim fiyat (bayiye özel), adet girişi (+/-), hızlı "sepete ekle".
SEPET: yan çekmece, kalem bazında iskonto ve KDV dökümü, minimum tutar ilerleme çubuğu.
STİL: bilgi yoğun ama okunur, fiyatlar kalın ve sağa hizalı, mobilde tek sütun kartlar.` },
  { id: "tasarim-pos-dokunmatik", kind: "tasarim", cat: "tasarim", name: "Dokunmatik POS", who: "Restoran, kafe, perakende kasası", checks: ["button", "toplam"], body: `DÜZEN: yatay tablet için iki panel: solda kategori ve ürün ızgarası, sağda adisyon ve toplam.
DOKUNMA: en az 56px düğmeler, büyük yazı, tek dokunuşla ekle, uzun basınca not/opsiyon; onay gerektiren işlemlerde net iletişim kutusu.
RENK: masa ve sipariş durumları için tutarlı renkler (boş yeşil, dolu turuncu, hesap istendi kırmızı); koyu zemin göz yormaz.` },
  { id: "tasarim-mobil-saha", kind: "tasarim", cat: "tasarim", name: "Mobil saha uygulaması", who: "Teknisyen, satış temsilcisi, saha ekibi", checks: ["viewport", "button"], body: `DÜZEN: alt sekme çubuğu (Bugün, İşler, Harita, Profil), kart listesi, tek elle erişilen büyük birincil düğme.
ÇEVRİMDIŞI: veriler cihazda saklanır, bağlantı yokken üst bantta "çevrimdışı" yazar, bağlanınca senkron bekleyenler sayılır.
FORM: adım adım, kamera ve imza alanı, otomatik kayıt.
STİL: güneş altında okunur yüksek kontrast, 18px gövde yazısı.` },
  { id: "tasarim-mobil-musteri", kind: "tasarim", cat: "tasarim", name: "Mobil müşteri akışı", who: "Randevu, rezervasyon, sipariş sayfaları", checks: ["viewport", "button"], body: `DÜZEN: tek sütun, üstte işletme kimliği, adım göstergesi, her ekranda tek karar.
SEÇİM: büyük kart seçenekler, saat seçiminde çip ızgarası, dolu saatler soluk ve seçilemez.
GÜVEN: fiyat ve süre her adımda görünür, onay ekranında özet ve "takvime ekle" / WhatsApp ile paylaş.` },
  { id: "tasarim-awwwards-estetik", kind: "tasarim", cat: "tasarim", name: "Awwwards ödüllü editoryal estetik (Anti-AI-Slop)", who: "Ödüllü marka siteleri, portföyler, yeni nesil ürün lansmanları", checks: ["clamp(", "--", "@media"], body: `ANTİ-SLOP KURALI: Sıradan mor-pembe gradyanları, kart içinde iç içe üç kartı ve tekdüze 3 eşit kutulu şablon dizilimini kullanma.
TİPOGRAFİ VE RİTİM: Başlıklarda karakterli kontrast (serif + grotesk veya keskin geometrik) ve clamp(2.4rem, 6vw, 5.4rem) ölçeği kur; satır genişliğini 65ch ile sınırla ve cömert negatif alan bırak.
RENK VE YÜZEY: 60-30-10 oranında özgün HSL paleti (örn. obsidyen + terakota + fildişi veya arşiv kağıdı + kobalt + vermilyon) ve 1px ince saç çizgisi ayırıcılar kullan.
JÜRİ TAMLIĞI: Üst gezinme, vaka/içerik derinliği, etkileşimli hesaplayıcı veya filtre, SEO açıklaması ve zengin altbilgi eksiksiz olsun.` },
  { id: "tasarim-kinetik-hareket", kind: "tasarim", cat: "tasarim", name: "Kinetik UI, scroll ve mikro-hareket koreografisi", who: "Hareketli ürün tanıtımları, interaktif hikayeleştirme siteleri", checks: ["@keyframes|transition", "intersectionobserver|requestanimationframe|pointermove", "prefers-reduced-motion"], body: `KOREOGRAFİ: Sayfa açılışında kademeli (staggered) başlık ve metrik belirmesi, kaydırmaya bağlı (IntersectionObserver / scroll ilerleme çubuğu) sahne geçişleri ve akıcı akan şerit (marquee) kur.
MİKRO-ETKİLEŞİM: Fare/dokunma konumuna duyarlı spot ışıklı (radial-gradient) kartlar, manyetik hisli birincil CTA düğmeleri ve sekme geçişlerinde yumuşak durum animasyonu uygula.
PERFORMANS VE ERİŞİLEBİLİRLİK: Yalnız transform ve opacity animasyonu kullan; @media (prefers-reduced-motion: reduce) altında tüm hareketleri anında ve sarsıntısız tamamla.` },
  { id: "tasarim-3b-sahne", kind: "tasarim", cat: "tasarim", name: "3B sahne, mekanizma ve mimari tuval (WebGL / Canvas)", who: "3B ürün vitrinleri, mimari planlar, mühendislik ve mekanizma sunumları", checks: ["<canvas", "requestanimationframe", "pointer|touch|mouse"], body: `3B SAHNE: Kahraman bölümünde veya ürün inceleme alanında tam duyarlı HTML5 <canvas> / prosedürel 3B perspektif sahnesi kur; cihaz piksel oranına (devicePixelRatio) göre net çiz.
ETKİLEŞİM: Fare sürükleme ve dokunmatik hareketle 3B modeli veya mimari kat planını döndür (orbit/parallax); Tel Kafes (Blueprint) / Katı Yüzey / Patlatılmış Görünüm (Exploded) mod düğmeleri ekle.
DAYANIKLILIK: Sekme gizlendiğinde (document.hidden) çizim döngüsünü duraklat, FPS düşürmeyen hafif geometri kullan ve tuval yanında teknik ölçü/katman etiketleri göster.` },
  { id: "tasarim-canli-pivot-analitik", kind: "tasarim", cat: "tasarim", name: "Perspective canlı veri ızgarası, pivot tablo ve çoklu grafik", who: "Finansal izleme, canlı telemetri, BI raporlama ve büyük veri panoları", checks: ["pivot|grupla", "<table|grid", "csv|json|akış|akis"], body: `CANLI VERİ IZGARASI: Üstte canlı akış kontrolü (Duraklat/Akıt), Grupla (Row/Column Pivot), Özetleme (Toplam, Ortalama, Adet) ve Görünüm seçici (Tablo, Isı Haritası, Çubuk/Çizgi Grafik) bulunan yüksek yoğunluklu analitik çalışma yüzeyi kur.
TABLO VE ISI HARİTASI: Rakamlarda tabular-nums hizalaması, pozitif/negatif değişimlerde koşullu hücre barı veya renk tonu, anlık çoklu kolon sıralama ve CSV/JSON dışa aktarma sağla.
PERFORMANS: Artımlı veri güncellemelerinde tüm DOM'u sıfırlamak yerine görünür dilimi verimli güncelle; boş filtre durumunda tek tıkla sıfırlama sun.` },
  { id: "tasarim-yerel-masaustu-kabuk", kind: "tasarim", cat: "tasarim", name: "Ultra-hafif masaüstü ve mobil yerel uygulama kabuğu", who: "Üretkenlik araçları, geliştirici konsolları, yerel hisli masaüstü/mobil uygulamalar", checks: ["⌘k|ctrl+k|komut", "sidebar|panel", "durum|status"], body: `YEREL KABUK DÜZENİ: Sabit yükseklikli uygulama çerçevesi içinde dar kenar şeridi, bölünmüş çalışma panelleri (liste + detay/editör), üstte hızlı eylem çubuğu ve altta 26px canlı durum şeridi (bağlantı, seçili öğe, kısayol ipucu) kur.
HIZ VE KOMUT PALETİ: Ctrl/⌘+K veya arama düğmesiyle açılan klavye odaklı komut paleti, sanal/dilimli hızlı liste görünümü ve sıfır gecikmeli sekme geçişi uygula.
MOBİL UYUM: Dar ekranda bölünmüş panelleri kayıpsız tek aktif sahneye ve alt sekme çubuğuna dönüştür; tüm düğmelerde klavye odağı ve ekran okuyucu etiketi bulundur.` },
  { id: "tasarim-uzamsal-beyin-sahnesi", kind: "tasarim", cat: "tasarim", name: "3B uzamsal yapay zekâ çekirdeği ve yüzen pencereler", who: "Canlı ajan komuta merkezleri, çok pencereli 3B üretkenlik ve sesli asistan sahneleri", checks: ["<canvas", "perspective|translate3d", "pointer|touch|prefers-reduced-motion"], body: `MERKEZ ÇEKİRDEK VE SİNİR AĞI: Ekranın merkezinde ses ve işlem durumuna tepki veren 3B prosedürel çekirdek (<canvas>) ve merkezden aktif pencerelere uzanan canlı ışık akışlı bağlantı eğrileri çiz; document.hidden olduğunda döngüyü duraklat.
YÜZEN 3B PENCERELER: Her iş türü (Tasarım, Beceriler, MCP/Bağlantılar, İnşa Akışı, Canlı Önizleme) merkezden doğup köşelere yayılan, CSS 3D (perspective + translate3d) derinlikli ve sürüklenebilir pencere olarak açılsın; parmak/fareyle serbest sıralama, sabitleme, kapatma ve büyütme sun.
YAŞAM DÖNGÜSÜ VE ERİŞİLEBİLİRLİK: Çalışan pencereler hafif kenar ışıltısıyla ekranda kalsın, işi bitenler sabitli değilse merkeze geri çekilsin; dar telefonda yatay taşma olmasın ve prefers-reduced-motion tercihine uy.` },
];

// Kalite becerileri: her uygulamada "tertemiz" çıktı için yazılım mühendisliği kuralları
const guideFile = readFileSync(new URL("./builtin-skills/antigravity-calisma/SKILL.md", import.meta.url), "utf8");
const guideMeta = frontmatter(guideFile);
export const CHAT_GUIDE_ID = guideMeta.name;
const flowFile = readFileSync(new URL("./builtin-skills/antigravity-akis/SKILL.md", import.meta.url), "utf8");
const flowMeta = frontmatter(flowFile);
export const ANTIGRAVITY_FLOW_ID = flowMeta.name;
export const ANTIGRAVITY_FLOW_BODY = flowFile.replace(/^---[\s\S]*?\r?\n---\r?\n/, "").trim();

export const QUALITY = [
  { id: CHAT_GUIDE_ID, kind: "kalite", cat: "kalite", name: "Antigravity çalışma disiplini",
    who: guideMeta.description, body: guideFile.replace(/^---[\s\S]*?\r?\n---\r?\n/, "").trim(),
    test: "Klavyeyle kullanılabilen bir kayıt formu yap. Geçersiz girişte hatayı alanın yanında göster.", checks: ["label", "required|geçersiz|hata"] },
  { id: ANTIGRAVITY_FLOW_ID, kind: "kalite", cat: "kalite", name: "Antigravity akış ve akıl yürütme",
    who: flowMeta.description, body: ANTIGRAVITY_FLOW_BODY,
    test: "Çok adımlı bir görev takip uygulaması yap; her aşamanın durumunu ve kontrol sonucunu net göster.", checks: ["durum|aşama|asama", "kontrol|doğrula|dogrula"] },
  { id: "kalite-temiz-mimari", kind: "kalite", cat: "kalite", name: "Temiz mimari", who: "Tüm uygulamalar", checks: ["localstorage", "function"], body: `KOD DÜZENİ: tek bir durum nesnesi (state) + saf render fonksiyonları + olay işleyicileri; veri erişimi tek bir depo katmanından (load/save) geçer.
İSİMLENDİRME: anlamlı Türkçe/İngilizce tutarlı adlar, sihirli sayı yok, sabitler üstte.
VERİ: localStorage'a sürüm anahtarıyla yaz (app:v1), okumada bozuk veriye karşı try/catch ve varsayılan; tarihleri ISO, tutarları kuruş tamsayı sakla.
DURUMLAR: her listede boş, yükleniyor ve hata durumu; geri al (son silme) seçeneği.
KÜÇÜK FONKSİYONLAR: her fonksiyon tek iş; tekrar eden HTML parçaları bileşen fonksiyonu.` },
  { id: "kalite-tr-dogrulama", kind: "kalite", cat: "kalite", name: "Türkiye veri doğrulama", who: "Kimlik, vergi, banka verisi tutan uygulamalar", checks: ["tckn|vkn|iban"], body: `TCKN: 11 hane, ilk hane 0 değil, 10. ve 11. hane algoritmasıyla doğrula. VKN: 10 hane ve GİB algoritması. IBAN: TR + 24 hane, mod-97 kontrolü. Telefon: 05xx xxx xx xx. Plaka: 2 hane il kodu (01-81) + harf + rakam. Tutar: tr-TR biçimi, ₺ işareti. Tarih: GG.AA.YYYY gösterim, ISO saklama. Hata mesajı alanın altında, neyin yanlış olduğunu söylesin.` },
  { id: "kalite-rol-yetki", kind: "kalite", cat: "kalite", name: "Rol ve yetki", who: "Çok kullanıcılı kurumsal uygulamalar", checks: ["rol|yetki|admin|yönetici"], body: `Roller: Yönetici, Yetkili, Personel, Salt okunur (örnek kullanıcılarla). Her eylem bir yetki anahtarına bağlı (ör. fatura.sil); yetkisiz düğme gizlenir ve işlev de reddeder. Üstte "rol değiştir" demo seçicisi. Onay gerektiren işlemler kimin onayladığını kaydeder.` },
  { id: "kalite-denetim-izi", kind: "kalite", cat: "kalite", name: "Denetim izi (audit log)", who: "Muhasebe, kamu, sağlık", checks: ["kayıt|log|geçmiş|gecmis"], body: `Her ekleme/değiştirme/silme işlemi {kim, ne zaman, hangi kayıt, eski değer, yeni değer} olarak değiştirilemez bir günlüğe yazılır; kayıt detayında "Geçmiş" sekmesi; silme yerine arşivleme (yumuşak silme).` },
  { id: "kalite-test-senaryo", kind: "kalite", cat: "kalite", name: "Kendi kendini sınayan uygulama", who: "Kritik hesap yapan uygulamalar", checks: ["test|kontrol"], body: `Hesap yapan saf fonksiyonları (KDV, toplam, izin günü, stok) ayrı tut ve sayfa açılışında küçük bir self-test çalıştır: bilinen girdilerle beklenen çıktıyı karşılaştır, hata varsa konsola ve geliştirici bandına yaz. Formlarda sınır değerleri (0, negatif, çok büyük) reddet.` },
  { id: "kalite-claude-ajan-disiplini", kind: "kalite", cat: "kalite", name: "Claude Code ajan doğrulama disiplini", who: "Çok adımlı ajan ve kod üretimleri", checks: ["plan|adım|adim", "kontrol|doğrula|dogrula"], body: `KEŞİF VE PLAN: Değişiklikten önce mevcut yapıyı ve bağımlılıkları incele; işi küçük, geri alınabilir adımlara böl ve her adıma net kabul ölçütü yaz.
YAMA: İlgisiz kodu ve yorumları bozma; yalnızca kapsam dahilindeki davranışı güncelle.
DOĞRULAMA: Üretilen kodu veya akışı örnek veri ve hata senaryolarıyla kontrol et; doğrulanmamış testi tamamlandı gösterme.` },
  { id: "kalite-gemini-coklu-ortam", kind: "kalite", cat: "kalite", name: "Gemini çoklu ortam ve şema doğrulama kalitesi", who: "Görsel, doküman ve yapılandırılmış veri akışları", checks: ["şema|sema|json|veri", "boş|hata"], body: `ÇOKLU ORTAM: Görsel, eskiz veya belge girdilerinde başlık, aksiyon, tablo ve medya oranlarını net hiyerarşiyle eşle; her görsele açıklayıcı alt metin ver.
ŞEMA: Yapılandırılmış JSON/CSV çıkarımlarında alan türlerini, boş/null korumalarını ve tarih/tutar biçimlerini doğrula; belirsiz veriyi uydurmadan uyar.
DAYANIKLILIK: Boş sonuç, yükleniyor ve ayrıştırma hatası ekranlarını görünür ve yeniden denenebilir yap.` },
  { id: "kalite-design-md", kind: "kalite", cat: "kalite", name: "DESIGN.md tasarım dili ve stil sürekliliği", who: "Marka kimliği ve tasarım sistemi tutarlılığı gerektiren tüm projeler", checks: [":root", "--", "font-family"], body: `TASARIM SÖZLEŞMESİ (DESIGN.md): :root altında renk basamaklarını (--bg, --surface, --ink, --muted, --accent), tipografi çiftini (--font-display, --font-sans), köşe yarıçapını ve hareket eğrisini (--ease-out) tek merkezde tanımla.
STİL SÜREKLİLİĞİ (TASTE): Mevcut bir projeye yeni bölüm veya özellik eklerken var olan paleti, düğme anatomisini ve boşluk ritmini oku; sonradan yamalanmış gibi duran yabancı stil ekleme.
ÖNCESİ/SONRASI CİLALAMA: Seçili bölüm düzenlemelerinde yalnızca hedef bölümün hiyerarşisini, kontrastını ve mikro-etkileşimini yükselterek sayfanın geri kalanını koru.` },
  { id: "kalite-pstack-poteto", kind: "kalite", cat: "kalite", name: "pstack Poteto-Mode akış yönlendirme, Statechart ve değişmez doğrulama", who: "Karmaşık durum makineleri, hata düzeltmeleri, çok adımlı iş akışları", checks: ["state|durum", "function|doğrula|dogrula"], body: `POTETO-MODE AKIŞ DİSİPLİNİ: Görevi kodlamadan önce sınıfını belirle: yeni mimariyse açık durum makinesi (Statechart: geçerli durumlar + izinli geçişler) kur; hataysa semptomu yamamak yerine kök nedeni (How & Why) bul; düzenlemeyse etki yarıçapını (Blast Radius) izole et.
YALINLIK (DESLOP / SUBTRACT): Gereksiz soyutlama, süslü dolgu metni ve ölü kod ekleme; her işlem idempotent (çift tıklamaya ve yenilemeye dayanıklı) çalışsın.
DEĞİŞMEZ DOĞRULAMA (PROVE IT WORKS): En riskli iş kuralını (örn. bakiye eksiye düşemez, mühürlü belge değiştirilemez, çakışan randevu yazılamaz) kod içinde açık değişmez kontrolüyle koru.` },
  { id: "kalite-yetkili-guvenlik-denetimi", kind: "kalite", cat: "kalite", name: "Yetkili güvenlik denetimi, OWASP risk matrisi ve iyileştirme raporu", who: "Güvenlik panoları, uyumluluk denetimi ve savunma odaklı kurumsal uygulamalar", checks: ["yetki|izin|kapsam", "kritik|yüksek|orta|risk", "rapor|önlem|onlem"], body: `ETİK VE YETKİLİ KAPSAM: Güvenlik ve sızma testi yönetimi ekranlarında hedef varlığın yazılı yetki/sahiplik onayı zorunludur; uygulama gerçek saldırı yükü üretmez, yalnız yetkili güvenlik değerlendirmesi, bulgu takibi ve savunma doğrulaması yapar.
RİSK MATRİSİ VE BİLGİ GRAFİĞİ: Bulguları OWASP kategorisi, önem derecesi (Kritik, Yüksek, Orta, Düşük), etkilenen bileşen ve kanıt zinciriyle ilişkilendir; XSS/enjeksiyon önlemi için tüm kullanıcı girdilerini güvenli kaçışla işle.
İYİLEŞTİRME (REMEDIATION): Her bulgunun yanında uygulanabilir düzeltme adımı, doğrulama durumu (Açık → Düzeltildi → Yeniden Doğrulandı) ve yönetici özeti raporu sun.` },
];

CATALOG.push(...SECTOR_SKILLS);
export const ALL_SKILLS = [...CATALOG, ...DESIGN, ...QUALITY];

// Beceri avcısının GitHub'da açık kaynak muadilleri arayacağı terimler
export const HUNT_TERMS = { crm: "crm", "on-muhasebe": "invoicing accounting", stok: "inventory management", "erp-uretim": "erp manufacturing", "b2b-bayi": "b2b ordering portal", "pos-adisyon": "restaurant pos", ik: "hrms leave management", randevu: "appointment booking", proje: "project management kanban", destek: "helpdesk ticketing", ebys: "document management workflow", "beyaz-masa": "civic issue reporting", "saha-servis": "field service management", filo: "fleet management", okul: "school management system", "satin-alma": "procurement purchase requisition", klinik: "clinic management", "e-ticaret": "ecommerce admin", "kurumsal-ai-merkezi": "ai agent workflow dashboard", "github-surum-merkezi": "github pull request release dashboard", "odullu-ajans-vitrin": "creative agency portfolio threejs gsap", "eimza-sozlesme": "electronic signature pdf audit trail", "coklu-ajan-orkestrasyon": "multi agent orchestration workflow sop", "backend-konsol": "backend as a service console auth realtime", "veri-hatti-lakehouse": "cdc data pipeline iceberg parquet etl", "sandbox-calisma-ortami": "code sandbox container terminal file explorer", "harita-voxel-dunya": "openstreetmap terrain voxel world generator", ...SECTOR_HUNT};
