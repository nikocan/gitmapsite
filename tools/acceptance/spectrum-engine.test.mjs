import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = name => readFileSync(new URL(`../../spectrum/${name}.js`, import.meta.url), "utf8");
function emitter(value = {}) {
  const listeners = new Map();
  return Object.assign(value, {
    addEventListener(key, fn) { if (!listeners.has(key)) listeners.set(key, new Set()); listeners.get(key).add(fn); },
    removeEventListener(key, fn) { listeners.get(key)?.delete(fn); },
    fire(key, event) { listeners.get(key)?.forEach(fn => fn(event)); },
    count() { return [...listeners.values()].reduce((n, set) => n + set.size, 0); }
  });
}
function fixture() {
  const document = emitter({ documentElement: { dataset: {} }, hidden: false });
  const reduce = emitter({ matches: false }), fine = emitter({ matches: true });
  let id = 0;
  const frames = new Map();
  const root = emitter({ document, matchMedia: query => query.includes("reduced") ? reduce : fine,
    requestAnimationFrame(fn) { frames.set(++id, fn); return id; },
    cancelAnimationFrame(key) { frames.delete(key); }
  });
  const run = name => vm.runInNewContext(source(name), { window: root });
  const render = () => { const work = [...frames.values()]; frames.clear(); work.forEach(fn => fn()); };
  const properties = new Map(), attrs = new Map();
  const element = { isConnected: true, style: { setProperty: (k, v) => properties.set(k, v), removeProperty: k => properties.delete(k) },
    setAttribute: (k, v) => attrs.set(k, v), removeAttribute: k => attrs.delete(k),
    getBoundingClientRect: () => ({ left: 10, top: 20, width: 200, height: 100 }) };
  const move = (x = 110, y = 70, pointerType = "mouse") => document.fire("pointermove", { clientX: x, clientY: y, pointerType, target: { closest: () => element } });
  return { root, document, reduce, fine, frames, run, render, properties, attrs, element, move };
}
test("theme delegates to existing preference, publishes system changes, leaves storage ownership alone", () => {
  const f = fixture(); let preference = "system", resolved = "light", listener;
  f.root.GitmappAppearance = {
    getPreference: () => preference, getResolved: () => resolved,
    setPreference(value) { preference = value; resolved = value; listener({ preference, resolved }); },
    subscribe(fn) { listener = fn; fn({ preference, resolved }); return () => listener = null; }
  };
  f.run("theme");
  assert.equal(f.document.documentElement.dataset.spectrum, "light");
  const states = []; const off = f.root.GitmappSpectrum.subscribe(value => states.push(value.resolved));
  listener({ preference: "system", resolved: "dark" });
  f.root.GitmappSpectrum.setTheme("light");
  assert.deepEqual(states, ["light", "dark", "light"]);
  off(); f.root.GitmappSpectrum.destroy();
  assert.equal(listener, null); assert.equal(f.root.GitmappSpectrum, undefined);
  assert.equal(f.document.documentElement.dataset.spectrum, undefined);
});
test("pointer events coalesce and coordinates clamp to their own surface", () => {
  const f = fixture(); f.run("motion"); f.move(); f.move(500, -5);
  assert.equal(f.frames.size, 1); f.render();
  assert.equal(f.properties.get("--spectrum-pointer-x"), "100.00%");
  assert.equal(f.properties.get("--spectrum-pointer-y"), "0.00%");
  assert.equal(f.attrs.has("data-spectrum-pointer"), true);
  f.root.fire("scroll"); assert.equal(f.properties.size, 0);
});
test("reduced motion, hidden tabs, coarse pointers and detached surfaces do no rendering", () => {
  const f = fixture(); f.run("motion");
  for (const [object, key] of [[f.reduce, "matches"], [f.document, "hidden"]]) {
    f.move(); object[key] = true; object.fire(object === f.document ? "visibilitychange" : "change");
    assert.equal(f.frames.size, 0); f.move(); assert.equal(f.frames.size, 0); object[key] = false;
  }
  f.fine.matches = false; f.move(); assert.equal(f.frames.size, 0);
  f.fine.matches = true; f.move(110, 70, "touch"); assert.equal(f.frames.size, 0);
  f.move(); f.element.isConnected = false; f.render(); assert.equal(f.properties.size, 0);
});
test("repeat loading is idempotent; destroy cancels pending work and every listener", () => {
  const f = fixture(); f.run("motion"); f.run("motion");
  assert.equal(f.document.count(), 3); f.move(); f.root.GitmappMotion.destroy();
  assert.equal(f.frames.size, 0); assert.equal(f.document.count(), 0);
  assert.equal(f.root.count(), 0); assert.equal(f.reduce.count(), 0); assert.equal(f.fine.count(), 0);
  f.move(); assert.equal(f.frames.size, 0);
});
