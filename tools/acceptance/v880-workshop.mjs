// GIT8_CDN_DIR contains the three pinned UMD dependencies from index.html.
// Optional: pass local JPEG paths to run additional selection tests without uploading them.
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { basename, join, resolve, sep } from "node:path";
import { createRequire } from "node:module";
import { buildLiveProxyPage } from "../../server/web-explorer.mjs";

const require = createRequire(import.meta.url);
const { webkit, chromium } = require("playwright");
const browser = process.env.CHROMIUM ? await chromium.launch({ executablePath:process.env.CHROMIUM }) : await webkit.launch();
const root = resolve("."), origin = "http://127.0.0.1:8880";
const files = process.argv.slice(2);
if (!files.length) files.push("templates/previews/adisyon-atelier.webp");
const gallery = "https://gallery.example.org/";
const photo = gallery+"shot.jpg";
const live = await buildLiveProxyPage('<html><body><a href="/more">Detay</a><a href="/other"><img style="width:100%" src="/shot.jpg" alt="Mobil ekranlar"></a></body></html>', gallery, {});
async function check(file, index) {
  const bytes = readFileSync(file), mime = file.endsWith(".webp") ? "image/webp" : "image/jpeg";
  const [width,height] = [[834,1194],[390,844],[1194,834],[1440,900]][index%4];
  const context = await browser.newContext({viewport:{width,height},hasTouch:width<1200,reducedMotion:"reduce"});
  const page = await context.newPage(), errors=[], requests=[];
  page.on("pageerror", e=>errors.push(e.message));
  page.setDefaultTimeout(12500);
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
    if (url.href===photo) return route.fulfill({body:bytes,contentType:mime});
    if (url.origin!==origin) return route.fulfill({body:""});
    if (path==="/config.js") return route.fulfill({contentType:"application/javascript",body:"window.GMS_CONFIG={api:location.origin};"});
    if (path.startsWith("/api/")) {
      if (path==="/api/auth/me"||path==="/api/me") return json({user:{id:"qa",name:"QA",credits:200,verified:true}});
      if (path==="/api/health") return json({ok:true,ai:true,build:"8.8.0"});
      if (path==="/api/ai/models"||path==="/api/models") return json({platform:[{id:"qa-model",name:"Yerel test",tier:"hizli",credits:1}],byok:[],default:"qa-model",tiers:{hizli:1}});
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
        const result={t:"done",reply:"Görsel açıklaması",html:"<!doctype html><html><head><title>Ekran</title></head><body><main><h1>Deneme</h1><button>Devam</button></main></body></html>"};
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
    await page.evaluate(url=>dispatchEvent(new CustomEvent("gm:dot-open",{detail:{tab:"web",query:url}})),gallery);
    const frame=page.locator(".gm-dot-web-frame");
    await frame.waitFor();
    assert.equal(await frame.getAttribute("sandbox"),"allow-scripts");
    await page.evaluate(url=>window.postMessage({gm:"explorer",type:"workshop-image",url,imageUrl:url+"fake.jpg"},"*"),gallery);
    const download=page.getByRole("button",{name:"İndir ve Atölye’de aç"});
    await frame.contentFrame().locator("img").waitFor();
    assert.equal(await download.count(),0);
    await frame.contentFrame().locator("img").click();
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
    assert.deepEqual(requests.map(r=>r.body.url),index===0 ? [] : [photo]);
    const button=name=>workspace.getByRole("button",{name,exact:true});
    assert.ok(await workspace.evaluate(el=>el.scrollWidth<=el.clientWidth+1),"no horizontal overflow");
    await button("İyileştir").click();
    await button("Geri al").click();
    await button("Alan seç").click();
    const box=await workspace.locator(".iw-paper").boundingBox();
    await page.mouse.move(box.x+box.width*.36,box.y+box.height*.06);
    await page.mouse.down();
    await page.mouse.move(box.x+box.width*.64,box.y+box.height*.94,{steps:6});
    await page.mouse.up();
    await workspace.locator(".iw-selection").waitFor();
    const kind=index%2?"site":"app";
    await workspace.getByLabel("Tasarım hedefi").selectOption(kind);
    const [action,path]=[["Açıkla","copilot"],["Planla","plan"],["Arayüz oluştur","generate"]][index%3];
    const pending=page.waitForRequest(req=>req.url().endsWith("/api/ai/"+path));
    await button(action).click();
    const payload=(await pending).postDataJSON();
    if (path!=="copilot") {
      assert.equal(payload.kind,kind);
      assert.equal(payload.settings.visualReference,true);
    }
    assert.equal(payload.images.length,1);
    assert.equal(payload.images[0].role,"layout");
    const ratio=await page.evaluate(async src=>{const img=new Image();img.src=src;await img.decode();return img.width/img.height},payload.images[0].data);
    if (files.length>1) assert.ok(ratio>1&&ratio<1.65,"only the selected panel should reach the model");
    assert.deepEqual(errors,[]);
    console.log(basename(file),width,action,kind,ratio.toFixed(2));
  } catch(error) {
    console.error(errors,requests.map(r=>r.path),await page.locator("body").innerText().then(s=>s.slice(-750)));
    throw error;
  } finally { await context.close(); }
}
try { for (const [i,file] of files.entries()) await check(file,i); }
finally { await browser.close(); }
