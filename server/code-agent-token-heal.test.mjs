import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { registerCodeAgent } from "./code-agent.mjs";

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

function setup({ users, projectToken, envToken } = {}) {
  const db = new DatabaseSync(":memory:"), routes = new Map(), calls = [];
  db.exec("CREATE TABLE users(id TEXT PRIMARY KEY, github_token TEXT, admin INTEGER)");
  for (const u of users) db.prepare("INSERT INTO users VALUES(?,?,?)").run(u.id, u.github_token ?? null, u.admin ? 1 : 0);
  const byId = (id) => { const u = db.prepare("SELECT * FROM users WHERE id=?").get(id); return u ? { ...u, admin: !!u.admin } : null; };
  const good = new Set(["iyi-anahtar"]);
  const prev = process.env.GITHUB_TOKEN;
  if (envToken) process.env.GITHUB_TOKEN = envToken; else delete process.env.GITHUB_TOKEN;
  registerCodeAgent({
    db, route: (m, p, fn) => routes.set(m + " " + p, fn),
    need: (ok, status, message) => { if (!ok) throw Object.assign(new Error(message), { status }); },
    isAdmin: (u) => !!u?.admin, rid: () => crypto.randomUUID(), encKey: (x) => x, decKey: (x) => x, userById: byId, pollMs: 0,
    fetchImpl: async (url, opts) => {
      const tok = String(opts.headers.Authorization).replace("Bearer ", "");
      calls.push(tok);
      if (!good.has(tok)) return json({ message: "Bad credentials" }, 401);
      if (/\/repos\/[^/]+\/[^/]+$/.test(new URL(url).pathname)) return json({ private: true, permissions: { push: true }, default_branch: "main" });
      return json({ workflows: [] });
    },
  });
  const user = { id: "owner", admin: true };
  const call = (m, p, args = {}) => routes.get(m + " " + p)({ user, req: { headers: {} }, params: {}, body: {}, url: new URL("http://t/"), ...args });
  const made = call("POST", "/api/agent/projects", { body: { repo: "nikocan/eczab2b" } });
  if (projectToken) call("PATCH", "/api/agent/projects/:id", { params: { id: made.project.id }, body: { token: projectToken } });
  return { call, id: made.project.id, calls, restore: () => { if (prev === undefined) delete process.env.GITHUB_TOKEN; else process.env.GITHUB_TOKEN = prev; db.close(); } };
}

test("süresi dolmuş proje anahtarı varken başka yöneticinin çalışan anahtarına geçer", async () => {
  const s = setup({ projectToken: "eski-anahtar", users: [{ id: "owner", github_token: "geri-alinmis", admin: true }, { id: "diger", github_token: "iyi-anahtar", admin: true }, { id: "uye", github_token: "uye-anahtari" }] });
  const res = await s.call("GET", "/api/agent/projects/:id/connect", { params: { id: s.id } });
  assert.equal(res.items[0].status, "ok");
  assert.match(res.items[0].msg, /yönetici anahtarıyla/);
  assert.ok(!s.calls.includes("uye-anahtari"), "yönetici olmayan kullanıcının anahtarı denenmez");
  assert.ok(!JSON.stringify(res).includes("iyi-anahtar"), "anahtar yanıta yazılmaz");
  s.restore();
});

test("sunucu GITHUB_TOKEN son çaredir; hiçbiri çalışmazsa denenenleri anahtarsız anlatır", async () => {
  const a = setup({ users: [{ id: "owner", github_token: "geri-alinmis", admin: true }], envToken: "iyi-anahtar" });
  const ok = await a.call("GET", "/api/agent/projects/:id/connect", { params: { id: a.id } });
  assert.match(ok.items[0].msg, /sunucu anahtarıyla/); a.restore();
  const b = setup({ users: [{ id: "owner", github_token: "geri-alinmis", admin: true }] });
  const bad = await b.call("GET", "/api/agent/projects/:id/connect", { params: { id: b.id } });
  assert.equal(bad.items[0].status, "error");
  assert.match(bad.items[0].msg, /sahip: 401/);
  assert.ok(!bad.items[0].msg.includes("geri-alinmis")); b.restore();
});
