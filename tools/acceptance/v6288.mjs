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
  for (const accounts of [["anthropic"],["chatgpt"],["anthropic","chatgpt"],["openai"],["anthropic","chatgpt","openai"]]) {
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
      const models={openai:"gpt-6.2-sol",chatgpt:"gpt-account",anthropic:"claude-account"};
      const json=x=>Response.json(x);
      window.sentModels=[];
      window.fetch=(input,options={})=>{
        const url=new URL(input,location.href);
        if(url.pathname==="/api/ai/models")return Promise.resolve(json({platform:[],byok:Object.entries(models).map(([provider])=>({provider,label:provider,connected:accounts.includes(provider)}))}));
        const keys=url.pathname.match(/^\\/api\\/keys\\/(openai|chatgpt|anthropic)\\/models$/);
        if(keys)return Promise.resolve(json({default:models[keys[1]],models:[{id:models[keys[1]],tier:"dengeli",family:keys[1]==="anthropic"?"claude":"gpt"}]}));
        if(url.pathname==="/api/ai/copilot"){
          const sent=JSON.parse(options.body);
          window.sentModels.push(sent);
          if(sent.provider==="openai"){
            const done={t:"done",reply:"Gitmapp etkileşimli önizlemesi",model:"gpt-6.2-sol-qa",execution:{actual:{provider:"OpenAI",model:"gpt-6.2-sol-qa"},attempts:[]}};
            return Promise.resolve(new Response("data: "+JSON.stringify(done)+"\\n\\n",{headers:{"Content-Type":"text/event-stream"}}));
          }
        }
        return original(input,options);
      };
    })();`+"</script>")}));
    await page.goto("https://studio.test/#ana");
    await page.waitForFunction(()=>window.GM_WORKSPACE_QA?.requests.some(x=>x.path==="/api/me/tasks"));
    const expected=accounts.at(-1);
    const model=expected==="openai"?"gpt-6.2-sol":expected==="chatgpt"?"gpt-account":"claude-account";
    async function chooseAndSend(input,chooseButton,count){
      if(expected==="anthropic"){
        const pick = count===1?page.getByRole("button",{name:chooseButton,exact:true}):page.locator("form.gbox button.btn.g.s").filter({hasText:/hesap seç|ChatGPT planım/i}).first();
        await pick.click().catch(async error=>{
          console.error(errors,await page.evaluate(()=>({hash:location.hash,studio:window.__gmStudio?.provider,labels:[...document.querySelectorAll("button")].map(b=>b.textContent).filter(s=>/hesap|model/i.test(s)).slice(-14),title:document.querySelector("h1")?.textContent})));throw error;
        });
        const dialog=page.getByRole("dialog",{name:"Dil modeli seç"});
        if(accounts.length>1)await dialog.getByRole("button",{name:expected,exact:true}).click();
        await dialog.locator("button.mp-m").filter({hasText:model}).click();
      }
      await page.getByRole("button",{name:new RegExp(expected==="openai"?"OpenAI API hesabım ·":expected==="chatgpt"?"ChatGPT planım ·":"Anthropic API hesabım ·")}).first().waitFor();
      await input.fill("Bu uygulama nasıl çalışıyor?");await input.press("Enter");
      await page.waitForFunction(n=>window.sentModels.length===n,count);
      const sent=await page.evaluate(()=>window.sentModels.at(-1));
      assert.deepEqual([sent.provider,sent.model],[expected,model]);
    }
    await chooseAndSend(page.getByLabel("Asistana mesaj"),"Hesap seç",1);
    await page.locator(".cp-t").filter({hasText:"etkileşimli önizlemesi"}).first().waitFor();
    if(expected==="openai")await page.getByText(/OpenAI · gpt-6.2-sol-qa/).first().waitFor();
    await page.keyboard.press("Control+j");
    await page.evaluate(()=>{location.hash="studio"});
    await chooseAndSend(page.locator("textarea.gta"),"Bu sohbet için hesap seç",2);
    assert.deepEqual(errors,[]);
    console.log(accounts.join(" + ")+" → "+model+" (Asistan ve Stüdyo)");
    if(accounts.length===2){
      await page.setViewportSize({width:1280,height:894});
      await page.addInitScript(()=>{
        if(sessionStorage.getItem("legacy-checked"))return;
        const blank={draftId:"legacy-empty",html:"",msgs:[],billingRoute:{provider:"anthropic",model:"claude-fable-5-2",autoModel:false}};
        localStorage.setItem("gms_studio:qa-workspace",JSON.stringify(blank));
        localStorage.removeItem("gms_studioModelChoice:qa-workspace");
        sessionStorage.clear();
        sessionStorage.setItem("legacy-checked","1");
        sessionStorage.setItem("qa-workspace-seeded-6279","1");
      });
      await page.reload();
      await page.waitForFunction(()=>window.GM_WORKSPACE_QA?.requests.some(x=>x.path==="/api/me/tasks"));
      if(await page.locator(".chat-workspace").count())await page.keyboard.press("Control+j");
      await page.evaluate(()=>{location.hash="studio"});
      const strip=page.locator("form.gbox").filter({visible:true}).first();
      await strip.getByRole("button",{name:"Ekle",exact:true}).click();
      await page.getByRole("menuitem",{name:"GPT modeli seç"}).click();
      const dialog=page.getByRole("dialog",{name:"Dil modeli seç"});
      await dialog.locator("button.mp-m").filter({hasText:"gpt-account"}).click();
      await strip.getByRole("button",{name:/ChatGPT planım · GPT Account/i}).waitFor();
      await page.reload();
      await page.waitForFunction(()=>window.GM_WORKSPACE_QA?.requests.some(x=>x.path==="/api/me/tasks"));
      if(await page.locator(".chat-workspace").count())await page.keyboard.press("Control+j");
      await page.evaluate(()=>{location.hash="studio"});
      await strip.getByRole("button",{name:/ChatGPT planım · GPT Account/i}).waitFor();
      await strip.getByRole("button",{name:"Ekle",exact:true}).click();
      await page.getByText("Gitmapp bakiyesi · 100 kredi",{exact:true}).first().waitFor();
      await strip.getByRole("button",{name:"Ekle",exact:true}).click();
      const input=page.locator("textarea.gta");
      await input.fill("Bu uygulama nasıl çalışıyor?");await input.press("Enter");
      await page.waitForFunction(()=>window.sentModels.length===1);
      const request=await page.evaluate(()=>window.sentModels[0]);
      assert.deepEqual([request.provider,request.model],["chatgpt","gpt-account"]);
      assert.deepEqual(errors,[]);
    }
    await page.close();
  }
} finally { await browser.close(); }
