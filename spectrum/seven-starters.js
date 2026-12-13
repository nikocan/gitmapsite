// Standalone, editable demo documents. No model call, credentials or remote checkout.
export function starter(d,photo){
 if(d.brief && Object.hasOwn(artwork,d.brief.id))return mobileStarter(d);
 const safe=value=>String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const media=d.id==="lumera"?new URL("brand/seven/",document.baseURI).href:"";
 const data=JSON.stringify({title:d.name,id:d.id,tabs:d.features,metric:d.brief?.metric}).replace(/</g,"\\u003c");
 const color=/^#[0-9a-f]{6}$/i.test(d.accent)?d.accent:"#bbe596";
 return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>${safe(d.name)}</title><style>
 *{box-sizing:border-box}body{margin:0;font:16px/1.45 system-ui;color:#191b19;background:#fafaf8;--accent:${color}}
 button,select{cursor:pointer;border:1px solid #8886;color:inherit;background:transparent;border-radius:28px;padding:10px 16px;font:inherit}button.active,.buy{background:#181818;color:white}
 header,nav,footer,.bar{display:flex;align-items:center;gap:12px;flex-wrap:wrap}header,.bar,section{padding:18px 5%}header,.bar,footer{justify-content:space-between}header b{font:600 28px Georgia}
 h1{font:500 clamp(38px,6vw,82px)/1.03 Georgia;letter-spacing:-.04em;margin:12px 0 28px}h2,h3{margin:10px 0}
 .hero{background:linear-gradient(90deg,#0009,transparent),url('${safe(photo)}') center/cover;color:white;min-height:56vh;display:flex;flex-direction:column;align-items:start;justify-content:center}
 .grid{display:grid;gap:18px;grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr))}
 article{min-width:0;animation:show .32s ease}footer{font-weight:600}footer button{width:42px;height:42px;padding:0}
 .beauty{background:#fff7ed;color:#24160f}.beauty header{background:#ffdec3}
 .beauty .hero{min-height:clamp(200px,24vw,400px);background:linear-gradient(90deg,#ffdec3 34%,transparent 60%),url('${safe(media)}hero.webp') right center/68% 100% no-repeat,#ffdec3;color:inherit}
 .beauty h1{width:52%}.beauty header button,.beauty .bar select{font-size:14px;border-radius:9px}.beauty header button{border:0}
 .beauty .hero button{background:#211e19;color:white;font-size:14px}
 .beauty .grid{grid-template-columns:repeat(3,minmax(0,1fr));padding-top:0}
 .beauty .grid h3{font-size:clamp(14px,1.7vw,19px);font-weight:650;overflow-wrap:anywhere}
 .pack{display:block;width:100%;aspect-ratio:1.6;object-fit:cover;border-radius:12px}
 .dash{background:color-mix(in srgb,var(--accent) 18%,white);min-height:100vh}.dash main{max-width:1150px;margin:auto;padding:3%}
 .dash article,.dash .chart{background:white;padding:20px;border-radius:20px;margin-bottom:12px}
 .dash h1{font:700 clamp(28px,4vw,50px) system-ui}.chart svg{width:100%;max-height:235px}
 .mint .chart{background:#101513;color:white}.run .hero{background-color:#181818;background-blend-mode:normal,multiply}.run h1{font-family:system-ui;font-weight:850;font-style:italic;color:#ff9e56}
 @keyframes show{from{opacity:.45;transform:translateY(5px)}}@media(prefers-reduced-motion:reduce){article{animation:none}}
 @media(max-width:580px){header b{width:100%}button,select{font-size:14px;padding:9px 12px}.beauty header{gap:4px;padding:10px 4%}.beauty header b{width:auto;font-size:21px}.beauty header button{font-size:12px;padding:8px 3px}.beauty .hero{min-height:170px;background-size:100% 100%,auto 100%;background-position:center,calc(50% + 35vw) center}.beauty .hero button{font-size:12px}.beauty h1{font-size:29px}.beauty .grid{grid-template-columns:repeat(2,minmax(0,1fr))}h3{font-size:15px}.beauty .grid{gap:10px}.beauty footer{gap:2px;font-size:13px}}
 </style></head><body><header><b>${safe(d.name)}</b><nav></nav></header><main></main><script>
 const cfg=${data},main=document.querySelector("main"),nav=document.querySelector("nav");
 const escapeText=${safe.toString()};
 const goods=[["Aydınlatıcı Serum",749,"serum","Karma"],["Nemlendirici Krem",549,"cream","Kuru"],["Arındırıcı Jel",399,"gel","Yağlı"]];
 const pack=t=>'<img class="pack" src="${safe(media)}'+t+'.webp" alt="">';
 const button=(label,fn)=>{const b=document.createElement("button");b.textContent=label;b.onclick=fn;return b};
 if(cfg.id==="lumera"){
  document.body.className="beauty";const basket=[0,0,0];
  function shop(){
   main.innerHTML='<section class="hero"><h1>Cilt Bakımı</h1></section><div class="bar"><h2>Ürünler</h2><select aria-label="Cilt tipi"><option value="">Tüm cilt tipleri</option><option>Kuru</option><option>Yağlı</option><option>Karma</option></select></div><section class="grid"></section>';
   const grid=main.querySelector(".grid"),filter=main.querySelector("select");
   main.querySelector(".hero").append(button("Ürünleri keşfet →",()=>grid.scrollIntoView()));
   function render(){grid.replaceChildren();goods.forEach(([name,price,kind,skin],i)=>{
    if(filter.value&&filter.value!==skin)return;
    const item=document.createElement("article");item.innerHTML=pack(kind)+"<h3>"+name+"</h3><footer>₺"+price+"</footer>";
    const b=button("+",()=>{basket[i]++;sync();b.textContent="✓"});b.setAttribute("aria-label",name+" sepete ekle");item.querySelector("footer").append(b);grid.append(item);
   })}filter.onchange=render;render();
  }
  const cart=button("Sepet",showCart),sync=()=>cart.textContent="Sepet · "+basket.reduce((a,b)=>a+b,0);
  function showCart(){const wrap=document.createElement("section");main.replaceChildren(wrap);let total=0;
   basket.forEach((count,i)=>{if(!count)return;const row=document.createElement("div");row.className="bar";row.textContent=goods[i][0]+" × "+count;
   row.append(button("Azalt",()=>{basket[i]--;sync();showCart()}),button("Artır",()=>{basket[i]++;sync();showCart()}));wrap.append(row);total+=goods[i][1]*count});
   const sum=document.createElement("h2");sum.textContent=total?"Toplam ₺"+total:"Sepet boş";wrap.append(sum,button("Ürünlere dön",shop));
   if(total)wrap.append(button("Siparişi incele",()=>{sum.textContent="Örnek sipariş · ₺"+total+" · Ödeme alınmaz."}));
  }
  nav.append(button("Cilt bakımı",shop),cart);sync();shop();
 }else{
  const dashboard=cfg.id==="mint"||cfg.id==="orbit"||!!cfg.metric;
  document.body.className=(dashboard?"dash ":"")+cfg.id;
  const headings={forma:"Akdeniz’de çağdaş yaşam.",rota:"Doğayla yeniden buluş.",run:"Daha hızlı. Daha güçlü."};
  const lists={forma:["Taş Ev · Kaş","Avlu · Urla","Teras · Bodrum"],rota:["Kaçkarlar","Kapadokya","Likya Yolu"],run:["Tempo · 5 km","Dayanıklılık · 10 km","Esneme · 15 dk"]};
  function show(i){
   const title=escapeText(cfg.tabs[i]),cards=lists[cfg.id]||cfg.tabs;
   [...nav.children].forEach((b,n)=>b.classList.toggle("active",n===i));
   main.innerHTML=dashboard?'<div class="chart"><small>'+title+'</small><h1>'+escapeText(cfg.metric||["₺285.640","₺34.880","₺18.420"][i])+'</h1><svg viewBox="0 0 600 140"><path d="M0 128L43 90 112 103 187 55 236 72 300 44 350 61 478 22 539 45 600 10" stroke="var(--accent)" stroke-width="5" fill="none"/></svg></div>':'<section class="hero"><small>'+title+'</small><h1>'+escapeText(i?title:headings[cfg.id])+'</h1></section>';
   const grid=document.createElement("section");grid.className="grid";main.append(grid);
   if(!dashboard)main.querySelector(".hero").append(button("İncele ↓",()=>grid.scrollIntoView()));
   cards.forEach((name,n)=>{const a=document.createElement("article");a.innerHTML="<small>0"+(n+1)+"</small><h3>"+escapeText(name)+"</h3>";const save=button("Kaydet",()=>{save.textContent=save.textContent==="Kaydet"?"Kaydedildi ✓":"Kaydet"});a.append(save);grid.append(a)});
  }
  cfg.tabs.forEach((label,i)=>nav.append(button(label,()=>show(i))));show(0);
 }
 <\/script></body></html>`;
}

// Only bundled artwork: a brief never injects arbitrary image hosts into a project.
const artwork={
 "fin-neo-wallet":"brand/gallery/coins", "fin-invest-pro":"catalog/finans", "fin-budget-zen":"catalog/verimlilik",
 "fin-invoice-go":"catalog/finans-2", "fin-crypto-vault":"brand/gallery/coins",
 "hlth-clinic-book":"catalog/mobile-concepts/images/saglik", "hlth-mind-calm":"catalog/mobile-concepts/images/nefes",
 "hlth-vital-track":"catalog/spor", "hlth-dental-care":"catalog/saglik", "hlth-nutri-plan":"templates/art/sofra",
 "ecom-atelier-lux":"catalog/mobile-concepts/images/mora", "ecom-sneaker-drop":"catalog/mobile-concepts/images/volt",
 "ecom-home-decor":"templates/art/forma-lamp", "ecom-beauty-glow":"brand/seven/hero", "ecom-tech-gear":"catalog/teknoloji-2",
 "food-coffee-craft":"catalog/mobile-concepts/images/dem", "food-bistro-menu":"templates/art/avlu-dining",
 "food-fast-deliver":"catalog/mobile-concepts/images/kor", "food-bakery-art":"catalog/yemek", "food-recipe-chef":"templates/art/sofra",
 "trv-boutique-stay":"catalog/mobile-concepts/images/kiyi", "trv-flight-pass":"catalog/seyahat-2",
 "trv-city-guide":"templates/art/rota", "trv-car-share":"templates/art/detaygaraj", "trv-camp-nature":"catalog/mobile-concepts/images/iz",
 "est-home-finder":"templates/art/emlak", "est-arch-studio":"templates/art/mihenk-architecture", "est-smart-home":"catalog/emlak-2",
 "est-rent-manage":"catalog/emlak","est-interior-mood":"templates/art/forma-throw",
 "edu-course-hub":"catalog/egitim","edu-lang-flash":"brand/gallery/typewriter","edu-mentor-book":"catalog/egitim-2",
 "edu-exam-prep":"catalog/verimlilik-2","edu-kids-math":"brand/gallery/astronaut",
 "saas-crm-pipeline":"catalog/is","saas-task-sprint":"catalog/is-2","saas-help-desk":"catalog/teknoloji",
 "saas-stock-erp":"catalog/araclar","saas-analytics-kpi":"catalog/finans-2",
 "soc-podcast-wave":"brand/gallery/man-in-hat", "soc-event-ticket":"templates/art/etkinlik",
 "soc-creator-bio":"catalog/fotograf","soc-club-community":"catalog/sosyal-2","soc-photo-journal":"brand/gallery/camera",
 "spr-workout-log":"catalog/mobile-concepts/images/tempo","spr-run-pace":"catalog/spor",
 "spr-pilates-studio":"catalog/mobile-concepts/images/eksen","spr-match-score":"catalog/spor-2","spr-arcade-hub":"catalog/oyun-2"
};
export function briefArt(id){return Object.hasOwn(artwork,id)?artwork[id]+".webp":""}

// Embedded into the editable HTML; all interactions are local to this preview.
function connectBrief(){
 const all=selector=>Array.from(document.querySelectorAll(selector));
 const tabs=all("nav button"),pages=all("section");
 tabs.forEach((button,index)=>button.onclick=()=>{
  tabs.forEach((tab,i)=>tab.setAttribute("aria-pressed",String(i===index)));
  pages.forEach((page,i)=>page.hidden=index!==i);
 });
 const update=(key,value)=>all("output").forEach(o=>{if(o.dataset.key===key)o.textContent=value});
 all("[data-choice]").forEach(button=>button.onclick=()=>{
  const group=button.parentElement;
  for(const child of group.children)child.setAttribute("aria-pressed",String(child===button));
  update(group.dataset.group,button.dataset.choice);
 });
 all("[data-step]").forEach(button=>button.onclick=()=>{
  const box=button.parentElement,key=box.dataset.counter;
  const value=Math.max(+box.dataset.min,Math.min(+box.dataset.max,+box.dataset.value+Number(button.dataset.step)));
  box.dataset.value=String(value);
  update(key,value);
  if(box.dataset.rate)update(key+"Total",(value*Number(box.dataset.rate)).toLocaleString("tr-TR")+" "+box.dataset.unit);
 });
 all("[data-check]").forEach(button=>button.onclick=()=>{
  const active=button.getAttribute("aria-pressed")!=="true";
  button.setAttribute("aria-pressed",String(active));
  button.textContent=active?button.dataset.check:button.dataset.original;
 });
 all("[data-target]").forEach(button=>button.onclick=()=>{
  const board=button.parentElement;
  board.dataset.hits=String(+board.dataset.hits+1);
  update("score",+board.dataset.hits*10);
  const next=(+button.dataset.target+2+(+board.dataset.hits%4))%9;
  for(const cell of board.children)cell.hidden=Number(cell.dataset.target)!==next;
  if(button.matches(":focus-visible"))board.children[next].focus();
 });
}

function mobileStarter(d){
 const {id,metric,palette,screens}=d.brief;
 const safe=x=>String(x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const hex=(s,f)=>/^#[a-f\d]{6}$/i.test(s)?s:f;
 const out=(key,value)=>`<output data-key="${key}">${value}</output>`;
 const group=(key,opts)=>`<div class="choices" data-group="${key}">${opts.map((v,i)=>`<button data-choice="${v}" aria-pressed="${i===0}">${v}</button>`).join("")}</div>`;
 const step=(label,key,value,min,max,rate="",unit="₺")=>`<div class="step" data-counter="${key}" data-value="${value}" data-min="${min}" data-max="${max}" data-rate="${rate}" data-unit="${unit}"><b>${label}</b><button data-step="-1" aria-label="${label} azalt">−</button>${out(key,value)}<button data-step="1" aria-label="${label} artır">+</button></div>`;
 const toggle=(a,b)=>`<button data-check="${b}" data-original="${a}" aria-pressed="false">${a}</button>`;
 const file=path=>safe(new URL(path,globalThis.document?.baseURI || "https://gitmapp.com/").href);
 const pic=(key=id)=>`<img src="${file(briefArt(key))}" alt="">`;
 const art=(caption,style="")=>`<div class="art ${style}">${pic()}<h2>${caption}</h2></div>`;
 const title=s=>`<h2>${s}</h2>`;
 const note=s=>`<p>${s}</p>`;
 const card=(label,s)=>`<article><small>${label}</small>${s}</article>`;
 const list=(...rows)=>`<ul>${rows.map(([item,info])=>`<li><span>${item}</span><b>${info}</b></li>`).join("")}</ul>`;
 const big=(label,s,style="")=>`<div class="poster ${style}"><small>${label}</small>${title(s)}</div>`;
 const progress=(label,n)=>`<div class="progress"><b>${label} · %${n}</b><div><i style="width:${n}%"></i></div></div>`;
 const bars=(label,values)=>`<figure><figcaption>${label}</figcaption><div class="bars" aria-hidden="true">${values.map(v=>`<i style="height:${v}%"></i>`).join("")}</div></figure>`;
 const ring=(n,s)=>`<div class="ring" style="--amount:${n}%"><strong>${s}</strong></div>`;
 const strip=(...ids)=>`<div class="strip">${ids.map(k=>pic(k)).join("")}</div>`;
 const check=(...items)=>`<div class="checklist">${items.map(item=>`<label><input type="checkbox">${item}</label>`).join("")}</div>`;
 const track=(...items)=>`<ol>${items.map(item=>`<li>${item}</li>`).join("")}</ol>`;
 const ticket=(a,b,c)=>`<div class="ticket">${title(a)}${note(b)}<div class="stamp"></div><strong>${c}</strong></div>`;
 const field=(title,placeholder)=>`<label class="field">${title}<textarea maxlength="300" placeholder="${placeholder}"></textarea></label>`;
 const shop=(item,price,label,options,extra,style="")=>[
  art(item,style)+title(price.toLocaleString("tr-TR")+" ₺")+card(label,group("variant",options))+step("Sepet","units",0,0,12,price),
  extra+card(item,title(out("variant",options[0]))),
  title(item)+list([label,out("variant",options[0])],["Adet",out("units",0)],["Toplam",out("unitsTotal","0 ₺")])+note("Örnek sepet. Ödeme alınmaz.")
 ];
 const booking=(label,slots,details,more)=>[
  art(label,"spread")+card("Uygun saatler",group("slot",slots))+details,
  title(label)+big("Seçilen saat",out("slot",slots[0]))+toggle("Hatırlatıcıyı işaretle","İşaretlendi ✓"),more
 ];
 // Define each three-screen journey once. Generate only the selected one for Studio.
 const variants={
  "fin-neo-wallet":()=>[
   big("Kullanılabilir bakiye",safe(metric),"plastic")+group("unit",["TRY","USD","EUR"])+card("Hesap",title(out("unit","TRY")))+list(["Kahve","−120 ₺"],["Tasarım","＋8.400 ₺"]),
   big("Sanal kart","••••  0842","plastic")+toggle("Kartı dondur","Donduruldu · geri al"),bars("Günlük harcama · son 7 gün",[20,60,41,84,23,75,48])],
  "fin-invest-pro":()=>[
   big("Yıllık değişim",safe(metric))+bars("Aylık performans",[20,45,39,56,40,48,67,53,70,84,70,95])+toggle("İzleme listesine al","İzleniyor ✓"),
   progress("Hisse",56)+progress("Fon",28)+progress("Nakit",16),card("Örnek işlem geçmişi",list(["Alış · Fon A","12 pay"],["Satış · Fon B","4 pay"]))],
  "fin-budget-zen":()=>[
   ring(64,"%64")+title("Haziran bütçesi")+list(["Aylık sınır",safe(metric)],["Kalan","8.856 ₺"])," "+progress("Konut",72)+progress("Ulaşım",41)+progress("Market",59),
   card("Birikim planı",step("Ay","months",6,1,24,1000)+title(out("monthsTotal","6.000 ₺"))+note("Ayda 1.000 ₺ ile"))],
  "fin-invoice-go":()=>[
   ticket("8.900 ₺","Ada Atölye · Vade 12 Haziran","FT 00042")+toggle("Takibe al","Takipte ✓"),
   list(["Ada Atölye","8.900 ₺"],["Kıyı Mimarlık","14.200 ₺"]),ring(75,"%75")+title("Tahsilat oranı")],
  "fin-crypto-vault":()=>[
   title(safe(metric))+list(["BTC","$12.120"],["ETH","$6.200"],["USDC","$1.520"])+group("coin",["BTC","ETH","USDC"]),
   big("Takas önizlemesi",out("coin","BTC")+" ↔ TRY")+note("Örnek veriler. İşlem yapılmaz."),track("Cüzdan oluşturuldu","Varlıklar içe aktarıldı")],
  "hlth-clinic-book":()=>booking("Dr. Ece Ada",["14:30","15:10","16:00"],note("Dahiliye · Görüntülü görüşme"),title("Belgeler")+list(["Kontrol özeti","Haziran"],["Test özeti","Mart"])),
  "hlth-mind-calm":()=>[
   art("Bir nefeslik ara","portrait")+group("duration",["3 dk","5 dk","10 dk"]),big("Seans süresi",out("duration","3 dk"),"orb")+toggle("Seansı tamamla","Tamamlandı ✓"),ring(86,"12 / 14")+note("Son iki hafta")],
  "hlth-vital-track":()=>[
   ring(84,"8.420")+title("Günün adımları")+step("Su · bardak","water",4,0,18),bars("Yürüyüş · 7 gün",[42,55,97,70,30,55,84]),progress("Adım hedefi",84)+note("Hedef: 10.000 adım")],
  "hlth-dental-care":()=>[
   title("Kontrol takvimi")+track("İlk görüşme · 2 Haziran","Kontrol · 9 Haziran","Kontrol · 16 Haziran")+check("Tarihleri doğruladım"),
   art("Kadıköy kliniği")+note("Pazartesi–Cuma · 09.00–18.00"),field("Mesaj taslağı","Kliniğe sormak istediklerin")],
  "hlth-nutri-plan":()=>[
   art("Günün tabağı","spread")+progress("Günlük plan",82)+check("Kahvaltı · 420 kcal","Öğle · 600 kcal","Akşam · 620 kcal"),
   card("Yeşil salata",step("Porsiyon","serving",2,1,6,120,"g")+title(out("servingTotal","240 g"))),bars("Öğünler · bu hafta",[29,46,75,47,64,81,61])],
  "ecom-atelier-lux":()=>shop("Lila ceket",2890,"Beden",["XS","S","M","L"],list(["Kesim","Rahat"],["Kumaş","Keten"]),"portrait"),
  "ecom-sneaker-drop":()=>shop("Volt 01",3640,"Numara",["39","40","41","42"],track("01 Haz · Mavi","07 Haz · Kireç","12 Haz · Kömür"),"tilt"),
  "ecom-home-decor":()=>shop("Luna lamba",1240,"Kaplama",["Pirinç","Bakır"],strip("est-interior-mood","est-home-finder")+note("Salon ve okuma köşesi"),"spread"),
  "ecom-beauty-glow":()=>shop("Işıltı seti",980,"Rutin",["Sabah","Akşam"],track("Arındırıcı jel","Serum","Nemlendirici krem")),
  "ecom-tech-gear":()=>shop("Mikro kontrol kiti",745,"Paket",["Mini","Pro"],list(["Mini","8 bağlantı"],["Pro","16 bağlantı"]),"spread"),
  "food-coffee-craft":()=>[
   art("Buzlu latte")+group("milk",["Süt","Yulaf","Badem"])+step("Adet","coffee",1,1,8,145),ticket("Gel al · 14:00",out("milk","Süt")+" × "+out("coffee",1),out("coffeeTotal","145 ₺")),big("Sadakat kartım","★ ★ ★ ★ ☆","plastic")],
  "food-bistro-menu":()=>[
   art("Fırın patlıcan","spread")+note("Yoğurtlu sos · Süt içerir · 320 ₺")+step("Masa 12","dish",1,0,8,320),
   card("Masa 12",title("Fırın patlıcan × "+out("dish",1)))+field("Mutfak notu","Sos yanında olsun"),big("Örnek hesap",out("dishTotal","320 ₺"))],
  "food-fast-deliver":()=>[
   art("Köz Burger","tilt")+step("Menü","meal",1,0,6,255),big("Sepet · "+out("meal",1)+" menü",out("mealTotal","255 ₺"))+group("deliver",["Kapıda","Danışma"]),
   title("Örnek teslimat")+track("Sipariş alındı","Hazırlanıyor","Teslim noktası: "+out("deliver","Kapıda"))],
  "food-bakery-art":()=>shop("Bahçe sofrası",690,"Kutu",["İki kişilik","Hediye"],field("Hediye notu","Güzel bir güne…"),"portrait"),
  "food-recipe-chef":()=>[
   art("Akdeniz kahvaltısı")+step("Kişi","serves",2,1,10,2,"adet")+note(out("servesTotal","4 adet")+" yumurta"),
   check("Malzemeleri hazırla","Yumurtaları çırp","Tavada pişir"),title("Hafta sonu")+toggle("Tarifi kaydet","Kaydedildi ✓")],
  "trv-boutique-stay":()=>[
   art("Kıyı süiti","portrait")+step("Gece","night",2,1,14,3450)+group("view",["Deniz","Bahçe"]),
   ticket(out("view","Deniz")+" manzarası",out("night",2)+" gece · Örnek fiyat",out("nightTotal","6.900 ₺")),
   check("Havaalanı transferi","Odaya kahvaltı","Geç çıkış")],
  "trv-flight-pass":()=>[
   ticket("IST → ADB","08:15 · B14 · Ekonomi","GM 034 · "+out("seat","1A"))+group("seat",["1A","1B","1C","2A","2B","2C"]),
   card("İzmir",list(["07:00","Direkt"],["11:10","Direkt"])),big("Yolcu kartın","4.200 mil","plastic")],
  "trv-city-guide":()=>[
   art("Alaçatı’da bir gün")+group("place",["Çarşı","Marina","Kale"]),track("09:00 · Kahvaltı","11:00 · "+out("place","Çarşı"),"16:00 · Sahil"),
   card("Gezi notlarım",field("Bir sonraki durak","Bir kahve molası…"))],
  "trv-car-share":()=>[
   art("250 m · Sahil","spread")+progress("Şarj",92)+step("Süre · dk","trip",15,1,90,12),
   big("Tahmini ücret",out("tripTotal","180 ₺")),list(["Salı","4,2 km"],["Pazar","12,4 km"])],
  "trv-camp-nature":()=>[
   art("Kazdağları","portrait")+group("lodge",["Çadır","Bungalov"]),title("Çantan hazır mı?")+check("Fener","Mat","Yağmurluk"),
   ticket(out("lodge","Çadır"),"Kazdağları · 2 gece","Örnek konaklama")],
  "est-home-finder":()=>[
   art("Moda · 3+1")+title(safe(metric))+toggle("Favoriye ekle","Favoride ✓"),list(["Net alan","125 m²"],["Kat","3"],["Bina yaşı","6"]),
   title("Evi gez")+group("tour",["11:30","15:30"])+note("Tur talebi · "+out("tour","11:30"))],
  "est-arch-studio":()=>[
   art("Avlu 03","portrait")+strip("est-home-finder","est-smart-home"),title("Form Mimarlık")+note("Gün ışığının şekillendirdiği Akdeniz evleri."),
   group("scope",["Konut","Ofis","Otel"])+field("Proje notlarım","Mekânı anlat…")],
  "est-smart-home":()=>[
   title("Salon")+ring(60,out("heat",22)+" °C")+step("Sıcaklık","heat",22,15,30)+toggle("Işıkları aç","Işıklar açık"),
   art("Eve dönüş","spread")+check("Perdeleri aç","Müziği başlat"),bars("Tüketim · kWh",[51,34,67,92,53,68,41])],
  "est-rent-manage":()=>[
   big("Daireler","12 / 14 dolu")+progress("Doluluk",86)+group("building",["A Blok","B Blok"]),
   title(out("building","A Blok"))+list(["Daire 1","Ödendi"],["Daire 2","Bekliyor"]),check("Asansör bakımı","Bahçe düzeni")],
  "est-interior-mood":()=>[
   title("Okuma köşesi")+strip("est-interior-mood","ecom-home-decor","est-arch-studio")+group("fabric",["Keten","Yün","Pamuk"]),
   card("Tekstil",title(out("fabric","Keten")))+check("Numune iste","Renk seç"),list(["Aydınlatma","1.240 ₺"],["Kumaş","820 ₺"])],
  "edu-course-hub":()=>[
   art("Tasarım ilkeleri","spread")+progress("Modül 04",74)+check("Hiyerarşi","Kontrast","Boşluk"),
   big("Ders 04","Görsel denge")+note("Başlığı büyütüp çevresine boşluk bırakmayı dene."),
   title("Metni ne okunur kılar?")+group("answer",["Kontrast","Gölge"])+note("Seçimin: "+out("answer","Kontrast")+" · Doğru yanıt: Kontrast")],
  "edu-lang-flash":()=>[
   big("Kelime 01 / 12","Serendipity","orb")+note("An unexpected, happy discovery.")+toggle("Anlamını göster","Güzel bir tesadüf"),
   list(["Wander","Dolaşmak"],["Shore","Kıyı"],["Dawn","Şafak"]),ring(70,"21 gün")],
  "edu-mentor-book":()=>[
   art("Tasarım görüşmesi","spread")+group("session",["Salı","Perşembe"])+note("Seans · "+out("session","Salı")+" 11:00"),
   field("Görüşme notum","Sonraki adım…"),check("Portföy taslağı","İlk sunum")],
  "edu-exam-prep":()=>[
   ring(75,"25:00")+title("Odak planı")+step("Çalışma turu","rounds",3,1,8,25,"dk")+note("Toplam "+out("roundsTotal","75 dk")),
   bars("Netler · son 5 deneme",[45,62,53,74,85]),check("Fonksiyonlar","Türev","İntegral")],
  "edu-kids-math":()=>[
   big("Uzay görevi · 01","8 + 7 = ?","orb")+group("sum",["14","15","16"])+note("Yanıtın: "+out("sum","14"))+toggle("Çözümü gör","8 + 2 + 5 = 15"),
   art("120 yıldız"),progress("İlk seviye",76)],
  "saas-crm-pipeline":()=>[
   title(safe(metric))+progress("İlk görüşme",92)+progress("Teklif",56)+progress("Kazanılan",21)+group("stage",["Yeni","Teklif","Kazanıldı"]),
   title("Ada Mimarlık")+card("260.000 ₺",title(out("stage","Yeni"))),list(["Ada Mimarlık","İzmir"],["Bulut Yazılım","Ankara"])],
  "saas-task-sprint":()=>[
   title("Sprint 08")+check("Akışı çiz","Kapak seç","Metinleri hazırla")+progress("Dönem",62),
   card("Sırada",title("Kullanılabilirlik"))+card("İncelemede",title("Ürün sunumu")),list(["Ela","Tasarım"],["Ege","Kod"])],
  "saas-help-desk":()=>[
   title("Talep kuyruğu")+card("#140 · 4 dk",title("Boyut değişimi")+group("case",["Açık","İncelemede","Çözüldü"])),
   note("#140 · "+out("case","Açık"))+card("Müşteri",note("Mavi modelin büyük boyu var mı?"))+field("Yanıt taslağı","Merhaba…"),
   bars("Yanıt süresi · son hafta",[80,67,23,56,44,21,33])],
  "saas-stock-erp":()=>[
   title("Kritik stok")+list(["Adaptör","4 adet"],["Sensör","3 adet"],["Kablo","5 adet"])+step("Kablo talebi","wire",12,1,100),
   track("08:15 · 10 sensör çıkışı","10:30 · 2 kablo girişi"),ticket("Kablo",out("wire",12)+" adet","Tedarik taslağı")],
  "saas-analytics-kpi":()=>[
   title(safe(metric))+bars("Dönüşüm · 12 hafta",[17,29,24,35,48,31,25,62,74,78,66,99])+group("range",["7 gün","30 gün"]),
   progress("Organik",55)+progress("Doğrudan",30)+progress("Sosyal",15),big("Rapor dönemi",out("range","7 gün"))+field("Gözlemler","Bu dönemde…")],
  "soc-podcast-wave":()=>[
   art("Gece sesleri","portrait")+toggle("Kitaplığa sabitle","Sabitlendi ✓"),
   title("Bölüm 08")+bars("12:45 / 26:00",[20,70,48,65,33,75,89,60,51,41,80,68,26,50,76,22,38])+group("speed",["1×","1.5×","2×"])+note("Hız: "+out("speed","1×")),
   list(["Bölüm 07","18 dk"],["Bölüm 06","42 dk"])],
  "soc-event-ticket":()=>[
   art("Akustik gece")+group("seat",["A12","B04","C02"]),ticket("Akustik gece","Cumartesi · 20:00","Koltuk "+out("seat","A12")),list(["Perşembe","Caz"],["Cuma","Tiyatro"])],
  "soc-creator-bio":()=>[
   art("Ekin Kaya","portrait")+note("Portre ve sokak fotoğrafçısı · İzmir")+toggle("Takip et","Takip ediliyor ✓"),
   strip("soc-photo-journal","trv-city-guide","soc-podcast-wave"),field("İş birliği taslağı","Proje konusu…")],
  "soc-club-community":()=>[
   title("Pazar buluşması")+strip("soc-club-community","trv-camp-nature")+card("Nerede buluşalım?",group("vote",["Park","Sahil","Orman"])+note("Oyun: "+out("vote","Park"))),
   list(["Kamp","32 kişi"],["Fotoğraf","86 kişi"]),list(["Deniz","Kurucu"],["Selen","Editör"])],
  "soc-photo-journal":()=>[
   strip("soc-photo-journal","trv-city-guide","soc-podcast-wave")+title("Kıyıda")+note("35 mm · f/2.8 · ISO 100")+toggle("Albümü kaydet","Kaydedildi ✓"),
   art("Yaz günleri","spread"),big("Fotoğraf günlüğü","48 kare")],
  "spr-workout-log":()=>[
   art("Güç günü","spread")+step("Set","sets",3,1,10,12,"tekrar")+note("Toplam "+out("setsTotal","36 tekrar")),
   check("Isınma","Squat","Soğuma"),bars("Son 6 antrenman",[28,35,68,56,66,87])],
  "spr-run-pace":()=>[
   big("Sahil koşusu","8,4 km")+bars("Son tur · 5:02 / km",[44,64,80,61,57,41,79,89])+toggle("Rotayı kaydet","Kaydedildi ✓"),
   track("Çarşamba · 5 km","Cumartesi · 8,4 km"),ring(67,"13,4 / 20")+note("Haftalık kilometre")],
  "spr-pilates-studio":()=>booking("Mat pilates",["08:00","10:00","18:00"],progress("Kontenjan",80),strip("spr-pilates-studio","hlth-mind-calm")+note("Moda · Salı ve Perşembe")),
  "spr-match-score":()=>[
   big("72′  ·  Mavi / Kıyı","2 : 1","pitch")+progress("Mavi · topa sahip olma",58)+toggle("Maçı takip et","Takip ediliyor ✓"),
   list(["1. Mavi","56 puan"],["2. Kıyı","49 puan"]),title("Favori ligler")+check("Süper lig","Bölgesel lig")],
  "spr-arcade-hub":()=>[
   title("Hedefi yakala")+note("Puan: "+out("score",0))+ `<div class="arena" data-hits="0">${Array.from({length:9},(_,i)=>`<button aria-label="Hedefi yakala" data-target="${i}" style="grid-area:${Math.floor(i/3)+1}/${i%3+1}" ${i===4?"":"hidden"}>✦</button>`).join("")}</div>`,
   list(["Bu tur",out("score",0)],["Rekor","4.820"])," "+title("Günlük görev")+note("10 hedefe dokun ve 100 puan kazan. Puanın: "+out("score",0))]
 };
 const pages=variants[id]();
 return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>${safe(d.name)}</title><style>
 *{box-sizing:border-box}body{margin:0;background:${hex(palette.bg,"#fafafa")};color:${hex(palette.ink,"#161616")};--paper:${hex(palette.surface,"#ffffff")};--key:${hex(palette.primary,"#2164f3")};--glow:${hex(palette.accent,"#f38436")};--fine:color-mix(in srgb,currentColor 16%,transparent);font:500 15px/1.42 system-ui;overflow-wrap:anywhere}
 main{width:min(100%,760px);margin:auto;padding:clamp(12px,4vw,30px)}header,.step,ul li{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
 small,figcaption{font-weight:650;font-size:12px;letter-spacing:.04em}h1{margin:4px 0;font-size:clamp(21px,5vw,30px);letter-spacing:-.04em}h2{font-size:clamp(24px,6vw,44px);letter-spacing:-.045em;line-height:1.1;margin:8px 0}
 nav,.choices,.checklist{display:flex;gap:6px;flex-wrap:wrap;margin:14px 0}
 button,textarea,.checklist label{font:inherit;color:inherit;background:var(--paper);border:1px solid var(--fine);border-radius:14px;min-height:42px;min-width:40px;max-width:100%;padding:9px 13px}
 button,.checklist label{cursor:pointer}button:hover{border-color:currentColor}button:active{transform:scale(.97)}:focus-visible{outline:3px solid currentColor;outline-offset:2px}
 button[aria-pressed=true]{background:${hex(palette.ink,"#161616")};color:var(--paper)}
 nav button,.choices button{flex:1 1 auto;font-weight:650;font-size:13px}textarea{width:100%;height:124px;display:block;margin-top:10px;resize:vertical}input{accent-color:var(--key);margin-right:10px}
 figure,article,.step,.poster,.ticket,ul,ol,.progress,.field{display:block;margin:14px 0;border-radius:20px;background:var(--paper);padding:18px}
 .step{display:flex}.step b{margin-right:auto}.step button{font-size:20px;padding:4px}.step output{font-weight:800}
 ul{list-style:none}li{padding:11px 0}li+li{border-top:1px solid var(--fine)}ol{list-style:decimal-leading-zero inside}
 .art,.strip{display:grid;border-radius:22px;overflow:hidden;position:relative;margin:14px 0}.art img,.art h2{grid-area:1/1}.art img,.strip img{width:100%;height:100%;min-width:0;object-fit:cover}.art img{height:clamp(186px,60vw,340px)}
 .portrait img{height:clamp(235px,78vw,380px)}.spread img{height:clamp(140px,46vw,264px)}.tilt h2{font-style:italic;text-transform:uppercase}
 .art h2{color:white;background:linear-gradient(transparent,#000d 66%);align-self:end;margin:0;padding:56px 18px 18px;position:relative}
 .strip{grid-template-columns:1.4fr 1fr;gap:6px;grid-auto-rows:clamp(92px,34vw,210px)}.strip img:first-child{grid-row:span 2}.strip img:nth-child(2):last-child{grid-row:span 2}
 .poster{padding:28px 20px;background:linear-gradient(125deg,var(--paper),color-mix(in srgb,var(--key) 14%,var(--paper)))}.poster h2{font-size:clamp(31px,8vw,56px)}
 .plastic,.pitch{background:radial-gradient(circle at 95% 20%,transparent 27%,#fff3 28%,transparent 29% 37%,#fff2 38%,transparent 39%),linear-gradient(125deg,#131923 33%,color-mix(in srgb,#000 45%,var(--key)));color:white;display:grid;align-content:space-between;min-height:182px}.pitch{text-align:center;background:repeating-linear-gradient(90deg,#103c32 0 36px,#134838 36px 72px)}
 .orb{text-align:center;padding:48px 12px;border-radius:50px}.ticket{border:1px dashed currentColor}.stamp{height:34px;margin:16px 0;background:repeating-linear-gradient(90deg,currentColor 0 2px,transparent 2px 5px,currentColor 5px 6px,transparent 6px 10px,currentColor 10px 15px,transparent 15px 18px)}
 .ring{margin:20px auto;display:grid;place-items:center;width:min(75%,230px);aspect-ratio:1;border-radius:50%;background:conic-gradient(var(--key),var(--glow) var(--amount),var(--fine) 0)}.ring strong{display:grid;place-items:center;background:var(--paper);border-radius:50%;width:84%;aspect-ratio:1;font-size:clamp(20px,7vw,36px);letter-spacing:-.04em}
 .bars{height:148px;display:flex;gap:5px;align-items:end;margin-top:20px}.bars i,.progress i{background:linear-gradient(var(--glow),var(--key));flex:1;border-radius:8px;display:block}.progress div{background:var(--fine);border-radius:8px;margin-top:10px}.progress i{height:10px}
 .arena{display:grid;grid-template:repeat(3,1fr)/repeat(3,1fr);aspect-ratio:1;background:linear-gradient(#10123644,#10123688),url("${file(briefArt(id))}") center/cover;border-radius:22px}.arena button{border-radius:50%;margin:auto;width:76%;aspect-ratio:1;color:black;background:#fff971;font-size:24px}
 @media(max-width:410px){nav button{padding:8px 6px;font-size:12px}.step{padding:12px}.choices button{padding:8px}.poster h2{font-size:28px}}
 @media(prefers-reduced-motion:no-preference){section{animation:enter .22s ease-out}@keyframes enter{from{opacity:.55;transform:translateY(5px)}}}
 </style></head><body><main data-brief="${safe(id)}"><header><small>${safe(d.brief.sectorLabel)} · Demo</small><small>${safe(metric)}</small></header><h1>${safe(d.name)}</h1>
 <nav aria-label="Ekranlar">${screens.map((label,i)=>`<button aria-pressed="${i===0}">${safe(label)}</button>`).join("")}</nav>
 ${pages.map((page,i)=>`<section aria-label="${safe(screens[i])}"${i?" hidden":""}>${page}</section>`).join("")}
 </main><script>(${connectBrief.toString()})();<\/script></body></html>`;
}
