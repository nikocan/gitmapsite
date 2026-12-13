// GIT8_CDN_DIR contains the three pinned UMD dependencies from index.html.
// Optional: pass local JPEG paths to run additional selection tests without uploading them.
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { basename, join, resolve, sep } from "node:path";
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { once } from "node:events";
import { buildLiveProxyPage, registerWebExplorer } from "../../server/web-explorer.mjs";

const require = createRequire(import.meta.url);
const { webkit, chromium } = require("playwright");
const browser = process.env.CHROMIUM ? await chromium.launch({ executablePath:process.env.CHROMIUM }) : await webkit.launch();
const root = resolve("."), origin = "http://127.0.0.1:8880";
const files = process.argv.slice(2);
// Always exercise the full workflow, including a real local page and a source edit.
// Only the Explorer handlers below run on the server. Identity, search and AI are fixtures.
const sample="templates/previews/adisyon-atelier.webp";
const hero="brand/ecosystem/dot-ecosystem-hero.jpg";
const cases=[sample,sample,hero,...files];
const site="https://workshop.example.org";
const paths=new Map([
  ["/kurumsal/",["kurumsal/index.html","text/html"]],
  ["/"+hero,[hero,"image/jpeg"]],
  ["/brand/ecosystem/field-ipad-flow.jpg",["brand/ecosystem/field-ipad-flow.jpg","image/jpeg"]]
]);
const server=createServer((req,res)=>{
  const asset=paths.get(req.url);
  if (!asset) return res.writeHead(404).end();
  res.writeHead(200,{"Content-Type":asset[1]});
  res.end(readFileSync(asset[0]));
});
server.listen(0,"127.0.0.1");
await once(server,"listening");
// Map only these repository assets to the ephemeral loopback server in the test.
async function localGet(input) {
  const url=new URL(input);
  assert.equal(url.origin,site);
  assert.ok(paths.has(url.pathname));
  const res=await fetch("http://127.0.0.1:"+server.address().port+url.pathname,{redirect:"error"});
  return {url:url.href,status:res.status,type:res.headers.get("content-type"),buf:Buffer.from(await res.arrayBuffer())};
}
const routes=new Map();
registerWebExplorer({get:localGet,route:(method,path,handler)=>routes.set(method+" "+path,handler),
  need:(ok,status,message)=>{if(!ok)throw Object.assign(new Error(message),{status})}});

const gallery = "https://gallery.example.org/";
const photo = gallery+"shot.jpg";
const live = await buildLiveProxyPage('<html><body><a href="/more">Detay</a><a href="/other"><img style="width:100%" src="/shot.jpg" alt="Mobil ekranlar"></a></body></html>', gallery, {});
async function check(file, index) {
  const real=index===2, target=real?site+"/kurumsal/":gallery;
  const selected=real?site+"/"+hero:photo;
  const bytes = readFileSync(file), mime = file.endsWith(".webp") ? "image/webp" : "image/jpeg";
  const [width,height] = [[834,1194],[390,844],[1194,834],[1440,900]][index%4];
  const context = await browser.newContext({viewport:{width,height},hasTouch:width<1200,reducedMotion:"reduce"});
  const page = await context.newPage(), errors=[], requests=[];
  page.on("pageerror", e=>errors.push(e.message));
  page.setDefaultTimeout(20000);
  const notification=page.getByRole("dialog",{name:"Bildirim izni"});
  await page.addLocatorHandler(notification,async()=>{
    await notification.getByRole("button",{name:"Şimdi değil"}).click();
  });
  await page.addInitScript(()=>{
    if (window.top !== window) return;
    localStorage.gms_seenVer='"999"';
    localStorage.gms_tok='"local-workshop"';
    localStorage.gms_nrSeen="true";
    sessionStorage.gmWelcomeGuest="1";
  });
  await context.route("**/*",async route=>{
    const req=route.request(), url=new URL(req.url()), path=url.pathname;
    if (["blob:","data:"].includes(url.protocol)) return route.continue();
    const json=value=>route.fulfill({json:value});
    if (url.hostname==="unpkg.com") return route.fulfill({path:join(process.env.GIT8_CDN_DIR,basename(path)),contentType:"application/javascript"});
    if (real && url.origin===site && paths.has(path)) {
      const asset=await localGet(url);
      return route.fulfill({body:asset.buf,contentType:asset.type});
    }
    if (url.href===photo) return route.fulfill({body:bytes,contentType:mime});
    if (url.origin!==origin) return route.fulfill({body:""});
    if (path==="/config.js") return route.fulfill({contentType:"application/javascript",body:"window.GMS_CONFIG={api:location.origin};"});
    if (path.startsWith("/api/")) {
      if (path==="/api/auth/me"||path==="/api/me") return json({user:{id:"qa",name:"QA",credits:200,verified:true}});
      if (path==="/api/health") return json({ok:true,ai:true,build:"8.8.0"});
      if (path==="/api/ai/models"||path==="/api/models") return json({platform:[{id:"qa-model",name:"Yerel test",tier:"hizli",credits:1}],byok:[],default:"qa-model",tiers:{hizli:1}});
      if (real && ["/api/explorer/live","/api/explorer/reference-image"].includes(path)) {
        const body=req.postDataJSON();
        if (path.endsWith("reference-image")) requests.push({path,body});
        const result=await routes.get("POST "+path)({user:{id:"qa"},body});
        if (result.data) assert.equal(result.data,"data:image/jpeg;base64,"+bytes.toString("base64"));
        return json(result);
      }
      if (path==="/api/explorer/live") {
        if (req.postDataJSON().url===gallery+"blocked")
          return route.fulfill({status:422,json:{error:"Site doğrulama istiyor."}});
        return json({page:live});
      }
      if (path==="/api/research/web") return json({images:[{url:photo,title:"Mobil ekranlar"}]});
      if (path==="/api/explorer/reference-image") {
        requests.push({path,body:req.postDataJSON()});
        return json({data:"data:"+mime+";base64,"+bytes.toString("base64")});
      }
      if (["/api/ai/copilot","/api/ai/generate","/api/ai/plan"].includes(path)) {
        requests.push({path,body:req.postDataJSON()});
        if (path.endsWith("plan")) return json({plan:"- Ekranı düzenle\n- Geçişleri doğrula"});
        const result={t:"done",reply:"Görsel açıklaması",html:`<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Örnek</title>
          <style>main{margin:auto;max-width:42rem;padding:1rem}button{padding:1rem}</style></head>
          <body><main><h1>Atölye örneği</h1><button onclick="this.textContent='Tamam'">Devam</button></main></body></html>`};
        return route.fulfill({contentType:"text/event-stream",body:"data: "+JSON.stringify(result)+"\n\n"});
      }
      return json({items:[],apps:[],projects:[],messages:[],providers:[],jobs:[],tasks:[],reminders:[],total:0});
    }
    const local=resolve(root,"."+(path==="/"?"/index.html":path));
    if (local.startsWith(root+sep)&&!path.includes("/.")&&path!=="/sw.js"&&statSync(local,{throwIfNoEntry:false})?.isFile()) return route.fulfill({path:local});
    return route.fulfill({status:404,body:""});
  });
  try {
    await Promise.all([page.waitForResponse(r=>r.url().endsWith("/api/auth/me")),page.goto(origin+"/#ana")]);
    await page.waitForSelector(".gm-live-trigger",{state:"attached"});
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
    await page.evaluate(url=>dispatchEvent(new CustomEvent("gm:dot-open",{detail:{tab:"web",query:url}})),target);
    const frame=page.locator(".gm-dot-web-frame");
    await frame.waitFor();
    assert.equal(await frame.getAttribute("sandbox"),"allow-scripts");
    await page.evaluate(url=>window.postMessage({gm:"explorer",type:"workshop-image",url,imageUrl:url+"fake.jpg"},"*"),target);
    const download=page.getByRole("button",{name:"İndir ve Atölye’de aç"});
    const img=frame.contentFrame().locator(real?"img[src$='dot-ecosystem-hero.jpg']":"img").first();
    await img.waitFor();
    if (real) {
      assert.equal(await img.evaluate(async el=>{await el.decode();return el.currentSrc}),selected);
      await frame.contentFrame().locator("h1").first().waitFor();
    }
    assert.equal(await download.count(),0);
    // The live page has a sticky header. Scroll the image below it, then
    // click a visible pixel so the real hit-testing and selection bridge run.
    const position=await img.evaluate(async el=>{
      el.scrollIntoView({block:"end",behavior:"instant"});
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const b=el.getBoundingClientRect(), x=b.width/2;
      for(let y=b.height-8;y>0;y-=8)
        if(document.elementFromPoint(b.left+x,b.top+y)===el)return {x,y};
    });
    assert.ok(position,"the image must be visible and clickable");
    await img.click({position});
    await download.waitFor();
    if (index===0) {
      const field=page.getByLabel("Web’de canlı ara");
      await field.fill(gallery+"blocked");
      await field.press("Enter");
      await page.getByText("Site doğrulama istiyor.",{exact:true}).waitFor();
      assert.equal(await frame.count(),0);
      await page.locator('input[aria-label="Web ekran görüntüsü"]').setInputFiles(file);
    } else if (index===1) {
      const field=page.getByLabel("Web’de canlı ara");
      await field.fill("mobil uygulama görselleri ara");
      await field.press("Enter");
      await page.locator(".gm-dot-web-photo").waitFor();
      await download.click();
    } else await download.click();
    const workspace=page.locator(".gm-image-workspace");
    await workspace.locator(".iw-paper").waitFor();
    assert.deepEqual(requests.map(r=>r.body.url),index===0 ? [] : [selected]);
    const sourceRatio=await page.evaluate(async data=>{
      const img=new Image(); img.src=data; await img.decode(); return img.width/img.height;
    },"data:"+mime+";base64,"+bytes.toString("base64"));
    const button=name=>workspace.getByRole("button",{name,exact:true});
    assert.ok(await workspace.evaluate(el=>el.scrollWidth<=el.clientWidth+1),"no horizontal overflow");
    const paper=workspace.locator(".iw-paper img");
    const pixels=()=>paper.evaluate(async el=>{
      await el.decode();
      const c=document.createElement("canvas");
      c.width=el.naturalWidth; c.height=el.naturalHeight;
      const ctx=c.getContext("2d");
      ctx.drawImage(el,0,0);
      const bytes=ctx.getImageData(0,0,c.width,c.height).data;
      return bytes.reduce((hash,b)=>Math.imul(hash^b,16777619),2166136261);
    });
    const before=await pixels();
    await button("İyileştir").click();
    await button("Geri al").and(page.locator(":enabled")).waitFor();
    assert.notEqual(await pixels(),before,"image enhancement must change pixels");
    await button("Geri al").click();
    assert.equal(await pixels(),before,"undo must restore the original pixels");
    if (sourceRatio>=3) {
      const picker=workspace.getByLabel("Üçlü görselden bölüm seç");
      for (const [i,pos] of ["Sol","Orta","Sağ"].entries()) {
        await picker.selectOption({label:pos});
        const area=workspace.locator(".iw-selection");
        await area.waitFor();
        assert.ok(Math.abs(await area.evaluate(el=>parseFloat(el.style.left))-i*100/3)<0.25);
      }
      await picker.selectOption("all");
      await workspace.locator(".iw-selection").waitFor({state:"detached"});
    }
    await button("Ekranı düzelt").click();
    const dialog=page.getByRole("dialog",{name:"Ekran perspektifini düzelt"});
    const corner=dialog.getByRole("button",{name:"Sol üst köşe"});
    await corner.waitFor();
    const point=await corner.boundingBox();
    const crop=await dialog.locator(".gm-screen-crop").boundingBox();
    assert.ok(crop.width>40 && crop.height>30);
    await page.mouse.move(point.x+22,point.y+22);
    await page.mouse.down();
    await page.mouse.move(point.x+32,point.y+22,{steps:5});
    await page.mouse.up();
    assert.ok((await corner.boundingBox()).x>point.x+5);
    await corner.press("ArrowRight");
    await dialog.getByRole("button",{name:"Ekranı düzleştir"}).click();
    await dialog.waitFor({state:"detached"});
    await button("Geri al").and(page.locator(":enabled")).waitFor();
    assert.notEqual(await pixels(),before);
    await button("Geri al").click();
    assert.equal(await pixels(),before);
    await button("Alan seç").click();
    const box=await workspace.locator(".iw-paper").boundingBox();
    await page.mouse.move(box.x+box.width*.36,box.y+box.height*.06);
    await page.mouse.down();
    await page.mouse.move(box.x+box.width*.64,box.y+box.height*.94,{steps:6});
    await page.mouse.up();
    await workspace.locator(".iw-selection").waitFor();
    const corrected=index===2 || index===5;
    if(corrected) {
      await button("Ekranı düzelt").click();
      await dialog.getByRole("button",{name:"Ekranı düzleştir"}).click();
      await dialog.waitFor({state:"detached"});
      await button("Geri al").and(page.locator(":enabled")).waitFor();
    }
    const kind=index%2?"site":"app";
    await workspace.getByLabel("Tasarım hedefi").selectOption(kind);
    const [action,path]=[["Açıkla","copilot"],["Planla","plan"],["Arayüz oluştur","generate"]][index%3];
    assert.ok(!requests.some(r=>r.path.startsWith("/api/ai/")),"no implicit AI request on import or edit");
    const pending=page.waitForRequest(req=>req.url().endsWith("/api/ai/"+path));
    await button(action).click();
    const payload=(await pending).postDataJSON();
    if (path!=="copilot") {
      assert.equal(payload.kind,kind);
      assert.equal(payload.settings.visualReference,true);
      assert.equal(payload.design,undefined,"the active shell theme must not override a screenshot");
    }
    assert.equal(payload.images.length,1);
    assert.equal(payload.images[0].role,"layout");
    const ratio=await page.evaluate(async src=>{const img=new Image();img.src=src;await img.decode();return img.width/img.height},payload.images[0].data);
    assert.ok(Math.abs(ratio/sourceRatio-.28/.88*(corrected ? .8/.84 : 1))<.035,"only the selected panel should reach the model");
    if (path==="generate") {
      const preview=page.frameLocator('#studio-output iframe[title="Önizleme"]').first();
      await preview.getByRole("heading",{name:"Atölye örneği"}).waitFor();
      await preview.getByRole("button",{name:"Devam"}).click();
      await preview.getByRole("button",{name:"Tamam"}).waitFor();
      await page.getByRole("button",{name:"Referansla karşılaştır"}).click();
      const overlay=page.locator("#studio-output .gm-screen-overlay");
      await overlay.waitFor();
      assert.ok(await overlay.getAttribute("src")===payload.images[0].data);
      if(corrected) assert.match(payload.prompt,/beş yatay bölgedeki renk örnekleri #[0-9a-f]{6}/);
      const overlayBounds=await overlay.boundingBox();
      assert.ok(overlayBounds.height>100 && overlayBounds.width>100,"comparison must leave room for the preview");
      await page.getByLabel("Referans görünürlüğü").press("ArrowRight");
      await page.waitForFunction(()=>document.querySelector(".gm-screen-overlay")?.style.opacity==="0.51");
      await page.getByRole("button",{name:"Karşılaştırmayı kapat"}).click();
      await overlay.waitFor({state:"detached"});
      await preview.getByRole("button",{name:"Tamam"}).waitFor();
      await page.locator("#studio-tab-code").click();
      const code=page.locator(".studio-code-view");
      await code.getByRole("button",{name:"Düzenle",exact:true}).click();
      const editor=code.locator(".gm-cw-editor");
      const source=await editor.inputValue();
      assert.match(source,/<h1>Atölye örneği<\/h1>/);
      await editor.fill(source.replace("Atölye örneği","Değişiklik uygulandı"));
      await code.getByRole("button",{name:"Değişiklikleri Uygula"}).click();
      await page.locator("#studio-tab-preview").click();
      await preview.getByRole("heading",{name:"Değişiklik uygulandı"}).waitFor();
      assert.equal(requests.filter(r=>r.path.startsWith("/api/ai/")).length,1);
    }
    assert.deepEqual(errors,[]);
    console.log(real?"local HTTP + Explorer":"fixture", "AI=fixture",basename(file),width,action,kind,ratio.toFixed(2));
  } catch(error) {
    console.error(errors,requests.map(r=>r.path),await page.locator("body").innerText().then(s=>s.slice(-750)));
    throw error;
  } finally { await context.close(); }
}
try { for (const [i,file] of cases.entries()) await check(file,i); }
finally { server.close(); await browser.close(); }
