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
  const inputEvents = [], inputFinals = [], resumptions = [], goAways = [];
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
    Date: class extends Date { static now() { return 1797100000000 + clock; } },
  };
  vm.runInNewContext(source, { ...win, window: win });
  const session = win.GitmappGeminiLive.createGeminiLiveSession({
    wsUrl: "wss://example.test/live",
    onState: value => states.push(value), onError: value => errors.push(value),
    onClose: (reason, meta) => closes.push({ reason, meta }),
    onResumptionHandle: handle => resumptions.push(handle),
    onGoAway: value => goAways.push({ ...value }),
    onInputTranscript: (text, segment, interim, details) => {
      transcripts.push(text);
      inputEvents.push({ text, segment, interim, details: { ...details } });
    },
    onInputTranscriptFinal: value => { inputFinals.push({ ...value }); options.onInputFinal?.(value); },
    onOutputTranscript: text => transcripts.push(text),
    onToolCall: call => { toolCalls.push(call); return options.onToolCall?.(call) || { ok: true }; }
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
  return { session, stream, track, trackListeners, states, errors, closes, sockets, contexts, transcripts, inputEvents, inputFinals, toolCalls, resumptions, goAways, timers, tick, ready };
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
  await assert.rejects(mic.session.ready, { name: "MicrophoneTimeoutError", code: "microphone_timeout" });
  assert.equal(mic.closes[0].meta.errorCode, "microphone_timeout");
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
  assert.equal(h.closes[0].meta.errorCode, "microphone_disconnected");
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

const serverContent = (socket, content) => socket.onmessage({ data: JSON.stringify({ serverContent: content }) });
const contextFrames = socket => socket.sent.filter(frame => frame.clientContent?.turnComplete === false);
const audioChunk = { modelTurn: { parts: [{ inlineData: { data: "AAAA", mimeType: "audio/pcm;rate=24000" } }] } };

test("Live input previews never enter the finalized transcript and an empty finished packet commits once", async () => {
  const h = harness(), socket = await h.ready();
  await serverContent(socket, { interimInputTranscription: { text: "Bec" } });
  h.tick(25);
  await serverContent(socket, { interimInputTranscription: { text: "Beceriler" } });
  assert.equal(h.inputEvents.at(-1).details.text, "Beceriler");
  const firstAt = h.inputEvents[0].details.at;
  await serverContent(socket, { inputTranscription: { text: "Beceri", finished: false } });
  await serverContent(socket, { inputTranscription: { text: "leri aç", finished: false } });
  assert.equal(h.inputEvents.at(-1).details.text, "Becerileri aç");
  assert.equal(h.inputEvents.at(-1).details.at, firstAt);
  assert.equal(h.inputFinals.length, 0, "INSERT OR IGNORE must not receive a partial first");
  await serverContent(socket, { inputTranscription: { finished: true } });
  await serverContent(socket, { inputTranscription: { text: "", finished: true } });
  assert.deepEqual(h.inputFinals, [{ segment: 0, text: "Becerileri aç", at: firstAt }]);
  assert.equal(h.session.flushTranscripts(), false);
  h.session.close();
  assert.equal(h.inputFinals.length, 1);
});

test("Live input identities follow transcription finishes instead of out-of-order model turns or barge-in", async () => {
  const h = harness(), socket = await h.ready();
  await serverContent(socket, { inputTranscription: { text: "İlk " } });
  await serverContent(socket, { outputTranscription: { text: "Tamam." }, turnComplete: true });
  h.tick(20);
  await serverContent(socket, { inputTranscription: { text: "soru", finished: true } });
  await serverContent(socket, { interrupted: true, interimInputTranscription: { text: "Vazgeç" }, turnComplete: true });
  await serverContent(socket, { inputTranscription: { text: "Vazgeçtim", finished: true } });
  await serverContent(socket, { turnComplete: true });
  assert.deepEqual(h.inputFinals.map(({ segment, text }) => ({ segment, text })), [
    { segment: 0, text: "İlk soru" }, { segment: 1, text: "Vazgeçtim" }
  ]);
  assert.ok(h.inputFinals[1].at > h.inputFinals[0].at);
  h.session.close();
  assert.equal(h.inputFinals.length, 2);
});

test("Live close finalizes only received authoritative text once and fences late callbacks from the next session", async () => {
  const h = harness(), socket = await h.ready();
  await serverContent(socket, { inputTranscription: { text: "Kaydet " } });
  await serverContent(socket, { turnComplete: true });
  await serverContent(socket, { inputTranscription: { text: "bu cümleyi." }, interimInputTranscription: { text: "yanlış tahmin" } });
  assert.equal(h.inputFinals.length, 0, "a model turn boundary is not an input final marker");
  const lateMessage = socket.onmessage;
  assert.equal(h.session.flushTranscripts(), true);
  h.session.close();
  const next = harness(), nextSocket = await next.ready();
  await serverContent(nextSocket, { inputTranscription: { text: "Yeni oturum", finished: true } });
  await lateMessage({ data: JSON.stringify({ serverContent: { inputTranscription: { text: "eski geç parça", finished: true } } }) });
  h.session.close();
  assert.deepEqual(h.inputFinals.map(value => value.text), ["Kaydet bu cümleyi."]);
  assert.deepEqual(next.inputFinals.map(value => value.text), ["Yeni oturum"]);
  assert.equal(h.session.flushTranscripts(), false);
  next.session.close();
});

test("Live never persists an interim-only hypothesis and bounds legacy transcript segments without losing text", async () => {
  const preview = harness(), previewSocket = await preview.ready();
  await serverContent(previewSocket, { interimInputTranscription: { text: "Kesinleşmeyen", finished: true } });
  preview.session.close();
  assert.equal(preview.inputFinals.length, 0);
  const h = harness(), socket = await h.ready();
  // Whitespace must be consumed too; otherwise a >4000 whitespace fragment loops forever.
  await serverContent(socket, { inputTranscription: { text: " ".repeat(4100) + "a".repeat(3990) + " " + "b".repeat(30) } });
  h.session.close();
  assert.equal(h.inputFinals.length, 2);
  assert.ok(h.inputFinals.every(value => value.text.length <= 4000));
  assert.equal(h.inputFinals.map(value => value.text).join("").replace(/\s/g, ""), "a".repeat(3990) + "b".repeat(30));
  assert.notEqual(h.inputFinals[0].segment, h.inputFinals[1].segment);
});

test("Live coalesces screen context until setup and sends identical context only once", async () => {
  const h = harness();
  assert.equal(h.session.sendContext("Screen A"), true);
  assert.equal(h.session.sendContext("Screen B"), true);
  const socket = await h.ready();
  assert.deepEqual(contextFrames(socket), [{ clientContent: { turns: [{ role: "user", parts: [{ text: "Screen B" }] }], turnComplete: false } }]);
  h.session.sendContext("Screen B");
  assert.equal(contextFrames(socket).length, 1);
  h.session.close();
});

test("Live queues latest context while a requested response and its playback are unfinished", async () => {
  const h = harness(), socket = await h.ready();
  h.session.sendText("Soruma yanıt ver");
  h.session.sendContext("Screen A");
  h.session.sendContext("Screen B");
  assert.equal(contextFrames(socket).length, 0);
  await serverContent(socket, { ...audioChunk, turnComplete: true });
  assert.equal(contextFrames(socket).length, 0, "server completion must also wait for buffered playback");
  h.contexts[0].sources[0].onended();
  assert.equal(contextFrames(socket).length, 1);
  assert.equal(contextFrames(socket)[0].clientContent.turns[0].parts[0].text, "Screen B");
  h.session.sendContext("Screen B");
  assert.equal(contextFrames(socket).length, 1);
  h.session.close();
});

test("Live playback gaps and background processing cannot flush context into active generation", async () => {
  const h = harness(), socket = await h.ready();
  await serverContent(socket, audioChunk);
  h.session.sendContext("Updated screen");
  h.contexts[0].sources[0].onended();
  assert.equal(contextFrames(socket).length, 0, "an audio-buffer gap is not a completed model turn");
  await serverContent(socket, { turnComplete: true, interactionStatus: "IN_PROGRESS" });
  assert.equal(contextFrames(socket).length, 0);
  await serverContent(socket, { turnComplete: true, interactionStatus: "IDLE" });
  assert.equal(contextFrames(socket).length, 1);
  h.session.close();
});

test("Live explicit new text carries the queued latest context in the same turn and drops it on close", async () => {
  const h = harness(), socket = await h.ready();
  h.session.sendText("First question");
  h.session.sendContext("Old screen");
  h.session.sendContext("Current screen");
  const before = socket.sent.length;
  h.session.sendText("New question");
  assert.equal(socket.sent.length, before + 1);
  assert.deepEqual(socket.sent.at(-1).clientContent.turns[0].parts, [{ text: "Current screen" }, { text: "New question" }]);
  await serverContent(socket, { turnComplete: true });
  assert.equal(contextFrames(socket).length, 0);
  await serverContent(socket, audioChunk);
  h.session.sendContext("Never send after close");
  const oldEnded = h.contexts[0].sources[0].onended, lateMessage = socket.onmessage;
  const sent = socket.sent.length;
  h.session.close();
  oldEnded();
  await lateMessage({ data: JSON.stringify({ serverContent: { turnComplete: true } }) });
  assert.equal(socket.sent.length, sent);
  assert.equal(h.session.sendContext("Closed"), false);
});

test("Live context waits for tools and their subsequent model response", async () => {
  const tool = deferred();
  const h = harness({ onToolCall: () => tool.promise }), socket = await h.ready();
  await socket.onmessage({ data: JSON.stringify({ toolCall: { functionCalls: [{ id: "nav", name: "ekran_ac", args: { view: "studio" } }] } }) });
  h.session.sendContext("Studio now open");
  await serverContent(socket, { turnComplete: true, interactionStatus: "IDLE" });
  assert.equal(contextFrames(socket).length, 0);
  tool.resolve({ ok: true }); await flush();
  assert.ok(socket.sent.at(-1).toolResponse);
  assert.equal(contextFrames(socket).length, 0);
  await serverContent(socket, { turnComplete: true, interactionStatus: "IDLE" });
  assert.equal(contextFrames(socket).length, 1);
  h.session.close();
});

test("Live late input final cannot relock completed playback and explicit IDLE wins over interruption", async () => {
  const h = harness(), socket = await h.ready();
  await serverContent(socket, { ...audioChunk, turnComplete: true, interactionStatus: "IDLE" });
  h.session.sendContext("Screen after turn");
  await serverContent(socket, { inputTranscription: { text: "Gecikmiş son parça", finished: true } });
  h.contexts[0].sources[0].onended();
  assert.equal(contextFrames(socket).length, 1);
  h.session.sendContext("Idle after interruption");
  await serverContent(socket, { interrupted: true, turnComplete: true, interactionStatus: "IDLE" });
  assert.equal(contextFrames(socket).length, 2);
  assert.equal(contextFrames(socket).at(-1).clientContent.turns[0].parts[0].text, "Idle after interruption");
  h.session.close();
});

test("Live context is not sent into the unobserved gap before a voice response starts", async () => {
  const h = harness(), socket = await h.ready();
  // A ready UI is not proof that streaming user audio has not already started
  // model generation. Only a server boundary can safely release the queue.
  h.session.sendContext("New screen");
  assert.equal(contextFrames(socket).length, 0);
  await serverContent(socket, { inputTranscription: { text: "Bir soru", finished: true } });
  assert.equal(contextFrames(socket).length, 0);
  await serverContent(socket, { outputTranscription: { text: "Yanıt" }, turnComplete: true, interactionStatus: "IDLE" });
  assert.equal(contextFrames(socket).length, 1);
  h.session.close();
});

test("Live interrupted old-turn completion cannot release context during the next user's speech", async () => {
  const h = harness(), socket = await h.ready();
  await serverContent(socket, audioChunk);
  h.session.sendContext("New page during answer");
  await serverContent(socket, { interrupted: true });
  await serverContent(socket, { interimInputTranscription: { text: "Şimdi başka" } });
  await serverContent(socket, { turnComplete: true });
  assert.equal(contextFrames(socket).length, 0, "old interrupted completion is not the new turn's idle boundary");
  await serverContent(socket, { inputTranscription: { text: "Şimdi başka sorum var", finished: true } });
  await serverContent(socket, { outputTranscription: { text: "Dinliyorum." }, turnComplete: true });
  assert.equal(contextFrames(socket).length, 1);
  h.session.close();
});

test("Live GoAway drains the current model turn and local playback before reconnecting", async () => {
  const h = harness(), socket = await h.ready();
  await socket.onmessage({ data: JSON.stringify({ sessionResumptionUpdate: { newHandle: "valid-handle", resumable: true } }) });
  await serverContent(socket, audioChunk);
  const source = h.contexts[0].sources[0];
  await socket.onmessage({ data: JSON.stringify({ goAway: { timeLeft: "15s" } }) });
  assert.equal(h.closes.length, 0, "renewal must not cut an in-progress answer");
  assert.equal(source.stopped, false);
  assert.equal(h.goAways[0].timeLeft, "15s");
  await serverContent(socket, { turnComplete: true, interactionStatus: "IDLE" });
  assert.equal(h.closes.length, 0, "server completion must also wait for audio playback");
  source.onended();
  assert.equal(h.closes.length, 1);
  assert.equal(h.closes[0].reason, "", "normal renewal is not an expired-session error");
  assert.equal(h.closes[0].meta.goAway, true);
  assert.equal(h.closes[0].meta.handle, "valid-handle");
  assert.equal(h.timers.size, 0);
});

test("Live an audio gap is not a safe GoAway boundary and notices cannot extend the deadline", async () => {
  const h = harness(), socket = await h.ready();
  await serverContent(socket, audioChunk);
  await socket.onmessage({ data: JSON.stringify({ goAway: { timeLeft: "2s" } }) });
  h.contexts[0].sources[0].onended();
  assert.equal(h.closes.length, 0, "a later model chunk may still arrive");
  h.tick(1000);
  await socket.onmessage({ data: JSON.stringify({ goAway: { timeLeft: "30s" } }) });
  h.tick(749);
  assert.equal(h.closes.length, 0);
  h.tick(1);
  assert.equal(h.closes.length, 1);
  assert.equal(h.closes[0].meta.goAway, true);
  h.tick(60000);
  assert.equal(h.closes.length, 1);
});

test("Live invalidated resumption handles are cleared before a forced renewal", async () => {
  const h = harness(), socket = await h.ready();
  await socket.onmessage({ data: JSON.stringify({ sessionResumptionUpdate: { newHandle: "old-handle", resumable: true } }) });
  await socket.onmessage({ data: JSON.stringify({ sessionResumptionUpdate: { resumable: false } }) });
  assert.equal(h.session.getResumptionHandle(), "");
  assert.deepEqual(h.resumptions, ["old-handle", ""]);
  await socket.onmessage({ data: JSON.stringify({ goAway: { timeLeft: "0s" } }) });
  assert.equal(h.closes[0].meta.handle, "");
  assert.equal(h.timers.size, 0);
});

test("Live GoAway waits for a pending tool and its subsequent model turn", async () => {
  const tool = deferred();
  const h = harness({ onToolCall: () => tool.promise }), socket = await h.ready();
  await socket.onmessage({ data: JSON.stringify({ toolCall: { functionCalls: [{ id: "navigate", name: "ekran_ac", args: { view: "home" } }] } }) });
  await socket.onmessage({ data: JSON.stringify({ goAway: { timeLeft: "10s" }, serverContent: { turnComplete: true, interactionStatus: "IDLE" } }) });
  assert.equal(h.closes.length, 0);
  tool.resolve({ ok: true }); await flush();
  assert.ok(socket.sent.at(-1).toolResponse);
  assert.equal(h.closes.length, 0, "the tool response still needs its model response");
  await serverContent(socket, { turnComplete: true, interactionStatus: "IDLE" });
  assert.equal(h.closes.length, 1);
});

test("Live manual close cancels scheduled GoAway renewal and late provider events", async () => {
  const h = harness(), socket = await h.ready();
  await socket.onmessage({ data: JSON.stringify({ goAway: { timeLeft: "10s" } }) });
  const late = socket.onmessage;
  h.session.close();
  h.tick(20000);
  await late({ data: JSON.stringify({ serverContent: { turnComplete: true, interactionStatus: "IDLE" } }) });
  assert.equal(h.closes.length, 1);
  assert.equal(h.timers.size, 0);
});
