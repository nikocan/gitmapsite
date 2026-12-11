// v6.116 Koruma testi: uygulamadaki BÜTÜN yazı kutuları Claude gibi tek satırla başlar, yazdıkça büyür,
// en çok 7 satırda (≤ 170 px) durur ve sonra kendi içinde kayar. Bir CSS kuralı kutuyu yeniden tek satıra
// kilitlerse (v6.115'te Sohbet'te olduğu gibi) bu test kırılır.
// Çalıştır: GIT8_CDN_DIR=<react/htm umd> GIT8_CHROMIUM=<chrome> node tools/acceptance/v6116-composer-growth.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const origin = "http://127.0.0.1:8800";
const vendor = process.env.GIT8_CDN_DIR;
assert.ok(vendor, "GIT8_CDN_DIR is required");
const shots = path.join(root, "validation/screens/v6116");
fs.mkdirSync(shots, { recursive: true });
const version = fs.readFileSync(path.join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8").replace('const version="6.28.0"', `const version="${version}"`);

// [ad, nasıl açılır, yazı kutusu seçicisi]
const COMPOSERS = [
  ["Ana sayfa", async (page) => { await page.goto(origin + "/#ana"); }, ".home-reference-composer textarea:visible"],
  ["Stüdyo başlangıç", async (page) => { await page.goto(origin + "/#studio"); await page.locator(".work-bar").waitFor(); await page.evaluate(() => dispatchEvent(new CustomEvent("gm:workspace-mode", { detail: { mode: "code" } }))); }, ".studio-start:visible .prompt-editor textarea"],
  ["Stüdyo proje", async (page) => { await page.goto(origin + "/#studio"); await page.locator(".work-bar").waitFor(); await page.evaluate(() => dispatchEvent(new CustomEvent("gm:studio", { detail: { ...GM_WORKSPACE_QA.project, openWorkspace: false } }))); }, "form.prompt-shell:visible textarea.gta"],
  ["Sohbet", async (page) => { await page.goto(origin + "/#studio"); await page.locator(".work-bar").waitFor(); await page.evaluate(() => dispatchEvent(new CustomEvent("gm:workspace-mode", { detail: { mode: "chat" } }))); }, ".cp .cp-box textarea:visible"],
  ["Kod Ajanı", async (page) => { await page.goto(origin + "/#kod-ajani"); }, ".ka-prompt textarea:visible"],
];

const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"], env: { ...process.env, LANG: "C.UTF-8", LC_ALL: "C.UTF-8" } });
const report = [];
try {
  for (const width of [1440, 390]) {
    for (const [name, open, sel] of COMPOSERS) {
      const context = await browser.newContext({ viewport: { width, height: 860 }, reducedMotion: "reduce", hasTouch: width < 500 });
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
      page.on("pageerror", (e) => errors.push(e.message));
      page.setDefaultTimeout(8000);
      await open(page);
      await page.addStyleTag({ content: "#qa-controls{display:none!important}" }).catch(() => {});
      const field = page.locator(sel).first();
      try {
        await field.waitFor();
      } catch {
        report.push(`${width} ${name}: kutu bulunamadı (${sel})`);
        await context.close();
        continue;
      }
      const h = () => field.evaluate((el) => Math.round(el.getBoundingClientRect().height));
      await field.fill("Kısa istek");
      const one = await h();
      await field.fill("Birinci satır\nİkinci satır\nÜçüncü satır");
      await page.waitForTimeout(60);
      const three = await h();
      await field.fill("Uzun taslak ve Türkçe karakterler: ç ğ ı ö ş ü.\n".repeat(24));
      await page.waitForTimeout(60);
      const many = await h();
      const scrolls = await field.evaluate((el) => el.scrollHeight > el.clientHeight + 2 && ["auto", "scroll"].includes(getComputedStyle(el).overflowY));
      const line = `${width} ${name}: tek satır ${one}px · 3 satır ${three}px · 24 satır ${many}px · kayar=${scrolls}`;
      console.log(line);
      try {
        assert.ok(one <= 56, `${name}: tek satırda kutu fazla yüksek (${one}px)`);
        assert.ok(three > one + 20, `${name}: 3 satırda kutu büyümedi (${one} → ${three}px)`);
        assert.ok(many <= 170, `${name}: kutu 7 satırdan fazla büyüdü (${many}px)`);
        assert.ok(many > three, `${name}: uzun metinde kutu büyümedi`);
        assert.ok(scrolls, `${name}: 7 satırdan sonra kutu içinde kaymıyor`);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, `${name}: yatay taşma`);
        // Telefonda klavye açıkken (kısa ekran) kutu en çok ~3,5 satır kalır
        if (width < 500) {
          await page.setViewportSize({ width, height: 375 });
          await field.fill("Klavye açıkken uzun taslak.\n".repeat(20));
          await page.waitForTimeout(80);
          const short = await h();
          assert.ok(short <= 91, `${name}: klavye açıkken kutu fazla büyüdü (${short}px)`);
          await page.setViewportSize({ width, height: 860 });
        }
        assert.deepEqual(errors, []);
      } catch (e) {
        report.push(`${width} ${e.message}`);
        await page.screenshot({ path: path.join(shots, `hata-${width}-${name.replace(/\s+/g, "-")}.png`) });
      }
      if (width === 390 && name === "Sohbet") await page.screenshot({ path: path.join(shots, `sohbet-390.png`) });
      if (width === 1440 && name === "Sohbet") await page.screenshot({ path: path.join(shots, `sohbet-1440.png`) });
      await context.close();
    }
  }
  assert.deepEqual(report, [], "Yazı kutusu büyüme sorunları:\n" + report.join("\n"));
  console.log("v6.116 yazı kutusu büyüme testi geçti");
} finally {
  await browser.close();
}
