import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const vendor = process.env.GIT8_CDN_DIR;
if (!vendor) throw new Error("GIT8_CDN_DIR is required");
const output = path.join(root, "validation/screens/spectrum-sidebar");
fs.mkdirSync(output, { recursive: true });
const version = fs.readFileSync(path.join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', `const version="${version}"`)
  .replace('"studio:qa-workspace":project', '"studio:qa-workspace":null');
const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
try {
  for (const [device, width, height] of [["desktop", 1440, 1000], ["landscape-tablet", 1280, 894], ["tablet", 768, 1024], ["phone", 390, 844]]) {
    const touch = device !== "desktop";
    const context = await browser.newContext({ hasTouch: touch, viewport: { width, height }, reducedMotion: "reduce" });
    await context.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.hostname === "unpkg.com") return route.fulfill({ path: path.join(vendor, path.basename(url.pathname)) });
      if (url.origin !== "http://127.0.0.1:8791") return route.abort();
      if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: fixture });
      if (url.pathname.startsWith("/api/")) return route.fulfill({ status: 503, json: { error: "Unexpected request" } });
      const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
      return file.startsWith(root) && url.pathname !== "/sw.js" && fs.statSync(file, { throwIfNoEntry: false })?.isFile()
        ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: "" });
    });
    const page = await context.newPage();
    const errors = []; page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(12000);
    await page.goto("http://127.0.0.1:8791/#sablonlar");
    await page.addStyleTag({content:"#qa-controls{display:none}"});
    await page.getByRole("heading",{name:"Şablonlar",exact:true}).waitFor();
    async function menu(){
      if(touch){await page.locator('[aria-controls="mobile-navigation"]:visible').first().click();return page.locator("#mobile-navigation")}
      return page.locator("#workspace-navigation");
    }
    let nav=await menu();
    let search=nav.getByRole("searchbox",{name:"Yan menüde ara"});
    if(touch){
      const view=page.locator("main>.view-in");
      const offset=await view.evaluate(el=>el.scrollTop);
      assert.equal(await view.evaluate(el=>getComputedStyle(el).overflowY),"hidden");
      await page.mouse.move(width-10,height/2);
      await page.mouse.wheel(0,400);
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      await nav.getByRole("button",{name:"Menüyü kapat"}).click();
      assert.equal(await view.evaluate(el=>el.scrollTop),offset);
      assert.equal(await view.evaluate(el=>getComputedStyle(el).overflowY),"auto");
      nav=await menu();
    }
    await search.fill("Forma");
    await nav.locator(".spectrum-side-results").getByRole("button").first().waitFor();
    assert.match(await nav.locator(".spectrum-side-results").innerText(),/Forma/);
    await search.press("ArrowDown");
    assert.equal(await nav.locator(".spectrum-side-results button").first().evaluate(el=>el===document.activeElement),true);
    await page.keyboard.press("Escape");
    assert.equal(await search.inputValue(),"");
    await search.fill("Efektler");
    await nav.locator(".spectrum-side-results").getByRole("button",{name:"Efektler Sayfa",exact:true}).click();
    await page.getByRole("heading",{name:"Efektler",exact:true}).waitFor();
    nav=await menu();search=nav.getByRole("searchbox",{name:"Yan menüde ara"});
    await search.fill("eslesmeyen-sayfa");
    await nav.getByRole("status").filter({hasText:"Eşleşen çalışma veya sayfa yok"}).waitFor();
    await page.screenshot({path:path.join(output,device+"-sidebar.png")});
    await search.press("Escape");
    if(!touch){await page.getByRole("button",{name:"Sol menüyü kapat",exact:true}).click();await page.getByRole("button",{name:"Sol menüyü aç",exact:true}).click();}
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    assert.deepEqual(errors,[]);
    console.log(device+": scoped project/page search, keyboard, Escape, empty results and navigation passed");
    await context.close();
  }
} finally { await browser.close(); }
