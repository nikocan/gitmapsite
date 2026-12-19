(function () {
"use strict";
const themes = `
Yörünge 0b1232 80bcff orb|Sesinle başla|Günümü özetle|Görevlerimi sırala
Prizma fff1f5 a62568 prism|Fikirlerini şekillendir|Üç fikir üret|Bir taslak çıkar
Gelgit 06282c 65efdb wave|Sesi yakala|Son konuşmayı özetle|Notlarımı düzenle
Halka eff5ff 224cc7 ring|Eller serbest|Gündemi oku|Hatırlatma hazırla
Atlas 081e20 7cf2ac globe|Dünya saati|Saatleri karşılaştır|Toplantı öner
Piko eef0ff 4645c0 bot|Merhaba, tanışalım|Bana yol göster|Bir plan yap
Arı fff5df 924413 bee|Bugün ne öğrenelim?|Ders öner|Kısa sınav hazırla
Mimo 2d1949 efbcff fur|Nasıl hissediyorsun?|Günlük yazalım|Haftamı özetle
Kaptan e4f3ff 005cac space|Keşfe hazır mısın?|İlk adımı göster|Araçları tanıt
Ada e8f3eb 256349 face|Görüşme provası|Mülakat başlat|Yanıtımı değerlendir
Filiz f0f7e4 366523 leaf|Bir adım daha|Alışkanlık planla|İlerlemeyi incele
Bulut e7f6ff 125990 cloud|Gökyüzü bugün|Hava durumunu sor|Gezi planla
Kristal 151324 c5a8ff prism|Sistem görünümü|Servisleri listele|Uyarıları incele
Sarmal f6f1ff 6738ac spiral|Birlikte konuşalım|İngilizce pratik yap|Telaffuz çalış
Küp 0b2338 6be0fa cube|Projelerim|Proje planla|Aşamaları göster
Defter f9f6ed 44623d list|Bugün ne yapalım?|Planımı çıkar|Notları toparla
Mektup fcf1ea 973e31 inbox|Gelen kutusu|Postamı özetle|Yanıt taslağı yaz
Fısıltı ecf4fc 2755a4 wave|Seni dinliyorum|Fikir ver|Metni özetle
Kaynak f1f5ff 2343ac list|Araştırma masası|Kaynakları bul|Bulguları karşılaştır
Akış 151921 ffb078 news|Günün akışı|Haberleri derle|Öne çıkanları oku
Cep e9faf4 086747 chat|Konuşmalar|Kaldığımız yerden|Not al
Odak fff4ed b73721 timer|Tek işe odaklan|25 dakikayı planla|Molamı düzenle
Takvim f1edff 5d36aa week|Haftam|Boş saatleri bul|Görüşme planla
Arşiv 101e36 85bdff tiles|Dosyalarım|Dosya bul|Klasör öner
Rota f1f8fc 025b9d map|Sıradaki durak|Rota oluştur|Mesafeyi hesapla
Pusula eff4ff 1b48bb chart|Satış özeti|Satışları incele|Teklif hazırla
Kasa 0b211b 64edac ledger|Nakit akışı|Gelirleri listele|Giderleri karşılaştır
Depo fff5ed ad4509 bars|Stok kontrolü|Azalan stokları bul|Sipariş taslağı çıkar
Ekip f5f2ff 6438bd board|Ekip panosu|İşleri sırala|Görev öner
Nabız 171823 ff9398 wave|Servis durumu|Kesintileri sırala|Hataları grupla
Vitrin f9eee5 80402a shop|Senin için seçtik|Ürünleri kıyasla|İçerikleri açıkla
Destek e5f9fa 006663 inbox|Destek masası|Talepleri sırala|Yanıt öner
Sevkiyat 112842 7eddfb list|Gönderiler|Kargoları kontrol et|Gecikmeleri bul
Ajanda fff0ef ab3841 chat|Toplantı kayıtları|Kararları çıkar|Tutanak hazırla
Portföy 311934 f1acfa ring|Varlık dağılımı|Dağılımı göster|Değişimi özetle
Saha ebf6ff 135995 map|Ziyaretlerim|Günü planla|Ziyaret notu yaz
Tuval 20182f d9acff art|Tasarım alanı|Afiş tasarla|Renk paleti öner
Kurgu 1c1924 c6a3ff film|Kurgu masası|Sahne planla|Altyazı hazırla
Seslik 221c18 ffb071 bars|Ses stüdyosu|Kayıt planla|Sesleri karşılaştır
Kod 151d27 81e6c0 code|Çalışma alanı|Kodu incele|Test öner
Bağ f0f6ff 2c51af flow|İş akışları|Akış tasarla|Adımları kontrol et
Sahne 1c2131 c6b5ff spiral|3B stüdyo|Model öner|Işığı ayarla
Karo fbf6e9 153cac tiles|Ne üretelim?|Metin yaz|Görsel tasarla
Piksel 251849 f5b0fa pixel|Yeni görev|Karakter yarat|Hikâye yaz
Cam 1d3351 98e1ff tiles|Kişisel alanım|Panoyu düzenle|Kısayol öner
Gazete f6f1e6 4d3827 news|Sabah baskısı|Manşetleri getir|Kaynakları aç
Mürekkep f9f7f2 943a30 ink|Bir sayfa aç|Yazmaya başla|Yazımı düzenle
Neon 051f2a 62f6f6 radar|Kontrol merkezi|Durumu özetle|Rapor hazırla
Erişim ffffff 102461 tiles|Nasıl yardımcı olayım?|Bilgi al|Görev planla
Bileşim f5f3ff 592cc4 palette|Kendi stilini seç|Tema öner|Arayüz tasarla
`.trim().split("\n").map((row,i)=>{
  const [spec,title,...actions]=row.split("|");
  const [name,bg,accent,kind]=spec.split(" ");
  return {id:i+1,name,bg:"#"+bg,accent:"#"+accent,kind,title,actions,dark:parseInt(bg.slice(0,2),16)<100};
});
const css=`
:host{display:block;min-width:0;font:15px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
*{box-sizing:border-box;min-width:0}button,select{font:inherit;color:inherit;cursor:pointer;border:none;min-height:44px;padding:10px 13px;border-radius:var(--r);background:var(--card);overflow-wrap:anywhere}
button:focus-visible,select:focus-visible{outline:3px solid var(--a);outline-offset:-3px}
section{color:var(--ink);background:radial-gradient(ellipse at 98% 0%,color-mix(in srgb,var(--a) 13%,transparent),transparent 55%),var(--bg);padding:18px clamp(13px,5%,26px);display:flex;flex-direction:column;gap:15px;min-height:100%;overflow-wrap:anywhere}
header,footer,.pair,.line{display:flex;align-items:center;gap:9px;justify-content:space-between}header b{font-size:19px;letter-spacing:-.6px}header svg{color:var(--a);vertical-align:middle;margin-right:7px}
small{display:block;font:600 11px/1.4 system-ui;letter-spacing:1.1px;color:var(--a);text-transform:uppercase}h2{font-size:clamp(24px,7vw,34px);letter-spacing:-.04em;line-height:1.08;margin:7px 0 0}
canvas,.hero{display:block;width:100%;height:auto;max-height:210px;object-fit:contain}
.pair{align-items:stretch}.pair button{flex:1;text-align:left;font-weight:550;display:flex;flex-direction:column;gap:8px;justify-content:space-between}.pair svg,.line svg{color:var(--a)}
.line{width:100%;text-align:left;border-bottom:1px solid color-mix(in srgb,var(--ink) 12%,transparent);border-radius:0;background:none;padding:11px 3px}.line span{flex:1}.group{padding:5px 14px;background:var(--card);border-radius:var(--r)}.line:last-child{border:0}
footer{margin-top:auto;position:sticky;bottom:0;padding:8px 0 max(9px,env(safe-area-inset-bottom));background:var(--bg)}footer button:first-child{flex:1;display:flex;align-items:center;justify-content:space-between;text-align:left}.main{background:var(--a);color:var(--bg);font-weight:650}
button svg{flex:none;display:block}.big button{font-weight:700;font-size:18px;border:2px solid currentColor}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:0;background:none}.grid .line{background:var(--card);border:0;border-radius:var(--r);padding:14px 9px;align-items:flex-start;flex-direction:column}.glass button:not(.main){box-shadow:inset 0 0 0 1px #ffffff38;background:#ffffff15}.paper h2{font:600 32px/1.07 Georgia,serif}.paper .group{background:transparent;padding:0}.center h2,.center small{text-align:center}.board .line{background:var(--card);border-radius:10px;margin:6px 0;padding:10px}.board{padding:0;background:none}.board .line:nth-child(odd){background:color-mix(in srgb,var(--a) 10%,var(--bg))}.chat .line{border-radius:17px 17px 17px 2px;background:var(--card);padding:12px;margin:6px 0;width:90%}.chat .line:nth-child(even){margin-left:auto;border-radius:17px 17px 2px 17px}
@media(prefers-reduced-motion:no-preference){.float{animation:drift 4s ease-in-out infinite alternate}@keyframes drift{to{transform:translateY(-6px)}}}
`;
const paths=[
"M12 2L15 9L22 12L15 15L12 22L9 15L2 12L9 9Z",
"M4 5H20V17H10L4 21Z",
"M4 4H10V10H4ZM14 4H20V10H14ZM4 14H10V20H4ZM14 14H20V20H14Z",
"M9 6A3 3 0 0 1 15 6V11A3 3 0 0 1 9 11ZM5 10A7 7 0 0 0 19 10M12 17V21M8 21H16",
"M4 12H20M14 6L20 12L14 18",
"M3 18L9 12L13 15L21 5M14 5H21V12",
"M4 7H20M4 12H16M4 17H12",
"M3 12H6L9 4L14 20L17 12H21"
];
function icon(i,t){
  return '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(t.id===49?2.6:t.id%2?1.7:2)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[i]+'"/></svg>';
}
function hero(t){
  const k=t.kind;
  if(["orb","prism","ring","globe","spiral","cube","wave","radar"].includes(k)) return '<canvas width="660" height="350" aria-hidden="true"></canvas>';
  let s="";
  if(t.id>=6&&t.id<=12){
    const extra={
      bot:'<rect x="91" y="36" width="148" height="94" rx="44" fill="url(#g)"/><rect x="105" y="49" width="120" height="67" rx="33" fill="#16213f"/>',
      bee:'<g fill="#fff" stroke="#d4c5a1"><ellipse cx="96" cy="79" rx="31" ry="49"/><ellipse cx="234" cy="79" rx="31" ry="49"/></g><circle cx="165" cy="84" r="66" fill="#ffbe55"/><path d="M128 34L115 12M202 34L215 12" stroke="#523018" stroke-width="6"/>',
      fur:'<circle cx="165" cy="84" r="64" fill="#8453b8" stroke="#ac77ec" stroke-width="10" stroke-dasharray="2 3"/>',
      space:'<circle cx="165" cy="83" r="70" fill="url(#g)"/><circle cx="165" cy="82" r="55" fill="#152d5a"/><path d="M129 65Q144 36 176 42" stroke="white" opacity=".4" fill="none" stroke-width="6"/>',
      face:'<path d="M102 134Q91 8 165 9Q238 8 230 134Z" fill="#51342b"/><ellipse cx="165" cy="85" rx="46" ry="55" fill="#f6c8aa"/><path d="M112 74Q116 8 174 22Q210 28 217 69Q174 55 166 39Q150 66 112 74" fill="#51342b"/>',
      leaf:'<path d="M165 72Q95 77 98 21Q158 20 165 72Q166 5 228 11Q228 70 165 72" fill="#60a950"/><path d="M109 66H221L204 146H126Z" fill="#d88556"/>',
      cloud:'<g fill="white"><circle cx="160" cy="69" r="55"/><rect x="65" y="55" width="200" height="78" rx="39"/></g>'
    };
    const y=k==="leaf"?99:82;
    s='<g class="float">'+extra[k]+'<g fill="'+(["bot","space","fur"].includes(k)?"#83f5ff":"#352724")+'"><rect x="141" y="'+(y-8)+'" width="8" height="16" rx="4"/><rect x="181" y="'+(y-8)+'" width="8" height="16" rx="4"/><path d="M155 '+(y+14)+'q10 15 20 0Z"/></g></g>';
  }else if(["bars","ledger","chart"].includes(k)){
    s=Array.from({length:16},(_,i)=>'<rect x="'+(8+i*20)+'" y="'+(146-(i*37%96+i*2))+'" width="13" height="'+(i*37%96+i*2)+'" rx="5" opacity="'+(.33+i/24)+'"/>').join("");
    if(k==="chart")s+='<path d="M6 128L67 90L108 110L186 65L225 82L315 20" stroke="currentColor" stroke-width="4" fill="none"/>';
  }else if(k==="map"||k==="flow"){
    s='<path d="M10 20L300 145M-5 100L280 0M85 0L40 160M200 0L150 160M300 0L248 160" stroke="currentColor" stroke-width="11" opacity=".09"/><path d="M40 130H112V61H211V98H285V28" stroke="currentColor" stroke-width="4" stroke-dasharray="7 4" fill="none"/>'+[[40,130],[112,61],[211,98],[285,28]].map(([x,y])=>'<rect x="'+(x-12)+'" y="'+(y-12)+'" width="24" height="24" rx="'+(k==="map"?12:5)+'"/>').join("");
  }else if(k==="shop") s='<g fill="url(#g)"><rect x="124" y="40" width="85" height="108" rx="15"/><rect x="140" y="12" width="53" height="33" rx="5"/><rect x="51" y="92" width="85" height="56" rx="12"/><rect x="216" y="59" width="42" height="89" rx="17"/></g><path d="M133 97H198" stroke="white" stroke-width="24"/>';
  else if(k==="week"||k==="palette"||k==="pixel")s=Array.from({length:21},(_,i)=>'<rect x="'+(10+i%7*45)+'" y="'+(12+Math.floor(i/7)*46)+'" width="37" height="37" rx="'+(k==="pixel"?0:10)+'" fill="'+(k==="palette"?'hsl('+i*17+' 62% 60%)':'currentColor')+'" opacity="'+(.17+(i*13%20)/25)+'"/>').join("");
  else if(k==="art"||k==="film"||k==="news")s='<rect x="4" y="5" width="322" height="150" rx="15" fill="url(#g)"/><circle cx="229" cy="53" r="27" fill="white"/><path d="M4 132L80 45L180 145L243 92L325 150H4Z" opacity=".7"/>';
  else if(k==="code")s='<path d="M130 40L79 80L130 120M200 40L251 80L200 120M181 18L149 142" fill="none" stroke="currentColor" stroke-width="12"/>';
  else if(k==="timer"||k==="ink")s='<circle cx="165" cy="80" r="67" fill="none" stroke="currentColor" stroke-width="10" stroke-dasharray="372 50"/><circle cx="165" cy="80" r="49" opacity=".1"/>';
  return s?'<svg class="hero" aria-hidden="true" viewBox="0 0 330 165" style="color:var(--a)" fill="currentColor"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="white"/><stop offset="1" stop-color="currentColor"/></linearGradient></defs>'+s+'</svg>':"";
}
function animate(canvas,t){
  const g=canvas.getContext("2d");
  if(!g)return;
  const still=window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  let tick=0,frame=0,angle=0;
  function paint(){
    g.clearRect(0,0,660,350);
    g.fillStyle=t.accent;
    const {cos,sin}=Math,A=tick*.15+angle;
    for(let i=0;i<1850;i++){
      const u=i*2.39996,v=i/925-1,r=Math.sqrt(1-v*v),k=i%3;
      let x=r*cos(u),y=v,z=r*sin(u);
      switch(t.kind){
        case "wave":x=(i%74/37-1)*2;z=(i%25/12-1)*.65;y=.49*sin(x*4+z*3-tick*2)*cos(z+tick);break;
        case "spiral":x=.66*cos(v*5+tick+.6*sin(u));z=.66*sin(v*5+tick+.6*sin(u));break;
        case "cube":x=(i%25/24-.5)*1.48;z=(Math.floor(i/25)%24/23-.5)*1.48;y=(Math.floor(i/625)-1)*.62+z*.32;break;
        case "ring":case "radar":x=(.5+k*.23)*cos(u);y=(.5+k*.23)*sin(u)*cos(k*.41+tick);z=sin(u)*sin(k*.41+tick);break;
        case "globe":if(sin(x*10)+cos(y*11)+sin(8*z)<.45&&i%5)continue;break;
        case "prism":{const q=(i%37)/37,w=Math.floor(i/37)*Math.PI/2,h=1-Math.abs(v);x=h*(cos(w)*(1-q)-sin(w)*q);z=h*(sin(w)*(1-q)+cos(w)*q);break}
        default:x*=1+.07*cos(v*8+tick);z*=1+.07*cos(v*8+tick);
      }
      const a=t.kind==="wave"?angle:A,depth=x*sin(a)+z*cos(a),scale=605/(4.5-depth);
      g.globalAlpha=Math.min(1,Math.max(.14,.58+.4*depth));
      g.fillRect(330+(x*cos(a)-z*sin(a))*scale,175+y*scale,3+depth,3+depth);
    }
  }
  canvas.onpointermove=e=>{if(e.buttons){angle+=e.movementX*.02;paint()}};
  function loop(){if(!canvas.isConnected)return;if(canvas.getClientRects().length){tick+=.018;paint()}frame=requestAnimationFrame(loop)}
  paint();if(!still)frame=requestAnimationFrame(loop);
  return ()=>cancelAnimationFrame(frame);
}
function mount(host,id,data={},run=()=>{}){
  const t=themes[id-1];if(!t)return;
  const root=host.shadowRoot||host.attachShadow({mode:"open"});
  host.stopTheme?.();
  const cls=[16,17,46,47].includes(id)?"paper":id===49?"big":id===45?"glass":id<=15?"center":"";
  const variant=["tiles","shop","palette"].includes(t.kind)?"grid":["board","ledger","chart","bars"].includes(t.kind)?"board":t.kind==="chat"?"chat":"";
  root.innerHTML='<style>'+css+'</style><section class="'+cls+'"><header><b></b><button type="button" data-act="menu">Uygulamalar</button></header><div><small></small><h2>'+t.title+'</h2></div>'+hero(t)+'<div class="pair"></div><div class="group '+variant+'"></div><footer><button type="button" data-act="chat">Mesaj yaz…'+icon(4,t)+'</button><button class="main" type="button" data-act="voice" aria-label="Sesli görüşme">'+icon(3,t)+'</button></footer></section>';
  const section=root.querySelector("section");
  for(const [key,value] of Object.entries({bg:t.bg,ink:t.dark?"#f6f8ff":"#142032",a:t.accent,card:t.dark?"#ffffff12":"#ffffffce",r:[43,44,46,49].includes(id)?"4px":id%2?"16px":"22px"}))section.style.setProperty("--"+key,value);
  const brand=root.querySelector("b");brand.innerHTML=icon(0,t);brand.append(data.agent?.name||"Oti");
  root.querySelector("small").textContent=String(id).padStart(2,"0")+" / "+t.name;
  function add(parent,label,action,n){
    const b=document.createElement("button");b.type="button";b.innerHTML=icon(n,t);
    const s=document.createElement("span");s.textContent=label;b.append(s);
    if(parent===".group")b.className="line";
    b.onclick=()=>run(action,label);root.querySelector(parent).append(b);
  }
  t.actions.forEach((a,i)=>add(".pair",a,"draft",i?6:id%3===0?5:0));
  for(const app of (data.linkedApps||[]).slice(0,3))add(".group",app.title,app.key,2);
  for(const m of (data.modules||[]).slice(0,3))add(".group",m.title,"mod:"+m.id,5);
  if(!data.linkedApps?.length&&!data.modules?.length)add(".group","Uygulama ve modüller","menu",2);
  add(".group","Posta · "+(data.mail?.unreadCount||0)+" okunmamış","posta",1);
  add(".group","Onaylar · "+(data.approvals?.length||0),"approvals",6);
  for(const b of root.querySelectorAll("[data-act]"))b.onclick=()=>run(b.dataset.act);
  const c=root.querySelector("canvas");host.stopTheme=c?animate(c,t):null;
}
window.GitmappPhoneThemes={themes,mount};
})();
