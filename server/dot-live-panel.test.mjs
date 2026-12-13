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

function panelApp(t, { holdSaves = false, holdSpeech = false, providers = { geminiLive: true, openaiRealtime: false },
  deviceVoice = false, quota = null, voiceSettings = null, tts = false, apiOverride = null, geminiError = null, holdGeminiReady = false, holdPeerReady = false, microphoneError = null, microphoneResult = null } = {}) {
  let token = "member-session-one", clock = 0, nextTimer = 1, panelAlive = true, disposed = false, speechStops = 0;
  const timers = new Map(), calls = [], sessions = [], peers = [], streams = [], recognizers = [], speeches = [], storage = new Map();
  const events = new EventTarget(), documentEvents = new EventTarget();
  const schedule = (fn, delay, interval = 0) => {
    const id = nextTimer++;
    timers.set(id, { fn, at: clock + Number(delay || 0), interval });
    return id;
  };
  class Peer {
    constructor() { this.connectionState = "new"; this.closed = false; peers.push(this); }
    addTrack() {}
    createDataChannel() { return this.channel = { readyState: "connecting", send: noop, close() { this.readyState = "closed"; } }; }
    async createOffer() { return { type: "offer", sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n" }; }
    async setLocalDescription(description) { this.localDescription = description; }
    async setRemoteDescription(description) { this.remoteDescription = description; if (!holdPeerReady) this.open(); }
    open() { if (this.closed) return; this.connectionState = "connected"; this.channel.readyState = "open"; this.channel.onopen?.(); }
    close() { this.closed = true; this.connectionState = "closed"; }
  }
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
    navigator: { onLine: true, mediaDevices: { getUserMedia: async () => {
      if (microphoneError) throw microphoneError;
      if (microphoneResult) return await microphoneResult;
      const track = { enabled: true, stopped: false, stop() { this.stopped = true; } };
      const stream = { getAudioTracks: () => [track], getTracks: () => [track] };
      streams.push(stream); return stream;
    } } },
    WebSocket: class {}, AudioContext: class {}, RTCPeerConnection: Peer,
    ...(deviceVoice ? { SpeechRecognition: class {} } : {}),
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
      speak(text, options = {}) {
        const completion = deferred();
        const entry = { text, options, pending: true, settled: false, result: null, resolve: completion.resolve };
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
      createRecognizer(callbacks) {
        const recognizer = { supported: deviceVoice, active: false,
          start() { this.active = true; callbacks.onState?.(true); return true; },
          abort() { this.active = false; callbacks.onState?.(false); }
        };
        recognizers.push(recognizer); return recognizer;
      },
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
          close(reason = "", meta = {}) {
            if (this.closed) return;
            this.closed = true;
            this.flushTranscripts();
            readiness.reject(Object.assign(new Error(reason || "Closed"), { name: reason ? "LiveSessionError" : "AbortError" }));
            callbacks.onClose(reason, meta);
          },
        };
        sessions.push(session);
        Promise.resolve().then(() => {
          if (geminiError) { readiness.reject(geminiError); session.close(geminiError.message); return; }
          if (holdGeminiReady) return;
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
      messages: [], work: null, voice: true, tts,
      voiceProviders: providers, voiceQuota: quota, ...(voiceSettings ? { voiceSettings } : {}),
      reminders: [], myApps: [], recommendedSkills: [],
    };
    if (method === "GET" && path.startsWith("/api/dot/context")) return { context: { capabilities: {} } };
    if (apiOverride) {
      const replacement = await apiOverride(call);
      if (replacement !== undefined) return replacement;
    }
    if (method === "POST" && path === "/api/dot/live-token") return { wsUrl: "wss://example.test/live" };
    if (method === "POST" && path === "/api/dot/voice") return { sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n", provider: "openai-realtime", model: "fixture-realtime" };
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
    calls, sessions, peers, streams, recognizers, speeches, view, global, tick, settle, unmount, writes,
    get speechStops() { return speechStops; },
    setToken(value) { token = value; },
    async pressStart() {
      await settle();
      const control = labelled(view.tree, "Görüşmeyi başlat");
      assert.equal(control.props.disabled, false);
      control.props.onClick(); await settle();
    },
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
  const app = panelApp(t, { holdSpeech: true, tts: true }), old = await app.start();
  old.callbacks.onTurnComplete({ turn: 0, hadAudio: false, text: "İlk çağrının sesli yanıtı" });
  await app.settle();
  const oldSpeech = app.speeches.at(-1);
  assert.equal(oldSpeech.text, "İlk çağrının sesli yanıtı");
  assert.equal(oldSpeech.options.cloudOnly, true, "fallback speech uses only the cloud voice");
  assert.equal(oldSpeech.options.voice, "nova");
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

const bothProviders = { geminiLive: true, openaiRealtime: true };
const voiceRequests = app => app.calls.filter(call => /\/dot\/(?:live-token|voice)$/.test(call.path));
const exhaustedQuota = { limit: 40, used: 40, reserved: 0, remaining: 0, blocked: true, resetAt: "2099-01-01T00:00:00.000Z", retryAfter: 3600 };

test("DotPanel ends a shared daily limit once and never falls back to the device voice", async t => {
  const app = panelApp(t, { providers: bothProviders, deviceVoice: true, apiOverride: call => {
    if (call.path.endsWith("/live-token")) throw Object.assign(new Error("Bugünkü Dot ses oturumu sınırına ulaştın"), {
      status: 429, code: "voice_daily_limit", scope: "voice", retryable: false, voiceQuota: exhaustedQuota
    });
  } });
  await app.pressStart();
  assert.equal(voiceRequests(app).length, 1, "a shared quota must never be charged again through fallback");
  assert.equal(app.sessions.length, 0);
  assert.equal(app.peers.length, 0);
  assert.equal(app.recognizers.length, 0, "device speech must not silently bypass a cloud voice limit");
  assert.equal(withClass(app.view.tree, "gm-dot").props["data-voice"], "closed");
  assert.equal(labelled(app.view.tree, "Görüşmeyi başlat").props.disabled, true);
  assert.ok(buttonText(app.view.tree, "Yazarak devam et"));
  assert.doesNotMatch(content(app.view.tree), /standart sesli|geçiliyor|bağlanıyor|Cihazın sesli/);
});

test("DotPanel treats application auth, shared rate and session limits as terminal without fallback", async t => {
  for (const failure of [
    { status: 401 }, { status: 403 }, { status: 429 },
    { status: 429, code: "voice_rate_limited", scope: "voice", retryable: true, retryAfter: 30 },
    { status: 429, code: "voice_session_limit", scope: "voice", retryable: false },
    { status: 409, code: "voice_session_expired", scope: "voice", retryable: false }
  ]) {
    const app = panelApp(t, { providers: bothProviders, deviceVoice: true, apiOverride: call => {
      if (call.path.endsWith("/live-token")) throw Object.assign(new Error("Bu ses oturumu sonlandı."), failure);
    } });
    await app.pressStart();
    assert.equal(voiceRequests(app).length, 1, JSON.stringify(failure));
    assert.equal(app.peers.length + app.recognizers.length, 0);
    assert.equal(withClass(app.view.tree, "gm-dot").props["data-voice"], "closed");
    assert.ok(buttonText(app.view.tree, "Yazarak devam et"));
    if (failure.code?.startsWith("voice_session_")) {
      assert.equal(labelled(app.view.tree, "Görüşmeyi başlat").props.disabled, false, "a session limit must permit a new explicit session");
      const oldId = voiceRequests(app)[0].body.voiceSessionId;
      await app.pressStart();
      assert.notEqual(voiceRequests(app)[1].body.voiceSessionId, oldId);
    }
  }
});

test("DotPanel never changes providers to retry denied, missing or timed-out microphone permission", async t => {
  for (const name of ["NotAllowedError", "NotFoundError", "MicrophoneTimeoutError"]) {
    const app = panelApp(t, { providers: bothProviders, deviceVoice: true,
      geminiError: Object.assign(new Error("Mikrofon iznini kontrol edip tekrar dene."), { name }) });
    await app.pressStart();
    assert.equal(voiceRequests(app).length, 1, name);
    assert.equal(app.sessions.length, 1);
    assert.equal(app.sessions[0].closed, true);
    assert.equal(app.peers.length + app.recognizers.length, 0);
    assert.ok(buttonText(app.view.tree, "Yazarak devam et"));
    assert.equal(withClass(app.view.tree, "gm-dot").props["data-voice-provider"], undefined);
  }
});

test("DotPanel Auto fallback and reconnect reuse the charged session with distinct renewal ids and truthful readiness", async t => {
  const app = panelApp(t, { providers: bothProviders, deviceVoice: true, holdPeerReady: true, apiOverride: call => {
    if (call.path.endsWith("/live-token")) throw Object.assign(new Error("Gemini Live geçici olarak kullanılamıyor."), {
      status: 503, code: "voice_provider_auth", scope: "provider", retryable: false
    });
    if (call.path.endsWith("/voice")) return { sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n", model: "gpt-realtime-actual", voiceQuota: exhaustedQuota };
  } });
  await app.pressStart();
  assert.equal(voiceRequests(app).length, 2);
  const [gemini, openai] = voiceRequests(app);
  assert.match(gemini.body.voiceSessionId, /^[a-f0-9-]{36}$/);
  assert.equal(openai.body.voiceSessionId, gemini.body.voiceSessionId);
  assert.notEqual(openai.body.renewalId, gemini.body.renewalId);
  assert.equal(withClass(app.view.tree, "gm-dot").props["data-voice-provider"], undefined, "SDP alone is not a ready provider");
  assert.equal(withClass(app.view.tree, "gm-dot").props["data-voice-model"], undefined, "do not show a model before the transport is ready");
  assert.match(content(withClass(app.view.tree, "gm-dot-provider-status")), /ChatGPT Realtime bağlanıyor/);
  app.peers[0].open(); await app.settle();
  assert.equal(withClass(app.view.tree, "gm-dot").props["data-voice-provider"], "openai");
  assert.equal(withClass(app.view.tree, "gm-dot").props["data-voice-model"], "gpt-realtime-actual");
  assert.match(content(withClass(app.view.tree, "gm-dot-provider-status")), /ChatGPT Realtime · gpt-realtime-actual/);
  assert.doesNotMatch(content(app.view.tree), /açılamadı|bağlanıyor|geçiliyor/);
  assert.equal(app.recognizers.length, 0);
  app.peers[0].connectionState = "failed";
  app.peers[0].onconnectionstatechange();
  app.tick(1200); await app.settle();
  const renewed = voiceRequests(app).at(-1);
  assert.equal(voiceRequests(app).length, 3);
  assert.equal(renewed.body.voiceSessionId, gemini.body.voiceSessionId, "the last available daily session can still renew");
  assert.equal(new Set(voiceRequests(app).map(call => call.body.renewalId)).size, 3);
  app.peers[1].open(); await app.settle();
  assert.equal(withClass(app.view.tree, "gm-dot").props["data-voice-provider"], "openai");
});

test("DotPanel uses the admin-configured provider and never replaces it when automatic fallback is off", async t => {
  for (const choice of ["gemini", "openai"]) {
    const app = panelApp(t, { providers: bothProviders, deviceVoice: true, voiceSettings: { primary: choice, autoFallback: false, gender: "female" }, apiOverride: call => {
      if (/\/(?:live-token|voice)$/.test(call.path)) throw Object.assign(new Error("Sağlayıcı şu an kullanılamıyor."), {
        status: 503, code: "voice_provider_unavailable", scope: "provider", retryable: true
      });
    } });
    await app.pressStart();
    assert.equal(voiceRequests(app).length, 1);
    assert.ok(voiceRequests(app)[0].path.endsWith(choice === "gemini" ? "/live-token" : "/voice"));
    assert.equal(app.recognizers.length, 0);
    assert.ok(app.streams.every(stream => stream.getTracks().every(track => track.stopped)), "failed OpenAI setup releases its microphone");
  }
});

test("DotPanel shows no provider selector or device voice option; the admin setting is only described", async t => {
  const app = panelApp(t, { providers: bothProviders, deviceVoice: true, voiceSettings: { primary: "gemini", autoFallback: true, gender: "male" } });
  await app.settle();
  assert.equal(elements(app.view.tree).filter(node => node.type === "select" || node.props["aria-label"] === "Ses bağlantısı").length, 0);
  assert.doesNotMatch(content(app.view.tree), /Cihazın sesli|Otomatik|kullanılamıyor/);
  assert.match(content(withClass(app.view.tree, "gm-dot-provider-status")), /Gemini Live · Erkek ses · gerekirse ChatGPT Realtime/);
  assert.equal(app.speeches.length, 0, "opening the panel must not speak with the device voice");
  const noTts = panelApp(t), call = await noTts.start();
  call.callbacks.onTurnComplete({ turn: 0, hadAudio: false, text: "Metin yanıtı" });
  await noTts.settle();
  assert.equal(noTts.speeches.length, 0, "without cloud TTS a text-only turn is never read by the device voice");
  const openaiFirst = panelApp(t, { providers: bothProviders, voiceSettings: { primary: "openai", autoFallback: false, gender: "female" } });
  await openaiFirst.settle();
  assert.match(content(withClass(openaiFirst.view.tree, "gm-dot-provider-status")), /^ChatGPT Realtime · Kadın ses$/);
});

test("DotPanel ChatGPT primary falls back to Gemini once when automatic fallback is on", async t => {
  const app = panelApp(t, { providers: bothProviders, voiceSettings: { primary: "openai", autoFallback: true, gender: "female" }, apiOverride: call => {
    if (call.path.endsWith("/voice")) throw Object.assign(new Error("OpenAI geçici olarak yanıt vermiyor."), {
      status: 503, code: "voice_provider_unavailable", scope: "provider", retryable: true
    });
  } });
  await app.pressStart();
  const requests = voiceRequests(app);
  assert.deepEqual(requests.map(call => call.path), ["/api/dot/voice", "/api/dot/live-token"]);
  assert.equal(requests[1].body.voiceSessionId, requests[0].body.voiceSessionId);
  assert.equal(withClass(app.view.tree, "gm-dot").props["data-voice-provider"], "gemini");
});

test("DotPanel retries a Gemini setup rejection with a minimal setup, then the next Live model, then ChatGPT", async t => {
  const app = panelApp(t, { providers: bothProviders, holdPeerReady: true,
    geminiError: Object.assign(new Error("Gemini Live oturumu başlatmadı (1007: Invalid argument)."), { name: "LiveSetupError", code: "voice_provider_setup", scope: "provider", retryable: true }),
    apiOverride: call => {
      if (call.path.endsWith("/live-token")) return { wsUrl: "wss://example.test/live", model: "gemini-4-live" };
    } });
  await app.pressStart();
  app.tick(250); await app.settle();
  app.tick(250); await app.settle();
  const requests = voiceRequests(app);
  assert.deepEqual(requests.map(call => call.path), ["/api/dot/live-token", "/api/dot/live-token", "/api/dot/live-token", "/api/dot/voice"]);
  assert.equal(requests[0].body.compat, undefined);
  assert.equal(requests[1].body.compat, true);
  assert.equal(requests[1].body.excludeModels, undefined);
  assert.deepEqual(requests[2].body.excludeModels, ["gemini-4-live"]);
  assert.equal(new Set(requests.map(call => call.body.voiceSessionId)).size, 1);
  assert.ok(app.sessions.every(session => session.callbacks.model === "gemini-4-live"), "the socket setup names the token's model");
  app.peers[0].open(); await app.settle();
  assert.equal(withClass(app.view.tree, "gm-dot").props["data-voice-provider"], "openai");
});

test("DotPanel tries each cloud provider once and offers only typing after both fail", async t => {
  const app = panelApp(t, { providers: bothProviders, deviceVoice: true, apiOverride: call => {
    if (/\/(?:live-token|voice)$/.test(call.path)) throw Object.assign(new Error("Sağlayıcı geçici olarak yanıt vermiyor."), {
      status: 503, code: "voice_provider_unavailable", scope: "provider", retryable: true
    });
  } });
  await app.pressStart();
  assert.equal(voiceRequests(app).length, 2);
  assert.equal(app.recognizers.length, 0);
  assert.equal(withClass(app.view.tree, "gm-dot").props["data-voice-provider"], undefined);
  app.tick(60000); await app.settle();
  assert.equal(voiceRequests(app).length, 2);
  assert.equal(app.recognizers.length, 0);
  assert.doesNotMatch(content(app.view.tree), /bağlanıyor|geçiliyor|Cihazın sesli/);
  assert.ok(buttonText(app.view.tree, "Yazarak devam et"));
  const none = panelApp(t, { providers: { geminiLive: false, openaiRealtime: false }, deviceVoice: true });
  await none.settle();
  assert.equal(labelled(none.view.tree, "Görüşmeyi başlat").props.disabled, true, "without a cloud provider the call cannot start on the device voice");
  assert.equal(none.recognizers.length, 0);
});

test("DotPanel stop aborts a pending token request and a late failure cannot fallback or label a new call", async t => {
  const waiting = deferred();
  let first = true;
  const app = panelApp(t, { providers: bothProviders, deviceVoice: true, apiOverride: call => {
    if (call.path.endsWith("/live-token") && first) { first = false; return waiting.promise; }
  } });
  await app.pressStart();
  const old = voiceRequests(app)[0];
  await app.stop();
  assert.equal(old.signal.aborted, true);
  await app.start();
  const current = voiceRequests(app).at(-1);
  assert.notEqual(current.body.voiceSessionId, old.body.voiceSessionId);
  waiting.reject(Object.assign(new Error("Old provider failed"), { status: 503, scope: "provider", retryable: true }));
  await app.settle();
  assert.equal(voiceRequests(app).length, 2);
  assert.equal(app.peers.length + app.recognizers.length, 0);
  assert.equal(withClass(app.view.tree, "gm-dot").props["data-voice-provider"], "gemini");
  assert.doesNotMatch(content(app.view.tree), /Old provider failed/);
});

test("DotPanel Gemini GoAway renews the same session and never reuses an explicitly cleared handle", async t => {
  let modelNumber = 0;
  const app = panelApp(t, { apiOverride: call => {
    if (call.path.endsWith("/live-token")) return { wsUrl: "wss://example.test/live", model: "gemini-actual-" + ++modelNumber };
  } }), old = await app.start();
  assert.equal(withClass(app.view.tree, "gm-dot").props["data-voice-model"], "gemini-actual-1");
  old.callbacks.onResumptionHandle("old-resume");
  old.callbacks.onResumptionHandle("");
  old.close("Oturum yenileniyor.", { goAway: true, handle: "" });
  app.tick(150); await app.settle();
  const requests = voiceRequests(app);
  assert.equal(requests.length, 2);
  assert.equal(requests[1].body.voiceSessionId, requests[0].body.voiceSessionId);
  assert.notEqual(requests[1].body.renewalId, requests[0].body.renewalId);
  assert.equal(requests[1].body.resumptionHandle, "");
  assert.equal(withClass(app.view.tree, "gm-dot").props["data-voice-provider"], "gemini");
  assert.equal(withClass(app.view.tree, "gm-dot").props["data-voice-model"], "gemini-actual-2");
  assert.doesNotMatch(content(app.view.tree), /yenileniyor/);
});

test("DotPanel accepts restored quota metadata after a reservation is released and does not auto-start", async t => {
  for (const recovery of ["remaining", "reset"]) {
    const quota = { ...exhaustedQuota, remaining: 1, used: 39, blocked: false };
    const app = panelApp(t, { providers: bothProviders, quota, apiOverride: call => {
      if (call.path.endsWith("/live-token")) throw Object.assign(new Error("Geçici olarak tüm ses hakları dolu."), {
        status: 429, code: "voice_daily_limit", scope: "voice", voiceQuota: exhaustedQuota
      });
    } });
    await app.pressStart();
    assert.equal(labelled(app.view.tree, "Görüşmeyi başlat").props.disabled, true);
    if (recovery === "reset") Object.assign(quota, { remaining: 0, blocked: true, resetAt: "2000-01-01T00:00:00.000Z" });
    app.tick(8000); await app.settle();
    assert.equal(labelled(app.view.tree, "Görüşmeyi başlat").props.disabled, false, recovery + " must supersede the old quota failure");
    assert.doesNotMatch(content(app.view.tree), /Geçici olarak tüm ses hakları dolu/);
    assert.equal(voiceRequests(app).length, 1, "quota restoration enables only a new explicit start");
  }
});

test("DotPanel reflects a provider failure's refunded quota without treating it as a shared limit", async t => {
  const quota = { ...exhaustedQuota, remaining: 1, blocked: false };
  const app = panelApp(t, { providers: bothProviders, quota, voiceSettings: { primary: "gemini", autoFallback: false }, apiOverride: call => {
    if (call.path.endsWith("/live-token")) throw Object.assign(new Error("Bu sağlayıcının modeli kullanılamıyor."), {
      status: 503, code: "voice_provider_model", scope: "provider", retryable: false,
      voiceQuota: { ...quota, remaining: 13, used: 27 }
    });
  } });
  await app.pressStart();
  assert.equal(voiceRequests(app).length, 1, "fallback off keeps the configured provider");
  assert.match(content(app.view.tree), /13 sesli görüşme hakkın kaldı/);
  assert.equal(labelled(app.view.tree, "Görüşmeyi başlat").props.disabled, false);
});

test("DotPanel microphone timeout closes setup and releases a late permission grant", async t => {
  const pending = deferred(), track = { enabled: true, stopped: false, stop() { this.stopped = true; } };
  const app = panelApp(t, { providers: bothProviders, deviceVoice: true, microphoneResult: pending.promise, voiceSettings: { primary: "openai", autoFallback: false } });
  await app.pressStart();
  app.tick(18000); await app.settle();
  assert.equal(withClass(app.view.tree, "gm-dot").props["data-voice"], "closed");
  assert.match(content(app.view.tree), /Mikrofon zamanında açılamadı/);
  assert.ok(buttonText(app.view.tree, "Yazarak devam et"));
  pending.resolve({ getTracks: () => [track], getAudioTracks: () => [track] }); await app.settle();
  assert.equal(track.stopped, true);
  assert.equal(voiceRequests(app).length, 0, "late permission must not create a token or SDP request");
  assert.equal(app.recognizers.length, 0);
});

test("DotPanel account change during pending microphone permission closes without using the new account", async t => {
  const pending = deferred(), track = { enabled: true, stopped: false, stop() { this.stopped = true; } };
  const app = panelApp(t, { providers: bothProviders, microphoneResult: pending.promise, voiceSettings: { primary: "openai", autoFallback: false } });
  await app.pressStart();
  app.setToken("another-account");
  pending.resolve({ getTracks: () => [track], getAudioTracks: () => [track] }); await app.settle();
  assert.equal(track.stopped, true);
  assert.equal(voiceRequests(app).length, 0);
  assert.equal(withClass(app.view.tree, "gm-dot").props["data-voice"], "closed");
});

test("DotPanel GoAway before readiness renews once without racing an automatic provider fallback", async t => {
  const app = panelApp(t, { providers: bothProviders, holdGeminiReady: true });
  await app.pressStart();
  app.sessions[0].close("Oturum yenileniyor.", { goAway: true, handle: "" });
  await app.settle();
  app.tick(150); await app.settle();
  assert.equal(voiceRequests(app).length, 2);
  assert.ok(voiceRequests(app).every(call => call.path.endsWith("/live-token")));
  assert.equal(voiceRequests(app)[0].body.voiceSessionId, voiceRequests(app)[1].body.voiceSessionId);
  assert.equal(app.peers.length, 0);
  assert.equal(withClass(app.view.tree, "gm-dot").props["data-voice-provider"], undefined);
});

test("DotPanel resumes the same billed session even after using the last daily right, while Stop starts a new one", async t => {
  const quota = { ...exhaustedQuota, remaining: 1, used: 39, blocked: false };
  const app = panelApp(t, { quota, apiOverride: call => {
    if (call.path.endsWith("/live-token")) return { wsUrl: "wss://example.test/live", voiceQuota: exhaustedQuota };
  } });
  const old = await app.start(), first = voiceRequests(app)[0];
  labelled(app.view.tree, "Görüşmeyi duraklat").props.onClick(); await app.settle();
  assert.equal(old.closed, true);
  const resume = labelled(app.view.tree, "Görüşmeye devam et");
  assert.equal(resume.props.disabled, false, "the last billed session may resume even with remaining=0");
  assert.equal(elements(app.view.tree).filter(node => String(node.props.class || "").split(/\s+/).includes("gm-dot-voice-issue")).length, 0);
  resume.props.onClick(); await app.settle();
  const renewed = voiceRequests(app)[1];
  assert.equal(renewed.body.voiceSessionId, first.body.voiceSessionId);
  assert.notEqual(renewed.body.renewalId, first.body.renewalId);
  old.callbacks.onClose("Eski duraklatılmış oturum", {}); await app.settle();
  assert.equal(withClass(app.view.tree, "gm-dot").props["data-voice-provider"], "gemini");
  await app.stop();
  assert.equal(labelled(app.view.tree, "Görüşmeyi başlat").props.disabled, true, "a genuinely new call still needs a daily right");
  app.tick(8000); await app.settle();
  await app.start();
  assert.notEqual(voiceRequests(app)[2].body.voiceSessionId, first.body.voiceSessionId, "Stop discards the paused identity");
});

test("DotPanel paused session identity never crosses an account token change", async t => {
  const app = panelApp(t);
  await app.start();
  const previous = voiceRequests(app)[0];
  labelled(app.view.tree, "Görüşmeyi duraklat").props.onClick(); await app.settle();
  app.setToken("new-account-token");
  labelled(app.view.tree, "Görüşmeye devam et").props.onClick(); await app.settle();
  const current = voiceRequests(app)[1];
  assert.notEqual(current.body.voiceSessionId, previous.body.voiceSessionId);
  assert.equal(current.token, "new-account-token");
});
