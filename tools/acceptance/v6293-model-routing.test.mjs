import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";

const source = fs.readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const start = source.indexOf("function usePersonalModel(");
const end = source.indexOf("function useModels(", start);
assert.ok(start > 0 && end > start);
function harness({ accounts = ["openai", "gemini"], saved, previous = {}, response, catalogFailed = false } = {}) {
  const effects = [], calls = [], selected = [], notices = [];
  const context = { AbortController, TOK: { get: () => "fixture-session" },
    useEffect: effect => effects.push(effect),
    api: (method, path, body, signal) => {
      calls.push({ method, path, signal });
      return typeof response === "function" ? response() : Promise.resolve(response || {
        default: "gpt-recommended", models: [{ id: "gpt-first" }, { id: "gpt-recommended" }]
      });
    }
  };
  const select = vm.runInNewContext("(" + source.slice(start, end).trim() + ")", context);
  const route = select({ data: { catalogFailed, byok: accounts.map(provider => ({ provider, connected: true })) } },
    { user: { id: "fixture-user" } }, "project-a", saved, choice => selected.push(JSON.parse(JSON.stringify(choice))), message => notices.push(message), previous);
  return { route, calls, selected, notices, start: () => effects.map(effect => effect()).filter(Boolean) };
}
const flush = () => new Promise(resolve => setImmediate(resolve));

test("A legacy global Gemini preference uses the connected OpenAI account and its recommended model", async () => {
  const h = harness({ previous: { provider: "gemini", model: "gemma-overloaded" } });
  assert.equal(h.route.provider, "openai");
  assert.equal(h.route.model, "");
  h.start(); await flush();
  assert.deepEqual(h.calls.map(x => x.path), ["/api/keys/openai/models"]);
  assert.deepEqual(h.selected, [{ provider: "openai", model: "gpt-recommended", autoModel: false, selection: "automatic" }]);
});

test("A saved project account is preserved even when OpenAI becomes available", async () => {
  const saved = { provider: "gemini", model: "gemma-selected" };
  const h = harness({ saved }); h.start(); await flush();
  assert.equal(h.route, saved);
  assert.deepEqual(h.calls, []);
  assert.deepEqual(h.selected, []);
});

test("An explicit platform-credit selection is not replaced by a personal key", async () => {
  const saved = { provider: "gitmapp", model: "", autoModel: true, selection: "user" };
  const h = harness({ saved }); h.start(); await flush();
  assert.equal(h.route, saved);
  assert.deepEqual(h.calls, []);
});

test("A late model catalogue reply cannot select an account after the conversation changed", async () => {
  let release;
  const h = harness({ response: () => new Promise(resolve => { release = resolve; }) });
  const cleanup = h.start(); cleanup.forEach(stop => stop());
  release({ default: "gpt-recommended", models: [{ id: "gpt-recommended" }] });
  await flush();
  assert.equal(h.calls[0].signal.aborted, true);
  assert.deepEqual(h.selected, []);
});

test("A failed account catalogue stays pending instead of using a stale Gemini or platform account", async () => {
  const h = harness({ catalogFailed: true, previous: { provider: "gemini", model: "gemma-overloaded" } });
  h.start(); await flush();
  assert.equal(h.route.provider, "pending");
  assert.deepEqual(h.calls, []);
  assert.deepEqual(h.selected, []);
});

test("OpenAI does not silently pick the first model when no supported default is returned", async () => {
  const h = harness({ response: { default: null, models: [{ id: "unclassified-model" }] } });
  h.start(); await flush();
  assert.equal(h.route.provider, "openai");
  assert.deepEqual(h.selected, []);
});

test("OpenAI takes priority over the other connected accounts, while an Anthropic-only account asks for a choice", () => {
  assert.equal(harness({ accounts: ["anthropic", "chatgpt", "openai"] }).route.provider, "openai");
  assert.equal(harness({ accounts: ["chatgpt"] }).route.provider, "chatgpt");
  assert.equal(harness({ accounts: ["anthropic"] }).route.provider, "choose");
});
