import test from "node:test";
import assert from "node:assert/strict";
import { createOpenAIRealtimeCall, openAIRealtimeSession, openAIRealtimeModels } from "./openai-realtime.mjs";

const sdp = "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n";
const answer = "v=0\r\nm=audio 443 UDP/TLS/RTP/SAVPF 111\r\n";
const success = () => new Response(answer, { status: 201 });

test("OpenAI Realtime uses server multipart SDP and exposes no credential to the browser", async () => {
  const calls = [];
  const result = await createOpenAIRealtimeCall({ apiKeys: ["fixture-owner-key", "other-billing-key"], sdp,
    userId: "account-private-id", instructions: "Tek asistan", tools: [], voice: "unknown",
    fetchImpl: async (url, init) => { calls.push({ url, init }); return success(); } });
  assert.deepEqual(result, { sdp: answer, provider: "openai-realtime", model: "gpt-realtime-2.1" });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.openai.com/v1/realtime/calls");
  const init = calls[0].init;
  assert.equal(init.redirect, "error");
  assert.equal(init.headers.Authorization, "Bearer fixture-owner-key");
  assert.match(init.headers["OpenAI-Safety-Identifier"], /^[a-f0-9]{64}$/);
  assert.equal(init.headers["Content-Type"], undefined, "FormData owns the boundary");
  assert.equal(init.body.get("sdp"), sdp);
  const session = JSON.parse(init.body.get("session"));
  assert.equal(session.type, "realtime");
  assert.deepEqual(session.output_modalities, ["audio"]);
  assert.equal(session.audio.input.transcription.model, "gpt-transcribe");
  assert.equal(session.audio.input.turn_detection.interrupt_response, true);
  assert.equal(session.audio.output.voice, "marin");
  assert.doesNotMatch(JSON.stringify(result), /key|account-private/);
});

test("OpenAI Realtime never switches account after an authentication rejection", async () => {
  const calls = [];
  await assert.rejects(createOpenAIRealtimeCall({ apiKeys: ["bad-account", "good-other-account"], sdp,
    fetchImpl: async (_url, init) => { calls.push(init); return Response.json({ error: { code: "invalid_api_key", message: "private-key-detail" } }, { status: 401 }); }
  }), error => error.status === 502 && error.code === "voice_provider_auth" && !error.message.includes("private"));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].headers.Authorization, "Bearer bad-account");
});

test("Foreign or missing selected key is rejected before transport without choosing another key", async () => {
  for (const key of ["", "sk-hstgr-foreign", "sk-ant-foreign", "sk-or-foreign", "AIza-foreign", "gsk_foreign", "lms-foreign"]) {
    let calls = 0;
    await assert.rejects(createOpenAIRealtimeCall({ apiKeys: [key, "valid-other-account"], sdp, fetchImpl: async () => { calls++; return success(); } }), { status: 503 });
    assert.equal(calls, 0);
  }
});

test("Model access fallback remains on the same selected OpenAI account and is bounded", async () => {
  const calls = [];
  const result = await createOpenAIRealtimeCall({ apiKeys: ["owner-key", "other-key"], model: "openai/gpt-realtime-2.1", sdp,
    fetchImpl: async (_url, init) => { const model = JSON.parse(init.body.get("session")).model; calls.push({ model, init });
      return model === "gpt-realtime-2.1" ? Response.json({ error: { code: "model_not_found" } }, { status: 404 }) : success(); } });
  assert.equal(result.model, "gpt-realtime-2.1-mini");
  assert.deepEqual(calls.map(c => c.model), ["gpt-realtime-2.1", "gpt-realtime-2.1-mini"]);
  assert.ok(calls.every(c => c.init.headers.Authorization === "Bearer owner-key" && c.init.signal === calls[0].init.signal));
  assert.deepEqual(openAIRealtimeModels("gemini-4-live"), ["gpt-realtime-2.1", "gpt-realtime-2.1-mini"]);
});

test("Rate, billing and invalid-parameter failures are safe and do not retry", async () => {
  for (const [status, upstream, code] of [
    [429, { code: "insufficient_quota" }, "voice_provider_quota"],
    [429, { code: "rate_limit_exceeded" }, "voice_provider_rate_limited"],
    [400, { param: "session.audio" }, "voice_provider_request"],
    [503, {}, "voice_provider_unavailable"],
  ]) {
    let calls = 0;
    await assert.rejects(createOpenAIRealtimeCall({ apiKeys: ["owner-key"], sdp, fetchImpl: async () => {
      calls++; return Response.json({ error: { ...upstream, message: "private-provider-message" } }, { status, headers: { "retry-after": "7" } });
    } }), error => error.code === code && !error.message.includes("private") && (status !== 429 || error.status === 429));
    assert.equal(calls, 1);
  }
});

test("Malformed SDP cannot reserve a transport and malformed upstream SDP is not returned", async () => {
  let calls = 0;
  for (const invalid of ["", "v=0\r\nm=video 9 UDP/TLS/RTP/SAVPF 111", "not-sdp", "x".repeat(64000)]) {
    await assert.rejects(createOpenAIRealtimeCall({ apiKeys: ["key"], sdp: invalid, fetchImpl: async () => { calls++; return success(); } }), { status: 400, code: "voice_invalid_sdp" });
  }
  assert.equal(calls, 0);
  await assert.rejects(createOpenAIRealtimeCall({ apiKeys: ["key"], sdp, fetchImpl: async () => Response.json({ key: "secret" }) }), { code: "voice_provider_invalid_response" });
});

test("Cancelled setup never sends another attempt and does not leak abort internals", async () => {
  const controller = new AbortController(); controller.abort(); let calls = 0;
  await assert.rejects(createOpenAIRealtimeCall({ apiKeys: ["key"], sdp, signal: controller.signal, fetchImpl: async () => { calls++; return success(); } }), { code: "voice_provider_timeout" });
  assert.equal(calls, 0);
  const pending = new AbortController();
  await assert.rejects(createOpenAIRealtimeCall({ apiKeys: ["key"], sdp, signal: pending.signal,
    fetchImpl: async (_url, init) => { pending.abort(); init.signal.throwIfAborted(); } }), { code: "voice_provider_timeout" });
});

test("Personal assistants may require the existing action tool without losing Realtime audio settings", () => {
  const session = { ...openAIRealtimeSession({ tools: [{ type: "function", name: "agent_command", parameters: { type: "object", properties: { message: { type: "string" } }, required: ["message"] } }] }), tool_choice: "required" };
  assert.equal(session.tool_choice, "required");
  assert.equal(session.tools[0].name, "agent_command");
  assert.equal(session.audio.input.turn_detection.create_response, true);
});
