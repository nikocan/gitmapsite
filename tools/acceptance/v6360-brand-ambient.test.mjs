import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

test("ambient token'ları tokens.json ve tokens.css arasında uyumludur", () => {
  const tokens = JSON.parse(read("brand/design-system/tokens.json"));
  const map = Object.fromEntries(tokens.color.tokens.map((t) => [t.name, t.value]));
  const css = read("brand/design-system/tokens.css");
  for (const key of ["ambient-base", "ambient-warm", "ambient-cool", "brand-paper", "beam-light"]) {
    assert.ok(map[key], `${key} tokens.json içinde olmalı`);
    assert.ok(css.includes(`--${key}:${map[key]};`), `${key} tokens.css ile aynı olmalı`);
  }
});

test("ambient-motion.css kurallara uyar ve index.html'e bağlıdır", () => {
  const css = read("catalog/ambient-motion.css");
  const html = read("index.html");
  assert.ok(html.includes('href="catalog/ambient-motion.css?v=6.36.0"'));
  assert.ok(html.includes('const VERSION="6.38.0";'));
  assert.ok(html.includes('{v:"6.36.0",date:"2026-12-04"'));
  assert.match(css, /prefers-reduced-motion:no-preference/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(css, /forced-colors:active/);
  assert.doesNotMatch(css, /100d?vh/);
  assert.doesNotMatch(css, /#(e4ff3d|a3e635|f4f4ef|767671|858580)/i);
  assert.match(css, /data-workspace-state="running"/);
  assert.match(css, /data-workspace-state="done"/);
});

test("yeni ikon siyah zemin, ışık süzmesi ve sincap siluetini içerir", () => {
  for (const file of ["brand/app-icon.svg", "brand/mark.svg"]) {
    const svg = read(file);
    assert.ok(svg.includes("gm-bg") && svg.includes("gm-ray") && svg.includes('id="agent"'), file);
    assert.ok(!svg.includes("#e4ff3d"), `${file} Citrus zemin kullanmamalı`);
  }
  for (const size of ["180", "192", "512"]) assert.ok(fs.statSync(path.join(root, `pwa/icon-${size}.png`)).size > 1000);
});
