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
    page.setDefaultTimeout(10000);
    await page.goto("http://127.0.0.1:8791/?show=forma#studio");
    await page.locator("textarea.gta:visible").first().waitFor();
    const preview=page.locator('iframe[title="Önizleme"]');
    const garage = fs.readFileSync(path.join(root, "templates/detaygaraj.html"), "utf8");
    await page.evaluate(source => {
      dispatchEvent(new CustomEvent("gm:studio", {detail: {
        ...structuredClone(GM_WORKSPACE_QA.project), title:"Atlas Detay Garajı", draftId:"qa-garage",
        html:prepareCatalogTemplate(source), openWorkspace:true, previewDevice:"phone"
      }}));
    }, garage);
    await page.frameLocator('iframe[title="Önizleme"]').getByRole("heading", {name:"Aracınıza yakından bakarız."}).waitFor();
    for (const [name, nominal] of [["Telefon",390],["Tablet",768],["Masaüstü",1280]]) {
      if (name !== "Telefon") {
        if (width <= 820) {
          await page.locator('summary[aria-label="Önizleme cihazı"]').click();
          await page.getByRole("button", {name,exact:true}).click();
        } else {
          await page.getByRole("button", {name:name+" görünümü",exact:true}).click();
        }
      }
      await page.waitForFunction(nominal => {
        const host = document.querySelector(".studio-preview-view .template-viewport");
        const iframe = host?.querySelector("iframe");
        if (!iframe) return false;
        const width = Math.min(nominal,host.clientWidth);
        const bounds = iframe.getBoundingClientRect();
        return Math.abs(iframe.clientWidth-nominal)<=1 && Math.abs(bounds.width-width)<=1 &&
          Math.abs(bounds.height-host.clientHeight)<=1;
      }, nominal);
      const content = await (await preview.elementHandle()).contentFrame();
      assert.ok(await content.evaluate(() => Math.abs(document.documentElement.clientWidth-innerWidth)<=1));
    }
    console.log(device+" — telefon, tablet ve masaüstü önizlemeleri sığıyor");
    await context.close();
  }
} finally { await browser.close(); }
