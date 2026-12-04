# Gitmapp 6.28.4 — doğrulanmış tam kaynak yaması

Bu aktarım taslağı üretim dosyalarını değiştirmez ve canlı yayın değildir. Büyük index.html dosyasının doğrudan aktarımı tamamlanamadığından, test edilen değişikliğin tamamı değişmeden changes.patch içinde korunur. Bu taşıma taslağı doğrudan birleştirilmemelidir.

## Kaynak

- Tam yamanın tabanı: 34d2b84a4612f5eb1b8d2157abe383ef3edd3cd3 (6.28.2).
- Test edilen son yerel commit: c382ef50c79889927686e7aa71cc19279708e877.
- Yama uygulandıktan sonraki tam kaynak ağacı: b801342f5afe1681e15763888e9174f369090f3c.
- Hedef index.html blob: 7ec366196065513045500e92c0ef28abd871823a.
- changes.patch: 97.874 bayt, blob 53e5176fb998d33eff091f42baba4c93658f8518.

## Değişiklikler

- 6.28.3: Masaüstü/iPad açık menüsü çalışma başlığını örtmeden akışta yer ayırır; telefon menüsü ve geniş tasarım tuvali korunur.
- 6.28.4: Seçili öğeyi izleyen tasarım imleci, gerçek bekleme/uygulama/başarı/hata durumlarına bağlanır. Tuval doğrulaması gelmeden başarı gösterilmez. Kaydırma, boyut, azaltılmış hareket, oturum/öğe değişimi ve geciken yanıtlar kapsanır; imleç kaydedilen HTML'e eklenmez.
- Öğe değiştirme onayı iptal edilirse önceki seçim, elle yapılan değişiklikler ve bekleyen istek korunur. Onaylanan seçim değişimi eski yanıtı geçersiz kılar.

## Doğrulama

222/222 sunucu testi, 156/156 arayüz testi, ana JavaScript sözdizimi, fark biçimi ve canlı tabandan bütün aralığı kapsayan kural kapısı geçti. Tam yama bağımsız temiz kopyada uygulanarak yukarıdaki kaynak ağacı birebir üretildi. Masaüstü/telefon/tablet tarayıcı ölçümleri yamanın içindeki validation/screens/v6283 ve v6284 kayıtlarındadır. Son seçim iptali düzeltmesi üretim iframe/sahne işleyicilerini bağlayan iki regresyonla doğrulandı.

Gerçek mikrofon, ücretli sağlayıcı ve OAuth kabulü yerel örnek yanıtlarla doğrulanmış sayılmaz. Mevcut Sesle yaz → ortak mesaj kutusu → Tasarım isteği yolu korunur; sürekli sesli oturum eklenmedi. Bu taslağın CI sonucu yeni kaynak kodun CI sonucu değildir.

## Uygulama

Yamayı ayrı bir dosyaya indirin ve belirtilen tabandan oluşturulmuş temiz bir geliştirme dalında uygulayın:

```sh
git apply --check /absolute/path/changes.patch
git apply --index /absolute/path/changes.patch
git write-tree
```

Son komut tam olarak b801342f5afe1681e15763888e9174f369090f3c döndürmelidir. Kaynak uygulandıktan sonra gerçek geliştirme PR'si üzerinde Node 22 testleri ve kural kapısı çalıştırılmalı, ardından develop → main yayın akışı ve canlı site/API sürüm eşleşmesi doğrulanmalıdır. Geçici aktarım dosyaları üretim paketine dahil edilmemelidir.
