// v9.63.0 arayüz uyumu: ortak kabuk katmanı, Asistanlarım düzeni, sade görsel rehber başlığı,
// Ayarlar sayfası ve htm şablonlarında kaçış kodu (&amp;) görünmemesi.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");
const index = read("index.html");
const harmony = read("spectrum/shell-harmony.css");

test("kabuk uyumu katmanı en son yüklenen stil dosyası ve sayfa adı view-in üzerinde", () => {
  const links = [...index.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1].split("?")[0]);
  assert.equal(links.at(-1), "spectrum/shell-harmony.css");
  assert.match(index, /class="view-in" data-view=\$\{view\}/);
});

test("kontrol tabanı sıfır özgüllükte; bileşen kuralları her zaman kazanır", () => {
  assert.match(harmony, /:where\(#root \.view-in, dialog, \.gm-modal\) :where\(button\)/);
  assert.match(harmony, /:where\(#root \.view-in, dialog, \.gm-modal\) :where\(input:not\(/);
});

test("durum çizgisi yok: kalın yan çizgi veya alt çizgiyle seçim gösterilmez (K2b/K2c)", () => {
  assert.doesNotMatch(harmony, /border-(?:left|inline-start)(?:-width)?\s*:\s*[2-9]/i);
  assert.doesNotMatch(harmony, /(?:aria-selected|\.on|aria-current)[^{]*\{[^}]*border-bottom/i);
});

test("Asistanlarım: fs-* temel stilleri kabukta tanımlı, liste kendi sınıflarıyla çizilir", () => {
  for (const cls of [".fs-btn", ".fs-btn.primary", ".fs-panel", ".fs-badge", ":is(.fs-input", ".df-team-name", ".df-team-del"]) {
    assert.ok(harmony.includes("#root .df-wrap " + cls), cls + " tanımlı olmalı");
  }
  const df = read("spectrum/dot-factory.js");
  assert.doesNotMatch(df, /fs-deal-card/, "Saha ekranının kartı Asistanlarım'da kullanılmaz");
  assert.match(df, /class="df-team-list"/);
  assert.match(df, /aria-label=\$\{a\.name \+ " asistanını sil"\}/);
  // Başlıktaki tekrar eden düğmeler kaldırıldı; sekmeler aynı işi yapıyor.
  assert.doesNotMatch(df, /148\+ Hazır Araç<\/button>/);
  assert.match(df, /Yeni asistan<\/button>/);
});

test("görsel rehber başlığı süs çizimi göstermez, adımlar katlanır", () => {
  const vg = read("spectrum/visual-guide.js");
  const hero = vg.slice(vg.indexOf("function VisualPageHero"), vg.indexOf("function StudioFlowGuide"));
  assert.doesNotMatch(hero, /gm-vhero-art/);
  assert.match(hero, /<details class="gm-vhero-howto">/);
  assert.match(hero, /class="gm-vstep"/);
});

test("Ayarlar sayfası bölümlü ve emojisiz", () => {
  const ws = read("spectrum/seven-workspace.js");
  const s2 = ws.slice(ws.indexOf("function Settings2"), ws.indexOf("/* ================= v3.0"));
  assert.match(s2, /class="set-page"/);
  assert.match(s2, /aria-labelledby="set-biz"/);
  assert.doesNotMatch(s2, /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u, "ayar etiketlerinde emoji yok");
  assert.doesNotMatch(ws, /<\$\{GuideLink\} topic="ayarlar-paneli"\/>/);
});

test("htm şablonlarında &amp; düz yazı olarak görünmez", () => {
  for (const f of ["spectrum/seven-pages.js", "spectrum/download-legal.js", "spectrum/store-pro.js", "spectrum/agent-cloud-mobile.js"]) {
    const src = read(f);
    const lines = src.split("\n").filter((l) => / &amp; /.test(l) && !/replace\(|"&":|'&':/.test(l));
    assert.deepEqual(lines, [], f + " içinde düz &amp; kalmamalı");
  }
});

test("sürüm ve değişiklik notu eşleşir", () => {
  const v = index.match(/const VERSION="([^"]+)"/)[1];
  assert.equal(v, "9.63.0");
  assert.match(index, /const CHANGELOG=\[\n \{v:"9\.63\.0"/);
});
