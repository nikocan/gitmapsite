const {ConnectPane:DeliveryConnection}=window.GitmappConnectPane({React,html,Icon,api,track});
const DeliveryVisuals=window.GM_CONVERSATION_FORMAT?.createVisualComponents
 ?window.GM_CONVERSATION_FORMAT.createVisualComponents(React)
 :{VisualKpi:()=>null,VisualChart:()=>null,VisualDiagram:()=>null,VisualPalette:()=>null};

const BP_DEFAULT_CHECKS=[
 "Telefonda ve tablette ana akışı, taşmayı ve hata durumlarını dene.",
 "Değişiklikleri ayrı dalda incele. Son sürümün test sonuçlarını kontrol et.",
 "Web veya mağaza hedefini seç. İmzayı ve yayın onayını doğrula."
];

function parsePlanSteps(text){
 const out=[];
 for(const raw of String(text||"").split("\n")){
  const m=raw.trim().match(/^(?:\d+[.)]|[-*•])\s+(.+)$/);
  if(!m)continue;
  const body=m[1].trim();
  if(!body||body.length<4)continue;
  const colon=body.indexOf(":");
  const title=(colon>1&&colon<48?body.slice(0,colon):body.slice(0,44)).replace(/\*\*/g,"").trim();
  const detail=colon>1&&colon<48?body.slice(colon+1).trim():"";
  if(title)out.push({title,detail});
  if(out.length>=8)break;
 }
 return out;
}

function collectBlueprintPalette(st,research,md){
 const safeColor=window.GM_CONVERSATION_FORMAT?.safeColor||(c=>/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(c||"").trim())?String(c).trim():null);
 const seen=new Set(),colors=[],fonts=[];
 const addColor=(hex,role,usage)=>{
  const ok=safeColor(hex);
  if(!ok)return;
  const key=ok.toLowerCase();
  if(seen.has(key)||colors.length>=8)return;
  seen.add(key);
  colors.push({hex:ok,role:role||ok,usage:usage||""});
 };
 const addFont=(f)=>{
  const clean=String(f||"").trim().slice(0,48);
  if(clean&&!fonts.includes(clean)&&fonts.length<3)fonts.push(clean);
 };
 const dp=st?.designProfile;
 if(dp){
  const roleLabels={bg:"Arka plan",surface:"Yüzey",text:"Metin",muted:"İkincil metin",accent:"Ana vurgu",primary:"Birincil",secondary:"İkincil",border:"Çerçeve"};
  for(const [k,v] of Object.entries(dp.roles||{}))addColor(v,roleLabels[k]||k,dp.host?"Web DNA · "+dp.host:"Tasarım DNA");
  for(const c of (dp.palette||[]))addColor(c,"Palet rengi",dp.host?"Web DNA · "+dp.host:"Tasarım DNA");
  for(const f of (dp.fonts||[]))addFont(f);
 }
 const pages=Array.isArray(research?.pages)&&research.pages.length?research.pages:(research?.page?[research.page]:[]);
 for(const pg of pages.slice(0,3)){
  let dom="";
  try{dom=new URL(pg.url).hostname.replace(/^www\./i,"")}catch{}
  for(const c of (pg.palette||[]).slice(0,3))addColor(c,dom||"Kaynak paleti","Web araştırması");
  for(const f of (pg.fonts||[]).slice(0,2))addFont(f);
 }
 if(!colors.length&&md){
  const hexes=String(md).match(/#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/gi)||[];
  for(const h of hexes.slice(0,6))addColor(h,"Belge rengi","Planda geçen renk");
 }
 return {colors,fonts};
}

function latestStudioResearch(st){
 const msgs=Array.isArray(st?.msgs)?st.msgs:[];
 for(let i=msgs.length-1;i>=0;i--){
  const r=msgs[i]?.research;
  if(r&&(r.sources?.length||r.pages?.length||r.page))return r;
 }
 return null;
}

function studioDocument(p,ctx={}){
 const review=p.review||{};
 const lines=["# Yapım planı","","## Anladığım",review.summary||p.prompt,"","## Geliştirme",p.text||"Yanıtını bekliyorum."];
 if(review.question)lines.push("","## Açık soru",review.question.text);
 for(const [title,list] of [["Kararlar",review.decisions],["Varsayımlar",review.assumptions],["Başarı ölçütleri",review.checks]]){
  if(list?.length)lines.push("","## "+title,...list.map(x=>"- "+(typeof x==="string"?x:[x.title,x.reason].filter(Boolean).join(" · "))));
 }
 if(ctx.research?.sources?.length){
  lines.push("","## Web Araştırması ve Kaynaklar","| Site | Özet |","| --- | --- |");
  for(const s of ctx.research.sources.slice(0,6)){
   let host=s.title||s.url;
   try{host=new URL(s.url).hostname.replace(/^www\./i,"")}catch{}
   lines.push(`| [${host}](${s.url}) | ${String(s.snippet||s.title||"").replace(/\|/g," ").slice(0,140)} |`);
  }
 }
 lines.push("","## Doğrulama ve teslim",...BP_DEFAULT_CHECKS.map(c=>"- "+c));
 return lines.join("\n");
}

function studioDownload(file,data,type){
 const link=document.createElement("a");
 link.href=URL.createObjectURL(new Blob([data],{type}));link.download=file;link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}

function DeliveryDesk({section,choose,doc,docKey,plan,approve,chat,policy,changePolicy,auth,openAuth,st,source,connect,git,host,publish,check,busy,toast,record}){
 const [note,setNote]=useState(()=>LS.get(docKey,""));
 const [bpTab,setBpTab]=useState("all");
 const [checkedMap,setCheckedMap]=useState(()=>{
  const savedChecks=LS.get(docKey+":checks",{});
  return savedChecks&&typeof savedChecks==="object"?savedChecks:{};
 });
 const [provider,select]=useState("github"),[mcp,setMcp]=useState([]);
 const [info,setInfo]=useState(null),[error,setError]=useState(""),[status,setStatus]=useState(""),[working,setWorking]=useState(false);
 const saved="gm:kit:"+studioScope(auth.user?.id||"guest",st);
 const [pkg,setPkg]=useState(()=>LS.get(saved,""));
 const [pr,setPr]=useState(()=>LS.get(saved+":pr",null));
 const [result,setResult]=useState("");
 const [install,setInstall]=useState(false);
 const path="/api/apps/"+encodeURIComponent(st.appId)+"/git";
 const alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 useEffect(()=>{
  setNote(LS.get(docKey,""));
  const nextChecks=LS.get(docKey+":checks",{});
  setCheckedMap(nextChecks&&typeof nextChecks==="object"?nextChecks:{});
 },[docKey]);
 useEffect(()=>{
  if(!auth.user||section!=="release")return;
  let on=true;
  function refresh(){
   api("GET","/api/me/mcp-servers").then(j=>{if(on)setMcp(j.servers||[])}).catch(()=>{if(on)setMcp(null)});
   if(st.appId)api("GET",path+"?source=github").then(j=>{if(on)setInfo(j)}).catch(()=>{if(on)setInfo({error:true})});
  }
  refresh();addEventListener("gm:connectors-changed",refresh);
  return()=>{on=false;removeEventListener("gm:connectors-changed",refresh)};
 },[section,auth.user?.id,st.appId]);
 async function run(job){
  if(working)return;
  setWorking(true);setError("");setStatus("");
  try{const message=await job();if(alive.current&&message){setStatus(message);if(!message.endsWith("Testler sürüyor."))record(message)}}
  catch(e){if(alive.current){setError(e.message);record("İşlem tamamlanamadı · "+e.message)}}
  finally{if(alive.current)setWorking(false)}
 }
 const payload={appId:pkg,html:source,title:st.title};
 const valid=/^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*){2,}$/.test(pkg)&&pkg.length<=150;
 const ready=valid&&source&&!busy&&!working;
 async function download(){
  if(!auth.user)return openAuth("Kaynak paketini indirmek için giriş yap.");
  const res=await api("POST","/api/studio/delivery",payload);
  if(!alive.current)return;
  studioDownload(pkg+".zip",Uint8Array.from(atob(res.zip),x=>x.charCodeAt(0)),"application/zip");
  return "Kaynak paketi hazırlandı. DAGITIM.md içinde test, imza ve gönderim adımları var. Henüz mağazaya gönderilmedi.";
 }
 async function submit(){
  if(!confirm(info.repo+" deposuna güncel kaynak kodunu ve görselleri göndereceğim. Depo herkese açık olabilir. "+info.defaultBranch+" hedefli yeni dal ve taslak PR açılsın mı?"+(install?" .github/workflows/gitmapp-studio.yml eklenecek. Actions çalışması ücretli olabilir.":"")))return;
  const data=await api("POST",path+"/delivery",{...payload,base:info.defaultBranch,repo:info.repo,confirm:"draft-pr",install:install?"approve-studio-ci":undefined});
  const next={...data,repo:info.repo};
  LS.set(saved+":pr",next);setPr(next);setInstall(false);setResult(install?"pending":"");
  return "GitHub’da #"+next.number+" taslak PR açıldı. Testler henüz doğrulanmadı · "+next.sha.slice(0,8);
 }
 async function checks(){
  const data=await api("POST",path+"/delivery-checks",{repo:pr.repo,sha:pr.sha,head:pr.head});
  setResult(data.status);
  return "GitHub · "+pr.sha.slice(0,8)+" · "+({missing:"Bu sürüme ait Stüdyo testi yok. Paketteki studio-ci.yml dosyasını DAGITIM.md ile kur.",pending:"Testler sürüyor.",failed:"İş akışı başarılı olmadı. Actions kaydını aç ve başarısız adımı düzelt.",success:"GitHub’daki Stüdyo iş akışı başarılı. Cihaz ve mağaza kontrolleri ayrıca yapılmalı."}[data.status]);
 }
 useEffect(()=>{
  if(section!=="release"||error||working||policy==="approved"||!pr||pr.repo!==info?.repo||result!=="pending")return;
  const timer=setTimeout(()=>run(checks),20000);return()=>clearTimeout(timer);
 },[section,pr,info,working,result,policy,error]);

 const file=doc?.name||"PLAN.md";
 const md=doc?.body||"";
 const research=useMemo(()=>latestStudioResearch(st),[st?.msgs]);
 const steps=useMemo(()=>parsePlanSteps(plan?.text||md),[plan?.text,md]);
 const design=useMemo(()=>collectBlueprintPalette(st,research,md),[st?.designProfile,research,md]);
 const decisions=Array.isArray(plan?.review?.decisions)?plan.review.decisions:[];
 const checklist=useMemo(()=>{
  const raw=[...(Array.isArray(plan?.review?.checks)?plan.review.checks:[]),...BP_DEFAULT_CHECKS];
  return [...new Set(raw.map(x=>String(x||"").trim()).filter(Boolean))].slice(0,8);
 },[plan?.review?.checks]);
 const doneChecks=checklist.filter((_,i)=>!!checkedMap[String(i)]).length;
 const readPages=Array.isArray(research?.pages)&&research.pages.length?research.pages:(research?.page?[research.page]:[]);
 const sources=Array.isArray(research?.sources)?research.sources.slice(0,6):[];
 const hasResearch=sources.length>0||readPages.length>0;
 const hasDesign=design.colors.length>=2||design.fonts.length>0;
 const hasDiagram=steps.length>=2;
 const flowNodes=useMemo(()=>steps.map((s,i)=>({id:"p"+i,label:s.title,sub:s.detail.slice(0,36)})),[steps]);
 const flowEdges=useMemo(()=>steps.slice(1).map((_,i)=>({from:"p"+i,to:"p"+(i+1),label:""})),[steps]);
 const kpiItems=useMemo(()=>{
  const items=[
   {label:"Plan Adımı",value:String(steps.length||1),note:steps.length?"Uygulanacak faz":"Tek adımlı taslak",tone:"accent"},
   {label:"Kontrol",value:`${doneChecks}/${checklist.length}`,note:doneChecks===checklist.length&&checklist.length?"Tüm kontroller tamam":"Doğrulama listesi",tone:doneChecks===checklist.length&&checklist.length?"ok":""}
  ];
  if(decisions.length)items.push({label:"Karar",value:String(decisions.length),note:"Netleştirilen seçim"});
  if(hasResearch)items.push({label:"Web Kaynağı",value:String(sources.length||readPages.length),note:readPages.length?readPages.length+" sayfa okundu":"Arama özeti"});
  else if(hasDesign)items.push({label:"Renk Tokenı",value:String(design.colors.length),note:design.fonts[0]||"Tasarım paleti"});
  return items;
 },[steps.length,doneChecks,checklist.length,decisions.length,hasResearch,sources.length,readPages.length,hasDesign,design.colors.length,design.fonts]);

 function toggleCheck(index){
  const key=String(index);
  const next={...checkedMap,[key]:!checkedMap[key]};
  setCheckedMap(next);
  LS.set(docKey+":checks",next);
 }
 function openWebUrl(url){
  if(!url)return;
  window.dispatchEvent(new CustomEvent("gm:magic-panel",{detail:{tab:"web",url}}));
 }
 const exportResearchMd=hasResearch&&!md.includes("## Web Araştırması")?("\n\n## Web Araştırması ve Kaynaklar\n| Site | Özet |\n| --- | --- |\n"+sources.map(s=>{
  let host=s.title||s.url;try{host=new URL(s.url).hostname.replace(/^www\./i,"")}catch{}
  return `| [${host}](${s.url}) | ${String(s.snippet||s.title||"").replace(/\|/g," ").slice(0,140)} |`;
 }).join("\n")):"";
 const exportPaletteMd=hasDesign&&!md.includes("```palette")?("\n\n## Tasarım Sistemi\n```palette\n"+design.colors.map(c=>`${c.hex} | ${c.role} | ${c.usage}`).join("\n")+(design.fonts.length?"\nFont: "+design.fonts.join(", "):"")+"\n```"):"";
 const full=md+exportPaletteMd+exportResearchMd+(note?"\n\n## Notlarım\n"+note:"");

 const showSection=(id)=>bpTab==="all"||bpTab===id;
 const bpSections=[
  ["all","Tümü"],
  ...(hasDiagram?[["arch","Mimari"]]:[]),
  ...(hasDesign?[["design","Tasarım"]]:[]),
  ...(hasResearch?[["research","Web Araştırma"]]:[]),
  ["doc","Belge"],
  ["checks","Kontroller"]
 ];

 return html`<div class="gm-desk">
  <nav aria-label="Proje belgeleri">
   <button type="button" aria-pressed=${section==="doc"} onClick=${()=>choose("doc")}>${file}</button>
   <button type="button" aria-pressed=${section==="release"} onClick=${()=>choose("release")}>Dağıtım</button>
   <button type="button" aria-pressed=${section==="connect"} onClick=${()=>choose("connect")}>Bağlantılar</button>
   ${window.GitmappInfoHelp?.render?.("desk")}
  </nav>
  ${section==="connect"?html`<${DeliveryConnection} key=${provider} provider=${provider} onProviderChange=${select} auth=${auth} openAuth=${openAuth} onOpenConnectors=${connect}/>`:section==="doc"?html`
   <article class="gm-paper gm-blueprint">
    ${md?html`
     <header class="gm-bp-hero">
      <div class="gm-bp-hero-copy">
       <small class="gm-bp-kicker">PROJE MİMARİSİ · ${file}</small>
       <h2>${st.title||"Yapım Planı"}</h2>
       ${(plan?.review?.summary||plan?.prompt)&&html`<p class="gm-bp-summary">${plan.review?.summary||plan.prompt}</p>`}
      </div>
      <div class="gm-desk-actions gm-bp-hero-actions" role="group" aria-label="Plan işlemleri">
       ${plan&&doc.current&&html`<button type="button" class="gm-main" disabled=${busy} onClick=${plan.review?.question?chat:approve}>${plan.review?.question?"Soruyu yanıtla":"Planı uygula"}</button>`}
       <button type="button" onClick=${()=>studioDownload(file,full,"text/markdown;charset=utf-8")}>İndir · ${file}</button>
       <button type="button" onClick=${chat}>Sohbete dön</button>
      </div>
     </header>

     <${DeliveryVisuals.VisualKpi} items=${kpiItems}/>

     ${bpSections.length>2&&html`<div class="gm-bp-tabs" role="tablist" aria-label="Plan bölümleri">
      ${bpSections.map(([id,label])=>html`<button key=${id} type="button" role="tab" aria-selected=${bpTab===id} class=${bpTab===id?"is-on":""} onClick=${()=>setBpTab(id)}>${label}</button>`)}
     </div>`}

     ${showSection("arch")&&hasDiagram&&html`<section class="gm-bp-section" aria-label="Ekran ve akış mimarisi">
      <${DeliveryVisuals.VisualDiagram} title="Uygulama ve geliştirme akışı" nodes=${flowNodes} edges=${flowEdges}/>
     </section>`}

     ${showSection("design")&&hasDesign&&html`<section class="gm-bp-section" aria-label="Tasarım sistemi önizlemesi">
      <${DeliveryVisuals.VisualPalette} title=${st.designProfile?.host?("Tasarım sistemi · "+st.designProfile.host):"Tasarım sistemi ve renk paleti"} colors=${design.colors} fonts=${design.fonts}/>
     </section>`}

     ${showSection("research")&&hasResearch&&html`<section class="gm-bp-section gm-bp-research" aria-label="Web araştırması ve karşılaştırma">
      <div class="gm-vis-card">
       <header class="gm-vis-head">
        <span>Web araştırması ve kaynak karşılaştırması</span>
        <small>${sources.length} kaynak${readPages.length?" · "+readPages.length+" okundu":""}</small>
       </header>
       <div class="conversation-table" tabIndex="0" role="region" aria-label="Araştırılan siteler tablosu">
        <table>
         <thead>
          <tr>
           <th scope="col">Site</th>
           <th scope="col">Özet</th>
           <th scope="col">İncele</th>
          </tr>
         </thead>
         <tbody>
          ${(readPages.length?readPages:sources).slice(0,5).map((item,idx)=>{
           let dom=item.title||item.url;
           try{dom=new URL(item.url).hostname.replace(/^www\./i,"")}catch{}
           const summaryText=item.description||item.snippet||item.title||"Kaynak incelendi";
           return html`<tr key=${item.url+idx}>
            <th scope="row">${dom}</th>
            <td>${summaryText.slice(0,150)}</td>
            <td><button type="button" class="gm-bp-mini-btn" onClick=${()=>openWebUrl(item.url)}>Web’de aç</button></td>
           </tr>`;
          })}
         </tbody>
        </table>
       </div>
      </div>
     </section>`}

     ${showSection("doc")&&html`<section class="gm-bp-section gm-doc-copy" aria-label="Plan belgesi">
      <${CopilotReply} text=${md}/>
     </section>`}

     ${showSection("checks")&&html`<section class="gm-bp-section gm-bp-checks" aria-label="Doğrulama kontrol listesi">
      <div class="gm-vis-card">
       <header class="gm-vis-head">
        <span>Doğrulama ve kabul listesi</span>
        <small>${doneChecks} / ${checklist.length} tamamlandı</small>
       </header>
       <ul class="gm-bp-checklist">
        ${checklist.map((item,idx)=>{
         const checked=!!checkedMap[String(idx)];
         return html`<li key=${idx} class=${checked?"is-done":""}>
          <label class="gm-bp-check-row">
           <input type="checkbox" aria-label=${item} checked=${checked} onChange=${()=>toggleCheck(idx)}/>
           <span>${item}</span>
          </label>
         </li>`;
        })}
       </ul>
      </div>
     </section>`}

     <label class="gm-bp-notes">Notlarım<textarea rows="3" maxLength="5000" value=${note} placeholder="Bu cihazda saklanır. Parola veya anahtar ekleme." onInput=${e=>{const n=e.target.value;setNote(n);if(!LS.set(docKey,n))toast("Not yalnızca bu oturumda saklanabildi.")}}/></label>
     <div class="gm-desk-actions">
      <button type="button" onClick=${()=>studioDownload(file,full,"text/markdown;charset=utf-8")}>İndir · ${file}</button>
      ${!(plan&&doc.current)&&html`<button type="button" onClick=${chat}>Sohbete dön</button>`}
     </div>`:html`<div class="gm-bp-empty">
      <small class="gm-bp-kicker">PROJE MİMARİSİ · PLAN.MD</small>
      <h2>İlk adım</h2>
      <p>Ne yapmak istediğini yaz. Mimari akış diyagramı, tasarım paleti, web araştırması tabloları ve kontrol adımları burada otomatik oluşur.</p>
      <button type="button" class="gm-main" onClick=${chat}>İsteğini yaz</button>
     </div>`}
   </article>`:html`<article class="gm-paper">
    <small>STÜDYO · DAĞITIM</small><h2>${st.title||"Yeni proje"}</h2>
    <p>Otomatik kipte asistan planı hazırlayıp geliştirmeye geçer. Modelle planlama ve üretim ayrı kredi kullanabilir. Açık soru, hesap izni veya yayın kararı varsa bekler.</p>
    <label>İlerleme biçimi<select value=${policy} onChange=${e=>changePolicy(e.target.value)}><option value="auto">Otomatik</option><option value="approved">Önce planı sor</option><option value="turbo">Turbo</option></select></label>
    <h3>01　Kontrol ve bağlantılar</h3>
    <div class="gm-desk-actions"><button disabled=${busy||!source} onClick=${check}>Kontrol et ve düzelt</button>
    <button onClick=${()=>{select("github");choose("connect")}}>GitHub · ${auth.user?.github?"Bağlı":"Bağla"}</button>
    <button onClick=${()=>{select("hostinger");choose("connect")}}>Hostinger · ${auth.user?.hostinger?"Bağlı":"Bağla"}</button>
    <button onClick=${connect}>Bağlantılar</button></div>
    ${mcp===null&&html`<p>Bağlantı listesi şu an alınamadı.</p>`}
    ${mcp?.filter(x=>x.enabled).map(x=>html`<button key=${x.id} disabled=${working} onClick=${()=>run(async()=>{
      const j=await api("POST","/api/me/mcp-servers/"+encodeURIComponent(x.id)+"/test",{});
      return j.probe?.ok?"Bağlantı doğrulandı · "+(j.probe.tools||[]).length+" araç.":"Bağlantı doğrulanamadı.";
    })}>${x.name} · Test et</button>`)}
    <h3>02　Paket ve indirme</h3>
    <p>Kaynak kodun ve gerekli dosyalar tek ZIP paketinde hazırlanır.</p>
    <label>Paket kimliği<input value=${pkg} autoCapitalize="off" spellCheck="false" maxLength="150" placeholder="com.firma.proje" onInput=${e=>{setPkg(e.target.value);LS.set(saved,e.target.value)}}/></label>
    ${pkg&&!valid&&html`<p>En az üç bölüm yaz. Her bölüme küçük İngilizce harfle başla ve yalnız harf veya sayı kullan.</p>`}
    ${!source&&html`<p>Önce Stüdyo’da bir proje oluştur.</p>`}
    ${info?.repo&&html`<label class="gm-ci"><input type="checkbox" disabled=${working} checked=${install} onChange=${e=>setInstall(e.target.checked)}/>Otomatik testleri ekle.</label>`}
    <div class="gm-desk-actions"><button class="gm-main" disabled=${!ready} onClick=${()=>run(download)}>Paketi indir</button>
    <button disabled=${!source||busy} onClick=${git}>${st.appId?"Depo seç":"Hesaba kaydet"}</button>
    ${info?.repo&&html`<button disabled=${!ready} onClick=${()=>run(submit)}>${info.repo} · PR aç</button>`}</div>
    ${!info?.repo&&html`<p>İstersen projeyi hesabına kaydedip GitHub bağlayabilirsin.</p>`}
    ${pr&&pr.repo===info?.repo&&html`<div class="gm-desk-actions"><a href=${"https://github.com/"+pr.repo+"/pull/"+pr.number} target="_blank" rel="noopener noreferrer">PR #${pr.number} · ${pr.sha.slice(0,8)}</a><button disabled=${working} onClick=${()=>run(checks)}>Testleri kontrol et</button></div>`}
    <div role="status">${working?"İşlem sürüyor…":error||status}</div>
    <h3>03　Yayın ve mağaza</h3>
    <p>Hazır olduğunda Web yayınına alabilir ya da mağaza paketini kullanabilirsin.</p>
    <div class="gm-desk-actions"><button onClick=${host}>Sunucu ayarları</button><button disabled=${!source||busy||!!st.gitContext} onClick=${publish}>Web’de yayınla</button>
    <a href="https://play.google.com/console/" target="_blank" rel="noopener noreferrer">Play Console ↗</a><a href="https://appstoreconnect.apple.com/" target="_blank" rel="noopener noreferrer">App Store Connect ↗</a></div>
   </article>`}
 </div>`;
}
