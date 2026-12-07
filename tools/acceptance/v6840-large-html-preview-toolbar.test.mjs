import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(p, "utf8");

test("v6.84.0 önizleme araç çubuğu çakışmasızdır, Tasarım DNA taşma menüsünden yönetilir ve kapatılabilir", () => {
  const html = read("index.html");
  const wfCss = read("catalog/workspace-focus.css");
  const rcCss = read("catalog/reference-controls.css");
  const ccCss = read("catalog/claude-code-shell.css");
  const rwCss = read("spectrum/right-web-panel.css");

  assert.match(html, /const VERSION="6\.(?:8[4-9]|9\d)\.\d+";/);
  assert.match(html, /\{v:"6\.84\.0",date:"2026-12-07"/);

  // Ana önizleme araç çubuğunda sıkışmaya yol açan gm-dna-chip kaldırıldı; taşma menüsüne ve çekmeceye taşındı
  assert.doesNotMatch(html, /class="gm-dna-chip"/);
  assert.match(html, /Tasarım DNA’yı göster/);
  assert.match(html, /Tasarım DNA modunu kapat/);
  assert.match(html, /class="gm-dna-dismiss"/);
  assert.match(html, /useEffect\(\(\)=>\{setDnaOpen\(false\)\},\[scope,outputTab\]\)/);
  assert.match(html, /designProfile:st\.designProfile\?\?null/);

  // Sohbet hata satırı ile 'Hatayı Asistan ile incele' düğmesi ayrı esnek düzende
  assert.match(html, /\.studio-error\{display:flex;flex-direction:column;align-items:flex-start;gap:8px/);
  assert.match(html, /<span class="studio-error-copy">\$\{txt\}<\/span>/);

  // CSS: etiketli önizleme düğmeleri 44px'e sıkıştırılmaz ve araç çubuğu yatay kaydırma korumalıdır
  assert.match(wfCss, /\.studio-context-bar > button:not\(\.direct-tool\):not\(\.gm-dna-chip\)/);
  assert.match(rcCss, /\.studio-context-bar > button:not\(\.direct-tool\):not\(\.gm-dna-chip\)/);
  assert.match(wfCss, /\.pv-bar\.studio-context-bar\s*\{\s*overflow-x:auto;overflow-y:hidden/);
  assert.match(ccCss, /@container studio-context \(max-width:460px\)/);
  assert.match(rwCss, /\.gm-dna-dismiss\s*\{/);
});
