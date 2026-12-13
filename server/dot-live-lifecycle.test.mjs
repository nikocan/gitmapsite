import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("../spectrum/dot-live.js", import.meta.url), "utf8");
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};
const flush = async () => { for (let i = 0; i < 16; i++) await Promise.resolve(); };

function harness(options = {}) {
  let clock = 0, nextTimer = 1;
  const timers = new Map();
  const states = [], errors = [], closes = [], sockets = [], contexts = [], transcripts = [], toolCalls = [];
  const trackListeners = new Map();
  const track = {
    enabled: true, muted: false, stops: 0,
    stop() { this.stops++; },
    addEventListener(name, fn) { trackListeners.set(name, fn); },
    removeEventListener(name) { trackListeners.delete(name); },
    fire(name) { trackListeners.get(name)?.(); }
  };
  const stream = { getTracks: () => [track], getAudioTracks: () => [track] };
  class Socket {
    static OPEN = 1;
    static CONNECTING = 0;
    constructor() {
      if (options.socketThrows) throw new Error("Invalid socket address");
      this.readyState = 0; this.sent = []; this.closed = false; sockets.push(this);
    }
    send(raw) { this.sent.push(JSON.parse(raw)); }
    close() { this.closed = true; this.readyState = 3; /* Safari can omit close after cancel. */ }
  }
  const node = () => ({ connections: 0, disconnected: 0, connect() { this.connections++; }, disconnect() { this.disconnected++; } });
  class AudioContext {
    constructor() {
      this.state = options.audioState || "running";
      this.currentTime = 0; this.sampleRate = 48000; this.destination = {};
      this.sources = []; this.gains = []; this.events = new Map(); this.processors = []; this.micSources = [];
      if (options.workletModule) this.audioWorklet = { addModule: options.workletModule };
      contexts.push(this);
    }
    resume() {
      if (options.resumePending) return options.resumePending;
      if (options.resumeFails) return Promise.reject(new Error("User gesture required"));
      this.state = "running";
      return Promise.resolve();
    }
    close() { this.state = "closed"; return Promise.resolve(); }
    addEventListener(name, fn) { this.events.set(name, fn); }
    removeEventListener(name) { this.events.delete(name); }
    createGain() { const gain = { ...node(), gain: { value: 1 } }; this.gains.push(gain); return gain; }
    createBuffer(_, count, rate) { return { duration: count / rate, getChannelData: () => new Float32Array(count) }; }
    createBufferSource() {
      const src = { ...node(), starts: 0, stopped: false, start() { this.starts++; }, stop() { this.stopped = true; this.onended?.(); } };
      this.sources.push(src); return src;
    }
    createMediaStreamSource() { const src = node(); this.micSources.push(src); return src; }
    createScriptProcessor() { const processor = node(); this.processors.push(processor); return processor; }
  }
  const win = {
    navigator: { mediaDevices: { getUserMedia: options.getUserMedia || (async () => stream) } },
    WebSocket: Socket, AudioContext,
    Blob: options.Blob || class Blob {},
    URL: { createObjectURL: () => "blob:mic-test", revokeObjectURL() {} },
    AudioWorkletNode: class {
      constructor() { Object.assign(this, node()); this.port = { close() {}, onmessage: null }; }
    },
    setTimeout(fn, delay) { const id = nextTimer++; timers.set(id, { at: clock + delay, fn }); return id; },
    clearTimeout(id) { timers.delete(id); },
    Buffer, console,
  };
  vm.runInNewContext(source, { ...win, window: win });
  const session = win.GitmappGeminiLive.createGeminiLiveSession({
    wsUrl: "wss://example.test/live",
    onState: value => states.push(value), onError: value => errors.push(value),
    onClose: (reason, meta) => closes.push({ reason, meta }),
    onInputTranscript: text => transcripts.push(text), onOutputTranscript: text => transcripts.push(text),
    onToolCall: call => { toolCalls.push(call); return { ok: true }; }
  });
  function tick(amount) {
    const until = clock + amount;
    let next;
    while ((next = [...timers].filter(([, value]) => value.at <= until).sort((a, b) => a[1].at - b[1].at)[0])) {
      clock = next[1].at; timers.delete(next[0]); next[1].fn();
    }
    clock = until;
  }
  async function ready() {
    await flush();
    const socket = sockets[0]; socket.readyState = Socket.OPEN; socket.onopen();
    await socket.onmessage({ data: JSON.stringify({ setupComplete: true }) });
    await session.ready;
    return socket;
  }
  return { session, stream, track, trackListeners, states, errors, closes, sockets, contexts, transcripts, toolCalls, timers, tick, ready };
}

test("Live close settles immediately while microphone permission is pending and releases a late grant", async () => {
  const permission = deferred();
  const h = harness({ getUserMedia: () => permission.promise });
  h.session.close();
  await assert.rejects(h.session.ready, { name: "AbortError" });
  permission.resolve(h.stream);
  await flush();
  assert.equal(h.track.stops, 1);
  assert.equal(h.session.getStream(), null);
  assert.equal(h.sockets.length, 0);
  assert.equal(h.closes.length, 1);
  assert.equal(h.timers.size, 0);
});

test("Live close settles a pending handshake even when WebSocket never emits close", async () => {
  const h = harness();
  await flush();
  assert.equal(h.sockets.length, 1);
  const lateOpen = h.sockets[0].onopen;
  const lateError = h.sockets[0].onerror;
  h.session.close();
  await assert.rejects(h.session.ready, { name: "AbortError" });
  lateOpen(); lateError();
  assert.equal(h.sockets[0].sent.length, 0);
  assert.equal(h.sockets[0].closed, true);
  assert.equal(h.track.stops, 1);
  assert.equal(h.errors.length, 0);
  assert.equal(h.closes.length, 1);
  assert.equal(h.timers.size, 0);
});

test("Live microphone permission and handshake have bounded deadlines", async () => {
  const permission = deferred();
  const mic = harness({ getUserMedia: () => permission.promise });
  mic.tick(30000);
  await assert.rejects(mic.session.ready, /Mikrofon izni bekleniyor/);
  permission.resolve(mic.stream); await flush();
  assert.equal(mic.track.stops, 1);
  const socket = harness(); await flush();
  socket.tick(15000);
  await assert.rejects(socket.session.ready, /zamanında açılamadı/);
  assert.equal(socket.track.stops, 1);
  assert.equal(socket.sockets[0].closed, true);
});

test("Live socket construction failure releases microphone and preserves the readiness error", async () => {
  const h = harness({ socketThrows: true });
  await assert.rejects(h.session.ready, /Invalid socket address/);
  assert.equal(h.track.stops, 1);
  assert.equal(h.session.isClosed(), true);
  assert.equal(h.timers.size, 0);
});

test("Live close ignores an asynchronously decoded message from the old session", async () => {
  const decoded = deferred();
  class DeferredBlob { text() { return decoded.promise; } }
  const h = harness({ Blob: DeferredBlob });
  const socket = await h.ready();
  const pending = socket.onmessage({ data: new DeferredBlob() });
  h.session.close();
  decoded.resolve(JSON.stringify({
    serverContent: { inputTranscription: { text: "Old input" }, outputTranscription: { text: "Old answer" } },
    toolCall: { functionCalls: [{ id: "old-tool", name: "ekran_ac", args: { view: "home" } }] }
  }));
  await pending;
  assert.deepEqual(h.transcripts, []);
  assert.deepEqual(h.toolCalls, []);
});

test("Live refuses text before setup and preserves mute chosen during permission request", async () => {
  const permission = deferred();
  const h = harness({ getUserMedia: () => permission.promise });
  h.session.setMuted(true);
  permission.resolve(h.stream); await flush();
  const socket = h.sockets[0]; socket.readyState = 1; socket.onopen();
  assert.equal(h.session.sendText("Before setup"), false);
  assert.equal(h.track.enabled, false);
  await socket.onmessage({ data: JSON.stringify({ setupComplete: true }) });
  await h.session.ready;
  assert.equal(h.session.sendText("After setup"), true);
  h.session.close();
});

test("Live blocked audio reports recovery and resumes buffered playback after a user gesture", async () => {
  const options = { audioState: "interrupted", resumeFails: true };
  const h = harness(options);
  const socket = await h.ready();
  await socket.onmessage({ data: JSON.stringify({ serverContent: { modelTurn: { parts: [{ inlineData: { data: "AAAA", mimeType: "audio/pcm;rate=24000" } }] } } }) });
  await flush();
  assert.equal(h.contexts[0].sources.length, 0);
  assert.ok(h.states.includes("blocked"));
  assert.equal(h.errors.length, 1);
  options.resumeFails = false;
  assert.equal(await h.session.resumeAudio(), true);
  assert.equal(h.contexts[0].sources[0].starts, 1);
  h.session.close();
});

test("Live falls back if AudioWorklet loading never resolves", async () => {
  const loading = deferred();
  const h = harness({ workletModule: () => loading.promise });
  await h.ready();
  assert.equal(h.contexts[0].processors.length, 0);
  h.tick(1800); await flush();
  assert.equal(h.contexts[0].processors.length, 1);
  loading.resolve(); await flush();
  assert.equal(h.contexts[0].processors.length, 1);
  h.session.close();
  assert.equal(h.timers.size, 0);
});

test("Live an unresolved AudioContext resume does not prevent a later user retry", async () => {
  const resume = deferred();
  const options = { audioState: "interrupted", resumePending: resume.promise };
  const h = harness(options);
  await h.ready();
  h.tick(2000); await flush();
  assert.equal(h.states.at(-1), "blocked");
  assert.equal(h.errors.length, 1);
  options.resumePending = null;
  assert.equal(await h.session.resumeAudio(), true);
  h.session.close();
  resume.resolve(); await flush();
  assert.equal(h.closes.length, 1);
  assert.equal(h.timers.size, 0);
});

test("Live detects ended and persistently muted microphone tracks and removes listeners on close", async () => {
  const h = harness(); await h.ready();
  h.track.muted = true; h.track.fire("mute");
  h.tick(2000);
  assert.equal(h.states.at(-1), "blocked");
  assert.match(h.errors.at(-1), /Mikrofon durakladı/);
  h.track.muted = false; h.track.fire("unmute");
  assert.equal(h.states.at(-1), "ready");
  h.track.fire("ended");
  assert.equal(h.session.isClosed(), true);
  assert.equal(h.trackListeners.size, 0);
  assert.equal(h.track.stops, 1);
  assert.equal(h.timers.size, 0);
});

test("Live interrupted playback cannot emit ready from stopped old sources", async () => {
  const h = harness(); const socket = await h.ready();
  await socket.onmessage({ data: JSON.stringify({ serverContent: { modelTurn: { parts: [{ inlineData: { data: "AAAA" } }] } } }) });
  const oldEnded = h.contexts[0].sources[0].onended;
  await socket.onmessage({ data: JSON.stringify({ serverContent: { interrupted: true } }) });
  assert.equal(h.states.at(-1), "listening");
  oldEnded();
  assert.equal(h.states.at(-1), "listening");
  h.session.close();
});
