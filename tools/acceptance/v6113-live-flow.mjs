// v6.113 Canlı akış: işlem türüne göre hareketli glifler, bölümlü ilerleme çubuğu, açılır adımlar,
// sert çizgisiz panel/tablo ve üstte Sohbet/Çalışma seçicisinin kalkması.
// Çalıştır: GIT8_CDN_DIR=<react/htm umd> GIT8_CHROMIUM=<chrome> node tools/acceptance/v6113-live-flow.mjs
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
const shots = path.join(root, "validation/screens/v6113");
fs.mkdirSync(shots, { recursive: true });
const version = fs.readFileSync(path.join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8").replace('const version="6.28.0"', `const version="${version}"`);

const LIVE = {
  id: "qa-live", source: "Stüdyo", title: "Arayüz: yerleşim, giriş alanı, kartlar", running: true, label: "Hazırlanıyor",
  entries: [
    { id: "p1", tool: "plan", text: "İstek okundu, 4 adımlık plan çıkarıldı", status: "completed" },
    { id: "i1", tool: "read", text: "spectrum/dot-factory.js okundu", status: "completed" },
    { id: "i2", tool: "web", text: "Claude Code görev listesi araştırıldı", status: "completed" },
    { id: "b1", tool: "design", text: "Akış renkleri seçildi", status: "completed" },
    { id: "b2", tool: "edit", text: "Canlı akış bileşeni yazılıyor", detail: "spectrum/work-panel.js", status: "running" },
  ],
};
const KINDS = ["plan", "inspect", "web", "build", "design", "check", "ship", "other"];

const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
try {
  for (const [width, theme] of [[1440, "dark"], [1440, "light"], [390, "dark"]]) {
    const label = `${width}-${theme}`;
    // Hareket açık: canlı glif animasyonlarını doğrulamak için
    const context = await browser.newContext({ viewport: { width, height: 860 }, reducedMotion: "no-preference", hasTouch: width < 500 });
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
    if (theme === "light") await page.evaluate(() => { document.documentElement.dataset.spectrum = "light"; });

    // 1) Üstte Sohbet/Çalışma seçicisi yok; dar rayda Sohbet düğmesi yok
    assert.equal(await page.locator(".work-bar .workspace-sections").count(), 0, "üst seçici kalkmalı");
    assert.equal(await page.locator(".work-bar").getByRole("button", { name: "Sohbet", exact: true }).count(), 0);
    assert.equal(await page.locator(".desktop-nav-rail").getByRole("button", { name: "Sohbet", exact: true }).count(), 0);

    // 2) Sohbetteki iş bloğu: başlık, süre, 5 bölümlü çubuk, canlı satır, açılır adımlar
    await page.evaluate((run) => {
      const host = document.createElement("div");
      host.id = "qa-trail"; host.style.cssText = "position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;padding:16px;border-radius:16px;background:var(--spectrum-bg)";
      document.body.appendChild(host);
      const html = htm.bind(React.createElement);
      const { WorkTrail } = GitmappWorkPanel.makeComponents({ React, html, Icon: (p) => React.createElement("svg", { width: p.s, height: p.s }) });
      // Kökü sakla: yalnız DOM'u silmek bileşeni kapatmaz, saniyede bir "sürüyor" yayınlamaya devam eder
      window.__qaTrailRoot = ReactDOM.createRoot(host);
      window.__qaTrailRoot.render(html`<${WorkTrail} run=${{ ...run, startedAt: Date.now() - 584000 }}/>`);
    }, LIVE);
    const trail = page.locator("#qa-trail .gm-trail");
    await trail.waitFor();
    assert.equal(await trail.getAttribute("data-state"), "running");
    assert.match(await trail.locator(".gm-trail-meta time").innerText(), /^9 dk 4\d sn$/);
    const segs = await trail.locator(".gm-fseg").evaluateAll((els) => els.map((e) => e.dataset.kind + ":" + e.dataset.state));
    assert.deepEqual(segs, ["plan:done", "inspect:done", "build:running", "check:pending", "ship:pending"]);
    // Süren bölüm hareketli, biten bölüm işlem renginde dolu
    const runAnim = await trail.locator('.gm-fseg[data-state="running"] > i').evaluate((el) => getComputedStyle(el, "::after").animationName);
    assert.equal(runAnim, "gm-fseg-run");
    const row = trail.locator(".gm-trail-row");
    assert.equal(await row.getAttribute("aria-expanded"), "false");
    assert.equal(await trail.locator(".gm-trail-row .gm-fglyph").getAttribute("data-kind"), "build");
    assert.equal(await trail.locator(".gm-trail-row .gm-fglyph .gl-bar").first().evaluate((el) => getComputedStyle(el).animationName), "gl-type");
    await row.click();
    const steps = trail.locator(".gm-trail-steps li");
    assert.equal(await steps.count(), 5);
    assert.deepEqual(await trail.locator(".gm-trail-steps .gm-fglyph").evaluateAll((els) => els.map((e) => e.dataset.kind)), ["plan", "inspect", "web", "design", "build"]);
    await page.waitForTimeout(350);
    await page.locator("#qa-trail").screenshot({ path: path.join(shots, `trail-${label}.png`) });

    // 3) Her işlem türünün kendi grafiği var ve birbirinden farklı
    const shapes = await page.evaluate((kinds) => {
      const host = document.createElement("div"); document.body.appendChild(host);
      const html = htm.bind(React.createElement);
      const { FlowGlyph } = GitmappWorkPanel.makeComponents({ React, html, Icon: () => null });
      ReactDOM.flushSync(() => ReactDOM.createRoot(host).render(html`${kinds.map((k) => html`<${FlowGlyph} key=${k} kind=${k} state="running"/>`)}`));
      const out = [...host.querySelectorAll(".gm-fglyph")].map((g) => ({ kind: g.dataset.kind, svg: g.querySelector("svg").innerHTML, color: getComputedStyle(g).color }));
      host.remove();
      return out;
    }, KINDS);
    assert.equal(new Set(shapes.map((s) => s.svg)).size, KINDS.length, "her türün grafiği farklı olmalı");
    assert.equal(new Set(shapes.map((s) => s.color)).size, KINDS.length, "her türün rengi farklı olmalı");

    // 3b) v6.115: Çalışan görev rıhtımı (Kod Ajanı / Stüdyo) da işlem türünün canlı glifini gösterir
    const dockKind = await page.evaluate(() => {
      const host = document.createElement("div"); document.body.appendChild(host);
      const html = htm.bind(React.createElement);
      const { RunningTaskDock } = GitmappAntigravityFlow({ React, html, Icon: () => null });
      ReactDOM.flushSync(() => ReactDOM.createRoot(host).render(html`<${RunningTaskDock} tasks=${[{ id: "t", label: "Testler çalışıyor", tool: "test" }]} label="Testler"/>`));
      const g = host.querySelector(".ag-task-dock-glyph .gm-fglyph");
      const out = g ? g.dataset.kind + ":" + g.dataset.state : "";
      host.remove();
      return out;
    });
    assert.equal(dockKind, "check:running");

    // 4) Çalışma paneli: etiketli çubuk, büyük canlı glif, istatistikler, kenarsız kartlar
    await page.evaluate((run) => { window.__qaTrailRoot?.unmount(); document.getElementById("qa-trail")?.remove(); GitmappWorkPanel.store.publish({ ...run, startedAt: Date.now() - 64000 }); GitmappWorkPanel.store.select(run.id); }, LIVE);
    if (width >= 960) {
      const work = page.locator(".ag-right-panel.open").getByRole("region", { name: "Çalışma", exact: true });
      await work.locator(".gm-wp-now").waitFor();
      assert.equal(await work.locator(".gm-fbar.is-labeled .gm-fseg small").count(), 5);
      assert.equal(await work.locator(".gm-wp-now .gm-fglyph").getAttribute("data-kind"), "build");
      await work.getByText("Şu an · Yazıyor").waitFor();
      assert.deepEqual(await work.locator(".gm-wp-stats dt").allTextContents(), ["Adım", "Dosya", "Süre"]);
      for (const sel of [".gm-wp-now", ".gm-wp-stats div", ".gm-wp-src", ".gm-wp-pill"]) {
        const bw = await work.locator(sel).first().evaluate((el) => ["Top", "Left", "Right", "Bottom"].map((s) => parseFloat(getComputedStyle(el)["border" + s + "Width"])));
        assert.ok(bw.every((w) => w === 0), `${label}: ${sel} kenar çizgisi olmamalı (${bw})`);
      }
      await page.waitForTimeout(350);
      await page.screenshot({ path: path.join(shots, `panel-${label}.png`) });

      // Bitmiş iş: özet halkası, tüm aşamalar
      await page.evaluate((run) => GitmappWorkPanel.store.publish({ ...run, running: false, elapsed: 312, entries: [...run.entries.map((e) => ({ ...e, status: "completed" })),
        { id: "c1", tool: "checks", text: "Testler geçti", status: "completed" }, { id: "s1", tool: "git", text: "Dal gönderildi, PR açıldı", status: "completed" }] }) || GitmappWorkPanel.store.select(run.id), LIVE);
      // Sayfanın kendi Stüdyo işi bu arada başlarsa panel ona geçer (beklenen davranış); test kendi işini seçili tutar
      await page.evaluate((id) => GitmappWorkPanel.store.select(id), LIVE.id);
      await work.locator(".gm-wp-sum .gm-ring").waitFor();
      // Bitmiş durumun çizilmesini bekle (anında okumak yarış koşulu yaratır)
      await page.waitForFunction(() => {
        const segs = [...document.querySelectorAll('.ag-right-panel.open [aria-label="Çalışma"] .gm-fbar .gm-fseg')].map((e) => e.dataset.state);
        return segs.length === 5 && segs.every((x) => x === "done");
      }, null, { timeout: 8000 });
      await page.screenshot({ path: path.join(shots, `panel-bitti-${label}.png`) });
    }

    // 5) Tablolar: dış çerçeve ve satır çizgisi yok
    const tableBorders = await page.evaluate(() => {
      const t = document.createElement("table");
      t.innerHTML = "<thead><tr><th>Ad</th><th>Durum</th></tr></thead><tbody><tr><td>Plan</td><td>Bitti</td></tr><tr><td>Kod</td><td>Sürüyor</td></tr></tbody>";
      document.querySelector(".app.work-shell main")?.appendChild(t);
      const td = t.querySelector("td"), cs = getComputedStyle(t), ts = getComputedStyle(td);
      const out = [cs.borderTopWidth, ts.borderBottomWidth, ts.borderTopLeftRadius];
      t.remove();
      return out;
    });
    assert.deepEqual(tableBorders.slice(0, 2), ["0px", "0px"]);
    assert.equal(tableBorders[2], "10px");

    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, `${label}: yatay taşma`);
    assert.deepEqual(errors, []);
    await context.close();
    console.log("ok", label);
  }

  // 6) Hareketi azalt tercihinde glifler durur
  {
    const context = await browser.newContext({ viewport: { width: 800, height: 600 }, reducedMotion: "reduce" });
    await context.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.hostname === "unpkg.com") return route.fulfill({ path: path.join(vendor, path.basename(url.pathname)) });
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: fixture });
      const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
      if (!file.startsWith(root) || url.pathname === "/sw.js" || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({ path: file });
    });
    const page = await context.newPage();
    await page.goto(origin + "/#studio");
    await page.locator(".work-bar").waitFor();
    const anim = await page.evaluate(() => {
      const host = document.createElement("div"); document.body.appendChild(host);
      const html = htm.bind(React.createElement);
      const { FlowGlyph } = GitmappWorkPanel.makeComponents({ React, html, Icon: () => null });
      ReactDOM.flushSync(() => ReactDOM.createRoot(host).render(html`<${FlowGlyph} kind="plan" state="running"/>`));
      return getComputedStyle(host.querySelector(".gl-orbit")).animationName;
    });
    assert.equal(anim, "none");
    await context.close();
    console.log("ok reduced-motion");
  }
} finally {
  await browser.close();
}
