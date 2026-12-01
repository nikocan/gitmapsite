// Gitmapp ortamları: alan adı ve sunucu ayarı birlikte geçerli olmalı.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const { chromium }=createRequire(import.meta.url)("playwright");
const root=fileURLToPath(new URL("../../",import.meta.url));
const vendor=process.env.GIT8_CDN_DIR;
const browser=await chromium.launch({executablePath:process.env.GIT8_CHROMIUM});
const testConfig={api:"https://api-dev.gitmapp.com",env:"test"};
const liveConfig={api:"https://api.gitmapp.com"};
const dev="https://dev.gitmapp.com",live="https://gitmapp.com";
try {
 for(const [origin,config,visible,mobile] of [
  [dev,testConfig,true,false],[dev,testConfig,true,true],[live,liveConfig,false,false],
  [live,testConfig,false,false],[dev,liveConfig,false,false],
 ]){
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1320,height:900}});
  await context.route("https://**/*",async route=>{
   const u=new URL(route.request().url()),file=path.join(root,u.pathname.slice(1));
   if(u.hostname==="unpkg.com")return vendor?route.fulfill({path:path.join(vendor,path.basename(u.pathname)),contentType:"application/javascript"}):route.continue();
   if(u.pathname==="/"&&u.origin===origin)return route.fulfill({path:path.join(root,"index.html"),contentType:"text/html; charset=utf-8"});
   if(u.pathname==="/config.js")return route.fulfill({contentType:"application/javascript",body:"window.GMS_CONFIG="+JSON.stringify(config)+(visible?` ;document.addEventListener("DOMContentLoaded",()=>{const el=document.createElement("div");el.setAttribute("aria-hidden","true");el.textContent="TEST ORTAMI";el.style.position="fixed";document.body.append(el)})`:"")});
   if(u.pathname.startsWith("/api/"))return route.fulfill({json:{ok:true,ai:true},headers:{"access-control-allow-origin":origin}});
   if(file.startsWith(root)&&fs.existsSync(file)&&fs.statSync(file).isFile()&&u.origin===origin&&u.pathname!=="/sw.js")return route.fulfill({path:file});
   return route.fulfill({status:404,body:""});
  });
  const page=await context.newPage();await page.addInitScript(()=>{if(window.top===window.self){localStorage.setItem("gms_seenVer",JSON.stringify("6.25.4"));localStorage.setItem("gms_nrSeen","true");localStorage.setItem("gms_tourDone","true")}});
  await page.goto(origin+"/");await page.locator("main").waitFor();
  const badge=page.locator(".env-preview");
  assert.equal(await badge.count(),visible?1:0);
  if(visible){assert.equal(await badge.textContent(),"Dev ortamı");assert.ok((await badge.boundingBox()).y<160);}
  assert.equal(await page.getByText("TEST ORTAMI",{exact:true}).count(),0);
  if(mobile){await page.getByRole("button",{name:"Ana menüyü aç"}).click();const m=page.getByRole("navigation",{name:"Mobil menü"});assert.equal(await m.getByRole("link",{name:"Canlı Gitmapp’i aç"}).getAttribute("href"),live);}
  else {await page.locator(".cc-me").click();const i=page.getByRole("menuitem",{name:origin===dev?"Canlı Gitmapp’i aç":"Dev ortamını aç"});assert.equal(await i.getAttribute("href"),origin===dev?live:dev);assert.equal(await i.getAttribute("target"),"_blank");}
  await context.close();
 }
 console.log("Doğru ve çapraz ortam yapılandırmaları, mobil/masaüstü menüsü ve üst etiket geçti");
}finally{await browser.close()}
