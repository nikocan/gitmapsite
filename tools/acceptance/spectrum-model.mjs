import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const vendor = process.env.GIT8_CDN_DIR;
if (!vendor) throw new Error("GIT8_CDN_DIR is required");
const output = path.join(root, "validation/screens/spectrum-model");
fs.mkdirSync(output, { recursive: true });
const version = fs.readFileSync(path.join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', `const version="${version}"`)
  .replace('"studio:qa-workspace":project', '"studio:qa-workspace":null');
const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
try {
  for (const [device, width, height] of [["desktop", 1440, 1000], ["phone", 390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
    await context.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.hostname === "unpkg.com") return route.fulfill({ path: path.join(vendor, path.basename(url.pathname)) });
      if (url.origin !== "http://127.0.0.1:8791") return route.abort();
      if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: fixture.replaceAll("Önizleme", "gpt-6.2-sol") });
      if (url.pathname.startsWith("/api/")) return route.fulfill({ status: 503, json: { error: "Unexpected request" } });
      const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
      return file.startsWith(root) && url.pathname !== "/sw.js" && fs.statSync(file, { throwIfNoEntry: false })?.isFile()
        ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: "" });
    });
    const page = await context.newPage();
    const errors = []; page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(12000);
    await page.goto("http://127.0.0.1:8791/#studio");
    await page.addStyleTag({content:"#qa-controls{display:none}"});
    await page.getByRole("button",{name:"Çalışma",exact:true}).click();
    await page.locator(".studio-start").waitFor();
    await page.evaluate(()=>window.__gmStudio.chooseRoute({provider:"gitmapp",model:"gpt-6.2-sol",autoModel:false}));
    const model=page.locator(".ccf .k-model>.ccf-b");
    await model.click();
    await page.getByRole("menuitemradio",{name:"Çok yüksek",exact:true}).click();
    await page.waitForFunction(()=>window.__gmStudio.ayarlar.reasoningEffort==="xhigh");
    const prompt=page.getByRole("textbox",{name:"Proje fikri"});
    await prompt.fill("Bir takvim uygulaması");
    await model.click();
    await page.getByRole("menuitemradio",{name:"Yüksek Daha ayrıntılı ve kapsamlı",exact:true}).click();
    await page.waitForFunction(()=>window.__gmStudio.ayarlar.detail==="ayrintili");
    assert.equal(await page.evaluate(()=>window.__gmStudio.ayarlar.reasoningEffort),"xhigh");
    assert.equal(await prompt.inputValue(),"Bir takvim uygulaması");
    assert.equal(await page.evaluate(()=>window.__gmStudio.modelChoice.model),"gpt-6.2-sol");
    await model.click();
    assert.equal(await page.getByRole("menuitemradio",{name:"Çok yüksek",exact:true}).getAttribute("aria-checked"),"true");
    await page.screenshot({path:path.join(output,device+"-model-xhigh.png")});
    assert.deepEqual(errors,[]);
    assert.equal(await page.evaluate(()=>GM_WORKSPACE_QA.requests.filter(r=>r.method==="POST"&&r.path.startsWith("/api/ai/")).length),0);
    console.log(device+": exact Sol selection, xhigh, independent output length and draft preserved");
    await context.close();
  }
} finally { await browser.close(); }
