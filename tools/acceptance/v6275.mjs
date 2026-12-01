// Görsel Atölyesi için gerçek tarayıcı/piksel kabul testi; canlı hesap veya model isteği yapmaz.
// GIT8_CDN_DIR=<sabit React/ReactDOM/htm dizini> GIT8_CHROMIUM=<chromium> node tools/acceptance/v6275.mjs
// --serve: aynı izole fikstürü elle tarayıcı kontrolü için açar. GIT8_QA_PORT isteğe bağlıdır.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { once } from "node:events";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(fileURLToPath(new URL("../../", import.meta.url)));
const vendor = process.env.GIT8_CDN_DIR;
assert.ok(vendor && fs.existsSync(path.join(vendor,"react.production.min.js")), "GIT8_CDN_DIR sabit yerel React dosyalarını göstermeli.");

const fixture = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Görsel Atölyesi yerel kabul testi</title>
<link rel="stylesheet" href="/catalog/image-workspace.css"><style>
:root{--bg:#101216;--bg2:#1b1d22;--card:#202229;--txt:#fafafa;--mut:#b3b6bd;--line:#4c5059;--fill2:#30343c;--label3:#b3b6bd;--acc:#e8f678;--r-s:8px;--space-4:4px;--space-8:8px;--space-12:12px;--space-16:16px;--app-h:850px}
*{box-sizing:border-box}body{margin:0;font:14px system-ui;background:var(--bg);color:var(--txt)}button,input,select{font:inherit}button{cursor:pointer}#qa-controls{padding:8px;display:flex;flex-wrap:wrap;gap:6px;border-bottom:1px solid var(--line)}#qa-controls button{min-height:36px;background:var(--card);color:var(--txt);border:1px solid var(--line);border-radius:6px}#root{height:max(500px,calc(var(--app-h) - 180px));min-width:0}.btn{min-height:36px;border:0;border-radius:8px;background:#fafafa;color:#17181c;padding:8px 12px}#qa-result{margin:0;padding:8px;white-space:pre-wrap;overflow-wrap:anywhere;max-width:100%;font-size:11px}
</style></head><body>
<div id="qa-controls"><button id="qa-reset">Testi başlat</button><button id="qa-leave">Ayrılmayı dene</button><button id="qa-other">İkinci projeye geç</button><button id="qa-delayed">Geciken görseli aç</button><button id="qa-release">Geciken görseli tamamla</button><button id="qa-save-release">Geciken kaydı tamamla</button><button id="qa-file-release">Geciken dosyayı tamamla</button><button id="qa-upload">Örnek dosya yükle</button><label><input id="qa-delay-save" type="checkbox">Kaydı beklet</label><label><input id="qa-delay-read" type="checkbox">Dosya okumayı beklet</label></div><div id="root"></div><pre id="qa-result" aria-live="polite"></pre>
<script>window.__qaErrors=[];addEventListener('error',event=>window.__qaErrors.push({message:event.message,file:event.filename,line:event.lineno}));addEventListener('unhandledrejection',event=>window.__qaErrors.push({message:String(event.reason)}));</script>
<script src="/vendor/react.production.min.js"></script><script src="/vendor/react-dom.production.min.js"></script><script src="/catalog/image-workspace.js"></script>
<script>
const h=React.createElement,Widget=GM_IMAGE_WORKSPACE({React}),reactRoot=ReactDOM.createRoot(document.getElementById('root'));
const makeImage=(color)=>{const c=document.createElement('canvas');c.width=100;c.height=80;const x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,100,80);x.fillStyle='rgb(200,80,40)';x.fillRect(60,40,40,40);return c.toDataURL('image/png')};
const original=makeImage('rgb(80,100,120)'),other=makeImage('rgb(30,150,70)');
const qa=window.qa={controller:{current:null},source:original,otherSource:other,project:'one',saves:[],downloads:[],uploads:[],toasts:[],dirty:false,leaveResult:null,remoteRelease:null,saveRelease:null,fileRelease:null};
const bytesOf=url=>Uint8Array.from(atob(url.slice(url.indexOf(',')+1)),character=>character.charCodeAt(0));
const nativeAnchorClick=HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click=function(...args){
 if(this.download&&this.href.startsWith('data:image/png;base64,')){
  const bytes=bytesOf(this.href),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  qa.downloads.push({filename:this.download,mime:'image/png',byteLength:bytes.length,signature:Array.from(bytes.slice(0,8)),width:bytes.length>=24?view.getUint32(16):null,height:bytes.length>=24?view.getUint32(20):null});
 }
 return nativeAnchorClick.apply(this,args);
};
const NativeFileReader=FileReader;window.FileReader=class extends NativeFileReader{readAsDataURL(file){if(document.getElementById('qa-delay-read').checked)qa.fileRelease=()=>{qa.fileRelease=null;super.readAsDataURL(file)};else super.readAsDataURL(file)}};
let initial={url:original,name:'test.png'},mount=0;
function render(){reactRoot.render(h(Widget,{key:mount,projectKey:qa.project,initialImage:initial,images:[{url:original,name:'Test görseli'},{url:other,name:'İkinci görsel'}],controllerRef:qa.controller,onDirtyChange:d=>{qa.dirty=d},toast:t=>qa.toasts.push(t),loadRemote:()=>new Promise(resolve=>{qa.remoteRelease=()=>resolve(original)}),onSave:async image=>{const own=qa.project;qa.saves.push({project:own,image});if(document.getElementById('qa-delay-save').checked)await new Promise(resolve=>{qa.saveRelease=resolve});return true}}))}
document.getElementById('qa-reset').onclick=()=>{mount++;qa.project='one';qa.saves=[];qa.downloads=[];qa.uploads=[];qa.toasts=[];qa.leaveResult=null;qa.saveRelease=null;qa.fileRelease=null;document.getElementById('qa-delay-read').checked=false;document.getElementById('qa-delay-save').checked=false;initial={url:original,name:'test.png'};render()};
document.getElementById('qa-leave').onclick=()=>{qa.leaveResult=qa.controller.current.canLeave()};
document.getElementById('qa-other').onclick=()=>{qa.project='two';initial={url:other,name:'other.png'};render()};
document.getElementById('qa-delayed').onclick=()=>{initial={url:'https://qa.invalid/delayed.png',name:'late.png'};render()};
document.getElementById('qa-release').onclick=()=>qa.remoteRelease?.();
document.getElementById('qa-save-release').onclick=()=>qa.saveRelease?.();
document.getElementById('qa-file-release').onclick=()=>qa.fileRelease?.();
document.getElementById('qa-upload').onclick=()=>{
 const file=new File([bytesOf(original)],'sample-fixture.png',{type:'image/png'}),transfer=new DataTransfer();transfer.items.add(file);
 const field=document.querySelector('.gm-image-workspace input[type="file"]');field.files=transfer.files;
 qa.uploads.push({filename:file.name,mime:file.type,byteLength:file.size,project:qa.project});
 field.dispatchEvent(new Event('change',{bubbles:true}));
};
function measure(img){if(!img?.complete||!img.naturalWidth)return null;const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0);const pixel=(a,b)=>Array.from(x.getImageData(a,b,1,1).data);return{width:c.width,height:c.height,pixel10:pixel(10,10),pixel20:pixel(20,20),pixel50:pixel(Math.min(c.width-1,50),Math.min(c.height-1,50))}}
qa.snapshot=()=>({project:qa.project,state:qa.controller.current?.getState(),current:measure(document.querySelector('.iw-paper>img')),original:measure(document.querySelector('.iw-before>img')),saves:qa.saves.map(s=>({project:s.project,width:s.image.width,height:s.image.height,mime:s.image.url.split(';')[0]})),downloads:qa.downloads,uploads:qa.uploads,waitingForFileRead:typeof qa.fileRelease==='function',leaveResult:qa.leaveResult,dirty:qa.dirty,toasts:qa.toasts.slice(-2)});
function viewport(){document.documentElement.style.setProperty('--app-h',innerHeight+'px')}addEventListener('resize',viewport);viewport();render();setInterval(()=>{document.getElementById('qa-result').textContent=JSON.stringify(qa.snapshot(),null,2)},200);
</script></body></html>`;

const server=http.createServer((req,res)=>{
 const pathname=new URL(req.url,"http://127.0.0.1").pathname;
 if(pathname==="/"||pathname==="/image-workspace-fixture.html"){res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});res.end(fixture);return;}
 const files={"/catalog/image-workspace.js":path.join(root,"catalog/image-workspace.js"),"/catalog/image-workspace.css":path.join(root,"catalog/image-workspace.css"),"/vendor/react.production.min.js":path.join(vendor,"react.production.min.js"),"/vendor/react-dom.production.min.js":path.join(vendor,"react-dom.production.min.js")};
 const file=files[pathname];
 if(!file||!fs.existsSync(file)){res.writeHead(404);res.end();return;}
 res.setHeader("Content-Type",file.endsWith(".css")?"text/css":"application/javascript");fs.createReadStream(file).pipe(res);
});
server.listen(Number(process.env.GIT8_QA_PORT)||0,"0.0.0.0");await once(server,"listening");
const origin="http://127.0.0.1:"+server.address().port;
if(process.argv.includes("--serve")){
 console.log("İzole Görsel Atölyesi fikstürü:",origin+"/image-workspace-fixture.html");
 process.on("SIGINT",()=>{server.closeAllConnections();server.close(()=>process.exit(0));});
}else{
 const {chromium}=createRequire(import.meta.url)("playwright");
 let browser;
 const snapshots=[];
 try{
  browser=await chromium.launch({executablePath:process.env.GIT8_CHROMIUM});
  for(const [device,viewport,hasTouch] of [["masaustu",{width:1440,height:1000},false],["ipad",{width:834,height:1112},true],["telefon",{width:390,height:844},true],["dar-telefon",{width:320,height:750},true]]){
   const context=await browser.newContext({viewport,hasTouch,acceptDownloads:true});
   const page=await context.newPage(),errors=[];page.setDefaultTimeout(12000);page.on("pageerror",error=>errors.push(error.message));
   await page.route("https://**/*",route=>route.abort());
   await page.goto(origin);
   const workshop=page.getByRole("region",{name:"Görsel Atölyesi",exact:true});
   const state=()=>page.evaluate(()=>qa.snapshot());
   const waitIdle=()=>page.waitForFunction(()=>qa.controller.current?.getState().width>0&&!qa.controller.current.getState().busy);
   await waitIdle();
   assert.deepEqual((await state()).current,{width:100,height:80,pixel10:[80,100,120,255],pixel20:[80,100,120,255],pixel50:[80,100,120,255]});
   const originalUrl=await page.locator(".iw-paper>img").getAttribute("src");
   await workshop.getByLabel("Kırpma oranı",{exact:true}).selectOption("1");
   await workshop.getByRole("button",{name:"Kırp",exact:true}).click();await waitIdle();
   assert.equal((await state()).current.width,80);assert.equal((await state()).current.height,80);
   await workshop.getByRole("button",{name:"Geri al",exact:true}).click();await waitIdle();
   assert.equal((await state()).current.width,100);assert.equal(await page.locator(".iw-paper>img").getAttribute("src"),originalUrl);
   await workshop.getByLabel("Kırpma oranı",{exact:true}).selectOption("free");
   const box=await workshop.getByRole("group",{name:"Görsel düzenleme tuvali",exact:true}).boundingBox();
   await page.mouse.move(box.x+10/100*box.width,box.y+10/80*box.height);await page.mouse.down();await page.mouse.move(box.x+30/100*box.width,box.y+30/80*box.height,{steps:5});await page.mouse.up();
   await workshop.getByRole("button",{name:"Alanı kaldır",exact:true}).click();await waitIdle();
   assert.equal((await state()).current.pixel20[3],0,"seçilen alan gerçek pikselde saydam");assert.equal((await state()).current.pixel50[3],255,"seçim dışı piksel korunur");
   await workshop.getByRole("button",{name:"Geri al",exact:true}).click();await waitIdle();assert.equal((await state()).current.pixel20[3],255);
   const light=workshop.getByRole("slider",{name:"Görsel ışığı",exact:true});
   for(let step=0;step<40;step++)await light.press("ArrowRight");
   await workshop.getByRole("button",{name:"Uygula",exact:true}).click();await waitIdle();assert.ok((await state()).current.pixel20[0]>100,"ışık gerçek pikseli değiştirir");
   await workshop.getByRole("button",{name:"Önce / Sonra",exact:true}).click();
   const comparison=workshop.getByRole("slider",{name:"Önce ve sonra karşılaştırma",exact:true});
   for(let step=0;step<20;step++)await comparison.press("ArrowLeft");
   assert.ok((await page.locator(".iw-before").getAttribute("style")).includes("70%"));
   assert.deepEqual((await state()).original.pixel20,[80,100,120,255],"ilk görsel değişmeden korunur");
   await workshop.getByRole("button",{name:"Geçmiş",exact:true}).click();await workshop.locator("#image-workspace-history").waitFor();
   assert.ok(await workshop.locator("#image-workspace-history li").count()>=2,"düzenleme geçmişi görünür");
   page.once("dialog",dialog=>dialog.dismiss());await page.locator("#qa-leave").click();assert.equal((await state()).leaveResult,false,"kaydedilmemiş görselden ayrılma iptal edilebilir");
   await workshop.getByRole("button",{name:"Projeye ekle",exact:true}).click();await waitIdle();
   const saved=await page.evaluate(()=>qa.saves.at(-1));assert.equal(saved.image.width,100);assert.equal(saved.image.height,80);assert.match(saved.image.url,/^data:image\/webp;base64,/);
   assert.equal((await state()).dirty,false,"başarılı kayıt düzenlemeyi temiz duruma alır");
   const downloaded=page.waitForEvent("download");await workshop.getByRole("button",{name:"PNG indir",exact:true}).click();
   const download=await downloaded;assert.match(download.suggestedFilename(),/\.png$/);const file=await download.path();assert.equal(fs.readFileSync(file).subarray(1,4).toString(),"PNG");await waitIdle();
   const png=Buffer.from((await page.evaluate(()=>qa.source)).split(",")[1],"base64");
   await workshop.getByLabel("Görsel yükle",{exact:true}).setInputFiles({name:"yeni-test.png",mimeType:"image/png",buffer:png});await waitIdle();assert.deepEqual((await state()).current.pixel20,[80,100,120,255]);
   await page.locator("#qa-delayed").click();await page.waitForFunction(()=>typeof qa.remoteRelease==="function");
   await page.locator("#qa-other").click();await waitIdle();
   await page.locator("#qa-release").click();await page.waitForTimeout(100);
   assert.deepEqual((await state()).current.pixel20,[30,150,70,255],"geciken eski görsel yeni projeyi değiştirmez");
   await page.locator("#qa-reset").click();await waitIdle();
   await workshop.getByRole("button",{name:"Döndür",exact:true}).click();await waitIdle();
   await page.locator("#qa-delay-save").check();await workshop.getByRole("button",{name:"Projeye ekle",exact:true}).click();
   await page.waitForFunction(()=>typeof qa.saveRelease==="function");
   await page.locator("#qa-other").click();await waitIdle();
   await page.locator("#qa-save-release").click();await page.waitForTimeout(100);
   assert.deepEqual((await state()).current.pixel20,[30,150,70,255],"geciken eski kayıt yeni görsel geçmişini değiştirmez");
   assert.equal((await state()).current.width,100);assert.equal((await state()).current.height,80);
   await page.locator("#qa-reset").click();await waitIdle();await page.locator("#qa-delay-read").check();
   await workshop.getByLabel("Görsel yükle",{exact:true}).setInputFiles({name:"geciken-test.png",mimeType:"image/png",buffer:png});
   await page.waitForFunction(()=>typeof qa.fileRelease==="function");
   await page.locator("#qa-other").click();await waitIdle();
   await page.locator("#qa-file-release").click();await page.waitForTimeout(100);
   assert.deepEqual((await state()).current.pixel20,[30,150,70,255],"geciken dosya okuması yeni projede açılmaz");
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),device+" yatay taşma yok");
   assert.deepEqual(errors,[],device+" sayfa hatası yok");snapshots.push({device,...await state()});
   if(process.env.GIT8_IMAGE_SCREEN_DIR){fs.mkdirSync(process.env.GIT8_IMAGE_SCREEN_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.GIT8_IMAGE_SCREEN_DIR,device+"-gorsel-atolyesi.png"),fullPage:true});}
   console.log("Geçti:",device,"kırpma, geri al, saydam kaldırma, ışık, karşılaştırma, kayıt, PNG ve proje yalıtımı");
   await context.close();
  }
  if(process.env.GIT8_IMAGE_REPORT)fs.writeFileSync(process.env.GIT8_IMAGE_REPORT,JSON.stringify(snapshots,null,2));
 }finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
}
