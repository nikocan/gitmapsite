import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

// Dependency-free component runner, adapted from studio-web-preview.test.mjs.
// The actual DotHost, DotPanel, hooks, handlers and API continuations run here.
// Only browser surfaces and the authenticated SDP API are doubles.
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
    Fragment: "fragment",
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

function panelApp(t, { adminMode = false, multiVoice = true, holdSaves = false, holdSpeech = false, providers = { geminiLive: true },
  deviceVoice = false, quota = null, apiOverride = null, geminiError = null, holdGeminiReady = false, holdPeerReady = false, microphoneError = null, microphoneResult = null, bridge = null } = {}) {
  let token = "member-session-one", clock = 0, nextTimer = 1, panelAlive = true, disposed = false, speechStops = 0;
  const timers = new Map(), calls = [], sessions = [], streams = [], recognizers = [], speeches = [], storage = new Map();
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
    navigator: { onLine: true, mediaDevices: { getUserMedia: async () => {
      if (microphoneError) throw microphoneError;
      if (microphoneResult) return await microphoneResult;
      const track = { enabled: true, stopped: false, stop() { this.stopped = true; } };
      const stream = { getAudioTracks: () => [track], getTracks: () => [track] };
      streams.push(stream); return stream;
    } } },
    WebSocket: class {}, AudioContext: class {},
    GitmappLiveVoice: {
      createSession(opts) {
        const ac = new AbortController();
        const session = {
          opts, closed: false, muted: false, sent: [], historyItems: [],
          setMuted(next) { this.muted = !!next; },
          flushTranscripts() {},
          sendContext(text) { if (!this.closed) this.sent.push({ type: "message", text }); },
          announce(text) { if (!this.closed) this.sent.push({ type: "announce", text }); },
          emitInputFinal(text) { opts.onInputTranscriptFinal?.(text); },
          emitOutputDelta(text) { opts.onOutputTranscript?.(text, { text }); },
          emitTurnComplete(text) { opts.onTurnComplete?.({ text, interrupted: false }); },
          async emitToolCall(name, args, callId = "tool-one") {
            const output = await opts.onToolCall?.({
              name, call_id: callId, id: callId,
              args, arguments: JSON.stringify(args)
            });
            this.sent.push({ item: { type: "function_call_output", call_id: callId, output: JSON.stringify(output) } });
            return output;
          },
          emitClose() {
            if (this.closed) return;
            this.closed = true;
            ac.abort();
            this.stream?.getTracks?.().forEach(track => track.stop?.());
            opts.onClose?.();
          },
          close() {
            if (this.closed) return;
            this.closed = true;
            ac.abort();
            this.stream?.getTracks?.().forEach(track => track.stop?.());
          },
        };
        session.ready = (async () => {
          const micTimer = global.setTimeout(() => session.emitClose(), 30000);
          let mic = null;
          try {
            mic = await global.navigator.mediaDevices.getUserMedia({ audio: true });
          } finally {
            global.clearTimeout(micTimer);
          }
          if (session.closed) { mic?.getTracks?.().forEach(track => track.stop?.()); return session; }
          session.stream = mic;
          const answer = await opts.connect({ signal: ac.signal });
          if (session.closed) { mic?.getTracks?.().forEach(track => track.stop?.()); return session; }
          if (!answer || answer.provider !== "gemini-live" || typeof answer.wsUrl !== "string" || !answer.wsUrl) {
            throw new Error("Antigravity canlı ses oturumu başlatılamadı.");
          }
          if (geminiError || holdGeminiReady) await deferred().promise;
          if (!holdPeerReady) {
            session.answer = answer;
            session.historyItems = typeof opts.history === "function" ? opts.history() : [];
            opts.onState?.("ready");
          }
          return session;
        })().catch(error => {
          session.closed = true;
          session.stream?.getTracks?.().forEach(track => track.stop?.());
          opts.onError?.(error);
          throw error;
        });
        sessions.push(session);
        return session;
      }
    },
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
      createRecognizer(callbacks) {
        const recognizer = { supported: deviceVoice, active: false,
          start() { this.active = true; callbacks.onState?.(true); return true; },
          abort() { this.active = false; callbacks.onState?.(false); }
        };
        recognizers.push(recognizer); return recognizer;
      },
    },
  };
  global.window = global;
  if (bridge) global.__gmConversation = bridge;
  vm.createContext(global);
  for (const name of ["source-cards.js", "dot-session.js", "dot-aurora.js", "dot.js"]) {
    vm.runInContext(readFileSync(new URL("../spectrum/" + name, import.meta.url), "utf8"), global, { filename: "spectrum/" + name });
  }
  const api = async (method, path, body, signal) => {
    const call = { method, path, body: body ? JSON.parse(JSON.stringify(body)) : body, signal, token };
    calls.push(call);
    if (method === "GET" && path === "/api/agent/projects") return { projects: [] };
    if (adminMode && path.startsWith("/api/admin/dot/")) path = path.replace("/admin/dot/", "/dot/");
    if (method === "GET" && path.startsWith("/api/dot/state")) return {
      messages: [], work: null, voice: !!(providers?.geminiLive ?? providers?.openaiRealtime), tts: false,
      voiceProviders: providers, voiceQuota: quota,
      reminders: [], myApps: [], recommendedSkills: [],
    };
    if (method === "GET" && path.startsWith("/api/dot/context")) return { context: { capabilities: {} } };
    if (apiOverride) {
      const replacement = await apiOverride(call);
      if (replacement !== undefined) return replacement;
    }
    if (method === "POST" && path === "/api/dot/voice") return {
      provider: "gemini-live", token: "auth_tokens/fixture", wsUrl: "wss://generativelanguage.googleapis.com/ws/fixture", model: "gemini-4-live", voice: "Aoede"
    };
    if (method === "POST" && path === "/api/dot/messages") {
      if (!holdSaves) return { ...body };
      const pending = deferred();
      call.pending = pending;
      const abort = () => pending.reject(Object.assign(new Error("Aborted"), { name: "AbortError" }));
      signal?.addEventListener("abort", abort, { once: true });
      try { return await pending.promise; }
      finally { signal?.removeEventListener("abort", abort); }
    }
    if (method === "GET" && path === "/api/dot/approvals") return { items: [] };
    throw Error("Unexpected API: " + method + " " + path);
  };
  const { React, mount } = hookRuntime();
  const { DotHost } = global.GitmappDot({ multiVoice, React, html: virtualHtml, Icon: noop, api, Questions: noop,
    device: { notifySupported: () => false }, getToken: () => token });
  const hostProps = {
    user: { id: "member-one" }, isAdmin: adminMode, activeView: "ana", geminiLiveReady: true,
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
    calls, sessions, streams, recognizers, speeches, view, global, tick, settle, unmount, writes,
    get speechStops() { return speechStops; },
    setToken(value) { token = value; },
    async choose(value) { await settle(); labelled(view.tree, "Ses bağlantısı").props.onChange({ target: { value } }); await settle(); },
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
      assert.ok(sessions.length, "actual start handler must create a GitmappLiveVoice session");
      return sessions.at(-1);
    },
    async stop() { labelled(view.tree, "Görüşmeyi bitir").props.onClick(); await settle(); },
    async setView(value) { hostProps.activeView = value; host.dirty = true; await settle(); },
  };
}

const voiceRequests = app => app.calls.filter(call => call.method === "POST" && /\/(voice|live-token)$/.test(call.path));
const voiceState = app => withClass(app.view.tree, "gm-dot").props["data-voice"];
const exhaustedQuota = { limit: 40, used: 40, reserved: 0, remaining: 0, blocked: true, retryAfter: 3600, resetAt: new Date(Date.now() + 60 * 60 * 1000).toISOString() };
const bridgeFixture = () => {
  const messages = [{ role: "user", content: "Yazı ile başlayan proje" }, { role: "assistant", content: "Aynı proje üzerinde devam edelim" }], turns = [], texts = [];
  const bridge = { scope: '["account-one","project-one","chat-one"]', provider: "gemini", busy: false,
    getMessages: () => messages, getContext: () => ({ provider: bridge.provider, model: "gemini-2.5-pro", conversationScope: bridge.scope }),
    appendVoiceTurn(turn) { if (turn.scope !== bridge.scope || turns.some(item => item.id === turn.id)) return false; turns.push(turn); messages.push({ ...turn, voiceTurnId: turn.id }); return true; },
    sendText: async text => { texts.push(text); }, focusComposer: noop };
  return { bridge, messages, turns, texts };
};

test("DotPanel persists authoritative input exactly once without dispatching another text task", async t => {
  const app = panelApp(t), session = await app.start();
  assert.equal(app.writes().length, 0);
  session.emitInputFinal("Becerileri aç"); session.emitInputFinal("Becerileri aç"); await app.settle();
  assert.equal(app.writes().length, 1); assert.equal(app.writes()[0].body.text, "Becerileri aç");
  assert.equal(app.calls.filter(call => call.path.endsWith("/chat")).length, 0);
});

test("DotPanel stop and unmount preserve received output once, never unfinished input", async t => {
  for (const unmount of [false, true]) await t.test(unmount ? "unmount" : "stop", async sub => {
    const app = panelApp(sub), session = await app.start();
    session.emitOutputDelta("Duyulmuş yanıt");
    if (unmount) app.unmount(); else await app.stop();
    await app.settle();
    session.emitTurnComplete("Geç gelen eski yanıt"); await app.settle();
    assert.equal(app.writes().length, 1); assert.equal(app.writes()[0].body.text, "Duyulmuş yanıt");
    assert.equal(app.writes()[0].signal.aborted, false, "final received output gets its own bounded persistence request");
    assert.equal(session.closed, true); assert.equal(app.streams[0].getTracks()[0].stopped, true);
  });
});

test("DotPanel discards empty authoritative output instead of persisting its preview", async t => {
  const app = panelApp(t), session = await app.start();
  session.emitOutputDelta("Geçici"); session.emitTurnComplete(""); await app.stop();
  assert.equal(app.writes().length, 0);
});

test("DotPanel late save failure cannot overwrite the state of a newer call", async t => {
  const app = panelApp(t, { holdSaves: true }), first = await app.start();
  first.emitInputFinal("Birinci oturum"); await app.settle();
  const old = app.writes()[0]; await app.stop(); await app.start();
  old.pending.reject(new Error("private-old-save-error")); await app.settle();
  assert.doesNotMatch(content(app.view.tree), /private-old-save-error/);
  assert.equal(voiceState(app), "ready");
});

test("DotPanel changed account cannot persist buffered speech under a new token", async t => {
  const app = panelApp(t), session = await app.start();
  session.emitOutputDelta("Eski hesaba ait");
  app.setToken("other-account-token"); await app.stop();
  assert.equal(app.writes().length, 0);
});

test("DotPanel uses the canonical thread, selected billing source and text history without a greeting", async t => {
  const fixture = bridgeFixture(), app = panelApp(t, fixture), session = await app.start();
  const request = voiceRequests(app)[0];
  assert.equal(request.body.conversation, fixture.bridge.scope); assert.equal(request.body.provider, "gemini");
  assert.deepEqual(session.historyItems.map(item => item.content), fixture.messages.map(item => item.content));
  session.emitInputFinal("Sesle devam"); session.emitTurnComplete("Aynı görev"); await app.settle();
  assert.equal(fixture.turns.length, 2);
  assert.ok(app.writes().every(call => call.body.conversation === fixture.bridge.scope && call.body.provider === "gemini"));
  app.global.dispatchEvent(new app.global.CustomEvent("gm:conversation-updated", { detail: { scope: fixture.bridge.scope } })); await app.settle();
  assert.equal(fixture.turns.length, 2);
});

test("Oti text composer forwards to the existing thread instead of opening a Dot chat", async t => {
  const fixture = bridgeFixture(), app = panelApp(t, { ...fixture, multiVoice: false }); await app.settle();
  labelled(app.view.tree, "Oti’ye mesaj").props.onInput({ target: { value: "Aynı işi geliştir", style: {}, scrollHeight: 24 } }); await app.settle();
  await withClass(app.view.tree, "gm-dot-composer").props.onSubmit({ preventDefault: noop }); await app.settle();
  assert.deepEqual(fixture.texts, ["Aynı işi geliştir"]);
  assert.equal(app.calls.filter(call => /\/(chat|messages)$/.test(call.path)).length, 0);
});

test("Changing thread or billing provider closes old media before any new call", async t => {
  for (const kind of ["scope", "provider"]) await t.test(kind, async sub => {
    const fixture = bridgeFixture(), app = panelApp(sub, fixture), session = await app.start();
    if (kind === "scope") fixture.bridge.scope = '["account-one","another-chat"]'; else fixture.bridge.provider = "gitmapp";
    app.global.dispatchEvent(new app.global.CustomEvent("gm:conversation-changed", { detail: { scope: fixture.bridge.scope } })); await app.settle();
    session.emitInputFinal("Eski konuşma"); await app.settle();
    assert.equal(session.closed, true); assert.equal(app.writes().length, 0); assert.equal(voiceState(app), "closed");
    assert.equal(voiceRequests(app).length, 1);
  });
});

test("Repeated tool response runs the same permission-controlled endpoint once", async t => {
  const app = panelApp(t, { apiOverride: call => call.path === "/api/dot/reminders" ? { title: "Toplantı", due: Date.now() } : undefined });
  const session = await app.start();
  await session.emitToolCall("hatirlatma_ekle", { title: "Toplantı", at: "2026-12-16T12:00:00Z" }, "tool-one");
  await session.emitToolCall("hatirlatma_ekle", { title: "Toplantı", at: "2026-12-16T12:00:00Z" }, "tool-one");
  await app.settle();
  assert.equal(app.calls.filter(call => call.path === "/api/dot/reminders").length, 1);
  assert.equal(session.sent.filter(event => event.item?.type === "function_call_output").length, 2);
});

test("Late tool completion after stop cannot publish into a replacement session", async t => {
  const gate = deferred(), app = panelApp(t, { apiOverride: call => call.path === "/api/dot/reminders" ? gate.promise : undefined });
  const first = await app.start();
  const pendingTool = first.emitToolCall("hatirlatma_ekle", { title: "Toplantı", at: "2026-12-16T12:00:00Z" }, "tool-late");
  await app.settle(); await app.stop(); const second = await app.start();
  gate.resolve({ title: "Toplantı", due: Date.now() });
  const toolResult = await pendingTool;
  await app.settle();
  assert.ok(!toolResult || toolResult.error || first.closed);
  assert.equal(second.sent.filter(event => event.item?.type === "function_call_output").length, 0);
});

test("Quota, auth and microphone errors never start device or another provider", async t => {
  for (const kind of ["quota", "auth", "microphone"]) await t.test(kind, async sub => {
    const app = panelApp(sub, { deviceVoice: true,
      microphoneError: kind === "microphone" ? Object.assign(new Error("Denied"), { name: "NotAllowedError" }) : null,
      apiOverride: call => { if (call.path === "/api/dot/voice") throw Object.assign(new Error(kind === "quota" ? "API kotası doldu" : "Gemini anahtarı reddedildi"), { code: kind === "quota" ? "voice_provider_quota" : "voice_provider_auth", scope: "provider", retryable: false }); } });
    await app.pressStart();
    assert.equal(voiceState(app), "closed"); assert.equal(app.recognizers.length, 0); assert.equal(app.speeches.length, 0);
    assert.equal(voiceRequests(app).length, kind === "microphone" ? 0 : 1);
    assert.ok(voiceRequests(app).every(call => call.path === "/api/dot/voice"));
    assert.doesNotMatch(content(app.view.tree), /Cihazın sesli modunu seç|OpenAI|ChatGPT/i);
  });
});

test("A pending microphone grant cannot survive timeout or an account change", async t => {
  for (const changedAccount of [false, true]) await t.test(changedAccount ? "account" : "timeout", async sub => {
    const pending = deferred(), track = { stopped: false, stop() { this.stopped = true; } };
    const app = panelApp(sub, { microphoneResult: pending.promise }); await app.pressStart();
    if (changedAccount) app.setToken("new-account"); else { app.tick(30001); await app.settle(); }
    pending.resolve({ getTracks: () => [track], getAudioTracks: () => [track] }); await app.settle();
    assert.equal(track.stopped, true); assert.equal(voiceRequests(app).length, 0); assert.equal(voiceState(app), "closed");
  });
});

test("Stopping pending voice connect aborts transport and ignores a late upstream success", async t => {
  const gate = deferred(), app = panelApp(t, { apiOverride: call => call.path === "/api/dot/voice" ? gate.promise : undefined });
  await app.pressStart(); const first = app.sessions[0], request = voiceRequests(app)[0]; await app.stop();
  assert.equal(request.signal.aborted, true);
  gate.resolve({ provider: "gemini-live", token: "auth_tokens/late", wsUrl: "wss://generativelanguage.googleapis.com/ws/late" }); await app.settle();
  assert.equal(first.answer, undefined); assert.equal(first.closed, true); assert.equal(voiceState(app), "closed");
});

test("Unexpected Live disconnect closes cleanly without phantom reconnect", async t => {
  const app = panelApp(t), first = await app.start();
  first.emitClose(); await app.settle();
  assert.equal(voiceRequests(app).length, 1);
  assert.equal(first.closed, true);
  assert.equal(app.streams[0].getTracks()[0].stopped, true);
  assert.equal(voiceState(app), "closed");
});

test("Pause resumes the charged session at daily limit, while Stop discards its identity", async t => {
  const app = panelApp(t, { quota: { ...exhaustedQuota, used: 39, remaining: 1, blocked: false }, apiOverride: call => call.path === "/api/dot/voice" ? {
    provider: "gemini-live", token: "auth_tokens/limit", wsUrl: "wss://generativelanguage.googleapis.com/ws/limit", voiceQuota: exhaustedQuota } : undefined });
  const first = await app.start(), identity = voiceRequests(app)[0].body;
  labelled(app.view.tree, "Görüşmeyi duraklat").props.onClick(); await app.settle(); assert.equal(first.closed, true);
  const resume = labelled(app.view.tree, "Görüşmeye devam et"); assert.equal(resume.props.disabled, false); resume.props.onClick(); await app.settle();
  assert.equal(voiceRequests(app)[1].body.voiceSessionId, identity.voiceSessionId);
  assert.notEqual(voiceRequests(app)[1].body.renewalId, identity.renewalId);
  await app.stop(); assert.equal(labelled(app.view.tree, "Görüşmeyi başlat").props.disabled, true);
});

test("Oti preserves its text UI and has no provider choice or automatic spoken greeting", async t => {
  const app = panelApp(t, { multiVoice: false, providers: { geminiLive: true }, deviceVoice: true }); await app.settle();
  assert.equal(elements(app.view.tree).some(node => node.props["aria-label"] === "Ses bağlantısı"), false);
  assert.equal(voiceRequests(app).length, 0); assert.equal(app.speeches.length, 0);
  await app.pressStart(); assert.deepEqual(voiceRequests(app).map(call => call.path), ["/api/dot/voice"]);
  assert.equal(app.recognizers.length, 0);
});

test("Oti unavailable Live voice stays in text even when old browser speech globals exist", async t => {
  const app = panelApp(t, { multiVoice: false, providers: { geminiLive: false }, deviceVoice: true }); await app.settle();
  assert.equal(labelled(app.view.tree, "Görüşmeyi başlat").props.disabled, true);
  assert.equal(voiceRequests(app).length, 0); assert.equal(app.recognizers.length, 0);
  assert.doesNotMatch(content(app.view.tree), /Cihazın sesli modunu seç|OpenAI|ChatGPT/i);
});

test("Oti sesli öneriyi sohbet içinde gösterir, sözlü onay karar vermez, çift dokunma tek emir gönderir", async t => {
  const row = { source: "order", target: "Deneme", agentId: "agent-1", id: "o-1", title: "Rapor isteği", detail: "Raporu hazırla", action: "Onayla ve gönder" };
  let present = false;
  const app = panelApp(t, { adminMode: true, apiOverride: ({path}) => {
    if (path === "/api/admin/dot/approvals") return { items: present ? [row] : [] };
    if (path.endsWith("/agent-1/chat")) {
      present = true;
      return { orderProposal: { id: row.id, status: "onay_bekliyor" }, agent: { name: "Deneme" } };
    }
    if (path.endsWith("/orders/o-1/decide")) {
      present = false;
      return { order: { status: "onaylandi_kuyrukta" } };
    }
  }});
  const session = await app.start();
  const tool = async (name, args = {}) => {
    const out = await session.emitToolCall(name, args, randomUUID());
    await app.settle();
    return out;
  };
  const response = await tool("sunucu_ajanina_sor", { agentId: row.agentId, message: "Rapor iste" });
  await app.settle();
  assert.equal(response.onayBekleyenEmir.id, row.id);
  assert.match(content(app.view.tree), /Rapor isteği/);
  for (const name of ["oneriyi_onayla", "onayla_ve_baslat", "ekran_ac"]) {
    assert.equal((await tool(name, { view:"yonetim-komuta" })).state, "insan_onayi_gerekli");
  }
  await app.settle();
  const decisions = () => app.calls.filter(c => c.path.endsWith("/decide"));
  assert.equal(decisions().length, 0);
  const click = buttonText(app.view.tree, row.action).props.onClick;
  await Promise.all([click(), click()]);
  await app.settle();
  assert.equal(decisions().length, 1);
  assert.equal(decisions()[0].body.approve, true);
  assert.match(content(app.view.tree), /Onaylandı, sırada/);
  assert.equal(app.global.location.hash, "#ana");
  assert.equal((await tool("onaylari_goster")).state, "yok");
});

test("Oti üye sohbetinde yalnız kişisel onayı geri yükler ve reddeder", async t => {
  const app = panelApp(t, { apiOverride: ({path}) => {
    if (path === "/api/dot/approvals") return { items: [
      { source:"order", agentId:"hidden", id:"hidden", title:"Gizli emir" },
      { source:"personal", id:"p1", title:"Taslak", target:"Asistan", action:"Onayı kaydet" }
    ] };
    if (path === "/api/dot-factory/approvals/p1/decide") return {status:"rejected"};
  }});
  await app.settle();
  assert.doesNotMatch(content(app.view.tree), /Gizli emir/);
  await buttonText(app.view.tree, "Reddet").props.onClick();
  await app.settle();
  assert.match(content(app.view.tree), /Reddedildi/);
  assert.ok(app.calls.every(c => !c.path.startsWith("/api/admin/")));
});

async function submitOti(app, value) {
  labelled(app.view.tree, "Oti’ye mesaj").props.onInput({target:{value,style:{},scrollHeight:37}});
  await app.settle();
  await withClass(app.view.tree, "gm-dot-composer").props.onSubmit({preventDefault:noop});
  await app.settle();
}

test("Oti keeps a refused message for editing", async t => {
  const fixture = bridgeFixture();
  fixture.bridge.sendText = async () => false;
  const app = panelApp(t,{...fixture,multiVoice:false});
  await app.settle();
  await submitOti(app,"Önceki çalışma nasıl ilerliyor?");
  assert.equal(labelled(app.view.tree,"Oti’ye mesaj").props.value,"Önceki çalışma nasıl ilerliyor?");
  assert.match(content(app.view.tree),/başlatılamadı/);
});

test("Oti requests a new Studio project only after confirmation", async t => {
  const fixture = bridgeFixture();
  const app = panelApp(t,{...fixture,multiVoice:false});
  await app.settle();
  await submitOti(app,"Takvim uygulaması oluştur");
  assert.ok(buttonText(app.view.tree,"Yeni projeyi başlat"));
  assert.deepEqual(fixture.texts,[]);
  buttonText(app.view.tree,"Vazgeç").props.onClick();
  await app.settle();
  assert.doesNotMatch(content(app.view.tree),/Yeni projeyi başlat/);
});

test("Oti stop is routed to the active conversation", async t => {
  const fixture = bridgeFixture();
  let stopped = 0;
  Object.assign(fixture.bridge,{busy:true,progress:()=>({canStop:true,status:"Yanıt bekleniyor"}),stop:()=>++stopped});
  const app = panelApp(t,{...fixture,multiVoice:false});
  await app.settle();
  labelled(app.view.tree,"İşlemi durdur").props.onClick();
  assert.equal(stopped,1);
});

test("Oti image tool keeps personal account routing and never calls text chat", async t => {
  const fixture=bridgeFixture();
  const app=panelApp(t,{...fixture,multiVoice:false,apiOverride:call=>{
    if(call.path==="/api/media/gemini-image")return {images:[{data:"data:image/png;base64,AA=="}]};
  }});
  await app.settle();
  labelled(app.view.tree,"Araçlar").props.onClick();
  await app.settle();
  buttonText(app.view.tree,"Görsel üret").props.onClick();
  await app.settle();
  await submitOti(app,"Dağların üzerinde gün batımı");
  const calls = app.calls.filter(call=>call.path==="/api/media/gemini-image");
  assert.equal(calls.length,1);
  assert.equal(calls[0].body.provider,"gitmapp");
  assert.deepEqual(fixture.texts,[]);
  assert.ok(withClass(app.view.tree,"oti-art"));
});
