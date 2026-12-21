import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  normalizeRepoName,
  isSafeRepoPath,
  isSecretFilePath,
  auditRepoSignals,
  resolveCandidateRepos,
  shouldCollectRepoEvidence,
  collectRepoEvidence,
  resetEvidenceCache,
  sanitizeTrace,
  sanitizeRoadmapPhases,
  parseRoadmapCommand,
  applyRoadmapCommand,
  ensureRoadmapTable,
  loadActiveRoadmap,
  saveRoadmap
} from "./dot-evidence.mjs";
import { buildDotSystemContext, buildDotSovereignPrompt, parseSovereignReply } from "./dot-brain.mjs";
import { registerDot } from "./dot.mjs";

test("normalizeRepoName and secret path guards", () => {
  assert.equal(normalizeRepoName("https://github.com/acme/restaurant-os.git"), "acme/restaurant-os");
  assert.equal(normalizeRepoName("acme/restaurant-os"), "acme/restaurant-os");
  assert.equal(normalizeRepoName("../evil/repo"), "");
  assert.equal(normalizeRepoName("not-a-repo"), "");

  assert.equal(isSecretFilePath(".env"), true);
  assert.equal(isSecretFilePath(".env.production"), true);
  assert.equal(isSecretFilePath("config/service.pem"), true);
  assert.equal(isSecretFilePath("keys/id_rsa"), true);
  assert.equal(isSecretFilePath("secrets.json"), true);
  assert.equal(isSecretFilePath(".env.example"), false);

  assert.equal(isSafeRepoPath("src/lib/catalog.ts"), true);
  assert.equal(isSafeRepoPath(".env.example"), true);
  assert.equal(isSafeRepoPath(".env"), false);
  assert.equal(isSafeRepoPath("../etc/passwd"), false);
  assert.equal(isSafeRepoPath("assets/logo.png"), false);
});

test("auditRepoSignals detects demo login, static catalog, missing backup cron, routes and tables", () => {
  const paths = [
    "src/lib/test-login.functions.ts",
    "src/lib/catalog.ts",
    "src/routes/index.tsx",
    "src/routes/app/staff.tsx",
    "src/routes/qr/$tableId.tsx",
    "drizzle/migrations/0001_init.sql",
    ".env.example",
    ".github/workflows/deploy.yml"
  ];
  const snippets = [
    { path: ".env.example", raw: "DATABASE_URL=postgres://user:pass@host/db\nSUPABASE_URL=https://x.test", content: "Ortam değişken adları (değerler okunmaz): DATABASE_URL, SUPABASE_URL" },
    { path: "drizzle/migrations/0001_init.sql", content: "CREATE TABLE products (id int); CREATE TABLE orders (id int); CREATE TABLE stock_items (id int);" }
  ];
  const audit = auditRepoSignals({ repo: "acme/restaurant-os", branch: "main", paths, snippets });
  assert.equal(audit.fileCount, paths.length);
  assert.deepEqual(audit.tables, ["products", "orders", "stock_items"]);
  assert.ok(audit.routes.includes("/"));
  assert.ok(audit.routes.includes("/app/staff"));
  assert.ok(audit.routes.includes("/qr/$tableId"));
  assert.ok(audit.envKeysSeen.includes("DATABASE_URL"));
  assert.ok(!audit.envKeysSeen.some(k => k.includes("pass")));

  const ids = audit.findings.map(f => f.id);
  assert.equal(audit.findings[0].id, "demo_auth");
  assert.equal(audit.findings[0].severity, "critical");
  assert.ok(ids.includes("static_catalog_with_db"));
  assert.ok(ids.includes("missing_backup_cron"));
  assert.ok(ids.includes("missing_fleet_monitoring"));
  assert.ok(ids.includes("no_pwa_manifest"));
});

test("collectRepoEvidence skips .env secrets, reads prioritized files, caches results and builds trace", async () => {
  resetEvidenceCache();
  const calls = [];
  const ghApi = async (_token, method, p) => {
    assert.equal(method, "GET");
    calls.push(p);
    if (p === "/repos/acme/kafe") return { ok: true, data: { default_branch: "main" } };
    if (p.startsWith("/repos/acme/kafe/git/trees/")) {
      return {
        ok: true,
        data: {
          tree: [
            { type: "blob", path: ".env" },
            { type: "blob", path: ".env.example" },
            { type: "blob", path: "src/lib/test-login.functions.ts" },
            { type: "blob", path: "src/lib/catalog.ts" },
            { type: "blob", path: "drizzle/migrations/0001_init.sql" }
          ]
        }
      };
    }
    if (p.includes("/contents/.env.example")) {
      return {
        ok: true,
        data: { encoding: "base64", size: 64, content: Buffer.from("API_KEY=super_secret_should_never_appear\nGITMAPP_HUB_URL=https://hub.example").toString("base64") }
      };
    }
    if (p.includes("/contents/src/lib/test-login.functions.ts")) {
      return {
        ok: true,
        data: { encoding: "base64", size: 80, content: Buffer.from('export const password = "demo-password-1234";').toString("base64") }
      };
    }
    if (p.includes("/contents/src/lib/catalog.ts")) {
      return {
        ok: true,
        data: { encoding: "base64", size: 50, content: Buffer.from("export const items = [];").toString("base64") }
      };
    }
    if (p.includes("/contents/drizzle/migrations/0001_init.sql")) {
      return {
        ok: true,
        data: { encoding: "base64", size: 60, content: Buffer.from("CREATE TABLE menu_items (id int);").toString("base64") }
      };
    }
    return { ok: false, status: 404, data: null };
  };

  const first = await collectRepoEvidence({
    ghApi,
    token: "tok",
    userId: "u1",
    repo: "acme/kafe",
    query: "bu uygulamayı daha güçlü yapalım",
    now: 1000
  });
  assert.ok(first.evidence);
  assert.equal(first.fromCache, false);
  assert.ok(!calls.some(c => c.endsWith("/contents/.env?ref=main")));
  assert.ok(first.evidence.envKeysSeen.includes("API_KEY"));
  assert.ok(first.evidence.envKeysSeen.includes("GITMAPP_HUB_URL"));
  assert.equal(first.evidence.hasFleetSignal, true);
  assert.ok(first.trace.some(t => t.kind === "read_tree"));
  assert.ok(first.trace.some(t => t.kind === "read_file" && t.target === "src/lib/test-login.functions.ts"));
  assert.ok(first.trace.some(t => t.kind === "audit"));

  const countAfterFirst = calls.length;
  const second = await collectRepoEvidence({
    ghApi,
    token: "tok",
    userId: "u1",
    repo: "acme/kafe",
    query: "devam",
    now: 2000
  });
  assert.equal(second.fromCache, true);
  assert.equal(calls.length, countAfterFirst);
});

test("resolveCandidateRepos and shouldCollectRepoEvidence", () => {
  const repos = resolveCandidateRepos({
    workspaceProject: { resources: [{ kind: "github_repo", ref: "acme/app-one" }] },
    activeRepo: "acme/active"
  });
  assert.deepEqual(repos, ["acme/active", "acme/app-one"]);
  assert.equal(shouldCollectRepoEvidence({ query: "merhaba", taskMode: "collaborate", repos }), false);
  assert.equal(shouldCollectRepoEvidence({ query: "nasıl geliştirebiliriz", taskMode: "architect", repos }), true);
  assert.equal(shouldCollectRepoEvidence({ query: "catalog.ts dosyasını kontrol et", taskMode: "collaborate", repos }), true);
  assert.equal(shouldCollectRepoEvidence({ query: "hata var", taskMode: "diagnose", repos: [] }), false);
});

test("roadmap parsing, commands, approval flags and SQLite persistence", () => {
  assert.deepEqual(parseRoadmapCommand("sırayla başla"), { action: "next" });
  assert.deepEqual(parseRoadmapCommand("Sırayla devam et"), { action: "next" });
  assert.deepEqual(parseRoadmapCommand("2'den başla"), { action: "jump", phaseNumber: 2 });
  assert.deepEqual(parseRoadmapCommand("Planı temizle"), { action: "clear" });
  assert.equal(parseRoadmapCommand("Selam, nasılsın?"), null);

  const phases = sanitizeRoadmapPhases([
    { title: "Güvenlik ve personel girişi", summary: "Demo girişini kapat" },
    { title: "QR masa menüsü", summary: "Müşteri sipariş ekranı" }
  ]);
  assert.equal(phases[0].approvalRequired, true);
  assert.equal(phases[1].approvalRequired, false);

  const db = new DatabaseSync(":memory:");
  ensureRoadmapTable(db);
  const saved = saveRoadmap(db, "u1", "conv1", {
    id: "rm1",
    title: "Restoran planı",
    phases
  }, 1000);
  assert.equal(saved.status, "active");

  const next1 = applyRoadmapCommand(loadActiveRoadmap(db, "u1", "conv1"), { action: "next" });
  saveRoadmap(db, "u1", "conv1", next1, 2000);
  assert.equal(loadActiveRoadmap(db, "u1", "conv1").phases[0].status, "in_progress");

  const next2 = applyRoadmapCommand(loadActiveRoadmap(db, "u1", "conv1"), { action: "jump", phaseNumber: 2 });
  saveRoadmap(db, "u1", "conv1", next2, 3000);
  assert.equal(loadActiveRoadmap(db, "u1", "conv1").currentIndex, 1);
  assert.equal(loadActiveRoadmap(db, "u1", "conv1").phases[1].status, "in_progress");

  assert.equal(loadActiveRoadmap(db, "u2", "conv1"), null);

  const cleared = applyRoadmapCommand(loadActiveRoadmap(db, "u1", "conv1"), { action: "clear" });
  assert.equal(saveRoadmap(db, "u1", "conv1", cleared, 4000), null);
  assert.equal(loadActiveRoadmap(db, "u1", "conv1"), null);
});

test("buildDotSystemContext, buildDotSovereignPrompt and parseSovereignReply carry evidence and roadmap", () => {
  const ctx = buildDotSystemContext({
    db: new DatabaseSync(":memory:"),
    user: { id: "u1" },
    query: "uygulamayı geliştirelim",
    repoEvidence: {
      repo: "acme/restaurant",
      branch: "main",
      fileCount: 42,
      routes: ["/", "/app/staff"],
      tables: ["orders", "products"],
      envKeysSeen: ["DATABASE_URL"],
      readFiles: ["src/lib/catalog.ts"],
      findings: [{ id: "demo_auth", severity: "critical", category: "security", title: "Demo giriş dosyası mevcut", evidence: "test-login.ts", phaseHint: "Aşama 1" }]
    },
    activeRoadmap: {
      id: "rm_1",
      title: "4 Aşamalı Plan",
      currentIndex: 0,
      status: "active",
      phases: [{ index: 1, title: "Güvenlik", status: "in_progress", approvalRequired: true }]
    }
  });
  const prompt = buildDotSovereignPrompt({ channel: "text", timing: "2026", context: ctx });
  assert.ok(prompt.includes("KANITLANMIŞ DEPO İNCELEMESİ"));
  assert.ok(prompt.includes("Demo giriş dosyası mevcut"));
  assert.ok(prompt.includes("AKTİF YOL HARİTASI"));

  const parsed = parseSovereignReply(JSON.stringify({
    reply: "Plan hazır.",
    roadmap: {
      title: "Geliştirme Planı",
      phases: [
        { title: "Güvenlik temizliği", summary: "Demo girişi kapat", status: "pending" },
        { title: "QR menü", summary: "Masadan sipariş", status: "pending" }
      ]
    }
  }));
  assert.equal(parsed.roadmap.phases.length, 2);
  assert.equal(parsed.roadmap.phases[0].approvalRequired, true);
  assert.equal(sanitizeTrace([{ kind: "read_file", label: "Dosya okundu", target: "a.ts", status: "done", ms: 12 }]).length, 1);
});

test("dot.mjs /roadmap and /chat endpoints enforce ownership and persist evidence trace + roadmap", async () => {
  resetEvidenceCache();
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT, email_verified INTEGER DEFAULT 1, github_token TEXT);
    CREATE TABLE apps (id TEXT PRIMARY KEY, owner_id TEXT, title TEXT, status TEXT, github_repo TEXT, slug TEXT, pages_url TEXT, updated INTEGER);
  `);
  db.prepare("INSERT INTO users(id,email,github_token) VALUES('u1','a@test.com','tok-1'),('u2','b@test.com','tok-2')").run();

  const routes = new Map();
  const route = (method, path, handler) => routes.set(`${method} ${path}`, handler);
  const need = (ok, code, msg) => { if (!ok) { const e = new Error(msg); e.code = code; throw e; } };

  const ghApi = async (_tok, _method, p) => {
    if (p === "/repos/acme/kafe") return { ok: true, data: { default_branch: "main" } };
    if (p.includes("/git/trees/")) return { ok: true, data: { tree: [{ type: "blob", path: "src/lib/test-login.functions.ts" }] } };
    if (p.includes("/contents/")) return { ok: true, data: { encoding: "base64", size: 30, content: Buffer.from("export const ok = true;").toString("base64") } };
    return { ok: false, status: 404, data: null };
  };

  registerDot({
    db,
    route,
    need,
    codeAgent: { project: () => null },
    isAdmin: () => false,
    userPrefix: "/api/dot",
    ghApi,
    chatDot: async (_user, messages) => {
      assert.ok(messages[0].content.includes("Demo veya test giriş dosyası mevcut"));
      return JSON.stringify({
        reply: "2 aşamalı plan çıkardım.",
        roadmap: {
          title: "Güvenlik ve Menü",
          phases: [
            { title: "Demo girişini kapat", summary: "Gerçek giriş ekle" },
            { title: "Menüyü bağla", summary: "Canlı DB kullan" }
          ]
        }
      });
    },
    interval: 0
  });

  const chatHandler = routes.get("POST /api/dot/chat");
  const getRm = routes.get("GET /api/dot/roadmap");
  const postRm = routes.get("POST /api/dot/roadmap/status");

  assert.throws(() => getRm({ user: null, url: new URL("http://t/api/dot/roadmap") }), (err) => err.code === 401);

  const res = await chatHandler({
    user: { id: "u1", email: "a@test.com", github_token: "tok-1" },
    body: {
      id: "msg-000001",
      conversation: "conv-alpha",
      text: "bu uygulamayı incele ve geliştirelim",
      activeRepo: "acme/kafe"
    }
  });
  assert.ok(Array.isArray(res.trace) && res.trace.length >= 2);
  assert.equal(res.roadmap.phases.length, 2);

  const ownRm = await getRm({
    user: { id: "u1", email: "a@test.com" },
    url: new URL("http://t/api/dot/roadmap?conversation=conv-alpha")
  });
  assert.equal(ownRm.roadmap.title, "Güvenlik ve Menü");

  const otherRm = await getRm({
    user: { id: "u2", email: "b@test.com" },
    url: new URL("http://t/api/dot/roadmap?conversation=conv-alpha")
  });
  assert.equal(otherRm.roadmap, null);

  const advanced = await postRm({
    user: { id: "u1", email: "a@test.com" },
    body: { conversation: "conv-alpha", action: "next" }
  });
  assert.equal(advanced.roadmap.phases[0].status, "in_progress");

  const cleared = await postRm({
    user: { id: "u1", email: "a@test.com" },
    body: { conversation: "conv-alpha", action: "clear" }
  });
  assert.equal(cleared.roadmap, null);
});
