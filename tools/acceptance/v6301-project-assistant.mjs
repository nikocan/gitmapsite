// Actual application in Chromium with local fixture accounts and no provider calls.
// GIT8_CHROMIUM=/path/to/chromium GIT8_CDN_DIR=/absolute/pinned-vendor node tools/acceptance/v6301-project-assistant.mjs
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
  .replace('const version="6.28.0"', 'const version="6.30.1"');
const output = process.env.GIT8_FOCUS_SCREEN_DIR;
if (output) fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
const results = [];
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
    try { await page.locator(".work-bar").waitFor(); }
    catch (error) { console.error((await page.locator("body").innerText()).slice(0,1200)); if (output) await page.screenshot({path:path.join(output,device+"-startup-error.png")}); throw error; }
    await page.evaluate(() => {
      dispatchEvent(new CustomEvent("gm:studio", { detail: { ...GM_WORKSPACE_QA.project, openWorkspace: true } }));
    });
    await page.frameLocator('#studio-output iframe[title="Önizleme"]').getByLabel("Adın").waitFor();
    const picker = page.getByRole("group", { name:"Çalışma modu", exact:true });
    await picker.getByRole("button", { name:"Proje asistanı", exact:true }).click();
    const brief = page.getByRole("region", { name: "Proje asistanı" });
    await brief.getByRole("heading", { name: "Forma mağaza" }).waitFor();
    assert.match(await brief.innerText(), /Sade bir forma mağazası/);
    const input = page.locator(".cp-box textarea:visible");
    await input.fill("Sepeti telefonda kolay kullanmak istiyorum.");
    await brief.getByRole("button", { name: "Planla", exact: true }).click();
    const draft = await input.inputValue();
    assert.match(draft, /^Sepeti telefonda/);
    assert.match(draft, /kabul ölçütlerini/);
    await picker.getByRole("button", { name:"Sohbet", exact:true }).click();
    assert.equal(await brief.count(), 0);
    assert.equal(await input.inputValue(), draft);
    await picker.getByRole("button", { name:"Proje asistanı", exact:true }).click();
    await input.press("Enter");
    await page.locator(".cp-m .cp-t").getByText(/Mesajın konuşmaya eklendi/).first().waitFor();
    await brief.getByRole("button", { name: "Tasarımda aç" }).click();
    await page.getByRole("region", { name: "Tasarım sahnesi" }).waitFor();
    await picker.getByRole("button", { name:"Proje asistanı", exact:true }).click();
    await page.locator(".cp-u").getByText(/Sepeti telefonda/).waitFor();
    await brief.getByRole("button", { name: "Önizle" }).click();
    await page.frameLocator('#studio-output iframe[title="Önizleme"]').getByLabel("Adın").waitFor();
    // A provider-proposed action must reach the existing Studio after the user applies it.
    await picker.getByRole("button", { name:"Proje asistanı", exact:true }).click();
    await page.evaluate(() => {
      const original = window.fetch;
      window.fetch = (url, options) => {
        if (!String(url).endsWith("/api/ai/copilot")) return original(url, options);
        const reply = 'Geliştirme isteği hazır. <eylem>[{"t":"prompt","metin":"Sepet düğmesini büyüt."}]</eylem>';
        return Promise.resolve(new Response("data: " + JSON.stringify({t:"done", reply}) + "\n\n", {headers:{"Content-Type":"text/event-stream"}}));
      };
    });
    await brief.getByRole("button", {name:"Geliştir", exact:true}).click();
    await input.press("Enter");
    await page.locator(".cp-ok").last().click();
    await page.waitForFunction(() => window.__gmStudio?.istemKutusu === "Sepet düğmesini büyüt.");
    await brief.getByRole("button", {name:"Önizle"}).click();
    await page.evaluate(() => GM_WORKSPACE_QA.second());
    await picker.getByRole("button", { name:"Proje asistanı", exact:true }).click();
    await brief.getByRole("heading", { name: "İkinci proje" }).waitFor();
    assert.equal(await page.locator(".cp-u").count(), 0);
    assert.ok(!(await brief.innerText()).includes("Sade bir forma"));
    assert.equal(await input.inputValue(), "");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.deepEqual(errors, []);
    results.push({device, passed:true});
    await context.close();
  }
  console.log(JSON.stringify(results));
} finally {
  await browser.close();
}
