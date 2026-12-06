// GIT8_CDN_DIR=/path/to/pinned-vendor GIT8_CHROMIUM=/path/to/chromium node tools/acceptance/v6600-web-reference.mjs
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { readReference } from "../../server/web-reference.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = resolve(fileURLToPath(new URL("../../",import.meta.url)));
const vendor = process.env.GIT8_CDN_DIR;
const origin = "http://127.0.0.1:8796";
assert.ok(vendor,"Pinned vendor directory is required");
const output = process.env.GIT8_FOCUS_SCREEN_DIR;
if (output) mkdirSync(output,{recursive:true});
const version = readFileSync(join(root,"index.html"),"utf8").match(/const VERSION="([^"]+)"/)[1];
const home = readReference('<title>Örnek katalog</title><body><nav><a href="/destek">Destek</a></nav><h1>Ürünler</h1><p>Üç ürünü tek ekranda karşılaştır.</p><button>Karşılaştır</button><h2>Fiyatlar</h2><p>Yıllık ve aylık paketler.</p></body>',"https://example.org/katalog?private_key=test");
const help = readReference('<title>Destek merkezi</title><body><h1>Destek merkezi</h1><p>Sipariş durumunu kontrol et.</p></body>',"https://example.org/destek");
const fixture = readFileSync(join(root,"tools/acceptance/v6280-fixture.js"),"utf8")
  .replace('const version="6.28.0"',`const version="${version}"`)
  .replace('   if(request.pathname==="/api/design-skills")', `   if(request.pathname==="/api/studio/web-reference"){
    const url=String(body.url);
    if(url.includes("missing"))return json({error:"Sayfa yüklenemedi."},422);
    return json({page:url.endsWith("/destek")?${JSON.stringify(help)}:${JSON.stringify(home)}});
   }
   if(request.pathname==="/api/design-skills")`);

const browser = await chromium.launch({executablePath:process.env.GIT8_CHROMIUM,args:["--no-sandbox"]});
try {
  for (const [width,height] of [[1440,950],[768,1000],[390,844]]) {
    const context = await browser.newContext({viewport:{width,height},reducedMotion:"reduce",hasTouch:width<821});
    const external = [];
    await context.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.hostname === "unpkg.com") return route.fulfill({path:join(vendor,basename(url.pathname))});
      if (url.origin !== origin) {
        if (url.hostname === "example.org") external.push(url.href);
        return route.abort();
      }
      if (url.pathname === "/config.js") return route.fulfill({contentType:"application/javascript",body:fixture});
      const file = resolve(root,"."+(url.pathname === "/" ? "/index.html" : url.pathname));
      return file.startsWith(root+sep) && url.pathname !== "/sw.js" && statSync(file,{throwIfNoEntry:false})?.isFile()
        ? route.fulfill({path:file}) : route.fulfill({status:404,body:""});
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(10000);
    await page.goto(origin+"/?show=forma#studio");
    await page.addStyleTag({content:"#qa-controls{display:none}"});
    await page.waitForFunction(() => window.__gmStudio?.baslik === "Forma mağaza");
    const workspace = page.locator("#studio-workspace-pane");
    await page.getByRole("button",{name:"Çalışma alanı",exact:true}).click();
    const web = workspace.getByRole("tab",{name:"Web referansı",exact:true});
    await web.click();
    const panel = page.getByRole("region",{name:"Web referansı",exact:true});
    const url = panel.getByRole("textbox",{name:"Web adresi"});
    await url.fill("example.org/katalog");
    await panel.getByRole("button",{name:"Aç",exact:true}).click();
    await panel.getByRole("heading",{name:"Örnek katalog"}).waitFor();
    assert.equal(await panel.getByRole("link",{name:"Özgün sayfayı yeni sekmede aç"}).getAttribute("rel"),"noopener noreferrer");

    await panel.getByRole("button",{name:"Ürünler bölümünü seç"}).click();
    assert.equal(await panel.getByRole("button",{name:"Ürünler bölümünü seç"}).getAttribute("aria-pressed"),"true");
    const text = panel.getByText("Yıllık ve aylık paketler.",{exact:true});
    await text.evaluate(node => {
      const range = document.createRange();
      range.selectNodeContents(node);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    });
    await panel.getByRole("button",{name:"Seçili metni ekle"}).click();
    await panel.getByText("2 referans seçili").waitFor();
    if (output) await page.screenshot({path:join(output,"web-referansi-"+width+".png")});

    await panel.getByText("Sayfadaki bağlantılar",{exact:false}).click();
    await panel.getByRole("button",{name:"Destek",exact:true}).click();
    await panel.getByRole("heading",{name:"Destek merkezi",level:2}).waitFor();
    await panel.getByRole("button",{name:"Önceki web sayfası"}).click();
    await panel.getByRole("heading",{name:"Örnek katalog"}).waitFor();
    await panel.getByRole("button",{name:"Sonraki web sayfası"}).click();
    await panel.getByRole("heading",{name:"Destek merkezi",level:2}).waitFor();
    await panel.getByRole("button",{name:"Destek merkezi bölümünü seç"}).click();

    await url.fill("example.org/missing");
    await panel.getByRole("button",{name:"Aç",exact:true}).click();
    await panel.getByRole("alert").getByText("Sayfa yüklenemedi.").waitFor();
    await panel.getByText("3 referans seçili").waitFor();
    if (width <= 820) {
      await workspace.locator('summary[aria-label="Diğer çalışma görünümleri"]').click();
      await workspace.getByRole("button",{name:"Formlar",exact:true}).click();
    } else {
      await workspace.getByRole("tab",{name:"Formlar",exact:true}).click();
    }
    await web.click();
    assert.equal(await panel.getByText("3 referans seçili").count(),1);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),width);

    await panel.getByRole("button",{name:"İşlem seç",exact:true}).click();
    await panel.getByRole("combobox",{name:"Referans işlemi"}).selectOption("adapt");
    await panel.getByRole("textbox",{name:"Referans için özel istek"}).fill("Bu akışı kendi form projem için planla.");
    await panel.getByRole("button",{name:"İsteği hazırla"}).click();
    const composer = page.locator("textarea.gta:visible").first();
    const draft = await composer.inputValue();
    assert.match(draft,/Bu akışı kendi form projem için planla/);
    assert.match(draft,/Üç ürünü tek ekranda karşılaştır/);
    assert.match(draft,/Yıllık ve aylık paketler/);
    assert.match(draft,/Sipariş durumunu kontrol et/);
    assert.doesNotMatch(draft,/private_key/);
    assert.ok(draft.length<4000);
    if (width <= 820) await page.locator('.studio-phone-mode summary[aria-label="İstek türü · Planla"]').waitFor();
    else {
      const modeSelect = page.getByRole("combobox",{name:"İstek türü",exact:true});
      if (await modeSelect.isVisible()) assert.equal(await modeSelect.inputValue(),"plan");
      else assert.equal(await page.getByRole("button",{name:"Planla",exact:true}).getAttribute("aria-pressed"),"true");
    }
    assert.deepEqual(await page.evaluate(() => GM_WORKSPACE_QA.requests.filter(item => item.path.startsWith("/api/ai/")&&item.method==="POST")),[]);
    assert.deepEqual(external,[]);
    assert.deepEqual(errors,[]);
    console.log(width+"px: link history, section and text selection, project draft, and no automatic model request");
    await context.close();
  }
} finally { await browser.close(); }
