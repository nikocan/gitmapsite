// GIT8_CDN_DIR=/path/to/pinned-vendor GIT8_CHROMIUM=/path/to/chrome node tools/acceptance/v9340-oti-flow.mjs
// v9.34.0: sağ panel mobil düzeni, sohbette görsel çıktıda otomatik panel, prompt altında Sıradaki işler, başarı kutlaması.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { access, mkdir } from "node:fs/promises";
import { basename, resolve, sep } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = process.cwd(), origin = "http://127.0.0.1:8793";
const vendor = process.env.GIT8_CDN_DIR, shots = process.env.GIT8_SCREEN_DIR || "validation/screens/v9340";
if (!vendor) throw new Error("Pinned React, ReactDOM and htm assets are required (GIT8_CDN_DIR)");
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM || undefined, args: ["--disable-gpu"] });
const errors = [];
try {
  for (const [name, width, height] of [["phone", 390, 844], ["small", 360, 740], ["desktop", 1440, 900]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 1024, serviceWorkers: "block", reducedMotion: "no-preference" });
    page.on("pageerror", e => { if (!/sandboxed/.test(e.message)) errors.push(name + ": " + e.message); });
    page.setDefaultTimeout(8000);
    await page.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.hostname === "unpkg.com") return route.fulfill({ path: resolve(vendor, basename(url.pathname)) });
      if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
      if (url.origin !== origin) return route.abort();
      const file = resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
      if (!file.startsWith(root + sep)) return route.abort();
      try { await access(file); await route.fulfill({ path: file }); } catch { await route.fulfill({ status: 404, body: "" }); }
    });
    await page.addInitScript(() => localStorage.setItem("gms_sidebarClosed", "true"));
    await page.goto(origin + "/#chat");
    await page.waitForFunction(() => window.GitmappOtiFlow && document.querySelector(".app"));
    await page.evaluate(() => dispatchEvent(new CustomEvent("gm:show-page", { detail: { view: "chat" } })));

    // Sıradaki işler prompt altında; dokununca prompt alanına yazılır, gönderilmez.
    const items = page.locator(".oti-next-item:visible");
    await items.first().waitFor();
    assert.ok(await items.count() >= 2, name + ": sıradaki işler görünmeli");
    for (const box of await items.evaluateAll(els => els.map(el => el.getBoundingClientRect().toJSON()))) {
      assert.ok(box.height >= 44 && box.right <= innerWidthOf(width) + 1, name + ": sıradaki iş satırı dokunmaya uygun ve ekranda");
    }
    await page.screenshot({ path: `${shots}/${name}-next.png` });
    await items.first().click();
    await page.waitForFunction(() => document.activeElement?.tagName === "TEXTAREA" && document.activeElement.value.length > 20);
    const focused = await page.evaluate(() => [document.activeElement?.getAttribute("aria-label"), document.activeElement?.value || ""]);
    assert.equal(focused[0], "Asistana mesaj");
    assert.ok(focused[1].length > 20, name + ": öneri prompt alanına yazılmalı");
    assert.equal(await page.locator(".cp-u").count(), 0, name + ": öneri kendiliğinden gönderilmemeli");

    // Sohbet yanıtında tam HTML → sağ panel Önizleme ile kendiliğinden açılır.
    await page.evaluate(() => window.GitmappOtiFlow.onReply({ text: "```html\n<!doctype html><html><head><title>Kafe Menüsü</title></head><body><h1>Menü</h1><p>Latte 90 TL</p></body></html>\n```", scope: window.__gmConversation?.scope }));
    await page.locator(".ag-right-panel.open iframe").first().waitFor();
    assert.equal(await page.locator(".ag-right-panel.open [role=tab][aria-selected=true]").getAttribute("aria-label"), "Önizleme");

    // Mobil panel: tutamaç ve masaüstü düğmeleri yok, seçili sekmede alt şerit yok, yatay taşma yok.
    const layout = await page.evaluate(() => {
      const panel = document.querySelector(".ag-right-panel.open");
      const vis = el => el && getComputedStyle(el).display !== "none" && el.getBoundingClientRect().width > 0;
      const sel = panel.querySelector(".ag-rp-tabs [aria-selected=true]");
      return { grip: vis(panel.querySelector(".ag-resize-handle")), wideOnly: [...panel.querySelectorAll(".is-wide-only")].filter(vis).length,
        underline: getComputedStyle(sel).boxShadow.includes("inset"), hScroll: document.documentElement.scrollWidth - innerWidth };
    });
    assert.equal(layout.underline, false, name + ": seçili sekmede kenar şeridi olmamalı");
    assert.ok(layout.hScroll <= 0, name + ": yatay taşma olmamalı");
    if (width <= 820) {
      assert.equal(layout.grip, false, name + ": telefonda boyutlandırma tutamacı gizli");
      assert.equal(layout.wideOnly, 0, name + ": telefonda sabitle/tam ekran düğmeleri gizli");
    }

    // Teknik Alan: Akış ilk sırada ve dokunma hedefleri ≥ 36 px.
    await page.evaluate(() => dispatchEvent(new CustomEvent("gm:magic-panel", { detail: { tab: "tech" } })));
    await page.locator(".ag-right-panel.open .ag-tech-pill").first().waitFor();
    assert.match(await page.locator(".ag-right-panel.open .ag-tech-pill").first().innerText(), /^Akış/);
    if (width < 1024) {
      const small = await page.locator(".ag-right-panel.open").evaluate(panel => [...panel.querySelectorAll("button")]
        .filter(b => getComputedStyle(b).display !== "none" && b.getBoundingClientRect().width > 0)
        .filter(b => b.getBoundingClientRect().height < 36).map(b => b.textContent.trim() || b.getAttribute("aria-label")));
      assert.deepEqual(small, [], name + ": 36 px altında dokunma hedefi");
    }

    // Başarı kutlaması: rozet + konfeti; durum ekran okuyucuya bildirilir.
    await page.evaluate(() => window.GitmappOtiFlow.celebrate({ title: "Önizleme hazır", detail: "Kafe Menüsü" }));
    await page.locator(".oti-celebrate[role=status]").waitFor();
    assert.ok(await page.locator(".oti-celebrate > i").count() > 10);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${shots}/${name}-celebrate.png` });
    await page.close();
  }
  // Hareket azaltıldığında konfeti yok, rozet sabit.
  const still = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce", serviceWorkers: "block" });
  await still.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.hostname === "unpkg.com") return route.fulfill({ path: resolve(vendor, basename(url.pathname)) });
    if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
    if (url.origin !== origin) return route.abort();
    const file = resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
    try { await access(file); await route.fulfill({ path: file }); } catch { await route.fulfill({ status: 404, body: "" }); }
  });
  await still.goto(origin + "/#chat");
  await still.waitForFunction(() => window.GitmappOtiFlow?.celebrate);
  await still.evaluate(() => window.GitmappOtiFlow.celebrate({ title: "Hazır" }));
  assert.equal(await still.locator(".oti-celebrate.is-still").count(), 1);
  assert.equal(await still.locator(".oti-celebrate > i").count(), 0);
} finally {
  await browser.close();
}
assert.deepEqual(errors, []);
console.log("v9.36.0 Oti akışı kabul testi geçti");

function innerWidthOf(width) { return width; }
