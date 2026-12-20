import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { buildDotSovereignPrompt } from "./dot-brain.mjs";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const rootDir = join(__dirname, "..");
const read = (rel) => readFileSync(join(rootDir, rel), "utf8");

test("v9.52.22 static contracts: VERSION, CHANGELOG, cache-busters, mobile Sesli Oti autoVoice, and server tool descriptions", () => {
  const indexHtml = read("index.html");
  const dotMjs = read("server/dot.mjs");
  const dotJs = read("spectrum/dot.js");
  const geminiJs = read("spectrum/gemini-live.js");

  assert.match(indexHtml, /const VERSION="9\.(?:52\.(?:2[4-9]|[3-9]\d)|5[3-9]\.\d+|[6-9]\d\.\d+)";/);
  assert.match(indexHtml, /\{v:"9\.52\.24",date:"2026-12-20",items:\[/);
  for (const asset of ["spectrum/gemini-live.js", "spectrum/dot-audio.js", "spectrum/dot.js"]) {
    const escaped = asset.replace(/\./g, "\\.");
    assert.match(
      indexHtml,
      new RegExp(escaped + "\\?v=9\\.(?:52\\.(?:2[4-9]|[3-9]\\d)|5[3-9]\\.\\d+|[6-9]\\d\\.\\d+)"),
      `Expected ?v>=9.52.24 on ${asset}`
    );
  }

  // Mobile Sesli Oti shortcut opens call stage with autoVoice:true
  assert.match(indexHtml, /openDot\("call",null,\{toggle:true,autoVoice:true,enterCallStage:true\}\)\}\}>\<\$\{Icon\} n="mic" s=\$\{17\}\/\><span>Sesli Oti<\/span>/);
  // Desktop top-bar trigger remains toggle-only (no unintended autoVoice)
  assert.match(indexHtml, /gm-live-trigger gm-dot-trigger[^\n]*openDot\("call",null,\{toggle:true\}\)/);

  // Server tool descriptions forbid calling on vague requests
  assert.match(dotMjs, /optTool\("yeni_proje_baslat",\s*"Yalnızca ne üretileceği konuşularak netleştiğinde/);
  assert.match(dotMjs, /tool\("studyo_oner",\s*"Yalnızca somut ve netleştirilmiş bir üretim\/değişiklik görevi olduğunda/);

  // Client hooks wired
  assert.match(geminiJs, /greet\(text\)/);
  assert.match(dotJs, /currentSession\.greet\?\./);
  assert.match(dotJs, /retainVoiceAcrossTransition/);
  assert.match(dotJs, /rebindVoiceScopeIfRetained/);
});

test("v9.52.22 prompt rules require discovery and confirmation before starting a project", () => {
  const voicePrompt = buildDotSovereignPrompt({ channel: "voice", timing: "20 Aralık 2026 23:00", context: { screen: "ana" }, policy: "auto" });
  const textPrompt = buildDotSovereignPrompt({ channel: "text", timing: "20 Aralık 2026 23:00", context: { screen: "ana" }, policy: "auto" });

  assert.match(voicePrompt, /KEŞİF VE ONAY KURALI/);
  assert.match(voicePrompt, /yeni bir çalışma yapabilir miyiz\?/i);
  assert.match(voicePrompt, /ASLA yeni_proje_baslat ya da studyo_oner çağırma/);
  assert.match(voicePrompt, /Başlatayım mı\?/);
  assert.match(voicePrompt, /Merhaba, bugün ne yapıyoruz\?/);
  assert.match(textPrompt, /ASLA 'şu an açık bir proje veya Stüdyo oturumu yok/);
  assert.match(textPrompt, /asla uydurma görev metniyle kendi başına üretim başlatma/);
});

test("v9.52.22 dot-audio.js startRinging fires ring burst immediately after a suspended AudioContext resumes", async () => {
  const src = read("spectrum/dot-audio.js");
  const oscillators = [];
  let resolveResume;
  const resumePromise = new Promise(r => { resolveResume = r; });

  class FakeAudioContext {
    constructor() {
      this.state = "suspended";
      this.currentTime = 0;
      this.destination = {};
    }
    resume() {
      return resumePromise.then(() => { this.state = "running"; });
    }
    createOscillator() {
      const osc = {
        type: "sine",
        frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {},
        disconnect() {},
        start() {},
        stop() { this.stopped = true; },
        onended: null
      };
      oscillators.push(osc);
      return osc;
    }
    createGain() {
      return {
        gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {},
        disconnect() {}
      };
    }
  }

  const intervals = new Map();
  let nextInt = 1;
  const win = {
    localStorage: { getItem: () => null, setItem() {} },
    AudioContext: FakeAudioContext,
    setInterval: (fn) => { const id = nextInt++; intervals.set(id, fn); return id; },
    clearInterval: (id) => { intervals.delete(id); },
    addEventListener() {},
    dispatchEvent() {}
  };
  win.window = win;
  win.globalThis = win;
  vm.runInNewContext(src, win);

  const audio = win.GitmappDotAudio;
  audio.startRinging();
  assert.equal(oscillators.length, 0, "should not spawn oscillators while AudioContext is still suspended");

  resolveResume();
  await resumePromise;
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));

  assert.equal(oscillators.length, 2, "must immediately play both ring tones once suspended context resumes");
  audio.stopRinging();
  assert.equal(intervals.size, 0, "stopRinging must clear interval");
  assert.ok(oscillators.every(o => o.stopped), "stopRinging must stop active ring oscillators");
});

test("v9.52.22 assessVoiceStudioPrompt rejects vague/exploratory asks and accepts concrete project specs", () => {
  const src = read("spectrum/dot.js");
  const win = {
    Intl,
    URL,
    Date,
    console,
    navigator: {},
    localStorage: { getItem: () => null, setItem() {} },
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {},
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    document: { addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [] }
  };
  win.window = win;
  win.globalThis = win;
  vm.runInNewContext(src, win);

  const guard = win.GitmappDotGuards?.assessVoiceStudioPrompt;
  assert.equal(typeof guard, "function", "assessVoiceStudioPrompt must be exposed on window.GitmappDotGuards");

  const rejected = [
    "",
    "Yeni proje",
    "Yeni bir çalışma",
    "Yeni bir çalışma yapabilir miyiz?",
    "Yeni çalışma başlat",
    "Bir uygulama yapalım",
    "Yeni bir web sitesi kurabilir miyiz?",
    "Hadi bir şey yapalım",
    "Bir oyun yapalım mı?",
    "Yeni bir proje açalım lütfen"
  ];
  for (const input of rejected) {
    const res = guard(input);
    assert.equal(res.ok, false, `Expected rejection for vague prompt: "${input}"`);
    assert.ok(res.reason?.length > 10);
  }

  const accepted = [
    "Diş kliniği için randevu takvimi, hasta kartı ve SMS hatırlatma uygulaması yap",
    "Kahve kavurma atölyesi için ürün kataloğu, sepet ve abonelik siparişi olan web sitesi",
    "Kişisel bütçe takip aracı: gelir-gider kaydı, aylık grafik ve kategori limitleri"
  ];
  for (const input of accepted) {
    const res = guard(input);
    assert.equal(res.ok, true, `Expected acceptance for concrete prompt: "${input}"`);
    assert.equal(res.text, input);
  }
});
