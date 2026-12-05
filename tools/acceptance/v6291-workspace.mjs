// Actual application with local fixture accounts and no provider calls. Set GIT8_BROWSER=webkit to repeat in WebKit.
// GIT8_CHROMIUM=/path/to/chromium GIT8_CDN_DIR=/absolute/pinned-vendor node tools/acceptance/v6291-workspace.mjs
import { checkPlacement, checkModeTools, checkCanva, checkRestoreAndLaunch, openToolbox } from "./v6302-toolbox.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const { chromium, webkit } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const origin = "http://127.0.0.1:8791";
const vendor = process.env.GIT8_CDN_DIR;
if (!vendor) throw new Error("Pinned local React 18.3.1, ReactDOM 18.3.1 and htm 3.1.1 assets are required.");
const version = fs.readFileSync(path.join(root,"index.html"),"utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', 'const version='+JSON.stringify(version));
const output = process.env.GIT8_FOCUS_SCREEN_DIR;
if (output) fs.mkdirSync(output, { recursive: true });
const browser = process.env.GIT8_BROWSER === "webkit" ? await webkit.launch() : await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
const results = [];
try {
  for (const [device, width, height] of [["desktop",1440,900],["ipad",1194,702],["narrow-tablet",834,1194],["phone",390,844]]) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true });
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
    page.on("pageerror", error => { errors.push(error.message); console.error(device + " pageerror: " + error.message); });
    page.setDefaultTimeout(12000);
    await page.goto(origin + "/#studio");
    await page.addStyleTag({content:"#qa-controls{display:none}"});
    try { await page.locator(".work-bar").waitFor(); }
    catch (error) { console.error((await page.locator("body").innerText()).slice(0,1200)); if (output) await page.screenshot({path:path.join(output,device+"-startup-error.png")}); throw error; }
    await page.evaluate(() => {
      dispatchEvent(new CustomEvent("gm:studio", { detail: { ...GM_WORKSPACE_QA.project, openWorkspace: true } }));
    });
    const preview = page.frameLocator('#studio-output iframe[title="Önizleme"]');
    await preview.getByRole("heading", { name: "Yeni sezon, yeni başlangıç.", exact: true }).waitFor();
    await preview.getByLabel("Adın").fill("Korunan form " + device);
    await preview.getByRole("button", { name: "Sepete ekle: 0", exact: true }).click();
    await page.locator('#studio-output iframe[title="Önizleme"]').evaluate(node => { node.dataset.testIdentity = "same-document"; });
    await checkPlacement(page, device, width);
    const history = page.locator("#studio-chat-history"), pane = page.locator("#studio-workspace-pane");
    if (width > 820) {
      const layout = await page.evaluate(() => {
        const box = selector => { const r = document.querySelector(selector).getBoundingClientRect(); return { x:r.x,y:r.y,width:r.width,height:r.height }; };
        return { main:box("main.main"), nav:box("#workspace-navigation"), history:box("#studio-chat-history"), pane:box("#studio-workspace-pane"), composer:box(".ws-chat .prompt-shell"), available:document.querySelector(".ws").clientWidth };
      });
      if (layout.nav.width) assert.ok(layout.main.x >= layout.nav.x + layout.nav.width - 1, "Navigation overlaps the workspace");
      if (layout.available > 800) {
        assert.ok(layout.history.x + layout.history.width <= layout.pane.x + 1, "Project history must be left of the preview");
        assert.ok(layout.history.width >= 398 && layout.composer.x + layout.composer.width <= layout.pane.x, "The composer stays inside the readable chat column");
      } else assert.ok(layout.history.y >= layout.pane.y + layout.pane.height - 1, "Narrow tablet history needs room below the canvas");
    } else {
      assert.equal(await history.isVisible(), false);
      await page.getByRole("button", { name:"Sohbeti göster", exact:true }).click();
    }
    assert.equal(await page.locator("textarea.gta:visible").count(), 1);
    const input = page.locator("textarea.gta:visible");
    await input.fill("Bu istek taslakta kalsın");
    const mode = page.getByRole("group", { name:"Çalışma modu", exact:true });
    async function sectionPositions() {
      return mode.getByRole("button").evaluateAll(buttons => buttons.map(button => {
        const { left, top, width, height } = button.getBoundingClientRect();
        return [Math.round(left), Math.round(top), width, height];
      }));
    }
    // Sohbet/Çalışma düğmeleri geçişte yerinde kalır (yazı kalınlığı için ±2 px). Proje asistanı
    // v6.39'dan beri çubuğun sonuna yaslanır; yeri çubuk içeriğine göre değişebilir, ekranda kalmalı.
    function assertSectionsKept(now, before) {
      assert.equal(now.length, before.length);
      for (const [i, box] of now.slice(0, 2).entries()) assert.ok(box.every((v, k) => Math.abs(v - before[i][k]) <= 2), "Bölüm ikonlarının konumu korunmalı: " + JSON.stringify([now, before]));
      const [left, top, w, h] = now[2];
      assert.ok(left >= 0 && top >= 0 && left + w <= width && w >= 32 && h >= 32, "Proje asistanı görünür kalmalı: " + JSON.stringify(now[2]));
    }
    const sections = await sectionPositions();
    // v6.39: Sohbet · Çalışma ikili seçimi ve yanında Proje asistanı (Tasarım/Kod sekmelere taşındı).
    assert.deepEqual(await mode.getByRole("button").evaluateAll(buttons => buttons.map(button => button.getAttribute("aria-label"))), ["Sohbet", "Çalışma", "Proje asistanı"]);
    assert.ok(sections.every(([left, top, w, h]) => left >= 0 && top >= 0 && left+w <= width && w >= 36 && h >= 36));
    await mode.getByRole("button", { name:"Sohbet", exact:true }).click();
    await page.locator(".cp-box textarea:visible").waitFor();
    await checkModeTools(page, "chat");
    assertSectionsKept(await sectionPositions(), sections);
    await mode.getByRole("button", { name:"Çalışma", exact:true }).click();
    await page.locator(".studio-code-view:visible").waitFor();
    assert.equal(await page.locator(".cp-box").isVisible(), false, "The retained chat must be hidden in code mode");
    await page.locator('.studio-output-tabs [aria-label="Önizleme"]').click();
    assert.equal(await preview.getByLabel("Adın").inputValue(), "Korunan form " + device);
    await preview.getByRole("button", { name: "Sepete ekle: 1", exact:true }).waitFor();
    assert.equal(await page.locator('#studio-output iframe[title="Önizleme"]').getAttribute("data-test-identity"), "same-document");
    const header = pane.locator(".studio-icon-bar");
    async function navigationGeometry() {
      return header.evaluate(async bar => {
        const transitions = [];
        for (let node = bar; node; node = node.parentElement) {
          transitions.push(...node.getAnimations().filter(animation => animation.effect.getComputedTiming().endTime < Infinity));
        }
        await Promise.allSettled(transitions.map(animation => animation.finished));
        return [...bar.querySelectorAll("button")].map(el => {
          const { x, y, width, height } = el.getBoundingClientRect();
          return [x + (el.closest(".studio-output-tabs")?.scrollLeft || 0), y, width, height];
        });
      });
    }
    const slots = await navigationGeometry();
    for (const tabName of ["Tasarımı düzenle", "Etkinlik", "Görsel Atölyesi", "Kod", "Değişiklikler", "Önizleme"]) {
      const tab = header.getByRole("tab", { name:tabName, exact:true });
      await tab.click();
      assert.equal(await tab.getAttribute("aria-selected"), "true");
      assert.deepEqual(await navigationGeometry(), slots, tabName + ": ana düğmeler yer değiştirdi");
      const box = await tab.boundingBox();
      assert.ok(box.width >= 44 && box.height >= 44 && box.x >= 0 && box.x + box.width <= width + 1, device + " " + tabName + " " + JSON.stringify(box));
      assert.ok((await tab.innerText()).trim().length > 0, tabName + ": sekmenin adı görünür olmalı");
      assert.equal(await pane.getByRole("toolbar", {name:"Tasarım araçları", exact:true}).isVisible(), tabName === "Tasarımı düzenle");
    }
    await header.getByRole("tab", { name:"Tasarımı düzenle", exact:true }).click();
    await page.getByRole("region", { name:"Tasarım sahnesi" }).waitFor();
    assert.equal(await page.locator(".cp-box").isVisible(), false, "The retained chat must be hidden in design mode");
    await checkModeTools(page, "design");
    assertSectionsKept(await sectionPositions(), sections);
    const designToolbar = page.getByRole("toolbar", { name:"Tasarım araçları", exact:true });
    const devices = designToolbar.locator('details:has(summary[aria-label="Tuval ayarları"])');
    for (const [name, width] of [["Telefon",390],["Tablet",768],["Masaüstü",1280],["Sığdır","100%"]]) {
      const trigger=devices.locator("summary");
      await trigger.click();
      await devices.getByRole("button", {name, exact:true}).click();
      await trigger.click();
      assert.equal(await devices.getByRole("button", {name, exact:true}).getAttribute("aria-pressed"), "true");
      assert.equal(await devices.locator('[aria-pressed="true"]').count(), 1);
      await trigger.press("Escape");
      assert.equal(await page.locator('iframe[title="Tasarım tuvali"]').evaluate(frame => frame.style.width), typeof width === "number" ? width+"px" : width);
    }
    const toolbarLayout = await designToolbar.evaluate(toolbar => {
      const area = toolbar.getBoundingClientRect();
      const controls = [...toolbar.querySelectorAll("button,select,summary")].flatMap(node => {
        const rect=node.getBoundingClientRect();
        if(!rect.width||!rect.height||getComputedStyle(node).visibility==="hidden"||(node.tagName!=="SUMMARY"&&node.closest("details:not([open])"))) return [];
        const clip=node.closest(".ds-toolbar-tools")?.getBoundingClientRect();
        const left=Math.max(rect.left,clip?.left??rect.left);
        const right=Math.min(rect.right,clip?.right??rect.right);
        return [{rect, left, right, label:node.getAttribute("aria-label")||node.title||node.textContent.trim()}];
      });
      const overlaps = [], undersized = [], outside = [];
      for (const [index, control] of controls.entries()) {
        const r = control.rect;
        if (r.width < 43.5 || r.height < 43.5) undersized.push(control.label);
        if ((control.right>control.left&&(control.left<area.left-.5||control.right>area.right+.5)) || r.top<area.top-.5 || r.bottom>area.bottom+.5) outside.push(control.label);
        for (const other of controls.slice(index + 1)) {
          const width = Math.min(control.right, other.right) - Math.max(control.left, other.left);
          const height = Math.min(r.bottom, other.rect.bottom) - Math.max(r.top, other.rect.top);
          if (width > 1 && height > 1) overlaps.push([control.label, other.label]);
        }
      }
      return { overlaps, undersized, outside };
    });
    assert.deepEqual(toolbarLayout, { overlaps:[], undersized:[], outside:[] }, "Design toolbar targets must fit without overlapping");
    assert.ok((await designToolbar.boundingBox()).height<=60, "Canvas tools must stay in one row");
    const save = designToolbar.getByRole("button",{name:"Taslağa kaydet"});
    const beforeScroll=await save.boundingBox();
    await designToolbar.locator(".ds-toolbar-tools").evaluate(node=>{node.scrollLeft=0});
    assert.deepEqual(await save.boundingBox(),beforeScroll,"Saving stays in view while the canvas tools scroll");
    const pan = designToolbar.locator('.ds-tool-group>button[aria-label="Gezin"]');
    await pan.click();
    const select = designToolbar.getByRole("button", { name:"Öğe seç", exact:true });
    assert.equal(await select.getAttribute("aria-pressed"), "false", "Pan remains available through the toolbar or its page menu");
    await select.click();
    assert.equal(await select.getAttribute("aria-pressed"), "true");
    if (output) await page.screenshot({ path: path.join(output, device + "-design.png") });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Horizontal document overflow");
    await mode.getByRole("button", { name:"Çalışma", exact:true }).click();
    await page.locator('.studio-output-tabs [aria-label="Önizleme"]').click();
    assert.equal(await preview.getByLabel("Adın").inputValue(), "Korunan form " + device);
    assert.equal(await page.locator("textarea.gta").inputValue(), "Bu istek taslakta kalsın");
    const previewTools=pane.getByRole("toolbar",{name:"Önizleme araçları"});
    const previewMenu=previewTools.locator('summary[aria-label^="Önizleme işlemleri"]');
    const diagnostics=previewTools.getByRole("button",{name:/Hata ve kayıtlar/});
    await previewMenu.click();
    await diagnostics.click();
    await pane.getByRole("log",{name:"Hata ve kayıtlar"}).waitFor();
    await header.getByRole("tab", { name:"Kod", exact:true }).click();
    await header.getByRole("tab", { name:"Önizleme", exact:true }).click();
    await previewMenu.click();
    assert.equal(await diagnostics.getAttribute("aria-pressed"),"false");
    await previewMenu.press("Escape");
    const zoom=previewTools.locator('summary[aria-label^="Yakınlaştırma"]');
    await zoom.click();
    await previewTools.getByRole("button",{name:"Yakınlaştır",exact:true}).click();
    await zoom.click();
    await previewTools.getByRole("button",{name:"Sığdır",exact:true}).click();
    if (width >= 1194) {
      const studio = page.locator(".studio-split");
      const grow = pane.locator(".studio-pane-grow");
      assert.equal(await studio.getAttribute("data-workspace"), "split");
      assert.equal(await page.locator(".wh-output-links:visible").count(), 0);
      assert.equal(await page.locator(".workspace-sections:visible").count(), 1);
      const resizer = studio.locator(".studio-resizer");
      if (await resizer.isVisible()) await resizer.press("ArrowLeft");
      const ratio = await resizer.getAttribute("aria-valuenow");
      const checkSplit = () => page.waitForFunction(() => {
        const chat = document.querySelector(".ws-chat").getBoundingClientRect();
        const pane = document.querySelector("#studio-workspace-pane").getBoundingClientRect();
        const send = document.querySelector(".ws-chat .gsend").getBoundingClientRect();
        const columns = chat.right <= pane.left + 1 && chat.width >= 398 && pane.width >= 359;
        const stacked = pane.bottom <= chat.top + 1;
        return (columns || stacked) && send.width >= 36 && send.right <= chat.right + 1 && send.bottom <= chat.bottom + 1;
      });
      await checkSplit();
      await grow.click();
      assert.equal(await studio.getAttribute("data-workspace"), "expanded");
      await grow.click();
      assert.equal(await studio.locator(".studio-resizer").getAttribute("aria-valuenow"), ratio);
      if (output) await page.screenshot({ path:path.join(output,device+"-split.png") });
    }
    await pane.getByRole("button", { name:"Sohbete dön", exact:true }).click();
    assert.equal(await pane.isVisible(), false);
    assert.equal(await page.locator("textarea.gta:visible").inputValue(), "Bu istek taslakta kalsın");
    await openToolbox(page);
    await pane.getByRole("tab", { name:"Önizleme", exact:true }).click();
    await preview.getByLabel("Adın").waitFor();
    assert.equal(await preview.getByLabel("Adın").inputValue(), "Korunan form " + device);
    assert.equal(await page.locator(".app.work-shell").evaluate(node => getComputedStyle(node).backgroundColor), "rgb(38, 38, 36)", "v6.40 koyu zemin #262624");
    await page.evaluate(() => GitmappAppearance.setPreference("light"));
    assert.equal(await page.locator(".app.work-shell").evaluate(node => getComputedStyle(node).backgroundColor), "rgb(250, 249, 245)", "v6.40 açık zemin #faf9f5");
    await checkCanva(page, false);
    await mode.getByRole("button", { name:"Sohbet", exact:true }).click();
    await checkCanva(page, true);
    if (output) await page.screenshot({path:path.join(output, device+"-chat.png")});
    await checkRestoreAndLaunch(page, width);
    // Switch the verified fixture identity in the same browser storage partition.
    await context.route("**/config.js", route => route.fulfill({ contentType: "application/javascript", body: fixture.replaceAll("qa-workspace","qa-second-user") }));
    await page.reload();
    await mode.getByRole("button", { name:"Sohbet", exact:true }).click();
    const secondPanel = await openToolbox(page);
    assert.equal(await secondPanel.getByRole("separator").getAttribute("aria-valuenow"),"320");
    await secondPanel.getByRole("button", {name:"Canva", exact:true}).click();
    assert.equal(await secondPanel.getByRole("button", {name:"Canva’da aç", exact:true}).count(), 0);
    await mode.getByRole("button", { name:"Çalışma", exact:true }).click();
    await page.getByRole("button", { name:"Yeni çalışma", exact:true }).first().click();
    await page.locator(".studio-start").waitFor();
    const emptyDraft = page.getByRole("textbox", { name:"Proje fikri", exact:true });
    await emptyDraft.fill("Yeni projenin taslağı");
    const emptyBag = await openToolbox(page);
    assert.equal(await emptyBag.getByRole("tab", {name:"Önizleme", exact:true}).isDisabled(), true);
    await emptyBag.getByRole("button", {name:"Canva", exact:true}).click();
    await emptyBag.getByRole("region", {name:"Canva", exact:true}).waitFor();
    await emptyBag.getByRole("button", {name:"Sohbete dön", exact:true}).click();
    await emptyBag.waitFor({state:"hidden"});
    assert.equal(await emptyDraft.inputValue(), "Yeni projenin taslağı");
    assert.deepEqual(errors, []);
    results.push({ device, width, height, passed: true, checks: ["tool-placements","panel-resize","pin-and-restore","mode-isolation","inline-canva","canva-project-import","canva-chat-attachment","account-isolation","navigation-space", "project-layout", "one-composer", "mode-transition", "chat-hidden-in-code", "chat-hidden-in-design", "fixed-navigation-slots","icon-only-targets","contextual-tools","design-toolbar-targets", "design-pan-available","preview-tools","draft-on-close","split-layout","resize-restore", "form-state", "document-identity", "draft", "no-overflow", "neutral-themes", "no-page-errors", "blank-studio-bag", "fixed-mode-controls", "device-switch-and-sizing"] });
    await context.close();
    console.log(device + ": " + results.at(-1).checks.length + " workspace checks passed");
  }
} finally {
  if (output) fs.writeFileSync(path.join(output, "workspace-results.json"), JSON.stringify(results, null, 2) + "\n");
  await browser.close();
}
