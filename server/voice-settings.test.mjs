import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { registerDot } from "./dot.mjs";
import { mintGeminiLiveToken } from "./gemini-live.mjs";
import {
  VOICE_DEFAULTS, createVoiceSettingsStore, normalizeVoiceSettings, publicVoiceSettings, registerVoiceSettings
} from "./voice-settings.mjs";

const admin = { id: "voice-admin", email: "voice-admin@example.test", email_verified: 1 };
const member = { id: "voice-member", email: "voice-member@example.test", email_verified: 1 };
const SDP = "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111";
const ids = () => ({ voiceSessionId: randomUUID(), renewalId: randomUUID() });
class HttpError extends Error { constructor(code, message) { super(message); this.code = code; } }
const need = (condition, code, message) => { if (!condition) throw new HttpError(code, message); };

function database(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,email_verified INT);
    CREATE TABLE server_settings(k TEXT PRIMARY KEY,v TEXT);
    CREATE TABLE agent_projects(id TEXT PRIMARY KEY,title TEXT);
    CREATE TABLE apps(id TEXT PRIMARY KEY,owner_id TEXT,title TEXT,html TEXT,github_repo TEXT);
    CREATE TABLE user_keys(user_id TEXT,provider TEXT,enc TEXT,PRIMARY KEY(user_id,provider));`);
  for (const user of [admin, member]) db.prepare("INSERT INTO users VALUES(?,?,?)").run(user.id, user.email, 1);
  return db;
}

test("Sesli asistan ayarları: varsayılan Gemini, otomatik geçiş açık, kadın ses; hatalı değerler varsayılana döner", () => {
  assert.deepEqual(normalizeVoiceSettings(), { ...VOICE_DEFAULTS });
  assert.deepEqual(normalizeVoiceSettings({ primary: "claude", autoFallback: "evet", gender: "robot", geminiModel: "bad model!", userDailyLimit: -3 }), { ...VOICE_DEFAULTS });
  const s = normalizeVoiceSettings({ primary: "openai", autoFallback: false, gender: "male", geminiModel: "models/gemini-4-live", userDailyLimit: 5 });
  assert.equal(s.primary, "openai");
  assert.equal(s.autoFallback, false);
  assert.equal(s.gender, "male");
  assert.equal(s.geminiModel, "gemini-4-live");
  assert.equal(s.userDailyLimit, 5);
  assert.deepEqual(publicVoiceSettings(s), { primary: "openai", autoFallback: false, gender: "male" });
});

test("Sesli asistan ayarları kalıcıdır ve yönetim uçları doğrular, anahtar göstermez", async t => {
  const db = database(t), routes = new Map(), fetched = [];
  registerVoiceSettings({
    db, need, route: (method, path, action) => routes.set(method + " " + path, action),
    geminiKeys: () => ["gemini-secret-fixture"], openaiKeys: () => [],
    geminiBaseUrl: () => "https://gemini.example",
    fetchImpl: async (url, options) => {
      fetched.push({ url: String(url), body: JSON.parse(options.body || "{}") });
      return Response.json({ name: "auth_tokens/settings-test" });
    }
  });
  const call = (method, path, body) => routes.get(method + " /api/admin/voice-settings" + path)({ user: admin, body });
  const initial = call("GET", "");
  assert.equal(initial.primary, "gemini");
  assert.equal(initial.autoFallback, true);
  assert.deepEqual(initial.providers, { gemini: true, openai: false });
  assert.doesNotMatch(JSON.stringify(initial), /secret-fixture/);
  const saved = call("PUT", "", { primary: "openai", gender: "male", autoFallback: false, openaiModel: "gpt-realtime-2", userDailyLimit: 12 });
  assert.equal(saved.primary, "openai");
  assert.equal(saved.gender, "male");
  assert.equal(saved.userDailyLimit, 12);
  assert.deepEqual(createVoiceSettingsStore({ db }).get(), { ...VOICE_DEFAULTS, primary: "openai", gender: "male", autoFallback: false, openaiModel: "gpt-realtime-2", userDailyLimit: 12 });
  for (const body of [{ primary: "device" }, { gender: "x" }, { autoFallback: "on" }, { userDailyLimit: 5000 }, { geminiModel: "a b" }, {}]) {
    assert.throws(() => call("PUT", "", body), error => error.code === 400, JSON.stringify(body));
  }
  call("PUT", "", { primary: "gemini" });
  const ok = await call("POST", "/test", { provider: "gemini" });
  assert.equal(ok.ok, true);
  assert.equal(ok.model, "gemini-4-live");
  assert.equal(ok.voice, "Charon", "male gender uses the Gemini male voice");
  assert.equal(fetched[0].url, "https://gemini.example/v1beta/auth_tokens");
  const missing = await call("POST", "/test", { provider: "openai" });
  assert.equal(missing.ok, false);
  assert.match(missing.message, /OpenAI API anahtarı yok/);
});

test("ChatGPT bağlantı testi erişilemeyen modeli atlar ve ilk erişilebilir Realtime modelini bildirir", async t => {
  const db = database(t), routes = new Map(), asked = [];
  registerVoiceSettings({
    db, need, route: (method, path, action) => routes.set(method + " " + path, action),
    openaiKeys: () => ["openai-fixture"],
    fetchImpl: async url => {
      const model = decodeURIComponent(String(url).split("/").pop());
      asked.push(model);
      return model === "gpt-realtime-2" ? new Response("{}", { status: 404 }) : Response.json({ id: model });
    }
  });
  const result = await routes.get("POST /api/admin/voice-settings/test")({ user: admin, body: { provider: "openai" } });
  assert.deepEqual(asked, ["gpt-realtime-2", "gpt-realtime"]);
  assert.equal(result.ok, true);
  assert.equal(result.model, "gpt-realtime");
  assert.equal(result.voice, "marin");
});

function dotFixture(t, settings = {}) {
  const db = database(t), routes = new Map(), requests = [];
  const store = createVoiceSettingsStore({ db });
  if (Object.keys(settings).length) store.set(settings);
  registerDot({
    db, need, route: (method, path, action) => routes.set(method + " " + path, action),
    keys: () => ["openai-fixture"], geminiKeys: () => ["gemini-fixture"],
    model: () => "gpt-realtime-2", geminiLiveModel: () => "", geminiBaseUrl: () => "https://gemini.example",
    userPrefix: "/api/dot", interval: 0, isAdmin: user => user?.id === admin.id, voiceSettings: store,
    encKey: value => "e:" + value, decKey: value => value.slice(2), chatDot: async () => "ok",
    codeAgent: { project: () => null, sessions: { create() {}, view() { return null; }, message() {}, answer() {}, stop() {} } },
    fetchImpl: async (url, options) => {
      const entry = { url: String(url), options };
      requests.push(entry);
      if (entry.url.includes("api.openai.com")) return new Response("v=0\r\nm=audio 443 UDP/TLS/RTP/SAVPF 111", { status: 201 });
      return Response.json({ name: "auth_tokens/dot-fixture" });
    }
  });
  const call = (method, path, { user = admin, body = {}, adminRoute = true } = {}) => {
    const base = adminRoute ? "/api/admin/dot" : "/api/dot";
    return routes.get(method + " " + base + path)({ user, body, params: {}, url: new URL("https://voice.example" + base + path) });
  };
  return { db, store, call, requests };
}

test("Dot durumu yönetim ayarını yansıtır; Gemini erkek sesi, sade kurulum ve dışlanan model iletilir", async t => {
  const f = dotFixture(t, { gender: "male" });
  const state = f.call("GET", "/state");
  assert.deepEqual(state.voiceSettings, { primary: "gemini", autoFallback: true, gender: "male", ttsVoice: "onyx" });
  assert.equal(state.voiceEngine, "gemini-4-live");
  assert.equal(state.voiceQuota.unlimited, true);
  const token = await f.call("POST", "/live-token", { body: { ...ids(), compat: true, excludeModels: ["gemini-4-live"] } });
  const setup = JSON.parse(f.requests.at(-1).options.body).bidiGenerateContentSetup;
  assert.equal(setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, "Charon");
  assert.equal(setup.model, "models/gemini-3.8-live", "the rejected model is skipped");
  assert.equal(setup.contextWindowCompression, undefined, "compat uses the minimal setup");
  assert.equal(token.model, "gemini-3.8-live");
  f.store.set({ primary: "openai", autoFallback: false, gender: "female" });
  assert.equal(f.call("GET", "/state").voiceEngine, "openai-realtime");
});

test("ChatGPT Realtime yönetimden seçilen modeli ve sesi kullanır; üye günlük hakkı panelden ayarlanır", async t => {
  const f = dotFixture(t, { gender: "male", openaiModel: "gpt-realtime-mini", userDailyLimit: 1 });
  const reply = await f.call("POST", "/voice", { body: { ...ids(), sdp: SDP } });
  const session = JSON.parse(f.requests.at(-1).options.body.get("session"));
  assert.equal(session.model, "gpt-realtime-mini");
  assert.equal(session.audio.output.voice, "cedar");
  assert.equal(reply.voice, "cedar");
  const memberCall = body => f.call("POST", "/voice", { user: member, adminRoute: false, body: { ...ids(), sdp: SDP, ...body } });
  const first = await memberCall();
  assert.equal(first.voiceQuota.limit, 1);
  assert.equal(first.voiceQuota.remaining, 0);
  await assert.rejects(memberCall(), error => error.code === 429 && error.extra?.code === "voice_daily_limit");
  f.store.set({ userDailyLimit: 3 });
  const more = await memberCall();
  assert.equal(more.voiceQuota.remaining, 1);
  for (let i = 0; i < 4; i++) await f.call("POST", "/voice", { body: { ...ids(), sdp: SDP } });
  assert.equal(f.db.prepare("SELECT count FROM dot_voice_starts WHERE user_id=?").get(admin.id), undefined, "admin is never charged");
});

test("Gemini Live jetonu: dışlanan modeller atlanır, liste boşalırsa yine de denenir; compat tek sade kurulum gönderir", async () => {
  const sent = [];
  const fetchImpl = async (_url, init) => { sent.push(JSON.parse(init.body).bidiGenerateContentSetup); return Response.json({ name: "auth_tokens/x" }); };
  const a = await mintGeminiLiveToken({ apiKeys: ["k"], baseUrl: "https://g.example", excludeModels: ["gemini-4-live", "models/gemini-3.8-live"], fetchImpl });
  assert.equal(a.model, "gemini-3.1-flash-live-preview");
  assert.equal(a.compat, false);
  const everything = ["gemini-4-live", "gemini-3.8-live", "gemini-3.1-flash-live-preview", "gemini-2.5-flash-native-audio-latest"];
  const b = await mintGeminiLiveToken({ apiKeys: ["k"], baseUrl: "https://g.example", excludeModels: everything, fetchImpl });
  assert.equal(b.model, "gemini-4-live");
  sent.length = 0;
  const c = await mintGeminiLiveToken({ apiKeys: ["k"], baseUrl: "https://g.example", compat: true, resumptionHandle: "h", fetchImpl });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].sessionResumption, undefined);
  assert.equal(c.compat, true);
});

test("dot-live.js: kurulum modeli adlandırır, Gemini kurulumu reddederse kapanış kodu ve sağlayıcı hatası döner", async () => {
  const { readFileSync } = await import("node:fs");
  const vm = await import("node:vm");
  const ctx = { console, setTimeout, clearTimeout, Promise, URL, Blob, Error, Object, JSON, Math, Date, Number, String, Array, Set, Map };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(readFileSync(new URL("../spectrum/dot-live.js", import.meta.url), "utf8"), ctx);
  const sockets = [];
  class FakeWS {
    static OPEN = 1; static CONNECTING = 0;
    constructor(url) { this.url = url; this.readyState = 0; this.sent = []; sockets.push(this); }
    send(data) { this.sent.push(JSON.parse(data)); }
    close() { this.readyState = 3; }
  }
  const track = { stop() {} };
  let closedWith = null;
  const session = ctx.GitmappGeminiLive.createGeminiLiveSession({
    wsUrl: "wss://g.example/live", model: "gemini-4-live", WebSocketCtor: FakeWS,
    mediaDevices: { getUserMedia: async () => ({ getTracks: () => [track], getAudioTracks: () => [track] }) },
    AudioContextCtor: class { constructor() { this.state = "running"; this.sampleRate = 48000; this.destination = {}; } createGain() { return { gain: { value: 1 }, connect() {}, disconnect() {} }; } resume() {} close() {} },
    onClose: (reason, meta) => { closedWith = { reason, meta }; }
  });
  for (let i = 0; i < 20 && !sockets.length; i++) await new Promise(resolve => setTimeout(resolve, 5));
  const ws = sockets[0];
  ws.readyState = 1; ws.onopen();
  assert.deepEqual(ws.sent[0], { setup: { model: "models/gemini-4-live" } });
  ws.onclose({ code: 1007, reason: "Request contains an invalid argument." });
  await assert.rejects(session.ready, error => error.code === "voice_provider_setup" && error.scope === "provider" && /1007/.test(error.message));
  assert.equal(closedWith.meta.errorCode, "voice_provider_setup");
});

test("Sesli asistan yönetim uçları: girişsiz 401, üye 403, yönetici 200", async t => {
  const server = fileURLToPath(new URL("server.mjs", import.meta.url));
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-voice-"));
  const env = { ...process.env, PORT: "0", DB_PATH: join(dir, "db"), ADMIN_EMAIL: "owner@example.test",
    SECRET: randomBytes(32).toString("hex"), GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "" };
  const password = execFileSync(process.execPath, [server, "create-admin"], { env, encoding: "utf8" }).match(/Şifre: (\S+)/)[1];
  const child = spawn(process.execPath, [server], { env, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) { const end = once(child, "exit"); child.kill(); await end; }
    rmSync(dir, { recursive: true, force: true });
  });
  const ready = await Promise.race([
    once(child.stdout, "data").then(([buffer]) => buffer.toString()),
    once(child, "exit").then(() => { throw new Error("API başlamadı"); })
  ]);
  const port = ready.match(/API :(\d+)/)[1];
  const request = async (method, path, body, token) => {
    const response = await fetch("http://127.0.0.1:" + port + "/api/" + path, { method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
      body: body ? JSON.stringify(body) : undefined });
    return { status: response.status, ...await response.json() };
  };
  const adminToken = (await request("POST", "auth/login", { email: env.ADMIN_EMAIL, password })).token;
  const memberToken = (await request("POST", "auth/register", { email: "listener@example.test", password: randomBytes(16).toString("hex"), name: "Üye" })).token;
  assert.equal((await request("GET", "admin/voice-settings")).status, 401);
  assert.equal((await request("GET", "admin/voice-settings", null, memberToken)).status, 403);
  assert.equal((await request("PUT", "admin/voice-settings", { gender: "male" }, memberToken)).status, 403);
  const view = await request("GET", "admin/voice-settings", null, adminToken);
  assert.equal(view.status, 200);
  assert.equal(view.primary, "gemini");
  const saved = await request("PUT", "admin/voice-settings", { gender: "male", primary: "openai" }, adminToken);
  assert.equal(saved.status, 200);
  assert.equal(saved.gender, "male");
  const state = await request("GET", "dot/state", null, memberToken);
  assert.equal(state.status, 200);
  assert.deepEqual(state.voiceSettings, { primary: "openai", autoFallback: true, gender: "male", ttsVoice: "onyx" });
  assert.equal(state.voiceQuota.limit, 40);
});
