import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
const read = (file) => readFileSync(new URL(file, root), "utf8");

function load() {
  const sandbox = { matchMedia: () => ({ matches: false }) };
  sandbox.window = sandbox;
  vm.runInNewContext(read("spectrum/start-showcase.js"), sandbox);
  return sandbox.GitmappStartShowcase;
}

test("v9.29.0 başlangıç vitrini: dört tür için altı gerçek görselli kart ve örnek fikirler", () => {
  const api = load();
  for (const kind of ["app", "site", "game", "assistant"]) {
    const cards = api.CARDS[kind];
    assert.equal(cards.length, 6, kind + " altı kart");
    assert.ok(api.PHRASES[kind].length >= 3, kind + " örnek fikirleri");
    for (const c of cards) {
      assert.ok(c.label && c.icon && c.prompt, c.id + " alanları");
      assert.match(c.img, /\.(webp|png)$/);
      assert.ok(existsSync(new URL(c.img, root)), c.img + " depoda olmalı");
      assert.ok(!c.img.includes("brand/home/"), "çizim yerine gerçek görsel");
    }
  }
});

test("v9.29.0 başlangıç: seçim düğmeleri korunur, kartlar ve daktilo bağlıdır, sürüm notu var", () => {
  const pages = read("spectrum/seven-pages.js");
  assert.match(pages, /\["assistant","bot","Asistan Oluştur"\]/);
  assert.match(pages, /<\$\{StartKindCards\} kind=\$\{showcase\} onPick=\$\{pickStartCard\}\/>/);
  assert.match(pages, /useStartTypewriter\(input,showcase,/);
  const html = read("index.html");
  assert.match(html, /const VERSION="9\.(?:29|[3-9]\d)\.\d+";/);
  assert.match(html, /\{v:"9\.29\.0",date:"2026-12-19",items:\[\n  "Yeni başlangıç ekranı/);
  assert.ok(html.indexOf("spectrum/start-showcase.js") < html.indexOf("spectrum/seven-pages.js"), "vitrin seven-pages'ten önce yüklenmeli");
});

test("v9.29.0 kart stilleri hareket azaltmaya uyar ve kalın sol çizgi kullanmaz", () => {
  const css = read("spectrum/studio-v3.css");
  assert.match(css, /\.gm-kind-card/);
  assert.match(css, /prefers-reduced-motion/);
  assert.doesNotMatch(css, /border-left\s*:\s*(?:[3-9]|\d{2,})px/);
});
