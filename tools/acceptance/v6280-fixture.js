/* Interactive UI preview. Local example data only; no live providers or credentials. */
(function(){
 "use strict";
 const version="6.28.0",user={id:"qa-workspace",name:"Arayüz önizlemesi",admin:true,email:"workspace@example.test",credits:100,github:"ornek",google:true,canva:true,higgsfield:"test"};
 const canvas=document.createElement("canvas");canvas.width=200;canvas.height=160;const ctx=canvas.getContext("2d");ctx.fillStyle="#8bba99";ctx.fillRect(0,0,200,160);ctx.fillStyle="#2d4938";ctx.fillRect(70,30,60,100);ctx.fillStyle="#f5e7ba";ctx.fillRect(78,60,44,20);const photo=canvas.toDataURL("image/png");
 const markup='<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Forma mağaza</title><style>*{box-sizing:border-box}body{font:16px system-ui;margin:0;color:#203729;background:#f7f8f2}header{padding:22px;display:flex;justify-content:space-between;border-bottom:1px solid #cdd6ca}main{padding:24px}small{letter-spacing:.14em}h1{font-size:clamp(30px,7vw,58px);line-height:1.08;margin:12px 0}p{line-height:1.6;color:#5d6e61}article{padding:16px;background:white;border:1px solid #dbe1d7;border-radius:12px;max-width:500px}img{width:100%;height:200px;object-fit:contain;background:#8bba99;border-radius:8px}button{padding:12px 18px;border:0;border-radius:6px;background:#203729;color:white;cursor:pointer}label{display:block;margin-top:18px}input{width:100%;padding:12px;border:1px solid #dbe1d7;border-radius:6px}</style></head><body><header><strong>FORMA</strong><span>Yeni sezon · 2026</span></header><main><small>HAREKETE HAZIR</small><h1 id="title">Yeni sezon, yeni başlangıç.</h1><p>Kendini iyi hissettiren günlük parçalar. Örnek mağaza çalışması.</p><article><img alt="Forma ürün fotoğrafı" src="'+photo+'"><h2>Günlük forma</h2><p>Yumuşak dokulu, sade tasarım.</p><button id="counter">Sepete ekle: 0</button></article><label>Adın<input aria-label="Adın" placeholder="Form kaydını sınamak için yaz"></label></main><script>let n=0;document.getElementById("counter").onclick=e=>e.target.textContent="Sepete ekle: "+(++n);<\/script></body></html>';
 const project={html:markup,title:"Forma mağaza",emoji:"",color:"#5e5ce6",kind:"site",draftId:"qa-forma-one",appId:"saved-app",gitContext:null,media:[{id:"photo-one",url:photo,thumb:photo,name:"Forma ürün fotoğrafı",src:"Örnek görsel"}],msgs:[{role:"user",content:"Sade bir forma mağazası tasarlayalım."},{role:"assistant",content:"Forma mağaza çalışması hazır. Sağdaki alanda inceleyebilirsin.",log:{kind:"build",running:false,out:{first:true}}}]};
 const clone=v=>JSON.parse(JSON.stringify(v));let app={...clone(project),id:"saved-app",status:"draft"};
 const qa=window.GM_WORKSPACE_QA={version,project,requests:[],errors:[],open:()=>dispatchEvent(new CustomEvent("gm:studio",{detail:clone(project)})),second:()=>dispatchEvent(new CustomEvent("gm:studio",{detail:{...clone(project),title:"İkinci proje",draftId:"qa-forma-two",appId:"second-app",msgs:[],media:[],html:markup.replaceAll("Yeni sezon, yeni başlangıç.","İkinci proje")}}))};
 window.__qaErrors=qa.errors;
 window.GMS_CONFIG={api:location.origin};
 const seed={tok:"qa-local-only",cpOpen:false,cpSpeak:false,seenVer:version,nrSeen:true,tourDone:true,installSnooze:9e15,sidebarClosed:false,stage:"desktop",studioPrefs:{mode:"hizli",autoMode:false},"studio:qa-workspace":project};
 if(!sessionStorage.getItem("qa-workspace-seeded-6280")){for(const[key,value]of Object.entries(seed))localStorage.setItem("gms_"+key,JSON.stringify(value));sessionStorage.setItem("qa-workspace-seeded-6280","1")}
 if(!location.hash)location.hash="#studio";
 const originalFetch=window.fetch.bind(window),json=(data,status=200)=>Promise.resolve(new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json"}}));
 window.fetch=async(input,options={})=>{
  const request=new URL(typeof input==="string"?input:input.url,location.href),method=options.method||input.method||"GET";
  if(request.pathname.startsWith("/api/")){
   let body={};try{body=JSON.parse(options.body||"{}")}catch{}
   qa.requests.push({path:request.pathname,method,mode:body.mode,model:body.model,hasHtml:!!body.html});
   if(request.pathname==="/api/admin/overview")return json({stats:{pending:0,users:1,projects:1,published:0}});
   if(request.pathname==="/api/admin/billing")return json({stats:{notified:0,pending:{n:0},month:{a:0,n:0,c:0},all:{a:0,n:0},usedMonth:0,balance:100},rows:[],packs:[],settings:{tiers:{hizli:1,dengeli:2,guclu:3},stripe:{secret:false,webhook:false},card:false,havale:false},payments:[],items:[]});
   if(request.pathname==="/api/me/connectors"){
    if(new URLSearchParams(location.search).get("connectorError")==="1")return json({error:"Örnek bağlantı servisine ulaşılamadı. Tekrar dene."},503);
    const capability=(id,label,kind,available,prompt,reason)=>({id,label,kind,available,prompt,reason});
    const action=(id,label,kind)=>({id,label,kind,enabled:true});
    const items=[
     {id:"github",name:"GitHub",description:"Depolarını aç, değişiklikleri incele ve projeni bir dalda kaydet.",category:"development",status:user.github?"connected":"disconnected",connected:!!user.github,configured:true,account:user.github?"@ornek":null,verifiedAt:user.github?new Date().toISOString():null,message:user.github?"Örnek hesap erişimi doğrulandı.":"Örnek hesap bağlı değil.",limitation:"Depoya özel yazma izinleri ayrıca kontrol edilir.",capabilities:[capability("repos","Depoları incele","read",!!user.github,"GitHub depolarımı aç.")],actions:[action(user.github?"manage":"connect",user.github?"Çalışma alanında aç":"Bağla",user.github?"request":"api_key"),...(user.github?[action("disconnect","Bağlantıyı kes","request")]:[])]},
     {id:"canva",name:"Canva",description:"Tasarım oluştur, Canva'da düzenle ve PNG olarak projene al.",category:"design",status:"connected",connected:true,configured:true,account:"Örnek tasarım hesabı",verifiedAt:new Date().toISOString(),message:"Örnek Canva erişimi doğrulandı.",capabilities:[capability("create","Tasarım oluştur","write",true,"Canva'da proje için bir kapak tasarla."),capability("export","PNG olarak projeye al","read",true,"Canva tasarımını dışa aktar.")],actions:[action("manage","Çalışma alanında aç","request"),action("disconnect","Bağlantıyı kes","request")]},
     {id:"higgsfield",name:"Higgsfield",description:"Görsel ve video üretimini çalışma akışına ekle.",category:"media",status:"unknown",connected:true,configured:true,account:"Anahtar •••• test",message:"Anahtar kaydedildi; üretim yetkisi henüz doğrulanmadı.",limitation:"Üretim Higgsfield bakiyeni kullanabilir.",capabilities:[capability("generate","Görsel ve video üret","charge",true,"Proje için bir kapak görseli üret.")],actions:[action("manage","Medya stüdyosunda aç","request"),action("retry","Tekrar dene","request"),action("reconnect","Anahtarı değiştir","api_key")]},
     {id:"google",name:"Google",description:"Gitmapp hesabına Google ile giriş yap.",category:"identity",status:"linked",connected:true,configured:true,message:"Google giriş hesabına bağlı. Drive, Gmail ve Takvim yetkisi verilmedi.",limitation:"Bu bağlantı yalnızca giriş içindir.",capabilities:[capability("login","Google ile giriş","read",true),capability("drive","Drive dosyaları","read",false,null,"Drive bağlantısı henüz uygulanmadı."),capability("gmail","Gmail mesajları","read",false,null,"Gmail bağlantısı henüz uygulanmadı."),capability("calendar","Takvim etkinlikleri","write",false,null,"Takvim bağlantısı henüz uygulanmadı.")],actions:[action("disconnect","Bağlantıyı kes","request")]},
     {id:"hostinger",name:"Hostinger",description:"Hesap bağlantını ve barındırma planlarını kontrol et.",category:"hosting",status:"disconnected",connected:false,configured:true,message:"Plan kontrolü için hesabını bağla.",capabilities:[capability("plans","Abonelikleri kontrol et","read",false,null,"Önce hesabını bağla.")],actions:[action("connect","Bağla","api_key")]}
    ];return json({items,checkedAt:new Date().toISOString(),cached:!request.searchParams.has("fresh")});
   }
   if(request.pathname.startsWith("/api/connect/")&&method==="DELETE"){user[request.pathname.split("/").pop()]=null;return json({ok:true,user})}
   if(request.pathname==="/api/media/canva/design"&&method==="POST")return json({id:"qa-design",edit_url:location.origin+"/canva-sample.html"});
   if(request.pathname==="/api/media/canva/export"&&method==="POST")return json({id:"qa-export"});
   if(request.pathname==="/api/media/canva/export/qa-export")return json({status:"success",url:photo});
   if(request.pathname==="/api/media/higgsfield"&&method==="POST")return json({id:"qa-hf-job",status:"queued"});
   if(request.pathname==="/api/media/higgsfield/qa-hf-job")return json({status:"completed",url:photo,kind:"image"});
   if(request.pathname==="/api/health")return json({ok:true,ai:true,engine:true,build:version,github:true,google:true,canva:true});
   if(["/api/me","/api/auth/me"].includes(request.pathname))return json({...user,user});
   if(["/api/models","/api/ai/models"].includes(request.pathname))return json({default:"Önizleme",platform:[{id:"Önizleme",name:"Önizleme",tier:"hizli",credits:1}],byok:[],tiers:{hizli:1}});
   if(request.pathname.startsWith("/api/git/")||/^\/api\/apps\/[^/]+\/git(?:\/|$)/.test(request.pathname))return json({setup:"repository",branches:[],defaultBranch:"main"});
   if(request.pathname==="/api/me/usage")return json({credits:100,summary:{today:{s:0,n:0},week:{s:0,n:0},month:{s:0,n:0},byKind:[]}});
   if(request.pathname==="/api/ai/jobs")return json({jobs:[]});
   if(request.pathname==="/api/agent/projects")return json({projects:[{id:"preview-project",title:"Forma · Örnek proje",repo:"ornek/forma",branch:"main",workflows:[],auto_deploy:false,has_key:false}]});
   if(request.pathname==="/api/agent/projects/preview-project/connect")return json({items:[{id:"preview",status:"wait",msg:"Arayüz önizlemesi · canlı depoya bağlı değil"}]});
   if(request.pathname==="/api/agent/projects/preview-project/lessons")return json({lessons:[]});
   if(request.pathname==="/api/agent/runs"&&method==="GET")return json({runs:[]});
   if(request.pathname.startsWith("/api/agent/")&&method!=="GET")return json({error:"Bu arayüz önizlemesinde canlı depo işlemi yapılmaz."},409);
   if(request.pathname==="/api/skills")return new URLSearchParams(location.search).get("skillError")==="1"?json({error:"Test bağlantısı kesildi"},503):json({skills:[]});
   if(request.pathname==="/api/store")return json({apps:[{title:"Stok yönetimi",slug:"stok-test",author:"Test",opens:12},{title:"Otel rezervasyon",slug:"otel-test",author:"Test",opens:3}]});
   if(request.pathname==="/api/me/chats")return json({msgs:null});
   if(request.pathname==="/api/ai/plan")return json({plan:"1. Mevcut ekranlardaki eksikleri incele.\n2. Mobil gezinmeyi iyileştir.\n3. Değişiklikleri onaydan sonra uygula.",model:"Önizleme",credits:100,spent:0});
   if(request.pathname==="/api/design-skills")return json({skills:[]});
   if(method==="POST"&&request.pathname==="/api/ai/copilot"){
    const reply="Bu, Gitmapp arayüzünün etkileşimli önizlemesi. Mesajın konuşmaya eklendi.\n\n**Çalışma alanını denemek için:**\n- Sol menüdeki Forma sohbetini aç.\n- Çalışmayı aç ile önizleme, tasarım ve kod görünümleri arasında geç.\n- Tasarım sekmesinde bir öğe seçerek metin ve renkleri düzenle.\n\nBu örnek yanıt yerel olarak gösterilir; canlı yapay zekâ bağlantısı kullanılmaz.";
    if(!body.stream)return json({reply,model:"Önizleme"});
    const encoder=new TextEncoder(),pieces=reply.match(/[\s\S]{1,70}/g)||[reply];
    return new Response(new ReadableStream({async start(controller){for(const d of pieces){if(options.signal?.aborted){controller.close();return}controller.enqueue(encoder.encode("data: "+JSON.stringify({t:"delta",d})+"\n\n"));await new Promise(resolve=>setTimeout(resolve,45))}controller.enqueue(encoder.encode("data: "+JSON.stringify({t:"done",reply,model:"Önizleme"})+"\n\n"));controller.close()}}),{headers:{"Content-Type":"text/event-stream"}});
   }
   if(method==="POST"&&request.pathname.startsWith("/api/ai/"))return json({error:"Bu arayüz önizlemesinde canlı yapay zekâ üretimi kapalı. Tasarım sekmesinde yerel düzenlemeleri deneyebilirsin."},409);
   if(request.pathname==="/api/apps/saved-app"){if(method==="PUT")app={...app,...body};return json({app})}
   if(request.pathname==="/api/apps")return json({apps:[app]});
   if(request.pathname==="/api/media/fetch")return json({data:photo});
   if(request.pathname.includes("connectors/health"))return json({items:[]});
   return json({error:"Bu bölüm arayüz önizlemesinde canlı bir servise bağlı değil."},503);
  }
  if(request.origin!==location.origin)return json({error:"Dış istek testte kapalı."},503);
  return originalFetch(input,options);
 };
 navigator.sendBeacon=()=>true;
 if(navigator.serviceWorker)navigator.serviceWorker.register=async()=>{throw new Error("QA fixture: service worker kapalı")};
 addEventListener("error",e=>qa.errors.push(e.message));addEventListener("unhandledrejection",e=>qa.errors.push(String(e.reason?.message||e.reason)));
 qa.snapshot=()=>{const box=selector=>{const el=document.querySelector(selector);if(!el)return null;const b=el.getBoundingClientRect();return {x:Math.round(b.x),y:Math.round(b.y),width:Math.round(b.width),height:Math.round(b.height),visible:!!(b.width&&b.height)}};return {version,viewport:{width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth},workspace:document.querySelector(".ws")?.dataset,composerCount:document.querySelectorAll("textarea.gta").length,chat:box("#studio-chat-history"),pane:box("#studio-workspace-pane"),preview:box("#studio-output"),image:box("#studio-image-output"),design:window.__gmStudio?.tasarim,imageState:window.__gmStudio?.gorsel,errors:qa.errors,aiRequests:qa.requests.filter(r=>r.path.startsWith("/api/ai/")&&r.method==="POST")}};
 addEventListener("DOMContentLoaded",()=>{if(new URLSearchParams(location.search).get("show")==="forma"){const open=()=>requestAnimationFrame(()=>requestAnimationFrame(qa.open));if(document.querySelector(".app"))open();else{const observer=new MutationObserver(()=>{if(document.querySelector(".app")){observer.disconnect();open()}});observer.observe(document.body,{childList:true,subtree:true})}}});
 addEventListener("DOMContentLoaded",()=>{const panel=document.createElement("details");panel.id="qa-controls";panel.style.cssText="position:fixed;right:8px;bottom:8px;z-index:2147483000;max-width:min(440px,calc(100% - 16px));padding:6px;background:#20242a;color:#fff;border:1px solid #626a72;border-radius:8px;font:12px system-ui;box-shadow:0 2px 16px #0006";const summary=document.createElement("summary");summary.textContent="Test verileri · canlı API kullanılmaz";summary.style.cssText="min-height:30px;cursor:pointer;line-height:30px";panel.append(summary);for(const[label,fn]of [["Örnek projeyi aç",qa.open],["İkinci projeyi aç",qa.second],["Yeni çalışma",()=>dispatchEvent(new KeyboardEvent("keydown",{key:"O",code:"KeyO",ctrlKey:true,shiftKey:true,bubbles:true}))],["Durumu göster",()=>{report.textContent=JSON.stringify(qa.snapshot(),null,2)}]]){const b=document.createElement("button");b.textContent=label;b.type="button";b.style.cssText="min-height:36px;margin:2px;padding:6px 10px;cursor:pointer";b.onclick=()=>{fn();if(label!=="Durumu göster")panel.open=false};panel.append(b)}const report=document.createElement("pre");report.id="qa-report";report.style.cssText="font:11px/1.4 monospace;white-space:pre-wrap;overflow:auto;max-height:300px;max-width:100%";panel.append(report);document.body.append(panel)});
})();
