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
  assert.match(html, /href="catalog\/ambient-motion\.css\?v=\d+\.\d+\.\d+"/);
  assert.ok(html.includes('{v:"6.36.0",date:"2026-12-04"'));
  assert.match(css, /prefers-reduced-motion:no-preference/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(css, /forced-colors:active/);
  assert.doesNotMatch(css, /100d?vh/);
  assert.doesNotMatch(css, /#(e4ff3d|a3e635|f4f4ef|767671|858580)/i);
  assert.match(css, /data-workspace-state="running"/);
  assert.match(css, /data-workspace-state="done"/);
});

test("G monogramı uygulama simgesinde ve açık ve koyu logolarda aynı geometriyi kullanır", () => {
  for (const name of ["app-icon", "mark", "lockup-light", "lockup-dark"]) {
    const svg = read(`brand/${name}.svg`);
    assert.ok(svg.includes("M58.5 31.2A21.5") && svg.includes("M48 49.5V35.5L60.5 23"), name);
    assert.match(svg, /<title>Gitmapp<\/title>/);
  }
  assert.ok(read("spectrum/studio-eight.js").includes(read("brand/lockup-dark.svg").match(/<g .*<\/g>/)[0]));
});

test("PWA simgeleri, Apple ve dört kısayol doğru dosyalara gider", () => {
  const manifest = JSON.parse(read("manifest.webmanifest"));
  const html = read("index.html");
  assert.equal(manifest.id, "./");
  assert.equal(manifest.start_url, "./?kaynak=ana-ekran");
  assert.deepEqual(manifest.shortcuts.map(item => item.url), ["./#dot-fabrika", "./#studio", "./#uygulamalarim", "./#magaza"]);
  assert.ok(html.includes('href="./brand/app-icon.svg?v=corp2"'));
  assert.ok(html.includes('href="./pwa/icon-180.png?v=corp2"'));
  assert.ok(manifest.icons.some(icon => icon.src === "brand/app-icon.svg?v=corp2" && icon.sizes === "any"));
  for (const item of manifest.shortcuts) assert.equal(item.icons[0].src, "pwa/icon-192.png?v=corp2");
  for (const purpose of ["any", "maskable"]) {
    for (const size of purpose === "any" ? [180, 192, 512] : [192, 512]) {
      const file = `pwa/icon-${purpose === "maskable" ? "maskable-" : ""}${size}.png`;
      const png = fs.readFileSync(path.join(root, file));
      assert.equal(png.readUInt32BE(16), size);
      assert.equal(png.readUInt32BE(20), size);
      if (size !== 180) assert.ok(manifest.icons.some(icon =>
        icon.src === file + "?v=corp2" && icon.purpose === purpose && icon.sizes === `${size}x${size}` && icon.type === "image/png"), file);
    }
  }
});
