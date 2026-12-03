// Run with the pinned vendor packages: node tools/acceptance/v6288.mjs /path/to/node_modules
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const vendor = process.argv[2];
if (!vendor) throw new Error("React 18.3.1 ve htm 3.1.1 içeren node_modules dizinini belirt.");
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
const fixture = await readFile(new URL("./v6279-fixture.js", import.meta.url),"utf8");
const pageHTML = (await readFile(path.join(root,"index.html"),"utf8")).replace(/<script src="(?:\.\/)?config\.js[^"]*"><\/script>/,'');
try {
  for (const accounts of [["anthropic"],["chatgpt"],["anthropic","chatgpt"]]) {
    const page = await browser.newPage();
    const errors = [];
    page.setDefaultTimeout(8000);
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*",async route=>{
      const url = new URL(route.request().url());
      if(url.hostname==="unpkg.com"){
        const local=url.pathname.slice(1).replace(/@[0-9.]+/,"");
        return route.fulfill({path:path.join(vendor,local),contentType:"application/javascript"});
      }
      if(url.origin!=="https://studio.test")return route.abort();
      if(url.pathname==="/")return route.fulfill({body:pageHTML,contentType:"text/html"});
      if(url.pathname==="/config.js")return route.fulfill({body:"",contentType:"application/javascript"});
      return route.fulfill({path:path.join(root,url.pathname)}).catch(()=>route.abort());
    });
    await page.addInitScript({content:fixture});
    // Install the provider fixture after the existing page bootstrap fixture.
    await page.route("https://studio.test/",route=>route.fulfill({contentType:"text/html",body:pageHTML.replace("<head>","<head><script>"+`(() => {
      const original=window.fetch, accounts=${JSON.stringify(accounts)};
      const models={chatgpt:"gpt-account",anthropic:"claude-account",openai:"gpt-personal"};
      window.connectedModels=accounts;window.modelTests=[];
      const agent={id:"qa_model_agent",name:"Model deneme ajanı",service:"build",status:"yayinda",version:1,tools:[],config:{model:"",tier:"dengeli",instructions:"Test ajanı",skills:[],tools:[],evals:[]}};
      window.agentModelRequests=[];

      const json=x=>Response.json(x);
      window.sentModels=[];
      window.fetch=(input,options={})=>{
        const url=new URL(input,location.href);
        if(url.pathname==="/api/ai/models")return Promise.resolve(json({platform:[{id:"gpt-platform",tier:"dengeli",family:"gpt",credits:3}],byok:Object.entries(models).map(([provider])=>({provider,label:provider,connected:window.connectedModels.includes(provider)}))}));
        const keys=url.pathname.match(/^\\/api\\/keys\\/(chatgpt|anthropic|openai)\\/models$/);
        if(keys)return Promise.resolve(json({models:[{id:models[keys[1]],tier:"dengeli",family:keys[1]==="anthropic"?"claude":"gpt"}]}));
        if(url.pathname==="/api/ai/models/test"){window.modelTests.push(JSON.parse(options.body));return Promise.resolve(json({ok:true,message:"Yanıt verdi"}))}
        if(url.pathname==="/api/ai/copilot")window.sentModels.push(JSON.parse(options.body));
        if(url.pathname==="/api/agent/runs"&&options.method==="POST"){window.agentModelRequests.push(JSON.parse(options.body));return Promise.resolve(json({id:"qa-model-run"}))}
        if(url.pathname==="/api/agent/runs/qa-model-run")return Promise.resolve(json({id:"qa-model-run",status:"done",events:[],total:0,model:"gpt-platform"}));
        if(url.pathname==="/api/hub/meta")return Promise.resolve(json({services:[{id:"build",name:"Geliştirme",icon:"code",color:"#778899"}],tools:{},templates:[],ai:true}));
        if(url.pathname==="/api/hub/agents")return Promise.resolve(json({agents:[agent],week:{runs:0}}));
        if(url.pathname==="/api/hub/agents/qa_model_agent")return Promise.resolve(json({agent,assignments:[],versions:[],runs:[],lintIssues:[],lint:100}));
        if(url.pathname==="/api/core/sites")return Promise.resolve(json({sites:[]}));

        return original(input,options);
      };
    })();`+"</script>")}));
    await page.goto("https://studio.test/#ana");
    await page.waitForFunction(()=>window.GM_WORKSPACE_QA?.requests.some(x=>x.path==="/api/me/tasks"));
    const expected=accounts.at(-1);
    const model=expected==="chatgpt"?"gpt-account":"claude-account";
    const button=scope=>scope.getByRole("button",{ name:/^Dil modeli seç/ }).first();
    const dialog=page.getByRole("dialog",{name:"Dil modeli seç"});
    const select=async(provider,id,container=dialog)=>{
      await container.getByRole("combobox",{name:"Hesap"}).selectOption(provider);
      await container.getByRole("searchbox",{name:"Model ara"}).fill(id);
      const option=container.locator('button.mp-m[title="'+id+'"]');
      await option.click();
    };

    const chat=page.getByRole("complementary",{name:"Gitmapp Asistan"});
    const chatInput=page.getByLabel("Asistana mesaj");
    await chatInput.fill("Korunacak sohbet taslağı");
    await button(chat).click();
    await dialog.getByRole("combobox",{name:"Hesap"}).selectOption(expected);
    await dialog.getByRole("searchbox",{name:"Model ara"}).fill("bulunmayan");
    await dialog.getByText("Aramana uyan model bulunamadı.").waitFor();
    await dialog.getByRole("searchbox",{name:"Model ara"}).fill(model);
    await dialog.getByRole("button",{name:/modelini test et/}).click();
    await dialog.getByText("Yanıt verdi",{exact:true}).waitFor();
    assert.deepEqual(await page.evaluate(()=>window.modelTests.at(-1)),{model,provider:expected});
    await select(expected,model);
    assert.equal(await chatInput.inputValue(),"Korunacak sohbet taslağı");
    await chatInput.fill("Bu uygulama nasıl çalışıyor?");
    await chatInput.press("Enter");
    await page.waitForFunction(()=>window.sentModels.length===1);
    await page.locator(".cp-t").filter({hasText:"etkileşimli önizlemesi"}).first().waitFor();

    await page.keyboard.press("Control+j");
    await page.evaluate(()=>{location.hash="studio"});
    const strip=page.locator("form.gbox:visible").first();
    await button(strip).waitFor();
    assert.match(await button(strip).getAttribute("aria-label"),new RegExp(expected==="chatgpt"?"ChatGPT planım":"Anthropic API hesabım"));
    const studioInput=page.locator("textarea.gta:visible").first();
    await studioInput.fill("Bu uygulama nasıl çalışıyor?");
    await studioInput.press("Enter");
    await page.waitForFunction(()=>window.sentModels.length===2);
    for(const sent of await page.evaluate(()=>window.sentModels))assert.deepEqual([sent.provider,sent.model,sent.modelLocked],[expected,model,true]);

    if(accounts.length===2){
      await page.reload();
      await page.waitForFunction(()=>window.GM_WORKSPACE_QA?.requests.some(x=>x.path==="/api/me/tasks"));
      await button(strip).waitFor();
      assert.match(await button(strip).getAttribute("aria-label"),/ChatGPT planım/);

      await page.evaluate(()=>{window.connectedModels=["anthropic"];dispatchEvent(new Event("gm:models"))});
      await strip.getByRole("button",{name:/Dil modeli seç · Hesap seç/}).waitFor();
      await studioInput.fill("Model kaldırıldığında bu taslak kalır.");
      await studioInput.press("Enter");
      await dialog.getByText(/Bağlı hesap kullanılamıyor/).waitFor();
      assert.equal(await studioInput.inputValue(),"Model kaldırıldığında bu taslak kalır.");
      assert.equal(await page.evaluate(()=>window.sentModels.length),0);
      await select("anthropic","claude-account");

      await page.evaluate(()=>{location.hash="modeller"});
      const catalog=page.locator(".model-catalog");
      await catalog.getByRole("heading",{name:"Dil modelleri"}).waitFor();
      await catalog.getByRole("combobox",{name:"Hesap"}).selectOption("gitmapp");
      await catalog.getByRole("searchbox",{name:"Model ara"}).fill("gpt-platform");
      await catalog.locator('button[title="gpt-platform"]').click();
      await catalog.locator('button[title="gpt-platform"][aria-pressed=true]').waitFor();

      await page.evaluate(()=>{location.hash="kod-ajani"});
      const codeAgent=page.locator(".kodajan");
      await button(codeAgent).click();
      await dialog.locator('button[title="gpt-platform"]').click();
      await codeAgent.getByLabel("Görev").fill("Örnek proje başlığını düzenle.");
      await codeAgent.getByRole("button",{name:"Başlat",exact:true}).click();
      await page.waitForFunction(()=>window.agentModelRequests.length===1);
      assert.equal(await page.evaluate(()=>window.agentModelRequests[0].model),"gpt-platform");
      await codeAgent.getByText(/Kullanılan model/).waitFor();

      await page.evaluate(()=>{location.hash="ajanlar?ajan=qa_model_agent"});
      await page.getByRole("button",{name:"Model ve sınırları düzenle"}).click();
      const policy=page.locator(".hub-policy");
      await button(policy).click();
      await dialog.locator('button[title="gpt-platform"]').click();
      assert.match(await button(policy).getAttribute("aria-label"),/gpt.platform/i);

    }
    assert.deepEqual(errors,[]);
    console.log(accounts.join(" + ")+" → "+model+" (Sohbet, Stüdyo ve katalog)");
    await page.close();
  }
} finally { await browser.close(); }
