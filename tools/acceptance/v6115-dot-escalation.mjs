// v6.115 Dot Koruyucu tükenince: sonraki adım kartı (devir / bölme / kontrol), Auto kipte geri sayım, Vazgeç ile durur.
// Çalıştır: GIT8_CDN_DIR=<react/htm umd> GIT8_CHROMIUM=<chrome> node tools/acceptance/v6115-dot-escalation.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const origin = "http://127.0.0.1:8797";
const vendor = process.env.GIT8_CDN_DIR;
assert.ok(vendor, "GIT8_CDN_DIR is required");
const shots = path.join(root, "validation/screens/v6115");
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

    const fire = () => page.evaluate(() => {
      const s = window.__gmStudio; s.retryLast = () => Promise.resolve({ ok: true });
      dispatchEvent(new CustomEvent("gm:studio-run", { detail: { session: s.dotSession, run: { status: "error", task: "Kocari sitesi", code: 502, error: "Model boş yanıt döndü (bitiş: length).", canRetry: true } } }));
    });
    for (let i = 0; i < 4; i++) { await fire(); await page.waitForTimeout(250); }
    const card = page.getByRole("region", { name: "Dot Koruyucu sonraki adım" });
    await card.waitFor();
    const go = card.getByRole("button", { name: /Kontrol et ve düzelt \(\d+\)/ });
    await go.waitFor();
    const first = Number((await go.innerText()).match(/\((\d+)\)/)[1]);
    await page.waitForTimeout(1300);
    const later = Number((await go.innerText()).match(/\((\d+)\)/)[1]);
    assert.ok(later < first, "geri sayım ilerlemeli");
    const box = await card.locator("article").boundingBox();
    assert.ok(box.y + box.height <= 860 && box.x >= 0 && box.x + box.width <= width, "kart ekranda kalmalı");
    await page.screenshot({ path: path.join(shots, `escalation-${width}.png`) });
    await card.getByRole("button", { name: "Vazgeç" }).click();
    await card.waitFor({ state: "detached" });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.deepEqual(errors, []);
    await context.close();
    console.log("ok", width);
  }
} finally { await browser.close(); }
