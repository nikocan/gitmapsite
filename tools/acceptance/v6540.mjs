// GIT8_CDN_DIR=/absolute/pinned-vendor GIT8_CHROMIUM=/usr/bin/chromium node tools/acceptance/v6540.mjs
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = resolve(fileURLToPath(new URL("../../", import.meta.url)));
const origin = "http://127.0.0.1:8794";
const vendor = process.env.GIT8_CDN_DIR;
assert.ok(vendor, "Pinned React, ReactDOM and htm assets are required");
const version = readFileSync(join(root,"index.html"),"utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = readFileSync(join(root,"tools/acceptance/v6280-fixture.js"),"utf8")
  .replace('const version="6.28.0"', `const version="${version}"`)
  .replace("const project={html:markup,", 'const project={html:markup.replace("let n=0", "throw new Error(\\\"QA başlangıç hatası\\\");let n=0"),')
  .replace('const seed={tok:', 'const seed={autoFixOn:new URLSearchParams(location.search).has("auto"),tok:')
  .replace('if(request.pathname==="/api/ai/plan")return json', `
   if(request.pathname==="/api/ai/generate"&&body.prompt.includes("Önizleme denetiminde")){
    (qa.repairs ||= []).push(body);
    const automatic=new URLSearchParams(location.search).has("auto");
    const corrected=(automatic?project.html:markup).replace("Yeni sezon, yeni başlangıç.","Yeni önizleme sürümü");
    if(!automatic)await new Promise(resolve=>{qa.finishRepair=resolve});
    const result={t:"done",html:corrected,summary:"Düzeltme taslağı hazır.",model:"Önizleme"};
    return new Response("data: "+JSON.stringify(result)+"\\n\\n",{headers:{"Content-Type":"text/event-stream"}});
   }
   if(request.pathname==="/api/ai/plan")return json`);

const browser = await chromium.launch({ executablePath:process.env.GIT8_CHROMIUM,args:["--no-sandbox"] });
try {
  for(const [width,height,automatic] of [[390,844,false],[768,900,true],[1440,900,false]]) {
    const context=await browser.newContext({viewport:{width,height},colorScheme:"light",reducedMotion:"reduce"});
    try {
      await context.route("**/*",async route=>{
        const url=new URL(route.request().url());
        if(url.hostname==="unpkg.com")return route.fulfill({path:join(vendor,basename(url.pathname))});
        if(url.origin!==origin)return route.abort();
        if(url.pathname==="/config.js")return route.fulfill({contentType:"application/javascript",body:fixture});
        const file=resolve(root,"."+(url.pathname==="/"?"/index.html":url.pathname));
        if(!file.startsWith(root+sep)||!statSync(file,{throwIfNoEntry:false})?.isFile())return route.fulfill({status:404,body:""});
        return route.fulfill({path:file});
      });
      const page=await context.newPage();
      page.setDefaultTimeout(12000);
      await page.goto(origin+"/?show=forma"+(automatic?"&auto=1":"")+"#studio");
      await page.addStyleTag({content:"#qa-controls{display:none}"});
      await page.locator(".work-bar").waitFor();
      await page.evaluate(()=>dispatchEvent(new CustomEvent("gm:studio",{detail:{...GM_WORKSPACE_QA.project,openWorkspace:true}})));
      await page.frameLocator('iframe[title="Önizleme"]').getByRole("heading",{name:/Yeni sezon, yeni başlangıç|Yeni önizleme sürümü/}).waitFor();
      const showChat=page.getByRole("button",{name:"Sohbeti göster",exact:true});
      if(await showChat.isVisible())await showChat.click();
      const audit=page.locator(".dq-flow");
      const completed=audit.getByRole("button",{name:/Önce 1, sonra [01] bulgu/});
      if(!automatic){
        const warnings=audit.getByRole("button",{name:/Tasarım denetimi · 1 uyarı/});
        await warnings.press("Enter");
        await audit.getByText(/QA başlangıç hatası/).waitFor();
        await page.waitForFunction(()=>document.querySelector(".dq-act")?.disabled===false);
        await audit.getByRole("button",{name:"Düzelt",exact:true}).press("Enter");
        await page.waitForFunction(()=>typeof GM_WORKSPACE_QA.finishRepair==="function");
        await page.emulateMedia({colorScheme:"dark"});
        await page.evaluate(()=>GM_WORKSPACE_QA.finishRepair());
        await audit.getByRole("button",{name:/Aynı boyut ve temada yeniden ölçüm bekleniyor/}).waitFor();
        await page.frameLocator('iframe[title="Önizleme"]').getByRole("heading",{name:"Yeni önizleme sürümü"}).waitFor();
        assert.equal(await completed.count(),0);
        await page.emulateMedia({colorScheme:"light"});
      }
      await completed.waitFor();
      assert.match(await completed.innerText(),automatic?/sonra 1 bulgu/:/sonra 0 bulgu/);
      const sent=await page.evaluate(()=>GM_WORKSPACE_QA.repairs);
      assert.equal(sent.length,1);
      assert.match(sent[0].prompt,/QA başlangıç hatası/);
      assert.match(sent[0].prompt,/CSS pikselde/);
      await page.waitForFunction(()=>Object.keys(localStorage).filter(key=>key.startsWith("gms_studioMsgs:")).some(key=>JSON.parse(localStorage.getItem(key)).some(message=>message.log?.previewAudit?.before===1)));
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      if(automatic){
        await page.locator("textarea.gta:visible").first().fill("Teşekkürler");
        await page.locator("textarea.gta:visible").first().press("Enter");
        await page.waitForFunction(()=>[...document.querySelectorAll(".studio-message-text")].some(el=>el.textContent.includes("Rica ederim")));
        assert.equal(await page.evaluate(()=>GM_WORKSPACE_QA.repairs.length),1);
      }
      console.log(`${width}px ${automatic?"automatic 1→1":"manual 1→0"} passed`);
    } finally {await context.close()}
  }
} finally {await browser.close()}
