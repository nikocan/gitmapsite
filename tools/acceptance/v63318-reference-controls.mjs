// Actual application, pinned local browser assets, and a local-only API fixture.
// GIT8_CHROMIUM=/path/to/chromium GIT8_CDN_DIR=/path/to/vendor node tools/acceptance/v63318-reference-controls.mjs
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
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', `const version="${version}"`)
  .replace(',"studio:qa-workspace":project', "")
  .replace('id:"Önizleme",name:"Önizleme"', 'id:"gpt-6.2-sol-health",name:"GPT 6.2 Sol"');
const output = process.env.GIT8_FOCUS_SCREEN_DIR;
if (output) fs.mkdirSync(output, { recursive: true });
const cases = [
  ["desktop", 1440, 900, "dark"], ["ipad", 1194, 702, "dark"],
  ["tablet", 834, 1194, "dark"], ["phone", 390, 844, "dark"],
  ["small-phone", 320, 740, "dark"], ["ipad-light", 1194, 702, "light"],
  ["phone-light", 390, 844, "light"]
].filter(([name]) => !process.env.GIT8_CASES || process.env.GIT8_CASES.split(",").includes(name));
const report = { version, passed: [], failures: [] };
const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
const settle = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
// v6.116: durum değişikliğini anında değil, gerçekleşene kadar bekle (CI yükünde yarış koşulu olmasın).
const until = async (page, fn, msg, ms = 6000) => {
  const t0 = Date.now(); let last;
  while (Date.now() - t0 < ms) { try { last = await fn(); if (last === true) return; } catch (e) { last = e.message; } await page.waitForTimeout(40); }
  throw new Error(`${msg} (son durum: ${JSON.stringify(last)})`);
};
try {
  for (const [name, width, height, appearance] of cases) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, colorScheme: "dark", reducedMotion: "reduce" });
    const errors = [];
    await context.addInitScript(appearance => {
      if (window !== window.top) return;
      localStorage.setItem("gms_workspaceAppearance", JSON.stringify(appearance));
      localStorage.setItem("gms_workspaceAppearanceVersion", "3");
    }, appearance);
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
    page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(10000);
    const shot = async label => { if (output) await page.screenshot({ path: path.join(output, `${name}-${label}.png`) }); };
    const inside = (box, label) => assert.ok(box && box.x >= -1 && box.y >= -1 && box.x + box.width <= width + 1 && box.y + box.height <= (page.viewportSize().height + 1), `${name}: ${label} outside viewport: ${JSON.stringify(box)}`);
    const noOverflow = async label => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${name}: ${label} horizontal page overflow`);
    // v6.115: üstteki Sohbet/Çalışma seçicisi kaldırıldı; mod, uygulamanın tek kapısı olan gm:workspace-mode olayıyla değişir.
    const mode = id => ({ click: async () => { await page.evaluate(m => dispatchEvent(new CustomEvent("gm:workspace-mode", { detail: { mode: m } })), id); await settle(page); } });
    async function inspectEditor(editor, label) {
      await editor.waitFor({ state: "visible" });
      const field = editor.locator("textarea").first();
      await field.fill("");
      await settle(page);
      const empty = await editor.boundingBox();
      await field.focus();
      await settle(page);
      const focused = await editor.boundingBox();
      assert.ok(Math.abs(empty.height - focused.height) <= 1, `${name}: ${label} grows on focus`);
      await field.fill("Korunacak Türkçe taslak: İstanbul, çığ, ş, ı, ö, ü.");
      const short = await field.boundingBox();
      await field.fill("Uzun taslak ve Türkçe karakterler.\n".repeat(24));
      await settle(page);
      const long = await field.boundingBox();
      assert.ok(long.height > short.height && long.height <= 170, /* v6.115: giriş kutusu en çok 7 satır (168 px) büyür */ `${name}: ${label} text growth is unbounded (${short.height} → ${long.height})`);
      assert.ok(await field.evaluate(el => el.scrollHeight > el.clientHeight && getComputedStyle(el).overflowY === "auto"), `${name}: ${label} long text cannot scroll`);
      await field.fill("Korunacak taslak");
      await settle(page);
      const detail = await editor.evaluate(el => ({
        font: [getComputedStyle(el.querySelector("textarea")).fontSize, getComputedStyle(el.querySelector("textarea")).fontWeight],
        modelsInside: el.querySelectorAll(".model-choice-button,.compact-model-choice,.composer-mode").length,
        controls: [...el.querySelectorAll(".prompt-editor-actions button,.prompt-editor-actions summary")].filter(e => e.getBoundingClientRect().width && e.getBoundingClientRect().height).map(e => {
          const r = e.getBoundingClientRect(); return { name: e.getAttribute("aria-label") || e.title, width: r.width, height: r.height, x: r.x, right: r.right };
        })
      }));
      assert.deepEqual(detail.font, ["16px", "400"], `${name}: ${label} writing font`);
      // v6.115: model ve çalışma modu seçimi v6.33'ten beri bilerek giriş kutusunun alt çubuğunda; dokunma hedefi anayasadaki ≥ 36 px.
      for (const b of detail.controls) assert.ok(b.name && b.width >= 36 && b.height >= 36 && b.x >= 0 && b.right <= width + 1, `${name}: ${label} primary target ${JSON.stringify(b)}`);
      await noOverflow(label);
      return field;
    }
    async function inspectMenu(editor, label) {
      const menu = editor.locator("details.attachment-menu").first();
      const trigger = menu.locator("summary").first();
      await trigger.focus();
      await trigger.press("ArrowDown");
      // Yalnız bu düzenleyicinin menüsü izlenir (sayfada gizli başka menüler de olabilir)
      await until(page, () => menu.evaluate(el => el.open), `${name}: ${label} menu did not open`);
      const popup = menu.locator(":scope > div");
      await popup.waitFor({ state: "visible" });
      await settle(page);
      inside(await popup.boundingBox(), label + " menu");
      await until(page, async () => (await trigger.getAttribute("aria-expanded")) === "true", `${name}: ${label} aria-expanded true`);
      assert.ok(await popup.evaluate(el => el.contains(document.activeElement)), `${name}: ${label} keyboard open did not focus options`);
      const first = popup.locator("button:not(:disabled)").first();
      const last = popup.locator("button:not(:disabled)").last();
      await page.keyboard.press("End");
      assert.ok(await last.evaluate(el => document.activeElement === el), `${name}: ${label} End key`);
      await page.keyboard.press("Home");
      assert.ok(await first.evaluate(el => document.activeElement === el), `${name}: ${label} Home key`);
      for (const button of await popup.locator("button:visible").all()) {
        const b = await button.boundingBox();
        assert.ok(b.width >= 36 && b.height >= 36, `${name}: ${label} menu target ${JSON.stringify(b)}`);
      }
      await shot(label + "-menu");
      await page.keyboard.press("Escape");
      await until(page, () => menu.evaluate(el => !el.open), `${name}: ${label} Escape did not close`);
      await until(page, async () => (await trigger.getAttribute("aria-expanded")) === "false", `${name}: ${label} aria-expanded false`);
      assert.ok(await trigger.evaluate(el => document.activeElement === el), `${name}: ${label} Escape did not restore focus`);
      await trigger.click();
      await popup.waitFor({ state: "visible" });
      // The menu may legitimately cover the textarea above its + anchor.
      // Click the viewport edge, which is outside the bounded popup.
      await page.mouse.click(width - 2, 2);
      await until(page, () => menu.evaluate(el => !el.open), `${name}: ${label} outside click did not close`);
    }
    try {
      await page.goto(origin + "/#studio");
      await page.locator(".work-bar").waitFor();
      await page.addStyleTag({ content: "#qa-controls{display:none!important}" });
      await until(page, async () => (await page.locator("html").getAttribute("data-appearance")) === appearance, `${name}: appearance ${appearance}`);
      assert.equal(await page.locator(".work-bar .workspace-sections").count(), 0, `${name}: üst mod seçicisi kaldırılmış olmalı`);
      for (const button of await page.locator(".work-bar button:visible").all()) {
        const b = await button.boundingBox(); inside(b, "work bar button");
        assert.ok(b.width >= 36 && b.height >= 36, `${name}: work bar target ${JSON.stringify(b)}`);
      }
      await mode("code").click();
      const startEditor = page.locator(".studio-start:visible .prompt-editor").first();
      const startInput = await inspectEditor(startEditor, "start");
      await inspectMenu(startEditor, "start");
      await until(page, async () => (await startInput.inputValue()) === "Korunacak taslak", `${name}: start draft kept`);
      await shot("work");
      await page.evaluate(() => dispatchEvent(new CustomEvent("gm:studio", { detail: { ...GM_WORKSPACE_QA.project, openWorkspace: false } })));
      const workEditor = page.locator("form.prompt-shell:visible .prompt-editor").first();
      const workInput = await inspectEditor(workEditor, "project");
      // v6.116: masaüstünde model düğmesi giriş kutusunun alt çubuğunda; telefonda bilerek "Ekler ve araçlar" (+) menüsünde.
      const modelInBar = page.locator("form.prompt-shell:visible").getByRole("button", { name: /^Dil modeli seç/ }).first();
      const openModel = async () => {
        if (await modelInBar.isVisible().catch(() => false)) return modelInBar.click();
        await page.locator("form.prompt-shell:visible").getByRole("button", { name: "Ekler ve araçlar" }).first().click().catch(async () => {
          await page.locator("form.prompt-shell:visible details.attachment-menu > summary").first().click();
        });
        await page.getByRole("menuitem", { name: "Dil modeli seç" }).or(page.getByRole("button", { name: "Dil modeli seç", exact: true })).first().click();
      };
      const model = { click: openModel, evaluate: (fn) => modelInBar.isVisible().then((v) => v ? modelInBar.evaluate(fn) : true), getAttribute: (n) => modelInBar.getAttribute(n) };
      await model.click();
      const dialog = page.getByRole("dialog", { name: "Dil modeli seç", exact: true });
      await dialog.waitFor(); inside(await dialog.boundingBox(), "model dialog");
      await page.keyboard.press("Escape");
      assert.ok(await model.evaluate(el => document.activeElement === el), `${name}: model focus not restored`);
      await model.click();
      await dialog.locator('button[title="gpt-6.2-sol-health"]').click();
      if (await modelInBar.isVisible().catch(() => false)) assert.match(await model.getAttribute("aria-label"), /gpt-6.2-sol-health/);
      await until(page, async () => (await workInput.inputValue()) === "Korunacak taslak", `${name}: project draft kept`);
      await page.evaluate(() => dispatchEvent(new CustomEvent("gm:studio", { detail: { ...GM_WORKSPACE_QA.project, openWorkspace: true } })));
      const iframe = page.locator('#studio-output iframe[title="Önizleme"]');
      await iframe.waitFor();
      const handle = await iframe.elementHandle(), preview = await handle.contentFrame();
      await preview.getByLabel("Adın").fill("Korunan önizleme");
      await preview.evaluate(() => { window.__referenceState = "same-document"; });
      await mode("design").click();
      await page.locator(".studio-scene:visible").waitFor();
      await noOverflow("design"); await shot("design");
      await mode("code").click();
      assert.ok(await handle.evaluate(el => el.isConnected), `${name}: preview iframe was remounted`);
      assert.equal(await preview.evaluate(() => window.__referenceState), "same-document");
      assert.equal(await preview.getByLabel("Adın").inputValue(), "Korunan önizleme");
      await mode("chat").click();
      const chatEditor = page.locator(".cp-box.prompt-editor:visible");
      const chatInput = await inspectEditor(chatEditor, "chat");
      await inspectMenu(chatEditor, "chat");
      const chatModel = chatEditor.getByRole("button", { name: /^Dil modeli seç/ }).first();
      assert.match(await chatModel.getAttribute("aria-label"), /gpt-6.2-sol-health/);
      await mode("code").click();
      await workInput.waitFor({ state: "visible" });
      await mode("chat").click();
      await until(page, async () => (await chatInput.inputValue()) === "Korunacak taslak", `${name}: mode switch lost chat draft`);
      await shot("chat");
      if (name === "phone" || name === "small-phone") {
        await page.setViewportSize({ width, height: 375 });
        await chatInput.fill("Klavye görünürken uzun taslak.\n".repeat(20));
        await settle(page);
        assert.ok((await chatInput.boundingBox()).height <= 91, `${name}: short keyboard viewport text cap`);
        await inspectMenu(chatEditor, "keyboard");
        await noOverflow("keyboard"); await shot("keyboard");
        await page.setViewportSize({ width, height });
      }
      if (name === "desktop") {
        const previewColor = await preview.evaluate(() => getComputedStyle(document.body).backgroundColor);
        await page.evaluate(() => GitmappAppearance.setPreference("system"));
        await page.emulateMedia({ colorScheme: "light" });
        await page.waitForFunction(() => document.documentElement.dataset.appearance === "light", null, { timeout: 15000 });
        assert.equal(await preview.evaluate(() => getComputedStyle(document.body).backgroundColor), previewColor, "Shell theme changed generated content");
        await page.emulateMedia({ colorScheme: "dark" });
        await page.waitForFunction(() => document.documentElement.dataset.appearance === "dark", null, { timeout: 15000 });
        await until(page, async () => (await chatInput.inputValue()) === "Korunacak taslak", `${name}: chat draft after theme`);
      }
      await noOverflow("final");
      assert.deepEqual(errors, []);
      report.passed.push(name);
      console.log(name + " passed");
    } catch (error) {
      report.failures.push({ name, error: error.stack, pageErrors: errors });
      await shot("failure");
      console.error(name + ": " + error.message.split("\n")[0]);
    } finally { await context.close(); }
    if (output) fs.writeFileSync(path.join(output, "report.json"), JSON.stringify(report, null, 2));
  }
} finally { await browser.close(); }
console.log(JSON.stringify({ ...report, failures: report.failures.map(({ name, error, pageErrors }) => ({ name, error: error.split("\n")[0], pageErrors })) }, null, 2));
assert.equal(report.failures.length, 0, "Reference controls acceptance failed; inspect the report and screenshots.");
