// Tests the shipped Studio route wrapper together with the real account hook.
// Fixtures replace only storage, React scheduling and the local catalogue API.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";

const source = fs.readFileSync(new URL("../../index.html", import.meta.url), "utf8");
function between(first, next) {
  const start = source.indexOf(first), end = source.indexOf(next, start + first.length);
  assert.ok(start >= 0 && end > start, `Actual source boundaries: ${first} → ${next}`);
  return source.slice(start, end);
}
const hook = between("function usePersonalModel(", "function useModels(");
const wrapper = between(" const catalog=models?.data;\n const blankComposer=", " const [gallery,setGallery]=");
const plain = value => JSON.parse(JSON.stringify(value));
const flush = () => new Promise(resolve => setImmediate(resolve));

function harness({ route, remembered, providers = ["anthropic", "chatgpt", "openai"], html = "", deferred = false, failed = false } = {}) {
  const requests = [], effects = [], storage = new Map(), notifications = [];
  if (remembered) storage.set("studioModelChoice:owner", remembered);
  let finish;
  const result = { default: "gpt-recommended", models: [{ id: "first-unrecommended" }, { id: "gpt-recommended" }] };
  const context = {
    AbortController,
    st: { msgs: [], html, billingRoute: route }, account: "owner", editKey: "project:chat",
    basePrefs: { provider: "gemini", model: "legacy-gemma", kind: "app" },
    busy: false, todo: null, auth: { user: { id: "owner" } }, TOK: { get: () => "fixture" },
    models: { data: { platform: [{ id: "platform-gpt", family: "gpt" }], byok: providers.map(provider => ({ provider, connected: true })), catalogFailed: failed } },
    LS: { get: (key, fallback) => storage.get(key) ?? fallback, set(key, value) { storage.set(key, plain(value)); return true; } },
    setSt(update) { context.st = typeof update === "function" ? update(context.st) : update; },
    useEffect(effect) { effects.push(effect); }, toast: message => notifications.push(message),
    api(method, path, _body, signal) {
      requests.push({ method, path, signal });
      return deferred ? new Promise(resolve => { finish = resolve; }) : Promise.resolve(result);
    }
  };
  vm.createContext(context); vm.runInContext(hook, context);
  return {
    context, requests, storage, notifications,
    render() { effects.length = 0; return vm.runInContext("(function(){" + wrapper + "return {initialRoute,routeChoice,defaultChoice,preferPicker,unavailable,prefs,chooseRoute};})()", context); },
    runEffects() { return effects.map(effect => effect()); },
    resolve() { assert.ok(finish, "The real hook requested a catalogue"); finish(result); }
  };
}

test("The Studio wrapper permits the connected OpenAI default and persists the recommended catalogue model", async () => {
  const rig = harness(), first = rig.render();
  assert.equal(first.initialRoute, null); assert.equal(first.preferPicker, false);
  assert.equal(first.routeChoice.provider, "openai");
  rig.runEffects(); await flush();
  assert.deepEqual(rig.requests.map(request => [request.method, request.path]), [["GET", "/api/keys/openai/models"]]);
  assert.deepEqual(plain(rig.context.st.billingRoute), { provider: "openai", model: "gpt-recommended", autoModel: false, selection: "automatic" });
});

test("Explicit, selection:user and unlabelled saved accounts all survive the new picker preference", async () => {
  for (const marker of [{ explicit: true }, { selection: "user" }, {}]) {
    const route = { provider: "anthropic", model: "chosen-claude", autoModel: false, ...marker };
    const rig = harness({ route }), value = rig.render();
    assert.deepEqual(plain(value.routeChoice), route);
    rig.runEffects(); await flush();
    assert.equal(rig.requests.length, 0); assert.deepEqual(plain(rig.context.st.billingRoute), route);
  }
});

test("A remembered manual ChatGPT choice wins over connected OpenAI in a new blank conversation", async () => {
  const remembered = { provider: "chatgpt", model: "chosen-gpt", explicit: true, selection: "user" };
  const rig = harness({ remembered }), value = rig.render();
  assert.deepEqual(plain(value.defaultChoice), remembered); assert.equal(value.routeChoice.provider, "chatgpt");
  rig.runEffects(); await flush();
  assert.equal(rig.requests.length, 0); assert.deepEqual(plain(rig.context.st.billingRoute), remembered);
});

test("A known automatic Anthropic choice is replaced only in a blank project and the callback really stores OpenAI", async () => {
  const route = { provider: "anthropic", model: "old-auto", selection: "automatic" };
  const rig = harness({ route }), value = rig.render();
  assert.equal(value.initialRoute, null); assert.equal(value.routeChoice.provider, "openai");
  rig.runEffects(); await flush();
  assert.equal(rig.context.st.billingRoute.provider, "openai"); assert.equal(rig.context.st.billingRoute.model, "gpt-recommended");
  const existing = harness({ route, html: "<h1>Existing project</h1>" }), existingValue = existing.render();
  existing.runEffects(); await flush();
  assert.deepEqual(plain(existingValue.routeChoice), route); assert.equal(existing.requests.length, 0);
});

test("A manual choice made while the automatic catalogue is pending cannot be overwritten", async () => {
  const rig = harness({ route: { provider: "anthropic", model: "old-auto", selection: "automatic" }, deferred: true });
  const value = rig.render(); rig.runEffects();
  value.chooseRoute({ provider: "gemini", model: "manually-chosen-gemma" });
  rig.resolve(); await flush();
  const expected = { provider: "gemini", model: "manually-chosen-gemma", explicit: true, selection: "user" };
  assert.deepEqual(plain(rig.context.st.billingRoute), expected);
  assert.deepEqual(rig.storage.get("studioModelChoice:owner"), expected);
});

test("A remembered-route effect cannot overwrite a newer explicit choice", async () => {
  const remembered = { provider: "chatgpt", model: "remembered-gpt", explicit: true };
  const rig = harness({ remembered }), value = rig.render();
  value.chooseRoute({ provider: "openai", model: "manual-openai" });
  rig.runEffects(); await flush();
  assert.equal(rig.context.st.billingRoute.model, "manual-openai"); assert.equal(rig.context.st.billingRoute.selection, "user");
});

test("An unavailable saved account asks for a choice without silently switching billing", async () => {
  const route = { provider: "gemini", model: "saved-gemma", explicit: true };
  const rig = harness({ route, providers: ["openai", "chatgpt"] }), value = rig.render();
  assert.equal(value.unavailable, true); assert.equal(value.routeChoice.provider, "choose");
  rig.runEffects(); await flush();
  assert.equal(rig.requests.length, 0); assert.deepEqual(plain(rig.context.st.billingRoute), route);
});

test("Anthropic-only waits for a choice and an explicit Gitmapp route stays explicit", async () => {
  const rig = harness({ providers: ["anthropic"] }), value = rig.render();
  assert.equal(value.preferPicker, true); assert.equal(value.routeChoice.provider, "choose");
  rig.runEffects(); await flush(); assert.equal(rig.requests.length, 0);
  const route = { provider: "gitmapp", model: "platform-gpt", explicit: true, autoModel: false };
  const platform = harness({ route }), platformValue = platform.render();
  platform.runEffects(); await flush();
  assert.deepEqual(plain(platformValue.routeChoice), route); assert.equal(platform.requests.length, 0);
});

test("A failed account catalogue does not apply a remembered billing route or start generation", async () => {
  const rig = harness({ failed: true, remembered: { provider: "chatgpt", model: "remembered", explicit: true } }), value = rig.render();
  assert.equal(value.routeChoice.provider, "pending");
  rig.runEffects(); await flush();
  assert.equal(rig.requests.length, 0); assert.equal(rig.context.st.billingRoute, undefined);
});
