import { test } from "node:test";
import assert from "node:assert/strict";
import { isSpectrumSol, modelPayload, reasoningSetting } from "./model-policy.mjs";

test("Sol exact identity never matches another model or a fuzzy alias", () => {
  assert.equal(isSpectrumSol("gpt-6.2-sol"), true);
  assert.equal(isSpectrumSol("openai/gpt-6.2-sol"), true);
  for (const id of ["gpt-6-sol", "gpt-6.2-astra", "gpt-6.2-sol-custom", "unknown/gpt-6.2-sol", "GPT 6.2 Sol"]) assert.equal(isSpectrumSol(id), false);
});
test("direct OpenAI preserves explicit xhigh and converts output budget without mutating caller", () => {
  const original = { model: "openai/gpt-6.2-sol", max_tokens: 14000, temperature: .5, stream: true, messages: [] };
  const result = modelPayload("openai", "https://api.openai.com/v1", original, "xhigh");
  assert.equal(result.model, "gpt-6.2-sol"); assert.equal(result.reasoning_effort, "xhigh");
  assert.equal(result.max_completion_tokens, 14000); assert.equal(result.max_tokens, undefined); assert.equal(result.temperature, undefined);
  assert.equal(original.max_tokens, 14000); assert.equal(original.temperature, .5);
});
test("OpenRouter receives reasoning object while retaining catalog identity", () => {
  const result = modelPayload("gitmapp", "https://openrouter.ai/api/v1", { model: "openai/gpt-6.2-sol", max_tokens: 16000 }, "xhigh");
  assert.equal(result.model, "openai/gpt-6.2-sol"); assert.equal(result.max_tokens, 16000);
  assert.deepEqual(result.reasoning, { effort: "xhigh" }); assert.equal(result.reasoning_effort, undefined);
});
test("default effort is absent; stale Sol settings do not leak to other models or unknown providers", () => {
  assert.equal(reasoningSetting("default"), undefined);
  const plain = { model: "claude-sonnet-5", max_tokens: 20000, temperature: .4 };
  assert.deepEqual(modelPayload("anthropic", "https://api.anthropic.com/v1", plain, "xhigh"), plain);
  const sol = { model: "gpt-6.2-sol", max_tokens: 20000 };
  assert.deepEqual(modelPayload("lmstudio", "https://api.lmstudio.ai/v1", sol, "xhigh"), sol);
  assert.equal(modelPayload("openai", "http://localhost:1234", sol, "default").reasoning_effort, undefined);
  assert.throws(() => reasoningSetting("ultra"), /geçersiz/);
});
