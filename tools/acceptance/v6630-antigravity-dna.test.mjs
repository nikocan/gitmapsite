import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(p, "utf8");

test("v6.71.0 index.html Antigravity DNA, Canlı Web Explorer, Sol Panel Okunabilirlik/UI-UX ve Bağlam Şeridini yükler", () => {
  const html = read("index.html");
  assert.match(html, /const VERSION="6\.71\.0";/);
  assert.match(html, /const CHANGELOG=\[\s*\{v:"6\.71\.0",date:"2026-12-06"/);

  const mobileIdx = html.indexOf('href="spectrum/mobile-workspace.css');
  const rightPanelCssIdx = html.indexOf('href="spectrum/right-web-panel.css?v=6.71.0"');
  const dnaIdx = html.indexOf('href="spectrum/antigravity-dna.css?v=6.70.0"');
  assert.ok(mobileIdx > 0 && rightPanelCssIdx > mobileIdx && dnaIdx > rightPanelCssIdx);
  assert.match(html, /const drawerNavigation=matchMedia\("\(max-width:820px\)"\);/);
  assert.match(html, /class="ag-side-resize"/);
  assert.match(html, /class="ag-ctx-strip"/);
  assert.match(html, /class="ag-right-trigger"/);
  assert.match(html, /<\$\{RightWebPanel\}/);
  assert.match(html, /<span class="sess-t"><b>\$\{name\}<\/b><small><\$\{Icon\} n=\$\{sessWhereIc\(r\)\} s=\$\{11\}\/><span>/);
  assert.doesNotMatch(html, /\.cc-side \.nav\.sess \.sess-t b\{background:none!important/);

  const tokens = read("spectrum/tokens.css");
  const rightCss = read("spectrum/right-web-panel.css");
  const dna = read("spectrum/antigravity-dna.css");
  assert.match(tokens, /--spectrum-bg:#000000/);
  assert.match(tokens, /--spectrum-shell:#111113/);
  assert.match(tokens, /--spectrum-button-primary:#222227/);
  assert.match(tokens, /--spectrum-text:#e8e8ec/);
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

