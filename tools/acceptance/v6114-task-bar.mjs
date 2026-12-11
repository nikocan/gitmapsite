// v6.114 Görev çubuğu: Stüdyo yapılacaklarında her madde ayrı, renkli ve tıklanabilir bir bölüm; süren madde canlı glif ve
// geçen süreyle; sohbetteki iş bloğu ve Çalışma paneli de aynı çubuğu gösterir.
// Çalıştır: GIT8_CDN_DIR=<react/htm umd> GIT8_CHROMIUM=<chrome> node tools/acceptance/v6114-task-bar.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const origin = "http://127.0.0.1:8799";
const vendor = process.env.GIT8_CDN_DIR;
assert.ok(vendor, "GIT8_CDN_DIR is required");
const shots = path.join(root, "validation/screens/v6114");
fs.mkdirSync(shots, { recursive: true });
const version = fs.readFileSync(path.join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8").replace('const version="6.28.0"', `const version="${version}"`);

const TODO = { id: "qa", running: true, purpose: "full_delivery", per: 40, items: [
  { id: "s1", title: "Renk ve tipografi sistemini kur", track: "design", state: "done" },
  { id: "s2", title: "Ürün kartlarını ve sepeti yaz", track: "development", state: "done" },
  { id: "s3", title: "Ödeme formunu ekle", track: "development", state: "run", narration: "Ödeme formu ve doğrulamalar yazılıyor…" },
  { id: "s4", title: "Supabase bağlantısı", track: "connector", state: "wait" },
  { id: "s5", title: "Eski banner", track: "design", state: "skip", skipped: true },
  { id: "s6", title: "Canlı yayına hazırlık", track: "delivery", state: "wait" },
] };

const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
try {
  for (const [width, theme] of [[1280, "dark"], [1280, "light"], [390, "dark"]]) {
    const label = `${width}-${theme}`;
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "no-preference", hasTouch: width < 500 });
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
    await page.locator(".work-bar").waitFor();
    if (theme === "light") await page.evaluate(() => { document.documentElement.dataset.spectrum = "light"; });

    // Pano + sohbetteki iş bloğu aynı sayfada (gerçek bileşenler, ortak CSS)
    await page.evaluate((todo) => {
      const host = document.createElement("div");
      host.id = "qa-host"; host.className = "app work-shell";
      host.style.cssText = "position:fixed;inset:12px;z-index:9999;overflow:auto;padding:18px;border-radius:18px;background:var(--spectrum-bg);display:flex;flex-direction:column;gap:18px";
      document.body.appendChild(host);
      const html = htm.bind(React.createElement);
      const Icon = (p) => React.createElement("svg", { width: p.s, height: p.s, "aria-hidden": "true" });
      const { EnhancedTodoBoard } = GitmappRepoPipeline({ React, html, Icon, api: async () => ({}), apiStream: async () => ({}), toast: () => {} });
      const { WorkTrail } = GitmappWorkPanel.makeComponents({ React, html, Icon });
      const run = { id: "qa-run", source: "Stüdyo", title: "Ödeme formunu ekle", running: true, startedAt: Date.now() - 95000, tasks: todo.items,
        entries: [{ id: "a", tool: "read", text: "Sepet bileşeni okundu", status: "completed" }, { id: "b", tool: "edit", text: "Ödeme formu yazılıyor", status: "running" }] };
      window.__qaRoot = ReactDOM.createRoot(host); // kapatmak için saklanır (yalnız DOM'u silmek bileşeni durdurmaz)
      window.__qaRoot.render(html`<div id="qa-trail"><${WorkTrail} run=${run}/></div><${EnhancedTodoBoard} todo=${todo} onUpdateTodo=${() => {}} onStop=${() => {}}/>`);
    }, TODO);

    // 1) Panoda her madde bir bölüm, renkleri türüne göre, durumları doğru
    const board = page.locator("#qa-host .gm-todo-board");
    await board.waitFor();
    const segs = board.locator(".gm-tbar .gm-fseg");
    assert.equal(await segs.count(), 6);
    assert.deepEqual(await segs.evaluateAll((els) => els.map((e) => e.dataset.kind + ":" + e.dataset.state)),
      ["design:done", "build:done", "build:running", "web:pending", "design:skipped", "ship:pending"]);
    assert.ok(await board.locator(".gm-tbar .gm-fseg.is-current").count() === 1);
    const colors = await segs.evaluateAll((els) => els.slice(0, 2).map((e) => getComputedStyle(e.querySelector("i")).backgroundColor));
    assert.notEqual(colors[0], colors[1], "tasarım ve geliştirme bölümleri farklı renkte olmalı");
    // Dokunma hedefi ≥ 36 px
    const h = await segs.first().evaluate((el) => el.getBoundingClientRect().height);
    assert.ok(h >= 36, `bölüm dokunma alanı ${h}px`);

    // 2) Süren madde: canlı glif + geçen süre
    const strip = board.locator(".gm-todo-live-strip");
    assert.equal(await strip.locator(".gm-fglyph").getAttribute("data-kind"), "build");
    assert.equal(await strip.locator(".gm-fglyph").getAttribute("data-state"), "running");
    await strip.locator(".gm-todo-live-time").waitFor();

    // 3) Bölüme dokununca o madde vurgulanır
    await segs.nth(3).click();
    await board.locator(".gm-todo-item.is-flash").waitFor();
    assert.equal(await board.locator(".gm-todo-item.is-flash").getAttribute("data-kind"), "web");
    assert.match(await segs.nth(3).getAttribute("aria-label"), /^4\. adıma git: Supabase bağlantısı/);

    // 4) Sohbetteki iş bloğu: görev çubuğu, başlıkta süren maddenin adı, 2/5 sayacı
    const trail = page.locator("#qa-trail .gm-trail");
    assert.equal(await trail.locator(".gm-tbar .gm-fseg").count(), 6);
    assert.equal(await trail.locator(".gm-trail-title").innerText(), "Ödeme formunu ekle");
    assert.equal(await trail.locator(".gm-trail-of").innerText(), "2/5");

    await page.waitForTimeout(400);
    await page.locator("#qa-host").screenshot({ path: path.join(shots, `pano-${label}.png`) });

    // 5) Çalışma paneli yapılacaklar bölümü
    if (width >= 960) {
      await page.evaluate(() => { window.__qaRoot?.unmount(); document.getElementById("qa-host").remove(); GitmappWorkPanel.store.publish({ id: "qa-run2", source: "Stüdyo", title: "Ödeme formunu ekle", running: true, startedAt: Date.now() - 30000,
        tasks: [{ title: "Renkler", state: "done", track: "design" }, { title: "Ödeme formu", state: "run" }, { title: "Yayın", state: "wait", track: "delivery" }],
        entries: [{ id: "b", tool: "edit", text: "Ödeme formu yazılıyor", status: "running" }] }); });
      const tasks = page.locator(".ag-right-panel.open").getByRole("region", { name: "Yapılacaklar" });
      await tasks.waitFor();
      assert.equal(await tasks.locator("h3 span").innerText(), "1/3");
      assert.deepEqual(await tasks.locator("li").evaluateAll((els) => els.map((e) => e.dataset.state)), ["done", "running", "pending"]);
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(shots, `panel-${label}.png`) });
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, `${label}: yatay taşma`);
    assert.deepEqual(errors, []);
    await context.close();
    console.log("ok", label);
  }
} finally {
  await browser.close();
}
