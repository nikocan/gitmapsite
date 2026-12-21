import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  normalizeWorkspacePath,
  validateMigrationSql,
  parseWorkspaceAiOps,
  registerProjectWorkspace,
} from "./project-workspace.mjs";
import { buildFullstackProjectFiles, buildZipBuffer } from "./fullstack-bundle.mjs";

function makeHarness() {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE apps (id TEXT PRIMARY KEY, owner_id TEXT, slug TEXT, title TEXT, html TEXT)");
  db.prepare("INSERT INTO apps VALUES ('a1','u1','erp-pro','ERP Pro','<!doctype html><html><body><h1>ERP</h1></body></html>')").run();
  db.prepare("INSERT INTO apps VALUES ('a2','u2','other','Other','<!doctype html><html><body><h1>Other</h1></body></html>')").run();
  const routes = [];
  const route = (method, pattern, handler) => {
    const re = new RegExp("^" + pattern.replace(/:([a-zA-Z0-9_]+)/g, (_, k) => "(?<" + k + ">[^/]+)") + "$");
    routes.push({ method, pattern, re, handler });
  };
  const need = (cond, status, msg) => {
    if (!cond) {
      const e = new Error(msg || "Hata");
      e.status = status;
      e.code = status;
      throw e;
    }
  };
  const ownApp = (u, id) => {
    const row = db.prepare("SELECT * FROM apps WHERE id=?").get(id);
    need(row && row.owner_id === u.id, row ? 403 : 404, "Yetkisiz");
    return row;
  };
  const call = async (method, urlPath, { user = null, body = {} } = {}) => {
    const [pathname, qs] = urlPath.split("?");
    const url = new URL("http://localhost" + pathname + (qs ? "?" + qs : ""));
    const r = routes.find((x) => x.method === method && x.re.test(pathname));
    assert.ok(r, `Route not found: ${method} ${pathname}`);
    const params = pathname.match(r.re).groups || {};
    return r.handler({ user, body, params, url, req: { method, headers: {} } });
  };
  return { db, route, need, ownApp, call };
}

test("normalizeWorkspacePath, validateMigrationSql ve parseWorkspaceAiOps güvenlik kurallarını uygular", () => {
  assert.equal(normalizeWorkspacePath("db/001_init.sql"), "db/001_init.sql");
  assert.equal(normalizeWorkspacePath("server/routes/erp.mjs"), "server/routes/erp.mjs");
  assert.equal(normalizeWorkspacePath("public/modules/erp-client.js"), "public/modules/erp-client.js");
  assert.equal(normalizeWorkspacePath("tests/erp.test.mjs"), "tests/erp.test.mjs");

  for (const bad of ["../evil.sql", "/etc/passwd", ".env", "db/.env.local", "db/app.sqlite", "server.mjs", "package.json", "scripts/run.sh", "db/a b.sql"]) {
    assert.throws(() => normalizeWorkspacePath(bad), `Reddedilmeliydi: ${bad}`);
  }
  assert.throws(() => validateMigrationSql("ATTACH DATABASE '/tmp/x.db' AS x;"), /ATTACH DATABASE/);
  assert.throws(() => validateMigrationSql("SELECT load_extension('mod');"), /LOAD_EXTENSION/);
  assert.throws(() => validateMigrationSql("PRAGMA writable_schema=ON;"), /writable_schema/);

  const parsed = parseWorkspaceAiOps("```json\n{\"summary\":\"Eklendi\",\"ops\":[{\"op\":\"write\",\"path\":\"db/002_test.sql\",\"content\":\"CREATE TABLE t(id TEXT);\"}]}\n```");
  assert.equal(parsed.summary, "Eklendi");
  assert.equal(parsed.ops.length, 1);
  assert.equal(parsed.ops[0].path, "db/002_test.sql");
});

test("çalışma alanı CRUD, cerrahi patch, atomik apply rollback ve sahip izolasyonu", async () => {
  const { db, route, need, ownApp, call } = makeHarness();
  registerProjectWorkspace({ db, route, need, ownApp });

  const u1 = { id: "u1" };
  const u2 = { id: "u2" };

  await assert.rejects(() => call("GET", "/api/apps/a1/workspace/files"), { status: 401 });
  await assert.rejects(() => call("GET", "/api/apps/a1/workspace/files", { user: u2 }), { status: 403 });

  const w = await call("PUT", "/api/apps/a1/workspace/file", {
    user: u1,
    body: { path: "docs/not.md", content: "Merhaba dünya\nSatır 2\nSatır 2" },
  });
  assert.equal(w.ok, true);

  // Ambiguous patch rejected (409)
  await assert.rejects(
    () => call("PATCH", "/api/apps/a1/workspace/file", { user: u1, body: { path: "docs/not.md", search: "Satır 2", replace: "Satır X" } }),
    { status: 409 }
  );

  // Unique patch succeeds
  await call("PATCH", "/api/apps/a1/workspace/file", {
    user: u1,
    body: { path: "docs/not.md", search: "Merhaba dünya", replace: "Merhaba Gitmapp" },
  });
  const read = await call("GET", "/api/apps/a1/workspace/file?path=docs/not.md", { user: u1 });
  assert.match(read.content, /^Merhaba Gitmapp/);

  // Atomic apply rolls back everything if second op fails
  await assert.rejects(
    () => call("POST", "/api/apps/a1/workspace/apply", {
      user: u1,
      body: {
        ops: [
          { op: "write", path: "docs/yeni.md", content: "Geri alınmalı" },
          { op: "patch", path: "docs/olmayan.md", search: "x", replace: "y" },
        ],
      },
    }),
    { status: 404 }
  );
  const files = await call("GET", "/api/apps/a1/workspace/files", { user: u1 });
  assert.equal(files.files.some((f) => f.path === "docs/yeni.md"), false);
});

test("b2b-erp şablonu: gerçek SQLite migrasyon, atomik sipariş, stok düşümü ve 409 rollback sandbox'ta geçer", async () => {
  const { db, route, need, ownApp, call } = makeHarness();
  const ws = registerProjectWorkspace({ db, route, need, ownApp });
  const u1 = { id: "u1" };

  // Boş çalışma alanında tam 8 dosya geriye dönük uyumluluğu korunur
  const baseBundle = buildFullstackProjectFiles({ id: "a1", title: "ERP Pro", slug: "erp-pro", html: "<html></html>" });
  assert.equal(baseBundle.length, 8);

  const boot = await call("POST", "/api/apps/a1/workspace/bootstrap", { user: u1, body: { templateId: "b2b-erp" } });
  assert.equal(boot.ok, true);
  assert.equal(boot.written.length, 4);

  const verify = await call("POST", "/api/apps/a1/workspace/verify", { user: u1, body: { slug: "erp-pro" } });
  assert.equal(verify.verification.ok, true, verify.verification.output);
  assert.ok(verify.verification.testFiles.includes("server.test.mjs"));
  assert.ok(verify.verification.testFiles.includes("tests/erp.test.mjs"));

  // ZIP paketi çalışma alanı dosyalarını ve .dockerignore'ı içerir
  const fullBundle = buildFullstackProjectFiles(
    { id: "a1", title: "ERP Pro", slug: "erp-pro", html: "<html></html>" },
    { workspaceFiles: ws.listFilesWithContent("a1") }
  );
  assert.ok(fullBundle.some((f) => f.path === "db/001_b2b_erp.sql"));
  assert.ok(fullBundle.some((f) => f.path === "server/routes/erp.mjs"));
  assert.ok(fullBundle.some((f) => f.path === ".dockerignore"));
  const zip = buildZipBuffer(fullBundle);
  assert.ok(zip.length > 5000);
});

test("crm-messaging şablonu: kişi -> fırsat -> konuşma -> mesaj sandbox doğrulamasını geçer", async () => {
  const { db, route, need, ownApp, call } = makeHarness();
  registerProjectWorkspace({ db, route, need, ownApp });
  const u1 = { id: "u1" };
  await call("POST", "/api/apps/a1/workspace/bootstrap", { user: u1, body: { templateId: "crm-messaging" } });
  const verify = await call("POST", "/api/apps/a1/workspace/verify", { user: u1, body: { slug: "crm-pro" } });
  assert.equal(verify.verification.ok, true, verify.verification.output);
  assert.ok(verify.verification.testFiles.includes("tests/crm.test.mjs"));
});

test("ai-edit: ilk denemede sözdizimi hatasını yakalayıp otomatik onarım turunda sandbox'tan geçirir", async () => {
  const { db, route, need, ownApp, call } = makeHarness();
  let callCount = 0;
  registerProjectWorkspace({
    db, route, need, ownApp,
    runAiEdit: async ({ userPrompt, attempt }) => {
      callCount = attempt;
      if (attempt === 1) {
        return {
          model: "mock-neon",
          text: JSON.stringify({
            summary: "İlk rota yazıldı",
            ops: [
              { op: "write", path: "server/routes/ping.mjs", content: "export const prefix = '/api/ping'; export function handle(ctx { return false; }" },
            ],
          }),
        };
      }
      assert.match(userPrompt, /SYNTAX ERROR/);
      return {
        model: "mock-neon",
        text: JSON.stringify({
          summary: "Sözdizimi hatası düzeltildi",
          ops: [
            { op: "write", path: "server/routes/ping.mjs", content: "export const prefix = '/api/ping'; export async function handle(ctx) { if (ctx.pathname === '/api/ping') { ctx.sendJson(ctx.res, 200, { ok: true, pong: 1 }); return true; } return false; }" },
            { op: "write", path: "tests/ping.test.mjs", content: `import test from "node:test";\nimport assert from "node:assert/strict";\nimport { spawn } from "node:child_process";\nimport fs from "node:fs";\nimport net from "node:net";\nimport os from "node:os";\nimport path from "node:path";\ntest("ping route", async (t) => {\n  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-ping-"));\n  const port = await new Promise((res, rej) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); s.on("error", rej); });\n  const child = spawn(process.execPath, ["--no-warnings", path.resolve("server.mjs")], { env: { ...process.env, PORT: String(port), DB_PATH: path.join(dir, "a.sqlite"), APP_SECRET: "s".repeat(24) }, stdio: ["ignore", "pipe", "pipe"] });\n  t.after(() => { child.kill("SIGTERM"); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} });\n  await new Promise((res, rej) => { let o = ""; const tm = setTimeout(() => rej(new Error(o)), 8000); const fn = (d) => { o += d.toString(); if (o.includes("listening on :" + port)) { clearTimeout(tm); res(); } }; child.stdout.on("data", fn); child.stderr.on("data", fn); });\n  const r = await (await fetch("http://127.0.0.1:" + port + "/api/ping")).json();\n  assert.equal(r.pong, 1);\n});\n` },
          ],
        }),
      };
    },
  });

  const out = await call("POST", "/api/apps/a1/workspace/ai-edit", {
    user: { id: "u1" },
    body: { prompt: "/api/ping rotası ve testi ekle", autoVerify: true, maxRepairs: 1 },
  });
  assert.equal(callCount, 2);
  assert.equal(out.attempts, 2);
  assert.equal(out.ok, true, out.verification?.output);
  assert.equal(out.verification.ok, true);
});
