const {ConnectPane:DeliveryConnection}=window.GitmappConnectPane({React,html,Icon,api,track});
function studioDocument(p){
 const review=p.review||{};
 const lines=["# Yapım planı","","## Anladığım",review.summary||p.prompt,"","## Geliştirme",p.text||"Yanıtını bekliyorum."];
 if(review.question)lines.push("","## Açık soru",review.question.text);
 for(const [title,list] of [["Kararlar",review.decisions],["Varsayımlar",review.assumptions],["Başarı ölçütleri",review.checks]]){
  if(list?.length)lines.push("","## "+title,...list.map(x=>"- "+(typeof x==="string"?x:[x.title,x.reason].filter(Boolean).join(" · "))));
 }
 lines.push("","## Doğrulama ve teslim","- Telefonda ve tablette ana akışı, taşmayı ve hata durumlarını dene.","- Değişiklikleri ayrı dalda incele. Son sürümün test sonuçlarını kontrol et.","- Web veya mağaza hedefini seç. İmzayı ve yayın onayını doğrula.");
 return lines.join("\n");
}
function studioDownload(file,data,type){
 const link=document.createElement("a");
 link.href=URL.createObjectURL(new Blob([data],{type}));link.download=file;link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function DeliveryDesk({section,choose,doc,docKey,plan,approve,chat,policy,changePolicy,auth,openAuth,st,source,connect,git,host,publish,check,busy,toast,record}){
 const [note,setNote]=useState(()=>LS.get(docKey,""));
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
 const full=md+(note?"\n\n## Notlarım\n"+note:"");
 return html`<div class="gm-desk">
  <nav aria-label="Proje belgeleri">
   <button type="button" aria-pressed=${section==="doc"} onClick=${()=>choose("doc")}>${file}</button>
   <button type="button" aria-pressed=${section==="release"} onClick=${()=>choose("release")}>Dağıtım</button>
   <button type="button" aria-pressed=${section==="connect"} onClick=${()=>choose("connect")}>Bağlantılar</button>
  </nav>
  ${section==="connect"?html`<${DeliveryConnection} key=${provider} provider=${provider} onProviderChange=${select} auth=${auth} openAuth=${openAuth} onOpenConnectors=${connect}/>`:section==="doc"?html`
   <article class="gm-paper">
    ${md?html`${plan&&doc.current&&html`<div class="gm-desk-actions" role="group" aria-label="Plan işlemleri">
      <button type="button" class="gm-main" disabled=${busy} onClick=${plan.review?.question?chat:approve}>${plan.review?.question?"Soruyu yanıtla":"Planı uygula"}</button>
      <button type="button" onClick=${chat}>Sohbete dön</button>
     </div>`}<div class="gm-doc-copy"><${CopilotReply} text=${md}/></div>
     <label>Notlarım<textarea rows="3" maxLength="5000" value=${note} placeholder="Bu cihazda saklanır. Parola veya anahtar ekleme." onInput=${e=>{const n=e.target.value;setNote(n);if(!LS.set(docKey,n))toast("Not yalnızca bu oturumda saklanabildi.")}}/></label>
     <div class="gm-desk-actions">
     <button type="button" onClick=${()=>studioDownload(file,full,"text/markdown;charset=utf-8")}>İndir · ${file}</button>
     ${!(plan&&doc.current)&&html`<button type="button" onClick=${chat}>Sohbete dön</button>`}</div>`:html`<h2>İlk adım</h2><p>Ne yapmak istediğini yaz. Plan, açık sorular ve kontrol adımları burada açılır.</p><button type="button" onClick=${chat}>İsteğini yaz</button>`}
   </article>`:html`<article class="gm-paper">
    <small>STÜDYO / DAĞITIM</small><h2>${st.title||"Yeni proje"}</h2>
    <p>Otomatik kipte asistan planı hazırlayıp geliştirmeye geçer. Modelle planlama ve üretim ayrı kredi kullanabilir. Açık soru, hesap izni veya yayın kararı varsa bekler.</p>
    <label>İlerleme biçimi<select value=${policy} onChange=${e=>changePolicy(e.target.value)}><option value="auto">Otomatik</option><option value="approved">Önce planı sor</option><option value="turbo">Turbo</option></select></label>
    <h3>01　Önizleme ve bağlantılar</h3>
    <div class="gm-desk-actions"><button disabled=${busy||!source} onClick=${check}>Kontrol et ve düzelt</button>
    <button onClick=${()=>{select("github");choose("connect")}}>GitHub · ${auth.user?.github?"Bağlı":"Bağla"}</button>
    <button onClick=${()=>{select("hostinger");choose("connect")}}>Hostinger · ${auth.user?.hostinger?"Bağlı":"Bağla"}</button>
    <button onClick=${connect}>MCP yönetimi</button></div>
    ${mcp===null&&html`<p>MCP listesi alınamadı. Bağlantıları kontrol et.</p>`}
    ${mcp?.filter(x=>x.enabled).map(x=>html`<button key=${x.id} disabled=${working} onClick=${()=>run(async()=>{
      const j=await api("POST","/api/me/mcp-servers/"+encodeURIComponent(x.id)+"/test",{});
      return j.probe?.ok?"MCP bağlantısı doğrulandı · "+(j.probe.tools||[]).length+" araç.":"MCP bağlantısı doğrulanamadı. Sunucu adresini ve izinleri kontrol et.";
    })}>${x.name} · Test et</button>`)}
    <h3>02　Web, Android ve iOS</h3>
    <p>Kaynak kodu, tarayıcı testleri, GitHub Actions şablonu ve mağaza gönderim komutları ZIP’e girer. İmzalı AAB ve IPA için cihaz testleri ve geliştirici hesabı gerekir.</p>
    <label>Paket kimliği<input value=${pkg} autoCapitalize="off" spellCheck="false" maxLength="150" placeholder="com.firma.proje" onInput=${e=>{setPkg(e.target.value);LS.set(saved,e.target.value)}}/></label>
    ${pkg&&!valid&&html`<p>En az üç bölüm yaz. Her bölüme küçük İngilizce harfle başla ve yalnız harf veya sayı kullan.</p>`}
    ${!source&&html`<p>Önce Stüdyo’da bir proje oluştur.</p>`}
    ${info?.repo&&html`<label class="gm-ci"><input type="checkbox" disabled=${working} checked=${install} onChange=${e=>setInstall(e.target.checked)}/>GitHub Actions testlerini PR’a ekle. İş akışı yazma izni gerekir ve kullanım ücretli olabilir.</label>`}
    <div class="gm-desk-actions"><button class="gm-main" disabled=${!ready} onClick=${()=>run(download)}>Kaynak paketini indir</button>
    <button disabled=${!source||busy} onClick=${git}>${st.appId?"Depo ve dal seç":"Hesaba kaydet"}</button>
    ${info?.repo&&html`<button disabled=${!ready} onClick=${()=>run(submit)}>${info.repo} · Taslak PR aç</button>`}</div>
    ${!info?.repo&&html`<p>PR açmak için projeyi hesabına kaydet ve yazma iznin olan bir GitHub deposu bağla.</p>`}
    ${pr&&pr.repo===info?.repo&&html`<div class="gm-desk-actions"><a href=${"https://github.com/"+pr.repo+"/pull/"+pr.number} target="_blank" rel="noopener noreferrer">PR #${pr.number} · ${pr.sha.slice(0,8)}</a><button disabled=${working} onClick=${()=>run(checks)}>Testleri sorgula</button></div>`}
    <div role="status">${working?"İşlem sürüyor…":error||status}</div>
    <h3>03　Hedef ve yayın onayı</h3>
    <p>Önce dahili test veya TestFlight ile doğrula. Sürüm numarasını, gizlilik beyanlarını, simgeleri ve mağaza metinlerini kontrol et. Gönderim adımları DAGITIM.md içinde.</p>
    <div class="gm-desk-actions"><button onClick=${host}>Hostinger yönetimi</button><button disabled=${!source||busy||!!st.gitContext} onClick=${publish}>Web yayın ayarları</button>
    <a href="https://play.google.com/console/" target="_blank" rel="noopener noreferrer">Play Console ↗</a><a href="https://appstoreconnect.apple.com/" target="_blank" rel="noopener noreferrer">App Store Connect ↗</a></div>
   </article>`}
 </div>`;
}
