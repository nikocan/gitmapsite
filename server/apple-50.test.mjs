import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

function loadApple50() {
  const win = {};
  const files = [
    "catalog/apple-50.js",
    "spectrum/apple-50-shell.js",
    "spectrum/apple-50-part1.js",
    "spectrum/apple-50-part2.js",
    "spectrum/apple-50-part3.js",
    "spectrum/apple-50-part4.js",
    "spectrum/apple-50-part5.js"
  ];
  for (const file of files) {
    runInNewContext(read(file), { window: win, globalThis: win, console });
  }
  return win;
}

function makeMockEnv(html) {
  const byId = new Map();
  const makeEl = (tag = "div") => {
    const attrs = new Map();
    const listeners = new Map();
    const el = {
      tagName: tag.toUpperCase(),
      value: tag === "input" || tag === "select" ? "1" : "",
      textContent: "",
      _innerHTML: "",
      className: "",
      tabIndex: 0,
      dataset: {},
      style: { setProperty() {}, getPropertyValue() { return ""; } },
      classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.get(k) || null; },
      removeAttribute(k) { attrs.delete(k); },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      click() {
        if (typeof this.onclick === "function") this.onclick({ preventDefault() {}, target: this, currentTarget: this });
        for (const fn of listeners.get("click") || []) fn({ preventDefault() {}, target: this, currentTarget: this });
      },
      focus() {},
      getBoundingClientRect() { return { left: 0, top: 0, width: 320, height: 240 }; },
      getContext() {
        return {
          beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, clearRect() {},
          strokeStyle: "", lineWidth: 1, lineCap: ""
        };
      },
      querySelector() { return makeEl(); },
      querySelectorAll() { return []; },
      get innerHTML() { return this._innerHTML; },
      set innerHTML(v) { this._innerHTML = String(v); }
    };
    return el;
  };

  for (const m of html.matchAll(/\bid="([^"]+)"/g)) {
    const id = m[1];
    if (!byId.has(id)) byId.set(id, makeEl("div"));
  }
  const inputDefaults = new Map();
  for (const m of html.matchAll(/<(input|select|textarea)\b[^>]*\bid="([^"]+)"[^>]*>/g)) {
    const el = byId.get(m[2]) || makeEl(m[1]);
    el.tagName = m[1].toUpperCase();
    const val = (m[0].match(/\bvalue="([^"]*)"/) || [])[1];
    if (val !== undefined) el.value = val;
    inputDefaults.set(m[2], el);
    byId.set(m[2], el);
  }
  const tabs = [makeEl("button"), makeEl("button"), makeEl("button")];
  const panels = [makeEl("section"), makeEl("section"), makeEl("section")];
  const cache = new Map();
  const doc = {
    querySelector(sel) {
      if (sel.startsWith("#")) {
        const key = sel.slice(1);
        if (!byId.has(key)) byId.set(key, makeEl());
        return byId.get(key);
      }
      const tabMatch = sel.match(/^\[data-ap-tab="(\d+)"\]$/);
      if (tabMatch) return tabs[+tabMatch[1]] || makeEl("button");
      if (!cache.has(sel)) cache.set(sel, makeEl());
      return cache.get(sel);
    },
    querySelectorAll(sel) {
      if (sel === "[data-ap-tab]") return tabs;
      if (sel === "[data-ap-panel]") return panels;
      return [];
    }
  };
  return {
    window: { AudioContext: null, webkitAudioContext: null },
    document: doc,
    console,
    Date,
    Math,
    Number,
    String,
    Array,
    Object,
    RegExp,
    Uint32Array,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    setTimeout: () => 0,
    clearTimeout: () => {},
    setInterval: () => 0,
    clearInterval: () => {},
    crypto: { getRandomValues: (arr) => { for (let i = 0; i < arr.length; i++) arr[i] = (i * 2654435761) >>> 0; return arr; } }
  };
}

test("Apple 50 • 50 tamamen benzersiz uygulama, kategori, Apple ilhamı, mekanik ve kapak", () => {
  const win = loadApple50();
  const { entries, groups, build, cover, find } = win.GitmappApple50;
  assert.equal(entries.length, 50);
  assert.ok(groups.length >= 8);
  for (const field of ["id", "key", "name", "appleRef", "category", "mechanic"]) {
    const uniq = new Set(entries.map((e) => e[field]));
    assert.equal(uniq.size, 50, `Tekrarlanan alan bulundu: ${field}`);
  }
  const covers = new Set();
  for (const e of entries) {
    const svg = cover(e.id);
    assert.match(svg, /^data:image\/svg\+xml;utf8,/);
    assert.doesNotMatch(decodeURIComponent(svg), /undefined|NaN|Infinity/);
    covers.add(svg);
    assert.equal(e.features.length >= 3, true, e.id);
    assert.equal(e.nextSteps.length, 3, e.id);
    assert.equal(e.tabs.length, 3, e.id);
    assert.equal(find(e.id).id, e.id);
  }
  assert.equal(covers.size, 50);
  assert.equal(build("non-existent"), "");
  assert.equal(cover("non-existent"), "");
});

test("Apple 50 • Her uygulama güvenlik politikasına, sözdizimine ve çalışma testine uyar", () => {
  const win = loadApple50();
  const { entries, build } = win.GitmappApple50;
  const docs = new Set();
  const scripts = new Set();
  for (const e of entries) {
    const html = build(e.id);
    assert.match(html, /^<!doctype html>/i, e.id);
    assert.ok(html.includes(`<title>${e.name.replace(/&/g, "&amp;")}</title>`), e.id);
    assert.match(html, /connect-src 'none'/, e.id);
    assert.doesNotMatch(html, /fetch\(|localStorage|sessionStorage|XMLHttpRequest|window\.parent|postMessage|<script src|<form\b|https?:\/\//, e.id);
    assert.doesNotMatch(html, /\bundefined\b|\bNaN\b|\bInfinity\b/, e.id);
    assert.equal((html.match(/<section[^>]*\bdata-ap-panel="/g) || []).length, 3, e.id);
    assert.equal((html.match(/<button[^>]*\bdata-ap-tab="/g) || []).length, 3, e.id);
    const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
    assert.doesNotThrow(() => new Function(script), `Syntax hatası: ${e.id}`);
    const env = makeMockEnv(html);
    assert.doesNotThrow(() => runInNewContext(script, env), `Çalışma hatası: ${e.id}`);
    // Verify tab switching does not throw
    const tabs = env.document.querySelectorAll("[data-ap-tab]");
    assert.doesNotThrow(() => { tabs[1].click(); tabs[2].click(); tabs[0].click(); }, `Sekme geçiş hatası: ${e.id}`);
    docs.add(html);
    scripts.add(script);
  }
  assert.equal(docs.size, 50);
  assert.equal(scripts.size, 50);
});

test("Apple 50 • Stüdyo geliştirme brifi, Keşfet entegrasyonu ve index.html yükleme sırası", async () => {
  const win = loadApple50();
  const { entries, build, prompt } = win.GitmappApple50;
  for (const e of entries) {
    const p = prompt(e.id);
    assert.ok(p.includes(e.name), e.id);
    assert.ok(p.includes(e.category), e.id);
    assert.ok(p.includes(e.appleRef), e.id);
    assert.ok(p.includes(e.palette.accent), e.id);
    for (const step of e.nextSteps) assert.ok(p.includes(step), `${e.id}: ${step}`);
  }

  const shell = read("spectrum/studio-seven.js").replace(
    "return {SevenGallery,SevenTheme,SevenMark,SevenWave};",
    "return {source,distinct,matches,items,topics};"
  );
  runInNewContext(shell, { window: win });
  const gallery = win.GitmappSeven({ React: {} });
  assert.equal(gallery.topics[0], "Stil paketleri");
  assert.equal(gallery.distinct([...entries, ...gallery.items], true).filter((e) => e.appleApp).length, 0);
  assert.equal(gallery.distinct(entries, false).length, 50);
  assert.ok(gallery.matches(entries.find((e) => e.id === "apple-notes"), ["notes"]));
  assert.ok(gallery.matches(entries.find((e) => e.id === "apple-tide"), ["gelgit"]));
  assert.equal(await gallery.source(entries[0]), build(entries[0].id));

  const index = read("index.html");
  const cssPos = index.indexOf('href="spectrum/apple-50-showcase.css?v=');
  const catPos = index.indexOf('src="catalog/apple-50.js?v=');
  const shPos = index.indexOf('src="spectrum/apple-50-shell.js?v=');
  const p5Pos = index.indexOf('src="spectrum/apple-50-part5.js?v=');
  const sevenPos = index.indexOf('src="spectrum/studio-seven.js?v=');
  assert.ok(cssPos > 0 && catPos > 0 && shPos > catPos && p5Pos > shPos && sevenPos > p5Pos);
});
