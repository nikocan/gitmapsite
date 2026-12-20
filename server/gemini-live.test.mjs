import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import {
  DEFAULT_GEMINI_LIVE_MODEL,
  GEMINI_LIVE_WS_ENDPOINT,
  resolveGeminiLiveModel,
  resolveGeminiLiveVoice,
  resolveGeminiThinkingLevel,
  toGeminiFunctionDeclarations,
  buildGeminiLiveSetup,
  createGeminiLiveSession,
} from "./gemini-live.mjs";
import { registerDot } from "./dot.mjs";

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("resolveGeminiLiveModel, resolveGeminiLiveVoice ve resolveGeminiThinkingLevel güvenli normalizasyon yapar", () => {
  assert.equal(resolveGeminiLiveModel(""), DEFAULT_GEMINI_LIVE_MODEL);
  assert.equal(resolveGeminiLiveModel("gpt-realtime-2.1"), "gemini-4-live");
  assert.equal(resolveGeminiLiveModel("models/gemini-4-live"), "gemini-4-live");
  assert.equal(resolveGeminiLiveModel("gemini-3.8-live"), "gemini-3.8-live");

  assert.equal(resolveGeminiLiveVoice(""), "Kore");
  assert.equal(resolveGeminiLiveVoice("aoede"), "Aoede");
  assert.equal(resolveGeminiLiveVoice("unknown-voice"), "Kore");

  assert.equal(resolveGeminiThinkingLevel(""), "MINIMAL");
  assert.equal(resolveGeminiThinkingLevel("low"), "LOW");
  assert.equal(resolveGeminiThinkingLevel("medium"), "MEDIUM");
  assert.equal(resolveGeminiThinkingLevel("high"), "HIGH");
  assert.equal(resolveGeminiThinkingLevel("xhigh"), "HIGH");
});

test("toGeminiFunctionDeclarations boş parameters alanını atlar, additionalProperties temizler ve NON_BLOCKING ekler", () => {
  const openAiTools = [
    {
      type: "function",
      name: "studyo_durumu",
      description: "Açık Stüdyo durumunu okur.",
      parameters: { type: "object", properties: {}, required: [], additionalProperties: false },
    },
    {
      type: "function",
      name: "yeni_proje_baslat",
      description: "Yeni proje başlatır.",
      parameters: {
        type: "object",
        properties: {
          text: { type: "string", description: "Proje tarifi" },
          kind: { type: "string", enum: ["app", "site", "game"], description: "Tür" },
          tags: { type: "array", items: { type: "string" } },
        },
        required: ["text", "missing_field"],
        additionalProperties: false,
      },
    },
  ];

  const syncDecls = toGeminiFunctionDeclarations(openAiTools, { nonBlocking: false });
  assert.equal(syncDecls.length, 2);
  assert.equal("parameters" in syncDecls[0], false, "zero-arg tool must omit parameters");
  assert.equal("behavior" in syncDecls[0], false);
  assert.equal(syncDecls[1].parameters.type, "OBJECT");
  assert.equal(syncDecls[1].parameters.properties.text.type, "STRING");
  assert.deepEqual(syncDecls[1].parameters.properties.kind.enum, ["app", "site", "game"]);
  assert.equal(syncDecls[1].parameters.properties.tags.type, "ARRAY");
  assert.equal(syncDecls[1].parameters.properties.tags.items.type, "STRING");
  assert.deepEqual(syncDecls[1].parameters.required, ["text"]);
  assert.equal("additionalProperties" in syncDecls[1].parameters, false);

  const asyncDecls = toGeminiFunctionDeclarations(openAiTools, { nonBlocking: true });
  assert.equal(asyncDecls[0].behavior, "NON_BLOCKING");
  assert.equal(asyncDecls[1].behavior, "NON_BLOCKING");
});

test("createGeminiLiveSession token üretir, 400 compat ve 404 model yedeği dener, 401/429 hatalarında tekrar etmez", async () => {
  const setup = buildGeminiLiveSetup({
    model: "gemini-4-live",
    voice: "Kore",
    instructions: "Test yönergesi",
    tools: [{ name: "studyo_durumu", description: "Durum" }],
    thinkingLevel: "LOW",
  });

  // 1) Successful mint
  let calls = [];
  const okRes = await createGeminiLiveSession({
    apiKey: "fixture-gemini-key",
    setup,
    fetchImpl: async (url, init) => {
      calls.push({ url, body: JSON.parse(init.body) });
      return new Response(JSON.stringify({ name: "auth_tokens/test-tok-1", expireTime: "2026-12-20T20:00:00Z" }), { status: 200 });
    },
  });
  assert.equal(okRes.token, "auth_tokens/test-tok-1");
  assert.equal(okRes.provider, "gemini-live");
  assert.equal(okRes.model, "gemini-4-live");
  assert.equal(okRes.wsEndpoint, GEMINI_LIVE_WS_ENDPOINT);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body.bidiGenerateContentSetup.generationConfig.thinkingConfig.thinkingLevel, "LOW");

  // 2) 400 invalid_argument retries once with compatibleVoiceSetup
  let compatCalls = 0;
  let lastCompatBody = null;
  const compatRes = await createGeminiLiveSession({
    apiKey: "fixture-gemini-key",
    setup,
    fetchImpl: async (_url, init) => {
      compatCalls++;
      lastCompatBody = JSON.parse(init.body);
      if (compatCalls === 1) {
        return new Response(JSON.stringify({ error: { status: "INVALID_ARGUMENT", message: "Unsupported field" } }), { status: 400 });
      }
      return new Response(JSON.stringify({ name: "auth_tokens/compat-tok" }), { status: 200 });
    },
  });
  assert.equal(compatCalls, 2);
  assert.equal(compatRes.token, "auth_tokens/compat-tok");
  assert.equal(lastCompatBody.bidiGenerateContentSetup.generationConfig.thinkingConfig, undefined);
  assert.equal(lastCompatBody.bidiGenerateContentSetup.tools[0].functionDeclarations[0].name, "studyo_durumu");

  // 3) 404 model not found falls back to gemini-3.8-live
  const modelsTried = [];
  const fbRes = await createGeminiLiveSession({
    apiKey: "fixture-gemini-key",
    setup,
    fetchImpl: async (_url, init) => {
      const b = JSON.parse(init.body);
      modelsTried.push(b.bidiGenerateContentSetup.model);
      if (modelsTried.length === 1) {
        return new Response(JSON.stringify({ error: { status: "NOT_FOUND", message: "Model not found" } }), { status: 404 });
      }
      return new Response(JSON.stringify({ name: "auth_tokens/fb-tok" }), { status: 200 });
    },
  });
  assert.deepEqual(modelsTried, ["models/gemini-4-live", "models/gemini-3.8-live"]);
  assert.equal(fbRes.model, "gemini-3.8-live");

  // 4) 401 and 429 never retry
  for (const [status, errStatus, expectedCode] of [
    [401, "UNAUTHENTICATED", "voice_provider_auth"],
    [429, "RESOURCE_EXHAUSTED", "voice_provider_quota"],
  ]) {
    let n = 0;
    await assert.rejects(
      createGeminiLiveSession({
        apiKey: "fixture-gemini-key",
        setup,
        fetchImpl: async () => {
          n++;
          return new Response(JSON.stringify({ error: { status: errStatus, message: "fail" } }), { status });
        },
      }),
      (err) => err.code === expectedCode && err.retryable === false,
    );
    assert.equal(n, 1, `status ${status} must not retry`);
  }
});

test("registerDot /state ve /live-token Gemini 4 Live ile Gopilot (Neon Orkestra) kurallarını bağlar ve yetkileri korur", async (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`
    CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,email_verified INT);
    CREATE TABLE server_settings(k TEXT PRIMARY KEY,v TEXT);
    CREATE TABLE agent_projects(id TEXT PRIMARY KEY,title TEXT);
    CREATE TABLE user_keys(user_id TEXT, provider TEXT, enc TEXT, PRIMARY KEY(user_id, provider));
  `);
  const admin = { id: "admin-1", email: "admin@gitmapp.test", email_verified: 1 };
  const user = { id: "user-1", email: "user@gitmapp.test", email_verified: 1 };
  const unverified = { id: "user-2", email: "u2@gitmapp.test", email_verified: 0 };
  db.prepare("INSERT INTO users VALUES(?,?,?)").run(admin.id, admin.email, 1);
  db.prepare("INSERT INTO users VALUES(?,?,?)").run(user.id, user.email, 1);
  db.prepare("INSERT INTO users VALUES(?,?,?)").run(unverified.id, unverified.email, 0);

  const routes = new Map();
  const capturedSetups = [];
  const need = (cond, code, msg) => { if (!cond) throw Object.assign(new Error(msg), { code, status: code }); };

  registerDot({
    db,
    need,
    route: (m, p, fn) => routes.set(m + " " + p, fn),
    keys: () => [],
    geminiKeys: () => ["fixture-gemini-key"],
    geminiLiveModel: () => "gemini-4-live",
    geminiThinkingLevel: () => "LOW",
    model: () => "gpt-realtime-2.1",
    interval: 0,
    clock: () => Date.parse("2026-12-20T12:00:00Z"),
    isAdmin: (u) => u?.id === admin.id,
    encKey: (v) => "e:" + v,
    decKey: (v) => v.slice(2),
    getFleetAgentSummary: (id) => (id === "ecza-oti" ? { id: "ecza-oti", name: "EczaB2B", assistantName: "Oti", online: true } : null),
    listFleetAgents: () => [{ id: "ecza-oti", name: "EczaB2B", app: { assistant: "Oti" }, online: true, counts: { open: 1 } }],
    fetchImpl: async (_url, init) => {
      capturedSetups.push(JSON.parse(init.body).bidiGenerateContentSetup);
      return new Response(JSON.stringify({ name: "auth_tokens/live-123", expireTime: "2026-12-20T12:30:00Z" }), { status: 200 });
    },
    userPrefix: "/api/dot",
  });

  // GET /api/dot/state advertises gemini-live
  const state = await routes.get("GET /api/dot/state")({
    user,
    url: new URL("http://localhost/api/dot/state"),
    params: {},
  });
  assert.equal(state.voiceEngine, "gemini-live");
  assert.equal(state.voice, true);
  assert.equal(state.voiceProviders.geminiLive, true);
  assert.equal(state.voiceProviders.openaiRealtime, false);

  // Auth checks: 401 unauthenticated on /api/dot/live-token, 403 for admin-only project
  db.prepare("INSERT INTO agent_projects VALUES(?,?)").run("adm-proj-1", "Yönetici Projesi");
  await assert.rejects(
    async () => await routes.get("POST /api/dot/live-token")({ user: null, body: {}, params: {}, url: new URL("http://localhost/api/dot/live-token") }),
    { code: 401 },
  );
  await assert.rejects(
    async () => await routes.get("POST /api/dot/live-token")({ user, body: { project: "adm-proj-1" }, params: {}, url: new URL("http://localhost/api/dot/live-token") }),
    { code: 403 },
  );

  // 200 user /api/dot/live-token
  const tok = await routes.get("POST /api/dot/live-token")({
    user,
    body: { voiceSessionId: randomUUID(), renewalId: randomUUID(), screen: "studio", studio: "st-1", fleetAgentId: "ecza-oti" },
    params: {},
    url: new URL("http://localhost/api/dot/live-token"),
  });
  assert.equal(tok.provider, "gemini-live");
  assert.equal(tok.token, "auth_tokens/live-123");
  assert.equal(tok.thinkingLevel, "LOW");
  assert.equal(tok.codingEngine, "Gopilot (Neon Orkestra)");
  const userSetup = capturedSetups[0];
  const userSys = userSetup.systemInstruction.parts[0].text;
  assert.match(userSys, /GİTMAPP PLATFORM KURALLARI/);
  assert.match(userSys, /Oti ↔ Gopilot \(Neon Orkestra\)/);
  assert.doesNotMatch(userSys, /ecza-oti/, "normal users must not receive admin fleetAgent context");
  const userDecls = userSetup.tools[0].functionDeclarations;
  assert.ok(userDecls.some((d) => d.name === "yeni_proje_baslat"));
  assert.ok(userDecls.some((d) => d.name === "studyo_oner"));
  assert.ok(userDecls.every((d) => d.behavior === "NON_BLOCKING"), "LOW thinking requires NON_BLOCKING declarations");

  // 200 admin /api/admin/dot/live-token receives activeFleetAgent
  const admTok = await routes.get("POST /api/admin/dot/live-token")({
    user: admin,
    body: { voiceSessionId: randomUUID(), renewalId: randomUUID(), screen: "yonetim-komuta", fleetAgentId: "ecza-oti" },
    params: {},
    url: new URL("http://localhost/api/admin/dot/live-token"),
  });
  assert.equal(admTok.provider, "gemini-live");
  const admSys = capturedSetups[1].systemInstruction.parts[0].text;
  assert.match(admSys, /EczaB2B/);
});

test("spectrum/dot-live.js PCM dönüştürücüleri ve dot.js bağlantısı doğru çalışır", () => {
  const src = read("spectrum/dot-live.js");
  const ctx = {
    window: null,
    btoa: (s) => Buffer.from(s, "binary").toString("base64"),
    atob: (s) => Buffer.from(s, "base64").toString("binary"),
    WeakSet,
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(src, ctx);

  const gl = ctx.window.GitmappGeminiLive;
  assert.ok(gl && typeof gl.connect === "function");
  assert.equal(gl.GEMINI_LIVE_WS_ENDPOINT, GEMINI_LIVE_WS_ENDPOINT);

  // Downsample 48 kHz -> 16 kHz (3:1)
  const samples = new Float32Array(4800).fill(0.5);
  const pcm = gl.downsampleToPcm16(samples, 48000, 16000);
  assert.equal(pcm.length, 1600);
  assert.ok(pcm[0] > 15000 && pcm[0] < 17000);

  // Base64 roundtrip
  const b64 = gl.int16ToBase64(pcm);
  const back = gl.base64ToInt16(b64);
  assert.equal(back.length, pcm.length);
  assert.equal(back[0], pcm[0]);

  const dotSrc = read("spectrum/dot.js");
  assert.match(dotSrc, /async function startGeminiLiveVoice\(/);
  assert.match(dotSrc, /request\("POST", "\/live-token"/);
  assert.match(dotSrc, /window\.GitmappGeminiLive\.connect\(/);
  assert.match(dotSrc, /callTool\(\{ call_id: safeCallId, name: call\.name, arguments: JSON\.stringify\(call\.args \|\| \{\}\) \}\)/);
});
