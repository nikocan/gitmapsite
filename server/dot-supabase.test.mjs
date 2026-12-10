import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { registerDotSupabase } from "./dot-supabase.mjs";

const projectRef = "abcdefghijklmnopqrst";
const otherRef = "zyxwvutsrqponmlkjihg";
const projectPath = "/api/dot/supabase/projects/:ref/publishable";

function setup(t, { configured = true } = {}) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec("CREATE TABLE users (id TEXT PRIMARY KEY, session_version INTEGER DEFAULT 0); INSERT INTO users(id) VALUES ('a'),('b')");
  const routes = new Map(), requests = [];
  let now = 1000000, rejectConsent = false;
  registerDotSupabase({
    db, route: (method, path, handler) => routes.set(method + " " + path, handler),
    need: (condition, status, message) => { if (!condition) throw Object.assign(new Error(message), { status }); },
    encKey: value => Buffer.from(value).toString("base64"),
    decKey: value => Buffer.from(value, "base64").toString(),
    clientId: configured ? "test-client" : "", clientSecret: "test-secret", site: "https://gitmapp.test", api: "https://api.gitmapp.test",
    clock: () => now,
    fetcher: async (url, options) => {
      const path = new URL(url).pathname;
      requests.push({ url, path, options });
      if (path === "/v1/oauth/token") {
        const isRefresh = options.body.get("grant_type") === "refresh_token";
        if (isRefresh && rejectConsent) return Response.json({}, { status: 400 });
        return Response.json({ access_token: isRefresh ? "new-access" : "old-access", refresh_token: "renewable", expires_in: 3600 });
      }
      const bearer = options.headers.Authorization;
      assert.match(bearer, /^Bearer (?:old|new)-access$/);
      if (path === "/v1/projects") return Response.json([{ id: projectRef, name: "Test project", status: "ACTIVE_HEALTHY" }, { id: "malformed" }]);
      if (path.includes(otherRef)) return Response.json({}, { status: 403 });
      return Response.json([{ type: "secret", api_key: "sb_secret_example" }, { type: "publishable", api_key: "sb_publishable_example" }]);
    }
  });
  const run = async (method, path, { user = { id: "a", session_version: 0 }, ...rest } = {}) => routes.get(method + " " + path)({ user, ...rest });
  const authorize = async () => new URL((await run("POST", "/api/dot/supabase/authorize")).url);
  async function callback(provider, code = "consent") {
    let redirect;
    const url = new URL("https://api.gitmapp.test/api/dot/supabase/callback");
    url.search = new URLSearchParams({ state: provider.searchParams.get("state"), code });
    await run("GET", "/api/dot/supabase/callback", {
      user: null, url,
      res: { writeHead: (status, headers) => { assert.equal(status, 302); redirect = headers.Location; }, end() {} }
    });
    return redirect;
  }
  return { run, authorize, callback, requests, advance: () => { now += 3600000; }, revoke: () => { rejectConsent = true; } };
}

test("Dot Supabase uses single-use PKCE consent and isolates credentials by Gitmapp account", async t => {
  const { run, authorize, callback, requests } = setup(t);
  await assert.rejects(run("GET", "/api/dot/supabase/projects", { user: null }), { status: 401 });
  await assert.rejects(run("POST", "/api/dot/supabase/authorize", { user: null }), { status: 401 });
  const stale = await authorize(), latest = await authorize();
  assert.equal(latest.searchParams.get("code_challenge_method"), "S256");
  assert.equal(latest.searchParams.get("redirect_uri"), "https://api.gitmapp.test/api/dot/supabase/callback");
  assert.match(await callback(stale), /supabase=error$/);
  assert.match(await callback(latest), /supabase=ok$/);
  assert.match(await callback(latest), /supabase=error$/);
  assert.equal(requests.filter(request => request.path === "/v1/oauth/token").length, 1);
  assert.equal(requests[0].options.body.get("code_verifier").length, 43);
  assert.deepEqual(await run("GET", "/api/dot/supabase"), { configured: true, connected: true });
  await assert.rejects(run("GET", "/api/dot/supabase/projects", { user: { id: "b" } }), { status: 412 });
  assert.deepEqual((await run("GET", "/api/dot/supabase/projects")).projects, [{ ref: projectRef, name: "Test project", status: "ACTIVE_HEALTHY" }]);
});

test("Dot Supabase refreshes an expiring credential once and returns only publishable keys", async t => {
  const { run, authorize, callback, requests, advance, revoke } = setup(t);
  await callback(await authorize());
  advance();
  const [projects, settings] = await Promise.all([
    run("GET", "/api/dot/supabase/projects"),
    run("GET", projectPath, { params: { ref: projectRef } })
  ]);
  assert.equal(projects.projects.length, 1);
  assert.deepEqual(settings, { url: "https://" + projectRef + ".supabase.co", key: "sb_publishable_example" });
  assert.equal(requests.filter(r => r.options.body?.get("grant_type") === "refresh_token").length, 1);
  assert.equal(requests.find(r => r.path.includes("/api-keys")).url.split("?")[1], "reveal=false");
  await assert.rejects(run("GET", projectPath, { params: { ref: otherRef } }), { status: 403 });
  await assert.rejects(run("GET", projectPath, { params: { ref: "../secret" } }), { status: 400 });
  advance();
  revoke();
  await assert.rejects(run("GET", "/api/dot/supabase/projects"), { status: 412 });
  await run("DELETE", "/api/dot/supabase");
  assert.equal((await run("GET", "/api/dot/supabase")).connected, false);
});

test("Dot Supabase exposes missing configuration without a fake connection", async t => {
  const { run } = setup(t, { configured: false });
  assert.deepEqual(await run("GET", "/api/dot/supabase"), { configured: false, connected: false });
  await assert.rejects(run("POST", "/api/dot/supabase/authorize"), { status: 503 });
});
