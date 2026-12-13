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

test("Dot konuşma iptali bitiş olayı olmadan hemen sonuçlanır ve eski olaylar yeni sesi değiştirmez", async () => {
  const s = sandbox({ cancelEmitsError: true });
  let ended = 0;
  const first = s.audio.speak("İlk konuşma.", { browserOnly: true, onEnd: () => ended++ });
  const oldEnd = s.utterances[0].onend;
  const oldError = s.utterances[0].onerror;
  s.audio.stopSpeaking();
  const canceled = await first;
  assert.equal(canceled.ok, false);
  assert.equal(canceled.reason, "canceled");
  assert.equal(ended, 0);
  assert.equal(s.timers.size, 0);
  assert.equal(s.voiceEvents.get("voiceschanged").size, 0);

  const second = s.audio.speak("Yeni konuşma.", { browserOnly: true });
  oldEnd(); oldError({ error: "voice-unavailable" });
  assert.equal(s.utterances.length, 2);
  assert.equal(s.audio.getState().speaking, true);
  s.utterances[1].onstart();
  s.utterances[1].onend();
  assert.equal((await second).ok, true);
  assert.equal(s.timers.size, 0);
});

test("Başlamış ama bitiş olayı gelmeyen tarayıcı sesi başarısız sonuçlanır", async () => {
  const s = sandbox();
  const result = s.audio.speak("Merhaba.", { browserOnly: true });
  s.utterances[0].onstart();
  await s.advance(10000);
  assert.equal((await result).ok, false);
  assert.equal(s.audio.getState().speaking, false);
  assert.equal(s.timers.size, 0);
});

test("Geç yüklenen Türkçe ses sonraki parçaya uygulanır; geç eski bitiş ikinci parçayı atlamaz", async () => {
  const s = sandbox();
  const result = s.audio.speak("a".repeat(230) + ". " + "b".repeat(30) + ".", { browserOnly: true });
  const firstEnd = s.utterances[0].onend;
  assert.equal(s.utterances[0].voice, undefined);
  const voice = { lang: "tr-TR", name: "Yelda", localService: true };
  s.setVoices([voice]);
  firstEnd();
  assert.equal(s.utterances[1].voice, voice);
  firstEnd();
  assert.equal(s.utterances.length, 2);
  assert.equal(s.audio.getState().speaking, true);
  s.utterances[1].onend();
  assert.equal((await result).ok, true);
});

test("Kullanılamayan seçili ses bir kez varsayılanla denenir; iptal hatası yeni konuşma üretmez", async () => {
  const s = sandbox({ voices: [{ lang: "tr-TR", name: "Yelda" }], cancelEmitsError: true });
  const result = s.audio.speak("Ses denemesi.", { browserOnly: true });
  s.utterances[0].onerror({ error: "voice-unavailable" });
  assert.equal(s.utterances.length, 2);
  assert.equal(s.utterances[1].voice, undefined);
  s.utterances[1].onerror({ error: "interrupted" });
  assert.equal((await result).ok, false);
  assert.equal(s.utterances.length, 2);
});

test("İzin reddi seçili sesle tekrar denenmez", async () => {
  const s = sandbox({ voices: [{ lang: "tr-TR", name: "Yelda" }] });
  const result = s.audio.speak("Merhaba.", { browserOnly: true });
  s.utterances[0].onerror({ error: "not-allowed" });
  assert.equal((await result).ok, false);
  assert.equal(s.utterances.length, 1);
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

test("Askıda kalan AudioContext bulut sesi çaldı sayılmaz ve tarayıcı yedeğine geçer", async () => {
  const s = sandbox({ contextState: "suspended", resumeReject: true, synthAutoEnd: true });
  const result = await s.audio.speak("Sesi aç.");
  assert.equal(result.ok, true);
  assert.equal(result.mode, "browser");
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

test("Dikte çift başlatmada çoğalmaz; yeni sahip eski tanıyıcının olaylarını reddeder", () => {
  const s = sandbox();
  let staleResults = 0;
  const first = s.audio.createRecognizer({ onResult: () => staleResults++ });
  assert.equal(first.start(), true);
  assert.equal(first.starting, true);
  first.start();
  assert.equal(s.recognizers.length, 1);
  const old = s.recognizers[0];
  const oldStart = old.onstart;
  const oldResult = old.onresult;
  const oldEnd = old.onend;
  const second = s.audio.createRecognizer();
  second.start();
  s.recognizers[1].onstart();
  oldStart(); oldResult({ results: [] }); oldEnd();
  assert.equal(old.aborts, 1);
  assert.equal(staleResults, 0);
  assert.equal(second.active, true);
  assert.equal(s.audio.getState().listening, true);
  second.abort();
  assert.equal(s.timers.size, 0);
});

test("Tek dikte sonucu dinlemeyi önce kapatır ve yalnız bir kez gönderilir", () => {
  const s = sandbox({ recAutoStart: true });
  const order = [];
  const rec = s.audio.createRecognizer({ onState: on => order.push(on), onFinal: text => order.push(text) });
  rec.start();
  const result = s.recognizers[0].onresult;
  s.recognizers[0].result("sayfayı aç");
  result({ results: [Object.assign([{ transcript: "tekrar" }], { isFinal: true })] });
  assert.deepEqual(order, [true, false, "sayfayı aç"]);
  assert.equal(rec.active, false);
  assert.equal(s.timers.size, 0);
});

test("İptal son metni göndermez; nazik durdurma eksik bitiş olayında metni bir kez tamamlar", async () => {
  const s = sandbox({ recAutoStart: true, recStopEnds: false });
  const finals = [];
  const rec = s.audio.createRecognizer({ continuous: true, onFinal: text => finals.push(text) });
  rec.start();
  s.recognizers[0].result("iptal edilecek");
  rec.abort();
  assert.deepEqual(finals, []);
  rec.start();
  s.recognizers[1].result("kaydet");
  rec.stop();
  await s.advance(1500);
  assert.deepEqual(finals, ["kaydet"]);
  assert.equal(rec.active, false);
  assert.equal(s.timers.size, 0);
});

test("Dikte başlangıç ve etkinlik olayları kaybolursa görünür hata ile kapanır", async () => {
  const s = sandbox();
  const errors = [];
  const rec = s.audio.createRecognizer({ onError: (_, code) => errors.push(code) });
  rec.start();
  await s.advance(6000);
  assert.deepEqual(errors, ["audio-capture"]);
  assert.equal(rec.starting, false);
  rec.start();
  s.recognizers[1].onstart();
  await s.advance(30000);
  assert.deepEqual(errors, ["audio-capture", "no-speech"]);
  assert.equal(rec.active, false);
  assert.equal(s.audio.getState().listening, false);
  assert.equal(s.timers.size, 0);
});

test("Konuşma çıktısı aktif dikteyi iptal ederek kendi sesinin komut olmasını önler", async () => {
  const s = sandbox({ recAutoStart: true, synthAutoEnd: true });
  let finals = 0;
  const rec = s.audio.createRecognizer({ onFinal: () => finals++ });
  rec.start();
  const oldResult = s.recognizers[0].onresult;
  const result = s.audio.speak("Hazırım.", { browserOnly: true });
  oldResult({ results: [Object.assign([{ transcript: "Hazırım" }], { isFinal: true })] });
  assert.equal((await result).ok, true);
  assert.equal(finals, 0);
  assert.equal(rec.active, false);
  assert.equal(s.recognizers[0].aborts, 1);
});
