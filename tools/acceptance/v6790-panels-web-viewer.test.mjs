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
  assert.ok(rendered.includes("ag-right-backdrop"));
  assert.ok(rendered.includes("ag-rp-tab-lbl"));
  assert.ok(rendered.includes("ag-right-panel"));
  assert.ok(rendered.includes("docked"));
  assert.ok(rendered.includes("Yan yana sabit (Üzerinde Aç'a geç)"));
  assert.ok(rightJs.includes("Tablet"));
  assert.ok(rightJs.includes("Panele sığdır"));
  assert.ok(rightJs.includes("Sayfayı yenile"));
  assert.ok(rightJs.includes("Yer imlerine ekle"));
  assert.ok(rightJs.includes("Sihirli Yakala"));
});

test("v6.79.0 GitmappLayoutSnap makul sınırlar ve sınırı geçince en yakın tarafa mıknatıslı geçiş kurallarını doğru hesaplar", () => {
  const gesturesJs = read("spectrum/touch-gestures.js");
  const sandbox = { window: { innerWidth: 1180, innerHeight: 820 }, document: null };
  vm.runInNewContext(gesturesJs, sandbox);
  const snap = sandbox.window.GitmappLayoutSnap;
  assert.ok(snap, "GitmappLayoutSnap yüklenmelidir");

  // Sol panel: iPad 1024px'te makul üst sınır (<=300px), 184px altında 56px şeride oturur, üstünde 216px min
  const lb = snap.leftBounds(1024);
  assert.equal(lb.rail, 56);
  assert.equal(lb.min, 216);
  assert.ok(lb.max <= 300, `iPad sol menü üst sınırı makul olmalı, geldi: ${lb.max}`);
  assert.deepEqual({ ...snap.commitLeftSnap(170, 1024) }, { action: "collapse", width: 56 });
  assert.deepEqual({ ...snap.commitLeftSnap(195, 1024) }, { action: "resize", width: 216 });
  assert.deepEqual({ ...snap.commitLeftSnap(440, 1024) }, { action: "resize", width: lb.max });
  assert.deepEqual({ ...snap.commitLeftSnap(265, 1440) }, { action: "resize", width: 260 }); // ±10px ideal detent
  assert.deepEqual({ ...snap.commitLeftSnap(130, 1024, { fromCompact: true }) }, { action: "expand", width: 260 });
  assert.deepEqual({ ...snap.commitLeftSnap(85, 1024, { fromCompact: true }) }, { action: "collapse", width: 56 });

  // Sağ panel: 280px altında otomatik kapanır, 300px'te en yakın sınır olan 320px'e oturur, geniş sınırda Geniş Odak açar
  const closeFin = snap.commitRightSnap(260, 1180);
  assert.equal(closeFin.action, "close");
  const minFin = snap.commitRightSnap(300, 1180);
  assert.equal(minFin.action, "resize");
  assert.equal(minFin.width, 320);
  const wideFin = snap.commitRightSnap(980, 1180, { docked: false });
  assert.equal(wideFin.action, "wide");
  assert.equal(wideFin.wide, true);
  // Sabit (docked) modda orta alan >=300px korunur
  const dockMax = snap.rightBounds(1280, { docked: true, navW: 260 });
  assert.ok(1280 - 260 - dockMax.max >= 300, "Docked modda orta alan en az 300px kalmalı");

  // Stüdyo bölücü: ortada %50/%50 mıknatıs, sınır ötesinde odak etiketi
  const midSnap = snap.resolveSplitSnap(505, 1000, 320, 680);
  assert.equal(midSnap.intent, "center");
  assert.equal(midSnap.value, 500);
  assert.equal(snap.resolveSplitSnap(250, 1000, 320, 680).intent, "edge-min");
  assert.equal(snap.resolveSplitSnap(750, 1000, 320, 680).intent, "edge-max");

  // Tablet / orta ekranda (821–1339px) akıllı dengeleme aktif, geniş masaüstünde pasif
  assert.equal(snap.shouldCompactLeftForRight(1024), true);
  assert.equal(snap.shouldCompactLeftForRight(1180), true);
  assert.equal(snap.shouldCompactLeftForRight(1440), false);
});

test("v6.79.0 sağ panel sekmeleri çakışmaz, komut rozetleri kırpılmaz, katalog çubuğu tek satır kalır ve akıllı panel dengeleme çalışır", () => {
  const rightCss = read("spectrum/right-web-panel.css");
  const dna = read("spectrum/antigravity-dna.css");
  const html = read("index.html");

  // Sağ panel: container-query aktif genişleyen sekmeler + flex:none + kırpılmayan komut rozetleri + backdrop + dokunmatik hover düzeltmesi
  assert.match(rightCss, /container-name:right-panel/);
  assert.match(rightCss, /@container right-panel \(max-width:560px\)/);
  assert.match(rightCss, /\.ag-rp-tabs button\s*\{[\s\S]*flex:0 0 auto/);
  assert.match(rightCss, /\.ag-cmd-item code\s*\{[\s\S]*flex:0 0 auto;white-space:nowrap/);
  assert.match(rightCss, /\.ag-right-backdrop\.open/);
  assert.match(rightCss, /@media\(hover:hover\)\s*\{\s*\.ag-resize-handle:hover::after/);

  // Üst katalog menüsü tek satırda kalır ("Diğer bölümler" alt satıra düşmez) + snap pill & rail resize
  assert.match(dna, /\.app\.work-shell \.view-in > \.catalog-tool-nav\s*\{[\s\S]*flex-wrap:nowrap!important/);
  assert.match(dna, /container-name:catalog-nav/);
  assert.match(dna, /\.ag-snap-pill/);
  assert.match(dna, /\.ag-rail-resize/);

  // Akıllı yerleşim dengeleme ve daraltılmış raydan dışa çekme kancaları
  assert.match(html, /gm:right-panel-state/);
  assert.match(html, /gm:close-right-panel/);
  assert.match(html, /ag-rail-resize/);
  assert.match(html, /GitmappLayoutSnap/);
});

