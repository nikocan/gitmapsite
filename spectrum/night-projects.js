/* These covers render the same vector scene as the editable, offline project. */
(function (root) {
 "use strict";
 const presets=[
  ["vadi","Vadi","Seyahat","Mobil","#b7f3d1","#0c403e","Kaçkarlar","Rotalar","Rotayı kaydet",["Ayder · 4,2 km","Pokut · 6,1 km","Elevit · 8,3 km"]],
  ["kil","Kil Atelier","Mağaza","Web","#f4d9c1","#4e271f","Toprağın izi","Koleksiyon","Sepete ekle",["Kum vazo · 890 TL","Kiremit · 740 TL","Bazalt · 920 TL"]],
  ["dalga","Dalga","Müzik","Mobil","#d8caff","#28164b","Gece frekansı","Çalma listesi","Sıraya ekle",["Kıyı · 03.45","Yörünge · 02.56","Gece · 04.12"]],
  ["eksen","Eksen","Analiz","Panel","#b4d9ff","#112752","18.420","Ziyaretçiler","Rapora ekle",["Bugün · 1.204","Hafta · 6.012","Ay · 18.420"]],
  ["masa","Masa 09","Restoran","Web","#ffc68b","#3f1b1a","Akşam servisi","Menü","Menüme ekle",["Burrata · 320 TL","Risotto · 390 TL","Tart · 240 TL"]],
  ["tempo","Tempo","Spor","Mobil","#e7fb80","#162925","5,8 km","Antrenmanlar","Planıma ekle",["Koşu · 35 dk","Yürüyüş · 20 dk","Esneme · 10 dk"]]
 ];
 const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join("");
 const projects=presets.map(([id,name,sector,type,accent,ink,title,category,action,options])=>({
  id:"night-"+id,night:id,name,sector,type,accent,ink,title,category,action,options,
  features:[category,"Ayrıntı",action],artId:id
 }));
 function scene(d) {
  const shapes={
   vadi:`<circle cx="295" cy="104" r="54" fill="#fff3ba"/>
    <path fill="#649f9b" d="M0 163L70 103 97 119 182 54 273 146 319 133 400 177V300H0Z"/>
    <path fill="#dbfff1" d="M124 98L182 54 232 105 192 83 177 94 174 79Z"/>
    <path fill="#235c61" d="M0 127Q91 165 174 225Q328 157 400 149V300H0Z"/>
    <path fill="#103735" d="M0 241L400 181V300H0Z"/>
    <path d="M285 213C94 212 369 249 100 297" stroke="#a1e6c7" stroke-width="3" stroke-dasharray="5 5" fill="none"/>
    ${repeat(25,i=>`<path fill="#102f30" d="M${i*7} ${164+Math.sin(i)*9+i*2}l-14 55h28Z"/>`)}`,
   kil:`<ellipse cx="209" cy="254" rx="144" ry="13" opacity=".22"/>
    <path d="M164 55H235C205 118 324 106 286 224Q280 253 250 254H149Q119 251 114 224C77 116 193 111 164 55" fill="url(#clay)"/>
    <ellipse cx="199" cy="55" rx="35" ry="6" fill="#7b3522"/>
    ${repeat(15,i=>`<path d="M120 ${145+i*5}q80 16 160 0" fill="none" stroke="#4d241d" opacity=".15"/>`)}`,
   dalga:`<g transform="translate(200 150) rotate(-24)">
    ${repeat(36,i=>`<ellipse rx="122" ry="51" transform="rotate(${i*5})" stroke="url(#foil)" stroke-width="4" fill="none"/>`)}
    <circle r="46" fill="#241349"/><circle r="11" fill="#f1efff"/></g>`,
   eksen:`${repeat(5,i=>`<path d="M30 ${45+i*50}H370" stroke="#fff" opacity=".17"/>`)}
    ${[74,113,85,129,112,167,141,207].map((h,i)=>`<rect x="${31+i*44}" y="${250-h}" width="29" height="${h}" rx="12" fill="${i===7?"#c0ffda":"url(#foil)"}"/>`).join("")}`,
   masa:`<circle cx="200" cy="150" r="130" fill="#fff1dd"/><circle cx="200" cy="150" r="108" fill="#e8d7af"/>
    ${repeat(18,i=>`<g transform="rotate(${i*20} 200 150)"><ellipse cx="200" cy="81" rx="20" ry="29" fill="${["#d93918","#fe7333","#8b2c22"][i%3]}" stroke="#ffaa51" stroke-width="2"/><ellipse cx="202" cy="80" rx="8" ry="16" fill="#feae5b"/></g>`)}
    <circle cx="200" cy="150" r="50" fill="#fffcf0"/>
    ${repeat(6,i=>`<ellipse cx="210" cy="99" rx="13" ry="25" fill="#496b27" transform="rotate(${23+i*60} 200 150)"/>`)}`,
   tempo:`<g fill="none" stroke-width="20" stroke-linecap="round" transform="rotate(-90 200 150)">
    ${[117,89,61].map((r,i)=>`<circle cx="200" cy="150" r="${r}" stroke="#ffffff22"/><circle cx="200" cy="150" r="${r}" stroke="${["#ebff94","#93e9d8","#ffa06b"][i]}" stroke-dasharray="${r*(5.5-i)} 900"/>`).join("")}
    </g><path d="M207 122L180 156H197L192 180L222 144H205Z" fill="#e7fb80"/>`
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
   <defs><linearGradient id="foil" x2="1" y2="1"><stop stop-color="#fff"/><stop offset=".48" stop-color="${d.accent}"/><stop offset="1" stop-color="#7571ee"/></linearGradient>
   <linearGradient id="clay"><stop stop-color="#73331c"/><stop offset=".38" stop-color="#f79255"/><stop offset=".8" stop-color="#b85229"/><stop offset="1" stop-color="#692310"/></linearGradient>
   <linearGradient id="sky" x2=".4" y2="1"><stop stop-color="${d.night==="vadi"?"#82ccc5":d.night==="kil"?"#e6aa7d":d.ink}"/><stop offset="1" stop-color="${d.night==="vadi"||d.night==="kil"?d.accent:d.ink}"/></linearGradient></defs>
   <rect width="400" height="300" fill="url(#sky)"/>${shapes[d.night]}</svg>`;
 }
 function project(id) {
  const d=projects.find(p=>p.id===id);
  if(!d) throw Error("Şablon bulunamadı");
  const shop=d.night==="kil"||d.night==="masa", app=d.type==="Mobil";
  return `<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${d.name}</title><style>
  *{box-sizing:border-box}body{margin:0;background:${shop?"#fff8ef":d.ink};color:${shop?d.ink:"#fafbff"};font:16px/1.45 system-ui}
  main{width:min(${app?"540":"1100"}px,92%);margin:auto;padding:4% 0}
  header,footer{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:14px 0}
  header b{font-size:22px;letter-spacing:-1px}small{letter-spacing:.12em;text-transform:uppercase}
  h1{font:${shop?"500 clamp(40px,7vw,92px)/1 Georgia":"650 clamp(36px,7vw,76px)/1 system-ui"};letter-spacing:-.055em;margin:16px 0 24px}
  svg{display:block;width:100%;border-radius:24px}section{display:grid;gap:24px;align-items:center}nav{display:grid;gap:8px}
  button{border:1px solid currentColor;border-radius:15px;text-align:left;padding:13px;font:inherit;color:inherit;background:transparent;cursor:pointer}
  button[aria-pressed=true],footer button{background:${d.accent};color:${d.ink};border-color:transparent;font-weight:650}
  output{display:block;margin:14px 0}li{padding:5px 0}button:focus-visible{outline:3px solid currentColor;outline-offset:2px}
  ${app?"":"@media(min-width:700px){section{grid-template-columns:1.1fr 1fr;gap:6%}section svg{order:2}}"}
  </style><main><header><b>${d.name}</b><small>${d.sector}</small></header>
  <section>${scene(d)}<div><h1>${d.title}</h1><h2>${d.category}</h2><nav>${d.options.map((v,i)=>`<button aria-pressed="${i===0}">${v}</button>`).join("")}</nav>
  <footer><button id="add">${d.action} ＋</button><span id="count">0 seçim</span></footer></div></section>
  <output aria-live="polite"></output><ul></ul></main>
  <script>
  const choices=[...document.querySelectorAll('nav button')],saved=new Set(),out=document.querySelector('output');
  let current=choices[0];
  function update(){
   document.querySelector('#count').textContent=saved.size+' seçim';
   document.querySelector('#add').textContent=saved.has(current)?'Listeden çıkar −':'${d.action} ＋';
   document.querySelector('ul').replaceChildren(...Array.from(saved,b=>{const li=document.createElement('li');li.textContent=b.textContent;return li}));
  }
  choices.forEach(b=>b.onclick=()=>{current.setAttribute('aria-pressed','false');current=b;b.setAttribute('aria-pressed','true');out.textContent=b.textContent;update()});
  document.querySelector('#add').onclick=()=>{const removed=saved.delete(current);if(!removed)saved.add(current);out.textContent=current.textContent+(removed?' çıkarıldı':' eklendi');update()};
  </script></html>`;
 }
 for (const d of projects) d.cover="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(scene(d));
 // Upgrade fresh catalog documents only. Leave saved work and custom themes intact.
 function refresh(source,t) {
  if(!t||!source.includes("Gitmapp hazır şablonu")||source.includes("data-gm-refresh"))return source;
  const site=t.kind==="site",panel=t.type==="panel";
  const rules=`<style data-gm-refresh="8.1">
  :root:not([data-gm-template-theme]){--r:${site?22:panel?14:20}px;--sh:0 16px 38px -24px color-mix(in srgb,var(--pr,#334466) 48%,transparent)}
  :root:not([data-gm-template-theme]) body{background-image:radial-gradient(ellipse 86% 360px at 85% 0,color-mix(in srgb,var(--ac,#467cca) 12%,transparent),transparent)}
  :root:not([data-gm-template-theme]) :is(.offer,.history,.box,.card,.product,.panel,.row-card,.lane,.kpi,.workflow){
    border-radius:var(--r);border-color:var(--ln);box-shadow:var(--sh);min-width:0}
  :root:not([data-gm-template-theme]) :is(h1,h2,.big){text-wrap:balance;letter-spacing:-.035em}
  :root:not([data-gm-template-theme]) :is(.hero,.hero-art,.hero img,.product img){border-radius:var(--r)}
  :root:not([data-gm-template-theme]) :is(button.primary,.btn.primary,.offer button,button[type=submit]){border-radius:${panel?"12px":"40px"};min-height:42px}
  ${site?":root:not([data-gm-template-theme]) .hero-copy h1{font-family:Georgia,serif;font-weight:500;line-height:1.08}":panel?".lane,.row-card{overflow-wrap:anywhere}.board{scroll-snap-type:x proximity}.board>.lane{scroll-snap-align:start}":".controls,.actions{flex-wrap:wrap}.controls>*{min-width:0;max-width:100%}"}
  @media(max-width:620px){input,select,textarea{font-size:max(16px,1em)}.offer,.row-card,.product{overflow-wrap:anywhere}}
  @media(hover:hover) and (prefers-reduced-motion:no-preference){
   .offer,.product,.row-card,.kpi{transition:translate .22s ease,box-shadow .22s ease}
   .offer:hover,.product:hover,.row-card:hover,.kpi:hover{translate:0 -3px}}
  </style>`;
  return source.replace(/<\/head\s*>/i,m=>rules+m);
 }
 root.GitmappProjects={projects,project,refresh};
})(window);
