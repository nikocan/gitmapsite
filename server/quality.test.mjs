import test from "node:test";
import assert from "node:assert/strict";
import { detectLeakedCode, inspectDocumentTags, scriptErrors } from "./quality.mjs";

test("sözdizimi hatası bulunur ve satırı yaklaşık verilir", () => {
  const html = "<!doctype html>\n<html><body>\n<h1>x</h1>\n<script>\nconst a = 1;\nconst t = 'Ankara'nda kaldık';\n</script></body></html>";
  const e = scriptErrors(html);
  assert.equal(e.length, 1);
  assert.match(e[0].message, /Unexpected identifier|Invalid or unexpected token/);
  assert.equal(e[0].line, 6);
});
test("geçerli betik, harici betik, modül ve JSON atlanır", () => {
  const html = `<script src="https://cdn.tailwindcss.com"></script><script type="module">import x from "y";</script><script type="application/ld+json">{"a":1}</script><script>const ok = [1,2].map(x => x * 2);</script>`;
  assert.deepEqual(scriptErrors(html), []);
});

test("detectLeakedCode gövdeye sızan ham JS kodunu yakalar, normal metin ve <pre><code> bloklarını es geçer", () => {
  const leaked = `<!doctype html><html><body><header><h1>Parkurlar Emlak</h1></header><footer>© 2026</footer>const root = document.documentElement; const themeToggle = document.getElementById('themeToggle'); const STORAGE_KEY = 'parkurlar_theme'; themeToggle.addEventListener('click', function(){ localStorage.setItem(STORAGE_KEY, 'light'); }); })();</body></html>`;
  const r1 = detectLeakedCode(leaked);
  assert.equal(r1.leaked, true);
  assert.ok(r1.matches >= 4);
  assert.match(r1.snippet, /document\.documentElement/);

  const normal = `<!doctype html><html><body><h1>Parkurlar Emlak</h1><p>Geniş 3+1 aile dairesi, 5.200.000 TL.</p><script>const root = document.documentElement; document.getElementById("x").addEventListener("click", () => {});</script></body></html>`;
  assert.equal(detectLeakedCode(normal).leaked, false);

  const docsPage = `<!doctype html><html><body><h1>API Belgeleri</h1><pre><code>const root = document.documentElement; const x = document.getElementById("a"); x.addEventListener("click", () => {}); localStorage.setItem("k","v"); })();</code></pre></body></html>`;
  assert.equal(detectLeakedCode(docsPage).leaked, false);

  assert.equal(inspectDocumentTags(normal).balanced, true);
  assert.equal(inspectDocumentTags(normal).hasCloseHtml, true);
  assert.equal(inspectDocumentTags("<html><body><script>const a=1;</body></html>").balanced, false);
});

