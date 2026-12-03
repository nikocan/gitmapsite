// Actual application in Chromium with local fixture accounts and no provider calls.
// GIT8_CHROMIUM=/path/to/chromium GIT8_CDN_DIR=/absolute/pinned-vendor node tools/acceptance/v6299.mjs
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
  .replace('const version="6.28.0"', 'const version="6.29.9"');
const chatFixture=fixture.replace("cpOpen:false","cpOpen:true");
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
      if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: chatFixture });
      if (url.pathname.startsWith("/api/")) return route.fulfill({ status: 503, json: { error: "Unexpected network call in local fixture" } });
      const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
      if (!file.startsWith(root) || url.pathname === "/sw.js" || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({ path: file });
    });
    const page = await context.newPage(), errors = [];
    page.on("pageerror", error => { errors.push(error.message); console.error(device + " pageerror: " + error.message); });
    page.setDefaultTimeout(12000);
    await page.goto(origin + "/#studio");
    const cards = page.locator(".chat-discovery button");
    await cards.first().waitFor();
    assert.equal(await cards.count(), 3);
    assert.ok(await cards.locator("img").evaluateAll(nodes => nodes.every(img => img.complete && img.naturalWidth)));
    const rail=page.locator(".cp-bar:visible").getByRole("group",{name:"Sohbet araçları"});
    assert.equal(await rail.getByRole("button").count(),5);
    const composer=page.getByRole("textbox",{name:"Asistana mesaj"});
    await composer.fill("Sohbet taslağım");
    await rail.getByRole("button",{name:"Drive’dan dosya ekle"}).click();
    await page.getByRole("dialog",{name:"Drive’dan dosya ekle"}).getByRole("button",{name:"Kapat"}).click();
    assert.equal(await composer.inputValue(),"Sohbet taslağım");
    if(output) await page.screenshot({path:path.join(output,device+".png")});
    await cards.last().click();
    await page.getByRole("dialog",{name:"Stil ve şablon"}).waitFor();
    await page.keyboard.press("Escape");
    await cards.first().click();
    await page.getByRole("dialog",{name:/[Bb]eceriler/}).first().waitFor();
    await page.evaluate(()=>localStorage.setItem("gms_cpOpen","true"));
    await page.goto(origin + "/#studio");
    await page.reload();
    await cards.nth(1).click();
    await page.getByRole("dialog",{name:"Medya stüdyosu"}).waitFor();
    assert.ok(!errors.length,errors.join(", "));
    console.log(device+" passed");
    await context.close();
  }
} finally {await browser.close()}
