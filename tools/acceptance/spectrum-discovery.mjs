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
    const errors = []; page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(12000);
    await page.goto("http://127.0.0.1:8791/");
    await page.addStyleTag({ content: "#qa-controls{display:none}" });
    try { await page.locator(".spectrum-home").waitFor(); } catch(e) { console.log(await page.evaluate(()=>({hash:location.hash,text:document.body.innerText.slice(-4000)})), errors); await page.screenshot({path:"/tmp/spectrum-home-failure.png"}); throw e; }
    const fit = async () => {
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, `${device}: document overflow`);
      const dimensions = await page.locator(".main>.view-in").evaluate(el => [el.scrollWidth, el.clientWidth]);
      assert.ok(dimensions[0] <= dimensions[1] + 1, `${device}: content overflow on ${new URL(page.url()).hash} [${dimensions}]`);
    };
    await page.getByRole("heading", { name: "Hayalindeki ürünü oluştur." }).waitFor();
    assert.equal(await page.locator("html").getAttribute("data-appearance-explicit"), "false");
    assert.equal(await page.getByRole("textbox", { name: "Yeni proje fikri" }).evaluate(el => getComputedStyle(el).backgroundColor), "rgba(0, 0, 0, 0)");
    assert.equal(await page.getByRole("button", { name: "Başlat", exact: true }).evaluate(el => getComputedStyle(el).backgroundColor), "rgb(206, 252, 40)");
    if (device === "desktop") {
      const navigation = page.locator("#workspace-navigation");
      assert.equal(await navigation.getByRole("button", { name: "Yeni çalışma", exact: true }).count(), 0);
      await navigation.getByRole("button", { name: "Tüm menüyü göster" }).click();
      await navigation.getByRole("searchbox", { name: "Yan menüde ara" }).waitFor();
      await navigation.getByRole("button", { name: "Ana kısayolları göster" }).click();
    }
    const cards = page.getByRole("group", { name: "Yeni başlangıçlar" });
    assert.equal(await cards.getByRole("button").count(), 6);
    await page.waitForFunction(() => [...document.querySelectorAll(".home-reference-cards img")].every(img => img.complete && img.naturalWidth > 0));
    const background = () => page.locator(".home-reference-shell").evaluate(app => getComputedStyle(app).backgroundColor);
    const lightBackground = await background();
    for (const appearance of ["light", "dark"]) {
      await page.evaluate(value => GitmappSpectrum.setTheme(value), appearance);
      await fit();
      if (appearance === "light") assert.equal(await background(), lightBackground);
      else assert.notEqual(await background(), lightBackground);
      if (output) await page.screenshot({ path: path.join(output, `${device}-home-${appearance}.png`) });
    }
    await page.getByRole("textbox", { name: "Yeni proje fikri" }).fill("Bir kitap okuma uygulaması");
    await page.getByRole("button", { name: "Web sitesi", exact: true }).click();
    assert.equal(await page.getByRole("textbox", { name: "Yeni proje fikri" }).inputValue(), "Bir kitap okuma uygulaması");
    await cards.getByRole("button", { name: "Oyun", exact: true }).click();
    assert.equal(await page.getByRole("textbox", { name: "Yeni proje fikri" }).inputValue(), "Bir kitap okuma uygulaması");
    if (width <= 820) {
      await page.locator('summary[aria-label="Proje araçları"]').click();
      await page.getByRole("button", { name: "Dil modeli seç", exact: true }).click();
    } else {
      await page.getByRole("button", { name: /^Dil modeli seç/ }).click();
    }
    await page.getByRole("dialog", { name: "Dil modeli seç" }).waitFor();
    await page.keyboard.press("Escape");
    const chooseEnvironment = async name => {
      const environment = width <= 820
        ? page.locator('details.composer-more').filter({ has: page.locator('summary[aria-label="Proje araçları"]') })
        : page.getByRole("group", { name: "Çalışma ortamı" });
      if (width <= 820) await environment.locator("summary").click();
      await environment.getByRole("button", { name, exact: true }).click();
    };
    for (const [action, tab] of [["GitHub", "GitHub"], ["Çalışma dalı", "Gitmapp"]]) {
      await chooseEnvironment(action);
      const session = page.getByRole("dialog", { name: "Yeni çalışma" });
      assert.equal(await session.getByRole("tab", { name: tab, exact: true }).getAttribute("aria-selected"), "true");
      const firstMessage = session.getByRole("textbox", { name: "İlk mesaj" });
      assert.equal(await firstMessage.inputValue(), "Bir kitap okuma uygulaması");
      assert.deepEqual(await firstMessage.evaluate(input => [input.rows, input.wrap, input.offsetHeight]), [1, "off", 44]);
      await session.getByRole("button", { name: "Vazgeç", exact: true }).click();
    }
    await chooseEnvironment("Bağlantılar");
    await page.waitForURL(/#baglantilar$/);
    await page.evaluate(() => {location.hash="ana"});
    await page.getByRole("heading", { name: "Hayalindeki ürünü oluştur." }).waitFor();
    assert.equal(await page.getByRole("textbox", { name: "Yeni proje fikri" }).inputValue(), "Bir kitap okuma uygulaması");
    for (const route of ["magaza", "sablonlar", "temalar", "beceriler", "efektler"]) {
      await page.evaluate(hash => { location.hash = hash; }, route);
      await page.getByRole("heading", { name: ({ magaza: "Keşfet", sablonlar: "Şablonlar", temalar: "Temalar", beceriler: "Beceriler", efektler: "Efektler" })[route], exact: true }).first().waitFor();
      await fit();
      if(route==="sablonlar") {
        const search=page.getByRole("searchbox",{name:"Şablon ara"});
        await search.fill("Mihenk");
        assert.equal(await page.locator(".spectrum-gallery-tile").count(),1);
        await page.locator(".spectrum-gallery-tile").click();
        const dialog=page.getByRole("dialog",{name:"Mihenk Mimarlık · Şablon"});
        await dialog.waitFor();
        await dialog.getByRole("button",{name:"Koyu",exact:true}).click();
        assert.equal(await page.locator("html").getAttribute("data-appearance"),"dark");
        await dialog.getByRole("button",{name:"Önizlemeyi kapat",exact:true}).click();
        await search.fill("");
      }
      if (output) await page.screenshot({ path: path.join(output, `${device}-${route}.png`) });
    }
    const search = page.getByRole("searchbox", { name: "Efekt ara" });
    await search.fill("Odak"); assert.equal(await page.locator(".spectrum-effect").count(), 1);
    await search.fill("eşleşme-yok"); await page.getByRole("status").filter({ hasText: "eşleşen efekt yok" }).waitFor();
    await search.fill("");
    await page.getByRole("button", { name: "Hareketi dene", exact: true }).click();
    assert.equal(await page.locator(".spectrum-effect-demo").evaluateAll(els => els.every(el => getComputedStyle(el).animationName === "none")), true);
    await page.getByRole("button", { name: "Odak ışığı için Stüdyo’da istek hazırla" }).click();
    await page.getByRole("textbox", { name: "Proje fikri" }).waitFor();
    await page.waitForFunction(() => document.querySelector("textarea.gta")?.value.includes("requestAnimationFrame"));
    assert.equal(await page.evaluate(()=>GM_WORKSPACE_QA.requests.filter(r=>r.method==="POST"&&r.path.startsWith("/api/ai/")).length),0);
    assert.deepEqual(errors, []);
    console.log(`${device}: home, catalog routes, theme, draft, effects, reduced motion and overflow passed`);
    await context.close();
  }
} finally { await browser.close(); }
