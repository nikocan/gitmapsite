// v6.115 Sıcak ve sade palet: koyu (mürdüm-siyah) ve açık (krem) temalarda tüm metin/düğme/durum çiftleri WCAG AA;
// kabukta çerçevesiz yüzey kuralları ve sıcak vurgu tokenları tanımlı.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const css = fs.readFileSync("spectrum/tokens.css", "utf8");
const block = marker => { const i = css.indexOf(marker), s = css.indexOf("{", i); let d = 0; for (let k = s; k < css.length; k++) { if (css[k] === "{") d++; else if (css[k] === "}" && --d === 0) return css.slice(s + 1, k); } };
const tokens = b => Object.fromEntries([...b.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)].map(m => [m[1], m[2].trim()]));
const rgb = v => { const m = v.match(/^rgba?\(([^)]+)\)$/); if (m) { const [r, g, b, a = 1] = m[1].split(",").map(Number); return [r, g, b, a]; } const h = v.replace("#", ""); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)).concat(1); };
const over = (fg, bg) => { const [r, g, b, a] = rgb(fg), [R, G, B] = rgb(bg); return [r * a + R * (1 - a), g * a + G * (1 - a), b * a + B * (1 - a)]; };
const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };

test("v6.115 sıcak paletin metin, düğme, seçili ve durum çiftleri iki temada da ≥ 4.5:1", () => {
  for (const [mode, p] of [["koyu", tokens(block(":root[data-spectrum],"))], ["açık", tokens(block(':root[data-spectrum="light"],'))]]) {
    const solid = k => over(p[k], p["--spectrum-panel"]);
    const pairs = [];
    for (const fg of ["--spectrum-text", "--spectrum-muted", "--spectrum-subtle", "--spectrum-accent", "--spectrum-state-done", "--spectrum-state-waiting", "--spectrum-state-failed", "--spectrum-warm"])
      for (const bg of ["--spectrum-bg", "--spectrum-shell", "--spectrum-panel", "--spectrum-raised", "--spectrum-hover"]) pairs.push([fg, bg]);
    pairs.push(["--spectrum-on-action", "--spectrum-button-primary"], ["--spectrum-on-action", "--spectrum-button-primary-hover"],
      ["--prompt-send-ink", "--prompt-send-fill"], ["--conversation-user-ink", "--conversation-user"], ["--spectrum-button-ink", "--spectrum-button-selected"]);
    for (const [fg, bg] of pairs) {
      assert.ok(p[fg] && p[bg], `${mode}: ${fg} / ${bg} tanımlı olmalı`);
      const r = ratio(solid(fg), solid(bg));
      assert.ok(r >= 4.5, `${mode}: ${fg} (${p[fg]}) / ${bg} (${p[bg]}) = ${r.toFixed(2)} < 4.5`);
    }
  }
});

test("v6.115 eski Gemini mavisi zeminleri kalmadı; kabuk çerçevesiz yüzey katmanı yüklü", () => {
  for (const old of ["#131314", "#1e1f20", "#a8c7fa", "#0b57d0"]) assert.ok(!css.toLowerCase().includes(old), `tokens.css eski renk içeriyor: ${old}`);
  const purity = fs.readFileSync("spectrum/gemini-purity.css", "utf8");
  assert.match(purity, /v6\.115 Çerçevesiz yüzeyler/);
  assert.match(purity, /:focus-within \{\n border-color: transparent !important;\n box-shadow: 0 0 0 3px var\(--gm-focus-ring\)/, "istem kutusu odak halkası korunmalı");
  assert.match(fs.readFileSync("index.html", "utf8"), /spectrum\/gemini-purity\.css\?v=6\.1(1[5-9]|[2-9]\d)\.\d+/);
});
