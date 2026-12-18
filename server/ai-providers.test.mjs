import test from "node:test";
import assert from "node:assert/strict";
import {
  GEMINI_BASE,
  GEMINI_ORIGIN,
  OPENROUTER_BASE,
  geminiKey,
  openRouterKey,
  geminiBase,
  geminiOrigin,
  openRouterBase,
  isBlockedOpenAIModel,
  isUsableTextModel
} from "./ai-providers.mjs";

test("ai-providers: rejects OpenAI/ChatGPT/foreign keys and validates Gemini & OpenRouter keys", () => {
  assert.equal(geminiKey("AIzaSyTestFixture123456789"), "AIzaSyTestFixture123456789");
  assert.equal(geminiKey("sk-proj-isolated-123456789"), "");
  assert.equal(geminiKey("sk-or-v1-1234567890123"), "");
  assert.equal(geminiKey("AIza short"), "");

  assert.equal(openRouterKey("sk-or-v1-1234567890123"), "sk-or-v1-1234567890123");
  assert.equal(openRouterKey("sk-proj-1234567890123456"), "");
  assert.equal(openRouterKey("AIzaSyTestFixture123456789"), "");
});

test("ai-providers: blocks ALL ChatGPT/OpenAI models on every upstream including OpenRouter", () => {
  for (const blocked of [
    "gpt-5.4",
    "gpt-5.4-mini",
    "gpt-4.1",
    "gpt-6.2-sol",
    "chatgpt-4o-latest",
    "openai/gpt-5.5",
    "openai/o3",
    "openai/o4-mini",
    "o1-mini",
    "o3",
    "o4-mini",
    "dall-e-3",
    "whisper-1",
    "sora-2",
    "codex-mini"
  ]) {
    assert.equal(isBlockedOpenAIModel(blocked), true, `Expected blocked: ${blocked}`);
    assert.equal(isUsableTextModel(blocked, "gemini"), false);
    assert.equal(isUsableTextModel(blocked, "openrouter"), false);
    assert.equal(isUsableTextModel(blocked, "openai"), false);
  }

  assert.equal(isUsableTextModel("gemini-2.5-flash", "gemini"), true);
  assert.equal(isUsableTextModel("models/gemini-2.5-pro", "gemini"), true);
  assert.equal(isUsableTextModel("gemini-4-neon", "gemini"), true);
  assert.equal(isUsableTextModel("gemini-2.5-flash-image", "gemini"), false);
  assert.equal(isUsableTextModel("gemini-4-live", "gemini"), false);
  assert.equal(isUsableTextModel("anthropic/claude-sonnet-4.5", "openrouter"), true);
  assert.equal(isUsableTextModel("google/gemini-2.5-pro", "openrouter"), true);
  assert.equal(isUsableTextModel("anthropic/claude-sonnet-4.5:batch", "openrouter"), false);
  assert.equal(isUsableTextModel("gemini-2.5-flash", "openai"), false);
});

test("ai-providers: bases only allow loopback overrides in non-production test env", () => {
  assert.equal(geminiBase({ NODE_ENV: "production", TEST_GEMINI_BASE: "http://127.0.0.1:9999/v1" }), GEMINI_BASE);
  assert.equal(geminiOrigin({ NODE_ENV: "production", TEST_GEMINI_ORIGIN: "http://127.0.0.1:9999" }), GEMINI_ORIGIN);
  assert.equal(openRouterBase({ NODE_ENV: "production", TEST_OPENROUTER_BASE: "http://127.0.0.1:9999/v1" }), OPENROUTER_BASE);

  assert.equal(geminiBase({ NODE_ENV: "test", TEST_GEMINI_BASE: "http://127.0.0.1:4567/v1" }), "http://127.0.0.1:4567/v1");
  assert.equal(geminiOrigin({ NODE_ENV: "test", TEST_GEMINI_BASE: "http://127.0.0.1:4567/v1" }), "http://127.0.0.1:4567");
  assert.equal(geminiOrigin({ NODE_ENV: "test", TEST_GEMINI_ORIGIN: "http://127.0.0.1:4568" }), "http://127.0.0.1:4568");
  assert.equal(openRouterBase({ NODE_ENV: "test", TEST_OPENROUTER_BASE: "http://localhost:4569/v1" }), "http://localhost:4569/v1");
});
