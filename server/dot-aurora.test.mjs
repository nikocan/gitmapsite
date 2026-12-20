import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(new URL("../spectrum/dot-aurora.js", import.meta.url), "utf8"), ctx);
const { resolveState, clampLevel, clampPosition } = ctx.GitmappDotAuroraState;

test("Aurora state follows actual session conditions instead of decorative activity", () => {
  assert.equal(resolveState({ offline: true, busy: true, speaking: true }), "offline");
  assert.equal(resolveState({ paused: true, listening: true }), "paused");
  assert.equal(resolveState({ navigating: true, busy: true }), "navigating");
  assert.equal(resolveState({ speaking: true, listening: true }), "speaking");
  assert.equal(resolveState({ busy: true, listening: true }), "working");
  assert.equal(resolveState({ status: "recovering" }), "starting");
  assert.equal(resolveState({ status: "ready" }), "idle");
  assert.equal(resolveState(null), "idle");
});

test("Audio energy rejects NaN and infinite values and clamps normal levels", () => {
  for (const input of [NaN, Infinity, -Infinity, undefined, "garbage", -1]) assert.equal(clampLevel(input), 0);
  assert.equal(clampLevel(1.7), 1);
  assert.equal(clampLevel(.37), .37);
});

test("Floating window cannot be dragged beyond a tablet's visible viewport", () => {
  const viewport = { width: 1024, height: 740, offsetLeft: 0, offsetTop: 0 };
  const panel = { width: 380, height: 500 };
  const min = clampPosition({ x: -200, y: -800 }, panel, viewport);
  assert.equal(min.x, 12);
  assert.equal(min.y, 12);
  const max = clampPosition({ x: 1500, y: 2000 }, panel, viewport);
  assert.equal(max.x, 632);
  assert.equal(max.y, 228);
});

test("Floating window stays reachable with the keyboard open or pinch-zoom viewport offsets", () => {
  const value = clampPosition({ x: 500, y: 700 }, { width: 380, height: 500 }, { width: 390, height: 260, offsetLeft: 30, offsetTop: 82 });
  assert.equal(value.x, 42);
  assert.equal(value.y, 94);
  const invalid = clampPosition({ x: NaN, y: Infinity }, { width: 100, height: 100 }, { width: 390, height: 844 });
  assert.equal(invalid.x, 12);
  assert.equal(invalid.y, 12);
});

test("Orb renders provider/fallback inner patterns, switch burst, and CallIcon switch glyph", () => {
  const node = (type, props, ...children) => ({ type, props: props || {}, children: children.flat(Infinity).filter(c => c !== null && c !== undefined && c !== false) });
  const html = (strings, ...values) => {
    let raw = "";
    strings.forEach((s, i) => {
      const val = i < values.length ? values[i] : "";
      const serialized = val && typeof val === "object" && !Array.isArray(val) ? JSON.stringify(val) : String(val ?? "");
      raw += s + serialized;
    });
    return raw;
  };
  const mockReact = { useId: () => "id1", useState: v => [typeof v === "function" ? v() : v, () => {}], useEffect: () => {} };
  const { Orb, CallIcon } = ctx.GitmappDotAurora({ React: mockReact, html });
  const geminiMarkup = Orb({ state: "listening", provider: "gemini", fallback: false, switchSeq: 0 });
  assert.match(geminiMarkup, /data-provider=gemini/);
  assert.match(geminiMarkup, /gm-aurora-pattern-gemini/);
  assert.match(geminiMarkup, /gm-aurora-pattern-openai/);
  assert.match(geminiMarkup, /gm-aurora-pattern-switch/);
  assert.doesNotMatch(geminiMarkup, /gm-aurora-switch-burst/);

  const fallbackMarkup = Orb({ state: "speaking", provider: "openai", fallback: true, switchSeq: 2 });
  assert.match(fallbackMarkup, /data-provider=openai/);
  assert.match(fallbackMarkup, /data-fallback=true/);
  assert.match(fallbackMarkup, /data-switching=true/);
  assert.match(fallbackMarkup, /gm-aurora-switch-burst/);
  assert.match(fallbackMarkup, /gm-aurora-switch-ring/);
  assert.match(fallbackMarkup, /gm-aurora-switch-arcs/);

  const iconMarkup = CallIcon({ kind: "switch", size: 14 });
  assert.match(iconMarkup, /gm-call-glyph-switch/);

  const css = fs.readFileSync(new URL("../spectrum/dot-aurora.css", import.meta.url), "utf8");
  assert.match(css, /\[data-provider="gemini"\]/);
  assert.match(css, /\[data-provider="openai"\]/);
  assert.match(css, /\[data-fallback="true"\]/);
  assert.match(css, /\.gm-voice-switch-badge/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)/);
  assert.doesNotMatch(css, /#101726|#f9fbff|rgba\(69,100,206|rgba\(106,149,247/);
  void node;
});

