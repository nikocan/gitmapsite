import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(p, "utf8");

function loadDesignCanvasModule() {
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
  return sandbox.window.GitmappDesignCanvas({
    React: ReactStub,
    html: htmlTag,
    Icon: ({ n }) => ({ icon: n }),
    api: async () => ({ page: { html: "<h1>Test</h1>", finalUrl: "https://example.com" } }),
    LS: { get: (_k, d) => d, set: noop },
    toast: noop,
    openAuth: noop,
  });
}

test("v6.80.0 Web Kesici ve Tasarım Sahnesi narin AI Stüdyo ışık çerçevesi, iniş parlaması ve tek tıkla aktarım kablolarına sahiptir", () => {
  const html = read("index.html");
  const css = read("spectrum/design-canvas.css");
  const js = read("spectrum/design-canvas.js");
  const explorer = read("server/web-explorer.mjs");
  const srv = read("server/server.mjs");

  // Sürüm & asset bağlantıları
  assert.match(html, /const VERSION="6\.80\.0";/);
  assert.match(html, /const CHANGELOG=\[\s*\{v:"6\.80\.0",date:"2026-12-06"/);
  assert.match(html, /href="spectrum\/design-canvas\.css\?v=6\.80\.0"/);
  assert.match(html, /src="spectrum\/design-canvas\.js\?v=6\.80\.0"/);

  // Web Kesici üst bölüm güvenli rozet + AI Stüdyo ışık çerçevesi + rol çıkarımı
  assert.match(explorer, /@keyframes gmClipOrbit/);
  assert.match(explorer, /@keyframes gmClipFlash/);
  assert.match(explorer, /data-top-edge/);
  assert.match(explorer, /function inferClipRole/);

  // İniş parlaması, parça listesi, canlı yapboz ve narin AI Stüdyo ışık süzmesi CSS kuralları
  assert.match(css, /\.gm-dc-drop-beacon/);
  assert.match(css, /\.gm-dc-item\[data-just-landed="true"\]::after/);
  assert.match(css, /\.gm-dc-magic-veil::before/);
  assert.match(css, /\.gm-dc-pieces-panel/);
  assert.match(css, /\.gm-dc-puzzle-stage/);
  assert.match(css, /\.gm-dc-puzzle-fly/);
  assert.match(css, /\.gm-dev-magic-land::after/);
  assert.match(css, /prefers-reduced-motion:reduce[\s\S]*\.gm-dc-magic-veil::before/);

  // Stüdyo geliştirme alanına tek tıkla görsel + hazır ilk komut + ışık süzmesi aktarımı
  assert.match(js, /async function promoteWithMagicBeam/);
  assert.match(js, /async function runPuzzleAssembly/);
  assert.match(html, /magicLand/);
  assert.match(html, /gm-dev-magic-land/);
  assert.match(html, /boardImage/);
  assert.match(html, /templatePrompt/);

  // Sunucu designCanvasRule yeni alanları işler
  assert.match(srv, /const purpose = clean\(raw\.purpose/);
  assert.match(srv, /const suggestions = Array\.isArray\(raw\.suggestions\)/);
  assert.match(srv, /const pieces = Array\.isArray\(raw\.pieces\)/);
});

test("v6.79.0 sıfır üst üste binme motoru, otomatik Türkçe parça isimlendirme ve Yan Yana Diz kusursuz çalışır", () => {
  const mod = loadDesignCanvasModule();
  const { findNonOverlappingSpot, arrangeSideBySideLayout, autoNamePiece } = mod._helpers;

  // Ardışık 5 parça aynı merkez noktasına bırakıldığında hiçbiri üst üste binmemeli
  const placed = [];
  for (let i = 0; i < 5; i++) {
    const w = 300, h = 220;
    const spot = findNonOverlappingSpot(placed, w, h, 200, 160);
    placed.push({ id: "p" + i, kind: "web-clip", x: spot.x, y: spot.y, w, h });
  }
  for (let i = 0; i < placed.length; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      const a = placed[i], b = placed[j];
      const intersects = a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
      assert.equal(intersects, false, `Parça ${i} ve ${j} üst üste binmemeli`);
    }
  }

  // Yan Yana Diz üst üste yığılmış parçaları temizce ayırmalı ve bağlı pini birlikte taşımalı
  const stacked = [
    { id: "a", kind: "web-clip", x: 100, y: 100, w: 320, h: 240 },
    { id: "b", kind: "web-clip", x: 110, y: 110, w: 320, h: 240 },
  ];
  const pins = [{ id: "pin1", itemId: "b", x: 150, y: 150, note: "Bu buton stilini kullan" }];
  const arranged = arrangeSideBySideLayout(stacked, pins);
  assert.ok(arranged.items[1].x >= arranged.items[0].x + arranged.items[0].w + 30, "Parçalar yan yana ayrılmalı");
  assert.equal(arranged.pins[0].x, 150 + (arranged.items[1].x - 110), "Bağlı iğne notu parçayla birlikte taşınmalı");

  // Otomatik Türkçe isimlendirme
  const billingName = autoNamePiece({ kind: "web-clip", tag: "section", rawLabel: "Enable any billing model", text: "Pro Plan Billed monthly" }, []);
  assert.match(billingName, /Fiyat Kartı/);
  const heroName = autoNamePiece({ kind: "web-clip", tag: "h1", rawLabel: "Accept payments globally", text: "Accept payments" }, []);
  assert.match(heroName, /Ana Başlık/);
  const imgName = autoNamePiece({ kind: "image", rawLabel: "IMG_1334" }, [{ id: "1", pieceNo: 1 }]);
  assert.match(imgName, /Ekran Parçası #2/);
});

test("v6.79.0 AI Akıl Yürütme, otomatik öneriler ve Yapboz HTML sentezi tutarlı çıktı üretir", () => {
  const mod = loadDesignCanvasModule();
  const { analyzeStageForPuzzle, composePuzzleHtml } = mod._helpers;

  const pieces = [
    { id: "c1", kind: "web-clip", role: "pricing", title: "Fiyat Kartı · Pro Plan", text: "Enable any billing model Pro Plan monthly", html: "<div class='card'><h3>Pro Plan</h3></div>", colors: ["#635bff", "#0a2540"], x: 80, y: 120, w: 320, h: 240 },
    { id: "c2", kind: "web-clip", role: "hero", title: "Ana Başlık · Global Payments", text: "Accept and optimise payments globally", html: "<section><h1>Accept payments</h1></section>", colors: ["#4285f4"], x: 440, y: 120, w: 340, h: 240 },
  ];
  const pins = [{ id: "p1", itemId: "c1", target: "Fiyat Kartı · Pro Plan", note: "Bu buton stilini kullan" }];

  const plan = analyzeStageForPuzzle({
    pieces,
    pins,
    notes: [],
    goal: "Abonelik ve ödeme web sayfası yap",
    device: "desktop",
    tone: "dark",
    radius: "pill",
    palette: ["#635bff", "#4285f4"],
    targetOverride: "site",
  });

  assert.equal(plan.targetType, "site");
  assert.match(plan.purpose, /Abonelik ve ödeme/);
  assert.ok(plan.reasoning.length >= 3, "En az 3 akıl yürütme adımı üretilmeli");
  assert.ok(plan.suggestions.some((s) => s.id === "sug_navbar"), "Eksik üst menü için otomatik öneri üretilmeli");
  assert.equal(plan.planSlots.length, 2);
  // Hero rolü pricing'den önce sıralanmalı
  assert.equal(plan.planSlots[0].pieceId, "c2");
  assert.equal(plan.planSlots[1].pieceId, "c1");

  const outHtml = composePuzzleHtml({
    plan,
    pieces,
    pins,
    notes: [],
    palette: ["#635bff", "#4285f4"],
    tone: "dark",
    radius: "pill",
    device: "desktop",
    title: "Ödeme Platformu",
  });
  assert.match(outHtml, /<!doctype html>/i);
  assert.match(outHtml, /Bu buton stilini kullan/);
  assert.match(outHtml, /Pro Plan/);
  assert.match(outHtml, /Accept payments/);
});

test("v6.79.0 DesignCanvas VM duman testi: Parçalar sayacı, Yapboz ve Geliştirmeye Aktar kontrolleri hatasız render edilir", () => {
  const mod = loadDesignCanvasModule();
  const flatten = (node) => {
    if (!node) return "";
    if (typeof node === "string" || typeof node === "number") return String(node);
    if (Array.isArray(node)) return node.map(flatten).join(" ");
    if (node.strings) return node.strings.join(" ") + " " + (node.vals || []).map(flatten).join(" ");
    return "";
  };
  const rendered = mod.DesignCanvas({
    auth: { user: { id: "u1", name: "Test" } },
    embedded: false,
    onPromoteToStudio: () => {},
  });
  const out = flatten(rendered);
  assert.match(out, /Parçalar/);
  assert.match(out, /gm-dc-count-pill/);
  assert.match(out, /Tasarıma Uygula/);
  assert.match(out, /Web Kesici/);
});
