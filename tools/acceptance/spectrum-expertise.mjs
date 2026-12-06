import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const vendor = process.env.GIT8_CDN_DIR;
if (!vendor) throw new Error("GIT8_CDN_DIR is required");
const output = path.join(root, "validation/screens/spectrum-expertise");
fs.mkdirSync(output, { recursive: true });
const version = fs.readFileSync(path.join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', `const version="${version}"`)
  .replace('"studio:qa-workspace":project', '"studio:qa-workspace":null');
const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
try {
  for (const [device, width, height] of [["desktop", 1440, 1000], ["tablet", 768, 1024], ["phone", 390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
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
    await page.goto("http://127.0.0.1:8791/#kod-ajani");
    await page.addStyleTag({content:"#qa-controls{display:none}"});
    const choice=page.getByRole("checkbox",{name:"Göreve uygun uzmanlıkları seç"});
    await choice.waitFor();assert.equal(await choice.isChecked(),true);
    await choice.uncheck();
    await page.evaluate(()=>{const original=window.fetch;window.fetch=(url,options)=>{if(String(url).includes("/api/agent/runs")&&options?.method==="POST")window.expertiseSent=JSON.parse(options.body).expertise;return original(url,options)}});
    await page.getByRole("textbox",{name:"Görev",exact:true}).fill("Rezervasyon modelini incele");
    await page.getByRole("button",{name:"Görevi başlat",exact:true}).click();
    await page.waitForFunction(()=>GM_WORKSPACE_QA.requests.some(r=>r.path==="/api/agent/runs"&&r.method==="POST"));
    const request=await page.evaluate(()=>GM_WORKSPACE_QA.requests.findLast(r=>r.path==="/api/agent/runs"&&r.method==="POST"));
    assert.equal(await page.evaluate(()=>window.expertiseSent),false);
    assert.equal(await choice.isChecked(),false);
    await page.screenshot({path:path.join(output,device+"-expertise.png")});
    assert.deepEqual(errors,[]);
    console.log(device+": expertise opt-out reaches run request; local fixture refuses real repository execution");
    await context.close();
  }
} finally { await browser.close(); }
