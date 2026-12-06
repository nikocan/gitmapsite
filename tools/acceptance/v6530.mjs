// GIT8_CDN_DIR=/absolute/pinned-vendor GIT8_CHROMIUM=/usr/bin/chromium node tools/acceptance/v6530.mjs
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = resolve(fileURLToPath(new URL("../../", import.meta.url)));
const origin = "http://127.0.0.1:8793";
const vendor = process.env.GIT8_CDN_DIR;
assert.ok(vendor, "Pinned React, ReactDOM and htm assets are required");
const version = readFileSync(join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = readFileSync(join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', `const version="${version}"`)
  .replace('if(request.pathname==="/api/ai/plan")return json', `
   if(request.pathname==="/api/ai/plan"&&body.collaborative){
    (qa.planRequests ||= []).push(body);
    if(!body.feedback)return json({plan:"",review:{summary:"Mobil ürün sayfası için bir karar gerekiyor.",question:{text:"Öncelik hangi işlem?",options:[{label:"Ürünleri karşılaştır",detail:"Kartlar küçük ekranda kolay taranır."},{label:"Sepete ekle",detail:"Ürün başına doğrudan eylem."}]}},model:"Önizleme"});
    if(body.feedback.endsWith("?"))return json({plan:"",review:{reply:"Tek sütun mobilde karşılaştırmayı kolaylaştırır."},model:"Önizleme"});
    return json({plan:"1. Ürün kartları: Tek sütunda göster.\\n2. Kontrol: Telefon görünümünde taşmayı kontrol et.",review:{summary:"Ürün karşılaştırması önceliklendirildi.",decisions:[{title:"Tek sütun",reason:"Dar ekranda kartları taramak kolaylaşır."}],assumptions:["Mevcut ürün verileri korunur."],checks:["390 pikselde yatay taşma olmaz."]},model:"Önizleme"});
   }
   if(request.pathname==="/api/ai/generate"&&body.plan){
    (qa.approvedRequests ||= []).push(body);
    const result={t:"done",html:markup.replace("Yeni sezon, yeni başlangıç.","Ürünleri karşılaştır"),summary:"Onaylanan plan uygulandı.",model:"Önizleme"};
    return new Response("data: "+JSON.stringify(result)+"\\n\\n",{headers:{"Content-Type":"text/event-stream"}});
   }
   if(request.pathname==="/api/ai/plan")return json`);

const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
try {
  for (const [width, height] of [[390, 844], [768, 900], [1440, 900]]) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
    try {
      await context.route("**/*", async route => {
        const url = new URL(route.request().url());
        if (url.hostname === "unpkg.com") return route.fulfill({ path: join(vendor, basename(url.pathname)) });
        if (url.origin !== origin) return route.abort();
        if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: fixture });
        const file = resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
        if (!file.startsWith(root + sep) || !statSync(file, { throwIfNoEntry: false })?.isFile()) return route.fulfill({ status: 404, body: "" });
        return route.fulfill({ path: file });
      });
      const page = await context.newPage(), errors = [];
      page.on("pageerror", error => errors.push(error.message));
      page.setDefaultTimeout(12000);
      await page.goto(origin + "/?show=forma#studio");
      await page.addStyleTag({ content: "#qa-controls{display:none}" });
      const input = page.locator("textarea.gta:visible").first();
      await input.waitFor();
      const send = async text => { await input.fill(text); await input.press("Enter"); };
      const plan = page.getByRole("region", { name: "Yapım planı" });
      const start = plan.getByRole("button", { name: "Geliştirmeyi başlat" });
      await send("Mobil tasarım seçeneklerini karşılaştır.");
      await plan.getByText("Öncelik hangi işlem?").waitFor();
      assert.equal(await start.isDisabled(), true);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      const choice = plan.getByRole("button", { name: /Ürünleri karşılaştır/ });
      const targetHeight = await choice.boundingBox();
      assert.ok(targetHeight.height >= 36, `${width}px option height ${targetHeight.height}; ${await choice.evaluate(node => {
        const style = getComputedStyle(node);
        return JSON.stringify({ minHeight:style.minHeight, height:style.height, display:style.display, className:node.className });
      })}`);
      await choice.click();
      assert.equal(await input.inputValue(), "Ürünleri karşılaştır");
      await input.press("Enter");
      await plan.getByText("Tasarım kararları").waitFor();
      assert.match(await plan.innerText(), /Dar ekranda kartları taramak kolaylaşır/);
      assert.equal(await start.isEnabled(), true);
      const requests = () => page.evaluate(() => GM_WORKSPACE_QA.planRequests);
      assert.equal((await requests()).at(-1).pendingQuestion, "Öncelik hangi işlem?");
      assert.equal((await requests()).at(-1).draftReview.question.options[1].label, "Sepete ekle");
      await plan.getByRole("button", { name: /Ürün kartları/ }).click();
      const editor = page.getByRole("dialog", { name: "İş adımını düzenle" });
      await editor.getByLabel("Ayrıntılar").fill("Kartları iki sütunlu yap.");
      await editor.getByRole("button", { name: "Tamam", exact: true }).click();
      await send("Neden bu yaklaşım?");
      await page.getByRole("region", { name: "Stüdyo konuşması" }).getByText("Tek sütun mobilde karşılaştırmayı kolaylaştırır.", { exact: true }).waitFor();
      assert.match((await requests()).at(-1).draft, /iki sütunlu/);
      assert.match((await requests()).at(-1).draftReview.decisions[0].reason, /tarama/);
      assert.match(await plan.innerText(), /iki sütunlu/);
      await send("tamam");
      assert.equal(await page.evaluate(() => GM_WORKSPACE_QA.approvedRequests?.length || 0), 0);
      await start.click();
      await page.waitForFunction(() => GM_WORKSPACE_QA.approvedRequests?.length === 1);
      const approved = await page.evaluate(() => GM_WORKSPACE_QA.approvedRequests[0]);
      assert.match(approved.plan, /iki sütunlu/);
      assert.match(approved.html, /Yeni sezon, yeni başlangıç/);
      await plan.waitFor({ state: "detached" });
      await page.getByRole("region", { name: "Stüdyo konuşması" }).getByText("Onaylanan plan uygulandı.", { exact: true }).waitFor();
      if (width === 1440) {
        await page.evaluate(() => dispatchEvent(new CustomEvent("gm:studio", { detail: { ...GM_WORKSPACE_QA.project, openWorkspace: true } })));
        await page.getByRole("tab", { name: "Tasarımı düzenle" }).click();
        const heading = page.frameLocator('iframe[title="Tasarım tuvali"]').getByRole("heading", { name: "Yeni sezon, yeni başlangıç." });
        await heading.click();
        await send("Tasarım seçeneklerini karşılaştır.");
        await page.waitForFunction(() => GM_WORKSPACE_QA.planRequests?.at(-1)?.planTarget?.selector === "h1#title");
        assert.equal((await requests()).at(-1).planTarget.label, "Yeni sezon, yeni başlangıç.");
        assert.equal(await page.evaluate(() => GM_WORKSPACE_QA.approvedRequests.length), 1);
      }
      assert.deepEqual(errors, []);
      console.log(`${width}px passed`);
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
