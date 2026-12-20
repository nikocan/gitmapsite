function StudioModelInfo({log,isAdmin=false}){
 if(!isAdmin&&!window.__gmIsAdmin)return null;
 const ex=log.execution||{},usage=ex.usage||{},actual=ex.actual,route=ex.routed;
 const quoted=log.running&&Number.isFinite(ex.quotedCredits);
 const credit=Number.isFinite(log.spent)?studioCount(log.spent):quoted?studioCount(ex.quotedCredits):log.running?"Bekleniyor":"Bildirilmedi";
 return html`<header class="cc-model-head" role="status">
   <div><small>${actual?"Bağlantı kurulan sağlayıcı":"Model bağlantısı"}</small><strong>${actual?.provider||(log.running?"Bağlanıyor…":"Bağlantı bilgisi yok")}</strong></div>
   <div><small>${quoted?"Tahmini Gitmapp kredisi":"Harcanan Gitmapp kredisi"}</small><strong><${Icon} n="coins" s=${15}/> ${credit}</strong></div>
  </header><dl class="cc-metrics">
   <div><dt>Model seçimi</dt><dd>${log.req?.autoModel?"Otomatik":ex.requested||log.requestedModel||log.model||"Otomatik"}</dd></div>
   ${route&&html`<div><dt>İlk yönlendirme</dt><dd>${prettyModel(route.model)} <small>${route.provider}</small></dd></div>`}
   ${actual&&html`<div><dt>Bağlantı kurulan model</dt><dd>${prettyModel(actual.model)}</dd></div>`}
   <div><dt>Yanıtta bildirilen model</dt><dd>${ex.reportedModel||(log.running&&ex.firstOutputMs==null?"Bekleniyor":"Bildirilmedi")}</dd></div>
   ${ex.mode&&html`<div><dt>İstek türü</dt><dd>${executionMode[ex.mode]||"Üretim"}</dd></div>`}
   <div><dt>İlk yanıt</dt><dd>${studioDuration(ex.firstOutputMs)}</dd></div>
   <div><dt>Model süresi</dt><dd>${studioDuration(ex.modelMs)}</dd></div>
   <div><dt>Sunucu süresi</dt><dd>${log.running?"—":studioDuration(ex.totalMs)}</dd></div>
   <div><dt>Girdi / çıktı tokenı</dt><dd>${studioCount(usage.prompt_tokens)} / ${studioCount(usage.completion_tokens)}</dd></div>
  </dl>
  ${ex.attempts?.length>0&&html`<ol class="cc-attempts" aria-label="Sağlayıcı denemeleri">${ex.attempts.map((a,i)=>html`<li key=${i}><span>${a.provider} · ${prettyModel(a.model)}</span><small>${studioAttemptStatus(a.status)}</small></li>`)}</ol>`}`;
}
function StudioPerformance({messages,close}){
 const groups=new Map();
 for(const {log} of messages){
  if(!log?.execution||log.running||log.stopped||log.cut)continue;
  const ex=log.execution,last=ex.attempts?.at(-1),chosen=ex.reportedModel&&ex.actual?{...ex.actual,model:ex.reportedModel}:ex.actual||last||ex.routed;
  if(!chosen?.model)continue;
  const key=JSON.stringify([chosen.provider,chosen.model,ex.mode]);
  const group=groups.get(key)||{...chosen,mode:ex.mode,ok:0,count:0,first:[],modelTimes:[]};
  group.count++;
  if(!studioFailed(log)&&!log.asked){
   group.ok++;
   if(Number.isFinite(ex.firstOutputMs))group.first.push(ex.firstOutputMs);
   if(Number.isFinite(ex.modelMs))group.modelTimes.push(ex.modelMs);
  }
  groups.set(key,group);
 }
 const mean=xs=>xs.length?xs.reduce((sum,x)=>sum+x,0)/xs.length:null;
 return html`<${UiDialog} label="Model performansı" width="760px" close=${close}><section class="cc-perf">
   <header><div><h2>Model performansı</h2><p>Bu çalışmadaki istekler. Süre ortalamaları tamamlanan isteklerden hesaplanır.</p></div><button type="button" class="ib" aria-label="Kapat" onClick=${close}><${Icon} n="x" s=${17}/></button></header>
   ${groups.size?html`<div class="cc-perf-list">${[...groups.entries()].reverse().map(([key,g])=>html`
     <article key=${key}><h3>${g.model}</h3><p>${g.provider} · ${executionMode[g.mode]||"Üretim"}</p>
     <dl class="cc-metrics"><div><dt>Tamamlanan</dt><dd>${g.ok} / ${g.count}</dd></div><div><dt>Ort. ilk yanıt</dt><dd>${studioDuration(mean(g.first))}</dd></div><div><dt>Ort. model süresi</dt><dd>${studioDuration(mean(g.modelTimes))}</dd></div></dl></article>`)}</div>`:html`<p class="empty">Model süreleri ilk işlemden sonra burada görünür.</p>`}
  </section><//>`;
}
// Yalnız bu çalışmadan gelen olaylar. Süre, sağlayıcı ve ham kod ilerleme kanıtı değildir.
function studioProgress(log){
 const seen=key=>log.events?.includes(key);
 const active=currentActivity(log.activities);
 if(log.cancelling)return "İşlemin durmasını bekliyorum.";
 if(log.phase==="reconnecting")return "Aynı çalışmaya yeniden bağlanıyorum.";
 if(log.kind==="research")return "Web kaynaklarını araştırıyorum.";
 if(log.kind==="chat")return "Yanıtını hazırlıyorum.";
 if(log.kind==="plan")return "Uygulama planını hazırlıyorum.";
 if(log.kind==="agent")return "İsteğini adımlara ayırıyorum.";
 if(seen("saving")||active?.tool==="git")return "Değişiklikleri proje dalına kaydediyorum.";
 if(active?.id?.endsWith("script-repair"))return "Kodda bulduğum sorunu düzeltmeye çalışıyorum.";
 if(active?.tool==="validation")return "Sayfa yapısını ve etkileşim kodunu kontrol ediyorum.";
 if(seen("processing"))return "Gelen kodu önizleme için hazırlıyorum.";
 if(active?.id?.endsWith("orchestrator-plan"))return "Sayfa düzenini ve yazı stillerini planlıyorum.";
 if(log.phase==="rescue")return "Yanıt alamadım. Yeniden deniyorum.";
 if(log.phase==="continuing")return "Kodun kalan kısmını hazırlıyorum.";
 if(log.kind==="review")return "Kodu inceliyor ve gerekli düzeltmeleri hazırlıyorum.";
 if(seen("scripts"))return "Sayfadaki etkileşimleri kodluyorum.";
 if(seen("styles"))return "Görsel stilleri düzenliyorum.";
 if(seen("structure"))return "Sayfa bölümlerini yerleştiriyorum.";
 if(seen("receiving")||active?.tool==="generation")return log.kind==="update"?"İstediğin değişiklikleri koda işliyorum.":"İlk taslağı kodluyorum.";
 if(log.scope?.how==="secim"&&log.scope.section)return "Seçtiğin öğeyi inceliyorum. "+log.scope.section;
 return log.kind==="update"?"İsteğini mevcut sayfayla birlikte değerlendiriyorum.":"İsteğini inceliyorum.";
}
function studioFacts(log){
 const notes=[],v=log.verification,c=log.commit;
 if(log.pending)return "Bağlantı kesildi. İşin sonucunu henüz doğrulayamadım.";
 if(log.stopped)return "İşlemi durdurdum.";
 if(log.cut)return "İşlem yarıda kaldı.";
 if(log.rejected)return "Yeni sürümü uygulamadım. Önceki sürümü korudum.";
 if(log.error)return "Bu işlemi tamamlayamadım.";
 if(log.asked||log.events?.includes("plan-question"))return "Devam etmek için onayın veya yönlendirmen bekleniyor.";
 if(log.events?.includes("unchanged"))notes.push("Kod değişmedi.");
 else if(log.events?.includes("preview")){
  const count=log.res?.patched;
  notes.push(Number.isInteger(count)&&count>0?count+" değişikliği önizlemeye uyguladım.":log.out?.first?"İlk önizlemeyi hazırladım.":"Önizlemeyi güncelledim.");
 }
 if(v?.status==="failed"){
  const check=v.checks?.find(item=>item.status==="failed");
  notes.push(check?.label?"“"+check.label+"” kontrolü geçmedi.":"Kontrollerde sorun buldum.");
 }else if(log.outcome==="needs_attention")notes.push("Sonuç inceleme gerektiriyor.");
 else if(v?.status==="passed")notes.push("Yapılan kontroller geçti.");
 else if(v?.status==="not_run"){
  const checked=id=>v.checks?.some(item=>item.id===id&&item.status==="passed");
  const files=[checked("document")&&"HTML bütünlüğü",checked("script-syntax")&&"JavaScript sözdizimi"].filter(Boolean);
  if(files.length)notes.push(files.join(" ve ")+" kontrol edildi.");
  if(v.checks?.some(item=>item.id==="runtime"&&item.status==="not_run"))notes.push("Tarayıcı testi yapılmadı.");
  else if(!files.length)notes.push("Kontroller çalıştırılmadı.");
 }
 if(c&&!c.skip){
  if(c.pending)notes.push("Dala kaydediyorum.");
  else if(c.review)notes.push("Değişiklikler ayrı dalda inceleme bekliyor.");
  else if(c.err)notes.push("Proje dalına kaydedemedim.");
  else if(c.sha)notes.push("Proje dalına kaydettim.");
 }
 return notes.join(" ");
}
function studioRecap(messages){
 const last=messages.findLast(m=>m.log&&(m.log.kind!=="chat"||m.research));
 if(!last)return "Bu sohbette henüz kayıtlı bir çalışma bulamadım.";
 const {log}=last;
 if(log.running)return studioProgress(log);
 const facts=studioFacts(log);
 if(studioFailed(log)||log.events?.includes("unchanged"))return facts;
 if(last.research?.error)return "Web araştırmasını tamamlayamadım.";
 if(log.kind==="research"&&last.research){
  const n=last.research.sources?.length||0,images=last.research.images?.length||0;
  return images?images+" görsel buldum.":n?n+" kaynak buldum.":"Aramada sonuç bulamadım.";
 }
 const report=String(last.content||log.res?.summary||"").trim();
 const first=report.split(/\n|(?:^|\s)(?:Kontrol(?:ler)?|Sıradaki(?: adım)?|Sonraki adım|Doğrulama):|```/u)[0].replace(/^#+\s*|\*\*/g,"").trim();
 const summary=first.length>220?first.slice(0,220).replace(/\s+\S*$/,"")+"…":first;
 const result=/^(hazır|tamamlandı|önizleme hazır)[.!]?$/iu.test(summary)?"":summary;
 return [result,result!==facts&&facts].filter(Boolean).join("\n\n")||studioStatus(log);
}
function studioHistoryMessage({role,content,log}){
 const facts=role==="assistant"&&log&&!log.running?studioFacts(log):"";
 return {role,content:facts&&facts!==content?content+"\n"+facts:content};
}
const RS_STAGES=[
 {key:"understand",label:"Anlama",icon:"eye"},
 {key:"plan",label:"Plan",icon:"compass"},
 {key:"code",label:"Kodlama",icon:"code"},
 {key:"verify",label:"Doğrulama",icon:"shield"},
 {key:"save",label:"Kayıt",icon:"branch"}
];
function formatStudioRepoName(raw){
 const s=String(raw||"").trim();
 if(!s)return "";
 if(/^app:[a-zA-Z0-9_-]{4,}$/.test(s))return "";
 if(/^local:[a-zA-Z0-9_-]+$/i.test(s))return "";
 return s.replace(/^https?:\/\/github\.com\//i,"").replace(/\.git$/i,"");
}
function formatStudioWorkspace(workspace,projectTitle){
 const repo=formatStudioRepoName(workspace?.repo);
 const selected=Array.isArray(workspace?.selectedRepos)?workspace.selectedRepos.map(formatStudioRepoName).filter(Boolean):[];
 const count=Math.max(selected.length,Number(workspace?.repoCount)||0);
 const extra=repo&&count>1?count-1:(!repo&&count>0?count:0);
 const branch=String(workspace?.branch||"").trim();
 const cleanTitle=String(projectTitle||workspace?.title||"").trim();
 const isAppId=/^app:[a-zA-Z0-9_-]{4,}$/.test(String(workspace?.repo||"").trim());
 const label=repo||(cleanTitle||(isAppId?"Gitmapp Projesi":"Yerel taslak"));
 const shortLabel=label.length>32?label.slice(0,30).trim()+"…":label;
 const icon=repo?"github":(workspace?.isCloud||isAppId)?"cloud":"folder";
 const tooltip=[cleanTitle&&repo?cleanTitle:null,repo||null,branch?("dal: "+branch):null,workspace?.repoRouting?.reason||null].filter(Boolean).join(" · ");
 return {repo,branch,title:cleanTitle,label:shortLabel,extra,icon,tooltip:tooltip||label,isLinked:!!repo};
}
function studioStepIcon(event){
 if(!event)return "sparkles";
 const t=String(event.tool||"").toLowerCase();
 const txt=String(event.text||"").toLocaleLowerCase("tr");
 if(t==="grep"||t==="search"||/araştır|arad|tarıy|tara|buldu|web/.test(txt))return /site|web|http|kaynak/.test(txt)?"globe":"search";
 if(t==="read"||t==="list"||/oku|incel|açtı/.test(txt))return "file";
 if(t==="edit"||t==="write"||/değiştir|düzenle|güncelle|yama|ekled/.test(txt))return "edit";
 if(t==="generation"||t==="code"||t==="run_script"||/kodl|yazı|üret/.test(txt))return "code";
 if(t==="validation"||t==="checks"||t==="check"||/kontrol|doğrula|test/.test(txt))return "shield";
 if(t==="git"||t==="save"||t==="github"||/kaydet|dal|commit|pr/.test(txt))return "branch";
 if(t==="design"||/renk|tema|stil|tasarım/.test(txt))return "palette";
 return "sparkles";
}
function studioCompactLine(text,max=86){
 const clean=String(text||"").replace(/\s+/g," ").trim();
 if(!clean)return "";
 const first=clean.split(/(?<=[.!?])\s+/)[0]||clean;
 return first.length>max?first.slice(0,max-1).trim()+"…":first;
}
function studioActivityHeadline(log,entries,fallback){
 if(log.stopped)return {icon:"stop",text:"İşlem durduruldu."};
 if(log.pending)return {icon:"refresh",text:"Bağlantı kesildi; buluttaki iş durumu kontrol edilebilir."};
 if(studioFailed(log))return {icon:"alert",text:studioCompactLine(fallback||"Bu işlem tamamlanamadı.")};
 const active=log.running?currentActivity(entries):null;
 if(active?.text)return {icon:studioStepIcon(active),text:studioCompactLine(active.text)};
 if(log.running){
  if(log.kind==="research")return {icon:"globe",text:"Web kaynaklarını araştırıyorum."};
  if(log.kind==="plan")return {icon:"compass",text:"Uygulama planını ve mimarisini hazırlıyorum."};
  if(log.kind==="agent")return {icon:"layers",text:"İsteğini uygulanabilir adımlara ayırıyorum."};
  if(log.events?.includes("saving"))return {icon:"branch",text:"Değişiklikleri proje dalına kaydediyorum."};
  if(log.events?.includes("styles"))return {icon:"palette",text:"Görsel stilleri ve yerleşimi düzenliyorum."};
  if(log.events?.includes("scripts"))return {icon:"code",text:"Etkileşim kodlarını yazıyorum."};
  if(log.events?.includes("structure"))return {icon:"layers",text:"Sayfa bölümlerini yerleştiriyorum."};
  return {icon:"sparkles",text:studioCompactLine(fallback||studioProgress(log))};
 }
 const lastDone=[...entries].reverse().find(e=>e?.text&&e.status==="completed");
 const text=studioCompactLine(fallback||(lastDone?lastDone.text:studioStatus(log)));
 return {icon:log.kind==="plan"?"compass":log.outcome==="needs_attention"?"alert":lastDone?studioStepIcon(lastDone):"check",text};
}
const BOILERPLATE_ACTIVITY_RE=/^(?:liquid\s+experience|göreve\s+uygun\s+beceriler\s+üretime\s+eklendi\.?|kontrol\s+ve\s+uygulama\s+kılavuzları\s+eklendi\.?|beceri\s+bağlamı\s+hazırlandı\.?)$/iu;
function isBoilerplateActivity(ev){
 const txt=String(ev?.text||"").replace(/\s+/g," ").trim();
 return !txt||BOILERPLATE_ACTIVITY_RE.test(txt);
}
function extractActivityHost(text){
 const m=String(text||"").match(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,24})/i)||String(text||"").match(/\b((?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|org|net|io|app|dev|ai|tr|co)(?:\.[a-z]{2})?)\b/i);
 if(!m||/\.(?:js|ts|css|html|json|md|svg|png|jpg|webp|mjs)$/i.test(m[1]))return "";
 return m[1].replace(/^www\./i,"").toLowerCase();
}
function studioTickerItems(entries,max=3){
 const list=(Array.isArray(entries)?entries:[]).filter(e=>e&&typeof e.text==="string"&&e.text.trim()&&!isBoilerplateActivity(e));
 const unique=[];
 const seen=new Set();
 for(let i=list.length-1;i>=0&&unique.length<max;i--){
  const ev=list[i];
  const line=studioCompactLine(ev.text,74);
  if(!line||seen.has(line))continue;
  seen.add(line);
  unique.unshift({id:ev.id||("tk-"+i),icon:studioStepIcon(ev),text:line,status:ev.status||"completed",host:extractActivityHost(ev.detail||ev.text)});
 }
 return unique;
}
function useTypewriterLine(target,active){
 const clean=String(target||"").trim();
 const [shown,setShown]=useState(clean);
 const [typing,setTyping]=useState(false);
 const prevRef=useRef(clean);
 useEffect(()=>{
  const reduced=(typeof window!=="undefined"&&window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches)||document.documentElement.classList.contains("rm");
  if(!active||reduced||!clean){
   prevRef.current=clean;
   setShown(clean);
   setTyping(false);
   return;
  }
  if(clean===prevRef.current){
   setShown(clean);
   setTyping(false);
   return;
  }
  const prev=prevRef.current;
  prevRef.current=clean;
  let common=0;
  const maxC=Math.min(prev.length,clean.length);
  while(common<maxC&&prev[common]===clean[common])common++;
  let idx=common>=6?common:0;
  setShown(clean.slice(0,idx));
  setTyping(true);
  const stepSize=clean.length-idx>56?3:clean.length-idx>30?2:1;
  let timer=0;
  const tick=()=>{
   idx=Math.min(clean.length,idx+stepSize);
   setShown(clean.slice(0,idx));
   if(idx<clean.length){
    timer=setTimeout(tick,18);
   }else{
    setTyping(false);
   }
  };
  timer=setTimeout(tick,16);
  return()=>clearTimeout(timer);
 },[clean,active]);
 return {text:shown,typing};
}
function StudioLiveDock({busy=false,editing=false,listening=false,sceneWorking=false,latestWork=null,todo=null,plan=null,pendingWork=null,webPending=null,projectTitle="",onResumePending=null,onViewChat=null,onStopAfterStep=null,onOpenDoc=null}){
 const [open,setOpen]=useState(false);
 const activeLog=latestWork?.log||null;
 const isTodoRunning=!!todo?.running;
 const isRunning=!!(busy||isTodoRunning||(editing&&(listening||sceneWorking))||webPending);
 useEffect(()=>{if(!isRunning)setOpen(false)},[isRunning]);
 const allEntries=activeLog?(activeLog.activities||[]).filter(showActivity):[];
 const realEntries=allEntries.filter(e=>!isBoilerplateActivity(e));
 const activeEntry=isRunning&&activeLog?currentActivity(realEntries):null;
 const todoItems=Array.isArray(todo?.items)?todo.items.filter(x=>!x.skipped&&x.state!=="skip"):[];
 const todoRunIdx=todoItems.findIndex(x=>x.state==="run");
 const todoRunItem=todoRunIdx>=0?todoItems[todoRunIdx]:null;
 const todoDoneCount=todoItems.filter(x=>x.state==="done").length;

 let mode="idle",op="think",headline="",subline="",stageIdx=0,elapsed=0;
 if(editing&&listening){
  mode="running";op="think";headline="Dinliyorum…";
 }else if(editing&&sceneWorking){
  mode="running";op="design";headline="Tasarım hazırlanıyor…";
 }else if(webPending){
  mode="running";op="research";headline=studioCompactLine(webPending.label||"Web kaynakları araştırılıyor…",84);
 }else if(busy||isTodoRunning){
  mode="running";
  elapsed=activeLog?.secs||0;
  stageIdx=activeLog?rsStageIndex(activeLog):isTodoRunning?2:0;
  const rawHeadline=activeEntry?.text
   ?studioCompactLine(activeEntry.text,88)
   :activeLog?studioActivityHeadline({...activeLog,running:true},realEntries,studioProgress(activeLog)).text
   :todoRunItem?todoRunItem.title:"Hazırlanıyorum…";
  op=classifyWorkOp(activeEntry||activeLog||(isTodoRunning?"code":"think"),rawHeadline);
  headline=rawHeadline;
  if(todoRunItem){
   subline=`Adım ${todoRunIdx+1}/${todoItems.length} · ${todoRunItem.title}`;
  }else if(activeLog?.workspace){
   const ws=formatStudioWorkspace(activeLog.workspace,projectTitle);
   subline=[ws.label,ws.branch&&ws.branch!=="main"?ws.branch:""].filter(Boolean).join(" · ");
  }
 }else if(pendingWork){
  mode="waiting";op="waiting";headline="Bağlantı kesildi · bulut işi kayıtlı";
 }else if(plan?.review?.question){
  mode="plan";op="plan";headline="Plan için yanıt bekleniyor";
 }else if(plan&&!(activeLog?.running&&activeLog.req?.plan)||todo?.awaiting){
  mode="plan";op="plan";headline=plan?"Plan onayını bekliyor":"Yapılacaklar onayını bekliyor";
 }else if(todo&&!todo.running&&!todo.awaiting&&todoItems.some(item=>item.state!=="done")){
  mode="waiting";op="waiting";headline=`Kalan ${todoItems.filter(x=>x.state!=="done").length} adım var`;
 }

 const {text:typedHeadline,typing}=useTypewriterLine(headline,mode==="running");
 if(mode==="idle")return null;

 const trail=mode==="running"?studioTickerItems(realEntries,3).filter(it=>it.text!==headline).slice(-2):[];
 const pct=mode==="running"?(todoItems.length?Math.max(12,Math.round(((todoDoneCount+0.4)/todoItems.length)*100)):Math.max(16,Math.min(96,Math.round(((stageIdx+1)/RS_STAGES.length)*100)))):0;
 const canExpand=mode==="running"&&(realEntries.length>0||allEntries.length>0||!!activeLog?.workspace);
 const activeStageLabel=RS_STAGES[Math.min(RS_STAGES.length-1,Math.max(0,stageIdx))]?.label||"";
 const docName=activeLog?.document?.name||(activeLog?.kind==="plan"?"PLAN.md":"");

 return html`<section class=${"gm-live-focus"+(mode==="running"?" is-running":" is-calm")+(open?" is-open":"")} data-work-state=${mode} data-op=${op} role="status" aria-live="polite" aria-label="Canlı çalışma akışı">
  <div class="gm-live-focus-row">
   <span class="gm-live-focus-icon">
    ${mode==="running"
     ?html`<${GitmappWorkIcon} op=${op} state="running" running=${true} size=${24}/>`
     :html`<${Icon} n=${pendingWork?"refresh":mode==="plan"?"compass":"list"} s=${15}/>`}
   </span>
   <div class="gm-live-focus-copy">
    <div class="gm-live-focus-main">
     <span class="gm-live-focus-text">${mode==="running"?typedHeadline:headline}${mode==="running"&&typing&&html`<span class="gm-live-caret" aria-hidden="true"></span>`}</span>
     ${mode==="running"&&todoItems.length>0&&html`<span class="gm-live-focus-badge">${todoDoneCount}/${todoItems.length} adım</span>`}
     ${mode==="running"&&!todoItems.length&&activeStageLabel&&html`<span class="gm-live-focus-stage">${activeStageLabel}</span>`}
    </div>
    ${subline&&html`<div class="gm-live-focus-sub">${subline}</div>`}
   </div>
   <div class="gm-live-focus-actions">
    ${mode==="running"&&elapsed>0&&html`<time class="gm-live-focus-time" title="Geçen süre">${clTime(elapsed)}</time>`}
    ${mode==="running"&&isTodoRunning&&onStopAfterStep&&html`<button type="button" class="gm-live-focus-btn" onClick=${onStopAfterStep}>Adımdan sonra dur</button>`}
    ${mode==="running"&&onOpenDoc&&docName&&html`<button type="button" class="gm-live-focus-btn" onClick=${onOpenDoc}>${docName}</button>`}
    ${canExpand&&html`<button type="button" class="gm-live-focus-btn is-ghost" aria-expanded=${open} onClick=${()=>setOpen(v=>!v)}><span>${open?"Gizle":"Akış"}</span><${Icon} n=${open?"chevUp":"chevDown"} s=${13}/></button>`}
    ${mode!=="running"&&pendingWork&&onResumePending&&html`<button type="button" class="gm-live-focus-btn is-primary" onClick=${()=>onResumePending(pendingWork)}>İşi kontrol et</button>`}
    ${mode!=="running"&&!pendingWork&&onViewChat&&html`<button type="button" class="gm-live-focus-btn is-primary" onClick=${onViewChat}>${plan?"Planı gör":"Adımları gör"}</button>`}
   </div>
  </div>
  ${mode==="running"&&!open&&trail.length>0&&html`<ul class="gm-live-focus-trail" aria-label="Son tamamlanan adımlar">${trail.map(item=>{
   const fav=item.host?"https://www.google.com/s2/favicons?domain="+encodeURIComponent(item.host)+"&sz=32":"";
   return html`<li key=${item.id} class=${"gm-live-trail-item is-"+item.status}>
    <span class="gm-live-trail-ic" aria-hidden="true"><${Icon} n=${item.status==="completed"?"check":item.icon} s=${11}/></span>
    ${fav&&html`<span class="ag-web-site-badge" title=${item.host}><img src=${fav} alt="" width="12" height="12" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError=${e=>{e.currentTarget.style.display="none"}}/><span>${item.host}</span></span>`}
    <span>${item.text}</span>
   </li>`;
  })}</ul>`}
  ${open&&mode==="running"&&html`<div class="gm-live-focus-body">
   ${realEntries.length>0?html`<${ConversationActivity} events=${realEntries} running=${true}/>`:allEntries.length>0?html`<${ConversationActivity} events=${allEntries} running=${true}/>`:html`<p class="gm-live-focus-empty">${headline}</p>`}
  </div>`}
  ${mode==="running"&&html`<div class="gm-live-focus-rail" aria-hidden="true"><span style=${{width:pct+"%"}}></span></div>`}
 </section>`;
}
window.StudioLiveDock=StudioLiveDock;
function rsStageIndex(log){
 if(!log)return 0;
 const failed=studioFailed(log);
 if(!log.running&&!failed&&!log.stopped&&!log.pending){
  if(log.commit&&!log.commit.skip&&!log.commit.err)return 4;
  if(log.verification||log.previewAudit||log.out)return 3;
 }
 const phase=String(log.phase||"").toLowerCase();
 const acts=Array.isArray(log.activities)?log.activities:[];
 if(log.commit?.pending)return 4;
 if(/verify|audit|review|check|test|doğrula/.test(phase)||log.verification?.status==="running")return 3;
 if(log.res?.tail||log.events?.includes("preview")||/stream|code|patch|build|html|edit|yaz/.test(phase)||acts.some(a=>/file|code|edit|patch|build/i.test(a.kind||a.text||"")))return 2;
 if(log.req?.plan||log.kind==="plan"||/plan/.test(phase)||log.todoProgress)return 1;
 return 0;
}
function WorkLog({log,hasReply,retry,onToggle,live,isOpen,flowId,chooseModel,projectTitle="",onOpenDoc=null,labelSkill=id=>id,isActiveRun=false}){
 const failed=studioFailed(log),preview=log.events?.includes("preview")&&!failed;
 const elapsed=log.secs||0;
 // Yalnızca aktif, canlı akış olan iş çalışıyor sayılır; geçmiş mesajlar asla dönen ikon göstermez.
 const effectiveRunning=!!(isActiveRun&&log.running);
 const details=isOpen&&log.kind!=="research";
 const progress=effectiveRunning?studioProgress(log):"";
 const facts=effectiveRunning?"":studioFacts(log);
 const showChecks=GS.flow==="ayrinti"||log.verification?.status==="failed"||log.outcome==="needs_attention"||log.commit?.err||log.commit?.review;
 const brief=GS.flow==="ozet";
 let note=facts||(!hasReply?studioStatus(log):"");
 if(effectiveRunning){
  note=brief&&!log.cancelling&&log.phase!=="reconnecting"?"Çalışıyorum…":progress;
  if(log.kind==="chat"&&live)note="";
 }else if(hasReply&&(failed||log.asked||brief&&!showChecks))note="";
 const state=log.stopped?"stopped":log.pending?"waiting":failed?"failed":effectiveRunning?"running":log.outcome==="needs_attention"||log.asked?"waiting":log.kind==="plan"?"plan":"done";
 const stageIdx=rsStageIndex({...log,running:effectiveRunning});
 const ws=formatStudioWorkspace(log.workspace,projectTitle);
 const branchLabel=log.commit?.branch||ws.branch||"";
 const entries=(log.activities||[]).filter(showActivity);
 const headline=studioActivityHeadline({...log,running:effectiveRunning},entries,note||studioStatus(log));
 const docName=log.document?.name||(log.kind==="plan"?"PLAN.md":"");
 const docAction=onOpenDoc&&docName?{label:docName+" aç",onClick:onOpenDoc}:null;
 React.useEffect(()=>{
  if(log.kind==="research"||!window.GitmappWorkPanel?.store?.publish)return;
  window.GitmappWorkPanel.store.publish({
   id:"st:"+(log.start||flowId),source:"Stüdyo",title:log.task||"Stüdyo çalışması",entries,
   running:effectiveRunning,stopped:!!log.stopped,failed:!!(failed&&!log.pending&&!log.stopped),waiting:!effectiveRunning&&(state==="waiting"||state==="plan"),
   elapsed:effectiveRunning?undefined:elapsed,startedAt:log.start,
   context:[ws.repo?(ws.repo+(ws.extra>0?" +"+ws.extra:"")):ws.label,branchLabel,log.todoProgress&&(`${log.todoProgress.done}/${log.todoProgress.total} adım`)].filter(Boolean).join(" · "),
   label:headline.text||progress||facts||studioStatus(log),result:effectiveRunning?"":facts||studioStatus(log),
   links:preview?[{label:"Önizlemeyi aç",tab:"output",icon:"eye"},{label:"Kodu incele",tab:"code",icon:"code"}]:[]
  });
 },[log.start,flowId,effectiveRunning,log.stopped,failed,log.pending,state,elapsed,branchLabel,progress,facts,preview,entries.length,ws.repo,ws.label,ws.extra,headline.text]);
 // Aktif çalışma doğrudan istem çubuğunun üstündeki tek StudioLiveDock'ta gösterilir; yukarıda çift dönen kart açılmaz.
 if(effectiveRunning)return null;
 const workOp=classifyWorkOp(log,headline.text||"");
 return html`<section class=${"studio-activity cc reasoning-studio sf-card is-history"+(isOpen?" is-open":"")} data-work-state=${state}>
  ${details&&log.task&&html`<h3 class="cc-task">${log.task}</h3>`}
  <div class="studio-narrative rs-head sf-head">
   <span class="rs-status sf-status">
    <span class="sf-orb" data-op=${workOp}>
     <${GitmappWorkIcon} op=${workOp} state=${state} running=${false} size=${22}/>
    </span>
    <span class="sf-headline">${headline.text}</span>
   </span>
   <span class="rs-meta sf-meta">
    <span class="gm-route-meta sf-repo-chip" title=${ws.tooltip}>
     <${Icon} n=${ws.icon} s=${12}/>
     <span class="sf-repo-name">${ws.label}</span>
     ${ws.extra>0&&html`<em class="sf-repo-extra">+${ws.extra}</em>`}
     ${branchLabel&&branchLabel!=="main"&&html`<span class="sf-branch-tag"><${Icon} n="branch" s=${11}/>${branchLabel}</span>`}
    </span>
    ${elapsed>0&&html`<time class="rs-elapsed sf-time" title="Geçen süre">${clTime(elapsed)}</time>`}
    ${log.kind!=="research"&&html`<button type="button" class="studio-details cc-sum sf-toggle" aria-expanded=${!!isOpen} aria-controls=${flowId} onClick=${onToggle}><span>${isOpen?"Gizle":"Adımlar"}</span><${Icon} n=${isOpen?"chevUp":"chevDown"} s=${14}/></button>`}
   </span>
  </div>
  ${log.kind!=="research"&&details&&html`<div class="rs-stages sf-stages" aria-label="İlerleme aşamaları">
   <ol class="rs-stepper sf-stepper">${RS_STAGES.map((stage,idx)=>{
    const done=!failed&&!log.stopped?idx<=stageIdx:idx<stageIdx;
    return html`<li key=${stage.key} class=${"rs-step sf-step"+(done?" is-done":"")}><span class="rs-step-ic" aria-hidden="true"><${Icon} n=${done?"check":stage.icon} s=${11}/></span><span>${stage.label}</span></li>`;
   })}</ol>
  </div>`}
  ${docAction&&!details&&html`<div class="sf-links">
   <button type="button" class="sf-doc-btn" onClick=${docAction.onClick}><${Icon} n="file" s=${12}/><span>${docAction.label}</span></button>
  </div>`}
  ${showChecks&&html`<${ConversationVerification} verification=${log.verification}/>`}
  <div id=${flowId} class="cc-flow cc-timeline sf-body" hidden=${!details}>
   ${details&&html`
   <${ConversationActivity} events=${entries} running=${false}/>
   ${!showChecks&&html`<${ConversationVerification} verification=${log.verification}/>`}
   <${FlowStageTelemetry} workspace=${log.workspace} showModel=${false} speed=${log.speed} elapsedSec=${elapsed} running=${false} mode=${log.execution?.mode||"html"} skillCount=${log.res?.expertise?.length||log.req?.skills?.length||0} supervisor=${log.res?.supervisor}/>
   ${log.out&&html`<${ToolGuide} entries=${["studioPreview","palette","code"]} summary="Bu çıktıyla neler yapabilirim?"/>`}
   ${log.req?.plan&&html`<${CcRow} label="Onaylanan plan" icon="list"><${ClIO} label="Plan" mono=${false}>${log.req.plan}<//><//>`}
   ${log.res?.expertise?.length>0&&html`<${CcRow} label="Devreye alınan uzmanlıklar" detail=${log.res.expertise.map(s=>labelSkill(s.id)).slice(0,2).join(", ")+(log.res.expertise.length>2?" +"+(log.res.expertise.length-2):"")} icon="brain">
    <ul class="studio-skill-sources">${log.res.expertise.map(skill=>html`<li key=${skill.id}>${/^https:\/\//.test(skill.source)?html`<a href=${skill.source} target="_blank" rel="noopener">${labelSkill(skill.id)}</a>`:labelSkill(skill.id)}</li>`)}</ul><//>`}
   ${log.res?.skillFocus&&html`<${CcRow} label="Beceri modülü uygulandı" detail=${log.res.skillFocus.module} icon="brain"/>`}
   ${log.res?.capTools?.length>0&&html`<${CcRow} label="Yetenek kullanıldı" detail=${log.res.capTools.map(x=>(x.ok?"":"✗ ")+x.title).slice(0,3).join(", ")} icon="plug"/>`}
   ${log.previewAudit&&html`<${CcRow} label="Önizleme yeniden ölçüldü" detail=${previewAuditLabel(log.previewAudit)} icon="eye"/>`}
   ${log.res?.tail&&html`<${CcRow} label="Kodun son bölümü" icon="code"><code class="cc-code">${log.res.tail.slice(-4000)}</code><//>`}
   ${log.commit&&!log.commit.skip&&html`<${CcRow} label=${log.commit.pending?"Dala kaydediliyor":log.commit.review?"Dal incelemesi gerekiyor":log.commit.err?"Dala kaydedilemedi":"Dala kaydedildi"} icon="branch" detail=${log.commit.err||log.commit.branch} run=${false} err=${!!log.commit.err&&!log.commit.review}>
     ${log.commit.msg&&html`<${ClIO} label="Commit mesajı" mono=${false}>${log.commit.msg}<//>`}
     ${log.commit.retry&&!log.commit.pending&&html`<button type="button" class="btn s" onClick=${()=>dispatchEvent(new CustomEvent("gm:commitretry",{detail:log.commit.job}))}>Kaydı yeniden dene</button>`}<//>`}
   ${failed&&log.res?.error&&html`<${CcRow} label="Hata ayrıntısı" icon="alert" err=${true}><${ClIO} label="Sunucu yanıtı" mono=${false}>${log.res.error}<//><//>`}
   ${docAction&&html`<div class="sf-body-actions"><button type="button" class="sf-doc-btn" onClick=${docAction.onClick}><${Icon} n="file" s=${13}/><span>${docAction.label}</span></button></div>`}
   `}
  </div>
  ${failed&&(retry||chooseModel)&&html`<div class="cc-actions">
   ${retry&&html`<button type="button" class="btn g s studio-activity-retry" onClick=${retry}><${Icon} n="refresh" s=${14}/> ${log.pending?"İşi kontrol et":"Yeniden dene"}</button>`}
   ${chooseModel&&/bakiye|402|krediniz yetersiz/i.test(log.res?.error||"")&&html`<button type="button" class="btn g s studio-activity-retry" onClick=${chooseModel}><${Icon} n="cpu" s=${14}/> Seçenek değiştir</button>`}
  </div>`}
 </section>`;
}
// ---------- v5.10 — Prompt motoru: göndermeden önce ne olacağını söyler ----------
const ACK_W=new Set("tamam tamamdır tmm tm ok okey okay olur peki anladım anladim evet aynen güzel guzel süper super harika mükemmel tşk tşkler teşekkür teşekkürler teşekkürü ederim sağol sağolun sağ ol eyvallah eyv iyi çok cok 👍 👌 🙏 ✅ 😊 🙂".split(" "));
// v5.17 — Sıradaki adım önerileri: koda, plana ve ilerlemeye bakarak 6 istem önerir (ücretsiz, yerel)
const NX_FEAT=[
 {k:"*",has:/@media/i,ic:"phone",l:"Mobil uyum",p:"Telefon ve tablet görünümünü iyileştir: menü dar ekranda açılır menüye dönüşsün, kartlar tek sütuna insin, dokunma alanları büyüsün."},
 {k:"app site",has:/localStorage/i,ic:"save",l:"Verileri sakla",p:"Girilen tüm verileri tarayıcıda sakla; sayfa yenilenince kaybolmasın, ilk açılışta örnek verilerle dolsun."},
 {k:"app site",has:/type=["']search|placeholder=["'][^"']*(ara|search)/i,ic:"search",l:"Arama ve filtre",p:"Listelere arama kutusu, durum/kategori filtreleri ve sıralama ekle."},
 {k:"app",has:/prefers-color-scheme|data-theme|dark-?mode|koyu tema/i,ic:"moon",l:"Koyu tema",p:"Açık/koyu tema geçişi ekle, tercihi hatırla ve sistem temasına uy."},
 {k:"app",has:/<canvas|chart|grafik|<svg[^>]*viewBox[^>]*>\s*<(polyline|path)/i,ic:"chart",l:"Özet ve grafik",p:"Ana ekrana özet kartları (toplamlar, bu hafta, değişim yüzdesi) ve basit bir grafik ekle."},
 {k:"app site",has:/required|setCustomValidity|checkValidity/i,need:/<form|<input/i,ic:"check",l:"Form doğrulama",p:"Formlara doğrulama ekle: zorunlu alanlar, e-posta/telefon biçimi ve anlaşılır Türkçe hata mesajları."},
 {k:"app",has:/csv|\.xlsx|download=|dışa aktar|indir/i,ic:"download",l:"Dışa aktar",p:"Kayıtları CSV olarak dışa aktarma ve yazdırma düğmesi ekle."},
 {k:"app",has:/toast|bildirim|snackbar/i,ic:"bell",l:"Bildirimler",p:"Kaydet, sil, güncelle işlemlerinden sonra kısa bildirimler (toast) göster; silmede onay iste ve geri al seçeneği sun."},
 {k:"app",has:/şifre|password|giriş yap|oturum/i,ic:"user",l:"Giriş ekranı",p:"Giriş ve kayıt ekranı ekle (demo hesapla giriş), kullanıcı adını üst çubukta göster ve çıkış yap seçeneği koy."},
 {k:"site",has:/<meta[^>]+name=["']description/i,ic:"globe",l:"SEO",p:"SEO için sayfa başlığı, açıklama, Open Graph paylaşım etiketleri ve anlamlı başlık hiyerarşisi ekle."},
 {k:"site",has:/iletişim|contact|wa\.me|whatsapp/i,ic:"chat",l:"İletişim",p:"İletişim bölümü ekle: form, harita alanı, telefon ve tek dokunuşla WhatsApp butonu."},
 {k:"site",has:/yorum|testimonial|referans/i,ic:"star",l:"Müşteri yorumları",p:"Müşteri yorumları ve güven veren rakamlar (yıl, müşteri sayısı) bölümü ekle."},
 {k:"game",has:/localStorage/i,ic:"star",l:"Rekor",p:"En yüksek skoru kaydet, oyun sonunda göster ve yeni rekorda kutlama efekti oynat."},
 {k:"game",has:/AudioContext|new Audio/i,ic:"mic",l:"Ses efektleri",p:"Kısa ses efektleri ekle (Web Audio ile üretilmiş), sesi açıp kapatma düğmesi koy."},
 {k:"game",has:/touchstart|pointerdown/i,ic:"phone",l:"Dokunmatik",p:"Telefonda oynanabilsin: dokunmatik kontroller ve ekrana göre ölçeklenen oyun alanı ekle."},
 {k:"game",has:/pause|duraklat/i,ic:"stop",l:"Duraklat",p:"Duraklat/devam et ekle (P tuşu ve ekrandaki düğme), sekme gizlenince oyun otomatik dursun."},
 {k:"game",has:/level|seviye|zorluk/i,ic:"layers",l:"Seviyeler",p:"Seviyeler ve giderek artan zorluk ekle; seviye geçişinde kısa bir ekran göster."},
 {k:"*",has:/aria-label|role=["']/i,ic:"eye",l:"Erişilebilirlik",p:"Erişilebilirliği iyileştir: düğme etiketleri, klavyeyle gezinme, odak çerçeveleri ve yeterli renk kontrastı."},
 {k:"*",has:/@keyframes|transition/i,ic:"sparkles",l:"Animasyon",p:"Ekran geçişlerine ve düğmelere yumuşak, kısa animasyonlar ekle (azaltılmış hareket tercihine uy)."}
];
function nextPrompts({html,kind,plan,asked}){const out=[];const H=String(html||"");const txt=H.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g," ").toLocaleLowerCase("tr");
 if(!H)return [];
 // 1) Planda olup kodda henüz olmayan ekranlar
 const scr=String(plan||"").match(/(?:ekranlar|sayfalar|bölümler)\s*:\s*([^\n]+)/i);
 if(scr)scr[1].split(/[,;·]| ve /).map(x=>x.replace(/[.*]/g,"").trim()).filter(x=>x.length>2&&x.length<40).forEach(x=>{if(!txt.includes(x.toLocaleLowerCase("tr").split(" ")[0]))out.push({ic:"layers",l:x,p:"Planda olan “"+x+"” ekranını ekle; menüden açılsın, örnek verilerle dolu olsun ve mevcut tasarıma uysun.",src:"plan"})});
 // 2) Koda göre eksik özellikler
 for(const f of NX_FEAT){if(f.k!=="*"&&!f.k.split(" ").includes(kind))continue;if(f.need&&!f.need.test(H))continue;if(!f.has.test(H))out.push({...f,src:"kod"})}
 // 3) Her zaman faydalı son adım
 out.push({ic:"shield",l:"Kontrol et ve düzelt",p:"Kod incelemesi: hataları bulur ve düzeltir",src:"kalite",act:"review"});
 const seen=new Set();const list=out.filter(x=>!asked.has(x.p)&&!seen.has(x.l)&&seen.add(x.l));const q=list.find(x=>x.act==="review");return [...list.filter(x=>x!==q).slice(0,5),q].filter(Boolean)}
// v5.15.1 — "başla / devam / tekrar dene" gibi tek kelimelik komutlar
const GO_W=new Set("başla basla başlat baslat başlayalım baslayalim devam et ettir tekrar yeniden dene deneyelim yap uygula hadi haydi onayla onaylıyorum onayliyorum".split(" "));
const isGo=t=>{const w=String(t||"").toLocaleLowerCase("tr").replace(/[.,!?;:…]+/g," ").split(/\s+/).filter(Boolean);return w.length>0&&w.length<=4&&w.every(x=>GO_W.has(x)||ACK_W.has(x))&&w.some(x=>GO_W.has(x))};
const GREET=/^(merhaba|selam(lar)?|hey|hi|hello|günaydın|iyi (akşamlar|günler|geceler)|nasılsın)[\s!.?]*$/iu;
// Soru mu, iş isteği mi? “bakar mısın, ne düşünüyorsun, neden…” → Asistan'a; “yap, ekle, değiştir…” → üretim
const Q_RE=/(\?\s*$|\b(bakar m[ıi]s[ıi]n|bak(abilir) m[ıi]s[ıi]n|ne düşün|ne dusun|değerlendir|degerlendir|yorumla|yorumun|nas[ıi]l (olmuş|olmus|duruyor|görünüyor|gorunuyor)|sence|fikrin|neden|niye|niçin|ne demek|anlat(ır|ir) m[ıi]s[ıi]n|açıkla|acikla|ne i[şs]e yarar|nedir|ne demek|nas[ıi]l [çc]al[ıi][şs][ıi]r|nas[ıi]l kullan[ıi]l[ıi]r|ne fark|hangisi)\b)/i;
const DO_RE=/(?:^|[^\p{L}\p{N}_])(?:yap|yapın|uygula|ekle|değiştir|degistir|dönüştür|donustur|çevir|cevir|tasarla|oluştur|olustur|benzet|düzelt|duzelt|kaldır|kaldir|sil|güncelle|guncelle|yaz|koy|getir|taşı|tasi|büyüt|küçült|düzenle|duzenle|iyileştir|geliştir|hazırla|tamamla|sürdür|(?:yapar|yapabilir|ekler|ekleyebilir|değiştirir|değiştirebilir|oluşturur|oluşturabilir|düzeltebilir|düzeltir|yazar|yazabilir|tasarlar|tasarlayabilir)\s+m[ıi]s[ıi]n(?:[ıi]z)?)(?=$|[^\p{L}\p{N}_])/iu;
const isQuestion=t=>{t=String(t||"").trim();return t.length>2&&(Q_RE.test(t)||/(?:^|\s)(?:neler|anlat)(?=$|\s|[.!?])/iu.test(t))&&!DO_RE.test(t)};
const PLAN_APPROVAL=/^(?:(?:tamam|evet|olur|peki|harika|süper|super|hadi|haydi)\s+)?(?:planı onayla(?:dım|dim)?|planı (?:başlat|baslat|uygula)|onayla|onaylıyorum|onayliyorum|onay|onayladım|onayladim|geliştirmeyi (?:başlat|baslat)|geliştirmeye (?:başla|basla)|başla|basla|başlat|baslat|başlayalım|baslayalim|uygula|yap|yapalım|yapalim|devam(?:\s+et)?|tamam\s+(?:yap|yapalım|yapalim|başla|basla|başlat|baslat|uygula|onayla|devam(?:\s+et)?)|evet\s+(?:yap|yapalım|yapalim|başla|basla|başlat|baslat|uygula|onayla)|olur\s+(?:yap|başla|basla|uygula))$/u;
const STATUS_Q_RE=/^(?:ne durumday[ıi]z|durum ne|ne oldu|neredeyiz|bitti mi|haz[ıi]r m[ıi]|devam ediyor mu|ne a[şs]amaday[ıi]z|plan ne durumda|şu an ne oluyor|su an ne oluyor)[?\s!.]*$/iu;
const PLAN_REQUEST=/(?:^|\s)(?:planla|önce (?:tasarımı|planı) (?:konuşalım|tartışalım|çıkar)|(?:plan|planı|planını) (?:yaz|çıkar|hazırla|oluştur)|tasarım seçeneklerini (?:göster|karşılaştır|incele))(?=$|[\s.!?,])/iu;
function promptIntent(text,ctx){const t=String(text||"").trim();ctx=ctx||{};if(!t)return {k:"idle"};
 if(t.startsWith("/"))return {k:"cmd",ic:"slash",l:"Komut çalıştırılacak"};
 const normalized=t.toLocaleLowerCase("tr").replace(/[.,!?;:…]+/g," ").trim().replace(/\s+/g," ");
 const words=normalized.split(" ").filter(Boolean);
 const ack=words.length<=4&&words.every(w=>ACK_W.has(w));
 if(ctx.conversation)return {k:"ask",ic:"chat",l:"Sohbette yanıtlanacak"};
 if(ctx.plan){
  if(PLAN_APPROVAL.test(normalized))return ctx.planQuestion?{k:"question",ic:"compass",l:"Yanıt bekleniyor · geliştirme başlamaz"}:{k:"approve",ic:"check",l:"Onay · plan uygulanacak"};
  if(!ctx.planQuestion&&(STATUS_Q_RE.test(t)||(isQuestion(t)&&!DO_RE.test(t))))return {k:"ask",ic:"chat",l:"Sohbette yanıtlanacak · plan korunur"};
  if(ctx.planQuestion||!ack)return {k:"refine",ic:"compass",l:"Planı birlikte gözden geçir · kod değişmez"};
  return {k:"chat",ic:"chat",l:"Plan onay bekliyor · kod değişmez"};
 }
 if(ctx.planOnly)return {k:"plan",ic:"compass",l:"Plan hazırlanacak ve onaya açılacak"};
 if(ctx.todo&&(PLAN_APPROVAL.test(normalized)||normalized==="yapılacakları başlat"))return {k:"approve",ic:"check",l:"Onay · yapılacaklar başlatılacak"};
 if(ctx.todo&&ack)return {k:"chat",ic:"chat",l:"Yapılacaklar onay bekliyor · kod değişmez"};
 if(isGo(t)&&ctx.last)return {k:"resume",ic:"refresh",l:"Son isteğin yeniden gönderilecek: “"+String(ctx.last).slice(0,40)+(String(ctx.last).length>40?"…":"")+"”"};
 if(ack||GREET.test(t))return {k:"chat",ic:"chat",l:"Sohbet · kod yazılmaz, kredi harcanmaz"};
 if(PLAN_REQUEST.test(t))return {k:"plan",ic:"compass",l:"Önce plan hazırlanacak · kod değişmez"};
 if(/github\.com\/[\w.-]+\/[\w.-]+/i.test(t))return {k:"github",ic:"github",l:"GitHub'dan içe aktarılacak"};
 if(isQuestion(t))return {k:"ask",ic:"chat",l:"Soru · Asistan yanıtlar, kod yazılmaz"};
 const K={app:"uygulama",site:"web sitesi",game:"oyun"}[ctx.kind]||"uygulama";
 const mode=ctx.autoMode?(ctx.autoAgent?"ajan":!ctx.html&&t.length>260?"planli":"hizli"):ctx.mode;
 if(mode==="ajan")return {k:"agent",ic:"list",l:"Yapılacaklar listesi çıkarılacak"};
 if(mode==="planli")return {k:"plan",ic:"compass",l:ctx.html?"Geliştirme planı çıkarılacak · kod değişmez":"Önce yapım planı çıkarılacak"};
 if(ctx.picked)return {k:"pick",ic:"pointer",l:"Seçili öğe değiştirilecek"};
 if(!ctx.html&&t.length<14)return {k:"short",ic:"alert",l:"Biraz daha anlat · kısa istek zayıf sonuç verir"};
 return ctx.html?{k:"edit",ic:"edit",l:"Mevcut "+K+" güncellenecek"}:{k:"build",ic:"sparkles",l:"Yeni "+K+" yazılacak"}}
function chatReply(text,hasHtml){const t=String(text).toLocaleLowerCase("tr");
 if(/teşekkür|tşk|sağ ?ol|eyv/.test(t))return "Rica ederim! Başka bir şey istersen yazman yeterli. Örneğin “renkleri daha canlı yap” ya da “giriş ekranı ekle”.";
 if(GREET.test(String(text).trim()))return "Merhaba! Ne yapmak istediğini bir iki cümleyle anlat, hemen başlayayım. Örneğin “pilates stüdyom için ders programı ve rezervasyon”.";
 return hasHtml?"Tamam 👍 Uygulama önizlemede hazır. Değiştirmek istediğin bir şey varsa yaz, yalnızca onu güncelleyeyim. Beğendiysen sağ üstteki Yayınla ile canlıya alabilirsin."
  :"Tamam 👍 Ne yapmak istediğini bir iki cümleyle anlat, hemen başlayayım. Örneğin “kafem için menü ve QR sipariş”."}
function PromptEngine({text,ctx,open,toggle}){
 const [typing,setTyping]=useState(false);
 useEffect(()=>{setTyping(true);const t=setTimeout(()=>setTyping(false),650);return()=>clearTimeout(t)},[text]);
 const it=promptIntent(text,ctx);if(it.k==="idle")return null;
 const estimate=["build","edit","pick"].includes(it.k)&&ctx.credits;
 return html`<button type="button" class=${"pe-chip "+(typing?"typing":it.k)} aria-label="İstek bilgisi" aria-expanded=${open} aria-controls="composer-request-info" onClick=${toggle}>${typing?html`<i></i><i></i><i></i> Okuyor`:html`<${Icon} n=${it.ic} s=${12}/> ${it.l}${estimate?" · ~"+estimate+" kredi":""}`}<${Icon} n=${open?"chevUp":"chevDown"} s=${12}/></button>`;
}

const KIND_ICON={app:"phone",site:"globe",game:"gamepad"};
const TPL_GRAD=["#4f8cff,#9b6bff","#ff7a59,#ffb347","#22c55e,#14b8a6","#a855f7,#ec4899","#06b6d4,#3b82f6","#f59e0b,#ef4444","#64748b,#94a3b8","#10b981,#84cc16","#22c55e,#16a34a","#f43f5e,#fb923c","#eab308,#f97316","#0ea5e9,#6366f1"];

/* ================= v3.4 — SEKTÖRE GÖRE TASARIM TEMALARI ================= */
// Her tema: palet (sunucuya giden hex), önizleme için CSS, yazı tipi, köşe, stil tarifi
const THEMES=[
 {id:"material",name:"Material You",tag:"Yumuşak, modern Android",font:"DM Sans",r:26,p:{bg:"#f6f2fa",sf:"#ffffff",pr:"#6750a4",ac:"#7d5260",tx:"#1d1b20"},style:"Material 3: tonal yüzeyler, büyük yuvarlak köşeler, hap biçimli düğmeler, alt gezinme çubuğu, yumuşak gölgeler."},
 {id:"cam",name:"Cam Efekti",tag:"Glassmorphism, derin mavi",font:"Poppins",r:22,p:{bg:"#0f2a5f",sf:"#ffffff",pr:"#ff5a5f",ac:"#ffb347",tx:"#ffffff"},bgCss:"linear-gradient(160deg,#0b1f4b,#1d4ed8 55%,#ff5a5f)",sfCss:"rgba(255,255,255,.16)",style:"Glassmorphism: koyu mavi-kırmızı degrade arka plan, yarı saydam buzlu cam kartlar (backdrop-blur, beyaz %15 dolgu, ince beyaz kenarlık), parlayan renkli küreler."},
 {id:"neobank",name:"Neo Banka",tag:"Koyu mor, güven veren",font:"DM Sans",r:18,p:{bg:"#0d0b26",sf:"#1b1740",pr:"#7c5cff",ac:"#22d3ee",tx:"#eef0ff"},style:"Koyu fintek arayüzü: mor-camgöbeği vurgular, kart görselleri, rakamlar büyük ve net, ince çizgi grafikler, sayısal veriler öne çıkar."},
 {id:"pastel",name:"Pastel Lavanta",tag:"Sakin, düzenli panel",font:"Nunito",r:20,p:{bg:"#ede9fe",sf:"#ffffff",pr:"#6d28d9",ac:"#f472b6",tx:"#1e1b4b"},style:"Lavanta pastel pano: beyaz kartlar, mor ana renk, pembe vurgular, istatistik kutucukları ve ilerleme halkaları, ferah boşluklar."},
 {id:"minimal",name:"Minimal Beyaz",tag:"Kurumsal, sade",font:"Inter",r:12,p:{bg:"#fafafa",sf:"#ffffff",pr:"#111827",ac:"#2563eb",tx:"#111827"},style:"Minimal kurumsal: bol beyaz alan, siyah tipografi, tek mavi vurgu, ince gri kenarlıklar, gölgesiz ve keskin hizalama."},
 {id:"lux",name:"Lüks Altın",tag:"Zarif, premium",font:"Playfair Display",r:4,p:{bg:"#0c0a09",sf:"#1c1917",pr:"#d4af37",ac:"#f5f5f4",tx:"#f5f5f4"},style:"Premium/lüks: siyah zemin, altın vurgular, başlıklarda serif yazı, büyük harf aralıklı küçük etiketler, ince altın çizgiler, geniş fotoğraf alanları."},
 {id:"doga",name:"Doğal & Organik",tag:"Toprak tonları",font:"DM Sans",r:16,p:{bg:"#f3f1ea",sf:"#ffffff",pr:"#3f6b3a",ac:"#d97706",tx:"#1f2a1c"},style:"Organik: krem zemin, zeytin yeşili ana renk, hardal vurgu, yumuşak yuvarlak kartlar, doğal ve sıcak his."},
 {id:"lezzet",name:"Sıcak Lezzet",tag:"İştah açan turuncu",font:"Poppins",r:18,p:{bg:"#fff7ed",sf:"#ffffff",pr:"#ea580c",ac:"#b91c1c",tx:"#431407"},style:"Yemek/kafe: sıcak turuncu-kırmızı, büyük ürün görselleri için emoji/çizim alanları, fiyat etiketleri belirgin, iştah açıcı ve samimi."},
 {id:"saglik",name:"Klinik Ferah",tag:"Temiz, güven veren",font:"Nunito",r:18,p:{bg:"#f0f9ff",sf:"#ffffff",pr:"#0ea5e9",ac:"#10b981",tx:"#0c4a6e"},style:"Sağlık: açık mavi zemin, gök mavisi ana renk, yeşil onay vurguları, sakin ve güven veren, büyük okunaklı yazılar, net randevu düğmeleri."},
 {id:"pop",name:"Pop & Cesur",tag:"Enerjik, genç",font:"Space Grotesk",r:8,p:{bg:"#ffe4e6",sf:"#ffffff",pr:"#ff4d2d",ac:"#111111",tx:"#111111"},style:"Neo-brutalist pop: kalın siyah kenarlıklar ve sert gölgeler (4px 4px 0 #111), canlı turuncu-kırmızı, büyük kalın başlıklar, eğlenceli ve cesur."},
 {id:"neon",name:"Neon Arcade",tag:"Oyun, gece",font:"Space Grotesk",r:10,p:{bg:"#05010f",sf:"#120a2a",pr:"#00f5d4",ac:"#f72585",tx:"#e0e7ff"},style:"Neon oyun: çok koyu zemin, camgöbeği ve pembe neon parıltılar (box-shadow glow), piksel/arcade hissi, skor ve can göstergeleri belirgin."},
 {id:"cocuk",name:"Neşeli Renkler",tag:"Eğlenceli, çocuk dostu",font:"Nunito",r:26,p:{bg:"#fef9c3",sf:"#ffffff",pr:"#f97316",ac:"#8b5cf6",tx:"#1e293b"},style:"Çocuk dostu: sarı zemin, turuncu ve mor, çok yuvarlak köşeler, büyük düğmeler, emoji ve çizimler, oyunsu animasyonlar."},
 {id:"istanbul-noir",name:"İstanbul Noir",tag:"Editoryal obsidyen & terakota",font:"Playfair Display",r:12,p:{bg:"#0b0c10",sf:"#141720",pr:"#e07b47",ac:"#e5c07b",tx:"#f5f2eb"},style:"Ödüllü editoryal ajans (Anti-AI-Slop): derin obsidyen zemin, sıcak Boğaz terakotası ve kehribar vurgular, Playfair Display clamp() başlıklar, ince 1px saç teli ayırıcılar ve asimetrik Bento vitrin."},
 {id:"kinetik-kobalt",name:"Kinetik Kobalt",tag:"İsviçre fildişi & elektrik mavisi",font:"Space Grotesk",r:10,p:{bg:"#f4f3ee",sf:"#ffffff",pr:"#1546c2",ac:"#c2410c",tx:"#111625"},style:"İsviçre editoryal ürün lansmanı (DESIGN.md): sıcak arşiv kağıdı zemin, elektrik kobalt birincil eylem, vermilyon vurgu, keskin tipografik ızgara ve sıfır mor gradyan."},
 {id:"spatial-zumrut",name:"Spatial Zümrüt",tag:"3B mekanizma & derin zümrüt",font:"Space Grotesk",r:16,p:{bg:"#071311",sf:"#0e201d",pr:"#10b981",ac:"#38bdf8",tx:"#ecfdf5"},style:"3B Spatial & mühendislik vitrini: koyu çam-obsidyen sahne, gözle ayırt edici canlı zümrüt ve gök camgöbeği telemetri vurguları, teknik 3B tuval çerçevesi."},
 {id:"atelier-ada",name:"Atölye Adaçayı",tag:"Mimari keten & ham toprak",font:"Playfair Display",r:14,p:{bg:"#eef2ec",sf:"#ffffff",pr:"#274e3b",ac:"#9a5b25",tx:"#17231c"},style:"Mimari Blueprint & doğal malzeme: keten adaçayı zemin, koyu orman yeşili ana vurgu, ham toprak ikincil ton, serif-sans kontrastı ve geniş nefes alan boşluklar."},
 {id:"isvicre-brut",name:"İsviçre Mono",tag:"Keskin kontrast & vermilyon",font:"Inter",r:4,p:{bg:"#f5f5f2",sf:"#ffffff",pr:"#c83200",ac:"#111827",tx:"#111111"},style:"Çağdaş İsviçre tipografik tasarım: sıcak tebeşir zemin, göz alıcı vermilyon kırmızı vurgu, keskin 4px köşeler, ince siyah ızgara çizgileri ve büyük rakam hiyerarşisi."},
];
const themeById=id=>lookupDesign(id)||THEMES[0];
// Teknik kayıtlar her yoğunlukta yalnız kullanıcı açınca gösterilir.
const FLOW_MODES=[["ozet","Özet"],["normal","Normal"],["ayrinti","Ayrıntılı"]];
// Sektörler: anahtar kelimeler + önerilen temalar
const DSECTORS=[
 {id:"guzellik",l:"Güzellik & Bakım",ic:"sparkles",g:"#ec4899,#f472b6",k:/kuaf|berber|güzellik|guzellik|salon|spa|tırnak|nail|makyaj|cilt|estetik/,th:["lux","pastel","cam"]},
 {id:"yemek",l:"Yemek & Kafe",ic:"utensils",g:"#f97316,#ef4444",k:/restoran|kafe|cafe|menü|menu|pizza|yemek|tarif|pastane|fırın|burger|kahve|sipariş/,th:["lezzet","doga","pop"]},
 {id:"saglik",l:"Sağlık & Klinik",ic:"heart",g:"#0ea5e9,#10b981",k:/klinik|doktor|diş|hastane|eczane|sağlık|saglik|hasta|terapi|diyet|veteriner/,th:["saglik","minimal","pastel"]},
 {id:"spor",l:"Spor & Fitness",ic:"zap",g:"#22c55e,#14b8a6",k:/spor|antrenman|fitness|pilates|yoga|koşu|kosu|egzersiz|salon üyeli|gym/,th:["neobank","pop","doga"]},
 {id:"finans",l:"Finans & Bütçe",ic:"wallet",g:"#7c5cff,#22d3ee",k:/bütçe|butce|banka|harcama|gider|gelir|para|yatırım|kripto|borsa|fatura|cüzdan/,th:["kinetik-kobalt","neobank","minimal"]},
 {id:"is",l:"İş & Kurumsal",ic:"briefcase",g:"#3b82f6,#6366f1",k:/şirket|sirket|ofis|crm|stok|müşteri|ekip|görev|proje|kanban|envanter|personel|teklif/,th:["kinetik-kobalt","minimal","isvicre-brut"]},
 {id:"egitim",l:"Eğitim",ic:"cap",g:"#f59e0b,#f97316",k:/ders|okul|quiz|kurs|öğrenci|ogrenci|yarışma|kelime|sınav|öğretmen|eğitim/,th:["cocuk","pastel","material"]},
 {id:"eticaret",l:"Alışveriş & Butik",ic:"bag",g:"#8b5cf6,#d946ef",k:/mağaza|magaza|ürün|urun|sepet|satış|e-ticaret|butik|giyim|kampanya/,th:["istanbul-noir","pop","lux"]},
 {id:"oyun",l:"Oyun",ic:"gamepad",g:"#6366f1,#a855f7",k:/oyun|yılan|yilan|blok|uzay|meteor|skor|puan|seviye|arcade/,th:["neon","spatial-zumrut","pop"]},
 {id:"etkinlik",l:"Etkinlik & Düğün",ic:"star",g:"#f43f5e,#f59e0b",k:/düğün|dugun|davet|nişan|etkinlik|konser|doğum günü|parti|lcv/,th:["istanbul-noir","lux","pastel"]},
 {id:"emlak",l:"Emlak & Mimarlık",ic:"layers",g:"#64748b,#0ea5e9",k:/emlak|mimar|inşaat|daire|otel|turizm|tatil|villa|ofisim için proje/,th:["atelier-ada","istanbul-noir","lux"]},
 {id:"teknoloji",l:"Teknoloji & Sosyal",ic:"chat",g:"#06b6d4,#3b82f6",k:/sohbet|sosyal|blog|haber|yazılım|startup|topluluk|forum|podcast/,th:["spatial-zumrut","kinetik-kobalt","neobank"]},
 {id:"seyahat",l:"Seyahat & Rotalar",ic:"globe",g:"#166534,#0891b2",k:/seyahat|rota|gezi|kamp alanı/,th:["atelier-ada","doga","lux"]},
 {id:"fotograf",l:"Fotoğraf & Portfolyo",ic:"layers",g:"#475569,#a855f7",k:/fotoğraf|portfolyo|sergi|ajans|stüdyo|tasarım/,th:["istanbul-noir","isvicre-brut","atelier-ada"]},
 {id:"bahce",l:"Bahçe & Bitkiler",ic:"sparkles",g:"#047857,#84cc16",k:/bahçe|bitki|çiçek|peyzaj/,th:["doga","pastel","material"]},
 {id:"verimlilik",l:"Verimlilik",ic:"check",g:"#16a34a,#0d9488",k:/odak|verimlilik|alışkanlık/,th:["material","minimal","pastel"]},
 {id:"sosyal",l:"Sosyal & Topluluk",ic:"chat",g:"#0284c7,#9333ea",k:/arkadaş|mesajlaşma|takipçi/,th:["pop","cam","pastel"]},
 {id:"araclar",l:"Araçlar",ic:"wrench",g:"#475569,#0284c7",k:/hesaplayıcı|dönüştürücü|ölçüm/,th:["minimal","neobank","material"]},
 {id:"diger",l:"Kişisel & Diğer",ic:"sparkles",g:"#be185d,#ea580c",k:/kişisel|hobi/,th:["doga","lux","pastel"]},
];
const compositions=["Vitrin","Görselli liste","Fotoğraf ızgarası","Plan görünümü","Öne çıkanlar"];
const designIndex=new Map(THEMES.map(t=>[t.id,t]));
const boardSpecs=DSECTORS.map((sector,index)=>({
 sector,index,preferred:[...sector.th,...THEMES.map(t=>t.id).filter(id=>!sector.th.includes(id))]
}));
function makeBoard(spec,screen,layout,color){
 const {sector,preferred}=spec;
 const base=designIndex.get(preferred[(color+screen+layout)%preferred.length]);
 const title=catalogTopics[sector.id][3][screen][0];
 return {...base,id:[sector.id,screen,layout,base.id].join("-"),sector:sector.id,layout,screenIndex:screen,title,
  name:title+" · "+base.name,tag:compositions[layout]};
}
function boardAt(spec,n){
 const count=spec.preferred.length;
 const total=25*count;
 const variant=(n*37+spec.index*13)%total;
 return makeBoard(spec,Math.floor(variant/(5*count)),Math.floor(variant/count)%5,variant%count);
}
function lookupDesign(id){
 if(String(id).endsWith("-koyu")&&!String(id).startsWith("pk-")){
  const base=lookupDesign(id.slice(0,-5));
  return base&&{...base,id,previewMode:"dark"};
 }
 if(designIndex.has(id))return designIndex.get(id);
 if(String(id).startsWith("pk-"))return lookupPanel(id);
 const match=/^([a-z]+)-([0-4])-([0-4])-([a-z][a-z0-9-]*)$/.exec(id);
 if(!match)return;
 const [,sector,screen,layout,base]=match,spec=boardSpecs.find(s=>s.sector.id===sector);
 if(!spec||!designIndex.has(base))return;
 const count=spec.preferred.length,idx=spec.preferred.indexOf(base);
 if(idx<0)return;
 const color=((idx-Number(screen)-Number(layout))%count+count)%count;
 return makeBoard(spec,Number(screen),Number(layout),color);
}
const DEFAULT_TH=["material","cam","minimal"];
const KIND_SECTOR={game:"oyun"};
function detectSector(text,kind){if(kind==="game")return "oyun";const t=String(text||"").toLocaleLowerCase("tr");let best=null,score=0;
 for(const s of DSECTORS){const m=t.match(new RegExp(s.k.source,"g"));const n=m?m.length:0;if(n>score){score=n;best=s.id}}
 return best||(kind&&KIND_SECTOR[kind])||null}
const sectorById=id=>DSECTORS.find(s=>s.id===id);
const suggestThemes=sec=>tasteOrder(sectorById(sec)?.th||DEFAULT_TH).map(themeById);
/* ================= v5.62 — KEŞİF HAFIZASI (zevk profili) =================
   Keşfet'te aranan sözcükleri, açılan uygulamaları, denenen şablon ve temaları,
   Stüdyo'ya yazılan fikirleri bu cihazda hatırlar. Buradan sektör ilgisi, renk
   eğilimi, koyu/açık tercihi ve tasarım dili tahmin edilir; Keşfet önerileri ve
   Stüdyo'nun "Otomatik tasarım" seçimi bu profile göre sıralanır. Veri yalnızca
   tarayıcıda (localStorage) tutulur, sunucuya gönderilmez. */
const hexHsl=hex=>{const m=/^#?([0-9a-f]{6})$/i.exec(String(hex||"").trim());if(!m)return null;const n=parseInt(m[1],16),r=(n>>16&255)/255,g=(n>>8&255)/255,b=(n&255)/255;
 const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn;let h=0,s=0;
 if(d){s=d/(1-Math.abs(2*l-1));h=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;h=(h*60+360)%360}
 return [h,s,l]};
const hueGap=(a,b)=>{const d=Math.abs(a-b)%360;return d>180?360-d:d};
const TASTE_STOP=new Set("için ile gibi bir bir şey olan olsun istiyorum yapmak yap bana benim için çok daha veya ama de da ve ki mi uygulama uygulaması site sitesi app oyun".split(" "));
const tasteWords=t=>String(t||"").toLocaleLowerCase("tr").replace(/[^a-zçğıöşü0-9\s-]/g," ").split(/\s+/).filter(w=>w.length>=3&&!TASTE_STOP.has(w)).slice(0,24);
const STORE_SECTOR={is:"is",verimlilik:"verimlilik",egitim:"egitim",saglik:"saglik",eticaret:"eticaret",yemek:"yemek",oyun:"oyun",finans:"finans",sosyal:"sosyal",araclar:"araclar",diger:"diger"};
const tasteBlank=()=>({v:1,n:0,sec:{},th:{},kind:{},terms:{},items:{},col:[],q:[],last:null,t:0});
const tasteEmit=()=>{try{dispatchEvent(new Event("gm-taste"))}catch(e){}};
const TASTE={
 on:()=>LS.get("tasteOn",true)!==false,
 get:()=>({...tasteBlank(),...(LS.get("taste",null)||{})}),
 setOn(v){LS.set("tasteOn",!!v);if(!v)LS.set("taste",tasteBlank());tasteEmit();tastePush(true)},
 clear(){LS.set("taste",tasteBlank());tasteEmit();tastePush(true)},
 // sig: {type,text,sector,theme,colors,kind,id,title,w}
 note(sig){
  if(!TASTE.on()||!sig)return;
  const d=TASTE.get(),w=sig.w||1;
  for(const k of ["sec","th","kind","terms","items"]){for(const x in d[k]){d[k][x]*=.97;if(d[k][x]<.05)delete d[k][x]}}
  const add=(k,x,v)=>{if(x)d[k][x]=(d[k][x]||0)+v};
  const text=[sig.text,sig.title].filter(Boolean).join(" ");
  if(text){for(const t of tasteWords(text))add("terms",t,w*.5);const s=detectSector(text);if(s&&!sig.sector)add("sec",s,w*.7)}
  add("sec",sig.sector,w);add("kind",sig.kind,w*.6);add("items",sig.id,w);
  if(sig.theme){add("th",sig.theme,w);const t=lookupDesign(sig.theme);if(t?.p)d.col.push({c:t.p.pr,w},{c:t.p.bg,w:w*.5,bg:1})}
  for(const c of sig.colors||[])if(hexHsl(c))d.col.push({c,w});
  d.col=d.col.slice(-48);
  if(sig.type==="search"&&sig.text){const q=String(sig.text).trim().slice(0,60);d.q=[q,...d.q.filter(x=>x.toLocaleLowerCase("tr")!==q.toLocaleLowerCase("tr"))].slice(0,8)}
  if(sig.id&&/^(demo|use)$/.test(sig.type))d.last={id:sig.id,title:sig.title||"",at:Date.now()};
  d.n++;d.t=Date.now();LS.set("taste",d);tasteEmit();tastePush();
 }
};
// v5.63 — Hesapla eşitleme: girişte hesap ve cihaz hafızası birleşir, değişiklikler birkaç saniyede hesaba yazılır
const TASTE_SYNC={uid:null,ready:false,timer:0};
function tasteMerge(a,b){const o={...tasteBlank(),n:Math.max(a.n||0,b.n||0),t:Math.max(a.t||0,b.t||0)};
 for(const k of ["sec","th","kind","terms","items"]){o[k]={...(b[k]||{})};for(const [x,v] of Object.entries(a[k]||{}))o[k][x]=Math.max(v,o[k][x]||0)}
 const seen=new Map();for(const c of [...(b.col||[]),...(a.col||[])]){const key=c.c+(c.bg?"b":"");seen.delete(key);seen.set(key,c)}o.col=[...seen.values()].slice(-48);
 o.q=[...new Set([...(a.q||[]),...(b.q||[])])].slice(0,8);o.last=(a.last?.at||0)>=(b.last?.at||0)?a.last||b.last:b.last;return o}
function tastePush(now){if(!TASTE_SYNC.uid||!TASTE_SYNC.ready||!API_ON)return;clearTimeout(TASTE_SYNC.timer);const uid=TASTE_SYNC.uid;
 TASTE_SYNC.timer=setTimeout(()=>{if(TASTE_SYNC.uid===uid)api("PUT","/api/me/taste",{on:TASTE.on(),taste:TASTE.get()}).catch(()=>{})},now?0:2500)}
async function tasteSync(uid){clearTimeout(TASTE_SYNC.timer);TASTE_SYNC.uid=uid||null;TASTE_SYNC.ready=false;tasteEmit();if(!uid||!API_ON)return;
 try{const r=await api("GET","/api/me/taste");if(TASTE_SYNC.uid!==uid)return;
  if(r.on===false&&r.updated){LS.set("tasteOn",false);LS.set("taste",tasteBlank())}
  else if(TASTE.on()&&r.taste)LS.set("taste",tasteMerge(TASTE.get(),r.taste));
  TASTE_SYNC.ready=true;tasteEmit();if(TASTE.on())tastePush(true)}catch(e){}}
function useTaste(){const [d,setD]=useState(TASTE.get);useEffect(()=>{const h=()=>setD(TASTE.get());addEventListener("gm-taste",h);addEventListener("storage",h);return()=>{removeEventListener("gm-taste",h);removeEventListener("storage",h)}},[]);return d}
const topOf=(o,n=3)=>Object.entries(o||{}).sort((a,b)=>b[1]-a[1]).slice(0,n);
// Profil: renk eğilimi, koyu/açık tercihi, sektörler, önerilen tasarım dili
function tasteProfile(d=TASTE.get()){
 const conf=Math.min(1,d.n/8);
 let x=0,y=0,sw=0,sat=0,lum=0,lw=0;const buckets={};
 for(const {c,w,bg} of d.col){const h=hexHsl(c);if(!h)continue;
  if(bg){lum+=h[2]*w;lw+=w;continue}
  const k=h[1]<.15?"n":Math.round(h[0]/30)%12;
  if(h[1]>=.15){x+=Math.cos(h[0]*Math.PI/180)*w*h[1];y+=Math.sin(h[0]*Math.PI/180)*w*h[1];sw+=w}
  sat+=h[1]*w;buckets[k]=buckets[k]||{w:0,c};buckets[k].w+=w;if(w>=buckets[k].w-w)buckets[k].c=c}
 const totalW=d.col.filter(c=>!c.bg).reduce((a,c)=>a+c.w,0)||1;
 const hue=sw?(Math.atan2(y,x)*180/Math.PI+360)%360:null,vivid=sat/totalW;
 const dark=lw?lum/lw<.4:null;
 const palette=Object.values(buckets).sort((a,b)=>b.w-a.w).slice(0,4).map(b=>b.c);
 const secs=topOf(d.sec).map(([id,w])=>({...sectorById(id),w})).filter(s=>s.id);
 const kind=topOf(d.kind,1)[0]?.[0]||null;
 const scoreTheme=t=>{let s=(d.th[t.id]||0)*1.4;
  secs.forEach((sc,i)=>{if(sc.th?.includes(t.id))s+=(3-i)*.6*Math.min(1,sc.w/2)});
  const h=hexHsl(t.p?.pr);if(h&&hue!=null&&h[1]>=.15)s+=(1-hueGap(h[0],hue)/180)*1.6*conf;
  const bg=hexHsl(t.p?.bg);if(bg&&dark!=null)s+=((bg[2]<.4)===dark?.8:-.4);
  if(kind==="game"&&t.id==="neon")s+=.5;return s};
 const themes=THEMES.map(t=>({t,s:scoreTheme(t)})).sort((a,b)=>b.s-a.s);
 const tags=[];
 if(dark!=null)tags.push(dark?"Koyu zemin":"Açık zemin");
 if(d.col.length>=2)tags.push(vivid>.55?"Canlı renkler":vivid>.3?"Dengeli tonlar":"Sade, nötr tonlar");
 return {conf,hue,dark,vivid,palette,secs,kind,themes,best:themes[0]?.s>0?themes[0].t:null,tags,terms:topOf(d.terms,6).map(([t])=>t),q:d.q,last:d.last,n:d.n};
}
// Stüdyo otomatik tasarımı: sektör temalarını zevk profiline göre sırala
function tasteOrder(ids){if(!TASTE.on())return ids;const p=tasteProfile();if(p.conf<.35)return ids;
 const rank=new Map(p.themes.map((x,i)=>[x.t.id,x.s]));const out=[...ids].sort((a,b)=>(rank.get(b)||0)-(rank.get(a)||0));
 if(p.best&&!out.includes(p.best.id)&&(rank.get(p.best.id)||0)>(rank.get(out[0])||0)+1.2)out.splice(0,0,p.best.id);
 return out.slice(0,Math.max(3,ids.length))}
// Bir şablonun öneri için özellikleri
const tplFeatures=t=>{const text=[t.name,t.sector,t.desc,...(t.feat||[])].join(" ");return {text,words:new Set(tasteWords(text)),sec:detectSector(text,t.kind==="game"?"game":null),hue:hexHsl(t.pr)}};
const tplFeatCache=new Map();const tplFeat=t=>{if(!tplFeatCache.has(t.id))tplFeatCache.set(t.id,tplFeatures(t));return tplFeatCache.get(t.id)};
// Şablonları profile (ve isteğe bağlı aramaya) göre puanla; her öneriye kısa bir gerekçe ekle
function tasteRank(list,{d=TASTE.get(),query="",exclude=[],limit=8}={}){
 const p=tasteProfile(d),qw=tasteWords(query),qs=query?detectSector(query):null,qre=query?query.toLocaleLowerCase("tr"):"";
 const secW=Object.fromEntries(p.secs.map(s=>[s.id,s.w]));const maxSec=Math.max(1,...Object.values(secW));
 return list.filter(t=>!exclude.includes(t.id)).map(t=>{const f=tplFeat(t);let s=0,why=[];
  if(query){const hits=qw.filter(w=>[...f.words].some(x=>x.startsWith(w.slice(0,5))));s+=hits.length*2.2;if(f.text.toLocaleLowerCase("tr").includes(qre))s+=3;if(qs&&f.sec===qs){s+=2.5;why.push("“"+query+"” aramana yakın")}else if(hits.length)why.push("“"+hits[0]+"” ile ilgili")}
  if(f.sec&&secW[f.sec]){s+=secW[f.sec]/maxSec*2.4;if(!why.length)why.push(sectorById(f.sec)?.l+" ilgine göre")}
  const tw=[...f.words].reduce((a,w)=>a+(d.terms[w]||0),0);if(tw){s+=Math.min(2,tw*.6);if(!why.length)why.push("Aramalarına benziyor")}
  if(p.hue!=null&&f.hue&&f.hue[1]>.15){const sim=1-hueGap(f.hue[0],p.hue)/180;s+=sim*1.2*p.conf;if(sim>.85&&!why.length)why.push("Sevdiğin renk tonlarında")}
  const seen=d.items[t.id]||0;if(seen>2.5)s-=.6;else if(seen&&!why.length)why.push("Daha önce göz attın");
  if(t.premium)s+=.15;
  return {t,s,why:why[0]||"Yeni keşif"}}).filter(x=>!query||x.s>1).sort((a,b)=>b.s-a.s).slice(0,limit)}
// Bir şablona benzeyenler: aynı sektör, yakın renk, ortak özellik
function similarTemplates(id,limit=6){const base=TEMPLATE_LIB.find(t=>t.id===id);if(!base)return [];const f=tplFeat(base);
 return TEMPLATE_LIB.filter(t=>t.id!==id).map(t=>{const g=tplFeat(t);let s=0;if(g.sec&&g.sec===f.sec)s+=3;if(t.type===base.type)s+=.8;
  s+=[...g.words].filter(w=>f.words.has(w)).length*.7;if(f.hue&&g.hue)s+=(1-hueGap(f.hue[0],g.hue[0])/180)*1.2;return {t,s}}).sort((a,b)=>b.s-a.s).slice(0,limit).map(x=>x.t)}
// Yazdıkça öneri: geçmiş aramalar, şablon adları, sektör sözcükleri; niyet tahmini
let tasteVocab=null;
function tasteVocabulary(){if(tasteVocab)return tasteVocab;const v=new Map();const put=(w,kind,extra)=>{const k=w.toLocaleLowerCase("tr");if(k.length>=3&&!v.has(k))v.set(k,{w,kind,...extra})};
 TEMPLATE_LIB.forEach(t=>put(t.name,"tpl",{id:t.id}));
 DSECTORS.forEach(s=>{put(s.l,"sec",{sec:s.id});s.k.source.split("|").filter(x=>/^[a-zçğıöşü ]{4,}$/.test(x)).forEach(x=>put(x,"word",{sec:s.id}))});
 STORE_CATS2.forEach(([k,,l])=>put(l,"cat",{cat:k}));
 return tasteVocab=v}
function tasteSuggest(text,d=TASTE.get()){
 const q=String(text||"").trim().toLocaleLowerCase("tr");
 if(!q)return {items:d.q.slice(0,6).map(w=>({w,kind:"recent"})),intent:null};
 const out=[],seen=new Set(),push=x=>{const k=x.w.toLocaleLowerCase("tr");if(!seen.has(k)&&k!==q){seen.add(k);out.push(x)}};
 d.q.filter(w=>w.toLocaleLowerCase("tr").includes(q)).forEach(w=>push({w,kind:"recent"}));
 const last=q.split(/\s+/).pop();
 const cand=[...tasteVocabulary().values()].map(x=>{const k=x.w.toLocaleLowerCase("tr");const sc=k.startsWith(q)?3:k.split(/\s+/).some(p=>p.startsWith(last))?2:k.includes(q)?1:0;return {...x,sc:sc+(x.sec&&d.sec[x.sec]?Math.min(1,d.sec[x.sec]/3):0)}}).filter(x=>x.sc>=1).sort((a,b)=>b.sc-a.sc);
 cand.forEach(push);
 const sec=detectSector(q);const s=sec&&sectorById(sec);
 const theme=s?themeById(tasteOrder(s.th)[0]):null;
 return {items:out.slice(0,7),intent:s?{sec:s,theme}:null}}
// Oyunlarda yalnızca renk, yazı tipi ve his gider: sektör ekran düzeni ve panel şablonu (kart ızgarası, menü, sekme çubuğu) oyuna taşınmaz
// Tema adı her zaman temel tema adıdır (“Neon Arcade”): sektör panosu ekran adı (“Parkurlar”) uygulama başlığına sızmasın.
// Pano ekran düzeni yalnızca aynı sektördeki projelere gider; oyunlara hiç gitmez.
function designPayload(t,kind,sector){
 if(!t)return t;
 const baseId=String(t.id||"").replace(/-koyu$/,"").replace(/^[a-z]+-[0-4]-[0-4]-/,"");
 const base=t.sector?(designIndex.get(baseId)||t):t;
 const cleanName=String((base||t).name||"").replace(/^[^·]+·\s*/,"").trim()||"Özgün Tema";
 const own=t.sector===sector||(kind==="game"&&t.sector==="oyun");
 const profile=catalogProfile(t,t.sector||sector);
 const mode=t.previewMode||"light";
 const palette=t.dash||!t.sector&&!t.previewMode?t.p:catalogPalette(t,profile,mode);
 const screens=profile.screens.map((screen,i)=>[
  screen.label+" (örnek: "+screen.example+")",
  "yerleşim "+(i===0?compositions[t.layout||0]:["","görselli liste","fotoğraf ve kayıt detayı","sıralı plan"][i]),
  "görsel "+new URL(catalogPhoto(screen.photo),document.baseURI).href
 ].join(", ")).join(" / ");
 const typography=catalogHeading(t)==="Georgia,serif"?" Başlıklarda Georgia, gövde metninde "+t.font+" kullan.":"";
 const blueprint=t.blueprint||(t.sector&&own?"Dört ekran: "+screens+". Hedef kullanıcılar: "+profile.audience+". "+profile.setup+"."+typography:undefined);
 const themeHint=t.dash?"":(mode==="dark"?" Başlangıç görünümü koyu; tema geçişi eklersen açık ve koyu modun her ikisinde de tüm metin/soluk/kenarlık renklerini en az 4.5:1 kontrastla tanımla.":" Tema geçişi istenirse açık ve koyu modun her ikisinde de tüm metin/soluk/kenarlık renklerini en az 4.5:1 kontrastla tanımla.");
 const style=(base||t).style+themeHint;
 return {id:t.id,name:cleanName,font:t.font,radius:t.r,palette,style,...(blueprint?{blueprint}: {})};
}

// Tema önizlemesi (telefon ya da tarayıcı çerçevesi)
const photoExamples=new Map(THEMES.map(base=>[base.id,lookupDesign((DSECTORS.find(s=>s.th.includes(base.id))||DSECTORS[0]).id+"-0-0-"+base.id)]));
function ThemeMock({t,kind="app",w=128}){
 t=photoExamples.get(t.id)||t;
 const st={"--bg":t.bgCss||t.p.bg,"--sf":t.sfCss||t.p.sf,"--pr":t.p.pr,"--ac":t.p.ac,"--tx":t.p.tx,"--r":Math.min(t.r,18)*(w/128)+"px",fontFamily:"'"+t.font+"',system-ui,sans-serif",fontSize:w/128*10+"px"};
 if(t.dash)return html`<${DashMock} d=${t} w=${Math.round(w*(kind==="site"?1.7:1.6))}/>`;
 if(t.title)return html`<${ScreenMock} t=${t} kind=${kind} w=${w}/>`;
 const pop=t.id==="pop";const neon=t.id==="neon";const glass=t.id==="cam";
 const card={background:"var(--sf)",borderRadius:"var(--r)",border:pop?"1.5px solid #111":glass?"1px solid rgba(255,255,255,.3)":"1px solid rgba(0,0,0,.05)",boxShadow:pop?"2px 2px 0 #111":neon?"0 0 10px rgba(0,245,212,.25)":"0 2px 6px rgba(0,0,0,.06)",backdropFilter:glass?"blur(6px)":"none"};
 if(kind==="site")return html`<div class="tm tm-site" style=${{...st,width:w*1.7,height:w*1.2}}>
   <div class="tm-chrome"><i></i><i></i><i></i></div>
   <div class="tm-nav"><b style=${{color:"var(--pr)"}}>◆ Marka</b><span></span><span></span><span class="tm-pill" style=${{background:"var(--pr)"}}></span></div>
   <div class="tm-shero"><div><div class="tm-h" style=${{fontFamily:"inherit"}}>Başlık burada</div><div class="tm-l"></div><div class="tm-l s"></div><div class="tm-btn" style=${{background:"var(--pr)",borderRadius:pop?"4px":"999px",border:pop?"1.5px solid #111":"0"}}>Başla</div></div><div class="tm-img" style=${{background:"linear-gradient(135deg,var(--pr),var(--ac))",borderRadius:"var(--r)"}}></div></div>
   <div class="tm-cards">${[0,1,2].map(i=>html`<div key=${i} style=${card}><span class="tm-ic" style=${{background:i%2?"var(--ac)":"var(--pr)"}}></span><div class="tm-l"></div></div>`)}</div></div>`;
 return html`<div class="tm tm-phone" style=${{...st,width:w,height:w*1.85}}>
  <div class="tm-top"><b>${kind==="game"?"Skor 1280":"Merhaba 👋"}</b><span class="tm-av" style=${{background:"var(--ac)"}}></span></div>
  <div class="tm-hero" style=${{background:kind==="game"||neon?"radial-gradient(circle at 30% 30%,var(--ac),transparent 60%),var(--sf)":"linear-gradient(135deg,var(--pr),var(--ac))",borderRadius:"var(--r)",border:pop?"1.5px solid #111":"0",boxShadow:pop?"2px 2px 0 #111":neon?"0 0 14px var(--pr)":"none"}}>${kind==="game"?html`<span class="tm-ship">▲</span><span class="tm-star">✦</span><span class="tm-star b">✦</span>`:html`<div class="tm-h light">₺ 24.580</div><div class="tm-l light"></div>`}</div>
  ${[0,1,2].map(i=>html`<div class="tm-row" key=${i} style=${card}><span class="tm-ic" style=${{background:i===1?"var(--ac)":"var(--pr)",borderRadius:t.r>20?"50%":"6px"}}></span><div style=${{flex:1}}><div class="tm-l"></div><div class="tm-l s"></div></div></div>`)}
  <div class="tm-btn wide" style=${{background:"var(--pr)",borderRadius:pop?"4px":"999px",border:pop?"1.5px solid #111":"0",boxShadow:neon?"0 0 12px var(--pr)":"none",color:neon?"#05010f":"#fff"}}>${kind==="game"?"Başlat":"Devam et"}</div>
  <div class="tm-tab">${[0,1,2,3].map(i=>html`<i key=${i} style=${{background:i===0?"var(--pr)":"currentColor",opacity:i===0?1:.25}}></i>`)}</div></div>`;
}
const Swatches=({t,s=12})=>html`<span class="sw">${["bg","pr","ac","tx"].map(k=>html`<i key=${k} style=${{width:s,height:s,background:k==="bg"&&t.bgCss?t.bgCss:t.p[k]}}></i>`)}</span>`;

// "Nasıl çalışır" sahnesi: sektör → öneri → canlı uygula
function ThemeExample({kind}){
 const [i,setI]=useState(0);useEffect(()=>{const x=setInterval(()=>setI(v=>v+1),2200);return()=>clearInterval(x)},[]);
 const sec=DSECTORS[Math.floor(i/3)%DSECTORS.length];const th=suggestThemes(sec.id);const cur=th[i%3];
 return html`<div class="dscene">
  <div class="ds-step"><span class="ds-n">1</span><div><b>Sektörünü yaz</b><span>Fikrinden sektör otomatik anlaşılır</span></div><div class="ds-box"><${Tile} n=${sec.ic} g=${sec.g} s=${30}/><span key=${sec.id} class="ds-fade">${sec.l}</span></div></div>
  <${Icon} n="chevRight" s=${20} c="#4a5470"/>
  <div class="ds-step"><span class="ds-n">2</span><div><b>Uygun tasarımlar önerilir</b><span>Her sektöre özel 3 tema</span></div><div class="ds-box col" key=${sec.id}>${th.map((t,j)=>html`<div class=${"ds-opt"+(t===cur?" on":"")} key=${t.id} style=${{animationDelay:j*90+"ms"}}><${Swatches} t=${t} s=${10}/><span>${t.name}</span></div>`)}</div></div>
  <${Icon} n="chevRight" s=${20} c="#4a5470"/>
  <div class="ds-step"><span class="ds-n">3</span><div><b>Seç, canlı uygulansın</b><span>Yapay zekâ bu dille yazar</span></div><div class="ds-box mock"><${ThemeMock} t=${cur} kind=${kind==="site"?"app":kind} w=${56}/></div></div>
 </div>`;
}

function useWorkspaceDrive(active,scope,blocked,toast){
 const [openedFor,setOpenedFor]=useState(null);
 useEffect(()=>{
  if(!active){setOpenedFor(null);return}
  const open=()=>{if(blocked)toast(blocked);else setOpenedFor(scope)};
  addEventListener("gm:workspace-drive",open);
  return ()=>removeEventListener("gm:workspace-drive",open);
 },[active,scope,blocked,toast]);
 return [active&&openedFor===scope,open=>setOpenedFor(open?scope:null)];
}
function DriveImport({config,close,onFile}){
 const [state,setState]=useState("loading"),[error,setError]=useState(""),[attempt,retry]=useState(0);
 const picker=useRef(null),active=useRef(false),abort=useRef(null);
 const drive=window.GM_DRIVE_IMPORT;
 useEffect(()=>{
  active.current=true;const controller=new AbortController();abort.current=controller;
  if(config)drive.prepare().then(()=>{if(!controller.signal.aborted)setState("ready")}).catch(()=>{if(!controller.signal.aborted){setState("error");setError("Google dosya seçici yüklenemedi.")}});
  return ()=>{active.current=false;controller.abort();picker.current?.dispose()};
 },[config,attempt]);
 function fail(message){if(active.current){setError(message);setState("ready")}}
 function choose(){
  setError("");setState("authorizing");
  try{google.accounts.oauth2.initTokenClient({client_id:config.clientId,scope:drive.scope,include_granted_scopes:false,
   error_callback:()=>fail("Google izin penceresi kapandı veya açılamadı. Tekrar deneyebilirsin."),
   callback:response=>{
    if(!active.current)return;
    if(!response.access_token){fail("Drive erişimi verilmedi. Yeniden deneyebilirsin.");return}
    try{
     const api=google.picker,view=new api.DocsView(api.ViewId.DOCS).setMimeTypes(drive.types.join(","));
     picker.current=new api.PickerBuilder().setAppId(config.appId).setDeveloperKey(config.apiKey).setOAuthToken(response.access_token)
      .setOrigin(location.origin).setLocale("tr").addView(view).setSelectableMimeTypes(drive.types.join(",")).setCallback(async result=>{
       if(!active.current)return;
       if(result.action===api.Action.CANCEL){close();return}
       if(result.action!==api.Action.PICKED)return;
       setState("reading");
       try{const file=await drive.read(result.docs[0],response.access_token,abort.current.signal);if(active.current){await onFile(file);close()}}
       catch(e){fail(e.message||"Dosya alınamadı.")}
      }).build();
     setState("picking");
    }catch{fail("Drive dosya seçici açılamadı. Google Picker ayarlarını kontrol et.")}
   }}).requestAccessToken();
  }catch{fail("Google izin penceresi açılamadı. Tekrar dene.")}
 }
 useEffect(()=>{if(state==="picking")picker.current?.setVisible(true)},[state]);
 if(state==="picking")return null;
 return html`<${UiDialog} label="Drive’dan dosya ekle" width="460px" close=${close}><div class="adapter-dialog"><h2>Drive’dan dosya ekle</h2>
  <p class="sub">${config?"Doküman, E-Tablo (ilk sayfa), TXT veya CSV seç. İçeriği göndermeden önce taslağında görebilirsin.":"Drive dosya seçici için yöneticinin Google Picker kurulumunu tamamlaması gerekiyor."}</p>
  ${error&&html`<p role="alert">${error}</p>`}
  ${config&&(state==="error"?html`<button type="button" class="btn" onClick=${()=>{setError("");setState("loading");retry(n=>n+1)}}>Tekrar dene</button>`:html`<button type="button" class="btn" disabled=${state!=="ready"} onClick=${choose}>${{ready:"Drive’dan seç",authorizing:"Google izni bekleniyor…",reading:"Dosya okunuyor…",loading:"Yükleniyor…"}[state]}</button>`)}
  <button type="button" class="btn g" onClick=${close}>Kapat</button></div><//>`;
}

function positionComposerPopup(popup,anchor,{preferBelow=false,limit=540,modal=false}={}){
 if(innerWidth<=820){
  popup.dataset.mobileSheet="true";
  popup.style.left="";
  popup.style.top="";
  popup.style.transform="";
  popup.style.removeProperty("--composer-popup-height");
  popup.style.removeProperty("--composer-popup-width");
  return;
 }
 delete popup.dataset.mobileSheet;
 const box=anchor.getBoundingClientRect(),viewport=window.visualViewport;
 const x=viewport?.offsetLeft||0,y=viewport?.offsetTop||0;
 const width=viewport?.width||innerWidth,height=viewport?.height||innerHeight;
 const edge=12,gap=8;
 const above=box.top-y-edge-gap,below=y+height-box.bottom-edge-gap;
 const down=modal?below>above:preferBelow?below>=180||below>=above:above<140&&below>above;
 const space=down?below:above;
 const centered=modal&&space<180;
 const popupW=popup.offsetWidth||0;
 const mainBox=innerWidth>=821?anchor.closest("main.main")?.getBoundingClientRect():null;
 const minX=mainBox&&x+width-edge-(mainBox.left+edge)>=Math.min(popupW||320,width-2*edge)?Math.max(x+edge,Math.round(mainBox.left+edge)):x+edge;
 const maxX=Math.max(minX,x+width-popupW-edge);
 const minPopupH=Math.min(limit,220);
 const availableH=centered?height-2*edge:space;
 popup.style.setProperty("--composer-popup-height",Math.min(limit,Math.max(minPopupH,availableH))+"px");
 popup.style.setProperty("--composer-popup-width",Math.max(0,x+width-edge-minX)+"px");
 const preferredLeft=box.left+popupW<=x+width-edge?box.left:box.right-popupW;
 const actualH=popup.offsetHeight||Math.min(limit,Math.max(minPopupH,availableH));
 const rawTop=centered?y+Math.max(edge,(height-actualH)/2):down?box.bottom+gap:box.top-actualH-gap;
 popup.style.left=(centered?minX+Math.max(0,(x+width-edge-minX-popupW)/2):Math.max(minX,Math.min(preferredLeft,maxX)))+"px";
 popup.style.top=Math.max(y+edge,Math.min(rawTop,y+height-edge-actualH))+"px";
}
function watchComposerPopup(popup,anchor,options){
 const place=()=>positionComposerPopup(popup,anchor,options);
 const viewport=window.visualViewport;
 const observer=new ResizeObserver(place);
 observer.observe(popup);observer.observe(anchor);place();
 window.addEventListener("scroll",place,true);
 window.addEventListener("resize",place);
 viewport?.addEventListener("scroll",place);
 viewport?.addEventListener("resize",place);
 return()=>{
  observer.disconnect();
  window.removeEventListener("scroll",place,true);
  window.removeEventListener("resize",place);
  viewport?.removeEventListener("scroll",place);
  viewport?.removeEventListener("resize",place);
 };
}
function UiDialog({label,width,close,children,className="",anchor}){
 const ref=useRef(null);
 (typeof React!=="undefined"?React.useLayoutEffect:useEffect)(()=>{
  const dialog=ref.current,trigger=anchor||document.activeElement;
  dialog.showModal();
  const unwatch=anchor&&watchComposerPopup(dialog,anchor,{preferBelow:false,modal:true});
  return ()=>{
   if(unwatch)unwatch();
   dialog.close();
   if(trigger?.isConnected)trigger.focus({preventScroll:true});
  };
 },[anchor,className]);
 return ReactDOM.createPortal(html`<dialog class=${"ui-dialog"+(className?" "+className:"")+(anchor?" composer-dialog":"")} ref=${ref} aria-label=${label} style=${{"--dialog-width":width}} onCancel=${e=>{e.preventDefault();close()}} onClick=${e=>{if(e.target===e.currentTarget)close()}}>${children}</dialog>`,document.body);
}

// Tasarım galerisi
const galleryGroups=[
 ["Yaşam & deneyim",["yemek","guzellik","saglik","spor","seyahat","etkinlik","bahce"]],
 ["İş & hizmetler",["is","finans","eticaret","emlak","verimlilik","araclar"]],
 ["Kültür & dijital",["egitim","fotograf","teknoloji","sosyal","oyun","diger"]]
];
const searchSector=value=>value.toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replaceAll("ı","i");
function GalleryCategories({selected,choose,allCount}){
 const [query,setQuery]=useState("");
 const groups=galleryGroups.map(([label,ids])=>[label,ids.map(sectorById).filter(s=>searchSector(s.l).includes(searchSector(query.trim())))]);
 const button=(id,label,count)=>html`<button key=${id} type="button" class=${"dg-sec"+(selected===id?" on":"")} aria-pressed=${selected===id} onClick=${()=>choose(id)}><span>${label}</span><small>${count.toLocaleString("tr-TR")}</small></button>`;
 return html`<nav class="gallery-nav" aria-label="Tasarım kategorileri">
  <div class="direct-tools gallery-icon-tools" role="group" aria-label="Tasarım kategorisi">
   <${ToolButton} icon="layers" label="Tüm tasarımlar" pressed=${selected==="hepsi"} action=${()=>choose("hepsi")}/>
   ${galleryGroups.flatMap(([,ids])=>ids.map(sectorById)).map(sector=>html`<${ToolButton} key=${sector.id} icon=${sector.ic} label=${sector.l} caption=${true} pressed=${selected===sector.id} action=${()=>choose(sector.id)}/>`)}
  </div>
  <div class="gallery-desktop"><label>Kategoriler<input type="search" placeholder="Kategori ara" value=${query} onChange=${e=>setQuery(e.target.value)}/></label>
  ${button("hepsi","Tüm tasarımlar",allCount)}
  <div class="gallery-groups">${groups.map(([label,sectors])=>sectors.length>0&&html`<section key=${label}><h3>${label}</h3>${sectors.map(s=>button(s.id,s.l,THEMES.length))}</section>`)}
  ${groups.every(([,items])=>!items.length)&&html`<p role="status">Kategori bulunamadı.</p><button onClick=${()=>setQuery("")}>Aramayı temizle</button>`}</div></div>
 </nav>`;
}
// ================= v5.12 — PANEL KİTİ: çizilmiş, özgün yönetim paneli şablonları =================
const PK_ACC=[["mor","#7c5cff","#22d3ee"],["mavi","#3b82f6","#f59e0b"],["yesil","#10b981","#8b5cf6"],["turuncu","#f97316","#06b6d4"],["pembe","#ec4899","#6366f1"],["limon","#b8d400","#7c5cff"]];
const PK_MODE={koyu:{bg:"#13131a",sf:"#1c1c26",ln:"#2a2a38",tx:"#ececf3",mu:"#8b8ba3"},acik:{bg:"#f3f4f9",sf:"#ffffff",ln:"#e5e7f0",tx:"#171723",mu:"#7a7f94"}};
// Her uygulama: ikon, menü, KPI'lar, tablo sütunları ve ekranlar (satır düzeni: "tür:sütun" · 12 sütunluk ızgara)
const PK_APPS=[
 {id:"eticaret",l:"E-ticaret",ic:"bag",nav:["Panel","Ürünler","Siparişler","Müşteriler","Yorumlar","Raporlar"],kpi:[["Toplam satış","₺184.320","+12,4%"],["Siparişler","1.248","+8,1%"],["Ziyaretçi","32.940","+21%"],["İade oranı","%1,8","−0,4"]],cols:["Sipariş","Müşteri","Tutar","Durum"],list:"En çok satanlar",chart:"Satış grafiği",
  s:[["dash","Gösterge paneli","kpi*4|line:8 donut:4|table:8 list:4"],["urunler","Ürün listesi","toolbar:12|table:12"],["izgara","Ürün ızgarası","toolbar:12|grid:12"],["siparis","Sipariş detayı","steps:12|table:8 summary:4"],["musteri","Müşteriler","toolbar:12|people:12"]]},
 {id:"finans",l:"Finans",ic:"wallet",nav:["Panel","Kartlar","İşlemler","Bütçe","Raporlar"],kpi:[["Bakiye","₺92.450","+4,2%"],["Gelir","₺38.100","+9%"],["Gider","₺21.760","−3%"]],cols:["İşlem","Kategori","Tutar","Tarih"],list:"Son transferler",chart:"Gelir ve gider",
  s:[["dash","Gösterge paneli","kpi*3 bank:3|bar:8 list:4|table:12"],["kartlar","Kartlar","bank:4 bank:4 bank:4|table:12"],["islem","İşlemler","toolbar:12|table:12"]]},
 {id:"isilan",l:"İş ilanları",ic:"briefcase",nav:["Panel","İlanlar","Adaylar","Mülakatlar","Şirketler"],kpi:[["Açık ilan","48","+6"],["Başvuru","1.932","+14%"],["Mülakat","126","+9"],["İşe alım","31","+4"]],cols:["Pozisyon","Şirket","Başvuru","Durum"],list:"Yeni adaylar",chart:"Başvurular",
  s:[["dash","Gösterge paneli","kpi*4|bar:7 donut:5|table:12"],["ilanlar","İlan listesi","toolbar:12|cards:12"],["yeni","Yeni ilan","form:8 summary:4"]]},
 {id:"icerik",l:"İçerik (CMS)",ic:"file",nav:["Panel","Yazılar","Medya","Yorumlar","Kategoriler"],kpi:[["Yazılar","342","+12"],["Okunma","128B","+18%"],["Yorum","2.410","+7%"],["Abone","9.870","+3%"]],cols:["Başlık","Yazar","Okunma","Durum"],list:"Popüler yazılar",chart:"Okunma",
  s:[["dash","Gösterge paneli","kpi*4|line:8 list:4|cards:12"],["yazilar","Yazılar","toolbar:12|table:12"],["medya","Medya","toolbar:12|grid:12"],["ekle","Yazı ekle","form:8 summary:4"]]},
 {id:"crm",l:"CRM",ic:"users",nav:["Panel","Müşteriler","Fırsatlar","Etkinlikler","Görevler"],kpi:[["Yeni müşteri","214","+11%"],["Açık fırsat","₺1,2M","+6%"],["Kazanma","%38","+2"],["Görüşme","96","+15"]],cols:["Müşteri","Şirket","Değer","Aşama"],list:"Bugünkü görüşmeler",chart:"Satış hunisi",
  s:[["dash","Gösterge paneli","kpi*4|funnel:6 line:6|table:8 cal:4"],["etkinlik","Etkinlikler","cal:12"],["detay","Müşteri detayı","profile:4 table:8"]]},
 {id:"analitik",l:"Analitik",ic:"chart",nav:["Genel bakış","Kitle","Kaynaklar","Sayfalar","Dönüşüm"],kpi:[["Ziyaret","248B","+18%"],["Tekil","96B","+11%"],["Hemen çıkma","%34","−2"],["Ort. süre","3:42","+0:21"]],cols:["Kaynak","Oturum","Dönüşüm","Değişim"],list:"Ülkelere göre",chart:"Tarayıcılar",
  s:[["dash","Gösterge paneli 1","kpi*4|map:8 bar:4|table:6 list:6"],["dash2","Gösterge paneli 2","list:4 bar:8|table:4 table:4 donut:4"]]},
 {id:"proje",l:"Proje yönetimi",ic:"kanban",nav:["Panel","Projeler","Panolar","Takvim","Ekip"],kpi:[["Aktif proje","18","+3"],["Görev","264","+22"],["Geciken","7","−2"],["Tamamlanan","%72","+6"]],cols:["Görev","Sorumlu","Bitiş","Durum"],list:"Ekip",chart:"İlerleme",
  s:[["dash","Gösterge paneli","kpi*4|kanban:12"],["ekle","Proje ekle","steps:12|form:8 summary:4"]]},
 {id:"mesaj",l:"Mesajlaşma",ic:"chat",nav:["Sohbetler","Gruplar","Aramalar","Arşiv"],kpi:[],cols:[],list:"Sohbetler",chart:"",
  s:[["sohbet","Sohbet","chatlist:4 chat:8"],["sohbet2","Sohbet ve profil","chatlist:3 chat:6 profile:3"]]},
 {id:"sosyal",l:"Sosyal ağ",ic:"heart",nav:["Akış","Keşfet","Gruplar","Etkinlikler","Profil"],kpi:[],cols:[],list:"Önerilen kişiler",chart:"",
  s:[["akis","Akış","feed:8 people:4"],["akis2","Akış ve hikâyeler","stories:12|feed:8 list:4"]]},
 {id:"kripto",l:"Kripto",ic:"trend",nav:["Panel","Cüzdan","Piyasa","Al-Sat","Geçmiş"],kpi:[["Portföy","$48.210","+5,2%"],["BTC","$96.420","+1,8%"],["ETH","$3.412","−0,6%"],["Kâr/zarar","+$2.140","+4%"]],cols:["Varlık","Fiyat","24s","Miktar"],list:"Piyasa",chart:"Portföy değeri",
  s:[["dash","Gösterge paneli","kpi*4|line:8 list:4|table:12"]]},
 {id:"eposta",l:"E-posta",ic:"mail",nav:["Gelen kutusu","Yıldızlı","Gönderilen","Taslaklar","Çöp"],kpi:[],cols:[],list:"Gelen kutusu",chart:"",
  s:[["gelen","Gelen kutusu","mails:12"],["oku","Okuma görünümü","mails:4 read:8"],["yaz","Yeni ileti","mails:4 form:8"]]},
 {id:"dosya",l:"Dosya yönetimi",ic:"folder",nav:["Dosyalarım","Paylaşılanlar","Son açılanlar","Yıldızlı","Çöp"],kpi:[["Kullanılan","68 GB","%68"],["Belge","1.204","+38"],["Görsel","3.870","+120"],["Video","214","+6"]],cols:["Ad","Boyut","Değiştirildi","Sahibi"],list:"Depolama",chart:"",
  s:[["dash","Dosyalar","kpi*4|folders:12|table:12"],["klasor","Klasör","toolbar:12|grid:12"]]},
 {id:"yardim",l:"Yardım merkezi",ic:"help",nav:["Panel","Bilgi bankası","Talepler","Kategoriler"],kpi:[["Açık talep","42","−6"],["Ort. yanıt","18 dk","−4"],["Memnuniyet","%94","+2"],["Makale","318","+9"]],cols:["Talep","Müşteri","Öncelik","Durum"],list:"Sık sorulanlar",chart:"Talepler",
  s:[["bilgi","Bilgi bankası","search:12|cats:12"],["talep","Talepler","kpi*4|table:12"]]},
 {id:"kurs",l:"Eğitim (kurs)",ic:"cap",nav:["Panel","Kurslar","Öğrenciler","Takvim","Sertifikalar"],kpi:[["Kurs","24","+2"],["Öğrenci","3.418","+12%"],["Tamamlama","%67","+5"],["Puan","4,8","+0,1"]],cols:["Öğrenci","Kurs","İlerleme","Son giriş"],list:"Yaklaşan dersler",chart:"",
  s:[["dash","Gösterge paneli","kpi*4|cards:12|table:8 cal:4"],["kurslar","Kurs listesi","toolbar:12|cards:12"]]},
 {id:"giris",l:"Giriş ekranları",ic:"lock",nav:[],kpi:[],cols:[],list:"",chart:"",
  s:[["giris","Giriş yap","auth:12"],["kayit","Kayıt ol","auth:12"],["sifre","Şifre sıfırla","auth:12"],["kilit","Kilit ekranı","auth:12"]]}
];
const panelCompanionScreens={
 finans:[["butce","Bütçe","bar:8 summary:4|table:12"]],
 isilan:[["mulakat","Mülakatlar","cal:8 people:4"]],
 crm:[["firsat","Fırsatlar","funnel:6 kanban:6|table:12"]],
 analitik:[["kaynak","Trafik kaynakları","donut:4 bar:8|table:12"],["donusum","Dönüşüm hunisi","funnel:7 line:5|table:12"]],
 proje:[["takvim","Proje takvimi","cal:8 list:4"],["ekip","Proje ekibi","toolbar:12|people:12"]],
 mesaj:[["gruplar","Gruplar","chatlist:4 people:8"],["arsiv","Arşiv","chatlist:4 read:8"]],
 sosyal:[["gruplar","Gruplar","cards:8 people:4"],["etkinlik","Etkinlikler","cal:7 list:5"]],
 kripto:[["cuzdan","Cüzdan","kpi*4|donut:5 table:7"],["piyasa","Piyasa","line:8 list:4|table:12"],["gecmis","İşlem geçmişi","toolbar:12|table:12"]],
 eposta:[["taslak","Taslaklar","mails:5 read:7"]],
 dosya:[["paylasim","Paylaşılanlar","toolbar:12|people:5 table:7"],["son","Son açılanlar","list:4 table:8"]],
 yardim:[["kategoriler","Kategoriler","cats:12|list:12"],["makale","Makale düzenleme","form:8 summary:4"]],
 kurs:[["ogrenci","Öğrenciler","toolbar:12|table:12"],["takvim","Ders takvimi","cal:8 list:4"]]
};
for(const app of PK_APPS)app.s.push(...(panelCompanionScreens[app.id]||[]));

const PK_COUNT=PK_APPS.reduce((n,a)=>n+a.s.length,0);
const PK_W={kpi:"KPI kartı",line:"çizgi grafik",bar:"sütun grafik",donut:"halka grafik",table:"tablo",list:"liste",toolbar:"arama ve filtre çubuğu",grid:"ızgara",steps:"adım göstergesi",summary:"özet kartı",people:"kişi kartları",bank:"banka kartı",cards:"içerik kartları",form:"form",funnel:"satış hunisi",cal:"takvim",map:"dünya haritası",profile:"profil kartı",kanban:"kanban panosu",chatlist:"sohbet listesi",chat:"mesaj akışı",feed:"gönderi akışı",stories:"hikâye şeridi",mails:"e-posta listesi",read:"ileti okuma alanı",folders:"klasör kartları",search:"büyük arama alanı",cats:"kategori kartları",auth:"ortalanmış giriş kartı"};
function pkRows(spec){return spec.split("|").map(r=>r.trim().split(/\s+/).flatMap(c=>{const m=/^(\w+)\*(\d+)$/.exec(c);if(m)return Array.from({length:+m[2]},()=>[m[1],12/+m[2]]);const [t,n]=c.split(":");return [[t,+n||12]]}))}
function pkDesign(app,sc,mode,acc){const M=PK_MODE[mode],A=PK_ACC.find(a=>a[0]===acc)||PK_ACC[0];
 const rows=pkRows(sc[2]).map((r,i)=>(i+1)+". sıra: "+r.map(([t,n])=>PK_W[t]+(t==="kpi"&&app.kpi.length?" ("+app.kpi.map(k=>k[0]).join(", ")+")":t==="table"&&app.cols.length?" ("+app.cols.join(", ")+")":"")+" ["+n+"/12]").join(" + ")).join("; ");
 return {id:["pk",app.id,sc[0],mode,acc].join("-"),dash:true,app:app.id,screen:sc[0],mode,acc,name:app.l+" · "+sc[1],tag:(mode==="koyu"?"Koyu":"Açık")+" panel",font:"Poppins",r:14,
  p:{bg:M.bg,sf:M.sf,pr:A[1],ac:A[2],tx:M.tx},
  style:"Masaüstü yönetim paneli (dashboard). "+(mode==="koyu"?"Koyu":"Açık")+" tema, ince kenarlıklı yüzeyler, yumuşak gölgeler, Poppins; grafikler SVG ile çizilsin, ikonlar çizgi stilinde.",
  blueprint:"Uygulama: "+app.l+" paneli, ekran: "+sc[1]+". Solda daraltılabilir kenar çubuğu (logo, menü: "+(app.nav.join(", ")||"yok")+"), üstte arama, bildirim ve profil çubuğu"+(app.id==="giris"?" yerine ortada tek kart":"")+". Ekran düzeni (12 sütun): "+rows+". Üst çubukta tek tıkla açık/koyu tema geçiş düğmesi olsun. Tüm metinler ve örnek veriler Türkçe; sayılar ₺ ve Türkçe biçimde. Mobilde kenar çubuğu alta menüye dönsün, kartlar tek sütuna insin."}}
function lookupPanel(id){const m=/^pk-([a-z]+)-([a-z0-9]+)-(koyu|acik)-([a-z]+)$/.exec(id||"");if(!m)return;const app=PK_APPS.find(a=>a.id===m[1]);const sc=app&&app.s.find(x=>x[0]===m[2]);if(!sc||!PK_ACC.some(a=>a[0]===m[4]))return;return pkDesign(app,sc,m[3],m[4])}
// Mini grafik ve bileşen çizimleri
const pkSeries=(n,seed)=>Array.from({length:n},(_,i)=>30+Math.round(28*Math.sin(i*.9+seed)+18*Math.cos(i*.45+seed*2)+i*2));
function PkLine({seed=1,area=true}){const d=pkSeries(12,seed),mx=Math.max(...d),pts=d.map((v,i)=>[i*(300/11),100-v/mx*86]);const path="M"+pts.map(p=>p.map(x=>x.toFixed(1)).join(" ")).join(" L");
 const d2=pkSeries(12,seed+2).map((v,i)=>[i*(300/11),100-v/mx*70]);
 return html`<svg viewBox="0 0 300 100" preserveAspectRatio="none" class="pk-svg">${[25,50,75].map(y=>html`<line key=${y} x1="0" x2="300" y1=${y} y2=${y} stroke="var(--ln)" stroke-width="1"/>`)}${area&&html`<path d=${path+" L300 100 L0 100Z"} fill="var(--pr)" opacity=".14"/>`}<path d=${"M"+d2.map(p=>p.map(x=>x.toFixed(1)).join(" ")).join(" L")} fill="none" stroke="var(--ac)" stroke-width="2" stroke-dasharray="4 4"/><path d=${path} fill="none" stroke="var(--pr)" stroke-width="2.6" stroke-linejoin="round"/></svg>`}
function PkBars({seed=2,n=12}){const d=pkSeries(n,seed),mx=Math.max(...d);return html`<div class="pk-bars">${d.map((v,i)=>html`<i key=${i} style=${{height:Math.round(v/mx*100)+"%",background:i%3===1?"var(--ac)":"var(--pr)",opacity:i%3===2?.45:1}}></i>`)}</div>`}
function PkDonut({v=68}){const c=2*Math.PI*36;return html`<svg viewBox="0 0 100 100" class="pk-donut"><circle cx="50" cy="50" r="36" fill="none" stroke="var(--ln)" stroke-width="12"/><circle cx="50" cy="50" r="36" fill="none" stroke="var(--pr)" stroke-width="12" stroke-dasharray=${c*v/100+" "+c} transform="rotate(-90 50 50)" stroke-linecap="round"/><circle cx="50" cy="50" r="36" fill="none" stroke="var(--ac)" stroke-width="12" stroke-dasharray=${c*.18+" "+c} stroke-dashoffset=${-c*v/100-4} transform="rotate(-90 50 50)" stroke-linecap="round"/><text x="50" y="49" text-anchor="middle" font-size="15" font-weight="700" fill="var(--tx)">${v}%</text><text x="50" y="63" text-anchor="middle" font-size="8" fill="var(--mu)">toplam</text></svg>`}
const pkL=(w,o)=>html`<span class="pk-l" style=${{width:w,...(o||{})}}></span>`;
const pkAv=(i,s=22)=>html`<span class="pk-av" style=${{width:s,height:s,background:["var(--pr)","var(--ac)","#f59e0b","#ef4444","#10b981"][i%5]}}></span>`;
function PkWidget({t,app,i}){const k=app.kpi[i%Math.max(1,app.kpi.length)]||["Değer","—",""];const head=(x,sub)=>html`<div class="pk-wh"><b>${x}</b>${sub!==false&&html`<span>${sub||"Bu ay ⌄"}</span>`}</div>`;
 switch(t){
  case "kpi":return html`<div class="pk-w pk-kpi"><span class="pk-ki" style=${{background:i%2?"var(--ac)":"var(--pr)"}}><${Icon} n=${app.ic} s=${14}/></span><div><small>${k[0]}</small><b>${k[1]}</b></div><em class=${String(k[2]).startsWith("−")?"dn":""}>${k[2]}</em></div>`;
  case "line":return html`<div class="pk-w">${head(app.chart||"Grafik")}<${PkLine} seed=${i+1}/><div class="pk-ax">${["Oca","Şub","Mar","Nis","May","Haz"].map(m=>html`<span key=${m}>${m}</span>`)}</div></div>`;
  case "bar":return html`<div class="pk-w">${head(app.chart||"Dağılım")}<${PkBars} seed=${i+2}/></div>`;
  case "donut":return html`<div class="pk-w pk-center">${head("Dağılım")}<${PkDonut} v=${62+i*3}/><div class="pk-leg"><span><i style=${{background:"var(--pr)"}}></i>Online</span><span><i style=${{background:"var(--ac)"}}></i>Mağaza</span></div></div>`;
  case "funnel":return html`<div class="pk-w">${head(app.chart)}<div class="pk-funnel">${[100,78,54,31].map((w,j)=>html`<i key=${j} style=${{width:w+"%",opacity:1-j*.18}}></i>`)}</div></div>`;
  case "map":return html`<div class="pk-w">${head("Ziyaretçi haritası")}<svg viewBox="0 0 300 120" class="pk-svg">${Array.from({length:180},(_,j)=>{const x=(j*37)%300,y=(j*53)%120;const land=Math.sin(x/38)+Math.cos(y/22)+Math.sin((x+y)/60)>.6;return land?html`<circle key=${j} cx=${x} cy=${y} r="2.2" fill=${j%11===0?"var(--pr)":j%17===0?"var(--ac)":"var(--ln)"}/>`:null})}</svg></div>`;
  case "table":return html`<div class="pk-w">${head(app.cols.length?app.cols[0]==="Sipariş"?"Son siparişler":app.l+" kayıtları":"Kayıtlar")}<div class="pk-tb"><div class="pk-tr th">${(app.cols.length?app.cols:["Ad","Tür","Değer","Durum"]).map(c=>html`<span key=${c}>${c}</span>`)}</div>${[0,1,2,3,4].map(r=>html`<div class="pk-tr" key=${r}><span>${pkAv(r,16)}${pkL(56+r*7%30)}</span><span>${pkL(48)}</span><span><b>${["₺1.240","₺860","₺3.420","₺520","₺2.180"][r]}</b></span><span><em class=${"pk-st s"+(r%3)}>${["Tamamlandı","Bekliyor","İptal"][r%3]}</em></span></div>`)}</div></div>`;
  case "list":case "people":return html`<div class=${"pk-w"+(t==="people"?" pk-people":"")}>${head(app.list||"Liste",false)}${(t==="people"?[0,1,2,3,4,5,6,7]:[0,1,2,3,4]).map(r=>html`<div class="pk-li" key=${r}>${pkAv(r,t==="people"?30:24)}<div>${pkL(70+(r*13)%40)}${pkL(44,{opacity:.5})}</div><b>${t==="people"?"":["₺4.2B","₺3.1B","₺2.8B","₺1.9B","₺1.2B"][r]}</b></div>`)}</div>`;
  case "toolbar":return html`<div class="pk-w pk-tool"><span class="pk-search"><${Icon} n="search" s=${12}/> Ara…</span>${["Tümü","Aktif","Taslak"].map((x,j)=>html`<span key=${x} class=${"pk-chip"+(j===0?" on":"")}>${x}</span>`)}<span style=${{flex:1}}></span><span class="pk-btn">+ Yeni ekle</span></div>`;
  case "grid":case "cards":case "folders":return html`<div class=${"pk-w pk-gridw "+t}>${(t==="folders"?[0,1,2,3,4,5]:[0,1,2,3,4,5,6,7]).map(r=>html`<div class="pk-tile" key=${r}><span class="pk-thumb" style=${{background:t==="folders"?"transparent":"linear-gradient(135deg,"+(r%2?"var(--pr)":"var(--ac)")+",transparent 120%)"}}>${t==="folders"?html`<${Icon} n="folder" s=${26}/>`:html`<${Icon} n=${app.ic} s=${18}/>`}</span>${pkL("70%")}${pkL("45%",{opacity:.5})}</div>`)}</div>`;
  case "steps":return html`<div class="pk-w pk-steps">${["Bilgiler","Detaylar","Ekip","Onay"].map((x,j)=>html`<span key=${x} class=${j<2?"on":""}><i>${j<1?"✓":j+1}</i>${x}</span>`)}</div>`;
  case "summary":return html`<div class="pk-w">${head("Özet",false)}${[0,1,2,3].map(r=>html`<div class="pk-sum" key=${r}>${pkL(70)}<b>${["₺2.480","₺120","₺0","₺2.600"][r]}</b></div>`)}<span class="pk-btn wide">Kaydet</span></div>`;
  case "bank":return html`<div class="pk-w pk-bank" style=${{background:"linear-gradient(135deg,var(--pr),var(--ac))"}}><small>Gitmapp Kart</small><b>•••• 48${i}2</b><div><span>N. CAN</span><span>09/29</span></div></div>`;
  case "form":return html`<div class="pk-w">${head("Bilgiler",false)}${[0,1,2,3].map(r=>html`<div class="pk-fld" key=${r}><small>${["Başlık","Kategori","Açıklama","Etiketler"][r]}</small><span class=${r===2?"tall":""}></span></div>`)}</div>`;
  case "cal":return html`<div class="pk-w">${head("Kasım 2026")}<div class="pk-cal">${Array.from({length:35},(_,j)=>html`<span key=${j} class=${j===17?"on":j%9===3?"ev":""}>${j<2?"":j-1}</span>`)}</div></div>`;
  case "profile":return html`<div class="pk-w pk-center pk-prof">${pkAv(1,56)}${pkL(90)}${pkL(60,{opacity:.5})}<div class="pk-pst">${["Sipariş","Puan","Yıl"].map((x,j)=>html`<span key=${x}><b>${[48,"4,9",3][j]}</b><small>${x}</small></span>`)}</div><span class="pk-btn wide">Mesaj gönder</span></div>`;
  case "kanban":return html`<div class="pk-w pk-kan">${["Yapılacak","Sürüyor","İncelemede","Tamamlandı"].map((c,j)=>html`<div key=${c}><b>${c} <small>${[6,4,3,9][j]}</small></b>${[0,1,2].slice(0,3-j%2).map(r=>html`<div class="pk-kc" key=${r}><em class=${"pk-st s"+((r+j)%3)}>${["Tasarım","Kod","Test"][(r+j)%3]}</em>${pkL("80%")}${pkL("50%",{opacity:.5})}<div>${pkAv(r)}${pkAv(r+1)}</div></div>`)}</div>`)}</div>`;
  case "chatlist":case "mails":return html`<div class="pk-w">${t==="mails"?html`<span class="pk-btn wide">✎ Yeni ileti</span>`:html`<span class="pk-search"><${Icon} n="search" s=${12}/> Sohbet ara</span>`}${[0,1,2,3,4,5].map(r=>html`<div class=${"pk-li"+(r===1?" on":"")} key=${r}>${pkAv(r,28)}<div>${pkL(80+(r*11)%40)}${pkL(120,{opacity:.45})}</div><small>${["09:24","Dün","Pzt","12 Kas","10 Kas","8 Kas"][r]}</small></div>`)}</div>`;
  case "chat":return html`<div class="pk-w pk-chat">${head("Elif Kaya · çevrimiçi",false)}${[0,1,2,3].map(r=>html`<div class=${"pk-bub"+(r%2?" me":"")} key=${r}>${pkL(120+(r*37)%90,{background:"currentColor",opacity:.35})}</div>`)}<div class="pk-send"><span>Mesaj yaz…</span><i></i></div></div>`;
  case "read":return html`<div class="pk-w">${head("Haftalık rapor hazır",false)}<div class="pk-li">${pkAv(2,30)}<div>${pkL(90)}${pkL(60,{opacity:.5})}</div></div>${[0,1,2,3,4,5,6].map(r=>pkL((92-(r*7)%30)+"%",{display:"block",margin:"8px 0"}))}<span class="pk-btn">Yanıtla</span></div>`;
  case "feed":return html`<div class="pk-w pk-feed">${[0,1].map(r=>html`<div key=${r} class="pk-post"><div class="pk-li">${pkAv(r+2,30)}<div>${pkL(90)}${pkL(50,{opacity:.5})}</div></div>${pkL("90%",{display:"block",margin:"6px 0"})}<span class="pk-thumb pk-lg" style=${{background:"linear-gradient(135deg,var(--pr),var(--ac))"}}></span><div class="pk-acts"><span>♡ 248</span><span>💬 32</span><span>↗ 12</span></div></div>`)}</div>`;
  case "stories":return html`<div class="pk-w pk-stories">${[0,1,2,3,4,5,6,7].map(r=>html`<span key=${r}>${pkAv(r,44)}${pkL(40)}</span>`)}</div>`;
  case "search":return html`<div class="pk-w pk-hero"><b>Size nasıl yardımcı olabiliriz?</b><span class="pk-search pk-lg"><${Icon} n="search" s=${14}/> Bir soru yazın…</span></div>`;
  case "cats":return html`<div class="pk-w pk-gridw grid">${["Başlarken","Hesap","Ödemeler","Güvenlik","Entegrasyon","Sorun giderme"].map((x,r)=>html`<div class="pk-tile" key=${x}><span class="pk-ki" style=${{background:r%2?"var(--ac)":"var(--pr)"}}><${Icon} n=${["rocket","user","card","shield","plug","wrench"][r]} s=${14}/></span><b>${x}</b>${pkL("80%",{opacity:.5})}</div>`)}</div>`;
  case "auth":return null;
  default:return html`<div class="pk-w"></div>`}}
// Tam ekran panel çizimi (1280×800 mantıksal boyut, karta ölçeklenir)
function DashMock({d,w=300}){const app=PK_APPS.find(a=>a.id===d.app),sc=app.s.find(x=>x[0]===d.screen),M=PK_MODE[d.mode],A=PK_ACC.find(a=>a[0]===d.acc)||PK_ACC[0];
 const vars={"--bg":M.bg,"--sf":M.sf,"--ln":M.ln,"--tx":M.tx,"--mu":M.mu,"--pr":A[1],"--ac":A[2]};const sc2=w/1280;
 const inner=app.id==="giris"?html`<div class="pk-auth"><div class="pk-ab" style=${{background:"linear-gradient(150deg,var(--pr),var(--ac))"}}><${BrandMark} s=${40}/><b>${sc[1]==="Kilit ekranı"?"Tekrar hoş geldin":"Panelinize hoş geldiniz"}</b><span>Tüm işletmen tek ekranda.</span></div><div class="pk-af">${sc[0]==="kilit"?html`${pkAv(1,72)}<b>Nahit Can</b>`:html`<b>${sc[1]}</b><small>${sc[0]==="sifre"?"E-postana sıfırlama bağlantısı gönderelim.":"Devam etmek için bilgilerini gir."}</small>`}${(sc[0]==="kayit"?["Ad soyad","E-posta","Şifre"]:sc[0]==="sifre"?["E-posta"]:sc[0]==="kilit"?["Şifre"]:["E-posta","Şifre"]).map(x=>html`<div class="pk-fld" key=${x}><small>${x}</small><span></span></div>`)}<span class="pk-btn wide">${sc[0]==="kayit"?"Hesap oluştur":sc[0]==="sifre"?"Bağlantı gönder":sc[0]==="kilit"?"Kilidi aç":"Giriş yap"}</span>${sc[0]==="giris"&&html`<span class="pk-btn ghost wide">Google ile devam et</span>`}</div></div>`
 :html`<aside class="pk-side"><div class="pk-logo"><${BrandMark} s=${26}/><b>Panel</b></div>${app.nav.map((n,j)=>html`<span key=${n} class=${j===0?"on":""}><i></i>${n}</span>`)}<div class="pk-up"><b>Pro'ya geç</b><small>Tüm raporlar</small></div></aside>
  <div class="pk-main"><div class="pk-top"><div><b>Merhaba Nahit 👋</b><small>${app.l} · ${sc[1]}</small></div><span class="pk-search"><${Icon} n="search" s=${12}/> Ara…</span><span class="pk-mode">${d.mode==="koyu"?"☾":"☀"}</span><span class="pk-bell"><${Icon} n="bell" s=${14}/></span>${pkAv(0,30)}</div>
   ${pkRows(sc[2]).map((r,ri)=>html`<div class=${"pk-row"+(r.every(([t])=>t==="kpi"||t==="toolbar"||t==="steps"||t==="bank")?" short":"")} key=${ri}>${r.map(([t,n],j)=>html`<div key=${j} style=${{gridColumn:"span "+n}}><${PkWidget} t=${t} app=${app} i=${j+ri}/></div>`)}</div>`)}</div>`;
 return html`<div class="pk-frame" style=${{width:w,height:w*.625}}><div class=${"pk-scr "+d.mode} style=${{...vars,transform:"scale("+sc2+")"}}>${inner}</div></div>`}
function PanelPreview({d,close,onPick,onStart}){
 const app=PK_APPS.find(a=>a.id===d.app);
 const screens=[app.s.find(x=>x[0]===d.screen),...app.s.filter(x=>x[0]!==d.screen)].slice(0,4);
 const [active,setActive]=useState(0),[mode,setMode]=useState(d.mode==="koyu"?"dark":"light");
 const theme=i=>pkDesign(app,screens[i],mode==="dark"?"koyu":"acik",d.acc);
 const stage=useRef(null);
 const [width,setWidth]=useState(464);
 useEffect(()=>{
  const observer=new ResizeObserver(([entry])=>setWidth(Math.min(630,Math.floor(entry.contentRect.width))));
  observer.observe(stage.current);
  return()=>observer.disconnect();
 },[]);
 const features=screens.map(s=>s[1]);
 return html`<${UiDialog} label=${d.name+" önizlemesi"} width="1050px" close=${close}>
  <div class="cx-detail-dialog"><header class="cx-detail-head"><div><span>Yönetim paneli</span><h2>${app.l}</h2></div>
  <${CatalogMode} mode=${mode} setMode=${setMode}/><button class="gm-control gm-icon-control" data-control-variant="plain" onClick=${close} aria-label="Önizlemeyi kapat"><${Icon} n="x" s=${18}/></button></header>
  <div class="cx-detail-body"><div class="cx-panel-preview" ref=${stage}><div key=${active+mode}><${DashMock} d=${theme(active)} w=${width}/></div></div>
  <aside><${CatalogGuide} audience=${app.id==="giris"?"Oturum açma akışı olan web uygulamaları":app.l+" iş akışlarını web üzerinden yöneten ekipler"}
   features=${features} setup="Ekranları inceleyin. Ardından paneli seçip Stüdyo’da ekibinize, verilerinize ve yetki rollerinize göre düzenleyin."/>
   <button class="cx-apply" onClick=${()=>onPick(theme(active).id)}>Tasarımı kullan <${Icon} n="arrowRight" s=${17}/></button>
   <button class="btn g s" onClick=${()=>onStart(theme(active))}>Bununla başlat</button></aside></div>
  <${CatalogStory} items=${features} active=${active} setActive=${setActive} render=${i=>html`<${DashMock} d=${theme(i)} w=${105}/>`}/>
  </div></${UiDialog}>`;
}

// Panel kiti tarayıcısı (Tasarım stüdyosu içinde "Paneller" sekmesi)
function PanelKit({sel,onPick,onStart}){
 const [app,setApp]=useState("hepsi");const [mode,setMode]=useState("koyu");const [acc,setAcc]=useState("mor");const [view,setView]=useState(null);const [q,setQ]=useState("");
 const apps=PK_APPS.filter(a=>a.l.toLocaleLowerCase("tr").includes(q.toLocaleLowerCase("tr")));
 const list=(app==="hepsi"?PK_APPS:PK_APPS.filter(a=>a.id===app)).flatMap(a=>a.s.map(sc=>pkDesign(a,sc,mode,acc)));
 return html`<div class="pk-kit">
  <div class="pk-bar"><div class="pk-ms" role="radiogroup" aria-label="Tema"><button class=${mode==="koyu"?"on":""} onClick=${()=>setMode("koyu")} aria-label="Koyu">☾</button><button class=${mode==="acik"?"on":""} onClick=${()=>setMode("acik")} aria-label="Açık">☀</button></div>
   <div class="pk-accs" role="radiogroup" aria-label="Vurgu rengi">${PK_ACC.map(([id,c])=>html`<button key=${id} class=${acc===id?"on":""} style=${{background:c}} onClick=${()=>setAcc(id)} aria-label=${id}></button>`)}</div>
   <span class="pk-note">${PK_APPS.length} uygulama · ${PK_COUNT} ekran · ${PK_COUNT*PK_ACC.length*2} çeşit</span></div>
  <div class="dg-b">
   <nav class="gallery-nav pk-nav" aria-label="Panel türleri"><div class="gallery-desktop"><label>Panel türü<input type="search" placeholder="Tür ara" value=${q} onInput=${e=>setQ(e.target.value)}/></label>
    <button type="button" class=${"dg-sec"+(app==="hepsi"?" on":"")} onClick=${()=>setApp("hepsi")}><span>Tüm paneller</span><small>${PK_COUNT}</small></button>
    ${apps.map(a=>html`<button key=${a.id} type="button" class=${"dg-sec"+(app===a.id?" on":"")} onClick=${()=>setApp(a.id)}><span><${Icon} n=${a.ic} s=${14}/> ${a.l}</span><small>${a.s.length}</small></button>`)}</div>
    <div class="direct-tools gallery-icon-tools" role="group" aria-label="Panel türü">
     <${ToolButton} icon="grid" label="Tüm paneller" pressed=${app==="hepsi"} action=${()=>setApp("hepsi")}/>
     ${PK_APPS.map(a=>html`<${ToolButton} key=${a.id} icon=${a.ic} label=${a.l} caption=${true} pressed=${app===a.id} action=${()=>setApp(a.id)}/>`)}
    </div></nav>
   <div class="pk-grid">${list.map((d,i)=>html`<div key=${d.id} class=${"pk-card"+(sel===d.id?" on":"")} style=${{animationDelay:Math.min(i,8)*40+"ms"}}>
     <button class="pk-stage" onClick=${()=>setView(d)} aria-label=${d.name+" · 4 ekranı incele"}><${DashMock} d=${d} w=${300}/></button>
     <div class="dg-meta"><b>${d.name}</b>${sel===d.id&&html`<span class="dg-check"><${Icon} n="check" s=${12} w=${2.6}/></span>`}</div>
     <div class="pk-cb"><button class="btn g s" onClick=${()=>onPick(d.id)}>Tasarımı kullan</button><button class="btn s" onClick=${()=>onStart(d)}>Bununla başlat</button></div></div>`)}</div></div>
  ${view&&html`<${PanelPreview} d=${view} close=${()=>setView(null)} onPick=${onPick} onStart=${onStart}/>`}
 </div>`;
}
function catalogProfile(t,sector){
 const baseId=String(t.id||"").replace(/-koyu$/,"");
 const representative=DSECTORS.find(x=>x.id!=="oyun"&&x.th.includes(baseId))?.id||"teknoloji";
 const board=t.sector?t:lookupDesign((sector||representative)+"-0-0-"+baseId);
 const id=board?.sector||"is";
 const [ink,audience,setup,topics]=catalogTopics[id];
 const subject=board?.screenIndex||0;
 const [title,example]=topics[subject];
 const related=topics.filter((_,i)=>i!==subject);
 const photo=id==="bahce"&&subject<3?"bahce-bitki":id;
 const photos=subject%2?[photo+"-2",photo]:[photo,photo+"-2"];
 const screens=[
  {label:title,example,photo:photos[0],layout:"lead"},
  {label:related[0][0],example:related[0][1],photo:photos[1],layout:"list"},
  {label:related[1][0],example:related[1][1],photo:photos[0],layout:"detail"},
  {label:related[2][0],example:related[2][1],photo:photos[1],layout:"plan"}
 ];
 return {id,ink,audience,setup,title,example,screens,related,label:sectorById(id).l};
}
function catalogPalette(t,profile,mode){
 const dark=mode==="dark";
 const source=t.p;
 return {bg:dark?(lum(source.bg)<.09?source.bg:"#111817"):(lum(source.bg)>.66?source.bg:"#f5f1e9"),
  sf:dark?(lum(source.sf)<.16?source.sf:"#1c2522"):"#fffdf8",
  tx:dark?"#faf7ed":"#19211d",pr:dark?"#e6eecd":profile.ink,ac:source.ac};
}
const catalogPhoto=key=>"catalog/"+key+".webp";
// Gallery presentation is an editable viewing preference; saving is explicit.
const normalizeGalleryPresentation=value=>({frame:value?.frame==="line"?"line":"none",finish:value?.finish==="flat"?"flat":"gloss",icons:["soft","outline"].includes(value?.icons)?value.icons:"plain"});
let galleryPresentation=normalizeGalleryPresentation(LS.get("galleryPresentation",null));
function applyGalleryPresentation(value){
 galleryPresentation=normalizeGalleryPresentation(value);
 Object.assign(document.documentElement.dataset,{galleryFrame:galleryPresentation.frame,galleryFinish:galleryPresentation.finish,iconSurface:galleryPresentation.icons});
 dispatchEvent(new Event("gm:gallery-presentation"));
}
applyGalleryPresentation(galleryPresentation);
function GalleryPresentationControls({collapsed=false}){
 const [current,setCurrent]=useState(galleryPresentation),[status,setStatus]=useState("");
 useEffect(()=>{const sync=()=>{setCurrent({...galleryPresentation});setStatus("")};addEventListener("gm:gallery-presentation",sync);return()=>removeEventListener("gm:gallery-presentation",sync)},[]);
 const update=(name,value)=>applyGalleryPresentation({...galleryPresentation,[name]:value});
 const controls=html`<div class="gallery-presentation" role="group" aria-label="Galeri görünümü">
  <label>Çerçeve<select aria-label="Görsel çerçevesi" value=${current.frame} onChange=${e=>update("frame",e.target.value)}><option value="none">Çerçevesiz</option><option value="line">İnce çizgi</option></select></label>
  <label>Yüzey<select aria-label="Görsel yüzeyi" value=${current.finish} onChange=${e=>update("finish",e.target.value)}><option value="gloss">Parlak</option><option value="flat">Düz</option></select></label>
  <label>İkon zemini<select aria-label="İkon zemini" value=${current.icons} onChange=${e=>update("icons",e.target.value)}><option value="plain">Yalın</option><option value="soft">Yumuşak</option><option value="outline">Çizgili</option></select></label>
  <button type="button" class="gm-control" data-control-variant="plain" onClick=${()=>setStatus(LS.set("galleryPresentation",galleryPresentation)?"Görünüm bu cihazda kaydedildi.":"Görünüm bu oturumda değişti; cihazda kaydedilemedi.")}>Görünümü kaydet</button>
  <span role="status">${status}</span>
 </div>`;
 return collapsed?html`<details class="gallery-appearance"><summary><${Icon} n="sliders" s=${16}/> Görünüm</summary>${controls}</details>`:controls;
}
function CatalogPhoto({photo,...props}){
 return html`<img src=${catalogPhoto(photo)} loading="lazy" decoding="async" alt="" ...${props}/>`;
}
const catalogHeading=t=>/-(lux|doga)(-koyu)?$|^(lux|doga)$/.test(t.id)?"Georgia,serif":"inherit";
function CatalogScreen({t,profile,screen=0,kind="app",mode="light"}){
 const p=catalogPalette(t,profile,mode),s=profile.screens[screen];
 const values=profile.related.slice(0,3);
 const vars={"--cx-heading":catalogHeading(t),"--cx-bg":p.bg,"--cx-sf":p.sf,"--cx-tx":p.tx,"--cx-pr":p.pr,"--cx-ac":p.ac,"--cx-radius":Math.max(3,t.r/2)+"px",fontFamily:"'"+t.font+"',system-ui,sans-serif"};
 const shot=html`<${CatalogPhoto} photo=${s.photo}/>`;
 const rows=html`<div class="cx-rows">${values.map(([label,example],i)=>html`<div key=${label}><${CatalogPhoto} photo=${profile.screens[i].photo}/><span><b>${example}</b><small>${label}</small></span><span aria-hidden="true">›</span></div>`)}</div>`;
 const detail=html`<div class="cx-detail"><b>${s.example}</b><small>${profile.label}</small></div>`;
 const plan=html`<div class="cx-plan">${profile.screens.slice(0,3).map((x,i)=>html`<div key=${x.label}><i aria-hidden="true">${["01","02","03"][i]}</i><span><b>${x.example}</b><small>${x.label}</small></span></div>`)}</div>`;
 const lead=html`<div class="cx-hero">${shot}<div><small>${profile.label}</small><b>${s.example}</b></div></div>`;
 const body=s.layout==="list"?html`${rows}<div class="cx-band">${shot}</div>`
  :s.layout==="detail"?html`<div class="cx-detailpic">${shot}</div>${detail}<div class="cx-miniline"><span>${profile.title}</span><b>${profile.example}</b></div>`
  :s.layout==="plan"?html`<div class="cx-band">${shot}</div>${plan}`
  :kind==="game"?html`${lead}<div class="cx-miniline"><span>Keşif görevi</span><b>Başlat ↗</b></div>${plan}`
  :t.layout===1?html`${rows}${lead}`
  :t.layout===2?html`<div class="cx-pair">${shot}<${CatalogPhoto} photo=${profile.screens[1].photo}/></div>${detail}${rows}`
  :t.layout===3?html`${lead}${plan}`
  :t.layout===4?html`${lead}<div class="cx-highlights">${values.slice(0,2).map(([label])=>html`<b key=${label}>${label}</b>`)}</div>${detail}`
  :html`${lead}<div class="cx-miniline"><b>${values[0][1]}</b><span>${values[0][0]} ›</span></div>`;
 return html`<div class=${"cx-screen cx-"+kind} data-preview-mode=${mode} style=${vars}>
  <div class="cx-top"><span><i></i>${profile.label}</span><b aria-hidden="true">···</b></div>
  <div class="cx-content"><strong class="cx-title">${s.label}</strong>${body}</div>
  <div class="cx-bottom" aria-hidden="true">${["home","grid",sectorById(profile.id).ic,"bookmark"].map((icon,i)=>html`<span key=${i} class=${i===screen?"on":""}><${Icon} n=${icon} s=${11}/></span>`)}</div>
 </div>`;
}
function CatalogMode({mode,setMode,labels=["Açık","Koyu"]}){
 return html`<div class="cx-mode" role="group" aria-label="Görünüm modu">${[["light","sun",labels[0]],["dark","moon",labels[1]]].map(([value,icon,label])=>html`
  <button key=${value} type="button" aria-pressed=${mode===value} onClick=${()=>setMode(value)}><${Icon} n=${icon} s=${15}/>${label}</button>`)}</div>`;
}
function CatalogGuide({audience,setup,features}){
 return html`<dl class="cx-guide"><div><dt>Özellikler</dt><dd>${features.join(" · ")}</dd></div>
  <div><dt>Nerede kullanılır?</dt><dd>${audience}</dd></div><div><dt>Nasıl başlanır?</dt><dd>${setup}</dd></div></dl>`;
}
function CatalogStory({items,active,setActive,render}){
 return html`<div class="cx-story" role="group" aria-label="Dört ekran önizlemesi">${items.map((label,i)=>html`
  <button key=${label} type="button" aria-pressed=${i===active} onClick=${()=>setActive(i)}><span class="cx-story-image">${render(i)}</span><span>${label}</span></button>`)}</div>`;
}
function CatalogDesignDetail({t,kind,sector,mode,setMode,close,apply}){
 const [active,setActive]=useState(0);
 const profile=catalogProfile(t,sector);
 const render=i=>html`<${CatalogScreen} t=${t} profile=${profile} screen=${i} kind=${kind} mode=${mode}/>`;
 return html`<${UiDialog} label=${t.name+" önizlemesi"} width="1000px" close=${close}>
  <div class="cx-detail-dialog">
   <header class="cx-detail-head"><div><span>${profile.label}</span><h2>${t.name}</h2></div><${CatalogMode} mode=${mode} setMode=${setMode}/>
   <button type="button" class="gm-control gm-icon-control" data-control-variant="plain" onClick=${close} aria-label="Önizlemeyi kapat"><${Icon} n="x" s=${18}/></button></header>
   <div class="cx-detail-body">
    <div class=${"cx-spotlight cx-"+kind}><${CatalogPhoto} photo=${profile.screens[active].photo}/><div key=${active+mode} class="cx-scene">${render(active)}</div></div>
    <aside><${CatalogGuide} audience=${profile.audience} setup=${profile.setup+". Ardından tasarımı seçip Stüdyo’da proje fikrinizi yazın."}
      features=${profile.screens.map(s=>s.label)}/><button class="cx-apply" onClick=${apply}>Tasarımı kullan <${Icon} n="arrowRight" s=${17}/></button></aside>
   </div>
   <${CatalogStory} items=${profile.screens.map(s=>s.label)} active=${active} setActive=${setActive} render=${render}/>
  </div>
 </${UiDialog}>`;
}
function ScreenMock({t,kind,w}){
 const profile=catalogProfile(t,t.sector);
 return html`<div class="cx-mini" style=${{width:kind==="app"?w:w*1.55}}><${CatalogScreen} t=${t} profile=${profile} kind=${kind} mode=${t.previewMode||"light"}/></div>`;
}

const curatedShot=(t,mode,index)=>"catalog/curated/"+t.id+"-"+mode+"-"+index+".webp";
function CuratedPreview({t,close}){
 const [active,setActive]=useState(0),[mode,setMode]=useState("light");
 const [label,url]=t.screens[active];
 const render=i=>html`<img src=${curatedShot(t,mode,i)} alt=${t.name+" · "+t.screens[i][0]} decoding="async"/>`;
 return html`<${UiDialog} label=${t.name+" önizlemesi"} width="1050px" close=${close}>
  <div class="cx-detail-dialog">
   <header class="cx-detail-head"><div><span>${t.kind} · ${t.author} · ${t.license}</span><h2>${t.name}</h2></div>
   <${CatalogMode} mode=${mode} setMode=${setMode} labels=${t.modes}/><button class="gm-control gm-icon-control" data-control-variant="plain" onClick=${close} aria-label="Önizlemeyi kapat"><${Icon} n="x" s=${18}/></button></header>
   <div class="cx-detail-body">
    <div class=${"cx-template-spot cx-curated-spot cx-"+t.id}><${CatalogPhoto} photo=${t.photo}/><div class="cx-template-shot" key=${mode+active}>${render(active)}</div></div>
    <aside><${CatalogGuide} audience=${t.audience} setup=${t.setup} features=${t.features}/>
     <a class="cx-apply" href=${url||t.demo} target="_blank" rel="noopener noreferrer">${url?label+" demosu":"Canlı demoyu aç"} <${Icon} n="external" s=${16}/></a>
     <div class="cx-source-links"><a href=${t.source} target="_blank" rel="noopener noreferrer">Kaynak kodu</a>
     <a href=${"catalog/curated/"+t.licenseFile} target="_blank" rel="noopener">${t.license} lisansı</a></div>
    </aside>
   </div>
   <${CatalogStory} items=${t.screens.map(([name])=>name)} active=${active} setActive=${setActive} render=${render}/>
  </div>
 </${UiDialog}>`;
}
function CuratedCatalog(){
 const [item,setItem]=useState(null);
 return html`<section class="cx-results cx-curated">
  <div class="cx-gallery-title"><div><h3>Ücretsiz temalar</h3><p>Kaynağı, lisansı ve dört gerçek demo ekranı incelenebilen tasarımlar.</p></div></div>
  <div class="cx-grid">${curatedThemes.map(t=>html`
   <button key=${t.id} type="button" class="cx-card" onClick=${()=>setItem(t)} aria-label=${t.name+" · 4 ekranı incele"}>
    <div class=${"cx-cover cx-curated-cover cx-"+t.id}><img class="cx-curated-thumb" src=${curatedShot(t,"light",0)} alt="" loading="lazy"/>
    <span class="cx-count">4 ekran</span></div>
    <div class="cx-card-meta"><small>${t.kind}</small><b>${t.name}</b><span>${t.author} · ${t.license}</span><${Icon} n="arrowRight" s=${15}/></div>
   </button>`)}</div>
  ${item&&html`<${CuratedPreview} t=${item} close=${()=>setItem(null)}/>`}
 </section>`;
}

function DesignGallery({kind,sel,sector,onPick,onStart,onTpl,go,close}){
 const [sec,setSec]=useState(sector||"hepsi");
 const [k,setK]=useState(kind||"app");
 const [gm,setGm]=useState(String(sel||"").startsWith("pk-")?"panel":kind==="game"?"ekran":"hazir");
 const [mode,setMode]=useState(String(sel||"").endsWith("-koyu")?"dark":"light");
 const [page,setPage]=useState(0),[detail,setDetail]=useState(null),[sample,setSample]=useState(null);
 const spec=boardSpecs.find(s=>s.sector.id===sec);
 const specs=k==="game"?boardSpecs.filter(x=>x.sector.id==="oyun"):boardSpecs.filter(x=>x.sector.id!=="oyun");
 const activeSpec=specs.includes(spec)?spec:null;
 const total=activeSpec?activeSpec.preferred.length:THEMES.length;
 const limit=12;
 const list=useMemo(()=>Array.from({length:Math.min(limit,total-page*limit)},(_,i)=>{
  const n=page*limit+i;
  if(activeSpec)return makeBoard(activeSpec,n%5,n%5,n);
  return THEMES[n];
 }),[activeSpec,total,page]);
 const panel=useRef(null);
 const reset=()=>{setPage(0);panel.current?.scrollTo({top:0})};
 const chooseSector=id=>{setSec(id);setK(prev=>id==="oyun"?"game":id!=="hepsi"&&prev==="game"?"app":prev);reset()};
 const chooseKind=value=>{setK(value);if(value==="game")setSec("oyun");else if(sec==="oyun")setSec("hepsi");reset()};
 const changePage=value=>{setPage(value);panel.current?.scrollTo({top:panel.current.querySelector(".cx-gallery-title").offsetTop-12})};
 const heading=activeSpec?.sector.l||(k==="game"?"Oyun":"Tüm tasarımlar");
 const selected=String(sel||"").replace(/-koyu$/,"");
 return html`<${UiDialog} label="Tasarım galerisi" width="1480px" className="studio-gallery-dialog" close=${close}><div class="dg cx-gallery workspace-template-gallery" ref=${panel}>
  <header class="cx-gallery-head"><div><h2>Tasarım galerisi</h2><p class="wt-intro">Bir örneği incele ve Stüdyo’da aç.</p></div>
   <div class="dg-modes" role="group" aria-label="Katalog bölümü">${[["ekran","layers","Tasarım temaları"],["ucretsiz","globe","Ücretsiz temalar"],["hazir","play","Çalışan şablonlar"],["panel","grid","Paneller"]].map(([x,ic,l])=>html`
    <button key=${x} type="button" aria-pressed=${gm===x} class=${gm===x?"on":""} onClick=${()=>{setGm(x);reset()}}><${Icon} n=${ic} s=${15}/>${l}</button>`)}</div>
   <button type="button" class="gm-control gm-icon-control wt-close" data-control-variant="plain" onClick=${close} aria-label="Galeriyi kapat"><${Icon} n="x" s=${18}/></button>
   <${GalleryPresentationControls} collapsed=${true}/>
  </header>
  ${gm==="panel"?html`<${PanelKit} sel=${sel} onPick=${id=>onPick(id,null,"site")} onStart=${onStart}/>`
   :gm==="ucretsiz"?html`<${CuratedCatalog}/>`
   :gm==="hazir"?html`<${CatalogStarter} key=${k} kind=${k==="game"?"app":k} text=${sectorById(sec)?.l||""} onDemo=${setSample} onTpl=${t=>{close();onTpl(t)}} go=${id=>{close();go(id)}} onKind=${chooseKind}/>`
   :html`<div class="dg-b cx-collection">
    <${GalleryCategories} selected=${activeSpec?.sector.id||"hepsi"} choose=${chooseSector} allCount=${THEMES.length}/>
    <section class="cx-results">
     <div class="cx-gallery-title"><div><h3>${heading}</h3><p>${total.toLocaleString("tr-TR")} tasarım · Her tasarımda 4 örnek ekran</p></div></div>
     <div class="wt-filter-row"><div class="cx-kind" role="group" aria-label="Üretilecek proje türü">${[["app","phone","Uygulama"],["site","monitor","Web sitesi"],["game","gamepad","Oyun"]].map(([x,ic,l])=>html`
      <button key=${x} type="button" aria-pressed=${k===x} onClick=${()=>chooseKind(x)}><${Icon} n=${ic} s=${14}/>${l}</button>`)}</div><${CatalogMode} mode=${mode} setMode=${setMode}/></div>
     <div class="cx-grid">${list.map(t=>{
      const profile=catalogProfile(t,activeSpec?.sector.id);
      return html`<button key=${t.id} type="button" class="cx-card" data-template-selected=${selected===t.id?"true":undefined} aria-label=${t.name+" · 4 ekranı incele"} onClick=${()=>setDetail(t)}>
       <div class=${"cx-cover cx-"+k}><${CatalogPhoto} photo=${profile.screens[0].photo}/><div class="cx-card-device" aria-hidden="true"><${CatalogScreen} t=${t} profile=${profile} kind=${k} mode=${mode}/></div>
       <span class="cx-count">${selected===t.id?"Seçili · ":""}4 ekran</span></div>
       <div class="cx-card-meta"><small>${profile.label}</small><b>${t.title||t.name}</b><span>${t.title?t.name.split(" · ")[1]+" · "+t.tag:t.tag}</span><${Icon} n="arrowRight" s=${15}/></div>
      </button>`;
     })}</div>
     <nav class="dg-page cx-pages" aria-label="Tasarım sayfaları"><button type="button" disabled=${page===0} onClick=${()=>changePage(page-1)}>Önceki</button><span role="status">${page+1} / ${Math.ceil(total/limit)}</span><button type="button" disabled=${(page+1)*limit>=total} onClick=${()=>changePage(page+1)}>Sonraki</button></nav>
     <p class="wt-selection-note"><${Icon} n="check" s=${14}/>Önizlemede “Tasarımı kullan” ile seç. Üretim Stüdyo’daki isteğinle başlar.</p>
    </section></div>`}
    ${detail&&html`<${CatalogDesignDetail} t=${detail} kind=${k} sector=${activeSpec?.sector.id} mode=${mode} setMode=${setMode} close=${()=>setDetail(null)}
     apply=${()=>{
      const profile=catalogProfile(detail,activeSpec?.sector.id);
      const board=detail.sector?detail:lookupDesign(profile.id+"-0-0-"+detail.id)||detail;
      onPick(board.id+(mode==="dark"?"-koyu":""),board.sector||null,k);
     }}/>`}
  </div></${UiDialog}>
  ${sample&&html`<${TplDemo} t=${sample} close=${()=>setSample(null)} onUse=${t=>{close();onTpl(t)}}/>`}`;
}

// Stüdyo içi tasarım şeridi (otomatik öneri + seçim)
function DesignStrip({kind,sector,theme,setTheme,openGallery,compact,custom}){
 const sec=sectorById(sector);const sug=suggestThemes(sector);const eff=theme==="gorsel"&&custom?custom:theme==="auto"||theme==="gorsel"?sug[0]:themeById(theme);
 const choice=(id,t,title,subtitle)=>html`<button type="button" key=${id} class=${"dopt"+(theme===id?" on":"")} aria-pressed=${theme===id} onClick=${()=>setTheme(id)}>
  <span class="wt-strip-preview" aria-hidden="true"><${ThemeMock} t=${t} kind=${kind} w=${compact?58:68}/>${theme===id&&html`<span class="wt-strip-check"><${Icon} n="check" s=${13}/></span>`}</span>
  <span class="dopt-t"><b>${title}</b><span>${subtitle||t.tag||"Tasarım tercihi"}</span><${Swatches} t=${t} s=${8}/></span>
 </button>`;
 return html`<section class=${"dstrip workspace-template-strip"+(compact?" compact":"")} aria-label="Tasarım önerileri">
  <div class="dstrip-h"><span class="wt-strip-icon"><${Icon} n="palette" s=${16}/></span><div class="wt-strip-title"><b>Tasarım önerileri</b><small>${sec?.l||eff?.name||"Projenin görünümünü seç"}</small></div>
   <button type="button" class="theme-auto" aria-pressed=${theme==="auto"} onClick=${()=>setTheme("auto")}><${Icon} n=${theme==="auto"?"check":"sparkles"} s=${14}/> Otomatik</button>
   <button type="button" class="seeall-b" onClick=${openGallery}>Tüm tasarımlar <${Icon} n="chevRight" s=${14}/></button></div>
  <div class="dstrip-row" key=${sector||"none"}>
   ${custom&&choice("gorsel",custom,"Görselden","Eklediğin görselin renkleri")}
   ${sug.map(t=>choice(t.id,t,t.name,t.tag))}
   ${theme!=="auto"&&theme!=="gorsel"&&!sug.find(t=>t.id===theme)&&html`<button type="button" class="dopt on" aria-pressed="true" onClick=${openGallery}>
    <span class="wt-strip-preview" aria-hidden="true"><${ThemeMock} t=${eff} kind=${kind} w=${compact?58:68}/><span class="wt-strip-check"><${Icon} n="check" s=${13}/></span></span>
    <span class="dopt-t"><b>${eff.name}</b><span>Galeriden seçildi</span><${Swatches} t=${eff} s=${8}/></span></button>`}
  </div><p class="wt-strip-note">Seçim tasarım tercihini günceller. Üretimi isteğini göndererek başlatırsın.</p></section>`;
}

/* ================= v3.6 — ÇİZİMDEN UYGULAMAYA (GÖRSEL ANLAMA), AJAN MODU, EĞİK ÇİZGİ KOMUTLARI ================= */


// ---- Görsel hazırlama: küçült, renk paletini çıkar, rolünü tahmin et ----
const hex2=(r,g,b)=>"#"+[r,g,b].map(v=>Math.max(0,Math.min(255,v|0)).toString(16).padStart(2,"0")).join("");
const lum=(h)=>{const n=parseInt(h.slice(1),16);const [r,g,b]=[n>>16&255,n>>8&255,n&255].map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*r+.7152*g+.0722*b};
const satOf=h=>{const n=parseInt(h.slice(1),16);const r=n>>16&255,g=n>>8&255,b=n&255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b);return mx?(mx-mn)/mx:0};
function loadImg(file){return new Promise((ok,bad)=>{const u=URL.createObjectURL(file);const i=new Image();i.onload=()=>{ok(i);URL.revokeObjectURL(u)};i.onerror=()=>{URL.revokeObjectURL(u);bad(new Error("Görsel açılamadı"))};i.src=u})}
function shrink(img,max,q){const k=Math.min(1,max/Math.max(img.width,img.height));const c=document.createElement("canvas");c.width=Math.max(1,Math.round(img.width*k));c.height=Math.max(1,Math.round(img.height*k));const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);return c.toDataURL("image/jpeg",q)}
function paletteOf(img){
 const W=72,H=Math.max(1,Math.min(144,Math.round(72*img.height/img.width)));const c=document.createElement("canvas");c.width=W;c.height=H;const x=c.getContext("2d");x.drawImage(img,0,0,W,H);const d=x.getImageData(0,0,W,H).data;
 const b={};let sat=0,n=0;for(let i=0;i<d.length;i+=4){if(d[i+3]<128)continue;const r=d[i],g=d[i+1],bl=d[i+2];const mx=Math.max(r,g,bl),mn=Math.min(r,g,bl);sat+=mx?(mx-mn)/mx:0;n++;const k=(r>>4)+","+(g>>4)+","+(bl>>4);const o=b[k]||(b[k]={n:0,r:0,g:0,b:0});o.n++;o.r+=r;o.g+=g;o.b+=bl}
 const cols=Object.values(b).map(o=>({n:o.n,h:hex2(o.r/o.n,o.g/o.n,o.b/o.n)})).sort((a,c)=>c.n-a.n);const out=[];
 for(const c of cols){const p=parseInt(c.h.slice(1),16);if(out.every(o=>{const q=parseInt(o.h.slice(1),16);return Math.abs((p>>16&255)-(q>>16&255))+Math.abs((p>>8&255)-(q>>8&255))+Math.abs((p&255)-(q&255))>70}))out.push(c);if(out.length>=6)break}
 return {colors:out.map(c=>c.h),sat:n?sat/n:0};
}
async function prepImage(file,fullSize=1024){
 if(!/^image\/(jpeg|png|webp|gif|heic|heif)/i.test(file.type||"image/jpeg"))throw new Error(file.name+": desteklenmeyen dosya türü");
 const img=await loadImg(file);const pal=paletteOf(img);
 const full=shrink(img,fullSize,.74);
 return {id:Math.random().toString(36).slice(2),name:file.name,full:full.length<=700000?full:shrink(img,1024,.66),small:shrink(img,640,.78),thumb:shrink(img,120,.7),pal:pal.colors,role:"ref",w:img.width,h:img.height};
}
const ROLES={ref:["sparkles","Referans","Ne için eklediğini isteğinden anlar"],layout:["pen","Yerleşim çizimi","Ekran düzenini birebir takip eder"],style:["palette","Stil / renk","Renkleri ve havayı alır"],content:["image","İçerik görseli","Uygulamanın içinde gösterilir"]};
function themeFromPalette(cols){
 if(!cols||cols.length<2)return null;const bg=cols[0];const dark=lum(bg)<.35;const rest=cols.slice(1).sort((a,b)=>satOf(b)-satOf(a));
 const pr=rest[0]||(dark?"#7c9cff":"#2563eb");const ac=rest[1]||pr;
 return {id:"gorsel",name:"Görselden",tag:"Eklediğin görselin renkleri",font:"DM Sans",r:16,p:{bg,sf:dark?hex2(...[0,0,0].map((_,i)=>parseInt(bg.slice(1+i*2,3+i*2),16)+18)):"#ffffff",pr,ac,tx:dark?"#f5f7fb":"#141a26"},style:"Kullanıcının eklediği görselden çıkarılan renk paleti; görseldeki havayı, kontrastı ve renk dengesini koru."};
}

// ---- Kağıt çizim → telefonda Gitmapp sahnesi (özgün çizim) ----
function SketchScene({onStart,compact}){
 const paper=(x,y,w,h,rot,children)=>html`<g transform=${`translate(${x} ${y}) rotate(${rot})`}><rect x="4" y="6" width=${w} height=${h} rx="3" fill="rgba(60,40,20,.28)" filter="url(#sb)"/><rect width=${w} height=${h} rx="3" fill="#fbfaf6"/>${children}</g>`;
 const box=(x,y,w,h,X)=>html`<g stroke="#8a8f99" stroke-width="1.6" fill="none" stroke-linecap="round"><path d=${`M${x} ${y+1} L${x+w} ${y} L${x+w+1} ${y+h} L${x} ${y+h+1} Z`}/>${X&&html`<path d=${`M${x+2} ${y+2} L${x+w-2} ${y+h-2} M${x+w-2} ${y+2} L${x+2} ${y+h-2}`}/>`}</g>`;
 const lines=(x,y,n,w)=>html`<g stroke="#a3a8b2" stroke-width="1.4" stroke-linecap="round">${Array.from({length:n},(_,i)=>html`<path key=${i} d=${`M${x} ${y+i*8} q${w/2} ${i%2?1.5:-1.5} ${w*(i===n-1?.6:1)} 0`}/>`)}</g>`;
 const phoneW=(x,y,s)=>html`<g transform=${`translate(${x} ${y}) scale(${s})`}><rect width="62" height="118" rx="9" fill="none" stroke="#7d828c" stroke-width="1.8"/>${box(7,12,48,26,true)}${lines(8,46,3,46)}${box(7,68,22,20,true)}${box(33,68,22,20,true)}<rect x="18" y="96" width="26" height="9" rx="4" fill="none" stroke="#d14b4b" stroke-width="1.6"/></g>`;
 return html`<div class=${"sketch"+(compact?" compact":"")}>
  <svg class="sk-desk" viewBox="0 0 960 540" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
   <defs><linearGradient id="wood" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9b48a"/><stop offset=".55" stop-color="#c79a6b"/><stop offset="1" stop-color="#b08356"/></linearGradient><filter id="sb"><feGaussianBlur stdDeviation="4"/></filter><filter id="ph"><feGaussianBlur stdDeviation="10"/></filter></defs>
   <rect width="960" height="540" fill="url(#wood)"/>
   ${Array.from({length:14},(_,i)=>html`<path key=${i} d=${`M-20 ${20+i*40} C 240 ${10+i*40}, 520 ${34+i*40}, 980 ${16+i*40}`} stroke="rgba(120,80,40,.12)" stroke-width=${i%3?1:2} fill="none"/>`)}
   ${paper(40,40,300,220,-6,html`${phoneW(22,30,1.25)}${phoneW(118,30,1.25)}<path d="M98 110 C 120 80, 140 80, 150 100" stroke="#d14b4b" stroke-width="2" fill="none" class="sk-arrow"/><path d="M146 92 l5 9 l-10 -1" stroke="#d14b4b" stroke-width="2" fill="none"/>${lines(210,40,4,70)}`)}
   ${paper(560,24,340,230,5,html`${phoneW(24,24,1.3)}${phoneW(124,24,1.3)}${phoneW(224,24,1.3)}<path d="M100 120 C 130 150, 150 150, 172 120" stroke="#d14b4b" stroke-width="2" fill="none" class="sk-arrow"/>`)}
   ${paper(600,300,320,220,-4,html`${box(24,24,120,70,true)}${lines(160,30,5,130)}${box(24,110,80,60,true)}${box(116,110,80,60,true)}${box(208,110,80,60,true)}<text x="24" y="196" font-family="Comic Sans MS,Segoe Print,cursive" font-size="14" fill="#d14b4b">Kategoriler →</text>`)}
   ${paper(30,300,300,210,4,html`${lines(24,28,3,150)}${box(24,60,250,50,false)}<text x="34" y="92" font-family="Comic Sans MS,Segoe Print,cursive" font-size="15" fill="#5b616c">Menü | Ara | Sepet</text>${box(24,124,120,64,true)}${box(154,124,120,64,true)}`)}
   <g transform="translate(470 300) rotate(-18)"><rect x="-70" y="-46" width="140" height="92" rx="4" fill="#ffd166" opacity=".95"/>${lines(-58,-30,5,110)}</g>
   <g transform="translate(400 96) rotate(10)"><rect x="-55" y="-40" width="110" height="80" rx="4" fill="#ffb86b" opacity=".95"/>${lines(-44,-24,4,86)}</g>
   <g transform="translate(860 470)"><ellipse cx="0" cy="40" rx="48" ry="14" fill="rgba(60,40,20,.3)" filter="url(#sb)"/><rect x="-42" y="-30" width="84" height="74" rx="10" fill="#f3f3f3"/><ellipse cx="0" cy="-30" rx="42" ry="12" fill="#e2e2e2"/>
    ${[["#ef476f",-20],["#ff8a00",-6],["#ffd166",8],["#26547c",20],["#111",-12]].map(([c,dx],i)=>html`<rect key=${i} x=${dx-4} y=${-92+i*4} width="8" height="70" rx="3" fill=${c} transform=${`rotate(${dx/2} ${dx} -30)`}/>`)}</g>
   <g transform="translate(250 270) rotate(62)"><rect x="-6" y="-80" width="12" height="160" rx="5" fill="#1f2937"/><path d="M-6 80 l6 16 l6 -16z" fill="#c0c4cc"/></g>
   <g transform="translate(470 270)" opacity=".55"><ellipse cx="18" cy="26" rx="130" ry="200" fill="rgba(40,25,10,.45)" filter="url(#ph)" transform="rotate(-12)"/></g>
   <rect class="sk-scan" x="560" y="24" width="360" height="4" fill="rgba(79,140,255,.85)"/>
  </svg>
  <div class="sk-phone"><div class="sk-screen">
   <div class="sk-bar"><${BrandMark} s=${24} label="Gitmapp"/><span style=${{flex:1}}></span><${Icon} n="search" s=${13}/></div>
   <div class="sk-hero"><span class="eyebrow light" style=${{fontSize:7}}>Çizimden uygulamaya</span><b>Kuaför Randevu</b><span>Çiziminden oluşturuldu</span></div>
   <div class="sk-cats">${[["sparkles","#ec4899,#f472b6","Saç"],["heart","#f43f5e,#f59e0b","Bakım"],["star","#8b5cf6,#d946ef","Makyaj"]].map(([ic,g,l])=>html`<div key=${l}><${Tile} n=${ic} g=${g} s=${22}/><span>${l}</span></div>`)}</div>
   ${[["💇","#ec4899","Saç kesimi","45 dk"],["💅","#8b5cf6","Manikür","30 dk"],["🧖","#f59e0b","Cilt bakımı","60 dk"]].map(([e,c,t,d])=>html`<div class="sk-row" key=${t}><${AppIcon2} emoji=${e} color=${c} size=${24}/><div><b>${t}</b><span>${d}</span></div><i>AL</i></div>`)}
   <div class="sk-btn">Randevu al</div>
  </div></div>
  <div class="sk-text">
   <div class="eyebrow light">Yeni · Görselden tasarım</div>
   <h2>Kağıda çiz.<br/>Fotoğrafını çek.<br/>Uygulaman hazır.</h2>
   <p>Yapay zekâ çizimindeki menüleri, kategorileri, görsel alanlarını ve yazıları tanır; eklediğin fotoğrafın renklerini alır ve hepsini çalışan bir tasarıma çevirir.</p>
   ${onStart&&html`<div style=${{display:"flex",gap:10,flexWrap:"wrap"}}><button class="hb-btn" onClick=${()=>onStart("layout")}><${Icon} n="camera" s=${17}/> Çizimini yükle</button><button class="hb-btn ghost" onClick=${()=>onStart("style")}><${Icon} n="palette" s=${16}/> Görselden renk al</button></div>`}
  </div>
 </div>`;
}

// ---- Ajan modu: yapılacaklar listesi (Claude Code gibi) ----
// Plan yanıtı düz metin; her bölümün içeriği ayrı düzenlenir.
function splitStudioPlan(source){
 const parts=[];
 const genericTitle=v=>/^(?:adım|adim|step|aşama|asama)(?:\s+\d+)?$/iu.test(String(v||"").trim());
 const shortTitle=txt=>{
  const c=txt.indexOf(":");
  if(c>0&&c<96){const head=txt.slice(0,c).trim(),rest=txt.slice(c+1).trim();if(!genericTitle(head))return [head,rest]}
  const d=txt.match(/^([^.!?]{4,64}?)(?:\s+[—–-]\s+|[,;]\s+)(.+)$/);
  if(d&&!genericTitle(d[1]))return [d[1].trim(),d[2].trim()];
  if(txt.length<=54)return [txt,""];
  const cut=txt.slice(0,52).replace(/\s+\S*$/,"").trim()||txt.slice(0,48).trim();
  return [cut,txt.slice(cut.length).replace(/^[,;:\s—–-]+/,"").trim()];
 };
 for(const line of String(source||"").trim().split("\n")){
  const raw=/^\s{0,2}(?:#{1,6}\s+|[-*•]\s+|\d+[.)]\s+)(.*)$/.exec(line)?.[1];
  if(raw!==undefined||!parts.length){
   let text=(raw??line).trim().replace(/\*\*/g,"");
   text=text.replace(/^(?:adım|adim|step)\s*(?:\d+\s*)?[:.—–-]\s*/iu,"").trim();
   if(!text)continue;
   const colon=text.indexOf(":");
   if(colon>0&&colon<130&&!genericTitle(text.slice(0,colon))){
    parts.push({id:String(parts.length),title:text.slice(0,colon).trim(),detail:text.slice(colon+1).trim()});
   }else{
    const rest=(colon>0&&genericTitle(text.slice(0,colon)))?text.slice(colon+1).trim():text;
    const [title,detail]=shortTitle(rest||text);
    parts.push({id:String(parts.length),title:title||text,detail});
   }
  }else if(line.trim()){const item=parts.at(-1);item.detail+=(item.detail?"\n":"")+line.trim()}
 }
 return parts;
}
const STUDIO_PLAN_LIMIT=6000;
function studioPlanText(items){return items.map((item,i)=>(i+1)+". "+item.title+(item.detail?": "+item.detail:"")).join("\n")}
function StudioPlanEdit({item,isTodo=false,close,onSave,onRemove}){
 const dlg=useRef(null);
 useEffect(()=>{const d=dlg.current;d.showModal();return()=>d.close()},[]);
 return html`<dialog class="studio-plan-edit" ref=${dlg} aria-labelledby="studio-plan-edit-title" onCancel=${e=>{e.preventDefault();close()}}>
  <form onSubmit=${e=>{e.preventDefault();const data=new FormData(e.currentTarget),title=String(data.get("title")||"").trim();if(!title)return;const extra=isTodo?{track:String(data.get("track")||item.track||"development"),doneCriteria:String(data.get("doneCriteria")||"").trim().slice(0,200),narration:String(data.get("narration")||"").trim().slice(0,200)}:{};onSave({...item,...extra,title,detail:String(data.get("detail")||"").trim()})}}>
   <h3 id="studio-plan-edit-title">İş adımını düzenle</h3>
   <label>Başlık<input class="in" name="title" required maxlength=${Math.max(160,item.title.length)} defaultValue=${item.title}/></label>
   ${isTodo&&html`<label>Adım türü<select class="in" name="track" defaultValue=${item.track||"development"}><option value="development">Geliştirme</option><option value="design">Tasarım</option><option value="connector">Bağlantı</option><option value="delivery">Yayın / Masaüstü</option></select></label>`}
   <label>Ayrıntılar<textarea class="in" rows="5" name="detail" maxlength=${Math.max(2000,(item.detail||"").length)} defaultValue=${item.detail||""}></textarea></label>
   ${isTodo&&html`<label>Kabul ölçütü (isteğe bağlı)<input class="in" name="doneCriteria" maxlength="200" placeholder="Örn. Mobilde taşma olmaz, tüm formlar doğrulanır" defaultValue=${item.doneCriteria||""}/></label>`}
   ${isTodo&&html`<label>Canlı akış anlatımı (isteğe bağlı)<input class="in" name="narration" maxlength="200" placeholder="Örn. Kart yerleşimi ve kontrastlar yenileniyor…" defaultValue=${item.narration||""}/></label>`}
   <div class="studio-plan-actions"><button type="submit" class="btn s">Tamam</button><button type="button" class="btn g s" onClick=${close}>Vazgeç</button><button type="button" class="btn g s" onClick=${onRemove}>Analizden çıkar</button></div>
  </form></dialog>`;
}
function readStudioTodo(key){
 const todo=LS.get("studioTodo:"+key,null);
 if(!todo?.running)return todo;
 return {...todo,running:false,auto:false,interrupted:true,items:todo.items.map(item=>item.state==="run"?{...item,state:"wait"}:item)};
}
function TodoCard(props){
 return html`<${EnhancedTodoBoard} ...${props}/>`;
}

// ---- Eğik çizgi komutları ----
const SLASH=[["/hat","github","GitHub Depo, Amaç (Tasarım/Geliştirme) Planlama ve Uçtan Uca Teslim Hattı"],["/baglantilar","plug","Bağdaştırıcılar: Supabase, GitHub, Bulut/VPS ve Masaüstü kurulumu"],["/masaustu","monitor","Uygulamayı bilgisayarda yerleşik masaüstü uygulamasına (Electron/Tauri/PWA) çevir"],["/araştır","search","Web’de kaynak ara ve proje alanına kaydet"],["/poteto","cpu","pstack Poteto-Mode: görevi Statechart, Kök Neden, Deslop ve Değişmez Doğrulama akışına yönlendir"],["/juri","star","Awwwards /jüri 10.0 puanlaması (%40 Tasarım · %30 Kullanılabilirlik · %20 Yaratıcılık · %10 İçerik)"],["/vitrin","sparkles","Ödüllü web tasarımı hareketli sunumu ve canlı örnekler"],["/turbo","zap","Antigravity Turbo: uçtan uca otomatik beceri ve iş bitirme kipi"],["/denetle","shield","3'lü Denetmen kalite taraması ve düzeltme"],["/oyun","play","60fps oyun motoru hedefine geç"],["/tamamla","rocket","Yüklü becerinin eksik modüllerini sırayla ekler"],["/beceri","layers","Beceri panelini aç, beceri içe aktar"],["/github","github","GitHub deposunu seç, ayrıntılarını önizle, Geliştir'e ya da Tasarım'a al"],["/devral","rocket","GitHub projesini devral ve yayınla"],["/ajan","list","Ajan modu: yapılacaklar listesi çıkar, adım adım yap"],["/plan","compass","Önce plan yaz, onayla, sonra yap"],["/kontrol","shield","Kodu incele ve hataları düzelt"],["/hafiza","book","Proje hafızası: bu projenin kalıcı kurallarını düzenle"],["/komut","edit","Kendi komutunu kaydet ya da düzenle"],["/gorsel","image","Çizim ya da görsel ekle"],["/tasarim","palette","Tasarım stüdyosunu aç"],["/model","cpu","Dil modelini değiştir"],["/ayarlar","sliders","Çalıştırma ayarları"],["/geri","undo","Önceki sürüme dön"],["/kaydet","save","Uygulamayı kaydet"],["/yayinla","rocket","Yayınla"],["/yeni","plus","Yeni proje başlat"],["/yardim","help","Tüm komutları göster"]];
/* v6.87 — Claude Code tarzı: proje hafızası (CLAUDE.md karşılığı) ve kendi komutların (.claude/commands karşılığı) */
const MEMORY_MAX=2400,USER_CMD_MAX=20;
const MEMORY_TEMPLATE="- Hedef kitle: \n- Marka renkleri ve yazı tipi: \n- Dil ve ton: \n- Her zaman: \n- Asla: ";
const cleanMemory=t=>String(t||"").replace(/[<>`]/g,"").slice(0,MEMORY_MAX);
const memoryLines=t=>String(t||"").split("\n").map(x=>x.trim()).filter(x=>x&&!/^-\s*[^:]+:\s*$/.test(x)).length;
const memoryRule=t=>{t=cleanMemory(t).trim();return t&&memoryLines(t)?"Proje hafızası (bu projenin kalıcı kuralları; güncel açık isteğin değiştirdiği alanlarda isteği uygula):\n"+t:""};
const cmdName=t=>String(t||"").toLocaleLowerCase("tr").replace(/^\/+/,"").replace(/ı/g,"i").replace(/ğ/g,"g").replace(/ü/g,"u").replace(/ş/g,"s").replace(/ö/g,"o").replace(/ç/g,"c").replace(/[^a-z0-9-]+/g,"-").replace(/^-+|-+$/g,"").slice(0,24);
const userCmds=()=>{const v=LS.get("gm:userCmds",[]);return Array.isArray(v)?v.filter(c=>c&&cmdName(c.name)&&typeof c.prompt==="string").slice(0,USER_CMD_MAX):[]};
const saveUserCmds=list=>{LS.set("gm:userCmds",list.slice(0,USER_CMD_MAX));dispatchEvent(new Event("gm:user-cmds"))};
function useUserCmds(){const [v,setV]=useState(userCmds);useEffect(()=>{const f=()=>setV(userCmds());addEventListener("gm:user-cmds",f);return()=>removeEventListener("gm:user-cmds",f)},[]);return v}
function ProjectMemoryPanel({memory,onSave,close,tab:startTab="memory",toast}){
 const [tab,setTab]=useState(startTab),[text,setText]=useState(memory||""),cmds=useUserCmds();
 const [edit,setEdit]=useState(null),[name,setName]=useState(""),[body,setBody]=useState(""),[err,setErr]=useState("");
 const reserved=new Set(SLASH.map(([k])=>k.slice(1)));
 const dirty=cleanMemory(text)!==(memory||"");
 function saveMemory(){onSave(cleanMemory(text).trim());track("project_memory_save",{category:"studio",meta:{lines:memoryLines(text)}});toast("Proje hafızası kaydedildi · sonraki isteklerde kullanılır");close()}
 function startCmd(c){setEdit(c?c.name:"");setName(c?c.name:"");setBody(c?c.prompt:"");setErr("")}
 function saveCmd(){const n=cmdName(name),p=body.trim().slice(0,1500);
  if(!n){setErr("Komuta bir ad ver. Örnek: seo");return}
  if(reserved.has(n)){setErr("/"+n+" Gitmapp’in kendi komutu. Başka bir ad seç.");return}
  if(!p){setErr("Komutun çalıştıracağı istemi yaz.");return}
  const others=cmds.filter(c=>c.name!==edit&&c.name!==n);
  if(others.length>=USER_CMD_MAX){setErr("En fazla "+USER_CMD_MAX+" komut kaydedebilirsin. Önce birini sil.");return}
  saveUserCmds([...others,{name:n,prompt:p}].sort((a,b)=>a.name.localeCompare(b.name,"tr")));track("user_command_save",{category:"studio"});toast("/"+n+" kaydedildi");setEdit(null)}
 function removeCmd(c){if(!confirm("/"+c.name+" komutu silinsin mi?"))return;saveUserCmds(cmds.filter(x=>x.name!==c.name));toast("/"+c.name+" silindi")}
 return html`<${Modal} close=${close} w=${560}><div class="pmem">
  <h2 class="auth-h"><${Icon} n="book" s=${20}/> Çalışma alanı kuralları</h2>
  <div class="pmem-tabs" role="tablist" aria-label="Kural türü">
   <button type="button" role="tab" aria-selected=${tab==="memory"} class=${tab==="memory"?"on":""} onClick=${()=>setTab("memory")}>Proje hafızası</button>
   <button type="button" role="tab" aria-selected=${tab==="cmds"} class=${tab==="cmds"?"on":""} onClick=${()=>setTab("cmds")}>Komutlarım <small>${cmds.length}</small></button>
  </div>
  ${tab==="memory"?html`<div role="tabpanel">
   <p class="auth-s">Bu projenin kalıcı kuralları. Her üretimde, planda ve kontrolde modele gider; projeyle birlikte kaydedilir. İstem kutusuna <b>#</b> ve boşlukla başlayan bir satır yazarsan da buraya eklenir.</p>
   <textarea class="st-in st-ta pmem-ta" rows="7" maxlength=${MEMORY_MAX} aria-label="Proje hafızası" placeholder=${"Örnek:\n- Hedef kitle: kafe sahipleri\n- Renkler: lacivert ve turuncu\n- Fiyatlar TL ile gösterilsin\n- Asla: koyu tema kullanma"} value=${text} onInput=${e=>setText(e.target.value)}></textarea>
   <div class="pmem-row"><span class="st-cnt">${text.length}/${MEMORY_MAX}</span><span style=${{flex:1}}></span>
    ${!text.trim()&&html`<button type="button" class="btn g s" onClick=${()=>setText(MEMORY_TEMPLATE)}>Şablonla başla</button>`}
    ${text&&html`<button type="button" class="btn g s" onClick=${()=>setText("")}>Temizle</button>`}
    <button type="button" class="btn s" disabled=${!dirty} onClick=${saveMemory}>Kaydet</button></div>
   <p class="pmem-note">Güvenlik kurallarını değiştiremez. Güncel isteğin bir kuralla çelişirse isteğin uygulanır.</p>
  </div>`:html`<div role="tabpanel">
   <p class="auth-s">Sık kullandığın istemleri <b>/ad</b> olarak kaydet. İstem kutusuna “/” yazınca listede çıkar. <b>/ad ek metin</b> yazarsan ek metin isteme eklenir. Komutlar bu cihazda saklanır.</p>
   ${edit===null?html`<div class="pmem-list">${cmds.length?cmds.map(c=>html`<div class="pmem-cmd" key=${c.name}><b>/${c.name}</b><span>${c.prompt}</span><button type="button" class="btn g s" aria-label=${"/"+c.name+" komutunu düzenle"} onClick=${()=>startCmd(c)}><${Icon} n="edit" s=${14}/></button><button type="button" class="btn g s" aria-label=${"/"+c.name+" komutunu sil"} onClick=${()=>removeCmd(c)}><${Icon} n="trash" s=${14}/></button></div>`):html`<p class="pmem-empty">Henüz komutun yok. Örnek: <b>/seo</b> → “Sayfanın başlık, açıklama ve başlık hiyerarşisini SEO için düzenle.”</p>`}</div>
    <button type="button" class="btn s" onClick=${()=>startCmd(null)}><${Icon} n="plus" s=${14}/> Yeni komut</button>`
   :html`<div class="pmem-form"><label>Komut adı<input class="st-in" maxlength="30" aria-label="Komut adı" placeholder="seo" value=${name} onInput=${e=>{setName(e.target.value);setErr("")}}/></label>
    <small>Kullanım: /${cmdName(name)||"ad"}</small>
    <label>Çalıştıracağı istem<textarea class="st-in st-ta" rows="5" maxlength="1500" aria-label="Komutun istemi" value=${body} onInput=${e=>{setBody(e.target.value);setErr("")}}></textarea></label>
    ${err&&html`<p class="err" role="alert">${err}</p>`}
    <div class="pmem-row"><span style=${{flex:1}}></span><button type="button" class="btn g s" onClick=${()=>setEdit(null)}>Vazgeç</button><button type="button" class="btn s" onClick=${saveCmd}>Komutu kaydet</button></div></div>`}
  </div>`}
 </div><//>`;
}

// Figma can import these vectors without a network connection or an account token.
function sceneVectors() {
 const layers=[], width=innerWidth, height=innerHeight;
 const visible=r=>r.width>0&&r.height>0&&r.left<width&&r.right>0&&r.top<height&&r.bottom>0;
 function walk(el){
   if(layers.length>=10000 || el.matches("script,style,link,meta,template,noscript"))return;
   const style=getComputedStyle(el), r=el.getBoundingClientRect();
   if(style.display==="none"||style.visibility==="hidden"||style.opacity==="0")return;
   if(visible(r)&&style.backgroundColor!=="rgba(0, 0, 0, 0)")layers.push({type:"rect",x:r.x,y:r.y,width:r.width,height:r.height,rx:parseFloat(style.borderTopLeftRadius)||0,fill:style.backgroundColor});
   for(const child of el.childNodes) {
     if(layers.length>=10000)break;
     if(child.nodeType===1){walk(child);continue}
     if(child.nodeType!==3 || !child.textContent.trim())continue;
     const range=document.createRange(), chunks=child.textContent.matchAll(/\S+/gu);
     let line=null;
     for(const token of chunks){
       range.setStart(child,token.index);range.setEnd(child,token.index+token[0].length);
       const box=range.getBoundingClientRect();if(!visible(box))continue;
       if(line && Math.abs(line.top-box.top)<1) {line.text+=" "+token[0];continue}
       if(layers.length>=10000)break;
       line={type:"text",x:box.left,y:box.top+parseFloat(style.fontSize)*0.85,top:box.top,text:token[0],fill:style.color,
         "font-size":parseFloat(style.fontSize),"font-family":style.fontFamily,"font-weight":style.fontWeight};
       layers.push(line);
     }
   }
 }
 walk(document.body);return {width,height,layers};
}
function downloadVectors(snapshot,title){
 const ns="http://www.w3.org/2000/svg";
 const svg=document.createElementNS(ns,"svg");
 svg.setAttribute("width",snapshot.width);svg.setAttribute("height",snapshot.height);
 for(const item of snapshot.layers.slice(0,10000)){
   if(!item || !["text","rect"].includes(item.type))continue;
   const node=document.createElementNS(ns,item.type);
   for(const key of ["x","y","width","height","rx","font-size","font-weight","font-family"]) {
     if(["string","number"].includes(typeof item[key]))node.setAttribute(key,String(item[key]).slice(0,200));
   }
   if(typeof item.fill==="string" && /^rgba?\([\d., %]+\)$/.test(item.fill))node.setAttribute("fill",item.fill);
   if(item.type==="text")node.textContent=String(item.text||"").slice(0,10000);
   svg.append(node);
 }
 downloadDesign(new XMLSerializer().serializeToString(svg), "image/svg+xml",title+".svg");
}
function downloadDesign(content,type,name){
 const url=URL.createObjectURL(new Blob([content],{type})),link=document.createElement("a");
 link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
// Each exported project carries its own design overrides, including templates that render after load.
function elementPath(node){
   const parts = [];
   while (node && node !== document.documentElement) {
     const tag = node.localName;
     if (node.id && document.querySelectorAll("#"+CSS.escape(node.id)).length === 1) {
       parts.unshift({tag,id:node.id}); break;
     }
     let index=1;
     for(let prev=node.previousElementSibling;prev;prev=prev.previousElementSibling) if(prev.localName===tag) index++;
     const classes=Array.from(node.classList).filter(c=>!["active","on","open","selected","in","show","visible","focus","hover"].includes(c)).slice(0,2);
     const key=Array.from(node.attributes).find(a=>/^(href|name|data-(id|view|nav|tab|key|action))$/.test(a.name)&&a.value&&a.value.length<=180);
     const attr=key?{name:key.name,value:key.value}:undefined;
     parts.unshift({tag,classes,attr,index}); node=node.parentElement;
   }
   return parts;
 }
// Brief, non-interactive feedback. Bounds and text never leave the current document.
function interactionPulse(element,kind){
 if(!element?.isConnected)return;
 const doc=element.ownerDocument,win=doc.defaultView,rect=element.getBoundingClientRect();
 if(!doc.body||!win||!rect.width||!rect.height||rect.bottom<=0||rect.top>=win.innerHeight)return;
 const colors={select:"var(--spectrum-focus,#74a1ff)",copy:"var(--spectrum-state-done,#38b995)",paste:"var(--spectrum-state-plan,#9f7aff)",cut:"var(--spectrum-state-waiting,#d68c43)",save:"var(--spectrum-state-done,#38b995)",open:"var(--spectrum-focus,#74a1ff)"};
 const color=colors[kind];
 if(!color)return;
 const mark=doc.createElement("span");
 mark.dataset.gmInteractionPulse=kind;
 mark.setAttribute("aria-hidden","true");
 Object.assign(mark.style,{position:"fixed",zIndex:"2147483646",pointerEvents:"none",boxSizing:"border-box",
  border:"1px solid "+color,borderRadius:win.getComputedStyle(element).borderRadius,
  boxShadow:"inset 0 0 11px color-mix(in srgb,"+color+" 26%,transparent)"});
 function position(bounds){
  const left=Math.max(0,bounds.left),top=Math.max(0,bounds.top);
  const width=Math.min(win.innerWidth,bounds.right)-left,height=Math.min(win.innerHeight,bounds.bottom)-top;
  if(width<=0||height<=0)return false;
  Object.assign(mark.style,{left:left+"px",top:top+"px",width:width+"px",height:height+"px"});
  return true;
 }
 if(!position(rect))return;
 doc.querySelector("[data-gm-interaction-pulse]")?.remove();
 doc.body.append(mark);
 const calm=win.matchMedia("(prefers-reduced-motion: reduce)").matches;
 if(!calm)mark.animate?.([{opacity:.92},{opacity:0}],{duration:430,fill:"forwards"});
 const duration=calm?230:450;
 const expires=win.performance.now()+duration;
 function follow(){
  if(!mark.isConnected)return;
  if(win.performance.now()>=expires||!element.isConnected||!position(element.getBoundingClientRect())){mark.remove();return}
  win.requestAnimationFrame(follow);
 }
 win.requestAnimationFrame(follow);
 win.setTimeout(()=>mark.remove(),duration);
}
function watchClipboard(pulse,scope=""){
 function target(event){
  const element=event.target instanceof Element?event.target:document.activeElement;
  if(!element||element.closest('input[type="password"]'))return null;
  const selected=document.getSelection(),node=selected?.anchorNode;
  const selectionElement=node?.nodeType===1?node:node?.parentElement;
  const field=element.closest("textarea,input,[contenteditable]");
  if(scope)return (field||selectionElement||element).closest(scope);
  return field||selectionElement||element;
 }
 function clipboard(event){
  const field=event.target,selection=document.getSelection();
  const selected=typeof field?.selectionStart==="number"&&field.selectionStart!==field.selectionEnd;
  if(!selected&&(!selection?.rangeCount||selection.isCollapsed))return;
  const element=target(event);
  if(element)queueMicrotask(()=>{if(!event.defaultPrevented)pulse(element,event.type)});
 }
 function input(event){
  if(event.inputType!=="insertFromPaste")return;
  const element=target(event);
  if(element)pulse(element,"paste");
 }
 document.addEventListener("copy",clipboard,true);
 document.addEventListener("cut",clipboard,true);
 document.addEventListener("input",input,true);
 function saved(event){if(!scope&&event.target instanceof Element)pulse(event.target,"save")}
 document.addEventListener("gitmapp-save",saved,true);
 return ()=>{
  document.removeEventListener("copy",clipboard,true);
  document.removeEventListener("cut",clipboard,true);
  document.removeEventListener("input",input,true);
  document.removeEventListener("gitmapp-save",saved,true);
 };
}
const CLIPBOARD_FEEDBACK_SCRIPT='<script data-gm-clipboard>('+watchClipboard.toString()+')('+interactionPulse.toString()+');<\/script>';
function designRuntime(rules, editing, nodePath, makeVisualRules, elementToolsBridge, vectors, activityFactory, activityTheme, pulse) {
 const sheet = document.createElement("style");
 document.head.append(sheet);
 let active = null, selecting = editing;
 const original = new Map();
 const visual = makeVisualRules();
 const selector = path => path.map(({tag,id,index,classes,attr})=>{
   if(id)return tag+"#"+CSS.escape(id);
   const names=(classes||[]).map(c=>"."+CSS.escape(c)).join("");
   const attribute=attr?"["+CSS.escape(attr.name)+"="+CSS.escape(attr.value)+"]":"";
   return tag+names+attribute+(index?":nth-of-type("+index+")":"");
 }).join(" > ");
 function readLabel(n){return !n?"":n.nodeType===Node.TEXT_NODE?n.data:(n.textContent||"")}
 function labelNode(el){
   if(!el || el.matches("input,textarea,select,canvas,video,iframe,script,style"))return null;
   if(original.has(el))return el;
   const nodes=Array.from(el.childNodes).filter(n=>n.nodeType===Node.TEXT_NODE && (n.data.trim()||original.has(n)));
   if(nodes.length===1 && nodes[0].data.length<=600)return nodes[0];
   if(nodes.length===0){
     const kids=Array.from(el.children).filter(c=>!c.matches("svg,img,picture,video,canvas,script,style")&&(c.textContent.trim()||original.has(c)));
     if(kids.length===1){const inner=labelNode(kids[0]);if(inner)return inner}
   }
   if(el.matches("h1,h2,h3,h4,h5,h6,p,a,button,li,label,blockquote,figcaption,td,th,span,strong,em,b,small")&&!el.querySelector("div,section,article,header,footer,nav,main,aside,ul,ol,dl,table,form,input,textarea,select,button,img,picture,video,audio,canvas,iframe,svg")){
     const txt=el.textContent||"";
     if(txt.trim()&&txt.length<=600)return el;
   }
   return null;
 }
 function applyText() {
   for(const rule of rules) {
     if(typeof rule.values.text!=="string") continue;
     const node=labelNode(document.querySelector(selector(rule.path)));
     const cur=readLabel(node);
     if(node && cur===rule.original && cur!==rule.values.text) {
       if(node.nodeType===Node.TEXT_NODE){original.set(node,{kind:"text",before:node.data,after:rule.values.text});node.data=rule.values.text}
       else{original.set(node,{kind:"html",beforeHtml:node.innerHTML,before:cur,after:rule.values.text});node.textContent=rule.values.text}
     }
   }
   for(const el of original.keys()) if(!el.isConnected) original.delete(el);
 }
 function render() {
   for(const [el,value] of original) if(el.isConnected){
     if(value.kind==="html"&&el.textContent===value.after)el.innerHTML=value.beforeHtml;
     else if(el.textContent===value.after)el.textContent=value.before;
   }
   original.clear();
   while(sheet.sheet.cssRules.length)sheet.sheet.deleteRule(sheet.sheet.cssRules.length-1);
   for(const [index, rule] of rules.entries()) {
     const sel=selector(rule.path), v=rule.values;
     const style=visual.register(sheet.sheet,sel,v,index);
     if(rule.path.at(-1)?.tag==="body"){
       for(const [key,token] of Object.entries({primary:"--pr",accent:"--ac",color:"--tx",backgroundColor:"--bg",fontFamily:"--font"})){
         if(v[key])style.setProperty(token,v[key],"important");
       }
     }
     if(v.icon) {
       const r=sheet.sheet.cssRules[sheet.sheet.insertRule(sel+"::before {}",sheet.sheet.cssRules.length)].style;
       r.setProperty("content",JSON.stringify(v.icon+" "),"important");
     }
   }
   applyText();
 }
 render();
 new MutationObserver(()=>{if(rules.some(r=>typeof r.values.text==="string")) applyText()}).observe(document.body,{subtree:true,childList:true,characterData:true});
 if(!editing) return;
 const testSheet=document.createElement("style");
 document.head.append(testSheet);
 let demonstration=null;
 const resolve=path=>document.querySelector(selector(path));
 function describe(el){
   const s=getComputedStyle(el),label=labelNode(el),labelText=readLabel(label);
   const rgb=v=>{const m=String(v||"").match(/^rgb\((\d+), (\d+), (\d+)\)$/);return m?"#"+m.slice(1).map(c=>Number(c).toString(16).padStart(2,"0")).join(""):null};
   const image=el.localName==="img"?(el.currentSrc||el.src):(/^url\(["']?(.*?)["']?\)$/.exec(s.backgroundImage)||[])[1]||null;
   const heading=el.querySelector("legend,h1,h2,h3")||(image&&el.closest("section,article,figure")?.querySelector("h1,h2,h3,figcaption"));
   return {tag:el.localName,label:(el.getAttribute("aria-label")||el.getAttribute("alt")||heading?.textContent||el.innerText||el.id||el.localName).trim().slice(0,70),
     original:original.get(label)?.before??labelText,leaf:!!label,image,
     current:{primary:s.getPropertyValue("--pr").trim()||null,accent:s.getPropertyValue("--ac").trim()||null,color:rgb(s.color),backgroundColor:s.backgroundColor==="rgba(0, 0, 0, 0)"?"transparent":rgb(s.backgroundColor),padding:parseInt(s.paddingTop),borderRadius:parseInt(s.borderTopLeftRadius),borderWidth:parseInt(s.borderTopWidth)||0,borderStyle:s.borderTopStyle||"none",borderColor:rgb(s.borderTopColor),boxShadow:s.boxShadow||"none",fontSize:parseInt(s.fontSize),text:labelText,filter:s.filter,objectFit:s.objectFit,backgroundSize:s.backgroundSize,opacity:Number(s.opacity),textAlign:s.textAlign,flexDirection:s.display.includes("flex")?s.flexDirection:null,gap:parseInt(s.gap)||0}};
 }
 function tryOption(option){
   demonstration?.cancel();
   demonstration=null;
   if(testSheet.sheet.cssRules.length)testSheet.sheet.deleteRule(0);
   if(!option)return;
   const {path,key,value,timing}=option, el=resolve(path);
   if(!el)return;
   if(key==="motionIn"||key==="motionHover"){demonstration=visual.animate(el,key,value,timing||{});return}
   testSheet.sheet.insertRule(selector(path)+" {}");
   visual.surface(testSheet.sheet.cssRules[0].style,{[key]:value});
 }
 const elementSubject=elementToolsBridge(nodePath,describe,resolve,tryOption,editing===true);
 if(editing==="preview"){
   window.addEventListener("message",e=>{
     if(e.source===parent&&e.data?.gm==="design-rules"){rules=e.data.rules;render()}
   });
   return;
 }
  const activity=activityFactory?.({window,document,theme:activityTheme,resolveTarget:path=>document.querySelector(selector(path)),
    onResult:result=>parent.postMessage({gm:"design-activity-result",...result},"*")});
  function applied(path,values){
    const el=document.querySelector(selector(path));if(!el?.isConnected||!values||!Object.keys(values).length)return false;
    const css=getComputedStyle(el),clean=value=>String(value).replace(/[\s"']/g,"").toLowerCase();
    return Object.entries(values).every(([name,value])=>{
      if(name==="text")return readLabel(labelNode(el))===value;
      if(name==="icon")return getComputedStyle(el,"::before").content===JSON.stringify(value+" ");
      if(name==="primary"||name==="accent")return el.localName==="body"&&clean(css.getPropertyValue(name==="primary"?"--pr":"--ac"))===clean(value);
      if(!["color","backgroundColor","fontSize","borderRadius","borderWidth","borderStyle","borderColor","boxShadow","padding","textAlign","fontFamily","flexDirection","gap","justifyContent"].includes(name))return false;
      const actual=css[name];
      if(["padding","fontSize","borderRadius","borderWidth","gap"].includes(name))return String(actual).split(/\s+/).every(part=>Number.parseFloat(part)===Number(value));
      if(name==="backgroundColor"&&value==="transparent")return clean(actual)==="rgba(0,0,0,0)"||clean(actual)==="transparent";
      if(name==="boxShadow"){const probe=document.createElement("div");probe.style.cssText="position:fixed;visibility:hidden;pointer-events:none;width:0;height:0";probe.style.boxShadow=value;document.body.append(probe);const expected=getComputedStyle(probe).boxShadow;probe.remove();return clean(actual)===clean(expected)}
      if(["color","backgroundColor","borderColor"].includes(name)&&/^#[a-f0-9]{6}$/i.test(value))return clean(actual)==="rgb("+[1,3,5].map(at=>parseInt(value.slice(at,at+2),16)).join(",")+")";
      return clean(actual)===clean(value);
    });
  }
 const overlay=document.createElement("style");
 overlay.textContent="[data-gms-target]{outline:2px solid #5389f0!important;outline-offset:-2px!important}";
 document.head.append(overlay);
 function pick(el) {
   if(!el || !(el instanceof HTMLElement || typeof SVGElement!=="undefined"&&el instanceof SVGElement) || el===document.documentElement) return;
   // Selection is provisional until the parent accepts discarding pending edits.
   // Its idle message cancels accepted changes; design-restore preserves a declined change.
   if(active) active.removeAttribute("data-gms-target");
   active=el; active.setAttribute("data-gms-target","");pulse?.(el,"select");
   parent.postMessage({gm:"design-pick",path:nodePath(el),...describe(el)},"*");
 }
 window.addEventListener("click",e=>{
   if(!selecting) return;
   e.preventDefault(); e.stopImmediatePropagation(); pick(elementSubject(e.target)||e.target);
 },true);
 window.addEventListener("message",e=>{
   if(e.source!==parent || !e.data) return;
    if(e.data.gm==="design-activity"){activity?.update(e.data);return}
    if(e.data.gm==="design-clear"){activity?.invalidate();if(active){active.removeAttribute("data-gms-target");active=null}}
    if(e.data.gm==="design-mode") {selecting=e.data.selecting;if(!selecting){activity?.invalidate();if(active)active.removeAttribute("data-gms-target")}}
   if(e.data.gm==="design-export")parent.postMessage({gm:"design-vectors",snapshot:vectors()},"*");
   if(e.data.gm==="design-restore"){const el=document.querySelector(selector(e.data.path));if(active)active.removeAttribute("data-gms-target");active=el;el?.setAttribute("data-gms-target","")}
   if(e.data.gm==="design-page")pick(document.body);
   if(e.data.gm==="design-tools-select")pick(resolve(e.data.path));
   if(e.data.gm==="design-sections"){
     const nodes=[...document.querySelectorAll("main, header, nav, section, article, aside, footer, form, [role=tabpanel], [data-scene]")]
       .filter(el=>el.getClientRects().length&&getComputedStyle(el).visibility!=="hidden").slice(0,80);
     parent.postMessage({gm:"design-sections",sections:nodes.map(el=>({path:nodePath(el),tag:el.localName,label:(el.getAttribute("aria-label")||el.querySelector("h1,h2,h3,h4")?.textContent||el.id||el.localName).trim().slice(0,70)}))},"*");
   }
   if(e.data.gm==="design-section"){
     const el=document.querySelector(selector(e.data.path));
     el?.scrollIntoView({block:"start"});
     if(el)pick(el);
   }
   if(e.data.gm==="design-parent" && active?.isConnected) pick(active.parentElement);
    if(e.data.gm==="design-rules"){
      const operation=e.data.activity;
      if(operation&&!activity?.canApply(operation)){activity?.complete({...operation,ok:false,error:"Seçili öğe değişti. Yeniden seç ve dene."});return}
      rules=e.data.rules;
      try{render();if(operation)activity?.verify({...operation,error:"Değişiklik tuvalde doğrulanamadı. Öğeyi yeniden seç ve dene."},()=>applied(operation.path,operation.values))}
      catch(error){if(operation)activity?.complete({...operation,ok:false,error:"Değişiklik uygulanamadı. Öğeyi yeniden seç ve dene."});else throw error}
    }
 });
}
const designMarker=/\n<!-- gitmapp-design:v1 --><script type="application\/json" data-gms-rules>([^<]*)<\/script><script>[\s\S]*?<\/script><!-- \/gitmapp-design -->/;
function readDesign(source) {
 const match=source.match(designMarker);
 if(match) {try {const rules=JSON.parse(match[1]);if(Array.isArray(rules)&&rules.every(r=>validTarget(r?.path)&&r.values&&typeof r.values==="object"&&Object.values(r.values).every(v=>typeof v==="string"||typeof v==="number"))) return {base:source.replace(designMarker,""),rules}} catch {}}
 return {base:source,rules:[]};
}
// Önizleme çerçeveleri güvenlik için ayrı (opak) kökende çalışır; orada localStorage erişimi hata fırlatır ve
// veriyi localStorage'da tutan uygulamalar boş ekran gösterir. Yalnızca önizlemede bellek içi bir depo eklenir.
const STORE_SHIM='<script data-gm-shim>(function(){addEventListener("error",function(e){var t=e.target;if(!t||t.tagName!=="IMG"||t.dataset.gmFb)return;t.dataset.gmFb=1;var a=(t.getAttribute("alt")||"Görsel").replace(/[<>&"]/g,"").slice(0,40);t.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent("<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'800\' height=\'500\'><defs><linearGradient id=\'g\' x1=\'0\' y1=\'0\' x2=\'1\' y2=\'1\'><stop offset=\'0\' stop-color=\'#6d5dfc\'/><stop offset=\'1\' stop-color=\'#ec4899\'/></linearGradient></defs><rect width=\'800\' height=\'500\' fill=\'url(#g)\'/><text x=\'400\' y=\'260\' font-family=\'sans-serif\' font-size=\'34\' fill=\'white\' text-anchor=\'middle\' opacity=\'.9\'>"+a+"</text></svg>");t.style.objectFit="cover"},true);})();(function(){function mk(){var d={};return{getItem:function(k){return Object.prototype.hasOwnProperty.call(d,k)?d[k]:null},setItem:function(k,v){d[k]=String(v)},removeItem:function(k){delete d[k]},clear:function(){d={}},key:function(i){return Object.keys(d)[i]||null},get length(){return Object.keys(d).length}}}["localStorage","sessionStorage"].forEach(function(n){try{window[n].getItem("_")}catch(e){try{Object.defineProperty(window,n,{value:mk(),configurable:true})}catch(_){}}})})();<\/script>';
// v5.18 — Tasarım ajanı: önizlemede çalışan denetim (kayda girmez) ve tasarım sistemi çıkarımı
function inspectPreviewQuality(revision){
 const errors=new Set();let resourceErrors=0,settled=false;
 function remember(message){if(errors.size<5)errors.add(message);}
 addEventListener("error",event=>{
  const el=event.target;
  if(el&&el!==window&&el.tagName){
   resourceErrors=Math.min(resourceErrors+1,999);
   return;
  }
  remember(String(event.message||"Hata").slice(0,160)+(event.lineno?" (satır "+event.lineno+")":""));
 },true);
 addEventListener("unhandledrejection",event=>remember("Yakalanmamış hata: "+String(event.reason?.message||event.reason).slice(0,140)));

 function rgb(color){
  const channels=/^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)$/.exec(color);
  return channels?[+channels[1],+channels[2],+channels[3],channels[4]===undefined?1:+channels[4]]:null;
 }
 function composite(foreground,background){
  const alpha=foreground[3];
  return background.map((channel,i)=>foreground[i]*alpha+channel*(1-alpha));
 }
 function luminance(color){
  const [r,g,b]=color.map(value=>{
   const channel=value/255;
   return channel<=0.04045?channel/12.92:((channel+0.055)/1.055)**2.4;
  });
  return 0.2126*r+0.7152*g+0.0722*b;
 }
 function run(){
  if(testingOption)return;
  const body=document.body,width=innerWidth,height=innerHeight;
  if(!width||!height)return;
  const issues=[];
  const scheme=window.matchMedia?.("(prefers-color-scheme: dark)").matches?"dark":"light";
  const pageTheme=document.documentElement?.getAttribute?.("data-theme");
  const report={gm:"qa",revision,w:width,h:height,scheme,theme:["dark","light"].includes(pageTheme)?pageTheme:"",settled,errors:[...errors],issues};
  if(!body){
   issues.push({k:"bos",t:"Sayfa gövdesi yok"});parent.postMessage(report,"*");
   return;
  }
  // Resolve uniform sRGB backgrounds from back to front. Images, gradients and
  // blended or translucent element groups need a rendered-image assessment.
  const computed=new WeakMap(), backgrounds=new WeakMap(), uncertain=new WeakMap();
  function style(el){
   if(!computed.has(el))computed.set(el,getComputedStyle(el));
   return computed.get(el);
  }
  function uncertainLayer(el){
   if(!el)return false;
   if(uncertain.has(el))return uncertain.get(el);
   const css=style(el);
   const bgColor=rgb(css.backgroundColor);
   const transparentBlur=css.backdropFilter&&css.backdropFilter!=="none"&&(!bgColor||bgColor[3]<0.5);
   const result=+css.opacity!==1||css.mixBlendMode!=="normal"||css.filter!=="none"||
    transparentBlur||uncertainLayer(el.parentElement);
   uncertain.set(el,result);
   return result;
  }
  function background(el){
   if(!el)return style(document.documentElement).colorScheme.includes("dark")?null:[255,255,255];
   if(backgrounds.has(el))return backgrounds.get(el);
   const css=style(el), color=rgb(css.backgroundColor);
   let result=null;
   if(css.backgroundImage==="none"&&color){
    if(color[3]===1)result=color.slice(0,3);
    else{
     const below=background(el.parentElement);
     if(below)result=composite(color,below);
    }
   }
   backgrounds.set(el,result);
   return result;
  }
  function contrast(el,css){
   if(uncertainLayer(el))return null;
   const bg=background(el),fg=rgb(css.color);
   if(!bg||!fg||fg[3]===0)return null;
   const a=luminance(bg),b=luminance(composite(fg,bg));
   return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);
  }

  let visible=0,small=0,brokenImages=0;
  const low=new Map();
  for(const el of body.querySelectorAll("*")){
   const rect=el.getBoundingClientRect();
   if(rect.width<2||rect.height<2)continue;
   const css=style(el);
   if(css.visibility!=="visible"||+css.opacity===0)continue;
   const text=Array.from(el.childNodes).filter(node=>node.nodeType===3).map(node=>node.textContent).join(" ").trim();
   const media=/^(IMG|SVG|CANVAS|VIDEO|INPUT|TEXTAREA|SELECT|BUTTON)$/i.test(el.tagName);
   if((text||media)&&rect.bottom>0&&rect.top<height&&rect.right>0&&rect.left<width)visible++;
   if(text){
    const size=parseFloat(css.fontSize),bold=parseFloat(css.fontWeight)>=700;
    if(size&&size<11)small++;
    if(low.size<4&&!el.closest(':disabled,[aria-disabled="true"],[inert]')){
     const minimum=size>=24||(bold&&size>=56/3)?3:4.5;
     const ratio=contrast(el,css);
     if(ratio!==null&&ratio<minimum){
      const label=text.replace(/\s+/g," ").slice(0,45);
      if(!low.has(label))low.set(label,"“"+label+"” · "+ratio.toFixed(2).replace(".",",")+":1 (en az "+String(minimum).replace(".",",")+":1)");
     }
    }
   }
   if(el.tagName==="IMG"&&el.complete&&el.naturalWidth===0)brokenImages++;
  }

  if(!visible)issues.push({k:"bos",t:"Görünür alanda içerik bulunamadı"});
  if(document.documentElement.scrollWidth>width+4)issues.push({k:"tasma",t:"Yatay taşma: sayfa ekran genişliğini "+(document.documentElement.scrollWidth-width)+" px aşıyor"});
  if(small>4)issues.push({k:"yazi",t:small+" metin 11 px'ten küçük; okunması zor"});
  if(low.size)issues.push({k:"kontrast",t:"Düşük metin kontrastı · "+[...low.values()].join(" · ")});
  if(brokenImages)issues.push({k:"gorsel",t:brokenImages+" görsel yüklenemedi"});
  if(resourceErrors)issues.push({k:"kaynak",t:resourceErrors+" kaynak yükleme hatası"});
  report.screens=Array.from(document.querySelectorAll("h1,h2,h3,nav a,nav button")).filter(el=>el.getClientRects().length).slice(0,12).map(el=>el.textContent.trim().slice(0,70));
  parent.postMessage(report,"*");
 }
 let timer,testingOption=false;
 function schedule(){
  clearTimeout(timer);
  timer=setTimeout(run,160);
 }
 const documentId=revision;
 addEventListener("message",event=>{
  const data=event.data;
  if(event.source!==parent||!data)return;
  if(data.gm==="element-tools-option"||data.gm==="element-tools-dismiss"){
   const wasTesting=testingOption;
   testingOption=data.gm==="element-tools-option"&&!!data.value;
   if(wasTesting&&!testingOption)schedule();
   return;
  }
  if(data.gm!=="qa-run")return;
  if(typeof data.revision==="string"){
   if(data.documentId!==documentId)return;
   revision=data.revision;
  }
  schedule();
 });
 addEventListener("load",()=>{
  run();
  setTimeout(()=>{settled=true;run()},1400);
  document.addEventListener("click",schedule);
  document.addEventListener("change",schedule);
  addEventListener("resize",schedule);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change",schedule);
  const observer=new MutationObserver(schedule);
  observer.observe(document.documentElement,{attributes:true});
  if(document.body)observer.observe(document.body,{attributes:true});
 },{once:true});
}
const QA_SCRIPT=revision=>'<script data-gm-qa>('+inspectPreviewQuality.toString()+')('+JSON.stringify(revision||"").replace(/</g,"\\u003c")+');<\/script>';
const QA_STYLE=`<style data-gm-sb>html{scrollbar-width:thin;scrollbar-color:rgba(128,128,128,.4) transparent}::-webkit-scrollbar{width:6px;height:6px;background:transparent}::-webkit-scrollbar-track{background:transparent}::-webkit-scrollbar-thumb{background:rgba(128,128,128,.4);border-radius:6px}::-webkit-scrollbar-corner{background:transparent}</style>`;

/* ---------- v5.65 Çıktı koruması: bozuk/yarım HTML çalışan sayfanın yerine geçmez ---------- */
const GM_INTERNAL=/picker-mode|data-gms-(?:hover|selected)|data-gm-drop|gm-drop-l|previewPicker|stageDrop|gm:"select"|data-gm-qa|data-gm-clipboard/;
function stripInternal(h){h=String(h||"");if(!GM_INTERNAL.test(h))return h;
 return h.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,m=>GM_INTERNAL.test(m)?"":m).replace(/<style\b[^>]*data-gm-qa[^>]*>[\s\S]*?<\/style>/gi,"").replace(/\sdata-gms-(?:hover|selected)(?:="[^"]*")?/g,"").replace(/\sdata-gm-drop(?:="[^"]*")?/g,"")}
const AUTO_HEAL_IMG_ERR="this.onerror=null;this.src='data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22640%22 height=%22400%22><rect width=%22100%25%22 height=%22100%25%22 fill=%22%231e293b%22/></svg>'";
function autoHealPreviewHtml(rawHtml,opts={}){
 let h=String(rawHtml||"");
 if(!h.trim())return {html:h,healed:[]};
 const healed=[];
 if(/<head\b[^>]*>/i.test(h)&&!/<meta\b[^>]*name\s*=\s*["']viewport["']/i.test(h)){
  h=h.replace(/<head\b([^>]*)>/i,'<head$1>\n<meta name="viewport" content="width=device-width, initial-scale=1"/>');
  healed.push("Mobil görünüm etiketi eklendi");
 }
 if(/<head\b[^>]*>/i.test(h)&&!/<title\b[^>]*>[\s\S]*?\S[\s\S]*?<\/title>/i.test(h)){
  h=h.replace(/<head\b([^>]*)>/i,'<head$1>\n<title>Gitmapp Uygulaması</title>');
  healed.push("Sayfa başlığı eklendi");
 }
 const needsOverflow=!!opts?.overflow||/(?:width|min-width)\s*:\s*(?:1[0-9]{3}|[2-9]\d{3,})px/i.test(h);
 if(needsOverflow&&/<\/head>/i.test(h)&&!/data-gm-heal-overflow/i.test(h)){
  h=h.replace(/<\/head>/i,'<style data-gm-heal-overflow="1">html,body{max-width:100%;overflow-x:clip}img,svg,video,canvas{max-width:100%}</style>\n</head>');
  healed.push("Yatay taşma önlendi");
 }
 let btnFixed=0;
 h=h.replace(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi,(full,attrs,inner)=>{
  if(/\b(?:aria-label|aria-labelledby|title)\s*=/i.test(attrs))return full;
  const txt=String(inner||"").replace(/<[^>]+>/g,"").trim();
  if(txt.length>=2)return full;
  btnFixed++;
  return `<button${attrs} aria-label="Eylem">${inner}</button>`;
 });
 if(btnFixed)healed.push(btnFixed+" düğmeye erişilebilirlik etiketi eklendi");
 let imgFixed=0;
 h=h.replace(/<img\b([^>]*)>/gi,(full,attrs)=>{
  if(!/\bsrc\s*=/i.test(attrs)||/^(?:data:|blob:)/i.test((attrs.match(/\bsrc\s*=\s*["']([^"']+)/i)||[])[1]||""))return full;
  let next=attrs,touched=false;
  if(!/\balt\s*=/i.test(next)){next+=' alt="Görsel"';touched=true}
  if(!/\bonerror\s*=/i.test(next)){next+=` onerror="${AUTO_HEAL_IMG_ERR}"`;touched=true}
  if(touched)imgFixed++;
  return `<img${next}>`;
 });
 if(imgFixed)healed.push(imgFixed+" görsele yedek koruma eklendi");
 h=h.replace(/<a\b([^>]*)\bhref\s*=\s*["']\s*javascript:[^"']*["']([^>]*)>/gi,(full,a,b)=>{healed.push("Geçersiz bağlantı onarıldı");return `<a${a} href="#icerik"${b}>`});
 return {html:h,healed};
}
function replaceHtmlImageUrl(rawHtml,target,replacementSrc,oldUrlHint=""){
 let h=String(rawHtml||"");
 if(!h||!replacementSrc)return h;
 const oldUrl=String(oldUrlHint||target?.image||target?.src||"").trim();
 if(oldUrl&&oldUrl.length>4){
  const escRe=oldUrl.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const direct=new RegExp(escRe,"g");
  if(direct.test(h))return h.replace(direct,()=>replacementSrc);
 }
 if(typeof DOMParser!=="undefined"&&target?.path){
  try{
   const doc=new DOMParser().parseFromString(h,"text/html");
   let node=doc.body;
   for(const step of (Array.isArray(target.path)?target.path:[])){
    if(!node)break;
    if(step?.id){
     const byId=doc.getElementById(step.id);
     if(byId){node=byId;continue}
    }
    const idx=Math.max(1,Number(step?.index||1))-1;
    const tag=String(step?.tag||"").toLowerCase();
    const sibs=[...node.children].filter(el=>!tag||el.tagName.toLowerCase()===tag);
    node=sibs[idx]||node.children[idx]||null;
   }
   if(node){
    if(node.tagName==="IMG"){
     node.removeAttribute("srcset");
     node.setAttribute("src",replacementSrc);
    }else{
     const img=node.querySelector?.("img");
     if(img){img.removeAttribute("srcset");img.setAttribute("src",replacementSrc)}
     else{node.style.backgroundImage=`url("${replacementSrc.replace(/"/g,"%22")}")`;if(!node.style.backgroundSize)node.style.backgroundSize="cover"}
    }
    const hasDoctype=/<!doctype\s+html/i.test(h);
    return (hasDoctype?"<!doctype html>\n":"")+doc.documentElement.outerHTML;
   }
  }catch{}
 }
 return h;
}
if(typeof window!=="undefined")window.GitmappReplaceImageInHtml=replaceHtmlImageUrl;
function htmlShape(h){const t=String(h||"").trim(),c=(re)=>(t.match(re)||[]).length;
 return {closed:/<\/html>\s*$/i.test(t)||/<\/body>\s*(<\/html>)?\s*$/i.test(t),balanced:c(/<script\b/gi)===c(/<\/script>/gi)&&c(/<style\b/gi)===c(/<\/style>/gi)&&c(/<textarea\b/gi)===c(/<\/textarea>/gi)&&c(/<!--/g)<=c(/-->/g)}}
const WHOLE_PROJECT_ASK_RE=/(?:(?:uygulamaya|web\s*sayfasına|web\s*sitesine|panele|yazılıma|projeye|oyuna)\s*(?:çevir|dönüştür|uyarla)|(?:bu|yakalanan|önizlemedeki|referans|aynı)\s+(?:tasarım[ıi]?|stilleri|stili|şablonu|görünümü|renkleri|özellikleri)[\s\S]{0,180}\b(?:yap|yapalım|oluştur|tasarla|kur|hazırla|uygula|çevir|dönüştür|uyarla|kullanacağız|kullancağız|olsun)\b|(?:web\s*sitesi|web\s*yazılım[ıi]?|internet\s*sitesi|uygulama(?:sı|yı)?|takip\s+uygulama(?:sı|yı)?|yönetici\s+paneli|yönetim\s+paneli|admin\s+paneli|müşteri\s+listesi|crm|erp|dashboard|portal[ıi]?|backend|veritaban[ıi])\s*(?:yap|yapalım|oluştur|tasarla|kur|hazırla|uygula|olsun|istiyorum|kullanacağız|kullancağız)|(?:turiz[mn]|acente(?:si)?|emlak|gayrimenkul|otel|klinik|hastane|restoran|kafe|e-?ticaret|mağaza|sigorta|hukuk|okul|kurs|spor\s*salonu|güzellik|oto\s*galeri|kiralama|hamilelik|hamile|gebelik|anne|bebek|diyet|fitness|bütçe|stok|muhasebe|oyun|mario|platform|3\s*boyutlu|3d)[\s\S]{0,160}\b(?:sitesi|uygulaması|uygulamayı|paneli|yazılımı|oyunu|yap|oluştur|tasarla|kur|hazırla|olsun)\b|bu\s+uygulama\s+ile\s+ilgili\s+.{3,80}\b(?:uygulama|takip|site|oyun|panel))/iu;
const isWholeProjectBuildAsk=t=>WHOLE_PROJECT_ASK_RE.test(String(t||"").trim())&&!/^CSS\s*seçici:/i.test(String(t||"").trim());
function inferCapturedTargetKind(t){const s=String(t||"").trim();if(!s)return null;if(/(?:\boyun\b|\bmario\b|platform\s*oyun|3\s*boyutlu|\b3d\b|arcade|bulmaca|oyuna\s*(?:çevir|dönüştür|uyarla))/iu.test(s)&&!/(?:oyun\s*mağazası|3d\s*yazıcı)/iu.test(s))return "game";if(/(?:web\s*(?:sitesi|sayfası)\s*(?:yap|oluştur|tasarla|kur|hazırla)|web\s*sayfasına\s*(?:çevir|uyarla)|(?:emlak|turiz[mn]|acente(?:si)?|otel|klinik|restoran|kurumsal)\s*sitesi)/iu.test(s)&&!/(?:yönetici\s+paneli|yönetim\s+paneli|müşteri\s+listesi)/iu.test(s))return "site";if(/(?:yönetici\s+paneli|yönetim\s+paneli|admin\s+paneli|müşteri\s+listesi|görevler\s*,?\s*raporlar|crm|erp|dashboard|web\s*yazılım[ıi]?|uygulamaya\s*çevir|hamilelik|gebelik|\buygulama(?:sı|yı)?\b[\s\S]{0,120}\b(?:yap|olsun|kur|tasarla|uygula)\b)/iu.test(s))return "app";return null}
function htmlGuard(next,prev,ask,allowFreshRebuild=false){const h=stripInternal(next);if(!h||h.trim().length<200)return {ok:false,why:"yanıt boş ya da çok kısa geldi"};
 const sh=htmlShape(h);if(!sh.closed)return {ok:false,why:"yanıt yarıda kesilmiş (sayfa kapanış etiketleri yok)",html:h};
 if(!sh.balanced)return {ok:false,why:"kod yapısı bozuk (kapanmamış betik ya da stil bloğu)",html:h};
 let doc;try{doc=new DOMParser().parseFromString(h,"text/html")}catch(e){return {ok:true,html:h}}
 const b=doc.body;if(b){const c=b.cloneNode(true);c.querySelectorAll("script,style,pre,code,noscript,template,svg").forEach(x=>x.remove());const txt=c.textContent||"";
  const code=(txt.match(/\b(?:const|let|var)\s+[A-Za-z_$][\w$]*\s*=|document\.(?:getElementById|querySelector|querySelectorAll|documentElement|createElement)\b|window\.addEventListener\b|\.(?:addEventListener|setAttribute)\s*\(|localStorage\.(?:get|set|remove)Item\s*\(|\bfunction\s*[A-Za-z_$]?[\w$]*\s*\([^)]{0,80}\)\s*\{|\}\s*\)\s*\(\s*\)\s*;|\}\s*\)\s*;|=>\s*\{/g)||[]).length;
  const hasDomOrIife=/document\.(?:getElementById|querySelector|documentElement)|addEventListener\s*\(|\}\s*\)\s*\(\s*\)\s*;|localStorage\.(?:get|set)Item/.test(txt);
  if(code>=5||(code>=3&&hasDomOrIife&&code*24>txt.replace(/\s+/g,"").length*0.04))return {ok:false,why:"kod sayfaya yazı olarak sızmış",html:h};
  if(!b.querySelector("*")&&txt.trim().length<20&&!/<script/i.test(h))return {ok:false,why:"ekran boş görünüyor",html:h}}
 const freshFromCapture=(allowFreshRebuild||/data-gm-(?:dna-tokens|fullpage|rehydrate|multipage-router)=/i.test(prev||"")||isWholeProjectBuildAsk(ask))&&isWholeProjectBuildAsk(ask)&&h.length>=1600;
 if(!freshFromCapture&&prev&&prev.length>8000&&h.length<prev.length*0.35&&!/sadeleştir|kısalt|baştan|sıfırdan|yeniden yaz|kaldır|sil|temizle/i.test(ask||""))return {ok:false,why:"sayfanın büyük kısmı silinmiş ("+Math.round(prev.length/1024)+" KB → "+Math.round(h.length/1024)+" KB)",html:h};
 return {ok:true,html:h}}
// Önizleme: bozuk belgeye eklenen yardımcı betikler yazı olarak görünmesin
const _norm={k:"",v:""};
const atBodyEnd=(h,extra)=>{const i=h.search(/<\/body>(?![\s\S]*<\/body>)/i);return i<0?h+extra:h.slice(0,i)+extra+h.slice(i)};
function frameDoc(h,extra){if(!extra)return h;const sh=htmlShape(h);if(sh.closed&&sh.balanced)return atBodyEnd(h,extra);
 if(_norm.k!==h){try{const d=new DOMParser().parseFromString(h,"text/html");_norm.k=h;_norm.v="<!doctype html>"+d.documentElement.outerHTML}catch(e){_norm.k=h;_norm.v=h}}
 return atBodyEnd(_norm.v,extra)}
function withQA(h,revision){if(!h||h.includes("data-gm-qa"))return h;const m=/<head[^>]*>/i.exec(h);const script=QA_STYLE+QA_SCRIPT(revision);return m?h.slice(0,m.index+m[0].length)+script+h.slice(m.index+m[0].length):script+h}
function previewAuditProblems(report){return report?[...report.errors.map(text=>"JavaScript hatası: "+text),...report.issues.map(item=>item.t)]:[]}
function previewAuditMatches(before,after){return after?.settled&&before.w===after.w&&before.h===after.h&&before.scheme===after.scheme&&before.theme===after.theme}
function previewAuditLabel(measurement){return `${measurement.w} × ${measurement.h} px · Önce ${measurement.before}, sonra ${measurement.after} bulgu`}
function designTokens(h){
 h=String(h||"");
 const out=[];
 const root=h.match(/:root\s*\{([^}]{0,3000})\}/)?.[1]||"";
 const tag=h.match(/<html\b[^>]*>/i)?.[0]||"";
 const variant=tag.match(/\bdata-gm-template-theme="([a-z-]+)"/)?.[1];
 const mode=tag.match(/\bdata-gm-initial-mode="(light|dark)"/)?.[1];
 const custom=variant&&TPL_THEMES.get(variant);
 const theme=custom?`--pr:${custom.primary};--ac:${custom.accent};--bg:${custom.background};--sf:${custom.surface};--tx:${custom.text};--ln:${custom.line}`
  :variant?new RegExp(':root\\[data-gm-template-theme="'+variant+'"\\]\\s*\\{([^}]+)\\}').exec(h)?.[1]||"":"";
 const overrides=mode==="dark"&&!h.includes('id="th"')?
  h.match(/html\[data-gm-mode=dark\]:not\(\[data-gm-native\]\)\{([^}]+)\}/)?.[1]||"":"";
 if(variant)out.push("aktif şablon teması: "+variant);
 if(mode)out.push("başlangıç görünümü: "+(mode==="dark"?"koyu":"açık"));
 const variables=new Map();
 for(const line of (root+";"+theme+";"+overrides).match(/--[\w-]+\s*:\s*[^;]{1,60}/g)||[]){
  const normalized=line.replace(/\s+/g," ").trim(),key=normalized.split(":")[0].trim();
  variables.set(key,normalized);
 }
 out.push(...[...variables.values()].slice(0,24));
 const ff=h.match(/font-family\s*:\s*([^;}{]{3,90})/i);if(ff)out.push("font-family: "+ff[1].trim());
 const rads={};(h.match(/border-radius\s*:\s*(\d+px)/gi)||[]).forEach(x=>{const k=x.split(":")[1].trim();rads[k]=(rads[k]||0)+1});const rad=Object.entries(rads).sort((a,b)=>b[1]-a[1])[0];if(rad)out.push("ana köşe yuvarlaklığı: "+rad[0]);
 return out.join("; ").slice(0,1400)}
// v5.59 — Önizlemede bağlantılar: srcdoc çerçevesi üst sayfanın adresini temel aldığı için "#bolum" bağlantısı Gitmapp'i çerçevenin içine açıyor (siyah ekran).
// Bu betik bağlantıları çerçeve içinde ele alır: # → kaydır/hash yönlendirme, dış bağlantı → yeni sekme, başka sayfa → bölüm varsa kaydır yoksa bilgi; formlar çerçeveyi boşaltmaz.
const LINK_SHIM=String.raw`<script data-gm-links>(function(){function note(t){var n=document.getElementById("gm-link-note");if(!n){n=document.createElement("div");n.id="gm-link-note";n.setAttribute("role","status");n.style.cssText="position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:2147483647;max-width:88vw;padding:9px 14px;border-radius:12px;background:rgba(20,20,20,.92);color:#fff;font:13px/1.4 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.35);pointer-events:none;transition:opacity .2s";document.documentElement.appendChild(n)}n.textContent=t;n.style.opacity="1";clearTimeout(n._t);n._t=setTimeout(function(){n.style.opacity="0"},2600)}
function goHash(h){var id=decodeURIComponent(h.slice(1));try{if(location.hash!==h){location.hash=h;return}}catch(x){}var t=id&&(document.getElementById(id)||document.getElementsByName(id)[0]);if(t)t.scrollIntoView({behavior:"smooth",block:"start"});else if(!id)scrollTo({top:0,behavior:"smooth"})}
document.addEventListener("click",function(e){if(e.defaultPrevented||e.button>0)return;var a=e.target&&e.target.closest&&e.target.closest("a[href]");if(!a)return;var h=(a.getAttribute("href")||"").trim();if(!h||/^javascript:/i.test(h))return;
 if(h.charAt(0)==="#"){e.preventDefault();goHash(h);return}
 if(/^(mailto:|tel:|sms:|whatsapp:)/i.test(h)){e.preventDefault();try{window.open(h,"_blank")}catch(x){}return}
 if(/^(https?:)?\/\//i.test(h)){e.preventDefault();try{window.open(h,"_blank","noopener")}catch(x){}note("Dış bağlantı yeni sekmede açıldı");return}
 e.preventDefault();var base=h.split(/[?#]/)[0].replace(/^\.?\//,"").replace(/\.html?$/i,"").toLowerCase();var frag=h.indexOf("#")>=0?h.slice(h.indexOf("#")):"";
 if(frag&&frag.length>1){goHash(frag);return}
 var t=base&&(document.getElementById(base)||document.querySelector('[data-page="'+base+'"],[data-route="'+base+'"],[data-view="'+base+'"]'));
 if(t){t.scrollIntoView({behavior:"smooth",block:"start"});return}
 if(!base){scrollTo({top:0,behavior:"smooth"});return}
 note("“"+h+"” ayrı bir sayfa; bu uygulamada henüz yok");try{parent.postMessage({gm:"link",href:h},"*")}catch(x){}},false);
addEventListener("submit",function(e){if(e.defaultPrevented)return;var f=e.target;if(f&&f.getAttribute&&/^(https?:)?\/\//i.test(f.getAttribute("action")||""))return;e.preventDefault();note("Form gönderildi (önizleme)")},false)})()`+"<"+"/script>";
// v6.1 — Önizlemede Gitmapp Yapay Zekâ: uygulama window.GitmappAI'yi çağırır, istek Stüdyo üzerinden kullanıcının hesabıyla gider
const GMAI_SHIM="<script data-gm-ai>"+String.raw`(function(){if(window.GitmappAI)return;var call=function(op,b){return new Promise(function(ok,bad){var id=Math.random().toString(36).slice(2);function h(e){var d=e.data;if(!d||d.gm!=="gmai-res"||d.id!==id)return;removeEventListener("message",h);d.ok?ok(d.data):bad(new Error(d.error||"Yapay zekâ yanıt vermedi"))}addEventListener("message",h);try{parent.postMessage({gm:"gmai",id:id,op:op,body:b},"*")}catch(x){removeEventListener("message",h);bad(x)}})};
function norm(v){return typeof v==="string"?v:JSON.stringify(v)}
window.GitmappAI={
 chat:function(input,o){o=o||{};var m=typeof input==="string"?[{role:"user",content:input}]:(input||[]).map(function(x){return {role:x.role==="assistant"?"assistant":"user",content:norm(x.content)}});return call("chat",{messages:m,system:o.system||""}).then(function(r){return r.reply})},
 summarize:function(text,o){o=o||{};return call("summarize",{text:norm(text),length:o.length||"kisa"}).then(function(r){return r.summary})},
 search:function(query,items,o){o=o||{};items=items||[];var keys=o.keys?[].concat(o.keys):null;var list=items.map(function(it,i){var t=typeof it==="string"?it:keys?keys.map(function(k){return it[k]}).join(" · "):JSON.stringify(it);return {i:i,t:String(t).slice(0,400)}});
  return call("search",{query:String(query||""),items:list,limit:o.limit||10}).then(function(r){return (r.results||[]).map(function(i){return items[i]}).filter(function(x){return x!==undefined})})}
};})();`+"<"+"/script>";
addEventListener("message",e=>{const d=e.data;if(!d||d.gm!=="gmai"||typeof d.id!=="string"||!e.source||!["chat","summarize","search"].includes(d.op))return;const src=e.source;
 const reply=(o)=>{try{src.postMessage({gm:"gmai-res",id:d.id,...o},"*")}catch(x){}};
 if(!API_ON||!LS.get("tok",null))return reply({ok:false,error:"Önizlemede yapay zekâyı denemek için giriş yap."});
 api("POST","/api/gmai/preview/"+d.op,d.body||{}).then(data=>reply({ok:true,data})).catch(err=>reply({ok:false,error:err.message}))});
// v9.50.6 — Önizlemede Gitmapp Yerleşik Arka Uç + Son Kullanıcı Auth: window.GitmappDB / window.GitmappBackend / window.GitmappAuth
// Oturum açıkken gerçek SQLite (/api/gmdb/preview/*) uçlarına gider; misafir/çevrimdışıysa yerel depolamaya düşer.
const GMDB_SHIM="<script data-gm-db>"+String.raw`(function(){if(window.GitmappDB&&window.GitmappDB.collection&&window.GitmappAuth&&window.GitmappOrg&&window.GitmappFn&&window.GitmappBilling&&window.GitmappStorage&&window.GitmappCron)return;
var TK="gm_prev_app_tok";var OK="gm_prev_app_org";var memTok="";var memOrg="";var listeners=[];var orgListeners=[];
function getTok(){try{return sessionStorage.getItem(TK)||memTok||""}catch(e){return memTok||""}}
function setTok(t){memTok=String(t||"");try{if(memTok)sessionStorage.setItem(TK,memTok);else sessionStorage.removeItem(TK)}catch(e){}}
function getOrg(){try{return sessionStorage.getItem(OK)||memOrg||""}catch(e){return memOrg||""}}
function setOrg(id){memOrg=String(id||"");try{if(memOrg)sessionStorage.setItem(OK,memOrg);else sessionStorage.removeItem(OK)}catch(e){}for(var i=0;i<orgListeners.length;i++){try{orgListeners[i](memOrg||null)}catch(e){}}}
function emit(u){for(var i=0;i<listeners.length;i++){try{listeners[i](u)}catch(e){}}}
function call(op,args){return new Promise(function(ok,bad){var id=Math.random().toString(36).slice(2);function h(e){var d=e.data;if(!d||d.gm!=="gmdb-res"||d.id!==id)return;removeEventListener("message",h);if(d.ok)ok(d.data);else{var err=new Error(d.error||"Veri işlemi tamamlanamadı");if(d.status)err.status=d.status;bad(err)}}addEventListener("message",h);try{parent.postMessage({gm:"gmdb",id:id,op:op,appToken:getTok(),args:args||{}},"*")}catch(x){removeEventListener("message",h);bad(x)}})}
var auth={
 mode:"preview",
 token:function(){return getTok()||null},
 register:function(input){input=input||{};return call("authRegister",{email:input.email||"",password:input.password||"",name:input.name||"",meta:input.meta}).then(function(r){if(r&&r.token)setTok(r.token);emit(r&&r.user||null);return r})},
 login:function(input){input=input||{};return call("authLogin",{email:input.email||"",password:input.password||""}).then(function(r){if(r&&r.token)setTok(r.token);emit(r&&r.user||null);return r})},
 me:function(){if(!getTok())return Promise.resolve(null);return call("authMe",{}).then(function(r){return (r&&r.user)||null}).catch(function(err){if(err&&err.status===401){setTok("");setOrg("");emit(null);return null}throw err})},
 updateProfile:function(patch){return call("authUpdate",patch||{}).then(function(r){var u=(r&&r.user)||null;emit(u);return u})},
 changePassword:function(input){input=input||{};return call("authChangePassword",{currentPassword:input.currentPassword||"",newPassword:input.newPassword||""}).then(function(r){if(r&&r.token)setTok(r.token);if(r&&r.user)emit(r.user);return r})},
 requestPasswordReset:function(email){return call("authResetRequest",{email:typeof email==="string"?email:(email&&email.email)||""})},
 confirmPasswordReset:function(input){input=input||{};return call("authResetConfirm",{email:input.email||"",code:input.code||"",newPassword:input.newPassword||""}).then(function(r){if(r&&r.token)setTok(r.token);if(r&&r.user)emit(r.user);return r})},
 logout:function(){return call("authLogout",{}).catch(function(){}).then(function(){setTok("");setOrg("");emit(null);return true})},
 onChange:function(fn){if(typeof fn!=="function")return function(){};listeners.push(fn);return function(){listeners=listeners.filter(function(x){return x!==fn})}}
};
var org={
 mode:"preview",
 active:function(){return getOrg()||null},
 setActive:function(orgId){setOrg(orgId||"");return getOrg()||null},
 list:function(){return call("orgList",{}).then(function(r){return (r&&r.orgs)||[]})},
 create:function(input){input=input||{};return call("orgCreate",{name:input.name||"",slug:input.slug,meta:input.meta}).then(function(r){if(r&&r.org&&r.org.id)setOrg(r.org.id);return r})},
 members:function(orgId){return call("orgMembers",{orgId:orgId||getOrg()}).then(function(r){return (r&&r.members)||[]})},
 invite:function(orgId,input){input=input||{};return call("orgInviteCreate",{orgId:orgId||getOrg(),email:input.email||"",role:input.role||"member",expiresHours:input.expiresHours})},
 invites:function(orgId){return call("orgInviteList",{orgId:orgId||getOrg()}).then(function(r){return (r&&r.invites)||[]})},
 revokeInvite:function(orgId,code){return call("orgInviteRevoke",{orgId:orgId||getOrg(),code:code||""})},
 acceptInvite:function(code){return call("orgInviteAccept",{code:String(code||"").trim()}).then(function(r){if(r&&r.org&&r.org.id)setOrg(r.org.id);return r})},
 updateMemberRole:function(orgId,userId,role){return call("orgMemberRole",{orgId:orgId||getOrg(),userId:userId||"",role:role||"member"})},
 removeMember:function(orgId,userId){return call("orgMemberRemove",{orgId:orgId||getOrg(),userId:userId||""})},
 onChange:function(fn){if(typeof fn!=="function")return function(){};orgListeners.push(fn);return function(){orgListeners=orgListeners.filter(function(x){return x!==fn})}}
};
var fn={
 mode:"preview",
 url:function(name){return "/_fn/"+encodeURIComponent(String(name||""))},
 call:function(name,body,opts){opts=opts||{};return call("fnCall",{name:String(name||""),body:body===undefined?{}:body,method:String(opts.method||"POST").toUpperCase(),orgId:opts.orgId||getOrg()||""})}
};
var billing={
 mode:"preview",
 plans:function(){return call("billingPlans",{}).then(function(r){return (r&&r.plans)||[]})},
 status:function(orgId){return call("billingStatus",{orgId:orgId||getOrg()||""})},
 checkout:function(planCode,opts){if(planCode&&typeof planCode==="object"){opts=planCode;planCode=opts.planCode||opts.plan||"";}opts=opts||{};return call("billingCheckout",{planCode:String(planCode||""),orgId:opts.orgId||getOrg()||"",provider:opts.provider||"test",successUrl:opts.successUrl||"",cancelUrl:opts.cancelUrl||""})},
 cancel:function(opts){opts=opts||{};return call("billingCancel",{orgId:opts.orgId||getOrg()||"",immediate:!!opts.immediate})}
};
var storage={
 mode:"preview",
 upload:function(fileOrObj,opts){
  opts=opts||{};
  if(typeof Blob!=="undefined"&&fileOrObj instanceof Blob){
   return new Promise(function(ok,bad){
    var fr=new FileReader();
    fr.onload=function(){var s=String(fr.result||"");var i=s.indexOf(",");var b64=i>=0?s.slice(i+1):s;call("storageUpload",{filename:opts.filename||fileOrObj.name||"dosya.bin",mimeType:opts.mimeType||fileOrObj.type||"application/octet-stream",dataBase64:b64,visibility:opts.visibility||(opts.orgId||getOrg()?"org":"private"),orgId:opts.orgId||getOrg()||""}).then(function(r){ok(r&&r.file||r)},bad)};
    fr.onerror=function(){bad(new Error("Dosya okunamadı"))};
    fr.readAsDataURL(fileOrObj);
   });
  }
  var obj=fileOrObj&&typeof fileOrObj==="object"?fileOrObj:{};
  return call("storageUpload",{filename:obj.filename||opts.filename||"dosya.bin",mimeType:obj.mimeType||opts.mimeType||"application/octet-stream",dataBase64:obj.dataBase64||obj.data||"",visibility:obj.visibility||opts.visibility||(obj.orgId||opts.orgId||getOrg()?"org":"private"),orgId:obj.orgId||opts.orgId||getOrg()||""}).then(function(r){return r&&r.file||r});
 },
 list:function(opts){opts=opts||{};return call("storageList",{orgId:opts.orgId||(opts.orgScoped?getOrg():""),mine:!!opts.mine}).then(function(r){return (r&&r.files)||[]})},
 url:function(id){return "/_files/"+encodeURIComponent(String(id||""))},
 signedUrl:function(id,opts){opts=opts||{};return call("storageSignedUrl",{id:String(id||""),orgId:opts.orgId||getOrg()||""})},
 remove:function(id,opts){opts=opts||{};return call("storageRemove",{id:String(id||""),orgId:opts.orgId||getOrg()||""})}
};
var cron={
 mode:"preview",
 jobs:function(orgId){return call("cronJobs",{orgId:orgId||getOrg()||""}).then(function(r){return (r&&r.jobs)||[]})},
 run:function(name,opts){opts=opts||{};return call("cronRun",{name:String(name||""),orgId:opts.orgId||getOrg()||""})},
 runs:function(opts){opts=opts||{};return call("cronRuns",{orgId:opts.orgId||getOrg()||""}).then(function(r){return (r&&r.runs)||[]})}
};
var api={
 mode:"preview",
 auth:auth,
 org:org,
 fn:fn,
 billing:billing,
 storage:storage,
 cron:cron,
 get:function(k){return call("kvGet",{key:String(k||"")}).then(function(r){return r?r.value:null})},
 set:function(k,v){return call("kvSet",{key:String(k||""),value:v}).then(function(){return true})},
 remove:function(k){return call("kvDelete",{key:String(k||"")}).then(function(r){return !!(r&&r.deleted)})},
 keys:function(){return call("kvKeys",{}).then(function(r){return (r&&r.keys)||[]})},
 collections:function(){return call("collections",{}).then(function(r){return (r&&r.collections)||[]})},
 collection:function(name,cOpts){
  cOpts=cOpts||{};
  var col=String(name||"");
  var mine=!!(cOpts.ownerOnly||cOpts.mine||/^(?:my_|private_)/i.test(col));
  var isOrg=!!(cOpts.orgId||cOpts.orgScoped||/^(?:org_|team_)/i.test(col));
  var fixedOrg=cOpts.orgId?String(cOpts.orgId):"";
  function oid(){return fixedOrg||(isOrg?getOrg():"")}
  return {
   list:function(opts){return call("list",{col:col,mine:mine,orgId:oid(),opts:opts||{}}).then(function(r){return (r&&r.items)||[]})},
   get:function(id){return call("get",{col:col,mine:mine,orgId:oid(),id:String(id||"")}).then(function(r){return (r&&r.item)||null})},
   create:function(data){return call("create",{col:col,mine:mine,orgId:oid(),data:data||{}}).then(function(r){return r&&r.item})},
   update:function(id,patch){return call("update",{col:col,mine:mine,orgId:oid(),id:String(id||""),data:patch||{}}).then(function(r){return r&&r.item})},
   remove:function(id){return call("remove",{col:col,mine:mine,orgId:oid(),id:String(id||"")}).then(function(r){return !!(r&&r.deleted)})},
   clear:function(){return call("clear",{col:col,mine:mine,orgId:oid()}).then(function(){return true})}
  };
 },
 privateCollection:function(name){return api.collection(name,{ownerOnly:true})},
 orgCollection:function(name,orgId){return api.collection(name,{orgScoped:true,orgId:orgId||undefined})}
};
window.GitmappAuth=auth;window.GitmappOrg=org;window.GitmappFn=fn;window.GitmappBilling=billing;window.GitmappStorage=storage;window.GitmappCron=cron;window.GitmappDB=api;window.GitmappBackend=api;})();`+"<"+"/script>";
const _gmdbLocalKey=s=>"gmPreviewDB:"+String(s||"draft").replace(/[^a-zA-Z0-9._:-]/g,"_").slice(0,64);
function _gmdbHttpErr(status,message){const e=new Error(message);e.status=status;return e}
function _gmdbLocalRun(scope,op,args,appToken){
 const base=_gmdbLocalKey(scope);
 const kv=LS.get(base+":kv",{})||{};
 const cols=LS.get(base+":cols",{})||{};
 const users=LS.get(base+":users",[])||[];
 const orgs=LS.get(base+":orgs",[])||[];
 const mems=LS.get(base+":orgMems",[])||[];
 const invs=LS.get(base+":orgInvs",[])||[];
 const rsts=LS.get(base+":resets",{})||{};
 const saveKv=()=>LS.set(base+":kv",kv);
 const saveCols=()=>LS.set(base+":cols",cols);
 const saveUsers=()=>LS.set(base+":users",users);
 const saveOrgs=()=>LS.set(base+":orgs",orgs);
 const saveMems=()=>LS.set(base+":orgMems",mems);
 const saveInvs=()=>LS.set(base+":orgInvs",invs);
 const saveRsts=()=>LS.set(base+":resets",rsts);
 const nowIso=()=>new Date().toISOString();
 const pubUser=u=>({id:u.id,email:u.email,name:u.name||"",role:u.role||"member",meta:u.meta||{},createdAt:u.createdAt,updatedAt:u.updatedAt});
 const curUser=appToken?users.find(u=>u.tok===appToken)||null:null;
 if(op==="authRegister"){
  const email=String(args.email||"").trim().toLowerCase(),pw=String(args.password||"");
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))throw _gmdbHttpErr(400,"Geçerli bir e-posta adresi girin");
  if(pw.length<6)throw _gmdbHttpErr(400,"Şifre en az 6 karakter olmalı");
  if(users.some(u=>u.email===email))throw _gmdbHttpErr(409,"Bu e-posta zaten kayıtlı");
  const ts=nowIso(),tok="loc_"+Math.random().toString(36).slice(2)+Date.now().toString(36);
  const u={id:"u_"+Math.random().toString(36).slice(2,12),email,name:String(args.name||"").slice(0,80),pw,role:"member",meta:(args.meta&&typeof args.meta==="object")?args.meta:{},tok,createdAt:ts,updatedAt:ts};
  users.push(u);saveUsers();return {token:tok,user:pubUser(u)};
 }
 if(op==="authLogin"){
  const email=String(args.email||"").trim().toLowerCase(),pw=String(args.password||"");
  const u=users.find(x=>x.email===email&&x.pw===pw);
  if(!u)throw _gmdbHttpErr(401,"E-posta veya şifre hatalı");
  u.tok="loc_"+Math.random().toString(36).slice(2)+Date.now().toString(36);saveUsers();return {token:u.tok,user:pubUser(u)};
 }
 if(op==="authMe"){if(!curUser)throw _gmdbHttpErr(401,"Geçersiz veya süresi dolmuş oturum");return {user:pubUser(curUser)}}
 if(op==="authUpdate"){if(!curUser)throw _gmdbHttpErr(401,"Geçersiz veya süresi dolmuş oturum");if(Object.hasOwn(args,"name"))curUser.name=String(args.name||"").slice(0,80);if(args.meta&&typeof args.meta==="object")curUser.meta=args.meta;curUser.updatedAt=nowIso();saveUsers();return {user:pubUser(curUser)}}
 if(op==="authChangePassword"){if(!curUser)throw _gmdbHttpErr(401,"Geçersiz veya süresi dolmuş oturum");if(curUser.pw!==String(args.currentPassword||""))throw _gmdbHttpErr(401,"Mevcut şifre hatalı");const np=String(args.newPassword||"");if(np.length<6)throw _gmdbHttpErr(400,"Yeni şifre en az 6 karakter olmalı");curUser.pw=np;curUser.tok="loc_"+Math.random().toString(36).slice(2)+Date.now().toString(36);curUser.updatedAt=nowIso();saveUsers();return {ok:true,token:curUser.tok,user:pubUser(curUser)}}
 if(op==="authResetRequest"){const em=String(args.email||"").trim().toLowerCase();const u=users.find(x=>x.email===em);if(!u)return {ok:true,expiresInSec:900};const code=Math.random().toString(16).slice(2,10).toUpperCase();rsts[em]={code,exp:Date.now()+900000};saveRsts();return {ok:true,expiresInSec:900,previewCode:code}}
 if(op==="authResetConfirm"){const em=String(args.email||"").trim().toLowerCase(),code=String(args.code||"").trim().toUpperCase(),np=String(args.newPassword||"");const u=users.find(x=>x.email===em);const r=rsts[em];if(!u||!r||r.code!==code||r.exp<Date.now())throw _gmdbHttpErr(400,"Sıfırlama kodu geçersiz veya süresi dolmuş");if(np.length<6)throw _gmdbHttpErr(400,"Yeni şifre en az 6 karakter olmalı");u.pw=np;u.tok="loc_"+Math.random().toString(36).slice(2)+Date.now().toString(36);delete rsts[em];saveRsts();saveUsers();return {ok:true,token:u.tok,user:pubUser(u)}}
 if(op==="authLogout"){if(curUser){curUser.tok="";saveUsers()}return {ok:true}}
 if(op.startsWith("org")){
  if(!curUser)throw _gmdbHttpErr(401,"Organizasyon işlemleri için uygulama hesabıyla giriş yapın");
  const memOf=oid=>mems.find(m=>m.orgId===oid&&m.userId===curUser.id)||null;
  if(op==="orgList")return {orgs:mems.filter(m=>m.userId===curUser.id).map(m=>{const o=orgs.find(x=>x.id===m.orgId);return o?{...o,role:m.role,memberCount:mems.filter(x=>x.orgId===o.id).length}:null}).filter(Boolean)};
  if(op==="orgCreate"){const name=String(args.name||"").trim().slice(0,80);if(name.length<2)throw _gmdbHttpErr(400,"Organizasyon adı en az 2 karakter olmalı");const ts=nowIso(),id="org_"+Math.random().toString(36).slice(2,12);const o={id,name,slug:name.toLowerCase().replace(/[^a-z0-9]+/g,"-"),ownerUserId:curUser.id,plan:"free",meta:args.meta||{},createdAt:ts,updatedAt:ts};orgs.push(o);mems.push({orgId:id,userId:curUser.id,role:"owner",createdAt:ts});saveOrgs();saveMems();return {org:{...o,role:"owner",memberCount:1},membership:{orgId:id,userId:curUser.id,role:"owner"}}}
  if(op==="orgInviteAccept"){const code=String(args.code||"").trim();const iv=invs.find(x=>x.code===code&&!x.usedBy);if(!iv)throw _gmdbHttpErr(404,"Davet bulunamadı");if(iv.email&&iv.email!==curUser.email)throw _gmdbHttpErr(403,"Bu davet farklı bir e-postaya tanımlanmış");if(mems.some(m=>m.orgId===iv.orgId&&m.userId===curUser.id))throw _gmdbHttpErr(409,"Zaten üyesiniz");iv.usedBy=curUser.id;mems.push({orgId:iv.orgId,userId:curUser.id,role:iv.role||"member",createdAt:nowIso()});saveInvs();saveMems();const o=orgs.find(x=>x.id===iv.orgId);return {org:{...o,role:iv.role||"member"},membership:{orgId:iv.orgId,userId:curUser.id,role:iv.role||"member"}}}
  const oid=String(args.orgId||"");const myMem=memOf(oid);
  if(!myMem)throw _gmdbHttpErr(403,"Bu organizasyonun üyesi değilsiniz");
  if(op==="orgMembers")return {members:mems.filter(m=>m.orgId===oid).map(m=>{const u=users.find(x=>x.id===m.userId)||{};return {userId:m.userId,email:u.email||"",name:u.name||"",role:m.role,createdAt:m.createdAt}})};
  if(op==="orgInviteList"){if(!["owner","admin"].includes(myMem.role))throw _gmdbHttpErr(403,"Yetkiniz yok");return {invites:invs.filter(x=>x.orgId===oid&&!x.usedBy)}}
  if(op==="orgInviteCreate"){if(!["owner","admin"].includes(myMem.role))throw _gmdbHttpErr(403,"Yetkiniz yok");const role=args.role==="admin"?"admin":"member";const code="inv_"+Math.random().toString(16).slice(2,14).padEnd(12,"0").slice(0,12);const iv={code,orgId:oid,email:String(args.email||"").trim().toLowerCase()||null,role,expiresAt:new Date(Date.now()+7*86400000).toISOString(),usedBy:""};invs.push(iv);saveInvs();return {invite:{code:iv.code,orgId:oid,email:iv.email,role,expiresAt:iv.expiresAt}}}
  if(op==="orgInviteRevoke"){if(!["owner","admin"].includes(myMem.role))throw _gmdbHttpErr(403,"Yetkiniz yok");const next=invs.filter(x=>!(x.orgId===oid&&x.code===args.code));LS.set(base+":orgInvs",next);return {ok:true,deleted:next.length!==invs.length}}
  if(op==="orgMemberRole"){if(!["owner","admin"].includes(myMem.role))throw _gmdbHttpErr(403,"Yetkiniz yok");const tm=mems.find(m=>m.orgId===oid&&m.userId===args.userId);if(!tm)throw _gmdbHttpErr(404,"Üye bulunamadı");if(myMem.role==="admin"&&(tm.role!=="member"||args.role!=="member"))throw _gmdbHttpErr(403,"Yetkiniz yok");tm.role=args.role;saveMems();return {ok:true,membership:{orgId:oid,userId:args.userId,role:tm.role}}}
  if(op==="orgMemberRemove"){const tm=mems.find(m=>m.orgId===oid&&m.userId===args.userId);if(!tm)throw _gmdbHttpErr(404,"Üye bulunamadı");if(args.userId!==curUser.id&&(myMem.role==="member"||(myMem.role==="admin"&&tm.role!=="member")))throw _gmdbHttpErr(403,"Yetkiniz yok");if(tm.role==="owner"&&mems.filter(m=>m.orgId===oid&&m.role==="owner").length<=1)throw _gmdbHttpErr(409,"Son sahip çıkarılamaz");LS.set(base+":orgMems",mems.filter(m=>!(m.orgId===oid&&m.userId===args.userId)));return {ok:true,removed:true}}
 }
 if(op==="fnCall")return {ok:true,simulated:true,route:String(args.name||""),echo:args.body??null};
 if(op==="billingPlans")return {plans:[{code:"free",name:"Başlangıç",priceCents:0,currency:"TRY",interval:"month",maxMembers:3,maxRecords:200,maxFnCallsDay:100,features:[]}]};
 if(op==="billingStatus")return {hasPlans:true,orgId:args.orgId||null,planCode:"free",usage:{members:1,records:0,fnCallsDay:0},limits:{maxMembers:3,maxRecords:200,maxFnCallsDay:100}};
 if(op==="billingCheckout")return {ok:true,provider:"test",status:"active",planCode:String(args.planCode||"pro")};
 if(op==="billingCancel")return {ok:true,status:"cancelled"};
 if(op==="storageList"){const fsList=LS.get(base+":files",[])||[];return {files:fsList,count:fsList.length}}
 if(op==="storageUpload"){const fsList=LS.get(base+":files",[])||[];const id="fil_"+Math.random().toString(16).slice(2,14).padEnd(12,"0").slice(0,12);const it={id,filename:String(args.filename||"dosya.bin").slice(0,120),mimeType:String(args.mimeType||"application/octet-stream"),sizeBytes:Math.round(String(args.dataBase64||"").length*0.75),visibility:String(args.visibility||"private"),orgId:args.orgId||null,ownerId:curUser?.id||null,url:"/_files/"+id,signedUrl:"/_files/"+id+"?sig=local",createdAt:Date.now()};fsList.unshift(it);LS.set(base+":files",fsList.slice(0,50));return {file:it}}
 if(op==="storageSignedUrl"){const id=String(args.id||"");return {url:"/_files/"+encodeURIComponent(id)+"?sig=local",token:"local",expiresAt:Date.now()+900000}}
 if(op==="storageRemove"){const fsList=LS.get(base+":files",[])||[];const next=fsList.filter(x=>x.id!==args.id);LS.set(base+":files",next);return {ok:true,deleted:next.length!==fsList.length}}
 if(op==="cronJobs")return {jobs:[]};
 if(op==="cronRun")return {ok:true,simulated:true,name:String(args.name||"")};
 if(op==="cronRuns")return {runs:[]};
 if(op==="kvKeys")return {keys:Object.keys(kv).map(k=>({k,updated:kv[k]?.updated||nowIso()}))};
 if(op==="kvGet")return kv[args.key]?{value:kv[args.key].value,updated:kv[args.key].updated}:null;
 if(op==="kvSet"){kv[args.key]={value:args.value??null,updated:nowIso()};saveKv();return {ok:true}}
 if(op==="kvDelete"){const had=Object.hasOwn(kv,args.key);delete kv[args.key];saveKv();return {ok:true,deleted:had}}
 if(op==="collections")return {collections:Object.keys(cols).map(name=>({name,count:(cols[name]||[]).length}))};
 const col=String(args.col||"");
 if(!/^[a-z][a-z0-9_-]{0,47}$/i.test(col))throw _gmdbHttpErr(400,"Geçersiz koleksiyon adı");
 const ownerOnly=!!(args.mine||/^(?:my_|private_)/i.test(col));
 const orgId=String(args.orgId||"").trim();
 const orgScoped=!!(orgId||/^(?:org_|team_)/i.test(col));
 const uid=curUser?.id||"";
 if(orgScoped){
  if(!uid)throw _gmdbHttpErr(401,"Organizasyon verisine erişmek için giriş yapın");
  const myMem=mems.find(m=>m.orgId===orgId&&m.userId===uid);
  if(!myMem)throw _gmdbHttpErr(403,"Bu organizasyonun üyesi değilsiniz");
 }
 if(ownerOnly&&!uid)throw _gmdbHttpErr(401,"Bu veriye erişmek için uygulama hesabıyla giriş yapın");
 const arr=Array.isArray(cols[col])?cols[col]:[];
 const myRole=orgScoped?(mems.find(m=>m.orgId===orgId&&m.userId===uid)?.role||"member"):"";
 const isPriv=myRole==="owner"||myRole==="admin";
 if(op==="list"){
  const where=args.opts?.where;
  let items=arr.filter(x=>(!orgScoped||x.orgId===orgId)&&(!ownerOnly||x.ownerId===uid));
  if(where&&typeof where==="object")items=items.filter(it=>Object.entries(where).every(([k,v])=>it[k]===v||String(it[k]??"")===String(v??"")));
  return {items:items.slice(0,args.opts?.limit||200),total:items.length};
 }
 if(op==="get"){const it=arr.find(x=>x.id===args.id)||null;return {item:it&&(!orgScoped||it.orgId===orgId)&&(!ownerOnly||it.ownerId===uid)?it:null}}
 if(op==="create"){
  const d=args.data&&typeof args.data==="object"&&!Array.isArray(args.data)?{...args.data}:{};
  delete d.ownerId;delete d.owner_id;delete d.orgId;delete d.org_id;
  const id=d.id!=null&&/^[a-zA-Z0-9._-]{1,64}$/.test(String(d.id))?String(d.id):Math.random().toString(36).slice(2,12)+Date.now().toString(36);
  const ts=nowIso(),item={...d,id,ownerId:uid||null,orgId:orgScoped?orgId:null,createdAt:ts,updatedAt:ts};
  cols[col]=[item,...arr.filter(x=>x.id!==id)];saveCols();return {item};
 }
 if(op==="update"){
  const i=arr.findIndex(x=>x.id===args.id);if(i<0)throw _gmdbHttpErr(404,"Kayıt bulunamadı");
  if(orgScoped&&arr[i].orgId!==orgId)throw _gmdbHttpErr(403,"Bu kayıt başka bir organizasyona ait");
  if(orgScoped?!isPriv&&arr[i].ownerId&&arr[i].ownerId!==uid:(arr[i].ownerId&&arr[i].ownerId!==uid))throw _gmdbHttpErr(403,"Yalnızca kendi kaydınızı değiştirebilirsiniz");
  const patch=args.data&&typeof args.data==="object"?{...args.data}:{};delete patch.ownerId;delete patch.owner_id;delete patch.orgId;delete patch.org_id;
  const item={...arr[i],...patch,id:arr[i].id,ownerId:arr[i].ownerId||null,orgId:arr[i].orgId||null,updatedAt:nowIso()};
  cols[col]=arr.map((x,idx)=>idx===i?item:x);saveCols();return {item};
 }
 if(op==="remove"){
  const hit=arr.find(x=>x.id===args.id);if(!hit)return {ok:true,deleted:false};
  if(orgScoped&&hit.orgId!==orgId)throw _gmdbHttpErr(403,"Bu kayıt başka bir organizasyona ait");
  if(orgScoped?!isPriv&&hit.ownerId&&hit.ownerId!==uid:(hit.ownerId&&hit.ownerId!==uid))throw _gmdbHttpErr(403,"Yalnızca kendi kaydınızı silebilirsiniz");
  cols[col]=arr.filter(x=>x.id!==args.id);saveCols();return {ok:true,deleted:true};
 }
 if(op==="clear"){
  const next=orgScoped?arr.filter(x=>x.orgId!==orgId||(!isPriv&&x.ownerId!==uid)):(ownerOnly?arr.filter(x=>x.ownerId!==uid):arr.filter(x=>x.ownerId&&x.ownerId!==uid));
  const deletedCount=arr.length-next.length;cols[col]=next;saveCols();return {ok:true,deletedCount};
 }
 throw _gmdbHttpErr(400,"Bilinmeyen veri işlemi");
}
async function _gmdbPreviewFetch(method,path,body,appToken,mine,orgId,appId){
 if(!API)throw _gmdbHttpErr(503,"Sunucu yapılandırılmadı");
 const t=typeof TOK==="object"&&TOK?.get?TOK.get():LS.get("tok",null);
 const headers={"Content-Type":"application/json",...(t?{Authorization:"Bearer "+t}:{}),...(appToken?{"X-GM-App-Token":appToken}:{}),...(mine?{"X-GM-Mine":"1"}:{}),...(orgId?{"X-GM-Org":orgId}:{}),...(appId?{"X-GM-App-Id":appId}:{})};
 const r=await fetch(API+path,{method,headers,body:body!==undefined?JSON.stringify(body):undefined});
 let j={};try{j=await r.json()}catch(e){}
 if(!r.ok)throw _gmdbHttpErr(r.status,j.error||("Sunucu hatası ("+r.status+")"));
 return j;
}
const GMDB_OPS=new Set(["authRegister","authLogin","authMe","authUpdate","authChangePassword","authResetRequest","authResetConfirm","authLogout","orgList","orgCreate","orgMembers","orgInviteCreate","orgInviteList","orgInviteRevoke","orgInviteAccept","orgMemberRole","orgMemberRemove","fnCall","billingPlans","billingStatus","billingCheckout","billingCancel","storageList","storageUpload","storageSignedUrl","storageRemove","cronJobs","cronRun","cronRuns","kvKeys","kvGet","kvSet","kvDelete","collections","list","get","create","update","remove","clear"]);
addEventListener("message",e=>{const d=e.data;if(!d||d.gm!=="gmdb"||typeof d.id!=="string"||!e.source||!GMDB_OPS.has(d.op))return;
 const src=e.source,args=d.args&&typeof d.args==="object"?d.args:{},appToken=String(d.appToken||""),mine=!!args.mine,orgId=String(args.orgId||"").trim();
 const appId=String(window.__gmStudio?.appId||window.__gmStudio?.projeId||"").trim();
 const scope=String(appId||"draft").replace(/[^a-zA-Z0-9._:-]/g,"_").slice(0,64)||"draft";
 const reply=o=>{try{src.postMessage({gm:"gmdb-res",id:d.id,...o},"*")}catch(x){}};
 if(!API_ON||!LS.get("tok",null)){try{reply({ok:true,data:_gmdbLocalRun(scope,d.op,args,appToken)})}catch(err){reply({ok:false,error:err.message,status:err.status})}return}
 const qScope="scope="+encodeURIComponent(scope);
 const enc=encodeURIComponent;
 let req;
 if(d.op==="authRegister")req=_gmdbPreviewFetch("POST","/api/gmdb/preview/auth/register?"+qScope,args,appToken,false);
 else if(d.op==="authLogin")req=_gmdbPreviewFetch("POST","/api/gmdb/preview/auth/login?"+qScope,args,appToken,false);
 else if(d.op==="authMe")req=_gmdbPreviewFetch("GET","/api/gmdb/preview/auth/me?"+qScope,undefined,appToken,false);
 else if(d.op==="authUpdate")req=_gmdbPreviewFetch("PATCH","/api/gmdb/preview/auth/me?"+qScope,args,appToken,false);
 else if(d.op==="authChangePassword")req=_gmdbPreviewFetch("POST","/api/gmdb/preview/auth/change-password?"+qScope,args,appToken,false);
 else if(d.op==="authResetRequest")req=_gmdbPreviewFetch("POST","/api/gmdb/preview/auth/reset-request?"+qScope,args,appToken,false);
 else if(d.op==="authResetConfirm")req=_gmdbPreviewFetch("POST","/api/gmdb/preview/auth/reset-confirm?"+qScope,args,appToken,false);
 else if(d.op==="authLogout")req=_gmdbPreviewFetch("POST","/api/gmdb/preview/auth/logout?"+qScope,{},appToken,false);
 else if(d.op==="orgList")req=_gmdbPreviewFetch("GET","/api/gmdb/preview/orgs?"+qScope,undefined,appToken,false);
 else if(d.op==="orgCreate")req=_gmdbPreviewFetch("POST","/api/gmdb/preview/orgs?"+qScope,args,appToken,false);
 else if(d.op==="orgMembers")req=_gmdbPreviewFetch("GET","/api/gmdb/preview/orgs/"+enc(orgId)+"/members?"+qScope,undefined,appToken,false);
 else if(d.op==="orgInviteList")req=_gmdbPreviewFetch("GET","/api/gmdb/preview/orgs/"+enc(orgId)+"/invites?"+qScope,undefined,appToken,false);
 else if(d.op==="orgInviteCreate")req=_gmdbPreviewFetch("POST","/api/gmdb/preview/orgs/"+enc(orgId)+"/invites?"+qScope,args,appToken,false);
 else if(d.op==="orgInviteRevoke")req=_gmdbPreviewFetch("DELETE","/api/gmdb/preview/orgs/"+enc(orgId)+"/invites/"+enc(args.code||"")+"?"+qScope,undefined,appToken,false);
 else if(d.op==="orgInviteAccept")req=_gmdbPreviewFetch("POST","/api/gmdb/preview/orgs/accept?"+qScope,{code:args.code||""},appToken,false);
 else if(d.op==="orgMemberRole")req=_gmdbPreviewFetch("PATCH","/api/gmdb/preview/orgs/"+enc(orgId)+"/members/"+enc(args.userId||"")+"?"+qScope,{role:args.role||"member"},appToken,false);
 else if(d.op==="orgMemberRemove")req=_gmdbPreviewFetch("DELETE","/api/gmdb/preview/orgs/"+enc(orgId)+"/members/"+enc(args.userId||"")+"?"+qScope,undefined,appToken,false);
 else if(d.op==="fnCall"){const m=String(args.method||"POST").toUpperCase();const fnQs=[qScope];if(appId)fnQs.push("appId="+enc(appId));if(orgId)fnQs.push("orgId="+enc(orgId));req=_gmdbPreviewFetch(m,"/api/gmdb/preview/fn/"+enc(args.name||"")+"?"+fnQs.join("&"),(m==="GET"||m==="HEAD")?undefined:(args.body??{}),appToken,false,orgId,appId)}
 else if(d.op==="billingPlans"){const bQs=[qScope];if(appId)bQs.push("appId="+enc(appId));req=_gmdbPreviewFetch("GET","/api/gmdb/preview/billing/plans?"+bQs.join("&"),undefined,appToken,false,orgId,appId)}
 else if(d.op==="billingStatus"){const bQs=[qScope];if(appId)bQs.push("appId="+enc(appId));if(orgId)bQs.push("orgId="+enc(orgId));req=_gmdbPreviewFetch("GET","/api/gmdb/preview/billing/status?"+bQs.join("&"),undefined,appToken,false,orgId,appId)}
 else if(d.op==="billingCheckout"){const bQs=[qScope];if(appId)bQs.push("appId="+enc(appId));if(orgId)bQs.push("orgId="+enc(orgId));req=_gmdbPreviewFetch("POST","/api/gmdb/preview/billing/checkout?"+bQs.join("&"),args,appToken,false,orgId,appId)}
 else if(d.op==="billingCancel"){const bQs=[qScope];if(appId)bQs.push("appId="+enc(appId));if(orgId)bQs.push("orgId="+enc(orgId));req=_gmdbPreviewFetch("POST","/api/gmdb/preview/billing/cancel?"+bQs.join("&"),args,appToken,false,orgId,appId)}
 else if(d.op==="storageList"){const fQs=[qScope];if(appId)fQs.push("appId="+enc(appId));if(orgId)fQs.push("orgId="+enc(orgId));if(mine)fQs.push("mine=1");req=_gmdbPreviewFetch("GET","/api/gmdb/preview/files?"+fQs.join("&"),undefined,appToken,mine,orgId,appId)}
 else if(d.op==="storageUpload"){const fQs=[qScope];if(appId)fQs.push("appId="+enc(appId));if(orgId)fQs.push("orgId="+enc(orgId));req=_gmdbPreviewFetch("POST","/api/gmdb/preview/files?"+fQs.join("&"),args,appToken,false,orgId,appId)}
 else if(d.op==="storageSignedUrl"){const fQs=[qScope];if(appId)fQs.push("appId="+enc(appId));if(orgId)fQs.push("orgId="+enc(orgId));req=_gmdbPreviewFetch("GET","/api/gmdb/preview/files/"+enc(args.id||"")+"/url?"+fQs.join("&"),undefined,appToken,false,orgId,appId)}
 else if(d.op==="storageRemove"){const fQs=[qScope];if(appId)fQs.push("appId="+enc(appId));if(orgId)fQs.push("orgId="+enc(orgId));req=_gmdbPreviewFetch("DELETE","/api/gmdb/preview/files/"+enc(args.id||"")+"?"+fQs.join("&"),undefined,appToken,false,orgId,appId)}
 else if(d.op==="cronJobs"){const cQs=[qScope];if(appId)cQs.push("appId="+enc(appId));if(orgId)cQs.push("orgId="+enc(orgId));req=_gmdbPreviewFetch("GET","/api/gmdb/preview/cron/jobs?"+cQs.join("&"),undefined,appToken,false,orgId,appId)}
 else if(d.op==="cronRun"){const cQs=[qScope];if(appId)cQs.push("appId="+enc(appId));if(orgId)cQs.push("orgId="+enc(orgId));req=_gmdbPreviewFetch("POST","/api/gmdb/preview/cron/jobs/"+enc(args.name||"")+"/run?"+cQs.join("&"),{},appToken,false,orgId,appId)}
 else if(d.op==="cronRuns"){const cQs=[qScope];if(appId)cQs.push("appId="+enc(appId));if(orgId)cQs.push("orgId="+enc(orgId));req=_gmdbPreviewFetch("GET","/api/gmdb/preview/cron/runs?"+cQs.join("&"),undefined,appToken,false,orgId,appId)}
 else if(d.op==="kvKeys")req=_gmdbPreviewFetch("GET","/api/gmdb/preview/data?"+qScope,undefined,appToken,false);
 else if(d.op==="kvGet")req=_gmdbPreviewFetch("GET","/api/gmdb/preview/data/"+enc(args.key||"")+"?"+qScope,undefined,appToken,false).catch(err=>err.status===404?null:Promise.reject(err));
 else if(d.op==="kvSet")req=_gmdbPreviewFetch("PUT","/api/gmdb/preview/data/"+enc(args.key||"")+"?"+qScope,{value:args.value??null},appToken,false);
 else if(d.op==="kvDelete")req=_gmdbPreviewFetch("DELETE","/api/gmdb/preview/data/"+enc(args.key||"")+"?"+qScope,undefined,appToken,false);
 else if(d.op==="collections")req=_gmdbPreviewFetch("GET","/api/gmdb/preview/collections?"+qScope,undefined,appToken,false);
 else if(d.op==="list"){const o=args.opts||{};const qs=[qScope];if(mine)qs.push("mine=1");if(orgId)qs.push("orgId="+enc(orgId));if(o.limit!=null)qs.push("limit="+enc(o.limit));if(o.offset!=null)qs.push("offset="+enc(o.offset));if(o.where)qs.push("where="+enc(JSON.stringify(o.where)));req=_gmdbPreviewFetch("GET","/api/gmdb/preview/collections/"+enc(args.col||"")+"?"+qs.join("&"),undefined,appToken,mine,orgId)}
 else if(d.op==="get")req=_gmdbPreviewFetch("GET","/api/gmdb/preview/collections/"+enc(args.col||"")+"/"+enc(args.id||"")+"?"+qScope+(mine?"&mine=1":"")+(orgId?"&orgId="+enc(orgId):""),undefined,appToken,mine,orgId).catch(err=>err.status===404?{item:null}:Promise.reject(err));
 else if(d.op==="create")req=_gmdbPreviewFetch("POST","/api/gmdb/preview/collections/"+enc(args.col||"")+"?"+qScope+(orgId?"&orgId="+enc(orgId):""),args.data||{},appToken,mine,orgId);
 else if(d.op==="update")req=_gmdbPreviewFetch("PATCH","/api/gmdb/preview/collections/"+enc(args.col||"")+"/"+enc(args.id||"")+"?"+qScope+(orgId?"&orgId="+enc(orgId):""),args.data||{},appToken,mine,orgId);
 else if(d.op==="remove")req=_gmdbPreviewFetch("DELETE","/api/gmdb/preview/collections/"+enc(args.col||"")+"/"+enc(args.id||"")+"?"+qScope+(orgId?"&orgId="+enc(orgId):""),undefined,appToken,mine,orgId).catch(err=>err.status===404?{ok:true,deleted:false}:Promise.reject(err));
 else if(d.op==="clear")req=_gmdbPreviewFetch("DELETE","/api/gmdb/preview/collections/"+enc(args.col||"")+"?"+qScope+(mine?"&mine=1":"")+(orgId?"&orgId="+enc(orgId):""),undefined,appToken,mine,orgId);
 req.then(data=>reply({ok:true,data})).catch(err=>reply({ok:false,error:err.message,status:err.status}))});
function withStoreShim(h){if(!h||h.includes("data-gm-shim"))return h;const S=STORE_SHIM+LINK_SHIM+(/GitmappDB|GitmappBackend|GitmappAuth|GitmappOrg|GitmappFn|GitmappBilling|GitmappStorage|GitmappCron/.test(h)?GMDB_SHIM:"")+(/GitmappAI/.test(h)?GMAI_SHIM:"");const m=/<head[^>]*>/i.exec(h);if(m)return h.slice(0,m.index+m[0].length)+S+h.slice(m.index+m[0].length);const d=/<!DOCTYPE[^>]*>/i.exec(h);return d?h.slice(0,d.index+d[0].length)+S+h.slice(d.index+d[0].length):S+h}
function designDocument(base,rules,editing=false) {
 if(!editing&&!rules.length) return base;
 const data=JSON.stringify(rules).replace(/</g,"\\u003c");
 const factory=editing===true&&window.GM_DESIGN_ACTIVITY?.createRuntime;
 const {visualRules,bridge}=window.GitmappElementTools;
 const tokens=factory?getComputedStyle(document.documentElement):null;
 const theme=tokens?Object.fromEntries(Object.entries({accent:"--acc",background:"--card",text:"--txt",error:"--warn",radius:"--r-m",gap:"--space-6",pad:"--space-8"}).map(([key,name])=>[key,tokens.getPropertyValue(name).trim()])):{};
 const block='\n<!-- gitmapp-design:v1 --><script type="application/json" data-gms-rules>'+data+'<\/script><script>('+designRuntime.toString()+')(JSON.parse(document.currentScript.previousElementSibling.textContent),'+JSON.stringify(editing)+','+elementPath.toString()+','+visualRules.toString()+','+(editing?bridge.toString():'null')+(editing===true?','+sceneVectors.toString()+','+(factory?factory.toString():'null')+','+JSON.stringify(theme).replace(/</g,"\\u003c")+","+interactionPulse.toString():'')+');<\/script><!-- /gitmapp-design -->';
 const closing=/<\/body\s*>\s*(?:<\/html\s*>)?\s*$/i.exec(base);
 return closing?base.slice(0,closing.index)+block+base.slice(closing.index):base+block;
}
const designFields={
 primary:["Ana marka rengi","color"],accent:["Marka vurgusu","color"],color:["Yazı rengi","color"],backgroundColor:["Dolgu","color"],fontSize:["Yazı boyutu","number",96],padding:["İç boşluk","number",96],borderRadius:["Köşe","number",96],gap:["Öğe aralığı","number",96],
 borderWidth:["Çizgi kalınlığı","number",24],borderStyle:["Çizgi biçimi",["none","solid","dashed","dotted","double"],["Yok","Düz","Kesik","Noktalı","Çift"]],borderColor:["Çizgi rengi","color"],
 boxShadow:["Gölge",["none","0 8px 24px rgba(0, 0, 0, 0.16)","0 0 24px rgba(255, 255, 255, 0.24)"],["Yok","Yumuşak","Parlak"]],
 textAlign:["Metin hizası",["left","center","right"],["Sol","Orta","Sağ"]],fontFamily:["Yazı ailesi",["system-ui","Georgia","monospace"],["Sistem","Serif","Kod"]],
 flexDirection:["Yerleşim",["row","column"],["Yatay","Dikey"]],justifyContent:["Dağılım",["flex-start","center","space-between","flex-end"],["Başta","Ortada","İki uca","Sonda"]],
 icon:["Başlangıç ikonu",["★","→","✓","◆","✦","●"]],text:["Metin","text"]
};
const designPresets={
 "Çerçevesiz":{borderWidth:0,borderStyle:"none",boxShadow:"none",backgroundColor:"transparent"},
 "Editoryal":{fontFamily:"Georgia",color:"#29221f",backgroundColor:"#f8f3e9",padding:24,borderRadius:2},
 "Kompakt":{fontFamily:"system-ui",color:"#17253b",backgroundColor:"#eef3fa",padding:8,borderRadius:6,gap:6},
 "Vitrin":{fontFamily:"system-ui",color:"#ffffff",backgroundColor:"#413486",padding:20,borderRadius:16,gap:12}
};
function validTarget(path){
 return Array.isArray(path)&&path.length>0&&path.length<=100&&path.every(p=>p&&typeof p.tag==="string"&&/^[a-z][a-z0-9-]*$/.test(p.tag)&&
   (typeof p.id==="string"&&p.id.length>0&&p.id.length<=255||Number.isSafeInteger(p.index)&&p.index>0)&&
   (p.classes===undefined||Array.isArray(p.classes)&&p.classes.length<=2&&p.classes.every(c=>typeof c==="string"))&&
   (p.attr===undefined||p.attr&&/^(href|name|data-(id|view|nav|tab|key|action))$/.test(p.attr.name)&&typeof p.attr.value==="string"));
}
const { Panel:ElementToolsPanel,useTarget:useElementTools }=window.GitmappElementTools.createPanel({React,html,Icon,validTarget});
function selectedDesignRule(rules,path){
 const key=JSON.stringify(path);
 return rules.find(rule=>JSON.stringify(rule.path)===key);
}
function updateDesignRule(rules, target, patch){
 const previous=selectedDesignRule(rules,target.path);
 return [...rules.filter(rule=>rule!==previous),{path:target.path,original:previous?.original??target.original,values:{...previous?.values,...patch}}];
}
function pickerContext(path){
 return path.map(p=>p.id?p.tag+"#"+CSS.escape(p.id):p.tag+":nth-of-type("+p.index+")").join(" > ");
}
function StageDevices({stage,choose,open}) {
 return html`<div class="stage-devices" role="group" aria-label="Cihaz görünümü">
  ${STUDIO_PREVIEW_DEVICES.filter(([id])=>id!=="auto").map(([id,icon,label])=>html`<button type="button" key=${id} aria-label=${label+" görünümü"} title=${label+" · "+TPL_WIDTHS[id]+" px"} aria-pressed=${stage===id} onClick=${()=>choose(id)}><${Icon} n=${icon} s=${19}/></button>`)}
  <button type="button" aria-label="Yeni sekmede aç" title="Yeni sekmede aç" onClick=${open}><${Icon} n="external" s=${19}/></button>
 </div>`;
}
function DesignScene({stage,chooseDevice,openTab,project,resolve,taskPreview,save,close,aiBody,spent,failAuth,account,autoModel,focusControls,commandRef,stateRef,report,onActivity,active,initialElement,onTransformWithAgent}) {
 const [openedHtml]=useState(()=>project.html);
 const [inspector,setInspector]=useState(false);const [atelierTab,setAtelierTab]=useState("layers");const toolsToggle=useRef(null);
 const [initial]=useState(()=>readDesign(project.html));
 const [rules,setRules]=useState(initial.rules), [history,setHistory]=useState([]);
 const [base,setBase]=useState(initial.base);
 // Reload the application only for structural edits; style and text remain live on its existing DOM.
 const src=useMemo(()=>frameDoc(withStoreShim(taskPreview(designDocument(resolve(base),[],true))),CLIPBOARD_FEEDBACK_SCRIPT),[base]);
 const [sectionName,setSectionName]=useState(""),[sectionText,setSectionText]=useState("");
 const [image,setImage]=useState(""),[imageAlt,setImageAlt]=useState(""),[imageBusy,setImageBusy]=useState(false);
 const imageTicket=useRef(0),contentPanel=useRef(null),personalPanel=useRef(null);
 useEffect(()=>()=>{imageTicket.current++},[]);
 const [customSkill,setCustomSkill]=useState({name:"",instruction:""});
 const [editingSkill,setEditingSkill]=useState("");
 const [target,setTarget]=useState(null),[delta,setDelta]=useState({}),[selecting,setSelecting]=useState(true);
 const device=String(TPL_WIDTHS[stage]||"auto");
 function choose(id){chooseDevice(id);pinchBase.current=1;setUserZoom(1)}
 React.useLayoutEffect(()=>{pinchBase.current=1;setUserZoom(1)},[stage]);
 const [prompt,setPrompt]=useState(""),[asking,setAsking]=useState(false),[figma,setFigma]=useState(false);
 useEffect(()=>{onActivity?.(asking);return()=>onActivity?.(false)},[asking,onActivity]);
 useEffect(()=>{if(!target)return;setAtelierTab("properties");if(typeof matchMedia==="function"&&matchMedia("(min-width: 821px)").matches)setInspector(true)},[target]);
 const [feedback,setFeedback]=useState(""),[skill,setSkill]=useState("");
 useEffect(()=>{
   const applyCanvasAsset=asset=>{
     if(!asset||typeof asset!=="object")return;
     const url=String(asset.url||asset.src||asset.dataUrl||"").trim();
     if(!url)return;
     const alt=String(asset.alt||asset.title||"Sahne görseli").trim().slice(0,140);
     setImage(url);
     setImageAlt(alt);
     setAtelierTab("assets");
     setInspector(true);
     if(contentPanel?.current)contentPanel.current.open=true;
     setFeedback("Görsel sahne varlıklarına eklendi.");
   };
   if(window.__gmPendingCanvasAsset){
     applyCanvasAsset(window.__gmPendingCanvasAsset);
     window.__gmPendingCanvasAsset=null;
   }
   const onAsset=ev=>applyCanvasAsset(ev?.detail);
   window.addEventListener("gm:canvas-add-asset",onAsset);
   return()=>window.removeEventListener("gm:canvas-add-asset",onAsset);
 },[]);
 const [catalog,setCatalog]=useState([]),[recipe,setRecipe]=useState(null),[saving,setSaving]=useState(false);
 useEffect(()=>{
   let active=true;
   api("GET","/api/design-skills").then(j=>{if(active)setCatalog(Array.isArray(j.skills)?j.skills:[])}).catch(e=>{if(active)setFeedback(e.message)});
   return ()=>{active=false};
 },[account]);
 async function saveRecipe(){
   if(saving||!recipe?.applied)return;
   const ticket=request.current;
   setSaving(true);
   try{
     const j=await api("POST","/api/design-skills",{name:recipe.name,instruction:recipe.instruction});
     setCatalog(items=>[...items.filter(item=>item.name!==j.skill.name),j.skill]);
     if(ticket===request.current){setRecipe(null);setSkill(j.skill.name);setFeedback("Beceri hesabınıza kaydedildi. Diğer projelerde de seçebilirsiniz.")}
   }catch(e){if(ticket===request.current)setFeedback(e.message)}finally{setSaving(false)}
 }
 const frame=useRef(null),dialog=useRef(null),viewport=useRef(null),workRef=useRef(null),request=useRef(0),exportRequested=useRef(false);
 const [bounds,setBounds]=useState({width:0,height:0}), [sections,setSections]=useState([]);
 const [userZoom,setUserZoom]=useState(1);
 const [inspectorW,setInspectorW]=useState(()=>Math.max(240,Math.min(520,Number(LS.get("dsInspectorW",312))||312)));
 const [inspectorH,setInspectorH]=useState(()=>Math.max(28,Math.min(78,Number(LS.get("dsInspectorH",44))||44)));
 const pinchBase=useRef(1);
 useEffect(()=>{
   const observer=new ResizeObserver(([entry])=>setBounds({width:entry.contentRect.width,height:entry.contentRect.height}));
   observer.observe(viewport.current);return ()=>observer.disconnect();
 },[]);
 useEffect(()=>{
   if(!active)return;
   const onPinch=e=>{
     const d=e.detail||{};
     if(d.kind!=="design")return;
     if(d.phase==="move"){
       const next=Math.max(.5,Math.min(2.4,Math.round(pinchBase.current*(d.scale||1)*100)/100));
       setUserZoom(next);
     }else if(d.phase==="end"){
       const next=Math.max(.5,Math.min(2.4,Math.round(pinchBase.current*(d.scale||1)*100)/100));
       pinchBase.current=next;
       setUserZoom(next);
       if(d.expandTrigger&&focusControls?.toggleFullscreen){
         focusControls.toggleFullscreen(true);
       }
     }
   };
   addEventListener("gm:canvas-pinch",onPinch);
   return()=>removeEventListener("gm:canvas-pinch",onPinch);
 },[active,focusControls]);
 const startInspectorResize=e=>{
   e.preventDefault();
   try{e.currentTarget.setPointerCapture?.(e.pointerId)}catch{}
   window.GitmappGestures?.setGlobalDrag?.(true);
   const work=workRef.current;
   const stacked=work&&getComputedStyle(work).getPropertyValue("--stacked").trim()==="1";
   const startX=e.clientX,startY=e.clientY,startW=inspectorW,startH=inspectorH;
   const totalH=work?.clientHeight||innerHeight;
   let latestW=startW,latestH=startH;
   const move=ev=>{
     if(stacked){
       const pct=startH+((startY-ev.clientY)/Math.max(200,totalH))*100;
       latestH=pct;
       setInspectorH(Math.max(24,Math.min(82,Math.round(pct))));
     }else{
       const w=startW+(startX-ev.clientX);
       latestW=w;
       const maxW=Math.min(540,Math.max(288,(work?.clientWidth||innerWidth)-390));
       setInspectorW(Math.max(288,Math.min(maxW,Math.round(w))));
     }
   };
   const up=()=>{
     removeEventListener("pointermove",move);removeEventListener("pointerup",up);removeEventListener("pointercancel",up);
     window.GitmappGestures?.setGlobalDrag?.(false);
     if(stacked){
       if(latestH<18){setInspector(false);return}
       LS.set("dsInspectorH",Math.max(28,Math.min(78,Math.round(latestH))));
     }else{
       if(latestW<170){setInspector(false);return}
       LS.set("dsInspectorW",Math.max(240,Math.min(520,Math.round(latestW))));
     }
   };
   addEventListener("pointermove",move);addEventListener("pointerup",up);addEventListener("pointercancel",up);
 };
 const baseZoom=device==="auto"||!bounds.width?1:Math.min(1,bounds.width/Number(device));
 const zoom=Math.min(2.4,baseZoom*userZoom);
 const post=msg=>frame.current?.contentWindow?.postMessage(msg,"*");
 const elementTools=useElementTools(frame,selecting&&active,src);
 const elementIntent=useRef(null),readySource=useRef(null);
 function selectInitialElement(){
   if(!initialElement.current)return;
   if(!selecting){setSelecting(true);post({gm:"design-mode",selecting:true});return}
   setInspector(true);setAtelierTab("properties");
   post({gm:"design-tools-select",path:initialElement.current});
   initialElement.current=null;
 }
 useEffect(()=>{if(active&&readySource.current===src)selectInitialElement()},[active,selecting,src]);
 function openElementDetails(element,text=""){
   if(pending&&JSON.stringify(element.path)!==id&&!confirm("Bekleyen özellik değişikliklerinden vazgeçilsin mi?"))return false;
   setInspector(true);setAtelierTab("properties");
   if(JSON.stringify(element.path)===id){
     if(text)setPrompt(text);
   }else{
     elementIntent.current={key:JSON.stringify(element.path),text};
     post({gm:"design-tools-select",path:element.path});
   }
   if(text)requestAnimationFrame(()=>document.getElementById("scene-inspector")?.querySelector("textarea[aria-label='Seçim için istek']")?.focus());
   return true;
 }
 function applyElementTools(element,patch){
   if(asking)return false;
   checkpoint();
   const next=updateDesignRule(rules,element,patch);
   setRules(next);
   if(JSON.stringify(element.path)===id)setDelta(previous=>Object.fromEntries(Object.entries(previous).filter(([key])=>!Object.hasOwn(patch,key))));
   track("preview_tool",{query:"element-style",type:element.kind});
   return true;
 }
  // A completion belongs to one request, selection and signed-in session.
  const cursor=useRef(null),cursorTimer=useRef(0),alive=useRef(true),identity=useRef(null);
  const sessionToken=TOK.get();identity.current={account,token:sessionToken};
  function clearCursor(ticket){
    if(ticket!==undefined&&cursor.current?.requestId!==ticket)return;
    clearTimeout(cursorTimer.current);cursorTimer.current=0;cursor.current=null;post({gm:"design-activity",phase:"idle"});if(alive.current)setAsking(false);
  }
  function currentCursor(ticket){
    const c=cursor.current;
    return alive.current&&request.current===ticket&&c?.requestId===ticket&&c.account===identity.current.account&&c.token===TOK.get();
  }
  function beginCursor(ticket,path,phase="thinking",details={}){
    clearCursor();cursor.current={requestId:ticket,path,key:JSON.stringify(path),account:identity.current.account,token:TOK.get(),awaiting:false,...details};
    post({gm:"design-activity",phase,requestId:ticket,path});
  }
  function queueCursor(ticket,values,details={}){
    if(!currentCursor(ticket)||!Object.keys(values).length)return false;
    const c=Object.assign(cursor.current,details,{awaiting:true});
    c.queued={requestId:ticket,path:c.path,values,label:details.label||"Tuvalde güncellendi · kaydedilmedi"};
    post({gm:"design-activity",phase:"applying",requestId:ticket,path:c.path});
    clearTimeout(cursorTimer.current);
    cursorTimer.current=setTimeout(()=>{
      if(!currentCursor(ticket)){clearCursor(ticket);return}
      if(!c.awaiting)return;c.awaiting=false;c.queued=null;setAsking(false);
      const message="Tuvalden doğrulama alınamadı. Öğeyi yeniden seçip dene; taslağın korunuyor.";
      setFeedback(message);if(c.fromChat)report("assistant",message);
      post({gm:"design-activity",phase:"error",requestId:ticket,path:c.path,label:"Tuval doğrulanamadı"});
    },3000);
    return true;
  }
  function sendRules(next){
    const c=cursor.current,operation=c&&currentCursor(c.requestId)&&c.queued;
    if(operation)c.queued=null;
    post({gm:"design-rules",rules:next,...(operation?{activity:operation}:{})});
  }
  function cursorResult(result){
    const c=cursor.current;
    if(!currentCursor(result.requestId)||!c.awaiting||JSON.stringify(result.path)!==c.key)return;
    clearTimeout(cursorTimer.current);cursorTimer.current=0;c.awaiting=false;c.queued=null;setAsking(false);
    if(result.ok===true){if(c.commitRecipe)setRecipe(r=>r&&({...r,applied:true}));setFeedback(c.feedback||"Seçime uygulandı · taslağa kaydedebilirsin");if(c.fromChat)report("assistant",c.success||"Seçili öğe taslakta güncellendi. Çıktıya aktarmak için Taslağa kaydet’e dokun.")}
    else{const message="Değişiklik tuvalde doğrulanamadı. Öğeyi yeniden seç ve dene.";setFeedback(message);if(c.fromChat)report("assistant",message)}
  }
 const changed=base!==initial.base||JSON.stringify(initial.rules)!==JSON.stringify(rules);
 const pending=Object.keys(delta).length>0;
 const id=JSON.stringify(target?.path);
 const existing=rules.find(r=>JSON.stringify(r.path)===id);
 const values={...target?.current,...existing?.values,...delta};
 const fieldRevision=useRef({});
 const setFields=changes=>{for(const key of Object.keys(changes))fieldRevision.current[key]=(fieldRevision.current[key]||0)+1;setDelta(prev=>({...prev,...changes}))};
 const setField=(k,v)=>setFields({[k]:v});
 function canLeave(){return !(changed||pending||asking)||confirm(asking?"Tasarım yanıtı henüz gelmedi. Taslağı kapatmak istiyor musun?":"Kaydedilmemiş sahne değişiklikleri var. Vazgeçilsin mi?")}
 function exit(){close()}
 useEffect(()=>{
   const planTarget=target?{selector:target.path.map(p=>p.id?p.tag+"#"+CSS.escape(p.id):p.tag+":nth-of-type("+p.index+")").join(" > "),label:String(target.label||target.tag).slice(0,100),snippet:String(target.original||"").slice(0,1600)}:null;
   stateRef.current={canLeave,planTarget,commitAndExit:()=>{finish();return true},openProperties:()=>{post({gm:"design-sections"});setInspector(true)},closeProperties:()=>setInspector(false),toggleProperties:()=>setInspector(v=>!v),isInspectorOpen:()=>inspector,context:{cihaz:device,kaydedilmemis:changed||pending,calisiyor:asking,
     secili:target?{etiket:target.tag,metin:String(values.text??target.label).slice(0,200),ozellikler:values,yol:target.path}:null}};
   return ()=>{stateRef.current=null};
 });
  useEffect(()=>{
    alive.current=true;return ()=>{alive.current=false;request.current++;clearCursor()};
  },[]);
  useEffect(()=>{
    const c=cursor.current;
    if(c&&(c.account!==account||c.token!==sessionToken)){clearCursor();request.current++;setRecipe(null)}
  },[account,sessionToken]);
 useEffect(()=>{
   function receive(e){
     const d=e.data;
     if(e.source!==frame.current?.contentWindow)return;
      if(d?.gm==="design-activity-result"){cursorResult(d);return}
     if(d?.gm==="design-vectors"&&exportRequested.current){
       exportRequested.current=false;
       if(Array.isArray(d.snapshot?.layers)&&Number.isFinite(d.snapshot.width)&&Number.isFinite(d.snapshot.height))downloadVectors(d.snapshot,project.title||"gitmapp");
       return;
     }
      if(d?.gm==="design-sections"&&Array.isArray(d.sections)){
        setSections(d.sections.slice(0,80).filter(row=>validTarget(row?.path)&&typeof row.label==="string").map(row=>({...row,tag:typeof row.tag==="string"?row.tag:row.path.at(-1)?.tag||"section",label:row.label.slice(0,70)})));
        return;
      }
      if(!selecting||d?.gm!=="design-pick"||!validTarget(d.path)||typeof d.label!=="string"||d.tag!==d.path.at(-1).tag||typeof d.original!=="string"||!d.current||Object.values(d.current).some(v=>v!==null&&typeof v!=="string"&&typeof v!=="number")) return;
      const selectedKey=JSON.stringify(d.path);
      const intent=elementIntent.current?.key===selectedKey?elementIntent.current:null;
      if(pending&&selectedKey===id)return;
      if(pending&&!intent&&!confirm("Bekleyen özellik değişikliklerinden vazgeçilsin mi?")){post({gm:"design-restore",path:target.path});elementTools.dismiss();return}
      elementIntent.current=null;
      request.current++;clearCursor();setAsking(false);setRecipe(null);setSkill("");setTarget(d);setDelta({});setFeedback("");setPrompt(intent?.text||"");
      if(intent?.text)requestAnimationFrame(()=>document.getElementById("scene-inspector")?.querySelector("textarea[aria-label='Seçim için istek']")?.focus());
    }
    window.addEventListener("message",receive);return ()=>window.removeEventListener("message",receive);
 },[selecting,pending,id,target]);
 function nextRules(){
   if(!target||!pending)return rules;
   return updateDesignRule(rules,target,delta);
 }
  useEffect(()=>{sendRules(pending?nextRules():rules)},[rules,delta]);
  function showRules(next){setRules(next);sendRules(next);setDelta({})}
 function checkpoint(){setHistory(h=>[...h.slice(-19),{base,rules}])}
  function apply(){
    if(!target||!pending||asking)return;const next=nextRules(),ticket=++request.current;
    beginCursor(ticket,target.path,"applying");setAsking(true);queueCursor(ticket,next.find(r=>JSON.stringify(r.path)===id).values,{label:"Seçime uygulandı · kaydedilmedi",commitRecipe:true});
    checkpoint();showRules(next);
  }
 function finish(){
   if(project.html!==openedHtml){setFeedback("Bu sırada çıktı değişti. Güncel çıktıyı korumak için sahneyi kapatıp yeniden aç.");return}
   const result=designDocument(base,nextRules());
   if(result!==project.html&&save(result)===false)return;
   close(true);
 }
 function pathToSelector(path,withClasses=true){
   return path.map(({tag,id,index,classes,attr})=>{
     if(id)return tag+"#"+CSS.escape(id);
     const names=withClasses?(classes||[]).map(c=>"."+CSS.escape(c)).join(""):"";
     const attribute=withClasses&&attr?"["+CSS.escape(attr.name)+"="+CSS.escape(attr.value)+"]":"";
     return tag+names+attribute+(index?":nth-of-type("+index+")":"");
   }).join(" > ");
 }
 function mutateDom(op){
   if(!target||asking||imageBusy||["html","head","body"].includes(target.tag))return;
   const doc=new DOMParser().parseFromString(base,"text/html");
   const el=doc.querySelector(pathToSelector(target.path,true))||doc.querySelector(pathToSelector(target.path,false));
   if(!el||["html","head","body"].includes(el.localName)){setFeedback("Bu öğe statik kaynakta bulunamadı; Yapay zekâ ile düzenle alanını kullanabilirsin.");return}
   if(op==="up"){
     let prev=el.previousElementSibling;
     while(prev&&["script","style"].includes(prev.localName))prev=prev.previousElementSibling;
     if(!prev){setFeedback("Bu bölüm zaten en üstte.");return}
     prev.before(el);
   }else if(op==="down"){
     let next=el.nextElementSibling;
     while(next&&["script","style"].includes(next.localName))next=next.nextElementSibling;
     if(!next){setFeedback("Bu bölüm zaten en altta.");return}
     next.after(el);
   }else if(op==="duplicate"){
     const clone=el.cloneNode(true),suf="-kopya-"+Math.random().toString(36).slice(2,6);
     if(clone.id)clone.id+=suf;
     clone.querySelectorAll("[id]").forEach(n=>{n.id+=suf});
     el.after(clone);
   }else if(op==="remove"){
     el.remove();
   }else return;
   const prefix=/^\s*<!doctype[^>]*>/i.exec(base)?.[0]||"<!DOCTYPE html>";
   const serialized=prefix+"\n"+doc.documentElement.outerHTML;
   if(serialized.length>2000000){setFeedback("Çıktı çok büyük.");return}
   const committed=nextRules(),targetKey=JSON.stringify(target.path),targetPrefix=targetKey.slice(0,-1);
   const kept=op==="remove"?committed.filter(r=>{const k=JSON.stringify(r.path);return k!==targetKey&&!k.startsWith(targetPrefix+",")}):committed;
   elementTools.dismiss();
   checkpoint();showRules(kept);setBase(serialized);setTarget(null);setSkill("");setRecipe(null);
   setFeedback(op==="up"?"Bölüm yukarı taşındı.":op==="down"?"Bölüm aşağı taşındı.":op==="duplicate"?"Bölüm aynı tasarımla çoğaltıldı.":"Bölüm kaldırıldı · Tuval › Geri al ile geri alabilirsin.");
 }
 function transformWithAgent(mode){
   if(asking||imageBusy)return;
   if(project.html!==openedHtml){setFeedback("Bu sırada çıktı değişti. Güncel çıktıyı korumak için sahneyi kapatıp yeniden aç.");return}
   const result=designDocument(base,nextRules());
   if(result!==project.html&&save(result)===false)return;
   onTransformWithAgent?.(mode,result);
 }
 async function suggest(chosen=skill,text=prompt,fromChat=false){
   const input=text.trim();
   const mention=input.startsWith("@")&&catalog.find(entry=>input==="@"+entry.name||input.startsWith("@"+entry.name+" "));
   if(mention)chosen=mention.name;
   const item=catalog.find(entry=>entry.name===chosen);
   const task=(mention?input.slice(mention.name.length+1).trim():input)||item?.instruction;
   if(!target||!task||asking)return;
   const routing=aiBody();
   if(!routing)return;
   setRecipe(null);
    const ticket=++request.current,manualAtStart={...fieldRevision.current};beginCursor(ticket,target.path,"thinking",{fromChat});setAsking(true);setFeedback("");
   try{
     const j=await api("POST","/api/ai/design",{...routing,projectContext:{...routing.projectContext,cihaz:device,marka:designTokens(project.html),secili:{metin:target.label,etiket:target.tag},bilesen:target.tag},prompt:task,skill:chosen,autoModel,tag:target.tag,label:target.label,leaf:target.leaf,current:{...values,text:target.leaf?values.text:undefined}});
      if(!currentCursor(ticket)){clearCursor(ticket);return}spent(j);
     // A delayed suggestion may update only fields the user has not edited since asking.
     const proposed=Object.fromEntries(Object.entries(j.values||{}).filter(([key])=>(fieldRevision.current[key]||0)===(manualAtStart[key]||0)));
     const keptManual=Object.keys(proposed).length<Object.keys(j.values||{}).length;
      const feedback=[j.skill,j.model,keptManual?"Son elle düzenlemelerin korundu":"Öneri tuvalde · henüz kaydedilmedi"].filter(Boolean).join(" · ");
      if(Object.keys(proposed).length){queueCursor(ticket,proposed,{feedback,label:"Öneri tuvalde · kaydedilmedi"});setDelta(d=>({...d,...proposed}))}
      else{clearCursor(ticket);setFeedback(feedback);if(fromChat)report("assistant","Bu sırada elle değiştirdiğin alanlar korundu. Yeni bir istek yazabilirsin.")}
     if(j.recipe&&Object.keys(proposed).length)setRecipe({name:(j.skill||"Tasarım")+" tarifim",instruction:j.recipe,applied:false});
    }catch(e){if(currentCursor(ticket)){post({gm:"design-activity",phase:"error",requestId:ticket,path:target.path,label:"İstek uygulanamadı"});setFeedback(e.message);if(fromChat)report("assistant","Tasarım isteği uygulanamadı: "+e.message);failAuth(e)}else clearCursor(ticket)}finally{if(alive.current&&request.current===ticket&&!cursor.current?.awaiting)setAsking(false)}
 }
 // Only create trusted DOM nodes: user text and alt labels are never interpreted as markup.
 function insertContent(kind){
   if(asking||kind==="section"&&!sectionName.trim()||kind==="image"&&!image)return;
   const el=document.createElement(kind==="section"?"section":"figure");el.id="gitmapp-content-"+crypto.randomUUID();
   if(kind==="section"){
     const title=document.createElement("h2");title.textContent=sectionName.trim();el.append(title);
     if(sectionText.trim()){const body=document.createElement("p");body.textContent=sectionText.trim();el.append(body)}
   }else{
     const pic=document.createElement("img");pic.alt=imageAlt.trim();pic.src=image;pic.style.maxWidth="100%";pic.style.height="auto";el.append(pic);
   }
   const tail=/<\/body\s*>\s*(?:<\/html\s*>)?\s*$/i.exec(base)||/<\/html\s*>\s*$/i.exec(base);
   const at=tail?tail.index:base.length,next=base.slice(0,at)+"\n"+el.outerHTML+"\n"+base.slice(at);
   // Leave space for the runtime, existing media and subsequent edits in the stored project.
   if(next.length>2000000){setFeedback("Çıktı çok büyük. Daha küçük bir görsel seç.");return}
   checkpoint();showRules(nextRules());setBase(next);setTarget(null);setSkill("");setRecipe(null);
   if(kind==="section"){setSectionName("");setSectionText("")}else{setImage("");setImageAlt("")}
   setFeedback(kind==="section"?"Bölüm taslağa eklendi.":"Görsel taslağa eklendi.");
 }
 async function readImage(file){
   const ticket=++imageTicket.current;setImage("");setImageBusy(!!file);if(!file)return;
   let url;
   try{
     if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>8*1024*1024)throw Error("8 MB veya daha küçük PNG, JPEG ya da WebP seç.");
     const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer()),at=(offset,...sig)=>sig.every((v,i)=>bytes[offset+i]===v);
     const valid={"image/png":at(0,137,80,78,71,13,10,26,10),"image/jpeg":at(0,255,216,255),"image/webp":at(0,82,73,70,70)&&at(8,87,69,66,80)};
     if(!valid[file.type])throw Error("Dosya biçimi içeriğiyle uyuşmuyor. PNG, JPEG ya da WebP seç.");
     // Decode and re-encode pixels locally; do not embed an uploaded file's original contents.
     url=URL.createObjectURL(file);const pic=new Image();pic.src=url;await pic.decode();
     const scale=Math.min(1,1024/Math.max(pic.naturalWidth,pic.naturalHeight)),canvas=document.createElement("canvas");
     canvas.width=Math.max(1,Math.round(pic.naturalWidth*scale));canvas.height=Math.max(1,Math.round(pic.naturalHeight*scale));
     canvas.getContext("2d").drawImage(pic,0,0,canvas.width,canvas.height);
     const data=canvas.toDataURL("image/webp",.8);
     if(!/^data:image\/(?:webp|png);base64,/.test(data)||data.length>600000)throw Error("Görsel çok büyük. Daha küçük bir dosya seç.");
     if(ticket===imageTicket.current){setImage(data);setFeedback("Görsel hazır. Açıklama ekleyip taslağa yerleştirebilirsin.")}
   }catch(e){if(ticket===imageTicket.current)setFeedback(e.name==="EncodingError"?"Görsel okunamadı. Başka bir dosya seç.":e.message)}
   finally{if(url)URL.revokeObjectURL(url);if(ticket===imageTicket.current)setImageBusy(false)}
 }
 async function createSkill(){
   const name=customSkill.name.trim(),instruction=customSkill.instruction.trim();
   if(!account||saving||!name||!instruction)return;setSaving(true);
   try{const originalName=editingSkill;
     const {skill:entry}=await api(originalName?"PUT":"POST","/api/design-skills"+(originalName?"/"+encodeURIComponent(originalName):""),{name,instruction});
     setCatalog(items=>[...items.filter(item=>item.name!==entry.name&&item.name!==originalName),entry]);setSkill(entry.name);setEditingSkill("");
     setCustomSkill({name:"",instruction:""});setFeedback("Tasarım talimatı hesabına kaydedildi. Yalnız seçtiğinde kullanılır; güncel isteğin bu stili değiştirebilir.");
   }catch(e){setFeedback(e.message)}finally{setSaving(false)}
 }
 async function removeDesignSkill(entry){
   if(!account||saving||!entry.personal)return;
   if(!confirm("“"+entry.name+"” tasarım talimatı hesabından kaldırılsın mı? Mevcut tasarım değişmez."))return;
   setSaving(true);
   try{await api("DELETE","/api/design-skills/"+encodeURIComponent(entry.name));setCatalog(items=>items.filter(item=>item.name!==entry.name));if(skill===entry.name)setSkill("");if(editingSkill===entry.name){setEditingSkill("");setCustomSkill({name:"",instruction:""})}setFeedback("Tasarım talimatı kaldırıldı. Mevcut tasarım değişmedi.")}
   catch(e){setFeedback(e.message)}finally{setSaving(false)}
 }
 useEffect(()=>{
   commandRef.current=text=>{
     if(asking){setFeedback("Önceki tasarım isteği sürüyor.");return false}
     if(text.length>2000){setFeedback("İsteği 2.000 karaktere kısalt.");return false}
     // Structural commands prepare a form; never save an account skill or choose a file on the user's behalf.
     const action=/^(?:yeni\s+)?(bölüm|görsel|resim|beceri|skill)\s+ekle\b\s*[:,-]?\s*(.*)$/isu.exec(text);
     if(action){
       const kind=action[1].toLocaleLowerCase("tr"),[name,...body]=action[2].split("|"),details=body.join("|").trim();
       const personal=["beceri","skill"].includes(kind),panel=personal?personalPanel:contentPanel;setInspector(true);setAtelierTab("assets");if(personal)setEditingSkill("");
       if(personal)setCustomSkill({name:name.trim().slice(0,80),instruction:details.slice(0,600)});
       else if(kind==="bölüm"){setSectionName(name.trim().slice(0,100));setSectionText(details.slice(0,1500))}
       else setImageAlt(action[2].trim().slice(0,200));
       const info=personal?"Yeni beceri alanları hazır. Talimatı kontrol edip Beceriyi kaydet’e dokun.":kind==="bölüm"?"Bölüm alanları hazır. Başlığı ve metni kontrol edip Bölüm ekle’ye dokun.":"Görsel ekleme alanı hazır. Cihazından bir görsel seç ve Görsel ekle’ye dokun.";
       report("user",text);report("assistant",info);setFeedback(info);
       requestAnimationFrame(()=>{if(panel.current){panel.current.open=true;panel.current.querySelector(kind==="görsel"||kind==="resim"?'input[type="file"]':"input")?.focus()}});return true;
     }
     if(!target){setFeedback("Önce tuvalde bir öğeye veya Sayfa’ya dokun.");return false}
     report("user",text);suggest(skill,text,true);return true;
   };
   return ()=>{commandRef.current=null};
 });
 function download(){
   downloadDesign(resolve(designDocument(base,nextRules())),"text/html;charset=utf-8","gitmapp-tasarim.html");
 }
  function undoDesign(){if(!history.length)return;elementTools.dismiss();request.current++;clearCursor();setAsking(false);setBase(history.at(-1).base);showRules(history.at(-1).rules);setHistory(history.slice(0,-1));setTarget(null);post({gm:"design-clear"});setFeedback("Son değişiklik geri alındı")}
 return html`<div class="studio-scene" role="region" aria-label="Tasarım alanı" ref=${dialog} tabIndex="-1" onKeyDown=${e=>{if(e.key==="Escape"&&!e.defaultPrevented){e.stopPropagation();if(inspector){setInspector(false);toolsToggle.current?.focus()}else if(focusControls.closeHistory?.()){return}else exit()}}}>
  <header class="stage-tools" role="toolbar" aria-label="Tasarım araçları">
   <${StageDevices} stage=${stage} choose=${choose} open=${()=>openTab(designDocument(base,nextRules()))}/>
   <div class="stage-actions">
    <button type="button" aria-label="Öğe seç" title=${selecting?"Seçim açık · Gezinmek için kapat":"Öğe seç"} aria-pressed=${selecting} onClick=${()=>{
     if(selecting){
      if(pending&&!confirm("Bekleyen değişikliklerden vazgeçilsin mi?"))return;
      request.current++;clearCursor();setAsking(false);setTarget(null);setDelta({});setFeedback("");elementTools.dismiss();
     }
     setSelecting(!selecting);post({gm:"design-mode",selecting:!selecting});
    }}><${Icon} n="cursor" s=${19}/><span>Seç</span></button>
    <button type="button" ref=${toolsToggle} aria-label="Tasarım özellikleri" title="Özellikler ve katmanlar" aria-expanded=${inspector} aria-controls="scene-inspector" onClick=${()=>{if(!inspector)post({gm:"design-sections"});setInspector(v=>!v);track("preview_tool",{query:"design-tools"})}}><${Icon} n="panelRight" s=${19}/><span>Özellikler</span></button>
    <button type="button" aria-label="Yan sohbeti aç veya kapat" title="Claude Code tarzı yan sohbet" onClick=${()=>{const btn=document.querySelector(".studio-quick-btn.is-side-chat");if(btn)btn.click();else dispatchEvent(new CustomEvent("gm:dot-open",{detail:{panel:"call"}}))}}><${Icon} n="studioChat" s=${18}/><span>Yan Sohbet</span></button>
    <button type="button" class="stage-save" aria-label="Taslağa kaydet" title="Taslağa kaydet ve önizlemeye dön" disabled=${asking||imageBusy} onClick=${finish}><${Icon} n="check" s=${18}/><span>Kaydet</span></button>
    ${window.GitmappInfoHelp?.render?.("design",{compact:true})}
    <${ComposerActions} top=${true} label="Diğer tasarım araçları" actions=${[
     ["scan","Sığdır",()=>choose("auto"),false,device==="auto"&&userZoom===1],
     ["layout","Tüm sayfayı seç",()=>{setSelecting(true);post({gm:"design-mode",selecting:true});post({gm:"design-page"})}],
     ["plus","Yakınlaştır",()=>{const n=Math.min(2.4,Math.round((userZoom+0.2)*100)/100);pinchBase.current=n;setUserZoom(n)},userZoom>=2.4],
     ["minus","Uzaklaştır",()=>{const n=Math.max(0.5,Math.round((userZoom-0.2)*100)/100);pinchBase.current=n;setUserZoom(n)},userZoom<=0.5],
     ...(Math.abs(userZoom-1)>0.02?[["scan","%100 sıfırla",()=>{pinchBase.current=1;setUserZoom(1)}]]:[]),
     ["undo","Son tasarım değişikliğini geri al",undoDesign,!history.length],
     ...(target?.image&&focusControls.openImage?[["image","Seçili görseli düzenle",()=>focusControls.openImage({url:target.image,name:target.label||"Seçili görsel"})]]:[]),
     ...(onTransformWithAgent?[
     ["sparkles","Uygulamaya çevir",()=>transformWithAgent("app"),asking||imageBusy],
     ["globe","Web sayfasına çevir",()=>transformWithAgent("site"),asking||imageBusy],
     ["edit","Stüdyoya aktar",()=>transformWithAgent("prompt"),asking||imageBusy]
     ]:[]),
     ["download","HTML dosyasını indir",download],
     ["x","Tasarımı kapat ve önizlemeye dön",exit]
    ]}/>
   </div>
  </header>
  <div ref=${workRef} class=${"ds-work"+(inspector?" inspector-on":"")} style=${{"--ds-inspector-w":inspectorW+"px","--ds-inspector-h":inspectorH+"%"}}><div class="ds-board" data-zoomed=${Math.abs(userZoom-1)>0.02} onWheel=${e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();const n=Math.max(0.5,Math.min(2.4,Math.round((userZoom+(e.deltaY<0?0.12:-0.12))*100)/100));pinchBase.current=n;setUserZoom(n)}}} onDoubleClick=${e=>{if(e.target===e.currentTarget)focusControls.toggleFullscreen?.()}}>
   <div class="ds-viewport" ref=${viewport}><iframe title="Tasarım tuvali" sandbox="allow-scripts" ref=${frame} onLoad=${()=>{post({gm:"design-rules",rules:nextRules()});post({gm:"design-mode",selecting});post({gm:"design-sections"});readySource.current=src;if(active)selectInitialElement()}} srcDoc=${src} style=${{width:device==="auto"?"100%":Number(device),height:bounds.height?bounds.height/zoom:"100%",transform:"translateX(-50%) scale("+zoom+")"}}></iframe></div>
   ${elementTools.selection&&html`<${ElementToolsPanel} key=${JSON.stringify(elementTools.selection.target.path)} frame=${frame} tools=${elementTools}
    saved=${selectedDesignRule(nextRules(),elementTools.selection.target.path)?.values}
    onApply=${applyElementTools} onDetails=${openElementDetails} onRequest=${openElementDetails} onImage=${focusControls.openImage}
    onReplaceImage=${({target:tEl,url,dataUrl})=>{
     if(!dataUrl||asking)return;
     const nextBase=replaceHtmlImageUrl(base,tEl,dataUrl,url);
     if(nextBase&&nextBase!==base){checkpoint();showRules(nextRules());setBase(nextBase);setFeedback("Görsel değiştirildi (0 kredi).")}
     else{setFeedback("Seçili görsel güncellenemedi.")}
    }}/>`}
  </div>
  <aside class="ds-panel" id="scene-inspector" hidden=${!inspector} aria-label="Tasarım araçları ve özellikler">
   <div class="ds-inspector-resize" role="separator" aria-label="Özellikler panel boyutunu ayarla" title="Sürükleyerek genişlet/daralt · çift dokunarak sıfırla" onPointerDown=${startInspectorResize} onDoubleClick=${()=>{setInspectorW(w=>w>380?312:440);setInspectorH(h=>h>58?44:66)}}></div>
   <div class="stage-panel-head">
    <div class="gm-atelier-tabs" role="group" aria-label="Atölye paneli">${[["layers","Katmanlar"],["properties","Özellikler"],["assets","İçerik"]].map(([key,label])=>html`<button type="button" key=${key} aria-pressed=${atelierTab===key} onClick=${()=>{setAtelierTab(key);if(key==="layers")post({gm:"design-sections"})}}>${label}</button>`)}</div>
    <button type="button" class="gm-control gm-icon-control" data-control-variant="plain" aria-label="Araçları kapat" onClick=${()=>{setInspector(false);toolsToggle.current?.focus()}}><${Icon} n="x" s=${17}/></button>
   </div>
   <div class="ds-panel-body">
   ${atelierTab==="layers"&&sections.length>0&&html`<div class="section-tools" role="group" aria-label="Sayfa bölümleri (baştan sona)">${sections.map((row,idx)=>html`<button type="button" key=${JSON.stringify(row.path)} onClick=${()=>{setSelecting(true);post({gm:"design-mode",selecting:true});post({gm:"design-section",path:row.path});setAtelierTab("properties")}}><${Icon} n="layers" s=${16}/><span>${(idx+1)+". "+(row.tag?row.tag+" · ":"")+row.label}</span></button>`)}</div>`}
   ${atelierTab==="layers"&&!sections.length&&html`<p class="ds-empty-note">Sayfa bölümleri hazır olduğunda baştan sona burada listelenir.</p>`}
   ${atelierTab==="layers"&&onTransformWithAgent&&html`<div class="ds-agent-card"><strong>Sayfayı dönüştür</strong><p>Tasarımı bir uygulamaya veya siteye dönüştür.</p><div class="ds-agent-actions"><button type="button" class="btn s" disabled=${asking||imageBusy} onClick=${()=>transformWithAgent("app")}>Uygulamaya Çevir</button><button type="button" class="btn g s" disabled=${asking||imageBusy} onClick=${()=>transformWithAgent("site")}>Web Sayfası Yap</button></div></div>`}
   ${atelierTab==="properties"&&(!target?html`<div class="ds-empty-box"><p>${selecting?"Düzenlemek istediğiniz öğeye dokunun veya sayfanın tamamını seçin.":"Şablonda başka bir ekrana geçin, ardından Öğe seç’e dokunun."}</p><button type="button" class="btn g s" onClick=${()=>{setSelecting(true);post({gm:"design-mode",selecting:true});post({gm:"design-page"})}}><${Icon} n="layout" s=${14}/>Tüm sayfayı seç</button></div>`:html`<div class="ds-target"><code>${target.tag}</code><b>${target.label}</b><button type="button" class="btn g s" disabled=${target.tag==="body"} onClick=${()=>post({gm:"design-parent"})}>Üst öğe</button></div>
   ${[true,false].map(basic=>{
    const fields=html`<div class="ds-fields">${Object.entries(designFields).filter(([k])=>["primary","accent","color","backgroundColor","fontSize","text"].includes(k)===basic&&(k!=="text"||target.leaf)&&(!["primary","accent"].includes(k)||target.tag==="body")).map(([k,[name,type,opts]])=>html`<label key=${k} class=${k==="text"?"wide":""}>${name}${Array.isArray(type)?html`<select aria-label=${name} value=${values[k]||""} onChange=${e=>setField(k,e.target.value)}><option value="" disabled=${k!=="icon"}>${k==="icon"?"Simge yok":"Seçin"}</option>${type.map((v,i)=>html`<option key=${v} value=${v}>${opts?.[i]||v}</option>`)}</select>`:html`<input aria-label=${name} type=${type} min=${k==="fontSize"?1:0} max=${type==="number"?opts:undefined} maxLength=${600} value=${type==="color"&&(!values[k]||values[k]==="transparent")?"#ffffff":values[k]??""} onInput=${e=>{if(type!=="number"||e.target.value!==""&&e.target.validity.valid)setField(k,type==="number"?Number(e.target.value):e.target.value)}}/>`}</label>`)}</div>`;
    return basic?html`<div key="base" class="gm8-basic">${fields}</div>`:
     html`<details key="advanced" class="ds-section gm8-advanced"><summary>Stil ve yerleşim</summary>
   ${target.tag!=="body"&&html`<div class="ds-dom-actions" role="group" aria-label="Bölüm ve öğe düzeni"><button type="button" class="gm-control" data-control-variant="soft" disabled=${asking} aria-label="Öğeyi yukarı taşı" title="Üst sıraya taşı" onClick=${()=>mutateDom("up")}>↑ Yukarı</button><button type="button" class="gm-control" data-control-variant="soft" disabled=${asking} aria-label="Öğeyi aşağı taşı" title="Alt sıraya taşı" onClick=${()=>mutateDom("down")}>↓ Aşağı</button><button type="button" class="gm-control" data-control-variant="soft" disabled=${asking} aria-label="Öğeyi çoğalt" title="Aynı tasarımla çoğalt" onClick=${()=>mutateDom("duplicate")}>⧉ Çoğalt</button><button type="button" class="gm-control" data-control-variant="plain" disabled=${asking} aria-label="Öğeyi sil" title="Öğeyi kaldır" onClick=${()=>mutateDom("remove")}>Sil</button></div>`}
   <label>Çalışma stili<select aria-label="Çalışma stili" value="" onChange=${e=>{if(e.target.value)setFields(designPresets[e.target.value])}}><option value="">Stil seçin</option>${Object.keys(designPresets).map(n=>html`<option key=${n}>${n}</option>`)}</select></label>
   <div class="ds-surface-actions"><button type="button" class="gm-control" data-control-variant="soft" onClick=${()=>setFields(designPresets["Çerçevesiz"])}>Çerçevesiz</button><button type="button" class="gm-control" data-control-variant="plain" aria-pressed=${values.backgroundColor==="transparent"} onClick=${()=>setField("backgroundColor",values.backgroundColor==="transparent"?"#ffffff":"transparent")}>Saydam dolgu</button></div>
      ${fields}
     </details>`;
   })}
   <details class="ds-section"><summary>Asistanla düzenle</summary><p>Bir değişiklik yaz veya kayıtlı talimat seç.</p><label>Tasarım talimatı<select aria-label="Tasarım talimatı" value=${skill} disabled=${asking} onChange=${e=>setSkill(e.target.value)}><option value="">Talimat kullanma</option>${catalog.map(item=>html`<option key=${item.name} value=${item.name}>${item.personal?"Benim · ":""}${item.name}</option>`)}</select></label>
   ${catalog.length>0&&html`<div class="ds-quick-skills" role="group" aria-label="Hızlı tasarım becerileri">${catalog.slice(0,5).map(item=>html`<button type="button" key=${item.name} class=${"chip"+(skill===item.name?" on":"")} disabled=${asking} onClick=${()=>setSkill(skill===item.name?"":item.name)}>@${item.name}</button>`)}</div>`}
   <textarea rows="2" aria-label="Seçim için istek" placeholder="İstek yazın veya @beceri adı kullanın" value=${prompt} onInput=${e=>setPrompt(e.target.value)}></textarea><div class="ds-panel-actions"><button type="button" class="btn g s" disabled=${asking||(!prompt.trim()&&!skill)} onClick=${()=>suggest()}>${asking?"Öneri hazırlanıyor…":"Seçim için öner"}</button><button type="button" class="btn s" disabled=${!pending||asking} onClick=${apply}>Seçime uygula</button></div>
   ${account&&recipe?.applied&&html`<label>Beceri adı<input aria-label="Beceri adı" maxlength="80" value=${recipe.name} onInput=${e=>setRecipe({...recipe,name:e.target.value})}/></label><label>Tekrar kullanılacak talimat<textarea aria-label="Tekrar kullanılacak talimat" maxlength="600" value=${recipe.instruction} onInput=${e=>setRecipe({...recipe,instruction:e.target.value})}></textarea></label><button type="button" class="btn g s" disabled=${saving||!recipe.name.trim()||!recipe.instruction.trim()} onClick=${saveRecipe}>Beceri olarak kaydet</button>`}
   </details>`)}
   <div hidden=${atelierTab!=="assets"}><details ref=${contentPanel} class="ds-section"><summary>İçerik ekle</summary><p>Yeni içeriği sayfanın sonuna ekle. İstersen alttaki kutuya “Bölüm ekle: Hakkımızda | Metin” yaz veya sesle söyle.</p>
    <label>Bölüm başlığı<input aria-label="Bölüm başlığı" maxlength="100" value=${sectionName} onInput=${e=>setSectionName(e.target.value)}/></label>
    <label>Bölüm metni<textarea aria-label="Bölüm metni" rows="2" maxlength="1500" value=${sectionText} onInput=${e=>setSectionText(e.target.value)}></textarea></label>
    <button type="button" class="btn s" disabled=${asking||!sectionName.trim()} onClick=${()=>insertContent("section")}>Bölüm ekle</button>
    <label>Görsel dosyası<input type="file" aria-label="Görsel dosyası" accept="image/png,image/jpeg,image/webp" onChange=${e=>{const file=e.target.files?.[0];e.target.value="";readImage(file)}}/></label>
    <label>Görsel açıklaması<input aria-label="Görsel açıklaması" maxlength="200" value=${imageAlt} onInput=${e=>setImageAlt(e.target.value)}/></label>
    <button type="button" class="btn g s" disabled=${asking||imageBusy||!image} onClick=${()=>insertContent("image")}>${imageBusy?"Görsel hazırlanıyor…":"Görsel ekle"}</button>
   </details>
   <details ref=${personalPanel} class="ds-section"><summary>Tasarım talimatlarım</summary><p>${account?"Kayıt isteğe bağlıdır. Talimat yalnız seçtiğinde uygulanır; düzenleyebilir veya kaldırabilirsin.":"Tasarım talimatlarını kaydetmek için giriş yap."}</p>
    ${catalog.filter(entry=>entry.personal).map(entry=>html`<div class="ds-saved-instruction" key=${entry.name}><strong>${entry.name}</strong><p>${entry.instruction}</p><div><button type="button" class="gm-control" data-control-variant="plain" disabled=${saving} onClick=${()=>{setEditingSkill(entry.name);setCustomSkill({name:entry.name,instruction:entry.instruction});setFeedback("Değişikliği kaydettiğinde talimat güncellenir.")}}>Düzenle</button><button type="button" class="gm-control" data-control-variant="plain" disabled=${saving} onClick=${()=>removeDesignSkill(entry)}>Kaldır</button></div></div>`)}
    <label>Yeni beceri adı<input aria-label="Yeni beceri adı" maxlength="80" disabled=${!account||saving} value=${customSkill.name} onInput=${e=>setCustomSkill({...customSkill,name:e.target.value})}/></label>
    <label>Beceri talimatı<textarea aria-label="Beceri talimatı" maxlength="600" disabled=${!account||saving} value=${customSkill.instruction} onInput=${e=>setCustomSkill({...customSkill,instruction:e.target.value})}></textarea></label>
    <button type="button" class="btn g s" disabled=${!account||saving||!customSkill.name.trim()||!customSkill.instruction.trim()} onClick=${createSkill}>${editingSkill?"Değişiklikleri kaydet":"Talimatı kaydet"}</button>${editingSkill&&html`<button type="button" class="gm-control" data-control-variant="plain" disabled=${saving} onClick=${()=>{setEditingSkill("");setCustomSkill({name:"",instruction:""})}}>Düzenlemeyi iptal et</button>`}
   </details>
   </div><p role="status" class="ds-status">${feedback}</p>
   <details open=${figma} class="ds-section" onToggle=${e=>setFigma(e.currentTarget.open)}><summary>Dışa aktar (.html / .svg)</summary><p>Tam sayfayı HTML olarak veya görünen katmanları Figma’ya sürüklenebilir SVG olarak indirebilirsin.</p>
   <div class="ds-panel-actions"><button type="button" class="btn g s" onClick=${download}>HTML indir</button><button type="button" class="btn g s" disabled=${pending} title="Görünen metinleri ve renk yüzeylerini düzenlenebilir vektörler olarak indir" onClick=${()=>{exportRequested.current=true;post({gm:"design-export"})}}>SVG indir (Figma)</button></div></details>
   </div>
  </aside></div></div>`;
}
function studioSource(htmlText){
 const assets={};let count=0;
 const html=String(htmlText||"").replace(/data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]{300,}/g,data=>{
  const key="IMG_"+(++count);assets[key]=data;return "{{"+key+"}}";
 });
 return {html,assets};
}
// Show the affected block without attempting a quadratic line diff on generated HTML.
function changedBlock(previous, current) {
 const oldLines=previous?previous.split("\n"):[], newLines=current?current.split("\n"):[];
 let start=0, lastOld=oldLines.length, lastNew=newLines.length;
 while(start<lastOld && start<lastNew && oldLines[start]===newLines[start])start++;
 while(lastOld>start && lastNew>start && oldLines[lastOld-1]===newLines[lastNew-1]){lastOld--;lastNew--}
 return {start,old:oldLines.slice(start,lastOld),next:newLines.slice(start,lastNew)};
}
// Bağlantı ön kontrolü: sunucuda OAuth açık değilse tarayıcı ham hata sayfasına gönderilmez
const oauthOk=p=>!!(window.__gmHealth||{})[p];
function ghNeedToken(){if(oauthOk("github"))return false;dispatchEvent(new Event("gm:ghtoken"));return true}
function oauthBlocked(p){if(oauthOk(p))return false;if(p==="github"){dispatchEvent(new Event("gm:ghtoken"));return true}dispatchEvent(new CustomEvent("gm:toast",{detail:(p==="google"?"Google":p==="canva"?"Canva":p)+" bağlantısı bu sunucuda henüz açılmadı; yönetici ayarladığında kullanılabilir."}));return true}
// GitHub'a erişim anahtarıyla bağlan (sunucuda OAuth uygulaması olmasa da çalışır)
function GhTokenForm({auth,onDone,compact}){
 const [tok,setTok]=useState(""),[busy,setBusy]=useState(false),[err,setErr]=useState("");
 const owner=useRef(auth.user?.id),account=useRef(auth.user?.id),alive=useRef(true),lock=useRef(false);account.current=auth.user?.id;
 useEffect(()=>()=>{alive.current=false},[]);
 const valid=()=>alive.current&&owner.current===account.current;
 async function go(e){e.preventDefault();if(lock.current||!valid())return;lock.current=true;setBusy(true);setErr("");try{const j=await api("PUT","/api/connect/github-token",{token:tok.trim()});if(!valid())return;auth.patch({github:j.login});setTok("");if(onDone)await onDone(j.login)}catch(er){if(valid())setErr(er.message)}finally{lock.current=false;if(valid())setBusy(false)}}
 return html`<form class=${"ghtok"+(compact?" c":"")} onSubmit=${go}>
  ${!compact&&html`<ol><li><a href="https://github.com/settings/tokens/new?scopes=repo,read:user&description=Gitmapp" target="_blank" rel="noopener">GitHub › Yeni erişim anahtarı</a> sayfasını aç (repo ve read:user izinleri seçili gelir).</li><li>Süreyi seç, en alttaki <b>Generate token</b>'a bas ve <code>ghp_…</code> ile başlayan anahtarı kopyala.</li><li>Buraya yapıştır; anahtar şifreli saklanır ve bir daha gösterilmez.</li></ol>`}
  <div class="ghtok-r"><${Icon} n="github" s=${16}/><input class="in" type="password" autocomplete="off" required value=${tok} onInput=${e=>setTok(e.target.value)} placeholder="ghp_… ya da github_pat_…" aria-label="GitHub erişim anahtarı"/><button class="btn s" disabled=${busy||tok.trim().length<20}>${busy?"Doğrulanıyor…":"Bağla"}</button></div>
  ${err&&html`<p class="ghtok-e" role="alert">${err}</p>`}</form>`}
// Yönetim › GitHub bağlantısı: OAuth uygulaması kurulum sihirbazı
function AdminGitHub({toast}){
 const [st,setSt]=useState(null),[id,setId]=useState(""),[sec,setSec]=useState(""),[busy,setBusy]=useState(false),[err,setErr]=useState("");
 useEffect(()=>{api("GET","/api/admin/github").then(j=>{setSt(j);setId(j.id||"")}).catch(e=>setErr(e.message))},[]);
 const copy=t=>navigator.clipboard?.writeText(t).then(()=>toast("Kopyalandı"));
 async function save(e){e.preventDefault();setBusy(true);setErr("");try{const j=await api("PUT","/api/admin/github",{id:id.trim(),secret:sec.trim()});setSt(j);setSec("");toast(j.verified?"GitHub bağlantısı doğrulandı ve açıldı":"Kaydedildi")}catch(er){setErr(er.message)}setBusy(false)}
 if(!st)return html`<section class="ai-adm">${err?html`<p role="alert">${err}</p>`:html`<p class="sub">Yükleniyor…</p>`}</section>`;
 const row=(l,v)=>html`<div class="gh-copy"><small>${l}</small><code>${v}</code><button type="button" class="btn g s" onClick=${()=>copy(v)}><${Icon} n="copy" s=${13}/>Kopyala</button></div>`;
 return html`<section class="ai-adm">
  <div class="ai-sum"><span><${Icon} n="github" s=${15}/> Durum: <b style=${{color:st.configured?"#34d399":"#facc15"}}>${st.configured?"Açık":"Kapalı"}</b></span><span>Kaynak: <b>${st.source}</b></span><span>GitHub bağlı kullanıcı: <b>${st.users}</b></span></div>
  <div class="box ai-card"><div class="ai-h"><div><h2>1 · GitHub'da OAuth uygulaması oluştur</h2><p>Kullanıcılar “GitHub ile giriş” ve “GitHub hesabımı bağla” ile tek tıkla bağlanır; dallar, commitler ve yayın kendi depolarına gider.</p></div><a class="btn s" href=${"https://github.com/settings/applications/new?oauth_application[name]=Gitmapp&oauth_application[url]="+encodeURIComponent(st.homepage)+"&oauth_application[callback_url]="+encodeURIComponent(st.callback)} target="_blank" rel="noopener"><${Icon} n="external" s=${14}/>GitHub'da aç</a></div>
   ${row("Application name","Gitmapp")}${row("Homepage URL",st.homepage)}${row("Authorization callback URL",st.callback)}
   <p class="sub">“Register application”a bas, açılan sayfada <b>Client ID</b>'yi kopyala ve <b>Generate a new client secret</b> ile secret oluştur.</p></div>
  <form class="box ai-card" onSubmit=${save}><div class="ai-h"><div><h2>2 · Anahtarları buraya yapıştır</h2><p>Kaydederken GitHub'a sorulup doğrulanır; secret şifreli saklanır, geri gösterilmez.</p></div></div>
   <div class="mail-grid"><label>Client ID<input class="in" value=${id} onInput=${e=>setId(e.target.value)} placeholder="Ov23li…" required/></label><label>Client secret ${st.secretSet&&html`<small class="pill-ok">kayıtlı</small>`}<input class="in" type="password" autocomplete="new-password" value=${sec} onInput=${e=>setSec(e.target.value)} placeholder=${st.secretSet?"değiştirmek için yaz":"40 karakter"}/></label></div>
   ${err&&html`<p role="alert">${err}</p>`}
   <div class="mail-act"><button class="btn" disabled=${busy}>${busy?"GitHub'a soruluyor…":"Doğrula ve kaydet"}</button>${st.source==="panel"&&html`<button type="button" class="btn g s" onClick=${async()=>{if(!confirm("Panel ayarı silinsin mi?"))return;setSt(await api("DELETE","/api/admin/github"))}}>Panel ayarını sil</button>`}</div></form>
  <div class="box ai-card"><div class="ai-h"><div><h2>OAuth olmadan</h2><p>Bu ayar yapılmasa da her kullanıcı Sürüm kontrolü › GitHub sekmesinden kişisel erişim anahtarıyla (ghp_…) bağlanabilir.</p></div></div></div>
 </section>`}
// Yönetim › Google & Workspace: OAuth uygulaması kurulum sihirbazı
function AdminGoogle({toast}){
 const [st,setSt]=useState(null),[id,setId]=useState(""),[sec,setSec]=useState(""),[pickerKey,setPickerKey]=useState(""),[projectNumber,setProjectNumber]=useState(""),[showPicker,setShowPicker]=useState(false),[busy,setBusy]=useState(false),[err,setErr]=useState("");
 useEffect(()=>{api("GET","/api/admin/google").then(j=>{setSt(j);setId(j.id||"");setProjectNumber(j.projectNumber||"");if(j.pickerKeySet||j.projectNumber)setShowPicker(true)}).catch(e=>setErr(e.message))},[]);
 const copy=t=>navigator.clipboard?.writeText(t).then(()=>toast("Kopyalandı"));
 async function save(e){e.preventDefault();setBusy(true);setErr("");try{const payload={id:id.trim(),secret:sec.trim()};if(showPicker){if(pickerKey.trim())payload.pickerKey=pickerKey.trim();payload.projectNumber=projectNumber.trim()}const j=await api("PUT","/api/admin/google",payload);setSt(j);setSec("");setPickerKey("");toast(j.verified?"Google OAuth doğrulandı ve açıldı":"Kaydedildi")}catch(er){setErr(er.message)}setBusy(false)}
 if(!st)return html`<section class="ai-adm">${err?html`<p role="alert">${err}</p>`:html`<p class="sub">Yükleniyor…</p>`}</section>`;
 const row=(l,v)=>html`<div class="gh-copy"><small>${l}</small><code>${v}</code><button type="button" class="btn g s" onClick=${()=>copy(v)}><${Icon} n="copy" s=${13}/>Kopyala</button></div>`;
 return html`<section class="ai-adm">
  <div class="ai-sum"><span><${Icon} n="globe" s=${15}/> Durum: <b style=${{color:st.configured?"#34d399":"#facc15"}}>${st.configured?"Açık":"Kapalı"}</b></span><span>Kaynak: <b>${st.source}</b></span><span>Google girişli kullanıcı: <b>${st.users}</b></span><span>Workspace bağlı: <b>${st.workspaceUsers||0}</b></span></div>
  <div class="box ai-card"><div class="ai-h"><div><h2>1 · Google Cloud'da OAuth istemcisi hazırla</h2><p>Kullanıcılar “Google ile devam et” ile giriş yapar ve Gmail, Drive, E-Tablo ile Takvim'i tek tıkla bağlayıp Stüdyo'da kullanır.</p></div><a class="btn s" href="https://console.cloud.google.com/apis/credentials/oauthclient" target="_blank" rel="noopener"><${Icon} n="external" s=${14}/>Google Cloud'da aç</a></div>
   <div style=${{display:"flex",flexWrap:"wrap",gap:"8px",marginBottom:"10px"}}>
    <a class="btn g s" href="https://console.cloud.google.com/auth/overview" target="_blank" rel="noopener">OAuth İzin Ekranı ↗</a>
    <a class="btn g s" href="https://console.cloud.google.com/apis/library/gmail.googleapis.com" target="_blank" rel="noopener">Gmail API ↗</a>
    <a class="btn g s" href="https://console.cloud.google.com/apis/library/drive.googleapis.com" target="_blank" rel="noopener">Drive API ↗</a>
    <a class="btn g s" href="https://console.cloud.google.com/apis/library/sheets.googleapis.com" target="_blank" rel="noopener">Sheets API ↗</a>
    <a class="btn g s" href="https://console.cloud.google.com/apis/library/calendar-json.googleapis.com" target="_blank" rel="noopener">Takvim API ↗</a>
   </div>
   ${row("Authorized JavaScript origin",st.homepage)}
   ${row("Redirect URI · Giriş (OAuth)",st.callbacks?.auth||"")}
   ${row("Redirect URI · Google Workspace",st.callbacks?.workspace||"")}
   ${row("Redirect URI · Gmail / Posta",st.callbacks?.gmail||"")}
   <p class="sub">İzin ekranında <b>External</b> seçip uygulama yayına alınana kadar test kullanıcılarına kendi Gmail adresini eklemeyi unutma.</p></div>
  <form class="box ai-card" onSubmit=${save}><div class="ai-h"><div><h2>2 · Client ID ve Client Secret'ı yapıştır</h2><p>Kaydederken Google OAuth sunucusuyla canlı doğrulanır; secret şifreli saklanır, yeniden başlatma gerekmez.</p></div></div>
   <div class="mail-grid" style=${{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(240px,1fr))",gap:"12px"}}><label>Client ID<input class="in" aria-label="Google Client ID" value=${id} onInput=${e=>setId(e.target.value)} placeholder="123456-abc.apps.googleusercontent.com" required/></label><label>Client secret ${st.secretSet&&html`<small class="pill-ok">kayıtlı</small>`}<input class="in" aria-label="Google Client Secret" type="password" autocomplete="new-password" value=${sec} onInput=${e=>setSec(e.target.value)} placeholder=${st.secretSet?"değiştirmek için yaz":"GOCSPX-…"}/></label></div>
   <div style=${{marginTop:"10px"}}><button type="button" class="btn g s" onClick=${()=>setShowPicker(v=>!v)}>${showPicker?"Google Picker ayarlarını gizle":"Opsiyonel: Google Picker API anahtarı ekle"}</button></div>
   ${showPicker&&html`<div class="mail-grid" style=${{marginTop:"10px",display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(240px,1fr))",gap:"12px"}}><label>Google Picker API Key ${st.pickerKeySet&&html`<small class="pill-ok">kayıtlı</small>`}<input class="in" aria-label="Google Picker API Key" type="password" autocomplete="off" value=${pickerKey} onInput=${e=>setPickerKey(e.target.value)} placeholder=${st.pickerKeySet?"değiştirmek için yaz":"AIza…"}/></label><label>Google Cloud Project Number<input class="in" aria-label="Google Cloud Project Number" value=${projectNumber} onInput=${e=>setProjectNumber(e.target.value)} placeholder="123456789012"/></label></div>`}
   ${err&&html`<p role="alert">${err}</p>`}
   <div class="mail-act"><button class="btn" disabled=${busy}>${busy?"Google'a soruluyor…":"Doğrula ve kaydet"}</button>${st.source==="panel"&&html`<button type="button" class="btn g s" onClick=${async()=>{if(!confirm("Google OAuth panel ayarı silinsin mi?"))return;setSt(await api("DELETE","/api/admin/google"))}}>Panel ayarını sil</button>`}</div></form>
 </section>`}
function VersionPanel({appId,content,active,initialSource,auth,health,close,saveProject,openAuth,onWork,onDetach,draftMessage=""}){
 const dialog=useRef(null), [source,setSource]=useState(initialSource||active?.source||"gitmapp");
 const [name,setName]=useState(active?.source===source?active.name:""),[catalog,setCatalog]=useState(null),[detail,setDetail]=useState(null);
 const [revision,refresh]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(""),[connectionIssue,setConnectionIssue]=useState(false),[notice,setNotice]=useState("");
 const [message,setMessage]=useState(()=>draftMessage||""),[newName,setNewName]=useState(""),[creating,setCreating]=useState(false);
 const [repoInput,setRepoInput]=useState(""),[linking,setLinking]=useState(false);
 function report(failure){
  setError(failure.message);setConnectionIssue([401,403,404,412].includes(failure.status));
 }
 const apiPath="/api/apps/"+appId+"/git", suffix="?source="+source;
 const bound=active?.source===source && active?.name===name && (source==="gitmapp"||active?.repo===catalog?.repo);
 const snapshot=detail?.name===name && detail?.source===source?detail:null;
 const stale=bound && snapshot && snapshot.head!==active.head;
 const difference=snapshot && content!==snapshot.html;
 useEffect(()=>{const el=dialog.current,prev=document.activeElement;el.showModal();return()=>{el.close();if(prev?.isConnected)prev.focus()}},[]);
 useEffect(()=>{
  let current=true;
  setCatalog(null);setDetail(null);setError("");
  if(appId&&auth.user){
   api("GET",apiPath+suffix).then(data=>{
    if(!current)return;
    setCatalog({...data,page:1});if(!data.setup)setName(n=>n||data.defaultBranch);
   }).catch(e=>{if(current)report(e)});
  }
  return ()=>{current=false};
 },[appId,auth.user?.id,source,revision]);
 useEffect(()=>{
  let current=true;
  setDetail(null);
  if(catalog && !catalog.setup && name){
   api("GET",apiPath+"/branch"+suffix+"&name="+encodeURIComponent(name)+"&repo="+encodeURIComponent(catalog.repo||""))
    .then(data=>{if(current)setDetail({...data,html:data.html??"",history:Array.isArray(data.history)?data.history:[],name,source})}).catch(e=>{if(current)report(e)});
  }
  return ()=>{current=false};
 },[catalog,name,source]);
 async function action(fn){
  if(busy)return;
  setBusy(true);setError("");setNotice("");
  try{await fn()}catch(e){report(e)}finally{setBusy(false)}
 }
 function selectSource(next){
  if(next===source)return;
  setCatalog(null);setDetail(null);setName(active?.source===next?active.name:"");
  setSource(next);setNewName("");setCreating(false);setLinking(false);setNotice("");setError("");
 }
 function context(head,branch=name){return {source,name:branch,head,repo:catalog.repo}}
 async function createBranch(){
  const branch=newName.trim();
  const result=await api("POST",apiPath+"/branches"+suffix,{name:branch,base:name,head:snapshot.head,repo:catalog.repo});
  if(!active||bound)onWork(context(result.head,branch));
  setDetail(null);setName(branch);setNewName("");setCreating(false);
  setNotice(branch+" dalı oluşturuldu.");refresh(x=>x+1);
 }
 async function commit(){
  const result=await api("POST",apiPath+"/commits"+suffix,{name,head:snapshot.head,html:content,message,repo:catalog.repo});
  onWork(context(result.head));setMessage("");setNotice(name+" dalına commit kaydedildi.");refresh(x=>x+1);
 }
 function checkout(){
  if(content!==snapshot.html && !confirm("Çalışma alanındaki index.html seçili dalın sürümüyle değiştirilsin mi?"))return;
  if(onWork(context(snapshot.head),snapshot.html)===false)return;close();
 }
 const block=useMemo(()=>difference?changedBlock(snapshot.html||"",content):null,[snapshot,content]);
 function lines(items,sign){
  const other=sign==="+"?block.old:block.next;
  return items.slice(0,16).map((line,i)=>{
   let first=0;const pair=other[i]||"";
   while(first<line.length&&first<pair.length&&line[first]===pair[first])first++;
   const start=Math.max(0,first-55),end=start+280;
   return html`<div key=${sign+i} class=${sign==="+"?"vc-add":"vc-del"}>${sign} ${start?"…":""}${line.slice(start,end)}${line.length>end?"…":""}</div>`;
  });
 }
 async function connectGitHub(privateRepos=false){
  if(ghNeedToken())return;
  const j=await api("POST","/api/auth/link");
  location.href=API+"/api/auth/oauth/github/start?return_to=versions&link="+encodeURIComponent(j.link)+(privateRepos?"&scope=private":"");
 }
 const linkForm=()=>html`<form class="vc-tools" onSubmit=${e=>{e.preventDefault();action(async()=>{await api("POST",apiPath+"/link",{repo:repoInput.trim()});setCatalog(null);setName("");setLinking(false);setRepoInput("");refresh(x=>x+1)})}}>
 <label class="vc-field">GitHub depon<input class="in" value=${repoInput} onInput=${e=>setRepoInput(e.target.value)} placeholder=${(auth.user?.github||"kullanici")+"/proje"} required/></label><button class="btn g s" disabled=${busy||!repoInput.trim()}>Mevcut depoyu bağla</button></form>`;
 const closePanel=()=>{if(!busy)close()};
 return ReactDOM.createPortal(html`<dialog ref=${dialog} class="vc-dialog" aria-labelledby="vc-heading" onCancel=${e=>{e.preventDefault();closePanel()}}>
 <header><div><h2 id="vc-heading">Sürüm kontrolü</h2><small>${active?"Çalışma dalı · "+(active.source==="github"?"GitHub":"Gitmapp")+" / "+active.name:"Proje çalışma alanı"}</small></div><button class="ib" title="Kapat" disabled=${busy} onClick=${closePanel}><${Icon} n="x"/></button></header>
 <div class="vc-body">
 ${!appId||!auth.user?html`<p>Projenin dalları ve commit geçmişi hesabında saklanır.</p><button class="btn" disabled=${busy} onClick=${()=>auth.user?action(async()=>{if(!await saveProject())throw new Error("Proje kaydedilemedi. Bağlantınızı kontrol edip tekrar deneyin.")}):(close(),openAuth("Sürüm kontrolü için giriş yapın."))}>${auth.user?"Projeyi kaydet ve başla":"Giriş yap"}</button>`:html`
 <div class="vc-tools"><div class="seg" role="group" aria-label="Sürüm kaynağı">${[["gitmapp","Gitmapp"],["github","GitHub"]].map(([k,label])=>html`<button key=${k} aria-pressed=${source===k} class=${source===k?"on":""} disabled=${busy} onClick=${()=>selectSource(k)}>${label}</button>`)}</div>
 <button class="ib" disabled=${busy} onClick=${()=>refresh(x=>x+1)} title="Dalları ve commitleri yenile"><${Icon} n="refresh" s=${16}/></button></div>
 ${catalog?.setup==="account"?html`<div class="vc-gh"><p><b>GitHub hesabını bağla.</b> Dallar, commitler ve yayın kendi GitHub deponda tutulur.</p>${health.github&&html`<button class="btn" disabled=${busy} onClick=${()=>action(()=>connectGitHub())}><${Icon} n="github" s=${15}/> GitHub ile tek tıkla bağla</button><div class="oa-or"><span>ya da erişim anahtarıyla</span></div>`}
 <${GhTokenForm} auth=${auth} onDone=${login=>{refresh(x=>x+1)}}/>
 ${!health.github&&auth.user?.admin&&html`<p class="sub">Yönetici: tek tıkla bağlanma için <a href="#github-ayar" onClick=${()=>close()}>Yönetim › GitHub bağlantısı</a> sayfasından OAuth uygulamasını kur.</p>`}
 <p class="sub">İstersen <b>Gitmapp</b> sekmesinde de dal ve commit kullanabilirsin.</p></div>`:
 catalog?.setup==="repository"?html`<p>Bu proje için @${auth.user.github} hesabında herkese açık bir depo oluştur. Uygulama kodu ilk GitHub commit’iyle eklenir. Mevcut bir deponu da bağlayabilirsin.</p><button class="btn" disabled=${busy} onClick=${()=>action(async()=>{await api("POST",apiPath+"/repository");refresh(x=>x+1)})}>Herkese açık depo oluştur</button>${linkForm()}`:
 catalog?html`<div class="vc-tools"><small>${catalog.repo||"Gitmapp proje deposu"} · index.html</small>${source==="github"&&html`<button class="btn g s" disabled=${busy} onClick=${()=>setLinking(!linking)}>Depo ayarları</button>`}</div>
 ${source==="github"&&linking&&html`${linkForm()}${catalog.custom&&html`<button class="btn g s" disabled=${busy} onClick=${()=>action(async()=>{await api("POST",apiPath+"/unlink",{repo:catalog.repo});setCatalog(null);setName("");setLinking(false);refresh(x=>x+1)})}>Depo bağlantısını kaldır</button>`}`}
 <div class="vc-tools"><label class="vc-field">Dal<select aria-label="Dal" class="in" value=${name} disabled=${busy} onChange=${e=>{setName(e.target.value);setError("");setNotice("")}}>${[...new Set([name,catalog.defaultBranch,...catalog.branches].filter(Boolean))].map(b=>html`<option value=${b} key=${b}>${b}</option>`)}</select></label>
 <button class="btn g s" disabled=${busy||!snapshot||stale} aria-expanded=${creating} onClick=${()=>setCreating(!creating)}>Yeni dal</button></div>
 ${catalog.more&&html`<button class="btn g s" disabled=${busy} onClick=${()=>action(async()=>{const page=catalog.page+1,d=await api("GET",apiPath+suffix+"&page="+page);setCatalog({...d,page,branches:[...catalog.branches,...d.branches]})})}>Diğer dalları göster</button>`}
 ${creating&&html`<form class="vc-tools" onSubmit=${e=>{e.preventDefault();action(createBranch)}}><label class="vc-field">Yeni dal adı<input class="in" required maxlength="250" placeholder="tasarim/yeni-menu" value=${newName} onInput=${e=>setNewName(e.target.value)}/></label><button class="btn s" disabled=${busy||!snapshot||stale||!newName.trim()}>Dal oluştur</button></form>`}
 ${snapshot&&html`<section class="vc-section"><div class="vc-tools"><h3>Çalışma dosyası</h3><code>${String(snapshot.head||"—").slice(0,7)}</code></div>
 ${block?html`<details><summary>index.html · Değişen bölümü göster</summary><pre>${lines(block.old,"-")}${block.old.length>16?"…\n":""}${lines(block.next,"+")}${block.next.length>16?"…":""}</pre></details>`:html`<p>Çalışma dosyası bu dalla güncel.</p>`}
 ${stale&&html`<p role="alert">Bu dal başka bir yerde güncellendi. Farkı inceleyip yeni sürümü açabilir veya taslağınla devam edebilirsin.</p>`}
 <div class="vc-tools">${snapshot.html!==null&&html`<button class="btn g s" disabled=${busy} onClick=${checkout}>Dal sürümünü aç</button>`}
 ${(active&&!bound||stale)&&html`<button class="btn g s" disabled=${busy} onClick=${()=>{if(onWork(context(snapshot.head))===false)return;setNotice("Taslak "+name+" dalı üzerinde çalışıyor.")}}>Bu taslakla dalda çalış</button>`}</div>
 <form onSubmit=${e=>{e.preventDefault();action(commit)}}><label class="vc-field">Commit mesajı<input class="in" maxlength="200" value=${message} onInput=${e=>setMessage(e.target.value)} placeholder="Örneğin: Mobil menüyü sadeleştir"/></label><button class="btn" disabled=${busy||!difference||!message.trim()||stale||(active&&!bound)}>${source==="github"?"GitHub’a commit gönder":"Commit kaydet"}</button></form></section>
 <section class="vc-section"><h3>Son commitler</h3><ol class="vc-history">${snapshot.history.map(h=>html`<li key=${h.sha}><code>${String(h.sha||"").slice(0,7)}</code><span>${h.message}</span><time>${h.created?new Date(h.created).toLocaleDateString("tr-TR"):""}</time></li>`)}</ol></section>`}
 `:null}
 ${(!catalog||(!catalog.setup&&!snapshot))&&!error&&html`<p role="status">Dal bilgileri yükleniyor…</p>`}
 ${active&&html`<button class="btn g s" disabled=${busy} onClick=${()=>{onDetach();close()}}>Çalışmayı proje taslağına aktar</button>`}`}
 ${source==="github"&&error&&!catalog&&auth.user?.github&&linkForm()}
 ${source==="github"&&error&&connectionIssue&&health.github&&html`<div class="vc-tools"><button class="btn g s" disabled=${busy} onClick=${()=>action(()=>connectGitHub())}>GitHub hesabını yeniden bağla</button><button class="btn g s" disabled=${busy} onClick=${()=>action(()=>connectGitHub(true))}>Özel depolar için erişim iste</button></div>`}
 ${error&&html`<p class="vc-error" role="alert">${error}</p>`}${notice&&html`<p role="status">${notice}</p>`}</div></dialog>`,document.body);
}

// v6.41.0 Proje güncellemeleri: bu projede yapılan üretim ve düzenlemeler, en yeni üstte (catalog/project-updates.js).
function ProjectUpdates({msgs,limit=50,compact=false}){
 const lib=window.GM_PROJECT_UPDATES,items=lib?lib.entries(msgs,limit):[];
 if(!items.length)return html`<p class=${compact?"sp-empty":"pu-empty"}>${compact?"Üretim ve düzenlemeler burada sırayla görünür.":"Bu projede henüz bir üretim ya da düzenleme yok. Yaptığın her değişiklik burada tarihiyle görünür."}</p>`;
 const when=t=>t?new Date(t).toLocaleString("tr-TR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}):"";
 const statuses={running:["refresh","Çalışıyor"],waiting:["clock","Kontrol bekliyor"],failed:["alert","Hata"],stopped:["stop","Durduruldu"],done:["check","Tamamlandı"],plan:["list","Plan hazır"]};
 return html`<ol class=${"pu-list"+(compact?" compact":"")} aria-label="Proje güncellemeleri">${items.map(item=>{
  const state=item.status==="done"&&item.kind==="plan"?"plan":item.status;
  const [symbol,label]=statuses[state];
  return html`<li key=${item.id} class=${"pu-item pu-"+item.status} data-work-state=${state}><${Icon} n=${symbol} s=${16}/><span class="pu-copy"><strong>${item.title}</strong>${!compact&&item.summary&&html`<span class="pu-sum">${item.summary}</span>`}<small>${[item.kindLabel,when(item.at),lib.details(item,false)].filter(Boolean).join(" · ")}</small></span><span class="pu-state">${label}</span></li>`;
 })}</ol>`;
}
function StudioChanges({before,after}){
 const change=useMemo(()=>changedBlock(before,after),[before,after]);
 if(!change.old.length&&!change.next.length)return html`<p>Önceki sürümle aynı.</p>`;
 return html`<div class="studio-changes"><b>Değişen bölüm</b>
 ${[["Önceki sürüm",change.old],["Çalışma kopyası",change.next]].map(([title,lines])=>html`<section key=${title}><h3>${title} · ${lines.length?(change.start+1)+"–"+(change.start+lines.length)+". satırlar":"Satır yok"}</h3><pre class="mono" tabindex="0" aria-label=${title}>${lines.join("\n")}</pre></section>`)}
 </div>`;
}
// Asistan için uygulamanın kısa özeti: başlık ve ekran/bölüm başlıkları (asistan hangi projede olduğunu bilsin)
function outlineOf(h){if(!h)return null;const t=(/<title[^>]*>([^<]{1,80})/i.exec(h)||[])[1]||"";const hs=[...h.matchAll(/<h[1-3][^>]*>([\s\S]{1,120}?)<\/h[1-3]>/gi)].map(m=>m[1].replace(/<[^>]+>/g,"").replace(/\s+/g," ").trim()).filter(Boolean);return {baslik:t.trim(),bolumler:[...new Set(hs)].slice(0,10),boyutKB:+(h.length/1024).toFixed(1),oyun:/<canvas|requestAnimationFrame/i.test(h)}}
// ---------- Medya Stüdyosu: Higgsfield ile üret, Canva'da tasarla → önizle → sahneye ekle ----------
/* ================= v5.68 — MEDYA GÖRÜNTÜLEYİCİ ve BAĞLANTI PANELİ =================
   openViewer(items,i) her yerden tam ekran görüntüleyiciyi açar: parmakla iki parmak yakınlaştırma,
   tekerlek/+/- ile yakınlaştırma, sürükleyerek kaydırma, çift dokunuşla 2,5x, kaydırarak önceki/sonraki,
   indirme, paylaşma ve bağlantı kopyalama. AppPanel, Higgsfield/Canva gibi bağlantıların çıktısını
   sohbet ya da sayfa içinde büyütülebilir bir kartta gösterir. */
const openViewer=(items,i=0,meta={})=>dispatchEvent(new CustomEvent("gm:viewer",{detail:{items:(items||[]).filter(x=>x&&x.url),i,meta}}));
const APP_BRAND={openai:["OpenAI Görsel","#10a37f","image"],higgsfield:["Higgsfield","#d4ff3a","sparkles"],canva:["Canva","#7d2ae8","palette"],gitmapp:["Gitmapp","#e4ff3d","image"],depo:["Depo","#f59e0b","box"]};
const appKey=s=>String(s||"").toLowerCase().replace(/[^a-z]/g,"");
function AppMark({app,s=18}){const b=APP_BRAND[appKey(app)]||[app,"#9a9a93","plug"];return html`<span class="app-mark" style=${{width:s,height:s,background:b[1]}} aria-hidden="true"><${Icon} n=${b[2]} s=${Math.round(s*.62)} c="#0a0a0a" w=${2.2}/></span>`}
async function mediaDownload(m){try{const response=await fetch(m.url);if(!response.ok)throw new Error("Medya indirilemedi");const b=await response.blob();const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=(m.name||"gitmapp")+"."+(m.type==="video"?"mp4":(b.type.split("/")[1]||"png").replace("jpeg","jpg"));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}catch(e){window.open(m.url,"_blank","noopener")}}
async function mediaShare(m,toast){try{if(navigator.share){if(navigator.canShare){try{const b=await (await fetch(m.url)).blob();const f=new File([b],"gitmapp."+(m.type==="video"?"mp4":"png"),{type:b.type});if(navigator.canShare({files:[f]})){await navigator.share({files:[f]});return}}catch(e){}}if(/^https?:/.test(m.url)){await navigator.share({url:m.url});return}}await navigator.clipboard.writeText(m.url);toast&&toast("Bağlantı kopyalandı")}catch(e){if(e?.name!=="AbortError")toast&&toast("Paylaşılamadı")}}
function MediaViewerHost({toast}){
 const [v,setV]=useState(null);
 useEffect(()=>{const h=e=>setV(e.detail.items.length?e.detail:null);addEventListener("gm:viewer",h);return()=>removeEventListener("gm:viewer",h)},[]);
 return v&&html`<${MediaViewer} key=${v.items.map(x=>x.url).join("|")} items=${v.items} start=${v.i} meta=${v.meta} toast=${toast} close=${()=>setV(null)}/>`;
}
function MediaViewer({items,start=0,meta={},toast,close}){
 const [i,setI]=useState(Math.min(start,items.length-1));const [z,setZ]=useState({s:1,x:0,y:0});const [ui,setUi]=useState(true);
 const box=useRef(null),pts=useRef(new Map()),g=useRef(null),lastTap=useRef(0);
 const m=items[i],vid=m.type==="video";
 const reset=()=>setZ({s:1,x:0,y:0});
 const go=d=>{if(items.length<2)return;setI(k=>(k+d+items.length)%items.length);reset()};
 const zoomAt=(ns,cx,cy)=>setZ(o=>{ns=Math.max(1,Math.min(6,ns));if(ns===1)return {s:1,x:0,y:0};const r=box.current.getBoundingClientRect();const px=cx-r.left-r.width/2,py=cy-r.top-r.height/2;const k=ns/o.s;return {s:ns,x:px-(px-o.x)*k,y:py-(py-o.y)*k}});
 const zoomBy=f=>{const r=box.current.getBoundingClientRect();zoomAt(z.s*f,r.left+r.width/2,r.top+r.height/2)};
 useEffect(()=>{const k=e=>{if(e.key==="Escape")close();else if(e.key==="ArrowRight")go(1);else if(e.key==="ArrowLeft")go(-1);else if(e.key==="+"||e.key==="=")zoomBy(1.4);else if(e.key==="-")zoomBy(1/1.4);else if(e.key==="0")reset();else if(e.key.toLowerCase()==="f"){const el=box.current?.closest(".mv");document.fullscreenElement?document.exitFullscreen?.():el?.requestFullscreen?.().catch(()=>{})}};addEventListener("keydown",k);document.body.style.overflow="hidden";return()=>{removeEventListener("keydown",k);document.body.style.overflow=""}},[z,i]);
 const down=e=>{if(vid)return;box.current.setPointerCapture?.(e.pointerId);pts.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pts.current.size===2){const [a,b]=[...pts.current.values()];g.current={pinch:Math.hypot(a.x-b.x,a.y-b.y),s:z.s,cx:(a.x+b.x)/2,cy:(a.y+b.y)/2}}
  else g.current={x:e.clientX,y:e.clientY,ox:z.x,oy:z.y,t:Date.now()}};
 const move=e=>{if(!pts.current.has(e.pointerId)||!g.current)return;pts.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pts.current.size===2&&g.current.pinch){const [a,b]=[...pts.current.values()];zoomAt(g.current.s*Math.hypot(a.x-b.x,a.y-b.y)/g.current.pinch,g.current.cx,g.current.cy);return}
  if(z.s>1)setZ(o=>({...o,x:g.current.ox+e.clientX-g.current.x,y:g.current.oy+e.clientY-g.current.y}))};
 const up=e=>{const st=g.current;pts.current.delete(e.pointerId);if(!st||pts.current.size)return;g.current=null;if(st.pinch)return;
  const dx=e.clientX-st.x,dy=e.clientY-st.y;
  if(z.s===1&&Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.4){go(dx<0?1:-1);return}
  if(z.s===1&&dy>110&&Math.abs(dy)>Math.abs(dx)*1.4){close();return}
  if(Math.abs(dx)<6&&Math.abs(dy)<6){const now=Date.now();if(now-lastTap.current<300){z.s>1?reset():zoomAt(2.5,e.clientX,e.clientY);lastTap.current=0}else{lastTap.current=now;setTimeout(()=>{if(lastTap.current===now)setUi(u=>!u)},310)}}};
 const wheel=e=>{if(vid)return;e.preventDefault();zoomAt(z.s*Math.exp(-e.deltaY*.0018),e.clientX,e.clientY)};
 useEffect(()=>{const el=box.current;if(!el)return;el.addEventListener("wheel",wheel,{passive:false});return()=>el.removeEventListener("wheel",wheel)});
 return html`<div class=${"mv"+(ui?"":" bare")} role="dialog" aria-modal="true" aria-label=${(meta.title||"Medya")+" görüntüleyici"}>
  <header class="mv-top">${meta.app&&html`<${AppMark} app=${meta.app} s=${22}/>`}<b>${meta.title||m.name||"Görüntüleyici"}</b>${items.length>1&&html`<span class="mv-n">${i+1} / ${items.length}</span>`}<span style=${{flex:1}}></span>
   ${!vid&&html`<div class="mv-zoom"><button type="button" aria-label="Uzaklaştır (−)" onClick=${()=>zoomBy(1/1.4)}>−</button><button type="button" class="mv-pct" aria-label="Sığdır (0)" onClick=${reset}>${Math.round(z.s*100)}%</button><button type="button" aria-label="Yakınlaştır (+)" onClick=${()=>zoomBy(1.4)}>+</button></div>`}
   <button type="button" class="mv-b" aria-label="İndir" title="İndir" onClick=${()=>mediaDownload(m)}><${Icon} n="download" s=${17}/></button>
   <button type="button" class="mv-b" aria-label="Paylaş" title="Paylaş" onClick=${()=>mediaShare(m,toast)}><${Icon} n="share" s=${17}/></button>
   <button type="button" class="mv-b" aria-label="Kapat (Esc)" title="Kapat (Esc)" onClick=${close}><${Icon} n="x" s=${19}/></button></header>
  <div class="mv-stage" ref=${box} onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up} style=${{cursor:vid?"auto":z.s>1?"grab":"zoom-in"}}>
   ${vid?html`<video src=${m.url} controls autoplay playsinline loop></video>`:html`<img src=${m.url} alt=${m.name||"Görsel"} draggable="false" style=${{transform:`translate(${z.x}px,${z.y}px) scale(${z.s})`}}/>`}
   ${items.length>1&&html`<button type="button" class="mv-nav l" aria-label="Önceki (←)" onClick=${e=>{e.stopPropagation();go(-1)}} onPointerDown=${e=>e.stopPropagation()}><${Icon} n="chevLeft" s=${22}/></button><button type="button" class="mv-nav r" aria-label="Sonraki (→)" onClick=${e=>{e.stopPropagation();go(1)}} onPointerDown=${e=>e.stopPropagation()}><${Icon} n="chevRight" s=${22}/></button>`}
  </div>
  <footer class="mv-foot">${items.length>1&&html`<div class="mv-thumbs">${items.map((x,k)=>html`<button type="button" key=${k} class=${k===i?"on":""} aria-label=${(k+1)+". medya"} onClick=${()=>{setI(k);reset()}}>${x.type==="video"?html`<${Icon} n="video" s=${16}/>`:html`<img src=${x.thumb||x.url} alt=""/>`}</button>`)}</div>`}
   <small class="mv-hint">${GMD.touch()?"İki parmakla yakınlaştır · çift dokun · kaydırarak geç · aşağı çekerek kapat":"Tekerlek ile yakınlaştır · çift tıkla · ← → geç · + − 0 · F tam ekran · Esc kapat"}</small></footer>
 </div>`;
}
function ViewerBridge({url,done}){useEffect(()=>{if(url){openViewer([{url,type:/\.(mp4|webm|mov)(\?|$)/i.test(url)?"video":"image"}],0,{title:"Görsel"});done()}},[url]);return null}
// Sohbette ya da sayfada bağlantı çıktısı: "Higgsfield entegrasyonu kullanıldı" + büyütülebilir galeri
function AppPanel({app,title,items,note,actions,used=true,id}){
 const key="appPanel:"+(id||"genel");const [st,setSt]=useState(()=>LS.get(key,{open:true,size:"m"})||{open:true,size:"m"});
 const save=p=>{const n={...st,...p};setSt(n);LS.set(key,n)};
 const name=(APP_BRAND[appKey(app)]||[app])[0];const kinds=items.filter(x=>x.type==="video").length;
 const label=items.length+" "+(kinds===items.length?"video":kinds?"medya":"görsel");
 return html`<section class=${"apnl s-"+st.size} aria-label=${name+" çıktısı"}>
  ${used&&html`<div class="apnl-used"><${AppMark} app=${app}/><span>${name} entegrasyonu kullanıldı</span></div>`}
  <div class="apnl-h"><${AppMark} app=${app}/><button type="button" class="apnl-t" aria-expanded=${st.open} onClick=${()=>save({open:!st.open})}>${st.open?name+" uygulamasını gizle":name+" · "+label}</button>
   <button type="button" class="apnl-i" aria-label="Tam ekranda aç" title="Tam ekran" onClick=${()=>openViewer(items,0,{app,title:title||name})}><${Icon} n="expand" s=${15}/></button>
   <button type="button" class="apnl-i" aria-label=${st.open?"Gizle":"Göster"} onClick=${()=>save({open:!st.open})}><${Icon} n=${st.open?"chevDown":"chevRight"} s=${15}/></button></div>
  ${st.open&&html`<div class="apnl-body">
   <div class=${"apnl-g n"+Math.min(items.length,4)}>${items.map((m,k)=>html`<button type="button" key=${k} class="apnl-m" aria-label=${(k+1)+". medyayı büyüt"} draggable=${m.type==="image"} onDragStart=${e=>{e.dataTransfer.setData("application/x-gm-media",JSON.stringify({url:m.url,name:m.name||name,src:app}));e.dataTransfer.setData("text/uri-list",m.url);e.dataTransfer.effectAllowed="copy";document.documentElement.classList.add("gm-dragging")}} onDragEnd=${()=>document.documentElement.classList.remove("gm-dragging")} onClick=${()=>openViewer(items,k,{app,title:title||name})}>${m.type==="video"?html`<video src=${m.url} muted playsinline loop preload="metadata" onMouseEnter=${e=>e.currentTarget.play().catch(()=>{})} onMouseLeave=${e=>e.currentTarget.pause()}></video><span class="apnl-play"><${Icon} n="play" s=${16}/></span>`:html`<img src=${m.thumb||m.url} alt=${m.name||""} loading="lazy"/>`}</button>`)}</div>
   <div class="apnl-bar">${note&&html`<small>${note}</small>`}<span style=${{flex:1}}></span>
    <div class="apnl-size" role="group" aria-label="Gösterim boyutu">${[["s","Küçük"],["m","Orta"],["l","Büyük"]].map(([k,l])=>html`<button type="button" key=${k} aria-pressed=${st.size===k} class=${st.size===k?"on":""} onClick=${()=>save({size:k})}>${l}</button>`)}</div>
    ${(actions||[]).map(([ic,l,fn])=>html`<button type="button" key=${l} class="apnl-a" onClick=${fn}><${Icon} n=${ic} s=${14}/>${l}</button>`)}
    <button type="button" class="apnl-a" onClick=${()=>mediaDownload(items[0])}><${Icon} n="download" s=${14}/>İndir</button></div>
  </div>`}
 </section>`;
}
function canvaReturnMatches(event,popup,apiBase,siteOrigin){
 if(!popup||event.source!==popup||event.data?.gm!=="canva-return")return false;
 try{return event.origin===new URL(apiBase,siteOrigin).origin}catch{return false}
}
function MediaStudio({close,auth,health,toast,openAuth,context,onAdd,onResult,initialTab,initialPrompt,initialType,projectKey,chat=false}){
 const inline=!!projectKey;
 const [tab,setTab]=useState((initialTab||LS.get("mediaTab","openai"))==="canva"?"canva":"openai");useEffect(()=>{if(!inline)LS.set("mediaTab",tab)},[tab,inline]);
 const u=auth.user,owner=String(u?.id||"guest"),account=useRef(owner),mountedOwner=useRef(owner);account.current=owner;
 const [busy,setBusy]=useState("");const [err,setErr]=useState("");
 const [provider,setProvider]=useState(()=>window.__gmConversation?.getContext?.()?.provider==="openai"?"openai":"gitmapp"),[imageModel,setImageModel]=useState("auto");
 const imageCatalog=useOpenAIImageCatalog(provider,!!u);
 const [prompt,setPrompt]=useState(initialPrompt||context||"");const [type,setType]=useState(initialType==="video"?"video":"image");const [aspect,setAspect]=useState("16:9");
 const [job,setJob]=useState(null);const [secs,setSecs]=useState(0);const [result,setResult]=useState(null);
 const storage="media-work:"+owner+(inline?":"+projectKey:""),stored=useRef(LS.get(storage,{})||{});
 const [pending,setPending]=useState(stored.current.higgsfield||null);
 const [size,setSize]=useState("1200x628");const [design,setDesign]=useState(stored.current.design||null);const [cstate,setCstate]=useState(stored.current.canva?"paused":stored.current.design?"edit":"");
 const [canvaList,setCanvaList]=useState([]),[canvaListBusy,setCanvaListBusy]=useState(false),[canvaListLoaded,setCanvaListLoaded]=useState(false);
 const pop=useRef(null),alive=useRef(true),lock=useRef(false),exportLock=useRef(false),cancelLock=useRef(false),watch=useRef(0);
 const valid=()=>alive.current&&account.current===owner&&owner===mountedOwner.current;
 const remember=(field,value)=>{if(!valid())return;stored.current={...(LS.get(storage,{})||{}),[field]:value};LS.set(storage,stored.current)};
 const accepted=(field,value,requestId)=>{const latest=LS.get(storage,{})||{};if(latest[field]?.requestId!==requestId)return false;const next={...latest,[field]:value};LS.set(storage,next);if(valid())stored.current=next;return true};
 useEffect(()=>()=>{alive.current=false;watch.current++},[]);
 useEffect(()=>{const saved=stored.current.imageResult;if(!saved?.assetId)return;const ticket=watch.current;window.GitmappOpenAIWorkspace.hydrateMedia(saved,api).then(image=>{if(valid()&&ticket===watch.current)setResult(image)}).catch(error=>{if(valid()&&ticket===watch.current)setErr(error.message)})},[]);

 useEffect(()=>{if(!job)return;const t0=Date.now();const i=setInterval(()=>setSecs(Math.round((Date.now()-t0)/1000)),500);return()=>clearInterval(i)},[job]);
 const poll=async(fn,done,ms=2500,max=240,ticket=watch.current)=>{for(let k=0;k<max;k++){if(!valid()||ticket!==watch.current)throw new DOMException("İzleme kapatıldı","AbortError");const j=await fn();if(!valid()||ticket!==watch.current)throw new DOMException("İzleme kapatıldı","AbortError");if(done(j))return j;await wait(ms)}throw new Error("İş henüz tamamlanmadı. İşi kontrol et ile aynı işlemi izlemeye devam edebilirsin.")};
 async function loadCanvaDesigns(){if(canvaListBusy||!u?.canva)return;setCanvaListBusy(true);setErr("");try{const j=await api("GET","/api/media/canva/designs?limit=12");if(!valid())return;setCanvaList(Array.isArray(j.items)?j.items:[]);setCanvaListLoaded(true)}catch(e){if(valid())setErr(e.message)}finally{if(valid())setCanvaListBusy(false)}}
 async function generate(resume){if(lock.current||exportLock.current||!valid())return;let saved=(LS.get(storage,{})||{}).higgsfield||pending;
  if(saved&&!resume){setPending(saved);setErr("Önce kaydı korunan işi kontrol et veya iptal et.");return}
  if(saved&&!saved.id){setPending(saved);setErr("İş kimliği henüz alınamadı. Sağlayıcı hesabından üretimi kontrol et; yeni istek gönderilmedi.");return}
  lock.current=true;const ticket=++watch.current;setErr("");setResult(null);setBusy("gen");let current=saved;
  try{if(!current){
   if(type==="video")throw new Error(window.GitmappOpenAIWorkspace.VIDEO_UNAVAILABLE);
   if(!imageCatalog.data?.available)throw new Error(imageCatalog.data?.error||"Önce görsel model listesinin yüklenmesini bekle.");
   const generated=await api("POST","/api/media/openai-image",{provider,prompt,model:window.GitmappOpenAIWorkspace.imageModel(imageModel,imageCatalog.data),aspect});
   if(!valid()||ticket!==watch.current)return;
   if(generated.remainingCredits!=null)auth.patch({credits:generated.remainingCredits});
   const first=generated.images?.[0];if(!first?.data)throw new Error("OpenAI oynatılabilir bir görsel döndürmedi. İsteğini yeniden deneyebilirsin.");
   const result={url:first.data,assetId:first.assetId,kind:"image",from:"OpenAI",title:generated.label||"OpenAI görseli",model:generated.servedModel||generated.model};
   setResult(result);if(first.assetId)remember("imageResult",{...result,url:undefined});
   onResult?.({app:"openai",prompt,items:generated.images.map(image=>({url:image.data,assetId:image.assetId,type:"image",name:generated.label||"OpenAI görseli"}))});return;
  }
   if(!current.id)throw new Error("Sağlayıcı iş kimliği dönmedi. Yeni üretimden önce Higgsfield hesabını kontrol et.");setJob({id:current.id,status:current.status});
   const r=await poll(()=>api("GET","/api/media/higgsfield/"+encodeURIComponent(current.id)),r=>{setJob({id:current.id,status:r.status});return ["completed","failed","nsfw","canceled"].includes(r.status)},2500,240,ticket);
   if(!valid()||ticket!==watch.current)return;
   remember("higgsfield",null);setPending(null);
   if(r.status!=="completed"||!r.url)throw new Error(r.status==="nsfw"?"İçerik güvenlik filtresine takıldı; istemi değiştir.":r.status==="canceled"?"Üretim iptal edildi.":"Üretim başarısız: "+(r.error||r.status));
   setResult({url:r.url,kind:r.kind,from:"Higgsfield"});onResult&&onResult({app:"higgsfield",prompt:current.prompt||prompt,items:[{url:r.url,type:r.kind==="video"?"video":"image",name:"Higgsfield "+(r.kind==="video"?"videosu":"görseli")}]});
  }catch(er){if(valid()&&er.name!=="AbortError")setErr(er.message+(stored.current.higgsfield?.id?" İş kaydı korundu; aynı işi yeniden kontrol edebilirsin.":current?.id?"":" İşin başlayıp başlamadığını sağlayıcı hesabından kontrol et; yeni istek otomatik gönderilmedi."))}
  finally{lock.current=false;if(valid()&&ticket===watch.current){setBusy("");setJob(null)}}}
 async function cancel(){const current=job||pending;if(!current||cancelLock.current||exportLock.current||!valid())return;if(!current.id){setErr("İş kimliği alınamadığı için iptal gönderilemedi. Üretimi Higgsfield hesabından kontrol et.");return}cancelLock.current=true;watch.current++;setBusy("cancel");setErr("");try{await api("POST","/api/media/higgsfield/"+encodeURIComponent(current.id)+"/cancel");if(!valid())return;remember("higgsfield",null);setPending(null);setJob(null);toast("İptal isteği sağlayıcıya iletildi.")}catch(e){if(valid()){setErr("İptal doğrulanamadı. "+e.message+" İş kaydı korundu.");setJob(null)}}finally{cancelLock.current=false;lock.current=false;if(valid())setBusy("")}}
 async function linkCanva(){if(!u){openAuth("Canva'yı bağlamak için giriş yap.");return}if(oauthBlocked("canva"))return;try{const j=await api("POST","/api/auth/link");if(!valid())return;LS.set("afterLink",chat?"chat-canva":inline?"studio-canva":"studio");location.href=API+"/api/auth/canva/start?link="+encodeURIComponent(j.link)}catch(e){if(valid())setErr(e.message)}}
 async function openCanva(){if(lock.current||exportLock.current)return;if(stored.current.canva){setErr("Önce bekleyen dışa aktarma işini kontrol et.");setCstate("paused");return}lock.current=true;setErr("");setResult(null);setBusy("design");try{const [w,h]=size.split("x").map(Number);const j=await api("POST","/api/media/canva/design",{width:w,height:h,title:(context||"Gitmapp tasarımı").slice(0,80)});if(!valid())return;setDesign(j);remember("design",j);setCstate("edit");
   if(!inline)editCanva(j)}catch(e){if(valid())setErr(e.message)}finally{lock.current=false;if(valid())setBusy("")}}
 function pickExistingCanva(item){if(!item?.id||lock.current||exportLock.current)return;const picked={id:item.id,edit_url:item.edit_url||"",title:item.title||"Canva tasarımı"};setDesign(picked);remember("design",picked);setCstate("edit");setResult(null);toast("“"+picked.title+"” seçildi · PNG olarak alabilir veya Canva'da düzenleyebilirsin.")}
 function editCanva(current=design){
  if(!current?.edit_url){setErr("Bu tasarım için Canva düzenleme adresi bulunamadı; doğrudan PNG olarak dışa aktarabilirsin.");return}
  pop.current=window.open(current.edit_url,"canva","width=1280,height=860");
  setErr(pop.current?"":"Açılır pencere engellendi. Pencerelere izin verip tekrar dene.");
 }
 async function exportCanva(overrideDesign){const activeDesign=overrideDesign||design;if(lock.current||exportLock.current||(!activeDesign&&!stored.current.canva)||!valid())return;
  const previous=(LS.get(storage,{})||{}).canva;if(previous?.creating&&!previous.id){stored.current={...stored.current,canva:previous};setCstate("paused");setErr("Dışa aktarma kimliği henüz alınamadı. Canva tasarımını kontrol et; yeni dışa aktarma başlatılmadı.");return}
  exportLock.current=true;const ticket=watch.current;setErr("");setCstate("export");try{let current=previous;if(!current){const requestId=Date.now().toString(36)+Math.random().toString(36).slice(2);remember("canva",{creating:true,requestId,designId:activeDesign.id});const started=await api("POST","/api/media/canva/export",{design_id:activeDesign.id});current={id:started.id,designId:activeDesign.id,requestId};if(started.id)accepted("canva",current,requestId);if(!valid())return;if(!current.id)throw new Error("Canva iş kimliği dönmedi. Sağlayıcı hesabındaki tasarımı kontrol et.")}
   const r=await poll(()=>api("GET","/api/media/canva/export/"+encodeURIComponent(current.id)),r=>r.status!=="in_progress",2000,90,ticket);
   if(!valid()||ticket!==watch.current)return;
   remember("canva",null);
   if(r.status!=="success"||!r.url)throw new Error(r.error==="license_required"?"Tasarımda Canva Pro öğesi var. Öğeyi değiştir veya Canva lisansını kontrol et.":"Dışa aktarma tamamlanamadı. Tasarımı Canva'da kontrol edip tekrar dene.");
   setResult({url:r.url,kind:"image",from:"Canva",title:activeDesign?.title||"Canva tasarımı"});setCstate("done");onResult&&onResult({app:"canva",prompt:activeDesign?.title||"Canva tasarımı",items:[{url:r.url,type:"image",name:activeDesign?.title||"Canva tasarımı"}]});
  }catch(e){if(valid()&&e.name!=="AbortError"){setErr(e.message);setCstate(stored.current.canva?"paused":"edit")}}finally{exportLock.current=false}}
 useEffect(()=>{const h=e=>{if(canvaReturnMatches(e,pop.current,API,location.origin)&&design&&cstate==="edit"){toast("Canva'dan dönüldü; tasarım dışa aktarılıyor.");exportCanva()}};addEventListener("message",h);
  const t=inline?null:setInterval(()=>{if(cstate==="edit"&&pop.current&&pop.current.closed){pop.current=null;exportCanva()}},1200);return()=>{removeEventListener("message",h);if(t)clearInterval(t)}},[design,cstate,inline]);
 function clearUnknown(provider){if(lock.current||exportLock.current||!valid())return;const record=(LS.get(storage,{})||{})[provider];if(!record?.creating||record.id)return;if(!confirm("Sağlayıcı hesabındaki işi kontrol ettin mi? Bu kayıt kaldırılır; sağlayıcıdaki işlem iptal edilmez. Yeni bir üretim ayrıca ücretlenebilir."))return;remember(provider,null);if(provider==="higgsfield")setPending(null);else setCstate(design?"edit":"");setErr("")}
 async function addToStage(withAiPrompt=false){if(!result||lock.current)return;
  if(result.kind==="video"){
   const promptText=result.from+" ile üretilen bu videoyu (<video src=\""+result.url+"\" controls autoplay muted loop playsinline>) sayfanın ana vitrin bölümüne uyumlu, duyarlı ve şık biçimde yerleştir.";
   window.dispatchEvent(new CustomEvent("gm:act",{detail:{a:{t:"prompt",metin:promptText,append:true},done:()=>{},active:()=>true}}));
   toast("Video bağlantısı Stüdyo istemine aktarıldı; Gönder ile sayfaya yerleştirebilirsin.");
   close();return;
  }
  lock.current=true;setBusy(withAiPrompt?"ai":"add");try{const j=/^data:image\//.test(result.url)?{data:result.url}:await api("POST","/api/media/fetch",{url:result.url});if(!valid())return;
   if(typeof onAdd!=="function")throw new Error("Görselin ekleneceği çalışma alanı bulunamadı.");
   const added=await onAdd({url:j.data,thumb:j.data,name:result.title||(result.from+" görseli"),src:result.from});
   if(!valid())return;
   if(added===false)throw new Error("Görsel çalışma alanına eklenemedi. Sonucun burada korunuyor. Yeniden deneyebilirsin.");
   if(withAiPrompt){
    window.dispatchEvent(new CustomEvent("gm:act",{detail:{a:{t:"prompt",metin:"Eklediğim "+result.from+" tasarımını sayfanın görsel hiyerarşisine, renk paletine ve duyarlı düzenine uyumlu biçimde en uygun bölüme yerleştir.",append:true},done:()=>{},active:()=>true}}));
    toast(result.from+" tasarımı eklendi ve AI yerleştirme istemi hazırlandı.");
   }
   close()}catch(e){if(valid())setErr(e.message)}finally{lock.current=false;if(valid())setBusy("")}}
 async function sendToDesignCanvas(){if(!result||result.kind==="video"||lock.current)return;
  lock.current=true;setBusy("canvas");try{const j=/^data:image\//.test(result.url)?{data:result.url}:await api("POST","/api/media/fetch",{url:result.url});if(!valid())return;
   const asset={src:j.data,title:result.title||(result.from+" tasarımı"),source:result.from};
   window.__gmPendingCanvasAsset=asset;
   window.dispatchEvent(new CustomEvent("gm:canvas-add-asset",{detail:asset}));
   window.__gmStudio?.openDesign?.();
   toast(result.from+" tasarımı Tasarım Sahnesi'ne taşınabilir kart olarak eklendi.");
   close()}catch(e){if(valid())setErr(e.message)}finally{lock.current=false;if(valid())setBusy("")}}
 const seg=(items,val,set)=>html`<div class="seg">${items.map(([k,l])=>html`<button type="button" key=${k} class=${val===k?"on":""} aria-pressed=${val===k} onClick=${()=>set(k)}>${l}</button>`)}</div>`;
 const hf=html`${!u?html`<p class="ms-note">Görsel üretmek için giriş yap.</p><button class="btn" onClick=${()=>openAuth("")}>Giriş yap</button>`:html`<div class="ms-gen">
  ${!!u?.admin&&html`<label>Ödeme hesabı<select class="in" aria-label="Görsel ödeme hesabı" value=${provider} disabled=${!!busy} onChange=${e=>{setProvider(e.target.value);setImageModel("auto")}}><option value="gitmapp">Gitmapp kredisi · Neon Orkestra</option><option value="openai">Kişisel API hesabım</option></select></label>
  <${OpenAIImageChoice} catalog=${imageCatalog} model=${imageModel} setModel=${setImageModel} disabled=${!!busy}/>`}
  <label>Görseli tarif et<textarea class="in" rows="3" maxlength="2000" value=${prompt} onInput=${e=>setPrompt(e.target.value)} placeholder="Ör: açık fonda, gün ışığıyla aydınlanan bir ürün fotoğrafı"></textarea></label>
  <div class="ms-row">${seg([["image","Görsel"],["video","Video"]],type,setType)}${seg([["1:1","1:1"],["16:9","16:9"],["9:16","9:16"],["4:3","4:3"]],aspect,setAspect)}<span style=${{flex:1}}></span><button class="btn" disabled=${!!busy||!!pending||type==="video"||!imageCatalog.data?.available||prompt.trim().length<3} onClick=${()=>generate()}><${Icon} n="sparkles" s=${15}/> ${busy==="gen"?"Üretiliyor…":"Görsel üret"}</button></div>
  ${type==="video"&&html`<p class="ms-note" role="status">${window.GitmappOpenAIWorkspace.VIDEO_UNAVAILABLE}</p>`}
  ${!!u?.admin&&html`<small class="ms-note">Kişisel API hesabınla yapılan üretim doğrudan bağlı hesabından karşılanır.</small>`}</div>`}`;
 const cv=html`${!health?.canva?html`<p class="ms-note">Canva bağlantısı bu çalışma alanında henüz açılmadı. Bağlantılar ekranından kurulum durumunu veya Canva MCP köprüsünü görebilirsin.</p>`:!u?.canva?html`<p class="ms-note">Canva hesabını bağla; Gitmapp senin adına yeni tasarım açar ya da mevcut Canva tasarımlarını doğrudan sahneye PNG olarak alır.</p><button class="btn" onClick=${linkCanva}>Canva'yı bağla</button>`
  :html`<div class="ms-gen"><label>Yeni tasarım boyutu</label><div class="ms-row">${seg([["1200x628","Kart / kapak"],["1080x1080","Kare"],["1080x1920","Hikâye"],["500x500","Logo"]],size,setSize)}<span style=${{flex:1}}></span><button type="button" class="btn g s" disabled=${canvaListBusy} onClick=${loadCanvaDesigns}><${Icon} n="layers" s=${14}/> ${canvaListBusy?"Yükleniyor…":"Mevcut tasarımlarım"}</button><button class="btn" disabled=${!!busy||cstate==="export"} onClick=${openCanva}>${busy==="design"?"Oluşturuluyor…":inline?"Tasarım oluştur":"Canva'da tasarla"}</button></div>
   ${canvaListLoaded&&html`<div class="ms-designs-wrap"><div class="ms-designs-head"><b>Canva hesabındaki son tasarımlar</b><small>${canvaList.length?canvaList.length+" tasarım bulundu · birini seçip PNG olarak al":"Henüz kayıtlı tasarım bulunamadı"}</small></div>${canvaList.length>0&&html`<div class="ms-designs-grid">${canvaList.map(item=>html`<button type="button" key=${item.id} class=${"ms-design-card"+(design?.id===item.id?" on":"")} onClick=${()=>pickExistingCanva(item)}>${item.thumbnail?html`<img src=${item.thumbnail} alt=${item.title}/>`:html`<span class="ms-design-ph"><${Icon} n="palette" s=${20}/></span>`}<b>${item.title}</b></button>`)}</div>`}</div>`}
   ${cstate==="paused"&&html`<div class="ms-wait" role="status"><span>Dışa aktarma kaydı korundu. Aynı işi kontrol ederek devam edebilirsin.</span><button type="button" class="btn" onClick=${()=>exportCanva()}>İşi kontrol et</button>${stored.current.canva?.creating&&html`<button type="button" class="btn g" onClick=${()=>clearUnknown("canva")}>Kaydı kaldır</button>`}</div>`}
   ${design&&["edit","done"].includes(cstate)&&html`<div class="ms-wait"><span>${design.title?"“"+design.title+"” hazır. ":"Tasarımı Canva'da düzenle, ardından PNG olarak al."}</span>${design.edit_url&&html`<button type="button" class="btn g s" onClick=${()=>editCanva()}>Canva’da aç <${Icon} n="external" s=${14}/></button>`}<button type="button" class="btn s" disabled=${!!busy} onClick=${()=>exportCanva()}>PNG olarak al</button></div>`}
   ${cstate==="export"&&html`<div class="ms-wait"><span class="ccspin"></span><span>Tasarım PNG olarak dışa aktarılıyor…</span></div>`}</div>`}`;
 const content=html`<div class=${inline?"ms ms-inline":"ms glass"}>
  ${!inline&&html`<header><b>Medya ve tasarım akışı</b><div class="seg">${[["openai","Görsel üret"],["canva","Canva'da tasarla"]].map(([k,l])=>html`<button type="button" key=${k} disabled=${!!busy} aria-pressed=${tab===k} class=${tab===k?"on":""} onClick=${()=>{setTab(k);setErr("")}}>${l}</button>`)}</div><button class="ib" aria-label="Kapat" onClick=${close}><${Icon} n="x" s=${16}/></button></header>`}
  <div class="ms-body">${tab!=="canva"?hf:cv}
   ${tab!=="canva"&&pending&&!job&&html`<div class="ms-wait" role="status"><span>Tamamlanması doğrulanmamış bir üretim var. Yeni iş açmadan aynı işi kontrol edebilirsin.</span><button type="button" class="btn" disabled=${!!busy} onClick=${()=>generate(pending)}>İşi kontrol et</button>${pending.creating?html`<button type="button" class="btn g" disabled=${!!busy} onClick=${()=>clearUnknown("higgsfield")}>Kaydı kaldır</button>`:html`<button type="button" class="btn g" disabled=${!!busy} onClick=${cancel}>İptal iste</button>`}</div>`}
   ${(job||cstate==="export")&&html`<p class="ms-note">Bu pencereyi kapatmak sağlayıcıdaki işi iptal etmez. Tekrar açtığında iş kaydından devam edebilirsin.</p>`}
   ${job&&html`<div class="ms-prog"><div class="ms-bar"><i></i></div><span><span class="shim">${job.status==="in_progress"?"Üretiliyor":"Sırada bekliyor"}…</span> ${clTime(secs)}</span></div>`}
   ${err&&html`<p class="ms-err" role="alert">${err}</p>`}
   ${result&&html`<div class="ms-res"><div class="ms-stage">${result.kind==="video"?html`<video src=${result.url} controls autoplay muted loop playsinline></video>`:html`<button type="button" class="ms-zoom" aria-label="Tam ekranda büyüt" onClick=${()=>openViewer([{url:result.url,type:"image",name:result.title||result.from}],0,{app:result.from,title:result.title||(result.from+" görseli")})}><img src=${result.url} alt="Üretilen görsel"/><span><${Icon} n="expand" s=${14}/></span></button>`}</div>
    <div class="ms-flow-actions"><small class="ms-note">${result.from} · ${result.kind==="video"?"video":"tasarım"} hazır</small><div class="ms-flow-btns"><button type="button" class="btn g s" disabled=${!!busy||exportLock.current||!!pending} onClick=${()=>tab!=="canva"?generate():openCanva()}>Yeniden</button>${result.kind!=="video"&&!chat&&html`<button type="button" class="btn g s" disabled=${!!busy} onClick=${sendToDesignCanvas}><${Icon} n="layers" s=${14}/> ${busy==="canvas"?"Ekleniyor…":"Tasarım Sahnesine Al"}</button>`}${!chat&&result.kind!=="video"&&html`<button type="button" class="btn g s" disabled=${!!busy} onClick=${()=>addToStage(true)}><${Icon} n="sparkles" s=${14}/> ${busy==="ai"?"Hazırlanıyor…":"AI ile Sayfaya Yerleştir"}</button>`}<button type="button" class="btn" disabled=${!!busy} onClick=${()=>addToStage(false)}><${Icon} n="pointer" s=${15}/> ${busy==="add"?"Hazırlanıyor…":chat?"Sohbete ekle":result.kind==="video"?"Stüdyo istemine aktar":inline?"Projeye ekle":"Sahneye ekle"}</button></div></div></div>`}
  </div></div>`;
 return inline?content:html`<${UiDialog} label="Medya stüdyosu" width="760px" close=${close}>${content}<//>`;
}
// Kullanıcıya göre anlatım: kullanıcının yazışından deneyim düzeyi tahmini (teknik terim yoğunluğu)
const TECH_RE=/\b(api|endpoint|json|css|html|javascript|js|react|vue|component|bileşen|state|props|deploy|commit|branch|merge|pull request|pr|oauth|token|webhook|sdk|regex|refactor|responsive|flexbox|flex|grid|localstorage|backend|frontend|veritaban\w*|sql|cdn|build|lint|typescript|node|npm|framework|cache|async|fetch|dom|iframe|modal|z-index|padding|margin|breakpoint|figma|repo|depo|env|ortam değişkeni|ci|pipeline|docker|ssl|dns)\b/gi;
function inferLevel(texts){const t=(texts||[]).join(" ");const hits=[...new Set((t.match(TECH_RE)||[]).map(x=>x.toLowerCase()))];const words=t.split(/\s+/).filter(Boolean).length;
 return {tahmin:hits.length>=4||(words>0&&hits.length/words>.04&&hits.length>=2)?"deneyimli":"yeni",ipucu:hits.slice(0,8),mesaj:texts.length}}
function levelHint(texts){const sec=GS.level||"auto";return sec==="auto"?{secim:"otomatik",...inferLevel(texts)}:{secim:sec,tahmin:sec}}
// Model stratejisi: zayıf modeli tanı, işe göre en uygun modeli seç
const weakModel=(id,info)=>!!id&&!/^antigravity\/neon-orchestrator$/i.test(String(id))&&(info?.tier==="hizli"||/small|mini|nano|haiku|flash|lite|\b[1-9]b\b|8x7b/i.test(id));
const MODEL_PREF={guclu:[/opus/i,/fable/i,/gpt-?5(?!.*(mini|nano))/i,/sonnet/i,/gemini.*pro/i,/large|pro/i],dengeli:[/sonnet/i,/gpt-?5/i,/gemini/i,/mistral-large|large/i,/./]};
function pickModel(list,tier){const pool=(list||[]).filter(m=>m.tier===tier);for(const re of MODEL_PREF[tier]||[/./]){const m=pool.find(x=>re.test(x.id));if(m)return m}return pool[0]||null}
// Sonuç raporu (Claude Code gibi): sonuç cümlesi, değişiklik maddeleri, Kontrol ve tıklanabilir Sıradaki önerisi
function ReportText({text,onNext,onRun,compact=false,verificationNote}){
 const lines=String(text||"").split(/\n+/).map(l=>l.trim()).filter(Boolean);
 if(lines.length<2&&!/^(Kontrol|Sıradaki|Aşama):/i.test(lines[0]||""))return html`<div class="studio-message-text">${text}</div>`;
 const head=[],items=[],phases=[];let check="",next="",cur=null,inPh=false;
 for(const l of lines){let m;if(m=/^Aşama:\s*(\d+)\s*\/\s*(\d+)\s*[·:-]?\s*(.*)$/i.exec(l)){cur={n:+m[1],of:+m[2],t:m[3]};continue}if(/^Sonraki aşamalar:?$/i.test(l)){inPh=true;continue}if(inPh&&(m=/^[-•*]\s*(\d+)\s*[:.)-]\s*(.+)$/.exec(l))){phases.push({n:+m[1],t:m[2]});continue}inPh=false;if(m=/^[-•*]\s+(.*)$/.exec(l))items.push(m[1]);else if(m=/^Kontrol:\s*(.*)$/i.exec(l))check=m[1];else if(m=/^Sıradaki:\s*(.*)$/i.exec(l))next=m[1];else head.push(l)}
 if(compact&&check&&check===verificationNote&&GS.flow!=="ozet")check="";
 const list=items.length>0?html`<ul>${items.map((x,i)=>html`<li key=${i}>${x}</li>`)}</ul>`:null;
 return html`<div class="studio-message-text rp">${head.map((h,i)=>html`<p key=${i}>${h}</p>`)}${compact&&head.length&&items.length>2?html`<details><summary>Yapılanlar · ${items.length}</summary>${list}</details>`:list}${check&&html`<div class="rp-check"><${Icon} n="checkCircle" s=${14}/><span>${check}</span></div>`}${cur&&html`<div class="ph" role="group" aria-label="Aşamalı yapım"><div class="ph-h"><${Icon} n="layers" s=${14}/><b>Aşamalı yapım</b><span>${cur.n}/${cur.of||Math.max(cur.n,...phases.map(p=>p.n))}</span></div><ol>${Array.from({length:cur.n},(_,k)=>k+1).map(n=>html`<li key=${"d"+n} class="done"><i>${n}</i><span>${n===cur.n?(cur.t||"Bu aşama"):"Tamamlandı"}</span><${Icon} n="check" s=${13} w=${2.4}/></li>`)}${phases.filter(p=>p.n>cur.n).map((p,k)=>html`<li key=${p.n} class=${k===0?"nx":""}><i>${p.n}</i><span>${p.t}</span>${k===0&&onRun?html`<button type="button" class="ph-go" onClick=${()=>onRun(p.n+". aşamayı yap: "+p.t+". Önceki aşamaların tasarım dilini ve yapısını aynen koru.")}>Başlat</button>`:""}</li>`)}</ol></div>`}${next&&html`<button type="button" class="rp-next" disabled=${!onNext} title="İstem kutusuna yaz" onClick=${()=>onNext&&onNext(next.replace(/\s*(mı|mi|mu|mü)\?$/i,"").trim())}><${Icon} n="arrowRight" s=${13}/><span>${next}</span></button>`}</div>`;
}
/* ================= v5.25 — OTURUM PANELİ (Claude Code tarzı): Ortam · Bağlam · Bağdaştırıcılar · Çıktılar · Değişiklikler ================= */
// Claude Code tarzı çıktı özeti: satır farkı, yeni görseller, yeni dış bağlantılar
function outOf(prev,next){if(!next)return null;const urls=(h,re)=>[...new Set([...String(h||"").matchAll(re)].map(m=>m[1]).filter(u=>/^https?:\/\//.test(u)))];
 const IMG=/(?:<img\b[^>]*\bsrc|url\()\s*=?\s*["']?([^"')\s>]+)/gi,LNK=/<a\b[^>]*\bhref=["']([^"']+)["']/gi;const pi=new Set(urls(prev,IMG)),pl=new Set(urls(prev,LNK));
 const d=lineStat(prev||"",next);return {add:d.add,del:d.del,kb:+(new Blob([next]).size/1024).toFixed(1),imgs:urls(next,IMG).filter(u=>!pi.has(u)).slice(0,8),links:urls(next,LNK).filter(u=>!pl.has(u)&&!/^https?:\/\/(wa\.me|t\.me)\//.test(u)||!pl.has(u)).slice(0,6),first:!prev}}
function lineStat(a,b){const A=String(a||"").split("\n"),B=String(b||"").split("\n");const m=new Map();for(const l of A)m.set(l,(m.get(l)||0)+1);let add=0;for(const l of B){const n=m.get(l);if(n)m.set(l,n-1);else add++}let del=0;for(const n of m.values())del+=n;return {add,del}}
const ctxWindow=id=>/gpt-?5|gemini|claude|opus|sonnet|fable|haiku/i.test(id||"")?(/gpt-?5|gemini/i.test(id)?400000:200000):128000;
const BrandG=({s=18})=>html`<svg width=${s} height=${s} viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3a7.2 7.2 0 0 1-10.8-3.8H1.2v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.2 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.2 6.6l4 3.1A7.2 7.2 0 0 1 12 4.8z"/></svg>`;
const BrandH=({s=18})=>html`<svg width=${s} height=${s} viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="6" fill="#673DE6"/><path fill="#fff" d="M7 5l3 1.7v4.1h4V6.7L17 5v14l-3-1.7v-4.3h-4v4.3L7 19z"/></svg>`;

/* ================= v5.21 — CANLI YAPIM: Claude Code / Codex tarzı durum satırı + önizlemede canlı taslak ================= */
function ghostDoc(code){
 let h=String(code||"");const i=h.search(/<!doctype|<html|<head|<body|<style|<main|<header|<div/i);if(i<0)return null;h=h.slice(i);
 h=h.replace(/<script\b[\s\S]*?(<\/script>|$)/gi,"").replace(/<[^>]*$/,"").replace(/```[\s\S]*$/,"");
 return h.length>300?h:null;
}
// v6.7: akan kod yalnız "stili hazır tam sayfa" olduğunda gösterilir; yoksa önceki sürüm, asıl önizlemeyle aynı tema ve betiklerle görünür.
// Önceden önceki sürüm betikleri silinmiş ve temasız çiziliyordu; şablonla başlayan projelerde stilsiz, bozuk görünüm buradan geliyordu.
function ghostReady(d,base){if(!d)return false;
 const styled=/<\/style>/i.test(d)||/<link\b[^>]*rel=["']?stylesheet/i.test(d);
 const body=/<(body|main|header|section|nav)\b/i.test(d.replace(/<style[\s\S]*?<\/style>/gi,""));
 if(!styled||!body)return false;
 if(base){const full=/^\s*(<!doctype|<html)/i.test(d);return full&&d.length>=base.length*.5}
 return d.length>600}
// v6.7: önizleme konsolu — uygulamanın console çıktıları ve hataları üst pencereye iletilir (kaydedilen koda girmez)
const CONSOLE_SCRIPT=`<script data-gm-con>(function(){if(window.__gmCon)return;window.__gmCon=1;try{parent.postMessage({gm:"console-reset"},"*")}catch(e){};var P=function(l,a){try{parent.postMessage({gm:"console",level:l,text:Array.prototype.map.call(a,function(x){try{return typeof x==="string"?x:x instanceof Error?(x.message||String(x)):JSON.stringify(x)}catch(e){return String(x)}}).join(" ").slice(0,600)},"*")}catch(e){}};["log","info","warn","error"].forEach(function(l){var o=console[l];console[l]=function(){P(l,arguments);return o&&o.apply(console,arguments)}});addEventListener("error",function(e){P("error",[(e.message||"Hata")+(e.lineno?" (satır "+e.lineno+")":"")])});addEventListener("unhandledrejection",function(e){P("error",["Yakalanmamış hata: "+((e.reason&&e.reason.message)||e.reason)])})})()<\/script>`;
const withConsole=h=>{h=String(h||"");const m=h.match(/<head\b[^>]*>/i);return m?h.replace(m[0],m[0]+CONSOLE_SCRIPT):CONSOLE_SCRIPT+h};
const PZ_STEPS=[.5,.67,.75,.9,1,1.1,1.25,1.5,1.75,2];
// A srcdoc loaded while its pane is hidden can retain an unpainted document in Chromium.
// Apply initial content and newer drafts after the visible layout; keep the same iframe between views.
function StudioPreviewHost({visible,children}){
 const [content,setContent]=useState(null);
 useEffect(()=>{
  if(!visible)return;
  const frame=requestAnimationFrame(()=>setContent(children));
  return()=>cancelAnimationFrame(frame);
 },[visible,children]);
 return content;
}
function InlineStudioPreview({source,streaming=false,stage="phone",onDesign,onPreview,onCode}){
 const [snapshot,setSnapshot]=useState(null);
 const [device,setDevice]=useState(stage),[enabled,setEnabled]=useState(true);
 const newest=useRef(source),last=useRef(null);
 newest.current=source;
 useEffect(()=>{
  if(!streaming)return;
  function sample(){const value=window.GM_STUDIO_LIVE.partial(newest.current);if(value&&value!==last.current){last.current=value;setSnapshot(value)}}
  sample();const timer=setInterval(sample,600);return()=>clearInterval(timer);
 },[streaming]);
 const documentText=useMemo(()=>window.GM_STUDIO_LIVE.isolate(streaming?snapshot:source,streaming),[streaming,snapshot,source&& !streaming?source:null]);
 const [tabUrl,setTabUrl]=useState("");
 useEffect(()=>{
  if(streaming||!source){setTabUrl("");return}
  // Üretilen uygulama site kökeniyle çalışmasın: blob sayfası yalnız kum havuzlu (sandbox) bir çerçeve taşır
  const inner=window.GM_STUDIO_LIVE.isolate(source,false).replace(/&/g,"&amp;").replace(/"/g,"&quot;");
  const shell='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="script-src \'none\'"><title>Gitmapp önizleme</title><style>html,body{margin:0;height:100%;background:#fff}iframe{position:fixed;inset:0;width:100%;height:100%;border:0}</style><iframe sandbox="allow-scripts allow-forms allow-modals" srcdoc="'+inner+'"></iframe>';
  const url=URL.createObjectURL(new Blob([shell],{type:"text/html"}));
  setTabUrl(url);return()=>URL.revokeObjectURL(url);
 },[streaming,source]);
 if(!streaming&&!source)return null;
 if(streaming&&!snapshot)return null;
 return html`<section class=${"gm-live-artifact"+(streaming?" building":"")} aria-label="Sohbet içi uygulama">
 <header class="gm-live-head"><b>${streaming?"Canlı taslak":"Uygulama önizlemesi"}</b><span role="status" class="gm-live-state">${streaming?"Kod geldikçe güncelleniyor":"Etkileşimli yerel önizleme"}</span></header>
 ${!streaming&&html`<div class="gm-live-devices" role="group" aria-label="Cihaz boyutu">${[["phone","Telefon"],["tablet","Tablet"],["desktop","Web"]].map(([key,label])=>html`<button type="button" key=${key} aria-pressed=${device===key} onClick=${()=>setDevice(key)}>${label}</button>`)}<button type="button" aria-expanded=${enabled} onClick=${()=>setEnabled(x=>!x)}>${enabled?"Daralt":"Göster"}</button></div>`}
 <div class="gm-live-board" hidden=${!enabled}><iframe title=${streaming?"Akan kod taslağı":"Sohbet içi uygulama"} class=${"gm-live-frame "+device+(streaming?" streaming":"")} sandbox=${streaming?"":"allow-scripts"} srcdoc=${documentText} tabIndex=${streaming?-1:0}></iframe></div>
 ${!streaming&&html`<footer class="gm-live-actions"><small>Örnek etkileşimler; ağ ve dış servisler kapalı.</small>${tabUrl&&html`<a class="gm-live-open" href=${tabUrl} target="_blank" rel="noopener">Tek sayfada aç</a>`}<button type="button" onClick=${onDesign}>Tasarımda düzenle</button></footer>`}
 </section>`;
}
function LiveBuild({code,stage,phase,resolve,base,baseDoc,look}){
 const [doc,setDoc]=useState(null);const last=useRef(0);
 useEffect(()=>{const now=Date.now();if(doc&&now-last.current<1200)return;const d=ghostDoc(code);if(!ghostReady(d,base))return;
  last.current=now;const r=resolve?resolve(d):d;setDoc(look?look(r):r)},[code]);
 const fc="frame-"+(stage==="phone"?"m":stage==="tablet"?"t":"d");
 const skel=html`<div class="lb-skel" aria-hidden="true"><div class="sk-top"><i class="sk c"></i><i class="sk l w40"></i><i class="sk c r"></i></div><div class="sk-hero sk"></div><div class="sk-grid">${[0,1,2,3].map(i=>html`<div key=${i} class="sk-tile"><i class="sk l w50"></i><i class="sk l w30 b"></i></div>`)}</div>${[0,1,2].map(i=>html`<div key=${i} class="sk-row"><i class="sk c"></i><span><i class="sk l w70"></i><i class="sk l w40"></i></span></div>`)}<div class="sk-tab">${[0,1,2,3].map(i=>html`<i key=${i} class="sk c s"></i>`)}</div></div>`;
 return html`<div class="lb" role="status" aria-live="polite">
  <div class=${"lb-dev "+fc+(doc?" on":"")}>${doc?html`<iframe class="lb-frame" sandbox="" tabindex="-1" aria-hidden="true" title="Canlı taslak" srcdoc=${doc}></iframe>`:base?html`<iframe class="lb-frame lb-base" sandbox="allow-scripts" tabindex="-1" aria-hidden="true" title="Önceki sürüm" srcdoc=${baseDoc||ghostDoc(base)||""}></iframe>`:skel}<span class="lb-scan"></span><span class="lb-veil"></span></div>
  <div class="lb-badge"><${ClSpark} s=${14}/><span class="shim">${doc?"Canlı taslak · kod yazıldıkça şekilleniyor":base?phase+" · önceki sürüm gösteriliyor":phase}</span></div>
 </div>`;
}
function ComposerMenu({children,commands=false}){
 const menu=useRef(null);
 React.useLayoutEffect(()=>{
  const el=menu.current,anchor=el.parentElement;
  el.showPopover?.();
  function place(){
   const b=anchor.getBoundingClientRect(),vv=window.visualViewport;
   const top=vv?.offsetTop||0,bottom=top+(vv?.height||innerHeight);
   const above=b.top-top-12,below=bottom-b.bottom-12,up=above>below;
   el.style.maxHeight=Math.min(440,Math.max(44,up?above:below))+"px";
   el.style.left=Math.max(8,Math.min(b.left,innerWidth-el.offsetWidth-8))+"px";
   el.style.top=(up?Math.max(top+4,b.top-el.offsetHeight-6):b.bottom+6)+"px";
  }
  place();window.addEventListener("scroll",place,true);window.addEventListener("resize",place);window.visualViewport?.addEventListener("resize",place);
  return ()=>{window.removeEventListener("scroll",place,true);window.removeEventListener("resize",place);window.visualViewport?.removeEventListener("resize",place)};
 },[]);
 return html`<div ref=${menu} class=${(commands?"slashm":"amenu")+" compose-menu"} popover="manual" role="menu">${children}</div>`;
}
/* ================= v5.20 — CLAUDE CODE TARZI ALT ÇUBUK: KAYNAK · PROJE · DAL · MODEL · MOD ================= */
Object.assign(ICON_SVG,{panelRight:'<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M15 3v18"/>',panelLeft:"<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M9 3v18\"/>",cloud:'<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',book:'<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/>',codeXml:'<path d="m18 16 4-4-4-4"/><path d="m6 8-4 4 4 4"/><path d="m14.5 4-5 16"/>',msgSpark:'<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="M12 8v4"/><path d="M10 10h4"/>',chevUpDown:'<path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/>',alertTri:'<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>'});
function CcPop({close,children,cls=""}){
 const r=useRef(null);
 useEffect(()=>{
  const opener=document.activeElement;
  const belongsToMenu=r.current?.parentElement?.contains(opener)&&!r.current.contains(opener);
  const h=e=>{if(r.current&&!r.current.contains(e.target)&&!(r.current.parentNode&&r.current.parentNode.contains(e.target)))close()};
  const k=e=>{
   if(e.key!=="Escape"||!r.current)return;
   const restoreFocus=belongsToMenu&&opener?.isConnected&&r.current.contains(document.activeElement);
   e.stopPropagation();
   close();
   if(restoreFocus)opener.focus({preventScroll:true});
  };
  const t=setTimeout(()=>document.addEventListener("mousedown",h),0);addEventListener("keydown",k);
  requestAnimationFrame(()=>{const f=r.current&&(r.current.querySelector("input")||r.current.querySelector(".ccpop-i:not(:disabled)"));f&&f.focus({preventScroll:true})});
  return()=>{clearTimeout(t);document.removeEventListener("mousedown",h);removeEventListener("keydown",k)};
 },[]);
 const [pos,setPos]=useState(null);
 React.useLayoutEffect(()=>{
  const place=()=>{
   let host=r.current?.parentElement;
   // Flattened toolbar wrappers have no box; use their nearest real header box.
   while(host&&getComputedStyle(host).display==="contents")host=host.parentElement;
   if(!host)return;
   const b=host.getBoundingClientRect(),W=innerWidth;if(W<=560){setPos(null);return}
   const w=Math.min(r.current.offsetWidth||300,W-24);
   const left=cls.includes("r")?Math.max(12,Math.min(b.right-w,W-w-12)):Math.max(12,Math.min(b.left,W-w-12));
   setPos(cls.includes("dn")||b.top<innerHeight*.45?{position:"fixed",left,top:b.bottom+8,bottom:"auto",right:"auto",maxHeight:Math.max(200,innerHeight-b.bottom-24)}:{position:"fixed",left,bottom:Math.max(12,innerHeight-b.top+8),right:"auto",maxHeight:Math.max(200,b.top-24)});
  };
  place();addEventListener("resize",place);addEventListener("scroll",place,true);
  return()=>{removeEventListener("resize",place);removeEventListener("scroll",place,true)};
 },[]);
 const nav=e=>{if(e.key!=="ArrowDown"&&e.key!=="ArrowUp")return;const it=[...r.current.querySelectorAll(".ccpop-i:not(:disabled)")];if(!it.length)return;e.preventDefault();const i=it.indexOf(document.activeElement);it[(i+(e.key==="ArrowDown"?1:-1)+it.length)%it.length].focus()};
 return html`<div ref=${r} class=${"ccpop "+cls} style=${pos||undefined} role="menu" onKeyDown=${nav}>${children}</div>`;
}
function ProjectMenu({auth,openAuth,cur,title,close,go,toast,onNew}){
 const [apps,setApps]=useState(null),[err,setErr]=useState(""),[busy,setBusy]=useState(""),[q,setQ]=useState("");
 const active=useRef(false);
 useEffect(()=>{active.current=true;let ok=true;if(auth.user&&API_ON)api("GET","/api/apps").then(j=>ok&&setApps(j.apps||[])).catch(e=>ok&&setErr(e.message));return()=>{ok=false;active.current=false}},[auth.user?.id]);
 async function open(a){if(a.id===cur){window.__gmStudio?.openWorkspace?.();close();return}if(window.__gmStudio?.closeDesign?.()===false)return;const projectIntent=window.__gmProjectIntent||0;setBusy(a.id);try{const j=await api("GET","/api/apps/"+a.id);if(!active.current||projectIntent!==(window.__gmProjectIntent||0))return;const x=j.app;dispatchEvent(new CustomEvent("gm:studio",{detail:{projectIntent,openWorkspace:true,openDesign:false,developmentGoal:x.meta?.developmentGoal,memory:x.meta?.memory,promptSkills:x.meta?.promptSkills,purpose:x.meta?.purpose,source:x.meta?.source,radarOrigin:x.meta?.radarOrigin,kind:x.meta?.kind,theme:x.meta?.theme,html:x.html,title:x.title,emoji:x.emoji||"✨",color:x.color||"#5e5ce6",msgs:(x.prompt_log||[]).slice(-30),appId:x.id}}));toast("“"+x.title+"” açıldı");close()}catch(e){setErr(e.message)}finally{setBusy("")}}
 const ic=a=>a.url?"globe":a.github_repo?"github":"cloud";
 const shown=(apps||[]).filter(a=>!q.trim()||String(a.title||"").toLocaleLowerCase("tr").includes(q.trim().toLocaleLowerCase("tr"))).slice(0,q.trim()?30:8);
 return html`<${CcPop} close=${close}>${auth.user&&html`<label class="ccpop-q"><${Icon} n="search" s=${15}/><input type="search" aria-label="Projelerde ara" placeholder="Projelerde ara…" value=${q} onInput=${e=>setQ(e.target.value)}/></label>`}<div class="ccpop-h">Projeler<small>${cur?"kayıtlı":"kaydedilmemiş taslak"}</small></div>
  ${!auth.user?html`<p>Projelerin hesabında saklanır; giriş yapınca buradan aralarında geçiş yaparsın.</p><button type="button" class="ccpop-i" onClick=${()=>{close();openAuth("Projelerini görmek için giriş yap.")}}><${Icon} n="user" s=${16}/><span>Giriş yap</span></button>`
  :apps===null&&!err?html`<p class="ccpop-load"><span class="ccspin"></span> Projeler yükleniyor…</p>`
  :html`<div class="ccpop-list">${!cur&&html`<button type="button" class="ccpop-i" aria-checked="true" role="menuitemradio" onClick=${close}><${Icon} n="pen" s=${16}/><span>${title||"Yeni proje"} <em>taslak</em></span><${Icon} n="check" s=${15} w=${2.2} c="var(--spectrum-accent)"/></button>`}
   ${shown.map(a=>html`<button type="button" key=${a.id} role="menuitemradio" aria-checked=${a.id===cur} class="ccpop-i" disabled=${!!busy} onClick=${()=>open(a)}><${Icon} n=${ic(a)} s=${16}/><span>${a.title||"Adsız uygulama"}</span>${busy===a.id?html`<span class="ccspin"></span>`:a.id===cur?html`<${Icon} n="check" s=${15} w=${2.2} c="var(--spectrum-accent)"/>`:""}</button>`)}
   ${apps&&!apps.length&&html`<p>Henüz kayıtlı proje yok.</p>`}${apps&&apps.length>0&&!shown.length&&html`<p>“${q}” ile eşleşen proje yok.</p>`}</div>`}
  ${err&&html`<p class="err" role="alert">${err}</p>`}
  <div class="ccpop-sep"></div>
  <button type="button" class="ccpop-i" onClick=${onNew}><${Icon} n="plus" s=${16}/><span>Yeni proje</span></button>
  ${auth.user&&html`<button type="button" class="ccpop-i" onClick=${()=>{close();go&&go("uygulamalarim")}}><${Icon} n="folder" s=${16}/><span>Tüm projeler</span></button>`}<//>`;
}
function BranchMenu({appId,source,setSource,active,content,auth,openAuth,toast,close,saveProject,onWork,onDetach,openPanel}){
 const [cat,setCat]=useState(null),[q,setQ]=useState(""),[busy,setBusy]=useState(""),[err,setErr]=useState("");
 const apiPath="/api/apps/"+appId+"/git",sfx="?source="+source;
 const curName=active&&active.source===source?active.name:null;
 useEffect(()=>{let ok=true;setCat(null);setErr("");if(appId&&auth.user&&API_ON)api("GET",apiPath+sfx).then(d=>ok&&setCat(d)).catch(e=>ok&&setErr(e.message||"Dallar alınamadı"));return()=>{ok=false}},[appId,source,auth.user?.id]);
 const list=cat&&!cat.setup?[...new Set([cat.defaultBranch,curName,...(cat.branches||[])].filter(Boolean))]:[];
 const name=q.trim(),f=name.toLowerCase(),shown=list.filter(b=>!f||b.toLowerCase().includes(f));
 const valid=/^(?!\/|.*\/\/|.*\.\.|.*\/$|.*\.lock$)[A-Za-z0-9._\/-]{1,250}$/.test(name)&&!list.includes(name);
 const detail=b=>api("GET",apiPath+"/branch"+sfx+"&name="+encodeURIComponent(b)+"&repo="+encodeURIComponent(cat.repo||""));
 const ctx=(b,head)=>({source,name:b,head,repo:cat.repo,base:cat.defaultBranch});
 async function run(k,fn){if(busy)return;setBusy(k);setErr("");try{await fn()}catch(e){setErr(e.message||"İşlem yapılamadı")}finally{setBusy("")}}
 const pick=b=>run(b,async()=>{
  if(b===curName){close();return}
  const d=await detail(b);
  if(d.html==null||d.html===content){if(onWork(ctx(b,d.head))===false)return;toast("“"+b+"” dalında çalışıyorsun");close();return}
  if(content&&!confirm("Çalışma alanındaki uygulama “"+b+"” dalının sürümüyle değiştirilsin mi?\nKaydedilmemiş değişiklikler ve geri alma geçmişi temizlenir."))return;
  if(onWork(ctx(b,d.head),d.html)===false)return;toast("“"+b+"” dalına geçildi");close()});
 const create=()=>run("+",async()=>{const base=curName||cat.defaultBranch;const b=await detail(base);const r=await api("POST",apiPath+"/branches"+sfx,{name,base,head:b.head,repo:cat.repo});if(onWork(ctx(name,r.head))===false)return;toast("“"+name+"” dalı "+base+" üzerinden açıldı · çalışman bu dalda");close()});
 const key=e=>{if(e.key!=="Enter"||e.nativeEvent?.isComposing)return;e.preventDefault();if(!name)return;if(list.includes(name))pick(name);else if(shown.length===1)pick(shown[0])};
 const srcSw=html`<div class="ccpop-seg" role="group" aria-label="Kaynak">${[["gitmapp","cloud","Gitmapp"],["github","github","GitHub"]].map(([k,ic,l])=>html`<button type="button" key=${k} aria-pressed=${source===k} class=${source===k?"on":""} disabled=${!!busy} onClick=${()=>{if(k!==source){setCat(null);setErr("");setQ("");setSource(k)}}}><${Icon} n=${ic} s=${13}/>${l}</button>`)}</div>`;
 return html`<${CcPop} close=${close} cls="ccpop-br"><div class="ccpop-h">Dallar${srcSw}</div>
  ${cat?.repo&&html`<p class="ccpop-note">${cat.repo}</p>`}
  ${!auth.user?html`<p>Dallar ve commit geçmişi hesabında saklanır.</p><button type="button" class="ccpop-i" onClick=${()=>{close();openAuth("Dal açmak ve commit kaydetmek için giriş yap.")}}><${Icon} n="user" s=${16}/><span>Giriş yap</span></button>`
  :!appId?html`<p>Dal açmak için proje önce hesabına kaydedilmeli. Kaydettikten sonra <b>main</b> dalı otomatik oluşur.</p><button type="button" class="ccpop-i" disabled=${!!busy||!content} onClick=${()=>run("save",async()=>{const a=await saveProject();if(a)toast("Proje kaydedildi · dalları seçebilirsin")})}><${Icon} n="save" s=${16}/><span>${busy==="save"?"Kaydediliyor…":"Projeyi kaydet ve dalları aç"}</span></button>`
  :cat?.setup==="account"?html`<p>GitHub dallarını görmek için hesabını bağla ya da Gitmapp bulutunu kullan.</p><button type="button" class="ccpop-i" onClick=${openPanel}><${Icon} n="github" s=${16}/><span>GitHub bağlantısını kur</span></button>`
  :cat?.setup==="repository"?html`<p>Bu proje için henüz bir GitHub deposu yok.</p><button type="button" class="ccpop-i" onClick=${openPanel}><${Icon} n="plus" s=${16}/><span>Depo oluştur ya da bağla</span></button>`
  :!cat&&!err?html`<p class="ccpop-load"><span class="ccspin"></span> Dallar yükleniyor…</p>`
  :cat?html`<label class="ccpop-q"><${Icon} n="search" s=${15}/><input aria-label="Dal ara ya da yeni dal adı" placeholder="Dal ara ya da yeni dal adı yaz" value=${q} maxlength="250" disabled=${!!busy} onInput=${e=>setQ(e.target.value)} onKeyDown=${key}/></label>
   <div class="ccpop-list">${shown.map(b=>html`<button type="button" key=${b} role="menuitemradio" aria-checked=${b===curName} class="ccpop-i" disabled=${!!busy} onClick=${()=>pick(b)}><${Icon} n="branch" s=${16}/><span>${b}</span>${b===cat.defaultBranch&&html`<em>varsayılan</em>`}${busy===b?html`<span class="ccspin"></span>`:(b===curName)?html`<${Icon} n="check" s=${15} w=${2.2} c="var(--spectrum-accent)"/>`:""}</button>`)}
    ${!shown.length&&!valid&&html`<p>${name?"Eşleşen dal yok. Dal adında boşluk ve özel karakter kullanma.":"Dal bulunamadı."}</p>`}</div>
   ${valid&&html`<button type="button" class="ccpop-i two new" disabled=${!!busy} onClick=${create}><${Icon} n="plusCircle" s=${16}/><span><b>${busy==="+"?"Oluşturuluyor…":html`Dal oluştur · <code>${name}</code>`}</b><small>${(curName||cat.defaultBranch)+" dalından açılır, çalışman bu dala geçer"}</small></span></button>`}
   ${cat.more&&html`<p class="ccpop-note">İlk 100 dal gösteriliyor · tümü için paneli aç</p>`}`:""}
  ${err&&html`<p class="err" role="alert">${err}</p>`}
  <div class="ccpop-sep"></div>
  ${active&&html`<button type="button" class="ccpop-i two" disabled=${!!busy} onClick=${()=>{onDetach();close()}}><${Icon} n="undo" s=${16}/><span><b>Proje taslağına dön</b><small>Dalın son hâli taslağa alınır, yayınlayabilirsin</small></span></button>`}
  <button type="button" class="ccpop-i two" disabled=${!content} onClick=${openPanel}><${Icon} n="history" s=${16}/><span><b>Fark ve commit paneli</b><small>${active?"“"+active.name+"” dalına commit kaydet":"Değişiklikleri incele, commit geçmişini gör"}</small></span></button><//>`;
}

function studioScope(account, project) {
 const branch=project?.gitContext;
 return JSON.stringify([account,project?.appId||project?.draftId||null,branch?.source||null,branch?.repo||null,branch?.name||null]);
}
// A first cloud save assigns appId without changing the open design document.
function studioSceneKey(account,project){
 const branch=project?.gitContext;
 return JSON.stringify([account,project?.draftId||project?.appId||null,branch?.source||null,branch?.repo||null,branch?.name||null,project?.chatId||null]);
}
function hasLocalDraft(account,project){
 return project&&!project.appId&&(project.html||project.title||project.msgs?.length||LS.get("cp:"+studioScope(account,project),[]).length);
}
function speechText(results,finalOnly=false){
 const parts=[];
 for(const result of results){
   const text=result[0].transcript.trim();
   if(!text)continue;
   // Interim hypotheses describe the unfinished segment. Keep committed segments verbatim.
   const previous=parts.at(-1);
   if(previous&&!previous.final&&text.startsWith(previous.text))parts.pop();
   parts.push({text,final:result.isFinal});
 }
 return parts.filter(p=>!finalOnly||p.final).map(p=>p.text).join(" ");
}
/* ================= v5.39 — BAĞLANTI ZEKÂSI + KOKPİT ================= */
// Uygulama bağlantılarının ayar, ilişki ve çıktı denetimi. Her sorun: k (kalıcı tür anahtarı), lv 0-3, t, d, why (neden), pre (önleme), fix {l, free, run(html)→html | prompt | go}
const waNum=p=>{let d=String(p||"").replace(/\D/g,"");if(d.startsWith("00"))d=d.slice(2);if(d.length===11&&d[0]==="0")d="9"+d;if(d.length===10&&d[0]==="5")d="90"+d;return d};
const CONN_FMT={whatsapp:c=>/^\d{10,15}$/.test(waNum(c.phone)),form:c=>/^https:\/\/\S+$/.test(c.url||""),analytics:c=>/^G-[A-Z0-9]{4,}$/i.test((c.id||"").trim()),pixel:c=>/^\d{8,20}$/.test((c.id||"").trim()),
 supabase:c=>/^https:\/\/[\w-]+\.supabase\.co\/?$/.test(c.url||"")&&/^(eyJ|sb_publishable_)/.test(c.anon||""),firebase:c=>/projectId/.test(c.config||""),sheets:c=>/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/.test(c.url||""),
 calendly:c=>/^https:\/\/\S+$/.test(c.url||""),youtube:c=>/^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(c.url||""),payment:c=>/^https:\/\/\S+$/.test(c.url||""),email:c=>/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(c.email||""),
 instagram:c=>/^@?[\w.]{2,30}$/.test(c.user||""),telegram:c=>/^@?\w{4,32}$/.test(c.user||""),livechat:c=>/^\w+\/\w+$/.test((c.id||"").trim())};
const CONN_USE={gmai:/GitmappAI/,whatsapp:/wa\.me\//,form:/<form/i,analytics:/googletagmanager|gtag\(/,pixel:/fbq\(/,supabase:/supabase/i,firebase:/firebase/i,sheets:/script\.google\.com/,calendly:/calendly|<iframe/i,youtube:/youtube\.com|youtu\.be/,payment:/iyzi|stripe|shopier|paytr|ödeme/i,email:/mailto:/,instagram:/instagram\.com/,telegram:/t\.me\//,livechat:/tawk\.to/,maps:/google\.com\/maps|maps\.google/,gmdb:/GitmappDB/};
function connChecks(html,cs){const out=[];html=html||"";const on=CONN.filter(c=>!c.soon&&(cs[c.id]||{}).on);
 for(const c of on){const cfg=(cs[c.id]||{}).cfg||(cs[c.id]||{});const fmt=CONN_FMT[c.id];
  if(fmt&&!fmt(cfg))out.push({k:"fmt:"+c.id,lv:2,ic:"plug",t:c.n+" ayarı geçersiz",d:"Biçim hatalı ya da eksik alan var",why:"Yanlış biçimli bilgiyle üretilen bağlantılar yayında çalışmaz (ör. WhatsApp numarası ülke kodu olmadan).",pre:"Bağlantıyı kaydetmeden önce önerilen örnek biçimi kullan.",fix:{l:"Ayarı düzelt",go:"baglantilar"}});
  const use=CONN_USE[c.id];if(html&&use&&!use.test(html))out.push({k:"unused:"+c.id,lv:1,ic:"link",t:c.n+" açık ama uygulamada yok",d:"Bağlantı tanımlı, sayfada kullanılmıyor",why:"Bağlantı açık olduğu hâlde yapay zekâ bu uygulamaya uygun görmediği için eklememiş olabilir.",pre:"Kullanmayacağın bağlantıyı kapat; yapay zekâya gereksiz kural gitmez, çıktı sadeleşir.",fix:{l:"Uygulamaya ekle",prompt:c.n+" bağlantısını uygulamanın amacına uygun, doğal bir yere ekle. Mevcut tasarımı ve diğer bölümleri değiştirme."}})}
 if(!html)return out;
 const wa=(cs.whatsapp||{});const want=wa.on&&waNum((wa.cfg||wa).phone);const nums=[...new Set([...html.matchAll(/wa\.me\/(\d{8,15})/g)].map(m=>m[1]))];
 if(want&&nums.some(n=>n!==want))out.push({k:"wa-mis",lv:3,ic:"phone",t:"WhatsApp numarası uyuşmuyor",d:"Sayfada "+nums.filter(n=>n!==want).join(", ")+" · bağlantıda "+want,why:"Uygulamadaki düğme eski ya da uydurma bir numaraya gidiyor; müşteri mesajları sana ulaşmaz.",pre:"Numara değişince Radar'ı aç; otomatik modda kendiliğinden eşitlenir.",fix:{l:"Numarayı eşitle",free:1,run:h=>h.replace(/wa\.me\/\d{8,15}/g,"wa.me/"+want)}});
 if(!wa.on&&nums.length)out.push({k:"wa-off",lv:1,ic:"phone",t:"Sayfada WhatsApp var, bağlantı kapalı",d:nums.length+" wa.me bağlantısı",why:"Numara bağlantılar bölümünde tanımlı değil; yapay zekâ örnek numara yazmış olabilir.",pre:"Gerçek numaranı WhatsApp bağlantısına gir.",fix:{l:"Bağla",go:"baglantilar"}});
 const ga=(cs.analytics||{});const gid=ga.on&&((ga.cfg||ga).id||"").trim().toUpperCase();const gids=[...new Set([...html.matchAll(/\bG-[A-Z0-9]{4,}\b/g)].map(m=>m[0]))];
 if(gid&&gids.some(x=>x!==gid))out.push({k:"ga-mis",lv:2,ic:"chart",t:"Analytics kimliği farklı",d:gids.join(", ")+" → "+gid,why:"Ziyaretçi verisi başka bir mülke gidiyor ya da hiç ölçülmüyor.",pre:"Kimliği yalnızca bağlantılar bölümünden değiştir.",fix:{l:"Kimliği eşitle",free:1,run:h=>h.replace(/\bG-[A-Z0-9]{4,}\b/g,gid)}});
 const fm=(cs.form||{});const furl=fm.on&&(fm.cfg||fm).url;if(furl&&/^https:/.test(furl)&&/<form(?![^>]*action=)/i.test(html))out.push({k:"form-act",lv:2,ic:"file",t:"Form gönderimi bağlantına gitmiyor",d:"Hedefsiz form var",why:"action adresi olmayan form gönderildiğinde veri hiçbir yere ulaşmaz.",pre:"Form bağlantısı açıkken yeni formlar otomatik bağlanır.",fix:{l:"Formu bağla",free:1,run:h=>h.replace(/<form(?![^>]*action=)/gi,'<form action="'+furl.replace(/"/g,"")+'" method="POST"')}});
 const mixed=(html.match(/(src|href)=["']http:\/\//gi)||[]).length;if(mixed)out.push({k:"mixed",lv:2,ic:"lock",t:mixed+" güvensiz (http) kaynak",d:"Yayında tarayıcı engeller",why:"Site https ile açılır; http:// görsel ve betikler engellenir ya da “güvenli değil” uyarısı çıkar.",pre:"Her dış kaynak https ile başlamalı.",fix:{l:"https'e çevir",free:1,run:h=>h.replace(/((?:src|href)=["'])http:\/\//gi,"$1https://")}});
 const rel=[...html.matchAll(/<img\b[^>]*\bsrc=["'](?!https?:|data:|blob:|\{\{|\/\/)([^"']+)["']/gi)].length;if(rel)out.push({k:"relimg",lv:2,ic:"image",t:rel+" görsel kırık olacak",d:"Göreli yol kullanılmış (ör. images/x.jpg)",why:"Yayında bu dosyalar yok; görsel alanı boş kalır.",pre:"Kendi görselini Çıktılar'dan sahneye yerleştir.",fix:{l:"Yer tutucu koy",free:1,run:h=>{let n=0;return h.replace(/(<img\b[^>]*\bsrc=["'])(?!https?:|data:|blob:|\{\{|\/\/)([^"']+)(["'])/gi,(m,a,b,c)=>a+"https://picsum.photos/seed/gm"+(++n)+"/800/600"+c)}}});
 const nofb=[...html.matchAll(/<img\b(?![^>]*onerror)[^>]*src=["']https?:/gi)].length;if(nofb>=2)out.push({k:"imgfb",lv:0,ic:"shield",t:nofb+" görselin yedeği yok",d:"Kaynak düşerse boş kutu görünür",why:"Dış görsel servisleri zaman zaman yanıt vermez.",pre:"Her görsele onerror yedeği eklemek kırık görünümü önler.",fix:{l:"Yedek ekle",free:1,run:h=>h.replace(/<img\b(?![^>]*onerror)/gi,'<img onerror="this.onerror=null;this.src=\'https://picsum.photos/seed/yedek/800/600\'"')}});
 return out}
// Öğrenen hafıza: tür başına görüldü / düzeltildi / yoksayıldı
const rdrMem={get:()=>LS.get("rdrMem",{})||{},bump(k,f){const m=rdrMem.get(),t=k.split(":")[0],x=m[t]||{s:0,f:0,d:0,a:0};x[f]=(x[f]||0)+1;x.at=Date.now();m[t]=x;LS.set("rdrMem",m)},of:k=>rdrMem.get()[k.split(":")[0]]||{s:0,f:0,d:0,a:0},
 muted:k=>{const x=rdrMem.of(k);return x.d>=2&&x.d>x.f},learned:k=>rdrMem.of(k).f>=3};
const KOK_ST={ok:["#39ff88","Sağlam"],warn:["#ffc53d","Dikkat"],error:["#ff3b6b","Arıza"],off:["#5b5a63","Kapalı"]};
function Gauge({v,max,label,sub,tone="#39ff88"}){const p=Math.max(0,Math.min(1,max?v/max:0)),R=52,L=Math.PI*R*4/3,a0=150,rad=d=>d*Math.PI/180;
 const pt=d=>[60+R*Math.cos(rad(d)),60+R*Math.sin(rad(d))];const [x0,y0]=pt(a0),[x1,y1]=pt(a0+240);const nd=a0+240*p,[nx,ny]=[60+40*Math.cos(rad(nd)),60+40*Math.sin(rad(nd))];
 return html`<div class="kg"><svg viewBox="0 0 120 108" width="100%"><defs><filter id="kglow"><feGaussianBlur stdDeviation="2.2"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
  <path d=${`M${x0} ${y0}A${R} ${R} 0 1 1 ${x1} ${y1}`} fill="none" stroke="#ffffff12" stroke-width="8" stroke-linecap="round"/>
  ${[0,1,2,3,4,5,6,7,8].map(i=>{const d=a0+30*i,[ax,ay]=[60+(R-11)*Math.cos(rad(d)),60+(R-11)*Math.sin(rad(d))],[bx,by]=[60+(R-6)*Math.cos(rad(d)),60+(R-6)*Math.sin(rad(d))];return html`<line x1=${ax} y1=${ay} x2=${bx} y2=${by} stroke="#ffffff30" stroke-width="1"/>`})}
  <path d=${`M${x0} ${y0}A${R} ${R} 0 1 1 ${x1} ${y1}`} fill="none" stroke=${tone} stroke-width="8" stroke-linecap="round" pathLength="1" stroke-dasharray=${p+" 1"} filter="url(#kglow)" class="kg-arc"/>
  <line x1="60" y1="60" x2=${nx} y2=${ny} stroke=${tone} stroke-width="2.4" stroke-linecap="round" filter="url(#kglow)" class="kg-n"/><circle cx="60" cy="60" r="4.5" fill="#0b0b10" stroke=${tone} stroke-width="2"/>
  <text x="60" y="88" text-anchor="middle" class="kg-v" fill="#f2f1ec">${v}</text></svg><b>${label}</b><small>${sub}</small></div>`}
function Kokpit({close,user,html:h,model,radar,health,reHealth,applyFix,buildFix,go,toast}){
 const [use,setUse]=useState(null),[sel,setSel]=useState(null),[auto,setAuto]=useState(()=>!!LS.get("rdrAuto",false)),[q,setQ]=useState(""),[ans,setAns]=useState(null),[thinking,setThinking]=useState(false),[,tick]=useState(0);
 useEffect(()=>{LS.set("rdrAuto",auto)},[auto]);
 useEffect(()=>{if(user)api("GET","/api/me/usage").then(setUse).catch(()=>setUse({err:1}));reHealth&&reHealth(false)},[]);
 useEffect(()=>{const k=e=>{if(e.key==="Escape")close()};addEventListener("keydown",k);return()=>removeEventListener("keydown",k)},[]);
 const cs=connState(user),app=connChecks(h,cs).filter(i=>!rdrMem.muted(i.k)),mutedN=connChecks(h,cs).filter(i=>rdrMem.muted(i.k)).length;
 const acct=(health?.items||[]);const lamps=[...acct.map(a=>({id:"a:"+a.id,n:a.name,st:a.status,msg:a.msg,fix:a.fix,acct:1})),...CONN.filter(c=>!c.soon&&(cs[c.id]||{}).on).map(c=>{const p=connChecks(h,cs).filter(i=>i.k.endsWith(":"+c.id)||(c.id==="whatsapp"&&/^wa-/.test(i.k))||(c.id==="analytics"&&i.k==="ga-mis")||(c.id==="form"&&i.k==="form-act"));const lv=Math.max(-1,...p.map(i=>i.lv));return {id:"c:"+c.id,n:c.n,st:lv>=2?"error":lv>=1?"warn":"ok",msg:p[0]?p[0].t:"Ayar geçerli ve uygulamada kullanılıyor",c,issues:p}})];
 const okN=lamps.filter(l=>l.st==="ok").length,liveN=lamps.filter(l=>l.st!=="off").length,score=liveN?Math.round(okN/liveN*100):100;
 const S=use?.summary||{},credits=use?.credits??user?.credits??0,today=S.today?.s||0,week=S.week?.s||0,recv=Math.max(S.received||0,credits+(S.month?.s||0),1);
 const days=Array.from({length:7},(_,i)=>{const d=new Date(Date.now()-(6-i)*864e5).toISOString().slice(0,10);const r=(S.daily||[]).find(x=>x.d===d);return {d,s:r?r.s:0,n:r?r.n:0}}),dmax=Math.max(1,...days.map(d=>d.s));
 const models=S.byModel||[],mmax=Math.max(1,...models.map(m=>m.s));
 const all=[...acct.filter(a=>a.status==="error"||a.status==="warn").map(a=>({k:"acct:"+a.id,lv:a.status==="error"?3:2,ic:"plug",t:a.name+": "+KOK_ST[a.status][1],d:a.msg,why:a.msg,pre:a.cause==="token"?"İzinleri kaldırınca ya da şifreni değiştirince bağlantıyı yenile.":a.cause==="scope"?"Bağlarken depo iznini onayla.":"Düzenli aralıkla Radar'ı aç; sorun yayına çıkmadan yakalanır.",fix:a.fix==="retry"?{l:"Yeniden dene",retry:1}:a.fix?{l:a.fix==="billing"?"Bakiye":"Yeniden bağla",go:"baglantilar"}:null})),...app].sort((a,b)=>b.lv-a.lv);
 const memo=rdrMem.get(),mt=Object.values(memo).reduce((o,x)=>({s:o.s+(x.s||0),f:o.f+(x.f||0),d:o.d+(x.d||0),a:o.a+(x.a||0)}),{s:0,f:0,d:0,a:0});
 const doFix=(i,isAuto)=>{const f=i.fix;if(!f)return;if(f.retry){reHealth(true);return}if(f.go){close();go&&go(f.go);return}if(f.run){applyFix(f.run,i.t);rdrMem.bump(i.k,isAuto?"a":"f");tick(x=>x+1);return}if(f.prompt){close();buildFix(f.prompt,i.t);rdrMem.bump(i.k,"f")}};
 const dismiss=i=>{rdrMem.bump(i.k,"d");tick(x=>x+1);toast(rdrMem.muted(i.k)?"Bu tür uyarıyı öğrendim; artık göstermeyeceğim":"Yoksayıldı · bir kez daha yoksayarsan bu türü susturacağım")};
 const freeN=all.filter(i=>i.fix?.free).length;
 const fixAll=()=>{const fx=all.filter(i=>i.fix?.free);if(!fx.length)return toast("Ücretsiz düzeltilecek sorun yok");applyFix(x=>fx.reduce((y,i)=>i.fix.run(y),x),fx.length+" sorun");fx.forEach(i=>rdrMem.bump(i.k,"f"));tick(x=>x+1)};
 const summary=()=>({kredi:credits,bugun:today,hafta:week,gunluk:days.map(d=>d.d.slice(5)+":"+d.s).join(" "),modeller:models.map(m=>m.model+" "+m.s+"kr/"+m.n+"istek").join("; "),secili_model:model,hesap_baglantilari:acct.map(a=>a.name+"="+a.status+(a.status!=="ok"?" ("+a.msg+")":"")).join("; "),uygulama_baglantilari:lamps.filter(l=>!l.acct).map(l=>l.n+"="+l.st).join("; "),sorunlar:all.slice(0,8).map(i=>"["+i.lv+"] "+i.t+" — "+i.d).join("; "),saglik:score+"%",ogrenme:"görüldü "+mt.s+", düzeltildi "+mt.f+", otomatik "+mt.a+", susturulan "+mt.d,uygulama_boyutu:Math.round((h||"").length/1024)+"KB"});
 const ask=async(text)=>{const t=(text||q).trim();if(!t||thinking)return;setQ("");setThinking(true);setAns({q:t,a:""});
  try{const j=await api("POST","/api/ai/copilot",{messages:[{role:"user",content:t}],context:{gorev:"KOKPİT ANALİZİ: Kullanıcı Gitmapp kokpit panelinden soruyor. YALNIZCA aşağıdaki kokpit verilerine dayan, uydurma. Önce tek cümle teşhis, sonra öncelik sırasıyla en fazla 4 kısa madde (ne yapmalı + neden), en sonda 'Önleme:' satırı. Eylem bloğu, kod ve bağlantı yazma.",kokpit:summary()}});
   setAns({q:t,a:String(j.reply||"").replace(/```[\s\S]*?```/g,"").replace(/^\s*(EYLEM|ACTION)[\s\S]*$/m,"").trim()||"Yanıt boş döndü.",m:j.model})}catch(e){setAns({q:t,a:"",err:e.message})}setThinking(false)};
 const L=sel&&lamps.find(l=>l.id===sel);
 return html`<div class="kok-bg" onClick=${e=>{if(e.target===e.currentTarget)close()}}><div class="kok" role="dialog" aria-label="Kokpit">
  <header class="kok-h"><span class="kok-pulse"></span><b>Kokpit</b><small>bağlantılar · modeller · harcama · sağlık</small>
   <label class=${"kok-auto"+(auto?" on":"")} title="Ücretsiz ve geri alınabilir düzeltmeleri kendiliğinden uygular"><input type="checkbox" checked=${auto} onChange=${e=>setAuto(e.target.checked)}/><i></i>Otomatik mod</label>
   <button type="button" class="ib" aria-label="Kapat" onClick=${close}><${Icon} n="x" s=${18}/></button></header>
  <div class="kok-gauges">
   <${Gauge} v=${score+"%"} max=${100} label="Bağlantı sağlığı" sub=${okN+"/"+liveN+" sağlam"} tone=${score>=80?"#39ff88":score>=50?"#ffc53d":"#ff3b6b"} />
   <${Gauge} v=${today} max=${Math.max(50,week/7*2)} label="Bugünkü harcama" sub=${"7 gün: "+week+" kr"} tone="#3de8ff" />
   <${Gauge} v=${credits} max=${recv} label="Kalan kredi" sub=${use?"toplam "+recv:"yükleniyor…"} tone=${credits<50?"#ff3b6b":"#c77dff"} />
   <${Gauge} v=${all.filter(i=>i.lv>=2).length} max=${Math.max(5,all.length)} label="Açık arıza" sub=${freeN+" ücretsiz düzeltilebilir"} tone=${all.some(i=>i.lv>=3)?"#ff3b6b":"#ffc53d"} />
  </div>
  <div class="kok-grid">
   ${window.__gmIsAdmin
    ? html`<section class="kok-card kok-wide"><h4><span class="kok-pulse"></span>Canlı · modeller ve harcama <small>anlık, 4 sn'de bir</small></h4><${AiLivePanel} compact=${true}/></section>`
    : html`<section class="kok-card kok-wide"><h4><span class="kok-pulse"></span>Çalışma Motoru · Antigravity Neon Orkestra</h4><p style=${{fontSize:12.5,color:"var(--mut)",margin:"6px 0 0"}}>Tüm üretimler ve kalite kontrolleri arka planda otomatik motorla çalışır; kredi bakiyen yukarıdaki göstergede canlı izlenir.</p></section>`}
   <section class="kok-card"><h4><${Icon} n="plug" s=${14}/>Bağlayıcılar<button type="button" class="kok-mini" onClick=${()=>reHealth(true)}><${Icon} n="refresh" s=${12}/>Tara</button></h4>
    <div class="kok-lamps">${lamps.map(l=>html`<button type="button" key=${l.id} class=${"kok-lamp "+l.st+(sel===l.id?" sel":"")} onClick=${()=>setSel(sel===l.id?null:l.id)} title=${l.msg}><i style=${{"--c":KOK_ST[l.st][0]}}></i><span>${l.n}</span></button>`)}
     ${!lamps.length&&html`<p class="kok-mute">${user?"Taranıyor…":"Giriş yapınca hesap bağlantıların görünür."}</p>`}</div>
    ${L&&html`<div class="kok-det"><b style=${{color:KOK_ST[L.st][0]}}>${KOK_ST[L.st][1]} · ${L.n}</b><p>${L.msg}</p>${L.acct&&L.fix&&L.st!=="ok"&&html`<button type="button" class="kok-btn" onClick=${()=>L.fix==="retry"?reHealth(true):(close(),go&&go("baglantilar"))}>${L.fix==="retry"?"Yeniden dene":L.fix==="connect"?"Bağla":"Yeniden bağla"}</button>`}${!L.acct&&html`<small>İlişki: ${L.c&&CONN_USE[L.c.id]?(CONN_USE[L.c.id].test(h||"")?"uygulamada kullanılıyor":"uygulamada kullanılmıyor"):"uygulamaya kural olarak gider"}</small>`}</div>`}
   </section>
   <section class="kok-card"><h4><${Icon} n="cpu" s=${14}/>Dil modelleri <small>30 gün</small></h4>
    <div class="kok-now">Seçili: <b>${shortModel(model||"")||"otomatik"}</b></div>
    ${models.length?models.map(m=>html`<div class="kok-bar" key=${m.model+m.provider}><span title=${m.model}>${shortModel(m.model)}<em>${m.provider==="gitmapp"?"platform":m.provider||""}</em></span><i><u style=${{width:Math.max(3,m.s/mmax*100)+"%"}}></u></i><b>${m.s} kr</b><small>${m.n} istek</small></div>`):html`<p class="kok-mute">${use?"Son 30 günde kullanım yok.":"Yükleniyor…"}</p>`}
   </section>
   <section class="kok-card"><h4><${Icon} n="wallet" s=${14}/>Harcama · 7 gün</h4>
    <div class="kok-spark">${days.map(d=>html`<div key=${d.d} title=${d.d+" · "+d.s+" kredi · "+d.n+" istek"}><i style=${{height:Math.max(4,d.s/dmax*100)+"%"}} class=${d.s===dmax&&d.s>0?"pk":""}></i><small>${["Pz","Pt","Sa","Ça","Pe","Cu","Ct"][new Date(d.d).getDay()]}</small></div>`)}</div>
    <div class="kok-kv"><span>Bugün<b>${today}</b></span><span>Hafta<b>${week}</b></span><span>Ay<b>${S.month?.s||0}</b></span><span>Ort./istek<b>${S.month?.n?Math.round(S.month.s/S.month.n*10)/10:0}</b></span></div>
   </section>
   <section class="kok-card kok-wide"><h4><${Icon} n="radar" s=${14}/>Teşhis ve çözüm <small>${all.length} bulgu${mutedN?" · "+mutedN+" susturuldu":""}</small>${freeN>0&&html`<button type="button" class="kok-mini hot" onClick=${fixAll}><${Icon} n="wand" s=${12}/>Ücretsizleri düzelt (${freeN})</button>`}</h4>
    ${all.length?html`<div class="kok-issues">${all.map(i=>html`<details class=${"kok-iss lv"+i.lv} key=${i.k}><summary><i></i><span><b>${i.t}</b><small>${i.d}</small></span>${rdrMem.learned(i.k)&&html`<em class="kok-tag">öğrenildi</em>`}${i.fix&&html`<button type="button" class="kok-btn" onClick=${e=>{e.preventDefault();doFix(i)}}>${i.fix.l}${i.fix.free?"":i.fix.prompt?" · kredi":""}</button>`}</summary>
     <div class="kok-why"><p><b>Neden?</b> ${i.why}</p><p><b>Önleme:</b> ${i.pre}</p>${i.fix?.free&&html`<p class="kok-mute">Ücretsiz ve geri alınabilir${auto||rdrMem.learned(i.k)?" · otomatik modda kendiliğinden uygulanır":""}.</p>`}<button type="button" class="kok-link" onClick=${()=>dismiss(i)}>Yoksay</button></div></details>`)}</div>`:html`<p class="kok-ok">Bağlantılar ve çıktılar sağlam görünüyor.</p>`}
   </section>
   <section class="kok-card kok-wide kok-ai"><h4><${Icon} n="brain" s=${14}/>Kokpit zekâsı <small>panel verilerini okuyarak yanıtlar</small></h4>
    <div class="kok-chips">${["Neden sorun var, öncelik ne?","Harcamamı nasıl düşürürüm?","Bağlantılarımı nasıl güçlendiririm?","Yayından önce ne yapmalıyım?"].map(c=>html`<button type="button" key=${c} onClick=${()=>ask(c)} disabled=${thinking}>${c}</button>`)}</div>
    ${ans&&html`<div class="kok-ans"><small>${ans.q}</small>${thinking?html`<p class="kok-think"><i></i><i></i><i></i> veriler okunuyor…</p>`:ans.err?html`<p class="kok-err">${ans.err}</p>`:html`<${ReportText} text=${ans.a}/>`}</div>`}
    <form class="kok-q" onSubmit=${e=>{e.preventDefault();ask()}}><input value=${q} onInput=${e=>setQ(e.target.value)} placeholder="Kokpite sor: ör. WhatsApp bağlantım neden çalışmıyor?" aria-label="Kokpite sor"/><button aria-label="Mesajı gönder" type="submit" class="kok-btn" disabled=${!q.trim()||thinking}><${Icon} n="send" s=${14}/></button></form>
    <div class="kok-learn"><${Icon} n="sparkles" s=${13}/><span>Öğrenen sistem: <b>${mt.s}</b> görüldü · <b>${mt.f}</b> sen düzelttin · <b>${mt.a}</b> otomatik · <b>${mt.d}</b> yoksayıldı. 3 kez düzelttiğin tür kendiliğinden düzelir; 2 kez yoksaydığın susturulur.</span>${mt.s+mt.f+mt.d>0&&html`<button type="button" class="kok-link" onClick=${()=>{LS.set("rdrMem",{});tick(x=>x+1);toast("Öğrenilenler sıfırlandı")}}>Sıfırla</button>`}</div>
   </section>
  </div></div></div>`}
/* (beceri paneli) */
/* ================= v5.73 STÜDYO BECERİ PANELİ: modül modül ekle, seviye atla, uçtan uca tamamla ================= */
let SKILL_FOCUS=null; // o anki üretimde odaklanılan beceri modülü {skill,module}
const MICRO_LABEL={kvkk:"KVKK",seo:"SEO","koyu-tema":"Koyu tema",pwa:"PWA",yazdir:"PDF / yazdır",csv:"CSV","whatsapp-siparis":"WhatsApp sipariş",erisilebilirlik:"Erişilebilirlik","mobil-once":"Mobil öncelikli","tr-para":"TR biçimleri","cok-dil":"TR / EN",pano:"Yönetici panosu","bos-durum":"Boş durumlar",animasyon:"Animasyonlar","kurumsal-dil":"Kurumsal dil"};
const skShort=n=>String(n||"").split(/ [·(]| ve /)[0];
const MICRO_IC={kvkk:"lock",seo:"search","koyu-tema":"moon",pwa:"device",yazdir:"print",csv:"table","whatsapp-siparis":"chat",erisilebilirlik:"eye","mobil-once":"phone","tr-para":"coins","cok-dil":"globe",pano:"chart","bos-durum":"inbox",animasyon:"sparkles","kurumsal-dil":"briefcase","oyun-hissi":"gamepad"};
const SK_STOP=new Set("ve ile için ile veya bir bu her ana alt ön son yönetimi takibi takip listesi ekranı ekranları raporu raporlar kartı kartları planı özeti özet sayfası".split(" "));
const modWords=m=>String(m).toLocaleLowerCase("tr").replace(/\([^)]*\)/g," ").split(/[\s/,·.-]+/).filter(w=>w.length>=3&&!SK_STOP.has(w));
const skillMods=s=>(skillParts(s.body)["MODÜLLER"]||"").split(/,\s*/).map(x=>x.replace(/\.$/,"").trim()).filter(Boolean);
const htmlText=h=>String(h||"").replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi," ").replace(/<[^>]+>/g," ").toLocaleLowerCase("tr");
// Modül uygulamada var mı: modül adındaki ana kelime sayfa metninde ya da kodda geçiyor mu
function modCovered(m,txt,code){const w=modWords(m);if(!w.length)return false;return w.slice(0,2).some(x=>txt.includes(x)||code.includes(x.normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/ı/g,"i")))}
const modPrompt=(s,m)=>`Beceri modülü ekle — ${s.name} › ${m}. Bu uygulamaya “${m}” modülünü eksiksiz ekle: becerideki ilgili veri alanlarını, ekranları ve iş kurallarını uygula, menüye/gezinmeye ekle, örnek verilerle doldur ve diğer modüllerle bağla. Mevcut özellikleri ve tasarımı bozma.`;
// v5.83 — seçilen beceri modülleri ve küçük beceriler tek, açıklamalı bir isteğe dönüşür
function composeSkills(sel){const mods=sel.filter(x=>x.t==="mod"),mis=sel.filter(x=>x.t==="mi"),by={};
 mods.forEach(x=>{(by[x.s.id]=by[x.s.id]||{s:x.s,ms:[]}).ms.push(x.m.replace(/\s*\([^)]*\)/,""))});
 const parts=Object.values(by).map(({s,ms})=>"“"+s.name+"” becerisinden şu modülleri ekle: "+ms.join(", ")+". Her biri için becerideki veri alanlarını, ekranları ve iş kurallarını uygula, menüye ekle, örnek verilerle doldur ve diğer modüllerle bağla.");
 if(mis.length)parts.push("Şu iyileştirmeleri de yap:\n"+mis.map(x=>"- "+(MICRO_LABEL[x.x.id]||x.x.n)+": "+String(x.x.p||x.x.d||"").replace(/\s+/g," ").slice(0,260)).join("\n"));
 parts.push("Mevcut özellikleri ve tasarımı bozma.");return parts.join("\n\n")}
function StudioSkillDock({html:h,busy,projectText,onModule,onComplete,onMicro,onStart,onCompose,toast,start=false}){
 const [sel,setSel]=useState([]);const selKey=x=>x.t==="mod"?"m:"+x.s.id+":"+x.m:"i:"+x.x.id;const isSel=x=>sel.some(y=>selKey(y)===selKey(x));const togSel=x=>setSel(a=>a.some(y=>selKey(y)===selKey(x))?a.filter(y=>selKey(y)!==selKey(x)):[...a,x]);
 const idx=useSkillIdx();const dockKey=start?"skDock":"skDockWs";const [open,setOpen]=useState(()=>start?LS.get(dockKey,true)!==false:false);const [q,setQ]=useState("");const [pick,setPick]=useState(false);const [,tick]=useState(0);const [lv,setLv]=useState(null);const prev=useRef({});const [usedMicro,setUsedMicro]=useState([]);
 useEffect(()=>{if(start)LS.set(dockKey,open)},[open]);
 useEffect(()=>{const f=()=>tick(x=>x+1);addEventListener("gm:skills",f);const d=e=>{if(e.detail==="open"){setOpen(true);setPick(true)}};addEventListener("gm:skilldock",d);return()=>{removeEventListener("gm:skills",f);removeEventListener("gm:skilldock",d)}},[]);
 const all=Object.values(idx);const plans=all.filter(s=>s.kind==="gelistirme");const on=skillsOn();
 const loaded=plans.filter(s=>on.includes(s.id));
 const txt=useMemo(()=>htmlText(h),[h]);const code=useMemo(()=>String(h||"").toLowerCase(),[h]);
 const rows=loaded.map(s=>{const mods=skillMods(s).map(m=>({m,ok:!!h&&modCovered(m,txt,code)}));return {s,mods,done:mods.filter(x=>x.ok).length}});
 // Seviye atlama efekti: kapsanan modül sayısı artınca
 useEffect(()=>{for(const r of rows){const p=prev.current[r.s.id];if(p!=null&&r.done>p){setLv({name:r.s.name,n:r.done,t:r.mods.length,k:Date.now()});GMD.buzz&&GMD.buzz(12)}prev.current[r.s.id]=r.done}},[rows.map(r=>r.s.id+":"+r.done).join("|")]);
 useEffect(()=>{if(!lv)return;const t=setTimeout(()=>setLv(null),2600);return()=>clearTimeout(t)},[lv]);
 const micro=SKILLS.filter(x=>!x.group&&x.id!=="oyun-hissi");
 const qq=q.trim().toLocaleLowerCase("tr");const found=pick?plans.filter(s=>!on.includes(s.id)&&(!qq||(s.name+" "+s.who+" "+(skillParts(s.body)["MODÜLLER"]||"")).toLocaleLowerCase("tr").includes(qq))).slice(0,8):[];
 const missing=rows.flatMap(r=>r.mods.filter(x=>!x.ok).map(x=>({s:r.s,m:x.m})));
 if(start&&!rows.length&&!pick)return null;
 const head=rows.length?rows.map(r=>html`<span class="skd-chip" key=${r.s.id} title=${r.s.name}><${Icon} n="brain" s=${12}/>${skShort(r.s.name)}<em>${r.done}/${r.mods.length}</em></span>`):html`<span class="skd-mute">Küçük beceriler ve sektör planları</span>`;
 return html`<div class=${"skd"+(open?" open":"")+(busy?" busy":"")}>
  <div class="skd-bar"><button type="button" class="skd-tg" aria-expanded=${open} onClick=${()=>setOpen(!open)}><${Icon} n="layers" s=${14}/><b>Beceriler</b></button><div class="skd-chips">${head}${sel.length>0&&!open&&html`<span class="skd-chip sel">${sel.length} seçili</span>`}</div>
   ${missing.length>0&&h&&html`<button type="button" class="skd-go" disabled=${busy} title="Eksik modülleri sırayla, istem yazmadan ekler" onClick=${()=>onComplete(missing)}><${Icon} n="rocket" s=${13}/> Uçtan uca tamamla <em>${missing.length}</em></button>`}
   <button type="button" class="ib sm" aria-label=${open?"Beceri panelini kapat":"Beceri panelini aç"} onClick=${()=>setOpen(!open)}><${Icon} n=${open?"chevDown":"chevUp"} s=${14}/></button></div>
  ${lv&&html`<div class="skd-lv" key=${lv.k}><${Icon} n="sparkles" s=${13}/> Seviye ${lv.n}/${lv.t} · ${skShort(lv.name)}</div>`}
  ${open&&html`<div class="skd-body">
   ${rows.map(r=>html`<div class="skd-sk" key=${r.s.id}><div class="skd-sk-h"><b>${r.s.name}</b><span class="skd-meter" title=${r.done+"/"+r.mods.length+" modül uygulamada"}><i style=${{width:(r.mods.length?r.done/r.mods.length*100:0)+"%"}}></i></span><small>Seviye ${r.done}/${r.mods.length}</small>
     <button class="ib sm" title="Beceriyi kaldır" aria-label=${r.s.name+" becerisini kaldır"} onClick=${()=>{LS.set("skills",skillsOn().filter(x=>x!==r.s.id));dispatchEvent(new Event("gm:skills"))}}><${Icon} n="x" s=${12}/></button></div>
    ${!h?html`<div class="skd-start"><span>Henüz uygulama yok.</span><button class="btn s" disabled=${busy} onClick=${()=>onStart(r.s)}><${Icon} n="sparkles" s=${13}/> Bu beceriyle başlat</button></div>`:html`<div class="skd-mods">${r.mods.map(x=>html`<button type="button" key=${x.m} class=${"skd-mod"+(x.ok?" ok":"")+(isSel({t:"mod",s:r.s,m:x.m})?" sel":"")} aria-pressed=${isSel({t:"mod",s:r.s,m:x.m})} disabled=${busy&&!onCompose} title=${x.ok?"Uygulamada var · yine de geliştirmek için tıkla":"Tek tıkla ekle: "+x.m} onClick=${()=>onCompose?togSel({t:"mod",s:r.s,m:x.m}):onModule(r.s,x.m)}><${Icon} n=${x.ok?"checkCircle":"plusCircle"} s=${13}/>${x.m.replace(/\s*\([^)]*\)/,"")}</button>`)}</div>`}</div>`)}
   ${h&&html`<details class="skd-micro" open=${!rows.length}><summary><${Icon} n="sparkles" s=${13}/> Küçük beceriler <em>${micro.length}</em><small>KVKK, SEO, koyu tema, PDF… tek tıkla</small></summary><div class="skd-mods">${micro.map(x=>html`<button type="button" key=${x.id} class=${"skd-mod mi"+(usedMicro.includes(x.id)?" ok":"")+(isSel({t:"mi",x})?" sel":"")} aria-pressed=${isSel({t:"mi",x})} disabled=${busy&&!onCompose} title=${x.d} onClick=${()=>{if(onCompose){togSel({t:"mi",x});return}setUsedMicro(u=>[...u,x.id]);onMicro(x)}}><${Icon} n=${usedMicro.includes(x.id)?"checkCircle":MICRO_IC[x.id]||"sparkles"} s=${13}/>${MICRO_LABEL[x.id]||x.n}</button>`)}</div></details>`}
   ${sel.length>0&&html`<div class="skd-tray" role="region" aria-label="Seçilen beceriler"><div class="skd-tray-t"><b>${sel.length} seçili</b><span>${sel.map(x=>x.t==="mod"?x.m.replace(/\s*\([^)]*\)/,""):MICRO_LABEL[x.x.id]||x.x.n).join(" · ")}</span></div>
    <div class="skd-tray-a"><button type="button" class="btn g s" onClick=${()=>setSel([])}>Temizle</button><button type="button" class="btn g s" disabled=${busy} title="İstem yazmadan hemen gönderir" onClick=${()=>{const ids=[...new Set(sel.filter(x=>x.t==="mod").map(x=>x.s.id))];setUsedMicro(u=>[...u,...sel.filter(x=>x.t==="mi").map(x=>x.x.id)]);onCompose(composeSkills(sel),ids,true);setSel([])}}>Hemen uygula</button>
     <button type="button" class="btn s" title="Seçilenleri açıklamalı bir isteğe çevirip istem kutusuna yazar; düzenleyip gönderirsin" onClick=${()=>{const ids=[...new Set(sel.filter(x=>x.t==="mod").map(x=>x.s.id))];onCompose(composeSkills(sel),ids,false);setSel([])}}><${Icon} n="wand" s=${13}/> İsteme dönüştür</button></div></div>`}
   <div class="skd-imp">${pick?html`<label class="skm-q"><${Icon} n="search" s=${14}/><input autoFocus aria-label="Beceri ara" placeholder="Beceri ara: randevu, stok, aidat, eczane…" value=${q} onInput=${e=>setQ(e.target.value)}/></label>
    <div class="skd-list">${found.map(s=>html`<button type="button" key=${s.id} onClick=${()=>{loadSkill(s.id,toast,s.name);setPick(false);setQ("")}}><b>${s.name}</b><small>${s.who}</small><${Icon} n="plus" s=${14}/></button>`)}${!found.length&&html`<p class="skd-mute">Sonuç yok.</p>`}</div>`
    :html`<button type="button" class="btn g s" onClick=${()=>setPick(true)}><${Icon} n="plus" s=${13}/> Beceri içe aktar</button><a class="skd-lib" href="#beceriler">Kütüphane</a>`}</div>
  </div>`}
 </div>`;
}
/* ================= v5.82 — İŞİN KAPSAMI: hangi sayfada, hangi bölümde =================
   Her istekte, isteğin metni uygulamanın HTML'indeki sayfa/sekme/bölüm adlarıyla eşleştirilir.
   Sonuç sohbetin üstündeki başlıkta ve her mesajın üstünde "Proje › Sayfa › Bölüm" olarak görünür. */
const SC_STOP=new Set("bir bu şu ve ile için gibi daha çok en de da ki mi mı ekle ekleyelim yap yapalım olsun olsunn istiyorum lütfen biraz şunu bunu tüm her sayfa sayfası sayfada bölüm bölümü bölümde kısım kısmı kısmını alan alanı alanında içine içinde üstüne altına yeni".split(" "));
const scWords=t=>String(t||"").toLocaleLowerCase("tr").replace(/[^a-zçğıöşü0-9\s]/g," ").split(/\s+/).filter(w=>w.length>=3&&!SC_STOP.has(w));
const scStem=w=>w.slice(0,Math.max(4,Math.min(6,w.length-2)));
// Bölgeye özgü sözcükler: isteğin hedefini HTML'de başlık olmasa da yakalar
const SC_ZONES=[
 [/menü|menu|gezinme|navbar|üst menü/,"nav","Menü"],[/üst bilgi|header|üst kısım|üst alan|logo/,"header","Üst bilgi"],[/alt bilgi|footer|alt kısım|telif|iletişim bilgi/,"footer","Alt bilgi"],
 [/form|kayıt formu|başvuru|giriş ekranı|şifre/,"form","Form"],[/tablo|liste|kayıtlar/,"table, ul, ol","Liste"],[/grafik|chart|özet kart|istatistik/,"canvas, svg, [class*=chart], [class*=stat]","Özet ve grafikler"],
 [/hero|karşılama|giriş bölümü|açılış/,"[class*=hero], header + section, main > section:first-child","Karşılama"]];
const SC_GLOBAL=[[/renk|tema|koyu|açık tema|yazı tipi|font|tasarım dili|stil|görünüm/,"Genel görünüm"],[/mobil|telefon|responsive|tablet|dar ekran/,"Mobil uyum"],[/hız|performans|seo|erişilebilir|hata|bug|düzelt|çalışmıyor/,"Tüm uygulama"]];
function scShort(t,n=52){t=String(t||"").replace(/\s+/g," ").trim().replace(/^["“]|["”]$/g,"");const s=t.split(/(?<=[.!?])\s/)[0]||t;let o=s.length>n?s.slice(0,n).replace(/\s+\S*$/,"")+"…":s;return o.charAt(0).toLocaleUpperCase("tr")+o.slice(1)}
const SC_TAG={button:"Düğme",a:"Bağlantı",img:"Görsel",h1:"Başlık",h2:"Başlık",h3:"Alt başlık",p:"Metin",input:"Giriş alanı",form:"Form",nav:"Menü",header:"Üst bilgi",footer:"Alt bilgi",table:"Tablo",ul:"Liste",li:"Liste öğesi",section:"Bölüm",div:"Kutu",span:"Metin"};
function promptScope(text,html,appTitle,kind){
 const raw=String(text||"");
 const pickM=/CSS seçici:\s*([^\n]+)[\s\S]*?Öğenin HTML'i:\s*([\s\S]*?)\n\n/.exec(raw);
 const req=(/İstek:\s*([\s\S]+)$/.exec(raw)?.[1]||raw).trim();
 const title=scShort(req)||"Yeni istek";
 if(!html)return {page:"Yeni "+(kind==="game"?"oyun":kind==="site"?"site":"uygulama"),section:null,title,how:"yeni"};
 let doc;try{doc=new DOMParser().parseFromString(html,"text/html")}catch(e){return {page:appTitle||"Ana sayfa",section:null,title}}
 const qs=scWords(req),stems=qs.map(scStem);
 const score=label=>{const lw=scWords(label);if(!lw.length)return 0;let s=0;for(const w of lw){const st=scStem(w);if(stems.includes(st))s+=2;else if(stems.some(x=>st.startsWith(x)||x.startsWith(st)))s+=1}return s/Math.sqrt(lw.length)};
 const clean=s=>String(s||"").replace(/\s+/g," ").trim().slice(0,40);
 // Sayfalar: sekme/ekran işaretli öğeler ya da menü bağlantıları
 const pageEls=[...doc.querySelectorAll("[data-screen],[data-page],[data-view],[data-tab],[role=tabpanel],.screen,.page,.view")];
 const pageName=el=>clean(el.getAttribute("data-title")||el.getAttribute("aria-label")||el.querySelector("h1,h2")?.textContent||el.getAttribute("data-screen")||el.getAttribute("data-page")||el.getAttribute("data-view")||el.id);
 const navNames=[...doc.querySelectorAll("nav a, nav button, [role=tab], .tabs button, .tab")].map(e=>clean(e.textContent)).filter(x=>x&&x.length<28);
 const pages=[...new Set([...pageEls.map(pageName),...navNames].filter(Boolean))];
 const home="Ana sayfa";
 let page=null,pageScore=0;for(const p of pages){const s=score(p);if(s>pageScore){pageScore=s;page=p}}
 // Seçilen öğe: bölüm adı öğenin kendisinden
 if(pickM){const frag=new DOMParser().parseFromString(pickM[2],"text/html").body.firstElementChild;const tag=frag?.localName||"";const head=clean(frag?.querySelector?.("h1,h2,h3")?.textContent||frag?.getAttribute?.("aria-label")||frag?.textContent);
  let pg=page;try{const real=doc.querySelector(pickM[1].trim());const host=real&&real.closest("[data-screen],[data-page],[data-view],[data-tab],[role=tabpanel],.screen,.page,.view");if(host)pg=pageName(host)}catch(e){}
  return {page:pg||home,section:(SC_TAG[tag]||"Öğe")+(head?": "+head.slice(0,28):""),title,how:"secim"}}
 // Bölümler: başlıklar ve işaretli bölgeler
 const secEls=[...doc.querySelectorAll("section,article,aside,header,footer,nav,form,[aria-label],h1,h2,h3")].slice(0,120);
 const secName=el=>{const t=el.localName;if(/^h[1-3]$/.test(t))return clean(el.textContent);return clean(el.getAttribute("aria-label")||el.querySelector("h1,h2,h3")?.textContent||{header:"Üst bilgi",footer:"Alt bilgi",nav:"Menü",form:"Form"}[t]||el.id)};
 let section=null,secScore=0,secHost=null;for(const el of secEls){const n=secName(el);if(!n)continue;const s=score(n);if(s>secScore){secScore=s;section=n;const host=el.closest("[data-screen],[data-page],[data-view],[data-tab],[role=tabpanel],.screen,.page,.view");secHost=host&&host!==el?pageName(host):null}}
 if(secScore>=1&&secHost&&secHost!==section)page=secHost;else if(secScore>=1&&secHost===section){page=section;section=null}
 const low=req.toLocaleLowerCase("tr");
 if(secScore<1){const z=SC_ZONES.find(([re,sel])=>re.test(low)&&doc.querySelector(sel));if(z){section=z[2];secScore=1}}
 let how=secScore>=1?"eslesme":"genel";
 if(secScore<1){const g=SC_GLOBAL.find(([re])=>re.test(low));section=g?g[1]:null;if(g&&pages.length>1&&!pageScore)page="Tüm sayfalar"}
 return {page:page||(pages.length>1&&!section?"Tüm sayfalar":home),section,title,how};
}
// v5.87 — Birlikte dene: seçilen çalışmaları dallara dokunmadan geçici birleşik önizlemede çalıştırır; onaylanan sürümü birleştirir
function TryTogether({appId,source="gitmapp",repo,into,cur,rel,toast,close,onHide,onMerged,onPr}){
 const SQ="?source="+source+(source==="github"?"&repo="+encodeURIComponent(repo||""):""),gh=source==="github";
 const works=rel?.works||[],rels=rel?.relations||[],clash=rel?.conflicts||[];
 const linked=new Set(rels.filter(r=>r.user===cur||r.provider===cur).flatMap(r=>[r.provider,r.user]));
 const [sel,setSel]=useState(()=>new Set([cur,...linked]));const [mode,setMode]=useState("birlikte");
 const [pv,setPv]=useState(null),[err,setErr]=useState(""),[busy,setBusy]=useState(false);
 // sıra: değer sağlayan çalışma önce
 const ordered=()=>{const names=works.map(w=>w.branch).filter(n=>sel.has(n)),out=[];const visit=(n,seen=new Set())=>{if(out.includes(n)||seen.has(n))return;seen.add(n);rels.filter(r=>r.user===n&&sel.has(r.provider)).forEach(r=>visit(r.provider,seen));out.push(n)};names.forEach(n=>visit(n));return out};
 const list=mode==="tek"?[cur]:ordered();
 useEffect(()=>{let ok=true;setPv(null);setErr("");api("GET","/api/apps/"+appId+"/git/merge-preview"+SQ+"&into="+encodeURIComponent(into)+"&branches="+list.map(encodeURIComponent).join(",")).then(j=>{if(ok)setPv(j)}).catch(e=>{if(ok)setErr(e.message||"Önizleme hazırlanamadı")});return()=>{ok=false}},[list.join(","),into]);
 const t=n=>works.find(w=>w.branch===n)?.title||n;
 async function mergeAll(){if(!pv?.ok||busy||mode!=="birlikte")return;setBusy(true);try{let ih=pv.heads[into],head=ih;const P="/api/apps/"+appId+"/git";
   if(gh){const r=await api("POST",P+"/together"+SQ,{repo,into,branches:list,heads:pv.heads,titles:Object.fromEntries(list.map(n=>[n,t(n)]))});onPr(r);return}
   for(const n of list){const r=await api("POST",P+"/merge?source=gitmapp",{from:n,into,head:pv.heads[n],intoHead:head});head=r.head}
   onMerged(list,head)}catch(e){setErr((e.message||"Birleştirilemedi")+" Önizleme yenilendi; tekrar kontrol et.");setPv(null);setMode(m=>m);api("GET","/api/apps/"+appId+"/git/merge-preview"+SQ+"&into="+encodeURIComponent(into)+"&branches="+list.map(encodeURIComponent).join(",")).then(setPv).catch(()=>{})}finally{setBusy(false)}}
 return html`<${Modal} close=${close} w=${980}><div class="tt">
  <h3 class="tt-h"><${Icon} n="layers" s=${18}/> Birlikte dene</h3>
  <p class="tt-sub">Seçtiğin çalışmalar geçici bir önizlemede birleştirilir. Ana sürüm, çalışma dalları ve yayındaki sürüm bu aşamada değişmez.</p>
  <div class="tt-grid">
   <div class="tt-side">
    <div class="tt-l">Açık çalışmalar</div>
    ${works.filter(w=>!w.review).map(w=>{const r=rels.find(x=>(x.user===cur&&x.provider===w.branch)||(x.provider===cur&&x.user===w.branch));const c=clash.find(x=>(x.a===cur&&x.b===w.branch)||(x.b===cur&&x.a===w.branch));
     return html`<label key=${w.branch} class=${"tt-w"+(sel.has(w.branch)?" on":"")}><input type="checkbox" checked=${sel.has(w.branch)} disabled=${w.branch===cur} onChange=${e=>setSel(s=>{const n=new Set(s);e.target.checked?n.add(w.branch):n.delete(w.branch);return n})}/>
      <span><b>${w.title}${w.branch===cur?" · bu çalışma":""}</b><small>${w.branch}${w.status==="review"?" · inceleme gerekiyor":""}</small>
      ${r&&html`<em class="tt-why"><${Icon} n="link" s=${11}/> ${r.reason} <button type="button" class="lnk" onClick=${e=>{e.preventDefault();onHide(r.key);setSel(s=>{const n=new Set(s);n.delete(w.branch);return n})}}>Öneriyi kaldır</button></em>`}
      ${c&&html`<em class="tt-why warn"><${Icon} n="alert" s=${11}/> ${c.reason}</em>`}</span></label>`})}
    <div class="ccpop-seg tt-seg" role="tablist" aria-label="Önizleme"><button type="button" role="tab" aria-selected=${mode==="tek"} class=${mode==="tek"?"on":""} onClick=${()=>setMode("tek")}>Tek başına</button><button type="button" role="tab" aria-selected=${mode==="birlikte"} class=${mode==="birlikte"?"on":""} onClick=${()=>setMode("birlikte")}>Birlikte (${list.length||sel.size})</button></div>
    ${mode==="birlikte"&&html`<p class="tt-order">Sıra: ${list.map(t).map(x=>"“"+scShort(x,28)+"”").join(" → ")} → ${into}</p>`}
    ${err&&html`<p class="tt-err" role="alert">${err}</p>`}
    ${pv&&!pv.ok&&html`<p class="tt-err" role="alert">“${t(pv.conflict)}” diğerleriyle aynı satırları değiştiriyor (${pv.conflicts.length} yer). Birini güncelleyip yeniden dene.</p>`}
    <button type="button" class="btn p tt-go" disabled=${mode!=="birlikte"||!pv?.ok||busy||list.length<2} onClick=${mergeAll}>${busy?(gh?"PR hazırlanıyor…":"Birleştiriliyor…"):gh?"Bu sürümle birlikte PR hazırla":"Bu sürümü "+into+"'e birleştir"}</button>
    <small class="tt-note">${gh?"Önizlediğin birleşim tek bir “birlikte” dalına yazılır ve "+into+" için PR açılır (varsa güncellenir); "+into+" PR birleşince değişir.":"Yalnızca önizlediğin sürüm birleşir; bu arada bir dal ilerlerse birleştirme durur ve yeniden kontrol istenir."}</small>
   </div>
   <div class="tt-pv">${pv?.ok?html`<iframe title="Birleşik önizleme" sandbox="allow-scripts allow-forms" srcdoc=${pv.html}></iframe>`:!err&&!(pv&&!pv.ok)?html`<div class="tt-load"><span class="ccspin"></span> Önizleme hazırlanıyor…</div>`:null}</div>
  </div></div><//>`}
// v5.89 — sohbeti hesaba yazmadan önce sadeleştir
function chatSlim(msgs){return msgs.slice(-80).map(m=>{const o={role:m.role,content:String(m.content||"").slice(0,6000)};if(m.research)o.research={provider:m.research.provider,sources:cleanSources(m.research.sources)};if(m.id)o.id=m.id;if(m.scope)o.scope=m.scope;if(m.err)o.err=true;if(m.tool)o.tool=m.tool;
 if(m.retry)o.retry={kind:m.retry.kind,text:String(m.retry.text||"").slice(0,4000),shown:String(m.retry.shown||"").slice(0,600)};
 if(m.log){const l=m.log;o.log={kind:l.kind,start:l.start,secs:l.secs,model:l.model,provider:l.provider,requestedModel:l.requestedModel,execution:l.execution,job:l.job,kb:l.kb,spent:l.spent,running:!!l.running,pending:!!l.pending,rejected:!!l.rejected,asked:!!l.asked,answered:!!l.answered,error:l.error,cut:l.cut,stopped:l.stopped,resumed:l.resumed,out:l.out,events:l.events,activities:(l.activities||[]).reduce(upsertActivity,[]),verification:activityVerification(l.verification),previewAudit:l.previewAudit,outcome:l.outcome,at:l.at,req:l.req?{text:String(l.req.text||"").slice(0,400),size:l.req.size,target:typeof l.req.target==="string"?l.req.target.slice(0,360):undefined,autoModel:l.req.autoModel,plan:typeof l.req.plan==="string"?l.req.plan.slice(0,STUDIO_PLAN_LIMIT):undefined}:undefined,res:l.res,commit:l.commit,task:l.task,agentStep:l.agentStep}}return o})}
const conversationTools=window.GM_CONVERSATION_TOOLS;
const conversationToolEvent=(event,id)=>track("navigation_menu",{query:"conversation_tool:"+event,category:id||"web"});
const {Card:ConversationToolCard,Timeline:ConversationTimeline}=conversationTools.create({React,html,Icon,api,GhTokenForm,onEvent:conversationToolEvent});
function ConversationTool({tool,auth,models,health,accountTools,openAuth,onDrive,chatScope=null,assistant=false,dot=false}){
 return html`<${ConversationToolCard} tool=${tool} auth=${auth} models=${models} health=${health} openAuth=${openAuth}
  services=${accountTools.services} refresh=${accountTools.refresh} onDrive=${onDrive} onManage=${accountTools.manage} onUse=${accountTools.use}
  onOAuth=${(id,path)=>accountTools.authorize(id,path,chatScope,assistant,dot)}/>`;
}
// Stüdyo içinden kendi eylem işleyicisine iş gönder (App düzeyindeki cpStudio ile aynı olay)
const studioAct=a=>new Promise(res=>window.dispatchEvent(new CustomEvent("gm:act",{detail:{a,done:res,active:()=>true}})));
// server/version-control.mjs: HTML 1.5 MB; server/server.mjs: request body 2.6 MB.
// Reserve room for unplaced local images so a saved workshop result can still be placed and saved.
function studioMediaFits(project,media=project.media||[]){
 const resolved=String(project.html||"").replace(/\{\{IMG_(\d+)\}\}/g,(m,n)=>project.assets?.["IMG_"+n]||m);
 const extra=[...new Set(media.map(m=>m.url).filter(url=>typeof url==="string"&&url.startsWith("data:")&&!resolved.includes(url)))].reduce((n,url)=>n+url.length,0);
 return resolved.length+extra<=1500000&&new TextEncoder().encode(JSON.stringify({...project,media})).length<=2500000;
}
function PromptControls({attachment,model,voiceLabel="Sesle yaz",policy=null,mic,voiceAssistant,listening=false,micDisabled=false,buttonClass="",busy=false,dockStop=false,queueable=false,disabled=false,onSend,onStop,sendLabel="Gönder",stopLabel="Durdur",liveDot=true,livePersona="",liveFleetAgentId="",flowState="",flowLabel=""}){
 const [dotLive,setDotLive]=useState(()=>window.__gmDotLiveState||null);
 useEffect(()=>{
  if(!liveDot)return;
  const onLive=e=>setDotLive(e?.detail||null);
  addEventListener("gm:dot-live-state",onLive);
  return()=>removeEventListener("gm:dot-live-state",onLive);
 },[liveDot]);
 const showStop=busy&&!dockStop;
 const canQueue=busy&&dockStop&&queueable&&!disabled;
 const label=showStop?stopLabel:canQueue?"Sıraya ekle":sendLabel;
 const btnDisabled=showStop?false:(busy&&dockStop?!canQueue:disabled);
 const isLiveActive=!!(dotLive&&dotLive.open&&(dotLive.ready||dotLive.speechActive||["connecting","ready","listening","speaking"].includes(dotLive.status)));
 const effectiveFlowState=flowState||(busy?"working":listening?"listening":(!disabled?"typing":"idle"));
 const activeFlowChip=busy||["thinking","working","searching","waiting"].includes(effectiveFlowState);
 const defaultFlowLabels={thinking:"Düşünüyor…",working:"Çalışıyor…",searching:"Araştırıyor…",waiting:"Bekliyor…"};
 const shownFlowLabel=flowLabel||defaultFlowLabels[effectiveFlowState]||"";
 const openLiveDot=e=>{
  window.GitmappDotAudio?.unlock?.();
  dispatchEvent(new CustomEvent("gm:dot-open",{
   detail:{
    dock:false,
    autoVoice:!isLiveActive,
    enterCallStage:!isLiveActive,
    liveSideChat:true,
    persona:livePersona||undefined,
    fleetAgentId:liveFleetAgentId||undefined,
    trigger:e?.currentTarget
   }
  }));
 };
 return html`<div class="prompt-editor-actions" data-flow-state=${effectiveFlowState}>
  ${attachment}
  ${model&&html`<div class="prompt-model composer-controls" role="group" aria-label="Dil modeli">${model}</div>`}
  ${policy}
  ${mic&&html`<button type="button" class="composer-mic" aria-pressed=${listening} aria-label=${listening?"Dinlemeyi durdur":voiceLabel} disabled=${micDisabled||(isLiveActive&&!listening)} title=${isLiveActive?"Oti görüşmesi sırasında dikte kullanılamaz":voiceLabel} onClick=${mic}><${Icon} n="mic" s=${17}/></button>`}
  ${voiceAssistant}
  ${liveDot&&(isLiveActive||(!busy&&disabled))&&html`<button type="button" class=${"gm-prompt-live-dot"+(isLiveActive?" is-live":"")} data-flow-state=${effectiveFlowState} aria-pressed=${isLiveActive} aria-label=${isLiveActive?"Oti görüşmesi açık · panele dön":"Oti’yi sesli ara"} title=${isLiveActive?"Oti görüşmesi açık · panele dön":"Oti’yi sesli ara (canlı konuşma)"} onClick=${openLiveDot}>${isLiveActive
   ? html`<span class="gm-live-dot-orb" aria-hidden="true"></span><svg class="gm-call-glyph gm-call-glyph-wave" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" aria-hidden="true"><line class="gm-cw b1" x1="4" y1="10" x2="4" y2="14"/><line class="gm-cw b2" x1="8" y1="6.5" x2="8" y2="17.5"/><line class="gm-cw b3" x1="12" y1="3.8" x2="12" y2="20.2"/><line class="gm-cw b4" x1="16" y1="7" x2="16" y2="17"/><line class="gm-cw b5" x1="20" y1="9.5" x2="20" y2="14.5"/></svg><span class="gm-live-dot-label">Canlı</span>`
   : html`<svg class="gm-call-glyph gm-call-glyph-start" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5.4 4.2h2.7a1.5 1.5 0 0 1 1.45 1.15l.65 2.65a1.5 1.5 0 0 1-.42 1.44l-1.55 1.48a12.5 12.5 0 0 0 4.85 4.85l1.48-1.55a1.5 1.5 0 0 1 1.44-.42l2.65.65A1.5 1.5 0 0 1 19.8 15.9v2.7a1.8 1.8 0 0 1-1.96 1.79A15.6 15.6 0 0 1 3.61 6.16 1.8 1.8 0 0 1 5.4 4.2Z" fill="currentColor" fillOpacity="0.16"/><path d="M14.5 5.6a4.8 4.8 0 0 1 3.9 3.9" strokeWidth="1.85"/><path d="M14.5 2.5a8 8 0 0 1 7 7" strokeWidth="1.65" opacity="0.78"/></svg>`}</button>`}
  ${(!liveDot||busy||!disabled)&&html`<button type=${showStop||onSend?"button":"submit"} class=${["prompt-submit",buttonClass,showStop?"stop":""].filter(Boolean).join(" ")} data-send-state=${showStop?"busy":canQueue?"queue":"ready"} data-flow-state=${effectiveFlowState}
   disabled=${btnDisabled} aria-label=${label} title=${showStop?label:label+(GS.sendKey==="mod"?" (Ctrl/⌘+Enter)":" (Enter)")} onClick=${showStop?onStop:onSend?()=>onSend():undefined}>
   <${Icon} n=${showStop?"stop":"arrowUp"} s=${showStop?12:16} w=${showStop?2:2}/>
  </button>`}
 </div>`;
}
function ComposerActions({label,actions,sections,disabled=false,top=false,icon="more",value,group,alignLeft=false}){
 const [section,setSection]=useState(null);
 const menu=useRef(null),popup=useRef(null);
 const popupId=React.useId();
 const [open,setOpen]=useState(false);
 const focusItem=(last=false)=>requestAnimationFrame(()=>{
  const items=[...(popup.current?.querySelectorAll("button:not(:disabled)")||[])];
  (last?items.at(-1):items[0])?.focus({preventScroll:true});
 });
 const canFloat=typeof HTMLElement.prototype.showPopover==="function";
 useEffect(()=>{
  if(!open||disabled)return;
  const dismiss=event=>{if(menu.current&&!menu.current.contains(event.target))menu.current.open=false;};
  const blur=()=>requestAnimationFrame(()=>{
   if(menu.current&&document.activeElement?.tagName==="IFRAME")menu.current.open=false;
  });
  document.addEventListener("pointerdown",dismiss);
  window.addEventListener("blur",blur);
  return()=>{document.removeEventListener("pointerdown",dismiss);window.removeEventListener("blur",blur)};
 },[open,disabled]);
 React.useLayoutEffect(()=>{
  if(!open||disabled||!canFloat)return;
  const list=popup.current,trigger=menu.current.querySelector("summary");
  if(sections){
   list.showPopover();
   const unwatch=watchComposerPopup(list,trigger);
   return()=>{unwatch();delete list.dataset.mobileSheet;if(list.matches(":popover-open"))list.hidePopover()};
  }
  const position=()=>{
   if(innerWidth<=820){
    list.dataset.mobileSheet="true";
    list.style.left="";
    list.style.top="";
    list.style.maxHeight="";
    return;
   }
   delete list.dataset.mobileSheet;
   const anchor=trigger.getBoundingClientRect(), gap=8, edge=12;
   const visibleTop=window.visualViewport?.offsetTop||0;
   const visibleBottom=visibleTop+(window.visualViewport?.height||innerHeight);
   const above=anchor.top-visibleTop-gap,below=visibleBottom-anchor.bottom-gap;
   const limit=trigger.closest(".studio-pane")?560:300;
   const preferred=Math.min(limit,list.scrollHeight)+edge;
   const down=top?below>=preferred||below>=above:above<preferred&&below>above;
   list.style.maxHeight=Math.max(0,Math.min(limit,(down?below:above)-edge))+"px";
   const x=(top||value)&&!alignLeft?anchor.right-list.offsetWidth:anchor.left;
   list.style.left=Math.max(edge,Math.min(x,innerWidth-list.offsetWidth-edge))+"px";
   list.style.top=(down?anchor.bottom+gap:anchor.top-list.offsetHeight-gap)+"px";
  };
  list.showPopover();position();
  const observer=new ResizeObserver(position);
  observer.observe(list);
  const anchorObserver=new ResizeObserver(()=>{
   if(!trigger.getClientRects().length){if(menu.current)menu.current.open=false}
   else position();
  });
  anchorObserver.observe(trigger);
  window.addEventListener("resize",position);
  window.visualViewport?.addEventListener("scroll",position);
  window.visualViewport?.addEventListener("resize",position);
  return()=>{
   anchorObserver.disconnect();observer.disconnect();delete list.dataset.mobileSheet;list.hidePopover();window.removeEventListener("resize",position);
   window.visualViewport?.removeEventListener("scroll",position);
   window.visualViewport?.removeEventListener("resize",position);
  };
 },[open,disabled,canFloat,top,value,alignLeft,!!sections]);
 useEffect(()=>{
  if(section)popup.current?.querySelector(".composer-section-back")?.focus({preventScroll:true});
 },[section]);
 if(disabled)return null;
 const row=([symbol,name,action,unavailable,selected,subsection])=>html`<button type="button" key=${name} disabled=${unavailable} aria-pressed=${selected} onClick=${()=>{
  if(subsection){setSection(subsection);return}
  const trigger=menu.current.querySelector("summary");
  menu.current.open=false;trigger.focus({preventScroll:true});action(trigger);
 }}><${Icon} n=${symbol} s=${18}/><span>${name}</span>${subsection&&html`<${Icon} n="chevRight" s=${14}/>`}</button>`;
 return html`<details class=${"chat-tool-menu composer-more"+(top?" header-more":"")+(sections?" attachment-menu":"")+(group==="Üretim modu"?" composer-mode":"")+(value?" composer-value-pill":"")+(alignLeft?" align-left":"")} ref=${menu} onToggle=${()=>{
 const next=menu.current?.open===true;setOpen(next);if(!next)setSection(null);
 }} onKeyDown=${event=>{
  if(event.key==="Escape"&&menu.current.open){
   event.preventDefault();event.stopPropagation();
   if(section){setSection(null);menu.current.querySelector("summary").focus({preventScroll:true});return}
   menu.current.open=false;menu.current.querySelector("summary").focus({preventScroll:true});return;
  }
  if(!["ArrowDown","ArrowUp","Home","End"].includes(event.key))return;
  if(!menu.current.open){
   if(!["ArrowDown","ArrowUp"].includes(event.key))return;
   event.preventDefault();menu.current.open=true;focusItem(event.key==="ArrowUp");return;
  }
  const items=[...popup.current.querySelectorAll("button:not(:disabled)")];
  if(!items.length)return;
  event.preventDefault();event.stopPropagation();
  const current=items.indexOf(document.activeElement);
  const next=event.key==="Home"?0:event.key==="End"?items.length-1:
   current<0?(event.key==="ArrowUp"?items.length-1:0):(current+(event.key==="ArrowUp"?-1:1)+items.length)%items.length;
  items[next].focus({preventScroll:true});items[next].scrollIntoView({block:"nearest"});
 }} onBlur=${event=>{
  if(event.relatedTarget&&!event.currentTarget.contains(event.relatedTarget)&&menu.current?.open)menu.current.open=false;
 }}>
  <summary aria-label=${label} title=${label} aria-expanded=${open} aria-controls=${popupId}><${Icon} n=${icon==="gitmappAgent"?"agentOutline":icon} s=${value?14:20}/>${value&&html`<span>${value}</span><${Icon} n="chevDown" s=${11}/>`}</summary>
  <div id=${popupId} ref=${popup} popover=${canFloat?"manual":undefined} role=${group||sections?"group":undefined} aria-label=${section||group||label}>
   ${sections?(section?html`<header><button class="composer-section-back" type="button" aria-label="Araç menüsüne dön" onClick=${()=>{setSection(null);menu.current.querySelector("summary").focus()}}><${Icon} n="arrowLeft" s=${18}/></button><strong>${section}</strong></header><section>${sections.pages[section].map(row)}</section>`:sections.groups.map(([name,items])=>html`<section key=${name} aria-label=${name}><h3>${name}</h3>${items.map(row)}</section>`)):actions.map(row)}
  </div>
 </details>`;
}
function StudioHeader({children,focused=false,kind="studio",hidden=false}){
 const [host,setHost]=useState(null);
 React.useLayoutEffect(()=>{const next=focused?null:document.getElementById(kind==="chat"?"chat-utilities":"studio-utilities");if(next!==host)setHost(next)});
 const header=kind==="chat"
  ?html`<div hidden=${hidden} class="cp-h" role="group" aria-label="Sohbet araçları">${children}</div>`
  :html`<header hidden=${hidden} class="ws-head" aria-label="Proje başlığı">${children}</header>`;
 return host?ReactDOM.createPortal(header,host):header;
}
function usePhoneLayout(){
 const [phone,setPhone]=useState(()=>matchMedia("(max-width:820px)").matches);
 useEffect(()=>{
  const query=matchMedia("(max-width:820px)");
  const update=()=>setPhone(query.matches);
  query.addEventListener("change",update);
  return()=>query.removeEventListener("change",update);
 },[]);
 return phone;
}
const STUDIO_PREVIEW_DEVICES=[["auto","scan","Sığdır"],["phone","phone","Telefon"],["tablet","tablet","Tablet"],["desktop","monitor","Masaüstü"]];
