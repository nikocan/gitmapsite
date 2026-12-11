// v6.114 Dot Koruyucu: Dot paneli kapalıyken Stüdyo hatasını görür, bildirir ve kendisi yeniden dener; insan kararı gereken hatada Dot'u açar.
// Çalıştır: GIT8_CDN_DIR=<react/htm umd> GIT8_CHROMIUM=<chrome> node tools/acceptance/v6114-dot-guardian.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const origin = "http://127.0.0.1:8796";
const vendor = process.env.GIT8_CDN_DIR;
assert.ok(vendor, "GIT8_CDN_DIR is required");
const shots = path.join(root, "validation/screens/v6114");
fs.mkdirSync(shots, { recursive: true });
const version = fs.readFileSync(path.join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8").replace('const version="6.28.0"', `const version="${version}"`);

const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
try {
  for (const width of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 860 }, reducedMotion: "reduce", hasTouch: width < 500 });
    await context.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.hostname === "unpkg.com") return route.fulfill({ path: path.join(vendor, path.basename(url.pathname)) });
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: fixture });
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
    await page.waitForFunction(() => window.GitmappDotGuardian && window.__gmStudio?.dotSession);
    assert.equal(await page.locator(".gm-dot-panel, [aria-label='Dot paneli']").count(), 0, "Dot paneli kapalı başlamalı");

    // Panel kapalıyken boş model yanıtı: Koruyucu bildirir ve 1,5 sn sonra kendisi yeniden dener
    await page.evaluate(() => {
      window.__qaRetries = 0;
      const s = window.__gmStudio; s.retryLast = () => { window.__qaRetries++; return Promise.resolve({ ok: true }); };
      dispatchEvent(new CustomEvent("gm:studio-run", { detail: { session: s.dotSession, run: { status: "error", task: "Kocari sitesi", code: 502, error: "Model (claude-haiku-5-5) boş yanıt döndü (bitiş: length).", canRetry: true } } }));
    });
    const notice = page.getByRole("region", { name: "Dot 3B bildirimi" });
    await notice.getByText("Dot Koruyucu devrede").waitFor();
    await page.waitForFunction(() => window.__qaRetries === 1, null, { timeout: 4000 });
    await page.screenshot({ path: path.join(shots, `guardian-${width}.png`) });

    // Kredi hatası: kendi başına denemez, Dot'u açıp onay ister
    await page.evaluate(() => {
      const s = window.__gmStudio;
      dispatchEvent(new CustomEvent("gm:studio-run", { detail: { session: s.dotSession, run: { status: "error", task: "Kocari sitesi", code: 402, error: "Kredin yetersiz", canRetry: true } } }));
    });
    await page.getByText("Onayın gerekiyor").first().waitFor();
    await page.waitForTimeout(1800);
    assert.equal(await page.evaluate(() => window.__qaRetries), 1, "kredi hatasında yeniden denememeli");
    await page.getByRole("button", { name: /Dot Koruyucu (açık|kapalı)/ }).waitFor();
    await page.screenshot({ path: path.join(shots, `ask-${width}.png`) });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.deepEqual(errors, []);
    await context.close();
    console.log("ok", width);
  }
} finally { await browser.close(); }
