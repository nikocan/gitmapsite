// GIT8_CDN_DIR=/path/to/pinned-assets GIT8_CHROMIUM=/usr/bin/chromium node tools/acceptance/v6580.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = path.resolve(fileURLToPath(new URL("../../", import.meta.url)));
const vendor = process.env.GIT8_CDN_DIR;
const output = process.env.GIT8_SCREEN_DIR;
assert.ok(vendor, "Pinned React, ReactDOM and htm assets are required");
if (output) fs.mkdirSync(output, { recursive: true });
const origin = "http://127.0.0.1:8791";
const version = fs.readFileSync(path.join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', `const version="${version}"`);
const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });

try {
  for (const [device, width, height] of [["desktop", 1440, 900], ["tablet", 768, 1024], ["phone", 390, 844], ["small-phone", 320, 700]]) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce", colorScheme: "dark" });
    try {
      await context.route("**/*", async route => {
        const url = new URL(route.request().url());
        if (url.hostname === "unpkg.com") return route.fulfill({ path: path.join(vendor, path.basename(url.pathname)) });
        if (url.origin !== origin) return route.abort();
        if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: fixture });
        const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
        if (!file.startsWith(root + path.sep) || url.pathname === "/sw.js" || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
          return route.fulfill({ status: 404, body: "" });
        }
        return route.fulfill({ path: file });
      });

      const page = await context.newPage(), errors = [];
      page.on("pageerror", error => errors.push(error.message));
      page.setDefaultTimeout(10000);
      const shot = async state => {
        if (output) await page.screenshot({ path: path.join(output, device + "-" + state + ".png") });
      };
      const fit = async locator => {
        const overflow = await locator.evaluate(el => el.scrollWidth - el.clientWidth);
        assert.ok(overflow <= 1, `${device} ${new URL(page.url()).hash}: ${overflow}px overflow`);
      };
      const modes = page.getByRole("group", { name: "Çalışma modu", exact: true });

      await page.goto(origin + "/#baglantilar");
      await page.addStyleTag({ content: "#qa-controls{display:none}" });
      const view = page.locator(".main>.view-in");
      const connections = page.locator(".gm-connector-center");
      const nav = page.getByRole("navigation", { name: "Katalog bölümü" });
      const github = connections.getByRole("button", { name: "GitHub bağlantısını incele" });
      await github.waitFor();
      assert.equal(await nav.getByRole("button", { name: "Bağlantılar", exact: true }).getAttribute("aria-current"), "page");
      const [navBox, connectionBox] = await Promise.all([nav.boundingBox(), connections.boundingBox()]);
      assert.ok(navBox.y + navBox.height <= connectionBox.y, `${device}: catalogue navigation sits above the content`);
      await fit(view);
      if (width >= 1440) assert.ok((await github.boundingBox()).width >= 300);
      await shot("baglantilar");
      await github.click();
      await page.getByRole("dialog", { name: "GitHub" }).waitFor();
      await page.keyboard.press("Escape");
      assert.equal(await github.evaluate(button => button === document.activeElement), true);
      await nav.locator("summary").click();
      await nav.getByRole("button", { name: "Bağdaştırıcılar", exact: true }).waitFor();
      await page.keyboard.press("Escape");
      assert.equal(await nav.locator("details").getAttribute("open"), null);

      await nav.getByRole("button", { name: "Temalar", exact: true }).click();
      const theme = page.locator(".theme-catalog-card").first();
      await theme.locator(".tpl-web-shot").waitFor();
      assert.equal(await theme.locator(".tpl-phone-shot").count(), 0);
      if (width >= 1440) assert.ok((await theme.boundingBox()).width >= 450);
      await fit(view);
      await shot("temalar");
      await theme.getByRole("button", { name: "Temayı canlı dene" }).click();
      await page.getByRole("button", { name: "Önizlemeyi kapat", exact: true }).click();
      await page.evaluate(() => GitmappSpectrum.setTheme("light"));
      await shot("temalar-acik");
      await page.evaluate(() => GitmappSpectrum.setTheme("dark"));

      await modes.getByRole("button", { name: "Sohbet", exact: true }).click();
      const chat = page.getByRole("textbox", { name: "Asistana mesaj" });
      await chat.waitFor();
      const chatActions = page.locator(".cp-box .prompt-editor-actions");
      const model = chatActions.getByRole("button", { name: /^Dil modeli seç/ });
      const send = chatActions.getByRole("button", { name: "Gönder", exact: true });
      assert.ok(Math.abs((await model.boundingBox()).y - (await send.boundingBox()).y) <= 8);
      await fit(chatActions);
      await model.click();
      await page.getByRole("dialog", { name: "Dil modeli seç" }).waitFor();
      await page.keyboard.press("Escape");
      await chat.fill("Korunacak sohbet taslağı");
      assert.deepEqual(await send.evaluate(button => {
        const style = getComputedStyle(button);
        return [getComputedStyle(button, "::before").backgroundColor, style.borderRadius];
      }), ["rgb(181, 209, 255)", "50%"]);
      await shot("sohbet");
      const templateShortcut = page.getByRole("button", { name: /Bir şablonla başla/ });
      await templateShortcut.click();
      const chatGallery = page.getByRole("dialog", { name: "Stil ve şablon", exact: true });
      await chatGallery.getByRole("heading", { name: "Şablonlar", exact: true }).waitFor();
      await chatGallery.getByRole("button", { name: "Şablonları kapat" }).click();
      assert.equal(await chat.inputValue(), "Korunacak sohbet taslağı");

      await modes.getByRole("button", { name: "Çalışma", exact: true }).click();
      await page.evaluate(() => {
        const project = structuredClone(GM_WORKSPACE_QA.project);
        delete project.appId;
        project.draftId = "qa-workspace-design";
        project.msgs = [
          { role: "assistant", id: "plan-fixture", log: { kind: "plan", task: "Plan örneği" } },
          { role: "assistant", id: "done-fixture", log: { kind: "edit", task: "Tamamlanan örnek" } },
          { role: "assistant", id: "error-fixture", log: { kind: "edit", task: "Hatalı örnek", error: "Test" } },
          { role: "assistant", id: "waiting-fixture", log: { kind: "review", task: "Kontrol örneği", outcome: "needs_attention" } }
        ];
        dispatchEvent(new CustomEvent("gm:studio", { detail: { ...project, openWorkspace: true } }));
      });
      const pane = page.locator("#studio-workspace-pane");
      const tabs = pane.getByRole("tablist", { name: "Çalışma görünümleri" });
      await tabs.getByRole("tab", { name: "Araçlar", exact: true }).click();
      await pane.getByRole("button", { name: "Tasarım şablonları", exact: true }).click();
      const gallery = page.getByRole("dialog", { name: "Tasarım galerisi", exact: true });
      await gallery.waitFor();
      assert.equal(await gallery.getByLabel("Görsel çerçevesi").isVisible(), false);
      await gallery.locator(".gallery-appearance>summary").click();
      await gallery.getByLabel("Görsel çerçevesi").waitFor();
      await gallery.locator(".gallery-appearance>summary").click();
      await gallery.getByRole("button", { name: "Uygulama", exact: true }).click();
      await gallery.getByRole("button", { name: "Web sitesi", exact: true }).click();
      await gallery.getByLabel("Örnek konusu", { exact: true }).selectOption("");
      const example = gallery.getByRole("button", { name: "Mihenk Mimarlık şablonunu önizle" });
      await example.waitFor();
      const cover = await example.locator(".showcase-cover").boundingBox();
      if (width < 600) {
        const grid = await gallery.locator(".catalog-starter-grid").boundingBox();
        assert.ok(cover.width >= grid.width - 2 && cover.width >= width - 70);
      } else assert.ok(cover.width >= 340, `${device}: preview is too narrow (${cover.width})`);
      await fit(gallery.locator(".workspace-template-gallery"));
      await shot("galeri");
      await example.click();
      await page.getByRole("dialog", { name: "Mihenk Mimarlık · Şablon" }).waitFor();
      await page.getByRole("button", { name: "Önizlemeyi kapat", exact: true }).click();
      await gallery.getByRole("button", { name: "Galeriyi kapat" }).click();

      await tabs.getByRole("tab", { name: "Önizleme", exact: true }).click();
      const before = await pane.locator('iframe[title="Önizleme"]').elementHandle();
      assert.ok(before);
      assert.equal(await page.locator(".spectrum-canvas-caption").count(), 0);
      const edit = pane.getByRole("button", { name: "Metni düzenle", exact: true });
      await edit.click();
      assert.equal(await edit.getAttribute("aria-pressed"), "true");
      const control = await edit.evaluate(button => ({ shadow: getComputedStyle(button).boxShadow, after: getComputedStyle(button, "::after").content }));
      assert.deepEqual(control, { shadow: "none", after: "none" });
      await page.keyboard.press("Tab");
      await page.keyboard.press("Shift+Tab");
      assert.ok(await edit.evaluate(button => button.matches(":focus-visible") && getComputedStyle(button).outlineWidth === "2px"));
      await edit.click();
      await page.locator('#studio-workspace-pane summary[aria-label="Diğer görünümler ve araçlar"]').click();
      await page.locator("#studio-workspace-pane").getByRole("button", { name: "Proje alanı", exact: true }).click();
      const updates = pane.getByRole("list", { name: "Proje güncellemeleri" });
      for (const [state, label] of [["plan", "Plan hazır"], ["done", "Tamamlandı"], ["failed", "Hata"], ["waiting", "Kontrol bekliyor"]]) {
        await updates.locator('[data-work-state="' + state + '"]').getByText(label, { exact: true }).waitFor();
      }
      const colors = await updates.locator(".pu-state").evaluateAll(nodes => nodes.map(node => getComputedStyle(node).color));
      assert.equal(new Set(colors).size, 4);
      await shot("etkinlik");
      await tabs.getByRole("tab", { name: "Kod", exact: true }).click();
      await pane.locator(".studio-code-view").waitFor();
      await shot("kod");
      await tabs.getByRole("tab", { name: "Tasarımı düzenle" }).click();
      const editor = page.locator(".gin.prompt-editor:visible .prompt-editor-actions");
      const request = page.locator(".prompt-context:visible").getByRole("group", { name: "İstek türü" });
      await request.waitFor();
      await editor.getByRole("group", { name: "Dil modeli" }).getByRole("button", { name: /^Dil modeli seç/ }).waitFor();
      const compactRequest = request.getByRole("combobox", { name: "İstek türü", exact: true });
      const requestControl = await compactRequest.isVisible() ? compactRequest : request.getByRole("button", { name: "Sohbet", exact: true });
      assert.ok((await requestControl.boundingBox()).width >= 36);
      await fit(editor);
      await shot("tasarim");
      await tabs.getByRole("tab", { name: "Önizleme", exact: true }).click();
      assert.equal(await before.evaluate(node => node.isConnected), true);
      await fit(page.locator("html"));
      assert.deepEqual(errors, []);
      console.log(`${device}: catalogue, gallery, prompts, connections, code and canvas passed`);
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
