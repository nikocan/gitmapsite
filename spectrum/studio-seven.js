/* Gitmapp Studio 7 | Gallery sources and editable workspaces. */
(function(root){
"use strict";
const collection=root.GitmappEditions?.entries||[];
const archive=root.GitmappProjects?.projects||[];
const commerce=root.GitmappCommerce?.entries||[];
const packs=root.GitmappStylePacks?.entries||[];
const apple50=root.GitmappApple50?.entries||[];
const appleGroups=root.GitmappApple50?.groups||[];
const kare={id:"kare-studio",kare:true,name:"Kare Reklam Stüdyosu",sector:"Reklam",type:"Panel",accent:"#ba7744",summary:"Örnek bir ürün kampanyası hazırla. Ürün, rakipler, sahneler ve varyasyonları birlikte düzenle.",features:["E-ticaret","Kampanya","Video","Argan yağı","Ürün görseli","Pazarlama"]};
const topics=["Stil paketleri","E-ticaret","İş araçları","Reklam","CRM","SaaS","Raporlama","UI/UX","Online araçlar","Sosyal medya","Araçlar","Arkadaşlık","Tanıtım"];
function topicMatch(d,type){
 const sector=fold(d.sector);
 if(type==="Stil paketleri")return !!d.stylePack;
 if(type==="İş araçları")return !!(d.commerce||d.kare);
 if(d.stylePack&&(d.sector===type||d.features.includes(type)))return true;
 if((d.commerce||d.kare)&&(d.sector===type||d.features.includes(type)))return true;
 if(type==="E-ticaret")return /magaza|e-ticaret|dijital satis|kozmetik|alisveris/.test(sector);
 if(type==="Araçlar")return d.type==="Panel"||["studio","notes","board","ledger"].includes(d.design?.layout);
 if(type==="Tanıtım")return /tanitim|mimarlik|portfoy/.test(sector)||d.id==="run";
 return sector.includes(fold(type));
}
// Resolve filters first so that a specific search can still find a saved colour or device variant.
function distinct(cards,front){
 const used=new Set();
 return cards.filter(d=>{
  if(front&&(d.stylePack||d.appleApp))return false;
  if(front&&!(d.kare||d.commerce||d.demo||d.featured||d.design))return false;
  const family=d.appleApp?"apple-"+d.id:d.sectorEntry?"sector-"+d.sectorEntry.sector.id:
   d.template?"template-"+d.template.id.replace(/-(atelier|noir|ivory|studio)$/,""):
   front&&d.design?"layout-"+d.design.layout:d.id;
  const keys=[family,"name-"+fold(d.name).replace(/[^a-z0-9]/g,"")];
  if(d.cover&&!d.sectorEntry&&!d.appleApp)keys.push("cover-"+d.cover);
  if(keys.some(k=>used.has(k)))return false;
  keys.forEach(k=>used.add(k));return true;
 });
}
const featured=[
 ["mint","Mint","Finans","Mobil","#bce585","Harcama analizi","Kartlar","Hesap hareketleri"],
 ["forma","Forma","Mimarlık","Web","#cdb697","Projeler","Hizmetler","İletişim"],
 ["orbit","Orbit","SaaS","Panel","#9682ef","Satış performansı","Siparişler","Raporlar"],
 ["lumera","Lūmera","Kozmetik","Web","#e4b18c","Ürün galerisi","Kategori filtresi","Alışveriş sepeti","Ödeme adımları"],
 ["rota","Rota","Seyahat","Mobil","#8ac8a7","Rotalar","Gezi planı","Favoriler"],
 ["run","RunCore","Spor","Web","#fc8639","Antrenmanlar","Programlar","Performans"]
];
const art={mint:"brand/gallery/coins.webp",forma:"templates/art/mihenk-architecture.webp",orbit:"brand/gallery/agenda-img-4.webp",lumera:"brand/gallery/category-anthuriums.webp",rota:"templates/art/rota.webp",run:"templates/art/pilates.webp"};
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
// Cover art is local and inert. Only the selected demo ever creates an iframe.
const demos=(root.GitmappDiscoveryDemos?.entries||[]).map(d=>({...d,demo:true}));
const items=[kare,...commerce.slice(0,4),...demos,...featured.map(([id,name,sector,type,accent,...features])=>({id,name,sector,type,accent,features,artId:id,featured:true})),...commerce.slice(4)];
async function catalog(templates){
 const [library,sector,starters]=await Promise.all([import("../catalog/design-library/data.js"),import("../catalog/sector-studio/catalog.js"),import("./seven-starters.js?v=8.1.0")]);
 const {entries}=await sector.getCatalog();
 const designs=library.designExamples.map(d=>({id:"lib-"+d.id,name:d.name,sector:d.category,type:d.kind==="web"?"Web":"Mobil",accent:d.accent,features:[d.browse,d.subject,d.action],cover:"catalog/design-library/covers/"+d.id+".webp",design:d,reference:d.reference}));
 const sectors=entries.map(d=>({id:"sector-"+d.id,name:d.name,sector:d.sector.name,group:d.groupName,type:({mobile:"Mobil",web:"Web",premium:"Panel"})[d.format],accent:d.accent,features:d.options,cover:d.art,sectorEntry:d}));
 const mobile=root.GM_PREMIUM_MOBILE_50.TEMPLATES.map(d=>({id:"brief-"+d.id,name:d.title,sector:d.sectorLabel,type:"Mobil",accent:d.palette.primary,features:d.screens,brief:d,cover:starters.briefArt?.(d.id)||"brand/gallery/agenda-img-4.webp"}));
 const classic=templates.map(d=>({id:"tpl-"+d.id,name:d.name,sector:d.sector,type:d.kind==="site"?"Web":d.type==="panel"?"Panel":"Mobil",accent:d.pr,features:d.feat,template:d}));
 const showcases=root.GitmappAwardShowcase.AWARD_LIVE_EXAMPLES.map(d=>({id:"lab-"+d.id,name:d.title.split(" — ")[0],sector:d.tag,type:"Web",accent:d.palette[1],features:d.skills,lab:d}));
 return [...items,...apple50,...designs,...showcases,...classic,...mobile,...sectors,...refs];
}
const purpose={
 mint:"Kartlarını karşılaştır, harcamalarına bak ve hareketlerine dön.",
 forma:"Akdeniz evleri arasında gezin ve beğendiğin projeleri kaydet.",
 orbit:"Satış performansını, siparişleri ve raporları aynı panelde incele.",
 lumera:"Cilt tipine göre ürünleri süz, sepete ekle ve toplamı gör.",
 rota:"Bir yürüyüş rotası seç ve favorilerine ekle.",
 run:"Antrenman programlarını keşfet ve seçimlerini kaydet."
};
const summary=d=>d.summary||purpose[d.id]||d.design?.description||d.template?.desc||d.brief?.subtitle||d.sectorEntry?.summary||d.lab?.desc;
const tags={Mobil:"mobil app uygulama mobile",Web:"web sitesi site",Panel:"dashboard panel",Oyun:"game oyun"};
const matches=(d,q)=>{
 if(!q)return true;
 const words=fold([d.name,d.appleRef,d.category,d.reference,d.group,d.sector,d.type,tags[d.type],summary(d),...(d.features||[])].join(" "));
 return q.every(s=>words.includes(s));
};
const themeNames={midnight:"Midnight",aurora:"Aurora",carbon:"Carbon",ocean:"Ocean",paper:"Paper",dynamic:"Dynamic"};
const documentTheme=()=>document.documentElement;
function applyTheme(key){
 documentTheme().dataset.studioTheme=Object.hasOwn(themeNames,key)?key:"midnight";
}
if(root.document)try{applyTheme(JSON.parse(localStorage.getItem("gms_studioSevenTheme")))}catch{applyTheme("midnight")}
root.GitmappSeven=function({React,html,Icon,store,track,templates,loadTemplate}){
 const {useState,useEffect,useMemo,useRef}=React;
 const icon=(n,s=18)=>html`<${Icon} n=${n} s=${s}/>`;
 function SevenMark(){return html`<img class="sv-logo" src="brand/app-icon.svg?v=corp3" alt="Gitmapp" width="34" height="34"/>`}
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
  if(d.kare){
   const response=await fetch(new URL("spectrum/kare-studio.html?v=8.6.0",document.baseURI),{credentials:"omit",mode:"same-origin",redirect:"error"});
   if(!response.ok)throw new Error("Stüdyo yüklenemedi.");
   const content=await response.text();
   if(!content.includes('<title>Kare • Reklam Stüdyosu</title>')||!content.includes('id="assets"')||!content.trimEnd().endsWith("</html>"))throw new Error("Eksik stüdyo dosyası.");
   return content;
  }
  if(d.appleApp)return root.GitmappApple50.build(d.id);
  if(d.stylePack)return root.GitmappStylePacks.build(d.id);
  if(d.commerce)return root.GitmappCommerce.build(d.id);
  if(d.edition)return root.GitmappEditions.build(d.id);
  if(d.night)return root.GitmappProjects.project(d.id);
  if(d.demo){
   const doc=root.GitmappDiscoveryDemos.build(d.id);
   if(typeof doc!=="string"||!doc.trim())throw new Error("Demo yüklenemedi.");
   return doc;
  }
  if(d.design)return (await import("../catalog/design-library/project.js")).makeDesignProject(d.design,{embedArt:embed});
  if(d.sectorEntry)return (await import("../catalog/sector-studio/project.js")).buildProject(d.sectorEntry).replace('const key="gitmapp-'+d.sectorEntry.id+'";','const key="gitmapp-'+crypto.randomUUID()+'";');
  if(d.template){
   const result=await loadTemplate(d.template.id);
   if(!result.includes("Gitmapp hazır şablonu"))throw new Error("Şablon yüklenemedi.");
   return result.replace('const key="gitmapp-'+d.template.id+'";','const key="gitmapp-'+crypto.randomUUID()+'";');
  }
  if(d.lab)return d.lab.buildHtml();
  return (await import("./seven-starters.js?v=8.1.0")).starter(d,path(d.cover||art[d.artId]||"brand/gallery/agenda-img-4.webp"));
 }
 function Bookmark({active,toggle}){
  return html`<button type="button" class="sv-save" aria-pressed=${active} aria-label=${active?"Kaydedilenlerden kaldır":"Kaydet"} onClick=${toggle}><svg width="17" height="19" viewBox="0 0 18 20" fill=${active?"currentColor":"none"} stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 18V3Q3 2 4 2H14Q15 2 15 3V18L9 14Z"/></svg></button>`;
 }
 function Detail({item:d,close,open,active,toggle}){
  const ref=useRef(null),alive=useRef(false);
  const [doc,setDoc]=useState(""),[error,fail]=useState(""),[pending,setPending]=useState(false),[attempt,retry]=useState(0);
  const initial=d.type==="Mobil"?"phone":"desktop";
  const [device,setDevice]=useState(d.appleApp||d.night||d.edition||d.commerce||d.kare?initial:"show"),[note,setNote]=useState(""),[stack,setStack]=useState("HTML · CSS · JS");
  const [features,setFeatures]=useState(d.features),[accent,setAccent]=useState(d.accent);
  const palette=d.brief?.palette||d.palette;
  const swatches=[...new Set([d.accent,...(d.lab?.palette||[palette?.accent,palette?.accent2,palette?.bg,palette?.ink,d.design?.background,d.design?.text,d.template?.ac]),"#fbecde","#c07a32","#a8bcbd","#181919"])].filter(Boolean).slice(0,5);
  useEffect(()=>{
   const el=ref.current;el.showModal();alive.current=true;
   return()=>{alive.current=false;el.close()};
  },[]);
  useEffect(()=>{
   let valid=true;
   fail("");
   source(d).then(code=>{if(valid)setDoc(code)}).catch(()=>{if(valid)fail("Önizleme yüklenemedi.")});
   return()=>{valid=false};
  },[attempt]);
  const business=!!(d.commerce||d.kare);
  const canDownload=business||!!d.appleApp;
  // The host's preview sandbox intentionally disallows downloads, so offer the clean file outside it.
  const preview=useMemo(()=>business?doc.replace("<head>",'<head><meta name="gitmapp-demo" content="1">'):doc,[doc,business]);
  function downloadStarter(){
   if(!doc)return;
   const url=URL.createObjectURL(new Blob([doc],{type:"text/html;charset=utf-8"}));
   const a=document.createElement("a");a.href=url;a.download="Gitmapp-"+d.id+".html";
   document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  async function start(){
   if(pending||!doc)return;
   setPending(true);fail("");
   try{
    const content=d.stylePack?root.GitmappStylePacks.build(d.id,{forStudio:true}):d.design?await source(d,true):doc;
    if(!alive.current)return;
    const requests=[d.appleApp?root.GitmappApple50.prompt(d.id):null,d.stylePack?root.GitmappStylePacks.prompt(d.id):null,d.brief?.prompt,stack!=="HTML · CSS · JS"?"Bu taslağı "+stack+" ile yeniden kur.":null,accent!==d.accent?"Vurgu rengini "+accent+" yap.":null,features.length!==d.features.length?"Yalnız seçilen bileşenleri kullan: "+(features.join(", ")||"boş başlangıç"):null,note.trim()].filter(Boolean);
    track(d.stylePack?"style_pack_use":d.appleApp?"apple50_use":"template_use",{repo:"seven:"+d.id});
    open({seven:true,title:d.name,kind:d.type==="Oyun"?"game":d.type==="Web"?"site":"app",html:content,previewDevice:device==="show"?initial:device,templatePrompt:requests.join("\n")});
   }catch{if(alive.current)fail("Proje açılamadı. Bağlantını kontrol edip yeniden dene.")}
   finally{if(alive.current)setPending(false)}
  }
  return html`<dialog ref=${ref} class="sv-detail" aria-label=${d.name} onCancel=${close} style=${{"--shot":d.accent}}>
   <header><button type="button" class="sv-back" onClick=${close}>${icon("arrowLeft")} Keşfet</button><${Bookmark} active=${active} toggle=${toggle}/></header>
   <div class="sv-intro"><h2>${d.name}</h2><small>${d.appleApp?d.category+" · "+d.appleRef+" ilhamı":d.sector+" · "+d.type}</small></div>
   <div class="sv-split"><div class="sv-preview">
    <div class="sv-switch" role="group" aria-label="Önizleme görünümü">${[["show","Sunum"],["desktop","Masaüstü"],["tablet","Tablet"],["phone","Mobil"]].filter(([key])=>!business||key!=="show").map(([key,name])=>html`<button key=${key} type="button" aria-pressed=${device===key} onClick=${()=>setDevice(key)}>${name}</button>`)}</div>
    <div class="sv-stage" data-device=${device}>${device==="show"?html`
     ${d.stylePack?html`<img class="sv-show" src=${d.cover} alt=${d.name+" stil paketi: tanıtım görseli ve örnek ekranlar"}/>`:d.id==="lumera"?html`<img class="sv-show" src="brand/seven/show.webp" alt="Lūmera mağazası, masaüstü ve telefon sunumu"/>`:html`<${Cover} item=${d} large=${true}/>`}
     <button type="button" class="sv-play" onClick=${()=>setDevice(initial)} disabled=${!doc}>${d.type==="Oyun"?"Oyunu oyna":"Demoyu dene"} <span aria-hidden="true">↗</span></button>
    `:doc?html`<iframe title=${d.name+" önizlemesi"} srcDoc=${preview} sandbox="allow-scripts" referrerPolicy="no-referrer"/>`:html`<span role="status">${error||"Hazırlanıyor…"}</span>`}</div>
   </div>
   <section class="sv-info">
    <p class="sv-summary">${summary(d)}</p>
    ${d.appleApp&&html`<div class="sv-apple50-meta">${d.features.map(f=>html`<span key=${f} class="sv-apple50-badge">${f}</span>`)}</div>`}
    <p class="sv-meta">${d.appleApp?"Tek seferde çalışan uygulama · Örnek veriler · "+d.appleRef+" deneyiminden esinlenen özgün Apple HIG şablonu":d.stylePack?"Stil paketi · Renkler, yazı, köşeler ve bileşen kuralları senin fikrine uygulanır. Örnek veriler yer tutucudur.":business?"Örnek veriler · Stüdyo ve indirme için başlangıç şablonu kullanılır. Girdilerini korumak için önce araçtan JSON al.":d.brief?"Örnek ekran · Mobil fikir":"Etkileşimli demo · Örnek veriler"}</p>
    ${d.appleApp&&d.nextSteps?.length>0&&html`<div class="sv-apple50-steps"><strong>Geliştirme önerileri (isteme ekle)</strong><div>${d.nextSteps.map(step=>html`<button type="button" key=${step} onClick=${()=>setNote(prev=>prev.trim()?prev.trim()+"\n- "+step:"- "+step)}>+ ${step}</button>`)}</div></div>`}
    ${error&&html`<span role="alert">${error} ${!doc&&html`<button type="button" onClick=${()=>retry(n=>n+1)}>Tekrar dene</button>`}</span>`}
    <button class="sv-launch" type="button" onClick=${start} disabled=${pending||!doc}>${pending?"Açılıyor…":d.stylePack?"Bu stille oluştur ↗":d.appleApp?"Stüdyo’da Geliştir ↗":"Stüdyo’da başla ↗"}</button>
    ${canDownload&&html`<button type="button" class="sv-back" disabled=${!doc} onClick=${downloadStarter}>${d.appleApp?"Çalışan HTML’i indir":"Başlangıç şablonunu indir"}</button>`}
    <details class="sv-options"><summary>Projeyi özelleştir</summary>
     <label>Hedef altyapı<select value=${stack} onChange=${e=>setStack(e.target.value)}>${["HTML · CSS · JS","Next.js + Tailwind","React + Vite","Vue"].map(name=>html`<option key=${name}>${name}</option>`)}</select></label>
     <fieldset><legend>Renk paleti</legend><div class="sv-colors">${swatches.map(col=>html`<button type="button" key=${col} aria-label=${"Renk "+col} style=${{backgroundColor:col}} aria-pressed=${col===accent} onClick=${()=>setAccent(col)}/>`)}</div></fieldset>
     <fieldset><legend>Bileşenler</legend>${d.features.map((f,i)=>html`<label key=${i}>${f}<input type="checkbox" checked=${features.includes(f)} onChange=${e=>setFeatures(e.target.checked?[...features,f]:features.filter(x=>x!==f))}/></label>`)}</fieldset>
     <textarea aria-label="Değişiklik isteği" placeholder="Neyi değiştirmek istersin?" value=${note} onInput=${e=>setNote(e.target.value)}/>
     <p>Seçimlerin düzenlenebilir bir isteme eklenir. Modeli sen gönderince çalıştırırız.</p>
    </details>
   </section></div>
  </dialog>`;
 }
 function Cover({item:d,large=false}){
  const demoImg=useMemo(()=>d.demo?root.GitmappDiscoveryDemos.cover(d.id):null,[d]);
  if(d.appleApp)return html`<span class="edition-cover" data-format="Mobil" style=${{"--edition":d.palette?.accent||d.accent}}><img src=${root.GitmappApple50.cover(d.id)} alt="" loading=${large?"eager":"lazy"} decoding="async"/></span>`;
  if(d.stylePack)return html`<span class="edition-cover sv-pack" style=${{"--edition":d.accent}}><img src=${d.cover} alt="" decoding="async" loading=${large?"eager":"lazy"}/></span>`;
  if(d.kare)return html`<span class="edition-cover" style=${{background:"#3f2519"}}><img src="spectrum/kare-cover.svg?v=8.6.0" alt="" decoding="async" loading="lazy"/></span>`;
  if(d.commerce)return html`<span class="edition-cover" data-format="Panel" style=${{"--edition":d.accent}}><img style=${{objectFit:"contain"}} src=${root.GitmappCommerce.cover(d.id)} alt="" loading="lazy" decoding="async"/></span>`;
  if(d.edition)return html`<span class="edition-cover" data-format=${d.type} style=${{"--edition":d.accent}}>
   <img src=${d.cover} alt="" decoding="async"/>${d.type==="Mobil"&&html`<span><strong>${d.name}</strong><small>${d.features.join(" · ")}</small></span>`}
  </span>`;
  if(d.night)return html`<span class="night-poster" data-kind=${d.type} style=${{"--paper":d.accent,"--ink":d.ink}}>
   <span><b>${d.name}</b><small>${d.category}</small><em>${d.title} ↗</em></span>
   <span class="night-device"><img src=${d.cover} alt="" decoding="async"/><strong>${d.title}</strong><i/><i/></span>
  </span>`;
  const image=(src,cls="")=>html`<img class=${cls} src=${src} alt="" loading=${large||d.featured?"eager":"lazy"} decoding="async"/>`;
  const brief=d.brief,sector=d.sectorEntry,p=brief?.palette;
  const mode=d.featured?"hero":d.demo?"demo":d.design?"design":d.template?"classic":brief?"brief":sector?sector.format:d.lab?"lab":"link";
  const style={"--cover":d.accent||"#7886a2","--paper":p?.bg||d.lab?.palette[0]||"#fff","--ink":p?.ink||d.lab?.palette[3]||"#171b2d","--spot":p?.accent||d.template?.ac||d.lab?.palette[2]||d.accent||"#92abe1"};
  const base=d.template&&"templates/previews/"+d.template.id;
  return html`<span class=${"sv-cover"+(d.featured&&!large?" sv-featured":"")} data-mode=${mode} data-kind=${d.type} data-id=${d.id} data-theme=${brief?.sector||d.design?.layout||(sector?sector.position%3:undefined)} style=${style} aria-hidden="true">
   ${d.demo?image(demoImg):d.featured?image("brand/seven/"+d.id+".webp"):d.design?image(d.cover):d.template?html`
    ${image(base+".webp","sv-wide")}${image(base+"-mobile.webp","sv-handset")}
   `:d.lab?html`<span class="sv-object"/><span class="sv-label"><strong>${d.name}</strong><small>${d.sector}</small></span>`
   :d.source?html`${image(art[d.artId])}<span class="sv-label"><strong>${d.name}</strong><small>${d.source} ↗</small></span>`
   :html`
    <span class="sv-layout">
     ${image(d.cover)}
     <span class="sv-logo-line">${d.name}</span>
     <strong>${brief?brief.metric:sector.record}</strong>
     <span class="sv-rows">${d.features.slice(0,3).map(f=>html`<span key=${f}>${f}<i>↗</i></span>`)}</span>
    </span>
   `}
   ${!large&&!d.url&&html`<span class="sv-peek">↗</span>`}
  </span>`;
 }
 // One transient return point, never persisted or shared between accounts.
 let returnTo;
 function NightRail({select,saved,toggle}){
  const rail=useRef(null);
  function step(dir){
   const row=rail.current;
   const distance=row.children[1].offsetLeft-row.children[0].offsetLeft;
   const end=row.scrollWidth-row.clientWidth;
   const left=dir>0&&row.scrollLeft>=end-2?0:dir<0&&row.scrollLeft<=1?end:row.scrollLeft+dir*distance;
   row.scrollTo({left,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  }
  return html`<section class="night-rail" aria-label="Yeni tasarımlar" aria-roledescription="kaydırmalı galeri">
   <header><h3>Yeni tasarımlar</h3>
    <button type="button" aria-label="Önceki tasarım" onClick=${()=>step(-1)}>←</button>
    <button type="button" aria-label="Sonraki tasarım" onClick=${()=>step(1)}>→</button></header>
   <div class="night-deck" ref=${rail}>${collection.map(d=>html`<article key=${d.id} data-night=${d.id}>
    <button class="sv-card" aria-haspopup="dialog" type="button" aria-label=${d.name+" tasarımını aç"} onClick=${()=>select(d)}><${Cover} item=${d}/></button>
    <footer><strong>${d.name}</strong><small>${d.sector} / ${d.type}</small>
     <${Bookmark} active=${saved.includes(d.id)} toggle=${()=>toggle(d)}/></footer>
   </article>`)}</div>
  </section>`;
 }
 function SevenGallery({account,open,toast,go,curatedOnly=false}){
  const key="seven:saved:"+(account||"guest");
  const grid=useRef(null);
  const [back]=useState(()=>returnTo?.key===key&&returnTo.route===root.location.hash?returnTo:null);
  const [all,setAll]=useState(curatedOnly?demos:items),[issue,setIssue]=useState(false),[attempt,retry]=useState(0);
  const [query,search]=useState(back?.query||""),[searching,showSearch]=useState(!!back?.searching),[sector,setSector]=useState(back?.sector||""),[type,setType]=useState(back?.type||"Öne çıkanlar"),[only,setOnly]=useState(!!back?.only),[appleGroup,setAppleGroup]=useState("all");
  const [saved,save]=useState(()=>store().get(key,[])),[detail,select]=useState(null),[limit,more]=useState(back?.limit||18);
  useEffect(()=>{
   if(returnTo?.key!==key)returnTo=null;
   save(store().get(key,[]));select(null);
  },[key]);
  useEffect(()=>{if(curatedOnly){setAll(demos);return}let active=true;setIssue(false);catalog(templates()).then(list=>{if(active)setAll(list)}).catch(()=>{if(active)setIssue(true)});return()=>{active=false}},[attempt,curatedOnly]);
  useEffect(()=>{
   if(curatedOnly)return;
   const onFocus=e=>{
    const next=e?.detail?.type;
    if(!next)return;
    setOnly(false);setSector("");search("");setType(next);
    if(next==="Apple 50"){setAppleGroup("all");more(50)}
    if(e?.detail?.scroll){
     requestAnimationFrame(()=>{
      const host=grid.current?.closest?.(".gm-home-gallery-sheet")||grid.current?.closest?.(".sv-gallery");
      if(host)host.scrollIntoView({behavior:matchMedia?.("(prefers-reduced-motion: reduce)")?.matches?"auto":"smooth",block:"start"});
     });
    }
   };
   addEventListener("gm:discover-focus",onFocus);
   return()=>removeEventListener("gm:discover-focus",onFocus);
  },[curatedOnly]);
  useEffect(()=>{
   if(!back||returnTo!==back)more(type==="Apple 50"?50:18);
  },[query,sector,type,only,appleGroup]);
  useEffect(()=>{
   if(!back||returnTo!==back||all===items&&!issue)return;
   const id=requestAnimationFrame(()=>{
    if(returnTo!==back)return;
    returnTo=null;
    const target=[...grid.current.closest(".sv-gallery").querySelectorAll("[data-design],[data-night]")].find(el=>(el.dataset.design||el.dataset.night)===back.id);
    target?.querySelector(".sv-card")?.focus({preventScroll:true});
    target?.scrollIntoView({block:"center"});
   });
   return()=>cancelAnimationFrame(id);
  },[all,issue,back]);
  const showRail=!curatedOnly&&!only&&!sector&&!query.trim()&&type==="Öne çıkanlar"&&collection.length>0;
  const appleFeatured=useMemo(()=>{
   const picks=["apple-notes","apple-fitness","apple-wallet","apple-music","apple-weather","apple-sky"];
   const chosen=picks.map(id=>apple50.find(a=>a.id===id)).filter(Boolean);
   return chosen.length>=6?chosen:apple50.slice(0,6);
  },[]);
  const normSector=s=>String(s||"").toLocaleLowerCase("tr").replace(/&/g," ve ").replace(/\b(ve\s+iç\s+mimarlık|iç\s+mekân)\b/g,"iç mekan").replace(/\s+/g," ").trim();
  const sectors=useMemo(()=>{
   const map=new Map();
   for(const d of (curatedOnly?all:[...collection,...packs,...archive,...all])){
    const raw=String(d.sector||"").trim();
    if(!raw)continue;
    const key=normSector(raw);
    if(!map.has(key))map.set(key,raw);
   }
   return [...map.values()].sort((a,b)=>a.localeCompare(b,"tr"));
  },[all]);
  const results=useMemo(()=>{
   const q=query.trim()?fold(query.trim()).split(/\s+/):null;
   if(type==="Apple 50"){
    return apple50.filter(d=>(!only||saved.includes(d.id))&&(appleGroup==="all"||d.group===appleGroup)&&matches(d,q));
   }
   const targetSec=sector?normSector(sector):"";
   const pool=curatedOnly||showRail?all:[...collection,...packs,...all,...archive];
   const filtered=pool.filter(d=>(!only||saved.includes(d.id))&&(!targetSec||normSector(d.sector)===targetSec)&&
    (type==="Öne çıkanlar"?(!d.url||only):type==="Asistan"?(d.sector==="Yapay zekâ"||/asistan|bot|destek|whatsapp|telegram|randevu|eposta/i.test((d.name||"")+" "+(d.sector||"")+" "+(d.type||""))):topics.includes(type)?!d.url&&topicMatch(d,type):
     type===d.type||type==="Popüler"&&d.demo||type==="3D"&&d.lab||type==="Animasyon"&&d.lab||type==="Yapay zekâ"&&(d.sector==="Yapay zekâ"||/yapay zek[aâ]|\bai\b|asistan/i.test((d.name||"")+" "+(d.sector||""))))&&matches(d,q));
   return only?filtered:distinct(filtered,showRail);
  },[all,sector,type,only,query,saved,showRail,curatedOnly,appleGroup]);
  function launch(project){
   returnTo={key,route:root.location.hash,id:detail.id,query,searching,sector,type,only,limit};
   open(project);
  }
  function toggle(d){
   const next=saved.includes(d.id)?saved.filter(x=>x!==d.id):[...saved,d.id];
   if(store().set(key,next))save(next);else toast("Cihazda kayıt alanı kalmadı.");
  }
  const Editorial = useMemo(() => (root.GitmappEditorial ? root.GitmappEditorial.create({React,html,Icon}) : null), []);
  const card=d=>html`<article key=${d.id} data-design=${d.id}>
    ${d.url?html`<a aria-label=${d.name+" · "+d.source+" (yeni sekme)"} href=${d.url} target="_blank" rel="noopener noreferrer"><${Cover} item=${d}/></a>`:html`<button type="button" class="sv-card" aria-haspopup="dialog" aria-label=${d.name+" tasarımını aç"} onClick=${()=>select(d)}><${Cover} item=${d}/></button>`}
    <footer>${Editorial&&html`<${Editorial.SquircleIcon} item=${d} size=${34}/>`}<span class="sv-caption"><strong>${d.name}</strong><small>${d.appleApp?d.category:d.sector} · ${d.appleApp?"Çalışır":d.brief?"Mobil fikir":d.type}</small></span>${d.appleApp&&html`<span class="sv-apple50-badge">Apple</span>`}${d.stylePack&&html`<span class="sv-edition">Stil</span>`}${(d.commerce||d.kare)&&html`<span class="sv-edition">Araç</span>`}${d.demo?html`<span class="sv-edition">${d.type==="Oyun"?"Oyna":"Demo"}</span>`:!d.url&&!d.appleApp&&html`<span class="sv-card-open-hint" aria-hidden="true">İncele</span>`}<${Bookmark} active=${saved.includes(d.id)} toggle=${()=>toggle(d)}/></footer>
   </article>`;
  const tabs=curatedOnly?["Öne çıkanlar",...new Set(demos.map(d=>d.type))]:["Öne çıkanlar",...(apple50.length>0?["Apple 50"]:[]),"Asistan","Oyun",...topics.filter(t=>t!=="Oyun"),"Mobil","Web","Panel","Popüler","Ödüllüler","Animasyon","3D","Yapay zekâ"];
  const assistantCards=!curatedOnly&&root.GitmappStartShowcase?.CARDS?.assistant||[];
  return html`<section class="sv-gallery" data-curated=${curatedOnly?"true":"false"} aria-label=${curatedOnly?"Yeni etkileşimli şablonlar":"Tasarım galerisi"}>
   <header><h2>${curatedOnly?"Yeni etkileşimli şablonlar":"Keşfet"}</h2><button aria-label="Tasarımlarda ara" aria-expanded=${searching} onClick=${()=>{showSearch(!searching);search("")}}>${icon("search",20)}</button>
   <button aria-label="Kaydedilenler" aria-pressed=${only} onClick=${()=>{setOnly(!only);setType("Öne çıkanlar");setSector("");search("")}}>${icon("bookmark")}<span>Kaydedilenler</span></button></header>
   ${searching&&html`<input type="search" autoFocus placeholder="Tasarım, sektör veya özellik ara" aria-label="Tasarım ara" value=${query} onChange=${e=>search(e.target.value)}/>`}
   <div class="sv-filters"><div>${tabs.map(tab=>html`<button key=${tab} aria-pressed=${type===tab} onClick=${()=>{setType(tab);setSector("");if(tab==="Apple 50"){setAppleGroup("all");more(50)}}}>${tab==="Ödüllüler"&&icon("trophy",16)}${({Mobil:"Mobil uygulama",Web:"Web sitesi",Asistan:"Asistanlar"})[tab]||tab}</button>`)}</div>
   <select aria-label="Sektörler" value=${sector} onChange=${e=>setSector(e.target.value)}><option value="">Sektörler</option>${sectors.map(s=>html`<option key=${s} value=${s}>${s}</option>`)}</select></div>
   ${!curatedOnly&&type==="Apple 50"&&apple50.length>0&&html`<div class="sv-apple50-rail">
    <div class="sv-apple50-head">
     <div><h3>Apple 50 Premium Uygulama</h3><p>50 tamamen farklı kategori ve özellikte, tek seferde çalışan Apple HIG uygulaması. İstediğini açıp dene, ardından tek dokunuşla Stüdyo’da geliştir.</p></div>
     <span class="sv-apple50-badge">${results.length} / ${apple50.length} uygulama</span>
    </div>
    <div class="sv-apple50-groups" role="group" aria-label="Apple 50 kategori grupları">
     ${appleGroups.map(g=>html`<button type="button" key=${g.id} aria-pressed=${appleGroup===g.id} onClick=${()=>setAppleGroup(g.id)}>${g.label}</button>`)}
    </div>
   </div>`}
   ${!curatedOnly&&!only&&!sector&&!query.trim()&&type==="Asistan"&&assistantCards.length>0&&html`<section class="gm-assistant-explore" aria-label="Örnek asistanlar">
    <div class="gm-assistant-explore-head">
     <div>
      <h3>Sana özel asistanlar</h3>
      <p>Örnekleri incele, ihtiyacına uyanı seç ve kendi asistanını adım adım oluştur.</p>
     </div>
     <button type="button" class="gm-assistant-explore-new" onClick=${()=>dispatchEvent(new CustomEvent("gm:open-assistant-creator",{detail:{}}))}>Sıfırdan oluştur</button>
    </div>
    <div class="gm-assistant-explore-grid">
     ${assistantCards.map(item=>html`<article key=${item.id} class="gm-assistant-card">
      <div class="gm-assistant-card-media">
       <img src=${item.img} alt="" loading="lazy" decoding="async" width="320" height="200"/>
      </div>
      <div class="gm-assistant-card-body">
       <strong>${item.name||item.label}</strong>
       <p>${item.prompt}</p>
       <button type="button" class="gm-assistant-card-cta" onClick=${()=>dispatchEvent(new CustomEvent("gm:open-assistant-creator",{detail:{name:item.name||item.label,goal:item.prompt}}))}>Seç ve oluştur</button>
      </div>
     </article>`)}
    </div>
   </section>`}
   ${!curatedOnly&&!only&&!sector&&!query.trim()&&(type==="Oyun"||type==="Öne çıkanlar"&&root.location.hash.startsWith("#magaza"))&&root.GMArcade&&html`<section class="gm-arcade" aria-label="Oynanabilir başlangıçlar">
    <h3>Oyun atölyesi</h3><p>Popüler oyun mekaniklerinden özgün başlangıçlar · <a href="https://sensortower.com/blog/top-10-worldwide-mobile-games-by-revenue-and-downloads-in-may-2025" target="_blank" rel="noopener noreferrer" style=${{display:"inline-flex",alignItems:"center",minHeight:"36px",paddingInline:"4px"}}>İndirme eğilimleri ↗</a></p>
    <div>${root.GMArcade.games.map(([title,genre,ref],i)=>html`<button key=${title} type="button" onClick=${()=>{track("studio_game_open",{query:title});open(root.GMArcade.project(i))}} aria-label=${title+" oyununu Stüdyo’da aç"}>
      <canvas width="400" height="480" aria-hidden="true" ref=${el=>root.GMArcade.cover(el,i)}></canvas>
      <strong>${title} ↗</strong><span>${genre}</span><small>${i<3?ref+" türünde":"Özgün oyun"}</small>
    </button>`)}</div>
   </section>`}
   ${showRail&&html`<${NightRail} select=${select} saved=${saved} toggle=${toggle}/>`}
   ${showRail&&packs.length>0&&html`<section class="sv-packs" aria-labelledby="sv-packs-title"><h3 class="edition-title" id="sv-packs-title">Stil paketleri <small>Tanıtımı incele, demoyu dene, aynı stille oluştur</small></h3><div class="sv-pack-row">${packs.map(card)}</div></section>`}
   ${showRail&&apple50.length>0&&html`<section class="sv-apple50-rail" aria-labelledby="sv-apple50-title">
    <div class="sv-apple50-head">
     <div><h3 id="sv-apple50-title">Apple 50 Premium Uygulama</h3><p>50 farklı kategoride tek seferde çalışan arayüzler · Aç, kullan ve Stüdyo’da geliştir</p></div>
     <button type="button" class="sv-apple50-all" onClick=${()=>{setType("Apple 50");setAppleGroup("all");more(50)}}>50 Uygulamanın Tamamını Gör →</button>
    </div>
    <div class="sv-apple50-grid">${appleFeatured.map(card)}</div>
   </section>`}
   ${issue&&html`<button onClick=${()=>retry(attempt+1)}>Katalog yüklenemedi · Tekrar dene</button>`}
   ${!results.length&&html`<div class="sv-empty" role="status"><p>${only?"Bu seçimde kayıtlı tasarım yok.":"Bu filtreyle eşleşen tasarım yok."}</p>${(sector||query.trim()||type!=="Öne çıkanlar"||only)&&html`<button type="button" class="sv-reset-btn" onClick=${()=>{setType("Öne çıkanlar");setSector("");search("");setOnly(false);setAppleGroup("all")}}>Filtreyi sıfırla</button>`}</div>`}
   ${showRail&&html`<h3 class="edition-title">Editörün seçkisi <small>${results.length} tasarım</small></h3>`}
   <div class="sv-grid" ref=${grid}>${results.slice(0,limit).map(card)}</div>
   ${results.length>limit&&html`<button class="sv-next" onClick=${()=>more(n=>n+18)}>Daha fazla göster · ${limit} / ${results.length}</button>`}
   ${detail&&html`<${Detail} item=${detail} active=${saved.includes(detail.id)} toggle=${()=>toggle(detail)} open=${launch} close=${()=>select(null)}/>`}
  </section>`;
 }
 return {SevenGallery,SevenTheme,SevenMark,SevenWave};
};
})(window);
