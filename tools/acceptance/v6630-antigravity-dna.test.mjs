import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(p, "utf8");

test("v6.64.0 index.html Antigravity DNA katmanını ve Canlı Sağ Web Panelini yükler ve sürümle eşleşir", () => {
  const html = read("index.html");
  assert.match(html, /const VERSION="6\.64\.0";/);
  assert.match(html, /const CHANGELOG=\[\s*\{v:"6\.64\.0",date:"2026-12-06"/);

  const mobileIdx = html.indexOf('href="spectrum/mobile-workspace.css');
  const rightPanelCssIdx = html.indexOf('href="spectrum/right-web-panel.css?v=6.64.0"');
  const dnaIdx = html.indexOf('href="spectrum/antigravity-dna.css?v=6.64.0"');
  assert.ok(mobileIdx > 0 && rightPanelCssIdx > mobileIdx && dnaIdx > rightPanelCssIdx, "right-web-panel.css and antigravity-dna.css must load after mobile-workspace.css");
  assert.match(html, /src="spectrum\/right-web-panel\.js\?v=6\.64\.0"/);
  assert.match(html, /class="ag-right-trigger"/);
  assert.match(html, /<\$\{RightWebPanel\}/);
});

test("v6.64.0 Antigravity modifiye tasarım sistemi obsidian tuval, safir vurgu, tablo çizgileri ve sağ panel kurallarını korur", () => {
  const tokens = read("spectrum/tokens.css");
  const home = read("spectrum/home.css");
  const dna = read("spectrum/antigravity-dna.css");
  const rightCss = read("spectrum/right-web-panel.css");
  const rightJs = read("spectrum/right-web-panel.js");
  const discovery = read("spectrum/discovery.css");
  const workspace = read("spectrum/workspace.css");

  assert.match(tokens, /--spectrum-bg:#060608/);
  assert.match(tokens, /--spectrum-shell:#0e0e11/);
  assert.match(tokens, /--spectrum-button-primary:#2563eb/);
  assert.match(tokens, /:root\[data-spectrum="light"\]/);
  assert.match(tokens, /--spectrum-bg:#ffffff/);
  assert.match(tokens, /--spectrum-button-selected:#e4eeff/);

  assert.doesNotMatch(home, /#cefc28|#ecfac3/i, "home.css must not keep legacy neon-lime colors");
  assert.doesNotMatch(discovery, /#9f83fb/i, "discovery.css must not keep legacy purple wash");
  assert.doesNotMatch(workspace, /#a88bff|#efa4c2/i, "workspace.css must not keep legacy violet/pink shortcut tints");

  for (const [name, css] of [["tokens.css", tokens], ["home.css", home], ["antigravity-dna.css", dna], ["right-web-panel.css", rightCss]]) {
    assert.doesNotMatch(css, /\b100d?vh\b/i, `${name} must not use 100vh/100dvh`);
  }

  assert.match(dna, /prefers-reduced-motion:reduce/);
  assert.match(dna, /:focus-visible/);
  assert.match(dna, /border-radius:16px/);
  assert.match(rightCss, /\.ag-right-panel\.open/);
  assert.match(rightCss, /\.ag-resize-handle/);
  assert.match(rightJs, /window\.GitmappRightWebPanel/);
  assert.match(rightJs, /\/api\/studio\/web-reference/);
});
