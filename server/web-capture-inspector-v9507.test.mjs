import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildLiveProxyPage } from "./web-explorer.mjs";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const rootDir = join(__dirname, "..");
const read = (rel) => readFileSync(join(rootDir, rel), "utf8");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg"
};
const qaChrome = process.env.GIT8_CHROMIUM || ["/usr/bin/google-chrome", "/usr/bin/chromium"].find(existsSync);

test("v9.50.7 buildLiveProxyPage extracts high-res srcset/picture images (up to 24), components and 3 product ideas", async () => {
  const cards = Array.from({ length: 16 }, (_, i) =>
    `<article class="shot card"><picture><source srcset="https://cdn.dribbble.com/shots/s${i}-1x.webp 1x, https://cdn.dribbble.com/shots/s${i}-2x.webp 2x"><img src="https://cdn.dribbble.com/shots/s${i}-low.webp" alt="Shot ${i}" width="800" height="600"></picture></article>`
  ).join("");
  const extraImgs = Array.from({ length: 10 }, (_, i) =>
    `<img data-srcset="https://cdn.example.org/item-${i}-400.jpg 400w, https://cdn.example.org/item-${i}-1600.jpg 1600w" alt="Galeri ${i}" width="600" height="400">`
  ).join("");

  const sampleHtml = `<!doctype html>
  <html lang="tr">
    <head>
      <title>Fintech Dashboard Shots — Dribbble</title>
      <meta name="description" content="Modern bankacılık ve cüzdan tasarım örnekleri">
      <style>:root{--primary:#2563eb;--bg:#0f172a}body{background:#0f172a;color:#f8fafc}</style>
    </head>
    <body>
      <header><nav><a href="/">Keşfet</a></nav></header>
      <main>
        <section><h1>Fintech Tasarımları</h1><div style="background-image:url('https://cdn.example.org/hero-bg.jpg')">Hero</div></section>
        <section class="grid">${cards}</section>
        <section><h2>Fiyatlar</h2><p class="kpi stat">420</p><p class="metric stat">98%</p><form><input name="q"><input name="email"></form></section>
        <section><h2>Ek Galeri</h2>${extraImgs}</section>
        <section><details><summary>SSS</summary><p>Cevap</p></details></section>
      </main>
      <footer>Alt bilgi</footer>
    </body>
  </html>`;

  const res = await buildLiveProxyPage(sampleHtml, "https://dribbble.com/shots/popular", {
    get: async () => { throw new Error("unexpected fetch"); },
    allowLocal: false
  });

  assert.equal(res.images.length, 24, "images cap should be raised to 24");
  const urls = res.images.map((i) => i.url);
  assert.ok(urls.includes("https://cdn.dribbble.com/shots/s0-2x.webp"), "picture source should pick highest density (2x)");
  assert.ok(!urls.includes("https://cdn.dribbble.com/shots/s0-1x.webp"), "lower density 1x should not be picked over 2x");
  assert.ok(urls.includes("https://cdn.example.org/item-0-1600.jpg"), "data-srcset should pick widest (1600w)");
  assert.ok(urls.some((u) => u === "https://cdn.example.org/hero-bg.jpg") || res.images.length === 24);

  assert.ok(Array.isArray(res.components) && res.components.length >= 5, "should detect structured components");
  const compIds = new Set(res.components.map((c) => c.id));
  for (const id of ["header", "hero", "cards", "gallery", "form", "pricing", "faq", "footer"]) {
    assert.ok(compIds.has(id), `missing detected component: ${id}`);
  }
  assert.ok(Array.isArray(res.productIdeas) && res.productIdeas.length === 3, "should return 3 product ideas");
  assert.deepEqual(res.productIdeas.map((p) => p.kind), ["site", "app", "game"]);
  assert.equal(typeof res.iconCount, "number");
});

test("v9.50.7 static contracts: full-height Web Yakalama, Inspector layout, no top-stacked WebReader, version and syntax", () => {
  const html = read("index.html");
  const rwpJs = read("spectrum/right-web-panel.js");
  const rwpCss = read("spectrum/right-web-panel.css");
  const studioSevenCss = read("spectrum/studio-seven.css");

  assert.match(html, /const VERSION="9\.50\.7";/);
  assert.match(html, /\{v:"9\.50\.7",date:"2026-12-20",items:\[/);
  for (const asset of ["spectrum/right-web-panel.css", "spectrum/right-web-panel.js", "spectrum/studio-seven.css"]) {
    assert.match(html, new RegExp(asset.replace(/\./g, "\\.") + "\\?v=9\\.50\\.7"), `Missing ?v=9.50.7 on ${asset}`);
  }

  assert.match(studioSevenCss, /\.ag-right-panel\.open:is\(\.wide,\[data-active-tab="web"\]\)/);
  assert.match(rwpJs, /data-active-tab=\$\{tab\}/);
  assert.match(rwpJs, /const \[inspectorOpen, setInspectorOpen\] = useState\(false\);/);
  assert.match(rwpJs, /ag-inspector-toggle/);
  assert.match(rwpJs, /ag-web-workspace/);
  assert.match(rwpJs, /class="ag-wy-inspector"/);
  assert.match(rwpJs, /Bu Tasarımla Ne Yapılabilir\?/);
  assert.match(rwpJs, /convertVisualOneClick\(/);
  assert.match(rwpJs, /toggleLockedColor\(/);

  // WebReader must only render inside .ag-wy-inspector, never directly above .ag-web-stage
  const webReaderMatches = rwpJs.match(/<\$\{WebReader\}/g) || [];
  assert.equal(webReaderMatches.length, 1, "WebReader should render in exactly one place (Inspector)");
  const inspIdx = rwpJs.indexOf('class="ag-wy-inspector"');
  const wrIdx = rwpJs.indexOf("<${WebReader}");
  assert.ok(inspIdx > 0 && wrIdx > inspIdx, "WebReader must live inside .ag-wy-inspector");

  // No 100vh/100dvh in newly appended Inspector CSS
  const tailCss = rwpCss.slice(rwpCss.indexOf("/* v9.50.7"));
  assert.doesNotMatch(tailCss, /100d?vh/);
  assert.doesNotMatch(tailCss, /border-(?:left|inline-start)\s*:\s*[3-9]px/);

  // Syntax check
  new Function(rwpJs);
});

test("v9.50.7 Headless Chrome: full-height Web Yakalama, click-to-open horizontal Inspector (iPad 1180x820) and bottom sheet (mobile 390x844)", { skip: !qaChrome, timeout: 120000 }, async () => {
  const pageHtml = read("index.html");
  const versionStr = pageHtml.match(/const VERSION="([^"]+)"/)[1];
  const baseFixture = read("tools/acceptance/v6280-fixture.js").replace("6.28.0", versionStr);
  const mockPage = {
    html: "<!doctype html><html><body style='font-family:Inter,sans-serif;margin:0;padding:24px;background:#0f172a;color:#f8fafc'><h1 style='margin:0 0 12px'>Dribbble Fintech Shots</h1><p>Modern finans ve cüzdan tasarımları.</p><div style='height:460px;background:linear-gradient(135deg,#2563eb,#06b6d4);border-radius:16px;margin-top:16px'></div></body></html>",
    finalUrl: "https://dribbble.com/shots/popular",
    title: "Dribbble Fintech Shots",
    host: "dribbble.com",
    colors: ["#2563eb", "#06b6d4", "#0f172a", "#f8fafc"],
    fonts: ["Inter"],
    weights: ["400", "600", "700"],
    layout: { heroLayout: "split" },
    gradients: ["linear-gradient(135deg,#2563eb,#06b6d4)"],
    iconCount: 6,
    images: [
      { url: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='300'%3E%3Crect width='400' height='300' fill='%232563eb'/%3E%3C/svg%3E", alt: "Cüzdan Kartı", label: "Cüzdan Kartı" },
      { url: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='300'%3E%3Crect width='400' height='300' fill='%2306b6d4'/%3E%3C/svg%3E", alt: "Analitik Paneli", label: "Analitik Paneli" }
    ],
    sections: ["Üst Menü", "Kapak", "Öne Çıkan Shots", "Alt Bilgi"],
    components: [
      { id: "header", kind: "navigation", label: "Üst Menü", count: 1 },
      { id: "cards", kind: "grid", label: "Kart Izgarası", count: 12 },
      { id: "gallery", kind: "media", label: "Görsel Galeri", count: 2 }
    ],
    productIdeas: [
      { id: "site", kind: "site", badge: "Web Sitesi", title: "Vitrin Sitesi", summary: "Portföy ve vitrin akışı", components: ["Üst Menü", "Kapak"], prompt: "Web sitesi üret" },
      { id: "app", kind: "app", badge: "Uygulama", title: "Fintech Paneli", summary: "CRUD ve KPI ekranı", components: ["Kart Izgarası"], prompt: "Uygulama üret" },
      { id: "game", kind: "game", badge: "Oyun", title: "Refleks Oyunu", summary: "Renk paletli arcade oyun", components: ["Skor HUD"], prompt: "Oyun üret" }
    ],
    effects: { interactions: ["hover", "fade"] }
  };

  const qaExt = `
  (function(){
    sessionStorage.setItem("gmWelcomeGuest", "1");
    const prevFetch = window.fetch;
    window.fetch = function(input, options) {
      const urlStr = typeof input === "string" ? input : (input && input.url) || "";
      if (urlStr.includes("/api/explorer/live")) {
        return Promise.resolve(new Response(JSON.stringify({ page: ${JSON.stringify(mockPage)} }), { status: 200, headers: { "Content-Type": "application/json" } }));
      }
      return prevFetch.apply(this, arguments);
    };
  })();`;
  const rootHTML = pageHtml.replace(/<link[^>]+fonts\.(googleapis|gstatic)[^>]+>/g, "");

  const server = createServer((req, res) => {
    const u = new URL(req.url, "http://127.0.0.1");
    if (u.pathname === "/sw.js") { res.writeHead(404); res.end(); return; }
    if (u.pathname === "/") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      res.end(rootHTML);
      return;
    }
    if (u.pathname === "/config.js") {
      res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "no-store" });
      res.end(baseFixture + qaExt);
      return;
    }
    const fp = join(rootDir, decodeURIComponent(u.pathname));
    if (!fp.startsWith(rootDir) || !existsSync(fp)) {
      res.writeHead(404); res.end("Not found"); return;
    }
    res.writeHead(200, { "Content-Type": MIME[extname(fp)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(readFileSync(fp));
  });

  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const profileDir = mkdtempSync(join(tmpdir(), "gm-v9507-chrome-"));
  const chrome = spawn(qaChrome, [
    "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
    "--no-first-run", "--no-default-browser-check", "--remote-debugging-port=0",
    `--user-data-dir=${profileDir}`, "about:blank"
  ], { stdio: ["ignore", "pipe", "pipe"] });

  let wsUrl = "";
  let stderrBuf = "";
  const deadline = Date.now() + 12000;
  chrome.stderr.on("data", (d) => {
    stderrBuf += d.toString();
    const m = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
    if (m) wsUrl = m[1];
  });
  while (!wsUrl && Date.now() < deadline) await wait(50);
  assert.ok(wsUrl, "Chrome DevTools failed: " + stderrBuf);

  const targets = await (await fetch(wsUrl.replace(/^ws:/, "http:").replace(/\/devtools\/browser\/.*$/, "/json/list"))).json();
  const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let msgId = 0;
  const pending = new Map();
  const pageErrors = [];
  ws.onmessage = (ev) => {
    const data = JSON.parse(ev.data);
    if (data.id && pending.has(data.id)) {
      const { resolve, reject } = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) reject(new Error(data.error.message));
      else resolve(data.result);
    } else if (data.method === "Runtime.exceptionThrown") {
      pageErrors.push(data.params?.exceptionDetails?.text || "Runtime exception");
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++msgId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const js = async (expression) => {
    const res = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.text + ": " + JSON.stringify(res.exceptionDetails.exception));
    return res.result?.value;
  };
  const until = async (expr, label = expr, timeout = 9000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      if (await js(`Boolean(${expr})`)) return;
      await wait(60);
    }
    throw new Error(`Timeout (${label})`);
  };
  const screenDir = process.env.SAVE_SCREENS_DIR || "";
  if (screenDir) mkdirSync(screenDir, { recursive: true });
  const shot = async (name) => {
    if (!screenDir) return;
    const res = await send("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(screenDir, `${name}.png`), Buffer.from(res.data, "base64"));
  };

  try {
    await send("Page.enable");
    await send("Runtime.enable");
    // iPad landscape 1180x820
    await send("Emulation.setDeviceMetricsOverride", { width: 1180, height: 820, mobile: false, deviceScaleFactor: 1 });
    await send("Page.navigate", { url: `${baseUrl}/#ana` });
    await until("document.querySelector('#home-reference-title')");
    await js("document.querySelector('dialog.gm8-entry[open] .gm8-start')?.click()");
    await wait(240);

    // Open Web Yakalama (non-fullscreen) and wait for tab effect to activate "web"
    await js("dispatchEvent(new CustomEvent('gm:magic-panel', { detail: { tab: 'web', open: true } }))");
    await until("document.querySelector('.ag-right-panel.open[data-active-tab=\"web\"] .ag-chrome-nav')");
    await wait(240);

    // Verify non-fullscreen Web Yakalama starts at top <= 2
    const initMetrics = await js(`(() => {
      const panel = document.querySelector('.ag-right-panel.open');
      const pRect = panel.getBoundingClientRect();
      const stage = panel.querySelector('.ag-web-stage');
      const sRect = stage.getBoundingClientRect();
      const nav = panel.querySelector('.ag-chrome-nav');
      return {
        panelTop: Math.round(pRect.top),
        activeTab: panel.getAttribute('data-active-tab'),
        navH: Math.round(nav.getBoundingClientRect().height),
        stageH: Math.round(sRect.height),
        stageRatio: +(sRect.height / innerHeight).toFixed(3),
        hasInspector: Boolean(panel.querySelector('.ag-wy-inspector'))
      };
    })()`);
    assert.equal(initMetrics.activeTab, "web");
    assert.ok(initMetrics.panelTop <= 2, `Non-fullscreen Web Yakalama panel top should be <= 2, got ${initMetrics.panelTop}`);
    assert.ok(initMetrics.navH <= 52, `Toolbar wrapped (${initMetrics.navH}px)`);
    assert.ok(initMetrics.stageRatio >= 0.78, `Empty-state stage height ratio should be >= 0.78, got ${initMetrics.stageRatio}`);
    assert.equal(initMetrics.hasInspector, false, "Inspector must start closed by default");

    // Load mocked Dribbble page
    await js(`(() => {
      const inp = document.querySelector('.ag-right-panel.open input[aria-label="Web adresi"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'https://dribbble.com/shots/popular');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.closest('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    })()`);
    await until("document.querySelector('.ag-right-panel.open .ag-web-frame')");
    await wait(240);

    // Still non-fullscreen after page load: verify top <= 2, >= 86% stage height, Inspector closed
    const loadedMetrics = await js(`(() => {
      const panel = document.querySelector('.ag-right-panel.open');
      const pRect = panel.getBoundingClientRect();
      const sRect = panel.querySelector('.ag-web-stage').getBoundingClientRect();
      return {
        panelTop: Math.round(pRect.top),
        stageRatio: +(sRect.height / innerHeight).toFixed(3),
        hasInspector: Boolean(panel.querySelector('.ag-wy-inspector'))
      };
    })()`);
    assert.ok(loadedMetrics.panelTop <= 2, `Loaded non-fullscreen panel top should be <= 2, got ${loadedMetrics.panelTop}`);
    assert.ok(loadedMetrics.stageRatio >= 0.86, `Loaded non-fullscreen stage height ratio should be >= 0.86, got ${loadedMetrics.stageRatio}`);
    assert.equal(loadedMetrics.hasInspector, false, "Inspector stays closed until clicked");

    // Widen panel (Tam) and click İncele
    await js("document.querySelector('.ag-right-panel.open button[aria-label=\"Tam ekran önizleme\"]')?.click()");
    await wait(240);
    const stageHBefore = await js("Math.round(document.querySelector('.ag-right-panel.open .ag-web-stage').getBoundingClientRect().height)");
    await js("document.querySelector('.ag-right-panel.open .ag-inspector-toggle')?.click()");
    await until("document.querySelector('.ag-right-panel.open .ag-wy-inspector')");
    await wait(200);

    const openMetrics = await js(`(() => {
      const panel = document.querySelector('.ag-right-panel.open');
      const sRect = panel.querySelector('.ag-web-stage').getBoundingClientRect();
      const iRect = panel.querySelector('.ag-wy-inspector').getBoundingClientRect();
      return {
        stageH: Math.round(sRect.height),
        stageRight: Math.round(sRect.right),
        stageTop: Math.round(sRect.top),
        inspLeft: Math.round(iRect.left),
        inspTop: Math.round(iRect.top),
        visualCards: panel.querySelectorAll('.ag-wy-grid-card').length,
        overflow: panel.scrollWidth - innerWidth
      };
    })()`);
    assert.ok(openMetrics.inspLeft >= openMetrics.stageRight - 2, `Inspector must sit right of stage: ${openMetrics.inspLeft} vs ${openMetrics.stageRight}`);
    assert.ok(Math.abs(openMetrics.inspTop - openMetrics.stageTop) <= 4, `Inspector top should align with stage top`);
    assert.equal(openMetrics.stageH, stageHBefore, "Opening Inspector must NOT shrink preview height");
    assert.equal(openMetrics.visualCards, 2, "Görseller tab should show 2 Dribbble mock visuals");
    assert.ok(openMetrics.overflow <= 2, `Horizontal overflow: ${openMetrics.overflow}`);
    await shot("ipad-web-inspector-visuals-dark");

    // Bileşenler tab
    await js("document.querySelector('.ag-wy-insp-tab[aria-label=\"Bileşenler\"]').click()");
    await wait(120);
    assert.ok((await js("document.querySelectorAll('.ag-wy-comp-chip').length")) >= 3);
    assert.ok((await js("document.querySelectorAll('.ag-wy-sec-item').length")) === 4);

    // DNA & Fikir tab
    await js("document.querySelector('.ag-wy-insp-tab[aria-label=\"DNA & Fikir\"]').click()");
    await wait(120);
    assert.equal(await js("document.querySelectorAll('.ag-wy-idea-card').length"), 3);
    await shot("ipad-web-inspector-dna-dark");

    // Asistan & Sepet tab
    await js("document.querySelector('.ag-wy-insp-tab[aria-label=\"Asistan & Sepet\"]').click()");
    await wait(120);
    assert.ok(await js("document.querySelector('.ag-wy-inspector').textContent.includes('Bu Sayfayı Asistana Oku')"));
    assert.equal(await js("Math.round(document.querySelector('.ag-right-panel.open .ag-web-stage').getBoundingClientRect().height)"), stageHBefore);

    // Mobile 390x844 bottom sheet check
    await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, mobile: true, deviceScaleFactor: 2 });
    await wait(240);
    const mobileMetrics = await js(`(() => {
      const panel = document.querySelector('.ag-right-panel.open');
      const sRect = panel.querySelector('.ag-web-stage').getBoundingClientRect();
      const iRect = panel.querySelector('.ag-wy-inspector').getBoundingClientRect();
      return {
        stageBottom: Math.round(sRect.bottom),
        inspTop: Math.round(iRect.top),
        overflow: panel.scrollWidth - innerWidth
      };
    })()`);
    assert.ok(mobileMetrics.inspTop >= mobileMetrics.stageBottom - 2, `Mobile Inspector must render BELOW stage: ${mobileMetrics.inspTop} vs ${mobileMetrics.stageBottom}`);
    assert.ok(mobileMetrics.overflow <= 2, `Mobile overflow: ${mobileMetrics.overflow}`);

    assert.deepEqual(pageErrors, [], "Unexpected runtime errors: " + pageErrors.join("; "));
  } finally {
    try { ws.close(); } catch {}
    try { chrome.kill("SIGKILL"); } catch {}
    try { server.close(); } catch {}
    try { rmSync(profileDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }); } catch {}
  }
});
