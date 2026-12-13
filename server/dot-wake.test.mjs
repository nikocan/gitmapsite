import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

function loadWake(extraWindow = {}) {
  const code = readFileSync(new URL("../spectrum/dot-wake.js", import.meta.url), "utf8");
  const listeners = new Map();
  const docListeners = new Map();
  const storage = new Map();
  const sandbox = {
    URL,
    Date,
    setTimeout,
    clearTimeout,
    window: null,
    document: {
      hidden: false,
      addEventListener(name, fn) {
        const set = docListeners.get(name) || new Set();
        set.add(fn);
        docListeners.set(name, set);
      },
      removeEventListener(name, fn) {
        docListeners.get(name)?.delete(fn);
      }
    },
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v))
    },
    globalThis: {}
  };
  sandbox.window = Object.assign(sandbox, {
    localStorage: sandbox.localStorage,
    addEventListener(name, fn) {
      const set = listeners.get(name) || new Set();
      set.add(fn);
      listeners.set(name, set);
    },
    removeEventListener(name, fn) {
      listeners.get(name)?.delete(fn);
    }
  }, extraWindow);
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox, { filename: "spectrum/dot-wake.js" });
  return {
    api: sandbox.GitmappWakeWord,
    emit(name, detail) {
      for (const fn of listeners.get(name) || []) fn({ detail });
    },
    emitDoc(name) {
      for (const fn of docListeners.get(name) || []) fn({});
    },
    storage
  };
}

test("parseWakePhrase Hey Dot ve Hey Git uyandırma komutlarını Türkçe komutlarıyla yakalar", () => {
  const { api } = loadWake();

  const dotOnly = api.parseWakePhrase("Hey Dot");
  assert.deepEqual(dotOnly && { target: dotOnly.target, command: dotOnly.command }, { target: "dot", command: "" });

  const dotCmd = api.parseWakePhrase("Hey Dot, yeni kafe sitesi oluştur");
  assert.equal(dotCmd.target, "dot");
  assert.equal(dotCmd.command, "yeni kafe sitesi oluştur");

  const dotCmd2 = api.parseWakePhrase("Dot dinle müşteri uygulamasını aç");
  assert.equal(dotCmd2.target, "dot");
  assert.equal(dotCmd2.command, "müşteri uygulamasını aç");

  const gitOnly = api.parseWakePhrase("Hey Git");
  assert.deepEqual(gitOnly && { target: gitOnly.target, command: gitOnly.command }, { target: "git", command: "" });

  const gitCmd = api.parseWakePhrase("Hey Git SLA taraması yap");
  assert.equal(gitCmd.target, "git");
  assert.equal(gitCmd.command, "SLA taraması yap");

  const gitGreeting = api.parseWakePhrase("Merhaba Git, ödemeleri aç");
  assert.equal(gitGreeting.target, "git");
  assert.equal(gitGreeting.command, "ödemeleri aç");

  const gitStartCmd = api.parseWakePhrase("Git açıl ve yönetim özetini göster");
  assert.equal(gitStartCmd.target, "git");
  assert.equal(gitStartCmd.command, "ve yönetim özetini göster");

  // Türkçe büyük/küçük İ, Ş, Ğ, Ü, Ö, Ç normalizasyonu
  const turkishUpper = api.parseWakePhrase("HEY GİT ŞİMDİ İŞLERİ GÖSTER");
  assert.equal(turkishUpper.target, "git");
  assert.equal(turkishUpper.command, "ŞİMDİ İŞLERİ GÖSTER");
});

test("parseWakePhrase günlük Türkçe 'git' fiili içeren gezinme cümlelerinde yanlış tetikleme yapmaz", () => {
  const { api } = loadWake();

  for (const phrase of [
    "ana sayfaya git",
    "google'a git",
    "projelere git",
    "eve git",
    "stüdyoya git",
    "hemen siparişlere git",
    "lütfen geri git",
    "git bakalım ne olmuş"
  ]) {
    assert.equal(api.parseWakePhrase(phrase), null, "Yanlış tetiklememeli: " + phrase);
  }

  // "Hey Dot Google'a git" -> önce Dot uyanır, komut 'Google\'a git' olarak korunur
  const mixed = api.parseWakePhrase("Hey Dot Google'a git");
  assert.equal(mixed.target, "dot");
  assert.equal(mixed.command, "Google'a git");
});

test("createWakeController ses kilidi olaylarında duraklayıp devam eder ve cooldown yinelenmesini engeller", async () => {
  const wakes = [];
  const instances = [];
  class FakeSR {
    constructor() {
      this.lang = "tr-TR";
      this.continuous = false;
      this.interimResults = false;
      this.started = false;
      this.aborted = false;
      instances.push(this);
    }
    start() {
      this.started = true;
      this.onstart?.();
    }
    abort() {
      this.aborted = true;
      this.onend?.();
    }
    stop() {
      this.abort();
    }
    triggerResult(transcript) {
      this.onresult?.({
        resultIndex: 0,
        results: [[{ transcript }]]
      });
    }
  }

  const { api, emit, storage } = loadWake({ SpeechRecognition: FakeSR });
  const ctl = api.createWakeController({
    cooldownMs: 1800,
    onWake: (hit) => wakes.push(hit)
  });

  assert.equal(ctl.isSupported(), true);
  assert.equal(ctl.isEnabled(), false);

  assert.equal(ctl.setEnabled(true), true);
  assert.equal(storage.get(api.STORAGE_KEY), "1");
  assert.equal(instances.length, 1);
  assert.equal(ctl.isActive(), true);

  // Dot ses oturumu meşgulken uyandırma duraklamalı
  emit("gm:dot-voice-busy", { busy: true });
  assert.equal(ctl.isPaused(), true);
  assert.equal(ctl.isActive(), false);

  // Dot serbest kaldığında devam etmeli, Git ses meşguliyetinde de duraklamalı
  emit("gm:dot-voice-busy", { busy: false });
  assert.equal(ctl.isPaused(), false);
  await new Promise((r) => setTimeout(r, 320));
  assert.equal(ctl.isActive(), true);

  emit("gm:git-voice-busy", { busy: true });
  assert.equal(ctl.isPaused(), true);
  emit("gm:git-voice-busy", { busy: false });
  await new Promise((r) => setTimeout(r, 320));
  assert.equal(ctl.isActive(), true);

  // Aynı uyandırma penceresinde tekrar tetikleme (cooldown) engellenmeli
  const activeRec = instances.at(-1);
  activeRec.triggerResult("Hey Git bütçeyi özetle");
  assert.equal(wakes.length, 1);
  assert.equal(wakes[0].target, "git");
  assert.equal(wakes[0].command, "bütçeyi özetle");

  // Küresel mikrofon kilidi (gm:voice-stop-all) uyandırma dinlemesini duraklatmalı
  emit("gm:voice-stop-all", { source: "dotPanel" });
  assert.equal(ctl.isPaused(), true);
  assert.equal(ctl.isActive(), false);

  const gmCmd = api.parseWakePhrase("Gitmapp açıl");
  assert.equal(gmCmd?.target, "dot");
  const asistanCmd = api.parseWakePhrase("Asistan dinle müşterileri aç");
  assert.equal(asistanCmd?.target, "dot");
  assert.equal(asistanCmd?.command, "müşterileri aç");

  ctl.destroy();
});

test("v7.8.0: createWakeController kaynak bazlı busySources referans sayacını korur", () => {
  class DummyRec {
    start() { this.onstart?.(); }
    abort() { this.onend?.(); }
    stop() { this.abort(); }
  }
  const { api, emit } = loadWake({ SpeechRecognition: DummyRec });
  const ctl = api.createWakeController();
  ctl.setEnabled(true);
  assert.equal(ctl.isPaused(), false);

  emit("gm:dot-voice-busy", { busy: true, source: "dotPanel" });
  assert.equal(ctl.isPaused(), true);
  assert.ok(ctl.getState().pauseReasons.includes("voice:dotPanel"));

  emit("gm:dot-voice-busy", { busy: false, source: "copilot-mic" });
  assert.equal(ctl.isPaused(), true);

  emit("gm:dot-voice-busy", { busy: false, source: "dotPanel" });
  assert.equal(ctl.isPaused(), false);
  ctl.destroy();
});
