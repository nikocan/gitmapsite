import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const source = readFileSync(new URL("../spectrum/openai-realtime.js", import.meta.url), "utf8");
const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
const deferred = () => { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; };
function fixture(t, options = {}) {
  const peers = [], tracks = [], requests = [], states = [], inputs = [], outputs = [], errors = [], sent = [], timers = new Map();
  let now = 0, timerId = 0;
  const track = { enabled: true, stopped: 0, stop() { this.stopped++; } }; tracks.push(track);
  const stream = { getTracks: () => [track], getAudioTracks: () => [track] };
  const audio = { play: async () => {}, pause() { this.paused = true; }, srcObject: null };
  class Peer {
    constructor() { this.connectionState = "new"; peers.push(this); }
    addTrack() {}
    createDataChannel() { return this.channel = { readyState: "connecting", send: text => sent.push(JSON.parse(text)), close() { this.readyState = "closed"; } }; }
    async createOffer() { return { type: "offer", sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111" }; }
    async setLocalDescription(value) { this.localDescription = value; }
    async setRemoteDescription(value) { this.remoteDescription = value; if (!options.holdReady) this.open(); }
    open() { this.connectionState = "connected"; this.channel.readyState = "open"; this.channel.onopen?.(); }
    emit(event) { this.channel.onmessage?.({ data: JSON.stringify(event) }); }
    close() { this.closed = true; }
  }
  const global = {
    AbortController, console, RTCPeerConnection: Peer,
    navigator: { mediaDevices: { getUserMedia: async constraints => {
      requests.push({ constraints }); return options.microphone ? await options.microphone : stream;
    } } },
    setTimeout(fn, ms) { const id = ++timerId; timers.set(id, { fn, at: now + ms }); return id; },
    clearTimeout(id) { timers.delete(id); },
  };
  global.window = global;
  vm.runInNewContext(source, global);
  const session = global.GitmappOpenAIRealtime[options.assistant ? "createAssistantSession" : "createSession"]({ audioElement: audio,
    history: options.history,
    onState: value => states.push(value),
    onInputTranscriptFinal: (text, id) => inputs.push({ text, id }),
    onOutputTranscriptFinal: (text, id) => outputs.push({ text, id }),
    onError: error => errors.push(error),
    onToolCall: options.onToolCall,
    onPlaybackBlocked: options.onPlaybackBlocked,
    toolResponse: options.toolResponse,
    connect: async request => {
      requests.push(request);
      return options.connect ? await options.connect(request) : { provider: "openai-realtime", model: "gpt-realtime-2.1", sdp: "v=0\r\nm=audio 443 UDP/TLS/RTP/SAVPF 111" };
    },
  });
  t.after(() => session.close());
  return { session, peers, tracks, requests, states, inputs, outputs, errors, sent, timers, audio,
    async tick(ms) { now += ms; for (const [id, timer] of timers) if (timer.at <= now) { timers.delete(id); timer.fn(); } await flush(); },
  };
}
const tool = (id, message = "Listele") => ({ type: "function_call", call_id: id, name: "agent_command", arguments: JSON.stringify({ message }) });
const done = output => ({ type: "response.done", response: { status: "completed", output } });

test("Shared live voice loads the same thread silently and keeps the microphone muted until ready", async t => {
  const f = fixture(t, { holdReady: true, history: [{ role: "user", content: "Yazıda başladık" }, { role: "assistant", content: "Projeyi açtım" }] });
  await flush();
  assert.equal(f.tracks[0].enabled, false);
  assert.deepEqual(JSON.parse(JSON.stringify(f.requests[0].constraints.audio)), { echoCancellation: true, noiseSuppression: true, autoGainControl: true });
  f.session.setMuted(true); f.peers[0].open(); await f.session.ready;
  assert.equal(f.tracks[0].enabled, false);
  assert.deepEqual(f.sent.map(event => event.item.content[0]), [
    { type: "input_text", text: "Yazıda başladık" }, { type: "output_text", text: "Projeyi açtım" }
  ]);
  assert.ok(f.sent.every(event => event.type === "conversation.item.create"), "opening voice does not manufacture a new user turn or greeting");
  f.session.setMuted(false); assert.equal(f.tracks[0].enabled, true);
});

test("Input and output transcript finals deduplicate without executing text tasks", async t => {
  let tools = 0;
  const f = fixture(t, { onToolCall: async () => { tools++; } }); await f.session.ready;
  const peer = f.peers[0];
  peer.emit({ type: "conversation.item.input_audio_transcription.delta", item_id: "u1", delta: "Tahmin" });
  peer.emit({ type: "conversation.item.input_audio_transcription.completed", item_id: "u1", transcript: "Görevimi aç" });
  peer.emit({ type: "conversation.item.input_audio_transcription.completed", item_id: "u1", transcript: "Görevimi aç" });
  peer.emit({ type: "response.output_audio_transcript.delta", item_id: "a1", delta: "Açıyorum" });
  peer.emit({ type: "response.output_audio_transcript.done", item_id: "a1", transcript: "Görev ekranı hazır." });
  peer.emit({ type: "response.output_audio_transcript.done", item_id: "a1", transcript: "Görev ekranı hazır." });
  await flush();
  assert.deepEqual(f.inputs, [{ text: "Görevimi aç", id: "u1" }]);
  assert.deepEqual(f.outputs, [{ text: "Görev ekranı hazır.", id: "a1" }]);
  assert.equal(tools, 0);
  assert.equal(f.sent.length, 0);
});

test("Repeated tool IDs execute once and different calls in the same response are preserved", async t => {
  const calls = [], f = fixture(t, { onToolCall: async item => { calls.push(item.call_id); return { ok: true }; }, toolResponse: { tools: [], tool_choice: "none" } });
  await f.session.ready;
  f.peers[0].emit(done([tool("c1"), tool("c1"), tool("c2")])); await flush();
  f.peers[0].emit(done([tool("c1")])); await flush();
  assert.deepEqual(calls, ["c1", "c2"]);
  assert.equal(f.sent.filter(event => event.item?.type === "function_call_output").length, 2);
  const responses = f.sent.filter(event => event.type === "response.create");
  assert.equal(responses.length, 1);
  assert.deepEqual(responses[0].response, { tools: [], tool_choice: "none" });
});

test("Closing pending tools prevents late output or a second response", async t => {
  const gate = deferred(); let count = 0;
  const f = fixture(t, { onToolCall: async () => { count++; return await gate.promise; } }); await f.session.ready;
  f.peers[0].emit(done([tool("pending")])); f.peers[0].emit(done([tool("pending")])); await flush();
  assert.equal(count, 1);
  f.session.close(); gate.resolve({ ok: true }); await flush();
  assert.equal(f.sent.length, 0);
  assert.equal(f.tracks[0].stopped, 1);
  assert.equal(f.peers[0].closed, true);
  assert.equal(f.timers.size, 0);
});

test("Closing preserves received output once, ignores unfinished input and detaches old events", async t => {
  const f = fixture(t); await f.session.ready;
  const late = f.peers[0].channel.onmessage;
  f.peers[0].emit({ type: "response.output_audio_transcript.delta", item_id: "a", delta: "Duyulmuş yanıt" });
  f.peers[0].emit({ type: "conversation.item.input_audio_transcription.delta", item_id: "u", delta: "Bitmemiş giriş" });
  f.session.close(); f.session.close();
  late({ data: JSON.stringify({ type: "response.output_audio_transcript.done", item_id: "a", transcript: "Geç eski yanıt" }) });
  assert.deepEqual(f.outputs, [{ text: "Duyulmuş yanıt", id: "a" }]);
  assert.equal(f.inputs.length, 0);
  assert.equal(f.audio.paused, true);
  assert.equal(f.peers[0].channel.onmessage, null);
});

test("Cancelling setup aborts the application SDP request and ignores a late answer", async t => {
  const gate = deferred(); const f = fixture(t, { connect: () => gate.promise }); await flush();
  const request = f.requests.find(item => item.sdp);
  f.session.close(); await assert.rejects(f.session.ready, { name: "AbortError" });
  assert.equal(request.signal.aborted, true);
  gate.resolve({ provider: "openai-realtime", sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111" }); await flush();
  assert.equal(f.peers[0].remoteDescription, undefined);
  assert.equal(f.tracks[0].stopped, 1);
});

test("Late microphone permission after timeout is closed without making a provider request", async t => {
  const gate = deferred(), track = { stopped: 0, stop() { this.stopped++; } };
  const f = fixture(t, { microphone: gate.promise }); await flush(); await f.tick(25000);
  await assert.rejects(f.session.ready, /zamanında/);
  gate.resolve({ getTracks: () => [track], getAudioTracks: () => [track] }); await flush();
  assert.equal(track.stopped, 1);
  assert.equal(f.requests.filter(item => item.sdp).length, 0);
  assert.equal(f.errors.length, 1);
});

test("Unsupported provider response closes instead of choosing browser or another model", async t => {
  const f = fixture(t, { connect: async () => ({ provider: "gemini-live", sdp: "v=0\r\n" }) });
  await assert.rejects(f.session.ready, /geçerli/);
  assert.equal(f.requests.filter(item => item.sdp).length, 1);
  assert.equal(f.session.active, false);
  assert.equal(f.tracks[0].stopped, 1);
});

test("Network disconnect grace is bounded and typed messages stay inside the current session", async t => {
  const f = fixture(t); await f.session.ready;
  assert.equal(f.session.sendText("Aynı konuşmada devam et"), true);
  assert.equal(f.sent.filter(event => event.type === "response.create").length, 1);
  f.peers[0].connectionState = "disconnected"; f.peers[0].onconnectionstatechange();
  await f.tick(4999); assert.equal(f.session.active, true);
  await f.tick(1); assert.equal(f.session.active, false);
  assert.equal(f.session.sendText("Kapalı"), false);
  assert.equal(f.tracks[0].stopped, 1);
});

test("Persona greets without tools, supports playback recovery and returns only the scoped reply", async t => {
  let blocked = 0, calls = 0;
  const f = fixture(t, { assistant:true, onPlaybackBlocked:()=>blocked++, toolResponse:{tools:[],tool_choice:"none"},
    onToolCall:async () => { calls++; return {reply:"Hazırım",home:{mail:["private"]},agent:{records:["private"]}}; } });
  await f.session.ready;
  assert.equal(f.sent[0].type,"response.create");
  assert.equal(f.sent[0].response.tool_choice,"none");
  f.audio.play = async () => { throw new Error("autoplay"); };
  f.peers[0].ontrack({streams:[{}]});
  await flush();
  assert.equal(blocked,1);
  f.audio.play = async () => {};
  assert.equal(await f.session.resumeAudio(),true);
  f.peers[0].emit(done([]));
  f.peers[0].emit(done([tool("call1")]));
  await flush();
  assert.equal(calls,1);
  assert.deepEqual(JSON.parse(f.sent[1].item.output),{reply:"Hazırım"});
  assert.equal(f.sent[2].response.tool_choice,"none");
  f.peers[0].emit({type:"response.done",response:{status:"failed"}});
  assert.equal(f.session.active,false);
  assert.equal(f.tracks[0].stopped,1);
  assert.equal(f.errors.length,1);
});
