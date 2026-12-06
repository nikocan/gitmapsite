// GIT8_CDN_DIR=/absolute/pinned-vendor GIT8_CHROMIUM=/usr/bin/chromium node tools/acceptance/v6571.mjs
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = resolve(fileURLToPath(new URL("../../", import.meta.url)));
const origin = "http://127.0.0.1:8796";
const vendor = process.env.GIT8_CDN_DIR;
assert.ok(vendor, "Pinned React, ReactDOM and htm assets are required");
const version = readFileSync(join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = readFileSync(join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', `const version="${version}"`);

const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
try {
  for (const [width, height] of [[390, 844], [1280, 894], [1440, 900]]) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
    try {
      await context.route("**/*", async route => {
        const url = new URL(route.request().url());
        if (url.hostname === "unpkg.com") return route.fulfill({ path: join(vendor, basename(url.pathname)) });
        if (url.origin !== origin) return route.abort();
        if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: fixture });
        const file = resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
        if (!file.startsWith(root + sep) || !statSync(file, { throwIfNoEntry: false })?.isFile()) return route.fulfill({ status: 404, body: "" });
        return route.fulfill({ path: file });
      });
      const page = await context.newPage(), errors = [];
      page.on("pageerror", error => errors.push(error.message));
      page.setDefaultTimeout(10000);
      await page.goto(origin + "/?show=forma#studio");
      await page.addStyleTag({ content: "#qa-controls{display:none}" });
      const input = page.locator("textarea.gta:visible").first();
      const composer = page.getByRole("group", { name: "İstek türü", exact: true });
      const mode = name => composer.getByRole("button", { name, exact: true });
      const pane = page.locator("#studio-workspace-pane");

      const compactMode = composer.getByRole("combobox", { name: "İstek türü" });
      if(width <= 820) {
        await page.locator('.studio-phone-mode summary[aria-label^="İstek türü"]').click();
        await mode("Sohbet").click();
      } else if(await compactMode.isVisible()) await compactMode.selectOption("chat");
      else await mode("Sohbet").click();
      await input.fill("Başlığı değiştir.");
      await page.getByRole("button", { name: "Çalışma alanı", exact: true }).click();
      await pane.getByRole("tab", { name: "Tasarımı düzenle" }).click();
      const grow = pane.locator(".studio-pane-grow:visible");
      if(width>=821 && await grow.count()) await grow.click();
      const editor = page.locator(".design-composer .prompt-editor");
      const row = page.locator(width <= 820 ? ".design-composer .studio-phone-mode" : ".design-prompt-row");
      await editor.waitFor();
      assert.equal(await page.locator(".spectrum-canvas-caption").count(), 0);
      assert.equal(await row.getByText("Sohbet ve çalışma").count(), 0);
      assert.equal(await input.inputValue(), "Başlığı değiştir.");
      const [box, line, send, field] = await Promise.all([editor.boundingBox(), row.boundingBox(), editor.locator(".gsend").boundingBox(), input.boundingBox()]);
      assert.ok(box.height <= 68 && line.height <= 44);
      assert.ok(field.x + field.width <= send.x && field.width > 80);
      assert.equal(errors.length, 0, errors.join("\n"));
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
