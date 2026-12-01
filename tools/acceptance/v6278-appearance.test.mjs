// Exercise the actual head-loaded controller without React, a browser, or a live API.
// node --test tools/acceptance/v6278-appearance.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";

const source = fs.readFileSync(new URL("../../catalog/workspace-appearance.js", import.meta.url), "utf8");
const key = "gms_workspaceAppearance", versionKey = "gms_workspaceAppearanceVersion";
function events() {
  const handlers = new Map();
  return {
    addEventListener(type, fn, options) { if (!handlers.has(type)) handlers.set(type, new Map()); handlers.get(type).set(fn, options); },
    removeEventListener(type, fn) { handlers.get(type)?.delete(fn); },
    dispatch(type, event = {}) { for (const [fn, options] of [...(handlers.get(type) || [])]) { if (options?.once) handlers.get(type).delete(fn); fn(event); } },
    count(type) { return handlers.get(type)?.size || 0; }
  };
}
function harness({ dark = false, stored = new Map(), legacy = false, blocked = false, writeFails = false, noMedia = false, css = true } = {}) {
  const attributes = new Map(), rootEvents = events(), documentEvents = events(), mediaEvents = events();
  const element = { style: {}, setAttribute: (name, value) => attributes.set(name, value) };
  const meta = new Map([['meta[name="theme-color"]', "existing-color"], ['meta[name="color-scheme"]', "light dark"]]);
  let cssReady = css;
  const storage = {
    getItem: name => stored.get(name) ?? null,
    setItem(name, value) { if (writeFails) throw new Error("Storage full"); stored.set(name, value); }
  };
  const media = { matches: dark };
  if (legacy) { media.addListener = fn => mediaEvents.addEventListener("change", fn); media.removeListener = fn => mediaEvents.removeEventListener("change", fn); }
  else { media.addEventListener = mediaEvents.addEventListener; media.removeEventListener = mediaEvents.removeEventListener; }
  const document = {
    ...documentEvents, documentElement: element, readyState: "loading",
    querySelector: selector => meta.has(selector) ? { setAttribute: (_name, value) => meta.set(selector, value) } : null
  };
  const window = {
    ...rootEvents, document,
    getComputedStyle: () => ({ getPropertyValue: name => name === "--workspace-bg" && cssReady ? (attributes.get("data-appearance") === "dark" ? "rgb(33, 33, 33)" : "rgb(255, 255, 255)") : "" })
  };
  if (!noMedia) window.matchMedia = query => { assert.equal(query, "(prefers-color-scheme: dark)"); return media; };
  Object.defineProperty(window, "localStorage", { get() { if (blocked) throw new Error("Storage blocked"); return storage; } });
  const context = vm.createContext({ window });
  vm.runInContext(source, context);
  return {
    api: window.GitmappAppearance, window, document, attributes, meta, stored, storage, element, mediaEvents,
    setDark(value) { media.matches = value; mediaEvents.dispatch("change", { matches: value }); },
    ready() { cssReady = true; document.readyState = "interactive"; document.dispatch("DOMContentLoaded"); },
    rerun() { vm.runInContext(source, context); }
  };
}

test("First paint defaults to dark even on a light device; late CSS updates browser chrome from its token", () => {
  const h = harness({ dark: false, css: false });
  assert.equal(h.api.getPreference(), "dark");
  assert.equal(h.attributes.get("data-appearance"), "dark");
  assert.equal(h.attributes.get("data-appearance-preference"), "dark");
  assert.equal(h.element.style.colorScheme, "dark");
  assert.equal(h.meta.get('meta[name="color-scheme"]'), "dark");
  assert.equal(h.meta.get('meta[name="theme-color"]'), "existing-color", "An unavailable token must not erase the existing browser color");
  h.ready(); assert.equal(h.meta.get('meta[name="theme-color"]'), "rgb(33, 33, 33)");
  h.setDark(true); h.setDark(false);
  assert.equal(h.attributes.get("data-appearance"), "dark", "The default remains dark until the user selects System");
  assert.equal(h.meta.get('meta[name="theme-color"]'), "rgb(33, 33, 33)");
});

test("One-time migration gives unversioned implicit preferences the new dark default", () => {
  for (const [storedValue, expected] of [['"light"', "dark"], ["light", "dark"], ['"system"', "dark"], ['"dark"', "dark"], ["dark", "dark"], ["invalid", "dark"]]) {
    const h = harness({ dark: false, stored: new Map([[key, storedValue]]) });
    assert.equal(h.api.getPreference(), expected, storedValue);
    assert.equal(h.stored.get(key), JSON.stringify(expected));
    assert.equal(h.stored.get(versionKey), "3");
  }
});

test("Version 2 explicit Light, Dark and System choices survive upgrade and reload", () => {
  for (const preference of ["light", "dark", "system"]) {
    for (const dark of [false, true]) {
      const stored = new Map([[key, JSON.stringify(preference)], [versionKey, "2"]]);
      const h = harness({ dark, stored });
      const expected = preference === "system" ? (dark ? "dark" : "light") : preference;
      assert.equal(h.api.getPreference(), preference);
      assert.equal(h.api.getResolved(), expected);
      assert.equal(stored.get(key), JSON.stringify(preference), "Upgrading must not overwrite an explicit choice");
      const reopened = harness({ dark, stored });
      assert.equal(reopened.api.getPreference(), preference);
      assert.equal(reopened.api.getResolved(), expected);
      reopened.setDark(!dark);
      assert.equal(reopened.api.getResolved(), preference === "system" ? (dark ? "light" : "dark") : preference);
    }
  }
});

test("An explicit light choice survives reload and system changes; selecting system resumes live updates", () => {
  const h = harness({ dark: true, stored: new Map([[key, '"light"']]) });
  h.api.setPreference("light");
  const reopened = harness({ dark: true, stored: h.stored });
  assert.equal(reopened.api.getPreference(), "light"); assert.equal(reopened.api.getResolved(), "light");
  const states = [], unsubscribe = reopened.api.subscribe(state => states.push({ ...state }));
  reopened.setDark(false); reopened.setDark(true);
  assert.equal(states.length, 1, "An explicit preference does not follow system changes");
  reopened.api.setPreference("system"); reopened.setDark(false);
  assert.deepEqual(states, [{ preference: "light", resolved: "light" }, { preference: "system", resolved: "dark" }, { preference: "system", resolved: "light" }]);
  unsubscribe(); reopened.setDark(true);
  assert.equal(states.length, 3); assert.equal(reopened.api.getResolved(), "dark", "The head controller keeps following the system without React subscribers");
});

test("Modern and legacy media listeners are installed once and completely removed on teardown", () => {
  for (const legacy of [false, true]) {
    const h = harness({ legacy }); h.rerun();
    assert.equal(h.mediaEvents.count("change"), 1); assert.equal(h.window.count("storage"), 1);
    h.api.setPreference("system"); assert.equal(h.api.getResolved(), "light");
    h.setDark(true); assert.equal(h.api.getResolved(), "dark");
    h.api.destroy();
    assert.equal(h.mediaEvents.count("change"), 0); assert.equal(h.window.count("storage"), 0);
    assert.equal(h.document.count("DOMContentLoaded"), 0); assert.equal(h.window.count("load"), 0);
    assert.equal(h.window.GitmappAppearance, undefined);
  }
});

test("Blocked storage and failed migration writes do not prevent an in-session choice", () => {
  for (const options of [{ blocked: true }, { writeFails: true }]) {
    const stored = new Map([[key, '"light"']]), h = harness({ dark: true, stored, ...options });
    assert.equal(h.api.getPreference(), "dark");
    assert.equal(stored.has(versionKey), false, "A failed preference write must not complete migration");
    assert.doesNotThrow(() => h.api.setPreference("light"));
    assert.equal(h.api.getResolved(), "light"); h.setDark(false); h.setDark(true);
    assert.equal(h.api.getResolved(), "light");
  }
  const fallback = harness({ noMedia: true });
  assert.equal(fallback.api.getPreference(), "dark"); assert.equal(fallback.api.getResolved(), "dark");
  fallback.api.setPreference("system"); assert.equal(fallback.api.getResolved(), "light");
  fallback.api.setPreference("dark"); assert.equal(fallback.api.getResolved(), "dark");
});

test("Another tab's preference or storage clear updates the view without rewriting its selection", () => {
  const h = harness({ dark: true });
  h.window.dispatch("storage", { key, newValue: '"light"', storageArea: h.storage });
  assert.equal(h.api.getPreference(), "light"); assert.equal(h.api.getResolved(), "light");
  h.window.dispatch("storage", { key: "unrelated", newValue: '"dark"', storageArea: h.storage });
  assert.equal(h.api.getPreference(), "light");
  h.window.dispatch("storage", { key: null, newValue: null, storageArea: h.storage });
  assert.equal(h.api.getPreference(), "dark"); assert.equal(h.api.getResolved(), "dark");
});
