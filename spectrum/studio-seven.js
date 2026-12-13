/* Gitmapp Studio 7 | Gallery sources and editable workspaces. */
(function(root){
"use strict";
const featured=[
 ["mint","Mint","Finans","Mobil","#bce585","Harcama analizi","Kartlar","Hesap hareketleri"],
 ["forma","Forma","Mimarlık","Web","#cdb697","Projeler","Hizmetler","İletişim"],
 ["orbit","Orbit","SaaS","Panel","#9682ef","Satış performansı","Siparişler","Raporlar"],
 ["lumera","Lūmera","Kozmetik","Web","#e4b18c","Ürün galerisi","Kategori filtresi","Alışveriş sepeti","Ödeme adımları"],
 ["rota","Rota","Seyahat","Mobil","#8ac8a7","Rotalar","Gezi planı","Favoriler"],
 ["run","RunCore","Spor","Web","#fc8639","Antrenmanlar","Programlar","Performans"]
];
const art={mint:"brand/gallery/coins.webp",forma:"templates/art/mihenk-architecture.webp",orbit:"brand/gallery/agenda-img-4.webp",lumera:"brand/gallery/category-anthuriums.webp",rota:"templates/art/rota.webp",run:"templates/art/pilates.webp"};
const esc=x=>String(x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const path=x=>new URL(x,document.baseURI).href;
const fold=x=>String(x).toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replaceAll("ı","i");
const refs=[
 ["Penelope Care","Kozmetik","CSS Design Awards · 2026","https://www.cssdesignawards.com/sites/penelope-care/49159/","lumera"],
 ["Igloo Inc","Deneysel web","Webby · 2026","https://winners.webbyawards.com/2026/websites-and-mobile-sites/features-design/best-visual-design-aesthetic/361001/igloo-inc","forma"],
 ["Tide Guide","Veri görselleştirme","Apple Design Awards · 2026","https://developer.apple.com/design/awards/","orbit"],
 ["Affinity Studio","Tasarım","Webby · Halk oylaması 2026","https://winners.webbyawards.com/2026/websites-and-mobile-sites/features-design/best-visual-design-function/373954/affinity-studio-website","mint"],
 ["Guitar Wiz","Müzik","Apple Design Awards · 2026","https://developer.apple.com/design/awards/","run"],
 ["The Renaissance Edition","E-ticaret","Webby · 2026","https://winners.webbyawards.com/2026/websites-and-mobile-sites/features-design/best-home-page/372642/the-renaissance-edition","rota"]
].map(([name,sector,source,url,artId])=>({id:"ref-"+artId,name,sector,source,url,type:"Ödüllüler",artId}));
const charts="https://apps.apple.com/tr/iphone/charts?l=tr";
for(const [name,sector,artId] of [["ChatGPT","Yapay zekâ","mint"],["Gemini","Yapay zekâ","orbit"],["Claude","Verimlilik","lumera"],["Trendyol Go","Teslimat","run"],["Masterpass","Finans","forma"],["Threads","Sosyal","rota"]]){
 refs.push({id:"tr-"+artId,name,sector,type:"Popüler",source:"Türkiye iPhone · 12 Aralık 2026",url:charts,artId});
}
const items=featured.map(([id,name,sector,type,accent,...features])=>({id,name,sector,type,accent,features,artId:id,featured:true}));
async function catalog(templates){
 const [library,sector]=await Promise.all([import("../catalog/design-library/data.js"),import("../catalog/sector-studio/catalog.js")]);
 const {entries}=await sector.getCatalog();
 const designs=library.designExamples.map(d=>({id:"lib-"+d.id,name:d.name,sector:d.category,type:d.kind==="web"?"Web":"Mobil",accent:d.accent,features:[d.browse,d.subject,d.action],cover:"catalog/design-library/covers/"+d.id+".webp",design:d,reference:d.reference}));
 const sectors=entries.map(d=>({id:"sector-"+d.id,name:d.name,sector:d.sector.name,group:d.groupName,type:({mobile:"Mobil",web:"Web",premium:"Panel"})[d.format],accent:d.accent,features:d.options,cover:d.art,sectorEntry:d}));
 const mobile=root.GM_PREMIUM_MOBILE_50.TEMPLATES.map(d=>({id:"brief-"+d.id,name:d.title,sector:d.sectorLabel,type:"Mobil",accent:d.palette.primary,features:d.screens,brief:d}));
 const classic=templates.map(d=>({id:"tpl-"+d.id,name:d.name,sector:d.sector,type:d.kind==="site"?"Web":"Panel",accent:d.pr,features:d.feat,template:d}));
 const showcases=root.GitmappAwardShowcase.AWARD_LIVE_EXAMPLES.map(d=>({id:"lab-"+d.id,name:d.title.split(" — ")[0],sector:d.tag,type:"Web",accent:d.palette[1],features:d.skills,lab:d}));
 return [...items,...designs,...showcases,...classic,...mobile,...sectors,...refs];
}
const themeNames={midnight:"Midnight",aurora:"Aurora",carbon:"Carbon",ocean:"Ocean",paper:"Paper",dynamic:"Dynamic"};
const documentTheme=()=>document.documentElement;
function applyTheme(key){
 documentTheme().dataset.studioTheme=Object.hasOwn(themeNames,key)?key:"midnight";
}
if(root.document)try{applyTheme(JSON.parse(localStorage.getItem("gms_studioSevenTheme")))}catch{applyTheme("midnight")}
root.GitmappSeven=function({React,html,Icon,store,track,templates,loadTemplate}){
 const {useState,useEffect,useMemo,useRef}=React;
 const icon=(n,s=18)=>html`<${Icon} n=${n} s=${s}/>`;
 function SevenMark(){return html`<svg class="sv-logo" viewBox="0 0 36 36" aria-label="Gitmapp" role="img" width="32" height="32"><defs><linearGradient id="gm-sm-bg" x1="12%" y1="6%" x2="88%" y2="94%"><stop offset="0%" stop-color="#1a2438"/><stop offset="55%" stop-color="#0e1423"/><stop offset="100%" stop-color="#080b12"/></linearGradient><radialGradient id="gm-sm-glow" cx="76%" cy="20%" r="60%"><stop offset="0%" stop-color="#38bdf8" stop-opacity=".38"/><stop offset="62%" stop-color="#6366f1" stop-opacity=".14"/><stop offset="100%" stop-color="#0e1423" stop-opacity="0"/></radialGradient><linearGradient id="gm-sm-acc" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#818cf8"/></linearGradient></defs><rect x=".75" y=".75" width="34.5" height="34.5" rx="9.5" fill="url(#gm-sm-bg)" stroke="rgba(148,163,184,.28)" stroke-width="1"/><rect x=".75" y=".75" width="34.5" height="34.5" rx="9.5" fill="url(#gm-sm-glow)"/><path d="M21.9 12.6A8.1 8.1 0 1 0 25.8 19.5H18.9" fill="none" stroke="#f8fafc" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M18 19.5v-5.2l4.7-4.7" fill="none" stroke="url(#gm-sm-acc)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="23.4" cy="8.9" r="2.1" fill="url(#gm-sm-acc)"/><circle cx="18" cy="19.5" r="1.75" fill="#f8fafc"/></svg>`}
 function SevenWave(){
  const ref=useRef(null);
  useEffect(()=>{
   const canvas=ref.current,ctx=canvas.getContext("2d");if(!ctx)return;
   const motion=matchMedia("(prefers-reduced-motion: reduce)");
   let raf,visible=true,last=-100;
   function draw(t){
    if(!visible)return;
    if(t-last>45||motion.matches){
     last=t;
     const w=canvas.width,h=canvas.height;
     ctx.clearRect(0,0,w,h);
     for(let side=0;side<2;side++){
      ctx.fillStyle=side?"#eadf37":"#a67cff";
      for(let i=0;i<2600;i++){
       const x=i/2600,y=h*(.48+.15*Math.sin(6*x+t*.0008+side)+.05*Math.cos(11*x+t*.0005)+.19*Math.sin(i*137)*Math.sin(i*5.7));
       ctx.globalAlpha=.65*(1-x);
       ctx.fillRect((side?1-x*.28:x*.28)*w,y,1.8,1.8);
      }
     }
    }
    if(!motion.matches)raf=requestAnimationFrame(draw);
   }
   const reset=()=>{cancelAnimationFrame(raf);last=-100;draw(0)};
   const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;reset()});
   observer.observe(canvas);motion.addEventListener("change",reset);
   return()=>{observer.disconnect();cancelAnimationFrame(raf);motion.removeEventListener("change",reset)};
  },[]);
  return html`<canvas class="sv-wave" aria-hidden="true" ref=${ref} width="2000" height="200"/>`;
 }
 function SevenTheme({appearance}){
  const ref=useRef(null);
  const [selected,set]=useState(()=>documentTheme().dataset.studioTheme);
  function choose(id){
   applyTheme(id);store().set("studioSevenTheme",id);set(id);
   root.GitmappAppearance.setPreference(id==="paper"?"light":"dark");
   track("navigation_menu",{query:"studio-seven:"+id});ref.current.close();
  }
  return html`<button type="button" class="sv-theme" aria-label="Renk temasını seç" title="Renk teması" onClick=${()=>ref.current.showModal()}>${icon("palette")}</button>
  <dialog ref=${ref} aria-label="Stüdyo teması" class="sv-chooser"><header><b>Stüdyo teması</b><button aria-label="Kapat" onClick=${()=>ref.current.close()}>${icon("x")}</button></header>
  ${Object.entries(themeNames).map(([id,label])=>html`<button key=${id} data-choice=${id} aria-pressed=${selected===id&&appearance===(id==="paper"?"light":"dark")} onClick=${()=>choose(id)}><i/>${label}</button>`)}
  <button aria-pressed=${appearance==="system"} onClick=${()=>{root.GitmappAppearance.setPreference("system");ref.current.close()}}>${icon("monitor")} Sistem görünümü</button></dialog>`;
 }
 async function source(d,embed=false){
  if(d.design)return (await import("../catalog/design-library/project.js")).makeDesignProject(d.design,{embedArt:embed});
  if(d.sectorEntry)return (await import("../catalog/sector-studio/project.js")).buildProject(d.sectorEntry).replace('const key="gitmapp-'+d.sectorEntry.id+'";','const key="gitmapp-'+crypto.randomUUID()+'";');
  if(d.template){
   const result=await loadTemplate(d.template.id);
   if(!result.includes("Gitmapp hazır şablonu"))throw new Error("Şablon yüklenemedi.");
   return result.replace('const key="gitmapp-'+d.template.id+'";','const key="gitmapp-'+crypto.randomUUID()+'";');
  }
  if(d.lab)return d.lab.buildHtml();
  return (await import("./seven-starters.js")).starter(d,path(art[d.artId]||"brand/gallery/agenda-img-4.webp"));
 }
 function Bookmark({active,toggle}){
  return html`<button type="button" class="sv-save" aria-pressed=${active} aria-label=${active?"Kaydedilenlerden kaldır":"Kaydet"} onClick=${toggle}><svg width="17" height="19" viewBox="0 0 18 20" fill=${active?"currentColor":"none"} stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 18V3Q3 2 4 2H14Q15 2 15 3V18L9 14Z"/></svg></button>`;
 }
 function Detail({item:d,close,open,active,toggle}){
  const ref=useRef(null),alive=useRef(false);
  const [doc,setDoc]=useState(""),[error,fail]=useState(""),[pending,setPending]=useState(false);
  const [device,setDevice]=useState(d.id==="lumera"?"show":d.type==="Mobil"?"phone":"desktop"),[note,setNote]=useState(""),[stack,setStack]=useState("HTML · CSS · JS");
  const [features,setFeatures]=useState(d.features||[]),[accent,setAccent]=useState(d.accent);
  useEffect(()=>{
   const el=ref.current;el.showModal();alive.current=true;
   source(d).then(code=>{if(alive.current)setDoc(code)}).catch(()=>{if(alive.current)fail("Önizleme yüklenemedi. Lütfen tekrar dene.")});
   return()=>{alive.current=false;el.close()};
  },[]);
  async function start(){
   if(pending||!doc)return;
   setPending(true);fail("");
   try{
    const content=d.design?await source(d,true):doc;
    if(!alive.current)return;
    const requests=[d.brief?.prompt,stack!=="HTML · CSS · JS"?"Bu taslağı "+stack+" ile yeniden kur.":null,accent!==d.accent?"Vurgu rengini "+accent+" yap.":null,features.length!==d.features.length?"Yalnız seçilen bileşenleri kullan: "+(features.join(", ")||"boş başlangıç"):null,note.trim()].filter(Boolean);
    track("template_use",{repo:"seven:"+d.id});
    open({seven:true,title:d.name,kind:d.type==="Web"?"site":"app",html:content,previewDevice:device==="show"?"desktop":device,templatePrompt:requests.join("\n")});
   }catch{if(alive.current)fail("Proje açılamadı. Bağlantını kontrol edip yeniden dene.")}
   finally{if(alive.current)setPending(false)}
  }
  return html`<dialog ref=${ref} class="sv-detail" aria-label=${d.name} onCancel=${close}>
   <header><button type="button" onClick=${close}>${icon("arrowLeft")} Keşfet</button><${Bookmark} active=${active} toggle=${toggle}/></header>
   <h2>${d.name} <small>${d.sector} / ${d.type}</small></h2>
   <div class="sv-split"><div class="sv-preview">
    <div class="sv-stage" data-device=${device}>${device==="show"?html`<img class="sv-show" src="brand/seven/show.webp" alt="Lūmera mağazası, masaüstü ve telefon sunumu"/>`:doc?html`<iframe title=${d.name+" önizlemesi"} srcDoc=${doc} sandbox="allow-scripts" referrerPolicy="no-referrer"/>`:error||"Hazırlanıyor…"}</div>
    <div class="sv-switch">${[...(d.id==="lumera"?[["show","Sunum"]]:[]),["desktop","Masaüstü"],["tablet","Tablet"],["phone","Mobil"]].map(([key,name])=>html`<button key=${key} aria-pressed=${device===key} onClick=${()=>setDevice(key)}>${name}</button>`)}</div>
   </div>
   <section><h3>Proje ayarları</h3><label>Hedef altyapı<select value=${stack} onChange=${e=>setStack(e.target.value)}>${["HTML · CSS · JS","Next.js + Tailwind","React + Vite","Vue"].map(name=>html`<option key=${name}>${name}</option>`)}</select></label>
   <fieldset><legend>Renk paleti</legend><div class="sv-colors">${[...new Set([d.accent,"#fbecde","#c07a32","#a8bcbd","#181919"])].filter(Boolean).map(col=>html`<button key=${col} aria-label=${"Renk "+col} style=${{backgroundColor:col}} aria-pressed=${col===accent} onClick=${()=>setAccent(col)}/>`)}</div></fieldset>
   <fieldset><legend>Bileşenler</legend>${d.features.map((f,i)=>html`<label key=${i}>${f}<input type="checkbox" checked=${features.includes(f)} onChange=${e=>setFeatures(e.target.checked?[...features,f]:features.filter(x=>x!==f))}/></label>`)}</fieldset>
   <textarea aria-label="Değişiklik isteği" placeholder="Neyi değiştirmek istersin?" value=${note} onInput=${e=>setNote(e.target.value)}/>
   <p>Seçimlerin düzenlenebilir bir isteme eklenir. Modeli sen gönderince çalıştırırız.</p>
   ${error&&html`<span role="alert">${error}</span>`}
   <button class="sv-launch" type="button" onClick=${start} disabled=${pending||!doc}>${pending?"Açılıyor…":"Stüdyoda başlat ↗"}</button>
   </section></div>
  </dialog>`;
 }
 function Cover({item:d}){
  if(d.featured)return html`<span class="sv-cover sv-featured"><img src=${"brand/seven/"+d.id+".webp"} alt="" decoding="async"/></span>`;
  const img=d.cover||art[d.artId];
  return html`<span class="sv-cover" data-art=${d.artId||d.type} style=${{"--cover":d.accent||"#7886a2"}}>
   ${img&&html`<img src=${img} alt="" loading="lazy" decoding="async"/>`}
   ${d.source?html`<b>${d.name}<small>${d.source} ↗</small></b>`:d.design?null:html`<span class="sv-sample"><b>${d.name}</b>
   ${d.artId==="lumera"?html`<strong>Cildinizle<br/> uyumlu bakım</strong><em>Ürünleri keşfet →</em>`:d.artId==="forma"?html`<small>Akdeniz’de çağdaş yaşam.</small>`:d.artId==="run"?html`<strong>Daha hızlı.<br/>Daha güçlü.</strong>`:html`<small>${d.brief?.metric||d.features?.[0]}</small><i/><em>${d.features?.[1]||"Keşfet"} →</em>`}
   </span>`}
  </span>`;
 }
 function SevenGallery({account,open,toast,go}){
  const key="seven:saved:"+(account||"guest");
  const [all,setAll]=useState(items),[issue,setIssue]=useState(false),[attempt,retry]=useState(0);
  const [query,search]=useState(""),[searching,showSearch]=useState(false),[sector,setSector]=useState(""),[type,setType]=useState("Öne çıkanlar"),[only,setOnly]=useState(false);
  const [saved,save]=useState(()=>store().get(key,[])),[detail,select]=useState(null),[limit,more]=useState(18);
  useEffect(()=>{save(store().get(key,[]));select(null)},[key]);
  useEffect(()=>{let active=true;setIssue(false);catalog(templates()).then(list=>{if(active)setAll(list)}).catch(()=>{if(active)setIssue(true)});return()=>{active=false}},[attempt]);
  useEffect(()=>more(18),[query,sector,type,only]);
  const sectors=useMemo(()=>[...new Set(all.map(d=>d.sector).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"tr")),[all]);
  const results=useMemo(()=>all.filter(d=>(!only||saved.includes(d.id))&&(!sector||d.sector===sector)&&(type==="Öne çıkanlar"?(!d.url||only):type===d.type||type==="3D"&&d.lab||type==="Animasyon"&&d.lab||type==="Yapay zekâ"&&(d.brief||d.sector==="Yapay zekâ"))&&fold([d.name,d.reference,d.group,d.sector,...d.features||[]].join(" ")).includes(fold(query.trim()))),[all,sector,type,only,query,saved]);
  function toggle(d){
   const next=saved.includes(d.id)?saved.filter(x=>x!==d.id):[...saved,d.id];
   if(store().set(key,next))save(next);else toast("Cihazda kayıt alanı kalmadı.");
  }
  return html`<section class="sv-gallery" aria-label="Tasarım galerisi">
   <header><h2>Keşfet</h2><button aria-label="Tasarımlarda ara" aria-expanded=${searching} onClick=${()=>{showSearch(!searching);search("")}}>${icon("search",20)}</button>
   <button aria-label="Kaydedilenler" aria-pressed=${only} onClick=${()=>{setOnly(!only);setType("Öne çıkanlar");setSector("");search("")}}>${icon("bookmark")}<span>Kaydedilenler</span></button></header>
   ${searching&&html`<input type="search" autoFocus placeholder="Tasarım, sektör veya özellik ara" aria-label="Tasarım ara" value=${query} onChange=${e=>search(e.target.value)}/>`}
   <div class="sv-filters"><div>${["Öne çıkanlar","Mobil","Web","Panel","Popüler","Ödüllüler","Animasyon","3D","Yapay zekâ"].map(tab=>html`<button key=${tab} aria-pressed=${type===tab} onClick=${()=>{setType(tab);setSector("")}}>${tab==="Ödüllüler"&&icon("trophy",16)}${({Mobil:"Mobil uygulama",Web:"Web sitesi"})[tab]||tab}</button>`)}</div>
   <select aria-label="Sektörler" value=${sector} onChange=${e=>setSector(e.target.value)}><option value="">Sektörler</option>${sectors.map(s=>html`<option key=${s}>${s}</option>`)}</select></div>
   ${issue&&html`<button onClick=${()=>retry(attempt+1)}>Katalog yüklenemedi · Tekrar dene</button>`}
   ${!results.length&&html`<p role="status">${only?"Bu seçimde kayıtlı tasarım yok.":"Bu filtreyle eşleşen tasarım yok."}</p>`}
   <div class="sv-grid">${results.slice(0,limit).map(d=>html`<article key=${d.id}>
    ${d.url?html`<a href=${d.url} target="_blank" rel="noopener noreferrer"><${Cover} item=${d}/></a>`:html`<button type="button" class="sv-card" aria-label=${d.name+" tasarımını aç"} onClick=${()=>select(d)}><${Cover} item=${d}/></button>`}
    <footer><strong>${d.name}</strong><small>${d.sector} / ${d.brief?"Mobil fikir":d.type}</small><${Bookmark} active=${saved.includes(d.id)} toggle=${()=>toggle(d)}/></footer>
   </article>`)}</div>
   ${results.length>limit&&html`<button class="sv-next" onClick=${()=>more(n=>n+18)}>Daha fazla göster · ${limit} / ${results.length}</button>`}
   ${detail&&html`<${Detail} item=${detail} active=${saved.includes(detail.id)} toggle=${()=>toggle(detail)} open=${open} close=${()=>select(null)}/>`}
  </section>`;
 }
 return {SevenGallery,SevenTheme,SevenMark,SevenWave};
};
})(window);
