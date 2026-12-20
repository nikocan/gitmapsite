function Assistant({context}){
 const [msgs,setMsgs]=useState([{role:"assistant",content:"Merhaba! 👋 Yayın Asistanıyım. Her adımda yanındayım; takıldığın yeri sor."}]);const [t,setT]=useState("");const [busy,setBusy]=useState(false);const end=useRef(null);
 useEffect(()=>{end.current&&end.current.scrollIntoView({behavior:"smooth"})},[msgs.length,busy]);
 async function send(e){e.preventDefault();const text=t.trim();if(!text||busy)return;const m=[...msgs,{role:"user",content:text}];setMsgs(m);setT("");setBusy(true);
  try{const j=await api("POST","/api/ai/assist",{messages:m.slice(1),context});setMsgs([...m,{role:"assistant",content:j.reply}])}catch(er){setMsgs([...m,{role:"assistant",content:"⚠️ "+er.message}])}setBusy(false)}
 return html`<div style=${{display:"flex",flexDirection:"column",height:"100%",minHeight:300}}><b style=${{marginBottom:8}}><${Icon} n="bot" s=${16}/> Yayın Asistanı</b>
  <div style=${{flex:1,overflow:"auto",display:"flex",flexDirection:"column",gap:7}}>${msgs.map(m=>html`<div style=${{alignSelf:m.role==="user"?"flex-end":"flex-start",maxWidth:m.role==="user"?"84%":"92%",background:m.role==="user"?"var(--conversation-user,#1d283d)":"var(--fill1)",color:m.role==="user"?"var(--conversation-user-ink,#eef3ff)":"var(--txt)",padding:m.role==="user"?"11px 15px":"7px 10px",borderRadius:m.role==="user"?18:10,fontSize:14,lineHeight:1.55,whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>${m.content}</div>`)}${busy&&html`<div style=${{color:"var(--mut)",fontSize:12}}>yazıyor…</div>`}<div ref=${end}></div></div>
  <div style=${{display:"flex",gap:5,flexWrap:"wrap",margin:"8px 0"}}>${["Alan adı nedir?","GitHub'a neden kaydetmeliyim?","Telefona nasıl yüklerim?"].map(x=>html`<span class="chip" style=${{fontSize:11}} onClick=${()=>setT(x)}>${x}</span>`)}</div>
  <form onSubmit=${send} style=${{display:"flex",gap:6}}><input aria-label="Sorunu yaz" class="in" style=${{flex:1}} placeholder="Sorunu yaz…" value=${t} onInput=${e=>setT(e.target.value)}/><button class="btn" disabled=${busy}>➤</button></form></div>`;
}

const PublishStep=({n,done,title,children,sub})=>html`<div class="box" style=${{margin:"0 0 10px",borderColor:done?"#14532d":"var(--line)"}}><div style=${{display:"flex",gap:10,alignItems:"center"}}><span class=${"dot "+(done?"d-ok":"d-info")} style=${{width:26,height:26}}>${done?"✓":n}</span><div><b>${iconLabel(title)}</b>${sub&&html`<div style=${{color:"var(--mut)",fontSize:12}}>${sub}</div>`}</div></div><div style=${{marginTop:10}}>${children}</div></div>`;

function RadarReview({app,admin,busy,approve}){
 const [rights,setRights]=useState(false),[security,setSecurity]=useState(false);
 const [scores,setScores]=useState({usability:0,functionality:0,presentation:0});
 const source=/^github:([\w.-]+\/[\w.-]+)(?:@([\w./-]+))?$/.exec(app.meta?.source||"");
 const origin={import:"GitHub içe aktarımı",live:"Yayındaki sayfadan içe aktarım",conversion:"Yapay zekâ dönüşümü",prototype:"Yapay zekâ prototipi",agent:"Üretim ajanı taslağı"}[app.meta?.radarOrigin];
 return html`<section class="box radar-workflow">
  <b>Radar yayın incelemesi</b>
  <p>${origin}${source&&html` · <a href=${"https://github.com/"+source[1]+(source[2]?"/tree/"+encodeURIComponent(source[2]):"")} target="_blank" rel="noopener noreferrer">${source[1]}</a>`}</p>
  ${app.review?html`<p role="status">Yayın onaylı · ${app.review.score}/100</p>`:html`<p role="status">Güncel taslak inceleme bekliyor. ${admin?"Yayın koşullarını ve kaliteyi kontrol edin.":"Bir yönetici yayın incelemesini tamamlayabilir."}</p>`}
  ${admin&&!app.review&&html`<form class="radar-workflow" onSubmit=${e=>{e.preventDefault();approve({...scores,rights,security})}}>
   <label><input type="checkbox" checked=${rights} onChange=${e=>setRights(e.target.checked)}/> Yayın ve yeniden dağıtım hakları, lisans yükümlülükleri ve atıflar doğrulandı</label>
   <label><input type="checkbox" checked=${security} onChange=${e=>setSecurity(e.target.checked)}/> Güvenlik ve bağımlılık incelemesi tamamlandı</label>
   <div class="radar-filters">${[["usability","Kullanılabilirlik"],["functionality","İşlevler"],["presentation","Sunum"]].map(([k,l])=>html`<label key=${k}>${l}<select class="in" value=${scores[k]} onChange=${e=>setScores({...scores,[k]:+e.target.value})}><option value="0">Puan seçin</option>${[1,2,3,4,5].map(n=>html`<option key=${n} value=${n}>${n}/5</option>`)}</select></label>`)}</div>
   <button class="btn s" disabled=${!rights||!security||!Object.values(scores).every(Boolean)||!!busy}>Yayın incelemesini onayla</button>
  </form>`}
 </section>`;
}

function PublishPanel({app,auth,health,toast,close,onChange,openHostinger}){
 const S=getBusiness();
 const [a,setA]=useState(app);const [slug,setSlug]=useState(app.slug||slugify2(app.title));const [busy,setBusy]=useState("");
 const [gh,setGh]=useState(app.github_repo?{repo:app.github_repo,pages_url:app.pages_url}:null);
 const [dom,setDom]=useState(slugify2(app.title).replace(/-/g,""));const [domRes,setDomRes]=useState(null);
 const [listedOnPublish,setListedOnPublish]=useState(!!GS.listed);
 const [notice,setNotice]=useState(null);
 const [cat,setCat]=useState(app.category||"diger");const [desc,setDesc]=useState(app.description||"");const [price,setPrice]=useState(app.price||0);
 const upd=x=>{setA(x);onChange&&onChange(x)};
 async function run(k,fn){if(busy)return;setBusy(k);setNotice(null);try{await fn()}catch(e){setNotice({text:e.message,error:true})}finally{setBusy("")}}
 const radarHold=!!a.meta?.radarOrigin&&!a.review;
 const approve=body=>run("review",async()=>{const j=await api("POST","/api/admin/radar-review/"+a.id,body);upd({...a,...j.app});setNotice({text:"Yayın incelemesi onaylandı"})});
 // v5.88 — yayın sürümleri: canlı sürüm, yayın adayı (taslak), aradaki fark; yalnızca incelenen aday yayınlanır
 const [rs,setRs]=useState(null),[rsVer,setRsVer]=useState(0),[cand,setCand]=useState(null);
 useEffect(()=>{if(!a.id||!auth.user)return;let ok=true;api("GET","/api/apps/"+a.id+"/releases").then(j=>{if(ok)setRs(j)}).catch(()=>{});return()=>{ok=false}},[a.id,rsVer]);
 const pub=()=>run("pub",async()=>{try{const j=await api("POST","/api/apps/"+a.id+"/publish",{slug:slugify2(slug||a.title),listed:a.status==="published"||a.published_at?a.listed:listedOnPublish,price:a.price,...(rs?.candidate?.hash?{hash:rs.candidate.hash}:{})});ONB.mark("yayin");upd({...a,...j.app});setCand(null);setNotice({text:j.release?.same?"Yayındaki sürüm zaten bu":"İncelediğin sürüm yayında"+(j.release?.id?" · yayın #"+j.release.id:"")})}finally{setRsVer(v=>v+1)}});
 const restore=id=>run("rs"+id,async()=>{await api("POST","/api/apps/"+a.id+"/releases/"+id+"/restore");setRsVer(v=>v+1);setNotice({text:"Yayın #"+id+" yeniden yayında"})});
 const showCand=async()=>{if(cand){setCand(null);return}try{const j=await api("GET","/api/apps/"+a.id);setCand(j.app.html)}catch(e){toast(e.message)}};
 const relCard=()=>{if(!rs||!rs.live)return null;const d=rs.diff;const t=x=>new Date(x).toLocaleString("tr-TR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
  return html`<section class="rel-card" aria-label="Yayın sürümleri">
   <div class="rel-row"><div class="rel-col"><small>Ziyaretçinin gördüğü</small><b><i class="rel-dot live"></i> Yayın #${rs.live.id}</b><span>${t(rs.live.created)}${rs.live.note?" · "+rs.live.note:""}${rs.live.commit?" · "+rs.live.commit.slice(0,7):""}</span></div>
    <${Icon} n="arrowRight" s=${16}/>
    <div class="rel-col"><small>Yayın adayı (proje taslağı)</small><b><i class=${"rel-dot"+(rs.same?" live":" cand")}></i> ${rs.same?"Canlıyla aynı":"Yayınlanmamış değişiklik var"}</b><span>${(rs.candidate.size/1024).toFixed(1)} KB · ${rs.candidate.hash.slice(0,7)}</span></div></div>
   ${!rs.same&&d&&html`<div class="rel-diff"><b>Yayınlarsan ziyaretçi şunları görecek</b>
    ${d.texts.length?html`<ul>${d.texts.map((x,i)=>html`<li key=${i} class=${x.t==="+"?"add":"del"}><span>${x.t==="+"?"Eklenecek":"Kalkacak"}</span>${x.s}</li>`)}</ul>`:html`<p>Görünen metin aynı; kod ve tasarım değişti (${d.added} satır eklendi, ${d.removed} satır çıktı).</p>`}
    ${rs.pending?.length>0&&html`<p class="rel-pend"><${Icon} n="branch" s=${13}/> Ana sürüme girip henüz ziyaretçiye ulaşmayan: ${rs.pending.slice(0,6).map(p=>"“"+scShort(p.message,40)+"”").join(", ")}</p>`}
    <div class="rel-acts"><button type="button" class="btn g s" onClick=${showCand}>${cand?"Önizlemeyi kapat":"Adayı önizle"}</button>${a.url&&html`<a class="btn g s" href=${a.url} target="_blank" rel="noopener">Canlıyı aç</a>`}<button type="button" class="btn s" disabled=${radarHold||busy==="pub"} onClick=${pub}>${busy==="pub"?"…":"İncelediğim bu sürümü yayınla"}</button></div>
    ${cand&&html`<iframe class="rel-pv" title="Yayın adayı" sandbox="allow-scripts allow-forms" srcdoc=${cand}></iframe>`}</div>`}
   ${rs.history.length>1&&html`<details class="rel-hist"><summary>Yayın geçmişi (${rs.history.length})</summary>${rs.history.map(h=>html`<div class="rel-h" key=${h.id}><span><b>#${h.id}</b> ${t(h.created)}${h.note?" · "+h.note:""}</span>${h.id===rs.live.id?html`<em>yayında</em>`:html`<button type="button" class="btn g s" disabled=${!!busy} onClick=${()=>restore(h.id)}>${busy==="rs"+h.id?"…":"Bu sürümü geri al"}</button>`}</div>`)}</details>`}
  </section>`};
 const toGh=()=>run("gh",async()=>{const j=await api("POST","/api/apps/"+a.id+"/github");setGh(j);toast("GitHub'a kaydedildi")});
 const linkGh=()=>run("ghl",async()=>{if(ghNeedToken())return;const j=await api("POST","/api/auth/link");location.href=API+"/api/auth/oauth/github/start?link="+encodeURIComponent(j.link)});
 const chk=()=>run("dom",async()=>{const j=await api("GET","/api/domain/check?name="+encodeURIComponent(dom));setDomRes(j.results)});
 const askDomain=d=>run("ask",async()=>{const id="GM-"+Date.now().toString(36).toUpperCase();await api("POST","/api/orders",{id,name:auth.user.name||auth.user.email,email:auth.user.email,brand:a.title,domain:d,tier:"site",mobile:"yok",hosting:"biz",ai:[],bakim:false,idea:"Alan adı alımı ve bağlama: "+d+" → "+(a.url||"(henüz yayınlanmadı)"),type:"alan-adi",total:0,monthly:0});toast("Talebiniz alındı ("+id+"). Ekibimiz size ulaşacak.")});
 const toStore=listed=>run("store",async()=>{if(!listed&&a.meta?.radarOrigin&&auth.user?.admin){await api("PATCH","/api/admin/projects/"+a.id,{listed:false});upd({...a,listed:false});setNotice({text:"Uygulama Keşfet’ten kaldırıldı"});return}await api("PUT","/api/apps/"+a.id,{category:cat,description:desc});const j=await api("POST","/api/apps/"+a.id+"/publish",{slug:slugify2(slug||a.title),listed,price:+price||0});upd({...a,...j.app,category:cat,description:desc});setNotice({text:listed?"Uygulama Keşfet’te listelendi":"Uygulama Keşfet’ten kaldırıldı"})});
 return html`<${UiDialog} label="Yayın merkezi" width="1000px" close=${close}><div class="box publish-panel">
  <div style=${{display:"flex",gap:12,alignItems:"center",flexWrap:"wrap",marginBottom:14}}><${AppIcon} emoji=${a.emoji} color=${a.color} size=${48}/><div><h2 style=${{margin:0,fontSize:20}}>${a.title}</h2><span style=${{color:"var(--mut)",fontSize:13}}>Yayın merkezi</span></div>${openHostinger&&html`<button type="button" class="btn g s" onClick=${()=>{close();openHostinger(a)}}><${Icon} n="server" s=${14}/> Hostinger VPS + SSL</button>`}<button type="button" class="btn g s" onClick=${()=>{close();dispatchEvent(new CustomEvent("gm:repo-pipeline",{detail:{tab:"delivery",repo:a.github_repo||""}}))}}><${Icon} n="monitor" s=${14}/> Masaüstü & Supabase</button><${GuideLink} topic="yayin"/><button type="button" class="ib" style=${{marginLeft:"auto"}} aria-label="Yayın merkezini kapat" onClick=${close}><${Icon} n="x" s=${16}/></button></div>
  ${notice&&html`<p class="st-profile-status" role=${notice.error?"alert":"status"}>${notice.text}</p>`}
  <div style=${{display:"grid",gridTemplateColumns:"minmax(0,1.6fr) minmax(260px,1fr)",gap:14}} class="studio-grid">
  <div>
   ${a.meta?.radarOrigin&&html`<${RadarReview} app=${a} admin=${auth.user?.admin} busy=${busy} approve=${approve}/>`}
   ${relCard()}
   <${PublishStep} n="1" done=${!!a.url} title="⚡ Hemen yayınla (ücretsiz)" sub="Birkaç saniyede herkesin açabileceği bir adres">
    ${a.url?html`<div style=${{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}><a href=${a.url} target="_blank" style=${{fontWeight:700}}>${a.url.replace("https://","")}</a><button class="btn g s" onClick=${async()=>{try{await navigator.clipboard.writeText(a.url);toast("Adres kopyalandı")}catch(e){}}}>Kopyala</button><button class="btn g s" disabled=${radarHold||busy==="pub"} onClick=${pub}>Son hâli yayınla</button></div>
     <p style=${{color:"var(--mut)",fontSize:12.5,lineHeight:1.6,margin:"8px 0 0"}}><${Icon} n="phone" s=${16}/> <b>Telefona indirmek için:</b> adresi telefonda açın → iPhone'da Paylaş ⬆️, Android'de ⋮ menüsü → <b>"Ana Ekrana Ekle"</b>. Uygulama simgesiyle telefona yüklenir.</p>`
    :html`<div style=${{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}><span style=${{color:"var(--mut)"}}>app.gitmapp.com/</span><input class="in" style=${{flex:"1 1 140px"}} aria-label="Yayın adresi" value=${slug} onInput=${e=>setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g,"").slice(0,40))}/><button class="btn" disabled=${radarHold||busy==="pub"} onClick=${pub}>${busy==="pub"?"…":"Yayınla"}</button></div><label class="publish-visibility"><input type="checkbox" checked=${listedOnPublish} onChange=${e=>setListedOnPublish(e.target.checked)}/> Keşfet’te listele</label>`}
   </${PublishStep}>
   <${PublishStep} n="2" done=${!!gh} title="🐙 Kendi GitHub hesabına kaydet" sub="Kodun sahibi siz olursunuz; ücretsiz GitHub Pages adresi de açılır">
    ${gh?html`<div style=${{fontSize:13,lineHeight:1.8}}>Depo: <a href=${gh.repo} target="_blank">${gh.repo.replace("https://github.com/","")}</a>${gh.pages_url&&html`<br/>Yedek adres: <a href=${gh.pages_url} target="_blank">${gh.pages_url}</a> <span style=${{color:"var(--mut)"}}>(ilk açılış 1–2 dk sürebilir)</span>`}${gh.pages_note&&html`<br/><span style=${{color:"var(--warn)"}}>${gh.pages_note}</span>`}<br/><button class="btn g s" disabled=${radarHold||busy==="gh"} onClick=${toGh}>Son hâli GitHub'a gönder</button></div>`
    :auth.user&&auth.user.github?html`<button class="btn" disabled=${radarHold||busy==="gh"} onClick=${toGh}>${busy==="gh"?"Kaydediliyor…":"GitHub'a kaydet (@"+auth.user.github+")"}</button>`
    :health.github?html`<p style=${{color:"var(--mut)",fontSize:12.5,margin:"0 0 8px"}}>GitHub hesabınız yoksa bağlantı ekranında ücretsiz açabilirsiniz.</p><button class="btn" disabled=${busy==="ghl"} onClick=${linkGh}><${Icon} n="code" s=${16}/> GitHub ile bağlan</button>`
    :html`<span style=${{color:"var(--mut)",fontSize:13}}>GitHub bağlantısı yakında açılacak.</span>`}
   </${PublishStep}>
   <${PublishStep} n="3" title="🌐 Kendi alan adın (örn. salonelif.com)" sub="Uygulaman markanın adresinde açılsın">
    <div style=${{display:"flex",gap:6,flexWrap:"wrap"}}><input class="in" style=${{flex:"1 1 160px"}} aria-label="Alan adı" value=${dom} onInput=${e=>setDom(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g,""))} placeholder="markaniz"/>${health.domain?html`<button class="btn g" disabled=${busy==="dom"} onClick=${chk}>${busy==="dom"?"…":"Sorgula"}</button>`:""}</div>
    ${domRes&&html`<table style=${{marginTop:8}}><tbody>${domRes.map(d=>html`<tr><td>${d.available?"✅":"❌"} <b>${d.domain}</b>${d.premium?" (premium)":""}</td><td style=${{textAlign:"right",whiteSpace:"nowrap"}}>${d.available?html`<a class="btn g s" target="_blank" href=${S.hostingerRef||"https://www.hostinger.com/domain-name-search"}>Kendim alayım</a> <button class="btn s" disabled=${busy==="ask"} onClick=${()=>askDomain(d.domain)}>Benim adıma alın</button>`:html`<span style=${{color:"var(--mut)",fontSize:12}}>alınmış</span>`}</td></tr>`)}</tbody></table>`}
    ${!health.domain&&html`<div style=${{display:"flex",gap:6,marginTop:8,flexWrap:"wrap"}}><a class="btn g s" target="_blank" href=${S.hostingerRef||"https://www.hostinger.com/domain-name-search"}>Hostinger'da sorgula, kendim alayım</a><button class="btn s" disabled=${!dom||busy==="ask"} onClick=${()=>askDomain(dom+".com")}>${dom||"…"}.com'u benim adıma alın</button></div>`}
    <p style=${{color:"var(--mut)",fontSize:12,lineHeight:1.6,margin:"8px 0 0"}}><b>Kendim alayım:</b> Hostinger'da kendi adınıza alırsınız, bağlama adımlarında asistan yardım eder. <b>Benim adıma alın:</b> alan adını sizin bilgilerinizle biz alır ve uygulamanıza bağlarız (ücret teklifte bildirilir).</p>
   </${PublishStep}>
   <${PublishStep} n="4" done=${a.listed} title="🛍️ Gitmapp Mağazası'na koy" sub="Başkaları uygulamanı bulsun, indirsin, kopyalayıp özelleştirsin">
    <div style=${{display:"grid",gridTemplateColumns:"1fr 120px",gap:8}}><select class="in" aria-label="Mağaza kategorisi" value=${cat} onChange=${e=>setCat(e.target.value)}>${STORE_CATS2.map(([k,ic,l])=>html`<option value=${k}>${l}</option>`)}</select><label style=${{display:"flex",alignItems:"center",gap:4}}><input class="in" type="number" aria-label="Fiyat (₺)" min="0" style=${{width:"100%"}} value=${price} onInput=${e=>setPrice(e.target.value)}/>₺</label></div>
    <textarea class="in" style=${{width:"100%",marginTop:8,minHeight:60}} aria-label="Mağaza açıklaması" maxLength="400" placeholder="Uygulamanı bir iki cümleyle anlat…" value=${desc} onInput=${e=>setDesc(e.target.value)}></textarea>
    <p style=${{color:"var(--mut)",fontSize:12,margin:"4px 0 8px"}}>0 ₺ ücretsiz. Ücretli ürünlerde alıcı düzenlenebilir kopya için talep açar. Ödeme, yönetimde teyit edildikten sonra erişim açılır.</p>
    <div style=${{display:"flex",gap:8}}><button class="btn" disabled=${radarHold||busy==="store"} onClick=${()=>toStore(true)}>${a.listed?"Bilgileri güncelle":"Mağazaya koy"}</button>${a.listed&&html`<button class="btn g" disabled=${busy==="store"} onClick=${()=>toStore(false)}>Mağazadan kaldır</button>`}</div>
   </${PublishStep}>
  </div>
  <div class="box" style=${{margin:0,minHeight:360}}><${Assistant} context=${{uygulama:a.title,yayinda:!!a.url,adres:a.url,github:!!gh,magazada:!!a.listed}}/></div>
 </div></div></${UiDialog}>`;
}

function PublishDrawer({app,auth,toast,close,openCloudPublish,openAuth}){
 const [vpsIp,setVpsIp]=useState("");
 const [agentUrl,setAgentUrl]=useState("");
 const [webhookSecret,setWebhookSecret]=useState("");
 const [secretSet,setSecretSet]=useState(false);
 const [domain,setDomain]=useState("");
 const [supabaseUrl,setSupabaseUrl]=useState("");
 const [supabaseAnonKey,setSupabaseAnonKey]=useState("");
 const [supabaseServiceKey,setSupabaseServiceKey]=useState("");
 const [supabaseAnonSet,setSupabaseAnonSet]=useState(false);
 const [supabaseProjects,setSupabaseProjects]=useState([]);
 const [supabaseLinkError,setSupabaseLinkError]=useState("");
 const [supabaseSelection,setSupabaseSelection]=useState("");
 const [selectingSupabase,setSelectingSupabase]=useState(false);
 const supabaseRequest=useRef(null);
 const [extraEnv,setExtraEnv]=useState("");
 const [deploying,setDeploying]=useState(false);
 const [steps,setSteps]=useState([
  {n:1,state:"idle",title:"Adım 1: GitHub Repo Oluşturuldu",detail:"Proje kodları GitHub deposuna gönderilir"},
  {n:2,state:"idle",title:"Adım 2: Docker Build Alınıyor",detail:"Hostinger VPS üzerinde imaj derlenir ve konteyner başlatılır"},
  {n:3,state:"idle",title:"Adım 3: SSL Sertifikası ve Domain Aktif",detail:"Caddy ters vekil + otomatik Let's Encrypt HTTPS bağlanır"}
 ]);
 const [logs,setLogs]=useState([]);
 const [liveUrl,setLiveUrl]=useState("");
 const [repoUrl,setRepoUrl]=useState(app.github_repo||"");
 const [err,setErr]=useState("");
 const [copiedScript,setCopiedScript]=useState(false);
 const logRef=useRef(null);

 useEffect(()=>{
  const onKey=e=>{if(e.key==="Escape"&&!deploying)close()};
  addEventListener("keydown",onKey);
  return()=>removeEventListener("keydown",onKey);
 },[deploying,close]);

 useEffect(()=>{
  if(!auth.user||!app?.id)return;
  let alive=true;
  api("GET","/api/deploy/hostinger/config?appId="+encodeURIComponent(app.id)).then(j=>{
   if(!alive||!j?.config)return;
   const c=j.config;
   if(c.vpsIp)setVpsIp(c.vpsIp);
   if(c.agentUrl)setAgentUrl(c.agentUrl);
   if(c.secretSet)setSecretSet(true);
   if(c.domain)setDomain(c.domain);
   if(c.supabaseUrl)setSupabaseUrl(c.supabaseUrl);
   if(c.supabaseAnonKeySet)setSupabaseAnonSet(true);
   if(c.lastUrl&&c.lastStatus==="ok")setLiveUrl(c.lastUrl);
  }).catch(()=>{});
  return()=>{alive=false};
 },[auth.user?.id,app?.id]);

 useEffect(()=>{
  if(!auth.user?.id)return;
  const controller=new AbortController();
  api("GET","/api/dot/supabase",null,controller.signal).then(state=>{
   if(state.configured&&state.connected)return api("GET","/api/dot/supabase/projects",null,controller.signal);
  }).then(result=>{if(result&&!controller.signal.aborted)setSupabaseProjects(result.projects)})
   .catch(error=>{if(!controller.signal.aborted&&error.status===412)setSupabaseLinkError("Supabase oturumunu Dot Bağlantılar’dan yenile.")});
  return()=>{controller.abort();supabaseRequest.current?.abort()};
 },[auth.user?.id]);

 async function selectSupabase(event){
  const ref=event.target.value;
  if(!ref)return;
  supabaseRequest.current?.abort();
  const controller=new AbortController();
  supabaseRequest.current=controller;
  setSelectingSupabase(true);
  setSupabaseLinkError("");
  try{
   const result=await api("GET","/api/dot/supabase/projects/"+encodeURIComponent(ref)+"/publishable",null,controller.signal);
   if(controller.signal.aborted)return;
   setSupabaseUrl(result.url);
   setSupabaseAnonKey(result.key);
   setSupabaseServiceKey("");
   setSupabaseAnonSet(false);
   setSupabaseSelection(ref);
  }catch(error){
   if(!controller.signal.aborted)setSupabaseLinkError(error.message);
  }finally{
   if(!controller.signal.aborted)setSelectingSupabase(false);
  }
 }
 useEffect(()=>{if(logRef.current)logRef.current.scrollTop=logRef.current.scrollHeight},[logs]);

 const cleanDom=domain.trim().toLowerCase().replace(/^https?:\/\//,"").replace(/\/.*$/,"");
 const cleanIp=vpsIp.trim();
 const effectiveAgent=agentUrl.trim()||(cleanIp?"http://"+cleanIp+":9090/deploy":"");

 async function copyText(text,msg){
  try{await navigator.clipboard.writeText(text);toast(msg)}catch{toast("Kopyalanamadı")}
 }

 async function copySetupScript(){
  try{
   const j=await api("GET","/api/deploy/hostinger/script");
   await navigator.clipboard.writeText(j.script);
   setCopiedScript(true);
   toast("setup-hostinger-vps.sh panoya kopyalandı");
   setTimeout(()=>setCopiedScript(false),2500);
  }catch(e){toast(e.message)}
 }

 async function startDeploy(e){
  e.preventDefault();
  if(!auth.user){openAuth&&openAuth("Hostinger VPS yayını için önce giriş yap.");return}
  if(selectingSupabase||deploying)return;
  if(!cleanIp&&!agentUrl.trim()){setErr("Hostinger VPS IP adresi veya Agent URL gir.");return}
  if(!cleanDom){setErr("Bağlanacak alan adını gir (ör. uygulamam.com).");return}
  if(!webhookSecret.trim()&&!secretSet){setErr("Webhook Secret gir (VPS kurulum betiği çıktısından kopyala).");return}

  setDeploying(true);
  setErr("");
  setLiveUrl("");
  setLogs(["Yayınlama başlatılıyor..."]);
  setSteps([
   {n:1,state:"running",title:"Adım 1: GitHub Deposuna Gönderiliyor",detail:"Bağlantı kuruluyor..."},
   {n:2,state:"idle",title:"Adım 2: Docker Build Alınıyor",detail:"Bekliyor"},
   {n:3,state:"idle",title:"Adım 3: SSL Sertifikası ve Domain Aktif",detail:"Bekliyor"}
  ]);

  try{
   const headers={"Content-Type":"application/json",Accept:"text/event-stream"};
   const tok=TOK.get();
   if(tok)headers.Authorization="Bearer "+tok;
   const resp=await fetch(API+"/api/deploy/hostinger",{
    method:"POST",
    headers,
    body:JSON.stringify({
     appId:app.id,
     vpsIp:cleanIp,
     agentUrl:agentUrl.trim(),
     webhookSecret:webhookSecret.trim(),
     domain:cleanDom,
     supabaseUrl:supabaseUrl.trim(),
     supabaseAnonKey:supabaseAnonKey.trim(),
     supabaseServiceKey:supabaseServiceKey.trim(),
     extraEnv:extraEnv.trim(),
     stream:true
    })
   });

   if(!resp.ok){
    const txt=await resp.text();
    let msg=txt;
    try{msg=JSON.parse(txt).error||msg}catch{}
    throw new Error(msg||"Deploy başlatılamadı (HTTP "+resp.status+")");
   }

   const reader=resp.body.getReader();
   const dec=new TextDecoder();
   let buf="";
   while(true){
    const {done,value}=await reader.read();
    if(done)break;
    buf+=dec.decode(value,{stream:true});
    const parts=buf.split("\n\n");
    buf=parts.pop()||"";
    for(const chunk of parts){
     for(const line of chunk.split("\n")){
      if(!line.startsWith("data:"))continue;
      let ev;
      try{ev=JSON.parse(line.slice(5).trim())}catch{continue}
      if(ev.type==="log"&&ev.line){
       setLogs(prev=>[...prev.slice(-140),ev.line]);
      }else if(ev.type==="step"){
       if(ev.repoUrl)setRepoUrl(ev.repoUrl);
       setSteps(prev=>prev.map(s=>s.n===ev.step?{...s,state:ev.status||"running",title:ev.title||s.title,detail:ev.detail||s.detail}:s));
      }else if(ev.type==="done"){
       if(ev.liveUrl)setLiveUrl(ev.liveUrl);
       if(ev.repoUrl)setRepoUrl(ev.repoUrl);
       setSecretSet(true);
       setWebhookSecret("");
       setSteps(prev=>prev.map(s=>({...s,state:"done"})));
       setLogs(prev=>[...prev,"✓ Yayın tamamlandı: "+(ev.liveUrl||"https://"+cleanDom)]);
       toast("Uygulaman canlıda: "+(ev.liveUrl||"https://"+cleanDom));
      }else if(ev.type==="error"){
       throw new Error(ev.error||"Yayınlama sırasında hata oluştu");
      }
     }
    }
   }
  }catch(ex){
   const msg=ex?.message||String(ex);
   setErr(msg);
   setLogs(prev=>[...prev,"✗ HATA: "+msg]);
   setSteps(prev=>prev.map(s=>s.state==="running"?{...s,state:"error",detail:msg}:s));
  }finally{
   setDeploying(false);
  }
 }

 return html`<div class="pub-drawer-back" onClick=${e=>{if(e.target===e.currentTarget&&!deploying)close()}}>
  <aside class="pub-drawer" role="dialog" aria-modal="true" aria-label="Canlıya Al — Hostinger VPS">
   <header class="pub-drawer-head">
    <${AppIcon} emoji=${app.emoji} color=${app.color} size=${38}/>
    <div style=${{minWidth:0,flex:1}}>
     <h2>Canlıya Al (Publish)</h2>
     <div style=${{fontSize:12,color:"var(--mut)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>${app.title} · Hostinger VPS + Domain & SSL</div>
    </div>
    ${openCloudPublish&&html`<button type="button" class="btn g s" disabled=${deploying} onClick=${()=>{close();openCloudPublish(app)}}>Gitmapp Bulut</button>`}
    <button type="button" class="btn g s" disabled=${deploying} onClick=${()=>{close();dispatchEvent(new CustomEvent("gm:repo-pipeline",{detail:{tab:"delivery",repo:app.github_repo||""}}))}}><${Icon} n="monitor" s=${14}/> Masaüstü</button>
    <button type="button" class="ib" aria-label="Yayın çekmecesini kapat" disabled=${deploying} onClick=${close}><${Icon} n="x" s=${16}/></button>
   </header>

   <form class="pub-drawer-body" id="pub-hostinger-form" onSubmit=${startDeploy}>
    ${!auth.user&&html`<div class="pub-card" role="status"><span>Yayınlamak için önce Gitmapp hesabına giriş yap.</span><button type="button" class="btn s" onClick=${()=>openAuth&&openAuth("Canlıya almak için giriş yap.")}>Giriş yap</button></div>`}

    <section class="pub-card">
     <h3><${Icon} n="server" s=${15}/> Hostinger VPS Bağlantısı</h3>
     <div class="pub-grid">
      <label class="pub-field"><b>Hostinger VPS IP Adresi</b>
       <input class="in" id="pd-vps-ip" placeholder="ör. 185.22.10.44" value=${vpsIp} onInput=${e=>setVpsIp(e.target.value)} disabled=${deploying}/>
      </label>
      <label class="pub-field"><b>Bağlanacak Domain Adı</b>
       <input class="in" id="pd-domain" placeholder="ör. uygulamam.com" value=${domain} onInput=${e=>setDomain(e.target.value)} disabled=${deploying}/>
      </label>
     </div>
     <label class="pub-field"><b>Agent URL (isteğe bağlı)</b>
      <input class="in" id="pd-agent-url" placeholder=${effectiveAgent||"http://VPS_IP:9090/deploy"} value=${agentUrl} onInput=${e=>setAgentUrl(e.target.value)} disabled=${deploying}/>
     </label>
     <label class="pub-field"><b>Webhook Secret ${secretSet&&html`<span style=${{color:"var(--ok)",fontWeight:600}}>· kayıtlı</span>`}</b>
      <input class="in" id="pd-secret" type="password" autocomplete="off" placeholder=${secretSet?"Kayıtlı sır kullanılacak (değiştirmek için yeni gir)":"setup-hostinger-vps.sh çıktısındaki Webhook Secret"} value=${webhookSecret} onInput=${e=>setWebhookSecret(e.target.value)} disabled=${deploying}/>
     </label>
     <div style=${{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap",justifyContent:"space-between"}}>
      <span style=${{fontSize:11.5,color:"var(--mut)"}}>VPS kurulumunu henüz yapmadın mı?</span>
      <button type="button" class="btn g s" onClick=${copySetupScript}><${Icon} n="copy" s=${13}/> ${copiedScript?"Betik kopyalandı ✓":"VPS kurulum betiğini kopyala"}</button>
     </div>
    </section>

    <section class="pub-dns" aria-label="Hostinger DNS Zone ayarı">
     <div style=${{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}>
      <b>Hostinger DNS Zone — Tek Yapman Gereken</b>
      <span style=${{fontSize:11.5,color:"var(--mut)"}}>SSL otomatik alınır</span>
     </div>
     <div class="pub-dns-row">
      <span><b>A</b></span>
      <span>@</span>
      <span style=${{overflow:"hidden",textOverflow:"ellipsis"}}>${cleanIp||"VPS IP Adresin"}</span>
      <button type="button" class="btn g s" disabled=${!cleanIp} onClick=${()=>copyText(cleanIp,"VPS IP kopyalandı")}>Kopyala</button>
     </div>
     <small style=${{color:"var(--mut)",lineHeight:1.45}}>Hostinger hPanel › Alan Adları › <b>${cleanDom||"uygulamam.com"}</b> › DNS Zone ekranında <b>A Kaydı → ${cleanIp||"VPS IP"}</b> yönlendirmesini eklemen yeterli; Caddy Let's Encrypt SSL sertifikasını otomatik alır.</small>
    </section>

    <section class="pub-card">
     <h3><${Icon} n="database" s=${15}/> Supabase & Ortam Değişkenleri (.env)</h3>
     ${supabaseProjects.length>0&&html`<label class="pub-field"><b>Bağlı Supabase projesi</b>
      <select class="in" aria-label="Bağlı Supabase projesi" value=${supabaseSelection} onChange=${selectSupabase} disabled=${deploying||selectingSupabase}>
       <option value="">Proje seç</option>
       ${supabaseProjects.map(project=>html`<option value=${project.ref} key=${project.ref}>${project.name} · ${project.ref}</option>`)}
      </select>
     </label>`}
     ${selectingSupabase&&html`<p role="status">Projenin yayınlanabilir anahtarı alınıyor…</p>`}
     ${supabaseLinkError&&html`<p role="alert">${supabaseLinkError}</p>`}
     <label class="pub-field"><b>NEXT_PUBLIC_SUPABASE_URL</b>
      <input class="in" id="pd-sb-url" placeholder="https://proje-id.supabase.co" value=${supabaseUrl} onInput=${e=>{setSupabaseUrl(e.target.value);setSupabaseSelection("");setSupabaseAnonKey("");setSupabaseServiceKey("");setSupabaseAnonSet(false)}} disabled=${deploying||selectingSupabase}/>
     </label>
     <div class="pub-grid">
      <label class="pub-field"><b>NEXT_PUBLIC_SUPABASE_ANON_KEY ${supabaseAnonSet&&html`<span style=${{color:"var(--ok)"}}>· kayıtlı</span>`}</b>
       <input class="in" id="pd-sb-anon" type="password" autocomplete="off" placeholder=${supabaseAnonSet?"Kayıtlı anahtar kullanılacak":"eyJhbGci..."} value=${supabaseAnonKey} onInput=${e=>setSupabaseAnonKey(e.target.value)} disabled=${deploying||selectingSupabase}/>
      </label>
      <label class="pub-field"><b>SUPABASE_SERVICE_ROLE_KEY (opsiyonel)</b>
       <input class="in" id="pd-sb-srv" type="password" autocomplete="off" placeholder="İsteğe bağlı sunucu anahtarı" value=${supabaseServiceKey} onInput=${e=>setSupabaseServiceKey(e.target.value)} disabled=${deploying||selectingSupabase}/>
      </label>
     </div>
     <label class="pub-field"><b>Ek .env Satırları (isteğe bağlı)</b>
      <textarea class="in" id="pd-extra-env" rows="2" placeholder="API_KEY=...&#10;APP_MODE=production" value=${extraEnv} onInput=${e=>setExtraEnv(e.target.value)} disabled=${deploying}></textarea>
     </label>
    </section>

    <section class="pub-card" aria-label="Canlı yayın adımları">
     <h3><${Icon} n="rocket" s=${15}/> Canlı Yayın Durumu</h3>
     <div class="pub-steps">
      ${steps.map(s=>html`<div class="pub-step" key=${s.n} data-state=${s.state}>
       <span class="pub-step-dot">${s.state==="done"?"✓":s.state==="error"?"!":s.n}</span>
       <div style=${{minWidth:0,flex:1}}>
        <div style=${{fontWeight:600}}>${s.title}</div>
        <div style=${{fontSize:12,color:"var(--mut)",wordBreak:"break-word"}}>${s.detail}</div>
       </div>
      </div>`)}
     </div>
     ${logs.length>0&&html`<pre class="pub-log" ref=${logRef} aria-live="polite">${logs.join("\n")}</pre>`}
     ${err&&html`<p class="st-profile-status" role="alert" style=${{margin:0}}>${err}</p>`}
     ${liveUrl&&html`<div class="pub-live" role="status">
      <div style=${{fontSize:12,fontWeight:600,color:"var(--ok)"}}>✓ Uygulaman SSL ile canlıda!</div>
      <a href=${liveUrl} target="_blank" rel="noopener noreferrer">${liveUrl}</a>
      <div style=${{display:"flex",gap:8,flexWrap:"wrap"}}>
       <a class="btn s" href=${liveUrl} target="_blank" rel="noopener noreferrer"><${Icon} n="external" s=${14}/> Canlı siteyi aç</a>
       <button type="button" class="btn g s" onClick=${()=>copyText(liveUrl,"Canlı adres kopyalandı")}>Adresi kopyala</button>
       ${repoUrl&&html`<a class="btn g s" href=${repoUrl} target="_blank" rel="noopener noreferrer"><${Icon} n="github" s=${14}/> GitHub deposu</a>`}
      </div>
     </div>`}
    </section>
   </form>

   <footer class="pub-drawer-foot">
    <button type="submit" form="pub-hostinger-form" class="btn" style=${{flex:1}} disabled=${deploying||selectingSupabase}>
     <${Icon} n="rocket" s=${15}/> ${deploying?"Yayınlanıyor (canlı log akıyor)...":"Yayınlamayı Başlat"}
    </button>
    <button type="button" class="btn g" disabled=${deploying} onClick=${close}>Kapat</button>
   </footer>
  </aside>
 </div>`;
}

/* ================= v3.3 — APP STORE TARZI KEŞFET, CAM KENAR ÇUBUĞU, HAYALET İMLEÇ ================= */

// Shell navigation tones follow the selected appearance; project colors stay independent.
const TILE={indir:["download","var(--spectrum-accent),var(--spectrum-cyan)"],araclar:["wrench",""],katalog:["grid",""],raporlar:["file","var(--spectrum-accent),var(--spectrum-accent)"],ajanlar:["bot","var(--spectrum-violet),var(--spectrum-cyan)"],core:["shield","var(--spectrum-emerald),var(--spectrum-emerald)"],saha:["briefcase","var(--spectrum-accent),var(--spectrum-cyan)"],"saha-merkez":["shield","var(--spectrum-accent),var(--spectrum-accent)"],"dot-fabrika":["sparkles","var(--spectrum-accent),var(--spectrum-emerald)"],ekosistem:["globe","var(--spectrum-cyan),var(--spectrum-emerald)"],figma:["layers","var(--spectrum-violet),var(--spectrum-muted)"],bagdastiricilar:["plug","var(--spectrum-cyan),var(--spectrum-indigo)"],muhendis:["code","var(--spectrum-emerald),var(--spectrum-accent)"],ux:["chart",""],akademi:["bookOpen","var(--spectrum-cyan),var(--spectrum-indigo)"],beceriler:["brain","var(--spectrum-violet),var(--spectrum-violet)"],depo:["box","var(--spectrum-muted),var(--spectrum-muted)"],odemeler:["card",""],"beceri-avcisi":["brain",""],"kod-ajani":["bot",""],yetenek:["plug",""],"musteri-avi":["target",""],"github-ayar":["github",""],"google-ayar":["globe",""],posta:["mail","var(--spectrum-cyan),var(--spectrum-accent)"],gunluk:["sparkles","var(--spectrum-muted),var(--spectrum-cyan)"],kreator:["video",""],eposta:["mail",""],"yapay-zeka":["cpu",""],filo:["server",""],portfoy:["briefcase",""],maliyetler:["chart",""],"uretim-ajani":["bot",""],yonetim:["grid",""],kullanicilar:["users",""],"yonetim-projeler":["folder",""],"$beceri":["brain",""],"$asistan":["headphones",""],ana:["pen",""],baglantilar:["plug",""],eylem:["bell",""],otomasyon:["automation",""],"$ara":["search",""],"$more":["more",""],temalar:["palette",""],"ui-kitler":["grid",""],sablonlar:["layers","var(--spectrum-cyan),var(--spectrum-violet)"],magaza:["star","var(--spectrum-accent),var(--spectrum-indigo)"],studio:["hammer","var(--spectrum-muted),var(--spectrum-violet)"],oyunlar:["rocket","var(--spectrum-violet),var(--spectrum-violet)"],kategoriler:["grid","var(--spectrum-cyan),var(--spectrum-accent)"],uygulamalarim:["folder","var(--spectrum-emerald),var(--spectrum-emerald)"],modeller:["cpu","var(--spectrum-violet),var(--spectrum-indigo)"],hesabim:["user","var(--spectrum-subtle),var(--spectrum-muted)"],dunya:["puzzle","var(--spectrum-muted),var(--spectrum-muted)"],olustur:["users","var(--spectrum-cyan),var(--spectrum-cyan)"],paketler:["card","var(--spectrum-cyan),var(--spectrum-emerald)"],"ai-destek":["bot","var(--spectrum-violet),var(--spectrum-violet)"],siparislerim:["receipt","var(--spectrum-muted),var(--spectrum-muted)"],guncel:["download","var(--spectrum-accent),var(--spectrum-cyan)"],
 siparisler:["inbox","var(--spectrum-accent),var(--spectrum-indigo)"],radar:["radar","var(--spectrum-muted),var(--spectrum-muted)"],plan:["chart","var(--spectrum-emerald),var(--spectrum-cyan)"],kesfet:["search","var(--spectrum-cyan),var(--spectrum-indigo)"],kategori:["layers","var(--spectrum-violet),var(--spectrum-violet)"],liste:["star","var(--spectrum-muted),var(--spectrum-muted)"],kuyruk:["rocket","var(--spectrum-violet),var(--spectrum-violet)"],ayar:["cog","var(--spectrum-subtle),var(--spectrum-muted)"]};
const TONES=["var(--spectrum-accent)","var(--spectrum-violet)","var(--spectrum-violet)","var(--spectrum-muted)","var(--spectrum-cyan)","var(--spectrum-emerald)","var(--spectrum-muted)","var(--spectrum-accent)"];
const NAV_TONE={"$yeni":"var(--spectrum-accent)","$plan":"var(--spectrum-emerald)","$ortam":"var(--spectrum-cyan)","$sohbet":"var(--spectrum-muted)",kreator:"var(--spectrum-violet)","$beceri":"var(--spectrum-violet)","$asistan":"var(--spectrum-cyan)",ana:"var(--spectrum-accent)","$ara":"var(--spectrum-accent)",indir:"var(--spectrum-accent)",studio:"var(--spectrum-muted)",magaza:"var(--spectrum-accent)",uygulamalarim:"var(--spectrum-emerald)",sablonlar:"var(--spectrum-violet)",baglantilar:"var(--spectrum-cyan)",eylem:"var(--spectrum-violet)",otomasyon:"var(--spectrum-muted)","$more":"var(--spectrum-muted)",oyunlar:"var(--spectrum-violet)",kategoriler:"var(--spectrum-cyan)",modeller:"var(--spectrum-violet)",dunya:"var(--spectrum-muted)",olustur:"var(--spectrum-cyan)",paketler:"var(--spectrum-emerald)","ai-destek":"var(--spectrum-violet)",siparislerim:"var(--spectrum-muted)",guncel:"var(--spectrum-accent)",hesabim:"var(--spectrum-muted)",siparisler:"var(--spectrum-accent)",radar:"var(--spectrum-muted)",plan:"var(--spectrum-emerald)",kesfet:"var(--spectrum-cyan)",kategori:"var(--spectrum-violet)",liste:"var(--spectrum-muted)",kuyruk:"var(--spectrum-violet)",ayar:"var(--spectrum-muted)"};
const toneOf=(k,n)=>NAV_TONE[k]||TONES[[...String(k||n||"x")].reduce((h,c)=>(h*31+c.charCodeAt(0))%997,0)%TONES.length];
const ecosystemRoutes={"$yeni":"newchat","$plan":"plan","$ortam":"environment","$sohbet":"chats","$fav":"favorites",ana:"idea","$ara":"search",studio:"studio",sablonlar:"templates",uygulamalarim:"projects",magaza:"discover","$asistan":"assistant",baglantilar:"connections","$beceri":"skills",eylem:"events",otomasyon:"automation"};
const EcosystemIcon=({name,s=20})=>html`<svg class="gm-icon" aria-hidden="true" focusable="false" width=${s} height=${s} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><use href=${"./brand/ecosystem.svg#"+name}/></svg>`;
const NavIcon=({k,n,s})=>ecosystemRoutes[k]?html`<${EcosystemIcon} name=${ecosystemRoutes[k]} s=${s}/>`:html`<${Icon} n=${(TILE[k]||[n||"dot"])[0]} s=${s} c="currentColor"/>`;
const Tile=({k,n,s=28})=>html`<span class="tile" style=${{width:s,height:s}}><${NavIcon} k=${k} n=${n} s=${Math.round(s*.68)}/></span>`;
const BrandMark=({s=34,label,cls=""})=>html`<img class=${"brand gm-corp-mark "+cls} width=${s} height=${s} alt=${label||""} src="brand/mark.svg?v=corp3"/>`;
const CompactBrandMark=()=>html`<${BrandMark} s=${22}/>`;
const Wordmark=({s=19})=>html`<span class="wordmark" style=${{fontSize:s}}>gitmapp</span>`;
const CAT_META={is:["briefcase","#3b82f6,#6366f1"],verimlilik:["check","#22c55e,#14b8a6"],egitim:["cap","#f59e0b,#f97316"],saglik:["heart","#f43f5e,#ec4899"],eticaret:["bag","#8b5cf6,#d946ef"],yemek:["utensils","#f97316,#ef4444"],oyun:["gamepad","#6366f1,#a855f7"],finans:["wallet","#10b981,#22c55e"],sosyal:["chat","#0ea5e9,#22d3ee"],araclar:["wrench","#64748b,#94a3b8"],diger:["sparkles","#ec4899,#f59e0b"]};
const catName=id=>{const c=STORE_CATS2.find(x=>x[0]===id);return c?c[2]:"Diğer"};
const SYMBOL_ICON={"🩺":"clinic","⏱️":"clock","🔧":"wrench","🗓️":"calendar","✂️":"scissors","🎯": "brand_crm", "🧾": "brand_muhasebe", "📦": "brand_stok", "🛡️": "brand_sigorta", "🦷": "brand_klinik", "🏡": "brand_emlak", "✅": "check", "🍽️": "brand_restoran", "✨": "sparkles", "📅": "calendar", "💇": "scissors", "☕": "coffee", "🛒": "shopping-cart", "💰": "wallet", "🧠": "brain", "🎮": "gamepad", "🎉": "confetti", "🏋️": "barbell", "📚": "books", "🏥": "hospital", "🏠": "home", "🚗": "car", "🐾": "paw-print", "🎵": "music-notes", "📷": "camera", "💬": "chat", "🌱": "plant", "⚽": "soccer-ball", "⚖️": "scale", "⚡": "bolt", "⚫": "dot", "✈️": "airplane", "✍️": "pen", "🌙": "moon", "🌾": "grains", "🎓": "cap", "🎨": "paint-brush", "🎬": "film-strip", "🏗️": "crane", "🏢": "realty", "🏨": "bed", "🐋": "sailboat", "👥": "users", "💼": "briefcase", "📄": "file", "📇": "users", "📡": "radar", "📱": "phone", "🔎": "search", "🔵": "dot", "🚀": "rocket", "🚚": "truck", "🛠️": "wrench", "🖼️": "image", "🟠": "dot", "🟢": "dot", "🟣": "dot", "🟧": "grid", "🤖": "bot", "🦙": "cpu", "💅": "flower", "🧖": "hand-heart", "🔥": "flame", "🗺️": "map", "📸": "camera", "🌐": "globe", "🌍": "globe", "🌟": "star", "⭐": "star", "👾": "gamepad", "🐙": "code", "🏁": "target", "💳": "card", "🔗": "link", "📨": "send", "⬇": "download", "👁": "eye", "✏️": "edit", "🔑": "key", "🗂️": "folder", "💡": "bolt", "🛍️": "bag", "🗑️": "trash", "📊": "chart", "💎": "gem", "🧭": "compass", "💪": "barbell", "▶": "play", "★": "star", "☆": "star", "⑂": "share"};
function symbolIcon(value,size=16){const n=Object.hasOwn(SYMBOL_ICON,value)?SYMBOL_ICON[value]:value;return Object.hasOwn(ICON_SVG,n)?html`<${Icon} n=${n} s=${size}/>`:value}
// Some catalog labels still include a legacy leading symbol.
function iconLabel(text){text=String(text||"");const split=text.indexOf(" ");const head=split>0?text.slice(0,split):"";const name=SYMBOL_ICON[head]||EMOJI_EXTRA[head];
 if(name)return html`<${Icon} n=${name} s=${16}/> ${text.slice(split+1)}`;
 return /^[\u2600-\u27BF\u2B50\u{1F300}-\u{1FAFF}]/u.test(head)?text.slice(split+1):text;
}
const APP_COLORS=["#0a84ff","#5e5ce6","#bf5af2","#ff375f","#ff453a","#ff9f0a","#30d158","#64d2ff","#ac8e68","#8e8e93","#1c1c1e","#e4ff3d"];
Object.assign(SYMBOL_ICON,{"🐍":"gamepad","🧱":"box","🍕":"utensils","🧑‍⚕️":"clinic","🚀":"rocket","🐙":"github","💅":"sparkles","🧖":"heart","📱":"device","🌐":"globe","🎯":"brand_crm"});
const AppIcon2=({emoji,color,size=64})=>{const c=/^#[0-9a-f]{6}$/i.test(color||"")?color:"#5e5ce6";const n=Object.hasOwn(SYMBOL_ICON,emoji)?SYMBOL_ICON[emoji]:Object.hasOwn(ICON_SVG,emoji||"")?emoji:"sparkles";const light=lumHex(c)>.62;
 return html`<div class="appic" style=${{width:size,height:size,borderRadius:size*.2237,color:light?"#1c1c1e":"#fff",background:"linear-gradient(180deg,color-mix(in srgb,"+c+" 70%,#fff) 0%,"+c+" 55%,color-mix(in srgb,"+c+" 84%,#000) 100%)",boxShadow:"inset 0 1px 0 rgba(255,255,255,.32),inset 0 -1px 0 rgba(0,0,0,.18),0 "+Math.round(size*.08)+"px "+Math.round(size*.22)+"px -"+Math.round(size*.1)+"px rgba(0,0,0,.6)"}}><${Icon} n=${n} s=${Math.round(size*.5)} w=${size>=48?1.6:1.9}/></div>`};
// v6.8: proje işareti. Varsayılan (✨ + mor) yapay zekâ pırıltısıyla karışıyordu; seçilmemişse adın baş harfi nötr zeminde
const ProjectMark=({emoji,color,title,size=28})=>{const chosen=!!emoji&&!(emoji==="✨"&&(color||"").toLowerCase()==="#5e5ce6");
 if(chosen)return html`<${AppIcon2} emoji=${emoji} color=${color} size=${size}/>`;
 const ch=(String(title||"").trim()[0]||"").toLocaleUpperCase("tr");
 return html`<span class="pmark" style=${{width:size,height:size}} aria-hidden="true">${ch||html`<${Icon} n="folder" s=${Math.round(size*.5)}/>`}</span>`};
function IconPick({emoji,color,set,title}){const [o,setO]=useState(false);useEffect(()=>{if(!o)return;const h=e=>{if(!e.target.closest(".icp"))setO(false)};const k=e=>{if(e.key==="Escape")setO(false)};setTimeout(()=>document.addEventListener("click",h),0);addEventListener("keydown",k);return()=>{document.removeEventListener("click",h);removeEventListener("keydown",k)}},[o]);
 return html`<span class="icp"><button type="button" class="icp-b" title="Proje simgesi ve rengi" aria-label="Proje simgesini değiştir" aria-expanded=${o} onClick=${()=>setO(!o)}><${ProjectMark} emoji=${emoji} color=${color} title=${title}/></button>
  ${o&&html`<div class="icp-m amenu"><div class="amenu-h">Simge</div><div class="icp-g">${EMOJIS.map(e=>html`<button type="button" key=${e} class=${e===emoji?"on":""} onClick=${()=>set({emoji:e})}><${AppIcon2} emoji=${e} color=${color} size=${36}/></button>`)}</div>
   <div class="amenu-sep"></div><button type="button" class="icp-reset" onClick=${()=>{set({emoji:"✨",color:"#5e5ce6"});setO(false)}}>Baş harfi kullan</button><div class="amenu-h">Renk</div><div class="icp-c">${APP_COLORS.map(c=>html`<button type="button" key=${c} title=${c} class=${(color||"").toLowerCase()===c?"on":""} style=${{background:c}} onClick=${()=>set({color:c})}></button>`)}<label class="icp-cc" title="Özel renk"><input type="color" value=${color||"#5e5ce6"} onInput=${e=>set({color:e.target.value})}/><${Icon} n="plus" s=${13}/></label></div></div>`}</span>`}

// ---------- Hayalet imleç: "Benim için yap" ----------
const wait=ms=>new Promise(r=>setTimeout(r,ms));
// Benim için yap: adımları gösteren rehber çubuğu (adım n/N, ne yapılıyor, durdur)
function ghostBar(steps){let b=document.getElementById("ghbar");if(!b){b=document.createElement("div");b.id="ghbar";b.setAttribute("role","status");document.body.appendChild(b)}
 b.innerHTML='<span class="ghb-dot"></span><b>Benim için yap</b><span class="ghb-t"></span><span class="ghb-p"></span><button type="button" class="ghb-x">Durdur</button>';b.querySelector(".ghb-x").onclick=()=>{window.__ghostStop=true;b.classList.remove("on")};b.classList.add("on");
 return {set:(i,t)=>{b.querySelector(".ghb-t").textContent=t||"";b.querySelector(".ghb-p").innerHTML=steps.map((_,k)=>'<i class="'+(k<i?"d":k===i?"a":"")+'"></i>').join("")},done:()=>{setTimeout(()=>b.classList.remove("on"),900)}}}
async function ghostRun(steps){window.__ghostStop=false;const bar=steps.some(s=>s.t)?ghostBar(steps):null;try{return await ghostRun0(steps,bar)}finally{bar&&bar.done()}}
async function ghostRun0(steps,bar){
 if(!GS.ghost){let ran=0,i=0;for(const st of steps){if(window.__ghostStop)break;const el=typeof st.el==="string"?document.querySelector(st.el):st.el;bar&&bar.set(i++,st.t);if(!el)continue;ran++;if(st.fn)await st.fn(el);await wait(st.after||(bar?260:60))}return ran}
 let c=document.getElementById("ghost");
 if(!c){c=document.createElement("div");c.id="ghost";c.innerHTML='<svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 3l7 18 2.5-7.5L21 11z" fill="#fff" stroke="#0f0f0e" stroke-width="1.4" stroke-linejoin="round"/></svg><span class="gh-ring"></span><span class="gh-tag">Gitmapp</span>';document.body.appendChild(c);c.style.transform="translate("+(innerWidth*.6)+"px,"+(innerHeight*.8)+"px)"}
 c.classList.add("on");await wait(60);let ran=0;
 let si=0;for(const st of steps){if(window.__ghostStop)break;const el=typeof st.el==="string"?document.querySelector(st.el):st.el;bar&&bar.set(si++,st.t);if(!el)continue;ran++;
  el.scrollIntoView({block:"center",inline:"nearest",behavior:"smooth"});await wait(220);const r=el.getBoundingClientRect();
  c.style.transform="translate("+(r.left+Math.min(r.width*.5,r.width-14))+"px,"+(r.top+r.height*.55)+"px)";await wait(st.slow?620:440);
  c.classList.add("click");el.classList.add("gh-hit");await wait(150);c.classList.remove("click");setTimeout(()=>el.classList.remove("gh-hit"),450);
  if(st.fn){const pr=st.fn(el);if(pr&&pr.then)await Promise.race([pr,wait(1500)])}await wait(st.after||120)}
 await wait(400);c.classList.remove("on");return ran;
}

// ---------- Keşfet (App Store düzeni) ----------
// Keşfet'te uygulama simgesi: rastgele fotoğraf yerine uygulamanın kendi simgesi; yoksa kategorisine uygun çizilmiş simge
const CAT_TONE={is:"#5e5ce6",verimlilik:"#0a84ff",egitim:"#ff9f0a",saglik:"#30d158",spor:"#ff375f",eticaret:"#bf5af2",yemek:"#ff6b2c",oyun:"#64d2ff",finans:"#32d74b",sosyal:"#ff2d55",araclar:"#8e8e93",guzellik:"#ff6fae",etkinlik:"#ffd60a",emlak:"#ac8e68",seyahat:"#40c8e0",teknoloji:"#5e5ce6",fotograf:"#ff9f0a",bahce:"#34c759"};
function AppPhoto({a,size}){const sec=sectorById(a.category)||sectorById({is:"is",oyun:"oyun"}[a.category]);const ic=a.emoji||(sec&&sec.ic)||KIND_ICON[a.kind]||"sparkles";
 const col=/^#[0-9a-f]{6}$/i.test(a.color||"")?a.color:CAT_TONE[a.category]||(sec&&sec.g?sec.g.split(",")[0]:"#5e5ce6");
 return html`<${AppIcon2} emoji=${ic} color=${col} size=${size}/>`}
function AppRow({a,onOpen,btn,onBtn,sub}){return html`<div class="arow" onClick=${onOpen}><${AppPhoto} a=${a} size=${68}/><div class="arow-b"><button type="button" class="arow-t arow-title" onClick=${e=>{e.stopPropagation();onOpen()}}>${a.title}</button><div class="arow-s">${sub||catName(a.category)}</div><div class="arow-a"><button class="getbtn" onClick=${e=>{e.stopPropagation();onBtn()}}>${btn}</button>${a.price?html`<span class="iap">Ücretli</span>`:a.downloads?html`<span class="iap">${fmt(a.downloads)} indirme</span>`:""}</div></div></div>`}
function Shelf({title,more,children,scroll}){const ref=useRef(null);const mv=d=>ref.current&&ref.current.scrollBy({left:d*ref.current.clientWidth*.9,behavior:"smooth"});
 return html`<section class="shelf"><div class="shelf-h"><h3>${title}</h3>${scroll&&html`<span class="shelf-n"><button class="navarr" aria-label="Önceki" onClick=${()=>mv(-1)}><${Icon} n="chevLeft" s=${18}/></button><button class="navarr" aria-label="Sonraki" onClick=${()=>mv(1)}><${Icon} n="chevRight" s=${18}/></button></span>`}${more&&html`<a class="seeall" href="#" onClick=${e=>{e.preventDefault();more()}}>Tümünü Gör</a>`}</div><div ref=${ref} class=${scroll?"shelf-x":"shelf-g"}>${children}</div></section>`}
function EdCard({eyebrow,title,text,icon,grad,onClick,emojis}){return html`<div class="edcard" onClick=${onClick}><div class="ed-t"><div class="eyebrow">${eyebrow}</div><h4>${title}</h4><p>${text}</p></div><div class="ed-art" style=${{background:"radial-gradient(circle at 30% 25%,#ffffff33,transparent 45%),linear-gradient(145deg,"+grad+")"}}><${Icon} n=${icon} s=${64} c="#fff" w=${1.4}/>${(emojis||[]).map((e,i)=>html`<span class="ed-chip" style=${{["--i"]:i}}>${symbolIcon(e,18)}</span>`)}</div></div>`}

function BrandFilm({close}){
 const ref=useRef(null);
 useEffect(()=>{const modal=ref.current;modal.showModal();return()=>modal.close()},[]);
 return ReactDOM.createPortal(html`<dialog class="brand-film" ref=${ref} aria-labelledby="film-title" onCancel=${e=>{e.preventDefault();close()}} onClick=${e=>{if(e.target===ref.current)close()}}>
  <div><header><h2 id="film-title" lang="en">Small idea. Big appetite.</h2><button class="ib" aria-label="Filmi kapat" onClick=${close}><${Icon} n="x" s=${18}/></button></header>
  <video controls playsInline preload="metadata" poster="./brand/film/poster.jpg" aria-label="Gitmapp İngilizce tanıtım filmi"><source src="./brand/film/gitmapp.mp4" type="video/mp4"/><track kind="captions" src="./brand/film/captions-en.vtt" srcLang="en" label="English"/><a href="./brand/film/gitmapp.mp4">Filmi indir</a></video></div></dialog>`,document.body);
}
function storeRoute(hash){
 const [page,search]=hash.slice(1).split("?",2);
 const params=new URLSearchParams(page==="magaza"?search:"");
 const cat=params.get("cat")||"";
 return {cat:STORE_CATS2.some(([id])=>id===cat)?cat:"",q:(params.get("q")||"").trim().slice(0,60),sort:params.get("sort")==="yeni"?"yeni":"pop",full:params.get("tum") === "1"};
}
/* v5.62 — Keşfet: akıllı arama kutusu, "Senin tarzın" kartı ve kişisel öneriler */
function StoreSearch({value,onChange,onSubmit,onClear,onIntent,onDemo}){
 const d=useTaste();const [open,setOpen]=useState(false),[act,setAct]=useState(-1);const box=useRef(null);
 const sug=useMemo(()=>tasteSuggest(value,d),[value,d]);
 const visuals=useMemo(()=>value.trim().length<2?[]:tasteRank(TEMPLATE_LIB,{d,query:value,limit:3}).map(({t})=>({kind:"tpl",w:t.name,id:t.id})),[value,d]);
 const items=[...visuals,...sug.items.filter(x=>!visuals.some(v=>v.w===x.w))].slice(0,7);
 useEffect(()=>setAct(-1),[value]);
 useEffect(()=>{if(!open)return;const h=e=>{if(box.current&&!box.current.contains(e.target))setOpen(false)};document.addEventListener("pointerdown",h);return()=>document.removeEventListener("pointerdown",h)},[open]);
 const choose=x=>{setOpen(false);if(x.kind==="tpl"&&catalogTemplate(x.id))onDemo({...catalogTemplate(x.id),showDetails:true});else onSubmit(x.w)};
 const key=e=>{if(!open&&e.key==="ArrowDown"){setOpen(true);return}
  if(e.key==="ArrowDown"){e.preventDefault();setAct(i=>Math.min(items.length-1,i+1))}
  else if(e.key==="ArrowUp"){e.preventDefault();setAct(i=>Math.max(-1,i-1))}
  else if(e.key==="Escape")setOpen(false)
  else if(e.key==="Enter"&&act>=0&&items[act]){e.preventDefault();choose(items[act])}};
 const show=open&&(items.length>0||sug.intent);
 return html`<form role="search" class="ks-form" ref=${box} onSubmit=${e=>{e.preventDefault();setOpen(false);onSubmit(value.trim())}}>
  <div class="ks-field"><${Icon} n="search" s=${17}/>
   <input aria-label="Katalogda ara" type="search" role="combobox" aria-expanded=${!!show} aria-controls="ks-list" aria-autocomplete="list" aria-activedescendant=${act>=0?"ks-o"+act:undefined} aria-label="Uygulama, şablon veya fikir ara" placeholder="Ne yapmak istiyorsun? Randevu, menü, stok, oyun…" maxlength="60" value=${value} onFocus=${()=>setOpen(true)} onInput=${e=>{onChange(e.target.value);setOpen(true)}} onKeyDown=${key}/>
   ${value&&html`<button type="button" class="ks-x" aria-label="Aramayı temizle" onClick=${()=>{onClear();setOpen(false)}}><${Icon} n="x" s=${15}/></button>`}
   <button class="ks-go" type="submit">Ara</button></div>
  ${show&&html`<div class="ks-pop" id="ks-list" role="listbox" aria-label="Arama önerileri">
   ${!value&&items.length>0&&html`<div class="ks-cap">Son aramaların</div>`}
   ${items.map((x,i)=>html`<button type="button" role="option" id=${"ks-o"+i} aria-selected=${i===act} key=${x.w} class=${"ks-opt"+(i===act?" on":"")} onMouseEnter=${()=>setAct(i)} onClick=${()=>choose(x)}>
    ${x.kind==="tpl"&&x.id?html`<img class="ks-mini" alt="" src=${"templates/previews/"+x.id+".webp"}/>`:html`<${Icon} n=${x.kind==="recent"?"clock":x.kind==="cat"?"grid":"search"} s=${14}/>`}<span>${x.w}</span><em>${{recent:"geçmiş",tpl:"şablon",sec:"sektör",cat:"kategori",word:"öneri"}[x.kind]}</em></button>`)}
   ${sug.intent&&html`<div class="ks-intent"><span class="ks-pal" aria-hidden="true">${[sug.intent.theme.p.bg,sug.intent.theme.p.pr,sug.intent.theme.p.ac].map(c=>html`<i key=${c} style=${{background:c}}></i>`)}</span><div><b>${sug.intent.sec.l} için bir şey arıyor gibisin</b><span>Tahmin edilen tasarım: ${sug.intent.theme.name} · ${sug.intent.theme.tag}</span></div>
    <button type="button" class="ks-start" onClick=${()=>{setOpen(false);onIntent(sug.intent,value.trim())}}><${Icon} n="wand" s=${14}/> Bu fikirle başla</button></div>`}
  </div>`}
 </form>`;
}
const tasteKind=k=>k==="game"?"Oyun":k==="site"?"Web sitesi":k?"Uygulama":"";
function TasteCard({p,startTemplate,compact,onSearch}){
 const [menu,setMenu]=useState(false);const on=TASTE.on();
 if(!on)return html`<div class="taste-card off"><div class="taste-ic"><${Icon} n="brain" s=${18}/></div><div class="taste-b"><b>Keşif hafızası kapalı</b><p>Açarsan aramalarından ve beğendiğin şablonlardan tarzını öğrenip öneri sunarız. ${TASTE_SYNC.ready?" Hesabına kaydedilir, cihazların arasında taşınır.":" Veriler bu cihazda kalır; giriş yaparsan hesabına taşınır."}</p></div><button class="btn g" onClick=${()=>TASTE.setOn(true)}>Hafızayı aç</button></div>`;
 const pct=Math.round(p.conf*100);
 return html`<section class=${"taste-card"+(compact?" compact":"")} aria-label="Senin tarzın">
  <div class="taste-top"><span class="taste-eyebrow"><${Icon} n="sparkles" s=${13}/> Senin tarzın</span>
   <div class="taste-meter" title=${"Profil güveni %"+pct} aria-label=${"Seni yüzde "+pct+" tanıyoruz"}><i style=${{width:Math.max(6,pct)+"%"}}></i></div>
   <div class="taste-menu"><button class="ib sm" aria-label="Hafıza ayarları" aria-expanded=${menu} onClick=${()=>setMenu(!menu)}><${Icon} n="more" s=${15}/></button>
    ${menu&&html`<div class="taste-pop" role="menu"><button role="menuitem" onClick=${()=>{TASTE.clear();setMenu(false)}}><${Icon} n="refresh" s=${14}/> Hafızayı sıfırla</button><button role="menuitem" onClick=${()=>{TASTE.setOn(false);setMenu(false)}}><${Icon} n="x" s=${14}/> Hafızayı kapat</button><small>${TASTE_SYNC.ready?"Hesabında saklanır, giriş yaptığın her cihazda aynı.":"Bu tarayıcıda saklanır. Giriş yaparsan hesabına taşınır."}</small></div>`}</div></div>
  ${p.n<2?html`<div class="taste-b"><b>Gezdikçe seni tanıyacağız</b><p>Ara, bir şablonu canlı dene ya da bir temaya bak. Renk, stil ve sektör tercihlerini hatırlayıp sana özel öneriler göstereceğiz.</p></div>`:html`
  <div class="taste-body">
   ${p.best&&html`<div class="taste-mock"><${ThemeMock} t=${p.best} kind=${p.kind==="game"?"game":"app"} w=${compact?72:92}/></div>`}
   <div class="taste-b">
    <b>${p.best?p.best.name:"Tarzın şekilleniyor"}</b>
    ${p.palette.length>0&&html`<div class="taste-sw" aria-label=${"Sevdiğin renkler: "+p.palette.join(", ")}>${p.palette.map(c=>html`<i key=${c} style=${{background:c}}></i>`)}</div>`}
    <div class="taste-tags">${[...p.secs.slice(0,2).map(s=>s.l),...p.tags.slice(0,2),tasteKind(p.kind)].filter(Boolean).map(t=>html`<span key=${t}>${t}</span>`)}</div>
   </div></div>
  ${p.best&&html`<p class="taste-why">${p.best.tag}. ${p.secs[0]?p.secs[0].l+" ilgin ve":"Baktığın"} renk tercihlerinden tahmin edildi; yeni projede “Otomatik tasarım” bu stille başlar.</p>`}
  ${onSearch&&p.q.length>0&&html`<div class="taste-q"><small>Son aramaların</small><div>${p.q.slice(0,4).map(w=>html`<button key=${w} class="chip" onClick=${()=>onSearch(w)}>${w}</button>`)}</div></div>`}
  <button class="taste-go" onClick=${()=>startTemplate({kind:p.kind||"app",theme:p.best?.id,sector:p.secs[0]?.id})}><${Icon} n="wand" s=${15}/> Bu tarzla yeni proje</button>`}
 </section>`;
}
function ForYou({startTemplate,onDemo,onUse,go,onSearch}){
 const d=useTaste();const p=useMemo(()=>tasteProfile(d),[d]);
 const recs=useMemo(()=>tasteRank(TEMPLATE_LIB,{d,limit:8}),[d]);
 const sim=useMemo(()=>d.last?similarTemplates(d.last.id,6):[],[d.last&&d.last.id]);
 const lastT=d.last&&TEMPLATE_LIB.find(t=>t.id===d.last.id);
 const ready=TASTE.on()&&p.n>=2;
 return html`<section class="foryou" aria-labelledby="foryou-h">
  <div class="gallery-heading"><h2 id="foryou-h">${ready?"Sana özel":"Öne çıkan şablonlar"}</h2><button class="chip" onClick=${()=>go("sablonlar")}>Tüm şablonlar</button></div>
  <div class="spectrum-gallery-grid">${(ready?recs.slice(0,4):["pilates","kavurma","akisoperasyon","fotostudyo"].map(id=>({t:catalogTemplate(id)}))).map(({t,why})=>html`<${TemplateTile} key=${t.id} t=${t} onDemo=${onDemo} reason=${why}/>`)}</div>
  <details class="gallery-more"><summary>Öneri tercihlerim</summary><${TasteCard} p=${p} startTemplate=${startTemplate} onSearch=${onSearch}/></details>
  ${lastT&&sim.length>0&&html`<${Shelf} title=${"“"+lastT.name+"” şablonuna benzerler"} scroll=${true}>${sim.map(t=>html`<${TplCard} key=${t.id} t=${t} onDemo=${onDemo} onUse=${onUse}/>`)}</${Shelf}>`}
 </section>`;
}
function SearchAssist({q,onFilters,filters,onDemo}){
 const d=useTaste();
 const recs=useMemo(()=>tasteRank(TEMPLATE_LIB,{d,query:q,limit:6}),[q,d]);
 const related=useMemo(()=>{const s=tasteSuggest(q,d);return s.items.filter(x=>x.kind!=="recent").slice(0,6)},[q,d]);
 if(!recs.length&&!related.length)return null;
 return html`<div class="sassist">
  ${related.length>0&&html`<div class="sa-rel"><span>İlgili aramalar</span>${related.map(x=>html`<button key=${x.w} class="chip" onClick=${()=>onFilters({...filters,q:x.w})}>${x.w}</button>`)}</div>`}
  ${recs.length>0&&html`<div class="foryou-h" style=${{marginTop:14}}><h2>Aramana uygun şablonlar</h2><span>Hazır, çalışan örnekler · canlı deneyebilirsin</span></div>
  <div class="spectrum-gallery-grid">${recs.map(({t,why})=>html`<${TemplateTile} key=${t.id} t=${t} reason=${why} onDemo=${onDemo}/>`)}</div>`}
 </div>`;
}
function DiscoveryExtras({go,startTemplate}){
 const [all,setAll]=useState(false),[film,setFilm]=useState(false);
 const floatIcons=[["🎮","#5e5ce6"],["💇","#ff375f"],["🍽️","#ff9f0a"]];
 const tplRows=(k)=>TEMPLATES.filter(t=>(t[3]||"app")===k&&!t[4]),healthRows=TEMPLATES.filter(t=>t[4]==="saglik");
 const tplRow=([ic,t,p,k],i)=>html`<${AppRow} key=${t} a=${{title:t,emoji:ic,color:"#"+["4f8cff","ff7a59","22c55e","a855f7","06b6d4","f59e0b","64748b","10b981","16a34a","f43f5e","eab308","0ea5e9"][i%12]}} sub=${k==="game"?"Oyun şablonu":k==="site"?"Web sitesi şablonu":"Uygulama şablonu"} btn="YAP" onBtn=${()=>startTemplate({prompt:p,kind:k||"app",emoji:ic})} onOpen=${()=>startTemplate({prompt:p,kind:k||"app",emoji:ic})}/>`;
 return html`<div>  <${Shelf} title="Sektörüne özel tasarımlar" scroll=${true}>${DSECTORS.map(sc=>html`<div class="seccard" key=${sc.id} onClick=${()=>{TASTE.note({type:"sector",sector:sc.id,theme:tasteOrder(sc.th)[0],w:2});startTemplate({kind:sc.id==="oyun"?"game":"app",theme:tasteOrder(sc.th)[0],sector:sc.id})}}>
   <div class="sc-h"><${Tile} n=${sc.ic} g=${sc.g} s=${34}/><div><b>${sc.l}</b><span>${sc.th.map(id=>themeById(id).name).join(" · ")}</span></div></div>
   <div class="sc-mocks">${sc.th.map((id,i)=>html`<div class="sc-m" key=${id} style=${{["--i"]:i}}><${ThemeMock} t=${themeById(id)} kind=${sc.id==="oyun"?"game":"app"} w=${84}/></div>`)}</div>
   <div class="sc-f"><span>Bu tasarımla başla</span><${Icon} n="chevRight" s=${16}/></div></div>`)}</${Shelf}>

  <${Shelf} title="Fikirlerini uygulamaya dönüştür" more=${()=>setAll(!all)}>${(all?tplRows("app"):tplRows("app").slice(0,4)).map(x=>tplRow(x,TEMPLATES.indexOf(x)))}</${Shelf}>
  <${Shelf} title="Sağlık ve titreşim">${healthRows.map(x=>tplRow(x,TEMPLATES.indexOf(x)))}</${Shelf}>
  <${Shelf} title="Bir oyun ya da site yap">${[...tplRows("game"),...tplRows("site")].map(x=>tplRow(x,TEMPLATES.indexOf(x)))}</${Shelf}>

  <div class="hero-banner">
   ${film&&html`<${BrandFilm} close=${()=>setFilm(false)}/>`}
   <div class="hb-mark"><${BrandMark} s=${380}/></div>
   <div class="hb-txt"><div class="eyebrow light">Gitmapp Stüdyo</div><h2>Kendi uygulamanı oluştur</h2><p>Uygulama, web sitesi ya da oyun. Seçtiğin yapay zekâ modeli yazar, sen tek tıkla kendi adınla yayınlarsın.</p>
    <div style=${{display:"flex",gap:10,flexWrap:"wrap"}}><button class="hb-btn" onClick=${()=>go("studio")}><${Icon} n="hammer" s=${17}/> Geliştirmeye başla</button><button class="hb-btn ghost" aria-haspopup="dialog" onClick=${()=>setFilm(true)}><${Icon} n="play" s=${16}/> Tanıtım filmini izle</button></div></div>
   <div class="hb-art">${floatIcons.map(([e,c],i)=>html`<span class="hb-ic" key=${i} style=${{["--i"]:i}}><${AppIcon2} emoji=${e} color=${c} size=${104}/></span>`)}</div>
  </div>

  <section class="shelf"><${SketchScene} onStart=${role=>startTemplate({sketch:role})}/></section>

</div>`;
}
function SectorStudioShelf(){
 const base="catalog/sector-studio/";
 const formats=[["mobile","Mobil uygulamalar"],["web","Web siteleri"],["premium","Premium · Cam"]];
 return html`<section class="collection-hero sector-studio-shelf" aria-labelledby="sector-studio-title">
  <div><h2 id="sector-studio-title">Sektör kataloğu</h2><p>100 sektör, 300 tasarım. Örnek akışı dene ve kendi projen olarak Stüdyo’da aç.</p>
   <div class="sector-studio-links"><a class="btn s" href=${base}>Tüm sektörler</a>${formats.map(([format,label])=>html`<a class="btn g s" key=${format} href=${base+"?format="+format}>${label}</a>`)}<a class="btn g s" href="catalog/mobile-concepts/">10 mobil tasarım</a></div>
  </div><figure aria-hidden="true"><img src=${base+"art/group-1.webp"} alt="" width="560" height="278" loading="lazy"/></figure>
 </section>`;
}
function Store(props){
 const {go,filters,onFilters,startTemplate,apiOn,healthError,retry,onTpl}=props;
 const {cat,q,sort,full}=filters;
 const [draft,setDraft]=useState(q);
 const [tdemo,setTdemo]=useState(null),[references,setReferences]=useState(false);
 const [result,setResult]=useState(null);const [fresh,setFresh]=useState([]);const [request,reload]=useState(0);
 const query=new URLSearchParams({cat,q,sort:sort==="yeni"?"yeni":""}).toString();
 const current=result?.query===query?result:null;
 const apps=current?.apps||null;
 useEffect(()=>{setDraft(q)},[q]);
 useEffect(()=>{
  if(!apiOn)return;
  const controller=new AbortController();
  api("GET","/api/store?"+query,undefined,controller.signal).then(j=>{
   if(!controller.signal.aborted)setResult({query,apps:j.apps});
  }).catch(e=>{if(!controller.signal.aborted)setResult({query,error:e.message})});
  if(q.length>2){track("search",{query:q,category:"magaza"});TASTE.note({type:"search",text:q})}
  return ()=>controller.abort();
 },[query,apiOn,request]);
 useEffect(()=>{if(apiOn)api("GET","/api/store?sort=yeni").then(j=>setFresh(j.apps)).catch(()=>{})},[apiOn]);
 useEffect(()=>{track("store_view",{category:cat||null});if(cat)TASTE.note({type:"cat",sector:STORE_SECTOR[cat],kind:cat==="oyun"?"game":null,w:.8})},[cat]);
 const open=a=>{TASTE.note({type:"open",id:"app:"+a.slug,text:[a.title,a.description].filter(Boolean).join(" "),colors:[a.color],sector:STORE_SECTOR[a.category],kind:a.category==="oyun"?"game":"app",w:1.2});go("app/"+a.slug)};
 const get=a=>{window.open(a.url,"_blank","noopener");api("POST","/api/store/"+a.slug+"/download").catch(()=>{})};
 const list=apps||[];
 const games=list.filter(a=>a.category==="oyun").slice(0,6);
 const popular=list.filter(a=>a.category!=="oyun").slice(0,6);
 const shown=new Set([...games,...popular].map(a=>a.slug));
 const recent=fresh.filter(a=>!shown.has(a.slug)).slice(0,6);
 const filtered=cat||q||full;
 const filtersBar=html`<${CollectionNav} page="magaza" go=${go}/>
  <${CollectionHero} title="Keşfet" copy="İşine uygun uygulamaları, mobil tasarımları ve geliştirme araçlarını keşfet." image="discover" template=${!filtered&&catalogTemplate("forma")} caption=${filtered?"Katalog seçkisi":"Forma mağazasının mobil ve web tasarımı"} action=${!filtered&&(()=>setTdemo({...catalogTemplate("forma"),showDetails:true}))} cta="Forma Mağaza’yı incele"/>
  <section class="store-nav gallery-search" aria-label="Katalogda ara">
  <${StoreSearch} onDemo=${setTdemo} value=${draft} onChange=${setDraft} onSubmit=${v=>{setDraft(v);onFilters({...filters,q:v})}} onClear=${()=>{setDraft("");onFilters({...filters,q:"",sort:cat||full?sort:"pop"})}} onIntent=${(it,text)=>{TASTE.note({type:"intent",text,sector:it.sec.id,theme:it.theme.id,w:2});startTemplate({kind:it.sec.id==="oyun"?"game":"app",theme:it.theme.id,sector:it.sec.id,prompt:text.length>12?text:undefined})}}/>
  <div class="store-categories" role="group" aria-label="Kategoriler">
   ${[["","","Tüm kategoriler"],...STORE_CATS2].map(([k,,l])=>html`<button type="button" key=${k} class=${"chip"+(cat===k?" on":"")} aria-pressed=${cat===k} onClick=${()=>onFilters({...filters,cat:k,sort:k||q?sort:"pop",full:false})}>${l}</button>`)}
  </div></section>`;

 if(filtered)return html`<div class="explore gallery-page">${filtersBar}
  <div class="ex-filter">
   <h2 style=${{margin:0,flex:1,fontSize:21}}>${q?"“"+q+"” için sonuçlar":cat?catName(cat):"Tüm uygulamalar"}</h2>
   <div class="seg" role="group" aria-label="Sıralama">${[["pop","star","Popüler"],["yeni","zap","Yeni"]].map(([k,ic,l])=>html`<button key=${k} aria-pressed=${sort===k} class=${sort===k?"on":""} onClick=${()=>onFilters({...filters,sort:k})}><${Icon} n=${ic} s=${14}/>${l}</button>`)}</div></div>
  ${healthError||current?.error?html`<div class="ex-empty" role="status"><h3>Uygulamalar yüklenemedi</h3><button class="btn" onClick=${()=>{setResult(null);if(healthError)retry();else reload(n=>n+1)}}>Tekrar dene</button></div>`
  :apps===null?html`<div class="shelf-g">${[1,2,3,4].map(i=>html`<div class="arow sk" key=${i}><div class="appic sk-b" style=${{width:68,height:68}}></div><div class="arow-b"><div class="sk-b" style=${{height:14,width:"60%"}}></div></div></div>`)}</div>`
  :!list.length?html`<div class="ex-empty" role="status"><${Icon} n="search" s=${32}/><h3>${q?"Aramana uygun uygulama bulunamadı":"Bu kategoride henüz uygulama yok"}</h3><button class="btn g" onClick=${()=>onFilters({cat:"",q:"",sort:"pop",full:false})}>Keşfet’e dön</button></div>`
  :html`<div class="shelf-g">${list.map(a=>html`<${AppRow} key=${a.id||a.slug} a=${a} onOpen=${()=>open(a)} btn=${a.price?a.price+" ₺":"AL"} onBtn=${()=>a.price?open(a):get(a)}/>`)}</div>`}
  ${q&&html`<${SearchAssist} q=${q} filters=${filters} onFilters=${onFilters} onDemo=${setTdemo}/>`}
  ${tdemo&&html`<${TplDemo} t=${tdemo} close=${()=>setTdemo(null)} onUse=${t=>{setTdemo(null);onTpl(t)}}/>`}
  </div>`;

 const Eco = window.__gmAssistantEcosystem;
 const Editorial = useMemo(() => (typeof window !== "undefined" && window.GitmappEditorial ? window.GitmappEditorial.create({ React, html, Icon }) : null), []);
 const AppStoreUI = useMemo(() => (typeof window !== "undefined" && window.GitmappAppStore ? window.GitmappAppStore.create({
  React, html, Icon, api, API, toast: props.toast, copyText: typeof copyText === "function" ? copyText : undefined,
  version: typeof VERSION !== "undefined" ? VERSION : "9.52.0",
  changelog: typeof CHANGELOG !== "undefined" ? CHANGELOG : []
 }) : null), []);
 const [editorialDetail, setEditorialDetail] = useState(null);
 const gameIns = typeof window !== "undefined" && window.GitmappInspiration?.STUDIO_INSPIRATION_CARDS?.game || [];
 const showcaseItems = [...TEMPLATE_LIB, ...gameIns.filter(g => !TEMPLATE_LIB.some(t => t.id === g.id))];
 const openEditorialItem = item => {
  if (!item) return;
  if (item.kind === "game" && item.prompt && !item.workflow) {
   if (Editorial?.EditorialDetailSheet) { setEditorialDetail(item); return; }
   startTemplate({ kind: "game", prompt: item.prompt });
   return;
  }
  const real = TEMPLATE_LIB.find(t => t.id === item.id) || item;
  setTdemo({ ...real, showDetails: true });
 };

 return html`<div class="explore gallery-page">
  ${AppStoreUI && html`<${AppStoreUI.GitmappVideoBanner}
   priceUsd=${990}
   version=${typeof VERSION !== "undefined" ? VERSION : "9.52.0"}
   onOpenPage=${() => go("app/gitmapp")}
   onDownload=${() => go("app/gitmapp?islem=indir")}
   onDevelop=${() => props.onOpenExample ? props.onOpenExample({
    title: "Gitmapp Uygulaması",
    kind: "app",
    html: AppStoreUI.buildEditableGitmappStarterHtml(typeof VERSION !== "undefined" ? VERSION : "9.52.0"),
    templatePrompt: "Gitmapp Uygulaması geliştirilebilir çalışma alanı"
   }) : go("app/gitmapp?islem=gelistir")}
  />`}
  ${Editorial && html`<div class="gm-es-discover-stage">
   <${Editorial.EditorialBentoHero}
    lcp=${true}
    items=${showcaseItems}
    onPickItem=${openEditorialItem}
    onPickSpotlight=${() => go("dot-fabrika")}
   />
   <${Editorial.EditorialCollectionRail}
    title="Koleksiyonları keşfet"
    onPickCollection=${col => dispatchEvent(new CustomEvent("gm:discover-focus", { detail: { type: col.discoverType, scroll: true } }))}
   />
   <${Editorial.EditorialStoryRail}
    title="Öne çıkan hikâyeler"
    items=${showcaseItems}
    onPickItem=${openEditorialItem}
   />
   <${Editorial.EditorialAppGrid}
    title="Beğenebilirsiniz"
    subtitle="Canlı önizleyip tek tıkla Stüdyo’da özelleştirebileceğin hazır şablonlar"
    items=${TEMPLATE_LIB.filter(t => t.premium).slice(0, 9)}
    ctaLabel="İncele"
    onPickItem=${openEditorialItem}
    moreAction=${() => go("sablonlar")}
   />
  </div>`}
  <section class="gm-discover-guide" aria-label="Keşfet başlangıç rehberi">
   <div class="gm-discover-guide-top">
    <div class="gm-discover-guide-copy">
     <span class="gm-discover-guide-kicker"><${Icon} n="compass" s=${13}/> Keşfet · Mobil Vitrin</span>
     <h1>Beğendiğin tasarımı seç, canlı dene ve kendine uyarla.</h1>
     <p>Tüm uygulama, web sitesi, oyun ve kişisel asistan örnekleri telefon ekranına tam uyumludur. Bir karta dokunup hemen önizleyebilirsin.</p>
    </div>
    <div class="gm-discover-guide-acts">
     <button type="button" class="gm-discover-guide-btn is-primary" onClick=${()=>go("studio")}><${Icon} n="sparkles" s=${15}/> Sıfırdan Geliştir</button>
     <button type="button" class="gm-discover-guide-btn" onClick=${()=>go("dot-fabrika")}><${Icon} n="bot" s=${15}/> Kişisel Asistan Kur</button>
    </div>
   </div>
   <ol class="gm-discover-steps">
    <li class="gm-discover-step"><span class="gm-discover-step-num" aria-hidden="true">1</span><div><strong>Bir örnek seç</strong><small>Sektörüne veya türüne göre görselleri kaydırıp incele.</small></div></li>
    <li class="gm-discover-step"><span class="gm-discover-step-num" aria-hidden="true">2</span><div><strong>Canlı dene</strong><small>Kartı açıp telefon, tablet veya masaüstü önizlemesini gör.</small></div></li>
    <li class="gm-discover-step"><span class="gm-discover-step-num" aria-hidden="true">3</span><div><strong>Tek tıkla özelleştir</strong><small>“Stüdyo’da başla” diyerek renk ve içeriklerini hemen değiştir.</small></div></li>
   </ol>
  </section>
  ${window.__gmQrApps&&html`<${window.__gmQrApps.GitmappAppsShelf} go=${go}/>`}
  <${SevenGallery} account=${props.account} open=${props.onOpenExample} toast=${props.toast} go=${go}/>
  ${Eco && html`<section class="sv-assistant-eco" aria-label="Asistan Vitrini ve Hazır Araçlar">
   <${Eco.AssistantShowcaseGallery}
    variant="discover"
    auth=${props.auth}
    openAuth=${props.openAuth}
    onAdapted=${ag=>go(ag?.id?"dot-fabrika?sekme=telefon&agent="+encodeURIComponent(ag.id):"dot-fabrika")}
   />
   <details class="sv-more" style=${{marginTop:14}}>
    <summary>148+ Hazır Araç & Uygulama Kataloğu (Sağlık, Spor, ERP, CRM, Oyun)</summary>
    <div style=${{marginTop:12}}>
     <${Eco.ToolsCatalogExplorer}
      variant="discover"
      auth=${props.auth}
      openAuth=${props.openAuth}
      startTemplate=${startTemplate}
      onInstalled=${(_m,aid)=>go(aid?"dot-fabrika?sekme=telefon&agent="+encodeURIComponent(aid):"dot-fabrika")}
     />
    </div>
   </details>
  </section>`}
  <details class="sv-more" open=${!!(q||cat||full)}><summary>Mağaza, oyunlar ve diğer koleksiyonlar</summary>${filtersBar}
  <${AppUiUxDiscoveryHub}
   variant="store"
   onOpenExampleInStudio=${props.onOpenExample}
   onLaunchWithSkills=${({prompt:p,kind:k,theme:th,skills:sk})=>startTemplate({kind:k||"app",theme:th,prompt:p,skills:sk})}
  />
  <${SectorStudioShelf}/>
  <${MobileTemplatePromo} compact=${true} onDemo=${setTdemo} onReferences=${()=>setReferences(true)}/>
  ${references&&html`<${MobileReferences} close=${()=>setReferences(false)}/>`}
  <${ForYou} startTemplate=${startTemplate} onDemo=${setTdemo} onUse=${onTpl} go=${go} onSearch=${w=>{setDraft(w);onFilters({...filters,q:w})}}/>
  ${popular.length>0&&html`<${Shelf} title="Popüler uygulamalar" more=${()=>onFilters({...filters,sort:"pop",full:true})}>${popular.map(a=>html`<${AppRow} key=${a.slug} a=${a} onOpen=${()=>open(a)} btn=${a.price?a.price+" ₺":"AL"} onBtn=${()=>a.price?open(a):get(a)}/>`)}</${Shelf}>`}
  ${games.length>0&&html`<${Shelf} title="Oyunlar" more=${()=>onFilters({...filters,cat:"oyun",full:false})}>${games.map(a=>html`<${AppRow} key=${a.slug} a=${a} onOpen=${()=>open(a)} btn=${a.price?a.price+" ₺":"AL"} onBtn=${()=>a.price?open(a):get(a)}/>`)}</${Shelf}>`}
  ${recent.length>0&&html`<${Shelf} title="Yeni çıkanlar">${recent.map(a=>html`<${AppRow} key=${a.slug} a=${a} onOpen=${()=>open(a)} btn=${a.price?a.price+" ₺":"AL"} onBtn=${()=>a.price?open(a):get(a)}/>`)}</${Shelf}>`}
  <div class="gallery-heading"><h2>Koleksiyonlar</h2></div><div class="spectrum-gallery-grid">
  ${[["sablonlar","Şablonlar","Web ve mobil ürünler","mimari"],["tasarim-kutuphanesi","Tasarım kütüphanesi","100 etkileşimli örnek","discover"],["baglantilar","Bağlantılar","Uygulamaya özellik ekle","plugins"],["bagdastiricilar","Bağdaştırıcılar","Hesap ve API bağla","connectors"],["beceriler","Beceriler","Sektörüne göre geliştirme planları","skills"],["muhendis","Oracle ve SAP","Kod ve günlük incelemesi","engineering"]].map(([id,title,meta,image])=>html`<${GalleryTile} key=${id} title=${title} meta=${meta} art=${html`<img class="gallery-cover" loading="lazy" alt="" src=${CATALOG_ART+image+".webp"}/>`} action=${()=>go(id)}/>`)}</div>
  <details class="gallery-more"><summary>Proje fikirleri ve sektör tasarımları</summary><${DiscoveryExtras} go=${go} startTemplate=${startTemplate}/></details>
  </details>
  ${tdemo&&html`<${TplDemo} t=${tdemo} close=${()=>setTdemo(null)} onUse=${t=>{setTdemo(null);onTpl(t)}}/>`}
  ${editorialDetail&&Editorial?.EditorialDetailSheet&&html`<${UiDialog} label=${editorialDetail.title||editorialDetail.name||"Oyun ayrıntıları"} width="720px" close=${()=>setEditorialDetail(null)}>
   <${Editorial.EditorialDetailSheet}
    item=${editorialDetail}
    backLabel="Keşfet"
    launchLabel="Oyunu Stüdyo’da Başlat"
    onClose=${()=>setEditorialDetail(null)}
    onLaunch=${item=>{setEditorialDetail(null);startTemplate({kind:"game",prompt:item.prompt||item.desc||item.title})}}
    onCustomize=${item=>{setEditorialDetail(null);dispatchEvent(new CustomEvent("gm:dot-open",{detail:{prompt:item.prompt||""}}))}}
   />
  </${UiDialog}>`}
 </div>`;
}

/* ================= v3.5 — UYGULAMA AYRINTI SAYFASI, ÇALIŞTIRMA AYARLARI, AI TESTİ ================= */


// Uygulama ayrıntı sayfası — Google Play / App Store karışımı
function AppDetail({slug,go,backToStore,auth,openAuth,openInStudio,startTemplate,onOpenExample,installed,installApp,toast,apiOn,healthError,retry}){
 const cleanSlug=String(slug||"").split("?")[0];
 const isFlagship=cleanSlug==="gitmapp";
 const FlagshipStoreUI=useMemo(()=>(isFlagship&&typeof window!=="undefined"&&window.GitmappAppStore?window.GitmappAppStore.create({
  React,html,Icon,api,API,toast,copyText:typeof copyText==="function"?copyText:undefined,
  version:typeof VERSION!=="undefined"?VERSION:"9.52.0",
  changelog:typeof CHANGELOG!=="undefined"?CHANGELOG:[]
 }):null),[isFlagship]);
 const initialAction=useMemo(()=>{
  if(!isFlagship||typeof location==="undefined")return "";
  const q=String(location.hash||"").split("?")[1]||"";
  return new URLSearchParams(q).get("islem")||"";
 },[isFlagship,slug]);
 const [a,setA]=useState(null);const [sale,setSale]=useState(null),[saleBusy,setSaleBusy]=useState(false);const [err,setErr]=useState("");const [sim,setSim]=useState([]);const [dev,setDev]=useState([]);const [live,setLive]=useState(null);
 const [wish,setWish]=useState(()=>!!(LS.get("wish",{})||{})[cleanSlug]);const [more,setMore]=useState(false);const [sup,setSup]=useState(false);const shots=useRef(null);
 useEffect(()=>{if(isFlagship)return;setA(null);setErr("");if(!apiOn)return;api("GET","/api/store/"+encodeURIComponent(cleanSlug)).then(j=>{setA(j.app);track("store_open",{repo:"app:"+cleanSlug});
   api("GET","/api/store?cat="+j.app.category).then(x=>setSim(x.apps.filter(y=>y.slug!==cleanSlug).slice(0,5))).catch(()=>{});
   api("GET","/api/store").then(x=>setDev(x.apps.filter(y=>y.author===j.app.author&&y.slug!==cleanSlug).slice(0,4))).catch(()=>{})}).catch(e=>setErr(e.message));window.scrollTo(0,0)},[cleanSlug,isFlagship,apiOn]);
 useEffect(()=>{
  if(isFlagship)return;
  setSale(null);if(!apiOn||!auth.user||!a?.price||a.slug!==cleanSlug)return;
  const ctl=new AbortController();
  api("GET","/api/store/"+encodeURIComponent(cleanSlug)+"/sale",undefined,ctl.signal).then(j=>{if(!ctl.signal.aborted)setSale(j.sale)}).catch(()=>{});
  return ()=>ctl.abort();
 },[cleanSlug,isFlagship,a?.slug,a?.price,apiOn,auth.user?.id]);
 if(isFlagship&&FlagshipStoreUI?.GitmappAppStorePage){
  return html`<${FlagshipStoreUI.GitmappAppStorePage} auth=${auth} openAuth=${openAuth} installed=${installed} installApp=${installApp} go=${go} backToStore=${backToStore} onOpenExample=${onOpenExample} initialAction=${initialAction}/>`;
 }
 async function buy(){
  if(!auth.user){openAuth("Satın alma talebi için giriş yapın.");return}
  setSaleBusy(true);try{const j=await api("POST","/api/store/"+encodeURIComponent(slug)+"/sale",{});setSale(j.sale);toast("Satın alma talebi alındı. Durumu bu sayfadan izleyebilirsiniz.")}catch(e){toast(e.message)}finally{setSaleBusy(false)}
 }
 const get=()=>{window.open(a.url,"_blank","noopener");api("POST","/api/store/"+a.slug+"/download").catch(()=>{})};
 const remix=async()=>{if(!auth.user){openAuth("Uygulamayı kopyalayıp kendinize göre geliştirmek için ücretsiz hesap oluşturun.");return}try{const j=await api("POST","/api/store/"+a.slug+"/remix");openInStudio(j.app);toast("Kopyalandı, Geliştir'de açıldı")}catch(e){toast(e.message)}};
 const share=async()=>{const u=location.origin+location.pathname+"#app/"+a.slug;try{if(navigator.share){await navigator.share({title:a.title,text:a.description||a.title,url:u});return}await navigator.clipboard.writeText(u);toast("Bağlantı kopyalandı")}catch(e){}};
 const toggleWish=()=>{const w=LS.get("wish",{})||{};if(w[slug])delete w[slug];else w[slug]={title:a.title,emoji:a.emoji,color:a.color};LS.set("wish",w);setWish(!!w[slug]);toast(w[slug]?"İstek listesine eklendi":"İstek listesinden çıkarıldı")};
 const mv=d=>shots.current&&shots.current.scrollBy({left:d*shots.current.clientWidth*.8,behavior:"smooth"});
 if(healthError)return html`<div class="ex-empty" role="status"><h3>Uygulama yüklenemedi</h3><button class="btn" onClick=${retry}>Tekrar dene</button><button class="btn g" onClick=${backToStore}>Keşfet’e dön</button></div>`;
 if(err)return html`<div class="ex-empty"><${Tile} n="search" s=${56}/><h3>Uygulama bulunamadı</h3><p>${err}</p><button class="btn" onClick=${backToStore}>Keşfet'e dön</button></div>`;
 if(!a)return html`<div class="adp"><div class="adp-hero"><div class="appic sk-b" style=${{width:128,height:128,borderRadius:30}}></div><div style=${{flex:1}}><div class="sk-b" style=${{height:30,width:"50%",marginBottom:12}}></div><div class="sk-b" style=${{height:16,width:"30%"}}></div></div></div></div>`;
 const m=a.meta||{};const th=m.theme?themeById(m.theme):null;const kindL={app:"Uygulama",site:"Web sitesi",game:"Oyun"}[m.kind]||"Uygulama";
 const date=s=>s?new Date(s.replace(" ","T")+"Z").toLocaleDateString("tr-TR",{day:"numeric",month:"long",year:"numeric"}):"—";
 const desc=a.description||"Bu "+kindL.toLowerCase()+" Gitmapp Geliştir ile yapay zekâ desteğiyle hazırlandı.";
 const Row=({x})=>html`<button type="button" class="adp-mini" onClick=${()=>go("app/"+x.slug)}><${AppIcon2} emoji=${x.emoji} color=${x.color} size=${56}/><div><b>${x.title}</b><span>${catName(x.category)}</span><span class="adp-dl"><${Icon} n="download" s=${11}/> ${fmt(x.downloads||0)}</span></div></button>`;
 return html`<div class="adp">
  <button class="adp-back" onClick=${backToStore}><${Icon} n="chevLeft" s=${18}/> Keşfet</button>
  <div class="adp-top">
   <div class="adp-l">
    <div class="adp-hero">
     <${AppPhoto} a=${a} size=${128}/>
     <div class="adp-ht"><h1>${a.title}</h1><a class="adp-dev" href="#" onClick=${e=>{e.preventDefault();dev.length&&document.getElementById("adp-dev").scrollIntoView({behavior:"smooth"})}}>${a.author}</a><div class="adp-sub">${catName(a.category)} · ${kindL}${a.price?" · Ücretli":""}</div></div>
    </div>
    ${a.description&&html`<p class="adp-pitch">${a.description}</p>`}
    <div class="adp-stats">
     <div><b>${fmt(a.downloads||0)}</b><span>İndirme</span></div>
     <div><b>${fmt(a.opens||0)}</b><span>Açılma</span></div>
     <div><b><${Icon} n="device" s=${17}/></b><span>${kindL}</span></div>
     ${a.review&&html`<div><b>${a.review.score}/100</b><span>Editör puanı</span></div>`}
     <div><b><${Icon} n="sparkles" s=${17}/></b><span>Yapay zekâ ile</span></div>
     ${th&&html`<div><b><${Swatches} t=${th} s=${12}/></b><span>${th.name}</span></div>`}
    </div>
    <div class="adp-actions">
     ${a.price?html`<button class="adp-install" disabled=${saleBusy||sale?.status==="pending"} onClick=${sale?.status==="paid"?remix:buy}>${sale?.status==="paid"?"Kopyayı aç":sale?.status==="pending"?"Ödeme teyidi bekleniyor":tl(a.price)+" · Satın alma talebi"}</button>`:html`<button class="adp-install" onClick=${get}>Yükle</button>`}
     <button class="adp-link" onClick=${()=>setLive("phone")}><${Icon} n="play" s=${16}/> Canlı dene</button>
     <button class="adp-link" onClick=${share}><${Icon} n="share" s=${17}/> Paylaş</button>
     <button class="adp-link" onClick=${toggleWish}><${Icon} n=${wish?"bookmarkOn":"bookmark"} s=${17}/> ${wish?"Listende":"Listeye ekle"}</button>
     <button type="button" class="adp-link" onClick=${()=>dispatchEvent(new CustomEvent("gm:report-content",{detail:{targetType:"app",targetId:String(a.id||a.slug||""),targetTitle:String(a.title||a.name||"Uygulama")}}))}><${Icon} n="alert" s=${17}/> Bildir</button>
    </div>
    ${sale?.status==="pending"&&html`<p role="status">Talep tutarı ${tl(sale.amount)}. Ödeme teyit edildiğinde düzenlenebilir kopya burada açılır.</p>`}
    <div class="adp-note"><${Icon} n="device" s=${15}/><span>Telefon, tablet ve bilgisayarda çalışır · Telefonda açıp <b>Ana Ekrana Ekle</b> ile uygulama gibi kurulur</span></div>
   </div>
   <div class="adp-feature" style=${{background:"radial-gradient(circle at 70% 20%,"+a.color+"cc,transparent 60%),linear-gradient(160deg,#0f0f0e,"+a.color+"55)"}}>
    <div class="adp-fphone"><iframe title=${a.title} src=${a.url} loading="lazy" sandbox="allow-scripts allow-forms allow-same-origin" tabindex="-1"></iframe></div>
   </div>
  </div>

  <div class="adp-shots-w"><div class="adp-shots" ref=${shots}>
   <div class="adp-poster" style=${{background:"radial-gradient(circle at 30% 0,"+a.color+",transparent 70%),linear-gradient(170deg,"+a.color+"bb,#0f0f0e 80%)"}}><h3>${a.title}</h3><p>${desc.slice(0,70)}</p><span class="adp-pe">${symbolIcon(a.emoji||"✨",72)}</span></div>
   ${[["phone","Telefonda"],["tablet","Tablette"],["desktop","Bilgisayarda"]].map(([d,l])=>html`<button key=${d} class=${"adp-shot "+d} onClick=${()=>setLive(d)}><span class="adp-sl">${l}</span><div class="adp-sf"><iframe title=${l} src=${a.url} loading="lazy" sandbox="allow-scripts allow-same-origin" tabindex="-1"></iframe></div></button>`)}
  </div><button class="navarr adp-nr" onClick=${()=>mv(1)} title="İleri"><${Icon} n="chevRight" s=${18}/></button></div>

  <div class="adp-body">
   <div class="adp-main">
    <section class="adp-sec"><h2 onClick=${()=>setMore(!more)} style=${{cursor:"pointer"}}>Bu uygulama hakkında <${Icon} n="arrowRight" s=${20}/></h2>
     <p class=${"adp-desc"+(more?" open":"")}>${desc}</p>
     <div class="adp-chips"><span>${catName(a.category)}</span><span>${kindL}</span>${th&&html`<span>${th.name} tasarımı</span>`}<span>Ücretsiz güncellemeler</span></div>
     <div class="adp-kv"><div><span>Güncellendi</span><b>${date(a.updated)}</b></div><div><span>Yayınlandı</span><b>${date(a.published_at)}</b></div><div><span>Adres</span><b class="mono" style=${{fontSize:12.5}}>${(a.url||"").replace(/^https:\/\//,"")}</b></div></div></section>

    <section class="adp-sec"><h2>Nasıl yapıldı</h2>
     <div class="adp-build">
      <div class="adp-bh"><${Spark} s=${20} on=${false}/><div><b>Gitmapp Geliştir ile yapıldı</b><span>${m.steps?m.steps+" istekle geliştirildi":"Yapay zekâ ile geliştirildi"}${m.model?" · "+shortModel(m.model):""}</span></div></div>
      <div class="adp-steps">${["Fikir anlatıldı","Model kodu yazdı","Canlı önizlemede düzeltildi","Tek tıkla yayınlandı"].map((t,i)=>html`<div key=${i}><span class="wlog-i" style=${{background:"#14301f",color:"#86efac"}}><${Icon} n="check" s=${12} w=${2.4}/></span>${t}</div>`)}</div>
      <div style=${{display:"flex",gap:8,flexWrap:"wrap"}}><button class="getbtn big solid" onClick=${remix} disabled=${!!a.price&&sale?.status!=="paid"}><${Icon} n="wand" s=${15}/> Kopyala ve geliştir</button><button class="getbtn big" onClick=${()=>startTemplate?.({kind:m.kind||"app",theme:m.theme})}><${Icon} n="hammer" s=${15}/> Benzerini sıfırdan yap</button></div>
     </div></section>

    <section class="adp-sec"><h2>Veri güvenliği</h2><p class="adp-muted">Gizlilik, uygulamanın veriyi nasıl işlediğiyle başlar. Gitmapp'te yayınlanan uygulamalar şu kurallarla çalışır:</p>
     <div class="adp-safe">${[["lock","Veriler cihazınızda kalır","Uygulama verileri tarayıcınızın yerel depolamasında tutulur, sunucuya gönderilmez."],["user","Hesap gerekmez","Kullanmak için kayıt olmanız ya da kişisel bilgi vermeniz gerekmez."],["shield","Güvenli ve yalıtılmış","HTTPS ile sunulur, ayrı bir alan adında yalıtılmış olarak çalışır."]].map(([ic,t,d])=>html`<div key=${t}><${Icon} n=${ic} s=${20} c="#e4ff3d"/><div><b>${t}</b><span>${d}</span></div></div>`)}</div></section>
   </div>

   <aside class="adp-side">
    <section class="adp-card"><h3 onClick=${()=>setSup(!sup)} style=${{cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"space-between"}}>Uygulama desteği <${Icon} n=${sup?"chevDown":"chevRight"} s=${18}/></h3>
     ${sup&&html`<div class="adp-support"><a href=${a.url} target="_blank" rel="noopener"><${Icon} n="globe" s=${17}/><div><b>Web sitesi</b><span>${(a.url||"").replace(/^https:\/\//,"")}</span></div></a><a href="#olustur"><${Icon} n="chat" s=${17}/><div><b>Özelleştirme iste</b><span>Bu uygulamayı işinize göre yaptırın</span></div></a><a href="yasal/#gizlilik" target="_blank" rel="noopener"><${Icon} n="lock" s=${17}/><div><b>Gizlilik</b><span>Veriler cihazınızda kalır</span></div></a></div>`}</section>
    ${dev.length>0&&html`<section class="adp-card" id="adp-dev"><h3>${a.author} tarafından sunulan diğer uygulamalar</h3>${dev.map(x=>html`<${Row} key=${x.slug} x=${x}/>`)}</section>`}
    ${sim.length>0&&html`<section class="adp-card"><h3>Benzer uygulamalar</h3>${sim.map(x=>html`<${Row} key=${x.slug} x=${x}/>`)}</section>`}
   </aside>
  </div>

  ${live&&html`<div class="fullprev" onClick=${()=>setLive(null)}><div class="fp-bar glass" onClick=${e=>e.stopPropagation()}><${AppIcon2} emoji=${a.emoji} color=${a.color} size=${28}/><b style=${{marginRight:8}}>${a.title}</b><div class="seg">${[["phone","phone","Telefon"],["tablet","tablet","Tablet"],["desktop","monitor","Masaüstü"]].map(([k,ic,l])=>html`<button key=${k} class=${live===k?"on":""} onClick=${()=>setLive(k)}><${Icon} n=${ic} s=${14}/>${l}</button>`)}</div><span style=${{flex:1}}></span><button class="getbtn" onClick=${get}>Yükle</button><button class="ib" onClick=${()=>setLive(null)} title="Kapat"><${Icon} n="x" s=${16}/></button></div><div class="fp-stage" onClick=${e=>e.stopPropagation()}><iframe title=${a.title} src=${a.url} sandbox="allow-scripts allow-forms allow-modals allow-same-origin allow-popups" class=${"frame-"+(live==="phone"?"m":live==="tablet"?"t":"d")}></iframe></div></div>`}
 </div>`;
}

// Çalıştırma ayarları (AI Studio benzeri)
function RunSettings({v:v0,set:setReal,close,onImprove}){
 const [v,set]=useState(()=>({...v0}));const t=v.temperature;const dirty=JSON.stringify(v)!==JSON.stringify(v0);
 const DET={kisa:"Kısa: az ve öz kod, hızlı sonuç; küçük düzenlemeler için ideal",dengeli:"Dengeli: çoğu iş için önerilen; hız ve kapsam dengeli",ayrintili:"Ayrıntılı: daha uzun ve kapsamlı kod, daha çok ekran ve özellik (daha uzun sürer)"};
 const save=(then)=>{setReal(v);try{window.__gmToast&&window.__gmToast(dirty?"Çalıştırma ayarları kaydedildi · sonraki üretimde kullanılacak":"Ayarlar değişmedi")}catch(e){}close();then&&then()};
 return html`<${UiDialog} label="Çalıştırma ayarları" width="400px" close=${close}><div class="runpanel glass">
  <div class="rp-h"><${Icon} n="sliders" s=${16}/><h2>Çalıştırma ayarları</h2><button class="ib sm" aria-label="Ayarları kapat" onClick=${close}><${Icon} n="x" s=${14}/></button></div>
  <label class="rp-l" for="run-temperature"><span><${Icon} n="thermo" s=${14}/> Yaratıcılık</span><em>${t==null?"Model varsayılanı":t.toFixed(1)}</em></label>
  <div class="rp-range"><input id="run-temperature" type="range" min="0" max="1.5" step="0.1" value=${t==null?1:t} onInput=${e=>set({...v,temperature:+e.target.value})}/><button class="chip" onClick=${()=>set({...v,temperature:null})}>Varsayılan</button></div>
  <div class="rp-hint">Düşük: tutarlı ve sade · Yüksek: daha özgün ve sürprizli</div>
  <div class="rp-l"><span><${Icon} n="brain" s=${14}/> Ayrıntı düzeyi</span></div>
  <div class="seg" role="group" aria-label="Ayrıntı düzeyi" style=${{width:"100%"}}>${[["kisa","Kısa"],["dengeli","Dengeli"],["ayrintili","Ayrıntılı"]].map(([k,l])=>html`<button key=${k} style=${{flex:1,justifyContent:"center"}} aria-pressed=${(v.detail||"dengeli")===k} class=${(v.detail||"dengeli")===k?"on":""} onClick=${()=>set({...v,detail:k})}>${l}</button>`)}</div>
  <div class="rp-hint">${DET[v.detail||"dengeli"]}</div>
  <label class="rp-l" for="run-instructions"><span><${Icon} n="file" s=${14}/> Sistem talimatları</span><em>${(v.instructions||"").length}/1500</em></label>
  <textarea id="run-instructions" class="in" rows="3" maxlength="1500" placeholder="Örn: Tüm metinler resmi dille olsun, logo yerine “Eczabirlik” yazısı kullan, sayfalar sekmeli olsun…" value=${v.instructions||""} onInput=${e=>set({...v,instructions:e.target.value})}></textarea>
  <div class="rp-hint">Her üretimde modele ek kural olarak iletilir. Örn. dil, marka adı, sayfa düzeni, kaçınılacak şeyler.</div>
  <div class="rp-foot"><button type="button" class="btn g s" onClick=${()=>set({temperature:null,detail:"dengeli",instructions:""})}>Varsayılana dön</button><span style=${{flex:1}}></span>${onImprove&&html`<button type="button" class="btn g s" title="Ayarları kaydet ve mevcut sayfayı bu ayarlarla geliştir" onClick=${()=>save(onImprove)}><${Icon} n="sparkles" s=${13}/> Kaydet ve geliştir</button>`}<button type="button" class="btn s" onClick=${()=>save()}>Kaydet</button></div>
 </div></${UiDialog}>`;
}

// Yönetici: yapay zekâ bağlantı testi
function AiCheck({toast}){
 const [r,setR]=useState(null);const [busy,setBusy]=useState(false);
 const run=async()=>{setBusy(true);try{setR(await api("GET","/api/admin/ai-check"))}catch(e){toast(e.message)}setBusy(false)};
 const pill=(ok,t)=>html`<span class=${"aic-p "+(ok?"ok":"bad")}><${Icon} n=${ok?"check":"x"} s=${12} w=${2.4}/> ${t}</span>`;
 return html`<div class="box" style=${{marginBottom:16}}><div style=${{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}><${Tile} n="cpu" g="#a855f7,#a3e635" s=${32}/><div style=${{flex:1}}><b>Yapay zekâ bağlantı testi</b><div style=${{color:"var(--mut)",fontSize:12.5}}>OpenAI API anahtarını, erişilebilir model listesini ve örnek yanıtı dener.</div></div><button class="btn s" disabled=${busy} onClick=${run}>${busy?"Test ediliyor…":"Testi çalıştır"}</button></div>
  ${r&&html`<div class="aic">
   <div><span>Adres</span><b class="mono">${r.base}</b></div><div><span>Anahtar</span><b class="mono">${r.key||"tanımlı değil"}</b></div>
   <div><span>Model listesi</span>${r.models?pill(r.models.ok,r.models.ok?"çalışıyor":"uç nokta yok ("+(r.models.status||r.models.error)+") · sabit liste kullanılıyor"):"—"}</div>
   <div><span>Modeller</span><b style=${{fontSize:12}}>${(r.list||[]).join(", ")||"—"}</b></div>
   <div><span>Örnek üretim</span>${r.chat?pill(r.chat.ok,r.chat.ok?"çalışıyor · "+r.chat.model+" → “"+r.chat.reply+"”":(r.chat.status||"")+" "+(r.chat.reply||r.chat.error||"")):"—"}</div>
   ${r.chat&&!r.chat.ok&&html`<div class="aic-help"><b>OpenAI bağlantısını kontrol et.</b> Yönetim › OpenAI bağlantısı ekranında anahtarı doğrula. Kota veya ödeme hatasında OpenAI API hesabının kullanım ve faturalandırma sayfasını kontrol et. Model adını erişilebilir model listesinden seç; ChatGPT aboneliği API kullanımını kapsamaz.</div>`}

  </div>`}</div>`;
}

/* ================= v3.7 — HAZIR ŞABLONLAR (çalışan demolar) ================= */
const TEMPLATE_LIB=[
 {id:"oracle-teshis",name:"Oracle Teşhis Atölyesi",sector:"ERP & Finans",desc:"Fatura miktarı, iş kuyruğu ve konsolidasyon farkını örnek kanıtlarla inceleyin.",feat:["EBS iş kuyruğu","Fatura blokajı","Grup içi mutabakat"],pr:"#392b3f",ac:"#965b6c",type:"panel",kind:"app",emoji:"🔎",workflow:true,use:["Oracle mühendisleri ve uygulama destek ekipleri","Örnek girdileri değiştirerek hipotezin hangi durumda değiştiğini izleyin."]},
 {id:"gitsap",name:"GitSap Üretim Mutabakatı",sector:"Üretim & ERP",desc:"Bir krem siparişinden kısmi teslimat, dolum ve fatura kaydedip stok ve muhasebe hareketlerini izleyin.",feat:["Belge zinciri","Mal kabule bağlı sarf","Muhasebe fişleri"],pr:"#163d35",ac:"#478e76",type:"panel",kind:"app",emoji:"🏭",workflow:true,use:["Üretim ve satın alma ekipleri için belge bazlı mutabakat","Örnek siparişi ve reçeteyi kendi üretim sürecinize uyarlayın."]},
 {id:"forma",name:"Forma Mağaza",sector:"Perakende & E-ticaret",desc:"Filtrelenebilir katalog, ürün detayı, favoriler, sepet ve teslimat akışı içeren mağaza örneği.",feat:["Ürün arama ve filtreleme","Favoriler","Adet kontrollü sepet","Teslimat ve sipariş onayı"],pr:"#263d8e",ac:"#f6de49",type:"site",kind:"site",emoji:"🛒",workflow:true,premium:true,use:["Butik markalar, yaşam tarzı mağazaları ve mobil ticaret prototipleri","Ürün görsellerini ve koleksiyonları değiştirip teslimat seçeneklerini işinize göre düzenleyin."]},
 {id:"molaseans",name:"Mola Seans",sector:"Spor & Wellness",desc:"Hizmet seçimi, seans takvimi, randevu onayı ve iptal akışı içeren mobil rezervasyon kiti.",feat:["Seans listesi","Müsait saatler","Randevu onayı","Randevu iptali"],pr:"#742e41",ac:"#ce8662",type:"site",kind:"app",emoji:"📅",workflow:true,premium:true,use:["Spor stüdyoları, güzellik salonları ve danışmanlık ekiplerinin seans ve randevu akışları","Hizmetleri, ücretleri ve saatleri işletmenize göre değiştirin."]},
 {id:"akisoperasyon",name:"Akış Operasyon",sector:"Ajans & CRM",desc:"Özet ekranı, aranabilir iş listesi, iş detayı ve kayıt düzenleme akışı olan ekip paneli.",feat:["Durum özeti","Liste arama ve filtreleme","İş oluşturma","Durum güncelleme"],pr:"#172d3c",ac:"#ace4f4",type:"panel",kind:"app",emoji:"📋",workflow:true,premium:true,use:["Operasyon ekipleri, ajanslar ve küçük işletmelerin iş takibi","Örnek işleri, durumları ve ekip adlarını çalışma düzeninize göre güncelleyin."]},
/* premium-workflows:start */
 {"id": "mimari", "name": "Mihenk Mimarlık", "sector": "Mimarlık & İç Mekân", "desc": "Mimari hizmetleri inceleyin, proje alanını girin ve başlangıç bütçesiyle birlikte bir görüşme isteyin.", "feat": ["Portföy ve hizmetler", "Anlık tutar hesabı", "Teklif talebi"], "pr": "#273b35", "ac": "#ad8e61", "type": "site", "kind": "site", "emoji": "🏡", "workflow": true, "premium": true, "use": ["Mimarlık ve iç mimarlık ofislerinde portföy sunumu ve ön teklif toplama", "Portföy projelerinizi ve metrekare ücretlerinizi girin. Formu görüşme takviminize bağlayabilirsiniz."]},
 {"id": "cicek", "name": "Mimoza Çiçek Evi", "sector": "Çiçekçilik & Hediyelik", "desc": "Mevsim aranjmanlarını seçin, teslim tarihini belirleyin ve örnek siparişinizi oluşturun.", "feat": ["Çiçek koleksiyonu", "Anlık tutar hesabı", "Teslim alma siparişi"], "pr": "#572d3e", "ac": "#cf8d9f", "type": "site", "kind": "site", "emoji": "🌿", "workflow": true, "premium": true, "use": ["Çiçekçi, hediye atölyesi ve etkinlik floristi için ürün kataloğu ve sipariş toplama", "Koleksiyonu, teslimat bölgelerini ve ürün fiyatlarını kendi mağazanıza göre uyarlayın."]},
 {"id": "pilates", "name": "Forme Pilates", "sector": "Spor & Wellness", "desc": "Ders türünü seçin, uygun seansı görün ve stüdyo için deneme rezervasyonu oluşturun.", "feat": ["Dersler", "Anlık tutar hesabı", "Müsait saat seçimi"], "pr": "#474f39", "ac": "#a9ab81", "type": "site", "kind": "site", "emoji": "♥", "workflow": true, "premium": true, "use": ["Pilates, yoga ve butik spor stüdyolarında ders tanıtımı ve seans rezervasyonu", "Ders saatlerini, seans ücretlerini ve eğitmenlerinizi ekleyin."]},
 {"id": "etkinlik", "name": "Avra Davet", "sector": "Etkinlik & Organizasyon", "desc": "Mekân paketlerini karşılaştırın, konuk sayısına göre bütçeyi hesaplayın ve teklif isteyin.", "feat": ["Mekân paketleri", "Anlık tutar hesabı", "Teklif talebi"], "pr": "#44302a", "ac": "#ce9e70", "type": "site", "kind": "site", "emoji": "✨", "workflow": true, "premium": true, "use": ["Davet mekânı, organizasyon ajansı ve kurumsal etkinlik ekipleri için bütçe tahmini ve teklif toplama", "Mekân kapasitesini, kişi başı fiyatları ve etkinlik paketlerini güncelleyin."]},
 {"id": "detaygaraj", "name": "Atlas Detay Garajı", "sector": "Otomotiv & Detailing", "desc": "Araç bakım paketini seçin, servis süresini görün ve örnek randevu açın.", "feat": ["Bakım paketleri", "Anlık tutar hesabı", "Müsait saat seçimi"], "pr": "#273440", "ac": "#8aacc6", "type": "site", "kind": "site", "emoji": "🔧", "workflow": true, "premium": true, "use": ["Oto bakım garajı, kaplama atölyesi ve premium araç yıkama işletmelerinde servis randevusu", "Servis seçeneklerini, servis süresini ve araç kabul saatlerini düzenleyin."]},
 {"id": "kavurma", "name": "Kavun Kahve", "sector": "Kahve Kavurma & Gurme", "desc": "Kavrumları karşılaştırın, paket adedini seçin ve mağazadan teslim siparişi oluşturun.", "feat": ["Kavrum seçkisi", "Anlık tutar hesabı", "Teslim alma siparişi"], "pr": "#4b382d", "ac": "#c29070", "type": "site", "kind": "site", "emoji": "☕", "workflow": true, "premium": true, "use": ["Kahve kavurucuları, butik şarküteriler ve yerel gurme markalarında ürün keşfi ve teslim alma siparişi", "Kökenleri, gramajları, tadım notlarını ve teslim alma koşullarını ekleyin."]},
 {"id": "patik", "name": "Patik Veteriner", "sector": "Veteriner & Evcil Hayvan", "desc": "Ziyaret türünü ve saati seçin, örnek bir evcil hayvan randevusu oluşturun.", "feat": ["Ziyaret türleri", "Anlık tutar hesabı", "Müsait saat seçimi"], "pr": "#2f4d46", "ac": "#8cad93", "type": "site", "kind": "site", "emoji": "🩺", "workflow": true, "premium": true, "use": ["Veteriner kliniği ve evcil hayvan bakım merkezlerinde hizmet tanıtımı ve randevu talebi", "Hizmetleri ve ajanda saatlerini kendi kliniğinize göre düzenleyin."]},
 {"id": "fotostudyo", "name": "Lento Fotoğraf", "sector": "Fotoğraf & Prodüksiyon", "desc": "Çekim türünü seçin, seans adedine göre bütçe görün ve stüdyo talebi bırakın.", "feat": ["Çekim paketleri", "Anlık tutar hesabı", "Teklif talebi"], "pr": "#443655", "ac": "#ad95c5", "type": "site", "kind": "site", "emoji": "🎬", "workflow": true, "premium": true, "use": ["Fotoğraf, video ve içerik prodüksiyon stüdyolarında paket tanıtımı ve çekim teklifi toplama", "Portföyünüzü, teslim sürelerinizi ve çekim paketlerinizi kendi stüdyonuza göre ekleyin."]},
/* premium-workflows:end */
{"id": "adisyon", "name": "Paylı Adisyon", "sector": "Yemek & Kafe", "desc": "Masadaki ürünleri ve kişi sayısını girin. Hesabı kuruş kaybetmeden paylaştırın.", "feat": ["Ürün adedi", "Kuruş bazında paylaşım", "Adisyon geçmişi"], "pr": "#734125", "ac": "#734125", "type": "panel", "kind": "app", "emoji": "☕", "workflow": true},
{"id": "iade", "name": "İade Tezgâhı", "sector": "Perakende & E-ticaret", "desc": "Sipariş kalemini seçin, iade edilebilir adedi kontrol edip tutarı hesaplayın.", "feat": ["Sipariş kalemleri", "Kalan iade hakkı", "İade tutarı"], "pr": "#305744", "ac": "#305744", "type": "panel", "kind": "app", "emoji": "🛍️", "workflow": true},
{"id": "sira", "name": "Sıram Geldi", "sector": "Kuaför & Güzellik", "desc": "Randevusuz gelen müşterileri geliş sırasına alın. Sıradaki kişiyi çağırıp bekleme süresini güncelleyin.", "feat": ["Canlı bekleme listesi", "Bekleme süresi", "Sıradakini çağır"], "pr": "#6e3551", "ac": "#6e3551", "type": "panel", "kind": "app", "emoji": "✂️", "workflow": true},
{"id": "takip", "name": "Kontrol Takvimi", "sector": "Sağlık", "desc": "Ziyaretin ardından kontrol aralığını seçin ve dönüş tarihini takvime kaydedin.", "feat": ["Hasta kodu", "Kontrol aralığı", "Dönüş tarihi"], "pr": "#2a5170", "ac": "#2a5170", "type": "panel", "kind": "app", "emoji": "🗓️", "workflow": true},
{"id": "yoklama", "name": "Ders İmzası", "sector": "Eğitim", "desc": "Derse katılan öğrencileri işaretleyin. Oturumun katılım oranını ve devamsız listesini saklayın.", "feat": ["Sınıf listesi", "Katılım yüzdesi", "Devamsız özeti"], "pr": "#254b38", "ac": "#254b38", "type": "panel", "kind": "app", "emoji": "📚", "workflow": true},
{"id": "kiyas", "name": "Konut Kıyası", "sector": "Emlak", "desc": "İki farklı daireyi metrekare fiyatı ve aidatına göre yan yana karşılaştırın.", "feat": ["Daire seçimi", "Metrekare fiyatı", "Aidat karşılaştırma"], "pr": "#2d514d", "ac": "#2d514d", "type": "site", "kind": "site", "emoji": "🏠", "workflow": true},
{"id": "rota", "name": "Yürüyüş Rotası", "sector": "Otel & Turizm", "desc": "Gezilecek durakları seçin. Başlangıç saatinizden itibaren günlük yürüyüş programınızı oluşturun.", "feat": ["Durak seçimi", "Gezi süresi", "Saatli program"], "pr": "#634721", "ac": "#634721", "type": "site", "kind": "site", "emoji": "🧭", "workflow": true},
{"id": "bakim", "name": "Bakım Sayacı", "sector": "Teknik servis", "desc": "Son bakım kilometresini ve bakım aralığını girin. Yaklaşan veya geciken bakımı hesaplayın.", "feat": ["Sayaç karşılaştırma", "Bakım aralığı", "Gecikme hesabı"], "pr": "#284937", "ac": "#284937", "type": "panel", "kind": "app", "emoji": "🔧", "workflow": true},
{"id": "kasa", "name": "Vardiya Kasası", "sector": "Finans & Muhasebe", "desc": "Açılış, tahsilat ve ödemeleri sayılan nakitle karşılaştırın. Vardiyanın kasa farkını kaydedin.", "feat": ["Kasa açılışı", "Nakit hareketleri", "Sayım farkı"], "pr": "#344659", "ac": "#344659", "type": "panel", "kind": "app", "emoji": "🧾", "workflow": true},
{"id": "mesai", "name": "Ajans Mesaisi", "sector": "Ajans & CRM", "desc": "Müşteri işine harcanan süreyi moladan ayırın. Saatlik bedelle faturalandırılabilir tutarı hesaplayın.", "feat": ["Çalışma aralığı", "Mola düşümü", "Hizmet bedeli"], "pr": "#533e74", "ac": "#533e74", "type": "panel", "kind": "app", "emoji": "⏱️", "workflow": true},
{"id": "fatura", "name": "Hesap Pusulası", "sector": "Finans & Muhasebe", "desc": "Hizmet bedelini ve KDV tutarını hesaplayıp müşteri için bir proforma hazırlayın.", "feat": ["Birim fiyat ve miktar", "KDV hesabı", "Proforma arşivi"], "pr": "#273a54", "ac": "#273a54", "type": "panel", "kind": "app", "emoji": "🧾", "workflow": true},
{"id": "dukkan", "name": "Kutu Dükkân", "sector": "Perakende & E-ticaret", "desc": "Ürünleri kutunuza ekleyin, adetleri değiştirin ve teslim alma siparişi verin.", "feat": ["Ürün seçimi", "Adet ve sepet toplamı", "Teslim alma siparişi"], "pr": "#38522e", "ac": "#38522e", "type": "site", "kind": "site", "emoji": "🛒", "workflow": true},
{"id": "ziyaret", "name": "Sokak Rehberi", "sector": "Emlak", "desc": "Bütçenize göre ilanları süzün ve seçtiğiniz daire için ziyaret saati isteyin.", "feat": ["Bütçe filtresi", "İlan seçimi", "Ziyaret talepleri"], "pr": "#16504e", "ac": "#16504e", "type": "site", "kind": "site", "emoji": "🏡", "workflow": true},
{"id": "konak", "name": "Kıyı Pansiyon", "sector": "Otel & Turizm", "desc": "Giriş ve çıkış günlerini seçin, konaklama ücretini görün ve oda talebi bırakın.", "feat": ["Oda sınıfı", "Gece hesabı", "Konaklama talebi"], "pr": "#204c63", "ac": "#204c63", "type": "site", "kind": "site", "emoji": "🏨", "workflow": true},
{"id": "muayene", "name": "Poliklinik Ajandası", "sector": "Sağlık", "desc": "Branş ve hekim seçin, uygun saatlerden birini ayırın.", "feat": ["Branşa göre hekim", "Saat çakışması kontrolü", "Günlük randevular"], "pr": "#27578a", "ac": "#27578a", "type": "panel", "kind": "app", "emoji": "🩺", "workflow": true},
{"id": "firsat", "name": "Teklif Masası", "sector": "Ajans & CRM", "desc": "Müşteri fırsatını kaydedin, teklif ve kazanıldı aşamalarına ilerletin.", "feat": ["Fırsat kaydı", "Aşama geçişi", "Satış panosu"], "pr": "#63412f", "ac": "#63412f", "type": "panel", "kind": "app", "emoji": "📊", "workflow": true},
{"id": "sofra", "name": "Avlu Sofrası", "sector": "Yemek & Kafe", "desc": "Mevsim menüsünü inceleyin, kişi sayısını ve saati seçerek masanızı ayırın.", "feat": ["Mevsim menüsü", "Masa rezervasyonu", "Rezervasyon listesi"], "pr": "#301724", "ac": "#fbd39e", "type": "site", "kind": "site", "emoji": "🍽️", "workflow": true},
{"id": "derslik", "name": "Derslik", "sector": "Eğitim", "desc": "Öğrenci ders programını görür, dersini seçer ve ödev yanıtını teslim eder.", "feat": ["Haftalık ders programı", "Metinle ödev teslimi", "Teslim geçmişi"], "pr": "#394c87", "ac": "#394c87", "type": "panel", "kind": "app", "emoji": "📚", "workflow": true},
{"id": "usta", "name": "Atölye Defteri", "sector": "Teknik servis", "desc": "Arızayı fotoğrafla kaydedin ve iş emrini uygun teknisyene atayın.", "feat": ["Fotoğraflı iş emri", "Teknisyen atama", "İş emri listesi"], "pr": "#234944", "ac": "#234944", "type": "panel", "kind": "app", "emoji": "🔧", "workflow": true},
{"id": "percem", "name": "Perçem Randevu", "sector": "Kuaför & Güzellik", "desc": "Hizmetinizi ve uzmanınızı seçip salon ajandasına randevu ekleyin.", "feat": ["Hizmet fiyatları", "Uzman seçimi", "Randevu ajandası"], "pr": "#633551", "ac": "#633551", "type": "site", "kind": "site", "emoji": "✂️", "workflow": true},
 {id:"crm",name:"Nova CRM",type:"panel",sector:"İş & Satış",kind:"app",emoji:"🎯",pr:"#5b5bf7",ac:"#22d3ee",desc:"Satış ekibiniz her fırsatın hangi aşamada olduğunu, son görüşmeyi ve sıradaki görevi tek yerden takip etsin.",feat:["Kanban satış hunisi","Müşteri kartları","Görev ve hatırlatmalar","Gelir grafikleri","CSV dışa aktarma"]},
 {id:"muhasebe",name:"Defter",type:"panel",sector:"Finans & Muhasebe",kind:"app",emoji:"🧾",pr:"#0f9d76",ac:"#3b82f6",desc:"Müşteriye fatura kesin, vadesi yaklaşan alacakları görün ve giderlerinizi aynı defterde takip edin.",feat:["Yazdırılabilir fatura (PDF)","KDV ve vade takibi","Cari hesaplar","Gider dağılımı","Geciken tahsilat uyarısı"]},
 {id:"stok",name:"Depom",type:"panel",sector:"Stok & Depo",kind:"app",emoji:"📦",pr:"#f97316",ac:"#facc15",desc:"Ürün giriş ve çıkışlarını kaydedin. Hangi rafta ne kadar ürün kaldığını ve hangi stokların azaldığını görün.",feat:["Otomatik stok düşümü","Kritik seviye uyarısı","Stok değeri","Tedarikçi listesi","Raf/konum bilgisi"]},
 {id:"sigorta",name:"Poliçem",type:"panel",sector:"Sigorta",kind:"app",emoji:"🛡️",pr:"#2563eb",ac:"#10b981",desc:"Acentenizin tekliflerini poliçeye dönüşene kadar izleyin. Yenilemeleri ve açık hasar dosyalarını aynı panelden yönetin.",feat:["Yenileme yaklaşan poliçeler","Komisyon hesabı","Teklif hunisi","Hasar dosyaları","Branş raporları"]},
 {id:"klinik",name:"Gülüş Kliniği",type:"panel",sector:"Sağlık",kind:"app",emoji:"🦷",pr:"#0ea5e9",ac:"#14b8a6",desc:"Resepsiyon ekibiniz günlük randevuları, hasta notlarını ve hizmet ücretlerini tek ajandadan takip etsin.",feat:["Günlük randevu ajandası","Hasta notları","Hekime göre rapor","Onay bekleyenler","Hizmet ve fiyat listesi"]},
 {id:"emlak",name:"Konutya",type:"site",sector:"Emlak",kind:"site",emoji:"🏡",pr:"#0f766e",ac:"#f59e0b",desc:"Alıcılar ilanları konum ve bütçeye göre süzsün, beğendikleri evleri kaydetsin ve danışmanınıza ulaşsın.",feat:["Arama ve filtreler","İlan detay + galeri","Favoriler","Kredi hesaplama","WhatsApp ile iletişim"]},
 {id:"sigortasite",name:"Kalkan Sigorta",type:"site",sector:"Sigorta",kind:"site",emoji:"✅",pr:"#2563eb",ac:"#10b981",desc:"Ziyaretçiler teminatları inceleyip sigorta teklifi istesin ve örnek şirket fiyatlarını karşılaştırsın.",feat:["Teklif sihirbazı","Şirket fiyat karşılaştırma","Ürün sayfaları","KVKK onaylı formlar","SSS"]},
 {id:"restoran",name:"Lokanta 1923",type:"site",sector:"Yemek & Kafe",kind:"site",emoji:"🍽️",pr:"#c2410c",ac:"#eab308",desc:"Misafirleriniz menüye göz atsın, sepetini WhatsApp üzerinden iletsin veya masa ayırtsın.",feat:["Kategorili menü","Sepet + WhatsApp sipariş","Masa rezervasyonu","Misafir yorumları","Harita ve saatler"]},
];
const TEMPLATE_USE_CASES={
 adisyon:["Kafe, restoran ve barlarda ortak hesap kapatma","Ürün listenizi ve porsiyon fiyatlarını değiştirin, adisyonu servis akışınıza uyarlayın."],
 iade:["Mağaza kasaları ve e-ticaret destek ekiplerinde kısmi iade","Ürün ve sipariş listelerini kendi kanalınıza göre düzenleyin, iade nedenleri ekleyin."],
 sira:["Kuaför, berber ve güzellik salonlarında randevusuz sıra yönetimi","Hizmet sürelerini ve sıra kurallarını salonunuzun yoğunluğuna göre güncelleyin."],
 takip:["Klinik ve danışmanlık ofislerinde sonraki kontrol tarihini planlama","Kontrol aralıklarını verdiğiniz hizmetlere göre belirleyin. Demoda örnek hasta kodu kullanın."],
 yoklama:["Kurs, atölye ve okullarda oturum bazında katılım takibi","Örnek sınıf listesini kendi grubunuzla değiştirin, katılım durumlarını kurumunuza göre adlandırın."],
 kiyas:["Emlak danışmanlığında veya kiralık daire ararken maliyet kıyaslama","İlan listesini yenileyin, kıyaslamaya depozito ya da ulaşım alanı ekleyin."],
 rota:["Butik otel, gezi blogu ve ziyaretçi merkezinde yürüyüş programı sunma","Kendi duraklarınızı, gezi sürelerinizi ve başlangıç noktanızı ekleyin."],
 bakim:["Oto servis, kiralama şirketi ve filo ekiplerinde kilometreye göre bakım takibi","Bakım periyotlarını araç türüne göre düzenleyin, servis açıklamaları ekleyin."],
 kasa:["Perakende, kafe ve etkinlik kasalarında vardiya sonu mutabakatı","Nakit giriş ve çıkış başlıklarını şubenizin kasa prosedürüne uyarlayın."],
 mesai:["Ajans ve serbest çalışan ekiplerde müşteriye faturalandırılacak süreyi hesaplama","Müşteri listesini, saatlik ücretleri ve mola kurallarını değiştirin."],
 fatura:["Danışmanlık ve küçük işletmelerde proforma tutarını hazırlama","Kendi hizmetlerinizi, birimlerinizi ve geçerli vergi oranlarını girin."],
 dukkan:["Butik mağaza, kırtasiye ve hediyelik eşya dükkânında teslim alma siparişi toplama","Ürün fotoğraflarını, fiyatları ve mağazadan teslim alma koşullarını değiştirin."],
 ziyaret:["Emlak ofislerinde ve kiralık ilan sitelerinde ev gösterim talebi toplama","İlanları, kira aralıklarını ve ziyaret formundaki alanları portföyünüze göre güncelleyin."],
 konak:["Pansiyon, butik otel ve apart işletmelerinde konaklama talebi toplama","Oda sınıflarını, gecelik fiyatları ve kapasite bilgilerini tesisinize göre düzenleyin."],
 muayene:["Poliklinik ve tıp merkezlerinde danışma masasından randevu planlama","Branşları, hekimleri ve randevu saatlerini düzenleyin. Demoda örnek hasta kodu kullanın."],
 firsat:["Ajans ve hizmet ekiplerinde tekliflerin ve satış fırsatlarının takibi","Satış aşamalarını ekibinizin sürecine göre adlandırın, fırsat alanlarını uyarlayın."],
 sofra:["Restoran, şef masası ve etkinlik mekânında menü yayını ve rezervasyon","Yemek listesini, kişi sınırını ve rezervasyon saatlerini işletmenize göre ayarlayın."],
 derslik:["Okul, özel kurs ve çevrim içi eğitimde haftalık program ve yazılı ödev toplama","Ders programını ve ödev formunu sınıfınıza göre değiştirin."],
 usta:["Teknik servis, bakım ekibi ve tamir atölyesinde iş emri oluşturma ve atama","Arıza alanlarını ve teknisyen listesini ekibinizin uzmanlıklarına göre düzenleyin."],
 percem:["Güzellik salonu ve bakım stüdyosunda hizmete göre randevu alma","Hizmet menüsünü, uzmanları, fiyatları ve çalışma saatlerini güncelleyin."],
 crm:["Satış ekibi, danışmanlık firması ve B2B hizmet işletmesinde satış hunisi takibi","Kanban aşamalarını ve müşteri alanlarını ekibinizin satış sürecine uyarlayın."],
 muhasebe:["Küçük işletme ve serbest çalışanlarda alacak, gider ve fatura takibi","Hizmetleri, vade kurallarını ve şirket bilgilerini kendi işinize göre değiştirin."],
 stok:["Mağaza, küçük depo ve atölyede stok hareketleri ve kritik seviye takibi","Ürün kodlarını, rafları ve kritik stok eşiklerini envanterinize göre belirleyin."],
 sigorta:["Sigorta acentesinde teklif, poliçe yenileme ve hasar dosyası takibi","Branşları, komisyon oranlarını ve yenileme uyarılarını acentenize göre düzenleyin."],
 klinik:["Diş kliniği ve muayenehanede resepsiyon ajandası ile hizmet takibi","Hekim listesini ve hizmetleri güncelleyin. Demoda kurgusal kayıtlarla çalışın."],
 emlak:["Emlak ofisi ve konut projesi portföyünde filtrelenebilir ilan vitrini","Konumları, ilan fotoğraflarını ve danışman iletişim bilgilerini güncelleyin."],
 sigortasite:["Sigorta acentesi sitesinde ürün tanıtımı ve teklif talebi toplama","Teminatları, örnek fiyatları ve talep formu alanlarını güncelleyin."],
 restoran:["Restoran ve kafelerde dijital menü, rezervasyon ve sipariş alma","Menü fotoğraflarını, fiyatları, çalışma saatlerini ve WhatsApp numaranızı değiştirin."],
};
const TPL_URL=id=>"templates/"+id+".html";
const templateSectorSlug=name=>name.toLocaleLowerCase("tr").replace(/ı/g,"i").normalize("NFD").replace(/\p{Diacritic}/gu,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const TPL_TYPES={panel:"Yönetim paneli",site:"Web sitesi"};
const TPL_WIDTHS={phone:390,tablet:768,desktop:1280};
const TPL_DEVICES=[["phone","phone","Telefon"],["tablet","tablet","Tablet"],["desktop","monitor","Masaüstü"]];
const TPL_APPEARANCES=[
 ["","Özgün"],
 ["ivory","Fildişi"],
 ["noir","Gece"],
 ["studio","Studio Grid"],
 ["atelier","Atelier"]
];
const TPL_STYLES=[
 ["editorial","Editoryal"],
 ["gallery","Galeri"],
 ["card-grid","Kart düzeni"],
 ["compact","Kompakt"],
 ["blueprint","Teknik plan"],
 ["studio","Stüdyo"],
 ["poster","Afiş"],
 ["soft","Organik"],
 ["mono","Monospace"],
 ["contrast","Yüksek kontrast"]
];
const TPL_PALETTES=[
 ["linen","Keten","#6a4232","#9c624b","#f6efe6","#fffaf3","#31241c","#d7c7b5"],
 ["botanical","Botanik","#285343","#37705a","#eaf2eb","#f8fcf8","#182e25","#bdcfc3"],
 ["ocean","Okyanus","#254e80","#3a66a0","#ebf1f9","#f8fbff","#19293e","#bfcdde"],
 ["plum","Erik","#6c365f","#91417b","#f7edf4","#fff9fd","#372338","#dec4d7"],
 ["graphite","Grafit","#394854","#526c7b","#edf0f2","#fafcfd","#1e2a34","#c4cfd5"]
];
const TPL_THEME_GROUPS=TPL_STYLES.map(([style,label])=>({
 label,
 options:TPL_PALETTES.map(([palette,name,primary,accent,background,surface,text,line])=>({
  id:style+"-"+palette,label:label+" · "+name,style,primary,accent,background,surface,text,line
 }))
}));
const TPL_THEMES=new Map(TPL_THEME_GROUPS.flatMap(({options})=>options.map(theme=>[theme.id,theme])));
const TPL_SECTOR_APPEARANCES={
 "mimarlik-ic-mekan":"gallery-linen",
 "cicekcilik-hediyelik":"soft-botanical",
 "spor-wellness":"soft-graphite",
 "etkinlik-organizasyon":"poster-plum",
 "otomotiv-detailing":"contrast-graphite",
 "kahve-kavurma-gurme":"editorial-linen",
 "veteriner-evcil-hayvan":"soft-botanical",
 "fotograf-produksiyon":"studio-plum",
 "yemek-kafe":"editorial-linen",
 "perakende-e-ticaret":"card-grid-botanical",
 "kuafor-guzellik":"studio-plum",
 "saglik":"card-grid-ocean",
 "egitim":"blueprint-ocean",
 "emlak":"gallery-botanical",
 "otel-turizm":"gallery-ocean",
 "teknik-servis":"blueprint-graphite",
 "finans-muhasebe":"compact-ocean",
 "ajans-crm":"card-grid-plum",
 "is-satis":"compact-botanical",
 "stok-depo":"mono-graphite",
 "sigorta":"contrast-ocean"
};
const catalogTemplateAppearance=(template,appearance)=>appearance==="recommended"
 ?TPL_SECTOR_APPEARANCES[templateSectorSlug(template.sector)]||"card-grid-linen"
 :appearance;
function templateThemeOptions(){
 return html`${TPL_APPEARANCES.map(([id,label])=>html`<option key=${id} value=${id}>${label}</option>`)}
  ${TPL_THEME_GROUPS.map(({label,options})=>html`<optgroup key=${label} label=${label}>${options.map(theme=>html`<option key=${theme.id} value=${theme.id}>${theme.label}</option>`)}</optgroup>`)}`;
}
const TPL_THEME_CSS=`
:root[data-gm-template-theme]{--panel:var(--sf);--r:14px;--sh:0 16px 35px -27px #2c2118a0}
:root[data-gm-template-theme="ivory"]{--pr:#6e4e36;--ac:#a4744c;--bg:#f7f1e8;--sf:#fffaf1;--sf2:#efe4d7;--tx:#30241e;--tx2:#564537;--tx3:#5f5043;--ln:#d8cabb;--cover:#5b402d}
:root[data-gm-template-theme="noir"]{--pr:#34313b;--ac:#85674d;--bg:#efece7;--sf:#fcf8f1;--sf2:#e7e0d8;--tx:#251f24;--tx2:#47404a;--tx3:#5e5160;--ln:#d4c7c2;--cover:#221f26}
:root[data-gm-template-theme] :is(h1,h2,.big){font-family:Georgia,serif;font-weight:500;letter-spacing:-.038em}
:root[data-gm-template-theme] :is(h2,.big){text-wrap:balance}
:root[data-gm-template-theme] :is(header,.nav-in,.tb,.sb){border-color:var(--ln);box-shadow:var(--sh)}
:root[data-gm-template-theme] :is(.hero:has(.hero-copy),.hero:has(+.grid),.hero-copy){background-color:var(--cover)}
:root[data-gm-template-theme] :is(.hero:has(.hero-copy),.hero:has(+.grid)){color:#fff8ec}
:root[data-gm-template-theme] .hero::after{filter:saturate(.82)}
:root[data-gm-template-theme] .hero-art{filter:saturate(.79) contrast(1.07)}
:root[data-gm-template-theme] :is(.hero-copy>p,.sector){color:#fff8ec}
:root[data-gm-template-theme] :is(.offer,.history,.panel,.card){box-shadow:var(--sh)}
:root[data-gm-template-theme="noir"] :is(.nav-in,body>header){background:#26232a;color:#fff8ec}
:root[data-gm-template-theme="noir"] :is(.nav-in .links a,body>header a){color:#fff8ec}
:root[data-gm-template-theme="noir"] body>header>a{background:#39343f}
 :root[data-gm-template-theme="studio"]{--pr:#27376d;--ac:#536ab1;--bg:#eef3fa;--sf:#fff;--sf2:#e3ebf7;--tx:#161f38;--tx2:#34415d;--tx3:#4b5974;--ln:#ccd7e9;--cover:#233363;--r:9px}
:root[data-gm-template-theme="studio"] :is(h1,h2,.big){font-family:system-ui,sans-serif;font-weight:750}
:root[data-gm-template-theme="studio"] :is(.tb,.nav-in){border-bottom-width:2px}
:root[data-gm-template-theme="atelier"]{--pr:#344c35;--ac:#91714d;--bg:#f5f5e9;--sf:#fffef7;--sf2:#e7ead7;--tx:#222a21;--tx2:#465045;--tx3:#586454;--ln:#cdd2bf;--cover:#314735;--r:21px}
:root[data-gm-template-theme="atelier"] :is(h1,.big){letter-spacing:-.063em}
:root[data-gm-template-theme="atelier"] :is(.product,.offer,.history){border-radius:var(--r)}
`;
const TPL_COLLECTION_CSS=`
:root[data-gm-template-style]{
 --pr:var(--gm-pr);--ac:var(--gm-ac);--bg:var(--gm-bg);--sf:var(--gm-sf);--sf2:color-mix(in srgb,var(--gm-bg) 65%,var(--gm-ln));
 --tx:var(--gm-tx);--tx2:color-mix(in srgb,var(--gm-tx) 83%,var(--gm-bg));--tx3:var(--tx2);--ln:var(--gm-ln);
 --panel:var(--sf);--paper:var(--bg);--ink:var(--tx);--line:var(--ln);
 --r:var(--gm-radius,12px);--sh:var(--gm-shadow,0 8px 22px -19px var(--tx));
 --gm-display:system-ui,sans-serif;--gm-weight:750;--gm-tracking:-.042em;--gm-space:clamp(22px,4.2vw,58px);
 color:var(--tx);background:var(--bg)
}
:root[data-gm-template-style][data-theme="dark"]{
 --bg:#101820;--sf:#1c2730;--sf2:#263441;--tx:#f1f5f7;--ln:#435460;
 --pr:color-mix(in srgb,var(--gm-pr) 70%,#111);--ac:color-mix(in srgb,var(--gm-ac) 40%,#fff)
}
[data-gm-template-style] :is(h1,h2,.big){font-family:var(--gm-display);font-weight:var(--gm-weight);letter-spacing:var(--gm-tracking);overflow-wrap:anywhere}
[data-gm-template-style] :is(.hero h1,.hero h2){text-wrap:balance}
[data-gm-template-style] :is(.card,.surface,.history,main>div.grid>article,main>div.grid>form,.workflow>form,.work>form,.offer,.kc,.kcard,.lcard){
 background:var(--sf);color:var(--tx);border:var(--gm-border,1px) solid var(--ln);border-radius:var(--r);box-shadow:var(--sh)
}
[data-gm-template-style] :is(.work,.workflow,main>.grid,.pg>.grid,.lgrid,.bento){gap:var(--gm-gap,18px)}
[data-gm-template-style] :is(.tb,.sb,.nav-in,body>header){background:var(--sf);color:var(--tx);border-color:var(--ln)}
[data-gm-template-style] body>header>a{background:var(--sf2);color:var(--tx)}
[data-gm-template-style] body>header{gap:12px}
[data-gm-template-style] :is(.lead,.offer small,small.muted,footer):not(.hero *){color:var(--tx2)}
[data-gm-template-style] :is(input,textarea,select):not([type=checkbox],[type=radio],[type=range]){
 background:var(--sf);color:var(--tx);border-color:var(--ln);accent-color:var(--pr)
}
[data-gm-template-style] :is(button[type=submit],.btn:not(.g,.d,.w)){background:var(--gm-pr);color:white;border-radius:var(--gm-button,8px)}
[data-gm-template-style] :focus-visible{outline:3px solid var(--gm-focus,var(--gm-ac));outline-offset:3px}
[data-gm-template-style] .hero:has(.hero-copy){border-radius:var(--r);overflow:hidden}
[data-gm-template-style] .hero-copy{padding:var(--gm-space);background:var(--gm-pr);color:#fff}
[data-gm-template-style] .hero-copy p{color:white}
[data-gm-template-style] .hero:not(:has(.hero-copy,.hero-g)) {
 color:white;background:var(--gm-pr);border-radius:var(--r);padding:var(--gm-space);isolation:isolate;
 position:relative;overflow:hidden;margin-bottom:var(--gm-gap,18px)
}
[data-gm-template-style] .hero:not(:has(.hero-copy,.hero-g)) :is(h1,p,.lead,a){color:white}
[data-gm-template-style] .hero:not(:has(.hero-copy,.hero-g))::after{opacity:var(--gm-art-opacity,.75)}
[data-gm-template-style] .hero-g{gap:var(--gm-space)}
[data-gm-template-style] .hero-g h1 em{background:none;color:var(--gm-pr)}
[data-gm-template-style][data-theme="dark"] .hero-g h1 em{color:var(--ac)}
[data-gm-template-style] .offer[aria-pressed="true"]{background:var(--sf2);border-color:var(--gm-pr);box-shadow:inset 4px 0 var(--gm-pr)}
[data-gm-template-style][data-theme="dark"] .nv.on{color:var(--ac)}
[data-gm-template-style][data-theme="dark"] .doc{--ln:#c4cfd5;color-scheme:light}
[data-gm-template-style] .hero-art{background-position:var(--gm-photo,center);filter:var(--gm-filter,none)}

[data-gm-template-style="editorial"]{--gm-display:Georgia,serif;--gm-weight:500;--gm-radius:2px;--gm-gap:24px;--gm-shadow:none;--gm-button:2px}
[data-gm-template-style="editorial"] :is(.tb,.nav-in,body>header){border-block-end:2px solid var(--gm-pr)}
[data-gm-template-style="editorial"] :is(h1.big,.hero h1){max-width:17ch}
[data-gm-template-style="editorial"] .hero-art{--gm-photo:center 44%;--gm-filter:saturate(.78)}

[data-gm-template-style="gallery"]{--gm-radius:18px;--gm-gap:24px;--gm-space:clamp(25px,5vw,76px);--gm-shadow:0 16px 32px -26px var(--tx)}
[data-gm-template-style="gallery"] .hero:has(.hero-copy){display:flex;flex-direction:column;min-height:0}
[data-gm-template-style="gallery"] .hero-art{order:-1;min-height:clamp(210px,36vw,450px);--gm-photo:center 59%}
[data-gm-template-style="gallery"] .hero-copy{align-self:stretch}
[data-gm-template-style="gallery"] :is(.hero-g .lim,.kpi){border-bottom:5px solid var(--gm-ac)}
[data-gm-template-style="gallery"] .hero:not(:has(.hero-copy,.hero-g)){min-height:clamp(240px,31vw,390px);display:grid;align-content:center}

[data-gm-template-style="card-grid"]{--gm-radius:20px;--gm-gap:12px;--gm-button:12px;--gm-shadow:0 9px 19px -17px var(--tx)}
[data-gm-template-style="card-grid"] :is(.card,.offer,.surface,.history){border-block-start:4px solid var(--gm-ac)}
[data-gm-template-style="card-grid"] :is(.tb,.nav-in,.hero-copy){border-radius:var(--r)}
@media(min-width:761px){
 [data-gm-template-style="card-grid"] .hero:has(.hero-copy){grid-template-columns:minmax(0,1.16fr) minmax(0,.84fr);gap:12px;background:transparent}
 [data-gm-template-style="card-grid"] .hero-art{border-radius:var(--r)}
 [data-gm-template-style="card-grid"] .work{grid-template-columns:repeat(2,minmax(0,1fr))}
}

[data-gm-template-style="compact"]{--gm-radius:7px;--gm-gap:8px;--gm-space:clamp(16px,2.7vw,35px);--gm-tracking:-.03em;--gm-shadow:none}
[data-gm-template-style="compact"] :is(.card,.offer,.surface,.history){padding:clamp(10px,1.6vw,18px)}
[data-gm-template-style="compact"] .hero:has(.hero-copy){min-height:300px}
[data-gm-template-style="compact"] .hero-art{min-height:clamp(150px,29vw,225px)}
[data-gm-template-style="compact"] .hero:not(:has(.hero-copy,.hero-g)){min-height:0}
[data-gm-template-style="compact"] :is(.hero h1,h1.big){font-size:clamp(29px,5vw,52px)}
@media(min-width:980px){[data-gm-template-style="compact"] .sb{width:211px}}

[data-gm-template-style="blueprint"]{--gm-radius:4px;--gm-shadow:none;--gm-button:4px;--gm-gap:16px}
[data-gm-template-style="blueprint"] .hero-copy,[data-gm-template-style="blueprint"] .hero:not(:has(.hero-copy,.hero-g)){
 background-image:repeating-linear-gradient(0deg,transparent 0 23px,#fff2 24px 25px),repeating-linear-gradient(90deg,transparent 0 23px,#fff2 24px 25px)
}
[data-gm-template-style="blueprint"] :is(.card,.surface,.history,.offer){outline:1px dashed color-mix(in srgb,var(--gm-ac) 55%,transparent);outline-offset:-5px}
[data-gm-template-style="blueprint"] .hero-art{--gm-filter:contrast(1.14) saturate(.7)}

[data-gm-template-style="studio"]{--gm-display:Georgia,serif;--gm-weight:500;--gm-radius:26px;--gm-gap:22px;--gm-button:99px}
[data-gm-template-style="studio"] .hero-art{--gm-photo:center 35%;--gm-filter:saturate(.89)}
[data-gm-template-style="studio"] .hero:not(:has(.hero-copy,.hero-g)){text-align:center}
[data-gm-template-style="studio"] .hero:not(:has(.hero-copy,.hero-g)) :is(h1,p){margin-inline:auto}
[data-gm-template-style="studio"] :is(.tb,.nav-in,.kpi){border-block-start:3px solid var(--gm-ac)}
@media(min-width:761px){
 [data-gm-template-style="studio"] .hero:has(.hero-copy){grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr)}
 [data-gm-template-style="studio"] .hero-art{grid-column:1;grid-row:1}
 [data-gm-template-style="studio"] .hero-copy{grid-column:2;grid-row:1}
}

[data-gm-template-style="poster"]{--gm-display:"Arial Black",system-ui,sans-serif;--gm-weight:900;--gm-radius:0px;--gm-gap:20px;--gm-border:2px;--gm-button:0px;--gm-shadow:none}
[data-gm-template-style="poster"] :is(.hero h1,h1.big){line-height:.96;font-size:clamp(37px,6.3vw,84px);max-width:15ch}
[data-gm-template-style="poster"] :is(.hero-copy,.tb,body>header,.nav-in){border-block-start:6px solid var(--gm-ac)}
[data-gm-template-style="poster"] .hero-art{--gm-filter:contrast(1.13) saturate(1.12)}

[data-gm-template-style="soft"]{--gm-display:system-ui,sans-serif;--gm-weight:650;--gm-radius:30px;--gm-gap:22px;--gm-button:99px;--gm-shadow:0 16px 40px -31px var(--tx)}
[data-gm-template-style="soft"] .hero-copy,[data-gm-template-style="soft"] .hero:not(:has(.hero-copy,.hero-g)){
 background-image:radial-gradient(ellipse at 95% 0%,color-mix(in srgb,var(--gm-pr) 55%,var(--gm-ac)),transparent 67%)
}
[data-gm-template-style="soft"] :is(.nav-in,.kpi,.offer){border-radius:var(--r)}
[data-gm-template-style="soft"] .hero-art{--gm-filter:saturate(.83) brightness(1.04)}

[data-gm-template-style="mono"]{--gm-display:ui-monospace,monospace;--gm-weight:700;--gm-radius:3px;--gm-tracking:-.06em;--gm-gap:16px;--gm-shadow:none}
[data-gm-template-style="mono"] :is(.eyb,.sector,.card h3,.offer small,footer){font-family:var(--gm-display)}
[data-gm-template-style="mono"] :is(.kpi,.offer,.history){border-style:dashed}
[data-gm-template-style="mono"] .hero-art{--gm-filter:grayscale(.82) contrast(1.08)}
[data-gm-template-style="mono"] .hero:not(:has(.hero-copy,.hero-g))::after{filter:grayscale(.6)}

[data-gm-template-style="contrast"]{--gm-radius:5px;--gm-gap:20px;--gm-border:2px;--gm-weight:850;--gm-shadow:4px 4px 0 var(--gm-ln);--gm-focus:#0d57ca}
[data-gm-template-style="contrast"] :is(.tb,.nav-in,body>header,.sb){border-color:var(--tx);box-shadow:none}
[data-gm-template-style="contrast"] :is(.card,.surface,.history,.offer){border-color:var(--tx)}
[data-gm-template-style="contrast"] .hero-art{--gm-filter:contrast(1.16) saturate(.95)}
[data-gm-template-style="contrast"] :is(.hero-copy,.hero:not(:has(.hero-copy,.hero-g))){background-color:var(--gm-pr);--gm-art-opacity:.57}
@media(max-width:480px){
 [data-gm-template-style]{--gm-gap:12px}
 [data-gm-template-style] .hero-copy{padding:22px}
 [data-gm-template-style] .hero-g{gap:18px}
 [data-gm-template-style="poster"] :is(.hero h1,h1.big){font-size:clamp(31px,9.5vw,48px)}
}
@media print{
 [data-gm-template-style]{--sh:none}
 [data-gm-template-style] :is(.hero,.hero-copy){background:#fff!important;color:#111!important}
 [data-gm-template-style] .hero :is(h1,h2,p){color:#111!important}
}
`;
function templateThemeProperties({primary,accent,background,surface,text,line}){
 return {"--gm-pr":primary,"--gm-ac":accent,"--gm-bg":background,"--gm-sf":surface,"--gm-tx":text,"--gm-ln":line};
}
const TPL_THEME_PREVIEW_SCRIPT='<script data-gm-tpl-preview>('+function(themes,legacy){
 const root=document.documentElement;
 addEventListener("message",event=>{
  const d=event.data;
  if(event.source!==parent||d?.gm!=="template-theme")return;
  const theme=Object.hasOwn(themes,d.theme)?themes[d.theme]:null;
  if(theme||legacy.includes(d.theme))root.dataset.gmTemplateTheme=d.theme;
  else delete root.dataset.gmTemplateTheme;
  if(theme){
   root.dataset.gmTemplateStyle=theme.style;
   Object.entries(theme.properties).forEach(([k,v])=>root.style.setProperty(k,v));
  }else{
   delete root.dataset.gmTemplateStyle;
   for(const key of ["--gm-pr","--gm-ac","--gm-bg","--gm-sf","--gm-tx","--gm-ln"])root.style.removeProperty(key);
  }
 });
}.toString()+')('+JSON.stringify(Object.fromEntries([...TPL_THEMES].map(([id,theme])=>[id,{style:theme.style,properties:templateThemeProperties(theme)}])))+','+JSON.stringify(TPL_APPEARANCES.map(([id])=>id).filter(Boolean))+');<\/script>';
function templateAppearance(source,appearance,preview=false){
 const theme=TPL_THEMES.get(appearance);
 const legacy=TPL_APPEARANCES.some(([id])=>id&&id===appearance);
 if(!theme&&!legacy&&!preview)return source;
 const attributes=theme?' data-gm-template-theme="'+theme.id+'" data-gm-template-style="'+theme.style+'"':legacy?' data-gm-template-theme="'+appearance+'"':"";
 const themed=attributes?source.replace(/<html\b/i,open=>open+attributes):source;
 const properties=theme?':root{'+Object.entries(templateThemeProperties(theme)).map(([key,value])=>key+':'+value).join(';')+'}':"";
 const sheet='<style data-gm-tpl-theme>'+((legacy||preview)?TPL_THEME_CSS:"")+((theme||preview)?TPL_COLLECTION_CSS:"")+properties+'</style>';
 return themed.replace(/<\/head\s*>/i,close=>sheet+(preview?TPL_THEME_PREVIEW_SCRIPT:"")+close);
}
const templateDocument=(source,appearance,mode,preview=false)=>
 prepareCatalogTemplate(templateAppearance(source,appearance,preview),preview,mode);
const activeTemplateProject=account=>LS.get("studio:"+(account||"guest"),null)||(account?null:LS.get("studio",null));
const tplNumber=new Intl.NumberFormat("tr-TR");
const tplMoney=new Intl.NumberFormat("tr-TR",{style:"currency",currency:"TRY",maximumFractionDigits:4});
async function loadTemplate(id,signal){
 const r=await fetch(TPL_URL(id),{signal});
 if(!r.ok)throw new Error("Şablon yüklenemedi ("+r.status+")");
 const source=(await r.text()).replace(/"(\.\/art\/[a-z0-9-]+\.webp)"/g,(_,path)=>JSON.stringify(new URL(path,r.url).href));
 return window.GitmappProjects?.refresh(source,TEMPLATE_LIB.find(t=>t.id===id))||source;
}

function ProductMark({t}){
 return html`<span class="product-mark pm2"><${AppIcon2} emoji=${t.workflow?t.emoji:"brand_"+t.id} color=${t.pr} size=${46}/></span>`;
}
function TplThemeThumbnail({id,appearance,container,single}){
 const [source,setSource]=useState("");
 const [visible,setVisible]=useState(false),[failed,setFailed]=useState(false);
 useEffect(()=>{
  const observer=new IntersectionObserver(([entry])=>{
   if(!entry.isIntersecting)return;
   setVisible(true);
   observer.disconnect();
  });
  observer.observe(container.current);
  return ()=>observer.disconnect();
 },[container]);
 useEffect(()=>{
  if(!visible)return;
  const controller=new AbortController();
  loadTemplate(id,controller.signal)
   .then(source=>{if(!controller.signal.aborted)setSource(source)})
   .catch(()=>{if(!controller.signal.aborted)setFailed(true)});
  return ()=>controller.abort();
 },[id,visible]);
 if(!visible)return null;
 if(!source)return html`<span class="tpl-thumb-message">${failed?"Önizleme yüklenemedi":"Önizleme yükleniyor…"}</span>`;
 const preview=prepareCatalogTemplate(templateAppearance(source,appearance),true,"light");
 return html`<${TplThumbFrame} mode="desktop" source=${preview}/>${!single&&html`<${TplThumbFrame} mode="phone" source=${preview}/>`}`;
}
function TplThumbFrame({mode,source}){
 const box=useRef(null),[scale,setScale]=useState(0),[ready,setReady]=useState(false);
 const width=TPL_WIDTHS[mode];
 useEffect(()=>{
  const observer=new ResizeObserver(([entry])=>setScale(entry.contentRect.width/width));
  observer.observe(box.current);
  return ()=>observer.disconnect();
 },[width]);
 return html`<div ref=${box} class=${"tpl-thumb-frame "+(mode==="desktop"?"tpl-web-shot":"tpl-phone-shot")} aria-hidden="true" style=${{opacity:ready?1:0}}>
  ${scale>0&&html`<iframe title="Tema önizlemesi" tabIndex="-1" sandbox="allow-scripts" scrolling="no" srcDoc=${withStoreShim(source)}
   style=${{width,height:960,transform:"scale("+scale+")"}} onLoad=${()=>setReady(true)}></iframe>`}
 </div>`;
}
function TplThumb({t,eager=false,single=false}){
 const art=useRef(null);
 const theme=TPL_THEMES.get(t.appearance);
 const base="templates/previews/"+t.id+(t.appearance?"-"+t.appearance:"");
 return html`<div class="tpl-device-art" ref=${art} style=${{"--tpl-color":theme?.primary||t.pr}}>
  ${theme?html`<${TplThemeThumbnail} key=${t.id} id=${t.id} appearance=${t.appearance} container=${art} single=${single}/>`:html`
   <img class="tpl-web-shot" loading=${eager?"eager":"lazy"} decoding="async" alt=${t.name+" masaüstü görünümü"} src=${base+".webp"} key=${base} onError=${e=>{e.currentTarget.hidden=true}}/>
   ${!single&&html`<img class="tpl-phone-shot" loading=${eager?"eager":"lazy"} decoding="async" alt=${t.name+" mobil görünümü"} src=${base+"-mobile.webp"} key=${base+"-mobile"} onError=${e=>{e.currentTarget.hidden=true}}/>`}`}
 </div>`;
}
const templateScreenUrl=(id,mode,index)=>"templates/previews/"+id+"-"+mode+"-"+index+".webp";
function TemplateScreens({t,mode}){
 const [active,setActive]=useState(t.initialScreen||0);
 const labels=templateScreenLabels[t.id];
 if(!labels)return html`<${TplThumb} t=${t}/>`;
 const render=i=>html`<img src=${templateScreenUrl(t.id,mode,i)} alt=${labels[i]} decoding="async"/>`;
 return html`<div class="cx-template-screens">
  <div class="cx-template-spot"><div class="cx-template-shot" key=${active+mode}>${render(active)}</div></div>
  <${CatalogStory} items=${labels} active=${active} setActive=${setActive} render=${render}/>
 </div>`;
}
function TplCard({t,onDemo}){return html`<${TemplateTile} t=${t} onDemo=${onDemo}/>`}
// ---------- v6.9 Arka plan görevleri (Claude'daki panel gibi): çalışan ve biten işler tek yerde ----------
// Sunucu (GET /api/me/tasks) tek doğruluk kaynağı: takılı "Çalışıyor" olmaz, durdurma kalıcıdır, panel görev yokken de açılır.
const TASKS={data:null,account:null,open:false,stopping:{},subs:new Set(),set(o){Object.assign(this,o);this.subs.forEach(f=>f())}};
const tasksOpen=()=>{TASKS.set({open:true});track("preview_tool",{query:"tasks"})};
function useTasks(){const [,f]=useState(0);useEffect(()=>{const h=()=>f(x=>x+1);TASKS.subs.add(h);return()=>TASKS.subs.delete(h)},[]);return TASKS}
const tkDur=s=>{s=Math.max(0,Math.round(s));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return h?h+" sa "+m+" dk":m?m+" dk "+x+" sn":x+" sn"};
function TasksChip({variant=""}){const T=useTasks();const n=T.data?.count||0;if(!n)return null;
 return html`<button type="button" class=${"tk-chip tk-"+variant} onClick=${tasksOpen} aria-haspopup="dialog" title="Arka plan görevleri"><span class="tk-spin" aria-hidden="true"></span><span>${n} görev çalışıyor</span>${variant==="side"&&html`<${Icon} n="chevRight" s=${14}/>`}</button>`}
function TasksSheet({go,toast}){const T=useTasks();const [,tick]=useState(0);const [showDone,setShowDone]=useState(true);const ref=useRef(null);
 const d=T.data;const run=d?.running||[],done=d?.done||[];
 useEffect(()=>{if(!T.open||!run.length)return;const i=setInterval(()=>tick(x=>x+1),1000);return()=>clearInterval(i)},[T.open,run.length]);
 useEffect(()=>{if(!T.open)return;ref.current?.focus();const k=e=>{if(e.key==="Escape")TASKS.set({open:false})};addEventListener("keydown",k);return()=>removeEventListener("keydown",k)},[T.open]);
 if(!T.open)return null;
 const close=()=>TASKS.set({open:false});const live=x=>x.secs+(x.state==="running"&&d?(Date.now()-d.at)/1000:0);
 const stop=async x=>{TASKS.set({stopping:{...TASKS.stopping,[x.id]:1}});try{await api("POST",x.type==="kod-ajani"?"/api/agent/runs/"+x.id+"/cancel":"/api/ai/jobs/"+x.id+"/cancel");toast&&toast("Durduruldu: "+x.title)}catch(e){toast&&toast(e.message)}dispatchEvent(new Event("gm:tasks"))};
 const ST={done:["check","Tamamlandı"],failed:["alert","Tamamlanamadı"],stopped:["stop","Durduruldu"],interrupted:["alert","Yarıda kaldı"]};
 const row=x=>html`<li key=${x.type+x.id} class=${"tk-row "+x.state}><span class="tk-ic" aria-hidden="true">${x.state==="running"?html`<span class="tk-spin"></span>`:html`<${Icon} n=${x.type==="kod-ajani"?"code":"terminal"} s=${16}/>`}</span>
  <button type="button" class="tk-main" onClick=${()=>{close();go(x.open.view)}} title="Aç"><b>${x.title}</b><small>${x.kind} · ${x.state==="running"?(x.detail?x.detail+" · ":"")+tkDur(live(x)):(ST[x.state]||ST.done)[1]+" · "+tkDur(x.secs)}${x.state!=="running"&&x.detail&&x.state!=="done"?html`<em>${x.detail}</em>`:""}</small></button>
  ${x.state==="running"&&x.canStop&&html`<button type="button" class="tk-stop" disabled=${!!T.stopping[x.id]} aria-label=${"Durdur: "+x.title} title="Durdur" onClick=${()=>stop(x)}>${T.stopping[x.id]?html`<span class="tk-spin"></span>`:html`<span class="tk-sq"></span>`}</button>`}</li>`;
 return html`<div class="drawer tk-bg" onClick=${close}><section class="tk-sheet" role="dialog" aria-modal="true" aria-labelledby="tk-h" tabindex="-1" ref=${ref} onClick=${e=>e.stopPropagation()}>
  <header><button type="button" class="ib" aria-label="Kapat" onClick=${close}><${Icon} n="x" s=${16}/></button><h2 id="tk-h">Arka plan görevleri</h2><${GuideLink} topic="gorevler"/></header>
  ${!d?html`<p class="sub tk-empty">Yükleniyor…</p>`:html`
  <h3 class="tk-sec">Çalışıyor <span>${run.length}</span></h3>
  ${run.length?html`<ul class="tk-list">${run.map(row)}</ul>`:html`<p class="sub tk-empty">Şu an arka planda çalışan görev yok. Stüdyo'da başlattığın üretimler${d&&done.some(x=>x.type==="kod-ajani")?" ve Kod Ajanı görevleri":""} sekmeyi kapatsan da burada sürer.</p>`}
  <button type="button" class="tk-sec tk-tog" aria-expanded=${showDone} onClick=${()=>setShowDone(v=>!v)}>Geçmiş görevler <span>${done.length}</span><${Icon} n=${showDone?"chevDown":"chevRight"} s=${14}/></button>
  ${showDone&&(done.length?html`<ul class="tk-list">${done.map(row)}</ul>`:html`<p class="sub tk-empty">Son 24 saatte biten görev yok.</p>`)}`}
 </section></div>`}
function TemplateViewport({device,children,z=1,fixedDevices=false,projectFrame=false}){
 const root=useRef(null);
 const [size,setSize]=useState(null);
 React.useLayoutEffect(()=>{
  const element=root.current;
  const measure=()=>{
   const w=element.clientWidth,h=element.clientHeight;
   if(w&&h)setSize(last=>last?.w===w&&last.h===h?last:{w,h});
  };
  const observer=new ResizeObserver(measure);
  observer.observe(element);
  measure();
  return()=>observer.disconnect();
 },[]);
 const width=device==="auto"?size?.w:size&&device==="phone"&&!fixedDevices?Math.max(260,Math.min(TPL_WIDTHS.phone,size.w)):TPL_WIDTHS[device];
 const fit=size&&width?Math.min(1,size.w/width):1;
 const scale=fit*z;
 const areaW=size?Math.min(size.w,Math.round(width*scale)):0;
 return html`<div class="template-viewport" data-project=${projectFrame?"":undefined} ref=${root}>
  ${size&&html`<div class="template-viewport-area" style=${{width:areaW||width*scale,height:size.h}}>
   <div class="template-viewport-frame" style=${{width,height:size.h/scale,transform:"scale("+scale+")"}}>${children}</div>
  </div>`}
 </div>`;
}
function TplDemo({t,close,onUse,canAdapt=false}){
 const [dev,setDev]=useState(t.previewDevice||(matchMedia("(max-width:700px)").matches?"phone":"desktop")),[details,setDetails]=useState(!!t.showDetails),dialog=useRef(null);
 const [source,setSource]=useState(()=>t.customHtml||""),[failure,setFailure]=useState(""),[appearance,setAppearance]=useState(t.appearance||"");
 const frame=useRef(null),[mode,setMode]=useState(t.previewMode||"light");
 const liveVisible=!details||!!appearance;
 const compiled=useMemo(()=>t.customHtml||(source?frameDoc(withStoreShim(templateDocument(source,t.appearance,t.previewMode||"light",true)),CLIPBOARD_FEEDBACK_SCRIPT):""),[t.customHtml,source,t.appearance,t.previewMode]);
 const useCurrent=options=>onUse({...t,appearance,previewMode:mode,previewDevice:dev,templateSource:source,...options});
 useEffect(()=>{TASTE.note({type:"demo",id:t.id,title:t.name,text:[t.sector,t.desc].join(" "),colors:[t.pr,t.ac,...(CATALOG_THEMES[t.appearance]?.colors||[]).slice(1)],kind:t.kind==="site"?"site":t.kind==="game"?"game":"app",w:1.5})},[t.id]);
 useEffect(()=>{if(appearance&&appearance!==t.appearance&&CATALOG_THEMES[appearance])TASTE.note({type:"theme",colors:CATALOG_THEMES[appearance].colors,w:1.2})},[appearance]);
 const applyAppearance=()=>{
  const target=frame.current?.contentWindow;
  target?.postMessage({gm:"template-theme",theme:appearance},"*");
  target?.postMessage({type:"gitmapp-template-mode",mode},"*");
 };
 useEffect(applyAppearance,[appearance,mode]);
 const quote=tplQuote(t),[usage,adapt]=t.use||TEMPLATE_USE_CASES[t.id]||["Web DNA tasarımı doğrudan kullanılabilir.","Stüdyo sohbetiyle özelleştirilebilir."];
 useEffect(()=>{
  const el=dialog.current,trigger=document.activeElement;
  el.showModal();
  return ()=>{el.close();if(trigger?.isConnected)trigger.focus({preventScroll:true})};
 },[]);
 useEffect(()=>{
  if(!liveVisible||source||failure||t.customHtml)return;
  const controller=new AbortController();
  loadTemplate(t.id,controller.signal)
   .then(h=>{if(!controller.signal.aborted)setSource(h)})
   .catch(e=>{if(!controller.signal.aborted)setFailure(e.message)});
  return()=>controller.abort();
 },[liveVisible,t.id,source,failure,t.customHtml]);
 return ReactDOM.createPortal(html`<dialog class=${"tpl-dialog"+(details?" gallery-detail":"")} ref=${dialog} onClick=${e=>{if(e.target===dialog.current)close()}} aria-label=${t.name+" · Şablon"} onCancel=${e=>{e.preventDefault();close()}}>
  <header class="product-intro" style=${{"--brand":t.pr,"--accent":t.ac}}>
   <div class="product-heading"><${ProductMark} t=${t}/><div><small>${t.sector} · ${TPL_TYPES[t.type]}</small><h1>${t.name}</h1></div>
   <button class="gm-control gm-icon-control" data-control-variant="plain" onClick=${close} aria-label="Önizlemeyi kapat"><${Icon} n="x"/></button></div>
   <div class="product-controls">
    <div class="seg" role="group" aria-label="Şablon görünümü">
     <button class=${!details?"on":""} aria-pressed=${!details} onClick=${()=>setDetails(false)}>Canlı önizleme</button>
     <button class=${details?"on":""} aria-pressed=${details} onClick=${()=>setDetails(true)}>${appearance?"Ayrıntılar":"4 ekran ve detaylar"}</button>
    </div>
    <${CatalogMode} mode=${mode} setMode=${setMode}/>
    <label class="tpl-theme-label">Tema <select aria-label="Önizleme teması" class="in" value=${appearance} onChange=${e=>setAppearance(e.target.value)}>${templateThemeOptions()}</select></label>
    <button class="getbtn" onClick=${()=>useCurrent({openDesign:true})}>Tasarımı düzenle</button>
    <button class="template-start" onClick=${()=>useCurrent()}>Bu şablonla başla <${Icon} n="arrowRight" s=${16}/></button>
   </div>
  </header>
  <div class="product-caption tpl-preview-tools" hidden=${!liveVisible}>
   <div class="seg" role="group" aria-label="Önizleme cihazı">${TPL_DEVICES.map(([k,ic,l])=>html`<button key=${k} aria-label=${l} aria-pressed=${dev===k} class=${dev===k?"on":""} onClick=${()=>setDev(k)}><${Icon} n=${ic} s=${16}/>${l}</button>`)}</div>
   ${!appearance&&mode==="light"&&html`<a class="ib" href=${TPL_URL(t.id)} target="_blank" rel="noopener" aria-label="Demoyu yeni sekmede aç" title="Demoyu yeni sekmede aç"><${Icon} n="external" s=${16}/></a>`}
  </div>
  <div class="fp-stage product-stage" hidden=${!liveVisible}>
   ${failure?html`<p role="alert">${failure} <button class="btn s" onClick=${()=>setFailure("")}>Tekrar dene</button></p>`:source?html`<${TemplateViewport} device=${dev}><iframe ref=${frame} onLoad=${applyAppearance} title=${t.name} srcDoc=${compiled} sandbox="allow-scripts allow-forms allow-modals allow-popups" class=${"frame-"+(dev==="phone"?"m":dev==="tablet"?"t":"d")}></iframe></${TemplateViewport}>`:html`<p role="status">Önizleme yükleniyor…</p>`}
  </div>
  ${details&&html`<div class="tpl-details">
   ${!appearance&&html`<section class="gallery-detail-preview"><${TemplateScreens} t=${t} mode=${mode}/><div class="adapter-actions">${[["phone","Telefon"],["desktop","Masaüstü"]].map(([key,label])=>html`<button type="button" class="chip" key=${key} onClick=${()=>{setDev(key);setDetails(false)}}>${label} önizlemesi</button>`)}</div></section>`}
   <section><h2>Şablon hakkında</h2><p>${t.desc}</p><ul>${t.feat.map(f=>html`<li key=${f}>${f}</li>`)}</ul><${TplSkillHint} t=${t}/></section>
   <section><h2>Kullanım alanları</h2><p>${usage}</p><h3>Projenize uyarlayın</h3><p>${adapt}</p>${canAdapt&&html`<button class="getbtn" onClick=${()=>useCurrent({adaptExisting:true})}>Açık projeye uyarlama isteği hazırla</button>`}</section>
   <section class="tpl-pricing"><h2>Yapay zekâ maliyeti</h2>
    ${quote?html`<p><strong>~${quote.credits} kredi</strong> tipik özelleştirme</p><p>Şablonu açmak ve önizlemek ücretsiz. Stüdyo'da her değişiklik isteği ${quote.per} kredi${quote.model?" ("+shortModel(quote.model)+")":""}; tipik özelleştirme ${TPL_EDITS} istek sürer.</p>`:html`<p>Bu şablon için özelleştirme tahmini henüz girilmedi.</p>`}
    <p>Demoyu açmak ve şablonu Stüdyo’ya almak ücretsizdir. Yapay zekâ işlemlerinde seçilen modelin kredi tarifesi geçerlidir.</p>
   </section>
  </div>`}
  </dialog>`,document.body);
}
const MOBILE_PROMO_SCENES=[
 {id:"sofra",secondary:"adisyon",color:"#925134",caption:"Menü ve masa rezervasyonu"},
 {id:"percem",secondary:"sira",color:"#865364",caption:"Hizmet ve randevu seçimi"},
 {id:"konak",secondary:"rota",color:"#328385",caption:"Oda seçimi ve konaklama talebi"}
];
function MobileTemplatePromo({compact=false,onDemo,onReferences}){
 const heading=compact?"h2":"h1";
 const [active,setActive]=useState(0),[playing,setPlaying]=useState(true);
 const [visible,setVisible]=useState(false),[reduced,setReduced]=useState(()=>matchMedia("(prefers-reduced-motion: reduce)").matches);
 const stage=useRef(null);
 const scene=MOBILE_PROMO_SCENES[active],template=TEMPLATE_LIB.find(t=>t.id===scene.id);
 const move=delta=>setActive(n=>(n+delta+MOBILE_PROMO_SCENES.length)%MOBILE_PROMO_SCENES.length);
 const rotating=!compact&&playing&&!reduced&&visible;
 useEffect(()=>{
  if(compact)return;
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  const update=()=>setReduced(motion.matches);
  const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{threshold:.25});
  observer.observe(stage.current);
  motion.addEventListener("change",update);
  return ()=>{observer.disconnect();motion.removeEventListener("change",update)};
 },[compact]);
 useEffect(()=>{
  if(!rotating)return;
  const timer=setInterval(()=>{if(!document.hidden)move(1)},6500);
  return ()=>clearInterval(timer);
 },[rotating]);
 const choose=delta=>{setPlaying(false);move(delta)};
 const openDemo=(chosen=template)=>onDemo({...chosen,previewDevice:"phone"});
 const secondary=catalogTemplate(scene.secondary);
 return html`<section class=${"mobile-promo"+(compact?" mobile-promo-compact":"")} aria-label="Mobil uygulama şablonları" style=${{"--promo-color":scene.color}}>
  <div class="mobile-promo-copy">
   <p class="mobile-promo-kicker"><${Icon} n="phone" s=${15}/> ${compact?"Mobil şablon seçkisi":"Gitmapp şablonları"}</p>
   <${heading}>${compact?"Uygulamanı telefonda dene.":"İşin, müşterinin cebinde."}</${heading}>
   <p class="mobile-promo-lead">${compact?"Sipariş, rezervasyon ve randevu akışlarını keşfet.":"Siparişten rezervasyona, müşterinin kullanacağı ekranları canlı dene. Beğendiğin şablonu Stüdyo’da düzenle."}</p>
   <div class="mobile-promo-actions">
    <button class="mobile-promo-main" type="button" onClick=${()=>openDemo()}><${Icon} n="play" s=${16}/> Telefonda dene</button>
    <button class="mobile-promo-secondary" type="button" onClick=${onReferences}>Figma referansları <${Icon} n="arrowRight" s=${16}/></button>
   </div>
  </div>
  <div class="mobile-promo-visual" ref=${stage}>
   <div class="mobile-promo-stage" key=${scene.id}>
    <button type="button" class="mobile-promo-phone back" aria-label=${secondary.name+" · Telefonda dene"} onClick=${()=>openDemo(secondary)}><img alt="" width="300" height="569" loading=${compact?"lazy":"eager"} src=${"templates/previews/"+scene.secondary+"-mobile.webp"}/></button>
    <button type="button" class="mobile-promo-phone front" aria-label=${template.name+" · Telefonda dene"} onClick=${()=>openDemo(template)}><img alt="" width="300" height="569" loading=${compact?"lazy":"eager"} src=${"templates/previews/"+scene.id+"-mobile.webp"}/></button>
   </div>
   ${!compact&&html`<div class="mobile-promo-caption">
    <div aria-live=${rotating?"off":"polite"}><strong>${template.name}</strong><span>${scene.caption}</span></div>
    <div class="mobile-promo-controls" role="group" aria-label="Mobil tanıtım kontrolleri">
     <button type="button" aria-label="Önceki mobil şablon" onClick=${()=>choose(-1)}><${Icon} n="chevLeft" s=${17}/></button>
     <button type="button" aria-label="Sonraki mobil şablon" onClick=${()=>choose(1)}><${Icon} n="chevRight" s=${17}/></button>
     ${!reduced&&html`<button type="button" aria-label=${playing?"Otomatik geçişi durdur":"Otomatik geçişi başlat"} onClick=${()=>setPlaying(v=>!v)}><span aria-hidden="true">${playing?"Ⅱ":"▶"}</span></button>`}
    </div>
   </div>`}
  </div>
 </section>`;
}
const mobileRefNormalize=value=>value.toLocaleLowerCase("tr").normalize("NFD").replace(/\p{Diacritic}/gu,"").replace(/ı/g,"i");
const MOBILE_REF_STEP=12;
function MobileReferences({close,initialSector=""}){
 const dialog=useRef(null);
 const [items,setItems]=useState(null),[failed,setFailed]=useState(false),[attempt,retry]=useState(0);
 const [sector,setSector]=useState(initialSector),[query,setQuery]=useState(""),[recent,setRecent]=useState(false),[limit,setLimit]=useState(MOBILE_REF_STEP);
 useEffect(()=>{
  const el=dialog.current,trigger=document.activeElement;
  el.showModal();
  return ()=>{el.close();if(trigger?.isConnected)trigger.focus({preventScroll:true})};
 },[]);
 useEffect(()=>{
  const controller=new AbortController();
  fetch("templates/mobile-references.json",{signal:controller.signal}).then(response=>{
   if(!response.ok)throw new Error("Referanslar yüklenemedi");
   return response.json();
  }).then(data=>{
   if(!Array.isArray(data))throw new Error("Referanslar okunamadı");
   if(!controller.signal.aborted)setItems(data);
  }).catch(()=>{if(!controller.signal.aborted)setFailed(true)});
  return ()=>controller.abort();
 },[attempt]);
 const sectors=[...new Set((items||[]).flatMap(row=>[row.sector,...row.related]))].sort((a,b)=>a.localeCompare(b,"tr"));
 const words=mobileRefNormalize(query).trim().split(/\s+/).filter(Boolean);
 const matches=(items||[]).filter(row=>{
  if((sector&&row.sector!==sector&&!row.related.includes(sector))||(recent&&!row.recent))return false;
  const text=mobileRefNormalize([row.title,row.sector,...row.related,row.note].join(" "));
  return words.every(word=>text.includes(word));
 });
 return ReactDOM.createPortal(html`<dialog class="mobile-references" ref=${dialog} aria-labelledby="mobile-ref-title" onCancel=${e=>{e.preventDefault();close()}}>
  <header class="mobile-ref-header">
   <div><h2 id="mobile-ref-title">Mobil tasarım referansları</h2><p>Envato’daki Figma uyumlu ekranları sektörüne göre incele. Her kart kaynak ürünün önizlemesini açar.</p></div>
   <button type="button" class="ib" aria-label="Referansları kapat" onClick=${close}><${Icon} n="x" s=${18}/></button>
  </header>
  ${failed?html`<div role="alert"><p>Referanslar yüklenemedi.</p><button type="button" class="btn g" onClick=${()=>{setFailed(false);retry(n=>n+1)}}>Tekrar dene</button></div>`:
   !items?html`<p role="status" class="mobile-ref-count">Referanslar yükleniyor…</p>`:html`
   <div class="mobile-ref-filters">
    <label>Referans sektörü<select class="in" value=${sector} onChange=${e=>{setSector(e.target.value);setLimit(MOBILE_REF_STEP)}}><option value="">Tüm sektörler</option>${sectors.map(name=>html`<option key=${name} value=${name}>${name}</option>`)}</select></label>
    <label>Referans ara<input type="search" class="in" placeholder="Ör. rezervasyon" value=${query} onInput=${e=>{setQuery(e.target.value);setLimit(MOBILE_REF_STEP)}}/></label>
    <label class="mobile-ref-check"><input type="checkbox" checked=${recent} onChange=${e=>{setRecent(e.target.checked);setLimit(MOBILE_REF_STEP)}}/> 2026’da eklenenler</label>
   </div>
   <p class="mobile-ref-count" role="status">${matches.length?tplNumber.format(matches.length)+" referans":"Bu filtrelere uygun referans bulunamadı."}</p>
   <div class="mobile-ref-grid">${matches.slice(0,limit).map(row=>html`<article key=${row.url} class="mobile-ref-card">
    <small>${row.sector} · ${row.kind}</small><h3>${row.title}</h3><small>${row.formats}</small>
    <small class=${row.recent?"mobile-ref-date":""}>${row.recent?"2026 · Envato’nun son 6 ay filtresi":"Yayın tarihi belirtilmemiş"}</small>
    ${row.colors.length>0&&html`<div class="mobile-ref-palette" role="img" aria-label=${"Yaklaşık renk paleti "+row.colors.join(", ")}>${row.colors.map(color=>html`<span key=${color} style=${{"--swatch":color}}></span>`)}</div>`}
    ${row.note&&html`<p>${row.note}</p>`}
    <a href=${row.url} target="_blank" rel="noopener noreferrer" aria-label=${row.title+" · Envato’da önizle (yeni sekme)"}>Envato’da önizle <${Icon} n="external" s=${14}/></a>
   </article>`)} </div>
   ${matches.length>limit&&html`<div class="mobile-ref-footer"><button type="button" class="btn g" onClick=${()=>setLimit(n=>n+MOBILE_REF_STEP)}>Daha fazla referans göster</button></div>`}`}
 </dialog>`,document.body);
}

function useCustomTemplates(){
 const [items,setItems]=useState([]);
 const load=React.useCallback(async()=>{
  if(typeof TOK==="undefined"||!TOK.get?.()||typeof api!=="function"){setItems([]);return}
  try{
   const res=await api("GET","/api/templates/custom");
   setItems(Array.isArray(res?.templates)?res.templates:[]);
  }catch{setItems([])}
 },[]);
 useEffect(()=>{
  load();
  const h=()=>load();
  addEventListener("gm:custom-templates-changed",h);
  addEventListener("focus",h);
  return()=>{removeEventListener("gm:custom-templates-changed",h);removeEventListener("focus",h)};
 },[load]);
 const remove=async id=>{
  try{
   await api("DELETE","/api/templates/custom/"+encodeURIComponent(id));
   setItems(prev=>prev.filter(x=>x.id!==id));
   dispatchEvent(new CustomEvent("gm:custom-templates-changed"));
  }catch(e){if(typeof toast==="function")toast(e?.message||"Şablon silinemedi")}
 };
 return {items,reload:load,remove};
}
function TemplatesPage({onUse,canAdapt,go}){
 const [type,setType]=useState(""),[sector,setSector]=useState(""),[demo,setDemo]=useState(null),[appearance,setAppearance]=useState("");
 const [premiumOnly,setPremiumOnly]=useState(false),[search,setSearch]=useState(""),[filtersOpen,setFiltersOpen]=useState(false),[references,setReferences]=useState(false);
 const customTpls=useCustomTemplates();
 const query=search.trim().toLocaleLowerCase("tr");
 const sectors=[...new Set([...(customTpls.items.length?["Web DNA"]:[]),...TEMPLATE_LIB.map(t=>t.sector)])].sort((a,b)=>a.localeCompare(b,"tr"));
 const ordered=[...featuredTemplates.map(catalogTemplate).filter(Boolean),...TEMPLATE_LIB.filter(t=>!featuredTemplates.includes(t.id))];
 const matches=ordered.filter(t=>(!sector||t.sector===sector)&&(!type||t.type===type)&&(!premiumOnly||t.premium)&&[t.name,t.sector,t.desc,...t.feat].join(" ").toLocaleLowerCase("tr").includes(query));
 const customMatches=customTpls.items.filter(t=>(!sector||t.sector===sector)&&(!type||t.type===type)&&(!query||[t.name,t.sector,t.host,t.desc].filter(Boolean).join(" ").toLocaleLowerCase("tr").includes(query)));
 const Editorial = useMemo(() => (typeof window !== "undefined" && window.GitmappEditorial ? window.GitmappEditorial.create({ React, html, Icon }) : null), []);
 const themed=t=>({...t,appearance:catalogTemplateAppearance(t,appearance)});
 const pickCollection=col=>{
  if(col.id==="design"){setType("site");setSector("");}
  else if(col.id==="commerce"){setType("");setSector("Perakende & E-ticaret");}
  else if(col.id==="wellness"){setType("");setSector("Spor & Wellness");}
  else if(col.id==="games"){go("magaza");}
 };
 return html`<div class="explore tpl-catalog gallery-page">
  <${CollectionNav} page="sablonlar" go=${go}/>
  <${CollectionHero} title="Şablonlar" copy="Bir başlangıç seç. Çalışan ekranları incele, kendi fikrine göre geliştir." action=${()=>go("tasarim-kutuphanesi")} cta="Tasarım kütüphanesini aç"/>
  ${Editorial && html`<div class="gm-es-discover-stage" style=${{marginTop:14,marginBottom:16}}>
   <${Editorial.EditorialCollectionRail} title="Koleksiyonları keşfet" onPickCollection=${pickCollection}/>
  </div>`}
  <details class="spectrum-mobile-selection"><summary>Mobil şablon seçkisini incele</summary><${MobileTemplatePromo} onDemo=${setDemo} onReferences=${()=>setReferences(true)}/></details>
  ${references&&html`<${MobileReferences} initialSector=${sector} close=${()=>setReferences(false)}/>`}
  <${GalleryPresentationControls}/>
  <div class="tp-filter gallery-filters">
   <input type="search" class="in" aria-label="Şablon ara" placeholder="Şablon ara" value=${search} onInput=${e=>setSearch(e.target.value)}/>
   <button type="button" class="chip filter-toggle" aria-expanded=${filtersOpen} aria-controls="template-filter-options" onClick=${()=>setFiltersOpen(!filtersOpen)}><${Icon} n="sliders" s=${15}/> Filtreler${[type,sector,premiumOnly,appearance].filter(Boolean).length||""}</button>
   ${window.GitmappInfoHelp?.render?.("sablonlar",{compact:true})}
   <div id="template-filter-options" class=${"gallery-filter-options"+(filtersOpen?" show":"")}><div class="seg" role="group" aria-label="Şablon türü">${[["","grid","Tümü"],["panel","apps","Paneller"],["site","globe","Web siteleri"]].map(([k,ic,l])=>html`<button key=${k} aria-pressed=${type===k} class=${type===k?"on":""} onClick=${()=>setType(k)}><${Icon} n=${ic} s=${14}/>${l}</button>`)}</div>
   <button class=${"chip"+(premiumOnly?" on":"")} aria-pressed=${premiumOnly} onClick=${()=>setPremiumOnly(!premiumOnly)}>Premium koleksiyon</button>
   <label class="tpl-theme-label">Tema <select aria-label="Katalog teması" class="in" value=${appearance} onChange=${e=>setAppearance(e.target.value)}><option value="recommended">Önerilen</option>${templateThemeOptions()}</select></label>
   <label class="tpl-sector">Kategori <select class="in" aria-label="Kategori" value=${sector} onChange=${e=>setSector(e.target.value)}><option value="">Tüm kategoriler</option>${sectors.map(s=>html`<option key=${s} value=${s}>${s}</option>`)}</select></label>
   <a class="chip" href=${"templates/sectors/index.html"+(sector?"#"+templateSectorSlug(sector):"")}>Sektör HTML dosyaları</a>
  </div></div>
  ${customMatches.length>0&&html`<section class="tpl-group" aria-label="Tasarlanan ve Web DNA Şablonlarım">
   <div class="gallery-heading"><h2>Tasarlanan & DNA Şablonlarım</h2><small role="status">${customMatches.length} özel şablon</small></div>
   <div class="spectrum-gallery-grid tp-grid">${customMatches.map(t=>html`<article key=${t.id} class="tp-card gm-custom-tpl-card">
    <div class="gm-custom-tpl-head">
     <span class="gm-custom-tpl-swatches">${(t.colors?.length?t.colors:[t.pr,t.ac]).filter(Boolean).slice(0,5).map(c=>html`<i key=${c} style=${{background:c}} title=${c}></i>`)}</span>
     <small>${t.host||t.sector}</small>
    </div>
    <h3>${t.name}</h3>
    <p>${t.desc}</p>
    <div class="gm-custom-tpl-acts">
     <button type="button" class="btn s" onClick=${()=>onUse(t)}><${Icon} n="sparkles" s=${14}/> Stüdyo’da Aç</button>
     <button type="button" class="btn g s" onClick=${()=>setDemo(t)}><${Icon} n="eye" s=${14}/> Önizle</button>
     <button type="button" class="ib sm" aria-label=${t.name+" şablonunu sil"} title="Sil" onClick=${()=>customTpls.remove(t.id)}><${Icon} n="x" s=${14}/></button>
    </div>
   </article>`)}</div>
  </section>`}
  <section class="tpl-group"><div class="gallery-heading"><h2>${sector||"Şablon koleksiyonu"}</h2><small role="status">${matches.length} şablon</small></div><div class="spectrum-gallery-grid tp-grid">${matches.map(t=>html`<${TplCard} key=${t.id} t=${themed(t)} onDemo=${setDemo}/>`)}</div></section>
  ${!matches.length&&!customMatches.length&&html`<div class="tpl-empty" role="status"><h3>Bu filtrelere uygun şablon yok</h3><button class="btn g" onClick=${()=>{setType("");setSector("");setPremiumOnly(false);setSearch("")}}>Filtreleri temizle</button></div>`}
  ${demo&&html`<${TplDemo} t=${demo} canAdapt=${canAdapt} close=${()=>setDemo(null)} onUse=${t=>{setDemo(null);onUse(t)}}/>`}
 </div>`;
}

const CATALOG_KITS=[
 {id:"forma",spec:"Mağaza UI kiti",screens:["Katalog ve filtreler","Ürün detayı","Favoriler","Sepet","Teslimat","Sipariş onayı"],shots:[0,1,3]},
 {id:"molaseans",spec:"Randevu UI kiti",screens:["Seans listesi","Tarih ve saat","Randevu onayı","Randevu iptali"],shots:[0,1,3]},
 {id:"akisoperasyon",spec:"Yönetim UI kiti",screens:["Operasyon özeti","İş listesi","İş detayı","Yeni iş"],shots:[0,1,2]},
];
const CATALOG_THEMES={
 ivory:{label:"Fildişi",desc:"Sıcak nötrler, serif başlıklar ve kısa gölgeler. Portföy, konaklama ve yemek sitelerine uygun.",fonts:"Georgia + sistem sans",colors:["#f7f1e8","#6e4e36","#a4744c"],example:"mimari"},
 noir:{label:"Gece",desc:"Koyu başlık alanları ve bronz vurgular. Fotoğraf, etkinlik ve premium hizmet sayfalarına uygun.",fonts:"Georgia + sistem sans",colors:["#221f26","#efece7","#85674d"],example:"fotostudyo"},
 studio:{label:"Studio Grid",desc:"Serin yüzeyler, belirgin bilgi hiyerarşisi ve düzenli tablolar. Yönetim panelleri ve rezervasyon ekranlarına uygun.",fonts:"Sistem sans",colors:["#eef3fa","#27376d","#536ab1"],example:"crm"},
 atelier:{label:"Atelier",desc:"Yumuşak zeytin tonları, dergi düzeni ve iri başlıklar. Marka vitrini ve e-ticaret koleksiyonlarına uygun.",fonts:"Georgia + sistem sans",colors:["#f5f5e9","#344c35","#91714d"],example:"forma"}
};
const catalogTemplate=id=>TEMPLATE_LIB.find(t=>t.id===id);
const CATALOG_CONTEXT=[
 ["Alışveriş & E-ticaret",/mağaza|magaza|e.?ticaret|sepet|ürün|butik|perakende|satış sitesi/i,["forma","dukkan","iade"]],
 ["Randevu & Hizmet",/randevu|salon|güzellik|pilates|kuaför|takvim|veteriner|klinik/i,["molaseans","pilates","percem","muayene"]],
 ["Satış & Operasyon",/crm|stok|satış|satis|yönetim|envanter|muhasebe|fatura|ajans|rapor/i,["akisoperasyon","crm","stok","muhasebe"]],
 ["Mekân & Konaklama",/otel|pansiyon|restoran|rezervasyon|konaklama|menü|mekân|davet/i,["konak","sofra","etkinlik"]],
 ["Portföy & Emlak",/emlak|kiralık|konut|mimarlık|portföy|fotoğraf|prodüksiyon/i,["mimari","emlak","fotostudyo"]],
 ["Eğitim",/ödev|öğrenci|eğitim|ders|kurs|okul/i,["derslik","yoklama"]],
];
function CatalogStarter({kind,text="",onDemo,onTpl,go,showcase=false,onKind}){
 const [topic,setTopic]=useState(null);
 const customTpls=useCustomTemplates();
 const topics=CATALOG_CONTEXT.filter(([, ,ids])=>ids.some(id=>catalogTemplate(id)?.kind===kind));
 const selected=topic===null?topics.find(([,pattern])=>pattern.test(text)):topics.find(([name])=>name===topic);
 if(kind==="game")return null;
 const pickedIds=selected?.[2]||[];
 const fallbackIds=TEMPLATE_LIB.filter(t=>t?.kind===kind).map(t=>t.id);
 const orderedIds=[...pickedIds,...fallbackIds.filter(id=>!pickedIds.includes(id))];
 const builtInChoices=orderedIds.map(catalogTemplate).filter(t=>t?.kind===kind).slice(0,12);
 const customChoices=customTpls.items.filter(t=>(t.kind||"site")===kind);
 const choices=[...customChoices,...builtInChoices];
 return html`<section class=${"catalog-starter"+(showcase?" starter-showcase":"")} aria-label="Çalışan şablonlar">
  <div class="catalog-starter-head"><div><h2>${showcase?"Şablonları keşfet":kind==="site"?"Web sitesi örnekleri":"Uygulama örnekleri"} ${window.GitmappInfoHelp?.render?.("sablonlar",{compact:true})}</h2>
   <p>${showcase?"Bir tasarımı seç, ekranlarını incele ve kendi projen olarak aç.":"Canlı demoyu inceleyip Stüdyo’da aç."}</p></div>
   <div class="showcase-controls">
    ${onKind&&html`<div class="showcase-kinds" role="group" aria-label="Şablon türü">${[["app","Uygulama"],["site","Web sitesi"]].map(([id,label])=>html`<button key=${id} type="button" aria-pressed=${id===kind} onClick=${()=>onKind(id)}>${label}</button>`)}</div>`}
    <select aria-label="Örnek konusu" class="in" value=${selected?.[0]||""} onChange=${e=>setTopic(e.target.value)}><option value="">Tüm konular</option>${topics.map(([name])=>html`<option key=${name}>${name}</option>`)}</select>
    ${go&&html`<button type="button" class="showcase-all" onClick=${()=>go("sablonlar")}>Tüm şablonlar <${Icon} n="arrowRight" s=${17}/></button>`}
   </div>
  </div>
  <div class="catalog-starter-grid">${choices.map(t=>{
   const mobile=t.kind==="app"&&t.type!=="panel";
   const isCustom=!!t.isCustom||!!t.customHtml;
   return html`<button type="button" key=${t.id} class="showcase-card"
    aria-label=${t.name+" şablonunu önizle"} onClick=${()=>isCustom&&onTpl?onTpl(t):onDemo({...t,showDetails:true,previewDevice:mobile?"phone":"desktop"})}>
    ${isCustom
      ? html`<div class="gm-custom-tpl-cover" style=${{"--c1":t.pr||"#4f8cff","--c2":t.ac||"#22c55e"}}><span>${t.host||"Web DNA"}</span></div>`
      : html`<${TemplateCover} t=${t} eager=${showcase}/>`}
    <span class="showcase-caption"><span><strong>${t.name}</strong><small>${t.sector}</small></span><span class="showcase-arrow">${isCustom?"Aç":"Önizle"} <${Icon} n="arrowRight" s=${17}/></span></span>
   </button>`;
  })}</div>
 </section>`;
}
const NextStyleStudio=window.GitmappNextStyleStudio({React,html,Icon:props=>React.createElement(Icon,props),store:LS,download:downloadDesign});
function DesignCatalog({page,go,onUse,canAdapt,account,project,onProjectTheme}){
 const [demo,setDemo]=useState(null);
 const [sample,setSample]=useState("");
 const themeSamples=["forma","mimari","crm","pilates","fotostudyo"].map(catalogTemplate);
 return html`<main class="explore tpl-catalog design-catalog">
 ${page==="temalar"?html`
  <header class="spectrum-collection-hero spectrum-surface spectrum-atmosphere" data-spectrum-owned data-spectrum-light><div><h1>Temalar</h1><p>Aynı çalışan örnekte renkleri, tipografiyi ve bileşen stilini karşılaştırın.</p></div>
  <label>Karşılaştırma örneği <select class="in" aria-label="Karşılaştırma örneği" value=${sample} onChange=${e=>setSample(e.target.value)}><option value="">Temanın önerilen örneği</option>${themeSamples.map(t=>html`<option key=${t.id} value=${t.id}>${t.name}</option>`)}</select></label></header>
  <${NextStyleStudio} key=${account} account=${account} go=${go} project=${project} onProjectTheme=${onProjectTheme}/>
  <div class="theme-catalog-grid">${Object.entries(CATALOG_THEMES).map(([id,theme])=>{
   const t={...catalogTemplate(sample||theme.example),appearance:id};
   return html`<article class="theme-catalog-card" key=${id}>
    <div class="theme-screen"><${TplThumb} t=${t} single=${true}/></div><div class="theme-catalog-info"><h2>${theme.label}</h2><p>${theme.desc}</p><div class="theme-spec"><span>${theme.fonts}</span><span class="theme-palette" aria-label=${"Renkler "+theme.colors.join(", ")}>${theme.colors.map(color=>html`<i key=${color} style=${{background:color}}></i>`)}</span></div>
    <button type="button" class="spectrum-action theme-preview-action" data-variant="quiet" onClick=${()=>setDemo(t)}>Temayı canlı dene <${Icon} n="arrowRight" s=${16}/></button></div>
   </article>`;
  })}</div>`:html`
  <header class="spectrum-collection-hero spectrum-surface spectrum-atmosphere" data-spectrum-owned data-spectrum-light><div><h1>UI Kitler</h1><p>Birbiriyle uyumlu ekranları, bileşenleri ve çalışan kullanıcı akışlarını birlikte inceleyin.</p></div></header>
  ${CATALOG_KITS.map(kit=>{
   const t=catalogTemplate(kit.id);
   return html`<article key=${kit.id} class="kit-catalog-card"><div class="kit-catalog-copy"><small>${kit.spec}</small><h2>${t.name}</h2><p>${t.desc}</p><ul>${kit.screens.map(s=>html`<li key=${s}>${s}</li>`)}</ul>
   <div class="kit-actions"><button class="getbtn solid" onClick=${()=>setDemo({...t,previewDevice:"phone"})}>Akışı canlı dene</button><button class="getbtn" onClick=${()=>onUse(t)}>Stüdyo’da aç</button></div></div>
   <div class="kit-screen-gallery" style=${{"--kit-color":t.pr}}>${kit.shots.map(index=>{const label=templateScreenLabels[t.id][index];return html`<button type="button" class="catalog-image-action" key=${index} aria-label=${label+" ekranını incele"} onClick=${()=>setDemo({...t,showDetails:true,initialScreen:index,previewDevice:"phone"})}><img loading="lazy" src=${templateScreenUrl(t.id,"light",index)} alt=${label}/></button>`})}</div></article>`;
  })}`}
 ${demo&&html`<${TplDemo} t=${demo} canAdapt=${canAdapt} close=${()=>setDemo(null)} onUse=${t=>{setDemo(null);onUse(t)}}/>`}
 </main>`;
}

/* ================= v4.0 — BAĞLANTILAR, PROJELER, EYLEM MERKEZİ, ARAMA, OTOMASYONLAR ================= */

// Bağlantı kataloğu — logolar yerine Gitmapp'in kendi ince çizgi ikonları ve tanınır renk tonu
const CONN=[
 {id:"akis",n:"Git8",d:"Projelerini otomatik bağla ve yayın bildirimlerini Eylem merkezinde izle.",ic:"automation",tone:"#e4ff3d",cat:["work","ai"],gm:1,f:[],how:"Bağlantı hesabındaki mevcut ve yeni Gitmapp projelerinde geçerlidir. Yayındaki uygulamalarda Bulut Kayıt değişiklikleri için Akış ekranında kural oluşturabilirsin."},
 {id:"gmdb",n:"Gitmapp Bulut Kayıt",d:"Yayındaki uygulamanın verilerini buluta kaydet, tüm cihazlarda paylaş",ic:"db",tone:"#e4ff3d",cat:["work","ai"],gm:1,f:[],how:"Uygulama yayınlandığında window.GitmappDB ile anahtar-değer olarak veri saklar (değer başına 64 KB, uygulama başına 200 anahtar). Herkese açıktır; kişisel ya da gizli bilgi için kullanmayın."},
 {id:"whatsapp",n:"WhatsApp",d:"Sipariş ve iletişim için WhatsApp düğmesi ve hazır mesaj bağlantıları",ic:"chat",tone:"#25d366",cat:["communicate","sell"],f:[["phone","Telefon numarası","90 532 000 00 00"]],how:"Sağ altta sabit WhatsApp düğmesi; sepet ve formlardan hazır mesajla WhatsApp'a geçiş."},
 {id:"telegram",n:"Telegram",d:"Telegram kanalı ya da hesabına bağlantı",ic:"send",tone:"#29a9eb",cat:["communicate"],f:[["user","Kullanıcı adı","@isletmem"]]},
 {id:"email",n:"E-posta",d:"İletişim bağlantılarını e-posta adresine yönlendir",ic:"inbox",tone:"#f5f5f0",cat:["communicate"],f:[["email","E-posta adresi","merhaba@firmam.com"]]},
 {id:"form",n:"Form gönderimi",d:"Formları Formspree, Getform gibi bir uç noktaya gönder, e-postana düşsün",ic:"file",tone:"#e4ff3d",cat:["communicate","grow"],f:[["url","Form uç noktası (https)","https://formspree.io/f/xxxx"]],how:"Formspree veya Getform'da ücretsiz bir form oluşturup verdiği adresi yapıştırın; gelen başvurular e-postanıza düşer."},
 {id:"livechat",n:"Canlı destek",d:"Tawk.to ile sitende canlı sohbet",ic:"bot",tone:"#03a84e",cat:["communicate"],f:[["id","Tawk mülk kimliği","64ab.../1h2j3k"]],how:"tawk.to panelinde Yönetim › Sohbet widget'ı bölümündeki bağlantının son iki parçası (örn. 64ab12.../1h2j3k)."},
 {id:"maps",n:"Google Haritalar",d:"Adresini harita olarak göster, yol tarifi düğmesi ekle",ic:"mapPin",tone:"#34a853",cat:["work","grow"],f:[["address","Adres","Kadıköy, İstanbul"]]},
 {id:"calendar",n:"Google Takvim",d:"Randevu ve etkinliklere “Takvime ekle” bağlantısı",ic:"calendar",tone:"#4285f4",cat:["work"],f:[]},
 {id:"calendly",n:"Randevu sayfası",d:"Calendly ya da benzeri randevu sayfanı göm",ic:"calendar",tone:"#006bff",cat:["work","sell"],f:[["url","Randevu sayfası (https)","https://calendly.com/firmam"]]},
 {id:"payment",n:"Ödeme bağlantısı",d:"Stripe, iyzico, Shopier ya da PayTR ödeme linkiyle satış",ic:"cardPay",tone:"#a78bfa",cat:["sell"],f:[["provider","Sağlayıcı","iyzico"],["url","Ödeme bağlantısı (https)","https://..."]],how:"Ödeme sağlayıcınızda bir ödeme bağlantısı oluşturun; kart bilgisi uygulamada değil sağlayıcıda alınır."},
 {id:"sheets",n:"Google E-Tablolar",d:"Kayıtları Apps Script ile E-Tabloya gönder",ic:"table",tone:"#0f9d58",cat:["work"],f:[["url","Apps Script web uygulaması adresi","https://script.google.com/macros/s/.../exec"]],how:"E-Tablo › Uzantılar › Apps Script'te doPost(e) ile satır ekleyen bir betik yayınlayın (Herkes erişebilir) ve adresini yapıştırın."},
 {id:"supabase",n:"Supabase",d:"Kendi Supabase projendeki veritabanını kullan",ic:"bolt",tone:"#3ecf8e",cat:["work","ai"],f:[["url","Proje adresi","https://xxxx.supabase.co"],["anon","Anon (publishable) anahtar","eyJ..."],["table","Tablo adı","kayitlar"]],how:"Yalnızca herkese açık anon anahtarı girin; tablolarda Row Level Security açık olmalı."},
 {id:"firebase",n:"Firebase",d:"Firestore ile gerçek zamanlı veri",ic:"flame",tone:"#ffca28",cat:["work"],f:[["config","Web yapılandırması (JSON)","{apiKey:..., projectId:...}"]]},
 {id:"analytics",n:"Google Analytics",d:"Ziyaretçi ve dönüşüm ölçümü (GA4)",ic:"chart",tone:"#f9ab00",cat:["grow"],f:[["id","Ölçüm kimliği","G-XXXXXXX"]]},
 {id:"searchconsole",n:"Google Search Console",d:"Site doğrulama ve arama görünürlüğü",ic:"search",tone:"#4285f4",cat:["grow"],f:[["code","Doğrulama kodu (content)","abc123..."]]},
 {id:"pixel",n:"Meta Pixel",d:"Instagram ve Facebook reklam dönüşümleri",ic:"trend",tone:"#0866ff",cat:["grow","sell"],f:[["id","Pixel kimliği","1234567890"]]},
 {id:"instagram",n:"Instagram",d:"Profil bağlantısı ve takip et bölümü",ic:"camera2",tone:"#e1306c",cat:["grow"],f:[["user","Kullanıcı adı","@isletmem"]]},
 {id:"youtube",n:"YouTube",d:"Tanıtım videonu ya da kanalını göm",ic:"video",tone:"#ff0033",cat:["grow"],f:[["url","Video ya da kanal (https)","https://youtube.com/watch?v=..."]]},
 {id:"github",n:"GitHub",d:"Uygulamayı kendi GitHub hesabına yayınla",ic:"code",tone:"#f5f5f0",cat:["work"],f:[],how:"Yayınla panelinden GitHub hesabınızı bağlayıp tek tıkla depo oluşturabilirsiniz."},
 {id:"gmai",n:"Gitmapp Yapay Zekâ",d:"Uygulamana sohbet, özet ve akıllı arama ekle (kredinle çalışır)",ic:"sparkles",tone:"#e4ff3d",cat:["ai"],gm:1,f:[["dailyCap","Günlük kredi sınırı (tüm uygulamaların toplamı)","30"],["perIp","Ziyaretçi başına saatlik istek","20"]],def:{dailyCap:"30",perIp:"20"},how:"Uygulamanda sohbet asistanı, metin özeti ya da anlamca arama istediğinde yapay zekâ window.GitmappAI kullanır. Anahtar gerekmez; ziyaretçilerin her isteği senin kredinden düşer (genelde istek başına 1 kredi). Günlük sınır dolunca uygulama nazik bir hata gösterir. Önizlemede de kendi hesabınla deneyebilirsin."},
 {id:"gmauth",n:"Gitmapp Giriş",d:"Uygulamanda yerleşik kullanıcı hesabı, kayıt ve oturum yönetimi",ic:"user",tone:"#e4ff3d",cat:["work"],gm:1,f:[],how:"Uygulamanda kayıt, giriş ve kişiye özel veri istediğinde yapay zekâ yerleşik window.GitmappAuth ve satır bazlı owner_id izolasyonu kullanır. Ek kurulum veya anahtar gerekmez; önizlemede ve yayında doğrudan çalışır."},
 {id:"voice",n:"Sesli yanıt",d:"Metni sese çeviren yapay zekâ sesleri",ic:"mic",tone:"#c4c4bd",cat:["ai"],soon:1,f:[]},
 {id:"sms",n:"SMS bildirim",d:"Randevu ve sipariş bildirimleri için SMS",ic:"phone",tone:"#f22f46",cat:["communicate"],soon:1,f:[]},
];
const CONN_CATS=[["grow","trend","Büyüt"],["sell","cardPay","Sat"],["communicate","chat","İletişim"],["work","briefcase","Çalış"],["ai","sparkles","Yapay Zekâ"]];
const connState=user=>({...LS.get("conns",{}),akis:{on:!!user?.akis,cfg:{}}});
async function connectAkis(auth,on){
 if(!auth.user)throw new Error("Git8 için giriş yap.");
 const token=TOK.get();
 const result=await api("PUT","/api/automations/connection",{on});
 if(TOK.get()===token)auth.patch({akis:result.on});
}
const ConnIcon=({c,s=44})=>BRANDS[c.id]?html`<${BrandLogo} b=${c.id} s=${s}/>`:html`<span class="cicon" style=${{width:s,height:s,borderRadius:s*.28,["--t"]:c.tone}}><${Icon} n=${c.ic} s=${s*.48} c="currentColor" w=${1.6}/></span>`;
/* ================= v5.41 — KREATÖR STÜDYOSU ================= */
const CR_PL=[["instagram","Instagram","#e1306c","camera2"],["tiktok","TikTok","#25f4ee","video"],["youtube","YouTube","#ff0033","play"],["x","X","#f5f5f0","send"],["facebook","Facebook","#0866ff","users"],["linkedin","LinkedIn","#0a66c2","briefcase"],["threads","Threads","#c9c9c9","chat"],["pinterest","Pinterest","#e60023","pin"]];
const CR_SCENES=[
 {id:"reels",n:"Reels / TikTok",d:"Dikey kısa video, ilk 2 saniyede kanca",ic:"video",ar:"9:16",type:"video",pl:["instagram","tiktok","youtube"],fmt:"kısa video",goal:"erişim",tone:"#ff3bd4",cv:"1080x1920"},
 {id:"ugc",n:"UGC reklam",d:"Kullanıcı ağzından ürün deneyimi",ic:"user",ar:"9:16",type:"video",pl:["instagram","tiktok"],fmt:"UGC reklam videosu",goal:"satış",tone:"#ffb02e",cv:"1080x1920"},
 {id:"tutorial",n:"Nasıl yapılır",d:"Adım adım eğitim videosu",ic:"lightbulb",ar:"9:16",type:"video",pl:["tiktok","youtube","instagram"],fmt:"eğitim videosu",goal:"kaydetme",tone:"#39ff88",cv:"1080x1920"},
 {id:"post",n:"Kare gönderi",d:"Akışta durduran tek görsel",ic:"image",ar:"1:1",type:"image",pl:["instagram","facebook","threads"],fmt:"tek görsel gönderi",goal:"etkileşim",tone:"#3de8ff",cv:"1080x1080"},
 {id:"carousel",n:"Kaydırmalı gönderi",d:"5-8 karelik bilgi serisi",ic:"layers",ar:"3:4",type:"image",pl:["instagram","linkedin"],fmt:"carousel (kaydırmalı) gönderi",goal:"kaydetme",tone:"#c77dff",cv:"1080x1350"},
 {id:"story",n:"Hikâye",d:"24 saatlik dikey duyuru",ic:"phone",ar:"9:16",type:"image",pl:["instagram","facebook"],fmt:"hikâye",goal:"tıklama",tone:"#ff6b6b",cv:"1080x1920"},
 {id:"thumb",n:"YouTube kapağı",d:"Tıklatan kapak + başlık",ic:"play",ar:"16:9",type:"image",pl:["youtube"],fmt:"YouTube videosu",goal:"tıklama",tone:"#ff0033",cv:"1280x720"},
 {id:"product",n:"Ürün çekimi",d:"Stüdyo ışığında ürün sahnesi",ic:"package",ar:"1:1",type:"image",pl:["instagram","pinterest","facebook"],fmt:"ürün tanıtımı",goal:"satış",tone:"#e4ff3d",cv:"1080x1080"},
 {id:"announce",n:"Kampanya / duyuru",d:"İndirim, lansman, etkinlik",ic:"bell",ar:"16:9",type:"image",pl:["x","linkedin","facebook"],fmt:"duyuru",goal:"tıklama",tone:"#ffc53d",cv:"1200x628"},
 {id:"podcast",n:"Podcast / canlı yayın",d:"Kapak ve bölüm tanıtımı",ic:"mic",ar:"1:1",type:"image",pl:["youtube","instagram","x"],fmt:"podcast bölümü tanıtımı",goal:"dinlenme",tone:"#7c5cff",cv:"1080x1080"}];
const CR_TONES=["Samimi","Esprili","Profesyonel","İlham verici","Lüks","Enerjik","Öğretici"];
const crShare=(p,text,url)=>{const t=encodeURIComponent(text),u=encodeURIComponent(url||"");return {x:"https://twitter.com/intent/tweet?text="+t,facebook:url?"https://www.facebook.com/sharer/sharer.php?u="+u:null,linkedin:url?"https://www.linkedin.com/sharing/share-offsite/?url="+u:null,threads:"https://www.threads.net/intent/post?text="+t,pinterest:url?"https://pinterest.com/pin/create/button/?url="+u+"&media="+u+"&description="+t:null,instagram:"https://www.instagram.com/",tiktok:"https://www.tiktok.com/upload",youtube:"https://studio.youtube.com/"}[p]};
const CR_ST={taslak:["Taslak","#8a8aa0"],planlandi:["Planlandı","#3de8ff"],gonderiliyor:["Gönderiliyor","#ffc53d"],gonderildi:["Otomasyona iletildi","#39ff88"],hata:["Hata","#ff3b6b"]};
// v5.79 — Platform önizlemesi: gönderinin Instagram, TikTok/Reels, LinkedIn ve X'te nasıl görüneceği.
// Akışta görünen metin sınırları platformların "devamı" kesimine göre yaklaşık tutulur.
const PP_CUT={instagram:125,tiktok:100,linkedin:210,x:280,facebook:180,threads:500,youtube:100,pinterest:100};
function PlatformPreview({p,brand,text,media,ar,onOpen}){
 const name=(brand?.ad||"@markan").replace(/^@?/,"@"),cut=PP_CUT[p]||140,t=String(text||"").trim();
 const short=t.length>cut?t.slice(0,cut).replace(/\s+\S*$/,""):t,more=t.length>cut;
 const m=media[media.length-1];
 const mediaEl=(cls)=>html`<div class=${"pp-media "+cls} style=${{aspectRatio:(p==="tiktok"||p==="youtube"&&ar==="9:16"?"9/16":ar.replace(":","/"))}} onClick=${onOpen}>${m?(m.type==="video"?html`<video src=${m.url} muted playsinline loop autoplay></video>`:html`<img src=${m.url} alt=""/>`):html`<span class="pp-ph"><${Icon} n="image" s=${26}/><small>Görsel ya da video üretince burada görünür</small></span>`}</div>`;
 const av=html`<span class="pp-av">${(brand?.ad||"M").replace(/^@/,"").slice(0,1).toUpperCase()}</span>`;
 const over=html`<small class=${"pp-count"+(p==="x"&&t.length>280?" bad":"")}>${t.length} karakter${more&&p!=="x"?" · ilk "+short.length+" karakter görünür":""}${p==="x"&&t.length>280?" · 280 sınırını aşıyor":""}</small>`;
 if(p==="tiktok"||(p==="instagram"&&ar==="9:16")||p==="youtube"&&ar==="9:16")return html`<div class="pp pp-vert"><div class="pp-phone">${mediaEl("full")}
   <div class="pp-rail" aria-hidden="true">${av}<span><${Icon} n="heart" s=${22}/><small>12,4B</small></span><span><${Icon} n="chat" s=${22}/><small>318</small></span><span><${Icon} n="bookmark" s=${21}/><small>1.204</small></span><span><${Icon} n="share" s=${21}/><small>Paylaş</small></span></div>
   <div class="pp-cap"><b>${name}</b><p>${short||"Açıklama burada görünür"}${more&&html`<em> … daha fazla</em>`}</p><small><${Icon} n="volume" s=${12}/> Orijinal ses · ${name}</small></div></div>${over}</div>`;
 if(p==="linkedin"||p==="x"||p==="facebook"||p==="threads")return html`<div class=${"pp pp-feed pp-"+p}><div class="pp-card">
   <div class="pp-head">${av}<div><b>${brand?.ad||"Marka adı"}</b><small>${p==="x"?name+" · 1 dk":p==="linkedin"?"Takipçi · 1 dk · 🌐":"1 dk · 🌐"}</small></div></div>
   <p class="pp-text">${short||"Gönderi metni burada görünür"}${more&&html`<em> …${p==="linkedin"?"daha fazla":"devamı"}</em>`}</p>${mediaEl("")}
   <div class="pp-acts" aria-hidden="true">${(p==="x"?[["chat","24"],["swap","12"],["heart","186"],["chart","4,1B"]]:p==="linkedin"?[["heart","Beğen"],["chat","Yorum"],["swap","Yeniden paylaş"],["send","Gönder"]]:[["heart","Beğen"],["chat","Yorum Yap"],["share","Paylaş"]]).map(([ic,l])=>html`<span key=${l}><${Icon} n=${ic} s=${15}/>${l}</span>`)}</div></div>${over}</div>`;
 return html`<div class="pp pp-feed pp-ig"><div class="pp-card">
   <div class="pp-head">${av}<div><b>${name.slice(1)}</b><small>Sponsorlu değil</small></div><${Icon} n="more" s=${16}/></div>${mediaEl("")}
   <div class="pp-acts ig" aria-hidden="true"><${Icon} n="heart" s=${21}/><${Icon} n="chat" s=${21}/><${Icon} n="send" s=${21}/><span style=${{flex:1}}></span><${Icon} n="bookmark" s=${21}/></div>
   <p class="pp-text"><b>1.284 beğenme</b><br/><b>${name.slice(1)}</b> ${short||"Açıklama burada görünür"}${more&&html`<em> … devamı</em>`}</p></div>${over}</div>`;
}
// v6.10 — Kurgu (basit sahne modu): klipleri sırala, böl, birleştir; sahne sahne seslendir; altyazı ve müzik ekle; tek videoda birleştirip indir.
// Tarayıcıda tuval + MediaRecorder ile çalışır; bağımlılık yok. Durum sekme değişince kaybolmasın diye modül düzeyinde tutulur.
const CR_KURGU={clips:[],music:null,vol:.25,subs:true,voice:"nova",local:new Map()};
const CR_VOICES=[["nova","Nova · sıcak"],["shimmer","Shimmer · parlak"],["coral","Coral · enerjik"],["sage","Sage · sakin"],["alloy","Alloy · nötr"],["ash","Ash · erkek"],["onyx","Onyx · derin"]];
const crVar=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const crSecs=s=>{const m=String(s||"").match(/(\d+(?:[.,]\d+)?)(?:\s*[-–]\s*(\d+(?:[.,]\d+)?))?/);if(!m)return 3;const a=parseFloat(m[1].replace(",",".")),b=m[2]?parseFloat(m[2].replace(",",".")):null;return Math.max(1,Math.min(15,b!=null&&b>a?b-a:a))};
let crKid=0;const crClip=o=>({id:"k"+(++crKid)+Date.now().toString(36),type:"card",src:"",dur:3,text:"",voice:"",audio:null,in:0,...o});
const crSize=ar=>({"9:16":[1080,1920],"1:1":[1080,1080],"16:9":[1920,1080],"3:4":[1080,1440]})[ar]||[1080,1920];
async function crRaw(path,body){const t=TOK.get();const r=await fetch(API+path,{method:"POST",headers:{"Content-Type":"application/json",...(t?{Authorization:"Bearer "+t}:{})},body:JSON.stringify(body)});if(!r.ok){let j={};try{j=await r.json()}catch(e){}throw new Error(j.error||("İstek başarısız ("+r.status+")"))}return r.blob()}
// Uzak medyayı aynı kökene al: tuval "kirlenmez", dışa aktarım çalışır.
async function crLocal(url){if(!/^https?:/.test(url))return url;if(CR_KURGU.local.has(url))return CR_KURGU.local.get(url);const b=await crRaw("/api/media/blob",{url});const u=URL.createObjectURL(b);CR_KURGU.local.set(url,u);return u}
function crWrap(ctx,text,max){const out=[];for(const para of String(text).split("\n")){let line="";for(const w of para.split(/\s+/)){const t=line?line+" "+w:w;if(ctx.measureText(t).width>max&&line){out.push(line);line=w}else line=t}if(line)out.push(line)}return out.slice(0,4)}
function crDraw(ctx,W,H,t,clips,els,subs){
 const bg=crVar("--bg")||"black",bg2=crVar("--bg2")||bg,txt=crVar("--txt")||"white",acc=crVar("--acc")||txt;
 ctx.globalAlpha=1;ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
 let s=0,i=0;for(;i<clips.length;i++){if(t<s+clips[i].dur||i===clips.length-1)break;s+=clips[i].dur}
 const one=(c,lt,a)=>{if(!c)return;ctx.globalAlpha=a;const el=els.get(c.id);const p=Math.min(1,lt/Math.max(.1,c.dur));
  if(c.type==="card"||!el){const g=ctx.createLinearGradient(0,0,W,H);g.addColorStop(0,bg2);g.addColorStop(1,bg);ctx.fillStyle=g;ctx.fillRect(0,0,W,H);ctx.globalAlpha=a*.18;ctx.fillStyle=acc;ctx.beginPath();ctx.arc(W*(.3+.4*p),H*.35,Math.min(W,H)*.42,0,7);ctx.fill();ctx.globalAlpha=a}
  else{const iw=el.videoWidth||el.naturalWidth||W,ih=el.videoHeight||el.naturalHeight||H;const z=c.type==="image"?1+.08*p:1;const k=Math.max(W/iw,H/ih)*z;const dw=iw*k,dh=ih*k;try{ctx.drawImage(el,(W-dw)/2,(H-dh)/2,dw,dh)}catch(e){}}
  if(subs&&c.text){const fs=Math.round(Math.min(W,H)*.052);ctx.font="700 "+fs+"px system-ui,-apple-system,Segoe UI,sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";
   const lines=crWrap(ctx,c.text,W*.8);const lh=fs*1.3,bh=lines.length*lh+fs*.9,by=H*(c.type==="card"?.5:.8)-bh/2;
   ctx.globalAlpha=a*(c.type==="card"?0:.72);ctx.fillStyle=bg;const bw=Math.min(W*.9,Math.max(...lines.map(l=>ctx.measureText(l).width))+fs*1.4);ctx.beginPath();ctx.roundRect?ctx.roundRect((W-bw)/2,by,bw,bh,fs*.5):ctx.rect((W-bw)/2,by,bw,bh);ctx.fill();
   ctx.globalAlpha=a;ctx.fillStyle=txt;lines.forEach((l,k)=>ctx.fillText(l,W/2,by+fs*.45+lh*(k+.5)))}
  ctx.globalAlpha=1};
 const lt=t-s;if(lt<.25&&i>0){one(clips[i-1],clips[i-1].dur,1);one(clips[i],lt,lt/.25)}else one(clips[i],lt,1);
 return{i,s};
}
function CrKurgu({scene,out,media,setMedia,toast,auth,need,go,provider="gitmapp"}){
 const[clips,setClipsS]=useState(CR_KURGU.clips);const setClips=f=>setClipsS(x=>{const n=typeof f==="function"?f(x):f;CR_KURGU.clips=n;return n});
 const[sel,setSel]=useState(clips[0]?.id||null),[t,setT]=useState(0),[playing,setPlaying]=useState(false),[busy,setBusy]=useState(""),[exp,setExp]=useState(null),[prog,setProg]=useState(0);
 const[opt,setOptS]=useState({subs:CR_KURGU.subs,voice:CR_KURGU.voice,vol:CR_KURGU.vol,music:CR_KURGU.music?.name||""});const setOpt=p=>setOptS(o=>{const n={...o,...p};Object.assign(CR_KURGU,{subs:n.subs,voice:n.voice,vol:n.vol});return n});
 const cv=useRef(null),els=useRef(new Map()),ac=useRef(null),nodes=useRef([]),raf=useRef(0),t0=useRef(0),fileIn=useRef(null),musicIn=useRef(null);
 const[W,H]=crSize(scene.ar);const total=clips.reduce((a,c)=>a+c.dur,0);const PX=34;
 const cur=clips.find(c=>c.id===sel)||null;const ci=clips.findIndex(c=>c.id===sel);const startOf=k=>clips.slice(0,k).reduce((a,c)=>a+c.dur,0);
 const audio=()=>{if(!ac.current)ac.current=new (window.AudioContext||window.webkitAudioContext)();if(ac.current.state==="suspended")ac.current.resume();return ac.current};
 // Medya öğeleri: her klip için tek img/video
 useEffect(()=>{const m=els.current;const ids=new Set(clips.map(c=>c.id));for(const[k,el]of m)if(!ids.has(k)){try{el.pause?.()}catch(e){}m.delete(k)}
  for(const c of clips){if(c.type==="card"||!c.src){m.delete(c.id);continue}const el=m.get(c.id);if(el&&el._src===c.src)continue;
   const n=c.type==="video"?Object.assign(document.createElement("video"),{muted:true,playsInline:true,preload:"auto"}):new Image();n._src=c.src;n.onload=n.onloadeddata=n.onseeked=()=>paint();n.src=c.src;m.set(c.id,n)}paint()},[clips]);
 const paint=(tt=t)=>{const c=cv.current;if(!c)return;const r=crDraw(c.getContext("2d"),W,H,Math.min(tt,Math.max(0,total-.001)),clips,els.current,opt.subs);return r};
 useEffect(()=>{if(!playing)paint()},[t,opt.subs,clips,scene.ar]);
 // Oynatma ve dışa aktarma aynı saatle çalışır: ses bağlamının zamanı
 const stopAll=()=>{cancelAnimationFrame(raf.current);for(const n of nodes.current){try{n.stop()}catch(e){}}nodes.current=[];for(const el of els.current.values())try{el.pause?.()}catch(e){}};
 const schedule=(ctx,from,dest)=>{const now=ctx.currentTime+.05;let s=0;for(const c of clips){const e=s+c.dur;if(c.audio?.buf&&e>from){const src=ctx.createBufferSource();src.buffer=c.audio.buf;src.connect(dest);const off=Math.max(0,from-s);if(off<c.audio.buf.duration){src.start(now+Math.max(0,s-from),off);src.stop(now+(e-from));nodes.current.push(src)}}s=e}
  if(CR_KURGU.music?.buf){const g=ctx.createGain();g.gain.value=opt.vol;g.connect(dest);const m=ctx.createBufferSource();m.buffer=CR_KURGU.music.buf;m.loop=true;m.connect(g);m.start(now,from%m.buffer.duration);m.stop(now+(total-from));nodes.current.push(m)}return now};
 const run=(from,dest,canvas,onEnd)=>{const ctx=audio();stopAll();const start=schedule(ctx,from,dest);t0.current=start-from;let vid=null;
  const tick=()=>{const tt=Math.max(from,ctx.currentTime-t0.current);if(tt>=total){stopAll();onEnd();return}
   const r=crDraw(canvas.getContext("2d"),W,H,tt,clips,els.current,opt.subs);const c=clips[r.i];const el=els.current.get(c?.id);
   if(c?.type==="video"&&el){if(vid!==el){for(const v of els.current.values())if(v!==el)try{v.pause?.()}catch(e){}vid=el;try{el.currentTime=c.in+(tt-r.s);el.play().catch(()=>{})}catch(e){}}}else if(vid){try{vid.pause()}catch(e){}vid=null}
   setT(tt);raf.current=requestAnimationFrame(tick)};raf.current=requestAnimationFrame(tick)};
 const play=()=>{if(!clips.length)return;if(playing){stopAll();setPlaying(false);return}const ctx=audio();setPlaying(true);run(t>=total-.05?0:t,ctx.destination,cv.current,()=>{setPlaying(false);setT(0)})};
 useEffect(()=>()=>stopAll(),[]);
 const seek=tt=>{if(playing){stopAll();setPlaying(false)}tt=Math.max(0,Math.min(total,tt));setT(tt);let s=0;for(const c of clips){if(tt<s+c.dur){setSel(c.id);const el=els.current.get(c.id);if(c.type==="video"&&el)try{el.currentTime=c.in+(tt-s)}catch(e){}break}s+=c.dur}};
 const upd=(id,p)=>setClips(x=>x.map(c=>c.id===id?{...c,...p}:c));
 // Kurulum
 const fromScript=async()=>{const sc=out?.video_senaryo||[];if(!sc.length){toast("Önce İçerik sekmesinde senaryolu bir içerik üret");return}setBusy("kur");
  const lib=[];for(const m of media){try{lib.push({type:m.type,src:await crLocal(m.url)})}catch(e){}}
  const n=sc.map((s,k)=>crClip({dur:crSecs(s.sn),text:s.ses||s.sahne,voice:s.ses||"",note:s.sahne,...(lib.length?{type:lib[k%lib.length].type,src:lib[k%lib.length].src}:{})}));
  setClips(n);setSel(n[0]?.id);setT(0);setBusy("");track("kurgu_kur",{meta:{kaynak:"senaryo",n:n.length}});toast(n.length+" sahnelik kurgu hazır"+(lib.length?"":" · sahnelere görsel ekleyebilirsin"))};
 const fromMedia=async()=>{if(!media.length){toast("Önce görsel ya da video üret veya dosya yükle");return}setBusy("kur");const n=[];
  for(const m of media){try{n.push(crClip({type:m.type,src:await crLocal(m.url),dur:m.type==="video"?5:3}))}catch(e){toast(e.message)}}setBusy("");if(!n.length)return;setClips(x=>[...x,...n]);setSel(n[0].id)};
 const upload=async files=>{const n=[];for(const f of files){const u=URL.createObjectURL(f);if(/^image\//.test(f.type))n.push(crClip({type:"image",src:u,dur:3}));else if(/^video\//.test(f.type)){const v=document.createElement("video");v.preload="metadata";v.src=u;await new Promise(r=>{v.onloadedmetadata=r;v.onerror=r;setTimeout(r,4000)});n.push(crClip({type:"video",src:u,dur:Math.max(1,Math.min(15,Math.round((v.duration||5)*10)/10))}))}}
  if(!n.length){toast("Görsel ya da video dosyası seç");return}if(cur&&cur.type==="card"&&n.length===1){upd(cur.id,{type:n[0].type,src:n[0].src,dur:Math.max(cur.dur,n[0].type==="video"?n[0].dur:cur.dur)});return}
  setClips(x=>{const k=ci<0?x.length:ci+1;return[...x.slice(0,k),...n,...x.slice(k)]});setSel(n[0].id)};
 const useLib=async m=>{try{const src=await crLocal(m.url);if(cur)upd(cur.id,{type:m.type,src});else{const c=crClip({type:m.type,src,dur:3});setClips(x=>[...x,c]);setSel(c.id)}}catch(e){toast(e.message)}};
 // Düzenleme
 const split=()=>{if(ci<0)return;const s=startOf(ci),lt=t-s;if(lt<.3||lt>cur.dur-.3){toast("Bölmek için oynatma çizgisini sahnenin ortasına getir");return}
  const a={...cur,dur:Math.round(lt*10)/10},b=crClip({...cur,id:undefined,dur:Math.round((cur.dur-lt)*10)/10,in:cur.in+lt,voice:"",audio:null,text:cur.text});delete b.id;b.id="k"+(++crKid)+Date.now().toString(36);
  setClips(x=>[...x.slice(0,ci),a,b,...x.slice(ci+1)]);setSel(b.id);track("kurgu_bol",{})};
 const join=()=>{if(ci<0||ci>=clips.length-1){toast("Birleştirmek için sonrasında sahne olan bir sahne seç");return}const b=clips[ci+1];
  const m={...cur,dur:Math.round((cur.dur+b.dur)*10)/10,text:[cur.text,b.text].filter(Boolean).join(" "),voice:[cur.voice,b.voice].filter(Boolean).join(" "),audio:b.audio?null:cur.audio};
  setClips(x=>[...x.slice(0,ci),m,...x.slice(ci+2)]);if(b.audio)toast("Birleşen sahnenin sesi yeniden üretilmeli: Seslendir");track("kurgu_birlestir",{})};
 const move=d=>{const j=ci+d;if(ci<0||j<0||j>=clips.length)return;setClips(x=>{const y=[...x];[y[ci],y[j]]=[y[j],y[ci]];return y})};
 const dup=()=>{if(!cur)return;const c={...cur,id:"k"+(++crKid)+Date.now().toString(36)};setClips(x=>[...x.slice(0,ci+1),c,...x.slice(ci+1)]);setSel(c.id)};
 const del=()=>{if(!cur)return;const nx=clips[ci+1]||clips[ci-1];setClips(x=>x.filter(c=>c.id!==cur.id));setSel(nx?.id||null)};
 const addCard=()=>{const c=crClip({text:"Yeni sahne"});setClips(x=>{const k=ci<0?x.length:ci+1;return[...x.slice(0,k),c,...x.slice(k)]});setSel(c.id)};
 // Seslendirme
 const voiceOne=async c=>{const text=(c.voice||c.text||"").trim();if(!text){toast("Seslendirilecek metni yaz");return false}
  const b=await crRaw("/api/ai/tts",{text,voice:opt.voice,provider,acceptWav:true});const buf=await audio().decodeAudioData(await b.arrayBuffer());
  upd(c.id,{audio:{buf,dur:buf.duration,voice:opt.voice,text},dur:Math.max(c.dur,Math.round((buf.duration+.3)*10)/10)});return true};
 const voice=async(all)=>{if(!need())return;const list=all?clips.filter(c=>(c.voice||c.text).trim()&&!(c.audio&&c.audio.text===(c.voice||c.text).trim()&&c.audio.voice===opt.voice)):cur?[cur]:[];if(!list.length){toast(all?"Tüm sahneler zaten seslendirilmiş":"Bir sahne seç");return}
  setBusy("ses");let k=0;try{for(const c of list){setProg(k++/list.length);await voiceOne(c)}track("kurgu_ses",{meta:{n:list.length,voice:opt.voice}});toast(list.length+" sahne seslendirildi")}catch(e){toast(e.message)}setBusy("");setProg(0)};
 const music=async f=>{if(!f)return;try{const buf=await audio().decodeAudioData(await f.arrayBuffer());CR_KURGU.music={buf,name:f.name};setOpt({music:f.name})}catch(e){toast("Bu ses dosyası okunamadı")}};
 // Tek videoda birleştir ve dışa aktar
 const exportVideo=async()=>{if(!clips.length)return;if(typeof MediaRecorder==="undefined"){toast("Tarayıcın video kaydını desteklemiyor");return}
  const mime=["video/mp4;codecs=avc1.42E01E,mp4a.40.2","video/mp4","video/webm;codecs=vp9,opus","video/webm"].find(m=>MediaRecorder.isTypeSupported?.(m))||"";
  const canvas=Object.assign(document.createElement("canvas"),{width:W,height:H});let stream;
  try{crDraw(canvas.getContext("2d"),W,H,0,clips,els.current,opt.subs);stream=canvas.captureStream(30);canvas.getContext("2d").getImageData(0,0,1,1)}catch(e){toast("Bir medya dışa aktarılamıyor; o sahnenin dosyasını indirip yükle");return}
  const ctx=audio();const dest=ctx.createMediaStreamDestination();const ms=new MediaStream([...stream.getVideoTracks(),...dest.stream.getAudioTracks()]);
  const rec=new MediaRecorder(ms,mime?{mimeType:mime,videoBitsPerSecond:6e6}:{});const parts=[];rec.ondataavailable=e=>e.data.size&&parts.push(e.data);
  setBusy("disa");setExp(null);setPlaying(false);const done=new Promise(r=>rec.onstop=r);rec.start(250);
  run(0,dest,canvas,()=>{setT(0);rec.stop()});const iv=setInterval(()=>setProg(Math.min(1,(ctx.currentTime-t0.current)/total)),200);
  await done;clearInterval(iv);const type=(rec.mimeType||mime||"video/webm").split(";")[0];const blob=new Blob(parts,{type});const url=URL.createObjectURL(blob);
  setExp({url,size:blob.size,ext:/mp4/.test(type)?"mp4":"webm"});setBusy("");setProg(0);paint(0);track("kurgu_disa",{meta:{n:clips.length,sn:Math.round(total),tip:type}});toast("Video hazır · "+Math.round(total)+" sn")};
 useEffect(()=>{const h=e=>{const tg=e.target;if(/^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName)||tg.isContentEditable||e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.code==="Space"){e.preventDefault();play()}else if(e.key==="s"||e.key==="S")split();else if(e.key==="j"||e.key==="J")join();else if(e.key==="Delete"||e.key==="Backspace")del();else if(e.key==="ArrowLeft")seek(t-.5);else if(e.key==="ArrowRight")seek(t+.5)};
  addEventListener("keydown",h);return()=>removeEventListener("keydown",h)});
 const fmt=x=>{x=Math.max(0,x);return Math.floor(x/60)+":"+String(Math.floor(x%60)).padStart(2,"0")+"."+Math.floor(x*10%10)};
 const voiced=clips.filter(c=>c.audio).length;
 return html`<div class="kg">
  <${GuideLink} topic="kurgu" label="Video kurgu kılavuzu"/>
  <div class="kg-bar" role="toolbar" aria-label="Kurgu araçları">
   <button type="button" class="btn s" disabled=${!!busy} onClick=${fromScript}><${Icon} n="sparkles" s=${14}/>Senaryodan kur</button>
   <button type="button" class="btn g s" disabled=${!!busy||!media.length} onClick=${fromMedia}><${Icon} n="image" s=${14}/>Üretilen medyadan</button>
   <button type="button" class="btn g s" onClick=${()=>fileIn.current?.click()}><${Icon} n="upload" s=${14}/>Dosya ekle</button><input aria-label="Görsel veya video yükle" ref=${fileIn} type="file" hidden multiple accept="image/*,video/*" onChange=${e=>{upload([...e.target.files]);e.target.value=""}}/>
   <button type="button" class="btn g s" onClick=${addCard}><${Icon} n="type" s=${14}/>Yazı sahnesi</button>
   <span class="kg-sp"></span>
   <label class="kg-sel"><span class="sr">Ses</span><select class="in" aria-label="Seslendirme sesi" value=${opt.voice} onChange=${e=>setOpt({voice:e.target.value})}>${CR_VOICES.map(([k,l])=>html`<option key=${k} value=${k}>${l}</option>`)}</select></label>
   <button type="button" class="btn g s" disabled=${!!busy||!clips.length} onClick=${()=>voice(true)}>${busy==="ses"?html`<span class="cr-spin"></span>${Math.round(prog*100)}%`:html`<${Icon} n="mic" s=${14}/>Tümünü seslendir`}</button>
   <button type="button" class=${"btn g s"+(opt.subs?" on":"")} aria-pressed=${opt.subs} onClick=${()=>setOpt({subs:!opt.subs})}><${Icon} n="type" s=${14}/>Altyazı</button>
   <button type="button" class=${"btn g s"+(opt.music?" on":"")} onClick=${()=>musicIn.current?.click()} title=${opt.music||"Arka plan müziği ekle"}><${Icon} n="volume" s=${14}/>${opt.music?"Müzik ✓":"Müzik"}</button><input aria-label="Ses dosyası yükle" ref=${musicIn} type="file" hidden accept="audio/*" onChange=${e=>{music(e.target.files[0]);e.target.value=""}}/>
  </div>
  ${!clips.length?html`<div class="kg-empty"><div class="kg-empty-f" style=${{aspectRatio:scene.ar.replace(":","/")}}><${Icon} n="scissors" s=${30}/></div><div><h3>Basit sahne modu</h3>
    <p>İçerik sekmesinde ürettiğin senaryo sahne sahne buraya gelir. Her sahneye görsel ya da video koy, metnini seslendir, gerekirse böl ya da birleştir; sonra hepsini tek videoda birleştirip indir.</p>
    <div class="kg-steps"><span><b>1</b>Senaryodan kur</span><span><b>2</b>Medya ve ses</span><span><b>3</b>Böl · birleştir · sırala</span><span><b>4</b>Videoyu oluştur</span></div>
    <div class="cr-actions"><button type="button" class="btn" disabled=${!!busy} onClick=${fromScript}><${Icon} n="sparkles" s=${15}/>${out?.video_senaryo?.length?out.video_senaryo.length+" sahnelik senaryodan kur":"Senaryodan kur"}</button><button type="button" class="btn g" onClick=${()=>fileIn.current?.click()}><${Icon} n="upload" s=${15}/>Kendi dosyalarımla başla</button></div></div></div>`:html`
  <div class="kg-main">
   <section class="kg-stage"><div class="kg-frame" style=${{aspectRatio:W+"/"+H}}><canvas ref=${cv} width=${W} height=${H} aria-label=${"Önizleme · sahne "+(ci+1)}></canvas>${busy==="disa"&&html`<div class="kg-rec"><i></i>Kaydediliyor</div>`}</div>
    <div class="kg-tr"><button type="button" class="kg-play" aria-label=${playing?"Duraklat":"Oynat"} onClick=${play} disabled=${busy==="disa"}><${Icon} n=${playing?"pause":"play"} s=${18}/></button><span class="kg-time">${fmt(t)} / ${fmt(total)}</span>
     <button type="button" class="btn g s" onClick=${split} title="S" disabled=${!cur}><${Icon} n="scissors" s=${14}/>Böl</button><button type="button" class="btn g s" onClick=${join} title="J" disabled=${ci<0||ci>=clips.length-1}><${Icon} n="link" s=${14}/>Sonrakiyle birleştir</button><button type="button" class="btn s kg-exp" disabled=${!!busy||!clips.length} onClick=${exportVideo}>${busy==="disa"?html`<span class="cr-spin"></span>Birleştiriliyor ${Math.round(prog*100)}%`:html`<${Icon} n="download" s=${14}/>Videoyu oluştur`}</button></div>
    ${exp&&html`<div class="kg-done"><video src=${exp.url} controls playsinline aria-label="Oluşturulan video"></video><div><b>Video hazır</b><small>${Math.round(total)} sn · ${(exp.size/1048576).toFixed(1)} MB · ${exp.ext.toUpperCase()}</small>
     <div class="cr-actions"><a class="btn s" href=${exp.url} download=${"gitmapp-kurgu."+exp.ext}><${Icon} n="download" s=${14}/>İndir</a><button type="button" class="btn g s" onClick=${()=>{setMedia(m=>[...m,{url:exp.url,type:"video",src:"kurgu"}]);toast("Video İçerik sahnesine eklendi")}}>İçeriğe ekle</button></div></div></div>`}
   </section>
   <section class="kg-insp" aria-label="Sahne ayarları">${!cur?html`<p class="cr-note">Zaman çizelgesinden bir sahne seç.</p>`:html`
    <div class="kg-ih"><b>Sahne ${ci+1}</b><small>${({card:"Yazı",image:"Görsel",video:"Video"})[cur.type]}</small><span class="kg-sp"></span>
     <button type="button" class="ib" aria-label="Sola taşı" disabled=${ci<=0} onClick=${()=>move(-1)}><${Icon} n="chevLeft" s=${15}/></button><button type="button" class="ib" aria-label="Sağa taşı" disabled=${ci>=clips.length-1} onClick=${()=>move(1)}><${Icon} n="chevRight" s=${15}/></button>
     <button type="button" class="ib" aria-label="Çoğalt" onClick=${dup}><${Icon} n="copy" s=${15}/></button><button type="button" class="ib" aria-label="Sil" onClick=${del}><${Icon} n="trash" s=${15}/></button></div>
    ${cur.note&&html`<p class="kg-note">${cur.note}</p>`}
    <label class="kg-f">Süre · ${cur.dur} sn<input type="range" min="1" max="15" step=".5" value=${cur.dur} onInput=${e=>upd(cur.id,{dur:+e.target.value})}/></label>
    <label class="kg-f">Ekrandaki yazı<textarea class="in" rows="2" maxlength="160" value=${cur.text} onInput=${e=>upd(cur.id,{text:e.target.value})}></textarea></label>
    <label class="kg-f">Seslendirme metni<textarea class="in" rows="3" maxlength="600" value=${cur.voice} placeholder="Boş bırakırsan ekrandaki yazı okunur" onInput=${e=>upd(cur.id,{voice:e.target.value})}></textarea></label>
    <div class="cr-actions"><button type="button" class="btn s" disabled=${!!busy} onClick=${()=>voice(false)}>${busy==="ses"?html`<span class="cr-spin"></span>Seslendiriliyor`:html`<${Icon} n="mic" s=${14}/>${cur.audio?"Yeniden seslendir":"Seslendir"}`}</button>${cur.audio&&html`<small class="kg-ok"><${Icon} n="check" s=${13}/>${cur.audio.dur.toFixed(1)} sn ses</small>`}</div>
    <div class="kg-f">Medya<div class="kg-lib">${media.map((m,k)=>html`<button type="button" key=${k} class="kg-li" aria-label=${"Bu sahneye "+(m.type==="video"?"video":"görsel")+" "+(k+1)+" koy"} onClick=${()=>useLib(m)}>${m.type==="video"?html`<${Icon} n="video" s=${18}/>`:html`<img src=${m.url} alt=""/>`}</button>`)}
     <button type="button" class="kg-li add" aria-label="Dosyadan medya ekle" onClick=${()=>fileIn.current?.click()}><${Icon} n="upload" s=${18}/></button>${cur.type!=="card"&&html`<button type="button" class="kg-li add" aria-label="Medyayı kaldır, yazı sahnesi yap" onClick=${()=>upd(cur.id,{type:"card",src:""})}><${Icon} n="type" s=${18}/></button>`}</div></div>`}
   </section>
  </div>
  <section class="kg-tl" aria-label="Zaman çizelgesi"><div class="kg-tlh"><b>Zaman çizelgesi</b><small>${clips.length} sahne · ${fmt(total)} · ${voiced}/${clips.length} seslendirildi</small><span class="kg-sp"></span><small class="kg-keys">Boşluk oynat · S böl · J birleştir · ← → sar</small></div>
   <div class="kg-track" onPointerDown=${e=>{if(e.target.closest(".kg-clip"))return;const r=e.currentTarget.getBoundingClientRect();seek((e.clientX-r.left+e.currentTarget.scrollLeft-12)/PX)}}>
    <div class="kg-row">${clips.map((c,k)=>html`<button type="button" key=${c.id} class=${"kg-clip "+c.type+(c.id===sel?" on":"")} style=${{width:Math.max(64,c.dur*PX)+"px"}} aria-pressed=${c.id===sel} aria-label=${"Sahne "+(k+1)+", "+c.dur+" saniye"} onClick=${e=>{setSel(c.id);const r=e.currentTarget.getBoundingClientRect();seek(startOf(k)+Math.max(0,Math.min(c.dur-.05,(e.clientX-r.left)/PX)))}}>
      ${c.type==="image"?html`<img src=${c.src} alt=""/>`:c.type==="video"?html`<${Icon} n="video" s=${16}/>`:""}<span class="kg-ct">${k+1}. ${c.text||"—"}</span><span class="kg-cm">${c.dur}s${c.audio?" · 🎙":""}</span></button>`)}</div>
    <i class="kg-head" style=${{transform:`translateX(${12+t*PX}px)`}} aria-hidden="true"></i>
    ${opt.music&&html`<div class="kg-mus" style=${{width:Math.max(64,total*PX)+"px"}}><${Icon} n="volume" s=${12}/>${opt.music}<input type="range" min="0" max="1" step=".05" value=${opt.vol} aria-label="Müzik sesi" onInput=${e=>setOpt({vol:+e.target.value})}/><button type="button" class="ib" aria-label="Müziği kaldır" onClick=${()=>{CR_KURGU.music=null;setOpt({music:""})}}><${Icon} n="x" s=${12}/></button></div>`}
   </div></section>`}
 </div>`;
}
function KreatorPage({auth,toast,openAuth,go,active,models,modelPreference}){
 const [anchor,setAnchor]=useState(null),[instruction,revise]=useState(""),[versions,remember]=useState([]),[stage,showStage]=useState(false);
 const choice=modelChoice(models,auth,modelPreference.choice);
 const route={provider:choice.provider,model:choice.autoModel?"":choice.model};
 const ready=!["pending","choose"].includes(choice.provider);
 const input=useRef(null),generation=useRef(0);
 const imageCatalog=useOpenAIImageCatalog(route.provider,ready&&!!auth.user),[imageModel,setImageModel]=useState("auto");
 const resetDraft=()=>{generation.current++;remember([]);revise("");setOut(null);setMedia([]);setEditId(null);setWhen("");setDesign(null);setMt("yaz");showStage(false);krKey.current=null;setErr("");setBusy("");setJob(null)};
 const examples=[
  ["product","Ürün tanıtımı","templates/art/forma-lamp.webp","Yeni koleksiyonumuzdaki masa lambasını sıcak bir ev ortamında tanıtan Instagram gönderisi hazırla."],
  ["reels","Kısa video","brand/gallery/coffee.webp","Evde soğuk kahve hazırlamayı 15 saniyede gösteren bir Reels senaryosu yaz."],
  ["carousel","Gezi rehberi","templates/art/rota.webp","Ege kıyılarında üç günlük bir gezi için beş kartlık bir rota hazırla."]
 ];
 const u=auth.user;const [tab,setTab]=useState("icerik");
 const [brand,setBrand]=useState(()=>LS.get("crBrand",{})||{});useEffect(()=>{LS.set("crBrand",brand)},[brand]);const [brandOpen,setBrandOpen]=useState(false);
 const [scene,setScene]=useState(()=>CR_SCENES.find(s=>s.id===LS.get("crScene","reels"))||CR_SCENES[0]);
 const [topic,setTopic]=useState(""),[pl,setPl]=useState(scene.pl),[tone,setTone]=useState(""),[out,setOut]=useState(null),[busy,setBusy]=useState(""),[err,setErr]=useState("");
 const [media,setMedia]=useState([]),[job,setJob]=useState(null),[secs,setSecs]=useState(0),[design,setDesign]=useState(null);
 const [posts,setPosts]=useState(null),[hook,setHook]=useState(null),[editId,setEditId]=useState(null),[when,setWhen]=useState("");
 const [cm,setCm]=useState(""),[cmCtx,setCmCtx]=useState(""),[rep,setRep]=useState(null);
 const [hookUrl,setHookUrl]=useState(""),[secret,setSecret]=useState(null),[week,setWeek]=useState(0);
 const alive=useRef(true);useEffect(()=>()=>{alive.current=false},[]);
 // v5.68 — çalışma alanı: odak modu, düzen, ayraç, sahne katmanları, kısayollar
 const [lay,setLay]=useState(()=>({focus:false,mode:"denge",split:.58,plan:true,guide:"",...(LS.get("crLayout",{})||{})}));const setL=p=>setLay(o=>{const n={...o,...p};LS.set("crLayout",n);return n});
 const [keys,setKeys]=useState(false);const workRef=useRef(null);const [mt,setMt]=useState("yaz");
 const toStudio=items=>{LS.set("pendingMedia",items.filter(m=>m.type==="image").slice(0,4));if(!items.some(m=>m.type==="image")){toast("Stüdyo önizlemesine şimdilik görseller gönderilebiliyor");return}toast("Stüdyo açılıyor · görselin gideceği öğeye dokun");go&&go("studio")};
 const dragSplit=e=>{const box=workRef.current;if(!box)return;e.preventDefault();const r=box.getBoundingClientRect();const mv=ev=>{const x=ev.clientX-r.left;setL({split:Math.max(.34,Math.min(.74,x/r.width)),mode:"ozel"})};const upf=()=>{removeEventListener("pointermove",mv);removeEventListener("pointerup",upf)};addEventListener("pointermove",mv);addEventListener("pointerup",upf)};
 const cols=lay.mode==="sahne"?"minmax(0,.9fr) 12px minmax(0,1.1fr)":lay.mode==="yazi"?"minmax(0,1.6fr) 12px minmax(300px,.8fr)":lay.mode==="ozel"?`minmax(0,${lay.split}fr) 12px minmax(300px,${(1-lay.split).toFixed(3)}fr)`:"minmax(0,1.35fr) 12px minmax(320px,1fr)";
 useEffect(()=>{if(!job)return;const t0=Date.now();const i=setInterval(()=>setSecs(Math.round((Date.now()-t0)/1000)),500);return()=>clearInterval(i)},[job]);
 const load=()=>u&&api("GET","/api/creator/posts").then(j=>{setPosts(j.posts);setHook(j.hook)}).catch(e=>setErr(e.message));
 useEffect(()=>{load()},[u?.id]);
 const need=()=>{if(!u){openAuth("Kreatör Stüdyosu'nu kullanmak için giriş yap.");return false}return true};
 const krKey=useRef(null);
 const krSess=(state)=>{const acct=u?.id||"guest";if(!topic.trim())return;if(!krKey.current)krKey.current="kr:"+Date.now().toString(36);const prev=sessList(acct).find(x=>x.key===krKey.current);
  sessPut(acct,{key:krKey.current,kind:"kreator",ws:{kind:"kreator",id:"kreator",label:"Kreatör"},name:prev?.named?prev.name:scShort(topic,46),topic,scene:scene.id,prompt:topic.slice(0,80),status:state,unread:state!=="running"&&document.hidden,note:state==="error"?"Üretilemedi":"",at:Date.now()})};
 useEffect(()=>{const take=()=>{const o=LS.get("crOpen",null);if(!o)return;resetDraft();LS.set("crOpen",null);if(o.topic)setTopic(o.topic);const sc=CR_SCENES.find(x=>x.id===o.scene);if(sc){setScene(sc);setPl(sc.pl)}krKey.current=o.key||null;setTab("icerik")};take();addEventListener("gm:cropen",take);return()=>removeEventListener("gm:cropen",take)},[]);
 const pick=s=>{if(busy)return;if((out||media.length)&&!confirm("Sahneyi değiştirirsen bu çalışmanın kaydedilmemiş metin ve medyaları temizlenir. Devam edilsin mi?"))return;resetDraft();setScene(s);LS.set("crScene",s.id);setPl(s.pl);setTab("icerik")};
 const togPl=p=>setPl(x=>x.includes(p)?x.filter(y=>y!==p):[...x,p]);
 const compose=async()=>{
  if(!active||busy||!ready||!pl.length||topic.trim().length<3||!need())return;
  const ticket=++generation.current,change=instruction.trim();
  setErr("");setBusy("compose");krSess("running");
  try{
   const j=await api("POST","/api/creator/compose",{...route,topic,platforms:pl,tone,brand,scene:scene.n,format:scene.fmt,goal:scene.goal,
    ...(out&&change?{revision:{request:change,previous:out}}:{})});
   if(!alive.current)return;
   if(j.credits!=null)auth.patch({credits:j.credits});
   if(ticket!==generation.current)return;
   if(out)remember(list=>[...list.slice(-9),{out,pl,topic,tone,change:change||"Yeniden üret"}]);
   revise("");setOut(j);setMt("yaz");krSess("done");
   track("preview_tool",{query:change?"creator-revision":"creator-compose"});
   toast("İçerik hazır · "+j.spent+" kredi");
   requestAnimationFrame(()=>{const nav=input.current?.closest(".creator")?.querySelector(".creator-nav");if(nav&&nav.getBoundingClientRect().top<0)nav.scrollIntoView({block:"start"})});
  }catch(e){if(ticket===generation.current){setErr(e.message);krSess("error")}}
  finally{if(alive.current&&ticket===generation.current)setBusy("")}
 };
 const poll=async(fn,done,ms=2500,max=240)=>{for(let k=0;k<max&&alive.current;k++){const j=await fn();if(done(j))return j;await wait(ms)}throw new Error("İşlem çok uzun sürdü, sonra tekrar dene")};
 const genMedia=async type=>{
  if(!need()||busy||!ready)return;
  if(type!=="image"){setTab("kurgu");setErr(window.GitmappOpenAIWorkspace.VIDEO_UNAVAILABLE);return}
  if(!imageCatalog.data?.available){setErr(imageCatalog.data?.error||"Görsel model listesinin yüklenmesini bekle.");return}
  const ticket=++generation.current;setErr("");setBusy("media");
  try{
   const generated=await api("POST","/api/media/openai-image",{provider:route.provider,model:window.GitmappOpenAIWorkspace.imageModel(imageModel,imageCatalog.data),prompt:out?.gorsel_istem||topic,aspect:scene.ar});
   if(!alive.current)return;
   if(generated.remainingCredits!=null)auth.patch({credits:generated.remainingCredits});
   if(ticket!==generation.current)return;
   const images=(generated.images||[]).filter(image=>image.data&&image.assetId);
   if(!images.length)throw new Error("Görsel kaydedilemedi. Yeniden deneyebilirsin.");
   setMedia(current=>[...current,...images.map(image=>({url:image.data,assetId:image.assetId,type:"image",src:"openai"}))]);
   toast("OpenAI görseli sahneye eklendi");if(innerWidth<=980)setMt("sahne");
  }catch(error){if(alive.current&&ticket===generation.current)setErr(error.message)}
  finally{if(alive.current&&ticket===generation.current){setBusy("");setJob(null)}}
 };
 const canva=async()=>{if(!need())return;if(!u.canva){setErr("Canva'yı Bağlantılar sayfasından bağla.");return}setErr("");try{const [w,h]=scene.cv.split("x").map(Number);const j=await api("POST","/api/media/canva/design",{width:w,height:h,title:(out?.baslik||topic||scene.n).slice(0,80)});setDesign(j);window.open(j.edit_url,"canva","width=1280,height=860")}catch(e){setErr(e.message)}};
 const canvaIn=async()=>{if(!design)return;setBusy("canva");setErr("");try{const j=await api("POST","/api/media/canva/export",{design_id:design.id});const r=await poll(()=>api("GET","/api/media/canva/export/"+j.id),r=>r.status!=="in_progress",2000,90);if(r.status!=="success"||!r.url)throw new Error("Canva dışa aktarma başarısız");setMedia(m=>[...m,{url:r.url,type:"image",src:"canva"}]);setDesign(null);toast("Canva tasarımı eklendi")}catch(e){setErr(e.message)}setBusy("")};
 const capOf=p=>{const c=out?.metinler?.[p]||"";const tags=(out?.etiketler||[]).join(" ");return c+(tags&&!c.includes("#")&&p!=="x"?"\n\n"+tags:"")};
 const setCap=(p,v)=>setOut(o=>({...o,metinler:{...o.metinler,[p]:v}}));
 const copy=t=>{navigator.clipboard?.writeText(t).then(()=>toast("Kopyalandı"),()=>toast("Kopyalanamadı"))};
 const share=async p=>{const text=capOf(p),url=media[0]?.url||"";const link=crShare(p,text,url);if(["instagram","tiktok","youtube"].includes(p)){copy(text);if(navigator.canShare&&media[0]){try{const b=await (await fetch(media[0].url)).blob();const f=new File([b],"gitmapp."+(media[0].type==="video"?"mp4":"png"),{type:b.type});if(navigator.canShare({files:[f]})){await navigator.share({files:[f],text});return}}catch{}}toast("Metin kopyalandı · "+CR_PL.find(x=>x[0]===p)[1]+" açılıyor, medyayı yükle ve yapıştır")}
  if(link)window.open(link,"_blank","noopener");else{copy(text);toast("Bu platform bağlantı ister; metin kopyalandı")}};
 const savePost=async(schedule)=>{if(!need()||!out)return;setBusy("save");setErr("");try{const body={title:out.baslik||topic.slice(0,60),platforms:pl,caption:out.kanca||"",captions:Object.fromEntries(pl.map(p=>[p,capOf(p)])),hashtags:out.etiketler||[],media:media.map(window.GitmappOpenAIWorkspace.mediaReference).filter(Boolean),scheduled_at:schedule&&when?new Date(when).toISOString():null};
  const j=editId?await api("PUT","/api/creator/posts/"+editId,body):await api("POST","/api/creator/posts",body);setEditId(j.post.id);toast(j.post.status==="planlandi"?"Planlandı · "+new Date(j.post.scheduled_at).toLocaleString("tr-TR",{dateStyle:"medium",timeStyle:"short"}):"Taslak kaydedildi");load()}catch(e){setErr(e.message)}setBusy("")};
 const openPost=async p=>{
  if(busy)return;resetDraft();const ticket=++generation.current;setBusy("load");
  try{
   const restored=await Promise.all((p.media||[]).map(item=>window.GitmappOpenAIWorkspace.hydrateMedia(item,api)));
   if(!alive.current||ticket!==generation.current)return;
   setTopic(p.title||p.caption||"Gönderi");setOut({baslik:p.title,kanca:p.caption,metinler:p.captions,etiketler:p.hashtags,video_senaryo:[],fikirler:[]});setPl(p.platforms);setMedia(restored);setEditId(p.id);setWhen(p.scheduled_at?new Date(new Date(p.scheduled_at).getTime()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,16):"");setTab("icerik");
  }catch(error){if(alive.current&&ticket===generation.current)setErr(error.message)}
  finally{if(alive.current&&ticket===generation.current)setBusy("")}
 };
 const sendNow=async p=>{try{const j=await api("POST","/api/creator/posts/"+p.id+"/send");toast(j.ok?"Otomasyona iletildi":"Gönderilemedi: "+(j.post?.result||""));load()}catch(e){toast(e.message)}};
 const delPost=async p=>{if(!confirm("“"+p.title+"” silinsin mi?"))return;await api("DELETE","/api/creator/posts/"+p.id).catch(e=>toast(e.message));load()};
 const replies=async()=>{if(!ready||!need())return;setBusy("rep");setErr("");try{const j=await api("POST","/api/creator/replies",{comments:cm,context:cmCtx,brand,...route});setRep(j);if(j.credits!=null)auth.patch({credits:j.credits})}catch(e){setErr(e.message)}setBusy("")};
 const saveHook=async e=>{e.preventDefault();if(!need())return;setBusy("hook");setErr("");try{const j=await api("PUT","/api/creator/hook",{url:hookUrl.trim()});setSecret(j.secret);setHook(j.host);setHookUrl("");toast(j.test.ok?"Webhook bağlandı · test isteği ulaştı":"Webhook kaydedildi ama test isteği yanıt vermedi ("+j.test.status+")")}catch(er){setErr(er.message)}setBusy("")};
 const st={plan:(posts||[]).filter(p=>p.status==="planlandi").length,sent:(posts||[]).filter(p=>p.status==="gonderildi").length,err:(posts||[]).filter(p=>p.status==="hata").length};
 const d0=new Date();d0.setHours(0,0,0,0);d0.setDate(d0.getDate()-((d0.getDay()+6)%7)+week*7);const days=Array.from({length:7},(_,i)=>new Date(d0.getTime()+i*864e5));
 const canMedia=!busy&&!!(out?.gorsel_istem||topic.trim());
 const KEYS=[["⌘/Ctrl + Enter","İçeriği üret"],["Alt + G","Görsel üret"],["Alt + V","Video yükle ve düzenle"],["Alt + C","Canva'da tasarla"],["Alt + O","Medyayı tam ekranda aç"],["Alt + F","Odak modu"],["Alt + P","Yayın planını göster/gizle"],["Alt + 1…6","Sekmeler"],["?","Bu listeyi aç/kapat"]];
 const TABS=[["sahne","Sahneler","grid"],["icerik","İçerik","sparkles"],["kurgu","Kurgu","scissors"],["takvim","Takvim","calendar"],["etkilesim","Etkileşim","chat"],["otomasyon","Otomasyon","automation"]];
 useEffect(()=>{const h=e=>{if(!active||anchor||document.querySelector(".gm-dot,dialog[open]"))return;const t=e.target,typing=/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)||t.isContentEditable;
  if((e.metaKey||e.ctrlKey)&&e.key==="Enter"&&t===input.current&&tab==="icerik"&&topic.trim().length>=3&&pl.length&&!busy){e.preventDefault();compose();return}
  if(typing||e.metaKey||e.ctrlKey)return;
  if(e.key==="?"){setKeys(x=>!x);return}
  if(!e.altKey)return;const k=e.code;
  if(k==="KeyF"){e.preventDefault();setL({focus:!lay.focus})}else if(k==="KeyG"&&canMedia){e.preventDefault();genMedia("image")}else if(k==="KeyV"){e.preventDefault();setTab("kurgu")}else if(k==="KeyC"){e.preventDefault();canva()}else if(k==="KeyO"&&media.length){e.preventDefault();openViewer(media,media.length-1,{app:media[media.length-1].src||"gitmapp",title:scene.n})}else if(k==="KeyP"){e.preventDefault();showStage(true);setMt("sahne");setL({plan:!expanded||!lay.plan})}else if(/^Digit[1-6]$/.test(k)){e.preventDefault();setTab(TABS[+k.slice(5)-1][0])}};
  addEventListener("keydown",h);return()=>removeEventListener("keydown",h)});
 const PlChip=({p,on,click})=>{const x=CR_PL.find(y=>y[0]===p);return html`<button type="button" class=${"cr-pl"+(on?" on":"")} style=${{"--c":x[2]}} onClick=${click} aria-pressed=${!!on}><${Icon} n=${x[3]} s=${14}/>${x[1]}</button>`};
 const expanded=!!(stage||out||media.length||job||mt==="sahne");
 return html`<div class=${"cr creator"+(lay.focus?" focus":"")+(expanded?" with-stage":"")} data-creator-tab=${tab}>
  <header class="creator-nav">
   <h1>Kreatör Stüdyosu</h1>
   <nav aria-label="Kreatör bölümleri">${TABS.map(([k,l,ic])=>html`<button type="button" key=${k} aria-pressed=${tab===k} onClick=${()=>{setTab(k);setAnchor(null);setMt("yaz")}}>${k==="icerik"?"Oluştur":l}</button>`)}</nav>
   <details class="creator-tools"><summary>Araçlar <${Icon} n="chevDown" s=${15}/></summary>
    <div><small>${st.plan} planlı · ${st.sent} gönderildi · ${st.err} hata · ${u?.credits??"—"} kredi</small>
     <button onClick=${e=>{e.target.closest("details").open=false;setBrandOpen(!brandOpen)}}>${brand.ad||"Marka profili"}</button>
     <button aria-pressed=${lay.focus} onClick=${()=>setL({focus:!lay.focus})}>Odak modu</button>
     ${tab==="icerik"&&html`<button onClick=${e=>{e.target.closest("details").open=false;showStage(true);setMt("sahne");setL({plan:true})}}>Yayın planı</button>
      ${[["denge","Dengeli"],["yazi","Geniş yazı"],["sahne","Geniş sahne"]].map(([k,l])=>html`<button key=${k} aria-pressed=${lay.mode===k} onClick=${()=>{showStage(true);setL({mode:k})}}>${l}</button>`)}`}
     <button aria-expanded=${keys} onClick=${()=>setKeys(!keys)}>Kısayollar</button>
    </div></details>
  </header>
  ${keys&&html`<div class="creator-keys"><button onClick=${()=>setKeys(false)}>Kapat</button>${KEYS.map(([k,d])=>html`<span key=${k}><kbd>${k}</kbd> ${d}</span>`)}</div>`}
  ${brandOpen&&html`<section class="cr-card cr-brand"><h3>Marka profili <small>Her üretimde yapay zekâya gider · bu cihazda saklanır</small></h3><div class="cr-form2">
   ${[["ad","Hesap / marka adı","@kahvedunyam"],["nis","Niş / konu","Üçüncü dalga kahve, ev barista"],["kitle","Hedef kitle","25-35 yaş, şehirli, kahve meraklısı"],["ton","Ses tonu","Samimi, esprili, bilgili"],["dil","Dil","Türkçe"],["emoji","Emoji kullanımı","Az ve yerinde"],["yasak","Kullanılmayacak kelimeler","ucuz, bedava"]].map(([k,l,ph])=>html`<label key=${k}>${l}<input class="in" value=${brand[k]||""} maxlength="200" placeholder=${ph} onInput=${e=>setBrand(b=>({...b,[k]:e.target.value}))}/></label>`)}</div></section>`}
  ${err&&html`<p class="cr-err" role="alert"><${Icon} n="alert" s=${15}/>${err}<button type="button" class="ib" aria-label="Kapat" onClick=${()=>setErr("")}><${Icon} n="x" s=${14}/></button></p>`}
  ${tab==="sahne"&&html`<section class="cr-scenes">${CR_SCENES.map(s=>html`<button type="button" key=${s.id} class=${"cr-scene"+(scene.id===s.id?" on":"")} style=${{"--t":s.tone}} onClick=${()=>pick(s)}>
    <div class="cr-frame" style=${{aspectRatio:s.ar.replace(":","/")}}><i class="cr-glow"></i><${Icon} n=${s.ic} s=${26}/><em>${s.ar}</em>${s.type==="video"&&html`<span class="cr-rec">● REC</span>`}</div>
    <b>${s.n}</b><small>${s.d}</small><span class="cr-pls">${s.pl.map(p=>html`<i key=${p} style=${{background:CR_PL.find(x=>x[0]===p)[2]}} title=${p}></i>`)}</span></button>`)}</section>`}
  ${tab==="icerik"&&expanded&&html`<div class="cr-mtab" role="tablist" aria-label="İçerik alanı">${[["yaz","pen","Yaz"],["sahne","camera","Sahne"+(media.length?" · "+media.length:"")]].map(([k,ic,l])=>html`<button type="button" role="tab" key=${k} aria-selected=${mt===k} class=${mt===k?"on":""} onClick=${()=>setMt(k)}><${Icon} n=${ic} s=${15}/>${l}</button>`)}</div>`}
  ${tab==="icerik"&&html`<div class=${"cr-work cr-main m-"+mt} ref=${workRef} style=${{gridTemplateColumns:cols}}>
   <section class="cr-compose">
    ${!expanded&&html`<div class="creator-lead"><span><${Icon} n="sparkles" s=${18}/> Yapay zekâ ile oluştur</span><h2>Bugün ne paylaşalım?</h2></div>`}
    ${out&&html`<div class="creator-result"><h2>${out.baslik||scene.n}</h2><button disabled=${!!busy} onClick=${()=>{resetDraft();setTopic("")}}>Yeni çalışma</button></div>
     <details class="creator-history"><summary>İlk fikir ve değişiklikler · ${versions.length+1}</summary><p>${topic}</p>
      ${versions.map((v,i)=>html`<div key=${i}><p>${v.change}</p><button disabled=${!!busy} onClick=${()=>{setOut(v.out);setTopic(v.topic);setPl(v.pl);setTone(v.tone);remember(versions.slice(0,i));revise("")}}>Öncesine dön</button></div>`)}</details>`}
    <div class="creator-input">
     <textarea aria-label=${out?"Değişiklik isteği":"İçerik fikri"} ref=${input} disabled=${!!busy} rows="3" maxlength=${out?900:1500} value=${out?instruction:topic} onInput=${e=>out?revise(e.target.value):setTopic(e.target.value)}
      placeholder=${out?"Neyi değiştirelim?":"Fikrini, ürününü ya da hedef kitleni anlat…"}></textarea>
     <div class="creator-controls">
      <button disabled=${!!busy} onClick=${()=>setTab("sahne")}><${Icon} n=${scene.ic} s=${16}/>${scene.n}</button>
      <details><summary>Kanallar · ${pl.length}</summary><div class="creator-channels">${CR_PL.map(([p])=>html`<${PlChip} key=${p} p=${p} on=${pl.includes(p)} click=${()=>!busy&&togPl(p)}/>`)}</div></details>
      <select aria-label="Anlatım tonu" disabled=${!!busy} value=${tone} onChange=${e=>setTone(e.target.value)}><option value="">Ton</option>${CR_TONES.map(t=>html`<option key=${t}>${t}</option>`)}</select>
     </div>
     <div class="creator-controls">
      <${ModelChoiceButton} auth=${auth} choice=${choice} catalog=${models.data} compact=${true} expanded=${!!anchor} open=${e=>setAnchor(e.currentTarget)} disabled=${!!busy}/>
      ${anchor&&html`<${ModelPicker} models=${models} auth=${auth} sel=${choice} setSel=${next=>modelPreference.set(next)} anchor=${anchor} close=${()=>setAnchor(null)} go=${go}/>`}
      <button class="creator-send" disabled=${!!busy||!ready||topic.trim().length<3||!pl.length} onClick=${compose}>${busy==="compose"?"Yazıyor…":out?instruction.trim()?"Düzenle":"Yeniden üret":"Oluştur"} <${Icon} n="arrowUp" s=${18}/></button>
     </div>
    </div>
    ${!pl.length&&html`<p role="alert">En az bir kanal seç.</p>`}
    ${!ready&&!!auth?.user?.admin&&html`<p role="status">${choice.reason||"Model seçimini kontrol et."}</p>`}
    ${out&&html`<div class="creator-quick">${["Daha kısa yaz","Girişi güçlendir","Üç alternatif öner"].map(t=>html`<button key=${t} disabled=${!!busy} onClick=${()=>{revise(t);input.current?.focus()}}>${t}</button>`)}</div>`}
    ${!expanded&&html`<div class="creator-ideas"><div><b>Bir örnekle başla</b><button onClick=${()=>{showStage(true);setMt("sahne")}}>Sahneyi aç ↗</button></div>
      <div>${examples.map(([id,name,img,text])=>html`<button key=${id} disabled=${!!busy} onClick=${()=>{pick(CR_SCENES.find(s=>s.id===id));setTopic(text);input.current?.focus()}}><img alt="" src=${img}/><span>${name} ↗</span></button>`)}</div></div>`}
    ${out&&html`<div class="cr-out">
     ${out.kanca&&html`<div class="cr-hook"><small>Kanca</small><b>${out.kanca}</b><button aria-label="Başlığı kopyala" type="button" class="cr-mini" onClick=${()=>copy(out.kanca)}><${Icon} n="copy" s=${13}/></button></div>`}
     ${pl.map(p=>{const x=CR_PL.find(y=>y[0]===p);const t=capOf(p);return html`<div class="cr-cap" key=${p} style=${{"--c":x[2]}}><div class="cr-cap-h"><${Icon} n=${x[3]} s=${14}/><b>${x[1]}</b><small class=${p==="x"&&t.length>280?"bad":""}>${t.length} karakter</small><button type="button" class="cr-mini" onClick=${()=>copy(t)}><${Icon} n="copy" s=${13}/>Kopyala</button><button type="button" class="cr-mini hot" onClick=${()=>share(p)}><${Icon} n="share" s=${13}/>Paylaş</button></div>
      <textarea disabled=${!!busy} aria-label="Gönderi metni" class="in" rows="4" value=${out.metinler?.[p]||""} onInput=${e=>setCap(p,e.target.value)}></textarea></div>`})}
     ${out.etiketler?.length>0&&html`<div class="cr-tags">${out.etiketler.map(t=>html`<span key=${t}>${t}</span>`)}<button type="button" class="cr-mini" onClick=${()=>copy(out.etiketler.join(" "))}>Tümünü kopyala</button></div>`}
     ${out.video_senaryo?.length>0&&html`<details class="cr-script" open=${scene.type==="video"}><summary><${Icon} n="video" s=${14}/>Video senaryosu · ${out.video_senaryo.length} sahne${out.muzik?" · 🎵 "+out.muzik:""}</summary><button type="button" class="btn s kg-to" onClick=${e=>{e.preventDefault();CR_KURGU.clips=[];setTab("kurgu")}}><${Icon} n="scissors" s=${14}/>Kurguda sahnele</button><ol>${out.video_senaryo.map((s,i)=>html`<li key=${i}><em>${s.sn} sn</em><span><b>${s.sahne}</b><small>${s.ses}</small></span></li>`)}</ol></details>`}
     <div class="cr-meta">${out.zaman&&html`<span><${Icon} n="clock" s=${13}/>${out.zaman}</span>`}${out.cta&&html`<span><${Icon} n="target" s=${13}/>${out.cta}</span>`}</div>
     ${out.fikirler?.length>0&&html`<div class="cr-ideas"><small>Sıradaki içerik fikirleri</small>${out.fikirler.map(f=>html`<button type="button" key=${f} onClick=${()=>{resetDraft();setTopic(f)}}>${f}</button>`)}</div>`}
    </div>`}
   </section>
   <div class="cr-split" role="separator" aria-orientation="vertical" aria-label="Alanları yeniden boyutlandır (sürükle ya da ← →)" tabindex="0" onPointerDown=${dragSplit} onDblClick=${()=>setL({mode:"denge"})} onKeyDown=${e=>{if(e.key==="ArrowLeft")setL({mode:"ozel",split:Math.max(.34,(lay.mode==="ozel"?lay.split:.58)-.03)});if(e.key==="ArrowRight")setL({mode:"ozel",split:Math.min(.74,(lay.mode==="ozel"?lay.split:.58)+.03)})}}><i></i></div>
   <aside class="cr-side">
    ${!out&&!media.length&&!job&&html`<button class="creator-collapse" onClick=${()=>{showStage(false);setMt("yaz")}}>Yazıya dön</button>`}
    <section class="cr-card cr-stage"><h3><${Icon} n="camera" s=${15}/>Sahne <small>${media.length} medya · ${scene.ar}</small><span class="cr-guides" role="group" aria-label="Sahne katmanları">${[["guvenli","Güvenli alan"],["izgara","Izgara"]].map(([k,l])=>html`<button type="button" key=${k} aria-pressed=${lay.guide===k} class=${lay.guide===k?"on":""} onClick=${()=>setL({guide:lay.guide===k?"":k})}>${l}</button>`)}${media.length>0&&html`<button type="button" aria-label="Tam ekran (Alt + O)" title="Tam ekran (Alt + O)" onClick=${()=>openViewer(media,media.length-1,{app:media[media.length-1].src||"gitmapp",title:scene.n})}><${Icon} n="expand" s=${13}/></button>`}</span></h3>
     <div class="cr-pv" role="group" aria-label="Görünüm">${[["","Sahne"],...pl.map(k=>[k,CR_PL.find(x=>x[0]===k)?.[1]||k])].map(([k,l])=>html`<button type="button" key=${k||"sahne"} aria-pressed=${(lay.pv||"")===k} class=${(lay.pv||"")===k?"on":""} onClick=${()=>setL({pv:k})}>${k?html`<span class="cr-pv-dot" style=${{background:CR_PL.find(x=>x[0]===k)?.[2]}}></span>`:html`<${Icon} n="camera" s=${12}/>`}${l}</button>`)}</div>
     ${lay.pv&&pl.includes(lay.pv)?html`<${PlatformPreview} p=${lay.pv} brand=${brand} text=${out?capOf(lay.pv):topic} media=${media} ar=${scene.ar} onOpen=${()=>media.length&&openViewer(media,media.length-1,{app:media[media.length-1].src||"gitmapp",title:scene.n})}/>`:html`<div class=${"cr-monitor"+(media.length?" has":"")} style=${{aspectRatio:scene.ar.replace(":","/")}} onClick=${e=>{if(media.length&&!e.target.closest("video"))openViewer(media,media.length-1,{app:media[media.length-1].src||"gitmapp",title:scene.n})}}>${lay.guide==="guvenli"&&html`<div class="cr-safe" aria-hidden="true"><i class="t"></i><i class="b"></i>${scene.ar==="9:16"&&html`<i class="r"></i>`}<em>Platform arayüzü bu alanları kaplar</em></div>`}${lay.guide==="izgara"&&html`<div class="cr-grid3" aria-hidden="true"></div>`}${media.length?(media[media.length-1].type==="video"?html`<video src=${media[media.length-1].url} controls playsinline muted loop></video>`:html`<img src=${media[media.length-1].url} alt="Üretilen görsel"/>`):job?html`<div class="cr-gen"><span class="cr-spin"></span><b>${job.type==="video"?"Video":"Görsel"} üretiliyor</b><small>${secs} sn · ${job.status||"sırada"}</small></div>`:html`<div class="creator-poster"><small>${brand.ad||scene.n}</small><strong>${out?.kanca||topic||"Fikrini yaz, sahnede gör."}</strong><small>Metin önizlemesi</small></div>`}<span class="cr-ar">${scene.ar}</span></div>`}
     ${media.length>1&&html`<div class="cr-thumbs">${media.map((m,i)=>html`<button type="button" key=${i} onClick=${()=>setMedia(x=>[...x.filter((_,k)=>k!==i),x[i]])}>${m.type==="video"?html`<${Icon} n="video" s=${16}/>`:html`<img src=${m.url} alt=""/>`}</button>`)}</div>`}
     ${out?.gorsel_istem&&html`<details class="cr-prompt"><summary>Görsel istemi</summary><textarea aria-label="Görsel istemi" class="in" rows="3" value=${out.gorsel_istem} onInput=${e=>setOut(o=>({...o,gorsel_istem:e.target.value}))}></textarea></details>`}
     ${!!auth?.user?.admin&&html`<${OpenAIImageChoice} catalog=${imageCatalog} model=${imageModel} setModel=${setImageModel} disabled=${!!busy}/>`}
     <div class="cr-actions"><button type="button" class="btn s" disabled=${!!busy||!imageCatalog.data?.available||!(out?.gorsel_istem||topic.trim())} onClick=${()=>genMedia("image")}><${Icon} n="image" s=${14}/>Görsel</button><button type="button" class="btn s" disabled=${!!busy} onClick=${()=>setTab("kurgu")}><${Icon} n="video" s=${14}/>Video yükle ve düzenle</button>
      ${design?html`<button type="button" class="btn g s" disabled=${busy==="canva"} onClick=${canvaIn}>${busy==="canva"?"Alınıyor…":"Canva'dan al"}</button>`:html`<button type="button" class="btn g s" onClick=${canva}><${Icon} n="palette" s=${14}/>Canva</button>`}</div>
     ${media.length>0&&html`<button type="button" class="cr-link" onClick=${()=>setMedia(m=>m.slice(0,-1))}>Son medyayı kaldır</button>`}
    </section>
    ${media.length>0&&html`<${AppPanel} id="kreator" used=${false} app=${media[media.length-1].src||"gitmapp"} title=${scene.n} items=${[...media].reverse()} note=${media.length+" medya · "+scene.ar} actions=${[["share","Paylaş",()=>mediaShare(media[media.length-1],toast)],["hammer","Stüdyo'ya gönder",()=>toStudio([...media].reverse())]]}/>`}
    ${lay.plan&&html`<section class="cr-card"><h3><${Icon} n="calendar" s=${15}/>Yayın planı</h3>
     <label class="cr-when">Paylaşım zamanı<input type="datetime-local" class="in" value=${when} onInput=${e=>setWhen(e.target.value)}/></label>
     <div class="cr-actions"><button type="button" class="btn g s" disabled=${!out||!!busy} onClick=${()=>savePost(false)}>Taslak</button><button type="button" class="btn s" disabled=${!out||!when||!!busy} onClick=${()=>savePost(true)}><${Icon} n="clock" s=${14}/>${editId?"Planı güncelle":"Planla"}</button></div>
     <p class="cr-note">${hook?html`Zamanı gelince <b>${hook}</b> otomasyonuna iletilir. Paylaşım sonucunu otomasyon ve sosyal hesabından doğrula.`:html`Otomatik paylaşım için <button type="button" class="cr-link" onClick=${()=>setTab("otomasyon")}>Otomasyon'u bağla</button>; bağlamazsan takvimde hatırlatıcı olarak durur.`}</p>
    </section>`}
   </aside></div>`}
  ${tab==="kurgu"&&html`<p class="cr-note" role="status">${window.GitmappOpenAIWorkspace.VIDEO_UNAVAILABLE}</p><${CrKurgu} provider=${route.provider} scene=${scene} out=${out} media=${media} setMedia=${setMedia} toast=${toast} auth=${auth} need=${need} go=${go}/>`}
  ${tab==="takvim"&&html`<section class="cr-card"><h3><${Icon} n="calendar" s=${15}/>İçerik takvimi<span class="cr-wk"><button type="button" class="ib" aria-label="Önceki hafta" onClick=${()=>setWeek(w=>w-1)}><${Icon} n="chevLeft" s=${16}/></button><button type="button" class="cr-link" onClick=${()=>setWeek(0)}>Bu hafta</button><button type="button" class="ib" aria-label="Sonraki hafta" onClick=${()=>setWeek(w=>w+1)}><${Icon} n="chevRight" s=${16}/></button></span></h3>
    <div class="cr-week">${days.map(d=>{const ps=(posts||[]).filter(p=>p.scheduled_at&&new Date(p.scheduled_at).toDateString()===d.toDateString());const today=d.toDateString()===new Date().toDateString();return html`<div key=${d.toISOString()} class=${"cr-day"+(today?" today":"")}><small>${d.toLocaleDateString("tr-TR",{weekday:"short"})}</small><b>${d.getDate()}</b>${ps.map(p=>html`<button type="button" key=${p.id} class="cr-chip" style=${{"--c":CR_ST[p.status]?.[1]}} onClick=${()=>openPost(p)} title=${p.title}><i></i>${new Date(p.scheduled_at).toLocaleTimeString("tr-TR",{hour:"2-digit",minute:"2-digit"})} ${p.title}</button>`)}</div>`})}</div>
    <div class="cr-list">${!u?html`<p class="cr-note">Takvimi görmek için giriş yap.</p>`:posts===null?html`<p class="cr-note">Yükleniyor…</p>`:!posts.length?html`<p class="cr-note">Henüz gönderi yok. Sahneler'den başla.</p>`:posts.map(p=>html`<div class="cr-post" key=${p.id}><span class="cr-st" style=${{"--c":CR_ST[p.status]?.[1]}}>${CR_ST[p.status]?.[0]||p.status}</span>
     <span class="cr-post-t"><b>${p.title}</b><small>${p.scheduled_at?new Date(p.scheduled_at).toLocaleString("tr-TR",{dateStyle:"medium",timeStyle:"short"}):"zaman yok"} · ${p.platforms.map(x=>CR_PL.find(y=>y[0]===x)?.[1]).join(", ")}${p.result?" · "+p.result:""}</small></span>
     <button type="button" class="cr-mini" onClick=${()=>openPost(p)}>Düzenle</button>${hook&&p.status!=="gonderildi"&&html`<button type="button" class="cr-mini hot" onClick=${()=>sendNow(p)}>Şimdi gönder</button>`}<button type="button" class="ib" aria-label="Sil" onClick=${()=>delPost(p)}><${Icon} n="trash" s=${15}/></button></div>`)}</div></section>`}
  ${tab==="etkilesim"&&html`<div class="cr-work"><section class="cr-card"><h3><${Icon} n="chat" s=${15}/>Yorum karşılama <small>Yorumları yapıştır; her satır bir yorum</small></h3>
    <input class="in" value=${cmCtx} maxlength="600" onInput=${e=>setCmCtx(e.target.value)} placeholder="Gönderi neyle ilgiliydi? Ör: yeni latte tarifi videosu" aria-label="Gönderi bağlamı"/>
    <textarea class="in" rows="8" value=${cm} onInput=${e=>setCm(e.target.value)} placeholder=${"Kaç gramlık paketiniz var?\nBu tarifi denedim bayıldım 😍\nSiparişim 5 gündür gelmedi\nTakip et takip edeyim"} aria-label="Yorumlar"></textarea>
    <button type="button" class="cr-go" disabled=${!ready||busy==="rep"||cm.trim().length<2} onClick=${replies}>${busy==="rep"?html`<span class="cr-spin"></span>Yanıtlar yazılıyor…`:html`<${Icon} n="wand" s=${16}/>Yanıtları hazırla`}</button></section>
   <section class="cr-card"><h3><${Icon} n="inbox" s=${15}/>Yanıt kutusu${rep&&html`<small>${rep.yanitlar.length} yanıt</small>`}${rep?.yanitlar?.some(r=>r.yanit)&&html`<button type="button" class="cr-mini" onClick=${()=>copy(rep.yanitlar.filter(r=>r.yanit).map(r=>"“"+r.yorum+"”\n→ "+r.yanit).join("\n\n"))}>Hepsini kopyala</button>`}</h3>
    ${rep?.ozet&&html`<p class="cr-sum"><${Icon} n="brain" s=${14}/>${rep.ozet}</p>`}
    ${rep?[...rep.yanitlar].sort((a,b)=>a.oncelik-b.oncelik).map(r=>html`<div key=${r.i} class=${"cr-rep "+r.duygu}><div class="cr-rep-h"><span class="cr-tag">${r.tur}</span>${r.oncelik===1&&html`<span class="cr-tag hot">öncelikli</span>`}<small>“${r.yorum}”</small></div>${r.yanit?html`<p>${r.yanit}</p><button type="button" class="cr-mini" onClick=${()=>copy(r.yanit)}><${Icon} n="copy" s=${13}/>Kopyala</button>`:html`<p class="cr-note">Yanıt önerilmiyor (${r.tur}); gizle ya da bildir.</p>`}${r.not&&html`<small class="cr-rep-n">Not: ${r.not}</small>`}</div>`):html`<p class="cr-note">Yapay zekâ her yorumu soru, övgü, şikâyet, satış, spam ya da nefret olarak ayırır; marka tonunda yanıt yazar, öncelikli olanları üste alır.</p>`}</section></div>`}
  ${tab==="otomasyon"&&html`<div class="cr-work"><section class="cr-card"><h3><${Icon} n="automation" s=${15}/>Otomatik paylaşım</h3>
    <ol class="cr-steps"><li><b>Make, Zapier ya da n8n'de</b> “Webhook ile tetikle” adımı olan bir senaryo aç.</li><li>Senaryoya Instagram, TikTok, YouTube, Facebook, LinkedIn ya da X paylaşım adımlarını ekle; metin için <code>captions.instagram</code> gibi alanları, medya için <code>media[0].url</code>'yi seç.</li><li>Webhook adresini aşağıya yapıştır. Planladığın gönderiler zamanı gelince oraya iletilir; sosyal platformdaki sonucu otomasyonunda kontrol et.</li></ol>
    ${hook?html`<p class="cr-ok"><${Icon} n="checkCircle" s=${15}/>Bağlı: <b>${hook}</b><button type="button" class="cr-link" onClick=${async()=>{await api("DELETE","/api/creator/hook").catch(()=>{});setHook(null);setSecret(null);toast("Webhook kaldırıldı")}}>Kaldır</button></p>`:""}
    <form class="cr-hookf" onSubmit=${saveHook}><input class="in" type="url" required value=${hookUrl} onInput=${e=>setHookUrl(e.target.value)} placeholder="https://hook.eu1.make.com/…" aria-label="Webhook adresi"/><button class="btn s" disabled=${busy==="hook"}>${hook?"Değiştir":"Bağla ve test et"}</button></form>
    ${secret&&html`<div class="cr-secret"><small>İmza anahtarı (yalnızca şimdi gösteriliyor). İsteklerin Gitmapp'ten geldiğini <code>X-Gitmapp-Signature</code> başlığıyla doğrulamak için sakla:</small><code>${secret}</code><button type="button" class="cr-mini" onClick=${()=>copy(secret)}>Kopyala</button></div>`}
    <p class="cr-note">Üretilen görsel bağlantısı bir saat geçerlidir; otomasyon bu süre içinde indirmelidir. Webhook yanıtı sosyal platformda yayımlandığını doğrulamaz.</p><p class="cr-note">Instagram ve TikTok doğrudan paylaşım için uygulama onayı ister; Gitmapp bu yüzden onaylı otomasyon araçlarını köprü olarak kullanır. Webhook adresi yalnızca herkese açık https olabilir.</p></section>
   <section class="cr-card"><h3><${Icon} n="code" s=${15}/>Gönderilen veri</h3><pre class="cr-pre">${JSON.stringify({event:"gitmapp.post",id:"…",title:"Yeni latte tarifi",platforms:["instagram","tiktok"],caption:"kanca",captions:{instagram:"…",tiktok:"…"},hashtags:["#kahve"],media:[{url:"https://…",type:"video"}],scheduled_at:"2026-12-01T16:30:00.000Z"},null,2)}</pre>
    <h3 style=${{marginTop:"14px"}}><${Icon} n="plug" s=${15}/>Bağlı araçlar</h3><div class="cr-tools">${[["Görsel Motoru","metin ve görsel",imageCatalog.data?.available],["Canva","tasarım",u?.canva],["Webhook","otomatik paylaşım",hook]].map(([n,d,on])=>html`<span key=${n} class=${on?"on":""}><i></i><b>${n}</b><small>${on?"bağlı":"bağlı değil"} · ${d}</small></span>`)}</div></section></div>`}
 </div>`}
function AppIntegrationsPage({toast,go,auth}){
 const [local,setSt]=useState(connState);const st={...local,akis:{on:!!auth.user?.akis}};const [tab,setTab]=useState("home");const [q,setQ]=useState("");const [sel,setSel]=useState(null);const [add,setAdd]=useState(false);const [custom,setCustom]=useState(null);
 useEffect(()=>{const h=()=>setSt(connState());addEventListener("gm:conns",h);return()=>removeEventListener("gm:conns",h)},[]);
 const save=n=>{const {akis,...local}=n;setSt(local);LS.set("conns",local);dispatchEvent(new Event("gm:conns"))};const on=c=>!!(st[c.id]&&st[c.id].on);const enabled=CONN.filter(on).length+Object.entries(st).filter(([k,v])=>/^(custom|mcp):/.test(k)&&v.on).length;
 const list=CONN.filter(c=>(!q||(c.n+c.d).toLocaleLowerCase("tr").includes(q.toLocaleLowerCase("tr")))&&(tab==="home"||tab==="all"||(tab==="on"?on(c):c.cat.includes(tab))));
 const customs=Object.entries(st).filter(([k,v])=>/^(custom|mcp):/.test(k)&&(tab==="all"||tab==="on"&&v.on)&&(!q||((v.name||"")+" "+(v.url||"")).toLocaleLowerCase("tr").includes(q.toLocaleLowerCase("tr"))));
 const card=c=>html`<${GalleryTile} key=${c.id} cls="ccard" title=${c.n} meta=${c.d} description=${c.how||c.d} tag=${on(c)?"Projeye eklenir":c.soon?"Yakında":""} art=${html`<${ConnectorArt} c=${c}/>`} action=${()=>setSel(c)}/>`;
 return html`<div class="explore gallery-page"><${CollectionNav} page="baglantilar" go=${go}/><${CollectionHero} title="Uygulama eklentileri" copy="Ödeme, randevu, mesajlaşma ve veri özelliklerini projene ekle. Buradaki ayarlar, servis hesabına erişim yetkisi vermez." image="plugins" caption="Eklenti ürün koleksiyonu"/><div class="conn gallery-connectors">
  <aside class="conn-side">
   ${[["home","home","Ana sayfa"],["all","grid","Tüm bağlantılar"],["on","check","Etkin",enabled]].map(([k,ic,l,b])=>html`<button key=${k} class=${"cs"+(tab===k?" on":"")} onClick=${()=>setTab(k)}><${Icon} n=${ic} s=${17}/><span>${l}</span>${b!=null?html`<em>${b}</em>`:""}</button>`)}
   <div class="cs-sep"></div>
   ${CONN_CATS.map(([k,ic,l])=>html`<button key=${k} class=${"cs"+(tab===k?" on":"")} onClick=${()=>setTab(k)}><${Icon} n=${ic} s=${17}/><span>${l}</span></button>`)}
   <div style=${{flex:1}}></div>
   <div style=${{position:"relative"}}>${add&&html`<div class="cs-menu glass">${[["custom","Özel bağlayıcı","Kendi API'ni çalışma alanına bağla"],["mcp","MCP sunucusu","Bir MCP sunucusunu Gitmapp ajanına bağla"],["reg","MCP kayıt defteri","MCP sunucuları dizini ekle"]].map(([k,t,d])=>html`<button key=${k} onClick=${()=>{setAdd(false);setCustom(k)}}><b>${t}</b><span>${d}</span></button>`)}</div>`}
    <button class="btn g" style=${{width:"100%"}} onClick=${()=>setAdd(!add)}><${Icon} n="plus" s=${15}/> Özel ekle</button></div>
  </aside>
  <div class="conn-main">
   <div class="conn-top"><${Icon} n="plug" s=${17}/><span class="crumb">Bağlantılar${tab!=="home"?html` <i>/</i> ${tab==="all"?"Tümü":tab==="on"?"Etkin":(CONN_CATS.find(x=>x[0]===tab)||[])[2]}`:""}</span><span style=${{flex:1}}></span><label class="conn-q"><${Icon} n="search" s=${15}/><input type="search" aria-label="Bağlantı ara" placeholder="Uygulamana bir şey bağla… (ör. WhatsApp, harita, ödeme)" value=${q} onInput=${e=>{setQ(e.target.value);if(tab==="home"&&e.target.value)setTab("all")}}/></label></div>
   ${tab==="home"&&!q?html`${CONN_CATS.map(([k,,l])=>html`<section key=${k} class="conn-sec"><h3><button type="button" onClick=${()=>setTab(k)}>${l} <${Icon} n="chevRight" s=${16}/></button></h3><div class="cgrid">${CONN.filter(c=>c.cat[0]===k).slice(0,6).map(card)}</div></section>`)}`
   :html`<div class="cgrid" style=${{marginTop:18}}>${list.map(card)}${tab==="on"||tab==="all"?customs.map(([k,v])=>html`<button class="ccard" key=${k} onClick=${()=>setCustom({edit:k,...v})}><span style=${{position:"relative"}}><span class="cicon" style=${{width:44,height:44,borderRadius:12}}><${Icon} n=${k.startsWith("mcp:")?"server":"plug"} s=${21}/></span>${v.on&&html`<i class="con-dot"></i>`}</span><div><b>${v.name} <em class="soon-tag" style=${{background:"#232323",color:"#c4c4bd"}}>${k.startsWith("mcp:")?"MCP":"Özel"}</em></b><span>${v.url}</span></div></button>`):""}${!list.length&&!customs.length?html`<div class="empty" style=${{gridColumn:"1/-1"}}>Sonuç yok</div>`:""}</div>`}
  </div>
  ${sel&&html`<${ConnSheet} auth=${auth} c=${sel} v=${st[sel.id]||{}} close=${()=>setSel(null)} onSave=${v=>{save({...st,[sel.id]:v});toast(v.on?sel.n+" uygulama ayarı kaydedildi":sel.n+" uygulama ayarı kapatıldı");setSel(null)}}/>`}
  ${custom&&html`<${CustomConn} kind=${custom.edit?(custom.kind||custom.edit.split(":")[0]):custom} v=${custom.edit?custom:null} close=${()=>setCustom(null)} onSave=${(k,v)=>{const n={...st};if(v)n[k]=v;else delete n[k];save(n);toast(v?"Kaydedildi":"Silindi");setCustom(null)}}/>`}
 </div></div>`;
}
function ConnSheet({auth,c,v,close,onSave}){const [cfg,setCfg]=useState(v.cfg||c.def||{});const ready=c.f.every(([k])=>String(cfg[k]??"").trim());
 const [gm,setGm]=useState(null),[gmErr,setGmErr]=useState("");
 const touched=useRef(false);
 useEffect(()=>{if(c.id==="gmai"&&API_ON&&LS.get("tok",null))api("GET","/api/gmai/settings").then(j=>{setGm(j);if(!touched.current)setCfg(x=>({...x,dailyCap:String(j.dailyCap),perIp:String(j.perIp)}))}).catch(()=>{})},[]);
 const save=async(on)=>{if(c.id==="akis"){try{await connectAkis(auth,on);onSave({on,cfg:{}})}catch(e){setGmErr(e.message)}return}if(c.id!=="gmai")return onSave({on,cfg});setGmErr("");try{if(!LS.get("tok",null))throw new Error("Gitmapp Yapay Zekâ'yı açmak için giriş yap.");await api("PUT","/api/gmai/settings",{on,dailyCap:+cfg.dailyCap,perIp:+cfg.perIp});onSave({on,cfg})}catch(e){setGmErr(e.message)}};
 const panel=useRef(null);
 useEffect(()=>{const el=panel.current;el.showModal();return ()=>el.close()},[]);
 return ReactDOM.createPortal(html`<dialog ref=${panel} class="connector-dialog" aria-label=${c.n+" bağlantısı"} onCancel=${e=>{e.preventDefault();close()}} onClick=${e=>{if(e.target===e.currentTarget)close()}}><div class="csheet">
  <div class="csh-h"><${ConnIcon} c=${c} s=${56}/><div style=${{flex:1}}><h2>${c.n}</h2><span>${c.d}</span></div><button class="ib" type="button" aria-label="Eklenti ayarını kapat" onClick=${close}><${Icon} n="x" s=${16}/></button></div>
  ${c.soon?html`<div class="csh-soon"><${Icon} n="clock" s=${16}/> Bu bağlantı hazırlanıyor. Açıldığında hesabına bildirim düşecek.</div>`:html`
  ${c.f.map(([k,l,ph])=>html`<label class="fl2" key=${k}><span>${l}</span><input class="in" placeholder=${ph} value=${cfg[k]||""} onInput=${e=>{touched.current=true;setCfg({...cfg,[k]:e.target.value})}}/></label>`)}
  ${c.how&&html`<div class="csh-how"><${Icon} n="help" s=${15}/><span>${c.how}</span></div>`}
  ${c.id!=="gmai"&&c.id!=="akis"&&html`<div class="csh-how" style=${{background:"rgba(228,255,61,.06)",borderColor:"rgba(228,255,61,.2)"}}><${Icon} n="sparkles" s=${15} c="#e4ff3d"/><span>Etkinleştirince Geliştir'de yapılan yeni uygulamalara ve değişikliklere yapay zekâ bu servisi kendisi ekler. Gizli anahtar (secret) girmeyin; buradaki bilgiler uygulamanın içinde görünür.</span></div>`}`}
  ${c.id==="gmai"&&gm&&html`<div class="csh-how gmai-use"><${Icon} n="chart" s=${15}/><span>Bugün: <b>${gm.today.calls}</b> istek · <b>${gm.today.credits}</b> / ${gm.dailyCap} kredi${gm.apps.length?" · son 7 gün: "+gm.apps.map(a=>(a.slug==="onizleme"?"önizleme":a.slug)+" "+a.credits+" kredi").join(", "):""}</span></div>`}
  ${gmErr&&html`<p class="csh-err" role="alert">${gmErr}</p>`}
  <div class="csh-f">${!c.soon&&html`<button class="btn" disabled=${!ready} onClick=${()=>save(true)}>${v.on?"Kaydet":"Etkinleştir"}</button>`}${v.on&&html`<button class="btn g" onClick=${()=>save(false)}>Devre dışı bırak</button>`}<button class="btn g" onClick=${close}>Kapat</button></div>
 </div></dialog>`,document.body)}
function CustomConn({kind,v,close,onSave}){const [f,setF]=useState(v||{name:"",url:"",desc:"",on:true});const ok=f.name.trim()&&/^https:\/\//.test(f.url);
 const T={custom:["Özel bağlayıcı","Uygulamanın çağıracağı herkese açık bir API ekle. Yapay zekâ bu API'yi fetch ile kullanır."],mcp:["MCP sunucusu","Şifreli token, canlı araç keşfi ve test destekli sunucu tarafı MCP bağlantısı için Bağlantılar ekranındaki “MCP Sunucuları” bölümünü kullanabilir ya da hızlı bir yerel referans ekleyebilirsin."],reg:["MCP kayıt defteri","Bir MCP sunucuları dizini (registry) adresi kaydet."]}[kind]||["Özel",""];
 const key=v&&v.edit?v.edit:(kind==="custom"?"custom:":"mcp:")+Date.now().toString(36);
 return html`<${UiDialog} close=${close} width="520px" label=${T[0]}><div class="adapter-dialog"><h2 style=${{marginTop:0}}>${T[0]}</h2><p class="sub">${T[1]}</p>
  <label class="fl2"><span>Ad</span><input class="in" value=${f.name} placeholder=${kind==="custom"?"Hava durumu API":"Canva / Şirket MCP"} onInput=${e=>setF({...f,name:e.target.value})}/></label>
  <label class="fl2"><span>Adres (https)</span><input class="in" value=${f.url} placeholder="https://api.ornek.com/v1" onInput=${e=>setF({...f,url:e.target.value})}/></label>
  ${(kind==="custom"||kind==="mcp")&&html`<label class="fl2"><span>Ne işe yarar? (yapay zekâ için)</span><textarea class="in" rows="3" value=${f.desc} placeholder=${kind==="mcp"?"Tasarım, görsel veya veri araçlarını Stüdyo akışında çağırır":"GET /weather?city=... şehir için sıcaklık döndürür"} onInput=${e=>setF({...f,desc:e.target.value})}></textarea></label>`}
  <div class="csh-how"><${Icon} n="lock" s=${15}/><span>Gizli API anahtarı veya Bearer token gerektiren MCP sunucularını Bağlantılar › MCP Sunucuları bölümünden şifreli olarak ekle.</span></div>
  <div style=${{display:"flex",gap:8,marginTop:14}}><button class="btn" disabled=${!ok} onClick=${()=>onSave(key,{kind,name:f.name.trim(),url:f.url.trim(),desc:f.desc||"",on:true})}>Kaydet</button>${v&&html`<button class="btn g" onClick=${()=>onSave(key,null)}>Sil</button>`}<button class="btn g" onClick=${close}>Vazgeç</button></div></div></${UiDialog}>`}
const activeIntegrations=user=>{const st=connState(user);return [...CONN.filter(c=>!c.soon&&st[c.id]&&st[c.id].on).map(c=>({id:c.id,cfg:st[c.id].cfg||{}})),...Object.entries(st).filter(([k,v])=>(k.startsWith("custom:")||k.startsWith("mcp:"))&&v&&v.on).map(([k,v])=>({id:k.startsWith("mcp:")?"mcp":"custom",cfg:{name:v.name,url:v.url,desc:v.desc}}))]};

// Projeler (Lovable benzeri ızgara)
const agoTR=s=>{if(!s)return"";const d=(Date.now()-new Date(String(s).replace(" ","T")+"Z").getTime())/864e5;return d<1/24?"az önce":d<1?Math.round(d*24)+" saat önce":d<30?Math.round(d)+" gün önce":new Date(String(s).replace(" ","T")+"Z").toLocaleDateString("tr-TR")};
function ProjThumb({a,w=380}){const s=w/1280;return a.url&&a.status==="published"?html`<div class="tpth" style=${{height:800*s}}><iframe title=${a.title} src=${a.url} loading="lazy" tabindex="-1" sandbox="allow-scripts allow-same-origin" style=${{width:1280,height:800,transform:"scale("+s+")"}}></iframe></div>`
 :html`<div class="pj-ph" style=${{height:800*s,background:"radial-gradient(circle at 30% 20%,"+(a.color||"#e4ff3d")+"55,transparent 60%),#121212"}}><${AppIcon2} emoji=${a.emoji} color=${a.color} size=${64}/><b>${a.title}</b><span>Taslak · önizleme için yayınla</span></div>`}
const projectSearchMatch=(item,query)=>!query.trim()||searchSector([item.title,item.name,item.sector,item.desc,item.description].filter(Boolean).join(" ")).includes(searchSector(query.trim()));
function ProjectsPage({newProject,openDraft,auth,openAuth,toast,openInStudio,openPublish,health,go,onTpl,page}){
 const [apps,setApps]=useState(null);const [top,setTop]=useState(null);const [tab,setTab]=useState("mine");const [q,setQ]=useState("");const [menu,setMenu]=useState(null);const [del,setDel]=useState(null);const [tdemo,setTdemo]=useState(null);
 const load=()=>api("GET","/api/apps").then(j=>setApps(j.apps)).catch(e=>{toast(e.message);setApps([])});
 useEffect(()=>{if(auth.user)load();else setApps([])},[auth.user&&auth.user.id]);
 useEffect(()=>{if(tab==="top"&&!top&&API_ON)api("GET","/api/store").then(j=>setTop(j.apps.slice().sort((a,b)=>(b.opens||0)-(a.opens||0)))).catch(()=>setTop([]))},[tab]);
 const owner=auth.user?.id||"guest",activeDraft=LS.get("studio:"+owner,null);
 const current=hasLocalDraft(owner,activeDraft)?[{id:activeDraft.draftId,title:activeDraft.title||"Adsız proje"}]:[];
 const drafts=[...current,...LS.get("localDrafts:"+owner,[]).filter(entry=>entry.id!==activeDraft?.draftId)];
 function resumeDraft(id){const draft=id===activeDraft?.draftId?activeDraft:LS.get("localDraft:"+studioScope(owner,{draftId:id}),null);if(draft)openDraft(draft)}
 const recent=LS.get("recent",[])||[];
 const edit=async (a,openDesign=false)=>{try{const j=await api("GET","/api/apps/"+a.id);const r=[a.id,...recent.filter(x=>x!==a.id)].slice(0,12);LS.set("recent",r);openInStudio(j.app,openDesign)}catch(e){toast(e.message)}};
 // v9.35 — silme: menü kapanır, açık onay penceresi sorar (eski "iki kez tıkla" masaüstünde menü kapandığı için çalışmıyordu)
 const rm=a=>{setMenu(null);setDel(a)};
 const [delBusy,setDelBusy]=useState(false);
 const confirmRm=async()=>{if(!del||delBusy)return;setDelBusy(true);try{await api("DELETE","/api/apps/"+del.id);toast("“"+del.title+"” silindi");setDel(null);load()}catch(e){toast(e.message)}finally{setDelBusy(false)}};
 useEffect(()=>{if(!menu)return;const out=e=>{if(!e.target.closest?.(".pj-menu,.pj-more"))setMenu(null)};const esc=e=>{if(e.key==="Escape")setMenu(null)};document.addEventListener("pointerdown",out);document.addEventListener("keydown",esc);return()=>{document.removeEventListener("pointerdown",out);document.removeEventListener("keydown",esc)}},[menu]);
 const mine=(apps||[]).filter(a=>projectSearchMatch(a,q));
 const templates=TEMPLATE_LIB.filter(t=>projectSearchMatch(t,q));
 const rows=tab==="mine"?mine:tab==="recent"?recent.map(id=>mine.find(a=>a.id===id)).filter(Boolean):tab==="top"?(top||[]).filter(a=>projectSearchMatch(a,q)):[];
 const card=(a,own)=>html`<div class="pj" key=${a.id||a.slug}>
   <button type="button" class="pj-img" aria-label=${a.title+" · Aç"} onClick=${()=>own?edit(a):go("app/"+a.slug)}><${ProjThumb} a=${a}/>${a.status==="published"||!own?html`<span class="pj-badges"><span class="pj-b">Yayında</span>${(a.opens||0)>0&&html`<span class="pj-b lemon"><${Icon} n="rocket" s=${12}/> ${fmt(a.opens)}</span>`}</span>`:""}</button>
   <div class="pj-m"><span class="avatar" style=${{width:34,height:34,fontSize:12}}>${(own?(auth.user.name||"?"):(a.author||"?")).split(" ").map(w=>w[0]).slice(0,2).join("").toUpperCase()}</span><div style=${{flex:1,minWidth:0}}><b>${a.title}</b><span>${own?"Düzenlendi "+agoTR(a.updated):a.author+" · "+fmt(a.opens||0)+" ziyaret"}</span></div>
   ${own&&html`<span style=${{position:"relative"}}><button type="button" class="ib pj-more" aria-label=${a.title+" proje işlemleri"} aria-expanded=${menu===a.id} onClick=${()=>setMenu(menu===a.id?null:a.id)}><${Icon} n="more" s=${16}/></button>${menu===a.id&&html`<div class="pj-menu glass" role="menu"><button onClick=${()=>edit(a)}><${Icon} n="hammer" s=${15}/> Geliştir'de aç</button><button onClick=${()=>edit(a,true)}><${Icon} n="layers" s=${15}/> Tasarımı düzenle</button><button onClick=${()=>openPublish(a)}><${Icon} n="rocket" s=${15}/> Yayınla / ayarlar</button>${a.url&&html`<button onClick=${()=>window.open(a.url,"_blank","noopener")}><${Icon} n="external" s=${15}/> Canlı adresi aç</button>`}${a.url&&html`<button onClick=${async()=>{try{await navigator.clipboard.writeText(a.url);toast("Adres kopyalandı")}catch(e){}}}><${Icon} n="link" s=${15}/> Adresi kopyala</button>`}<button class="dang" onClick=${()=>rm(a)}><${Icon} n="trash" s=${15}/> Sil</button></div>`}</span>`}</div></div>`;
 return html`<div class=${"explore"+(page?" pj-page":"")}>
  ${del&&html`<${UiDialog} label="Projeyi sil" width="420px" close=${()=>!delBusy&&setDel(null)}><div class="box" style=${{padding:20}}>
   <h2 style=${{margin:"0 0 8px",fontSize:18}}>“${del.title}” silinsin mi?</h2>
   <p style=${{margin:"0 0 16px",color:"var(--mut)",fontSize:14}}>Proje ve varsa yayındaki adresi kaldırılır. Bu işlem geri alınamaz.</p>
   <div style=${{display:"flex",gap:8,justifyContent:"flex-end"}}><button type="button" class="btn g s" disabled=${delBusy} onClick=${()=>setDel(null)}>Vazgeç</button><button type="button" class="btn s dang" disabled=${delBusy} onClick=${confirmRm}><${Icon} n="trash" s=${14}/> ${delBusy?"Siliniyor…":"Projeyi sil"}</button></div>
  </div><//>`}
  ${page&&html`<${VisualPageHero}
   eyebrow="Çalışma Alanım · Projeler"
   title="Projelerim"
   description="Oluşturduğun tüm uygulama, web sitesi ve oyunlar burada düzenli kartlar hâlinde durur. Devam etmek için bir projeye dokun veya yeni bir fikir başlat."
   scene="projects-hub"
   actions=${html`<button type="button" class="btn" onClick=${newProject}><${Icon} n="plus" s=${16}/> Yeni proje</button><button type="button" class="btn g" onClick=${()=>dispatchEvent(new CustomEvent("gm:gh",{detail:{url:"",auto:false}}))}><${Icon} n="github" s=${16}/> GitHub’dan içe aktar</button>`}
   steps=${[
    {title:"Projeyi seç veya başlat",desc:"Kayıtlı projelerini, yerel taslaklarını ya da hazır şablonları üst sekmelerden aç."},
    {title:"Stüdyo’da geliştir",desc:"Kartın üzerine tıklayınca canlı önizleme ve sohbetle düzenlemeye devam edersin."},
    {title:"Tek tıkla yayınla",desc:"Hazır olan projeni menüden canlı adrese çıkarıp bağlantıyı paylaş."}
   ]}
  />`}
  <div class="pj-shell">
   <div class="pj-bar"><label class="pj-q"><${Icon} n="search" s=${16}/><input type="search" aria-label="Seçili listede ara" placeholder="Bu listede ara" value=${q} onInput=${e=>setQ(e.target.value)}/></label>${[["mine","Projelerim"],["draft","Yerel taslaklar"],["recent","Son görüntülenenler"],["top","Bugün popüler"],["tpl","Gitmapp şablonları"]].map(([k,l])=>html`<button key=${k} class=${"pj-t"+(tab===k?" on":"")} aria-pressed=${tab===k} onClick=${()=>setTab(k)}>${l}</button>`)}<span style=${{flex:1}}></span><a class="pj-all" href="#" onClick=${e=>{e.preventDefault();go(tab==="tpl"?"sablonlar":"magaza")}}>Tümüne göz at <${Icon} n="arrowRight" s=${16}/></a></div>
   ${tab==="draft"?html`<div class="pj-grid"><button type="button" class="pj pj-new pj-draft-new" onClick=${newProject}><span><${Icon} n="plus" s=${20}/></span><div><b>Yeni proje</b><small>Yeni yerel taslak başlat</small></div></button>${drafts.filter(d=>projectSearchMatch(d,q)).map(d=>html`<button type="button" class="pj pj-draft" key=${d.id} onClick=${()=>resumeDraft(d.id)}><${CardVisual} kind="app" tag="Yerel Taslak"/><b>${d.title}</b><small>Stüdyo’da düzenlemeye devam et →</small></button>`)}</div>`:tab==="tpl"?html`${!templates.length&&html`<p class="empty" role="status">Bu aramayla şablon bulunamadı. Başka bir ad ya da sektör ara.</p>`}<div class="pj-grid">${templates.map(t=>html`<${TplCard} key=${t.id} t=${t} onDemo=${setTdemo} onUse=${onTpl}/>`)}</div>`
   :!auth.user&&tab!=="top"?html`<div class="ex-empty"><${BrandMark} s=${56}/><h3>Projelerini görmek için giriş yap</h3><p>Yaptığın uygulamalar, siteler ve oyunlar burada durur.</p><button class="btn" onClick=${()=>openAuth("Projelerinizi görmek için giriş yapın.")}>Giriş yap / Kayıt ol</button></div>`
   :(tab==="top"?top:apps)===null?html`<div class="pj-grid">${[1,2,3].map(i=>html`<div class="pj" key=${i}><div class="pj-img sk-b" style=${{height:230}}></div></div>`)}</div>`
   :!rows.length?html`<div class="ex-empty"><${BrandMark} s=${56}/><h3>${q.trim()?"Bu listede eşleşme bulunamadı":tab==="recent"?"Henüz açtığın proje yok":tab==="top"?"Bugün ziyaret yok":"İlk projeni oluştur"}</h3><p>Bir fikir yaz ya da hazır bir şablonla başla.</p><div style=${{display:"flex",gap:8}}><button class="btn" onClick=${newProject}><${Icon} n="plus" s=${15}/> Yeni proje</button><button class="btn g" onClick=${()=>setTab("tpl")}>Şablonlara bak</button></div></div>`
   :html`<div class="pj-grid">${tab==="mine"&&!q&&html`<button class="pj pj-new" onClick=${newProject}><span><${Icon} n="plus" s=${28}/></span><b>Yeni proje</b><small>Fikrini yaz, çizimini yükle ya da şablon seç</small></button>`}${tab==="mine"&&!q&&html`<button class="pj pj-new" onClick=${()=>dispatchEvent(new CustomEvent("gm:gh",{detail:{url:"",auto:false}}))}><span><${Icon} n="github" s=${28}/></span><b>GitHub Deposu & Plan Hattı</b><small>Depo seç, önizle, tasarım/geliştirme planla, Supabase veya masaüstüyle teslim et</small></button>`}${rows.map(a=>card(a,tab!=="top"))}</div>`}
  </div>
  ${tdemo&&html`<${TplDemo} t=${tdemo} close=${()=>setTdemo(null)} onUse=${t=>{setTdemo(null);onTpl(t)}}/>`}
 </div>`;
}

// Eylem merkezi
function ActionCenter({auth,go,toast,orders}){
 const [apps,setApps]=useState([]);useEffect(()=>{if(auth.user&&API_ON)api("GET","/api/apps").then(j=>setApps(j.apps)).catch(()=>{})},[auth.user&&auth.user.id]);
 const inbox=useRemoteData(auth.user?.id?"/api/automations":null,auth.user?.id,true);
 const [reading,setReading]=useState(false);
 const markRead=async id=>{
  if(reading||inbox.pending)return;
  setReading(true);
  try{await api("PATCH","/api/automations/messages/"+id,{});inbox.refresh()}
  catch(error){toast(error.message)}
  finally{setReading(false)}
 };
 const unread=(inbox.data?.messages||[]).filter(item=>!item.read_at).slice(0,5);
 const st=connState(auth.user);const items=[];
 if(!auth.user)items.push(["user","Hesabını oluştur","Projelerini kaydetmek, yayınlamak ve kredi kazanmak için ücretsiz hesap aç.","Giriş yap",()=>go("hesabim"),"lemon"]);
 if(auth.user&&!auth.user.admin&&!auth.user.unlimitedCredits&&(auth.user.credits??0)<10)items.push(["gem","Kredin azalıyor",`${auth.user.credits??0} kredin kaldı. Kredi yükleyebilir ya da kendi API anahtarını bağlayabilirsin.`,"Hesabım",()=>go("hesabim"),"warn"]);
 apps.filter(a=>a.status!=="published").slice(0,3).forEach(a=>items.push(["rocket",`“${a.title}” yayında değil`,"Taslak duruyor. Tek tıkla app.gitmapp.com adresinde yayına alabilirsin.","Projeler",()=>go("uygulamalarim")]));
 apps.filter(a=>a.status==="published"&&(a.opens||0)>0).slice(0,2).forEach(a=>items.push(["chart",`“${a.title}” ${fmt(a.opens)} kez açıldı`,`${fmt(a.downloads||0)} indirme. Mağazada listeleyerek daha çok kişiye ulaşabilirsin.`,"Aç",()=>go("app/"+a.slug)]));
 if(!Object.values(st).some(v=>v&&v.on))items.push(["plug","Uygulamalarına servis bağla","WhatsApp, harita, ödeme bağlantısı ya da bulut kayıt ekle; yapay zekâ kendisi yerleştirsin.","Bağlantılar",()=>go("baglantilar")]);
 (orders||[]).slice(0,2).forEach(o=>items.push(["inbox",`Talep ${o.id}: ${o.status}`,o.name||"Bize Yaptır talebin","Taleplerim",()=>go("siparislerim")]));
 items.push(["download",`Yeni sürüm: v${CHANGELOG[0].v}`,CHANGELOG[0].items[0].replace(/^\S+\s/,""),"Güncellemeler",()=>go("guncel")]);
 return html`<div class="explore" style=${{maxWidth:960}}>
  <${VisualPageHero}
   eyebrow="Bildirim & Kontrol Kutusu"
   title="Eylem Merkezi"
   description="Git8 otomasyon bildirimleri, yayında bekleyen taslakların, kredi durumu ve açık taleplerin tek ekranda öncelik sırasıyla görünür."
   scene="action-center"
   actions=${html`<button type="button" class="btn g s" onClick=${()=>go("otomasyon")}><${Icon} n="automation" s=${15}/> Git8 Kurallarını Yönet</button>`}
   steps=${[
    {title:"Öncelikli kartı gör",desc:"Yeni Git8 bildirimleri ve dikkat gerektiren proje durumları en üstte yer alır."},
    {title:"Tek dokunuşla harekete geç",desc:"Kartın sağındaki düğmeyle ilgili projeyi, yayını veya bağlantıyı hemen aç."},
    {title:"Okundu işaretleyip temizle",desc:"Tamamladığın Git8 bildirimlerini okundu yaparak listenin sade kalmasını sağla."}
   ]}
  />
  ${inbox.error&&html`<${LoadState} request=${inbox}/>`}
  ${!!unread.length&&html`<section class="action-flow" aria-labelledby="action-flow-title">
   <div class="flow-row"><h2 id="action-flow-title">Git8 bildirimleri</h2><button type="button" class="btn g s" onClick=${()=>go("otomasyon")}>Git8</button></div>
   <ul class="git8-list">${unread.map(item=>html`<li key=${item.id} class="ac-i lemon"><${Tile} n="bell" s=${38}/><div class="flow-action-text"><b>${item.project}</b><span>${item.message}</span></div><button type="button" class="btn g s" disabled=${reading||inbox.pending} aria-label=${"Okundu olarak işaretle · "+item.project+" · "+item.message} onClick=${()=>markRead(item.id)}>Okundu</button></li>`)}</ul>
  </section>`}
  <div class="ac">${items.map(([ic,t,d,b,fn,tone],i)=>html`<div class=${"ac-i "+(tone||"")} key=${i}><${Tile} n=${ic} s=${38}/><div style=${{flex:1}}><b>${t}</b><span>${d}</span></div><button class="btn g s" onClick=${fn}>${b}</button></div>`)}</div></div>`;
}
const AUTOMATION_EVENTS={created:"Proje ilk kez kaydedildiğinde",published:"Proje yayına geçtiğinde",data_saved:"Yayındaki Bulut Kayıt verisi değiştiğinde"};
const GIT8_TRIGGERS={
 created:{label:AUTOMATION_EVENTS.created,short:"İlk kayıt",icon:"folder"},
 published:{label:AUTOMATION_EVENTS.published,short:"Yayın",icon:"rocket"},
 data_saved:{label:AUTOMATION_EVENTS.data_saved,short:"Bulut Kayıt",icon:"db"}
};
const GIT8_PRESETS=[
 {name:"Yayın sonrası kontrol",description:"Canlıya çıkan projeler için son kontrolü hatırlatır.",event:"published",title_filter:"",message:"Canlı sayfayı aç ve yayın sonrası kontrolü tamamla."},
 {name:"Yeni proje takibi",description:"Hesaba eklenen projeler için ilk incelemeyi hatırlatır.",event:"created",title_filter:"",message:"Yeni projeyi aç ve ilk incelemeyi tamamla."}
];
const emptyGit8Rule={name:"",description:"",event:"created",title_filter:"",message:""};
const git8RuleName=rule=>rule.name||rule.message.slice(0,80);
const git8Date=new Intl.DateTimeFormat("tr-TR",{dateStyle:"short",timeStyle:"short"});
const git8Utc=value=>value.replace(" ","T")+"Z";
const git8FormatDate=value=>git8Date.format(new Date(git8Utc(value)));

function Git8Editor({editor,connected,busy,onSave,onClose}){
 const [draft,setDraft]=useState(()=>editor.draft);
 const [projectTitle,setProjectTitle]=useState("");
 const [preview,setPreview]=useState(null),[previewing,setPreviewing]=useState(false);
 const setField=(key,value)=>setDraft(current=>({...current,[key]:value}));
 const canSave=draft.name.trim()&&draft.message.trim()&&(connected||draft.event!=="data_saved");
 const previewKey=JSON.stringify([draft.event,draft.title_filter,draft.message,projectTitle]);
 const visiblePreview=preview?.key===previewKey?preview:null;
 const tryRule=async()=>{
  setPreviewing(true);setPreview(null);
  try{
   const result=await api("POST","/api/automations/preview",{...draft,projectTitle});
   setPreview({key:previewKey,result});
  }catch(error){setPreview({key:previewKey,error:error.message})}
  finally{setPreviewing(false)}
 };
 return html`<form class="git8-editor" aria-labelledby="git8-editor-title" onSubmit=${event=>{event.preventDefault();if(canSave)onSave(draft)}}>
  <header class="git8-panel-head">
   <h2 id="git8-editor-title">${editor.id?"Otomasyonu düzenle":"Yeni otomasyon"}</h2>
   <button type="button" class="ib" aria-label="Düzenleyiciyi kapat" onClick=${onClose} disabled=${busy}><${Icon} n="x" s=${18}/></button>
  </header>
  <div class="git8-map" role="group" aria-label="Akış özeti ve alan kısayolları">
   ${[["flow-trigger","1 · Tetikleyici",GIT8_TRIGGERS[draft.event]?.label||"Olay seç"],["flow-filter","2 · Proje",draft.title_filter?.trim()||"Tüm projeler"],["flow-message","3 · Bildirim",draft.message?.trim()||"Mesaj yaz"]].map(([id,label,value])=>html`<button key=${id} type="button" onClick=${e=>e.currentTarget.form.querySelector("#"+id)?.focus()}><b>${label}</b><span>${value}</span></button>`)}
  </div>
  <div class="git8-fields">
   <label>Otomasyon adı<input id="git8-rule-name" class="in" required maxlength="80" value=${draft.name} placeholder="Örneğin, yayın sonrası kontrol" onInput=${e=>setField("name",e.target.value)}/></label>
   <label>Açıklama <small>İsteğe bağlı</small><input class="in" maxlength="240" value=${draft.description} placeholder="Bu otomasyonu ne için kullanıyorsun?" onInput=${e=>setField("description",e.target.value)}/></label>
   <label>Ne zaman çalışsın?<select id="flow-trigger" class="in" value=${draft.event} onChange=${e=>setField("event",e.target.value)}>${Object.entries(GIT8_TRIGGERS).map(([key,trigger])=>html`<option key=${key} value=${key} disabled=${key==="data_saved"&&!connected}>${trigger.label}</option>`)}</select></label>
   ${draft.event==="data_saved"&&!connected&&html`<p class="sub">Bu tetikleyici için otomatik proje bağlantısını aç veya başka bir tetikleyici seç.</p>`}
   <label>Hangi projelerde? <small>İsteğe bağlı ad filtresi</small><input id="flow-filter" class="in" maxlength="80" value=${draft.title_filter} placeholder="Tüm projeler" onInput=${e=>setField("title_filter",e.target.value)}/></label>
   <label>Eylem merkezine hangi bildirim gitsin?<textarea id="flow-message" class="in" rows="2" required maxlength="240" placeholder="Örneğin, canlı sayfayı aç ve yayını kontrol et." value=${draft.message} onInput=${e=>setField("message",e.target.value)}></textarea></label>
  </div>
  <div class="git8-note"><${Icon} n="bell" s=${16}/><p>${draft.title_filter.trim()?html`Adında <b>“${draft.title_filter.trim()}”</b> geçen bir proje`:"Bir proje"} ${draft.event==="created"?"ilk kez kaydedildiğinde":draft.event==="published"?"yayına geçtiğinde":"yayındaki Bulut Kayıt verisi değiştiğinde"} Eylem merkezine ${draft.message.trim()?html`<b>“${draft.message.trim()}”</b>`:"yazdığın bildirim"} gider.</p></div>
  <details class="git8-preview">
   <summary>Örnek projeyle dene</summary>
   <p>Ad filtresini ve bildirim metnini kontrol et. Deneme Eylem merkezine bildirim göndermez.</p>
   <div class="git8-preview-controls"><input class="in" aria-label="Örnek proje adı" placeholder="Örnek proje adı" maxlength="80" value=${projectTitle} onInput=${e=>setProjectTitle(e.target.value)}/>
    <button type="button" class="btn g" disabled=${previewing||!draft.message.trim()||!projectTitle.trim()||(!connected&&draft.event==="data_saved")} onClick=${tryRule}>${previewing?"Deneniyor…":"Denemeyi çalıştır"}</button></div>
   <div aria-live="polite">${visiblePreview?.error?html`<p role="alert">${visiblePreview.error}</p>`:visiblePreview?.result&&html`<p class="git8-preview-result">${visiblePreview.result.matches?html`<strong>Eşleşti.</strong> ${visiblePreview.result.message}`:html`<strong>Eşleşmedi.</strong> Proje adı filtreye uymuyor.`}</p>`}</div>
  </details>
  <footer class="flow-actions"><button type="button" class="btn g" disabled=${busy} onClick=${onClose}>Vazgeç</button><button type="submit" class="btn git8-primary" disabled=${busy||!canSave}>${editor.id?"Değişiklikleri kaydet":"Otomasyonu kaydet"}</button></footer>
 </form>`;
}

function Automations({auth,apiOn,healthError,retry,openAuth,go,toast}){
 const request=useRemoteData(apiOn&&auth.user?"/api/automations":null,auth.user?.id,true);
 useEffect(()=>{const refresh=request.refresh;addEventListener("gm:akis-rule",refresh);return()=>removeEventListener("gm:akis-rule",refresh)},[auth.user?.id]);
 const [section,setSection]=useState("rules");
 const [editor,setEditor]=useState(null),[saving,setSaving]=useState(false),[error,setError]=useState("");
 const createButton=useRef(null),editorVersion=useRef(0);
 const busy=saving||request.pending;
 const save=async (method,suffix,body,success)=>{
  if(busy)return;
  setSaving(true);setError("");
  try{await api(method,"/api/automations"+suffix,body);success?.();request.refresh()}
  catch(error){setError(error.message)}
  finally{setSaving(false)}
 };
 const openEditor=(draft=emptyGit8Rule,id=null)=>{
  setError("");setSection("rules");setEditor({id,draft,key:++editorVersion.current});
  requestAnimationFrame(()=>document.querySelector("#git8-rule-name")?.focus());
 };
 const closeEditor=()=>{
  setEditor(null);setError("");
  requestAnimationFrame(()=>createButton.current?.focus());
 };
 const edit=rule=>openEditor({name:git8RuleName(rule),description:rule.description||"",event:rule.event,title_filter:rule.title_filter,message:rule.message},rule.id);
 const submit=draft=>save(editor.id?"PUT":"POST",editor.id?"/"+editor.id:"",draft,()=>{
  toast(editor.id?"Değişiklikler kaydedildi":"Otomasyon kaydedildi");closeEditor();
 });
 const {rules=[],messages=[]}=request.data||{};
 const connected=!!auth.user?.akis;
 const toggleConnection=async()=>{
  if(busy)return;
  setSaving(true);setError("");
  try{await connectAkis(auth,!connected)}
  catch(error){setError(error.message)}
  finally{setSaving(false)}
 };
 return html`<section class="explore project-flow">
  <${VisualPageHero}
   eyebrow="Git8 · Otomatik Proje Akışları"
   title="Git8 Otomasyon Merkezi"
   description="Projelerinde yeni kayıt, yayın veya veri değişikliği olduğunda senin yerine otomatik izler ve Eylem Merkezi’ne hazır hatırlatma bildirimi bırakır."
   scene="git8-flow"
   actions=${html`
    <${DotButton}/>
    ${request.data&&html`<button type="button" ref=${createButton} class="btn git8-primary" aria-disabled=${busy} onClick=${()=>{if(busy)return;if(!editor||editor.id){openEditor();return}setSection("rules");requestAnimationFrame(()=>document.querySelector("#git8-rule-name")?.focus())}}><${Icon} n="plus" s=${17}/> Yeni otomasyon</button>`}
    <button type="button" class="btn g" onClick=${()=>go("eylem")}><${Icon} n="bell" s=${15}/> Eylem Merkezi</button>
   `}
   steps=${[
    {title:"Olayı seç",desc:"İlk proje kaydı, canlı yayın ya da Bulut Kayıt veri değişimi tetikleyicisini belirle."},
    {title:"Kuralı ve mesajı yaz",desc:"İstersen belirli proje adıyla sınırla, Eylem Merkezi’ne gidecek notu tanımla."},
    {title:"Deneyip devreye al",desc:"Örnek projeyle eşleşmeyi kontrol et; kural artık arka planda kendiliğinden çalışsın."}
   ]}
   legend=${[
    {label:"Bulut Kayıt",text:"Yayındaki uygulamalarının kaydettiği form veya kayıt verileri.",color:"#60a5fa"},
    {label:"Eylem Merkezi",text:"Tüm otomasyon bildirimlerinin ve kontrol görevlerinin düştüğü kutu.",color:"#34d399"}
   ]}
  />
  ${!apiOn&&(healthError?html`<div class="box" role="alert">Git8 sunucusuna ulaşılamadı. <button type="button" class="btn g s" onClick=${retry}>Tekrar dene</button></div>`:html`<p class="box" role="status">Git8 yükleniyor…</p>`)}
  ${apiOn&&auth.phase==="checking"&&html`<p class="box" role="status">Oturum kontrol ediliyor…</p>`}
  ${apiOn&&auth.phase==="error"&&html`<div class="box" role="alert">Oturum kontrol edilemedi. <button type="button" class="btn g s" onClick=${auth.refresh}>Tekrar dene</button></div>`}
  ${apiOn&&!auth.user&&auth.phase==="ready"&&html`<div class="box"><p>Otomasyonların ve bildirim geçmişin hesabında saklanır.</p><button type="button" class="btn" onClick=${()=>openAuth("Git8’i kullanmak için giriş yap.")}>Giriş yap</button></div>`}
  ${apiOn&&auth.user&&!request.data&&html`<${LoadState} request=${request}/>`}
  ${error&&html`<p class="box" role="alert">${error}</p>`}
  ${request.data&&html`
   <nav class="git8-nav" aria-label="Git8 görünümleri">
    <button type="button" aria-pressed=${section==="rules"} onClick=${()=>setSection("rules")}><${Icon} n="list" s=${17}/> Otomasyonlar (${rules.length})</button>
    <button type="button" aria-pressed=${section==="history"} onClick=${()=>setSection("history")}><${Icon} n="clock" s=${17}/> Çalışma geçmişi (${messages.length})</button>
   </nav>
   <div class=${"git8-workspace"+(editor?" editing":"")} hidden=${section!=="rules"}>
    <div class="git8-overview">
     <section class="git8-setting gm-git8-bridge" aria-labelledby="flow-automatic">
      <div>
       <div class="gm-git8-flow-strip" aria-hidden="true">
        <span class="gm-git8-node is-trigger"><${Icon} n="folder" s=${12}/> Projelerin</span>
        <span class="gm-git8-arrow">→</span>
        <span class="gm-git8-node"><${Icon} n="automation" s=${12}/> Git8</span>
        <span class="gm-git8-arrow">→</span>
        <span class="gm-git8-node is-action"><${Icon} n="bell" s=${12}/> Eylem Merkezi</span>
       </div>
       <h2 id="flow-automatic">Otomatik proje bağlantısı</h2>
       <p>Açık olduğunda mevcut ve yeni projelerin yayına geçtiğinde otomatik bildirim alırsın; Bulut Kayıt tetikleyicisi de aktif olur.</p>
      </div>
      <button type="button" role="switch" class="git8-switch" aria-label="Otomatik proje bağlantısı" aria-checked=${connected} disabled=${busy} onClick=${toggleConnection}><span>${connected?"Açık":"Kapalı"}</span><i aria-hidden="true"></i></button>
     </section>
     ${rules.length?html`<ul class="git8-list git8-rules" aria-label="Otomasyonlar">${rules.map(rule=>html`<li key=${rule.id} class="git8-rule" data-editing=${editor?.id===rule.id}>
      <div class="git8-rule-main"><span class="git8-rule-icon"><${Icon} n=${GIT8_TRIGGERS[rule.event].icon} s=${19}/></span><div>
       <div class="git8-rule-title"><h2>${git8RuleName(rule)}</h2><span class=${"git8-state"+(rule.enabled&&(rule.event!=="data_saved"||connected)?" active":"")}>${!rule.enabled?"Duraklatıldı":rule.event==="data_saved"&&!connected?"Bağlantı kapalı":"Etkin"}</span></div>
       ${rule.description&&html`<p>${rule.description}</p>`}
       <div class="gm-git8-flow-strip" aria-label="Kural akışı">
        <span class="gm-git8-node is-trigger"><${Icon} n=${GIT8_TRIGGERS[rule.event].icon} s=${12}/> ${GIT8_TRIGGERS[rule.event].short}</span>
        <span class="gm-git8-arrow" aria-hidden="true">→</span>
        <span class="gm-git8-node">${rule.title_filter?"“"+rule.title_filter+"”":"Tüm projeler"}</span>
        <span class="gm-git8-arrow" aria-hidden="true">→</span>
        <span class="gm-git8-node is-action"><${Icon} n="bell" s=${12}/> Eylem Merkezi</span>
       </div>
       <small>${rule.last_run_at?"Son çalışma "+git8FormatDate(rule.last_run_at):"Henüz çalışmadı · olay gerçekleştiğinde otomatik tetiklenir"}</small>
      </div></div>
      <div class="flow-actions">
       <button type="button" class="btn g s" disabled=${busy} aria-label=${"Düzenle · "+git8RuleName(rule)} onClick=${()=>edit(rule)}>Düzenle</button>
       <button type="button" class="btn g s" disabled=${busy} aria-label=${(rule.enabled?"Duraklat":"Etkinleştir")+" · "+git8RuleName(rule)} onClick=${()=>save("PATCH","/"+rule.id,{enabled:!rule.enabled})}>${rule.enabled?"Duraklat":"Etkinleştir"}</button>
       <button type="button" class="ib" disabled=${busy} aria-label=${"Sil · "+git8RuleName(rule)} title="Otomasyonu sil" onClick=${()=>confirm("Bu otomasyon silinsin mi? Çalışma geçmişi saklanır.")&&save("DELETE","/"+rule.id,undefined,()=>{if(editor?.id===rule.id)closeEditor();toast("Otomasyon silindi")})}><${Icon} n="trash" s=${17}/></button>
      </div>
     </li>`)}</ul>`:html`<section class="git8-empty" aria-labelledby="git8-empty-title">
      <h2 id="git8-empty-title">İlk otomasyonunu oluştur</h2>
      <p>Hazır bir örnek seçerek başlayabilir ve kaydetmeden önce düzenleyebilirsin.</p>
      <div class="git8-presets">${GIT8_PRESETS.map(preset=>html`<button type="button" key=${preset.name} onClick=${()=>openEditor(preset)}><${Icon} n=${GIT8_TRIGGERS[preset.event].icon} s=${18}/><span><strong>${preset.name}</strong><small>${preset.description}</small></span><${Icon} n="chevRight" s=${16}/></button>`)}</div>
     </section>`}
    </div>
    ${editor&&html`<${Git8Editor} key=${editor.key} editor=${editor} connected=${connected} busy=${busy} onSave=${submit} onClose=${closeEditor}/>`}
   </div>
   ${section==="rules"&&!editor&&html`<details class="git8-wishes" open><summary>Gelecekte görmek istediğin tarifler · Öncelik oyla</summary><${AutomationWishes} toast=${toast}/></details>`}
   ${section==="history"&&html`<section class="git8-history" aria-labelledby="git8-history-title">
    <header class="flow-row"><h2 id="git8-history-title">Son çalışmalar</h2><div class="flow-actions"><button type="button" class="btn g s" disabled=${busy} onClick=${request.refresh}>Yenile</button><button type="button" class="btn g s" onClick=${()=>go("eylem")}>Eylem merkezini aç</button></div></header>
    ${messages.length?html`<ol class="git8-list">${messages.map(item=>html`<li key=${item.id} class="git8-history-row">
     <span class="git8-rule-icon"><${Icon} n="bell" s=${17}/></span>
     <div><strong>${item.source==="automatic"?"Otomatik yayın bildirimi":item.rule_name||"Otomasyon bildirimi"}</strong><p>${item.project} · ${item.message}</p></div>
     <div class="git8-history-time"><span>Bildirim gönderildi</span><time datetime=${git8Utc(item.created)}>${git8FormatDate(item.created)}</time></div>
    </li>`)}</ol>`:html`<div class="git8-empty"><h3>Henüz çalışma yok</h3><p>Bir proje olayı bildirim oluşturduğunda sonuç burada görünür.</p></div>`}
   </section>`}
  `}
 </section>`;
}

function AutomationWishes({toast}){const [w,setW]=useState(()=>LS.get("autoWish",[])||[]);
 const R=[
  ["calendar","Her sabah 09:00","Bugünkü randevuları WhatsApp’tan bana özetle","Takvim","WhatsApp Özeti","#34d399"],
  ["table","Yeni kayıt geldiğinde","Satırı Google E-Tablolar’a ekle ve e-posta at","Yeni Kayıt","E-Tablo + Mail","#60a5fa"],
  ["chart","Her pazartesi","Geçen haftanın ziyaret ve indirme raporunu gönder","Analitik","Haftalık Rapor","#a78bfa"],
  ["db","Her gece","Uygulama verilerinin otomatik yedeğini al","Veritabanı","Gece Yedeği","#22d3ee"],
  ["bell","Poliçe/abonelik bitmeden 30 gün önce","Müşteriye nazik yenileme hatırlatma mesajı gönder","Süre Takibi","Hatırlatma","#fbbf24"],
  ["sparkles","Yeni yorum geldiğinde","Yapay zekâ ile kibar bir yanıt taslağı hazırla","Yeni Yorum","AI Yanıt Taslağı","#fb7185"]
 ];
 return html`<div>
  <p class="sub" style=${{margin:"8px 0 4px"}}>Sıradaki sürümlerde önce hangisinin açılmasını istiyorsan işaretle. Seçimlerin bu cihazda saklanır.</p>
  <div class="gm-wish-grid">${R.map(([ic,t,d,fromLbl,toLbl,color],i)=>{
   const picked=w.includes(i);
   return html`<article class=${"gm-wish-card"+(picked?" is-picked":"")} key=${i} style=${{"--wish-c":color}}>
    <div class="gm-wish-visual" aria-hidden="true">
     <span class="gm-wish-pill"><span class="gm-wish-pill-badge"><${Icon} n=${ic} s=${15}/></span><span>${fromLbl}</span></span>
     <span class="gm-git8-arrow">→</span>
     <span class="gm-wish-pill"><span>${toLbl}</span></span>
    </div>
    <div class="gm-wish-body">
     <strong>${t}</strong>
     <p>${d}</p>
    </div>
    <footer class="gm-wish-foot">
     <small>${picked?"Öncelik listene eklendi":"Yakında · oy ver"}</small>
     <button type="button" class=${"chip"+(picked?" on":"")} aria-pressed=${picked} onClick=${()=>{const n=picked?w.filter(x=>x!==i):[...w,i];setW(n);LS.set("autoWish",n);toast(picked?"İşaret kaldırıldı":"Bu cihazda işaretlendi")}}>${picked?"✓ İşaretlendi":"İstiyorum"}</button>
    </footer>
   </article>`;
  })}</div>
 </div>`}

// Komut paleti (Ara · Ctrl/⌘+K)
function CommandPalette({close,go,openInStudio,onTpl,auth,sessions=[],openSession,sessName=r=>r.title||""}){
 const [q,setQ]=useState("");const [i,setI]=useState(0);const [apps,setApps]=useState([]);const [store,setStore]=useState([]);const ref=useRef(null),listRef=useRef(null);
 useEffect(()=>{ref.current&&ref.current.focus();if(API_ON){if(auth.user)api("GET","/api/apps").then(j=>setApps(j.apps)).catch(()=>{});api("GET","/api/store").then(j=>setStore(j.apps)).catch(()=>{})}},[]);
 const P=[["pro","gem","Gitmapp Pro · $199","Ömür boyu lisans ve Store sürümü"],["indir","download","Uygulamayı İndir","Android APK, iOS ve masaüstü PWA"],["ajanlar","gitmappAgent","Ajan Merkezi","Hizmet başına uzman ajanlar"],...(auth?.user?.admin?[["raporlar","file","Raporlar ve çıktılar","Ajan işleri, modeller, müdahaleler"]]:[["raporlar","file","Raporlar ve çıktılar","Ajan işleri ve özetler"]]),["core","shield","Core Agent · Siteler","Canlı site ve sunucu yönetimi"],["muhendis","code","Oracle ve SAP","Geliştirici atölyesi"],["bagdastiricilar","plug","Bağdaştırıcılar","Hesaplar ve API"],["studio","hammer","Yeni proje","Geliştir"],["uygulamalarim","folder","Projeler",""],["sablonlar","layers","Şablonlar",""],["temalar","palette","Temalar",""],["ui-kitler","grid","UI Kitler",""],["depo","box","Depo","Site görsellerini indir ve ayrıştır"],["beceriler","brain","Beceri Kütüphanesi","Sektörüne göre hazır uygulama becerileri"],["akademi","bookOpen","Akademi","Dersler, komutlar ve anlatımlı turlar"],["baglantilar","plug","Bağlantılar",""],["magaza","star","Keşfet",""],["eylem","bell","Eylem merkezi",""],["otomasyon","automation","Git8","Otomasyon kuralları"],...(auth?.user?.admin?[["modeller","cpu","Dil modelleri",""]]:[]),["hesabim","user","Hesabım",""],["guncel","download","Güncellemeler",""]];
 const SAHNE_CMDS=[["developer","code","Gitmapp Sahne: Geliştirici","Antigravity Plan → Kod → Denetmen akışı"],["assistant","bot","Gitmapp Sahne: Asistan Oluşturucu","Hazır AI asistan kurulum sihirbazı"],["playful","sparkles","Gitmapp Sahne: Eğlenceli Gitmapp","Oyunlar ve yaratıcı sahneler"]];
 const ql=q.toLocaleLowerCase("tr");const m=s=>!ql||String(s).toLocaleLowerCase("tr").includes(ql);
 const res=[...(openSession?[...sessions].sort((x,y)=>(y.at||0)-(x.at||0)).filter(r=>m(sessName(r)+" "+(r.prompt||"")+" "+(r.ws?.label||""))).slice(0,ql?8:5).map(r=>({g:"Geçmiş",ic:r.kind==="chat"?"msgSpark":"codeXml",t:sessName(r),s:[r.ws?.label||"Taslak",r.status==="running"?"sürüyor":"",nsAgo(r.at)].filter(Boolean).join(" · "),run:()=>openSession(r)})):[]),...SAHNE_CMDS.filter(x=>m(x[2]+" "+x[3])).map(x=>({g:"Gitmapp Sahne",ic:x[1],t:x[2],s:x[3],run:()=>{window.GitmappSahne?.setSahne?.(x[0],{sync:true,adoptAccent:true});go("ana")}})),...[...P,["__tasks","list","Arka plan görevleri","Çalışan ve biten işler"]].filter(p=>m(p[2])).map(p=>({g:"Sayfalar",ic:p[1],t:p[2],s:p[3],run:()=>p[0]==="__tasks"?tasksOpen():go(p[0])})),...apps.filter(a=>m(a.title)).slice(0,6).map(a=>({g:"Projelerin",ic:"folder",t:a.title,s:a.status==="published"?"Yayında":"Taslak",run:async()=>{const j=await api("GET","/api/apps/"+a.id);openInStudio(j.app)}})),...TEMPLATE_LIB.filter(t=>m(t.name+" "+t.sector)).map(t=>({g:"Şablonlar",ic:"layers",t:t.name,s:t.sector,run:()=>onTpl(t)})),...store.filter(a=>ql&&m(a.title)).slice(0,6).map(a=>({g:"Mağaza",ic:"apps",t:a.title,s:a.author,run:()=>go("app/"+a.slug)})),...(ghFind(q)?[{g:"GitHub",ic:"github",t:"Önizle: "+ghShort(ghFind(q)),s:"Geliştir ve Tasarım'a al",run:()=>dispatchEvent(new CustomEvent("gm:gh",{detail:{url:ghFind(q),auto:false}}))},{g:"GitHub",ic:"rocket",t:"Projeyi devral: "+ghShort(ghFind(q)),s:"Kontrol et ve canlıya al",run:()=>dispatchEvent(new CustomEvent("gm:gh",{detail:{url:ghFind(q),auto:true}}))}]:[]),...(ql?[{g:"Yapay zekâ",ic:"sparkles",t:"“"+q+"” için uygulama yap",s:"Geliştir'de başlat",run:()=>go("studio",{prompt:q})}]:[])];
 const selected=Math.max(0,Math.min(i,res.length-1));
 useEffect(()=>{if(i!==selected)setI(selected);listRef.current?.querySelector('[data-command-index="'+selected+'"]')?.scrollIntoView({block:"nearest"})},[selected,q,res.length]);
 const pick=r=>{if(!r)return;close();r.run()};
 const key=e=>{if(e.key==="ArrowDown"){e.preventDefault();setI(x=>Math.max(0,Math.min(res.length-1,x+1)))}else if(e.key==="ArrowUp"){e.preventDefault();setI(x=>Math.max(0,x-1))}else if(e.key==="Enter"){e.preventDefault();pick(res[selected])}else if(e.key==="Escape"){e.preventDefault();close()}};
 let lastG="";
 return html`<${UiDialog} label="Hızlı arama" width="680px" close=${close} className="cmdk-dialog"><div class="cmdk glass"><label class="cmdk-q"><${Icon} n="search" s=${18}/><input ref=${ref} role="combobox" aria-label="Hızlı arama" aria-autocomplete="list" aria-expanded="true" aria-controls="cmdk-results" aria-activedescendant=${res.length?"cmdk-option-"+selected:undefined} placeholder="Proje, şablon, sayfa ara ya da yapılacak bir şey yaz…" value=${q} onInput=${e=>{setQ(e.target.value);setI(0)}} onKeyDown=${key}/><button type="button" class="ib" aria-label="Aramayı kapat" onClick=${close}><${Icon} n="x" s=${16}/></button></label>
  <div class="cmdk-l" id="cmdk-results" ref=${listRef} role="listbox" aria-label="Arama sonuçları">${res.map((r,k)=>{const head=r.g!==lastG;lastG=r.g;return html`${head&&html`<div class="cmdk-g" role="presentation" aria-hidden="true" key=${"g"+k}>${r.g}</div>`}<button type="button" role="option" id=${"cmdk-option-"+k} data-command-index=${k} aria-selected=${k===selected} tabIndex="-1" key=${k} class=${"cmdk-r"+(k===selected?" on":"")} onMouseEnter=${()=>setI(k)} onClick=${()=>pick(r)}><${Icon} n=${r.ic} s=${16}/><b>${r.t}</b><span>${r.s}</span><span class="cmdk-r-badge">${r.g}</span>${k===selected&&html`<kbd>↵</kbd>`}</button>`})}${!res.length&&html`<div class="empty" style=${{border:0}}>Sonuç yok</div>`}</div><footer class="cmdk-foot" aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd> Gezin</span><span><kbd>↵</kbd> Aç</span><span><kbd>Esc</kbd> Kapat</span></footer></div></${UiDialog}>`;
}

// Görsel düzenleme: önizlemeye eklenen küçük betik (yalnızca önizlemede, kayda girmez)
function PickerDock({mode,onMode}){
 // Ekranın her yerine serbestçe sürüklenir; konum oran olarak hatırlanır, ok tuşlarıyla da taşınır.
 const [pos,setPos]=useState(()=>{const p=LS.get("pickerFreePos",null);if(p&&Number.isFinite(p.x)&&Number.isFinite(p.y))return p;const old=LS.get("pickerPos3",null);return old&&typeof old.y==="number"?{x:old.x?0.94:0.04,y:old.y}:{x:0.04,y:0.42}});
 const [open,setOpen]=useState(false),[drag,setDrag]=useState(false),[idle,setIdle]=useState(false);
 const dock=useRef(null),g=useRef(null),moved=useRef(false),timer=useRef(0),posRef=useRef(pos);posRef.current=pos;
 const xy=(p,el)=>{const W=el.offsetWidth||44,H=el.offsetHeight||44,m=10;return [m+Math.max(0,Math.min(1,p.x))*Math.max(0,innerWidth-W-2*m),m+Math.max(0,Math.min(1,p.y))*Math.max(0,innerHeight-H-2*m)]};
 const apply=()=>{const el=dock.current;if(!el||g.current)return;const [X,Y]=xy(posRef.current,el);el.style.transform="translate3d("+X+"px,"+Y+"px,0)"};
 useEffect(()=>{const el=dock.current;if(!el)return;el.style.transition="none";apply();requestAnimationFrame(()=>requestAnimationFrame(()=>{if(dock.current)dock.current.style.transition=""}));
  const ro=new ResizeObserver(apply);ro.observe(el);addEventListener("resize",apply);return()=>{ro.disconnect();removeEventListener("resize",apply)}},[]);
 useEffect(()=>{apply()},[pos,open]);
 const wake=()=>{setIdle(false);clearTimeout(timer.current);timer.current=setTimeout(()=>{if(!g.current){setIdle(true);setOpen(false)}},5000)};
 useEffect(()=>{wake();return()=>{clearTimeout(timer.current);if(g.current){g.current=null;window.GitmappGestures?.setGlobalDrag?.(false)}}},[]);
 const settle=p=>{const n={x:Math.max(0,Math.min(1,p.x)),y:Math.max(0,Math.min(1,p.y))};setPos(n);LS.set("pickerFreePos",n)};
 function begin(e){if((e.button!==0&&e.pointerType==="mouse")||e.isPrimary===false)return;const el=dock.current;const m=/translate3d\(([-\d.]+)px,\s*([-\d.]+)px/.exec(el.style.transform)||[0,10,120];
  g.current={x:e.clientX,y:e.clientY,ox:+m[1],oy:+m[2],id:e.pointerId};moved.current=false;try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}wake()}
 function move(e){const G=g.current;if(!G||e.pointerId!==G.id)return;const dx=e.clientX-G.x,dy=e.clientY-G.y;
  if(!moved.current&&Math.hypot(dx,dy)<4)return;if(!moved.current){moved.current=true;setDrag(true);setOpen(false);window.GitmappGestures?.setGlobalDrag?.(true)}
  const el=dock.current;const X=Math.max(8,Math.min(G.ox+dx,innerWidth-el.offsetWidth-8)),Y=Math.max(8,Math.min(G.oy+dy,innerHeight-el.offsetHeight-8));
  el.style.transform="translate3d("+X+"px,"+Y+"px,0)";G.lastX=X;G.lastY=Y}
 function end(){const G=g.current;if(!G)return;g.current=null;
  if(moved.current){window.GitmappGestures?.setGlobalDrag?.(false);const el=dock.current,m=10,W=el.offsetWidth||44,H=el.offsetHeight||44;
   const rx=((G.lastX??G.ox)-m)/Math.max(1,innerWidth-W-2*m),ry=((G.lastY??G.oy)-m)/Math.max(1,innerHeight-H-2*m);
   settle({x:rx,y:ry});setDrag(false);requestAnimationFrame(apply)}
  wake()}
 const nudge=e=>{const k=e.key;if(k==="Escape"){onMode(null);setOpen(false);return}
  if(!["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(k)||e.target!==dock.current.firstElementChild)return;e.preventDefault();const p=posRef.current;
  settle(k==="ArrowLeft"?{...p,x:p.x-0.06}:k==="ArrowRight"?{...p,x:p.x+0.06}:{...p,y:p.y+(k==="ArrowUp"?-0.06:0.06)});wake()};
 return html`<div class=${"picker-dock"+(drag?" drag":"")+(idle&&!open&&!mode?" idle":"")} ref=${dock} data-side=${pos.x>0.5?"r":"l"} data-mode=${mode||"browse"} onPointerEnter=${wake} onPointerMove=${()=>idle&&wake()} onFocus=${wake} onKeyDown=${nudge}>
  <button class="picker-handle" type="button" aria-label=${"Seçici araçları"+(mode==="text"?" · Metin":mode?" · Seçim":"")+" · sürükle ya da ok tuşlarıyla taşı"} aria-expanded=${open} title="Seçici: öğe seç, metin düzenle · Ekranın her yerine sürükle"
   onPointerDown=${begin} onPointerMove=${move} onPointerUp=${end} onPointerCancel=${end} onClick=${e=>{if(!moved.current||e.detail===0)setOpen(!open);moved.current=false}}><span class="ph-glow" aria-hidden="true"></span><${Icon} n=${mode==="text"?"type":mode?"cursor":"pointer"} s=${20}/></button>
  ${open&&html`<div class="picker-menu" role="group" aria-label="Önizleme araçları">${[["select","cursor","Seç"],["text","type","Metin"],[null,"pointer","Gezin"]].map(([key,ic,label])=>html`<button key=${label} aria-pressed=${mode===key} onClick=${()=>{onMode(key);wake()}}><${Icon} n=${ic} s=${14}/> ${label}</button>`)}</div>`}
 </div>`;
}

function previewPicker(nodePath,pickerContext,pulse){
 let mode=null,hover=null,current=null,editing=null;
 const sheet=document.createElement("style");sheet.textContent="[data-gms-hover]{outline:2px solid #6552ee!important;outline-offset:-2px;cursor:crosshair!important}[data-gms-selected]{outline:3px solid #6552ee!important;outline-offset:-3px}";document.head.append(sheet);
 function clear(){hover?.removeAttribute("data-gms-hover");current?.removeAttribute("data-gms-selected");hover=null;current=null}
 window.addEventListener("message",e=>{if(e.source===parent&&e.data?.gm==="picker-mode"){editing?.blur();clear();mode=e.data.mode}});
 window.addEventListener("pointerover",e=>{if(!mode)return;hover?.removeAttribute("data-gms-hover");hover=e.target.closest("svg")?.parentElement||e.target;hover?.setAttribute("data-gms-hover","")},true);
 window.addEventListener("click",e=>{
   if(!mode||e.target===editing)return;
   e.preventDefault();e.stopImmediatePropagation();
   const el=e.target.closest("svg")?.parentElement||e.target;
   if(!(el instanceof HTMLElement)||el===document.body)return;
   current?.removeAttribute("data-gms-selected");current=el;el.setAttribute("data-gms-selected","");pulse(el,"select");
   const path=nodePath(el);
   if(mode==="select"){
     const sel=pickerContext(path);
     parent.postMessage({gm:"select",sel,component:el.closest("form,article,section,nav,header,footer")?.querySelector("h1,h2,h3,legend")?.textContent?.slice(0,80),tag:el.localName,text:el.innerText.slice(0,120),html:el.outerHTML.slice(0,600)},"*");return;
   }
   if(el.children.length||!el.textContent.trim()||el.textContent.length>500){parent.postMessage({gm:"picker-tip"},"*");return}
   const old=el.textContent,attr=el.getAttribute("contenteditable");
   editing=el;el.contentEditable="plaintext-only";el.focus();
   function key(event){if(event.key==="Escape"){el.textContent=old;el.blur()}else if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();el.blur()}}
   el.addEventListener("keydown",key);
   el.addEventListener("blur",()=>{editing=null;el.removeEventListener("keydown",key);if(attr===null)el.removeAttribute("contenteditable");else el.setAttribute("contenteditable",attr);
     const now=el.innerText.slice(0,500);if(now!==old){el.textContent=old;parent.postMessage({gm:"text",path,old,now},"*")}
   },{once:true});
 },true);
}
const VE_SCRIPT='<script>('+previewPicker.toString()+')('+elementPath.toString()+','+pickerContext.toString()+','+interactionPulse.toString()+');<\/script>';
// Sahneye yerleştirme: görsel önizlemedeki bir öğenin üzerine sürüklenir ya da (dokunmatikte) dokunularak yerleştirilir.
// Hedef vurgulanır, bırakınca görsel anında yerinde gösterilir; kalıcı değişiklik ebeveyn pencerede onayla yapılır.
function stageDrop(){
 let over=null,place=false,label=null,undo=[];
 const st=document.createElement("style");st.textContent="[data-gm-drop]{outline:3px solid #d97757!important;outline-offset:-3px!important;box-shadow:0 0 0 9999px rgba(10,10,12,.28) inset;transition:outline-color .15s}.gm-drop-l{position:fixed;z-index:2147483647;pointer-events:none;padding:5px 10px;border-radius:99px;background:#d97757;color:#fff;font:600 12px/1.2 system-ui;box-shadow:0 6px 18px rgba(0,0,0,.35)}@keyframes gmPop{0%{transform:scale(.96);filter:brightness(1.25)}100%{transform:none;filter:none}}.gm-placed{animation:gmPop .45s cubic-bezier(.2,.8,.2,1)}";document.head.append(st);
 const bgOf=el=>{const m=/url\(["']?([^"')]+)["']?\)/.exec(getComputedStyle(el).backgroundImage||"");return m?m[1]:null};
 const isImageDrag=e=>{const types=[...(e?.dataTransfer?.types||[])];if(types.includes("text/gm-asset")||types.includes("application/x-gm-media"))return true;if(types.includes("Files")){const items=[...(e?.dataTransfer?.items||[])];return !items.length||items.some(i=>!i.type||/^image\//i.test(i.type))}return false};
 const cleanAlt=raw=>{const t=String(raw||"").replace(/\s+/g," ").trim();if(!t||/^(?:image|img|photo|picture|resim|g[öo]rsel|foto|banner|thumbnail|thumb|unnamed)$/i.test(t))return "";return t.slice(0,30)};
 function targetAt(x,y){let el=document.elementFromPoint(x,y);for(let i=0;el&&i<6;i++,el=el.parentElement){if(el.tagName==="IMG"||bgOf(el))return el;const im=el.querySelector&&el.querySelector("img");if(im&&el.getBoundingClientRect().height<480)return im}return document.elementFromPoint(x,y)}
 function show(el,x,y){if(!el){hide();return}if(over!==el){over?.removeAttribute("data-gm-drop");over=el;el?.setAttribute("data-gm-drop","")}if(!label){label=document.createElement("div");label.className="gm-drop-l";document.body.append(label)}const kind=el?.tagName==="IMG"?"Görseli değiştir":el&&bgOf(el)?"Arka planı değiştir":"Görsel olarak ekle";const altTxt=cleanAlt(el?.alt||el?.getAttribute?.("aria-label"));label.textContent=kind+(altTxt?" · "+altTxt:"");label.style.left=Math.min(Math.max(12,innerWidth-190),Math.max(12,x+14))+"px";label.style.top=Math.min(Math.max(12,innerHeight-88),Math.max(12,y-34))+"px"}
 function hide(){over?.removeAttribute("data-gm-drop");over=null;label?.remove();label=null}
 function cancelPlace(){hide();if(place){place=false;try{parent.postMessage({gm:"stage-place-cancel"},"*")}catch{}}}
 function info(el){const imgs=[...document.images];const src=el.tagName==="IMG"?el.getAttribute("src"):null;const bg=!src&&bgOf(el);const same=src?imgs.filter(i=>i.getAttribute("src")===src):[];return {tag:el.tagName.toLowerCase(),src,bg:bg||null,idx:src?same.indexOf(el):0,alt:cleanAlt(el.alt||el.getAttribute("aria-label")||el.textContent||"")}}
 function apply(el,url){undo.push({el,src:el.tagName==="IMG"?el.getAttribute("src"):null,bg:el.style.backgroundImage});if(el.tagName==="IMG"){el.removeAttribute("srcset");el.src=url;el.style.objectFit=el.style.objectFit||"cover"}else if(bgOf(el)){el.style.backgroundImage="url("+url+")";el.style.backgroundSize="cover"}else{const im=document.createElement("img");im.src=url;im.alt="";im.style.cssText="display:block;width:100%;max-height:320px;object-fit:cover;border-radius:12px;margin:8px 0";el.prepend(im);undo[undo.length-1].added=im}el.classList.remove("gm-placed");void el.offsetWidth;el.classList.add("gm-placed")}
 let pending=null;
 addEventListener("dragover",e=>{if(!isImageDrag(e))return;e.preventDefault();e.dataTransfer.dropEffect="copy";show(targetAt(e.clientX,e.clientY),e.clientX,e.clientY)},true);
 addEventListener("dragleave",e=>{if(!e.relatedTarget)hide()},true);
 addEventListener("dragend",()=>hide(),true);
 addEventListener("mouseleave",()=>{if(!place)hide()},true);
 addEventListener("blur",()=>cancelPlace(),true);
 document.addEventListener("visibilitychange",()=>{if(document.hidden)cancelPlace()});
 addEventListener("keydown",e=>{if(e.key==="Escape")cancelPlace()},true);
 addEventListener("drop",e=>{if(!isImageDrag(e))return;e.preventDefault();const el=targetAt(e.clientX,e.clientY);hide();if(!el)return;pending=el;const f=e.dataTransfer.files&&e.dataTransfer.files[0];parent.postMessage({gm:"stage-drop",asset:e.dataTransfer.getData("text/gm-asset")||null,file:f||null,target:info(el)},"*")},true);
 addEventListener("pointermove",e=>{if(place)show(targetAt(e.clientX,e.clientY),e.clientX,e.clientY)},true);
 addEventListener("click",e=>{if(!place)return;e.preventDefault();e.stopPropagation();const el=targetAt(e.clientX,e.clientY);hide();place=false;if(!el)return;pending=el;parent.postMessage({gm:"stage-drop",asset:"__place__",target:info(el)},"*")},true);
 addEventListener("message",e=>{if(e.source!==parent||!e.data)return;const d=e.data;if(d.gm==="stage-place"){place=!!d.on;if(!place)hide()}if(d.gm==="stage-apply"&&pending){apply(pending,d.url);pending=null}if(d.gm==="stage-undo"){const u=undo.pop();if(u){if(u.added)u.added.remove();else if(u.src!=null)u.el.setAttribute("src",u.src);else u.el.style.backgroundImage=u.bg}}});
}
const DROP_SCRIPT='<script>('+stageDrop.toString()+')();<\/script>';
/* ================= v4.2 — AKILLI YAZIM: hayalet öneri (Tab), hızlı ekler, istem iyileştirme ================= */
const GH_PHRASES=[
 "Kuaför salonum için müşterilerin hizmet, personel ve saat seçip randevu alabildiği, benim de günlük randevuları görüp iptal edebildiğim bir uygulama",
 "Kafem için kategorili, fiyatlı dijital QR menü; ürün arama ve masa numarasıyla sipariş notu bırakma olsun",
 "Restoranım için menü, online rezervasyon, galeri, yorumlar ve WhatsApp sipariş düğmesi olan bir web sitesi",
 "Emlak ofisim için filtrelenebilir ilan listesi, ilan detay galerisi, kredi hesaplama ve danışman iletişim formu olan bir web sitesi",
 "Satış ekibim için müşteri listesi, sürükle-bırak satış hunisi, görevler ve aylık satış grafikleri olan bir CRM",
 "Küçük dükkanım için ürün listesi, stok adedi, kritik stok uyarısı, giriş-çıkış hareketleri ve günlük satış kaydı olan stok takip uygulaması",
 "Faturalarımı oluşturup yazdırabildiğim, KDV ve vade takibi yapan, cari hesapları ve giderleri tutan ön muhasebe uygulaması",
 "Sigorta acentem için poliçeler, yenileme tarihleri, teklif hunisi ve hasar dosyalarını takip eden bir yönetim paneli",
 "Diş kliniğim için hasta kartları, randevu ajandası, hizmet ve ücret listesi olan bir klinik uygulaması",
 "Aylık gelir ve giderlerimi kategorilere göre girip grafiklerle görebileceğim kişisel bütçe uygulaması",
 "Ekibimin yapılacak, yapılıyor ve bitti sütunlarında görevleri sürükleyebildiği kanban görev panosu",
 "Genel kültür soruları soran, süre tutan, can hakkı ve skor tablosu olan eğlenceli bir bilgi yarışması oyunu",
 "Uzay gemisiyle meteorlardan kaçılan, güçlendirmeler toplanan, giderek hızlanan bir arcade oyunu",
 "Düğün davetiyesi sayfası: geri sayım, tarih ve yer bilgisi, harita ve katılım (LCV) formu",
 "Spor salonum için ders programı, üyelik paketleri, eğitmenler ve deneme dersi başvuru formu olan bir web sitesi",
 "Eczanem için nöbet bilgisi, ürün arama, reçete yükleme ve WhatsApp ile sipariş olan bir uygulama",
 "Yeni ürünüm için başlık, özellikler, fiyat paketleri, müşteri yorumları, SSS ve e-posta kayıt formu olan bir açılış sayfası",
 "Online kursum için ders listesi, ilerleme takibi, quizler ve sertifika sayfası olan bir eğitim uygulaması",
 "Ailem için ortak alışveriş listesi, görevler, takvim ve harcama takibi olan bir aile uygulaması",
 "Kendi portfolyom için projelerim, hakkımda, yeteneklerim ve iletişim formu olan şık bir kişisel web sitesi",
];
const GH_WORDS=["randevu","rezervasyon","uygulaması","uygulama","sitesi","müşteri","müşterilerin","yönetim","paneli","takip","stok","fatura","sipariş","menü","kategoriler","kategorili","ödeme","raporlar","grafikler","bildirim","hatırlatma","personel","hizmetler","galeri","iletişim","formu","yorumlar","fiyatlar","üyelik","giriş","kayıt","takvim","ajanda","filtreleme","arama","dashboard","oyunu","skor","seviye","kuaför","restoran","klinik","emlak","sigorta","muhasebe","eczane","otel","okul","kurs","mağaza","butik","kafe","pastane","veteriner","avukat","mimarlık","fotoğrafçı","organizasyon"];
const GH_SECTOR_TAIL={guzellik:" için randevu, hizmet ve fiyat listesi, personel seçimi ve hatırlatma olsun",yemek:" için kategorili menü, sepet, WhatsApp sipariş ve masa rezervasyonu olsun",saglik:" için hasta kartları, randevu ajandası ve hizmet listesi olsun",spor:" için ders programı, üyelik paketleri ve ilerleme takibi olsun",finans:" için gelir-gider kaydı, kategoriler ve aylık grafikler olsun",is:" için müşteri listesi, görevler, raporlar ve yönetici paneli olsun",egitim:" için ders listesi, ilerleme takibi ve quizler olsun",eticaret:" için ürün kataloğu, sepet, ödeme bağlantısı ve sipariş takibi olsun",oyun:" ; skor tablosu, artan zorluk, dokunmatik kontroller ve ses olsun",etkinlik:" için geri sayım, program, harita ve katılım formu olsun",emlak:" için filtreli ilanlar, ilan detay galerisi ve danışman formu olsun",teknoloji:" için kullanıcı profilleri, paylaşımlar ve bildirimler olsun"};
const trl=s=>String(s||"").toLocaleLowerCase("tr");
function ghostFor(v,kind){
 if(!v||v.length<3||v.startsWith("/")||v.length>400)return "";
 const lv=trl(v);
 for(const p of GH_PHRASES){if(trl(p).startsWith(lv)&&p.length>v.length)return p.slice(v.length)}
 const m=v.match(/(\S+)$/);
 if(m&&m[1].length>=3){const w=trl(m[1]);const hit=GH_WORDS.find(x=>x.startsWith(w)&&x.length>w.length);if(hit)return hit.slice(w.length)}
 if(/\s$/.test(v)&&v.trim().length>=10&&!/olsun\.?\s*$/i.test(v)){const sec=detectSector(v,kind);if(sec&&GH_SECTOR_TAIL[sec])return GH_SECTOR_TAIL[sec].trimStart()}
 return "";
}
const GH_EDIT=["Renkleri daha modern ve uyumlu yap","Ana sayfaya özet istatistik kartları ekle","Menüyü sadeleştir, mobilde alttan açılsın","Yazıları büyüt ve okunaklı yap","Koyu tema ekle, açık/koyu geçişi olsun","Düğmeleri daha belirgin yap","Boş ekranlara örnek veriler ekle","Formlara doğrulama ve hata mesajları ekle","Listeye arama ve filtre ekle","Giriş ve kayıt ekranı ekle","Animasyonları yumuşat ve geçişleri hızlandır","Mobil görünümü düzelt, taşmaları gider","Ayarlar ekranı ekle","Kaldığın yerden devam et","Hataları bul ve düzelt"];
function ghRemember(t){t=String(t||"").trim();if(t.length<8||t.length>300||t.startsWith("/"))return;const h=LS.get("ghHist",[])||[];LS.set("ghHist",[t,...h.filter(x=>x!==t)].slice(0,40))}
function ghostSmart(v,kind,edit){if(!v||v.length<2||v.startsWith("/")||v.length>400)return "";const lv=trl(v);
 if(v.length>=3)for(const p of LS.get("ghHist",[])||[])if(p.length>v.length&&trl(p).startsWith(lv))return p.slice(v.length);
 if(edit&&v.length>=2&&!/\s{2}$/.test(v))for(const p of GH_EDIT)if(p.length>v.length&&trl(p).startsWith(lv))return p.slice(v.length);
 const g=ghostFor(v,kind);return g&&!/\s/.test(g)&&g.length<3?"":g}
function GhostTA({value,set,onKeyDown,className,kind,edit,complete=true,...rest}){
 const field=useRef(null);
 const [off,setOff]=useState(null);const [atEnd,setAtEnd]=useState(true);
 React.useLayoutEffect(()=>{const el=field.current;if(!el)return;if(window.GitmappAutoSizeTextarea){window.GitmappAutoSizeTextarea(el,150);return}el.style.height="auto";el.style.height=Math.min(el.scrollHeight,150)+"px"},[value]);
 const raw=!complete||off===value?"":ghostSmart(value,kind,edit);const sug=atEnd?raw:"";
 const take=n=>{set(value+(n==null?sug:sug.slice(0,n)))};
 const word=()=>{const m=sug.match(/^\s*\S+\s?/);return m?m[0].length:sug.length};
 return html`<div class="ghw">
  <textarea ...${rest} aria-label=${rest["aria-label"]||(edit?"Değişiklik isteği":"Mesaj")} ref=${field} class=${className} value=${value} onInput=${e=>{set(e.target.value);setAtEnd(e.target.selectionStart===e.target.value.length)}} onSelect=${e=>setAtEnd(e.target.selectionStart===e.target.value.length&&e.target.selectionEnd===e.target.value.length)} onKeyDown=${e=>{
   if(sug&&e.key==="Tab"&&!e.shiftKey){e.preventDefault();take();return}
   if(sug&&e.key==="ArrowRight"&&(e.altKey||e.ctrlKey||e.metaKey)&&e.target.selectionStart===value.length){e.preventDefault();take(word());return}
   if(sug&&e.key==="ArrowRight"&&e.target.selectionStart===value.length){e.preventDefault();take();return}
   if(sug&&e.key==="Escape"){e.preventDefault();e.stopPropagation();setOff(value);return}
   onKeyDown&&onKeyDown(e)}}></textarea>
  ${sug&&!rest.disabled&&html`<button type="button" class="gh-completion" aria-label=${"Öneriyi tamamla: "+sug} title=${sug} onClick=${()=>{take();field.current?.focus()}}><${Icon} n="sparkles" s=${14}/><span class="gh-s">${sug}</span><kbd aria-hidden="true">Tab</kbd></button>`}</div>`;
}
// Hızlı ekler (Lovable / Emergent tarzı tek dokunuşla istem zenginleştirme)
const QUICK_ADD={app:[["user","Giriş sistemi","kullanıcı girişi ve kayıt ekranı"],["grid","Yönetici paneli","yönetici için ayrı bir panel"],["chart","Grafikler","özet istatistik kartları ve grafikler"],["bell","Hatırlatmalar","hatırlatma ve bildirimler"],["chat","WhatsApp","WhatsApp ile iletişim düğmesi"],["moon","Koyu tema","açık/koyu tema geçişi"],["globe","Çok dilli","Türkçe ve İngilizce dil seçeneği"]],
 site:[["star","Yorumlar","müşteri yorumları bölümü"],["help","SSS","sık sorulan sorular bölümü"],["mapPin","Harita","harita ve yol tarifi"],["chat","WhatsApp","sabit WhatsApp düğmesi"],["file","İletişim formu","iletişim formu"],["globe","Çok dilli","Türkçe ve İngilizce dil seçeneği"],["search","SEO","anlamlı başlıklar ve SEO meta etiketleri"]],
 game:[["star","Skor tablosu","en yüksek skor tablosu"],["zap","Güçlendirmeler","güçlendirmeler ve bonuslar"],["layers","Seviyeler","artan zorlukta seviyeler"],["mic","Ses efektleri","ses efektleri ve sessiz düğmesi"],["phone","Dokunmatik","mobil dokunmatik kontroller"]]};
function addTo(v,t){v=v.trim().replace(/[.,;]+$/,"");if(!v)return t.charAt(0).toLocaleUpperCase("tr")+t.slice(1);return /olsun$/i.test(v)?v+", "+t+" da olsun":v+"; "+t+" olsun"}
function enhancePrompt(v,kind){const sec=detectSector(v,kind);const s=sectorById(sec);const k={app:"uygulama",site:"web sitesi",game:"oyun"}[kind]||"uygulama";
 const parts=[v.trim().replace(/[.]+$/,"")+"."];
 parts.push("Hedef: "+(s?s.l+" alanında çalışan bir işletme için":"günlük kullanım için")+" sade, hızlı ve mobil uyumlu bir "+k+".");
 if(kind==="game")parts.push("Oynanış: başlat ekranı, net kurallar, artan zorluk, skor ve en yüksek skor, duraklat/yeniden başla, dokunmatik ve klavye kontrolleri, ses kapatma.");
 else if(kind==="site")parts.push("Bölümler: etkileyici açılış (hero), hizmetler/özellikler, neden biz, müşteri yorumları, SSS, iletişim formu ve alt bilgi; SEO başlık ve açıklaması.");
 else parts.push("Ekranlar: ana sayfa özeti, liste + arama/filtre, ayrıntı ekranı, ekleme/düzenleme formu ve ayarlar; veriler cihazda saklansın, boş ekran olmasın, örnek verilerle başlasın.");
 parts.push("Tasarım: modern, ferah, tutarlı renkler, yumuşak köşeler, okunaklı tipografi ve küçük geçiş animasyonları. Tüm metinler Türkçe.");
 return parts.join("\n")}

/* ================= v4.1 — ANA SAYFA (Lovable akışı) ve GİRİŞ EKRANI ================= */
/* ================= v5.67 — İLK ADIMLAR REHBERİ =================
   Yeni kullanıcıya üç adımı gösterir: fikrini yaz → önizlemede dene → yayınla.
   Her adım gerçekten yapıldığında kendiliğinden işaretlenir; hepsi bitince ya da kapatılınca gizlenir. */
const ONB={
 get:()=>LS.get("onb",{})||{},
 mark(k){const o=ONB.get();if(o[k])return;o[k]=Date.now();LS.set("onb",o);dispatchEvent(new Event("gm:onb"))},
 done:o=>!!(o.yaz&&o.onizle&&o.yayin),
};
const ONB_STEPS=[
 {k:"yaz",ic:"pen",t:"Fikrini yaz",d:"Ne istediğini Türkçe anlat. Ne kadar ayrıntı verirsen sonuç o kadar sana göre olur.",a:"Örnekle dene"},
 {k:"onizle",ic:"eye",t:"Önizlemede dene",d:"Uygulaman yanda canlı açılır. Bir öğeye dokunup “bunu büyüt” gibi kısa isteklerle düzelt.",a:"Stüdyo'yu aç"},
 {k:"yayin",ic:"rocket",t:"Yayınla",d:"Beğenince Yayınla'ya bas. Uygulaman kendi adresinde açılır, bağlantısını paylaşabilirsin.",a:"Projelerim"},
];
function OnbSteps({onExample,go}){
 const [o,setO]=useState(ONB.get);
 useEffect(()=>{const h=()=>setO(ONB.get());addEventListener("gm:onb",h);return()=>removeEventListener("gm:onb",h)},[]);
 if(o.off||ONB.done(o))return null;
 const n=ONB_STEPS.filter(s=>o[s.k]).length,cur=ONB_STEPS.findIndex(s=>!o[s.k]);
 const act=k=>k==="yaz"?onExample():k==="onizle"?go("studio"):go("uygulamalarim");
 return html`<section class="onb" aria-labelledby="onb-h">
  <header><b id="onb-h">İlk adımlar</b><span class="onb-p" aria-label=${n+" / 3 tamamlandı"}><i style=${{width:(n/3*100)+"%"}}></i></span><small>${n}/3</small>
   <button type="button" class="ib sm" aria-label="Rehberi kapat" onClick=${()=>ONB.mark("off")}><${Icon} n="x" s=${13}/></button></header>
  <ol>${ONB_STEPS.map((s,i)=>{const ok=!!o[s.k],on=i===cur;return html`<li key=${s.k} class=${(ok?"ok":"")+(on?" on":"")}>
   <span class="onb-n" aria-hidden="true">${ok?html`<${Icon} n="check" s=${13} w=${2.6}/>`:i+1}</span>
   <div><b>${s.t}</b><p>${s.d}</p>${on&&html`<button type="button" class="onb-a" onClick=${()=>act(s.k)}>${s.a} <${Icon} n="arrowRight" s=${13}/></button>`}</div></li>`})}</ol>
 </section>`;
}
const WORK_TOOLS=[
 ["Tasarım",[
  ["sablonlar","Şablonlar","layouts","Hazır bir projeden başla"],
  ["temalar","Temalar","palette","Renk ve yazı stillerini seç"],
  ["ui-kitler","UI kitleri","layers","Birbiriyle uyumlu bileşenleri bul"],
  ["elementler","Elementler","grid","Tek bir arayüz öğesi seç"],
  ["figma","Figma","pen","Tasarım kütüphanesini aç"]]],
 ["Bağlantı",[
  ["baglantilar","Bağlantılar","plug","Uygulama ve servis bağlantılarını yönet"],
  ["bagdastiricilar","Bağdaştırıcılar","branch","Projede kullanılacak bağlantı türünü seç"],
  ["depo","Depo","box","Proje kaynaklarını incele"]]],
 ["Üretim",[
  ["beceriler","Beceriler","wand","İşe uygun becerileri bul"],
  ["ajanlar","Ajan Merkezi","gitmappAgent","Çalışan ajanları yönet"],
  ["otomasyon","Git8","automation","Otomasyon akışlarını aç"],
  ["kreator","Kreatör Stüdyosu","video","Görsel ve video çalış"],
  ["eylem","Eylem merkezi","list","Bekleyen işleri incele"]]],
 ["Kurumsal Ekosistem",[
  ["beceriler?gorunum=ekosistem","Kod · GitHub · Görsel","sparkles","18 uzman ekosistem becerisini incele ve uygula"],
  ["ajanlar","Ajan Merkezi","gitmappAgent","Otonom ve planlı ajan akışlarını yönet"]]]
];
function ToolButton({icon,label,action,pressed,disabled=false,caption=false,current}){
 return html`<button type="button" class="direct-tool" aria-label=${label} title=${label}
  aria-pressed=${pressed} aria-current=${current} disabled=${disabled} onClick=${action}>
  <${Icon} n=${icon} s=${20}/>${caption&&html`<span>${label}</span>`}</button>`;
}
function RequestMode({mode,choose,editing,disabled,compact,inline}){
 const modes=[["chat","chat","Sohbet"],["plan","compass","Planla"],["build",editing?"palette":"code",editing?"Öğeyi düzenle":"Geliştir"]];
 if(compact||inline){
  const [,icon,label]=modes.find(([id])=>id===mode)||modes[2];
  return html`<div class=${inline?"prompt-mode-pill":"studio-phone-mode"}>${disabled?html`<span class="prompt-mode-static"><${Icon} n=${icon} s=${14}/><span>${label}</span></span>`:html`<${ComposerActions} alignLeft=${!!inline} icon=${icon} label=${"İstek türü · "+label} value=${label} group="İstek türü" actions=${modes.map(([id,g,name])=>[g,name,()=>choose(id),false,id===mode])}/>`}</div>`;
 }
 return html`<div class="studio-request-modes" role="group" aria-label="İstek türü">
  <select class="request-mode-select" aria-label="İstek türü" value=${mode} disabled=${disabled} onChange=${e=>choose(e.target.value)}>
   ${modes.map(([id,,label])=>html`<option key=${id} value=${id}>${label}</option>`)}
  </select>
  ${modes.map(([id,icon,label])=>html`<button key=${id} type="button" aria-pressed=${mode===id} disabled=${disabled} onClick=${()=>choose(id)}><${Icon} n=${icon} s=${14}/><span>${label}</span></button>`)}
 </div>`;
}
function WorkspaceTools({go}){
 const [query,setQuery]=useState(""),[group,setGroup]=useState("Tümü");
 const fold=s=>s.toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ı/g,"i");
 const results=WORK_TOOLS.filter(([name])=>group==="Tümü"||group===name)
  .map(([name,items])=>[name,items.filter(([id,title,,hint])=>fold([name,id,title,hint].join(" ")).includes(fold(query.trim())))])
  .filter(([,items])=>items.length);
 return html`<section class="tool-library" aria-labelledby="tool-title"><header><h1 id="tool-title">Araçlar ve beceriler</h1>
  <label class="tool-search"><${Icon} n="search" s=${18}/><input type="search" aria-label="Araç ara" placeholder="Araç ara" value=${query} onInput=${e=>setQuery(e.target.value)}/></label></header>
  <div class="work-switch" role="group" aria-label="Araç kategorisi">${["Tümü",...WORK_TOOLS.map(([name])=>name)].map(name=>html`<button type="button" key=${name} aria-pressed=${group===name} onClick=${()=>setGroup(name)}>${name}</button>`)}</div>
  ${results.map(([name,items])=>html`<section key=${name}><h2>${name}</h2><div class="tool-list">${items.map(([id,title,icon,hint])=>html`<button type="button" key=${id} onClick=${()=>go(id)}><span class="tool-icon"><${Icon} n=${icon} s=${18}/></span><span><b>${title}</b><small>${hint}</small></span><${Icon} n="chevRight" s=${15}/></button>`)}</div></section>`)}
  ${!results.length&&html`<p role="status">Eşleşen araç bulunamadı. <button type="button" class="lnk" onClick=${()=>{setQuery("");setGroup("Tümü")}}>Tüm araçları göster</button></p>`}
 </section>`;
}
function OpeningField({target}){
 const ref=useRef(null);
 useEffect(()=>{
  const canvas=ref.current;
  return window.GitmappOpeningField?.mount(canvas,canvas.parentElement.querySelector(target));
 },[target]);
 return html`<canvas class="opening-field" ref=${ref} aria-hidden="true"></canvas>`;
}
const STUDIO_INSPIRATION_CARDS={
 site:[
  {id:"ins-site-mimari",kind:"site",title:"Mimari Stüdyo Vitrini",sub:"Editoryal portföy & proje sergisi",badge:"Web Sitesi",sector:"Mimarlık",pr:"#0f172a",img:"templates/previews/mimari-dark-0.webp",feat:["Tam ekran tipografi","Proje galerisi","Hızlı keşif formu"],prompt:"Ultra şık bir mimarlık ve iç mekân tasarım stüdyosu web sitesi kur. Geniş editoryal tipografi, seçili projeler için etkileşimli galeri, süreç aşamaları, stüdyo ekibi ve randevu talep formu olsun."},
  {id:"ins-site-kavurma",kind:"site",title:"Artizan Kahve Kavurma",sub:"Nitelikli kahve vitrini & abonelik",badge:"Marka & Mağaza",sector:"Gastronomi",pr:"#78350f",img:"templates/previews/kavurma-dark-0.webp",feat:["Çekirdek rehberi","Tat profili","Abonelik kartları"],prompt:"Nitelikli kahve kavurma markası için sıcak, modern ve mobil uyumlu bir web sitesi tasarla. Köken haritası, tat notaları, demleme rehberi, haftalık abonelik paketleri ve sepet önizlemesi bulunsun."},
  {id:"ins-site-foto",kind:"site",title:"Fotoğraf & Sanat Galerisi",sub:"Yüksek kontrastlı görsel stüdyo",badge:"Portföy",sector:"Fotoğrafçılık",pr:"#1e293b",img:"templates/previews/fotostudyo-dark-0.webp",feat:["Lightbox galeri","Çekim paketleri","Stüdyo takvimi"],prompt:"Ticari ve editoryal fotoğraf stüdyosu için çarpıcı bir portföy web sitesi yap. Kategorili galeri filtreleri, büyütülebilir lightbox görünümü, çekim paketleri ve canlı rezervasyon talebi yer alsın."},
  {id:"ins-site-restoran",kind:"site",title:"Şef Restoranı & Rezervasyon",sub:"Atmosferik menü ve masa ayırtma",badge:"Gastronomi",sector:"Restoran",pr:"#9a3412",img:"templates/previews/restoran-dark-0.webp",feat:["Tadım menüsü","Anında rezervasyon","Şef seçkisi"],prompt:"Çağdaş Akdeniz mutfağı sunan şef restoranı için zarif bir web sitesi oluştur. Mevsimlik tadım menüsü, diyet filtreleri, galeri, saat/kişi seçebilen anında masa rezervasyon modülü ve konum haritası olsun."},
  {id:"ins-site-emlak",kind:"site",title:"Seçkin Gayrimenkul Koleksiyonu",sub:"Akıllı filtreli lüks konut vitrini",badge:"Emlak",sector:"Gayrimenkul",pr:"#0369a1",img:"templates/previews/emlak-dark-0.webp",feat:["Bölge filtreleri","Fiyat & oda seçimi","Danışman randevusu"],prompt:"Seçkin konut ve ticari gayrimenkul portföyü için modern bir web sitesi kur. Semt/fiyat/oda filtreleme, ilan detay çekmecesi, harita görünümü, kira getirisi hesaplayıcı ve danışman iletişim formu eklensin."},
  {id:"ins-site-saas",kind:"site",title:"Yeni Nesil Ürün Lansmanı",sub:"Yüksek dönüşümlü SaaS açılış sayfası",badge:"Lansman",sector:"Teknoloji",pr:"#2563eb",img:"catalog/curated/astrowind-dark-0.webp",feat:["Etkileşimli hero","Fiyatlandırma matrisi","Canlı SSS"],prompt:"Yapay zekâ destekli bir B2B yazılım ürünü için dönüşüm odaklı modern açılış sayfası tasarla. Canlı etkileşimli özellik sekmeleri, müşteri kanıtları, aylık/yıllık fiyatlandırma karşılaştırması ve demo talep akışı içersin."}
 ],
 app:[
  {id:"ins-app-crm",kind:"app",title:"Satış & CRM Kokpiti",sub:"Pipeline, müşteri kartları & görevler",badge:"İş Uygulaması",sector:"CRM",pr:"#2563eb",img:"templates/previews/crm-dark-0.webp",feat:["Kanban fırsat panosu","Gelir tahmini","Aktivite akışı"],prompt:"Satış ekipleri için sürükle-bırak fırsat panosu, müşteri profil kartları, aylık hedef grafikleri, hızlı arama ve görev hatırlatmaları içeren modern bir CRM web uygulaması geliştir."},
  {id:"ins-app-tempo",kind:"app",title:"Tempo · Koşu & Sağlık Takibi",sub:"Günlük tempo, nabız ve seri halkaları",badge:"Sağlık & Spor",sector:"Fitness",pr:"#059669",img:"catalog/mobile-concepts/images/tempo-preview.webp",feat:["Günlük aktivite halkaları","Antrenman sayacı","Haftalık trend"],prompt:"Günlük adım, koşu temposu, yakılan kalori ve seri hedeflerini zarif cam kartlarda takip eden, kronometre ve haftalık performans grafikli şık bir spor ve sağlık uygulaması oluştur."},
  {id:"ins-app-volt",kind:"app",title:"Volt · Sneaker & Koleksiyon Mağazası",sub:"Numara seçimi, favoriler ve hızlı sepet",badge:"E-ticaret",sector:"E-ticaret",pr:"#3c54f6",img:"catalog/mobile-concepts/images/volt-preview.webp",feat:["Numara & renk seçimi","Hızlı sepet çekmecesi","Koleksiyon filtresi"],prompt:"Modern bir sneaker ve spor ayakkabı mağazası mobil uygulaması tasarla. Koleksiyon filtreleri, numara seçici, favoriler, anlık sepet çekmecesi ve sipariş özeti bulunsun."},
  {id:"ins-app-kor",kind:"app",title:"Nefes · Odak & Günlük Rutin",sub:"Pomodoro, nefes molası ve alışkanlık zinciri",badge:"Üretkenlik",sector:"Üretkenlik",pr:"#7c3aed",img:"catalog/mobile-concepts/images/nefes-preview.webp",feat:["Odak zamanlayıcı","Alışkanlık zinciri","Günlük check-in"],prompt:"Derin odak seansları, Pomodoro sayacı, kısa nefes molaları ve günlük alışkanlık zinciri barındıran, dikkat dağıtmayan modern bir kişisel üretkenlik uygulaması yap."},
  {id:"ins-app-kiyi",kind:"app",title:"Kıyı · Seyahat & Rota Defteri",sub:"Gün gün gezi planı, bütçe ve valiz",badge:"Seyahat",sector:"Gezi & Yaşam",pr:"#0d9488",img:"catalog/mobile-concepts/images/kiyi-preview.webp",feat:["Günlük rota akışı","Paylaşılan bütçe","Check-list"],prompt:"Seyahat rotalarını günlere göre planlayan, uçuş/konaklama kartları, bütçe bölüştürücü ve akıllı valiz hazırlama listesi sunan ferah ve kullanışlı bir gezi planlama uygulaması kur."},
  {id:"ins-app-muhasebe",kind:"app",title:"Ön Muhasebe & Fatura Merkezi",sub:"Tahsilat, nakit akışı ve cari takibi",badge:"Operasyon",sector:"Muhasebe",pr:"#1d4ed8",img:"templates/previews/muhasebe-dark-0.webp",feat:["Gelir-gider defteri","Fatura durumu","Nakit akışı"],prompt:"KOBİ'ler için gelir-gider kayıtları, bekleyen faturalar, KDV özeti, cari hesap bakiyeleri ve filtrelenebilir işlem tablosu içeren kapsamlı bir ön muhasebe uygulaması geliştir."}
 ],
 game:[
  {id:"ins-game-neon-drift",kind:"game",title:"Neon Drift · Siber Yarış",sub:"Refleks odaklı yüksek hızlı arcade",badge:"Arcade Yarış",sector:"Oyun",pr:"#06b6d4",img:"catalog/inspiration/game-neon-drift.png",feat:["3 şeritli hız parkuru","Combo çarpanı","Klavye & dokunmatik"],prompt:"Synthwave estetiğinde akıcı bir 2D/canvas Neon Drift arcade yarış oyunu geliştir. Engellerden kaçma, hız boost'ları, artan dalga hızı, combo skoru, ses efektleri (WebAudio), rekor kaydı ve hem klavye hem mobil dokunmatik kontroller olsun."},
  {id:"ins-game-crystal-puzzle",kind:"game",title:"Kristal Eşleştirme Atölyesi",sub:"Zincir reaksiyonlu zekâ bulmacası",badge:"Bulmaca",sector:"Oyun",pr:"#6366f1",img:"catalog/inspiration/game-crystal-puzzle.png",feat:["Combo & güçlendirici","Seviye hedefleri","Tatmin edici efektler"],prompt:"Parlak kristallerle oynanan 8x8 ızgaralı sürükle/dokun eşleştirme (Match-3) bulmaca oyunu kur. Zincirleme combo efektleri, özel bomba taşları, kısıtlı hamle hedefleri, aşamalı bölümler ve canlı skor/rekor panosu bulunsun."},
  {id:"ins-game-arena-trivia",kind:"game",title:"Arena Bilgi Düellosu",sub:"Süreli turnuva, jokerler ve seri bonusu",badge:"Bilgi Yarışması",sector:"Oyun",pr:"#f59e0b",img:"catalog/inspiration/game-arena-trivia.png",feat:["Kategori seçimi","Seri çarpanı","Joker hakları"],prompt:"Bilim, tarih, teknoloji ve kültür kategorilerinde 15 saniyelik gerilim sayacına sahip dinamik bir Arena Bilgi Yarışması oyunu tasarla. 50/50 ve ekstra süre jokerleri, seri çarpanı, bot rakip düellosu ve ayrıntılı sonuç karnesi olsun."},
  {id:"ins-game-sky-defense",kind:"game",title:"Gökyüzü Kulesi Savunması",sub:"Stratejik kule yerleştirme ve dalgalar",badge:"Strateji",sector:"Oyun",pr:"#10b981",img:"catalog/inspiration/game-sky-defense.png",feat:["3 farklı kule tipi","Yükseltme & dalga","Canlı menzil önizleme"],prompt:"Izgara yolları üzerinde gelen düşman dalgalarını durduran stratejik bir Gökyüzü Kulesi Savunma (Tower Defense) oyunu oluştur. Okçu, Büyü ve Topçu kuleleri, altın ekonomisi, kule yükseltme, hızlandırma (1x/2x) ve menzil önizlemesi içersin."},
  {id:"ins-game-platform",kind:"game",title:"Yıldız Kaşifi · Platform",sub:"Çift zıplama, tuzaklar ve bölüm sonu",badge:"Platform",sector:"Oyun",pr:"#8b5cf6",img:"catalog/oyun.webp",feat:["Fizik motoru","Toplanabilir kristaller","Mobil & klavye"],prompt:"Yüksek kare hızlı canvas fizik motorlu bir 2D Platform macerası geliştir. Çift zıplama, hareketli platformlar, toplanabilir yıldızlar, çoklu bölümler, can sistemi ve hem yön tuşları hem ekranda dokunmatik kumandalar yer alsın."},
  {id:"ins-game-space",kind:"game",title:"Galaksi Nişancısı",sub:"Uzay dalgaları, güç kalkanı ve boss",badge:"Aksiyon",sector:"Oyun",pr:"#ec4899",img:"catalog/oyun-2.webp",feat:["Silah yükseltme","Boss dövüşleri","Skor tablosu"],prompt:"Klasik arcade ruhunda modern bir Galaksi Uzay Nişancısı (Space Shooter) oyunu oluştur. Lazer seviyeleri, kalkan/mıknatıs güçlendirmeleri, parçacık patlamaları, bölüm sonu boss savaşları ve WebAudio ses efektleri içersin."}
 ]
};
function InspirationCarousel({kind="app",onPick,compact=false,heading}){
 const items=STUDIO_INSPIRATION_CARDS[kind]||STUDIO_INSPIRATION_CARDS.app;
 const kindTitle={site:"Web Sitesi",app:"Uygulama",game:"Oyun"}[kind]||"Proje";
 const label=heading||(kindTitle+" için ilham galerisi");
 const trackRef=useRef(null);
 const [scrollBounds,setScrollBounds]=useState({start:true,end:false});
 const [statusText,setStatusText]=useState("");
 const syncBounds=()=>{
  const el=trackRef.current;
  if(!el){setScrollBounds({start:true,end:true});return}
  const start=el.scrollLeft<=4;
  const end=el.scrollLeft+el.clientWidth>=el.scrollWidth-4;
  setScrollBounds({start,end});
 };
 useEffect(()=>{
  const el=trackRef.current;
  if(el)el.scrollLeft=0;
  setStatusText("");
  const raf=requestAnimationFrame(syncBounds);
  let ro=null;
  if(el&&typeof ResizeObserver==="function"){ro=new ResizeObserver(syncBounds);ro.observe(el)}
  return()=>{cancelAnimationFrame(raf);ro?.disconnect()};
 },[kind,compact]);
 const stepTrack=dir=>{
  const el=trackRef.current;
  if(!el)return;
  const step=Math.max(200,Math.round(el.clientWidth*0.72));
  el.scrollBy({left:dir*step,behavior:"smooth"});
  setStatusText(dir>0?"Sonraki ilham kartları gösteriliyor":"Önceki ilham kartları gösteriliyor");
  setTimeout(syncBounds,320);
 };
 return html`<section class=${"gm-inspire-carousel"+(compact?" is-compact":"")} role="region" aria-roledescription="carousel" aria-label=${label}>
  <div class="gm-inspire-head">
   <span class="gm-inspire-heading">${label}</span>
   <div class="gm-inspire-controls">
    <button type="button" class="gm-inspire-nav" aria-label="Önceki ilhamlar" disabled=${scrollBounds.start} onClick=${()=>stepTrack(-1)}><${Icon} n="chevLeft" s=${15}/></button>
    <button type="button" class="gm-inspire-nav" aria-label="Sonraki ilhamlar" disabled=${scrollBounds.end} onClick=${()=>stepTrack(1)}><${Icon} n="chevRight" s=${15}/></button>
   </div>
  </div>
  <div class="gm-inspire-wrap" data-scroll-start=${scrollBounds.start?"true":"false"} data-scroll-end=${scrollBounds.end?"true":"false"}>
   <div ref=${trackRef} class="gm-inspire-track" onScroll=${syncBounds}>
    ${items.map((card,idx)=>html`<button type="button" key=${card.id} class="gm-inspire-card" role="group" aria-roledescription="slide"
     aria-label=${`${idx+1} / ${items.length}: ${card.title} — ${card.sub}`} onClick=${()=>onPick?.(card)}>
     <span class="gm-inspire-media">
      <img src=${card.img} alt=${card.title} decoding="async"/>
      <span class="gm-inspire-badge">${card.badge}</span>
     </span>
     <span class="gm-inspire-meta">
      <strong>${card.title}</strong>
      <small>${card.sub}</small>
     </span>
    </button>`)}
   </div>
  </div>
  <span class="sr-only" role="status" aria-live="polite">${statusText}</span>
 </section>`;
}
window.GitmappInspiration={STUDIO_INSPIRATION_CARDS,InspirationCarousel};
