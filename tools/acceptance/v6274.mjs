// Tek çıktı yüzeyi ve Yeni çalışma için regresyon kabulü.
// --state-only: gerçek istemci işlevlerini Node VM'de çalıştırır; tarayıcı açmaz.
// Tam kabul: GIT8_CHROMIUM=/path/to/chromium node tools/acceptance/v6274.mjs
// Yerel HTTP fixture kullanır; canlı hesap, model, yayın ve kredi çağrısı yapmaz.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import vm from "node:vm";
import { once } from "node:events";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root=path.resolve(fileURLToPath(new URL("../../",import.meta.url)));
const source=fs.readFileSync(path.join(root,"index.html"),"utf8");
const version=source.match(/const VERSION\s*=\s*"([^"]+)"/)[1];
const between=(start,end)=>{
 const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
 assert.ok(a>=0&&b>a,"İşlev sınırları bulunmalı: "+start);
 return source.slice(a,b);
};
new vm.Script(source.slice(source.indexOf("const {useState"),source.lastIndexOf("</script>")),{filename:"index.html inline"});
const normalize=value=>JSON.parse(JSON.stringify(value));
const gate=()=>{let release;return {promise:new Promise(resolve=>{release=resolve}),release:value=>release(value)};};
const oldProject={html:"<!doctype html><html><body>Önceki proje</body></html>",title:"Yürüyüş",appId:"saved-app",draftId:"saved-draft",gitContext:{source:"gitmapp",name:"main"},msgs:[{role:"user",content:"Eski istek"}]};

function appHarness({leave=true,api=async()=>({}),loadTemplate=async()=>""}={}){
 const mutations=[],actions=[],store=new Map();
 const context={
  console,crypto,useRef:value=>({current:value}),viewRef:{current:"studio"},
  window:{__gmStudio:{closeDesign:()=>leave},__gmChats:{scope:"old-scope",project:{saved:true,appId:"saved-app",title:"Yürüyüş"}},__gmPendingGen:"Eski üretim"},
  LS:{get:(key,fallback)=>store.has(key)?store.get(key):fallback,set:(key,value)=>{store.set(key,value);mutations.push(["LS",key,value]);return true;}},
  document:{querySelector:()=>({focus(){}})},setTimeout:()=>0,wait:async()=>{},
  auth:{user:{id:"qa-output"}},sessAcct:"qa-output",myApps:[],api,loadTemplate,
  templateDocument:value=>value,TASTE:{note(){}},TPL_THEMES:new Map(),TPL_APPEARANCES:[],
  activeTemplateProject:()=>oldProject,track(){},toast(){},canLeaveStudio:()=>leave,
  cpStudio:async(action,active)=>{if(active())actions.push(normalize(action));},
  ghAppFor:async()=>{throw Error("Boş çalışma GitHub projesi açmamalı");},
  openInStudio:()=>{throw Error("Boş çalışma kayıtlı projeyi açmamalı");},
  sessPatch(){},sessDel(){},navGo(){},history:{replaceState(){}},dispatchEvent(){},Event,
 };
 for(const name of ["setIncoming","setSeed","setNs","setCp","setMore","setView","setViewS","setChatEpoch"])
  context[name]=value=>mutations.push([name,value]);
 vm.createContext(context);
 vm.runInContext(between(" const projectIntent=useRef(0);"," const newShortcut=useRef(null);")+
  between(" const openSession=async rec=>"," const addPageTo=")+
  between(" const useTemplate=async (t,callerActive=()=>true)=>"," useEffect(()=>{\n  const url=new URL(location.href);")+
  ";globalThis.testApp={newWork,startSession,openSession,useTemplate,beginProjectChange,projectActive,projectIntent};",context);
 return {...context.testApp,context,mutations,actions,store};
}

async function checkState(){
 const fresh=appHarness();await fresh.newWork();
 assert.deepEqual(fresh.actions,[{t:"sohbetYeni",fresh:true,mod:"hizli"}],"Kayıtlı proje açık olsa da Yeni çalışma yalnız fresh başlatmalı");
 assert.equal(fresh.context.window.__gmPendingGen,null,"Önceki bağlantı bekleyen üretim temizlenmeli");
 assert.ok(fresh.mutations.some(([name,value])=>name==="setIncoming"&&value===null));
 assert.ok(fresh.mutations.some(([name,value])=>name==="setSeed"&&value===null));

 const cancelled=appHarness({leave:false});
 assert.equal(await cancelled.newWork(),false);assert.equal(await cancelled.newWork(),false);
 assert.deepEqual(cancelled.mutations,[],"İptalden sonra ikinci Yeni çalışma da hiçbir arayüz/tercih değişikliği başlatmamalı");
 assert.deepEqual(cancelled.actions,[]);assert.equal(cancelled.projectIntent.current,0);
 assert.equal(cancelled.context.window.__gmPendingGen,"Eski üretim","İptalde mevcut iş korunmalı");

 const projectResponse=gate(),lateProject=appHarness({api:()=>projectResponse.promise});
 const opening=lateProject.openSession({key:"different-scope",kind:"studio",appId:"old-app"});
 await lateProject.newWork();projectResponse.release({app:{...oldProject,id:"old-app"}});await opening;
 assert.equal(lateProject.mutations.filter(([name,value])=>name==="setIncoming"&&value!==null).length,0,"Geç gelen proje yanıtı boş çalışmayı doldurmamalı");

 const templateResponse=gate(),lateTemplate=appHarness({loadTemplate:()=>templateResponse.promise});
 const applying=lateTemplate.useTemplate({id:"walk",name:"Yürüyüş",desc:"Eski şablon",feat:[],workflow:true});
 await lateTemplate.newWork();templateResponse.release("<!doctype html><!-- Gitmapp hazır şablonu --><html><body>Eski şablon</body></html>");await applying;
 assert.equal(lateTemplate.mutations.filter(([name,value])=>name==="setIncoming"&&value!==null).length,0,"Geç gelen şablon yanıtı boş çalışmayı doldurmamalı");

 const switching=between(" function switchProject(project){"," function workOnBranch(");
 function studioHarness(leave){
  const changes=[],snaps=[],store=new Map();
  const c={crypto,window:{__gmPendingGen:"önceki"},st:structuredClone(oldProject),account:"qa-output",scope:"old-scope",busy:false,todo:null,auth:{user:null},epoch:{current:2},chatPending:{current:{}},
   closeFocus:()=>leave,sessSnap:(...args)=>snaps.push(structuredClone(args)),sessPatch(){},hasLocalDraft:()=>false,
   analysisKey:(key,id)=>JSON.stringify([key,id||null]),toast(){},
   LS:{get:(key,fallback)=>store.has(key)?store.get(key):fallback,set:(key,value)=>{store.set(key,value);return true;}},
   autoFixed:{current:true},abortRef:{current:{abort(){changes.push(["abort"]);}}},jobRef:{current:null},stopRef:{current:false},recRef:{current:{abort(){changes.push(["micAbort"]);}}},lastRetry:{current:{}},proposedTitle:{current:"Eski başlık"},
  };
  for(const name of new Set(switching.match(/\bset[A-Z]\w+/g)))c[name]=value=>{changes.push([name,value]);if(name==="setSt")c.st=value;};
  vm.createContext(c);
  vm.runInContext(between("function studioScope(account, project) {","// A first cloud save")+switching+
   "\nconst blank="+source.match(/const blank=(\{[^\n]+\});/)[1]+";globalThis.testStudio={switchProject,blank};",c);
  return {...c.testStudio,context:c,changes,snaps};
 }
 const studio=studioHarness(true);studio.switchProject(studio.blank);
 assert.equal(studio.context.st.html,"");assert.equal(studio.context.st.appId,null);assert.equal(studio.context.st.gitContext,null);
 assert.deepEqual(normalize(studio.context.st.msgs),[]);assert.notEqual(studio.context.st.draftId,oldProject.draftId);
 assert.equal(studio.context.epoch.current,3,"Eski üretim/kayıt dönüşleri kapsam dışı kalmalı");
 assert.equal(studio.snaps[0][2].html,oldProject.html,"Önceki çalışma geri açılabilen bir anlık görüntü olarak korunmalı");
 assert.ok(studio.changes.some(([name,value])=>name==="setWorkspaceOpen"&&value===false));
 const blocked=studioHarness(false);assert.equal(blocked.switchProject(blocked.blank),false);
 assert.deepEqual(blocked.changes,[]);assert.deepEqual(blocked.snaps,[]);assert.equal(blocked.context.epoch.current,2);
 console.log("Geçti: 6 durum regresyonu — boş çalışma, tekrarlanan iptal, geç proje, geç şablon, taslak/geçmiş ayrımı, iptal edilen proje geçişi.");
}
function entryHarness({project=oldProject,account="qa-output",failKey=""}={}){
 const store=new Map([["studio:"+account,structuredClone(project)],["activeChat:"+account,"old-chat"]]);
 const tabs=new Map(),clone=value=>value===undefined?undefined:structuredClone(value);
 const context={crypto,URLSearchParams,Date,Map,Event,console,location:{hash:"#studio",search:""},performance:{getEntriesByType:()=>[]},dispatchEvent(){},
  LS:{get:(key,fallback)=>clone(store.has(key)?store.get(key):fallback),set:(key,value)=>{if(key===failKey)return false;store.set(key,clone(value));return true;},del:key=>store.delete(key)},
  sessionStorage:{getItem:key=>tabs.get(key)||null,setItem:(key,value)=>tabs.set(key,value),removeItem:key=>tabs.delete(key)},
 };
 vm.createContext(context);
 vm.runInContext(between("function studioScope(account, project) {","// A first cloud save")+
  between("const SESS_MAX=40,SNAP_MAX=10;","const sessBranchName=")+
  between("function generalChatScope(account){","function Copilot(props){")+
  ";globalThis.entry={prepare:workspacePrepareEntry,read:workspaceReadTab,write:workspaceWriteTab,forget:workspaceForgetTab,transient:workspaceTransient,scope:studioScope,chatScope:generalChatScope};",context);
 return {...context.entry,context,store,tabs,account};
}
async function checkEntry(){
 const cold=entryHarness(),oldScope=cold.scope(cold.account,oldProject);
 const oldChat=JSON.stringify([cold.account,null,null,null,null,"old-chat"]);
 cold.store.set("cp:"+oldChat,[{role:"user",content:"Önceki sohbet"}]);
 const clean=cold.prepare(cold.account,{hash:"#studio"});
 assert.equal(clean.fresh,true);assert.equal(clean.cp,false);assert.equal(clean.keepRoute,false);
 assert.equal(clean.project.html,"");assert.equal(clean.project.appId,null);assert.equal(clean.project.gitContext,null);
 assert.notEqual(clean.project.draftId,oldProject.draftId);assert.notEqual(cold.store.get("activeChat:"+cold.account),"old-chat");
 assert.equal(cold.store.get("sessSnap:"+oldScope).html,oldProject.html);
 assert.deepEqual(cold.store.get("studioMsgs:"+oldScope),oldProject.msgs);
 assert.ok(cold.store.get("sessions:"+cold.account).some(item=>item.key===oldScope));
 assert.equal(cold.store.get("cp:"+oldChat)[0].content,"Önceki sohbet","Yeni giriş önceki genel konuşmayı silmemeli");
 const preferred=entryHarness();preferred.store.set("cpOpen",true);assert.equal(preferred.prepare(preferred.account,{}).cp,true,"Açık sohbet tercihi korunmalı");
 const reopen=appHarness();for(const [key,value]of cold.store)reopen.store.set(key,value);
 await reopen.openSession({key:oldScope,kind:"dev",appId:oldProject.appId});
 assert.equal(reopen.mutations.find(([name,value])=>name==="setIncoming"&&value?.html)?.[1].html,oldProject.html,"Korunan geçmiş açıkça seçilince aynı dosyayı açmalı");

 const draft=entryHarness({project:{...oldProject,appId:null,gitContext:null}}),draftScope=draft.scope(draft.account,draft.store.get("studio:"+draft.account));
 draft.prepare(draft.account,{});
 assert.equal(draft.store.get("localDraft:"+draftScope).html,oldProject.html);
 assert.ok(draft.store.get("localDrafts:"+draft.account).some(item=>item.id===oldProject.draftId),"Kayıtsız çalışma Projeler içinden de geri açılmalı");

 const refresh=entryHarness();refresh.write(refresh.account,{scope:oldScope,chat:"old-chat",cp:false});
 const continued=refresh.prepare(refresh.account,{reload:true,hash:"#studio"});
 assert.equal(continued.resume,true);assert.equal(continued.cp,false);assert.equal(continued.project.html,oldProject.html);
 assert.equal(continued.project.draftId,oldProject.draftId);assert.equal(refresh.store.get("activeChat:"+refresh.account),"old-chat");
 const copied=entryHarness();copied.write(copied.account,{scope:oldScope,chat:"old-chat",cp:false});
 assert.equal(copied.prepare(copied.account,{reload:false,hash:"#studio"}).project.html,"","Yeni pencere kopyalanmış sessionStorage ile son projeyi açmamalı");

 const login=entryHarness();login.write(login.account,{scope:oldScope,chat:"old-chat",cp:false});
 const hooks=[{id:login.account},"ready",0];let cursor=0;
 Object.assign(login.context,{useState:initial=>{const i=cursor++;if(hooks[i]===undefined)hooks[i]=initial;return [hooks[i],value=>{hooks[i]=typeof value==="function"?value(hooks[i]):value;}];},useRef:value=>({current:value}),useCallback:callback=>callback,useEffect(){},TOK:{get:()=>"token",set:token=>login.store.set("tok",token)}});
 vm.runInContext(between("function useAuth(apiOn){","function AuthBox(")+";globalThis.auth=useAuth(false);",login.context);
 login.context.auth.login("new-token",{id:login.account});
 assert.equal(login.read(login.account),null,"Normal giriş eski sekme devam işaretini kaldırmalı");assert.equal(hooks[2],1);
 assert.equal(login.prepare(login.account,{reload:true,forceFresh:hooks[2]>0,hash:"#studio"}).project.html,"");
 login.write("guest",{chat:"guest-old"});login.store.set("claimDraft","old-claim");
 login.context.auth.logout();assert.equal(login.read(login.account),null);assert.equal(login.read("guest"),null);assert.equal(login.store.has("claimDraft"),false);assert.equal(hooks[2],2);

 for(const options of [{hash:"#app/walk"},{hash:"#studio",search:"?sector-template=clinic"},{hash:"#studio?panel=oturum&baglanti=hostinger"},{hash:"#auth=opaque",returnTo:"app/walk"}]){
  const explicit=entryHarness(),result=explicit.prepare(explicit.account,options);
  assert.equal(result.keepRoute,true,"Açık proje/şablon/bağlantı hedefi boş sohbet yönlendirmesiyle ezilmemeli");
  assert.equal(result.project.html,"","Açık hedef hazır olana kadar ilgisiz son proje yüklenmemeli");
 }

 const claim=entryHarness(),guest={...oldProject,title:"Misafir taslağı",appId:null,gitContext:null,draftId:"claim-draft"};
 claim.store.set("studio:guest",guest);claim.store.set("claimDraft",guest.draftId);
 const claimed=claim.prepare(claim.account,{forceFresh:true,hash:"#studio"});
 assert.equal(claimed.claim,true);assert.equal(claimed.keepRoute,true);assert.equal(claimed.cp,false);assert.equal(claimed.project.title,guest.title);
 assert.equal(claimed.project.appId,null);assert.equal(claim.store.get("sessSnap:"+oldScope).html,oldProject.html);
 const abandoned=entryHarness();abandoned.store.set("studio:guest",guest);abandoned.store.set("claimDraft",guest.draftId);
 assert.equal(abandoned.prepare(abandoned.account,{}).project.html,"","Daha önce vazgeçilmiş kayıt/giriş niyeti soğuk açılışı doldurmamalı");
 assert.equal(abandoned.store.get("studio:guest").html,guest.html);
 assert.equal(abandoned.store.has("claimDraft"),false,"Eski sahiplenme niyeti bir sonraki normal girişte yeniden uygulanmamalı");

 const linked=entryHarness();linked.write(linked.account,{scope:oldScope,chat:"old-chat",cp:false});
 assert.equal(linked.prepare(linked.account,{hash:"#github-baglandi"}).project.html,oldProject.html,"Bağlantı OAuth dönüşü açık çalışma niyetini korumalı");
 const oauth=entryHarness();oauth.write(oauth.account,{scope:oldScope,chat:"old-chat",cp:false});
 assert.equal(oauth.prepare(oauth.account,{hash:"#auth=opaque",reload:true}).project.html,"","Normal OAuth girişi son projeyi otomatik açmamalı");

 const other=entryHarness({account:"other-user"});other.tabs.set("gms_workspace:other-user",JSON.stringify({account:"qa-output",scope:oldScope,chat:"old-chat"}));
 assert.equal(other.prepare(other.account,{reload:true}).project.html,"","Başka hesabın devam işareti kullanılmamalı");
 const limited=entryHarness({project:{...oldProject,appId:null,gitContext:null},failKey:"localDrafts:qa-output"});
 const noRoom=limited.prepare(limited.account,{});assert.equal(noRoom.persisted,false);assert.equal(noRoom.project.html,"");
 assert.equal(limited.store.get("studio:"+limited.account).html,oldProject.html,"Arşiv saklanamadıysa son çalışma üzerine yazılmamalı");
 assert.equal(limited.transient.get(limited.account).html,"");
 const chatQuota=entryHarness({failKey:"activeChat:qa-output"});chatQuota.prepare(chatQuota.account,{});
 assert.notEqual(JSON.parse(chatQuota.chatScope(chatQuota.account))[5],"old-chat","Sohbet kimliği saklanamasa da boş açılış eski konuşmayı göstermemeli");
 console.log("Geçti: 12 başlangıç/giriş regresyonu — soğuk açılış ve geçmiş, yerel taslak, yenileme, yeni pencere, giriş/çıkış, açık hedefler, misafir kaydı, bağlantı dönüşü, OAuth girişi, hesap ayrımı, arşiv ve sohbet kimliği saklama hataları.");
}
async function checkMedia(){
 const account="qa-media",project={draftId:"one",html:"<h1>Çalışma</h1>",msgs:[],media:[]},changes=[],notices=[];
 let release;
 const c={TextEncoder,crypto,account,sceneKey:JSON.stringify([account,"one",null,null,null,null]),renderEpoch:2,
  stRef:{current:structuredClone(project)},epoch:{current:2},detachRef:{current:false},
  prepImage:()=>new Promise(resolve=>{release=resolve}),toast:m=>notices.push(m),track(){},
  setSavedImage:item=>changes.push(["saved",item]),setSt:fn=>{c.stRef.current=typeof fn==="function"?fn(c.stRef.current):fn;changes.push(["state",structuredClone(c.stRef.current)])},
 };
 vm.createContext(c);
 vm.runInContext(between("function studioSceneKey(account,project)","function ")+"\n"+
  between("function studioMediaFits(project,media=project.media||[])","function Studio(")+"\n"+
  between("function mediaScope()"," useEffect(()=>{const h=async e=>{const d=e.data;if(!d||d.gm!==\"stage-drop\"")+"\n"+
  between("function saveWorkspaceImage(media)"," function placeWorkspaceImage()")+
  ";globalThis.mediaTest={fits:studioMediaFits,add:addMedia,save:saveWorkspaceImage};",c);
 const media=c.mediaTest;
 assert.equal(media.fits(project,[{url:"data:image/webp;base64,"+"x".repeat(1200000)}]),true);
 assert.equal(media.fits({...project,html:"x".repeat(400000)},[{url:"data:image/webp;base64,"+"x".repeat(1200000)}]),false,"Yeni görsel mevcut HTML ile kayıt sınırını aşmamalı");
 assert.equal(media.fits({...project,html:"{{IMG_1}} {{IMG_1}}",assets:{IMG_1:"data:image/webp;base64,"+"y".repeat(800000)}},[]),false,"Birden çok yerde kullanılan görselin çözülmüş HTML boyutu hesaplanmalı");
 const pending=media.add([{name:"geciken.png"}]);c.epoch.current++;c.stRef.current={...structuredClone(project),draftId:"two"};release({id:"old",small:"data:image/webp;base64,eA==",thumb:"data:image/webp;base64,eA=="});
 assert.deepEqual(normalize(await pending),[]);assert.equal(changes.length,0,"Geciken dosya yeni projeye eklenmemeli");
 const fresh=media.add([{name:"yeni.png"}]);release({id:"new",small:"data:image/webp;base64,eQ==",thumb:"data:image/webp;base64,eQ=="});await fresh;
 assert.equal(c.stRef.current.media[0].id,"new","İlk render'dan gelen dosya işleyicisi güncel proje kapsamını kullanmalı");
 assert.equal(media.save({url:"data:image/webp;base64,eA==",projectKey:c.sceneKey}),false,"Eski atölye kaydı yeni projeyi değiştirmemeli");
 c.epoch.current=2;c.stRef.current=structuredClone(project);
 assert.equal(media.save({url:"data:image/webp;base64,eA==",projectKey:"wrong"}),false,"Görselin kaynak proje anahtarı da doğrulanmalı");
 assert.equal(media.save({url:"data:image/webp;base64,eA==",projectKey:c.sceneKey}),true);assert.equal(c.stRef.current.media.length,1);assert.equal(c.stRef.current.media[0].projectKey,undefined);
 const previous=c.stRef.current;
 assert.equal(media.save({url:"data:image/webp;base64,"+"z".repeat(1600000),projectKey:c.sceneKey}),false);assert.equal(c.stRef.current,previous,"Boyutu aşan kayıt mevcut taslağı değiştirmemeli");assert.ok(notices.length>0);
 console.log("Geçti: medya toplam boyutu, geciken dosya, güncel kapsam, eski atölye kaydı ve kaynak proje anahtarı korumaları.");
}
await checkState();
await checkEntry();
await checkMedia();
if(process.argv.includes("--state-only")){
 console.log("Tarayıcı kabulü çalıştırılmadı (--state-only).");
}else{
 await checkBrowser();
}

async function checkBrowser(){
 const {chromium}=createRequire(import.meta.url)("playwright");
 const user={id:"qa-output",name:"Çıktı testi",email:"output@example.test",credits:100};
 const markup='<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Yürüyüş</title><style>body{font:18px system-ui;margin:0;padding:24px;color:#173040;background:white}button{padding:12px}</style></head><body><h1 id="title">Yürüyüş planı</h1><button id="counter">Sayaç: 0</button><script>let n=0;document.getElementById("counter").onclick=e=>e.target.textContent="Sayaç: "+(++n);</script></body></html>';
 const project={...oldProject,html:markup,gitContext:null,kind:"site",msgs:[{role:"user",content:"Yürüyüş planı oluştur"},{role:"assistant",content:"Çalışma hazır",log:{kind:"build",running:false,out:{first:true}}}]};
 let app={...project,id:"saved-app",status:"draft"};const writes=[];
 const server=http.createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,"http://127.0.0.1"),json=data=>{res.setHeader("Content-Type","application/json");res.end(JSON.stringify(data));};
   const body=async()=>{let text="";for await(const part of req)text+=part;return text?JSON.parse(text):{};};
   if(url.pathname==="/config.js"){res.setHeader("Content-Type","application/javascript");return res.end("window.GMS_CONFIG={api:location.origin}");}
   if(url.pathname==="/sw.js"){res.writeHead(404);return res.end();}
   if(url.pathname==="/api/health")return json({ok:true,ai:true,engine:true,build:version});
   if(["/api/me","/api/auth/me"].includes(url.pathname))return json({...user,user});
   if(["/api/models","/api/ai/models"].includes(url.pathname))return json({default:"qa-model",platform:[{id:"qa-model",name:"Yerel test",tier:"hizli",credits:1}],byok:[],tiers:{hizli:1}});
   if(url.pathname.startsWith("/api/git/")||/^\/api\/apps\/[^/]+\/git(?:\/|$)/.test(url.pathname))return json({setup:"repository",branches:[],defaultBranch:"main"});
   if(req.method==="POST"&&url.pathname.startsWith("/api/ai/")){writes.push({path:url.pathname,body:await body()});res.statusCode=409;return json({error:"Bu kabulde üretim başlamamalı"});}
   if(url.pathname==="/api/apps/saved-app"){if(req.method==="PUT")app={...app,...await body()};return json({app});}
   if(url.pathname==="/api/apps")return json({apps:[app]});
   if(url.pathname.startsWith("/api/"))return json({});
   const file=path.resolve(root,"."+(url.pathname==="/"?"/index.html":decodeURIComponent(url.pathname)));
   if(!file.startsWith(root+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile()){res.writeHead(404);return res.end();}
   res.setHeader("Content-Type",({".html":"text/html;charset=utf-8",".js":"application/javascript",".css":"text/css",".json":"application/json",".svg":"image/svg+xml"})[path.extname(file)]||"application/octet-stream");
   fs.createReadStream(file).pipe(res);
  }catch(error){res.writeHead(500);res.end(JSON.stringify({error:error.message}));}
 });
 server.listen(0,"127.0.0.1");await once(server,"listening");let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GIT8_CHROMIUM});
  for(const [name,viewport,hasTouch]of [["masaustu",{width:1440,height:1000},false],["telefon",{width:390,height:844},true]]){
   const context=await browser.newContext({viewport,hasTouch});
   if(process.env.GIT8_CDN_DIR)await context.route("https://**/*",route=>{const url=new URL(route.request().url()),file=path.join(process.env.GIT8_CDN_DIR,path.basename(url.pathname));return url.hostname==="unpkg.com"&&fs.existsSync(file)?route.fulfill({path:file,contentType:"application/javascript"}):route.fulfill({status:200,body:"",contentType:"text/css"});});
   const page=await context.newPage(),errors=[];page.setDefaultTimeout(12000);page.on("pageerror",error=>errors.push(error.message));
   await page.addInitScript(({version,project})=>{if(top!==self||sessionStorage.getItem("qa-output-seeded"))return;sessionStorage.setItem("qa-output-seeded","1");for(const[key,value]of Object.entries({tok:"local-output-fixture",cpOpen:false,seenVer:version,nrSeen:true,tourDone:true,installSnooze:9e15,stage:"desktop",studioPrefs:{mode:"hizli",autoMode:false},"studio:qa-output":project}))localStorage.setItem("gms_"+key,JSON.stringify(value));},{version,project});
   const open=locator=>hasTouch?locator.tap():locator.click();
   await page.goto("http://127.0.0.1:"+server.address().port+"/#studio");
   await page.getByRole("heading",{name:"Nasıl yardımcı olabilirim?",exact:true}).waitFor();
   assert.equal(await page.locator(".studio-scene,#studio-output").count(),0,"Soğuk açılış son projeyi göstermemeli");
   assert.equal(await page.getByLabel("Asistana mesaj",{exact:true}).inputValue(),"");
   const entry=await page.evaluate(()=>JSON.parse(localStorage.getItem("gms_studio:qa-output")));
   assert.equal(entry.html,"");assert.notEqual(entry.draftId,project.draftId);
   // Kullanıcının açık proje seçimini üretimde de kullanılan olay üzerinden uygula.
   await page.evaluate(project=>dispatchEvent(new CustomEvent("gm:studio",{detail:project})),project);
   const tabs=page.getByRole("tablist",{name:"Çalışma görünümü"}),workspace=page.locator(".ws.studio-split"),stage=page.locator("#studio-output");
   await tabs.waitFor();assert.equal(await tabs.getByRole("tab").count(),5);assert.equal(await page.locator(".studio-scene").count(),0,"Proje açmak düzenleyiciyi kendiliğinden açmamalı");
   await page.reload();await tabs.waitFor();assert.equal(await stage.isVisible(),true,"Aynı sekmenin yenilemesi etkin projeyi korumalı");
   const reopened=await context.newPage();await reopened.goto("http://127.0.0.1:"+server.address().port+"/#studio");
   await reopened.getByRole("heading",{name:"Nasıl yardımcı olabilirim?",exact:true}).waitFor();
   assert.equal(await reopened.locator(".studio-scene,#studio-output").count(),0,"Yeni pencere açık projeyi kendiliğinden geri getirmemeli");
   await reopened.close();await page.bringToFront();
   const box=await stage.boundingBox(),history=page.locator("#studio-chat-history");
   assert.equal(await page.locator("textarea.gta").count(),1,"Tek mesaj kutusu bulunmalı");
   if(!hasTouch){
    const composer=await page.locator("textarea.gta").boundingBox();
    assert.equal(await history.isVisible(),true,"Masaüstünde sohbet çalışma alanının yanında kalmalı");
    assert.ok(composer.x+composer.width<=box.x+1,"Mesaj kutusu sohbet sütununda kalmalı");
    const separator=page.getByRole("separator",{name:"Çalışma alanı genişliği",exact:true});
    const before=Number(await separator.getAttribute("aria-valuenow"));await separator.press("ArrowLeft");
    assert.equal(Number(await separator.getAttribute("aria-valuenow")),before+3,"Bölme klavyeyle genişletilmeli");
    const handle=await separator.boundingBox();await page.mouse.move(handle.x+handle.width/2,handle.y+handle.height/2);await page.mouse.down();await page.mouse.move(handle.x-70,handle.y+handle.height/2,{steps:6});await page.mouse.up();
    assert.ok(Number(await separator.getAttribute("aria-valuenow"))>before+3,"Bölme sürüklenerek genişletilmeli");
    await open(page.getByRole("button",{name:"Büyüt",exact:true}));
    assert.equal(await workspace.getAttribute("data-workspace"),"expanded");
    const expanded=await stage.boundingBox(),footer=await page.locator("textarea.gta").boundingBox();
    assert.ok(expanded.width>=viewport.width*.85,"Büyüt çalışma alanının tüm genişliğini kullanmalı");
    assert.ok(footer.y>=expanded.y+expanded.height-1,"Tam ekranda tek mesaj kutusu altta olmalı");
    assert.equal(await history.isVisible(),false);
    await open(page.getByRole("button",{name:"Sohbetin yanına dön",exact:true}));
    assert.equal(await history.isVisible(),true);assert.equal(await workspace.getAttribute("data-workspace"),"split");
   }else{
    assert.ok(box.width>=viewport.width*.85,"Telefonda çalışma tek alanı kullanmalı");
    assert.equal(await history.isVisible(),false,"Telefonda tek alan gösterilmeli");
   }
   const screens=path.join(root,"validation/screens/v6274");fs.mkdirSync(screens,{recursive:true});await page.screenshot({path:path.join(screens,name+"-calisma.png")});
   assert.equal(await stage.locator("#preview-extra-tools").isVisible(),false);
   const preview=stage.frameLocator('iframe[title="Önizleme"]');await open(preview.getByRole("button",{name:"Sayaç: 0",exact:true}));
   await page.evaluate(()=>{window.__qaPreview=document.querySelector('#studio-output iframe[title="Önizleme"]');});
   await open(tabs.getByRole("tab",{name:"Kod",exact:true}));await page.locator(".studio-code-view").waitFor();
   assert.ok((await page.locator(".studio-code-view>header").innerText()).includes("index.html"));
   await open(tabs.getByRole("tab",{name:"Değişiklikler",exact:true}));await page.getByText("Bu çalışma için henüz karşılaştırılacak bir önceki sürüm yok.",{exact:true}).waitFor();
   await open(tabs.getByRole("tab",{name:"Önizleme",exact:true}));await preview.getByRole("button",{name:"Sayaç: 1",exact:true}).waitFor();
   assert.equal(await page.evaluate(()=>window.__qaPreview===document.querySelector('#studio-output iframe[title="Önizleme"]')),true,"Sekmeler iframe'i yeniden oluşturmamalı");
   await open(page.getByRole("button",{name:"Sohbete dön",exact:true}));await page.locator('.ws[data-workspace="chat"]').waitFor();
   assert.equal(await stage.isVisible(),false);assert.equal(await page.locator(".studio-live,.oc:visible").count(),0,"Sohbette ikinci bir çıktı kartı/önizleme olmamalı");
   await open(page.locator(".studio-resume,.studio-result>button").last());await preview.getByRole("button",{name:"Sayaç: 1",exact:true}).waitFor();
   await open(tabs.getByRole("tab",{name:"Tasarımı düzenle",exact:true}));
   const scene=page.getByRole("region",{name:"Tasarım sahnesi"}),canvas=scene.frameLocator('iframe[title="Tasarım tuvali"]');await scene.waitFor();
   assert.equal(await stage.isVisible(),false);assert.equal(await scene.locator("#scene-inspector").isVisible(),false);
   await open(canvas.getByRole("heading",{name:"Yürüyüş planı",exact:true}));await open(scene.locator('[aria-controls="scene-inspector"]'));
   await scene.getByLabel("Metin",{exact:true}).fill("Yeni yürüyüş başlığı");
   await open(page.getByRole("button",{name:"Sohbete dön",exact:true}));await open(page.locator(".studio-resume,.studio-result>button").last());
   assert.equal(await scene.getByLabel("Metin",{exact:true}).inputValue(),"Yeni yürüyüş başlığı","Sohbete dönmek tasarım taslağını korumalı");
   await open(tabs.getByRole("tab",{name:"Önizleme",exact:true}));
   assert.equal(await workspace.getAttribute("data-view"),"preview");
   await open(tabs.getByRole("tab",{name:"Tasarımı düzenle",exact:true}));
   assert.equal(await scene.getByLabel("Metin",{exact:true}).inputValue(),"Yeni yürüyüş başlığı","Sekme değiştirmek açık tasarımı sıfırlamamalı");
   page.once("dialog",dialog=>dialog.dismiss());await page.keyboard.press("Control+Shift+O");
   assert.equal(await scene.isVisible(),true,"İptal edilen Yeni çalışma tasarımı kapatmamalı");
   await open(scene.getByRole("button",{name:"Taslağa kaydet",exact:true}));await preview.getByRole("heading",{name:"Yeni yürüyüş başlığı",exact:true}).waitFor();
   await page.keyboard.press("Control+Shift+O");await page.getByRole("region",{name:"Yeni proje",exact:true}).waitFor();
   const fresh=await page.evaluate(()=>JSON.parse(localStorage.getItem("gms_studio:qa-output")));
   assert.equal(fresh.html,"");assert.equal(fresh.appId,null);assert.equal(fresh.gitContext,null);assert.notEqual(fresh.draftId,project.draftId);
   assert.equal(await page.locator(".studio-scene,#studio-output").count(),0);
   assert.equal(writes.length,0,"Gezinme ve iptal üretim başlatmamalı");
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Telefonda yatay taşma olmamalı");
   assert.deepEqual(errors,[],"Uygulama sayfa hatası olmamalı");
   await page.screenshot({path:path.join(screens,name+"-yeni-calisma.png")});
   await context.close();console.log("Geçti:",name,"tek yüzey, kalıcı önizleme, açık tasarım, iptal ve boş yeni çalışma.");
  }
 }finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
}
