// v6.43.0 — Kapak'ın Ev Macerası: /games/kapak-ev-macerasi/ altında bağımsız, oynanabilir ilk oyun prototipi.
// Harici bağımlılık yok (CDN'siz, saf HTML/Canvas); yerel statik sunucu üzerinden servis edilip tarayıcıda test edilir.
// node tools/acceptance/v6430-kapak-oyun.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const root = fileURLToPath(new URL("../../games/kapak-ev-macerasi/", import.meta.url));
const MIME = { ".html": "text/html; charset=utf-8", ".js": "application/javascript", ".webmanifest": "application/manifest+json", ".png": "image/png" };

const server = http.createServer((req, res) => {
  const p = req.url === "/" ? "/index.html" : req.url.split("?")[0];
  const file = path.join(root, p);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
  res.end(fs.readFileSync(file));
});
await new Promise(ok => server.listen(0, "127.0.0.1", ok));
const origin = `http://127.0.0.1:${server.address().port}`;

// 1. Gerekli kurulum dosyaları var: iPhone'da "Ana ekrana ekle" ile gerçek bir PWA olabilmesi için.
for (const f of ["index.html", "manifest.webmanifest", "sw.js", "icon-180.png", "icon-192.png", "icon-512.png"]) {
  assert.ok(fs.existsSync(path.join(root, f)), "eksik dosya: " + f);
}
const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.webmanifest"), "utf8"));
assert.equal(manifest.display, "standalone");
assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2, "manifest simge listesi");
assert.ok(fs.readFileSync(path.join(root, "index.html"), "utf8").includes('rel="apple-touch-icon"'), "iOS ana ekran simgesi etiketi");

const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
try {
  for (const [device, width, height] of [["desktop", 900, 500], ["phone", 390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height } });
    const page = await context.newPage(), errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
    await page.goto(origin + "/");

    // 2. Başlangıç ekranı görünür, ekrana sığar, yana kaymaz.
    await page.locator("#ovBtn").waitFor({ state: "visible" });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, device + " yatay taşma (başlangıç)");
    const jumpBox = await page.locator("#jumpBtn").boundingBox();
    assert.ok(jumpBox.width >= 36 && jumpBox.height >= 36, device + " zıplama düğmesi dokunma hedefi");

    // 3. Oyun başlar, yürüme ve zıplama skor/can göstergesini bozmadan çalışır.
    await page.locator("#ovBtn").click();
    await page.locator("#overlay.show").waitFor({ state: "detached" }).catch(() => {});
    for (let i = 0; i < 10; i++) { await page.keyboard.down("ArrowRight"); await page.keyboard.press(" "); await page.waitForTimeout(140); }
    await page.keyboard.up("ArrowRight");
    const score = await page.locator("#scoreEl").textContent();
    assert.match(score, /⭐ \d+ \/ 6/, device + " skor biçimi");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, device + " yatay taşma (oynanış)");

    assert.deepEqual(errors, [], device + " konsol hatası");
    console.log(device + " passed");
    await context.close();
  }
} finally {
  await browser.close();
  server.close();
}
