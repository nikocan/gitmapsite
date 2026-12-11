// v6.110 Sade arama alanları: arama kutusunun içinde ikinci kutu (zemin, çerçeve, odak halkası) yok; tek dış alan.
// Çalıştır: GIT8_CDN_DIR=<react/htm umd> GIT8_CHROMIUM=<chrome> node tools/acceptance/v6108-work-panel.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const origin = "http://127.0.0.1:8798";
const vendor = process.env.GIT8_CDN_DIR;
assert.ok(vendor, "GIT8_CDN_DIR is required");
const shots = path.join(root, "validation/screens/v6110");
fs.mkdirSync(shots, { recursive: true });
const version = fs.readFileSync(path.join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', `const version="${version}"`)
  .replace("const clone=", `
    project.msgs[1].log.activities=[
      {id:"r:plan",runId:"existing",seq:1,kind:"tool",status:"completed",text:"İstek ve proje bağlamı okundu",tool:"plan"},
      ...Array.from({length:4},(_,i)=>({id:"read-"+i,runId:"existing",seq:2+i,kind:"tool",status:"completed",text:"İncelenen dosya "+i,tool:"read"})),
      {id:"w1",runId:"existing",seq:7,kind:"tool",status:"completed",text:"Ana sayfa güncellendi",detail:"index.html",tool:"edit"},
      {id:"c1",runId:"existing",seq:8,kind:"tool",status:"completed",text:"Önizleme kontrolü geçti",tool:"validation"}];
    const clone=`);

const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
try {
  const sel = ".spectrum-side-search-field,.radar-search-field,.ag-disc-search,.gm-sfs-search,.gm-envato-search,.pj-q,.skm-q,.skl-q,.gcc-search,.ks-field";
  for (const width of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 860 }, reducedMotion: "reduce", hasTouch: width < 500 });
    await context.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.hostname === "unpkg.com") return route.fulfill({ path: path.join(vendor, path.basename(url.pathname)) });
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: fixture });
      const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
      if (!file.startsWith(root) || url.pathname === "/sw.js" || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({ path: file });
    });
    const page = await context.newPage(), errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.setDefaultTimeout(8000);
    let checked = 0;
    for (const view of ["studio", "kesfet", "ana", "sablonlar", "beceriler", "baglantilar"]) {
      await page.goto(origin + "/#" + view);
      await page.locator(".work-bar").waitFor();
      await page.waitForTimeout(900);
      const fields = page.locator(sel);
      for (let k = 0; k < await fields.count(); k++) {
        const field = fields.nth(k), input = field.locator("input").first();
        if (!(await field.isVisible()) || !(await input.count())) continue;
        await input.fill("nahitcan@gmail.com");
        await input.focus();
        const inner = await input.evaluate((el) => { const c = getComputedStyle(el); return { bg: c.backgroundColor, border: c.borderTopWidth, outline: c.outlineStyle === "none" ? "0" : c.outlineWidth, shadow: /^none$|\/ 0\)|rgba\(0, 0, 0, 0\)/.test(c.boxShadow) ? "none" : c.boxShadow }; });
        assert.deepEqual(inner, { bg: "rgba(0, 0, 0, 0)", border: "0px", outline: "0", shadow: "none" }, view + " arama alanında iç kutu var");
        const outer = await field.evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius));
        assert.ok(outer >= 18, view + " dış alan yuvarlak olmalı");
        if (width > 500) await field.screenshot({ path: path.join(shots, `${view}-${k}.png`) });
        await input.fill("");
        checked++;
      }
    }
    assert.ok(checked >= 6, "en az altı arama alanı denetlenmeli");
    assert.deepEqual(errors, []);
    await context.close();
    console.log("ok", width, checked);
  }
} finally {
  await browser.close();
}
