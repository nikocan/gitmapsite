import { test } from "node:test";
import assert from "node:assert/strict";
import { effortForModel, isAntigravityCarbon, modelPayload, reasoningSetting, supportsReasoningEffort } from "./model-policy.mjs";

test("isAntigravityCarbon matches Antigravity Neon/Carbon profiles without matching unrelated IDs", () => {
  assert.equal(isAntigravityCarbon("antigravity/neon-orchestrator"), true);
  assert.equal(isAntigravityCarbon("antigravity/gemini-4-carbon"), true);
  assert.equal(isAntigravityCarbon("gemini-4-neon"), true);
  assert.equal(isAntigravityCarbon("google/gemini-2.5-flash"), false);
  assert.equal(isAntigravityCarbon("custom-model"), false);
});

test("supportsReasoningEffort applies to Antigravity and Gemini 2.5/3/4 models", () => {
  for (const id of [
    "antigravity/neon-orchestrator",
    "antigravity/gemini-4-carbon",
    "antigravity/gemini-4-neon",
    "google/gemini-2.5-pro",
    "gemini-2.5-flash",
    "google/gemini-3-pro-preview",
  ]) {
    assert.equal(supportsReasoningEffort(id), true, id);
  }
  assert.equal(supportsReasoningEffort("gemini-1.5-pro"), false);
  assert.equal(supportsReasoningEffort("deepseek/deepseek-r1"), false);
});

test("reasoningSetting validates effort levels and ignores default", () => {
  assert.equal(reasoningSetting("default"), undefined);
  assert.equal(reasoningSetting(""), undefined);
  assert.equal(reasoningSetting("high"), "high");
  assert.equal(reasoningSetting("xhigh"), "xhigh");
  assert.throws(() => reasoningSetting("ultra"), /geçersiz/);
});

test("modelPayload injects Gemini/Antigravity reasoning_effort without mutating input or adapting retired providers", () => {
  const orig = { model: "google/gemini-2.5-pro", max_tokens: 16000, temperature: 0.4 };
  const geminiOut = modelPayload("gemini", "https://generativelanguage.googleapis.com/v1beta/openai", orig, "max");
  assert.equal(geminiOut.reasoning_effort, "high");
  assert.equal(orig.reasoning_effort, undefined);

  const orOut = modelPayload("gitmapp", "https://openrouter.ai/api/v1", { model: "antigravity/gemini-4-carbon", max_tokens: 20000 }, "xhigh");
  assert.equal(orOut.reasoning_effort, "high");
  assert.equal(effortForModel("antigravity/gemini-4-carbon", "xhigh"), "xhigh");

  const foreign = { model: "google/gemini-2.5-pro", max_tokens: 12000 };
  assert.deepEqual(modelPayload("anthropic", "https://api.anthropic.com/v1", foreign, "high"), foreign);
});
