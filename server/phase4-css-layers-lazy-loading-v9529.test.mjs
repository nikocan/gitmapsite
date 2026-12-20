import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, extname } from "node:path";
import { spawn } from "node:child_process";
import vm from "node:vm";

const rootDir = new URL("..", import.meta.url).pathname.replace(/\/$/, "");
const read = (p) => readFileSync(join(rootDir, p), "utf8");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".woff2": "font/woff2",
};

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter(Boolean);
const qaChrome = CHROME_CANDIDATES.find((p) => existsSync(p)) || "";

const LAYERED_FILES = {
  tokens: ["brand/design-system/tokens.css", "spectrum/tokens.css"],
  base: ["brand/motion.css", "catalog/conversation-format.css", "catalog/design-flexibility.css"],
  legacy: [
    "catalog/claude-code-shell.css",
    "spectrum/search-fields.css",
    "catalog/canvas-workspace.css",
    "catalog/appearance-overlays.css",
    "catalog/compact-workspace.css",
    "catalog/reference-controls.css",
    "catalog/dribbble-skin.css",
  ],
  components: [
    "catalog/studio-bag.css",
    "catalog/template-showcase.css",
    "spectrum/sidebar.css",
    "spectrum/work-panel.css",
    "spectrum/connect-pane.css",
    "spectrum/antigravity-flow.css",
    "spectrum/source-cards.css",
    "spectrum/work-journal.css",
    "spectrum/studio-delivery.css",
    "spectrum/info-help.css",
    "spectrum/oti-flow.css",
    "spectrum/multi-repo.css",
    "catalog/gallery.css",
    "catalog/sector-design.css",
    "catalog/image-workspace.css",
    "catalog/workspace-templates.css",
    "catalog/unified-workspace.css",
    "catalog/connector-center.css",
    "catalog/workspace-navigation.css",
    "catalog/workspace-toolbox.css",
    "catalog/studio-icon-bar.css",
    "catalog/studio-live.css",
    "catalog/studio-showcase.css",
    "next-design/studio.css",
    "spectrum/workspace-context-bar.css",
    "spectrum/welcome-auth.css",
    "spectrum/element-tools.css",
    "spectrum/antigravity-workbench.css",
    "spectrum/antigravity-award-showcase.css",
    "spectrum/antigravity-discovery-hub.css",
    "spectrum/assistant-creator.css",
    "spectrum/celebration-fx.css",
    "spectrum/discovery-refresh.css",
    "spectrum/gitmapp-store-page.css",
  ],
  features: [
    "catalog/design-library/library.css",
    "spectrum/agent-mobile-3d.css",
    "spectrum/agent-cloud-mobile.css",
    "spectrum/assistant-ecosystem.css",
    "spectrum/admin-command-studio.css",
    "spectrum/repo-pipeline.css",
    "spectrum/google-workspace.css",
    "spectrum/mail-inbox.css",
    "spectrum/daily-briefing.css",
    "spectrum/download-legal.css",
    "skills/erp.css",
    "skills/core.css",
    "skills/agent-hub.css",
    "skills/reports.css",
    "spectrum/discovery.css",
    "spectrum/agent-phone-studio.css",
    "spectrum/dot-factory.css",
    "spectrum/code-workspace.css",
    "spectrum/server-workspace.css",
    "spectrum/publish-center.css",
    "spectrum/qr-assistant.css",
    "spectrum/field-sales.css",
  ],
};

function checkBalancedBraces(css) {
  let depth = 0, minDepth = 0;
  for (let i = 0; i < css.length; i++) {
    if (css[i] === "/" && css[i + 1] === "*") {
      i += 2;
      while (i < css.length && !(css[i] === "*" && css[i + 1] === "/")) i++;
      i++;
      continue;
    }
    if (css[i] === '"' || css[i] === "'") {
      const q = css[i++];
      while (i < css.length && css[i] !== q) {
        if (css[i] === "\\") i++;
        i++;
      }
      continue;
    }
    if (css[i] === "{") depth++;
    else if (css[i] === "}") {
      depth--;
      if (depth < minDepth) minDepth = depth;
    }
  }
  return depth === 0 && minDepth >= 0;
}

test("v9.52.9 statik sözleşme: @layer sırası, <head> normalizasyonu, 68 katmanlı CSS ve 18 lazy paket", () => {
  const html = read("index.html");
  assert.match(html, /const VERSION="9\.(?:5[2-9]|[6-9]\d)\.\d+";/);
  assert.match(html, /\{v:"9\.52\.(?:9|10)",date:"2026-12-20",items:\[/);
  assert.match(html, /<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com" crossorigin \/>/);

  const layerTag = '<style id="gm-cascade-layers">@layer tokens, base, legacy, components, features, assistant, oti;</style>';
  const layerPos = html.indexOf(layerTag);
  const firstStylesheetPos = html.search(/<link[^>]+rel="stylesheet"/);
  assert.ok(layerPos > 0, "gm-cascade-layers tanımı bulunmalı");
  assert.ok(layerPos < firstStylesheetPos, "@layer sırası ilk <link rel=stylesheet> öncesinde olmalı");

  const bodyHtml = html.slice(html.indexOf("<body>"));
  assert.doesNotMatch(bodyHtml, /<link[^>]+rel=["']stylesheet["']/i, "<body> içinde <link rel=stylesheet> kalmamalı");

  let layeredCount = 0;
  for (const [layer, files] of Object.entries(LAYERED_FILES)) {
    for (const f of files) {
      const css = read(f);
      assert.ok(css.startsWith(`@layer ${layer} {\n`), `${f} '@layer ${layer} {' ile başlamalı`);
      assert.ok(checkBalancedBraces(css), `${f} içinde süslü parantezler dengeli olmalı`);
      assert.equal((css.match(/!important/g) || []).length, 0, `${f} içinde !important kalmamalı`);
      layeredCount++;
    }
  }
  assert.equal(layeredCount, 68, "Tam 68 CSS dosyası @layer ile sarılmış olmalı");
  for (const f of [
    "catalog/clean-workspace.css",
    "catalog/workspace-focus.css",
    "catalog/corporate-ui.css",
    "spectrum/editorial-showcase.css",
  ]) {
    const css = read(f);
    assert.ok(checkBalancedBraces(css), `${f} içinde süslü parantezler dengeli olmalı`);
    assert.equal((css.match(/!important/g) || []).length, 0, `${f} içinde !important kalmamalı`);
  }

  const m = html.match(/const ROUTE_BUNDLES=(\{[\s\S]*?\n\});/);
  assert.ok(m, "ROUTE_BUNDLES tanımı index.html içinde bulunmalı");
  const bundles = vm.runInNewContext(`(${m[1]})`);
  const names = Object.keys(bundles);
  assert.equal(names.length, 18, "18 lazy paket tanımlı olmalı");

  const headHtml = html.slice(0, html.indexOf("</head>"));
  for (const [name, def] of Object.entries(bundles)) {
    for (const cssUrl of def.css || []) {
      const clean = cssUrl.split("?")[0].replace(/^\.\//, "");
      assert.ok(existsSync(join(rootDir, clean)), `${name} CSS eksik: ${clean}`);
      assert.ok(!headHtml.includes(clean), `${clean} artık eager <head> içinde olmamalı`);
    }
    for (const jsUrl of def.js || []) {
      const clean = jsUrl.split("?")[0].replace(/^\.\//, "");
      assert.ok(existsSync(join(rootDir, clean)), `${name} JS eksik: ${clean}`);
      assert.ok(!new RegExp(`<script[^>]+src=["'](?:\\./)?${clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(html), `${clean} artık eager <script> olmamalı`);
    }
  }

  // AccountDeletionDialog & ContentReportDialog açık değilken lazy yükleme tetiklememeli
  assert.match(html, /const AccountDeletionDialog=p=>p\.open\?React\.createElement\(LazyAccountDeletionDialog,p\):null;/);
  assert.match(html, /const ContentReportDialog=p=>p\.open\?React\.createElement\(LazyContentReportDialog,p\):null;/);
});

test("spectrum/route-loader.js birim testleri: tekilleştirme, sıralı JS yükleme, yeniden deneme ve senkron önbellek", async () => {
  const code = read("spectrum/route-loader.js");
  const created = [];
  const loadOrder = [];
  let failNextJs = false;

  const makeEl = (tag) => {
    const listeners = {};
    return {
      tagName: tag.toUpperCase(),
      dataset: {},
      parentNode: null,
      addEventListener(ev, fn) { listeners[ev] = fn; },
      getAttribute(k) { return this[k] || null; },
      _emit(ev) { if (listeners[ev]) listeners[ev](); },
    };
  };

  const sandbox = {
    Map, Set, Promise, Object, Array, Error, String, Math,
    document: {
      head: {
        appendChild(el) {
          el.parentNode = this;
          created.push(el);
          const url = el.src || el.href;
          loadOrder.push(el.tagName + ":" + url);
          queueMicrotask(() => {
            if (el.tagName === "SCRIPT" && failNextJs) {
              failNextJs = false;
              el._emit("error");
            } else {
              el._emit("load");
            }
          });
        },
        removeChild(el) { el.parentNode = null; },
      },
      createElement: makeEl,
      querySelectorAll: () => [],
    },
    window: null,
    module: { exports: {} },
  };
  sandbox.window = sandbox;
  vm.runInNewContext(code, sandbox);
  const loader = sandbox.GMRouteLoader;

  loader.registerBundles({
    alpha: { css: ["a.css?v=1"], js: ["a1.js?v=1", "a2.js?v=1"] },
    flaky: { css: [], js: ["flaky.js?v=1"] },
  });

  // Eşzamanlı çağrılar tekilleşmeli ve JS sırayla yüklenmeli
  await Promise.all([loader.loadBundle("alpha"), loader.loadBundle("alpha")]);
  assert.deepEqual(loadOrder, ["LINK:a.css?v=1", "SCRIPT:a1.js?v=1", "SCRIPT:a2.js?v=1"]);

  // Başarısız betik önbellekten silinmeli ve yeniden deneme başarılı olmalı
  failNextJs = true;
  await assert.rejects(() => loader.loadBundle("flaky"), /Betik yüklenemedi/);
  await loader.loadBundle("flaky");

  // createLazyComponent: senkron önbellekli bileşen flash olmadan doğrudan çizilir
  const FakeReact = {
    useState: (init) => [typeof init === "function" ? init() : init, () => {}],
    useEffect: () => {},
    createElement: (c, p) => ({ c, p }),
    memo: (x) => x,
  };
  const Ready = () => "ok";
  const Cached = loader.createLazyComponent({ React: FakeReact, html: (s, ...v) => [s, v], bundle: "alpha", resolve: () => Ready });
  const rendered = Cached({ id: 7 });
  assert.equal(rendered.c, Ready);
  assert.equal(rendered.p.id, 7);

  // Henüz yüklenmemiş bileşen role="status" yer tutucu gösterir
  const Pending = loader.createLazyComponent({ React: FakeReact, html: (s, ...v) => s.join("") + v.join(""), bundle: "alpha", resolve: () => null, label: "Bekleniyor…" });
  const placeholder = Pending({});
  assert.match(placeholder, /role="status"/);
  assert.match(placeholder, /Bekleniyor…/);
});

test("v9.52.9 Headless Chrome E2E: ilk açılışta lazy paketler indirilmez, rotalarda isteğe bağlı yüklenir", { skip: !qaChrome }, async () => {
  const pageHtml = read("index.html");
  const baseFixture = read("tools/acceptance/v6280-fixture.js").replace("6.28.0", pageHtml.match(/const VERSION="([^"]+)"/)[1]);
  const qaExt = `
  (function(){
    sessionStorage.setItem("gmWelcomeGuest", "1");
    const origFetch = window.fetch.bind(window);
    const jsonRes = (data) => Promise.resolve(new Response(JSON.stringify(data), { status: 200, headers: { "Content-Type": "application/json" } }));
    window.fetch = async (input, options = {}) => {
      const u = new URL(typeof input === "string" ? input : input.url, location.href);
      if (u.pathname === "/api/hub/meta") return jsonRes({ ai: true, services: [], tools: {}, templates: [] });
      if (u.pathname === "/api/hub/agents") return jsonRes({ week: { runs: 0, avgScore: 0 }, agents: [] });
      if (u.pathname === "/api/hub/runs") return jsonRes({ runs: [] });
      if (u.pathname === "/api/reports") return jsonRes({ reports: [], recipients: [] });
      if (u.pathname === "/api/core/sites") return jsonRes({ sites: [] });
      if (u.pathname === "/api/core/meta") return jsonRes({ methods: [], rules: [] });
      if (u.pathname === "/api/mail/accounts") return jsonRes({ accounts: [] });
      return origFetch(input, options);
    };
  })();`;
  const rootHTML = pageHtml.replace(/<link[^>]+fonts\.(googleapis|gstatic)[^>]+>/g, "");

  const servedPaths = new Set();
  const server = createServer((req, res) => {
    const u = new URL(req.url, "http://127.0.0.1");
    servedPaths.add(u.pathname);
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
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    res.writeHead(200, { "Content-Type": MIME[extname(fp)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(readFileSync(fp));
  });

  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const profileDir = mkdtempSync(join(tmpdir(), "gm-v9529-chrome-"));
  const chrome = spawn(qaChrome, [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    "--no-first-run",
    "--no-default-browser-check",
    "--remote-debugging-port=0",
    `--user-data-dir=${profileDir}`,
    "about:blank",
  ], { stdio: ["ignore", "pipe", "pipe"] });

  let wsUrl = "";
  let stderrBuf = "";
  chrome.stderr.on("data", (d) => {
    stderrBuf += d.toString();
    const m = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
    if (m) wsUrl = m[1];
  });
  const deadline = Date.now() + 12000;
  while (!wsUrl && Date.now() < deadline) await new Promise((r) => setTimeout(r, 80));
  if (!wsUrl) {
    chrome.kill("SIGKILL");
    server.close();
    rmSync(profileDir, { recursive: true, force: true });
    throw new Error("Chrome CDP başlatılamadı: " + stderrBuf);
  }

  const ws = new WebSocket(wsUrl);
  let seq = 1;
  const pending = new Map();
  const pageErrors = [];
  const consoleErrors = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(String(ev.data));
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    } else if (msg.method === "Runtime.exceptionThrown") {
      pageErrors.push(msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text || "exception");
    } else if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
      consoleErrors.push((msg.params.args || []).map((a) => a.value || a.description || "").join(" "));
    }
  };
  await new Promise((r) => ws.addEventListener("open", r, { once: true }));
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const id = seq++;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify(sessionId ? { id, method, params, sessionId } : { id, method, params }));
  });

  try {
    const { targetId } = await send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    await send("Page.enable", {}, sessionId);
    await send("Runtime.enable", {}, sessionId);
    await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }, sessionId);

    const evalJs = async (expression) => {
      const res = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, sessionId);
      if (res.exceptionDetails) throw new Error(res.exceptionDetails.text || "eval error");
      return res.result?.value;
    };

    await send("Page.navigate", { url: baseUrl + "/#ana" }, sessionId);
    await new Promise((r) => setTimeout(r, 1500));

    // 1. İlk açılışta hiçbir lazy JS paketi indirilmemeli
    const initialResources = await evalJs(`performance.getEntriesByType("resource").map(e => new URL(e.name).pathname)`);
    const mustDefer = [
      "/spectrum/field-sales.js",
      "/spectrum/dot-factory.js",
      "/spectrum/agent-phone-studio.js",
      "/spectrum/admin-command-studio.js",
      "/spectrum/publish-center.js",
      "/spectrum/mail-inbox.js",
      "/spectrum/code-workspace.js",
      "/spectrum/server-workspace.js",
      "/spectrum/github-panel.js",
      "/spectrum/repo-pipeline.js",
      "/skills/reports-panel.js",
      "/skills/agent-hub.js",
      "/skills/core-panel.js",
      "/skills/engineering.js",
      "/catalog/design-library/library.js",
      "/spectrum/download-legal.js",
      "/spectrum/discovery.js",
      "/spectrum/qr-assistant.js",
    ];
    for (const p of mustDefer) {
      assert.ok(!initialResources.includes(p), `İlk açılışta (${p}) lazy yüklenmeliydi, indirildi!`);
    }

    // 2. Masaüstü #ana taşma kontrolü ve <head> @layer doğrulaması
    const initialMeta = await evalJs(`({
      bodyLinks: document.querySelectorAll('body link[rel="stylesheet"]').length,
      hasLayerDecl: !!document.getElementById('gm-cascade-layers'),
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth
    })`);
    assert.equal(initialMeta.bodyLinks, 0);
    assert.equal(initialMeta.hasLayerDecl, true);
    assert.ok(initialMeta.overflowX <= 1, "Masaüstü #ana yatay taşma olmamalı: " + initialMeta.overflowX);

    // 3. Lazy rotalara git ve isteğe bağlı yüklenip hatasız çizildiğini doğrula
    const routes = [
      ["saha", "/spectrum/field-sales.js"],
      ["dot-fabrika", "/spectrum/dot-factory.js"],
      ["ekosistem", "/spectrum/dot-factory.js"],
      ["posta", "/spectrum/mail-inbox.js"],
      ["efektler", "/spectrum/discovery.js"],
      ["indir", "/spectrum/download-legal.js"],
      ["qr-asistan", "/spectrum/qr-assistant.js"],
      ["raporlar", "/skills/reports-panel.js"],
      ["ajanlar", "/skills/agent-hub.js"],
      ["core", "/skills/core-panel.js"],
      ["muhendis", "/skills/engineering.js"],
      ["sablonlar", "/catalog/design-library/library.js"],
    ];
    for (const [hash, expectedAsset] of routes) {
      await evalJs(`location.hash = "#${hash}"`);
      const routeDeadline = Date.now() + 3000;
      while (Date.now() < routeDeadline) {
        if (servedPaths.has(expectedAsset)) break;
        await new Promise((r) => setTimeout(r, 80));
      }
      assert.ok(
        servedPaths.has(expectedAsset),
        `#${hash} rotasında ${expectedAsset} yüklenmeliydi (pageErrors: ${pageErrors.join(" | ")}; consoleErrors: ${consoleErrors.join(" | ")})`
      );
      let textLen = 0;
      const renderDeadline = Date.now() + 2000;
      while (Date.now() < renderDeadline) {
        textLen = await evalJs(`(document.querySelector(".view-in")?.innerText || "").trim().length`);
        if (textLen > 10) break;
        await new Promise((r) => setTimeout(r, 80));
      }
      assert.ok(textLen > 10, `#${hash} içeriği boş olmamalı (pageErrors: ${pageErrors.join(" | ")}; consoleErrors: ${consoleErrors.join(" | ")})`);
    }

    // 4. Mobil 390×844 taşma kontrolü
    await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }, sessionId);
    await evalJs(`location.hash = "#ana"`);
    await new Promise((r) => setTimeout(r, 500));
    const mobileOverflow = await evalJs(`document.documentElement.scrollWidth - document.documentElement.clientWidth`);
    assert.ok(mobileOverflow <= 2, "Mobil #ana yatay taşma olmamalı: " + mobileOverflow);

    const realConsoleErrors = consoleErrors.filter((e) => !/ERR_CONNECTION|Failed to fetch|fonts\.|404|status of 404/i.test(e));
    assert.deepEqual(pageErrors, [], "Sayfa hatası olmamalı: " + pageErrors.join("; "));
    assert.deepEqual(realConsoleErrors, [], "Konsol hatası olmamalı: " + realConsoleErrors.join("; "));
  } finally {
    ws.close();
    chrome.kill("SIGKILL");
    await new Promise((r) => setTimeout(r, 150));
    server.close();
    try { rmSync(profileDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }); } catch {}
  }
});
