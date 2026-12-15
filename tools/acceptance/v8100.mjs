// GIT8_CDN_DIR=/path/to/pinned-vendor GIT8_CHROMIUM=/path/to/chromium node tools/acceptance/v853-studio-layout.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const { chromium, webkit, devices } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const origin = "http://127.0.0.1:8791";
const vendor = process.env.GIT8_CDN_DIR;
const output = process.env.GIT8_FOCUS_SCREEN_DIR;
if (!vendor) throw new Error("Pinned React, ReactDOM and htm assets are required");
if (output) fs.mkdirSync(output, { recursive: true });

const index = fs.readFileSync(path.join(root, "index.html"), "utf8");
const version = index.match(/const VERSION="([^"]+)"/)[1];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', `const version="${version}"`)
  .replace('if(request.pathname==="/api/ai/plan")',`if(request.pathname==="/api/ai/generate"){
    qa.generatedPlan=body.plan;
    return new Response("data: "+JSON.stringify({t:"done",html:project.html.replace("Forma mağaza","Forma test"),summary:"Güncellendi"})+"\\n\\n",{headers:{"Content-Type":"text/event-stream"}});
   }
   if(request.pathname==="/api/ai/plan")`)
  .replace("const clone=v=>",`project.html=project.html.replace("</main>",'<input id="stage-state" aria-label="Demo"></main>');const clone=v=>`);

const useWebKit = process.env.GIT8_IPAD_WEBKIT === "1";
const browser = useWebKit ? await webkit.launch() : await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM });
try {
  const sizes = [["desktop",1440,900],["phone",390,844],["ipad",834,1194],["landscape",1194,834]];
  for (const [device,width,height] of sizes) {
    const tablet = device==="ipad" || device==="landscape";
    const context = await browser.newContext({
      ...(tablet ? devices["iPad Pro 11"] : {hasTouch:width<800}), reducedMotion:"reduce",
      viewport:{width,height}, screen:{width,height}
    });
    await context.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.hostname === "unpkg.com") return route.fulfill({ path: path.join(vendor, path.basename(url.pathname)) });
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: fixture });
      if (url.pathname.startsWith("/api/")) return route.fulfill({ status: 503, json: { error: "Unexpected network call in local fixture" } });
      const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
      if (!file.startsWith(root) || url.pathname === "/sw.js" || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
        return route.fulfill({ status: 404, body: "" });
      }
      return route.fulfill({ path: file });
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(15000);
    const snapshot=async name=>{if(output)await page.screenshot({path:path.join(output,device+"-"+name+".png")})};
    try{
      await page.goto(origin+"/?show=forma#studio");
      await page.addStyleTag({content:"#qa-controls{display:none}"});
      const send=async text=>{
        const box=page.locator("textarea.gta:visible").first();
        await box.fill(text);
        await box.evaluate(el=>el.closest("form").requestSubmit());
      };
      await send("/dagitim");
      const pane=page.locator("#studio-desk:visible");
      await pane.locator("select").waitFor();
      await snapshot("release");
      await pane.locator("select").selectOption("approved");
      await pane.getByRole("button",{name:"Bağlantılar",exact:true}).click();
      await pane.locator(".gm-cp").waitFor();
      await pane.getByRole("button",{name:"PLAN.md",exact:true}).click();
      await pane.getByRole("button",{name:"İsteğini yaz"}).click();
      await send("Ürün sayfasındaki gezinme menüsünü mobil uyumlu yap");
      await pane.locator("textarea").waitFor();
      await pane.locator("textarea").fill("Menüyü küçük ekranda dene");
      assert.equal(await page.evaluate(()=>GM_WORKSPACE_QA.generatedPlan),undefined);
      await snapshot("plan");
      assert(await pane.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      await pane.getByRole("button",{name:"Dağıtım",exact:true}).click();
      await pane.locator("select").selectOption("auto");
      await pane.getByRole("button",{name:"PLAN.md",exact:true}).click();
      assert.equal(await pane.locator("textarea").inputValue(),"Menüyü küçük ekranda dene");
      await pane.getByRole("button",{name:"Planı uygula"}).click();
      await page.waitForFunction(()=>!!GM_WORKSPACE_QA.generatedPlan);
      assert.match(await page.evaluate(()=>GM_WORKSPACE_QA.generatedPlan),/Mobil gezinmeyi/);
      await page.waitForFunction(()=>!document.querySelector(".gbox.busy"));
      await page.goto(origin+"/?show=forma&auto=1#studio");
      await page.waitForFunction(()=>!!window.GM_WORKSPACE_QA);
      await page.evaluate(()=>GM_WORKSPACE_QA.open());
      await page.addStyleTag({content:"#qa-controls{display:none}"});
      await send("Ürün listesini iki sütuna dönüştür");
      await page.waitForFunction(()=>!!GM_WORKSPACE_QA.generatedPlan);
      assert.deepEqual(await page.evaluate(()=>GM_WORKSPACE_QA.requests.filter(x=>/ai\/(plan|generate)$/.test(x.path)).map(x=>x.path)),["/api/ai/plan","/api/ai/generate"]);
      await page.goto(origin+"/?fresh=1#magaza");
      const game=page.locator(".gm-arcade button").first();
      await game.waitFor();
      await game.scrollIntoViewIfNeeded();await snapshot("gallery");
      await game.click();
      const play=page.frameLocator('#studio-output iframe[title="Önizleme"]').first().locator("[data-gm-start]");
      await play.click();await page.waitForTimeout(250);
      await snapshot("game");
      assert.deepEqual(errors,[]);
      console.log(device,"ok");
    }catch(e){console.log(errors,await page.evaluate(()=>[location.hash,document.body.innerText.slice(-600),window.GM_WORKSPACE_QA?.requests?.slice(-4)]));await snapshot("error");throw e}
    finally{await context.close()}
  }
} finally {await browser.close()}
