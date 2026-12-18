// Gitmapp ürün turu. SVG yalnızca bu dosyadaki çizimlerden ve sabit metinlerden üretilir.
window.GitmappEight = function({React,html,Icon}) {
const {useState,useRef,useEffect}=React;
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function orbit(t=0,n=130){
 const {sin,cos,PI}=Math,parts=[];
 for(let i=0;i<n;i++){
  const u=i*2*PI/n,r=173+21*cos(3*u+t),theta=u*1.5+t*.36;
  const x=r*cos(u),y=r*sin(u),z=61*sin(3*u+t);
  function p(a,b){
   let k=a*cos(theta)-b*sin(theta),h=a*sin(theta)+b*cos(theta);
   let X=x+k*cos(u),Y=y+k*sin(u),Z=z+h;
   let v=Y*.72-Z*.694,w=Y*.694+Z*.72;
   let g=770/(770-w);
   return [(320+g*(X*.847+v*.532)).toFixed(1),(306+g*(-X*.532+v*.847)).toFixed(1)]
  }
  let points=[[0,-67],[45,-67],[49,-63],[49,-58],[49,58],[49,67],[40,67],[32,67],[-40,67],[-49,67],[-49,58],[-49,45],[-49,-58],[-49,-67],[-40,-67],[-35,-67]].map(a=>p(...a));
  let path='M'+points[0]+' L'+points[1]+' Q'+points[2]+' '+points[3]+' L'+points[4]+' Q'+points[5]+' '+points[6]+' L'+points[8]+' Q'+points[9]+' '+points[10]+' L'+points[12]+' Q'+points[13]+' '+points[14]+' Z';
  const depth=.694*y+.72*z,b=.5+.5*sin(u*3.0-t*.7+1.3),f=.42+b*.38+depth*.00092;
  const col='rgb('+Math.floor(162*f)+','+Math.floor(190*f)+','+Math.floor(222*f)+')';
  parts.push([depth,'<path d="'+path+'" stroke="'+col+'" stroke-width="1.8" fill="#171e28" fill-opacity=".32"/>']);
 }
 return parts.sort((a,b)=>a[0]-b[0]).map(x=>x[1]).join('');
}
function product(id='a',tone=0,title='Cildin için|sade bakım.',font=0){
 const [paper,mid,dark,glass,ink]=[['#eee9dc','#d3c5ad','#9e704b','#613716','#2a281b'],['#e3e9da','#a6b49b','#5a714e','#263c25','#1e3226'],['#f4deda','#c58976','#ab614a','#703e3a','#421e22']][tone];
 let url=x=>'url(#'+id+x+')',grad=(x,cols,y=false)=>'<linearGradient id="'+id+x+'" x2="'+(y?.65:1)+'" y2="'+(y?1:0)+'">'+cols.map((v,i)=>'<stop offset="'+(i/(cols.length-1))+'" stop-color="'+v+'"/>').join('')+'</linearGradient>';
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 510" width="800" height="510" role="img" aria-label="Lūmera örnek bakım sayfası"><defs>
 ${grad("bg",[paper,paper,mid,dark],true)}${grad("b",[glass,dark,mid,dark,glass,glass,dark])}${grad("cap",["#594630","#af956d","#fff7e7","#c9ad84","#886f49","#ba9e79"])}
 <radialGradient id="${id}shadow"><stop stop-color="#100900" stop-opacity=".66"/><stop offset="1" stop-color="#100900" stop-opacity="0"/></radialGradient></defs>
 <rect width="800" height="510" fill="${url('bg')}"/><path d="M306 510L640 0H800V88L517 510Z" fill="white" opacity=".16"/><path d="M475 510L759 0H786L522 510Z" fill="white" opacity=".17"/>
 <g fill="${ink}" font-family="Georgia,serif"><text x="38" y="49" font-size="26" letter-spacing="4">LŪMERA</text><g font-family="Arial" font-size="13"><text x="356" y="45">Cilt bakımı</text><text x="459" y="45">Hikâyemiz</text><text x="691" y="45">Sepet (0)</text></g><path d="M38 76H762" stroke="${ink}" opacity=".22"/>
 <text x="46" y="166" font-family="Arial" letter-spacing="3" font-size="11">GÜNLÜK BAKIM  /  01</text>
 <g font-family="${font?'Arial':'Georgia, serif'}" font-size="${title.length>24?40:53}">${title.split('|').map((line,i)=>'<text x="44" y="'+(231+60*i)+'">'+esc(line)+'</text>').join('')}</g>
 <text x="47" y="336" font-size="15" font-family="Arial">Hafif dokulu nem serumu · 30 ml</text>
 <rect x="45" y="370" width="154" height="43" rx="22"/><text x="122" y="397" text-anchor="middle" fill="white" font-family="Arial" font-size="14">Serumu incele  ↗</text></g>
 <ellipse cx="597" cy="425" rx="164" ry="31" fill="${url('shadow')}"/><g transform="rotate(9 587 295)">
 <rect x="521" y="204" width="130" height="214" rx="28" fill="${url('b')}" stroke="${glass}" stroke-width="2"/>
 <rect x="530" y="218" width="112" height="184" rx="20" fill="${glass}" opacity=".33"/>
 <rect x="558" y="100" width="56" height="71" rx="27" fill="${paper}"/><rect x="545" y="154" width="82" height="61" rx="6" fill="${url('cap')}"/>
 <path d="M532 390V241Q532 215 553 215" fill="none" stroke="white" stroke-width="4" opacity=".28"/>
 <rect x="521" y="259" width="130" height="107" fill="${paper}"/><g text-anchor="middle" fill="${ink}"><text x="586" y="289" font-family="Georgia" font-size="18" letter-spacing="2">LŪMERA</text><text x="586" y="322" font-size="10" font-family="Arial" letter-spacing="1.5">HYDRA SERUM</text><text x="586" y="349" font-size="9" font-family="Arial">30 ML</text></g></g></svg>`
}
// The tour is a standalone SVG. Embed the dark lockup in its 34-unit viewport.
function logo(){return '<g transform="translate(-7 -7) scale(.5)"><g transform="translate(0 3)"><path d="M58.5 31.2A21.5 21.5 0 1 0 69 49.5H50.5" fill="none" stroke="#f8fafc" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M48 49.5V35.5L60.5 23" fill="none" stroke="#38bdf8" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="62.5" cy="21" r="5.5" fill="#38bdf8"/><circle cx="48" cy="49.5" r="4.6" fill="#f8fafc"/></g></g>'}
function film(t){
 const clamp=a=>Math.max(0,Math.min(1,a)),ease=a=>1-(1-clamp(a))**3;
 let i=Math.min(4,Math.floor(t/4)),s=t-i*4,p=ease(s*1.6),opacity=.55+.45*p;
 const text=(x,y,str,size=25,color="#f3f4ed",weight=400,space=0)=>`<text x="${x}" y="${y}" font-family="Helvetica Neue,Arial,sans-serif" fill="${color}" font-size="${size}" font-weight="${weight}" letter-spacing="${space}">${esc(str)}</text>`;
 const box=(x,y,w,h,r=20,c="#1b1d1c",st="none")=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" stroke="${st}"/>`;
 const accent="#b3c5dd",gray="#aeb7c3",black="#17191c";
 const data=[
 ["01    /    FİKİR","Bir cümleyle","başla.","Siteni, uygulamanı ya da oyununu anlat."],
 ["02    /    SOHBET","İhtiyacını","anlat.","Önce hedefi belirle, sonra taslağı gör."],
 ["03    /    TASARIM","Seç, değiştir,","sonucu gör.","Renk ve yazı tipini doğrudan sahnede dene."],
 ["04    /    GELİŞTİRME","Her adımı","takip et.","Değişiklikleri ve testleri aynı yerde incele."],
 ["05    /    YAYIN","Son söz","sende.","Hazır olduğunda yayını onayla."]
 ][i];
 const h=(x,y,scale,children)=>`<g transform="translate(${x} ${y}) scale(${scale})">${children}</g>`;
 let art="";
 if(i===0)art=h(560,10,1.08,'<g transform="rotate('+(t*5)+' 320 310)">'+orbit(.7*t,122)+'</g>');
 if(i===1){
  let prompt="Lūmera için sade bir cilt bakım sitesi tasarla.";
  art=box(601,193,595,133,26,"#1d201e","#3d413e")+text(626,243,prompt.slice(0,Math.floor(s*26)),23)+text(629,298,"＋    Gitmapp",18,gray)+box(1137,270,42,42,21,accent)+text(1148,299,"↑",26,black);
  art+=`<g opacity="${ease((s-1.7)*3)}">${box(619,381,10,10,5,accent)+text(650,394,"Ürün sayfası hazırlanıyor",22)+box(650,421,489,5,2,"#2f312c")+box(650,421,489*ease((s-1.9)*.48),5,2,accent)}</g>`;
  art+=`<g opacity="${ease((s-2.4)*2.6)}">${text(650,472,"Başlık, ürün görseli ve satın alma adımı",19,gray)}</g>`;
 }
 if(i===2){
  let a=clamp((s-1.65)*2.5);
  art=h(585,133,0.79,product("first",0,"Cildin için|sade bakım.")+'<g opacity="'+a+'">'+product("second",1,"Cildin için|sade bakım.")+'</g>');
  art+=text(591,587,"Renk",21,gray)+["#c9ae8c","#93af8e","#cb8a79"].map((c,k)=>box(670+57*k,558,38,38,19,c)).join("")+box(665+57*ease(s-1),553,48,48,24,"none",accent);
 }
 if(i===3){
  art=box(620,152,563,402,25,"#171a18","#383b38")+text(652,211,"lūmera   /   tasarım",25)+text(1030,211,"PR  08",20,accent);
  ["Ürün ekranı","Mobil görünüm","Bağlantılar","Önizleme"].forEach((label,k)=>{
   let done=s>.5+k*.73;let y=281+k*73;art+=box(650,y-41,499,1,0,"#363936")+box(653,y-19,18,18,9,done?accent:"#424744")+text(692,y,label,22)+text(1000,y,done?"Hazır":s<k*.73?"Sırada":"Kontrol",18,done?accent:gray);
  });
 }
 if(i===4){
  art=h(642,121,0.68,product('last',1,"Cildin için|sade bakım.")) + box(643,499,542,79,22,"#222623","#393f38")+text(670,548,"Lūmera",23)+box(973,514,193,49,25,accent)+text(1005,546,"Yayınla   ↗",21,black,600);
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">${box(0,0,1280,720,0,black)}
 <g transform="translate(67 53)">${logo()}</g>${text(111,81,"gitmapp",34,"#f6f6ef",650,-1.6)}${text(1058,78,"ÜRÜN TURU",15,gray,500,2)}
 <g opacity="${opacity}" transform="translate(0 ${22*(1-p)})">${text(69,221,data[0],17,accent,500,2)}${text(65,322,data[1],72,"#f9faf4",600,-3)}${text(65,400,data[2],72,"#f9faf4",600,-3)}${text(70,469,data[3],22,gray)}${art}</g>
 ${Array.from({length:5},(_,j)=>box(70+j*230,654,215,3,1,"#343832")+box(70+j*230,654,215*clamp(t/4-j),3,1,accent)).join("")}</svg>`
}

function Tour(){
 const dialog=useRef(null),stage=useRef(null),position=useRef(0);
 const [playing,setPlaying]=useState(false),[time,setTime]=useState(0);
 function draw(seconds){
  const next=Math.max(0,Math.min(20,seconds));
  position.current=next;
  stage.current.innerHTML=film(next);
  setTime(next);
 }
 useEffect(()=>{
  if(!playing)return;
  let frame,last=performance.now();
  function resetClock(){last=performance.now()}
  document.addEventListener("visibilitychange",resetClock);
  function tick(now){
   if(now-last>=67){
    if(!document.hidden)draw(position.current+(now-last)/1000);
    last=now;
   }
   if(position.current>=20)setPlaying(false);
   else frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);
  return ()=>{cancelAnimationFrame(frame);document.removeEventListener("visibilitychange",resetClock)};
 },[playing]);
 function start(){
  dialog.current.querySelector("details").open=false;
  dialog.current.showModal();
  draw(0);
  setPlaying(true);
 }
 return html`<button type="button" aria-haspopup="dialog" class="gm8-play" onClick=${start}>
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M4 2 14 8 4 14Z"/></svg>
  Turu izle <small>20 sn</small>
 </button>
 <dialog class="gm8-tour" ref=${dialog} aria-label="Gitmapp ürün turu" onClose=${()=>setPlaying(false)}
  onKeyDown=${e=>e.stopPropagation()} onClick=${e=>{if(e.target===dialog.current)dialog.current.close()}}>
  <div ref=${stage} class="gm8-film" aria-hidden="true"></div>
  <div class="gm8-controls">
   <button type="button" onClick=${()=>{if(time>=20)draw(0);setPlaying(v=>!v)}}>
    ${playing?"Duraklat":time>=20?"Tekrar izle":"Oynat"}
   </button>
   <input aria-label="Film konumu" type="range" min="0" max="20" step=".05" value=${time} onInput=${e=>{setPlaying(false);draw(e.target.valueAsNumber)}}/>
   <time>0:${String(Math.floor(time)).padStart(2,"0")}</time>
   <button type="button" aria-label="Turu kapat" onClick=${()=>dialog.current.close()}><${Icon} n="x" s=${18}/></button>
  </div>
  <p class="gm8-caption">${["Fikrini Türkçe anlat.","Sohbette ilk taslağı oluştur.","Sahnede renkleri ve yazı tipini dene.","Kod değişikliklerini ve testleri incele.","Önizlemeyi kontrol et ve yayını onayla."][Math.min(4,Math.floor(time/4))]}</p>
  <details><summary>Tur metni</summary><p>Fikrini yaz. Sohbette taslağı oluştur. Sahnede renkleri ve yazı tipini düzenle. Kod değişikliklerini ve testleri incele. Önizlemeyi kontrol ettikten sonra yayını sen başlat.</p></details>
 </dialog>`;
}

let artwork;
function Sculpture(){
 artwork ??= orbit(.72,126);
 return html`<div class="gm8-art" aria-hidden="true"><svg viewBox="0 0 640 610" dangerouslySetInnerHTML=${{__html:artwork}}></svg></div>`;
}
function Features({go,onAssistant,begin,preview,onSelect}){
 if(onSelect)return html`<nav class="gm8-picker" aria-label="Özellik örnekleri">
  ${examples.map(([icon,label],i)=>html`<button type="button" key=${label} aria-pressed=${preview===i} onClick=${()=>onSelect(i)}>
   <${Icon} n=${icon} s=${21}/> ${label}
  </button>`)}
 </nav>`;
 const open=tab=>dispatchEvent(new CustomEvent("gm:magic-panel",{detail:{tab}}));
 const actions=[
  ["chat","Sohbet","Oti ile fikrini netleştir.",onAssistant],
  ["globe","Web","Kaynakları yan yana incele, görsel seç.",()=>open("web")],
  ["layout","Tasarım","Bir örnek seç, sahnede düzenle.",()=>go("magaza")],
  ["studioCode","Kod","Dosyaları ve değişiklikleri incele.",()=>open("code")],
  ["plug","Bağlantılar","Hesaplarını ve izinleri yönet.",()=>go("baglantilar")],
  ["plus","Yeni proje","İlk taslağın için bir cümle yaz.",begin]
 ];
 return html`<nav class="gm8-features" aria-label="Gitmapp araçları">
  ${actions.map(([icon,label,description,run])=>html`<button type="button" key=${label} onClick=${()=>run()}>
   <${Icon} n=${icon} s=${20}/><span><b>${label}</b><small>${description}</small></span><${Icon} n="arrowRight" s=${15}/>
  </button>`)}
 </nav>`;
}
// Each example illustrates a step in the same project. No simulated control calls the API.
const examples=[
 ["studioChat","Sohbet","Önce sayfayı tarif et.","Sohbette kime ulaşmak istediğini anlat. Önerilen taslağı incele, sonra aynı konuşmada başlığı veya sayfa akışını değiştir.","Lūmera için tek ürünlü bir bakım sitesi tasarla.","Serumu öne çıkaralım. Sayfanın başında ürün görseli, kısa bir açıklama ve inceleme düğmesi olsun."],
 ["studioDesign","Tasarım","Renkleri sahnede dene.","Bir şablon seç, metnini düzenle ve sonucu önizlemede gör. Lūmera için bir renk seç."],
 ["studioCode","Kod Ajanı","Değişiklikleri incele.","Yönetici yetkisi ve GitHub bağlantısıyla Kod Ajanı görevi ayrı bir dalda hazırlar. Değişiklik isteğini (PR) ve test sonuçlarını inceleyebilirsin.","Mobil görünümde ürün görselini başlığın altına taşı.","lumera / mobil-duzen"],
 ["mic","Oti","Yaz veya konuş.","Oti’den bir sayfayı açmasını iste. Yazarak devam edebilir veya mikrofon izni verip konuşabilirsin.","Bağlantılar sayfasını aç.","Bağlantılar"],
 ["plug","Bağlantılar","Erişim izinlerini yönet.","GitHub ve Google hizmetlerinin bağlantı durumunu incele. Google ile oturum açmak Gmail okuma izni vermez. İhtiyacın olan hizmet için ayrıca izin ver.","Google ile giriş","Gmail okuma izni"],
 ["globe","Web","Kaynakları karşılaştır.","Web panelinde ara, geniş ekranda iki sayfayı yan yana aç ve seçtiğin metni asistana sor. Kullanım iznin olan görselleri oturum açarak Depo’ya kaydet.","Ambalaj örnekleri","Renk araştırması"]
];
function Sample({index}){
 const [tone,setTone]=useState(0);
 const [icon,label,title,body,a,b]=examples[index];
 return html`<div class="gm8-sample">
  <div aria-live="polite" aria-atomic="true">
   <div class="gm8-kicker">0${index+1} / 06　 ${label}</div>
   <h2>${title}</h2><p>${body}</p>
   ${index===1&&html`<div class="gm8-paints" role="group" aria-label="Örnek sayfa rengi">
    ${["Kum","Adaçayı","Gül"].map((name,i)=>html`<button type="button" key=${name} aria-pressed=${tone===i} onClick=${()=>setTone(i)}><i style=${{background:["#dab48d","#a2bd93","#e39382"][i]}}></i>${name}</button>`)}
   </div>`}
  </div>
  <div class="gm8-example" aria-label="Lūmera proje örneği" role="group">
   <div class="gm8-file"><i></i><i></i><i></i><span>Lūmera　/　${label} örneği</span></div>
   ${index===1?html`<div class="gm8-product" dangerouslySetInnerHTML=${{__html:product("gm8sample",tone)}}></div>`:
    html`<div class="gm8-demo">
     ${index===0&&html`<div class="gm8-bubble">${a}</div><div class="gm8-reply"><${Icon} n="sparkles" s=${21}/>${b}</div>`}
     ${index===2&&html`<div class="gm8-reply"><${Icon} n="studioDiff" s=${20}/>${b}</div><p>${a}</p><code>+　@media (max-width: 640px) {<br/>+　　 .hero { display: grid }<br/>+　}</code>`}
     ${index===3&&html`<div class="gm8-wave" aria-hidden="true">${Array.from({length:46},(_,k)=>html`<i key=${k} style=${{height:8+52*Math.sin(k*.23)**2*Math.cos(k*5)**2}}></i>`)}</div><div>“${a}”</div><div class="gm8-reply"><${Icon} n="plug"/> ${b}</div>`}
     ${index===4&&html`<div class="gm8-status">${a}<b>Bağlı</b></div><div class="gm8-status">${b}<b>İzin gerekli</b></div>`}
     ${index===5&&html`<div class="gm8-web">${[a,b].map((item,i)=>html`<div key=${item}>${item}<div style=${{background:i?"linear-gradient(110deg,#c08779,#f7d7bf 48%,#8b7059)":"linear-gradient(130deg,#afc7b2,#334b45)"}}></div></div>`)}</div>`}
    </div>`}
  </div>
 </div>`;
}
function Landing({enter,signIn,track}){
 const root=useRef(null),features=useRef(null),faq=useRef(null);
 const [selected,select]=useState(0);
 React.useLayoutEffect(()=>{
  const dialog=root.current;
  dialog.showModal();
  dialog.focus({preventScroll:true});
  return ()=>dialog.close();
 },[]);
 function jump(ref){
  ref.current.focus({preventScroll:true});
  ref.current.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
 }
 function choose(i){
  select(i);
  const section=features.current;
  if(section.getBoundingClientRect().top>innerHeight*.18){
   section.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  }
  track?.("navigation_section",{query:"intro-"+i});
 }
 const brand=html`<span class="gm8-brand"><img src="brand/app-icon.svg?v=corp3" width="35" height="35" alt=""/>gitmapp</span>`;
 const arrow=html`<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 19 19 5M5 5h14v14"/></svg>`;
 return ReactDOM.createPortal(html`<dialog class="gm8-entry" ref=${root} aria-label="Gitmapp tanıtımı" onCancel=${e=>{if(e.target===root.current){e.preventDefault();enter()}}} onKeyDown=${e=>e.stopPropagation()}>
  <div class="gm8-sky">
   <header class="gm8-wrap">${brand}
    <nav aria-label="Tanıtım"><button type="button" onClick=${()=>jump(features)}>Özellikler</button><button type="button" onClick=${()=>jump(faq)}>Sık sorulanlar</button><a href="indir/">İndir</a><a href="kurumsal/">Kurumsal</a></nav>
    <button type="button" class="gm8-login" onClick=${signIn} aria-haspopup="dialog">Giriş yap ${arrow}</button>
   </header>
   <section class="gm8-wrap gm8-hero" aria-labelledby="gm8-heading">
    <div class="gm8-copy">
     <div class="gm8-kicker"><i></i> Gitmapp Studio</div>
     <h1 id="gm8-heading">Fikrini yaz.<br/><em>Ürüne dönüştür.</em></h1>
     <p>Uygulamanı, web siteni veya oyununu Türkçe anlat. Oti ile birlikte tasarla, kodu incele ve hazır olduğunda yayınla.</p>
     <div class="gm8-actions">
      <button type="button" class="gm8-start" onClick=${enter}>Misafir olarak başla ${arrow}</button>
      <${Tour}/>
     </div>
    </div>
    <div class="gm8-visual" aria-hidden="true">
     <svg class="gm8-skyline" viewBox="0 0 640 610" fill="none">
      ${[0,1,2].map((v)=>html`<ellipse key=${v} cx="320" cy="305" rx=${375+v*50} ry=${141+v*39} transform="rotate(-29 320 305)" stroke="currentColor" opacity=${.42-v*.11}/>`)}
      ${Array.from({length:87},(_,i)=>html`<circle key=${i} cx=${(i*493)%825-80} cy=${(i*i*231+17*i)%537+34} r=${i%7?.9:2} fill="currentColor" opacity=${.24+.13*(i%6)}/>`)}
     </svg><${Sculpture}/>
    </div>
   </section>
  </div>
  <section class="gm8-wrap gm8-explore" ref=${features} tabIndex="-1" aria-label="Özellikler">
   <${Features} preview=${selected} onSelect=${choose}/>
   <${Sample} index=${selected}/>
  </section>
  <section class="gm8-wrap gm8-faq" ref=${faq} tabIndex="-1" aria-label="Sık sorulanlar">
   <h2>Sık sorulanlar</h2>
   <div>
    <details><summary>Hesap açmadan başlayabilir miyim?</summary><p>Evet. Misafir olarak çalışma alanını açabilir ve örnekleri inceleyebilirsin. Projelerini hesabında saklamak ve hizmetleri bağlamak için giriş yap.</p></details>
    <details><summary>Oti mikrofonumu ne zaman kullanır?</summary><p>Sesli görüşme için cihazında mikrofon izni gerekir. Yazılı sohbeti mikrofon kullanmadan sürdürebilirsin.</p></details>
    <details><summary>Projem ne zaman yayına girer?</summary><p>Önizlemeyi incele, yayın hedefini seç ve işlemi onayla. Hedefe göre bir hesap, bağlantı veya ek yetki gerekebilir.</p></details>
   </div>
  </section>
  <footer class="gm8-wrap gm8-footer">${brand}<nav class="gm8-foot-links" aria-label="Kurumsal ve yasal bağlantılar"><a href="indir/">İndir</a><a href="kurumsal/">Kurumsal</a><a href="kilavuz/">Kılavuz</a><a href="yasal/#gizlilik">Gizlilik</a><a href="yasal/#kvkk">KVKK</a><a href="yasal/#kullanim-kosullari">Koşullar</a><a href="yasal/#mesafeli-satis">İade</a><a href="yasal/#hesap-silme">Hesap Silme</a><a href="yasal/#guvenlik">Güvenlik</a></nav><button type="button" onClick=${()=>{root.current.scrollTo(0,0);root.current.focus({preventScroll:true})}}>Başa dön ↑</button></footer>
 </dialog>`,document.body);
}
return {Sculpture,Tour,Features,Landing};
};
