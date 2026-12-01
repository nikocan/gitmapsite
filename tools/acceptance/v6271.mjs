// Seçili öğe bağlamı, ilk hesap kaydı, iptal edilen gezinme ve taslak yalıtımı.
// Gerçek arayüz + deterministik HTTP yanıtları; canlı model kalitesi testi değildir.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { once } from "node:events";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const version = fs.readFileSync(path.join(root,"index.html"),"utf8").match(/const VERSION\s*=\s*"([^"]+)"/)[1];
const vendor = process.env.GIT8_CDN_DIR;
const user = { id:"qa-scene", email:"scene@example.test", name:"Tasarım testi", credits:100 };
const model = { id:"claude-sonnet-5-5", name:"Claude Sonnet", tier:"hizli", credits:1 };
const documentFor = title => '<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><style>body{font:16px system-ui;color:#222;background:#fff;margin:0;padding:20px}h1{font-size:28px}article{padding:16px;border:1px solid #bbb}</style></head><body><main><h1 id="baslik">'+title+'</h1><article id="diger"><h2>Diğer kart</h2><p>Bu bölüm aynı kalır.</p></article></main></body></html>';
const gate = () => { let release; const promise=new Promise(resolve=>{release=resolve}); return {promise,release}; };
let fixture;
const pending = new Set();
function delayed(){const item=gate();pending.add(item);return {...item,release(){pending.delete(item);item.release()}};}
const waitUntil = async (check,label) => {
 const end=Date.now()+12000;
 while(!check()){if(Date.now()>end)throw Error("Zaman aşımı: "+label);await new Promise(resolve=>setTimeout(resolve,25));}
};
const testServer = http.createServer(async (req,res) => {
 try{
  const url=new URL(req.url,"http://127.0.0.1");
  const json=(body,status=200)=>{res.writeHead(status,{"Content-Type":"application/json"});res.end(JSON.stringify(body));};
  const body=async()=>{let raw="";for await(const part of req)raw+=part;return raw?JSON.parse(raw):{};};
  if(url.pathname==="/config.js"){res.setHeader("Content-Type","application/javascript");return res.end("window.GMS_CONFIG={api:location.origin}");}
  if(url.pathname==="/sw.js"){res.writeHead(404);return res.end();}
  if(url.pathname==="/api/health")return json({ok:true,ai:true,engine:true,build:version});
  if(["/api/models","/api/ai/models"].includes(url.pathname))return json({default:model.id,platform:[model],byok:[],tiers:{hizli:1}});
  if(["/api/me","/api/auth/me"].includes(url.pathname))return json({...user,user});
  if(url.pathname.startsWith("/api/git/")||/^\/api\/apps\/[^/]+\/git(?:\/|$)/.test(url.pathname))
   return json({setup:"repository",branches:[],defaultBranch:"main"});
  if(url.pathname==="/api/design-skills")return json({skills:[]});
  if(url.pathname==="/api/ai/copilot"){
   fixture.chatRequests.push(await body());
   return json({reply:"Seçili başlık ve kaydedilmemiş özellikler bana ulaştı."});
  }
  if(url.pathname==="/api/ai/design"){
   const request=await body(),hold=fixture.designHold;
   fixture.designRequests.push(request);
   if(hold)await hold.promise;
   return json({values:{text:request.prompt.includes("Eski yanıt")?"Eski projeden geciken yanıt":"AI ile güncel",fontFamily:"Georgia"},model:model.id});
  }
  if(req.method==="POST"&&url.pathname.startsWith("/api/ai/")){
   fixture.generationRequests.push({path:url.pathname,body:await body()});
   return json({error:"İptal edilen yeni çalışma üretim başlatmamalı."},409);
  }
  if(url.pathname==="/api/apps"&&req.method==="POST"){
   const request=await body(),id="saved-"+(fixture.creates.length+1),hold=fixture.createHold;
   fixture.creates.push(request);
   if(hold)await hold.promise;
   const app={...request,id,status:"draft"};fixture.apps.set(id,app);return json({app});
  }
  if(url.pathname==="/api/apps"&&req.method==="GET")return json({apps:[...fixture.apps.values()]});
  if(/^\/api\/apps\/[^/]+$/.test(url.pathname)){
   const id=url.pathname.split("/").at(-1);
   if(req.method==="PUT"){
    const request=await body(),app={...fixture.apps.get(id),...request,id,status:"draft"};
    fixture.apps.set(id,app);fixture.updates.push(app);return json({app});
   }
   return fixture.apps.has(id)?json({app:fixture.apps.get(id)}):json({error:"Proje bulunamadı"},404);
  }
  if(url.pathname.startsWith("/api/"))return json({});
  const file=path.resolve(root,"."+(url.pathname==="/"?"/index.html":url.pathname));
  if(!file.startsWith(root)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile()){res.writeHead(404);return res.end();}
  const types={".html":"text/html; charset=utf-8",".js":"application/javascript",".css":"text/css",".svg":"image/svg+xml",".json":"application/json"};
  if(types[path.extname(file)])res.setHeader("Content-Type",types[path.extname(file)]);
  fs.createReadStream(file).pipe(res);
 }catch(error){res.writeHead(500,{"Content-Type":"application/json"});res.end(JSON.stringify({error:error.message}));}
});
testServer.listen(0,"127.0.0.1");await once(testServer,"listening");
const origin="http://127.0.0.1:"+testServer.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.GIT8_CHROMIUM});
 for(const [device,viewport,hasTouch] of [["masaüstü",{width:1440,height:1000},false],["telefon",{width:390,height:844},true]]){
  fixture={apps:new Map(),creates:[],updates:[],designRequests:[],chatRequests:[],generationRequests:[],createHold:delayed(),designHold:delayed()};
  const ctx=await browser.newContext({viewport,hasTouch});
  if(vendor)await ctx.route("https://**/*",route=>{
   const url=new URL(route.request().url()),file=path.join(vendor,path.basename(url.pathname));
   return url.hostname==="unpkg.com"&&fs.existsSync(file)?route.fulfill({path:file,contentType:"application/javascript"}):route.fulfill({status:200,body:"",contentType:"text/css"});
  });
  const page=await ctx.newPage(),errors=[];page.on("pageerror",error=>errors.push(error.message));page.setDefaultTimeout(12000);
  await page.addInitScript(version=>{
   if(top!==self)return;
   for(const [key,value] of Object.entries({tok:"local-scene-fixture",seenVer:version,nrSeen:true,tourDone:true,installSnooze:9e15,studioPrefs:{mode:"hizli",autoMode:false}}))
    if(localStorage.getItem("gms_"+key)===null)localStorage.setItem("gms_"+key,JSON.stringify(value));
  },version);
  const open=locator=>hasTouch?locator.tap():locator.click();
  const dispatchProject=project=>page.evaluate(detail=>dispatchEvent(new CustomEvent("gm:studio",{detail})),project);
  const canceled=async action=>{
   let seen=false;
   const handler=async dialog=>{seen=true;assert.equal(dialog.type(),"confirm");await dialog.dismiss();};
   page.once("dialog",handler);await action();
   await waitUntil(()=>seen,"Taslak için ayrılma onayı");
  };
  await page.goto(origin+"/#studio");
  await page.waitForFunction(()=>JSON.parse(window.__gmStudio?.scope||"[]")[0]==="qa-scene");
  await dispatchProject({html:documentFor("Başlangıç başlığı"),title:"Birinci proje",draftId:"scene-draft",appId:null,kind:"site",msgs:[{role:"user",content:"Başlığı birlikte düzenleyelim."}]});
  await page.getByLabel("Proje adı",{exact:true}).waitFor();
  // Hold the first cloud save before opening the scene: its eventual appId assignment must not remount it.
  await waitUntil(()=>fixture.creates.length===1,"İlk otomatik hesap kaydı");
  const views=page.getByRole("navigation",{name:"Proje görünümü"});
  const artifact=views.getByRole("button",{name:"Tasarım",exact:true});
  const scene=page.getByRole("region",{name:"Tasarım sahnesi"});
  const canvas=scene.frameLocator('iframe[title="Tasarım tuvali"]');
  const composer=page.locator("textarea.gta");
  const output=page.frameLocator('#studio-output iframe[title="Önizleme"]');
  await open(artifact);await open(canvas.getByRole("heading",{name:"Başlangıç başlığı",exact:true}));
  // 6.27.2 keeps tools closed after selection so the canvas stays unobstructed.
  await open(scene.locator('[aria-controls="scene-inspector"]'));
  await scene.getByLabel("Metin",{exact:true}).fill("Elle güncel");
  await canvas.getByRole("heading",{name:"Elle güncel",exact:true}).waitFor();
  await composer.fill("Seçili başlığı güncelle");await composer.press("Enter");
  await waitUntil(()=>fixture.designRequests.length===1,"Seçili öğe isteği");
  assert.equal(fixture.designRequests[0].tag,"h1");
  assert.equal(fixture.designRequests[0].current.text,"Elle güncel");
  fixture.createHold.release();fixture.createHold=null;
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem("gms_studio:qa-scene")||"{}").appId==="saved-1");
  assert.equal(await scene.getByLabel("Metin",{exact:true}).inputValue(),"Elle güncel","appId atanırken seçili öğenin taslağı korunur");
  await canvas.getByRole("heading",{name:"Elle güncel",exact:true}).waitFor();
  fixture.designHold.release();fixture.designHold=null;
  await canvas.getByRole("heading",{name:"AI ile güncel",exact:true}).waitFor();
  await open(scene.getByRole("button",{name:"Araçları kapat",exact:true}));
  await open(page.locator("#focus-history-toggle"));
  await page.getByRole("region",{name:"Stüdyo konuşması"}).getByText(/Seçili öğe taslakta güncellendi/).waitFor();
  // The same selected element and current unsaved values must reach ordinary chat too.
  await page.locator(".focus-dest select").selectOption("chat");
  await composer.fill("Bu öğe hangisi?");await composer.press("Enter");
  await page.getByText("Seçili başlık ve kaydedilmemiş özellikler bana ulaştı.",{exact:true}).waitFor();
  const chat=fixture.chatRequests.at(-1);
  assert.equal(chat.context.secili.etiket,"h1");assert.equal(chat.context.secili.metin,"AI ile güncel");
  assert.equal(chat.context.secili.ozellikler.fontFamily,"Georgia");assert.equal(chat.context.kaydedilmemis,true);
  assert.deepEqual(chat.projectContext.secili,chat.context.secili);
  assert.equal(chat.context.secili.yol.at(-1).tag,"h1");
  // Dismissing new-chat and application-route confirmations must leave the unsaved scene intact.
  await open(scene.getByRole("button",{name:"Küçült",exact:true}));
  await open(page.getByRole("button",{name:"Daha fazla araç",exact:true}));
  await open(page.getByRole("menuitem",{name:"Bu projedeki sohbetler",exact:true}));
  await canceled(()=>open(page.getByRole("menuitem",{name:/Bu projede yeni sohbet/})));
  // Canceling a new project must preserve the existing prompt and must not run its first message here.
  await composer.fill("Bu mevcut projede korunacak istem");
  const existingPrefs=await page.evaluate(()=>localStorage.getItem("gms_studioPrefs"));
  await canceled(()=>page.evaluate(()=>new Promise(resolve=>dispatchEvent(new CustomEvent("gm:act",{detail:{
   a:{t:"sohbetYeni",fresh:true,mod:"planli"},active:()=>true,done:result=>{window.__gmCanceledFresh=result;resolve();}
  }})))));
  assert.equal(await page.evaluate(()=>window.__gmCanceledFresh),false,"iptal sonucu çağırana aktarılır");
  assert.equal(await composer.inputValue(),"Bu mevcut projede korunacak istem");
  assert.equal(await page.evaluate(()=>localStorage.getItem("gms_studioPrefs")),existingPrefs);
  await page.evaluate(()=>dispatchEvent(new CustomEvent("gm:newsess",{detail:{kind:"bos",mode:"planli"}})));
  const newSession=page.getByRole("dialog",{name:"Yeni çalışma",exact:true});
  await newSession.getByLabel("İlk mesaj",{exact:true}).fill("Yeni projede tamamen farklı bir uygulama üret");
  await canceled(()=>open(newSession.getByRole("button",{name:/^Gönder/})));
  await page.waitForTimeout(850);
  assert.equal(fixture.generationRequests.length,0,"iptal edilen başlangıç eski projede AI çağrısı başlatmaz");
  assert.equal(await page.getByLabel("Proje adı",{exact:true}).inputValue(),"Birinci proje");
  assert.equal(await composer.inputValue(),"Bu mevcut projede korunacak istem");
  await open(newSession.getByRole("button",{name:"Vazgeç",exact:true}));
  await composer.fill("");
  await canceled(()=>open(page.getByRole("button",{name:"Araç takımı",exact:true})));
  assert.equal(new URL(page.url()).hash,"#studio");
  // Hash links and browser Back take a separate router path from the application menu.
  await canceled(()=>page.evaluate(()=>{location.hash="araclar";}));
  await page.waitForFunction(()=>location.hash==="#studio");
  await page.evaluate(()=>{history.pushState(null,"","#araclar");history.pushState(null,"","#studio");});
  await canceled(()=>page.goBack());
  await page.waitForFunction(()=>location.hash==="#studio");
  await open(artifact);await canvas.getByRole("heading",{name:"AI ile güncel",exact:true}).waitFor();
  const other={html:documentFor("İkinci proje başlığı"),title:"İkinci proje",draftId:"other-draft",appId:"second-app",kind:"site",msgs:[]};
  fixture.apps.set(other.appId,{id:other.appId,html:other.html,title:other.title,status:"draft"});
  await canceled(()=>dispatchProject(other));
  await canvas.getByRole("heading",{name:"AI ile güncel",exact:true}).waitFor();
  assert.equal(await page.getByLabel("Proje adı",{exact:true}).inputValue(),"Birinci proje");
  // Save to the output, wait for real client persistence, then reload and inspect the rendered result.
  await open(scene.getByRole("button",{name:"Taslağa kaydet",exact:true}));
  await views.getByRole("button",{name:"Önizleme",exact:true}).click();
  await output.getByRole("heading",{name:"AI ile güncel",exact:true}).waitFor();
  await output.getByRole("heading",{name:"Diğer kart",exact:true}).waitFor();
  await waitUntil(()=>fixture.updates.some(app=>app.html.includes("AI ile güncel")),"Tasarımın hesaba kaydı");
  await page.reload();await views.getByRole("button",{name:"Önizleme",exact:true}).click();
  await output.getByRole("heading",{name:"AI ile güncel",exact:true}).waitFor();
  await output.getByRole("heading",{name:"Diğer kart",exact:true}).waitFor();
  // A reply that arrives after accepting a project change may not change the new project or its chat.
  await open(artifact);await open(canvas.getByRole("heading",{name:"AI ile güncel",exact:true}));
  fixture.designHold=delayed();
  await composer.fill("Eski yanıt gecikerek gelsin");await composer.press("Enter");
  await waitUntil(()=>fixture.designRequests.length===2,"Geciken tasarım isteği");
  let accepted=false;page.once("dialog",async dialog=>{accepted=true;await dialog.accept();});
  await dispatchProject(other);await waitUntil(()=>accepted,"Proje değiştirme onayı");
  await views.getByRole("button",{name:"Önizleme",exact:true}).click();
  await output.getByRole("heading",{name:"İkinci proje başlığı",exact:true}).waitFor();
  const completed=page.waitForResponse(response=>response.url().endsWith("/api/ai/design"));
  fixture.designHold.release();fixture.designHold=null;await (await completed).finished();
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(await page.getByLabel("Proje adı",{exact:true}).inputValue(),"İkinci proje");
  await output.getByRole("heading",{name:"İkinci proje başlığı",exact:true}).waitFor();
  assert.equal(await output.getByRole("heading",{name:"Eski projeden geciken yanıt",exact:true}).count(),0);
  assert.equal(await page.getByRole("region",{name:"Stüdyo konuşması"}).getByText(/Seçili öğe taslakta güncellendi/).count(),0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),device+" yatay taşma yok");
  assert.deepEqual(errors,[],device+" tarayıcı hataları");
  if(process.env.GIT8_FOCUS_SCREEN_DIR){fs.mkdirSync(process.env.GIT8_FOCUS_SCREEN_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.GIT8_FOCUS_SCREEN_DIR,"v6271-"+device+".png")});}
  console.log("Geçti:",device,"seçim bağlamı, ilk kayıt, taslak koruması, yeniden açma ve proje yalıtımı");
  await ctx.close();
 }
}finally{
 for(const item of pending)item.release();pending.clear();
 await browser?.close();testServer.closeAllConnections();await new Promise(resolve=>testServer.close(resolve));
}
