import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

// Dependency-free component runner, adapted from studio-web-preview.test.mjs.
// The actual DotHost, DotPanel, hooks, handlers and API continuations run here.
// Only browser surfaces, the transport API and the Gemini provider are doubles.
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


const noop = () => {};
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};

function panelApp(t, { holdSaves = false, holdSpeech = false } = {}) {
  let token = "member-session-one", clock = 0, nextTimer = 1, panelAlive = true, disposed = false, speechStops = 0;
  const timers = new Map(), calls = [], sessions = [], speeches = [], storage = new Map();
  const events = new EventTarget(), documentEvents = new EventTarget();
  const schedule = (fn, delay, interval = 0) => {
    const id = nextTimer++;
    timers.set(id, { fn, at: clock + Number(delay || 0), interval });
    return id;
  };
  const tick = amount => {
    const until = clock + amount;
    let next, count = 0;
    while ((next = [...timers].filter(([, entry]) => entry.at <= until).sort((a, b) => a[1].at - b[1].at)[0])) {
      assert.ok(count++ < 100, "fake timers must remain bounded");
      const [id, entry] = next;
      clock = entry.at;
      if (entry.interval) entry.at += entry.interval;
      else timers.delete(id);
      entry.fn();
    }
    clock = until;
  };
  class DetailEvent extends Event { constructor(type, options = {}) { super(type); this.detail = options.detail; } }
  const global = {
    URL, URLSearchParams, AbortController, Event, CustomEvent: DetailEvent, console,
    crypto: { randomUUID }, Intl, innerWidth: 1024, innerHeight: 768,
    navigator: { onLine: true, mediaDevices: { getUserMedia: async () => { throw Error("Provider boundary only"); } } },
    WebSocket: class {}, AudioContext: class {}, RTCPeerConnection: class {},
    location: { hash: "#ana", href: "https://example.test/#ana" }, history: { replaceState: noop },
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    dispatchEvent: events.dispatchEvent.bind(events),
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop }),
    setTimeout: (fn, delay) => schedule(fn, delay), clearTimeout: id => timers.delete(id),
    setInterval: (fn, delay) => schedule(fn, delay, delay), clearInterval: id => timers.delete(id),
    requestAnimationFrame: fn => schedule(fn, 16), cancelAnimationFrame: id => timers.delete(id),
    getComputedStyle: () => ({ visibility: "visible" }),
    document: {
      hidden: false, activeElement: null,
      documentElement: { dataset: {}, style: { setProperty: noop, removeProperty: noop } },
      body: { classList: { add: noop, remove: noop } },
      querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
      addEventListener: documentEvents.addEventListener.bind(documentEvents),
      removeEventListener: documentEvents.removeEventListener.bind(documentEvents),
    },
    GitmappDotAudio: {
      getState: () => ({ muted: false, speaking: speeches.some(item => item.pending), thinking: false, listening: false, level: 0 }),
      onChange: () => noop, unlock: () => ({}), cue: noop,
      speak(text) {
        const completion = deferred();
        const entry = { text, pending: true, settled: false, result: null, resolve: completion.resolve };
        entry.promise = completion.promise.then(result => {
          entry.pending = false; entry.settled = true; entry.result = result;
          return result;
        });
        speeches.push(entry);
        if (!holdSpeech) completion.resolve({ ok: true });
        return entry.promise;
      },
      stopSpeaking() {
        speechStops++;
        for (const entry of speeches) if (entry.pending) {
          entry.pending = false;
          entry.resolve({ ok: false, reason: "canceled" });
        }
      },
      stopThinking: noop, startThinking: noop,
    },
    GitmappGeminiLive: {
      createGeminiLiveSession(callbacks) {
        const readiness = deferred();
        const session = {
          callbacks, ready: readiness.promise, closed: false, pendingInput: null, contexts: [], muteCalls: [],
          sendContext(text) { this.contexts.push(text); return !this.closed; },
          sendText() { return !this.closed; },
          setMuted(value) { this.muteCalls.push({ value, closed: this.closed }); return value; },
          receive(text, segment = 0, at = 1700000000000) {
            this.pendingInput = { segment, text, at };
            callbacks.onInputTranscript(text, segment, false, { text, at, finished: false });
          },
          flushTranscripts() {
            const final = this.pendingInput;
            this.pendingInput = null;
            if (final) callbacks.onInputTranscriptFinal(final);
            return !!final;
          },
          close(reason = "") {
            if (this.closed) return;
            this.closed = true;
            this.flushTranscripts();
            callbacks.onClose(reason, {});
          },
        };
        sessions.push(session);
        Promise.resolve().then(() => {
          if (!session.closed) callbacks.onState("ready");
          readiness.resolve();
        });
        return session;
      },
    },
  };
  global.window = global;
  vm.createContext(global);
  for (const name of ["dot-session.js", "dot-aurora.js", "dot.js"]) {
    vm.runInContext(readFileSync(new URL("../spectrum/" + name, import.meta.url), "utf8"), global, { filename: "spectrum/" + name });
  }
  const api = async (method, path, body, signal) => {
    const call = { method, path, body: body ? JSON.parse(JSON.stringify(body)) : body, signal, token };
    calls.push(call);
    if (method === "GET" && path.startsWith("/api/dot/state")) return {
      messages: [], work: null, voice: true, tts: false,
      voiceProviders: { geminiLive: true, openaiRealtime: false },
      reminders: [], myApps: [], recommendedSkills: [],
    };
    if (method === "GET" && path.startsWith("/api/dot/context")) return { context: { capabilities: {} } };
    if (method === "POST" && path === "/api/dot/live-token") return { wsUrl: "wss://example.test/live" };
    if (method === "POST" && path === "/api/dot/messages") {
      if (!holdSaves) return { ...body };
      const pending = deferred();
      call.pending = pending;
      const abort = () => pending.reject(Object.assign(new Error("Aborted"), { name: "AbortError" }));
      signal?.addEventListener("abort", abort, { once: true });
      try { return await pending.promise; }
      finally { signal?.removeEventListener("abort", abort); }
    }
    throw Error("Unexpected API: " + method + " " + path);
  };
  const { React, mount } = hookRuntime();
  const { DotHost } = global.GitmappDot({ React, html: virtualHtml, Icon: noop, api, Questions: noop,
    device: { notifySupported: () => false }, getToken: () => token });
  const hostProps = {
    user: { id: "member-one" }, isAdmin: false, activeView: "ana", geminiLiveReady: true,
    studio: { current: () => null, describe: () => ({ view: hostProps.activeView, studioOpen: false }) },
    openCall: noop,
  };
  const host = mount(DotHost, hostProps);
  events.dispatchEvent(new DetailEvent("gm:dot-open"));
  host.flush();
  const child = one(host.tree, node => typeof node.type === "function" && node.type.name === "DotPanel");
  const panelProps = { ...child.props };
  const view = mount(child.type, panelProps);
  function sync() {
    for (let i = 0; i < 20; i++) {
      host.flush();
      if (panelAlive) {
        const child = one(host.tree, node => typeof node.type === "function" && node.type.name === "DotPanel");
        Object.assign(panelProps, child.props);
        view.dirty = true;
        view.flush();
      }
      if (!host.dirty && (!panelAlive || !view.dirty)) return;
    }
    throw Error("Host and panel must settle");
  }
  async function settle() {
    for (let i = 0; i < 16; i++) { await Promise.resolve(); sync(); }
  }
  function unmount() { if (panelAlive) { panelAlive = false; view.unmount(); } }
  function dispose() {
    if (disposed) return;
    disposed = true; unmount(); host.unmount(); timers.clear();
  }
  t.after(dispose);
  const writes = () => calls.filter(call => call.method === "POST" && call.path === "/api/dot/messages");
  return {
    calls, sessions, speeches, view, global, tick, settle, unmount, writes,
    get speechStops() { return speechStops; },
    setToken(value) { token = value; },
    async start() {
      await settle();
      const control = labelled(view.tree, "Görüşmeyi başlat");
      assert.equal(control.props.disabled, false);
      control.props.onClick();
      await settle();
      assert.ok(sessions.length, "actual start handler must create a provider session");
      return sessions.at(-1);
    },
    async stop() { labelled(view.tree, "Görüşmeyi bitir").props.onClick(); await settle(); },
    async setView(value) { hostProps.activeView = value; host.dirty = true; await settle(); },
  };
}

test("DotPanel persists a finalized input once, including a repeated provider final", async t => {
  const app = panelApp(t), session = await app.start();
  session.callbacks.onInputTranscript("Geçici tahmin", 0, true, { text: "Geçici tahmin", at: 1700000000000, finished: false });
  session.receive("Becerileri aç", 0, 1700000000001);
  await app.settle();
  assert.equal(app.writes().length, 0, "preview and authoritative partials must not create immutable DB rows");
  session.flushTranscripts();
  session.callbacks.onInputTranscriptFinal({ segment: 0, text: "Becerileri aç", at: 1700000000001 });
  await app.settle();
  assert.equal(app.writes().length, 1);
  assert.equal(app.writes()[0].body.text, "Becerileri aç");
  assert.equal(app.writes()[0].body.at, 1700000000001);
  assert.equal(app.writes()[0].body.channel, "voice");
  assert.equal(app.writes()[0].body.role, "user");
  assert.match(app.writes()[0].body.id, /^gl-in-[a-f0-9-]+-0$/);
  assert.match(content(app.view.tree), /Becerileri aç/);
  assert.doesNotMatch(content(app.view.tree), /Geçici tahmin/);
  await app.stop();
  assert.equal(app.writes().length, 1, "stop and provider close must not persist the same final twice");
});

test("DotPanel stop flushes received input before releasing the session and fences stale callbacks", async t => {
  const app = panelApp(t), old = await app.start();
  old.receive("Kapanırken korunan söz");
  await app.stop();
  assert.equal(old.closed, true);
  assert.equal(app.writes().length, 1, "the real stop handler must flush while the old session still owns its callback");
  assert.equal(app.writes()[0].body.text, "Kapanırken korunan söz");
  const current = await app.start();
  old.callbacks.onInputTranscriptFinal({ segment: 9, text: "Eski oturumun geç kaydı", at: Date.now() });
  old.callbacks.onInputTranscript("Geç önizleme", 9, true, { text: "Geç önizleme", at: Date.now(), finished: false });
  old.callbacks.onState("blocked");
  await app.settle();
  assert.notEqual(current, old);
  assert.equal(app.writes().length, 1);
  assert.doesNotMatch(content(app.view.tree), /Eski oturumun geç kaydı|Geç önizleme/);
  assert.ok(labelled(app.view.tree, "Görüşmeyi duraklat"));
});

test("DotPanel removes a preview-only input when the provider finishes with no authoritative text", async t => {
  const app = panelApp(t), session = await app.start();
  session.callbacks.onInputTranscript("Yanlış tahmin", 0, true, { text: "Yanlış tahmin", at: Date.now(), finished: false });
  await app.settle();
  assert.match(content(app.view.tree), /Yanlış tahmin/);
  session.callbacks.onInputTranscript("", 0, false, { text: "", at: Date.now(), finished: true });
  await app.settle();
  assert.doesNotMatch(content(app.view.tree), /Yanlış tahmin/);
  assert.equal(app.writes().length, 0);
});

test("DotPanel unmount finalizes received input and its bounded save survives the panel lifetime abort", async t => {
  const app = panelApp(t, { holdSaves: true }), session = await app.start();
  session.receive("Panel kapansa da kayıt tamamlanır");
  const lifetimeSignal = app.calls.find(call => call.path.startsWith("/api/dot/state")).signal;
  app.unmount();
  assert.equal(app.writes().length, 1);
  const save = app.writes()[0];
  assert.equal(lifetimeSignal.aborted, true);
  assert.notEqual(save.signal, lifetimeSignal);
  assert.equal(save.signal.aborted, false);
  app.tick(7999);
  assert.equal(save.signal.aborted, false);
  app.tick(1);
  assert.equal(save.signal.aborted, true, "detached persistence must have its own bounded deadline");
  await app.settle();
});

test("DotPanel ignores an old history-save rejection after a new call starts", async t => {
  const app = panelApp(t, { holdSaves: true }), old = await app.start();
  old.receive("İlk oturum");
  old.flushTranscripts();
  const save = app.writes()[0];
  await app.stop();
  await app.start();
  save.pending.reject(new Error("Old save must not become the new call error"));
  await app.settle();
  assert.doesNotMatch(content(app.view.tree), /Old save must not become|Sohbet geçmişi kaydedilemedi/);
  assert.ok(labelled(app.view.tree, "Görüşmeyi duraklat"));
});

test("DotPanel does not persist a previous account transcript after the token changes", async t => {
  for (const closeBy of ["stop", "unmount"]) {
    const app = panelApp(t), old = await app.start();
    old.receive("Önceki hesaba ait konuşma");
    app.setToken("different-account-session");
    if (closeBy === "stop") await app.stop();
    else app.unmount();
    old.callbacks.onInputTranscriptFinal({ segment: 0, text: "Önceki hesaba ait konuşma", at: Date.now() });
    await app.settle();
    assert.equal(app.writes().length, 0, closeBy + " must not save under another account token");
  }
});

test("DotPanel sends changed page context to the session queue once per actual change", async t => {
  const app = panelApp(t), session = await app.start();
  const initial = session.contexts.length;
  await app.setView("beceriler");
  assert.equal(session.contexts.length, initial + 1);
  assert.match(session.contexts.at(-1), /"view":"beceriler"/);
  await app.setView("beceriler");
  assert.equal(session.contexts.length, initial + 1);
  await app.setView("ana");
  assert.equal(session.contexts.length, initial + 2);
  assert.match(session.contexts.at(-1), /"view":"ana"/);
});

test("DotPanel provider close cancels pending fallback speech without unmuting the closed mic or affecting a new call", async t => {
  const app = panelApp(t, { holdSpeech: true }), old = await app.start();
  old.callbacks.onTurnComplete({ turn: 0, hadAudio: false, text: "İlk çağrının sesli yanıtı" });
  await app.settle();
  const oldSpeech = app.speeches.at(-1);
  assert.equal(oldSpeech.text, "İlk çağrının sesli yanıtı");
  assert.equal(oldSpeech.pending, true);
  assert.equal(oldSpeech.settled, false);
  assert.deepEqual(old.muteCalls, [{ value: true, closed: false }]);
  const beforeClose = app.speechStops;
  old.close("Ses bağlantısı kendiliğinden kapandı.");
  await app.settle();
  assert.equal(app.speechStops, beforeClose + 1);
  assert.equal(oldSpeech.pending, false);
  assert.equal(oldSpeech.settled, true);
  assert.deepEqual(await oldSpeech.promise, { ok: false, reason: "canceled" });
  assert.deepEqual(old.muteCalls, [{ value: true, closed: false }], "the canceled speech continuation must not unmute a closed microphone");
  assert.ok(labelled(app.view.tree, "Görüşmeyi başlat"));

  const current = await app.start();
  current.callbacks.onTurnComplete({ turn: 0, hadAudio: false, text: "Yeni çağrı konuşmayı sürdürüyor" });
  await app.settle();
  const currentSpeech = app.speeches.at(-1), stops = app.speechStops, speechCount = app.speeches.length;
  assert.equal(currentSpeech.pending, true);
  old.callbacks.onClose("Eski oturumdan gecikmiş kapanış", {});
  old.callbacks.onTurnComplete({ turn: 1, hadAudio: false, text: "Eski oturumun gecikmiş yanıtı" });
  await app.settle();
  assert.equal(app.speechStops, stops, "stale close must not stop the new call's output");
  assert.equal(app.speeches.length, speechCount, "stale turn completion must not start a new output");
  assert.equal(currentSpeech.pending, true);
  assert.deepEqual(current.muteCalls, [{ value: true, closed: false }]);
});
