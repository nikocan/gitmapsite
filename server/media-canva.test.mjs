import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { registerMediaCanva } from "./media-canva.mjs";

function makeRouter() {
  const routes = [];
  const route = (m, path, fn) => routes.push({ m, path, fn });
  const find = (m, path) => routes.find((r) => r.m === m && r.path === path)?.fn;
  const need = (ok, code, msg) => {
    if (!ok) {
      const e = new Error(msg);
      e.code = code;
      throw e;
    }
  };
  class HttpErr extends Error {
    constructor(code, message) { super(message); this.code = code; }
  }
  return { route, find, need, HttpErr };
}

test("media-canva.mjs: Higgsfield 410, /api/media/fetch allowlist 403, Canva PKCE disabled redirect and exported maps", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE users(id TEXT PRIMARY KEY, session_version INTEGER); CREATE TABLE user_keys(user_id TEXT, provider TEXT, enc TEXT, last4 TEXT, created TEXT DEFAULT(datetime('now')), PRIMARY KEY(user_id,provider));");
  const { route, find, need, HttpErr } = makeRouter();
  let redirectTarget = "";
  const mc = registerMediaCanva({
    q: (sql) => db.prepare(sql),
    route, need, HttpErr,
    rid: () => "nonce123",
    encKey: (s) => s,
    decKey: (s) => s,
    verify: () => null,
    authBack: (_res, dest) => { redirectTarget = dest; return null; },
    CFG: { site: "https://gitmapp.com", api: "https://api.gitmapp.com", canva: { id: "", secret: "" } },
    E: {},
  });

  assert.throws(() => find("PUT", "/api/connect/higgsfield")({ user: { id: "u1" } }), (e) => e.code === 410);
  await assert.rejects(() => find("POST", "/api/media/fetch")({ user: { id: "u1" }, body: { url: "https://evil.test/x.png" } }), (e) => e.code === 403);
  find("GET", "/api/auth/canva/start")({ url: new URL("http://x/api/auth/canva/start"), res: {} });
  assert.equal(redirectTarget, "baglanti-kapali?p=canva");
  assert.equal(typeof mc.rememberMedia, "function");
  assert.ok(mc.CANVA_PKCE instanceof Map, "CANVA_PKCE map must be exported");
  assert.ok(mc.CANVA_REFRESH instanceof Map, "CANVA_REFRESH map must be exported");
});
