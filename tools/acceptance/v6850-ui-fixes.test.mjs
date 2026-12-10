import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(p, "utf8");

test("v6.85.0 önizleme açılır menüsü, Rehber kontrastı, Sunucu sekmeleri, bağlam katmanı ve Projeler taslak kartları düzeltmeleri", () => {
  const html = read("index.html");
  const refCss = read("catalog/reference-controls.css");
  const cleanCss = read("catalog/clean-workspace.css");
  const uniCss = read("catalog/unified-workspace.css");
  const swCss = read("spectrum/server-workspace.css");
  const homeCss = read("spectrum/home.css");
  const wcbCss = read("spectrum/workspace-context-bar.css");
  const wcbJs = read("spectrum/workspace-context-bar.js");
  const dnaCss = read("spectrum/antigravity-dna.css");
  const gemCss = read("spectrum/gemini-harmony.css");
  const wrJs = read("spectrum/web-reference.js");

  // 1. Sürüm ve CHANGELOG
  assert.match(html, /const VERSION="6\.(8[5-9]|9\d)\.\d+"/);
  assert.match(html, /\{v:"6\.85\.0"/);

  // 2. Önizleme ⋯ menüsü düğmeleri 38px'e sıkışmamalı (IMG_1375)
  assert.doesNotMatch(refCss, /\.work-shell \.studio-pane > \.studio-context-bar button:not/);
  assert.match(refCss, /\.work-shell \.studio-pane > \.studio-context-bar > button:not\(\.direct-tool\):not\(\.gm-dna-chip\)/);
  assert.match(refCss, /\.work-shell \.chat-tool-menu > div button\{/);

  // 3. Rehber menüsü açık temada beyaz yazıda kalmamalı (IMG_1370)
  assert.doesNotMatch(html, /\.nr-menu button\{[^}]*color:#fff/);
  assert.match(dnaCss, /\.nr-menu button/);

  // 4. Sunucu alt sekmeleri dar yan panelde üst üste binmemeli (IMG_1368, IMG_1369)
  assert.match(swCss, /\.gm-sw-tabs > button \{[\s\S]*?flex:\s*0 0 auto;[\s\S]*?min-width:\s*max-content;/);

  // 5. Ana sayfa bağlam açılır menüsü kartların arkasında kalmamalı + GitHub depo hatası (IMG_1371)
  assert.match(homeCss, /\.home-reference-hero\s*\{[^}]*z-index:\s*20/);
  assert.match(wcbCss, /\.gm-composer-shell:has\(\.gm-wcb-pop\)/);
  assert.match(wcbJs, /repoError/);
  assert.match(wcbJs, /Yeniden dene/);

  // 6. Projeler arama kutusu ve Yerel taslaklar kartları (IMG_1372)
  assert.match(uniCss, /\.work-shell \.pj-q\{flex:0 0 210px;min-width:170px/);
  assert.match(html, /class="pj pj-draft"/);
  assert.match(html, /\.pj\.pj-draft\{padding:16px 18px/);
  assert.match(gemCss, /\.pj\.pj-new\s*\{[\s\S]*?border:1px dashed/);

  // 7. Web referansı: iOS autoCapitalize kapalı ve protokolsüz adreste 'Özgün sayfayı aç' (IMG_1374)
  assert.match(wrJs, /autoCapitalize="none"/);
  assert.match(wrJs, /openableAddress\(typed\)/);

  // 8. Aşamalı yapım kartı tema değişkenleri + odak sohbet kompozitör sütun hizası (IMG_1374)
  assert.doesNotMatch(html, /\.ph\{[^}]*background:#1e1e1d/);
  assert.match(html, /\.ph\{[^}]*background:var\(--spectrum-panel/);
  assert.doesNotMatch(cleanCss, /\.focus-chat-open \.ws-chat\{display:contents/);
  assert.match(cleanCss, /\.focus-chat-open \.ws-chat\{display:flex!important;flex-direction:column;grid-column:1;grid-row:1/);

  // 9. Stüdyo sekme 'Web' kesilmemesi ve .orb çakışması (IMG_1375, IMG_1376)
  assert.doesNotMatch(dnaCss, /\.spectrum-workspace-tabs\s*\{[^}]*mask-image:/);
  assert.match(html, /body:has\(\.ws\.workspace-open\) \.orb\{display:none!important\}/);

  // 10. Model adı tutarlılığı (GPT-6.2 Astra) ve çift durdurma düğmesinin kaldırılması (IMG_1373)
  const m = html.match(/const shortModel=[\s\S]*?function compactModelName\(id\)\{[\s\S]*?\n\}/);
  assert.ok(m, "compactModelName bulunmalı");
  const sandbox = {};
  vm.runInNewContext(m[0] + ";globalThis.out=compactModelName('openai/gpt-6.2-astra');globalThis.sol=compactModelName('gpt-6.2-sol');", sandbox);
  assert.equal(sandbox.out, "GPT-6.2 Astra");
  assert.equal(sandbox.sol, "GPT-6.2 Sol");
  assert.doesNotMatch(html, /<\$\{BuildStatus\}/);
  assert.match(html, /onStop=\$\{stopGen\}/);
});
