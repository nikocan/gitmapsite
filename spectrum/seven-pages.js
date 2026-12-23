const {Tour:HomeTour,Features:HomeFeatures}=window.GitmappEight({React,html,Icon:p=>React.createElement(Icon,p)});
const {useTypewriter:useStartTypewriter,StartKindCards}=window.GitmappStartShowcase({React,html,Icon:p=>React.createElement(Icon,p)});
function HomePage(props){
 const [still,setStill]=useState(()=>LS.get("homeStill",false)===true);
 const {auth,go,startTemplate,startSession,onEnvironment,onAssistant,models,modelPreference,myApps=[],startEnv={},setStartEnv,openAuth,multiRepoState:mrProp=null,api:apiProp=null}=props;
 const mrState=mrProp||window.GitmappMultiRepo?.store?.getState?.()||{repos:[],activeRepo:"",routing:null,analyzing:false};
 const mrApi=apiProp||(typeof api==="function"?api:null);
 const HomeRepoRoutingPill=useMemo(()=>window.GitmappMultiRepo?.components?.(React,html,p=>React.createElement(Icon,p))?.RepoRoutingPill||null,[]);
 const sahneState=window.GitmappSahne?.useSahneState?window.GitmappSahne.useSahneState():{sahne:"developer",shellBg:"canli"};
 const activeSahne=sahneState?.sahne||"developer";
 const phone=usePhoneLayout();
 const draftKey="homePrompt:"+(auth.user?.id||"guest");
 const [draft,setDraft]=useState(()=>LS.get(draftKey,"")||""),[kind,setKind]=useState("app");
 const [showcase,setShowcase]=useState("app");
 const [files,setFiles]=useState([]),[anchor,setAnchor]=useState(null),[moreToolsOpen,setMoreToolsOpen]=useState(false);
 const [homeFlowRefs,setHomeFlowRefs]=useState([]),[homeFlowDrop,setHomeFlowDrop]=useState(false);
 const [policy,setPolicy]=useState(()=>LS.get("gm:executionPolicy","auto")||"auto");
 useEffect(()=>{const h=e=>{const v=e?.detail;if(["approved","auto","turbo"].includes(v))setPolicy(v)};addEventListener("gm:execution-policy",h);return()=>removeEventListener("gm:execution-policy",h)},[]);
 const changePolicy=v=>{setPolicy(v);LS.set("gm:executionPolicy",v);dispatchEvent(new CustomEvent("gm:execution-policy",{detail:v}))};
 const input=useRef(null),attachment=useRef(null);
 const [workMode,setWorkMode]=useState(()=>{const prefs=LS.get("studioPrefs",{})||{};return prefs.autoMode?"oto":prefs.mode||"hizli"});
 useEffect(()=>{const h=e=>{if(e?.detail?.workMode)setWorkMode(e.detail.workMode)};addEventListener("gm:copilot-prefs",h);return()=>removeEventListener("gm:copilot-prefs",h)},[]);
 const choice=modelChoice(models,auth,modelPreference?.choice);
 const openModel=event=>{const button=event.currentTarget;setAnchor(previous=>previous?null:button)};
 const isAgProfile=!!(choice?.model&&/^antigravity\/(?!neon-orchestrator$)/i.test(choice.model));
 const showAdminModel=!!(auth?.user?.admin&&models?.data?.showModels&&!choice.autoModel&&choice.model);
 const selectedModel=(choice?.autoModel||!choice?.model||/^antigravity\/neon-orchestrator$|^gopilot$/i.test(choice.model))?"Antigravity":(isAgProfile||showAdminModel)?compactModelName(choice.model):"Antigravity";
 const draftSaveTimer=useRef(0),draftLatest=useRef({key:draftKey,val:draft});
 draftLatest.current.key=draftKey;
 const flushDraft=useCallback(text=>{
  if(draftSaveTimer.current){clearTimeout(draftSaveTimer.current);draftSaveTimer.current=0}
  const next=text!==undefined?text:draftLatest.current.val;
  draftLatest.current.val=next;
  LS.set(draftLatest.current.key,next);
 },[]);
 useEffect(()=>()=>{
  if(draftSaveTimer.current){clearTimeout(draftSaveTimer.current);draftSaveTimer.current=0;LS.set(draftLatest.current.key,draftLatest.current.val)}
 },[]);
 function updateDraft(text){
  draftLatest.current.val=text;
  setDraft(text);
  if(draftSaveTimer.current)clearTimeout(draftSaveTimer.current);
  draftSaveTimer.current=setTimeout(()=>{draftSaveTimer.current=0;LS.set(draftLatest.current.key,draftLatest.current.val)},250);
 }
 function addHomeImages(addedList){
  const added=[...(addedList||[])].filter(file=>file&&(String(file.type||"").startsWith("image/")||/\.(png|jpe?g|webp|gif)$/i.test(file.name||"")));
  if(!added.length)return;
  setFiles(current=>[...current,...added].slice(0,3));
  if(window.GitmappMultiRepo?.store&&window.GitmappMultiRepo?.fileToCompactDataUrl){
   Promise.all(added.slice(0,2).map(f=>window.GitmappMultiRepo.fileToCompactDataUrl(f)))
    .then(urls=>{
     const valid=urls.filter(Boolean);
     if(valid.length)return window.GitmappMultiRepo.store.analyzeAndRoute({text:draft,images:valid,channel:"text",api:mrApi,user:auth?.user,autoSwitch:true});
    })
    .catch(()=>{});
  }
 }
 function focusInput(){input.current?.querySelector("textarea")?.focus()}
 function addHomeFlowRef(card,source){
  if(!card||!card.id)return;
  setHomeFlowRefs(prev=>[card,...prev.filter(x=>x.id!==card.id)].slice(0,4));
  if(["app","site","game"].includes(card.category))setKind(card.category);
  props.toast&&props.toast("“"+card.title+"” isteme eklendi"+(source==="drop"||source==="touch-drop"?" · başlat ya da düzenle":""));
  focusInput();
 }
 function openAssistantSeed(seed){dispatchEvent(new CustomEvent("gm:open-assistant-creator",{detail:seed||{}}))}
 function focusDiscover(section){
  dispatchEvent(new CustomEvent("gm:discover-focus",{detail:{type:section||"Öne çıkanlar",scroll:true}}));
  requestAnimationFrame(()=>{
   const sheet=document.querySelector(".gm-home-gallery-sheet");
   if(sheet)sheet.scrollIntoView({behavior:matchMedia?.("(prefers-reduced-motion: reduce)")?.matches?"auto":"smooth",block:"start"});
  });
 }
 function pickStartCard(card,cardKind){
  if(cardKind==="assistant"){openAssistantSeed({name:card.name||card.label,goal:card.prompt});return}
  setKind(cardKind);setShowcase(cardKind);updateDraft(card.prompt);focusInput();
 }
 function chooseShowcase(next){
  setShowcase(next);
  if(next==="assistant"){focusDiscover("Asistan");return}
  setKind(next);
  focusInput();
 }
 async function launch(event){
  event.preventDefault();
  const basePrompt=draft.trim();
  if(showcase==="assistant"&&basePrompt&&!files.length&&!homeFlowRefs.length){openAssistantSeed({goal:basePrompt});return}
  const prompt=homeFlowRefs.length?composePromptWithFlowRefs(basePrompt,homeFlowRefs):basePrompt;
  if(!prompt&&!files.length)return;
  if(choice.provider==="choose"||choice.provider==="pending"||choice.provider==="gitmapp"&&models?.data?.error){
   setAnchor(event.currentTarget.querySelector(".home-reference-model"));return;
  }
  if(auth.user&&!auth.user.admin&&!auth.user.unlimitedCredits&&choice.provider==="gitmapp"&&auth.user.credits===0){
   dispatchEvent(new Event("gm:buy"));return;
  }
  ONB.mark("yaz");
  let targetRepo=startEnv?.repo||mrState?.activeRepo||"";
  let targetDefault=startEnv?.defaultBranch||"main";
  let targetBranch=startEnv?.branch||"";
  if(window.GitmappMultiRepo?.store&&mrState?.autoDetect!==false&&((mrState?.repos?.length||0)>=2||files.length>0)){
   try{
    const freshRouting=mrState?.routing&&mrState.routing.detectedRepo&&(Date.now()-(mrState.routing.at||0)<25000)&&!prompt;
    let routed=freshRouting?mrState.routing:null;
    if(!routed){
     const compactImgs=files.length&&window.GitmappMultiRepo?.fileToCompactDataUrl
      ?(await Promise.all(files.slice(0,2).map(f=>window.GitmappMultiRepo.fileToCompactDataUrl(f)))).filter(Boolean)
      :[];
     routed=await window.GitmappMultiRepo.store.analyzeAndRoute({text:prompt,images:compactImgs,channel:"text",api:mrApi,user:auth?.user,autoSwitch:true});
    }
    if(routed?.detectedRepo){
     targetRepo=routed.detectedRepo;
     targetBranch=routed.branch||targetBranch||"main";
     targetDefault=routed.branch||targetDefault||"main";
     setStartEnv&&setStartEnv({repo:targetRepo,defaultBranch:targetDefault,branch:targetBranch});
    }
   }catch{}
  }
  if(targetRepo&&startSession&&!files.length){
   const base=targetDefault||"main";
   const branch=targetBranch&&targetBranch!==base?targetBranch:null;
   setDraft("");flushDraft("");setHomeFlowRefs([]);
   startSession({kind:"depo",env:{type:"github",full_name:targetRepo,default_branch:base},branch,mode:workMode==="oto"||workMode==="sohbet"?"hizli":workMode,text:prompt});
   return;
  }
  const launchMode=workMode==="sohbet"?{composerMode:"chat"}:workMode==="planli"?{mode:"planli"}:{};
  if(startTemplate(files.length?{kind,draft:prompt,files,repo:targetRepo||undefined,...launchMode}:{kind,prompt,repo:targetRepo||undefined,...launchMode})!==false){setDraft("");flushDraft("");setFiles([]);setHomeFlowRefs([])}
 }
 const listening=false;
 function mic(){
  window.GitmappDotAudio?.unlock?.();
  dispatchEvent(new CustomEvent("gm:dot-open",{detail:{inlineCall:true,autoVoice:true}}));
 }
 const tools=[
  ...[["app","layout","Uygulama"],["site","compass","Web Tasarım"],["game","sparkles","Oyun"]].map(([id,icon,label])=>[icon,label,()=>{setKind(id);focusInput()},false,kind===id]),
  ["bot","Asistan Oluştur",()=>focusDiscover("Asistan")],
  ["chat","Oti Yan Sohbet",onAssistant],
  ...(phone?[
   ["sparkles","Antigravity ayarları",trigger=>setAnchor(trigger)]
  ]:[]),
  ["wand","İsteği ayrıntılandır",()=>{updateDraft(enhancePrompt(draft,kind));focusInput()},draft.trim().length<6],
  ["image","Görsel ekle",()=>attachment.current?.click()],
  ["compass","Şablonlara göz at",()=>go("sablonlar")],
  ["plug","Bağlantılar ve MCP",()=>go("baglantilar")],
  ...[["approved","Denetmen: Onaylı"],["auto","Denetmen: Otomatik"],["turbo","Denetmen: Turbo"]].map(([id,lbl])=>["shield",lbl,()=>changePolicy(id),false,policy===id]),
  ...CC_MODES.map(([id,icon,label])=>[icon,label,()=>{LS.set("studioPrefs",{...(LS.get("studioPrefs",{})||{}),autoMode:id==="oto",...(id!=="oto"?{mode:id}:{})});setWorkMode(id)},false,workMode===id])
 ];
 const homeHeading=activeSahne==="assistant"?"Hazır asistanını kur":activeSahne==="playful"?"Oyun ve sahne yarat":(auth.user?"Bugün ne geliştirelim?":"Bir fikirle başla");
 const typedPlaceholder=useStartTypewriter(input,showcase,activeSahne==="developer");
 const homePlaceholder=activeSahne==="developer"?typedPlaceholder:phone?"Fikrini yaz…":activeSahne==="playful"?"Nasıl bir oyun veya interaktif sahne hayal ediyorsun?":activeSahne==="assistant"?"Nasıl bir yapay zekâ asistanı kurmak istiyorsun?":(kind==="site"?"Nasıl bir web sitesi geliştirmek istiyorsun?":kind==="game"?"Nasıl bir oyun geliştirmek istiyorsun?":"Fikrini yaz veya bir tasarım ekle…");
 const memoQuickDock=useMemo(()=>html`<${HomeQuickDock} go=${go} onCreateAssistant=${props.onCreateAssistant}/>`,[go,props.onCreateAssistant]);
 const memoBriefing=useMemo(()=>typeof HomeBriefingStrip!=="undefined"?html`<${HomeBriefingStrip} auth=${auth} go=${go}/>`:null,[auth.user?.id,go]);
 const [dotLive,setDotLive]=useState(()=>window.__gmDotLiveState||null);
 useEffect(()=>{const onLive=e=>setDotLive(e?.detail||null);addEventListener("gm:dot-live-state",onLive);return()=>removeEventListener("gm:dot-live-state",onLive)},[]);
 const showMiniVoiceDock=!!(!window.GitmappOtiDock&&window.__gmChrome?.LiveVoiceDock&&dotLive?.open&&dotLive?.minimized&&(dotLive.ready||dotLive.speechActive||["connecting","ready","listening","speaking"].includes(dotLive.status)));
 return html`<div class="spectrum-home home-reference gm8-home">
  <section class="home-reference-hero" data-still=${String(still)} data-spectrum-owned aria-labelledby="home-reference-title">
   <div class="gm-home-light" aria-hidden="true"><i></i></div>
   <div class="home-reference-intro">
    <h1 id="home-reference-title">${homeHeading}</h1>
   </div>
   <div class=${"gm-composer-shell"+(showMiniVoiceDock?" ag-oti-prompt-aura":"")}>
    ${showMiniVoiceDock&&html`<${window.__gmChrome.LiveVoiceDock} active=${true} dockedAboveComposer=${true} state=${dotLive.auroraState||dotLive.status||"idle"} level=${dotLive.level||0} elapsed=${dotLive.elapsed||0} speakerName="Oti" muted=${!!dotLive.muted} speakerMuted=${!!dotLive.speakerMuted} paused=${!!dotLive.paused} expanded=${false} onToggleMute=${()=>dispatchEvent(new CustomEvent("gm:live-action",{detail:{action:"toggle-mute"}}))} onToggleSpeaker=${()=>dispatchEvent(new CustomEvent("gm:live-action",{detail:{action:"toggle-speaker"}}))} onTogglePause=${()=>dispatchEvent(new CustomEvent("gm:live-action",{detail:{action:"toggle-pause"}}))} onToggleExpand=${()=>dispatchEvent(new CustomEvent("gm:live-action",{detail:{action:"expand-panel"}}))} onEnd=${()=>dispatchEvent(new CustomEvent("gm:live-action",{detail:{action:"stop"}}))}/>`}
    <form class=${"home-reference-composer"+(homeFlowDrop?" gm-flow-drop-active":"")} data-voice-attached=${showMiniVoiceDock?"true":"false"} onPaste=${e=>{const imgs=window.GitmappMultiRepo?.extractPastedImages?window.GitmappMultiRepo.extractPastedImages(e.clipboardData):[...(e.clipboardData?.files||[])].filter(f=>String(f.type||"").startsWith("image/"));if(imgs.length){e.preventDefault();addHomeImages(imgs)}}} onSubmit=${launch} onDragOver=${e=>{if([...(e.dataTransfer?.types||[])].includes(FLOW_MIME)){e.preventDefault();e.dataTransfer.dropEffect="copy";setHomeFlowDrop(true)}}} onDragLeave=${e=>{if(!e.currentTarget.contains(e.relatedTarget))setHomeFlowDrop(false)}} onDrop=${e=>{const fc=parseFlowTransfer(e.dataTransfer);if(fc){e.preventDefault();setHomeFlowDrop(false);addHomeFlowRef(fc,"drop")}}}>
     ${homeFlowDrop&&html`<div class="gm-flow-drop-banner" role="status"><${Icon} n="sparkles" s=${14}/><span>Bırak · Seçilen şablon / görsel isteme eklensin</span></div>`}
     <${FlowRefTray} refs=${homeFlowRefs} onRemove=${id=>setHomeFlowRefs(x=>x.filter(y=>y.id!==id))} onClear=${()=>setHomeFlowRefs([])}/>
     ${(files.length>0||mrState?.analyzing)&&html`<div class="home-reference-files" aria-label="Ekli görseller ve depo eşleşmesi">${files.map((file,index)=>html`<button type="button" key=${file.name+index} aria-label=${file.name+" görselini kaldır"} onClick=${()=>setFiles(current=>current.filter((_,i)=>i!==index))}>${file.name}<${Icon} n="x" s=${14}/></button>`)}${HomeRepoRoutingPill&&html`<${HomeRepoRoutingPill} compact=${true} routing=${mrState?.routing} analyzing=${!!mrState?.analyzing} repos=${mrState?.repos||[]} activeRepo=${mrState?.activeRepo||startEnv?.repo||""} onSwitchRepo=${(repo,branch)=>{window.GitmappMultiRepo?.store?.setActiveRepo?.(repo,{branch,api:mrApi,user:auth?.user});setStartEnv&&setStartEnv({repo,defaultBranch:branch||"main",branch:branch||"main"})}}/>`}</div>`}
     <div class="home-reference-field" ref=${input}><${GhostTA} className="spectrum-home-input hta prompt-one-line" aria-label="Yeni proje fikri" rows="1" wrap="soft" enterKeyHint="send" value=${draft} set=${updateDraft} kind=${kind} onKeyDown=${event=>{
      if(event.key!=="Enter"||event.shiftKey||event.nativeEvent?.isComposing||event.keyCode===229)return;
      if(GS.sendKey==="mod"&&!(event.metaKey||event.ctrlKey))return;
      launch(event);
     }} placeholder=${homePlaceholder}/></div>
     <div class="home-reference-composer-bar">
      <div class="home-reference-tools">
       <${ComposerActions} label="Proje araçları" icon="plus" actions=${tools}/>
       <input type="file" multiple accept="image/*" ref=${attachment} hidden aria-label="Ana sayfaya görsel ekle" onChange=${event=>{
        addHomeImages(event.currentTarget.files);event.currentTarget.value="";
       }}/>
       <button type="button" class="home-reference-model" aria-haspopup="dialog" aria-expanded=${!!anchor} aria-label=${selectedModel+" · Model ve çalışma biçimi"} onClick=${openModel}><span class="ag-spark-ic" aria-hidden="true"><${Icon} n="sparkles" s=${13}/></span><span>${selectedModel}</span><${Icon} n="chevDown" s=${12}/></button>
      </div>
      <div class="home-reference-submit">
       <${PromptControls} mic=${mic} listening=${listening} disabled=${!draft.trim()&&!files.length&&!homeFlowRefs.length} sendLabel="Başlat" buttonClass="home-reference-send"/>
      </div>
     </div>
    </form>
   </div>
   <div class="gm-start-mode-pills gm-home-starter-pills" role="group" aria-label="Proje türü seçimi">
    ${[["assistant","bot","Asistan Oluştur"],["app","layout","Uygulama"],["site","compass","Web"],["game","gamepad","Oyun"]].map(([id,icon,label])=>html`<button type="button" key=${id} data-k=${id} class=${showcase===id?"on":""} aria-pressed=${showcase===id} onClick=${()=>chooseShowcase(id)}><${Icon} n=${icon} s=${14}/><span>${label}</span></button>`)}
   </div>
   <${StartKindCards} kind=${showcase} onPick=${pickStartCard}/>
   ${anchor&&html`<${ModelPicker} models=${models} auth=${auth} sel=${choice} setSel=${next=>modelPreference.set(next)} anchor=${anchor} close=${()=>setAnchor(null)} go=${go} workMode=${workMode} onWorkMode=${setWorkMode}/>`}
  </section>
  <div class="gm-home-gallery-sheet">
   <${HomeGallerySlot} account=${auth.user?.id} open=${props.onOpenExample} toast=${props.toast} go=${go} onTpl=${props.onTpl} startTemplate=${props.startTemplate}/>
  </div>
  <details class="sv-more" open=${moreToolsOpen} onToggle=${e=>setMoreToolsOpen(e.currentTarget.open)}><summary>Kısayollar, özet ve son projeler</summary>
   ${moreToolsOpen&&html`${memoQuickDock}
    <div class="gm8-intro-tools">
     <button class="gm-light-switch" type="button" onClick=${()=>{LS.set("homeStill",!still);setStill(!still)}}>
      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16"><path fill="currentColor" d=${still?"M4 2 14 8 4 14Z":"M3 2h3v12H3zM10 2h3v12h-3z"}/></svg>
      ${still?"Işığı hareketlendir":"Işığı sabitle"}
     </button>
    </div>
    ${memoBriefing}
    <div class="spectrum-projects"><${ProjectsPage} ...${props}/></div>`}
  </details>
 </div>`;
}
const HomeGallerySlot=React.memo(({account,open,toast,go,onTpl,startTemplate})=>{
 const Editorial=useMemo(()=>(typeof window!=="undefined"&&window.GitmappEditorial?window.GitmappEditorial.create({React,html,Icon}):null),[]);
 const AppStoreUI=useMemo(()=>(typeof window!=="undefined"&&window.GitmappAppStore?window.GitmappAppStore.create({
  React,html,Icon,api,API,toast,copyText:typeof copyText==="function"?copyText:undefined,
  version:typeof VERSION!=="undefined"?VERSION:"9.64.0",
  changelog:typeof CHANGELOG!=="undefined"?CHANGELOG:[]
 }):null),[]);
 const [tdemo,setTdemo]=useState(null);
 const [editorialDetail,setEditorialDetail]=useState(null);
 const tplList=typeof TEMPLATE_LIB!=="undefined"&&Array.isArray(TEMPLATE_LIB)?TEMPLATE_LIB:[];
 const gameIns=(typeof window!=="undefined"&&window.GitmappInspiration?.STUDIO_INSPIRATION_CARDS?.game)||[];
 const showcaseItems=[...tplList,...gameIns.filter(g=>!tplList.some(t=>t.id===g.id))];
 const openEditorialItem=item=>{
  if(!item)return;
  if(item.kind==="game"&&item.prompt&&!item.workflow){
   if(Editorial?.EditorialDetailSheet){setEditorialDetail(item);return}
   startTemplate?.({kind:"game",prompt:item.prompt});
   return;
  }
  const real=tplList.find(t=>t.id===item.id)||item;
  setTdemo({...real,showDetails:true});
 };
 return html`<div class="gm-home-showcase">
  ${AppStoreUI&&html`<${AppStoreUI.GitmappVideoBanner}
   priceUsd=${990}
   version=${typeof VERSION!=="undefined"?VERSION:"9.64.0"}
   onOpenPage=${()=>go("app/gitmapp")}
   onDownload=${()=>go("app/gitmapp?islem=indir")}
   onDevelop=${()=>open?open({
    title:"Gitmapp Uygulaması",
    kind:"app",
    html:AppStoreUI.buildEditableGitmappStarterHtml(typeof VERSION!=="undefined"?VERSION:"9.64.0"),
    templatePrompt:"Gitmapp Uygulaması geliştirilebilir çalışma alanı"
   }):go("app/gitmapp?islem=gelistir")}
  />`}
  ${Editorial&&html`<div class="gm-es-discover-stage">
   <${Editorial.EditorialBentoHero}
    lcp=${false}
    items=${showcaseItems}
    onPickItem=${openEditorialItem}
    onPickSpotlight=${()=>dispatchEvent(new CustomEvent("gm:oti-dock",{detail:{open:true}}))}
   />
   <${Editorial.EditorialCollectionRail}
    title="Koleksiyonları keşfet"
    onPickCollection=${col=>{go("magaza");setTimeout(()=>dispatchEvent(new CustomEvent("gm:discover-focus",{detail:{type:col.discoverType,scroll:true}})),120)}}
   />
   <${Editorial.EditorialStoryRail}
    title="Öne çıkan hikâyeler"
    items=${showcaseItems}
    onPickItem=${openEditorialItem}
   />
   <${Editorial.EditorialAppGrid}
    title="Beğenebilirsiniz"
    subtitle="Canlı önizleyip tek tıkla Stüdyo’da özelleştirebileceğin hazır şablonlar"
    items=${tplList.filter(t=>t.premium).slice(0,9)}
    ctaLabel="İncele"
    onPickItem=${openEditorialItem}
    moreAction=${()=>go("magaza")}
   />
  </div>`}
  <${SevenGallery} account=${account} open=${open} toast=${toast} go=${go}/>
  ${tdemo&&typeof TplDemo!=="undefined"&&html`<${TplDemo} t=${tdemo} close=${()=>setTdemo(null)} onUse=${t=>{setTdemo(null);onTpl?.(t)}}/>`}
  ${editorialDetail&&Editorial?.EditorialDetailSheet&&typeof UiDialog!=="undefined"&&html`<${UiDialog} label=${editorialDetail.title||editorialDetail.name||"Oyun ayrıntıları"} width="720px" close=${()=>setEditorialDetail(null)}>
   <${Editorial.EditorialDetailSheet}
    item=${editorialDetail}
    backLabel="Anasayfa"
    launchLabel="Oyunu Stüdyo’da Başlat"
    onClose=${()=>setEditorialDetail(null)}
    onLaunch=${item=>{setEditorialDetail(null);startTemplate?.({kind:"game",prompt:item.prompt||item.desc||item.title})}}
    onCustomize=${item=>{setEditorialDetail(null);dispatchEvent(new CustomEvent("gm:oti-dock",{detail:{open:true,prompt:item.prompt||""}}))}}
   />
  </${UiDialog}>`}
 </div>`;
});
function AuthScreen({auth,health,toast,reason,close}){
 const ref=useRef(null);
 useEffect(()=>{const dialog=ref.current,previous=document.activeElement;dialog.showModal();return()=>{dialog.close();previous?.focus({preventScroll:true})}},[]);
 return html`<dialog ref=${ref} class="authx work-auth" onCancel=${e=>{e.preventDefault();close()}} aria-label="Gitmapp hesabı"><button class="authx-x ib" onClick=${close} title="Kapat"><${Icon} n="x" s=${17}/></button>
  <div class="authx-l"><div class="authx-logo"><${BrandMark} s=${40} label="Gitmapp"/><${Wordmark} s=${26}/></div>
   <div class="authx-f"><${AuthBox} auth=${auth} health=${health} toast=${toast} reason=${reason==="__kayit"?"":reason} initMode=${reason==="__kayit"?"kayit":undefined} onDone=${close}/>
    <${GuideLink} topic="oturum" label="Giriş ve hesap kılavuzu"/><p class="authx-legal">Devam ederek <a href="yasal/#kullanim-kosullari" target="_blank" rel="noopener">Kullanım Koşulları</a> ve <a href="yasal/#gizlilik" target="_blank" rel="noopener">Gizlilik Politikası</a>'nı kabul etmiş olursun.</p></div></div>
 </dialog>`;
}

/* Marka logoları: Simple Icons (CC0). */

const BRANDS={"claude":{"p":"m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z","c":"#D97757","t":"Claude"},"anthropic":{"p":"M17.3041 3.541h-3.6718l6.696 16.918H24Zm-10.6082 0L0 20.459h3.7442l1.3693-3.5527h7.0052l1.3693 3.5528h3.7442L10.5363 3.5409Zm-.3712 10.2232 2.2914-5.9456 2.2914 5.9456Z","c":"#191919","t":"Anthropic"},"gemini":{"p":"M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81","c":"#8E75B2","t":"Google Gemini"},"google":{"p":"M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z","c":"#4285F4","t":"Google"},"deepseek":{"p":"M23.748 4.651c-.254-.124-.364.113-.512.233-.051.04-.094.09-.137.137-.372.397-.806.657-1.373.626-.829-.046-1.537.214-2.163.848-.133-.782-.575-1.248-1.247-1.548-.352-.155-.708-.311-.955-.65-.172-.24-.219-.509-.305-.774-.055-.16-.11-.323-.293-.35-.2-.031-.278.136-.356.276-.313.572-.434 1.202-.422 1.84.027 1.436.633 2.58 1.838 3.393.137.094.172.187.129.323-.082.28-.18.553-.266.833-.055.179-.137.218-.328.14a5.5 5.5 0 0 1-1.737-1.179c-.857-.828-1.631-1.743-2.597-2.46a12 12 0 0 0-.689-.47c-.985-.957.13-1.743.387-1.836.27-.098.094-.433-.778-.428-.872.003-1.67.295-2.687.685a3 3 0 0 1-.465.136 9.6 9.6 0 0 0-2.883-.101c-1.885.21-3.39 1.1-4.497 2.622C.082 8.776-.231 10.854.152 13.02c.403 2.284 1.568 4.175 3.36 5.653 1.857 1.533 3.997 2.284 6.438 2.14 1.482-.085 3.132-.284 4.994-1.86.47.234.962.328 1.78.398.629.058 1.235-.031 1.705-.129.735-.155.684-.836.418-.961-2.155-1.004-1.682-.595-2.112-.926 1.095-1.295 2.768-3.598 3.284-6.733.05-.346.115-.834.108-1.114-.004-.171.035-.238.23-.257a4.2 4.2 0 0 0 1.545-.475c1.397-.763 1.96-2.016 2.093-3.517.02-.23-.004-.467-.247-.588M11.58 18.168c-2.088-1.642-3.101-2.183-3.52-2.16-.39.024-.32.472-.234.763.09.288.207.487.371.74.114.167.192.416-.113.603-.673.416-1.842-.14-1.897-.168-1.361-.801-2.5-1.86-3.301-3.306-.775-1.393-1.225-2.888-1.299-4.482-.02-.385.094-.522.477-.592a4.7 4.7 0 0 1 1.53-.038c2.131.311 3.946 1.264 5.467 2.774.868.86 1.525 1.887 2.202 2.89.72 1.066 1.494 2.082 2.48 2.915.348.291.626.513.892.677-.802.09-2.14.109-3.055-.615zm1.001-6.44a.306.306 0 0 1 .415-.287.3.3 0 0 1 .113.074.3.3 0 0 1 .086.214c0 .17-.136.307-.308.307a.303.303 0 0 1-.306-.307m3.11 1.596c-.2.081-.4.151-.591.16a1.25 1.25 0 0 1-.798-.254c-.274-.23-.47-.358-.551-.758a1.7 1.7 0 0 1 .015-.588c.07-.327-.007-.537-.238-.727-.188-.156-.426-.199-.689-.199a.6.6 0 0 1-.254-.078.253.253 0 0 1-.114-.358 1 1 0 0 1 .192-.21c.356-.202.767-.136 1.146.016.352.144.618.408 1.001.782.392.451.462.576.685.915.176.264.336.536.446.848.066.194-.02.353-.25.45","c":"#5786FE","t":"DeepSeek"},"mistral":{"p":"M17.143 3.429v3.428h-3.429v3.429h-3.428V6.857H6.857V3.43H3.43v13.714H0v3.428h10.286v-3.428H6.857v-3.429h3.429v3.429h3.429v-3.429h3.428v3.429h-3.428v3.428H24v-3.428h-3.43V3.429z","c":"#FA520F","t":"Mistral AI"},"llama":{"p":"M6.915 4.03c-1.968 0-3.683 1.28-4.871 3.113C.704 9.208 0 11.883 0 14.449c0 .706.07 1.369.21 1.973a6.624 6.624 0 0 0 .265.86 5.297 5.297 0 0 0 .371.761c.696 1.159 1.818 1.927 3.593 1.927 1.497 0 2.633-.671 3.965-2.444.76-1.012 1.144-1.626 2.663-4.32l.756-1.339.186-.325c.061.1.121.196.183.3l2.152 3.595c.724 1.21 1.665 2.556 2.47 3.314 1.046.987 1.992 1.22 3.06 1.22 1.075 0 1.876-.355 2.455-.843a3.743 3.743 0 0 0 .81-.973c.542-.939.861-2.127.861-3.745 0-2.72-.681-5.357-2.084-7.45-1.282-1.912-2.957-2.93-4.716-2.93-1.047 0-2.088.467-3.053 1.308-.652.57-1.257 1.29-1.82 2.05-.69-.875-1.335-1.547-1.958-2.056-1.182-.966-2.315-1.303-3.454-1.303zm10.16 2.053c1.147 0 2.188.758 2.992 1.999 1.132 1.748 1.647 4.195 1.647 6.4 0 1.548-.368 2.9-1.839 2.9-.58 0-1.027-.23-1.664-1.004-.496-.601-1.343-1.878-2.832-4.358l-.617-1.028a44.908 44.908 0 0 0-1.255-1.98c.07-.109.141-.224.211-.327 1.12-1.667 2.118-2.602 3.358-2.602zm-10.201.553c1.265 0 2.058.791 2.675 1.446.307.327.737.871 1.234 1.579l-1.02 1.566c-.757 1.163-1.882 3.017-2.837 4.338-1.191 1.649-1.81 1.817-2.486 1.817-.524 0-1.038-.237-1.383-.794-.263-.426-.464-1.13-.464-2.046 0-2.221.63-4.535 1.66-6.088.454-.687.964-1.226 1.533-1.533a2.264 2.264 0 0 1 1.088-.285z","c":"#0467DF","t":"Meta"},"qwen":{"p":"M23.919 14.545 20.817 9.17l1.47-2.544a.56.56 0 0 0 0-.566l-1.633-2.83a.57.57 0 0 0-.49-.283h-6.207L12.487.402a.57.57 0 0 0-.49-.284H8.732a.56.56 0 0 0-.49.284L5.139 5.775h-2.94a.56.56 0 0 0-.49.284L.077 8.887a.56.56 0 0 0 0 .567L3.18 14.83l-1.47 2.545a.56.56 0 0 0 0 .566l1.634 2.83a.57.57 0 0 0 .49.283h6.205l1.47 2.545a.57.57 0 0 0 .49.284h3.266a.57.57 0 0 0 .49-.284l3.104-5.375h2.94a.57.57 0 0 0 .49-.283l1.634-2.828a.55.55 0 0 0-.004-.568M8.733.686l1.634 2.828-1.634 2.828H21.8L20.164 9.17H7.425L5.63 6.06Zm1.306 19.801-6.205-.002 1.634-2.83h3.265L2.201 6.344h3.267q3.182 5.517 6.367 11.032zm10.124-5.66L18.53 12l-6.532 11.315-1.634-2.83c2.129-3.673 4.25-7.351 6.373-11.028h3.592l3.102 5.374z","c":"#6950EF","t":"QWen"},"kimi":{"p":"M21.765.351C22.998.351 24 1.353 24 2.586S22.998 4.82 21.765 4.82h-1.974c-.15 0-.26-.12-.26-.26V2.586A2.237 2.237 0 0 1 21.765.35M9.41 13.388l8.447-8.377c.16-.16.07-.471-.14-.471h-4.55s-.1.02-.14.06l-9.099 9.029c-.14.14-.35.02-.35-.21V4.81c0-.15-.1-.27-.221-.27H.22c-.12 0-.22.12-.22.27v18.57c0 .15.1.27.22.27h3.137c.12 0 .22-.12.22-.27v-3.79c0-.08.03-.16.08-.21l2.826-2.796c.07-.07.16-.08.241-.03l7.546 5.551a8.9 8.9 0 0 0 4.018 1.493c.12.01.23-.11.23-.27V19.76c0-.14-.08-.25-.19-.26a5.8 5.8 0 0 1-2.355-.942l-6.533-4.73c-.14-.09-.15-.32-.03-.441","c":"#000000","t":"Kimi"},"openrouter":{"p":"M16.778 1.844v1.919q-.569-.026-1.138-.032-.708-.008-1.415.037c-1.93.126-4.023.728-6.149 2.237-2.911 2.066-2.731 1.95-4.14 2.75-.396.223-1.342.574-2.185.798-.841.225-1.753.333-1.751.333v4.229s.768.108 1.61.333c.842.224 1.789.575 2.185.799 1.41.798 1.228.683 4.14 2.75 2.126 1.509 4.22 2.11 6.148 2.236.88.058 1.716.041 2.555.005v1.918l7.222-4.168-7.222-4.17v2.176c-.86.038-1.611.065-2.278.021-1.364-.09-2.417-.357-3.979-1.465-2.244-1.593-2.866-2.027-3.68-2.508.889-.518 1.449-.906 3.822-2.59 1.56-1.109 2.614-1.377 3.978-1.466.667-.044 1.418-.017 2.278.02v2.176L24 6.014Z","c":"#94A3B8","t":"OpenRouter"},"huggingface":{"p":"M12.025 1.13c-5.77 0-10.449 4.647-10.449 10.378 0 1.112.178 2.181.503 3.185.064-.222.203-.444.416-.577a.96.96 0 0 1 .524-.15c.293 0 .584.124.84.284.278.173.48.408.71.694.226.282.458.611.684.951v-.014c.017-.324.106-.622.264-.874s.403-.487.762-.543c.3-.047.596.06.787.203s.31.313.4.467c.15.257.212.468.233.542.01.026.653 1.552 1.657 2.54.616.605 1.01 1.223 1.082 1.912.055.537-.096 1.059-.38 1.572.637.121 1.294.187 1.967.187.657 0 1.298-.063 1.921-.178-.287-.517-.44-1.041-.384-1.581.07-.69.465-1.307 1.081-1.913 1.004-.987 1.647-2.513 1.657-2.539.021-.074.083-.285.233-.542.09-.154.208-.323.4-.467a1.08 1.08 0 0 1 .787-.203c.359.056.604.29.762.543s.247.55.265.874v.015c.225-.34.457-.67.683-.952.23-.286.432-.52.71-.694.257-.16.547-.284.84-.285a.97.97 0 0 1 .524.151c.228.143.373.388.43.625l.006.04a10.3 10.3 0 0 0 .534-3.273c0-5.731-4.678-10.378-10.449-10.378M8.327 6.583a1.5 1.5 0 0 1 .713.174 1.487 1.487 0 0 1 .617 2.013c-.183.343-.762-.214-1.102-.094-.38.134-.532.914-.917.71a1.487 1.487 0 0 1 .69-2.803m7.486 0a1.487 1.487 0 0 1 .689 2.803c-.385.204-.536-.576-.916-.71-.34-.12-.92.437-1.103.094a1.487 1.487 0 0 1 .617-2.013 1.5 1.5 0 0 1 .713-.174m-10.68 1.55a.96.96 0 1 1 0 1.921.96.96 0 0 1 0-1.92m13.838 0a.96.96 0 1 1 0 1.92.96.96 0 0 1 0-1.92M8.489 11.458c.588.01 1.965 1.157 3.572 1.164 1.607-.007 2.984-1.155 3.572-1.164.196-.003.305.12.305.454 0 .886-.424 2.328-1.563 3.202-.22-.756-1.396-1.366-1.63-1.32q-.011.001-.02.006l-.044.026-.01.008-.03.024q-.018.017-.035.036l-.032.04a1 1 0 0 0-.058.09l-.014.025q-.049.088-.11.19a1 1 0 0 1-.083.116 1.2 1.2 0 0 1-.173.18q-.035.029-.075.058a1.3 1.3 0 0 1-.251-.243 1 1 0 0 1-.076-.107c-.124-.193-.177-.363-.337-.444-.034-.016-.104-.008-.2.022q-.094.03-.216.087-.06.028-.125.063l-.13.074q-.067.04-.136.086a3 3 0 0 0-.135.096 3 3 0 0 0-.26.219 2 2 0 0 0-.12.121 2 2 0 0 0-.106.128l-.002.002a2 2 0 0 0-.09.132l-.001.001a1.2 1.2 0 0 0-.105.212q-.013.036-.024.073c-1.139-.875-1.563-2.317-1.563-3.203 0-.334.109-.457.305-.454m.836 10.354c.824-1.19.766-2.082-.365-3.194-1.13-1.112-1.789-2.738-1.789-2.738s-.246-.945-.806-.858-.97 1.499.202 2.362c1.173.864-.233 1.45-.685.64-.45-.812-1.683-2.896-2.322-3.295s-1.089-.175-.938.647 2.822 2.813 2.562 3.244-1.176-.506-1.176-.506-2.866-2.567-3.49-1.898.473 1.23 2.037 2.16c1.564.932 1.686 1.178 1.464 1.53s-3.675-2.511-4-1.297c-.323 1.214 3.524 1.567 3.287 2.405-.238.839-2.71-1.587-3.216-.642-.506.946 3.49 2.056 3.522 2.064 1.29.33 4.568 1.028 5.713-.624m5.349 0c-.824-1.19-.766-2.082.365-3.194 1.13-1.112 1.789-2.738 1.789-2.738s.246-.945.806-.858.97 1.499-.202 2.362c-1.173.864.233 1.45.685.64.451-.812 1.683-2.896 2.322-3.295s1.089-.175.938.647-2.822 2.813-2.562 3.244 1.176-.506 1.176-.506 2.866-2.567 3.49-1.898-.473 1.23-2.037 2.16c-1.564.932-1.686 1.178-1.464 1.53s3.675-2.511 4-1.297c.323 1.214-3.524 1.567-3.287 2.405.238.839 2.71-1.587 3.216-.642.506.946-3.49 2.056-3.522 2.064-1.29.33-4.568 1.028-5.713-.624","c":"#FFD21E","t":"Hugging Face"},"ollama":{"p":"M16.361 10.26a.894.894 0 0 0-.558.47l-.072.148.001.207c0 .193.004.217.059.353.076.193.152.312.291.448.24.238.51.3.872.205a.86.86 0 0 0 .517-.436.752.752 0 0 0 .08-.498c-.064-.453-.33-.782-.724-.897a1.06 1.06 0 0 0-.466 0zm-9.203.005c-.305.096-.533.32-.65.639a1.187 1.187 0 0 0-.06.52c.057.309.31.59.598.667.362.095.632.033.872-.205.14-.136.215-.255.291-.448.055-.136.059-.16.059-.353l.001-.207-.072-.148a.894.894 0 0 0-.565-.472 1.02 1.02 0 0 0-.474.007Zm4.184 2c-.131.071-.223.25-.195.383.031.143.157.288.353.407.105.063.112.072.117.136.004.038-.01.146-.029.243-.02.094-.036.194-.036.222.002.074.07.195.143.253.064.052.076.054.255.059.164.005.198.001.264-.03.169-.082.212-.234.15-.525-.052-.243-.042-.28.087-.355.137-.08.281-.219.324-.314a.365.365 0 0 0-.175-.48.394.394 0 0 0-.181-.033c-.126 0-.207.03-.355.124l-.085.053-.053-.032c-.219-.13-.259-.145-.391-.143a.396.396 0 0 0-.193.032zm.39-2.195c-.373.036-.475.05-.654.086-.291.06-.68.195-.951.328-.94.46-1.589 1.226-1.787 2.114-.04.176-.045.234-.045.53 0 .294.005.357.043.524.264 1.16 1.332 2.017 2.714 2.173.3.033 1.596.033 1.896 0 1.11-.125 2.064-.727 2.493-1.571.114-.226.169-.372.22-.602.039-.167.044-.23.044-.523 0-.297-.005-.355-.045-.531-.288-1.29-1.539-2.304-3.072-2.497a6.873 6.873 0 0 0-.855-.031zm.645.937a3.283 3.283 0 0 1 1.44.514c.223.148.537.458.671.662.166.251.26.508.303.82.02.143.01.251-.043.482-.08.345-.332.705-.672.957a3.115 3.115 0 0 1-.689.348c-.382.122-.632.144-1.525.138-.582-.006-.686-.01-.853-.042-.57-.107-1.022-.334-1.35-.68-.264-.28-.385-.535-.45-.946-.03-.192.025-.509.137-.776.136-.326.488-.73.836-.963.403-.269.934-.46 1.422-.512.187-.02.586-.02.773-.002zm-5.503-11a1.653 1.653 0 0 0-.683.298C5.617.74 5.173 1.666 4.985 2.819c-.07.436-.119 1.04-.119 1.503 0 .544.064 1.24.155 1.721.02.107.031.202.023.208a8.12 8.12 0 0 1-.187.152 5.324 5.324 0 0 0-.949 1.02 5.49 5.49 0 0 0-.94 2.339 6.625 6.625 0 0 0-.023 1.357c.091.78.325 1.438.727 2.04l.13.195-.037.064c-.269.452-.498 1.105-.605 1.732-.084.496-.095.629-.095 1.294 0 .67.009.803.088 1.266.095.555.288 1.143.503 1.534.071.128.243.393.264.407.007.003-.014.067-.046.141a7.405 7.405 0 0 0-.548 1.873c-.062.417-.071.552-.071.991 0 .56.031.832.148 1.279L3.42 24h1.478l-.05-.091c-.297-.552-.325-1.575-.068-2.597.117-.472.25-.819.498-1.296l.148-.29v-.177c0-.165-.003-.184-.057-.293a.915.915 0 0 0-.194-.25 1.74 1.74 0 0 1-.385-.543c-.424-.92-.506-2.286-.208-3.451.124-.486.329-.918.544-1.154a.787.787 0 0 0 .223-.531c0-.195-.07-.355-.224-.522a3.136 3.136 0 0 1-.817-1.729c-.14-.96.114-2.005.69-2.834.563-.814 1.353-1.336 2.237-1.475.199-.033.57-.028.776.01.226.04.367.028.512-.041.179-.085.268-.19.374-.431.093-.215.165-.333.36-.576.234-.29.46-.489.822-.729.413-.27.884-.467 1.352-.561.17-.035.25-.04.569-.04.319 0 .398.005.569.04a4.07 4.07 0 0 1 1.914.997c.117.109.398.457.488.602.034.057.095.177.132.267.105.241.195.346.374.43.14.068.286.082.503.045.343-.058.607-.053.943.016 1.144.23 2.14 1.173 2.581 2.437.385 1.108.276 2.267-.296 3.153-.097.15-.193.27-.333.419-.301.322-.301.722-.001 1.053.493.539.801 1.866.708 3.036-.062.772-.26 1.463-.533 1.854a2.096 2.096 0 0 1-.224.258.916.916 0 0 0-.194.25c-.054.109-.057.128-.057.293v.178l.148.29c.248.476.38.823.498 1.295.253 1.008.231 2.01-.059 2.581a.845.845 0 0 0-.044.098c0 .006.329.009.732.009h.73l.02-.074.036-.134c.019-.076.057-.3.088-.516.029-.217.029-1.016 0-1.258-.11-.875-.295-1.57-.597-2.226-.032-.074-.053-.138-.046-.141.008-.005.057-.074.108-.152.376-.569.607-1.284.724-2.228.031-.26.031-1.378 0-1.628-.083-.645-.182-1.082-.348-1.525a6.083 6.083 0 0 0-.329-.7l-.038-.064.131-.194c.402-.604.636-1.262.727-2.04a6.625 6.625 0 0 0-.024-1.358 5.512 5.512 0 0 0-.939-2.339 5.325 5.325 0 0 0-.95-1.02 8.097 8.097 0 0 1-.186-.152.692.692 0 0 1 .023-.208c.208-1.087.201-2.443-.017-3.503-.19-.924-.535-1.658-.98-2.082-.354-.338-.716-.482-1.15-.455-.996.059-1.8 1.205-2.116 3.01a6.805 6.805 0 0 0-.097.726c0 .036-.007.066-.015.066a.96.96 0 0 1-.149-.078A4.857 4.857 0 0 0 12 3.03c-.832 0-1.687.243-2.456.698a.958.958 0 0 1-.148.078c-.008 0-.015-.03-.015-.066a6.71 6.71 0 0 0-.097-.725C8.997 1.392 8.337.319 7.46.048a2.096 2.096 0 0 0-.585-.041Zm.293 1.402c.248.197.523.759.682 1.388.03.113.06.244.069.292.007.047.026.152.041.233.067.365.098.76.102 1.24l.002.475-.12.175-.118.178h-.278c-.324 0-.646.041-.954.124l-.238.06c-.033.007-.038-.003-.057-.144a8.438 8.438 0 0 1 .016-2.323c.124-.788.413-1.501.696-1.711.067-.05.079-.049.157.013zm9.825-.012c.17.126.358.46.498.888.28.854.36 2.028.212 3.145-.019.14-.024.151-.057.144l-.238-.06a3.693 3.693 0 0 0-.954-.124h-.278l-.119-.178-.119-.175.002-.474c.004-.669.066-1.19.214-1.772.157-.623.434-1.185.68-1.382.078-.062.09-.063.159-.012z","c":"#000000","t":"Ollama"},"elevenlabs":{"p":"M4.6035 0v24h4.9317V0zm9.8613 0v24h4.9317V0z","c":"#000000","t":"ElevenLabs"},"whatsapp":{"p":"M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z","c":"#25D366","t":"WhatsApp"},"telegram":{"p":"M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z","c":"#26A5E4","t":"Telegram"},"maps":{"p":"M19.527 4.799c1.212 2.608.937 5.678-.405 8.173-1.101 2.047-2.744 3.74-4.098 5.614-.619.858-1.244 1.75-1.669 2.727-.141.325-.263.658-.383.992-.121.333-.224.673-.34 1.008-.109.314-.236.684-.627.687h-.007c-.466-.001-.579-.53-.695-.887-.284-.874-.581-1.713-1.019-2.525-.51-.944-1.145-1.817-1.79-2.671L19.527 4.799zM8.545 7.705l-3.959 4.707c.724 1.54 1.821 2.863 2.871 4.18.247.31.494.622.737.936l4.984-5.925-.029.01c-1.741.601-3.691-.291-4.392-1.987a3.377 3.377 0 0 1-.209-.716c-.063-.437-.077-.761-.004-1.198l.001-.007zM5.492 3.149l-.003.004c-1.947 2.466-2.281 5.88-1.117 8.77l4.785-5.689-.058-.05-3.607-3.035zM14.661.436l-3.838 4.563a.295.295 0 0 1 .027-.01c1.6-.551 3.403.15 4.22 1.626.176.319.323.683.377 1.045.068.446.085.773.012 1.22l-.003.016 3.836-4.561A8.382 8.382 0 0 0 14.67.439l-.009-.003zM9.466 5.868L14.162.285l-.047-.012A8.31 8.31 0 0 0 11.986 0a8.439 8.439 0 0 0-6.169 2.766l-.016.018 3.665 3.084z","c":"#4285F4","t":"Google Maps"},"analytics":{"p":"M22.84 2.9982v17.9987c.0086 1.6473-1.3197 2.9897-2.967 2.9984a2.9808 2.9808 0 01-.3677-.0208c-1.528-.226-2.6477-1.5558-2.6105-3.1V3.1204c-.0369-1.5458 1.0856-2.8762 2.6157-3.1 1.6361-.1915 3.1178.9796 3.3093 2.6158.014.1201.0208.241.0202.3619zM4.1326 18.0548c-1.6417 0-2.9726 1.331-2.9726 2.9726C1.16 22.6691 2.4909 24 4.1326 24s2.9726-1.3309 2.9726-2.9726-1.331-2.9726-2.9726-2.9726zm7.8728-9.0098c-.0171 0-.0342 0-.0513.0003-1.6495.0904-2.9293 1.474-2.891 3.1256v7.9846c0 2.167.9535 3.4825 2.3505 3.763 1.6118.3266 3.1832-.7152 3.5098-2.327.04-.1974.06-.3983.0593-.5998v-8.9585c.003-1.6474-1.33-2.9852-2.9773-2.9882z","c":"#E37400","t":"Google Analytics"},"calendar":{"p":"M18.316 5.684H24v12.632h-5.684V5.684zM5.684 24h12.632v-5.684H5.684V24zM18.316 5.684V0H1.895A1.894 1.894 0 0 0 0 1.895v16.421h5.684V5.684h12.632zm-7.207 6.25v-.065c.272-.144.5-.349.687-.617s.279-.595.279-.982c0-.379-.099-.72-.3-1.025a2.05 2.05 0 0 0-.832-.714 2.703 2.703 0 0 0-1.197-.257c-.6 0-1.094.156-1.481.467-.386.311-.65.671-.793 1.078l1.085.452c.086-.249.224-.461.413-.633.189-.172.445-.257.767-.257.33 0 .602.088.816.264a.86.86 0 0 1 .322.703c0 .33-.12.589-.36.778-.24.19-.535.284-.886.284h-.567v1.085h.633c.407 0 .748.109 1.02.327.272.218.407.499.407.843 0 .336-.129.614-.387.832s-.565.327-.924.327c-.351 0-.651-.103-.897-.311-.248-.208-.422-.502-.521-.881l-1.096.452c.178.616.505 1.082.977 1.401.472.319.984.478 1.538.477a2.84 2.84 0 0 0 1.293-.291c.382-.193.684-.458.902-.794.218-.336.327-.72.327-1.149 0-.429-.115-.797-.344-1.105a2.067 2.067 0 0 0-.881-.689zm2.093-1.931l.602.913L15 10.045v5.744h1.187V8.446h-.827l-2.158 1.557zM22.105 0h-3.289v5.184H24V1.895A1.894 1.894 0 0 0 22.105 0zm-3.289 23.5l4.684-4.684h-4.684V23.5zM0 22.105C0 23.152.848 24 1.895 24h3.289v-5.184H0v3.289z","c":"#4285F4","t":"Google Calendar"},"sheets":{"p":"M11.318 12.545H7.91v-1.909h3.41v1.91zM14.728 0v6h6l-6-6zm1.363 10.636h-3.41v1.91h3.41v-1.91zm0 3.273h-3.41v1.91h3.41v-1.91zM20.727 6.5v15.864c0 .904-.732 1.636-1.636 1.636H4.909a1.636 1.636 0 0 1-1.636-1.636V1.636C3.273.732 4.005 0 4.909 0h9.318v6.5h6.5zm-3.273 2.773H6.545v7.909h10.91v-7.91zm-6.136 4.636H7.91v1.91h3.41v-1.91z","c":"#34A853","t":"Google Sheets"},"supabase":{"p":"M11.9 1.036c-.015-.986-1.26-1.41-1.874-.637L.764 12.05C-.33 13.427.65 15.455 2.409 15.455h9.579l.113 7.51c.014.985 1.259 1.408 1.873.636l9.262-11.653c1.093-1.375.113-3.403-1.645-3.403h-9.642z","c":"#3FCF8E","t":"Supabase"},"firebase":{"p":"M19.455 8.369c-.538-.748-1.778-2.285-3.681-4.569-.826-.991-1.535-1.832-1.884-2.245a146 146 0 0 0-.488-.576l-.207-.245-.113-.133-.022-.032-.01-.005L12.57 0l-.609.488c-1.555 1.246-2.828 2.851-3.681 4.64-.523 1.064-.864 2.105-1.043 3.176-.047.241-.088.489-.121.738-.209-.017-.421-.028-.632-.033-.018-.001-.035-.002-.059-.003a7.46 7.46 0 0 0-2.28.274l-.317.089-.163.286c-.765 1.342-1.198 2.869-1.252 4.416-.07 2.01.477 3.954 1.583 5.625 1.082 1.633 2.61 2.882 4.42 3.611l.236.095.071.025.003-.001a9.59 9.59 0 0 0 2.941.568q.171.006.342.006c1.273 0 2.513-.249 3.69-.742l.008.004.313-.145a9.63 9.63 0 0 0 3.927-3.335c1.01-1.49 1.577-3.234 1.641-5.042.075-2.161-.643-4.304-2.133-6.371m-7.083 6.695c.328 1.244.264 2.44-.191 3.558-1.135-1.12-1.967-2.352-2.475-3.665-.543-1.404-.87-2.74-.974-3.975.48.157.922.366 1.315.622 1.132.737 1.914 1.902 2.325 3.461zm.207 6.022c.482.368.99.712 1.513 1.028-.771.21-1.565.302-2.369.273a8 8 0 0 1-.373-.022c.458-.394.869-.823 1.228-1.279zm1.347-6.431c-.516-1.957-1.527-3.437-3.002-4.398-.647-.421-1.385-.741-2.194-.95.011-.134.026-.268.043-.4.014-.113.03-.216.046-.313.133-.689.332-1.37.589-2.025.099-.25.206-.499.321-.74l.004-.008c.177-.358.376-.719.61-1.105l.092-.152-.003-.001c.544-.851 1.197-1.627 1.942-2.311l.288.341c.672.796 1.304 1.548 1.878 2.237 1.291 1.549 2.966 3.583 3.612 4.48 1.277 1.771 1.893 3.579 1.83 5.375-.049 1.395-.461 2.755-1.195 3.933-.694 1.116-1.661 2.05-2.8 2.708-.636-.318-1.559-.839-2.539-1.599.79-1.575.952-3.28.479-5.072zm-2.575 5.397c-.725.939-1.587 1.55-2.09 1.856-.081-.029-.163-.06-.243-.093l-.065-.026c-1.49-.616-2.747-1.656-3.635-3.01-.907-1.384-1.356-2.993-1.298-4.653.041-1.19.338-2.327.882-3.379.316-.07.638-.114.96-.131l.084-.002c.162-.003.324-.003.478 0 .227.011.454.035.677.07.073 1.513.445 3.145 1.105 4.852.637 1.644 1.694 3.162 3.144 4.515z","c":"#DD2C00","t":"Firebase"},"pixel":{"p":"M6.915 4.03c-1.968 0-3.683 1.28-4.871 3.113C.704 9.208 0 11.883 0 14.449c0 .706.07 1.369.21 1.973a6.624 6.624 0 0 0 .265.86 5.297 5.297 0 0 0 .371.761c.696 1.159 1.818 1.927 3.593 1.927 1.497 0 2.633-.671 3.965-2.444.76-1.012 1.144-1.626 2.663-4.32l.756-1.339.186-.325c.061.1.121.196.183.3l2.152 3.595c.724 1.21 1.665 2.556 2.47 3.314 1.046.987 1.992 1.22 3.06 1.22 1.075 0 1.876-.355 2.455-.843a3.743 3.743 0 0 0 .81-.973c.542-.939.861-2.127.861-3.745 0-2.72-.681-5.357-2.084-7.45-1.282-1.912-2.957-2.93-4.716-2.93-1.047 0-2.088.467-3.053 1.308-.652.57-1.257 1.29-1.82 2.05-.69-.875-1.335-1.547-1.958-2.056-1.182-.966-2.315-1.303-3.454-1.303zm10.16 2.053c1.147 0 2.188.758 2.992 1.999 1.132 1.748 1.647 4.195 1.647 6.4 0 1.548-.368 2.9-1.839 2.9-.58 0-1.027-.23-1.664-1.004-.496-.601-1.343-1.878-2.832-4.358l-.617-1.028a44.908 44.908 0 0 0-1.255-1.98c.07-.109.141-.224.211-.327 1.12-1.667 2.118-2.602 3.358-2.602zm-10.201.553c1.265 0 2.058.791 2.675 1.446.307.327.737.871 1.234 1.579l-1.02 1.566c-.757 1.163-1.882 3.017-2.837 4.338-1.191 1.649-1.81 1.817-2.486 1.817-.524 0-1.038-.237-1.383-.794-.263-.426-.464-1.13-.464-2.046 0-2.221.63-4.535 1.66-6.088.454-.687.964-1.226 1.533-1.533a2.264 2.264 0 0 1 1.088-.285z","c":"#0467DF","t":"Meta"},"instagram":{"p":"M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077","c":"#FF0069","t":"Instagram"},"youtube":{"p":"M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z","c":"#FF0000","t":"YouTube"},"github":{"p":"M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12","c":"#181717","t":"GitHub"},"stripe":{"p":"M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.594-7.305h.003z","c":"#635BFF","t":"Stripe"},"calendly":{"p":"M19.655 14.262c.281 0 .557.023.828.064 0 .005-.005.01-.005.014-.105.267-.234.534-.381.786l-1.219 2.106c-1.112 1.936-3.177 3.127-5.411 3.127h-2.432c-2.23 0-4.294-1.191-5.412-3.127l-1.218-2.106a6.251 6.251 0 0 1 0-6.252l1.218-2.106C6.736 4.832 8.8 3.641 11.035 3.641h2.432c2.23 0 4.294 1.191 5.411 3.127l1.219 2.106c.147.252.271.519.381.786 0 .004.005.009.005.014-.267.041-.543.064-.828.064-1.816 0-2.501-.607-3.291-1.306-.764-.676-1.711-1.517-3.44-1.517h-1.029c-1.251 0-2.387.455-3.2 1.278-.796.805-1.233 1.904-1.233 3.099v1.411c0 1.196.437 2.295 1.233 3.099.813.823 1.949 1.278 3.2 1.278h1.034c1.729 0 2.676-.841 3.439-1.517.791-.703 1.471-1.306 3.287-1.301Zm.005-3.237c.399 0 .794-.036 1.179-.11-.002-.004-.002-.01-.002-.014-.073-.414-.193-.823-.349-1.218.731-.12 1.407-.396 1.986-.819 0-.004-.005-.013-.005-.018-.331-1.085-.832-2.101-1.489-3.03-.649-.915-1.435-1.719-2.331-2.395-1.867-1.398-4.088-2.138-6.428-2.138-1.448 0-2.855.28-4.175.841-1.273.543-2.423 1.315-3.407 2.299S2.878 6.552 2.341 7.83c-.557 1.324-.842 2.726-.842 4.175 0 1.448.281 2.855.842 4.174.542 1.274 1.314 2.423 2.298 3.407s2.129 1.761 3.407 2.299c1.324.556 2.727.841 4.175.841 2.34 0 4.561-.74 6.428-2.137a10.815 10.815 0 0 0 2.331-2.396c.652-.929 1.158-1.949 1.489-3.03 0-.004.005-.014.005-.018-.579-.423-1.255-.699-1.986-.819.161-.395.276-.804.349-1.218.005-.009.005-.014.005-.023.869.166 1.692.506 2.404 1.035.685.505.552 1.075.446 1.416C22.184 20.437 17.619 24 12.221 24c-6.625 0-12-5.375-12-12s5.37-12 12-12c5.398 0 9.963 3.563 11.471 8.464.106.341.239.915-.446 1.421-.717.529-1.535.873-2.404 1.034.128.716.128 1.45 0 2.166-.387-.074-.782-.11-1.182-.11-4.184 0-3.968 2.823-6.736 2.823h-1.029c-1.899 0-3.15-1.357-3.15-3.095v-1.411c0-1.738 1.251-3.094 3.15-3.094h1.034c2.768 0 2.552 2.823 6.731 2.827Z","c":"#006BFF","t":"Calendly"},"searchconsole":{"p":"M8.548 1.156L6.832 2.872v1.682h1.716zm0 3.398v.035H6.832v-.035H3.386L0 7.844v3.577h2.826V8.94c0-.525.429-.954.954-.954h16.476c.525 0 .954.43.954.954v2.48h2.754V7.844l-3.386-3.29H17.3v.035h-1.717v-.035zm7.035 0H17.3V2.872l-1.717-1.716zM8.679 1.188V2.84h6.773V1.188zm11.471 7.07a.834.834 0 00-.132.01l-.543.002c-5.216.014-10.432-.008-15.648.01-.435-.063-.794.436-.716.883v2.264h17.812c-.016-.888.045-1.782-.034-2.666-.104-.342-.427-.502-.739-.502zm-15.422.634a.689.698 0 01.689.698.689.698 0 01-.689.697.689.698 0 01-.688-.697.689.698 0 01.688-.698zm2.134 0a.689.698 0 01.689.698.689.698 0 01-.689.697.689.698 0 01-.688-.697.689.698 0 01.688-.698zM.036 11.645v9.156c0 1.05.858 1.908 1.907 1.908h.883V11.645zm21.174 0v11.064h.882c1.05 0 1.908-.858 1.908-1.908v-9.156zM4.057 13.133v6.85h6.137v-6.85zm13.243.021v3.777l-1.708.977-1.708-.977v-3.758a4.006 4.006 0 000 7.23v2.441h3.457v-2.442a4.006 4.006 0 00-.041-7.248zm-13.243 8.26v1.43h7.925v-1.43z","c":"#458CF5","t":"Google Search Console"},"gmail":{"p":"M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L12 16.64l-6.545-4.91v9.273H1.636A1.636 1.636 0 0 1 0 19.366V5.457c0-2.023 2.309-3.178 3.927-1.964L5.455 4.64 12 9.548l6.545-4.91 1.528-1.145C21.69 2.28 24 3.434 24 5.457z","c":"#EA4335","t":"Gmail"},"form":{"p":"M1.333 2a2 2 0 0 1 2-2h17.334a2 2 0 0 1 2 2v2.857a2 2 0 0 1-2 2H3.333a2 2 0 0 1-2-2zm0 8.571a2 2 0 0 1 2-2h17.334a2 2 0 0 1 2 2v2.858a2 2 0 0 1-2 2H3.333a2 2 0 0 1-2-2zm2 6.572a2 2 0 0 0-2 2V22a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-2.857a2 2 0 0 0-2-2z","c":"#E5122E","t":"Formspree"},"x":{"p":"M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z","c":"#000000","t":"X"}};

const lumHex=h=>{const n=parseInt(h.slice(1),16);return (0.2126*(n>>16&255)+0.7152*(n>>8&255)+0.0722*(n&255))/255};
const BrandLogo=({b,s=40,tile=true})=>{const x=BRANDS[b];if(!x)return null;const c=lumHex(x.c)<.22?"#f4f4ef":x.c;const svg=html`<svg width=${s*.56} height=${s*.56} viewBox="0 0 24 24" fill=${c} aria-label=${x.t}><path d=${x.p}/></svg>`;return tile?html`<span class="blogo" style=${{width:s,height:s,borderRadius:s*.28,["--bc"]:c}} title=${x.t}>${svg}</span>`:svg};
const FAM_BRAND={claude:"claude",gemini:"gemini",deepseek:"deepseek",mistral:"mistral",llama:"llama",qwen:"qwen",kimi:"kimi",grok:"x"};
const FamLogo=({f,s=40})=>FAM_BRAND[f]&&BRANDS[FAM_BRAND[f]]?html`<${BrandLogo} b=${FAM_BRAND[f]} s=${s}/>`:f==="gpt"?html`<span class="blogo txt" style=${{width:s,height:s,borderRadius:s*.28,fontSize:s*.3}} title="OpenAI GPT">GPT</span>`:html`<span class="blogo" style=${{width:s,height:s,borderRadius:s*.28,["--bc"]:"#a78bfa"}}><${Icon} n="sparkles" s=${s*.5} c="#c4b5fd"/></span>`;

/* ================= v4.4 — BECERİLER, ŞABLON PANELİ, SADE YERLEŞİM ================= */
const studioRecipes = [
 {id:"frontend-design",n:"Frontend Design",d:"Telefon ve masaüstü için erişilebilir arayüz tasarla.",example:"Randevu ekranında uygun saatleri göster. Tarih ve saat seçimini telefonda tek elle kullanılabilir hale getir.",p:"İstenen ekranın ana kullanıcı görevini belirle. Mevcut tasarım dilini koruyarak içerik sırasını, tipografiyi ve ana eylemi bu göreve göre düzenle. Dar ve geniş ekranları, klavye odağını, boş listeyi ve işlem hatasını ele al."},
 {id:"superpowers",n:"Superpowers",d:"Otomatik modda işi onaylı adımlara böl; her adım için bir kabul ölçütü belirle.",example:"Randevu akışını küçük adımlara böl. Aynı saatin iki kez seçilmesini önle ve her adımın nasıl sınanacağını belirt.",p:"İşi tek tek doğrulanabilir adımlara böl. Her adımda beklenen davranışı, en küçük değişikliği ve normal akış ile hata durumunu sınayacak bir kabul senaryosunu belirt. Hata varsa gözlemden hareketle nedenini araştır. Çalıştırılmayan testleri bekliyor olarak belirt."},
 {id:"code-review",n:"Code Review",d:"Kod değişikliklerinin veri, hata yönetimi ve mevcut davranış üzerindeki etkisini incele.",example:"Mevcut formun kayıt akışını incele. Çift gönderim ve başarısız kayıt durumlarında hangi davranışın bozulduğunu açıkla.",p:"İstenen değişikliğin etkilediği kodu incele. Veri kaybı, çift işlem, eksik hata yönetimi ve mevcut davranışta bozulma ara. Bulguyu tetikleyen girdiyi ve beklenen sonucu belirt. Düzeltme istendiğinde yalnız doğrulanan soruna yönelik değişikliği yap. Kanıt bulunmayan bir hatayı kesin bulgu olarak sunma."}
].map(recipe=>({...recipe,src:"gitmapp"}));
const SKILLS=[
 ...studioRecipes,
 ...businessSkills,
 {id:"kurumsal-dil",label:"Kurumsal Türkçe",n:"kurumsal-dil",d:"Tüm metinleri resmi, güven veren kurumsal Türkçeyle yazar; argo ve emoji kullanmaz.",src:"gitmapp",p:"Metinler resmi ve kurumsal Türkçe olsun, emoji ve argo kullanma, kısa ve net cümleler kur."},
 {id:"kvkk",label:"KVKK form bileşenleri",n:"kvkk-uyumu",d:"Formlara KVKK aydınlatma onayı, gizlilik bağlantısı ve çerez bildirimi ekler.",src:"gitmapp",p:"Kişisel veri toplayan her forma KVKK aydınlatma metni onay kutusu, alt bilgiye Gizlilik Politikası bağlantısı ve sayfaya sade bir çerez bildirimi ekle."},
 {id:"erisilebilirlik",label:"Erişilebilirlik",n:"erisilebilirlik",d:"Kontrast, klavye ile kullanım, alt metinler ve odak halkaları (WCAG AA).",src:"gitmapp",p:"WCAG AA erişilebilirlik: yeterli renk kontrastı, tüm etkileşimler klavyeyle yapılabilsin, görünür odak halkaları, görsellerde alt metin, form alanlarında label olsun."},
 {id:"seo",label:"SEO temelleri",n:"seo-temeli",d:"Başlık, açıklama, Open Graph, yapılandırılmış veri ve anlamlı başlık hiyerarşisi.",src:"gitmapp",p:"SEO: anlamlı <title> ve meta description, Open Graph etiketleri, tek H1 ve düzgün başlık hiyerarşisi, uygun yerde JSON-LD (LocalBusiness/Product) ekle."},
 {id:"mobil-once",label:"Önce mobil tasarım",n:"mobil-once",d:"Önce telefon tasarlar: alt gezinme çubuğu, büyük dokunma alanları, tek el kullanımı.",src:"gitmapp",p:"Önce mobil tasarla: alt gezinme çubuğu, en az 44px dokunma alanları, tek elle ulaşılabilir ana düğmeler, yatay taşma olmasın."},
 {id:"koyu-tema",label:"Açık ve koyu tema",n:"koyu-tema",d:"Sistem temasını izleyen açık/koyu tema ve geçiş düğmesi.",src:"gitmapp",p:"prefers-color-scheme'i izleyen açık/koyu tema ve kalıcı (localStorage) bir tema geçiş düğmesi ekle."},
 {id:"tr-para",label:"Türkiye’ye uygun biçimler",n:"tr-bicimleri",d:"₺ para birimi, tarih ve telefon biçimleri, Türkiye il listesi.",src:"gitmapp",p:"Para birimini ₺ ve tr-TR biçiminde göster, tarihleri gün ay yıl biçiminde yaz, telefonları 05xx xxx xx xx biçiminde doğrula; il seçimlerinde 81 il listesini kullan."},
 {id:"cok-dil",label:"Türkçe ve İngilizce arayüz",n:"cok-dilli",d:"Türkçe/İngilizce dil seçici ve tüm metinlerin iki dilde hazırlanması.",src:"gitmapp",p:"Sağ üstte TR/EN dil seçici ekle; tüm arayüz metinlerini iki dilde bir sözlükten oku, seçim localStorage'da saklansın."},
 {id:"pano",label:"Yönetici panosu",n:"yonetici-panosu",d:"Uygulamaya istatistik kartları ve grafikli küçük bir yönetici özeti ekler.",src:"gitmapp",p:"Ana ekranda özet istatistik kartları (toplamlar, bugün, bu ay) ve SVG ile çizilmiş basit bir çizgi/çubuk grafik göster."},
 {id:"bos-durum",label:"Boş, yüklenme ve hata durumları",n:"bos-durumlar",d:"Boş listeler, yükleniyor ve hata durumları için özenli ekranlar.",src:"gitmapp",p:"Her liste ve ekran için boş durum (açıklama + eylem düğmesi), yükleniyor iskeleti ve hata mesajı tasarla."},
 {id:"animasyon",label:"Ölçülü animasyonlar",n:"ince-animasyonlar",d:"Sayfa geçişleri, kart üzerine gelme ve düğme dokunuşlarında ölçülü hareketler.",src:"topluluk",p:"Ölçülü mikro animasyonlar ekle: görünür olunca yumuşak beliren bölümler, kartlarda hafif yükselme, düğmelerde basınca küçülme; prefers-reduced-motion'a uy."},
 {id:"whatsapp-siparis",label:"WhatsApp sipariş bağlantısı",n:"whatsapp-siparis",d:"Sepet ve formlardan hazır mesajla WhatsApp'a yönlendirme.",src:"topluluk",p:"Sepet ya da talep formu doldurulunca içeriği düzgün biçimlenmiş bir mesajla wa.me bağlantısına aktaran 'WhatsApp ile gönder' düğmesi ekle."},
 {id:"pwa",label:"Telefona yüklenebilir uygulama",n:"pwa-hazir",d:"Telefona yüklenebilir: manifest, simge ve çevrimdışı açılma.",src:"topluluk",p:"Uygulamayı PWA'ya uygun yap: meta theme-color, apple-mobile-web-app etiketleri, satır içi manifest ve basit çevrimdışı mesajı."},
 {id:"yazdir",label:"Yazdırma ve PDF görünümü",n:"yazdir-pdf",d:"Fatura, teklif ve raporlar için temiz yazdırma (PDF) görünümü.",src:"topluluk",p:"Belge niteliğindeki ekranlar için @media print stilleri ve 'Yazdır / PDF' düğmesi ekle; gezinme ve düğmeler çıktıda gizlensin."},
 {id:"csv",label:"CSV içe ve dışa aktarma",n:"csv-ice-dis-aktar",d:"Listeleri CSV olarak indirme ve CSV'den içe aktarma.",src:"topluluk",p:"Listelere CSV olarak dışa aktar (UTF-8 BOM, noktalı virgül) ve CSV dosyasından içe aktar özelliği ekle."},
 {id:"oyun-hissi",label:"Oyun efektleri",n:"oyun-hissi",d:"Oyunlara titreşim, ekran sarsıntısı, parçacık efektleri ve ses.",src:"topluluk",p:"Oyunda vuruş ve puanlarda küçük ekran sarsıntısı, parçacık efektleri, WebAudio ile kısa ses efektleri ve destekleniyorsa titreşim ekle."},
];
const skillsOn=()=>LS.get("skills",[])||[];
const LEGACY_SKILLS=SKILLS.filter(skill=>!skill.group);
const skillText=(on=skillsOn())=>{return SKILLS.filter(x=>!x.group&&on.includes(x.id)).map(x=>"["+x.n+"] "+x.p).join("\n")};
// v5.61 — sunucudaki test edilmiş beceriler (uygulama planları, tasarım, kalite) kimlikle gönderilir; metni sunucu ekler
const SK_KIND={gelistirme:["Uygulama planları","layers"],tasarim:["Tasarım","palette"],kalite:["Kalite","check"]};
let TITLES_ALL={};
/* ================= v5.70 REHBER: şablon-beceri eşleştirme, anlatıcı tur, anlatıcı modu, Akademi ================= */
// Şablon → uygun sektör becerileri (uygulama planları)
const TPL_SKILL={"oracle-teshis":["plan-on-muhasebe","plan-erp-uretim"],gitsap:["plan-erp-uretim","plan-satin-alma","plan-stok"],forma:["plan-e-ticaret","plan-butik-giyim"],iade:["plan-e-ticaret","plan-butik-giyim"],dukkan:["plan-e-ticaret","plan-market-veresiye"],molaseans:["plan-yoga-pilates","plan-spor-salonu"],pilates:["plan-yoga-pilates"],akisoperasyon:["plan-proje","plan-crm"],mesai:["plan-ik"],firsat:["plan-crm"],mimari:["plan-tadilat","plan-proje"],cicek:["plan-cicekci"],etkinlik:["plan-etkinlik-bilet","plan-dugun-organizasyon"],detaygaraj:["plan-oto-servis"],kavurma:["plan-e-ticaret","plan-sadakat-kart"],patik:["plan-veteriner"],fotostudyo:["plan-fotograf-studyo"],adisyon:["plan-pos-adisyon"],sofra:["plan-paket-servis","plan-restoran-rezervasyon"],restoran:["plan-restoran-rezervasyon","plan-paket-servis"],sira:["plan-kuafor-salon","plan-randevu"],percem:["plan-kuafor-salon","plan-guzellik-merkezi"],takip:["plan-klinik","plan-diyetisyen"],muayene:["plan-klinik","plan-dis-klinigi"],klinik:["plan-klinik"],yoklama:["plan-okul","plan-kurs-merkezi"],derslik:["plan-online-egitim","plan-kurs-merkezi"],kiyas:["plan-emlak-ofisi"],ziyaret:["plan-emlak-ofisi"],emlak:["plan-emlak-ofisi"],rota:["plan-tur-acentesi"],konak:["plan-otel-pms"],bakim:["plan-saha-servis","plan-bakim-onarim"],usta:["plan-saha-servis","plan-tadilat"],kasa:["plan-on-muhasebe","plan-market-veresiye"],fatura:["plan-on-muhasebe"],muhasebe:["plan-on-muhasebe","plan-mali-musavir"],crm:["plan-crm"],stok:["plan-stok"],sigorta:["plan-sigorta-acentesi"],sigortasite:["plan-sigorta-acentesi"]};
const tplsForSkill=id=>TEMPLATE_LIB.filter(t=>(TPL_SKILL[t.id]||[]).includes(id));
// Sektöre göre önerilen bağlantılar (Bağlantılar sayfasındakiler + yaygın dış servisler)
const SECTOR_CONN={
 "yeme-icme":[["WhatsApp","Sipariş ve rezervasyon onayını müşteriye hazır mesajla gönder."],["Google","Google ile giriş ve Haritalar konumu."]],
 saglik:[["Google","Google Takvim ile randevuları eşitle."],["WhatsApp","Randevu hatırlatma mesajı."]],
 guzellik:[["WhatsApp","Randevu hatırlatma."],["OpenAI","Hizmet tanıtım görseli üret."]],
 spor:[["WhatsApp","Ders ve üyelik bitiş hatırlatması."],["Canva","Ders programı afişi."]],
 egitim:[["Google","Google ile giriş, Drive'dan ders dosyası."],["WhatsApp","Veli bilgilendirme."]],
 perakende:[["Ödeme (Stripe)","Kartla ödeme için ödeme sağlayıcısı."],["OpenAI","Ürün tanıtım görseli."]],
 turizm:[["Google","Haritalar ve takvim."],["Ödeme (Stripe)","Kapora tahsilatı."]],
 "insaat-emlak":[["OpenAI","İlan görselleri."],["WhatsApp","İlan paylaşımı ve randevu."]],
 uretim:[["GitHub","Kodun sürüm geçmişiyle saklanır; ekip birlikte çalışır."],["Google","E-tablolardan veri aktarımı."]],
 lojistik:[["Google","Haritalar ve adres."],["WhatsApp","Teslim bilgisi."]],
 otomotiv:[["WhatsApp","Araç hazır bildirimi ve fiyat onayı."],["OpenAI","İlan görselleri."]],
 "finans-hukuk":[["Google","Takvim ile son tarih ve duruşma hatırlatma."],["GitHub","Kayıt ve sürüm geçmişi."]],
 "kamu-stk":[["Google","Form ve takvim."],["GitHub","Açık ve denetlenebilir kod."]],
 tarim:[["WhatsApp","Ekip ve alıcı iletişimi."],["Google","Hava ve harita."]],
 "enerji-teknik":[["Google","Saha ekibi için harita ve takvim."],["WhatsApp","Arıza bildirimi."]],
 "etkinlik-medya":[["Ödeme (Stripe)","Bilet ve kapora tahsilatı."],["Canva","Afiş ve davetiye."]],
 kurumsal:[["GitHub","Kod ve sürüm yönetimi."],["Google","Google ile kurumsal giriş."]],
};
let SKILL_IDX=null,SKILL_NAMES={};const skillIdx=()=>!API_ON?Promise.resolve(null):SKILL_IDX||(SKILL_IDX=api("GET","/api/skills").then(j=>{const m=Object.fromEntries((j.skills||[]).map(s=>[s.id,s]));for(const s of j.skills||[])SKILL_NAMES[s.id]=s.name;return m}).catch(()=>{SKILL_IDX=null;return {}}));
// Sunucu bağlantısı henüz kurulmadıysa boş sonucu saklamadan kısa aralıklarla yeniden dener
function useSkillIdx(){const [m,setM]=useState(null);useEffect(()=>{let a=true,t=0;const go=()=>skillIdx().then(x=>{if(!a)return;if(x)setM(x);else t=setTimeout(go,700)});go();return()=>{a=false;clearTimeout(t)}},[]);return m||{}}
const loadSkill=(id,toast,name)=>{const on=skillsOn();if(!on.includes(id)){LS.set("skills",[...on,id]);dispatchEvent(new Event("gm:skills"))}toast&&toast((name||"Beceri")+" kütüphanene eklendi · Projende Beceri seç ile kullanabilirsin")};
// Şablon kartındaki önerilen beceri satırı
function TplSkillHint({t}){const idx=useSkillIdx();const ids=(TPL_SKILL[t.id]||[]).filter(id=>idx[id]);const [,f]=useState(0);useEffect(()=>{const h=()=>f(x=>x+1);addEventListener("gm:skills",h);return()=>removeEventListener("gm:skills",h)},[]);
 if(!ids.length)return null;const on=skillsOn();
 return html`<div class="tsh"><span><${Icon} n="brain" s=${13}/> Önerilen beceri</span>${ids.map(id=>html`<button type="button" key=${id} class=${"tsh-b"+(on.includes(id)?" on":"")} title="Yükle: Stüdyo'da bu şablonu geliştirirken yapay zekâ bu sektörün kurallarını bilir" onClick=${()=>loadSkill(id,window.__gmToast,idx[id].name)}>${on.includes(id)?"✓ ":"+ "}${idx[id].name.split(/ [·(]/)[0]}</button>`)}</div>`}
// Beceri kartı için "Nasıl kullanılır" yol haritası
function SkillHowTo({s,sector,onTpl,go,toast}){
 const tpls=tplsForSkill(s.id);const p=skillParts(s.body);const mods=(p["MODÜLLER"]||"").split(/,\s*/).map(x=>x.replace(/\.$/,"")).filter(Boolean);
 const prompts=[`Örnek verileri kendi işletmeme göre değiştir; işletmemin adı: …`,mods[1]&&`${mods[1]} ekranına arama, filtre ve CSV dışa aktarma ekle`,mods[2]&&`${mods[2]} için yazdırılabilir (PDF) rapor ekle`,`Telefonda tek elle kullanılacak şekilde düzenle ve koyu tema ekle`].filter(Boolean);
 const conn=SECTOR_CONN[sector]||[];
 return html`<ol class="howto">
  <li><b>Başla</b>${tpls.length?html`<span>Hazır şablonla hızlı başla; beceri otomatik yüklenir:</span><div class="howto-row">${tpls.map(t=>html`<button key=${t.id} class="chip" onClick=${()=>{loadSkill(s.id);onTpl(t)}}>${t.emoji||"✨"} ${t.name}</button>`)}</div>`:html`<span>Bu sektör için şablon yok; <b>Bununla uygulama yap</b> sıfırdan üretir.</span>`}</li>
  <li><b>Modülleri tek tıkla ekle</b><span>Stüdyo'da istem kutusunun üstündeki <b>Beceriler</b> panelinde bu becerinin modülleri görünür: eksik olana bas, istem yazmadan eklensin; <b>Uçtan uca tamamla</b> hepsini sırayla bitirir.</span></li>
  <li><b>Stüdyo'da iste</b><span>Önizlemeye bakarak sohbetten değişiklik iste. Hazır istemler (kopyalanır):</span><div class="howto-row">${prompts.map(x=>html`<button key=${x} class="chip" onClick=${()=>copyText(x,toast,"İstem kopyalandı · Stüdyo'daki kutuya yapıştır")}>${x}</button>`)}</div></li>
  <li><b>Bağla</b><span>${conn.length?conn.map(([n,d])=>n+": "+d).join(" · "):"Gerekirse Bağlantılar'dan GitHub, Google ya da Hostinger'ı bağla."}</span><button class="btn g s" onClick=${()=>go("baglantilar")}>Bağlantılar</button></li>
  <li><b>Kaydet ve sürümle</b><span>Proje hesabına kaydedilir; GitHub bağlıysa her değişiklik bir commit olur, dallarla güvenle denersin.</span></li>
  <li><b>Yayınla</b><span>Stüdyo'nun sağ üstündeki <b>Yayınla</b> ile canlı adres al; alan adı ve Hostinger ile kendi adresinde yayınla.</span><button class="btn g s" onClick=${()=>startTour("yayin")}>Bana göster</button></li>
 </ol>`;
}

/* ---------- Anlatıcı: turlar ---------- */
const NV=v=>'.side .nav[data-v="'+v+'"]';
const TOURS={
 genel:{name:"Gitmapp'i tanı",dur:"2 dk",desc:"Tüm ana ekranları gezip her birinin ne işe yaradığını anlatır.",steps:[
  {v:"ana",sel:".home-box",t:"Her şey bir cümleyle başlar",s:"Bu kutuya ne yapmak istediğini kendi cümlelerinle yaz. Örneğin: kuaförüm için randevu uygulaması. Gitmapp yapay zekâyla uygulamayı senin için kurar."},
  {v:"ana",sel:NV("studio"),t:"Geliştir: Stüdyo",s:"Uygulaman burada şekillenir. Solda sohbet ederek değişiklik istersin, sağda canlı önizlemeyi telefon ya da masaüstü boyutunda görürsün."},
  {v:"uygulamalarim",sel:"main h1",t:"Projeler",s:"Yaptığın her uygulama burada saklanır. Tekrar açıp düzenleyebilir, yayın durumunu görebilirsin."},
  {v:"sablonlar",sel:".tpc",t:"Şablonlar",s:"Sıfırdan başlamak istemiyorsan hazır bir şablon seç. Canlı önizleme ile dene, Stüdyo'da kullan ile kendi markana uyarla. Altındaki önerilen beceri, yapay zekâya o sektörün kurallarını öğretir."},
  {v:"beceriler",sel:".skl-tile",t:"Beceriler",s:"Sektörünü seç. Her beceri o işin yazılımını baştan sona bilir: modüller, ekranlar ve Türkiye'ye özgü kurallar. Yüklediğin beceri her üretimde kullanılır."},
  {v:"figma",sel:".figma-file,main h1",t:"Figma Kütüphanesi",s:"Figma'yı bir kez bağla, Community tasarımını “Open in Figma” ile kopyala, bağlantısını yapıştır: tüm ekranlar 2x PNG gelir ve sektörüne göre ayrılır."},
  {v:"depo",sel:".depo-scan,main h1",t:"Depo",s:"Var olan bir sitenin görsellerini, renklerini ve bölümlerini toplar. Bunları kendi şablonunda ve projelerinde kullanırsın."},
  {v:"baglantilar",sel:".ccard",t:"Bağlantılar",s:"GitHub, Google, Hostinger, Canva gibi hesaplarını buradan bağlarsın. Kodun GitHub'da saklanır, siten kendi alan adında yayına çıkar."},
  {v:"magaza",sel:"main h1,main",t:"Keşfet",s:"Topluluğun yayınladığı uygulamaları incele. Beğendiğini kopyalayıp kendine uyarlayabilirsin."},
  {v:"akademi",sel:".ak-grid",t:"Akademi",s:"Yapay zekâ, bağlantılar, GitHub, alan adı, hosting ve tasarım hakkında kısa dersler ve kopyalanabilir komutlar burada."},
  {v:"guncel",sel:"main h1",t:"Güncellemeler",s:"Gitmapp'e eklenen her yenilik sürüm sürüm burada yazar."},
  {sel:".nr-fab",t:"Rehber hep yanında",s:"Bu düğmeyle turları yeniden başlatabilirsin. Anlatıcı modunu açarsan bastığın her düğmenin ne işe yaradığını söylerim."}]},
 ilk:{name:"İlk uygulamanı yap",dur:"90 sn",desc:"Fikir → beceri → şablon → Stüdyo → önizleme → yayın akışı.",steps:[
  {v:"ana",sel:".home-box",t:"1. Fikrini yaz",s:"Ne yapmak istediğini bir iki cümleyle anlat. Kimin kullanacağını ve en önemli üç işlevi yazarsan sonuç daha iyi olur."},
  {v:"beceriler",sel:".skl-tile",t:"2. Sektör becerisi yükle",s:"İşine uygun sektörü aç ve beceriyi yükle. Yapay zekâ böylece o sektörün iş kurallarını bilerek üretir."},
  {v:"sablonlar",sel:".tpc",t:"3. İstersen şablonla başla",s:"Benzer bir şablon varsa Stüdyo'da kullan de. Şablonla başlamak daha hızlıdır, sonra sohbetle değiştirirsin."},
  {v:"studio",sel:"textarea",t:"4. Sohbetle geliştir",s:"Bu kutuya değişiklik isteğini yaz. Kısa ve tek tek isteklerle ilerle: önce düzen, sonra içerik, sonra renkler."},
  {v:"studio",sel:"txt:Önizleme",t:"5. Önizlemede dene",s:"Önizleme sekmesinde uygulamanı gerçekten kullan. Düğmelere bas, form doldur; bir hata görürsen sohbete yaz."},
  {v:"studio",sel:"txt:Yayınla",t:"6. Yayınla",s:"Beğendiysen Yayınla ile canlı adres al. İstersen alan adı bağlayıp kendi adresinde yayınlarsın."}]},
 yayin:{name:"Yayına al: GitHub, alan adı, hosting",dur:"1 dk",desc:"Kodunu sakla, kendi adresinde yayınla.",steps:[
  {v:"baglantilar",sel:".ccard",t:"Hesaplarını bağla",s:"GitHub bağlarsan projenin kodu bir depoda saklanır ve her değişiklik commit olarak geçmişe yazılır. Hostinger bağlarsan alan adı ve barındırmayı buradan yönetirsin."},
  {v:"akademi",sel:'[data-topic="domain"]',t:"Alan adı nasıl bağlanır",s:"Alan adı satın aldığın yerde DNS ayarlarına A ve CNAME kayıtlarını eklersin. Akademi'deki bu ders adım adım anlatır."},
  {v:"studio",sel:"txt:Yayınla",t:"Yayınla düğmesi",s:"Stüdyo'da sağ üstteki Yayınla, uygulamanı canlı adrese çıkarır. Sonraki her yayın yeni sürümü yayına alır."}]},
 eslestir:{name:"Şablon ve beceri eşleştirme",dur:"45 sn",desc:"Hangi şablonu hangi beceriyle kullanacağını gösterir.",steps:[
  {v:"sablonlar",sel:".tsh",t:"Şablonun önerilen becerisi",s:"Her şablonun altında ona uygun sektör becerisi yazar. Artı işaretine basınca beceri yüklenir; Stüdyo'da bu şablonu geliştirirken yapay zekâ o sektörün kurallarını uygular."},
  {v:"beceriler",sel:".skl-tile",t:"Becerinin uygun şablonları",s:"Bir sektöre girip beceri kartında Nasıl kullanılır dersen, uygun şablonlar, hazır istemler, önerilen bağlantılar ve yayın adımları sırayla çıkar."}]},
};
const PAGE_HELP={figma:"Figma dosyası bağlantısı yapıştırınca tasarımın tüm ekranlarını 2x PNG olarak çeker ve sektörüne göre (Finans, E-ticaret, Sağlık…) kategorilere ayırır; ZIP olarak indirir ya da Stüdyo’da referans olarak kullanırsın. Community listelerinden kapak toplamak için yer imi de hâlâ var.",ana:"Yeni proje başlattığın açılış ekranı. Fikrini yaz, dil modelini seç ya da bir hazır şablonla başla.",studio:"Stüdyo: sohbetle uygulamanı geliştirir, Tasarım Sahnesi ve Önizleme'de düzenler, kaydeder ve yayınlarsın.",kreator:"Kreatör Stüdyosu: sosyal medya metin ve görsellerini üretir, yüklediğin videoları düzenler ve gönderilerini planlarsın.",uygulamalarim:"Projelerin: kaydettiğin tüm uygulamalar, yerel taslaklar ve GitHub içe aktarımları.",sablonlar:"Şablonlar: hazır uygulama ve site başlangıçları. Önizle, tek tıkla Stüdyo'da kullan.",temalar:"Temalar: renk, tipografi ve yüzey takımları; açık/koyu karşılaştır ve projene uygula.","ui-kitler":"UI Kitler: birbiriyle uyumlu hazır arayüz parçaları ve ekran akışları.",elementler:"Elementler: düğme, kart, tablo ve form gibi tekil bileşenleri kopyala veya doğrudan projene ekle.",efektler:"Efektler: hareket, geçiş ve mikro etkileşim örneklerini dene ve tasarımına uygula.",magaza:"Keşfet: topluluğun yayınladığı uygulamalar, 10 açık kaynak mimari vitrini ve canlı örnekler.",depo:"Depo: bir sitenin görsellerini, temasını ve bölümlerini indirip ayrıştırır.",beceriler:"Beceri Kütüphanesi: sektörüne göre test edilmiş uygulama becerileri ve kurulum planları.",araclar:"Araçlar ve beceriler: tasarım, bağlantı, MCP ve üretim araçlarını tek çatı altında arayıp açtığın merkez.",baglantilar:"Bağlantılar ve MCP Merkezi: GitHub, Google, Hostinger ve Canva hesaplarını ve özel MCP sunucularını tek tıkla bağla, test et ve Stüdyo akışında kullan.","dot-fabrika":"Kişisel Ajanlar: ihtiyaç sihirbazı, 3B sese tepkili sahne, A2UI kart destesi, hazır paketler ve OpenAI görsel kimliğiyle kendi kişisel ajanını kur.",ajanlar:"Ajan Merkezi: sitelerin ve iş süreçlerin için özel yapay zekâ ajanları oluştur, sına ve zamanla.",core:"Core Agent · Siteler: yayındaki sitelerini tarar, güvenlik ve değişiklik onaylarını yönetir.",raporlar:"Raporlar ve çıktılar: ajan çalıştırmalarını, bulguları ve onay kayıtlarını PDF/JSON olarak dışa aktar.",muhendis:"Geliştirici atölyesi: Oracle ve SAP kod dosyalarını incele, hata günlüğüyle karşılaştır ve düzelt.",akademi:"Akademi: yapay zekâ, MCP, bağlantılar, GitHub, alan adı, hosting ve tasarım dersleri.",guncel:"Güncellemeler: sürüm notları ve yeni özellikler.",eylem:"Eylem merkezi: bekleyen onaylar, görevler ve Git8 bildirimleri.",otomasyon:"Git8, proje yayınlarını ve seçtiğin Bulut Kayıt değişikliklerini Eylem merkezinde bildirir.",modeller:"Dil modelleri: erişilebilir OpenAI modellerini gör; Otomatik, Hızlı veya Ayrıntılı seçeneğini kullan.",hesabim:"Hesabım: profil, kredi, kullanım geçmişi ve kendi API anahtarların."};
// Anlatıcı modu sözlüğü: düğme yazısı → anlamı
const HELP_TXT={"yayınla":"Uygulamanı canlı bir internet adresine çıkarır. Sonraki yayınlar yeni sürümü yayına alır.","önizleme":"Uygulamanı gerçek kullanıcı gibi denediğin canlı görünüm.","tasarım":"Sayfadaki öğeleri seçip doğrudan düzenlediğin görsel mod.","kod":"Uygulamanın HTML kodu. Bilmen gerekmez; meraklıysan buradan bakarsın.","değişiklikler":"Son istekte nelerin değiştiğini satır satır gösterir.","kaydet":"Projeni hesabına kaydeder; başka cihazdan da açabilirsin.","dallar":"Aynı projenin farklı denemelerini ayrı tutar; beğenmezsen ana sürüm bozulmaz.","commit":"Bu andaki sürümü bir notla geçmişe kaydeder (GitHub dilinde commit).","bağla":"Hesabını Gitmapp'e bağlar; şifren Gitmapp'e gelmez, izin verilen işlemler yapılır.","yükle":"Beceriyi açar; Stüdyo'daki üretimlerde yapay zekâ bu bilgiyi kullanır.","kaldır":"Beceriyi kapatır.","bununla uygulama yap":"Bu beceriyi yükleyip Stüdyo'da örnek verili bir uygulama üretimini başlatır.","stüdyo’da kullan":"Şablonu bir proje olarak Stüdyo'da açar; sonra sohbetle kendine uyarlarsın.","stüdyo'da kullan":"Şablonu bir proje olarak Stüdyo'da açar; sonra sohbetle kendine uyarlarsın.","canlı önizleme":"Şablonu açmadan önce gerçek haliyle dener.","telefon":"Telefon ekranı boyutunda gösterir.","masaüstü":"Bilgisayar ekranı boyutunda gösterir.","detaylar":"Şablonun içerdiği özellikleri ve kimler için uygun olduğunu gösterir.","sıraya ekle":"Yapay zekâ çalışırken yeni isteğini sıraya koyar; bitince o da yapılır.","model seç":"Hangi yapay zekâ modeliyle üretileceğini seçer. Hızlı ucuzdur, güçlü daha özenlidir.","tara ve ayrıştır":"Siteyi tarar, görselleri indirip logo, banner, ürün gibi gruplara ayırır.","tümünü indir (zip)":"Depodaki her şeyi tek dosya olarak indirir.","şablon oluştur":"Depodaki logo, görsel ve renklerle hazır bir başlangıç sayfası üretir.","nasıl kullanılır":"Bu becerinin adım adım kullanım yolunu açar.","ayrıntı":"Becerinin ekranlarını, iş kurallarını ve veri modelini gösterir.","kredi yükle":"Yapay zekâ üretimleri için kredi satın alırsın.","giriş yap":"Hesabına girersin; projelerin kaydedilir.","durdur":"Süren işi durdurur."};
const TOUR_NAMES=Object.fromEntries(Object.entries(TOURS).map(([k,v])=>[k,v.name]));
const startTour=(id,i=0)=>dispatchEvent(new CustomEvent("gm:tour",{detail:{id,i}}));
function nrFind(sel){if(!sel)return null;for(const one of sel.split(",")){if(one.startsWith("txt:")){const w=one.slice(4).toLocaleLowerCase("tr");const el=[...document.querySelectorAll("button,a,[role=tab]")].find(b=>b.offsetParent&&b.textContent.trim().toLocaleLowerCase("tr").startsWith(w));if(el)return el;continue}
 const el=[...document.querySelectorAll(one.trim())].find(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0});if(el)return el}return null}
function nrSpeak(text,on,done){VOX.stop();if(!on||window.__gmLiveVoiceActive){done?.(false);return}VOX.say(text).then(error=>done?.(!error)).catch(()=>done?.(false))}
const DESIGN_TIPS=["Bir ekranda tek bir ana eylem olsun; en önemli düğme en belirgin olandır.","Metin ile zemin arasında yeterli kontrast bırak (WCAG AA: 4.5:1).","Boşluklar 8'in katı olsun (8, 16, 24, 32); düzen kendiliğinden toparlanır.","En fazla iki yazı tipi ve tek vurgu rengi kullan.","Önce telefonu tasarla; dokunma alanları en az 44 piksel.","Boş listeler için açıklama ve bir eylem düğmesi koy: kullanıcı ne yapacağını bilsin.","Formda hata mesajını alanın hemen altında ve açık dille göster.","Yükleniyor durumunda iskelet göster; ekran boş kalmasın.","İstemi küçük adımlarla ver: önce düzen, sonra içerik, sonra renk ve hareket.","Hareket ölçülü olsun ve 'hareketi azalt' tercihine uysun."];

function GuideLink({topic,label="Sayfa kılavuzu",iconOnly=false}){
 return html`<a class=${iconOnly?"ib studio-guide":"btn g s"} aria-label=${iconOnly?label:undefined} title=${iconOnly?label:undefined} href=${"kilavuz/"+(topic?"#"+topic:"")} target="_blank" rel="noopener" onClick=${()=>track("help_click",{category:topic||"akademi",query:"Kullanım kılavuzu"})}>${iconOnly?html`<${Icon} n="bookOpen" s=${18}/>`:label}</a>`;
}
function Narrator({go,view}){
 // Rehber her oturumda kullanıcının isteğiyle açılır; eski anlatıcı tercihi açılışta konuşma başlatmaz.
 const [tour,setTour]=useState(null),[i,setI]=useState(0),[auto,setAuto]=useState(true),[voice,setVoice]=useState(()=>LS.get("nrVoice",true)!==false),[menu,setMenu]=useState(false),[explain,setExplain]=useState(false),[pos,setPos]=useState(null),[tip,setTip]=useState(null);
 const [fabPos,setFabPos]=useState(()=>{const p=LS.get("nrFabPos",null);return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)?p:null});
 const [fabDrag,setFabDrag]=useState(false);const fabRef=useRef(null),fabMoved=useRef(false),fabCleanup=useRef(null);
 useEffect(()=>()=>{fabCleanup.current?.()},[]);
 useEffect(()=>{
  const stopVoice=()=>{VOX.stop()};
  const onClaim=e=>{if(e?.detail?.source&&e.detail.source!=="narrator")stopVoice()};
  addEventListener("gm:voice-stop-all",stopVoice);
  addEventListener("gm:audio-claim",onClaim);
  return()=>{removeEventListener("gm:voice-stop-all",stopVoice);removeEventListener("gm:audio-claim",onClaim)};
 },[]);
 useEffect(()=>{if(!fabPos)return;const r=()=>{const el=fabRef.current;const c=window.GitmappGestures?.clampRect(fabPos.x,fabPos.y,el?.offsetWidth||48,el?.offsetHeight||48,innerWidth,innerHeight,8);if(c&&(c.x!==fabPos.x||c.y!==fabPos.y))setFabPos(c)};addEventListener("resize",r);return()=>removeEventListener("resize",r)},[fabPos]);
 const startFabDrag=e=>{if(e.button!==0||e.isPrimary===false)return;const el=fabRef.current;if(!el)return;const rect=el.getBoundingClientRect();const sx=e.clientX,sy=e.clientY,ox=sx-rect.left,oy=sy-rect.top,pid=e.pointerId;fabMoved.current=false;let latest={x:rect.left,y:rect.top},raf=0;
  const mv=ev=>{if(ev.pointerId!==pid)return;if(!fabMoved.current&&Math.hypot(ev.clientX-sx,ev.clientY-sy)<6)return;if(!fabMoved.current){fabMoved.current=true;setFabDrag(true);setMenu(false);window.GitmappGestures?.setGlobalDrag?.(true);try{e.currentTarget.setPointerCapture?.(pid)}catch{}}const c=window.GitmappGestures?window.GitmappGestures.clampRect(ev.clientX-ox,ev.clientY-oy,rect.width,rect.height,innerWidth,innerHeight,8):{x:Math.max(8,Math.min(innerWidth-rect.width-8,ev.clientX-ox)),y:Math.max(8,Math.min(innerHeight-rect.height-8,ev.clientY-oy))};latest=c;if(!raf)raf=requestAnimationFrame(()=>{raf=0;setFabPos(latest)})};
  const up=()=>{if(raf){cancelAnimationFrame(raf);raf=0}removeEventListener("pointermove",mv);removeEventListener("pointerup",up);removeEventListener("pointercancel",up);fabCleanup.current=null;if(fabMoved.current){window.GitmappGestures?.setGlobalDrag?.(false);setFabDrag(false);setFabPos(latest);LS.set("nrFabPos",latest)}};
  fabCleanup.current=()=>{if(raf){cancelAnimationFrame(raf);raf=0}removeEventListener("pointermove",mv);removeEventListener("pointerup",up);removeEventListener("pointercancel",up);window.GitmappGestures?.setGlobalDrag?.(false)};
  addEventListener("pointermove",mv);addEventListener("pointerup",up);addEventListener("pointercancel",up)};
 const viewRef=useRef(view);viewRef.current=view;const elRef=useRef(null);const timer=useRef(0);const runId=useRef(0);
 const steps=tour?TOURS[tour].steps:[];const st=steps[i];
 const close=(why)=>{if(tour)track("tour",{category:tour,query:why||"exit",meta:{i}});VOX.stop();clearTimeout(timer.current);setTour(null);setPos(null);elRef.current=null;ghostHide()};
 useEffect(()=>{const h=()=>setMenu(m=>!m);addEventListener("gm:rehber",h);return()=>removeEventListener("gm:rehber",h)},[]);
 useEffect(()=>{const h=e=>{const d=e.detail||{};if(!TOURS[d.id])return;setMenu(false);setTour(d.id);setI(d.i||0);setAuto(true);track("tour",{category:d.id,query:"start"})};addEventListener("gm:tour",h);return()=>removeEventListener("gm:tour",h)},[]);
 useEffect(()=>{const h=e=>{if(e.key==="Escape"&&tour)close("exit")};addEventListener("keydown",h);return()=>removeEventListener("keydown",h)},[tour,i]);
 // Adımı çalıştır: gerekirse menüden sayfaya git (imleç menüye basar), öğeyi bul, işaretle, anlat
 useEffect(()=>{if(!tour||!st)return;const my=++runId.current;clearTimeout(timer.current);setPos(null);
  (async()=>{
   if(st.v&&st.v!==viewRef.current){const nav=nrFind(NV(st.v));if(nav){ghostPoint(nav);await wait(650);const g=document.getElementById("ghost");g&&g.classList.add("click");await wait(160);g&&g.classList.remove("click")}go(st.v);await wait(450)}
   let el=null;for(let k=0;k<25&&my===runId.current;k++){el=nrFind(st.sel);if(el)break;await wait(120)}
   if(my!==runId.current)return;elRef.current=el;
   if(el){el.scrollIntoView({block:"center",behavior:GS.reduceMotion?"auto":"smooth"});await wait(260);ghostPoint(el)}else ghostHide();
   place();track("tour",{category:tour,query:"step",meta:{i}});
   const words=(st.t+". "+st.s);const minMs=Math.max(4200,words.length*62);const t0=Date.now();
   nrSpeak(words,voice,()=>{if(my!==runId.current||!auto)return;timer.current=setTimeout(next,Math.max(900,minMs-(Date.now()-t0)))});
   if(!voice&&auto)timer.current=setTimeout(next,minMs);
  })();
  return()=>{clearTimeout(timer.current)};
 },[tour,i]);
 useEffect(()=>{if(!tour)return;if(!auto){clearTimeout(timer.current);VOX.stop()}},[auto]);
 const place=()=>{const el=elRef.current;if(!el||!el.isConnected){setPos({c:true});return}const r=el.getBoundingClientRect();setPos({x:r.left,y:r.top,w:r.width,h:r.height})};
 useEffect(()=>{if(!tour)return;let raf=0;const h=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(place)};addEventListener("resize",h);addEventListener("scroll",h,true);return()=>{removeEventListener("resize",h);removeEventListener("scroll",h,true)}},[tour]);
 const next=()=>{if(i+1>=steps.length){close("done");return}setI(x=>x+1)};
 const prev=()=>setI(x=>Math.max(0,x-1));
 // Anlatıcı modu: basılan öğenin ne işe yaradığını söyle (işlemi engellemez)
 useEffect(()=>{if(!explain)return;const h=e=>{const el=e.target.closest&&e.target.closest("button,a,[role=tab],select,label,.nav");if(!el||el.closest(".nr-ui"))return;
  const v=el.dataset&&el.dataset.v;const raw=(el.getAttribute("aria-label")||el.textContent||el.title||"").replace(/\s+/g," ").trim();const key=raw.toLocaleLowerCase("tr").replace(/^[✓+•\s]+/,"").replace(/\s*(yeni|\d+)$/i,"").trim();
  let msg=v&&PAGE_HELP[v]?PAGE_HELP[v]:HELP_TXT[key]||Object.entries(HELP_TXT).find(([k])=>key.startsWith(k))?.[1]||(el.title&&el.title!==raw?el.title:"");
  if(!msg)msg=raw?`“${raw.slice(0,40)}”: bu düğme ${raw.length<30?"bu işlemi başlatır":"ilgili işlemi yapar"}. Ne olduğunu ekranda izle; bir şey ters giderse rehber menüsünden sorun bildirebilirsin.`:"";
  if(!msg)return;const r=el.getBoundingClientRect();setTip({x:r.left,y:r.top,w:r.width,h:r.height,t:raw.slice(0,40)||"Bilgi",s:msg,k:Date.now()});nrSpeak(msg,voice);track("help_click",{query:(v?"menü:"+v:raw).slice(0,80),category:viewRef.current})};
  document.addEventListener("click",h,true);return()=>document.removeEventListener("click",h,true)},[explain,voice]);
 useEffect(()=>{if(!tip)return;const t=setTimeout(()=>setTip(null),5200);return()=>clearTimeout(t)},[tip]);
 const report=()=>{setMenu(false);dispatchEvent(new Event("gm:feedback-open"))};
 const bubble=(p,title,text,extra)=>{const mob=innerWidth<640;let style;if(mob||!p||p.c){style={left:"50%",bottom:mob?84:28,transform:"translateX(-50%)"}}else{const below=p.y+p.h+14,w=360;const top=below+190<innerHeight?below:Math.max(12,p.y-14-190);style={left:Math.max(12,Math.min(innerWidth-w-12,p.x+p.w/2-w/2)),top}}
  return html`<div class="nr-ui nr-bub" style=${style} role="dialog" aria-live="polite" aria-label=${title}><b>${title}</b><p>${text}</p>${extra}</div>`};
 const tipNow=view==="studio"?DESIGN_TIPS[Math.floor(Date.now()/86400000)%DESIGN_TIPS.length]:null;
 return html`<div>
  ${tour&&st&&html`<div class="nr-ui">${pos&&!pos.c&&html`<div class="nr-spot" style=${{left:pos.x-6,top:pos.y-6,width:pos.w+12,height:pos.h+12}}></div>`}
   ${bubble(pos,st.t,st.s,html`<div class="nr-ctl"><span class="nr-dots">${steps.map((_,k)=>html`<i key=${k} class=${k<i?"d":k===i?"a":""}></i>`)}</span><span style=${{flex:1}}></span>
    <button class="ib sm" aria-label="Önceki" disabled=${i===0} onClick=${()=>{setAuto(false);prev()}}><${Icon} n="chevLeft" s=${15}/></button>
    <button class="ib sm" aria-label=${auto?"Otomatiği duraklat":"Otomatik oynat"} onClick=${()=>setAuto(!auto)}><${Icon} n=${auto?"stop":"play"} s=${14}/></button>
    <button class="ib sm" aria-label=${voice?"Sesi kapat":"Sesi aç"} onClick=${()=>{const n=!voice;setVoice(n);LS.set("nrVoice",n);if(!n)VOX.stop()}}><${Icon} n=${voice?"volume":"volumeX"} s=${15}/></button>
    <button class="btn s" onClick=${()=>{setAuto(false);next()}}>${i+1>=steps.length?"Bitir":"Sonraki"}</button>
    <button class="ib sm" aria-label="Turu kapat" onClick=${()=>close("exit")}><${Icon} n="x" s=${15}/></button></div><small class="nr-n">${TOURS[tour].name} · ${i+1}/${steps.length}</small>`)}</div>`}
  ${tip&&!tour&&html`<div class="nr-ui" key=${tip.k}>${bubble(tip,tip.t,tip.s,html`<small class="nr-n">Anlatıcı modu açık · menüden kapatabilirsin</small>`)}</div>`}
  <div ref=${fabRef} class=${"nr-ui nr-fabw"+(fabPos?" gm-free-drag":"")+(fabDrag?" dragging":"")} style=${fabPos?{left:fabPos.x+"px",top:fabPos.y+"px"}:undefined}>
   ${menu&&html`<div class="nr-menu" role="menu"><b>Rehber</b><${GuideLink} topic=${view}/>${Object.entries(TOURS).map(([k,v])=>html`<button key=${k} role="menuitem" onClick=${()=>startTour(k)}><${Icon} n="play" s=${13}/><span>${v.name}<small>${v.desc} · ${v.dur}</small></span></button>`)}
    ${PAGE_HELP[view]&&html`<button role="menuitem" onClick=${()=>{setMenu(false);const el=nrFind("main h1,main h2,main");setTip({...(el?(()=>{const r=el.getBoundingClientRect();return {x:r.left,y:r.top,w:Math.min(r.width,400),h:Math.min(r.height,60)}})():{c:true}),t:TITLES_ALL[view]||"Bu sayfa",s:PAGE_HELP[view],k:Date.now()});nrSpeak(PAGE_HELP[view],voice)}}><${Icon} n="info" s=${13}/><span>Bu sayfayı anlat</span></button>`}
    <label class="nr-sw"><input type="checkbox" checked=${explain} onChange=${e=>setExplain(e.target.checked)}/><span>Anlatıcı modu<small>Bastığın her düğmenin ne işe yaradığını söyler</small></span></label>
    <label class="nr-sw"><input type="checkbox" checked=${voice} onChange=${e=>{setVoice(e.target.checked);LS.set("nrVoice",e.target.checked)}}/><span>Sesli anlatım<small>Tarayıcının Türkçe sesiyle okur</small></span></label>
    ${tipNow&&html`<p class="nr-tipd"><b>Tasarım aklı:</b> ${tipNow}</p>`}
    <button role="menuitem" onClick=${()=>{setMenu(false);go("akademi")}}><${Icon} n="bookOpen" s=${13}/><span>Akademi'yi aç</span></button>
    <button role="menuitem" onClick=${report}><${Icon} n="alert" s=${13}/><span>Sorun bildir<small>Geliştiriciye iletilir</small></span></button></div>`}
   <button class=${"nr-fab"+(explain?" on":"")} aria-expanded=${menu} aria-label="Rehber" title="Rehber: turlar, anlatıcı modu, Akademi · Sürükleyerek taşı" onPointerDown=${startFabDrag} onClick=${()=>{if(fabMoved.current){fabMoved.current=false;return}setMenu(!menu)}}><${Icon} n="compass" s=${20}/>${explain&&html`<em>Anlatıcı</em>`}</button></div>
 </div>`;
}

/* ---------- Akademi: geliştirici ve kullanıcı bilgi deposu ---------- */
const AK_GROUPS=[["basla","Başlarken","rocket"],["ai","Yapay zekâ","sparkles"],["baglanti","Bağlantılar","plug"],["github","GitHub","github"],["yayin","Alan adı ve hosting","globe"],["tasarim","Tasarım akılları","palette"],["komut","Komutlar ve kısayollar","terminal"]];
const AK=[
 {id:"ilk-proje",g:"basla",t:"İlk uygulamanı 5 adımda yap",sum:"Fikir → beceri → şablon → Stüdyo → yayın.",steps:["Açılış ekranında ne istediğini kimin kullanacağıyla birlikte yaz.","Beceriler'den sektörünü seçip beceriyi yükle.","Benzer bir şablon varsa Stüdyo'da kullan; yoksa üretimi başlat.","Önizlemede dene; değişiklikleri sohbetten tek tek iste.","Yayınla ile canlı adres al."],tour:"ilk"},
 {id:"sablon-beceri",g:"basla",t:"Şablon mu, beceri mi?",sum:"Şablon görünüşü ve başlangıç ekranlarını verir; beceri yapay zekâya o sektörün iş kurallarını öğretir. En iyi sonuç ikisi birlikte.",steps:["Şablon kartındaki 'Önerilen beceri'yi yükle.","Şablonu Stüdyo'da aç.","Sohbette istediğin modülü iste; beceri kurallara uygun üretir."],tour:"eslestir"},
 {id:"istem",g:"ai",t:"İyi istem (prompt) nasıl yazılır",sum:"Yapay zekâ ne kadar net bilgi alırsa o kadar isabetli üretir.",steps:["Kim kullanacak? (ör. kuaför ve müşterileri)","En önemli 3 işlev neler?","Hangi veriler tutulacak? (müşteri, randevu, ücret)","Görünüş: sade, kurumsal, renkli; açık/koyu.","Değişiklikleri tek tek iste; her seferinde önizlemede kontrol et."],cmds:["Kuaför salonum için randevu uygulaması yap. Müşteri online randevu alsın, ben günlük takvimi göreyim, personel primini hesaplasın. Sade ve mobil uyumlu olsun.","Randevu listesine tarih filtresi ve arama ekle.","Renkleri marka rengim #e11d48 ile uyumlu yap; koyu tema ekle."]},
 {id:"model",g:"ai",t:"Model ve mod seçimi",sum:"Hızlı mod küçük değişikliklerde ucuz ve çabuktur; güçlü modeller büyük ve karmaşık uygulamalarda daha özenlidir.",steps:["Taslak ve küçük düzeltmeler: Hızlı.","Yeni modül, karmaşık kural: Dengeli ya da Güçlü.","Kod hatası kalırsa 'Hataları otomatik düzelt' açık kalsın."]},
 {id:"beceri",g:"ai",t:"Beceriler nasıl çalışır",sum:"Yüklediğin beceri her üretimde yapay zekâya uzmanlık olarak eklenir; sonuçlar otomatik ölçülür, 👍/👎 oyunla beceri iyileşir.",steps:["Beceriler sayfasında sektörünü aç.","Yükle ya da Bununla uygulama yap.","Üretimden sonra çıkan 'işe yaradı mı?' sorusunu oyla."]},
 {id:"connector",g:"baglanti",t:"Bağlantı (connector) nedir?",sum:"Gitmapp'in senin adına başka bir hizmette iş yapabilmesi için verdiğin izindir. Şifren Gitmapp'e gelmez; izni istediğin an geri alırsın.",steps:["Bağlantılar sayfasında hizmeti seç ve Bağla'ya bas.","Açılan hizmet sayfasında izin ver.","Geri dönünce durum 'Bağlı' olur; artık o işlemler Stüdyo'dan yapılabilir."],view:"baglantilar"},
 {id:"conn-list",g:"baglanti",t:"Hangi bağlantı ne işe yarar",sum:"GitHub: kod ve sürüm geçmişi · Google: giriş ve takvim · Hostinger: alan adı ve barındırma · OpenAI: yapay zekâ metin ve görsel · Canva: tasarım düzenleme.",steps:["Sadece ihtiyacın olanı bağla.","Anahtar isteyen hizmetlerde anahtarı yalnızca ilgili kutuya yaz; sohbete yapıştırma."],view:"baglantilar"},
 {id:"repo",g:"github",t:"Depo (repo), commit, dal",sum:"Depo projenin kod klasörüdür. Commit bir andaki sürümün notlu kaydıdır. Dal (branch) aynı projenin ayrı bir deneme kopyasıdır.",steps:["Stüdyo'da Dallar menüsünden yeni dal aç.","Değişiklik yap, kısa bir notla commit et.","Beğenince ana dala aktar; beğenmezsen dalı bırak, ana sürüm bozulmaz."],cmds:["git clone https://github.com/kullanici/depo.git","git checkout -b yeni-ozellik","git add -A && git commit -m \"Randevu filtresi eklendi\"","git push -u origin yeni-ozellik"]},
 {id:"pr",g:"github",t:"Pull request (PR) nedir",sum:"Bir dalda yaptığın değişikliği ana dala almadan önce incelemeye açtığın istektir. Ekip yorum yapar, testler çalışır, sonra birleştirilir.",steps:["Dalı GitHub'a gönder.","GitHub'da 'Compare & pull request'.","Açıklama yaz, incelemeyi bekle, birleştir."]},
 {id:"pages",g:"github",t:"GitHub Pages ile ücretsiz yayın",sum:"Tek dosyalık (index.html) uygulamalar GitHub Pages'te ücretsiz yayınlanır.",steps:["Depoda Settings › Pages.","Kaynak: main dalı / kök klasör.","Birkaç dakika sonra kullanici.github.io/depo adresinde yayında."]},
 {id:"domain",g:"yayin",t:"Alan adı bağlama (DNS)",sum:"Alan adını satın aldığın yerde DNS kayıtlarıyla sitenin sunucusunu gösterirsin.",steps:["Barındırma sağlayıcısından IP adresini ya da hedef adresi al.","DNS'te kök alan (@) için A kaydı: IP adresi.","www için CNAME: ana alan adı ya da sağlayıcının verdiği adres.","Yayılması birkaç dakika ile 24 saat sürebilir; sonra SSL (https) açılır."],cmds:["@    A      185.0.0.10","www  CNAME  ornek.com.","nslookup ornek.com","dig +short www.ornek.com"]},
 {id:"hosting",g:"yayin",t:"Barındırma (hosting) seçimi",sum:"Statik site (HTML/CSS/JS) için Pages, Netlify ya da Hostinger web hosting yeter. Sunucu kodu (Node.js, veritabanı) gerekiyorsa Node destekli hosting ya da VPS gerekir.",steps:["Gitmapp uygulamaları çoğunlukla statiktir: Yayınla yeterli.","Kendi alan adı + e-posta istiyorsan Hostinger.","Veritabanı ve arka uç için Node.js hosting ya da VPS."]},
 {id:"ssl",g:"yayin",t:"SSL ve https",sum:"Tarayıcıda kilit simgesi demek. Kullanıcı verisini şifreler; Google sıralamasını da etkiler.",steps:["Hosting panelinde ücretsiz SSL'i (Let's Encrypt) aç.","http'den https'e yönlendirmeyi aç.","Sayfadaki tüm görsel ve dosya adresleri https ile başlamalı."]},
 {id:"tasarim-ilke",g:"tasarim",t:"10 tasarım aklı",sum:"Her ekranda uygulanacak kısa kurallar.",steps:DESIGN_TIPS},
 {id:"yerlesim",g:"tasarim",t:"Yerleşim ve şablon düzeni",sum:"Panel uygulamaları: solda menü, üstte başlık, ortada tablo/kartlar. Siteler: üst menü, kapak (hero), özellikler, yorumlar, iletişim, alt bilgi.",steps:["Önemli bilgi sol üstten başlar, göz Z/F şeklinde tarar.","Kartlar aynı yükseklik ve hizada olsun.","Mobilde tek sütun, büyük düğmeler; menü altta ya da çekmece."]},
 {id:"erisim",g:"tasarim",t:"Erişilebilirlik",sum:"Herkesin kullanabilmesi: klavye, ekran okuyucu, renk körlüğü.",steps:["Tüm form alanlarına etiket.","Görsellere alt metin.","Klavyeyle her düğmeye ulaşılabilmeli; odak halkası görünür olmalı."],cmds:["Tüm düğme ve formları WCAG AA erişilebilirlik kurallarına uygun hale getir."]},
 {id:"kisayol",g:"komut",t:"Kısayollar",sum:"Daha hızlı çalış.",steps:["⌘K / Ctrl+K: Ara ve hızlı git.","⌘J / Ctrl+J: Asistan.","Esc: Açık paneli kapat.","Enter: Gönder; Shift+Enter: yeni satır."]},
 {id:"istem-kalip",g:"komut",t:"Hazır istem kalıpları",sum:"Kopyala, Stüdyo'ya yapıştır, köşeli yerleri değiştir.",steps:["Her biri tek bir değişiklik ister; sırayla uygula."],cmds:["[Modül] ekranına arama, filtre ve CSV dışa aktarma ekle.","Formlara doğrulama ekle: zorunlu alanlar, telefon 05xx, e-posta biçimi.","Tüm metinleri kurumsal ve sade Türkçeyle yeniden yaz.","Ana sayfaya özet kartları ve haftalık çubuk grafik ekle.","Verileri tarayıcıda kalıcı sakla ve yedek indir/yükle düğmesi ekle.","Uygulamayı telefona yüklenebilir (PWA) yap."]},
];
function Akademi({go,toast}){
 const [q,setQ]=useState(""),[g,setG]=useState(""),[open,setOpen]=useState(()=>{const m=location.hash.match(/[?&]konu=([\w-]+)/);return m?m[1]:""});
 const qq=q.trim().toLocaleLowerCase("tr");
 const list=AK.filter(x=>(!g||x.g===g)&&(!qq||(x.t+" "+x.sum+" "+(x.steps||[]).join(" ")+" "+(x.cmds||[]).join(" ")).toLocaleLowerCase("tr").includes(qq)));
 return html`<section class="ak">
  <${VisualPageHero}
   eyebrow="Gitmapp Akademi · Rehberli Turlar"
   title="Adım Adım Öğren ve Uygula"
   description="Yapay zekâ, bağlantılar, GitHub, alan adı, hosting ve tasarım hakkında kısa dersler, kopyalanabilir hazır komutlar ve ekran üzerinde yol gösteren turlar."
   scene="studio-create"
   actions=${html`<${GuideLink} label="Kullanım kılavuzu"/>`}
   steps=${[
    {title:"İnteraktif turla başla",desc:"Hiç bilmiyorsan alttaki turlardan birini seç; imleç seni adım adım gezdirir."},
    {title:"Konunu ara veya filtrele",desc:"Alan adı, SSL, GitHub ya da istem yazımı gibi kısa rehber kartlarını aç."},
    {title:"Komutu kopyalayıp dene",desc:"Ders içindeki hazır komutları tek dokunuşla kopyalayıp Stüdyo’da uygula."}
   ]}
  />
  <div class="ak-tours">${Object.entries(TOURS).map(([k,v])=>html`<button key=${k} class="box ak-tour" onClick=${()=>startTour(k)}><span class="ak-play"><${Icon} n="play" s=${16}/></span><span><b>${v.name}</b><small>${v.desc}</small></span><em>${v.dur}</em></button>`)}</div>
  <div class="ak-bar"><label class="skm-q"><${Icon} n="search" s=${16}/><input aria-label="Akademi'de ara" placeholder="Ara: alan adı, commit, istem, SSL…" value=${q} onInput=${e=>setQ(e.target.value)}/></label>
   <div class="depo-filter"><button class=${"chip"+(!g?" on":"")} onClick=${()=>setG("")}>Tümü</button>${AK_GROUPS.map(([k,l])=>html`<button key=${k} class=${"chip"+(g===k?" on":"")} onClick=${()=>setG(k)}>${l}</button>`)}</div></div>
  <div class="ak-grid">${list.map(x=>{const grp=AK_GROUPS.find(y=>y[0]===x.g);const o=open===x.id||!!qq;return html`<article class="box ak-card" key=${x.id} data-topic=${x.id}>
   <div class="ak-h"><${Tile} n=${grp[2]} s=${34}/><div><small>${grp[1]}</small><h3>${x.t}</h3></div></div><p>${x.sum}</p>
   ${o&&html`<div>${x.steps&&html`<ol class="ak-steps">${x.steps.map(s=>html`<li key=${s}>${s}</li>`)}</ol>`}${x.cmds&&html`<div class="ak-cmds">${x.cmds.map(c=>html`<button key=${c} class="ak-cmd" title="Kopyala" onClick=${()=>copyText(c,toast,"Kopyalandı")}><code>${c}</code><${Icon} n="copy" s=${13}/></button>`)}</div>`}</div>`}
   <div class="skl-act">${!qq&&html`<button class="btn g s" aria-expanded=${o} onClick=${()=>setOpen(o?"":x.id)}>${o?"Kapat":"Oku"}</button>`}${x.tour&&html`<button class="btn s" onClick=${()=>startTour(x.tour)}><${Icon} n="play" s=${13}/> Bana göster</button>`}${x.view&&html`<button class="btn g s" onClick=${()=>go(x.view)}>Git</button>`}</div></article>`})}</div>
  ${!list.length&&html`<div class="box">Sonuç yok. Asistan'a (⌘J) sorabilirsin.</div>`}
 </section>`;
}

/* ---------- Yönetim › Kullanım ve UX ---------- */
function AdminUx(){
 const [days,setDays]=useState(7);const r=useRemoteData("/api/admin/ux?days="+days);const d=r.data;
 const bar=(n,max)=>html`<span class="ux-bar"><i style=${{width:Math.max(2,Math.round(n/Math.max(1,max)*100))+"%"}}></i></span>`;
 const T=new Proxy(TITLES_ALL,{get:(o,k)=>k==="ana"?"Açılış":o[k]});const lbl=x=>String(x).startsWith("menü:")?"Menü › "+(T[x.slice(5)]||x.slice(5)):x;const sec=ms=>ms==null?"–":ms<60000?Math.round(ms/1000)+" sn":(ms/60000).toFixed(1).replace(".",",")+" dk";
 return html`<section class="ux"><h1>Kullanım ve UX</h1><p class="sub">Sayfa geçişleri, kalma süreleri, tur ve anlatıcı kullanımı, kullanıcı tarayıcısındaki hatalar ve geri bildirimler. Öneriler bu verilerden otomatik çıkarılır.</p>
  <div class="depo-filter">${[1,7,30].map(n=>html`<button key=${n} class=${"chip"+(days===n?" on":"")} onClick=${()=>setDays(n)}>Son ${n} gün</button>`)}<button class="btn g s" onClick=${r.refresh}><${Icon} n="refresh" s=${13}/> Yenile</button></div>
  ${!d?html`<${LoadState} request=${r}/>`:html`<div class="ux-wrap">
   <div class="adm-stats">${[["Oturum",d.totals.sessions],["Sayfa görüntüleme",d.totals.views],["Tur başlatma",d.totals.tours],["Hata",d.totals.errors],["Geri bildirim",d.totals.feedback]].map(([l,n])=>html`<div class="box" key=${l}><small>${l}</small><b>${n}</b></div>`)}</div>
   <div class="box"><b>Öneriler</b>${d.insights.length?html`<ul class="ux-ins">${d.insights.map((x,k)=>html`<li key=${k} class=${x.level}><span>${x.level==="yuksek"?"Öncelikli":x.level==="orta"?"Önemli":"Bilgi"}</span>${x.text}</li>`)}</ul>`:html`<p class="sub">Henüz öneri çıkaracak kadar veri yok.</p>`}</div>
   <div class="depo-two"><div class="box"><b>Sayfalar</b><table class="ux-t"><thead><tr><th>Sayfa</th><th>Ziyaret</th><th>Ort. kalma</th><th>5 sn altı çıkış</th></tr></thead><tbody>${d.pages.map(p=>html`<tr key=${p.view}><td>${T[p.view]||p.view}</td><td>${bar(p.visits,d.pages[0]?.visits)} ${p.visits}</td><td>${sec(p.avgMs)}</td><td>${p.quickPct==null?"–":"%"+p.quickPct}</td></tr>`)}</tbody></table></div>
    <div class="box"><b>En sık geçişler</b><table class="ux-t"><tbody>${d.flows.map(f=>html`<tr key=${f.from+f.to}><td>${T[f.from]||f.from} → ${T[f.to]||f.to}</td><td>${bar(f.n,d.flows[0]?.n)} ${f.n}</td></tr>`)}</tbody></table></div></div>
   <div class="depo-two"><div class="box"><b>Turlar</b><table class="ux-t"><thead><tr><th>Tur</th><th>Başlatma</th><th>Bitirme</th><th>En çok bırakılan adım</th></tr></thead><tbody>${d.tours.map(t=>html`<tr key=${t.id}><td>${TOUR_NAMES[t.id]||t.id}</td><td>${t.start}</td><td>${t.done} (${t.start?Math.round(t.done/t.start*100):0}%)</td><td>${t.dropStep==null?"–":(t.dropStep+1)+". adım"}</td></tr>`)}</tbody></table></div>
    <div class="box"><b>En çok açıklama istenen öğeler</b><p class="sub">Anlatıcı modunda en çok basılanlar: etiketi belirsiz olabilir.</p><table class="ux-t"><tbody>${d.help.map(h=>html`<tr key=${h.label}><td>${lbl(h.label)}</td><td>${bar(h.n,d.help[0]?.n)} ${h.n}</td></tr>`)}</tbody></table></div></div>
   <div class="depo-two"><div class="box"><b>Tarayıcı hataları</b><table class="ux-t"><tbody>${d.errors.map(e=>html`<tr key=${e.msg}><td><code>${e.msg}</code><small> · ${T[e.view]||e.view||"?"} · son ${e.last}</small></td><td>${e.n}</td></tr>`)}</tbody></table>${!d.errors.length&&html`<p class="sub">Hata yok.</p>`}</div>
    <div class="box"><b>Geri bildirimler</b>${d.feedback.map(f=>html`<p key=${f.created+f.text} class="ux-fb"><small>${f.created} · ${T[f.view]||f.view||""}</small>${f.text}</p>`)}${!d.feedback.length&&html`<p class="sub">Geri bildirim yok.</p>`}</div></div>
  </div>`}</section>`;
}

/* ================= BECERİ KÜTÜPHANESİ: sektöre göre test edilmiş uygulama planları ================= */
const SKL_SEC=[["MODÜLLER","Neler var"],["EKRANLAR","Ekranlar"],["KURALLAR","İş kuralları"],["NOT","Not"],["VERİ","Veri modeli"],["ENTEGRASYON İPUCU","Entegrasyon"]];
const skillParts=b=>{const o={};let k=null;for(const line of String(b||"").split("\n")){const m=line.match(/^([A-ZÇĞİÖŞÜ ]{2,30}):\s*(.*)$/);if(m&&SKL_SEC.some(s=>s[0]===m[1])){k=m[1];o[k]=m[2]}else if(k)o[k]+=" "+line.trim()}return o};
// v6.0 — Topluluk becerileri: GitHub / ZIP / SKILL.md / metinden içe aktarılan, kaynağı ve lisansı belli beceriler
function SkillImport({toast,onDone}){
 const [src,setSrc]=useState("repo"),[repo,setRepo]=useState(""),[text,setText]=useState(""),[srcUrl,setSrcUrl]=useState(""),[files,setFiles]=useState([]),[zip,setZip]=useState(null),[busy,setBusy]=useState(""),[scan,setScan]=useState(null),[sel,setSel]=useState([]),[lic,setLic]=useState(""),[res,setRes]=useState(null);
 const run=async(k,fn)=>{if(busy)return;setBusy(k);try{await fn()}catch(e){toast(e.message)}finally{setBusy("")}};
 const ready=src==="repo"?repo.trim().length>2:src==="text"?text.trim().length>40:src==="files"?files.length>0:!!zip;
 const pickFiles=async e=>{const fs=[...(e.target.files||[])].slice(0,60);e.target.value="";const out=[];for(const f of fs){if(f.size>200000)continue;out.push({p:f.webkitRelativePath||f.name,t:await f.text()})}setFiles(out)};
 const doScan=()=>run("scan",async()=>{let source;if(src==="repo")source={kind:"repo",url:repo.trim()};else if(src==="text")source={kind:"text",text,source:srcUrl.trim()};else if(src==="files")source={kind:"files",files,source:srcUrl.trim()};else{if(zip.size>1800000)throw new Error("ZIP en fazla 1,8 MB olabilir");source={kind:"zip",name:zip.name,b64:await readB64(zip)}}
  const j=await api("POST","/api/admin/skills/import/scan",{source});setScan(j);setSel(j.candidates.slice(0,12).map(c=>c.key));setLic(j.license||"");setRes(null)});
 const doImport=()=>run("imp",async()=>{const items=scan.candidates.filter(c=>sel.includes(c.key));const j=await api("POST","/api/admin/skills/import",{items,license:lic,licenseUrl:scan.licenseUrl,source:scan.source});setRes(j);toast(j.added.length+" beceri eklendi"+(j.skipped.length?" · "+j.skipped.length+" uygun değildi":""));if(j.added.length)onDone()});
 return html`<details class="box el-adm sk-imp"><summary><${Icon} n="download" s=${15}/> Beceri içe aktar <small>yönetici</small></summary>
  <p class="sub">Bir GitHub deposundaki, ZIP'teki ya da tek tek SKILL.md dosyalarındaki becerileri bul. Seçtiklerini yapay zekâ Gitmapp'in üretimde kullanacağı Türkçe kurallara uyarlar; Gitmapp'te çalışmayan araç adımları (Figma eklentisi, terminal…) çıkarılır.</p>
  <div class="depo-tabs" role="tablist">${[["repo","GitHub deposu"],["zip","ZIP"],["files","SKILL.md dosyaları"],["text","Metin yapıştır"]].map(([k,l])=>html`<button key=${k} role="tab" aria-selected=${src===k} class=${"chip"+(src===k?" on":"")} onClick=${()=>setSrc(k)}>${l}</button>`)}</div>
  ${src==="repo"&&html`<input class="in s" aria-label="Beceri deposu" placeholder="ör. tabler/tabler ya da github.com/kullanici/skills" value=${repo} onInput=${e=>setRepo(e.target.value)}/>`}
  ${src==="zip"&&html`<label class="cl-drop"><input type="file" accept=".zip" aria-label="Beceri ZIP" onChange=${e=>{const f=e.target.files&&e.target.files[0];e.target.value="";if(f)setZip(f)}}/><${Icon} n="download" s=${16}/> ${zip?zip.name:"Becerileri içeren ZIP'i seç (en fazla 1,8 MB)"}</label>`}
  ${src==="files"&&html`<label class="cl-drop"><input type="file" multiple accept=".md,text/markdown" aria-label="SKILL.md dosyaları" onChange=${pickFiles}/><${Icon} n="paperclip" s=${16}/> ${files.length?files.length+" dosya seçildi":"SKILL.md dosyalarını seç"}</label>`}
  ${src==="text"&&html`<textarea class="in s" rows="6" aria-label="Beceri metni" placeholder="Becerinin talimat metnini yapıştır (SKILL.md içeriği)" value=${text} onInput=${e=>setText(e.target.value)}></textarea>`}
  ${(src==="text"||src==="files")&&html`<input class="in s" type="url" aria-label="Kaynak bağlantısı" placeholder="Kaynak bağlantısı (becerinin alındığı sayfa)" value=${srcUrl} onInput=${e=>setSrcUrl(e.target.value)}/>`}
  <div class="cl-go"><button class="btn s" disabled=${!ready||!!busy} onClick=${doScan}>${busy==="scan"?"Aranıyor…":"Becerileri bul"}</button></div>
  ${scan&&html`<div class="el-found"><p><b>${scan.candidates.length} beceri bulundu</b> · ${scan.label} · ${sel.length} seçili (bir seferde en fazla 12)</p>
   <ol class="el-cands">${scan.candidates.map(c=>html`<li key=${c.key}><label><input type="checkbox" checked=${sel.includes(c.key)} onChange=${()=>setSel(v=>v.includes(c.key)?v.filter(x=>x!==c.key):v.length<12?[...v,c.key]:v)}/> <span><b>${c.name}</b> — ${c.description.slice(0,140)}</span></label></li>`)}</ol>
   <div class="el-save"><input class="in s" aria-label="Beceri lisansı" placeholder="Lisans (ör. MIT) — zorunlu" value=${lic} onInput=${e=>setLic(e.target.value)}/><button class="btn s" disabled=${!sel.length||!lic.trim()||!!busy} onClick=${doImport}>${busy==="imp"?"Uyarlanıyor… (beceri başına ~20 sn)":sel.length+" beceriyi uyarla ve ekle"}</button></div>
   ${!scan.license&&html`<p class="sub">Bu kaynağın lisansı bulunamadı. Lisansını bilmediğin beceriyi yayınlama.</p>`}
   ${res&&html`<div class="sk-res" role="status">${res.added.map(a=>html`<div key=${a.id}>✓ ${a.name}</div>`)}${res.skipped.map((a,i)=>html`<div key=${"s"+i} class="sub">— ${a.name}: ${a.why}</div>`)}</div>`}</div>`}
 </details>`;
}
function CommunitySkills({admin,toast,on,tog,go}){
 const [list,setList]=useState(null),[open,setOpen]=useState("");
 const load=()=>api("GET","/api/skills/community").then(j=>setList(j.skills)).catch(()=>setList([]));
 useEffect(()=>{load()},[]);
 const del=s=>{if(!confirm("“"+s.name+"” topluluk becerisi silinsin mi?"))return;api("DELETE","/api/admin/skills/community/"+s.id).then(()=>{toast("Beceri silindi");load()}).catch(e=>toast(e.message))};
 const host=u=>{try{return new URL(u).hostname.replace(/^www\./,"")+new URL(u).pathname.split("/").slice(0,3).join("/")}catch(e){return ""}};
 if(!list)return null;
 if(!list.length&&!admin)return null;
 return html`<div class="sk-comm"><div class="sk-ch"><h2>Topluluk becerileri</h2><span class="sub">${list.length} beceri · açık kaynak becerilerden Gitmapp için uyarlandı</span></div>
  ${admin&&html`<${SkillImport} toast=${toast} onDone=${load}/>`}
  ${!list.length?html`<p class="sub">Henüz topluluk becerisi yok. “Beceri içe aktar” ile bir depo dene: ör. <code>tabler/tabler</code>.</p>`:html`<div class="sk-cgrid">${list.map(s=>html`<article key=${s.id} class="box sk-cc"><div class="sk-cct"><b>${s.name}</b>${on.includes(s.id)&&html`<em class="cl-st etkin">Yüklü</em>`}</div><span>${s.who}</span>
   <small>${s.source?html`<a href=${s.source} target="_blank" rel="noopener">${host(s.source)}</a>`:"Yüklenen dosya"} · ${s.license||"lisans belirtilmedi"}</small>
   ${open===s.id&&html`<pre class="sk-body">${s.body}</pre>`}
   <div class="sk-acts"><button class="btn s" onClick=${()=>tog(s)}>${on.includes(s.id)?"Beceriyi kaldır":"Beceriyi yükle"}</button><button class="btn g s" aria-expanded=${open===s.id} onClick=${()=>setOpen(open===s.id?"":s.id)}>${open===s.id?"Gizle":"Kurallar"}</button>${admin&&html`<button class="btn g s" aria-label=${s.name+" becerisini sil"} onClick=${()=>del(s)}><${Icon} n="trash" s=${13}/></button>`}</div></article>`)}</div>`}
 </div>`;
}
function EcosystemSkillsView({go,on,tog}){
 const [group,setGroup]=useState("");
 const [q,setQ]=useState("");
 const ecoList=typeof ecosystemSkills!=="undefined"?ecosystemSkills:businessSkills.filter(s=>["ClaudeCode","GitHub","Gemini"].includes(s.group));
 const qq=q.trim().toLocaleLowerCase("tr");
 const counts={"":ecoList.length,ClaudeCode:ecoList.filter(s=>s.group==="ClaudeCode").length,GitHub:ecoList.filter(s=>s.group==="GitHub").length,Gemini:ecoList.filter(s=>s.group==="Gemini").length};
 const items=ecoList.filter(s=>(!group||s.group===group)&&(!qq||(s.n+" "+s.d+" "+(s.check||"")+" "+s.group).toLocaleLowerCase("tr").includes(qq)));
 const brandLabel=s=>s.group==="ClaudeCode"?"Kod ve kalite":s.group==="Gemini"?"Görsel ve içerik":s.group;
 return html`<div class="eco-hub">
  <div class="eco-banner">
   <div class="eco-banner-copy"><h2>Kod, GitHub ve Görsel Üretim Becerileri</h2><p>Mühendislik disiplini, dal/PR kabul kapıları ve OpenAI üretim akışlarını projene doğrudan ekle.</p></div>
   <div class="eco-filters" role="group" aria-label="Ekosistem sağlayıcısı">
    ${[["","Tümü",null],["ClaudeCode","Kod ve kalite","openai"],["GitHub","GitHub","github"],["Gemini","Görsel ve içerik","openai"]].map(([id,lbl,brand])=>html`<button type="button" key=${id||"all"} class="eco-pill" aria-pressed=${group===id} onClick=${()=>setGroup(id)}>${brand&&html`<${BrandLogo} b=${brand} s=${22} tile=${true}/>`}<span>${lbl}</span><em>${counts[id]}</em></button>`)}
   </div>
  </div>
  <div class="gallery-search skl-hero"><small>${items.length} ekosistem becerisi</small>
   <label class="skm-q skl-q"><${Icon} n="search" s=${16}/><input type="search" aria-label="Ekosistem becerisi ara" placeholder="Planla, PR, CI/CD, şema, WCAG…" value=${q} onInput=${e=>setQ(e.target.value)}/></label></div>
  ${items.length?html`<div class="eco-grid">${items.map(s=>html`<article class="eco-card" key=${s.id}>
   <div class="eco-card-head"><${BrandLogo} b=${s.brand} s=${38} tile=${true}/><div><span class="eco-card-badge">${brandLabel(s)}</span><h3>${s.n}</h3></div></div>
   <p>${s.d}</p>
   ${s.check&&html`<p class="eco-check"><strong>Doğrulama ölçütü</strong>${s.check}</p>`}
   <div class="eco-card-actions">
    <button type="button" class="btn s" onClick=${()=>go("studio",{skillId:s.id,skillRequest:s.example||s.n+" kurallarıyla örnek uygulama hazırla."})}>Stüdyo’da uygula</button>
    <button type="button" class="btn g s" onClick=${()=>tog(s)}>${on.includes(s.id)?"Yüklü · Kaldır":"Beceriyi yükle"}</button>
   </div>
  </article>`)}</div>`:html`<div class="box skl-empty" role="status">Aramayla eşleşen ekosistem becerisi bulunamadı. <button type="button" class="btn g s" onClick=${()=>{setGroup("");setQ("")}}>Tümünü göster</button></div>`}
 </div>`;
}
const SKL_VIEWS=[["planlar","Sektör planları","layers"],["ekosistem","Kod · GitHub · Görsel","sparkles"],["erp","Logo · Mikro modülleri","package"],["bul","Beceri bul","search"]];
function SkillLibrary({go,toast,apiOn,onTpl,healthError,retry,onSectorPlans,admin}){
 const [view,setView]=useState(()=>{const m=location.hash.match(/[?&]gorunum=(\w+)/);return m&&SKL_VIEWS.some(v=>v[0]===m[1])?m[1]:"planlar"});
 const pickView=v=>{setView(v);history.replaceState(null,"","#beceriler"+(v!=="planlar"?"?gorunum="+v:""))};
 const [how,setHow]=useState(""),[data,setData]=useState(null),[err,setErr]=useState(""),[on,setOn]=useState(skillsOn),[q,setQ]=useState(""),[open,setOpen]=useState(""),[sec,setSec]=useState(()=>{const m=location.hash.match(/[?&]sektor=([\w-]+)/);return m?m[1]:""});
 useEffect(()=>{const sync=()=>{const m=location.hash.match(/[?&]gorunum=(\w+)/);if(m&&SKL_VIEWS.some(v=>v[0]===m[1]))setView(m[1]);else if(location.hash.startsWith("#beceriler")&&!m)setView("planlar")};addEventListener("hashchange",sync);return()=>removeEventListener("hashchange",sync)},[]);
 useEffect(()=>{if(!apiOn)return;setErr("");api("GET","/api/skills").then(setData).catch(e=>setErr(e.message))},[apiOn]);
 useEffect(()=>{const h=()=>setOn(skillsOn());addEventListener("gm:skills",h);return()=>removeEventListener("gm:skills",h)},[]);
 const pick=id=>{setSec(id);setOpen("");history.replaceState(null,"","#beceriler"+(id?"?sektor="+id:""));window.scrollTo(0,0)};
 const save=n=>{setOn(n);LS.set("skills",n);dispatchEvent(new Event("gm:skills"))};
 const tog=s=>{const has=on.includes(s.id);save(has?on.filter(x=>x!==s.id):[...on,s.id]);toast(has?"Beceri kaldırıldı":"Beceri yüklendi · yeni üretimlerde kullanılacak")};
 const start=s=>go("studio",{skillId:s.id,skillRequest:s.test||s.name+" uygulaması yap; örnek verilerle dolu olsun."});
 const heading=html`<${CollectionNav} page="beceriler" go=${go}/><${CollectionHero} title="Beceriler" copy="Sektörünü seç. Uygun iş kurallarını, ekranları ve veri modelini projene ekle." image="skills" caption="Sektörel beceri kütüphanesi"/>
 <div class="skl-views" role="tablist" aria-label="Beceri görünümü">${SKL_VIEWS.map(([id,l,ic])=>html`<button type="button" role="tab" key=${id} id=${"sklv-"+id} aria-selected=${view===id} onClick=${()=>pickView(id)}><${Icon} n=${ic} s=${16}/>${l}${id==="erp"&&html`<em>${GitmappErp.skills.length}</em>`}${id==="ekosistem"&&html`<em>${typeof ecosystemSkills!=="undefined"?ecosystemSkills.length:18}</em>`}</button>`)}</div>
 ${view==="planlar"&&html`<div class="box skl-more sector-plan-link"><${Icon} n="layers" s=${20}/><div><b>Sektör kurulum planları</b><span>24 sektörde 240 uygulama akışı ve aşama aşama kurulum desteği.</span></div><${GuideLink} topic="planlar" label="Kurulum planı kılavuzu"/><button class="btn s" onClick=${onSectorPlans}>Kurulum planlarını keşfet</button></div>`}`;
 if(view==="ekosistem")return html`<section class="explore gallery-page skl">${heading}<div role="tabpanel" aria-labelledby="sklv-ekosistem"><${EcosystemSkillsView} go=${go} on=${on} tog=${tog}/></div></section>`;
 if(view==="erp")return html`<section class="explore gallery-page skl">${heading}<div role="tabpanel" aria-labelledby="sklv-erp"><${ErpModulesView} go=${go} toast=${toast}/></div></section>`;
 if(view==="bul")return html`<section class="explore gallery-page skl">${heading}<div role="tabpanel" aria-labelledby="sklv-bul"><${SkillFinderView} go=${go} toast=${toast} serverSkills=${data?data.skills:[]}/></div></section>`;
 if(err||healthError||!data)return html`<section class="explore gallery-page">${heading}<p role="status">${err||(healthError?"Beceriler yüklenemedi.":"Beceriler yükleniyor…")}</p>${(err||healthError)&&html`<button type="button" class="btn g" onClick=${()=>{if(healthError)retry();else {setErr("");api("GET","/api/skills").then(setData).catch(e=>setErr(e.message))}}}>Tekrar dene</button>`}</section>`;
 const plans=data.skills.filter(s=>s.kind==="gelistirme");const sectors=data.sectors||[];
 const qq=q.trim().toLocaleLowerCase("tr");
 const match=s=>!qq||(s.name+" "+s.who+" "+(s.body||"")).toLocaleLowerCase("tr").includes(qq);
 const cur=sectors.find(s=>s.id===sec);
 const list=qq?plans.filter(match):cur?plans.filter(s=>s.sector===cur.id):[];
 const selected=plans.find(s=>s.id===open);
 const sample=s=>tplsForSkill(s.id)[0]||catalogTemplate(sectorExample[s.sector]||"crm");
 const card=s=>html`<${GalleryTile} key=${s.id} title=${s.name} cls="skl-card" meta=${s.who} tag=${on.includes(s.id)?"Yüklü":""}
  art=${html`<${SkillCover} skill=${s}/>`} preview=${html`<${TplThumb} t=${sample(s)}/>`} description=${skillParts(s.body)["MODÜLLER"]||s.who} action=${()=>{setHow("");setOpen(s.id)}}/>`;
 return html`<section class="explore gallery-page skl">${heading}
  <div class="gallery-search skl-hero"><small>${sectors.length} sektör, ${plans.length} uygulama planı</small>
   <label class="skm-q skl-q"><${Icon} n="search" s=${16}/><input aria-label="Beceri ara" placeholder="Sektör ya da iş ara: eczane, aidat, hakediş, kuaför…" value=${q} onInput=${e=>setQ(e.target.value)}/></label></div>
  ${qq?html`<div><p class="sub">${list.length} beceri bulundu</p><div class="skl-grid">${list.map(card)}</div>${!list.length&&html`<div class="box skl-empty">Bu aramayla beceri yok. Aradığın sektörü <b>Yeni</b> ekranında anlatman yeterli; yapay zekâ genel becerilerle yine de üretir.</div>`}</div>`:
  cur?html`<div><div class="skl-top"><button class="btn g s" onClick=${()=>pick("")}><${Icon} n="arrowLeft" s=${15}/> Tüm sektörler</button><${Tile} n=${cur.icon} s=${40}/><div><h2>${cur.name}</h2><p class="sub">${cur.desc}</p></div></div><div class="skl-grid">${list.map(card)}</div></div>`:
  html`<div><div class="spectrum-gallery-grid skl-secs">${sectors.map(s=>{const n=plans.filter(p=>p.sector===s.id).length;const t=catalogTemplate(sectorExample[s.id]||"crm");return html`<${GalleryTile} key=${s.id} cls="skl-tile" title=${s.name} meta=${n+" beceri"} description=${s.desc} art=${html`<${TplThumb} t=${t}/>`} preview=${html`<${TplThumb} t=${t}/>`} action=${()=>pick(s.id)}/>`})}</div>
   <div class="box skl-more"><${Icon} n="brain" s=${20}/><div><b>Tasarım, kalite ve iş süreci becerileri</b><span>Kurumsal panel, kamu portalı, temiz mimari, KVKK, erişilebilirlik ve kod, GitHub ve görsel becerileri.</span></div><button type="button" class="btn g s" onClick=${()=>pickView("ekosistem")}>Kod · GitHub · Görsel</button><button type="button" class="btn g s" onClick=${()=>dispatchEvent(new CustomEvent("gm:beceri",{detail:"manage"}))}>Tümünü yönet</button></div>
   <${CommunitySkills} admin=${admin} toast=${toast} on=${on} tog=${tog} go=${go}/></div>`}
 ${selected&&html`<${UiDialog} label=${selected.name} width="660px" close=${()=>setOpen("")}><div class="skill-detail"><div class="eng-head"><h2>${selected.name}</h2><button class="ib" aria-label="Kapat" onClick=${()=>setOpen("")}><${Icon} n="x"/></button></div><p>${selected.who}</p>
 <div class="skl-m"><span>v${selected.version}</span><span>${selected.uses} kullanım</span>${selected.score!=null&&html`<span>Test ${selected.score}/100</span>`}${selected.success!=null&&html`<span>Başarı %${selected.success}</span>`}</div>
 <div class="adapter-actions"><button class="btn" onClick=${()=>start(selected)}>Bununla uygulama yap</button><button class="btn g" onClick=${()=>tog(selected)}>${on.includes(selected.id)?"Beceriyi kaldır":"Beceriyi yükle"}</button></div>
 <dl class="skl-body">${Object.entries(skillParts(selected.body)).map(([k,v])=>html`<div key=${k}><dt>${SKL_SEC.find(pair=>pair[0]===k)?.[1]||k}</dt><dd>${v}</dd></div>`)}</dl>
 ${tplsForSkill(selected.id).length>0&&html`<h3>Uygun şablonlar</h3><div class="adapter-actions">${tplsForSkill(selected.id).map(t=>html`<button class="chip" key=${t.id} onClick=${()=>{loadSkill(selected.id);onTpl(t)}}>${t.name}</button>`)}</div>`}
 <button class="chip" aria-expanded=${!!how} onClick=${()=>setHow(how?"":selected.id)}>Nasıl kullanılır</button>${how&&html`<${SkillHowTo} s=${selected} sector=${selected.sector} onTpl=${onTpl} go=${go} toast=${toast}/>`}</div></${UiDialog}>`}
 </section>`;
}
function appendSkillExample(draft,example){
 if(draft.split("\n\n").some(part=>part.trim()===example.trim()))return draft;
 return draft?draft+(draft.endsWith("\n\n")?"":draft.endsWith("\n")?"\n":"\n\n")+example:example;
}
function PromptSkillPicker({index,selected,toggle,useExample,close,anchor}){
 const [query,setQuery]=useState("");
 const docs=useMemo(()=>[...skillFinderDocs(Object.values(index)).filter(item=>item.type!=="akis"),...GitmappSkills.skills.map(item=>({...item,cat:GitmappSkills.workflowById.get(item.workflow)?.name}))],[index]);
 const [limit,setLimit]=useState(40);
 const finder=useMemo(()=>GitmappFinder.createIndex(docs,{...FINDER_FIELDS,id:2}),[docs]);
 const results=useMemo(()=>query.trim()?finder.search(query,{limit:docs.length}):null,[query,finder,docs]);
 const list=results?results.map(result=>result.doc):[...docs.filter(item=>item.ref?.example),...docs.filter(item=>!item.ref?.example)];
 return html`<${UiDialog} label="Proje becerileri" width="480px" anchor=${anchor} className="prompt-skill-dialog" close=${close}><header class="eng-head"><h2>Proje becerileri</h2><small role="status">${selected.length}/6 seçili</small><button type="button" class="ib" aria-label="Yazı alanına dön" title="Yazı alanına dön" onClick=${close}><${Icon} n="x" s=${18}/></button></header>
  <div class="composer-skill-search"><${Icon} n="search" s=${17}/><input class="in" type="search" autoFocus=${!anchor} aria-label="Beceri ara" placeholder="Beceri ara" value=${query} onInput=${e=>{setQuery(e.target.value);setLimit(40)}}/></div>
  <div class="prompt-skills">${list.slice(0,limit).map((item,i)=>html`<div key=${item.id}>
   <button type="button" class="ccpop-i two" aria-pressed=${selected.includes(item.id)} onClick=${()=>toggle(item.id)}><${Icon} n=${selected.includes(item.id)?"check":"plus"} s=${16}/><span><b>${item.n}</b><small>${[item.cat,item.d].filter(Boolean).join(" · ")}</small>${results&&html`<small>${GitmappFinder.explain(results[i])}</small>`}</span></button>
   ${item.ref?.example&&html`<button type="button" class="btn g s" aria-label=${item.n+" örnek isteğini kullan"} onClick=${()=>useExample(item.ref)}>Örnek isteği kullan</button>`}
  </div>`)}${list.length>limit&&html`<button type="button" class="btn g s" onClick=${()=>setLimit(limit+40)}>Daha fazla göster</button>`}${!list.length&&html`<p>Beceri bulunamadı.</p>`}</div><//>`;
}
function SkillsModal({close,toast,account,auth}){
 const [localOn,setOn]=useState(skillsOn);const on=auth.user?.akis?[...localOn,"akis"]:localOn;const [tab,setTab]=useState("gelistirme");const [q,setQ]=useState("");const [srv,setSrv]=useState(null);const [open,setOpen]=useState("");const [last,setLast]=useState(()=>LS.get("lastSkillRun",null));
 const [group,setGroup]=useState("");const [design,setDesign]=useState([]),[designError,setDesignError]=useState("");
 const [srvError,setSrvError]=useState(""),[srvAttempt,reloadSrv]=useState(0);
 useEffect(()=>{let active=true;setSrv(null);setSrvError("");if(!API_ON){setSrv([]);setSrvError("Beceri sunucusuna bağlanılamadı.");return}api("GET","/api/skills").then(j=>{if(active)setSrv(j.skills||[])}).catch(()=>{if(active){setSrv([]);setSrvError("Beceri listesi yüklenemedi.")}});return()=>{active=false}},[account,API_ON,srvAttempt]);
 useEffect(()=>{if(tab!=="sahne")return;let active=true;setDesign([]);setDesignError("");api("GET","/api/design-skills").then(j=>{if(active)setDesign(j.skills)}).catch(e=>{if(active)setDesignError(e.message)});return()=>{active=false}},[tab,account,srvAttempt]);
 const connector=CONN.find(c=>c.id==="akis");
 const all=[{id:"akis",n:connector.n,d:connector.how,kind:"hizli"},...(srv||[]).map(x=>({...x,srv:true,n:x.name,d:x.who})),...SKILLS.map(x=>({...x,kind:x.group?"is":"hizli"}))];
 const tog=async id=>{if(id==="akis"){try{await connectAkis(auth,!auth.user?.akis)}catch(e){toast(e.message)}return}const n=localOn.includes(id)?localOn.filter(x=>x!==id):[...localOn,id];setOn(n);LS.set("skills",n);dispatchEvent(new Event("gm:skills"));const x=all.find(s=>s.id===id);toast(on.includes(id)?"Beceri kaldırıldı":x&&x.kind==="gelistirme"?"Uygulama planı yüklendi":"Beceri yüklendi · yeni üretimlerde kullanılacak")};
 const vote=good=>{api("POST","/api/skills/feedback",{run:last.id,good}).then(()=>{toast(good?"Teşekkürler · beceri puanı arttı":"Teşekkürler · beceri bu nota göre iyileştirilecek");LS.set("lastSkillRun",null);setLast(null)}).catch(e=>toast(e.message))};
 const qq=q.toLocaleLowerCase("tr");
 const rank=useMemo(()=>q.trim()?rankSkillList(all.map(x=>({id:x.id,n:x.n,d:x.d,group:x.group||"",body:x.body||x.p||"",kw:x.kw||""})),q):null,[q,srv]);
 const list=all.filter(x=>(tab==="yuklu"?on.includes(x.id):x.kind===tab)&&(tab!=="is"||!group||x.group===group)&&(!rank||rank.has(x.id))).sort((a,b)=>rank?rank.get(a.id)-rank.get(b.id):0);
 const selected=all.find(x=>x.id===open);
 const count=k=>k==="yuklu"?on.length:all.filter(x=>x.kind===k).length;
 return html`<${UiDialog} label="Beceriler" width="920px" close=${close} className="skills-dialog"><div class="skm">
  <div class="skm-h"><div style=${{flex:1}}><h2>Beceriler</h2><p>İş akışını seç, kullanım ayrıntılarını incele ve beceriyi projelerine ekle.</p></div><button type="button" class="ib" aria-label="Becerileri kapat" onClick=${close}><${Icon} n="x" s=${16}/></button></div>
  ${last&&last.id&&html`<div class="skv"><${Icon} n="brain" s=${15}/><span>Son üretimde yüklü beceriler işe yaradı mı?</span><button class="skb" onClick=${()=>vote(true)}>👍 Evet</button><button class="skb" onClick=${()=>vote(false)}>👎 Hayır</button><button class="ib sm" aria-label="Kapat" onClick=${()=>{LS.set("lastSkillRun",null);setLast(null)}}><${Icon} n="x" s=${13}/></button></div>`}
  <div class="skm-tabs">${[["yuklu","Yüklü"],["gelistirme","Uygulama planları"],["is","İş süreçleri"],["tasarim","Tasarım"],["kalite","Kalite"],["topluluk","Topluluk"],["hizli","Hızlı ayarlar"],["sahne","Tasarım sahnesi"]].map(([k,l])=>html`<button key=${k} class=${tab===k?"on":""} onClick=${()=>setTab(k)}>${l} ${k!=="sahne"&&html`<em>${count(k)}</em>`}</button>`)}</div>
  <label class="skm-q"><${Icon} n="search" s=${16}/><input type="search" aria-label="Beceri ara" placeholder="Beceri ara: crm, fatura, izin, belediye…" value=${q} onInput=${e=>setQ(e.target.value)}/></label>
  ${tab==="sahne"?html`<p>Tasarım sahnesinde bir öğe seçip @beceri adı yazabilirsiniz.</p>
  ${designError&&html`<p role="alert">Tasarım becerileri yüklenemedi. <button type="button" class="btn g s" onClick=${()=>reloadSrv(n=>n+1)}>Tekrar dene</button></p>`}<div class="skm-g">${design.filter(x=>(x.name+" "+x.instruction).toLocaleLowerCase("tr").includes(qq)).map(x=>html`<div class="skc" key=${x.name}><b>@${x.name}</b><p>${x.instruction}</p><small>${x.personal?"Kişisel":"Gitmapp"}</small></div>`)}</div>`:html`
  ${tab==="is"&&html`<label style=${{display:"block",marginTop:10}}>İş alanı <select aria-label="İş alanı" value=${group} onChange=${e=>setGroup(e.target.value)}><option value="">Tüm alanlar</option>${[["ClaudeCode","Kod ve kalite"],["GitHub","GitHub"],["Gemini","Görsel ve içerik"],["Sektör"],["SaaS"],["ERP","ERP · Logo ve Mikro modülleri"],["Otomasyon"],["GitSap"],["Oracle"],["GitmappGT"]].map(([g,l])=>html`<option key=${g} value=${g}>${l||g}</option>`)}</select></label>`}
  ${srvError&&html`<p role="alert">${srvError} <button type="button" class="btn g s" onClick=${()=>reloadSrv(n=>n+1)}>Tekrar dene</button></p>`}
  ${srv===null&&!["hizli","is"].includes(tab)?html`<div class="empty">Beceriler yükleniyor…</div>`:!srvError&&!list.length?html`<div class="empty" role="status">${tab==="yuklu"?"Henüz beceri yüklemedin.":"Bu aramayla beceri bulunamadı."}</div>`:""}
  <div class="skill-manager-grid">${list.map(x=>html`<${GalleryTile} key=${x.id} title=${x.n} meta=${x.d} description=${x.d} tag=${on.includes(x.id)?"Yüklü":""} art=${html`<${SkillCover} skill=${x}/>`} action=${()=>setOpen(x.id)}/>`)}</div>`}
 ${selected&&html`<${UiDialog} label=${selected.n} width="580px" close=${()=>setOpen("")}><div class="skill-detail"><div class="eng-head"><h2>${selected.n}</h2><button type="button" class="ib" aria-label="Kapat" onClick=${()=>setOpen("")}><${Icon} n="x"/></button></div><p>${selected.d}</p>
 ${selected.srv&&html`<div class="skl-m"><span>v${selected.version}</span><span>${selected.uses} kullanım</span>${selected.score!=null&&html`<span>Test ${selected.score}/100</span>`}${selected.success!=null&&html`<span>Başarı %${selected.success}</span>`}</div><pre class="skc-b">${selected.body}</pre>`}
 ${selected.check&&html`<h3>Kabul senaryosu</h3><p>${selected.check}</p>`}
 ${selected.source&&html`<p><a href=${selected.source} target="_blank" rel="noopener noreferrer">Beceri kaynağı</a></p>`}
 <button type="button" class="btn" onClick=${()=>tog(selected.id)}>${on.includes(selected.id)?"Beceriyi kaldır":"Beceriyi yükle"}</button></div></${UiDialog}>`}
 </div></${UiDialog}>`;
}
function MyApps({auth,openAuth,toast,openInStudio,openPublish,health}){
 const [apps,setApps]=useState(null);const [del,setDel]=useState(null);
 const load=()=>api("GET","/api/apps").then(j=>setApps(j.apps)).catch(e=>{toast(e.message);setApps([])});
 useEffect(()=>{if(auth.user)load()},[auth.user&&auth.user.id]);
 if(!auth.user)return html`<div style=${{maxWidth:440,margin:"30px auto"}} class="box"><${AuthBox} auth=${auth} health=${health} toast=${toast} reason="Uygulamalarınızı görmek için giriş yapın."/></div>`;
 const edit=async a=>{try{const j=await api("GET","/api/apps/"+a.id);openInStudio(j.app)}catch(e){toast(e.message)}};
 const rm=async a=>{if(del!==a.id){setDel(a.id);setTimeout(()=>setDel(null),3000);return}try{await api("DELETE","/api/apps/"+a.id);toast("Silindi");load()}catch(e){toast(e.message)}};
 return html`<div><div style=${{display:"flex",alignItems:"center",gap:10}}><h1 style=${{flex:1}}><${Icon} n="phone" s=${16}/> Uygulamalarım</h1><a class="btn" href="#studio"><${Icon} n="sparkles" s=${16}/> Yeni uygulama</a></div><p class="sub">Yaptığınız uygulamalar, yayın durumları ve adresleri.</p>
  ${apps===null?html`<div class="empty">Yükleniyor…</div>`:!apps.length?html`<div class="empty"><div style=${{fontSize:40}}>✨</div><p>Henüz uygulamanız yok. İlk uygulamanızı birkaç dakikada yapın.</p><a class="btn" href="#studio">Stüdyo'ya git</a></div>`:
  html`<div class="grid">${apps.map(a=>html`<div class="box" style=${{margin:0,display:"flex",flexDirection:"column",gap:10}}><div style=${{display:"flex",gap:12,alignItems:"center"}}><${AppIcon} emoji=${a.emoji} color=${a.color} size=${52}/><div style=${{flex:1,minWidth:0}}><b>${a.title}</b><div style=${{fontSize:12,color:"var(--mut)"}}><${Icon} n="dot" c=${a.status==="published"?"#51c592":"currentColor"} s=${14}/> ${a.status==="published"?"Yayında":"Taslak"}${a.listed?" · Mağazada":""}${a.github_repo?" · GitHub":""}</div></div></div>
   ${a.url&&html`<a href=${a.url} target="_blank" style=${{fontSize:13,wordBreak:"break-all"}}>${a.url.replace("https://","")}</a>`}
   <div style=${{fontSize:12,color:"var(--mut)"}}><${Icon} n="download" s=${16}/> ${a.downloads} indirme · <${Icon} n="eye" s=${16}/> ${a.opens} açılma · ${new Date(a.updated.replace(" ","T")+"Z").toLocaleDateString("tr-TR")}</div>
   <div style=${{display:"flex",gap:6,flexWrap:"wrap"}}><button class="btn g s" onClick=${()=>edit(a)}><${Icon} n="edit" s=${16}/> Düzenle</button><button class="btn s" onClick=${()=>openPublish(a)}><${Icon} n="rocket" s=${16}/> Yayın</button><button class="btn g s" aria-label=${del===a.id?"Silme işlemini onayla":a.title+" uygulamasını sil"} onClick=${()=>rm(a)}>${del===a.id?"Emin misiniz?":html`<${Icon} n="trash" s=${16}/>`}</button></div></div>`)}</div>`}</div>`;
}

function OrderLookup({toast}){
 const [id,setId]=useState("");const [c,setC]=useState("");const [res,setRes]=useState(undefined);
 async function go(e){e.preventDefault();try{const j=await api("GET","/api/orders/status?"+new URLSearchParams({id:id.trim(),contact:c.trim()}));setRes(j.order||false)}catch(er){toast(er.message)}}
 return html`<div class="box"><b>Sipariş sorgula</b><p style=${{color:"var(--mut)",fontSize:12}}>Sipariş numarası ve telefon/e-posta ile talebinizin durumunu her cihazdan görebilirsiniz.</p>
  <form onSubmit=${go} style=${{display:"flex",gap:8,flexWrap:"wrap"}}><input class="in" required aria-label="Sipariş numarası" placeholder="GM-…" value=${id} onInput=${e=>setId(e.target.value)}/><input class="in" required aria-label="Telefon veya e-posta" placeholder="Telefon veya e-posta" value=${c} onInput=${e=>setC(e.target.value)} style=${{flex:1}}/><button class="btn">Sorgula</button></form>
  ${res===false&&html`<p style=${{color:"var(--warn)"}}>Bu bilgilerle eşleşen sipariş bulunamadı.</p>`}
  ${res&&html`<div style=${{marginTop:10}}><b>${res.brand}</b> · ${res.id} · Durum: <b>${res.status}</b>${res.live_url?html` · <a href=${res.live_url} target="_blank">${res.live_url}</a>`:""}</div>`}</div>`;
}

/* ================= DEPO: siteyi tara, görselleri indir ve ayrıştır, tema/kopya/bileşenleri kullan ================= */
const DEPO_PHASE={basliyor:"Başlıyor",sayfa:"Sayfalar taranıyor",indirme:"Görseller indiriliyor",kopya:"Ekran kopyası ve bileşenler hazırlanıyor"};
const fmtBytes=n=>n>=1048576?(n/1048576).toFixed(1).replace(".",",")+" MB":Math.max(1,Math.round(n/1024))+" KB";
async function depoDownload(path,name){
 const t=TOK.get();const r=await fetch(API+path,{headers:t?{Authorization:"Bearer "+t}:{}});
 if(!r.ok){let j={};try{j=await r.json()}catch(e){}throw new Error(j.error||"İndirilemedi ("+r.status+")")}
 const b=await r.blob();const u=URL.createObjectURL(b);const a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);
}
async function copyText(text,toast,message,target){
 try{await navigator.clipboard.writeText(text);interactionPulse(target,"copy");toast(message||"Panoya kopyalandı")}catch{toast("Kopyalanamadı")}
}
const toStudio=(html,title,color)=>dispatchEvent(new CustomEvent("gm:studio",{detail:{html,title:title||"Depo şablonu",emoji:"🗂️",color:color||"#5e5ce6",msgs:[]}}));
// ---------- v5.90 — Figma Kütüphanesi: Figma Community tasarım kapaklarını tek tıkla topla, kategorilere ayır ----------
// Figma sayfaları sunucudan okunamadığı için toplama, kullanıcının tarayıcısında Figma sayfasında çalışan yer imiyle yapılır.
// Yer imi kartları kaydırarak toplar ve Gitmapp'i #figma?al=… ile açar; Gitmapp listeyi hesabındaki kütüphaneye aktarır.
function figmaBookmarklet(){
 const target=location.origin+location.pathname+"#figma?al=";
 const src=`(async()=>{if(!/figma\\.com$/.test(location.hostname)){alert('Bu düğmeyi bir Figma Community sayfasında kullan (ör. figma.com/community/mobile-apps).');return}
const w=window.open('about:blank','_blank');const seen=new Map();
const box=document.createElement('div');box.style.cssText='position:fixed;z-index:2147483647;top:16px;right:16px;background:#111;color:#fff;padding:12px 16px;border-radius:12px;font:600 14px system-ui;box-shadow:0 8px 30px #0006';document.body.appendChild(box);
const grab=()=>document.querySelectorAll('a[href*="/community/file/"]').forEach(a=>{const m=a.href.match(/\\/community\\/file\\/(\\d+)/);if(!m||seen.has(m[1]))return;const img=a.querySelector('img');if(!img)return;let best=img.currentSrc||img.src,bw=0;(img.srcset||'').split(',').forEach(p=>{const[u,x]=p.trim().split(/\\s+/);const n=parseInt(x)||0;if(u&&n>bw){bw=n;best=u}});const lines=(a.innerText||'').split('\\n').map(s=>s.trim()).filter(Boolean);seen.set(m[1],{id:m[1],t:(img.alt||a.getAttribute('aria-label')||lines[0]||'').slice(0,140),c:(lines[1]||'').slice(0,70),i:new URL(best,location.href).href})});
let idle=0,last=-1;while(idle<4&&seen.size<500){grab();box.textContent='Gitmapp: '+seen.size+' tasarım toplandı…';window.scrollBy(0,2400);await new Promise(r=>setTimeout(r,1300));idle=seen.size===last?idle+1:0;last=seen.size}
grab();if(!seen.size){box.textContent='Gitmapp: bu sayfada tasarım kartı bulunamadı';if(w)w.close();setTimeout(()=>box.remove(),5000);return}
const url='${target}'+encodeURIComponent(JSON.stringify({src:location.href,items:[...seen.values()]}));
box.textContent='Gitmapp: '+seen.size+' tasarım gönderiliyor ✓';if(w&&!w.closed)w.location.href=url;else location.href=url;setTimeout(()=>box.remove(),4000)})()`;
 return "javascript:"+encodeURIComponent(src.replace(/\n/g,""));
}
function figmaPayload(){
 const m=location.hash.match(/^#figma\?al=(.+)$/);if(!m)return null;
 try{const d=JSON.parse(decodeURIComponent(m[1]));history.replaceState(null,"","#figma");if(d&&Array.isArray(d.items)){try{sessionStorage.setItem("figmaPending",JSON.stringify(d))}catch(e){}return d}}catch(e){}
 history.replaceState(null,"","#figma");return null;
}
// v6.0 — Elementler: hazır arayüz elementleri (Tabler, MIT) ve yöneticinin bağlantıdan aldığı kitaplıklar
const elDoc=(lib,html,dark,full)=>`<!doctype html><html lang="tr" data-bs-theme="${dark?"dark":"light"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Element</title>${(lib.css||[]).map(u=>`<link rel="stylesheet" href="${u}">`).join("")}<style>body{padding:${full?"24px":"16px"};min-height:100vh}</style></head><body>${full?`<div class="page"><div class="container-xl py-4">`:""}${html}${full?"</div></div>":""}${(lib.js||[]).map(u=>`<script src="${u}"><\/script>`).join("")}</body></html>`;
const ELEM_BUILTIN=[{id:"tabler",name:"Tabler",file:"elements/tabler.json",license:"MIT",count:440,builtin:true}];
// Bağlantıdan gelen sayfayı tarayıcıda bölümlere ayırır: kart/bölüm blokları ya da h2 başlıkları
function splitElements(html,url){
 const doc=new DOMParser().parseFromString(html,"text/html");const abs=v=>{try{return new URL(v,url).href}catch(e){return v}};
 for(const el of doc.querySelectorAll("[src],[href],[srcset],[poster]")){for(const a of ["src","href","poster"])if(el.hasAttribute(a)){const v=el.getAttribute(a);if(v&&!/^(#|javascript:|data:|mailto:|tel:)/i.test(v))el.setAttribute(a,abs(v))}if(el.hasAttribute("srcset"))el.setAttribute("srcset",el.getAttribute("srcset").split(",").map(p=>{const [u,...r]=p.trim().split(/\s+/);return [abs(u),...r].join(" ")}).join(", "))}
 const css=[...doc.querySelectorAll('link[rel~="stylesheet"][href]')].map(l=>l.getAttribute("href")).filter(u=>/^https?:/.test(u)).slice(0,8);
 const js=[...doc.querySelectorAll("script[src]")].map(x=>x.getAttribute("src")).filter(u=>/^https?:/.test(u)&&!/analytics|gtag|googletag|plausible|cloudflare|beacon|hotjar|clarity/i.test(u)).slice(0,6);
 const root=doc.querySelector("main,#content,[role=main],.page-body")||doc.body;
 const SKIP="header,nav,footer,aside,.navbar,.offcanvas,.modal,.sidebar,script,style,noscript";
 const sel="section,article,.card,.example,[class*='example'],.component,.demo";
 let blocks=[...root.querySelectorAll(sel)].filter(b=>!b.closest(SKIP)&&!b.parentElement.closest(sel)&&b.textContent.trim().length+b.querySelectorAll("img,svg,input,button").length>0);
 const title=b=>(b.querySelector(".card-title,h1,h2,h3,h4,legend,.title")?.textContent||"").replace(/\s+/g," ").trim().slice(0,80);
 const groupOf=b=>{let n=b;while(n&&n!==root){let p=n.previousElementSibling;while(p){const h=p.matches("h1,h2")?p:p.querySelector&&[...p.querySelectorAll("h1,h2")].pop();if(h)return h.textContent.replace(/\s+/g," ").trim().slice(0,60);p=p.previousElementSibling}n=n.parentElement}return "Elementler"};
 let items;
 if(blocks.length>=2)items=blocks.map((b,i)=>({group:groupOf(b),name:title(b)||"Element "+(i+1),html:b.outerHTML}));
 else{items=[];let cur=null;for(const n of [...root.children]){if(n.matches(SKIP))continue;if(n.matches("h2,h3")){cur={group:n.textContent.trim().slice(0,60),name:n.textContent.trim().slice(0,80),html:""};items.push(cur);continue}if(cur)cur.html+=n.outerHTML}items=items.filter(i=>i.html.trim())}
 items=items.filter(i=>i.html.length<60000).slice(0,600).map((it,i)=>({...it,id:"e"+(i+1),html:it.html.replace(/<script\b[\s\S]*?<\/script>/gi,"")}));
 return {title:(doc.title||new URL(url).hostname).slice(0,80),css,js,items};
}
function ElementsAdmin({toast,onSaved}){
 const [url,setUrl]=useState(""),[busy,setBusy]=useState(""),[res,setRes]=useState(null),[sel,setSel]=useState([]),[name,setName]=useState(""),[lic,setLic]=useState(""),[licUrl,setLicUrl]=useState(""),[peek,setPeek]=useState(null);
 const run=async(k,fn)=>{if(busy)return;setBusy(k);try{await fn()}catch(e){toast(e.message)}finally{setBusy("")}};
 const fetchIt=()=>run("f",async()=>{const j=await api("POST","/api/admin/elements/fetch",{url:url.trim()});const r=splitElements(j.html,j.url);if(!r.items.length)throw new Error("Bu sayfada ayrılabilir element bölümü bulunamadı");setRes({...r,url:j.url});setSel(r.items.map(i=>i.id));setName(r.title);setPeek(null)});
 const save=()=>run("s",async()=>{const pick=res.items.filter(i=>sel.includes(i.id));const groups=[];for(const it of pick){let g=groups.find(x=>x.title===it.group);if(!g){g={id:"g"+groups.length,group:"Elementler",title:it.group,items:[]};groups.push(g)}g.items.push({id:it.id,name:it.name,html:it.html})}
  const j=await api("POST","/api/admin/elements/libs",{name,license:lic,licenseUrl:licUrl,source:res.url,site:new URL(res.url).origin,css:res.css,js:res.js,groups});toast("“"+j.lib.name+"” kitaplığı eklendi · "+j.lib.count+" element");setRes(null);setUrl("");onSaved(j.lib)});
 return html`<details class="box el-adm"><summary><${Icon} n="link" s=${15}/> Bağlantıdan element al <small>yönetici</small></summary>
  <p class="sub">Bir arayüz örnekleri sayfasının bağlantısını yapıştır (ör. preview.tabler.io/all-elements.html). Sayfa bölümlere ayrılır; seçtiklerini kaynağı ve lisansıyla kitaplık olarak kaydedersin, herkesin Elementler sayfasında görünür.</p>
  <div class="cl-row"><input class="in s" type="url" aria-label="Element sayfası bağlantısı" placeholder="https://…" value=${url} onInput=${e=>setUrl(e.target.value)} style=${{flex:"1 1 280px"}} onKeyDown=${e=>{if(e.key==="Enter"&&url.trim())fetchIt()}}/><button class="btn s" disabled=${!url.trim()||!!busy} onClick=${fetchIt}>${busy==="f"?"Sayfa okunuyor…":"Elementleri bul"}</button></div>
  ${res&&html`<div class="el-found"><p><b>${res.items.length} element bulundu</b> · ${res.css.length} stil dosyası · ${sel.length} seçili <button class="lnk" onClick=${()=>setSel(sel.length?[]:res.items.map(i=>i.id))}>${sel.length?"Seçimi kaldır":"Tümünü seç"}</button></p>
   <ol class="el-cands">${res.items.map(it=>html`<li key=${it.id}><label><input type="checkbox" checked=${sel.includes(it.id)} onChange=${()=>setSel(v=>v.includes(it.id)?v.filter(x=>x!==it.id):[...v,it.id])}/> <span>${it.group} › <b>${it.name}</b></span></label><button class="lnk" onClick=${()=>setPeek(peek===it.id?null:it.id)}>${peek===it.id?"Gizle":"Önizle"}</button>${peek===it.id&&html`<iframe class="el-frame" title=${it.name} sandbox="allow-scripts" loading="lazy" srcdoc=${elDoc(res,it.html,false)}></iframe>`}</li>`)}</ol>
   <div class="el-save"><input class="in s" aria-label="Kitaplık adı" placeholder="Kitaplık adı" value=${name} onInput=${e=>setName(e.target.value)}/><input class="in s" aria-label="Lisans" placeholder="Lisans (ör. MIT) — zorunlu" value=${lic} onInput=${e=>setLic(e.target.value)}/><input class="in s" type="url" aria-label="Lisans bağlantısı" placeholder="Lisans bağlantısı (isteğe bağlı)" value=${licUrl} onInput=${e=>setLicUrl(e.target.value)}/>
    <button class="btn s" disabled=${!sel.length||!name.trim()||!lic.trim()||!!busy} onClick=${save}>${busy==="s"?"Kaydediliyor…":sel.length+" elementi kaydet"}</button></div>
   <p class="sub">Yalnızca kullanım izni olan (ör. MIT, Apache, CC BY) içeriği kaydet; kaynak ve lisans her elementin altında gösterilir.</p></div>`}
 </details>`;
}
function ElementsPage({go,toast,auth,apiOn}){
 const [libs,setLibs]=useState(ELEM_BUILTIN),[libId,setLibId]=useState(()=>LS.get("elLib","tabler")),[lib,setLib]=useState(null),[err,setErr]=useState(""),[comp,setComp]=useState(""),[qx,setQx]=useState(""),[dark,setDark]=useState(()=>!!LS.get("elDark",false)),[code,setCode]=useState("");
 useEffect(()=>{if(apiOn)api("GET","/api/elements/libs").then(j=>setLibs([...ELEM_BUILTIN,...j.libs])).catch(()=>{})},[apiOn]);
 useEffect(()=>{const m=libs.find(l=>l.id===libId)||libs[0];setLib(null);setErr("");setComp("");
  (m.builtin?fetch(m.file).then(r=>{if(!r.ok)throw new Error("Kitaplık yüklenemedi");return r.json()}).then(j=>({...j,builtin:true})):api("GET","/api/elements/libs/"+m.id).then(j=>j.lib)).then(setLib).catch(e=>setErr(e.message))},[libId,libs.length]);
 const pickLib=id=>{setLibId(id);LS.set("elLib",id)};
 const ql=qx.trim().toLocaleLowerCase("tr");
 const groups=lib?lib.groups:[];
 const all=useMemo(()=>groups.flatMap(g=>g.items.map(i=>({...i,g}))),[lib]);
 const cur=groups.find(g=>g.id===comp);
 const shown=ql?all.filter(i=>(i.g.title+" "+i.name+" "+i.g.summary).toLocaleLowerCase("tr").includes(ql)).slice(0,40):cur?cur.items.map(i=>({...i,g:cur})):[];
 const byCat=groups.reduce((m,g)=>((m[g.group]=m[g.group]||[]).push(g),m),{});
 const copy=t=>{try{navigator.clipboard.writeText(t);toast("Kod kopyalandı")}catch(e){}};
 const studio=it=>{dispatchEvent(new CustomEvent("gm:studio",{detail:{html:elDoc(lib,it.html,dark,true),title:(lib.name||"Element")+" · "+it.g.title,emoji:"🧩",color:"#206bc4",kind:"site",msgs:[]}}));toast("Element Stüdyo'da açıldı")};
 const ask=it=>go("studio",{prompt:"Projeme şu arayüz elementini ekle, renklerini ve yazı tipini projemin tasarımına uyarla"+(lib.builtin?" (Tabler, MIT)":"")+":\n"+it.html});
 const meta=libs.find(l=>l.id===libId)||libs[0];
 return html`<section class="explore gallery-page elpage">
  <header class="catalog-title"><div><h1>Elementler</h1><p>Butonlar, kartlar, formlar, tablolar, uyarılar, gezinme ve daha fazlası: canlı önizle, kodunu kopyala ya da Stüdyo'da projene ekle.</p></div></header>
  ${auth.user?.admin&&html`<${ElementsAdmin} toast=${toast} onSaved=${l=>{setLibs(v=>[...v,l]);pickLib(l.id)}}/>`}
  <div class="el-libs" role="tablist" aria-label="Kitaplıklar">${libs.map(l=>html`<button key=${l.id} role="tab" aria-selected=${l.id===meta.id} class=${"chip"+(l.id===meta.id?" on":"")} onClick=${()=>pickLib(l.id)}>${l.name} <small>${l.count}</small></button>`)}
   <span style=${{flex:1}}></span><label class="el-dark"><input type="checkbox" checked=${dark} onChange=${e=>{setDark(e.target.checked);LS.set("elDark",e.target.checked)}}/> Koyu tema</label></div>
  ${err?html`<p class="box" role="alert">${err}</p>`:!lib?html`<p role="status">Elementler yükleniyor…</p>`:html`<div class="el-wrap">
   <aside class="el-side"><label class="skm-q"><${Icon} n="search" s=${15}/><input aria-label="Element ara" placeholder=${"Ara: buton, tablo, modal… ("+all.length+")"} value=${qx} onInput=${e=>setQx(e.target.value)}/></label>
    ${Object.entries(byCat).map(([cat,gs])=>html`<div key=${cat}><b class="el-cat">${cat}</b>${gs.map(g=>html`<button key=${g.id} class=${"el-nav"+(g.id===comp&&!ql?" on":"")} onClick=${()=>{setQx("");setComp(g.id);window.scrollTo(0,0)}}>${g.title}<small>${g.items.length}</small></button>`)}</div>`)}
    <p class="el-lic">Kaynak: ${lib.source?html`<a href=${lib.source} target="_blank" rel="noopener">${lib.name}</a>`:lib.name} · Lisans: ${lib.licenseUrl?html`<a href=${lib.licenseUrl} target="_blank" rel="noopener">${lib.license}</a>`:lib.license}</p></aside>
   <div class="el-main">
    ${!ql&&!cur?html`<div class="el-grid">${groups.map(g=>html`<button key=${g.id} class="box el-tile" onClick=${()=>setComp(g.id)}><b>${g.title}</b><span>${g.summary||g.items.length+" örnek"}</span><small>${g.group} · ${g.items.length} örnek</small></button>`)}</div>`:html`<div>
     ${cur&&!ql&&html`<div class="el-head"><button class="btn g s" onClick=${()=>setComp("")}><${Icon} n="arrowLeft" s=${14}/> Tüm elementler</button><div><h2>${cur.title}</h2>${cur.summary&&html`<p class="sub">${cur.summary}</p>`}</div></div>`}
     ${ql&&html`<p class="sub">${shown.length} element bulundu${shown.length===40?" (ilk 40)":""}</p>`}
     ${shown.map(it=>{const k=it.g.id+"/"+it.id;return html`<article key=${k} class="box el-item"><div class="el-ih"><b>${ql?it.g.title+" · ":""}${it.name}</b><span style=${{flex:1}}></span>
       <button class="btn g s" onClick=${()=>setCode(code===k?"":k)}><${Icon} n="code" s=${13}/> ${code===k?"Önizleme":"Kod"}</button><button class="btn g s" onClick=${()=>copy(it.html)}><${Icon} n="copy" s=${13}/> Kopyala</button>${it.html.length<3200&&html`<button class="btn g s" title="Stüdyo'daki projene eklenir" onClick=${()=>ask(it)}><${Icon} n="plus" s=${13}/> Projeme ekle</button>`}<button class="btn s" onClick=${()=>studio(it)}><${Icon} n="hammer" s=${13}/> Stüdyo'da aç</button></div>
       ${code===k?html`<pre class="cl-res el-code">${it.html}</pre>`:html`<iframe class="el-frame" title=${it.name} sandbox="allow-scripts allow-popups" loading="lazy" srcdoc=${elDoc(lib,it.html,dark)}></iframe>`}</article>`})}
    </div>`}</div></div>`}
 </section>`;
}
// v6.9 — Gitmapp araç kapsülü (Claude düzeni): cam, kayan seçim göstergesi, sürüklenebilir. İki düğme (Kullanım, Etkinlik) + "⋯".
// Sayfalar kendi bağlamını dockSet ile verir (Etkinlik çıktıları, rozet, sayfaya özel menü işleri); kapsül sayfaya göre değişmez.
const DOCK={ctx:{},subs:new Set()};
function dockSet(ctx){DOCK.ctx=ctx||{};DOCK.subs.forEach(f=>f())}
function useDockCtx(){const[,f]=useState(0);useEffect(()=>{const s=()=>f(x=>x+1);DOCK.subs.add(s);return()=>DOCK.subs.delete(s)},[]);return DOCK.ctx}
const DOCK_CORNERS=["tr","tl","br","bl"];
function dockSpot(c){const m=12,top=innerWidth<720?64:22;const r=document.querySelector("main.main")?.getBoundingClientRect();const L=(r?Math.max(0,r.left):0)+m,R=(r?Math.min(innerWidth,r.right):innerWidth)-m;return{x:c[1]==="r"?R:L,y:c[0]==="t"?top:innerHeight-m-(innerWidth<720?84:20),ax:c[1]==="r"?"-100%":"0",ay:c[0]==="t"?"0":"-100%"}}
function useFindBar(open){
 const[q,setQ]=useState(""),[n,setN]=useState(0),[i,setI]=useState(0);const ranges=useRef([]);
 const ok=typeof CSS!=="undefined"&&CSS.highlights&&typeof Highlight!=="undefined";
 useEffect(()=>{if(!open||!ok){ranges.current=[];setN(0);try{CSS.highlights?.delete("gm-find");CSS.highlights?.delete("gm-find-cur")}catch(e){}return}
  const t=setTimeout(()=>{const root=document.querySelector("main")||document.body;const out=[];const needle=q.trim().toLocaleLowerCase("tr");
   if(needle.length>=2){const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:x=>x.parentElement&&!x.parentElement.closest(".gmdock,.gmfind,script,style,[hidden]")?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT});
    for(let x=w.nextNode();x&&out.length<500;x=w.nextNode()){const v=x.nodeValue.toLocaleLowerCase("tr");let k=v.indexOf(needle);while(k>=0&&out.length<500){const r=new Range();r.setStart(x,k);r.setEnd(x,k+needle.length);out.push(r);k=v.indexOf(needle,k+needle.length)}}}
   ranges.current=out;setN(out.length);setI(0);try{CSS.highlights.set("gm-find",new Highlight(...out))}catch(e){}},160);return()=>clearTimeout(t)},[q,open]);
 useEffect(()=>{const r=ranges.current[i];if(!open||!r)return;try{CSS.highlights.set("gm-find-cur",new Highlight(r))}catch(e){}const b=r.getBoundingClientRect();const el=r.startContainer.parentElement;el?.scrollIntoView?.({block:"center",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});void b},[i,n,open]);
 return{q,setQ,n,i,next:()=>n&&setI((i+1)%n),prev:()=>n&&setI((i-1+n)%n),ok};
}
function GitmappDock({auth,go,toast}){
 const ctx=useDockCtx();
 const[open,setOpen]=useState(()=>{const m=location.hash.match(/[?&]panel=(kullanim|etkinlik)/);return m?m[1]:null});
 const[menu,setMenu]=useState(false),[find,setFind]=useState(false),[usage,setUsage]=useState(null),[jobs,setJobs]=useState(null);
 const[corner,setCorner]=useState(()=>{const c=LS.get("dockCorner","tr");return DOCK_CORNERS.includes(c)?c:"tr"});
 const[freePos,setFreePos]=useState(()=>{const p=LS.get("dockPosFree",null);return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)?p:null});
 const[drag,setDrag]=useState(null),[,re]=useState(0);const host=useRef(null),moreBtn=useRef(null),moved=useRef(false),btns=useRef({});
 const fb=useFindBar(find);
 useEffect(()=>{const r=()=>re(x=>x+1);addEventListener("resize",r);const t=setTimeout(r,120);const ro=typeof ResizeObserver!=="undefined"&&document.querySelector("main.main")?new ResizeObserver(r):null;ro?.observe(document.querySelector("main.main"));return()=>{removeEventListener("resize",r);clearTimeout(t);ro?.disconnect()}},[]);
 const setPanel=v=>{setOpen(v);setMenu(false);try{const[h,qs]=location.hash.slice(1).split("?");const p=new URLSearchParams(qs||"");v?p.set("panel",v):p.delete("panel");const t=p.toString();history.replaceState(null,"","#"+h+(t?"?"+t:""))}catch(e){}};
 useEffect(()=>{const h=e=>{if(e.detail==="more"){setMenu(true);setOpen(null)}else if(["kullanim","etkinlik"].includes(e.detail))setPanel(e.detail)};addEventListener("gm:dock-panel",h);return()=>removeEventListener("gm:dock-panel",h)},[]);
 useEffect(()=>{if(open==="kullanim")api("GET","/api/me/usage").then(setUsage).catch(e=>toast(e.message));if(open==="etkinlik")api("GET","/api/ai/jobs").then(j=>setJobs(j.jobs||[])).catch(()=>setJobs([]))},[open]);
 useEffect(()=>{const key=e=>{if(e.key==="Escape"){if(menu){setMenu(false);moreBtn.current?.focus()}else if(open)setPanel(null);else if(find)setFind(false);return}if(!(e.metaKey||e.ctrlKey)||e.altKey||e.shiftKey)return;if(e.key==="1"){e.preventDefault();setPanel(open==="kullanim"?null:"kullanim")}else if(e.key==="2"){e.preventDefault();setPanel(open==="etkinlik"?null:"etkinlik")}else if(e.key.toLowerCase()==="f"&&host.current){e.preventDefault();setFind(true)}};addEventListener("keydown",key);return()=>removeEventListener("keydown",key)},[open,menu,find]);
 useEffect(()=>{if(!menu&&open!=="kullanim")return;const away=e=>{if(host.current&&!host.current.contains(e.target)&&!e.target.closest?.(".gmdock-pop")){setMenu(false);if(open==="kullanim")setPanel(null)}};addEventListener("pointerdown",away,true);const f=host.current?.querySelector('.gmdock-menu [role="menuitem"]');f?.focus();return()=>removeEventListener("pointerdown",away,true)},[menu,open]);
 const dragCleanupRef=useRef(null);
 useEffect(()=>()=>{dragCleanupRef.current?.()},[]);
 // Sürükle-bırak: 6 px'ten fazla kayınca ekranın her yerine serbestçe yerleşir.
 const onDown=e=>{if(e.button!==0||e.isPrimary===false)return;const r=host.current.getBoundingClientRect();const st={x:e.clientX,y:e.clientY,ox:e.clientX-r.left,oy:e.clientY-r.top,w:r.width,h:r.height,id:e.pointerId};moved.current=false;let latest={x:r.left,y:r.top},raf=0,lastDx=0;
  const mv=ev=>{if(ev.pointerId!==st.id)return;const dx=ev.clientX-st.x,dy=ev.clientY-st.y;if(!moved.current&&Math.hypot(dx,dy)<6)return;if(!moved.current){moved.current=true;setMenu(false);window.GitmappGestures?.setGlobalDrag?.(true);try{host.current.setPointerCapture(st.id)}catch(x){}}const c=window.GitmappGestures?window.GitmappGestures.clampRect(ev.clientX-st.ox,ev.clientY-st.oy,st.w,st.h,innerWidth,innerHeight,8):{x:Math.max(8,Math.min(innerWidth-st.w-8,ev.clientX-st.ox)),y:Math.max(8,Math.min(innerHeight-st.h-8,ev.clientY-st.oy))};latest=c;lastDx=dx;if(!raf)raf=requestAnimationFrame(()=>{raf=0;setDrag({x:latest.x,y:latest.y,dx:lastDx})})};
  const up=()=>{if(raf){cancelAnimationFrame(raf);raf=0}removeEventListener("pointermove",mv);removeEventListener("pointerup",up);removeEventListener("pointercancel",up);dragCleanupRef.current=null;if(moved.current){window.GitmappGestures?.setGlobalDrag?.(false);setFreePos(latest);LS.set("dockPosFree",latest);const c=(latest.y+st.h/2<innerHeight/2?"t":"b")+(latest.x+st.w/2>innerWidth/2?"r":"l");setCorner(c);LS.set("dockCorner",c);setDrag(null);track("dock_move",{c})}};
  dragCleanupRef.current=()=>{if(raf){cancelAnimationFrame(raf);raf=0}removeEventListener("pointermove",mv);removeEventListener("pointerup",up);removeEventListener("pointercancel",up);window.GitmappGestures?.setGlobalDrag?.(false)};
  addEventListener("pointermove",mv);addEventListener("pointerup",up);addEventListener("pointercancel",up)};
 const guard=fn=>e=>{if(moved.current){e.preventDefault();moved.current=false;return}fn(e)};
 const spot=dockSpot(corner);
 const clampedFree=freePos?(window.GitmappGestures?window.GitmappGestures.clampRect(freePos.x,freePos.y,host.current?.offsetWidth||130,host.current?.offsetHeight||44,innerWidth,innerHeight,8):freePos):null;
 const style=drag?{left:drag.x+"px",top:drag.y+"px",transform:`rotate(${Math.max(-5,Math.min(5,drag.dx/34))}deg) scale(1.04)`}:clampedFree?{left:clampedFree.x+"px",top:clampedFree.y+"px",transform:"none"}:{left:spot.x+"px",top:spot.y+"px",transform:`translate(${spot.ax},${spot.ay})`};
 const anchor=document.getElementById("studio-utilities");
 const ind=(()=>{const el=btns.current[open||(menu?"more":"")];const h=host.current;if(!el||!h)return null;return{x:el.offsetLeft,w:el.offsetWidth}})();
 const usageReady=["today","week","month"].every(period=>{const value=usage?.summary?.[period];return Number.isFinite(value?.s)&&Number.isFinite(value?.n)&&value.s>=0&&value.n>=0});
 const credits=usage?.credits??auth.user?.credits??0;const week=usageReady?usage.summary.week.s:0;const perDay=week/7;const daysLeft=perDay>0?Math.floor(credits/perDay):null;
 const items=[...(ctx.menu||[]).filter(Boolean),(ctx.menu||[]).filter(Boolean).length?"-":null,
  {label:"Yeni oturum",icon:"plus",onClick:()=>{go("studio");setTimeout(()=>dispatchEvent(new CustomEvent("gm:newsess",{detail:{}})),60)}},
  {label:"Oturumda bul",icon:"search",hint:"⌘F",onClick:()=>setFind(true)},
  {label:"Bağlantıyı kopyala",icon:"link",onClick:()=>{try{navigator.clipboard.writeText(location.href);toast("Bağlantı kopyalandı")}catch(e){}}},
  {label:"Güncellemeler",icon:"sparkles",onClick:()=>go("guncel")},
  "-",{label:"Kapsülü sağ üste al",icon:"undo",onClick:()=>{setFreePos(null);LS.del("dockPosFree");setCorner("tr");LS.set("dockCorner","tr")}}].filter(Boolean);
 const popSide=clampedFree?(clampedFree.x>innerWidth/2?"right":"left"):(corner[1]==="r"?"right":"left");
 const popV=clampedFree?(clampedFree.y<innerHeight/2?"down":"up"):(corner[0]==="t"?"down":"up");
 return ReactDOM.createPortal(html`<${React.Fragment}>
 <div ref=${host} class=${"gmdock"+(anchor?" anchored":"")+(drag?" drag":"")+(open||menu||find?" has-open":"")} style=${anchor?undefined:style} role="toolbar" aria-label="Gitmapp araçları" onPointerDown=${anchor?undefined:onDown} onDoubleClick=${e=>{if(e.target===host.current){setFreePos(null);LS.del("dockPosFree");setCorner("tr");LS.set("dockCorner","tr")}}}>
  ${ind&&html`<span class="gmdock-ind" aria-hidden="true" style=${{transform:`translateX(${ind.x}px)`,width:ind.w+"px"}}></span>`}
  <button ref=${el=>btns.current.kullanim=el} type="button" class=${"gmdock-b"+(open==="kullanim"?" on":"")} aria-pressed=${open==="kullanim"} aria-label="Kullanım" title="Kullanım (⌘1)" onClick=${guard(()=>setPanel(open==="kullanim"?null:"kullanim"))}><${Icon} n="gem" s=${19}/>${daysLeft!==null&&daysLeft<3?html`<span class="gmdock-dot warn" aria-hidden="true"></span>`:""}</button>
  <button ref=${el=>btns.current.etkinlik=el} type="button" class=${"gmdock-b"+(open==="etkinlik"?" on":"")} aria-pressed=${open==="etkinlik"} aria-label=${"Etkinlik"+(ctx.badge?" · "+ctx.badge:"")} title="Etkinlik (⌘2)" onClick=${guard(()=>setPanel(open==="etkinlik"?null:"etkinlik"))}><${Icon} n="copy" s=${19}/>${ctx.badge?html`<span class="gmdock-badge">${ctx.badge}</span>`:ctx.live?html`<span class="gmdock-dot" aria-hidden="true"></span>`:""}</button>
  <button ref=${el=>{btns.current.more=el;moreBtn.current=el}} type="button" class=${"gmdock-b"+(menu?" on":"")} aria-haspopup="menu" aria-expanded=${menu} aria-label="Diğer işlemler" onClick=${guard(()=>{setMenu(!menu);if(open==="kullanim")setPanel(null)})}><${Icon} n="more" s=${19}/></button>
  ${menu&&html`<div class=${"gmdock-menu gmdock-pop "+popSide+" "+popV} role="menu" onPointerDown=${e=>e.stopPropagation()} onKeyDown=${e=>{if(!["ArrowDown","ArrowUp"].includes(e.key))return;e.preventDefault();const b=[...e.currentTarget.querySelectorAll('[role="menuitem"]:not([disabled])')];const k=b.indexOf(document.activeElement);b[(k+(e.key==="ArrowDown"?1:-1)+b.length)%b.length]?.focus()}}>${items.map((m,k)=>m==="-"?html`<hr key=${k}/>`:m.href?html`<a key=${k} role="menuitem" class=${"gmdock-mi"+(m.danger?" danger":"")} href=${m.href} target="_blank" rel="noopener" onClick=${()=>setMenu(false)}><${Icon} n=${m.icon||"external"} s=${16}/><span>${m.label}</span></a>`:html`<button key=${k} type="button" role="menuitem" class=${"gmdock-mi"+(m.danger?" danger":"")} disabled=${!!m.disabled} onClick=${()=>{setMenu(false);m.onClick?.()}}><${Icon} n=${m.icon||"dot"} s=${16}/><span>${m.label}</span>${m.hint?html`<kbd>${m.hint}</kbd>`:""}</button>`)}</div>`}
  ${open==="kullanim"&&html`<div class=${"gmdock-usage gmdock-pop "+popSide+" "+popV} role="dialog" aria-label="Kullanım" onPointerDown=${e=>e.stopPropagation()}>
   <div class="gmdock-ph"><b>Kullanım</b><button type="button" class="gmdock-x" aria-label="Yenile" onClick=${()=>{setUsage(null);api("GET","/api/me/usage").then(setUsage).catch(e=>toast(e.message))}}><${Icon} n="refresh" s=${15}/></button><button type="button" class="gmdock-x" aria-label="Kapat" onClick=${()=>setPanel(null)}><${Icon} n="x" s=${15}/></button></div>
   ${!usage?html`<p class="sub">Yükleniyor…</p>`:!usageReady?html`<p class="sub" role="alert">Kullanım bilgileri alınamadı. Yenile düğmesiyle tekrar dene.</p>`:html`
   ${daysLeft!==null&&daysLeft<7&&html`<p class=${"gmdock-warn"+(daysLeft<3?" bad":"")}>Dikkat: bu hızla kredin yaklaşık ${daysLeft<1?"bugün":daysLeft+" gün içinde"} biter.</p>`}
   <div class="gmdock-card"><div class="gmdock-row"><span>Kalan kredi</span><b>${credits}</b></div></div>
   <div class="gmdock-card">${[["Bugün",usage.summary.today],["Son 7 gün",usage.summary.week],["Son 30 gün",usage.summary.month]].map(([l,v])=>html`<div key=${l} class="gmdock-row"><span>${l}</span><b>${v.s} kredi</b><small>${v.n} iş</small></div>`)}
    <div class="gmdock-bar" aria-hidden="true"><i style=${{width:Math.min(100,Math.round(100*(usage.summary.today.s||0)/Math.max(1,(usage.summary.week.s||0)/7*2)))+"%"}}></i></div><small class="sub">${perDay>0?"Günlük ortalaman "+(Math.round(perDay*10)/10)+" kredi":"Bu hafta henüz harcama yok"}</small></div>
   ${Array.isArray(usage.summary.byKind)&&usage.summary.byKind.length>0&&html`<div class="gmdock-card"><small class="sub">En çok harcanan (30 gün)</small>${usage.summary.byKind.slice(0,4).filter(k=>k&&typeof k.kind==="string"&&Number.isFinite(k.s)).map(k=>html`<div key=${k.kind} class="gmdock-row"><span>${({build:"Üretim",agent:"Kod Ajanı",plan:"Plan",design:"Tasarım",assist:"Asistan",copilot:"Asistan",caps:"Yetenek"})[k.kind]||k.kind}</span><b>${k.s}</b></div>`)}</div>`}
   <button type="button" class="btn gmdock-cta" onClick=${()=>{setPanel(null);go("hesabim")}}><${Icon} n="plus" s=${15}/> Kredi ekle</button>`}
  </div>`}
 </div>
 ${open==="etkinlik"&&html`<aside class=${"gmdock-sheet "+(corner[0]==="t"?"below":"above")} role="dialog" aria-label="Etkinlik">
  <div class="gmdock-ph"><button type="button" class="gmdock-x" aria-label="Kapat" onClick=${()=>setPanel(null)}><${Icon} n="x" s=${16}/></button><b>Etkinlik</b><span></span></div>
  ${ctx.title&&html`<p class="sub gmdock-ctx">${ctx.title}</p>`}
  ${(ctx.outputs||[]).length>0?html`<ul class="gmdock-list">${ctx.outputs.map((o,k)=>html`<li key=${k}>${o.href?html`<a href=${o.href} target="_blank" rel="noopener"><${Icon} n=${o.icon||"file"} s=${16}/><span><b>${o.label}</b>${o.sub&&html`<small>${o.sub}</small>`}</span><${Icon} n="external" s=${14}/></a>`:html`<div><${Icon} n=${o.icon||"file"} s=${16}/><span><b>${o.label}</b>${o.sub&&html`<small>${o.sub}</small>`}</span></div>`}</li>`)}</ul>`:html`<p class="sub">Bu çalışmada henüz çıktı yok.</p>`}
  <b class="gmdock-h">Son yapay zekâ işlerin</b>
  ${!jobs?html`<p class="sub">Yükleniyor…</p>`:!jobs.length?html`<p class="sub">Son iş yok.</p>`:html`<ul class="gmdock-list">${jobs.slice(0,12).map(j=>html`<li key=${j.id}><div><${Icon} n=${j.status==="running"?"refresh":j.status==="done"?"check":"alert"} s=${16}/><span><b>${j.label||j.kind}</b><small>${({running:html`<span class="gm8-run" role="img" aria-label="Çalışıyor"></span>`,done:"Bitti",error:"Hata"})[j.status]||j.status} · ${j.secs} sn</small></span></div></li>`)}</ul>`}
 </aside>`}
 ${find&&html`<div class="gmfind" role="search"><button type="button" class="gmdock-x" aria-label="Aramayı kapat" onClick=${()=>setFind(false)}><${Icon} n="x" s=${16}/></button>
  <input class="in" autoFocus aria-label="Oturumda ara" placeholder=${fb.ok?"Oturumda ara":"Tarayıcın bu aramayı desteklemiyor"} value=${fb.q} disabled=${!fb.ok} onInput=${e=>fb.setQ(e.target.value)} onKeyDown=${e=>{if(e.key==="Enter"){e.preventDefault();e.shiftKey?fb.prev():fb.next()}}}/>
  <small aria-live="polite">${fb.q.trim().length>=2?(fb.n?(fb.i+1)+"/"+fb.n:"Yok"):""}</small>
  <button type="button" class="gmdock-x" aria-label="Önceki" onClick=${fb.prev}><${Icon} n="chevDown" s=${16} style=${{transform:"rotate(180deg)"}}/></button><button type="button" class="gmdock-x" aria-label="Sonraki" onClick=${fb.next}><${Icon} n="chevDown" s=${16}/></button></div>`}
 </${React.Fragment}>`,anchor||document.body);
}
// v9.52.21 — Kod Ajanı: oturum açan kullanıcılar kendi GitHub depolarında Sor/Kodla, paralel görev (en fazla 3) ve Diff önizlemesi kullanır.
const KA_KIND={read:["eye","okudu"],write:["edit","değiştirdi"],cmd:["play","komut çalıştırdı"],error:["alert","hata"],ci:["check","test"],pr:["branch","PR"],deploy:["rocket","yayın"],say:["chat","not"]};
const KA_ST={running:["Çalışıyor","run"],waiting:["Yanıt bekliyor","wait"],waiting_ci:["Kontrol bekliyor","wait"],done:["Bitti","ok"],answered:["Yanıtlandı","ok"],failed:["Hata","bad"],cancelled:["Durduruldu","off"],interrupted:["Yarım kaldı","off"]};
function kaGroups(events){const out=[];let g=null;for(const e of events){if(e.t==="step"&&["read","write","cmd","error"].includes(e.kind)){if(!g){g={t:"group",items:[]};out.push(g)}g.items.push(e)}else{g=null;out.push(e)}}return out}
function kaSum(items){const c={};for(const e of items)c[e.kind]=(c[e.kind]||0)+1;return[c.read&&c.read+" okuma",c.write&&c.write+" dosya değişikliği",c.cmd&&c.cmd+" komut",c.error&&c.error+" hata"].filter(Boolean).join(", ")}
function KaGroup({g}){const[open,setOpen]=useState(false);return html`<div class="ka-group"><button class="ka-gh" aria-expanded=${open} onClick=${()=>setOpen(!open)}><${Icon} n=${open?"chevDown":"chevRight"} s=${14}/> ${kaSum(g.items)}</button>${open&&html`<ul>${g.items.map((e,i)=>html`<li key=${i} class=${"ka-"+e.kind}><${Icon} n=${KA_KIND[e.kind]?.[0]||"dot"} s=${13}/><span>${e.text}</span>${e.detail&&html`<details><summary>ayrıntı</summary><pre>${e.detail}</pre></details>`}</li>`)}</ul>`}</div>`}
function KaQuestions({qs,onSend,busy}){const[ans,setAns]=useState({});const[other,setOther]=useState({});const ready=qs.every(q=>ans[q.question]);
 return html`<div class="ka-q box" role="group" aria-label="Ajanın soruları"><b>Sorular</b>${qs.map(q=>html`<div key=${q.question} class="ka-qi"><span class="ka-qh">${q.header}</span><p>${q.question}</p><div class="ka-opts">${q.options.map(o=>html`<button key=${o.label} class=${"chip"+(ans[q.question]===o.label?" on":"")} onClick=${()=>setAns(a=>({...a,[q.question]:o.label}))} title=${o.description||""}>${o.label}</button>`)}<input class="in s" aria-label=${q.question+" · diğer yanıt"} placeholder="Diğer…" value=${other[q.question]||""} onInput=${e=>{const v=e.target.value;setOther(x=>({...x,[q.question]:v}));setAns(a=>({...a,[q.question]:v}))}}/></div></div>`)}
 <button class="btn" disabled=${!ready||busy} onClick=${()=>onSend(ans)}><${Icon} n="send" s=${14}/> Yanıtla</button></div>`}
const {DotHost,DotButton}=window.GitmappDot({
 React,html,Icon:props=>React.createElement(Icon,props),api,Questions:KaQuestions,device:GMD,
 apiBase:API,getToken:()=>TOK.get(),templates:TEMPLATE_LIB,
 onNavigate:v=>{location.hash="#"+String(v||"ana")},
 onEvent:action=>track("help_click",{category:"dot",query:action})
});
function CodeAgent({toast,auth,models,go}){
 const[d,setD]=useState(null),[pid,setPid]=useState(""),[drafts,setDrafts]=useState({}),[run,setRun]=useState(null),[events,setEvents]=useState([]),[busy,setBusy]=useState(""),[conn,setConn]=useState(null),[lessons,setLessons]=useState([]),[form,setForm]=useState(null),[runs,setRuns]=useState([]),[newKey,setNewKey]=useState("");
 const [mode,setMode]=useState("code");
 const [autoExpertise,setAutoExpertise]=useState(true);
 const [modelPicker,setModelPicker]=useState(false),[modelOverrides,setModelOverrides]=useState({});
 const isAdm=!!auth.user?.admin;
 const task=drafts[pid]||"";
 const setTask=text=>setDrafts(previous=>({...previous,[pid]:text}));
 const modelKey="codeAgentModel:"+auth.user?.id+":"+pid;
 const requestedModel=modelOverrides[modelKey]??LS.get(modelKey,"");
 const modelChoice0=modelChoice(models,auth,{provider:"gitmapp",model:requestedModel,autoModel:!requestedModel});
 function chooseAgentModel(choice){LS.set(modelKey,choice.model);setModelOverrides(previous=>({...previous,[modelKey]:choice.model}))}
 const currentRun=useRef(run);currentRun.current=run;
 useEffect(()=>{
  const follow=event=>{
   const next=event.detail;
   if(next.project!==pid||!next.id||next.id===currentRun.current?.id)return;
   if(currentRun.current&&["running","waiting"].includes(currentRun.current.status)&&currentRun.current.source!=="dot")return;
   setRun({id:next.id,project_id:pid,task:next.title,status:"running",source:"dot"});
  };
  addEventListener("gm:dot-work",follow);
  return()=>removeEventListener("gm:dot-work",follow);
 },[pid]);
 useEffect(()=>()=>{currentRun.current=null},[]);
 const load=useCallback(()=>api("GET","/api/agent/projects").then(j=>{setD(j);let want=null;try{const raw=sessionStorage.getItem("gm:codeAgentWantRepo");if(raw){sessionStorage.removeItem("gm:codeAgentWantRepo");want=JSON.parse(raw)}}catch{}if(want?.repo){const match=(j.projects||[]).find(x=>String(x.repo||"").trim().toLowerCase()===String(want.repo).trim().toLowerCase());if(match){setPid(match.id);return}setForm({repo:want.repo,branch:want.branch||"main",title:String(want.repo).split("/").pop()||"",test_check:"verify",deploy_workflow:"",workflowsText:"",auto_deploy:false});}setPid(cur=>j.projects.some(x=>x.id===cur)?cur:(j.projects[0]?.id||""))}).catch(e=>{toast(e.message);setD({projects:[]})}),[]);
 useEffect(()=>{if(auth.user)load()},[auth.user?.id,load]);
 useEffect(()=>{const onRefresh=()=>{load()};addEventListener("gm:agent-projects-refresh",onRefresh);return ()=>removeEventListener("gm:agent-projects-refresh",onRefresh)},[load]);
 const p=d?.projects.find(x=>x.id===pid);
 const refreshRuns=useCallback(targetPid=>{if(!targetPid)return;api("GET","/api/agent/runs?project="+encodeURIComponent(targetPid)).then(data=>setRuns(data.runs)).catch(()=>{})},[]);
 useEffect(()=>{
  if(!pid)return;
  const controller=new AbortController(), {signal}=controller;
  setConn(null);setLessons([]);setRuns([]);
  const get=(path,apply)=>api("GET","/api/agent/"+path,undefined,signal)
   .then(data=>{if(!signal.aborted)apply(data)}).catch(error=>{if(!signal.aborted&&path.endsWith("/connect"))setConn({items:[{id:"github",status:"error",msg:error.message}]})});
  get("projects/"+pid+"/connect",setConn);
  get("projects/"+pid+"/lessons",data=>setLessons(data.lessons));
  get("runs?project="+pid,data=>setRuns(data.runs));
  return ()=>controller.abort();
 },[pid]);
 // Canlı izleme: yalnız yeni olaylar istenir
 useEffect(()=>{if(!run)return;let stop=false,after=0,timer=null;setEvents([]);const tick=async()=>{if(stop)return;try{const j=await api("GET","/api/agent/runs/"+run.id+"?after="+after);if(stop)return;after=j.total;if(j.events.length)setEvents(x=>[...x,...j.events]);setRun(r=>r&&r.id===j.id?{...r,status:j.status,mode:j.mode||r.mode,model:j.model,target:j.target||r.target,questions:j.questions,cancelRequested:["running","waiting"].includes(j.status)&&!!(j.cancelRequested||r.cancelRequested)}:r);setRuns(list=>list.map(item=>item.id===j.id?{...item,status:j.status,mode:j.mode||item.mode}:item));if(["done","failed","cancelled","interrupted","waiting_ci"].includes(j.status)){api("GET","/api/agent/projects/"+run.project_id+"/lessons").then(x=>{if(!stop)setLessons(x.lessons)}).catch(()=>{});refreshRuns(run.project_id);return}}catch(e){}timer=setTimeout(tick,1800)};tick();return()=>{stop=true;if(timer)clearTimeout(timer)}},[run?.id,refreshRuns]);
 const activeRuns=runs.filter(r=>["running","waiting"].includes(r.status));
 const act=async(k,fn)=>{if(busy)return;setBusy(k);try{return await fn()}catch(e){toast(e.message)}finally{setBusy("")}};
 const start=()=>{if(task.trim().length<8||activeRuns.length>=3)return;
  if(requestedModel&&!modelChoice0.model){setModelPicker(true);return}
  const currentTask=task.trim(), chosenMode=mode;
  return act("run",async()=>{const j=await api("POST","/api/agent/runs",{project_id:pid,task:currentTask,mode:chosenMode,model:modelChoice0.model||undefined,expertise:autoExpertise?"auto":false});setRun({id:j.id,project_id:pid,task:currentTask,mode:chosenMode,status:"running",target:{repo:p.repo,branch:p.branch,requestedModel:requestedModel||null}});setTask("");refreshRuns(pid)});
 };
 const answer=a=>act("ans",()=>api("POST","/api/agent/runs/"+run.id+"/answer",{answers:a}));
 const cancel=()=>{if(!run||run.cancelRequested)return;const id=run.id;return act("cancel",async()=>{const result=await api("POST","/api/agent/runs/"+id+"/cancel");setRun(current=>current?.id===id?{...current,cancelRequested:["running","waiting"].includes(current.status)&&(result.cancelRequested===true||result.status==="cancelling")}:current);if(result.cancelRequested===true||result.status==="cancelling")toast("Durdurma isteği gönderildi. Son durum bekleniyor.");else toast("Çalıştırmanın son durumu alınıyor.")})};
 const openRun=r=>{if(r.id===run?.id)return;setEvents([]);setRun({id:r.id,project_id:r.project_id,task:r.task,mode:r.mode||"code",status:r.status,model:r.model,target:r.target})};
 const recheck=()=>{const id=run?.id,sha=events.findLast(e=>e.t==="result")?.pr?.sha;if(!id||!sha)return;return act("recheck",async()=>{const j=await api("POST","/api/agent/runs/"+id+"/recheck",{expectedSha:sha});if(currentRun.current?.id!==id)return;setRun(current=>current?.id===id?{...current,status:j.status,questions:j.questions,cancelRequested:false}:current);setEvents(j.events||[]);refreshRuns(pid);toast(j.status==="waiting_ci"?"Kontroller hâlâ bekleniyor":"Kontroller yenilendi")})};
 const saveProject=()=>act("save",async()=>{const b={...form,repo:String(form.repo||"").trim(),...(isAdm?{workflows:String(form.workflowsText||"").split(/[\s,]+/).filter(Boolean)}:{auto_deploy:false})};delete b.workflowsText;const j=form.id?await api("PATCH","/api/agent/projects/"+form.id,b):await api("POST","/api/agent/projects",b);setForm(null);setPid(j.project.id);await load();dispatchEvent(new CustomEvent("gm:agent-projects-refresh"));toast("Proje kaydedildi")});
 const deleteProject=proj=>act("del",async()=>{if(!proj?.id||!confirm((proj.repo||proj.title||"Bu proje")+" bağlantısı ve oturum geçmişi kaldırılsın mı? GitHub deposu silinmez."))return;await api("DELETE","/api/agent/projects/"+encodeURIComponent(proj.id));setForm(f=>f?.id===proj.id?null:f);if(run?.project_id===proj.id)setRun(null);setNewKey("");await load();dispatchEvent(new CustomEvent("gm:agent-projects-refresh"));toast((proj.repo||proj.title)+" kaldırıldı")});
 const mkKey=()=>act("key",async()=>{if(p.has_key&&!confirm("Yeni anahtar oluşturulursa eskisi çalışmaz. Devam?"))return;const j=await api("POST","/api/agent/projects/"+pid+"/key");setNewKey(j.key);load()});
 const dropLesson=id=>act("l"+id,async()=>{await api("DELETE","/api/agent/lessons/"+id);setLessons(x=>x.filter(l=>l.id!==id))});
 const outputs=(()=>{const files=new Map();let pr=null,deploy=null;for(const e of events){if(e.t==="step"&&e.kind==="write"){const f=String(e.text).replace(/^[^:]+:\s*/,"");files.set(f,e.text.startsWith("Yazıldı")?"yeni/yazıldı":"düzenlendi")}if(e.t==="pr")pr=e;if(e.t==="step"&&e.kind==="deploy"){const m=String(e.text+" "+(e.detail||"")).match(/https:\/\/github\.com\/[^\s)]+\/actions\/runs\/\d+/);if(m)deploy=m[0]}}return{files:[...files.entries()],pr,deploy}})();
 // Kapsüle bağlam ver: Etkinlik çıktıları, soru rozeti ve sayfaya özel ⋯ işleri.
 useEffect(()=>{if(!run){dockSet({});return}const o=outputs;dockSet({title:run.task,live:run.status==="running",badge:run.status==="waiting"&&run.questions?.length?run.questions.length:0,
  outputs:[...o.files.map(([f,k])=>({label:f,sub:k,icon:"file"})),o.pr&&{label:"PR #"+o.pr.number,sub:o.pr.branch,icon:"branch",href:o.pr.url},o.deploy&&{label:"Yayın kaydı",icon:"rocket",href:o.deploy}].filter(Boolean),
  menu:[["running","waiting"].includes(run.status)&&{label:run.cancelRequested?"Durdurma bekleniyor":"Durdur",icon:"x",danger:true,disabled:!!run.cancelRequested||busy==="cancel",onClick:cancel},o.pr&&{label:"PR #"+o.pr.number+" aç",icon:"branch",href:o.pr.url},o.deploy&&{label:"Yayın kaydını aç",icon:"rocket",href:o.deploy},{label:"Çalıştırmayı kapat",icon:"x",onClick:()=>setRun(null)}]})},[run?.id,run?.status,run?.cancelRequested,busy,events.length]);
 useEffect(()=>()=>dockSet({}),[]);
 const result=events.findLast(e=>e.t==="result");
 const activities=useMemo(()=>[...events.filter(e=>e.t==="activity").map(e=>e.event),...(result?.activities||[])]
  .filter(e=>e?.runId===run?.id&&!e.id?.endsWith(":outcome")).reduce(upsertActivity,[]),[events,result,run?.id]);
 if(!auth.user)return html`<section><h1 class="agent-heading"><${Icon} n="gitmappAgent" s=${32}/>Kod Ajanı</h1><p class="sub">Kendi GitHub depolarınızda Kod Ajanını kullanmak için giriş yapın.</p></section>`;
 if(!d)return html`<section><h1 class="agent-heading"><${Icon} n="gitmappAgent" s=${32}/>Kod Ajanı</h1><p role="status">Yükleniyor…</p></section>`;
 const grouped=kaGroups(events.filter(e=>e.t!=="activity"));
 const running=run?.status==="running",waiting=run?.status==="waiting",activeStep=running&&!run.cancelRequested?currentActivity(activities):null;
 const statusLabel=run?.cancelRequested?"Durdurma isteği gönderildi":waiting?"Onayın veya yönlendirmen bekleniyor":running?activeStep?.text||"Sıradaki adım hazırlanıyor":null;
 const diffs=Array.isArray(result?.diffs)?result.diffs:events.findLast(e=>e.t==="pr"&&Array.isArray(e.diffs))?.diffs||[];
 const diffStats=result?.diffStats||events.findLast(e=>e.t==="pr"&&e.diffStats)?.diffStats||null;
 return html`<section class="depo kodajan" data-agent-state=${running&&!run.cancelRequested?"running":run?.status==="done"?"done":undefined}>
  <div class="depo-top"><div class="depo-h"><div><h1 class="agent-heading"><${Icon} n="gitmappAgent" s=${32}/>Kod Ajanı</h1><p class="sub">Bağlı GitHub deponuzda salt okunur soru sorun veya ayrı dalda değişiklik ve PR hazırlayın. Aynı anda en fazla 3 paralel görev çalıştırılabilir.</p></div>
   <div class="ka-row">${activeRuns.length>0&&html`<span class="chip on" role="status" aria-live="polite">${activeRuns.length}/3 aktif görev</span>`}<${DotButton} project=${pid}/><button class="btn ghost" onClick=${()=>setForm({repo:"",branch:"main",title:"",test_check:"verify",deploy_workflow:"",workflowsText:"",auto_deploy:false})}><${Icon} n="plus" s=${15}/> Proje bağla</button></div></div></div>
  ${form&&html`<div class="box ka-form"><b>${form.id?"Projeyi düzenle":"Proje bağla"}</b>
   <label>GitHub deposu<input class="in" placeholder="kullanici/proje" value=${form.repo} onInput=${e=>setForm({...form,repo:e.target.value.trim()})}/></label>
   <label>Ad<input class="in s" placeholder="Örn: Ürün Paneli" value=${form.title} onInput=${e=>setForm({...form,title:e.target.value})}/></label>
   <label>Dal<input class="in s" value=${form.branch} onInput=${e=>setForm({...form,branch:e.target.value})}/></label>
   <label>PR test kontrolünün adı<input class="in s" placeholder="verify" value=${form.test_check} onInput=${e=>setForm({...form,test_check:e.target.value})}/></label>
   ${isAdm&&html`<label>Yayın iş akışı<input class="in s" placeholder="deploy-vps.yml" value=${form.deploy_workflow} onInput=${e=>setForm({...form,deploy_workflow:e.target.value.trim()})}/></label>`}
   ${isAdm&&html`<label>Sunucu/DB iş akışları (izin listesi)<input class="in s" placeholder="db-check.yml, status-check.yml" value=${form.workflowsText} onInput=${e=>setForm({...form,workflowsText:e.target.value})}/></label>`}
   ${form.id&&html`<label>Projeye özel GitHub anahtarı (isteğe bağlı)<input class="in s" type="password" autocomplete="off" placeholder="boş: hesabındaki GitHub bağlantısı" onInput=${e=>setForm({...form,token:e.target.value})}/></label>`}
   ${isAdm&&html`<label class="ka-check"><input type="checkbox" checked=${form.auto_deploy} onChange=${e=>setForm({...form,auto_deploy:e.target.checked})}/> Testler geçerse kendisi birleştirip yayınlasın</label>`}
   <div class="ka-row"><button type="button" class="btn" disabled=${busy==="save"||!/^[\w.-]+\/[\w.-]+$/.test(String(form.repo||"").trim())} onClick=${saveProject}>Kaydet</button><button type="button" class="btn ghost" onClick=${()=>setForm(null)}>Vazgeç</button>${form.id&&html`<button type="button" class="btn ghost s" disabled=${activeRuns.some(r=>r.project_id===form.id)||busy==="del"} onClick=${()=>deleteProject(form)}><${Icon} n="trash" s=${13}/> Projeyi kaldır</button>`}</div></div>`}
  ${!d.projects.length?html`<div class="box depo-empty"><${Icon} n="bot" s=${28}/><b>Henüz bağlı proje yok</b><span>Örnek: <code>kullanici/proje</code> · test: <code>verify</code></span></div>`:html`
  <div class="ka-grid">
   <div class="ka-main">
    <div class="depo-tabs" role="tablist">${d.projects.map(x=>{const dupTitle=d.projects.some(y=>y.id!==x.id&&y.title===x.title);return html`<button key=${x.id} role="tab" aria-selected=${x.id===pid} class=${"chip"+(x.id===pid?" on":"")} disabled=${!!busy} onClick=${()=>{if(x.id!==pid){setModelPicker(false);setPid(x.id);setRun(null);setNewKey("")}}}><${Icon} n="github" s=${14}/> ${dupTitle&&x.repo?x.title+" ("+x.repo+")":x.title}</button>`})}</div>
    ${p&&html`<div class="ka-target-meta sub">${p.auto_deploy?"Testler geçerse canlıya alır":"PR açar, birleştirme sende"} · ${p.repo} · Temel dal: ${p.branch}</div>`}
    ${modelPicker&&html`<${ModelPicker} anchor=${modelPicker?.anchor||document.querySelector(".ka-prompt .model-choice-button")} models=${models} auth=${auth} sel=${modelChoice0} setSel=${chooseAgentModel} close=${()=>setModelPicker(false)} platformOnly=${true}/>`}
    <div class="ka-row" style=${{marginTop:"4px",justifyContent:"space-between",flexWrap:"wrap"}}>
     <div class="ka-row" style=${{marginTop:0}} role="group" aria-label="Çalışma kipi">
      <button type="button" class=${"chip"+(mode==="code"?" on":"")} aria-pressed=${mode==="code"} onClick=${()=>setMode("code")}><${Icon} n="branch" s=${13}/> Kodla</button>
      <button type="button" class=${"chip"+(mode==="ask"?" on":"")} aria-pressed=${mode==="ask"} onClick=${()=>setMode("ask")}><${Icon} n="eye" s=${13}/> Sor</button>
     </div>
     <label class="ka-expertise" style=${{margin:0}}><input type="checkbox" checked=${autoExpertise} onChange=${e=>setAutoExpertise(e.target.checked)}/> Göreve uygun uzmanlıkları seç</label>
    </div>
    <div class="ka-prompt workspace-prompt"><div class="prompt-editor"><${GhostTA} className="prompt-one-line" complete=${false} rows="1" wrap="soft" aria-label="Görev" placeholder=${mode==="ask"?"Depo hakkında ne öğrenmek istersin? Örn: Oturum doğrulama hangi dosyada yapılıyor?":"Ne geliştirelim? Örn: Profil sayfasına bildirim tercihleri sekmesini ekle."} value=${task} set=${setTask} onKeyDown=${e=>{if((e.metaKey||e.ctrlKey)&&e.key==="Enter"&&task.trim().length>=8)start()}}/>
     <${PromptControls} model=${html`<${ModelChoiceButton} auth=${auth} choice=${modelChoice0} catalog=${models.data} compact=${true} expanded=${!!modelPicker} open=${e=>setModelPicker(current=>current?false:{anchor:e.currentTarget})} disabled=${!!busy}/>`} sendLabel=${mode==="ask"?"Soruyu gönder":"Görevi başlat"} disabled=${task.trim().length<8||busy==="run"||activeRuns.length>=3} onSend=${start}/></div></div>
    ${run&&html`<div class="ka-run" key=${run.id}><div class="ka-runh"><b>${run.mode==="ask"?"[Sor] ":""}${run.task}</b>${run.target&&html`<span class="sub">Çalışma hedefi · ${run.target.repo} · ${run.target.branch} · İstenen model: ${run.target.requestedModel||"Otomatik"}</span>`}${run.model&&html`<span class="sub" title=${run.model}>Yanıt modeli · ${run.model}</span>`}
     ${(running||waiting)&&html`<button type="button" class="btn g s" disabled=${!!run.cancelRequested||busy==="cancel"} onClick=${cancel}><${Icon} n="stop" s=${14}/> Durdur</button>`}
    </div>
     <${WorkTrail} run=${{id:"ka:"+run.id,source:"Kod Ajanı",title:run.task,context:[run.target?.repo||p?.repo,run.target?.branch].filter(Boolean).join(" · "),
      entries:activities.filter(showActivity),running:!!(running&&!run.cancelRequested),stopped:run.status==="cancelled",
      failed:["failed","gave_up","deploy_failed"].includes(result?.status),waiting:!!(waiting||run.cancelRequested||result?.status==="waiting_ci"),
      label:statusLabel||KA_ST[result?.status==="answered"?"answered":run.status]?.[0],result:[result?.error||result?.reason,result?.note].filter(Boolean).join(" "),
      links:result?.pr?.url?[{label:"PR #"+result.pr.number+" aç",url:result.pr.url}]:[]}}/>
     ${statusLabel&&(running||waiting?html`<${RunningTaskDock} statusRole=${true} tasks=${activities.filter(e=>e.status==="running"&&showActivity(e)).map(e=>({id:e.id,label:e.text,detail:e.detail||"",command:e.meta?.command||e.detail||e.text,tool:e.tool||"code"}))} label=${statusLabel} command=${activeStep?.meta?.command||activeStep?.detail||statusLabel} metaText=${(activeStep?.meta?.command||activeStep?.detail)&&((activeStep?.meta?.command||activeStep?.detail)!==statusLabel)?statusLabel:""} cancelling=${!!run.cancelRequested||busy==="cancel"} onStop=${cancel}/>`:html`<${ConversationWorkStatus} label=${statusLabel} icon=${activeStep?activityIcon(activeStep.tool):waiting?"clock":"dot"} running=${running&&!run.cancelRequested}/>`)}
     ${!result&&!statusLabel&&html`<${ConversationWorkStatus} label=${KA_ST[run.status]?.[0]||"Çalışma kaydı açılıyor"} icon="clock" running=${false}/>`}
     ${run.status==="waiting"&&run.questions&&html`<${KaQuestions} qs=${run.questions} busy=${busy==="ans"||!!run.cancelRequested} onSend=${answer}/>`}
     ${result&&html`<div class=${"ka-result "+(KA_ST[result.status==="answered"?"answered":run.status]?.[1]||"")}><b>${{answered:"Analiz yanıtı hazır",deployed:"Canlıya alındı",merged:"Birleştirildi",pr_ready:"PR hazır, testler geçti",waiting_ci:"PR açık · kontroller bekleniyor",failed:"Tamamlanamadı",gave_up:"Ajan durdu",cancelled:"Durduruldu",deploy_failed:"Yayın başarısız"}[result.status]||result.status}</b>${result.answer&&html`<p style=${{whiteSpace:"pre-wrap",marginTop:"8px"}}>${result.answer}</p>`}${Array.isArray(result.suggestions)&&result.suggestions.length>0&&html`<ul style=${{marginTop:"6px",paddingLeft:"18px"}}>${result.suggestions.map((sg,idx)=>html`<li key=${idx}>${sg}</li>`)}</ul>`}${(result.error||result.reason)&&html`<span>${result.error||result.reason}</span>`}${result.note&&html`<span>${result.note}</span>`}${result.pr&&html` <a href=${result.pr.url} target="_blank" rel="noopener">PR #${result.pr.number}</a>`}${result.status!=="answered"&&html`<${ConversationVerification} verification=${result.verification}/>`}${run.status==="waiting_ci"&&result.pr?.sha&&html`<button type="button" class="btn g s" disabled=${!!busy} onClick=${recheck}>${busy==="recheck"?"Kontroller yenileniyor…":"Kontrolleri yenile"}</button>`}</div>`}
     ${diffs.length>0&&html`<details class="ka-debug ka-diffs" open><summary>Değişiklikler (Diff) · ${diffStats?.files??diffs.length} dosya · +${diffStats?.additions??0} −${diffStats?.deletions??0}</summary>${diffs.map(df=>html`<div key=${df.path} class="ka-diff-file" style=${{marginTop:"8px"}}><div class="ka-row" style=${{marginTop:0,justifyContent:"space-between"}}><code>${df.path}</code><small>${df.status==="added"?"Yeni":"Düzenlendi"} · +${df.additions} −${df.deletions}</small></div><pre style=${{overflowX:"auto",maxHeight:"280px",fontSize:"var(--text-xs,12px)"}}>${df.preview}</pre></div>`)}</details>`}
     ${result?.expertise&&html`<details class="ka-debug"><summary>Uzmanlık kaynakları · ${result.expertise.selection===false?"Kapalı":result.expertise.skills.length+" beceri"}</summary><ul>${result.expertise.skills.map(skill=>html`<li key=${skill.id}>${/^https:\/\//.test(skill.source)?html`<a href=${skill.source} target="_blank" rel="noopener">${skill.id}</a>`:skill.id}${skill.research.length>0&&html` · ${skill.research.length} incelenmiş kaynak`}</li>`)}</ul>${result.expertise.omitted.length>0&&html`<p>Bütçeye sığmayanlar: ${result.expertise.omitted.join(", ")}</p>`}</details>`}
     ${(activities.length>0||grouped.some(e=>["group","say","step","answers"].includes(e.t)))&&html`<details class="ka-debug"><summary>İşlem ayrıntıları</summary><${ConversationActivity} events=${activities.filter(event=>!waiting||event.status!=="waiting")} omit=${activeStep} running=${running||waiting} stopped=${run.status==="cancelled"}/><div class="ka-flow">${grouped.map((e,i)=>e.t==="group"?html`<${KaGroup} key=${i} g=${e}/>`:e.t==="say"?html`<p key=${i} class="ka-say">${e.text}</p>`:e.t==="step"?html`<div key=${i} class=${"ka-line ka-"+e.kind}><${Icon} n=${KA_KIND[e.kind]?.[0]||"dot"} s=${14}/><span>${e.text}</span>${e.detail&&/^https?:/.test(e.detail)?html`<a href=${e.detail} target="_blank" rel="noopener">Aç</a>`:e.detail?html`<details><summary>Günlük</summary><pre>${e.detail}</pre></details>`:""}</div>`:e.t==="answers"?html`<div key=${i} class="ka-line"><${Icon} n="check" s=${14}/><span>Yanıtların · ${Object.values(e.answers).join(" · ")}</span></div>`:null)}</div></details>`}
    </div>`}
    ${runs.length>0&&html`<details class="ka-hist" open=${activeRuns.length>0}><summary>Son çalıştırmalar${activeRuns.length>0?" · "+activeRuns.length+" aktif":""}</summary>${runs.slice(0,12).map(r=>html`<button key=${r.id} class=${"ka-h"+(run?.id===r.id?" on":"")} onClick=${()=>openRun(r)}><em class=${"ka-st "+(KA_ST[r.result?.status==="answered"?"answered":r.status]?.[1]||"")}>${KA_ST[r.result?.status==="answered"?"answered":r.status]?.[0]||r.status}</em><span>${r.mode==="ask"?"[Sor] ":""}${r.task}</span><small>${r.source==="oti"?"Oti · ":""}${r.created}</small></button>`)}</details>`}
   </div>
   <details class="ka-side"><summary>Proje bağlantısı ve öğrenilenler</summary>
    <div class="box"><div class="ka-row"><b>Proje bağlantısı</b><div class="ka-row" style=${{marginTop:0}}><button type="button" class="btn ghost s" onClick=${()=>setForm({...p,workflowsText:(p.workflows||[]).join(", ")})}><${Icon} n="sliders" s=${13}/> Ayarlar</button><button type="button" class="btn ghost s" disabled=${activeRuns.some(r=>r.project_id===p.id)||busy==="del"} onClick=${()=>deleteProject(p)}><${Icon} n="trash" s=${13}/> Projeyi kaldır</button></div></div>
     ${!conn?html`<p class="sub">Bağlantılar denetleniyor…</p>`:conn.items.map(x=>html`<div key=${x.id} class=${"ka-conn "+x.status}><i></i><span>${x.msg}</span></div>`)}
     ${isAdm&&html`<div class="ka-row"><button class="btn ghost s" disabled=${busy==="key"} onClick=${mkKey}><${Icon} n="link" s=${13}/> ${p?.has_key?"Oti anahtarını yenile":"Oti'ye bağla (anahtar)"}</button></div>`}
     ${isAdm&&newKey&&html`<p class="ka-key"><code>${newKey}</code><br/><small>Bir kez gösterilir. Yalnızca bu projeye gönderim yapan eski proje anahtarıdır (<code>gma_…</code>).</small></p>`}
     ${isAdm&&html`<p class="sub">Merkezi yetki, onay ve canlı sinyal için <b>Ajan Filosu anahtarı (gfa_…)</b> önerilir.</p>`}
     ${isAdm&&html`<div class="ka-row"><button type="button" class="btn s" onClick=${()=>{if(go)go("filo");else location.hash="#filo"}}><${Icon} n="key" s=${13}/> Ajan Filosu anahtarı (gfa_…) oluştur</button></div>`}</div>
    <div class="box"><b>Öğrendikleri (${lessons.length})</b>${!lessons.length?html`<p class="sub">Testlerden, yayınlardan ve ajanın kendi notlarından dersler burada birikir ve sonraki işlerde kullanılır.</p>`:html`<ul class="ka-lessons">${lessons.slice(0,20).map(l=>html`<li key=${l.id}><span>${l.text}</span><small>${l.source}</small><button class="ka-x" aria-label="Dersi sil" onClick=${()=>dropLesson(l.id)}><${Icon} n="x" s=${12}/></button></li>`)}</ul>`}</div>
   </details>
  </div>`}
 </section>`;
}
// v5.98 — Yetenek Atölyesi (yönetici): GitHub deposu, dosya ya da ZIP → Gitmapp ajanının ve MCP istemcilerinin kullandığı araçlar
const readB64=f=>new Promise((ok,bad)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(",")[1]||"");r.onerror=()=>bad(new Error("Dosya okunamadı"));r.readAsDataURL(f)});
function CapLab({toast,auth}){
 const [d,setD]=useState(null),[src,setSrc]=useState("repo"),[repo,setRepo]=useState(""),[files,setFiles]=useState([]),[zip,setZip]=useState(null),[hint,setHint]=useState(""),[busy,setBusy]=useState(""),[open,setOpen]=useState(null),[full,setFull]=useState({}),[args,setArgs]=useState({}),[res,setRes]=useState({}),[envIn,setEnvIn]=useState({}),[code,setCode]=useState({}),[newKey,setNewKey]=useState("");
 const load=useCallback(()=>api("GET","/api/caps").then(setD).catch(e=>{toast(e.message);setD({caps:[],mcp:{},runs:[]})}),[]);
 useEffect(()=>{load()},[]);
 const run=async(k,fn)=>{if(busy)return;setBusy(k);try{return await fn()}catch(e){toast(e.message)}finally{setBusy("")}};
 const getFull=async id=>{const j=await api("GET","/api/caps/"+id);setFull(x=>({...x,[id]:j.cap}));return j.cap};
 const toggle=async id=>{if(open===id)return setOpen(null);setOpen(id);if(!full[id])await getFull(id).catch(e=>toast(e.message))};
 const pickFiles=async e=>{const fs=[...(e.target.files||[])];e.target.value="";const out=[];for(const f of fs.slice(0,200)){if(f.size>600000)continue;const t=await f.text();if(t.includes("\u0000"))continue;out.push({p:f.webkitRelativePath||f.name,t})}if(!out.length)return toast("Okunabilir metin dosyası seçilmedi");setFiles(out)};
 const pickZip=e=>{const f=e.target.files&&e.target.files[0];e.target.value="";if(!f)return;if(!/\.zip$/i.test(f.name))return toast("Bir .zip dosyası seç");if(f.size>1800000)return toast("ZIP en fazla 1,8 MB olabilir. node_modules ve görseller olmadan sıkıştır ya da depo adını kullan.");setZip(f)};
 const ready=src==="repo"?repo.trim().length>2:src==="files"?files.length>0:!!zip;
 const analyze=()=>run("an",async()=>{let source;if(src==="repo")source={kind:"repo",url:repo.trim()};else if(src==="files")source={kind:"files",files};else source={kind:"zip",name:zip.name,b64:await readB64(zip)};
  const j=await api("POST","/api/caps/analyze",{source,hint:hint.trim()});setFull(x=>({...x,[j.cap.id]:j.cap}));setOpen(j.cap.id);setRepo("");setFiles([]);setZip(null);setHint("");toast("“"+j.cap.name+"” hazır: "+j.cap.tools.length+" araç · incele, dene, etkinleştir");load()});
 const patch=(id,b,msg)=>run("p"+id,async()=>{const j=await api("PATCH","/api/caps/"+id,b);setFull(x=>({...x,[id]:j.cap}));msg&&toast(msg);load()});
 const saveEnv=id=>run("e"+id,async()=>{const j=await api("PUT","/api/caps/"+id+"/env",{env:envIn[id]||{}});setFull(x=>({...x,[id]:j.cap}));setEnvIn(x=>({...x,[id]:{}}));toast("Gizli anahtarlar şifreli kaydedildi");load()});
 const tryTool=(cap,t)=>run("r"+cap.id+t.name,async()=>{let a;const raw=args[cap.id+t.name]??JSON.stringify(t.example||{},null,1);try{a=JSON.parse(raw||"{}")}catch(e){return toast("Girdi geçerli JSON olmalı")}const j=await api("POST","/api/caps/"+cap.id+"/run",{tool:t.name,args:a});setRes(x=>({...x,[cap.id+t.name]:j}));load()});
 const saveCode=(cap,t)=>{const tools=cap.tools.map(x=>x.name===t.name?{...x,code:code[cap.id+t.name]}:x);patch(cap.id,{tools},"Araç kodu kaydedildi")};
 const del=cap=>{if(!confirm("“"+cap.name+"” yeteneği silinsin mi? Araçları Gitmapp ajanından ve MCP'den kalkar."))return;run("d"+cap.id,async()=>{await api("DELETE","/api/caps/"+cap.id);if(open===cap.id)setOpen(null);toast("Yetenek silindi");load()})};
 const mkKey=()=>{if(d?.mcp?.key&&!confirm("Yeni anahtar oluşturulursa eskisi çalışmaz. Devam edilsin mi?"))return;run("key",async()=>{const j=await api("POST","/api/caps/mcp-key");setNewKey(j.key);load()})};
 const dropKey=()=>{if(!confirm("MCP anahtarı silinsin mi? Bağlı istemciler erişemez."))return;run("key",async()=>{await api("DELETE","/api/caps/mcp-key");setNewKey("");load()})};
 const copy=t=>{try{navigator.clipboard.writeText(t);toast("Kopyalandı")}catch(e){}};
 if(!auth.user?.admin)return html`<section><h1>Yetenek Atölyesi</h1><p class="sub">Bu sayfa yalnızca yönetici içindir.</p></section>`;
 if(!d)return html`<section><h1>Yetenek Atölyesi</h1><p role="status">Yükleniyor…</p></section>`;
 const mcpUrl=API+"/api/mcp",keyTxt=newKey||"GITMAPP_MCP_ANAHTARI";
 const ST={taslak:["Taslak","İncele, dene ve etkinleştir"],etkin:["Etkin","Gitmapp ajanı ve MCP kullanıyor"],kapali:["Kapalı","Kullanılmıyor"]};
 return html`<section class="depo caplab">
  <div class="depo-top"><div class="depo-h"><div><h1>Yetenek Atölyesi</h1><p class="sub">Gitmapp kendini geliştirsin: bir GitHub deposu, indirdiğin dosyalar ya da bir ZIP ver; yapay zekâ kodu çalıştırmadan okur ve içinden Gitmapp'in kullanabileceği araçlar üretir. Etkinleştirdiğin araçları Stüdyo ve Asistan istekleri sırasında kullanır, MCP destekleyen uygulamalar da bu araçlara bağlanabilir.</p></div></div></div>

  <div class="box cl-src">
   <div class="depo-tabs" role="tablist">${[["repo","GitHub deposu","github"],["files","Dosya yükle","paperclip"],["zip","ZIP yükle","download"]].map(([k,l,ic])=>html`<button key=${k} role="tab" aria-selected=${src===k} class=${"chip"+(src===k?" on":"")} onClick=${()=>setSrc(k)}><${Icon} n=${ic} s=${13}/> ${l}</button>`)}</div>
   ${src==="repo"&&html`<input class="in" aria-label="GitHub deposu" placeholder="kullanici/depo ya da https://github.com/kullanici/depo" value=${repo} onInput=${e=>setRepo(e.target.value)} onKeyDown=${e=>{if(e.key==="Enter"&&ready)analyze()}}/>`}
   ${src==="files"&&html`<label class="cl-drop"><input type="file" multiple aria-label="Kaynak dosyaları" onChange=${pickFiles}/><${Icon} n="paperclip" s=${16}/> ${files.length?files.length+" dosya seçildi: "+files.slice(0,4).map(f=>f.p.split("/").pop()).join(", ")+(files.length>4?"…":""):"GitHub'dan indirdiğin kaynak dosyalarını seç (README, server.py, index.ts…)"}</label>`}
   ${src==="zip"&&html`<label class="cl-drop"><input type="file" accept=".zip,application/zip" aria-label="ZIP dosyası" onChange=${pickZip}/><${Icon} n="download" s=${16}/> ${zip?zip.name+" · "+Math.round(zip.size/1024)+" KB":"GitHub'da Code › Download ZIP ile indirdiğin dosyayı seç (en fazla 1,8 MB)"}</label>`}
   <input class="in s" aria-label="Ne istiyorsun" placeholder="İsteğe bağlı: Gitmapp bundan ne kazansın? (ör. faturaları sorgulasın, hava durumunu getirsin)" value=${hint} onInput=${e=>setHint(e.target.value)}/>
   <div class="cl-go"><button class="btn" disabled=${!ready||!!busy} onClick=${analyze}><${Icon} n="sparkles" s=${15}/> ${busy==="an"?"Kod okunuyor, araçlar yazılıyor…":"Yeteneğe dönüştür"}</button><span class="sub">Kod sunucuda çalıştırılmaz; node_modules ve .env gibi dosyalar okunmaz. Kredi kullanır.</span></div>
  </div>

  ${!d.caps.length?html`<div class="box depo-empty"><${Icon} n="sparkles" s=${28}/><b>Henüz yetenek yok</b><span>Bir MCP sunucusu, bir API istemcisi ya da bir kütüphane deposu dene: ör. <code>modelcontextprotocol/servers</code> içindeki bir sunucu.</span></div>`:html`<div class="cl-list">${d.caps.map(c0=>{const c=full[c0.id]||c0,isOpen=open===c.id,st=ST[c.status]||ST.taslak;return html`<div key=${c.id} class=${"box cl-cap"+(c.status==="etkin"?" on":"")}>
   <button class="cl-head" aria-expanded=${isOpen} onClick=${()=>toggle(c.id)}><${Icon} n=${isOpen?"chevDown":"chevRight"} s=${15}/><div><b>${c.name}</b><span>${c.summary}</span><small>${c.source} · ${c.tools.length} araç${c.runs?.n?" · "+c.runs.n+" çalıştırma":""}</small></div><em class=${"cl-st "+c.status} title=${st[1]}>${st[0]}</em></button>
   ${isOpen&&html`<div class="cl-body">
    ${c.env.length>0&&html`<div class="cl-env"><b>Gizli anahtarlar</b>${c.env.map(e=>html`<label key=${e.name}><span>${e.name} ${e.set?html`<i class="cl-ok">kayıtlı</i>`:html`<i class="cl-miss">eksik</i>`}${e.help&&html` · <small>${e.help}</small>`}</span><input class="in s" type="password" autocomplete="off" placeholder=${e.set?"Değiştirmek için yaz":"Değer"} value=${envIn[c.id]?.[e.name]||""} onInput=${ev=>setEnvIn(x=>({...x,[c.id]:{...(x[c.id]||{}),[e.name]:ev.target.value}}))}/></label>`)}<button class="btn s" disabled=${!!busy||!Object.values(envIn[c.id]||{}).some(Boolean)} onClick=${()=>saveEnv(c.id)}>Kaydet</button></div>`}
    ${c.tools.map(t=>{const k=c.id+t.name,r=res[k];return html`<div key=${t.name} class="cl-tool"><div class="cl-th"><code>${c.slug}__${t.name}</code><b>${t.title}</b>${t.readOnly?html`<em class="cl-ro">okur</em>`:html`<em class="cl-rw">değiştirir</em>`}</div><p>${t.description}</p>
     ${t.code!=null&&html`<div class="cl-try"><textarea class="in s" rows="2" aria-label=${t.name+" girdisi"} value=${args[k]??JSON.stringify(t.example||{},null,1)} onInput=${e=>setArgs(x=>({...x,[k]:e.target.value}))}></textarea><button class="btn g s" disabled=${!!busy} onClick=${()=>tryTool(c,t)}><${Icon} n="play" s=${13}/> ${busy==="r"+k?"Çalışıyor…":"Dene"}</button></div>
      ${r&&html`<pre class=${"cl-res"+(r.ok?"":" err")} role="status">${r.ok?JSON.stringify(r.result,null,2).slice(0,4000):"Hata: "+r.error}${r.logs?.length?"\n— günlük —\n"+r.logs.join("\n"):""}<small>${r.ms} ms</small></pre>`}
      <details class="cl-code"><summary>Kodu incele / düzenle</summary><textarea class="in s mono" rows="8" aria-label=${t.name+" kodu"} value=${code[k]??t.code} onInput=${e=>setCode(x=>({...x,[k]:e.target.value}))}></textarea>${code[k]!=null&&code[k]!==t.code&&html`<button class="btn s" disabled=${!!busy} onClick=${()=>saveCode(c,t)}>Kodu kaydet</button>`}</details>`}
    </div>`})}
    <div class="cl-acts">${c.status!=="etkin"?html`<button class="btn" disabled=${!!busy} onClick=${()=>patch(c.id,{status:"etkin"},"“"+c.name+"” etkin: Gitmapp ajanı ve MCP kullanabilir")}><${Icon} n="check" s=${14}/> Etkinleştir</button>`:html`<button class="btn g" disabled=${!!busy} onClick=${()=>patch(c.id,{status:"kapali"},"Yetenek kapatıldı")}>Kapat</button>`}<button class="btn g" disabled=${!!busy} onClick=${()=>del(c)}><${Icon} n="trash" s=${14}/> Sil</button><span class="sub">Etkinleştirmeden önce her aracı dene ve kodunu incele: araçlar senin yetkinle internete istek atabilir.</span></div>
   </div>`}</div>`})}</div>`}

  <div class="box cl-mcp"><h3><${Icon} n="server" s=${16}/> MCP bağlantısı</h3><p class="sub">Etkin yeteneklerin (${d.mcp.tools||0} araç) MCP sunucusu olarak da sunulur. VS Code gibi MCP destekleyen bir çalışma ortamına ekleyebilirsin.</p>
   <div class="cl-row"><code>${mcpUrl}</code><button class="btn g s" onClick=${()=>copy(mcpUrl)}>Kopyala</button></div>
   <div class="cl-row">${d.mcp.key?html`<span>Anahtar: …${d.mcp.key.last4}</span>`:html`<span class="sub">Henüz anahtar yok</span>`}<button class="btn s" disabled=${!!busy} onClick=${mkKey}>${d.mcp.key?"Yeni anahtar oluştur":"Anahtar oluştur"}</button>${d.mcp.key&&html`<button class="lnk" onClick=${dropKey}>Anahtarı sil</button>`}</div>
   ${newKey&&html`<div class="box cl-key" role="status"><b>Anahtar bir kez gösterilir, şimdi kopyala:</b><code>${newKey}</code><button class="btn s" onClick=${()=>copy(newKey)}>Kopyala</button></div>`}
   <details><summary>Kurulum komutları</summary><pre class="cl-res">${`# VS Code (.vscode/mcp.json)
{"servers":{"gitmapp":{"type":"http","url":"${mcpUrl}","headers":{"Authorization":"Bearer ${keyTxt}"}}}}`}</pre></details>
  </div>

  ${d.runs.length>0&&html`<div class="box"><h3>Son çalıştırmalar</h3><ol class="depo-list">${d.runs.map((r,i)=>html`<li key=${i}><span>${r.ok?"✓":"✗"} <b>${r.cap}</b> · ${r.tool} <small>(${({dene:"deneme",ajan:"Gitmapp ajanı",mcp:"MCP"})[r.via]||r.via}, ${r.ms} ms)</small>${r.error?html` — ${r.error}`:""}</span><small>${r.created}</small></li>`)}</ol></div>`}
 </section>`;
}
function FigmaLibrary({auth,openAuth,toast,apiOn,go}){
 const [d,setD]=useState(null),[cat,setCat]=useState(""),[sel,setSel]=useState([]),[qx,setQx]=useState(""),[busy,setBusy]=useState(""),[big,setBig]=useState(null),[tab,setTab]=useState("galeri"),[logs,setLogs]=useState(null),[paste,setPaste]=useState(false),[pasteTxt,setPasteTxt]=useState("");
 const [pending,setPending]=useState(()=>{const p=figmaPayload();if(p)return p;try{return JSON.parse(sessionStorage.getItem("figmaPending")||"null")}catch(e){return null}});
 const [ok,setOk]=useState(()=>!!LS.get("figmaOk",false));
 const [ft,setFt]=useState(null),[furl,setFurl]=useState(""),[ftok,setFtok]=useState(""),[showBm,setShowBm]=useState(false),[fres,setFres]=useState(null);
 const bm=useMemo(figmaBookmarklet,[]);const bmRef=useCallback(el=>{if(el)el.setAttribute("href",bm)},[bm]);
 const load=useCallback(()=>api("GET","/api/figma/items").then(setD).catch(e=>{setD({items:[],cats:{},progress:{}});toast(e.message)}),[]);
 useEffect(()=>{if(auth.user&&apiOn){load();api("GET","/api/figma/token").then(setFt).catch(()=>setFt({connected:false}))}},[auth.user?.id,apiOn]);
 const working=!!(d&&(d.progress?.waiting||d.progress?.running));
 useEffect(()=>{if(!working)return;const t=setInterval(load,1500);return()=>clearInterval(t)},[working]);
 useEffect(()=>{if(tab==="gecmis")api("GET","/api/figma/log").then(j=>setLogs(j.log)).catch(e=>toast(e.message))},[tab,d]);
 const run=async(k,fn)=>{if(busy)return;setBusy(k);try{await fn()}catch(e){toast(e.message)}finally{setBusy("")}};
 const doImport=(p)=>run("imp",async()=>{const j=await api("POST","/api/figma/import",{items:p.items,src:p.src||"",consent:true});LS.set("figmaOk",true);setOk(true);try{sessionStorage.removeItem("figmaPending")}catch(e){}setPending(null);toast(j.added+" yeni tasarım eklendi"+(j.skipped?" · "+j.skipped+" zaten vardı":"")+", görseller indiriliyor");load()});
 // Tek tuş: daha önce onay verdiysen yer iminden gelen liste kendiliğinden içe aktarılır
 useEffect(()=>{if(pending&&ok&&auth.user&&apiOn&&!busy)doImport(pending)},[!!pending,ok,auth.user?.id,apiOn]);
 if(!apiOn)return html`<section><h1>Figma Kütüphanesi</h1><p class="sub" role="status">Sunucuya bağlanılıyor…</p></section>`;
 if(!auth.user)return html`<section class="depo"><h1>Figma Kütüphanesi</h1><p class="sub">Figma Community'deki mobil uygulama tasarımlarının kapak görsellerini tek tıkla topla, şablon, UI kit, wireframe gibi kategorilere ayır, ZIP olarak indir ya da projelerinde kullan.${pending?html` <b>${pending.items.length} tasarım seni bekliyor; giriş yapınca aktarılacak.</b>`:""}</p><button class="btn" onClick=${()=>openAuth("Figma Kütüphanesi için giriş yap.")}>Giriş yap</button></section>`;
 if(!d)return html`<section><h1>Figma Kütüphanesi</h1><p role="status">Yükleniyor…</p></section>`;
 const cats=d.cats||{},items=d.items||[],P=d.progress||{};
 const counts=items.reduce((m,a)=>(m[a.category]=(m[a.category]||0)+1,m),{});
 const ql=qx.trim().toLocaleLowerCase("tr");
 const shown=items.filter(a=>(!cat||a.category===cat)&&(!ql||(a.title+" "+a.creator+" "+a.tags).toLocaleLowerCase("tr").includes(ql)));
 const togg=id=>setSel(v=>v.includes(id)?v.filter(i=>i!==id):[...v,id]);
 const assign=k=>run("as",async()=>{const j=await api("POST","/api/figma/assign",{ids:sel,category:k});toast(j.count+" tasarım → "+cats[k].label);setSel([]);load()});
 const auto=all=>run("auto",async()=>{const j=await api("POST","/api/figma/auto",all?{all:true}:{});toast(j.count?j.count+" tasarımın kategorisi güncellendi":"Değişiklik yok, kategoriler zaten güncel");load()});
 const del=ids=>{if(!confirm(ids.length+" tasarım kütüphaneden silinsin mi?"))return;run("del",async()=>{const j=await api("POST","/api/figma/delete",{ids});toast(j.count+" tasarım silindi");setSel(v=>v.filter(i=>!ids.includes(i)));load()})};
 const addCat=()=>{const label=prompt("Yeni kategori adı (ör. Banka Uygulamaları):");if(!label)return;const keywords=prompt("Otomatik öneri için anahtar kelimeler (virgülle, isteğe bağlı):","")||"";run("cat",async()=>{const j=await api("POST","/api/figma/cats",{label,keywords});setD(x=>({...x,cats:j.cats}));toast("Kategori eklendi: "+label);if(sel.length&&confirm("Seçili "+sel.length+" tasarım bu kategoriye taşınsın mı?")){const r=await api("POST","/api/figma/assign",{ids:sel,category:j.key});setSel([]);toast(r.count+" tasarım taşındı")}load()})};
 const delCat=k=>{if(!confirm("“"+cats[k].label+"” kategorisi silinsin mi? İçindeki tasarımlar Diğer'e taşınır."))return;run("dc",async()=>{const j=await api("DELETE","/api/figma/cats/"+encodeURIComponent(k));setD(x=>({...x,cats:j.cats}));if(cat===k)setCat("");load()})};
 const zipDl=(qs,name)=>run("zip",()=>depoDownload("/api/figma/zip"+qs,name));
 const studio=a=>go("studio",{prompt:`Figma Kütüphanemdeki “${a.title}”${a.creator?" ("+a.creator+")":""} mobil uygulama tasarımını referans alarak benzer düzende, kendi markama uyarlanabilir bir mobil uygulama ekranı hazırla. Referans görsel: ${a.url}`});
 const pastedImport=()=>{try{const j=JSON.parse(pasteTxt);const p=Array.isArray(j)?{items:j}:j;if(!Array.isArray(p.items))throw 0;setPaste(false);setPasteTxt("");setPending(p)}catch(e){toast("Geçerli bir liste yapıştır (yer iminin ürettiği JSON).")}};
 const connectFt=()=>run("tok",async()=>{const j=await api("POST","/api/figma/token",{token:ftok.trim()});setFt(j);setFtok("");toast("Figma bağlandı"+(j.handle?" · @"+j.handle:""))});
 const dropFt=()=>{if(!confirm("Figma anahtarı Gitmapp'ten silinsin mi?"))return;run("tok",async()=>{setFt(await api("DELETE","/api/figma/token"))})};
 const fileImport=()=>run("file",async()=>{if(!ok&&!confirm("Bu tasarımları lisanslarına uygun kullanacağını onaylıyor musun? (Community dosyalarının çoğu CC BY 4.0: yazara atıf ver.)"))return;const j=await api("POST","/api/figma/file",{url:furl.trim(),consent:true});LS.set("figmaOk",true);setOk(true);setFres(j);setFurl("");toast(j.added?j.added+" ekran eklendi · görseller indiriliyor":"Bu dosyadaki ekranlar zaten kütüphanede");load()});
 const st=a=>a.status==="hazir"?"":a.status==="hata"?"Hata":"İndiriliyor";
 return html`<section class="depo figma-lib">
  <div class="depo-top"><div class="depo-h"><div><h1>Figma Kütüphanesi</h1><p class="sub">Figma'daki modern uygulama tasarımlarının ekranlarını çek, sektörlere ayır, indir ya da projelerinde referans olarak kullan.</p></div></div>
   <div class="depo-acts">
    <button class="btn" disabled=${!!busy} onClick=${()=>auto(false)}><${Icon} n="sparkles" s=${15}/> ${busy==="auto"?"Ayrıştırılıyor…":"Otomatik kategorile"}</button>
    <button class="btn g" disabled=${!!busy||!P.done} onClick=${()=>zipDl(cat?"?cat="+encodeURIComponent(cat):"","figma-kutuphanesi"+(cat?"-"+cat:"")+".zip")}><${Icon} n="download" s=${15}/> ${busy==="zip"?"Hazırlanıyor…":cat?(cats[cat]?.label||cat)+" ZIP":"Tümünü indir (ZIP)"}</button>
   </div></div>

  <div class="box figma-file">
   <div class="figma-fh"><${Icon} n="layers" s=${18}/><div><strong>Figma dosyasından içe aktar</strong><span>Önerilen yol: tasarımın her ekranı yüksek çözünürlükte (2x PNG) gelir ve sektörüne göre kategorilenir.</span></div>${ft?.connected&&html`<span class="figma-on" title=${"Anahtar …"+ft.last4}><${Icon} n="check" s=${13}/> Figma bağlı</span>`}</div>
   ${ft&&!ft.connected?html`<div class="figma-step"><b>1</b><div><strong>Figma'yı bir kez bağla</strong><span>Figma'da <a href="https://www.figma.com/settings" target="_blank" rel="noopener">Settings › Security › Personal access tokens</a> bölümünden “Generate new token” de, <i>File content: Read</i> izni yeterli. Anahtar şifreli saklanır, yalnızca senin dosyalarını okumak için kullanılır.</span>
     <div class="figma-row"><input class="in s" type="password" autocomplete="off" aria-label="Figma kişisel erişim anahtarı" placeholder="figd_…" value=${ftok} onInput=${e=>setFtok(e.target.value)} onKeyDown=${e=>{if(e.key==="Enter"&&ftok.trim())connectFt()}}/><button class="btn s" disabled=${!ftok.trim()||!!busy} onClick=${connectFt}>${busy==="tok"?"Kontrol ediliyor…":"Bağla"}</button></div></div></div>`:""}
   <div class="figma-step"><b>${ft&&!ft.connected?2:1}</b><div><strong>Tasarımı kendi Figma hesabına kopyala</strong><span>Figma Community'de beğendiğin tasarımı aç (ör. <a href="https://www.figma.com/community/mobile-apps?resource_type=files&editor_type=figma" target="_blank" rel="noopener">mobil uygulamalar</a>), sağ üstteki <b>Open in Figma</b> düğmesine bas. Açılan dosyanın adres çubuğundaki bağlantıyı kopyala.</span></div></div>
   <div class="figma-step"><b>${ft&&!ft.connected?3:2}</b><div><strong>Bağlantıyı yapıştır</strong>
     <div class="figma-row"><input class="in s" type="url" aria-label="Figma dosya bağlantısı" placeholder="https://www.figma.com/design/…" value=${furl} disabled=${!ft?.connected} onInput=${e=>setFurl(e.target.value)} onKeyDown=${e=>{if(e.key==="Enter"&&furl.trim())fileImport()}}/><button class="btn s" disabled=${!ft?.connected||!furl.trim()||!!busy} onClick=${fileImport}><${Icon} n="download" s=${14}/> ${busy==="file"?"Ekranlar okunuyor…":"İçe aktar"}</button></div>
     ${fres&&html`<span class="figma-res" role="status"><b>${fres.file}</b> · ${fres.frames} ekran bulundu, ${fres.added} yeni eklendi${fres.skipped?" · "+fres.skipped+" atlandı":""}</span>`}
     ${ft?.connected&&html`<button class="lnk" onClick=${dropFt}>Figma bağlantısını kaldır</button>`}</div></div>
  </div>

  <div class="box figma-one">
   <button class="figma-alt" aria-expanded=${showBm} onClick=${()=>setShowBm(!showBm)}><${Icon} n=${showBm?"chevDown":"chevRight"} s=${14}/> Diğer yol: Community listesinden yalnızca kapak görsellerini topla (yer imi)</button>
   ${showBm&&html`<div>
   <div class="figma-step"><b>1</b><div><strong>Düğmeyi yer imlerine sürükle</strong><span>Bir kez yapman yeterli.</span></div>
    <a ref=${bmRef} class="btn figma-bm" draggable="true" onClick=${e=>{e.preventDefault();toast("Bu düğmeyi tıklama: tarayıcının yer imi çubuğuna sürükle.")}} title="Yer imleri çubuğuna sürükle"><${Icon} n="bookmark" s=${15}/> Gitmapp'e gönder</a></div>
   <div class="figma-step"><b>2</b><div><strong>Figma'da bir listeyi aç ve yer imine tıkla</strong><span>Ör. <a href="https://www.figma.com/community/mobile-apps?resource_type=files&editor_type=figma" target="_blank" rel="noopener">figma.com/community/mobile-apps</a>. Sayfa kendiliğinden kaydırılır, tüm kartlar toplanır ve buraya gelir; görseller en yüksek çözünürlükte indirilir.</span></div></div>
   <div class="figma-step"><b>3</b><div><strong>Kategorilere yerleştir</strong><span>Gelen tasarımlar Şablon, UI Kit, Wireframe, E-ticaret… diye kendiliğinden ayrılır; seçip istediğin kategoriye taşıyabilirsin.</span></div></div>
   <button class="btn g s" onClick=${()=>setPaste(!paste)}><${Icon} n="paperclip" s=${13}/> Yer imi çalışmazsa: listeyi yapıştır</button>
   ${paste&&html`<div class="figma-paste"><textarea aria-label="Örnek kayıt listesi" class="in" rows="4" placeholder='[{"id":"1234567890","t":"Başlık","i":"https://…/kapak.png"}]' value=${pasteTxt} onInput=${e=>setPasteTxt(e.target.value)}></textarea><button class="btn s" onClick=${pastedImport}>Listeyi al</button></div>`}
  </div>`}
  </div>

  ${pending&&html`<div class="box figma-pending" role="status"><${Icon} n="inbox" s=${20}/><div><b>${pending.items.length} tasarım geldi</b><span>${String(pending.src||"").replace(/^https?:\/\/(www\.)?/,"").slice(0,80)}</span></div>
   ${ok?html`<span class="sub">${busy==="imp"?"Aktarılıyor…":""}</span>`:html`<label class="depo-ok"><input type="checkbox" checked=${false} onChange=${e=>{if(e.target.checked)doImport(pending)}}/> Bu görselleri lisanslarına uygun kullanacağım (Community dosyalarının çoğu CC BY 4.0: yazara atıf ver). Onaylayınca aktarılır; bir dahakine tek tıkla.</label>`}
   <button class="btn g s" onClick=${()=>{try{sessionStorage.removeItem("figmaPending")}catch(e){}setPending(null)}}>Vazgeç</button></div>`}

  ${working&&html`<div class="box depo-prog" role="status"><span class="spin"></span><b>Görseller indiriliyor</b><span>${P.done} hazır · ${P.waiting} sırada${P.failed?" · "+P.failed+" hata":""}</span></div>`}
  ${!working&&P.failed>0&&html`<div class="box depo-st err" role="alert">${P.failed} görsel indirilemedi. <button class="btn g s" onClick=${()=>run("rt",async()=>{const j=await api("POST","/api/figma/retry",{});toast(j.count+" görsel yeniden deneniyor");load()})}><${Icon} n="refresh" s=${13}/> Yeniden dene</button></div>`}

  <div class="depo-tabs" role="tablist">${[["galeri","Tasarımlar",items.length],["gecmis","İşlem geçmişi",0]].map(([k,l,n])=>html`<button role="tab" aria-selected=${tab===k} class=${"chip"+(tab===k?" on":"")} onClick=${()=>setTab(k)}>${l}${n?html` <small>${n}</small>`:""}</button>`)}</div>

  ${tab==="gecmis"&&html`<div class="box">${logs===null?html`<p role="status">Yükleniyor…</p>`:!logs.length?html`<p class="sub">Henüz işlem yok.</p>`:html`<ol class="depo-list">${logs.map((l,i)=>html`<li key=${i}><span><b>${l.action}</b> — ${l.detail}</span><small>${l.created}</small></li>`)}</ol>`}</div>`}

  ${tab==="galeri"&&html`<div>
   ${!items.length?html`<div class="box depo-empty"><${Icon} n="layers" s=${28}/><b>Kütüphane boş</b><span>Yukarıya bir Figma dosya bağlantısı yapıştır; tasarımın ekranları burada sektörüne göre kategorilere ayrılmış olarak görünecek.</span></div>`:html`<div>
   <div class="depo-filter"><button class=${"chip"+(!cat?" on":"")} onClick=${()=>setCat("")}>Tümü <small>${items.length}</small></button>
    ${Object.entries(cats).filter(([k,c])=>counts[k]||c.custom).map(([k,c])=>html`<button key=${k} class=${"chip"+(cat===k?" on":"")} onClick=${()=>setCat(k)}>${c.label} <small>${counts[k]||0}</small></button>`)}
    <button class="chip" onClick=${addCat} title="Yeni kategori"><${Icon} n="plus" s=${13}/> Kategori</button>
    ${cat&&cats[cat]?.custom&&html`<button class="btn g s" onClick=${()=>delCat(cat)}><${Icon} n="trash" s=${13}/> Kategoriyi sil</button>`}</div>
   <div class="depo-filter figma-bar"><input class="in s" type="search" aria-label="Ara" placeholder="Ara: başlık, yazar, etiket" value=${qx} onInput=${e=>setQx(e.target.value)} style=${{flex:"1 1 200px"}}/>
    <button class="btn g s" onClick=${()=>setSel(shown.map(a=>a.id))}>Görünenleri seç (${shown.length})</button>
    ${sel.length>0&&html`<span class="sub"><b>${sel.length}</b> seçili</span>
     <select class="in s" aria-label="Seçilenleri taşı" value="" onChange=${e=>{if(e.target.value)assign(e.target.value)}}><option value="">Seçilenleri taşı…</option>${Object.entries(cats).map(([k,c])=>html`<option value=${k}>${c.label}</option>`)}</select>
     <button class="btn g s" onClick=${()=>zipDl("?ids="+sel.join(","),"figma-secilenler.zip")}><${Icon} n="download" s=${13}/> Seçilenleri indir</button>
     <button class="btn g s" onClick=${()=>del(sel)}><${Icon} n="trash" s=${13}/> Sil</button>
     <button class="btn g s" onClick=${()=>setSel([])}>Seçimi temizle</button>`}
    <button class="btn g s" title="Elle seçtiklerin dahil tüm kategorileri anahtar kelimelere göre yeniden ayır" onClick=${()=>{if(confirm("Elle seçtiğin kategoriler dahil tümü yeniden ayrılsın mı?"))auto(true)}}><${Icon} n="refresh" s=${13}/> Tümünü yeniden ayır</button></div>
   ${!shown.length?html`<p class="sub">Bu filtrede tasarım yok.</p>`:html`<div class="depo-grid">${shown.map(a=>html`<div class=${"depo-asset"+(sel.includes(a.id)?" on":"")} key=${a.id}>
    <button type="button" class="depo-thumb" onClick=${()=>a.url?setBig(a):togg(a.id)} aria-label=${a.title+" görselini büyüt"}>${a.url?html`<img src=${a.url} alt=${a.title} loading="lazy"/>`:html`<span class="figma-wait">${st(a)}${a.error?html`<small>${a.error}</small>`:""}</span>`}</button>
    <label class="depo-pick" title="Seç"><input type="checkbox" checked=${sel.includes(a.id)} onChange=${()=>togg(a.id)}/></label>
    <div class="depo-info"><b title=${a.title}>${a.title}</b><span>${a.creator||"—"}${a.w?" · "+a.w+"×"+a.h:""}${a.bytes?" · "+fmtBytes(a.bytes):""}</span>
     <select class="in s" aria-label="Kategori" value=${a.category} onChange=${e=>run("p"+a.id,async()=>{const j=await api("PATCH","/api/figma/items/"+a.id,{category:e.target.value});setD(x=>({...x,items:x.items.map(y=>y.id===a.id?j.item:y)}))})}>${Object.entries(cats).map(([k,c])=>html`<option value=${k}>${c.label}</option>`)}</select>
     <div class="depo-btns">
      <a class="btn g s" title="Figma'da aç" href=${a.page} target="_blank" rel="noopener"><${Icon} n="external" s=${13}/></a>
      ${a.url&&html`<button class="btn g s" title="Bu tasarımdan Stüdyo'da başla" onClick=${()=>studio(a)}><${Icon} n="wand" s=${13}/></button>
      <button class="btn g s" title="Görsel adresini kopyala" onClick=${()=>copyText(a.url,toast,"Görsel adresi kopyalandı")}><${Icon} n="link" s=${13}/></button>
      <a class="btn g s" title="İndir" href=${a.url} download=${a.title} target="_blank" rel="noopener"><${Icon} n="download" s=${13}/></a>`}
      <button class="btn g s" title="Sil" onClick=${()=>del([a.id])}><${Icon} n="trash" s=${13}/></button></div></div></div>`)}</div>`}
   </div>`}</div>`}

  ${big&&html`<div class="depo-lb" role="dialog" aria-modal="true" aria-label=${big.title} onClick=${e=>{if(e.target===e.currentTarget)setBig(null)}}>
   <img src=${big.url} alt=${big.title}/>
   <div><b>${big.title}</b><span>${big.creator||"—"} · ${big.w}×${big.h} · ${cats[big.category]?.label||""}</span>
    <a href=${big.page} target="_blank" rel="noopener">Figma'da aç ↗</a>
    <button class="btn s" onClick=${()=>{setBig(null);studio(big)}}><${Icon} n="wand" s=${13}/> Stüdyo'da başla</button>
    <button class="btn g s" onClick=${()=>setBig(null)}>Kapat</button></div></div>`}
 </section>`;
}
const KAT_VIEWS=[["magaza","Keşfet","compass"],["sablonlar","Şablonlar","appWindow"],["temalar","Temalar","palette"],["beceriler","Beceriler","brain"],["elementler","Elementler","grid"],["baglantilar","Bağlantılar","plug"],["ui-kitler","UI Kitler","layers"],["efektler","Efektler","sparkles"],["figma","Figma Kütüphanesi","pen"],["depo","Depo","box"]];
function CatalogWorkspaceNav({page,go}){
 const more=useRef(null);
 const primary=KAT_VIEWS.slice(0,7);
 const current=KAT_VIEWS.find(item=>item[0]===page);
 const secondary=KAT_VIEWS.slice(7).filter(item=>item!==current);
 const link=([id,label,icon])=>html`<${ToolButton} key=${id} icon=${icon} label=${label} current=${page===id?"page":undefined} caption=${true} action=${()=>go(id)}/>`;
 function close(event){
  if(event.key!=="Escape"||!more.current?.open)return;
  event.stopPropagation();more.current.open=false;more.current.querySelector("summary").focus();
 }
 return html`<nav class="catalog-tool-nav" aria-label="Katalog bölümü" onKeyDown=${close}>
  <div class="catalog-primary">${primary.includes(current)?primary.map(link):[current,...primary].map(link)}</div>
  <details class="catalog-more" ref=${more}><summary aria-label="Diğer bölümler"><${Icon} n="more" s=${18}/> <span>Diğer bölümler</span></summary><div class="catalog-more-items">
   ${secondary.map(link)}<${ToolButton} icon="wrench" label="Araçlar ve beceriler" caption=${true} action=${()=>go("araclar")}/>
  </div></details>
 </nav>`;
}
function DepoPage({auth,openAuth,toast,apiOn}){
 const [sites,setSites]=useState(null),[cats,setCats]=useState({}),[kinds,setKinds]=useState({}),[url,setUrl]=useState(""),[pages,setPages]=useState(8),[ok,setOk]=useState(false),[busy,setBusy]=useState(false),[open,setOpen]=useState(()=>{const m=location.hash.match(/[?&]site=([A-Za-z0-9]+)/);return m?m[1]:null});
 const load=useCallback(()=>api("GET","/api/depo/sites").then(j=>{setSites(j.sites);setCats(j.cats);setKinds(j.kinds)}).catch(e=>{setSites([]);toast(e.message)}),[]);
 useEffect(()=>{if(auth.user&&apiOn)load()},[auth.user?.id,apiOn]);
 const scanning=(sites||[]).some(s=>s.status==="taraniyor");
 useEffect(()=>{if(!scanning)return;const t=setInterval(load,1500);return()=>clearInterval(t)},[scanning]);
 const go=id=>{setOpen(id);history.replaceState(null,"","#depo"+(id?"?site="+id:""));window.scrollTo(0,0)};
 async function scan(e){e.preventDefault();if(busy)return;setBusy(true);try{const j=await api("POST","/api/depo/scan",{url,maxPages:+pages,consent:ok});setUrl("");setSites(s=>[j.site,...(s||[])]);toast("Tarama başladı: "+j.site.host)}catch(er){toast(er.message)}finally{setBusy(false)}}
 if(!apiOn)return html`<section><h1>Depo</h1><p class="sub" role="status">Sunucuya bağlanılıyor…</p></section>`;
 if(!auth.user)return html`<section class="depo"><h1>Depo</h1><p class="sub">Bir sitenin adresini ver; Gitmapp siteyi tarar, görselleri indirip ayrıştırır, menü kategorilerini, renk ve yazı tipi temasını, ekranın kopyasını ve bölüm bileşenlerini çıkarır.</p><button class="btn" onClick=${()=>openAuth("Depoyu kullanmak için giriş yap.")}>Giriş yap</button></section>`;
 if(open)return html`<${DepoSite} key=${open} id=${open} cats=${cats} kinds=${kinds} back=${()=>{go(null);load()}} toast=${toast} rescan=${async(s)=>{try{const j=await api("POST","/api/depo/scan",{url:s.url,maxPages:Math.max(1,s.pages||8),consent:true});go(j.site.id);toast("Yeniden taranıyor")}catch(er){toast(er.message)}}}/>`;
 return html`<section class="depo">
  <${VisualPageHero}
   eyebrow="Görsel & Tasarım Ayrıştırıcı"
   title="Depo · Site Varlık Merkezi"
   description="Bir site adresi ver: sayfaları tarar, görselleri logo, banner, ürün, galeri ve ikon olarak ayırır; renk, yazı tipi temasını ve bölüm bileşenlerini projelerinde kullanman için çıkarır."
   scene="studio-design"
   steps=${[
    {title:"Site adresini yapıştır",desc:"Kendi sitenin veya kullanım iznin olan bir sayfanın adresini gir."},
    {title:"Görseller ve tema ayrışsın",desc:"Logo, ürün, galeri görselleri ve renk paleti otomatik kategorilere bölünür."},
    {title:"Projende hemen kullan",desc:"Çıkan kartları ve bileşenleri tek tıkla Stüdyo’daki tasarımına aktar."}
   ]}
  />
  <form class="box depo-scan" onSubmit=${scan}>
   <div class="depo-row"><input class="in" required aria-label="Site adresi" placeholder="ornek.com ya da https://ornek.com" value=${url} onInput=${e=>setUrl(e.target.value)}/>
    <select class="in" aria-label="Taranacak sayfa sayısı" value=${pages} onChange=${e=>setPages(e.target.value)}>${[1,5,8,15,25].map(n=>html`<option value=${n}>${n===1?"Yalnız ana sayfa":n+" sayfaya kadar"}</option>`)}</select>
    <button class="btn" disabled=${busy||!ok||!url.trim()}><${Icon} n="scan" s=${16}/> ${busy?"Başlatılıyor…":"Tara ve ayrıştır"}</button></div>
   <label class="depo-ok"><input type="checkbox" checked=${ok} onChange=${e=>setOk(e.target.checked)}/> Bu sitenin içeriklerini kullanma hakkım var (kendi sitem, müşterimin sitesi ya da izin aldım). robots.txt kurallarına uyulur.</label>
  </form>
  ${sites===null?html`<p role="status">Yükleniyor…</p>`:!sites.length?html`<div class="box depo-empty"><${Icon} n="box" s=${28}/><b>Depo boş</b><span>İlk siteni tara; görseller burada kategorilere ayrılmış olarak görünecek.</span></div>`:
  html`<div class="depo-sites">${sites.map(s=>html`<button type="button" class="box depo-card" key=${s.id} onClick=${()=>go(s.id)}>
   <div class="depo-cover" style=${s.cover?{backgroundImage:"url('"+s.cover+"')"}:{}}>${s.logo&&html`<img src=${s.logo} alt=""/>`}</div>
   <div class="depo-meta"><b>${s.title||s.host}</b><span>${s.host}</span>
    ${s.status==="taraniyor"?html`<span class="depo-st run" role="status">${DEPO_PHASE[s.progress?.phase]||"Taranıyor"}${s.progress?.pages?" · "+s.progress.pages+" sayfa":""}${s.progress?.found?" · "+(s.progress.saved||0)+"/"+s.progress.found+" görsel":""}</span>`:s.status==="hata"?html`<span class="depo-st err">${s.error||"Hata"}</span>`:html`<span class="depo-st">${s.total} görsel · ${Object.entries(s.counts).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k,n])=>(cats[k]||k)+" "+n).join(" · ")}</span>`}</div></button>`)}</div>`}
 </section>`;
}
function DepoSite({id,cats,kinds,back,toast,rescan}){
 const [s,setS]=useState(null),[err,setErr]=useState(""),[tab,setTab]=useState("gorseller"),[cat,setCat]=useState(""),[sel,setSel]=useState([]),[big,setBig]=useState(null),[clone,setClone]=useState(null),[comp,setComp]=useState(null),[busy,setBusy]=useState("");
 const load=()=>api("GET","/api/depo/sites/"+id).then(j=>{setS(j.site);setErr("")}).catch(e=>setErr(e.message));
 useEffect(()=>{load()},[id]);
 useEffect(()=>{if(s?.status!=="taraniyor")return;const t=setInterval(load,1500);return()=>clearInterval(t)},[s?.status]);
 useEffect(()=>{if(tab==="kopya"&&s?.hasClone&&clone===null)api("GET","/api/depo/sites/"+id+"/clone").then(j=>setClone(j.html)).catch(e=>{setClone("");toast(e.message)})},[tab,s?.hasClone]);
 const run=async(k,fn)=>{if(busy)return;setBusy(k);try{await fn()}catch(e){toast(e.message)}finally{setBusy("")}};
 if(err)return html`<section><button class="btn g s" onClick=${back}><${Icon} n="arrowLeft" s=${15}/> Depo</button><div class="box" role="alert" style=${{marginTop:12}}>${err}</div></section>`;
 if(!s)return html`<p role="status">Yükleniyor…</p>`;
 const assets=s.assets||[];const shown=assets.filter(a=>!cat||a.category===cat);
 const counts=assets.reduce((m,a)=>(m[a.category]=(m[a.category]||0)+1,m),{});
 const patch=(a,p)=>run("p"+a.id,async()=>{const j=await api("PATCH","/api/depo/assets/"+a.id,p);setS(x=>({...x,assets:x.assets.map(y=>y.id===a.id?j.asset:y)}))});
 const del=a=>run("d"+a.id,async()=>{await api("DELETE","/api/depo/assets/"+a.id);setS(x=>({...x,assets:x.assets.filter(y=>y.id!==a.id)}));setSel(v=>v.filter(i=>i!==a.id))});
 const template=()=>run("tpl",async()=>{const j=await api("POST","/api/depo/sites/"+id+"/template",sel.length?{assets:sel}:{});toStudio(j.html,j.title,s.theme?.roles?.primary);toast("Şablon Stüdyo'da açıldı")});
 const upload=e=>{const f=e.target.files&&e.target.files[0];e.target.value="";if(!f)return;if(f.size>1900000)return toast("Görsel en fazla 1,9 MB olabilir");const r=new FileReader();r.onload=()=>run("up",async()=>{const j=await api("POST","/api/depo/sites/"+id+"/upload",{data:r.result,name:f.name,category:cat||undefined});setS(x=>({...x,assets:[j.asset,...x.assets]}));toast("Görsel depoya eklendi")});r.readAsDataURL(f)};
 const roles=s.theme?.roles;
 const TABS=[["gorseller","Görseller",assets.length],["kategoriler","Kategoriler",(s.categories||[]).length],["tema","Tema",0],["kopya","Ekran kopyası",0],["bilesenler","Bileşenler",(s.components||[]).length]];
 return html`<section class="depo">
  <div class="depo-top"><button class="btn g s" onClick=${back}><${Icon} n="arrowLeft" s=${15}/> Depo</button>
   <div class="depo-h">${s.logo&&html`<img src=${s.logo} alt=""/>`}<div><h1>${s.title||s.host}</h1><a class="sub" href=${s.url} target="_blank" rel="noopener">${s.url}</a></div></div>
   <div class="depo-acts">
    <button class="btn" disabled=${s.status!=="hazir"||!!busy} onClick=${template}><${Icon} n="wand" s=${15}/> ${busy==="tpl"?"Hazırlanıyor…":sel.length?"Seçilenlerle şablon ("+sel.length+")":"Şablon oluştur"}</button>
    <button class="btn g" disabled=${s.status!=="hazir"||!!busy} onClick=${()=>run("zip",()=>depoDownload("/api/depo/sites/"+id+"/zip","depo-"+s.host+".zip"))}><${Icon} n="download" s=${15}/> ${busy==="zip"?"İndiriliyor…":"Tümünü indir (ZIP)"}</button>
    <button class="btn g" disabled=${s.status==="taraniyor"} onClick=${()=>rescan({url:s.url,pages:(s.pages||[]).length})}><${Icon} n="refresh" s=${15}/> Yeniden tara</button>
    <button class="btn g" title="Depodan sil" aria-label="Depodan sil" disabled=${s.status==="taraniyor"||!!busy} onClick=${()=>{if(confirm(s.host+" deposu ve tüm görselleri silinsin mi?"))run("del",async()=>{await api("DELETE","/api/depo/sites/"+id);toast("Silindi");back()})}}><${Icon} n="trash" s=${15}/></button>
   </div></div>
  ${s.status==="taraniyor"&&html`<div class="box depo-prog" role="status"><span class="spin"></span><b>${DEPO_PHASE[s.progress?.phase]||"Taranıyor"}</b><span>${s.progress?.pages||0} sayfa${s.progress?.found?" · "+(s.progress.saved||0)+" / "+s.progress.found+" görsel":""}</span>${s.progress?.page&&html`<code>${s.progress.page}</code>`}</div>`}
  ${s.status==="hata"&&html`<div class="box depo-st err" role="alert">${s.error}</div>`}
  ${s.status==="hazir"&&html`<div>
  <div class="depo-tabs" role="tablist">${TABS.map(([k,l,n])=>html`<button role="tab" aria-selected=${tab===k} class=${"chip"+(tab===k?" on":"")} onClick=${()=>setTab(k)}>${l}${n?html` <small>${n}</small>`:""}</button>`)}</div>
  ${tab==="gorseller"&&html`<div>
   <div class="depo-filter"><button class=${"chip"+(!cat?" on":"")} onClick=${()=>setCat("")}>Tümü <small>${assets.length}</small></button>${Object.entries(cats).filter(([k])=>counts[k]).map(([k,l])=>html`<button key=${k} class=${"chip"+(cat===k?" on":"")} onClick=${()=>setCat(k)}>${l} <small>${counts[k]}</small></button>`)}
    <span style=${{flex:1}}></span>
    ${cat&&html`<button class="btn g s" onClick=${()=>run("zc",()=>depoDownload("/api/depo/sites/"+id+"/zip?cat="+cat,"depo-"+s.host+"-"+cat+".zip"))}><${Icon} n="download" s=${14}/> ${cats[cat]} indir</button>`}
    ${sel.length>0&&html`<button class="btn g s" onClick=${()=>setSel([])}>Seçimi temizle (${sel.length})</button>`}
    <label class="btn g s"><${Icon} n="plus" s=${14}/> Görsel yükle<input type="file" accept="image/*" hidden onChange=${upload}/></label></div>
   ${!shown.length?html`<p class="sub">Bu kategoride görsel yok.</p>`:html`<div class="depo-grid">${shown.map(a=>html`<div class=${"depo-asset"+(sel.includes(a.id)?" on":"")} key=${a.id}>
    <button type="button" class="depo-thumb" onClick=${()=>setBig(a)} aria-label=${(a.alt||a.name)+" görselini büyüt"}><img src=${a.url} alt=${a.alt||""} loading="lazy"/></button>
    <label class="depo-pick" title="Şablon için seç"><input type="checkbox" checked=${sel.includes(a.id)} onChange=${()=>setSel(v=>v.includes(a.id)?v.filter(i=>i!==a.id):[...v,a.id])}/></label>
    <div class="depo-info"><b title=${a.name}>${a.name}</b><span>${a.w&&a.h?a.w+"×"+a.h+" · ":""}${fmtBytes(a.bytes)} · ${a.mime.split("/")[1].replace("svg+xml","svg").replace("x-icon","ico").toUpperCase()}</span>
     <select class="in s" aria-label="Kategori" value=${a.category} onChange=${e=>patch(a,{category:e.target.value})}>${Object.entries(cats).map(([k,l])=>html`<option value=${k}>${l}</option>`)}</select>
     <div class="depo-btns"><button class="btn g s" title="Adresi kopyala" onClick=${()=>copyText(a.url,toast,"Görsel adresi kopyalandı")}><${Icon} n="link" s=${13}/></button><button class="btn g s" title="<img> kodunu kopyala" onClick=${()=>copyText('<img src="'+a.url+'" alt="'+(a.alt||"").replace(/"/g,"&quot;")+'"'+(a.w&&a.h?' width="'+a.w+'" height="'+a.h+'"':"")+' loading="lazy">',toast,"<img> kodu kopyalandı")}><${Icon} n="code" s=${13}/></button><a class="btn g s" title="İndir" href=${a.url} download=${a.name} target="_blank" rel="noopener"><${Icon} n="download" s=${13}/></a><button class="btn g s" title="Sil" onClick=${()=>del(a)}><${Icon} n="trash" s=${13}/></button></div></div></div>`)}</div>`}
  </div>`}
  ${tab==="kategoriler"&&html`<div class="depo-two">
   <div class="box"><b>Menü kategorileri</b><p class="sub">Sitenin üst menüsünden çıkarıldı; şablonda menü olarak kullanılır.</p>${(s.categories||[]).length?html`<ol class="depo-list">${s.categories.map(c=>html`<li key=${c.url}><span>${c.name}</span><a href=${c.url} target="_blank" rel="noopener">${c.url.replace(/^https?:\/\/[^/]+/,"")||"/"}</a></li>`)}</ol>`:html`<p>Menü bulunamadı.</p>`}<button class="btn g s" onClick=${()=>copyText(JSON.stringify(s.categories,null,2),toast)}><${Icon} n="copy" s=${13}/> JSON kopyala</button></div>
   <div class="box"><b>Taranan sayfalar</b><ol class="depo-list">${(s.pages||[]).map(p=>html`<li key=${p.url}><span>${p.title||p.h1||"(başlıksız)"}<small> · ${p.images} görsel</small></span><a href=${p.url} target="_blank" rel="noopener">${p.url.replace(/^https?:\/\/[^/]+/,"")||"/"}</a></li>`)}</ol></div></div>`}
  ${tab==="tema"&&roles&&html`<div class="depo-two">
   <div class="box"><b>Renk rolleri</b><div class="depo-roles">${[["primary","Ana renk"],["accent","Vurgu"],["background","Zemin"],["text","Metin"],["muted","Soluk"]].map(([k,l])=>html`<button key=${k} type="button" onClick=${()=>copyText(roles[k],toast,roles[k]+" kopyalandı")}><i style=${{background:roles[k]}}></i><span>${l}</span><code>${roles[k]}</code></button>`)}</div>
    <b>Palet</b><div class="depo-pal">${(s.theme.palette||[]).map(c=>html`<button key=${c.hex} type="button" title=${c.hex+" · "+c.n+" kez"} style=${{background:c.hex}} onClick=${()=>copyText(c.hex,toast,c.hex+" kopyalandı")}></button>`)}</div>
    <b>Yazı tipleri</b><p>${(s.theme.fonts||[]).map(f=>f.name).join(" · ")||"Bulunamadı"}</p></div>
   <div class="box"><b>Tema CSS</b><p class="sub">Projelerinde <code>var(--renk-ana)</code> gibi kullan.</p><pre class="depo-code">${s.themeCss}</pre><button class="btn s" onClick=${()=>copyText(s.themeCss,toast,"Tema CSS kopyalandı")}><${Icon} n="copy" s=${13}/> CSS kopyala</button></div></div>`}
  ${tab==="kopya"&&html`<div class="box">${!s.hasClone?html`<p>Bu tarama için ekran kopyası yok.</p>`:clone===null?html`<p role="status">Kopya yükleniyor…</p>`:html`<div>
   <div class="depo-filter"><span class="sub">Ana sayfanın görsel kopyası: betikler çıkarıldı, CSS gömüldü, görseller depodan geliyor.</span><span style=${{flex:1}}></span>
    <button class="btn s" onClick=${()=>{toStudio(clone,(s.title||s.host)+" kopyası",roles?.primary);toast("Kopya Stüdyo'da açıldı")}}><${Icon} n="hammer" s=${13}/> Stüdyo'da düzenle</button>
    <button class="btn g s" onClick=${()=>{const b=new Blob([clone],{type:"text/html"});const u=URL.createObjectURL(b);const a=document.createElement("a");a.href=u;a.download="ekran-kopyasi.html";a.click();setTimeout(()=>URL.revokeObjectURL(u),3000)}}><${Icon} n="download" s=${13}/> HTML indir</button></div>
   <iframe class="depo-frame" title="Ekran kopyası" sandbox="allow-popups" srcdoc=${clone}></iframe></div>`}</div>`}
  ${tab==="bilesenler"&&html`<div class="depo-two">
   <div class="box"><b>Bölüm bileşenleri</b><p class="sub">Ana sayfadan çıkarılan bloklar; tıklayıp önizle, Stüdyo'ya aktar.</p>${!(s.components||[]).length?html`<p>Bileşen bulunamadı.</p>`:html`<ol class="depo-list">${s.components.map(c=>html`<li key=${c.id}><button type="button" class=${"chip"+(comp?.id===c.id?" on":"")} onClick=${()=>run("c"+c.id,async()=>{const j=await api("GET","/api/depo/sites/"+id+"/components/"+c.id);setComp({...c,...j})})}>${kinds[c.kind]||c.kind}</button><span>${c.name}<small> · &lt;${c.tag}&gt; · ${fmtBytes(c.bytes)}</small></span></li>`)}</ol>`}</div>
   <div class="box">${!comp?html`<p class="sub">Önizlemek için soldan bir bileşen seç.</p>`:html`<div>
    <div class="depo-filter"><b>${kinds[comp.kind]||comp.kind}: ${comp.name}</b><span style=${{flex:1}}></span>
     <button class="btn s" onClick=${()=>{toStudio(comp.page,comp.name,roles?.primary);toast("Bileşen Stüdyo'da açıldı")}}><${Icon} n="hammer" s=${13}/> Stüdyo'da aç</button>
     <button class="btn g s" onClick=${()=>copyText(comp.html,toast,"Bileşen HTML'i kopyalandı")}><${Icon} n="copy" s=${13}/> HTML kopyala</button></div>
    <iframe class="depo-frame sm" title="Bileşen önizlemesi" sandbox="allow-popups" srcdoc=${comp.page}></iframe></div>`}</div></div>`}
  </div>`}
  ${big&&html`<div class="depo-lb" role="dialog" aria-modal="true" aria-label=${big.name} onClick=${()=>setBig(null)} onKeyDown=${e=>e.key==="Escape"&&setBig(null)}><img src=${big.url} alt=${big.alt||big.name}/><div onClick=${e=>e.stopPropagation()}><b>${big.name}</b><span>${big.w}×${big.h} · ${fmtBytes(big.bytes)} · ${cats[big.category]}</span>${big.src&&html`<a href=${big.src} target="_blank" rel="noopener">Kaynak</a>`}${big.page&&big.page!=="yükleme"&&html`<a href=${big.page} target="_blank" rel="noopener">Bulunduğu sayfa</a>`}<button class="btn g s" onClick=${()=>setBig(null)}>Kapat</button></div></div>`}
 </section>`;
}

function StoreSales(){
 const [page,setPage]=useState(1),[refs,setRefs]=useState({}),[busy,setBusy]=useState(""),[error,setError]=useState("");
 const request=useRemoteData("/api/admin/store-sales?page="+page);
 async function confirmPayment(s,id){
  setBusy(id);setError("");
  try{await api("POST","/api/admin/store-sales/confirm",{appId:s.app_id,buyerId:s.buyer_id,reference:refs[id]});request.refresh()}
  catch(e){setError(e.message)}finally{setBusy("")}
 }
 return html`<section class="radar-workflow">
  <p>Ödemeyi sağlayıcınızda doğruladıktan sonra işlem referansını kaydedin. Alıcının düzenlenebilir kopyaya erişimi açılır.</p>
  ${(error||request.error)&&html`<p role="alert">${error||request.error}</p>`}
  ${request.data?.rows.map(s=>{const id=s.app_id+"/"+s.buyer_id;return html`<div class="box radar-agent-settings" key=${id}>
    <b>${s.title}</b><span>${s.email}</span><span>${tl(s.amount)}</span>
    ${s.paid?html`<span>Ödeme teyit edildi · ${s.reference}</span>`:html`<input class="in" aria-label="Ödeme işlem referansı" placeholder="Ödeme işlem referansı" maxLength=${120} value=${refs[id]||""} onInput=${e=>setRefs({...refs,[id]:e.target.value})}/><button class="btn s" disabled=${!!busy||(refs[id]||"").trim().length<4} onClick=${()=>confirmPayment(s,id)}>Ödemeyi teyit et</button>`}
  </div>`})}
  ${request.data&&!request.data.rows.length&&html`<p>Satın alma talebi yok.</p>`}
  ${(page>1||request.data?.more)&&html`<div class="radar-agent-settings"><button class="btn g s" disabled=${page===1} onClick=${()=>setPage(page-1)}>Önceki</button><button class="btn g s" disabled=${!request.data?.more} onClick=${()=>setPage(page+1)}>Sonraki</button></div>`}
 </section>`;
}

function RadarAgent({go,openInStudio,toast}){
 const request=useRemoteData("/api/admin/radar-agent");
 const [state,setState]=useState(null),[tab,setTab]=useState("github"),[busy,setBusy]=useState("");
 const [draft,setDraft]=useState(null);
 const data=state||request.data;
 const settings=draft||data?.settings;
 useEffect(()=>{
  if(!data?.running)return;
  const timer=setInterval(()=>api("GET","/api/admin/radar-agent").then(setState).catch(()=>{}),2500);
  return ()=>clearInterval(timer);
 },[data?.running]);
 const edit=(k,v)=>setDraft({...settings,[k]:v});
 async function perform(key,action){
  if(busy)return;
  setBusy(key);
  try{await action()}catch(e){toast(e.message)}finally{setBusy("")}
 }
 const run=()=>perform("run",async()=>setState(await api("POST","/api/admin/radar-agent/run",{})));
 const save=()=>perform("save",async()=>{setState(await api("PUT","/api/admin/radar-agent",settings));setDraft(null);toast("Üretim ajanı ayarları kaydedildi")});
 const dismiss=id=>perform(id,async()=>setState(await api("POST","/api/admin/radar-agent/dismiss",{id})));
 const result=data?.report?.produced;
 const list=data?.entries.filter(x=>x.kind===tab)||[];
 return html`<section class="radar-discover">
  <header class="radar-hero"><div><div class="radar-eyebrow"><${Icon} n="bot" s=${16}/> Yönetim</div><h1>Üretim ajanı</h1><p>GitHub projelerini ve tasarım kaynaklarını toplayın. Özgün Stüdyo taslakları üretip inceleyin.</p></div><button class="btn g s" onClick=${()=>go("kesfet")}>GitHub Radar</button></header>
  ${request.error&&!data&&html`<p class="box" role="alert">${request.error}</p>`}
  ${settings&&html`<div class="box">
   <div class="radar-agent-settings">
    <label><input type="checkbox" checked=${settings.enabled} onChange=${e=>edit("enabled",e.target.checked)}/> Zamanlanmış tarama</label>
    <label>Tarama aralığı <select class="in" value=${settings.hours} onChange=${e=>edit("hours",+e.target.value)}>${[6,12,24,48,168].map(h=>html`<option key=${h} value=${h}>${h===168?"Haftalık":h+" saatte bir"}</option>`)}</select></label>
    <label><input type="checkbox" checked=${settings.design} onChange=${e=>edit("design",e.target.checked)}/> Yapay zekâ taslağı üret</label>
    <label>Aylık tasarım bütçesi <select class="in" value=${settings.monthlyCredits} onChange=${e=>edit("monthlyCredits",+e.target.value)}>${[10,30,60,120].map(n=>html`<option key=${n} value=${n}>${n} kredi</option>`)}</select></label>
    <button class="btn s" disabled=${!draft||!!busy} onClick=${save}>Ayarları kaydet</button>
    <button class="btn g s" disabled=${!!busy||data.running} onClick=${run}>${data.running?"Ajan çalışıyor…":"Şimdi çalıştır"}</button>
   </div>
   <p class="radar-agent-status" role="status">${data.lastRun?"Son çalışma "+new Date(data.lastRun).toLocaleString("tr-TR"):"İlk tarama bekleniyor."} ${Object.entries(data.report.sources||{}).map(([name,r])=>html`<span key=${name}>${name} · ${r.count} kaynak${r.failures?" · "+r.failures+" kaynak hatası":""}</span>`)}</p>
   <p class="sub">Tarama kaynakları GitHub, MDN ve Smashing Magazine. Tasarım üretimi günde en fazla bir taslak oluşturur ve yönetici kredisi kullanır.</p>
   ${data.report.designError&&html`<p role="alert">${data.report.designError}</p>`}
   ${result&&html`<div class="radar-agent-settings"><b>${result.title}</b><span>${result.credits} kredi</span><button class="btn g s" onClick=${()=>perform("design",async()=>openInStudio((await api("GET","/api/apps/"+result.id)).app,true))}>Tasarımda aç</button></div>`}
  </div>`}
  <div class="seg"><button type="button" class=${tab==="github"?"on":""} onClick=${()=>setTab("github")}>GitHub</button><button type="button" class=${tab==="web"?"on":""} onClick=${()=>setTab("web")}>Web kaynakları</button><button type="button" class=${tab==="design"?"on":""} onClick=${()=>setTab("design")}>Tasarım brief’leri</button><button type="button" class=${tab==="sales"?"on":""} onClick=${()=>setTab("sales")}>Mağaza satışları</button></div>
  ${tab==="sales"?html`<${StoreSales}/>`:tab==="design"?html`<div class="radar-agent-grid" style=${{marginTop:12}}>${[
   ["Şablon","Bir küçük işletme için özgün bir yönetim şablonu oluştur. Kontrol paneli, kayıt listesi, detay, filtre ve örnek veri kullan."],
   ["Bileşen galerisi","Erişilebilir özgün bir tasarım galerisi oluştur. Mobil uyumlu kart, form, durum göstergesi ve boş ekran varyantlarını uygulamalı göster."],
   ["İkon seti","12 özgün çizgi ikon içeren bir set oluştur. İkonları kategorilere ayır, arama ve ayrı SVG kopyalama ekle."]
  ].map(([title,prompt])=>html`<article class="box" key=${title}><h3>${title}</h3><p>${prompt}</p><button class="btn g s" onClick=${()=>go("studio",{prompt})}>Yapay zekâyla üret</button></article>`)}</div>`:
  html`<div class="radar-agent-grid" style=${{marginTop:12}}>${list.map(x=>html`<article class="box" key=${x.id}><small>${x.source}${x.topic?" · "+x.topic:""}</small><h3>${x.title}</h3>
    ${x.description&&html`<p>${x.description}</p>`}
    ${x.kind==="github"&&html`<p>${fmt(x.stars||0)} yıldız · ${x.license||"Lisans belirsiz"}</p><button class="btn g s" onClick=${()=>openRadarImport({html_url:x.url})}>Projeyi incele</button> `}
    <a class="btn g s" href=${x.url} target="_blank" rel="noopener noreferrer">Kaynağı aç</a>
    <button class="btn g s" disabled=${!!busy} onClick=${()=>dismiss(x.id)}>Listeden çıkar</button></article>`)}</div>`}
  ${data&&["web","github"].includes(tab)&&!list.length&&html`<div class="hk-empty"><b>Bu kaynak grubunda aday yok</b></div>`}
 </section>`;
}

function Radar({toast}){
 const [days,setDays]=useState(7);const request=useRemoteData("/api/admin/radar?days="+days);const d=request.data;

 const g=k=>(d?d.rows:[]).filter(r=>r.kind===k);
 const catName=id=>{const c=STORE_CATS.find(x=>x.id===id);return c?c.ic+" "+c.name:id};
 const T=(title,list,f)=>html`<div class="box" style=${{margin:0}}><b>${iconLabel(title)}</b>${!list.length?html`<p style=${{color:"var(--mut)",fontSize:13}}>Henüz veri yok.</p>`:html`<table><tbody>${list.slice(0,15).map(r=>html`<tr><td>${f?f(r.label):r.label}</td><td style=${{width:50,textAlign:"right"}}><b>${r.hits}</b></td></tr>`)}</tbody></table>`}</div>`;
 return html`<div><h1>Talep Radarı</h1><p class="sub">Kullanıcıların Stüdyo'da ne yapmak istediği, neleri aradığı ve hangi uygulamalara ilgi gösterdiği. Üretim Ajanı hangi uygulamaları hazırlayacağını buradan seçecek.</p>
  ${d&&d.stats&&html`<div class="stat"><div class="st"><b>${d.stats.users||0}</b><span>Kullanıcı</span></div><div class="st"><b>${d.stats.apps||0}</b><span>Yapılan uygulama</span></div><div class="st"><b>${d.stats.published||0}</b><span>Yayında</span></div><div class="st"><b>${d.stats.listed||0}</b><span>Mağazada</span></div></div>`}
  <div class="chips">${[1,7,30,90].map(x=>html`<span class=${"chip"+(days===x?" on":"")} onClick=${()=>setDays(x)}>Son ${x} gün</span>`)}</div>
  ${!d?html`<${LoadState} request=${request}/>`:html`<div class="grid" style=${{gridTemplateColumns:"repeat(auto-fill,minmax(min(100%,300px),1fr))"}}>${T("💡 Stüdyo'da istenen fikirler",g("fikir"))}${T("🔎 En çok aranan kelimeler",g("arama"))}${T("🗂️ En çok bakılan kategoriler",g("kategori"),catName)}${T("📱 En çok ilgi gören uygulamalar",g("uygulama"))}</div>`}</div>`;
}


/* ================= v3.1 — DİL MODELLERİ · KREDİ · HESABIM ================= */
const TIER_INFO={hizli:{l:"Hızlı",c:"var(--spectrum-muted)",d:"Basit uygulamalar, hızlı denemeler, küçük değişiklikler"},dengeli:{l:"Dengeli",c:"var(--spectrum-accent)",d:"Çoğu uygulama, site ve oyun için en iyi denge"},guclu:{l:"Güçlü",c:"var(--spectrum-text)",d:"Karmaşık mantık, büyük oyunlar, zor hatalar"}};
const KINDS=[["app","📱","Uygulama"],["site","🌐","Web sitesi"],["game","🎮","Oyun"]];
const shortModel=id=>String(id||"").replace(/^[a-z-]+\//,"");
// v5.95 — model adı okunur: claude-opus-5-5 → Opus 5.5, gemini-3.5-flash → Gemini 3.5 Flash, gpt-5.5 → GPT-5.5
const prettyModel=id=>{
 if(/^antigravity\/neon-orchestrator$|^gopilot$/i.test(String(id||"")))return "Antigravity";
 if(/^antigravity\//i.test(String(id||""))){const f=window.GitmappAntigravityWorkbench?.formatAntigravityModel?.(id);if(f)return f}
 const s=shortModel(id).replace(/:.*$/,"");if(!s)return "";const cap=w=>w?w[0].toUpperCase()+w.slice(1):w;
 let m=s.match(/^claude-(opus|sonnet|haiku|fable|mythos)-(\d+)(?:[-.](\d+))?/i);if(m)return cap(m[1].toLowerCase())+" "+m[2]+(m[3]?"."+m[3]:"");
 m=s.match(/^claude-(\d+)(?:[-.](\d+))?-(opus|sonnet|haiku)/i);if(m)return cap(m[3].toLowerCase())+" "+m[1]+(m[2]?"."+m[2]:"");
 m=s.match(/^gpt-(\d+(?:\.\d+)?)(?:-(.+))?$/i);if(m)return "GPT-"+m[1]+(m[2]?" "+m[2].split("-").map(cap).join(" "):"");
 m=s.match(/^(o\d)(?:-(.+))?$/i);if(m)return m[1]+(m[2]?" "+m[2].split("-").map(cap).join(" "):"");
 return s.split(/[-_]/).map(w=>/^v?\d/.test(w)?w:cap(w)).join(" ")};
const CREDIT_PACKS=[[100,149],[300,399],[1000,1190]];

const AUTO_MODEL_CHOICE=window.GitmappOpenAIWorkspace.AUTO;
const DEFAULT_MODEL_CHOICE=AUTO_MODEL_CHOICE;
function modelAccountName(provider,catalog){
 return ({gemini:"Google Gemini API hesabım",openai:"OpenAI API hesabım",openrouter:"OpenRouter API hesabım",gitmapp:"Antigravity",choose:"Hesap seç",pending:"Hesap bilgisi bekleniyor"})[provider]||catalog?.byok?.find(account=>account.provider===provider)?.label||"Kendi API hesabım";
}
function isAntigravityPick(id){
 return /^antigravity\/(?!neon-orchestrator$)[a-z0-9-]+$/i.test(String(id||"").trim());
}
function modelChoice(models,auth,saved){
 const data=models?.data;
 if(TOK.get()&&(!auth.user||!data))return {provider:"pending",model:""};
 saved=window.GitmappOpenAIWorkspace.normalizeChoice(saved);
 if(saved.provider==="gitmapp"&&isAntigravityPick(saved.model))return {...saved,autoModel:false};
 if(!auth?.user?.admin)return AUTO_MODEL_CHOICE;
 if(saved.provider==="gitmapp"){
  if(!saved.model||saved.autoModel||/^antigravity\/neon-orchestrator$|^gopilot$/i.test(saved.model))return AUTO_MODEL_CHOICE;
  if(!data||!data.platform?.length||data.platform.some(m=>m.id===saved.model))return {...saved,autoModel:false};
  return AUTO_MODEL_CHOICE;
 }
 const linked=data?.byok?.some(x=>x.connected&&x.provider===saved.provider);
 if(linked&&["gemini","openai","openrouter"].includes(saved.provider)&&(!saved.model||window.GitmappOpenAIWorkspace.isTextModel(saved.model)))return {...saved,autoModel:!!saved.autoModel||!saved.model};
 return AUTO_MODEL_CHOICE;
}
function useModelPreference(account){
 const key="studioModelChoice:"+account;
 const [entry,setEntry]=useState(null);
 return {choice:entry?.key===key?entry.choice:LS.get(key,null),set(choice){
  const selected={...choice,explicit:true};
  LS.set(key,selected);setEntry({key,choice:selected});return selected;
 }};
}
function useModels(apiOn,userId){
 const [entry,setEntry]=useState(null);
 const generation=useRef(0);
 const load=()=>{const id=++generation.current;if(!API_ON)return;
  api("GET","/api/ai/models").then(j=>{
   if(generation.current!==id)return;
   const data=window.GitmappOpenAIWorkspace.catalog(j);
   PLATFORM_MODELS=data;setEntry({userId,data});
  }).catch(()=>{
   if(generation.current!==id)return;
   setEntry(prev=>{
    const last=prev&&prev.userId===userId?prev.data:null;
    return {userId,data:{platform:[],antigravityModels:[],byok:last?.byok||[],catalogFailed:true,
     error:last?.error||"Gitmapp sunucusundan model listesi alınamadı. Bağlantını kontrol edip yeniden dene."}};
   });
  });
 };
 useEffect(()=>{load();addEventListener("gm:models",load);return()=>{generation.current++;removeEventListener("gm:models",load)}},[apiOn,userId]);
 return {data:entry?.userId===userId?entry?.data:null,reload:load};
}
function compactModelName(id){
 const raw=String(id||"").trim();
 if(!raw||/^antigravity\/neon-orchestrator$|^gopilot$/i.test(raw))return "Antigravity";
 if(/^antigravity\/gemini-4-neon$/i.test(raw))return "Gemini 4 Neon";
 if(/^antigravity\/gemini-4-carbon$/i.test(raw))return "Gemini 4 Carbon";
 if(/^antigravity\/gemini-4-pro$/i.test(raw))return "Gemini 4 Pro";
 if(/^antigravity\/gemini-4-flash$/i.test(raw))return "Gemini 4 Flash";
 if(/^antigravity\/gemini-4-hydrogen$/i.test(raw))return "Gemini 4 Hydrogen";
 if(/^antigravity\/claude-code-sonnet$/i.test(raw))return "Claude Code";
 const name=shortModel(raw);
 const gpt=name.match(/^gpt[- ](\d+(?:\.\d+)?)(?:[- ](sol|astra|terra|luna|mini|nano|codex|pro|turbo))?(?:[-.]|$)/i);
 if(gpt)return "GPT-"+gpt[1]+(gpt[2]?" "+gpt[2][0].toUpperCase()+gpt[2].slice(1).toLowerCase():"");
 const claude=name.match(/^claude-(opus|sonnet|haiku)-(\d+)(?:[.-](\d+))?(?:[-.]|$)/i);
 if(claude)return claude[1][0].toUpperCase()+claude[1].slice(1)+" "+claude[2]+(claude[3]?"."+claude[3]:"");
 const gem=name.match(/^gemini-(\d+(?:\.\d+)?)(?:[- ](pro|flash|lite|ultra|neon|hydrogen|carbon))?(?:[- ]|$)/i);
 if(gem)return "Gemini "+gem[1]+(gem[2]?" "+gem[2][0].toUpperCase()+gem[2].slice(1).toLowerCase():"");
 return name.replace(/-\d{4}-\d{2}-\d{2}$|-\d{8}$/,"");
}
function readCopilotSpeed(){
 const rs=LS.get("runSet",{detail:"dengeli"})||{};
 return ["kisa","dengeli","ayrintili"].includes(rs.detail)?rs.detail:"dengeli";
}
function readCopilotEffort(){
 const rs=LS.get("runSet",{detail:"dengeli",reasoningEffort:"medium"})||{};
 if(["low","medium","high","xhigh"].includes(rs.reasoningEffort))return rs.reasoningEffort;
 return rs.detail==="kisa"?"low":rs.detail==="ayrintili"?"high":"medium";
}
function saveCopilotSpeed(next,effort){
 const prev=LS.get("runSet",{temperature:null,detail:"dengeli",instructions:""})||{};
 const eff=["low","medium","high","xhigh"].includes(effort)?effort:(next==="kisa"?"low":next==="ayrintili"?"high":"medium");
 const updated={...prev,detail:next,reasoningEffort:eff};
 LS.set("runSet",updated);
 dispatchEvent(new CustomEvent("gm:copilot-prefs",{detail:{speed:next,reasoningEffort:eff}}));
 return updated;
}
function readCopilotWorkMode(){
 const prefs=LS.get("studioPrefs",{})||{};
 if(prefs.mode==="planli")return "planli";
 if(prefs.mode==="sohbet")return "sohbet";
 return "hizli";
}
function saveCopilotWorkMode(next){
 const mode=next==="planli"?"planli":next==="sohbet"?"sohbet":"hizli";
 const prev=LS.get("studioPrefs",{})||{};
 const updated={...prev,mode:mode==="sohbet"?(prev.mode==="planli"?"planli":"hizli"):mode,autoMode:false};
 LS.set("studioPrefs",updated);
 dispatchEvent(new CustomEvent("gm:copilot-prefs",{detail:{workMode:mode}}));
 return mode;
}
function antigravityLineup(catalog){
 const raw=(catalog?.antigravityModels?.length?catalog.antigravityModels:window.GitmappAntigravityWorkbench?.ANTIGRAVITY_PRESETS)||[];
 const seen=new Set();
 return raw.filter(item=>{
  if(!item?.id||seen.has(item.id))return false;
  seen.add(item.id);
  return true;
 }).map(item=>item.id==="antigravity/neon-orchestrator"?{...item,name:"Antigravity",shortName:"Antigravity",badge:item.badge||"Otomatik · Varsayılan",credits:item.credits??3}:item);
}
function ModelChoiceButton({choice,catalog,open,disabled=false,compact=false,expanded,className="",effort,auth}){
 const isAg=isAntigravityPick(choice?.model);
 const showAdminModel=!!(auth?.user?.admin&&catalog?.showModels&&choice&&!choice.autoModel&&choice.model);
 const label=(!choice||choice.autoModel||!choice.model||/^antigravity\/neon-orchestrator$|^gopilot$/i.test(choice.model))?"Antigravity":(isAg||showAdminModel)?compactModelName(choice.model):"Antigravity";
 const ariaLabel=label+" · Model ve çalışma biçimi";
 return html`<button type="button" class=${"model-choice-button"+(compact?" compact-model-choice":"")+(className?" "+className:"")} title=${ariaLabel} aria-label=${ariaLabel} aria-haspopup="dialog" aria-expanded=${!!expanded} onClick=${open} disabled=${disabled}>
  <span class="ag-spark-ic" aria-hidden="true"><${Icon} n="sparkles" s=${13}/></span><span><strong>${label}</strong></span><${Icon} n="chevDown" s=${13}/>
 </button>`;
}
function ModelBrowser({models,auth,choice,onChoose,platformOnly=false}){
 const data=models.data;
 const accounts=(data?.byok||[]).filter(x=>["gemini","openai","openrouter"].includes(x.provider)&&x.connected&&!platformOnly);
 const [provider,setProvider]=useState(()=>accounts.some(x=>x.provider===choice.provider)?choice.provider:"gitmapp");
 const [personal,setPersonal]=useState(null);
 const [refresh,setRefresh]=useState(0);
 const platform=provider==="gitmapp";
 const isAdminUser=!!(auth.user?.admin||auth.user?.unlimitedCredits);
 useEffect(()=>{
  if(platform)return;
  let active=true;
  setPersonal(null);
  api("GET","/api/keys/"+provider+"/models").then(j=>{
   if(active)setPersonal({provider,models:(j.models||[]).filter(window.GitmappOpenAIWorkspace.isTextModel)});
  }).catch(()=>{if(active)setPersonal({provider,models:[]})});
  return ()=>{active=false};
 },[provider,refresh]);
 const list=platform?data?.platform:personal?.provider===provider?personal.models:null;
 const row=(id,title,detail)=>{
  const selected=choice.provider===provider&&(id?choice.model===id:choice.autoModel);
  return html`<button key=${provider+id} type="button" aria-pressed=${!!selected} onClick=${()=>onChoose({provider,model:id,autoModel:!id})}>
   <span><strong>${title}</strong><small>${detail}</small></span>${selected&&html`<${Icon} n="check" s=${18}/>`}
  </button>`;
 };
 return html`<div class="gpt-choices">
  ${accounts.length>0&&html`<label>Ödeme hesabı<select class="in" aria-label="Ödeme hesabı" value=${provider} onChange=${e=>setProvider(e.target.value)}>
   <option value="gitmapp">Antigravity</option>
   ${accounts.map(a=>html`<option key=${a.provider} value=${a.provider}>${modelAccountName(a.provider,data)}</option>`)}
  </select></label>`}
  ${choice.reason&&html`<p role="status">${choice.reason}</p>`}
  ${!list?html`<p role="status">Modeller yükleniyor…</p>`:!list.length?html`<p role="alert">${platform?data.error||"Kullanılabilir model yok.":"Bu API hesabındaki modeller alınamadı."}</p>
   <button type="button" onClick=${()=>platform?models.reload():setRefresh(n=>n+1)}>Listeyi yenile</button>`:html`
   ${window.GitmappOpenAIWorkspace.modes(list,provider).map(mode=>row(mode.id,mode.label,mode.description))}
   ${list.map(m=>row(m.id,compactModelName(m.id),platform?(isAdminUser?"Sınırsız · Yönetici":((m.providerLabel?m.providerLabel+" · ":"")+"Üretim · "+m.credits+" kredi")):modelAccountName(provider,data)))}
   ${platform&&auth.user&&(isAdminUser?html`<div class="gpt-wallet" style=${{cursor:"default"}}>Yönetici · Sınırsız kredi</div>`:html`<button type="button" class="gpt-wallet" onClick=${()=>dispatchEvent(new Event("gm:buy"))}>${auth.user.credits??0} kredi · Kredi yükle</button>`) }`}
 </div>`;
}

 function ModelPicker({models,sel,setSel,close,auth,go,platformOnly=false,onPerformance,anchor,settings,setSettings,workMode,onWorkMode,onComposerMode}){
  const ref=useRef(null), restoreFocus=useRef(true), closeRef=useRef(close);
  closeRef.current=close;
  const [effort,setEffort]=useState(()=>settings?.reasoningEffort||readCopilotEffort());
  const [mode,setMode]=useState(()=>["planli","sohbet","hizli"].includes(workMode)?workMode:readCopilotWorkMode());
  useEffect(()=>{
   if(["low","medium","high","xhigh"].includes(settings?.reasoningEffort))setEffort(settings.reasoningEffort);
   else if(settings?.detail)setEffort(settings.detail==="kisa"?"low":settings.detail==="ayrintili"?"high":"medium");
  },[settings?.reasoningEffort,settings?.detail]);
  useEffect(()=>{
   if(["planli","sohbet","hizli"].includes(workMode))setMode(workMode);
  },[workMode]);
  const efforts=window.GitmappOpenAIWorkspace?.ANTIGRAVITY_EFFORTS||[
   {id:"low",detail:"kisa",label:"Hızlı",description:"Düşük gecikmeli hızlı yanıt ve küçük yamalar"},
   {id:"medium",detail:"dengeli",label:"Dengeli",description:"Günlük geliştirme için hız ve kalite dengesi"},
   {id:"high",detail:"ayrintili",label:"Derin",description:"Tam yığın mimari, tasarım ve karmaşık mantık"},
   {id:"xhigh",detail:"ayrintili",label:"En yüksek",description:"Zor hatalar, 3B/oyun ve kapsamlı yeniden kurulum"},
  ];
  const workModes=window.GitmappOpenAIWorkspace?.ANTIGRAVITY_WORK_MODES||[
   {id:"hizli",composerMode:"build",policy:"auto",label:"Otomatik",description:"Sorunu yanıtlar, işi doğrudan üretir ve doğrular"},
   {id:"planli",composerMode:"plan",policy:"approved",label:"Planla",description:"Önce planı gösterir, onaylayınca uygular"},
   {id:"sohbet",composerMode:"chat",policy:"auto",label:"Sohbet",description:"Kod yazmadan fikir geliştirir ve analiz eder"},
  ];
  const lineup=antigravityLineup(models?.data);
  const isAdminUser=!!(auth?.user?.admin||auth?.user?.unlimitedCredits);
  const canShowModels=!!(auth?.user?.admin&&models?.data?.showModels);
  function pickModel(item){
   const next=item.id==="antigravity/neon-orchestrator"?AUTO_MODEL_CHOICE:{provider:"gitmapp",model:item.id,autoModel:false};
   if(setSel)setSel(next);
   close();
  }
  function pickEffort(item){
   setEffort(item.id);
   if(setSettings)setSettings(v=>({...v,detail:item.detail,reasoningEffort:item.id}));
   saveCopilotSpeed(item.detail,item.id);
  }
  function pickWorkMode(item){
   setMode(item.id);
   saveCopilotWorkMode(item.id);
   if(onWorkMode)onWorkMode(item.id);
   if(onComposerMode&&item.composerMode)onComposerMode(item.composerMode);
  }
  const activeId=(!sel||sel.autoModel||!sel.model||/^antigravity\/neon-orchestrator$|^gopilot$/i.test(sel.model))?"antigravity/neon-orchestrator":sel.model;
  React.useLayoutEffect(()=>{
   const panel=ref.current, trigger=anchor||document.activeElement;
   panel.showPopover();
   const leave=()=>closeRef.current();addEventListener("gm:buy",leave);
   const unwatch=trigger instanceof HTMLElement&&trigger.matches("button")?watchComposerPopup(panel,trigger,{limit:560,modal:true}):null;
   if(window.innerWidth<=820){
    panel.dataset.mobileSheet="true";
    panel.style.left="";
    panel.style.top="";
    panel.style.transform="";
   }else if(!unwatch){
    Object.assign(panel.style,{left:"50%",top:"16px",transform:"translateX(-50%)"});
   }
   panel.querySelector('button[aria-pressed="true"],.ag-model-card,.copilot-option')?.focus({preventScroll:true});
   const outside=event=>{if(panel.contains(event.target)||trigger?.contains(event.target))return;restoreFocus.current=false;closeRef.current()};
   const escape=event=>{if(event.key==="Escape"&&!event.defaultPrevented){event.preventDefault();event.stopPropagation();closeRef.current()}};
   document.addEventListener("pointerdown",outside);
   document.addEventListener("keydown",escape,true);
   return ()=>{
    removeEventListener("gm:buy",leave);unwatch?.();delete panel.dataset.mobileSheet;document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",escape,true);
    if(panel.matches(":popover-open"))panel.hidePopover();
    if(restoreFocus.current&&trigger?.isConnected)trigger.focus({preventScroll:true});
   };
  },[anchor]);
  return ReactDOM.createPortal(html`<div class="model-popover copilot-popover ag-model-popover" popover="manual" ref=${ref} role="dialog" aria-labelledby="ag-model-picker-title" aria-modal="false"><div class="model-dialog-inner">
   <header><div><h2 id="ag-model-picker-title">Antigravity</h2><small class="ag-picker-sub">Model, düşünme düzeyi ve çalışma biçimi</small></div><button type="button" class="ib" aria-label="Antigravity menüsünü kapat" onClick=${close}><${Icon} n="x" s=${17}/></button></header>
   <div class="copilot-sections">
    <section class="copilot-section" aria-label="Antigravity modelleri">
     <div class="copilot-section-title">Antigravity Modelleri</div>
     <div class="ag-model-grid">
      ${lineup.map(item=>{
       const active=activeId===item.id;
       return html`<button key=${item.id} type="button" class=${"ag-model-card"+(active?" is-active":"")} aria-pressed=${active} onClick=${()=>pickModel(item)}>
        <span class="ag-model-main">
         <span class="ag-model-head"><strong>${item.shortName||item.name}</strong>${item.badge&&html`<span class="ag-model-badge">${item.badge}</span>`}</span>
         <small>${item.specialty||item.speedHint||""}</small>
        </span>
        <span class="ag-model-meta">
         <span class="ag-model-credit">${isAdminUser?"Sınırsız":(item.credits??3)+" kredi"}</span>
         ${active&&html`<${Icon} n="check" s=${16}/>`}
        </span>
       </button>`;
      })}
     </div>
    </section>
    <section class="copilot-section" aria-label="Düşünme düzeyi">
     <div class="copilot-section-title">Düşünme düzeyi</div>
     <div class="ag-seg-row" role="group" aria-label="Düşünme düzeyi seçimi">
      ${efforts.map(item=>html`<button key=${item.id} type="button" class=${"ag-seg-pill"+(effort===item.id?" is-active":"")} aria-pressed=${effort===item.id} title=${item.description} onClick=${()=>pickEffort(item)}>${item.label}</button>`)}
     </div>
    </section>
    <section class="copilot-section" aria-label="Çalışma biçimi">
     <div class="copilot-section-title">Çalışma biçimi</div>
     <div class="ag-seg-row" role="group" aria-label="Çalışma biçimi seçimi">
      ${workModes.map(item=>html`<button key=${item.id} type="button" class=${"ag-seg-pill"+(mode===item.id?" is-active":"")} aria-pressed=${mode===item.id} title=${item.description} onClick=${()=>pickWorkMode(item)}>${item.label}</button>`)}
     </div>
    </section>
    ${canShowModels&&html`<section class="copilot-section copilot-admin-models" aria-label="Yönetim model listesi">
     <div class="copilot-section-title">Ham sağlayıcı modelleri (Yönetim)</div>
     <${ModelBrowser} models=${models} auth=${auth} choice=${sel} onChoose=${choice=>{if(setSel(choice)!==false)close()}} go=${go&&((dest)=>{restoreFocus.current=false;close();go(dest)})} platformOnly=${platformOnly} setSettings=${setSettings}/>
    </section>`}
   </div>
   ${canShowModels&&onPerformance&&html`<button type="button" class="btn g s model-performance-link" onClick=${()=>{restoreFocus.current=false;onPerformance()}}>Model performansı</button>`}
  </div></div>`,document.body);
 }

 function useOpenAIImageCatalog(provider="gitmapp",enabled=true){
  const [entry,setEntry]=useState(null),[attempt,reload]=useState(0);
  useEffect(()=>{if(!enabled)return;let current=true;
   api("GET","/api/media/openai-image/models?provider="+encodeURIComponent(provider)).then(data=>{if(current)setEntry({provider,attempt,data:window.GitmappOpenAIWorkspace.imageCatalog(data)})}).catch(error=>{if(current)setEntry({provider,attempt,data:{models:[],available:false,error:error.message||"OpenAI görsel modelleri alınamadı."}})});
   return()=>{current=false};
  },[provider,enabled,attempt]);
  return {data:entry&&entry.provider===provider&&entry.attempt===attempt?entry.data:null,reload:()=>reload(n=>n+1)};
 }
 function OpenAIImageChoice({catalog,model,setModel,disabled=false}){
  const data=catalog.data;
  return html`<div class="ms-image-model"><label>OpenAI görsel modeli<select class="in" aria-label="OpenAI görsel modeli" value=${model} disabled=${disabled||!data?.available} onChange=${e=>setModel(e.target.value)}>
   <option value="auto">Otomatik</option>${(data?.models||[]).map(item=>html`<option key=${item.id} value=${item.id}>${item.label||item.id}${item.credits!=null?" · "+item.credits+" kredi":""}</option>`)}
  </select></label>${!data?html`<small role="status">Görsel modelleri yükleniyor…</small>`:!data.available?html`<p class="ms-err" role="alert">${data.error||"Bu hesapta kullanılabilir OpenAI görsel modeli bulunamadı."}<button type="button" class="btn g s" onClick=${catalog.reload}>Yenile</button></p>`:null}</div>`;
 }

 function ModelsPage({models,auth,preference,go}){
  const data=models.data, choice=modelChoice(models,auth,preference.choice);
  const lineup=antigravityLineup(data);
  const activeId=(!choice||choice.autoModel||!choice.model||/^antigravity\/neon-orchestrator$|^gopilot$/i.test(choice.model))?"antigravity/neon-orchestrator":choice.model;
  const isAdminUser=!!(auth?.user?.admin||auth?.user?.unlimitedCredits);
  const pick=item=>{
   const next=item.id==="antigravity/neon-orchestrator"?AUTO_MODEL_CHOICE:{provider:"gitmapp",model:item.id,autoModel:false};
   preference.set(next);
   window.__gmToast?.("Antigravity modeli: "+(item.shortName||item.name));
  };
  return html`<section class="model-catalog">
   <${VisualPageHero}
    eyebrow="Antigravity Model Ailesi"
    title="Antigravity Modelleri"
    description="İşi anlayan otomatik yönlendirme veya doğrudan Gemini 4 Neon, Carbon, Pro, Flash, Hydrogen ve Claude Code Sonnet seçimiyle uygulama, web sitesi ve oyun üret."
    scene="studio-create"
    actions=${html`<button type="button" class="btn" onClick=${()=>go("studio")}>Stüdyo’ya dön</button>`}
    steps=${[
     {title:"Modelini seç",desc:"Otomatikte Gemini 4 Neon mimari ve kodu kurar; istersen tek tıkla istediğin modeli sabitle."},
     {title:"Canlı önizlemeyi gör",desc:"Üretilen uygulama, web sitesi veya oyun Stüdyo sahnesinde anında açılır."},
     {title:"Onayla ve yayınla",desc:"Değişiklikler dalda doğrulanır; yayın her zaman senin onayındadır."}
    ]}
   />
   <div class="ag-model-grid ag-models-page-grid" role="group" aria-label="Antigravity modelleri">
    ${lineup.map(item=>{
     const active=activeId===item.id;
     return html`<button key=${item.id} type="button" class=${"ag-model-card"+(active?" is-active":"")} aria-pressed=${active} onClick=${()=>pick(item)}>
      <span class="ag-model-main">
       <span class="ag-model-head"><strong>${item.shortName||item.name}</strong>${item.badge&&html`<span class="ag-model-badge">${item.badge}</span>`}</span>
       <small>${item.specialty||item.speedHint||""}</small>
      </span>
      <span class="ag-model-meta">
       <span class="ag-model-credit">${isAdminUser?"Sınırsız":(item.credits??3)+" kredi"}</span>
       ${active&&html`<${Icon} n="check" s=${16}/>`}
      </span>
     </button>`;
    })}
   </div>
   ${auth?.user?.admin&&html`<div style=${{marginTop:24}}><h2>Yönetim Sağlayıcıları ve Kendi API Anahtarın</h2><${ModelBrowser} models=${models} auth=${auth} choice=${choice} onChoose=${next=>{preference.set(next);window.__gmToast?.("Model seçildi")}}/></div>`}
  </section>`;
 }

 function Account({auth,health,toast,models,go}){
  const [u,setU]=useState(null);const [keys,setKeys]=useState({});const [busy,setBusy]=useState("");
  const load=()=>api("GET","/api/me/usage").then(j=>{setU(j);auth.patch({credits:j.credits})}).catch(e=>toast(e.message));
  useEffect(()=>{if(auth.user)load()},[auth.user&&auth.user.id]);
  if(!auth.user)return html`<div style=${{maxWidth:440,margin:"30px auto"}} class="box"><${AuthBox} auth=${auth} health=${health} toast=${toast} reason="Hesabınızı, kredinizi ve API anahtarlarınızı görmek için giriş yapın."/></div>`;
  const d=models.data||{byok:[]};
  const isAdminUser=!!(auth.user.admin||auth.user.unlimitedCredits||u?.unlimitedCredits);
  async function saveKey(p){setBusy(p);try{const j=await api("PUT","/api/keys/"+p,{key:(keys[p]||"").trim()});toast("Anahtar bağlandı ✓ ("+j.models+" model)");setKeys(k=>({...k,[p]:""}));models.reload()}catch(e){toast(e.message)}setBusy("")}
  async function delKey(p){setBusy(p);try{await api("DELETE","/api/keys/"+p);toast("API anahtarı kaldırıldı");models.reload()}catch(e){toast(e.message)}setBusy("")}
  async function buy(c,p){try{const id="GM-"+Date.now().toString(36).toUpperCase();await api("POST","/api/orders",{id,name:auth.user.name||auth.user.email,email:auth.user.email,brand:"Kredi paketi",tier:"site",mobile:"yok",hosting:"biz",ai:[],bakim:false,idea:c+" kredi satın alma talebi ("+p+" ₺)",type:"kredi",total:p,monthly:0});toast("Talebiniz alındı ("+id+"). Ödeme bağlantısı size iletilecek.")}catch(e){toast(e.message)}}
  const KL={build:"Üretim",plan:"Plan",review:"Kontrol"};
  return html`<div><h1>Hesabım</h1><p class="sub">${auth.user.email}</p>
  <div class="gm-uid-row" style=${{display:"inline-flex",alignItems:"center",gap:8,flexWrap:"wrap",margin:"0 0 14px",fontSize:13,color:"var(--mut)"}}>
   <span>Kullanıcı kimliği:</span>
   <code style=${{padding:"3px 8px",borderRadius:8,background:"var(--card)",border:"1px solid var(--line)",color:"var(--txt)",userSelect:"all"}}>${auth.user.id}</code>
   <button type="button" class="btn g s" onClick=${()=>copyText(auth.user.id,toast,"Kullanıcı kimliği kopyalandı")}><${Icon} n="copy" s=${13}/> Kopyala</button>
  </div>
   <div class="grid" style=${{gridTemplateColumns:"repeat(auto-fill,minmax(min(100%,300px),1fr))"}}>
    <div class="box" style=${{margin:0}}><div style=${{color:"var(--mut)",fontSize:13}}>${isAdminUser?"Yönetici erişimi":"Gitmapp krediniz"}</div><div style=${{fontSize:isAdminUser?28:40,fontWeight:800}}><${Icon} n="gem" s=${16}/> ${isAdminUser?"Yönetici · Sınırsız":(u?u.credits:auth.user.credits)}</div>
     <div style=${{display:"flex",gap:8,flexWrap:"wrap",marginTop:10}}>${!isAdminUser&&html`<button class="btn s" onClick=${()=>dispatchEvent(new Event("gm:buy"))}><${Icon} n="plus" s=${14}/> Kredi yükle</button>`}<button class="btn g s" onClick=${()=>dispatchEvent(new Event("gm:cr"))}><${Icon} n="chart" s=${14}/> Kullanım</button></div>
     <p style=${{color:"var(--mut)",fontSize:12,marginTop:8}}>${isAdminUser?"Yönetici hesabın kredi ve kullanım limitlerinden muaftır; gerçek maliyet kayıtları sürer.":"Kart ile anında ya da Havale/EFT ile. Krediler süresizdir."}</p></div>
    <div class="box" style=${{margin:0}}><div style=${{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}><b><${Icon} n="link" s=${16}/> Bağlantılar & MCP</b><button type="button" class="btn g s" onClick=${()=>go("baglantilar")}>Tümünü yönet</button></div><table style=${{marginTop:6}}><tbody>
     <tr><td><${Icon} n="code" s=${16}/> GitHub</td><td>${auth.user.github?html`<span style=${{color:"var(--ok)"}}>@${auth.user.github}</span>`:html`<button type="button" class="btn g s" onClick=${()=>go("baglantilar")}>Bağla</button>`}</td></tr>
     <tr><td><${Icon} n="palette" s=${16}/> Canva (tasarım & MCP)</td><td>${auth.user.canva?html`<span style=${{color:"var(--ok)"}}>Bağlı</span>`:html`<button type="button" class="btn g s" onClick=${()=>go("baglantilar")}>Bağla</button>`}</td></tr>
     </tbody></table></div></div>
  <p class="sub">${isAdminUser ? "Varsayılan motor Antigravity. İstersen Gemini, OpenAI veya OpenRouter API anahtarını bağlayarak doğrudan kendi hesabından da çalıştırabilirsin; kişisel hesaplar birbirinden bağımsızdır." : "Çalışma alanın Antigravity (Gemini 4 Neon, Carbon ve Hydrogen) ile otomatik çalışır; istediğin modeli Stüdyo veya Modeller sayfasından seçebilirsin."}</p>
  <div class="box gm-account-legal-bar" style=${{display:"flex",flexWrap:"wrap",alignItems:"center",justifyContent:"space-between",gap:10,margin:"10px 0 12px"}}>
   <div style=${{fontSize:13}}><b>Uygulama, Veri &amp; Yasal Haklar</b><div style=${{color:"var(--mut)",fontSize:12}}>GDPR · 6698 KVKK · EU AI Act · Mağaza uyumu</div></div>
   <div style=${{display:"flex",gap:8,flexWrap:"wrap"}}>
    <button type="button" class="btn g s" onClick=${()=>go("indir")}><${Icon} n="download" s=${14}/> Uygulamayı İndir</button>
    <button type="button" class="btn g s" onClick=${async()=>{try{const d=await api("GET","/api/me/export");const bl=new Blob([JSON.stringify(d,null,2)],{type:"application/json;charset=utf-8"});const u=URL.createObjectURL(bl);const a=document.createElement("a");a.href=u;a.download="gitmapp-verilerim-"+(auth.user?.id||"hesap")+".json";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);toast("Veri dışa aktarımın indirildi")}catch(e){toast(e.message||"Veri indirilemedi")}}}><${Icon} n="download" s=${14}/> Verilerimi indir</button>
    <a class="btn g s" href="yasal/#gizlilik" target="_blank" rel="noopener">Yasal &amp; Gizlilik</a>
    ${!isAdminUser&&html`<button type="button" class="btn g s" style=${{color:"var(--err,#f87171)"}} onClick=${()=>dispatchEvent(new Event("gm:delete-account"))}>Hesabımı Sil</button>`}
   </div>
  </div>
  ${window.__gmAccountBillingSection&&html`<${window.__gmAccountBillingSection} auth=${auth} go=${go} openPro=${()=>dispatchEvent(new Event("gm:buy-pro"))}/>`}
  ${!isAdminUser&&html`<${BillingHistory} toast=${toast}/>`}
  ${isAdminUser&&html`<h2><${Icon} n="key" s=${16}/> Kişisel API bağlantılarım</h2><p class="sub" style=${{marginTop:-4}}>Bağladığınız anahtarla yapılan üretimlerde Gitmapp kredisi düşmez; ücret doğrudan sağlayıcıya ödenir. Anahtarlar sunucuda şifreli tutulur ve bir daha gösterilmez.</p>
  <div class="grid" style=${{gridTemplateColumns:"repeat(auto-fill,minmax(min(100%,300px),1fr))"}}>${d.byok.map(b=>html`<div key=${b.provider} class="box" style=${{margin:0,display:"flex",flexDirection:"column",gap:8}}><div style=${{display:"flex",alignItems:"center",gap:8}}><b style=${{flex:1}}>${b.label}</b>${b.connected?html`<span class="tag" style=${{background:"#14532d",borderColor:"#166534",color:"#dcfce7"}}>Bağlı ••••${b.last4}</span>`:""}</div>
   ${b.connected?html`<button class="btn g s" disabled=${busy===b.provider} onClick=${()=>delKey(b.provider)}>Anahtarı kaldır</button>`:html`<div style=${{display:"flex",gap:6}}><input class="in" type="password" autocomplete="off" style=${{flex:1}} aria-label=${b.label+" API anahtarı"} placeholder=${b.hint||"API anahtarı"} value=${keys[b.provider]||""} onInput=${e=>setKeys(k=>({...k,[b.provider]:e.target.value}))}/><button class="btn s" disabled=${busy===b.provider||!(keys[b.provider]||"").trim()} onClick=${()=>saveKey(b.provider)}>${busy===b.provider?"…":"Bağla"}</button></div>
    <a href=${b.keyUrl} target="_blank" rel="noopener noreferrer" style=${{fontSize:12,display:"inline-flex",alignItems:"center",minHeight:36}}>Anahtarı nereden alırım? ↗</a>`}</div>`)}</div>`}
  <h2><${Icon} n="chart" s=${16}/> Kullanım geçmişi</h2>
  ${isAdminUser&&u&&u.summary?.truth?.picked>0&&html`<p class="use-truth" role="status"><${Icon} n=${u.summary.truth.same===u.summary.truth.picked?"check":"alert"} s=${15}/> Son 30 günde model seçtiğin ${u.summary.truth.picked} isteğin ${u.summary.truth.same} tanesini seçtiğin model yanıtladı.${u.summary.truth.same<u.summary.truth.picked?" Eski kayıtlarda farklı modeller bulunabilir. Yeni isteklerde açıkça seçtiğin model kullanılamıyorsa modelini değiştirmen istenir.":""}</p>`}
  ${!u?html`<div class="empty">Yükleniyor…</div>`:!Array.isArray(u.usage)||!u.usage.length?html`<div class="empty">Henüz kullanım yok.</div>`:html`<table><thead><tr><th>Tarih</th><th>İşlem</th><th>${isAdminUser?"Model":"Motor"}</th><th>Kaynak</th><th>Kredi</th></tr></thead><tbody>${u.usage.map(x=>html`<tr><td>${new Date(x.created.replace(" ","T")+"Z").toLocaleString("tr-TR")}</td><td>${KL[x.kind]||x.kind}</td><td style=${{fontSize:12}}>${isAdminUser?html`${shortModel(x.model)}${x.requested&&modelKey(x.requested)!==modelKey(x.model)&&html`<small class="use-off">Seçtiğin ${shortModel(x.requested)} yanıt vermedi, yerine bu model çalıştı</small>`}`:"Antigravity"}</td><td>${iconLabel(x.provider==="gitmapp"?"💎 Gitmapp"+(isAdminUser&&x.served&&x.served!=="ana"?" · "+(PROVIDER_NAMES[x.served]||x.served):""):(isAdminUser?"🔑 "+(PROVIDER_NAMES[x.provider]||x.provider):"💎 Gitmapp"))}</td><td>${x.credits?"−"+x.credits:"0"}</td></tr>`)}</tbody></table>`}
 </div>`;
}

function CreditAdmin({selected="",done,close,toast}){
 const [email,setEmail]=useState(selected),[amount,setAmount]=useState("100"),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function submit(e){
  e.preventDefault();if(busy)return;setBusy(true);setError("");
  try{const j=await api("POST","/api/admin/credits",{email,amount:Number(amount)});if(toast)toast("Yeni bakiye: "+j.credits);if(done)done()}catch(e){setError(e.message)}finally{setBusy(false)}
 }
 return html`<form class="box adm-credit" onSubmit=${submit}><h3>Kullanıcıya kredi yükle</h3><label>E-posta<input class="in" type="email" required readOnly=${!!selected} value=${email} onInput=${e=>setEmail(e.target.value)}/></label><label>Kredi miktarı<input class="in" type="number" min="1" max="100000" required value=${amount} onInput=${e=>setAmount(e.target.value)}/></label><button class="btn" disabled=${busy}>Yükle</button>${close&&html`<button type="button" class="btn g" onClick=${close} disabled=${busy}>Vazgeç</button>`}${error&&html`<p role="alert">${error}</p>`}</form>`;
}

/* ================= UYGULAMA ================= */
// ---------- Oti: yan sohbet, sesli konuşma, oto pilot ----------

const CP_VIEWS={elementler:"Elementler",figma:"Figma Kütüphanesi",akademi:"Akademi",beceriler:"Beceri Kütüphanesi",depo:"Depo",ana:"Ana sayfa",studio:"Geliştir",posta:"Posta",gunluk:"Günlük Brifing",saha:"Saha Stüdyosu","dot-fabrika":"Kişisel Ajanlar",ekosistem:"Kurumsal Ekosistem",magaza:"Keşfet",uygulamalarim:"Projeler",sablonlar:"Şablonlar",efektler:"Efektler",temalar:"Temalar","ui-kitler":"UI Kitler",baglantilar:"Bağlantılar",eylem:"Eylem merkezi",otomasyon:"Git8",modeller:"Dil modelleri",hesabim:"Hesabım",pro:"Gitmapp Pro · $199",guncel:"Güncellemeler"};
const CP_CONFIRM={yap:1,kontrol:1,kaydet:1,yayinla:1,sablon:1,yeni:1,github:1,baglan:1,akis_kural:1,hesap:1};
const CHAT_DISCOVERY=[
 {action:"skills",title:"Bir uzmanlık seç",detail:"Araştırma, kod ve tasarım",image:"brand/home/assistant.webp"},
 {action:"media",title:"Görsel üret",detail:"Ürün görseli, afiş veya illüstrasyon",image:"brand/home/design.webp"},
 {action:"templates",title:"Bir şablonla başla",detail:"Çalışan site ve uygulamalar",image:"brand/home/web.webp"}
];
const CP_YES=/^(evet|onayla|onaylıyorum|onay|tamam|olur|başla|başlat|yap|devam|tabii|kesinlikle)\b/i,CP_NO=/^(hayır|vazgeç|iptal|atla|dur|istemiyorum|gerek yok)\b/i;
function cpParse(text){text=String(text||"");const m=text.match(/<eylem>([\s\S]*?)(<\/eylem>|$)/i);let acts=[];
 const body=text.replace(/<eylem>[\s\S]*?(<\/eylem>|$)/gi,"").replace(/```(?:json)?\s*\[\s*\{"t"[\s\S]*?```/g,"").trim();
 if(m&&m[2]){try{const j=JSON.parse(m[1].trim());acts=(Array.isArray(j)?j:[j]).filter(a=>a&&typeof a==="object"&&typeof a.t==="string"&&a.t!=="dotBuild").slice(0,6)}catch(e){}}
 return {body,acts}}
function cpLabel(a){const th=a.deger&&lookupDesign(a.deger);const K={app:"Uygulama",site:"Web sitesi",game:"Oyun"},M={hizli:"Hızlı",planli:"Planlı",ajan:"Ajan"};
 switch(a.t){case "git":return ["arrowRight",(CP_VIEWS[a.view]||a.view)+" sayfasını aç"];case "tur":return [KIND_ICON[a.deger]||"apps","Proje türü: "+(K[a.deger]||a.deger)];case "mod":return ["list","Mod: "+(M[a.deger]||a.deger)];
  case "tema":return ["palette","Tasarım: "+(th?th.name:a.deger)];case "ayar":return ["sliders","Çalıştırma ayarları",[a.sicaklik!=null?"yaratıcılık "+a.sicaklik:"",a.detay?"ayrıntı: "+a.detay:"",a.talimat?"talimat eklendi":""].filter(Boolean).join(" · ")];
  case "prompt":return ["edit","İstem kutusuna yaz",String(a.metin||"")];case "yap":return ["play","Geliştirmeye başla","kredi kullanır"];case "kontrol":return ["shield","Kontrol et ve düzelt","kredi kullanır"];
  case "kaydet":return ["save","Projeyi kaydet"];case "yayinla":return ["rocket","Yayın ayarlarını aç","yayın için panelde ayrı onay gerekir"];case "sablon":{const t=TEMPLATE_LIB.find(x=>x.id===a.id);return ["layers","Şablonu aç: "+(t?t.name:a.id),"mevcut çalışmanın yerine geçer"]}
  case "panel":return [{model:"cpu",tasarim:"palette",beceriler:"brain",ara:"search",ayarlar:"sliders",oturum:"list"}[a.ad]||"grid",({model:"Model seçici",tasarim:"Tasarım galerisi",beceriler:"Beceriler",ara:"Arama",ayarlar:"Ayarlar",oturum:"Oturum paneli"}[a.ad]||"Panel")+" açılsın"];
  case "akis_kural":return ["automation","Git8 kuralı oluştur",[AUTOMATION_EVENTS[a.event],a.title_filter||"Tüm projeler",a.message].join(" · ")];
  case "baglan":{const c=CONN.find(x=>x.id===a.id);return ["plug",(c?c.n:a.id)+(a.kapat?" bağlantısını kapat":" bağla"),a.id==="akis"?"Hesabındaki mevcut ve yeni projeler":a.alanlar?Object.values(a.alanlar).join(" · ").slice(0,60):""]}
  case "hesap":return [a.ad==="github"?"github":"user",({github:"GitHub",google:"Google",hostinger:"Hostinger"}[a.ad]||a.ad)+" hesabını bağla",a.ad==="hostinger"?"oturum panelinde API anahtarı":"giriş sayfasına gider"];
  case "yeni":return ["plus","Yeni proje başlat","açık çalışma kapanır"];case "github":return ["github",(a.devral?"Projeyi devral: ":"GitHub önizleme: ")+ghShort(a.url||""),a.devral?"kontrol edilir ve canlıya alınır":"Geliştir ve Tasarım'a alınabilir"];default:return ["dot",a.t]}}
function cpSpeakText(t){return String(t||"").replace(/```[\s\S]*?```/g," ").replace(/<[^>]+>/g," ").replace(/\[([^\]]+)\]\(https?:[^)]+\)/g,"$1").replace(/https?:\/\/\S+/g,"bağlantı").replace(/[*_#`>|~]/g,"").replace(/^\s*[-•]\s*/gm,"").replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu,"").replace(/\s+/g," ").trim()}
/* OpenAI API ses üretimi. Tarayıcı sağlayıcısına otomatik geçiş yapılmaz. */
const DEFAULT_ASSISTANT_VOICE="sage";
const VOX={audio:null,ac:null,src:null,el:null,gen:0,controller:null,
 ctx(){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;if(!this.ac||this.ac.state==="closed"){try{this.ac=new AC()}catch(e){return null}}if(this.ac.state==="suspended"||this.ac.state==="interrupted")try{this.ac.resume?.().catch(()=>{})}catch(e){}return this.ac},
 unlock(){const ac=this.ctx();if(ac){try{if(typeof ac.createBuffer==="function"&&typeof ac.createBufferSource==="function"){const b=ac.createBuffer(1,1,22050),s=ac.createBufferSource();s.buffer=b;s.connect(ac.destination);s.start(0)}}catch(e){}}if(!this.el){try{const a=document.createElement("audio");a.playsInline=true;a.setAttribute("playsinline","");this.el=a}catch(e){}}return ac},
 cloud(){return !!TOK.get()},
 stop(){this.gen++;this.controller?.abort();try{window.speechSynthesis?.cancel()}catch(e){}if(this.src){try{this.src.onended=null;this.src.stop?.();this.src.disconnect?.()}catch(e){}this.src=null}if(this.audio){try{this.audio.pause();if(this.audio===this.el){this.audio.removeAttribute("src");this.audio.load?.()}}catch(e){}this.audio=null}},
 async playBuf(ab,signal,o){
  const ac=this.ctx();if(!ac||typeof ac.decodeAudioData!=="function"||typeof ac.createBufferSource!=="function")return "no-ctx";
  try{
   if(ac.state==="suspended"||ac.state==="interrupted")await ac.resume().catch(()=>{});
   const buf=await ac.decodeAudioData(typeof ab.slice==="function"?ab.slice(0):ab);
   if(signal.aborted||!buf)return undefined;
   const src=ac.createBufferSource();src.buffer=buf;src.playbackRate.value=GS.ttsRate||1;src.connect(ac.destination);this.src=src;
   o.onStart?.();
   return await new Promise(resolve=>{
    let settled=false;
    const watchdog=setTimeout(()=>done(undefined),Math.max(5000,Math.round((buf.duration||8)*1000)+3000));
    const done=err=>{if(settled)return;settled=true;clearTimeout(watchdog);if(this.src===src)this.src=null;try{src.disconnect()}catch(e){}resolve(err)};
    signal.addEventListener("abort",()=>{try{src.stop()}catch(e){}done(undefined)},{once:true});
    src.onended=()=>done(undefined);
    try{src.start(0)}catch(e){done("Ses oynatılamadı.")}
   });
  }catch(e){return "decode-failed"}
 },
 async say(text,o={}){this.stop();if(window.__gmLiveVoiceActive)return;const id=this.gen;const clean=cpSpeakText(text);if(!clean)return;
  try{dispatchEvent(new CustomEvent("gm:audio-claim",{detail:{source:"vox"}}));window.GitmappDotAudio?.stopSpeaking?.()}catch(e){}
  let cloudErr="";
  if(this.cloud()){
   const ctl=new AbortController();this.controller=ctl;const {signal}=ctl;
   let url,audio;
   try{
    const tk=TOK.get();const r=await fetch(API+"/api/ai/tts",{method:"POST",signal,headers:{"Content-Type":"application/json",...(tk?{Authorization:"Bearer "+tk}:{})},body:JSON.stringify({text:clean.slice(0,1200),acceptWav:true,voice:GS.ttsCloudVoice||DEFAULT_ASSISTANT_VOICE,provider:window.__gmConversation?.getContext?.()?.provider||"gitmapp"})});
    if(!r.ok){const data=await r.json().catch(()=>({}));cloudErr=r.status===429||/429/.test(data.error||"")?"Doğal ses kullanım sınırına ulaşıldı.":"Doğal ses üretilemedi."}
    else{
     const blob=await r.blob();if(signal.aborted)return;
     if(!blob.size||!blob.type.startsWith("audio/")){cloudErr="Oynatılabilir ses kaydı gelmedi.";}
     else{
      const ab=typeof blob.arrayBuffer==="function"?await blob.arrayBuffer().catch(()=>null):null;
      if(signal.aborted)return;
      if(ab&&ab.byteLength){
       const ctxRes=await this.playBuf(ab,signal,o);
       if(ctxRes===undefined||signal.aborted)return ctxRes;
      }
      url=URL.createObjectURL(blob);audio=this.el||new Audio();audio.src=url;audio.playbackRate=GS.ttsRate||1;this.audio=audio;
      const playErr=await new Promise(resolve=>{
       const watchdog=setTimeout(()=>resolve("Ses kaydı zaman aşımına uğradı."),18000);
       const fin=err=>{clearTimeout(watchdog);resolve(err)};
       audio.onplaying=()=>o.onStart?.();audio.onended=()=>fin();audio.onerror=()=>fin("Ses kaydı oynatılamadı.");
       signal.addEventListener("abort",()=>fin(),{once:true});audio.play().catch(()=>fin(signal.aborted?undefined:"Ses oynatılamadı."));
      });
      if(!playErr||signal.aborted)return playErr;
      cloudErr=playErr;
     }
    }
   }catch(e){if(signal.aborted)return;cloudErr="Doğal sese bağlanılamadı."}
   finally{if(url)URL.revokeObjectURL(url);if(this.audio===audio){if(audio===this.el){try{audio.pause();audio.removeAttribute("src");audio.load?.()}catch(e){}}this.audio=null}if(this.controller===ctl)this.controller=null}
  }
  if(id!==this.gen)return;
  return cloudErr||"Sesli yanıt şu anda kullanılamıyor. Bağlantını kontrol edebilir veya yazarak devam edebilirsin.";
 }};
try{addEventListener("gm:audio-claim",e=>{if(e?.detail?.source&&e.detail.source!=="vox")VOX.stop()});addEventListener("gm:voice-stop-all",e=>{if(e?.detail?.source!=="vox")VOX.stop()})}catch(e){}
// Asistan halkası: rehberin ve asistanın ortak kimliği (dinliyor / düşünüyor / konuşuyor)
const AsstOrb=({s=44,state=""})=>html`<span class=${"ao "+state} style=${{width:s,height:s}} aria-hidden="true"><b class="ao-glow"></b><b class="ao-ring"></b><b class="ao-ring r2"></b><i class="ao-core"><${Icon} n="sparkles" s=${Math.round(s*.38)} w=${1.6}/></i></span>`;
const AO_ST={listen:"Dinliyor",think:"Düşünüyor",talk:"Konuşuyor","":"Hazır"};
function ghostEnsure(){let c=document.getElementById("ghost");if(!c){c=document.createElement("div");c.id="ghost";c.innerHTML='<svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 3l7 18 2.5-7.5L21 11z" fill="#fff" stroke="#0f0f0e" stroke-width="1.4" stroke-linejoin="round"/></svg><span class="gh-ring"></span><span class="gh-tag">Gitmapp</span>';document.body.appendChild(c);c.style.transform="translate("+(innerWidth*.6)+"px,"+(innerHeight*.8)+"px)"}return c}
function ghostPoint(el){const c=ghostEnsure();el.scrollIntoView({block:"nearest",behavior:"smooth"});setTimeout(()=>{const r=el.getBoundingClientRect();c.classList.add("on","wait");c.style.transform="translate("+(r.left+r.width*.5)+"px,"+(r.top+r.height*.6)+"px)"},120)}
function ghostHide(){const c=document.getElementById("ghost");if(c)c.classList.remove("on","wait")}
// Studio dışındaki işler için: hedef varsa imleçle tıklat, yoksa doğrudan yap
const ghostDo=(sel,fn,o)=>document.querySelector(sel)?ghostRun([{el:sel,fn,...(o||{})}]):Promise.resolve(fn());

// Shared safe text rendering for Studio questions and the assistant, including streamed code.
const ConversationReply=window.GM_CONVERSATION_FORMAT.createReply(React);
const {NextTasks:OtiNextTasks}=window.GitmappOtiFlow.makeComponents({React,html,Icon,api:(...a)=>api(...a)});
function StreamingReply({text}){
 const [length,setLength]=useState(0),shown=useRef(0);
 useEffect(()=>{
  if(matchMedia("(prefers-reduced-motion: reduce)").matches){shown.current=text.length;setLength(text.length);return}
  let frame;
  const advance=()=>{
   const remaining=text.length-shown.current;
   shown.current=remaining<=0?text.length:shown.current+Math.ceil(remaining/16);
   setLength(shown.current);
   if(shown.current<text.length)frame=requestAnimationFrame(advance);
  };
  frame=requestAnimationFrame(advance);
  return ()=>cancelAnimationFrame(frame);
 },[text]);
 return html`<${ConversationReply} text=${text.slice(0,length)}/>`;
}
function CopilotReply({text}){return html`<${ConversationReply} text=${text}/>`}
function generalChatScope(account){
 const thread=workspaceChat(account);
 return thread?JSON.stringify([account,null,null,null,null,thread]):studioScope(account,null);
}
// Offer the native document selection to the current chat without changing it on pointer down.
function SelectionQuestion({onAsk,toast}){
 const [picked,setPicked]=useState(null);
 const button=useRef(null);
 useEffect(()=>{
  let frame=0;
  function read(){
   frame=0;
   const sel=document.getSelection();
   if(!sel?.rangeCount||sel.isCollapsed)return setPicked(null);
   const range=sel.getRangeAt(0),node=range.commonAncestorContainer;
   const el=node.nodeType===1?node:node.parentElement;
   const blocked='button,input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="dialog"],[inert],.cp-in';
   if(!el?.closest("main.main")||el.closest(blocked)||document.activeElement?.matches("input,textarea")||document.querySelector('dialog[open],[aria-modal="true"]:not([hidden])'))return setPicked(null);
   const text=sel.toString().trim();
   const rect=range.getBoundingClientRect(),vp=window.visualViewport;
   const left=vp?.offsetLeft||0,top=vp?.offsetTop||0,right=left+(vp?.width||innerWidth),bottom=top+(vp?.height||innerHeight);
   if(!text||!rect.width||rect.bottom<=top||rect.top>=bottom||rect.right<=left||rect.left>=right)return setPicked(null);
   const width=Math.min(194,right-left-16);
   const below=rect.bottom+8,above=rect.top-48;
   const preferBelow=matchMedia("(pointer:coarse)").matches&&below+40<=bottom;
   const y=preferBelow||above<top?below:above;
   setPicked({text,width,left:Math.max(left+8,Math.min(rect.left,right-width-8)),top:Math.max(top+4,Math.min(y,bottom-44))});
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(read)}
  function dismiss(e){if(e.key==="Escape"||e.type==="pointerdown"&&!button.current?.contains(e.target)){
   cancelAnimationFrame(frame);frame=0;setPicked(null);
   if(e.key==="Escape"&&button.current){document.getSelection()?.removeAllRanges();e.stopPropagation()}
  }}
  document.addEventListener("selectionchange",schedule);
  document.addEventListener("scroll",schedule,true);
  window.addEventListener("resize",schedule);
  window.visualViewport?.addEventListener("resize",schedule);
  window.visualViewport?.addEventListener("scroll",schedule);
  document.addEventListener("pointerdown",dismiss,true);
  document.addEventListener("keydown",dismiss);
  return ()=>{
   cancelAnimationFrame(frame);
   document.removeEventListener("selectionchange",schedule);
   document.removeEventListener("scroll",schedule,true);
   window.removeEventListener("resize",schedule);
   window.visualViewport?.removeEventListener("resize",schedule);
   window.visualViewport?.removeEventListener("scroll",schedule);
   document.removeEventListener("pointerdown",dismiss,true);
   document.removeEventListener("keydown",dismiss);
  };
 },[]);
 function ask(){
  if(!picked)return;
  onAsk(picked.text);setPicked(null);document.getSelection()?.removeAllRanges();
 }
 useEffect(()=>{
  if(!picked)return;
  function shortcut(e){if(e.altKey&&e.key==="Enter"&&!e.isComposing){e.preventDefault();ask()}}
  document.addEventListener("keydown",shortcut);
  return ()=>document.removeEventListener("keydown",shortcut);
 },[picked,onAsk]);
 if(!picked)return null;
 return ReactDOM.createPortal(html`<div ref=${button} class="selection-ask" role="group" aria-label="Seçili metin işlemleri" style=${{left:picked.left,top:picked.top,width:picked.width}} onMouseDown=${e=>e.preventDefault()}>
  <button type="button" title="Gitmapp’e sor (Alt+Enter)" aria-keyshortcuts="Alt+Enter" onClick=${ask}><${Icon} n="msgSpark" s=${16}/> Gitmapp’e sor</button>
  <button type="button" aria-label="Seçili metni kopyala" title="Kopyala" onClick=${event=>copyText(picked.text,toast,"Seçili metin kopyalandı",event.currentTarget)}><${Icon} n="copy" s=${16}/></button>
 </div>`,document.body);
}
const SELECTION_SHORTCUTS=[
 ["Açıkla","Bu metni açıkla.","chat"],
 ["Özetle","Bu metnin ana fikrini iki cümlede özetle.","list"],
 ["Sadeleştir","Bu metni anlamını koruyarak daha sade bir dille yeniden yaz.","edit"],
 ["Kodu incele","Seçili kodun ne yaptığını açıkla ve varsa düzeltilmesi gereken noktaları belirt.","code"]
];
function quotedMessage(m){
 return m.quote?m.content+"\n\nSeçilen metin (alıntı):\n"+m.quote:m.content;
}
function Copilot(props){
 const [,refresh]=useState(0);
 React.useLayoutEffect(()=>{const update=()=>refresh(v=>v+1);addEventListener("gm:studio",update);return()=>removeEventListener("gm:studio",update)},[]);
 const c=props.ctx();
 const scope=props.scopeOverride||(c.sayfa==="studio"?c.studyo.scope:null)||generalChatScope(props.auth.user?.id||"guest");
 return html`<${CopilotThread} key=${scope} scope=${scope} ...${props}/>`;
}
// Keep the history indicator tied to the last reply or action in this conversation.
function cpSessNote(account,scope,msgs,status,visible,awaitingTool){
 const project=JSON.parse(scope);
 if(project[1])return;
 const first=msgs.find(m=>m.role==="user"&&m.content);
 if(!first)return;
 const key="chat:"+scope,prev=sessList(account).find(x=>x.key===key);
 const finished=prev?.status==="running"&&status!=="running";
 const unread=status==="running"?false:finished?(status==="done"||status==="error")&&(!visible||document.hidden):!!prev?.unread;
 sessPut(account,{key,kind:"chat",ws:{kind:"chat",id:"chat",label:"Asistan"},
  ...(prev?.projectId?{projectId:prev.projectId,projectName:prev.projectName||""}:{}),
  name:prev?.named?prev.name:scShort(first.content,46),
  prompt:String(msgs.findLast(m=>m.role==="user")?.content||"").slice(0,80),
  status,unread,awaitingTool:awaitingTool||null,at:Date.now()});
}
function replyFlowLabel(message){
 if(message.err)return message.partial?"Yanıt yarıda kaldı":"Yanıt alınamadı";
 if(message.stopped)return "Durduruldu";
 const states=Array.isArray(message.st)?message.st:[];
 for(const [state,label] of [["run","Adım uygulanıyor"],["failed","Adım başarısız"],["waiting_connection","Bağlantı bekleniyor"],["waiting_approval","Onay bekleniyor"],["queued","Sırada"],["ask","Onay bekleniyor"],["wait","Adım seçimi bekleniyor"]]){
  if(states.includes(state))return label;
 }
 if(message.tools?.some(tool=>tool?.ok===false))return "Araç başarısız";
 if(states.length&&states.every(state=>state==="skip"))return "Adımlar atlandı";
 return states.includes("done")?"İşlem tamamlandı":"Yanıt hazır";
}
function CpReasoningInline({run,entries=[]}){
 const list=Array.isArray(entries)?entries:[];
 React.useEffect(()=>{if(run&&window.GitmappWorkPanel?.store?.publish)window.GitmappWorkPanel.store.publish({...run,entries:list})},[run?.id,run?.running,run?.stopped,run?.failed,run?.elapsed,run?.label,list.length]);
 if(!run)return null;
 const statusLabel=run.running?(run.label||"Çalışılıyor…"):run.failed?"Tamamlanamadı":run.stopped?"Durduruldu":(run.elapsed!=null&&run.elapsed>0?`${clTime(run.elapsed)} çalışıldı`:(run.label||"Hazır"));
 return html`<details class=${"cp-reasoning"+(run.running?" is-running":"")}>
  <summary class="cp-reasoning-sum">
   <span class="cp-reasoning-dot" aria-hidden="true"></span>
   <span class=${"cp-reasoning-label"+(run.running?" shimmer":"")}>${statusLabel}</span>
   ${list.length>0&&html`<span class="cp-reasoning-count">${list.length} adım</span>`}
  </summary>
  <div class="cp-reasoning-body">
   ${run.running&&html`<progress class="rs-progress" aria-label=${statusLabel}></progress>`}
   ${list.length>0?html`<${ConversationActivity} events=${list} running=${!!run.running}/>`
   :html`<p class="cp-reasoning-empty">${run.running?"Adımlar hazırlanıyor…":"Sessizce tamamlandı."}</p>`}
  </div>
 </details>`;
}
function ReplyHeader({model,label,working=false,elapsed,tools=[],repoContext=null}){
 return html`<div class="reply-author"><${Icon} n="gitmappAgent" s=${22}/>
  <b class="reply-brand">Gitmapp</b>
  <span role=${working?"status":undefined} class="reply-phase">${working&&html`<span class="gm-glyph" aria-hidden="true"></span>`}<span key=${label} class=${working?"reply-phase-active shimmer":""}>${label}</span></span>
  ${repoContext?.activeRepo&&html`<span class="gm-route-meta" title=${repoContext.reason||"Bağlam deposu"}>${repoContext.activeRepo}${repoContext.branch?" · "+repoContext.branch:""}</span>`}
  ${working&&Number.isFinite(elapsed)&&html`<time class="reply-elapsed" title="Geçen süre">${clTime(elapsed)}</time>`}
  ${Array.isArray(tools)&&tools.length>0&&html`<details class="reply-tools"><summary>Araçlar · ${tools.length}</summary><ul>${tools.map((tool,i)=>html`<li key=${i}>${tool.title} · ${tool.ok?"Tamamlandı":"Başarısız"}</li>`)}</ul></details>`}
 </div>`;
}
function CopilotThread({modelPreference,health,scope,scopeOverride,canonicalActive=true,assistantOpen,assistantProject,visible=true,selectionRequest,consumeSelection,close,run,ctx,auth,models,openAuth,toast,skillDraft,consumeSkillDraft,openTools,workspaceAction,accountTools,dot,dotProject,closeDot,openDevs=null,onRefreshOpenDevs=null,multiRepoState:mrProp=null,api:apiProp=null}){const phone=usePhoneLayout();const [,setSb]=useState(0);useEffect(()=>{const h=()=>setSb(x=>x+1);addEventListener("gm:studio",h);return()=>removeEventListener("gm:studio",h)},[]);
 const mrState=mrProp||window.GitmappMultiRepo?.store?.getState?.()||{repos:[],activeRepo:"",routing:null,analyzing:false};
 const mrApi=apiProp||(typeof api==="function"?api:null);
 const CpRepoRoutingPill=useMemo(()=>window.GitmappMultiRepo?.components?.(React,html,p=>React.createElement(Icon,p))?.RepoRoutingPill||null,[]);
 const {saved:flowSources,saveSource,removeSource}=useFlowSources(scope,toast);
 const [sourceSpace,setSourceSpace]=useState(false);
 const [devStageOpen,setDevStageOpen]=useState(false);
 const [devStageTab,setDevStageTab]=useState("live");
 const [savedRoute,setSavedRoute]=useState(()=>LS.get("cpModel:"+scope,null));
 const [modelPicker,setModelPicker]=useState(false);
 const studio=ctx().studyo;
 const localChoice=choice=>{LS.set("cpModel:"+scope,choice);setSavedRoute(choice)};
 const billing=modelChoice(models,auth,studio.acik?studio.modelChoice||modelPreference.choice:savedRoute||modelPreference.choice);
 const chooseModel=choice=>{
  if(R.current.busy)return false;
  if(studio.acik)return studio.chooseRoute(choice);
  localChoice(modelPreference.set(choice));return true;
 };
 const billingRef=useRef(null);billingRef.current=billing;
 const [msgs,setMsgs]=useState(()=>(LS.get("cp:"+scope,[])||[]).map(m=>m.st?{...m,st:m.st.map(x=>x==="run"||x==="ask"?"wait":x)}:m));
 const [t,setT]=useState(()=>LS.get("cpDraft:"+scope,""));useEffect(()=>{LS.set("cpDraft:"+scope,conversationTools.withoutCredentials(t))},[scope,t]);
 const [busy,setBusy]=useState(false);const [live,setLive]=useState("");const [liveActivities,setLiveActivities]=useState([]);
 const [auto,setAuto]=useState(()=>LS.get("cpAuto",false)===true);
 const [voice,setVoice]=useState(false);const [listen,setListen]=useState(false);const [interim,setInterim]=useState("");const [talking,setTalking]=useState(false);const [voicePreparing,setVoicePreparing]=useState(false);const voicePlay=useRef(0);const [asking,setAsking]=useState(null);
 const [policy,setPolicy]=useState(()=>LS.get("gm:executionPolicy","auto")||"auto");
 useEffect(()=>{const h=e=>{const v=e?.detail;if(["approved","auto","turbo"].includes(v))setPolicy(v)};addEventListener("gm:execution-policy",h);return()=>removeEventListener("gm:execution-policy",h)},[]);
 const changePolicy=v=>{setPolicy(v);LS.set("gm:executionPolicy",v);dispatchEvent(new CustomEvent("gm:execution-policy",{detail:v}))};
 useEffect(()=>{
  const active=Boolean(voice||listen||talking||voicePreparing);
  const st=listen?"listening":talking?"speaking":voicePreparing?"connecting":busy?"working":active?"idle":"closed";
  dispatchEvent(new CustomEvent("gm:chat-voice-state",{detail:{active,state:st}}));
  return()=>{if(active)dispatchEvent(new CustomEvent("gm:chat-voice-state",{detail:{active:false,state:"closed"}}))};
 },[voice,listen,talking,voicePreparing,busy]);
 const [quote,setQuote]=useState("");
 useEffect(()=>{
  if(selectionRequest?.scope!==scope||!visible)return;
  setQuote(selectionRequest.text);consumeSelection();taRef.current?.focus({preventScroll:true});
 },[selectionRequest,scope,visible]);
 const [cpAtt,setCpAtt]=useState([]);const [driveOpen,setDriveOpen]=useWorkspaceDrive(visible,scope,cpAtt.length>=4?"Önce eklerden birini kaldır.":"",toast);const cpFile=useRef(null),cpPhoto=useRef(null),cpCamera=useRef(null);const [cpDrag,setCpDrag]=useState(false);
 const [run0,setRun0]=useState(null);const [,setTick]=useState(0);const stepT=useRef({});
 const R=useRef({});Object.assign(R.current,{msgs,auto,voice,busy,run,ctx,visible,scopeOverride,dot:!!dot,show:dot?.show,talking:talking||voicePreparing});
 useEffect(()=>{if(!busy&&!msgs.some(m=>m.st&&m.st.includes("run")))return;const i=setInterval(()=>setTick(x=>x+1),500);return()=>clearInterval(i)},[busy,msgs]);
 const conversationRef=useRef({});conversationRef.current={provider:billing.provider,model:billing.model,composerDraft:t,ctx,send,live,liveActivities,run0};
 React.useLayoutEffect(()=>{
  if(!canonicalActive)return;
  return window.GitmappOpenAIWorkspace.installConversation({scope,
   getMessages:()=>R.current.msgs,getBusy:()=>R.current.busy,
   getProgress:()=>{
    const current=conversationRef.current;
    return {text:cpParse(current.live).body,steps:current.liveActivities.filter(showActivity),
     status:current.run0?.research?"Web kaynaklarını arıyorum":current.live?"Yanıtı yazıyorum":"Yanıtı bekliyorum",canStop:!!requestRef.current};
   },
   stop:()=>{if(!requestRef.current)return false;stopReply()},
   getContext:()=>({...conversationRef.current.ctx(),provider:["gitmapp","openai"].includes(conversationRef.current.provider)?conversationRef.current.provider:"gitmapp",model:conversationRef.current.model,composerDraft:conversationRef.current.composerDraft}),
   onTurn:next=>{R.current.msgs=next;setMsgs(next)},sendText:text=>conversationRef.current.send(text,false,[],""),
   focusComposer:()=>{dispatchEvent(new Event("gm:cp-open"));requestAnimationFrame(()=>taRef.current?.focus({preventScroll:true}));return true}
  });
 },[canonicalActive,scope,billing.provider]);
 useEffect(()=>{if(canonicalActive)dispatchEvent(new CustomEvent("gm:conversation-updated",{detail:{scope}}))},[canonicalActive,scope,msgs,busy,live,liveActivities,run0]);
 const archive=useMemo(()=>auth.user?[]:[...(LS.get("cpMsgs",[])||[]),...(LS.get("studio",null)?.msgs||[])].filter(m=>m.content),[auth.user?.id]);
 const [controller]=useState(()=>new AbortController());const requestRef=useRef(null);const followReply=useRef(true);const [hasNewReply,setHasNewReply]=useState(false);
 const active=()=>!controller.signal.aborted&&scope===(R.current.scopeOverride||(ctx().sayfa==="studio"?ctx().studyo.scope:null)||generalChatScope(auth.user?.id||"guest"));
 React.useLayoutEffect(()=>()=>{controller.abort();requestRef.current?.abort();R.current.voice=false;waitRef.current?.r(false)},[]);
 const chatScrollRef=useRef(null);const endRef=useRef(null);const recRef=useRef(null);const waitRef=useRef(null);const emptyRef=useRef(0);const taRef=useRef(null);
 useEffect(()=>{if(!visible){R.current.voice=false;setVoice(false);stopAll()}},[visible]);
 useEffect(()=>{
  const onStopAll=e=>{const src=e?.detail?.source;if(src==="copilot"||src==="copilot-mic")return;if(recRef.current){try{recRef.current.abort()}catch(err){}recRef.current=null}if(R.current.voice)pauseMic();else stopAll()};
  window.addEventListener("gm:voice-stop-all",onStopAll);
  return()=>window.removeEventListener("gm:voice-stop-all",onStopAll);
 },[]);
 useEffect(()=>{
  if(!dot)return;
  const pause=()=>{if(document.hidden)pauseMic()};
  const leave=()=>pauseMic();
  window.addEventListener("pagehide",leave);
  window.addEventListener("gm:dot-open",leave);
  document.addEventListener("visibilitychange",pause);
  return()=>{document.removeEventListener("visibilitychange",pause);window.removeEventListener("pagehide",leave);window.removeEventListener("gm:dot-open",leave)};
 },[!!dot]);
 const [dotWork,setDotWork]=useState(false);
 const dotLock=useRef(false);
 async function dotAction(action){
  if(dotLock.current||!active())return;
  if(action.t==="dotBuild")dot?.collapse();
  dotLock.current=true;setDotWork(true);
  try{
   const outcome=await R.current.run(action,active,billingRef.current);
   if(!active())return;
   if(outcome===false)toast("İşlem tamamlanamadı. Stüdyo durumunu kontrol et.");
   if(outcome?.status==="waiting_approval"||outcome?.status==="waiting_connection")toast(outcome.message);
   if(action.t==="yayinla"&&outcome!==false)endDot();
   if(action.t==="kontrol"&&outcome&&outcome!==false)toast("Kontrol tamamlandı.");
  }catch(error){if(active())toast(error.message||"İşlem tamamlanamadı.")}
  finally{dotLock.current=false;setDotWork(false)}
 }
 function endDot(){
  R.current.voice=false;setVoice(false);stopAll();waitRef.current?.r(false);closeDot?.();
 }
 useEffect(()=>{
  if(!skillDraft)return;
  setT(previous=>[previous,skillDraft].filter(Boolean).join("\n\n"));
  taRef.current?.focus();
  consumeSkillDraft();
 },[skillDraft]);


 const lastReply=msgs.at(-1),actionRunning=msgs.some(m=>m.st?.includes("run"));
 const actionStates=lastReply?.st||[];
 const replyFailed=lastReply?.err||lastReply?.tools?.some(tool=>tool?.ok===false)||actionStates.includes("failed");
 const actionsFinished=!actionStates.length||actionStates.includes("done")&&actionStates.every(state=>state==="done"||state==="skip");
 const isToolPending=tool=>conversationTools.pending(tool,accountTools.services,models.data,!!auth.user);
 const awaitingTool=msgs.findLast(message=>isToolPending(message.tool))?.tool;
 const sessionStatus=busy||actionRunning?"running":awaitingTool?"waiting":lastReply?.stopped?"idle":replyFailed?"error":
  lastReply?.role==="assistant"&&actionsFinished?"done":"idle";
 useEffect(()=>{LS.set("cp:"+scope,msgs)},[scope,msgs]);
 useEffect(()=>{cpSessNote(auth.user?.id||"guest",scope,msgs,sessionStatus,R.current.visible,awaitingTool)},[scope,msgs.length,sessionStatus,awaitingTool]);useEffect(()=>{LS.set("cpAuto",auto)},[auto]);
 React.useLayoutEffect(()=>{const el=taRef.current;if(!el||!visible)return;if(window.GitmappAutoSizeTextarea){window.GitmappAutoSizeTextarea(el,150,true);return}el.style.setProperty("height","auto","important");el.style.setProperty("height",Math.min(el.scrollHeight,150)+"px","important")},[t,visible]);
 useEffect(()=>{const list=endRef.current?.parentElement;if(!list)return;if(followReply.current){list.scrollTop=list.scrollHeight;setHasNewReply(false)}else if(live||liveActivities.length||msgs.length)setHasNewReply(true);list.dataset.scrolled=list.scrollTop>8?"true":"false"},[msgs,live,liveActivities,busy,asking,interim]);
 function replyScrolled(e){const list=e.currentTarget;const near=conversationShouldFollow(list);followReply.current=near;list.dataset.scrolled=list.scrollTop>8?"true":"false";setHasNewReply(!near&&list.scrollHeight-list.clientHeight>64)}
 function latestReply(){const list=endRef.current?.parentElement;followReply.current=true;setHasNewReply(false);if(list)list.scrollTo({top:list.scrollHeight,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})}
 useEffect(()=>()=>stopAll(),[]);
 useEffect(()=>{const k=e=>{if(!R.current.visible||e.defaultPrevented||e.isComposing||e.key!=="Escape"||document.querySelector("dialog:modal,.sheet-bg,.cmdk-bg,.drawer"))return;
  if(R.current.busy){e.preventDefault();stopReply()}else if(!R.current.voice)close()};addEventListener("keydown",k);return()=>removeEventListener("keydown",k)},[]);
 // A response owns its audio. Closing/muting invalidates callbacks before aborting the recognizer.
 const retryMic=useRef(null),lastAudio=useRef(null),lastHeard=useRef(null),turns=window.GitmappDotTurns;
 const [micError,setMicError]=useState("");
 const dotLiveRef=useRef(null);const [dotLiveStream,setDotLiveStream]=useState(null);
 function stopDotLive(){
  const s=dotLiveRef.current;dotLiveRef.current=null;
  setDotLiveStream(null);
  if(s){try{s.close()}catch(e){}}
 }
 function pauseMic(reason=""){
  R.current.voice=false;setVoice(false);stopAll();setMicError(reason);
  if(reason&&!R.current.dot)toast(reason);
 }
 function canListen(){
  return active()&&R.current.voice&&R.current.visible&&!document.hidden&&!R.current.busy&&!R.current.talking&&!recRef.current;
 }
 function relisten(){}
 async function say(text){
  if(!R.current.visible||document.hidden||window.__gmLiveVoiceActive||(R.current.dot&&!R.current.voice))return;
  stopListen();
  const id=++voicePlay.current;
  const speech=R.current.dot?turns.spoken(cpSpeakText(text)):text;
  setVoicePreparing(true);R.current.talking=true;
  const options={onStart:()=>{
   if(id!==voicePlay.current||!active())return;
   lastAudio.current={text:speech,at:Date.now()};setVoicePreparing(false);setTalking(true)
  }};
  // A failed OpenAI utterance stays in the text conversation.
  let error;
  try{error=await VOX.say(speech,options)}catch{error="Ses oynatılamadı. Yanıtı ekrandan okuyabilirsin."}
  if(id!==voicePlay.current||!active())return;
  if(lastAudio.current)lastAudio.current.at=Date.now();
  setVoicePreparing(false);setTalking(false);R.current.talking=false;
  if(error){setMicError(error);if(!R.current.dot)toast(error);}
 }
 function stopSpeak(){
  if(lastAudio.current&&R.current.talking)lastAudio.current.at=Date.now();
  voicePlay.current++;VOX.stop();setVoicePreparing(false);setTalking(false);R.current.talking=false
 }
 function startListen(){
  stopAll();R.current.voice=false;setVoice(false);
  window.GitmappDotAudio?.unlock?.();
  dispatchEvent(new CustomEvent("gm:dot-open",{detail:{inlineCall:true,autoVoice:true}}));
 }
 function stopListen(){
  clearTimeout(retryMic.current);
  const r=recRef.current;recRef.current=null;
  if(r){try{r.abort?r.abort():r.stop()}catch{}try{window.dispatchEvent(new CustomEvent("gm:dot-voice-busy",{detail:{busy:false,source:"copilot-mic"}}))}catch{}}
  setListen(false);setInterim("")
 }
 function stopAll(){stopDotLive();stopListen();stopSpeak();ghostHide()}
 function stopReply(){pauseMic();requestRef.current?.abort()}
 function onSpoken(txt){
  if(txt)setT(prev=>(prev.trimEnd()?prev.trimEnd()+" ":"")+txt);
 }
 function toggleVoice(){
  try{VOX.unlock?.()}catch(e){}
  try{window.GitmappDotAudio?.unlock?.()}catch(e){}
  try{window.dispatchEvent(new CustomEvent("gm:wake-pause-now"))}catch(e){}
  if(R.current.voice||recRef.current){pauseMic();return}
  try{window.dispatchEvent(new CustomEvent("gm:voice-stop-all",{detail:{source:"copilot-mic"}}))}catch(e){}
  setMicError("");stopSpeak();setVoice(true);R.current.voice=true;emptyRef.current=0;lastHeard.current=null;
  startListen();
 }
 function takeTurn(){stopSpeak();if(R.current.voice)startListen()}
 // --- eylemler ---
 const STUDIO_HANDOFF_TYPES=new Set(["tur","mod","tema","ayar","prompt","yap"]);
 function buildStudioHandoff(acts,limit=acts.length-1,{forceRun=false,fromIndex=0}={}){
  const indices=[];let kind=null,mode=null,theme=null,custom=null,prompt="",run=false,append=false;
  for(let i=Math.max(0,fromIndex);i<=limit&&i<acts.length;i++){
   const a=acts[i];if(!a||!STUDIO_HANDOFF_TYPES.has(a.t))continue;
   indices.push(i);
   if(a.t==="tur"&&a.deger)kind=a.deger;
   else if(a.t==="mod"&&a.deger)mode=a.deger;
   else if(a.t==="tema"&&a.id)theme=a.id;
   else if(a.t==="ayar"&&a.tema)custom=a.tema;
   else if(a.t==="prompt"&&a.metin){prompt=a.append&&prompt?prompt+"\n\n"+a.metin:String(a.metin).trim();append=!!a.append}
   else if(a.t==="yap"){run=true;if(a.metin)prompt=String(a.metin).trim()}
  }
  if(!indices.length)return null;
  if(forceRun&&prompt)run=true;
  const stayInChat=!run&&acts.slice(limit+1).some(x=>x&&STUDIO_HANDOFF_TYPES.has(x.t));
  return {indices,action:{t:"studioHandoff",kind,mode,theme,custom,prompt,append,run,stayInChat}};
 }
 const setAct=(mi,ai,s)=>setMsgs(ms=>ms.map((m,i)=>i===mi&&m.st?{...m,st:m.st.map((x,j)=>j===ai?s:x)}:m));
 async function execBatch(mi,indices,action){
  if(!active()||R.current.actionBusy||!indices.length)return false;
  if(R.current.msgs[mi]?.st?.some(state=>["queued","waiting_connection","waiting_approval"].includes(state)))return false;
  const primary=indices[indices.length-1];
  const k=mi+"-"+primary;R.current.actionBusy=true;stepT.current[k]=Date.now();
  setMsgs(ms=>ms.map((m,i)=>i===mi&&m.st?{...m,st:m.st.map((x,j)=>indices.includes(j)?"run":x),errors:{...m.errors}}:m));
  const handoffActive=()=>!controller.signal.aborted;
  try{
   const result=await R.current.run(action,handoffActive,billingRef.current);
   if(!handoffActive())return false;
   if(result===false||result?.ok===false)throw new Error(result?.error||"Adım uygulanmadı. Ayarları kontrol edip yeniden deneyebilirsin.");
   const took=Math.max(1,Math.round((Date.now()-stepT.current[k])/1000));
   for(const idx of indices)stepT.current[mi+"-"+idx]=idx===primary?took:0;
   if(["queued","waiting_connection","waiting_approval"].includes(result?.status)){
    setMsgs(ms=>ms.map((m,i)=>i===mi&&m.st?{...m,st:m.st.map((x,j)=>indices.includes(j)?result.status:x),notes:{...m.notes,[primary]:String(result.message||"Sonucu Stüdyo konuşmasında takip edebilirsin.").slice(0,500)},errors:{...m.errors,[primary]:null}}:m));return false;
   }
   setMsgs(ms=>ms.map((m,i)=>i===mi&&m.st?{...m,st:m.st.map((x,j)=>indices.includes(j)?"done":x),errors:{...m.errors,[primary]:null},secs:(m.secs||0)+took}:m));
   await wait(180);return true;
  }catch(error){
   if(!handoffActive())return false;
   const message=String(error.message||"Adım uygulanamadı. Yeniden deneyebilirsin.").slice(0,500);
   stepT.current[k]=Math.max(1,Math.round((Date.now()-stepT.current[k])/1000));
   setMsgs(ms=>ms.map((m,i)=>i===mi&&m.st?{...m,st:m.st.map((x,j)=>indices.includes(j)?"failed":x),errors:{...m.errors,[primary]:message}}:m));
   toast(message);return false;
  }finally{R.current.actionBusy=false}
 }
 async function exec(mi,ai,{forceRun=false}={}){
  if(!active()||R.current.actionBusy)return false;
  if(R.current.msgs[mi]?.st?.some(state=>["queued","waiting_connection","waiting_approval"].includes(state)))return false;
  const msg=R.current.msgs[mi];const a=msg?.acts?.[ai];if(!a)return false;
  if(STUDIO_HANDOFF_TYPES.has(a.t)){
   const handoff=buildStudioHandoff(msg.acts,ai,{forceRun});
   if(handoff){
    const targetIndices=handoff.indices.filter(idx=>idx===ai||msg.st?.[idx]!=="done"&&msg.st?.[idx]!=="skip");
    return execBatch(mi,targetIndices.length?targetIndices:[ai],handoff.action);
   }
  }
  const k=mi+"-"+ai;R.current.actionBusy=true;stepT.current[k]=Date.now();setAct(mi,ai,"run");
  const handoffActive=()=>!controller.signal.aborted;
  try{
   const dotLaunch=R.current.dot;
   if(dotLaunch&&!auth.user&&a.t==="yayinla"){dot.openAccount();return false}
   const result=await R.current.run(a,handoffActive,billingRef.current);
   if(!handoffActive())return false;
   if(dotLaunch&&result!==false&&["yayinla","hesap","github"].includes(a.t))endDot();
   else if(dotLaunch&&result!==false&&["git","panel"].includes(a.t))dot.collapse();
   if(result===false||result?.ok===false)throw new Error(result?.error||"Adım uygulanmadı. Ayarları kontrol edip yeniden deneyebilirsin.");
   stepT.current[k]=Math.max(1,Math.round((Date.now()-stepT.current[k])/1000));
   if(["queued","waiting_connection","waiting_approval"].includes(result?.status)){
    setMsgs(ms=>ms.map((m,i)=>i===mi&&m.st?{...m,st:m.st.map((x,j)=>j===ai?result.status:x),notes:{...m.notes,[ai]:String(result.message||"Sonucu Stüdyo konuşmasında takip edebilirsin.").slice(0,500)},errors:{...m.errors,[ai]:null}}:m));return false;
   }
   setMsgs(ms=>ms.map((m,i)=>i===mi&&m.st?{...m,st:m.st.map((x,j)=>j===ai?"done":x),errors:{...m.errors,[ai]:null},secs:(m.secs||0)+stepT.current[k]}:m));
   await wait(220);return true;
  }catch(error){
   if(!handoffActive())return false;
   const message=String(error.message||"Adım uygulanamadı. Yeniden deneyebilirsin.").slice(0,500);
   stepT.current[k]=Math.max(1,Math.round((Date.now()-stepT.current[k])/1000));
   setMsgs(ms=>ms.map((m,i)=>i===mi&&m.st?{...m,st:m.st.map((x,j)=>j===ai?"failed":x),errors:{...m.errors,[ai]:message}}:m));
   toast(message);return false;
  }finally{R.current.actionBusy=false}
 }
 async function runActs(mi,all,{forceRun=false}={}){const m=R.current.msgs[mi];if(!m||!m.acts||m.st?.some(state=>["queued","waiting_connection","waiting_approval"].includes(state)))return;
  const handoffActive=()=>!controller.signal.aborted;
  let bundled=false;
  for(let ai=0;ai<m.acts.length;ai++){if(!handoffActive())return;const cur=R.current.msgs[mi]?.st?.[ai];if(cur==="done"||cur==="skip")continue;const a=m.acts[ai];
   if(!bundled&&STUDIO_HANDOFF_TYPES.has(a.t)&&(all||forceRun)){
    bundled=true;
    let end=ai;while(end+1<m.acts.length&&STUDIO_HANDOFF_TYPES.has(m.acts[end+1]?.t))end++;
    const handoff=buildStudioHandoff(m.acts,end,{forceRun,fromIndex:ai});
    if(handoff){
     const pending=handoff.indices.filter(idx=>{const st0=R.current.msgs[mi]?.st?.[idx];return st0!=="done"&&st0!=="skip"});
     if(pending.length){if(!await execBatch(mi,pending,handoff.action)){relisten();return}}
     ai=end;continue;
    }
   }
   if(CP_CONFIRM[a.t]&&!all&&R.current.visible){setAct(mi,ai,"ask");setAsking(mi+"-"+ai);await wait(140);const b=document.querySelector('.cp-ok[data-k="'+mi+"-"+ai+'"]');if(b)ghostPoint(b);
    const ok=await new Promise(r=>{waitRef.current={mi,ai,r};if(R.current.voice&&!R.current.talking&&!recRef.current)startListen()});waitRef.current=null;setAsking(null);ghostHide();
    if(!ok){setAct(mi,ai,"skip");continue}}
   if(!await exec(mi,ai)){relisten();return}}
  relisten()}
 function okAct(mi,ai,opts){const w=waitRef.current;if(w&&w.mi===mi&&w.ai===ai){w.r(true);return}if(w){toast("Önce bekleyen adımı onayla ya da atla");return}exec(mi,ai,opts)}
 function skipAct(mi,ai){const w=waitRef.current;if(w&&w.mi===mi&&w.ai===ai){w.r(false);return}setAct(mi,ai,"skip")}
 // --- gönder ---
 async function addCpFiles(list){const ph=[...(list||[])].slice(0,4-cpAtt.length).map(f=>({id:"ld"+Math.random().toString(36).slice(2),loading:true,name:f.name,kind:/^image\//.test(f.type)?"img":"file"}));setCpAtt(x=>[...x,...ph]);const out=[];for(const f of [...(list||[])].slice(0,4-cpAtt.length)){try{if(/^image\//.test(f.type)){const a=await prepImage(f);out.push({id:a.id,kind:"img",name:f.name,thumb:a.thumb,data:a.small})}else if(/^text\/|json|csv|javascript|xml|html|markdown/.test(f.type)||/\.(txt|md|csv|json|html?|css|js|ts|xml)$/i.test(f.name)){if(f.size>200000)throw new Error(f.name+": dosya çok büyük (en fazla 200 KB)");out.push({id:Math.random().toString(36).slice(2),kind:"file",name:f.name,text:(await f.text()).slice(0,20000)})}else throw new Error(f.name+": desteklenmeyen dosya (görsel ya da metin dosyası ekle)")}catch(e){toast(e.message)}}await wait(160);setCpAtt(x=>[...x.filter(y=>!ph.some(p=>p.id===y.id)),...out].slice(0,4));if(cpAtt.length+out.length>=4&&list.length>out.length)toast("En fazla 4 ek");const imgUrls=out.filter(a=>a.kind==="img").map(a=>a.data).filter(Boolean);if(imgUrls.length&&window.GitmappMultiRepo?.store){window.GitmappMultiRepo.store.analyzeAndRoute({text:t,images:imgUrls,channel:"text",api:mrApi,user:auth?.user,autoSwitch:true}).catch(()=>{})}return out.length>0}
 useEffect(()=>{
  const attach=event=>{
   const detail=event.detail;if(!visible||detail.scope!==scope)return;
   detail.task=(async()=>{
    if(cpAtt.length>=4)throw new Error("Sohbete en fazla dört dosya ekleyebilirsin.");
    if(!active()||!R.current.visible)return false;
    const [,type,encoded]=/^data:(image\/(?:png|jpeg|webp));base64,([\s\S]+)$/.exec(detail.media.url)||[];
    if(!type)throw new Error("Canva görseli okunamadı.");
    const bytes=Uint8Array.from(atob(encoded),character=>character.charCodeAt(0));
    const extension=type==="image/jpeg"?"jpg":type.split("/")[1];
    const file=new File([bytes],detail.media.name+"."+extension,{type});
    return addCpFiles([file]);
   })();
  };
  addEventListener("gm:chat-canva-attachment",attach);
  return()=>removeEventListener("gm:chat-canva-attachment",attach);
 },[visible,scope,cpAtt]);
 const [cpQueue,setCpQueue]=useState(()=>normalizeQueueList(LS.get("cpQueue:"+scope,[])||[],10));
 const [cpQueuePaused,setCpQueuePaused]=useState(false);
 useEffect(()=>{LS.set("cpQueue:"+scope,serializeQueueForStorage(cpQueue))},[scope,cpQueue]);
 const sendQueuedCpNow=item=>{
  if(!item)return;
  setCpQueuePaused(false);
  setCpQueue(x=>removeQueueItem(x,item.id));
  if(R.current.busy){stopReply();setTimeout(()=>send(item.text,false,item.attachments||[],item.quote||""),140)}
  else send(item.text,false,item.attachments||[],item.quote||"");
 };
 useEffect(()=>{
  if(!API_ON||busy||cpQueuePaused||!cpQueue.length||!visible)return;
  const timer=setTimeout(()=>{
   if(!active()||R.current.busy)return;
   const [next,...rest]=cpQueue;
   setCpQueue(rest);
   send(next.text,false,next.attachments||[],next.quote||"");
  },480);
  return()=>clearTimeout(timer);
 },[scope,busy,cpQueuePaused,cpQueue,visible]);
 useEffect(()=>{const take=()=>{const p=window.__cpPending;if(!p)return;window.__cpPending=null;setTimeout(()=>send(p.text,false,p.att||[]),120)};take();addEventListener("gm:cp-pending",take);return()=>removeEventListener("gm:cp-pending",take)},[]);
 async function send(text,fromVoice,extAtt,extQuote){try{VOX.unlock?.()}catch(e){}const selected=extQuote!==undefined?extQuote:(text==null||fromVoice)?quote:"";const att=extAtt||cpAtt;text=String(text!=null?text:t).trim();if(selected&&!text)text=SELECTION_SHORTCUTS[0][1];if(!text&&att.length)text=att.some(a=>a.kind==="img")?"Eklediğim görsele bak.":"Eklediğim dosyaya bak.";if(!active()||!text)return;
  const _wb=window.GitmappAntigravityWorkbench;if(_wb?.detectAutoSkillsForPrompt&&_wb?.noteAutoSkillUsage){const _matched=_wb.detectAutoSkillsForPrompt(text,3).filter(s=>s.reason==="istem").map(s=>s.id);if(_matched.length)_wb.noteAutoSkillUsage(_matched);}
  if(R.current.busy){
   if(conversationTools.hasCredentials(text)){setT("");toast("API anahtarını bağlantı kartındaki gizli alana gir.");return}
   setCpQueue(x=>enqueueItem(x,{text,mode:"chat",quote:selected,attachments:att},10));
   setT("");if(selected)setQuote("");if(!extAtt)setCpAtt([]);
   toast("Sıraya eklendi · yanıt bitince otomatik gönderilecek");
   return;
  }
  if(!selected&&!att.length&&!waitRef.current&&conversationTools.openInlineRequest(text)){setT("");return}
  const dotTurn=R.current.dot;
  if(dotTurn||R.current.voice)stopListen();
  const command=dotTurn&&!waitRef.current&&!selected&&!att.length&&!conversationTools.hasCredentials(text)?turns.command(text):null;
  if(command?.message){
   stopSpeak();
   if(!fromVoice)setT("");
   const project=ctx().studyo;
   const result=[...R.current.msgs,{role:"user",content:text,voice:!!fromVoice,pj:project.acik?project.projeId||"taslak":"genel"},{role:"assistant",content:command.message,navigation:true}];
   R.current.msgs=result;setMsgs(result);
   R.current.show(command);
   if(dotLiveRef.current?.sendText)dotLiveRef.current.sendText("Kullanıcı ekran geçişi istedi; geçiş yapıldı: "+command.message);
   else if(R.current.voice)await say(command.message);
   relisten();return
  }
  if(dotTurn&&!selected&&!att.length&&dotLiveRef.current?.sendText){
   stopSpeak();
   if(!fromVoice)setT("");
   const project=ctx().studyo;
   const nextLive=[...R.current.msgs,{role:"user",content:text,voice:!!fromVoice,pj:project.acik?project.projeId||"taslak":"genel"}];
   R.current.msgs=nextLive;setMsgs(nextLive);
   if(dotLiveRef.current.sendText(text))return;
  }
  const query=command?.query??researchQuery(text);
  if(query!==null&&query.length<2){setT("/araştır ");taRef.current?.focus();relisten();return}
  if(query===null){
   const local=!selected&&!att.length&&conversationTools.localTurn(text);
   if(local){
    if(waitRef.current)waitRef.current.r(false);
    stopSpeak();setT("");followReply.current=true;setHasNewReply(false);
    const project=ctx().studyo;
    const next=[...R.current.msgs,{role:"user",content:local.userText,pj:project.acik?project.projeId||"taslak":"genel",pjAd:project.acik?project.baslik||"Yeni proje":""},local.reply];
    R.current.msgs=next;setMsgs(next);conversationToolEvent("shown",local.reply.tool.id);relisten();return;
   }
   if(conversationTools.hasCredentials(text)){setT("");toast("API anahtarını bağlantı kartındaki gizli alana gir.");return}
  }
  const chosen=billingRef.current;
  if(query===null&&chosen&&chosen.provider!=="gitmapp"&&!chosen.model){
   if(chosen.provider==="pending"){models.reload();toast("Hesap bilgisi yükleniyor. Tekrar dene.")}else setModelPicker(true);
   setT(text);if(dotTurn)pauseMic("Bağlantıyı kontrol edip tekrar dene.");return false
  }
  if(!API_ON||navigator.onLine===false){
   setT(text);if(extAtt)setCpAtt(extAtt);if(dotTurn)pauseMic("Bağlantı kesildi. İsteğini tekrar gönderebilirsin.");
   dispatchEvent(new Event("gm:api-retry"));toast("Bağlantı bekleniyor. Taslağın hazır, bağlantı gelince gönderebilirsin.");return false
  }
  if(query===null&&!ctx().studyo.acik)localChoice({...chosen,explicit:true});
  if(selected)setQuote("");if(!extAtt)setCpAtt([]);
  if(waitRef.current){waitRef.current.r(false)}stopSpeak();setT("");followReply.current=true;setHasNewReply(false);setLiveActivities([]);
  const gs0=window.__gmStudio||{};const pj=gs0.acik?gs0.projeId||"taslak":"genel";const pjAd=gs0.acik?(gs0.baslik||gs0.icerik?.baslik||"Yeni proje"):"";
  LS.set("cpLast",[...(LS.get("cpLast",[])||[]),text.slice(0,300)].slice(-12));
  const next=[...R.current.msgs,{role:"user",content:text,...(selected?{quote:selected}:{}),voice:!!fromVoice,pj,pjAd,imgs:att.filter(a=>a.kind==="img").map(a=>a.thumb),files:att.filter(a=>a.kind==="file").map(a=>a.name)}];setMsgs(next);R.current.msgs=next;setBusy(true);R.current.busy=true;setLive("");let acc="",activities=[],replyModel="";const request=new AbortController();requestRef.current=request;const t0=Date.now();let first=0;const ttl=clTopic(text);setRun0({t0,ttl,think:null,research:query!==null});const thk=()=>Math.max(1,Math.round(((first||Date.now())-t0)/1000));
  let webResultKey="";
  const presentWebResearch=value=>{if(!active()||request.signal.aborted)return;const research=window.GitmappStudioWeb?.normalizeResearch(value);if(!research)return;const key=window.GitmappStudioWeb.resultKey(research);if(webResultKey===key)return;webResultKey=key;dispatchEvent(new CustomEvent("gm:magic-panel",{detail:{tab:"web",url:research.url||research.query,research}}))};
  try{
   if(query!==null){
    const research=await queryWeb(query,request.signal);
    if(!active()||request.signal.aborted)throw new DOMException("Arama durduruldu","AbortError");
    presentWebResearch(research);
    const summary=window.GitmappWorkJournal.researchSummary(research);
    const all=[...R.current.msgs,{role:"assistant",content:dotTurn?summary:"",research,run:t0,secs:Math.floor((Date.now()-t0)/1000)}];
    setMsgs(all);R.current.msgs=all;setRun0(null);setBusy(false);R.current.busy=false;
    if(dotTurn&&R.current.dot&&R.current.voice)await say(summary);
    relisten();return;
   }
   const webIntent = query === null ? window.GitmappStudioWeb?.detectIntent?.(text) : null;
   if (webIntent?.autoOpenPanel) {
    try {
     dispatchEvent(new CustomEvent("gm:magic-panel", {
      detail: {
       tab: "web",
       url: webIntent.url || "",
       query: webIntent.query || "",
       autoCaptureHint: webIntent.captureNeeds || null,
       autoOpen: true
      }
     }));
    } catch {}
   }
   const imgsForRoute=att.filter(a=>a.kind==="img").map(a=>a.data).filter(Boolean);
   const liveMr=window.GitmappMultiRepo?.store?.getState?.()||mrState;
   let detectedRouting=null;
   if(query===null&&window.GitmappMultiRepo?.store&&liveMr?.autoDetect!==false&&((liveMr?.repos?.length||0)>=2||imgsForRoute.length>0)){
    try{
     detectedRouting=await Promise.race([
      window.GitmappMultiRepo.store.analyzeAndRoute({text,images:imgsForRoute,channel:(fromVoice||R.current.voice)?"voice":"text",api:mrApi,user:auth?.user,autoSwitch:true}),
      new Promise(r=>setTimeout(()=>r(null),1500))
     ]);
    }catch{}
   }
   const mrLatest=window.GitmappMultiRepo?.store?.getState?.()||liveMr;
   const routedActive=detectedRouting?.detectedRepo||mrLatest?.activeRepo||"";
   const activeProjectId=sessList(auth.user?.id||"guest").find(x=>x.key==="chat:"+scope)?.projectId||R.current.ctx()?.studyo?.projectId||undefined;
   const j=await apiStream("/api/ai/copilot",{...(selected?{mode:"sohbet",caps:false}:{}),projectId:activeProjectId,messages:(()=>{let k=next.length-1;for(let i=next.length-2;i>=0;i--){if(next[i].role!=="user")continue;if(next[i].pj===pj)k=i;else break}return next.slice(k)})().filter(m=>!m.err||m.partial).slice(-16).map(m=>({role:m.role,content:m.err&&m.partial?m.partial+"\n(Önceki yanıt bu noktada kesildi.)":m.stopped?m.content+"\n(Yanıt kullanıcı tarafından durduruldu.)":m.role==="assistant"?(m.raw||m.content):quotedMessage(m)})),context:dotTurn&&gs0.scope===scope?{projeNotu:conversationTools.withoutCredentials(gs0.projectNote?.()||""),...R.current.ctx()}:R.current.ctx(),workspaceRepos:mrLatest?.repos||[],activeRepo:routedActive,repoRouting:detectedRouting||mrLatest?.routing||null,...(gs0.acik&&gs0.scope===scope?{settings:{skills:gs0.conversationSkillIds,reasoningEffort:gs0.ayarlar?.reasoningEffort}}:{}),...(chosen?{provider:chosen.provider,model:chosen.model,modelLocked:!chosen.autoModel&&!!chosen.model}:{}),voice:!!R.current.voice,images:att.filter(a=>a.kind==="img").map(a=>a.data),files:att.filter(a=>a.kind==="file").map(a=>({name:a.name,text:a.text}))},d=>{if(!active()||request.signal.aborted)return;if(!first){first=Date.now();setRun0(r=>r&&{...r,think:thk()})}acc+=d;setLive(acc)},request.signal,(phase,event)=>{if(!active()||request.signal.aborted)return;
    if(phase==="web-research"){presentWebResearch(event);return}
    if(phase==="execution"){
     const confirmed=event?.reportedModel||event?.actual?.model;
     if(typeof confirmed==="string"&&confirmed&&confirmed!==replyModel){replyModel=confirmed;setRun0(r=>r&&{...r,model:confirmed})}
    }else if(phase==="activity"){activities=upsertActivity(activities,event);setLiveActivities(activities)}
    else if(phase==="processing")setRun0(r=>r&&{...r,processing:true});
   });
   if(!active())return;if(request.signal.aborted)throw new DOMException("Yanıt durduruldu","AbortError");const raw=(j&&j.reply)||acc;const p=cpParse(raw);if(selected)p.acts=[];const msgRepoCtx=j?.repoContext||(detectedRouting?.detectedRepo?{activeRepo:detectedRouting.detectedRepo,branch:detectedRouting.branch||"main",engine:detectedRouting.engine||"Antigravity",reason:detectedRouting.reason||""}:null);const msg={role:"assistant",content:p.body||(p.acts.length?"Önerilen adımlar hazır.":"Yanıt boş geldi. Yeniden deneyebilirsin."),err:!p.body&&!p.acts.length,raw,activities:Array.isArray(j?.activities)?j.activities.reduce(upsertActivity,activities):activities,verification:activityVerification(j?.verification),run:t0,acts:p.acts.length?p.acts:undefined,st:p.acts.length?p.acts.map(()=>"wait"):undefined,think:first?thk():null,model:j?.execution?.reportedModel||j?.execution?.actual?.model||replyModel||j?.model,tools:j?.capTools||[],repoContext:msgRepoCtx||undefined,ttl};
   if(j?.webResearch){msg.research=j.webResearch;presentWebResearch(j.webResearch)}
   if(!selected&&!dotTurn)window.GitmappOtiFlow?.onReply?.({text:raw,scope});
   msg.secs=Math.floor((Date.now()-t0)/1000);
   const all=[...R.current.msgs,msg];const mi=all.length-1;setMsgs(all);R.current.msgs=all;setLive("");setLiveActivities([]);setRun0(null);setBusy(false);R.current.busy=false;
   const sp=R.current.visible&&(dotTurn?R.current.dot&&R.current.voice:!R.current.dot&&(R.current.voice||!!fromVoice))?say(msg.content):Promise.resolve();
   if(p.acts.length&&R.current.auto&&!dotTurn&&!R.current.dot){await sp;await runActs(mi,false)}else{await sp;relisten()}
  }catch(e){if(!active())return;setLive("");setLiveActivities([]);setRun0(null);setBusy(false);R.current.busy=false;const stopped=e.name==="AbortError"||e.status===499;setMsgs(ms=>[...ms,{role:"assistant",content:stopped?(cpParse(acc).body||"Yanıt durduruldu."):(e.message||"Bağlantı sorunu, tekrar dene."),partial:stopped?undefined:cpParse(acc).body||undefined,activities,run:t0,secs:Math.floor((Date.now()-t0)/1000),model:e.execution?.reportedModel||e.execution?.actual?.model||replyModel,provider:chosen?.provider,stopped,err:!stopped,at:Date.now()}]);if(e.status===429&&!auth.user)openAuth("Asistanla sınırsız konuşmak için ücretsiz hesap oluştur.");if(R.current.voice){setVoice(false);R.current.voice=false}}
  finally{if(requestRef.current===request)requestRef.current=null}
 }
 const key=e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent?.isComposing&&e.keyCode!==229){e.preventDefault();send()}};
 const lastA=msgs.findLast(m=>m.role==="assistant"&&!m.err&&!m.stopped);
 const canDevelop=!!lastA&&!lastA.acts&&!busy&&!window.__gmStudio?.calisiyor;
 const activeTool=currentActivity(liveActivities.filter(event=>event.kind==="tool"));
 const currentStep=activeTool||(!live&&liveActivities.findLast(event=>event.status==="running"));
 const livePhase=run0?.research?"Web kaynakları aranıyor":run0?.processing?"Yanıt tamamlanıyor":currentStep?.text||(live?"Yanıt yazılıyor":"Yanıt bekleniyor");
 const lastActIdx=msgs.reduce((k,x,i)=>x.acts?i:k,-1);
 const actCard=(m,mi)=>{if(mi<lastActIdx&&m.st.some(x=>x==="wait"))return html`<div class="cp-acts old"><div class="cl-row cp-ah"><span>Önceki öneri · yerine yenisi geldi</span></div></div>`;
  const sBusy=!!window.__gmStudio?.calisiyor;const st=m.st,n=m.acts.length,ri=st.indexOf("run"),ai0=st.indexOf("ask"),nd=st.filter(x=>x==="done").length,pend=st.some(x=>x==="wait"||x==="failed"),pendingLabels={queued:"Sıraya eklendi",waiting_connection:"Bağlantı bekliyor",waiting_approval:"Onay bekliyor"},held=st.findIndex(state=>pendingLabels[state]);
  const canDirectStart=pend&&!asking&&ri<0&&held<0&&!sBusy&&!m.acts.some(a=>a.t==="yap")&&m.acts.some(a=>a.t==="prompt"&&String(a.metin||"").trim());
  const el=ri>=0&&stepT.current[mi+"-"+ri]>1e9?Math.floor((Date.now()-stepT.current[mi+"-"+ri])/1000):0;
  const head=ri>=0?html`<i class="work-pulse" aria-hidden="true"></i><${ActivityIcon} name=${cpLabel(m.acts[ri])[0]}/><span class="cl-cur shimmer">${cpLabel(m.acts[ri])[1]}</span><span class="cl-time">${clTime(el)}</span>`
   :ai0>=0?html`<${ActivityIcon} name="check"/><span class="cl-cur shimmer">Onayın bekleniyor</span><span class="cl-time">${ai0+1}/${n}</span>`
   :held>=0?html`<${Icon} n="clock" s=${14}/><span>${pendingLabels[st[held]]} · sonucu Stüdyo'da takip et</span>`
   :st.includes("failed")?html`<span>Bir adım tamamlanamadı${nd?" · "+nd+" adım uygulandı":""}</span>`
   :!pend?html`<span>${nd?nd+" adım uyguladı"+(st.includes("skip")?", "+st.filter(x=>x==="skip").length+" adım atlandı":"")+(m.secs?" · "+clTime(m.secs):""):"Adımlar atlandı"}</span>`
   :html`<span>${auto?"Oto pilot":"Önerilen"} · ${n} adım${nd?" · "+nd+" tamam":""}</span>`;
  return html`<div class="cp-acts"><div class="cl-row cp-ah">${head}<span style=${{flex:1}}></span>${pend&&!asking&&ri<0&&held<0&&(sBusy?html`<span class="cp-busy">Stüdyo'da iş sürüyor · “Geliştir” adımı sıraya eklenir</span>`:html`<button class="cp-all" onClick=${()=>runActs(mi,!R.current.dot)}>Hepsini uygula</button>${canDirectStart&&html`<button type="button" class="cp-all is-start" onClick=${()=>runActs(mi,true,{forceRun:true})}>Geliştir’de başlat</button>`}`)}</div>
  <div class="cl-card">${m.acts.map((a,ai)=>{const [ic,l,d]=cpLabel(a);const s=st[ai];const k=mi+"-"+ai;return html`<div key=${ai} class=${"cp-a "+s}><span class="cp-ai">${s==="done"?html`<${Icon} n="check" s=${14} w=${2.2}/>`:s==="run"?html`<${ActivityIcon} name=${ic} size=${14}/>`:s==="failed"?html`<${Icon} n="alert" s=${14}/>`:pendingLabels[s]?html`<${Icon} n="clock" s=${14}/>`:s==="skip"?html`<${Icon} n="x" s=${13}/>`:html`<${Icon} n=${ic} s=${14}/>`}</span><div class="cp-at"><b class=${s==="run"?"shimmer":""}>${l}</b>${d&&html`<small class=${a.t==="prompt"?"cp-pr":""}>${d}</small>`}${s==="failed"&&m.errors?.[ai]&&html`<small class="cp-action-error" role="status">${m.errors[ai]}</small>`}${pendingLabels[s]&&m.notes?.[ai]&&html`<small role="status">${m.notes[ai]}</small>`}</div>
   ${s==="wait"||s==="ask"||s==="failed"?html`<span class="cp-ab">${(s==="ask"||s==="failed")&&html`<button class="cp-skip" onClick=${()=>skipAct(mi,ai)}>Atla</button>`}<button class=${"cp-ok"+(s==="ask"?" pulse":"")} data-k=${k} disabled=${held>=0||ri>=0||sBusy&&["kontrol","kaydet","yayinla","sablon","yeni"].includes(a.t)} onClick=${()=>okAct(mi,ai)}>${s==="ask"?"Onayla":s==="failed"?"Yeniden dene":"Uygula"}</button></span>`:pendingLabels[s]?html`<span class="cp-st">${pendingLabels[s]}</span>`:s==="skip"?html`<span class="cp-st">atlandı</span>`:s==="done"&&typeof stepT.current[k]==="number"&&stepT.current[k]<1e9?html`<span class="cp-st">${clTime(stepT.current[k])}</span>`:""}</div>`})}</div></div>`};
 const openChatDrive=()=>cpAtt.length>=4?toast("Önce eklerden birini kaldır."):setDriveOpen(true);
 const driveDialog=driveOpen&&visible&&html`<${DriveImport} config=${health?.drivePicker} close=${()=>setDriveOpen(false)} onFile=${file=>{
  if(file.content.length>20000)throw new Error("Sohbet için 20.000 karakter veya daha kısa bir dosya seç.");
  return addCpFiles([new File([file.content],file.name,{type:file.type})]);
 }}/>`;
 const renderTool=m=>html`<${ConversationTool} tool=${m.tool} auth=${auth} models=${models} health=${health} accountTools=${accountTools}
  openAuth=${openAuth} chatScope=${scope} assistant=${assistantOpen} dot=${!!dot} onDrive=${openChatDrive}/>`;
 let dotView=null;
 if(dot){
  const recent=msgs.at(-1);
  const latestUser=msgs.findLast(m=>m.role==="user");
  const latestProposal=msgs.findLastIndex(m=>m.role==="assistant");
  const directPrompt=t.trim()||latestUser?.content||"";
  const phase=listen?"listening":talking?"speaking":busy||voicePreparing?"working":"idle";
  const transcript=msgs.length>0&&html`<div class="gm-dot-transcript">
   <${ConversationTimeline} messages=${msgs} scrollRef=${chatScrollRef} running=${busy} isPending=${isToolPending}/>
   ${msgs.map((m,i)=>m.role==="user"?html`<p class="gm-dot-request" key=${i} tabindex="-1" data-conversation-turn=${i}>${m.content}</p>`
    :html`<div class="gm-dot-answer" key=${i}>${m.tool?renderTool(m):html`<${CopilotReply} text=${m.content}/>`}${m.research&&html`<${ResearchSources} result=${m.research} saved=${flowSources} onSave=${saveSource}/>`}</div>`)}
  </div>`;
  const dotCanHear=!!(auth.user&&navigator.mediaDevices?.getUserMedia&&typeof RTCPeerConnection==="function");
  dotView=html`<${DotCall} mini=${dot.mini} expand=${dot.expand} collapse=${dot.collapse} cut=${takeTurn} error=${micError} Dialog=${UiDialog} mobile=${dot.mobile} initialPanel=${dot.panel} returnStatus=${dot.returnStatus}
   close=${endDot} voice=${voice} audioStream=${dotLiveStream} phase=${phase} toggleVoice=${toggleVoice} stopReply=${stopReply}
   canHear=${dotCanHear} project=${dotProject}
   transcript=${transcript} scrollRef=${chatScrollRef} reply=${(busy||dotLiveRef.current)&&live?cpParse(live).body:""} request=${interim}
   activity=${html`<${ConversationActivity} events=${busy?liveActivities:recent?.activities||[]} running=${busy}/>
     <${ConversationVerification} verification=${recent?.verification}/>`}
   rawActivities=${busy?liveActivities:recent?.activities||[]}
   activeSkills=${window.__gmStudio?.conversationSkillIds||[]}
   capTools=${recent?.tools||[]}
   actionCard=${!busy&&latestProposal>=0&&msgs[latestProposal]?.acts?actCard(msgs[latestProposal],latestProposal):null}
   readPreview=${()=>ctx().studyo.getPreviewHtml?.()||""} text=${t} setText=${setT} send=${()=>{stopListen();send()}}
   onBuild=${directPrompt&&(t.trim()||!recent?.tool&&!recent?.navigation&&!recent?.research&&/geliştir|uygula|oluştur|hazırla|kodla|tasarla|yap\b/iu.test(directPrompt))&&!msgs[latestProposal]?.st?.some(state=>["wait","ask","run"].includes(state))?()=>dotAction({t:"dotBuild",metin:directPrompt}):null}
   onVerify=${()=>dotAction({t:"kontrol"})} onPublish=${()=>{if(!auth.user)dot.openAccount();else if(dotProject?.repo){endDot();workspaceAction("versions")}else dotAction({t:"yayinla"})}}
   pending=${busy||dotWork} account=${auth.user?.id} isAdmin=${!!auth.user?.admin} openAccount=${dot.openAccount}
   openConnector=${dot.openConnector} showDomain=${!!health?.domain}
   openRealtime=${()=>{endDot();window.GitmappDotAudio?.unlock?.();dispatchEvent(new CustomEvent("gm:dot-open",{detail:{inlineCall:true,autoVoice:true}}))}}
   openStage=${auth.user?.admin?(view,focusId)=>{endDot();dispatchEvent(new CustomEvent("gm:dot-stage",{detail:{view:view||"ozet",focusId:focusId||null}}))}:null}
   openFactory=${()=>{endDot();location.hash="#dot-fabrika"}}
   initialAdvanced=${!!dot.advanced} initialLayout=${dot.layout||"orbit"} initialWindow=${dot.window||""} initialFocus=${!!dot.focus}
   pendingNb3=${dot.nb3||null} onConsumeNb3=${dot.consumeNb3||null}
   wakeEnabled=${!!dot.wakeEnabled} wakeSupported=${!!dot.wakeSupported} onToggleWake=${dot.onToggleWake}/>`;
  if(!dot.mini||!dot.chatVisible)return html`${driveDialog}${dotView}`;
 }
 const openDevCount=openDevs?.summary?.activeCount||0;
 const hasOpenDevs=openDevCount>0||!!studio?.calisiyor||!!studio?.acikUygulama;
 const canPreviewStage=!!studio?.acikUygulama&&typeof window.__gmStudio?.getPreviewHtml==="function";
 const opening=visible&&!assistantOpen&&!msgs.length&&!busy;
 return html`${dotView}<aside class=${"cp glass"+(opening?" opening-scene":"")} hidden=${!visible} inert=${!visible?"":undefined} role="complementary" aria-label="Oti">

  <${StudioHeader} kind="chat" hidden=${!visible}>
   <${ComposerActions} top=${true} label="Sohbet seçenekleri" actions=${[
    ["folder","Kaydedilen kaynaklar",()=>setSourceSpace(true)],
    ["chat","Sohbet",()=>setAuto(false),false,!auto],
    ["pilot","Oto pilot",()=>{setAuto(true);toast("Oto pilot açık: ekranları ben yönetirim, sen yalnızca onaylarsın")},false,auto],
    ...(canDevelop?[
     ["wand","Prompta dönüştür",()=>send("Konuştuklarımızı ayrıntılı bir geliştirme istemine dönüştür, istem kutusuna yaz ve uygun tür, tema ve modu ayarla.")],
     ["play","Geliştirmeye başla",()=>send("Bunu geliştirmeye başla.")]
    ]:[]),
    ...(msgs.length?[["trash","Sohbeti temizle",()=>{if(!confirm("Bu sohbet temizlensin mi?"))return;stopAll();waitRef.current?.r(false);setMsgs([])},busy||actionRunning]]:[]),
    ["x","Sohbeti kapat",()=>{stopAll();waitRef.current?.r(false);close()}]
   ]}/>
  </${StudioHeader}>
  <div class="cp-msgs" data-more-bottom=${hasNewReply?"true":undefined} ref=${chatScrollRef} onScroll=${replyScrolled}>
   <${ConversationTimeline} messages=${msgs} scrollRef=${chatScrollRef} running=${busy} visible=${visible} isPending=${isToolPending}/>
   ${archive.length>0&&html`<details><summary>Önceki cihaz geçmişi · proje bilinmiyor</summary>${archive.map((m,i)=>html`<p key=${i}>${m.content}</p>`)}</details>`}
   ${assistantOpen&&visible&&!msgs.length&&html`<${ProjectBrief} project=${assistantProject?.scope===scope?assistantProject:null} busy=${busy} onDraft=${prompt=>{setT(previous=>[previous.trim(),prompt].filter(Boolean).join("\n\n"));taRef.current?.focus();track("navigation_menu",{query:"assistant-draft"})}} onView=${workspaceAction}/>`}
   ${!assistantOpen&&!msgs.length&&html`<div class="cp-hello">
    <h1>Sana nasıl yardımcı olayım?</h1>
   </div>`}
   ${msgs.map((m,mi)=>m.role==="user"?html`${m.pj&&m.pj!==(msgs.slice(0,mi).findLast(x=>x.role==="user")||{}).pj&&mi>0?html`<div class="cp-div" key=${"d"+mi}><span>${m.pjAd?"Proje: "+m.pjAd:"Yeni konu"}</span></div>`:""}<div class="cp-u" key=${mi} tabindex="-1" data-conversation-turn=${mi}>${m.quote&&html`<blockquote aria-label="Seçilen metin">${m.quote}</blockquote>`}${(m.imgs?.length||m.files?.length)?html`<div class="cp-ua">${(m.imgs||[]).map((u,j)=>html`<img key=${j} src=${u} alt=${"Eklenen görsel "+(j+1)}/>`)}${(m.files||[]).map(f=>html`<span key=${f}><${Icon} n="file" s=${13}/>${f}</span>`)}</div>`:""}${m.voice&&html`<${Icon} n="mic" s=${12}/>`}${m.content}</div>`:m.tool?html`<div class="cp-m gm-tool-response" key=${mi}>${renderTool(m)}</div>`:html`<div class="cp-m" key=${mi}>${!m.research&&html`<${ReplyHeader} model=${m.model} label=${replyFlowLabel(m)} tools=${m.tools} repoContext=${m.repoContext}/>`}
   ${(m.research||m.secs!==undefined||m.activities?.length||m.stopped||m.err)&&html`<${CpReasoningInline} entries=${(m.activities||[]).filter(showActivity)} run=${{id:"cp:"+(m.run||m.at||mi),source:"Sohbet",conversationScope:scope,title:clTopic(msgs.slice(0,mi).findLast(x=>x.role==="user")?.content||"")||"Sohbet yanıtı",running:false,stopped:!!m.stopped,failed:!!m.err,elapsed:m.secs,label:m.research?"Kaynak araması tamamlandı":m.stopped?"İstek durduruldu":m.err?"İstek tamamlanamadı":"Yanıt hazır",result:m.err?"":plainResult(m.content),startedAt:m.run||undefined}}/>`}
   ${m.research&&html`<${ResearchSources} result=${m.research} saved=${flowSources} onSave=${saveSource}/>`}${m.partial&&html`<div class="cp-t"><${CopilotReply} text=${m.partial}/></div>`}<div class=${"cp-t"+(m.err?" err":"")+(m.err&&!(m.at>=PAGE_T0)?" stale":"")}>${m.err?html`${!(m.at>=PAGE_T0)&&html`<small class="cp-stale">Önceki oturumdan · artık geçerli olmayabilir</small>`}${/AI_MODELS|model.{0,140}(bulunamadı|not found)/i.test(m.content)?"Asistan şu anda yanıt veremiyor. Biraz sonra tekrar dene.":(window.__gmChrome?.normalizeErrorCopy?window.__gmChrome.normalizeErrorCopy(String(m.content).replace(/[:\s]*\{"error"[\s\S]*$/,"").trim()):String(m.content).replace(/[:\s]*\{"error"[\s\S]*$/,"").replace(/([^.])\.\.(?!\.)/g,"$1.").trim())}
   ${m.provider&&m.provider!=="gitmapp"&&mi===msgs.length-1&&!busy&&msgs[mi-1]?.role==="user"&&html`<button type="button" class="btn s" onClick=${()=>{billingRef.current=DEFAULT_MODEL_CHOICE;chooseModel(DEFAULT_MODEL_CHOICE);toast("OpenAI (Gitmapp kredisi) seçildi");setTimeout(()=>active()&&send(msgs[mi-1].content,false,null,msgs[mi-1].quote,true),80)}}>OpenAI (Gitmapp kredisi) ile tekrar dene</button>`}
   ${mi===msgs.length-1&&!busy&&!t.trim()&&!quote&&!cpAtt.length&&msgs[mi-1]?.role==="user"&&!msgs[mi-1].imgs?.length&&!msgs[mi-1].files?.length&&html`<button type="button" class="btn g s" onClick=${()=>{setT(msgs[mi-1].content);setQuote(msgs[mi-1].quote||"");taRef.current?.focus()}}>Mesajı yeniden düzenle</button>`}`:html`<${CopilotReply} text=${m.content}/>`}</div><${ConversationVerification} verification=${m.verification}/>${m.acts&&actCard(m,mi)}${!m.acts&&mi===msgs.length-1&&canDevelop&&msgs.some(x=>x.role==="user"&&String(x.content||"").trim().length>=8)&&html`<div class="cp-next-build" style=${{display:"flex",gap:"8px",marginTop:"8px",flexWrap:"wrap"}}><button type="button" class="btn s" onClick=${()=>{const ask=msgs.slice(0,mi).findLast(x=>x.role==="user"&&String(x.content||"").trim())?.content||"";if(!ask)return;void R.current.run({t:"yap",metin:ask},()=>!controller.signal.aborted,billingRef.current)}}><${Icon} n="codeXml" s=${14}/> Stüdyo’da geliştir</button></div>`}</div>`)}
   ${busy&&html`<div class="cp-m cp-reply-live">
    ${run0&&html`<${CpReasoningInline} entries=${liveActivities.filter(showActivity)} run=${{id:"cp:"+run0.t0,source:"Sohbet",conversationScope:scope,title:run0.ttl||"Sohbet yanıtı",running:true,label:livePhase,startedAt:run0.t0}}/>`}
    ${cpParse(live).body&&html`<div class="cp-t"><${StreamingReply} text=${cpParse(live).body}/></div>`}

   </div>`}
   <div ref=${endRef}></div></div>
  <div class="cp-in">
   ${hasNewReply&&html`<button type="button" class="gm-scroll-down conversation-latest" aria-label="En alta in" title="En alta in" onClick=${latestReply}><${Icon} n="arrowDown" s=${16} w=${2}/></button>`}

   ${modelPicker&&html`<${ModelPicker} anchor=${modelPicker?.anchor} models=${models} auth=${auth} sel=${billing} setSel=${chooseModel} close=${()=>setModelPicker(false)} go=${openTools}/>`}

   ${driveDialog}
   ${!dot&&(voice||listen||talking||voicePreparing)&&(window.__gmChrome?.LiveVoiceDock?html`<${window.__gmChrome.LiveVoiceDock} active=${true} state=${listen?"listening":talking?"speaking":voicePreparing?"connecting":busy?"working":"idle"} interim=${interim} speakerName="Oti" onEnd=${toggleVoice}/>`:html`<div class=${"cp-live"+(listen?" on":"")} role="status" data-state=${listen?"listening":talking?"speaking":voicePreparing?"preparing":busy?"working":"idle"}>${(listen||busy||talking||voicePreparing)&&html`<i class="work-pulse" aria-hidden="true"></i>`}<${Icon} n=${listen?"mic":talking||voicePreparing?"volume":"chat"} s=${14}/><span class="cp-li">${interim||(listen?"Dinliyorum… konuşabilirsin":talking?"Konuşuyorum… araya girmek için mikrofona dokun":voicePreparing?"Ses hazırlanıyor…":busy?"Düşünüyorum…":asking?"“Evet” ya da “Atla” diyebilirsin":"Sesli sohbet açık")}</span>${voice&&html`<button class="cp-stop" onClick=${toggleVoice} title="Sesli sohbeti bitir"><${Icon} n="stop" s=${12}/></button>`}</div>`)}
   ${sourceSpace&&html`<${UiDialog} label="Kaydedilen kaynaklar" width="570px" close=${()=>setSourceSpace(false)}>
    <div class="gm-flow-tools">${flowSources.length?html`<${ResearchSources} result=${{sources:flowSources}} heading="Kaydedilen kaynaklar" onRemove=${removeSource}/>`:html`<p>Bir web araştırmasında Kaydet’e dokunduğunda kaynak burada görünür.</p>`}<${ToolGuide} entries=${["search","folder"]}/></div>
   <//>`}
${quote&&html`<div class="selection-quote"><blockquote aria-label="Seçilen metin">${quote}</blockquote>${!t.trim()&&html`<div class="direct-tools" role="group" aria-label="Alıntı için kısayol">
 ${SELECTION_SHORTCUTS.map(([label,prompt,icon])=>html`<${ToolButton} key=${label} label=${label} icon=${icon} disabled=${busy} action=${()=>{setT(prompt);taRef.current?.focus({preventScroll:true})}}/>`)}
 </div>`}<button type="button" class="ib" aria-label="Alıntıyı kaldır" onClick=${()=>{setQuote("");taRef.current?.focus()}}><${Icon} n="x" s=${15}/></button></div>`}
${cpQueue.length>0&&html`<${QueuedMessagesDock} items=${cpQueue} busy=${busy} paused=${cpQueuePaused} hint=${busy?"Yanıt bitince sıradan gönderilir":"Birazdan otomatik gönderiliyor"} onTogglePause=${()=>setCpQueuePaused(p=>!p)} onEdit=${(id,txt)=>setCpQueue(x=>updateQueueItem(x,id,{text:txt}))} onMove=${(id,d)=>setCpQueue(x=>reorderQueueItem(x,id,d))} onRemove=${id=>setCpQueue(x=>removeQueueItem(x,id))} onClear=${()=>setCpQueue([])} onLoadToComposer=${item=>{setCpQueue(x=>removeQueueItem(x,item.id));setT(item.text||"");if(item.quote)setQuote(item.quote);if(item.attachments?.length)setCpAtt(item.attachments);taRef.current?.focus()}} onSendNow=${sendQueuedCpNow}/>`}
<input type="file" hidden aria-label="Sohbet eki" ref=${cpFile} multiple accept="image/*,.txt,.md,.csv,.json,.html,.css,.js" onChange=${e=>{addCpFiles(e.target.files);e.target.value=""}}/><div class=${"cp-box prompt-editor"+(cpDrag?" drag":"")} onDragOver=${e=>{e.preventDefault();setCpDrag(true)}} onDragLeave=${()=>setCpDrag(false)} onDrop=${e=>{e.preventDefault();setCpDrag(false);addCpFiles(e.dataTransfer.files)}}>
    ${(cpAtt.length>0||mrState?.analyzing)&&html`<div class="cp-att prompt-in-head">${cpAtt.map(a=>a.loading?html`<span class="cp-ac ld" key=${a.id} title=${a.name}><span class="att-sk"></span></span>`:html`<span class="cp-ac" key=${a.id} title=${a.name}>${a.kind==="img"?html`<img src=${a.thumb} alt=${a.name}/>`:html`<${Icon} n="file" s=${15}/><b>${a.name}</b>`}<button type="button" aria-label=${a.name+" kaldır"} onClick=${()=>setCpAtt(x=>x.filter(y=>y.id!==a.id))}><${Icon} n="x" s=${10} w=${2.6}/></button></span>`)}${CpRepoRoutingPill&&html`<${CpRepoRoutingPill} compact=${true} routing=${mrState?.routing} analyzing=${!!mrState?.analyzing} repos=${mrState?.repos||[]} activeRepo=${mrState?.activeRepo||""} onSwitchRepo=${(repo,branch)=>window.GitmappMultiRepo?.store?.setActiveRepo?.(repo,{branch,api:mrApi,user:auth?.user})}/>`}</div>`}
    <input type="file" hidden accept="image/*" multiple aria-label="Sohbete fotoğraf ekle" ref=${cpPhoto} onChange=${e=>{addCpFiles(e.target.files);e.target.value=""}}/>
    <input type="file" hidden accept="image/*" capture="environment" aria-label="Sohbete kameradan görsel ekle" ref=${cpCamera} onChange=${e=>{addCpFiles(e.target.files);e.target.value=""}}/>
    <${ComposerActions} icon="plus" label="Ekler ve araçlar" sections=${{
     groups:[
      ["Ekler",[["camera","Kamera",()=>cpCamera.current.click(),cpAtt.length>=4],["image","Fotoğraflar",()=>cpPhoto.current.click(),cpAtt.length>=4],["file","Dosya ekle",()=>cpFile.current.click(),cpAtt.length>=4]]],
      ["Çalışma",[
       ["sparkles","Antigravity ayarları",anchor=>setModelPicker({anchor}),busy||!!studio.calisiyor],
       ["shield","Denetmen kipi",null,busy,undefined,"Denetmen"],
       ["search","Web araştırması",()=>{setT(text=>"/araştır "+(researchQuery(text)??text.trim()));requestAnimationFrame(()=>taRef.current?.focus())},busy],
       ["plug","Bağdaştırıcılar ve MCP",null,false,undefined,"Bağdaştırıcılar"],["layers","Beceriler",()=>openTools("$beceri")],["wrench","Gitmapp araçları",()=>openTools("araclar")]
      ]]
     ],
     pages:{
      "Bağdaştırıcılar":[["drive","Drive’dan dosya ekle",()=>setDriveOpen(true),cpAtt.length>=4],["plug","Bağlantılar ve MCP yönet",()=>openTools("baglantilar")]],
      "Denetmen":[["shield","Onaylı",()=>changePolicy("approved"),busy,policy==="approved"],["shield","Otomatik",()=>changePolicy("auto"),busy,policy==="auto"],["shield","Turbo",()=>changePolicy("turbo"),busy,policy==="turbo"]]
     }
    }}/>
    <textarea ref=${taRef} aria-label="Asistana mesaj" class="prompt-multiline" rows="1" wrap="soft" enterKeyHint="send" onPaste=${e=>{const imgs=window.GitmappMultiRepo?.extractPastedImages?window.GitmappMultiRepo.extractPastedImages(e.clipboardData):[];const raw=[...(e.clipboardData?.files||[])];const merged=[...imgs];for(const f of raw){if(!merged.some(m=>m.name===f.name&&m.size===f.size&&m.type===f.type))merged.push(f)}if(merged.length){e.preventDefault();addCpFiles(merged)}}} value=${t} placeholder=${voice?"Konuş ya da yaz…":msgs.length?"Devam et…":"Bir şey sor…"} onInput=${e=>setT(e.target.value)} onKeyDown=${key}></textarea>
    <${PromptControls}
     model=${html`<${ModelChoiceButton} auth=${auth} choice=${billing} catalog=${models.data} compact=${true} expanded=${!!modelPicker?.anchor} open=${event=>setModelPicker(current=>current?false:{anchor:event.currentTarget})} disabled=${busy||!!studio.calisiyor}/>`} mic=${()=>{stopAll();window.GitmappDotAudio?.unlock?.();dispatchEvent(new CustomEvent("gm:dot-open",{detail:{inlineCall:true,autoVoice:true,enterCallStage:false}}))}} listening=${false} voiceLabel="Oti ile konuş" liveDot=${false} buttonClass="cp-send"
     flowState=${busy?(run0?.research?"searching":live?"working":"thinking"):(t.trim()?"typing":"idle")}
     flowLabel=${busy?(run0?.research?"Web kaynakları araştırılıyor…":live?"Yanıt yazılıyor…":"Düşünüyor…"):""}
     busy=${busy} dockStop=${!voice} disabled=${!t.trim()&&!cpAtt.length&&!quote} onSend=${send} onStop=${stopReply} stopLabel="Yanıtı durdur"/>
   </div>
   <${OtiNextTasks} visible=${visible&&!msgs.length&&!busy&&!assistantOpen&&!t.trim()} user=${auth?.user} onPick=${prompt=>{setT(prompt);requestAnimationFrame(()=>{const el=taRef.current;if(!el)return;el.focus({preventScroll:true});el.setSelectionRange?.(el.value.length,el.value.length);el.scrollIntoView?.({block:"nearest"})})}}/>
  </div>
 </aside>`;
}

// ---------- GitHub'dan içe aktar: önizle → Geliştir/Tasarım → projeyi devral ve yayınla ----------
Object.assign(ICON_SVG,{github:'<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>',branch:'<line x1="6" x2="6" y1="3" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/>',package:'<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 7.703 4.734a2 2 0 0 0 1.994 0L20.7 7"/><path d="m7.5 4.27 9 5.15"/>',circleX:'<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',coins:'<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>'});
const GH_URL_RE=/(?:https?:\/\/)?(?:www\.)?github\.com\/[\w.-]+\/[\w.-]+(?:\/(?:tree|blob)\/[^\s"'<>]+)?|(?:https?:\/\/)?raw\.githubusercontent\.com\/[^\s"'<>]+|(?:https?:\/\/)?[\w-]+\.github\.io(?:\/[\w.-]+)?\/?/i;
const ghFind=t=>{const m=String(t||"").match(GH_URL_RE);return m?m[0].replace(/[.,;)]+$/,""):null};
const ghWantsTakeover=t=>/devral|bünyeye al|canlıya al|yayına al|taşı(?:yalım)?\b/i.test(String(t||""));
const ghShort=u=>{const m=String(u||"").match(/github\.com\/([\w.-]+\/[\w.-]+)/i)||String(u||"").match(/([\w-]+)\.github\.io\/?([\w.-]+)?/i);return m?(m[2]!==undefined&&!/github\.com/i.test(u)?m[1]+"/"+(m[2]||m[1]+".github.io"):m[1]).replace(/\.git$/,""):u};
const GH_KIND={static:["Hazır site","Derleme gerekmiyor"],prebuilt:["Derlenmiş çıktı","Depodaki derlenmiş sürüm kullanılır"],build:["Derleme gerekiyor","Yayındaki sürüm ya da yapay zekâ dönüşümü"],none:["Sayfa yok","Çalıştırılabilir HTML bulunamadı"]};
const ST_IC={ok:["check","var(--spectrum-state-done)"],warn:["alert","var(--spectrum-state-waiting)"],fail:["circleX","var(--spectrum-state-failed)"]};

function GhImport({url,auto,review,close,auth,openAuth,toast,onStudio,models,go}){
 const [info,setInfo]=useState(null);const infoS=info;const [err,setErr]=useState(null);const [busy,setBusy]=useState("inspect");const [res,setRes]=useState(null);const [dev,setDev]=useState("desktop");
 const [entry,setEntry]=useState(null);const [live,setLive]=useState(null);const [conv,setConv]=useState("");const [take,setTake]=useState(null);const [showDeps,setShowDeps]=useState(false);const autoRef=useRef(!!auto);
 const linkGh=async(priv)=>{if(!auth.user){openAuth("GitHub hesabını bağlamak için önce ücretsiz hesap oluştur.");return}if(ghNeedToken())return;try{const j=await api("POST","/api/auth/link");LS.set("ghPending",{url,review:!!review});location.href=API+"/api/auth/oauth/github/start?link="+encodeURIComponent(j.link)+(priv?"&scope=private":"")}catch(e){toast(e.message)}};
 async function inspect(){setBusy("inspect");setErr(null);setInfo(null);setRes(null);
  try{const j=await api("POST","/api/github/inspect",{url});setInfo(j);setEntry(j.entry);track("github_inspect",{repo:j.repo.full,meta:{kind:j.kind}});
   const fail=j.checks.some(c=>c.st==="fail");
   if(review){setBusy("");return}
   if(j.kind==="static"||j.kind==="prebuilt")await doImport("repo",j.entry,j,fail);
   else if(j.kind==="build"&&(j.pages||j.homepage))await doImport("live",null,j,fail);
   else setBusy("")}catch(e){setErr(e);setBusy("")}}
 async function doImport(mode,ent,inf,fail){setBusy("import");setErr(null);
  try{const j=await api("POST","/api/github/import",{url,mode,entry:ent||undefined});setRes(j);setBusy("");
   if(autoRef.current){autoRef.current=false;if(fail){toast("Kontrollerde dikkat edilmesi gereken bir sorun var; devralmadan önce incele.");return}takeover(j,inf)}}
  catch(e){setErr(e);setBusy("")}}
 async function convert(prototype=false){setBusy("convert");setErr(null);setConv("");let acc="";
  try{const j=await apiStream(prototype?"/api/github/prototype":"/api/github/convert",{url,provider:"gitmapp"},d=>{acc+=d;setConv(acc)});setRes({html:j.html,title:j.title||info.repo.name,repo:j.repo,radarOrigin:prototype?"prototype":"conversion",report:{css:0,js:0,img:0,linked:0,missing:[],external:[],dropped:[],warnings:[],source:(prototype?"Yapay zekâ prototipi":"Yapay zekâ dönüşümü")+(j.spent?" · "+j.spent+" kredi":"")}});setBusy("")}
  catch(e){setErr(e);setBusy("");if(e.status===402)go&&go("hesabim");if((e.status===401||e.status===403)&&!auth.user)openAuth("Yapay zekâ dönüşümü için ücretsiz hesap oluştur.")}}
 async function takeover(r,inf){r=r||res;const info=inf||infoS;if(!r||!info)return;if(!auth.user){LS.set("ghPending",url);openAuth("Projeyi devralıp yayınlamak için ücretsiz hesap oluştur; içe aktarma kaldığı yerden devam eder.");return}
  const st=[["save","Gitmapp projesi oluşturuluyor"],["pub","Canlı adrese yayınlanıyor"],["done","Canlıda"]];setTake({step:0,st});
  try{const meta={kind:info&&info.kind==="build"&&info.framework?"app":"site",source:"github:"+info.repo.full+"@"+info.repo.sha};
   const a=(await api("POST","/api/apps",{title:(r.title||info.repo.name).slice(0,80),description:(info.repo.description||("GitHub: "+info.repo.full)).slice(0,400),html:r.html,emoji:"🐙",color:"#24292f",category:"araclar",prompt_log:[{role:"assistant",content:"GitHub'dan devralındı: "+info.repo.full+" ("+info.repo.ref+" · "+info.repo.sha+")"}],meta})).app;
   setTake({step:1,st,app:a});const p=(await api("POST","/api/apps/"+a.id+"/publish",{listed:false})).app;
   setTake({step:2,st,app:p});track("github_takeover",{repo:info.repo.full});toast("Proje devralındı ve canlıda 🚀")}
  catch(e){setTake(t=>({...(t||{}),error:e.message}));toast(e.message)}}
 useEffect(()=>{inspect()},[url]);
 useEffect(()=>{const k=e=>{if(e.key==="Escape")close()};addEventListener("keydown",k);return()=>removeEventListener("keydown",k)},[]);
 const R=info&&info.repo;const rep=res&&res.report;const per=(models&&models.data&&models.data.platform||[]).find(m=>m.id===(models.data.default))||null;
 const studio=design=>{const r=res;onStudio({html:r.html,...(review?{radarOrigin:r.radarOrigin||(r.mode==="live"?"live":"import"),source:"github:"+R.full+(r.mode==="live"?"":"@"+(r.repo?.sha||R.sha))}:{}),title:r.title||R.name,emoji:"🐙",color:"#24292f",kind:info.kind==="build"||r.radarOrigin==="prototype"?"app":"site",openDesign:design,appId:take&&take.app?take.app.id:null,msgs:[{role:"assistant",content:"“"+R.full+"” GitHub'dan içe aktarıldı ve sağda çalışıyor ("+R.ref+" · "+R.sha+"). Şimdi sohbetle değiştirebilir, Tasarım'da öğe öğe düzenleyebilir ya da yayınlayabilirsin."+(rep&&rep.warnings.length?"\n\nNotlar:\n• "+rep.warnings.join("\n• "):"")}]});close()};
 const ghConn=!!(info&&info.github&&info.github.connected),why=err&&(err.reason||(err.status===404?(ghConn?"scope":"link"):""));
 const errBox=err&&html`<div class="ghi-err"><${Icon} n=${why==="link"||why==="scope"?"lock":"alert"} s=${16}/><div><b>${err.message}</b>${why==="link"&&html`<small>Gitmapp yalnızca depoyu okur; kodun GitHub'da kalır. İzni istediğin zaman GitHub › Settings › Applications'tan kaldırabilirsin.</small>`}${(err.status===404||err.status===429)&&html`<div class="ghi-act">${why==="missing"?"":html`<button class="btn s" onClick=${()=>linkGh(true)}><${Icon} n="github" s=${14}/> ${why==="scope"?"Özel depo izni ver":why==="expired"?"GitHub'ı yeniden bağla":"GitHub'ı bağla"}</button>`}<button class="btn g s" onClick=${inspect}><${Icon} n="refresh" s=${14}/> Tekrar dene</button></div>`}</div></div>`;
 return html`<div class="drawer ghi-bg" onClick=${close}><div class="ghi glass" onClick=${e=>e.stopPropagation()} role="dialog" aria-label="GitHub'dan içe aktar">
  <div class="ghi-h"><span class="ghi-logo"><${Icon} n="github" s=${20}/></span><div class="ghi-ht"><b>${R?R.full:ghShort(url)}</b><small>${R?html`<${Icon} n="branch" s=${11}/> ${R.ref} · ${R.sha}${R.private?" · özel":""}${R.lang?" · "+R.lang:""}${R.stars?" · ★ "+R.stars:""}`:err?(why==="link"||why==="scope"?"Özel depo · izin gerekiyor":"Okunamadı"):"GitHub deposu okunuyor…"}</small></div>
   ${info&&html`<span class=${"ghi-kind k-"+info.kind} title=${GH_KIND[info.kind][1]}>${GH_KIND[info.kind][0]}${info.framework?" · "+info.framework:""}</span>`}
   ${info&&!info.github.connected&&html`<button class="btn g s" title="Özel depolar ve daha yüksek GitHub sınırı" onClick=${()=>linkGh(false)}><${Icon} n="github" s=${14}/> Bağla</button>`}
   <button class="ib" onClick=${close} title="Kapat (Esc)"><${Icon} n="x" s=${16}/></button></div>
  <div class="ghi-b">
   <div class="ghi-side">
    ${R&&R.description&&html`<p class="ghi-desc">${R.description}</p>`}
    <${GuideLink} topic="github-aktar" label="İçe aktarma kılavuzu"/><div class="ghi-sec">Kontroller</div>
    ${busy==="inspect"&&!info?html`<div class="ghi-chk"><${ActivityIcon} name="github" size=${14}/><span class="shimmer">Depo, dosyalar ve bağımlılıklar kontrol ediliyor…</span></div>`:""}
    ${info&&info.checks.map((c,i)=>html`<div class="ghi-chk" key=${i}><${Icon} n=${ST_IC[c.st][0]} s=${14} c=${ST_IC[c.st][1]}/><span>${c.t}</span></div>`)}
    ${info&&info.deps.length>0&&html`<button class="ghi-deps-t" onClick=${()=>setShowDeps(!showDeps)}><${Icon} n="package" s=${14}/> ${info.deps.filter(d=>!d.dev).length} bağımlılık · ${info.deps.filter(d=>d.dev).length} geliştirme <${Icon} n=${showDeps?"chevDown":"chevRight"} s=${13}/></button>${showDeps&&html`<div class="ghi-deps">${info.deps.map(d=>html`<span key=${d.n} class=${d.dev?"dev":""}>${d.n}<i>${d.v}</i></span>`)}</div>`}`}
    ${rep&&html`<div class="ghi-sec">Birleştirme</div><div class="ghi-stats">${[["CSS",rep.css],["JS",rep.js],["görsel",rep.img],["bağlantılı",rep.linked]].map(([l,n])=>html`<span key=${l}><b>${n}</b>${l}</span>`)}</div>
     ${rep.missing.length>0&&html`<div class="ghi-chk"><${Icon} n="circleX" s=${14} c="#f87171"/><span>Eksik: ${rep.missing.slice(0,4).join(", ")}</span></div>`}
     ${rep.dropped.length>0&&html`<div class="ghi-chk"><${Icon} n="alert" s=${14} c="var(--spectrum-state-waiting)"/><span>Alınamadı: ${rep.dropped.slice(0,4).join(", ")}</span></div>`}
     ${rep.warnings.map((w,i)=>html`<div class="ghi-chk" key=${"w"+i}><${Icon} n="alert" s=${14} c="var(--spectrum-state-waiting)"/><span>${w}</span></div>`)}
     ${rep.external.length>0&&html`<div class="ghi-chk"><${Icon} n="globe" s=${14} c="#94a3b8"/><span>Dış kaynaklar: ${rep.external.join(", ")}</span></div>`}
     <small class="ghi-src">${rep.source}</small>`}
    ${(()=>{const importFailed=Boolean(err&&!res),hasServerWarn=Boolean(info&&(info.checks||[]).some(c=>/sunucu tarafı dosya/i.test(c.t||"")));return info&&(info.kind==="build"||info.pagesList.length>0||info.kind==="static"||review||importFailed||hasServerWarn)&&html`<div class="ghi-sec">Kaynak</div><div class="ghi-opts">
     ${auth?.user?.admin&&hasServerWarn&&R?.full&&html`<button class="ghi-opt" onClick=${()=>{try{sessionStorage.setItem("gm:codeAgentWantRepo",JSON.stringify({repo:R.full,branch:R.ref||"main"}))}catch{}close();go&&go("kod-ajani")}}><${Icon} n="code" s=${15}/><span><b>Kod Ajanı'nda aç</b><small>Çok dosyalı sunucu deposunu ayrı dal ve PR ile geliştir</small></span></button>`}
     ${info.kind!=="build"&&html`<label class="ghi-sel"><span>Sayfa</span><select value=${entry||""} onChange=${e=>{setEntry(e.target.value);doImport("repo",e.target.value,info)}}>${[info.entry,...info.pagesList].filter(Boolean).map(p=>html`<option key=${p}>${p}</option>`)}</select></label>`}
     ${review&&(info.kind==="static"||info.kind==="prebuilt")&&!res&&html`<button class="ghi-opt" disabled=${!!busy} onClick=${()=>doImport("repo",entry,info)}><${Icon} n="eye" s=${15}/><span><b>Depodaki sayfayı önizle</b><small>${entry}</small></span></button>`}
     ${(info.pages||info.homepage)&&html`<button class="ghi-opt" disabled=${!!busy} onClick=${()=>doImport("live",null,info)}><${Icon} n="globe" s=${15}/><span><b>Yayındaki sürümü al</b><small>${(info.pages||info.homepage).replace(/^https?:\/\//,"")} · ücretsiz</small></span></button>`}
     ${(info.kind==="build"||(importFailed&&info.kind!=="none"))&&html`<button class="ghi-opt" disabled=${!!busy} onClick=${()=>convert()}><${Icon} n="wand" s=${15}/><span><b>Yapay zekâyla tek dosyaya dönüştür</b><small>Kaynak kod okunur, derlemesiz çalışan sürüm yazılır${per?" · ~"+per.credits+" kredi":""}</small></span></button>`}
     ${((review&&info.kind==="none")||importFailed||hasServerWarn)&&html`<button class="ghi-opt" disabled=${!!busy} onClick=${()=>convert(true)}><${Icon} n="wand" s=${15}/><span><b>Etkileşimli prototip oluştur</b><small>Depo yapısı ve belgelerden bir demo üretir${per?" · ~"+per.credits+" kredi":""}</small></span></button>`}</div>`})()}
   </div>
   <div class="ghi-prev">
    <div class="ghi-pbar"><span>${busy==="import"?html`<span class="shimmer">Site birleştiriliyor…</span>`:busy==="convert"?html`<span class="shimmer">Yapay zekâ dönüştürüyor… ${(conv.length/1024).toFixed(1)} KB</span>`:res?"Canlı önizleme":"Önizleme"}</span><span style=${{flex:1}}></span>
     <div class="seg">${[["phone","phone"],["desktop","monitor"]].map(([k,ic])=>html`<button aria-label=${"Önizleme · "+k} key=${k} class=${dev===k?"on":""} onClick=${()=>setDev(k)}><${Icon} n=${ic} s=${14}/></button>`)}</div></div>
    <div class=${"ghi-frame "+dev}>${res?html`<iframe title="GitHub önizleme" sandbox="allow-scripts allow-forms allow-modals allow-popups" srcdoc=${withStoreShim(res.html)}></iframe>`:busy==="convert"?html`<pre class="lc-b mono">${conv.slice(-5000)}<span class="caret"></span></pre>`:busy?html`<div class="prev-empty"><${Spark} s=${30}/></div>`:errBox||html`<div class="prev-empty"><${Icon} n="github" s=${30} c="#4a5470"/><span style=${{marginTop:10}}>Kaynak seçince önizleme burada açılır</span></div>`}</div>
    ${res&&err&&errBox}
   </div></div>
  <div class="ghi-f">
   ${take?html`<div class="ghi-take">${take.st.map(([k,l],i)=>html`<span key=${k} class=${i<take.step||take.step===2?"done":i===take.step&&!take.error?"run":""}>${i<take.step||take.step===2?html`<${Icon} n="check" s=${13} w=${2.4}/>`:i===take.step&&!take.error?html`<${Spark} s=${13}/>`:html`<i></i>`}${l}</span>`)}
     ${take.step===2&&take.app&&take.app.url&&html`<a class="btn s" href=${take.app.url} target="_blank" rel="noopener"><${Icon} n="external" s=${14}/> ${take.app.url.replace(/^https?:\/\//,"")}</a><button aria-label="Adresi kopyala" class="btn g s" onClick=${async()=>{try{await navigator.clipboard.writeText(take.app.url);toast("Adres kopyalandı")}catch(e){}}}><${Icon} n="copy" s=${14}/></button>`}
     ${take.error&&html`<span class="ghi-terr">${take.error}</span>`}</div>`
   :html`<span class="ghi-note">${res?(review?"Tasarım’da açılan çalışma taslak olarak kaydedilir. Yayın Merkezi inceleme durumunu gösterir.":"Önizleme ücretsiz. Devraldığında site Gitmapp’e kopyalanır ve kendi adresinde yayınlanır; mağazada listelenmez."):err?"Depo okunamadı · yukarıdaki adımı tamamlayınca otomatik yeniden denenir":review?"İçe aktarma kaynağını seçin. Ardından Tasarım’da düzenleyin.":"Depo okunduktan sonra önizleme kendiliğinden açılır."}</span>`}
   <span style=${{flex:1}}></span>
   <button class="btn g s" disabled=${!res} onClick=${()=>studio(true)}><${Icon} n="layers" s=${14}/> Tasarımda aç</button>
   <button class="btn g s" disabled=${!res} onClick=${()=>studio(false)}><${Icon} n="hammer" s=${14}/> Geliştir'de aç</button>
   ${!review&&!(take&&take.step===2)&&html`<button class="btn s ghi-go" disabled=${!res||(take&&!take.error)} onClick=${()=>takeover()}><${Icon} n="rocket" s=${14}/> Projeyi devral ve yayınla</button>`}
   ${take&&take.step===2&&html`<button class="btn s" onClick=${()=>{close();go&&go("uygulamalarim")}}>Projelerde gör</button>`}</div>
 </div></div>`;
}

// ---------- Canlı kredi göstergesi ----------
const KIND_TR={creator:"Kreatör Stüdyosu",build:"Geliştirme",plan:"Plan",review:"Kontrol",design:"Tasarım önerisi",github:"GitHub dönüşümü",element:"Öğe düzenleme"};
function CountUp({v}){const [n,setN]=useState(v);const ref=useRef(v);useEffect(()=>{const from=ref.current,to=v;ref.current=v;if(from===to)return;const t0=performance.now();let raf;const step=t=>{const k=Math.min(1,(t-t0)/600);setN(Math.round(from+(to-from)*(1-Math.pow(1-k,3))));if(k<1)raf=requestAnimationFrame(step)};raf=requestAnimationFrame(step);return()=>cancelAnimationFrame(raf)},[v]);return n}
/* ================= v5.58 — KREDİ VE ÖDEME (Stripe + Havale/EFT) ================= */
const tlK=k=>((+k||0)/100).toLocaleString("tr-TR",{style:"currency",currency:"TRY",minimumFractionDigits:0,maximumFractionDigits:2});
const fmtMoney=(k,cur="try")=>String(cur||"try").toLowerCase()==="usd"?"$"+((+k||0)/100).toLocaleString("en-US",{minimumFractionDigits:((+k||0)/100)%1===0?0:2,maximumFractionDigits:2}):tlK(k);
const PAY_ST={pending:["Bekliyor","w"],paid:["Ödendi","ok"],cancelled:["İptal","n"],refunded:["İade edildi","n"],failed:["Başarısız","bad"]};
const payChip=p=>html`<span class=${"bc-st "+PAY_ST[p.status][1]}>${PAY_ST[p.status][0]}${p.status==="pending"&&p.notified?" · ödendi bildirildi":""}</span>`;
const copyTxt=(t,toast)=>{try{t=String(t);navigator.clipboard.writeText(/^[A-Z]{2}\d{2}[\sA-Z0-9]+$/.test(t)?t.replace(/\s/g,""):t);toast&&toast("Kopyalandı")}catch(e){}};
function creditsSync(){api("GET","/api/billing").then(j=>{if(j.balance!=null)dispatchEvent(new CustomEvent("gm:credits",{detail:{credits:j.balance,spent:0}}))}).catch(()=>{})}
function BuyCredits({close,toast,focus}){
 const [b,setB]=useState(null),[err,setErr]=useState(""),[pack,setPack]=useState(null),[method,setMethod]=useState(null),[busy,setBusy]=useState(false),[hv,setHv]=useState(null),[ret,setRet]=useState(null),[payOk,setPayOk]=useState(false);
 useEffect(()=>{api("GET","/api/billing").then(j=>{setB(j);setPack(j.packs.find(x=>x.popular)?.id||j.packs[0]?.id);setMethod(j.methods.card?"card":j.methods.havale?"havale":null)}).catch(e=>setErr(e.message))},[]);
 useEffect(()=>{if(!focus)return;let alive=true;setRet({state:"checking",cancel:focus.cancel});
  (async()=>{for(let i=0;i<6&&alive;i++){try{const j=await api("POST","/api/billing/payments/"+focus.id+"/verify");if(j.payment.status!=="pending"||focus.cancel||i===5){setRet({state:j.payment.status,cancel:focus.cancel,p:j.payment});if(j.payment.status==="paid")creditsSync();return}}catch(e){setRet({state:"error",msg:e.message});return}await wait(2000)}})();
  return()=>{alive=false}},[]);
 const sending=useRef(false);
 async function pay(){if(!P||!method||!payOk||busy||sending.current)return;sending.current=true;setBusy(true);try{const lang=(navigator.language||"").toLowerCase();const j=await api("POST","/api/billing/checkout",{pack,method:method==="card"?"card":"havale",returnUrl:location.origin+location.pathname,resumeStudio:!!window.__gmStudio?.acik||location.hash.startsWith("#studio"),termsAccepted:true,termsVersion:"2026-12-18",locale:lang.startsWith("tr")?"tr":"auto",quote:{amount:P.price,credits:P.credits+P.bonus}});if(j.url){location.href=j.url;return}setHv(j)}catch(e){toast(e.message)}finally{sending.current=false;setBusy(false)}}
 async function act(kind){if(!hv)return;setBusy(true);try{const j=await api("POST","/api/billing/payments/"+hv.payment.id+"/"+kind);setHv(h=>({...h,payment:j.payment}));if(kind==="cancel")toast("Talep iptal edildi")}catch(e){toast(e.message)}finally{setBusy(false)}}
 async function legacy(){const p=b.packs.find(x=>x.id===pack);if(!p)return;try{const id="GM-"+Date.now().toString(36).toUpperCase();await api("POST","/api/orders",{id,brand:"Kredi paketi",tier:"site",mobile:"yok",hosting:"biz",ai:[],bakim:false,idea:(p.credits+p.bonus)+" kredi satın alma talebi ("+tlK(p.price)+")",type:"kredi",total:p.price/100,monthly:0});toast("Talebin alındı ("+id+"). Ödeme bilgisi e-postana gelecek.");close()}catch(e){toast(e.message)}}
 const P=b&&b.packs.find(x=>x.id===pack);
 const body=()=>{
  if(ret)return html`<div class="bc-ret">${ret.state==="checking"?html`<span class="ccspin"></span><b>Ödeme doğrulanıyor…</b><p>Stripe'tan sonuç alınıyor, birkaç saniye sürebilir.</p>`
   :ret.state==="paid"?html`<div class="bc-ok"><${Icon} n="checkCircle" s=${40}/></div><b>Ödeme alındı</b><p>${ret.p.credits} kredi hesabına yüklendi. İyi çalışmalar!</p><button class="btn s" onClick=${close}>Devam et</button>`
   :ret.cancel?html`<b>Ödeme tamamlanmadı</b><p>Ödeme sayfasından çıktın. Tekrar denemeden önce ödeme geçmişini kontrol et.</p><button class="btn s" onClick=${()=>setRet(null)}>Tekrar dene</button>`
   :ret.state==="pending"?html`<b>Ödeme henüz onaylanmadı</b><p>Bankan onayladığında kredin otomatik yüklenir. Birkaç dakika sonra Hesabım'dan kontrol edebilirsin.</p><button class="btn g s" onClick=${close}>Kapat</button>`
   :html`<b>Ödeme alınamadı</b><p>${ret.msg||"Ödeme doğrulanamadı. Tekrar denemeden önce ödeme geçmişini kontrol et."}</p><button class="btn s" onClick=${()=>setRet(null)}>Tekrar dene</button>`}</div>`;
  if(err)return html`<p class="bc-err">${err}</p>`;
  if(!b)return html`<div class="bc-ret"><span class="ccspin"></span></div>`;
  if(hv){const p=hv.payment,h=hv.havale;const row=(l,v,c)=>html`<div class="bc-hr"><span>${l}</span><b>${v}</b>${c?html`<button type="button" class="ib sm" title="Kopyala" onClick=${()=>copyTxt(v,toast)}><${Icon} n="copy" s=${14}/></button>`:""}</div>`;
   return html`<div class="bc-hv">${p.status==="pending"?html`<p class="bc-lead">Aşağıdaki hesaba <b>${tlK(p.amount)}</b> gönder. Açıklamaya yalnızca <b>${p.id}</b> kodunu yaz; ödemeyi bu kodla eşleştiriyoruz.</p>
    <div class="bc-hbox">${row("IBAN",h.iban,1)}${row("Alıcı",h.name||"—")}${h.bank?row("Banka",h.bank):""}${row("Tutar",tlK(p.amount),0)}${row("Açıklama",p.id,1)}</div>
    ${p.notified?html`<div class="bc-note ok"><${Icon} n="check" s=${15}/> Bildirimin alındı. Ödeme hesaba geçince ${p.credits} kredi yüklenir; genelde iş saatlerinde 1 saat içinde.</div>`:""}
    <div class="bc-acts"><button class="btn g s" disabled=${busy} onClick=${()=>act("cancel")}>Talebi iptal et</button><span style=${{flex:1}}></span>${p.notified?html`<button class="btn s" onClick=${close}>Tamam</button>`:html`<button class="btn s" disabled=${busy} onClick=${()=>act("notify")}><${Icon} n="check" s=${14}/> Ödemeyi yaptım</button>`}</div>`
    :html`<p class="bc-lead">Bu talep ${PAY_ST[p.status][0].toLowerCase()}.</p><button class="btn s" onClick=${()=>setHv(null)}>Paketlere dön</button>`}</div>`}
  const none=!b.methods.card&&!b.methods.havale;const T=b.tiers||{};
  return html`<div class="bc-packs" role="radiogroup" aria-label="Kredi paketi">${b.packs.map(p=>html`<button type="button" role="radio" aria-checked=${pack===p.id} key=${p.id} class=${"bc-pack"+(pack===p.id?" on":"")} onClick=${()=>setPack(p.id)}>
    ${p.popular&&html`<em class="bc-pop">Önerilen</em>`}<small>${p.label||"Paket"}</small><b>${(p.credits+p.bonus).toLocaleString("tr-TR")}<span> kredi</span></b>${p.bonus?html`<i>+${p.bonus} bonus dahil</i>`:html`<i> </i>`}
    <strong>${tlK(p.price)}</strong><span class="bc-unit">kredi başı ${tlK(p.price/(p.credits+p.bonus))}</span></button>`)}</div>
   <p class="bc-use"><${Icon} n="zap" s=${13}/> Tek seferlik ödeme. Abonelik veya otomatik yükleme yok. Hızlı üretim ${T.hizli}, dengeli üretim ${T.dengeli} kredi.${P?" Bu paket yaklaşık "+Math.floor((P.credits+P.bonus)/Math.max(1,T.dengeli))+" dengeli üretim eder.":""} Krediler süresizdir.</p>
   ${none?html`<div class="bc-note">Ödeme henüz açılmadı. Talep oluşturmak ücret veya kredi yüklemesi başlatmaz.</div><div class="bc-acts"><span style=${{flex:1}}></span><button class="btn s" disabled=${!P} onClick=${legacy}>Talep oluştur</button></div>`
   :html`<div class="bc-m" role="radiogroup" aria-label="Ödeme yöntemi">
     <button type="button" role="radio" aria-checked=${method==="card"} class=${method==="card"?"on":""} disabled=${!b.methods.card} onClick=${()=>setMethod("card")}><${Icon} n="card" s=${17}/><span><b>Kart ile öde</b><small>${b.methods.card?"Anında yüklenir · Stripe güvencesi":"Şu an kapalı"}</small></span></button>
     <button type="button" role="radio" aria-checked=${method==="havale"} class=${method==="havale"?"on":""} disabled=${!b.methods.havale} onClick=${()=>setMethod("havale")}><${Icon} n="wallet" s=${17}/><span><b>Havale / EFT</b><small>${b.methods.havale?"Onaydan sonra yüklenir":"Şu an kapalı"}</small></span></button></div>
    <label class="gm-auth-consent" style=${{marginTop:10}}><input type="checkbox" aria-label="Mesafeli satış ve dijital teslimat koşullarını onaylıyorum" checked=${payOk} onChange=${e=>setPayOk(e.target.checked)}/><span>KDV dahil tek seferlik dijital kredi teslimatını, <a href="yasal/#mesafeli-satis" target="_blank" rel="noopener">Mesafeli Satış ve İade Koşullarını</a> ile <a href="yasal/#kullanim-kosullari" target="_blank" rel="noopener">Kullanım Koşullarını</a> okudum ve onaylıyorum.</span></label>
    <div class="bc-acts"><span class="bc-safe"><${Icon} n="lock" s=${13}/> ${method==="card"?"Kart bilgin Gitmapp’e gelmez; Visa/Mastercard/Amex dahil tüm uluslararası kartlar Stripe güvencesiyle TRY olarak ödenir.":"IBAN ve açıklama kodu bir sonraki adımda."}</span><span style=${{flex:1}}></span>
     <button class="btn s bc-pay" disabled=${busy||!P||!method||!payOk} onClick=${pay}>${busy?"Hazırlanıyor…":P?tlK(P.price)+" öde":"Paket seç"}</button></div>`}`};
 return html`<${UiDialog} label="Kredi yükle" width="720px" close=${close}><div class="bc">
  <div class="bc-h"><div><b>Kredi yükle</b>${b&&b.balance!=null&&html`<small>Bakiyen: <${Icon} n="gem" s=${12}/> ${b.balance} kredi${b.month?" · bu ay "+b.month+" harcandı":""}</small>`}</div><button class="ib" aria-label="Kapat" onClick=${close}><${Icon} n="x" s=${16}/></button></div>
  ${body()}</div><//>`;
}
// v9.33 — Davet et · QR kodum ve ücretsiz plan sınırı penceresi
function InviteDialog({close,toast,reason}){
 const [d,setD]=useState(null),[err,setErr]=useState("");
 useEffect(()=>{api("GET","/api/me/invite").then(setD).catch(e=>setErr(e.message))},[]);
 const limit=reason==="free_limit";
 const share=async()=>{if(!d)return;const text="Gitmapp ile fikrini uygulamaya dönüştür. Bu bağlantıyla kaydol, "+d.inviteCredits+" kredi hediye:";try{if(navigator.share){await navigator.share({title:"Gitmapp daveti",text,url:d.url});return}}catch(e){if(e.name==="AbortError")return}copyTxt(d.url,toast)};
 const P=d&&d.plan;
 return html`<${UiDialog} label=${limit?"Ücretsiz plan doldu":"Davet et"} width="520px" close=${close}><div class="bc">
  <div class="bc-h"><div><b>${limit?"Ücretsiz plan doldu":"Davet et, kredi kazan"}</b><small>${limit?"Devam etmek için bir seçenek seç.":"QR kodunu göster ya da bağlantını paylaş."}</small></div><button class="ib" aria-label="Kapat" onClick=${close}><${Icon} n="x" s=${16}/></button></div>
  ${err?html`<p class="bc-err">${err}</p>`:!d?html`<div class="bc-ret"><span class="ccspin"></span></div>`:html`
   ${limit&&html`<p class="bc-lead">Ücretsiz planda en fazla <b>${P.appLimit}</b> proje kaydedebilirsin. Kredi paketi ya da Gitmapp Pro aldığında sınır kalkar. Kullanmadığın bir projeyi silerek de yer açabilirsin.</p>
    <div class="bc-acts" style=${{marginBottom:14}}><button class="btn s" onClick=${()=>{close();dispatchEvent(new Event("gm:buy"))}}><${Icon} n="gem" s=${14}/> Kredi paketi al</button><button class="btn g s" onClick=${()=>{close();dispatchEvent(new Event("gm:buy-pro"))}}><${Icon} n="sparkles" s=${14}/> Gitmapp Pro</button><button class="btn g s" onClick=${()=>{close();location.hash="uygulamalarim"}}><${Icon} n="trash" s=${14}/> Projelerimi yönet</button></div>
    <p class="bc-use">Ya da arkadaşlarını davet et: her biri ilk uygulamasını yayınlayınca sana ${d.refCredits} kredi.</p>`}
   <div style=${{display:"flex",gap:16,alignItems:"center",flexWrap:"wrap"}}>
    <div style=${{background:"#fff",borderRadius:12,padding:8,width:176,height:176,flex:"none"}} dangerouslySetInnerHTML=${{__html:d.qrSvg.replace(/width="\d+" height="\d+"/,'width="160" height="160"')}}></div>
    <div style=${{flex:"1 1 200px",minWidth:0}}>
     <p class="bc-lead" style=${{marginTop:0}}>Arkadaşın bu QR kodu okutup kayıt olunca <b>${d.inviteCredits} kredi</b> hediye alır: asistanını kurar ve ilk uygulamalarını yapar. İlk uygulamasını yayınlayınca sen <b>${d.refCredits} kredi</b> kazanırsın.</p>
     <div class="bc-hbox"><div class="bc-hr"><span>Bağlantın</span><b style=${{overflowWrap:"anywhere",fontSize:12.5}}>${d.url}</b><button type="button" class="ib sm" aria-label="Davet bağlantısını kopyala" onClick=${()=>copyTxt(d.url,toast)}><${Icon} n="copy" s=${14}/></button></div></div>
    </div>
   </div>
   <div class="crp-grid" style=${{marginTop:14,gridTemplateColumns:"repeat(3,minmax(0,1fr))"}}>${[["Davet ettiğin",d.invited],["Yayın yapan",d.rewarded],["Kazandığın kredi",d.earned]].map(([l,v])=>html`<div key=${l}><small>${l}</small><b>${v}</b></div>`)}</div>
   ${P&&P.appLimit!=null&&!limit&&html`<p class="bc-use"><${Icon} n="zap" s=${13}/> Ücretsiz plan: ${P.apps}/${P.appLimit} proje kullanıldı.</p>`}
   <div class="bc-acts"><span style=${{flex:1}}></span><button class="btn g s" onClick=${()=>copyTxt(d.url,toast)}><${Icon} n="copy" s=${14}/> Kopyala</button><button class="btn s" onClick=${share}><${Icon} n="gift" s=${14}/> Paylaş</button></div>`}
 </div><//>`;
}
function BillingHistory({toast}){
 const [b,setB]=useState(null),[tab,setTab]=useState("pay");
 const load=()=>api("GET","/api/billing").then(setB).catch(()=>setB({payments:[],log:[]}));
 useEffect(()=>{load();const h=()=>load();addEventListener("gm:credits",h);addEventListener("gm:pro-updated",h);return()=>{removeEventListener("gm:credits",h);removeEventListener("gm:pro-updated",h)}},[]);
 const openReceipt=p=>{
  const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"})[c]);
  const itemDesc=(p.productType==="pro_license"?"Gitmapp Pro · ":"")+safe(p.credits)+" kredi";
  const doc='<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Gitmapp Ödeme Makbuzu · '+safe(p.id)+'</title><style>body{font:14px/1.6 system-ui,sans-serif;max-width:620px;margin:32px auto;padding:0 18px;color:#0f172a}h1{font-size:20px;margin:0 0 8px}table{width:100%;border-collapse:collapse;margin:16px 0}td,th{border:1px solid #cbd5e1;padding:8px 10px;text-align:left}th{background:#f8fafc;width:40%}small{color:#475569}@media print{button{display:none}}</style></head><body><h1>Gitmapp Dijital Ödeme Makbuzu</h1><p><small>Gitmapp Teknoloji / App Studio · gitmapp.com · destek@gitmapp.com</small></p><table><tr><th>Ödeme Kodu</th><td>'+safe(p.id)+'</td></tr><tr><th>Tarih</th><td>'+safe(trDate(p.created))+'</td></tr><tr><th>Ürün / Kredi</th><td>'+itemDesc+'</td></tr><tr><th>Ödenen Tutar (KDV dahil)</th><td>'+safe(fmtMoney(p.amount,p.currency))+'</td></tr><tr><th>Ödeme Yöntemi</th><td>'+safe(p.method==="stripe"?"Kart (Stripe)":"Havale / EFT")+'</td></tr><tr><th>Durum</th><td>Ödendi</td></tr></table><p><small>Bu belge dijital teslimat kayıt makbuzudur. Resmi e-Fatura talepleri için faturan@gitmapp.com adresine ödeme kodunu iletebilirsiniz.</small></p><button onclick="window.print()">Yazdır / PDF Kaydet</button></body></html>';
  const url=URL.createObjectURL(new Blob([doc],{type:"text/html;charset=utf-8"}));
  const w=window.open(url,"_blank","width=720,height=640");
  if(w){try{w.opener=null}catch{}}else{toast&&toast("Açılır pencere engellendi")}
  setTimeout(()=>URL.revokeObjectURL(url),60000);
 };
 if(!b)return null;
 return html`<div class="box bc-hist"><div class="bc-ht"><b>Kredi ve Pro ödeme geçmişi</b><div class="seg" role="tablist"><button class=${tab==="pay"?"on":""} onClick=${()=>setTab("pay")}>Ödemelerim</button><button class=${tab==="log"?"on":""} onClick=${()=>setTab("log")}>Kredi hareketleri</button></div></div>
  ${tab==="pay"?(b.payments.length?html`<div class="adm-table"><table><thead><tr><th>Kod</th><th>Tarih</th><th>Ürün / Kredi</th><th>Tutar</th><th>Yöntem</th><th>Durum</th><th></th></tr></thead><tbody>${b.payments.map(p=>html`<tr key=${p.id}><td><code>${p.id}</code></td><td>${trDate(p.created)}</td><td>${p.productType==="pro_license"?"Gitmapp Pro · ":""}${p.credits} kredi</td><td>${fmtMoney(p.amount,p.currency)}</td><td>${p.method==="stripe"?"Kart":"Havale"}</td><td>${payChip(p)}</td>
    <td>${p.status==="pending"&&html`<button class="btn g s" onClick=${async()=>{try{await api("POST","/api/billing/payments/"+p.id+"/"+(p.method==="stripe"?"verify":"cancel"));load();creditsSync()}catch(e){toast(e.message)}}}>${p.method==="stripe"?"Kontrol et":"İptal"}</button>`}${p.status==="paid"&&html`<button type="button" class="btn g s" onClick=${()=>openReceipt(p)}>Makbuz</button>`}</td></tr>`)}</tbody></table></div>`:html`<p class="bc-empty">Henüz ödeme yok.</p>`)
  :html`<div class="adm-table"><table><thead><tr><th>Tarih</th><th>Açıklama</th><th style=${{textAlign:"right"}}>Kredi</th></tr></thead><tbody>${b.log.map((l,i)=>html`<tr key=${i}><td>${trDate(l.created)}</td><td>${creditReason(l.reason)}</td><td class=${"bc-amt "+(l.amount<0?"neg":"pos")}>${l.amount>0?"+":""}${l.amount}</td></tr>`)}</tbody></table></div>`}</div>`;
}
const trDate=s=>{try{return new Date(String(s).replace(" ","T")+"Z").toLocaleString("tr-TR",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"})}catch(e){return s}};
const creditReason=r=>{r=String(r||"");const m=r.match(/^(build|update|plan|review|todos|design|copilot|rehber|proto|convert)[:]?(.*)$/);if(m)return ({build:"Uygulama üretimi",update:"Düzenleme",plan:"Plan",review:"Kontrol",todos:"Ajan listesi",design:"Tasarım",copilot:"Asistan",rehber:"Rehber",proto:"Prototip",convert:"GitHub dönüştürme"}[m[1]]||m[1])+(m[2]?" · "+m[2].replace(/^:/,""):"");return r};
function AdminBilling({toast}){
 const [admTab,setAdmTab]=useState("pay");
 const [st,setSt]=useState(""),[term,setTerm]=useState("");const request=useRemoteData("/api/admin/billing?status="+st+"&q="+encodeURIComponent(term));const d=request.data;
 const [packs,setPacks]=useState(null),[busy,setBusy]=useState("");
 useEffect(()=>{if(d&&!packs)setPacks(d.packs.filter(p=>p.active).map(p=>({...p,price:p.price/100})))},[d]);
 const call=async(key,fn,msg)=>{setBusy(key);try{await fn();msg&&toast(msg);request.refresh()}catch(e){toast(e.message)}finally{setBusy("")}};
 if(!d)return html`<${LoadState} request=${request}/>`;
 const S=d.settings,X=d.stats;
 const saveSettings=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget));const body={};
  for(const k of ["iban","accountName","bank"])if(k in f)body[k]=f[k];
  for(const k of ["signupCredits","refCredits"])if(k in f)body[k]=+f[k];
  if("hizli" in f)body.tiers={hizli:+f.hizli,dengeli:+f.dengeli,guclu:+f.guclu};
  for(const k of ["stripeSecret","stripeWebhook"])if(f[k])body[k]=f[k];
  if(e.currentTarget.dataset.toggles){body.card=!!f.card;body.havale=!!f.havale}
  call("s",()=>api("POST","/api/admin/billing/settings",body).then(()=>{e.target.querySelectorAll('input[type=password]').forEach(i=>i.value="")}),"Kaydedildi")};
 const setP=(i,k,v)=>setPacks(ps=>ps.map((p,j)=>j===i?{...p,[k]:v}:k==="popular"&&v?{...p,popular:false}:p));
 const confirm1=p=>{const ref=prompt(p.id+" · "+fmtMoney(p.amount,p.currency)+" havalesini onayla.\nDekont/banka referansı (isteğe bağlı):","");if(ref===null)return;call(p.id,()=>api("POST","/api/admin/billing/payments/"+p.id+"/confirm",{reference:ref}),p.credits+" kredi yüklendi")};
 const refund=p=>{if(!confirm(p.id+" iade edilsin mi? Kullanıcının bakiyesinden "+p.credits+" kredi geri alınır"+(p.method==="stripe"?" ve tutar Stripe üzerinden kartına iade edilir.":".")))return;call(p.id,()=>api("POST","/api/admin/billing/payments/"+p.id+"/refund",{}),"İade edildi")};
 const box=(l,v,s)=>html`<div class="box" key=${l}><span>${l}</span><strong>${v}</strong>${s&&html`<small>${s}</small>`}</div>`;
 return html`<section class="cost-panel bc-adm"><div class="adm-row" style=${{gap:10,flexWrap:"wrap"}}><h1>Kredi ve ödemeler</h1>
   <div class="seg" role="tablist" aria-label="Ödeme yönetimi sekmeleri">
    <button type="button" role="tab" aria-selected=${admTab==="pay"} class=${admTab==="pay"?"on":""} onClick=${()=>setAdmTab("pay")}>Kredi ve Ödemeler</button>
    <button type="button" role="tab" aria-selected=${admTab==="pro"} class=${admTab==="pro"?"on":""} onClick=${()=>setAdmTab("pro")}>$199 Pro ve Mağaza Yayını</button>
   </div>
  </div>
  ${admTab==="pro"?(window.__gmAdminStoreLaunchPanel?html`<${window.__gmAdminStoreLaunchPanel} billingData=${d} onRefreshBilling=${request.refresh}/>`:html`<p>Store yönetim paneli yüklenemedi.</p>`):html`
  <div class="adm-stats">${box("Bu ay gelir",tlK(X.month.a),X.month.n+" ödeme · "+X.month.c+" kredi")}${box("Toplam gelir",tlK(X.all.a),X.all.n+" ödeme")}${box("Bekleyen",X.pending.n,X.notified?X.notified+" kişi ödedim dedi":"")}${box("Bu ay harcanan kredi",X.usedMonth.toLocaleString("tr-TR"),"kullanıcılarda "+X.balance.toLocaleString("tr-TR")+" kredi")}</div>
  <div class="box"><div class="bc-ht"><h3>Ödemeler</h3><div class="seg">${[["","Tümü"],["pending","Bekleyen"],["paid","Ödendi"],["refunded","İade"],["cancelled","İptal"]].map(([k,l])=>html`<button key=${k} class=${st===k?"on":""} onClick=${()=>setSt(k)}>${l}</button>`)}</div><input class="in" aria-label="Ödemelerde ara" placeholder="E-posta ya da kod ara" value=${term} onInput=${e=>setTerm(e.target.value)} style=${{maxWidth:220}}/></div>
   ${d.rows.length?html`<div class="adm-table"><table><thead><tr>${["Kod","Kullanıcı","Ürün / Kredi","Tutar","Yöntem","Durum","Tarih",""].map(x=>html`<th key=${x}>${x}</th>`)}</tr></thead><tbody>${d.rows.map(p=>html`<tr key=${p.id} class=${p.status==="pending"&&p.notified?"bc-hot":""}><td><code>${p.id}</code>${p.reference&&p.reference!==p.id&&html`<small class="bc-ref">${p.reference}</small>`}</td><td>${p.name||""}<small>${p.email||"silinmiş hesap"}</small></td><td>${p.productType==="pro_license"?"Gitmapp Pro · ":""}${p.credits}</td><td>${fmtMoney(p.amount,p.currency)}</td><td>${p.method==="stripe"?"Kart":"Havale"}</td><td>${payChip(p)}</td><td>${trDate(p.created)}</td>
    <td class="bc-ta">${p.status==="pending"&&p.method==="havale"&&html`<button class="btn s" disabled=${busy===p.id} onClick=${()=>confirm1(p)}>Onayla</button>`}${p.status==="pending"&&p.method==="stripe"&&html`<button class="btn g s" disabled=${busy===p.id} onClick=${()=>call(p.id,()=>api("POST","/api/admin/billing/payments/"+p.id+"/verify"),"Stripe'tan kontrol edildi")}>Doğrula</button>`}${p.status==="pending"&&html`<button class="btn g s" disabled=${busy===p.id} onClick=${()=>call(p.id,()=>api("POST","/api/admin/billing/payments/"+p.id+"/cancel"),"İptal edildi")}>İptal</button>`}${p.status==="paid"&&html`<button class="btn g s" disabled=${busy===p.id} onClick=${()=>refund(p)}>İade</button>`}</td></tr>`)}</tbody></table></div>`:html`<p>Kayıt yok.</p>`}</div>
  <div class="box"><h3>Kredi paketleri</h3><p>Fiyatlar TL; bonus kredi pakete eklenir. Kaldırılan paket eski ödemeler için gizlenir, silinmez.</p>
   ${packs&&html`<div class="bc-pe">${packs.map((p,i)=>html`<div class="bc-pr" key=${i}><label>Ad<input class="in" value=${p.label} onInput=${e=>setP(i,"label",e.target.value)}/></label><label>Kredi<input class="in" type="number" min="1" value=${p.credits} onInput=${e=>setP(i,"credits",e.target.value)}/></label><label>Bonus<input class="in" type="number" min="0" value=${p.bonus} onInput=${e=>setP(i,"bonus",e.target.value)}/></label><label>Fiyat (₺)<input class="in" type="number" min="10" step="0.01" value=${p.price} onInput=${e=>setP(i,"price",e.target.value)}/></label><label class="bc-ck"><input type="checkbox" checked=${!!p.popular} onChange=${e=>setP(i,"popular",e.target.checked)}/> Öne çıkar</label><button class="ib" title="Kaldır" disabled=${packs.length<2} onClick=${()=>setPacks(ps=>ps.filter((_,j)=>j!==i))}><${Icon} n="trash" s=${15}/></button></div>`)}</div>
   <div class="bc-acts"><button class="btn g s" disabled=${packs.length>=8} onClick=${()=>setPacks(ps=>[...ps,{label:"",credits:500,bonus:0,price:599,popular:false}])}><${Icon} n="plus" s=${14}/> Paket ekle</button><span style=${{flex:1}}></span><button class="btn s" disabled=${busy==="p"} onClick=${()=>call("p",()=>api("POST","/api/admin/billing/packs",{packs}).then(j=>setPacks(j.packs.filter(p=>p.active).map(p=>({...p,price:p.price/100})))),"Paketler kaydedildi")}>Paketleri kaydet</button></div>`}</div>
  <div class="bc-cols">
   <form class="box" onSubmit=${saveSettings}><h3>Kredi kuralları</h3><p>İşlem başına düşen kredi model sınıfına göre. Plan işlemleri bunun üçte biri.</p>
    <div class="bc-grid"><label>Hoş geldin kredisi<input class="in" name="signupCredits" type="number" min="0" defaultValue=${S.signupCredits}/></label><label>Davet bonusu<input class="in" name="refCredits" type="number" min="0" defaultValue=${S.refCredits}/></label>
    <label>Hızlı model<input class="in" name="hizli" type="number" min="0" defaultValue=${S.tiers.hizli}/></label><label>Dengeli model<input class="in" name="dengeli" type="number" min="0" defaultValue=${S.tiers.dengeli}/></label><label>Güçlü model<input class="in" name="guclu" type="number" min="0" defaultValue=${S.tiers.guclu}/></label></div><button class="btn s" disabled=${busy==="s"}>Kaydet</button></form>
   <form class="box" onSubmit=${saveSettings}><h3>Havale / EFT</h3><p>Kullanıcı bu hesaba ödeme koda göre yapar; sen yukarıdan onaylarsın.</p>
    <div class="bc-grid"><label class="w2">IBAN<input class="in" name="iban" defaultValue=${S.iban} placeholder="TR00 0000 0000 0000 0000 0000 00"/></label><label>Alıcı adı<input class="in" name="accountName" defaultValue=${S.accountName}/></label><label>Banka<input class="in" name="bank" defaultValue=${S.bank}/></label></div><button class="btn s" disabled=${busy==="s"}>Kaydet</button></form>
  </div>
  <form class="box" data-toggles="1" onSubmit=${saveSettings}><h3>Stripe (kart ile ödeme) <span class=${"bc-st "+(S.stripe.secret?"ok":"n")}>${S.stripe.secret?(S.stripe.mode==="live"?"Canlı":"Test modu")+" · …"+S.stripe.last4:"Bağlı değil"}</span></h3>
   <ol class="bc-steps"><li>dashboard.stripe.com › Developers › API keys sayfasından <b>Secret key</b>'i kopyala (önce test anahtarıyla dene: sk_test_…).</li><li>Developers › Webhooks › Add endpoint: adres <code>${S.stripe.webhookUrl}</code> <button type="button" class="ib sm" title="Kopyala" onClick=${()=>copyTxt(S.stripe.webhookUrl,toast)}><${Icon} n="copy" s=${13}/></button>, olaylar <code>checkout.session.completed</code>, <code>checkout.session.async_payment_succeeded</code>, <code>checkout.session.expired</code>.</li><li>Webhook'un <b>Signing secret</b>'ını (whsec_…) aşağıya gir. Webhook olmasa da ödeme, kullanıcı geri döndüğünde doğrulanır.</li></ol>
   <div class="bc-grid"><label class="w2">Secret key${S.stripe.secretFromEnv?" (sunucu ortamından)":""}<input class="in" type="password" name="stripeSecret" autocomplete="off" placeholder=${S.stripe.secret?"kayıtlı · değiştirmek için yaz":"sk_test_…"}/></label><label class="w2">Webhook signing secret<input class="in" type="password" name="stripeWebhook" autocomplete="off" placeholder=${S.stripe.webhook?"kayıtlı · değiştirmek için yaz":"whsec_…"}/></label>
    <label class="bc-ck"><input type="checkbox" name="card" defaultChecked=${S.card}/> Kart ile ödeme açık</label><label class="bc-ck"><input type="checkbox" name="havale" defaultChecked=${S.havale}/> Havale/EFT açık</label></div>
   <div class="bc-acts"><button type="button" class="btn g s" disabled=${!S.stripe.secret||busy==="t"} onClick=${()=>call("t",()=>api("POST","/api/admin/billing/stripe-test").then(j=>toast("Stripe bağlantısı çalışıyor ("+(j.mode==="live"?"canlı":"test")+")")))}>Bağlantıyı test et</button><span style=${{flex:1}}></span><button class="btn s" disabled=${busy==="s"}>Kaydet</button></div></form>`}
 </section>`;
}
/* ================= v5.60 — MÜŞTERİ AVI: Haritalar → analiz → teklif dizisi → yanıt → ödeme → teslim ================= */
const MA_STAGE_C={yeni:"#64748b",analiz:"#06b6d4",gonderildi:"#3b82f6",yanitladi:"#f59e0b",ilgili:"#f59e0b",odeme:"#eab308",odendi:"#22c55e",teslim:"#10b981",sessiz:"#6b7280",ret:"#ef4444",cikis:"#ef4444"};
const MA_INTENT={ilgili:"İlgileniyor",sonra:"Sonra",ret:"İlgilenmiyor",soru:"Soru",out:"Dizi",cevap:"Cevap"};
const maChip=(l)=>html`<span class="ma-chip" style=${{["--c"]:MA_STAGE_C[l.stage]||"#64748b"}}>${l.stageTr}</span>`;
function AdminOutreach({toast}){
 const [tab,setTab]=useState("panel"),[st,setSt]=useState(""),[term,setTerm]=useState(""),[busy,setBusy]=useState(""),[sel,setSel]=useState([]),[open,setOpen]=useState(null),[research,setResearch]=useState(null);
 const request=useRemoteData("/api/admin/outreach?stage="+st+"&q="+encodeURIComponent(term));const d=request.data;
 const call=async(key,fn,msg)=>{setBusy(key);try{const r=await fn();msg&&toast(typeof msg==="function"?msg(r):msg);request.refresh();return r}catch(e){toast(e.message)}finally{setBusy("")}};
 if(!d)return html`<${LoadState} request=${request}/>`;
 const S=d.settings,F=d.funnel,R=research||d.research;
 const n=k=>F[k]||0,total=Object.values(F).reduce((a,b)=>a+b,0);
 const setup=[["Google Places API anahtarı",S.places,"ayar"],["E-posta gönderimi",S.mail,"eposta"],["Ödeme (kart ya da havale)",S.card||S.havale,"odemeler"],["Gelen yanıt bağlantısı (webhook)",!!S.inboundUrl,"ayar"],["Gönderen ve firma bilgisi (yasal zorunluluk)",!!(S.company&&S.address),"ayar"]];
 const search=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget));call("ara",()=>api("POST","/api/admin/outreach/search",f),r=>r.added+" yeni aday eklendi"+(r.dup?" · "+r.dup+" zaten listedeydi":"")).then(()=>setTab("adaylar"))};
 const saveS=(e,extra={})=>{e&&e.preventDefault();const f=e?Object.fromEntries(new FormData(e.currentTarget)):{};const body={...f,...extra};if(e&&e.currentTarget.dataset.toggles){body.autoSend=!!f.autoSend;body.autoReply=!!f.autoReply}if(body.dailyLimit)body.dailyLimit=+body.dailyLimit;return call("s",()=>api("POST","/api/admin/outreach/settings",body).then(()=>{e&&e.target.querySelectorAll('input[type=password]').forEach(i=>i.value="")}),"Kaydedildi")};
 const TABS=[["panel","Panel"],["sektor","Sektör araştırması"],["adaylar","Adaylar · "+total],["dizi","Dizi ve şablonlar"],["ayar","Ayarlar"]];
 return html`<section class="cost-panel bc-adm ma"><div class="adm-row"><h1>Müşteri Avı</h1></div>
  <p class="sub">Google Haritalar'dan işletme bul, sitesini tarayıp analiz et, kişisel teklif dizisini gönder; gelen yanıta otomatik cevap ver, ödeme alınca iş Siparişler'e (yapım → yayın → App Store / Google Play) düşsün.</p>
  <div class="seg ma-tabs">${TABS.map(([k,l])=>html`<button key=${k} class=${tab===k?"on":""} onClick=${()=>setTab(k)}>${l}</button>`)}</div>
  ${tab==="panel"&&html`
   <div class="adm-stats">${[["Aday",total,n("yeni")+" analiz bekliyor"],["Dizide",n("gonderildi"),"bugün "+d.sentToday+"/"+S.dailyLimit+" e-posta"],["Yanıt",n("yanitladi")+n("ilgili")+n("odeme"),d.drafts?d.drafts+" cevap onay bekliyor":"taslak yok"],["Kazanç",tlK(d.revenue.a),d.revenue.n+" ödeme"]].map(([l,v,s])=>html`<div class="box" key=${l}><span>${l}</span><strong>${v}</strong><small>${s}</small></div>`)}</div>
   <div class="box"><h3>Satış hunisi</h3><div class="ma-funnel">${["yeni","analiz","gonderildi","yanitladi","ilgili","odeme","odendi","teslim","sessiz","ret","cikis"].map(k=>html`<button key=${k} class="ma-fs" style=${{["--c"]:MA_STAGE_C[k]}} onClick=${()=>{setSt(k);setTab("adaylar")}}><b>${n(k)}</b><span>${d.stages[k]}</span></button>`)}</div></div>
   <div class="bc-cols"><div class="box"><h3>Kurulum</h3><ul class="ma-check">${setup.map(([l,ok,go])=>html`<li key=${l} class=${ok?"ok":""}><${Icon} n=${ok?"check":"alert"} s=${14}/> ${l}${!ok&&html` <a href=${"#"+(go==="ayar"?"musteri-avi":go)} onClick=${ev=>{if(go==="ayar"){ev.preventDefault();setTab("ayar")}}}>ayarla</a>`}</li>`)}</ul>
    <p class="ma-note">Otomatik dizi: <b>${S.autoSend?"açık":"kapalı"}</b> · Otomatik cevap: <b>${S.autoReply?"açık":"kapalı (cevaplar onayına düşer)"}</b></p>
    <button class="btn g s" disabled=${busy==="tick"} onClick=${()=>call("tick",()=>api("POST","/api/admin/outreach/tick"),"Zamanı gelen adımlar işlendi")}><${Icon} n="refresh" s=${14}/> Diziyi şimdi çalıştır</button></div>
    <div class="box"><h3>Nasıl çalışır?</h3><ol class="ma-flow"><li><b>Sektör seç:</b> şehirdeki iş kollarını tarayıp sitesi olmayan / zayıf olanların oranına göre fırsat puanı çıkarır.</li><li><b>Aday bul:</b> Google Places'tan işletme adı, telefon, site, puan ve yorum sayısı gelir.</li><li><b>Analiz:</b> site taranır; mobil uyum, https, hız, eski telif yılı, online randevu/WhatsApp eksikleri ölçülür, yapay zekâ işletmeye özel 3 sorun ve uygulama fikri yazar, e-posta adresi siteden bulunur.</li><li><b>Teklif dizisi:</b> 10 adımlı kişisel e-posta (demo şablon bağlantısıyla) aralıklarla gider; yanıt gelince dizi durur.</li><li><b>Yanıt:</b> niyet okunur: ilgileniyor → paketler ve ödeme bağlantısı, sonra → 14 gün sonra tekrar, hayır → listeden çıkar.</li><li><b>Ödeme ve teslim:</b> kart ya da havale ile ödenince Siparişler'e düşer; yapım, alan adı, yayın ve mağaza teslimi oradan ilerler.</li></ol></div></div>`}
  ${tab==="sektor"&&html`<div class="box"><h3>Hangi iş kolu için uygulama yapmalı?</h3><p>Her sektörde ilk 20 işletmeye bakar: sitesi olmayanların oranı, ortalama yorum sayısı (müşteri trafiği) ve puan. Puan yüksekse o sektör daha çok satış fırsatı demek. Her sektör bir Places araması harcar.</p>
   <form class="ma-row" onSubmit=${e=>{e.preventDefault();const city=new FormData(e.currentTarget).get("city");call("r",()=>api("POST","/api/admin/outreach/research",{city}).then(setResearch),"Araştırma tamamlandı")}}><input aria-label="Şehir veya ilçe" class="in" name="city" defaultValue=${S.city} placeholder="Şehir ya da ilçe (ör. Kadıköy İstanbul)"/><button class="btn s" disabled=${busy==="r"||!S.places}>${busy==="r"?"Araştırılıyor…":"Sektörleri araştır"}</button></form>
   ${!S.places&&html`<p class="ma-note">Önce Ayarlar'dan Google Places API anahtarını gir.</p>`}
   ${R&&html`<p class="ma-note">${R.city} · ${new Date(R.at).toLocaleString("tr-TR",{dateStyle:"medium",timeStyle:"short"})}</p><div class="adm-table"><table><thead><tr>${["Sektör","Fırsat","İşletme","Sitesi yok","Ort. yorum","Puan","Önerilecek uygulama",""].map(x=>html`<th key=${x}>${x}</th>`)}</tr></thead><tbody>${R.rows.map(r=>html`<tr key=${r.id}><td><b>${r.ad}</b></td><td><span class="ma-score" style=${{["--p"]:r.score+"%"}}>${r.score}</span></td><td>${r.n}</td><td>${r.noSite}</td><td>${r.reviews}</td><td>${r.rating||"–"}</td><td><small>${r.app}</small><a class="ma-demo" href=${"templates/"+r.tpl+".html"} target="_blank" rel="noopener">demo şablon</a></td><td><button class="btn s" disabled=${busy==="ara"} onClick=${()=>call("ara",()=>api("POST","/api/admin/outreach/search",{sector:r.id,city:R.city}),x=>x.added+" aday eklendi").then(()=>{setSt("");setTab("adaylar")})}>Aday bul</button></td></tr>`)}</tbody></table></div>`}</div>`}
  ${tab==="adaylar"&&html`
   <form class="box ma-row" onSubmit=${search}><select aria-label="Sektör" class="in" name="sector">${d.sectors.map(s=>html`<option key=${s.id} value=${s.id}>${s.ad}</option>`)}</select><input aria-label="Şehir" class="in" name="city" defaultValue=${S.city} placeholder="Şehir"/><input aria-label="Serbest arama" class="in" name="query" placeholder="ya da serbest arama: “Moda'da kahvaltı”"/><select aria-label="Sayfa sayısı" class="in" name="pages"><option value="1">20 sonuç</option><option value="2">40 sonuç</option><option value="3">60 sonuç</option></select><button class="btn s" disabled=${busy==="ara"||!S.places}><${Icon} n="search" s=${14}/> Haritalarda ara</button></form>
   <div class="box"><div class="bc-ht"><div class="seg">${[["","Tümü"],["yeni","Yeni"],["analiz","Analizli"],["gonderildi","Dizide"],["odeme","Ödeme"],["odendi","Ödendi"]].map(([k,l])=>html`<button key=${k} class=${st===k?"on":""} onClick=${()=>setSt(k)}>${l}</button>`)}</div><input aria-label="Ad, şehir veya e-posta ara" class="in" placeholder="Ad, şehir, e-posta" value=${term} onInput=${e=>setTerm(e.target.value)} style=${{maxWidth:200}}/><span style=${{flex:1}}></span>
    ${n("yeni")>0&&html`<button class="btn g s" disabled=${busy==="b"} onClick=${()=>call("b",()=>api("POST","/api/admin/outreach/audit-batch"),r=>r.done+" site analiz edildi"+(r.left?" · "+r.left+" kaldı":""))}>${busy==="b"?"Analiz ediliyor…":"Yeni adayları analiz et (10)"}</button>`}
    <button class="btn s" disabled=${!sel.length||busy==="go"} onClick=${()=>call("go",()=>api("POST","/api/admin/outreach/start",{ids:sel}),r=>r.sent+" işletmeye ilk e-posta gitti"+(r.errors.length?" · "+r.errors.join(" · "):"")).then(()=>setSel([]))}><${Icon} n="send" s=${14}/> Seçilenleri diziye al (${sel.length})</button></div>
    ${d.rows.length?html`<div class="adm-table"><table><thead><tr><th><input type="checkbox" aria-label="Tümünü seç" checked=${sel.length&&sel.length===d.rows.filter(r=>r.email&&!r.step).length} onChange=${e=>setSel(e.target.checked?d.rows.filter(r=>r.email&&!r.step&&!r.opt_out).map(r=>r.id):[])}/></th>${["İşletme","Puan","Site","İletişim","Fırsat","Aşama"].map(x=>html`<th key=${x}>${x}</th>`)}</tr></thead><tbody>${d.rows.map(l=>html`<tr key=${l.id} class="ma-tr" onClick=${()=>setOpen(l.id)}>
     <td onClick=${e=>e.stopPropagation()}><input type="checkbox" aria-label=${l.name+" seç"} disabled=${!l.email||l.step>0||l.opt_out} checked=${sel.includes(l.id)} onChange=${e=>setSel(s=>e.target.checked?[...s,l.id]:s.filter(x=>x!==l.id))}/></td>
     <td><b>${l.name}</b><small>${l.sectorTr} · ${l.city}</small></td><td>${l.rating?"⭐ "+l.rating:"–"}<small>${l.reviews} yorum</small></td>
     <td>${l.website?html`<a href=${l.website} target="_blank" rel="noopener noreferrer" onClick=${e=>e.stopPropagation()}>${l.website.replace(/^https?:\/\/(www\.)?/,"").slice(0,26)}</a>`:html`<span class="ma-warn">Sitesi yok</span>`}</td>
     <td>${l.email||html`<span class="ma-mut">e-posta yok</span>`}<small>${l.phone||""}</small></td><td>${l.stage==="yeni"?"–":html`<span class="ma-score" style=${{["--p"]:l.score+"%"}}>${l.score}</span>`}</td><td>${maChip(l)}${l.step>0&&html`<small>${l.step}/10 adım</small>`}</td></tr>`)}</tbody></table></div>`:html`<div class="empty">Henüz aday yok. Yukarıdan bir sektör seçip Haritalarda ara.</div>`}</div>`}
  ${tab==="dizi"&&html`<${MaSteps} S=${S} call=${call} busy=${busy}/>`}
  ${tab==="ayar"&&html`<div class="bc-cols">
   <form class="box" onSubmit=${saveS}><h3>Google Haritalar (Places API)</h3><ol class="bc-steps"><li>console.cloud.google.com › yeni proje › <b>Places API (New)</b>'ı etkinleştir.</li><li>APIs & Services › Credentials › <b>Create API key</b>; anahtarı yalnızca Places API ile sınırla.</li><li>Faturalandırmayı aç (Google her ay ücretsiz kullanım kotası verir; Text Search çağrısı başına ücretlendirilir).</li></ol>
    <div class="bc-grid"><label class="w2">API anahtarı${S.placesFromEnv?" (sunucu ortamından)":""}<input class="in" type="password" name="placesKey" autocomplete="off" placeholder=${S.places?"kayıtlı · …"+S.placesLast4:"AIza…"}/></label><label class="w2">Varsayılan şehir<input class="in" name="city" defaultValue=${S.city}/></label></div><button class="btn s" disabled=${busy==="s"}>Kaydet</button></form>
   <form class="box" data-toggles="1" onSubmit=${saveS}><h3>Gönderen ve otomasyon</h3>
    <div class="bc-grid"><label class="w2">İmza (ad · unvan)<input class="in" name="sender" defaultValue=${S.sender} placeholder="Nahit · Gitmapp"/></label><label class="w2">Firma unvanı<input class="in" name="company" defaultValue=${S.company}/></label><label class="w2">Firma adresi<input class="in" name="address" defaultValue=${S.address}/></label><label>Yanıt adresi<input class="in" name="replyTo" defaultValue=${S.replyTo} placeholder="satis@gitmapp.com"/></label><label>Günlük e-posta sınırı<input class="in" type="number" min="1" max="500" name="dailyLimit" defaultValue=${S.dailyLimit}/></label>
    <label class="bc-ck w2"><input type="checkbox" name="autoSend" defaultChecked=${S.autoSend}/> Dizinin sonraki adımlarını zamanı gelince otomatik gönder</label><label class="bc-ck w2"><input type="checkbox" name="autoReply" defaultChecked=${S.autoReply}/> Gelen yanıtlara onay beklemeden otomatik cevap ver</label></div><button class="btn s" disabled=${busy==="s"}>Kaydet</button></form>
   <div class="box"><h3>Gelen yanıtlar (webhook)</h3><p>İşletmenin e-posta cevabı bu adrese POST edilince (alanlar: <code>from</code>, <code>subject</code>, <code>text</code>) niyet okunur ve dizi ilerler. Hostinger Mail webhook'u, Resend Inbound, Cloudflare Email Worker ya da Zapier “yeni e-posta” tetikleyicisi kullanılabilir. Telefon/WhatsApp/Facebook'tan gelen cevabı aday kartındaki “Gelen yanıtı ekle” ile de girebilirsin.</p>
    ${S.inboundUrl?html`<div class="ma-row"><code class="ma-code">${S.inboundUrl}</code><button class="ib sm" title="Kopyala" onClick=${()=>copyTxt(S.inboundUrl,toast)}><${Icon} n="copy" s=${13}/></button></div>`:""}
    <button class="btn g s" onClick=${()=>saveS(null,{newInbound:true})}>${S.inboundUrl?"Yeni adres üret (eskisi çalışmaz)":"Webhook adresi oluştur"}</button></div>
   <div class="box"><h3>Yasal çerçeve</h3><ul class="ma-flow"><li>Veriler Google'ın resmî Places API'sinden alınır; Haritalar sayfası kazınmaz.</li><li>6563 sayılı Kanun gereği tacir/esnafa ön onaysız ileti gönderilebilir, ancak her iletide <b>firma unvanı, adres</b> ve <b>tek tıkla listeden çıkma</b> bağlantısı bulunur (otomatik eklenir); ret edenlere bir daha yazılmaz.</li><li>Ticari ileti gönderen olarak İYS kaydı ve KVKK aydınlatma metni gerekir.</li><li>Facebook/Instagram/WhatsApp'a otomatik toplu mesaj platform kurallarına aykırıdır; bu kanallar için hazır metin ve bağlantı verilir, gönderimi sen yaparsın.</li></ul></div></div>`}
  ${open&&html`<${MaLead} id=${open} close=${()=>{setOpen(null);request.refresh()}} toast=${toast} stages=${d.stages}/>`}
 </section>`;
}
function MaSteps({S,call,busy}){
 const [steps,setSteps]=useState(S.steps),[rep,setRep]=useState(S.replies),[packs,setPacks]=useState(S.packs.map(p=>({...p,fiyat:p.fiyat/100})));
 const up=(i,k,v)=>setSteps(s=>s.map((x,j)=>j===i?{...x,[k]:v}:x));
 const RL={ilgili:"“İlgileniyorum / fiyat?” yanıtına",sonra:"“Şimdi değil” yanıtına",ret:"“İlgilenmiyorum” yanıtına",odendi:"Ödeme alınınca"};
 return html`<div class="box"><h3>Fiyat paketleri</h3><p>Teklif sayfasında ve {{paketler}} alanında görünür.</p><div class="bc-pe">${packs.map((p,i)=>html`<div class="bc-pr" key=${i}><label>Paket<input class="in" value=${p.ad} onInput=${e=>setPacks(ps=>ps.map((x,j)=>j===i?{...x,ad:e.target.value}:x))}/></label><label>Fiyat (₺)<input class="in" type="number" min="100" value=${p.fiyat} onInput=${e=>setPacks(ps=>ps.map((x,j)=>j===i?{...x,fiyat:e.target.value}:x))}/></label><button class="ib sm" title="Kaldır" disabled=${packs.length<2} onClick=${()=>setPacks(ps=>ps.filter((_,j)=>j!==i))}><${Icon} n="trash" s=${13}/></button></div>`)}</div>
   <div class="bc-acts"><button class="btn g s" disabled=${packs.length>=6} onClick=${()=>setPacks(ps=>[...ps,{id:"p"+Date.now().toString(36),ad:"Aylık bakım",fiyat:990}])}><${Icon} n="plus" s=${14}/> Paket ekle</button><span style=${{flex:1}}></span><button class="btn s" disabled=${busy==="s"} onClick=${()=>call("s",()=>api("POST","/api/admin/outreach/settings",{packs}),"Paketler kaydedildi")}>Paketleri kaydet</button></div></div>
  <div class="box"><h3>10 adımlı teklif dizisi</h3><p>Alanlar: <code>{{isletme}} {{sehir}} {{sektor}} {{puan}} {{sorunlar}} {{oneri}} {{uygulama}} {{demo}} {{paketler}} {{odeme}} {{gonderen}}</code>. İşletme yanıt verince dizi durur. Her iletinin altına firma bilgisi ve listeden çıkma bağlantısı otomatik eklenir.</p>
   ${steps.map((s,i)=>html`<div class="ma-step" key=${i}><div class="ma-sh"><b>${i+1}. adım</b><label>gün <input class="in" type="number" min="0" max="120" value=${s.gun} onInput=${e=>up(i,"gun",+e.target.value)}/></label></div><input class="in" value=${s.konu} onInput=${e=>up(i,"konu",e.target.value)} aria-label="Konu"/><textarea class="in" rows="6" value=${s.metin} onInput=${e=>up(i,"metin",e.target.value)} aria-label="Metin"></textarea></div>`)}
   <div class="bc-acts"><button class="btn g s" onClick=${()=>{if(confirm("Dizi varsayılan metinlere dönsün mü?"))call("s",()=>api("POST","/api/admin/outreach/settings",{resetSteps:true}),"Varsayılana döndü")}}>Varsayılana dön</button><span style=${{flex:1}}></span><button class="btn s" disabled=${busy==="s"} onClick=${()=>call("s",()=>api("POST","/api/admin/outreach/settings",{steps}),"Dizi kaydedildi")}>Diziyi kaydet</button></div></div>
  <div class="box"><h3>Hazır cevaplar</h3>${Object.keys(RL).map(k=>html`<div class="ma-step" key=${k}><b>${RL[k]}</b><input aria-label="Konu" class="in" value=${rep[k].konu} onInput=${e=>setRep(r=>({...r,[k]:{...r[k],konu:e.target.value}}))}/><textarea aria-label="Mesaj metni" class="in" rows="5" value=${rep[k].metin} onInput=${e=>setRep(r=>({...r,[k]:{...r[k],metin:e.target.value}}))}></textarea></div>`)}
   <div class="bc-acts"><span style=${{flex:1}}></span><button class="btn s" disabled=${busy==="s"} onClick=${()=>call("s",()=>api("POST","/api/admin/outreach/settings",{replies:rep}),"Cevaplar kaydedildi")}>Cevapları kaydet</button></div></div>`;
}
function MaLead({id,close,toast,stages}){
 const [d,setD]=useState(null),[pv,setPv]=useState(null),[shot,setShot]=useState(null),[busy,setBusy]=useState(""),[reply,setReply]=useState("");
 const load=()=>api("GET","/api/admin/outreach/leads/"+id).then(j=>{setD(j);if(j.lead.step<10&&!j.lead.opt_out)api("GET","/api/admin/outreach/leads/"+id+"/preview").then(setPv).catch(()=>setPv(null));if(j.lead.shot)api("GET","/api/admin/outreach/leads/"+id+"/shot").then(x=>setShot(x.data)).catch(()=>{})}).catch(e=>toast(e.message));
 useEffect(()=>{load()},[id]);
 const run=async(k,fn,msg)=>{setBusy(k);try{const r=await fn();msg&&toast(typeof msg==="function"?msg(r):msg);await load()}catch(e){toast(e.message)}finally{setBusy("")}};
 const l=d&&d.lead,a=l?l.audit:{};
 return html`<${UiDialog} label="Aday ayrıntısı" width="860px" close=${close}><div class="ma-lead">${!d?html`<div class="empty">Yükleniyor…</div>`:html`
  <div class="ma-lh"><div style=${{flex:1,minWidth:0}}><h2>${l.name}</h2><p>${l.sectorTr} · ${l.address||l.city} ${l.rating?" · ⭐ "+l.rating+" ("+l.reviews+")":""}</p></div>${maChip(l)}<button class="ib" aria-label="Kapat" onClick=${close}><${Icon} n="x" s=${16}/></button></div>
  <div class="ma-links">${l.maps_url&&html`<a href=${l.maps_url} target="_blank" rel="noopener noreferrer"><${Icon} n="map" s=${13}/> Haritalar</a>`}${l.website&&html`<a href=${l.website} target="_blank" rel="noopener noreferrer"><${Icon} n="globe" s=${13}/> Site</a>`}${l.phone&&html`<a href=${"tel:"+l.phone.replace(/\s/g,"")}><${Icon} n="phone" s=${13}/> ${l.phone}</a>`}</div>
  <div class="ma-cols"><div>
   <h3>Analiz ${l.stage!=="yeni"&&html`<span class="ma-score" style=${{["--p"]:l.score+"%"}}>${l.score}</span>`}</h3>
   ${l.stage==="yeni"&&!a.problems?html`<p class="ma-note">Henüz analiz edilmedi.</p>`:html`<ul class="ma-prob">${(a.top||a.problems||[]).map(p=>html`<li key=${p}>${p}</li>`)}</ul>${a.top&&a.problems&&a.problems.length>a.top.length&&html`<details><summary>Tüm ölçümler (${a.problems.length})</summary><ul class="ma-prob">${a.problems.map(p=>html`<li key=${p}>${p}</li>`)}</ul></details>`}
    <p><b>Öneri:</b> ${a.oneri}</p><p><b>Uygulama fikri:</b> ${a.app} · <a href=${"templates/"+(a.tpl||"dukkan")+".html"} target="_blank" rel="noopener">demo şablon</a></p>`}
   <button class="btn g s" disabled=${busy==="au"} onClick=${()=>run("au",()=>api("POST","/api/admin/outreach/leads/"+id+"/audit"),"Analiz güncellendi")}><${Icon} n="refresh" s=${14}/> ${busy==="au"?"Taranıyor…":l.stage==="yeni"?"Siteyi analiz et":"Yeniden analiz et"}</button>
   <label class="ma-lbl">E-posta<div class="ma-row"><input class="in" defaultValue=${l.email||""} id="ma-mail" placeholder="isletme@alanadi.com"/><button class="btn g s" onClick=${()=>run("m",()=>api("PATCH","/api/admin/outreach/leads/"+id,{email:document.getElementById("ma-mail").value}),"Kaydedildi")}>Kaydet</button></div></label>
   <label class="ma-lbl">Aşama<select class="in" value=${l.stage} onChange=${e=>run("st",()=>api("PATCH","/api/admin/outreach/leads/"+id,{stage:e.target.value}),"Aşama değişti")}>${Object.entries(stages).map(([k,v])=>html`<option key=${k} value=${k}>${v}</option>`)}</select></label>
   ${d.order&&html`<p class="ma-note">Sipariş <code>${d.order.id}</code> · ${d.order.status}${d.order.live_url?html` · <a href=${d.order.live_url} target="_blank" rel="noopener">canlı</a>`:""}</p>`}
  </div><div>${shot?html`<img class="ma-shot" src=${shot} alt=${l.name+" sitesinin telefon ekran görüntüsü"}/>`:l.website?html`<div class="ma-noshot">Ekran görüntüsü için sunucuda Playwright kurulu olmalı</div>`:""}</div></div>
  ${pv&&html`<div class="ma-pv"><h3>Sıradaki ileti · ${pv.step}. adım</h3><b>${pv.subject}</b><pre>${pv.text}</pre><div class="bc-acts">
   <button class="btn s" disabled=${!l.email||busy==="snd"} onClick=${()=>run("snd",()=>api("POST","/api/admin/outreach/leads/"+id+"/send"),"Gönderildi")}><${Icon} n="send" s=${14}/> E-postayla gönder</button>
   ${pv.whatsapp&&html`<a class="btn g s" href=${pv.whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp'ta aç</a>`}
   <button class="btn g s" onClick=${()=>copyTxt(pv.subject+"\n\n"+pv.text,toast)}><${Icon} n="copy" s=${14}/> Kopyala (Facebook / Instagram)</button>
   <button class="btn g s" onClick=${()=>run("man",()=>api("POST","/api/admin/outreach/leads/"+id+"/manual",{channel:"elle",text:pv.text}),"Elle gönderildi olarak işaretlendi")}>Elle gönderdim</button></div></div>`}
  <h3>Yazışma</h3>${d.messages.length?html`<div class="ma-thread">${d.messages.map(m=>html`<div key=${m.id} class=${"ma-msg "+m.dir+(m.status==="taslak"?" draft":"")}><div class="ma-mh"><b>${m.dir==="in"?"İşletme":"Biz"}</b>${m.step?" · "+m.step+". adım":""}${m.intent&&MA_INTENT[m.intent]?" · "+MA_INTENT[m.intent]:""} · ${trDate(m.created)} · <i>${m.status}</i></div>${m.subject&&html`<b>${m.subject}</b>`}<pre>${m.body}</pre>${m.status==="taslak"&&html`<button class="btn s" disabled=${busy==="ap"} onClick=${()=>run("ap",()=>api("POST","/api/admin/outreach/messages/"+m.id+"/approve"),"Cevap gönderildi")}>Onayla ve gönder</button>`}</div>`)}</div>`:html`<p class="ma-note">Henüz yazışma yok.</p>`}
  <label class="ma-lbl">Gelen yanıtı ekle (telefon, WhatsApp, Facebook…)<textarea class="in" rows="3" value=${reply} onInput=${e=>setReply(e.target.value)} placeholder="“Merhaba, fiyat bilgisi alabilir miyim?”"></textarea></label>
  <div class="bc-acts"><button class="btn g s" disabled=${!reply.trim()||busy==="r"} onClick=${()=>run("r",()=>api("POST","/api/admin/outreach/leads/"+id+"/reply",{text:reply}).then(j=>{setReply("");return j}),j=>"Niyet: "+(MA_INTENT[j.intent]||j.intent)+" · cevap "+(j.reply==="gonderildi"?"gönderildi":"onayına düştü"))}>Yanıtı işle</button></div>
  ${d.offers.length>0&&html`<h3>Teklifler</h3><div class="adm-table"><table><tbody>${d.offers.map(o=>html`<tr key=${o.id}><td><code>${o.id}</code></td><td>${o.title}</td><td>${tlK(o.amount)}</td><td>${o.status==="paid"?"Ödendi":"Bekliyor"}</td><td>${o.status==="pending"&&html`<button class="btn s" onClick=${()=>{const ref=prompt("Havale/dekont referansı (isteğe bağlı)","");if(ref!==null)run("p",()=>api("POST","/api/admin/outreach/offers/"+o.id+"/paid",{reference:ref}),"Ödendi · sipariş açıldı")}}>Ödendi işaretle</button>`}</td></tr>`)}</tbody></table></div>`}
  <div class="bc-acts ma-foot">${l.stage==="odendi"&&html`<button class="btn s" onClick=${()=>run("t",()=>api("POST","/api/admin/outreach/leads/"+id+"/delivered"),"Teslim edildi")}>Teslim edildi</button>`}<span style=${{flex:1}}></span><button class="btn g s" onClick=${()=>{if(confirm(l.name+" listeden silinsin mi?"))api("DELETE","/api/admin/outreach/leads/"+id).then(close)}}><${Icon} n="trash" s=${14}/> Sil</button></div>`}
 </div></${UiDialog}>`;
}
/* ================= v5.61 — BECERİ AVCISI: sektör yazılımı becerileri, av, test, yayın, iyileştirme ================= */
const SA_ORIGIN={katalog:"Katalog",avci:"Beceri avcısı",iyilestirme:"İyileştirme",yonetici:"Yönetici"};
const SA_KIND={gelistirme:"Uygulama planı",tasarim:"Tasarım",kalite:"Kalite"};
function AdminSkills({toast}){
 const request=useRemoteData("/api/admin/skills");const d=request.data;
 const pqReq=useRemoteData("/api/admin/dot-factory/skill-queue");
 const [busy,setBusy]=useState(""),[cat,setCat]=useState(""),[open,setOpen]=useState(null),[rep,setRep]=useState(null),[kind,setKind]=useState("");
 const call=async(k,fn,msg)=>{setBusy(k);try{const r=await fn();msg&&toast(typeof msg==="function"?msg(r):msg);request.refresh();pqReq.refresh();return r}catch(e){toast(e.message)}finally{setBusy("")}};
 if(!d)return html`<${LoadState} request=${request}/>`;
 const R=d.runs||{},n=R.n||0,ok=(R.ok||0)+(R.fix||0);
 const list=d.skills.filter(s=>!kind||s.kind===kind);
 const vAct=(v,act,label,msg)=>html`<button class=${"btn s"+(act==="auto"||act==="publish"?"":" g")} disabled=${!!busy} onClick=${()=>call(act+v.id,()=>api("POST","/api/admin/skills/versions/"+v.id+"/"+act),msg)}>${busy===act+v.id?"…":label}</button>`;
 return html`<section class="cost-panel bc-adm ma sa"><div class="adm-row"><h1>Beceri Avcısı</h1></div>
  <p class="sub">Kullanıcıların uygulama geliştirirken yüklediği beceriler: CRM, ön muhasebe ve e-Fatura, ERP, stok, B2B bayi, POS, İK, EBYS, beyaz masa gibi yazılımların baştan sona nasıl yapılacağını anlatan planlar, tasarım ve kalite kuralları. Avcı açık kaynak muadilleri bulur ve süzer, öğrendiği işlevlerle aday sürüm yazar. Aday aynı test istemiyle ölçülür, yayındakini geçerse yayına alınır. Kullanımda başarısı düşen beceri hata notlarından yeniden yazılır.</p>
  ${!d.ai&&html`<div class="box ma-note">Av, test ve iyileştirme için platform yapay zekâsı (AI_KEY) gerekli. Yayındaki beceriler yine de kullanıcılara sunulur ve kullanımları ölçülür.</div>`}
  <div class="adm-stats">${[["Beceri",d.skills.filter(s=>s.status==="yayinda").length,d.skills.length+" toplam"],["Kullanım (30 gün)",n,(R.fix||0)+" otomatik onarıldı"],["Başarı",n?"%"+Math.round(ok/n*100):"–",(R.bad||0)+" hatalı üretim"],["Kullanıcı oyu",(R.up||0)+" 👍 / "+(R.down||0)+" 👎",d.queue.length+" aday sürüm"]].map(([l,v,s])=>html`<div class="box" key=${l}><span>${l}</span><strong>${v}</strong><small>${s}</small></div>`)}</div>
  <div class="box"><h3>Beceri avla</h3><p>Seçilen yazılım türünde GitHub'da açık kaynak muadilleri arar. Süzgeç: lisanslı, son 2 yılda güncellenmiş, en az 200 yıldızlı, çatal olmayan. En iyi 2 projenin README'sinden işlevleri öğrenir ve aday sürüm yazar. Kod kopyalanmaz.</p>
   <div class="ma-row"><select class="in" aria-label="Kategori" value=${cat} onChange=${e=>setCat(e.target.value)}><option value="">İlk 3 kategori</option>${d.skills.filter(s=>s.kind==="gelistirme").map(s=>html`<option key=${s.cat} value=${s.cat}>${s.name}</option>`)}</select><button class="btn s" disabled=${busy==="hunt"||!d.ai} onClick=${()=>call("hunt",()=>api("POST","/api/admin/skills/hunt",cat?{cat}:{}).then(j=>{setRep(j.reports);return j}),j=>j.reports.reduce((a,r)=>a+r.candidates.length,0)+" aday sürüm bulundu")}><${Icon} n="target" s=${14}/> ${busy==="hunt"?"Avlanıyor…":"Avla"}</button></div>
   ${rep&&html`<div class="sa-rep">${rep.map(r=>html`<div key=${r.cat}><b>${r.cat}</b> · ${r.found} sonuç → süzgeçten ${r.filtered.length} geçti: ${r.filtered.map(f=>f.repo+" ("+f.stars+"★, "+f.license+")").join(", ")||"yok"} · ${r.candidates.length} aday</div>`)}</div>`}</div>
  ${d.queue.length>0&&html`<div class="box"><h3>Test kuyruğu</h3><p><b>Test et ve karar ver:</b> aday ve yayındaki sürüm aynı istemle üretilip puanlanır. Aday eşit ya da daha iyiyse yayına alınır, değilse reddedilir.</p><div class="adm-table"><table><thead><tr>${["Beceri","Kaynak","Not","Puan",""].map(x=>html`<th key=${x}>${x}</th>`)}</tr></thead><tbody>${d.queue.map(v=>html`<tr key=${v.id}><td><b>${v.name}</b><small>${trDate(v.created)}</small></td><td>${SA_ORIGIN[v.origin]||v.origin}${v.source_url&&html`<small><a href=${v.source_url} target="_blank" rel="noopener noreferrer">${v.source_url.replace("https://github.com/","")}</a> · ${v.license}</small>`}</td><td><small>${v.note}</small></td><td>${v.score??"–"}</td><td class="bc-ta">${vAct(v,"auto","Test et ve karar ver",r=>r.promoted?"Yayına alındı ("+r.score+" ≥ "+(r.base??"–")+")":"Reddedildi ("+r.score+" < "+r.base+")")}${vAct(v,"reject","Reddet","Reddedildi")}<button class="btn g s" onClick=${()=>setOpen(v.skill_id)}>İncele</button></td></tr>`)}</tbody></table></div></div>`}
  <div class="box"><div class="bc-ht"><h3>Beceriler</h3><div class="seg">${[["","Tümü"],["gelistirme","Uygulama planı"],["tasarim","Tasarım"],["kalite","Kalite"]].map(([k,l])=>html`<button key=${k} class=${kind===k?"on":""} onClick=${()=>setKind(k)}>${l}</button>`)}</div></div>
   <div class="adm-table"><table><thead><tr>${["Beceri","Tür","Sürüm","Test","Kullanım","Başarı","Oy","Durum"].map(x=>html`<th key=${x}>${x}</th>`)}</tr></thead><tbody>${list.map(s=>html`<tr key=${s.id} class="ma-tr" onClick=${()=>setOpen(s.id)}><td><b>${s.name}</b><small>${s.who}</small></td><td>${SA_KIND[s.kind]}</td><td>v${s.version}${s.candidates?html`<small>${s.candidates} aday</small>`:""}</td><td>${s.score==null?"–":html`<span class="ma-score" style=${{["--p"]:s.score+"%"}}>${s.score}</span>`}</td><td>${s.uses}</td><td>${s.success==null?"–":html`<span class=${s.success>=70?"sa-ok":"sa-lo"}>%${s.success}</span>`}</td><td>${s.likes} 👍 ${s.dislikes} 👎</td><td onClick=${e=>e.stopPropagation()}><button class="btn g s" onClick=${()=>call("t"+s.id,()=>api("POST","/api/admin/skills/"+s.id+"/toggle"),j=>j.status==="yayinda"?"Yayında":"Kapatıldı")}>${s.status==="yayinda"?"Yayında":"Kapalı"}</button></td></tr>`)}</tbody></table></div></div>
  ${(pqReq.data?.items||[]).length>0&&html`<div class="box"><h3>Kişisel Ajanlardan Önerilen Beceriler</h3><p class="ma-note">Kişisel ajanların anonimleştirerek önerdiği akış kalıplarını inceleyip küresel Gitmapp kataloğuna yayına alın.</p><div class="adm-table"><table><thead><tr>${["Beceri ve Özet","Durum","İşlem"].map(x=>html`<th key=${x}>${x}</th>`)}</tr></thead><tbody>${(pqReq.data.items||[]).map(it=>html`<tr key=${it.id}><td style=${{whiteSpace:"normal",overflowWrap:"anywhere"}}><b>${it.name}</b><small>${it.category} · ${trDate(it.created)}</small><small>${it.summary}</small></td><td><span class=${"pill "+(it.status==="yayinda"?"ok":it.status==="reddedildi"?"bad":"")}>${it.status==="yayinda"?"Yayında":it.status==="reddedildi"?"Reddedildi":"İncelemede"}</span></td><td class="bc-ta">${it.status==="aday"?html`<button type="button" class="btn s" disabled=${!!busy} onClick=${()=>call("pq-ok-"+it.id,()=>api("POST","/api/admin/dot-factory/skill-queue/"+it.id+"/decide",{approve:true}),r=>"Beceri onaylandı"+(r.promotedSkillId?" · Kataloğa eklendi":""))}>Onayla ve Kataloğa Al</button><button type="button" class="btn g s" disabled=${!!busy} onClick=${()=>call("pq-no-"+it.id,()=>api("POST","/api/admin/dot-factory/skill-queue/"+it.id+"/decide",{approve:false}),"Öneri reddedildi")}>Reddet</button>`:html`<small>${trDate(it.reviewed_at||it.created)}</small>`}</td></tr>`)}</tbody></table></div></div>`}
  ${open&&html`<${SkillDetail} id=${open} close=${()=>{setOpen(null);request.refresh()}} toast=${toast} ai=${d.ai}/>`}
 </section>`;
}
function SkillDetail({id,close,toast,ai}){
 const [d,setD]=useState(null),[busy,setBusy]=useState(""),[edit,setEdit]=useState(null);
 const load=()=>api("GET","/api/admin/skills/"+id).then(setD).catch(e=>toast(e.message));useEffect(()=>{load()},[id]);
 const run=async(k,fn,msg)=>{setBusy(k);try{const r=await fn();msg&&toast(typeof msg==="function"?msg(r):msg);await load()}catch(e){toast(e.message)}finally{setBusy("")}};
 const s=d&&d.skill;
 return html`<${UiDialog} label="Beceri ayrıntısı" width="900px" close=${close}><div class="ma-lead">${!d?html`<div class="empty">Yükleniyor…</div>`:html`
  <div class="ma-lh"><div style=${{flex:1,minWidth:0}}><h2>${s.name} <small class="mono">v${s.version}</small></h2><p>${SA_KIND[s.kind]} · ${s.who} · test ${s.score??"–"} · ${s.uses} kullanım · başarı ${s.success==null?"–":"%"+s.success}</p></div><button class="ib" aria-label="Kapat" onClick=${close}><${Icon} n="x" s=${16}/></button></div>
  <p class="ma-note">Test istemi: “${s.test_prompt||"genel yönetim uygulaması"}” · aranan kavramlar: ${s.checks.join(", ")}</p>
  ${edit===null?html`<pre class="skc-b" style=${{maxHeight:320}}>${s.body}</pre>`:html`<textarea aria-label="İçeriği düzenle" class="in" rows="14" value=${edit} onInput=${e=>setEdit(e.target.value)}></textarea>`}
  <div class="bc-acts">${edit===null?html`<button class="btn g s" onClick=${()=>setEdit(s.body)}>Düzenle</button>`:html`<button class="btn s" disabled=${busy==="e"} onClick=${()=>run("e",()=>api("POST","/api/admin/skills/"+id+"/edit",{body:edit}).then(j=>{setEdit(null);return j}),"Aday sürüm oluşturuldu · test kuyruğunda")}>Aday sürüm olarak kaydet</button><button class="btn g s" onClick=${()=>setEdit(null)}>Vazgeç</button>`}
   <button class="btn g s" disabled=${!ai||busy==="i"} onClick=${()=>run("i",()=>api("POST","/api/admin/skills/"+id+"/improve"),"Kullanım hatalarından iyileştirilmiş aday yazıldı")}>${busy==="i"?"Yazılıyor…":"Hatalardan iyileştir"}</button>
   <button class="btn g s" disabled=${!ai||busy==="h"} onClick=${()=>run("h",()=>api("POST","/api/admin/skills/hunt",{cat:s.cat}),j=>j.reports[0].candidates.length+" aday bulundu")}>${s.kind==="gelistirme"?(busy==="h"?"Avlanıyor…":"Bu kategoride avla"):""}</button></div>
  <h3>Sürümler</h3><div class="adm-table"><table><tbody>${d.versions.map(v=>html`<tr key=${v.id}><td>${v.version?"v"+v.version:"aday"}<small>${trDate(v.created)}</small></td><td>${SA_ORIGIN[v.origin]||v.origin}${v.source_url&&html`<small><a href=${v.source_url} target="_blank" rel="noopener noreferrer">${v.source_url.replace("https://github.com/","")}</a> · ${v.license}</small>`}<small>${v.note||""}</small></td><td>${v.status}</td><td>${v.score??"–"}${v.report&&html`<small>${v.report.miss?.length?"eksik: "+v.report.miss.join(", "):"tüm kavramlar var"}${v.report.errors?.length?" · hata: "+v.report.errors.join("; "):""}</small>`}</td>
   <td class="bc-ta">${["aday","test"].includes(v.status)&&html`<button class="btn s" disabled=${!!busy||!ai} onClick=${()=>run("a"+v.id,()=>api("POST","/api/admin/skills/versions/"+v.id+"/auto"),r=>r.promoted?"Yayına alındı":"Yayındakini geçemedi, reddedildi")}>Test et ve karar ver</button>`}${v.status!=="yayinda"&&html`<button class="btn g s" disabled=${!!busy} onClick=${()=>{if(confirm("Bu sürüm testsiz yayına alınsın mı?"))run("p"+v.id,()=>api("POST","/api/admin/skills/versions/"+v.id+"/publish"),"Yayına alındı")}}>Yayına al</button>`}${v.status==="yayinda"&&html`<button class="btn g s" disabled=${!!busy||!ai} onClick=${()=>run("t"+v.id,()=>api("POST","/api/admin/skills/versions/"+v.id+"/test"),r=>"Test puanı "+r.score)}>Yeniden test et</button>`}</td></tr>`)}</tbody></table></div>
  <h3>Son kullanımlar</h3>${d.runs.length?html`<div class="adm-table"><table><tbody>${d.runs.map(r=>html`<tr key=${r.id}><td>${trDate(r.created)}</td><td>${{ok:"Temiz",onarildi:"Onarıldı",hata:"Hatalı"}[r.outcome]||"Sonuç yok"}</td><td>${r.feedback===1?"👍":r.feedback===-1?"👎":""}</td><td><small>${r.note||""}</small></td></tr>`)}</tbody></table></div>`:html`<p class="ma-note">Henüz kullanılmadı.</p>`}`}
 </div></${UiDialog}>`;
}
function CreditPanel({auth,close,go,flash}){const [d,setD]=useState(null);const [e,setE]=useState(null);
 const load=()=>api("GET","/api/me/usage").then(j=>{setD(j);auth.patch({credits:j.credits,unlimitedCredits:!!j.unlimitedCredits})}).catch(x=>setE(x.message));
 useEffect(()=>{load();const h=()=>setTimeout(load,300);addEventListener("gm:credits",h);const k=ev=>{if(ev.key==="Escape")close()};addEventListener("keydown",k);return()=>{removeEventListener("gm:credits",h);removeEventListener("keydown",k)}},[]);
 const adminUser=!!(auth.user&&(auth.user.admin||auth.user.unlimitedCredits||(d&&d.unlimitedCredits)));
 const sess=LS.get("crSession",{n:0,s:0})||{n:0,s:0};const S=d&&d.summary;const max=S?Math.max(1,...S.byKind.map(k=>k.s)):1;
 return html`<div class="crp-bg" onClick=${close}><div class="crp glass" onClick=${ev=>ev.stopPropagation()} role="dialog" aria-label="Kredilerim">
  <div class="crp-h"><span class="crp-ic"><${Icon} n="gem" s=${18}/></span><div><small>${adminUser?"Yönetici erişimi":"Kalan kredi"}</small><b>${adminUser?"Sınırsız":html`<${CountUp} v=${auth.user?(auth.user.credits??0):0}/>`}</b></div>${flash&&!adminUser&&html`<span class="crp-fl" key=${flash.k}>−${flash.s}</span>`}<span style=${{flex:1}}></span><button aria-label="Kapat" class="ib sm" onClick=${close}><${Icon} n="x" s=${15}/></button></div>
  ${e&&html`<div class="ghi-chk"><${Icon} n="alert" s=${14} c="var(--spectrum-state-waiting)"/><span>${e}</span></div>`}
  <div class="crp-grid">${[["Bu oturum",sess.s,sess.n],["Bugün",S&&S.today.s,S&&S.today.n],["7 gün",S&&S.week.s,S&&S.week.n],["30 gün",S&&S.month.s,S&&S.month.n]].map(([l,s,n])=>html`<div key=${l}><small>${l}</small><b>${s==null?"…":s}</b><span>${n==null?"":n+" işlem"}</span></div>`)}</div>
  ${S&&S.byKind.length>0&&html`<div class="crp-sec">Nereye harcandı (30 gün)</div>${S.byKind.map(k=>html`<div class="crp-bar" key=${k.kind}><span>${KIND_TR[k.kind]||k.kind}</span><i><em style=${{width:(k.s/max*100)+"%"}}></em></i><b>${k.s}</b></div>`)}`}
  <div class="crp-sec">Son işlemler</div>
  <div class="crp-list">${d?d.usage.slice(0,8).map((u,i)=>html`<div key=${i}><span>${KIND_TR[u.kind]||u.kind}<small>${adminUser?shortModel(u.model||""):"Antigravity"} · ${agoTR(u.created)}</small></span><b>${u.credits?"−"+u.credits:adminUser&&u.provider&&u.provider!=="gitmapp"?"kendi anahtar":"0"}</b></div>`):html`<div><span class="shimmer">Yükleniyor…</span></div>`}${d&&!d.usage.length&&html`<div><span>${adminUser?"Henüz kullanım kaydı yok":"Henüz kredi harcanmadı"}</span></div>`}</div>
  <div class="crp-f">${!adminUser&&html`<button class="btn s" onClick=${()=>{close();dispatchEvent(new Event("gm:buy"))}}><${Icon} n="plus" s=${14}/> Kredi yükle</button>`}${!adminUser&&html`<button class="btn g s" onClick=${()=>{close();dispatchEvent(new Event("gm:invite"))}}><${Icon} n="gift" s=${14}/> Davet et</button>`}<button class="btn g s" onClick=${()=>{close();go("hesabim")}}><${Icon} n="card" s=${14}/> Geçmiş</button>${adminUser&&html`<button class="btn g s" onClick=${()=>{close();go("modeller")}}><${Icon} n="cpu" s=${14}/> Model fiyatları</button>`}</div>
  <small class="crp-n">${adminUser?"Yönetici hesabında kredi, ses ve geliştirme limitleri uygulanmaz; kullanım kayıtları yalnız gözlem amaçlı tutulur.":"Asistan, önizleme ve GitHub içe aktarma ücretsizdir. Geliştirme, kontrol, plan, tasarım önerisi ve yapay zekâ dönüşümü kredi kullanır."}</small>
 </div></div>`}

// Rehber yalnız istendiğinde açılır; güncel işlem sorunları mevcut bildirim alanında görünür.
const sincap=(reason="manual",msg)=>{
 if(reason!=="manual"){
  const message=msg||(reason==="busy"?"Şu an bir iş sürüyor, bitince tekrar dene.":"İşlem başlatılamadı. İsteğini kontrol edip yeniden gönder.");
  dispatchEvent(new CustomEvent("gm:toast",{detail:message}));
  return;
 }
 dispatchEvent(new CustomEvent("gm:sincap",{detail:{reason,msg}}));
};
// Rehber, gözlüklü ve kravatlı ajan sincabın kendisi; ruh hâli yalnızca hareketle anlatılır
// v5.18 — Fındık 3B: küre gölgelemesi, parlama, kenar ışığı, zemin gölgesi; imleçle eğilir, basınca esner
let GM3_N=0;
function Mark3D({s}){const [id]=useState(()=>"gm3"+(++GM3_N));return html`<svg class="brand gm-squirrel gm3d" width=${s} height=${s} viewBox="0 0 96 96" role="img" aria-label="Ajan sincap Fındık" focusable="false"><defs>
 <radialGradient id=${id+"b"} cx="34%" cy="28%" r="78%"><stop offset="0" stop-color="#4a4e57"/><stop offset=".42" stop-color="#1c1e22"/><stop offset=".82" stop-color="#0c0d0f"/><stop offset="1" stop-color="var(--ambient-base)"/></radialGradient>
 <radialGradient id=${id+"r"} cx="50%" cy="50%" r="50%"><stop offset=".8" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></radialGradient>
 <radialGradient id=${id+"h"} cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
 <filter id=${id+"f"} x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="1.6" stdDeviation="1.1" flood-color="#000" flood-opacity=".6"/></filter>
 <clipPath id=${id+"c"}><circle cx="48" cy="48" r="47"/></clipPath></defs>
 <circle cx="48" cy="48" r="48" fill=${"url(#"+id+"b)"}/><circle cx="48" cy="48" r="48" fill=${"url(#"+id+"r)"}/>
 <g clip-path=${"url(#"+id+"c)"}><g transform="translate(16.6 17.5) scale(.64)"><g class="gm-agent" fill="var(--brand-paper)" filter=${"url(#"+id+"f)"}><use href="./brand/squirrel.svg?v=ambient#agent"/></g></g></g>
 <ellipse cx="34" cy="20" rx="19" ry="9" fill=${"url(#"+id+"h)"} transform="rotate(-24 34 20)"/>
 <circle cx="48" cy="48" r="47.2" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".8"/></svg>`}
const GuideMark=({s=96,mode=""})=>{const ref=useRef(null);
 const tilt=e=>{const el=ref.current;if(!el||GS.reduceMotion)return;const r=el.getBoundingClientRect();const x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;el.style.setProperty("--ry",(x*22).toFixed(1)+"deg");el.style.setProperty("--rx",(-y*22).toFixed(1)+"deg")};
 const rest=()=>{const el=ref.current;if(el){el.style.setProperty("--ry","0deg");el.style.setProperty("--rx","0deg")}};
 return html`<span ref=${ref} class=${"gmk g3 "+mode} style=${{width:s,height:s}} onPointerMove=${tilt} onPointerLeave=${rest}><${Mark3D} s=${s}/><i class="gmk-ring"></i></span>`};
const SQ_WORDS=/\b(randevu|rezervasyon|sipariş|ödeme|menü|stok|müşteri|personel|takvim|hatırlatma|sms|bildirim|giriş|üyelik|harita|konum|rapor|panel|grafik|fatura|sepet|kampanya|blog|galeri|portföy|iletişim|form|oyun|skor|liste|arama|yorum|abonelik|kurs|ders|e-ticaret|mağaza|kafe|restoran|kuaför|klinik|okul|spor|emlak|otel)\w*/giu;
const sqWords=t=>[...new Set((String(t||"").match(SQ_WORDS)||[]).map(w=>w.toLocaleLowerCase("tr")))].slice(0,6);
function SqHL({text,words}){const ws=(words||[]).filter(w=>w&&w.length>1).map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"));if(!ws.length)return text;
 const re=new RegExp("("+ws.join("|")+")","giu");return String(text).split(re).map((p,i)=>i%2?html`<mark class="sq-hl" key=${i}>${p}</mark>`:p)}
const SQ_MSG={nostart:"İşlem başlatılamadı. Birlikte çözelim: ne yapmak istediğini kısaca anlatır mısın?",busy:"Şu an bir iş sürüyor. Bitmesini beklerken sıradaki fikrini anlatabilirsin; komutunu hazırlayayım.",manual:"Merhaba, ben Oti. Fikrini anlat; birlikte netleştirip hazır bir komut yazalım."};
function SquirrelGuide({run,toast}){
 const [open,setOpen]=useState(null);const [phase,setPhase]=useState("alert");const [msgs,setMsgs]=useState([]);const [res,setRes]=useState(null);
 const [listen,setListen]=useState(false);const [interim,setInterim]=useState("");const [busy,setBusy]=useState(false);const [talking,setTalking]=useState(false);const [txt,setTxt]=useState("");
 const [perch,setPerch]=useState(null);const [note,setNote]=useState("");const flyRef=useRef(null);const recRef=useRef(null);const R=useRef({});Object.assign(R.current,{msgs,phase,open,busy});
 useEffect(()=>{const h=e=>{const d=e.detail||{};setOpen({reason:d.reason||"manual",msg:d.msg||"",n:Date.now()});setPhase("alert");setPerch(null);setRes(null);setMsgs([]);setTxt("")};addEventListener("gm:sincap",h);return()=>removeEventListener("gm:sincap",h)},[]);
 useEffect(()=>{const onStopAll=e=>{if(e?.detail?.source==="squirrel")return;stopL();VOX.stop()};window.addEventListener("gm:voice-stop-all",onStopAll);return()=>{window.removeEventListener("gm:voice-stop-all",onStopAll);stopL()}},[]);
 useEffect(()=>{if(!open)return;const k=e=>{if(e.key==="Escape")close()};addEventListener("keydown",k);return()=>removeEventListener("keydown",k)},[open]);
 const close=()=>{stopL();VOX.stop();setOpen(null);setPerch(null);setPhase("alert")};
 const [voiceOn,setVoiceOn]=useState(()=>GS.voice!==false);
 function say(t){if(!t||!GS.voice)return Promise.resolve();setTalking(true);return VOX.say(t).finally(()=>setTalking(false))}
 function stopL(){const r=recRef.current;recRef.current=null;try{r&&r.abort()}catch(e){}setListen(false);setInterim("");window.dispatchEvent(new CustomEvent("gm:dot-voice-busy",{detail:{busy:false,source:"squirrel"}}))}
 function startL(){close();window.GitmappDotAudio?.unlock?.();dispatchEvent(new CustomEvent("gm:dot-open",{detail:{inlineCall:true,autoVoice:true}}))}
 function talk(){startL()}
 async function ask(t,voice){if(!t||R.current.busy)return;if(!voice)stopL();const next=[...R.current.msgs,{role:"user",content:t}];setMsgs(next);setBusy(true);setTxt("");
  try{const kind=(window.__gmStudio||{}).tur||"app";const j=await api("POST","/api/ai/rehber",{messages:next.map(m=>({role:m.role,content:m.content})),kind});
   setMsgs([...next,{role:"assistant",content:j.reply}]);setRes(j);setBusy(false);if(voice){await say(j.reply);if(R.current.open&&R.current.phase==="talk"&&!j.reply.includes("Komut hazır"))startL()}}
  catch(e){setBusy(false);setMsgs([...next,{role:"assistant",content:e.message||"Bağlantı sorunu, tekrar dene.",err:true}])}}
 const target=()=>document.querySelector(".ws-in .gbox")||document.querySelector(".gbox");
 const perchAt=r=>r.right+300<innerWidth?{x:r.right-24,y:r.top-34,side:"r"}:{x:r.right-70,y:r.top-58,side:"l"};
 async function fly(){stopL();VOX.stop();
  if(!target()){location.hash="#studio";await wait(700)}const g=target();if(!g){toast("Yazı alanı bulunamadı");return}
  g.scrollIntoView({block:"center",inline:"nearest",behavior:"smooth"});await wait(260);
  const el=flyRef.current;const from=el?el.getBoundingClientRect():{left:innerWidth/2-60,top:innerHeight/2-60,width:120};const r=g.getBoundingClientRect();
  const to=perchAt(r);const inner=el?el.innerHTML:"";setPhase("fly");
  const fx=from.left,fy=from.top,ks=[];for(let i=0;i<=14;i++){const t=i/14,e=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;const x=fx+(to.x-fx)*e,y=fy+(to.y-fy)*e-Math.sin(Math.PI*t)*140;ks.push({transform:"translate("+x+"px,"+y+"px) scale("+(1-(1-.55)*e)+") rotate("+(Math.sin(Math.PI*t)*-14)+"deg)"})}
  const f=document.createElement("div");f.className="sq-flyer";f.innerHTML=inner;document.body.appendChild(f);
  const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;const an=f.animate(ks,{duration:reduce?1:950,easing:"linear",fill:"forwards"});
  await an.finished.catch(()=>{});f.remove();setPerch({n:Date.now()});setPhase("perch");setNote("");
  const ta=g.querySelector("textarea");if(ta){ta.focus({preventScroll:true})}}
 // yazarak devam: uyarı açıkken klavyeye basınca yazı alanına uçar
 useEffect(()=>{if(!open||phase!=="alert")return;const k=e=>{if(e.metaKey||e.ctrlKey||e.altKey||e.key.length!==1)return;const a=document.activeElement;if(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))return;fly()};addEventListener("keydown",k);return()=>removeEventListener("keydown",k)},[open,phase]);
 // tünemişken: yazı alanını izle, anahtar kelimeleri not al, üretim başlayınca çekil
 const [pos,setPos]=useState(null);
 useEffect(()=>{if(!perch)return;let tm;const upd=()=>{const g=target();if(!g){setPos(null);return}const r=g.getBoundingClientRect();setPos({l:r.left,t:r.top,w:r.width,h:r.height,...perchAt(r)});
   const ta=g.querySelector("textarea");const v=ta?ta.value:"";const ws=sqWords(v);setNote(v.trim()?(ws.length?"Not aldım: "+ws.join(" · "):"Harika, devam et…"):"");if((window.__gmStudio||{}).calisiyor){close()}};
  upd();const i=setInterval(upd,350);addEventListener("resize",upd);addEventListener("scroll",upd,true);return()=>{clearInterval(i);removeEventListener("resize",upd);removeEventListener("scroll",upd,true);clearTimeout(tm)}},[perch]);
 async function useCmd(start){if(!res||!res.komut)return;const steps=[{t:"tur",deger:res.tur||"app"},{t:"prompt",metin:res.komut}];if(start)steps.push({t:"yap"});
  setPhase("fly");stopL();VOX.stop();
  try{if(!start){await fly()}for(const a of steps)await run(a,()=>true);if(start)close()}catch(e){setPhase("talk");setMsgs(m=>[...m,{role:"assistant",content:"Başlatamadım: "+(e.message||"bilinmeyen hata")+". Komutu yazı alanına koyup kendin gönderebilirsin.",err:true}]);toast(e.message||"Yapılamadı")}}
 if(!open)return null;
 if(phase==="perch"&&pos)return html`<div class="sq-ripple" style=${{left:pos.l-4,top:pos.t-4,width:pos.w+8,height:pos.h+8}} aria-hidden="true"></div>
  <div class=${"sq-perch "+pos.side} style=${{left:pos.x,top:pos.y}}><div class="sq-pb">${note?html`<${SqHL} text=${note} words=${sqWords(note)}/>`:"Seni bekliyorum ✍️"}</div><button class="sq-px" title="Asistanı kapat" onClick=${close}><${Icon} n="x" s=${11}/></button><${AsstOrb} s=${48} state=${note?"listen":""}/></div>`;
 if(phase==="perch"||phase==="fly")return null;
 const lastA=[...msgs].reverse().find(m=>m.role==="assistant");const words=(res&&res.vurgu)||[];
 const state=listen?"listen":busy?"think":talking?"talk":"";
 const togVoice=()=>{const v=!voiceOn;setVoiceOn(v);gsSet({voice:v});if(!v){VOX.stop();setTalking(false)}};
 return html`<div class="sqg-bg" onClick=${e=>{if(e.target===e.currentTarget)close()}}><div class="sqg2" role="dialog" aria-label="Oti">
  <header class="sqg2-h"><${AsstOrb} s=${34} state=${state}/><span><b>Sesli Asistan</b><small><i class=${state?"busy":""}></i>${AO_ST[state]}${phase==="talk"&&voiceOn?" · sesli":""}</small></span>
   <button type="button" class=${"sqg2-ib"+(voiceOn?" on":"")} onClick=${togVoice} title=${voiceOn?"Sesli yanıtı kapat":"Sesli yanıtı aç"} aria-pressed=${voiceOn}><${Icon} n=${voiceOn?"volume":"volumeX"} s=${17}/></button>
   <button type="button" class="sqg2-ib" onClick=${close} title="Kapat" aria-label="Kapat"><${Icon} n="x" s=${17}/></button></header>
  ${phase==="alert"&&html`<div class="sqg2-stage"><div ref=${flyRef}><${AsstOrb} s=${92} state=${state}/></div>
   ${open.reason!=="manual"&&html`<span class="sqg2-alert"><${Icon} n="alert" s=${13}/>${open.reason==="busy"?"Bir iş sürüyor":"İşlem başlatılamadı"}</span>`}
   <p class="sqg2-msg">${open.msg||SQ_MSG[open.reason]||SQ_MSG.nostart}</p>
   <div class="sqg2-acts"><button type="button" class="pri" onClick=${talk}><${Icon} n="mic" s=${18}/>Konuşarak anlat</button><button type="button" class="sec" onClick=${fly}><${Icon} n="edit" s=${16}/>Yazarak devam et</button></div>
   <small class="sqg2-hint">Klavyede yazmaya başlarsan doğrudan yazı alanına geçerim.</small></div>`}
  ${phase==="talk"&&html`<div class="sqg-talk">
   <div class="sqg2-chat" ref=${flyRef}><div class=${"sqg2-bub"+(lastA?.err?" err":"")} aria-live="polite">${listen?html`<b>Seni dinliyorum…</b>${interim&&html`<span class="sqg2-int">${interim}</span>`}`:busy?html`<span class="shimmer">Düşünüyorum…</span>`:lastA?html`<${SqHL} text=${lastA.content} words=${words}/>`:"Hazırım, fikrini anlat."}</div></div>
   <div class="sqg2-live"><button type="button" class=${"sqg2-mic"+(listen?" on":"")} onClick=${()=>listen?stopL():startL()} title=${listen?"Dinlemeyi durdur":"Konuş"} aria-label=${listen?"Dinlemeyi durdur":"Konuş"}><${Icon} n=${listen?"stop":"mic"} s=${listen?16:20}/></button>
    <span class=${"sqg2-wave"+(listen?" on":talking?" talk":"")}><i></i><i></i><i></i><i></i><i></i><i></i></span><span class="sqg2-st">${listen?"Seni dinliyorum":busy?"Düşünüyorum":talking?"Anlatıyorum · durdurmak için mikrofona dokun":"Konuşmak için mikrofona dokun"}</span>
    ${talking&&html`<button type="button" class="sqg2-ib" title="Susmasını sağla" onClick=${()=>{VOX.stop();setTalking(false)}}><${Icon} n="stop" s=${15}/></button>`}</div>
   ${res&&res.ozet&&res.ozet.length>0&&html`<div class="sqg-card"><div class="sqg-ct"><${Icon} n="list" s=${13}/> Özet</div><ul>${res.ozet.map((o,i)=>html`<li key=${i}><${SqHL} text=${o} words=${words}/></li>`)}</ul>${words.length>0&&html`<div class="sqg-tags">${words.map(w=>html`<span key=${w}>${w}</span>`)}</div>`}</div>`}
   ${res&&res.komut&&html`<div class="sqg-card cmd"><div class="sqg-ct"><${Icon} n="wand" s=${13}/> Komut hazır</div><p><${SqHL} text=${res.komut} words=${words}/></p>
    <div class="sqg-cb"><button class="btn s" onClick=${()=>useCmd(true)}><${Icon} n="play" s=${14}/> Bununla başlat</button><button class="btn g s" onClick=${()=>useCmd(false)}><${Icon} n="edit" s=${14}/> Yazı alanına koy</button></div></div>`}
   <form class="sqg-in" onSubmit=${e=>{e.preventDefault();ask(txt.trim(),false)}}><input value=${txt} placeholder="ya da buraya yaz…" aria-label="Mesaj" onInput=${e=>setTxt(e.target.value)}/><button aria-label="Mesajı gönder" class="cp-send" disabled=${busy||!txt.trim()}><${Icon} n="arrowUp" s=${15} w=${2.3}/></button></form>
  </div>`}
 </div></div>`;
}

/* ================= v5.76 — YENİ SOHBET, ORTAM (DEPO) SEÇİCİ, PROJEYE EKLE, SIK KULLANILANLAR =================
   Claude Code (claude.ai/code) ve ChatGPT Codex mantığı: her sohbet bir ortamda (depo + dal) çalışır; aynı projede
   yeni sohbet tertemiz başlar ama dosyalar korunur. Ortam seçimi giriş kutusunun altındaki depo seçici gibidir. */
/* v5.80 — Oturumlar (Claude Code / Codex): her çalışma bir oturumdur; sol menüde çalışma alanına (depo) göre gruplanır,
   en son yapılana göre sıralanır. İş arka planda (sunucu işi) sürer; durum simgesi sürüyor / bitti / hata gösterir. */
const SESS_MAX=40,SNAP_MAX=10;
const sessKey=a=>"sessions:"+(a||"guest");
const sessList=a=>{const v=LS.get(sessKey(a),[]);return Array.isArray(v)?v.filter(x=>x&&x.key):[]};
const sessEmit=()=>dispatchEvent(new Event("gm:sessions"));
function sessPut(a,rec){const list=sessList(a),old=list.find(x=>x.key===rec.key)||{};const n={...old,...rec,u:Date.now()};LS.set(sessKey(a),[n,...list.filter(x=>x.key!==rec.key)].sort((x,y)=>(y.at||0)-(x.at||0)).slice(0,SESS_MAX));sessEmit();return n}
function sessPatch(a,key,patch){const list=sessList(a),i=list.findIndex(x=>x.key===key);if(i<0)return;list[i]={...list[i],...patch,u:Date.now()};LS.set(sessKey(a),list);sessEmit()}
function sessDel(a,key){LS.set(sessKey(a),sessList(a).filter(x=>x.key!==key));LS.set("sessGone:"+(a||"guest"),[{key,u:Date.now()},...(LS.get("sessGone:"+(a||"guest"),[])||[]).filter(g=>g.key!==key)].slice(0,80));LS.del("sessSnap:"+key);sessEmit()}
// v5.88 — Geçmiş hesapla eşitlenir: sunucudaki daha yeni kayıt kazanır, silinenler her cihazdan kalkar
async function sessPull(a){if(!a||a==="guest"||!API)return;try{const j=await api("GET","/api/me/sessions");const list=sessList(a),by=new Map(list.map(x=>[x.key,x]));let ch=false;
  for(const it of j.items||[]){const l=by.get(it.key),lu=l?.u||l?.at||0;if(it.deleted){if(l&&lu<it.u){by.delete(it.key);ch=true}continue}if(!l||it.u>lu){by.set(it.key,{...(l||{}),...it.data,u:it.u});ch=true}}
  if(ch){LS.set(sessKey(a),[...by.values()].sort((x,y)=>(y.at||0)-(x.at||0)).slice(0,SESS_MAX));sessEmit()}}catch(e){}}
let sessPushT=0;function sessPush(a){if(!a||a==="guest"||!API)return;clearTimeout(sessPushT);sessPushT=setTimeout(()=>{const items=sessList(a).map(x=>({...x,u:x.u||x.at||Date.now()}));api("PUT","/api/me/sessions",{items,gone:LS.get("sessGone:"+a,[])||[]}).catch(()=>{})},2000)}
function sessSnap(a,key,st){if(!st||(!st.html&&!(st.msgs||[]).length))return;const keep=sessList(a).slice(0,SNAP_MAX).map(x=>x.key);const idx=(LS.get("sessSnaps:"+(a||"guest"),[])||[]).filter(k=>k!==key);
 for(const k of idx)if(!keep.includes(k))LS.del("sessSnap:"+k);const {msgs,...rest}=st;LS.set("sessSnap:"+key,rest);LS.set("sessSnaps:"+(a||"guest"),[key,...idx.filter(k=>keep.includes(k))])}
const sessWs=st=>st.gitContext?.source==="github"&&st.gitContext.repo?{kind:"github",id:"gh:"+st.gitContext.repo,label:st.gitContext.repo}:st.appId?{kind:"gitmapp",id:"app:"+st.appId,label:st.title||"Adsız proje"}:{kind:"draft",id:"draft",label:"Taslaklar"};
// Otomatik devam yalnız aynı sekmenin gerçek yenilemesinde; yeni açılış ve giriş boş başlar.
const WORKSPACE_LAUNCH={hash:location.hash,search:location.search,returnTo:LS.get("afterAuth",""),reload:(()=>{try{return performance.getEntriesByType("navigation")[0]?.type==="reload"}catch{return false}})()};
const workspaceTransient=new Map(),workspaceChats=new Map();
const workspaceTabKey=account=>"gms_workspace:"+account;
function workspaceReadTab(account){try{const value=JSON.parse(sessionStorage.getItem(workspaceTabKey(account))||"null");return value&&value.account===account&&(!value.scope||JSON.parse(value.scope)[0]===account)?value:null}catch{return null}}
function workspaceWriteTab(account,patch){try{sessionStorage.setItem(workspaceTabKey(account),JSON.stringify({...workspaceReadTab(account),account,...patch}));return true}catch{return false}}
function workspaceChat(account){return workspaceChats.has(account)?workspaceChats.get(account):LS.get("activeChat:"+account,null)}
function workspaceSetChat(account,thread){workspaceChats.set(account,thread);LS.set("activeChat:"+account,thread);workspaceWriteTab(account,{chat:thread})}
function workspaceForgetTab(account){try{sessionStorage.removeItem(workspaceTabKey(account))}catch{}workspaceTransient.delete(account);workspaceChats.delete(account)}
function workspaceBlank(){return {html:"",title:"",emoji:"✨",color:"#5e5ce6",msgs:[],appId:null,gitContext:null,draftId:crypto.randomUUID()}}
function workspaceArchive(account,project){
 if(!project)return true;
 const key=studioScope(account,project),msgs=project.msgs||[],input=LS.get("studioInput:"+key,"");
 if(!project.html&&!project.title&&!msgs.length&&!input&&!LS.get("cp:"+key,[]).length)return true;
 const {msgs:_,...snapshot}=project;
 // Başlangıcı temizlemeden önce iki geri açma yolunu da yaz; saklama başarısızsa son taslağın üzerine yazma.
 if(!LS.set("sessSnap:"+key,snapshot)||!LS.set("studioMsgs:"+key,msgs))return false;
 if(!project.appId){
  const indexKey="localDrafts:"+account,index=LS.get(indexKey,[]);
  if(!LS.set("localDraft:"+key,project)||!LS.set(indexKey,[{id:project.draftId,title:project.title||"Adsız proje"},...index.filter(item=>item.id!==project.draftId)]))return false;
 }
 if(!sessList(account).some(item=>item.key===key)){
  const prompt=String(msgs.find(item=>item.role==="user"&&item.content)?.content||input||"");
  sessPut(account,{key,kind:"dev",appId:project.appId||null,draftId:project.draftId,git:project.gitContext||null,title:project.title||"",emoji:project.emoji,color:project.color,ws:sessWs(project),name:project.title||prompt.slice(0,46)||"Adsız çalışma",prompt:prompt.slice(0,80),status:"idle",at:Date.now()});
 }
 const retained=sessList(account).some(item=>item.key===key);
 if(retained)sessSnap(account,key,project);
 return retained;
}
const CONVERSATION_OAUTH_KEY="gm:conversation-oauth";
function conversationOAuthReturn(account,hash){
 try{
  const saved=JSON.parse(sessionStorage.getItem(CONVERSATION_OAUTH_KEY)||"null");
  const route=hash.slice(1).split("?")[0];
  if(saved?.account!==account||Date.now()-saved.at>15*60*1000)return null;
  if(![saved.provider+"-baglandi","google-baska-hesap","github-anahtar","baglanti-kapali","oturum-sona-erdi","auth-hata","auth-eposta-yok"].includes(route))return null;
  if(saved.scope&&JSON.parse(saved.scope)[0]!==account)return null;
  return {...saved,route};
 }catch{return null}
}
function workspacePrepareEntry(account,{reload=false,forceFresh=false,hash="",search="",returnTo=""}={}){
 const store="studio:"+account,stored=LS.get(store,null)||(account==="guest"?LS.get("studio",null):null);
 const old=stored?{...stored,draftId:stored.draftId||crypto.randomUUID()}:null;
 const route=hash.replace(/^#/,"").split("?")[0];
 const guest=account!=="guest"?LS.get("studio:guest",null):null;
 const claim=!!((forceFresh||route.startsWith("auth="))&&guest?.draftId&&guest.draftId===LS.get("claimDraft",null));
 const linkReturn=!!conversationOAuthReturn(account,hash)||["github-dallar","github-baglandi","google-baglandi","google-workspace-ok","google-workspace-hata","posta","canva-baglandi","github-anahtar","google-baska-hesap"].includes(route)||["baglanti-kapali","oturum-sona-erdi"].includes(route)&&!!workspaceReadTab(account)?.studioConnections;
 const authDestination=route.startsWith("auth=")&&returnTo&&!["ana","studio"].includes(returnTo);
 const dotReturn=route==="dot"&&new URLSearchParams(hash.split("?")[1]||"").has("supabase");
 const explicitRoute=new URLSearchParams(search).has("sector-template")||(!["","ana","studio"].includes(route)&&!route.startsWith("auth="))||hash.includes("?")||!!authDestination;
 const tab=forceFresh?null:workspaceReadTab(account);
 const resume=!forceFresh&&!claim&&((reload&&!!tab&&!route.startsWith("auth="))||linkReturn||dotReturn);
 let project=null;
 if(claim)project={...guest,msgs:[],appId:null,gitContext:null};
 else if(resume){
  if(tab?.scope){
   project=old&&studioScope(account,old)===tab.scope?old:LS.get("localDraft:"+tab.scope,null)||LS.get("sessSnap:"+tab.scope,null);
   if(project)project={...project,msgs:LS.get("studioMsgs:"+tab.scope,project.msgs||[])};
  }else if(linkReturn||dotReturn)project=old;
 }
 project=project||workspaceBlank();
 const scope=studioScope(account,project),needsArchive=old&&studioScope(account,old)!==scope;
 const archived=!needsArchive||workspaceArchive(account,old);
 const persisted=archived&&LS.set(store,project);
 if(!persisted)workspaceTransient.set(account,project);else workspaceTransient.delete(account);
 const chat=resume?(tab?.chat||LS.get("activeChat:"+account,null)||crypto.randomUUID()):crypto.randomUUID();
 workspaceSetChat(account,chat);
 const cp=resume&&tab?!!tab.cp:!claim&&LS.get("cpOpen",false)===true;
 workspaceWriteTab(account,{scope,chat,cp});
 if(account!=="guest")LS.del("claimDraft");
 return {fresh:!resume&&!claim,claim,resume,keepRoute:explicitRoute||linkReturn||claim,cp,project,persisted};
}
const sessBranchName=t=>"gitmapp/"+slugify2(t||"oturum").slice(0,28)+"-"+Math.random().toString(16).slice(2,6);
const NS_MODES=[["hizli","Hızlı","Doğrudan yazar; küçük ve orta işler","codeXml"],["planli","Plan","Önce plan çıkarır, onayından sonra yazar","plan"],["ajan","Ajan","Adım adım kendisi ilerler, kontrol eder","bot"]];
const nsAgo=t=>{if(!t)return"";const d=(Date.now()-new Date(t).getTime())/1000;return d<60?"şimdi":d<3600?Math.max(1,Math.round(d/60))+" dk":d<86400?Math.round(d/3600)+" sa":Math.round(d/86400)+" gün"};
function NewSession({close,chats,myApps,auth,initial={},onStart,openGh,openAuth}){
 const last=LS.get("nsLast",{})||{};
 const canSame=!!(chats&&(chats.project.html||chats.active.n));
 const [kind,setKind]=useState(initial.kind||(canSame?"ayni":"bos"));
 const [mode,setMode]=useState(initial.mode||last.mode||((LS.get("studioPrefs",{})||{}).mode)||"hizli");
 const [tab,setTab]=useState(initial.tab||last.env?.type||"github");
 const [env,setEnv]=useState(initial.kind==="depo"?null:last.env||null);
 const [q,setQ]=useState(""),[text,setText]=useState(initial.text||"");
 const [useBranch,setUseBranch]=useState(last.branch!==false);const [bname,setBname]=useState("");
 const [gh,setGh]=useState(null);const taRef=useRef(null),qRef=useRef(null);
 useEffect(()=>{setTimeout(()=>(initial.kind==="depo"?qRef:taRef).current?.focus(),60)},[]);
 const [attempt,retryRepos]=useState(0),[repoName,setRepoName]=useState(""),[creating,setCreating]=useState(false),[createError,setCreateError]=useState("");
 useEffect(()=>{
  if(kind!=="depo"||tab!=="github"||!auth.user)return;
  let current=true;setGh({loading:true});
  async function loadRepos(){
   let page=1;
   const repos=new Map();
   try{
    while(current&&page){
     const data=await api("GET","/api/me/github/repos"+(page===1?"":"?page="+page));
     if(!current)return;
     for(const repo of data.repos||[])repos.set(repo.full_name,repo);
     page=data.nextPage;
     setGh({...data,repos:[...repos.values()],loadingMore:!!page});
    }
   }catch(error){if(current)setGh({error:error.message,repos:[...repos.values()]})}
  }
  loadRepos();
  return ()=>{current=false};
 },[kind,tab,auth.user?.id,attempt]);
 async function createRepo(){
  if(creating||!repoName.trim())return;
  setCreating(true);setCreateError("");
  try{const repo=await api("POST","/api/me/github/repos",{name:repoName.trim()});
   setGh(previous=>({...previous,repos:[repo,...(previous?.repos||[])]}));setQ("");setEnv({...repo,type:"github"});setRepoName("");
  }catch(error){setCreateError(error.message)}finally{setCreating(false)}
 }
 const ql=q.trim().toLowerCase();
 const apps=(myApps||[]).filter(a=>!ql||String(a.title||"").toLowerCase().includes(ql)).slice(0,30);
 const own=r=>!gh?.login||r.full_name.split("/")[0].toLowerCase()===gh.login.toLowerCase();
 const repos=(gh?.repos||[]).filter(r=>!ql||r.full_name.toLowerCase().includes(ql)||(r.description||"").toLowerCase().includes(ql));
 const ready=!creating&&(kind!=="depo"||env?.type===tab);
 const branchable=!!auth.user&&(kind==="depo"||kind==="ayni");
 const autoName=useMemo(()=>sessBranchName(kind==="depo"?env?.title||env?.name||env?.full_name?.split("/")[1]:chats?.project.title),[kind,env?.id,env?.full_name]);
 const branch=branchable&&useBranch?(bname.trim()||autoName):null;
 const curBr=chats?.project.branch||null,mainBr=chats?.project.base||"main",onWork=kind==="ayni"&&!!curBr&&curBr!==mainBr;
 const [fromWork,setFromWork]=useState(false);
 const baseName=kind==="ayni"?(onWork?(fromWork?curBr:mainBr):(curBr||(chats?.project.source==="github"?"":"main"))):env?.type==="github"?env.default_branch:"main";
 const envLabel=kind==="ayni"?(chats?.project.title||"Açık proje"):kind==="bos"?"Boş sayfa · yeni proje":env?(env.type==="github"?env.full_name:env.title):"Depo seç";
 const go=()=>{if(!ready)return;onStart({kind,mode,text:text.trim(),branch,env:kind==="depo"?env:null,from:kind==="ayni"&&onWork?baseName:null})};
 const key=e=>{if(e.key==="Enter"&&(e.metaKey||e.ctrlKey||!e.shiftKey)&&e.target.tagName==="TEXTAREA"&&!e.nativeEvent?.isComposing){e.preventDefault();go()}};
 const card=(k,ic,t,d,dis)=>html`<button type="button" role="radio" aria-checked=${kind===k} class=${"ns-card"+(kind===k?" on":"")} disabled=${dis} data-k=${k} onClick=${()=>{setKind(k);if(k==="depo")setTimeout(()=>qRef.current?.focus(),40)}}><span class="ns-ic"><${EcosystemIcon} name=${ic} s=${20}/></span><span><b>${t}</b><small>${d}</small></span></button>`;
 return html`<div class="drawer ns-bg" onClick=${close}><section class="ns glass" role="dialog" aria-modal="true" aria-labelledby="ns-h" onClick=${e=>e.stopPropagation()} onKeyDown=${e=>{if(e.key==="Escape"){e.preventDefault();close()}}}>
  <header class="ns-head"><span class="ns-badge"><${EcosystemIcon} name="newchat" s=${20}/></span><div><h2 id="ns-h">Yeni çalışma</h2><p>Nerede çalışacağını seç: her çalışma kendi dalında ilerler, Geçmiş'te izlenir ve sekmeyi kapatsan da sunucuda kaydedilir.</p></div><button type="button" class="ib" aria-label="Kapat" onClick=${close}><${Icon} n="x" s=${16}/></button></header>
  <div class="ns-cards" role="radiogroup" aria-label="Başlangıç">
   ${card("ayni","chats","Bu projede yeni sohbet",canSame?(chats.project.title||"Açık proje")+(chats.project.branch?" · "+chats.project.branch:"")+" · dosyalar ve kaynaklar korunur":"Önce Stüdyo'da bir proje aç",!canSame)}
   ${card("bos","idea","Yeni proje","Tertemiz yeni proje; ilk üretimde Gitmapp deposu oluşur")}
   ${card("depo","environment","Depodan proje başlat","Gitmapp projen ya da GitHub deposu")}
  </div>
  ${kind==="depo"&&html`<div class="ns-env" aria-label="Çalışma alanı seçimi">
   <div class="ns-env-top"><div class="ccpop-seg" role="tablist" aria-label="Depo kaynağı"><button type="button" role="tab" aria-selected=${tab==="gitmapp"} class=${tab==="gitmapp"?"on":""} onClick=${()=>setTab("gitmapp")}><${Icon} n="cloud" s=${13}/> Gitmapp</button><button type="button" role="tab" aria-selected=${tab==="github"} class=${tab==="github"?"on":""} onClick=${()=>setTab("github")}><${Icon} n="github" s=${13}/> GitHub</button></div>
    <label class="ccpop-q ns-q"><${Icon} n="search" s=${14}/><input ref=${qRef} value=${q} onInput=${e=>setQ(e.target.value)} placeholder=${tab==="github"?"Depo ara…":"Proje ara…"} aria-label="Depo ara"/></label></div>
   <div class="ns-list" role="listbox" aria-label=${tab==="github"?"GitHub depoları":"Gitmapp projeleri"}>
    ${tab==="gitmapp"?(!auth.user?html`<p class="ns-empty">Gitmapp depoların için <button type="button" class="lnk" onClick=${()=>{close();openAuth("Gitmapp depolarını görmek için giriş yap.")}}>giriş yap</button>.</p>`:html`${apps.length?apps.map(a=>{const on=env?.type==="gitmapp"&&env.id===a.id;return html`<button type="button" role="option" aria-selected=${on} key=${a.id} class=${"ns-row"+(on?" on":"")} onClick=${()=>setEnv({type:"gitmapp",id:a.id,title:a.title||"Adsız proje"})}><${AppIcon2} emoji=${a.emoji} color=${a.color} size=${26}/><span><b>${a.title||"Adsız proje"}</b><small>${a.status==="published"?"Yayında":a.github_repo?"GitHub'a bağlı":"Gitmapp deposu"}${a.updated?" · "+nsAgo(a.updated)+" önce":""}</small></span>${on&&html`<${Icon} n="check" s=${15}/>`}</button>`}):html`<p class="ns-empty">${ql?"Aramana uyan proje yok.":"Henüz Gitmapp deposu yok."}</p>`}
     <button type="button" class="ns-row ns-create" onClick=${()=>setKind("bos")}><span class="ns-repo"><${Icon} n="plus" s=${15}/></span><span><b>Yeni Gitmapp deposu oluştur</b><small>Boş sayfayla başlar; ilk üretimde depo ve main dalı açılır</small></span></button>`)
    :!auth.user?html`<p class="ns-empty">GitHub depoları için <button type="button" class="lnk" onClick=${()=>{close();openAuth("GitHub depolarını görmek için giriş yap.")}}>giriş yap</button>.</p>`
    :gh?.loading?html`<p class="ns-empty"><span class="ccspin"></span> Depolar yükleniyor…</p>`
    :gh?.setup==="account"?html`<p class="ns-empty">GitHub hesabın bağlı değil. <button type="button" class="lnk" onClick=${()=>{close();openGh()}}>GitHub'ı bağla</button></p>`
    :gh?.error?html`<p class="ns-empty" role="alert">${gh.error} <button type="button" class="lnk" onClick=${()=>retryRepos(n=>n+1)}>Tekrar dene</button></p>`
    :repos.length?repos.map(r=>{const on=env?.type==="github"&&env.full_name===r.full_name;const mine=own(r);return html`<button type="button" role="option" aria-selected=${on} key=${r.full_name} disabled=${!mine} title=${mine?"":"Yalnızca kendi hesabındaki depolarda dal açılabilir"} class=${"ns-row"+(on?" on":"")} onClick=${()=>setEnv({type:"github",full_name:r.full_name,name:r.name,default_branch:r.default_branch,url:r.url})}><span class="ns-repo"><${EcosystemIcon} name="repo" s=${16}/></span><span><b>${r.full_name}</b><small>${r.private?"Özel":"Herkese açık"} · ${r.default_branch}${r.pushed_at?" · "+nsAgo(r.pushed_at)+" önce":""}${r.description?" · "+r.description:""}</small></span>${on&&html`<${Icon} n="check" s=${15}/>`}</button>`}):html`<p class="ns-empty">${ql?"Aramana uyan depo yok.":"Yazma yetkin olan depo bulunamadı."}</p>`}
   </div>
   ${tab==="github"&&gh?.repos&&!gh.error&&!gh.setup&&!gh.loadingMore&&html`<div class="ns-create-repo"><input class="in" aria-label="Yeni özel depo adı" maxLength="100" placeholder="Yeni özel depo adı" value=${repoName} onInput=${e=>setRepoName(e.target.value)}/><button type="button" class="btn g s" disabled=${creating||!repoName.trim()} onClick=${createRepo}>${creating?"Oluşturuluyor…":"Özel depo oluştur"}</button></div>`}
   ${createError&&html`<p role="alert">${createError}</p>`}
  </div>`}
  ${onWork&&branchable&&useBranch&&html`<div class="ns-from" role="radiogroup" aria-label="Başlangıç sürümü"><b>Nereden başlasın?</b>
   <button type="button" role="radio" aria-checked=${!fromWork} class=${"ns-from-o"+(!fromWork?" on":"")} onClick=${()=>setFromWork(false)}><span><b>Ana sürümden (${mainBr})</b><small>Önerilen · açık çalışmadaki değişiklikler bu çalışmada olmaz; ikisi ayrı ilerler</small></span></button>
   <button type="button" role="radio" aria-checked=${fromWork} class=${"ns-from-o"+(fromWork?" on":"")} onClick=${()=>setFromWork(true)}><span><b>Açık çalışmanın üzerinden (${curBr})</b><small>Bu çalışma, açık çalışmanın değişikliklerine dayanır; önce o birleşmeli</small></span></button></div>`}
  ${branchable&&html`<div class="ns-branch"><label class="ns-br-tg"><input type="checkbox" checked=${useBranch} onChange=${e=>setUseBranch(e.target.checked)}/><${EcosystemIcon} name="branch" s=${15}/><span>Yeni dalda çalış</span></label>${useBranch&&html`<input class="in" value=${bname} placeholder=${autoName} onInput=${e=>setBname(e.target.value.replace(/\s/g,"-").slice(0,120))} aria-label="Dal adı"/><small>${baseName?"← "+baseName:""}</small>`}</div>`}
  <div class="ns-modes" role="radiogroup" aria-label="Çalışma modu">${NS_MODES.map(([k,l,d,ic])=>html`<button type="button" role="radio" aria-checked=${mode===k} key=${k} data-m=${k} class=${"ns-mode"+(mode===k?" on":"")} onClick=${()=>setMode(k)}>${ic==="plan"?html`<${EcosystemIcon} name="plan" s=${16}/>`:html`<${Icon} n=${ic} s=${16}/>`}<span><b>${l}</b><small>${d}</small></span></button>`)}</div>
  <div class="ns-compose-context" aria-label="Çalışmanın hedefi"><${Icon} n=${env?.type==="github"?"github":"cloud"} s=${15}/><b title=${envLabel}>${envLabel}</b>${(branch||env?.default_branch)&&html`<span title=${branch||env.default_branch}><${Icon} n="branch" s=${14}/>${branch||env.default_branch}</span>`}${kind==="depo"&&env?.type==="github"&&html`<button type="button" class="btn g s" style=${{marginLeft:"auto"}} onClick=${()=>{const repo=env.full_name;close();dispatchEvent(new CustomEvent("gm:repo-pipeline",{detail:{tab:"repo",repo}}))}}><${Icon} n="compass" s=${13}/> Önizle & Amaç Planla</button>`}</div>
  <div class="ns-compose prompt-editor">
   <textarea ref=${taRef} class="ns-ta prompt-one-line" rows="1" wrap="off" enterKeyHint="send" value=${text} onInput=${e=>setText(e.target.value.slice(0,4000))} onKeyDown=${key} placeholder=${mode==="planli"?"Ne planlayalım? Örn. randevu ve ödeme akışı olan kuaför uygulaması":"İlk mesaj (isteğe bağlı) · Enter ile başlat"} aria-label="İlk mesaj"></textarea>
   <${PromptControls} buttonClass="ns-go" sendLabel=${text.trim()?"Gönder":"Çalışmayı başlat"} disabled=${!ready} onSend=${go}/>
  </div>
  <div class="ns-foot"><button type="button" class="btn g s" onClick=${close}>Vazgeç</button></div>
 </section></div>`;
}
function AddToProject({page,myApps,auth,close,onPick,openAuth}){
 const [q,setQ]=useState("");const ql=q.trim().toLowerCase();
 const apps=(myApps||[]).filter(a=>a.id!==page.appId&&(!ql||String(a.title||"").toLowerCase().includes(ql))).slice(0,40);
 return html`<${Modal} close=${close} w=${520}><div class="atp"><h2 class="auth-h"><${EcosystemIcon} name="repo" s=${20}/> Sayfayı projeye ekle</h2>
  <p class="auth-s">“${page.title}” sayfası seçtiğin projeye yeni bir ekran olarak eklenir: menüye bağlantı konur, tasarımı projeye uydurulur. Bu sayfa ayrı taslak olarak da saklanır.</p>
  ${!auth.user?html`<button class="btn" onClick=${()=>{close();openAuth("Sayfayı bir projeye eklemek için giriş yap.")}}>Giriş yap</button>`:html`<label class="ccpop-q ns-q"><${Icon} n="search" s=${14}/><input value=${q} onInput=${e=>setQ(e.target.value)} placeholder="Proje ara…" aria-label="Proje ara"/></label>
  <div class="ns-list" role="listbox" aria-label="Projeler">${apps.length?apps.map(a=>html`<button type="button" role="option" key=${a.id} class="ns-row" onClick=${()=>onPick(a)}><${AppIcon2} emoji=${a.emoji} color=${a.color} size=${26}/><span><b>${a.title||"Adsız proje"}</b><small>${a.url?"Yayında":"Bulutta kayıtlı"}</small></span><${Icon} n="chevRight" s=${15}/></button>`):html`<p class="ns-empty">${ql?"Aramana uyan proje yok.":"Eklenecek başka bir kayıtlı proje yok. Önce bir projeyi kaydet."}</p>`}</div>`}
 </div><//>`;
}
/* ================= v5.69 SİHİRLİ İMLEÇ ================= */
// Ekranlar bağlam kısayollarını buraya kaydeder; imleç açılırken en güncel listeyi okur.
const ORB={ctx:null};
function useOrbContext(build){
 const ref=useRef(build);ref.current=build;
 useEffect(()=>{const tok={get:()=>ref.current()};ORB.ctx=tok;dispatchEvent(new Event("gm:orb"));return()=>{if(ORB.ctx===tok){ORB.ctx=null;dispatchEvent(new Event("gm:orb"))}}},[]);
 useEffect(()=>{dispatchEvent(new Event("gm:orb"))});
}
const ORB_S=56,ORB_M=14,ORB_HOLD=260;
const orbVibe=ms=>{try{navigator.vibrate&&navigator.vibrate(ms)}catch(e){}};
const orbCalm=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
const orbWait=ms=>new Promise(r=>setTimeout(r,ms));
function orbBounds(){return {left:8,right:Math.max(8,innerWidth-ORB_S-8),top:8,bottom:Math.max(8,innerHeight-ORB_S-8)}}
function orbHome(p){const b=orbBounds();const x=Number.isFinite(p?.x)?Math.max(b.left,Math.min(b.right,p.x*innerWidth)):(p?.side==="l"?ORB_M:innerWidth-ORB_M-ORB_S);return {x,y:Math.max(b.top,Math.min(b.bottom,(p?.y??.58)*innerHeight))}}
// Halka yerleşimi: öğeler orbdan ekranın ortasına doğru bir yay üzerinde; sığmayanlar dış halkaya geçer.
function orbLayout(n,ox,oy,dir,spread,radii,gap=66){
 const pts=[];let left=n,k=0;
 while(left>0){
  const r=radii[Math.min(k,radii.length-1)]+(k>=radii.length?(k-radii.length+1)*66:0);
  const cap=Math.max(1,Math.floor(spread*r/gap)+1),m=Math.min(left,cap);
  const sp=m>1?Math.min(spread,(m-1)*gap/r):0;
  for(let j=0;j<m;j++){const a=dir-sp/2+(m>1?sp*j/(m-1):0);pts.push({x:ox+r*Math.cos(a),y:oy+r*Math.sin(a)})}
  left-=m;k++;
 }
 const H=30;
 return pts.map(p=>{const x=Math.max(H+6,Math.min(innerWidth-H-6,p.x)),y=Math.max(H+8,Math.min(innerHeight-H-14,p.y));return {x,y,a:Math.atan2(y-oy,x-ox),d:Math.hypot(x-ox,y-oy)}});
}
function orbSpread(oy){const near=Math.min(oy,innerHeight-oy);return near<190?1.7:near<300?2.4:3.05}
const angDiff=(a,b)=>{let d=Math.abs(a-b)%(2*Math.PI);return d>Math.PI?2*Math.PI-d:d};

function MagicOrb({items,ctxLabel,run,ctx,toast,openCopilot,hidden}){
 const [pos,setPos]=useState(()=>{const p=LS.get("orbPos",null);return p&&(Number.isFinite(p.x)||p.side==="l"||p.side==="r")?p:{side:"r",y:.84}});
 const [phase,setPhase]=useState("idle");// idle | open | swipe | fly | done
 const [levels,setLevels]=useState([]);const [sel,setSel]=useState(-1);const [ask,setAsk]=useState(false);
 const [rest,setRest]=useState(false);const [busy,setBusy]=useState(false);const [ctxState,setCtxState]=useState(null);const [,reflow]=useState(0);
 const orbEl=useRef(null),ringEl=useRef(null),trailEl=useRef(null),hintEl=useRef(null);
 const g=useRef(null),hold=useRef(null),dwell=useRef(null),restT=useRef(null),lastTap=useRef(0),selRef=useRef(-1),levelsRef=useRef([]),phaseRef=useRef("idle"),busyRef=useRef(false);
 levelsRef.current=levels;phaseRef.current=phase;selRef.current=sel;
 const home=orbHome(pos);
 const place=(x,y,how)=>{const el=orbEl.current;if(!el)return;el.dataset.move=how||"";el.style.transform="translate3d("+x+"px,"+y+"px,0)"};
 useEffect(()=>{if(phase==="idle"||phase==="open"||phase==="swipe")place(home.x,home.y,phase==="idle"?"spring":"")},[pos.side,pos.x,pos.y,phase]);
 useEffect(()=>{const r=()=>{reflow(x=>x+1);const h=orbHome(pos);if(phaseRef.current==="idle")place(h.x,h.y,"")};addEventListener("resize",r);return()=>removeEventListener("resize",r)},[pos]);
 const wake=()=>{setRest(false);clearTimeout(restT.current);restT.current=setTimeout(()=>{if(phaseRef.current==="idle"&&!g.current)setRest(true)},4200)};
 useEffect(()=>{wake();return()=>clearTimeout(restT.current)},[]);
 // Bağlam durumu (ör. Stüdyo'da seçim modu) ve arka plandaki iş: bitince imleç kendiliğinden haber verir.
 useEffect(()=>{
  const sync=()=>{const s=ORB.ctx?.get()?.state||null;setCtxState(o=>JSON.stringify(o&&{...o,exit:0})===JSON.stringify(s&&{...s,exit:0})?o:s);
   const b=!!(window.__gmStudio||{}).calisiyor;if(b!==busyRef.current){const was=busyRef.current;busyRef.current=b;setBusy(b);if(was&&!b&&phaseRef.current==="idle"){setPhase("done");orbVibe([8,40,8]);setTimeout(()=>setPhase(p=>p==="done"?"idle":p),1100)}}};
  sync();addEventListener("gm:orb",sync);addEventListener("gm:studio",sync);const t=setInterval(sync,1500);
  return()=>{removeEventListener("gm:orb",sync);removeEventListener("gm:studio",sync);clearInterval(t)};
 },[]);
 const usage=()=>LS.get("orbUse",{})||{};
 const ordered=list=>{const u=usage();return list.map((it,i)=>({it,i})).sort((a,b)=>(b.it.pin?1e6:0)-(a.it.pin?1e6:0)||(u[b.it.id]||0)-(u[a.it.id]||0)||a.i-b.i).map(x=>x.it).slice(0,9)};
 const rootLevel=()=>{const c=home.x+ORB_S/2,m=home.y+ORB_S/2;const dir=Math.atan2(innerHeight/2-m,innerWidth/2-c);const list=ordered(items());return {items:list,pts:orbLayout(list.length,c,m,dir,orbSpread(m),[100,182],80),ox:c,oy:m,label:ctxLabel||""}};
 const kidLevel=(it,pt,from)=>{const list=ordered(it.kids());const dir=Math.atan2(pt.y-from.oy,pt.x-from.ox)*.55+Math.atan2(innerHeight/2-pt.y,innerWidth/2-pt.x)*.45;return {items:list,pts:orbLayout(list.length,pt.x,pt.y,dir,Math.min(2.8,orbSpread(pt.y)+.35),[96,176],80),ox:pt.x,oy:pt.y,label:it.label,parent:{it,pt}}};
 function setP(p){ringEl.current?.style.setProperty("--p",p.toFixed(3))}
 function trail(x,y,on){const t=trailEl.current;if(!t)return;const L=levelsRef.current[levelsRef.current.length-1];if(!on||!L){t.style.opacity=0;return}const dx=x-L.ox,dy=y-L.oy;t.style.opacity=Math.min(1,Math.hypot(dx,dy)/60);t.style.transform="translate("+L.ox+"px,"+L.oy+"px) rotate("+Math.atan2(dy,dx)+"rad)";t.style.width=Math.hypot(dx,dy)+"px"}
 function hint(text){const h=hintEl.current;if(!h)return;h.textContent=text||"";h.dataset.on=text?"1":""}
 function open(mode){if(ask)setAsk(false);const L=rootLevel();if(!L.items.length)return;setLevels([L]);setSel(-1);setPhase(mode);setP(0);setRest(false);orbVibe(mode==="swipe"?12:6)}
 function close(){clearTimeout(dwell.current);setLevels([]);setSel(-1);setPhase(p=>p==="open"||p==="swipe"?"idle":p);trail(0,0,false);hint("");wake()}
 function pop(){const ls=levelsRef.current;if(ls.length>1){setLevels(ls.slice(0,-1));setSel(-1);setP(0);orbVibe(5)}else close()}
 function bump(id){const u=usage();u[id]=(u[id]||0)+1;LS.set("orbUse",u)}
 async function flyTo(el){
  const r=el.getBoundingClientRect();if(!r.width||r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth)return false;
  setPhase("fly");place(r.left+r.width/2-ORB_S/2,r.top+r.height/2-ORB_S/2,orbCalm()?"":"fly");await orbWait(orbCalm()?60:520);
  orbEl.current?.classList.add("press");await orbWait(170);orbEl.current?.classList.remove("press");return true;
 }
 async function fire(it,idx){
  const L=levelsRef.current[levelsRef.current.length-1];
  if(it.kids){const pt=L.pts[idx];setLevels(ls=>[...ls,kidLevel(it,pt,L)]);setSel(-1);setP(0);orbVibe(9);return}
  bump(it.id);setLevels([]);setSel(-1);trail(0,0,false);hint("");
  if(it.ask){setPhase("idle");setAsk(true);return}
  const target=it.sel&&document.querySelector(it.sel);
  if(target)await flyTo(target);else setPhase("fly");
  try{await it.run?.()}catch(e){toast(e.message||"Bu kısayol çalıştırılamadı")}
  setPhase("done");orbVibe(8);await orbWait(orbCalm()?250:720);setPhase("idle");wake();
 }
 // Parmak hareketi: basılı tut → halka açılır; parmağı kaldırmadan bir yöne kaydır → o düğme büyür, diğerleri birlikte söner; bırak → çalışır.
 function track(x,y){
  const ls=levelsRef.current,L=ls[ls.length-1];if(!L)return;
  const dx=x-L.ox,dy=y-L.oy,d=Math.hypot(dx,dy),a=Math.atan2(dy,dx);trail(x,y,true);
  let best=-1,bd=9;L.pts.forEach((p,i)=>{const s=angDiff(a,p.a)+Math.abs(d-p.d)/900;if(s<bd){bd=s;best=i}});
  const ok=d>26&&best>=0&&angDiff(a,L.pts[best].a)<.62;const idx=ok?best:-1;
  const p=ok?Math.max(0,Math.min(1,(d-26)/Math.max(30,L.pts[best].d-34))):0;setP(p);
  if(idx!==selRef.current){selRef.current=idx;setSel(idx);clearTimeout(dwell.current);if(idx>=0)orbVibe(4)}
  const it=idx>=0?L.items[idx]:null;
  hint(it?(it.kids?(p>.8?"Bekle: "+it.label+" açılıyor":it.label+" ›"):p>.45?"Bırak: "+it.label:it.label):ls.length>1&&d<22?"Geri dön":"");
  if(it&&it.kids&&p>.8&&!dwell.current){dwell.current=setTimeout(()=>{dwell.current=null;if(selRef.current===idx)fire(it,idx)},360)}
  else if(!(it&&it.kids&&p>.8)){clearTimeout(dwell.current);dwell.current=null}
  if(ls.length>1&&d>44)L.away=true;
  if(ls.length>1&&L.away&&d<18&&!dwell.current){dwell.current=setTimeout(()=>{dwell.current=null;pop()},420)}
 }
 function down(e){
  if(e.button>0)return;e.currentTarget.setPointerCapture?.(e.pointerId);wake();
  const r=orbEl.current.getBoundingClientRect();
  g.current={x0:e.clientX,y0:e.clientY,ox:r.left,oy:r.top,nx:r.left,ny:r.top,mode:null,hist:[{x:e.clientX,y:e.clientY,t:performance.now()}],wasOpen:phaseRef.current==="open"};
  clearTimeout(hold.current);
  hold.current=setTimeout(()=>{const s=g.current;if(s&&!s.mode){s.mode="swipe";if(phaseRef.current!=="open")open("swipe");else setPhase("swipe")}},ORB_HOLD);
 }
 function move(e){
  const s=g.current;if(!s)return;const x=e.clientX,y=e.clientY;s.hist.push({x,y,t:performance.now()});if(s.hist.length>8)s.hist.shift();
  if(!s.mode&&Math.hypot(x-s.x0,y-s.y0)>8){clearTimeout(hold.current);if(phaseRef.current==="open"){s.mode="swipe";setPhase("swipe")}else{s.mode="drag";setAsk(false);window.GitmappGestures?.setGlobalDrag?.(true)}}
  if(s.mode==="drag"){const nx=Math.max(8,Math.min(innerWidth-ORB_S-8,s.ox+x-s.x0)),ny=Math.max(8,Math.min(innerHeight-ORB_S-8,s.oy+y-s.y0));s.nx=nx;s.ny=ny;place(nx,ny,"");orbEl.current.dataset.drag="1"}
  if(s.mode==="swipe")track(x,y);
 }
 function up(e){
  clearTimeout(hold.current);const s=g.current;g.current=null;if(!s)return;
  if(s.mode==="drag"){
   window.GitmappGestures?.setGlobalDrag?.(false);
   orbEl.current.dataset.drag="";
   const bd=orbBounds(),nx=Math.max(bd.left,Math.min(bd.right,s.nx)),ny=Math.max(bd.top,Math.min(bd.bottom,s.ny));
   const np={x:nx/Math.max(1,innerWidth),y:ny/Math.max(1,innerHeight),side:nx+ORB_S/2<innerWidth/2?"l":"r"};
   setPos(np);LS.set("orbPos",np);place(nx,ny,"spring");orbVibe(6);wake();return;
  }
  if(s.mode==="swipe"){
   const L=levelsRef.current[levelsRef.current.length-1],i=selRef.current,p=parseFloat(ringEl.current?.style.getPropertyValue("--p")||"0");
   trail(0,0,false);hint("");clearTimeout(dwell.current);dwell.current=null;
   if(L&&i>=0&&p>.42){fire(L.items[i],i);return}
   setSel(-1);setP(0);setPhase("open");return;
  }
  // dokunuş: aç / kapat; hızlı çift dokunuş: kısa soru
  const now=Date.now();
  if(now-lastTap.current<320){lastTap.current=0;close();setAsk(true);return}
  lastTap.current=now;
  if(s.wasOpen||phaseRef.current==="open")close();else if(ask)setAsk(false);else open("open");
 }
 useEffect(()=>{
  const k=e=>{
   const t=e.target;const typing=t.closest?.("input,textarea,[contenteditable=true]");
   if((e.ctrlKey||e.metaKey)&&e.key==="."&&!e.altKey){e.preventDefault();if(levelsRef.current.length)close();else{open("open");setTimeout(()=>ringEl.current?.querySelector(".orb-bt")?.focus(),40)}return}
   if(e.key==="Escape"){if(levelsRef.current.length){e.preventDefault();pop();orbEl.current?.focus()}else if(!typing&&!document.querySelector("dialog:modal")){const s=ORB.ctx?.get()?.state;s?.exit&&s.exit()}}
   if(levelsRef.current.length&&["ArrowRight","ArrowLeft","ArrowUp","ArrowDown"].includes(e.key)&&ringEl.current?.contains(document.activeElement)){
    e.preventDefault();const bs=[...ringEl.current.querySelectorAll(".orb-it:not(.parent) .orb-bt")];const i=bs.indexOf(document.activeElement);const n=bs.length;bs[(i+(e.key==="ArrowRight"||e.key==="ArrowDown"?1:-1)+n)%n]?.focus()}
  };
  addEventListener("keydown",k);return()=>removeEventListener("keydown",k);
 },[]);
 if(hidden)return null;
 const L=levels[levels.length-1];const isOpen=!!L;const swipe=phase==="swipe";
 const icon=phase==="done"?"check":isOpen?"x":ask?"msgSpark":ctxState?.icon||"sparkles";
 return html`<div class=${"orb-root noprint"+(isOpen?" is-open":"")}>
  ${isOpen&&html`<div class="orb-veil" onPointerDown=${close} aria-hidden="true"></div>`}
  ${isOpen&&html`<div ref=${ringEl} class=${"orb-ring"+(swipe?" swipe":"")+(sel>=0?" hs":"")} role="menu" aria-label=${"Sihirli imleç"+(L.label?" · "+L.label:"")} style=${{"--p":0}}>
   ${L.parent&&html`<div class="orb-crumb" style=${{transform:"translate("+Math.max(80,Math.min(innerWidth-80,L.ox))+"px,"+Math.max(10,Math.min(...L.pts.map(q=>q.y),L.oy)-70)+"px)"}}>${levels.slice(1).map(l=>l.label).join(" › ")}</div>`}
   ${L.parent&&html`<div class="orb-it parent" style=${{"--x":L.ox+"px","--y":L.oy+"px","--fx":L.ox+"px","--fy":L.oy+"px"}}><button type="button" class="orb-bt" aria-label=${"Geri: "+L.parent.it.label} onClick=${pop}><${Icon} n="chevLeft" s=${20}/></button></div>`}
   ${L.items.map((it,i)=>{const p=L.pts[i];return html`<div key=${levels.length+":"+it.id} class=${"orb-it"+(i===sel?" sel":"")+(it.kids?" has-kids":"")} style=${{"--x":p.x+"px","--y":p.y+"px","--fx":L.ox+"px","--fy":L.oy+"px","--d":(i*28)+"ms"}}>
     <button type="button" role="menuitem" class="orb-bt" aria-haspopup=${it.kids?"menu":undefined} title=${it.hint||it.label} onClick=${()=>fire(it,i)}>${it.emoji?html`<span class="orb-em" aria-hidden="true">${it.emoji}</span>`:html`<${Icon} n=${it.icon} s=${21}/>`}${it.kids&&html`<i class="orb-kd" aria-hidden="true"></i>`}${it.badge&&html`<em class="orb-badge">${it.badge}</em>`}</button>
     <span class="orb-lb">${it.label}</span></div>`})}
  </div>`}
  <div ref=${trailEl} class="orb-trail" aria-hidden="true"></div>
  <div ref=${hintEl} class="orb-hint" aria-live="polite" style=${{transform:"translate("+(pos.side==="l"?home.x:home.x+ORB_S)+"px,"+(home.y-30)+"px)"}} data-side=${pos.side}></div>
  <button ref=${orbEl} type="button" class=${"orb"+(rest&&!isOpen&&!ask?" rest":"")+(busy?" busy":"")+(ctxState?.icon?" mode":"")+" ph-"+phase}
   aria-label=${"Sihirli imleç"+(ctxState?.label?" · "+ctxState.label:"")+": dokun, menüyü aç; basılı tutup kaydır; çift dokun, kısa soru"} aria-expanded=${isOpen} aria-haspopup="menu"
   title="Sihirli imleç · Dokun: kısayollar · Basılı tut ve kaydır: hızlı seçim · Çift dokun: kısa soru · Sürükle: taşı · ⌘/Ctrl+."
   onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${()=>{clearTimeout(hold.current);g.current=null;if(orbEl.current)orbEl.current.dataset.drag="";place(home.x,home.y,"spring")}}
   onPointerEnter=${wake} onKeyDown=${e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();isOpen?close():(open("open"),setTimeout(()=>ringEl.current?.querySelector(".orb-bt")?.focus(),40))}else if(e.key==="?"||e.key==="/"){e.preventDefault();setAsk(true)}}}
   onContextMenu=${e=>e.preventDefault()} style=${{transform:"translate3d("+home.x+"px,"+home.y+"px,0)"}}>
   <span class="orb-glow" aria-hidden="true"></span><span class="orb-shine" aria-hidden="true"></span>
   <span class="orb-core" aria-hidden="true"><${Icon} n=${icon} s=${22} w=${2}/></span>
   ${ctxState?.badge&&html`<em class="orb-dot" aria-hidden="true" style=${{background:ctxState.badge}}></em>`}
  </button>
  ${ctxState?.label&&!isOpen&&!ask&&html`<button type="button" class="orb-mode" style=${{transform:"translate("+(pos.side==="l"?home.x+ORB_S+8:home.x-8)+"px,"+(home.y+ORB_S/2)+"px)"}} data-side=${pos.side} onClick=${()=>ctxState.exit&&ORB.ctx?.get()?.state?.exit?.()}>${ctxState.label}${ctxState.exit?html` <b>×</b>`:""}</button>`}
  ${ask&&html`<${OrbAsk} pos=${pos} home=${home} close=${()=>{setAsk(false);wake()}} run=${run} ctx=${ctx} ctxLabel=${ctxLabel} toast=${toast} openCopilot=${openCopilot} onDone=${()=>{setPhase("done");setTimeout(()=>setPhase("idle"),800)}}/>`}
 </div>`;
}

// Bulunduğun yerde kısa soru: yanıt imlecin yanında, önerilen adımlar tek dokunuşla uygulanır.
function OrbAsk({pos,home,close,run,ctx,ctxLabel,toast,openCopilot,onDone}){
 const [q,setQ]=useState(""),[busy,setBusy]=useState(false),[thread,setThread]=useState([]),[err,setErr]=useState(""),[ran,setRan]=useState({});
 const inRef=useRef(null),box=useRef(null);
 useEffect(()=>{setTimeout(()=>inRef.current?.focus(),30);const k=e=>{if(e.key==="Escape"&&!document.querySelector("dialog:modal")){e.stopPropagation();close()}};const o=e=>{if(box.current&&!box.current.contains(e.target)&&!e.target.closest?.(".orb"))close()};addEventListener("keydown",k,true);setTimeout(()=>addEventListener("pointerdown",o),0);return()=>{removeEventListener("keydown",k,true);removeEventListener("pointerdown",o)}},[]);
 const last=thread[thread.length-1];
 async function send(text){
  const t=(text??q).trim();if(!t||busy)return;
  if(!API_ON){setErr("Sunucuya şu an ulaşılamıyor; bağlantı gelince yeniden dene.");return}
  setBusy(true);setErr("");setQ("");const msgs=[...thread.flatMap(x=>[{role:"user",content:x.q},{role:"assistant",content:x.raw}]),{role:"user",content:t}].slice(-8);
  setThread(th=>[...th,{q:t,raw:"",body:"",acts:[],wait:true}]);
  try{const c=ctx();const j=await api("POST","/api/ai/copilot",{messages:msgs,context:{gorev:"KISA SORU (sihirli imleç): Kullanıcı şu an '"+(ctxLabel||c.sayfaAdi||"")+"' ekranında, imlecin içinden hızlı bir soru soruyor. 1-3 kısa cümleyle net yanıt ver; uygulamada bir şey yapmak gerekiyorsa en sonda eylem bloğu ekle.",...c}});
   const p=cpParse(j.reply);setThread(th=>[...th.slice(0,-1),{q:t,raw:String(j.reply||""),body:p.body||"Yanıt boş döndü.",acts:p.acts,wait:false}]);
  }catch(e){setThread(th=>th.slice(0,-1));setErr(e.message||"Yanıt alınamadı");setQ(t)}
  setBusy(false);setTimeout(()=>inRef.current?.focus(),20);
 }
 async function doAct(a,k){if(ran[k])return;setRan(r=>({...r,[k]:"run"}));try{await run(a);setRan(r=>({...r,[k]:"ok"}));onDone()}catch(e){setRan(r=>({...r,[k]:""}));toast(e.message||"Adım yapılamadı")}}
 const mob=innerWidth<600;
 const style=mob?{left:"12px",right:"12px",bottom:"calc(96px + env(safe-area-inset-bottom))"}:{[pos.side==="l"?"left":"right"]:(ORB_M+ORB_S+12)+"px",...(home.y>innerHeight/2?{bottom:Math.max(16,innerHeight-home.y-ORB_S)+"px"}:{top:Math.max(16,home.y)+"px"})};
 const starters=["Bu ekranda ne yapabilirim?","Sıradaki adımım ne olmalı?","Bir sorunu nasıl düzeltirim?"];
 return html`<div ref=${box} class=${"orb-ask"+(mob?" mob":"")} data-side=${pos.side} style=${style} role="dialog" aria-label="Kısa soru">
  <div class="orb-ask-h"><span class="orb-ask-o"><${Icon} n="msgSpark" s=${14}/></span><b>Kısa soru</b><small>${ctxLabel||"Gitmapp"}</small><button type="button" class="ib sm" aria-label="Kapat" onClick=${close}><${Icon} n="x" s=${13}/></button></div>
  ${thread.length>0&&html`<div class="orb-ask-l">${thread.slice(-3).map((x,i)=>html`<div key=${i} class="orb-ask-m"><p class="q">${x.q}</p>${x.wait?html`<p class="a shim-w"><i></i><i></i><i></i></p>`:html`<p class="a">${x.body}</p>
    ${x.acts.length>0&&html`<div class="orb-ask-acts">${x.acts.map((a,k)=>{const [ic,lb]=cpLabel(a);const key=(thread.length-3+i)+":"+k;return html`<button key=${k} type="button" class=${"orb-act "+(ran[key]||"")} disabled=${!!ran[key]} onClick=${()=>doAct(a,key)}><${Icon} n=${ran[key]==="ok"?"check":ic} s=${13}/>${lb}</button>`})}</div>`}`}</div>`)}</div>`}
  ${!thread.length&&html`<div class="orb-ask-s">${starters.map(s=>html`<button key=${s} type="button" onClick=${()=>send(s)}>${s}</button>`)}</div>`}
  ${err&&html`<p class="orb-ask-e" role="alert">${err}</p>`}
  <form class="orb-ask-f" onSubmit=${e=>{e.preventDefault();send()}}><input ref=${inRef} class="in" value=${q} maxlength="600" placeholder="Bir şey sor…" aria-label="Sorun" onInput=${e=>setQ(e.target.value)} disabled=${busy}/><button class="orb-send" aria-label="Gönder" disabled=${busy||!q.trim()}><${Icon} n=${busy?"refresh":"arrowUp"} s=${16} w=${2.2}/></button></form>
  ${last&&!last.wait&&html`<button type="button" class="orb-ask-more" onClick=${()=>{close();openCopilot()}}>Asistanda devam et <${Icon} n="chevRight" s=${13}/></button>`}
 </div>`;
}

/* ================= v5.69 DAL HARİTASI ================= */
const BR_ST={aktif:["Aktif","#22c55e"],beklemede:["Beklemede","#f5b83d"],durgun:["Durgun","var(--label3)"],birlesti:["Ana dalda","#6ea8ff"],bilinmiyor:["Bilinmiyor","var(--label3)"]};
const brTime=iso=>{if(!iso)return NaN;return Date.parse(/^\d{4}-\d\d-\d\d \d/.test(iso)?iso.replace(" ","T")+"Z":iso)};
const brAgo=iso=>{const t=brTime(iso);if(!isFinite(t))return"";const m=Math.round((Date.now()-t)/6e4);if(m<1)return"şimdi";if(m<60)return m+" dk önce";const h=Math.round(m/60);if(h<24)return h+" sa önce";const d=Math.round(h/24);return d<30?d+" gün önce":Math.round(d/30)+" ay önce"};
const brDur=ms=>!isFinite(ms)||ms<0?"":ms<6e4?Math.round(ms/1000)+" sn":Math.floor(ms/6e4)+" dk "+Math.round(ms%6e4/1000)+" sn";
const brRel=(b,main)=>({esit:main+" ile aynı noktada",onde:main+"’den "+b.ahead+" commit önde · birleştirmeye hazır",geride:main+"’in "+b.behind+" commit gerisinde · güncellemen önerilir",ayristi:b.ahead+" önde, "+b.behind+" geride · ayrışmış, birleştirirken çakışma olabilir",bilinmiyor:"Ana dalla karşılaştırılamadı"}[b.relation]||"");
const brLoad=b=>{const n=(b.additions||0)+(b.deletions||0);return n===0?["Yük yok",0]:n<60?["Hafif yük",.22]:n<400?["Orta yük",.55]:["Ağır yük",.92]};
function brPipe(d){
 const p=d?.pipeline||{},main=d?.defaultBranch||"main",runs=p.runs||[];
 const run=runs.find(r=>r.branch===main)||runs[0],dep=(p.deployments||[])[0];
 const ci=d?.source!=="github"?{k:"save",t:"Kayıt",ic:"save",s:p.saved?"ok":"idle",d:p.saved?"Hesabına kaydedildi":"Henüz kaydedilmedi",time:p.saved}
  :{k:"ci",t:"Kontrol",ic:"shield",s:!p.actions?"skip":!run?"idle":run.status!=="completed"?"run":run.conclusion==="success"?"ok":["cancelled","skipped","neutral"].includes(run.conclusion)?"skip":"bad",
   d:!p.actions?"GitHub Actions kurulu değil":!run?"Henüz iş akışı çalışmadı":run.name+" · "+(run.status!=="completed"?"çalışıyor":{success:"başarılı",failure:"başarısız",cancelled:"iptal",timed_out:"zaman aşımı"}[run.conclusion]||run.conclusion),
   time:run?.started,url:run?.url,dur:run?(run.status==="completed"?brTime(run.updated):Date.now())-brTime(run.started):NaN};
 const dst={success:"ok",failure:"bad",error:"bad",in_progress:"run",queued:"run",pending:"run",inactive:"skip"};
 const deploy=dep?{k:"deploy",t:"Dağıtım",ic:"rocket",s:dst[dep.state]||"idle",d:dep.environment+" · "+({success:"tamamlandı",failure:"başarısız",error:"hata",in_progress:"sürüyor",queued:"sırada",pending:"bekliyor",inactive:"eski"}[dep.state]||dep.state),time:dep.updated||dep.created,sha:dep.sha}
  :{k:"deploy",t:"Yayın",ic:"rocket",s:p.published||p.status==="published"?"ok":"idle",d:p.published||p.status==="published"?"Yayınlandı":"Henüz yayınlanmadı",time:p.published};
 const steps=[{k:"commit",t:"Commit",ic:"branch",s:p.commit?"ok":"idle",d:p.commit?String(p.commit.sha||"").slice(0,7)+" · "+(p.commit.message||""):"Henüz commit yok",time:p.commit?.date},ci,deploy,
  {k:"live",t:"Canlı",ic:"globe",s:p.live?"ok":"idle",d:p.live?String(p.live).replace(/^https?:\/\//,"").replace(/\/$/,""):"Canlı adres yok",url:p.live}];
 const mainB=(d?.branches||[]).find(b=>b.isDefault);let lag=null;
 if(dep?.sha&&mainB?.commits?.length){const i=mainB.commits.findIndex(c=>c.sha===dep.sha);lag=i<0?mainB.commits.length+"+":i}
 const worst=steps.some(s=>s.s==="bad")?"bad":steps.some(s=>s.s==="run")?"run":steps[steps.length-1].s==="ok"?"ok":"idle";
 return {steps,lag,worst,runs};
}
const PIPE_C={ok:"#22c55e",run:"#f5b83d",bad:"#ef4444",idle:"#5a5a55",skip:"#5a5a55"};
function useBranchInsights(appId,source,auth,interval=60000){
 const [data,setData]=useState(null),[err,setErr]=useState(""),[loading,setLoading]=useState(false);const seq=useRef(0);
 const load=useCallback(async fresh=>{if(!appId||!auth.user||!API_ON)return;const n=++seq.current;setLoading(true);
  try{const d=await api("GET","/api/apps/"+appId+"/git/insights?source="+source+(fresh?"&fresh=1":""));if(n===seq.current){setData(d);setErr("")}}catch(e){if(n===seq.current)setErr(e.message||"Dal bilgisi alınamadı")}finally{if(n===seq.current)setLoading(false)}},[appId,source,auth.user?.id]);
 useEffect(()=>{setData(null);setErr("");load();const t=interval?setInterval(()=>{if(!document.hidden)load()},interval):0;const f=()=>load();addEventListener("focus",f);addEventListener("gm:api-on",f);addEventListener("gm:git",f);
  return()=>{clearInterval(t);removeEventListener("focus",f);removeEventListener("gm:api-on",f);removeEventListener("gm:git",f)}},[load]);
 return {data,err,loading,reload:()=>load(true)};
}
// Stüdyo araç çubuğundaki dal göstergesi: çalışılan dalın ana dala göre konumu ve canlıya çıkış hattının durumu.
function BranchPulse({info,current,onOpen}){
 const d=info.data;if(!d?.branches?.length||d.setup)return html`<button type="button" class="ccf-b brp" title=${d?.setup==="account"?"Dal haritası · GitHub hesabını bağla":d?.setup?"Dal haritası · depo bağla":info.err||"Dal haritası yükleniyor"} onClick=${onOpen}><${Icon} n="branch" s=${14}/><i class="brp-dot" style=${{"--c":"#5a5a55"}}></i></button>`;
 const b=d.branches.find(x=>x.name===current)||d.branches.find(x=>x.isDefault)||d.branches[0];const P=brPipe(d);const act=d.branches.filter(x=>x.state==="aktif").length;
 const title="Dal haritası · "+b.name+" · "+(b.isDefault?"ana dal":brRel(b,d.defaultBranch))+" · "+act+" aktif dal · Canlıya çıkış: "+P.steps.map(s=>s.t+" "+({ok:"✓",run:"…",bad:"✕",idle:"–",skip:"–"}[s.s])).join(" › ");
 return html`<button type="button" class=${"ccf-b brp"+(P.worst==="bad"?" bad":"")} title=${title} aria-label=${title} onClick=${onOpen}>
  <${Icon} n="branch" s=${14}/>${!b.isDefault&&b.ahead!=null?html`<span class="brp-n"><b class="up">↑${b.ahead}</b><b class="dn">↓${b.behind}</b></span>`:html`<span class="brp-n"><b>${d.branches.length}</b></span>`}
  <i class=${"brp-dot"+(P.worst==="run"?" run":"")} style=${{"--c":PIPE_C[P.worst]}}></i></button>`;
}
function BranchGraph({d,sel,onSel,current}){
 const others=d.branches.filter(b=>!b.isDefault),W=640,step=24,laneH=34,top=24,headX=W-24-step*6,H=top+laneH*(others.length+1)-6;
 const cmax=Math.min(12,Math.max(1,...others.map(b=>b.behind||0)));
 const mainDots=[...Array(Math.min(cmax+1,13)).keys()].map(k=>headX-k*step).filter(x=>x>130);
 return html`<svg class="bm-graph" viewBox=${"0 0 "+W+" "+H} role="img" aria-label=${"Dal grafiği: "+d.defaultBranch+" ve "+others.length+" dal"}>
  <line x1="130" y1=${top} x2=${W-14} y2=${top} class="bm-main"/>
  <text x="8" y=${top+4} class=${"bm-tx"+(sel===d.defaultBranch?" on":"")} onClick=${()=>onSel(d.defaultBranch)}>${d.defaultBranch.slice(0,16)}</text>
  ${mainDots.map((x,k)=>html`<circle key=${"m"+k} cx=${x} cy=${top} r=${k===0?6:4} class=${"bm-dot main"+(k===0?" head":"")}/>`)}
  ${others.map((b,i)=>{const y=top+laneH*(i+1),c=BR_ST[b.state]?.[1]||"#77776f",behind=Math.min(12,b.behind||0),fx=Math.max(136,headX-behind*step),n=Math.min(6,b.ahead||0),end=fx+Math.max(1,n)*step;
   return html`<g key=${b.name} class=${"bm-lane"+(sel===b.name?" on":"")} onClick=${()=>onSel(b.name)} style=${{"--c":c}}>
    <rect x="0" y=${y-laneH/2} width=${W} height=${laneH} class="bm-hit"/>
    <text x="8" y=${y+4} class="bm-tx">${(b.name===current?"● ":"")+(b.name.length>16?b.name.slice(0,15)+"…":b.name)}</text>
    <path d=${"M"+fx+","+top+" C"+(fx+12)+","+top+" "+(fx+2)+","+y+" "+(fx+16)+","+y+" L"+end+","+y} class=${"bm-br"+(n?"":" dash")}/>
    ${[...Array(n).keys()].map(j=>html`<circle key=${j} cx=${fx+(j+1)*step} cy=${y} r=${j===n-1?5.5:4} class=${"bm-dot"+(j===n-1?" head":"")}/>`)}
    ${(b.ahead||0)>6&&html`<text x=${end+10} y=${y+4} class="bm-more">+${b.ahead-6}</text>`}
    ${b.pr&&html`<text x=${W-14} y=${y+4} text-anchor="end" class="bm-pr">#${b.pr.number}</text>`}
   </g>`})}
 </svg>`;
}
function BranchMap({info,current,close,onSwitch,openPanel}){
 const dialog=useRef(null),{data:d,err,loading}=info;const [sel,setSel]=useState(current||null),[tab,setTab]=useState("commits"),[filter,setFilter]=useState("hepsi");
 useEffect(()=>{const el=dialog.current,prev=document.activeElement;el.showModal();return()=>{el.close();if(prev?.isConnected)prev.focus()}},[]);
 const ready=d&&!d.setup&&d.branches;
 const name=ready?(d.branches.some(b=>b.name===sel)?sel:current&&d.branches.some(b=>b.name===current)?current:d.defaultBranch):null;
 const b=ready?d.branches.find(x=>x.name===name):null;const P=ready?brPipe(d):null;
 const list=ready?d.branches.filter(x=>filter==="hepsi"||x.state===filter||(filter==="pr"&&x.pr)):[];
 const maxAB=ready?Math.max(1,...d.branches.map(x=>Math.max(x.ahead||0,x.behind||0))):1;
 const checks=b&&!b.isDefault?[[b.behind===0,"Ana dalla güncel",b.behind?b.behind+" commit geride: önce "+d.defaultBranch+"’i bu dala al":""],[b.ahead>0,"Birleştirilecek değişiklik var",b.ahead?"":"Bu dalda yeni commit yok"],...(d.source==="github"?[[!!b.pr,"Çekme isteği (PR)",b.pr?"#"+b.pr.number+" "+(b.pr.draft?"taslak":b.pr.state==="open"?"açık":b.pr.state==="merged"?"birleşti":"kapalı"):"Açık PR yok"]]:[]),[P.steps[1].s!=="bad",P.steps[1].t,P.steps[1].d],[brLoad(b)[1]<.9,"İnceleme yükü",brLoad(b)[0]+" · "+((b.additions||0)+(b.deletions||0))+" satır"]]:null;
 const pass=checks?checks.filter(c=>c[0]).length:0;
 return ReactDOM.createPortal(html`<dialog ref=${dialog} class="vc-dialog bm-dialog" aria-labelledby="bm-h" onCancel=${e=>{e.preventDefault();close()}}>
  <header><div><h2 id="bm-h"><${Icon} n="branch" s=${18}/> Dal haritası</h2><small>${ready?(d.source==="github"?html`<a href=${d.url} target="_blank" rel="noopener">${d.repo}</a>`:"Gitmapp bulutu")+" · varsayılan dal "+d.defaultBranch:"Dallar, farklar ve canlıya çıkış"}${d?.checked?html` · <time>${brAgo(d.checked)} denetlendi${d.cached?" (önbellek)":""}</time>`:""}</small></div>
   <div class="bm-hb"><button type="button" class="ib" title="Yenile" aria-label="Yenile" disabled=${loading} onClick=${info.reload}><${Icon} n="refresh" s=${16} style=${loading?{animation:"spin 1s linear infinite"}:null}/></button><button type="button" class="ib" title="Kapat" aria-label="Kapat" onClick=${close}><${Icon} n="x"/></button></div></header>
  <div class="vc-body bm-body">
  <${GuideLink} topic="dallar" label="Dallar ve sürüm geçmişi kılavuzu"/>
  ${err&&html`<p class="vc-error" role="alert">${err}</p>`}
  ${!d&&!err&&html`<div class="bm-skel"><i></i><i></i><i></i></div>`}
  ${d?.setup&&html`<div class="vc-gh"><p><b>${d.setup==="account"?"GitHub hesabını bağla.":"Bu projeye bir GitHub deposu bağla."}</b> Dal haritası, deponun dallarını, ana dala göre farklarını, PR’ları, GitHub Actions kontrollerini ve dağıtımları gerçek zamanlı gösterir.</p><button type="button" class="btn" onClick=${()=>{close();openPanel()}}>Sürüm panelini aç</button></div>`}
  ${ready&&html`
   <div class="bm-sum">
    <div><b>${d.branches.length}</b><span>dal</span></div>
    <div><b style=${{color:"#22c55e"}}>${d.branches.filter(x=>x.state==="aktif").length}</b><span>aktif</span></div>
    <div><b>${d.branches.reduce((n,x)=>n+(x.ahead||0),0)}</b><span>birleşmemiş commit</span></div>
    <div><b>${d.branches.filter(x=>x.pr&&x.pr.state==="open").length}</b><span>açık PR</span></div>
    <div><b style=${{color:PIPE_C[P.worst]}}>${{ok:"Canlı",run:html`<span class="gm8-run" role="img" aria-label="Yayın hazırlanıyor"></span>`,bad:"Sorun",idle:"Hazırlık"}[P.worst]}</b><span>yayın durumu</span></div>
   </div>
   <section class="bm-sec"><h3>Canlıya çıkış</h3>
    <ol class="bm-pipe">${P.steps.map((s,i)=>html`<li key=${s.k} class=${"s-"+s.s} style=${{"--c":PIPE_C[s.s]}}><span class="bm-pi"><${Icon} n=${s.s==="ok"?"check":s.s==="bad"?"x":s.ic} s=${15} w=${2.2}/></span><div><b>${s.t}</b><small title=${s.d}>${s.d}</small><em>${[brAgo(s.time),brDur(s.dur)].filter(Boolean).join(" · ")}</em>${s.url&&html`<a href=${s.url} target="_blank" rel="noopener">Aç ↗</a>`}</div></li>`)}</ol>
    ${P.lag!=null&&html`<p class=${"bm-note"+(P.lag===0?" ok":"")}>${P.lag===0?"Canlıdaki sürüm "+d.defaultBranch+" dalının son commit’i.":"Canlıdaki sürüm "+d.defaultBranch+" dalının "+P.lag+" commit gerisinde; yeni commitler henüz yayınlanmadı."}</p>`}
    ${P.runs.length>0&&html`<details class="bm-runs"><summary>Son iş akışları (${P.runs.length})</summary>${P.runs.slice(0,8).map(r=>{const s=r.status!=="completed"?"run":r.conclusion==="success"?"ok":r.conclusion==="failure"||r.conclusion==="timed_out"?"bad":"skip";return html`<a key=${r.id} href=${r.url} target="_blank" rel="noopener" class="bm-run"><i style=${{background:PIPE_C[s]}}></i><b>${r.name}</b><code>${r.branch}</code><small>${r.event} · ${brAgo(r.started)}${r.status==="completed"?" · "+brDur(brTime(r.updated)-brTime(r.started)):""}</small></a>`})}</details>`}
   </section>
   <section class="bm-sec"><div class="vc-tools"><h3>Dallar ve ana dalla ilişkisi</h3><div class="seg bm-f" role="group" aria-label="Dal filtresi">${[["hepsi","Hepsi"],["aktif","Aktif"],["beklemede","Beklemede"],["durgun","Durgun"],...(d.source==="github"?[["pr","PR"]]:[])].map(([k,l])=>html`<button key=${k} type="button" class=${filter===k?"on":""} aria-pressed=${filter===k} onClick=${()=>setFilter(k)}>${l}</button>`)}</div></div>
    <${BranchGraph} d=${d} sel=${name} onSel=${setSel} current=${current}/>
    <div class="bm-list">${list.map(x=>{const st=BR_ST[x.state]||BR_ST.bilinmiyor,[ll,lv]=brLoad(x);return html`<button key=${x.name} type="button" class=${"bm-row"+(x.name===name?" on":"")} aria-pressed=${x.name===name} onClick=${()=>setSel(x.name)}>
     <span class=${"bm-st"+(x.state==="aktif"?" live":"")} style=${{"--c":st[1]}} title=${st[0]}></span>
     <span class="bm-main-c"><span class="bm-nm"><code>${x.name}</code>${x.isDefault&&html`<em class="bm-tag">varsayılan</em>`}${x.name===current&&html`<em class="bm-tag cur">çalışıyorsun</em>`}${x.pr&&html`<em class=${"bm-tag pr "+(x.pr.draft?"draft":x.pr.state)}>PR #${x.pr.number}</em>`}</span>
      <small>${x.isDefault?"Ana dal · son commit "+(x.last?brAgo(x.last.date):"—"):brRel(x,d.defaultBranch)}</small>
      ${x.last&&html`<small class="bm-last">${x.last.message}${x.last.author?" · "+x.last.author:""} · ${brAgo(x.last.date)}</small>`}</span>
     ${!x.isDefault&&x.ahead!=null&&html`<span class="bm-ab" title=${x.behind+" geride · "+x.ahead+" önde"}><span class="bm-div"><i class="dn" style=${{width:(x.behind/maxAB*50)+"%"}}></i><i class="up" style=${{width:(x.ahead/maxAB*50)+"%"}}></i></span><span class="bm-abn"><b class="dn">↓${x.behind}</b><b class="up">↑${x.ahead}</b></span></span>`}
     ${!x.isDefault&&html`<span class="bm-load" title=${ll+": +"+(x.additions||0)+" −"+(x.deletions||0)+" satır, "+(x.files||[]).length+" dosya"}><span class="bm-lbar"><i style=${{width:Math.max(4,lv*100)+"%",background:lv>.8?"#ef4444":lv>.4?"#f5b83d":"#22c55e"}}></i></span><small><b class="up">+${x.additions||0}</b> <b class="dn">−${x.deletions||0}</b> · ${(x.files||[]).length} dosya</small></span>`}
    </button>`})}${!list.length&&html`<p class="bm-empty">Bu filtrede dal yok.</p>`}</div>
    ${d.more&&html`<p class="bm-note">İlk 12 dal karşılaştırıldı; tümü için GitHub’daki dal listesine bak.</p>`}
   </section>
   ${b&&html`<section class="bm-sec bm-det"><div class="vc-tools"><h3><code>${b.name}</code></h3><div class="bm-acts">
     ${b.name!==current&&onSwitch&&html`<button type="button" class="btn s" onClick=${()=>onSwitch(b.name)}>Bu dala geç</button>`}
     ${b.compareUrl&&html`<a class="btn g s" href=${b.compareUrl} target="_blank" rel="noopener">GitHub’da karşılaştır ↗</a>`}
     ${b.pr&&html`<a class="btn g s" href=${b.pr.url} target="_blank" rel="noopener">PR #${b.pr.number} ↗</a>`}
     <button type="button" class="btn g s" onClick=${()=>{close();openPanel()}}>Sürüm paneli</button></div></div>
    ${checks&&html`<div class="bm-ready"><div class="bm-rh"><b>${pass===checks.length?"Birleştirmeye hazır":pass+"/"+checks.length+" hazırlık"}</b><span class="bm-rbar"><i style=${{width:(pass/checks.length*100)+"%"}}></i></span></div>${checks.map(([ok,t,s])=>html`<div key=${t} class=${"bm-ck"+(ok?" ok":"")}><${Icon} n=${ok?"checkCircle":"circleX"} s=${15}/><b>${t}</b>${s&&html`<small>${s}</small>`}</div>`)}</div>`}
    <div class="seg bm-tabs" role="tablist">${[["commits","Commitler"+(b.commits?.length?" ("+b.commits.length+")":"")],["files","Dosyalar"+(b.files?.length?" ("+b.files.length+")":"")]].map(([k,l])=>html`<button key=${k} type="button" role="tab" aria-selected=${tab===k} class=${tab===k?"on":""} onClick=${()=>setTab(k)}>${l}</button>`)}</div>
    ${tab==="commits"?html`<ol class="bm-commits">${(b.commits||[]).map(c=>html`<li key=${c.sha}><code>${String(c.sha).slice(0,7)}</code><span><b>${c.message}</b><small>${c.author?c.author+" · ":""}${brAgo(c.date)}</small></span></li>`)}${!(b.commits||[]).length&&html`<li class="bm-empty">${b.isDefault?"Commit yok.":"Bu dalda ana dala göre yeni commit yok."}</li>`}</ol>`
     :html`<ul class="bm-files">${(b.files||[]).map(f=>{const t=Math.max(1,f.additions+f.deletions);return html`<li key=${f.name}><span class=${"bm-fs "+f.status}>${{added:"E",removed:"S",modified:"D",renamed:"Y"}[f.status]||"D"}</span><code title=${f.name}>${f.name}</code><small><b class="up">+${f.additions}</b> <b class="dn">−${f.deletions}</b></small><span class="bm-fbar"><i class="up" style=${{width:(f.additions/t*100)+"%"}}></i><i class="dn" style=${{width:(f.deletions/t*100)+"%"}}></i></span></li>`})}${!(b.files||[]).length&&html`<li class="bm-empty">${b.isDefault?"Ana dal kendisiyle karşılaştırılmaz.":"Ana dala göre dosya farkı yok."}</li>`}</ul>`}
   </section>`}
  `}
  </div></dialog>`,document.body);
}

// v6.12: görünen yükseklik (iOS ana ekran uygulamasında 100vh/100dvh güvenilir değil) — tek yetkili kontrolcü seven-workspace.js içinde
(function(){try{window.GitmappViewportSync?.()}catch(e){}})();
function useDismissSwipe(axis,onDismiss){
 const start=useRef(null);
 return {
  onPointerDown:e=>{
   if(e.pointerType!=="touch"||!e.isPrimary||e.target.closest("button,a,input,select,textarea"))return;
   start.current={id:e.pointerId,x:e.clientX,y:e.clientY};
   e.currentTarget.setPointerCapture(e.pointerId);
  },
  onPointerCancel:()=>{start.current=null},
  onPointerUp:e=>{
   const p=start.current;start.current=null;
   if(!p||p.id!==e.pointerId)return;
   const x=e.clientX-p.x,y=e.clientY-p.y;
   const distance=axis==="left"?-x:y,cross=axis==="left"?y:x;
   if(distance>=60&&distance>Math.abs(cross)*1.4)onDismiss();
  }
 };
}

// v6.27.3 — yalnız menü tutamacındaki kasıtlı yatay dokunuşu kabul et.
const drawerNavigation=matchMedia("(max-width:820px)");
function subscribeDrawerNavigation(notify){
 drawerNavigation.addEventListener("change",notify);
 return ()=>drawerNavigation.removeEventListener("change",notify);
}
function useNavigationSwipe(direction,onSwipe,{button=false,allScreens=false}={}){
 const start=useRef(null),suppressClick=useRef(0);
 useEffect(()=>{
  const multi=e=>{if(e.touches?.length>1)start.current=null};
  const reset=()=>{start.current=null};
  window.addEventListener("touchstart",multi,{capture:true,passive:true});window.addEventListener("resize",reset);window.addEventListener("orientationchange",reset);
  return()=>{window.removeEventListener("touchstart",multi,true);window.removeEventListener("resize",reset);window.removeEventListener("orientationchange",reset)};
 },[]);
 return {
  onPointerDown:e=>{
   start.current=null;suppressClick.current=0;
   if(e.pointerType!=="touch"||!e.isPrimary||(!allScreens&&!drawerNavigation.matches)||e.clientX<24||window.getSelection()?.isCollapsed===false)return;
   const interactive=e.target.closest("a,button,input,select,textarea,[contenteditable=true],[role=slider]");
   if(interactive&&(!button||interactive!==e.currentTarget))return;
   start.current={id:e.pointerId,x:e.clientX,y:e.clientY,at:performance.now(),horizontal:false};
   // Keep fast swipes that immediately leave a small handle. Native vertical
   // scrolling remains available through touch-action and pointercancel.
   try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}
  },
  onPointerMove:e=>{
   const p=start.current;if(!p||p.id!==e.pointerId)return;
   const x=e.clientX-p.x,y=e.clientY-p.y;
   if(!p.horizontal){
    if(Math.abs(y)>10&&Math.abs(y)>Math.abs(x)){start.current=null;try{e.currentTarget.releasePointerCapture(e.pointerId)}catch{}return}
    if(Math.abs(x)<12||Math.abs(x)<Math.abs(y)*1.8)return;
    p.horizontal=true;try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}
   }
  },
  onPointerCancel:()=>{start.current=null},
  onLostPointerCapture:()=>{start.current=null},
  onPointerUp:e=>{
   const p=start.current;start.current=null;if(!p||p.id!==e.pointerId)return;
   const x=e.clientX-p.x,y=e.clientY-p.y,distance=direction==="right"?x:-x;
   if(p.horizontal)suppressClick.current=performance.now()+600;
   if(p.horizontal&&distance>=64&&distance>Math.abs(y)*1.8&&performance.now()-p.at<=1100)onSwipe(e);
  },
  onClickCapture:e=>{if(e.detail!==0&&performance.now()<suppressClick.current){e.preventDefault();e.stopPropagation();suppressClick.current=0}}
 };
}

