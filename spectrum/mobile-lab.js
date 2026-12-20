// Keşfet • original project starters. Reference brands are not shipped.
(function (w) {
const catalog = [
[1,"Gün İzi","Kişisel","Planlama ve notlar","Doğal dille tarih girişi, tekrarlı görevler, öncelikler","Sesli talepten tarihli görev çıkar"],
[2,"Odak Saati","Kişisel","Planlama ve notlar","Görev listesi, Pomodoro sayacı, alışkanlık takibi","İş listesine odak süresi ekle"],
[3,"Bugün Üç","Kişisel","Planlama ve notlar","Günüm listesi, alt adımlar, ortak listeler","Sabah üç öncelik öner"],
[4,"Ortak Plan","Kişisel","Planlama ve notlar","Görevler, takvim görünümü, paylaşılan listeler","Aile görevlerini kişilere dağıt"],
[5,"Vakit","Kişisel","Planlama ve notlar","Etkinlikler, davetler, çoklu takvim","Çakışan randevulara boş saat öner"],
[6,"Aile Ajandası","Kişisel","Planlama ve notlar","Ortak takvim, etkinlik yorumları, renk kodları","Aile programındaki değişiklikleri özetle"],
[7,"Cep Notu","Kişisel","Planlama ve notlar","Renkli notlar, kontrol listeleri, etiketler","Sesli notu alışveriş listesine çevir"],
[8,"Belge Rafı","Kişisel","Planlama ve notlar","Defterler, belge tarama, içerik arama","Taranan evrakı konusuna göre dosyala"],
[9,"Bir An","Kişisel","Planlama ve notlar","Fotoğraflı günlük, konum, geçmiş anılar","Bir yıl önceki kaydı göster"],
[10,"Yol Günlüğü","Kişisel","Planlama ve notlar","Çoklu ortam günlüğü, ruh hâli, takvim","Haftanın günlüklerinden özet çıkar"],
[11,"Payım","Kişisel","Kişisel bütçe","Kategori bütçeleri, hedefler, harcama kaydı","Kalan bütçeyi kategorilere ayır"],
[12,"Bütçe Atlası","Kişisel","Kişisel bütçe","Hesaplar, bütçe limitleri, gider grafikleri","Limite yaklaşan gideri işaretle"],
[13,"Ortak Kasa","Kişisel","Kişisel bütçe","Ortak cüzdanlar, gider kategorileri, bütçe","Ev giderlerini aylık karşılaştır"],
[14,"Çift Kayıt","Kişisel","Kişisel bütçe","Çift taraflı kayıt, hesap transferi, istatistik","Hesaplar arası transferi giderden ayır"],
[15,"Bölüş","Kişisel","Kişisel bütçe","Grup giderleri, eşit olmayan paylaşım, borç takibi","Gezi sonunda net borçları hesapla"],
[16,"Gezi Payı","Kişisel","Kişisel bütçe","Ortak masraflar, katılımcılar, hesap kapatma","Kim kime ne ödeyecek göster"],
[17,"Döviz Defteri","Kişisel","Kişisel bütçe","Çoklu para birimi, etiketler, bütçeler","Seyahat masraflarını TL olarak özetle"],
[18,"Hızlı Gider","Kişisel","Kişisel bütçe","Hızlı gider girişi, kategori grafiği, hesaplar","Tek cümleden tutar ve kategori çıkar"],
[19,"Zarflar","Kişisel","Kişisel bütçe","Zarf bütçesi, ortak hesap takibi, raporlar","Ay başında zarflara pay öner"],
[20,"Ay Sonu","Kişisel","Kişisel bütçe","Cüzdanlar, tekrarlı ödemeler, bütçe uyarıları","Yaklaşan faturaları sırala"],
[21,"Parkur","Kişisel","Spor ve iyi yaşam","GPS aktivitesi, segmentler, kulüpler","Aynı rotadaki süreleri karşılaştır"],
[22,"Koşu Eşi","Kişisel","Spor ve iyi yaşam","Rehberli koşular, antrenman planı, mesafe","Haftalık koşu planını takvime ekle"],
[23,"Adım Adım","Kişisel","Spor ve iyi yaşam","GPS rota kaydı, hız, aktivite hedefi","Aylık mesafe hedefini izle"],
[24,"Gün Ritmi","Kişisel","Spor ve iyi yaşam","Adımlar, uyku ve aktivite geçmişi","İzinli cihaz verisini haftalık özetle"],
[25,"Öğünler","Kişisel","Spor ve iyi yaşam","Besin günlüğü, makro takibi, tarifler","Sık kaydedilen öğünleri şablonlaştır"],
[26,"Tabak","Kişisel","Spor ve iyi yaşam","Kalori günlüğü, tarifler, besin değerleri","Seçilen tariflerden market listesi çıkar"],
[27,"Bir Yudum","Kişisel","Spor ve iyi yaşam","İçecek kaydı, hedef göstergesi, hatırlatmalar","Kullanıcının seçtiği saatlerde su hatırlat"],
[28,"Ara Ver","Kişisel","Spor ve iyi yaşam","Rehberli meditasyon, nefes, uyku içerikleri","Toplantılar arasına kısa mola öner"],
[29,"Dingin","Kişisel","Spor ve iyi yaşam","Uyku hikâyeleri, doğa sesleri, meditasyon","Akşam için ses listesi hazırla"],
[30,"Gece Notu","Kişisel","Spor ve iyi yaşam","Uyku günlüğü, akıllı alarm, eğilimler","Yatma saatlerindeki değişimi göster"],
[31,"Dil Serisi","Kişisel","Eğitim ve okuma","Kısa dersler, seri takibi, dinleme alıştırmaları","Günlük beş soruluk tekrar aç"],
[32,"İlk Cümle","Kişisel","Eğitim ve okuma","Diyalog dersleri, telaffuz, kelime tekrarı","Seyahat öncesi otel diyaloğu çalıştır"],
[33,"Konuşalım","Kişisel","Eğitim ve okuma","Çalışma planı, topluluk düzeltmeleri, dersler","Düzeltmelerden çalışma kartı üret"],
[34,"Kelime Bahçesi","Kişisel","Eğitim ve okuma","Ana dil konuşuru videoları, kelime, konuşma pratiği","Kullanılmayan kelimelerle diyalog kur"],
[35,"Kart Kutusu","Kişisel","Eğitim ve okuma","Bilgi kartları, testler, çalışma setleri","Ders notunu soru kartlarına dönüştür"],
[36,"Konu Haritası","Kişisel","Eğitim ve okuma","Video dersler, alıştırmalar, ilerleme","Eksik konuları tekrar sırasına koy"],
[37,"Ders Takvimi","Kişisel","Eğitim ve okuma","Kurslar, sınavlar, sertifika programları","Teslim tarihlerinden ders planı çıkar"],
[38,"Ustalık","Kişisel","Eğitim ve okuma","Video eğitimler, çevrimdışı dersler, notlar","Yarım kalan eğitimleri süreye göre sırala"],
[39,"Satır Arası","Kişisel","Eğitim ve okuma","E-kitap, vurgular, cihazlar arası okuma","İşaretlenen alıntılardan özet hazırla"],
[40,"Kitaplığım","Kişisel","Eğitim ve okuma","Kitap rafları, yorumlar, okuma hedefi","Okunacak kitapları hedefe göre sırala"],
[41,"Semt","Kişisel","Seyahat ve ulaşım","Yer arama, trafik, çevrimdışı haritalar","Ziyaret adreslerini haritada grupla"],
[42,"Yola Çık","Kişisel","Seyahat ve ulaşım","Sürücü bildirimleri, trafik, rota değişikliği","Randevu için çıkış saati öner"],
[43,"Son Durak","Kişisel","Seyahat ve ulaşım","Toplu taşıma rotaları, duraklar, iniş uyarısı","Son aktarmayı önceden hatırlat"],
[44,"Aktarma","Kişisel","Seyahat ve ulaşım","Ulaşım türü karşılaştırma, aktarmalar, süre","En az yürüyüşlü rotayı seç"],
[45,"Bilet Cebi","Kişisel","Seyahat ve ulaşım","Rezervasyonlardan gezi planı, uçuş ve otel bilgileri","Onay e-postalarını tek seyahat planında topla"],
[46,"Gezgin","Kişisel","Seyahat ve ulaşım","Ortak gezi planı, harita, bütçe","Gezilecek yerleri günlük rotaya böl"],
[47,"Uçuş Pusulası","Kişisel","Seyahat ve ulaşım","Uçuş karşılaştırma, fiyat uyarısı, esnek tarihler","Alternatif seyahat günlerini karşılaştır"],
[48,"Oda Planı","Kişisel","Seyahat ve ulaşım","Konaklama arama, filtreler, rezervasyon yönetimi","İptal süresi dolmadan hatırlat"],
[49,"Konak","Kişisel","Seyahat ve ulaşım","Konaklama listeleri, favoriler, ev sahibi mesajları","Giriş talimatlarını tek kartta göster"],
[50,"Çeviri Kartı","Kişisel","Seyahat ve ulaşım","Kamera çevirisi, konuşma, çevrimdışı diller","Menü fotoğrafını Türkçeye çevir"],
[51,"Sepette","Kişisel","Ev ve aile","Görsel alışveriş listesi, ortak düzenleme, tarifler","Evde eksilenleri ortak listeye ekle"],
[52,"Mutfağım","Kişisel","Ev ve aile","Market listeleri, tarif toplama, öğün planı","Tariflerdeki aynı malzemeleri birleştir"],
[53,"Ölçü","Kişisel","Ev ve aile","Tarif kaydı, porsiyon ayarı, market listesi","Kişi sayısına göre miktarı değiştir"],
[54,"Ne Pişirsem","Kişisel","Ev ve aile","Topluluk tarifleri, malzeme arama, kayıt","Dolaptaki malzemelerden tarif öner"],
[55,"Ev Sahnesi","Kişisel","Ev ve aile","Bağlı cihazlar, sahneler, rutinler","Evden çıkış rutini hazırla"],
[56,"Odalar","Kişisel","Ev ve aile","Ev cihazları, odalar, otomasyonlar","Oda bazında cihaz durumunu göster"],
[57,"Vardım","Kişisel","Ev ve aile","İzinli konum paylaşımı, aile grubu, yer uyarısı","Onaylı varış bildirimlerini grupla"],
[58,"Ev Sırası","Kişisel","Ev ve aile","Aile takvimi, görevler, alışveriş listesi","Haftalık ev işlerini sırayla dağıt"],
[59,"Aile Panosu","Kişisel","Ev ve aile","Renk kodlu aile ajandası, listeler, tarifler","Yarın kimin nerede olacağını özetle"],
[60,"Filiz","Kişisel","Ev ve aile","Bitki tanıma, bakım günlüğü, sulama hatırlatıcısı","Her bitki için bakım takvimi aç"],
[61,"Ses Odası","Kişisel","Medya ve tasarım","Müzik, podcast, ortak çalma listeleri","Odak süresine uygun liste oluştur"],
[62,"Bu Parça","Kişisel","Medya ve tasarım","Şarkı tanıma, geçmiş, şarkı sözleri","Tanımlanan parçaları etkinliğe göre arşivle"],
[63,"Dalga","Kişisel","Medya ve tasarım","Ses paylaşımı, zaman damgalı yorumlar, listeler","Ses kaydına gelen yorumları sırala"],
[64,"Dinleme Sırası","Kişisel","Medya ve tasarım","Podcast kuyruğu, filtreler, oynatma hızı","Yol süresine uygun bölüm seç"],
[65,"Sesli Raf","Kişisel","Medya ve tasarım","Sesli kitaplar, yer imleri, uyku sayacı","İşaretli bölümler için not aç"],
[66,"Film Kulübü","Kişisel","Medya ve tasarım","Film günlüğü, puanlar, izleme listesi","Arkadaşların ortak izleme listesini çıkar"],
[67,"İlham Duvarı","Kişisel","Medya ve tasarım","Görsel arama, panolar, kaydetme","Ürün tasarım referanslarını stile göre grupla"],
[68,"Afiş Atölyesi","Kişisel","Medya ve tasarım","Şablonlar, sosyal medya tasarımı, video","Tek kampanyadan farklı boyutlar planla"],
[69,"Kadraj","Kişisel","Medya ve tasarım","Fotoğraf düzenleme, kolaj, arka plan silme","Ürün görseli için düzenleme adımları öner"],
[70,"Kısa Kurgu","Kişisel","Medya ve tasarım","Video kesme, otomatik altyazı, efektler","Tanıtım videosu için altyazı taslağı çıkar"],
[71,"Yanıt Bekliyor","İş","İletişim","E-posta arama, etiketler, erteleme","Yanıt bekleyen müşteri yazışmalarını sırala"],
[72,"Görüşme","İş","İletişim","E-posta, takvim, odaklanmış gelen kutusu","E-postadan toplantı taslağı aç"],
[73,"Kanal","İş","İletişim","Kanallar, mesaj dizileri, dosya paylaşımı","Konuşmadaki kararları görev listesine dönüştür"],
[74,"Ekip Odası","İş","İletişim","Ekip sohbeti, toplantı, dosyalar","Toplantı sonrası sorumlu ve tarih çıkar"],
[75,"Oturum","İş","İletişim","Video toplantı, ekran paylaşımı, sohbet","Toplantı notundan takip gündemi hazırla"],
[76,"Buluş","İş","İletişim","Görüntülü görüşme, altyazı, ekran paylaşımı","Randevuya görüşme bağlantısı ekle"],
[77,"Müşteri Hattı","İş","İletişim","Ürün kataloğu, hızlı yanıtlar, müşteri etiketleri","Ürün sorusuna stok bilgili yanıt taslağı hazırla"],
[78,"Duyurular","İş","İletişim","Kanallar, gruplar, botlar","Seçili kanaldaki duyuruları özetle"],
[79,"Topluluk","İş","İletişim","Sunucular, roller, ses kanalları","Topluluk sorularını konulara ayır"],
[80,"Özel Not","İş","İletişim","Şifreli mesajlar, grup görüşmeleri, kaybolan mesajlar","Kullanıcının seçip paylaştığı metni özetle"],
[81,"İş Panosu","İş","Proje yönetimi","Kanban panoları, kartlar, kontrol listeleri","Geciken kartlar için takip listesi hazırla"],
[82,"Sorumlu","İş","Proje yönetimi","Projeler, sorumlular, son tarihler","Sahipsiz işleri yöneticinin önüne getir"],
[83,"İş Akışı","İş","Proje yönetimi","Görevler, dokümanlar, özel alanlar","Proje özetini görev durumundan üret"],
[84,"Aşamalar","İş","Proje yönetimi","Panolar, durum sütunları, otomasyonlar","Durumu değişmeyen işleri göster"],
[85,"Bilgi Evi","İş","Proje yönetimi","Sayfalar, veritabanları, şablonlar","Şirket prosedürlerinden kaynaklı yanıt hazırla"],
[86,"Sprint","İş","Proje yönetimi","İş kayıtları, sprintler, durum geçişleri","Hata bildiriminden geliştirme kaydı taslağı aç"],
[87,"Proje Postası","İş","Proje yönetimi","Duyurular, yapılacaklar, proje takvimi","Müşteriye haftalık proje özeti yaz"],
[88,"İnceleme","İş","Proje yönetimi","Görevler, proje klasörleri, yorumlar","Bekleyen incelemeleri sorumluya göre grupla"],
[89,"İş Tablosu","İş","Proje yönetimi","Tablo tabanlı proje takibi, formlar, ekler","Form yanıtlarını iş planına dönüştür"],
[90,"Bağlı Tablolar","İş","Proje yönetimi","İlişkili tablolar, görünümler, ekler","Ürün ve tedarikçi kayıtlarını eşleştir"],
[91,"Dosya Evi","İş","Dosya ve ofis","Bulut dosyaları, arama, erişim izinleri","Müşteri klasöründe son teklifi bul"],
[92,"Arşiv","İş","Dosya ve ofis","Dosya eşitleme, paylaşım bağlantısı, tarama","Yeni belgeleri müşteri adına göre ayır"],
[93,"Saha Albümü","İş","Dosya ve ofis","Fotoğraf yedekleme, belge tarama, paylaşım","Saha fotoğraflarını ziyaretle eşleştir"],
[94,"Sözleşmeler","İş","Dosya ve ofis","Kurumsal dosya paylaşımı, önizleme, yorumlar","Sözleşme yorumlarından revizyon listesi çıkar"],
[95,"Ortak Metin","İş","Dosya ve ofis","Ortak yazım, yorum, çevrimdışı düzenleme","Görüşme notlarından tutanak oluştur"],
[96,"Veri Kontrol","İş","Dosya ve ofis","Tablolar, formüller, ortak düzenleme","Satış tablosunda eksik satırları işaretle"],
[97,"Teklif Yaz","İş","Dosya ve ofis","Belge yazımı, biçimlendirme, değişiklik takibi","Teklif şablonuna müşteri bilgilerini yerleştir"],
[98,"Dönem Farkı","İş","Dosya ve ofis","Hesap tabloları, grafikler, formüller","İki ayın ürün bazlı satış farkını göster"],
[99,"Form Masası","İş","Dosya ve ofis","PDF görüntüleme, açıklama, form doldurma","Belgedeki boş form alanlarını listele"],
[100,"Belge Göz","İş","Dosya ve ofis","Kenar algılama, metin tanıma, PDF tarama","İrsaliye fotoğrafından belge numarası çıkar"],
[101,"Fırsatlar","İş","Satış ve destek","Fırsatlar, müşteri kayıtları, satış faaliyetleri","Kapanış tarihi yaklaşan fırsatları getir"],
[102,"Müşteri Defteri","İş","Satış ve destek","Kişiler, anlaşmalar, etkinlik geçmişi","Son görüşmeden müşteriye özel takip metni yaz"],
[103,"Saha Ziyareti","İş","Satış ve destek","Satış adayları, ziyaret kaydı, etkinlikler","Saha ziyareti sonrası CRM notu hazırla"],
[104,"Teklif Hattı","İş","Satış ve destek","Satış aşamaları, aktiviteler, anlaşmalar","Teklifi yanıtsız kalan eczaneleri sırala"],
[105,"İlk Temas","İş","Satış ve destek","Satış adayları, aramalar, görevler","İlk temas bekleyen müşterileri göster"],
[106,"Destek Sırası","İş","Satış ve destek","Destek talepleri, atamalar, yanıtlar","Açık talepleri ürün grubuna göre ayır"],
[107,"Çözüm","İş","Satış ve destek","Destek kayıtları, öncelikler, hazır yanıtlar","Geciken destek kaydına yanıt öner"],
[108,"Devir Notu","İş","Satış ve destek","Müşteri sohbetleri, ekip ataması, iç notlar","Sohbeti devralacak çalışana özet hazırla"],
[109,"Yardım Masası","İş","Satış ve destek","Destek kuyruğu, durum, hazır yanıtlar","Tekrarlayan şikâyetlerden yardım yazısı çıkar"],
[110,"Satış Adımı","İş","Satış ve destek","Basit satış panosu, kişiler, takip görevleri","Yeni müşteri için üç adımlı takip planla"],
[111,"Sipariş Odası","İş","E-ticaret ve reklam","Siparişler, ürünler, mağaza istatistikleri","Bugünün bekleyen siparişlerini listele"],
[112,"Şube Kasası","İş","E-ticaret ve reklam","Mağaza içi sepet, satış, stok eşitleme","Şube kapanışında satış özeti hazırla"],
[113,"Kargo Çıkışı","İş","E-ticaret ve reklam","Ürün düzenleme, siparişler, satış verileri","Kargoya verilmeyen siparişleri sırala"],
[114,"Depo Nabzı","İş","E-ticaret ve reklam","Satış performansı, stok, ilan yönetimi","FBA stoklarının tahmini tükenme gününü hesapla"],
[115,"Atölye Siparişi","İş","E-ticaret ve reklam","İlanlar, mesajlar, sipariş yönetimi","Özel üretim taleplerini teslim tarihine göre sırala"],
[116,"İlan Masası","İş","E-ticaret ve reklam","İlan açma, teklifler, satış takibi","Ürün fotoğraflarından ilan taslağı hazırla"],
[117,"Satıcı Masası","İş","E-ticaret ve reklam","Siparişler, ürün soruları, satış takibi","Yanıtsız soruları ve geciken kargoları özetle"],
[118,"Sosyal Kutu","İş","E-ticaret ve reklam","Facebook ve Instagram içerikleri, mesajlar, istatistikler","İki kanaldaki ürün sorularını grupla"],
[119,"Reklam İzle","İş","E-ticaret ve reklam","Kampanyalar, bütçe takibi, performans uyarıları","Harcaması artıp dönüşümü düşen kampanyayı bul"],
[120,"Ziyaret Akışı","İş","E-ticaret ve reklam","Gerçek zamanlı trafik, edinme, raporlar","Trafik düşüşünü kanallara göre açıkla"],
[121,"Tahsilat","İş","Muhasebe ve ödeme","Fatura, gider kaydı, nakit akışı","Tahsil edilmemiş faturaları yaşlandır"],
[122,"Mutabakat","İş","Muhasebe ve ödeme","Banka mutabakatı, faturalar, işletme özeti","Eşleşmeyen banka hareketlerini göster"],
[123,"Fatura Defteri","İş","Muhasebe ve ödeme","Teklifler, faturalar, müşteri bakiyeleri","Onaylı tekliflerden fatura taslağı üret"],
[124,"Fiş Kutusu","İş","Muhasebe ve ödeme","Fiş tarama, masraf raporu, onay","Aynı fişin iki kez kaydını işaretle"],
[125,"Yol Masrafı","İş","Muhasebe ve ödeme","Kilometre takibi, fişler, harcama onayı","Seyahat masraflarını proje bazında topla"],
[126,"Teklif Takip","İş","Muhasebe ve ödeme","Teklif, fatura, ödeme durumu","Süresi geçen teklifleri yenileme listesine al"],
[127,"Gün Kasası","İş","Muhasebe ve ödeme","Satış noktası, ürün kataloğu, makbuzlar","Gün sonu satışlarını ürün grubuna ayır"],
[128,"Ödeme İsteği","İş","Muhasebe ve ödeme","Ödeme hareketleri, fatura gönderimi, bakiye","Bekleyen ödeme taleplerini listele"],
[129,"İade İzle","İş","Muhasebe ve ödeme","Ödemeler, iadeler, gelir grafikleri","Başarısız ödemeleri nedenlerine göre grupla"],
[130,"Cari Masa","İş","Muhasebe ve ödeme","E-fatura, cari hesaplar, gelir ve giderler","Vadesi gelen alacakları müşteri bazında sırala"],
[131,"Süre Ölç","İş","Ekip ve vardiya","Zaman sayacı, projeler, zaman raporları","Müşteri başına harcanan süreyi karşılaştır"],
[132,"Saat Defteri","İş","Ekip ve vardiya","Zaman çizelgesi, proje etiketleri, raporlar","Eksik zaman kayıtlarını hatırlat"],
[133,"Proje Bedeli","İş","Ekip ve vardiya","Süre, masraf, müşteri projeleri","Faturalanabilir saatleri haftalık topla"],
[134,"Ekip Listesi","İş","Ekip ve vardiya","Vardiya, saha iletişimi, dijital formlar","Şube açılış kontrol listesini dağıt"],
[135,"Nöbet","İş","Ekip ve vardiya","Vardiya planı, müsaitlik, vardiya değişimi","Çakışan vardiyalara alternatif öner"],
[136,"Mesai","İş","Ekip ve vardiya","Vardiya atama, mesai kaydı, izin","Eksik personelli saatleri belirle"],
[137,"İzin Takvimi","İş","Ekip ve vardiya","Çalışan rehberi, izinler, onaylar","İzin çakışmalarını ekip bazında göster"],
[138,"Onay Kutusu","İş","Ekip ve vardiya","Personel işlemleri, görev kutusu, izin talepleri","Yönetici onayı bekleyen işlemleri sırala"],
[139,"Giriş Çıkış","İş","Ekip ve vardiya","Devam takibi, izin, zaman çizelgesi","Eksik giriş kayıtlarını kişiye hatırlat"],
[140,"Vardiyam","İş","Ekip ve vardiya","Çalışma planı, mesai saati, ekip mesajları","Gelecek haftanın vardiya özetini hazırla"],
[141,"Sesli Taslak","İş","Yapay zekâ ve otomasyon","Sesli sohbet, dosya analizi, görsel yorumlama","Sesli talepten düzenlenebilir işlem taslağı çıkar"],
[142,"Belge Kıyas","İş","Yapay zekâ ve otomasyon","Uzun belge analizi, yazım, kod yardımı","İki tedarikçi teklifini madde madde karşılaştır"],
[143,"Ürün Gözü","İş","Yapay zekâ ve otomasyon","Çoklu ortam girişi, canlı konuşma, Google hizmetleri","Kamera karşısındaki üründen bilgi kartı hazırla"],
[144,"Kaynak Bul","İş","Yapay zekâ ve otomasyon","Web araştırması, kaynak bağlantıları, takip soruları","Rakip ürün araştırmasını kaynaklarıyla sun"],
[145,"Karar Özeti","İş","Yapay zekâ ve otomasyon","Yapay zekâ sohbeti, metin üretimi, özetleme","Yöneticiye kısa karar özeti oluştur"],
[146,"Toplantı Notu","İş","Yapay zekâ ve otomasyon","Konuşma dökümü, konuşmacı ayrımı, özet","Toplantıdan görev ve sorumluları çıkar"],
[147,"Metin Editörü","İş","Yapay zekâ ve otomasyon","Yazım düzeltme, ton önerisi, yeniden yazma","Müşteri yanıtının tonunu kontrol et"],
[148,"İş Çeviri","İş","Yapay zekâ ve otomasyon","Metin, kamera ve ses çevirisi","Tedarikçi mesajını terimleri koruyarak çevir"],
[149,"Kod İnceleme","İş","Yapay zekâ ve otomasyon","Kod inceleme, sorun kayıtları, bildirimler","Bekleyen PR incelemelerini sırala"],
[150,"Kural Kur","İş","Yapay zekâ ve otomasyon","Tetikleyiciler, eylemler, servis bağlantıları","Yeni siparişten bildirim kuralı tasarla"],
[151,"Kalite Turu","Özel","Saha ve envanter","Denetim formları, fotoğraflı bulgular, düzeltici görevler","Üretim kontrolünde uygunsuzluğa görev aç"],
[152,"Bakım Saati","Özel","Saha ve envanter","İş emirleri, bakım planı, ekipman geçmişi","Dolum makinesinin bakımını hatırlat"],
[153,"Servis Defteri","Özel","Saha ve envanter","Varlık kayıtları, periyodik bakım, yedek parçalar","Aynı arızayı tekrarlayan ekipmanı bul"],
[154,"Şantiye","Özel","Saha ve envanter","Şantiye planları, işaretlemeler, saha görevleri","Plandaki sorunları ekip bazında sırala"],
[155,"Yapı Günlüğü","Özel","Saha ve envanter","İnşaat belgeleri, günlük saha kayıtları, fotoğraflar","Günün şantiye raporunu hazırla"],
[156,"Alan Ölç","Özel","Saha ve envanter","Oda ölçümü, kat planı, maliyet tahmini","Depo yerleşiminden alan özeti çıkar"],
[157,"Saha Haritası","Özel","Saha ve envanter","Harita katmanları, çevrimdışı saha verisi, konum","Ziyaret edilen satış noktalarını haritada göster"],
[158,"Raf Anketi","Özel","Saha ve envanter","Konumlu anketler, fotoğraflar, çevrimdışı form","Eczane raf kontrolünü standart forma dönüştür"],
[159,"Stok Sayımı","Özel","Saha ve envanter","Barkod ve QR tarama, fotoğraflı envanter, stok uyarısı","Depoda okutulan ürünle sayım farkını göster"],
[160,"Tedarik","Özel","Saha ve envanter","Depolar, satın alma, satış siparişleri","Azalan stoktan sipariş önerisi oluştur"],
[161,"Sesli Etiket","Özel","Erişilebilirlik","Metin okuma, ürün barkodu, sahne betimleme","Ambalaj üzerindeki metni seslendir"],
[162,"Görsel Yardım","Özel","Erişilebilirlik","Gönüllü görüntülü yardım, yapay zekâ ile görsel açıklama","Karmaşık ekranı sesli anlat"],
[163,"Okuma Gözü","Özel","Erişilebilirlik","Kamera ile metin okuma, nesne ve renk tanıma","Belgeyi başlıklar hâlinde seslendir"],
[164,"Yakınımda","Özel","Erişilebilirlik","Sesli çevre bilgisi, yakın yerler, rota anlatımı","Yakındaki kayıtlı mekânları sesli sırala"],
[165,"Sesli Yön","Özel","Erişilebilirlik","Mekânsal ses, konum işaretleri, çevre keşfi","Kayıtlı yerleri yön ve uzaklıkla duyur"],
[166,"Sesli Sayfa","Özel","Erişilebilirlik","Metin seslendirme, belge okuma, hız ayarı","Uzun raporu dinleme listesine ekle"],
[167,"Canlı Yazı","Özel","Erişilebilirlik","Canlı altyazı, konuşma dökümü, grup görüşmeleri","Görüşme metnini büyük yazıyla göster"],
[168,"İfade Panosu","Özel","Erişilebilirlik","Sembol panoları, sesli ifade, pano paylaşımı","Günlük ihtiyaçlara göre ifade panosu hazırla"],
[169,"Sözüm","Özel","Erişilebilirlik","Sembollü iletişim, cümle kurma, seslendirme","Sık kullanılan ifadeleri tek dokunuşa indir"],
[170,"Dinle","Özel","Erişilebilirlik","PDF ve metin seslendirme, ses ve hız seçimi","Eğitim dokümanını bölüm bölüm okut"],
[171,"Gökyüzü","Özel","Doğa ve astronomi","Gökyüzü haritası, gezegenler, zaman simülasyonu","Belirli saatte görülebilecek gezegenleri listele"],
[172,"Gece Takvimi","Özel","Doğa ve astronomi","Gök olayları takvimi, arama, gökyüzü haritası","Gözlem takvimine olay hatırlatması ekle"],
[173,"Yıldız Yolu","Özel","Doğa ve astronomi","Artırılmış gerçeklik, takımyıldızlar, zaman kaydırma","Gökyüzü için sesli gezi metni yaz"],
[174,"Kuş Sesi","Özel","Doğa ve astronomi","Kuş sesi, fotoğrafla tanıma, tür rehberi","Kayıttan olası kuş türlerini sırala"],
[175,"Kanat","Özel","Doğa ve astronomi","Kuş gözlem listeleri, konum, tür sayımı","Gözlem defterini bölgeye göre özetle"],
[176,"Doğa Defteri","Özel","Doğa ve astronomi","Tür önerileri, topluluk doğrulaması, gözlem haritası","Doğa gözlemlerini doğrulama durumuna göre ayır"],
[177,"Keşif Oyunu","Özel","Doğa ve astronomi","Kamerayla canlı tanıma, rozetler, görevler","Aile için doğa keşif listesi oluştur"],
[178,"Bitki Kartı","Özel","Doğa ve astronomi","Bitki tanıma, bakım bilgileri, hatırlatmalar","Fotoğraflı bitki arşivi oluştur"],
[179,"Tür Atlası","Özel","Doğa ve astronomi","Fotoğrafla bitki eşleme, tür önerileri, gözlemler","Aynı türe ait fotoğrafları grupla"],
[180,"Patika","Özel","Doğa ve astronomi","Yürüyüş parkurları, zorluk, kullanıcı yorumları","Süre ve mesafeye göre parkur öner"],
[181,"Liman","Özel","Harita ve takip","Gemi konumu, liman hareketleri, filo takibi","Takip edilen geminin liman durumunu özetle"],
[182,"Uçuş Takip","Özel","Harita ve takip","Uçuş haritası, uçak bilgisi, uçuş geçmişi","Karşılanacak yolcunun uçuşunu takip kartına ekle"],
[183,"Hava Penceresi","Özel","Harita ve takip","Hava katmanları, tahmin modelleri, rüzgâr","Açık hava çekimi için saatleri karşılaştır"],
[184,"Rüzgâr","Özel","Harita ve takip","Rüzgâr tahmini, dalga, istasyon ölçümleri","Kıyı noktalarının rüzgâr tahminlerini karşılaştır"],
[185,"Pedal","Özel","Harita ve takip","Rota planlama, yüzey bilgisi, sesli yönlendirme","Bisiklet rotasını zemin türüne göre özetle"],
[186,"İz Rotası","Özel","Harita ve takip","GPS izi, topluluk rotaları, çevrimdışı harita","Kaydedilen parkurları irtifaya göre sırala"],
[187,"Arazi","Özel","Harita ve takip","Topoğrafik harita, GPS kaydı, işaret noktaları","Arazi notlarını konumla eşleştir"],
[188,"Rota Günlüğü","Özel","Harita ve takip","GPS etkinliği, fotoğraf ekleme, üç boyutlu rota videosu","Seyahat kaydından kısa anlatı oluştur"],
[189,"Saklı Nokta","Özel","Harita ve takip","Konum tabanlı hazine arama, ipuçları, buluntu günlüğü","Şehir keşfi için ipucu dizisi tasarla"],
[190,"Teslim Noktası","Özel","Harita ve takip","Üç kelimeli adres, konum bulma, nokta paylaşma","Depo girişini teslimat notuna ekle"],
[191,"Işık Odası","Özel","Yaratıcı üretim","RAW düzenleme, renk ayarı, hazır ayarlar","Ürün serisi için ortak renk ayarı öner"],
[192,"İnce Ayar","Özel","Yaratıcı üretim","Seçici düzenleme, perspektif, iyileştirme fırçası","Ambalaj fotoğrafında düzeltilecek alanları göster"],
[193,"Saha Kurgusu","Özel","Yaratıcı üretim","Kamera aktarımı, otomatik kurgu, müzik eşleme","Saha görüntülerinden kısa tanıtım planla"],
[194,"Dikey Video","Özel","Yaratıcı üretim","Video kırpma, müzik, metin katmanları","Aynı videodan dikey reklam planı çıkar"],
[195,"Kare Kare","Özel","Yaratıcı üretim","Kare kare animasyon, katmanlar, ses ekleme","Oti simgesi için hareket taslağı hazırla"],
[196,"Çizim Katları","Özel","Yaratıcı üretim","Dijital fırçalar, katmanlar, çizim kaydı","Etiket çizimi için katman planı oluştur"],
[197,"Eskiz","Özel","Yaratıcı üretim","Eskiz araçları, simetri, perspektif kılavuzları","Ambalaj eskizini üretim notlarına dönüştür"],
[198,"Sonsuz Tuval","Özel","Yaratıcı üretim","Sonsuz tuval, vektör çizim, ölçekli taslak","Saha krokisine ölçüm notlarını yerleştir"],
[199,"Ses Kanalları","Özel","Yaratıcı üretim","Çok kanallı kayıt, efektler, ortak müzik üretimi","Tanıtım seslerini ayrı kanallara planla"],
[200,"Prova","Özel","Yaratıcı üretim","Vokal ve enstrüman ayırma, tempo, ton değişimi","Kendi kaydından prova eşliği hazırla"]
];
const profiles=[
"Plan|Görev|Tarih|Sunum hazırlığı|Haftalık toplantı|Yarın|09.30",
"Bütçe|Harcama|Tutar|Ulaşım|Market|Aylık|₺ 4.820",
"Ritim|Aktivite|Süre|Sabah rutini|Akşam molası|Bu hafta|5 gün",
"Öğrenme|Konu|Seviye|Başlangıç|Kısa tekrar|İlerleme|% 68",
"Rota|Durak|Saat|Galata|Karaköy|İstanbul|14.20",
"Ev|İhtiyaç|Sorumlu|Mutfak|Balkon|Ev planı|2 kişi",
"Seçki|İçerik|Koleksiyon|Kıyı|Günün sonu|Seçki|Vol. 03",
"Gelenler|Görüşme|Kişi|Tasarım ekibi|Satış grubu|Gelenler|12 yeni",
"Proje|İş|Aşama|Yeni ürün|Ambalaj revizyonu|Teslim|8 gün",
"Dosya|Belge|Klasör|Mayıs raporu|Bayi listesi|Arşiv|24 belge",
"Satış|Müşteri|Aşama|Ada Eczanesi|Yaka Eczanesi|Takip|6 talep",
"Mağaza|Ürün|Adet|Bakım serumu|Güneş kremi|Bugün|₺ 8.640",
"Finans|Cari hesap|Tutar|Hizmet bedeli|Lojistik|Bu ay|₺ 32.500",
"Ekip|Çalışan|Saat|Deniz|Ekin|Pazartesi|08.30",
"Çalışma|İstek|Kaynak|Yeni proje|Dosya özeti|Çalışma|3 kaynak",
"Saha|Kontrol|Konum|Hat 01|Ana depo|Kontrol|18 / 24",
"Erişim|İfade|Açıklama|Merhaba|Yardım istiyorum|İletişim|Aa",
"Doğa|Gözlem|Yer|Kuzey|Güney|Gözlem|21.45",
"Harita|Konum|Not|İzmir|Çeşme|Batı|38° 25′",
"Stüdyo|Sahne|Katman|Giriş|Final|Proje|00:24"
].map(x=>x.split('|'));
const palettes=['eff4ff 142e57 184ac4','122235 f2f7ff 74e9d8','ffefe6 461f25 9b3025','f4f0fe 2d1754 6232af','e2f6ee 073731 116352','faf6ef 302842 694182','201d30 fbf3ff f4a4c6','edf6ff 123050 005677','381e2a fff4ee fcb797','f2f4f7 1c2536 314572'];
function spec(row){
 const [id,title,group,cat,features,idea]=row,k=id-1,c=Math.floor(k/10),v=k%10;
 const [section,item,field,a,b,label,value]=profiles[c];
 const [paper,ink,accent]=palettes[(v*3+c)%10].split(' ').map(x=>'#'+x);
 const focus=features.split(', ')[0];

 return {id,title,group,cat,features,idea,c,v,section,item,field,a,b,label,value,paper,ink,accent,focus};
}
const list=catalog.map(spec);
function moduleFor(s,app){
 return {title:app.title,description:s.cat+' · '+s.features,kind:'custom',customStyle:{mobileLabApp:app.id},viewMode:['cards','board','table'][s.v%3],
 fields:[{label:s.item,key:'entry',type:'text'},{label:s.field,key:'detail',type:/Adet|Tutar/.test(s.field)?'number':'text'},{label:'Durum',key:'status',type:'status',options:['Açık','Tamamlandı']}]};
}
async function bind(api,agentId,app,s){
 const base='/api/dot-factory/agents/'+encodeURIComponent(agentId);
 const agent=(await api('GET','/api/dot-factory/state')).agents.find(a=>a.id===agentId);
 if(!agent)throw Error('Asistan bulunamadı.');
 const links=await api('GET',base+'/linked-apps');
 if(!links.linkedApps.some(a=>a.appId===app.id))await api('POST',base+'/linked-apps',{appId:app.id});
 const existing=agent.modules.find(m=>m.customStyle?.mobileLabApp===app.id);
 if(existing)return existing;
 try{return (await api('POST',base+'/modules',moduleFor(s,app))).module}
 catch(e){throw Error('Proje bağlandı. Kayıt modülü için tekrar dene. '+e.message)}
}
function graphic(s){
 const {v,c,id}=s;
 const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
 const line=(d,w=2)=>'<path d="'+d+'" stroke-width="'+w+'"/>';
 const dot=(x,y,r=4)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="currentColor"/>';
 const box=(x,y,w,h,r=4)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'"/>';
 const bars=repeat(12,i=>{let h=10+(id*19+i*i*11+i*7)%76;return box(i*23+6,99-h,13,h,v%7)});
 const wave=repeat(48,i=>{let h=5+Math.abs(Math.sin(i*.33+v)*Math.cos(i*.16))*88;return line('M'+(i*6)+' '+(54-h/2)+'v'+h,3)});
 const arc=n=>'<circle cx="144" cy="54" r="'+n+'" stroke-width="8" stroke-dasharray="'+Math.round(n*(2.8+v*.32))+' 400" transform="rotate(-90 144 54)"/>';
 const trend=repeat(8,i=>(i?' L':'M')+(5+i*39)+' '+(85-i*7+Math.sin(v+i*4)*18));
 const path='M12 82Q50 '+v*8+' 100 60T220 29L270 12';
 const map=repeat(9,i=>line('M'+i*36+' 0l-40 110 M0 '+i*20+'l290 -65',.35));
 const marks=repeat(5,i=>dot(28+55*i,52+26*Math.sin(i+v),i===v%5?10:4));
 const blocks=repeat(6,i=>box(6+i%3*94,6+Math.floor(i/3)*52,80,42,(v+i)%10));
 const art=[
 repeat(7,i=>box(i*40+6,18+i%2*9,32,68,12)+dot(i*40+22,52+(i%3)*6,i===v%7?10:3)),
 line(trend,4)+line('M4 98H282'),arc(44)+arc(30)+arc(16)+marks,
 repeat(5,i=>box(10+i*55,81-i*16,49,20+i*16,7))+dot(34+v%5*55,66-v%5*16),
 map+line(path,5)+dot(12,82,8)+dot(270,12,8),
 line('M48 99V43L145 6L240 43V99ZM48 64H240M108 22V99M184 22V99',3)+dot(80+v%3*63,46,9),
 wave,repeat(3,i=>box(i%2?90:8,5+i*34,160+i*13,27,13)+dot(i%2?110:29,18+i*34)+line('M'+(i%2?125:44)+' '+(18+i*34)+'h'+(60+(i+v)%5*16),3)),
 repeat(3,i=>box(i*94+6,6,82,96,8)+repeat((v+i)%3+1,j=>line('M'+(i*94+20)+' '+(22+j*26)+'h52',10))),
 repeat(4,i=>box(40+i*47,10+i%2*13,61,74,5)+line('M'+(52+i*47)+' '+(29+i%2*13)+'h26')),
 repeat(4,i=>box(20+i*26,4+i*26,248-i*52,20,4+v)),bars,
 line('M4 57H280')+repeat(10,i=>box(10+i*27,i%2?57:57-(i+v)%5*9-5,16,(i+v)%5*9+5,3)),
 repeat(4,i=>box(10+(v*20+41*i)%125,6+i*26,100+i*11,16,8)),
 repeat(8,i=>'<ellipse cx="142" cy="55" rx="84" ry="'+(12+v*2)+'" transform="rotate('+(i*16-56)+' 142 55)"/>'),
 blocks+repeat(4,i=>line('M'+(30+i%3*94)+' '+(23+Math.floor(i/3)*52)+'l9 10 20 -15',4)),
 repeat(4,i=>dot(38+70*i,52,i===v%4?30:17)+line('M'+(21+i*70)+' 94h34',4)),
 repeat(27,i=>dot((i*47+id)%278+4,6+(i*i*9+id)%95,i%3+.5))+line(trend),
 map+marks+line('M20 92L110 45L190 81L260 19',3),
 repeat(5,i=>'<g transform="rotate('+(i*9-v*4)+' 143 55)">'+box(63,19,160,72,5)+'</g>')];
 return '<svg aria-hidden="true" viewBox="0 0 290 110" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">'+art[c]+'</svg>';
}
const tools=[
 ['Planlayıcı','Başlangıç saati','Süre (dk)','time','number','Bitiş saati'],
 ['Masraf paylaş','Tutar (TL)','Kişi','number','number','Kişi başı'],
 ['Günlük hedef','Gerçekleşen','Hedef','number','number','İlerleme'],
 ['Tekrar kartı','Soru','Yanıt','text','text','Kartı çevir'],
 ['Yol süresi','Mesafe (km)','Hız (km/s)','number','number','Tahmin'],
 ['Alışveriş','Birim fiyat','Adet','number','number','Tutar'],
 ['Oynatma','Süre (dk)','Hız katsayısı','number','number','Dinleme süresi'],
 ['Yanıt taslağı','Ad','Konu','text','text','Metin oluştur'],
 ['İş yükü','Toplam iş','Kalan iş','number','number','Tamamlanma'],
 ['Dosyalama','Klasör','Dosya adı','text','text','Dosya etiketi'],
 ['Takip mesajı','Müşteri','Teklif','text','text','Mesaj hazırla'],
 ['Stok ömrü','Eldeki adet','Günlük satış','number','number','Kalan gün'],
 ['Bakiye','Toplam (TL)','Tahsilat (TL)','number','number','Kalan tutar'],
 ['Vardiya','Başla','Bitir','time','time','Süre'],
 ['İstem oluştur','Hedef','İstenen çıktı','text','text','İstem hazırla'],
 ['Sayım','Beklenen','Sayılan','number','number','Farkı bul'],
 ['Büyük yazı','Mesaj','Ek bilgi','text','text','Büyüt'],
 ['Gözlem defteri','Yer','Gözlem','text','text','Tarih ekle'],
 ['Koordinatlar','Enlem','Boylam','number','number','Konumu biçimlendir'],
 ['Video süresi','Kare sayısı','Kare / saniye','number','number','Süreyi bul']
];
function calculate(c,a,b){
 const x=Number(a),y=Number(b),n=v=>v.toLocaleString('tr-TR',{maximumFractionDigits:2});
 const min=t=>Number(t.split(':')[0])*60+Number(t.split(':')[1]);
 if([1,2,4,6,11,19].includes(c)&&!(y>0)||c===8&&!(x>0))return 'Bölen sıfırdan büyük olmalı.';
 switch(c){
 case 0:{const t=(min(a)+Math.round(y))%1440;return [Math.floor(t/60),t%60].map(i=>String(i).padStart(2,'0')).join(':')}
 case 1:return n(x/y)+' TL';
 case 2:return '% '+n(x/y*100);
 case 3:return a+' → '+b;
 case 4:return n(x/y*60)+' dakika';
 case 5:return n(x*y)+' TL';
 case 6:return n(x/y)+' dakika';
 case 7:return 'Merhaba '+a+', '+b+' hakkındaki mesajınızı aldım. İnceleyip size dönüş yapacağım.';
 case 8:return y>x?'Kalan iş toplamı aşamaz.':'% '+n((x-y)/x*100);
 case 9:return a+' / '+b;
 case 10:return 'Merhaba '+a+', '+b+' teklifimizi değerlendirme fırsatınız oldu mu? Sorularınızı yanıtlayabilirim.';
 case 11:return n(x/y)+' gün';
 case 12:return n(x-y)+' TL';
 case 13:return (min(b)-min(a)+1440)%1440+' dakika';
 case 14:return a+' hedefi için '+b+' hazırla. Eksik bilgileri sor ve varsayımlarını belirt.';
 case 15:return n(y-x)+' adet';
 case 16:return a+' '+b;
 case 17:return new Date().toLocaleDateString('tr-TR')+' · '+a+' · '+b;
 case 18:return Math.abs(x)>90||Math.abs(y)>180?'Koordinatları kontrol et.':x.toFixed(5)+', '+y.toFixed(5);
 case 19:return n(x/y)+' saniye';
 }
}
function widget(s){
 const [name,a,b,ta,tb,submit]=tools[s.c];
 const field=(label,type,id)=>'<label>'+label+'<input id="'+id+'" type="'+type+'" '+(type==='number'?'step="any" '+(s.c===18?'':'min="0"'):'')+' required maxlength="90"></label>';
 return '<details '+([1,3,6,9].includes(s.v)?'open':'')+'><summary>'+name+'</summary><form id="tool">'+field(a,ta,'x')+field(b,tb,'y')+'<button>'+submit+'</button><output aria-live="polite" id="answer"></output></form></details>';
}
function runtime(c,calculate){
 const $=id=>document.getElementById(id),rows=$('entries'),status=$('status'),form=$('form');
 $('tool').onsubmit=e=>{e.preventDefault();$('answer').textContent=calculate(c,$('x').value,$('y').value)};
 const records=Array.from(rows.children,x=>({text:x.textContent,done:false}));
 const norm=x=>x.toLocaleLowerCase('tr').trim();
 let query='',only=false;
 document.querySelectorAll('[data-task]').forEach(b=>{b.onclick=()=>{form.hidden=false;$('entry').value=b.textContent;$('detail').focus()}});
 function paint(){
  rows.replaceChildren();
  for(const r of records.filter(x=>(!only||!x.done)&&norm(x.text).includes(query))){
   const b=document.createElement('button');b.type='button';b.textContent=r.text;
   b.setAttribute('aria-pressed',String(r.done));b.onclick=()=>{r.done=!r.done;paint()};rows.append(b);
  }
  status.textContent=rows.children.length+' sonuç · '+records.filter(r=>r.done).length+' tamamlandı';
 }
 $('new').onclick=()=>{form.hidden=false;$('entry').focus()};
 $('cancel').onclick=()=>form.hidden=true;
 form.onsubmit=e=>{e.preventDefault();if(!$('entry').value.trim())return;
 records.unshift({text:$('entry').value.trim()+' · '+$('detail').value.trim(),done:false});
 form.reset();form.hidden=true;only=false;query='';$('search').value='';$('filter').setAttribute('aria-pressed','false');paint()};
 $('search').oninput=e=>{query=norm(e.target.value);paint()};
 $('filter').onclick=()=>{only=!only;$('filter').setAttribute('aria-pressed',only);paint()};
 $('skills').onclick=()=>{$('help').hidden=!$('help').hidden};
 paint();
}
function project(s,demo=false){
 const {v,c,title,ink,paper,accent,id}=s;
 const badges=s.features.split(', ').map((t,i)=>'<button type="button" data-task="'+i+'">'+t+'</button>').join('');
 const gridMode=(v+c)%4;
 const areas=['"h h" "g g" "m m" "q q" "l l" "n n"','"h h" "m g" "n n" "q q" "l l"','"n n" "h h" "q q" "l l" "g g" "m m"','"m m" "h h" "g g" "q q" "n n" "l l"','"h h" "n n" "g m" "l l" "q q"','"g g" "h h" "m m" "n n" "q q" "l l"','"h h" "q q" "l l" "n n" "m g"','"h h" "m m" "l l" "q q" "g g" "n n"','"h h" "q q" "m m" "g g" "n n" "l l"','"n n" "m m" "g g" "h h" "l l" "q q"'][v];
 const round=[18,5,26,0,14,32,8,2,22,12][v],font=['system-ui','Georgia','Arial','ui-monospace','Trebuchet MS'][(v+c)%5];
 const label=['Ekle','Kaydet','Yeni','Oluştur','Not al'][v%5];
 return `<!doctype html><html lang="tr" data-mobile-lab="${id}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>
 *{box-sizing:border-box}body{margin:0;background:${paper};color:${ink};font:16px/1.4 ${font},sans-serif}
 main{max-width:540px;margin:auto;padding:20px 16px calc(20px + env(safe-area-inset-bottom));display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-areas:${areas};gap:${10+v%4*2}px}
 header{grid-area:h;text-align:${['left','center','right'][v%3]}}h1{font-size:${26+v%4*3}px;line-height:1.1;margin:6px 0;letter-spacing:-1px;overflow-wrap:anywhere}
 small{font:600 12px system-ui;letter-spacing:.7px}figure{grid-area:g;margin:0;display:grid;align-items:center;color:${accent};background:color-mix(in srgb,currentColor ${7+v}%,transparent);border-radius:${round}px;padding:10px}
 svg{width:100%;max-height:138px}article{grid-area:m;display:flex;flex-direction:${[1,4,6,8].includes(v)?'column':'row'};align-items:center;justify-content:space-between;padding:12px 6px;gap:6px}
 strong{color:${accent};font-size:${[1,4,6].includes(v)?21:29}px}nav{grid-area:n;display:flex;gap:6px;flex-direction:${v%2?'row-reverse':'row'}}
 button,input{font:inherit;font-size:14px;min-height:44px;min-width:0;padding:9px;border:1px solid color-mix(in srgb,${ink} 25%,transparent);color:inherit;background:transparent;border-radius:${round}px}
 button{cursor:pointer;flex:auto;font-weight:600}button:focus-visible,input:focus-visible{outline:3px solid ${accent}}button:active{transform:scale(.98)}
 #new,form button:first-of-type,#filter[aria-pressed=true]{background:${accent};color:${paper}}#search{grid-area:q;width:100%}
 section{grid-area:l}details{margin-bottom:12px}summary{cursor:pointer;padding:12px 4px;font-weight:650;color:${accent}}#tool{display:grid;grid-template-columns:repeat(${v%2+1},minmax(0,1fr));gap:6px;padding:0}#tool label{font-size:14px}#tool button,output{grid-column:1/-1}output{font-size:${c===16?32:17}px;overflow-wrap:anywhere;padding:6px}.tasks{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;flex-direction:${gridMode===0?'column':'row'}}.tasks button{font-size:13px;text-align:${gridMode===1?'center':'left'};border:${gridMode===2?'none':'1px solid currentColor'};background:color-mix(in srgb,${accent} ${gridMode*3+4}%,transparent);flex:${gridMode===3?'1 1 40%':'auto'};overflow-wrap:anywhere}.tasks button:first-child{font-weight:750;color:${accent}}#entries{display:grid;grid-template-columns:${[3,5,8].includes(v)?'repeat(2,minmax(0,1fr))':'1fr'};gap:8px}
 #entries button{text-align:left;overflow-wrap:anywhere;padding:14px 10px;${v%2?'border:0;border-bottom:1px solid currentColor;border-radius:0':'background:color-mix(in srgb,'+ink+' 6%,transparent)'}}
 #entries button:before{content:"${['○','◇','↗','□','＋','◉','⋄','→','◌','◆'][v]} ";color:${accent}}#entries button[aria-pressed=true]{text-decoration:line-through}#entries button[aria-pressed=true]:before{content:"✓ "}
 p{font-size:13px}form,#help{padding:16px 0}form input{width:100%;margin:5px 0 12px}footer{font-size:12px;text-align:center;padding:0 15px 15px}
 </style><main><header><small>${s.section.toLocaleUpperCase('tr')}　/　${String(id).padStart(3,'0')}</small><h1>${title}</h1></header>
 <figure>${graphic(s)}</figure><article><small>${demo?s.label:'Yeni çalışma'}</small><strong>${demo?s.value:s.focus}</strong></article>
 <input id="search" aria-label="Kayıt ara" placeholder="${s.item} ara…"><section>${widget(s)}<div class="tasks">${badges}</div><div id="entries">${demo?'<span>'+s.a+'</span><span>'+s.b+'</span>':''}</div>
 <p id="status" role="status"></p><form hidden id="form"><label>${s.item}<input id="entry" required maxlength="90"></label><label>${s.field}<input id="detail" required maxlength="60" type="${/Tutar|Adet/.test(s.field)?'number':'text'}" step="any"></label><button>Kaydet</button> <button type="button" id="cancel">Vazgeç</button></form>
 <div hidden id="help">Bir özelliğe dokunarak konuyla ilgili kayıt aç. Arayabilir veya satıra dokunup tamamlayabilirsin. Kalıcı kayıt ve sesli komut için bağlı asistanındaki Kayıtlar bölümünü kullan.</div></section>
 <nav><button id="new">+ ${label}</button><button id="filter" aria-pressed="false">Açıklar</button><button id="skills">Beceriler</button></nav></main>
 <footer>${demo?'Örnek veriler · ':''}Bu ekrandaki değişiklikler geçicidir.</footer><script>(${runtime.toString()})(${c},${calculate.toString()})</script></html>`;
}
const css=`
:host,.lab{font:15px/1.5 system-ui;color:inherit;display:block;min-width:0}.lab{max-width:1220px;margin:auto;padding:18px 12px}
*{box-sizing:border-box}button,input,select,a{min-height:40px;cursor:pointer;padding:9px 14px;color:inherit;font:inherit;border:1px solid color-mix(in srgb,currentColor 24%,transparent);background:transparent;border-radius:13px}
input,select{min-width:0;max-width:100%}option{background:white;color:#13233b}button:hover,a:hover{box-shadow:0 0 0 2px #7593be}button:disabled{opacity:.55;cursor:wait}
:focus-visible{outline:3px solid #4087df}h2{margin:0;font-size:clamp(21px,3vw,32px);letter-spacing:-.8px}p{margin:8px 0;font-size:14px}.row{display:flex;gap:9px;align-items:center;flex-wrap:wrap;margin-bottom:12px}.row input{flex:1 1 150px}
.primary{background:#214ca0;color:white;border:0}.grid{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(232px,100%),1fr))}
.card{display:block;min-width:0;text-align:left;border-radius:21px;padding:10px;overflow:hidden}.card b,.card small{display:block;margin:6px 5px 0}.card small{font-size:12px}
.stage{height:260px;overflow:hidden;border-radius:14px;display:flex;justify-content:center;padding-top:16px}.mini{border:5px solid #182032;box-shadow:0 10px 35px #0a183322;border-radius:27px;width:224px;flex-shrink:0;height:460px;overflow:hidden;pointer-events:none}.mini iframe{width:344px;height:700px;border:0;transform:scale(.625);transform-origin:top left}
dialog{border:0;padding:20px;border-radius:22px;width:min(850px,96%);max-height:92%;color:#152440;background:#f8faff;box-shadow:0 15px 80px #08203a38}dialog::backdrop{background:#0a1536a8;backdrop-filter:blur(6px)}
.split{display:grid;grid-template-columns:minmax(0,360px) minmax(0,1fr);gap:22px;align-items:center}.phone{width:100%;height:540px;border-radius:28px;border:6px solid #182032}.close{float:right;margin-bottom:8px}.more{margin-top:13px}small{font-size:12px}img{display:block;max-width:100%;margin:auto}a{display:inline-block}.full{max-height:none;width:100%;height:100%;max-width:none;padding:8px;border-radius:0}.full iframe{width:100%;height:calc(100% - 72px);border:0}.full .row{margin:0 75px 5px 0}.full .body{display:flex;flex-direction:column}.full iframe{flex:1;min-height:0}
@media(max-width:680px){.split{display:block;clear:both}.phone{height:440px}.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.stage{height:190px}.mini{transform:scale(.68);transform-origin:top}.card{padding:6px}.lab{padding:10px 3px}.card small{overflow-wrap:anywhere}dialog{padding:12px}.row>*{max-width:100%}}
`;
function base(root){
 const shadow=root.shadowRoot||root.attachShadow({mode:'open'});
 shadow.innerHTML='<style>'+css+'</style><div class="lab"></div>';
 return shadow.querySelector('.lab');
}
function popup(){
 const root=document.createElement('div');document.body.append(root);
 const d=document.createElement('dialog');base(root).append(d);
 d.innerHTML='<button class="close">Kapat</button><div class="body"></div>';
 d.querySelector('button').onclick=()=>d.close();d.onclose=()=>root.remove();d.showModal();
 return d;
}
function gallery(root,open,analytics){
 const el=base(root);
 el.innerHTML='<div class="row"><h2>Mobil uygulamalar</h2><small>200 TASARIM</small></div><div class="row"><input aria-label="Mobil tasarım ara" placeholder="Stok, günlük, seyahat…"><select aria-label="Kullanım alanı"><option value="">Tüm alanlar</option><option>Kişisel</option><option>İş</option><option>Özel</option></select><select aria-label="Kategori"><option value="">Tüm kategoriler</option></select></div><div class="grid"></div><button class="more"></button> <small role="status"></small>';
 const [group,cat]=el.querySelectorAll('select'),q=el.querySelector('input'),grid=el.querySelector('.grid'),more=el.querySelector('.more');
 const fold=x=>x.toLowerCase().replaceAll('ı','i').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 let limit=4,dialog;
 const featured=[113,10,176,198,0,56,137,81,37,45,61,154];
 const ordered=[...featured.map(i=>list[i]),...list.filter((_,i)=>!featured.includes(i))];
 function detail(s){
  const d=dialog=popup(),panel=d.querySelector('.body');
  analytics?.('preview',s.id);
  panel.innerHTML='<div class="split"><iframe class="phone" title="Mobil tasarımı dene" sandbox="allow-scripts"></iframe><div><small>'+s.group+' / '+s.cat+'</small><h2>'+s.title+'</h2><p>Geliştirme kapsamı · '+s.features+'</p><b>Asistan fikri</b><p>'+s.idea+'</p><p>Bu taslakta “'+tools[s.c][0]+'” aracını ve kayıt işlemlerini dene. Harici servisler bağlı değil.</p><button class="primary">'+(open?'Stüdyo’da geliştir':'HTML taslağını indir')+'</button><p>'+(open?'Kaydettikten sonra Proje işlemleri → Telefonda aç ile asistanını bağla. Mağaza hazırlığı için Plan ve dağıtım’ı kullan.':'Asistan bağlantısı ve dağıtım Gitmapp içinde kullanılabilir.')+'</p></div></div>';
  panel.querySelector('iframe').srcdoc=project(s,true);
  panel.querySelector('button').onclick=()=>{
   const source=project(s);
   if(open){d.close();open({title:s.title,html:source,kind:'app',previewDevice:'phone',templatePrompt:s.title+' için '+s.features+' özelliklerini geliştir. '+s.idea+'. Tasarımı koru. Gerçek bağlantıları izinle kur. Asistana bağlandığında kayıt okumak/yazmak için varsa window.GitmappAgent.records köprüsünü kullan.'})}
   else{const a=document.createElement('a');a.download='Gitmapp-'+s.id+'.html';a.href=URL.createObjectURL(new Blob([source],{type:'text/html'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
  };
 }
 function draw(reset=true){
  if(reset){limit=4;grid.replaceChildren()}
  const visible=ordered.filter(s=>(!cat.value||s.cat===cat.value)&&(!group.value||s.group===group.value)&&fold([s.title,s.features,s.cat,s.idea].join(' ')).includes(fold(q.value.trim())));
  for(const s of visible.slice(grid.children.length,limit)){
   const b=document.createElement('button');b.className='card';
   b.innerHTML='<div class="stage" style="background:linear-gradient(135deg,'+s.accent+'45,'+s.paper+')"><div class="mini" inert><iframe loading="lazy" sandbox="" tabindex="-1" title="'+s.title+'"></iframe></div></div><b>'+s.title+'</b><small>'+s.cat+' ↗</small>';
   b.querySelector('iframe').srcdoc=project(s,true).split('<script>')[0].replaceAll('<span>','<button>').replaceAll('</span>','</button>');
   b.onclick=()=>detail(s);grid.append(b);
  }
  more.hidden=limit>=visible.length;more.textContent='Daha fazla göster';
  el.querySelector('[role=status]').textContent=grid.children.length+' / '+visible.length+' tasarım';
 }
 function categories(){cat.length=1;for(const c of new Set(list.filter(s=>!group.value||s.group===group.value).map(s=>s.cat)))cat.add(new Option(c,c));draw()}
 more.onclick=()=>{limit+=12;draw(false)};group.onchange=categories;q.oninput=cat.onchange=()=>draw();categories();
 return ()=>{dialog?.close();el.remove()};
}
function Shelf({open,analytics}){
 const ref=w.React.useRef(null),latest=w.React.useRef(open);latest.current=open;
 w.React.useEffect(()=>gallery(ref.current,ex=>latest.current(ex),analytics),[]);
 return w.React.createElement('section',{ref,'aria-label':'Mobil uygulama tasarımları'});
}
function qrLink(origin,id){return new URL('/?gm-preview='+encodeURIComponent(id),origin).href}
function showTransfer(app,api,release){
 const d=popup(),panel=d.querySelector('.body'),url=qrLink(location.origin,app.id);
 panel.innerHTML='<h2>Telefonda aç</h2><div class="split"><div><img alt="Özel proje QR kodu"><p>Aynı Gitmapp hesabıyla kameradan aç. Yalnızca kaydedilmiş sürüm görünür.</p></div><div><h3></h3><div class="row"><button class="primary">Uygulama</button><button disabled>Asistan QR</button></div><label>Kişisel asistan <select disabled><option value="">Asistan seç</option></select></label><p>Bağladığında bu proje ve ayrı bir kayıt modülü asistanına eklenir. Kayıt ekleyebilir, arayabilir ve durumunu değiştirebilirsin. Deneme verileri taşınmaz.</p><button disabled>Bağla ve becerileri ekle</button><p role="status"></p><button>Plan ve dağıtım</button></div></div>';
 panel.querySelector('h3').textContent=app.title;
 const [preview,agent,link,dist]=panel.querySelectorAll('button'),select=panel.querySelector('select'),img=panel.querySelector('img'),status=panel.querySelector('[role=status]');
 const setQR=(svg,text)=>{img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);img.nextElementSibling.textContent=text};
 preview.onclick=()=>setQR(w.GMProjectQR(url,{label:'Özel proje'}),'Telefonda aynı Gitmapp hesabıyla aç. Canlı izle, kaydedilen sürüm değişince ekranı yeniler ve geçici girişleri sıfırlar.');
 preview.onclick();dist.onclick=()=>{d.close();release()};
 const path=()=>'/api/dot-factory/agents/'+encodeURIComponent(select.value);
 const fail=e=>{status.textContent=e.message||'Bağlantı başarısız.'};
 select.onchange=()=>{link.disabled=!select.value;agent.disabled=true;status.textContent='';preview.onclick()};
 api('GET','/api/dot-factory/state').then(({agents})=>{
  for(const a of agents)select.add(new Option(a.name,a.id));
  if(!agents.length)status.textContent='Önce Asistanlar bölümünde bir asistan oluştur.';
  else select.disabled=false;
 }).catch(fail);
 link.onclick=async()=>{
  select.disabled=link.disabled=agent.disabled=true;
  status.textContent='Bağlanıyor…';
  try{
   const id=Number(/data-mobile-lab="(\d+)"/.exec(app.html||'')?.[1]);
   await bind(api,select.value,app,list[id-1]||{cat:'Proje',features:'Kayıtlar',item:'Başlık',field:'Not',v:0});
   status.textContent='Bağlandı. Asistan QR ile açabilirsin.';agent.disabled=false;
  }catch(e){fail(e);link.disabled=false}finally{select.disabled=false}
 };
 agent.onclick=async()=>{
  const key=select.value;agent.disabled=true;preview.disabled=true;
  try{
   const bundle=await api('GET',path()+'/mobile-bundle');
   if(key!==select.value||!d.open)return;
   if(!bundle.qrSvg?.trim().startsWith('<svg'))throw Error('Asistan QR kodu alınamadı.');
   setQR(bundle.qrSvg,'Kişisel asistanına erişim verir. Sadece kendi telefonunla okut, paylaşma.');
  }catch(e){fail(e)}finally{preview.disabled=false;if(key===select.value)agent.disabled=false}
 };
 return d;
}
function Mobile({api,user,ready,login}){
 w.React.useEffect(()=>{
  const id=new URL(location.href).searchParams.get('gm-preview');
  if(!ready||user||!id||!/^[\w-]{1,100}$/.test(id))return;
  login('Telefon önizlemesi için projeyi kaydettiğin hesapla giriş yap.');
 },[ready,user]);
 w.React.useEffect(()=>{
  const id=new URL(location.href).searchParams.get('gm-preview');
  if(!id||!user||!/^[\w-]{1,100}$/.test(id))return;
  const d=popup();d.classList.add('full');d.querySelector('.close').style.cssText='position:absolute;right:8px;top:8px';const body=d.querySelector('.body');body.style.height='100%';
  body.innerHTML='<div class="row"><button>Yenile</button><label><input type="checkbox"> Canlı izle</label><small role="status"></small></div><iframe title="Özel proje" sandbox="allow-scripts allow-forms" referrerpolicy="no-referrer"></iframe>';
  const frame=body.querySelector('iframe'),msg=body.querySelector('small'),live=body.querySelector('input');
  let busy=false,prev=null;
  async function refresh(){
   if(busy||!d.open)return;busy=true;
   try{
    const {app}=await api('GET','/api/apps/'+encodeURIComponent(id));
    if(!d.open)return;
    if(app.id!==id||!app.html)throw Error('Önizleme yok');
    if(prev!==app.html){frame.srcdoc=prev=app.html}
    msg.textContent=app.title;
   }catch{msg.textContent='Bu projeyi açamadık. Hesabını kontrol et.';live.checked=false;frame.srcdoc='';prev=null}
   finally{busy=false}
  }
  body.querySelector('button').onclick=refresh;
  live.onchange=()=>{if(live.checked)refresh()};
  refresh();const timer=setInterval(()=>{if(live.checked&&!document.hidden)refresh()},5000);
  d.addEventListener('close',()=>{clearInterval(timer);const u=new URL(location.href);u.searchParams.delete('gm-preview');history.replaceState(history.state,'',u)});
  return ()=>{clearInterval(timer);d.close()};
 },[user]);
 return null;
}
w.GMMobileLab={list,calculate,project,bind,moduleFor,qrLink,gallery,Shelf,Mobile,showTransfer};
})(window);
