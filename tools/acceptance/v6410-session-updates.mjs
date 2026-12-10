// v6.41.0 — Proje güncellemeleri ve Oturum paneli: Etkinlik sekmesinde günlük, tek dokunuşla Oturum paneli.
// Yerel fikstür, sağlayıcı çağrısı yok.
// GIT8_CDN_DIR=/mutlak/sabit-vendor [GIT8_FOCUS_SCREEN_DIR=çıktı] node tools/acceptance/v6410-session-updates.mjs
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
// Fikstür projesine üç üretim ve bir sohbet kaydı eklenir; sohbet günlükte görünmemeli.
const history = `project.msgs=[{role:"user",content:"Sade bir forma mağazası tasarlayalım."},
{role:"assistant",content:"Forma mağaza çalışması hazır.",log:{kind:"build",start:Date.parse("2026-12-05T14:20:00Z"),secs:48,model:"anthropic/claude-sonnet-5.5",spent:4,out:{first:true,add:120,del:0},req:{text:"Sade bir forma mağazası tasarlayalım."},res:{summary:"Ana sayfa, ürün kartı ve iletişim formu eklendi."}}},
{role:"user",content:"Sepete ekle düğmesini yeşil yap"},{role:"assistant",content:"Tamam",log:{kind:"build",start:Date.parse("2026-12-05T14:30:00Z"),secs:21,model:"anthropic/claude-haiku-5.5",spent:1,out:{add:3,del:3},req:{text:"Sepete ekle düğmesini yeşil yap"},res:{summary:"Düğme rengi koyu yeşile çekildi."},commit:{sha:"a1b2c3d4e5"}}},
{role:"user",content:"Neden yeşil?"},{role:"assistant",content:"Marka rengi.",log:{kind:"chat",start:Date.parse("2026-12-05T14:31:00Z")}},
{role:"user",content:"Ödeme sayfası ekle"},{role:"assistant",content:"Ödeme sayfası eklendi.",log:{kind:"build",start:Date.parse("2026-12-05T14:35:00Z"),secs:9,out:{add:40,del:2},req:{text:"Ödeme sayfası ekle"}}}];`;
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', `const version="${version}"`).replace("const clone=", history + "const clone=");
const output = process.env.GIT8_FOCUS_SCREEN_DIR;
if (output) fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });

try {
  for (const [device, width, height] of [["desktop", 1440, 900], ["phone", 390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height } });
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
    page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(12000);
    await page.goto(origin + "/#studio");
    await page.addStyleTag({ content: "#qa-controls{display:none}" });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.locator(".work-bar").waitFor();
    await page.evaluate(() => dispatchEvent(new CustomEvent("gm:studio", { detail: { ...GM_WORKSPACE_QA.project, openWorkspace: true } })));

    // 1. Etkinlik: proje güncellemeleri en yeni üstte; sohbet yanıtı listede yok.
    const tabs = page.getByRole("tablist", { name: "Çalışma görünümleri" });
    await page.locator('#studio-workspace-pane summary[aria-label="Diğer görünümler ve araçlar"]').click();
    await page.locator("#studio-workspace-pane").getByRole("button", { name: "Proje alanı", exact: true }).click();
    const pane = page.locator("#studio-activity-output");
    const list = pane.getByRole("list", { name: "Proje güncellemeleri" });
    await list.waitFor();
    const titles = await list.locator(".pu-item strong").allInnerTexts();
    assert.deepEqual(titles, ["Ödeme sayfası ekle", "Sepete ekle düğmesini yeşil yap", "Sade bir forma mağazası tasarlayalım."], device + " sıra");
    const second = await list.locator(".pu-item").nth(1).innerText();
    for (const part of ["Düğme rengi koyu yeşile çekildi.", "+3 −3 satır", "claude-haiku-5.5", "21 sn", "1 kredi", "commit a1b2c3d"]) assert.ok(second.includes(part), device + " ayrıntı: " + part);
    assert.match(await list.locator(".pu-item").nth(2).innerText(), /İlk sürüm/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, device + " yatay taşma");
    if (output) await page.screenshot({ path: path.join(output, device + "-activity.png") });

    // 2. Oturum paneli tek dokunuşla açılır; Ortam, Bağlam, Çıktılar ve son üç güncelleme bir arada.
    const open = pane.getByRole("button", { name: "Oturum paneli" });
    const box = await open.boundingBox();
    assert.ok(box.height >= 36, device + " dokunma hedefi " + box.height);
    await open.click();
    const panel = page.getByRole("complementary", { name: "Oturum paneli" });
    await panel.waitFor();
    for (const name of ["Ortam", "Bağlam", "Bağdaştırıcılar", "Çıktılar", "Değişiklikler", "Güncellemeler"]) await panel.getByRole("heading", { name, exact: true }).waitFor({ state: "attached" });
    const recent = panel.getByRole("list", { name: "Proje güncellemeleri" });
    assert.equal(await recent.locator(".pu-item").count(), 3);
    const panelBox = await panel.boundingBox();
    assert.ok(panelBox.x >= 0 && panelBox.x + panelBox.width <= width + 1, device + " panel ekrana sığar");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, device + " panelde yatay taşma");
    await panel.evaluate(node => { node.scrollTop = node.scrollHeight; });
    if (output) await page.screenshot({ path: path.join(output, device + "-session.png") });

    // 3. “Tümü” paneli kapatıp Etkinlik sekmesine döner.
    await panel.getByRole("button", { name: "Tümü", exact: true }).click();
    await panel.waitFor({ state: "detached" });
    assert.equal(await tabs.getByRole("tab", { name: "Proje alanı", exact: true }).getAttribute("aria-selected"), "true");

    assert.deepEqual(errors, []);
    console.log(device + " passed");
    await context.close();
  }
} finally {
  await browser.close();
}
