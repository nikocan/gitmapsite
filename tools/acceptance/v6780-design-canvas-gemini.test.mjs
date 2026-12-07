import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(p, "utf8");

test("v6.78.0 Tasarım Sahnesi Gemini renk sistemine tam uyumludur; sabit beyaz tuval ve çakışan düzen kuralları kaldırılmıştır", () => {
  const html = read("index.html");
  const css = read("spectrum/design-canvas.css");
  const harmony = read("spectrum/gemini-harmony.css");
  const js = read("spectrum/design-canvas.js");

  assert.match(html, /const VERSION="6\.(?:7[89]|[89]\d)\.\d+";/);
  assert.match(html, /const CHANGELOG=\[\s*(?:\{[^}]+\},\s*)*\{v:"6\.78\.0",date:"2026-12-06"/);
  assert.match(html, /href="spectrum\/design-canvas\.css\?v=6\.78\.0"/);
  assert.match(html, /src="spectrum\/design-canvas\.js\?v=6\.78\.0"/);

  // Gemini token köprüsü (koyu & açık tema uyumu)
  assert.match(css, /--dc-canvas-bg:var\(--spectrum-bg/);
  assert.match(css, /--dc-card-bg:var\(--spectrum-panel/);
  assert.match(css, /--dc-primary:var\(--spectrum-button-primary/);
  assert.match(css, /--dc-on-primary:var\(--spectrum-on-action/);
  assert.match(css, /--dc-selected-bg:var\(--spectrum-button-selected/);

  // Eski sabit beyaz tuval ve mor/pembe degrade butonlar olmamalı
  assert.doesNotMatch(css, /background:#f8fafc/);
  assert.doesNotMatch(css, /background-color:#fafbfd/);
  assert.doesNotMatch(css, /linear-gradient\(135deg,#0ea5e9,#6366f1,#ec4899\)/);
  assert.doesNotMatch(css, /linear-gradient\(135deg,#2563eb,#7c3aed\)/);

  // gemini-harmony.css içinde .gm-dc-title-in sabit koyu #0f172a rengine zorlanmamalı
  assert.match(harmony, /\.gm-dc-title-in\s*\{[^}]*color:var\(--spectrum-text\)!important/);
  assert.doesNotMatch(harmony, /\.gm-dc-title-in\s*\{[^}]*#0f172a/);

  // Sıfır örtüşme: container query + flex-shrink:0 + birleşik üst HUD yığını
  assert.match(css, /container-type:inline-size/);
  assert.match(css, /@container dc-viewport \(max-width:\s*720px\)/);
  assert.match(css, /\.gm-dc-hud-top/);
  assert.match(css, /\.gm-dc-tool\s*\{[^}]*flex-shrink:0/);
  assert.match(css, /\.gm-dc-swatch\s*\{[^}]*flex-shrink:0/);
  assert.match(css, /\.gm-dc-chip\s*\{[^}]*flex-shrink:0/);

  // Kullanıcı arayüzü metinlerinde zorla "Beyaz Tasarım Sahnen" ifadesi olmamalı
  assert.doesNotMatch(js, /Beyaz Tasarım Sahnen Hazır/);
  assert.match(js, /Tasarım Sahnen Hazır/);
});

test("v6.77.0 Canlı Web Kesici /api/explorer/live res.page.html yanıtını doğru okur ve yeni sahne işlevleri aktiftir", () => {
  const js = read("spectrum/design-canvas.js");
  const srv = read("server/server.mjs");

  // Kritik Web Kesici yanıt düzeltmesi (res.page.html + device)
  assert.match(js, /api\("POST",\s*"\/api\/explorer\/live",\s*\{\s*url:\s*u,\s*device:\s*targetDevice\s*\}/);
  assert.match(js, /res\?\.page/);
  assert.match(js, /addSiteDnaCard/);
  assert.match(js, /gm-dc-spinner/);
  assert.match(js, /gm-dc-webresize/);

  // Yeni sahne işlevleri: not kartı, çerçeve çizimi, sürüklenebilir pin, pinch-to-zoom, redo, duplicate, export, clear
  assert.match(js, /function addNoteCard/);
  assert.match(js, /function startPinDrag/);
  assert.match(js, /function onViewportPointerMoveTouch/);
  assert.match(js, /duplicateItems/);
  assert.match(js, /exportBoardPng/);
  assert.match(js, /clearBoard/);
  assert.match(js, /addCustomColor/);
  assert.match(js, /cycleSurface/);
  assert.match(js, /notes,/);

  // Sunucu designCanvasRule not kartlarını işler
  assert.match(srv, /const notes = Array\.isArray\(raw\.notes\)/);
  assert.match(srv, /Sahne not kartları/);
});

test("v6.77.0 DesignCanvas VM duman testi: yeni HUD, not/çerçeve araçları ve Web Kesici hatasız üretilir", () => {
  const js = read("spectrum/design-canvas.js");
  const noop = () => {};
  const ReactStub = {
    useState: (init) => [typeof init === "function" ? init() : init, noop],
    useEffect: noop,
    useRef: (v) => ({ current: v }),
    useMemo: (fn) => fn(),
    useCallback: (fn) => fn,
  };
  const htmlTag = (strings, ...vals) => ({ strings, vals });
  const flatten = (node) => {
    if (!node) return "";
    if (typeof node === "string" || typeof node === "number") return String(node);
    if (Array.isArray(node)) return node.map(flatten).join(" ");
    if (node.strings) return node.strings.join(" ") + " " + (node.vals || []).map(flatten).join(" ");
    return "";
  };
  const sandbox = {
    window: {
      addEventListener: noop,
      removeEventListener: noop,
      devicePixelRatio: 1,
      matchMedia: () => ({ matches: false }),
    },
    document: {
      documentElement: { getAttribute: () => "dark" },
      createElement: () => ({ getContext: () => null }),
    },
    localStorage: { getItem: () => null, setItem: noop },
    URL,
    FileReader: function () {},
    Image: function () {},
    setTimeout,
    clearTimeout,
    console,
  };
  vm.runInNewContext(js, sandbox);
  const mod = sandbox.window.GitmappDesignCanvas({
    React: ReactStub,
    html: htmlTag,
    Icon: ({ n }) => ({ icon: n }),
    api: async () => ({ page: { html: "<h1>Test</h1>", finalUrl: "https://example.com" } }),
    LS: { get: (_k, d) => d, set: noop },
    toast: noop,
    openAuth: noop,
  });
  const rendered = mod.DesignCanvas({
    auth: { user: { id: "u1", name: "Test" } },
    embedded: false,
  });
  const out = flatten(rendered);
  assert.match(out, /gm-dc-hud-top/);
  assert.match(out, /Tasarım Sahnen Hazır/);
  assert.match(out, /Not Kartı/);
  assert.match(out, /Web Kesici/);
  assert.match(out, /Tasarıma Uygula/);
  assert.match(out, /gm-dc-webdrawer/);
});
