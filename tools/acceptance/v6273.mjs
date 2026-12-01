// Kategori menüsü: kalıcı aç/kapat, menü tutamaçları, odak ve taslak yalıtımı.
// Yalnız yerel HTTP fikstürü; canlı hesap, mikrofon veya model çağrısı yok.
// node tools/acceptance/v6273.mjs --logic  (tarayıcı gerektirmeyen jest sınırları)
// GIT8_CHROMIUM=/path/to/chromium node tools/acceptance/v6273.mjs
// GIT8_CDN_DIR: isteğe bağlı sabit React/htm dosyaları.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { once } from "node:events";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(fileURLToPath(new URL("../../", import.meta.url)));
const source = fs.readFileSync(path.join(root, "index.html"), "utf8");
const version = source.match(/const VERSION\s*=\s*"([^"]+)"/)[1];

// Gerçek uygulama kancasını çağırır; eşiklerin ikinci bir uygulamasını üretmez.
// DOM yerleşimini ve tarayıcının pointer-capture davranışını aşağıdaki tarayıcı turu sınar.
function gestureChecks() {
  const hook = source.match(/function useNavigationSwipe\([\s\S]+?\n}\n\nfunction App\(\)/)?.[0].replace(/\n\nfunction App\(\)$/, "");
  assert.ok(hook, "uygulamanın menü jest kancası bulundu");
  let passed = 0;
  function rig({ direction = "right", button = true, mobile = true, selected = false, interactive = false } = {}) {
    let now = 1000, fired = 0, captured = 0;
    const listeners = new Map(), cleanup = [];
    const win = { getSelection: () => ({ isCollapsed: !selected }), addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener: name => listeners.delete(name) };
    const make = new Function("useRef", "useEffect", "matchMedia", "window", "performance", "return (" + hook + ");")(
      value => ({ current: value }), fn => cleanup.push(fn()), () => ({ matches: mobile }), win, { now: () => now }
    );
    const currentTarget = { setPointerCapture: () => captured++ };
    const target = { closest: () => interactive ? {} : button ? currentTarget : null };
    const events = make(direction, () => fired++, { button });
    const event = (x, y = 100, extra = {}) => ({ pointerType: "touch", isPrimary: true, pointerId: 1, clientX: x, clientY: y, currentTarget, target, ...extra });
    return { events, event, listeners, get fired() { return fired; }, get captured() { return captured; }, time: value => { now = value; }, finish: () => cleanup.forEach(fn => fn?.()) };
  }
  const check = (name, action) => { action(); passed++; console.log("Geçti (mantık):", name); };
  check("baskın yatay 64 px sağ hareket açar ve yalnız yatay niyetten sonra yakalar", () => {
    const r = rig(); r.events.onPointerDown(r.event(40)); assert.equal(r.captured, 0);
    r.events.onPointerMove(r.event(52)); assert.equal(r.captured, 1); r.events.onPointerUp(r.event(104, 110)); assert.equal(r.fired, 1); r.finish();
  });
  check("menü başlığında sola hareket kapatır", () => {
    const r = rig({ direction: "left", button: false }); r.events.onPointerDown(r.event(220)); r.events.onPointerMove(r.event(180)); r.events.onPointerUp(r.event(130)); assert.equal(r.fired, 1); r.finish();
  });
  for (const [name, options, down, moves, up] of [
    ["kısa hareket", {}, [40], [[70]], [103]],
    ["ters yön", {}, [150], [[110]], [60]],
    ["dikey kaydırma sonradan sağa dönüşse de açmaz", {}, [40], [[42, 125], [150, 125]], [150, 125]],
    ["çapraz hareket", {}, [40], [[80, 125]], [130, 155]],
    ["tarayıcının sol kenarı", {}, [20], [[70]], [120]],
    ["masaüstü", { mobile: false }, [40], [[80]], [140]],
    ["seçili metin", { selected: true }, [40], [[80]], [140]],
    ["başlık içindeki giriş veya bağlantı", { button: false, interactive: true }, [40], [[80]], [140]],
    ["fare sürükleme", {}, [40, 100, { pointerType: "mouse" }], [[80]], [140]],
    ["ikincil dokunuş", {}, [40, 100, { isPrimary: false }], [[80]], [140]]
  ]) check(name + " jest başlatmaz", () => {
    const r = rig(options); r.events.onPointerDown(r.event(...down)); for (const move of moves) r.events.onPointerMove(r.event(...move)); r.events.onPointerUp(r.event(...up)); assert.equal(r.fired, 0); r.finish();
  });
  for (const cancel of ["onPointerCancel", "onLostPointerCapture", "multitouch"]) check(cancel + " sonrasında menü açılmaz", () => {
    const r = rig(); r.events.onPointerDown(r.event(40)); r.events.onPointerMove(r.event(80));
    if (cancel === "multitouch") r.listeners.get("touchstart")({ touches: [{}, {}] }); else r.events[cancel]();
    r.events.onPointerUp(r.event(140)); assert.equal(r.fired, 0); r.finish();
  });
  check("uzun basılı sürükleme jest sayılmaz", () => {
    const r = rig(); r.events.onPointerDown(r.event(40)); r.events.onPointerMove(r.event(80)); r.time(2200); r.events.onPointerUp(r.event(140)); assert.equal(r.fired, 0); r.finish();
  });
  check("sürükleme tıklamaya dönüşmez; klavye ve sonraki normal tıklama korunur", () => {
    const r = rig(); r.events.onPointerDown(r.event(40)); r.events.onPointerMove(r.event(70)); r.events.onPointerUp(r.event(90));
    let prevented = 0; const click = detail => ({ detail, preventDefault: () => prevented++, stopPropagation() {} });
    r.events.onClickCapture(click(0)); assert.equal(prevented, 0);
    r.events.onClickCapture(click(1)); assert.equal(prevented, 1);
    r.events.onPointerDown(r.event(40)); r.events.onPointerMove(r.event(70)); r.events.onPointerUp(r.event(90));
    r.events.onPointerDown(r.event(40)); r.events.onPointerUp(r.event(40));
    r.events.onClickCapture(click(1)); assert.equal(prevented, 1, "yeni gerçek dokunuş önceki sürüklemenin süresini beklemez");
    r.time(1800); r.events.onClickCapture(click(1)); assert.equal(prevented, 1); r.finish();
  });
  console.log("Jest mantığı:", passed, "kontrol geçti; tarayıcı kontrolünün yerine geçmez.");
}

gestureChecks();
if (!process.argv.includes("--logic")) await browserChecks();

async function browserChecks() {
  const { chromium } = createRequire(import.meta.url)("playwright");
  const vendor = process.env.GIT8_CDN_DIR;
  const user = { id: "qa-categories", name: "Menü testi", email: "menu@example.test", credits: 100, admin: true };
  const model = { id: "claude-sonnet-5-5", name: "Claude Sonnet", tier: "hizli", credits: 1 };
  const document = '<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Menü testi</title><style>body{font:18px system-ui;margin:24px}label{display:block;margin:30px 0}input{max-width:90%}</style></head><body><h1>Korunan tasarım</h1><label>Örnek metin <input value="Metin korunur"></label><label>Örnek kaydırıcı <input type="range" min="0" max="100" value="50"></label></body></html>';
  const project = { html: document, title: "Menü testi", draftId: "menu-draft", appId: "menu-app", kind: "site", msgs: [{ role: "user", content: "Korunan konuşma" }, { role: "assistant", content: "Tasarım hazır." }] };
  let app = { ...project, id: "menu-app", status: "draft" };
  const generation = [], events = [];
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://127.0.0.1");
      const json = (value, status = 200) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(value)); };
      const body = async () => { let text = ""; for await (const chunk of req) text += chunk; return text ? JSON.parse(text) : {}; };
      if (url.pathname === "/config.js") { res.setHeader("Content-Type", "application/javascript"); return res.end("window.GMS_CONFIG={api:location.origin}"); }
      if (url.pathname === "/sw.js") { res.writeHead(404); return res.end(); }
      if (url.pathname === "/api/health") return json({ ok: true, ai: true, engine: true, build: version });
      if (["/api/me", "/api/auth/me"].includes(url.pathname)) return json({ ...user, user });
      if (["/api/models", "/api/ai/models"].includes(url.pathname)) return json({ default: model.id, platform: [model], byok: [], tiers: { hizli: 1 } });
      if (url.pathname === "/api/me/tasks") return json({ running: [], done: [], count: 0 });
      if (url.pathname === "/api/admin/overview") return json({ stats: { pending: 0 } });
      if (url.pathname === "/api/admin/billing") return json({ stats: { notified: 0, pending: { n: 0 } }, payments: [] });
      if (url.pathname.startsWith("/api/git/") || /^\/api\/apps\/[^/]+\/git(?:\/|$)/.test(url.pathname)) return json({ setup: "repository", branches: [], defaultBranch: "main" });
      if (url.pathname === "/api/events") { events.push(await body()); return json({ ok: true }); }
      if (req.method === "POST" && url.pathname.startsWith("/api/ai/")) { generation.push(await body()); return json({ error: "Menü testi üretim başlatmamalı." }, 409); }
      if (url.pathname === "/api/apps/menu-app") { if (req.method === "PUT") app = { ...app, ...await body() }; return json({ app }); }
      if (url.pathname === "/api/apps") return json({ apps: [app] });
      if (url.pathname === "/api/store") return json({ apps: [] });
      if (url.pathname.startsWith("/api/")) return json({});
      const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname)));
      if (!file.startsWith(root + path.sep) || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) { res.writeHead(404); return res.end(); }
      res.setHeader("Content-Type", ({ ".html": "text/html;charset=utf-8", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" })[path.extname(file)] || "application/octet-stream");
      fs.createReadStream(file).pipe(res);
    } catch (error) { res.writeHead(500); res.end(error.message); }
  });
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM });
    for (const [name, viewport, hasTouch] of [["masaustu", { width: 1440, height: 1000 }, false], ["telefon", { width: 390, height: 844 }, true]]) {
      const context = await browser.newContext({ viewport, hasTouch });
      if (vendor) await context.route("https://**/*", route => {
        const url = new URL(route.request().url()), file = path.join(vendor, path.basename(url.pathname));
        return url.hostname === "unpkg.com" && fs.existsSync(file) ? route.fulfill({ path: file, contentType: "application/javascript" }) : route.fulfill({ status: 200, body: "", contentType: "text/css" });
      });
      const page = await context.newPage(), errors = [];
      page.setDefaultTimeout(12000); page.on("pageerror", error => errors.push(error.message));
      await page.addInitScript(({ version, project }) => {
        if (top !== self || localStorage.getItem("gms_qa_categories_seeded")) return;
        const seed = { tok: "local-menu-fixture", seenVer: version, nrSeen: true, tourDone: true, cpOpen: false, sidebarClosed: false, installSnooze: 9e15, studioPrefs: { mode: "hizli", autoMode: false }, "studio:qa-categories": project, "sessions:qa-categories": [{ key: "qa:old", title: "Önceki çalışma", kind: "dev", at: Date.now() - 1000, status: "idle" }] };
        for (const [key, value] of Object.entries(seed)) localStorage.setItem("gms_" + key, JSON.stringify(value));
        localStorage.setItem("gms_qa_categories_seeded", "1");
      }, { version, project });
      await page.goto(origin + "/#studio");
      await page.getByRole("navigation", { name: "Proje görünümü" }).waitFor();
      const composer = page.locator("textarea.gta"); await composer.fill("Gönderilmemiş istek korunur");
      const click = locator => hasTouch ? locator.tap() : locator.click();
      if (hasTouch) await mobileChecks(page, context, click, composer);
      else {
        await categoryCheck(page, click, "#workspace-navigation", "Geçmiş");
        await page.getByRole("button", { name: "Sol menüyü kapat", exact: true }).click();
        await page.getByRole("button", { name: "Sol menüyü aç", exact: true }).waitFor();
        await page.keyboard.press("Control+b");
        await page.getByRole("button", { name: "Sol menüyü kapat", exact: true }).waitFor();
        assert.equal(await composer.inputValue(), "Gönderilmemiş istek korunur", "masaüstü menü konuşmayı değiştirmez");
      }
      // Reload must retain the disclosure choice; init data is intentionally seeded only once.
      if (hasTouch) await click(page.getByRole("button", { name: "Ana menüyü aç", exact: true }));
      const scope = hasTouch ? "#mobile-navigation" : "#workspace-navigation";
      const history = page.locator(scope).getByRole("button", { name: "Geçmiş", exact: true });
      await click(history); assert.equal(await history.getAttribute("aria-expanded"), "false");
      await page.reload(); await page.getByRole("navigation", { name: "Proje görünümü" }).waitFor();
      if (hasTouch) await click(page.getByRole("button", { name: "Ana menüyü aç", exact: true }));
      assert.equal(await history.getAttribute("aria-expanded"), "false", "yenilemede kategori tercihi korunur");
      await history.focus(); await page.keyboard.press("Enter"); assert.equal(await history.getAttribute("aria-expanded"), "true", "klavye kategori başlığını açar");
      const screens = process.env.GIT8_CATEGORY_SCREEN_DIR || path.join(root, "validation/screens/v6273"); fs.mkdirSync(screens, { recursive: true });
      await page.screenshot({ path: path.join(screens, name + "-kategori.png") });
      if (hasTouch) await page.keyboard.press("Escape");
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name + " yatay taşma yok");
      // Named administrator groups use the same disclosure contract; navigation is deliberate here.
      await page.goto(origin + "/#liste");
      if (hasTouch) await click(page.locator(".bnav-more"));
      await categoryCheck(page, click, scope, "GitHub");
      assert.equal(new URL(page.url()).hash, "#liste", "kategori kapatma sayfayı değiştirmez");
      assert.deepEqual(errors, [], name + " sayfa hatası yok");
      await context.close(); console.log("Geçti (tarayıcı):", name, "kategori/odak/menü davranışı");
    }
    assert.deepEqual(generation, [], "gezinti hiçbir üretim isteği başlatmaz");
    assert.ok(events.some(e => e.type === "navigation_menu" && e.query === "open:swipe"), "jest kullanımı izlenir");
    assert.ok(events.some(e => e.type === "navigation_section" && e.meta?.open === false), "kategori tercihi izlenir");
  } finally { await browser?.close(); server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
}

async function categoryCheck(page, click, scope, label) {
  const button = page.locator(scope).getByRole("button", { name: label, exact: true }); await button.waitFor();
  const id = await button.getAttribute("aria-controls"); assert.ok(id, label + " denetlenen gövdeyi belirtir");
  const group = page.locator("[id=" + JSON.stringify(id) + "]");
  assert.equal(await button.getAttribute("aria-expanded"), "true"); assert.equal(await group.isVisible(), true);
  const box = await button.boundingBox(); assert.ok(box.height >= 36 && box.width >= 36, label + " dokunma hedefi");
  await click(button); assert.equal(await button.getAttribute("aria-expanded"), "false"); assert.equal(await group.isVisible(), false);
  await click(button); assert.equal(await button.getAttribute("aria-expanded"), "true"); assert.equal(await group.isVisible(), true);
}

async function mobileChecks(page, context, click, composer) {
  const opener = page.getByRole("button", { name: "Ana menüyü aç", exact: true }), menu = page.locator("#mobile-navigation");
  await click(opener); await menu.waitFor();
  assert.equal(await opener.getAttribute("aria-expanded"), "true");
  assert.ok(await page.locator("main.main").evaluate(el => el.inert), "arka çalışma alanı odak almaz");
  await categoryCheck(page, click, "#mobile-navigation", "Geçmiş");
  await page.keyboard.press("Escape"); await menu.waitFor({ state: "hidden" });
  assert.ok(await opener.evaluate(el => document.activeElement === el), "Escape odağı açan düğmeye döndürür");
  assert.equal(await page.locator("main.main").evaluate(el => el.inert), false);
  assert.equal(await composer.inputValue(), "Gönderilmemiş istek korunur"); assert.equal(new URL(page.url()).hash, "#studio");

  const cdp = await context.newCDPSession(page);
  const swipe = async (box, dx, dy = 0) => {
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let step = 1; step <= 6; step++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + dx * step / 6, y: y + dy * step / 6 }] }); await page.waitForTimeout(20); }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  await swipe(await opener.boundingBox(), 30); assert.equal(await menu.count(), 0, "kısa sürükleme tıklama olarak açılmaz");
  await swipe(await opener.boundingBox(), 3, 90); assert.equal(await menu.count(), 0, "dikey hareket menüyü açmaz");
  await swipe(await opener.boundingBox(), 100); await menu.waitFor();
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await menu.evaluate(el => getComputedStyle(el).animationName), "none", "azaltılmış harekette panel animasyonu yok");
  const title = menu.locator(".sheet-close .mobile-nav-title");
  await swipe(await title.boundingBox(), -90); await menu.waitFor({ state: "hidden" });
  assert.ok(await opener.evaluate(el => document.activeElement === el), "kaydırarak kapama odağı geri verir");
  await click(opener); await menu.waitFor();
  const rect = await menu.boundingBox(); await page.mouse.click(rect.x + rect.width + 10, 100); await menu.waitFor({ state: "hidden" });

  // Search must own focus after a keyboard shortcut; the closed menu cannot trap Tab.
  await click(opener); await page.keyboard.press("Control+k"); await menu.waitFor({ state: "hidden" });
  const search = page.locator(".cmdk input"); await search.waitFor(); await page.keyboard.press("Tab");
  assert.ok(await page.locator(".cmdk").evaluate(el => el.contains(document.activeElement)), "arama odağı kapalı menüye kaçmaz");
  await page.keyboard.press("Escape");
  assert.equal(await composer.inputValue(), "Gönderilmemiş istek korunur");

  // The canvas, a text field and a range slider are not menu swipe surfaces.
  await click(page.getByRole("navigation", { name: "Proje görünümü" }).getByRole("button", { name: "Tasarım", exact: true }));
  const scene = page.getByRole("region", { name: "Tasarım sahnesi" }), frame = scene.frameLocator('iframe[title="Tasarım tuvali"]');
  await click(scene.getByRole("button", { name: "Gezin", exact: true }));
  for (const target of [frame.getByRole("heading", { name: "Korunan tasarım" }), frame.getByLabel("Örnek metin"), frame.getByLabel("Örnek kaydırıcı")]) {
    await target.waitFor(); await swipe(await target.boundingBox(), 70); assert.equal(await menu.count(), 0, "tuval ve alan hareketi menü açmaz");
  }
  assert.equal(await frame.getByLabel("Örnek metin").inputValue(), "Metin korunur");
  await click(scene.getByRole("button", { name: "Çalışma alanı menüsü", exact: true })); await menu.waitFor();
  await page.keyboard.press("Escape"); await menu.waitFor({ state: "hidden" }); assert.equal(await scene.isVisible(), true, "menü Escape tasarımı kapatmaz");
  await click(scene.getByRole("button", { name: "Sahneyi kapat", exact: true }));
  await cdp.detach();
}
