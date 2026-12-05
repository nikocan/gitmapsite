// GIT8_CDN_DIR=/path/to/pinned-vendor GIT8_CHROMIUM=/path/to/chromium node tools/acceptance/v6420-studio-showcase.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const origin = "http://127.0.0.1:8791";
const vendor = process.env.GIT8_CDN_DIR;
const output = process.env.GIT8_FOCUS_SCREEN_DIR;
if (!vendor) throw new Error("Pinned React, ReactDOM and htm assets are required");
if (output) fs.mkdirSync(output, { recursive: true });

const index = fs.readFileSync(path.join(root, "index.html"), "utf8");
const version = index.match(/const VERSION="([^"]+)"/)[1];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', `const version="${version}"`)
  .replace('"studio:qa-workspace":project', '"studio:qa-workspace":null');

async function assertContrast(locator, surface) {
  await locator.waitFor();
  const ratio = await locator.evaluate((element, selector) => {
    const luminance = color => {
      const values = color.match(/\d+(?:\.\d+)?/g).slice(0, 3).map(Number);
      return values.reduce((total, value, i) => {
        const channel = value / 255;
        const linear = channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
        return total + linear * [0.2126, 0.7152, 0.0722][i];
      }, 0);
    };
    const fg = luminance(getComputedStyle(element).color);
    const bg = luminance(getComputedStyle(element.closest(selector)).backgroundColor);
    return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
  }, surface);
  assert.ok(ratio >= 4.5, `Contrast for ${await locator.textContent()}: ${ratio.toFixed(2)}`);
}

const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
try {
  for (const [device, width, height] of [["desktop", 1440, 1000], ["phone", 390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
    await context.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.hostname === "unpkg.com") return route.fulfill({ path: path.join(vendor, path.basename(url.pathname)) });
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: fixture });
      if (url.pathname.startsWith("/api/")) return route.fulfill({ status: 503, json: { error: "Unexpected network call in local fixture" } });
      const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
      if (!file.startsWith(root) || url.pathname === "/sw.js" || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
        return route.fulfill({ status: 404, body: "" });
      }
      return route.fulfill({ path: file });
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(12000);
    const capture = async suffix => {
      if (!output) return;
      if (suffix.startsWith("studio-")) {
        await page.locator(".main > .view-in").evaluate(element => element.scrollTo(0, 0));
      }
      await page.locator(".starter-showcase img").evaluateAll(images => Promise.all(images.map(img => img.decode())));
      await page.screenshot({ path: path.join(output, `${device}-${suffix}.png`) });
    };
    const theme = appearance => page.evaluate(value => GitmappAppearance.setPreference(value), appearance);
    const assertWidth = async () => {
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      assert.equal(await page.locator(".main > .view-in").evaluate(element => element.scrollWidth - element.clientWidth), 0);
    };

    await page.goto(origin + "/#studio");
    await page.addStyleTag({ content: "#qa-controls{display:none}" });
    await page.getByRole("button", { name: "Çalışma", exact: true }).click();
    const showcase = page.getByRole("region", { name: "Çalışan şablonlar" });
    await showcase.waitFor();
    await theme("light");
    await assertWidth();
    const heading = page.getByRole("heading", { name: "Bugün ne yapıyoruz?" });
    const background = () => page.locator(".main > .view-in").evaluate(el => getComputedStyle(el).backgroundImage);
    assert.match(await background(), /rgb\(186, 201, 255\)/);
    assert.equal(await showcase.getByRole("button", { name: /şablonunu önizle/ }).count(), 3);
    assert.ok(await showcase.locator("img").evaluateAll(async images => {
      await Promise.all(images.map(img => { img.loading = "eager"; return img.decode(); }));
      return images.every(img => img.naturalWidth > 0);
    }));
    await assertContrast(showcase.locator(".showcase-caption small").first(), ".showcase-card");
    await heading.waitFor();
    await capture("studio-light");
    await theme("dark");
    assert.match(await background(), /rgb\(37, 35, 65\)/);
    await capture("studio-dark");
    const topic = showcase.getByRole("combobox", { name: "Örnek konusu" });
    await topic.selectOption({ index: 1 });
    assert.ok(await showcase.locator(".showcase-card").count());
    await topic.selectOption("");
    await theme("system");
    await page.emulateMedia({ colorScheme: "light" });
    await page.waitForFunction(() => document.documentElement.dataset.appearance === "light");
    await page.emulateMedia({ colorScheme: "dark" });
    await page.waitForFunction(() => document.documentElement.dataset.appearance === "dark");
    await theme("light");

    await page.getByRole("button", { name: "Randevu", exact: true }).click();
    const designStrip = page.getByRole("region", { name: "Tasarım önerileri" });
    const automatic = designStrip.getByRole("button", { name: "Otomatik", exact: true });
    assert.equal(await automatic.getAttribute("aria-pressed"), "true");
    await designStrip.locator(".dopt").first().click();
    assert.equal(await automatic.getAttribute("aria-pressed"), "false");
    await automatic.click();
    assert.equal(await automatic.getAttribute("aria-pressed"), "true");
    const prompt = page.getByRole("textbox", { name: "Proje fikri" });
    assert.ok((await prompt.inputValue()).length > 8);
    await prompt.fill("");

    const site = page.locator(".start-type").getByRole("button", { name: "Web sitesi", exact: true });
    await site.click();
    const template = showcase.getByRole("button", { name: /Mihenk Mimarlık.*önizle/ });
    await template.waitFor();
    await capture("studio-site");
    await template.click();
    const dialog = page.getByRole("dialog", { name: "Mihenk Mimarlık · Şablon" });
    await assertContrast(dialog.locator(".product-heading small"), ".product-intro");
    await assertContrast(dialog.getByRole("button", { name: "Bu şablonla başla" }), "button");
    await dialog.getByRole("button", { name: "Koyu", exact: true }).click();
    assert.equal(await page.locator("html").getAttribute("data-appearance"), "light", "Demo theme is independent of Studio");
    await dialog.getByRole("button", { name: "Açık", exact: true }).click();
    await dialog.locator(".cx-template-shot img").evaluate(img => img.decode());
    await capture("template-details");
    await dialog.getByRole("button", { name: "Canlı önizleme" }).click();
    await dialog.locator("iframe[title='Mihenk Mimarlık']").waitFor();
    await dialog.getByRole("button", { name: "Bu şablonla başla" }).click();
    await dialog.waitFor({ state: "hidden" });
    await page.locator(".studio-split").waitFor();
    await assertWidth();

    // A persisted model receipt reproduces the light-on-dark mismatch without calling a provider.
    await page.evaluate(() => {
      const project = GM_WORKSPACE_QA.project;
      const log = project.msgs[1].log;
      log.execution = { actual: { provider: "OpenAI", model: "gpt-6-sol" }, reportedModel: "gpt-6-sol", firstOutputMs: 1390,
        attempts: [{ provider: "OpenAI", model: "gpt-6-sol", status: 200 }], mode: "html" };
      dispatchEvent(new CustomEvent("gm:studio", { detail: project }));
    });
    const receipt = page.getByRole("button", { name: /Model ve kullanım/ });
    const summary = page.locator(".cc-sum").last();
    await summary.click();
    await receipt.click();
    for (const appearance of ["light", "dark"]) {
      await theme(appearance);
      await assertContrast(page.locator(".cc-model-head strong").first(), ".cc-body");
      await assertContrast(page.locator(".cc-metrics dt").first(), ".cc-body");
      await assertContrast(page.locator(".cc-attempts small").first(), ".cc-body");
      await capture("model-" + appearance);
    }

    await page.evaluate(() => localStorage.removeItem("gms_tok"));
    await page.goto(origin + "/?showcase=1#ana?showcase=1");
    await page.addStyleTag({ content: "#qa-controls{display:none}" });
    await theme("light");
    await page.locator(".home-hero .starter-showcase").waitFor();
    await assertWidth();
    await assertContrast(page.locator(".home-hero .hbw"), ".home-box");
    await assertContrast(page.locator(".home-hero .hc").first(), ".hc");
    await capture("home-light");
    await page.getByRole("button", { name: "Tüm şablonlar", exact: true }).click();
    await page.getByRole("searchbox", { name: "Şablon ara" }).fill("Mihenk");
    assert.match(await page.locator(".tp-grid").innerText(), /Mihenk Mimarlık/);
    await assertWidth();
    assert.deepEqual(errors, []);
    console.log(`${device}: light, dark, system, template preview, template import, model contrast and catalog passed`);
    await context.close();
  }
} finally {
  await browser.close();
}
