import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(p, "utf8");

function hexToRgb(hex) {
  const clean = hex.replace("#", "").trim();
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

function extractBlock(css, marker) {
  const idx = css.indexOf(marker);
  assert.ok(idx !== -1, `Beklenen CSS bloğu bulunamadı: ${marker}`);
  const start = css.indexOf("{", idx);
  let depth = 0;
  for (let i = start; i < css.length; i++) {
    if (css[i] === "{") depth++;
    else if (css[i] === "}") {
      depth--;
      if (depth === 0) return css.slice(start + 1, i);
    }
  }
  throw new Error(`Kapanmayan CSS bloğu: ${marker}`);
}

function parseTokens(block) {
  const map = {};
  for (const m of block.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    map[m[1]] = m[2].trim();
  }
  return map;
}

test("v6.76.0 Gemini Gece ve Gündüz paletinin tüm metin, düğme ve vurgu çiftleri WCAG AA (≥ 4.5:1) kontrastını sağlar", () => {
  const tokensCss = read("spectrum/tokens.css");
  const dark = parseTokens(extractBlock(tokensCss, ":root[data-spectrum],"));
  const light = parseTokens(extractBlock(tokensCss, ':root[data-spectrum="light"],'));

  for (const [mode, palette] of [["dark", dark], ["light", light]]) {
    const pairs = [
      ["--spectrum-text", "--spectrum-bg", 10],
      ["--spectrum-text", "--spectrum-shell", 10],
      ["--spectrum-text", "--spectrum-panel", 10],
      ["--spectrum-text", "--spectrum-raised", 9],
      ["--spectrum-text", "--spectrum-hover", 8],
      ["--spectrum-muted", "--spectrum-bg", 4.5],
      ["--spectrum-muted", "--spectrum-panel", 4.5],
      ["--spectrum-muted", "--spectrum-raised", 4.5],
      ["--spectrum-subtle", "--spectrum-panel", 4.5],
      ["--spectrum-accent", "--spectrum-bg", 4.5],
      ["--spectrum-accent", "--spectrum-panel", 4.5],
      ["--spectrum-accent", "--spectrum-raised", 4.5],
      ["--spectrum-on-action", "--spectrum-button-primary", 4.5],
      ["--spectrum-on-action", "--spectrum-button-primary-hover", 4.5],
      ["--spectrum-text", "--spectrum-button-secondary", 9],
      ["--spectrum-button-ink", "--spectrum-button-selected", 6],
      ["--prompt-send-ink", "--prompt-send-fill", 4.5],
      ["--conversation-user-ink", "--conversation-user", 9],
      ["--spectrum-state-done", "--spectrum-panel", 4.5],
      ["--spectrum-state-waiting", "--spectrum-panel", 4.5],
      ["--spectrum-state-failed", "--spectrum-panel", 4.5]
    ];
    for (const [fgKey, bgKey, minRatio] of pairs) {
      const fg = palette[fgKey];
      const bg = palette[bgKey];
      assert.ok(fg && fg.startsWith("#"), `${mode} ${fgKey} geçerli hex olmalı (${fg})`);
      assert.ok(bg && bg.startsWith("#"), `${mode} ${bgKey} geçerli hex olmalı (${bg})`);
      const ratio = contrastRatio(fg, bg);
      assert.ok(ratio >= minRatio, `${mode}: ${fgKey} (${fg}) / ${bgKey} (${bg}) kontrastı ${ratio.toFixed(2)} < ${minRatio}`);
    }
  }
});

test("v6.76.0 tüm eski kabuk token aileleri (:root) Gemini paletine köprülenir ve çamurlu kahve-gri sızıntısı yoktur", () => {
  const tokensCss = read("spectrum/tokens.css");
  const harmonyCss = read("spectrum/gemini-harmony.css");
  const dnaCss = read("spectrum/antigravity-dna.css");

  const dark = parseTokens(extractBlock(tokensCss, ":root[data-spectrum],"));
  const light = parseTokens(extractBlock(tokensCss, ':root[data-spectrum="light"],'));

  const requiredBridgeKeys = [
    "--workspace-bg", "--workspace-sidebar", "--workspace-composer", "--workspace-float",
    "--workspace-soft", "--workspace-hover", "--workspace-line", "--workspace-text",
    "--workspace-muted", "--workspace-user", "--workspace-action",
    "--clean-bg", "--clean-panel", "--clean-float", "--clean-composer",
    "--clean-soft", "--clean-hover", "--clean-line", "--clean-text", "--clean-muted",
    "--bg", "--bg2", "--card", "--fill1", "--fill2", "--line", "--sep", "--txt", "--mut", "--label2"
  ];

  for (const [mode, palette] of [["dark", dark], ["light", light]]) {
    for (const key of requiredBridgeKeys) {
      assert.ok(palette[key], `${mode} kök köprüsünde ${key} tanımlı olmalı`);
      assert.match(palette[key], /^var\(--(spectrum|conversation)-/, `${mode} ${key} Gemini token'ına bağlanmalı (${palette[key]})`);
    }
  }

  // Uyumsuz eski sıcak/çamurlu gri hex değerleri Gemini katmanlarında yer almamalı
  const muddyGrays = ["#30302e", "#2b2a27", "#262624", "#1f1e1d", "#3a3935", "#45443f", "#f0eee6", "#f5f4ed"];
  for (const [name, content] of [["tokens.css", tokensCss], ["gemini-harmony.css", harmonyCss], ["antigravity-dna.css", dnaCss]]) {
    const lower = content.toLowerCase();
    for (const hex of muddyGrays) {
      assert.ok(!lower.includes(hex), `${name} uyumsuz eski gri (${hex}) içermemeli`);
    }
  }
});

test("v6.76.0 index.html gemini-harmony.css dosyasını en sonda yükler, Eylem merkezi ve .tile kuralları kabuk kapsamındadır", () => {
  const html = read("index.html");
  const harmonyCss = read("spectrum/gemini-harmony.css");

  assert.match(html, /const VERSION="6\.(?:7[6-9]|[89]\d)\.\d+";/);
  assert.match(html, /\{v:"6\.76\.0",date:"2026-12-06"/);
  assert.match(html, /href="spectrum\/tokens\.css\?v=6\.(?:7[6-9]|[89]\d)\.\d+"/);
  assert.match(html, /href="spectrum\/gemini-harmony\.css\?v=6\.(?:7[6-9]|[89]\d)\.\d+"/);

  const shellLinks = html.slice(0, html.indexOf("<script>\nconst {useState"));
  const lastCssIdx = shellLinks.lastIndexOf('<link rel="stylesheet"');
  const harmonyIdx = shellLinks.search(/<link rel="stylesheet" href="spectrum\/gemini-harmony\.css\?v=6\.(?:7[6-9]|[89]\d)\.\d+">/);
  assert.equal(harmonyIdx, lastCssIdx, "gemini-harmony.css tüm kabuk CSS dosyalarından sonra en sonda yüklenmeli");

  assert.match(harmonyCss, /:root\[data-spectrum\] \.tile/);
  assert.match(harmonyCss, /:root\[data-spectrum\] \.app\.work-shell \.ac-i/);
  assert.match(harmonyCss, /:root\[data-spectrum\] \.app\.work-shell \.ac-i\.lemon/);
  assert.match(harmonyCss, /:root\[data-spectrum\] \.work-shell \.btn:is\(\.g,\.ghost\)/);
  assert.match(harmonyCss, /@media\(prefers-reduced-motion:reduce\)/);

  // Eski sabit koyu #111113 .tile ve #121212 .ac-i kuralları temizlenmiş olmalı
  assert.doesNotMatch(html, /\.tile\{[^}]*#111113/);
  assert.doesNotMatch(html, /\.ac-i\{[^}]*background:#121212/);
  assert.doesNotMatch(html, /\.cl-banner\{[^}]*background:#262624/);
});
