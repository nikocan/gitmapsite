import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { buildFileDiff, registerCodeAgent, runAgent } from "./code-agent.mjs";

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

function setup({ users = [], envToken, llmFactory, runScript, fetchImpl } = {}) {
  const db = new DatabaseSync(":memory:");
  const routes = new Map();
  const seenTokens = [];
  db.exec("CREATE TABLE users(id TEXT PRIMARY KEY, github_token TEXT, admin INTEGER)");
  for (const u of users) db.prepare("INSERT INTO users VALUES(?,?,?)").run(u.id, u.github_token ?? null, u.admin ? 1 : 0);
  const byId = (id) => {
    const u = db.prepare("SELECT * FROM users WHERE id=?").get(id);
    return u ? { ...u, admin: !!u.admin } : null;
  };
  const prevEnv = process.env.GITHUB_TOKEN;
  if (envToken) process.env.GITHUB_TOKEN = envToken;
  else delete process.env.GITHUB_TOKEN;

  const api = registerCodeAgent({
    db,
    route: (m, p, fn) => routes.set(m + " " + p, fn),
    need: (ok, status, message) => { if (!ok) throw Object.assign(new Error(message), { status }); },
    isAdmin: (u) => !!u?.admin,
    rid: () => crypto.randomUUID(),
    encKey: (x) => "enc:" + x,
    decKey: (x) => String(x).replace(/^enc:/, ""),
    userById: byId,
    runScript,
    pollMs: 0,
    llmFor: llmFactory || (async () => async () => JSON.stringify({ action: { type: "give_up", reason: "test" } })),
    fetchImpl: fetchImpl || (async (url, opts = {}) => {
      const auth = String(opts?.headers?.Authorization || "").replace("Bearer ", "");
      if (auth) seenTokens.push(auth);
      const p = new URL(url).pathname;
      if (/\/repos\/[^/]+\/[^/]+$/.test(p)) {
        if (auth === "revoked-token") return json({ message: "Bad credentials" }, 401);
        return json({ private: true, permissions: { push: true }, default_branch: "main" });
      }
      if (p.includes("/git/trees/")) return json({ tree: [{ path: "src/app.js", type: "blob", size: 40 }] });
      if (p.includes("/contents/")) return json({ encoding: "base64", content: Buffer.from("export const a = 1;\nexport const b = 2;\n").toString("base64") });
      if (p.includes("/actions/workflows")) return json({ workflows: [] });
      return json({});
    }),
  });

  const call = (m, p, args = {}) =>
    routes.get(m + " " + p)({ user: null, req: { headers: {} }, params: {}, body: {}, url: new URL("http://test/"), ...args });

  return {
    db,
    api,
    call,
    seenTokens,
    restore: () => {
      if (prevEnv === undefined) delete process.env.GITHUB_TOKEN;
      else process.env.GITHUB_TOKEN = prevEnv;
      db.close();
    },
  };
}

const settle = async (api, max = 80) => {
  for (let i = 0; i < max && [...api.LIVE.values()].some((x) => ["running", "waiting"].includes(x.status)); i++) {
    await new Promise((r) => setTimeout(r, 5));
  }
};

test("kullanıcı kendi projesini yönetir; başka hesabın projesi, dersi ve çalıştırması 403 döner", async () => {
  const s = setup({
    users: [
      { id: "u1", github_token: "tok-u1", admin: false },
      { id: "u2", github_token: "tok-u2", admin: false },
      { id: "adm", github_token: "tok-adm", admin: true },
    ],
  });
  const u1 = { id: "u1", admin: false };
  const u2 = { id: "u2", admin: false };
  const adm = { id: "adm", admin: true };

  assert.throws(() => s.call("GET", "/api/agent/projects", { user: null }), { status: 401 });

  const made = s.call("POST", "/api/agent/projects", {
    user: u1,
    body: { repo: "u1/my-app", title: "Benim Uygulamam", auto_deploy: true, deploy_workflow: "deploy-prod.yml", workflows: ["deploy.yml"], local_sandbox: true },
  });
  const pid = made.project.id;
  assert.equal(made.project.auto_deploy, false, "normal kullanıcı auto_deploy açamaz");
  assert.equal(made.project.deploy_workflow, "", "normal kullanıcı yayın iş akışı tanımlayamaz");
  assert.equal(made.project.local_sandbox, false, "normal kullanıcı local_sandbox açamaz");
  assert.deepEqual(made.project.workflows, [], "normal kullanıcı sunucu iş akışı ekleyemez");

  // PATCH de ayrıcalıklı alanları sıfırlar
  const patched = s.call("PATCH", "/api/agent/projects/:id", {
    user: u1,
    params: { id: pid },
    body: { title: "Yeni Ad", auto_deploy: true, deploy_workflow: "deploy-prod.yml", workflows: ["secret.yml"], local_sandbox: true },
  });
  assert.equal(patched.project.auto_deploy, false);
  assert.equal(patched.project.deploy_workflow, "");
  assert.equal(patched.project.local_sandbox, false);
  assert.deepEqual(patched.project.workflows, []);

  // Listeleme izolasyonu
  assert.equal(s.call("GET", "/api/agent/projects", { user: u1 }).projects.length, 1);
  assert.equal(s.call("GET", "/api/agent/projects", { user: u2 }).projects.length, 0);
  assert.equal(s.call("GET", "/api/agent/projects", { user: adm }).projects.length, 1);

  // Proje anahtarı (gma_) yalnız yöneticiye
  assert.throws(() => s.call("POST", "/api/agent/projects/:id/key", { user: u1, params: { id: pid } }), { status: 403 });
  assert.ok(s.call("POST", "/api/agent/projects/:id/key", { user: adm, params: { id: pid } }).key.startsWith("gma_"));

  // Çapraz hesap 403
  assert.throws(() => s.call("PATCH", "/api/agent/projects/:id", { user: u2, params: { id: pid }, body: { title: "x" } }), { status: 403 });
  assert.throws(() => s.call("DELETE", "/api/agent/projects/:id", { user: u2, params: { id: pid } }), { status: 403 });
  await assert.rejects(() => s.call("GET", "/api/agent/projects/:id/connect", { user: u2, params: { id: pid } }), { status: 403 });
  assert.throws(() => s.call("GET", "/api/agent/projects/:id/lessons", { user: u2, params: { id: pid } }), { status: 403 });
  assert.throws(() => s.call("POST", "/api/agent/projects/:id/lessons", { user: u2, params: { id: pid }, body: { text: "Yabancı ders" } }), { status: 403 });
  assert.throws(() => s.call("POST", "/api/agent/runs", { user: u2, body: { project_id: pid, task: "Yetkisiz görev başlatma" } }), { status: 403 });
  assert.throws(() => s.call("GET", "/api/agent/runs", { user: u2, url: new URL("http://test/?project=" + pid) }), { status: 403 });

  // Ders oluşturma ve çapraz silme engeli
  s.call("POST", "/api/agent/projects/:id/lessons", { user: u1, params: { id: pid }, body: { text: "Her zaman birim testi ekle" } });
  const lessonId = s.call("GET", "/api/agent/projects/:id/lessons", { user: u1, params: { id: pid } }).lessons[0].id;
  assert.throws(() => s.call("DELETE", "/api/agent/lessons/:id", { user: u2, params: { id: lessonId } }), { status: 403 });
  assert.equal(s.call("DELETE", "/api/agent/lessons/:id", { user: u1, params: { id: lessonId } }).ok, true);

  // Çalıştırma çapraz erişim engeli
  const run = s.call("POST", "/api/agent/runs", { user: u1, body: { project_id: pid, task: "Kendi depomu incele" } });
  assert.throws(() => s.call("GET", "/api/agent/runs/:id", { user: u2, params: { id: run.id } }), { status: 403 });
  assert.throws(() => s.call("POST", "/api/agent/runs/:id/cancel", { user: u2, params: { id: run.id } }), { status: 403 });
  assert.equal(s.call("GET", "/api/agent/runs", { user: u2 }).runs.length, 0);
  await settle(s.api);

  // 15 proje sınırı
  for (let i = 1; i < 15; i++) {
    s.call("POST", "/api/agent/projects", { user: u1, body: { repo: `u1/app-${i}` } });
  }
  assert.throws(() => s.call("POST", "/api/agent/projects", { user: u1, body: { repo: "u1/app-16" } }), { status: 409 });

  s.restore();
});

test("normal kullanıcı projeleri yönetici anahtarına veya sunucu GITHUB_TOKEN'a düşmez", async () => {
  const s = setup({
    envToken: "server-secret-token",
    users: [
      { id: "u1", github_token: "revoked-token", admin: false },
      { id: "adm", github_token: "admin-secret-token", admin: true },
    ],
  });
  const u1 = { id: "u1", admin: false };
  const made = s.call("POST", "/api/agent/projects", { user: u1, body: { repo: "u1/private-app" } });
  const res = await s.call("GET", "/api/agent/projects/:id/connect", { user: u1, params: { id: made.project.id } });
  assert.equal(res.items[0].status, "error");
  assert.ok(!s.seenTokens.includes("admin-secret-token"), "başka yöneticinin anahtarı denenemez");
  assert.ok(!s.seenTokens.includes("server-secret-token"), "sunucu GITHUB_TOKEN denenemez");
  s.restore();
});

test("run_script normal kullanıcı projesinde engellenir, yönetici projesinde çalışır", async () => {
  let scriptCalls = 0;
  let step = 0;
  const s = setup({
    users: [
      { id: "u1", github_token: "tok-u1", admin: false },
      { id: "adm", github_token: "tok-adm", admin: true },
    ],
    runScript: async () => { scriptCalls++; return { ok: true, output: "ok" }; },
    llmFactory: async () => async (messages) => {
      const last = messages[messages.length - 1]?.content || "";
      if (last.includes("HATA: Bu projede yerel run_script")) return JSON.stringify({ action: { type: "give_up", reason: "script_blocked" } });
      if (last.includes("SONUÇ:\nBaşarılı.")) return JSON.stringify({ action: { type: "give_up", reason: "script_ran" } });
      step++;
      return JSON.stringify({ action: { type: "run_script", language: "node", code: "console.log(1)" } });
    },
  });

  const u1 = { id: "u1", admin: false };
  const adm = { id: "adm", admin: true };
  const pUser = s.call("POST", "/api/agent/projects", { user: u1, body: { repo: "u1/site" } }).project.id;
  const connUser = await s.call("GET", "/api/agent/projects/:id/connect", { user: u1, params: { id: pUser } });
  assert.equal(connUser.items.find((x) => x.id === "scripts").status, "off");

  const rUser = s.call("POST", "/api/agent/runs", { user: u1, body: { project_id: pUser, task: "Yerel betik denemesi yap" } });
  await settle(s.api);
  assert.equal(scriptCalls, 0);
  assert.equal(s.call("GET", "/api/agent/runs/:id", { user: u1, params: { id: rUser.id } }).result.reason, "script_blocked");

  const pAdm = s.call("POST", "/api/agent/projects", { user: adm, body: { repo: "adm/site" } }).project.id;
  const rAdm = s.call("POST", "/api/agent/runs", { user: adm, body: { project_id: pAdm, task: "Yönetici yerel betik denemesi" } });
  await settle(s.api);
  assert.equal(scriptCalls, 1);
  assert.equal(s.call("GET", "/api/agent/runs/:id", { user: adm, params: { id: rAdm.id } }).result.reason, "script_ran");
  assert.ok(step >= 2);
  s.restore();
});

test("Sor kipi salt okunurdur; yazma eylemlerini engeller ve answered sonucu döner", async () => {
  const writes = [];
  const events = [];
  let turn = 0;
  const gh = {
    tree: async () => [{ path: "src/auth.js", size: 120 }],
    read: async () => "export function verify() { return true; }\n",
    commitAndPR: async (x) => { writes.push(x); return { number: 1, url: "u", sha: "s", branch: x.branch }; },
    check: async () => ({ state: "success" }),
    merge: async () => "m",
    dispatch: async () => Date.now(),
  };
  const result = await runAgent({
    task: "Kimlik doğrulama nerede yapılıyor?",
    project: { repo: "u1/app", branch: "main", workflows: ["deploy.yml"], test_check: "verify" },
    mode: "ask",
    gh,
    emit: (e) => events.push(e),
    ask: async () => ({}),
    pollMs: 0,
    sleep: async () => {},
    llm: async (messages) => {
      turn++;
      if (turn === 1) return JSON.stringify({ action: { type: "write", path: "src/auth.js", content: "bad" } });
      if (turn === 2) {
        assert.match(messages[messages.length - 1].content, /salt okunur/i);
        return JSON.stringify({ action: { type: "run_workflow", workflow: "deploy.yml" } });
      }
      if (turn === 3) {
        assert.match(messages[messages.length - 1].content, /salt okunur/i);
        return JSON.stringify({ action: { type: "finish", title: "Auth konumu", summary: "Doğrulama src/auth.js:1 içinde.", suggestions: ["Birim testi ekle"] } });
      }
      throw new Error("Beklenmeyen tur");
    },
  });
  assert.equal(result.status, "answered");
  assert.match(result.answer, /src\/auth\.js:1/);
  assert.deepEqual(result.suggestions, ["Birim testi ekle"]);
  assert.equal(writes.length, 0);
  assert.ok(events.some((e) => e.t === "answer" && e.text.includes("src/auth.js:1")));
});

test("Kodla kipi gerçek diff ve satır istatistiklerini üretir", async () => {
  const created = buildFileDiff("src/new.js", null, "line1\nline2");
  assert.equal(created.status, "added");
  assert.equal(created.additions, 2);
  assert.equal(created.deletions, 0);

  const events = [];
  let turn = 0;
  const gh = {
    tree: async () => [{ path: "src/app.js", size: 30 }],
    read: async (p) => {
      if (p === "src/app.js") return "const x = 1;\nconst y = 2;\n";
      throw new Error("not found");
    },
    commitAndPR: async (x) => ({ number: 9, url: "https://github.com/u1/app/pull/9", sha: "sha-9", branch: x.branch }),
    check: async () => ({ state: "success" }),
  };
  const result = await runAgent({
    task: "x değerini güncelle ve yeni yardımcı dosya ekle",
    project: { repo: "u1/app", branch: "main", workflows: [], test_check: "verify", auto_deploy: false },
    mode: "code",
    gh,
    emit: (e) => events.push(e),
    ask: async () => ({}),
    pollMs: 0,
    sleep: async () => {},
    llm: async () => {
      turn++;
      if (turn === 1) return JSON.stringify({ action: { type: "edit", path: "src/app.js", old: "const x = 1;", new: "const x = 42;" } });
      if (turn === 2) return JSON.stringify({ action: { type: "write", path: "src/helper.js", content: "export const ok = true;\n" } });
      return JSON.stringify({ action: { type: "finish", title: "Değer güncelleme", summary: "x güncellendi." } });
    },
  });
  assert.equal(result.status, "pr_ready");
  assert.equal(result.diffStats.files, 2);
  assert.ok(result.diffStats.additions >= 2);
  assert.equal(result.diffStats.deletions, 1);
  const edited = result.diffs.find((d) => d.path === "src/app.js");
  assert.equal(edited.status, "modified");
  assert.match(edited.preview, /-const x = 1;/);
  assert.match(edited.preview, /\+const x = 42;/);
  const added = result.diffs.find((d) => d.path === "src/helper.js");
  assert.equal(added.status, "added");
  assert.ok(events.some((e) => e.t === "pr" && Array.isArray(e.diffs) && e.diffs.length === 2));
});

test("aynı kullanıcı en fazla 3 paralel görev çalıştırır; 4. görev 429 döner", async () => {
  const resolvers = [];
  const s = setup({
    users: [
      { id: "u1", github_token: "tok-u1", admin: false },
      { id: "u2", github_token: "tok-u2", admin: false },
    ],
    llmFactory: async () => () => new Promise((resolve) => resolvers.push(resolve)),
  });
  const u1 = { id: "u1", admin: false };
  const u2 = { id: "u2", admin: false };
  const p1 = s.call("POST", "/api/agent/projects", { user: u1, body: { repo: "u1/repo" } }).project.id;
  const p2 = s.call("POST", "/api/agent/projects", { user: u2, body: { repo: "u2/repo" } }).project.id;

  const r1 = s.call("POST", "/api/agent/runs", { user: u1, body: { project_id: p1, task: "Birinci paralel görev", mode: "ask" } });
  const r2 = s.call("POST", "/api/agent/runs", { user: u1, body: { project_id: p1, task: "İkinci paralel görev", mode: "code" } });
  const r3 = s.call("POST", "/api/agent/runs", { user: u1, body: { project_id: p1, task: "Üçüncü paralel görev", mode: "ask" } });
  assert.equal(s.call("GET", "/api/agent/runs/:id", { user: u1, params: { id: r1.id } }).mode, "ask");
  assert.equal(s.call("GET", "/api/agent/runs/:id", { user: u1, params: { id: r2.id } }).mode, "code");
  assert.ok(r3.id);

  assert.throws(
    () => s.call("POST", "/api/agent/runs", { user: u1, body: { project_id: p1, task: "Dördüncü paralel görev" } }),
    { status: 429 },
  );

  // Başka kullanıcı etkilenmez
  const rU2 = s.call("POST", "/api/agent/runs", { user: u2, body: { project_id: p2, task: "Bağımsız kullanıcı görevi" } });
  assert.ok(rU2.id);

  for (const r of [r1, r2, r3]) s.call("POST", "/api/agent/runs/:id/cancel", { user: u1, params: { id: r.id } });
  s.call("POST", "/api/agent/runs/:id/cancel", { user: u2, params: { id: rU2.id } });
  for (const fn of resolvers) fn(JSON.stringify({ action: { type: "give_up", reason: "bitti" } }));
  await settle(s.api);
  s.restore();
});
