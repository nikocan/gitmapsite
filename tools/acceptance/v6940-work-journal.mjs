// Run with the repository's pinned React/ReactDOM/htm vendor assets.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const origin = "http://127.0.0.1:8794";
const vendor = process.env.GIT8_CDN_DIR;
assert.ok(vendor, "GIT8_CDN_DIR is required");
const version = fs.readFileSync(path.join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', `const version="${version}"`)
  .replace("const clone=", `
    const scope=JSON.stringify([user.id,project.appId,null,null,null]);
    project.msgs[1].log.activities=Array.from({length:8},(_,i)=>({id:"read-"+i,runId:"existing",seq:i,kind:"tool",status:"completed",text:"İncelenen dosya "+i,tool:"read"}));
    if(!sessionStorage.getItem("qa-workspace-seeded-6280")){
      const canvas=document.createElement("canvas");
      canvas.width=480;canvas.height=270;
      const drawing=canvas.getContext("2d");
      drawing.fillStyle="#578792";drawing.fillRect(0,0,480,270);
      const item={url:canvas.toDataURL("image/png"),name:"Stüdyo kapak görseli",type:"image"};
      localStorage.setItem("gms_studioPanels:"+scope,JSON.stringify([{id:"cover",after:2,chatId:null,app:"gitmapp",items:[item]}]));
    }
    const clone=`)
  .replace('  if(request.origin!==location.origin)', '  if(request.protocol==="data:")return originalFetch(input,options);\n  if(request.origin!==location.origin)')
  .replace('   if(request.pathname==="/api/health")', `
   if(request.pathname==="/api/research/web"){
     qa.search=body;
     await new Promise((resolve,reject)=>{
       const timer=setTimeout(resolve,body.query==="Durdurulan arama"?3500:600);
       options.signal?.addEventListener("abort",()=>{clearTimeout(timer);reject(options.signal.reason)},{once:true});
     });
     return json({provider:"Brave Search",sources:[{title:"Web Share API",url:"https://developer.mozilla.org/en-US/docs/Web/API/Web_Share_API",snippet:"Tarayıcı üzerinden dosya ve bağlantı paylaşma."}]});
   }
   if(request.pathname==="/api/health")`);

const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"], env: { ...process.env, LANG: "C.UTF-8", LC_ALL: "C.UTF-8" } /* Türkçe dosya adı için UTF-8 yerel ayar */ });
try {
  for (const width of [390, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 840 }, reducedMotion: "reduce", hasTouch: width < 500 });
    await context.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.hostname === "unpkg.com") return route.fulfill({ path: path.join(vendor, path.basename(url.pathname)) });
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: fixture });
      const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
      if (!file.startsWith(root) || url.pathname === "/sw.js" || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({ path: file });
    });
    const page = await context.newPage(), errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(8000);
    await page.goto(origin + "/#studio");
    await page.addStyleTag({ content: "#qa-controls{display:none}" });

    await page.locator(".work-bar").waitFor();
    await page.evaluate(() => GM_WORKSPACE_QA.open());
    const history = page.locator("#studio-chat-history");
    // v6.108: günlük sohbetten Çalışma paneline taşındı; akışta tek satırlık iz kalır.
    const trail = history.locator(".gm-trail").first();
    await trail.waitFor();
    await trail.getByRole("button", { name: /^Çalışma panelinde aç: / }).waitFor();
    if (width > 520) assert.match(await trail.innerText(), /8 adım/);
    const images = history.getByRole("region", { name: "Üretilen görseller" });
    await images.getByRole("img", { name: "Stüdyo kapak görseli" }).waitFor();
    assert.equal(await images.locator("figure").evaluate(node => getComputedStyle(node).borderTopWidth), "0px");
    await images.getByRole("button", { name: "Kaydet", exact: true }).click();
    assert.equal(await images.getByRole("button", { name: "Kaydedildi" }).isDisabled(), true);
    const download = page.waitForEvent("download");
    await images.getByRole("button", { name: "İndir", exact: true }).click();
    assert.match((await download).suggestedFilename(), /Stüdyo kapak görseli\.png$/);
    await images.getByRole("button", { name: "Tasarımda aç", exact: true }).click();
    await page.locator("#studio-image-output").waitFor();
    await page.getByRole("button", { name: "Önizlemeyi kapat", exact: true }).click();

    const prompt = page.locator("textarea.gta:visible").first();
    await prompt.fill("/araştır Web Share API");
    await prompt.press("Enter");
    await history.getByText("Web kaynakları aranıyor", { exact: true }).waitFor();
    const sources = history.getByRole("region", { name: "Kaynaklar", exact: true });
    await sources.getByRole("link", { name: "Web Share API" }).waitFor();
    assert.deepEqual(await page.evaluate(() => GM_WORKSPACE_QA.search), { query: "Web Share API" });
    await sources.getByRole("button", { name: "Web Share API kaydet" }).click();

    await prompt.fill("/araştır Durdurulan arama");
    await prompt.press("Enter");
    await history.getByText("Web kaynakları aranıyor", { exact: true }).waitFor();
    await prompt.press("Escape");
    // v6.115: durdurulan iş hem sohbet izinde hem akışta görünebilir
    await history.locator(':text-is("Durduruldu"):visible').first().waitFor();
    assert.equal(await history.getByRole("region", { name: "Kaynaklar", exact: true }).count(), 1);

    await page.evaluate(() => dispatchEvent(new CustomEvent("gm:studio", { detail: { ...GM_WORKSPACE_QA.project, openWorkspace: true } })));
    const pane = page.locator("#studio-workspace-pane");
    await pane.locator('summary[aria-label="Diğer görünümler ve araçlar"]').click();
    await pane.getByRole("button", { name: "Proje alanı", exact: true }).click();
    const saved = pane.getByRole("region", { name: "Kaydedilen kaynaklar", exact: true });
    await saved.getByRole("link", { name: "Web Share API" }).waitFor();
    await saved.getByRole("button", { name: "Web Share API kaydını kaldır" }).click();
    await saved.waitFor({ state: "detached" });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.deepEqual(errors, []);

    await page.evaluate(() => dispatchEvent(new Event("gm:cp-open")));
    const assistant = page.locator(".cp:visible");
    const input = assistant.getByRole("textbox", { name: "Asistana mesaj" });
    await input.fill("Web Share API desteğini internette araştır");
    await input.press("Enter");
    await assistant.getByRole("link", { name: "Web Share API" }).waitFor();
    assert.equal((await page.evaluate(() => GM_WORKSPACE_QA.search)).query, "Web Share API desteğini");
    assert.deepEqual(errors, []);
    console.log(width + " px: journal, cancel, research, project sources, image and assistant passed");
    await context.close();
  }
} finally {
  await browser.close();
}
