import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("../spectrum/seven-workspace.js", import.meta.url), "utf8");
const code = source.slice(source.indexOf("function voiceErrorMetadata("), source.indexOf("function crEvent("));

function fixture(status, payload) {
  const events = [], calls = [];
  const context = vm.createContext({
    API: "https://example.test", TOK: { get: () => "fixture-token" },
    fetch: async (url, init) => { calls.push({ url, init }); return { ok: status < 400, status, json: async () => payload }; },
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } },
    dispatchEvent: event => events.push(event), crEvent: () => {},
  });
  vm.runInContext(code, context);
  return { api: context.api, events, calls };
}

test("voice API preserves application quota metadata through the real shell transport", async () => {
  const quota = { limit: 40, used: 40, reserved: 0, remaining: 0, resetAt: "2026-12-14T00:00:00.000Z", retryAfter: 3600, blocked: true };
  const f = fixture(429, { error: "Sesli görüşme sınırı doldu.", code: "voice_daily_limit", scope: "voice", retryable: false, retryAfter: 3600, resetAt: quota.resetAt, voiceQuota: quota });
  await assert.rejects(f.api("POST", "/api/admin/dot/live-token", { voiceSessionId: "fixture-session" }), error => {
    assert.equal(error.status, 429); assert.equal(error.code, "voice_daily_limit");
    assert.equal(error.scope, "voice"); assert.equal(error.retryable, false);
    assert.equal(error.retryAfter, 3600);
    assert.deepEqual(JSON.parse(JSON.stringify(error.voiceQuota)), quota);
    return true;
  });
  assert.equal(f.events.length, 0, "a quota error must not invalidate the login");
});

test("provider failure metadata is distinct from login and role rejection", async () => {
  const f = fixture(502, { error: "Sağlayıcı bağlantısı kurulamadı.", code: "provider_unavailable", scope: "provider", retryable: true });
  await assert.rejects(f.api("POST", "/api/admin/dot/voice", {}), error => error.scope === "provider" && error.retryable === true);
  assert.equal(f.events.length, 0);
  for (const status of [401, 403]) {
    const denied = fixture(status, { error: "Oturum yetkisi gerekli." });
    await assert.rejects(denied.api("POST", "/api/admin/dot/voice", {}));
    assert.equal(denied.events.length, 1); assert.equal(denied.events[0].type, "gm:admin-session");
    assert.equal(denied.events[0].detail, status);
  }
});

test("voice metadata copies only safe fields and never crosses into other API errors", async () => {
  const payload = { error: "Hata", code: "voice_daily_limit", scope: "voice", retryable: "yes", retryAfter: -1,
    resetAt: "invalid", token: "fixture-private", voiceQuota: { limit: 40, used: "40", reserved: -1, remaining: Infinity, resetAt: {}, blocked: "yes", token: "fixture-private" } };
  const f = fixture(429, payload);
  await assert.rejects(f.api("POST", "/api/dot/voice", {}), error => {
    assert.equal(error.token, undefined); assert.equal(error.retryable, undefined); assert.equal(error.retryAfter, undefined);
    assert.equal(error.resetAt, undefined);
    assert.deepEqual(JSON.parse(JSON.stringify(error.voiceQuota)), { limit: 40 }); return true;
  });
  await assert.rejects(f.api("POST", "/api/dot/chat", {}), error => error.code === undefined && error.voiceQuota === undefined);
});
