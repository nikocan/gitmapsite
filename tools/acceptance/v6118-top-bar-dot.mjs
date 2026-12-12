// v6.118 Üst çubuk ve Dot kararlılığı: iPad genişliğinde düğmeler üst üste binmez, "Dot'u aç" Dot'u açar,
// Tasarım sekmesi tasarım görünümüne geçer ve bir Dot bölümü çökse bile uygulama çalışmaya devam eder (SafeArea).
// Çalıştır: GIT8_CDN_DIR=<react/htm umd> GIT8_CHROMIUM=<chrome> node tools/acceptance/v6118-top-bar-dot.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const origin = "http://127.0.0.1:8798";
const vendor = process.env.GIT8_CDN_DIR;
assert.ok(vendor, "GIT8_CDN_DIR is required");
const shots = path.join(root, "validation/screens/v6118");
fs.mkdirSync(shots, { recursive: true });
const version = fs.readFileSync(path.join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8").replace('const version="6.28.0"', `const version="${version}"`);

async function start(browser, width, { crashSpatial = false } = {}) {
  const touch = width < 1100;
  const context = await browser.newContext({ viewport: { width, height: touch ? 700 : 900 }, hasTouch: touch, reducedMotion: "reduce" });
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "unpkg.com") return route.fulfill({ path: path.join(vendor, path.basename(url.pathname)) });
    if (url.origin !== origin) return route.abort();
    if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: fixture });
    // Çökme yalıtımı: Dot 3B sahnesi oluşturulurken hata fırlatır (v6.117'deki toggleFocus hatasının benzeri).
    if (crashSpatial && url.pathname === "/spectrum/dot-spatial.js") {
      const src = fs.readFileSync(path.join(root, "spectrum/dot-spatial.js"), "utf8").replace("const toggleFocus = useCallback(", "if (!window.__qaNoCrash) throw new Error(\"qa: Dot sahnesi çöktü\");\n      const toggleFocus = useCallback(");
      return route.fulfill({ contentType: "application/javascript", body: src });
    }
    const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
    if (!file.startsWith(root) || url.pathname === "/sw.js" || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ path: file });
  });
  const page = await context.newPage(), errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(8000);
  await page.goto(origin + "/#studio");
  await page.addStyleTag({ content: "#qa-controls{display:none}" });
  await page.locator(".work-bar").waitFor();
  await page.evaluate(() => GM_WORKSPACE_QA.open());
  await page.waitForTimeout(600);
  return { context, page, errors, touch };
}
const press = (loc, touch) => touch ? loc.tap() : loc.click();

const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
try {
  for (const width of [1440, 1194, 1000, 820, 390]) {
    const { context, page, errors, touch } = await start(browser, width);
    // Her görünür üst çubuk düğmesinin ortasında yine kendisi olmalı (üst üste binme yok)
    const overlaps = await page.evaluate(() => {
      const bad = [];
      for (const b of document.querySelectorAll(".work-bar button")) {
        if (!b.offsetParent) continue;
        const r = b.getBoundingClientRect(), tabs = b.closest(".gm-top-tabs");
        if (tabs) { const t = tabs.getBoundingClientRect(); if (r.left < t.left - 1 || r.right > t.right + 1) continue; }
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (!b.contains(hit)) bad.push((b.getAttribute("aria-label") || b.textContent).trim());
      }
      return bad;
    });
    assert.deepEqual(overlaps, [], `${width}px: üst çubukta üst üste binen düğme`);
    if (width >= 1000) {
      const tabs = await page.evaluate(() => { const t = document.querySelector(".gm-top-tabs"); return t.scrollWidth - t.clientWidth; });
      assert.ok(tabs <= 1, `${width}px: beş sekme kaydırmadan sığmalı`);
    }
    await page.screenshot({ path: path.join(shots, `bar-${width}.png`), clip: { x: 0, y: 0, width, height: 60 } });

    if (width > 820) {
      // Tasarım sekmesi tasarım görünümüne geçer, uygulama kilitlenmez, geri dönülebilir
      await press(page.locator(".gm-top-tabs").getByRole("tab", { name: "Tasarım" }), touch);
      await page.locator(".gm-top-tabs").getByRole("tab", { name: "Tasarım", selected: true }).waitFor();
      await press(page.locator(".gm-top-tabs").getByRole("tab", { name: "Çalışma" }), touch);
      await page.locator(".gm-top-tabs").getByRole("tab", { name: "Çalışma", selected: true }).waitFor();
      // "Dot'u aç" Dot'u açar ve açık kalır
      await press(page.getByRole("button", { name: "Dot'u aç" }), touch);
      await page.getByRole("region", { name: "Dot 3B çalışma pencereleri" }).or(page.getByLabel("Dot görünümleri")).first().waitFor();
      await page.waitForTimeout(600);
      assert.ok(await page.getByLabel("Dot görünümleri").count(), `${width}px: Dot açık kalmalı`);
      await page.screenshot({ path: path.join(shots, `dot-${width}.png`) });
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.deepEqual(errors, []);
    await context.close();
    console.log("ok", width);
  }

  // Çökme yalıtımı: Dot sahnesi çökse de uygulama yaşar, hata kartı çıkar, Kapat ile çıkılır
  for (const width of [1000, 1440]) {
    const { context, page, touch } = await start(browser, width, { crashSpatial: true });
    const events = [];
    await page.route("**/api/events", (route) => { events.push(route.request().postDataJSON()); return route.fulfill({ contentType: "application/json", body: "{}" }); });
    await press(page.getByRole("button", { name: "Dot'u aç" }), touch);
    const card = page.getByRole("alert").filter({ hasText: "bir hatayla karşılaştı" });
    await card.waitFor();
    await page.locator(".work-bar").waitFor();
    assert.ok(await page.locator(".gm-top-tabs").isVisible(), "üst çubuk yerinde kalmalı");
    await page.screenshot({ path: path.join(shots, `crash-${width}.png`) });
    await press(card.getByRole("button", { name: "Kapat" }), touch);
    await card.waitFor({ state: "detached" });
    await press(page.locator(".gm-top-tabs").getByRole("tab", { name: "Tasarım" }), touch);
    await page.locator(".gm-top-tabs").getByRole("tab", { name: "Tasarım", selected: true }).waitFor();
    await context.close();
    console.log("ok çökme yalıtımı", width);
  }
} finally { await browser.close(); }
