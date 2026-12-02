// Actual application in Chromium with local fixture accounts and no provider calls.
// GIT8_CHROMIUM=/path/to/chromium GIT8_CDN_DIR=/absolute/pinned-vendor node tools/acceptance/v6314-selection.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const origin = "http://127.0.0.1:8794";
const vendor = process.env.GIT8_CDN_DIR;
if (!vendor) throw new Error("Pinned local React 18.3.1, ReactDOM 18.3.1 and htm 3.1.1 assets are required.");
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', 'const version="6.31.4"');
const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
const results = [];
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
    page.setDefaultTimeout(9000);
    await page.goto(origin + "/#guncel");
    await page.getByText(/Çalışma alanında bir metin seçip/).first().waitFor();
    await page.evaluate(() => {
      window.capturedQuestions = [];
      const previous = window.fetch;
      window.fetch = (url, options) => {
        if (String(url).endsWith("/api/ai/copilot")) window.capturedQuestions.push(JSON.parse(options.body));
        return previous(url, options);
      };
    });
    const ask = page.getByRole("button", { name:"Gitmapp’e sor", exact:true });
    const composer = page.getByRole("textbox", { name:"Asistana mesaj" });
    const select = async locator => {
      await locator.scrollIntoViewIfNeeded();
      return locator.evaluate(el => {
        document.activeElement?.blur();
        const range = document.createRange();
        range.selectNodeContents(el);
        const selected = window.getSelection();
        selected.removeAllRanges();
        selected.addRange(range);
        return selected.toString().trim();
      });
    };
    const shortcuts = page.getByRole("group", { name:"Alıntı için kısayol" });
    assert.equal(await shortcuts.count(),0);
    assert.equal(await ask.count(),0);
    const original = await select(page.getByText(/Çalışma alanında bir metin seçip/).first());
    await ask.waitFor();
    const bounds = await ask.boundingBox();
    assert.ok(bounds.x >= 0 && bounds.x+bounds.width <= width && bounds.y >= 0 && bounds.y+bounds.height <= height);
    if (device === "desktop") await page.keyboard.press("Alt+Enter");
    else await ask.tap();
    const quote = page.locator(".selection-quote blockquote");
    await quote.waitFor();
    assert.equal(await quote.innerText(), original);
    assert.equal(await page.evaluate(() => capturedQuestions.length), 0);
    if (device === "phone") {
      await page.emulateMedia({ reducedMotion: "reduce" });
      assert.equal(await quote.evaluate(el => getComputedStyle(el.parentElement).animationName),"none");
    }
    const action = {desktop:"Açıkla", ipad:"Özetle", "narrow-tablet":"Sadeleştir", phone:"Kodu incele"}[device];
    const prompt = {desktop:"Bu metni açıkla.", ipad:"Bu metnin ana fikrini iki cümlede özetle.", "narrow-tablet":"Bu metni anlamını koruyarak daha sade bir dille yeniden yaz.", phone:"Seçili kodun ne yaptığını açıkla ve varsa düzeltilmesi gereken noktaları belirt."}[device];
    await shortcuts.getByRole("button",{name:action,exact:true}).click();
    assert.equal(await composer.inputValue(),prompt);
    assert.equal(await shortcuts.count(),0);
    assert.equal(await page.evaluate(() => capturedQuestions.length),0);
    await composer.fill(prompt + " Türkçe yanıtla.");
    await page.getByRole("button",{name:"Gönder",exact:true}).click();
    await page.locator(".cp-u blockquote").waitFor();
    await page.getByRole("button",{name:"Yanıtı durdur"}).waitFor();
    const answer = page.locator(".cp-m .cp-t").last();
    await page.waitForFunction(() => !document.querySelector('.cp-send[aria-label="Yanıtı durdur"]'));
    assert.match(await answer.innerText(),/Mesajın konuşmaya eklendi/);
    const request = await page.evaluate(() => capturedQuestions[0]);
    assert.ok(request.messages.at(-1).content.includes(prompt + " Türkçe yanıtla."));
    assert.equal(request.mode,"sohbet");assert.equal(request.caps,false);
    assert.ok(request.messages.at(-1).content.includes(original));
    assert.equal(await quote.count(),0);
    await composer.fill("Bu bölümde ilk adım hangisi?");
    const excerpt = await select(answer.locator("p").first());
    await ask.click();
    assert.equal(await quote.innerText(),excerpt);
    assert.equal(await composer.inputValue(),"Bu bölümde ilk adım hangisi?");
    await page.getByRole("button",{name:"Alıntıyı kaldır"}).click();
    assert.equal(await quote.count(),0);
    await select(answer.locator("p").first());
    await ask.click();
    await composer.press("Enter");
    await page.waitForFunction(() => capturedQuestions.length === 2);
    const follow = await page.evaluate(() => capturedQuestions[1].messages);
    assert.ok(follow.at(-1).content.includes("Bu bölümde ilk adım hangisi?"));
    assert.ok(follow.at(-1).content.includes(excerpt));
    assert.ok(follow[0].content.includes(original));
    assert.deepEqual(errors,[]);
    results.push({device,passed:true});
    await context.close();
  }
  console.log(JSON.stringify(results));
} finally { await browser.close(); }
