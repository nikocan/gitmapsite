// GIT8_CDN_DIR=/absolute/pinned-vendor GIT8_CHROMIUM=/usr/bin/chromium node tools/acceptance/v6560.mjs
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = resolve(fileURLToPath(new URL("../../", import.meta.url)));
const origin = "http://127.0.0.1:8796";
const vendor = process.env.GIT8_CDN_DIR;
assert.ok(vendor, "Pinned React, ReactDOM and htm assets are required");
const version = readFileSync(join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = readFileSync(join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', `const version="${version}"`)
  .replace('   if(request.pathname==="/api/ai/plan")return json', `
   const taken=JSON.parse(sessionStorage.getItem("qa-wire")||"[]");
   const record={path:request.pathname,method,body};
   sessionStorage.setItem("qa-wire",JSON.stringify([...taken,record]));
   const sse=(...records)=>new Response(records.map(event=>"data: "+JSON.stringify(event)+"\\n\\n").join(""),{headers:{"Content-Type":"text/event-stream"}});
   if(request.pathname==="/api/ai/copilot")return sse({t:"delta",d:"Başlık seçili."},{t:"done",reply:"Başlık seçili. İçeriği birlikte inceleyebiliriz.",model:"Önizleme"});
   if(request.pathname==="/api/ai/todos")return json({todos:[{title:"Başlık"},{title:"Düğme"},{title:"Alt bilgi"}],per:0,model:"Önizleme"});
   if(request.pathname==="/api/ai/generate"){
    const step=Number(body.prompt.match(/(\\d+)\\. adımı uygula/)?.[1]||0);
    const output=markup.replace("Yeni sezon, yeni başlangıç.",step?"Ajan adımı "+step:"Mobil plan uygulandı");
    const result={t:"done",html:output,model:"Önizleme",summary:step?"Ajan adımı "+step+" tamamlandı.":"Onaylanan plan uygulandı.",expertise:{skills:[{id:"qa-ui",source:"https://example.test/ui",research:[]}]}};
    if(step===2){
     sessionStorage.setItem("qa-cloud-job",JSON.stringify({job:body.jobId,result}));
     const job=new TextEncoder().encode("data: "+JSON.stringify({t:"job",id:body.jobId})+"\\n\\n");
     return new Response(new ReadableStream({start(controller){controller.enqueue(job)}}),{headers:{"Content-Type":"text/event-stream"}});
    }
    return sse({t:"job",id:body.jobId},result);
   }
   if(/^\\/api\\/ai\\/jobs\\/[^/]+\\/stream$/.test(request.pathname)){
    const saved=JSON.parse(sessionStorage.getItem("qa-cloud-job")||"null");
    return saved&&request.pathname.includes(saved.job)?sse({t:"job",id:saved.job},saved.result):json({error:"İş bulunamadı"},404);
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
      page.setDefaultTimeout(10000);
      await page.goto(origin + "/?show=forma#studio");
      await page.addStyleTag({ content: "#qa-controls{display:none}" });
      const input = page.locator("textarea.gta:visible").first();
      const composer = page.getByRole("group", { name: "İstek türü", exact: true });
      const mode = name => composer.getByRole("button", { name, exact: true });
      const phone = width <= 820;
      const modeTrigger = page.locator('.studio-phone-mode summary[aria-label^="İstek türü"]');
      const modeSelect = composer.getByRole("combobox", { name: "İstek türü", exact: true });
      const selectMode = async name => {
        if (phone) await modeTrigger.click();
        if (!phone && await modeSelect.isVisible()) await modeSelect.selectOption({ label: name });
        else await mode(name).click();
      };
      const activeMode = async name => {
        if (phone) assert.equal(await modeTrigger.getAttribute("aria-label"), "İstek türü · " + name);
        else if (await modeSelect.isVisible()) assert.equal(await modeSelect.locator("option:checked").innerText(), name);
        else assert.equal(await mode(name).getAttribute("aria-pressed"), "true");
      };
      const pane = page.locator("#studio-workspace-pane");
      const history = page.getByRole("region", { name: "Stüdyo konuşması" });
      const wire = path => page.evaluate(path => JSON.parse(sessionStorage.getItem("qa-wire")||"[]").filter(call => call.path === path), path);

      await selectMode("Sohbet");
      await input.fill("Başlığı değiştir.");
      await page.getByRole("button", { name: "Çalışma alanı", exact: true }).click();
      await pane.getByRole("tab", { name: "Tasarımı düzenle" }).click();
      await page.frameLocator('iframe[title="Tasarım tuvali"]').getByRole("heading", { name: "Yeni sezon, yeni başlangıç." }).click();
      await activeMode("Sohbet");
      assert.equal(await input.inputValue(), "Başlığı değiştir.");
      await input.press("Enter");
      await history.getByText("Başlık seçili. İçeriği birlikte inceleyebiliriz.", { exact: true }).waitFor();
      const [reply] = await wire("/api/ai/copilot");
      assert.equal(reply.body.mode, "sohbet");
      assert.equal(reply.body.caps, false);
      assert.equal(reply.body.context.secili.etiket, "h1");
      assert.equal((await wire("/api/ai/design")).length, 0);
      assert.equal((await wire("/api/ai/generate")).length, 0);

      if (phone) {
        await pane.locator('summary[aria-label="Diğer çalışma görünümleri"]').click();
        await pane.getByRole("button", { name: "Kod", exact: true }).click();
      } else {
        await pane.getByRole("tab", { name: "Kod", exact: true }).click();
      }
      await pane.getByRole("button", { name: "Sohbete dön" }).click();
      await page.getByRole("button", { name: "Çalışma alanı", exact: true }).click();
      await pane.locator(".studio-code-view").waitFor();
      await pane.getByRole("button", { name: "Sohbete dön" }).click();
      await selectMode("Planla");
      await input.fill("Ürünleri mobilde karşılaştırmak daha kolay olsun.");
      await input.press("Enter");
      const plan = page.getByRole("region", { name: "Yapım planı" });
      await plan.waitFor();
      await page.getByRole("button", { name: "Planı gör", exact: true }).waitFor();
      assert.equal((await wire("/api/ai/generate")).length, 0);
      assert.equal((await wire("/api/ai/plan"))[0].body.collaborative, true);
      await plan.getByRole("button", { name: "Geliştirmeyi başlat", exact: true }).click();
      await history.getByText("Onaylanan plan uygulandı.", { exact: true }).waitFor();
      await plan.waitFor({ state: "detached" });
      const operation = history.getByRole("button", { name: /^Önizleme güncellendi/ }).last();
      if(await operation.getAttribute("aria-expanded")!=="true")await operation.click();
      await history.getByRole("button", { name: /^Kullanılan uzmanlıklar/ }).click();
      assert.equal(await history.getByRole("link", { name: "qa-ui", exact: true }).getAttribute("href"),"https://example.test/ui");
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);

      if(width === 1440){
        await page.evaluate(() => window.history.replaceState(null, "", "/#studio"));
        await page.getByRole("button", { name: "Çalışma alanı", exact: true }).click();
        await pane.getByRole("tab", { name: "Kod", exact: true }).click();
        await input.fill("Bağlantıdan önceki taslak");
        await page.locator(".ccf .k-env button").first().click();
        await page.getByRole("button", { name: "Bağlantıları yönet" }).click();
        await page.waitForURL(/#baglantilar$/);
        await page.getByRole("button", { name: "GitHub bağlantısını incele" }).waitFor();
        await page.evaluate(() => window.history.replaceState(null, "", "/#github-baglandi"));
        await page.evaluate(() => localStorage.setItem("gms_afterLink", JSON.stringify("baglantilar")));
        await page.reload();
        await page.addStyleTag({ content: "#qa-controls{display:none}" });
        await page.getByRole("button", { name: "Stüdyo’ya dön" }).click();
        assert.equal(await pane.getByRole("tab", { name: "Kod", exact: true }).getAttribute("aria-selected"), "true");
        assert.equal(await input.inputValue(), "Bağlantıdan önceki taslak");
        await activeMode("Planla");
        await pane.getByRole("button", { name: "Sohbete dön" }).click();

        await selectMode("Geliştir");
        await page.locator(".ccf .k-mode button").first().click();
        await page.getByRole("menuitemradio", { name: /^Ajan/ }).click();
        await input.fill("Mobil mağazayı üç adımda iyileştir.");
        await input.press("Enter");
        const todos = page.getByRole("region", { name: "Yapılacaklar" });
        await todos.getByRole("button", { name: "Geliştirmeyi başlat", exact: true }).click();
        await page.waitForFunction(() => {
          const serverJob=JSON.parse(sessionStorage.getItem("qa-cloud-job")||"null");
          return serverJob && Object.keys(localStorage).filter(key=>key.startsWith("gms_studioMsgs:"))
            .some(key=>JSON.parse(localStorage.getItem(key)).some(message=>message.log?.job===serverJob.job));
        });
        await page.reload();
        await page.addStyleTag({ content: "#qa-controls{display:none}" });
        await todos.getByText("2/3", { exact: true }).waitFor();
        assert.equal((await wire("/api/ai/generate")).length, 3);
        await todos.getByRole("button", { name: "Devam et", exact: true }).click();
        await todos.getByText("3/3", { exact: true }).waitFor();
        const generation = await wire("/api/ai/generate");
        assert.deepEqual(generation.slice(1).map(call=>Number(call.body.prompt.match(/(\d+)\. adımı uygula/)[1])),[1,2,3]);
        assert.equal((await wire("/api/ai/jobs/"+generation[2].body.jobId+"/stream")).length, 1);
      }
      assert.deepEqual(errors, []);
      console.log(`${width}px passed`);
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
