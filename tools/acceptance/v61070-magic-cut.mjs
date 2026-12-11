// GIT8_CDN_DIR=/path/to/pinned-vendor GIT8_CHROMIUM=/path/to/chromium node tools/acceptance/v61070-magic-cut.mjs
// Sihirli Kesim: Canlı Web'de bölüm seç → çalışan parça önizlemesi → mod değiştir → sahneye al; sürükle-bırak ile doğrudan sahneye.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { buildLiveProxyPage } from "../../server/web-explorer.mjs";
import { buildPart, validateCut } from "../../server/magic-cut.mjs";

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.GIT8_PLAYWRIGHT || "playwright-core")); }
const root = resolve(fileURLToPath(new URL("../../", import.meta.url)));
const vendor = process.env.GIT8_CDN_DIR;
const origin = "http://127.0.0.1:8797";
assert.ok(vendor, "Pinned vendor directory is required");
const output = process.env.GIT8_FOCUS_SCREEN_DIR || join(root, "validation/screens/v61070");
mkdirSync(output, { recursive: true });
const version = readFileSync(join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];

const shot = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="320"><rect width="600" height="320" fill="#2b2d6e"/></svg>');
const SITE = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Nova Fiyatlar</title><style>
@keyframes rise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
body{margin:0;font-family:"Nova Display",Georgia,serif;background:#f4f5fb;color:#14162e}
header{display:flex;align-items:center;justify-content:space-between;padding:18px 40px;background:#fff}
header img{height:32px}
.pricing{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;padding:48px 40px;background:linear-gradient(135deg,#eef0ff,#fdf6ff)}
.card{display:flex;flex-direction:column;gap:12px;padding:28px;border-radius:18px;background:#fff;box-shadow:0 12px 30px rgba(20,22,46,.08);animation:rise .5s ease both}
.card h3{margin:0;font-size:22px}
.price{font-size:40px;font-weight:800;color:#5b4bff}
.card a{margin-top:auto;padding:12px 16px;border-radius:12px;background:#14162e;color:#fff;text-align:center;text-decoration:none}
.card a::after{content:" →"}
</style></head><body>
<header><a href="/"><img src="${shot}" alt="Nova logo" width="120" height="32"></a><nav><a href="/urun">Ürün</a> <a href="/destek">Destek</a></nav></header>
<section class="pricing" id="fiyatlar">
 <article class="card"><h3>Başlangıç</h3><div class="price">₺199</div><p>Küçük ekipler için gerekli her şey.</p><a href="/al?p=1">Hemen başla</a></article>
 <article class="card"><h3>Profesyonel</h3><div class="price">₺499</div><p>Büyüyen ekipler için gelişmiş raporlar.</p><a href="/al?p=2">Hemen başla</a></article>
 <article class="card"><h3>Kurumsal</h3><div class="price">₺999</div><p>Sınırsız kullanıcı ve özel destek.</p><a href="/al?p=3">Hemen başla</a></article>
</section>
<section class="giris"><form><input type="email" placeholder="E-posta"><input type="password" name="pass"><button>Giriş</button></form></section>
</body></html>`;
const live = await buildLiveProxyPage(SITE, "https://nova.example.com/fiyatlar", { get: async () => { throw new Error("kapalı"); } });

const fixture = readFileSync(join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', `const version="${version}"`)
  .replace('   if(request.pathname==="/api/design-skills")', `   if(request.pathname==="/api/explorer/live"||request.pathname.startsWith("/api/magic-cut/"))return originalFetch("/__qa"+request.pathname+request.search,{method,body:options.body,headers:{"Content-Type":"application/json"}});
   if(request.pathname==="/api/design-skills")`);

const calls = [];
const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
try {
  for (const [width, height] of [[1440, 950], [390, 844]].filter(([w]) => !process.env.QA_ONLY || String(w) === process.env.QA_ONLY)) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "no-preference", hasTouch: width < 821 });
    const external = [];
    await context.route("**/*", async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.hostname === "unpkg.com") return route.fulfill({ path: join(vendor, basename(url.pathname)) });
      if (url.origin !== origin) { external.push(url.href); return route.abort(); }
      if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: fixture });
      if (url.pathname === "/__qa/api/explorer/live") return route.fulfill({ contentType: "application/json", body: JSON.stringify({ page: live }) });
      if (url.pathname === "/__qa/api/magic-cut/part") {
        const body = JSON.parse(request.postData() || "{}");
        calls.push({ mode: body.mode, source: body.sourceUrl });
        if (body.mode === "birebir") return route.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ error: "Birebir kopya yalnız sana ait, doğrulanmış alan adlarında açılır." }) });
        try {
          const part = buildPart(validateCut(body.cut), { mode: body.mode, title: body.title, sourceUrl: body.sourceUrl });
          return route.fulfill({ contentType: "application/json", body: JSON.stringify({ part, canExact: false }) });
        } catch (err) {
          return route.fulfill({ status: err.status || 500, contentType: "application/json", body: JSON.stringify({ error: err.message }) });
        }
      }
      const file = resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
      return file.startsWith(root + sep) && url.pathname !== "/sw.js" && statSync(file, { throwIfNoEntry: false })?.isFile()
        ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: "" });
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(12000);
    await page.goto(origin + "/?show=forma#studio");
    await page.addStyleTag({ content: "#qa-controls{display:none}" });
    await page.waitForFunction(() => window.__gmStudio?.baslik === "Forma mağaza");

    // Web panelini aç ve sayfayı yükle
    const openWeb = () => page.evaluate(() => window.__gmStudio.openView("web"));
    await openWeb();
    const panel = page.locator(".ag-web-explorer:visible").first();
    await panel.waitFor();
    const address = panel.locator(".ag-web-bar input").first();
    await address.fill("nova.example.com/fiyatlar");
    await address.press("Enter");
    const frame = panel.frameLocator("iframe.ag-web-frame");
    await frame.locator("#fiyatlar").waitFor();
    await page.waitForTimeout(1500); // canlı sayfa ilk yüklemeden sonra bir kez daha hazırlanabilir

    // Tasarım seç → bölüme tıkla → Sihirli Kesim
    await panel.getByRole("button", { name: "Tasarım seç" }).click();
    const liveFrame = await panel.locator("iframe.ag-web-frame").elementHandle().then(h => h.contentFrame());
    await liveFrame.waitForFunction(() => document.documentElement.style.cursor === "crosshair");
    await frame.locator(".card").first().hover();
    if (width >= 821) await frame.locator("#fiyatlar").click({ position: { x: 8, y: 8 } });
    else await frame.locator(".card").first().tap();
    const dialog = page.getByRole("dialog", { name: "Tasarım referansı" });
    await dialog.locator("header strong", { hasText: "Sihirli Kesim" }).waitFor();
    const part = dialog.frameLocator("iframe.ag-mc-frame");
    await part.locator("[data-gm-part]").waitFor();
    assert.equal(await part.locator("article").count(), width >= 821 ? 3 : 1);
    const cardText = await part.locator("[data-gm-part]").innerText();
    assert.doesNotMatch(cardText, /Başlangıç|Küçük ekipler|Hemen başla/);
    const layout = await part.locator("[data-gm-part]").evaluate(el => {
      const card = el.matches("article") ? el : el.querySelector("article");
      return {
        tag: el.tagName.toLowerCase(), display: getComputedStyle(el).display, cols: getComputedStyle(el).gridTemplateColumns.split(" ").length,
        bg: getComputedStyle(el).backgroundImage, radius: getComputedStyle(card).borderTopLeftRadius,
        font: getComputedStyle(el.querySelector("h3")).fontFamily, scripts: el.ownerDocument.scripts.length
      };
    });
    if (width >= 821) {
      assert.equal(layout.display, "grid");
      assert.equal(layout.cols, 3);
      assert.match(layout.bg, /linear-gradient/);
      assert.match(await dialog.locator(".ag-mc-meta").innerText(), /3 tekrar eden kart/);
    } else {
      assert.equal(layout.tag, "article");
      assert.equal(layout.display, "flex");
    }
    assert.equal(layout.radius, "18px");
    assert.doesNotMatch(layout.font, /Nova Display/);
    assert.equal(layout.scripts, 0);
    assert.equal(await dialog.getByRole("button", { name: "Birebir" }).isDisabled(), true);
    await page.screenshot({ path: join(output, `sihirli-kesim-ilham-${width}.png`) });

    await dialog.getByRole("button", { name: "Düzen", exact: true }).click();
    await part.locator(".gm-bar").first().waitFor();
    assert.equal(await dialog.getByRole("button", { name: "Düzen", exact: true }).getAttribute("aria-pressed"), "true");
    await page.screenshot({ path: join(output, `sihirli-kesim-duzen-${width}.png`) });
    await dialog.getByRole("button", { name: "İlham", exact: true }).click();
    await part.locator("[data-gm-mode=ilham]").waitFor();

    await dialog.getByRole("textbox", { name: "Ne yapmak istiyorsun?" }).fill("Diş kliniği paket fiyatları");
    await dialog.getByRole("button", { name: "Sahneye al" }).click();
    await dialog.waitFor({ state: "detached" });
    const studioHtml = await page.waitForFunction(() => {
      const frames = [...document.querySelectorAll("iframe")].map(f => f.getAttribute("srcdoc") || "");
      return frames.find(s => s.includes("data-gm-part")) || null;
    });
    assert.match(await studioHtml.jsonValue(), /data-gm-mode="ilham"/);
    const draft = await page.locator("textarea.gta:visible").first().inputValue();
    assert.match(draft, /Sihirli Kesim ile nova\.example\.com sayfasından/);
    assert.match(draft, /Diş kliniği paket fiyatları/);
    await page.screenshot({ path: join(output, `sihirli-kesim-sahne-${width}.png`) });

    // Sürükle-bırak yalnız fareyle (masaüstü): bölümü panel dışına bırak → doğrudan sahne
    if (width >= 821) {
      await openWeb();
      await panel.waitFor();
      await frame.locator("#fiyatlar").waitFor();
      await page.waitForTimeout(1500);
      await panel.getByRole("button", { name: "Tasarım seç" }).click();
      const dragFrame = await panel.locator("iframe.ag-web-frame").elementHandle().then(h => h.contentFrame());
      await dragFrame.waitForFunction(() => document.documentElement.style.cursor === "crosshair");
      const box = await panel.locator("iframe.ag-web-frame").boundingBox();
      const card = await frame.locator(".card").nth(1).boundingBox();
      const sx = card.x + 20, sy = card.y + 20;
      assert.ok(sx > box.x && sy > box.y);
      const before = calls.length;
      await page.mouse.move(sx, sy);
      await page.mouse.down();
      await page.mouse.move(sx - 40, sy + 10, { steps: 4 });
      await page.locator(".ag-mc-ghost").waitFor();
      await page.mouse.move(120, 400, { steps: 12 });
      await page.locator(".ag-mc-drophint.ready").waitFor();
      await page.screenshot({ path: join(output, `sihirli-kesim-surukle-${width}.png`) });
      await page.mouse.up();
      await page.waitForFunction(() => !document.querySelector(".ag-mc-drophint"));
      assert.ok(calls.length > before, "sürükleme sonrası parça istendi");
      assert.equal(await page.getByRole("dialog", { name: "Tasarım referansı" }).count(), 0);
    }

    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.deepEqual(external.filter(u => !u.startsWith("data:") && !u.startsWith("https://fonts.googleapis.com/")), []);
    assert.deepEqual(errors, []);
    console.log(width + "px: Sihirli Kesim seçimi, İlham/Düzen önizlemesi, sahneye alma" + (width >= 821 ? " ve sürükle-bırak" : ""));
    await context.close();
  }
} finally { await browser.close(); }
