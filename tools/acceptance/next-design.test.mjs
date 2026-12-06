import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import design from "../../next-design/tokens.js";

test("15 characters provide two readable palettes and independent project tokens", () => {
  assert.equal(new Set(design.presets.map(preset => preset.id)).size, 15);
  for (const preset of design.presets) {
    const theme = design.normalize({ preset: preset.id });
    for (const mode of ["light", "dark"]) {
      const palette = theme[mode];
      for (const role of ["text", "muted"]) {
        for (const surface of ["surface", "background"]) {
          assert.ok(design.ratio(palette[role], palette[surface]) >= 4.5, preset.id + " " + mode + " " + role + "/" + surface);
        }
      }
      assert.ok(design.ratio(palette.accent, palette.onAccent) >= 4.5, preset.id + " " + mode + " button");
      assert.equal(design.variables(theme, mode)["--next-project-background"], palette.background);
    }
  }
});

test("edited palettes stay independent and stored values cannot inject declarations", () => {
  const dark = { accent: "#AbCeF0", text: "red; background: url(example)" };
  const theme = design.normalize({
    preset: "cinematic", dark, tokens: { radius: -100, weight: 1200, layout: "wrong", duration: "500" },
  });
  assert.equal(theme.dark.accent, "#abcef0");
  assert.equal(theme.dark.text, design.presets.find(preset => preset.id === "cinematic").dark.text);
  assert.notEqual(theme.dark.accent, theme.light.accent);
  assert.equal(theme.tokens.radius, 0);
  assert.equal(theme.tokens.weight, 800);
  assert.equal(theme.tokens.layout, "split");
  assert.equal(theme.tokens.duration, 420);
  assert.deepEqual(design.normalize(JSON.parse(JSON.stringify(theme))), theme);
  assert.deepEqual(design.normalize(null), design.normalize({ preset: "pure-white" }));
});

test("project CSS respects system modes and reduced motion without affecting the shell", () => {
  const theme = design.normalize({ preset: "candy-jelly" });
  const output = design.css(theme);
  assert.match(output, /prefers-color-scheme: dark/);
  assert.match(output, /prefers-reduced-motion: reduce/);
  assert.match(output, /--next-project-duration: 0ms/);
  assert.doesNotMatch(output, /:root|html\s*\{|data-spectrum/);
  for (const mode of ["light", "dark"]) {
    const forced = design.css({ ...theme, mode });
    assert.match(forced, new RegExp("color-scheme: " + mode));
    assert.doesNotMatch(forced, /prefers-color-scheme/);
    assert.ok(forced.includes("--next-project-text: " + theme[mode].text));
  }
  assert.equal(design.ratio("#000000", "#ffffff"), 21);
  assert.ok(design.brief(theme, "Gün batımı", "Outline").includes(output));
});

test("mixing colors, form and motion copies only the selected values", () => {
  const base = design.normalize({ preset: "aurora", mode: "dark", dark: { accent: "#121212" }, tokens: { radius: 17 } });
  const source = design.normalize({ preset: "editorial-luxury" });
  const palette = design.combine(base, source.preset, "palette");
  assert.deepEqual([palette.light, palette.dark], [source.light, source.dark]);
  assert.deepEqual(palette.tokens, base.tokens);
  const form = design.combine(palette, source.preset, "form");
  assert.equal(form.tokens.font, "serif");
  assert.equal(form.tokens.radius, 2);
  assert.equal(form.tokens.motion, base.tokens.motion);
  const motion = design.combine(form, "neo-brutalism", "motion");
  assert.equal(motion.tokens.motion, "off");
  assert.equal(motion.tokens.radius, 2);
  assert.deepEqual(motion.dark, source.dark);
  assert.equal(motion.mode, "dark");
  assert.equal(base.dark.accent, "#121212");
  assert.deepEqual(design.combine(base, "missing", "palette"), base);
});

test("editing the project theme is reversible and restricted to compatible HTML", () => {
  const forma = readFileSync(new URL("../../templates/forma.html", import.meta.url), "utf8");
  const optedIn = '<!doctype html><html lang="tr"><head><!-- gitmapp-project-theme:v1 --></head><body><script>const marker="</head>"; window.loaded=true;</script></body></html>';
  const appearance = { preset: "aurora", mode: "dark", dark: { text: "</style><script>unexpected()</script>" } };
  for (const [source, kind] of [[forma, "forma"], [optedIn, "tokens"]]) {
    assert.deepEqual(design.projectTheme(source), { kind, applied: false });
    const styled = design.writeProjectTheme(source, appearance);
    assert.match(styled, /<style data-gm-next-project-theme>\nhtml:root/);
    assert.doesNotMatch(styled, /unexpected\(\)/);
    assert.deepEqual(design.projectTheme(styled), { kind, applied: true });
    assert.equal(design.writeProjectTheme(styled, appearance), styled);
    const replaced = design.writeProjectTheme(styled, { preset: "organic" });
    assert.notEqual(styled, replaced);
    assert.equal(replaced.match(/<style data-gm-next-project-theme>/g).length, 1);
    assert.equal(design.writeProjectTheme(replaced, null), source);
  }
  const unsupported = '<html><head></head><body><!-- gitmapp-project-theme:v1 --></body></html>';
  assert.equal(design.writeProjectTheme(unsupported, appearance), null);
});
