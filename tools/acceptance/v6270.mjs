// Sohbet, geçmiş, eklenti dizini ve çıktı görünümleri arasında gerçek arayüz geçişleri.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const root=fileURLToPath(new URL("../../",import.meta.url));
const origin="http://127.0.0.1:8788";
const browser=await chromium.launch({executablePath:process.env.GIT8_CHROMIUM});
const screenshot=async(page,name)=>{
 if(process.env.GIT8_FOCUS_SCREEN_DIR)await page.screenshot({path:path.join(process.env.GIT8_FOCUS_SCREEN_DIR,name+".png")});
};
try{
 for(const [device,width,height] of [["ipad",1366,1024],["phone",390,844]]){
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:true});
  const errors=[];
  await ctx.route("**/*",async route=>{
   const url=new URL(route.request().url());
   if(url.hostname==="unpkg.com"){
    return process.env.GIT8_CDN_DIR?route.fulfill({path:path.join(process.env.GIT8_CDN_DIR,path.basename(url.pathname))}):route.continue();
   }
   if(url.origin!==origin)return route.abort();
   if(url.pathname==="/config.js")return route.fulfill({contentType:"application/javascript",body:"window.GMS_CONFIG={api:location.origin}"});
   if(url.pathname==="/api/ai/copilot")return route.fulfill({contentType:"text/event-stream",body:"data: "+JSON.stringify({t:"done",reply:"Satın alma taleplerini kim onaylayacak?"})+"\n\n"});
   if(url.pathname.endsWith("/models"))return route.fulfill({json:{platform:[],byok:[]}});
   if(url.pathname.startsWith("/api/"))return route.fulfill({json:url.pathname==="/api/health"?{ok:true,ai:true,google:true,github:true}:{}});
   const file=path.join(root,url.pathname==="/"?"/index.html":url.pathname);
   if(!file.startsWith(root)||url.pathname==="/sw.js"||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return route.fulfill({status:404,body:""});
   return route.fulfill({path:file});
  });
  await ctx.addInitScript(()=>{if(top!==self)return;for(const [k,v] of Object.entries({seenVer:"6.27.0",nrSeen:true,tourDone:true,installSnooze:9e15}))localStorage.setItem("gms_"+k,JSON.stringify(v))});
  const page=await ctx.newPage();page.on("pageerror",e=>errors.push(e.message));page.setDefaultTimeout(8000);
  await page.goto(origin);const input=page.getByLabel("Asistana mesaj");
  await input.waitFor();assert.equal(await page.locator("textarea:visible").count(),1);
  await screenshot(page,"sohbet-"+device);
  await page.locator(".guest-auth").getByRole("button",{name:"Giriş yap"}).click();
  const login=page.getByRole("dialog",{name:"Gitmapp hesabı"});await login.getByLabel("E-posta").waitFor();
  await screenshot(page,"giris-"+device);await page.keyboard.press("Escape");await login.waitFor({state:"hidden"});
  const idea="Ekibim için satın alma talep ekranı tasarlayalım.";
  await input.fill(idea);await input.press("Enter");await page.getByText("Satın alma taleplerini kim onaylayacak?",{exact:true}).waitFor();
  await page.getByRole("button",{name:"Yeni sohbet",exact:true}).filter({visible:true}).first().click();
  await page.getByRole("heading",{name:"Nasıl yardımcı olabilirim?"}).waitFor();
  if(width<821)await page.getByRole("button",{name:"Ana menüyü aç"}).click();
  await page.locator(".rec-open:visible").filter({hasText:"Ekibim için"}).first().click();
  await page.locator(".cp-u").getByText(idea,{exact:true}).waitFor();
  await input.fill("Taslak isteğim");await page.locator(".chat-tool-menu summary").click();
  await page.locator(".chat-tool-menu").getByRole("button",{name:"Eklentiler ve beceriler"}).click();
  await page.getByRole("heading",{name:"Eklentiler ve beceriler"}).waitFor();
  await screenshot(page,"eklentiler-"+device);
  await page.getByLabel("Araç ara").fill("bagdastirici");await page.locator(".tool-list button").click();
  assert.equal(new URL(page.url()).hash,"#bagdastiricilar");
  const mode=page.getByLabel("Çalışma alanı",{exact:true});await mode.selectOption("chat");assert.equal(await input.inputValue(),"Taslak isteğim");
  await mode.selectOption("work");await page.locator("textarea.gta").waitFor();assert.equal(await mode.inputValue(),"work");
  await mode.selectOption("code");
  // Aynı uygulamanın gerçek şablonunu normal Stüdyo proje açma olayıyla yükle.
  await page.evaluate(async()=>{
   const {findDesign}=await import("/catalog/sector-studio/catalog.js");
   const {toStudio}=await import("/catalog/sector-studio/project.js");
   const design=toStudio(await findDesign("4-premium"));
   dispatchEvent(new CustomEvent("gm:studio",{detail:{html:design.templateSource,title:design.name,kind:"app",msgs:[
    {role:"user",content:"Satın alma ve depo taleplerini aynı ekranda görmek istiyorum."},
    {role:"assistant",content:"Akış ERP taslağı hazır. Talep oluşturmayı ve durum takibini önizlemede deneyebilirsin."}
   ]}}));
  });
  const views=page.getByRole("navigation",{name:"Proje görünümü"});
  await views.getByRole("button",{name:"Önizleme",exact:true}).click();
  await page.frameLocator("#studio-output iframe").locator("h1").waitFor();
  await screenshot(page,"onizleme-"+device);
  await views.getByRole("button",{name:"Kod",exact:true}).click();await page.locator("#studio-output pre").waitFor();
  await views.getByRole("button",{name:"Konuşma",exact:true}).click();assert.ok(await page.locator("#studio-output").isHidden());
  await views.getByRole("button",{name:"Tasarım",exact:true}).click();await page.getByRole("region",{name:"Tasarım sahnesi"}).waitFor();
  await screenshot(page,"tasarim-"+device);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);
  await ctx.close();console.log(device,"sohbet, geçmiş, taslak, eklentiler, çıktı, kod ve tasarım geçti");
 }
}finally{await browser.close()}
