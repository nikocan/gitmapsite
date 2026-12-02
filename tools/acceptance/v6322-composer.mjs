// Actual application in Chromium with local fixture accounts and no provider calls.
// GIT8_CHROMIUM=/path/to/chromium GIT8_CDN_DIR=/absolute/pinned-vendor node tools/acceptance/v6322-composer.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const origin = "http://127.0.0.1:8791";
const vendor = process.env.GIT8_CDN_DIR;
if (!vendor) throw new Error("Pinned local React 18.3.1, ReactDOM 18.3.1 and htm 3.1.1 assets are required.");
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', 'const version="6.32.2"');
const output = process.env.GIT8_FOCUS_SCREEN_DIR;
if (output) fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });

try {
  for (const [device, width, height] of [["desktop",1440,900],["ipad",1194,702],["narrow-tablet",834,1194],["phone",390,844]]) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true });
    await context.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.hostname === "unpkg.com") return route.fulfill({ path: path.join(vendor, path.basename(url.pathname)) });
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: fixture });
      if (url.pathname.startsWith("/api/")) return route.fulfill({ status: 503, json: { error: "Unexpected network call in local fixture" } });
      const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
      if (!file.startsWith(root) || url.pathname === "/sw.js" || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({ path: file });
    });
    const page = await context.newPage(), errors = [];
    page.on("pageerror", error => { errors.push(error.message); console.error(device + " pageerror: " + error.message); });
    page.setDefaultTimeout(12000);
    await page.goto(origin + "/#studio");
    await page.addStyleTag({content:"#qa-controls{display:none}"});
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.locator(".work-bar").waitFor();
    await page.evaluate(() => dispatchEvent(new CustomEvent("gm:studio",{detail:{...GM_WORKSPACE_QA.project,openWorkspace:true}})));
    const bar = page.locator("form.prompt-shell:visible .gbar").first();
    const textarea = page.locator("textarea.gta:visible").first();
    await textarea.fill("Korunacak taslak");
    const mode = bar.getByRole("group",{name:"Üretim modu"}).getByRole("button",{name:"Ajan",exact:true});
    await mode.click();
    await mode.locator('img[src^="brand/app-icon.svg"]').waitFor();
    assert.equal(await mode.getAttribute("aria-pressed"),"true");
    const model = bar.getByRole("button",{name:/^Dil modeli seç/});
    await model.click();
    const dialog = page.getByRole("dialog", {name:"Dil modeli seç"});
    if (!await dialog.isVisible()) await page.getByRole("menuitemradio",{name:/Model ve hesap seç/}).click();
    await dialog.locator(".gm-agent-icon").waitFor();
    await dialog.getByRole("button",{name:"Model seçiciyi kapat"}).click();
    assert.equal(await textarea.inputValue(), "Korunacak taslak");
    const controls = bar.locator("button:visible");
    const bounds = await controls.evaluateAll(buttons => buttons.map(button => {
      const b = button.getBoundingClientRect();
      const rail = button.closest(".direct-tools");
      const container = rail ? rail.getBoundingClientRect() : b;
      return {name:button.title, x:container.left, y:b.top, right:container.right, width:b.width, height:b.height};
    }));
    for (const b of bounds) {
      assert.ok(b.x>=0 && b.right<=width+1 && b.width>=36 && b.height>=36, device+" "+JSON.stringify(b));
    }
    if(output) await bar.screenshot({path:path.join(output,device+".png")});
    await bar.getByRole("button",{name:"Drive’dan dosya ekle"}).click();
    const drive = page.getByRole("dialog",{name:"Drive’dan dosya ekle"});
    await drive.getByRole("button",{name:"Kapat"}).click();
    assert.equal(await textarea.inputValue(), "Korunacak taslak");
    if(device==="desktop"){
      await page.getByRole("button",{name:/Google Drive.*Dosya seç/}).first().click();
      await drive.getByRole("button",{name:"Kapat"}).click();
      assert.equal(new URL(page.url()).hash,"#studio");
      const picker=page.getByRole("group",{name:"Çalışma modu",exact:true});
      await picker.getByRole("button",{name:"Proje asistanı",exact:true}).click();
      await page.getByRole("region",{name:"Proje asistanı"}).locator(".gm-agent-icon").waitFor();
      const chat=page.getByRole("textbox",{name:"Asistana mesaj"});
      await chat.fill("Sohbet taslağı");
      await page.getByRole("button",{name:/Google Drive.*Dosya seç/}).first().click();
      await drive.getByRole("button",{name:"Kapat"}).click();
      assert.equal(await chat.inputValue(),"Sohbet taslağı");
      await page.locator(".cp-bar:visible").getByRole("button",{name:/Dil modeli seç/}).click();
      await dialog.getByRole("button",{name:"Model seçiciyi kapat"}).click();
    }
    await page.goto(origin+"/?catalog-test=1#ui-kitler");
    const nav=page.getByRole("navigation",{name:"Katalog bölümü"});
    const kit=nav.getByRole("button",{name:"UI Kitler",exact:true});
    await kit.waitFor();
    assert.equal(await kit.getAttribute("aria-current"),"page");
    assert.equal(await nav.locator("select").count(),0);
    for (const button of await nav.getByRole("button").all()) {
      assert.equal(await button.locator("svg,img").count(),1);
      const box=await button.boundingBox();
      assert.ok(box && box.x>=0 && box.x+box.width<=width+1 && box.height>=44);
    }
    if(output) await nav.screenshot({path:path.join(output,device+"-catalog.png")});
    await nav.getByRole("button",{name:"Temalar",exact:true}).click();
    await nav.getByRole("button",{name:"Temalar",exact:true}).and(page.locator('[aria-current="page"]')).waitFor();
    await nav.getByRole("button",{name:"Araçlar ve beceriler"}).click();
    await page.getByRole("heading",{name:"Araçlar ve beceriler",exact:true}).waitFor();
    assert.deepEqual(errors,[]);
    console.log(device+" passed");
    await context.close();
  }
} finally { await browser.close(); }
