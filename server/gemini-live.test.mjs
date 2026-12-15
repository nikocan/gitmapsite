import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import {
  resolveGeminiVoice,
  pcm16ToWav,
  toGeminiFunctionDeclarations,
  mintGeminiLiveToken,
  synthesizeGeminiSpeech
} from "./gemini-live.mjs";

const require = createRequire(import.meta.url);
const dotLive = require("../spectrum/dot-live.js");
const serverFile = fileURLToPath(new URL("server.mjs", import.meta.url));

test("gemini-live helpers: voice mapping, PCM16->WAV header & tool schema conversion", () => {
  assert.equal(resolveGeminiVoice("nova"), "Aoede");
  assert.equal(resolveGeminiVoice("ash"), "Charon");
  assert.equal(resolveGeminiVoice("sage"), "Kore");
  assert.equal(resolveGeminiVoice("Zephyr"), "Zephyr");
  assert.equal(resolveGeminiVoice("bilinmeyen"), "Aoede");

  const pcm = Buffer.from([0x10, 0x00, 0x20, 0xff, 0x30, 0x00, 0x40, 0xff]);
  const wav = pcm16ToWav(pcm, 24000, 1);
  assert.equal(wav.subarray(0, 4).toString("ascii"), "RIFF");
  assert.equal(wav.subarray(8, 12).toString("ascii"), "WAVE");
  assert.equal(wav.readUInt32LE(24), 24000);
  assert.equal(wav.readUInt32LE(40), pcm.length);
  assert.deepEqual(wav.subarray(44), pcm);

  const decls = toGeminiFunctionDeclarations([
    {
      name: "ekran_ac",
      description: "Ekranı açar",
      parameters: {
        type: "object",
        properties: {
          view: { type: "string", enum: ["ana", "beceriler"] },
          focus: { type: "boolean" }
        },
        required: ["view", "missing_field"]
      }
    }
  ]);
  assert.equal(decls.length, 1);
  const fn = decls[0].functionDeclarations[0];
  assert.equal(fn.name, "ekran_ac");
  assert.equal(fn.parameters.type, "OBJECT");
  assert.equal(fn.parameters.properties.view.type, "STRING");
  assert.deepEqual(fn.parameters.required, ["view"]);
});

test("mintGeminiLiveToken calls /v1beta/auth_tokens with constrained setup and never leaks API key", async () => {
  let captured = null;
  const mockFetch = async (url, init) => {
    captured = { url, headers: init.headers, body: JSON.parse(init.body) };
    return new Response(JSON.stringify({
      name: "auth_tokens/ephem-tok-42",
      expireTime: "2026-12-12T20:00:00Z"
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  const secretKey = "AIzaTestSuperSecretKey999";
  const result = await mintGeminiLiveToken({
    apiKeys: [secretKey],
    baseUrl: "https://mock-gemini.example",
    systemInstruction: "Gitmapp Asistan olarak yardımcı ol.",
    voiceName: "nova",
    resumptionHandle: "res-handle-7",
    tools: [{ name: "ekran_ac", description: "Aç", parameters: { type: "object", properties: { view: { type: "string" } } } }],
    fetchImpl: mockFetch,
    now: () => 1797100000000
  });

  assert.equal(captured.url, "https://mock-gemini.example/v1beta/auth_tokens");
  assert.equal(captured.headers["x-goog-api-key"], secretKey);
  assert.equal(captured.body.uses, 1);
  assert.ok(captured.body.bidiGenerateContentSetup?.model?.includes("gemini-4-live"));
  assert.deepEqual(captured.body.bidiGenerateContentSetup?.contextWindowCompression, { slidingWindow: {} });
  assert.deepEqual(captured.body.bidiGenerateContentSetup?.sessionResumption, { handle: "res-handle-7" });
  assert.deepEqual(captured.body.bidiGenerateContentSetup?.generationConfig?.responseModalities, ["AUDIO"]);
  assert.equal(result.provider, "gemini-live");
  assert.equal(result.token, "auth_tokens/ephem-tok-42");
  assert.equal(result.voice, "Aoede");
  assert.match(result.wsUrl, /^wss:\/\/mock-gemini\.example\/ws\/google\.ai\.generativelanguage\.v1beta\.GenerativeService\.BidiGenerateContentConstrained\?access_token=auth_tokens%2Fephem-tok-42$/);
  assert.ok(!JSON.stringify(result).includes(secretKey));
});

test("synthesizeGeminiSpeech sends verbatim text and wraps raw PCM without double-wrapping WAV", async () => {
  const bodies = [];
  const samplePcm = Buffer.from([1, 2, 3, 4, 5, 6]);
  const pcmRes = await synthesizeGeminiSpeech({
    apiKeys: ["k-gem"],
    baseUrl: "https://mock-gemini.example",
    text: "Merhaba, Beceriler açıldı.",
    voice: "sage",
    fetchImpl: async (_url, init) => {
      bodies.push(JSON.parse(init.body));
      return new Response(JSON.stringify({
        candidates: [{
          content: {
            parts: [{ inlineData: { mimeType: "audio/L16;codec=pcm;rate=24000", data: samplePcm.toString("base64") } }]
          }
        }]
      }), { status: 200 });
    }
  });
  assert.equal(bodies[0].contents[0].parts[0].text, "Merhaba, Beceriler açıldı.");
  assert.equal(pcmRes.contentType, "audio/wav");
  assert.equal(pcmRes.buffer.subarray(0, 4).toString("ascii"), "RIFF");
  assert.equal(pcmRes.buffer.length, 44 + samplePcm.length);

  const nativeWav = pcm16ToWav(samplePcm, 24000, 1);
  const wavRes = await synthesizeGeminiSpeech({
    apiKeys: ["k-gem"],
    baseUrl: "https://mock-gemini.example",
    text: "Zaten WAV.",
    voice: "nova",
    fetchImpl: async () => new Response(JSON.stringify({
      candidates: [{
        content: {
          parts: [{ inlineData: { mimeType: "audio/wav", data: nativeWav.toString("base64") } }]
        }
      }]
    }), { status: 200 })
  });
  assert.equal(wavRes.contentType, "audio/wav");
  assert.equal(wavRes.buffer.length, nativeWav.length);
  assert.deepEqual(wavRes.buffer, nativeWav);
});

test("spectrum/dot-live.js: PCM resample, parser & BidiGenerateContentConstrained handshake", async () => {
  const input = new Float32Array(480);
  for (let i = 0; i < input.length; i++) input[i] = Math.sin((i / 480) * Math.PI * 2) * 0.5;
  const down = dotLive.downsampleFloat32ToInt16(input, 48000, 16000);
  assert.equal(down.length, 160);
  const round = dotLive.base64ToInt16(dotLive.int16ToBase64(down));
  assert.deepEqual(Array.from(round), Array.from(down));

  const parsed = dotLive.parseLiveServerMessage(JSON.stringify({
    setupComplete: true,
    sessionResumptionUpdate: { newHandle: "h-9", resumable: true },
    goAway: { timeLeft: "30s" },
    toolCallCancellation: { ids: ["tc-cancel"] },
    serverContent: {
      interimInputTranscription: { text: "Beceri" },
      inputTranscription: { text: "Becerileri aç" },
      outputTranscription: { text: "Hemen açıyorum." },
      interactionStatus: "RESPONDING",
      interrupted: true,
      turnComplete: true,
      modelTurn: {
        parts: [{ inlineData: { mimeType: "audio/pcm;rate=24000", data: "AAAA" } }]
      }
    },
    toolCall: {
      functionCalls: [{ id: "fc-1", name: "ekran_ac", args: { view: "beceriler" } }]
    }
  }));
  assert.equal(parsed.setupComplete, true);
  assert.equal(parsed.resumptionHandle, "h-9");
  assert.equal(parsed.resumable, true);
  assert.equal(parsed.goAway, true);
  assert.equal(parsed.goAwayTimeLeft, "30s");
  assert.deepEqual(parsed.toolCallCancellation, ["tc-cancel"]);
  assert.equal(parsed.interactionStatus, "RESPONDING");
  assert.equal(parsed.interimInputTranscript, "Beceri");
  assert.equal(parsed.inputTranscript, "Becerileri aç");
  assert.equal(parsed.outputTranscript, "Hemen açıyorum.");
  assert.equal(parsed.interrupted, true);
  assert.equal(parsed.turnComplete, true);
  assert.equal(parsed.audioChunks[0].rate, 24000);
  assert.equal(parsed.toolCalls[0].name, "ekran_ac");

  const sockets = [];
  let stopCalled = 0;
  class MockWebSocket {
    static OPEN = 1;
    static CONNECTING = 0;
    constructor(url) {
      this.url = url;
      this.readyState = 0;
      this.sent = [];
      sockets.push(this);
    }
    send(data) { this.sent.push(JSON.parse(data)); }
    close() {
      this.readyState = 3;
      this.onclose?.({});
    }
  }
  const audioSources = [];
  class MockAudioContext {
    constructor() { this.state = "running"; this.currentTime = 0; this.destination = {}; this.sampleRate = 16000; }
    resume() { return Promise.resolve(); }
    close() { return Promise.resolve(); }
    createBuffer(ch, len) { return { duration: len / 24000, getChannelData: () => new Float32Array(len) }; }
    createBufferSource() {
      const source = { connect() {}, disconnect() {}, start() {}, stop() {} };
      audioSources.push(source);
      return source;
    }
  }

  const states = [];
  const closedReasons = [];
  const resumptions = [];
  const session = dotLive.createGeminiLiveSession({
    wsUrl: "wss://example.test/live?access_token=abc",
    WebSocketCtor: MockWebSocket,
    AudioContextCtor: MockAudioContext,
    mediaDevices: {
      getUserMedia: async () => ({
        getAudioTracks: () => [{ enabled: true, stop: () => { stopCalled++; } }],
        getTracks: () => [{ enabled: true, stop: () => { stopCalled++; } }]
      })
    },
    onState: (s) => states.push(s),
    onResumptionHandle: (h) => resumptions.push(h),
    onToolCall: async ({ name }) => ({ opened: name }),
    onClose: (r, meta) => closedReasons.push({ r, meta })
  });

  await new Promise((r) => setTimeout(r, 15));
  assert.equal(sockets.length, 1);
  const ws = sockets[0];
  ws.readyState = 1;
  ws.onopen();
  assert.deepEqual(ws.sent[0], { setup: {} });

  let readySettled = false;
  void session.ready.then(() => { readySettled = true; });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(readySettled, false, "ready must wait for setupComplete");

  await ws.onmessage({ data: JSON.stringify({ setupComplete: true }) });
  await session.ready;
  assert.ok(states.includes("ready"));

  assert.equal(session.sendText("Selam"), true);
  assert.equal(ws.sent.at(-1).clientContent.turns[0].parts[0].text, "Selam");
  assert.equal(ws.sent.at(-1).clientContent.turnComplete, true);

  assert.equal(session.sendContext("[SİSTEM BAĞLAMI] test"), true);
  assert.equal(session.sendContext("[SİSTEM BAĞLAMI] güncel ekran"), true);
  const contexts = () => ws.sent.filter(frame => frame.clientContent?.turnComplete === false);
  assert.equal(contexts().length, 0, "context must not interrupt the pending answer");
  await ws.onmessage({ data: JSON.stringify({ serverContent: {
    modelTurn: { parts: [{ inlineData: { mimeType: "audio/pcm;rate=24000", data: "AAAA" } }] },
    turnComplete: true, interactionStatus: "IDLE"
  } }) });
  assert.equal(contexts().length, 0, "server idle must also wait for playback to drain");
  audioSources.at(-1).onended();
  assert.equal(contexts().length, 1);
  assert.equal(contexts()[0].clientContent.turns[0].parts[0].text, "[SİSTEM BAĞLAMI] güncel ekran");

  session.setMuted(true);
  assert.equal(ws.sent.at(-1).realtimeInput.audioStreamEnd, true);

  await ws.onmessage({ data: JSON.stringify({ sessionResumptionUpdate: { newHandle: "handle-xyz", resumable: true } }) });
  assert.equal(session.getResumptionHandle(), "handle-xyz");
  assert.deepEqual(resumptions, ["handle-xyz"]);

  await ws.onmessage({
    data: JSON.stringify({
      toolCall: { functionCalls: [{ id: "tc-9", name: "ekran_ac", args: { view: "beceriler" } }] }
    })
  });
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(ws.sent.at(-1).toolResponse.functionResponses[0].response.result, { opened: "ekran_ac" });

  await ws.onmessage({ data: JSON.stringify({ goAway: { timeLeft: "15s" } }) });
  assert.equal(closedReasons.length, 0, "GoAway must allow the current turn to finish");
  await ws.onmessage({ data: JSON.stringify({ serverContent: { turnComplete: true, interactionStatus: "IDLE" } }) });
  assert.ok(stopCalled >= 1);
  assert.equal(closedReasons[0].r, "", "normal renewal must not appear as an expiration error");
  assert.equal(closedReasons[0].meta.goAway, true);
  assert.equal(closedReasons[0].meta.handle, "handle-xyz");
});

test("v7.8.0: mintGeminiLiveToken HTTP 400 üzerine minimal baseSetup ile aynı adayı yeniden dener", async () => {
  const attempts = [];
  const res = await mintGeminiLiveToken({
    apiKeys: ["k-gem"],
    baseUrl: "https://mock-gemini.example",
    resumptionHandle: "old-h",
    fetchImpl: async (_url, init) => {
      const body = JSON.parse(init.body);
      attempts.push(body.bidiGenerateContentSetup);
      if (attempts.length === 1) {
        return new Response(JSON.stringify({ error: { message: "Unsupported contextWindowCompression" } }), { status: 400 });
      }
      return new Response(JSON.stringify({ name: "auth_tokens/min-retry-1", expireTime: "2026-12-12T23:00:00Z" }), { status: 200 });
    }
  });
  assert.equal(attempts.length, 2);
  assert.equal(attempts[0].model, attempts[1].model);
  assert.ok(attempts[0].contextWindowCompression);
  assert.ok(attempts[0].sessionResumption);
  assert.equal(attempts[1].contextWindowCompression, undefined);
  assert.equal(attempts[1].sessionResumption, undefined);
  assert.equal(res.token, "auth_tokens/min-retry-1");
});

test("v7.8.0: dot-live.js textParts, interrupted kuyruğu, onTurnComplete ve AudioWorklet bekçisi", async (t) => {
  const parsedText = dotLive.parseLiveServerMessage(JSON.stringify({
    serverContent: {
      turnComplete: true,
      modelTurn: {
        parts: [
          { text: "İç düşünce gizlenmeli", thought: true },
          { text: "Yanıt metni." }
        ]
      }
    }
  }));
  assert.equal(parsedText.textParts, "Yanıt metni.");
  assert.equal(parsedText.audioChunks.length, 0);

  const sockets = [];
  class MockWebSocket {
    static OPEN = 1;
    static CONNECTING = 0;
    constructor(url) {
      this.url = url;
      this.readyState = 0;
      this.sent = [];
      sockets.push(this);
    }
    send(data) { this.sent.push(JSON.parse(data)); }
    close() { this.readyState = 3; this.onclose?.({}); }
  }

  let startedBuffers = 0;
  let resumeCalls = 0;
  const listeners = new Map();
  class PausedAudioContext {
    constructor() {
      this.state = "interrupted";
      this.currentTime = 0;
      this.sampleRate = 16000;
      this.destination = {};
      this.audioWorklet = { addModule: async () => {} };
    }
    addEventListener(ev, fn) {
      if (!listeners.has(ev)) listeners.set(ev, new Set());
      listeners.get(ev).add(fn);
    }
    removeEventListener(ev, fn) { listeners.get(ev)?.delete(fn); }
    createGain() { return { gain: { value: 1 }, connect() {}, disconnect() {} }; }
    createBuffer(_ch, len) { return { duration: len / 24000, getChannelData: () => new Float32Array(len) }; }
    createBufferSource() {
      return {
        connect() {},
        disconnect() {},
        start() { startedBuffers += 1; },
        stop() {}
      };
    }
    resume() {
      resumeCalls += 1;
      return Promise.resolve();
    }
    close() { return Promise.resolve(); }
    triggerState(nextState) {
      this.state = nextState;
      for (const fn of listeners.get("statechange") || []) fn();
    }
  }

  const ac = new PausedAudioContext();
  const turns = [];
  const sess1 = dotLive.createGeminiLiveSession({
    wsUrl: "wss://example.test/live?access_token=q1",
    WebSocketCtor: MockWebSocket,
    audioContext: ac,
    mediaDevices: {
      getUserMedia: async () => ({
        getAudioTracks: () => [{ enabled: true, stop() {} }],
        getTracks: () => [{ enabled: true, stop() {} }]
      })
    },
    onTurnComplete: info => turns.push(info)
  });

  await new Promise(r => setTimeout(r, 15));
  const ws1 = sockets[0];
  ws1.readyState = 1;
  ws1.onopen();
  await ws1.onmessage({ data: JSON.stringify({ setupComplete: true }) });
  await sess1.ready;

  // interrupted durumunda PCM kuyruğa alınmalı, running olunca çalmalı
  await ws1.onmessage({
    data: JSON.stringify({
      serverContent: {
        outputTranscription: { text: "Ses açıldı." },
        modelTurn: { parts: [{ inlineData: { mimeType: "audio/pcm;rate=24000", data: "AAAA" } }] },
        turnComplete: true
      }
    })
  });
  assert.equal(startedBuffers, 0);
  assert.ok(resumeCalls >= 1);
  assert.deepEqual(turns[0], { turn: 0, hadAudio: true, text: "Ses açıldı." });

  ac.triggerState("running");
  assert.equal(startedBuffers, 1);

  // Yalnız metin dönen sessiz tur: hadAudio: false ve text dolu olmalı
  await ws1.onmessage({
    data: JSON.stringify({
      serverContent: {
        modelTurn: { parts: [{ text: "Sessiz metin turu." }] },
        turnComplete: true
      }
    })
  });
  assert.deepEqual(turns[1], { turn: 1, hadAudio: false, text: "Sessiz metin turu." });
  sess1.close();

  // AudioWorklet 1500ms sıfır karede ScriptProcessor yedeğine düşmeli
  const origWorklet = globalThis.AudioWorkletNode;
  const origBlob = globalThis.Blob;
  const origURL = globalThis.URL;
  let spCreated = 0;
  class WatchdogAudioContext extends PausedAudioContext {
    constructor() {
      super();
      this.state = "running";
    }
    createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
    createScriptProcessor() {
      spCreated += 1;
      return { onaudioprocess: null, connect() {}, disconnect() {} };
    }
  }
  globalThis.AudioWorkletNode = class {
    constructor() { this.port = { onmessage: null, close() {} }; }
    connect() {}
    disconnect() {}
  };
  globalThis.Blob = class {};
  globalThis.URL = { createObjectURL: () => "blob:wd", revokeObjectURL: () => {} };
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let sess2 = null;
  try {
    sess2 = dotLive.createGeminiLiveSession({
      wsUrl: "wss://example.test/live?access_token=wd",
      WebSocketCtor: MockWebSocket,
      audioContext: new WatchdogAudioContext(),
      mediaDevices: {
        getUserMedia: async () => ({
          getAudioTracks: () => [{ enabled: true, stop() {} }],
          getTracks: () => [{ enabled: true, stop() {} }]
        })
      }
    });
    for (let i = 0; i < 8; i++) await Promise.resolve();
    const ws2 = sockets[1];
    ws2.readyState = 1;
    ws2.onopen();
    await ws2.onmessage({ data: JSON.stringify({ setupComplete: true }) });
    await sess2.ready;
    for (let i = 0; i < 8; i++) await Promise.resolve();
    assert.equal(spCreated, 0);
    t.mock.timers.tick(1600);
    assert.equal(spCreated, 1);
  } finally {
    try { sess2?.close?.(); } catch {}
    t.mock.timers.reset();
    globalThis.AudioWorkletNode = origWorklet;
    globalThis.Blob = origBlob;
    globalThis.URL = origURL;
  }
});

test("server integration: Gemini TTS stays independent, Oti cannot use Gemini Live when OpenAI is absent", async (t) => {
  const pcm = Buffer.from([12, 0, 24, 0, 36, 0, 48, 0]);
  const seen = [];
  const fakeGem = http.createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) : null;
    seen.push({ url: req.url, key: req.headers["x-goog-api-key"], body });
    if (req.url.endsWith("/v1beta/auth_tokens")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ name: "auth_tokens/live-srv-1", expireTime: "2026-12-12T22:00:00Z" }));
      return;
    }
    if (req.url.includes(":generateContent")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        candidates: [{
          content: {
            parts: [{ inlineData: { mimeType: "audio/L16;codec=pcm;rate=24000", data: pcm.toString("base64") } }]
          }
        }]
      }));
      return;
    }
    res.writeHead(404);
    res.end("{}");
  });
  fakeGem.listen(0, "127.0.0.1");
  await once(fakeGem, "listening");
  const gemBase = "http://127.0.0.1:" + fakeGem.address().port;

  const dir = mkdtempSync(join(tmpdir(), "gitmapp-gemlive-"));
  const child = spawn(process.execPath, [serverFile], {
    env: {
      ...process.env,
      PORT: "0",
      DB_PATH: join(dir, "db"),
      SECRET: randomBytes(32).toString("hex"),
      GITHUB_CLIENT_ID: "",
      GOOGLE_CLIENT_ID: "",
      OPENAI_API_KEY: "",
      TTS_API_KEY: "",
      GEMINI_API_KEY: "gem-srv-key",
      TEST_GEMINI_TTS_BASE: gemBase
    },
    stdio: ["ignore", "pipe", "pipe"]
  });
  t.after(async () => {
    fakeGem.close();
    if (child.exitCode === null) {
      const ended = once(child, "exit");
      child.kill();
      await ended;
    }
    rmSync(dir, { recursive: true, force: true });
  });
  const ready = await Promise.race([
    once(child.stdout, "data").then(([b]) => b.toString()),
    once(child, "exit").then(() => { throw new Error("API başlamadı"); })
  ]);
  const port = ready.match(/API :(\d+)/)[1];
  const baseUrl = "http://127.0.0.1:" + port;

  const health = await (await fetch(baseUrl + "/api/health")).json();
  assert.equal(health.tts, true);
  assert.equal(health.geminiLive, true);

  const ttsResp = await fetch(baseUrl + "/api/ai/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: "Merhaba Dot.", voice: "nova" })
  });
  assert.equal(ttsResp.status, 200);
  assert.equal(ttsResp.headers.get("content-type"), "audio/wav");
  assert.equal(ttsResp.headers.get("x-tts-provider"), "gemini");
  const wavBytes = Buffer.from(await ttsResp.arrayBuffer());
  assert.equal(wavBytes.subarray(0, 4).toString("ascii"), "RIFF");

  const reg = async (email) => (await (await fetch(baseUrl + "/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "sifre-12345", name: email.split("@")[0] })
  })).json()).token;

  await reg("first-admin@example.test");
  const memberToken = await reg("member-dot@example.test");

  const unauthLive = await fetch(baseUrl + "/api/dot/live-token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ screen: "ana" })
  });
  assert.equal(unauthLive.status, 401);

  const stateRes = await (await fetch(baseUrl + "/api/dot/state", {
    headers: { Authorization: "Bearer " + memberToken }
  })).json();
  assert.equal(stateRes.voice, false);
  assert.equal(stateRes.voiceEngine, null);
  assert.deepEqual(stateRes.voiceProviders, { geminiLive: false, openaiRealtime: false });
  assert.equal(stateRes.engine.label, "Oti");
  assert.equal(stateRes.engine.provider, "openai");

  const liveTokRes = await fetch(baseUrl + "/api/dot/live-token", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + memberToken },
    body: JSON.stringify({ screen: "beceriler" })
  });
  assert.equal(liveTokRes.status, 503);
  const liveJson = await liveTokRes.json();
  assert.equal(liveJson.token, undefined);
  assert.equal(liveJson.wsUrl, undefined);

  const forbiddenAdmin = await fetch(baseUrl + "/api/admin/dot/live-token", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + memberToken },
    body: JSON.stringify({ screen: "yonetim" })
  });
  assert.equal(forbiddenAdmin.status, 403);
});
