import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const live = require("../spectrum/gemini-live-client.js");

test("gemini-live-client exports PCM/WAV helpers, parser, and GitmappLiveVoice createSession", async () => {
  const input = new Float32Array(480);
  for (let i = 0; i < input.length; i++) input[i] = Math.sin((i / 480) * Math.PI * 2) * 0.5;
  const down = live.downsampleFloat32ToInt16(input, 48000, 16000);
  assert.equal(down.length, 160);
  const round = live.base64ToInt16(live.int16ToBase64(down));
  assert.deepEqual(Array.from(round), Array.from(down));

  const parsed = live.parseLiveServerMessage(JSON.stringify({
    setupComplete: true,
    serverContent: {
      inputTranscription: { text: "Merhaba" },
      outputTranscription: { text: "Selam!" },
      turnComplete: true,
      interactionStatus: "IDLE"
    },
    toolCall: { functionCalls: [{ id: "tc-1", name: "ekran_ac", args: { view: "beceriler" } }] }
  }));
  assert.equal(parsed.setupComplete, true);
  assert.equal(parsed.inputTranscript, "Merhaba");
  assert.equal(parsed.outputTranscript, "Selam!");
  assert.equal(parsed.toolCalls[0].name, "ekran_ac");

  const sockets = [];
  class MockWS {
    static OPEN = 1;
    static CONNECTING = 0;
    constructor(url) { this.url = url; this.readyState = 0; this.sent = []; sockets.push(this); }
    send(d) { this.sent.push(JSON.parse(d)); }
    close() { this.readyState = 3; this.onclose?.({}); }
  }
  class MockAC {
    constructor() { this.state = "running"; this.currentTime = 0; this.destination = {}; this.sampleRate = 16000; }
    resume() { return Promise.resolve(); }
    close() { return Promise.resolve(); }
    createGain() { return { gain: { value: 1 }, connect() {} }; }
    createBuffer(ch, len) { return { duration: len / 24000, getChannelData: () => new Float32Array(len) }; }
    createBufferSource() { return { connect() {}, disconnect() {}, start() {}, stop() {} }; }
  }

  const states = [];
  const finals = [];
  const toolCalls = [];
  const session = live.createSession({
    connect: async () => ({ provider: "gemini-live", wsUrl: "wss://mock.example/live?access_token=t1", model: "gemini-live-2.5-flash" }),
    history: [{ role: "user", text: "Önceki soru" }],
    WebSocketCtor: MockWS,
    AudioContextCtor: MockAC,
    mediaDevices: { getUserMedia: async () => ({ getAudioTracks: () => [{ enabled: true, stop() {} }], getTracks: () => [{ enabled: true, stop() {} }] }) },
    onState: s => states.push(s),
    onOutputTranscriptFinal: t => finals.push(t),
    onToolCall: async call => { toolCalls.push(call); return { ok: true }; }
  });

  await new Promise(r => setTimeout(r, 15));
  assert.equal(sockets.length, 1);
  sockets[0].readyState = 1;
  sockets[0].onopen();
  await sockets[0].onmessage({ data: JSON.stringify({ setupComplete: true }) });
  await session.ready;
  assert.ok(states.includes("ready"));
  assert.equal(session.provider(), "gemini-live");

  await sockets[0].onmessage({
    data: JSON.stringify({ toolCall: { functionCalls: [{ id: "tc-9", name: "ekran_ac", args: { view: "studio" } }] } })
  });
  await new Promise(r => setTimeout(r, 10));
  assert.equal(toolCalls.length, 1);
  assert.equal(toolCalls[0].name, "ekran_ac");
  assert.deepEqual(toolCalls[0].args, { view: "studio" });
  assert.equal(toolCalls[0].arguments, JSON.stringify({ view: "studio" }));

  await sockets[0].onmessage({
    data: JSON.stringify({ serverContent: { outputTranscription: { text: "Tamamlandı." }, turnComplete: true, interactionStatus: "IDLE" } })
  });
  assert.deepEqual(finals, ["Tamamlandı."]);
  session.close();
});
