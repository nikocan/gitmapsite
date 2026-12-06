// GIT8_CDN_DIR=/path/to/pinned-vendor GIT8_CHROMIUM=/path/to/chromium node tools/acceptance/v6610-mobile-workspace.mjs
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, statSync } from "node:fs";
import { basename, join, resolve, sep } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = resolve(fileURLToPath(new URL("../../", import.meta.url)));
const vendor = process.env.GIT8_CDN_DIR;
const output = process.env.GIT8_FOCUS_SCREEN_DIR;
const origin = "http://127.0.0.1:8797";
assert.ok(vendor, "Pinned vendor directory is required");
if (output) mkdirSync(output, { recursive: true });
const version = readFileSync(join(root,"index.html"),"utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = readFileSync(join(root,"tools/acceptance/v6280-fixture.js"),"utf8").replace('const version="6.28.0"',`const version="${version}"`);

const browser = await chromium.launch({ executablePath:process.env.GIT8_CHROMIUM,args:["--no-sandbox"] });
try {
  for (const [width,height] of [[320,700],[390,844],[768,1000],[1440,920]]) {
    const phone = width <= 820;
    const context = await browser.newContext({ viewport:{width,height},hasTouch:phone,reducedMotion:"reduce" });
    await context.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.hostname === "unpkg.com") return route.fulfill({ path:join(vendor,basename(url.pathname)) });
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/config.js") return route.fulfill({ contentType:"application/javascript",body:fixture });
      const path = resolve(root,"."+(url.pathname === "/" ? "/index.html" : url.pathname));
      return path.startsWith(root+sep) && url.pathname !== "/sw.js" && statSync(path,{throwIfNoEntry:false})?.isFile()
        ? route.fulfill({ path }) : route.fulfill({ status:404,body:"" });
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror",error=>errors.push(error.message));
    page.setDefaultTimeout(9500);
    await page.goto(origin+"/?show=forma#studio");
    await page.addStyleTag({content:"#qa-controls{display:none}"});
    await page.waitForFunction(() => window.__gmStudio?.baslik === "Forma mağaza");
    const prompt = page.locator("textarea.gta:visible").first();
    const measure = field => field.evaluate(input=>({height:input.offsetHeight,rows:input.rows,wrap:input.wrap,scroll:input.scrollHeight}));
    const widths = () => page.evaluate(()=>document.documentElement.scrollWidth);
    const draft = "İlk satır " + "uzun metin ".repeat(35) + "\nİkinci satır";
    assert.equal((await measure(prompt)).rows,1);
    const initial = await measure(prompt);
    await prompt.fill(draft);
    const full = await measure(prompt);
    assert.equal(await prompt.inputValue(),draft);
    assert.equal(full.height,initial.height);
    assert.equal(full.wrap,"off");
    assert.ok(full.scroll>full.height);
    const row = page.locator(".ws-in .prompt-editor:visible").first();
    const targets = await row.evaluate(el=>[...el.querySelectorAll("textarea,summary,button")].filter(node=>node.getClientRects().length).slice(0,4).map(node=>[node.getBoundingClientRect().top,node.offsetHeight]));
    assert.equal(targets.length,4);
    const aligned = targets.every((box,i)=>i===0||Math.abs(box[0]-targets[0][0])<7);
    if (!aligned && output) await page.screenshot({path:join(output,"row-failure-"+width+".png")});
    assert.ok(aligned,JSON.stringify(await row.evaluate(el=>[getComputedStyle(el).display,getComputedStyle(el).gridTemplateColumns,[...el.children].map(e=>[e.className,getComputedStyle(e).gridColumn,getComputedStyle(e).gridRow,e.getBoundingClientRect().toJSON()])])));
    if (phone) {
      await page.getByText("Çalışma ayarları",{exact:true}).click();
      await page.getByRole("toolbar",{name:/Çalışma ortamı: kaynak/}).waitFor();
      await page.getByText("Çalışma ayarları",{exact:true}).click();
      await page.locator('.studio-phone-mode summary[aria-label^="İstek türü"]').click();
      await page.getByRole("button",{name:"Planla",exact:true}).click();
      assert.equal(await prompt.getAttribute("aria-label"),"Plan isteği");
      await page.locator('.studio-phone-mode summary[aria-label^="İstek türü"]').click();
      await page.getByRole("button",{name:"Geliştir",exact:true}).click();
    }
    assert.equal(await widths(),width);
    if (output) await page.screenshot({path:join(output,"studio-sohbet-"+width+".png")});

    await page.getByRole("button",{name:"Çalışma alanı",exact:true}).click();
    const space = page.locator("#studio-workspace-pane");
    const preview = space.getByRole("tab",{name:"Önizleme",exact:true});
    await preview.click();
    const frameNode = space.locator('iframe[title="Önizleme"]');
    await frameNode.waitFor();
    const iframe = await (await frameNode.elementHandle()).contentFrame();
    await iframe.waitForFunction(()=>document.readyState==="complete");
    const customerName = iframe.getByRole("textbox",{name:"Adın",exact:true});
    await customerName.fill("Gezinme taslağı");
    const fitted = await frameNode.evaluate(frame=>Math.abs(frame.clientWidth-frame.closest(".template-viewport").clientWidth)<=1);
    assert.equal(fitted,true);
    assert.equal(await preview.evaluate(tab=>getComputedStyle(tab,"::after").content),"none");
    const player = space.getByRole("button",{name:"Öğe seç",exact:true});
    await player.click();
    assert.equal(await player.evaluate(button=>getComputedStyle(button).boxShadow),"none");
    await player.click();

    if (phone) {
      const mainTabs = space.getByRole("tablist",{name:"Çalışma görünümleri"}).getByRole("tab");
      assert.deepEqual(await mainTabs.allTextContents(),["Önizleme","Web","Tasarım"]);
      await space.locator('summary[aria-label="Önizleme cihazı"]').click();
      await space.getByRole("button",{name:"Masaüstü",exact:true}).click();
      await iframe.waitForFunction(()=>innerWidth===1280);
      await space.locator('summary[aria-label="Önizleme cihazı"]').click();
      await space.getByRole("button",{name:"Tablet",exact:true}).click();
      await iframe.waitForFunction(()=>innerWidth===768);
      await space.locator('summary[aria-label="Önizleme cihazı"]').click();
      await space.getByRole("button",{name:"Sığdır",exact:true}).click();
      await iframe.waitForFunction(()=>innerWidth<=820);
      await space.locator('summary[aria-label="Diğer çalışma görünümleri"]').click();
      await space.getByRole("button",{name:"Kod",exact:true}).click();
    } else {
      await space.getByRole("tab",{name:"Kod",exact:true}).click();
    }
    await space.locator(".studio-code-view").waitFor();
    await preview.click();
    assert.equal((await (await frameNode.elementHandle()).contentFrame()),iframe);
    assert.equal(await customerName.inputValue(),"Gezinme taslağı");
    assert.equal(await prompt.inputValue(),draft);
    assert.equal(await widths(),width);
    if (output) await page.screenshot({path:join(output,"studio-onizleme-"+width+".png")});

    await space.getByRole("tab",{name:"Tasarımı düzenle",exact:true}).click();
    const design = space.getByRole("toolbar",{name:"Tasarım araçları",exact:true});
    await design.waitFor();
    assert.ok(await design.evaluate(bar=>bar.scrollWidth<=bar.clientWidth+1), "design toolbar fits");
    await space.getByRole("button",{name:"Sohbete dön",exact:true}).click();
    assert.equal(await prompt.inputValue(),draft);
    assert.equal(await widths(),width);

    await page.evaluate(() => dispatchEvent(new Event("gm:cp-open")));
    const assistant = page.getByRole("textbox",{name:"Asistana mesaj"});
    await assistant.waitFor();
    const assistantBefore = await measure(assistant);
    await assistant.fill(draft);
    assert.equal(await assistant.inputValue(),draft);
    assert.equal((await measure(assistant)).height,assistantBefore.height);
    assert.equal(assistantBefore.rows,1);
    assert.equal(await widths(),width);

    await page.locator('summary[aria-label="Sohbet seçenekleri"]').click();
    await page.getByRole("button",{name:"Sohbeti kapat",exact:true}).click();
    await page.goto(origin+"/#ana?qa=1");
    await page.addStyleTag({content:"#qa-controls{display:none}"});
    const home = page.getByRole("textbox",{name:"Yeni proje fikri"});
    await home.waitFor();
    const homeBefore = await measure(home);
    await home.fill(draft);
    assert.equal(await home.inputValue(),draft);
    assert.equal((await measure(home)).height,homeBefore.height);
    assert.equal(homeBefore.rows,1);
    assert.equal(await widths(),width);
    if (phone) {
      const heading = page.getByRole("heading",{name:"Şablonları keşfet",exact:true}).first();
      const homeInk = page.locator(".home-reference-intro h1");
      const color = element => element.evaluate(node => getComputedStyle(node).color);
      assert.equal(await color(heading),await color(homeInk));
    }
    if (output) await page.screenshot({path:join(output,"ana-sayfa-"+width+".png")});

    assert.deepEqual(errors,[]);
    console.log(width + "px: one-line drafts, selection styling, device view, compact navigation, and design toolbar");
    await context.close();
  }
} finally { await browser.close(); }
