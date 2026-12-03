// Model performansı ve ortak menü yüzeylerinin okunabilirlik kabul testi.
// Yerel HTTP yanıtları kullanır; canlı hesap, model veya mikrofon çağrısı yapmaz.
// Çalıştırma: GIT8_CHROMIUM=/path/to/chromium node tools/acceptance/v6264.mjs
// GIT8_CDN_DIR varsa sabitlenmiş React/htm dosyaları bu klasörden karşılanır.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { once } from "node:events";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { chromium }=createRequire(import.meta.url)("playwright");
const root=path.resolve(fileURLToPath(new URL("../../",import.meta.url)));
const version=fs.readFileSync(path.join(root,"index.html"),"utf8").match(/const VERSION="([^"]+)"/)[1];
const vendor=process.env.GIT8_CDN_DIR;
const user={id:"qa-opacity",email:"opacity@example.test",name:"Pencere testi",credits:100};
const model={id:"claude-sonnet-5-5",name:"Claude Sonnet",tier:"hizli",credits:1};
const project={html:'<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pencere testi</title></head><body><h1>Arka sayfa yazısı</h1><p>Bu yazı açılan pencerenin içinden görünmemeli.</p></body></html>',title:"Pencere testi",draftId:"opacity-draft",appId:"opacity-app",kind:"site",msgs:[{role:"user",content:"Model performansını inceleyelim."},{role:"assistant",content:"Arka sohbet metni pencereyle karışmamalı."}]};
let app,aiRequests=0;
const server=http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,"http://127.0.0.1");
  const json=(data,status=200)=>{res.writeHead(status,{"Content-Type":"application/json"});res.end(JSON.stringify(data));};
  const readBody=async()=>{let raw="";for await(const chunk of req)raw+=chunk;return raw?JSON.parse(raw):{};};
  if(url.pathname==="/config.js"){res.setHeader("Content-Type","application/javascript");return res.end("window.GMS_CONFIG={api:location.origin}");}
  if(url.pathname==="/sw.js"){res.writeHead(404);return res.end();}
  if(url.pathname==="/api/health")return json({ok:true,ai:true,engine:true,build:version});
  if(["/api/me","/api/auth/me"].includes(url.pathname))return json({...user,user});
  if(["/api/models","/api/ai/models"].includes(url.pathname))return json({default:model.id,platform:[model],byok:[],tiers:{hizli:1}});
  if(url.pathname.startsWith("/api/git/")||/^\/api\/apps\/[^/]+\/git(?:\/|$)/.test(url.pathname))return json({setup:"repository",branches:[],defaultBranch:"main"});
  if(req.method==="POST"&&url.pathname.startsWith("/api/ai/")){aiRequests++;return json({error:"Bu kontrolde model çağrısı başlamamalı."},409);}
  if(url.pathname==="/api/apps/opacity-app"){
   if(req.method==="PUT")app={...app,...await readBody(),id:"opacity-app"};
   return json({app});
  }
  if(url.pathname==="/api/apps")return json({apps:[app]});
  if(url.pathname.startsWith("/api/"))return json({});
  const file=path.resolve(root,"."+(url.pathname==="/"?"/index.html":decodeURIComponent(url.pathname)));
  if(!file.startsWith(root+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile()){res.writeHead(404);return res.end();}
  const types={".html":"text/html;charset=utf-8",".js":"application/javascript",".css":"text/css",".json":"application/json",".svg":"image/svg+xml"};
  res.setHeader("Content-Type",types[path.extname(file)]||"application/octet-stream");fs.createReadStream(file).pipe(res);
 }catch(error){res.writeHead(500,{"Content-Type":"application/json"});res.end(JSON.stringify({error:error.message}));}
});
server.listen(0,"127.0.0.1");await once(server,"listening");
const origin="http://127.0.0.1:"+server.address().port;
const alpha=color=>{const parts=(color.match(/[\d.]+/g)||[]).map(Number);return parts.length>3?parts[3]:1;};
const contrast=(foreground,background)=>{
 const light=color=>{const [r,g,b]=(color.match(/[\d.]+/g)||[]).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});return .2126*r+.7152*g+.0722*b;};
 const a=light(foreground),b=light(background);return(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
};
const settle=locator=>locator.evaluate(el=>Promise.all(el.getAnimations().filter(a=>a.effect?.getComputedTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{}))));
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.GIT8_CHROMIUM});
 for(const [device,viewport,hasTouch]of[["masaustu",{width:1440,height:1000},false],["telefon",{width:390,height:844},true]]){
  app={...project,id:"opacity-app",status:"draft"};aiRequests=0;
  const ctx=await browser.newContext({viewport,hasTouch});
  if(vendor)await ctx.route("https://**/*",route=>{const url=new URL(route.request().url()),file=path.join(vendor,path.basename(url.pathname));return url.hostname==="unpkg.com"&&fs.existsSync(file)?route.fulfill({path:file,contentType:"application/javascript"}):route.fulfill({status:200,body:"",contentType:"text/css"});});
  const page=await ctx.newPage(),errors=[];page.setDefaultTimeout(12000);page.on("pageerror",error=>errors.push(error.message));
  await page.addInitScript(({version,project})=>{
   if(top!==self)return;
   for(const[key,value]of Object.entries({tok:"local-opacity-fixture",seenVer:version,nrSeen:true,tourDone:true,installSnooze:9e15,studioPrefs:{mode:"hizli",autoMode:false},"studio:qa-opacity":project}))localStorage.setItem("gms_"+key,JSON.stringify(value));
  },{version,project});
  const open=locator=>hasTouch?locator.tap():locator.click();
  await page.goto(origin+"/#studio?fixture=studio");
  await page.locator("form.gbox:visible").first().waitFor();
  await page.evaluate(project=>dispatchEvent(new CustomEvent("gm:studio",{detail:{...project,openWorkspace:true}})),project);
  const modelSelect=page.locator("form.gbox:visible .model-choice-button").first();await modelSelect.waitFor();
  await open(modelSelect);
  const menu=page.getByRole("dialog",{name:"Dil modeli seç",exact:true});await menu.waitFor();await settle(menu);
  const menuStyle=await menu.evaluate(el=>{const s=getComputedStyle(el),label=el.querySelector("h2"),r=el.getBoundingClientRect();return{bg:s.backgroundColor,fg:getComputedStyle(label).color,opacity:s.opacity,x:r.x,right:r.right,width:r.width};});
  assert.equal(alpha(menuStyle.bg),1,device+" model menüsü opak");
  assert.equal(Number(menuStyle.opacity),1,device+" menü içeriği saydam değil");
  assert.ok(contrast(menuStyle.fg,menuStyle.bg)>=4.5,device+" model menüsü metni okunur");
  assert.ok(menuStyle.x>=-1&&menuStyle.right<=viewport.width+1,device+" model menüsü ekran genişliğine sığar");
  await open(menu.getByRole("button",{name:"Model performansı",exact:true}));
  const dialog=page.getByRole("dialog",{name:"Model performansı",exact:true});await dialog.waitFor();await settle(dialog);
  const surface=await dialog.evaluate(el=>{
   const s=getComputedStyle(el),heading=el.querySelector("h2"),h=getComputedStyle(heading),r=heading.getBoundingClientRect(),d=el.getBoundingClientRect();
   return{bg:s.backgroundColor,fg:h.color,opacity:s.opacity,modal:el.matches(":modal"),focusInside:el.contains(document.activeElement),backdrop:getComputedStyle(el,"::backdrop").backgroundColor,hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),x:d.x,right:d.right,bottom:d.bottom};
  });
  assert.equal(alpha(surface.bg),1,device+" ortak pencere zemini opak");
  assert.equal(Number(surface.opacity),1,device+" pencere içeriği saydam değil");
  assert.ok(contrast(surface.fg,surface.bg)>=4.5,device+" pencere başlığı okunur");
  assert.ok(surface.modal&&surface.hit,device+" pencere native üst katmanda erişilebilir");
  assert.ok(surface.focusInside,device+" açılınca klavye odağı pencerenin içinde");
  assert.ok(alpha(surface.backdrop)>0&&alpha(surface.backdrop)<1,device+" arka karartma perdesi yarı saydam");
  assert.ok(surface.x>=-1&&surface.right<=viewport.width+1&&surface.bottom<=viewport.height+1,device+" pencere ekrana sığar");
  const screens=process.env.GIT8_OPACITY_SCREEN_DIR||path.join(root,"validation/screens/v6264");fs.mkdirSync(screens,{recursive:true});
  await page.screenshot({path:path.join(screens,device+"-model-performansi.png")});
  await dialog.getByRole("button",{name:"Kapat",exact:true}).focus();await page.keyboard.press("Escape");await dialog.waitFor({state:"hidden"});
  assert.equal(await page.locator("dialog:modal").count(),0,device+" Escape modalı ve perdeyi kapatır");
  assert.equal(await modelSelect.isEnabled(),true,device+" pencere kapandıktan sonra model seçici kullanılabilir");
  // Reopen with the keyboard and verify the explicit close control too.
  await modelSelect.focus();await page.keyboard.press("Enter");await menu.waitFor();
  await open(menu.getByRole("button",{name:"Model performansı",exact:true}));await dialog.waitFor();
  await open(dialog.getByRole("button",{name:"Kapat",exact:true}));await dialog.waitFor({state:"hidden"});
  assert.equal(aiRequests,0,device+" okunabilirlik kontrolü üretim başlatmadı");
  assert.deepEqual(errors,[],device+" uygulama sayfa hatası yok");
  await ctx.close();console.log("Geçti:",device,"opak model menüsü/penceresi, kontrast, odak, Escape ve karartma");
 }
}finally{
 await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
}
