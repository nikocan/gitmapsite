// Exercise the actual connection-to-Studio handoff and delayed navigation.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";

const source = fs.readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const begin = source.indexOf(" const cpStudio="), end = source.indexOf(" const cpRun=", begin);
assert.ok(begin >= 0 && end > begin);
function harness({view = "baglantilar", ready = true} = {}) {
  const timers = new Map(), events = [], views = [], assistants = [];
  let serial = 0;
  const projectIntent = {current: 7}, viewRef = {current: view};
  const context = vm.createContext({
    workspaceReady: ready, projectIntent, viewRef,
    projectActive: ticket => ticket === projectIntent.current,
    setCp: value => assistants.push(value),
    setView: value => {views.push(value); viewRef.current = value;},
    setTimeout: (fn, ms) => {const id = ++serial; timers.set(id, {fn, ms}); return id;},
    clearTimeout: id => timers.delete(id),
    CustomEvent: class {constructor(type, init) {this.type = type; this.detail = init.detail;}},
    window: {dispatchEvent: event => {events.push(event); return true;}}
  });
  vm.runInContext(source.slice(begin, end) + "\nthis.run = connectorWork; this.studio = cpStudio;", context);
  return {run: context.run, studio: context.studio, projectIntent, viewRef, events, views, assistants, timers,
    fire(ms) {const entry = [...timers].find(([, timer]) => timer.ms === ms); assert.ok(entry, "Expected delayed step"); timers.delete(entry[0]); entry[1].fn();}};
}
const plain = value => JSON.parse(JSON.stringify(value));

for (const provider of ["github", "canva", "higgsfield"]) {
  test(`${provider} opens in the existing Studio and waits for its acknowledgement`, async () => {
    const h = harness(), running = h.run(provider, "Proje kapağını hazırla");
    assert.deepEqual(h.views, ["studio"]); assert.deepEqual(h.assistants, [false]);
    assert.equal(h.events.length, 0); h.fire(600);
    assert.equal(h.events.length, 1); assert.equal(h.events[0].type, "gm:act");
    const action = plain(h.events[0].detail.a);
    assert.deepEqual(action, provider === "github" ? {t: "depo", provider: "github"} :
      {t: "panel", ad: "medya", provider, prompt: "Proje kapağını hazırla"});
    h.events[0].detail.done(); assert.equal(await running, true);
    assert.equal(h.projectIntent.current, 7, "Opening a tool does not start another project");
    assert.equal(h.timers.size, 0, "Acknowledged handoffs leave no timeout behind");
  });
}

test("A suggested request returns to the same composer without sending or replacing its draft", async () => {
  const h = harness(), running = h.run(null, "GitHub depolarımı incele.", true);
  h.fire(600);
  assert.deepEqual(plain(h.events[0].detail.a), {t: "prompt", metin: "GitHub depolarımı incele.", append: true});
  h.events[0].detail.done(); assert.equal(await running, true);
});

test("A project or account transition before delayed navigation prevents the action", async () => {
  const h = harness(), running = h.run("canva");
  h.projectIntent.current++; h.fire(600);
  assert.equal(await running, false); assert.equal(h.events.length, 0); assert.equal(h.timers.size, 0);
});

test("A late acknowledgement for an earlier workspace never reports success", async () => {
  const h = harness({view: "studio"}), running = h.run("github");
  h.projectIntent.current++; h.events[0].detail.done();
  assert.equal(await running, false);
});

test("A missing Studio listener times out as failure, without dispatching another action", async () => {
  const h = harness({view: "studio"}), running = h.run("higgsfield");
  h.fire(20000); assert.equal(await running, false); assert.equal(h.events.length, 1);
  h.events[0].detail.done(); assert.equal(h.timers.size, 0);
});

test("The handoff waits for account preparation and leaves the current workspace intact", async () => {
  const h = harness({ready: false});
  await assert.rejects(h.run("github"), /hazırlanıyor/);
  assert.deepEqual(h.views, []); assert.deepEqual(h.assistants, []); assert.equal(h.events.length, 0);
});

test("Adding a connector request preserves the user's existing draft and avoids duplicating an identical request", async () => {
  const a = source.indexOf('  if(a.t==="prompt")'), b = source.indexOf('  if(a.t==="yap")', a);
  assert.ok(a > 0 && b > a);
  const writes = [], inputRef = {current: "Önce mevcut ekranı koru."};
  const context = vm.createContext({inputRef, g: (_selector, fn) => fn(), typeInto: value => writes.push(value)});
  vm.runInContext("this.apply = async function(a){" + source.slice(a, b) + "};", context);
  await context.apply({t: "prompt", metin: "GitHub depolarımı incele.", append: true});
  assert.equal(inputRef.current, "Önce mevcut ekranı koru.\n\nGitHub depolarımı incele.");
  inputRef.current = "GitHub depolarımı incele.";
  await context.apply({t: "prompt", metin: inputRef.current, append: true});
  assert.equal(writes.at(-1), "GitHub depolarımı incele.");
  await context.apply({t: "prompt", metin: "Yeni istek"});
  assert.equal(writes.at(-1), "Yeni istek", "Existing explicit replace behavior stays available");
});
