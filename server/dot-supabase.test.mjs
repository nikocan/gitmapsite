import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import {
  extractSupabaseRef,
  validateSupabaseSql,
  convertSqliteSchemaToPostgres,
  buildRlsAuditQuery,
  analyzeRlsAuditRows,
  buildEdgeFunctionDeployPayload,
  SUPABASE_EDGE_TEMPLATES,
  registerDotSupabase,
} from "./dot-supabase.mjs";

const projectRef = "abcdefghijklmnopqrst";
const otherRef = "zyxwvutsrqponmlkjihg";
const projectPath = "/api/dot/supabase/projects/:ref/publishable";

function setup(t, { configured = true, customFetcher = null, ownApp = null, getProjectWorkspace = null } = {}) {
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
    ownApp, getProjectWorkspace,
    clock: () => now,
    fetcher: async (url, options) => {
      const path = new URL(url).pathname;
      requests.push({ url, path, options });
      if (customFetcher) {
        const res = await customFetcher(url, path, options);
        if (res) return res;
      }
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
  return { db, run, authorize, callback, requests, advance: () => { now += 3600000; }, revoke: () => { rejectConsent = true; } };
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

test("Supabase saf yardımcıları: ref çıkarımı, SQL güvenliği, SQLite→PG, RLS analizi ve Edge FormData", () => {
  assert.equal(extractSupabaseRef(`https://${projectRef}.supabase.co`), projectRef);
  assert.equal(extractSupabaseRef(`https://${projectRef}.supabase.in/rest/v1`), projectRef);
  assert.equal(extractSupabaseRef("https://evil.example.com"), "");

  assert.throws(() => validateSupabaseSql("DROP DATABASE postgres;"));
  assert.throws(() => validateSupabaseSql("DROP SCHEMA public CASCADE;"));
  assert.throws(() => validateSupabaseSql("TRUNCATE TABLE auth.users;"));
  const warnRes = validateSupabaseSql("DROP TABLE old_temp;");
  assert.equal(warnRes.warnings.length, 1);

  const pg = convertSqliteSchemaToPostgres(
    "CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT DEFAULT (datetime('now')));",
    { enableRls: true }
  );
  assert.match(pg, /GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY/);
  assert.match(pg, /DEFAULT now\(\)/);
  assert.match(pg, /ALTER TABLE public\."orders" ENABLE ROW LEVEL SECURITY;/);

  assert.match(buildRlsAuditQuery(), /^SELECT\b/i);
  const audit = analyzeRlsAuditRows([
    { table_name: "customers", rls_enabled: false, policies: [] },
    { table_name: "logs", rls_enabled: true, policies: [] },
    { table_name: "orders", rls_enabled: true, policies: [{ name: "own_orders", cmd: "SELECT" }] },
  ]);
  assert.deepEqual(audit.summary, { total: 3, ok: 1, warn: 1, critical: 1, allProtected: false });
  assert.equal(audit.fixSql, 'ALTER TABLE public."customers" ENABLE ROW LEVEL SECURITY;');

  const fd = buildEdgeFunctionDeployPayload({ slug: "whatsapp-webhook", code: SUPABASE_EDGE_TEMPLATES["whatsapp-webhook"].code, verifyJwt: false });
  assert.equal(JSON.parse(fd.get("metadata")).name, "whatsapp-webhook");
  assert.equal(JSON.parse(fd.get("metadata")).verify_jwt, false);
  assert.ok(fd.get("file") instanceof Blob);
});

test("PAT (sbp_...) bağlantısı OAuth kapalıyken çalışır ve düz metin token sızdırmaz", async t => {
  const pat = "sbp_1234567890abcdefghijklmnop";
  const { run } = setup(t, {
    configured: false,
    customFetcher: async (_url, path, options) => {
      if (path === "/v1/projects") {
        assert.equal(options.headers.Authorization, "Bearer " + pat);
        return Response.json([{ ref: projectRef, name: "Prod B2B", status: "ACTIVE_HEALTHY" }]);
      }
      return null;
    },
  });

  await assert.rejects(run("POST", "/api/dot/supabase/token", { body: { token: "bad_token" } }), { status: 400 });
  const conn = await run("POST", "/api/dot/supabase/token", { body: { token: pat } });
  assert.equal(conn.ok, true);
  assert.equal(conn.authMode, "pat");
  assert.equal(conn.projectsCount, 1);
  assert.ok(!JSON.stringify(conn).includes(pat));

  const status = await run("GET", "/api/dot/supabase/status");
  assert.equal(status.connected, true);
  assert.equal(status.authMode, "pat");
  assert.ok(!JSON.stringify(status).includes(pat));
  assert.match(status.tokenHint, /^sbp_••••mnop$/);

  const projects = await run("GET", "/api/dot/supabase/projects");
  assert.equal(projects.projects[0].ref, projectRef);
});

test("RLS denetimi açıkları bulur; migrasyon confirm:true, yıkıcı SQL 409 ve çalışma alanı dönüşümü uygular", async t => {
  const pat = "sbp_mig_token_1234567890abcdef";
  const executedQueries = [];
  const { db, run } = setup(t, {
    configured: false,
    ownApp: (_u, id) => ({ id, title: "B2B ERP" }),
    getProjectWorkspace: () => ({
      listFilesWithContent: () => [
        { path: "db/001_erp.sql", content: "CREATE TABLE IF NOT EXISTS invoices (id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT DEFAULT (datetime('now')));" },
      ],
    }),
    customFetcher: async (_url, path, options) => {
      if (path === "/v1/projects") return Response.json([{ ref: projectRef, name: "B2B", status: "ACTIVE_HEALTHY" }]);
      if (path === `/v1/projects/${projectRef}/database/query`) {
        const body = JSON.parse(options.body);
        executedQueries.push(body.query);
        if (/pg_class/.test(body.query)) {
          return Response.json([{ table_name: "invoices", rls_enabled: false, policies: [] }]);
        }
        return Response.json([]);
      }
      return null;
    },
  });

  await run("POST", "/api/dot/supabase/token", { body: { token: pat } });

  const rls = await run("POST", "/api/dot/supabase/projects/:ref/rls-audit", { params: { ref: projectRef } });
  assert.equal(rls.summary.critical, 1);
  assert.equal(rls.fixSql, 'ALTER TABLE public."invoices" ENABLE ROW LEVEL SECURITY;');

  await assert.rejects(
    run("POST", "/api/dot/supabase/projects/:ref/migrate", { params: { ref: projectRef }, body: { sql: "CREATE TABLE t(id int);" } }),
    { status: 400 }
  );
  await assert.rejects(
    run("POST", "/api/dot/supabase/projects/:ref/migrate", { params: { ref: projectRef }, body: { sql: "DROP TABLE t;", confirm: true } }),
    { status: 409 }
  );

  const mig = await run("POST", "/api/dot/supabase/projects/:ref/migrate", {
    params: { ref: projectRef },
    body: { appId: "app_erp", enableRls: true, confirm: true },
  });
  assert.equal(mig.ok, true);
  assert.equal(mig.applied[0].name, "db/001_erp.sql");
  const lastSql = executedQueries[executedQueries.length - 1];
  assert.match(lastSql, /gitmapp_migrations/);
  assert.match(lastSql, /GENERATED BY DEFAULT AS IDENTITY/);
  assert.match(lastSql, /ENABLE ROW LEVEL SECURITY/);

  const audits = db.prepare("SELECT action, status FROM dot_supabase_audit WHERE project_ref=?").all(projectRef);
  assert.equal(audits.length, 2);
});

test("Edge Function dağıtımı confirm:true ister ve FormData ile deploy uç noktasına gönderir", async t => {
  const pat = "sbp_edge_token_1234567890abcdef";
  let capturedForm = null;
  let capturedUrl = "";
  const { run } = setup(t, {
    configured: false,
    customFetcher: async (url, path, options) => {
      if (path === "/v1/projects") return Response.json([{ ref: projectRef, name: "B2B", status: "ACTIVE_HEALTHY" }]);
      if (path === `/v1/projects/${projectRef}/functions/deploy`) {
        capturedUrl = url;
        capturedForm = options.body;
        return Response.json({ slug: "telegram-webhook", status: "ACTIVE", version: 1 });
      }
      return null;
    },
  });

  await run("POST", "/api/dot/supabase/token", { body: { token: pat } });
  await assert.rejects(
    run("POST", "/api/dot/supabase/projects/:ref/functions/deploy", { params: { ref: projectRef }, body: { templateId: "telegram-webhook" } }),
    { status: 400 }
  );

  const dep = await run("POST", "/api/dot/supabase/projects/:ref/functions/deploy", {
    params: { ref: projectRef },
    body: { templateId: "telegram-webhook", confirm: true },
  });
  assert.equal(dep.ok, true);
  assert.equal(dep.invokeUrl, `https://${projectRef}.supabase.co/functions/v1/telegram-webhook`);
  assert.match(capturedUrl, /\?slug=telegram-webhook$/);
  assert.ok(capturedForm instanceof FormData);
  assert.equal(JSON.parse(capturedForm.get("metadata")).verify_jwt, false);
});

test("Supabase secrets: GET yalnız adları döner, POST confirm:true ister ve audit tablosuna değer yazmaz", async t => {
  const pat = "sbp_sec_token_1234567890abcdef";
  const secretVal = "VERY_SECRET_VALUE_987654321";
  const { db, run } = setup(t, {
    configured: false,
    customFetcher: async (_url, path, options) => {
      if (path === "/v1/projects") return Response.json([{ ref: projectRef, name: "B2B", status: "ACTIVE_HEALTHY" }]);
      if (path === `/v1/projects/${projectRef}/secrets` && options.method === "GET") {
        return Response.json([{ name: "WHATSAPP_APP_SECRET", value: "LEAK_SHOULD_BE_STRIPPED" }]);
      }
      if (path === `/v1/projects/${projectRef}/secrets` && options.method === "POST") {
        return new Response(null, { status: 201 });
      }
      return null;
    },
  });

  await run("POST", "/api/dot/supabase/token", { body: { token: pat } });

  const listed = await run("GET", "/api/dot/supabase/projects/:ref/secrets", { params: { ref: projectRef } });
  assert.deepEqual(listed.secrets, [{ name: "WHATSAPP_APP_SECRET" }]);
  assert.ok(!JSON.stringify(listed).includes("LEAK_SHOULD_BE_STRIPPED"));

  await assert.rejects(
    run("POST", "/api/dot/supabase/projects/:ref/secrets", { params: { ref: projectRef }, body: { secrets: [{ name: "MY_KEY", value: secretVal }] } }),
    { status: 400 }
  );

  const saved = await run("POST", "/api/dot/supabase/projects/:ref/secrets", {
    params: { ref: projectRef },
    body: { secrets: [{ name: "MY_KEY", value: secretVal }], confirm: true },
  });
  assert.deepEqual(saved.updatedNames, ["MY_KEY"]);
  const auditDump = JSON.stringify(db.prepare("SELECT * FROM dot_supabase_audit").all());
  assert.ok(!auditDump.includes(secretVal));
  assert.match(auditDump, /MY_KEY/);
});
