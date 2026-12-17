import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(new URL("../spectrum/dot-aurora.js", import.meta.url), "utf8"), ctx);
const { resolveState, clampLevel, clampPosition, PALETTES, resolvePalette } = ctx.GitmappDotAuroraState;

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

test("Standard Aurora palettes, aliases and safe hex accents resolve cleanly", () => {
  assert.deepEqual(
    Object.keys(PALETTES),
    ["aurora", "turkuaz", "bakir", "safir", "mor", "yesil", "inci", "spektrum"]
  );
  assert.equal(resolvePalette("aurora").isCustom, false);
  assert.equal(resolvePalette("mavi").id, "safir");
  assert.equal(resolvePalette("copper").id, "bakir");
  const custom = resolvePalette("", "#F60");
  assert.equal(custom.id, "custom");
  assert.equal(custom.b, "#ff6600");
  assert.equal(custom.isCustom, true);
  // Reject malformed / injected CSS values
  for (const unsafe of ["red;display:none", "javascript:alert(1)", "url(https://evil)", "#12345"]) {
    assert.equal(resolvePalette("", unsafe).id, "aurora");
    assert.equal(resolvePalette("", unsafe).isCustom, false);
  }
});

test("Orb and AgentIcon apply custom palette vars on active states and preserve muted states", () => {
  const fakeReact = {
    useId: () => "u1",
    useState: (init) => [typeof init === "function" ? init() : init, () => {}],
    useEffect: () => {}
  };
  const h = (strings, ...vals) => ({ strings, vals });
  const ui = ctx.GitmappDotAurora({ React: fakeReact, html: h });
  assert.equal(typeof ui.Orb, "function");
  assert.equal(typeof ui.CallIcon, "function");
  assert.equal(typeof ui.AgentIcon, "function");

  const activeOrb = ui.Orb({ state: "listening", palette: "turkuaz", size: 32 });
  const activeStyle = activeOrb.vals.find((v) => v && typeof v === "object" && "--aurora-size" in v);
  assert.equal(activeStyle["--aurora-b"], PALETTES.turkuaz.b);
  assert.ok(activeOrb.vals.includes("turkuaz"));

  const pausedOrb = ui.Orb({ state: "paused", palette: "bakir", accent: "#ea7c38" });
  const pausedStyle = pausedOrb.vals.find((v) => v && typeof v === "object" && "--aurora-size" in v);
  assert.equal(pausedStyle["--aurora-b"], undefined);

  const badge = ui.AgentIcon({ name: "Oti", palette: "bakir", status: "ok", size: 28 });
  assert.ok(badge.vals.includes("Oti"));
  assert.ok(badge.vals.includes("ok"));
});
