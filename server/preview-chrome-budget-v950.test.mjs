import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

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

test("v9.50.0 compact preview chrome & Option B popovers static contracts", () => {
  const indexHtml = read("index.html");
  const rwpJs = read("spectrum/right-web-panel.js");
  const rwpCss = read("spectrum/right-web-panel.css");
  const studioSevenCss = read("spectrum/studio-seven.css");
  const dotJs = read("spectrum/dot.js");
  const otiWsCss = read("spectrum/oti-workspace.css");

  // Version & CHANGELOG & cache-busting
  assert.match(indexHtml, /const VERSION="9\.(?:5\d|[6-9]\d)\.\d+";/);
  assert.match(indexHtml, /\{v:"9\.50\.1",date:"2026-12-20",items:\[/);
  for (const asset of [
    "spectrum/right-web-panel.css",
    "spectrum/right-web-panel.js",
    "spectrum/studio-seven.css",
    "spectrum/dot.js",
    "spectrum/oti-workspace.css"
  ]) {
    const escaped = asset.replace(/\./g, "\\.");
    assert.match(indexHtml, new RegExp(escaped + "\\?v=9\\.(?:5\\d|[6-9]\\d)\\.\\d+"), `Missing ?v>=9.50.0 on ${asset}`);
  }

  // Right Web Panel: permanent stacked bars removed, Option B popovers present
  assert.doesNotMatch(rwpJs, /class="gm-official"/);
  assert.doesNotMatch(rwpJs, /class="ag-reference-bar"/);
  assert.doesNotMatch(rwpJs, /class="ag-live-dna-bar"/);
  assert.doesNotMatch(rwpJs, /class="ag-queue-bar"/);
  assert.ok(rwpJs.includes("ag-web-popover"));
  assert.ok(rwpJs.includes("Tasarım ve sayfa araçları"));
  assert.ok(rwpJs.includes("Tasarım DNA ve yakalama"));
  assert.ok(rwpJs.includes("showStrip = tabs.length > 1 || split"));
  assert.ok(rwpJs.includes('setWebPopover("tools");\n      setBmPopOpen(true);'));

  // Fullscreen covers top bar
  assert.match(studioSevenCss, /\.ag-right-panel\.open:not\(\.fullscreen\)/);
  assert.match(studioSevenCss, /\.ag-right-panel\.open\.fullscreen\s*\{[^}]*top:\s*0!important/);
  assert.match(rwpCss, /\.ag-chrome-nav\s*\{[^}]*flex-wrap:\s*nowrap/);
  assert.doesNotMatch(rwpCss, /@container gm-pane \(max-width:605px\)/);

  // Oti Tasarım: repo picker in header, no permanent quickbar footer, Option B popover + default 2-pane
  assert.ok(!dotJs.includes("oti-design-quickbar"), "permanent quickbar footer must be removed");
  assert.ok(dotJs.includes("oti-design-quick-pop"));
  assert.ok(dotJs.includes('data-dev-in-design=${showDevInDesign ? "open" : "collapsed"}'));
  const headSlice = dotJs.slice(dotJs.indexOf('<header class="gm-dot-head">'), dotJs.indexOf("</header>", dotJs.indexOf('<header class="gm-dot-head">')));
  assert.ok(headSlice.includes("gm-dot-ctx-wrap"), ".gm-dot-ctx-wrap must live inside .gm-dot-head");
  assert.match(otiWsCss, /data-dev-in-design="collapsed"/);
  assert.match(otiWsCss, /\.oti-design-quick-pop/);

  // Syntax check edited JS files
  new Function(rwpJs);
  new Function(dotJs);
});

test("v9.50.0 Headless Chrome chrome budget: iPad 1180x820 & Desktop 1440x900", { skip: !qaChrome, timeout: 120000 }, async () => {
  const pageHtml = read("index.html");
  const versionStr = pageHtml.match(/const VERSION="([^"]+)"/)[1];
  const baseFixture = read("tools/acceptance/v6280-fixture.js").replace("6.28.0", versionStr);
  const qaExt = `
  (function(){
    sessionStorage.setItem("gmWelcomeGuest", "1");
    sessionStorage.setItem("gmOtiPaneLayout", "studio3");
    localStorage.setItem("gms_studioPrefs", JSON.stringify({ mode: "hizli", autoMode: false, kind: "app" }));
    const prevFetch = window.fetch;
    window.fetch = function(input, options) {
      const urlStr = typeof input === "string" ? input : (input && input.url) || "";
      if (urlStr.includes("/api/explorer/live")) {
        return Promise.resolve(new Response(JSON.stringify({
          page: {
            html: "<!doctype html><html><body style='font-family:Inter,sans-serif;margin:0;padding:24px;background:#fff;color:#111'><h1 style='margin:0 0 12px'>Ornek Magaza</h1><p>Canli web onizleme sahnesi — genis gorunum.</p><div style='height:460px;background:linear-gradient(135deg,#0f766e,#10b981);border-radius:16px;margin-top:16px;display:grid;place-items:center;color:#fff;font-size:28px;font-weight:700'>Hero Banner</div></body></html>",
            finalUrl: "https://example.org/",
            title: "Örnek Mağaza",
            host: "example.org",
            colors: ["#0f766e", "#10b981", "#ffffff", "#111111"],
            fonts: ["Inter"],
            weights: ["400", "600", "700"],
            layout: { heroLayout: "split" },
            gradients: ["linear-gradient(135deg,#0f766e,#10b981)"],
            effects: { interactions: ["hover", "fade"] }
          }
        }), { status: 200, headers: { "Content-Type": "application/json" } }));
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
    if (u.pathname === "/api/explorer/live") {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({
        page: {
          html: "<!doctype html><html><body style='font-family:Inter,sans-serif;margin:0;padding:24px;background:#fff;color:#111'><h1 style='margin:0 0 12px'>Ornek Magaza</h1><p>Canli web onizleme sahnesi.</p><div style='height:420px;background:linear-gradient(135deg,#0f766e,#10b981);border-radius:16px;margin-top:16px'></div></body></html>",
          finalUrl: "https://example.org/",
          title: "Örnek Mağaza",
          host: "example.org",
          colors: ["#0f766e", "#10b981", "#ffffff", "#111111"],
          fonts: ["Inter"],
          weights: ["400", "600", "700"],
          layout: { heroLayout: "split" },
          gradients: ["linear-gradient(135deg,#0f766e,#10b981)"],
          effects: { interactions: ["hover", "fade"] }
        }
      }));
      return;
    }
    const fp = join(rootDir, decodeURIComponent(u.pathname));
    if (!fp.startsWith(rootDir) || !existsSync(fp)) {
      res.writeHead(404); res.end("Not found"); return;
    }
    const ext = extname(fp);
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(readFileSync(fp));
  });

  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const profileDir = mkdtempSync(join(tmpdir(), "gm-v950-chrome-"));
  const chrome = spawn(qaChrome, [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    "--no-first-run",
    "--no-default-browser-check",
    "--remote-debugging-port=0",
    `--user-data-dir=${profileDir}`,
    "about:blank"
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

  const pagesRes = await fetch(wsUrl.replace(/^ws:/, "http:").replace(/\/devtools\/browser\/.*$/, "/json/list"));
  const targets = await pagesRes.json();
  const pageTarget = targets.find((t) => t.type === "page");
  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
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
  const setAppearance = async (mode) => {
    await js(`(() => {
      const m = ${JSON.stringify(mode)};
      window.GitmappAppearance?.setPreference?.(m);
      const dark = m === "dark";
      document.documentElement.setAttribute("data-spectrum", dark ? "dark" : "light");
      document.documentElement.setAttribute("data-appearance", dark ? "dark" : "light");
      document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
      document.documentElement.classList.toggle("light", !dark);
      document.getAnimations?.().forEach(a => { try { a.finish(); } catch {} });
    })()`);
    await wait(240);
  };

  try {
    await send("Page.enable");
    await send("Runtime.enable");
    // iPad landscape 1180x820
    await send("Emulation.setDeviceMetricsOverride", { width: 1180, height: 820, mobile: false, deviceScaleFactor: 1 });
    await send("Page.navigate", { url: `${baseUrl}/#ana` });
    await until("document.querySelector('#home-reference-title')");
    await js("document.querySelector('dialog.gm8-entry[open] .gm8-start')?.click()");
    await wait(260);
    await setAppearance("dark");

    // 1. Open Right Panel -> Web tab -> Fullscreen on iPad (1180x820)
    await js("dispatchEvent(new CustomEvent('gm:magic-panel', { detail: { tab: 'web', open: true } }))");
    await until("document.querySelector('.ag-right-panel.open .ag-chrome-nav')");
    await wait(260);
    await js("document.querySelector('.ag-right-panel.open button[aria-label=\"Tam ekran önizleme\"]')?.click()");
    await wait(260);

    // Load a live mocked page so we also check no .gm-official or .ag-live-dna-bar appears
    await js(`(() => {
      const inp = document.querySelector('.ag-right-panel.open input[aria-label="Web adresi"]');
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(inp, 'https://example.org/');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.closest('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    })()`);
    await until("document.querySelector('.ag-right-panel.open .ag-web-frame')");
    await wait(260);

    const webSingle = await js(`(() => {
      const panel = document.querySelector('.ag-right-panel.open.fullscreen');
      const pRect = panel.getBoundingClientRect();
      const strip = panel.querySelector('.gm-web-strip');
      const nav = panel.querySelector('.ag-chrome-nav');
      const nRect = nav.getBoundingClientRect();
      const stage = panel.querySelector('.ag-web-stage');
      const sRect = stage.getBoundingClientRect();
      return {
        panelTop: Math.round(pRect.top),
        panelH: Math.round(pRect.height),
        hasStrip: Boolean(strip),
        hasOfficial: Boolean(panel.querySelector('.gm-official')),
        hasRefBar: Boolean(panel.querySelector('.ag-reference-bar')),
        hasDnaBar: Boolean(panel.querySelector('.ag-live-dna-bar')),
        navH: Math.round(nRect.height),
        chromeAboveStage: Math.round(sRect.top - pRect.top),
        stageH: Math.round(sRect.height),
        stageRatio: +(sRect.height / innerHeight).toFixed(3),
        vh: innerHeight
      };
    })()`);
    assert.ok(webSingle.panelTop <= 2, `Fullscreen right panel top should be <= 2, got ${webSingle.panelTop}`);
    assert.ok(webSingle.panelH >= webSingle.vh - 2, `Fullscreen panel height should fill viewport: ${webSingle.panelH}/${webSingle.vh}`);
    assert.equal(webSingle.hasStrip, false, "Single tab must hide .gm-web-strip");
    assert.equal(webSingle.hasOfficial, false, ".gm-official row must be gone");
    assert.equal(webSingle.hasRefBar, false, ".ag-reference-bar row must be gone");
    assert.equal(webSingle.hasDnaBar, false, ".ag-live-dna-bar row must be gone");
    assert.ok(webSingle.navH <= 52, `.ag-chrome-nav must stay 1 row (<=52px), got ${webSingle.navH}`);
    assert.ok(webSingle.chromeAboveStage <= 105, `Chrome above stage must be <= 105px, got ${webSingle.chromeAboveStage}`);
    assert.ok(webSingle.stageRatio >= 0.80, `.ag-web-stage must occupy >= 80% of viewport, got ${webSingle.stageRatio}`);
    await shot("ipad-web-fullscreen-single-dark");

    // 2. Open Araçlar popover — verify it overlays without shrinking stage
    const stageHBeforePop = webSingle.stageH;
    await js("document.querySelector('.ag-right-panel.open button[aria-label=\"Tasarım ve sayfa araçları\"]')?.click()");
    await until("document.querySelector('.ag-right-panel.open .ag-web-popover')");
    await wait(160);
    const popCheck = await js(`(() => {
      const pop = document.querySelector('.ag-right-panel.open .ag-web-popover');
      const stage = document.querySelector('.ag-right-panel.open .ag-web-stage');
      const text = pop.textContent || '';
      return {
        visible: pop.getBoundingClientRect().height > 100,
        clipped: pop.getBoundingClientRect().right > innerWidth + 1,
        hasAddImage: text.includes('Görsel ekle'),
        hasSplit: text.includes('Yan yana'),
        stageH: Math.round(stage.getBoundingClientRect().height)
      };
    })()`);
    assert.equal(popCheck.visible, true);
    assert.equal(popCheck.clipped, false, "Araçlar popover must not clip past right edge");
    assert.equal(popCheck.hasAddImage, true);
    assert.equal(popCheck.hasSplit, true);
    assert.equal(popCheck.stageH, stageHBeforePop, "Popover must not shrink .ag-web-stage");
    await shot("ipad-web-tools-popover-dark");

    // 3. Switch to Yan yana (split) mode and verify BOTH panes keep 1-row nav & >=74% stage height
    await js("[...document.querySelectorAll('.ag-right-panel.open .ag-web-popover button')].find(b => b.textContent.includes('Yan yana'))?.click()");
    await until("document.querySelectorAll('.ag-right-panel.open .ag-chrome-nav').length === 2");
    await wait(240);
    const webSplit = await js(`(() => {
      const panel = document.querySelector('.ag-right-panel.open.fullscreen');
      const panes = [...panel.querySelectorAll('[data-web-id]:not([hidden])')];
      return {
        paneCount: panes.length,
        navHeights: panes.map(p => Math.round(p.querySelector('.ag-chrome-nav').getBoundingClientRect().height)),
        stageRatios: panes.map(p => +(p.querySelector('.ag-web-stage').getBoundingClientRect().height / innerHeight).toFixed(3)),
        overflow: panel.scrollWidth - innerWidth
      };
    })()`);
    assert.equal(webSplit.paneCount, 2);
    for (const h of webSplit.navHeights) assert.ok(h <= 52, `Split pane nav wrapped (height ${h}px)`);
    for (const r of webSplit.stageRatios) assert.ok(r >= 0.74, `Split pane stage ratio too low (${r})`);
    assert.ok(webSplit.overflow <= 2, `Split pane horizontal overflow: ${webSplit.overflow}`);
    await shot("ipad-web-split-dark");

    // Open DNA popover on the loaded left split pane and capture screenshot
    await js("document.querySelector('.ag-right-panel.open [data-web-id]:not([hidden]) button[aria-label=\"Tasarım DNA ve yakalama\"]:not(:disabled)')?.click()");
    await until("document.querySelector('.ag-right-panel.open .ag-web-popover')");
    await wait(160);
    await shot("ipad-web-dna-popover-dark");

    // Close popover with Escape, then close right panel
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape" });
    await wait(120);
    await js("document.querySelector('.ag-right-panel.open button[aria-label=\"Sağ paneli kapat\"]')?.click()");
    await wait(220);

    // 4. Open Oti in Tasarım mode on iPad (1180x820)
    await js("window.dispatchEvent(new CustomEvent('gm:dot-open', { detail: { panel: 'chat', layout: 'studio3' } }))");
    await until("document.querySelector('#oti-design-pane')");
    await wait(280);

    const otiDesign = await js(`(() => {
      const conv = document.querySelector('.oti-conversation[data-oti-chat]');
      const head = conv.querySelector('.gm-dot-head');
      const ctxWrap = head.querySelector('.gm-dot-ctx-wrap');
      const ctxBar = conv.querySelector('.gm-dot-context');
      const chat = conv.querySelector('.gm-dot-chat-col');
      const dev = conv.querySelector('#oti-studio-flow');
      const design = conv.querySelector('#oti-design-pane');
      const canvas = design.querySelector('.oti-design-canvas');
      const dRect = design.getBoundingClientRect();
      const cRect = canvas.getBoundingClientRect();
      const wsEl = conv.querySelector('.gm-dot-workspace');
      const wsKids = wsEl ? [...wsEl.children].map(el => ({ cls: el.className, id: el.id, w: Math.round(el.getBoundingClientRect().width), display: getComputedStyle(el).display })) : [];
      return {
        layoutMode: conv.dataset.layoutMode,
        devInDesign: conv.dataset.devInDesign,
        ctxInsideHead: Boolean(ctxWrap),
        ctxBarH: ctxBar ? Math.round(ctxBar.getBoundingClientRect().height) : 0,
        hasQuickbarFooter: Boolean(conv.querySelector('.oti-design-quickbar')),
        chatW: chat ? Math.round(chat.getBoundingClientRect().width) : 0,
        devW: dev ? Math.round(dev.getBoundingClientRect().width) : 0,
        devDisplay: dev ? getComputedStyle(dev).display : 'missing',
        designW: Math.round(dRect.width),
        designWidthRatio: +(dRect.width / innerWidth).toFixed(3),
        canvasHeightRatio: +(cRect.height / innerHeight).toFixed(3),
        innerW: innerWidth,
        convW: Math.round(conv.getBoundingClientRect().width),
        wsW: wsEl ? Math.round(wsEl.getBoundingClientRect().width) : 0,
        wsKids,
        overflow: conv.scrollWidth - innerWidth
      };
    })()`);
    assert.equal(otiDesign.layoutMode, "studio3");
    assert.equal(otiDesign.devInDesign, "collapsed");
    assert.equal(otiDesign.ctxInsideHead, true, ".gm-dot-ctx-wrap must be inside .gm-dot-head");
    assert.equal(otiDesign.ctxBarH, 0, "Empty .gm-dot-context must occupy 0px height");
    assert.equal(otiDesign.hasQuickbarFooter, false, ".oti-design-quickbar must not exist");
    assert.ok(otiDesign.designWidthRatio >= 0.58, `#oti-design-pane width ratio >= 0.58, got ${otiDesign.designWidthRatio} (${JSON.stringify(otiDesign)})`);
    assert.ok(otiDesign.canvasHeightRatio >= 0.80, `.oti-design-canvas height ratio >= 0.80, got ${otiDesign.canvasHeightRatio}`);
    assert.ok(otiDesign.overflow <= 2, `Oti Tasarım overflow: ${otiDesign.overflow}`);
    await shot("ipad-oti-design-dark");

    // Open quick design commands popover and close with Escape
    await js("document.querySelector('#oti-design-pane button[aria-label=\"Hızlı tasarım komutları\"]')?.click()");
    await until("document.querySelector('#oti-design-quick-pop')");
    const quickCount = await js("document.querySelectorAll('#oti-design-quick-pop button.oti-design-chip').length");
    assert.equal(quickCount, 4);
    await shot("ipad-oti-design-quickpop-dark");
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape" });
    await wait(140);
    assert.equal(await js("Boolean(document.querySelector('#oti-design-quick-pop'))"), false, "Escape must close quick popover");

    // Toggle dev pane inside Tasarım mode -> 3 panes cleanly
    await js("document.querySelector('#oti-design-pane button[aria-label*=\"Geliştirme bölmesini\"]')?.click()");
    await wait(200);
    const oti3 = await js(`(() => {
      const conv = document.querySelector('.oti-conversation[data-oti-chat]');
      const dev = conv.querySelector('#oti-studio-flow');
      return {
        devInDesign: conv.dataset.devInDesign,
        devVisible: getComputedStyle(dev).display !== 'none',
        overflow: conv.scrollWidth - innerWidth
      };
    })()`);
    assert.equal(oti3.devInDesign, "open");
    assert.equal(oti3.devVisible, true);
    assert.ok(oti3.overflow <= 2, `Oti 3-pane overflow: ${oti3.overflow}`);

    // Light theme iPad screenshot of default 2-pane Tasarım
    await js("document.querySelector('#oti-design-pane button[aria-label*=\"Geliştirme bölmesini\"]')?.click()");
    await setAppearance("light");
    await shot("ipad-oti-design-light");

    // Desktop 1440x900 quick check
    await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, mobile: false, deviceScaleFactor: 1 });
    await until("innerHeight === 900 && Math.round(document.querySelector('.oti-conversation[data-oti-chat]')?.getBoundingClientRect().height || 0) >= 890");
    await wait(120);
    const deskCheck = await js(`(() => {
      const conv = document.querySelector('.oti-conversation[data-oti-chat]');
      const canvas = conv.querySelector('#oti-design-pane .oti-design-canvas');
      return {
        convH: Math.round(conv.getBoundingClientRect().height),
        canvasH: Math.round(canvas.getBoundingClientRect().height),
        innerH: innerHeight,
        canvasHeightRatio: +(canvas.getBoundingClientRect().height / innerHeight).toFixed(3),
        overflow: conv.scrollWidth - innerWidth
      };
    })()`);
    assert.ok(deskCheck.canvasHeightRatio >= 0.80, `Desktop canvas ratio >= 0.80, got ${deskCheck.canvasHeightRatio} (${JSON.stringify(deskCheck)})`);
    assert.ok(deskCheck.overflow <= 2);

    assert.deepEqual(pageErrors, [], "Unexpected runtime errors: " + pageErrors.join("; "));
  } finally {
    try { ws.close(); } catch {}
    try { chrome.kill("SIGKILL"); } catch {}
    try { server.close(); } catch {}
    try { rmSync(profileDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }); } catch {}
  }
});
