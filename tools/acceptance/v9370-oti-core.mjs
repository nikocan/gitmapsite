// GIT8_CDN_DIR=/path/to/pinned-vendor GIT8_CHROMIUM=/path/to/chrome node tools/acceptance/v9370-oti-core.mjs
// v9.37.0: Oti kompakt komuta çubuğu, beklemede/çalışıyor ışığı, sağ panel ve "sohbeti küçült" kipleri; üst çubukta ⓘ ve geri bildirim ikonu yok.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { access, mkdir } from "node:fs/promises";
import { basename, resolve, sep } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = process.cwd(), origin = "http://127.0.0.1:8794";
const vendor = process.env.GIT8_CDN_DIR, shots = process.env.GIT8_SCREEN_DIR || "validation/screens/v9370";
if (!vendor) throw new Error("Pinned React, ReactDOM and htm assets are required (GIT8_CDN_DIR)");
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM || undefined, args: ["--disable-gpu"] });
const errors = [];
try {
  for (const [name, width, height] of [["phone", 390, 844], ["desktop", 1440, 900]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 1024, serviceWorkers: "block", colorScheme: "dark" });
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
    await page.goto(origin + "/#ana");
    await page.waitForSelector(".app");
    await page.evaluate(() => document.querySelector("dialog.gm8-entry[open] .gm8-start")?.click());
    // Üst çubukta ⓘ ve geri bildirim ikonu kaldırıldı.
    assert.equal(await page.locator(".work-bar .ag-top-fb-btn").count(), 0, name + ": üst geri bildirim ikonu olmamalı");
    assert.equal(await page.locator(".work-bar .gm-wb-right .gm-info-btn, .work-bar .gm-wb-right [aria-label*='hakkında bilgi']").count(), 0, name + ": üst bilgi ikonu olmamalı");

    await page.evaluate(() => document.querySelector(".gm-dot-trigger").click());
    const panel = page.locator(".oti-conversation.oti-core");
    await panel.waitFor();
    // Açılışta menü kapalı, kompakt çubuk var, Oti beklemede.
    assert.equal(await panel.getAttribute("data-rail"), "false", name + ": menü açılışta kapalı olmalı");
    assert.equal(await panel.getAttribute("data-oti-state"), "idle", name + ": Oti boşta beklemede olmalı");
    assert.equal(await page.locator(".oti-core-light").evaluate(el => getComputedStyle(el).opacity), "0", name + ": beklemede ışık kapalı");
    const bar = await page.evaluate(() => [...document.querySelectorAll(".oti-cmd button")].filter(b => b.getBoundingClientRect().width > 0)
      .map(b => ({ label: b.getAttribute("aria-label"), h: b.getBoundingClientRect().height, right: b.getBoundingClientRect().right })));
    for (const label of ["Oti menüsünü aç", "Oti’yi sessize al", "Geliştirme akışını göster", "Oti’yi kapat"]) {
      assert.ok(bar.some(b => b.label === label), name + ": çubukta " + label);
    }
    for (const b of bar) {
      assert.ok(b.h >= 36, name + ": dokunma hedefi ≥ 36 px: " + b.label);
      assert.ok(b.right <= width + 1, name + ": çubuk ekranda: " + b.label);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, name + ": yatay taşma yok");
    await page.screenshot({ path: `${shots}/${name}-idle.png` });

    // Sessize al: tercih cihazda saklanır, düğme durumu değişir.
    await page.click(".oti-cmd [aria-label='Oti’yi sessize al']");
    await page.locator(".oti-cmd [aria-label='Oti’nin sesini aç'][aria-pressed=true]").waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("gm.dot.muted")), "1");
    await page.click(".oti-cmd [aria-label='Oti’nin sesini aç']");

    // Menü çekmecesi: Ara düğmesi menüyü açar ve aramaya odaklanır.
    if (width > 400) {
      await page.click(".oti-cmd [aria-label='Sohbet ve proje ara']");
      await page.waitForFunction(() => document.activeElement?.matches(".oti-rail input[type=search]"));
      const railBox = await page.locator(".oti-rail").boundingBox();
      assert.ok(railBox.height >= height - 2, name + ": menü tam yükseklikte açılmalı");
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector(".oti-rail"));
    }

    // Sohbeti küçült: yalnız geliştirme akışı ve mesaj kutusu kalır.
    await page.click(".oti-cmd-chatmin");
    await page.locator(".oti-conversation.is-chat-min .oti-flow").waitFor();
    assert.equal(await page.locator(".gm-dot-log").isVisible(), false, name + ": sohbet gizli");
    assert.equal(await page.locator(".gm-dot-composer").isVisible(), true, name + ": mesaj kutusu görünür");
    await page.screenshot({ path: `${shots}/${name}-dev-only.png` });
    await page.click(".oti-cmd-chatmin");

    // Sağ panel kipi: yalnız geniş ekranda; çalışma alanı solda kalır.
    if (width >= 1000) {
      await page.click(".oti-cmd-side");
      await page.waitForFunction(() => document.documentElement.dataset.gmOtiSide === "1");
      const box = await panel.boundingBox();
      assert.ok(box.x > width / 2 && box.width <= 470, name + ": Oti sağ panelde");
      assert.equal(await page.evaluate(() => localStorage.getItem("gm.oti.layout")), "side");
      await page.screenshot({ path: `${shots}/${name}-side.png` });
      await page.click(".oti-cmd-side");
    } else {
      assert.equal(await page.locator(".oti-cmd-side").isVisible(), false, name + ": telefonda sağ panel düğmesi gizli");
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log("v9.37.0 Oti çekirdek kabul testi geçti");
} finally {
  await browser.close();
}
