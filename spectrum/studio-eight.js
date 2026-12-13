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
  const col='rgb('+Math.floor(232*f)+','+Math.floor(284*f)+','+Math.floor(44+128*b*b)+')';
  parts.push([depth,'<path d="'+path+'" stroke="'+col+'" stroke-width="1.8" fill="#13180e" fill-opacity=".32"/>']);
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
function logo(){return '<path fill="currentColor" d="M17 1 30 8v7l-6-3.2V11L17 7l-9 5v10l9 5 7-4v-3l-7 4-5-3v-7l5 3 13-7v16l-13 7L2 25V9z"/>'}
function film(t){
 const clamp=a=>Math.max(0,Math.min(1,a)),ease=a=>1-(1-clamp(a))**3;
 let i=Math.min(4,Math.floor(t/4)),s=t-i*4,p=ease(s*1.6),opacity=p*(i===4?1:clamp((4-s)*3.2));
 const text=(x,y,str,size=25,color="#f3f4ed",weight=400,space=0)=>`<text x="${x}" y="${y}" font-family="Helvetica Neue,Arial,sans-serif" fill="${color}" font-size="${size}" font-weight="${weight}" letter-spacing="${space}">${esc(str)}</text>`;
 const box=(x,y,w,h,r=20,c="#1b1d1c",st="none")=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" stroke="${st}"/>`;
 const green="#ddff62",gray="#a4aaa4",black="#0b0d0c";
 const data=[
 ["01    /    FİKİR","Bir cümleyle","başla.","Siteni, uygulamanı ya da oyununu anlat."],
 ["02    /    SOHBET","İhtiyacını","anlat.","Önce hedefi belirle, sonra taslağı gör."],
 ["03    /    TASARIM","Seç, değiştir,","sonucu gör.","Renk ve yazı tipini doğrudan sahnede dene."],
 ["04    /    GELİŞTİRME","Her adımı","takip et.","Değişiklikleri ve testleri aynı yerde incele."],
 ["05    /    YAYIN","Son söz","sende.","Önizlemeyi onayla, hazır olduğunda yayınla."]
 ][i];
 const h=(x,y,scale,children)=>`<g transform="translate(${x} ${y}) scale(${scale})">${children}</g>`;
 let art="";
 if(i===0)art=h(560,10,1.08,'<g transform="rotate('+(t*5)+' 320 310)">'+orbit(.7*t,122)+'</g>');
 if(i===1){
  let prompt="Lūmera için sade bir cilt bakım sitesi tasarla.";
  art=box(601,193,595,133,26,"#1d201e","#3d413e")+text(626,243,prompt.slice(0,Math.floor(s*26)),23)+text(629,298,"＋    Gitmapp",18,gray)+box(1137,270,42,42,21,green)+text(1148,299,"↑",26,black);
  art+=`<g opacity="${ease((s-1.7)*3)}">${box(619,381,10,10,5,green)+text(650,394,"Ürün sayfası hazırlanıyor",22)+box(650,421,489,5,2,"#2f312c")+box(650,421,489*ease((s-1.9)*.48),5,2,green)}</g>`;
  art+=`<g opacity="${ease((s-2.4)*2.6)}">${text(650,472,"Başlık, ürün görseli ve satın alma adımı",19,gray)}</g>`;
 }
 if(i===2){
  let a=clamp((s-1.65)*2.5);
  art=h(585,133,0.79,product("first",0,"Cildin için|sade bakım.")+'<g opacity="'+a+'">'+product("second",1,"Cildin için|sade bakım.")+'</g>');
  art+=text(591,587,"Renk",21,gray)+["#c9ae8c","#93af8e","#cb8a79"].map((c,k)=>box(670+57*k,558,38,38,19,c)).join("")+box(665+57*ease(s-1),553,48,48,24,"none",green);
 }
 if(i===3){
  art=box(620,152,563,402,25,"#171a18","#383b38")+text(652,211,"lūmera   /   tasarım",25)+text(1030,211,"PR  08",20,green);
  ["Ürün ekranı","Mobil görünüm","Bağlantılar","Önizleme"].forEach((label,k)=>{
   let done=s>.5+k*.73;let y=281+k*73;art+=box(650,y-41,499,1,0,"#363936")+box(653,y-19,18,18,9,done?green:"#424744")+text(692,y,label,22)+text(1000,y,done?"Hazır":s<k*.73?"Sırada":"Kontrol",18,done?green:gray);
  });
 }
 if(i===4){
  art=h(642,121,0.68,product('last',1,"Cildin için|sade bakım.")) + box(643,499,542,79,22,"#222623","#393f38")+text(670,548,"Lūmera",23)+box(973,514,193,49,25,green)+text(1005,546,"Yayınla   ↗",21,black,600);
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">${box(0,0,1280,720,0,black)}
 <g transform="translate(67 53)" color="${green}">${logo()}</g>${text(111,81,"gitmapp",34,"#f6f6ef",650,-1.6)}${text(1058,78,"ÜRÜN TURU",15,gray,500,2)}
 <g opacity="${opacity}" transform="translate(0 ${22*(1-p)})">${text(69,221,data[0],17,green,500,2)}${text(65,322,data[1],72,"#f9faf4",600,-3)}${text(65,400,data[2],72,"#f9faf4",600,-3)}${text(70,469,data[3],22,gray)}${art}</g>
 ${Array.from({length:5},(_,j)=>box(70+j*230,654,215,3,1,"#343832")+box(70+j*230,654,215*clamp(t/4-j),3,1,green)).join("")}</svg>`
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
  function tick(now){
   if(now-last>=67){
    if(!document.hidden)draw(position.current+Math.min(now-last,200)/1000);
    last=now;
   }
   if(position.current>=20)setPlaying(false);
   else frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);
  return ()=>cancelAnimationFrame(frame);
 },[playing]);
 function start(){
  dialog.current.showModal();
  draw(.35);
  setPlaying(true);
 }
 return html`<button type="button" aria-haspopup="dialog" class="gm8-play" onClick=${start}>
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M4 2 14 8 4 14Z"/></svg>
  Turu izle <small>20 sn</small>
 </button>
 <dialog class="gm8-tour" ref=${dialog} aria-label="Gitmapp ürün turu" onClose=${()=>setPlaying(false)}
  onClick=${e=>{if(e.target===dialog.current)dialog.current.close()}}>
  <div ref=${stage} class="gm8-film" aria-hidden="true"></div>
  <div class="gm8-controls">
   <button type="button" onClick=${()=>{if(time>=20)draw(.35);setPlaying(v=>!v)}}>
    ${playing?"Duraklat":time>=20?"Tekrar izle":"Oynat"}
   </button>
   <input aria-label="Film konumu" type="range" min="0" max="20" step=".05" value=${time} onInput=${e=>draw(e.target.valueAsNumber)}/>
   <time>0:${String(Math.floor(time)).padStart(2,"0")}</time>
   <button type="button" aria-label="Turu kapat" onClick=${()=>dialog.current.close()}><${Icon} n="x" s=${18}/></button>
  </div>
  <details><summary>Tur metni</summary><p>Fikrini yaz. Sohbette taslağı oluştur. Sahnede renkleri ve yazı tipini düzenle. Kod değişikliklerini ve testleri incele. Önizlemeyi kontrol ettikten sonra yayını sen başlat.</p></details>
 </dialog>`;
}

const artwork = orbit(.72,96);
function Sculpture(){
 return html`<div class="gm8-art" aria-hidden="true"><svg viewBox="0 0 640 610" dangerouslySetInnerHTML=${{__html:artwork}}></svg></div>`;
}
function Features({go,onAssistant,begin}){
 const open=tab=>dispatchEvent(new CustomEvent("gm:magic-panel",{detail:{tab}}));
 const actions=[
  ["chat","Sohbet","Dot ile fikrini netleştir.",onAssistant],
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
return {Sculpture,Tour,Features};
};
