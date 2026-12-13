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
  .replace("const clone=v=>",`project.html=project.html.replace("</main>",'<input id="stage-state" aria-label="Demo"></main>');const clone=v=>`);

const useWebKit = process.env.GIT8_IPAD_WEBKIT === "1";
const browser = useWebKit ? await webkit.launch() : await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM });
try {
  const sizes = [["small",320,650],["landscape",1194,834],["phone",390,844],["ipad",834,1194],["desktop",1600,1000]];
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
    await page.goto(origin + "/?show=forma#studio");
    await page.addStyleTag({content:"#qa-controls{display:none}"});
    await page.locator(".studio-narrative").first().waitFor();
    const tools=page.locator(".stage-tools:visible");
    const button=name=>tools.getByRole("button",{name,exact:true});
    const tabs=page.locator(".spectrum-workspace-tabs:visible");
    const command=text=>page.evaluate(text=>GitmappStudioControls.run(GitmappStudioControls.parse(text)),text);
    const snapshot=async name=>{
      if(output)await page.screenshot({path:path.join(output,device+"-"+name+".png")});
    };
    async function checkRail(){
      const problems=await tools.evaluate(bar=>{
        const bounds=bar.getBoundingClientRect();
        const failures=[];
        if(bar.scrollWidth>bar.clientWidth+1||bounds.right>innerWidth+1||bounds.left<0)failures.push("width");
        const buttons=[...bar.querySelectorAll(".stage-actions>button,.stage-devices>button,summary")];
        for(const el of buttons){
          const r=el.getBoundingClientRect();
          const top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
          if(r.width<36||r.height<36||!el.contains(top)||!el.getAttribute("aria-label")||
             r.left<bounds.left-1||r.right>bounds.right+1||r.bottom>bounds.bottom+1)
            failures.push(el.outerHTML.slice(0,110));
        }
        return failures;
      });
      assert.deepEqual(problems,[],device);
    }
    async function checkMenu(trigger){
      await trigger.click();
      const popup=page.locator(".studio-pane details[open]>div:visible").first();
      await popup.waitFor();
      await page.waitForFunction(()=>{
        const el=document.querySelector(".studio-pane details[open]>div");
        return el?.getBoundingClientRect().height>0;
      });
      assert.ok(await popup.evaluate(el=>{
        const r=el.getBoundingClientRect();
        return r.x>=0&&r.y>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&
          el.scrollWidth<=el.clientWidth+1&&r.height>=120;
      }),device+" menu bounds");
      await trigger.press("End");
      await page.keyboard.press("Escape");
      await popup.waitFor({state:"hidden"});
      assert.equal(await trigger.evaluate(el=>document.activeElement===el),true);
    }
    try {
      await page.evaluate(()=>GitmappAppearance.setPreference("light"));
      const header=page.locator(".main>.work-bar");
      assert.ok(await header.evaluate(bar=>{
        const row=bar.getBoundingClientRect();
        const tabs=[...bar.querySelectorAll(".gm-top-tab")];
        return row.height<=60 && bar.scrollWidth<=bar.clientWidth+1 && tabs.length===3 && tabs.every(el=>{
          const r=el.getBoundingClientRect();
          return r.width>=36 && r.height>=36 && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        });
      }),device+" single-row navigation");
      if(width>820){
        const more=page.locator("#workspace-navigation .nav.more");
        await more.click();
        await page.locator("#side-more-links [data-v=posta]").waitFor();
        await more.click();
        await page.locator("#side-more-links").waitFor({state:"hidden"});
      }
      assert.match(await command("Önizlemeyi aç"),/açtım/);
      await tools.waitFor();
      await checkRail();
      await checkMenu(page.locator(".studio-workspace-actions summary:visible").first());
      await checkMenu(tools.locator("summary"));
      const frame=page.frameLocator('#studio-output iframe[title="Önizleme"]').first();
      await frame.locator("#stage-state").fill("koru");
      for(const label of ["Masaüstü","Telefon","Tablet"]){
        const control=button(label+" görünümü");
        await control.click();
        assert.equal(await control.getAttribute("aria-pressed"),"true");
        assert.equal(await frame.locator("#stage-state").inputValue(),"koru");
      }
      await tools.locator("summary").click();
      await tools.getByRole("button",{name:/Görseller/}).click();
      await button("Sayfaya dön").click();
      assert.equal(await frame.locator("#stage-state").inputValue(),"koru");
      await snapshot("preview");
      await tabs.locator("#studio-tab-design").click();
      await button("Tasarım özellikleri").waitFor();
      assert.equal(await button("Tablet görünümü").getAttribute("aria-pressed"),"true");
      await button("Tasarım özellikleri").click();
      const panel=page.locator("#scene-inspector");
      await panel.waitFor();
      await checkRail();
      await checkMenu(tools.locator("summary"));
      assert.ok(await panel.isVisible());
      const checkLayout=async()=>{
        const work=await page.locator(".ds-work").boundingBox();
        const board=await page.locator(".ds-board").boundingBox();
        const inspector=await panel.boundingBox();
        if(work.width<768){
          assert.ok(Math.abs(board.width-work.width)<2&&Math.abs(inspector.width-work.width)<2);
          assert.ok(board.y+board.height<=inspector.y+1);
        }else{
          assert.ok(board.width>=389&&inspector.width>=287&&board.x+board.width<=inspector.x+1);
        }
        assert.ok(board.height>90&&inspector.height>90);
        console.log(device,Math.round(work.width),Math.round(board.width),Math.round(inspector.width));
      };
      await checkLayout();
      for(const name of ["İçerik","Katmanlar","Özellikler"]){
        await panel.getByRole("button",{name,exact:true}).click();
        assert.ok(await panel.evaluate(el=>[el,...el.querySelectorAll(".ds-panel-body,.gm-atelier-tabs")].every(n=>n.scrollWidth<=n.clientWidth+1)),device+" "+name);
      }
      await panel.getByRole("button",{name:"Tüm sayfayı seç"}).click();
      await panel.locator(".ds-target").waitFor();
      assert.ok(await panel.locator(".ds-panel-body").evaluate(el=>el.scrollWidth<=el.clientWidth+1),device+" body");
      await button("Masaüstü görünümü").click();
      await page.waitForFunction(()=>{
        const frame=document.querySelector(".ds-viewport iframe");
        return frame.clientWidth>=1278 && frame.getBoundingClientRect().width<=frame.parentElement.clientWidth+2;
      });
      await button("Telefon görünümü").click();
      await snapshot("design");
      await page.evaluate(()=>GitmappAppearance.setPreference("dark"));
      await checkRail();
      await snapshot("dark");
      if(tablet){
        await page.setViewportSize({width:height,height:width});
        await page.waitForFunction(w=>innerWidth===w,height);
        await checkLayout();
        await checkRail();
      }
      await panel.getByRole("button",{name:"Araçları kapat"}).click();
      await panel.waitFor({state:"hidden"});
      await button("Tasarım özellikleri").click();
      await button("Tasarım özellikleri").press("Escape");
      await panel.waitFor({state:"hidden"});
      const opened=page.waitForEvent("popup");
      await button("Yeni sekmede aç").click();
      const popup=await opened;
      await popup.frameLocator("iframe").locator("main").waitFor();
      assert.ok(await popup.evaluate(()=>!window.opener));
      await popup.close();
      await button("Taslağa kaydet").click();
      await button("Metni düzenle").waitFor();
      assert.equal(await button("Telefon görünümü").getAttribute("aria-pressed"),"true");
      await tabs.locator("#studio-tab-code").click();
      await tabs.locator("#studio-tab-preview").click();
      await tools.waitFor();
      await page.locator(".studio-pane-back").click();
      await tools.waitFor({state:"hidden"});
      assert.deepEqual(errors,[]);
      console.log(device,"ok");
    }catch(error){
      await snapshot("failed");console.error(device,errors);throw error;
    }finally{await context.close()}
  }
} finally {await browser.close()}
