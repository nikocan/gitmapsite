import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createTaskRegistry } from "./background-tasks.mjs";
import { registerCreatorStudio } from "./creator-studio.mjs";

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

test("creator-studio.mjs: safeHook SSRF guards and post CRUD via bgTasks", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT); INSERT INTO users VALUES('u1', 'u1@test.local'); CREATE TABLE user_keys(user_id TEXT, provider TEXT, enc TEXT, last4 TEXT, created TEXT DEFAULT(datetime('now')), PRIMARY KEY(user_id,provider));");
  const { route, find, need, HttpErr } = makeRouter();
  const reg = createTaskRegistry();
  const cs = registerCreatorStudio({
    db, q: (sql) => db.prepare(sql), route, need, HttpErr,
    str: (v) => String(v || ""), rid: () => "p1",
    sign: () => "tok", verify: () => null,
    encKey: (s) => s, decKey: (s) => s,
    CFG: { site: "https://gitmapp.com", api: "https://api.gitmapp.com" },
    E: { CREATOR_TICK_MS: "60000" },
    resolveRoute: async () => ({}), chatWith: async () => ({}), charge: () => 0,
    imageMedia: { ownedAsset: () => null }, keyLast4: () => null, mailTo: () => {}, bgTasks: reg,
  });
  reg.closeAll();

  await assert.rejects(() => cs.safeHook("http://example.com/hook"), /https/);
  await assert.rejects(() => cs.safeHook("https://user:pass@example.com/hook"), /kullanıcı/);
  await assert.rejects(() => cs.safeHook("https://127.0.0.1/hook"), /iç ağ/);
  await assert.rejects(() => cs.safeHook("https://169.254.169.254/latest/meta-data"), /iç ağ/);

  const created = find("POST", "/api/creator/posts")({
    user: { id: "u1" },
    body: { title: "İlk gönderi", platforms: ["instagram"], caption: "Merhaba" },
  });
  assert.equal(created.post.id, "p1");
  assert.equal(created.post.status, "taslak");
  const list = find("GET", "/api/creator/posts")({ user: { id: "u1" } });
  assert.equal(list.posts.length, 1);
  find("DELETE", "/api/creator/posts/:id")({ user: { id: "u1" }, params: { id: "p1" } });
  assert.equal(find("GET", "/api/creator/posts")({ user: { id: "u1" } }).posts.length, 0);
});
