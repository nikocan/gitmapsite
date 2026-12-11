// v6.109 Antigravity sade yüzeyler: kabukta hiçbir öğede kalın sol vurgu çizgisi kalmaz; 'Şu an' kartı yeni stilde.
// Çalıştır: GIT8_CDN_DIR=<react/htm umd> GIT8_CHROMIUM=<chrome> node tools/acceptance/v6108-work-panel.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const origin = "http://127.0.0.1:8796";
const vendor = process.env.GIT8_CDN_DIR;
assert.ok(vendor, "GIT8_CDN_DIR is required");
const shots = path.join(root, "validation/screens/v6109");
fs.mkdirSync(shots, { recursive: true });
const version = fs.readFileSync(path.join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', `const version="${version}"`)
  .replace("const clone=", `
    project.msgs[1].log.activities=[
      {id:"r:plan",runId:"existing",seq:1,kind:"tool",status:"completed",text:"İstek ve proje bağlamı okundu",tool:"plan"},
      ...Array.from({length:4},(_,i)=>({id:"read-"+i,runId:"existing",seq:2+i,kind:"tool",status:"completed",text:"İncelenen dosya "+i,tool:"read"})),
      {id:"w1",runId:"existing",seq:7,kind:"tool",status:"completed",text:"Ana sayfa güncellendi",detail:"index.html",tool:"edit"},
      {id:"c1",runId:"existing",seq:8,kind:"tool",status:"completed",text:"Önizleme kontrolü geçti",tool:"validation"}];
    const clone=`);

const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
try {
  for (const width of [1440, 390]) {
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
    page.on("pageerror", (error) => errors.push(error.message));
    page.setDefaultTimeout(8000);
    await page.goto(origin + "/#studio");
    await page.addStyleTag({ content: "#qa-controls{display:none}" });
    await page.locator(".work-bar").waitFor();
    await page.evaluate(() => GM_WORKSPACE_QA.open());

    await page.evaluate(() => GitmappWorkPanel.store.publish({ id: "qa-live", source: "Kod Ajanı", title: "Ödeme sayfasına iyzico ekle", running: true, startedAt: Date.now(), label: "Dosyalar okunuyor",
      entries: [{ id: "l1", tool: "read", text: "server/payments.mjs okundu", status: "completed" }, { id: "l2", tool: "edit", text: "Ödeme formu yazılıyor", detail: "src/pages/Checkout.tsx", status: "running" }] }));
    if (width < 960) await page.evaluate(() => GitmappWorkPanel.store.open("qa-live"));
    const now = page.locator(".ag-right-panel.open .gm-wp-now");
    await now.waitFor();
    const st = await now.evaluate((el) => { const c = getComputedStyle(el); return { left: parseFloat(c.borderLeftWidth), top: parseFloat(c.borderTopWidth), radius: parseFloat(c.borderTopLeftRadius) }; });
    assert.equal(st.left, st.top, "Şu an kartında yan çizgi olmamalı");
    assert.ok(st.left <= 1 && st.radius >= 10);
    await now.screenshot({ path: path.join(shots, `su-an-${width}.png`) });
    await page.screenshot({ path: path.join(shots, `panel-${width}.png`) });
    // Ekrandaki hiçbir kabuk öğesinde 2 px ve üzeri sol vurgu çizgisi yok (önizleme iframe'i ayrı kapsam)
    const offenders = await page.evaluate(() => [...document.querySelectorAll("body *")].filter((el) => {
      const c = getComputedStyle(el); const w = parseFloat(c.borderLeftWidth);
      return w >= 2 && c.borderLeftStyle !== "none" && w > parseFloat(c.borderTopWidth) && el.getClientRects().length;
    }).map((el) => el.tagName.toLowerCase() + "." + [...el.classList].join(".")).slice(0, 10));
    assert.deepEqual(offenders, [], "kalın sol çizgili öğe: " + offenders.join(", "));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.deepEqual(errors, []);
    await context.close();
    console.log("ok", width);
  }
} finally {
  await browser.close();
}
