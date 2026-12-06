import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const vendor = process.env.GIT8_CDN_DIR;
if (!vendor) throw new Error("GIT8_CDN_DIR is required");
const version = fs.readFileSync(path.join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', `const version="${version}"`)
  .replace('byok:[],tiers:', 'byok:[{provider:"openai",connected:true}],tiers:')
  .replace('if(["/api/models"', 'if(request.pathname==="/api/keys/openai/models")return json({models:[{id:"gpt-5-mini",tier:"hizli"},{id:"gpt-5-nano",tier:"hizli"}]});\n   if(["/api/models"');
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
    page.setDefaultTimeout(10000);
    await page.goto("http://127.0.0.1:8791/");
    await page.addStyleTag({content:"#qa-controls{display:none!important}"});
    await page.getByRole("textbox",{name:"Yeni proje fikri"}).waitFor();
    if(width<=820) await page.locator('summary[aria-label="Proje araçları"]').click();
    const button=page.getByRole("button",{name:/Dil modeli seç/}).first();
    await button.click();
    const panel=page.getByRole("dialog",{name:"Dil modeli seç"});
    for(const theme of ["dark","light"]){
      await page.evaluate(t=>GitmappSpectrum.setTheme(t),theme);
      await panel.waitFor();
      await panel.getByRole("combobox",{name:"Hesap"}).selectOption("openai");
      await panel.getByTitle("gpt-5-mini",{exact:true}).waitFor();
      const expected=theme==="dark"?"rgb(27, 27, 35)":"rgb(255, 255, 255)";
      assert.equal(await panel.evaluate(el=>getComputedStyle(el).backgroundColor),expected);
      const fits=await panel.evaluate(el=>{
        const rect=el.getBoundingClientRect();
        const input=el.querySelector("input");
        const icon=el.querySelector(".model-search-field svg").getBoundingClientRect();
        const textStart=input.getBoundingClientRect().left+parseFloat(getComputedStyle(input).paddingLeft);
        return rect.left>=0 && rect.right<=innerWidth && textStart>icon.right+3;
      });
      assert.ok(fits,"Panel ve arama metni ekrana sığmalı");
      if(process.env.GITMAPP_SCREEN_DIR && device==="phone"){
        fs.mkdirSync(process.env.GITMAPP_SCREEN_DIR,{recursive:true});
        await panel.screenshot({path:path.join(process.env.GITMAPP_SCREEN_DIR,theme+".png")});
      }
      const search=panel.getByRole("searchbox");await search.fill("xyz");await panel.getByText("Aramana uyan model bulunamadı.").waitFor();await search.fill("");
    }
    await context.close();
  }
} finally { await browser.close(); }
