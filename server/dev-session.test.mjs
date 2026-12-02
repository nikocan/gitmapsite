// v6.15 Geliştirme modu: uygulama içinden (filo anahtarıyla) Claude Code gibi geliştirme oturumu.
// Bir oturum tek dal + tek PR; devam istekleri aynı dala eklenir; ajan kendisi birleştirmez; yayın yalnız açık istek,
// yeşil test ve (veritabanı/hassas dosya varsa) ek onayla olur. Geliştirme modu kapalı ajan 403 alır.
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import crypto from "node:crypto";
process.env.CORE_FIRST_SCAN_MS = "3600000";
const { registerCodeAgent } = await import("./code-agent.mjs");
const { registerCoreAgent } = await import("./core-agent.mjs");
const { registerFleet } = await import("./fleet.mjs");

// Sahte GitHub: dallar, commit'ler, PR'lar, dosyalar ve test (check-run) durumu
function fakeGitHub() {
  const files = { main: { "AGENTS.md": "- Her değişiklik release_notes ekler.", "src/panel.tsx": "export const Baslik = 'Panel';\n" } };
  const commits = {}; let n = 0; const refs = { main: "c0" }; commits.c0 = { tree: "t-main", files: { ...files.main } };
  const trees = { "t-main": { ...files.main } }; const blobs = {}; const pulls = []; const merged = []; const calls = [];
  const control = { filesStatus: 200, extraFiles: [], beforeMerge: null, onCheck: null, mergeBodies: [] };
  const changedFiles = (pr) => { const head = commits[refs[pr.head]].files; const base = commits[refs.main].files; return [...new Set([...Object.keys(head), ...Object.keys(base)])].filter((k) => head[k] !== base[k]).map((filename) => ({ filename, status: head[filename] == null ? "removed" : base[filename] == null ? "added" : "modified", additions: 1, deletions: 0 })).concat(control.extraFiles); };
  const advance = (branch, changes) => { const sha = "external" + ++n; commits[sha] = { files: { ...commits[refs[branch]].files, ...changes }, parent: refs[branch] }; refs[branch] = sha; return sha; };
  const json = (status, data) => ({ ok: status < 300, status, text: async () => JSON.stringify(data) });
  const fetchImpl = async (url, opt = {}) => {
    const u = new URL(url); const p = u.pathname.replace(/^\/repos\/o\/r/, ""); const m = opt.method || "GET"; const b = opt.body ? JSON.parse(opt.body) : null; calls.push(m + " " + p);
    let x;
    if (m === "GET" && p === "") return json(200, { permissions: { push: true }, private: true });
    if (m === "GET" && (x = p.match(/^\/git\/trees\/(.+)$/))) { const ref = decodeURIComponent(x[1]); const c = commits[refs[ref]]; return json(200, { tree: Object.entries(c.files).map(([path, t]) => ({ path, type: "blob", size: t.length })) }); }
    if (m === "GET" && (x = p.match(/^\/contents\/(.+)$/))) { const ref = u.searchParams.get("ref"); const t = commits[refs[ref]].files[decodeURIComponent(x[1])]; return t == null ? json(404, {}) : json(200, { encoding: "base64", content: Buffer.from(t).toString("base64") }); }
    if (m === "GET" && (x = p.match(/^\/git\/ref\/heads\/(.+)$/))) return refs[decodeURIComponent(x[1])] ? json(200, { object: { sha: refs[decodeURIComponent(x[1])] } }) : json(404, {});
    if (m === "GET" && (x = p.match(/^\/git\/commits\/(.+)$/))) return json(200, { tree: { sha: "tree-of-" + x[1] } });
    if (m === "POST" && p === "/git/blobs") { const id = "b" + ++n; blobs[id] = Buffer.from(b.content, "base64").toString("utf8"); return json(201, { sha: id }); }
    if (m === "POST" && p === "/git/trees") { const parent = b.base_tree.replace("tree-of-", ""); const f = { ...commits[parent].files }; for (const it of b.tree) { if (it.sha === null) delete f[it.path]; else f[it.path] = blobs[it.sha]; } const id = "t" + ++n; trees[id] = f; return json(201, { sha: id }); }
    if (m === "POST" && p === "/git/commits") { const id = "c" + ++n; commits[id] = { files: trees[b.tree], parent: b.parents[0] }; return json(201, { sha: id }); }
    if (m === "POST" && p === "/git/refs") { refs[b.ref.replace("refs/heads/", "")] = b.sha; return json(201, {}); }
    if (m === "PATCH" && (x = p.match(/^\/git\/refs\/heads\/(.+)$/))) { refs[decodeURIComponent(x[1])] = b.sha; return json(200, {}); }
    if (m === "POST" && p === "/pulls") { const pr = { number: pulls.length + 1, head: b.head, state: "open" }; pulls.push(pr); return json(201, { number: pr.number, html_url: "https://github.com/o/r/pull/" + pr.number }); }
    if (m === "GET" && (x = p.match(/^\/pulls\/(\d+)$/))) { const pr = pulls[x[1] - 1]; return json(200, { number: pr.number, state: pr.state, merged: pr.state === "merged", head: { ref: pr.head, sha: refs[pr.head], repo: { full_name: "o/r" } }, base: { ref: "main", sha: refs.main, repo: { full_name: "o/r" } }, changed_files: changedFiles(pr).length }); }
    if (m === "GET" && (x = p.match(/^\/pulls\/(\d+)\/files$/))) { if (control.filesStatus !== 200) return json(control.filesStatus, { message: "Dosyalar alınamadı" }); const page = +(u.searchParams.get("page") || 1); return json(200, changedFiles(pulls[x[1] - 1]).slice((page - 1) * 100, page * 100)); }
    if (m === "GET" && /^\/commits\/.+\/check-runs$/.test(p)) { await control.onCheck?.(); return json(200, { check_runs: control.checkRuns || [{ name: "verify", status: "completed", conclusion: "success" }] }); }
    if (m === "PUT" && (x = p.match(/^\/pulls\/(\d+)\/merge$/))) { const pr = pulls[x[1] - 1]; control.mergeBodies.push(b); control.beforeMerge?.(pr); if (b.sha && b.sha !== refs[pr.head]) return json(409, { message: "Head branch was modified" }); merged.push(pr.number); pr.state = "merged"; refs.main = refs[pr.head]; return json(200, { sha: refs.main }); }
    if (m === "PATCH" && (x = p.match(/^\/pulls\/(\d+)$/))) { pulls[x[1] - 1].state = b.state; return json(200, {}); }
    return json(404, { message: "fake: " + m + " " + p });
  };
  return { fetchImpl, refs, commits, pulls, merged, calls, control, advance, head: (br) => commits[refs[br]].files };
}

function setup() {
  const gh = fakeGitHub(); process.env.TEST_GH_API = "https://gh.test";
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE server_settings(k TEXT PRIMARY KEY, v TEXT NOT NULL); CREATE TABLE users(id TEXT PRIMARY KEY, github_token TEXT, pass TEXT, email_verified INTEGER, created TEXT DEFAULT (datetime('now')));
    CREATE TABLE mail_log(id INTEGER PRIMARY KEY, status TEXT, body TEXT, created TEXT); CREATE TABLE orders(id TEXT PRIMARY KEY, status TEXT, created TEXT); CREATE TABLE creator_posts(id TEXT PRIMARY KEY, status TEXT, updated TEXT);
    CREATE TABLE ai_jobs(id TEXT PRIMARY KEY, status TEXT, created INTEGER); CREATE TABLE cost_events(id INTEGER PRIMARY KEY, created TEXT, cost REAL); CREATE TABLE events(id INTEGER PRIMARY KEY, type TEXT, created TEXT);
    INSERT INTO users(id,github_token) VALUES('u1','ghp_test');`);
  const routes = {}; const route = (m, p, fn) => { routes[m + " " + p] = fn; };
  const need = (c, s, m) => { if (!c) { const e = new Error(m); e.status = s; throw e; } };
  // Sahte model: her çalıştırmanın ilk mesajına göre senaryo seçer
  const script = {
    ilk: [{ say: "Paneli okuyorum", action: { type: "read", path: "src/panel.tsx" } }, { say: "Başlığı değiştiriyorum", action: { type: "edit", path: "src/panel.tsx", old: "'Panel'", new: "'Kontrol paneli'" } }, { say: "Hazır", action: { type: "finish", title: "Panel başlığı", summary: "Panel başlığı “Kontrol paneli” oldu.", suggestions: ["Başlığa sayfa açıklaması ekleyebiliriz", "Mobilde başlığı kısaltabiliriz"] } }],
    devam: [{ say: "Kaydı ekliyorum", action: { type: "write", path: "drizzle/migrations/0700_baslik.sql", content: "insert into release_notes(title) values('Panel başlığı');" } }, { say: "Hazır", action: { type: "finish", title: "Sürüm notu", summary: "Güncellemeler kaydı eklendi." } }],
    tekrar: [{ say: "Değiştiriyorum", action: { type: "edit", path: "src/panel.tsx", old: "'Kontrol paneli'", new: "'Yönetim paneli'" } }, { say: "Hazır", action: { type: "finish", title: "Başlık", summary: "Başlık değişti." } }],
  };
  const prompts = [];
  const llmFor = async (ownerId, meter) => { let i = -1, sc = null; return async (msgs) => { meter?.add?.({ model: "claude-sonnet-5-5", tokens: 100, credits: 0.5 }); if (!sc) { prompts.push(msgs[1].content); } if (!sc) sc = /DEVAM İSTEĞİ/.test(msgs[1].content) ? script.devam : /tekrar/.test(msgs[1].content) ? script.tekrar : script.ilk; i++; return JSON.stringify(sc[Math.min(i, sc.length - 1)]); }; };
  const code = registerCodeAgent({ db, route, need, isAdmin: (u) => !!u?.admin, rid: (n = 12) => crypto.randomBytes(n).toString("hex").slice(0, n), encKey: (x) => x, decKey: (x) => x, llmFor, userById: () => ({ github_token: "ghp_test" }), fetchImpl: gh.fetchImpl, pollMs: 0, costOf: () => ({ usd: 0.0125, tokens: 300 }) });
  db.prepare("INSERT INTO agent_projects(id,owner_id,repo,branch,test_check,deploy_workflow,auto_deploy) VALUES('p1','u1','o/r','main','verify','',1)").run();
  const core = registerCoreAgent({ db, route, need, mailReady: () => true });
  const fleet = registerFleet({ db, route, need, core, dev: code, hubUrl: "https://hub.test", env: { FLEET_MS: "3600000", FLEET_FIRST_MS: "3600000" } });
  const admin = { admin: true, name: "Yönetici" };
  const call = async (m, p, args = {}) => { try { return await routes[m + " " + p]({ params: {}, body: {}, url: new URL("http://x/"), user: admin, req: { headers: {} }, ...args }); } catch (e) { return { error: e.message, status: e.status }; } };
  return { gh, db, code, fleet, call, prompts };
}
const until = async (fn, ms = 4000) => { const end = Date.now() + ms; let v; while (Date.now() < end) { v = await fn(); if (v) return v; await new Promise((r) => setTimeout(r, 20)); } return v; };

test("Atlanan kontrol oturumu hazır yapmaz ve waiting_ci sonucu saklanır", async () => {
  const ctx = setup();
  ctx.gh.control.checkRuns = [{ name: "verify", status: "completed", conclusion: "skipped" }];
  const s = ctx.code.sessions.create(ctx.code.project("p1"), "Panel başlığını yeniden düzenle", { source: "panel" });
  const v = await until(() => { const current = ctx.code.sessions.view(ctx.code.project("p1"), s.id); return current.current?.status === "waiting_ci" && current; });
  assert.ok(v, "atlanan kontrol terminal waiting_ci durumuna geçmeli");
  assert.equal(v.status, "test"); assert.equal(v.canPublish, false); assert.equal(v.current.result.verification.status, "not_run");
  assert.deepEqual(ctx.gh.merged, []);
});

test("Oturum CI yenilemesi bekleyen sonucu korur, aynı SHA yeşil olunca geçmişle birlikte hazır yapar", async () => {
  const ctx = setup(), p = ctx.code.project("p1");
  ctx.gh.control.checkRuns = [{ name: "verify", status: "completed", conclusion: "neutral" }];
  const s = ctx.code.sessions.create(p, "Panel başlığını yeniden düzenle", { source: "panel" });
  const waiting = await until(() => { const v = ctx.code.sessions.view(p, s.id); return v.status === "test" && v; });
  assert.ok(waiting);
  const from = ctx.gh.calls.length, usage = waiting.usage, args = { params: { id: s.id }, body: { expectedSha: waiting.pr.sha } };
  assert.equal((await ctx.call("POST", "/api/agent/sessions/:id/recheck", { ...args, user: null })).status, 401);
  assert.equal((await ctx.call("POST", "/api/agent/sessions/:id/recheck", { ...args, user: { admin: false } })).status, 403);
  assert.equal((await ctx.call("POST", "/api/agent/sessions/:id/recheck", { ...args, body: { expectedSha: "old-sha" } })).status, 409);
  for (const checkRuns of [[], [{ name: "verify", status: "in_progress", conclusion: null }], [{ name: "verify", status: "completed", conclusion: "neutral" }]]) {
    ctx.gh.control.checkRuns = checkRuns;
    const pending = await ctx.call("POST", "/api/agent/sessions/:id/recheck", args);
    assert.equal(pending.status, "test"); assert.equal(pending.canPublish, false); assert.equal(pending.current.result.verification.status, "not_run");
  }
  ctx.gh.control.checkRuns = [{ name: "verify", status: "completed", conclusion: "success" }];
  const ready = await ctx.code.sessions.review(p, s.id, { expectedSha: waiting.pr.sha });
  assert.equal(ready.status, "hazir"); assert.equal(ready.canPublish, true); assert.equal(ready.current.status, "done");
  assert.equal(ready.current.result.status, "pr_ready"); assert.equal(ready.current.result.verification.status, "passed");
  assert.equal(ready.current.events.filter(e => e.t === "result").at(-1).status, "pr_ready");
  const checks = ready.current.events.filter(e => e.t === "activity" && e.event.id === ready.current.id + ":ci");
  assert.equal(checks.at(-1).event.status, "completed"); assert.ok(checks.at(-1).event.seq > checks[0].event.seq);
  assert.deepEqual(ready.usage, usage); assert.deepEqual(ctx.gh.merged, []);
  assert.ok(ctx.gh.calls.slice(from).every(c => c.startsWith("GET ")), "yenileme GitHub'a yazmaz");
  ctx.code.LIVE.delete(ready.current.id);
  const saved = ctx.code.sessions.view(p, s.id);
  assert.equal(saved.current.result.status, "pr_ready"); assert.equal(saved.current.status, "done");
  assert.equal(saved.current.events.filter(e => e.t === "result").at(-1).status, "pr_ready");
});

test("Bağımsız çalışma CI yenilemesi SHA yarışını reddeder ve auto_deploy açıkken bile yalnız incelemeye hazır yapar", async () => {
  const ctx = setup();
  ctx.gh.control.checkRuns = [{ name: "verify", status: "completed", conclusion: "skipped" }];
  const made = await ctx.call("POST", "/api/agent/runs", { user: { id: "u1", admin: true }, body: { project_id: "p1", task: "Panel başlığını yeniden düzenle" } });
  const args = { params: { id: made.id } };
  const waiting = await until(async () => { const v = await ctx.call("GET", "/api/agent/runs/:id", args); return v.status === "waiting_ci" && v; });
  assert.ok(waiting);
  const request = { ...args, body: { expectedSha: waiting.result.pr.sha } }, from = ctx.gh.calls.length;
  assert.equal((await ctx.call("POST", "/api/agent/runs/:id/recheck", { ...request, user: null })).status, 401);
  assert.equal((await ctx.call("POST", "/api/agent/runs/:id/recheck", { ...request, user: { admin: false } })).status, 403);
  assert.equal((await ctx.call("POST", "/api/agent/runs/:id/recheck", { ...request, body: {} })).status, 409);
  ctx.gh.control.checkRuns = [{ name: "verify", status: "completed", conclusion: "success" }];
  ctx.gh.control.onCheck = () => ctx.gh.advance(waiting.result.pr.branch, { "src/other.js": "changed" });
  const stale = await ctx.call("POST", "/api/agent/runs/:id/recheck", request);
  assert.equal(stale.status, 409); assert.equal((await ctx.call("GET", "/api/agent/runs/:id", args)).status, "waiting_ci");
  ctx.gh.control.onCheck = null; ctx.gh.refs[waiting.result.pr.branch] = waiting.result.pr.sha;
  const ready = await ctx.call("POST", "/api/agent/runs/:id/recheck", request);
  assert.equal(ready.status, "done"); assert.equal(ready.result.status, "pr_ready"); assert.equal(ready.result.pr.sha, waiting.result.pr.sha);
  assert.equal(ready.events.filter(e => e.t === "result").at(-1).status, "pr_ready");
  assert.deepEqual(ctx.gh.merged, []); assert.ok(ctx.gh.calls.slice(from).every(c => c.startsWith("GET ")));
});

test("Filo CI yenilemesi yetkiyi yeniden denetler; başarısız kontrol hazır duruma dönmez", async () => {
  const ctx = setup();
  const made = await ctx.call("POST", "/api/admin/fleet/agents", { body: { name: "Kontrol uygulaması" } }), aid = made.agent.id;
  await ctx.call("PUT", "/api/admin/fleet/agents/:id", { params: { id: aid }, body: { devProject: "p1" } });
  const auth = { req: { headers: { authorization: "Bearer " + made.token } } };
  ctx.gh.control.checkRuns = [{ name: "verify", status: "completed", conclusion: "neutral" }];
  const s = await ctx.call("POST", "/api/fleet/dev/sessions", { ...auth, body: { text: "Panel başlığını yeniden düzenle" } });
  const waiting = await until(() => { const v = ctx.code.sessions.view(ctx.code.project("p1"), s.id); return v.status === "test" && v; });
  assert.ok(waiting);
  const args = { ...auth, params: { id: s.id }, body: { expectedSha: waiting.pr.sha } };
  ctx.gh.control.checkRuns = [{ name: "verify", status: "completed", conclusion: "success" }];
  ctx.gh.control.onCheck = () => ctx.call("PUT", "/api/admin/fleet/agents/:id/grants/:cap", { params: { id: aid, cap: "gelistir.oturum" }, body: { mode: "off" } });
  assert.equal((await ctx.call("POST", "/api/fleet/dev/sessions/:id/recheck", args)).status, 403);
  assert.equal(ctx.code.sessions.view(ctx.code.project("p1"), s.id).status, "test");
  ctx.gh.control.onCheck = null;
  ctx.gh.control.checkRuns = [{ name: "verify", status: "completed", conclusion: "failure" }];
  const adminArgs = { params: { id: aid, sid: s.id }, body: { expectedSha: waiting.pr.sha } };
  const failed = await ctx.call("POST", "/api/admin/fleet/agents/:id/sessions/:sid/recheck", adminArgs);
  assert.equal(failed.status, "sorun"); assert.equal(failed.current.status, "failed"); assert.equal(failed.canPublish, false);
  assert.equal(failed.current.result.verification.status, "failed");
  ctx.gh.control.checkRuns = [{ name: "verify", status: "completed", conclusion: "success" }];
  assert.equal((await ctx.call("POST", "/api/admin/fleet/agents/:id/sessions/:sid/recheck", adminArgs)).status, 409);
  assert.deepEqual(ctx.gh.merged, []);
});

test("Yayın anında neutral test sonucu önceki hazır durumuyla birleştirilemez", async () => {
  const ctx = setup(), p = ctx.code.project("p1");
  const s = ctx.code.sessions.create(p, "Panel başlığını yeniden düzenle", { source: "panel" });
  assert.ok(await until(() => ctx.code.sessions.view(p, s.id).canPublish));
  ctx.gh.control.checkRuns = [{ name: "verify", status: "completed", conclusion: "neutral" }];
  await assert.rejects(ctx.code.sessions.publish(p, s.id), error => error.status === 409);
  assert.deepEqual(ctx.gh.merged, []);
});

test("CI yanıtı gecikirken durdurma yalnız ACK verir; PR korunur ve geç success hazır yapmaz", async () => {
  const ctx = setup(), p = ctx.code.project("p1");
  let release, entered = false;
  const delayed = new Promise(resolve => { release = resolve; });
  ctx.gh.control.onCheck = () => { entered = true; return delayed; };
  const s = ctx.code.sessions.create(p, "Panel başlığını yeniden düzenle", { source: "panel" });
  assert.ok(await until(() => entered));
  const ack = ctx.code.sessions.stop(p, s.id);
  assert.equal(ack.cancelRequested, true); assert.equal(ack.current.status, "running");
  assert.equal(ack.current.result, null);
  release();
  const terminal = await until(() => { const value = ctx.code.sessions.view(p, s.id); return value.status === "durduruldu" && value; });
  assert.ok(terminal); assert.equal(terminal.current.status, "cancelled"); assert.equal(terminal.cancelRequested, false);
  assert.equal(terminal.canPublish, false); assert.equal(terminal.pr.number, 1); assert.equal(terminal.pr.sha, null);
  assert.equal(terminal.current.result.pr.number, 1); assert.deepEqual(ctx.gh.merged, []);
  assert.ok(!terminal.current.events.some(e => e.t === "step" && /Testler geçti/.test(e.text)));
  const calls = ctx.gh.calls.length;
  assert.equal((await ctx.call("POST", "/api/agent/runs/:id/recheck", { params: { id: terminal.current.id }, body: { expectedSha: terminal.current.result.pr.sha } })).status, 409);
  assert.equal((await ctx.call("POST", "/api/agent/sessions/:id/recheck", { params: { id: s.id }, body: { expectedSha: terminal.current.result.pr.sha } })).status, 409);
  assert.equal(ctx.gh.calls.length, calls, "iptal edilen çalışma CI okumasıyla tekrar hazır yapılamaz");
});

test("uygulama içi geliştirme: filo anahtarıyla oturum, aynı PR'da devam, ek onaylı yayın", async () => {
  const { gh, call } = setup();
  const made = await call("POST", "/api/admin/fleet/agents", { body: { name: "EczaB2B" } });
  const as = (token) => ({ req: { headers: { authorization: "Bearer " + token } } });
  // geliştirme modu kapalı → 403
  const off = await call("POST", "/api/fleet/dev/sessions", { ...as(made.token), body: { text: "Panel başlığını Kontrol paneli yap" } });
  assert.equal(off.status, 403); assert.match(off.error, /geliştirme modu kapalı/);
  await call("PUT", "/api/admin/fleet/agents/:id", { params: { id: made.agent.id }, body: { devProject: "p1" } });
  // yanlış anahtar → 401
  assert.equal((await call("GET", "/api/fleet/dev", as(made.token.slice(0, -3) + "zzz"))).status, 401);
  // 1) ilk istek: PR açılır, testler geçer, oturum “hazır”; ajan kendisi birleştirmez (proje auto_deploy açık olsa da)
  const s = await call("POST", "/api/fleet/dev/sessions", { ...as(made.token), body: { text: "Panel başlığını Kontrol paneli yap", page: "/panel" } });
  assert.ok(s.id, JSON.stringify(s));
  const v1 = await until(async () => { const v = await call("GET", "/api/fleet/dev/sessions/:id", { ...as(made.token), params: { id: s.id } }); return v.status === "hazir" && v; });
  assert.ok(v1, "oturum hazır olmalı");
  assert.equal(v1.pr.number, 1); assert.deepEqual(gh.merged, [], "ajan kendisi birleştirmedi");
  assert.deepEqual(v1.files.map((f) => f.path), ["src/panel.tsx"]); assert.deepEqual(v1.flags, []);
  assert.equal(v1.page, "/panel"); assert.ok(v1.current.events.some((e) => e.t === "say" && /Başlığı/.test(e.text)), "adımlar canlı görünür");
  // 2) devam isteği: aynı dala eklenir, yeni PR açılmaz; geçiş dosyası “veritabani” uyarısı getirir
  const m = await call("POST", "/api/fleet/dev/sessions/:id/message", { ...as(made.token), params: { id: s.id }, body: { text: "Güncellemeler kaydını da ekle" } });
  assert.ok(!m.error, m.error);
  const v2 = await until(async () => { const v = await call("GET", "/api/fleet/dev/sessions/:id", { ...as(made.token), params: { id: s.id } }); return v.status === "hazir" && v.messages.length === 2 && v.flags.length && v; });
  assert.ok(v2, "devam sonrası hazır");
  assert.equal(gh.pulls.length, 1, "aynı PR"); assert.ok(gh.head(gh.pulls[0].head)["drizzle/migrations/0700_baslik.sql"] && /Kontrol paneli/.test(gh.head(gh.pulls[0].head)["src/panel.tsx"]), "iki değişiklik aynı dalda");
  assert.deepEqual(v2.flags, ["veritabani"]);
  // 3) yayın: onaysız 428, onaylı birleşir; yayın sonrası yeni mesaj kabul edilmez
  const no = await call("POST", "/api/fleet/dev/sessions/:id/publish", { ...as(made.token), params: { id: s.id }, body: {} });
  assert.equal(no.status, 428); assert.match(no.error, /veritabanını/);
  // varsayılan Geliştirici profili: yayın merkez onayıyla → istek oluşur, birleştirme olmaz
  const ask = await call("POST", "/api/fleet/dev/sessions/:id/publish", { ...as(made.token), params: { id: s.id }, body: { confirm: ["veritabani"], by: "nahit@ornek.com" } });
  assert.equal(ask.status, "onay_bekliyor"); assert.deepEqual(gh.merged, [], "merkez onayı olmadan birleşmedi");
  assert.equal(ask.request.kind, "yayin"); assert.deepEqual(ask.request.payload.flags, ["veritabani"]);
  const dec = await call("POST", "/api/admin/fleet/requests/:rid/decide", { params: { rid: String(ask.request.id) }, body: { approve: true, note: "Geçiş dosyasına baktım" } });
  assert.equal(dec.perms.requests[0].status, "tamam"); assert.deepEqual(gh.merged, [1]);
  const pub = await call("GET", "/api/fleet/dev/sessions/:id", { ...as(made.token), params: { id: s.id } });
  assert.equal(pub.status, "birlestirildi"); assert.match(pub.deploy, /Canlı yayın doğrulanmadı/); assert.match(pub.publishedBy, /n\*\*\*@ornek\.com · merkez onayı: Yönetici/);
  assert.match((await call("POST", "/api/fleet/dev/sessions/:id/message", { ...as(made.token), params: { id: s.id }, body: { text: "Bir şey daha ekle lütfen" } })).error, /kapandı/);
  // merkez görür: filo olayları ve oturum listesi
  const d = await call("GET", "/api/admin/fleet/agents/:id", { params: { id: made.agent.id } });
  assert.equal(d.dev.project.repo, "o/r"); assert.equal(d.dev.sessions[0].status, "birlestirildi");
  assert.ok(d.events.some((e) => /Geliştirme başladı/.test(e.text)) && d.events.some((e) => /birleştirildi; canlı yayın doğrulanmadı/i.test(e.text)));
  assert.ok(!d.events.some((e) => /yayına alındı/i.test(e.text)), "birleştirme canlı yayın olarak bildirilmez");
  // 4) vazgeç: PR kapanır
  const s2 = await call("POST", "/api/fleet/dev/sessions", { ...as(made.token), body: { text: "Panel başlığını tekrar değiştir" } });
  await until(async () => (await call("GET", "/api/fleet/dev/sessions/:id", { ...as(made.token), params: { id: s2.id } })).status === "hazir");
  const c = await call("POST", "/api/fleet/dev/sessions/:id/close", { ...as(made.token), params: { id: s2.id } });
  assert.equal(c.status, "kapali"); assert.equal(gh.pulls[1].state, "closed");
  // başka projenin oturumuna erişilemez
  assert.equal((await call("GET", "/api/fleet/dev/sessions/:id", { ...as(made.token), params: { id: "yok" } })).status, 404);
});

test("yetki: oturum uçları proje anahtarı ya da Gitmapp yöneticisi ister", async () => {
  const { db, call } = setup();
  const key = "gma_" + "k".repeat(30);
  db.prepare("UPDATE agent_projects SET key_hash=? WHERE id='p1'").run(crypto.createHash("sha256").update(key).digest("hex"));
  const anon = await call("GET", "/api/agent/sessions", { user: null, url: new URL("http://x/?project=p1") });
  assert.equal(anon.status, 401);
  const member = await call("GET", "/api/agent/sessions", { user: { admin: false }, url: new URL("http://x/?project=p1") });
  assert.equal(member.status, 403);
  assert.equal((await call("GET", "/api/agent/sessions", { user: null, req: { headers: { "x-gitmapp-agent-key": "gma_yanlis" } } })).status, 401);
  const s = await call("POST", "/api/agent/sessions", { user: null, req: { headers: { "x-gitmapp-agent-key": key } }, body: { text: "Panel başlığını Kontrol paneli yap", page: "/panel" } });
  assert.ok(s.id && s.source === "oti", JSON.stringify(s));
  const list = await call("GET", "/api/agent/sessions", { user: null, req: { headers: { "x-gitmapp-agent-key": key } } });
  assert.equal(list.sessions.length, 1);
  await until(async () => (await call("GET", "/api/agent/sessions/:id", { user: null, req: { headers: { "x-gitmapp-agent-key": key } }, params: { id: s.id } })).status === "hazir");
});


test("yetki çerçevesi: varsayılan ret, kipler, günlük sınır, süre, istek ve karar; her olay merkezde", async () => {
  const { db, call } = setup();
  const made = await call("POST", "/api/admin/fleet/agents", { body: { name: "EczaB2B" } });
  const as = (token) => ({ req: { headers: { authorization: "Bearer " + token } } });
  const id = made.agent.id; const ev = async () => (await call("GET", "/api/admin/fleet/agents/:id", { params: { id } })).events.map((e) => e.text).join("\n");
  // yeni proje: yalnız izleme
  let d = await call("GET", "/api/admin/fleet/agents/:id", { params: { id } });
  assert.equal(d.perms.grants["izle.sinyal"].mode, "on"); assert.equal(d.perms.grants["gelistir.oturum"].mode, "off"); assert.equal(d.perms.grants["yayin.kod"].mode, "off");
  // geliştirme modu açılınca Geliştirici profili; sonra oturum kapatılırsa 403 ve kayıt
  await call("PUT", "/api/admin/fleet/agents/:id", { params: { id }, body: { devProject: "p1" } });
  d = await call("GET", "/api/admin/fleet/agents/:id", { params: { id } });
  assert.equal(d.perms.grants["gelistir.oturum"].mode, "on"); assert.equal(d.perms.grants["yayin.kod"].mode, "ask"); assert.equal(d.perms.grants["gelistir.oturum"].limit, 20);
  await call("PUT", "/api/admin/fleet/agents/:id/grants/:cap", { params: { id, cap: "gelistir.oturum" }, body: { mode: "off" } });
  const denied = await call("POST", "/api/fleet/dev/sessions", { ...as(made.token), body: { text: "Panel başlığını Kontrol paneli yap" } });
  assert.equal(denied.status, 403); assert.match(denied.error, /merkezden yetki gerekiyor: Geliştirme isteği gönderme/);
  assert.match(await ev(), /Yetki yok: Geliştirme isteği gönderme/);
  // veritabanı yayını “açık” verilemez (yalnız kapalı ya da merkez onayıyla)
  assert.match((await call("PUT", "/api/admin/fleet/agents/:id/grants/:cap", { params: { id, cap: "yayin.veritabani" }, body: { mode: "on" } })).error, /bu seçenek yok/);
  // ajan yetki ister → merkez onaylar → kip ve süre uygulanır
  const req = await call("POST", "/api/fleet/permissions/request", { ...as(made.token), body: { cap: "gelistir.oturum", reason: "Sipariş ekranında küçük düzeltmeler", mode: "on" } });
  assert.equal(req.status, "bekliyor");
  assert.equal((await call("GET", "/api/admin/fleet")).totals.requests, 1);
  // ajan kendi yetkisini değiştiremez: yönetici ucu ajan anahtarını kabul etmez (yalnız /api/admin/ altında, yönetici oturumu ister)
  d = await call("POST", "/api/admin/fleet/requests/:rid/decide", { params: { rid: String(req.id) }, body: { approve: true } });
  assert.equal(d.perms.grants["gelistir.oturum"].mode, "on"); assert.match(await ev(), /Yetki istendi: Geliştirme isteği gönderme/); assert.match(await ev(), /Onaylandı: Geliştirme isteği gönderme/);
  // “merkez onayıyla” kipinde geliştirme isteği onaya düşer, onaylanınca merkez başlatır
  await call("PUT", "/api/admin/fleet/agents/:id/grants/:cap", { params: { id, cap: "gelistir.oturum" }, body: { mode: "ask", limit: 2 } });
  const pend = await call("POST", "/api/fleet/dev/sessions", { ...as(made.token), body: { text: "Panel başlığını Kontrol paneli yap", page: "/panel" } });
  assert.equal(pend.status, "onay_bekliyor"); assert.equal(pend.request.kind, "oturum");
  const ok = await call("POST", "/api/admin/fleet/requests/:rid/decide", { params: { rid: String(pend.request.id) }, body: { approve: true } });
  assert.match(ok.perms.requests.find((r) => r.id === pend.request.id).result, /^Oturum: /);
  assert.equal(ok.dev.sessions.length, 1); assert.equal(ok.dev.sessions[0].page, "/panel");
  // reddedilen istek iş yapmaz
  const p2 = await call("POST", "/api/fleet/dev/sessions", { ...as(made.token), body: { text: "Bütün sayfaları baştan tasarla lütfen" } });
  await call("POST", "/api/admin/fleet/requests/:rid/decide", { params: { rid: String(p2.request.id) }, body: { approve: false, note: "Çok geniş" } });
  assert.equal((await call("GET", "/api/admin/fleet/agents/:id", { params: { id } })).dev.sessions.length, 1); assert.match(await ev(), /Reddedildi: .*Not: Çok geniş/);
  // günlük sınır: 2 kullanım doldu → 429
  const lim = await call("POST", "/api/fleet/dev/sessions", { ...as(made.token), body: { text: "Bir şey daha değiştir lütfen" } });
  assert.equal(lim.status, 429); assert.match(lim.error, /hakkı doldu \(2\)/);
  // süreli yetki dolunca kapanır
  await call("PUT", "/api/admin/fleet/agents/:id/grants/:cap", { params: { id, cap: "gelistir.is_akisi" }, body: { mode: "on", days: 1 } });
  d = await call("GET", "/api/admin/fleet/agents/:id", { params: { id } }); assert.ok(d.perms.grants["gelistir.is_akisi"].expires);
  db.prepare("UPDATE fleet_grants SET expires=datetime('now','-1 minute') WHERE agent_id=? AND cap='gelistir.is_akisi'").run(id);
  d = await call("GET", "/api/admin/fleet/agents/:id", { params: { id } }); assert.equal(d.perms.grants["gelistir.is_akisi"].mode, "off"); assert.match(await ev(), /Süresi doldu: Sunucu iş akışı çalıştırma/);
  // başka ajanın oturumu görünmez
  const other = await call("POST", "/api/admin/fleet/agents", { body: { name: "Başka" } });
  await call("PUT", "/api/admin/fleet/agents/:id", { params: { id: other.agent.id }, body: { devProject: "p1" } });
  assert.equal((await call("GET", "/api/fleet/dev", as(other.token))).sessions.length, 0);
  assert.equal((await call("GET", "/api/fleet/dev/sessions/:id", { ...as(other.token), params: { id: ok.dev.sessions[0].id } })).status, 404);
  // izleme yetkisi kapalıysa sinyal 403, komut gönderilemez
  await call("PUT", "/api/admin/fleet/agents/:id/grants/:cap", { params: { id, cap: "izle.sinyal" }, body: { mode: "off" } });
  assert.equal((await call("POST", "/api/fleet/report", { ...as(made.token), body: { counts: {}, rules: [] } })).status, 403);
  await call("PUT", "/api/admin/fleet/agents/:id/grants/:cap", { params: { id, cap: "merkez.komut" }, body: { mode: "off" } });
  assert.match((await call("POST", "/api/admin/fleet/agents/:id/cmd", { params: { id }, body: { op: "scan" } })).error, /merkez komutlarını kabul etmiyor/);
});

test("v6.18: uygulama kimliği, notlar ajana gider, merkezden izleme ve yönlendirme kayda geçer", async () => {
  const { call, prompts } = setup();
  const made = await call("POST", "/api/admin/fleet/agents", { body: { name: "EczaB2B" } });
  const as = (token) => ({ req: { headers: { authorization: "Bearer " + token } } });
  const id = made.agent.id;
  await call("PUT", "/api/admin/fleet/agents/:id", { params: { id }, body: { devProject: "p1" } });
  // uygulama kimliği sinyalle gelir; http adresi kabul edilmez
  const rep = await call("POST", "/api/fleet/report", { ...as(made.token), body: { counts: { open: 0 }, rules: [], interval: 120, version: "abc", app: { name: "EczaB2B", url: "https://eczab2b.com/panel", assistant: "Oti Yönetim", stack: "TanStack Start · Supabase", features: ["Sipariş", { name: "Fatura", desc: "e-Fatura ve iade" }] } } });
  assert.ok(rep.ok, JSON.stringify(rep));
  let d = await call("GET", "/api/admin/fleet/agents/:id", { params: { id } });
  assert.equal(d.agent.app.name, "EczaB2B"); assert.equal(d.agent.siteUrl, "https://eczab2b.com"); assert.equal(d.agent.app.features[1].desc, "e-Fatura ve iade");
  assert.match((await call("PUT", "/api/admin/fleet/agents/:id", { params: { id }, body: { siteUrl: "http://kotu.test" } })).error, /https/);
  // oturum + uygulamadan not
  const s = await call("POST", "/api/fleet/dev/sessions", { ...as(made.token), body: { text: "Panel başlığını Kontrol paneli yap", page: "/panel" } });
  await until(async () => (await call("GET", "/api/fleet/dev/sessions/:id", { ...as(made.token), params: { id: s.id } })).status === "hazir");
  const n = await call("POST", "/api/fleet/dev/sessions/:id/note", { ...as(made.token), params: { id: s.id }, body: { text: "Başlık mobilde tek satıra sığsın" } });
  assert.equal(n.notes[0].author, "uygulama");
  // merkez izler, not bırakır ve yönlendirir; yönlendirme devam isteği olur ve notlar ajana gider
  const mv = await call("GET", "/api/admin/fleet/agents/:id/sessions/:sid", { params: { id, sid: s.id } });
  assert.equal(mv.notes.length, 1); assert.ok(mv.current.events.length > 0, "merkez canlı adımları görür");
  await call("POST", "/api/admin/fleet/agents/:id/sessions/:sid/note", { params: { id, sid: s.id }, body: { text: "Sürüm notunu da ekle" } });
  const ys = await call("POST", "/api/admin/fleet/agents/:id/sessions/:sid/message", { params: { id, sid: s.id }, body: { text: "Güncellemeler kaydını da ekle lütfen" } });
  assert.ok(!ys.error, ys.error);
  const v2 = await until(async () => { const v = await call("GET", "/api/admin/fleet/agents/:id/sessions/:sid", { params: { id, sid: s.id } }); return v.status === "hazir" && v.messages.length === 2 && v; });
  assert.ok(v2, "yönlendirme sonrası hazır");
  assert.deepEqual(v2.notes.map((x) => x.author), ["uygulama", "merkez"]);
  assert.equal(v2.messages[1].text, "Güncellemeler kaydını da ekle lütfen", "kullanıcıya ham istek görünür");
  assert.match(prompts.at(-1), /DEVAM İSTEĞİ[\s\S]*Bu geliştirme için bırakılan notlar[\s\S]*mobilde tek satıra[\s\S]*Sürüm notunu/, "notlar ajana bağlam olarak gitti");
  d = await call("GET", "/api/admin/fleet/agents/:id", { params: { id } });
  const ev = d.events.map((e) => e.text).join("\n");
  assert.match(ev, /Not \(.*\): Başlık mobilde/); assert.match(ev, /Merkez notu \(Yönetici\): Sürüm notunu/); assert.match(ev, /Merkez yönlendirmesi \(Yönetici\): Güncellemeler/);
  // başka ajanın oturumu merkez ucunda da görünmez
  const other = await call("POST", "/api/admin/fleet/agents", { body: { name: "Başka" } });
  await call("PUT", "/api/admin/fleet/agents/:id", { params: { id: other.agent.id }, body: { devProject: "p1" } });
  assert.equal((await call("GET", "/api/admin/fleet/agents/:id/sessions/:sid", { params: { id: other.agent.id, sid: s.id } })).status, 404);
});

test("v6.19: geliştirmenin harcaması (model, token, kredi, $) ve ajanın önerileri görünür", async () => {
  const { call } = setup();
  const made = await call("POST", "/api/admin/fleet/agents", { body: { name: "EczaB2B" } });
  const as = { req: { headers: { authorization: "Bearer " + made.token } } };
  await call("PUT", "/api/admin/fleet/agents/:id", { params: { id: made.agent.id }, body: { devProject: "p1" } });
  const s = await call("POST", "/api/fleet/dev/sessions", { ...as, body: { text: "Panel başlığını Kontrol paneli yap" } });
  const v = await until(async () => { const x = await call("GET", "/api/fleet/dev/sessions/:id", { ...as, params: { id: s.id } }); return x.status === "hazir" && x; });
  assert.deepEqual(v.usage.models, ["claude-sonnet-5-5"]); assert.equal(v.usage.tokens, 300); assert.equal(v.usage.credits, 1.5); assert.equal(v.usage.usd, 0.0125); assert.equal(v.usage.runs, 1);
  assert.deepEqual(v.suggestions, ["Başlığa sayfa açıklaması ekleyebiliriz", "Mobilde başlığı kısaltabiliriz"]);
  const d = await call("GET", "/api/admin/fleet/agents/:id", { params: { id: made.agent.id } });
  assert.equal(d.dev.sessions[0].usage.credits, 1.5, "merkez listesinde harcama var");
});

async function readyFleet(ctx) {
  const made = await ctx.call("POST", "/api/admin/fleet/agents", { body: { name: "EczaB2B" } });
  const as = { req: { headers: { authorization: "Bearer " + made.token } } };
  await ctx.call("PUT", "/api/admin/fleet/agents/:id", { params: { id: made.agent.id }, body: { devProject: "p1" } });
  const s = await ctx.call("POST", "/api/fleet/dev/sessions", { ...as, body: { text: "Panel başlığını Kontrol paneli yap" } });
  const v = await until(async () => { const x = await ctx.call("GET", "/api/fleet/dev/sessions/:id", { ...as, params: { id: s.id } }); return ["hazir", "sorun"].includes(x.status) && x; });
  assert.ok(v, "çalıştırma sonuçlanmalı");
  return { made, as, s, v };
}

test("PR dosyaları alınamazsa hazır sayılmaz; hata görünür ve aynı PR'da devam edilebilir", async () => {
  const ctx = setup(); ctx.gh.control.filesStatus = 503;
  const { as, s, v } = await readyFleet(ctx);
  assert.equal(v.status, "sorun"); assert.equal(v.canPublish, false); assert.equal(v.pr.number, 1); assert.equal(v.pr.sha, null);
  assert.match(v.current.result.error, /PR dosyaları başarısız/);
  const blocked = await ctx.call("POST", "/api/fleet/dev/sessions/:id/publish", { ...as, params: { id: s.id }, body: { confirm: ["veritabani", "hassas"] } });
  assert.equal(blocked.status, 409); assert.deepEqual(ctx.gh.merged, []);
  ctx.gh.control.filesStatus = 200;
  await ctx.call("POST", "/api/fleet/dev/sessions/:id/message", { ...as, params: { id: s.id }, body: { text: "Güncellemeler kaydını da ekle" } });
  const recovered = await until(async () => { const x = await ctx.call("GET", "/api/fleet/dev/sessions/:id", { ...as, params: { id: s.id } }); return x.status === "hazir" && x; });
  assert.equal(ctx.gh.pulls.length, 1, "hata yeni bir dal/PR üretmedi"); assert.equal(recovered.pr.number, 1); assert.ok(recovered.pr.sha);
  assert.deepEqual(recovered.flags, ["veritabani"]);
});

test("100 dosyayı aşan PR ve adı değişen hassas dosya tam incelenir", async () => {
  const ctx = setup();
  ctx.gh.control.extraFiles = [...Array.from({ length: 99 }, (_, i) => ({ filename: `docs/konu-${i}.md`, status: "added" })),
    { filename: "drizzle/migrations/0710_test.sql", status: "added" },
    { filename: "src/yeni-modul.ts", previous_filename: "src/payments.ts", status: "renamed" }];
  const { as, s, v } = await readyFleet(ctx);
  assert.equal(v.status, "hazir"); assert.equal(v.files.length, 102); assert.deepEqual(v.flags, ["veritabani", "hassas"]);
  const missing = await ctx.call("POST", "/api/fleet/dev/sessions/:id/publish", { ...as, params: { id: s.id }, body: { confirm: ["veritabani"] } });
  assert.equal(missing.status, 428); assert.match(missing.error, /ödeme, fatura ya da yetki/); assert.deepEqual(ctx.gh.merged, []);
});

test("yayın öncesi dosya kanıtı yeniden alınır; GitHub hatasında birleşmez", async () => {
  const ctx = setup(); const { as, s } = await readyFleet(ctx);
  ctx.gh.control.filesStatus = 503;
  const out = await ctx.call("POST", "/api/fleet/dev/sessions/:id/publish", { ...as, params: { id: s.id } });
  assert.match(out.error, /PR dosyaları başarısız/); assert.deepEqual(ctx.gh.merged, []);
  assert.equal(ctx.db.prepare("SELECT COUNT(*) n FROM fleet_requests WHERE kind='yayin'").get().n, 0, "kanıtsız yayın onayı oluşturulmadı");
});

test("dışarıdan yeni commit gelirse eski yeşil testle yayın yapılamaz", async () => {
  const ctx = setup(); const { as, s, v } = await readyFleet(ctx);
  const newSha = ctx.gh.advance(v.branch, { "src/payments.ts": "export const limit = 999;" });
  assert.notEqual(newSha, v.pr.sha);
  const out = await ctx.call("POST", "/api/fleet/dev/sessions/:id/publish", { ...as, params: { id: s.id }, body: { confirm: ["hassas"] } });
  assert.equal(out.status, 409); assert.match(out.error, /son incelemeden sonra değişti/); assert.deepEqual(ctx.gh.merged, []);
});

test("inceleme ile birleştirme arasında commit değişirse SHA kilidi yayını engeller", async () => {
  const ctx = setup(); const { s, v } = await readyFleet(ctx);
  ctx.gh.control.beforeMerge = (pr) => { ctx.gh.advance(pr.head, { "src/sonradan.ts": "export const changed = true;" }); };
  const out = await ctx.call("POST", "/api/agent/sessions/:id/publish", { params: { id: s.id } });
  assert.match(out.error, /Head branch was modified/); assert.equal(ctx.gh.control.mergeBodies[0].sha, v.pr.sha); assert.deepEqual(ctx.gh.merged, []);
});

test("merkezdeki yayın onayı yalnız istendiği PR sürümü için geçerlidir", async () => {
  const ctx = setup(); const { as, s, v } = await readyFleet(ctx);
  const pending = await ctx.call("POST", "/api/fleet/dev/sessions/:id/publish", { ...as, params: { id: s.id } });
  assert.equal(pending.status, "onay_bekliyor"); assert.equal(pending.request.payload.pr.sha, v.pr.sha);
  await ctx.call("POST", "/api/fleet/dev/sessions/:id/message", { ...as, params: { id: s.id }, body: { text: "Güncellemeler kaydını da ekle" } });
  await until(async () => { const x = await ctx.call("GET", "/api/fleet/dev/sessions/:id", { ...as, params: { id: s.id } }); return x.status === "hazir" && x.messages.length === 2 && x; });
  const decision = await ctx.call("POST", "/api/admin/fleet/requests/:rid/decide", { params: { rid: String(pending.request.id) }, body: { approve: true } });
  const record = decision.perms.requests.find((r) => r.id === pending.request.id);
  assert.equal(record.status, "hata"); assert.match(record.result, /Onaydan sonra taslak değişti/); assert.deepEqual(ctx.gh.merged, []);
});

test("bekleyen işin proje/yetki bağlamı değişirse eski merkez onayı yürütülmez", async () => {
  const ctx = setup(); const { as, made, s } = await readyFleet(ctx);
  const pending = await ctx.call("POST", "/api/fleet/dev/sessions/:id/publish", { ...as, params: { id: s.id } });
  await ctx.call("PUT", "/api/admin/fleet/agents/:id/grants/:cap", { params: { id: made.agent.id, cap: "yayin.kod" }, body: { mode: "off" } });
  const denied = await ctx.call("POST", "/api/admin/fleet/requests/:rid/decide", { params: { rid: String(pending.request.id) }, body: { approve: true } });
  assert.match(denied.perms.requests.find((r) => r.id === pending.request.id).result, /merkezden yetki gerekiyor/); assert.deepEqual(ctx.gh.merged, []);
  await ctx.call("PUT", "/api/admin/fleet/agents/:id/grants/:cap", { params: { id: made.agent.id, cap: "gelistir.oturum" }, body: { mode: "ask" } });
  const task = await ctx.call("POST", "/api/fleet/dev/sessions", { ...as, body: { text: "Başka bir panel hazırla lütfen" } });
  ctx.db.prepare("INSERT INTO agent_projects(id,owner_id,repo,branch,test_check) VALUES('p2','u1','o/r','main','verify')").run();
  await ctx.call("PUT", "/api/admin/fleet/agents/:id", { params: { id: made.agent.id }, body: { devProject: "p2" } });
  const retargeted = await ctx.call("POST", "/api/admin/fleet/requests/:rid/decide", { params: { rid: String(task.request.id) }, body: { approve: true } });
  assert.match(retargeted.perms.requests.find((r) => r.id === task.request.id).result, /bağlı proje değişti/);
  assert.equal(ctx.db.prepare("SELECT COUNT(*) n FROM agent_sessions WHERE project_id='p2'").get().n, 0);
});

test("yayın kontrolü sürerken yetki kaldırılırsa birleştirmeden önce yeniden denetlenir", async () => {
  const ctx = setup(); const { as, made, s } = await readyFleet(ctx);
  await ctx.call("PUT", "/api/admin/fleet/agents/:id/grants/:cap", { params: { id: made.agent.id, cap: "yayin.kod" }, body: { mode: "on" } });
  ctx.gh.control.onCheck = () => { ctx.db.prepare("DELETE FROM fleet_grants WHERE agent_id=? AND cap='yayin.kod'").run(made.agent.id); };
  const out = await ctx.call("POST", "/api/fleet/dev/sessions/:id/publish", { ...as, params: { id: s.id } });
  assert.equal(out.status, 403); assert.match(out.error, /merkezden yetki gerekiyor/); assert.deepEqual(ctx.gh.merged, []);
});
