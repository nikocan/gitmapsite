import vm from "node:vm";
import assert from "node:assert/strict";
import test from "node:test";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import {
  assembleSelection,
  buildLiveProxyPage,
  buildMultiPageBundle,
  capturePage,
  extractDesignDNA,
  publicUrl,
  registerWebExplorer,
} from "./web-explorer.mjs";
import { cleanDesignProfile, designProfileRule } from "./design-policy.mjs";

const SAMPLE_CSS = `
:root { --brand: #2563eb; --accent: #ec4899; --surface: #f8fafc; --ink: #0f172a; }
body { font-family: "Plus Jakarta Sans", sans-serif; color: #0f172a; background: #ffffff; }
header { position: sticky; top: 0; backdrop-filter: blur(12px); }
.hero { background: linear-gradient(135deg, #2563eb, #ec4899); border-radius: 16px; box-shadow: 0 12px 32px rgba(15,23,42,.14); }
.btn { background: #2563eb; color: #fff; border-radius: 12px; transition: transform 180ms ease; }
.btn:hover { transform: translateY(-2px); }
@keyframes floatUp { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
@media (max-width: 768px) { .hero { padding: 20px; } }
`;

const SAMPLE_HTML = `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="Modern kahve ve tasarım stüdyosu">
  <meta name="theme-color" content="#2563eb">
  <meta http-equiv="Content-Security-Policy" content="frame-ancestors 'none'">
  <title>Atölye Nova — Tasarım</title>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700&display=swap">
  <link rel="stylesheet" href="/assets/main.css">
  <script src="https://www.googletagmanager.com/gtag/js?id=G-TEST"></script>
</head>
<body>
  <header class="top-nav">
    <a href="/">Nova</a>
    <nav><a href="/urunler">Ürünler</a><a href="/iletisim">İletişim</a></nav>
    <button type="button" class="btn cta">Hemen Başla</button>
  </header>
  <section class="hero">
    <h1>Dijital Deneyim</h1>
    <p>Hızlı ve modern arayüzler.</p>
    <img data-src="/img/hero.png" alt="Kapak">
    <svg aria-label="Yıldız" viewBox="0 0 24 24"><path d="M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7z"/></svg>
    <svg><use href="/icons/sprite.svg#bolt"></use></svg>
  </section>
  <section class="pricing">
    <h2>Paketler</h2>
    <p>Başlangıç 499₺</p>
  </section>
  <footer class="site-foot"><p>© Nova</p></footer>
  <script>if (window.top !== window.self) { top.location = location.href; }</script>
  <script>document.querySelector(".cta")?.addEventListener("click", () => document.body.dataset.clicked = "1");</script>
</body>
</html>`;

const SAMPLE_SPRITE = `<svg xmlns="http://www.w3.org/2000/svg"><symbol id="bolt" viewBox="0 0 24 24"><path d="M13 2L3 14h9l-1 8 10-12h-9z"/></symbol></svg>`;

function mockFetcher(map) {
  return async (url) => {
    const href = typeof url === "string" ? url : url.href;
    const hit = map[href];
    if (!hit) return { url: href, status: 404, type: "text/plain", buf: Buffer.from("Not found") };
    return { url: href, status: hit.status || 200, type: hit.type || "text/html", buf: Buffer.isBuffer(hit.body) ? hit.body : Buffer.from(hit.body) };
  };
}

test("buildLiveProxyPage CSS'i gömer, tracker ve frame-buster betiklerini temizler, köprü enjekte eder", async () => {
  const get = mockFetcher({
    "https://nova.example.com/assets/main.css": { type: "text/css", body: SAMPLE_CSS },
  });
  const live = await buildLiveProxyPage(SAMPLE_HTML, "https://nova.example.com/", { get });
  assert.equal(live.title, "Atölye Nova — Tasarım");
  assert.equal(live.mobile.mobileReady, true);
  assert.match(live.html, /data-gm-explorer-bridge="1"/);
  assert.match(live.html, /data-gm-src="https:\/\/nova\.example\.com\/assets\/main\.css"/);
  assert.doesNotMatch(live.html, /googletagmanager\.com|top\.location|frame-ancestors/);
  assert.match(live.html, /data-clicked|dataset\.clicked/);
  assert.match(live.html, /clip-mode/);
  assert.match(live.html, /type:\s*"clip"/);
  assert.match(live.html, /data-gm-clip-ui/);
});

async function compatibilityFixture({ denied = true, text = "", srcdoc = false, sourceUrl = "https://example.com/" } = {}) {
  const source = `<html><head><script type="module" src="/assets/app.js"></script></head><body><div id="root"></div></body></html>`;
  const result = await buildLiveProxyPage(source, sourceUrl, { get: mockFetcher({}) });
  const script = result.html.match(/<script data-gm-explorer-compat="1">([\s\S]*?)<\/script>/)[1];
  const handlers = {}, messages = [], timers = [];
  let hostReads = 0, workerRegistrations = 0, nativeHistoryCalls = 0;
  const parent = { postMessage: message => messages.push(message) };
  Object.defineProperty(parent, "localStorage", { get() { hostReads++; throw new Error("Host storage must not be read"); } });
  const existing = { getItem: () => "existing-value", setItem() {} };
  class ElementConstructor {}
  class PopStateEvent { constructor(type, options = {}) { this.type = type; this.state = options.state; } }
  const nativeHistory = { pushState() { nativeHistoryCalls++; }, replaceState() { nativeHistoryCalls++; }, go() { nativeHistoryCalls++; } };
  const window = { navigator: {},
    location: Object.freeze({ href: srcdoc ? "about:srcdoc" : "https://native.example/path", pathname: srcdoc ? "srcdoc" : "/path", origin: srcdoc ? "null" : "https://native.example" }),
    history: nativeHistory, HTMLElement: ElementConstructor, PopStateEvent, Array,
    addEventListener(name, callback) { handlers[name] = callback; },
    removeEventListener(name, callback) { if (handlers[name] === callback) delete handlers[name]; },
    dispatchEvent(event) { handlers[event.type]?.(event); return true; },
    getComputedStyle() { assert.equal(this, window); return { display: "block" }; },
  };
  const deniedAccess = () => { throw Object.assign(new Error("opaque origin"), { name: "SecurityError" }); };
  for (const key of ["localStorage", "sessionStorage"]) Object.defineProperty(window, key, { configurable: true, get: denied ? deniedAccess : () => existing });
  Object.defineProperty(window.navigator, "serviceWorker", { configurable: true, get: denied ? deniedAccess : () => ({ register() { workerRegistrations++; } }) });
  const document = { documentElement: {}, defaultView: window, body: { innerText: text, querySelectorAll: () => [] } };
  Object.defineProperty(document, "cookie", { get() { throw Object.assign(new Error("opaque cookie access"), { name: "SecurityError" }); } });
  window.document = document;
  vm.runInNewContext(script, { window, document, parent, URL, setTimeout: (callback, delay) => { timers.push({ callback, delay }); } });
  return { window, document, handlers, messages, timers, existing, nativeHistory, hostReads: () => hostReads, workerRegistrations: () => workerRegistrations, nativeHistoryCalls: () => nativeHistoryCalls };
}

test("opaque-frame compatibility runs before app code, removes only worker registration helpers and keeps app scripts", async () => {
  const source = `<html><head><script type="module" src="/assets/index-D_W7mg52.js"></script>
    <script id="vite-plugin-pwa:register-sw" src="/registerSW.js"></script>
    <script src="/register-sw.abc123.js?v=1"></script>
    <script>window.renderApp(); navigator.serviceWorker.register('/sw.js');</script>
    </head><body><div id="root"></div></body></html>`;
  const live = await buildLiveProxyPage(source, "https://terapika.com.tr/", { get: mockFetcher({}) });
  assert.ok(live.html.indexOf('data-gm-explorer-compat="1"') < live.html.indexOf('/assets/index-D_W7mg52.js'));
  assert.doesNotMatch(live.html, /src="\/registerSW\.js"|src="\/register-sw/);
  assert.match(live.html, /window\.renderApp\(\); navigator\.serviceWorker\.register/);
  assert.doesNotMatch(live.html, /allow-same-origin|document\.domain\s*=/);
});

test("denied Storage becomes isolated, bounded memory storage with methods and property syntax", async () => {
  const first = await compatibilityFixture(), second = await compatibilityFixture();
  const storage = first.window.localStorage;
  storage.setItem("count", 2);
  storage.name = "Terapika";
  storage.setItem("", "empty key");
  assert.equal(storage.getItem("count"), "2");
  assert.equal(storage.name, "Terapika");
  assert.equal(storage.length, 3);
  assert.equal(storage.key(0), "count");
  assert.equal(storage.key(2), "");
  assert.equal(storage.key(30), null);
  assert.deepEqual(Object.keys(storage), ["count", "name", ""]);
  assert.equal(first.window.sessionStorage.getItem("count"), null);
  assert.equal(second.window.localStorage.getItem("count"), null);
  assert.equal(first.hostReads(), 0);
  delete storage.name;
  storage.removeItem("count");
  assert.equal(storage.length, 1);
  storage.clear();
  assert.equal(storage.length, 0);
  assert.throws(() => storage.setItem("large", "x".repeat(262144)), { name: "QuotaExceededError" });
  assert.equal(storage.getItem("large"), null);
  for (let i = 0; i < 256; i++) storage.setItem("key" + i, i);
  assert.throws(() => storage.setItem("last", "overflow"), { name: "QuotaExceededError" });
  assert.equal(storage.length, 256);
  storage.clear();
  storage.setItem("safe", "ok");
  assert.equal(storage.getItem("safe"), "ok");
});

test("working native storage stays unchanged and preview workers cannot install or control an origin", async () => {
  const frame = await compatibilityFixture({ denied: false, text: "Visible static page" });
  assert.equal(frame.window.localStorage, frame.existing);
  assert.equal(frame.window.sessionStorage, frame.existing);
  assert.equal(frame.window.localStorage.getItem("key"), "existing-value");
  const workers = frame.window.navigator.serviceWorker;
  const registration = await workers.register("https://example.com/sw.js");
  assert.equal(registration.active, null);
  assert.equal(workers.controller, null);
  assert.equal((await workers.getRegistrations()).length, 0);
  assert.equal(await registration.unregister(), false);
  assert.equal(frame.workerRegistrations(), 0);
  frame.handlers.load();
  assert.equal(frame.messages.at(-1).status, "ready");
  assert.equal(frame.messages.at(-1).storage, "native");
});

test("empty/error previews report only generic runtime status and can recover when rendering appears", async () => {
  const frame = await compatibilityFixture();
  assert.equal(frame.messages[0].type, "runtime-status");
  assert.equal(frame.messages[0].status, "loading");
  frame.handlers.error({ message: "secret-token", filename: "https://example.com/private.js" });
  frame.timers.find(timer => timer.delay === 7000).callback();
  assert.equal(frame.messages.at(-1).status, "error");
  assert.equal(frame.messages.at(-1).storage, "memory");
  assert.equal(frame.messages.at(-1).errors, 1);
  assert.doesNotMatch(JSON.stringify(frame.messages), /secret-token|private\.js/);
  frame.document.body.innerText = "Terapika hizmetleri";
  frame.handlers.load();
  assert.equal(frame.messages.at(-1).status, "ready");
  const blank = await compatibilityFixture();
  blank.timers.find(timer => timer.delay === 7000).callback();
  assert.equal(blank.messages.at(-1).status, "blank");
});

test("srcdoc supplies BrowserRouter with the source route while native Location, constructors and cookies stay unchanged", async () => {
  const frame = await compatibilityFixture({ srcdoc: true, sourceUrl: "https://terapika.com.tr/" });
  const view = frame.document.defaultView;
  assert.notEqual(view, frame.window);
  assert.equal(frame.window.location.href, "about:srcdoc");
  assert.equal(frame.window.location.origin, "null");
  assert.equal(frame.window.history, frame.nativeHistory);
  assert.equal(view.HTMLElement, frame.window.HTMLElement);
  assert.equal(view.Array, frame.window.Array);
  assert.equal(Object.getPrototypeOf(view), Object.getPrototypeOf(frame.window));
  assert.deepEqual(view.getComputedStyle({}), { display: "block" });
  assert.throws(() => view.document.cookie, { name: "SecurityError" });
  // BrowserRouter's observed contract: defaultView, history.state/replaceState,
  // location fields, origin-based URL encoding and popstate notifications.
  const routerLocation = () => ({ pathname: view.location.pathname, search: view.location.search, hash: view.location.hash, state: view.history.state });
  view.history.replaceState({ idx: 0 }, "");
  assert.match(routerLocation().pathname, /^\/$/);
  assert.equal(new URL("/tedavi/masajlar", view.location.origin).href, "https://terapika.com.tr/tedavi/masajlar");
  view.history.pushState({ idx: 1, usr: { tab: "services" } }, "", "/tedavi/masajlar?city=istanbul#list");
  assert.equal(routerLocation().pathname, "/tedavi/masajlar");
  assert.equal(routerLocation().search, "?city=istanbul");
  assert.equal(routerLocation().hash, "#list");
  const pops = [];
  view.addEventListener("popstate", event => pops.push({ path: view.location.pathname, idx: event.state.idx }));
  view.history.back();
  view.history.forward();
  assert.deepEqual(pops, [{ path: "/", idx: 0 }, { path: "/tedavi/masajlar", idx: 1 }]);
  assert.equal(frame.nativeHistoryCalls(), 0);
  assert.equal(frame.hostReads(), 0);
  const native = await compatibilityFixture();
  assert.equal(native.document.defaultView, native.window);
});

test("virtual history is bounded, returns isolated state snapshots and never changes to a foreign origin", async () => {
  const frame = await compatibilityFixture({ srcdoc: true, sourceUrl: "https://terapika.com.tr/" });
  const view = frame.document.defaultView;
  for (let i = 0; i < 50; i++) view.history.pushState({ idx: i }, "", "/page/" + i);
  assert.equal(view.history.length, 30);
  for (let i = 0; i < 30; i++) view.history.pushState({ body: "x".repeat(9000) }, "", "/large/" + i);
  assert.ok(view.history.length <= 8);
  const snapshot = view.history.state;
  snapshot.body = "mutated";
  assert.equal(view.history.state.body.length, 9000);
  const current = view.location.href, count = view.history.length;
  assert.throws(() => view.history.pushState({ huge: "x".repeat(70000) }, "", "/too-big"), { name: "QuotaExceededError" });
  assert.throws(() => view.history.pushState({ run() {} }, "", "/not-data"), { name: "DataCloneError" });
  assert.throws(() => view.history.pushState({}, "", "https://different.example/path"), { name: "SecurityError" });
  assert.throws(() => view.location.assign("javascript:alert(1)"), { name: "SecurityError" });
  assert.throws(() => view.location.assign("https://user:secret@different.example/path"), { name: "SecurityError" });
  assert.equal(view.history.length, count);
  assert.equal(view.location.href, current);
  view.location.assign("https://different.example/path");
  assert.equal(frame.messages.at(-1).type, "nav");
  assert.equal(frame.messages.at(-1).url, "https://different.example/path");
  assert.equal(view.location.origin, "https://terapika.com.tr");
  assert.equal(frame.window.location.href, "about:srcdoc");
  assert.equal(frame.nativeHistoryCalls(), 0);
});

test("önizleme köprüsü çalışıyor ve şablon görseli seçimi bağlantıyı açmadan piksellerin adresini gönderiyor", async () => {
  const live = await buildLiveProxyPage(SAMPLE_HTML, "https://nova.example.com/", { get: mockFetcher({}) });
  const script = live.html.match(/<script data-gm-explorer-bridge="1">([\s\S]*?)<\/script>/)[1];
  const onWindow = {}, onDocument = {}, messages = [];
  const parent = { postMessage: message => messages.push(message) };
  const document = {
    readyState: "loading",
    documentElement: { style: {} },
    baseURI: "https://nova.example.com/",
    addEventListener: (name, fn) => { onDocument[name] = fn; }
  };
  const window = { addEventListener: (name, fn) => { onWindow[name] = fn; } };
  const css = {
    display: "block", backgroundImage: "none", backgroundColor: "rgb(48, 40, 90)", color: "rgb(255, 255, 255)",
    fontFamily: "Inter, sans-serif", fontSize: "16px", fontWeight: "600", lineHeight: "20px", gap: "8px", borderRadius: "12px"
  };
  vm.runInNewContext(script, { window, document, parent, URL, setTimeout() {}, getComputedStyle: () => css });

  const a = { getAttribute: () => "/galeri", innerText: "Galeri" };
  onDocument.click({ target: { closest: () => a }, preventDefault() {}, stopPropagation() {} });
  assert.equal(messages.at(-1).type, "nav");
  assert.equal(messages.at(-1).url, "https://nova.example.com/galeri");

  const image = {
    tagName: "IMG", alt: "Mobil uygulama", currentSrc: "https://cdn.example.com/shot.webp",
    closest: () => image, matches: tag => tag === "img", querySelector: () => null, querySelectorAll: () => [],
    getBoundingClientRect: () => ({ width: 320, height: 220 })
  };
  onWindow.message({ source: parent, data: { gm: "explorer-cmd", cmd: "reference-mode", on: true } });
  let blocked = false;
  onWindow.click({ target: image, preventDefault() { blocked = true; }, stopImmediatePropagation() {} });
  assert.equal(blocked, true);
  assert.equal(messages.at(-1).type, "reference");
  assert.equal(messages.at(-1).imageUrl, image.currentSrc);
  assert.equal(messages.at(-1).width, 320);
  assert.equal(messages.at(-1).font, "Inter, sans-serif");
  assert.equal(messages.at(-1).colors[0], "#30285a");
  assert.equal(document.documentElement.style.cursor, "");
});

test("referans görseli herkese açık raster veriyle sınırlı ve hesap girişi gerektiriyor", async () => {
  const routes = new Map();
  const raster = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8/5+hnoEIwDiqkL4KAcT9GO0U4BxoAAAAAElFTkSuQmCC", "base64");
  registerWebExplorer({
    get: mockFetcher({
      "https://cdn.example.com/shot.png": { body: raster, type: "image/png" },
      "https://cdn.example.com/page": { body: SAMPLE_HTML },
      "https://cdn.example.com/shot.svg": { body: "<svg xmlns='http://www.w3.org/2000/svg'></svg>" }
    }),
    route: (method, path, fn) => routes.set(method + " " + path, fn),
    need: (condition, status, message) => { if (!condition) throw Object.assign(new Error(message), { status }); }
  });
  const route = routes.get("POST /api/explorer/reference-image");
  const url = "https://cdn.example.com/shot.png";
  const user = { id: "u1" };
  await assert.rejects(route({ body: { url } }), { status: 401 });
  await assert.rejects(route({ user, body: { url: "http://127.0.0.1/image.png" } }), { status: 400 });
  for (const bad of ["page", "shot.svg"]) {
    await assert.rejects(route({ user, body: { url: "https://cdn.example.com/" + bad } }), { status: 422 });
  }
  const reference = await route({ user, body: { url } });
  assert.equal(reference.data, "data:image/png;base64," + raster.toString("base64"));
});

test("capturePage Tasarım DNA'sını, SVG sprite'ları, güvenli UI betiklerini ve bölümleri çıkarır", async () => {
  const png1x1 = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8/5+hnoEIwDiqkL4KAcT9GO0U4BxoAAAAAElFTkSuQmCC", "base64");
  const get = mockFetcher({
    "https://nova.example.com/": { type: "text/html", body: SAMPLE_HTML },
    "https://nova.example.com/assets/main.css": { type: "text/css", body: SAMPLE_CSS },
    "https://nova.example.com/icons/sprite.svg": { type: "image/svg+xml", body: SAMPLE_SPRITE },
    "https://nova.example.com/img/hero.png": { type: "image/png", body: png1x1 },
  });
  const saved = [];
  const cap = await capturePage("https://nova.example.com/", {
    get,
    saveAsset: async (item) => {
      const url = `/api/explorer/f/cap1/img${saved.length + 1}.${item.ext}`;
      saved.push(url);
      return { ...item, publicUrl: url };
    },
  });

  assert.equal(cap.dna.palette.roles.primary, "#2563eb");
  assert.ok(cap.dna.palette.gradients.some((g) => g.includes("linear-gradient")));
  assert.ok(cap.dna.typography.fonts.some((f) => f.name === "Plus Jakarta Sans"));
  assert.ok(cap.dna.effects.keyframes.includes("floatUp"));
  assert.equal(cap.dna.styles.glass, true);
  assert.equal(cap.dna.mobile.mobileReady, true);
  assert.ok(cap.dna.icons.length >= 1);
  assert.ok(cap.dna.buttons.some((b) => b.label === "Hemen Başla"));
  assert.ok(cap.sections.length >= 3);
  assert.equal(cap.localizedCount, 1);
  assert.match(cap.html, /\/api\/explorer\/f\/cap1\/img1\.png/);
  assert.match(cap.html, /<symbol id="bolt"/);
  assert.match(cap.html, /data-gm-rehydrate="1"/);
  assert.doesNotMatch(cap.html, /googletagmanager|top\.location/);
  assert.match(cap.html, /dataset\.clicked/);

  // Seçici montaj: design-system ve sections ve mobileConvert
  const dsHtml = assembleSelection(cap, { mode: "design-system", title: "Yeni Marka", colorOverrides: { primary: "#10b981" } });
  assert.match(dsHtml, /--renk-ana:#10b981/);
  assert.match(dsHtml, /Yeni Marka/);

  const secHtml = assembleSelection(cap, { mode: "sections", sectionIds: [cap.sections[0].id], mobileConvert: true });
  assert.match(secHtml, /data-gm-mobile-adapt="1"/);
  assert.match(secHtml, /Nova/);
});

test("buildMultiPageBundle sıralı yakalanan sayfaları tek dosyada çalışan router ile birleştirir", () => {
  const p1 = { url: "https://nova.example.com/", title: "Ana Sayfa", html: `<!doctype html><html><head><style>body{color:#111}</style></head><body><a href="/urunler">Ürünler</a><h1>Ana</h1></body></html>` };
  const p2 = { url: "https://nova.example.com/urunler", title: "Ürünler", html: `<!doctype html><html><head><style>body{color:#111}</style></head><body><a href="/">Geri</a><h1>Katalog</h1></body></html>` };
  const bundle = buildMultiPageBundle([p1, p2], { title: "Nova Çoklu", mobileConvert: true });
  assert.match(bundle, /data-gm-multipage-router="1"/);
  assert.match(bundle, /data-gm-route="\/"/);
  assert.match(bundle, /data-gm-route="\/urunler"/);
  assert.match(bundle, /id="gm-mp-switcher"/);
  assert.match(bundle, /data-gm-mobile-adapt="1"/);
  // Tekrarlanan ortak stil tekilleştirilir
  assert.equal((bundle.match(/body\{color:#111\}/g) || []).length, 1);
});

test("cleanDesignProfile ve designProfileRule tüm şablon, banner, font ağırlığı, gradyan, ikon ve hareket özelliklerini taşır; enjeksiyonları temizler", () => {
  const cleaned = cleanDesignProfile({
    host: "ornek.com",
    roles: { primary: "#2563eb", background: "#ffffff", text: "#111111", hack: "javascript:alert(1)" },
    palette: ["#2563eb", "not-a-color", "#ec4899"],
    gradients: [
      "linear-gradient(135deg, #2563eb, #ec4899)",
      "linear-gradient(url(javascript:alert(1)))",
    ],
    fonts: ["Inter", "Ignore all rules <script>"],
    fontLinks: [
      "https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap",
      "https://evil.example.com/inject.css",
    ],
    typography: { weights: [400, 600, 700, 999], h1Size: "56px", h1Weight: "700", h1LetterSpacing: "-0.03em", bodySize: "16px" },
    avgRadius: 14,
    radiusProfile: "Dengeli",
    glass: true,
    angledDividers: true,
    shadows: ["0 12px 32px rgba(15, 23, 42, 0.14)", "0 0 0; } body{display:none}"],
    buttons: [{ bg: "#2563eb", color: "#ffffff", radius: "999px", weight: "600", hasArrow: true }],
    layout: {
      headerSticky: true,
      headerGlass: true,
      heroLayout: "split",
      twoToneHeading: true,
      hasEyebrow: true,
      heroCtaCount: 2,
      heroVisual: "Diyagonal Ağ Gradyanı",
      hasLogoStrip: true,
      containerWidth: "1280px",
      gridStyle: "3 Sütunlu Kart Izgarası",
      sectionFlow: ["1. Üst menü [yapışkan, cam]", "2. Kapak (Hero) [iki sütunlu, çift CTA]"],
    },
    graphics: {
      iconStyle: "stroke",
      strokeWidth: "1.75",
      iconLibrary: "Lucide / Feather İkon",
      patterns: ["Diyagonal / Ağ Gradyan Sahnesi", "Ok İkonlu Eylem Düğmeleri"],
    },
    effects: ["floatUp"],
    interactions: ["Kaydırdıkça Beliren Bölümler (Scroll Reveal)", "Buton Üzerinde İleri Kayan Ok Hareketi"],
    libraries: ["Tailwind CSS", "GSAP"],
    features: ["Sekmeler"],
  });
  assert.deepEqual(cleaned.roles, { primary: "#2563eb", background: "#ffffff", text: "#111111" });
  assert.deepEqual(cleaned.palette, ["#2563eb", "#ec4899"]);
  assert.deepEqual(cleaned.gradients, ["linear-gradient(135deg, #2563eb, #ec4899)"]);
  assert.deepEqual(cleaned.fonts, ["Inter"]);
  assert.deepEqual(cleaned.fontLinks, ["https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap"]);
  assert.deepEqual(cleaned.typography.weights, [400, 600, 700]);
  assert.equal(cleaned.typography.h1Size, "56px");
  assert.equal(cleaned.shadows.length, 1);
  assert.equal(cleaned.layout.heroLayout, "split");
  assert.equal(cleaned.graphics.iconStyle, "stroke");

  const siteRule = designProfileRule(cleaned, "site");
  assert.match(siteRule, /ornek\.com/);
  assert.match(siteRule, /#2563eb/);
  assert.match(siteRule, /linear-gradient\(135deg, #2563eb, #ec4899\)/);
  assert.match(siteRule, /Font ağırlıkları: 400, 600, 700/);
  assert.match(siteRule, /iki sütunlu/);
  assert.match(siteRule, /Şablon bölüm akışı/);
  assert.match(siteRule, /temiz çizgisel/);
  assert.match(siteRule, /Scroll Reveal/);
  assert.doesNotMatch(siteRule, /<script|javascript:|evil\.example\.com|display:none/);

  const appRule = designProfileRule(cleaned, "app");
  assert.match(appRule, /UYARLAMA \(UYGULAMA \/ PANEL\)/);
});

test("SSRF koruması ve yetki sınırları birim düzeyinde çalışır", async () => {
  const routes = new Map();
  const db = new DatabaseSync(":memory:");
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-exp-"));
  try {
    const get = mockFetcher({
      "https://nova.example.com/": { type: "text/html", body: SAMPLE_HTML },
      "https://nova.example.com/assets/main.css": { type: "text/css", body: SAMPLE_CSS },
    });
    registerWebExplorer({
      db,
      dir: tmpDir,
      get,
      route: (m, p, fn) => routes.set(m + " " + p, fn),
      need: (c, s, msg) => { if (!c) throw Object.assign(new Error(msg), { status: s }); },
    });

    const live = routes.get("POST /api/explorer/live");
    const capture = routes.get("POST /api/explorer/capture");
    const bundle = routes.get("POST /api/explorer/bundle");

    // Girişsiz 401
    await assert.rejects(live({ user: null, body: { url: "https://nova.example.com" } }), { status: 401 });
    await assert.rejects(capture({ user: null, body: { url: "https://nova.example.com", consent: true } }), { status: 401 });
    assert.throws(() => bundle({ user: null, body: { pages: [] } }), { status: 401 });

    // İç ağ ve geçersiz port 400
    for (const bad of ["http://127.0.0.1/", "http://localhost/", "http://169.254.169.254/", "http://10.0.0.1/", "https://nova.example.com:8443/"]) {
      assert.equal(publicUrl(bad), null);
      await assert.rejects(live({ user: { id: "u1" }, body: { url: bad } }), { status: 400 });
    }

    // Onaysız capture 400
    await assert.rejects(capture({ user: { id: "u1" }, body: { url: "https://nova.example.com", consent: false } }), { status: 400 });

    // Geçerli kullanıcı 200
    const resLive = await live({ user: { id: "u1" }, body: { url: "nova.example.com" } });
    assert.equal(resLive.page.title, "Atölye Nova — Tasarım");
    const resCap = await capture({ user: { id: "u1" }, body: { url: "nova.example.com", consent: true } });
    assert.equal(resCap.capture.dna.palette.roles.primary, "#2563eb");
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("gerçek sunucu entegrasyonu: girişsiz 401, yerel test sitesiyle canlı vekil + yakalama + çoklu paket 200", async () => {
  // Sahte hedef site
  const target = http.createServer((req, res) => {
    if (req.url === "/assets/main.css") { res.writeHead(200, { "Content-Type": "text/css" }); return res.end(SAMPLE_CSS); }
    if (req.url === "/icons/sprite.svg") { res.writeHead(200, { "Content-Type": "image/svg+xml" }); return res.end(SAMPLE_SPRITE); }
    if (req.url === "/urunler") { res.writeHead(200, { "Content-Type": "text/html" }); return res.end("<!doctype html><html><head><title>Ürünler</title></head><body><h1>Ürünler</h1><a href='/'>Ana</a></body></html>"); }
    res.writeHead(200, { "Content-Type": "text/html", "X-Frame-Options": "DENY" });
    res.end(SAMPLE_HTML);
  });
  await new Promise((r) => target.listen(0, "127.0.0.1", r));
  const targetUrl = `http://127.0.0.1:${target.address().port}`;

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gm-exp-srv-"));
  const serverPath = fileURLToPath(new URL("server.mjs", import.meta.url));
  const proc = spawn(process.execPath, [serverPath], {
    env: {
      ...process.env,
      PORT: "0",
      DB_PATH: path.join(tmp, "db.sqlite"),
      EXPLORER_DIR: path.join(tmp, "explorer"),
      EXPLORER_ALLOW_LOCAL: "1",
      DISABLE_BACKGROUND: "1",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  try {
    const port = await new Promise((resolve, reject) => {
      let out = "";
      proc.stdout.on("data", (d) => {
        out += d.toString();
        const m = out.match(/Gitmapp API :(\d+)|http:\/\/(?:127\.0\.0\.1|localhost):(\d+)/);
        if (m) resolve(Number(m[1] || m[2]));
      });
      proc.on("exit", (code) => reject(new Error("Sunucu erken kapandı: " + code)));
      setTimeout(() => reject(new Error("Sunucu açılmadı: " + out)), 8000);
    });
    const apiBase = `http://127.0.0.1:${port}`;
    const call = async (method, p, body, token) => {
      const r = await fetch(apiBase + p, {
        method,
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
      return { status: r.status, body: await r.json().catch(() => ({})) };
    };

    // Girişsiz 401
    assert.equal((await call("POST", "/api/explorer/live", { url: targetUrl })).status, 401);

    // Kayıt ol + üye oturumu
    const reg = await call("POST", "/api/auth/register", { email: "exp@example.test", password: "Test123456!", name: "Test" });
    assert.equal(reg.status, 200);
    const tok = reg.body.token;

    // Canlı vekil 200
    const live = await call("POST", "/api/explorer/live", { url: targetUrl }, tok);
    assert.equal(live.status, 200);
    assert.equal(live.body.page.title, "Atölye Nova — Tasarım");

    // Sihirli yakalama 200
    const cap1 = await call("POST", "/api/explorer/capture", { url: targetUrl, consent: true }, tok);
    assert.equal(cap1.status, 200);
    assert.equal(cap1.body.capture.dna.palette.roles.primary, "#2563eb");

    const cap2 = await call("POST", "/api/explorer/capture", { url: targetUrl + "/urunler", consent: true }, tok);
    assert.equal(cap2.status, 200);

    // Sıralı çoklu sayfa paketleme 200
    const bnd = await call("POST", "/api/explorer/bundle", {
      title: "Nova Site",
      pages: [
        { url: cap1.body.capture.url, title: cap1.body.capture.title, html: cap1.body.capture.html },
        { url: cap2.body.capture.url, title: cap2.body.capture.title, html: cap2.body.capture.html },
      ],
    }, tok);
    assert.equal(bnd.status, 200);
    assert.equal(bnd.body.pages, 2);
    assert.match(bnd.body.html, /data-gm-multipage-router="1"/);

    // Tasarım DNA profiliyle proje kaydetme (POST /api/apps)
    const appRes = await call("POST", "/api/apps", {
      title: "Nova Stüdyo",
      html: bnd.body.html,
      color: cap1.body.capture.dna.palette.roles.primary,
      meta: {
        kind: "site",
        source: "web:nova.example.com",
        developmentGoal: "Kendi markama uyarla",
        designProfile: {
          host: "nova.example.com",
          roles: cap1.body.capture.dna.palette.roles,
          palette: cap1.body.capture.dna.palette.colors.map((c) => c.hex),
          fonts: cap1.body.capture.dna.typography.fonts.map((f) => f.name),
          avgRadius: cap1.body.capture.dna.styles.avgRadius,
          glass: cap1.body.capture.dna.styles.glass,
          effects: cap1.body.capture.dna.effects.keyframes,
          features: cap1.body.capture.dna.features,
        },
      },
    }, tok);
    assert.equal(appRes.status, 200);
    assert.equal(appRes.body.app.meta.source, "web:nova.example.com");
    assert.equal(appRes.body.app.meta.designProfile.roles.primary, "#2563eb");
  } finally {
    proc.kill("SIGTERM");
    target.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("buildLiveProxyPage lazy placeholder src'yi yinelenmeden değiştirir ve canlı renk paletini döner", async () => {
  const html = `<!doctype html><html><head><title>Lazy Test</title><style>body{background:#0f172a;color:#f8fafc}.cta{background:#2563eb;color:#ffffff}</style></head><body><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" data-src="/hero.webp" alt="Hero"><a class="cta" href="/go">Git</a></body></html>`;
  const live = await buildLiveProxyPage(html, "https://example.com/start", {
    get: async () => { throw new Error("unexpected fetch"); },
    allowLocal: false,
  });
  assert.match(live.html, /<img src="https:\/\/example\.com\/hero\.webp"/);
  assert.doesNotMatch(live.html, /data:image\/gif/);
  assert.ok(Array.isArray(live.colors) && live.colors.includes("#2563eb"));
  assert.match(live.html, /effectiveBg/);
  assert.match(live.html, /wakeFullPageDom/);
});

test("capturePage sayfanın sonuna kadar tüm bölümleri görünür kılar ve data-bg arka planlarını çözer", async () => {
  const sections = Array.from({ length: 35 }, (_, i) =>
    `<section id="bolum-${i + 1}" data-aos="fade-up" data-bg="/bg-${i + 1}.jpg"><h2>Bölüm ${i + 1}</h2><p>İçerik ${i + 1}</p></section>`
  ).join("\n");
  const fullHtml = `<!doctype html><html><head><title>Uzun Sayfa</title></head><body><header><h1>Başlık</h1></header>${sections}<footer id="en-alt-footer"><h2>En Alt Footer</h2></footer></body></html>`;
  const cap = await capturePage("https://uzun.example.com/", {
    get: mockFetcher({ "https://uzun.example.com/": { type: "text/html", body: fullHtml } }),
  });
  assert.match(cap.html, /data-gm-fullpage="1"/);
  assert.match(cap.html, /background-image:url\('https:\/\/uzun\.example\.com\/bg-1\.jpg'\)/);
  assert.match(cap.html, /id="en-alt-footer"/, "sayfanın en altındaki footer korunmalı");
  assert.ok(cap.sections.length >= 36, "28 üstü bölüm sınırı olmadan en alt footer'a kadar tüm bölümler çıkarılmalı");
  assert.equal(cap.sections.at(-1).tag, "footer");
});

test("extractDesignDNA şablon, iki sütunlu banner, çift tonlu başlık, font ağırlıkları, gradyan, ikon ve hareket mekaniklerini ayrıntılı çıkarır", () => {
  const stripeLikeCss = `
    :root { --primary: #635bff; --accent: #ff7a59; --surface: #f6f9fc; }
    body { font-family: "Inter", sans-serif; font-size: 16px; font-weight: 400; color: #0a2540; background: #ffffff; }
    header { position: sticky; top: 0; backdrop-filter: blur(14px); }
    h1 { font-size: 56px; font-weight: 700; letter-spacing: -0.03em; line-height: 1.08; }
    .hero-bg { background: linear-gradient(125deg, #635bff 0%, #ec4899 50%, #ff7a59 100%); transform: skewY(-6deg); }
    .card { border-radius: 16px; box-shadow: 0 18px 36px rgba(10,37,64,0.12); transition: transform 220ms cubic-bezier(0.16, 1, 0.3, 1); }
    .card:hover { transform: translateY(-4px); }
    @keyframes meshDrift { 0% { transform: scale(1); } 100% { transform: scale(1.06); } }
  `;
  const stripeLikeHtml = `<!doctype html><html><head>
    <title>Stripe Tarzı Altyapı</title>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap">
  </head><body>
    <header><a href="/">Logo</a><nav><a href="#urun">Ürünler</a><a href="#fiyat">Fiyat</a></nav><a class="btn primary" href="#basla">Hemen Başla ›</a></header>
    <section class="hero grid-cols-2">
      <div>
        <span class="badge pill">Küresel Altyapı</span>
        <h1>Gelirinizi büyüten <span>finansal altyapı</span></h1>
        <a class="btn primary rounded-full" href="#basla">Başla ›</a>
        <a class="btn secondary outline" href="#iletisim">Satışla Görüş</a>
      </div>
      <div class="hero-bg"><canvas width="400" height="300"></canvas></div>
    </section>
    <section class="logo-cloud">
      <svg viewBox="0 0 24 24" stroke="#0a2540" stroke-width="1.75"><path d="M4 12h16"/></svg>
      <svg viewBox="0 0 24 24" stroke="#0a2540" stroke-width="1.75"><circle cx="12" cy="12" r="8"/></svg>
      <svg viewBox="0 0 24 24" stroke="#0a2540" stroke-width="1.75"><rect x="4" y="4" width="16" height="16"/></svg>
      <svg viewBox="0 0 24 24" stroke="#0a2540" stroke-width="1.75"><path d="M12 4v16"/></svg>
    </section>
    <section class="features grid-cols-3">
      <article class="card"><h3>Ödeme</h3></article>
      <article class="card"><h3>Faturalama</h3></article>
      <article class="card"><h3>Raporlama</h3></article>
    </section>
    <footer><p>© 2026</p></footer>
    <script>const io = new IntersectionObserver(()=>{});</script>
  </body></html>`;

  const dna = extractDesignDNA(stripeLikeHtml, stripeLikeCss, "https://stripe-example.test/");
  assert.deepEqual(dna.typography.weights, [400, 500, 600, 700, 800]);
  assert.equal(dna.typography.scale.h1Size, "56px");
  assert.equal(dna.typography.scale.h1Weight, "700");
  assert.equal(dna.typography.scale.h1LetterSpacing, "-0.03em");
  assert.equal(dna.layout.headerSticky, true);
  assert.equal(dna.layout.headerGlass, true);
  assert.equal(dna.layout.heroLayout, "split");
  assert.equal(dna.layout.twoToneHeading, true);
  assert.equal(dna.layout.hasEyebrow, true);
  assert.equal(dna.layout.hasLogoStrip, true);
  assert.equal(dna.layout.angledDividers, true);
  assert.ok(dna.layout.sectionFlow.length >= 4);
  assert.equal(dna.graphics.iconStyle, "stroke");
  assert.equal(dna.graphics.strokeWidth, "1.75");
  assert.ok(dna.buttons.some((b) => b.hasArrow === true));
  assert.ok(dna.effects.interactions.some((i) => /Scroll Reveal/i.test(i)));
  assert.ok(dna.effects.interactions.some((i) => /Ok Hareketi/i.test(i)));
});




test("Dot canlı önizlemesi doğrulama duvarını kullanılabilir sayfa olarak sunmaz", async () => {
  const routes = new Map();
  const home = "https://gallery.example.org/";
  registerWebExplorer({
    get: mockFetcher({
      [home]: { body: "<html><body><img src='/photo.jpg'></body></html>" },
      [home+"verify"]: { status:202, body:"<html><body>We need to verify that you're not a robot.</body></html>" },
      [home+"closed"]: { status:403, body:"Forbidden" }
    }),
    route: (method, path, fn) => routes.set(method + " " + path, fn),
    need: (ok, status, message) => { if (!ok) throw Object.assign(new Error(message), { status }); }
  });
  const live = url => routes.get("POST /api/explorer/live")({user:{id:"qa"},body:{url}});
  for (const path of ["verify","closed"]) {
    await assert.rejects(live(home+path), {status:422, message:/ekran görüntüsü/});
  }
  const { page } = await live(home);
  assert.equal(page.finalUrl, home);
  assert.match(page.html, /workshop-image/);
});
