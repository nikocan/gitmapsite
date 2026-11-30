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
    if (m === "GET" && (x = p.match(/^\/pulls\/(\d+)\/files$/))) { const pr = pulls[x[1] - 1]; const head = commits[refs[pr.head]].files; const base = commits[refs.main].files; return json(200, Object.keys(head).filter((k) => head[k] !== base[k]).map((filename) => ({ filename, status: base[filename] == null ? "added" : "modified", additions: 1, deletions: 0 }))); }
    if (m === "GET" && /^\/commits\/.+\/check-runs$/.test(p)) return json(200, { check_runs: [{ name: "verify", status: "completed", conclusion: "success" }] });
    if (m === "PUT" && (x = p.match(/^\/pulls\/(\d+)\/merge$/))) { const pr = pulls[x[1] - 1]; merged.push(pr.number); pr.state = "merged"; refs.main = refs[pr.head]; return json(200, { sha: refs.main }); }
    if (m === "PATCH" && (x = p.match(/^\/pulls\/(\d+)$/))) { pulls[x[1] - 1].state = b.state; return json(200, {}); }
    return json(404, { message: "fake: " + m + " " + p });
  };
  return { fetchImpl, refs, commits, pulls, merged, calls, head: (br) => commits[refs[br]].files };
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
    ilk: [{ say: "Paneli okuyorum", action: { type: "read", path: "src/panel.tsx" } }, { say: "Başlığı değiştiriyorum", action: { type: "edit", path: "src/panel.tsx", old: "'Panel'", new: "'Kontrol paneli'" } }, { say: "Hazır", action: { type: "finish", title: "Panel başlığı", summary: "Panel başlığı “Kontrol paneli” oldu." } }],
    devam: [{ say: "Kaydı ekliyorum", action: { type: "write", path: "drizzle/migrations/0700_baslik.sql", content: "insert into release_notes(title) values('Panel başlığı');" } }, { say: "Hazır", action: { type: "finish", title: "Sürüm notu", summary: "Güncellemeler kaydı eklendi." } }],
    tekrar: [{ say: "Değiştiriyorum", action: { type: "edit", path: "src/panel.tsx", old: "'Kontrol paneli'", new: "'Yönetim paneli'" } }, { say: "Hazır", action: { type: "finish", title: "Başlık", summary: "Başlık değişti." } }],
  };
  const llmFor = async () => { let i = -1, sc = null; return async (msgs) => { if (!sc) sc = /DEVAM İSTEĞİ/.test(msgs[1].content) ? script.devam : /tekrar/.test(msgs[1].content) ? script.tekrar : script.ilk; i++; return JSON.stringify(sc[Math.min(i, sc.length - 1)]); }; };
  const code = registerCodeAgent({ db, route, need, isAdmin: (u) => !!u?.admin, rid: (n = 12) => crypto.randomBytes(n).toString("hex").slice(0, n), encKey: (x) => x, decKey: (x) => x, llmFor, userById: () => ({ github_token: "ghp_test" }), fetchImpl: gh.fetchImpl, pollMs: 0 });
  db.prepare("INSERT INTO agent_projects(id,owner_id,repo,branch,test_check,deploy_workflow,auto_deploy) VALUES('p1','u1','o/r','main','verify','',1)").run();
  const core = registerCoreAgent({ db, route, need, mailReady: () => true });
  const fleet = registerFleet({ db, route, need, core, dev: code, hubUrl: "https://hub.test", env: { FLEET_MS: "3600000", FLEET_FIRST_MS: "3600000" } });
  const admin = { admin: true, name: "Yönetici" };
  const call = async (m, p, args = {}) => { try { return await routes[m + " " + p]({ params: {}, body: {}, url: new URL("http://x/"), user: admin, req: { headers: {} }, ...args }); } catch (e) { return { error: e.message, status: e.status }; } };
  return { gh, db, code, fleet, call };
}
const until = async (fn, ms = 4000) => { const end = Date.now() + ms; let v; while (Date.now() < end) { v = await fn(); if (v) return v; await new Promise((r) => setTimeout(r, 20)); } return v; };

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
  const pub = await call("POST", "/api/fleet/dev/sessions/:id/publish", { ...as(made.token), params: { id: s.id }, body: { confirm: ["veritabani"], by: "nahit@ornek.com" } });
  assert.equal(pub.status, "yayinda"); assert.deepEqual(gh.merged, [1]); assert.equal(pub.publishedBy, "n***@ornek.com");
  assert.match((await call("POST", "/api/fleet/dev/sessions/:id/message", { ...as(made.token), params: { id: s.id }, body: { text: "Bir şey daha ekle lütfen" } })).error, /kapandı/);
  // merkez görür: filo olayları ve oturum listesi
  const d = await call("GET", "/api/admin/fleet/agents/:id", { params: { id: made.agent.id } });
  assert.equal(d.dev.project.repo, "o/r"); assert.equal(d.dev.sessions[0].status, "yayinda");
  assert.ok(d.events.some((e) => /Geliştirme başladı/.test(e.text)) && d.events.some((e) => /Yayına alındı/.test(e.text)));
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
