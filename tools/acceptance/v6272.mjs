// Tam ekran çalışma alanı, açılır araçlar ve hata kayıtları için tarayıcı kabul testi.
// Yerel HTTP yanıtları ve sahte ses tanıma kullanır; model, mikrofon ve canlı hesap çağrısı yapmaz.
// Çalıştırma: GIT8_CHROMIUM=/path/to/chromium node tools/acceptance/v6272.mjs
// GIT8_CDN_DIR varsa sabitlenmiş React/htm dosyaları bu klasörden karşılanır.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { once } from "node:events";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = path.resolve(fileURLToPath(new URL("../../", import.meta.url)));
const version = fs.readFileSync(path.join(root,"index.html"),"utf8").match(/const VERSION\s*=\s*"([^"]+)"/)[1];
const vendor = process.env.GIT8_CDN_DIR;
const user = {id:"qa-layout",email:"layout@example.test",name:"Yerleşim testi",credits:100};
const model = {id:"claude-sonnet-5-5",name:"Claude Sonnet",tier:"hizli",credits:1};
const testError = "Deneme: kayıt bağlantısı eksik";
const document = '<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Yerleşim testi</title><style>body{font:18px system-ui;background:#fff;color:#172b40;margin:0;padding:24px}button{padding:12px}</style></head><body><main><h1 id="title">Çalışma alanı</h1><button id="error">Hata kaydı üret</button></main><script>document.getElementById("error").onclick=()=>console.error('+JSON.stringify(testError)+');</script></body></html>';
const project = {html:document,title:"Yerleşim testi",draftId:"layout-draft",appId:"layout-app",kind:"site",msgs:[{role:"user",content:"İlk yazılı mesaj"},{role:"assistant",content:"Çalışma alanı hazır."}]};
const pending = new Set();
function gate(){let release;const promise=new Promise(resolve=>{release=resolve});const item={promise,release(){pending.delete(item);release();}};pending.add(item);return item;}
const waitUntil = async (check,label) => {const end=Date.now()+12000;while(!check()){if(Date.now()>end)throw Error("Zaman aşımı: "+label);await new Promise(resolve=>setTimeout(resolve,25));}};
let fixture;
const server=http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,"http://127.0.0.1"),json=(data,status=200)=>{res.writeHead(status,{"Content-Type":"application/json"});res.end(JSON.stringify(data));};
  const readBody=async()=>{let raw="";for await(const chunk of req)raw+=chunk;return raw?JSON.parse(raw):{};};
  if(url.pathname==="/config.js"){res.setHeader("Content-Type","application/javascript");return res.end("window.GMS_CONFIG={api:location.origin}");}
  if(url.pathname==="/sw.js"){res.writeHead(404);return res.end();}
  if(url.pathname==="/api/health")return json({ok:true,ai:true,engine:true,build:version});
  if(["/api/me","/api/auth/me"].includes(url.pathname))return json({...user,user});
  if(["/api/models","/api/ai/models"].includes(url.pathname))return json({default:model.id,platform:[model],byok:[],tiers:{hizli:1}});
  if(url.pathname.startsWith("/api/git/")||/^\/api\/apps\/[^/]+\/git(?:\/|$)/.test(url.pathname))return json({setup:"repository",branches:[],defaultBranch:"main"});
  if(url.pathname==="/api/design-skills")return json({skills:[]});
  if(url.pathname==="/api/ai/copilot"){
   fixture.requests.push({path:url.pathname,body:await readBody()});
   const hold=fixture.chatHold;if(hold)await hold.promise;
   return json({reply:"İsteğin alındı; seçili tasarım korunuyor.",credits:100});
  }
  if(req.method==="POST"&&url.pathname.startsWith("/api/ai/")){
   fixture.requests.push({path:url.pathname,body:await readBody()});
   return json({error:"Bu kontrolde üretim başlamamalı."},409);
  }
  if(url.pathname==="/api/apps/layout-app"){
   if(req.method==="PUT")fixture.app={...fixture.app,...await readBody(),id:"layout-app"};
   return json({app:fixture.app});
  }
  if(url.pathname==="/api/apps")return json({apps:[fixture.app]});
  if(url.pathname.startsWith("/api/"))return json({});
  const file=path.resolve(root,"."+(url.pathname==="/"?"/index.html":decodeURIComponent(url.pathname)));
  if(!file.startsWith(root+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile()){res.writeHead(404);return res.end();}
  const types={".html":"text/html;charset=utf-8",".js":"application/javascript",".css":"text/css",".json":"application/json",".svg":"image/svg+xml"};
  res.setHeader("Content-Type",types[path.extname(file)]||"application/octet-stream");fs.createReadStream(file).pipe(res);
 }catch(error){res.writeHead(500,{"Content-Type":"application/json"});res.end(JSON.stringify({error:error.message}));}
});
server.listen(0,"127.0.0.1");await once(server,"listening");
const origin="http://127.0.0.1:"+server.address().port;

const contrast = (foreground,background) => {
 const light=color=>{const [r,g,b]=(color.match(/[\d.]+/g)||[]).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});return .2126*r+.7152*g+.0722*b;};
 const a=light(foreground),b=light(background);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
};
const assertBubble=async(locator,label)=>{
 const style=await locator.evaluate(el=>{const s=getComputedStyle(el);return {fg:s.color,bg:s.backgroundColor};});
 const rgb=style.bg.match(/[\d.]+/g).slice(0,3).map(Number),fg=style.fg.match(/[\d.]+/g).slice(0,3).map(Number);
 assert.ok(rgb[2]>rgb[0]&&rgb[2]>rgb[1],label+" mavi zemin");
 assert.ok(fg.every(c=>c>=240),label+" beyaz metin");
 assert.ok(contrast(style.fg,style.bg)>=4.5,label+" metin kontrastı en az4.5:1");
 return style;
};
const alpha=color=>{const parts=(color.match(/[\d.]+/g)||[]).map(Number);return parts.length>3?parts[3]:1;};
async function checkPopupSurfaces(page,open,label){
 await open(page.locator('.ws-in button[title="Dil modeli seç"]'));
 const menu=page.locator('.ccpop[role="menu"]');await menu.waitFor();
 await menu.evaluate(el=>Promise.all(el.getAnimations().filter(a=>a.effect?.getComputedTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{}))));
 const menuStyle=await menu.evaluate(el=>{const s=getComputedStyle(el);return {bg:s.backgroundColor,opacity:s.opacity};});
 assert.equal(alpha(menuStyle.bg),1,label+" model menüsü opak");
 assert.equal(Number(menuStyle.opacity),1,label+" menü içeriği saydam değil");
 await open(menu.getByRole("menuitem",{name:/Model performansı/}));
 const dialog=page.getByRole("dialog",{name:"Model performansı",exact:true});await dialog.waitFor();
 const surface=await dialog.evaluate(el=>{
  const s=getComputedStyle(el),heading=el.querySelector("h2"),h=getComputedStyle(heading),r=heading.getBoundingClientRect();
  let background=s.backgroundColor;
  for(let node=heading;node&&node!==el;node=node.parentElement){const bg=getComputedStyle(node).backgroundColor,parts=(bg.match(/[\d.]+/g)||[]).map(Number);if(parts.length===3||parts[3]===1){background=bg;break;}}
  return {bg:s.backgroundColor,opacity:s.opacity,heading:h.color,headingBackground:background,modal:el.matches(":modal"),backdrop:getComputedStyle(el,"::backdrop").backgroundColor,hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
 });
 assert.equal(alpha(surface.bg),1,label+" ortak pencere zemini opak");
 assert.equal(Number(surface.opacity),1,label+" pencere metni soluk değil");
 assert.ok(contrast(surface.heading,surface.headingBackground)>=4.5,label+" pencere başlığı okunur");
 assert.ok(surface.modal&&surface.hit,label+" pencere üst katmanda ve erişilebilir");
 assert.ok(alpha(surface.backdrop)>0&&alpha(surface.backdrop)<1,label+" yalnız arka perde yarı saydam");
 await open(dialog.getByRole("button",{name:"Kapat",exact:true}));await dialog.waitFor({state:"hidden"});
}

let browser;
try{
 browser=await chromium.launch({executablePath:process.env.GIT8_CHROMIUM});
 for(const [device,viewport,hasTouch] of [["masaustu",{width:1440,height:1000},false],["telefon",{width:390,height:844},true]]){
  fixture={app:{...project,id:"layout-app",status:"draft"},requests:[],chatHold:null};
  const ctx=await browser.newContext({viewport,hasTouch});
  if(vendor)await ctx.route("https://**/*",route=>{const url=new URL(route.request().url()),file=path.join(vendor,path.basename(url.pathname));return url.hostname==="unpkg.com"&&fs.existsSync(file)?route.fulfill({path:file,contentType:"application/javascript"}):route.fulfill({status:200,body:"",contentType:"text/css"});});
  const page=await ctx.newPage(),errors=[];page.setDefaultTimeout(12000);page.on("pageerror",error=>errors.push(error.message));
  await page.addInitScript(({version,project})=>{
   if(top!==self)return;
   for(const [key,value]of Object.entries({tok:"local-layout-fixture",seenVer:version,nrSeen:true,tourDone:true,installSnooze:9e15,studioPrefs:{mode:"hizli",autoMode:false},"studio:qa-layout":project}))localStorage.setItem("gms_"+key,JSON.stringify(value));
   window.SpeechRecognition=class{
    start(){window.__layoutSpeech=this;this.onstart?.();}
    stop(){this.onend?.();}
   };
  },{version,project});
  const open=locator=>hasTouch?locator.tap():locator.click();
  await page.goto(origin+"/#studio");
  const views=page.getByRole("navigation",{name:"Proje görünümü"});
  await views.getByRole("button",{name:"Tasarım",exact:true}).waitFor();

  // Assertions below exercise user-visible layout and request boundaries.
  // Kept separate from v6271's save-race, cancellation and late-response regression scenarios.
  await checkLayout({page,open,views,viewport,device});
  assert.deepEqual(errors,[],device+" uygulama sayfa hatası yok");
  await ctx.close();
  console.log("Geçti:",device,"alt sohbet, açılır araçlar, hata isteği, mesaj görünümü ve durum göstergesi");
 }
}finally{
 for(const item of pending)item.release();
 await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
}

async function checkLayout({page,open,views,viewport,device}){
 await open(views.getByRole("button",{name:"Tasarım",exact:true}));
 const scene=page.getByRole("region",{name:"Tasarım sahnesi"}),canvas=scene.frameLocator('iframe[title="Tasarım tuvali"]');
 const board=scene.locator(".ds-viewport"),inspector=scene.locator("#scene-inspector"),tools=scene.locator('[aria-controls="scene-inspector"]');
 const history=page.locator("#studio-chat-history"),historyToggle=page.locator("#focus-history-toggle"),composer=page.locator("textarea.gta");
 const visibleDot=page.locator(".studio-focus .work-pulse:visible");
 await canvas.getByRole("heading",{name:"Çalışma alanı",exact:true}).waitFor();
 assert.equal(await inspector.isVisible(),false,"özellikler başlangıçta kapalı");
 assert.equal(await history.isVisible(),false,"geçmiş başlangıçta kapalı");
 const base=await board.boundingBox(),inputBox=await composer.boundingBox(),sendBox=await page.locator(".studio-focus .gsend").boundingBox();
 assert.ok(base.width>=viewport.width*.85,"tuval ekran genişliğinin en az%85'i");
 assert.ok(base.height>=viewport.height*.4,"tuval çalışma yüksekliğini korur");
 assert.ok(inputBox.y>=base.y+base.height-1,"yazma alanı tuvalin altında");
 assert.ok(sendBox.y+sendBox.height<=viewport.height+1,"Gönder ekranda erişilebilir");
 assert.equal(await visibleDot.count(),0,"boşta etkinlik noktası yok");
 await checkPopupSurfaces(page,open,device+" tam ekran");

 await open(canvas.getByRole("heading",{name:"Çalışma alanı",exact:true}));
 await scene.locator(".ds-selected").filter({hasText:"Çalışma alanı"}).waitFor();
 assert.equal(await inspector.isVisible(),false,"öğe seçmek araçları kendiliğinden açmaz");
 await open(tools);await inspector.waitFor();
 assert.ok(Math.abs((await board.boundingBox()).width-base.width)<1,"özellikler açıkken tuval daralmaz");
 await scene.getByLabel("Metin",{exact:true}).focus();await page.keyboard.press("Escape");
 assert.equal(await inspector.isVisible(),false,"Escape önce özellikleri kapatır");
 assert.equal(await scene.isVisible(),true,"Escape sahneden ayrılmaz");
 assert.equal(await tools.getAttribute("aria-expanded"),"false");

 await open(historyToggle);await history.waitFor();
 const writtenStyle=await assertBubble(history.locator(".studio-user-message>.studio-message-text").filter({hasText:"İlk yazılı mesaj"}),"yazılı mesaj");
 assert.ok(Math.abs((await board.boundingBox()).width-base.width)<1,"sohbet geçmişi tuvali daraltmaz");
 await historyToggle.focus();await page.keyboard.press("Escape");
 assert.equal(await history.isVisible(),false,"Escape geçmişi kapatır");
 assert.equal(await scene.isVisible(),true,"geçmiş kapanırken sahne korunur");

 // The request is held so the activity indicator must track real pending work.
 await page.locator(".focus-dest select").selectOption("chat");
 await open(historyToggle);
 fixture.chatHold=gate();await composer.fill("Seçili başlığı açıkla");await composer.press("Enter");
 await waitUntil(()=>fixture.requests.length===1,"Sohbet isteği");
 // Closing history while a response is pending must still show the eventual unread badge.
 await open(historyToggle);
 await visibleDot.first().waitFor();
 assert.notEqual(await visibleDot.first().evaluate(el=>getComputedStyle(el).animationName),"none","beklerken nokta hareketli");
 await page.emulateMedia({reducedMotion:"reduce"});
 assert.equal(await visibleDot.first().evaluate(el=>getComputedStyle(el).animationName),"none","azaltılmış harekette nabız yok");
 await page.emulateMedia({reducedMotion:"no-preference"});
 fixture.chatHold.release();fixture.chatHold=null;
 await historyToggle.getByText("Yeni yanıt",{exact:true}).waitFor();
 assert.equal(await history.isVisible(),false,"yanıt geçmişi zorla açmaz");
 assert.equal(await visibleDot.count(),0,"yanıt bitince etkinlik noktası durur");
 await open(historyToggle);await history.getByText("İsteğin alındı; seçili tasarım korunuyor.",{exact:true}).waitFor();
 assert.equal(await historyToggle.getByText("Yeni yanıt",{exact:true}).count(),0,"yanıt görüldüğünde bildirim temizlenir");
 await assertBubble(history.locator(".studio-user-message>.studio-message-text").filter({hasText:"Seçili başlığı açıkla"}),"yeni yazılı mesaj");
 await open(historyToggle);

 // Speech is simulated locally; no browser microphone permission or audio capture.
 await open(page.getByRole("button",{name:"Sesle yaz",exact:true}));await visibleDot.first().waitFor();
 await page.evaluate(()=>{const r=window.__layoutSpeech;r.onresult({results:[Object.assign([{transcript:"Sesli mesaj örneği"}],{isFinal:true})]});r.stop();});
 await page.waitForFunction(()=>document.querySelector("textarea.gta").value==="Sesli mesaj örneği");
 assert.equal(await visibleDot.count(),0,"ses tanıma bittiğinde nokta durur");
 fixture.chatHold=gate();await composer.press("Enter");await waitUntil(()=>fixture.requests.length===2,"Sesle yazılmış sohbet isteği");
 fixture.chatHold.release();fixture.chatHold=null;await historyToggle.getByText("Yeni yanıt",{exact:true}).waitFor();
 await open(historyToggle);
 const voiceStyle=await assertBubble(history.locator(".studio-user-message>.studio-message-text").filter({hasText:"Sesli mesaj örneği"}),"sesle yazılan mesaj");
 assert.deepEqual(voiceStyle,writtenStyle,"yazı ve ses aynı mesaj görünümünü kullanır");
 await open(historyToggle);
 const screens=process.env.GIT8_LAYOUT_SCREEN_DIR||path.join(root,"validation/screens/v6272");fs.mkdirSync(screens,{recursive:true});
 await page.screenshot({path:path.join(screens,device+"-tam-ekran.png")});
 await open(scene.getByRole("button",{name:"Sahneyi kapat",exact:true}));

 await open(views.getByRole("button",{name:"Konuşma",exact:true}));
 await history.waitFor();
 assert.deepEqual(await assertBubble(history.locator(".studio-user-message>.studio-message-text").filter({hasText:"Sesli mesaj örneği"}),"normal sohbet mesajı"),voiceStyle);
 await checkPopupSurfaces(page,open,device+" normal sohbet");
 await open(views.getByRole("button",{name:"Önizleme",exact:true}));
 const stage=page.locator("#studio-output"),preview=stage.frameLocator('iframe[title="Önizleme"]');
 const extra=stage.locator("#preview-extra-tools"),previewTools=stage.locator('[aria-controls="preview-extra-tools"]'),diagnostics=stage.getByRole("log",{name:"Hata ve kayıtlar"});
 assert.equal(await extra.isVisible(),false,"normal görünümde yardımcılar başlangıçta kapalı");
 assert.equal(await diagnostics.count(),0,"hata paneli başlangıçta kapalı");
 await open(preview.getByRole("button",{name:"Hata kaydı üret",exact:true}));
 await previewTools.getByLabel("1 hata",{exact:true}).waitFor();
 assert.equal(await diagnostics.count(),0,"hata yalnız küçük bildirim gösterir");
 await open(previewTools);await extra.waitFor();
 await open(stage.locator('[aria-controls="preview-diagnostics"]'));await diagnostics.getByText(testError,{exact:true}).waitFor();
 const requestCount=fixture.requests.length;
 await open(diagnostics.getByRole("button",{name:"Hataları düzelt",exact:true}));
 assert.ok((await composer.inputValue()).includes(testError),"hata düzeltme isteği yazma alanına aktarılır");
 await page.waitForTimeout(150);
 assert.equal(fixture.requests.length,requestCount,"Hataları düzelt yalnız isteği hazırlar, üretim başlatmaz");
 assert.equal(await diagnostics.count(),0,"istek hazırlanırken hata paneli kapanır");
 await stage.locator('[aria-controls="preview-diagnostics"]').focus();await page.keyboard.press("Escape");
 assert.equal(await extra.isVisible(),false,"Escape ek önizleme araçlarını kapatır");
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),device+" yatay taşma yok");
 await page.screenshot({path:path.join(screens,device+"-normal-onizleme.png")});
}
