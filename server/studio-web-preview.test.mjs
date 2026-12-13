import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const intentSource = readFileSync(new URL("../spectrum/studio-web-intent.js", import.meta.url), "utf8");
const panelSource = readFileSync(new URL("../spectrum/right-web-panel.js", import.meta.url), "utf8");

// A dependency-free virtual tag/hook runner. It executes the actual component,
// effects, event handlers and API continuations; it does not search its source
// for implementation strings or require a browser/production test switch.
function virtualHtml(strings, ...values) {
  const source = strings.reduce((out, part, i) => out + (i ? `\uE000${i - 1}\uE001` : "") + part, "");
  const decode = value => {
    const match = /^\uE000(\d+)\uE001$/.exec(value);
    return match ? values[Number(match[1])] : value.replace(/\uE000(\d+)\uE001/g, (_, i) => String(values[Number(i)] ?? ""));
  };
  const root = { children: [] }, stack = [root];
  const append = value => {
    if (Array.isArray(value)) value.forEach(append);
    else if (value !== false && value !== true && value != null) stack.at(-1).children.push(value);
  };
  for (const token of source.match(/<!--[\s\S]*?-->|<\/[\s\S]*?>|<[^>]*>|[^<]+/g) || []) {
    if (token.startsWith("<!--")) continue;
    if (token.startsWith("</")) { if (stack.length > 1) stack.pop(); continue; }
    if (token.startsWith("<")) {
      const tag = /^<([^\s/>]+)([\s\S]*?)(\/?)>$/.exec(token);
      assert.ok(tag, token);
      const node = { type: decode(tag[1]), props: {}, children: [] };
      for (const attr of tag[2].matchAll(/(\.\.\.\uE000\d+\uE001)|([^\s=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s]+)))?/g)) {
        if (attr[1]) Object.assign(node.props, decode(attr[1].slice(3)));
        else node.props[attr[2]] = attr[3] !== undefined || attr[4] !== undefined || attr[5] !== undefined
          ? decode(attr[3] ?? attr[4] ?? attr[5]) : true;
      }
      append(node);
      if (!tag[3] && !/^(?:area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/.test(node.type)) stack.push(node);
    } else {
      for (const part of token.split(/(\uE000\d+\uE001)/g)) if (part) append(decode(part));
    }
  }
  return root.children.length === 1 ? root.children[0] : root.children;
}

function elements(tree) {
  if (Array.isArray(tree)) return tree.flatMap(elements);
  if (!tree || typeof tree !== "object" || !tree.type) return [];
  return [tree, ...elements(tree.children)];
}
function content(tree) {
  if (Array.isArray(tree)) return tree.map(content).join("");
  return tree && typeof tree === "object" ? content(tree.children) : String(tree ?? "");
}
function one(tree, predicate) {
  const found = elements(tree).filter(predicate);
  assert.equal(found.length, 1, "expected one matching rendered element");
  return found[0];
}
const labelled = (tree, label) => one(tree, node => node.props["aria-label"] === label);
const buttonText = (tree, text) => one(tree, node => node.type === "button" && content(node).trim() === text);
const withClass = (tree, cls) => one(tree, node => String(node.props.class || "").split(/\s+/).includes(cls));

function hookRuntime() {
  let current;
  const same = (a, b) => a && b && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  const effect = (fn, deps, layout) => {
    const runner = current, index = runner.index++, slot = runner.slots[index] ||= {};
    if (!slot.initialized || !same(deps, slot.deps)) {
      runner.effects.push({ slot, fn, layout });
      slot.deps = deps; slot.initialized = true;
    }
  };
  const React = {
    useState(initial) {
      const runner = current, index = runner.index++;
      const slot = runner.slots[index] ||= { value: typeof initial === "function" ? initial() : initial };
      return [slot.value, value => {
        const next = typeof value === "function" ? value(slot.value) : value;
        if (!Object.is(slot.value, next)) { slot.value = next; runner.dirty = true; }
      }];
    },
    useRef(initial) { const index = current.index++; return current.slots[index] ||= { current: initial }; },
    useMemo(fn, deps) {
      const slot = current.slots[current.index++] ||= {};
      if (!slot.initialized || !same(deps, slot.deps)) { slot.value = fn(); slot.deps = deps; slot.initialized = true; }
      return slot.value;
    },
    useEffect: (fn, deps) => effect(fn, deps, false),
    useLayoutEffect: (fn, deps) => effect(fn, deps, true),
  };
  function mount(component, props, runEffects = true) {
    const runner = {
      slots: [], index: 0, effects: [], dirty: true, tree: null,
      flush() {
        for (let attempts = 0; this.dirty; attempts++) {
          assert.ok(attempts < 20, "component effects must settle");
          this.dirty = false; this.index = 0; this.effects = []; current = this;
          try { this.tree = component(props); } finally { current = null; }
          if (runEffects) for (const effect of this.effects.sort((a, b) => Number(b.layout) - Number(a.layout))) {
            effect.slot.cleanup?.(); effect.slot.cleanup = effect.fn();
          }
        }
        return this.tree;
      },
      unmount() { for (const slot of this.slots) slot.cleanup?.(); },
    };
    runner.flush();
    return runner;
  }
  return { React, mount };
}

function explorer(t, respond = async call => ({ page: { html: `<h1>${call.body.url}</h1>`, finalUrl: call.body.url, title: "Canlı kaynak" } })) {
  const events = new EventTarget(), storage = new Map(), calls = [], imports = [], logins = [], messages = [];
  const global = {
    URL, AbortController, setTimeout, clearTimeout, crypto: { randomUUID },
    addEventListener: events.addEventListener.bind(events), removeEventListener: events.removeEventListener.bind(events),
    dispatchEvent: events.dispatchEvent.bind(events), matchMedia: () => ({ matches: false }), innerWidth: 1000,
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    document: { body: { classList: { remove() {} } } },
  };
  global.window = global;
  vm.createContext(global);
  vm.runInContext(intentSource, global, { filename: "spectrum/studio-web-intent.js" });
  vm.runInContext(panelSource, global, { filename: "spectrum/right-web-panel.js" });
  const { React, mount } = hookRuntime();
  const components = global.GitmappRightWebPanel({
    React, html: virtualHtml, Icon: () => null,
    api: (method, path, body, signal) => {
      const call = { method, path, body, signal }; calls.push(call); return respond(call);
    },
    toast: value => messages.push(value), copyText() {}, prepareImage: async () => { throw new Error("Unexpected image import"); },
  });
  // Discover the real child through its parent's evaluated component tree.
  const parent = mount(components.LiveWebExplorer, {}, false);
  const webTab = one(parent.tree, node => typeof node.type === "function" && node.type.name === "WebTab").type;
  const navigationRef = { current: null };
  const view = mount(webTab, { navigationRef, rename() {}, newTab() {}, auth: { user: { id: "member" } },
    openAuth: value => logins.push(value), onImportToStudio: value => imports.push(value) });
  t.after(() => view.unmount());
  return { calls, imports, logins, messages, view, events, navigate: (...args) => navigationRef.current(...args) };
}

const first = "https://research.example.org/", second = "https://other.example.org/source";
const research = { kind: "search", query: "Örnek web sitelerini bul", provider: "Fixture Search", sources: [
  { url: first, title: "İlk kaynak", snippet: "Doğrulanan ilk sayfa" },
  { url: second, title: "İkinci kaynak", snippet: "Diğer kaynak" },
] };
const images = { kind: "images", query: "Kahve görselleri ara", provider: "Fixture Images", images: [
  { url: "https://images.example.org/one.jpg", thumbnail: "https://thumbs.example.org/one.jpg", sourceUrl: first, title: "Birinci kahve", license: "CC BY 4.0", credit: "Fotoğrafçı" },
  { url: "https://images.example.org/two.jpg", sourceUrl: second, title: "İkinci kahve" },
] };

test("completed research previews its first page without repeating web search or importing the project", async t => {
  const app = explorer(t);
  assert.equal(await app.navigate(research.query, { research, autoPreview: true }), true);
  app.view.flush();
  assert.equal(app.calls.length, 1);
  assert.equal(app.calls[0].path, "/api/explorer/live");
  assert.equal(app.calls[0].body.url, first);
  const frame = one(app.view.tree, node => node.type === "iframe");
  assert.equal(frame.props.srcDoc, `<h1>${first}</h1>`);
  assert.equal(frame.props.sandbox, "allow-scripts allow-forms allow-popups");
  assert.equal(frame.props.referrerPolicy, "no-referrer");
  assert.equal(withClass(app.view.tree, "ag-web-stage").props.hidden, false);
  assert.equal(labelled(app.view.tree, "Web adresi").props.value, first);
  assert.equal(app.imports.length, 0);

  buttonText(app.view.tree, "Sonuçlar").props.onClick(); app.view.flush();
  assert.match(content(labelled(app.view.tree, "Arama sonuçları")), /Doğrulanan ilk sayfa/);
  const sourceButton = one(app.view.tree, node => node.props.class === "gm-web-result" && content(node).includes("İkinci kaynak"));
  await sourceButton.props.onClick(); app.view.flush();
  assert.equal(app.calls[1].body.url, second);
  assert.equal(one(app.view.tree, node => node.type === "iframe").props.srcDoc, `<h1>${second}</h1>`);
});

test("an explicit URL takes priority and optional result-only display waits for a source click", async t => {
  const app = explorer(t);
  const data = { ...research, kind: "page", url: second };
  await app.navigate("unused", { research: data, autoPreview: false }); app.view.flush();
  assert.equal(app.calls.length, 0);
  assert.equal(withClass(app.view.tree, "ag-web-stage").props.hidden, true);
  assert.ok(labelled(app.view.tree, "Arama sonuçları"));
  await app.navigate("unused", { research: data, autoPreview: true }); app.view.flush();
  assert.equal(app.calls.length, 1);
  assert.equal(app.calls[0].body.url, second);
});

test("empty runtime feedback accepts only the active frame and clears when visible content recovers", async t => {
  const app = explorer(t);
  await app.navigate(first, { research: { ...research, kind: "page", url: first } }); app.view.flush();
  const frame = one(app.view.tree, node => node.type === "iframe"), source = {};
  frame.props.ref.current = { contentWindow: source };
  const report = (data, sender = source) => {
    app.events.dispatchEvent(Object.assign(new Event("message"), { source: sender, data: { gm: "explorer", url: first, ...data } }));
    app.view.flush();
  };
  report({ type: "runtime-status", status: "blank" }, {});
  assert.doesNotMatch(content(app.view.tree), /Site önizlemede görüntülenemedi/);
  report({ type: "runtime-status", status: "blank", url: second });
  assert.doesNotMatch(content(app.view.tree), /Site önizlemede görüntülenemedi/);
  report({ type: "runtime-status", status: "blank" });
  assert.match(content(app.view.tree), /Site önizlemede görüntülenemedi/);
  assert.equal(one(app.view.tree, node => node.type === "a" && content(node).includes("Siteyi aç")).props.href, first);
  report({ type: "ready", title: "Köprü hazır" });
  assert.match(content(app.view.tree), /Site önizlemede görüntülenemedi/, "bridge readiness is not visual readiness");
  report({ type: "runtime-status", status: "ready" });
  assert.doesNotMatch(content(app.view.tree), /Site önizlemede görüntülenemedi/);
  assert.equal(one(app.view.tree, node => node.type === "iframe").props.sandbox, "allow-scripts allow-forms allow-popups");
});

test("image research opens an attributed gallery and image selection stays in the workspace", async t => {
  const app = explorer(t);
  await app.navigate(images.query, { research: images, autoPreview: true }); app.view.flush();
  assert.equal(app.calls.length, 0, "completed image metadata must not trigger another search or page read");
  const preview = () => withClass(app.view.tree, "gm-web-image-preview");
  assert.equal(one(preview(), node => node.type === "img").props.src, images.images[0].url);
  assert.match(content(preview()), /CC BY 4.0 · Fotoğrafçı/);
  assert.equal(one(preview(), node => node.type === "img").props.referrerPolicy, "no-referrer");
  labelled(app.view.tree, "İkinci kahve görselini önizle").props.onClick(); app.view.flush();
  assert.equal(one(preview(), node => node.type === "img").props.src, images.images[1].url);
  assert.equal(labelled(app.view.tree, "Birinci kahve görselini önizle").props["aria-pressed"], false);
  assert.equal(labelled(app.view.tree, "İkinci kahve görselini önizle").props["aria-pressed"], true);
  assert.equal(app.imports.length, 0, "previewing a reference cannot change the user's project");
  await buttonText(preview(), "Kaynak: other.example.org").props.onClick(); app.view.flush();
  assert.equal(app.calls[0].path, "/api/explorer/live");
  assert.equal(app.calls[0].body.url, second);
});

test("research errors preserve honest failure and sign-in actions without fetching an unverified page", async t => {
  const app = explorer(t);
  await app.navigate(first, { research: { query: first, kind: "page", url: first, status: 401,
    error: "Bu kaynağı okumak için giriş yap.", warning: "Kaynak henüz okunmadı." }, autoPreview: true });
  app.view.flush();
  assert.equal(app.calls.length, 0);
  assert.match(content(one(app.view.tree, node => node.props.role === "alert")), /Bu kaynağı okumak için giriş yap/);
  assert.match(content(app.view.tree), /Kaynak henüz okunmadı/);
  buttonText(app.view.tree, "Giriş yap").props.onClick();
  assert.equal(app.logins.length, 1);
  assert.equal(elements(app.view.tree).filter(node => node.type === "iframe").length, 0);
});

test("a failed live preview offers a sign-in action and sandboxed direct view", async t => {
  const app = explorer(t, async () => { throw Object.assign(new Error("Giriş gerekli"), { status: 401 }); });
  await app.navigate(first, { research: { ...research, kind: "page", url: first }, autoPreview: true }); app.view.flush();
  assert.equal(app.calls.length, 1);
  assert.match(content(one(app.view.tree, node => node.props.role === "alert")), /Giriş yaparak panelde gezinebilir/);
  buttonText(app.view.tree, "Giriş Yap").props.onClick();
  assert.equal(app.logins.length, 1);
  await buttonText(app.view.tree, "Doğrudan Çerçevede Aç").props.onClick(); app.view.flush();
  const frame = one(app.view.tree, node => node.type === "iframe");
  assert.equal(frame.props.src, first);
  assert.equal(frame.props.sandbox, "allow-scripts allow-forms allow-popups");
  assert.equal(app.calls.length, 1, "direct fallback must not issue another blocked server request");
});

test("manual web and image queries use their providers once and automatically show returned content", async t => {
  const app = explorer(t, async call => call.path === "/api/research/web"
    ? call.body.type === "images" ? images : research
    : { page: { html: "<main>İlk arama sonucu</main>", finalUrl: call.body.url } });
  await app.navigate("webde örnek site ara"); app.view.flush();
  assert.deepEqual(app.calls.map(call => call.path), ["/api/research/web", "/api/explorer/live"]);
  assert.equal(app.calls[0].body.type, "web");
  assert.equal(one(app.view.tree, node => node.type === "iframe").props.srcDoc, "<main>İlk arama sonucu</main>");
  for (const query of ["kahve görselleri ara", "kahve görselleri", "kahve fotoğrafları", "kahve fotoğraflarını ara"]) {
    const before = app.calls.length;
    await app.navigate(query); app.view.flush();
    assert.equal(app.calls.length, before + 1, query);
    assert.equal(app.calls.at(-1).path, "/api/research/web");
    assert.equal(app.calls.at(-1).body.type, "images", query);
    assert.equal(app.calls.at(-1).body.query, query);
    assert.equal(one(withClass(app.view.tree, "gm-web-image-preview"), node => node.type === "img").props.src, images.images[0].url);
  }
  const before = app.calls.length;
  await app.navigate(images.images[1].url); app.view.flush();
  assert.equal(app.calls.length, before + 1);
  assert.equal(app.calls.at(-1).path, "/api/research/web");
  assert.equal(app.calls.at(-1).body.type, "images");
  assert.equal(app.calls.at(-1).body.query, images.images[1].url);
});

test("superseded page responses cannot overwrite a newer image gallery even if the transport resolves late", async t => {
  let resolvePage;
  const app = explorer(t, () => new Promise(resolve => { resolvePage = resolve; }));
  const pending = app.navigate(first, { research: { ...research, kind: "page", url: first }, autoPreview: true });
  app.view.flush();
  assert.equal(app.calls.length, 1);
  await app.navigate(images.query, { research: images, autoPreview: true }); app.view.flush();
  assert.equal(app.calls[0].signal.aborted, true);
  resolvePage({ page: { html: "<h1>Eski istek</h1>", finalUrl: first } });
  await pending; app.view.flush();
  assert.equal(one(withClass(app.view.tree, "gm-web-image-preview"), node => node.type === "img").props.src, images.images[0].url);
  assert.equal(elements(app.view.tree).filter(node => node.type === "iframe").length, 0);
  assert.equal(elements(app.view.tree).filter(node => node.props.role === "progressbar").length, 0);
});

test("closing a pending search aborts it and a late result cannot open a page", async t => {
  let resolveSearch;
  const app = explorer(t, () => new Promise(resolve => { resolveSearch = resolve; }));
  const pending = app.navigate("webde örnek site ara"); app.view.flush();
  labelled(app.view.tree, "Aramayı kapat").props.onClick(); app.view.flush();
  assert.equal(app.calls[0].signal.aborted, true);
  resolveSearch(research); await pending; app.view.flush();
  assert.equal(app.calls.length, 1);
  assert.equal(elements(app.view.tree).filter(node => node.props["aria-label"] === "Arama sonuçları").length, 0);
  assert.equal(elements(app.view.tree).filter(node => node.type === "iframe").length, 0);
});
