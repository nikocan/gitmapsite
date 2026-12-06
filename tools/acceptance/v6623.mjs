import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const origin = "http://127.0.0.1:8791";
const vendor = process.env.GIT8_CDN_DIR;
const output = process.env.GIT8_SCREEN_DIR;
assert.ok(vendor, "Pinned React, ReactDOM and htm assets are required");
if (output) fs.mkdirSync(output, { recursive: true });
const version = fs.readFileSync(path.join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', `const version="${version}"`)
  .replace('"studio:qa-workspace":project', '"studio:qa-workspace":null');
const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
const appearances = [["light", "rgb(251, 252, 253)"], ["dark", "rgb(27, 32, 44)"]];
const prompt = "Pilates stüdyom için üyelik ve randevu uygulaması tasarla";

try {
  for (const [device, width, height, touch] of [["phone", 390, 844, true], ["portrait", 768, 1024, true], ["tablet", 1280, 894, true], ["desktop", 1440, 1000, false]]) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, reducedMotion: "reduce" });
    await context.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.hostname === "unpkg.com") return route.fulfill({ path: path.join(vendor, path.basename(url.pathname)) });
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: fixture });
      const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
      return file.startsWith(root) && url.pathname !== "/sw.js" && fs.statSync(file, { throwIfNoEntry: false })?.isFile()
        ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: "" });
    });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(origin + "/#ana");
    await page.addStyleTag({ content: "#qa-controls{display:none}" });
    await page.getByRole("heading", { name: "Hayalindeki ürünü oluştur." }).waitFor();
    const color = locator => locator.evaluate(element => getComputedStyle(element).backgroundColor);
    const setTheme = theme => page.evaluate(value => GitmappAppearance.setPreference(value), theme);
    const sidebar = page.locator("#workspace-navigation");
    const rail = page.locator(".desktop-nav-rail");
    const drawer = page.locator("#mobile-navigation");
    const openDrawer = () => page.locator('[aria-controls="mobile-navigation"]:visible').first().click();
    if (!touch) {
      assert.equal(await color(sidebar), appearances[0][1]);
    }
    for (const [theme, expected] of appearances) {
      await setTheme(theme);
      if (touch) {
        await openDrawer();
        assert.equal(await color(drawer), expected);
        await drawer.getByRole("button", { name: "Menüyü kapat" }).click();
      } else {
        assert.equal(await color(sidebar), expected);
      }
    }
    const activeHome = sidebar.getByRole("button", { name: "Ana sayfa", exact: true });
    if (!touch && await activeHome.count()) {
      assert.equal(await activeHome.getAttribute("aria-current"), "page");
    }
    await page.evaluate(() => { location.hash = "studio"; });
    const composer = page.getByRole("textbox", { name: "Proje fikri" });
    await composer.fill(prompt);
    if (width > 820) {
      const requestInfo = page.getByRole("button", { name: "İstek bilgisi", exact: true });
      await requestInfo.click();
      await page.locator("#composer-request-info").waitFor();
      assert.equal(await requestInfo.getAttribute("aria-expanded"), "true");
      await requestInfo.click();
    } else {
      const settings = page.locator(".studio-phone-settings");
      await settings.locator("summary").click();
      assert.ok(await settings.evaluate(element => element.open));
      await settings.locator("summary").click();
    }
    if (touch && width > 820) {
      await rail.waitFor();
      assert.equal(await color(rail), appearances[1][1]);
    } else if (!touch) {
      assert.equal(await color(sidebar), appearances[1][1]);
      await page.getByRole("button", { name: "Sol menüyü kapat", exact: true }).click();
      await rail.waitFor();
      assert.equal(await color(rail), appearances[1][1]);
      await page.getByRole("button", { name: "Sol menüyü aç", exact: true }).click();
      assert.equal(await color(sidebar), appearances[1][1]);
    }
    const designs = page.locator(".studio-draft-designs");
    const suggestions = page.getByRole("region", { name: "Tasarım önerileri", exact: true });
    await designs.locator("summary").press("Enter");
    await suggestions.waitFor();
    const first = suggestions.locator(".dopt").first();
    assert.ok(await first.locator(".wt-strip-preview").evaluate(element => getComputedStyle(element).backgroundImage.includes("gradient")));
    assert.ok(await suggestions.locator(".wt-strip-preview").evaluateAll(previews =>
      previews.every(preview => preview.textContent.includes("Spor & Fitness"))));
    if (width > 820) {
      const span = await designs.evaluate(element => element.clientWidth / element.parentElement.clientWidth);
      assert.ok(span > 0.9, "Design suggestions should use the prompt width on a wide screen");
    }
    await first.click();
    assert.equal(await first.getAttribute("aria-pressed"), "true");
    assert.equal(await composer.inputValue(), prompt);
    const selectedName = await first.locator(".dopt-t > b").innerText();
    assert.equal(await designs.locator("summary small").innerText(), selectedName);
    await suggestions.getByRole("button", { name: "Otomatik", exact: true }).click();
    assert.equal(await designs.locator("summary small").innerText(), "Otomatik");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.ok(await suggestions.locator(".dstrip-row").evaluate(element => element.scrollWidth <= element.clientWidth + 1));
    if (output) {
      await page.locator(".main>.view-in").evaluate(element => element.scrollTo(0, 0));
      if (width <= 820) await designs.evaluate(element => element.scrollIntoView({ block: "center" }));
      await page.screenshot({ path: path.join(output, device + "-studio.jpg"), type: "jpeg", quality: 87 });
      if (!touch) {
        await setTheme("light");
        await page.screenshot({ path: path.join(output, "desktop-light.jpg"), type: "jpeg", quality: 87 });
        await setTheme("dark");
      }
    }
    await suggestions.getByRole("button", { name: "Tüm tasarımlar" }).click();
    const gallery = page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: /Tasarım/ }) });
    await gallery.waitFor();
    await page.keyboard.press("Escape");
    await gallery.waitFor({ state: "hidden" });
    assert.equal(await composer.inputValue(), prompt);
    await composer.fill("");
    const ideas = page.locator(".start-examples");
    await ideas.locator("summary").click();
    await ideas.getByRole("heading", { name: "Bir fikirle başla" }).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    await ideas.locator(".sx-idea").first().click();
    assert.ok((await composer.inputValue()).length > 8);
    await setTheme("light");
    assert.equal(await designs.locator("summary").evaluate(element => getComputedStyle(element).color), "rgb(37, 33, 54)");

    await page.locator(".work-bar").getByRole("button", { name: "Sohbet", exact: true }).click();
    const discovery = page.locator(".chat-discovery");
    await discovery.waitFor();
    assert.equal(await discovery.locator(".chat-discovery-grid button").count(), 3);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.equal(await page.evaluate(() => GM_WORKSPACE_QA.requests.filter(request =>
      request.method === "POST" && request.path.startsWith("/api/ai/")).length), 0);
    assert.deepEqual(errors, []);
    console.log(device + ": navigation colors, draft, design choice, ideas, chat shortcuts and overflow passed");
    await context.close();
  }
} finally {
  await browser.close();
}
