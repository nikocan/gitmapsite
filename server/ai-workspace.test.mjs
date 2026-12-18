import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ws = require("../spectrum/ai-workspace.js");

test("ai-workspace filters OpenAI/ChatGPT models, normalizes stale choices, and uses Gemini media refs", async () => {
  assert.equal(ws.isBlockedOpenAIModel("openai/gpt-5.4"), true);
  assert.equal(ws.isBlockedOpenAIModel("gpt-4o-mini"), true);
  assert.equal(ws.isBlockedOpenAIModel("o3-mini"), true);
  assert.equal(ws.isBlockedOpenAIModel("chatgpt-4o-latest"), true);
  assert.equal(ws.isBlockedOpenAIModel("google/gemini-2.5-pro"), false);
  assert.equal(ws.isTextModel("openai/gpt-5"), false);
  assert.equal(ws.isTextModel("google/gemini-2.5-flash"), true);

  const cat = ws.catalog({
    platform: [{ id: "openai/gpt-5.4" }, { id: "google/gemini-2.5-flash", tier: "hizli" }],
    antigravityModels: [{ id: "antigravity/neon-orchestrator" }, { id: "openai/gpt-5.5" }],
    byok: [
      { provider: "openai", models: [{ id: "gpt-4.1" }] },
      { provider: "gemini", models: [{ id: "gemini-2.5-pro" }, { id: "gpt-5" }] },
    ],
  });
  assert.deepEqual(cat.platform.map(m => m.id), ["google/gemini-2.5-flash"]);
  assert.deepEqual(cat.antigravityModels.map(m => m.id), ["antigravity/neon-orchestrator"]);
  assert.deepEqual(cat.byok.map(a => a.provider), ["gemini"]);
  assert.deepEqual(cat.byok[0].models.map(m => m.id), ["gemini-2.5-pro"]);

  assert.deepEqual(ws.normalizeChoice({ provider: "openai", model: "gpt-5.4" }), ws.AUTO);
  assert.deepEqual(ws.normalizeChoice({ provider: "chatgpt", model: "gpt-5.4" }), ws.AUTO);
  assert.deepEqual(ws.normalizeChoice({ provider: "gitmapp", model: "openai/gpt-4o" }), ws.AUTO);
  assert.deepEqual(ws.normalizeChoice({ provider: "gemini", model: "gemini-2.5-pro" }), {
    provider: "gemini", model: "gemini-2.5-pro", autoModel: false
  });

  const ic = ws.imageCatalog({ models: [{ id: "gpt-image-2.6" }, { id: "gemini-2.5-flash-image" }] });
  assert.deepEqual(ic.models.map(m => m.id), ["gemini-2.5-flash-image"]);
  assert.equal(ws.imageModel("gpt-image-2.6", ic), "auto");
  assert.equal(ws.imageModel("gemini-2.5-flash-image", ic), "gemini-2.5-flash-image");

  assert.deepEqual(ws.mediaReference({ assetId: "img_1" }), { assetId: "img_1", type: "image", src: "gemini" });
  const hydrated = await ws.hydrateMedia({ assetId: "img_1" }, async () => ({ data: "data:image/png;base64,AAAA" }));
  assert.equal(hydrated.url, "data:image/png;base64,AAAA");
});
