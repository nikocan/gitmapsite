import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(p, "utf8");

test("v6.79.0 index.html Antigravity DNA, Canlı Web Explorer, Gemini Tasarım Sahnesi, Parmak Hareketleri, Kod/Sunucu Alanı, Gemini Renk Uyumu, Akış Zaman Çizelgesi ve Bağlam Şeridini yükler", () => {
  const html = read("index.html");
  const wcbJs = read("spectrum/workspace-context-bar.js");
  assert.match(html, /const VERSION="6\.(?:7[7-9]|[89]\d)\.\d+";/);
  assert.match(html, /const CHANGELOG=\[\s*\{v:"6\.(?:7[7-9]|[89]\d)\.\d+",date:"2026-12-0[67]"/);

  const mobileIdx = html.indexOf('href="spectrum/mobile-workspace.css');
  const rightPanelCssIdx = html.search(/href="spectrum\/right-web-panel\.css\?v=6\.(?:7\d|8\d)\.\d+"/);
  const contextBarCssIdx = html.search(/href="spectrum\/workspace-context-bar\.css\?v=6\.(?:7\d|8\d)\.\d+"/);
  const dnaIdx = html.search(/href="spectrum\/antigravity-dna\.css\?v=6\.(?:7\d|8\d)\.\d+"/);
  const magicCssIdx = html.search(/href="spectrum\/magic-prompt\.css\?v=6\.(?:7\d|8\d)\.\d+"/);
  const gestureCssIdx = html.search(/href="spectrum\/touch-gestures\.css\?v=6\.(?:7\d|8\d)\.\d+"/);
  const codeCssIdx = html.search(/href="spectrum\/code-workspace\.css\?v=6\.(?:7\d|8\d)\.\d+"/);
  const serverCssIdx = html.search(/href="spectrum\/server-workspace\.css\?v=6\.(?:7\d|8\d)\.\d+"/);
  const harmonyCssIdx = html.search(/href="spectrum\/gemini-harmony\.css\?v=6\.(?:7[6-9]|8\d)\.\d+"/);
  assert.ok(mobileIdx > 0 && rightPanelCssIdx > mobileIdx && contextBarCssIdx > rightPanelCssIdx && dnaIdx > contextBarCssIdx && magicCssIdx > dnaIdx && gestureCssIdx > magicCssIdx && codeCssIdx > gestureCssIdx && serverCssIdx > codeCssIdx && harmonyCssIdx > serverCssIdx);
  assert.match(html, /const drawerNavigation=matchMedia\("\(max-width:820px\)"\);/);
  assert.match(html, /class="ag-side-resize"/);
  assert.match(wcbJs, /class="ag-ctx-strip gm-wcb gm-wcb-header"/);
  assert.match(html, /class="ag-right-trigger"/);
  assert.match(html, /<\$\{RightWebPanel\}/);
  assert.match(html, /<\$\{WorkspaceContextBar\}/);
  assert.match(html, /<span class="sess-t"><b>\$\{name\}<\/b><small><\$\{Icon\} n=\$\{sessWhereIc\(r\)\} s=\$\{11\}\/><span>/);
  assert.doesNotMatch(html, /\.cc-side \.nav\.sess \.sess-t b\{background:none!important/);

  const tokens = read("spectrum/tokens.css");
  const rightCss = read("spectrum/right-web-panel.css");
  const dna = read("spectrum/antigravity-dna.css");
  assert.match(tokens, /--spectrum-bg:#0e1015/);
  assert.match(tokens, /--spectrum-shell:#13161d/);
  assert.match(tokens, /--spectrum-panel:#171b24/);
  assert.match(tokens, /--spectrum-button-primary:#a8c7fa/);
  assert.match(tokens, /--spectrum-text:#e8edf6/);
  assert.match(rightCss, /\.app\.work-shell\.ag-right-open > \.main/);
  assert.match(rightCss, /\.ag-rp-table/);
  assert.match(rightCss, /\.ag-state-pill\[data-state="running"\]/);
  assert.match(dna, /@keyframes ag-text-shimmer/);
  assert.match(dna, /\.ag-side-resize/);
  assert.match(dna, /\.ag-ctx-strip/);
  assert.match(dna, /\.hist \.hrow \.rec-open/);
  assert.match(dna, /display:flex!important;/);
  assert.match(dna, /overflow:visible!important;/);
  assert.match(dna, /:root\[data-spectrum="light"\].*\.hrow\.st-run/s);
});

test("v6.65.0 buton kenar/alt gölgesi ve sol kenar hilali kuralı sistem istemi ve tasarım politikasında kalıcıdır", () => {
  const policy = read("server/design-policy.mjs");
  const prompts = read("server/prompts.mjs");
  const nextTokens = read("next-design/tokens.js");
  assert.match(policy, /DÜĞME VE SEÇİLİ ÖĞE KALİTESİ/);
  assert.match(policy, /border-left/);
  assert.match(prompts, /border-left/);
  assert.doesNotMatch(nextTokens, /5px 5px 0 var\(--next-project-border\)/);
});

test("v6.69.0 istem kutusu Antigravity ölçülerinde kompakt, tabana yakın ve gereksiz alt sayaçsızdır", () => {
  const dna = read("spectrum/antigravity-dna.css");
  assert.match(dna, /\.design-composer form\.gbox\.prompt-shell > \.gin\.prompt-editor/);
  assert.match(dna, /min-height:28px!important/);
  assert.match(dna, /max-height:150px!important/);
  assert.match(dna, /white-space:pre-wrap!important/);
  assert.match(dna, /\.gbar\.composer-controls \.gnote/);
});

test("v6.65.0 catalog/premium-mobile-50.js 10 sektör ve tam 50 premium uygulama şablonu sunar", () => {
  const code = read("catalog/premium-mobile-50.js");
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox);
  const { SECTORS, TEMPLATES } = sandbox.window.GM_PREMIUM_MOBILE_50;
  assert.equal(SECTORS.filter((s) => s.id !== "all").length, 10);
  assert.equal(TEMPLATES.length, 50);
  const uniqueIds = new Set(TEMPLATES.map((t) => t.id));
  assert.equal(uniqueIds.size, 50);
  for (const t of TEMPLATES) {
    assert.ok(t.title && t.subtitle && t.prompt.length > 100);
    assert.ok(Array.isArray(t.skills) && t.skills.length >= 3);
    assert.ok(Array.isArray(t.screens) && t.screens.length >= 3);
    assert.match(t.prompt, /border-left/);
  }
});

test("v6.71.0 Canlı Web Explorer sihirli ışık çerçevesi, Tasarım DNA modalı ve Stüdyo aktarımını sunar", () => {
  const html = read("index.html");
  const rightJs = read("spectrum/right-web-panel.js");
  const rightCss = read("spectrum/right-web-panel.css");
  assert.match(html, /onImportToStudio=/);
  assert.match(html, /onAddPageToProject=/);
  assert.match(html, /class="gm-dna-chip"/);
  assert.match(rightJs, /\/api\/explorer\/live/);
  assert.match(rightJs, /\/api\/explorer\/capture/);
  assert.match(rightJs, /\/api\/explorer\/bundle/);
  assert.match(rightJs, /Sihirli Yakala/);
  assert.match(rightJs, /Bu Tasarımı Kullan/);
  assert.match(rightCss, /@property --ag-beam-angle/);
  assert.match(rightCss, /\.ag-magic-frame\[data-capturing="true"\]::before/);
  assert.match(rightCss, /@media\(prefers-reduced-motion:reduce\)/);
});

test("v6.71.0 tek tip açılır pencereler, ultra kompakt 2 satırlı istem kutusu, tam ekran tuval ve Sihirli Prompt hazırdır", () => {
  const html = read("index.html");
  const dna = read("spectrum/antigravity-dna.css");
  const mpCss = read("spectrum/magic-prompt.css");
  const mpJs = read("spectrum/magic-prompt.js");

  // Eski sıcak kahve/şeftali sabit onay renkleri kaldırıldı
  assert.doesNotMatch(html, /c="#d97757"/);
  assert.doesNotMatch(html, /c="var\(--clay\)"/);
  assert.match(dna, /\.ccpop,/);
  assert.match(dna, /grid-template-columns:auto minmax\(0,1fr\)!important/);

  // Tam ekran tuval & Sihirli Prompt bağlantıları
  assert.match(html, /spectrum\/magic-prompt\.js\?v=6\.71\.0/);
  assert.match(html, /gm-canvas-fullscreen/);
  assert.match(html, /gm-fs-hud/);
  assert.match(html, /<\$\{MagicPromptHost\}/);
  assert.match(mpCss, /\.gm-mp-shell\[data-shape="bottom"\]/);
  assert.match(mpCss, /\.gm-mp-shell\[data-shape="top"\]/);
  assert.match(mpCss, /\.gm-mp-shell\[data-shape="left"\]/);
  assert.match(mpCss, /\.gm-mp-shell\[data-shape="right"\]/);
  assert.match(mpCss, /\.gm-mp-shell\[data-shape="float"\]/);
  assert.match(mpCss, /\.gm-mp-orb/);
  assert.match(mpCss, /@media\(prefers-reduced-motion:reduce\)/);

  // MagicPromptHost VM duman testi (docked / minimized / floating)
  const sandbox = {
    window: { innerWidth: 1280, innerHeight: 800 },
    localStorage: { getItem: () => null, setItem: () => {} },
    addEventListener: () => {},
    removeEventListener: () => {}
  };
  vm.runInNewContext(mpJs, sandbox);
  assert.equal(typeof sandbox.window.GitmappMagicPrompt, "function");

  const fakeReact = {
    useState: (init) => [typeof init === "function" ? init() : init, () => {}],
    useEffect: () => {},
    useRef: (v) => ({ current: v })
  };
  const fakeHtml = (strings, ...values) => ({ strings, values });
  const { MagicPromptHost } = sandbox.window.GitmappMagicPrompt({
    React: fakeReact,
    html: fakeHtml,
    Icon: () => null
  });
  const child = { marker: "real-composer" };
  assert.equal(MagicPromptHost({ mode: "docked", setMode: () => {}, shape: "bottom", setShape: () => {}, fullscreen: false, children: child }), child);
  const minimizedTree = MagicPromptHost({ mode: "docked", setMode: () => {}, shape: "bottom", setShape: () => {}, fullscreen: true, children: child });
  assert.ok(minimizedTree.strings.join("").includes("gm-mp-orb"));
  assert.ok(minimizedTree.values.includes(child));
  const floatingTree = MagicPromptHost({ mode: "floating", setMode: () => {}, shape: "right", setShape: () => {}, fullscreen: false, children: child });
  assert.ok(floatingTree.strings.join("").includes("gm-mp-shell"));
  assert.ok(floatingTree.values.includes(child));
});

test("v6.71.0 Photoshop+Antigravity açılış/giriş paneli, sade başlangıç promptu, Envato Mobil Vitrini ve ekran hatası düzeltmeleri hazırdır", () => {
  const html = read("index.html");
  const dna = read("spectrum/antigravity-dna.css");
  const rightCss = read("spectrum/right-web-panel.css");
  const showcaseCss = read("catalog/studio-showcase.css");
  const welcomeJs = read("spectrum/welcome-auth.js");
  const welcomeCss = read("spectrum/welcome-auth.css");
  const envatoJs = read("spectrum/envato-showcase.js");
  const envatoCss = read("spectrum/envato-showcase.css");

  assert.match(html, /spectrum\/welcome-auth\.css\?v=6\.71\.0/);
  assert.match(html, /spectrum\/envato-showcase\.css\?v=6\.71\.0/);
  assert.match(html, /<\$\{WelcomeGate\}/);
  assert.match(html, /<\$\{MobileAppShowcase\}/);
  assert.match(html, /gm-start-clean-prompt/);
  assert.match(html, /gm-scroll-showcase/);

  // Ekran görüntüsü hata düzeltmeleri: üst çubuk çakışması, şablon kırpılması, başlık kesilmesi, sağ panel FAB örtüşmesi
  assert.match(dna, /#studio-utilities \.ws-head[\s\S]*container-type:normal!important/);
  assert.match(dna, /\.studio-start form\.gbox\.prompt-shell > \.gin\.prompt-editor/);
  assert.match(showcaseCss, /justify-content:safe center/);
  assert.match(showcaseCss, /object-position:top left/);
  assert.match(rightCss, /body:has\(\.ag-right-open\) :is\(\.orb,\.cp-fab,\.nr-fabw\)/);
  assert.match(welcomeCss, /@media\(prefers-reduced-motion:reduce\)/);
  assert.match(envatoCss, /@media\(prefers-reduced-motion:reduce\)/);

  // WelcomeGate & MobileAppShowcase VM duman testleri
  const fakeReact = {
    useState: (init) => [typeof init === "function" ? init() : init, () => {}],
    useEffect: () => {},
    useMemo: (fn) => fn(),
    useRef: (v) => ({ current: v })
  };
  const fakeHtml = (strings, ...values) => ({ strings, values });
  const fakeLS = { get: (_k, d) => d, set: () => {} };

  const sb1 = { window: {}, addEventListener: () => {}, removeEventListener: () => {}, location: { hash: "" } };
  vm.runInNewContext(welcomeJs, sb1);
  const { WelcomeGate } = sb1.window.GitmappWelcomeGate({ React: fakeReact, html: fakeHtml, Icon: () => null, api: async () => ({}), API: "", LS: fakeLS, VERSION: "6.71.0" });
  const wgTree = WelcomeGate({ auth: { user: null }, health: { google: true, github: true }, toast: () => {}, onDone: () => {}, onGuest: () => {} });
  const wgText = wgTree.strings.join("");
  assert.ok(wgText.includes("gm-welcome-gate"));

  const sb2 = { window: {}, addEventListener: () => {}, removeEventListener: () => {} };
  vm.runInNewContext(read("catalog/premium-mobile-50.js"), sb2);
  vm.runInNewContext(envatoJs, sb2);
  const { MobileAppShowcase } = sb2.window.GitmappEnvatoShowcase({ React: fakeReact, html: fakeHtml, Icon: () => null, LS: fakeLS, copyText: () => {}, toast: () => {} });
  const evTree = MobileAppShowcase({ onLaunchPrompt: () => {}, onFillPrompt: () => {} });
  assert.ok(evTree.strings.join("").includes("gm-envato-wrap"));
});



