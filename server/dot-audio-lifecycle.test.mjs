import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../spectrum/dot-audio.js", import.meta.url), "utf8");
const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

function sandbox(options = {}) {
  let now = 0;
  let nextTimer = 0;
  let voices = options.voices || [];
  const timers = new Map();
  const utterances = [];
  const recognizers = [];
  const contexts = [];
  const sources = [];
  const requests = [];
  const events = new Map();
  const voiceEvents = new Map();
  const store = new Map();
  const setTimer = (fn, ms = 0, interval = false) => {
    const id = ++nextTimer;
    timers.set(id, { fn, at: now + ms, ms, interval });
    return id;
  };
  const on = (map, name, fn) => { if (!map.has(name)) map.set(name, new Set()); map.get(name).add(fn); };
  const emit = (map, name, detail) => { for (const fn of map.get(name) || []) fn(detail); };

  class Recognition {
    constructor() { this.starts = 0; this.aborts = 0; this.stops = 0; recognizers.push(this); }
    start() { this.starts++; if (options.recAutoStart) this.onstart?.(); }
    abort() { this.aborts++; this.onerror?.({ error: "aborted" }); this.onend?.(); }
    stop() { this.stops++; if (options.recStopEnds !== false) this.onend?.(); }
    result(text, final = true) {
      this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal: final })] });
    }
  }
  class AudioContext {
    constructor() { this.state = options.contextState || "running"; this.currentTime = 0; this.destination = {}; this.listeners = new Map(); contexts.push(this); }
    resume() {
      if (options.resumeReject) return Promise.reject(new Error("gesture required"));
      if (options.resumeHangs) return new Promise(() => {});
      if (options.resumeRunning) this.state = "running";
      return Promise.resolve();
    }
    decodeAudioData() { return Promise.resolve({ duration: 2 }); }
    createBufferSource() {
      const node = { starts: 0, stops: 0, disconnects: 0, connect() {}, disconnect() { this.disconnects++; },
        start() { this.starts++; if (options.bufferAutoEnd) queueMicrotask(() => this.onended?.()); },
        stop() { this.stops++; this.onended?.(); } };
      sources.push(node);
      return node;
    }
    createAnalyser() {
      return { fftSize: 256, connect() {}, disconnect() {}, getFloatTimeDomainData(samples) {
        for (let i = 0; i < samples.length; i++) samples[i] = i % 2 ? -0.2 : 0.2;
      } };
    }
    addEventListener(name, fn) { on(this.listeners, name, fn); }
    removeEventListener(name, fn) { this.listeners.get(name)?.delete(fn); }
    interrupt() { this.state = "interrupted"; emit(this.listeners, "statechange", {}); }
  }
  const synth = {
    speaking: false, pending: false, cancelCount: 0,
    getVoices: () => voices,
    addEventListener(name, fn) { on(voiceEvents, name, fn); },
    removeEventListener(name, fn) { voiceEvents.get(name)?.delete(fn); },
    resume() {},
    cancel() { this.cancelCount++; if (options.cancelEmitsError) utterances.at(-1)?.onerror?.({ error: "interrupted" }); },
    speak(u) {
      utterances.push(u);
      if (options.synthAutoEnd) queueMicrotask(() => { u.onstart?.(); u.onend?.(); });
    }
  };
  const win = {
    AbortController,
    Float32Array,
    localStorage: { getItem: key => store.get(key) || null, setItem: (key, value) => store.set(key, value) },
    SpeechRecognition: Recognition,
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    speechSynthesis: options.noSynth ? null : synth,
    AudioContext,
    setTimeout: (fn, ms) => setTimer(fn, ms), clearTimeout: id => timers.delete(id),
    setInterval: (fn, ms) => setTimer(fn, ms, true), clearInterval: id => timers.delete(id),
    addEventListener: (name, fn) => on(events, name, fn),
    dispatchEvent: ev => emit(events, ev.type, ev),
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
    fetch: (url, init) => {
      requests.push({ url, init });
      if (options.fetchHangs) return new Promise(() => {});
      return Promise.resolve({ ok: true, status: 200, blob: async () => ({ size: 4, arrayBuffer: async () => new ArrayBuffer(4) }) });
    }
  };
  win.window = win;
  win.globalThis = win;
  vm.runInNewContext(source, win);
  return {
    audio: win.GitmappDotAudio, win, timers, utterances, recognizers, sources, contexts, requests, synth, voiceEvents,
    setVoices(next) { voices = next; emit(voiceEvents, "voiceschanged", {}); },
    async advance(ms) {
      const target = now + ms;
      for (;;) {
        const next = [...timers.entries()].filter(([, timer]) => timer.at <= target).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        const [id, timer] = next;
        now = timer.at;
        if (timer.interval) timer.at += timer.ms;
        else timers.delete(id);
        timer.fn();
        await flush();
      }
      now = target;
      await flush();
    }
  };
}

test("Eski browserOnly tercihi dahi yalnız Antigravity bulut sesini kullanır", async () => {
  const s = sandbox({ bufferAutoEnd: true, synthAutoEnd: true });
  const result = await s.audio.speak("Aynı asistanın yanıtı.", { browserOnly: true });
  assert.equal(result.ok, true);
  assert.equal(s.requests.length, 1);
  assert.equal(s.requests[0].url, "/api/ai/tts");
  assert.equal(s.utterances.length, 0);
  assert.equal(s.recognizers.length, 0);
});

test("İptal edilen bulut sesinin geç bitişi sonraki konuşmayı durduramaz", async () => {
  const s = sandbox();
  const first = s.audio.speak("Birinci yanıt."); await flush();
  const oldEnd = s.sources[0].onended;
  s.audio.stopSpeaking(); assert.equal((await first).reason, "canceled");
  const second = s.audio.speak("İkinci yanıt."); await flush();
  oldEnd?.();
  assert.equal(s.audio.getState().speaking, true);
  s.sources[1].onended();
  assert.equal((await second).ok, true);
  assert.equal(s.utterances.length, 0);
  assert.equal(s.timers.size, 0);
});

test("Eski dikte API'si tarayıcı tanıyıcısı oluşturmaz; görünür Antigravity yönlendirmesi döner", () => {
  const s = sandbox(), errors = [];
  const recognition = s.audio.createRecognizer({ onError: value => errors.push(value) });
  assert.equal(recognition.supported, false);
  assert.equal(recognition.start(), false);
  assert.equal(s.recognizers.length, 0);
  assert.match(String(errors[0]), /Antigravity/);
  assert.equal(s.audio.getState().speechSupported, false);
});

test("Sürmekte olan bulut isteği iptal edilince ses beklemesi ve zamanlayıcısı temizlenir", async () => {
  const s = sandbox({ fetchHangs: true });
  const result = s.audio.speak("Bekleyen yanıt.");
  s.audio.stopSpeaking();
  assert.equal((await result).reason, "canceled");
  assert.equal(s.requests[0].init.signal.aborted, true);
  assert.equal(s.timers.size, 0);
  assert.equal(s.utterances.length, 0);
});

test("Askıda kalan AudioContext bulut sesi çaldı sayılmaz ve başka ses sağlayıcısına geçmez", async () => {
  const s = sandbox({ contextState: "suspended", resumeReject: true, synthAutoEnd: true });
  const result = await s.audio.speak("Sesi aç.");
  assert.equal(result.ok, false);
  assert.equal(s.utterances.length, 0);
  assert.equal(s.sources.length, 0);
  assert.equal(s.timers.size, 0);
});

test("AudioContext resume yanıtı gelmese bile başlatma bekleyişi sınırlıdır", async () => {
  const s = sandbox({ contextState: "suspended", resumeHangs: true, noSynth: true });
  const result = s.audio.speak("Sesi aç.");
  await flush();
  await s.advance(2500);
  assert.equal((await result).ok, false);
  assert.equal(s.sources.length, 0);
});

test("Bulut ses düzeyi gerçek örneklerden hesaplanır ve iptalde ölçüm durur", async () => {
  const s = sandbox();
  const result = s.audio.speak("Ses dalgası.");
  await flush();
  assert.equal(s.sources.length, 1);
  await s.advance(50);
  assert.equal(s.audio.getState().levelSource, "output");
  assert.ok(Math.abs(s.audio.getState().level - 0.7) < 0.001);
  s.audio.stopSpeaking();
  assert.equal((await result).ok, false);
  assert.equal(s.sources[0].stops, 1);
  assert.equal(s.audio.getState().level, 0);
  assert.equal(s.timers.size, 0);
});

test("Bulut kaynak bitiş olayı kaybolduğunda watchdog başarı bildirmez", async () => {
  const s = sandbox({ noSynth: true });
  const result = s.audio.speak("Ses denemesi.");
  await flush();
  await s.advance(4500);
  assert.equal((await result).ok, false);
  assert.equal(s.sources[0].stops, 1);
  assert.equal(s.timers.size, 0);
});

test("Sistem ses kesintisi açık bulut kaynağını durdurur", async () => {
  const s = sandbox({ noSynth: true });
  const result = s.audio.speak("Kesinti denemesi.");
  await flush();
  s.contexts[0].interrupt();
  assert.equal((await result).ok, false);
  assert.equal(s.sources[0].stops, 1);
  assert.equal(s.timers.size, 0);
});

test("Oti always routes cloud TTS through Antigravity gitmapp, ignoring legacy openai or unknown provider hints", async () => {
  const s = sandbox({ bufferAutoEnd: true });
  s.win.__gmConversation = { getContext: () => ({provider:"openai"}) };
  assert.equal((await s.audio.speak("Özel yanıt")).ok, true);
  assert.equal((await s.audio.speak("Merhaba",{provider:"unknown"})).ok, true);
  assert.equal((await s.audio.speak("Özel yanıt",{token:"local-user",voice:"coral"})).ok,true);
  assert.equal(s.requests.length,3);
  assert.equal(s.requests[0].init.headers.Authorization, undefined);
  assert.deepEqual(JSON.parse(s.requests[0].init.body),{text:"Özel yanıt",provider:"gitmapp",acceptWav:true});
  assert.deepEqual(JSON.parse(s.requests[1].init.body),{text:"Merhaba",provider:"gitmapp",acceptWav:true});
  assert.equal(s.requests[2].init.headers.Authorization,"Bearer local-user");
  assert.deepEqual(JSON.parse(s.requests[2].init.body),{text:"Özel yanıt",provider:"gitmapp",acceptWav:true,voice:"coral"});
});
