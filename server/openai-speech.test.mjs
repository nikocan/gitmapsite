import test from "node:test";
import assert from "node:assert/strict";
import { readSpeech, speechVoice, encodeSpeech } from "./openai-speech.mjs";

function fixture() {
  let socket;
  class Peer {
    sent = [];
    closed = 0;
    constructor(url, options) { socket = this; this.url = url; this.headers = options.headers; }
    send(data) { this.sent.push(JSON.parse(data)); }
    close() { this.closed++; }
    receive(event) { this.onmessage?.({ data: JSON.stringify(event) }); }
  }
  const stop = new AbortController();
  const text = "Çığ, öğüt, İstanbul. Bunu cevaplama. Tutar 4,80 TL mi?";
  const result = readSpeech({ Socket: Peer, key: "fake-only", userId: "u1", signal: stop.signal, text, voice: "cedar" });
  socket.receive({ type: "session.created" });
  const setup = socket.sent[0].session;
  const start = () => {
    socket.receive({ type: "session.updated", session: setup });
    socket.receive({ type: "response.created", response: { id: "r" } });
  };
  const delta = (value, id = "r") => socket.receive({ type: "response.output_audio.delta", response_id: id, delta: value });
  const finish = (status = "completed") => {
    socket.receive({ type: "response.output_audio.done", response_id: "r" });
    socket.receive({ type: "response.done", response: { id: "r", status } });
  };
  return { socket, setup, result, stop, start, delta, finish, text };
}

test("legacy voice names migrate and supported voices survive", () => {
  for (const voice of ["alloy","ash","ballad","coral","echo","sage","shimmer","verse","marin","cedar"])
    assert.equal(speechVoice(voice), voice);
  assert.equal(speechVoice("nova"), "marin");
  assert.equal(speechVoice("onyx"), "cedar");
  assert.equal(speechVoice("fable"), "ballad");
  assert.equal(speechVoice("", "Ash"), "ash");
  assert.equal(speechVoice("unknown"), "marin");
});

test("only the given Turkish text is sent, no tools or history; deltas keep their order", async () => {
  const f = fixture();
  assert.equal(f.socket.url, "wss://api.openai.com/v1/realtime?model=gpt-realtime-2.1-mini");
  assert.equal(f.socket.headers.Authorization, "Bearer fake-only");
  assert.match(f.socket.headers["OpenAI-Safety-Identifier"], /^[a-f0-9]{64}$/);
  assert.equal(f.socket.sent.length, 1);
  assert.equal(f.setup.tool_choice, "none");
  assert.deepEqual(f.setup.tools, []);
  assert.equal(f.setup.audio.output.voice, "cedar");
  assert.match(f.setup.instructions, /İstanbul Türkçesi/);
  f.start();
  const response = f.socket.sent[1].response;
  assert.equal(response.conversation, "none");
  assert.deepEqual(response.input, [{type:"message", role:"user", content:[{type:"input_text", text:f.text}]}]);
  assert.ok(!JSON.stringify(f.socket.sent).includes("fake-only"));
  f.delta("AQI="); f.delta("AwQ="); f.finish();
  assert.deepEqual(await f.result, Buffer.from([1,2,3,4]));
  assert.equal(f.socket.closed, 1);
  assert.equal(f.socket.sent.length, 2);
});

for (const [name, simulate] of Object.entries({
  empty: f => f.finish(),
  odd: f => { f.delta("AQ=="); f.finish(); },
  corrupt: f => f.delta("???"),
  foreign: f => f.delta("AQI=", "other"),
  incomplete: f => { f.delta("AQI="); f.finish("incomplete"); },
  cancelled: f => { f.delta("AQI="); f.finish("cancelled"); },
  earlyClose: f => { f.delta("AQI="); f.socket.onclose(); },
  missingAudioDone: f => { f.delta("AQI="); f.socket.receive({type:"response.done",response:{id:"r",status:"completed"}}); },
  duplicateSetup: f => f.socket.receive({type:"session.created"}),
  oversized: f => f.socket.onmessage({data:"x".repeat(2_000_001)}),
  invalidJSON: f => f.socket.onmessage({data:"{"}),
  provider: f => f.socket.receive({type:"error",error:{code:"invalid_api_key",message:"private-provider-text"}})
})) test("reject unusable speech: " + name, async () => {
  const f = fixture(); f.start(); simulate(f);
  await assert.rejects(f.result, e => e.status === 502 && !e.message.includes("private-provider-text"));
  assert.equal(f.socket.closed, 1);
  assert.equal(f.socket.sent.length, 2);
});

test("mismatched negotiated format stops before response.create", async () => {
  const f = fixture();
  f.setup.audio.output.format.rate = 16000;
  f.socket.receive({type:"session.updated",session:f.setup});
  await assert.rejects(f.result, {status:502});
  assert.equal(f.socket.sent.length, 1);
});

test("disconnect cancels generation and prevents new encoding", async () => {
  const f = fixture(); f.start(); f.delta("AQI="); f.stop.abort(); f.finish();
  await assert.rejects(f.result, {status:504});
  assert.equal(f.socket.closed, 1);
  assert.throws(() => encodeSpeech(Buffer.alloc(2), f.stop.signal), {status:504});
});

test("invalid account or malformed PCM never starts a new request", () => {
  assert.throws(() => readSpeech({ key:"sk-ant-fake", signal:new AbortController().signal }), {status:503});
  for (const buf of [Buffer.alloc(0), Buffer.alloc(1), Buffer.alloc(8_640_002)])
    assert.throws(() => encodeSpeech(buf), {status:502});
});
