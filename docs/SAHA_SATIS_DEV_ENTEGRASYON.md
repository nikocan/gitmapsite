# Saha Satış Stüdyosu: entegrasyon notu

İlk Dev provası yalnızca kurgusal verilerle çalışır: `projects/saha-pilot/index.html`. Model ve testler: `server/saha-pilot-fixture*.mjs`. Mevcut ödeme rotası veya gerçek sağlayıcı kullanılmaz.

1. Tek ürün olarak #304 ile gelen `server/field-sales.mjs`, `spectrum/field-sales.js`, `#saha` ve `#saha-merkez` üzerinde ilerle. Çalışma günlüğü ve araştırma için #301 yüzeyini kullan; ikinci bir saha menüsü veya ödeme servisi açma.
2. Merkez teklif kartında net teklif ile yapay zekâ, saha, geliştirme, amortisman, hosting, ödeme ve komisyon maliyetlerinden hesaplanan tahmini kâr/marjı karşılaştır. Bilinmeyen maliyet sıfır sayılmaz. Saha ve müşteri görünümüne şirket içi maliyeti açma.
3. Tek müşteri kabulü ve tek iç kararı teklif sürümüne bağla. Mevcut QR oluşturma rotası ve ödeme kesinleştirme işlevi aynı teklif-sürümü kapısını henüz uygulamıyor; yeni tekliflerde ikisinde de doğrula. Satışçı demo sırasında rutin iç onay beklemez. Ödeme tamamlanmadan ücretli üretim açılmaz; tekrar bildirimi ikinci sipariş yaratmaz.
4. Geçişi önce izole veritabanında dene. Önceden üretilmiş QR ve alınmış ön ödemelerin akıbeti için ayrı geriye uyumluluk testi ve karar gerekir. Bu PR gerçek sipariş, canlı ödeme, ses, ekran paylaşımı veya ekip yetkilerini değiştirmez.
5. Antigravity sohbet, vitrin, önizleme ve tuval dosyalarına dokunma. Ortak index dosyasında yalnız sürüm ve değişiklik notu güncellenir.
