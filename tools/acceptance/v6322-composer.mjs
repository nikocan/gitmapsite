// Actual application in Chromium with local fixture accounts and no provider calls.
// GIT8_CHROMIUM=/path/to/chromium GIT8_CDN_DIR=/absolute/pinned-vendor node tools/acceptance/v6322-composer.mjs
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
const version = fs.readFileSync(path.join(root,"index.html"),"utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', `const version="${version}"`)
  .replace(',"studio:qa-workspace":project', '')
  .replace('id:"Önizleme",name:"Önizleme"', 'id:"gpt-6.2-sol-health",name:"GPT 6.2 Sol"');
const output = process.env.GIT8_FOCUS_SCREEN_DIR;
if (output) fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });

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
    await page.goto(origin + "/#studio?composer-test=1");
    await page.addStyleTag({content:"#qa-controls{display:none}"});
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.locator(".work-bar").waitFor();
    const start = page.locator(".studio-start:visible");
    const startMode = start.locator('summary[aria-label^="İstek türü"]');
    const startDraft = start.locator("textarea.gta");
    await startDraft.fill("Başlangıç taslağı");
    const chooseStartMode = async name => {
      await startMode.click();
      await start.getByRole("group",{name:"İstek türü",exact:true}).getByRole("button",{name,exact:true}).click();
    };
    await chooseStartMode("Sohbet");
    await start.getByRole("textbox",{name:"Sohbet mesajı"}).waitFor();
    await chooseStartMode("Geliştir");
    await start.getByRole("textbox",{name:"Proje fikri"}).waitFor();
    assert.equal(await startDraft.inputValue(),"Başlangıç taslağı");
    const openProject = openWorkspace => page.evaluate(openWorkspace => {
      dispatchEvent(new CustomEvent("gm:studio",{detail:{...GM_WORKSPACE_QA.project,openWorkspace}}));
    },openWorkspace);
    await openProject(false);
    const bar = page.locator("form.prompt-shell:visible").first();
    const textarea = page.locator("textarea.gta:visible").first();
    const shell=page.locator("form.prompt-shell:visible").first();
    await page.locator(".ws-head").waitFor({state:"attached"});
    await textarea.fill("Proje taslağı");
    assert.equal(await shell.locator(".prompt-actions").count(),0);
    assert.equal(await shell.getByRole("group",{name:"Seçili beceriler",exact:true}).count(),0);
    assert.equal(await shell.getByRole("button",{name:"Beceri seç",exact:true}).count(),0);
    const chooseProjectMode = async name => {
      const menu = page.locator('.ws-head details:has(summary[aria-label="Proje işlemleri"])');
      await menu.locator("summary").click();
      await menu.getByRole("button",{name,exact:true}).click();
    };
    await chooseProjectMode("Sohbet");
    await shell.getByRole("textbox",{name:"Sohbet mesajı"}).waitFor();
    assert.equal(await textarea.inputValue(),"Proje taslağı");
    if(device==="desktop"){
      await textarea.fill("Bu proje hangi ürünleri gösteriyor?");
      await bar.getByRole("button",{name:"Gönder",exact:true}).click();
      await page.waitForFunction(() => GM_WORKSPACE_QA.requests.some(r=>r.path==="/api/ai/copilot"&&r.method==="POST"&&r.mode==="sohbet"));
      await bar.getByRole("button",{name:"Gönder",exact:true}).waitFor();
      await textarea.fill("Proje taslağı");
    }
    await chooseProjectMode("Geliştir");
    await shell.getByRole("textbox",{name:"Değişiklik isteği"}).waitFor();
    assert.equal(await textarea.inputValue(),"Proje taslağı");
    await openProject(true);
    const pane=page.locator(".studio-pane");
    await pane.getByRole("tab",{name:"Önizleme",exact:true}).waitFor();
    const preview = page.frameLocator('iframe[title="Önizleme"]');
    await preview.getByRole("textbox",{name:"Adın"}).fill("Korunan önizleme");
    await pane.getByRole("tab",{name:"Etkinlik",exact:true}).click();
    await pane.getByRole("button",{name:"Forma mağaza Önizleme"}).click();
    assert.equal(await preview.getByRole("textbox",{name:"Adın"}).inputValue(), "Korunan önizleme");
    const sideBySide=device==="desktop"||device==="ipad";
    if(sideBySide){
      const history=page.locator("#studio-chat-history");
      const chat=await history.boundingBox(), work=await pane.boundingBox();
      assert.ok(chat.width>=398 && work.width>=360 && chat.x+chat.width<work.x, device);
      if(output) await page.screenshot({path:path.join(output,device+"-workspace.png")});
      await pane.getByRole("button",{name:"Çalışma alanını büyüt"}).click();
    }else{
      await pane.getByRole("button",{name:"Sohbete dön"}).click();
      await textarea.waitFor();
    }
    const draft = "Randevuları düzenle.\n".repeat(16);
    await textarea.fill("Taslak");
    const shortHeight=(await textarea.boundingBox()).height;
    await textarea.fill(draft);
    assert.ok((await textarea.boundingBox()).height>shortHeight);
    await textarea.focus();
    const glow=()=>shell.evaluate(el=>getComputedStyle(el,"::after").animationName);
    assert.equal(await glow(),"none");
    await page.emulateMedia({reducedMotion:"no-preference"});
    assert.equal(await glow(),"none");
    await page.emulateMedia({reducedMotion:"reduce"});
    const selectSkill = async () => {
      await bar.locator('summary[aria-label="Proje ve dosya araçları"]').click();
      await bar.getByRole("button",{name:"Beceri seç",exact:true}).click();
    };
    const skills = page.getByRole("dialog",{name:"Proje becerileri"});
    await selectSkill();
    const search = skills.getByRole("searchbox",{name:"Beceri ara"});
    await search.fill("Superpowers");
    const choose = skills.locator("button[aria-pressed]").first();
    await choose.click();
    assert.equal(await choose.getAttribute("aria-pressed"),"true");
    assert.equal(await textarea.inputValue(),draft);
    const example = skills.getByRole("button",{name:"Superpowers örnek isteğini kullan"});
    await example.click();
    const withExample = await textarea.inputValue();
    assert.ok(withExample.startsWith(draft) && withExample.includes("Aynı saatin iki kez"));
    await selectSkill();
    await search.fill("Superpowers");
    await example.click();
    assert.equal(await textarea.inputValue(),withExample);
    await selectSkill();
    const toggles = skills.locator("button[aria-pressed=false]");
    for(let i=0;i<5;i++)await toggles.first().click();
    await toggles.first().click();
    assert.equal(await skills.locator("button[aria-pressed=true]").count(),6);
    await skills.getByRole("button",{name:"Yazı alanına dön"}).click();
    const chips = page.getByRole("group",{name:"Seçili beceriler"});
    assert.equal(await chips.getByRole("button").count(),6);
    const boundsSkills = await chips.boundingBox();
    const boundsInput = await textarea.boundingBox();
    assert.ok(boundsSkills.y+boundsSkills.height<=boundsInput.y+1);
    assert.ok(boundsSkills.x>=0 && boundsSkills.x+boundsSkills.width<=width+1);
    await textarea.evaluate(el=>{el.scrollTop=el.scrollHeight});
    assert.ok(await textarea.evaluate(el=>el.scrollTop>0));
    assert.equal(await page.locator(".ghw .gh-v,.ghw .ghx").count(),0);
    await chips.getByRole("button",{name:"Superpowers becerisini kaldır"}).click();
    assert.equal(await textarea.inputValue(),withExample);
    while(await chips.getByRole("button").count())await chips.getByRole("button").first().click();
    await textarea.fill("Ren");
    const completion = page.getByRole("button",{name:/^Öneriyi tamamla/});
    const below = await completion.boundingBox();
    const field = await textarea.boundingBox();
    assert.ok(below.y>=field.y+field.height-1);
    await textarea.press("Tab");
    assert.ok((await textarea.inputValue()).startsWith("Renkleri"));
    await textarea.fill("Korunacak taslak");
    const attachments=bar.locator('summary[aria-label="Proje ve dosya araçları"]');
    await attachments.click();
    await bar.getByRole("button",{name:"Çalışma biçimi",exact:true}).click();
    await bar.getByRole("button",{name:"Planlı",exact:true}).click();
    const foot = page.locator(".ccf:visible").first();
    await foot.locator('.k-mode .ccf-b[title="Çalışma modu · Planlama"]').waitFor();
    await attachments.click();
    const fileChooser=page.waitForEvent("filechooser");
    await bar.getByRole("button",{name:"Dosya ekle",exact:true}).click();
    await (await fileChooser).setFiles({name:"kisa-not.md",mimeType:"text/markdown",buffer:Buffer.from("Örnek not")});
    await page.waitForFunction(() => document.querySelector('textarea.gta').value.includes("kisa-not.md\nÖrnek not"));
    await textarea.fill("Korunacak taslak");
    if(device==="phone"){
      for(const [label,inputAttribute] of [["Kamera","capture"],["Fotoğraflar","multiple"]]){
        await attachments.click();
        const picking=page.waitForEvent("filechooser");
        await bar.getByRole("button",{name:label,exact:true}).click();
        const chooser=await picking;
        assert.notEqual(await chooser.element().getAttribute(inputAttribute),null);
        const photo=await page.evaluate(()=>GM_WORKSPACE_QA.project.media[0].url.split(",")[1]);
        await chooser.setFiles({name:"ornek.png",mimeType:"image/png",buffer:Buffer.from(photo,"base64")});
        await shell.getByRole("img",{name:"ornek.png",exact:true}).waitFor();
        await shell.getByRole("button",{name:"Kaldır",exact:true}).click();
      }
      assert.equal(await textarea.inputValue(),"Korunacak taslak");
    }
    // v6.40: model ve çalışma modu istem kutusunun altındaki Claude Code tarzı çubukta.
    const modeChip = foot.locator(".k-mode .ccf-b");
    await modeChip.click();
    await page.getByRole("menuitemradio",{name:/^Ajan/}).click();
    assert.equal(await modeChip.getAttribute("title"),"Çalışma modu · Ajan");
    await modeChip.click();
    await page.keyboard.press("2");
    assert.equal(await modeChip.getAttribute("title"),"Çalışma modu · Hızlı");
    await modeChip.click();
    await page.getByRole("menuitemradio",{name:/^Ajan/}).click();
    assert.equal(await bar.locator('summary[aria-label^="Üretim modu"]').count(),0,"Mod seçici kutunun içinde tekrar etmemeli");
    const modelChip = foot.locator(".k-model .ccf-b");
    await modelChip.click();
    await page.getByRole("menuitemradio",{name:/^Yüksek/}).click();
    assert.match(await modelChip.getAttribute("title"),/· Yüksek$/);
    const model = { click: async()=>{ await modelChip.click(); await page.getByRole("button",{name:"Modeli değiştir…",exact:true}).click(); } };
    await model.click();
    const dialog = page.getByRole("dialog", {name:"Dil modeli seç"});
    await dialog.waitFor();
    const anchor = await modelChip.boundingBox(), panel = await dialog.boundingBox();
    assert.ok(panel.y+panel.height<=anchor.y-6 || panel.y>=anchor.y+anchor.height+6, device+" model seçici");
    assert.ok(panel.x>=0 && panel.y>=0 && panel.x+panel.width<=width+1 && panel.y+panel.height<=height+1);
    await page.keyboard.press("Escape");
    await model.click();
    await dialog.locator('button[title="gpt-6.2-sol-health"]').click();
    assert.match(await modelChip.getAttribute("title"),/GPT 6.2 sol/);
    // Read one layout frame: closing the model popup may restore/scroll focus.
    const {plusBox,sendBox,modelBox,editorBox}=await bar.evaluate(el=>{
      const box=node=>{const b=node.getBoundingClientRect();return {x:b.x,y:b.y,width:b.width,height:b.height}};
      return {plusBox:box(el.querySelector('.attachment-menu > summary')),sendBox:box(el.querySelector('button[aria-label="Gönder"]')),modelBox:box(el.parentElement.querySelector('.ccf .k-model')),editorBox:box(el.querySelector('.prompt-editor'))};
    });
    assert.ok(plusBox.x<sendBox.x && Math.abs(plusBox.y-sendBox.y)<=1, device+" artı ve gönder "+JSON.stringify({plusBox,sendBox}));
    assert.ok(modelBox.y>=editorBox.y+editorBox.height,device+" model kutunun dışında");
    assert.equal(await shell.locator(".prompt-editor .compact-model-choice").count(),0);
    assert.equal(await textarea.inputValue(), "Korunacak taslak");
    const controls = bar.locator("button:visible");
    const bounds = await controls.evaluateAll(buttons => buttons.map(button => {
      const b = button.getBoundingClientRect();
      const rail = button.closest(".direct-tools");
      const container = rail ? rail.getBoundingClientRect() : b;
      return {name:button.title, x:container.left, y:b.top, right:container.right, width:b.width, height:b.height};
    }));
    for (const b of bounds) {
      assert.ok(b.x>=0 && b.right<=width+1 && b.width>=36 && b.height>=36, device+" "+JSON.stringify(b));
    }
    if(output) await bar.screenshot({path:path.join(output,device+".png")});
    await bar.locator('summary[aria-label="Proje ve dosya araçları"]').click();
    await bar.getByRole("button",{name:"Bağdaştırıcılar",exact:true}).click();
    await bar.getByRole("button",{name:"Drive’dan dosya ekle"}).click();
    const drive = page.getByRole("dialog",{name:"Drive’dan dosya ekle"});
    await drive.getByRole("button",{name:"Kapat"}).click();
    assert.equal(await textarea.inputValue(), "Korunacak taslak");
    if(device==="desktop"){
      const bag = page.getByRole("complementary",{name:"Çanta",exact:true});
      if (!(await bag.isVisible())) await page.getByRole("button",{name:"Çanta",exact:true}).click();
      await bag.getByRole("tab",{name:"Araçlar",exact:true}).click();
      await bag.getByRole("button",{name:/Google Drive.*Dosya seç/}).click();
      await drive.getByRole("button",{name:"Kapat"}).click();
      assert.equal(new URL(page.url()).hash,"#studio");
      const picker=page.getByRole("group",{name:"Çalışma modu",exact:true});
      await picker.getByRole("button",{name:"Proje asistanı",exact:true}).click();
      await page.getByRole("region",{name:"Proje asistanı"}).locator(".gm-agent-icon").waitFor();
      const chat=page.getByRole("textbox",{name:"Asistana mesaj"});
      await chat.fill("Sohbet taslağı");
      if (!(await bag.isVisible())) await page.getByRole("button",{name:"Çanta",exact:true}).click();
      await bag.getByRole("button",{name:/Google Drive.*Dosya seç/}).click();
      await drive.getByRole("button",{name:"Kapat"}).click();
      assert.equal(await chat.inputValue(),"Sohbet taslağı");
      await page.locator(".cp-composer-controls").getByRole("button",{name:/^Dil modeli seç/}).click();
      await dialog.getByRole("button",{name:"Model seçiciyi kapat"}).click();
    }
    await page.goto(origin+"/?catalog-test=1#ui-kitler");
    const nav=page.getByRole("navigation",{name:"Katalog bölümü"});
    const kit=nav.getByRole("button",{name:"UI Kitler",exact:true});
    await kit.waitFor();
    assert.equal(await kit.getAttribute("aria-current"),"page");
    assert.equal(await nav.locator("select").count(),0);
    for (const button of await nav.getByRole("button").all()) {
      // v6.39.1: katalog bölüm sekmeleri sade (ikon gizli); dokunma hedefi en az 36 px.
      const box=await button.boundingBox();
      assert.ok(box && box.x>=0 && box.height>=36, JSON.stringify(box));
    }
    if(output) await nav.screenshot({path:path.join(output,device+"-catalog.png")});
    await nav.getByRole("button",{name:"Temalar",exact:true}).click();
    await nav.getByRole("button",{name:"Temalar",exact:true}).and(page.locator('[aria-current="page"]')).waitFor();
    await nav.getByRole("button",{name:"Araçlar ve beceriler"}).click();
    await page.getByRole("heading",{name:"Araçlar ve beceriler",exact:true}).waitFor();
    assert.deepEqual(errors,[]);
    console.log(device+" passed");
    await context.close();
  }
} finally { await browser.close(); }
