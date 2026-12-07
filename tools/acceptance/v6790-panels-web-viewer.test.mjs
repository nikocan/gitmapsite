import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(p, "utf8");

test("v6.79.0 sol panel daraltma rayı genişliği 56px olarak kilitlenir, inline genişlik çakışmaz ve dokunmatik kontroller ayrıştırılır", () => {
  const html = read("index.html");
  const dna = read("spectrum/antigravity-dna.css");
  const gestures = read("spectrum/touch-gestures.js");

  // Inline --shell-navigation-width artık expanded-width değişkenine taşındı; eski değer temizlenir
  assert.match(html, /shell\.style\.removeProperty\("--shell-navigation-width"\)/);
  assert.match(html, /shell\.style\.setProperty\("--shell-navigation-expanded-width"/);
  assert.doesNotMatch(html, /shell\.style\.setProperty\("--shell-navigation-width"/);
  assert.match(html, /class="ag-rail-sep"/);
  assert.match(html, /class="ag-rail-foot"/);
  assert.match(html, /sidebarToggleAt/);

  // CSS: daraltılmış ray her zaman 56px kilitli, sürükleme sırasında geçişler duraklatılır
  assert.match(dna, /\.app\.work-shell\.nav-compact\s*\{[\s\S]*--shell-navigation-width:var\(--workspace-rail-width,56px\)!important/);
  assert.match(dna, /\.app\.work-shell\.nav-compact > \.desktop-nav-rail\s*\{[\s\S]*width:var\(--workspace-rail-width,56px\)!important/);
  assert.match(dna, /\.app\.work-shell\.ag-resizing-shell/);

  // Dokunmatik hareket motoru elle aç/kapa düğmelerine ve yeniden boyutlandırma tutamaçlarına müdahale etmez
  assert.match(gestures, /inManualControl/);
  assert.match(gestures, /\.sidebar-toggle/);
  assert.match(gestures, /\.ag-side-resize/);
  assert.match(gestures, /\.desktop-nav-rail button/);
});

test("v6.79.0 araç çubuğu (WorkspaceToolbox) güvenli aç/kapa, sağ panelle karşılıklı dışlama ve konteyner uyumlu üst çubuk sunar", () => {
  const tb = read("catalog/workspace-toolbox.js");
  const dna = read("spectrum/antigravity-dna.css");

  assert.match(tb, /top\.current\?\.closest\?\.\("\.work-shell"\)/);
  assert.match(tb, /gm:toolbox-open/);
  assert.match(tb, /gm:right-panel-open/);
  assert.match(tb, /ag-resizing-shell/);
  assert.match(tb, /panel\.current\.querySelector\("\.tb-close"\)\?\.focus\?\.\(/);
  assert.match(tb, /panel\.current\?\.getBoundingClientRect\(\)/);
  assert.match(tb, /onToggleWorkspace\?\.\(\)/);

  // Üst çubuk kendi konteyner genişliğine göre uyarlanır
  assert.match(dna, /@container workspace-bar \(max-width:960px\)/);
  assert.match(dna, /@container workspace-bar \(max-width:780px\)/);
  assert.match(dna, /@container workspace-bar \(max-width:620px\)/);

  // Orta alan Stüdyo bölmesi 680px'e kadar yan yana, altında sohbeti gizlemeden dikey yığınlı kalır
  assert.match(dna, /@container studio-layout \(min-width:680px\) and \(max-width:799px\)/);
  assert.match(dna, /@container studio-layout \(max-width:679px\)/);
});

test("v6.79.0 Sağ Panel orta alan korumalı Üzerinde Aç / Yan Yana Sabitle düzeni ve gelişmiş Canlı Web İzleme motoru hatasız çalışır", () => {
  const rightJs = read("spectrum/right-web-panel.js");
  const rightCss = read("spectrum/right-web-panel.css");

  assert.match(rightCss, /--ag-panel-dock-w/);
  assert.match(rightCss, /\.ag-right-panel\.overlay/);
  assert.match(rightCss, /\.ag-web-progress/);
  assert.match(rightCss, /\.ag-web-viewport-box/);
  assert.match(rightCss, /\.ag-live-dna-bar/);
  assert.match(rightCss, /\.ag-clip-tray/);

  // RightWebPanel VM duman testi
  const listeners = [];
  const sandbox = {
    window: { innerWidth: 1180, innerHeight: 820 },
    document: { querySelector: () => null },
    localStorage: { getItem: () => null, setItem: () => {} },
    addEventListener: (ev, fn) => listeners.push([ev, fn]),
    removeEventListener: () => {},
    CustomEvent: class CustomEvent { constructor(t, d) { this.type = t; this.detail = d?.detail; } },
    URL
  };
  sandbox.window.addEventListener = sandbox.addEventListener;
  sandbox.window.removeEventListener = sandbox.removeEventListener;
  sandbox.window.dispatchEvent = () => {};
  vm.runInNewContext(rightJs, sandbox);
  assert.equal(typeof sandbox.window.GitmappRightWebPanel, "function");

  const fakeReact = {
    useState: (init) => [typeof init === "function" ? init() : init, () => {}],
    useEffect: () => {},
    useMemo: (fn) => fn(),
    useRef: (v) => ({ current: v })
  };
  const flatten = (node) => {
    if (node == null || typeof node === "boolean") return "";
    if (typeof node === "string" || typeof node === "number") return String(node);
    if (Array.isArray(node)) return node.map(flatten).join("");
    if (node.strings) return node.strings.map((s, i) => s + flatten(node.values[i])).join("");
    return "";
  };
  const fakeHtml = (strings, ...values) => ({ strings, values });
  const { RightWebPanel } = sandbox.window.GitmappRightWebPanel({
    React: fakeReact,
    html: fakeHtml,
    Icon: ({ n }) => `[icon:${n}]`,
    api: async () => ({}),
    copyText: () => {},
    toast: () => {}
  });
  const tree = RightWebPanel({
    open: true,
    onClose: () => {},
    onSendPrompt: () => {},
    onImportToStudio: async () => {},
    onAddPageToProject: async () => {},
    myApps: [],
    go: () => {},
    auth: { user: null },
    openAuth: () => {},
    context: { view: "Stüdyo", title: "Deneme", branch: "main", busy: false },
    ServerWorkspace: null
  });
  const rendered = flatten(tree);
  assert.ok(rendered.includes("ag-right-panel"));
  assert.ok(rendered.includes("overlay"));
  assert.ok(rendered.includes("Paneli yan yana sabitle"));
  assert.ok(rendered.includes("Tablet"));
  assert.ok(rendered.includes("Sığdır"));
  assert.ok(rendered.includes("Sayfayı yenile"));
  assert.ok(rendered.includes("Yer imlerine ekle"));
  assert.ok(rendered.includes("Sihirli Yakala"));
});
