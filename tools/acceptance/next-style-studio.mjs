import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const vendor = process.env.GIT8_CDN_DIR;
const output = process.env.GIT8_SCREEN_DIR;
if (!vendor) throw new Error("GIT8_CDN_DIR is required");
if (output) fs.mkdirSync(output, { recursive: true });

const origin = "http://127.0.0.1:8791";
const version = fs.readFileSync(path.join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', `const version="${version}"`)
  .replace('"studio:qa-workspace":project', '"studio:qa-workspace":null');
const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });

try {
  for (const [width, height, mobile] of [[320, 740, true], [390, 844, true], [768, 1024, false], [1024, 900, false], [1440, 1000, false]]) {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, colorScheme: "light", reducedMotion: "reduce" });
    let account = "qa-workspace";
    await context.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.hostname === "unpkg.com") return route.fulfill({ path: path.join(vendor, path.basename(url.pathname)) });
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/config.js") return route.fulfill({
        contentType: "application/javascript",
        body: account === "qa-workspace" ? fixture : fixture.replaceAll("qa-workspace", account),
      });
      const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
      return file.startsWith(root) && url.pathname !== "/sw.js" && fs.statSync(file, { throwIfNoEntry: false })?.isFile()
        ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: "" });
    });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(origin + "/#temalar");
    await page.addStyleTag({ content: "#qa-controls{display:none}" });
    const studio = page.getByRole("region", { name: "Stil Stüdyosu" });
    await studio.waitFor();
    const fit = async () => {
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, width + " document overflow");
      assert.ok(await studio.evaluate(element => element.scrollWidth <= element.clientWidth + 1), width + " studio overflow");
    };
    await fit();
    assert.equal(await studio.getByRole("button", { name: "Temayı taslağa uygula" }).count(), 0);
    const character = studio.getByLabel("Tasarım karakteri");
    assert.equal(await character.locator("option").count(), 15);
    const preview = studio.locator(".next-style-preview");
    const color = () => preview.evaluate(element => getComputedStyle(element).backgroundColor);
    const shell = () => page.locator("html").getAttribute("data-appearance");
    const initialShell = await shell();
    const initialColor = await color();
    await page.emulateMedia({ colorScheme: "dark" });
    await page.waitForFunction(() => document.querySelector(".next-style-preview")?.style.colorScheme === "dark");
    assert.notEqual(await color(), initialColor);
    const systemShell = await shell();
    await studio.getByRole("button", { name: "Açık", exact: true }).click();
    assert.equal(await color(), initialColor);
    assert.equal(await shell(), systemShell);
    await page.emulateMedia({ colorScheme: "light" });
    await page.waitForFunction(expected => document.documentElement.getAttribute("data-appearance") === expected, initialShell);

    await preview.getByRole("button", { name: "13.30" }).click();
    await character.selectOption("liquid-glass");
    assert.equal(await preview.getAttribute("data-finish"), "glass");
    assert.equal(await preview.getByRole("button", { name: "13.30" }).getAttribute("aria-pressed"), "true");
    await preview.getByRole("button", { name: "Yer ayır" }).click();
    await preview.getByRole("status").filter({ hasText: "13.30 için örnek seçim tamamlandı." }).waitFor();
    await preview.getByRole("button", { name: "Atölyeyi favorilere ekle" }).click();
    assert.equal(await preview.getByRole("button", { name: "Atölyeyi favorilere ekle" }).getAttribute("aria-pressed"), "true");
    assert.ok(await preview.getByRole("button", { name: "Yer ayır" }).evaluate(button =>
      getComputedStyle(button).transitionDuration.split(",").every(value => Number.parseFloat(value) < 0.001)));
    await studio.getByRole("button", { name: "Koyu", exact: true }).click();
    assert.equal(await shell(), initialShell);
    await fit();
    if (output) {
      await studio.evaluate(panel => panel.scrollIntoView({ block: "start" }));
      await page.screenshot({ path: path.join(output, "stil-studyosu-" + width + ".jpg"), type: "jpeg", quality: 86, animations: "disabled" });
    }

    if (width === 390 || width === 1440) {
      await studio.getByText("Karakterleri birleştir", { exact: true }).click();
      await studio.getByLabel("Kaynak karakter").selectOption("editorial-luxury");
      await studio.getByRole("button", { name: "Biçimi al" }).click();
      assert.equal(await preview.getAttribute("data-layout"), "stack");
      assert.match(await preview.evaluate(element => getComputedStyle(element).fontFamily), /Georgia/);
      await studio.getByRole("button", { name: "Paleti al" }).click();
      assert.equal(await color(), "rgb(36, 25, 28)");
      await studio.getByLabel("Kaynak karakter").selectOption("neo-brutalism");
      await studio.getByRole("button", { name: "Hareketi al" }).click();
      assert.equal(await preview.evaluate(element => element.style.getPropertyValue("--next-project-duration")), "0ms");
      assert.match(await preview.evaluate(element => getComputedStyle(element).fontFamily), /Georgia/);
      await studio.getByLabel("Arka plan rengi", { exact: true }).fill("#301244");
      await studio.getByLabel("Metin rengi", { exact: true }).fill("#301244");
      await studio.getByRole("status").filter({ hasText: "4.5:1 metin kontrastı" }).waitFor();
      await studio.getByLabel("Metin rengi", { exact: true }).fill("#f4d5ff");
      await studio.getByText("Tipografi, yüzey ve hareket", { exact: true }).click();
      await studio.getByLabel("Yazı tipi", { exact: true }).selectOption("mono");
      assert.match(await preview.evaluate(element => getComputedStyle(element).fontFamily), /monospace/);
      await studio.getByLabel("Birincil düğme").selectOption("icon");
      assert.equal(await preview.getByRole("button", { name: "Yer ayır" }).innerText(), "");
      await studio.getByLabel("Özel tema adı").fill("Akşam atölyesi");
      await studio.getByRole("button", { name: "Bu cihazda kaydet" }).click();
      await studio.getByText("Özel teman bu cihazda kaydedildi.").waitFor();
      await page.reload();
      await studio.waitFor();
      await page.waitForFunction(() => document.querySelector(".next-style select")?.value === "custom");
      assert.equal(await studio.getByLabel("Özel tema adı").inputValue(), "Akşam atölyesi");
      assert.equal(await color(), "rgb(48, 18, 68)");
      const downloadEvent = page.waitForEvent("download");
      await studio.getByRole("button", { name: "CSS indir" }).click();
      const download = await downloadEvent;
      assert.equal(download.suggestedFilename(), "gitmapp-proje-temasi.css");
      assert.match(fs.readFileSync(await download.path(), "utf8"), /--next-project-background: #301244/);

      account = "qa-alternate";
      await page.reload();
      await page.waitForFunction(() => document.querySelector(".next-style select")?.value === "aurora");
      assert.equal(await studio.getByLabel("Özel tema adı").inputValue(), "");
      account = "qa-workspace";
      await page.reload();
      await page.waitForFunction(() => document.querySelector(".next-style select")?.value === "custom");
      await studio.getByRole("button", { name: "Stüdyo’da istek hazırla" }).click();
      await page.waitForURL(/#studio$/);
      await page.waitForFunction(() => document.querySelector("textarea.gta")?.value.includes("--next-project-background: #301244"));
      assert.equal(await page.evaluate(() => GM_WORKSPACE_QA.requests.filter(request =>
        request.method === "POST" && request.path.startsWith("/api/ai/")).length), 0);

      await page.evaluate(() => { location.hash = "ui-kitler"; });
      const forma = page.locator("article.kit-catalog-card").filter({ has: page.getByRole("heading", { name: "Forma Mağaza" }) });
      await forma.getByRole("button", { name: "Stüdyo’da aç" }).click();
      const draft = () => page.evaluate(() => JSON.parse(localStorage.getItem("gms_studio:qa-workspace")));
      await page.waitForFunction(() => JSON.parse(localStorage.getItem("gms_studio:qa-workspace"))?.html.includes("Özgün e-ticaret UI kiti"));
      const original = await draft();
      assert.match(original.html, /<\/script><\/body><\/html>\s*$/);
      await page.evaluate(() => { location.hash = "temalar"; });
      const target = studio.locator(".next-style-target");
      await target.getByText("Forma Mağaza", { exact: true }).waitFor();
      await target.getByRole("button", { name: "Temayı taslağa uygula" }).click();
      await page.waitForURL(/#studio$/);
      if (width <= 820) {
        await page.locator('summary[aria-label="Önizleme cihazı"]').click();
        await page.getByRole("button", { name: mobile ? "Telefon" : "Masaüstü", exact: true }).click();
      } else {
        await page.getByRole("button", { name: "Masaüstü görünümü", exact: true }).click();
      }
      const iframe = page.locator('iframe[title="Önizleme"]');
      const app = iframe.contentFrame();
      const clickPreview = async button => {
        if (mobile) return button.click();
        // Playwright reports unscaled child bounds for the CSS-zoomed desktop iframe.
        await button.waitFor();
        const point = await button.evaluate(element => {
          element.scrollIntoView({ block: "nearest", inline: "nearest" });
          const bounds = element.getBoundingClientRect();
          const x = bounds.x + bounds.width / 2;
          const y = bounds.y + bounds.height / 2;
          return { x: x / innerWidth, y: y / innerHeight, reachable: element.contains(document.elementFromPoint(x, y)) };
        });
        assert.ok(point.reachable);
        const bounds = await iframe.boundingBox();
        await page.mouse.click(bounds.x + bounds.width * point.x, bounds.y + bounds.height * point.y);
      };
      await app.getByRole("heading", { name: "Forma", exact: true }).waitFor();
      assert.equal(await app.locator("html").evaluate(element => getComputedStyle(element).backgroundColor), "rgb(48, 18, 68)");
      assert.doesNotMatch(await app.locator("body").innerText(), /<\s*\/body>/i);
      const styled = await draft();
      assert.equal(styled.draftId, original.draftId);
      assert.deepEqual(styled.msgs, original.msgs);
      assert.match(styled.html, /<style data-gm-next-project-theme>/);
      if (output) await page.screenshot({ path: path.join(output, "forma-tema-" + width + ".jpg"), type: "jpeg", quality: 86, animations: "disabled" });
      await clickPreview(app.getByRole("article").filter({ has: app.getByRole("heading", { name: "Vera Deri Çanta" }) })
        .getByRole("button", { name: "İncele", exact: true }));
      await clickPreview(app.getByRole("button", { name: "Sepete ekle" }));
      await clickPreview(app.locator("header").getByRole("button", { name: /^Sepet/ }));
      await clickPreview(app.getByRole("button", { name: "Teslimata geç" }));
      await clickPreview(app.getByRole("button", { name: "Deneme siparişini tamamla" }));
      await app.getByRole("heading", { name: "Deneme siparişi alındı." }).waitFor();
      const templateStorage = "gitmapp-" + original.draftId;
      const storedOrder = () => app.locator("html").evaluate((_, key) => JSON.parse(localStorage.getItem(key))?.order, templateStorage);
      assert.equal(await storedOrder(), 1);
      await page.evaluate(() => { location.hash = "temalar"; });
      await target.getByRole("button", { name: "Uygulanan temayı kaldır" }).waitFor();
      await page.reload();
      await page.addStyleTag({ content: "#qa-controls{display:none}" });
      await target.getByRole("button", { name: "Uygulanan temayı kaldır" }).click();
      await page.waitForURL(/#studio$/);
      await page.waitForFunction(source => JSON.parse(localStorage.getItem("gms_studio:qa-workspace"))?.html === source, original.html);
      await app.getByRole("heading", { name: "Gündelik tasarım." }).waitFor();
      assert.equal(await storedOrder(), 1);
      assert.equal((await draft()).draftId, original.draftId);
      assert.equal(await page.evaluate(() => GM_WORKSPACE_QA.requests.filter(request =>
        request.method === "POST" && request.path.startsWith("/api/ai/")).length), 0);
    }
    assert.deepEqual(errors, []);
    console.log(width + "px: stil önizlemesi, örnek akış, tema izolasyonu ve taşma geçti");
    await context.close();
  }
} finally {
  await browser.close();
}
