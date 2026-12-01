// Kılavuzun her uygulama rotasını kapsadığını ve bağlamsal bağlantıların açıldığını denetler.
import assert from "node:assert/strict";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = new URL("../../", import.meta.url);
const source = readFileSync(new URL("index.html", root), "utf8");
const routeLists = source.match(/const CUST=(\[[^\]]*\]),ADMIN=(\[[^\]]*\])/);
const routes = routeLists.slice(1).flatMap(list => JSON.parse(list));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
try {
  const page = await browser.newPage();
  const base = "http://localhost:8170/";
  await page.route(base + "**", route => {
    const path = new URL(route.request().url()).pathname.slice(1);
    const file = new URL(path.endsWith("/") ? path + "index.html" : path, root);
    return existsSync(file) ? route.fulfill({ path: fileURLToPath(file) }) : route.fulfill({ status: 404 });
  });
  await page.goto(base + "kilavuz/");
  const ids = await page.locator("article").evaluateAll(nodes => nodes.map(node => node.id));
  assert.equal(ids.length, new Set(ids).size);
  for (const id of [...routes, "detay", "guncel", "sektor", "mobil", "yayin", "gorevler", "ayarlar-paneli"]) {
    assert.ok(ids.includes(id), id);
    assert.equal(await page.locator('nav a[href="#' + id + '"]').count(), 1, id);
  }
  const search = page.getByRole("searchbox", {name: "Kılavuzda ara"});
  await search.fill("TAHSİLAT");
  assert.ok(await page.locator('nav a[href="#portfoy"]').isVisible());
  await search.fill("xyz987");
  assert.match(await page.getByRole("status").innerText(), /Konu bulunamadı/);
  await search.fill("");
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 840 });
    await page.locator('nav a[href="#studio"]').click();
    assert.equal(await page.locator("article:target h3").innerText(), "Stüdyo · Geliştir");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const shots = new URL("validation/screens/v6192/", root);
    mkdirSync(shots, { recursive: true });
    await page.screenshot({ path: fileURLToPath(new URL("kilavuz-" + width + ".png", shots)) });
    await page.locator("article:target a[href='#konular']").click();
  }
  // CDN dosyaları varsa çevrimdışı çalışma alanında da gerçek React arayüzünü çalıştır.
  const cdn = process.env.GMS_CDN_DIR;
  if (cdn) {
    await page.route("https://unpkg.com/**", route => {
      const name = route.request().url().split("/").pop();
      const path = cdn + "/" + name;
      return existsSync(path) ? route.fulfill({ path }) : route.abort();
    });
  }
  await page.setViewportSize({ width: 1280, height: 840 });
  await page.goto(base + "index.html#akademi", {waitUntil:"domcontentloaded"});
  const guide = page.locator(".side").getByRole("link", { name: "Sayfa kılavuzu" });
  assert.equal(await guide.getAttribute("href"), "kilavuz/#akademi");
  assert.equal(await page.getByRole("link", { name: "Kullanım kılavuzu", exact: true }).getAttribute("href"), "kilavuz/");
  await page.setViewportSize({ width: 390, height: 840 });
  await page.getByRole("button",{name:"Ana menüyü aç"}).click();
  assert.equal(await page.locator("#mobile-navigation").getByRole("link", {name:"Sayfa kılavuzu"}).getAttribute("href"), "kilavuz/#akademi");
  console.log(ids.length + " kılavuz konusu, masaüstü ve mobil görünüm doğrulandı.");
} finally {
  await browser.close();
}
