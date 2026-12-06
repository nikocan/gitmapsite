import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const vendor = process.env.GIT8_CDN_DIR;
if (!vendor) throw new Error("GIT8_CDN_DIR is required");
const output = process.env.GIT8_SCREEN_DIR;
if (output) fs.mkdirSync(output, { recursive: true });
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
    const blockedFormRequests=[];
    context.on("request",request=>{if(request.url().includes("forms-test.invalid"))blockedFormRequests.push(request.url())});
    const errors = []; page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(12000);
    await page.goto("http://127.0.0.1:8791/#magaza");
    await page.addStyleTag({content:"#qa-controls{display:none}"});
    await page.getByRole("button",{name:"Çalışma",exact:true}).click();
    await page.locator(".studio-start").waitFor();
    await page.evaluate(()=>{
      const project=structuredClone(GM_WORKSPACE_QA.project);
      project.title="Form deneyi";
      project.html='<!doctype html><html><head><title>Form deneyi</title><style>body{font:16px system-ui;padding:24px;min-height:1400px}label,input,button{display:block;margin:12px 0;padding:8px}input{max-width:100%;box-sizing:border-box}</style></head><body><h1>Profil</h1><form aria-label="Profil formu"><label for="mail">E-posta</label><input type="email" id="mail" required><label>Parola<input type="password" value="private-value"></label><input type="hidden" value="private-token"><button type="button">Kaydet</button></form><script>window.formStamp=Math.random()</script></body></html>';
      dispatchEvent(new CustomEvent("gm:studio",{detail:project}));
    });
    await page.waitForFunction(()=>window.__gmStudio?.baslik==="Form deneyi");
    await page.evaluate(()=>window.__gmStudio.openView("preview"));
    const preview=page.locator('iframe[title="Önizleme"]');
    await preview.waitFor();
    const frame=await (await preview.elementHandle()).contentFrame();
    await frame.getByLabel("E-posta").fill("test@example.test");
    const stamp=await frame.evaluate(()=>window.formStamp);
    await page.evaluate(()=>window.testPreviewNode=document.querySelector('iframe[title="Önizleme"]'));
    const originalSandbox=await preview.getAttribute("sandbox");
    assert.equal(originalSandbox.includes("allow-same-origin"),false);
    await page.getByRole("tab",{name:"Formlar",exact:true}).click();
    const form=page.getByRole("region",{name:"Form çıktıları"});
    await form.waitFor();
    assert.match(await form.innerText(),/Profil formu/);assert.match(await form.innerText(),/E-posta/);
    assert.ok(!(await form.innerText()).includes("private-value"));assert.ok(!(await form.innerText()).includes("private-token"));assert.ok(!(await form.innerText()).includes("test@example.test"));
    await page.evaluate(async()=>{
      const api=GitmappSpectrumWorkspace({React,html:htm.bind(React.createElement),Icon:()=>null});
      const schema=api.readForms('<img src="https://forms-test.invalid/image"><iframe src="https://forms-test.invalid/frame"></iframe><script>window.formExecuted=true</script><form><label>Etiket<textarea>private-default</textarea></label></form>');
      if(schema.forms[0].fields[0].label!=="Etiket"||window.formExecuted)throw new Error("Form kaynak izolasyonu bozuldu");
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    });
    assert.deepEqual(blockedFormRequests,[]);
    if (output) await page.screenshot({path:path.join(output,device+"-forms.png")});
    await page.getByRole("button",{name:"Canlıda dene",exact:true}).click();
    await page.getByRole("tab",{name:"Kod",exact:true}).click();
    await page.locator(".studio-code-view").waitFor();
    await page.getByRole("tab",{name:"Önizleme",exact:true}).click();
    assert.equal(await frame.getByLabel("E-posta").inputValue(),"test@example.test");
    assert.equal(await frame.evaluate(()=>window.formStamp),stamp);
    await page.getByRole("tab",{name:"Tasarımı düzenle",exact:true}).click();
    await page.locator("#studio-design-output").waitFor();
    await page.getByRole("tab",{name:"Önizleme",exact:true}).click();
    assert.equal(await page.evaluate(()=>window.testPreviewNode===document.querySelector('iframe[title="Önizleme"]')),true);
    assert.equal(await frame.getByLabel("E-posta").inputValue(),"test@example.test");
    assert.equal(await preview.getAttribute("sandbox"),originalSandbox);
    if (output) await page.screenshot({path:path.join(output,device+"-workspace.png")});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    assert.deepEqual(errors,[]);
    assert.equal(await page.evaluate(()=>GM_WORKSPACE_QA.requests.filter(r=>r.method==="POST"&&r.path.startsWith("/api/ai/")).length),0);
    console.log(device+": preview/code/design/form transitions preserve iframe identity and entered data; no AI call; sandbox intact");
    await context.close();
  }
} finally { await browser.close(); }
