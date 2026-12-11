// v6.114 Sohbet yerleşimi: sabit sağ panel sohbeti örtmez, istem kutusu sohbet sütunuyla aynı hizadadır,
// telefonda yatay taşma yoktur, model adı okunur, kesilen yanıt "Devam et" sunar, panel sekmesi "Adımlar" adını taşır.
// GIT8_CDN_DIR=/path/to/vendor [GIT8_SCREEN_DIR=validation/screens/v6114] node tools/acceptance/v6114-chat-fit.mjs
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
const shots = process.env.GIT8_SCREEN_DIR;
if (shots) fs.mkdirSync(shots, { recursive: true });
const version = fs.readFileSync(path.join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8").replace('const version="6.28.0"', `const version="${version}"`);
const reply = "Bu tasarımı değişiklik isteği olarak yazdım.\n\n1. **Işıklı ızgara zemin:** İmleç gezdikçe çevresinde yumuşak bir ışık hâlesi belirecek.\n2. **Kartlarda ışık:** Kartın yüzeyinde hafif bir parıltı oluşacak.";
const conversation = [{ role: "user", content: "Gemini tarzı arka plan yapalım" },
  { role: "assistant", content: reply, model: "anthropic/claude-opus-5-5", secs: 18, run: Date.now() - 20000, activities: [], cut: true }];
const cases = [["desktop-panel", 2000, 1150, true], ["desktop", 1440, 900, false], ["phone", 390, 844, false], ["small-phone", 320, 740, false]];
const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
try {
  for (const [name, width, height, panel] of cases) {
    const context = await browser.newContext({ viewport: { width, height }, colorScheme: "dark", reducedMotion: "reduce" });
    await context.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.hostname === "unpkg.com") return route.fulfill({ path: path.join(vendor, path.basename(url.pathname)) });
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: fixture });
      if (url.pathname.startsWith("/api/")) return route.fulfill({ status: 503, json: { error: "Unexpected request in local fixture" } });
      const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
      if (!file.startsWith(root) || url.pathname === "/sw.js" || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({ path: file });
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(10000);
    const openChat = async () => { const tab = page.getByRole("button", { name: "Sohbet", exact: true }).first(); if (await tab.count()) await tab.click(); };
    await page.goto(origin + "/");
    await openChat();
    await page.waitForFunction(() => Object.keys(localStorage).some(k => k.startsWith("gms_cp:")));
    await page.evaluate(m => { for (const k of Object.keys(localStorage)) if (k.startsWith("gms_cp:")) localStorage.setItem(k, JSON.stringify(m)); }, conversation);
    await page.reload();
    await openChat();
    await page.locator(".chat-workspace .cp-cut").waitFor();
    if (panel) {
      await page.getByRole("button", { name: /Önizleme/ }).first().click();
      await page.locator(".ag-rp-tabs [role=tab]").first().click();
      await page.getByRole("tab", { name: "Adımlar" }).waitFor();
      await page.waitForTimeout(400);
    }
    const m = await page.evaluate(() => {
      const r = s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.x, w: b.width, r: b.right }; };
      return { sw: document.documentElement.scrollWidth, vw: innerWidth, msgs: r(".chat-workspace .cp-msgs .cp-m .cp-t"), box: r(".chat-workspace .cp-in .cp-box"),
        panel: r(".ag-right-panel.open"), model: document.querySelector(".reply-model")?.textContent, phase: document.querySelector(".reply-phase")?.textContent };
    });
    assert.ok(m.sw <= m.vw, `${name}: yatay taşma ${m.sw} > ${m.vw}`);
    assert.equal(m.model, "Opus 5.5", `${name}: model adı okunur olmalı`);
    assert.match(m.phase, /Yanıt kesildi/, `${name}: kesilen yanıt başlıkta belirtilmeli`);
    assert.ok(Math.abs(m.box.x - m.msgs.x) <= 1 && Math.abs(m.box.w - m.msgs.w) <= 1, `${name}: istem kutusu sohbet sütunuyla hizalı olmalı ${JSON.stringify(m)}`);
    assert.ok(m.box.r <= m.vw, `${name}: istem kutusu ekran dışına taşmamalı`);
    if (width >= 1440) assert.ok(m.msgs.w >= 900, `${name}: sohbet sütunu geniş olmalı (${m.msgs.w})`);
    if (panel) assert.ok(m.msgs.r <= m.panel.x && m.box.r <= m.panel.x, `${name}: sabit panel sohbeti örtmemeli ${JSON.stringify(m)}`);
    await page.getByRole("button", { name: "Devam et" }).waitFor();
    assert.deepEqual(errors, [], `${name}: sayfa hatası`);
    if (shots) await page.screenshot({ path: path.join(shots, name + ".png") });
    console.log("ok", name);
    await context.close();
  }
} finally { await browser.close(); }
