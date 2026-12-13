import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

function fakeClock() {
  let now = 0, nextId = 1;
  const tasks = new Map();
  return {
    tasks,
    setTimeout(fn, delay = 0) { const id = nextId++; tasks.set(id, { fn, at: now + delay }); return id; },
    clearTimeout(id) { tasks.delete(id); },
    tick(ms) {
      const until = now + ms;
      let iterations = 0;
      for (;;) {
        const entry = [...tasks].filter(([, task]) => task.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
        if (!entry) break;
        assert.ok(++iterations < 100, "A bounded advance must not create a runaway timer loop");
        const [id, task] = entry;
        tasks.delete(id); now = task.at; task.fn();
      }
      now = until;
    }
  };
}

function load() {
  const ctx = vm.createContext({});
  vm.runInContext(readFileSync(new URL("../spectrum/dot-session.js", import.meta.url), "utf8"), ctx);
  return ctx.GitmappDotSession;
}

function deferred() {
  let resolve, reject;
  const promise = new Promise((ok, bad) => { resolve = ok; reject = bad; });
  return { promise, resolve, reject };
}

function harness({ onText = () => {}, visible = () => true, supported = true } = {}) {
  const clock = fakeClock(), instances = [], states = [], errors = [], drafts = [], texts = [];
  let unlocks = 0;
  const audio = {
    unlock() { unlocks++; },
    createRecognizer(options) {
      const rec = {
        options, supported, starts: 0, aborts: 0,
        start() { this.starts++; options.onState(true); return true; },
        abort() { this.aborts++; options.onState(false); }
      };
      instances.push(rec);
      return rec;
    }
  };
  const conversation = load().createBrowserConversation({
    audio, clock, visible,
    onText(text) { texts.push(text); return onText(text); },
    onDraft(text) { drafts.push(text); },
    onState(state) { states.push(state); },
    onError(message, code) { errors.push({ message, code }); }
  });
  return { conversation, clock, instances, states, errors, drafts, texts, get unlocks() { return unlocks; } };
}

test("Call gate invalidates pending reconnects and never accepts an ended call's token", () => {
  const clock = fakeClock(), gate = load().createGate(clock);
  const token = gate.begin();
  assert.equal(gate.begin(), token, "Repeated start does not manufacture another call");
  let calls = 0;
  gate.schedule(() => calls++, 600, token);
  const queued = [...clock.tasks.values()][0].fn;
  gate.end();
  assert.equal(clock.tasks.size, 0);
  const nextToken = gate.begin();
  assert.notEqual(nextToken, token);
  assert.equal(gate.valid(token), false);
  queued();
  assert.equal(calls, 0, "Even a dequeued late timer cannot reconnect the old call");
  gate.schedule(() => calls++, 300, nextToken);
  clock.tick(300);
  assert.equal(calls, 1);
});

test("Double-tap start keeps a single microphone owner", () => {
  const h = harness();
  assert.equal(h.conversation.start(), true);
  assert.equal(h.conversation.start(), false);
  assert.equal(h.instances.length, 1);
  assert.equal(h.instances[0].starts, 1);
  assert.equal(h.unlocks, 1);
  assert.equal(h.conversation.listening, true);
  h.conversation.stop();
});

test("Recognition remains stopped while the reply and its audio are awaited", async () => {
  const output = deferred(), h = harness({ onText: () => output.promise });
  h.conversation.start();
  const first = h.instances[0];
  const task = first.options.onFinal("  Önizlemeyi aç  ");
  assert.deepEqual(h.texts, ["Önizlemeyi aç"]);
  assert.equal(first.aborts, 1);
  assert.equal(h.conversation.listening, false);
  first.options.onState(false);
  first.options.onState(true);
  first.options.onResult({ text: "assistant echo" });
  await first.options.onFinal("assistant echo");
  h.clock.tick(30000);
  assert.equal(h.instances.length, 1);
  assert.equal(h.clock.tasks.size, 0);
  assert.equal(h.drafts.length, 0);
  output.resolve();
  await task;
  h.clock.tick(449);
  assert.equal(h.instances.length, 1);
  h.clock.tick(1);
  assert.equal(h.instances.length, 2);
  h.conversation.stop();
});

test("Stop during a pending reply discards its eventual completion", async () => {
  const output = deferred(), h = harness({ onText: () => output.promise });
  h.conversation.start();
  const task = h.instances[0].options.onFinal("Ayarları aç");
  h.conversation.stop();
  output.resolve();
  await task;
  h.clock.tick(60000);
  assert.equal(h.conversation.active, false);
  assert.equal(h.states.at(-1), "closed");
  assert.equal(h.instances.length, 1);
  assert.equal(h.clock.tasks.size, 0);
});

test("Stopping or pausing cancels delayed microphone recovery", () => {
  for (const method of ["stop", "pause"]) {
    const h = harness();
    h.conversation.start();
    h.instances[0].options.onError("Bağlantı kesildi", "network");
    assert.equal(h.clock.tasks.size, 1);
    h.conversation[method]();
    h.clock.tick(60000);
    assert.equal(h.instances.length, 1);
    assert.equal(h.conversation.active, false);
    assert.equal(h.clock.tasks.size, 0);
    assert.equal(h.states.at(-1), method === "pause" ? "paused" : "closed");
  }
});

test("Permission, unavailable microphone, and unsupported language failures never retry silently", () => {
  for (const code of ["not-allowed", "service-not-allowed", "audio-capture", "language-not-supported"]) {
    const h = harness();
    h.conversation.start();
    h.instances[0].options.onError("Mikrofonu kontrol et", code);
    h.clock.tick(60000);
    assert.equal(h.conversation.active, false, code);
    assert.equal(h.instances.length, 1, code);
    assert.equal(h.errors.length, 1, code);
    assert.equal(h.errors[0].code, code);
    assert.equal(h.clock.tasks.size, 0, code);
  }
});

test("Transient recognition errors have a finite retry budget", () => {
  const h = harness();
  h.conversation.start();
  h.instances[0].options.onError("Ağ sorunu", "network");
  h.clock.tick(599);
  assert.equal(h.instances.length, 1);
  h.clock.tick(1);
  assert.equal(h.instances.length, 2);
  h.instances[1].options.onError("Ses algılanmadı", "no-speech");
  h.clock.tick(1199);
  assert.equal(h.instances.length, 2);
  h.clock.tick(1);
  assert.equal(h.instances.length, 3);
  h.instances[2].options.onError("Ağ sorunu", "network");
  h.clock.tick(60000);
  assert.equal(h.instances.length, 3);
  assert.equal(h.conversation.active, false);
  assert.equal(h.errors.length, 1);
  assert.equal(h.clock.tasks.size, 0);
});

test("Duplicate errors from one failed recognition attempt consume only one retry", () => {
  const h = harness();
  h.conversation.start();
  const first = h.instances[0];
  first.options.onState(false);
  first.options.onError("Ağ sorunu", "network");
  first.options.onError("Aynı ağ sorunu", "network");
  first.options.onState(false);
  h.clock.tick(600);
  assert.equal(h.instances.length, 2, "The first failure keeps its original backoff");
  assert.equal(h.conversation.active, true);
  assert.equal(h.errors.length, 0);
  h.conversation.stop();
});

test("A final transcript delivered after native end wins over the no-speech fallback", async () => {
  const h = harness();
  h.conversation.start();
  const first = h.instances[0];
  first.options.onState(false);
  await first.options.onFinal("Önizlemeyi göster");
  assert.deepEqual(h.texts, ["Önizlemeyi göster"]);
  h.clock.tick(450);
  assert.equal(h.instances.length, 2);
  assert.equal(h.errors.length, 0);
  assert.equal(h.conversation.listening, true);
  h.conversation.stop();
});

test("Late results from an earlier recognizer cannot alter or abort its replacement", async () => {
  const h = harness();
  h.conversation.start();
  const old = h.instances[0];
  old.options.onError("Ağ sorunu", "network");
  h.clock.tick(600);
  const current = h.instances[1];
  old.options.onResult({ text: "eski sonuç" });
  await old.options.onFinal("Eski sayfayı aç");
  old.options.onState(false);
  old.options.onError("Eski izin hatası", "not-allowed");
  assert.equal(h.drafts.length, 0);
  assert.equal(h.texts.length, 0);
  assert.equal(current.aborts, 0);
  assert.equal(h.conversation.active, true);
  assert.equal(h.clock.tasks.size, 0);
  current.options.onResult({ text: "yeni sonuç" });
  assert.deepEqual(h.drafts, ["yeni sonuç"]);
  h.conversation.stop();
});

test("Repeated end events without a result stop instead of restarting forever", () => {
  const h = harness();
  h.conversation.start();
  for (let i = 0; i < 6 && h.conversation.active; i++) {
    h.instances.at(-1).options.onState(false);
    assert.equal(h.conversation.listening, false, "Ended microphone must not still appear listening");
    h.clock.tick(10000);
  }
  assert.equal(h.conversation.active, false);
  assert.ok(h.instances.length <= 3, "No more than two unattended retries are permitted");
  assert.equal(h.errors.length, 1);
  assert.equal(h.clock.tasks.size, 0);
});

test("An ended session's rejected request cannot close the next session", async () => {
  const output = deferred(), h = harness({ onText: () => output.promise });
  h.conversation.start();
  const task = h.instances[0].options.onFinal("İlk görev");
  h.conversation.stop();
  h.conversation.start();
  output.reject(new Error("Eski bağlantı kapandı"));
  await task;
  assert.equal(h.conversation.active, true);
  assert.equal(h.conversation.listening, true);
  assert.equal(h.errors.length, 0);
  assert.equal(h.instances.length, 2);
  h.conversation.stop();
});
