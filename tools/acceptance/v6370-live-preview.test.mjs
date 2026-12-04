import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

test("sohbet içi önizleme: tek sayfada aç bağlantısı kum havuzlu, düzenle tasarıma gider", () => {
  const html = read("index.html");
  assert.ok(html.includes('{v:"6.37.0",date:"2026-12-04"'));
  assert.ok(html.includes('{v:"6.37.0",date:"2026-12-04"'));
  assert.ok(html.includes('href="catalog/studio-live.css?v=6.37.0"') || html.includes('studio-live.css?v=6.37.0'));
  assert.match(html, /class="gm-live-open" href=\$\{tabUrl\} target="_blank" rel="noopener"/);
  assert.match(html, /<iframe sandbox="allow-scripts allow-forms allow-modals" srcdoc=/);
  assert.match(html, /onClick=\$\{onDesign\}>Tasarımda düzenle/);
  assert.match(html, /Arayüz hazırlanıyor/);
});

test("çerçevesiz cam yüzey ve küçük düzenleme ikonları kurallara uyar", () => {
  const css = read("catalog/studio-live.css");
  assert.match(css, /backdrop-filter:blur/);
  assert.match(css, /prefers-reduced-motion:no-preference/);
  assert.match(css, /forced-colors:active/);
  assert.match(css, /--control-icon:var\(--control-icon-compact/);
  assert.doesNotMatch(css, /100d?vh/);
  const tokens = JSON.parse(read("brand/design-system/tokens.json"));
  const all = Object.values(tokens).flatMap((g) => g?.tokens || []);
  const target = all.find((t) => t.name === "control-target-compact");
  assert.ok(parseInt(target.value) >= 36);
  assert.ok(read("brand/design-system/tokens.css").includes("--control-icon-compact:16px;"));
});
