import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function makeAudioSandbox({ ttsStatus = 200, voices = [] } = {}) {
  const storage = new Map([["gms_tok", JSON.stringify("tok-secret-v6118")]]);
  const oscLog = [];
  const fetchCalls = [];
  const spoken = [];
  const timers = new Map();
  let lastRec = null;
  let nextTimer = 1;

  class FakeAudioCtx {
    constructor() {
      this.state = "running";
      this.currentTime = 0;
      this.destination = {};
    }
    resume() { return Promise.resolve(); }
    createOscillator() {
      const node = {
        type: "sine",
        frequency: { value: 0, setValueAtTime(v) { this.value = v; }, exponentialRampToValueAtTime() {} },
        connect() {},
        start(t) { oscLog.push({ op: "start", freq: node.frequency.value, t }); },
        stop() { oscLog.push({ op: "stop" }); }
      };
      return node;
    }
    createGain() {
      return {
        gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {}
      };
    }
  }

  class FakeSpeechSynthesisUtterance {
    constructor(text) {
      this.text = text;
      this.lang = "";
      this.rate = 1;
      this.pitch = 1;
      this.voice = null;
      this.onend = null;
      this.onerror = null;
    }
  }

  class FakeSpeechRecognition {
    constructor() {
      this.lang = "";
      this.interimResults = false;
      this.continuous = false;
      this.onstart = null;
      this.onresult = null;
      this.onerror = null;
      this.onend = null;
      lastRec = this;
    }
    start() { this.onstart?.(); }
    stop() { this.onend?.(); }
  }

  const ctx = {
    URL,
    Blob,
    SpeechSynthesisUtterance: FakeSpeechSynthesisUtterance,
    localStorage: {
      getItem: k => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v))
    },
    fetch: async (url, init = {}) => {
      fetchCalls.push({ url: String(url), init });
      if (ttsStatus !== 200) return new Response("unavailable", { status: ttsStatus });
      return new Response(new Uint8Array([73, 68, 51, 3]), { status: 200, headers: { "Content-Type": "audio/mpeg" } });
    },
    Audio: class {
      constructor(src) { this.src = src; }
      play() {
        queueMicrotask(() => this.onended?.());
        return Promise.resolve();
      }
      pause() {}
    },
    setInterval: (fn, ms) => { const id = nextTimer++; timers.set(id, { fn, ms }); return id; },
    clearInterval: id => { timers.delete(id); },
    setTimeout: (fn) => { const id = nextTimer++; timers.set(id, { fn }); return id; },
    clearTimeout: id => { timers.delete(id); }
  };

  ctx.window = ctx;
  ctx.globalThis = ctx;
  ctx.GMS_CONFIG = { api: "https://api.gitmapp.test" };
  ctx.AudioContext = FakeAudioCtx;
  ctx.SpeechRecognition = FakeSpeechRecognition;
  ctx.URL.createObjectURL = () => "blob:mock-tts-audio";
  ctx.URL.revokeObjectURL = () => {};
  ctx.speechSynthesis = {
    getVoices: () => voices,
    cancel: () => {},
    speak: u => {
      spoken.push(u);
      queueMicrotask(() => u.onend?.());
    }
  };

  const code = fs.readFileSync(path.join(ROOT, "spectrum/dot-audio.js"), "utf8");
  vm.runInNewContext(code, ctx);
  return { ctx, storage, oscLog, fetchCalls, spoken, timers, getLastRec: () => lastRec };
}

test("v6.118.0: GitmappDotAudio ses ipuçları, düşünme harmonikleri, bulut TTS -> tr-TR SpeechSynthesis yedeği ve dikte temizliği", async () => {
  const s1 = makeAudioSandbox({ ttsStatus: 200 });
  const audio1 = s1.ctx.GitmappDotAudio.createDotAudio(s1.ctx);

  assert.equal(audio1.isMuted(), false);
  audio1.setMuted(true);
  assert.equal(s1.storage.get("gm.dot.muted"), "1");
  assert.equal(audio1.isMuted(), true);
  audio1.setMuted(false);

  audio1.cue("wake");
  audio1.cue("preview");
  audio1.cue("done");
  assert.ok(s1.oscLog.length >= 3);

  audio1.startThinking();
  assert.ok(s1.timers.size >= 1);
  audio1.stopThinking();

  const okCloud = await audio1.speak("Merhaba Gitmapp, canlı ön izleme hazır.");
  assert.equal(okCloud.ok, true);
  assert.equal(okCloud.mode, "cloud");
  assert.equal(s1.fetchCalls.length, 1);
  assert.equal(s1.fetchCalls[0].url, "https://api.gitmapp.test/api/ai/tts");
  assert.equal(s1.fetchCalls[0].init.headers.Authorization, "Bearer tok-secret-v6118");

  // Bulut TTS başarısız olduğunda (503) ve getVoices() boş döndüğünde bile tr-TR ile okumalı; ikinci denemede 503 bekleme süresi nedeniyle ağa çıkmamalı
  const s2 = makeAudioSandbox({ ttsStatus: 503, voices: [] });
  const audio2 = s2.ctx.GitmappDotAudio.createDotAudio(s2.ctx);
  const okFallback = await audio2.speak("Yedek Türkçe ses denemesi.");
  assert.equal(okFallback.ok, true);
  assert.equal(okFallback.mode, "browser");
  assert.equal(s2.fetchCalls.length, 1);
  assert.equal(s2.spoken.length, 1);
  assert.equal(s2.spoken[0].lang, "tr-TR");
  const okCooldown = await audio2.speak("İkinci okuma doğrudan tarayıcıdan.");
  assert.equal(okCooldown.ok, true);
  assert.equal(okCooldown.mode, "browser");
  assert.equal(s2.fetchCalls.length, 1);

  // Markdown/kod konuşma metni temizliği ve SpeechRecognition bağlantısı
  assert.equal(audio2.cleanSpeechText("**Merhaba** `kod` [örnek](https://example.test)"), "Merhaba kod örnek");
  let heard = "";
  const rec = audio2.createRecognizer({ onResult: r => { heard = r.text; } });
  assert.equal(rec.supported, true);
  rec.start();
  const activeRec = s2.getLastRec();
  assert.equal(activeRec.lang, "tr-TR");
  const entry = Object.assign([{ transcript: "tasarımı güncelle" }], { isFinal: true });
  activeRec.onresult({ resultIndex: 0, results: [entry] });
  assert.match(heard, /tasarımı güncelle/);
  rec.stop();
});

test("v6.118.0: dot.css, dot.js ve index.html Siri ışık halkası, esnek tuval, herkese açık DotHost ve erişilebilirlik kurallarına uyar", () => {
  const css = fs.readFileSync(path.join(ROOT, "spectrum/dot.css"), "utf8");
  const js = fs.readFileSync(path.join(ROOT, "spectrum/dot.js"), "utf8");
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");

  // CSS: 4 kenarlı ince Siri halkası, tuval yerleşimi, mini küre ve reduced-motion
  assert.match(css, /@property --dot-angle/);
  assert.match(css, /\[data-mood="thinking"\]/);
  assert.match(css, /\[data-mood="working"\]/);
  assert.match(css, /\.gm-dot\.is-canvas/);
  assert.match(css, /\.gm-dot-mini-orb/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);

  // K2b: sol kalın vurgu çizgisi (>= 2px border-left) yasak
  for (const line of css.split(/\r?\n/)) {
    assert.doesNotMatch(line, /border-left(?:-width)?\s*:\s*[2-9]\d*px/i, "K2b ihlali: " + line);
  }

  // JS: Canvas bileşenleri, misafir yanıtı, ikon düzeltmeleri, prompt() kaldırılmış olmalı
  assert.match(js, /\bbuildBlueprintPreviewHtml\b/);
  assert.match(js, /\bbuildGuestReply\b/);
  assert.match(js, /gm-dot-canvas-pane/);
  assert.match(js, /GitmappDotAudio/);
  assert.match(js, /\/api\/dot/);
  assert.match(js, /is-docked/);
  assert.match(js, /gm-dot-mini-orb/);
  assert.doesNotMatch(js, /\bwindow\.prompt\s*\(/);
  assert.doesNotMatch(js, /name="branch"|name="layout"/);

  // HTML: Sürüm 6.118.0, dot-audio ve dot-spatial scriptleri, evrensel DotHost, panel tetikleyicisi ve pendingDotRef
  assert.match(html, /const VERSION="6\.118\.0"/);
  assert.match(html, /2026-12-12/);
  assert.match(html, /spectrum\/dot-audio\.js\?v=6\.118\.0/);
  assert.match(html, /spectrum\/dot-spatial\.js\?v=6\.118\.0/);
  assert.match(html, /<\$\{DotHost\}\s+key=\$\{auth\.user\?\.id\|\|"guest"\}/);
  assert.match(html, /\bgm-dot-trigger\b/);
  assert.match(html, /\bgm-dot-panel-trigger\b/);
  assert.match(html, /pendingDotRef/);

  // DotSpatialStage TDZ koruması: toggleFocus tanımı [openWindow, toggleFocus] bağımlılığından önce gelmeli
  const spatialJs = fs.readFileSync(path.join(ROOT, "spectrum/dot-spatial.js"), "utf8");
  const focusDeclIdx = spatialJs.indexOf("const toggleFocus = useCallback");
  const effectDepIdx = spatialJs.indexOf("[openWindow, toggleFocus]");
  assert.ok(focusDeclIdx > 0 && effectDepIdx > 0 && focusDeclIdx < effectDepIdx);
});
