// Core Agent: bağlantı yöntemleri, görev kataloğu ve görev kitapları (playbook).
// Görev kitapları Core Agent'ın "eğitimi"dir: hangi görevleri hangi sırayla çalıştıracağını ve yapay zekânın
// sonuçları nasıl değerlendireceğini tarif eder. Tarayıcıda global GitmappCore, Node'da module.exports.
const GitmappCore = (() => {
  // Kolaylık: 1 (en kolay) – 5. needs: şirketten istenenler. gives: Core Agent'ın yapabildikleri.
  const methods = [
    {id:"gitmapp", name:"Gitmapp uygulaması", ease:1, icon:"apps", badge:"Kurulum yok",
      needs:"Uygulama Gitmapp'te yayında olmalı.", gives:"Canlı adres taraması, Stüdyo'da dal ve sürüm yönetimi, yapay zekâ analizi.",
      steps:["Projeni seç", "Tarama ve analizi başlat", "Değişiklikleri Stüdyo'da dalda yap"]},
    {id:"github", name:"GitHub deposu", ease:2, icon:"github", badge:"OAuth ile 1 dakika",
      needs:"GitHub hesabını Gitmapp'e bağla; depoda yazma yetkin olsun.", gives:"Dalları listeleme, yeni dal açma, son değişiklikler; birleştirme GitHub'da PR ile.",
      steps:["GitHub'ı bağla", "owner/depo adını yaz", "Dal aç ve geliştir"]},
    {id:"agent", name:"Core Agent bağlayıcı (Python)", ease:2, icon:"terminal", badge:"Kiralık sunucu için önerilen",
      needs:"Sunucuda Python 3.8+ ve dışarıya HTTPS (443). Port açmak, SSH anahtarı paylaşmak gerekmez.",
      gives:"Sunucu envanteri, dosya ağacı, sır taraması, bağımlılık denetimi, git dalları, günlükler, sağlık kontrolü; izin verilirse dosya düzenleme, commit, push ve tanımlı komutlar.",
      steps:["Tek dosyayı indir", "setup ile token ve klasörü kaydet", "run ile başlat (isteğe bağlı systemd)"]},
    {id:"panel", name:"Hosting paneli API'si", ease:3, icon:"server", badge:"Paylaşımlı hosting",
      needs:"cPanel API token (Manage API Tokens), Plesk REST anahtarı (yalnız yönetici) ya da Hostinger API anahtarı.",
      gives:"Alan adı, SSL, dosya ve veritabanı yönetimi panel izinleri ölçüsünde. Python yoksa ilk tercih.",
      steps:["Panelde sınırlı yetkili token oluştur", "Bağdaştırıcılar'a ekle", "Core Agent görevlerini panel üzerinden yürüt"]},
    {id:"url", name:"Yalnız web adresi", ease:1, icon:"globe", badge:"Erişim gerekmez",
      needs:"Herkese açık adres. Derin tarama için alan adı sahipliğini doğrula.",
      gives:"Güvenlik başlıkları, TLS, çerezler, eski kütüphaneler, karışık içerik; doğrulandıktan sonra açık dosya ve yanlış yapılandırma taraması.",
      steps:["Adresi gir", "Temel taramayı çalıştır", "Sahipliği doğrula, derin taramayı aç"]},
  ];

  // Bağlayıcı görevleri. write: sunucuda değişiklik yapar (onay + bağlayıcıda izin gerekir).
  const tasks = {
    inspect:{name:"Sunucu envanteri", desc:"İşletim sistemi, disk, bellek, yığın (Node/PHP/Python), git depoları ve araçlar.", icon:"server"},
    tree:{name:"Dosya ağacı", desc:"Kök klasörün 3 seviyelik yapısı (node_modules, .git vb. hariç).", icon:"folder"},
    secrets:{name:"Sır taraması", desc:"Kodda unutulmuş anahtar, şifre ve özel anahtarları bulur; değerleri maskeler.", icon:"key"},
    deps:{name:"Bağımlılık denetimi", desc:"package.json, requirements.txt, composer.json; varsa npm audit / pip-audit.", icon:"package"},
    git:{name:"Git durumu", desc:"Dal, değişen dosyalar, son commit'ler ve dallar.", icon:"branch"},
    logs:{name:"Günlükler", desc:"Yapılandırmada tanımlı günlük dosyalarının son satırları (sırlar maskelenir).", icon:"list"},
    health:{name:"Sağlık kontrolü", desc:"Yapılandırmadaki yerel sağlık adreslerine istek ve yanıt süresi.", icon:"zap"},
    read_file:{name:"Dosya oku", desc:"Kök klasördeki bir dosyayı okur; .env gibi sır dosyalarında yalnız anahtar adları döner.", icon:"file"},
    branch:{name:"Dal aç", desc:"Yeni bir git dalı oluşturur ve ona geçer.", icon:"branch", write:true},
    write_file:{name:"Dosya yaz", desc:"Dosyayı yedekleyip yazar; fark özetini döner.", icon:"edit", write:true},
    commit:{name:"Commit", desc:"Değişiklikleri geçerli dala commit eder (ana dala değil).", icon:"check", write:true},
    pull:{name:"Güncelle (pull)", desc:"git pull --ff-only.", icon:"download", write:true},
    push:{name:"Dalı gönder (push)", desc:"Geçerli korumasız dalı origin'e gönderir; bağlayıcıda allow_push gerekir.", icon:"send", write:true},
    run:{name:"Tanımlı komut", desc:"Sunucu sahibinin yapılandırmada tanımladığı komutu adıyla çalıştırır (ör. restart, build).", icon:"terminal", write:true},
  };

  // Görev kitapları: Core Agent'ın eğitim müfredatı
  const playbooks = [
    {id:"kesif", name:"İlk keşif", cat:"Analiz", tasks:["inspect","tree","git","deps"], scan:true,
      desc:"Sunucuyu ve uygulamayı tanı: yığın, klasörler, dallar, bağımlılıklar ve canlı adres.",
      ai:"Uygulamanın mimarisini, çalıştığı yığını, dağıtım biçimini ve risk alanlarını özetle. Bilinmeyenleri ve sonraki adımda çalıştırılacak görevleri listele."},
    {id:"guvenlik", name:"Güvenlik denetimi", cat:"Güvenlik", tasks:["secrets","deps","inspect"], scan:true, deep:true,
      desc:"Açıkları bul: güvenlik başlıkları, TLS, açık dosyalar, sızmış sırlar ve zafiyetli paketler.",
      ai:"Bulguları OWASP Top 10 kategorilerine eşle, kritikten düşüğe sırala. Her bulgu için kanıtı, etkisini, düzeltme adımını (kod/yapılandırma örneğiyle) ve doğrulama yöntemini yaz. Kanıtı olmayan iddiada bulunma."},
    {id:"performans", name:"Performans ve sağlık", cat:"İşletim", tasks:["health","logs","inspect"], scan:true,
      desc:"Yanıt süresi, sunucu kaynakları, hata günlükleri ve önbellekleme başlıkları.",
      ai:"Darboğazı kanıtlarıyla belirle: disk/bellek, yavaş yanıt, tekrar eden hata. Önbellek, sıkıştırma ve kaynak önerilerini öncelik sırasıyla ver."},
    {id:"hata", name:"Hata ayıklama", cat:"İşletim", tasks:["logs","health","git"], scan:false,
      desc:"Son değişiklikler ile günlükteki hataları eşleştir.",
      ai:"Günlükteki hata örüntülerini son commit'lerle ilişkilendir. Olası kök nedeni, kanıtı, geçici çözümü ve kalıcı düzeltmeyi yaz; emin olmadığını açıkça belirt."},
    {id:"bagimlilik", name:"Bağımlılık bakımı", cat:"Geliştirme", tasks:["deps","git"], scan:false,
      desc:"Eski ve zafiyetli paketleri bul, güncelleme planı çıkar.",
      ai:"Zafiyetli paketleri önem derecesine göre sırala; kırıcı (major) güncellemeleri ayrı tut. Güncellemeyi ayrı bir dalda yapmayı ve test adımlarını öner."},
    {id:"dal", name:"Dalda geliştirme", cat:"Geliştirme", tasks:["git","tree"], scan:false,
      desc:"Canlıya dokunmadan yeni dalda değişiklik: dal aç → dosya düzenle → commit → push → PR.",
      ai:"İstenen değişiklik için dokunulacak dosyaları, dal adını, commit mesajını ve geri alma planını öner. Ana dalda doğrudan değişiklik önerme."},
  ];

  const SEV = [["kritik","Kritik",25],["yuksek","Yüksek",12],["orta","Orta",6],["dusuk","Düşük",2],["bilgi","Bilgi",0]];
  return {methods, tasks, playbooks, SEV};
})();
if (typeof module !== "undefined" && module.exports) module.exports = GitmappCore;
