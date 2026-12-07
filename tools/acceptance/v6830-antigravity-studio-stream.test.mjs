import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(p, "utf8");

test("v6.83.0 Antigravity Stüdyo Akışı: sıkışma/çakışma önleme, rAF takip kaydırması ve kompakt akış şeridi", () => {
  const html = read("index.html");
  const sfsJs = read("spectrum/studio-flow-stage.js");
  const sfsCss = read("spectrum/studio-flow-stage.css");

  // Sürüm, değişiklik günlüğü ve önbellek sorguları
  assert.match(html, /const VERSION="6\.8[3-9]\.\d+";/);
  assert.match(html, /\{v:"6\.83\.0",date:"2026-12-07"/);
  assert.match(html, /href="spectrum\/studio-flow-stage\.css\?v=6\.8[3-9]\.\d+"/);
  assert.match(html, /src="spectrum\/studio-flow-stage\.js\?v=6\.8[3-9]\.\d+"/);

  // Aktif Stüdyo konuşmasındaki inline vitrin varsayılan olarak gizli/istek-bazlı açılmalı (v6.84.0: flowVitrinOpen)
  assert.match(html, /flowVitrinOpen&&html`<\$\{StudioFlowStage\}\s+variant="inline"/);

  // Takip kaydırması rAF ile boyama sonrası çalışmalı ve yeni gönderimde tekrar kilitlenmeli
  assert.match(html, /requestAnimationFrame\(sync\)/);
  assert.match(html, /cancelAnimationFrame\(raf\)/);
  assert.match(html, /followChat\.current=true;setChatAway\(false\);/);

  // .ws-msgs dikey flex sıkışmasını ve taşma takılmasını engelleyen CSS kuralları
  assert.match(sfsCss, /\.app\.work-shell \.ws-msgs\s*\{[\s\S]*overflow-y:\s*auto;[\s\S]*overflow-x:\s*hidden;/);
  assert.match(sfsCss, /\.app\.work-shell \.ws-msgs\s*>\s*\*\s*\{[\s\S]*flex-shrink:\s*0;/);
  assert.match(sfsCss, /\.gm-sfs\s*\{[\s\S]*flex:\s*0 0 auto;[\s\S]*flex-shrink:\s*0;[\s\S]*overflow-x:\s*clip;[\s\S]*overflow-y:\s*visible;/);
  assert.doesNotMatch(sfsCss, /container-type:\s*inline-size/);

  // Rozet ve üst mockup metin çakışmasını engelleyen güvenli üst boşluk ve metin kırpma
  assert.match(sfsCss, /\.gm-sfs-visual\s*\{[\s\S]*padding:\s*38px 12px 0;/);
  assert.match(sfsCss, /\.gm-sfs-cat-badge,\s*\.gm-sfs-metric-badge\s*\{[\s\S]*max-width:\s*calc\(50% - 13px\);[\s\S]*text-overflow:\s*ellipsis;/);
  assert.match(sfsCss, /\.gm-sfs-track\s*\{[\s\S]*touch-action:\s*pan-x pan-y;/);
  assert.match(sfsCss, /\.gm-sfs-card\s*\{[\s\S]*touch-action:\s*pan-x pan-y;/);

  // JS tarafında Antigravity akış sürekliliği (busy + ekleme sonrası otomatik daraltma, dokunmatik draggable koruması)
  assert.match(sfsJs, /revealInlineStage/);
  assert.match(sfsJs, /pointer:\s*coarse/);
  assert.match(sfsJs, /draggable=\$\{!isCoarsePointer\}/);
  assert.match(sfsJs, /is-compact/);
  assert.match(sfsJs, /Vitrini Aç/);
});

test("v6.83.0 GitmappStudioFlowStage VM testi: kompakt inline şerit, busy/ekleme otomatik daraltma ve dokunmatik draggable", () => {
  const noop = () => {};
  const createEnv = (coarsePointer) => {
    const sb = {
      window: {
        addEventListener: noop,
        removeEventListener: noop,
        dispatchEvent: noop,
        matchMedia: (q) => ({ matches: coarsePointer && /pointer:\s*coarse/.test(q) })
      },
      document: { documentElement: { classList: { add: noop, remove: noop } }, querySelectorAll: () => [] },
      CustomEvent: function (t, o) { this.type = t; this.detail = o?.detail; },
      console
    };
    vm.runInNewContext(read("catalog/premium-mobile-50.js"), sb);
    vm.runInNewContext(read("spectrum/studio-flow-stage.js"), sb);
    return sb.window.GitmappStudioFlowStage;
  };

  const htmlTag = (strings, ...vals) => ({ strings, vals });
  const flatten = (node) => {
    if (node === null || node === undefined) return "";
    if (typeof node === "string" || typeof node === "number" || typeof node === "boolean") return String(node);
    if (Array.isArray(node)) return node.map(flatten).join(" ");
    if (node.strings) {
      let out = "";
      for (let i = 0; i < node.strings.length; i++) {
        out += node.strings[i];
        if (i < node.vals.length) out += flatten(node.vals[i]);
      }
      return out;
    }
    return "";
  };

  const sampleTemplates = [
    { id: "mola", name: "Mola Seans", sector: "Yaşam", desc: "Odak ve nefes seans uygulaması", feat: ["Zamanlayıcı", "Rutin"], pr: "#6366f1", ac: "#22d3ee", type: "app", kind: "app", emoji: "🧘" }
  ];

  // 1. Inline defaultExpanded=false -> kompakt tek satır Antigravity şeridi
  const SFSDesktop = createEnv(false);
  const ReactStub = {
    useState: (init) => [typeof init === "function" ? init() : init, noop],
    useEffect: noop,
    useRef: (v) => ({ current: v }),
    useMemo: (fn) => fn(),
    useCallback: (fn) => fn
  };
  const desktopMod = SFSDesktop({ React: ReactStub, html: htmlTag, Icon: ({ n }) => ({ icon: n }), toast: noop, track: noop });
  const compactOut = flatten(desktopMod.StudioFlowStage({
    variant: "inline",
    defaultExpanded: false,
    promptText: "",
    kind: "app",
    hasProject: true,
    projectTitle: "Mola Seans",
    templateLib: sampleTemplates
  }));

  assert.match(compactOut, /is-compact/, "Daraltılmış inline sahne is-compact sınıfı taşımalı");
  assert.match(compactOut, /Vitrini Aç/, "Daraltılmış inline sahnede 'Vitrini Aç' etiketi görünmeli");
  assert.match(compactOut, /Mola Seans/, "Kompakt durumda aktif proje adı özet şeritte görünmeli");
  assert.doesNotMatch(compactOut, /gm-sfs-narration/, "Kompakt inline durumda çok satırlı ajan anlatımı yer kaplamamalı");
  assert.doesNotMatch(compactOut, /gm-sfs-track/, "Daraltılmış durumda kart rayı render edilmemeli");

  // 2. Masaüstünde açık kartlarda draggable=true, kaba dokunmatik ekranda draggable=false
  const desktopExpanded = flatten(desktopMod.StudioFlowStage({
    variant: "inline",
    defaultExpanded: true,
    promptText: "Mola Seans",
    kind: "app",
    hasProject: true,
    projectTitle: "Mola Seans",
    templateLib: sampleTemplates
  }));
  assert.match(desktopExpanded, /draggable=true/, "Masaüstünde kartlar HTML5 sürükle-bırak desteklemeli");

  const SFSTouch = createEnv(true);
  const touchMod = SFSTouch({ React: ReactStub, html: htmlTag, Icon: ({ n }) => ({ icon: n }), toast: noop, track: noop });
  const touchExpanded = flatten(touchMod.StudioFlowStage({
    variant: "inline",
    defaultExpanded: true,
    promptText: "Mola Seans",
    kind: "app",
    hasProject: true,
    projectTitle: "Mola Seans",
    templateLib: sampleTemplates
  }));
  assert.match(touchExpanded, /draggable=false/, "Dokunmatik cihazda kaydırma takılmasın diye yerel HTML5 draggable kapalı olmalı");
  assert.match(touchExpanded, /gm-sfs-drag-pill/, "Dokunmatik sürükle-bırak tutamacı yine erişilebilir kalmalı");
});
