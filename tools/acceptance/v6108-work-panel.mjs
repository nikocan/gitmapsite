// v6.108 Çalışma paneli: sohbette tek satır iz, sağ panelde aşamalı açıklama, otomatik açılma tercihi.
// Çalıştır: GIT8_CDN_DIR=<react/htm umd> GIT8_CHROMIUM=<chrome> node tools/acceptance/v6108-work-panel.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const origin = "http://127.0.0.1:8795";
const vendor = process.env.GIT8_CDN_DIR;
assert.ok(vendor, "GIT8_CDN_DIR is required");
const shots = path.join(root, "validation/screens/v6108");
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

    // Sohbet akışında yalnız tek satır iz kalır
    const history = page.locator("#studio-chat-history");
    const trail = history.locator(".gm-trail").first();
    await trail.waitFor();
    assert.equal(await history.locator(".gm-journal").count(), 0, "eski günlük sohbette görünmemeli");
    await trail.getByRole("button", { name: /^Çalışma panelinde aç: / }).waitFor();
    if (width > 520) assert.match(await trail.innerText(), /7 adım/);

    // İz sağ panelde Çalışma sekmesini açar
    await trail.getByRole("button", { name: /^Çalışma panelinde aç: / }).click();
    const panel = page.locator(".ag-right-panel.open");
    await panel.waitFor();
    const work = panel.getByRole("region", { name: "Çalışma", exact: true });
    await work.waitFor();
    assert.equal(await panel.getByRole("tab", { name: "Çalışma" }).getAttribute("aria-selected"), "true");
    for (const phase of ["Anlama ve plan", "İnceleme", "Üretim", "Kontrol"]) await work.getByText(phase, { exact: true }).waitFor();
    await work.getByText("7 adımda tamamlandı: 1 plan · 4 inceleme · 1 üretim · 1 kontrol.").waitFor();
    await work.getByRole("region", { name: "Değişen dosyalar" }).getByText("index.html").waitFor();
    if (width >= 1240) assert.equal(await panel.getAttribute("data-layout"), "docked", "Çalışma sekmesi sohbetin yanında sabit durmalı");
    await page.screenshot({ path: path.join(shots, `done-${width}.png`) });
    await panel.getByRole("button", { name: "Önizleme panelini kapat" }).click();
    await panel.waitFor({ state: "detached" }).catch(() => {});

    // Yeni iş başlarken masaüstünde panel otomatik açılır, telefonda açılmaz
    await page.evaluate(() => GitmappWorkPanel.store.publish({ id: "qa-live", source: "Kod Ajanı", title: "Ödeme sayfasına iyzico ekle", running: true, startedAt: Date.now(), label: "Dosyalar okunuyor",
      entries: [{ id: "l1", tool: "read", text: "server/payments.mjs okundu", status: "completed" }, { id: "l2", tool: "edit", text: "Ödeme formu yazılıyor", status: "running" }] }));
    if (width >= 960) {
      const live = page.locator(".ag-right-panel.open").getByRole("region", { name: "Çalışma", exact: true });
      await live.getByText("Ödeme formu yazılıyor", { exact: true }).first().waitFor();
      await live.getByText("Şu an").waitFor();
      await page.screenshot({ path: path.join(shots, `live-${width}.png`) });
      // Tercih kapatılınca sonraki iş paneli açmaz
      await live.getByRole("checkbox", { name: "İş başlayınca bu paneli otomatik aç" }).uncheck();
      assert.equal(await page.evaluate(() => localStorage.getItem("gm.workPanel.auto")), "0");
    } else {
      await page.waitForTimeout(400);
      assert.equal(await page.locator(".ag-right-panel.open").count(), 0, "telefonda otomatik açılmamalı");
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.deepEqual(errors, []);
    await context.close();
    console.log("ok", width);
  }
} finally {
  await browser.close();
}
