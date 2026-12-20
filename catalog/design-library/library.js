function DesignLibrary({onUse}){
 const [bundle,setBundle]=useState(null),[error,setError]=useState(false),[request,retry]=useState(0);
 const [tab,setTab]=useState("examples"),[category,setCategory]=useState(""),[kind,setKind]=useState("");
 const [query,setQuery]=useState(""),[limit,setLimit]=useState(20),[selected,setSelected]=useState(null);
 useEffect(()=>{
  let active=true;
  setError(false);
  Promise.all([import("./data.js?v=9.52.3"),import("./project.js?v=9.52.3")])
   .then(([data,project])=>{if(active)setBundle({...data,...project})})
   .catch(()=>{if(active)setError(true)});
  return()=>{active=false};
 },[request]);
 const normalized=query.trim().toLocaleLowerCase("tr");
 const filtered=bundle?.designExamples.filter(example=>(!category||example.layout===category)&&
  (tab==="references"||!kind||example.kind===kind)&&
  [example.name,example.reference,example.description,example.category,example.domain].join(" ").toLocaleLowerCase("tr").includes(normalized))||[];
 const paginate=setter=>value=>{setter(value);setLimit(20)};
 return html`<main class="explore design-library">
  <header class="design-library-intro">
   <div><h1>Tasarım kütüphanesi</h1><p>Gerçek ürünlerin iş akışlarını incele. Özgün uygulama ve web örneklerini dene, birini seçip Stüdyo’da geliştir.</p></div>
   <div class="dl-mark" aria-hidden="true"><i></i><i></i><i></i></div>
  </header>
  <div class="dl-tabs" role="group" aria-label="Kütüphane görünümü">
   <button type="button" aria-pressed=${tab==="examples"} onClick=${()=>paginate(setTab)("examples")}>Çalışan örnekler <span>${bundle?.designExamples?.length||10}</span></button>
   <button type="button" aria-pressed=${tab==="references"} onClick=${()=>paginate(setTab)("references")}>Ürün referansları <span>${bundle?.designExamples?.length||10}</span></button>
  </div>
  ${error?html`<p role="alert">Kütüphane yüklenemedi. <button type="button" onClick=${()=>retry(v=>v+1)}>Yeniden dene</button></p>`:!bundle?html`<p role="status">Örnekler yükleniyor…</p>`:html`
   <div class="dl-filters">
    <label>Arama <input type="search" value=${query} onInput=${event=>paginate(setQuery)(event.target.value)} placeholder="Ürün, sektör veya örnek adı"/></label>
    <label>Kategori <select value=${category} onChange=${event=>paginate(setCategory)(event.target.value)}><option value="">Tüm kategoriler</option>${bundle.shelves.map(shelf=>html`<option key=${shelf.layout} value=${shelf.layout}>${shelf.label}</option>`)}</select></label>
    ${tab==="examples"&&html`<label>Tür <select value=${kind} onChange=${event=>paginate(setKind)(event.target.value)}><option value="">Tüm türler</option><option value="app">Uygulama</option><option value="web">Web sitesi</option></select></label>`}
    <small role="status">${filtered.length} ${tab==="examples"?"örnek":"referans"}</small>
   </div>
   ${tab==="references"&&html`<details class="dl-method"><summary>Seçki nasıl hazırlandı?</summary><p>Web ziyaretleri, mobil indirme listeleri ve kategori çeşitliliği birlikte değerlendirildi. Seçkiyi kategoriye göre süzebilirsin.</p>
    <ul>${bundle.evidence.map(([name,url])=>html`<li key=${url}><a href=${url} rel="noopener" target="_blank">${name}</a></li>`)}</ul>
   </details>`}
   ${!filtered.length?html`<p>Bu filtrelere uygun sonuç yok.</p>`:tab==="examples"?html`
    <div class="dl-grid">${filtered.slice(0,limit).map(example=>html`
     <article class="dl-card" key=${example.id} style=${{"--dl-card":example.background}}>
      <button type="button" class="dl-card-hit" aria-label=${example.name+" örneğini aç"} onClick=${()=>setSelected(example)}>
       <span class="dl-cover"><img src=${"catalog/design-library/covers/"+example.id+".webp"} alt="" width="720" height="432" loading="lazy" decoding="async"/></span>
       <span class="dl-card-info"><span><small>${example.category} · ${example.kind==="app"?"Uygulama":"Web sitesi"}</small><strong>${example.name}</strong><span>${example.description}</span></span><span class="dl-arrow" aria-hidden="true"><${Icon} n="arrowRight" s=${18}/></span></span>
      </button>
     </article>`)}</div>`:html`
    <ul class="dl-references">${filtered.slice(0,limit).map(example=>html`<li key=${example.id}>
      <div><strong>${example.reference}</strong><small>${example.category}</small></div>
      <div><b>${example.browse} → ${example.subject} → ${example.action}</b><small>${example.description}</small></div>
      <button type="button" onClick=${()=>setSelected(example)}>${example.name} örneği</button><a href=${example.url} target="_blank" rel="noopener">${example.reference} sitesini aç</a>
    </li>`)}</ul>`}
   ${filtered.length>limit&&html`<button type="button" class="dl-more" onClick=${()=>setLimit(current=>current+20)}>Daha fazla göster</button>`}
  `}
  ${selected&&html`<${DesignExampleDialog} example=${selected} bundle=${bundle} close=${()=>setSelected(null)} onUse=${onUse}/>`}
 </main>`;
}

function DesignExampleDialog({example,bundle,close,onUse}){
 const dialog=useRef(null);
 const [device,setDevice]=useState(()=>matchMedia("(max-width:700px)").matches?"phone":"desktop"),[source,setSource]=useState(""),[failed,setFailed]=useState(false),[attempt,retry]=useState(0),[details,setDetails]=useState(false);
 useEffect(()=>{
  const element=dialog.current,trigger=document.activeElement;
  element.showModal();
  return()=>{element.close();if(trigger?.isConnected)trigger.focus({preventScroll:true})};
 },[]);
 useEffect(()=>{
  let active=true;setFailed(false);
  bundle.makeDesignProject(example).then(result=>{if(active)setSource(result)}).catch(()=>{if(active)setFailed(true)});
  return()=>{active=false};
 },[example,bundle,attempt]);
 const [downloadState,setDownloadState]=useState("");
 const prepared=useMemo(()=>source?frameDoc(withStoreShim(source),CLIPBOARD_FEEDBACK_SCRIPT):"",[source]);
 async function download(){
  setDownloadState("loading");
  try{
   const documentSource=await bundle.makeDesignProject(example,{embedArt:true});
   const url=URL.createObjectURL(new Blob([documentSource],{type:"text/html;charset=utf-8"}));
   const link=document.createElement("a");link.href=url;link.download=example.id+".html";link.click();
   setTimeout(()=>URL.revokeObjectURL(url),1000);
   setDownloadState("");
  }catch{setDownloadState("error")}
 }
 function start(){
  onUse({id:example.id,name:example.name,desc:example.description,kind:example.kind==="web"?"site":"app",workflow:true,openDesign:true,templateSource:source,pr:example.accent,ac:example.background,sector:example.category,emoji:"✦",feat:example.skills.map(id=>bundle.techniques[id][0]),previewDevice:device});
 }
 return ReactDOM.createPortal(html`<dialog class="dl-dialog" ref=${dialog} aria-label=${example.name} onCancel=${event=>{event.preventDefault();close()}} onClick=${event=>{if(event.target===dialog.current)close()}}>
  <header class="dl-dialog-head">
   <div><small>${example.category}</small><h2>${example.name}</h2></div>
   <div class="dl-device" role="group" aria-label="Önizleme cihazı">${TPL_DEVICES.map(([id,,name])=>html`<button key=${id} type="button" aria-pressed=${id===device} onClick=${()=>setDevice(id)}>${name}</button>`)}</div>
   <div class="dl-dialog-actions">
    <button type="button" aria-expanded=${details} onClick=${()=>setDetails(!details)}>Akış ve kaynaklar</button>
    <button type="button" disabled=${!source||downloadState==="loading"} onClick=${download}>${downloadState==="loading"?"HTML hazırlanıyor…":"HTML indir"}</button>
    <button type="button" class="dl-main" disabled=${!source} onClick=${start}>Stüdyo’da aç</button>
    <button type="button" aria-label="Önizlemeyi kapat" onClick=${close}>×</button>
   </div>
  </header>
  ${details&&html`<aside class="dl-notes"><p>${example.description}</p><dl><div><dt>Örnek akış</dt><dd>${example.browse} → ${example.subject} → ${example.action}</dd></div>
   <div><dt>İncelenen ürün</dt><dd><a href=${example.url} target="_blank" rel="noopener">${example.reference}</a></dd></div></dl>
   <ul>${example.skills.map(id=>{const [skill,name,url]=bundle.techniques[id];return html`<li key=${id}>${skill} <a href=${url} target="_blank" rel="noopener">${name}</a></li>`})}</ul></aside>`}
  ${downloadState==="error"&&html`<p role="alert">Görseller indirilemedi. HTML indirmeyi tekrar deneyin.</p>`}
  <div class="dl-viewport">
   ${failed?html`<p role="alert">Örnek yüklenemedi. <button type="button" onClick=${()=>retry(v=>v+1)}>Yeniden dene</button></p>`:prepared?html`<${TemplateViewport} device=${device}><iframe title=${example.name+" canlı örnek"} sandbox="allow-scripts allow-forms" srcDoc=${prepared}></iframe></${TemplateViewport}>`:html`<p role="status">Örnek açılıyor…</p>`}
  </div>
 </dialog>`,document.body);
}
