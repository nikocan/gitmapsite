/* Account-private research and Turkish product briefs for one-click Studio creation. Source strings are displayed as text. */
(function(root){
 const safeLayout=new Set(["ticaret","sosyal","is","oyun","egitim","kesfet","medya","arac"]);
 const safeSource=x=>/^https:\/\/(?:news\.ycombinator\.com\/item\?id=\d+|github\.com\/[a-z\d-]+\/[a-z\d._-]+)$/i.test(x||"")?x:null;
 const cleanText=(x,n=220)=>typeof x==="string"?x.replace(/[<>\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim().slice(0,n):"";
 const tone=x=>/^#[\da-f]{6}$/i.test(x||"")?x:"#60a5fa";
 const kindBadge={app:"Web uygulaması",site:"Web sitesi",game:"Oyun"};

 function resolveKind(d){
  if(d&&kindBadge[d.kind])return d.kind;
  if(d?.layout==="oyun")return "game";
  if(d?.layout==="ticaret")return "site";
  return "app";
 }

 function normalizeScreens(d){
  if(Array.isArray(d?.screenDetails)&&d.screenDetails.length){
   const out=d.screenDetails.slice(0,4).map(s=>({
    name:cleanText(typeof s==="string"?s:s?.name,48),
    desc:cleanText(typeof s==="string"?"":s?.desc,140)
   })).filter(s=>s.name);
   if(out.length)return out;
  }
  const list=Array.isArray(d?.screens)?d.screens:[];
  return list.slice(0,4).map(name=>({name:cleanText(name,48),desc:""})).filter(s=>s.name);
 }

 function normalizeFeatures(d){
  if(Array.isArray(d?.features)&&d.features.length){
   return d.features.slice(0,4).map(f=>cleanText(f,90)).filter(Boolean);
  }
  const fallback=[];
  if(d?.goal)fallback.push(cleanText(d.goal,90));
  if(d?.description&&d.description!==d.goal)fallback.push(cleanText(d.description,90));
  return fallback.slice(0,3);
 }

 function buildStudioPrompt(d){
  if(!d||typeof d!=="object")return "";
  const title=cleanText(d.trTitle||d.title,95)||"Yeni Uygulama";
  const category=cleanText(d.category,60)||"Yazılım ve araçlar";
  const kind=resolveKind(d);
  const kindLabel=(kindBadge[kind]||"Web uygulaması").toLocaleLowerCase("tr");
  const summary=cleanText(d.summary||d.description||d.goal,260);
  const problem=cleanText(d.problem,180);
  const audience=cleanText(d.audience,120);
  const screens=normalizeScreens(d);
  const features=normalizeFeatures(d);

  const lines=[
   `“${title}” fikrinden esinlenerek özgün, çalışan ve mobil uyumlu bir Türkçe ${kindLabel} geliştir.`,
   `Kategori: ${category}`
  ];
  if(summary)lines.push(`Amaç: ${summary}`);
  if(problem)lines.push(`Çözdüğü sorun: ${problem}`);
  if(audience)lines.push(`Hedef kitle: ${audience}`);
  if(screens.length){
   lines.push("","Ekranlar:");
   screens.forEach((s,i)=>lines.push(`${i+1}. ${s.name}${s.desc?" — "+s.desc:""}`));
  }
  if(features.length){
   lines.push("","Temel özellikler:");
   features.forEach(f=>lines.push(`- ${f}`));
  }
  lines.push("","Gerçekçi Türkçe örnek verilerle hemen kullanılabilir bir ilk sürüm oluştur. Dış projenin kodunu veya markasını kopyalama; alana uygun, sade ve özgün bir görsel dil kur.");
  return lines.join("\n");
 }

 function InfoGlyph(){
  return htmlRef`
   <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9"/>
    <path d="M12 10v6"/>
    <circle cx="12" cy="7.2" r=".7" fill="currentColor" stroke="none"/>
   </svg>
  `;
 }

 let htmlRef=null;

 function factory({React,html,api}){
  htmlRef=html;
  const {useEffect,useRef,useState}=React;
  const vg=root.GitmappVisualGuide?root.GitmappVisualGuide({React,html}):null;
  const VisualPageHero=vg?.VisualPageHero;
  const CardVisual=vg?.CardVisual;
  return function DailyIdeas({manage=false,onStudio,account}){
   const [state,setState]=useState(null),[selected,select]=useState(null),[error,fail]=useState(""),[pending,wait]=useState(false),[filter,change]=useState("");
   const ref=useRef(null),request=useRef(0);
   async function reload(){const id=++request.current;try{const result=await api("GET","/api/discovery/daily-ideas");if(id===request.current){setState(result);fail("");}}catch(e){if(id===request.current)fail(e.message);}}
   useEffect(()=>{reload();const timer=manage?setInterval(reload,12000):null;return()=>{request.current++;if(timer)clearInterval(timer);};},[account,manage]);
   useEffect(()=>{
    const dlg=ref.current;
    if(!selected||!dlg)return;
    if(!dlg.open)dlg.showModal();
    let pressedOutside=false;
    const isOutside=e=>{const r=dlg.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom};
    const onDown=e=>{pressedOutside=isOutside(e)};
    const onUp=e=>{if(pressedOutside&&isOutside(e))select(null)};
    dlg.addEventListener("pointerdown",onDown);
    dlg.addEventListener("pointerup",onUp);
    return()=>{
     dlg.removeEventListener("pointerdown",onDown);
     dlg.removeEventListener("pointerup",onUp);
     if(dlg.open)dlg.close();
    };
   },[selected]);
   async function act(method,path,body){
    if(pending)return;
    wait(true);fail("");
    try{await api(method,"/api/discovery/daily-ideas"+path,body);await reload();}catch(e){fail(e.message);}finally{wait(false);}
   }
   function sendToStudio(item,autoRunPrompt){
    const title=cleanText(item.trTitle||item.title,95)||"Yeni Uygulama";
    const kind=resolveKind(item);
    const prompt=cleanText(item.buildPrompt,2400)?item.buildPrompt:buildStudioPrompt(item);
    select(null);
    onStudio({
     seven:true,
     title,
     kind,
     html:"",
     autoRunPrompt:!!autoRunPrompt,
     previewDevice:"desktop",
     templatePrompt:prompt
    });
   }
   if(!manage&&!state?.ideas?.length)return null;
   const ideas=state?.ideas||[],visible=ideas.filter(x=>!filter||x.category===filter).slice(0,manage?90:30);
   const categories=[...new Set(ideas.map(x=>x.category))];
   const heroActions=manage?html`
    <button class="btn" type="button" disabled=${pending||!state} onClick=${()=>act("PUT","",{enabled:!state.enabled})}>${state?.enabled?"Günlük araştırmayı durdur":"Günlük araştırmayı aç"}</button>
    <button class="btn g" type="button" disabled=${pending||!state?.enabled||state?.last?.phase==="running"} onClick=${()=>act("POST","/run",{})}>${pending?"Araştırılıyor…":"Şimdi yeni fikir tara"}</button>
   `:null;
   const selScreens=selected?normalizeScreens(selected):[];
   const selFeatures=selected?normalizeFeatures(selected):[];
   const selKind=selected?resolveKind(selected):"app";
   return html`<section class="gm-ideas-wrap" aria-label="Günlük fikirler">
    ${VisualPageHero?html`<${VisualPageHero}
      headingTag="h2"
      eyebrow=${manage?"Günlük Fikir Araştırması · Sana Özel":"Keşfet · Günlük Ürün Brifleri"}
      title=${manage?"Günlük Fikir Laboratuvarı":"Sana Özel Günlük Uygulama Fikirleri"}
      description=${manage?"GitHub ve Hacker News trendlerini her sabah 09.00’da tarar, uygulama dışı haber ve hız testlerini eler; kalan fikirleri Türkçe ürün briflerine çevirir. Tek dokunuşla Stüdyo’da sıfırdan çalışan uygulamanı başlatabilirsin.":"Güncel ürün fikirlerinin sade Türkçe brifleri. Her kartta sorunun özeti, hedef kitle, önerilen ekran akışı ve temel özellikler yer alır; dış projenin kodu kopyalanmaz, Stüdyo’da sana özel sıfırdan üretilir."}
      scene="daily-ideas"
      actions=${heroActions}
      steps=${[
       {title:"Kategorini seç",desc:"İş, e-ticaret, oyun veya yazılım araçları arasından ilgini çeken fikri filtrele."},
       {title:"Ürün brifini incele",desc:"Karta dokununca sorunun özeti, hedef kitle, ekran akışı ve özellik listesi açılır."},
       {title:"Stüdyo’da sıfırdan üret",desc:"Tek dokunuşla tam ürün brifini Stüdyo’ya gönderip çalışan Türkçe uygulamanı başlat."}
      ]}
      legend=${[
       {label:"Etkileşim sayısı",text:"Topluluk ilgisini gösterir, satış veya gelir kanıtı değildir.",color:"#60a5fa"},
       {label:"Özgün üretim",text:"Dış projenin kodu kopyalanmaz; Stüdyo fikirden sıfırdan Türkçe uygulama üretir.",color:"#34d399"}
      ]}
    />`:html`<h2>${manage?"Günlük Fikir Laboratuvarı":"Günlük fikirler · Sana özel"}</h2>`}

    ${manage&&(state?.nextAt||state?.last)&&html`<div class="gm-ideas-controls">
      <div class="gm-ideas-status">
       ${state?.nextAt&&html`<strong>Sonraki otomatik tarama: ${new Intl.DateTimeFormat("tr-TR",{timeZone:"Europe/Istanbul",dateStyle:"short",timeStyle:"short"}).format(state.nextAt)}</strong>`}
       ${state?.last&&html`<span role="status">${state.last.day} · ${state.last.phase==="running"?"Kaynaklar taranıyor…":state.last.count+" / 30 yeni fikir hazır"} · ${(state.last.sources||[]).map(s=>s.name+": "+(s.ok?s.count+" aday":"erişilemedi")).join(" · ")}</span>`}
      </div>
    </div>`}

    ${error&&html`<p role="alert" class="box">${error}</p>`}

    ${ideas.length>0&&html`<div class="gm-ideas-filter-bar">
      <label for="gm-daily-ideas-cat">Kategori</label>
      <select id="gm-daily-ideas-cat" value=${filter} onChange=${e=>change(e.target.value)}>
       <option value="">Tümü (${ideas.length})</option>
       ${categories.map(cat=>html`<option key=${cat} value=${cat}>${cat}</option>`)}
      </select>
     </div>`}

    ${visible.length>0?html`<div class="gm-ideas-grid">${visible.map(d=>{
     const c=tone(d.accent);
     const cardTitle=d.trTitle||d.title;
     const cardDesc=d.summary||d.description||d.goal||"Türkçe ürün brifi ve ekran akışı; inceleyip Stüdyo’da sıfırdan üretebilirsin.";
     const cardScreens=normalizeScreens(d).slice(0,3);
     return html`<button key=${d.identity} class="gm-idea-card" style=${{"--card-c":c}} type="button" aria-haspopup="dialog" onClick=${()=>select(d)}>
      ${CardVisual&&html`<${CardVisual} kind=${safeLayout.has(d.layout)?d.layout:"arac"} color=${c} tag=${d.category}/>`}
      <div class="gm-idea-card-head"><h3 class="gm-idea-card-title">${cardTitle}</h3></div>
      <p class="gm-idea-card-desc">${cardDesc}</p>
      ${cardScreens.length>0&&html`<div class="gm-idea-card-chips" aria-label="Önerilen ekranlar">${cardScreens.map((s,idx)=>html`<span key=${idx} class="gm-idea-card-chip">${s.name}</span>`)}</div>`}
      <div class="gm-idea-card-foot">
       <span>${d.source||"Kaynak"}${d.signal?" · "+d.signal+" etkileşim":""}</span>
       <span class="gm-idea-card-cta">Ürün brifini gör →</span>
      </div>
     </button>`;
    })}</div>`:manage&&html`<p class="sub">Henüz derlenmiş günlük fikir yok. Yukarıdan “Günlük araştırmayı aç” ve “Şimdi yeni fikir tara” adımlarıyla ilk fikir kartlarını oluşturabilirsin.</p>`}

    ${selected&&html`<dialog ref=${ref} class="gm-idea-dialog" closedby="any" onCancel=${()=>select(null)} aria-labelledby="gm-idea-dlg-title">
      <header class="gm-idea-dlg-head">
       <div>
        <span class="gm-vhero-eyebrow"><i aria-hidden="true"></i><span>${selected.category} · Ürün Fikri Brifi</span></span>
        <h1 id="gm-idea-dlg-title">${selected.trTitle||selected.title}</h1>
        ${selected.trTitle&&selected.title&&selected.trTitle!==selected.title&&html`<p class="gm-idea-orig-title">Kaynak başlığı: ${selected.title}</p>`}
       </div>
       <button class="btn g s" type="button" onClick=${()=>select(null)}>Kapat</button>
      </header>
      <div class="gm-idea-dlg-body">
       <div class="gm-idea-meta-strip">
        <span class="gm-idea-meta-pill">Kaynak: ${selected.source||"Topluluk"}</span>
        ${safeSource(selected.url)&&html`<a class="gm-idea-meta-pill" href=${safeSource(selected.url)} target="_blank" rel="noopener noreferrer">Kaynağı aç ↗</a>`}
        <span class="gm-idea-meta-pill">${selected.signal||0} etkileşim · yalnızca ilgi göstergesi</span>
        ${selected.aiEnriched&&html`<span class="gm-idea-meta-pill">Türkçe ürün brifi</span>`}
       </div>

       <div class="gm-idea-brief-grid">
        <div class="gm-idea-brief-box">
         <strong>Ne işe yarar?</strong>
         <p>${selected.summary||selected.description||selected.goal||"Bu fikir tarayıcıda çalışan sade bir ürüne dönüştürülebilir."}</p>
         ${selected.problem&&html`<small>Çözdüğü sorun: ${selected.problem}</small>`}
        </div>
        <div class="gm-idea-brief-box">
         <strong>Kimin için?</strong>
         <p>${selected.audience||"Hızlı ve sade bir web aracı arayan kullanıcılar."}</p>
         <span class="gm-idea-meta-pill">${kindBadge[selKind]||"Web uygulaması"}</span>
        </div>
       </div>

       ${selScreens.length>0&&html`<div class="gm-idea-brief-section">
        <h3 class="gm-idea-brief-heading">Önerilen ekran akışı</h3>
        <ol class="gm-idea-screen-list">
         ${selScreens.map((s,i)=>html`<li key=${i} class="gm-idea-screen-item">
          <span class="gm-idea-screen-num" aria-hidden="true">${String(i+1).padStart(2,"0")}</span>
          <div>
           <strong>${s.name}</strong>
           ${s.desc&&html`<p>${s.desc}</p>`}
          </div>
         </li>`)}
        </ol>
       </div>`}

       ${selFeatures.length>0&&html`<div class="gm-idea-brief-section">
        <h3 class="gm-idea-brief-heading">Stüdyo’da üretilecek temel özellikler</h3>
        <ul class="gm-idea-feature-list">
         ${selFeatures.map((f,i)=>html`<li key=${i} class="gm-idea-feature-item">${f}</li>`)}
        </ul>
       </div>`}

       <div class="gm-idea-explain">
        <span class="gm-idea-explain-ico" aria-hidden="true"><${InfoGlyph}/></span>
        <div><strong>Nasıl çalışır?</strong> Bu kart sahte bir ekran görüntüsü değil, Stüdyo üretim brifidir. Dış projenin kodu kopyalanmaz; aşağıdaki düğmeyle Stüdyo bu fikirden esinlenerek sana özel çalışan Türkçe uygulamayı sıfırdan üretir.</div>
       </div>
      </div>
      <footer class="gm-idea-dlg-foot">
       <small>İstemi doğrudan çalıştırabilir veya önce kendi ihtiyaçlarına göre düzenleyebilirsin.</small>
       <div class="gm-idea-dlg-actions">
        <button class="btn g" type="button" onClick=${()=>sendToStudio(selected,false)}>İstemi düzenleyerek aç</button>
        <button class="btn" type="button" onClick=${()=>sendToStudio(selected,true)}>Stüdyo’da sıfırdan üret</button>
       </div>
      </footer>
     </dialog>`}
   </section>`;
  };
 }
 factory.buildPrompt=buildStudioPrompt;
 root.GitmappDailyIdeas=factory;
})(typeof window==="undefined"?globalThis:window);
