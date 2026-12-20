import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { createTaskRegistry } from "./background-tasks.mjs";
import { registerBillingCosts } from "./billing-costs.mjs";
import { registerMediaCanva } from "./media-canva.mjs";
import { registerCreatorStudio } from "./creator-studio.mjs";
import { parseGh, isPublicImportHost, registerGithubImport } from "./github-import.mjs";
import * as mobileApp from "./personal-agent-mobile-app.mjs";
import * as mobileHtml from "./personal-agent-mobile-html.mjs";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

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

test("background-tasks.mjs: overlap skip, error isolation, status snapshot, registerStop and closeAll", async () => {
  const reg = createTaskRegistry();
  let calls = 0;
  let release;
  const blocker = new Promise((r) => { release = r; });

  reg.schedule({
    name: "slow",
    intervalMs: 15,
    fn: async () => {
      calls++;
      await blocker;
    },
  });
  let errCount = 0;
  reg.schedule({
    name: "boom",
    intervalMs: 15,
    fn: async () => { throw new Error("patladı"); },
    onError: () => { errCount++; },
  });
  let stopped = 0;
  const stopExt = reg.registerStop("ext", () => { stopped++; });

  await new Promise((r) => setTimeout(r, 55));
  const snap = reg.status();
  const slow = snap.find((x) => x.name === "slow");
  const boom = snap.find((x) => x.name === "boom");
  assert.equal(calls, 1, "slow task must not overlap");
  assert.ok(slow.skipped >= 1, "overlapping ticks must increment skipped");
  assert.ok(boom.errors >= 1 && errCount >= 1, "errors must be isolated and counted");
  assert.match(boom.lastError, /patladı/);

  release();
  stopExt();
  stopExt(); // idempotent
  assert.equal(stopped, 1);

  reg.closeAll();
  reg.closeAll(); // idempotent
  const after = reg.status();
  assert.ok(after.every((x) => x.active === false));
});

test("personal-agent-mobile-app.mjs split preserves exports and shrinks main module under 2200 lines", () => {
  const appLines = read("server/personal-agent-mobile-app.mjs").split("\n").length;
  assert.ok(appLines < 2200, `personal-agent-mobile-app.mjs should be < 2200 lines, got ${appLines}`);

  for (const name of [
    "formatGmailRow",
    "injectAssistantBridgeScript",
    "renderPersonalAgentLoginHtml",
    "renderPersonalAgentMobileAppHtml",
    "renderPersonalAgentSwJs",
  ]) {
    assert.equal(typeof mobileApp[name], "function", `re-export missing: ${name}`);
    assert.equal(mobileApp[name], mobileHtml[name], `re-export mismatch: ${name}`);
  }

  const login = mobileApp.renderPersonalAgentLoginHtml({ agentId: "a1", apiBase: "https://api.gitmapp.com", statusMsg: "Test Asistan" });
  assert.match(login, /Test Asistan/);
  assert.match(login, /agents\/a1\/app/);
  const sw = mobileApp.renderPersonalAgentSwJs("agent_1");
  assert.match(sw, /agent_1/);
});

test("billing-costs.mjs: rateFor, recordModelCost (USD + TRY + cache write 1.25x), validation and /api/admin/costs", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE server_settings(k TEXT PRIMARY KEY, v TEXT);
    CREATE TABLE usage(id INTEGER PRIMARY KEY, created TEXT DEFAULT(datetime('now')), credits REAL);
    INSERT INTO server_settings VALUES('usd_try', '40');
  `);
  const q = (sql) => db.prepare(sql);
  const { route, find, need } = makeRouter();
  const normId = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const reg = createTaskRegistry();
  const bc = registerBillingCosts({
    db, q, route, need, normId,
    listModels: async () => [],
    CFG: { aiKey: "", aiModel: "" },
    E: { AUTO_RATES: "0" },
    bgTasks: reg,
  });
  reg.closeAll();

  assert.equal(bc.costMonth("2026-12"), "2026-12");
  assert.throws(() => bc.costMonth("bad"), /ay/);
  assert.throws(() => bc.costNumber(-1), /kontrol/);
  assert.throws(() => bc.costName("   "), /1–180/);

  find("PUT", "/api/admin/costs/rate")({ body: { model: "openai/gpt-test-model", input: 2, output: 10, cached: 0.2, currency: "USD" } });
  find("PUT", "/api/admin/costs/rate")({ body: { model: "tr-model", input: 40, output: 80, cached: 4, currency: "TRY" } });
  assert.equal(bc.rateFor("openai-gpt-test-model")?.model, "openai/gpt-test-model");
  assert.equal(bc.rateFor("openai/gpt-test-model-2026")?.model, "openai/gpt-test-model");

  bc.recordModelCost(
    { provider: "gitmapp", model: "openai/gpt-test-model", kind: "chat", uid: "u1" },
    { prompt_tokens: 1000, completion_tokens: 200, prompt_tokens_details: { cached_tokens: 100, cache_write_tokens: 200 } }
  );
  // (700*2 + 100*0.2 + 200*2.5 + 200*10) / 1e6 = 0.00392 USD
  const rowUsd = q("SELECT cost, currency FROM cost_events WHERE model='openai/gpt-test-model'").get();
  assert.equal(rowUsd.currency, "USD");
  assert.ok(Math.abs(rowUsd.cost - 0.00392) < 1e-9);

  bc.recordModelCost(
    { provider: "gitmapp", model: "tr-model", kind: "chat", uid: "u1" },
    { prompt_tokens: 1_000_000, completion_tokens: 0 }
  );
  const rowTry = q("SELECT cost FROM cost_events WHERE model='tr-model'").get();
  assert.ok(Math.abs(rowTry.cost - 1) < 1e-9, "40 TRY at fx=40 should store as 1 USD");

  const summary = find("GET", "/api/admin/costs")({ url: new URL("http://x/api/admin/costs?month=2026-12") });
  assert.equal(summary.fx, 40);
  assert.equal(summary.rates.length, 2);
});

test("media-canva.mjs: Higgsfield 410, /api/media/fetch allowlist 403, Canva PKCE disabled redirect", async () => {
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
});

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

test("github-import.mjs: parseGh formats and isPublicImportHost SSRF guards", () => {
  assert.deepEqual(parseGh("https://github.com/nikocan/gitmapsite.git"), { owner: "nikocan", repo: "gitmapsite", ref: null, path: "" });
  assert.deepEqual(parseGh("https://github.com/a/b/tree/main/src/ui"), { owner: "a", repo: "b", ref: "main", path: "src/ui" });
  assert.deepEqual(parseGh("https://raw.githubusercontent.com/a/b/dev/index.html"), { owner: "a", repo: "b", ref: "dev", path: "index.html" });
  assert.deepEqual(parseGh("https://nikocan.github.io/demo/"), { owner: "nikocan", repo: "demo", ref: null, path: "" });
  assert.deepEqual(parseGh("owner/repo@v2"), { owner: "owner", repo: "repo", ref: "v2", path: "" });
  assert.equal(parseGh("123/456"), null);

  assert.equal(isPublicImportHost("github.com"), true);
  assert.equal(isPublicImportHost("localhost"), false);
  assert.equal(isPublicImportHost("127.0.0.1"), false);
  assert.equal(isPublicImportHost("169.254.169.254"), false);
  assert.equal(isPublicImportHost("10.0.0.5"), false);
  assert.equal(isPublicImportHost("172.16.0.1"), false);
  assert.equal(isPublicImportHost("service.internal"), false);
  assert.equal(isPublicImportHost("localhost", true), true);
  assert.equal(typeof registerGithubImport, "function");
});

test("v9.52.11 static invariants: server.mjs size, graceful shutdown, VERSION, and unref'd setIntervals", () => {
  const indexHtml = read("index.html");
  assert.match(indexHtml, /const VERSION="9\.(?:52\.(?:1[1-9]|[2-9]\d)|5[3-9]\.\d+|[6-9]\d\.\d+)";/);
  assert.match(indexHtml, /\{v:"9\.52\.11",date:"2026-12-20",items:\[/);

  const serverSrc = read("server/server.mjs");
  const serverLines = serverSrc.split("\n").length;
  assert.ok(serverLines < 4200, `server.mjs should be < 4200 lines, got ${serverLines}`);
  assert.match(serverSrc, /process\.once\("SIGTERM", gracefulShutdown\)/);
  assert.match(serverSrc, /process\.once\("SIGINT", gracefulShutdown\)/);
  assert.match(serverSrc, /bgTasks\.closeAll\(\)/);

  const mjsFiles = readdirSync(new URL(".", import.meta.url)).filter((f) => f.endsWith(".mjs") && !f.endsWith(".test.mjs"));
  for (const f of mjsFiles) {
    const src = read("server/" + f);
    const lines = src.split("\n");
    for (let i = 0; i < lines.length; i++) {
      if (!lines[i].includes("setInterval(")) continue;
      const windowTxt = lines.slice(i, i + 7).join("\n");
      assert.match(windowTxt, /\.unref/, `server/${f}:${i + 1} setInterval must call .unref()`);
    }
  }
});
