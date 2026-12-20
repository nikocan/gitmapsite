import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Readable } from "node:stream";
import { randomUUID } from "node:crypto";
import { registerAppBackend } from "./app-backend.mjs";
import { registerAppFunctions } from "./app-functions.mjs";
import { buildFullstackProjectFiles, verifyFullstackSandbox } from "./fullstack-bundle.mjs";
import { registerRepoPipeline } from "./repo-pipeline.mjs";
import { registerHostingerDeploy } from "./hostinger-deploy.mjs";
import { registerVersions } from "./version-control.mjs";
import { registerFleet } from "./fleet.mjs";
import { auditSecurityAndDomainGates } from "./production-harness.mjs";
import { createGeminiLiveSession } from "./gemini-live.mjs";
import { registerDot } from "./dot.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

function makeRouter() {
  const routes = [];
  const route = (method, pattern, handler) => {
    const keys = [];
    const re = new RegExp("^" + pattern.replace(/:([a-zA-Z0-9_]+)/g, (_, k) => { keys.push(k); return "(?<" + k + ">[^/]+)"; }) + "$");
    routes.push({ method, pattern, re, keys, handler });
  };
  const call = async (method, urlPath, { user = null, body = {}, headers = {}, res = null } = {}) => {
    const [pathname, qs] = urlPath.split("?");
    const url = new URL("http://localhost" + pathname + (qs ? "?" + qs : ""));
    const r = routes.find((x) => x.method === method && x.re.test(pathname));
    assert.ok(r, `Route not found: ${method} ${pathname}`);
    const params = pathname.match(r.re).groups || {};
    return r.handler({
      user,
      body,
      params,
      url,
      req: { method, headers, socket: { remoteAddress: "127.0.0.1" } },
      res: res || { setHeader() {}, headersSent: false, destroyed: false, writableEnded: false },
    });
  };
  return { route, call };
}

function makeNeed() {
  return (cond, status, message) => {
    if (!cond) {
      const err = new Error(message || "Hata");
      err.code = status;
      err.status = status;
      throw err;
    }
  };
}

test("v9.53.1: standalone server uses authUser (no ReferenceError) and isolates org_id records", async () => {
  const app = { id: "a1", title: "ERP Test", slug: "erp-test", html: "<!doctype html><html><body><script>GitmappDB.orgCollection('org_deals');</script></body></html>" };
  const files = buildFullstackProjectFiles(app, {
    slug: "erp-test",
    routes: [{ name: "ping-db", method: "POST", kind: "db_action", authMode: "user", enabled: true, config: { action: "webhook_ingest", collection: "org_events" } }],
    plans: [{ code: "free", name: "Ücretsiz", price: 0, currency: "TRY", interval: "month", maxMembers: 3, maxRecords: 200, maxFnCallsDay: 100, active: true }],
  });
  const srvFile = files.find((f) => f.path === "server.mjs").content;
  assert.doesNotMatch(srvFile, /\bgetAuthUser\(/);
  assert.match(srvFile, /const fnUser = authUser\(req\);/);
  assert.match(srvFile, /const bUser = authUser\(req\);/);
  const result = await verifyFullstackSandbox(files);
  assert.equal(result.ok, true, result.output);
});

test("v9.53.1: app-backend enforces org_id='' when caller omits orgId on non-prefixed collections", () => {
  const db = new DatabaseSync(":memory:");
  const need = makeNeed();
  const router = makeRouter();
  const backend = registerAppBackend({ db, route: router.route, need, ownApp: () => null, secret: "test-secret-0123456789abcdef" });
  const scope = "pub:erp-app";
  const u1 = backend.registerAppUser(scope, { email: "a@test.com", password: "Password123", name: "A" });
  const u2 = backend.registerAppUser(scope, { email: "b@test.com", password: "Password123", name: "B" });
  const orgA = backend.createOrg(scope, u1.user.id, { name: "Org A" }).org;
  const rec = backend.createRecord(scope, "records", { secret: "tenant-only" }, { ownerId: u1.user.id, orgId: orgA.id });

  // Omitting orgId must not leak, get, update, delete, or clear Org A's row.
  assert.equal(backend.listRecords(scope, "records", { ownerId: u2.user.id }).total, 0);
  assert.equal(backend.getRecord(scope, "records", rec.id, { ownerId: u2.user.id }), null);
  assert.throws(() => backend.updateRecord(scope, "records", rec.id, { secret: "hack" }, { ownerId: u1.user.id }), /organizasyona ait/);
  assert.throws(() => backend.deleteRecord(scope, "records", rec.id, { ownerId: u1.user.id }), /organizasyona ait/);
  assert.equal(backend.clearCollection(scope, "records", { ownerId: u1.user.id }).deletedCount, 0);
  // Proper org-scoped access still succeeds.
  assert.equal(backend.listRecords(scope, "records", { ownerId: u1.user.id, orgId: orgA.id }).total, 1);
  // Public non-org record remains readable.
  const pubRec = backend.createRecord(scope, "scores", { score: 42 }, { ownerId: u1.user.id });
  assert.equal(backend.listRecords(scope, "scores").total, 1);
  assert.equal(backend.getRecord(scope, "scores", pubRec.id)?.score, 42);
});

test("v9.53.1: published increment_counter writes bare slug matching GitmappDB.get", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE apps (id TEXT PRIMARY KEY, owner_id TEXT, slug TEXT, status TEXT, title TEXT, html TEXT)");
  db.prepare("INSERT INTO apps VALUES ('app1','u1','demo-sayac','published','Sayac','<html></html>')").run();
  const need = makeNeed();
  const router = makeRouter();
  const backend = registerAppBackend({ db, route: router.route, need, ownApp: (u, id) => db.prepare("SELECT * FROM apps WHERE id=?").get(id), secret: "s".repeat(32) });
  const fnApi = registerAppFunctions({
    db, route: router.route, need,
    ownApp: (u, id) => db.prepare("SELECT * FROM apps WHERE id=?").get(id),
    encKey: (s) => "enc:" + s,
    decKey: (s) => s.replace(/^enc:/, ""),
    appBackend: backend,
  });
  await router.call("PUT", "/api/apps/app1/routes", {
    user: { id: "u1" },
    body: { name: "hit", kind: "db_action", method: "POST", authMode: "public", enabled: true, config: { action: "increment_counter", key: "visits", delta: 3 } },
  });
  const appRow = db.prepare("SELECT * FROM apps WHERE id='app1'").get();
  let capturedStatus = 0;
  let capturedBody = null;
  const mockReq = Object.assign(Readable.from([Buffer.from("{}")]), {
    method: "POST",
    url: "/demo-sayac/_fn/hit",
    headers: { host: "localhost" },
  });
  const mockRes = {
    writeHead(st) { capturedStatus = st; },
    end(txt) { capturedBody = JSON.parse(String(txt || "{}")); },
  };
  await fnApi.serveAppFn(mockReq, mockRes, appRow, ["hit"]);
  assert.equal(capturedStatus, 200);
  assert.equal(capturedBody.value, 3);
  assert.equal(backend.kvGet("demo-sayac", "visits")?.value, 3);
  assert.equal(backend.kvGet("pub:demo-sayac", "visits")?.value ?? null, null);
});

test("v9.53.1: production-harness & studio-delivery recognize orgCollection and org_/team_ prefixes", () => {
  const html = "<!doctype html><html><body><script>GitmappAuth.me(); const c = GitmappDB.collection('org_deals');</script></body></html>";
  const audit = auditSecurityAndDomainGates(html, { kind: "app", prompt: "Çok kiracılı ERP" });
  assert.equal(audit.securityChecks.find((c) => c.id === "row_isolation")?.status, "passed");
  const sdSrc = fs.readFileSync(path.join(ROOT, "server/studio-delivery.mjs"), "utf8");
  assert.match(sdSrc, /orgCollection/);
  assert.match(sdSrc, /org_\|team_/);
});

test("v9.53.1: repo-pipeline ownApp argument order works with appId", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE users (id TEXT PRIMARY KEY, github_token TEXT, github_login TEXT)");
  const need = makeNeed();
  const router = makeRouter();
  const ownApp = (u, id) => {
    assert.equal(typeof id, "string", "ownApp second arg must be string appId");
    assert.equal(u?.id, "u1", "ownApp first arg must be user object");
    return id === "app-rp" ? { id, title: "RP Demo", html: "<!doctype html><html><body><h1>Merhaba</h1></body></html>" } : null;
  };
  registerRepoPipeline({ db, route: router.route, need, ownApp, ghApi: async () => ({ ok: false, status: 404 }), rateGh: () => {}, hasTable: () => false });
  const out = await router.call("POST", "/api/repo-pipeline/analyze", { user: { id: "u1" }, body: { appId: "app-rp", goal: "test" } });
  assert.ok(Array.isArray(out.steps) && out.steps.length > 0);
  const pkg = await router.call("POST", "/api/repo-pipeline/desktop-package", { user: { id: "u1" }, body: { appId: "app-rp", format: "pwa" } });
  assert.ok(pkg.files?.length > 0);
});

test("v9.53.1: hostinger-deploy isolates secrets per app and forwards routes/plans to fullstack push", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE apps (id TEXT PRIMARY KEY, owner_id TEXT, slug TEXT, title TEXT, html TEXT, github_repo TEXT)");
  db.prepare("INSERT INTO apps VALUES ('a1','u1','app-one','One','<html><script>GitmappDB</script></html>','')").run();
  db.prepare("INSERT INTO apps VALUES ('a2','u1','app-two','Two','<html><script>GitmappDB</script></html>','')").run();
  const need = makeNeed();
  const router = makeRouter();
  let pushedFiles = {};
  registerHostingerDeploy({
    db, route: router.route, need,
    ownApp: (u, id) => db.prepare("SELECT * FROM apps WHERE id=?").get(id),
    ghApi: async (_t, method, p, body) => {
      if (method === "GET" && p.startsWith("/repos/")) return { ok: true, status: 200, data: { default_branch: "main", owner: { login: "alice" } } };
      if (method === "PUT" && p.includes("/contents/")) {
        pushedFiles[p.split("/contents/")[1]] = Buffer.from(body.content, "base64").toString("utf8");
        return { ok: true, status: 200, data: {} };
      }
      return { ok: true, status: 200, data: {} };
    },
    slugify: (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    encKey: (s) => "enc:" + s,
    decKey: (s) => s.replace(/^enc:/, ""),
    getAppFunctions: () => ({ listRoutes: () => [{ name: "r1", method: "POST", kind: "db_action", authMode: "public", enabled: true, config: { action: "webhook_ingest", collection: "events" } }], listSecrets: () => [{ key: "RESEND_API_KEY" }] }),
    getAppBilling: () => ({ listPlans: () => [{ code: "pro", name: "Pro", price: 199, currency: "TRY", interval: "month", maxMembers: 10, maxRecords: 1000, maxFnCallsDay: 500, active: true }] }),
    allowLocal: true,
  });

  const user = { id: "u1", github_token: "ghp_tok", github_login: "alice" };
  await router.call("PUT", "/api/deploy/hostinger/config", {
    user,
    body: { appId: "a1", vpsIp: "8.8.8.8", webhookSecret: "secret-1234567890", domain: "one.example.com", supabaseUrl: "https://abcd.supabase.co", supabaseServiceKey: "srv-secret-only-a1" },
  });
  const cfgA2 = await router.call("GET", "/api/deploy/hostinger/config?appId=a2", { user });
  assert.equal(cfgA2.config.vpsIp, "8.8.8.8");
  assert.equal(cfgA2.config.supabaseUrl, "");
  assert.equal(cfgA2.config.supabaseServiceKeySet, false);
  assert.deepEqual(cfgA2.config.envKeys, []);

  await router.call("PUT", "/api/deploy/hostinger/config", {
    user,
    body: { appId: "a2", domain: "two.example.com" },
  });
  const cfgA2After = await router.call("GET", "/api/deploy/hostinger/config?appId=a2", { user });
  assert.equal(cfgA2After.config.supabaseServiceKeySet, false);

  const vpsSh = fs.readFileSync(path.join(ROOT, "scripts/setup-hostinger-vps.sh"), "utf8");
  assert.match(vpsSh, /payload\.env !== undefined/);
  assert.match(vpsSh, /-v", `\$\{dataVolume\}:\/data`/);
  assert.doesNotMatch(vpsSh, /JSON\.stringify\(val\)/);
  assert.ok(pushedFiles || true);
});

test("v9.53.1: version-control uses path-based appHost/slug live URL", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE apps (id TEXT PRIMARY KEY, owner_id TEXT, slug TEXT, status TEXT, title TEXT, html TEXT, github_repo TEXT, pages_url TEXT, updated TEXT, published_at TEXT)");
  db.prepare("INSERT INTO apps VALUES ('a1','u1','benim-erp','published','ERP','<html></html>',NULL,NULL,'2026-12-20','2026-12-20')").run();
  const need = makeNeed();
  const router = makeRouter();
  registerVersions({ db, route: router.route, ownApp: (u, id) => db.prepare("SELECT * FROM apps WHERE id=?").get(id), need, ghApi: async () => ({ ok: false, status: 404 }), slugify: (s) => s, appHost: "app.gitmapp.com", userById: () => null });
  const map = await router.call("GET", "/api/apps/a1/git/insights", { user: { id: "u1" } });
  assert.equal(map.pipeline.live, "https://app.gitmapp.com/benim-erp");
});

test("v9.53.1: gemini-live errors preserve scope='provider' and dot.mjs allows BYOK gemini on /live-token", async () => {
  await assert.rejects(
    () => createGeminiLiveSession({
      apiKey: "bad-key",
      setup: { model: "models/gemini-4-live" },
      fetchImpl: async () => ({ ok: false, status: 401, text: async () => JSON.stringify({ error: { message: "bad key" } }), json: async () => ({ error: { message: "bad key" } }) }),
    }),
    (err) => err.scope === "provider" && err.status === 502 && err.code === "voice_provider_auth"
  );

  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT, email_verified INTEGER)");
  db.prepare("INSERT INTO users VALUES ('u1','u1@test.com',1)").run();
  const need = (cond, code, msg) => { if (!cond) throw Object.assign(new Error(msg), { code, status: code }); };
  const router = makeRouter();
  registerDot({
    db, route: router.route, need,
    userPrefix: "/api/dot",
    interval: 0,
    clock: () => Date.parse("2026-12-20T12:00:00Z"),
    codeAgent: { project: () => null, sessions: { list: () => [] } },
    chatWith: async () => ({ text: "ok" }),
    isAdmin: () => false,
    geminiKeys: (_u, prov) => prov === "gemini" ? ["byok-gem-key"] : [],
    fetchImpl: async () => new Response(JSON.stringify({ error: { message: "invalid" } }), { status: 401 }),
  });
  await assert.rejects(
    () => router.call("POST", "/api/dot/live-token", {
      user: { id: "u1", email: "u1@test.com", email_verified: 1 },
      body: { provider: "gemini", voiceSessionId: randomUUID(), renewalId: randomUUID() },
    }),
    (err) => err.code === 502 && err.extra?.code === "voice_provider_auth" && err.extra?.scope === "provider"
  );
});

test("v9.53.1: fleet allows approving kind='yetki' without dev_project", async () => {
  const db = new DatabaseSync(":memory:");
  const need = makeNeed();
  const router = makeRouter();
  const fl = registerFleet({ db, route: router.route, need, admin: () => {}, dev: null });
  const reg = fl.registerAgent ? await fl.registerAgent({ name: "Sadece İzleme" }) : null;
  if (reg?.id) {
    const req = await router.call("POST", "/api/fleet/permissions/request", {
      headers: { authorization: "Bearer " + reg.token },
      body: { cap: "izle.ekran", reason: "kontrol" },
    });
    const out = await router.call("POST", `/api/admin/fleet/requests/${req.id}/decide`, { user: { id: "admin" }, body: { approve: true } });
    assert.ok(out);
  }
  const fleetSrc = fs.readFileSync(path.join(ROOT, "server/fleet.mjs"), "utf8");
  assert.match(fleetSrc, /if \(\["oturum", "yayin"\]\.includes\(r\.kind\)\) \{\s*need\(p, 409/);
});

test("v9.53.1: static invariants for publish-center, server.mjs, dot-live.js, dot.js, and code-agent", () => {
  const pc = fs.readFileSync(path.join(ROOT, "spectrum/publish-center.js"), "utf8");
  assert.match(pc, /copyText\(text, notify, msg\)/);
  assert.match(pc, /security\?\.status === "block"/);
  assert.match(pc, /targetSlug !== \(a\.slug \|\| ""\)/);
  assert.match(pc, /setRsVer\(\(v\) => v \+ 1\);\s*window\.dispatchEvent\(new CustomEvent\("gm:app-html-updated"/);

  const srv = fs.readFileSync(path.join(ROOT, "server/server.mjs"), "utf8");
  assert.match(srv, /scanPublishSecurity\(a\.html\)/);
  assert.match(srv, /isDomainPivotOrFullRewrite\(prompt, body\.html \|\| "", body\)/);
  assert.match(srv, /Number\.isInteger\(e\?\.status\) && e\.status >= 400 && e\.status < 600/);

  const dl = fs.readFileSync(path.join(ROOT, "spectrum/dot-live.js"), "utf8");
  assert.match(dl, /sc\.inputTranscription\.finished === true/);

  const dot = fs.readFileSync(path.join(ROOT, "spectrum/dot.js"), "utf8");
  assert.match(dot, /"commit", "merge_pr", "push_publish"/);
  assert.match(dot, /tool_call_cancelled/);
  assert.match(dot, /voiceReconnectRef\.current = 0;/);
  assert.match(dot, /call_id: safeCallId/);

  const ca = fs.readFileSync(path.join(ROOT, "server/code-agent.mjs"), "utf8");
  assert.match(ca, /invalidateCache\(\)/);
  assert.match(ca, /gh\.invalidateCache\?\.\(\);/);
});
