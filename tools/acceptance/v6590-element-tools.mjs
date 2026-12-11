// GIT8_CDN_DIR=/path/to/pinned-vendor GIT8_CHROMIUM=/path/to/chromium node tools/acceptance/v6590-element-tools.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const vendor = process.env.GIT8_CDN_DIR;
const output = process.env.GIT8_FOCUS_SCREEN_DIR;
assert.ok(vendor, "GIT8_CDN_DIR is required");
if (output) fs.mkdirSync(output, { recursive: true });
const origin = "http://127.0.0.1:8791";
const version = fs.readFileSync(path.join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', `const version="${version}"`)
  .replace('"studio:qa-workspace":project', '"studio:qa-workspace":null');
const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
const devices = [["desktop", 1440, 1000, false, "no-preference"], ["tablet", 768, 1024, true, "reduce"], ["phone", 390, 844, true, "reduce"]];

try {
  for (const [label, width, height, hasTouch, reducedMotion] of devices) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch, reducedMotion });
    await context.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.hostname === "unpkg.com") return route.fulfill({ path: path.join(vendor, path.basename(url.pathname)) });
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: fixture });
      const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
      if (!file.startsWith(root) || url.pathname === "/sw.js" || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
        return route.fulfill({ status: 404, body: "" });
      }
      return route.fulfill({ path: file });
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(9000);
    await page.goto(origin + "/#studio");
    await page.addStyleTag({ content: "#qa-controls{display:none}" });
    await page.locator(".app").waitFor();
    await page.evaluate(() => {
      const project = structuredClone(GM_WORKSPACE_QA.project);
      const photo = project.media[0].url;
      project.title = "Mihenk mimari denemesi";
      project.html = `<!doctype html><html lang="tr"><head><meta name="viewport" content="width=device-width,initial-scale=1">
        <style>*{box-sizing:border-box}body{margin:0;padding:16px;background:#f4efe5;color:#3a271d;font:16px system-ui}
        img{display:block;width:100%;height:110px;object-fit:cover}form{display:grid;gap:8px}button,input{min-height:38px}</style></head>
        <body><main><img id="hero" src="${photo}" alt="Mimarlık stüdyosu"><h1 id="title">İyi bir mekân</h1>
        <section id="services" aria-label="Hizmetler"><h2>Portföy ve hizmetler</h2><p>İç mekân tasarımı</p></section>
        <form aria-label="Proje talebi"><label for="mail">E-posta</label><input id="mail"><button id="cta" type="button">Görüşme iste</button></form>
        </main><script>window.stamp=Math.random()</script></body></html>`;
      dispatchEvent(new CustomEvent("gm:studio", { detail: project }));
    });
    try {
      await page.waitForFunction(() => window.__gmStudio?.baslik === "Mihenk mimari denemesi");
    } catch (error) {
      console.error(await page.evaluate(() => ({ url: location.href, body: document.body.innerText.slice(0, 600) })), errors);
      throw error;
    }
    await page.evaluate(() => window.__gmStudio.openView("preview"));
    const iframe = page.locator('iframe[title="Önizleme"]');
    await iframe.waitFor();
    const frame = await (await iframe.elementHandle()).contentFrame();
    const hero = frame.locator("#hero"), field = frame.locator("#mail");
    await field.fill("taslak@example.test");
    const stamp = await frame.evaluate(() => window.stamp);
    const computed = (node, key) => node.evaluate((element, property) => getComputedStyle(element)[property], key);
    const waitStyle = (canvas, selector, key, value) => canvas.waitForFunction(
      ({selector, key, value}) => getComputedStyle(document.querySelector(selector))[key] === value, {selector, key, value});
    const tool = page.getByRole("toolbar", { name: "Önizleme araçları" }).getByRole("button", { name: "Öğe seç", exact: true });
    await tool.click();
    const panel = page.getByRole("dialog", { name: /^Öğe denetçisi/ });
    if (!hasTouch) { await hero.hover(); await page.waitForTimeout(400); assert.equal(await panel.count(), 0, "hover only outlines"); }
    if (hasTouch) await hero.tap(); else await hero.click();
    await panel.waitFor();
    assert.match(await panel.locator(".et-title").innerText(), /Görsel/);
    assert.equal(await computed(hero, "filter"), "none");

    await panel.getByRole("tab", { name: "Efekt" }).click();
    const gray = panel.getByRole("button", { name: "Siyah beyaz", exact: true });
    if (!hasTouch) {
      await gray.hover();
      await waitStyle(frame, "#hero", "filter", "grayscale(1)");
      assert.equal(await gray.getAttribute("aria-pressed"), "false");
      await page.mouse.move(2, 2);
      await waitStyle(frame, "#hero", "filter", "none");
    }
    await gray.click();
    await waitStyle(frame, "#hero", "filter", "grayscale(1)");
    assert.equal(await gray.getAttribute("aria-pressed"), "true");
    assert.equal(await frame.evaluate(() => window.stamp), stamp);
    assert.equal(await field.inputValue(), "taslak@example.test");

    const position = await panel.boundingBox();
    if (width >= 720) {
      if (label === "desktop") {
        const head = await panel.locator(".et-title").boundingBox();
        await page.mouse.move(head.x + 20, head.y + 8);
        await page.mouse.down();
        await page.mouse.move(head.x > 520 ? head.x - 240 : head.x + 120, head.y + 48, { steps: 6 });
        await page.mouse.up();
        // Boyutlandır: sağ alt köşe
        const box = await panel.boundingBox();
        await page.mouse.move(box.x + box.width - 6, box.y + box.height - 6);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width + 50, box.y + box.height - 40, { steps: 5 });
        await page.mouse.up();
        const resized = await panel.boundingBox();
        assert.ok(resized.width > box.width + 30, "panel resizes from the corner " + JSON.stringify([box, resized, await panel.evaluate(p => [p.getAttribute("style"), p.dataset.mode, localStorage.getItem("gm.elementPanel.v2")])]));
      } else {
        await panel.getByRole("button", { name: "Paneli taşı" }).focus();
        await page.keyboard.press("ArrowUp");
        await page.keyboard.press("ArrowUp");
      }
      const nextPosition = await panel.boundingBox();
      assert.notDeepEqual([nextPosition.x, nextPosition.y], [position.x, position.y]);
      assert.ok(nextPosition.x >= 0 && nextPosition.x + nextPosition.width <= width + 1);
    } else {
      assert.ok(Math.abs(position.y + position.height - (height - 8)) < 3, "phone panel is a bottom sheet");
      assert.ok(position.x >= 0 && position.x + position.width <= width + 1);
    }

    await panel.getByRole("tab", { name: "Hareket" }).click();
    const rise = panel.getByRole("button", { name: "Yukarı süzül", exact: true });
    await rise.click();
    await waitStyle(frame, "#hero", "animationName", reducedMotion === "reduce" ? "none" : "gitmapp-design-in-0");
    assert.equal(await rise.getAttribute("aria-pressed"), "true");
    if (output) await page.screenshot({ path: path.join(output, label + "-element-tools.png") });

    await panel.getByRole("button", { name: "Tüm özellikler", exact: true }).click();
    const canvasNode = page.locator('iframe[title="Tasarım tuvali"]');
    await canvasNode.waitFor();
    const canvas = await (await canvasNode.elementHandle()).contentFrame();
    await waitStyle(canvas, "#hero", "filter", "grayscale(1)");
    assert.match(await page.locator(".ds-target").innerText(), /Mimarlık stüdyosu/);
    const heading = canvas.locator("#title");
    if (hasTouch) await heading.tap(); else await heading.click();
    await panel.waitFor();
    assert.match(await panel.locator(".et-title").innerText(), /Metin/);
    await panel.getByRole("tab", { name: "Stil" }).click();
    await panel.getByRole("button", { name: "Orta", exact: true }).click();
    await waitStyle(canvas, "#title", "textAlign", "center");
    await panel.getByRole("button", { name: "Öğe denetçisini kapat" }).click();
    await page.getByRole("button", { name: "Taslağa kaydet" }).click();
    await waitStyle(frame, "#title", "textAlign", "center");
    assert.equal(await field.inputValue(), "taslak@example.test");
    assert.equal(await frame.evaluate(() => window.stamp), stamp);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.equal((await iframe.getAttribute("sandbox")).includes("allow-same-origin"), false);

    if (width > 820) {
      // Kod görünümü (yalnız geniş ekran; dar ekranda çalışma görünümü menüsü farklı)
      await page.getByRole("tab", { name: "Kod", exact: true }).or(page.getByRole("button", { name: "Kod", exact: true })).first().click();
      const codeView = page.locator(".studio-code-view");
      await codeView.waitFor();
      await page.waitForFunction(() => /gitmapp-design:v1/.test(document.querySelector(".studio-code-view")?.innerText || ""));
      const code = await codeView.innerText();
      assert.match(code, /gitmapp-design:v1.*grayscale\(1\)/s);
      assert.match(code, /"textAlign":\s*"center"/);
      assert.ok(!code.includes("data-gm-tool-hover"), "the picker never ships with the exported document");
      await page.getByRole("tab", { name: "Önizleme", exact: true }).or(page.getByRole("button", { name: "Önizleme", exact: true })).first().click();
    }
    if (label === "desktop") {
      await page.locator('summary[aria-label="Proje işlemleri"]').click();
      await page.getByRole("button", { name: "Önceki sürüme dön", exact: true }).click();
      await waitStyle(frame, "#title", "textAlign", "start");
      await waitStyle(frame, "#hero", "filter", "grayscale(1)");
      assert.equal(await frame.evaluate(() => window.stamp), stamp);
      await page.getByRole("button", { name: "Metni düzenle", exact: true }).click();
      const liveHeading = frame.locator("#title");
      await liveHeading.click();
      await liveHeading.fill("İyi bir tasarım");
      await liveHeading.press("Enter");
      await frame.getByRole("heading", { name: "İyi bir tasarım" }).waitFor();
      await page.locator('summary[aria-label="Proje işlemleri"]').click();
      await page.getByRole("button", { name: "Önceki sürüme dön", exact: true }).click();
      await frame.getByRole("heading", { name: "İyi bir mekân" }).waitFor();
      assert.equal(await frame.evaluate(() => window.stamp), stamp);
      await tool.click();
      await frame.locator("#cta").press("Enter");
      await panel.getByRole("button", { name: "Paneli taşı" }).waitFor();
      await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Paneli taşı");
      assert.match(await panel.locator(".et-title").innerText(), /Düğme/);
      await panel.getByRole("textbox", { name: "Seçili öğe için istek" }).fill("Görüşme düğmesini daha görünür yap.");
      await panel.getByRole("button", { name: "İsteği gönder" }).click();
      await panel.waitFor({ state: "detached" });
      assert.match(await page.locator("textarea.gta:visible").first().inputValue(), /Görüşme düğmesini/);
      assert.equal(await page.evaluate(() => GM_WORKSPACE_QA.requests.filter(r => r.method === "POST" && r.path.startsWith("/api/ai/")).length), 0);
    }

    if (label === "phone") {
      const templateSource = fs.readFileSync(path.join(root, "templates", "mimari.html"), "utf8")
        .replace('./art/mihenk-architecture.webp', '/templates/art/mihenk-architecture.webp');
      await page.evaluate(source => {
        const project = { ...GM_WORKSPACE_QA.project, draftId: "qa-mihenk-template", appId: null,
          title: "Mihenk Mimarlık", html: source, openWorkspace: true, previewDevice: "phone", msgs: [] };
        dispatchEvent(new CustomEvent("gm:studio", { detail: project }));
      }, templateSource);
      await page.waitForFunction(() => window.__gmStudio?.baslik === "Mihenk Mimarlık");
      await page.evaluate(() => window.__gmStudio.openView("preview"));
      const actual = page.frameLocator('iframe[title="Önizleme"]');
      const photo = actual.locator(".hero figure img");
      await photo.waitFor();
      await tool.click();
      await photo.tap();
      assert.match(await panel.locator(".et-title").innerText(), /Avlu Evi · Traverten ve gün ışığı etüdü.*Görsel/s);
      await panel.getByRole("tab", { name: "Efekt" }).click();
      await panel.getByRole("button", { name: "Tamamını göster", exact: true }).click();
      await waitStyle(await (await iframe.elementHandle()).contentFrame(), ".hero figure img", "objectFit", "contain");
      if (output) {
        await page.getByText("Tasarım son çıktıya kaydedildi", { exact: true }).waitFor({ state: "hidden" });
        await page.screenshot({ path: path.join(output, "mihenk-element-tools.png") });
      }
    }

    assert.deepEqual(errors, []);
    console.log(`${label}: contextual selection, live samples, movement, style persistence and iframe state verified`);
    await context.close();
  }
} finally {
  await browser.close();
}
