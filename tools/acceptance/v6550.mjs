// GIT8_CDN_DIR=/absolute/pinned-vendor GIT8_CHROMIUM=/usr/bin/chromium node tools/acceptance/v6550.mjs
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = resolve(fileURLToPath(new URL("../../", import.meta.url)));
const origin = "http://127.0.0.1:8795";
const vendor = process.env.GIT8_CDN_DIR;
assert.ok(vendor, "Pinned React, ReactDOM and htm assets are required");
const version = readFileSync(join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
const model = "anthropic/claude-sonnet-4.5";
const snapshot = "claude-sonnet-4-5-20250929";
const personal = "openai/gpt-6.2-sol";
const branch = "feature/mobile";
const repo = "ornek/forma";
const fixture = readFileSync(join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', `const version="${version}"`)
  .replace('gitContext:null,media:', `gitContext:{source:"github",repo:"${repo}",name:"main",head:"main-sha",base:"main"},media:`)
  .replace('if(["/api/models","/api/ai/models"].includes(request.pathname))', `
   qa.wire ||= [];
   qa.wire.push({path:request.pathname, query:Object.fromEntries(request.searchParams), method, body});
   const model="${model}", snapshot="${snapshot}", personal="${personal}", repo="${repo}", branch="${branch}";
   const records=[{id:"openai/gpt-5.2",tier:"dengeli",family:"gpt",credits:3},{id:model,tier:"dengeli",family:"claude",credits:3}];
   if(request.pathname==="/api/ai/models")return json({default:records[0].id, platform:records,byok:[{provider:"openrouter",label:"OpenRouter",connected:true}],tiers:{dengeli:3}});
   if(request.pathname==="/api/keys/openrouter/models")return json({models:[{id:personal,tier:"dengeli",family:"gpt"}]});
   if(request.pathname==="/api/ai/models/test")return json({ok:true,message:"Yanıt verdi",model:body.model,provider:"OpenRouter",reportedModel:personal+"-snapshot"});
   if(request.pathname==="/api/apps/saved-app/git")return json(request.searchParams.get("source")==="github"?{repo,defaultBranch:"main",branches:["main",branch]}:{defaultBranch:"main",branches:["main","feature/local"]});
   if(request.pathname==="/api/apps/saved-app/git/branch"){
    return json({head:request.searchParams.get("name")==="main"?"main-sha":"feature-sha",html:request.searchParams.get("name")==="main"?markup:undefined});
   }
   if(request.pathname==="/api/apps/saved-app/git/compare")return json({ahead:0,behind:0});
   if(request.pathname==="/api/ai/todos")return json({todos:[{title:"Başlığı iyileştir"},{title:"Düğme yazısını güncelle"}],model,per:0});
   if(request.pathname==="/api/ai/generate"){
    const second=body.prompt.includes("2. adımı");
    const result={t:"done",html:markup.replace("Yeni sezon, yeni başlangıç.","Yeni forma sezonu").replace("Sepete ekle: 0",second?"Formayı sepete ekle: 0":"Sepete ekle: 0"),summary:"Adım uygulandı.",model,
     execution:{requested:model,actual:{model,provider:"OpenRouter"},reportedModel:snapshot,mode:"patch"},
     commit:{status:"saved",sha:second?"feature-step-2":"feature-step-1"}};
    return new Response("data: "+JSON.stringify(result)+"\\n\\n",{headers:{"Content-Type":"text/event-stream"}});
   }
   if(request.pathname==="/api/agent/runs"&&method==="POST")return json({id:"run-one"});
   if(request.pathname==="/api/agent/runs/run-one")return json({id:"run-one",status:"done",model:snapshot,target:{repo,branch:"main",requestedModel:model},events:[{t:"result",status:"pr_ready",pr:{number:2,url:"https://github.com/"+repo+"/pull/2"}}],total:1});
   if(["/api/models","/api/ai/models"].includes(request.pathname))`);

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
      page.on("pageerror", error => { errors.push(error.message); console.error(error.stack); });
      page.setDefaultTimeout(10000);
      await page.goto(origin + "/?show=forma#studio");
      await page.addStyleTag({ content: "#qa-controls{display:none}" });
      const input = page.locator("textarea.gta:visible").first();
      const picker = page.getByRole("dialog", { name: "Dil modeli seç" });
      const modelButton = page.locator(".studio-composer-model button:visible");
      const branchButton = page.locator(".ccf .k-br button").first();
      const branchSearch = page.getByRole("textbox", { name: "Dal ara ya da yeni dal adı" });
      const modeButton = page.locator(".ccf .k-mode button").first();
      const calls = path => page.evaluate(path => GM_WORKSPACE_QA.wire.filter(request => request.path === path), path);
      await input.fill("Ana dalda kalan taslak");
      await modelButton.click();
      assert.equal(await picker.getAttribute("aria-modal"), "false");
      assert.equal(await picker.getByRole("searchbox").evaluate(node => node === document.activeElement), true);
      const box = await picker.boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= width + 1 && box.y >= 0 && box.y + box.height <= height + 1, JSON.stringify(box));
      await picker.press("Escape");
      await picker.waitFor({ state: "detached" });
      assert.equal(await modelButton.evaluate(node => node === document.activeElement), true);
      await modelButton.click();
      await picker.getByLabel("Hesap").selectOption("openrouter");
      await picker.getByRole("searchbox").fill("gpt-6.2");
      await picker.getByRole("button", { name: /modelini test et/ }).click();
      await picker.getByText(personal + "-snapshot", { exact: false }).waitFor();
      assert.deepEqual((await calls("/api/ai/models/test"))[0].body, { provider: "openrouter", model: personal });
      await picker.locator(`[title="${personal}"]`).click();
      assert.equal(await input.inputValue(), "Ana dalda kalan taslak");

      await branchButton.click();
      const branches = page.locator(".ccpop-br");
      await branches.getByText(repo, { exact: true }).waitFor();
      await branches.getByRole("button", { name: "Gitmapp", exact: true }).click();
      await branches.getByRole("menuitemradio", { name: "feature/local", exact: true }).waitFor();
      assert.equal(await page.evaluate(() => window.__gmChats.project.source), "github");
      await branches.getByRole("button", { name: "GitHub", exact: true }).click();
      await branches.getByText(repo, { exact: true }).waitFor();
      await branchSearch.fill("feature/mob");
      await branchSearch.press("Enter");
      await page.waitForFunction(branch => window.__gmChats?.project?.branch === branch, branch);
      assert.equal((await calls("/api/apps/saved-app/git/branches")).length, 0);
      assert.ok((await calls("/api/apps/saved-app/git/branch")).some(({ query }) => query.source === "github" && query.repo === repo && query.name === branch));

      await modelButton.click();
      await picker.getByLabel("Hesap").selectOption("gitmapp");
      await picker.locator(`[title="${model}"]`).click();
      await modeButton.click();
      await page.getByRole("menuitemradio", { name: /^Ajan/ }).click();
      await input.fill("Mobil ürün sayfasını geliştir.");
      await input.press("Enter");
      const todos = page.getByRole("region", { name: "Yapılacaklar" });
      await todos.getByText("Başlığı iyileştir", { exact: true }).waitFor();
      const [taskList] = await calls("/api/ai/todos");
      assert.equal(taskList.body.provider, "gitmapp");
      assert.equal(taskList.body.model, model);
      assert.equal(taskList.body.modelLocked, true);
      assert.equal((await calls("/api/ai/generate")).length, 0);
      await todos.getByRole("button", { name: "Geliştirmeyi başlat" }).click();
      await todos.getByText("2/2", { exact: true }).waitFor();
      const generated = await calls("/api/ai/generate");
      assert.deepEqual(generated.map(({ body }) => [body.provider,body.model,body.modelLocked,body.commit?.repo,body.commit?.branch,body.commit?.head]), [
        ["gitmapp",model,true,repo,branch,"feature-sha"],
        ["gitmapp",model,true,repo,branch,"feature-step-1"],
      ]);

      await branchButton.click();
      await branchSearch.fill("main");
      const confirmation = page.waitForEvent("dialog");
      const switchBranch = branchSearch.press("Enter");
      const dialog = await confirmation;
      assert.match(dialog.message(), /main/);
      await dialog.accept();
      await switchBranch;
      await page.waitForFunction(() => window.__gmChats?.project?.branch === "main");
      assert.equal(await input.inputValue(), "Ana dalda kalan taslak");
      await page.waitForFunction(personal => window.__gmStudio?.modelChoice?.model === personal, personal);
      assert.match(await modeButton.getAttribute("title"), /Hızlı/);

      if (width === 1440) {
        await page.locator(".ccf .k-env button").first().click();
        await page.getByRole("button", { name: "Bağlantıları yönet" }).click();
        await page.waitForURL(/#baglantilar$/);
        await page.getByRole("button", { name: "GitHub bağlantısını incele" }).click();
        await page.getByText("Örnek hesap erişimi doğrulandı.", { exact: true }).first().waitFor();
        await page.goto(origin + "/#kod-ajani");
        await page.locator(".ka-row").getByText(/Temel dal: main/).waitFor();
        await page.locator(".ka-row .model-choice-button").click();
        assert.equal(await picker.getByLabel("Hesap").count(), 0);
        await picker.locator(`[title="${model}"]`).click();
        await page.getByRole("textbox", { name: "Görev" }).fill("Mobil ürün sayfasını iyileştir.");
        await page.getByRole("button", { name: "Görevi başlat" }).click();
        await page.getByText("Yanıt modeli · " + snapshot, { exact: true }).waitFor();
        assert.match(await page.locator(".ka-runh").innerText(), /ornek\/forma · main · İstenen model: anthropic\/claude-sonnet-4\.5/);
        assert.equal((await calls("/api/agent/runs")).find(call => call.method === "POST").body.model, model);
      }
      assert.deepEqual(errors, []);
      console.log(`${width}px passed`);
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
