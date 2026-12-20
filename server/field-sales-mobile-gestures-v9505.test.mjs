import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const read = (rel) => readFileSync(join(ROOT, rel), "utf8");

function findChrome() {
  return process.env.GIT8_CHROMIUM || [
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/opt/google/chrome/chrome",
  ].find((p) => existsSync(p));
}

function createGestureHarness() {
  const listeners = new Map();
  const winListeners = new Map();
  const createdNodes = [];

  class FakeElement {
    constructor(tag = "div") {
      this.tagName = tag.toUpperCase();
      this.className = "";
      this.dataset = {};
      this.attrs = {};
      this.children = [];
      this.parentElement = null;
      this.scrollLeft = 0;
      this.clientWidth = 0;
      this.scrollWidth = 0;
      this.offsetWidth = 320;
      this.innerHTML = "";
      this.textContent = "";
      this._closed = false;
      this._rect = { top: 0, left: 0, width: 390, height: 600 };
      this._styleProps = new Map();
      this.style = {
        transform: "",
        opacity: "",
        setProperty: (k, v) => this._styleProps.set(k, v),
        removeProperty: (k) => { this._styleProps.delete(k); if (k === "transform") this.style.transform = ""; },
      };
      this._classes = new Set();
      this.classList = {
        add: (c) => this._classes.add(c),
        remove: (c) => this._classes.delete(c),
        contains: (c) => this._classes.has(c),
      };
      this._selectors = new Set();
    }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getBoundingClientRect() { return this._rect; }
    matches(sel) {
      return sel.split(",").map((s) => s.trim()).some((s) => {
        if (this._selectors.has(s)) return true;
        if (s === "dialog[open]") return this.tagName === "DIALOG" && !this._closed;
        if (s === "dialog.gm-swiping") return this.tagName === "DIALOG" && this._classes.has("gm-swiping");
        if (s.startsWith(".")) return this.className.split(/\s+/).includes(s.slice(1)) || this._classes.has(s.slice(1));
        if (s === "[role=tab]") return this.attrs.role === "tab";
        return false;
      });
    }
    closest(sel) {
      let cur = this;
      while (cur) {
        if (cur.matches?.(sel)) return cur;
        cur = cur.parentElement;
      }
      return null;
    }
    querySelector(sel) {
      if (sel === ".gm-ep-txt") {
        if (!this._epTxt) this._epTxt = new FakeElement("span");
        return this._epTxt;
      }
      return null;
    }
    querySelectorAll(sel) {
      if (sel === "dialog.gm-swiping") return createdNodes.filter((n) => n.tagName === "DIALOG" && n._classes.has("gm-swiping"));
      return [];
    }
    append(...els) { this.children.push(...els); }
    remove() {}
    close() { this._closed = true; }
  }

  const body = new FakeElement("body");
  let openDialogRef = null;
  const doc = {
    body,
    documentElement: new FakeElement("html"),
    hidden: false,
    createElement: (tag) => {
      const el = new FakeElement(tag);
      createdNodes.push(el);
      return el;
    },
    getElementById: () => null,
    querySelector: (sel) => {
      if (sel.includes("dialog[open]") && openDialogRef && !openDialogRef._closed) return openDialogRef;
      return null;
    },
    querySelectorAll: (sel) => {
      if (sel === "dialog.gm-swiping") return createdNodes.filter((n) => n.tagName === "DIALOG" && n._classes.has("gm-swiping"));
      return [];
    },
    addEventListener: (ev, fn) => {
      const arr = listeners.get(ev) || [];
      arr.push(fn);
      listeners.set(ev, arr);
    },
    removeEventListener: (ev, fn) => {
      listeners.set(ev, (listeners.get(ev) || []).filter((f) => f !== fn));
    },
  };

  let nowMs = 0;
  const styles = new WeakMap();
  const win = {
    document: doc,
    innerWidth: 1024,
    innerHeight: 768,
    matchMedia: () => ({ matches: false }),
    getComputedStyle: (el) => styles.get(el) || { overflowX: "visible" },
    getSelection: () => ({ isCollapsed: true }),
    setTimeout: () => 1,
    clearTimeout: () => {},
    dispatchEvent: () => {},
    addEventListener: (ev, fn) => {
      const arr = winListeners.get(ev) || [];
      arr.push(fn);
      winListeners.set(ev, arr);
    },
    removeEventListener: (ev, fn) => {
      winListeners.set(ev, (winListeners.get(ev) || []).filter((f) => f !== fn));
    },
  };

  const sandbox = {
    window: win,
    document: doc,
    Element: FakeElement,
    CustomEvent: class CustomEvent { constructor(t, init = {}) { this.type = t; this.detail = init.detail; } },
    performance: { now: () => nowMs },
    setTimeout: () => 1,
    clearTimeout: () => {},
  };
  win.window = win;
  runInNewContext(read("spectrum/touch-gestures.js"), sandbox);

  const emitDoc = (type, ev) => {
    for (const fn of listeners.get(type) || []) fn(ev);
  };
  const emitWin = (type, ev) => {
    for (const fn of winListeners.get(type) || []) fn(ev);
  };
  const makeEl = (opts = {}) => {
    const el = new FakeElement(opts.tag || "div");
    if (opts.className) el.className = opts.className;
    if (opts.attrs) el.attrs = { ...opts.attrs };
    if (opts.parentElement) el.parentElement = opts.parentElement;
    if (opts.scrollLeft != null) el.scrollLeft = opts.scrollLeft;
    if (opts.clientWidth != null) el.clientWidth = opts.clientWidth;
    if (opts.scrollWidth != null) el.scrollWidth = opts.scrollWidth;
    if (opts.rect) el._rect = opts.rect;
    if (opts.overflowX) styles.set(el, { overflowX: opts.overflowX });
    if (opts.selectors) opts.selectors.forEach((s) => el._selectors.add(s));
    if (opts.tag === "dialog") {
      createdNodes.push(el);
      openDialogRef = el;
    }
    return el;
  };
  const swipe = (target, points, dtStep = 30) => {
    const [first, ...rest] = points;
    nowMs = 100;
    emitDoc("touchstart", { target, touches: [first] });
    for (const p of rest) {
      nowMs += dtStep;
      emitDoc("touchmove", { target, touches: [p] });
    }
    nowMs += dtStep;
    emitDoc("touchend", { target, touches: [], cancelable: true, preventDefault() {} });
  };
  const twoFingerSwipe = (target, p1Start, p2Start, dx) => {
    nowMs = 100;
    emitDoc("touchstart", { target, touches: [p1Start, p2Start] });
    nowMs += 40;
    emitDoc("touchmove", {
      target,
      touches: [
        { clientX: p1Start.clientX + dx, clientY: p1Start.clientY },
        { clientX: p2Start.clientX + dx, clientY: p2Start.clientY },
      ],
    });
    nowMs += 40;
    emitDoc("touchend", { target, touches: [], cancelable: true, preventDefault() {} });
  };

  return { G: win.GitmappGestures, makeEl, swipe, twoFingerSwipe, emitWin, body };
}

test("v9.50.5 GitmappGestures: context registry, direction-aware scroll, edge back on iPad, tab/bottom-bar swipes, and dialog dismiss", () => {
  const h = createGestureHarness();
  const G = h.G;
  const events = [];

  const detach = G.attach({
    isLeftClosed: () => false, // simulates iPad landscape where sidebar is not compact
    openLeft: () => events.push("open-left"),
    closeLeft: () => events.push("close-left"),
    isRightOpen: () => false,
    openRightEdge: () => events.push("open-right"),
    closeRight: () => events.push("close-right"),
    peekPage: () => "Global",
    switchPage: () => { events.push("global-switch"); return "Global"; },
    track: () => {},
  });

  // 1. setContext / getContext / clearContext
  const ctxA = {
    id: "field-sales",
    backLabel: () => "Geri",
    onBack: () => events.push("ctx-back"),
    peekTab: (dir) => (dir > 0 ? "Bulucu" : "Teslim"),
    switchTab: (dir) => { events.push("ctx-switch:" + dir); return dir > 0 ? "Bulucu" : "Teslim"; },
  };
  G.setContext(ctxA);
  assert.equal(G.getContext(), ctxA);
  G.clearContext("other-id");
  assert.equal(G.getContext(), ctxA, "clearContext with non-matching id must not clear active context");

  // 2. Direction-aware canScrollHorizontally
  const scroller = h.makeEl({ overflowX: "auto", scrollLeft: 0, clientWidth: 300, scrollWidth: 600 });
  assert.equal(G.canScrollHorizontally(scroller, 20), false, "At left edge, swiping right must not block");
  assert.equal(G.canScrollHorizontally(scroller, -20), true, "At left edge, swiping left must still scroll");
  scroller.scrollLeft = 100;
  assert.equal(G.canScrollHorizontally(scroller, 20), true, "Mid-scroll right must allow scrolling");
  scroller.scrollLeft = 300;
  assert.equal(G.canScrollHorizontally(scroller, -20), false, "At right edge, swiping left must not block");
  assert.equal(G.canScrollHorizontally(scroller, 0), true, "dx=0 stays backward-compatible");

  // 3. Left-edge swipe triggers activeContext.onBack() even when isLeftClosed() === false
  h.swipe(h.makeEl({ className: "fs-panel" }), [
    { clientX: 12, clientY: 300 },
    { clientX: 54, clientY: 302 },
    { clientX: 108, clientY: 304 },
  ]);
  assert.ok(events.includes("ctx-back"), "Left-edge swipe must trigger activeContext.onBack");
  assert.ok(!events.includes("open-left"), "Left-edge swipe must prioritize onBack over openLeft");

  // 4. Two-finger swipe delegates to activeContext.switchTab(dir)
  h.twoFingerSwipe(h.makeEl({ className: "fs-panel" }), { clientX: 280, clientY: 300 }, { clientX: 360, clientY: 300 }, -90);
  assert.ok(events.includes("ctx-switch:1"), "Two-finger swipe left must call switchTab(1)");

  // 5. Single-finger swipe on .fs-mobile-bnav delegates to activeContext.switchTab(dir)
  const bnav = h.makeEl({ className: "fs-mobile-bnav" });
  const bnavBtn = h.makeEl({ tag: "button", className: "on", attrs: { role: "tab" }, parentElement: bnav });
  h.swipe(bnavBtn, [
    { clientX: 100, clientY: 780 },
    { clientX: 160, clientY: 782 },
    { clientX: 210, clientY: 782 },
  ]);
  assert.ok(events.includes("ctx-switch:-1"), "Bottom-bar swipe right must call switchTab(-1)");

  // 6. Alt+ArrowLeft keyboard shortcut invokes back
  let prevented = false;
  h.emitWin("keydown", {
    altKey: true, shiftKey: false, ctrlKey: false, metaKey: false,
    key: "ArrowLeft", defaultPrevented: false, target: h.body,
    preventDefault() { prevented = true; },
  });
  assert.equal(prevented, true);
  assert.equal(events.filter((e) => e === "ctx-back").length, 2);

  // 7. Swipe-down on open <dialog> header calls dialog.close()
  const dlg = h.makeEl({ tag: "dialog", className: "fs-modal", rect: { top: 40, left: 0, width: 390, height: 600 } });
  const dlgHead = h.makeEl({ className: "fs-modal-head", parentElement: dlg });
  h.swipe(dlgHead, [
    { clientX: 195, clientY: 60 },
    { clientX: 195, clientY: 110 },
    { clientX: 195, clientY: 170 },
  ]);
  assert.equal(dlg._closed, true, "Swipe-down on open dialog header must close the dialog");

  // 8. Clear context restores global page switcher
  G.clearContext("field-sales");
  assert.equal(G.getContext(), null);
  h.twoFingerSwipe(h.makeEl({ className: "other" }), { clientX: 280, clientY: 300 }, { clientX: 360, clientY: 300 }, -90);
  assert.ok(events.includes("global-switch"), "After clearContext, two-finger swipe must return to global switcher");

  detach();
});

test("v9.50.5 static contracts: version, cache busts, back buttons, safe-area, mobile bnav, coarse targets, K2b/K2c clean", () => {
  const html = read("index.html");
  const fsJs = read("spectrum/field-sales.js");
  const fsCss = read("spectrum/field-sales.css");
  const tgCss = read("spectrum/touch-gestures.css");
  const tgJs = read("spectrum/touch-gestures.js");
  const unifiedCss = read("spectrum/unified.css");

  assert.match(html, /const VERSION="9\.(?:50\.(?:1[1-9]|[2-9]\d)|(?:5[1-9]|[6-9]\d)\.\d+)";/);
  assert.match(html, /\{v:"9\.50\.11",date:"2026-12-20",items:\[/);
  for (const asset of [
    "spectrum/touch-gestures.css",
    "spectrum/touch-gestures.js",
    "spectrum/field-sales.css",
    "spectrum/field-sales.js",
    "spectrum/unified.css",
  ]) {
    const escaped = asset.replace(/\./g, "\\.");
    assert.match(html, new RegExp(`${escaped}\\?v=9\\.(?:50\\.(?:1[1-9]|[2-9]\\d)|(?:5[1-9]|[6-9]\\d)\\.\\d+)`), `Missing ?v=9.50.11+ for ${asset}`);
  }
  assert.match(html, /const viewHistoryRef=useRef\(\[\]\);/);
  assert.match(html, /window\.addEventListener\("popstate",h\)/);
  assert.match(html, /<(\$\{)?FieldSalesWorkspace\}[^>]*onBack=\$\{goBack\}/);
  assert.match(html, /<(\$\{)?AdminFieldCenter\}[^>]*onBack=\$\{goBack\}/);

  assert.match(fsJs, /class="fs-btn xs fs-back-btn"/);
  assert.match(fsJs, /class="fs-mobile-bnav"/);
  assert.match(fsJs, /class="fs-mobile-studio-switch"/);
  assert.match(fsJs, /data-mobile-pane=\$\{mobileStudioPane\}/);
  assert.match(fsJs, /Gitmapp Ana Alana Dön/);
  assert.doesNotMatch(fsJs, />\$\{me\.rep\.isAdmin \? "Çıkış" : me\.rep\.code\}<\/button>/);
  assert.match(fsJs, /class="fs-sheet-handle"/);
  assert.match(fsJs, /role="region" tabindex="0" aria-label="Canlı saha temsilcisi tablosu"/);

  assert.match(tgCss, /\.gm-edge-pill\s*\{[\s\S]*?z-index:2100;/);
  assert.match(tgCss, /\.gm-gesture-hud\s*\{[\s\S]*?bottom:[\s\S]*?z-index:2110;/);
  assert.match(tgCss, /dialog\.gm-swiping/);

  assert.match(fsCss, /@media \(max-width:820px\)/);
  assert.match(fsCss, /\[data-appearance="dark"\]/);
  assert.match(fsCss, /env\(safe-area-inset-top,0px\)/);
  assert.match(fsCss, /env\(safe-area-inset-left,0px\)/);
  assert.match(fsCss, /env\(safe-area-inset-right,0px\)/);
  assert.match(fsCss, /@media \(pointer:coarse\)/);
  assert.match(fsCss, /min-height:44px/);
  assert.match(fsCss, /\.fs-mobile-bnav/);
  assert.doesNotMatch(unifiedCss, /\.fs-studio-bar\{flex-wrap:wrap/);

  assert.doesNotMatch(tgJs, /closest\?\.\(\s*["'][^"']*\.view-in/);
  assert.doesNotMatch(tgJs, /closest\?\.\(\s*["'][^"']*\.ws-msgs/);
  for (const [name, src] of [["field-sales.css", fsCss], ["touch-gestures.css", tgCss], ["unified.css", unifiedCss]]) {
    assert.doesNotMatch(src, /border-(?:left|inline-start)(?:-width)?\s*:\s*[2-9](?:\.\d+)?px/i, `${name} K2b violation`);
  }
});

const chrome = findChrome();
test("v9.50.5 Chrome E2E: #saha mobile (390x844) & iPad (1024x768) overflow-free, back exits, bnav switches tabs, search unclipped", { skip: !chrome, timeout: 120000 }, async (t) => {
  const MIME = {
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".svg": "image/svg+xml",
    ".webp": "image/webp",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".json": "application/json; charset=utf-8",
  };
  const testUser = { id: "u-saha-1", name: "Merve Saha", nickname: "Merve", email: "merve@gitmapp.test", role: "admin", admin: true, credits: 100 };
  const sampleDeal = {
    id: "deal-1",
    sessionId: "SES-UR9V97",
    draftId: "DRF-1",
    customerName: "Anadolu Kompresör Servis",
    stage: "teklif",
    stageLabel: "Teklif ve ön ödeme",
    demoVersion: 1,
    demoHtml: "<!doctype html><html><body><h1>Anadolu Kompresör</h1></body></html>",
    demoTitle: "Anadolu Kompresör · Canlı Önizleme",
    nextDecision: "Ön ödeme / tahsilat onayı",
    packageId: "pack-1",
    packageTitle: "Kurumsal Web",
    listPrice: 2500000,
    netPrice: 2500000,
    vatRate: 20,
    vatAmount: 500000,
    totalAmount: 3000000,
    depositPct: 40,
    depositAmount: 1200000,
    depositPaid: 0,
    balanceAmount: 1800000,
    demoSpentKurus: 100,
    demoBudgetKurus: 1500,
    demoRemainingKurus: 1400,
    demoOpsCount: 1,
    demoOpsLimit: 10,
    voiceConsent: "pending",
    messages: [],
    revisions: [{ id: "rev-1", version: 1, prompt: "İlk demo" }],
    payments: [],
    invoices: [],
    assistSessions: [],
  };
  const mePayload = {
    rep: { userId: "u-saha-1", code: "MERKEZ", name: "Merve Saha", teamId: "merkez", isAdmin: true, isTeamManager: true, maxDiscountPct: 15 },
    deals: [sampleDeal],
    templates: [{ id: "kafe-qr-menu", title: "Kafe QR Menü", category: "kafe-restoran", categoryLabel: "Kafe", estimatedMinutes: 20 }],
    premiumShowcases: [],
    sectorPlaybooks: [],
    designPrinciples: [],
    sectors: [{ id: "sanayi", ad: "Sanayi & B2B" }],
    targetKinds: { site: "Web Sitesi", app: "Uygulama" },
    packs: [{ id: "pack-1", title: "Kurumsal Web", price: 2500000, depositPct: 40 }],
  };
  const todayPayload = {
    openDeals: [sampleDeal],
    followupsDue: [],
    activeClaims: [{ prospectId: "p-1", businessName: "Anadolu Kompresör Servis", repCode: "MERKEZ", repName: "Yönetici", teamId: "istanbul-anadolu", isMine: true }],
    trainingDrills: [{ id: "drill-no-voice", title: "Ses izni yok", summary: "Elle not ile devam et." }],
  };
  const prospectPayload = {
    policyNote: "Konum yalnız siz istediğinizde kullanılır.",
    regions: [{ id: "", label: "Tüm bölgeler" }],
    prospects: [],
  };

  const web = http.createServer((req, res) => {
    const clean = (req.url || "/").split("?")[0];
    if (clean === "/config.js") {
      res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
      res.end(`window.GMS_CONFIG = { api: "http://127.0.0.1:${web.address().port}" };\n`);
      return;
    }
    const json = (obj) => {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(obj));
    };
    if (clean === "/api/health") return json({ ok: true, ai: true, providers: { gitmapp: true } });
    if (clean === "/api/auth/me") return json({ user: testUser });
    if (clean === "/api/field/me") return json(mePayload);
    if (clean === "/api/field/deals") return json({ deals: [sampleDeal] });
    if (clean === "/api/field/deals/deal-1") return json({ deal: sampleDeal });
    if (clean === "/api/field/today") return json(todayPayload);
    if (clean === "/api/field/prospects") return json(prospectPayload);
    if (clean === "/api/field/templates") return json({ templates: mePayload.templates });
    if (clean.startsWith("/api/")) return json({ ok: true, user: testUser, items: [], apps: [], deals: [], reps: [], models: [], orders: [], threads: [], releases: [] });

    const rel = clean === "/" ? "index.html" : clean.replace(/^\/+/, "");
    const fp = resolve(ROOT, rel);
    if (!fp.startsWith(ROOT) || !existsSync(fp)) { res.writeHead(404); res.end("not found"); return; }
    res.writeHead(200, { "Content-Type": MIME[extname(fp)] || "application/octet-stream" });
    res.end(readFileSync(fp));
  });
  await new Promise((r) => web.listen(0, "127.0.0.1", r));

  const profile = mkdtempSync(join(tmpdir(), "gm-v9505-chrome-"));
  const proc = spawn(chrome, [
    "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
    "--remote-debugging-port=0", "--user-data-dir=" + profile, "about:blank",
  ], { stdio: "ignore" });

  let ws;
  t.after(async () => {
    try { ws?.close(); } catch {}
    try { proc.kill("SIGTERM"); } catch {}
    web.closeAllConnections?.();
    web.close();
    await Promise.race([once(proc, "exit"), wait(800)]);
    if (proc.exitCode === null) { try { proc.kill("SIGKILL"); } catch {} }
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch {}
  });

  let devPort;
  for (let i = 0; i < 200 && !devPort && proc.exitCode === null; i++) {
    await wait(100);
    try { devPort = Number(readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]); } catch {}
  }
  assert.ok(devPort, "Chromium başlatılmalı");
  const tabs = await (await fetch("http://127.0.0.1:" + devPort + "/json/list")).json();
  ws = new WebSocket(tabs.find((tb) => tb.type === "page").webSocketDebuggerUrl);
  await once(ws, "open");
  const pending = new Map();
  let seq = 0;
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (pending.has(m.id)) { const cb = pending.get(m.id); pending.delete(m.id); cb(m); }
  };
  const cdp = (method, params = {}) => new Promise((ok, bad) => {
    pending.set(++seq, (m) => m.error ? bad(Error(m.error.message)) : ok(m.result));
    ws.send(JSON.stringify({ method, params, id: seq }));
  });
  const js = async (expr) => {
    const r = await cdp("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const until = async (expr, msg = expr) => {
    for (let i = 0; i < 160; i++) {
      if (await js("Boolean(" + expr + ")")) return;
      await wait(100);
    }
    throw Error("Koşul sağlanmadı: " + msg);
  };

  await cdp("Runtime.enable");
  await cdp("Page.enable");
  await cdp("Page.addScriptToEvaluateOnNewDocument", {
    source: "try{localStorage.setItem('gms_tok',JSON.stringify('v9505-test-token'))}catch{}",
  });

  const siteUrl = `http://127.0.0.1:${web.address().port}`;
  // Phone 390x844
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, mobile: true, deviceScaleFactor: 2 });
  await cdp("Page.navigate", { url: `${siteUrl}/#saha` });
  await until("document.querySelector('.fs-wrap.is-dedicated .fs-mobile-bnav')", "Saha mobile bnav mounted");

  const bnavVisible = await js("getComputedStyle(document.querySelector('.fs-mobile-bnav')).display !== 'none'");
  assert.equal(bnavVisible, true, "Mobile bottom nav must be visible at 390px");

  // Click Bugün, Bulucu, Stüdyo, Teklif via mobile bnav and assert zero horizontal overflow
  for (const label of ["Bugün", "Bulucu", "Stüdyo", "Teklif"]) {
    await js(`[...document.querySelectorAll('.fs-mobile-bnav button')].find(b => b.textContent.includes('${label}'))?.click()`);
    await wait(180);
    const overflow = await js("(() => { const w = document.querySelector('.fs-wrap.is-dedicated'); return { sw: w.scrollWidth, cw: w.clientWidth, docSw: document.documentElement.scrollWidth, docCw: document.documentElement.clientWidth }; })()");
    assert.ok(overflow.sw <= overflow.cw + 1, `390px ${label}: fs-wrap overflow ${overflow.sw} > ${overflow.cw}`);
    assert.ok(overflow.docSw <= overflow.docCw + 1, `390px ${label}: document overflow ${overflow.docSw} > ${overflow.docCw}`);
    if (label === "Bugün") {
      const searchBox = await js("(() => { const i = document.querySelector('.fs-today-search input'); const r = i.getBoundingClientRect(); return { w: r.width, right: r.right, vw: window.innerWidth }; })()");
      assert.ok(searchBox.w >= 260, `Bugün search input too narrow on 390px: ${searchBox.w}`);
      assert.ok(searchBox.right <= searchBox.vw, `Bugün search input clipped on 390px: ${searchBox.right} > ${searchBox.vw}`);
    }
  }

  // iPad 1024x768
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1024, height: 768, mobile: false, deviceScaleFactor: 2 });
  await wait(200);
  for (const label of ["Bugün", "Bulucu", "Stüdyo", "Teklif"]) {
    await js(`[...document.querySelectorAll('.fs-studio-nav button')].find(b => b.textContent.includes('${label}'))?.click()`);
    await wait(160);
    const overflow = await js("(() => { const w = document.querySelector('.fs-wrap.is-dedicated'); return { sw: w.scrollWidth, cw: w.clientWidth }; })()");
    assert.ok(overflow.sw <= overflow.cw + 1, `1024px ${label}: fs-wrap overflow ${overflow.sw} > ${overflow.cw}`);
  }

  // Visible Geri button exits #saha back to previous/fallback view
  const backExists = await js("Boolean(document.querySelector('.fs-studio-bar .fs-back-btn'))");
  assert.equal(backExists, true, "Visible Geri button must be present in Saha top bar");
  await js("document.querySelector('.fs-studio-bar .fs-back-btn').click()");
  await until("!document.querySelector('.fs-wrap.is-dedicated')", "Geri button must exit #saha");
});
