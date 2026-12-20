import assert from "node:assert/strict";
import test from "node:test";
import {
  GEMINI_LIVE_DEFAULT_VOICE,
  GEMINI_LIVE_MODEL,
  GEMINI_LIVE_WS_URL,
  createGeminiLiveToken,
  geminiLiveModel,
  geminiLiveSetup,
  geminiLiveVoice,
  openAIToolsToGeminiDeclarations
} from "./gemini-live.mjs";

const FIXTURE_KEY = "AIzaSyFixtureGeminiLiveKey123456";
const OTHER_KEY = "AIzaSyOtherAccountKey654321000";

test("Gemini Live model and voice normalization reject OpenAI-only voices", () => {
  assert.equal(geminiLiveModel(""), GEMINI_LIVE_MODEL);
  assert.equal(geminiLiveModel("models/gemini-4-live"), "gemini-4-live");
  assert.equal(geminiLiveModel("gemini/gemini-4-live"), "gemini-4-live");
  assert.equal(geminiLiveModel("gpt-realtime-2.1"), GEMINI_LIVE_MODEL);
  assert.equal(geminiLiveModel("gemini-3.8-live"), "gemini-3.8-live");

  assert.equal(geminiLiveVoice(""), GEMINI_LIVE_DEFAULT_VOICE);
  assert.equal(geminiLiveVoice("marin"), GEMINI_LIVE_DEFAULT_VOICE);
  assert.equal(geminiLiveVoice("nova"), GEMINI_LIVE_DEFAULT_VOICE);
  assert.equal(geminiLiveVoice("cedar"), GEMINI_LIVE_DEFAULT_VOICE);
  assert.equal(geminiLiveVoice("Aoede"), "Aoede");
  assert.equal(geminiLiveVoice("invalid voice!"), GEMINI_LIVE_DEFAULT_VOICE);
});

test("openAIToolsToGeminiDeclarations recursively strips additionalProperties", () => {
  const decls = openAIToolsToGeminiDeclarations([
    {
      type: "function",
      name: "dal_ac",
      description: "Yeni dal aç",
      parameters: {
        type: "object",
        additionalProperties: false,
        required: ["name"],
        properties: {
          name: { type: "string", description: "Dal adı" },
          meta: {
            type: "object",
            additionalProperties: true,
            properties: {
              tags: {
                type: "array",
                items: { type: "string", additionalProperties: false }
              }
            }
          }
        }
      }
    },
    { type: "other", name: "ignored" }
  ]);
  assert.equal(decls.length, 1);
  assert.equal(decls[0].name, "dal_ac");
  assert.equal("additionalProperties" in decls[0].parameters, false);
  assert.equal("additionalProperties" in decls[0].parameters.properties.meta, false);
  assert.equal("additionalProperties" in decls[0].parameters.properties.meta.properties.tags.items, false);
  assert.deepEqual(decls[0].parameters.required, ["name"]);
});

test("createGeminiLiveToken posts locked v1beta auth_tokens request without exposing key", async () => {
  let seenUrl, seenInit;
  const fixedNow = Date.parse("2026-12-20T12:00:00.000Z");
  const result = await createGeminiLiveToken({
    apiKeys: [FIXTURE_KEY, OTHER_KEY],
    model: "gemini-4-live",
    instructions: "Sen Oti'sin.",
    tools: [
      {
        type: "function",
        name: "ekran_durumu",
        description: "Durumu oku",
        parameters: { type: "object", properties: {}, required: [], additionalProperties: false }
      }
    ],
    voice: "marin",
    userId: "user-42",
    resumptionHandle: "resume-handle-abc",
    now: () => fixedNow,
    fetchImpl: async (url, init) => {
      seenUrl = url;
      seenInit = init;
      return Response.json({
        name: "auth_tokens/ephemeral-xyz-123",
        expireTime: "2026-12-20T12:30:00.000Z"
      }, { status: 200 });
    }
  });

  assert.equal(seenUrl, "https://generativelanguage.googleapis.com/v1beta/auth_tokens");
  assert.equal(seenInit.method, "POST");
  assert.equal(seenInit.redirect, "error");
  assert.equal(seenInit.headers["x-goog-api-key"], FIXTURE_KEY);
  const body = JSON.parse(seenInit.body);
  assert.equal(body.uses, 1);
  assert.equal(body.expireTime, "2026-12-20T12:30:00.000Z");
  assert.equal(body.newSessionExpireTime, "2026-12-20T12:01:30.000Z");
  assert.equal(body.fieldMask, undefined);

  const setup = body.bidiGenerateContentSetup;
  assert.equal(setup.model, "models/gemini-4-live");
  assert.deepEqual(setup.generationConfig.responseModalities, ["AUDIO"]);
  assert.equal(setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, "Kore");
  assert.equal(setup.generationConfig.speechConfig.languageCode, "tr-TR");
  assert.equal(setup.generationConfig.thinkingConfig, undefined);
  assert.deepEqual(setup.systemInstruction, { parts: [{ text: "Sen Oti'sin." }] });
  assert.equal(setup.tools[0].functionDeclarations[0].name, "ekran_durumu");
  assert.equal("additionalProperties" in setup.tools[0].functionDeclarations[0].parameters, false);
  assert.deepEqual(setup.inputAudioTranscription, {});
  assert.deepEqual(setup.outputAudioTranscription, {});
  assert.deepEqual(setup.contextWindowCompression, { slidingWindow: {} });
  assert.deepEqual(setup.sessionResumption, { handle: "resume-handle-abc" });
  assert.match(setup.labels.safety_identifier, /^gm_[0-9a-f]{48}$/);

  assert.deepEqual(result, {
    provider: "gemini-live",
    model: "gemini-4-live",
    token: "auth_tokens/ephemeral-xyz-123",
    wsUrl: GEMINI_LIVE_WS_URL,
    expireTime: "2026-12-20T12:30:00.000Z",
    voice: "Kore"
  });
});

test("createGeminiLiveToken never switches accounts when first key fails or is invalid", async () => {
  let calls = 0;
  await assert.rejects(
    createGeminiLiveToken({
      apiKeys: [FIXTURE_KEY, OTHER_KEY],
      fetchImpl: async () => {
        calls++;
        return Response.json({ error: { status: "PERMISSION_DENIED", message: "bad key " + FIXTURE_KEY } }, { status: 403 });
      }
    }),
    error => {
      assert.equal(error.status, 502);
      assert.equal(error.code, "voice_provider_auth");
      assert.equal(error.scope, "provider");
      assert.doesNotMatch(error.message, new RegExp(FIXTURE_KEY));
      return true;
    }
  );
  assert.equal(calls, 1);

  await assert.rejects(
    createGeminiLiveToken({
      apiKeys: ["sk-openai-not-gemini", OTHER_KEY],
      fetchImpl: async () => { throw new Error("must not call"); }
    }),
    error => error.status === 503 && error.code === "voice_provider_unavailable" && error.scope === "provider"
  );
});

test("createGeminiLiveToken maps upstream errors safely without leaking raw body", async () => {
  await assert.rejects(
    createGeminiLiveToken({
      apiKeys: [FIXTURE_KEY],
      fetchImpl: async () => Response.json({ error: { status: "RESOURCE_EXHAUSTED", message: "Quota exceeded secret" } }, { status: 429 })
    }),
    error => error.status === 429 && error.code === "voice_provider_quota" && error.scope === "provider" && !/secret/i.test(error.message)
  );

  await assert.rejects(
    createGeminiLiveToken({
      apiKeys: [FIXTURE_KEY],
      fetchImpl: async () => Response.json({ error: { message: "Model not found" } }, { status: 404 })
    }),
    error => error.status === 502 && error.code === "voice_provider_model" && error.scope === "provider"
  );

  await assert.rejects(
    createGeminiLiveToken({
      apiKeys: [FIXTURE_KEY],
      fetchImpl: async () => Response.json({ name: "invalid-token-format" }, { status: 200 })
    }),
    error => error.status === 502 && error.code === "voice_provider_invalid_response" && error.scope === "provider"
  );

  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    createGeminiLiveToken({
      apiKeys: [FIXTURE_KEY],
      signal: controller.signal,
      fetchImpl: async (_u, init) => { throw Object.assign(new Error("aborted"), { name: "AbortError" }); }
    }),
    error => error.status === 504 && error.code === "voice_provider_timeout" && error.scope === "provider"
  );
});

test("geminiLiveSetup omits empty labels/tools/instructions cleanly", () => {
  const setup = geminiLiveSetup({});
  assert.equal(setup.model, "models/gemini-4-live");
  assert.equal(setup.systemInstruction, undefined);
  assert.equal(setup.tools, undefined);
  assert.equal(setup.labels, undefined);
  assert.deepEqual(setup.sessionResumption, {});
});
