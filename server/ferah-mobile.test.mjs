// v9.31.0 Ferah mobil kabuk: kaynak düzeyinde sözleşme testleri.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = p => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const css = read("spectrum/ferah.css");
const html = read("index.html");

test("ferah.css studio-v3.css'ten sonra yüklenir", () => {
  const a = html.indexOf("spectrum/studio-v3.css"), b = html.indexOf("spectrum/ferah.css");
  assert.ok(a > 0 && b > a, "ferah.css, studio-v3.css'ten sonra gelmeli");
});

test("yalnız kabuğu hedefler; önizleme iframe'ine dokunmaz", () => {
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(rules, /iframe|\.gm-preview|srcdoc/i);
});

test("tüm hareketler hareket azaltma tercihiyle kapanır", () => {
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*animation: none !important/);
});

test("kabuk vurgusu sol menü değişkenlerine aktarılır", () => {
  assert.match(css, /\[data-shell-accent\]:not\(\[data-shell-accent="sapphire"\]\)[\s\S]*--sv3-acc: var\(--spectrum-accent\)/);
});

test("seçili menü yazısında ışık süzmesi var ve kalın sol vurgu çizgisi yok", () => {
  assert.match(css, /\.sv3-mod-label\) \{[^}]*background-clip: text/);
  assert.match(css, /\.sv3-mod\.on \.sv3-mod-label \{[^}]*animation: gm-ferah-shine/);
  assert.doesNotMatch(css, /border-left:\s*[3-9]px/);
});

test("Oti sahnesi telefonda tek sütun ve yatay taşmasız", () => {
  assert.match(css, /\.gm-dot-stage-body \{ grid-template-columns: minmax\(0, 1fr\); overflow-x: hidden; \}/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*\.gm-dot-cards, \.gm-dot-split-2/);
});

test("sahne başlık düğmeleri ikona dönüşse de erişilebilir adını korur", () => {
  const js = read("spectrum/dot-stage.js");
  for (const name of ["3B Günlük Bildirim", "Sunum Üret", "Sesle Devam Et"])
    assert.match(js, new RegExp(`aria-label="${name}"[^>]*>[\\s\\S]{0,120}gm-dot-act-label">${name}<`));
});

test("depo seçici sabit koyu zemin kullanmaz", () => {
  const repo = read("spectrum/multi-repo.css");
  assert.doesNotMatch(repo, /--spectrum-surface, #111622/);
});

test("model seçicide diğer modeller katlanır bölümde", () => {
  const pages = read("spectrum/seven-pages.js");
  assert.match(pages, /<details class="gpt-more" open=\$\{openRest\}>/);
});
