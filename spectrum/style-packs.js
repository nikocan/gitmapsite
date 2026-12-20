/* Gitmapp Stil Paketleri | Keşfet'te seçilen görsel dilin tokenları, kuralları ve çalışan mobil demosu.
   Demolar yalnız yerel örnek veri kullanır: ağ, depolama ve dış betik yoktur. */
(function(root){
'use strict';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);

const packs=[
 {key:'limon',name:'Limon Fintech',brand:'Pulso',sector:'Finans',accent:'#ffe04a',cover:'brand/style-packs/limon-fintech.webp',
  summary:'Limon sarısı zemin, beyaz kartlar ve büyük rakamlar. Harcama, abonelik ve cüzdan uygulamaları için.',
  features:['Harcama özeti','Abonelikler','Sanal kart','Kullanım grafiği'],
  tokens:{bg:'#ffe04a',surface:'#fafaf7',card:'#ffffff',ink:'#141414',muted:'#5f5d55',accent:'#141414',accentInk:'#ffffff',
   highlight:['#e58bf0','#f0703a','#7bd9a0'],radiusCard:'22px',radiusPill:'999px',font:'Inter Display / Inter',
   type:'Rakamlar 44–48px kalın (-1.5px harf aralığı), başlıklar 17–20px yarı kalın, etiketler 12–13px',shadow:'yumuşak, sarıya kayan gölge; cam kart %55 beyaz + 20px bulanıklık'},
  rules:['Zemin tek ve cesur sarı; uygulama yüzeyi kırık beyaz, kartlar saf beyaz.','Ekranın kahramanı tek büyük rakam olsun.','Seçili durum siyah dolgu, diğerleri ince çizgili hap düğme.','Liste satırları 46px yumuşak kare ikon + ad + tutar; renkli ikon zeminleri pastel.','Grafikler pembe/turuncu çift çubuk, yuvarlak uçlu.','Koyu kart (antrasit gradyan) yalnız tek vurgu öğesi olarak.']},
 {key:'mavi',name:'Cam Mavi Yatırım',brand:'Fraksa',sector:'Finans',accent:'#3263de',cover:'brand/style-packs/cam-mavi-yatirim.webp',
  summary:'Mavi gradyan üzerinde buzlu cam kartlar, donut portföy ve ilerleme çubukları. Yatırım ve varlık uygulamaları için.',
  features:['Varlık vitrini','Portföy donutu','Emir defteri','Fonlama ilerlemesi'],
  tokens:{bg:'linear-gradient(180deg,#3263de,#2a54cf)',surface:'#2a54cf',card:'rgba(255,255,255,.16)',ink:'#ffffff',muted:'#dbe4ff',accent:'#9ef07a',accentInk:'#10235f',
   highlight:['#f7c65a','#f07a3e','#9ef07a'],radiusCard:'28px',radiusPill:'999px',font:'Inter Display / Inter',
   type:'Başlık 30px ince-orta, değerler 28–34px yarı kalın, ikincil metin %85 opaklık',shadow:'gölge yok; cam: %16 beyaz, 1px %28 beyaz çerçeve, 24px bulanıklık'},
  rules:['Tüm yüzey mavi gradyan; kartlar buzlu cam, kenarlıklar ince ve yarı saydam.','Başlığın ikinci satırı %60 opaklıkla.','Durum rozeti turuncu hap; ilerleme çubuğu yeşil.','Ana eylem tam genişlik, koyu mavi hap düğme.','Alt menü cam hap; seçili ikon dairesel zemin alır.','Görseller soyut, sıcak gün batımı tonlarında illüstrasyon.']},
 {key:'lime',name:'Lime Wellness',brand:'Ritmo',sector:'Sağlık ve spor',accent:'#e2ec7a',cover:'brand/style-packs/lime-wellness.webp',
  summary:'Lime zemin, yeşil koçluk ekranı, ses dalgası ve renkli küreler. Spor, sağlık ve öğrenme uygulamaları için.',
  features:['Canlı koçluk','Ses dalgası','Antrenman akışı','Otomatik uyarlama'],
  tokens:{bg:'#e2ec7a',surface:'#ffffff',card:'#f5f7f2',ink:'#141414',muted:'#5c5c5c',accent:'#2e7d57',accentInk:'#ffffff',
   highlight:['#e8f27a','#ffc7a6','#bfd9f2'],radiusCard:'18px',radiusPill:'999px',font:'Inter Display / Inter',
   type:'Cümle başlıkları 34–36px ince, metrikler 22px, küçük etiketler 9–11px büyük harf',shadow:'gölge yok; küreler radyal gradyan, metrik kutuları %16 beyaz'},
  rules:['Koçluk ekranı derin yeşil; diğer ekranlar beyaz ve ferah.','Her zorluk seviyesi kendi renkli küresiyle gösterilir.','Ses dalgası ince dikey çizgiler; oynatma noktası lime.','Metrikler üç eşit cam kutuda.','Büyük, ince ve ortalanmış cümle başlıkları.','Kayıt ekranında tek küre ve sade sosyal giriş düğmeleri.']}
].map(p=>({...p,id:'pack-'+p.key,type:'Mobil',stylePack:true}));

const find=id=>packs.find(p=>p.id===id||p.key===id);
// Deterministic sample data so every preview and test renders the same.
function seeded(n){let s=n;return()=>{s=(s*9301+49297)%233280;return s/233280}}

const icon={
 home:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
 card:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20"/></svg>',
 chart:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3v9h9"/></svg>',
 list:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
 user:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
 play:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M10 8l6 4-6 4z" fill="currentColor"/></svg>',
 spark:'<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 2c.6 5 2 7.4 10 10-8 2.6-9.4 5-10 10-.6-5-2-7.4-10-10 8-2.6 9.4-5 10-10z" fill="currentColor"/></svg>',
 note:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3" fill="currentColor"/><circle cx="17" cy="16" r="3" fill="currentColor"/></svg>'
};
const mark={
 limon:c=>'<svg viewBox="0 0 100 100" width="34" height="34" aria-hidden="true"><circle cx="38" cy="50" r="28" fill="'+c+'"/><circle cx="62" cy="50" r="28" fill="none" stroke="'+c+'" stroke-width="12"/></svg>',
 mavi:c=>'<svg viewBox="0 0 100 100" width="34" height="34" aria-hidden="true"><path d="M30 8h62L78 30H44z M22 38h56L64 60H30z M14 68h30L30 92H0z" fill="'+c+'"/></svg>'
};

function bars(){
 const v=[[22,14],[36,30],[18,10],[31,24],[12,8],[27,20],[33,26]],days=['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'];
 return '<svg viewBox="0 0 330 200" role="img" aria-label="Haftalık kullanım: en yüksek salı, en düşük cuma">'+
  v.map((d,i)=>{const x=20+i*44;return '<rect x="'+x+'" y="'+(170-d[0]*4)+'" width="14" height="'+d[0]*4+'" rx="5" fill="#e58bf0"/><rect x="'+(x+17)+'" y="'+(170-d[1]*4)+'" width="14" height="'+d[1]*4+'" rx="5" fill="#f0703a"/><text x="'+(x+15)+'" y="192" text-anchor="middle">'+days[i]+'</text>'}).join('')+'</svg>';
}
function arc(a0,a1){
 const R=104,c=130,p=d=>{const r=(d-90)*Math.PI/180;return (c+R*Math.cos(r)).toFixed(1)+' '+(c+R*Math.sin(r)).toFixed(1)};
 return 'M'+p(a0)+' A'+R+' '+R+' 0 '+(a1-a0>180?1:0)+' 1 '+p(a1);
}
function wave(){
 const r=seeded(7);let w='';
 for(let i=0;i<40;i++){const x=10+i*7.6;if(x>176){w+='<line x1="'+x+'" x2="'+(x+3)+'" y1="50" y2="50" opacity=".6"/>';continue}
  const a=(8+Math.abs(Math.sin(i*1.7))*30*(.5+r())).toFixed(1);w+='<line x1="'+x+'" x2="'+x+'" y1="'+(50-a).toFixed(1)+'" y2="'+(50+ +a).toFixed(1)+'"/>'}
 return '<svg viewBox="0 0 320 100" class="wave" aria-hidden="true"><g stroke="#fff" stroke-width="2.4" stroke-linecap="round">'+w+'</g><line x1="178" x2="178" y1="4" y2="96" stroke="#e8f27a" stroke-width="2"/><circle cx="178" cy="5" r="5" fill="#e8f27a"/></svg>';
}
function spark(seed){const r=seeded(seed);let h='';for(let i=0;i<30;i++)h+='<i style="height:'+(5+r()*20).toFixed(0)+'px"></i>';return '<span class="spark" aria-hidden="true">'+h+'</span>'}
const scene=(a,b,c)=>'<svg viewBox="0 0 130 150" aria-hidden="true"><defs><linearGradient id="g'+a.slice(1)+'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+a+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient></defs><rect width="130" height="150" fill="url(#g'+a.slice(1)+')"/><circle cx="88" cy="48" r="22" fill="#fff3d9"/><path d="M0 110 C30 90 50 100 70 92 S110 80 130 88 V150 H0z" fill="'+c+'" opacity=".85"/><path d="M0 125 C35 112 60 122 90 114 S120 108 130 112 V150 H0z" fill="#1e2a66"/></svg>';

const css={
 base:'*{box-sizing:border-box;margin:0;padding:0}html,body{height:100%}body{font-family:"Inter Display","Inter",system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased;background:var(--bg);color:var(--ink);display:flex;justify-content:center}'+
  '.app{width:100%;max-width:430px;min-height:100%;position:relative;background:var(--surface);padding:40px 20px 120px;overflow:hidden}'+
  '.screen[hidden]{display:none}button{font:inherit;color:inherit;cursor:pointer}button:focus-visible{outline:3px solid var(--focus);outline-offset:2px}'+
  '.top{display:flex;justify-content:space-between;align-items:center;min-height:44px}.avatar{width:40px;height:40px;border-radius:50%;background:linear-gradient(135deg,#ffb88c,#e86aa6)}'+
  '.nav{position:fixed;bottom:16px;left:50%;transform:translateX(-50%);display:flex;gap:6px;padding:8px;border-radius:999px;z-index:3}'+
  '.nav button{border:0;background:none;width:52px;height:44px;border-radius:999px;display:grid;place-items:center}'+
  '.demo-note{position:fixed;top:8px;right:8px;font-size:11px;padding:4px 10px;border-radius:999px;background:rgba(0,0,0,.62);color:#fff;z-index:4}'+
  '.visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}'+
  '@media (prefers-reduced-motion:no-preference){.screen{animation:in .28s ease}}@keyframes in{from{opacity:0;transform:translateY(6px)}}',
 limon:':root{--bg:#ffe04a;--surface:#fafaf7;--ink:#141414;--muted:#5f5d55;--focus:#141414}'+
  '.label{font-size:13px;color:var(--muted);font-weight:500;margin-top:26px}.big{font-size:46px;font-weight:700;letter-spacing:-1.8px;margin-top:2px}'+
  '.chips{display:flex;gap:8px;margin:18px 0 16px}.chips button{padding:9px 16px;border-radius:999px;font-size:13px;font-weight:600;border:1px solid #e2dfd4;background:#fff}.chips button[aria-pressed=true]{background:#141414;color:#fff;border-color:#141414}'+
  '.sub{display:flex;align-items:center;gap:14px;background:#fff;border-radius:22px;padding:14px 16px;margin-bottom:10px;box-shadow:0 1px 0 #eeece4}'+
  '.lg{width:46px;height:46px;border-radius:15px;display:grid;place-items:center;font-weight:800;font-size:17px;flex:none}.sub small{display:block;font-size:12px;color:var(--muted)}.sub b{font-size:20px;letter-spacing:-.5px}.sub em{margin-left:auto;align-self:flex-start;font-style:normal;font-size:11px;color:var(--muted)}'+
  '.vcard{margin-top:20px;height:210px;border-radius:28px;padding:26px;color:#fff;background:linear-gradient(135deg,#2a2a2e,#3c3c42 55%,#26262a);position:relative;overflow:hidden}.vcard:after{content:"";position:absolute;inset:0;background:radial-gradient(300px 140px at 85% 10%,rgba(255,255,255,.18),transparent 60%)}'+
  '.vcard .bottom{position:absolute;left:26px;bottom:24px}.vcard b{display:block;font-size:30px;font-weight:600;margin-top:4px}.vcard small{opacity:.75;font-size:13px}'+
  '.stickers{display:flex;gap:14px;margin:26px 0 8px}.stickers span{width:72px;height:72px;border-radius:22px;display:grid;place-items:center;font-weight:800;font-size:26px;box-shadow:0 14px 28px -12px rgba(0,0,0,.3)}'+
  '.glass{margin-top:22px;background:#fff7c9;border:1px solid #f1e49a;border-radius:26px;padding:22px}.glass h2{font-size:17px;margin-bottom:12px}.glass svg{width:100%;height:auto}.glass text{font-size:11px;fill:#5f5d55}'+
  '.nav{background:#fff;box-shadow:0 10px 30px rgba(0,0,0,.1)}.nav button{color:#8d8b83}.nav button[aria-current=page]{color:#141414;background:#ffe04a}',
 mavi:':root{--bg:linear-gradient(135deg,#7db6ec,#3f5fd6);--surface:linear-gradient(180deg,#3263de 0%,#2a54cf 100%);--ink:#fff;--muted:#dbe4ff;--focus:#fff}'+
  '.glass{background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.28);backdrop-filter:blur(24px);-webkit-backdrop-filter:blur(24px)}'+
  'h1{font-size:30px;line-height:1.18;font-weight:500;letter-spacing:-.6px;margin-top:18px}h1 span{opacity:.7}'+
  '.asset{margin-top:22px;border-radius:30px;overflow:hidden;background:#b9ccf2}.asset .art{height:220px;position:relative}.asset .art svg{width:100%;height:100%;display:block}'+
  '.pill{position:absolute;top:16px;left:50%;transform:translateX(-50%);background:#c2501b;color:#fff;font-size:13px;font-weight:600;padding:8px 14px;border-radius:999px;white-space:nowrap}'+
  '.asset .body{padding:20px;background:#3d63cf}.asset h2{font-size:24px;font-weight:600}.tags{display:flex;gap:8px;margin-top:10px}.tags span{font-size:12px;padding:5px 10px;border-radius:999px;background:rgba(255,255,255,.18)}'+
  '.row{display:flex;justify-content:space-between;font-size:14px;margin-top:14px}.bar{height:6px;border-radius:6px;background:rgba(255,255,255,.25);margin-top:8px}.bar i{display:block;width:72%;height:100%;border-radius:6px;background:#9ef07a}'+
  '.cta{display:block;width:100%;margin-top:16px;border:0;background:#10235f;color:#fff;border-radius:999px;padding:15px;font-weight:600;font-size:16px}'+
  '.donut{margin-top:22px;border-radius:32px;padding:16px;display:grid;place-items:center}.donut svg{width:240px;height:240px}'+
  '.hold{display:flex;gap:14px;align-items:center;border-radius:24px;padding:12px;margin-top:12px}.hold .thumb{width:76px;height:88px;border-radius:16px;overflow:hidden;flex:none}.hold .thumb svg{width:100%;height:100%;display:block}.hold b{display:block;font-size:18px}.hold small{font-size:13px;color:var(--muted)}.hold strong{display:block;font-size:22px;margin-top:4px}'+
  '.spark{display:flex;gap:3px;align-items:flex-end;height:24px;margin-top:6px;opacity:.6}.spark i{width:2.5px;background:#fff;border-radius:2px}'+
  '.seg{display:flex;gap:8px;margin:22px 0 14px}.seg button{padding:10px 16px;border-radius:999px;font-size:14px;font-weight:600;border:1px solid rgba(255,255,255,.4);background:none}.seg button[aria-pressed=true]{background:#fff;color:#2747c4}'+
  '.book{border-radius:26px;padding:6px 0}.book div{display:flex;padding:14px 20px;font-size:15px}.book div span:first-child{flex:1;font-weight:600}.book div span:nth-child(2){width:50px;text-align:center}.book div span:last-child{width:90px;text-align:right}.book .head{font-size:12px;color:var(--muted)}.book .head span{font-weight:500!important}'+
  '.nav{background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.3);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px)}.nav button{color:#e6ecff}.nav button[aria-current=page]{background:rgba(255,255,255,.28);color:#fff}',
 lime:':root{--bg:#e2ec7a;--surface:#fff;--ink:#141414;--muted:#5c5c5c;--focus:#2e7d57}'+
  '.coach{margin:-40px -20px 0;padding:40px 20px 40px;background:linear-gradient(180deg,#3e8f69,#2c7552);color:#fff;min-height:100vh}'+
  '.coach .badge{font-size:11px;font-weight:600;background:rgba(0,0,0,.22);padding:6px 12px;border-radius:999px}.coach h1{text-align:center;font-size:36px;font-weight:400;line-height:1.25;margin-top:48px;letter-spacing:-.5px}.coach p{text-align:center;font-size:13px;margin-top:10px;opacity:.9}'+
  '.wave{width:100%;margin-top:34px}.metrics{display:flex;gap:8px;margin-top:26px}.metrics div{flex:1;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.25);border-radius:16px;padding:10px}.metrics small{font-size:9px;letter-spacing:.6px;font-weight:700}.metrics b{display:block;font-size:22px;font-weight:600;margin-top:6px}.metrics b span{font-size:10px;font-weight:500;margin-left:2px}'+
  '.rec{display:block;margin:30px auto 0;border:0;background:#e8f27a;color:#173b28;border-radius:999px;padding:14px 26px;font-weight:700}'+
  '.flow h1{text-align:center;font-size:17px;margin-top:6px}.flow>p{text-align:center;font-size:12px;color:var(--muted)}.steps{position:relative;margin-top:14px}.steps:before{content:"";position:absolute;left:138px;top:30px;bottom:30px;width:2px;background:#e8e8e8}'+
  '.step{display:flex;align-items:center;gap:16px;padding:14px 0}.step .l{width:96px}.step small{display:block;font-size:9px;letter-spacing:.8px;color:var(--muted);font-weight:700}.step b{font-size:18px;font-weight:600}.orb{width:70px;height:70px;border-radius:50%;flex:none;position:relative}.step .t{margin-left:auto;text-align:right;font-weight:600}.step .t small{font-weight:500}'+
  '.auto{margin-top:18px;background:#f5f7f2;border-radius:18px;padding:16px;text-align:center;font-size:13px}.auto b{display:block;color:#2e7d57;font-size:12px;margin-bottom:4px}'+
  '.hello{text-align:center;padding-top:30px}.hello .big-orb{width:220px;height:220px;border-radius:50%;margin:10px auto 0;background:radial-gradient(circle at 40% 35%,#fff,#9fd8b8 45%,#3f9e6e);box-shadow:0 0 0 18px rgba(63,158,110,.08),0 0 0 40px rgba(232,242,122,.25)}'+
  '.hello h1{font-size:40px;color:#2e7d57;letter-spacing:-1.5px;margin-top:34px}.hello h2{font-size:19px;margin-top:6px}.socials{display:flex;gap:10px;margin-top:22px}.socials button{flex:1;border:1px solid #ddd;background:#fff;border-radius:16px;padding:14px;font-weight:700}'+
  '.mail{display:block;width:100%;margin-top:12px;border:0;background:#2e7d57;color:#fff;border-radius:16px;padding:15px;font-weight:600}.hello p{font-size:11px;color:var(--muted);margin-top:12px;line-height:1.5}'+
  '.nav{background:#141414}.nav button{color:#bdbdbd}.nav button[aria-current=page]{background:#e2ec7a;color:#141414}'
};

const orb=(a,b)=>'background:radial-gradient(circle at 35% 30%,#fff,'+a+' 45%,'+b+')';
const screens={
 limon:[
  ['Harcamalar',icon.home,'<div class="top">'+mark.limon('#141414')+'<span class="avatar" role="img" aria-label="Profil"></span></div>'+
   '<p class="label">Bu ay toplam harcama</p><p class="big">₺4.820,45</p>'+
   '<div class="chips" role="group" aria-label="Sıralama"><button aria-pressed="true">Tümü</button><button aria-pressed="false">En çok</button><button aria-pressed="false">En az</button></div><div class="list">'+
   [['V','Video','189,99','4 gün önce','#f1c6f7','#6e1c80'],['M','Müzik','99,99','28 gün önce','#c8f2d6','#0e6a33'],['★','Yapay zekâ asistanı','720,00','9 gün önce','#fff1b8','#5e4800'],['B','Bulut depolama','64,90','12 gün önce','#d6e4ff','#1e44a8']]
    .map(([l,n,p,d,bg,c])=>'<div class="sub" data-price="'+p.replace(',','.')+'"><span class="lg" style="background:'+bg+';color:'+c+'" aria-hidden="true">'+l+'</span><span><small>'+n+'</small><b>₺'+p+'</b></span><em>'+d+'</em></div>').join('')+'</div>'],
  ['Kart',icon.card,'<div class="top"><b style="font-size:22px">Kartım</b><span class="avatar" role="img" aria-label="Profil"></span></div>'+
   '<div class="vcard"><div style="display:flex;justify-content:space-between;position:relative;z-index:1">'+mark.limon('#fff')+'<b style="font-size:18px;font-style:italic;margin:0">SANAL</b></div><div class="bottom"><small>•••• 2048</small><b>₺12.300,00</b><small>Abonelik kartı</small></div></div>'+
   '<p class="label">Bu kartla ödenenler</p><div class="stickers"><span style="background:#fff">'+icon.spark+'</span><span style="background:#e8a8f2">V</span><span style="background:#7bd9a0;color:#0b3a1c">'+icon.note+'</span></div>'],
  ['Özet',icon.chart,'<div class="top"><b style="font-size:22px">Kullanım özeti</b><span class="avatar" role="img" aria-label="Profil"></span></div>'+
   '<p class="label">Bu hafta ekran süresi</p><p class="big">24 sa 18 dk</p><div class="glass"><h2>Günlük kullanım</h2>'+bars()+'</div>']
 ],
 mavi:[
  ['Keşfet',icon.home,'<div class="top"><h1>İstisnai olana<br><span>yatırım yap</span></h1>'+mark.mavi('#fff')+'</div>'+
   '<article class="asset"><div class="art"><svg viewBox="0 0 320 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fde3c8"/><stop offset="1" stop-color="#f7a27a"/></linearGradient></defs><rect width="320" height="220" fill="url(#ga)"/><circle cx="230" cy="80" r="40" fill="#fff5e4"/><path d="M0 160 C60 125 120 145 170 128 S270 110 320 122 V220 H0z" fill="#3a4fb8"/><path d="M0 185 C70 168 140 180 200 168 S290 160 320 164 V220 H0z" fill="#22337f"/><g fill="#fff"><rect x="60" y="102" width="70" height="38" rx="4"/><path d="M52 104 L95 80 L138 104z"/></g></svg><span class="pill">Havuz 04:12:36 sonra kapanıyor</span></div>'+
   '<div class="body"><h2>Ege Kıyı Konutları</h2><div class="tags"><span>2024</span><span>Prime</span><span>12 konut</span></div><div class="row"><span>%72 fonlandı</span><span>₺72M / ₺100M</span></div><div class="bar"><i></i></div><div class="row" style="font-size:12px"><span>Proje getirisi</span><span>+18,4%</span></div><button class="cta">Varlığı incele</button></div></article>'],
  ['Portföy',icon.chart,'<div class="top"><b style="font-size:24px">Varlıkların</b>'+mark.mavi('#fff')+'</div>'+
   '<div class="donut glass"><svg viewBox="0 0 260 260" role="img" aria-label="Portföy dağılımı: konut, sanat ve diğer"><g fill="none" stroke-width="22" stroke-linecap="round"><path d="'+arc(238,352)+'" stroke="#f7c65a"/><path d="'+arc(10,150)+'" stroke="#f07a3e"/><path d="'+arc(166,222)+'" stroke="#9ef07a"/></g><text x="130" y="104" text-anchor="middle" font-size="12" fill="#fff">Toplam portföy değeri</text><text x="130" y="140" text-anchor="middle" font-size="28" font-weight="600" fill="#fff">₺1.482.260</text><text x="130" y="164" text-anchor="middle" font-size="12" fill="#fff">+12,8% tüm zamanlar</text></svg></div>'+
   '<div class="hold glass"><span class="thumb">'+scene('#ffd6a5','#f07a4e','#2f3e8c')+'</span><span><b>Kıyı Villası</b><small>1/80 pay</small><strong>₺412.600</strong>'+spark(3)+'</span></div>'+
   '<div class="hold glass"><span class="thumb"><svg viewBox="0 0 130 150" aria-hidden="true"><rect width="130" height="150" fill="#f3ede2"/><circle cx="40" cy="50" r="30" fill="#e2453a"/><rect x="58" y="62" width="58" height="58" fill="#1f3fae"/><path d="M14 132 L60 92 L94 132z" fill="#f4c21b"/></svg></span><span><b>Kompozisyon No.7</b><small>1/100 pay</small><strong>₺358.900</strong>'+spark(9)+'</span></div>'],
  ['Emirler',icon.list,'<div class="top"><b style="font-size:24px">Emir defteri</b>'+mark.mavi('#fff')+'</div>'+
   '<div class="seg" role="group" aria-label="Emir türü"><button aria-pressed="true">Alış</button><button aria-pressed="false">Satış</button><button aria-pressed="false">Son işlemler</button></div>'+
   '<div class="book glass"><div class="head"><span>Yatırımcı</span><span>Pay</span><span>Fiyat</span></div>'+
   [['Kuzey Ailesi',2,'13.950'],['Arda Sermaye',4,'12.150'],['Lir Ortaklık',3,'12.050'],['Mavi Grup',1,'11.850']].map(([n,s,p])=>'<div><span>'+n+'</span><span>'+s+'</span><span>₺'+p+'</span></div>').join('')+'</div>']
 ],
 lime:[
  ['Bugün',icon.play,'<div class="coach"><div class="top"><span class="avatar" role="img" aria-label="Profil"></span><span class="badge">2 sn içinde tekrar</span><span style="width:40px"></span></div>'+
   '<h1>Her sabah<br>koşarım.</h1><p lang="en">I run every morning.</p>'+wave()+
   '<div class="metrics"><div><small>TEMPO</small><b>168<span>adım</span></b></div><div><small>NABIZ</small><b>142<span>bpm</span></b></div><div><small>İLERLEME</small><b>68%</b></div></div>'+
   '<button class="rec">Kaydetmek için dokun</button></div>'],
  ['Akış',icon.list,'<div class="flow"><h1>Bugünün akışı</h1><p>Hareketin dersini yönlendiriyor</p><div class="steps">'+
   [['ISINMA','Kolay','2:00',110,'#bde6cf','#3e8f69'],['YÜKLEME','Orta','4:30',128,'#e8f27a','#a8b83a'],['ZİRVE','Zor','3:15',156,'#ffc7a6','#f07a3e'],['TOPARLANMA','Kolay','2:00',100,'#bfd9f2','#5a86e2']]
    .map(([k,v,t,p,a,b])=>'<div class="step"><span class="l"><small>'+k+'</small><b>'+v+'</b></span><span class="orb" style="'+orb(a,b)+'" aria-hidden="true"></span><span class="t">'+t+'<small> · tempo '+p+'</small></span></div>').join('')+
   '</div><div class="auto"><b>✓ Otomatik uyarlama</b>Zorluk ve molalar sana göre ayarlanır</div></div>'],
  ['Hesap',icon.user,'<div class="hello"><div class="big-orb" aria-hidden="true"></div><h1>Ritmo.</h1><h2>Hareket et. Dinle. Öğren.</h2>'+
   '<div class="socials"><button aria-label="Google ile devam et">G</button><button aria-label="Telefonla devam et">☎</button></div><button class="mail">E-posta ile kaydol</button>'+
   '<p>Kaydolarak Kullanım Koşulları ve Gizlilik Politikası’nı kabul etmiş olursun.</p></div>']
 ]
};

const script='const tabs=[...document.querySelectorAll(".nav button")],views=[...document.querySelectorAll(".screen")];'+
 'tabs.forEach((b,i)=>b.addEventListener("click",()=>{views.forEach((v,j)=>v.hidden=j!==i);tabs.forEach((t,j)=>j===i?t.setAttribute("aria-current","page"):t.removeAttribute("aria-current"));scrollTo(0,0)}));'+
 'document.querySelectorAll("[role=group]").forEach(g=>g.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;g.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x===b));'+
 'const list=document.querySelector(".list");if(list&&g.getAttribute("aria-label")==="Sıralama"){const rows=[...list.children];rows.forEach((r,k)=>{if(!("idx" in r.dataset))r.dataset.idx=String(k)});const i=[...g.children].indexOf(b);'+
 'rows.sort((a,c)=>i===0?(+a.dataset.idx-+c.dataset.idx):(i===1?1:-1)*(c.dataset.price-a.dataset.price)).forEach(r=>list.appendChild(r))}}));';

function build(id,opts){
 const p=find(id);if(!p)return '';
 const s=screens[p.key];
 const forStudio=!!opts?.forStudio;
 const csp=forStudio?'':'<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; img-src data:; connect-src \'none\'">';
 const note=forStudio?'':'<p class="demo-note">Örnek veriler · '+esc(p.name)+'</p>';
 return '<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  csp+
  '<title>'+esc(p.brand)+'</title><meta name="gitmapp-style-pack" content="'+p.key+'"><style>'+css.base+css[p.key]+'</style></head><body>'+
  note+'<main class="app">'+
  s.map(([name,,body],i)=>'<section class="screen" aria-label="'+name+'"'+(i?' hidden':'')+'><h2 class="visually-hidden">'+name+'</h2>'+body+'</section>').join('')+
  '</main><nav class="nav" aria-label="Ana menü">'+s.map(([name,ic],i)=>'<button type="button" aria-label="'+name+'"'+(i?'':' aria-current="page"')+'>'+ic+'</button>').join('')+'</nav>'+
  '<script>'+script+'</script></body></html>';
}

// The prompt keeps the style but leaves product, brand and data to the user's own idea.
function prompt(id){
 const p=find(id);if(!p)return '';
 const t=p.tokens;
 return ['Stil paketi: '+p.name+' (Gitmapp Keşfet).',
  'Bu projeyi aynı görsel dille kur; ürün, içerik ve özellikleri benim fikrime göre uyarla.',
  'Renkler: zemin '+t.bg+', yüzey '+t.surface+', kart '+t.card+', metin '+t.ink+', ikincil metin '+t.muted+', vurgu '+t.accent+' (üzerinde '+t.accentInk+'), grafik/vurgu tonları '+t.highlight.join(', ')+'.',
  'Yazı: '+t.font+'. '+t.type+'.',
  'Köşeler: kart '+t.radiusCard+', düğme ve rozet '+t.radiusPill+'. Derinlik: '+t.shadow+'.',
  'Kurallar:',...p.rules.map(r=>'- '+r),
  '- Metin kontrastı en az 4.5:1, dokunma alanı en az 36 px.',
  '- '+p.brand+' adı, logo ve örnek veriler yer tutucudur; kendi markamla değiştir. Gerçek marka adı veya logosu kullanma.'].join('\n');
}

root.GitmappStylePacks={entries:packs,build,prompt,find};
})(window);
