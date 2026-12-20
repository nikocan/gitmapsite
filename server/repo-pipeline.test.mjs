import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  detectRepoCapabilities,
  classifyRepoWorkflow,
  recommendPurpose,
  buildPurposePlan,
  injectConnectorIntoHtml,
  buildDesktopPackage,
  registerRepoPipeline
} from "./repo-pipeline.mjs";

function makeHarness(inspectedFixture = null) {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT, github_login TEXT, github_token TEXT);
    CREATE TABLE user_keys (user_id TEXT, provider TEXT, enc TEXT, last4 TEXT);
    CREATE TABLE dot_supabase_credentials (user_id TEXT PRIMARY KEY, credential TEXT);
    INSERT INTO users VALUES ('u1', 'a@test.local', 'nikocan', 'tok-gh');
    INSERT INTO users VALUES ('u2', 'b@test.local', NULL, NULL);
    INSERT INTO dot_supabase_credentials VALUES ('u1', 'enc-supa');
  `);
  const routes = new Map();
  const route = (method, path, handler) => routes.set(method + " " + path, handler);
  const need = (cond, status, msg) => {
    if (!cond) {
      const e = new Error(msg);
      e.status = status;
      throw e;
    }
  };
  const ghInspect = async (_user, input) => {
    if (!inspectedFixture) throw Object.assign(new Error("Depo yok"), { status: 404 });
    return { ...inspectedFixture, _input: input };
  };
  const pubInspect = (x) => {
    const { _files, _sha, _input, ...rest } = x;
    return rest;
  };
  registerRepoPipeline({ db, route, need, ghInspect, pubInspect, clock: () => 1700000000000 });
  const call = async (method, path, { user = null, body = {}, query = "" } = {}) => {
    const handler = routes.get(method + " " + path);
    assert.ok(handler, "route exists: " + method + " " + path);
    const url = new URL("http://localhost" + path + (query ? "?" + query : ""));
    return handler({ user, body, url, req: {}, params: {} });
  };
  return { db, call };
}

const SAMPLE_REPO = {
  repo: { owner: "nikocan", name: "demo-crm", full: "nikocan/demo-crm", description: "CRM", ref: "main", sha: "abc123456789", lang: "TypeScript", private: false },
  kind: "build",
  entry: "index.html",
  framework: "Vite",
  ui: ["Tailwind"],
  pages: null,
  homepage: null,
  pagesList: [],
  deps: [{ n: "react", v: "18", dev: false }, { n: "@supabase/supabase-js", v: "2", dev: false }],
  scripts: ["dev", "build", "test"],
  checks: [{ st: "ok", t: "Depo okundu" }, { st: "warn", t: "Vite projesi derleme gerektiriyor." }],
  _files: [
    { p: "package.json", s: 600 },
    { p: "README.md", s: 1200 },
    { p: "index.html", s: 500 },
    { p: "src/App.tsx", s: 2400 },
    { p: "src/styles.css", s: 800 },
    { p: "Dockerfile", s: 320 }
  ],
  _sha: "abc123456789"
};

describe("repo-pipeline core logic", () => {
  it("detects repo capabilities, directory breakdown, and Supabase/Docker presence", () => {
    const caps = detectRepoCapabilities({ inspected: SAMPLE_REPO, goal: "masaüstü uygulamaya çevir" });
    assert.equal(caps.hasSupabase, true);
    assert.equal(caps.hasDocker, true);
    assert.equal(caps.hasTests, true);
    assert.equal(caps.wantsDesktop, true);
    assert.equal(caps.counts.total, 6);
    assert.ok(caps.structure.some((d) => d.name === "src" && d.count === 2));
  });

  it("recommends design vs development vs full_delivery based on user goal and repo", () => {
    const d = recommendPurpose({ goal: "Renkleri, tipografiyi ve mobil arayüz tasarımını yenile" });
    assert.equal(d.active, "design");

    const dev = recommendPurpose({ goal: "Yeni API entegrasyonu, veritabanı ve hata düzeltmesi ekle" });
    assert.equal(dev.active, "development");

    const full = recommendPurpose({ inspected: SAMPLE_REPO, goal: "Geliştir, Supabase bağla ve masaüstü uygulamaya çevirip yayınla" });
    assert.equal(full.active, "full_delivery");

    const forced = recommendPurpose({ goal: "tasarımı yenile", requested: "development" });
    assert.equal(forced.active, "development");
    assert.equal(forced.recommended, "design");
  });

  it("builds purpose-driven steps with narration, track, and connector metadata", () => {
    const caps = detectRepoCapabilities({ inspected: SAMPLE_REPO, goal: "masaüstü" });
    const steps = buildPurposePlan({
      inspected: SAMPLE_REPO,
      purpose: "full_delivery",
      deliveryTarget: "desktop_app",
      capabilities: caps,
      goal: "CRM ekranını geliştir"
    });
    assert.ok(steps.length >= 4);
    assert.ok(steps.some((s) => s.connector === "supabase"));
    assert.ok(steps.some((s) => s.connector === "desktop"));
    assert.ok(steps.every((s) => s.title && s.detail && s.narration && s.state === "wait"));
  });

  it("injects Supabase publishable connector safely and blocks service_role keys", () => {
    const base = "<!doctype html><html><head><title>Test</title></head><body><h1>Merhaba</h1></body></html>";
    const ok = injectConnectorIntoHtml(base, {
      connector: "supabase",
      supabaseUrl: "https://abcdefghij1234567890.supabase.co",
      supabaseAnonKey: "sb_publishable_testKey1234567890"
    });
    assert.equal(ok.applied, true);
    assert.match(ok.html, /GM_SUPABASE/);
    assert.match(ok.html, /@supabase\/supabase-js@2\.49\.1/);

    // Block sb_secret_
    assert.throws(() => injectConnectorIntoHtml(base, {
      connector: "supabase",
      supabaseUrl: "https://abcdefghij1234567890.supabase.co",
      supabaseAnonKey: "sb_secret_superSecretKey1234567890"
    }), /yayınlanabilir|Güvenlik/);

    // Block service_role JWT
    const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
    const payload = Buffer.from(JSON.stringify({ role: "service_role", iss: "supabase" })).toString("base64url");
    const fakeServiceJwt = `${header}.${payload}.signature1234567890abcdef`;
    assert.throws(() => injectConnectorIntoHtml(base, {
      connector: "supabase",
      supabaseUrl: "https://abcdefghij1234567890.supabase.co",
      supabaseAnonKey: fakeServiceJwt
    }), /service_role/);
  });

  it("builds Electron, Tauri, PWA, and Standalone desktop packages with zero external deps", () => {
    const html = "<!doctype html><html><head><title>App</title></head><body><main>App</main></body></html>";
    const electron = buildDesktopPackage({ html, title: "Klinik Takip", format: "electron", repo: "nikocan/demo-crm" });
    assert.equal(electron.format, "electron");
    assert.ok(electron.files.some((f) => f.path === "package.json"));
    assert.ok(electron.files.some((f) => f.path === "main.js" && f.content.includes("contextIsolation: true")));
    assert.ok(electron.files.some((f) => f.path === "preload.js"));
    assert.ok(electron.files.some((f) => f.path === "index.html" && f.content.includes("GM_DESKTOP")));

    const tauri = buildDesktopPackage({ html, title: "Klinik Takip", format: "tauri" });
    assert.ok(tauri.files.some((f) => f.path === "src-tauri/tauri.conf.json"));
    assert.ok(tauri.files.some((f) => f.path === "dist/index.html"));

    const pwa = buildDesktopPackage({ html, title: "Klinik Takip", format: "pwa" });
    assert.ok(pwa.files.some((f) => f.path === "manifest.webmanifest"));
    assert.ok(pwa.files.some((f) => f.path === "sw.js"));

    const standalone = buildDesktopPackage({ html, title: "Klinik Takip", format: "standalone" });
    assert.equal(standalone.files.length, 1);
    assert.match(standalone.files[0].path, /\.html$/);
  });
});

describe("repo-pipeline HTTP routes & auth isolation", () => {
  it("analyzes a GitHub repo and returns connectors, structure, purpose, steps, and narration", async () => {
    const { call } = makeHarness(SAMPLE_REPO);
    const u1 = { id: "u1", github_login: "nikocan", github_token: "tok-gh" };
    const res = await call("POST", "/api/repo-pipeline/analyze", {
      user: u1,
      body: { url: "nikocan/demo-crm", goal: "Tasarımı iyileştir ve Supabase bağla", deliveryTarget: "vps_domain" }
    });
    assert.equal(res.repo.repo.full, "nikocan/demo-crm");
    assert.ok(Array.isArray(res.steps) && res.steps.length >= 3);
    assert.ok(Array.isArray(res.narration) && res.narration.length >= 2);
    const supa = res.connectors.find((c) => c.id === "supabase");
    assert.equal(supa.connected, true);
    assert.equal(supa.detectedInRepo, true);
  });

  it("enforces 401 authentication on connector-inject, desktop-package, and saved pipeline routes", async () => {
    const { call } = makeHarness(SAMPLE_REPO);
    await assert.rejects(() => call("POST", "/api/repo-pipeline/connector-inject", { body: { connector: "pwa", html: "<html/>" } }), (e) => e.status === 401);
    await assert.rejects(() => call("POST", "/api/repo-pipeline/desktop-package", { body: { format: "electron", html: "<html/>" } }), (e) => e.status === 401);
    await assert.rejects(() => call("GET", "/api/repo-pipeline/saved"), (e) => e.status === 401);
    await assert.rejects(() => call("PUT", "/api/repo-pipeline/saved", { body: { scopeKey: "repo:a/b" } }), (e) => e.status === 401);
  });

  it("persists saved pipelines isolated per user", async () => {
    const { call } = makeHarness(SAMPLE_REPO);
    const u1 = { id: "u1" };
    const u2 = { id: "u2" };
    await call("PUT", "/api/repo-pipeline/saved", {
      user: u1,
      body: {
        scopeKey: "repo:nikocan/demo-crm",
        repo: "nikocan/demo-crm",
        branch: "main",
        purpose: "design",
        deliveryTarget: "desktop_app",
        steps: [{ id: "s1", title: "Tipografiyi yenile", detail: "Başlık ölçeği", phase: "design", track: "design", state: "wait" }]
      }
    });
    const r1 = await call("GET", "/api/repo-pipeline/saved", { user: u1, query: "scope=repo:nikocan/demo-crm" });
    assert.equal(r1.pipeline.purpose, "design");
    assert.equal(r1.pipeline.steps.length, 1);

    const r2 = await call("GET", "/api/repo-pipeline/saved", { user: u2, query: "scope=repo:nikocan/demo-crm" });
    assert.equal(r2.pipeline, null);
  });

  it("classifies large multi-file server repos as code_agent and avoids false-positive Supabase detection", async () => {
    const largeServerRepo = {
      repo: { owner: "demo", name: "platform", full: "demo/platform", description: "Platform", ref: "main", sha: "def123456789", lang: "JavaScript", private: false },
      kind: "static",
      entry: "index.html",
      framework: null,
      ui: [],
      pages: null,
      homepage: null,
      pagesList: ["about.html"],
      deps: [],
      scripts: ["test"],
      checks: [{ st: "ok", t: "Depo okundu" }, { st: "warn", t: "47 sunucu tarafı dosya var." }],
      _files: [
        { p: "index.html", s: 650000 },
        { p: "server/server.mjs", s: 120000 },
        { p: "server/dot-supabase.mjs", s: 18000 },
        { p: "server/repo-pipeline.mjs", s: 45000 },
        ...Array.from({ length: 120 }, (_, i) => ({ p: `templates/tpl-${i}.html`, s: 15000 }))
      ],
      _sha: "def123456789"
    };

    const caps = detectRepoCapabilities({ inspected: largeServerRepo });
    assert.equal(caps.serverFileCount, 3);
    assert.equal(caps.isLargeRepo, true);
    assert.equal(caps.isMultiFileServerRepo, true);
    assert.equal(caps.hasSupabase, false);

    const wfAdmin = classifyRepoWorkflow({ inspected: largeServerRepo, capabilities: caps, user: { admin: true } });
    assert.equal(wfAdmin.mode, "code_agent");
    assert.equal(wfAdmin.recommendedAction, "code_agent");

    const wfUser = classifyRepoWorkflow({ inspected: largeServerRepo, capabilities: caps, user: { admin: false } });
    assert.equal(wfUser.mode, "code_agent");
    assert.equal(wfUser.recommendedAction, "prototype");

    const wfCurrent = classifyRepoWorkflow({ inspected: null });
    assert.equal(wfCurrent.mode, "studio_current");

    const wfConvert = classifyRepoWorkflow({ inspected: SAMPLE_REPO, capabilities: detectRepoCapabilities({ inspected: SAMPLE_REPO }) });
    assert.equal(wfConvert.mode, "studio_convert");

    const staticSmall = { ...SAMPLE_REPO, kind: "static", _files: [{ p: "index.html", s: 2000 }] };
    const wfDirect = classifyRepoWorkflow({ inspected: staticSmall, capabilities: detectRepoCapabilities({ inspected: staticSmall }) });
    assert.equal(wfDirect.mode, "studio_direct");

    const { call } = makeHarness(largeServerRepo);
    const res = await call("POST", "/api/repo-pipeline/analyze", {
      user: { id: "u1", admin: true, github_login: "demo", github_token: "tok" },
      body: { url: "demo/platform" }
    });
    assert.equal(res.workflow.mode, "code_agent");
    assert.equal(res.capabilities.isMultiFileServerRepo, true);
    assert.equal(res.capabilities.isLargeRepo, true);
    assert.equal(res.capabilities.serverFileCount, 3);
    assert.match(res.steps[0].detail, /Kod Ajanı/);
  });
});
