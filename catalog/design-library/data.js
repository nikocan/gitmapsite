export const evidence = [
 ["Similarweb · Ekim 2026 web ziyaretleri","https://www.similarweb.com/blog/research/market-research/most-visited-websites/"],
 ["Appfigures · Dünya genelinde mobil indirmeler","https://appfigures.com/reports/leaderboards"],
 ["Sensor Tower · State of Mobile 2026","https://sensortower.com/state-of-mobile-2026"]
];

export const techniques = {
 components:["Bileşen ve klavye odağı","shadcn/ui","https://github.com/shadcn-ui/ui"],
 motion:["Anlaşılır ekran geçişleri","ScrollCraft","https://github.com/nateherkai/scroll-craft"],
 feedback:["İşleme özel mikro etkileşim","React Bits","https://github.com/DavidHDev/react-bits"],
 commerce:["Ürün, sepet ve toplam","Vercel Commerce","https://github.com/vercel/commerce"],
 story:["İçerik ve sayfa hiyerarşisi","AstroWind","https://github.com/onwidget/astrowind"],
 video:["Video anlatımı ve sahne planı","YouTube incelemesi","https://youtu.be/IruoJzq3VKo"]
};

// 10 özgün yerleşim arketipi (her kategori için 1 temsilci örnek).
const collections = [
 ["threads","İletişim","app","Sohbetler","Sohbet","Gönder","Mesajın",["components","feedback"],`
WhatsApp|whatsapp.com|Cep Postası|Mahalle sohbetlerini tek yerde takip et.|Mahalle pazarı~Cumartesi tezgâhı için hazırlık;Apartman ekibi~Ortak alan duyuruları;Bisiklet grubu~Pazar sürüş rotası
`],
 ["feed","Sosyal ve topluluk","app","Akış","Gönderi","Tepki ver","Yeni paylaşım",["motion","feedback"],`
Instagram|instagram.com|Işık Arşivi|Mahallende üretilen işleri görsel bir akışta keşfet.|Gölge etüdü~Mimarlık atölyesinden yeni kare;Sabah kahvesi~Bir fincanın kavrum hikâyesi;Atölye masası~Ahşap işçiliğinde ilk deneme
`],
 ["media","Medya ve yayın","web","İçerikler","İçerik","Kuyruğa ekle","",["video","story"],`
YouTube|youtube.com|Atölye Perdesi|Üretim derslerinden izleme sırası kur.|Bir odanın ışığı~Doğal ışık deneyi;Tek kare öykü~Sahne kurma rehberi;Malzeme günlüğü~Taş ve ahşap incelemesi
`],
 ["commerce","Alışveriş","web","Ürünler","Ürün","Sepete ekle","",["commerce","feedback"],`
Amazon|amazon.com|Atölye Deposu|Küçük atölye için malzemeleri karşılaştır ve sepet oluştur.|Masa lambası~Ayarlanabilir sıcak ışık;Deri çanta~El yapımı günlük çanta;Yün örtü~Dokuma çalışma örtüsü
`],
 ["booking","Seyahat ve rezervasyon","web","Seçenekler","Yer ve hizmet","Saat ayır","Ziyaretçi adı",["components","feedback"],`
Booking.com|booking.com|Kıyı Konak|Kıyı odalarını karşılaştır ve ziyaret için saat seç.|Taş oda~Avluya açılan giriş;Bahçe odası~Sessiz kahvaltı köşesi;Üst kat~Gün batımı manzarası
`],
 ["board","İş ve üretkenlik","app","İş panosu","Görev","İlerlet","Yeni iş",["components","feedback"],`
Notion|notion.com|Atölye Dosyası|İşleri durumlarına göre takip et.|Ölçüleri toparla~İç mekân projesi;Kapağı denetle~İlk baskı hazırlığı;Sunumu gönder~Müşteri değerlendirmesi
`],
 ["learn","Eğitim ve bilgi","web","Dersler","Ders","Dersi tamamla","",["components","story"],`
Duolingo|duolingo.com|Dilde Üç Adım|Günlük Türkçe anlatım için üç kısa alıştırma yap.|Selamlaşma~İlk konuşmayı açma;Yön sorma~Basit yön tarifi;Randevu saati~Zaman ifadeleri
`],
 ["studio","Tasarım ve yaratıcı araçlar","app","Tuval","Sahne","Düzeni kaydet","",["motion","video"],`
Canva|canva.com|Afiş Masası|Bir atölye etkinliği için sahne düzeni dene.|Tadım günü~Kahve odaklı duyuru;Mekân sergisi~Işık ve taş sergisi;Üretim buluşması~Açık stüdyo
`],
 ["ledger","Finans ve yönetim","web","Hareketler","Kayıt","İşaretle","Yeni kayıt",["components","feedback"],`
PayPal|paypal.com|Atölye Kasası|Bir atölyenin örnek tahsilat ve giderlerini takip et.|İlk tahsilat~Ürün işi;Nakliye~Yerel teslimat;Malzeme gideri~Yedek stok
`],
 ["notes","Yapay zekâ ve geliştirici","app","Çalışma alanı","Belge","Notu kaydet","Çalışma notu",["components","story"],`
ChatGPT|chatgpt.com|Fikir Masası|Bir projeyi araştırma, taslak ve kontrol notlarına ayır.|Araştırma~Sorulacak üç soru;Taslak~İlk içerik düzeni;Kontrol~Teslimden önce doğrula
`]
];

const assetSets = {
 feed:["art/mihenk-architecture.webp","art/kavurma.webp","art/fotostudyo.webp"],
 media:["art/fotostudyo.webp","art/mihenk-architecture.webp","art/konak.webp"],
 commerce:["art/forma-lamp.webp","art/forma-bag.webp","art/forma-throw.webp","art/forma-mug.webp","art/forma-sneaker.webp","art/forma-duffel.webp"],
 booking:["art/konak.webp","art/avlu-dining.webp","art/mihenk-architecture.webp"],
 studio:["art/mihenk-architecture.webp","art/forma-bag.webp","art/avlu-dining.webp"]
};
const accents = ["#ad3c38","#135b70","#4d3db0","#3a623e","#72543e","#963d6f","#345397","#875022","#29634f","#6d4684"];
const palettes = {
 threads:["#eaf2f4","#132a36"], feed:["#faf4e9","#2a2318"], media:["#172238","#f4f6fb"],
 commerce:["#fffcf3","#241f15"], booking:["#f0e8df","#2e221b"], board:["#e9effa","#1c2741"],
 learn:["#f4ecff","#2c1e42"], studio:["#22242b","#f6f0e9"], ledger:["#e8f1ee","#152d23"], notes:["#f8f5ed","#28251b"]
};
const slug = value => value.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
export const shelves = collections.map(([layout,label])=>({layout,label}));
const groupedExamples = collections.map(([layout,category,kind,browse,subject,action,field,skills,rows])=>
 rows.trim().split("\n").map((row,index)=>{
  const [reference,domain,name,description,entries]=row.split("|");
  const assets=assetSets[layout];
  const [base,text]=palettes[layout];
  return {id:slug(reference),reference,url:"https://"+domain,domain,name,description,layout,category,kind,browse,subject,action,field,skills,
   accent:accents[index],background:base,text,
   entries:entries.split(";").map((entry,position)=>{
    const [title,detail]=entry.split("~");
    return {title,detail,art:assets?.[(position+(layout==="commerce"?index*2:0))%assets.length],value:[240,480,760][(position+index)%3]};
   })};
 }));

export const designExamples = groupedExamples[0].flatMap((_,index)=>groupedExamples.map(group=>group[index]));
