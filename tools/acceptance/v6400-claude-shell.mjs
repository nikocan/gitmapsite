// v6.40.0 — Claude Code tarzı kabuk: sıcak palet, istem altı çubuk (Ortam · Proje · Dal · Model/Efor · Mod)
// ve adlarıyla görünen çalışma/tasarım ikonları. Yerel fikstür, sağlayıcı çağrısı yok.
// GIT8_CDN_DIR=/mutlak/sabit-vendor [GIT8_FOCUS_SCREEN_DIR=çıktı] node tools/acceptance/v6400-claude-shell.mjs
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
const version = fs.readFileSync(path.join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8").replace('const version="6.28.0"', `const version="${version}"`);
const output = process.env.GIT8_FOCUS_SCREEN_DIR;
if (output) fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
const TABS = ["Önizleme", "Tasarım", "Etkinlik", "Araçlar", "Görsel", "Kod", "Değişiklikler"];

try {
  for (const [device, width, height] of [["desktop", 1440, 900], ["ipad", 1194, 702], ["phone", 390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height } });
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
    page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(12000);
    await page.goto(origin + "/#studio");
    await page.addStyleTag({ content: "#qa-controls{display:none}" });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.locator(".work-bar").waitFor();

    // 1. Sıcak koyu palet: tuval ve istem kutusu Claude Code tonlarında, metin okunur.
    const palette = await page.evaluate(() => {
      const app = getComputedStyle(document.querySelector(".app.work-shell"));
      return { bg: app.backgroundColor, text: app.getPropertyValue("--txt").trim(), acc: app.getPropertyValue("--acc").trim() };
    });
    assert.equal(palette.bg, "rgb(38, 38, 36)", device + " tuval");
    assert.equal(palette.text, "#faf9f5");
    assert.equal(palette.acc, "#d97757");

    await page.evaluate(() => dispatchEvent(new CustomEvent("gm:studio", { detail: { ...GM_WORKSPACE_QA.project, openWorkspace: true } })));
    const foot = page.getByRole("toolbar", { name: /^Çalışma ortamı/ });
    await foot.waitFor();

    // 2. İstem altı çubuk: kaynak, proje, dal, model ve mod; model/mod kutunun içinde tekrar etmez.
    for (const k of ["k-env", "k-proj", "k-br", "k-model", "k-mode"]) assert.ok(await foot.locator(`.${k} .ccf-b`).isVisible(), device + " " + k);
    assert.equal(await page.locator("form.prompt-shell .compact-model-choice").count(), 0);
    const bar = await foot.boundingBox();
    assert.ok(bar.x >= 0 && bar.x + bar.width <= width + 1, device + " çubuk taşmamalı");
    const mode = foot.locator(".k-mode .ccf-b");
    await mode.click();
    const menu = page.getByRole("menu");
    for (const name of ["Otomatik", "Hızlı", "Planlama", "Ajan"]) await menu.getByRole("menuitemradio", { name: new RegExp("^" + name) }).waitFor();
    if (output) await page.screenshot({ path: path.join(output, device + "-mode.png") });
    await page.keyboard.press("3");
    assert.equal(await mode.getAttribute("title"), "Çalışma modu · Planlama");
    await mode.click();
    await page.keyboard.press("1");
    assert.equal(await mode.getAttribute("title"), "Çalışma modu · Otomatik");
    const model = foot.locator(".k-model .ccf-b");
    await model.click();
    const picker = page.getByRole("dialog", { name: "Dil modeli seç" });
    await picker.getByLabel("Yanıt uzunluğu").selectOption("kisa");
    assert.equal(await picker.getByLabel("Yanıt uzunluğu").inputValue(), "kisa");
    await page.keyboard.press("Escape");
    await foot.locator(".k-proj .ccf-b").click();
    await page.getByRole("searchbox", { name: "Projelerde ara" }).waitFor();
    await page.keyboard.press("Escape");

    // 3. Çalışma görünümü sekmeleri adlarıyla görünür ve dokunma hedefi yeterli.
    const tabs = page.getByRole("tablist", { name: "Çalışma görünümleri" });
    for (const name of TABS) {
      const tab = tabs.getByRole("tab", { name: name === "Tasarım" ? "Tasarımı düzenle" : name === "Görsel" ? "Görsel Atölyesi" : name, exact: true });
      assert.equal((await tab.innerText()).trim(), name, device + " sekme adı");
      const box = await tab.boundingBox();
      assert.ok(box.width >= 36 && box.height >= 36, device + " " + name + " " + JSON.stringify(box));
    }
    const context_ = page.getByRole("toolbar", { name: "Önizleme araçları" });
    for (const name of ["Öğe seç", "Metni düzenle"]) assert.match(await context_.getByRole("button", { name, exact: true }).innerText(), new RegExp(name));

    // 4. Tasarım araç çubuğu: Seç, Gezin, Tüm sayfa, Kaydet okunur; düğmeler üst üste binmez.
    await tabs.getByRole("tab", { name: "Tasarımı düzenle", exact: true }).click();
    const tools = page.getByRole("toolbar", { name: "Tasarım araçları", exact: true });
    await tools.waitFor();
    for (const name of ["Öğe seç", "Gezin", "Tüm sayfa"]) {
      const button = tools.getByRole("button", { name, exact: true });
      assert.ok((await button.innerText()).trim().length > 0, device + " " + name + " adı görünür");
    }
    assert.equal((await tools.getByRole("button", { name: "Taslağa kaydet" }).innerText()).trim(), "Kaydet");
    const boxes = await tools.locator(":is(.ds-tool-group,.ds-tool-actions)>:is(button,details)").evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect()).filter(b => b.width).map(b => [b.left, b.right]));
    boxes.sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < boxes.length; i++) assert.ok(boxes[i][0] >= boxes[i - 1][1] - 1, device + " tasarım araçları üst üste: " + JSON.stringify(boxes));
    if (output) await page.screenshot({ path: path.join(output, device + "-design.png") });

    // 5. Katalog: Özelleştir · Tasarım · Kaynaklar grupları; geniş ekranda solda dikey menü.
    await page.goto(origin + "/#baglantilar");
    const nav = page.getByRole("navigation", { name: "Katalog bölümü" });
    await nav.waitFor();
    for (const group of ["Özelleştir", "Tasarım", "Kaynaklar"]) await nav.getByRole("group", { name: group }).waitFor({ state: "attached" });
    assert.equal(await nav.getByRole("button", { name: "Bağlantılar", exact: true }).getAttribute("aria-current"), "page");
    const navBox = await nav.boundingBox(), content = await page.locator(".connector-workspace").boundingBox();
    if (width >= 1000) assert.ok(navBox.x + navBox.width <= content.x && navBox.height > navBox.width, device + " sol menü");
    else assert.ok(navBox.y + navBox.height <= content.y + 1 && navBox.x + navBox.width <= width + 1, device + " üst sekmeler");
    if (output) await page.screenshot({ path: path.join(output, device + "-catalog.png") });

    assert.deepEqual(errors, []);
    console.log(device + " passed");
    await context.close();
  }
} finally {
  await browser.close();
}
