import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { registerDot } from "./dot.mjs";

const START = Date.parse("2026-12-13T10:30:00Z");
const DAY = 86400000;
const actor = { id: "quota-admin", email: "quota-admin@example.test", email_verified: 1 };
const other = { id: "quota-other", email: "quota-other@example.test", email_verified: 1 };
const superAdmin = { id: "quota-super-admin", email: "super-admin@example.test", email_verified: 1 };
const TOKEN_PREFIX = "auth_tokens/fixture-";
const ids = () => ({ voiceSessionId: randomUUID(), renewalId: randomUUID() });
const renewed = identity => ({ ...identity, renewalId: randomUUID() });
const tick = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};

class FixtureHttpError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

function fixture(t, { now = START, database = ":memory:", legacyCount = null } = {}) {
  const db = new DatabaseSync(database);
  let closed = false;
  const close = () => { if (!closed) { closed = true; db.close(); } };
  t.after(close);
  db.exec([
    "PRAGMA foreign_keys=ON;",
    "CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT,email_verified INT);",
    "CREATE TABLE IF NOT EXISTS server_settings(k TEXT PRIMARY KEY,v TEXT);",
    "CREATE TABLE IF NOT EXISTS agent_projects(id TEXT PRIMARY KEY,title TEXT);",
    "CREATE TABLE IF NOT EXISTS apps(id TEXT PRIMARY KEY,owner_id TEXT,title TEXT,html TEXT,github_repo TEXT);",
    "CREATE TABLE IF NOT EXISTS user_keys(user_id TEXT,provider TEXT,enc TEXT,PRIMARY KEY(user_id,provider));",
    "CREATE TABLE IF NOT EXISTS dot_voice_starts(user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,day INTEGER NOT NULL,count INTEGER NOT NULL);"
  ].join("\n"));
  for (const user of [actor, other, superAdmin]) db.prepare("INSERT OR IGNORE INTO users VALUES(?,?,?)").run(user.id, user.email, 1);
  if (legacyCount !== null) db.prepare("INSERT OR REPLACE INTO dot_voice_starts VALUES(?,?,?)").run(actor.id, Math.floor(now / DAY), legacyCount);
  const routes = new Map(), requests = [];
  let clock = now, tokenSequence = 0;
  let handler = () => Response.json({ name: TOKEN_PREFIX + ++tokenSequence, expireTime: "2026-12-13T11:30:00Z" });
  const need = (condition, status, message) => { if (!condition) throw new FixtureHttpError(status, message); };
  registerDot({
    db, need, route: (method, path, action) => routes.set(method + " " + path, action),
    keys: () => ["AIzaSyQuotaTestKey123456789"],
    model: () => "gemini-4-live", userPrefix: "/api/dot", interval: 0,
    clock: () => clock, isAdmin: user => user?.id === superAdmin.id,
    encKey: value => "fixture:" + value, decKey: value => value.slice(8),
    chatDot: async () => "ok",
    codeAgent: { project: () => null, sessions: { create() {}, view() { return null; }, message() {}, answer() {}, stop() {} } },
    fetchImpl: async (url, options) => {
      assert.ok(String(url).endsWith("/v1beta/auth_tokens"));
      assert.equal(options.headers?.["x-goog-api-key"], "AIzaSyQuotaTestKey123456789");
      const setup = JSON.parse(options.body)?.bidiGenerateContentSetup || {};
      const request = { seq: requests.length + 1, url: String(url), options, setup };
      requests.push(request);
      return handler(requests.length, request);
    }
  });
  const call = (method, path, { user = actor, body = {}, admin = false, res } = {}) => {
    const base = admin ? "/api/admin/dot" : "/api/dot";
    const action = routes.get(method + " " + base + path);
    assert.equal(typeof action, "function", method + " " + base + path);
    return action({ user, body, params: {}, url: new URL("https://quota.example" + base + path), res });
  };
  return {
    db, requests, call, close, routes,
    setHandler: fn => { handler = fn; },
    advance: ms => { clock += ms; },
    state: user => call("GET", "/state", { user: user || actor }),
    voice: (body = ids(), opts = {}) => call("POST", "/voice", { ...opts, body: { ...body } }),
    alternate: (body = ids(), opts = {}) => call("POST", "/voice", { ...opts, body: { query: "alternate", ...body } }),
    count: user => db.prepare("SELECT day,count FROM dot_voice_starts WHERE user_id=?").get((user || actor).id)?.count || 0
  };
}

function expectQuota(value, fields) {
  assert.ok(value && typeof value === "object", "voiceQuota metadata must be present");
  assert.equal(value.limit, 40);
  assert.equal(typeof value.used, "number");
  assert.equal(typeof value.reserved, "number");
  assert.equal(typeof value.remaining, "number");
  assert.equal(typeof value.blocked, "boolean");
  assert.ok(Number.isInteger(value.retryAfter) && value.retryAfter >= 0);
  assert.ok(Number.isFinite(Date.parse(value.resetAt)));
  for (const [key, expected] of Object.entries(fields || {})) assert.equal(value[key], expected, "voiceQuota." + key);
}

function quotaFailure(status, code) {
  return error => {
    assert.ok(error instanceof FixtureHttpError, "the HTTP router must retain its known error class");
    assert.equal(error.code, status);
    assert.equal(error.extra?.code, code);
    assert.equal(error.extra?.scope, "voice");
    assert.equal(typeof error.extra?.retryable, "boolean");
    assert.ok(Number.isInteger(error.extra?.retryAfter) && error.extra.retryAfter >= 0);
    expectQuota(error.extra?.voiceQuota);
    return true;
  };
}

test("Ses kotası: /state mevcut 40/gün sınırını ve UTC sıfırlama zamanını açıklar", t => {
  const f = fixture(t);
  expectQuota(f.state().voiceQuota, {
    used: 0, reserved: 0, remaining: 40, blocked: false,
    resetAt: "2026-12-14T00:00:00.000Z"
  });
  assert.equal(f.requests.length, 0);
});

test("Ses kotası: eski dolu sayaç korunur, iki ses isteği da upstream olmadan durur", async t => {
  const f = fixture(t, { legacyCount: 40 });
  expectQuota(f.state().voiceQuota, { used: 40, reserved: 0, remaining: 0, blocked: true });
  const headers = new Map();
  const res = { setHeader: (name, value) => headers.set(name.toLowerCase(), String(value)) };
  await assert.rejects(f.alternate(ids(), { res }), error => {
    quotaFailure(429, "voice_daily_limit")(error);
    assert.equal(error.extra.retryable, false);
    assert.equal(error.extra.resetAt, "2026-12-14T00:00:00.000Z");
    assert.equal(error.extra.retryAfter, 48600);
    return true;
  });
  await assert.rejects(f.voice(ids(), { res }), quotaFailure(429, "voice_daily_limit"));
  assert.equal(f.count(), 40);
  assert.equal(f.requests.length, 0);
  assert.equal(headers.get("retry-after"), "48600");
});

test("Ses kotası: Gemini Live bağlantısı ve yenilemeler aynı logical session için bir kez sayılır", async t => {
  const f = fixture(t), identity = ids();
  const first = await f.alternate(identity);
  assert.equal(first.voiceSessionId, identity.voiceSessionId);
  assert.equal(first.renewalId, identity.renewalId);
  assert.equal(first.provider, "gemini-live");
  assert.equal(first.model, "gemini-4-live");
  assert.match(first.token, /^auth_tokens\//);
  expectQuota(first.voiceQuota, { used: 1, reserved: 0, remaining: 39 });
  const fallbackIdentity = renewed(identity);
  const fallback = await f.voice(fallbackIdentity);
  assert.equal(fallback.voiceSessionId, identity.voiceSessionId);
  assert.equal(fallback.renewalId, fallbackIdentity.renewalId);
  assert.equal(fallback.provider, "gemini-live");
  assert.equal(fallback.model, "gemini-4-live");
  assert.match(fallback.token, /^auth_tokens\//);
  expectQuota(fallback.voiceQuota, { used: 1, reserved: 0, remaining: 39 });
  await f.alternate({ ...renewed(identity), screen: "continued" });
  assert.equal(f.count(), 1);
  await f.voice(ids());
  assert.equal(f.count(), 2, "an explicit new session must consume its own daily slot");
});

test("Ses kotası: son slot iki eşzamanlı bağlantı arasında atomik rezerve edilir", async t => {
  const f = fixture(t, { legacyCount: 39 }), gate = deferred();
  f.setHandler(async seq => {
    await gate.promise;
    return Response.json({ name: TOKEN_PREFIX + "slot-" + seq, expireTime: "2026-12-13T11:30:00Z" });
  });
  const first = f.voice(ids());
  const settledFirst = first.then(value => ({ value }), error => ({ error }));
  await tick();
  const during = f.state().voiceQuota;
  const second = f.alternate(ids());
  const settledSecond = second.then(value => ({ value }), error => ({ error }));
  await tick();
  const requestCount = f.requests.length;
  gate.resolve();
  const results = await Promise.all([settledFirst, settledSecond]);
  expectQuota(during, { used: 39, reserved: 1, remaining: 0, blocked: true });
  assert.equal(requestCount, 1);
  assert.equal(results.filter(result => result.value).length, 1);
  const rejected = results.find(result => result.error)?.error;
  quotaFailure(429, "voice_daily_limit")(rejected);
  assert.equal(f.count(), 40);
  expectQuota(f.state().voiceQuota, { used: 40, reserved: 0, remaining: 0 });
});

test("Ses kotası: aynı renewal eşzamanlı ve sonradan tekrarlanırken sağlayıcı bir kez çağrılır", async t => {
  const f = fixture(t), gate = deferred(), identity = ids();
  f.setHandler(async () => { await gate.promise; return Response.json({ name: TOKEN_PREFIX + "dedupe", expireTime: "2026-12-13T11:30:00Z" }); });
  const first = f.alternate(identity), second = f.alternate({ ...identity });
  const resultPromise = Promise.allSettled([first, second]);
  await tick();
  const countDuring = f.requests.length;
  gate.resolve();
  const results = await resultPromise;
  assert.equal(countDuring, 1);
  assert.equal(results[0].status, "fulfilled");
  assert.equal(results[1].status, "fulfilled");
  assert.equal(results[0].value.token, results[1].value.token);
  const replay = await f.alternate({ ...identity });
  assert.equal(replay.token, results[0].value.token);
  assert.equal(f.requests.length, 1);
  assert.equal(f.count(), 1);
});

test("Ses kotası: renewal kimliği farklı payload için kullanılamaz", async t => {
  const f = fixture(t), identity = ids();
  await f.alternate({ ...identity, screen: "ana" });
  await assert.rejects(f.alternate({ ...identity, screen: "magaza" }), quotaFailure(409, "voice_request_conflict"));
  await assert.rejects(f.voice(identity), quotaFailure(409, "voice_request_conflict"));
  assert.equal(f.requests.length, 1);
  assert.equal(f.count(), 1);
});

test("Ses kotası: başarısız upstream, model, timeout ve bozuk yanıt rezervasyonu geri verir", async t => {
  const failures = [
    ["Gemini Live bağlantı hatası", "gemini", () => { throw new TypeError("private network fixture"); }],
    ["Gemini Live timeout", "gemini", () => { throw new DOMException("private timeout fixture", "TimeoutError"); }],
    ["Gemini Live servis hatası", "gemini", () => Response.json({ error: { message: "private upstream fixture" } }, { status: 503 })],
    ["Gemini Live model erişimi", "gemini", () => Response.json({ error: { code: "model_not_found", message: "private upstream fixture" } }, { status: 404 })],
    ["Gemini Live bozuk yanıt JSON", "gemini", () => new Response("private invalid JSON", { status: 200 })],
    ["Gemini Live anahtar reddi", "gemini", () => Response.json({ error: { message: "private key" } }, { status: 401 })],
    ["Gemini Live sağlayıcı kotası", "gemini", () => Response.json({ error: { code: "insufficient_quota", message: "private provider quota" } }, { status: 429 })],
    ["Gemini Live istek sınırı", "gemini", () => Response.json({ error: { message: "private rate limit" } }, { status: 429 })],
    ["Gemini Live eksik token", "gemini", () => Response.json({ unrelated: "private missing token" })]
  ];
  for (const [name, channel, fail] of failures) await t.test(name, async sub => {
    const f = fixture(sub), identity = ids();
    f.setHandler(fail);
    await assert.rejects(channel === "gemini" ? f.voice(identity) : f.alternate(identity), error => {
      assert.ok(error instanceof FixtureHttpError);
      assert.equal(error.extra?.scope, "provider");
      assert.equal(typeof error.extra?.code, "string");
      assert.equal(typeof error.extra?.retryable, "boolean");
      assert.doesNotMatch(error.message, /private/);
      expectQuota(error.extra?.voiceQuota, { used: 0, reserved: 0, remaining: 40, blocked: false });
      return true;
    });
    assert.ok(f.requests.length >= 1);
    assert.equal(f.count(), 0);
    expectQuota(f.state().voiceQuota, { used: 0, reserved: 0, remaining: 40 });
    f.setHandler(() => Response.json({ name: TOKEN_PREFIX + "recovered", expireTime: "2026-12-13T11:30:00Z" }));
    await f.voice(renewed(identity));
    assert.equal(f.count(), 1, "the failed session must remain usable with a fresh request identity");
  });
});

test("Ses kotası: başarılı oturum sonrası yenileme hatası önceki tüketimi iade etmez", async t => {
  const f = fixture(t), identity = ids();
  await f.alternate(identity);
  f.setHandler(() => Response.json({ error: { message: "private provider failure" } }, { status: 503 }));
  await assert.rejects(f.voice(renewed(identity)), error => error.extra?.scope === "provider");
  assert.equal(f.count(), 1);
  expectQuota(f.state().voiceQuota, { used: 1, reserved: 0, remaining: 39 });
  f.setHandler(() => Response.json({ name: TOKEN_PREFIX + "renewed", expireTime: "2026-12-13T11:30:00Z" }));
  await f.alternate(renewed(identity));
  assert.equal(f.count(), 1);
});

test("Ses kotası: aynı kimlikler hesaplar arasında sonuç veya kota paylaşmaz", async t => {
  const f = fixture(t), identity = ids();
  const first = await f.alternate(identity);
  const second = await f.alternate(identity, { user: other });
  assert.notEqual(first.token, second.token);
  assert.equal(f.requests.length, 2);
  assert.equal(f.count(actor), 1);
  assert.equal(f.count(other), 1);
  expectQuota(f.state(other).voiceQuota, { used: 1, remaining: 39 });
});

test("Ses kotası: aynı hesabın yönetici ve kullanıcı yolları ortak logical session kullanır", async t => {
  const f = fixture(t), identity = ids();
  await f.alternate(identity, { admin: true });
  await f.voice(renewed(identity));
  assert.equal(f.count(), 1);
  expectQuota(f.state().voiceQuota, { used: 1, reserved: 0, remaining: 39 });
});

test("Ses kotası: gece yarısından sonra gelen eski hata yeni günün sayacını azaltmaz", async t => {
  const f = fixture(t, { now: Date.parse("2026-12-13T23:59:59Z") }), gate = deferred();
  f.setHandler(seq => seq === 1
    ? gate.promise
    : Promise.resolve(Response.json({ name: TOKEN_PREFIX + "newday", expireTime: "2026-12-14T00:30:00Z" })));
  const oldRequest = f.voice(ids());
  const oldSettled = oldRequest.then(value => ({ value }), error => ({ error }));
  await tick();
  f.advance(2000);
  await f.alternate(ids());
  gate.reject(new TypeError("private late old-day failure"));
  assert.ok((await oldSettled).error);
  const row = f.db.prepare("SELECT day,count FROM dot_voice_starts WHERE user_id=?").get(actor.id);
  assert.equal(row.day, Math.floor(Date.parse("2026-12-14T00:00:01Z") / DAY));
  assert.equal(row.count, 1);
  expectQuota(f.state().voiceQuota, { used: 1, reserved: 0, remaining: 39, resetAt: "2026-12-15T00:00:00.000Z" });
});

test("Ses kotası: günlük başarısız slotlar iade edilirken kısa süreli kötüye kullanım sınırı korunur", async t => {
  const f = fixture(t);
  f.setHandler(() => Response.json({ error: {} }, { status: 503 }));
  for (let i = 0; i < 8; i++) await assert.rejects(f.voice(ids()), error => error.extra?.scope === "provider");
  assert.equal(f.count(), 0);
  const headers = new Map();
  await assert.rejects(f.voice(ids(), { res: { setHeader: (name, value) => headers.set(name.toLowerCase(), String(value)) } }), error => {
    quotaFailure(429, "voice_rate_limited")(error);
    assert.equal(error.extra.retryable, true);
    assert.ok(error.extra.retryAfter > 0 && error.extra.retryAfter <= 60);
    return true;
  });
  assert.equal(f.requests.length, 8);
  assert.ok(Number(headers.get("retry-after")) > 0);
  expectQuota(f.state().voiceQuota, { used: 0, reserved: 0, remaining: 40 });
  f.advance(60001);
  f.setHandler(() => Response.json({ name: TOKEN_PREFIX + "reset", expireTime: "2026-12-13T11:30:00Z" }));
  await f.voice(ids());
  assert.equal(f.count(), 1);
  assert.equal(f.requests.length, 9);
});

test("Ses kotası: kısa pencere yenilense de logical session sekiz provider isteğiyle sınırlıdır", async t => {
  const f = fixture(t), identity = ids();
  for (let i = 0; i < 8; i++) {
    if (i) f.advance(61000);
    await f.voice(i ? renewed(identity) : identity);
  }
  f.advance(61000);
  await assert.rejects(f.voice(renewed(identity)), error => {
    assert.ok(error instanceof FixtureHttpError);
    assert.ok([409, 429].includes(error.code));
    assert.equal(error.extra?.scope, "voice");
    assert.match(error.extra?.code || "", /^voice_session_/);
    assert.equal(error.extra?.retryable, false);
    return true;
  });
  assert.equal(f.requests.length, 8);
  assert.equal(f.count(), 1);
  await f.voice(ids());
  assert.equal(f.count(), 2);
});

test("Ses kotası: aynı logical session 30 dakika sonra yeni muhasebe penceresi açar", async t => {
  const f = fixture(t), identity = ids();
  await f.alternate(identity);
  f.advance(30 * 60000 + 1);
  const rollover = await f.alternate({ ...renewed(identity), screen: "continued" });
  assert.equal(rollover.voiceSessionId, identity.voiceSessionId);
  expectQuota(rollover.voiceQuota, { used: 2, reserved: 0, remaining: 38 });
  await f.voice(renewed(identity));
  await f.alternate(renewed(identity));
  assert.equal(f.requests.length, 4);
  assert.equal(f.count(), 2);
});

test("Ses kotası: dolu günlük kota yeni muhasebe penceresini upstream olmadan durdurur", async t => {
  const f = fixture(t, { legacyCount: 39 }), identity = ids();
  await f.alternate(identity);
  assert.equal(f.count(), 40);
  f.advance(30 * 60000 + 1);
  await assert.rejects(f.alternate(renewed(identity)), error => {
    quotaFailure(429, "voice_daily_limit")(error);
    assert.equal(error.extra.retryable, false);
    expectQuota(error.extra.voiceQuota, { used: 40, reserved: 0, remaining: 0, blocked: true });
    return true;
  });
  assert.equal(f.requests.length, 1);
  assert.equal(f.count(), 40, "the earlier successful window must remain charged");
  expectQuota(f.state().voiceQuota, { used: 40, reserved: 0, remaining: 0 });
});

test("Ses kotası: sekiz girişim sınırı yeni muhasebe penceresinde yeniden başlar", async t => {
  const f = fixture(t), identity = ids();
  for (let i = 0; i < 8; i++) await f.voice(i ? renewed(identity) : identity);
  assert.equal(f.count(), 1);
  f.advance(30 * 60000 + 1);
  for (let i = 0; i < 8; i++) await f.voice(renewed(identity));
  assert.equal(f.requests.length, 16);
  assert.equal(f.count(), 2);
  expectQuota(f.state().voiceQuota, { used: 2, reserved: 0, remaining: 38 });
});

test("Ses kotası: muhasebe penceresi değişimi kullanıcıya ait 8/60 saniye sınırını sıfırlamaz", async t => {
  const f = fixture(t), identity = ids();
  await f.voice(identity);
  f.advance(29 * 60000 + 50000);
  for (let i = 0; i < 7; i++) await f.voice(renewed(identity));
  f.advance(10001);
  await f.voice(renewed(identity));
  assert.equal(f.count(), 2);
  await assert.rejects(f.voice(renewed(identity)), quotaFailure(429, "voice_rate_limited"));
  assert.equal(f.requests.length, 9);
  assert.equal(f.count(), 2);
});

test("Ses kotası: önceki pencerenin tamamlanmış renewal kaydı sonraki pencerede de tekrar basılmaz", async t => {
  const f = fixture(t), identity = ids();
  await f.alternate(identity);
  f.advance(30 * 60000 + 1);
  await f.alternate(renewed(identity));
  await assert.rejects(f.alternate(identity), quotaFailure(409, "voice_request_replayed"));
  assert.equal(f.requests.length, 2);
  assert.equal(f.count(), 2);
  await f.voice(renewed(identity));
  assert.equal(f.count(), 2);
});

test("Ses kotası: yeni muhasebe penceresinin başarısız ilk isteği yalnız yeni slotu iade eder", async t => {
  const f = fixture(t), identity = ids();
  await f.alternate(identity);
  f.advance(30 * 60000 + 1);
  f.setHandler(() => Response.json({ error: {} }, { status: 503 }));
  await assert.rejects(f.voice(renewed(identity)), error => error.extra?.scope === "provider");
  assert.equal(f.count(), 1);
  expectQuota(f.state().voiceQuota, { used: 1, reserved: 0, remaining: 39 });
  f.setHandler(() => Response.json({ name: TOKEN_PREFIX + "rollover", expireTime: "2026-12-13T12:00:00Z" }));
  await f.voice(renewed(identity));
  await f.voice(renewed(identity));
  assert.equal(f.count(), 2);
});

test("Ses kotası: süresi dolmuş pending isteğin geç sonucu yeni sahibin slotuna dokunamaz", async t => {
  const cases = [
    { name: "61 saniye sonra eski hata, yeni istek hâlâ pending", elapsed: 61001, oldSuccess: false, completeNewFirst: false },
    { name: "yeni muhasebe penceresinde eski hata, yeni istek başarılı", elapsed: 30 * 60000 + 1, oldSuccess: false, completeNewFirst: true },
    { name: "61 saniye sonra eski başarı, yeni istek başarılı", elapsed: 61001, oldSuccess: true, completeNewFirst: true },
    { name: "yeni muhasebe penceresinde eski başarı, yeni istek hâlâ pending", elapsed: 30 * 60000 + 1, oldSuccess: true, completeNewFirst: false }
  ];
  for (const scenario of cases) await t.test(scenario.name, async sub => {
    const f = fixture(sub), identity = ids(), oldGate = deferred(), newGate = deferred();
    f.setHandler(seq => seq === 1 ? oldGate.promise : newGate.promise);
    const oldRequest = f.voice(identity);
    const oldSettled = oldRequest.then(value => ({ value }), error => ({ error }));
    await tick();
    f.advance(scenario.elapsed);
    const newRequest = f.alternate(renewed(identity));
    const newSettled = newRequest.then(value => ({ value }), error => ({ error }));
    await tick();
    const newlyReserved = f.state().voiceQuota;
    let newResult;
    if (scenario.completeNewFirst) {
      newGate.resolve(Response.json({ name: TOKEN_PREFIX + "new-first", expireTime: "2026-12-13T11:30:00Z" }));
      newResult = await newSettled;
    }
    if (scenario.oldSuccess) oldGate.resolve(Response.json({ name: TOKEN_PREFIX + "old-ok", expireTime: "2026-12-13T11:30:00Z" }));
    else oldGate.reject(new TypeError("private stale provider failure"));
    const oldResult = await oldSettled;
    const afterOld = f.state().voiceQuota;
    if (!scenario.completeNewFirst) {
      newGate.resolve(Response.json({ name: TOKEN_PREFIX + "new-second", expireTime: "2026-12-13T11:30:00Z" }));
      newResult = await newSettled;
    }
    expectQuota(newlyReserved, { used: 0, reserved: 1, remaining: 39 });
    assert.ok(oldResult.error, "the expired request must not return a late credential");
    if (scenario.oldSuccess) quotaFailure(409, "voice_request_expired")(oldResult.error);
    else assert.equal(oldResult.error.extra?.scope, "provider");
    assert.ok(newResult.value, "the current reservation must be allowed to finish");
    expectQuota(afterOld, {
      used: scenario.completeNewFirst ? 1 : 0,
      reserved: scenario.completeNewFirst ? 0 : 1,
      remaining: 39
    });
    assert.equal(f.requests.length, 2);
    assert.equal(f.count(), 1);
    expectQuota(f.state().voiceQuota, { used: 1, reserved: 0, remaining: 39 });
  });
});

test("Ses kotası: eski istemciye üretilen kimlikler döner ve geçersiz oturum kimliği veya engelli sağlayıcı kota ayırmaz", async t => {
  const f = fixture(t);
  await assert.rejects(f.voice({ voiceSessionId: "bad" }), { code: 400 });
  await assert.rejects(f.voice({ ...ids(), provider: "openai" }), { code: 410 });
  assert.equal(f.requests.length, 0);
  assert.equal(f.count(), 0);
  const reply = await f.voice({});
  assert.match(reply.voiceSessionId, /^[A-Za-z0-9_-]{8,128}$/);
  assert.match(reply.renewalId, /^[A-Za-z0-9_-]{8,128}$/);
  assert.equal(reply.provider, "gemini-live");
  assert.equal(f.count(), 1);
});

test("Ses kotası: yeniden başlatma sonrası eski renewal yeniden token üretmez ve sırlar DB'ye yazılmaz", async t => {
  const folder = mkdtempSync(join(tmpdir(), "gitmapp-voice-quota-"));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const database = join(folder, "quota.sqlite"), identity = ids();
  const first = fixture(t, { database });
  const secret = "token-memory-only-" + randomUUID();
  first.setHandler(() => Response.json({ name: "auth_tokens/" + secret, expireTime: "2026-12-13T11:30:00Z" }));
  await first.alternate(identity);
  first.close();
  assert.ok(!readFileSync(database).includes(Buffer.from(secret)));
  const restarted = fixture(t, { database });
  await assert.rejects(restarted.alternate(identity), error => {
    assert.ok(error instanceof FixtureHttpError);
    assert.equal(error.code, 409);
    assert.equal(error.extra?.scope, "voice");
    return true;
  });
  assert.equal(restarted.requests.length, 0);
  assert.equal(restarted.count(), 1);
  await restarted.alternate(renewed(identity));
  assert.equal(restarted.count(), 1);
  restarted.close();
});

test("Ses kotası: yönetici günlük sınırı aşsa bile limitsiz ses erişimi alır ve sayaç gözlem amaçlı işler", async t => {
  const f = fixture(t);
  f.db.prepare("INSERT OR REPLACE INTO dot_voice_starts VALUES(?,?,?)").run(superAdmin.id, Math.floor(START / DAY), 40);
  const initialState = f.state(superAdmin).voiceQuota;
  expectQuota(initialState, { used: 40, reserved: 0, blocked: false, unlimited: true });
  assert.ok(initialState.remaining >= 1);

  const identity = ids();
  const first = await f.voice(identity, { user: superAdmin });
  assert.equal(first.voiceQuota.unlimited, true);
  assert.equal(first.voiceQuota.blocked, false);
  for (let i = 0; i < 10; i++) {
    const next = await f.voice(renewed(identity), { user: superAdmin });
    assert.equal(next.voiceQuota.unlimited, true);
    assert.equal(next.voiceQuota.blocked, false);
    assert.ok(next.voiceQuota.remaining >= 1);
  }
  const extraA = await f.voice(ids(), { user: superAdmin });
  const extraB = await f.voice(ids(), { user: superAdmin });
  assert.equal(extraA.voiceQuota.unlimited, true);
  assert.equal(extraB.voiceQuota.unlimited, true);
  assert.equal(f.count(superAdmin), 43);
});
