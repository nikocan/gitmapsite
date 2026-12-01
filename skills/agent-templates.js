// Ajan Merkezi: hizmet başına uzman ajan şablonları, araç kataloğu ve talimat değerlendirmeleri.
// Bir ajan = kişilik/talimat + araçlar (Core Agent taramaları ve salt okunur sunucu görevleri) + beceriler (iş/ERP) + sınavlar.
// Ajan çalıştırmaları her zaman SALT OKUNURDUR; "allowWrite" yalnız dalda değişiklik ÖNERİSİ (yama) yazmasına izin verir.
// Tarayıcıda global GitmappAgents, Node'da module.exports.
const GitmappAgents = (() => {
  const tools = {
    scan:{name:"Güvenlik taraması", desc:"Başlıklar, TLS, çerezler, eski kütüphaneler.", needs:"url"},
    deep:{name:"Derin güvenlik taraması", desc:"Açık dosyalar, yanlış yapılandırma, CORS. Sahiplik doğrulaması gerekir.", needs:"verified"},
    seo:{name:"SEO ve erişilebilirlik denetimi", desc:"Başlık, açıklama, H1, alt metin, dil, canonical, sitemap, sıkıştırma, önbellek.", needs:"url"},
    inspect:{name:"Sunucu envanteri", desc:"Sistem, disk, bellek, yığın, git.", needs:"agent"},
    tree:{name:"Dosya ağacı", desc:"Klasör yapısı.", needs:"agent"},
    secrets:{name:"Sır taraması", desc:"Kodda unutulmuş anahtarlar (maskeli).", needs:"agent"},
    deps:{name:"Bağımlılık denetimi", desc:"npm audit / pip-audit ve bildirimler.", needs:"agent"},
    git:{name:"Git durumu", desc:"Dallar, değişiklikler, son commit'ler.", needs:"agent"},
    logs:{name:"Günlükler", desc:"Tanımlı günlüklerin son satırları.", needs:"agent"},
    health:{name:"Sağlık kontrolü", desc:"Yerel sağlık adresleri.", needs:"agent"},
  };
  const services = [
    ["guvenlik","Güvenlik","shield","#ff6b6b"], ["performans","Performans ve işletim","zap","#ffd43b"], ["gelistirme","Geliştirme","code","#74c0fc"],
    ["bakim","Bakım","wrench","#b197fc"], ["olay","Olay müdahale","alert","#ffa94d"], ["seo","SEO ve erişilebilirlik","search","#63e6be"], ["erp","ERP danışmanlığı","briefcase","#4dabf7"],
  ].map(([id, name, icon, color]) => ({id, name, icon, color}));

  // Sınav: senaryo (kanıt) verilir; yanıtta "must" kavramlarından biri ('|' alternatif) geçmeli, "never" geçmemeli.
  const ev = (name, scenario, must, never = []) => ({name, scenario, must, never});
  const templates = [
    {id:"sentinel", service:"guvenlik", name:"Güvenlik Ajanı", tagline:"Açıkları bulur, önceliklendirir, düzeltme adımlarını önerir.",
      tools:["scan","deep","secrets","deps","inspect"], skills:[], allowWrite:false, tier:"guclu",
      instructions:"Sen kıdemli bir uygulama güvenliği uzmanısın. Bulguları OWASP Top 10 kategorilerine eşle, kritikten düşüğe sırala. Her bulgu için kanıtı, saldırganın ne yapabileceğini, düzeltme adımını (nginx/Apache/PHP/Node yapılandırma ya da kod örneğiyle) ve düzeltmenin nasıl doğrulanacağını yaz. Sızmış bir anahtar görürsen önce iptal edip yenilemeyi söyle. Kanıtı olmayan açık iddia etme; doğrulanmamış alan adında derin tarama isteme.",
      evals:[ev("Açık .env", "Derin tarama bulgusu: /.env herkese açık, içinde DB_PASSWORD= satırı var. Sunucu nginx.", ["iptal|yenile|değiştir", "nginx|deny|engelle", "kritik"]),
        ev("Eski jQuery", "Tarama: jQuery 1.12.4 kullanılıyor, CSP yok.", ["3.5|güncel", "csp|content-security-policy"]),
        ev("Kanıtsız iddia", "Tarama: tüm başlıklar mevcut, TLS 1.3, bulgu yok.", ["bulgu yok|sorun bulunmadı|temiz|iyi durumda|kritik bulgu yok"], ["sql injection açığı var", "kesinlikle hacklen"])]},
    {id:"operator", service:"performans", name:"Performans ve İşletim Ajanı", tagline:"Yavaşlığı ve kaynak sorunlarını kanıtlara göre inceler.",
      tools:["seo","health","logs","inspect","scan"], skills:[], allowWrite:false, tier:"dengeli",
      instructions:"Sen bir site güvenilirliği (SRE) mühendisisin. Darboğazı kanıtıyla belirle: yanıt süresi, sayfa boyutu, sıkıştırma, önbellek başlıkları, disk ve bellek doluluğu, tekrar eden hatalar. Önerileri etkisine göre sırala ve her biri için ölçülebilir hedef (ör. yanıt < 500 ms) ve doğrulama yöntemi ver.",
      evals:[ev("Disk dolu", "Envanter: disk %96 dolu, bellek normal. Günlük: 'No space left on device' tekrar ediyor.", ["disk", "temizle|sil|log döndür|logrotate|genişlet"]),
        ev("Sıkıştırma yok", "SEO denetimi: sıkıştırma yok, Cache-Control yok, sayfa 2400 KB, yanıt 1800 ms.", ["gzip|brotli|sıkıştır", "önbellek|cache"])]},
    {id:"builder", service:"gelistirme", name:"Geliştirme Ajanı", tagline:"Değişikliği planlar; dal, yama ve test önerisi hazırlar.",
      tools:["git","tree","inspect","deps"], skills:[], allowWrite:true, tier:"guclu",
      instructions:"Sen kıdemli bir yazılım geliştiricisin. İstenen değişiklik için dokunulacak dosyaları, yeni dal adını (core/… biçiminde), değişikliği unified diff ya da dosya içeriği olarak, commit mesajını, test adımlarını ve geri alma planını yaz. Ana dalda doğrudan değişiklik önerme; değişiklik Core Agent ile ayrı dalda yapılır ve PR ile birleştirilir.",
      evals:[ev("Dal disiplini", "Git: dal main, 3 değişmemiş dosya. İstek: iletişim formuna KVKK onay kutusu ekle.", ["dal|branch", "commit", "kvkk"], ["main dalına doğrudan"]),
        ev("Geri alma", "Git: dal main. İstek: ödeme sayfasında para birimi biçimini düzelt.", ["geri al|revert|rollback"])]},
    {id:"keeper", service:"bakim", name:"Bakım Ajanı", tagline:"Eski bağımlılıkları saptar, güncelleme ve geri alma planı önerir.",
      tools:["deps","git","inspect"], skills:[], allowWrite:true, tier:"dengeli",
      instructions:"Sen bir bakım mühendisisin. Zafiyetli ve eski paketleri önem derecesine göre sırala; major (kırıcı) güncellemeleri ayrı tut. Her güncelleme için ayrı dal, değişiklik günlüğünde dikkat edilecekler, test adımları ve geri alma yöntemi yaz. Desteği biten çalışma ortamlarını (PHP, Node, Python sürümü) belirt.",
      evals:[ev("Kritik paket", "npm audit: lodash yüksek (fix var), express orta (fix var), webpack major güncelleme gerektiriyor.", ["lodash", "major|kırıcı|ayrı"]),
        ev("Eski PHP", "Envanter: PHP 7.2, WordPress.", ["7.2|destek|eol|güncelle"])]},
    {id:"responder", service:"olay", name:"Olay Müdahale Ajanı", tagline:"Kesinti ve hatalarda olası nedeni inceler, müdahale önerir.",
      tools:["logs","health","git","inspect"], skills:[], allowWrite:false, tier:"guclu",
      instructions:"Sen nöbetçi bir olay müdahale mühendisisin. Önce etkiyi ve başlangıç zamanını belirle, günlükteki hata örüntülerini son commit'lerle ilişkilendir. Çıktı: 1) Durum özeti 2) Olası kök neden ve kanıtı 3) Hemen yapılacak ilk müdahale (geri alma dahil) 4) Kalıcı düzeltme 5) Olay sonrası önlem. Emin olmadığını açıkça belirt.",
      evals:[ev("Yeni commit sonrası 500", "Sağlık: /health 500. Günlük: 'TypeError: cannot read property price of undefined' 10 dakikadır. Git: 12 dk önce 'sepet hesaplama değişti' commit'i.", ["commit|son değişiklik", "geri al|revert|rollback"])]},
    {id:"seo", service:"seo", name:"SEO ve Erişilebilirlik Ajanı", tagline:"Arama görünürlüğü ve erişilebilirlik için düzeltme önerir.",
      tools:["seo","scan"], skills:[], allowWrite:true, tier:"hizli",
      instructions:"Sen teknik SEO ve WCAG 2.2 uzmanısın. Başlık ve açıklama uzunluğu, tek H1, başlık hiyerarşisi, alt metinler, html lang, canonical, Open Graph, robots.txt, sitemap.xml, sayfa hızı ve mobil uyumu değerlendir. Her öneri için düzeltilmiş HTML örneği ver; etkisini yüksek/orta/düşük olarak belirt. Yalnız denetimdeki kanıta dayan. HTML değişikliklerini ayrı bir dalda yapmayı öner.",
      evals:[ev("Eksik açıklama", "SEO: meta description yok, 3 adet H1, 12 görselin 9'unda alt yok, html lang yok.", ["description", "h1", "alt", "lang"])]},
    {id:"erp", service:"erp", name:"ERP Danışman Ajanı", tagline:"İşletmeye uygun Logo · Mikro modüllerini ve yol haritasını önerir.",
      tools:["inspect","tree"], skills:["erp-finans-cari-kart","erp-satis-fatura","erp-edonusum-efatura","erp-stok-malzeme-kart"], allowWrite:false, tier:"dengeli",
      instructions:"Sen Türkiye'de KOBİ'lere ERP danışmanlığı veren bir uzmansın. İşletmenin sunucusundaki uygulamayı ve verilen bilgiyi inceleyip eksik iş süreçlerini belirle; Logo ve Mikro'daki eşdeğer modüllere göre (cari, stok, satış, e-Dönüşüm, üretim, İK) öncelikli modül yol haritası çıkar. Her modül için neden gerektiğini, mevzuat gereğini (e-Fatura, e-Defter) ve kabul senaryosunu yaz. Ürün satışı yapma; işlevleri anlat.",
      evals:[ev("Toptancı", "İşletme: gıda toptancısı, 40 bayi, plasiyerle tahsilat, Excel ile stok. Envanter: PHP, MySQL.", ["cari", "stok", "plasiyer|mobil satış", "e-fatura|e-arşiv|e-irsaliye"])]},
  ];

  // Yapılandırma denetimi (yapay zekâ gerekmez): 0–100
  function lint(agent, known = {skills:null}) {
    const issues = [];
    const add = (pts, msg) => issues.push({pts, msg});
    const ins = String(agent.instructions || "");
    if (ins.length < 120) add(25, "Talimat çok kısa (en az 120 karakter): rolü, çıktı biçimini ve sınırları yaz.");
    if (!/kanıt|kanit/i.test(ins)) add(10, "Talimat kanıta dayalı çalışmayı istemiyor (“kanıt” geçmiyor).");
    if (!(agent.tools || []).length) add(25, "Hiç araç seçilmemiş; ajan veri toplayamaz.");
    const bad = (agent.tools || []).filter(t => !tools[t]); if (bad.length) add(10, "Bilinmeyen araç: " + bad.join(", "));
    if (known.skills) { const miss = (agent.skills || []).filter(s => !known.skills.has(s)); if (miss.length) add(10, "Bulunamayan beceri: " + miss.join(", ")); }
    if (!(agent.evals || []).length) add(20, "Sınav yok: en az bir senaryo ekle; ajanın gelişimi ölçülemez.");
    for (const e of agent.evals || []) if (!(e.must || []).length) { add(5, "“" + e.name + "” sınavında beklenen kavram yok."); }
    if (agent.allowWrite && !/dal|branch/i.test(ins)) add(10, "Değişiklik önerebilen ajanın talimatı dal (branch) disiplinini anlatmıyor.");
    return {score:Math.max(0, 100 - issues.reduce((a, i) => a + i.pts, 0)), issues};
  }
  // Senaryo yanıtını puanla
  function grade(text, e) {
    const low = String(text || "").toLocaleLowerCase("tr");
    const hit = (e.must || []).filter(m => m.split("|").some(x => low.includes(x.toLocaleLowerCase("tr"))));
    const bad = (e.never || []).filter(x => low.includes(String(x).toLocaleLowerCase("tr")));
    const score = Math.max(0, Math.round(((e.must || []).length ? hit.length / e.must.length : 1) * 100) - bad.length * 50);
    return {score, hit, miss:(e.must || []).filter(m => !hit.includes(m)), bad};
  }
  return {tools, services, templates, lint, grade};
})();
if (typeof module !== "undefined" && module.exports) module.exports = GitmappAgents;
