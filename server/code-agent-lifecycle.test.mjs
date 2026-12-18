import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import crypto from "node:crypto";
import { githubPort, registerCodeAgent, runAgent, runScriptLocal } from "./code-agent.mjs";

const json = (data, status = 200) => ({ ok: status < 300, status, text: async () => JSON.stringify(data) });
const project = { repo: "owner/app", branch: "main", workflows: [], test_check: "verify", auto_deploy: true, deploy_workflow: "" };
const write = { action: { type: "write", path: "src/app.js", content: "export const value = 2;" } };
const finish = { action: { type: "finish", title: "Başlığı düzelt", summary: "Başlık güncellendi." } };
function engineGh(check = async () => ({ state: "success" })) {
  return {
    writes: [], merges: [],
    tree: async () => [], read: async () => "",
    async commitAndPR(value) { this.writes.push(value); return { number: 5, sha: "reviewed-sha", url: "https://github.com/owner/app/pull/5", branch: value.branch }; },
    check,
    async merge(...args) { this.merges.push(args); return "merged-sha"; },
  };
}
function runner(gh, llm, extra = {}) {
  const events = [];
  return { events, run: () => runAgent({ project, task: "Başlığı sadeleştir ve testleri kontrol et", gh, llm, emit: e => events.push(e), ask: async () => ({}), pollMs: 0, ciTimeoutMs: 10, sleep: async () => {}, ...extra }) };
}
const sequence = (...steps) => { let i = 0; return async () => JSON.stringify(steps[i++]); };

test("GitHub yalnız tamamlanmış success sonucunu geçti sayar", async () => {
  for (const [conclusion, expected] of [["success", "success"], ["neutral", "unverified"], ["skipped", "unverified"], [null, "unverified"], ["failure", "failure"], ["cancelled", "failure"]]) {
    const gh = githubPort({ token: "test", repo: "owner/app", base: "main", fetchImpl: async () => json({ check_runs: [{ name: "verify", id: 1, status: "completed", conclusion }] }) });
    assert.equal((await gh.check("sha", "verify")).state, expected, String(conclusion));
  }
  const gh = githubPort({ token: "test", repo: "owner/app", base: "main", fetchImpl: async () => json({ check_runs: [{ name: "other", status: "completed", conclusion: "success" }] }) });
  assert.equal((await gh.check("sha", "verify")).state, "missing", "başka bir başarılı kontrol gerekli testin yerine geçmez");
});

test("İlk 100 kontrol başarılı olsa da sonraki sayfadaki hata yayını engeller", async () => {
  const seen = [];
  const gh = githubPort({ token: "test", repo: "owner/app", base: "main", fetchImpl: async url => {
    seen.push(url);
    return json({ total_count: 101, check_runs: url.includes("page=2") ? [{ id: 101, name: "last", status: "completed", conclusion: "failure" }] : Array.from({ length: 100 }, (_, i) => ({ id: i + 1, name: "job-" + i, status: "completed", conclusion: "success" })) });
  } });
  assert.equal((await gh.check("sha", "")).state, "failure");
  assert.equal(seen.length, 2);
});

test("Dosya yüklenirken iptal edilirse geç yanıt yeni ağaç, dal veya PR oluşturamaz", async () => {
  const controller = new AbortController(), calls = [];
  const gh = githubPort({ token: "test", repo: "owner/app", base: "main", signal: controller.signal, fetchImpl: async (url, options) => {
    calls.push(options.method + " " + new URL(url).pathname);
    assert.equal(options.signal, controller.signal);
    if (url.includes("/git/ref/")) return json({ object: { sha: "base-sha" } });
    if (url.includes("/git/commits/")) return json({ tree: { sha: "base-tree" } });
    if (url.endsWith("/git/blobs")) { controller.abort(); return json({ sha: "uploaded-blob" }, 201); }
    throw new Error("İptalden sonra başlatılan işlem: " + url);
  } });
  await assert.rejects(gh.commitAndPR({ branch: "fix/test", files: { "src/app.js": "content" }, title: "Test", body: "" }), { name: "AbortError" });
  assert.equal(calls.length, 3);
  assert.ok(calls.every(x => !/\/git\/refs$|\/git\/trees$|\/pulls$/.test(x)));
});

test("Durdurmadan sonra gelen finish yanıtı dosyaları GitHub'a yazmaz", async () => {
  let cancelled = false, calls = 0;
  const gh = engineGh();
  const task = runner(gh, async () => { if (++calls === 1) return JSON.stringify(write); cancelled = true; return JSON.stringify(finish); }, { cancelled: () => cancelled, runId: "late-model" });
  const result = await task.run();
  assert.equal(result.status, "cancelled"); assert.equal(gh.writes.length, 0); assert.equal(gh.merges.length, 0);
  assert.ok(task.events.some(e => e.t === "activity" && e.event.tool === "model" && e.event.status === "cancelled"));
  assert.equal(result.verification.checks[0].status, "not_run");
});

test("CI success yanıtı beklenirken iptal edilirse PR birleşmez", async () => {
  let cancelled = false;
  const gh = engineGh(async () => { cancelled = true; return { state: "success" }; });
  const task = runner(gh, sequence(write, finish), { cancelled: () => cancelled });
  const result = await task.run();
  assert.equal(result.status, "cancelled"); assert.equal(result.pr.number, 5);
  assert.equal(gh.writes.length, 1); assert.equal(gh.merges.length, 0);
  assert.ok(!task.events.some(e => e.t === "step" && /Testler geçti/.test(e.text)));
  assert.equal(result.verification.checks[0].status, "not_run");
});

test("Eksik veya atlanmış CI sonucu waiting_ci kalır; başarı ve merge üretilmez", async () => {
  for (const state of ["missing", "unverified", "running"]) {
    const gh = engineGh(async () => ({ state }));
    const task = runner(gh, sequence(write, finish));
    const result = await task.run();
    assert.equal(result.status, "waiting_ci", state); assert.equal(result.verification.status, "not_run");
    assert.equal(gh.merges.length, 0); assert.equal(gh.writes.length, 1);
    assert.ok(task.events.some(e => e.t === "activity" && e.event.tool === "checks" && e.event.status === "waiting"));
  }
});

test("Kısmi çalışma sonrası sağlayıcı hatası tamamlandı veya PR hazır sayılmaz", async () => {
  let calls = 0;
  const gh = engineGh();
  const task = runner(gh, async () => { if (++calls === 1) return JSON.stringify(write); throw new Error("Sağlayıcı bağlantısı kesildi"); });
  const result = await task.run();
  assert.equal(result.status, "failed"); assert.match(result.error, /bağlantısı kesildi/); assert.equal(gh.writes.length, 0);
  assert.ok(task.events.some(e => e.t === "activity" && e.event.tool === "write" && e.event.status === "completed"));
  assert.ok(task.events.some(e => e.t === "activity" && e.event.tool === "model" && e.event.status === "failed"));
  assert.ok(result.activities.every(e => e.status !== "running"));
});

test("Merge aynı test edilmiş SHA'yı kullanır ve yayın kanıtı olmadan canlı demeden biter", async () => {
  const gh = engineGh(), task = runner(gh, sequence(write, finish), { runId: "review-run" });
  const result = await task.run();
  assert.equal(result.status, "merged"); assert.equal(gh.merges[0][2], "reviewed-sha");
  assert.match(result.note, /Canlı yayın doğrulanmadı/);
  assert.equal(result.verification.checks.find(x => x.id === "ci").status, "passed");
  assert.equal(result.verification.checks.find(x => x.id === "deployment").status, "not_run");
  const activities = task.events.filter(e => e.t === "activity").map(e => e.event);
  assert.ok(activities.every(e => e.runId === "review-run"));
  assert.ok(activities.every((e, i) => !i || e.seq > activities[i - 1].seq));
  assert.equal(activities.filter(e => e.id === "review-run:context").length, 2, "başlama ve tamamlama aynı işlem kimliğine bağlıdır");
});

test("Node çalıştırıcısı durdurma sinyalini alır ve terminal sonucu iptal olarak döner", async () => {
  const controller = new AbortController();
  const result = runScriptLocal({ language: "node", code: "while (true) {}" }, { timeoutMs: 10000, signal: controller.signal });
  controller.abort();
  assert.equal((await result).cancelled, true);
});

test("Durdurma ACK'si terminal başarı değildir; geç model yanıtı işlem başlatamaz", async () => {
  const db = new DatabaseSync(":memory:"), routes = new Map(), seen = [];
  let release, modelSignal, selectedModel;
  const waiting = new Promise(resolve => { release = resolve; });
  const api = registerCodeAgent({ db, route: (method, route, fn) => routes.set(method + " " + route, fn),
    need: (ok, status, message) => { if (!ok) throw Object.assign(new Error(message), { status }); }, isAdmin: u => !!u?.admin,
    rid: () => crypto.randomUUID(), encKey: x => x, decKey: x => x, userById: () => ({ github_token: "test" }),
    checkPanelModel: async model => { if (model !== "test-selected") throw Object.assign(new Error("Model bulunamadı"), { status: 404 }); },
    llmFor: async (_owner, _meter, signal, model) => { modelSignal = signal; selectedModel = model; return async () => waiting; },
    fetchImpl: async (url, options) => { seen.push(options.method + " " + url); return json({ tree: [] }); }, pollMs: 0 });
  const user = { id: "owner", admin: true }, request = (method, path, args = {}) => routes.get(method + " " + path)({ user, req: { headers: {} }, params: {}, body: {}, url: new URL("http://test/"), ...args });
  const made = request("POST", "/api/agent/projects", { body: { repo: "owner/app", branch: "feature/mobile" } });
  const task = { project_id: made.project.id, task: "Başlığı yeniden düzenle" };
  await assert.rejects(() => request("POST", "/api/agent/runs", { body: { ...task, model: "missing" } }), { status: 404 });
  assert.equal(seen.length, 0);
  const run = await request("POST", "/api/agent/runs", { body: { ...task, model: "test-selected" } });
  assert.equal(selectedModel, "test-selected");
  for (let i = 0; i < 10 && seen.length === 0; i++) await new Promise(resolve => setImmediate(resolve));
  const ack = request("POST", "/api/agent/runs/:id/cancel", { params: { id: run.id } });
  assert.equal(ack.status, "cancelling"); assert.equal(ack.cancelRequested, true); assert.equal(modelSignal.aborted, true);
  const pending = request("GET", "/api/agent/runs/:id", { params: { id: run.id } });
  assert.deepEqual(pending.target, { repo: "owner/app", branch: "feature/mobile", requestedModel: "test-selected" });
  assert.equal(pending.status, "running"); assert.equal(pending.cancelRequested, true); assert.equal(pending.result, null);
  release(JSON.stringify(write));
  for (let i = 0; i < 30 && api.LIVE.get(run.id)?.status === "running"; i++) await new Promise(resolve => setImmediate(resolve));
  const done = request("GET", "/api/agent/runs/:id", { params: { id: run.id } });
  assert.deepEqual(done.target, pending.target);
  assert.deepEqual(request("GET", "/api/agent/runs").runs[0].target, pending.target);
  assert.equal(done.status, "cancelled"); assert.equal(done.cancelRequested, false); assert.equal(done.result.status, "cancelled");
  assert.ok(!seen.some(s => /^(POST|PUT|PATCH) /.test(s)));
  const again = request("POST", "/api/agent/runs/:id/cancel", { params: { id: run.id } });
  assert.equal(again.status, "cancelled"); assert.equal(again.cancelRequested, false);
  db.close();
});

test("oturumun açık uzmanlık kapatma seçimi devamda korunur; yetkisiz istek bağlamı çözümleyemez", async () => {
  const db=new DatabaseSync(":memory:"),routes=new Map(),selections=[];
  const api=registerCodeAgent({db,route:(method,path,fn)=>routes.set(method+" "+path,fn),need:(ok,status,message)=>{if(!ok)throw Object.assign(new Error(message),{status})},isAdmin:u=>!!u?.admin,rid:()=>crypto.randomUUID(),encKey:x=>x,decKey:x=>x,userById:()=>({github_token:"test"}),pollMs:0,
    resolveExpertise:({selection})=>{selections.push(selection);if(selection==="invalid")throw Object.assign(new Error("Geçersiz seçim"),{status:400});return {text:"",skills:[],omitted:[]}},
    llmFor:async()=>async()=>JSON.stringify({action:{type:"give_up",reason:"Test tamamlandı"}}),fetchImpl:async()=>json({tree:[]})});
  const user={id:"owner",admin:true};
  const call=(method,path,args={})=>routes.get(method+" "+path)({user,req:{headers:{}},params:{},body:{},url:new URL("http://test/"),...args});
  const made=call("POST","/api/agent/projects",{body:{repo:"owner/app"}});
  for(const [other,status]of [[null,401],[{id:"member"},403]])assert.throws(()=>call("POST","/api/agent/sessions",{user:other,body:{project_id:made.project.id,text:"Uzmanlık planını incele"}}),{status});
  assert.equal(selections.length,0);
  assert.throws(()=>call("POST","/api/agent/sessions",{body:{project_id:made.project.id,text:"Uzmanlık planını incele",expertise:"invalid"}}),{status:400});
  assert.equal(db.prepare("SELECT COUNT(*) n FROM agent_runs").get().n,0);
  const session=call("POST","/api/agent/sessions",{body:{project_id:made.project.id,text:"Uzmanlık planını incele",expertise:false}});
  const settle=async()=>{for(let i=0;i<50&&[...api.LIVE.values()].some(v=>v.status==="running");i++)await new Promise(resolve=>setImmediate(resolve))};
  await settle();
  call("POST","/api/agent/sessions/:id/message",{params:{id:session.id},body:{text:"Aynı planı tekrar incele"}});
  await settle();
  assert.equal(db.prepare("SELECT expertise_selection FROM agent_sessions WHERE id=?").get(session.id).expertise_selection,"false");
  const receipts=db.prepare("SELECT result FROM agent_runs").all().map(row=>JSON.parse(row.result).expertise);
  assert.equal(receipts.length,2);assert.ok(receipts.every(receipt=>receipt.selection===false&&receipt.skills.length===0));
  db.close();
});

test("githubPort.tree() 404/403 mesajı döner; PATCH repo günceller; DELETE projeyi ve bağımlı kayıtları siler", async () => {
  const gh404 = githubPort({ token: "test", repo: "Nikocan/eczab3b", base: "main", fetchImpl: async () => json({ message: "Not Found" }, 404) });
  await assert.rejects(() => gh404.tree(), /Nikocan\/eczab3b · main — 404/);
  const gh403 = githubPort({ token: "test", repo: "Nikocan/eczab2b", base: "main", fetchImpl: async () => json({ message: "Forbidden" }, 403) });
  await assert.rejects(() => gh403.tree(), /erişim reddedildi/);

  const db = new DatabaseSync(":memory:"), routes = new Map();
  let release;
  const waiting = new Promise(resolve => { release = resolve; });
  const api = registerCodeAgent({
    db, route: (method, p, fn) => routes.set(method + " " + p, fn),
    need: (ok, status, message) => { if (!ok) throw Object.assign(new Error(message), { status }); },
    isAdmin: u => !!u?.admin, rid: () => crypto.randomUUID(), encKey: x => x, decKey: x => x,
    userById: () => ({ github_token: "test" }), pollMs: 0,
    llmFor: () => async () => waiting,
    fetchImpl: async () => json({ tree: [] }),
  });
  db.exec(`
    CREATE TABLE dot_threads(user_id TEXT, project_id TEXT, session_id TEXT, PRIMARY KEY(user_id, project_id));
    CREATE TABLE dot_messages(user_id TEXT, project_id TEXT, id TEXT, role TEXT, channel TEXT, text TEXT, at INTEGER);
    CREATE TABLE dot_work_requests(user_id TEXT, project_id TEXT, id TEXT, text TEXT, session_id TEXT, status TEXT, error TEXT, at INTEGER);
    CREATE TABLE dot_reminders(user_id TEXT, project_id TEXT, id TEXT, title TEXT, due INTEGER, state TEXT);
    CREATE TABLE dot_push_queue(user_id TEXT, project_id TEXT, id TEXT, endpoint TEXT, next INTEGER, attempts INTEGER);
    CREATE TABLE fleet_agents(id TEXT PRIMARY KEY, dev_project TEXT);
  `);
  const user = { id: "owner", admin: true };
  const call = (method, p, args = {}) => routes.get(method + " " + p)({ user, req: { headers: {} }, params: {}, body: {}, url: new URL("http://test/"), ...args });

  const made = call("POST", "/api/agent/projects", { body: { repo: "Nikocan/eczab3b", title: "Eczab2b_oti" } });
  const pid = made.project.id;

  assert.throws(() => call("PATCH", "/api/agent/projects/:id", { user: null, params: { id: pid }, body: { repo: "nikocan/eczab2b" } }), { status: 401 });
  assert.throws(() => call("PATCH", "/api/agent/projects/:id", { user: { id: "m", admin: false }, params: { id: pid }, body: { repo: "nikocan/eczab2b" } }), { status: 403 });
  assert.throws(() => call("PATCH", "/api/agent/projects/:id", { params: { id: pid }, body: { repo: "bad repo!" } }), { status: 400 });
  const patched = call("PATCH", "/api/agent/projects/:id", { params: { id: pid }, body: { repo: "nikocan/eczab2b" } });
  assert.equal(patched.project.repo, "nikocan/eczab2b");

  assert.throws(() => call("DELETE", "/api/agent/projects/:id", { user: null, params: { id: pid } }), { status: 401 });
  assert.throws(() => call("DELETE", "/api/agent/projects/:id", { user: { id: "m", admin: false }, params: { id: pid } }), { status: 403 });
  assert.throws(() => call("DELETE", "/api/agent/projects/:id", { params: { id: "missing-id" } }), { status: 404 });

  const activeRun = await call("POST", "/api/agent/runs", { body: { project_id: pid, task: "Aktif çalışma testi" } });
  assert.throws(() => call("DELETE", "/api/agent/projects/:id", { params: { id: pid } }), { status: 409 });
  call("POST", "/api/agent/runs/:id/cancel", { params: { id: activeRun.id } });
  release(JSON.stringify({ action: { type: "give_up", reason: "iptal" } }));
  for (let i = 0; i < 40 && api.LIVE.get(activeRun.id)?.status === "running"; i++) await new Promise(r => setImmediate(r));

  db.prepare("INSERT INTO agent_lessons(id,project_id,text,source) VALUES('l1',?,'ders','ci')").run(pid);
  db.prepare("INSERT INTO agent_sessions(id,project_id,title) VALUES('s1',?,'oturum')").run(pid);
  db.prepare("INSERT INTO agent_session_notes(session_id,author,text) VALUES('s1','merkez','not')").run();
  db.prepare("INSERT INTO dot_threads(user_id,project_id,session_id) VALUES('owner',?,'s1')").run(pid);
  db.prepare("INSERT INTO dot_messages(user_id,project_id,id,role,channel,text,at) VALUES('owner',?,'m1','user','text','selam',1)").run(pid);
  db.prepare("INSERT INTO dot_work_requests(user_id,project_id,id,text,session_id,status,at) VALUES('owner',?,'w1','iş','s1','started',1)").run(pid);
  db.prepare("INSERT INTO dot_reminders(user_id,project_id,id,title,due,state) VALUES('owner',?,'r1','hatırlat',10,'scheduled')").run(pid);
  db.prepare("INSERT INTO dot_push_queue(user_id,project_id,id,endpoint,next,attempts) VALUES('owner',?,'r1','ep',10,0)").run(pid);
  db.prepare("INSERT INTO fleet_agents(id,dev_project) VALUES('fa1',?)").run(pid);

  const del = call("DELETE", "/api/agent/projects/:id", { params: { id: pid } });
  assert.deepEqual(del, { ok: true, id: pid });
  assert.equal(db.prepare("SELECT COUNT(*) n FROM agent_projects WHERE id=?").get(pid).n, 0);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM agent_lessons WHERE project_id=?").get(pid).n, 0);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM agent_runs WHERE project_id=?").get(pid).n, 0);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM agent_sessions WHERE project_id=?").get(pid).n, 0);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM agent_session_notes WHERE session_id='s1'").get().n, 0);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM dot_threads WHERE project_id=?").get(pid).n, 0);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM dot_messages WHERE project_id=?").get(pid).n, 0);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM dot_work_requests WHERE project_id=?").get(pid).n, 0);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM dot_reminders WHERE project_id=?").get(pid).n, 0);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM dot_push_queue WHERE project_id=?").get(pid).n, 0);
  assert.equal(db.prepare("SELECT dev_project FROM fleet_agents WHERE id='fa1'").get().dev_project, null);
  db.close();
});

