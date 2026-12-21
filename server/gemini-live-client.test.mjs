import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("../spectrum/gemini-live.js", import.meta.url), "utf8");

function makeHarness({ connectOverride = null } = {}) {
  const sockets = [];
  const streams = [];
  const createdContexts = [];
  const stoppedSources = [];
  const states = [];
  const events = {
    input: [],
    inputFinal: [],
    output: [],
    outputFinal: [],
    resumption: [],
    goAway: [],
    errors: [],
    closed: [],
    levels: []
  };

  class FakeAudioContext {
    constructor(opts = {}) {
      this.sampleRate = opts.sampleRate || 24000;
      this.currentTime = 0;
      this.state = "running";
      this.destination = { id: "dest" };
      this.gainNode = { gain: { value: 1 }, connect() {} };
      this.processor = null;
      this.sources = [];
      createdContexts.push(this);
    }
    createGain() { return this.gainNode; }
    createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
    createScriptProcessor() {
      this.processor = { onaudioprocess: null, connect() {}, disconnect() {} };
      return this.processor;
    }
    createBuffer(channels, length, sampleRate) {
      const data = new Float32Array(length);
      return {
        duration: length / sampleRate,
        copyToChannel(arr) { data.set(arr); },
        getChannelData() { return data; }
      };
    }
    createBufferSource() {
      const src = {
        buffer: null,
        onended: null,
        started: false,
        stopped: false,
        connect() {},
        disconnect() {},
        start(when) { this.started = true; this.when = when; },
        stop() { this.stopped = true; stoppedSources.push(this); }
      };
      this.sources.push(src);
      return src;
    }
    async resume() { this.state = "running"; }
    async close() { this.state = "closed"; }
  }

  class FakeWebSocket {
    constructor(url) {
      this.url = url;
      this.readyState = 0;
      this.sent = [];
      sockets.push(this);
      queueMicrotask(() => {
        if (this.readyState !== 0) return;
        this.readyState = 1;
        this.onopen?.();
      });
    }
    send(data) { this.sent.push(JSON.parse(data)); }
    receive(obj) { this.onmessage?.({ data: JSON.stringify(obj) }); }
    receiveBlob(obj) { this.onmessage?.({ data: new Blob([JSON.stringify(obj)], { type: "application/json" }) }); }
    close() { this.readyState = 3; }
  }

  const context = {
    URL,
    Blob,
    TextDecoder,
    AbortController,
    Buffer,
    console,
    setTimeout,
    clearTimeout,
    crypto: { randomUUID: () => "uuid-" + Math.random().toString(16).slice(2, 10) },
    btoa: bin => Buffer.from(bin, "binary").toString("base64"),
    atob: b64 => Buffer.from(b64, "base64").toString("binary"),
    AudioContext: FakeAudioContext,
    WebSocket: FakeWebSocket,
    navigator: {
      mediaDevices: {
        getUserMedia: async () => {
          const track = { enabled: true, stopped: false, onended: null, stop() { this.stopped = true; } };
          const stream = { getAudioTracks: () => [track], getTracks: () => [track] };
          streams.push(stream);
          return stream;
        }
      }
    }
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(source, context, { filename: "spectrum/gemini-live.js" });

  const create = (extra = {}) => context.GitmappGeminiLive.createSession({
    history: [{ role: "user", content: "Önceki soru" }, { role: "assistant", content: "Önceki yanıt" }],
    connect: connectOverride || (async () => ({
      provider: "gemini-live",
      model: "gemini-4-live",
      token: "auth_tokens/test-token-1",
      wsUrl: "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained"
    })),
    onState: s => states.push(s),
    onLevel: l => events.levels.push(l),
    onInputTranscript: (text, id) => events.input.push({ text, id }),
    onInputTranscriptFinal: (text, id) => events.inputFinal.push({ text, id }),
    onOutputTranscript: (text, id) => events.output.push({ text, id }),
    onOutputTranscriptFinal: (text, id) => events.outputFinal.push({ text, id }),
    onResumptionHandle: h => events.resumption.push(h),
    onGoAway: t => events.goAway.push(t),
    onError: e => events.errors.push(e),
    onClose: e => events.closed.push(e),
    ...extra
  });

  const settle = () => new Promise(resolve => setTimeout(resolve, 15));
  return { create, sockets, streams, createdContexts, stoppedSources, states, events, settle };
}

test("Gemini Live client performs setup handshake, handles Blob frames, transcripts, audio, interruption, tools, and mute", async () => {
  const h = makeHarness();
  const toolCalls = [];
  const session = h.create({
    onToolCall: async item => {
      toolCalls.push(item);
      await h.settle();
      return { ok: true, name: item.args.name };
    }
  });

  await h.settle();
  const ws = h.sockets[0];
  assert.ok(ws, "WebSocket should be created");
  assert.match(ws.url, /access_token=auth_tokens%2Ftest-token-1/);
  assert.deepEqual(ws.sent[0], { setup: { model: "models/gemini-4-live" } });

  // Complete setup via Blob frame (matches browser WebSocket behavior)
  ws.receiveBlob({ setupComplete: {} });
  await session.ready;
  await h.settle();

  // History injected with turnComplete: false (no unsolicited greeting)
  const historyMsg = ws.sent.find(m => m.clientContent);
  assert.equal(historyMsg.clientContent.turnComplete, false);
  assert.equal(historyMsg.clientContent.turns.length, 2);
  assert.equal(historyMsg.clientContent.turns[1].role, "model");

  // Stream mute sends audioStreamEnd
  session.setMuted(true);
  assert.ok(ws.sent.some(m => m.realtimeInput?.audioStreamEnd === true));
  session.setMuted(false);
  session.setOutputMuted(true);
  const outCtx = h.createdContexts[0];
  assert.equal(outCtx.gainNode.gain.value, 0);
  session.setOutputMuted(false);
  assert.equal(outCtx.gainNode.gain.value, 1);

  // Input + Output transcripts & multi-part PCM audio
  const pcmChunk = Buffer.alloc(4800).toString("base64");
  ws.receive({ serverContent: { inputTranscription: { text: "Merhaba " } } });
  ws.receive({ serverContent: { inputTranscription: { text: "Oti" } } });
  await h.settle();
  ws.receive({
    serverContent: {
      modelTurn: {
        parts: [
          { inlineData: { mimeType: "audio/pcm;rate=24000", data: pcmChunk } },
          { inlineData: { mimeType: "audio/pcm;rate=24000", data: pcmChunk } }
        ]
      },
      outputTranscription: { text: "Selam! " }
    }
  });
  ws.receive({ serverContent: { outputTranscription: { text: "Nasıl yardımcı olayım?" }, turnComplete: true } });
  await h.settle();

  assert.equal(h.events.inputFinal.length, 1);
  assert.equal(h.events.inputFinal[0].text, "Merhaba Oti");
  assert.equal(h.events.outputFinal.length, 1);
  assert.equal(h.events.outputFinal[0].text, "Selam! Nasıl yardımcı olayım?");
  assert.equal(outCtx.sources.length, 2);

  // Interruption stops active playback
  ws.receive({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: "audio/pcm;rate=24000", data: pcmChunk } }] } } });
  await h.settle();
  ws.receive({ serverContent: { interrupted: true } });
  await h.settle();
  assert.ok(h.stoppedSources.length >= 1);

  // Resumption update & goAway
  ws.receive({ sessionResumptionUpdate: { newHandle: "handle-v2" } });
  ws.receive({ goAway: { timeLeft: "50s" } });
  await h.settle();
  assert.deepEqual(h.events.resumption, ["handle-v2"]);
  assert.deepEqual(h.events.goAway, ["50s"]);

  // Tool call + cancellation
  ws.receive({
    toolCall: {
      functionCalls: [
        { id: "c1", name: "dal_ac", args: { name: "ozellik/a" } },
        { id: "c2", name: "dal_ac", args: { name: "ozellik/cancelled" } }
      ]
    }
  });
  ws.receive({ toolCallCancellation: { ids: ["c2"] } });
  await new Promise(r => setTimeout(r, 60));

  const toolResp = ws.sent.find(m => m.toolResponse);
  assert.ok(toolResp, "toolResponse should be sent for non-cancelled call");
  assert.equal(toolResp.toolResponse.functionResponses[0].id, "c1");
  assert.deepEqual(toolResp.toolResponse.functionResponses[0].response, { ok: true, name: "ozellik/a" });
  assert.equal(ws.sent.filter(m => m.toolResponse?.functionResponses?.some(f => f.id === "c2")).length, 0);

  // Close stops mic tracks cleanly
  session.close();
  assert.equal(session.active, false);
  assert.equal(h.streams[0].getAudioTracks()[0].stopped, true);
});

test("Gemini Live client rejects untrusted WebSocket origins", async () => {
  const h = makeHarness({
    connectOverride: async () => ({
      provider: "gemini-live",
      model: "gemini-4-live",
      token: "auth_tokens/test-token-2",
      wsUrl: "wss://evil.example.test/ws"
    })
  });
  const session = h.create();
  await assert.rejects(session.ready, error => error.code === "voice_provider_invalid_response" && error.scope === "provider");
  assert.equal(h.sockets.length, 0);
});

test("Gemini Live client greet() sends turnComplete:true only while opened and ignores empty/closed calls", async () => {
  const h = makeHarness();
  const session = h.create({ history: [] });
  assert.equal(session.greet("Merhaba, ben Oti."), false, "must ignore greet before setupComplete");
  await h.settle();
  const ws = h.sockets[0];
  ws.receive({ setupComplete: {} });
  await session.ready;
  assert.equal(session.greet("   "), false, "must ignore empty greeting");
  assert.equal(session.greet("Merhaba, ben Oti. Bugün ne yapıyoruz?"), true);
  const greetMsg = ws.sent.find(m => m.clientContent?.turnComplete === true);
  assert.ok(greetMsg, "expected clientContent message with turnComplete:true");
  assert.equal(greetMsg.clientContent.turns[0].role, "user");
  assert.equal(greetMsg.clientContent.turns[0].parts[0].text, "Merhaba, ben Oti. Bugün ne yapıyoruz?");
  session.close();
  assert.equal(session.greet("Kapatıldıktan sonra"), false, "must ignore greet after close");
});

test("canFallback: yalnız sağlayıcı/bağlantı hatasında OpenAI yedeğine geçilir", () => {
  const context = vm.createContext({});
  vm.runInContext(readFileSync(new URL("../spectrum/gemini-live.js", import.meta.url), "utf8"), context, { filename: "spectrum/gemini-live.js" });
  const can = context.GitmappGeminiLive.canFallback;
  // Geçilir: Google kesintisi, sağlayıcı kotası/anahtarı, ağ hatası, Gemini yapılandırılmamış.
  assert.equal(can(Object.assign(new Error("Gemini ses hizmetine ulaşılamadı."), { status: 502, scope: "provider" })), true);
  assert.equal(can(Object.assign(new Error("Kota"), { status: 429, scope: "provider" })), true);
  assert.equal(can(Object.assign(new Error("Anahtar reddedildi"), { status: 401, scope: "provider" })), true);
  assert.equal(can(Object.assign(new Error("hazır değil"), { status: 503 })), true);
  assert.equal(can(new Error("WebSocket kapandı")), true);
  // Geçilmez: mikrofon, Gitmapp ses kotası/hız sınırı, yetki/onay, kullanıcı iptali.
  assert.equal(can(Object.assign(new Error("Mikrofon iznini açıp yeniden dene."), { name: "NotAllowedError" })), false);
  assert.equal(can(Object.assign(new Error("x"), { code: "microphone_timeout" })), false);
  assert.equal(can(Object.assign(new Error("Günlük ses sınırı"), { status: 429, scope: "voice", code: "voice_daily_limit" })), false);
  assert.equal(can(Object.assign(new Error("Hız"), { status: 429 })), false);
  assert.equal(can(Object.assign(new Error("Ses onayı yok"), { status: 403 })), false);
  assert.equal(can(Object.assign(new Error("Pasif"), { status: 409 })), false);
  assert.equal(can(Object.assign(new Error("iptal"), { name: "AbortError" })), false);
  assert.equal(can(null), false);
});
