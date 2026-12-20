import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createECDH, randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { registerDot } from "./dot.mjs";
import { registerVersions } from "./version-control.mjs";

const admin = { id: "admin-01", email: "admin@example.test", email_verified: 1 };
const other = { id: "other-01", email: "other@example.test", email_verified: 1 };
const project = { id: "project-01", title: "Vitrin", repo: "demo/vitrin" };
const start = Date.parse("2026-12-08T12:00:00+03:00");

function fixture(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,email_verified INT);
    CREATE TABLE server_settings(k TEXT PRIMARY KEY,v TEXT);
    CREATE TABLE agent_projects(id TEXT PRIMARY KEY,title TEXT);
  `);
  for (const user of [admin, other]) db.prepare("INSERT INTO users VALUES(?,?,?)").run(user.id, user.email, user.email_verified);
  db.prepare("INSERT INTO agent_projects VALUES(?,?)").run(project.id, project.title);
  const routes = new Map(), sessions = new Map(), actions = [], requests = [];
  let now = start, voiceKeys = ["test-platform-key"], voiceStatus = 201, nextPushStatus = 201;
  let voiceResponse = () => new Response(voiceStatus === 201 ? "v=0\r\nm=audio 443 UDP/TLS/RTP/SAVPF 111" : "private details", { status: voiceStatus });
  let reply = async history => "Yanıt: " + history.at(-1).content;
  const need = (condition, code, message) => {
    if (!condition) throw Object.assign(new Error(message), { code });
  };
  const work = registerDot({
    db, need, route: (method, path, action) => routes.set(method + " " + path, action),
    keys: () => voiceKeys, model: () => "gpt-realtime-2.1", interval: 0,
    clock: () => now, isAdmin: user => !!user?.email_verified, encKey: value => "encrypted:" + value,
    decKey: value => value.slice(10), chatDot: (_, history) => reply(history),
    fetchImpl: async (url, options) => {
      requests.push({ url: String(url), options });
      return String(url).includes("api.openai.com")
        ? voiceResponse(options)
        : new Response(null, { status: nextPushStatus });
    },
    codeAgent: {
      project: id => id === project.id ? project : null,
      sessions: {
        create(p, text, options) {
          const id = "session-" + (sessions.size + 1);
          const session = { id, status: "calisiyor", title: text, current: { id: "run-" + (actions.length + 1), task: text } };
          actions.push({ id, p, text, options });
          sessions.set(id, session);
          return session;
        },
        message(p, id, text, options) {
          actions.push({ id, p, text, options });
          const session = sessions.get(id);
          session.status = "calisiyor";
          session.current = { id: "run-" + actions.length, task: text };
          return session;
        },
        view(_p, id) { return sessions.get(id); },
        answer(_p, id, answers) { sessions.get(id).status = "calisiyor"; actions.push({ id, answers }); },
        stop(_p, id) { sessions.get(id).cancelRequested = true; }
      }
    }
  });
  const call = (method, path, { user = admin, body = {}, search = "", params = {} } = {}) =>
    routes.get(method + " /api/admin/dot" + path)({ user, body, params, url: new URL("http://localhost/" + search) });
  return { db, call, actions, sessions, requests, tick: work.tick,
    advance: seconds => { now += seconds * 1000; }, disableVoice: () => { voiceKeys = []; },
    setVoice: (credentials, handler) => { voiceKeys = credentials; voiceResponse = handler; },
    voiceStatus: status => { voiceStatus = status; }, pushStatus: status => { nextPushStatus = status; },
    setChat: handler => { reply = handler; } };
}

test("Ses oturumunda anahtar sunucuda kalır, Türkçe yazıya dökme ve yalnız açık bağlam araçları seçilir", async t => {
  const f = fixture(t);
  const startVoice = body => f.call("POST", "/voice", {
    body: { sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111", zone: "Europe/Istanbul", ...body }
  });
  const reply = await startVoice({ project: project.id });
  assert.match(reply.sdp, /^v=0/);
  assert.deepEqual(Object.keys(reply), ["sdp", "provider", "model", "voiceSessionId", "renewalId", "voiceQuota", "voiceAccount", "threadId", "conversation", "history"]);
  assert.equal(reply.provider, "openai-realtime");
  assert.equal(reply.model, "gpt-realtime-2.1");
  assert.equal(reply.voiceQuota.used, 1);
  assert.equal(reply.voiceQuota.remaining, 39);
  let { url, options } = f.requests[0];
  assert.equal(url, "https://api.openai.com/v1/realtime/calls");
  assert.equal(options.headers.Authorization, "Bearer test-platform-key");
  assert.doesNotMatch(options.headers["OpenAI-Safety-Identifier"], /admin-01/);
  const parsed = JSON.parse(options.body.get("session"));
  assert.equal(parsed.audio.input.transcription.language, "tr");
  assert.equal(parsed.audio.input.turn_detection.interrupt_response, true);
  for (const name of ["kod_oner", "kod_durumu", "oneriyi_onayla", "hatirlatma_ekle"]) assert.ok(parsed.tools.some(tool => tool.name === name));
  assert.ok(!parsed.tools.some(tool => tool.name === "mail_kutusu_getir"));
  assert.match(parsed.instructions, /Europe\/Istanbul/);
  assert.match(parsed.instructions, /tahmin etme/);

  await startVoice({ studio: "current-app/current-chat" });
  options = f.requests[1].options;
  const studioNames = JSON.parse(options.body.get("session")).tools.map(tool => tool.name);
  for (const name of ["studyo_oner", "studyo_durumu", "studyo_yeniden_dene", "oneriyi_onayla", "hatirlatma_ekle"]) assert.ok(studioNames.includes(name));
  assert.ok(!studioNames.includes("kod_oner"));
  await startVoice();
  const noProjectNames = JSON.parse(f.requests[2].options.body.get("session")).tools.map(tool => tool.name);
  assert.ok(noProjectNames.includes("hatirlatma_ekle")); assert.ok(!noProjectNames.includes("kod_oner"));
  assert.equal((await assert.rejects(startVoice({ project: "unlinked-01" }), { code: 404 })), undefined);
  f.voiceStatus(401);
  await assert.rejects(startVoice(), error => error.code === 502 && !error.message.includes("private details"));
  f.disableVoice();
  await assert.rejects(startVoice(), { code: 503 });
});

test("v6.96.0: orchestrate=true ses oturumu uçtan uca proje, ekran durumu ve sesli onay araçlarını açar; workView hata nedenini iletir", async t => {
  const f = fixture(t);
  await f.call("POST", "/voice", {
    body: { sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111", zone: "Europe/Istanbul", orchestrate: true, policy: "auto", screen: "ana" }
  });
  const parsed = JSON.parse(f.requests[0].options.body.get("session"));
  const names = parsed.tools.map(item => item.name);
  for (const requiredTool of ["ekran_durumu", "yeni_proje_baslat", "studyo_oner", "studyo_durumu", "studyo_ayar", "onayla_ve_baslat", "ekran_ac", "hatirlatma_ekle"]) {
    assert.ok(names.includes(requiredTool), `Eksik sesli araç: ${requiredTool}`);
  }
  assert.match(parsed.instructions, /yeni_proje_baslat/);
  assert.match(parsed.instructions, /onayla_ve_baslat/);

  // Kod Ajanı hata mesajı workView üzerinden okunabilmeli
  await f.call("POST", "/work", { body: { project: project.id, id: "work-err-1", text: "Arama filtresi ekle ve test et" } });
  const sess = [...f.sessions.values()][0];
  sess.status = "sorun";
  sess.current.error = "Test komutu 1 koduyla başarısız oldu";
  const w = await f.call("GET", "/work", { search: "?project=" + project.id });
  assert.equal(w.error, "Test komutu 1 koduyla başarısız oldu");
});

test("Realtime seçilmiş anahtar reddedilirse başka hesaba geçmez", async t => {
  const f = fixture(t), called = [];
  f.setVoice(["rejected-fixture", "other-billing-fixture"], options => {
    called.push(options.headers.Authorization);
    return Response.json({ error: { code: "invalid_api_key" } }, { status: 401 });
  });
  await assert.rejects(f.call("POST", "/voice", { body: { sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111" } }), { code: 502 });
  assert.deepEqual(called, ["Bearer rejected-fixture"]);
  assert.equal(f.db.prepare("SELECT count FROM dot_voice_starts WHERE user_id=?").get(admin.id)?.count || 0, 0);
});

test("Realtime kota ve bağlantı hatalarını güvenli biçimde ayırır, istekleri tekrarlamaz", async t => {
  const f = fixture(t);
  const credentials = ["first-fixture", "second-fixture"];
  const startVoice = () => f.call("POST", "/voice", { body: { sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111" } });
  for (const [status, error, code, message] of [
    [429, { code: "insufficient_quota" }, 429, /API kotası/],
    [429, { code: "rate_limit_exceeded" }, 429, /isteği sınırına/],
    [400, { param: "sdp" }, 502, /ses bağlantısı ayarlarını/],
    [400, { param: "session.audio" }, 502, /ses bağlantısı ayarlarını/],
    [503, {}, 502, /şu an yanıt veremiyor/]
  ]) {
    f.requests.length = 0;
    f.setVoice(credentials, () => Response.json({ error: { ...error, message: "private upstream detail" } }, { status }));
    await assert.rejects(startVoice(), failure => failure.code === code && message.test(failure.message) && !failure.message.includes("private"));
    assert.equal(f.requests.length, 1);
  }
});

test("Yazı ve ses aynı proje geçmişini kullanır, tekrarlar ve başka oturumlar karışmaz", async t => {
  const f = fixture(t);
  const body = { project: project.id, id: "message-001", text: "Giriş ekranı", role: "user", channel: "voice", at: start };
  f.call("POST", "/messages", { body });
  f.call("POST", "/messages", { body });
  const answer = await f.call("POST", "/chat", { body: { project: project.id, id: "typed-001", text: "Mobilde olsun" } });
  assert.equal(answer.text, "Yanıt: Mobilde olsun");
  assert.deepEqual(f.call("GET", "/state", { search: "?project=" + project.id }).messages.map(m => m.text),
    ["Giriş ekranı", "Mobilde olsun", "Yanıt: Mobilde olsun"]);
  assert.deepEqual(f.call("GET", "/state", { search: "?project=" + project.id, user: other }).messages, []);
  f.call("POST", "/messages", { body: { ...body, project: "", studio: "app/chat-one" } });
  assert.equal(f.call("GET", "/state", { search: "?studio=app/chat-one" }).messages.length, 1);
  assert.equal(f.call("GET", "/state", { search: "?studio=app/chat-two" }).messages.length, 0);
});

test("Yazılı sohbet yalnız geçerli öneri üretir ve geciken tekrarları aynı yanıtla karşılar", async t => {
  const f = fixture(t);
  const work = { kind: "work", text: "Mobil vitrin ekranını düzenle" };
  const reply = proposal => JSON.stringify({ reply: "İsteği hazırladım.", proposal });
  let called = 0, finish;
  f.setChat(history => {
    called++;
    assert.equal(history.at(-1).content, "Vitrini düzenle");
    assert.match(history[0].content, /Europe\/Istanbul/);
    return new Promise(resolve => { finish = resolve; });
  });
  const body = { project: project.id, id: "text-proposal-1", text: "Vitrini düzenle", zone: "Europe/Istanbul" };
  const a = f.call("POST", "/chat", { body });
  const b = f.call("POST", "/chat", { body });
  assert.equal(called, 1);
  finish(reply(work));
  const result = await a;
  assert.deepEqual(await b, result);
  assert.deepEqual(await f.call("POST", "/chat", { body }), result);
  assert.deepEqual(result.proposal, work);
  assert.equal(f.actions.length, 0);
  await assert.rejects(f.call("POST", "/chat", { body: { ...body, text: "Yeni istek" } }), { code: 409 });

  const ask = (id, projectContext = {}) => f.call("POST", "/chat", { body: { id, text: "Bir işlem yap", ...projectContext } });
  f.setChat(async () => reply(work));
  assert.equal((await ask("text-proposal-2")).proposal, undefined);
  assert.deepEqual((await ask("text-proposal-3", { studio: "demo/studio" })).proposal, work);
  f.setChat(async () => reply({ kind: "publish", text: "Projeyi yayınla" }));
  assert.equal((await ask("text-proposal-4", { project: project.id })).proposal, undefined);

  const reminder = { kind: "reminder", title: "Vitrini incele", at: "2026-12-08T12:05:00+03:00" };
  f.setChat(async () => reply(reminder));
  assert.deepEqual((await ask("text-proposal-5")).proposal, reminder);
  assert.deepEqual(f.call("GET", "/state").reminders, []);
  f.setChat(async () => reply({ ...reminder, at: "2026-12-08T11:05:00+03:00" }));
  assert.equal((await ask("text-proposal-6")).proposal, undefined);
});

test("Onaylı ek istek sonraki çalıştırmada aynı oturumu kullanır, soru ve durdurma güncel işe bağlıdır", async t => {
  const f = fixture(t);
  const body = { project: project.id, id: "request-001", text: "Giriş ekranını düzenle" };
  const first = f.call("POST", "/work", { body });
  assert.equal(first.status, "calisiyor");
  f.call("POST", "/work", { body });
  assert.equal(f.actions.length, 1);
  assert.deepEqual(f.actions[0].options, { source: "dot", workflows: false });

  const next = { ...body, id: "request-002", text: "Mobil görünüm de uyumlu olsun" };
  assert.equal(f.call("POST", "/work", { body: next }).queued.status, "queued");
  await f.tick();
  assert.equal(f.actions.length, 1);

  const session = f.sessions.get(first.id);
  session.status = "soru";
  session.current.questions = [{ question: "Düğme nerede?" }];
  assert.throws(() => f.call("POST", "/work/answer", { body: { ...body, run: "wrong-run" } }), { code: 409 });
  f.call("POST", "/work/answer", { body: { ...body, run: first.runId, answers: { "Düğme nerede?": "Formda", extra: "ignored" } } });
  assert.deepEqual(f.actions.at(-1).answers, { "Düğme nerede?": "Formda" });

  session.status = "hazir";
  await f.tick();
  const continuation = f.call("GET", "/work", { search: "?project=" + project.id });
  assert.equal(continuation.id, first.id);
  assert.notEqual(continuation.runId, first.runId);
  assert.equal(continuation.queued, null);
  assert.equal(f.actions.at(-1).text, next.text);
  assert.deepEqual(f.actions.at(-1).options, { workflows: false });

  const last = { ...body, id: "request-003", text: "Bu istek durdurulabilsin" };
  f.call("POST", "/work", { body: last });
  assert.equal(f.call("POST", "/work/stop", { body: { ...body, run: continuation.runId } }).cancelRequested, true);
  session.status = "durduruldu";
  await f.tick();
  assert.notEqual(f.actions.at(-1).text, last.text);
  assert.throws(() => f.call("POST", "/work/stop", { body: { ...body, run: continuation.runId } }), { code: 409 });
});

test("Hatırlatma yerel saat farkını korur ve cihaz teslimini yeniden dener", async t => {
  const f = fixture(t);
  assert.throws(() => f.call("POST", "/reminders", {
    body: { id: "reminder-000", title: "Saat eksik", at: "2026-12-08T12:00" }
  }), { code: 400 });
  assert.throws(() => f.call("POST", "/reminders", {
    body: { id: "reminder-000", title: "Geçersiz gün", at: "2027-02-30T12:00:00+03:00" }
  }), { code: 400 });
  const input = { project: project.id, id: "reminder-001", title: "PR’ı incele", at: "2026-12-08T12:01:00+03:00" };
  const result = f.call("POST", "/reminders", { body: input });
  assert.equal(result.due, start + 60000);
  assert.deepEqual(f.call("POST", "/reminders", { body: input }), result);

  const receiver = createECDH("prime256v1");
  receiver.generateKeys();
  f.call("POST", "/push", { body: { endpoint: "https://fcm.googleapis.com/fcm/send/demo", keys: {
    p256dh: receiver.getPublicKey().toString("base64url"), auth: randomBytes(16).toString("base64url")
  } } });
  const publicKey = f.call("GET", "/push").publicKey;
  assert.equal(f.call("GET", "/push").publicKey, publicKey);
  await f.tick();
  assert.equal(f.requests.length, 0);
  f.advance(60);
  f.pushStatus(503);
  await f.tick();
  assert.equal(f.requests.length, 1);
  assert.equal(f.call("GET", "/state").reminders[0].state, "due");
  assert.deepEqual(f.call("GET", "/state", { user: other }).reminders, []);

  f.advance(60);
  f.pushStatus(201);
  await f.tick();
  assert.equal(f.requests.length, 2);
  assert.equal(f.db.prepare("SELECT count(*) AS n FROM dot_push_queue").get().n, 0);
  assert.match(f.requests.at(-1).options.headers.Authorization, /vapid t=/);
  assert.ok(!f.requests.at(-1).options.body.includes(Buffer.from(input.title)));

  const insert = f.db.prepare("INSERT INTO dot_reminders(user_id,project_id,id,title,due) VALUES(?,?,?,?,?)");
  for (let index = 0; index < 40; index++) insert.run(admin.id, project.id, "scheduled-" + index, "Plan", start + 120000);
  assert.equal(f.call("GET", "/state").reminders.some(reminder => reminder.id === input.id), false);
  const linked = { search: "?reminder=" + input.id };
  assert.equal(f.call("GET", "/state", linked).reminders[0].id, input.id);
  assert.deepEqual(f.call("GET", "/state", { ...linked, user: other }).reminders, []);
  f.call("DELETE", "/reminders/:id", { search: "?project=" + project.id, params: { id: input.id } });
  assert.equal(f.call("GET", "/state", linked).reminders.some(reminder => reminder.id === input.id), false);
});

test("Dot mevcut OpenAI bağlantılarını kullanır ve anahtarları hesap sınırında tutar", async t => {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-dot-"));
  const env = { ...process.env, PORT: "0", DB_PATH: join(dir, "db"), ADMIN_EMAIL: admin.email,
    SECRET: randomBytes(32).toString("hex"), OPENAI_API_KEY: "", GEMINI_API_KEY: "", GOOGLE_AI_API_KEY: "", GOOGLE_API_KEY: "", AI_KEY: "",
    AI_BASE: "https://router.hostinger.com/v1", TEST_PROVIDER_BASE: "", DOT_POLL_MS: "0" };
  const provider = join(dir, "openai-fixture.mjs");
  writeFileSync(provider, `
    const original = globalThis.fetch;
    const sources = { "Bearer personal-openai-fixture": 4301, "Bearer primary-openai-fixture": 4302,
      "Bearer platform-openai-fixture": 4303, "Bearer other-user-openai-fixture": 4304 };
    globalThis.fetch = (input, options) => {
      const url = new URL(input);
      if (url.origin !== "https://api.openai.com") return original(input, options);
      const source = sources[new Headers(options?.headers).get("Authorization")];
      if (!source) return Promise.resolve(new Response(null, { status: 401 }));
      if (url.pathname.endsWith("/models")) return Promise.resolve(Response.json({ data: [{ id: "gpt-4.1-mini" }] }));
      if (url.pathname.endsWith("/chat/completions")) return Promise.resolve(Response.json({
        model: "gpt-4.1-mini", choices: [{ message: { content: "Mevcut bağlantı: " + source }, finish_reason: "stop" }]
      }));
      if (url.pathname.endsWith("/realtime/calls")) {
        return Promise.resolve(new Response("v=0\\r\\nm=audio " + source + " UDP/TLS/RTP/SAVPF 111", { status: 201 }));
      }
      return Promise.resolve(new Response(null, { status: 404 }));
    };
  `);
  const server = new URL("./server.mjs", import.meta.url).pathname;
  const password = execFileSync(process.execPath, [server, "create-admin"], { env, encoding: "utf8" }).match(/Şifre: (\S+)/)[1];
  const child = spawn(process.execPath, ["--import", provider, server], { env, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const exited = once(child, "exit");
      child.kill();
      await exited;
    }
    rmSync(dir, { recursive: true, force: true });
  });
  const port = await Promise.race([once(child.stdout, "data").then(([data]) => data.toString().match(/API :(\d+)/)[1]),
    once(child, "exit").then(() => { throw new Error("API başlamadı"); })]);
  const api = (path, { method = "GET", body, token } = {}) => fetch("http://127.0.0.1:" + port + "/api/" + path, {
    method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
    body: body && JSON.stringify(body)
  });
  const member = await (await api("auth/register", {
    method: "POST", body: { email: "member@example.test", name: "Üye", password: randomBytes(16).toString("hex") }
  })).json();
  const loggedIn = await (await api("auth/login", { method: "POST", body: { email: admin.email, password } })).json();
  assert.equal((await api("admin/dot/state")).status, 401);
  assert.equal((await api("admin/dot/state", { token: member.token })).status, 403);
  assert.equal((await api("admin/dot/live-token", { method: "POST" })).status, 401);
  assert.equal((await api("admin/dot/live-token", { method: "POST", token: member.token })).status, 403);
  assert.equal((await api("dot/live-token", { method: "POST" })).status, 401);
  assert.equal((await api("admin/dot/messages", { method: "DELETE" })).status, 401);
  assert.equal((await api("admin/dot/messages", { method: "DELETE", token: member.token })).status, 403);
  const state = await api("admin/dot/state", { token: loggedIn.token });
  assert.equal(state.status, 200);
  assert.equal((await state.json()).voice, false);
  const token = loggedIn.token;
  const callDot = (route, body) => api("admin/dot/" + route, { method: "POST", token, body });
  const voice = (provider = "gitmapp") => callDot("voice", { sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111", provider });
  const setPlatform = (name, value) => api("admin/ai", { method: "PUT", token, body: { name, value } });
  const assertSource = async (number, provider = "gitmapp") => {
    const response = await voice(provider);
    assert.equal(response.status, 200);
    assert.match((await response.json()).sdp, new RegExp("m=audio " + number + " "));
  };
  assert.equal((await voice()).status, 503);
  assert.equal((await api("keys/openai", { method: "PUT", token: member.token,
    body: { key: "other-user-openai-fixture" } })).status, 200);
  assert.equal((await voice()).status, 503);

  assert.equal((await setPlatform("AI_KEY", "primary-openai-fixture")).status, 400);
  assert.equal((await setPlatform("AI_BASE", "https://api.openai.com.example.test/v1")).status, 400);
  assert.equal((await voice()).status, 503);

  assert.equal((await api("keys/openai", { method: "PUT", token, body: { key: "personal-openai-fixture" } })).status, 200);
  assert.equal((await (await api("admin/dot/state", { token })).json()).voice, false);
  assert.equal((await (await api("admin/dot/state?provider=openai", { token })).json()).voice, true);
  await assertSource(4301, "openai");

  assert.equal((await setPlatform("AI_BASE", "https://api.openai.com/v1")).status, 400);
  await assertSource(4301, "openai");
  assert.equal((await setPlatform("OPENAI_API_KEY", "platform-openai-fixture")).status, 200);
  await assertSource(4303);
  await assertSource(4301, "openai");

  assert.equal((await setPlatform("OPENAI_API_KEY", "")).status, 200);
  assert.equal((await setPlatform("AI_KEY", "")).status, 400);
  const answer = await callDot("chat", { id: "message-reuse-1", text: "Mevcut anahtar kullanılıyor mu?", provider: "openai" });
  assert.equal(answer.status, 200);
  assert.equal((await answer.json()).text, "Mevcut bağlantı: 4301");
  assert.equal((await api("admin/dot/messages", { method: "DELETE", token })).status, 200);
  assert.deepEqual((await (await api("admin/dot/state", { token })).json()).messages, []);
  assert.equal((await api("keys/openai", { method: "DELETE", token })).status, 200);
  assert.equal((await voice()).status, 503);
});

test("Dot çalışma alanı ve mail yetenekleri açıkken Realtime araçları, sahne/taslak önerileri ve hatırlatma bildirimi çalışır", async t => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,email_verified INT);
    CREATE TABLE server_settings(k TEXT PRIMARY KEY,v TEXT);
    CREATE TABLE agent_projects(id TEXT PRIMARY KEY,title TEXT);
  `);
  db.prepare("INSERT INTO users VALUES(?,?,?)").run(admin.id, admin.email, 1);
  const routes = new Map(), requests = [], dueFired = [], slaSweeps = [];
  let now = start;
  const need = (cond, code, msg) => { if (!cond) throw Object.assign(new Error(msg), { code }); };
  const work = registerDot({
    db, need, route: (m, p, fn) => routes.set(m + " " + p, fn),
    keys: () => ["key-1"], model: () => "gpt-realtime-2.1", interval: 0,
    clock: () => now, isAdmin: () => true, encKey: v => "e:" + v, decKey: v => v.slice(2),
    capabilities: { workspace: true, mail: true },
    getInventorySummary: () => ({ projects: 3, prs: 2 }),
    onReminderDue: rem => dueFired.push(rem),
    onSlaSweep: at => slaSweeps.push(at),
    slaInterval: 600000,
    chatDot: async () => JSON.stringify({
      reply: "Mail kutusunu açtım ve taslağı hazırladım.",
      stage: { view: "mail", title: "Gelen Kutusu" },
      proposal: { kind: "mail_draft", to: "ayse@ornek.com", subject: "Yanıt", body: "Hemen dönüş yapıyorum." }
    }),
    fetchImpl: async (url, options) => {
      requests.push({ url: String(url), options });
      return new Response("v=0\r\nm=audio 443 UDP/TLS/RTP/SAVPF 111", { status: 201 });
    },
    codeAgent: { project: () => null, sessions: {} }
  });
  const call = (m, p, body = {}) => routes.get(m + " /api/admin/dot" + p)({ user: admin, body, params: {}, url: new URL("http://localhost/") });
  await call("POST", "/voice", { sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111" });
  const tools = JSON.parse(requests[0].options.body.get("session")).tools.map(x => x.name);
  for (const name of ["hatirlatma_ekle", "mail_kutusu_getir", "mail_oku", "mail_yanit_taslagi", "not_kaydet", "uygulama_envanteri", "sahne_goster", "bildirim_islem", "uzamsal_pencere_ac", "sla_tara"]) {
    assert.ok(tools.includes(name), "Araç eksik: " + name);
  }
  const chatRes = await call("POST", "/chat", { id: "ws-chat-001", text: "Mailleri göster ve Ayşe'ye yanıt yaz" });
  assert.equal(chatRes.stage.view, "mail");
  assert.equal(chatRes.proposal.kind, "mail_draft");
  assert.equal(chatRes.proposal.to, "ayse@ornek.com");

  call("POST", "/reminders", { id: "rem-due-001", title: "Toplantı", at: "2026-12-08T12:01:00+03:00" });
  now += 90000;
  await work.tick();
  assert.equal(dueFired.length, 1);
  assert.equal(dueFired[0].title, "Toplantı");
  assert.equal(slaSweeps.length, 1);

  // slaInterval dolmadan tekrar tetiklenmez; dolunca tekrar çalışır
  now += 60000;
  await work.tick();
  assert.equal(slaSweeps.length, 1);
  now += 600000;
  await work.tick();
  assert.equal(slaSweeps.length, 2);

  await call("POST", "/voice", { sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111", orchestrate: true, screen: "ana" });
  const orchTools = JSON.parse(requests[1].options.body.get("session")).tools.map(x => x.name);
  for (const name of ["ekran_durumu", "yeni_proje_baslat", "onayla_ve_baslat", "mail_kutusu_getir", "not_kaydet", "sahne_goster", "uzamsal_pencere_ac", "sla_tara"]) {
    assert.ok(orchTools.includes(name), "Orkestratör + çalışma alanı aracı eksik: " + name);
  }
});

test("v6.114.0: blueprint/suggestions meta bilgisi GET /state ile korunur ve DELETE /messages yalnız sohbeti temizler", async t => {
  const f = fixture(t);
  f.setChat(async () => JSON.stringify({
    reply: "Emlakçılar için mobil uygulamanı planladım.",
    tone: "aciklayici",
    proposal: { kind: "new_project", targetKind: "app", text: "Emlakçılar için portföy ve müşteri takibi mobil uygulaması oluştur" },
    blueprint: {
      title: "Emlakçı Portföy",
      kind: "app",
      platform: "mobil",
      summary: "Portföy, müşteri ve randevu yönetimi tek uygulamada.",
      modules: ["Portföy", "Müşteri CRM", "Randevu"],
      prompt: "Emlakçılar için portföy ve müşteri takibi mobil uygulaması oluştur"
    },
    suggestions: ["Portföy odaklı olsun", "Randevu takvimini öne al"],
    uiActions: [{ type: "navigate", view: "otomasyon", label: "Git8 açılıyor" }]
  }));

  const chatRes = await f.call("POST", "/chat", { body: { id: "bp-chat-01", text: "mobil olacak emlakçılar için" } });
  assert.equal(chatRes.blueprint.title, "Emlakçı Portföy");
  assert.deepEqual(chatRes.suggestions, ["Portföy odaklı olsun", "Randevu takvimini öne al"]);

  // Hatırlatma ekleyelim; DELETE /messages hatırlatmaları silmemeli
  f.call("POST", "/reminders", { body: { id: "rem-keep-01", title: "Portföyü gözden geçir", at: "2026-12-09T10:00:00+03:00" } });

  // GET /state yenilendiğinde blueprint, suggestions ve uiActions korunmalı
  const state = f.call("GET", "/state");
  assert.equal(state.messages.length, 2);
  assert.equal(state.messages[1].blueprint.title, "Emlakçı Portföy");
  assert.deepEqual(state.messages[1].suggestions, ["Portföy odaklı olsun", "Randevu takvimini öne al"]);
  assert.equal(state.messages[1].uiActions[0].view, "otomasyon");

  // Diğer kullanıcının sohbetine dokunmaz
  await f.call("POST", "/messages", { user: other, body: { id: "other-msg-1", role: "user", channel: "text", text: "Diğer kullanıcı", at: start } });
  const del = f.call("DELETE", "/messages");
  assert.deepEqual(del, { ok: true });

  const after = f.call("GET", "/state");
  assert.equal(after.messages.length, 0);
  assert.equal(after.reminders.length, 1);
  assert.equal(f.call("GET", "/state", { user: other }).messages.length, 1);
});

test("v6.118.0: userPrefix (/api/dot) üye erişimi, 401/403 kapısı, notlar CRUD izolasyonu ve dal önerileri", async t => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT, email_verified INT);
    CREATE TABLE server_settings(k TEXT PRIMARY KEY, v TEXT);
    CREATE TABLE agent_projects(id TEXT PRIMARY KEY, title TEXT);
    CREATE TABLE apps(id TEXT PRIMARY KEY, owner_id TEXT, title TEXT, html TEXT, github_repo TEXT);
  `);
  db.prepare("INSERT INTO users VALUES(?,?,?)").run(admin.id, admin.email, 1);
  db.prepare("INSERT INTO users VALUES(?,?,?)").run(other.id, other.email, 1);
  db.prepare("INSERT INTO agent_projects VALUES(?,?)").run(project.id, project.title);
  db.prepare("INSERT INTO apps VALUES(?,?,?,?,?)").run("app-u1", other.id, "Üye Vitrini", "<main>İlk</main>", null);

  const routes = new Map();
  const vcRoutes = new Map();
  const need = (condition, code, message) => {
    if (!condition) throw Object.assign(new Error(message), { code, status: code });
  };
  const ownApp = (user, id) => {
    const app = db.prepare("SELECT * FROM apps WHERE id=?").get(id);
    if (!app || app.owner_id !== user?.id) return null;
    return app;
  };
  registerVersions({
    db,
    ghApi: async () => ({ ok: false, status: 404 }),
    need,
    slugify: () => "uye-vitrini",
    route: (m, p, fn) => vcRoutes.set(m + " " + p, fn),
    ownApp
  });
  // Üye için örnek bir tasarım dalı ve commit oluştur
  const mainBranch = await vcRoutes.get("GET /api/apps/:id/git/branch")({
    params: { id: "app-u1" },
    url: new URL("http://localhost/api/apps/app-u1/git/branch?name=main"),
    body: {},
    user: other
  });
  await vcRoutes.get("POST /api/apps/:id/git/branches")({
    params: { id: "app-u1" },
    url: new URL("http://localhost/api/apps/app-u1/git/branches"),
    body: { name: "feat/kart-yenileme", base: "main", head: mainBranch.head },
    user: other
  });
  await vcRoutes.get("POST /api/apps/:id/git/commits")({
    params: { id: "app-u1" },
    url: new URL("http://localhost/api/apps/app-u1/git/commits"),
    body: { name: "feat/kart-yenileme", head: mainBranch.head, message: "Kart hiyerarşisi", html: "<main>Yenilendi</main>" },
    user: other
  });

  registerDot({
    db,
    need,
    route: (method, path, action) => routes.set(method + " " + path, action),
    keys: () => [],
    model: () => "gpt-realtime-2.1",
    interval: 0,
    clock: () => start,
    isAdmin: user => user?.id === admin.id,
    encKey: value => "encrypted:" + value,
    decKey: value => value.slice(10),
    chatDot: async () => JSON.stringify({
      reply: "Üye tasarım taslağın hazır.",
      tone: "aciklayici",
      proposal: { kind: "new_project", targetKind: "site", text: "Modern portföy sitesi kur" },
      blueprint: {
        title: "Modern Portföy",
        kind: "site",
        platform: "web",
        summary: "Canlı ön izlemeli portföy vitrini",
        modules: ["Kahraman", "Proje Kartları", "İletişim"],
        prompt: "Modern portföy sitesi kur"
      },
      suggestions: ["Kartları büyüt"]
    }),
    codeAgent: {
      project: id => id === project.id ? project : null,
      sessions: { create() { return {}; }, message() { return {}; }, view() { return null; }, answer() {}, stop() {} }
    },
    userPrefix: "/api/dot",
    ownApp,
    ttsAvailable: () => true
  });

  const callUser = (method, path, { user = other, body = {}, search = "", params = {} } = {}) =>
    routes.get(method + " /api/dot" + path)({ user, body, params, url: new URL("http://localhost/api/dot" + path + search) });

  // 1) Misafir (401) kapısı
  assert.throws(() => callUser("GET", "/state", { user: null }), { code: 401 });
  await assert.rejects(async () => await callUser("POST", "/chat", { user: null, body: { text: "Selam" } }), { code: 401 });
  assert.throws(() => callUser("GET", "/notes", { user: null }), { code: 401 });

  // 2) Normal üye /state ve TTS + beceri önerileri
  const memberState = callUser("GET", "/state", { user: other });
  assert.equal(memberState.tts, true);
  assert.ok(Array.isArray(memberState.recommendedSkills) && memberState.recommendedSkills.length > 0);

  // 3) Normal üye Code Agent projesini (admin-only) sorarsa 403 almalı
  assert.throws(() => callUser("GET", "/state", { user: other, search: `?project=${project.id}` }), { code: 403 });
  await assert.rejects(
    async () => await callUser("POST", "/chat", { user: other, body: { text: "Projeye müdahale et", project: project.id } }),
    { code: 403 }
  );

  // 4) Normal üye sohbeti 3 varyantlı blueprint döndürmeli
  const memberChat = await callUser("POST", "/chat", { user: other, body: { id: "u-chat-1", text: "modern portföy tasarla" } });
  assert.equal(memberChat.blueprint?.title, "Modern Portföy");
  assert.equal(memberChat.blueprint?.variants?.length, 3);

  // 5) Kişisel Dot Notları CRUD ve kullanıcı izolasyonu
  const createdNote = callUser("POST", "/notes", { user: other, body: { title: "Renk paleti", body: "Cam koyu vurgu", source: "canvas", url: "https://example.test" } });
  assert.ok(createdNote.note?.id || createdNote.id);
  const noteId = createdNote.note?.id || createdNote.id;
  assert.equal(callUser("GET", "/notes", { user: other }).notes.length, 1);
  assert.equal(callUser("GET", "/notes", { user: admin }).notes.length, 0);
  // Başka kullanıcı başkasının notunu silemez
  callUser("DELETE", "/notes/:id", { user: admin, params: { id: noteId } });
  assert.equal(callUser("GET", "/notes", { user: other }).notes.length, 1);
  callUser("DELETE", "/notes/:id", { user: other, params: { id: noteId } });
  assert.equal(callUser("GET", "/notes", { user: other }).notes.length, 0);

  // 6) Üyenin uygulaması için yerel dal analizi ve akıllı öneri
  const branchInfo = await callUser("GET", "/apps/:appId/branches", { user: other, params: { appId: "app-u1" } });
  assert.ok(Array.isArray(branchInfo.branches));
  assert.ok(branchInfo.branches.some(b => b.name === "feat/kart-yenileme" && b.ahead >= 1));
  assert.ok(branchInfo.branches.some(b => b.name === "main"));
  assert.ok(Array.isArray(branchInfo.recommendations) && branchInfo.recommendations.length >= 1);
  await assert.rejects(
    async () => await callUser("GET", "/apps/:appId/branches", { user: admin, params: { appId: "app-u1" } }),
    err => err.code === 403 || err.code === 404
  );
});

test("v7.2.0: Yönetim yolu (/api/admin/dot) OpenAI tabanlı Git koordinatörünü, kullanıcı yolu (/api/dot) Dot'u kullanır", async t => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,email_verified INT);
    CREATE TABLE server_settings(k TEXT PRIMARY KEY,v TEXT);
    CREATE TABLE agent_projects(id TEXT PRIMARY KEY,title TEXT);
    CREATE TABLE apps(id TEXT PRIMARY KEY, owner_id TEXT, title TEXT, html TEXT, github_repo TEXT);
    CREATE TABLE user_keys(user_id TEXT, provider TEXT, enc TEXT, PRIMARY KEY(user_id, provider));
  `);
  db.prepare("INSERT INTO users VALUES(?,?,?)").run(admin.id, admin.email, 1);
  db.prepare("INSERT INTO users VALUES(?,?,?)").run(other.id, other.email, 1);

  const routes = new Map();
  const requests = [];
  const calls = [];
  const need = (cond, code, msg) => { if (!cond) throw Object.assign(new Error(msg), { code, status: code }); };

  let failAdminPrimary = false;
  registerDot({
    db,
    need,
    route: (m, p, fn) => routes.set(m + " " + p, fn),
    keys: () => ["key-1"],
    model: () => "gpt-realtime-2.1",
    interval: 0,
    clock: () => start,
    isAdmin: user => user?.id === admin.id,
    encKey: v => "e:" + v,
    decKey: v => v.slice(2),
    chatDot: async (_user, messages) => {
      calls.push({ kind: "dot", system: messages[0]?.content || "" });
      return JSON.stringify({ reply: "Dot yanıtı hazır." });
    },
    adminChatDot: async (_user, messages) => {
      calls.push({ kind: "git-gemini", system: messages[0]?.content || "" });
      if (failAdminPrimary) throw new Error("Gemini timeout");
      return JSON.stringify({ reply: "Git Gemini koordinasyonu hazır." });
    },
    adminFallbackChatDot: async (_user, messages) => {
      calls.push({ kind: "git-fallback", system: messages[0]?.content || "" });
      return JSON.stringify({ reply: "Git yedek model yanıtı." });
    },
    adminEngine: () => ({ persona: "git", provider: "gemini", model: "gemini-2.5-pro", label: "Gemini" }),
    fetchImpl: async (url, options) => {
      requests.push({ url: String(url), options });
      return new Response("v=0\r\nm=audio 443 UDP/TLS/RTP/SAVPF 111", { status: 201 });
    },
    codeAgent: { project: () => null, sessions: { create() { return {}; }, message() { return {}; }, view() { return null; }, answer() {}, stop() {} } },
    userPrefix: "/api/dot"
  });

  const callAdmin = (m, p, body = {}) => routes.get(m + " /api/admin/dot" + p)({ user: admin, body, params: {}, url: new URL("http://localhost/api/admin/dot" + p) });
  const callUser = (m, p, body = {}) => routes.get(m + " /api/dot" + p)({ user: other, body, params: {}, url: new URL("http://localhost/api/dot" + p) });

  const adminState = callAdmin("GET", "/state");
  assert.equal(adminState.persona, "git");
  assert.equal(adminState.engine.provider, "gemini");

  const userState = callUser("GET", "/state");
  assert.equal(userState.persona, "dot");

  const adminCtx = callAdmin("GET", "/context");
  assert.equal(adminCtx.persona, "git");
  assert.equal(adminCtx.context.persona, "git");
  assert.equal(adminCtx.context.coordinator.engine, "openai");

  const adminChat = await callAdmin("POST", "/chat", { id: "git-chat-1", text: "Filo ve SLA durumunu özetle" });
  assert.equal(adminChat.persona, "git");
  assert.equal(adminChat.text, "Git Gemini koordinasyonu hazır.");
  assert.equal(calls.at(-1).kind, "git-gemini");
  assert.match(calls.at(-1).system, /Gitmapp Yönetim Asistanısın/);

  failAdminPrimary = true;
  const adminFailover = await callAdmin("POST", "/chat", { id: "git-chat-2", text: "Siparişleri kontrol et" });
  assert.equal(adminFailover.persona, "git");
  assert.equal(adminFailover.text, "Git yedek model yanıtı.");
  assert.equal(calls.at(-1).kind, "git-fallback");

  const userChat = await callUser("POST", "/chat", { id: "dot-chat-1", text: "Kafe sitesi yap" });
  assert.equal(userChat.persona, "dot");
  assert.equal(userChat.text, "Dot yanıtı hazır.");
  assert.equal(calls.at(-1).kind, "dot");
  assert.match(calls.at(-1).system, /Gitmapp Asistanısın/);

  await callAdmin("POST", "/voice", { sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111", orchestrate: true, screen: "filo" });
  const tools = JSON.parse(requests[0].options.body.get("session")).tools.map(x => x.name);
  assert.ok(tools.includes("studyo_yeniden_dene"));
  assert.ok(tools.includes("oneriyi_onayla"));
  assert.ok(tools.includes("gorsel_uret_nb3"));
  assert.ok(tools.includes("uzamsal_duzen"));

  await callAdmin("POST", "/voice", { sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111", orchestrate: false });
  const nonOrchTools = JSON.parse(requests[1].options.body.get("session")).tools.map(x => x.name);
  assert.ok(!nonOrchTools.includes("gorsel_uret_nb3"));
  assert.ok(!nonOrchTools.includes("uzamsal_duzen"));
});

test("OpenAI /voice rol bazlı araç izolasyonu ve zengin çalışma alanı bağlamı", async t => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,email_verified INT);
    CREATE TABLE server_settings(k TEXT PRIMARY KEY,v TEXT);
    CREATE TABLE agent_projects(id TEXT PRIMARY KEY,title TEXT);
    CREATE TABLE apps(id TEXT PRIMARY KEY, owner_id TEXT, title TEXT, html TEXT, github_repo TEXT);
    CREATE TABLE user_keys(user_id TEXT, provider TEXT, enc TEXT, PRIMARY KEY(user_id, provider));
  `);
  db.prepare("INSERT INTO users VALUES(?,?,?)").run(admin.id, admin.email, 1);
  db.prepare("INSERT INTO users VALUES(?,?,?)").run(other.id, other.email, 1);
  db.prepare("INSERT INTO agent_projects VALUES(?,?)").run(project.id, project.title);

  const routes = new Map();
  const captured = [];
  const need = (cond, code, msg) => { if (!cond) throw Object.assign(new Error(msg), { code, status: code }); };

  registerDot({
    db,
    need,
    route: (m, p, fn) => routes.set(m + " " + p, fn),
    keys: () => ["openai-fixture"],
    model: () => "gpt-realtime-2.1",
    interval: 0,
    clock: () => start,
    isAdmin: user => user?.id === admin.id,
    encKey: v => "e:" + v,
    decKey: v => v.slice(2),
    chatDot: async () => "ok",
    capabilities: { workspace: true, mail: true },
    fetchImpl: async (url, options) => {
      captured.push({ url: String(url), body: JSON.parse(options.body.get("session")) });
      return new Response("v=0\r\nm=audio 443 UDP/TLS/RTP/SAVPF 111", { status: 201 });
    },
    codeAgent: { project: id => (id === project.id ? project : null), sessions: { create() { return {}; }, message() { return {}; }, view() { return null; }, answer() {}, stop() {} } },
    userPrefix: "/api/dot"
  });

  const userLive = routes.get("POST /api/dot/voice");
  await userLive({ user: other, body: { sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111", orchestrate: true, screen: "studio" }, params: {}, url: new URL("http://localhost/api/dot/voice") });
  const userSetup = captured[0].body;
  const userToolNames = userSetup.tools.map(f => f.name);
  assert.equal(userSetup.model, "gpt-realtime-2.1");
  assert.ok(userToolNames.includes("gorunum_ayarla"));
  assert.ok(userToolNames.includes("web_ara"));
  assert.ok(userToolNames.includes("kisisel_ajan_otopilot_kur"));
  assert.ok(userToolNames.includes("kisisel_ajan_arayuz_gelistir"));
  assert.ok(userToolNames.includes("kisisel_ajan_paketle_ve_indir"));
  assert.ok(!userToolNames.includes("kod_oner"));
  assert.ok(!userToolNames.includes("sla_tara"));
  assert.ok(!userToolNames.includes("mail_kutusu_getir"));
  assert.ok(!userToolNames.includes("uzamsal_duzen"));

  const adminLive = routes.get("POST /api/admin/dot/voice");
  await adminLive({ user: admin, body: { sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111", orchestrate: true, project: project.id, screen: "filo" }, params: {}, url: new URL("http://localhost/api/admin/dot/voice") });
  const adminSetup = captured[1].body;
  const adminToolNames = adminSetup.tools.map(f => f.name);
  assert.ok(adminToolNames.includes("kod_oner"));
  assert.ok(adminToolNames.includes("sla_tara"));
  assert.ok(adminToolNames.includes("mail_kutusu_getir"));
  assert.ok(adminToolNames.includes("uzamsal_duzen"));
  assert.ok(adminToolNames.includes("gorunum_ayarla"));
  assert.ok(adminToolNames.includes("kisisel_ajan_otopilot_kur"));
  assert.ok(adminToolNames.includes("kisisel_ajan_arayuz_gelistir"));
  assert.ok(adminToolNames.includes("kisisel_ajan_paketle_ve_indir"));
  for (const adminTool of [
    "sunucu_ajanlari_listele",
    "sunucu_ajani_sec",
    "sunucu_ajanina_sor",
    "sunucu_ajanina_emir_ver",
    "yonetim_cikti_goster"
  ]) {
    assert.ok(!userToolNames.includes(adminTool), "Normal kullanıcı oturumuna sızmamalı: " + adminTool);
    assert.ok(adminToolNames.includes(adminTool), "Yönetici oturumunda olmalı: " + adminTool);
  }

  // v7.8.0: Yönetici Kullanıcı/Stüdyo modundayken hem yönetim hem kullanıcı tarafını bilmeli; normal kullanıcı sahte workspaceMode ile yetki alamamalı
  await adminLive({ user: admin, body: { sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111", orchestrate: true, screen: "studio", workspaceMode: "musteri" }, params: {}, url: new URL("http://localhost/api/admin/dot/voice") });
  const adminMusteriSetup = captured[2].body;
  const adminMusteriSys = adminMusteriSetup.instructions;
  const adminMusteriTools = adminMusteriSetup.tools.map(f => f.name);
  assert.match(adminMusteriSys, /Kullanıcı\/Stüdyo tarafında/);
  assert.match(adminMusteriSys, /doğrudan yönetim tarafına da geçebilirsin/);
  assert.ok(adminMusteriTools.includes("sla_tara"));
  assert.ok(adminMusteriTools.includes("mail_kutusu_getir"));
  assert.ok(adminMusteriTools.includes("studyo_durumu"));

  await userLive({ user: other, body: { sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111", orchestrate: true, screen: "yonetim", workspaceMode: "admin" }, params: {}, url: new URL("http://localhost/api/dot/voice") });
  const userForgedSetup = captured[3].body;
  const userForgedSys = userForgedSetup.instructions;
  const userForgedTools = userForgedSetup.tools.map(f => f.name);
  assert.match(userForgedSys, /Gitmapp Asistanısın/);
  assert.ok(!userForgedTools.includes("sla_tara"));
  assert.ok(!userForgedTools.includes("kod_oner"));
});

test("v7.10.0: activeFleetAgent bağlamı yönetici /chat ve /live-token rotalarına aktarılır; normal kullanıcıda aktarılmaz", async t => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`
    CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,email_verified INT);
    CREATE TABLE server_settings(k TEXT PRIMARY KEY,v TEXT);
    CREATE TABLE agent_projects(id TEXT PRIMARY KEY,title TEXT);
    CREATE TABLE user_keys(user_id TEXT, provider TEXT, enc TEXT, PRIMARY KEY(user_id, provider));
  `);
  db.prepare("INSERT INTO users VALUES(?,?,?)").run(admin.id, admin.email, 1);
  db.prepare("INSERT INTO users VALUES(?,?,?)").run(other.id, other.email, 1);

  const routes = new Map();
  const capturedSystem = [];
  const need = (cond, code, msg) => { if (!cond) throw Object.assign(new Error(msg), { code, status: code }); };

  registerDot({
    db,
    need,
    route: (m, p, fn) => routes.set(m + " " + p, fn),
    keys: () => [],
    model: () => "gpt-realtime-2.1",
    interval: 0,
    clock: () => start,
    isAdmin: user => user?.id === admin.id,
    encKey: v => "e:" + v,
    decKey: v => v.slice(2),
    chatDot: async (_u, msgs) => {
      capturedSystem.push({ kind: "user", system: msgs[0].content });
      return JSON.stringify({
        reply: "Üye testi",
        uiActions: [{ type: "admin_command_output", kind: "report", title: "Sızmamalı" }]
      });
    },
    adminChatDot: async (_u, msgs) => {
      capturedSystem.push({ kind: "admin", system: msgs[0].content });
      return JSON.stringify({
        reply: "Yönetici yanıtı hazır.",
        uiActions: [{ type: "fleet_agent_select", agentId: "ecza-oti", agentName: "EczaB2B · Oti" }]
      });
    },
    getFleetAgentSummary: id => id === "ecza-oti" ? { id: "ecza-oti", name: "EczaB2B", assistantName: "Oti", online: true } : null,
    listFleetAgents: () => [{ id: "ecza-oti", name: "EczaB2B", app: { assistant: "Oti" }, online: true, counts: { open: 1 } }],
    userPrefix: "/api/dot"
  });

  const adminChat = await routes.get("POST /api/admin/dot/chat")({
    user: admin,
    body: { id: "adm-chat-0001", text: "Oti durumunu incele", fleetAgentId: "ecza-oti", screen: "yonetim-komuta" },
    params: {},
    url: new URL("http://localhost/api/admin/dot/chat")
  });
  assert.equal(adminChat.uiActions[0].type, "fleet_agent_select");
  assert.match(capturedSystem[0].system, /EczaB2B/);
  assert.match(capturedSystem[0].system, /Oti/);

  const userChat = await routes.get("POST /api/dot/chat")({
    user: other,
    body: { id: "usr-chat-0001", text: "Merhaba", fleetAgentId: "ecza-oti" },
    params: {},
    url: new URL("http://localhost/api/dot/chat")
  });
  assert.equal((userChat.uiActions || []).length, 0);
  assert.doesNotMatch(capturedSystem[1].system, /ecza-oti/);
});

test("workView gerçek başarısızlık nedenlerini gösterir, hazır durumda hata sızdırmaz ve /work/dismiss kartı kapatır", t => {
  const f = fixture(t);
  f.call("POST", "/work", { body: { project: project.id, id: "work-err-real-1", text: "Arama filtresi ekle" } });
  const sess = [...f.sessions.values()][0];

  sess.status = "sorun";
  sess.current = {
    id: "run-a", task: "Arama filtresi ekle", status: "failed",
    result: { status: "failed", error: "GitHub deposu veya dalı bulunamadı (Nikocan/eczab3b · main — 404)" },
    events: []
  };
  let w = f.call("GET", "/work", { search: "?project=" + project.id });
  assert.equal(w.repo, "demo/vitrin");
  assert.match(w.error, /Nikocan\/eczab3b/);

  sess.current = {
    id: "run-b", task: "Arama filtresi ekle", status: "done",
    result: { status: "gave_up", reason: "Dosya bulunamadı" },
    events: []
  };
  w = f.call("GET", "/work", { search: "?project=" + project.id });
  assert.equal(w.error, "Dosya bulunamadı");

  sess.current = {
    id: "run-c", task: "Arama filtresi ekle", status: "failed",
    result: null,
    events: [{ t: "step", kind: "error", text: "HATA: İzin reddedildi" }]
  };
  w = f.call("GET", "/work", { search: "?project=" + project.id });
  assert.equal(w.error, "HATA: İzin reddedildi");

  sess.current = {
    id: "run-d", task: "Arama filtresi ekle", status: "interrupted",
    result: null, events: []
  };
  w = f.call("GET", "/work", { search: "?project=" + project.id });
  assert.match(w.error, /yarıda kesildi/);

  sess.status = "hazir";
  sess.current = {
    id: "run-ok", task: "Arama filtresi ekle", status: "done",
    result: { status: "pr_ready" },
    events: [{ t: "step", kind: "error", text: "HATA: geçici sorun" }]
  };
  w = f.call("GET", "/work", { search: "?project=" + project.id });
  assert.equal(w.error, "");

  assert.throws(() => f.call("POST", "/work/dismiss", { user: null, body: { project: project.id } }), { code: 401 });
  assert.throws(() => f.call("POST", "/work/dismiss", { user: { id: other.id, email_verified: 0 }, body: { project: project.id } }), { code: 403 });

  sess.status = "calisiyor";
  assert.throws(() => f.call("POST", "/work/dismiss", { body: { project: project.id } }), { code: 409 });

  sess.status = "sorun";
  const dismissed = f.call("POST", "/work/dismiss", { body: { project: project.id } });
  assert.equal(dismissed.status, null);
  assert.equal(dismissed.id, null);
  assert.equal(dismissed.error, "");
  assert.equal(f.call("GET", "/work", { search: "?project=" + project.id }).status, null);
});

test("Gemini 4 Live /live-token: rol bazlı araç izolasyonu, activeFleetAgent ve hesap sınırları", async t => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT, email_verified INT);
    CREATE TABLE server_settings(k TEXT PRIMARY KEY, v TEXT);
    CREATE TABLE agent_projects(id TEXT PRIMARY KEY, title TEXT);
    CREATE TABLE user_keys(user_id TEXT, provider TEXT, enc TEXT, PRIMARY KEY(user_id, provider));
  `);
  db.prepare("INSERT INTO users VALUES(?,?,?)").run(admin.id, admin.email, 1);
  db.prepare("INSERT INTO users VALUES(?,?,?)").run(other.id, other.email, 1);

  const routes = new Map();
  const captured = [];
  const need = (cond, code, msg) => { if (!cond) throw Object.assign(new Error(msg), { code, status: code }); };
  const platformGemini = "AIzaSyPlatformGeminiKey123456";
  const platformOpenai = "sk-platform-openai-fixture-123";
  const memberGemini = "AIzaSyMemberGeminiByok123456";
  const memberOpenai = "sk-member-openai-byok-123456";

  registerDot({
    db,
    need,
    route: (m, p, fn) => routes.set(m + " " + p, fn),
    keys: (user, provider) => provider === "gitmapp" ? [platformOpenai] : provider === "openai" && user?.id === other.id ? [memberOpenai] : [],
    geminiKeys: (user, provider) => provider === "gitmapp" ? [platformGemini] : provider === "gemini" && user?.id === other.id ? [memberGemini] : [],
    model: () => "gpt-realtime-2.1",
    geminiModel: () => "gemini-4-live",
    interval: 0,
    clock: () => start,
    isAdmin: user => user?.id === admin.id,
    encKey: v => "e:" + v,
    decKey: v => v.slice(2),
    capabilities: { workspace: true, mail: true },
    getFleetAgentSummary: id => id === "ecza-oti" ? { id: "ecza-oti", name: "EczaB2B", assistantName: "Oti", online: true } : null,
    listFleetAgents: () => [{ id: "ecza-oti", name: "EczaB2B", app: { assistant: "Oti" }, online: true, counts: { open: 1 } }],
    userPrefix: "/api/dot",
    fetchImpl: async (url, init) => {
      captured.push({ url, key: init.headers["x-goog-api-key"], body: JSON.parse(init.body) });
      return Response.json({ name: "auth_tokens/tok-" + captured.length, expireTime: "2026-12-20T12:30:00.000Z" });
    }
  });

  // 401 user-route auth gate (admin 401/403 verified against real server above)
  await assert.rejects(
    async () => routes.get("POST /api/dot/live-token")({ user: null, body: {}, url: new URL("http://localhost/api/dot/live-token") }),
    { code: 401 }
  );

  // /state reports dual providers for gitmapp, single provider for BYOK
  const statePlatform = routes.get("GET /api/dot/state")({ user: other, url: new URL("http://localhost/api/dot/state") });
  assert.equal(statePlatform.voiceEngine, "gemini-live");
  assert.equal(statePlatform.voice, true);
  assert.deepEqual(statePlatform.voiceProviders, { geminiLive: true, openaiRealtime: true });

  const stateGeminiByok = routes.get("GET /api/dot/state")({ user: other, url: new URL("http://localhost/api/dot/state?provider=gemini") });
  assert.equal(stateGeminiByok.voiceEngine, "gemini-live");
  assert.deepEqual(stateGeminiByok.voiceProviders, { geminiLive: true, openaiRealtime: false });

  const stateOpenaiByok = routes.get("GET /api/dot/state")({ user: other, url: new URL("http://localhost/api/dot/state?provider=openai") });
  assert.equal(stateOpenaiByok.voiceEngine, "openai-realtime");
  assert.deepEqual(stateOpenaiByok.voiceProviders, { geminiLive: false, openaiRealtime: true });

  // Admin /live-token includes admin tools & fleet agent context
  const adminRes = await routes.get("POST /api/admin/dot/live-token")({
    user: admin,
    body: { voiceSessionId: "sess-adm-1", fleetAgentId: "ecza-oti", screen: "yonetim-komuta" },
    url: new URL("http://localhost/api/admin/dot/live-token")
  });
  assert.equal(adminRes.provider, "gemini-live");
  assert.equal(adminRes.model, "gemini-4-live");
  assert.equal(adminRes.token, "auth_tokens/tok-1");
  assert.equal(captured[0].key, platformGemini);
  assert.match(captured[0].body.bidiGenerateContentSetup.systemInstruction.parts[0].text, /EczaB2B/);
  const adminTools = captured[0].body.bidiGenerateContentSetup.tools[0].functionDeclarations.map(d => d.name);
  assert.ok(adminTools.includes("mail_kutusu_getir"));

  // Member /live-token with BYOK gemini uses member key and strips admin tools/context
  const userRes = await routes.get("POST /api/dot/live-token")({
    user: other,
    body: { provider: "gemini", voiceSessionId: "sess-usr-1", fleetAgentId: "ecza-oti" },
    url: new URL("http://localhost/api/dot/live-token")
  });
  assert.equal(userRes.provider, "gemini-live");
  assert.equal(userRes.voiceAccount, "gemini");
  assert.equal(captured[1].key, memberGemini);
  assert.doesNotMatch(captured[1].body.bidiGenerateContentSetup.systemInstruction.parts[0].text, /ecza-oti/);
  const userTools = captured[1].body.bidiGenerateContentSetup.tools[0].functionDeclarations.map(d => d.name);
  assert.ok(!userTools.includes("mail_kutusu_getir"));
  assert.ok(!userTools.includes("kod_oner"));

  // Voice quota enforced on /live-token for non-admin users
  const today = Math.floor(start / 86400000);
  db.prepare("INSERT OR REPLACE INTO dot_voice_starts(user_id,day,count) VALUES(?,?,?)").run(other.id, today, 40);
  await assert.rejects(
    routes.get("POST /api/dot/live-token")({
      user: other,
      body: { provider: "gemini", voiceSessionId: "sess-usr-over-limit" },
      url: new URL("http://localhost/api/dot/live-token")
    }),
    error => error.status === 429 && error.extra?.code === "voice_daily_limit"
  );
});


