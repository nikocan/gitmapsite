import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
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

function loadLayoutSnap() {
  const code = read("spectrum/touch-gestures.js");
  class FakeElement {
    constructor(tag, { classes = [], text = "", closestMap = {}, matchesSet = [] } = {}) {
      this.nodeType = 1;
      this.tagName = tag.toUpperCase();
      this._classes = new Set(classes);
      this.textContent = text;
      this._closestMap = closestMap;
      this._matchesSet = new Set(matchesSet);
    }
    matches(sel) {
      return sel.split(",").map((s) => s.trim()).some((s) => this._matchesSet.has(s) || (s.startsWith(".") && this._classes.has(s.slice(1))));
    }
    closest(sel) {
      for (const token of sel.split(",").map((s) => s.trim())) {
        if (this._closestMap[token]) return this;
        if (this._matchesSet.has(token)) return this;
        if (token.startsWith(".") && this._classes.has(token.slice(1))) return this;
      }
      return null;
    }
  }
  const win = {
    innerWidth: 1280,
    innerHeight: 800,
    document: {
      documentElement: { classList: { add() {}, remove() {} } },
      body: { appendChild() {} },
      addEventListener() {},
      removeEventListener() {},
      querySelector() { return null; }
    },
    addEventListener() {},
    removeEventListener() {},
    matchMedia: () => ({ matches: false })
  };
  win.Element = FakeElement;
  win.window = win;
  vm.runInNewContext(code, { window: win, document: win.document, Element: FakeElement, console, Date, Math, Number, String, Array, Set, Map, Object, Boolean, setTimeout, clearTimeout });
  return { snap: win.GitmappLayoutSnap, FakeElement };
}

test("v9.52.11 GitmappLayoutSnap coordination and empty-space tap pure unit tests", () => {
  const { snap, FakeElement } = loadLayoutSnap();
  assert.ok(snap, "GitmappLayoutSnap must be exposed");

  // shouldCompactLeftForRight covers 821..1439
  assert.equal(snap.shouldCompactLeftForRight(820), false);
  assert.equal(snap.shouldCompactLeftForRight(821), true);
  assert.equal(snap.shouldCompactLeftForRight(1024), true);
  assert.equal(snap.shouldCompactLeftForRight(1366), true);
  assert.equal(snap.shouldCompactLeftForRight(1439), true);
  assert.equal(snap.shouldCompactLeftForRight(1440), false);

  // canFitThreePanes
  assert.equal(snap.canFitThreePanes(1024), false);
  assert.equal(snap.canFitThreePanes(1366), false);
  assert.equal(snap.canFitThreePanes(1439), false);
  assert.equal(snap.canFitThreePanes(1440, { leftWidth: 260, rightWidth: 691 }), true);
  assert.equal(snap.canFitThreePanes(1440, { leftWidth: 260, rightWidth: 800 }), false);
  assert.equal(snap.canFitThreePanes(1600, { leftWidth: 260, rightWidth: 720 }), true);

  // evaluatePanelCoordination
  const splitPlusRight = snap.evaluatePanelCoordination({ viewportW: 1600, leftOpen: false, rightOpen: true, studioSplitOpen: true, trigger: "sync" });
  assert.equal(splitPlusRight.closeRightWebForSplit, true);

  const rightOpenTight = snap.evaluatePanelCoordination({ viewportW: 1024, leftOpen: true, rightOpen: true, studioSplitOpen: false, trigger: "right-open" });
  assert.equal(rightOpenTight.collapseLeft, true);
  assert.equal(rightOpenTight.closeRight, false);
  assert.equal(rightOpenTight.overlayLeft, true);

  const leftOpenTight = snap.evaluatePanelCoordination({ viewportW: 1024, leftOpen: true, rightOpen: false, studioSplitOpen: true, trigger: "left-open" });
  assert.equal(leftOpenTight.collapseLeft, false);
  assert.equal(leftOpenTight.closeRight, true);
  assert.equal(leftOpenTight.overlayLeft, true);

  const threeFit = snap.evaluatePanelCoordination({ viewportW: 1600, leftOpen: true, rightOpen: true, studioSplitOpen: false, trigger: "right-open" });
  assert.equal(threeFit.fitsThree, true);
  assert.equal(threeFit.collapseLeft, false);
  assert.equal(threeFit.closeRight, false);
  assert.equal(threeFit.overlayLeft, false);

  // isEmptySpaceTapTarget
  const emptyMsgs = new FakeElement("div", { classes: ["ws-msgs"], text: "Mesaj var ama boşluğa tıklandı" });
  assert.equal(snap.isEmptySpaceTapTarget(emptyMsgs, { panelSelector: ".studio-pane" }), true);
  const backdrop = new FakeElement("div", { classes: ["ag-right-backdrop"], text: "" });
  assert.equal(snap.isEmptySpaceTapTarget(backdrop, { panelSelector: ".ag-right-panel" }), true);
  const insidePanel = new FakeElement("div", { classes: ["ws-msgs"], closestMap: { ".studio-pane": true } });
  assert.equal(snap.isEmptySpaceTapTarget(insidePanel, { panelSelector: ".studio-pane" }), false);
  const insidePrompt = new FakeElement("div", { classes: ["ws-msgs"], closestMap: { ".prompt-editor": true } });
  assert.equal(snap.isEmptySpaceTapTarget(insidePrompt, { panelSelector: ".studio-pane" }), false);
  const onButton = new FakeElement("button", { matchesSet: ["button"], closestMap: { button: true }, text: "" });
  assert.equal(snap.isEmptySpaceTapTarget(onButton, { panelSelector: ".ag-right-panel" }), false);
  const onMsg = new FakeElement("div", { classes: ["studio-message-text"], closestMap: { ".studio-message-text": true }, text: "Merhaba" });
  assert.equal(snap.isEmptySpaceTapTarget(onMsg, { panelSelector: ".studio-pane" }), false);
  const onHeader = new FakeElement("div", { closestMap: { ".work-bar": true }, text: "" });
  assert.equal(snap.isEmptySpaceTapTarget(onHeader, { panelSelector: ".ag-right-panel" }), false);
});

test("v9.52.11 static contracts: always-closed left panel, coordination, K2b, VERSION, CHANGELOG and cache-bust", () => {
  const indexHtml = read("index.html");
  const dnaCss = read("spectrum/antigravity-dna.css");
  const otiWsCss = read("spectrum/oti-workspace.css");
  const studioJs = read("spectrum/seven-studio.js");
  const rwpJs = read("spectrum/right-web-panel.js");
  const tgJs = read("spectrum/touch-gestures.js");

  assert.match(indexHtml, /const VERSION="9\.(?:52\.(?:1[3-9]|[2-9]\d)|5[3-9]\.\d+|[6-9]\d\.\d+)";/);
  assert.match(indexHtml, /İstem \(prompt\) alanı tek satıra sığdırıldı/);
  for (const asset of [
    "spectrum/antigravity-dna.css",
    "spectrum/oti-workspace.css",
    "spectrum/touch-gestures.js",
    "spectrum/right-web-panel.js",
    "spectrum/seven-studio.js"
  ]) {
    assert.match(indexHtml, new RegExp(asset.replace(/\./g, "\\.") + "\\?v=9\\.(?:52\\.(?:1[3-9]|[2-9]\\d)|5[3-9]\\.\\d+|[6-9]\\d\\.\\d+)"), `Cache bust eksik: ${asset}`);
  }

  // Always start left panel closed & never auto-reopen
  assert.match(indexHtml, /const \[savedCompact,setCompact\]=useState\(true\);/);
  assert.doesNotMatch(indexHtml, /autoCompactByRightRef/);
  assert.match(indexHtml, /gm:workspace-split-state/);
  assert.match(indexHtml, /gm-left-overlay/);

  // Studio coordination & chat floor
  assert.match(studioJs, /LS\.get\("studioPaneWidth",54\)/);
  assert.match(studioJs, /const minChatPx=layoutWidth>=740\?340:280;/);
  assert.match(studioJs, /new CustomEvent\("gm:workspace-split-state"/);
  assert.match(studioJs, /attachEmptySpaceDismiss/);

  // RightWebPanel smart overlay default & preserved canDock contract
  assert.match(rwpJs, /const canDock = viewportW >= 900;/);
  assert.match(rwpJs, /\(window\.innerWidth \|\| 1280\) >= 1120 \? "docked" : "overlay"/);
  assert.match(rwpJs, /const maxSafeDock = Math\.max\(320, viewportW - navW - 360\);/);
  assert.match(rwpJs, /attachEmptySpaceDismiss/);

  // Preserved touch-gestures assertion contract
  assert.match(tgJs, /const safeDockMax = Math\.max\(min, vw - navW - 300\);/);

  // Single-row container-query prompt toolbar & zero K2b violations in new blocks
  assert.match(dnaCss, /flex-wrap:nowrap!important;/);
  assert.match(dnaCss, /@container promptbox \(max-width: 300px\)/);
  assert.match(otiWsCss, /@container promptbox \(max-width: 470px\)[\s\S]*?button\.gm-prompt-live-dot/);
  assert.doesNotMatch(otiWsCss.slice(otiWsCss.indexOf("v9.52.11")), /border-(?:left|inline-start)(?:-width)?\s*:\s*(?:[2-9]|\d{2,})px/i);
});

test("v9.52.11 Headless Chrome E2E: always-closed left panel, single-row prompt toolbar, panel coordination & empty-space dismiss", { skip: !qaChrome, timeout: 120000 }, async () => {
  const pageHtml = read("index.html");
  const version = pageHtml.match(/const VERSION="([^"]+)"/)[1];
  const baseFixture = read("tools/acceptance/v6280-fixture.js").replace("6.28.0", version);
  const qaExt = `
  (function(){
    sessionStorage.setItem("gmWelcomeGuest", "1");
    // Simulate a user who previously left the left sidebar open
    localStorage.setItem("gms_sidebarClosed", JSON.stringify(false));
    localStorage.setItem("gms_studioPrefs", JSON.stringify({ mode: "hizli", autoMode: false, kind: "site" }));
    localStorage.setItem("gms_studio:guest", JSON.stringify({
      draftId: "v95211-draft",
      title: "Eczabirlik Kozmetik",
      emoji: "✨",
      color: "#5e5ce6",
      appId: null,
      gitContext: null,
      html: "<!doctype html><html lang='tr'><body style='font-family:system-ui;padding:24px'><h1>Eczabirlik</h1><p>Kozmetik mağazası demo</p></body></html>",
      msgs: [
        { id: "m1", role: "user", content: "Tek ekran mı kurdun?" },
        { id: "m2", role: "assistant", content: "Evet, tek ekran kurdum; istersen çok sayfalı yapıya bölebilirim." }
      ]
    }));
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
  const profileDir = mkdtempSync(join(tmpdir(), "gm-v95211-chrome-"));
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
  assert.ok(wsUrl, "Headless Chrome başlatılamadı: " + stderrBuf);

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
  const until = async (expr, label = expr, timeout = 8000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      if (await js(`Boolean(${expr})`)) return;
      await wait(60);
    }
    throw new Error(`Zaman aşımı (${label})`);
  };

  try {
    await send("Page.enable");

    // 1. Desktop 1440x900: left sidebar MUST start closed even though localStorage had sidebarClosed: false
    await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: baseUrl + "/#ana" });
    await until('document.readyState === "complete" && !!document.querySelector(".app.work-shell")', "desktop shell load");
    await wait(300);
    const desktopInit = await js(`({
      compact: document.querySelector(".app.work-shell")?.classList.contains("nav-compact"),
      overflowX: document.documentElement.scrollWidth > window.innerWidth + 1
    })`);
    assert.equal(desktopInit.compact, true, "Left sidebar must ALWAYS start closed (.nav-compact) on 1440x900 desktop");
    assert.equal(desktopInit.overflowX, false, "No horizontal overflow on 1440x900");

    // 2. iPad landscape 1024x768 on #studio with 2-pane split open
    await send("Emulation.setDeviceMetricsOverride", { width: 1024, height: 768, deviceScaleFactor: 2, mobile: false, hasTouch: true });
    await js('window.dispatchEvent(new CustomEvent("gm:show-page", { detail: { view: "studio" } })); window.GM_WORKSPACE_QA?.open?.();');
    await until('!!document.querySelector(".ws-in form.gbox.prompt-shell .gin.prompt-editor")', "studio prompt load");
    await wait(350);
    const ipadInitCompact = await js('document.querySelector(".app.work-shell")?.classList.contains("nav-compact")');
    assert.equal(ipadInitCompact, true, "Left sidebar must start closed on 1024x768 iPad landscape");

    // Open Studio 2-pane split
    await js('window.__gmStudio?.openWorkspace?.()');
    await until('!!document.querySelector(".ws-grid.with-output") && !document.querySelector("#studio-workspace-pane[hidden]")', "studio 2-pane split");
    await wait(350);

    const checkPromptRow = async (label) => {
      const stats = await js(`(() => {
        const editor = document.querySelector(".ws-in form.gbox.prompt-shell .gin.prompt-editor");
        const candidates = [
          ...editor.querySelectorAll(".studio-composer-tools details > summary, .studio-composer-tools .prompt-mode-static, .prompt-editor-actions .prompt-model button, .prompt-editor-actions .composer-mic, .prompt-editor-actions .gm-prompt-live-dot, .prompt-editor-actions .prompt-submit")
        ].filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && getComputedStyle(el).display !== "none" && getComputedStyle(el).visibility !== "hidden";
        });
        const items = candidates.map((el) => {
          const r = el.getBoundingClientRect();
          return { cls: el.className || el.tagName, left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, h: r.height, cy: (r.top + r.bottom) / 2 };
        });
        let maxCyDiff = 0;
        let overlaps = [];
        for (let i = 0; i < items.length; i++) {
          maxCyDiff = Math.max(maxCyDiff, Math.abs(items[i].cy - items[0].cy));
          for (let j = i + 1; j < items.length; j++) {
            const a = items[i], b = items[j];
            if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) {
              overlaps.push([a.cls, b.cls]);
            }
          }
        }
        const edRect = editor.getBoundingClientRect();
        return {
          editorW: Math.round(edRect.width),
          count: items.length,
          maxCyDiff: Math.round(maxCyDiff * 10) / 10,
          minH: items.length ? Math.round(Math.min(...items.map((x) => x.h))) : 0,
          overlaps,
          overflowRight: items.some((x) => x.right > edRect.right + 1.5),
          overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
          items: items.map((x) => ({ cls: String(x.cls).slice(0, 32), w: Math.round(x.w), h: Math.round(x.h), cy: Math.round(x.cy) }))
        };
      })()`);
      assert.ok(stats.count >= 4, `${label}: expected >= 4 prompt toolbar controls, got ${stats.count}`);
      assert.ok(stats.maxCyDiff <= 6, `${label}: expected single-row alignment (maxCyDiff <= 6), got ${stats.maxCyDiff} items=${JSON.stringify(stats.items)}`);
      assert.equal(stats.overlaps.length, 0, `${label}: overlapping prompt controls: ${JSON.stringify(stats.overlaps)}`);
      assert.equal(stats.overflowRight, false, `${label}: prompt controls overflow editor right edge: ${JSON.stringify(stats.items)}`);
      assert.ok(stats.minH >= 36, `${label}: expected touch target >= 36px, got ${stats.minH}`);
      assert.equal(stats.overflowX, false, `${label}: horizontal page overflow detected`);
    };

    await checkPromptRow("iPad 1024x768 split");

    // 1180x820 split check
    await send("Emulation.setDeviceMetricsOverride", { width: 1180, height: 820, deviceScaleFactor: 2, mobile: false, hasTouch: true });
    await wait(350);
    await checkPromptRow("iPad 1180x820 split");

    // 3. Coordination at 1024x768:
    await send("Emulation.setDeviceMetricsOverride", { width: 1024, height: 768, deviceScaleFactor: 2, mobile: false, hasTouch: true });
    await wait(250);

    // 3a. When Studio 2-pane split is open, RightWebPanel must stay closed
    const rwpClosedDuringSplit = await js('!document.querySelector(".ag-right-panel.open")');
    assert.equal(rwpClosedDuringSplit, true, "RightWebPanel must be closed when Studio 2-pane split is active");

    // 3b. Opening left panel while Studio 2-pane is open closes Studio split pane on 1024px
    await js('document.querySelector(".desktop-nav-rail .sidebar-toggle")?.click()');
    await wait(350);
    const afterLeftOpen = await js(`({
      leftCompact: document.querySelector(".app.work-shell")?.classList.contains("nav-compact"),
      splitOpen: !!document.querySelector(".ws-grid.with-output")
    })`);
    assert.equal(afterLeftOpen.leftCompact, false, "Left sidebar should open when toggled");
    assert.equal(afterLeftOpen.splitOpen, false, "Studio 2-pane split should close when left sidebar opens on 1024px");

    // 3c. Opening Studio 2-pane while left panel is open collapses left panel back to .nav-compact
    await js('window.__gmStudio?.openWorkspace?.()');
    await wait(350);
    const afterSplitReopen = await js(`({
      leftCompact: document.querySelector(".app.work-shell")?.classList.contains("nav-compact"),
      splitOpen: !!document.querySelector(".ws-grid.with-output")
    })`);
    assert.equal(afterSplitReopen.splitOpen, true, "Studio 2-pane split should open");
    assert.equal(afterSplitReopen.leftCompact, true, "Left sidebar should auto-collapse when Studio 2-pane split opens on 1024px");

    // 3d. Tapping prompt textarea must NOT close Studio 2-pane split
    await js(`(() => {
      const ta = document.querySelector(".ws-in textarea.gta");
      const r = ta.getBoundingClientRect();
      const opts = { bubbles: true, cancelable: true, isPrimary: true, pointerId: 1, pointerType: "touch", clientX: r.left + 12, clientY: r.top + 12 };
      ta.dispatchEvent(new PointerEvent("pointerdown", opts));
      ta.dispatchEvent(new PointerEvent("pointerup", opts));
    })()`);
    await wait(250);
    assert.equal(await js('!!document.querySelector(".ws-grid.with-output")'), true, "Tapping prompt textarea must NOT close Studio split pane");

    // 3e. Single-finger empty-space tap on .ws-msgs closes Studio 2-pane split AND does NOT reopen left sidebar
    await js(`(() => {
      const msgs = document.querySelector(".ws-msgs");
      const r = msgs.getBoundingClientRect();
      const opts = { bubbles: true, cancelable: true, isPrimary: true, pointerId: 2, pointerType: "touch", clientX: r.left + 16, clientY: r.bottom - 16 };
      msgs.dispatchEvent(new PointerEvent("pointerdown", opts));
      msgs.dispatchEvent(new PointerEvent("pointerup", opts));
    })()`);
    await wait(350);
    const afterTapClose = await js(`({
      splitOpen: !!document.querySelector(".ws-grid.with-output"),
      leftCompact: document.querySelector(".app.work-shell")?.classList.contains("nav-compact")
    })`);
    assert.equal(afterTapClose.splitOpen, false, "Single-finger tap on empty .ws-msgs space must close Studio 2-pane split");
    assert.equal(afterTapClose.leftCompact, true, "Closing right/split pane must NOT reopen left sidebar");

    // 4. RightWebPanel coordination on #ana at 1280x800 (docked) & empty-space tap dismiss
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    await js('window.dispatchEvent(new CustomEvent("gm:show-page", { detail: { view: "ana" } }));');
    await until('document.querySelector(".app.work-shell")?.dataset?.screen === "ana"', "home 1280 load");
    await wait(250);
    // Open left sidebar first
    await js('document.querySelector(".desktop-nav-rail .sidebar-toggle")?.click()');
    await wait(200);
    assert.equal(await js('document.querySelector(".app.work-shell")?.classList.contains("nav-compact")'), false);
    // Open RightWebPanel
    await js('window.dispatchEvent(new CustomEvent("gm:magic-panel", { detail: { tab: "web" } }))');
    await until('!!document.querySelector(".ag-right-panel.open")', "RightWebPanel open");
    await wait(300);
    assert.equal(await js('document.querySelector(".app.work-shell")?.classList.contains("nav-compact")'), true, "Left sidebar must collapse when RightWebPanel opens on 1280px");
    // Empty space tap on .main closes RightWebPanel without reopening left sidebar
    await js(`(() => {
      const target = document.querySelector(".home-reference-hero") || document.querySelector(".main");
      const r = target.getBoundingClientRect();
      const opts = { bubbles: true, cancelable: true, isPrimary: true, pointerId: 3, pointerType: "touch", clientX: r.left + 12, clientY: r.top + 12 };
      target.dispatchEvent(new PointerEvent("pointerdown", opts));
      target.dispatchEvent(new PointerEvent("pointerup", opts));
    })()`);
    await wait(350);
    const afterRwpTap = await js(`({
      rwpOpen: !!document.querySelector(".ag-right-panel.open"),
      leftCompact: document.querySelector(".app.work-shell")?.classList.contains("nav-compact")
    })`);
    assert.equal(afterRwpTap.rwpOpen, false, "Empty-space tap must close docked RightWebPanel");
    assert.equal(afterRwpTap.leftCompact, true, "Closing RightWebPanel must NOT reopen left sidebar");

    assert.equal(pageErrors.length, 0, `Unexpected runtime errors: ${pageErrors.join("; ")}`);
  } finally {
    try { ws.close(); } catch {}
    try { chrome.kill("SIGKILL"); } catch {}
    try { server.close(); } catch {}
    try { rmSync(profileDir, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 }); } catch {}
  }
});
