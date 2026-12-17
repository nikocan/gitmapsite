import assert from "node:assert/strict";
import { test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { registerVersions } from "./version-control.mjs";

function fixture(t, ghApi = () => assert.fail("unexpected GitHub request")) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE apps(id TEXT PRIMARY KEY, owner_id TEXT, title TEXT, html TEXT, github_repo TEXT);
    INSERT INTO apps VALUES('a','owner','Katalog','<p>ilk</p>',NULL);`);
  const user = { id: "owner", github_token: "fixture", github_login: "owner" };
  const routes = new Map();
  const need = (condition, status, message) => {
    if (!condition) throw Object.assign(new Error(message), { status });
  };
  registerVersions({ db, ghApi, need, slugify: () => "katalog",
    route: (method, path, fn) => routes.set(method + " " + path, fn),
    ownApp: (_, id) => db.prepare("SELECT * FROM apps WHERE id=?").get(id) });
  const direct = (method, path, query = "", actor = user, body = {}) =>
    routes.get(method + " " + path)({ params:{}, url:new URL("https://example.test" + path + query), body, user:actor });
  function run(method, path, body = {}, actor = user) {
    const url = new URL("https://example.test/api/apps/:id/git" + path);
    return routes.get(method + " " + url.pathname)({ params:{id:"a"}, url, body, user:actor });
  }
  return { db, run, direct };
}

test("local branch snapshots share history, preserve the project and reject stale writes", async t => {
  const { db, run } = fixture(t);
  const { branches } = await run("GET", "");
  assert.deepEqual(branches, ["main"]);
  const main = await run("GET", "/branch?name=main");
  const branch = { name:"tema/mobil", base:"main", head:main.head };
  await run("POST", "/branches", branch);
  await assert.rejects(run("POST", "/branches", branch), {status:409});
  await assert.rejects(run("POST", "/branches", {...branch,name:"tema"}), {status:409});
  await assert.rejects(run("POST", "/branches", {...branch,name:"../hata"}), {status:400});
  const commit = {name:branch.name, head:main.head, message:"Menü", html:"<nav>Menü</nav>"};
  const next = await run("POST", "/commits", commit);
  await assert.rejects(run("POST", "/commits", {...commit,html:"eski taslak"}), {status:409});
  await assert.rejects(run("POST", "/commits", {...commit,head:next.head}), {status:409});
  const checked = await run("GET", "/branch?name=tema%2Fmobil");
  assert.deepEqual(checked.history.map(c=>c.sha), [next.head,main.head]);
  assert.equal(checked.html, commit.html);
  assert.equal((await run("GET", "/branch?name=main")).html, main.html);
  assert.equal(db.prepare("SELECT html FROM apps").get().html, main.html);
  await assert.rejects(run("GET", "", {}, {id:"other"}), {status:403});
  await assert.rejects(run("GET", "", {}, null), {status:401});
  db.exec("DELETE FROM apps");
  assert.equal(db.prepare("SELECT count(*) n FROM project_commits").get().n, 0);
});

test("GitHub operates on the bound repository and selected ref, preserving other files and concurrent edits", async t => {
  const head="a".repeat(40), written="b".repeat(40), diverged="c".repeat(40);
  let tip=head, conflict=false, updated=0;
  const base="/repos/owner/export", ok=data=>({ok:true,status:200,data});
  const { run, db }=fixture(t, async (token, method, path, body)=>{
    assert.equal(token,"fixture");
    switch(method+" "+path){
      case "GET "+base: return ok({default_branch:"trunk"});
      case "GET "+base+"/branches?per_page=100&page=1": return ok([{name:"trunk"},{name:"tasarim/mobil"}]);
      case "GET "+base+"/git/ref/heads/trunk": return ok({ref:"refs/heads/trunk",object:{type:"commit",sha:head}});
      case "POST "+base+"/git/refs":
        assert.deepEqual(body,{ref:"refs/heads/tasarim/mobil",sha:head});return ok({});
      case "GET "+base+"/git/ref/heads/tasarim/mobil": return ok({ref:"refs/heads/tasarim/mobil",object:{type:"commit",sha:tip}});
      case "GET "+base+"/contents/index.html?ref="+head:
        return ok({type:"file",encoding:"none",size:1100000,sha:"blob"});
      case "GET "+base+"/git/blobs/blob": return ok({encoding:"base64",content:Buffer.from("x".repeat(1100000)).toString("base64")});
      case "GET "+base+"/commits?per_page=20&sha="+head: return ok([{sha:head,commit:{message:"Başlangıç",author:{date:"2026-11-25T00:00:00Z"}}}]);
      case "GET "+base+"/git/commits/"+head: return ok({tree:{sha:"base-tree"}});
      case "POST "+base+"/git/trees":
        assert.deepEqual(body,{base_tree:"base-tree",tree:[{path:"index.html",mode:"100644",type:"blob",content:"yeni"}]});return ok({sha:"next-tree"});
      case "POST "+base+"/git/commits":
        assert.deepEqual(body,{message:"Menü",parents:[head],tree:"next-tree"});return ok({sha:written});
      case "PATCH "+base+"/git/refs/heads/tasarim/mobil":
        assert.deepEqual(body,{sha:written,force:false});
        if(conflict){tip=diverged;return {ok:false,status:422,data:{}}}
        updated++;tip=written;return ok({});
      default: assert.fail("unexpected route: "+method+" "+path);
    }
  });
  db.prepare("UPDATE apps SET github_repo=?").run("https://github.com/owner/export");
  const catalog=await run("GET","?source=github");
  assert.equal(catalog.defaultBranch,"trunk");
  await run("POST","/branches?source=github",{name:"tasarim/mobil",base:"trunk",head,repo:"owner/export"});
  const state=await run("GET","/branch?source=github&name=tasarim%2Fmobil&repo=owner%2Fexport");
  assert.equal(state.html.length,1100000);
  const body={name:"tasarim/mobil",head,repo:"owner/export",message:"Menü",html:"yeni"};
  conflict=true;
  await assert.rejects(run("POST","/commits?source=github",body),{status:409});
  assert.equal(tip,diverged);
  await assert.rejects(run("POST","/commits?source=github",body),{status:409});
  assert.equal(updated,0);
  tip=head;conflict=false;
  assert.equal((await run("POST","/commits?source=github",body)).head,written);
  assert.equal(updated,1);
});

test("creating a GitHub repository is explicit and reuses its reserved destination after a lost response", async t => {
  let remote=null, created=0;
  const {run}=fixture(t,async (token, method, path, body)=>{
    if(method==="GET")return remote ? {ok:true,data:remote} : {ok:false,status:404};
    assert.equal(method,"POST");assert.equal(path,"/user/repos");
    assert.equal(body.private,false);assert.equal(body.auto_init,true);
    created++;
    remote={full_name:"owner/"+body.name, html_url:"https://github.com/owner/"+body.name};
    throw new Error("lost response");
  });
  assert.equal((await run("GET","?source=github")).setup,"repository");
  await assert.rejects(run("POST","/repository"),/lost response/);
  assert.equal((await run("POST","/repository")).repo,remote.full_name);
  assert.equal((await run("POST","/repository")).repo,remote.full_name);
  assert.equal(created,1);
  const switched={id:"owner",github_login:"another",github_token:"other"};
  await assert.rejects(run("GET","?source=github",{},switched),{status:409});
});

test("explicitly linking an existing repository checks ownership and push access and leaves the Pages destination alone", async t => {
  let writable=false, nonEmpty=true;
  const { db,run }=fixture(t,async (_,method,path)=>{
    assert.equal(method,"GET");
    if(path==="/repos/owner/website/branches?per_page=1")return {ok:true,data:nonEmpty?[{name:"trunk"}]:[]};
    assert.equal(path,"/repos/owner/website");
    return {ok:true,data:{owner:{login:"owner"},full_name:"owner/website",html_url:"https://github.com/owner/website",permissions:{push:writable}}};
  });
  const pages="https://github.com/owner/original";
  db.prepare("UPDATE apps SET github_repo=?").run(pages);
  const link=()=>run("POST","/link",{repo:"https://github.com/owner/website"});
  await assert.rejects(run("POST","/link",{repo:"someone/website"}),{status:400});
  await assert.rejects(link(),{status:403});
  writable=true;nonEmpty=false;
  await assert.rejects(link(),{status:409});
  nonEmpty=true;
  assert.equal((await link()).repo,"owner/website");
  await assert.rejects(run("POST","/branches?source=github",{base:"main",head:"old",name:"next",repo:"owner/original"}),{status:409});
  assert.equal(db.prepare("SELECT github_repo FROM apps").get().github_repo,pages);
  await run("POST","/unlink",{repo:"owner/website"});
  assert.equal(db.prepare("SELECT count(*) n FROM project_git_remotes").get().n,0);
});

test("branch map reports ahead/behind, load and pipeline for Gitmapp cloud branches", async t => {
  const { run } = fixture(t);
  const main = await run("GET", "/branch?name=main");
  await run("POST", "/branches", { name:"tema/koyu", base:"main", head:main.head });
  const one = await run("POST", "/commits", { name:"tema/koyu", head:main.head, message:"Koyu tema", html:"<p>ilk</p>\n<nav>Menü</nav>" });
  await run("POST", "/commits", { name:"tema/koyu", head:one.head, message:"Alt bilgi", html:"<p>ilk</p>\n<nav>Menü</nav>\n<footer>Son</footer>" });
  await run("POST", "/commits", { name:"main", head:main.head, message:"Başlık", html:"<h1>Merhaba</h1>\n<p>ilk</p>" });
  const map = await run("GET", "/insights");
  assert.equal(map.source, "gitmapp");
  assert.equal(map.defaultBranch, "main");
  const branch = map.branches.find(b => b.name === "tema/koyu");
  assert.equal(branch.ahead, 2);
  assert.equal(branch.behind, 1);
  assert.equal(branch.relation, "ayristi");
  assert.equal(branch.state, "aktif");
  assert.equal(branch.mergeBase, main.head);
  assert.deepEqual(branch.commits.map(c => c.message), ["Alt bilgi", "Koyu tema"]);
  assert.equal(branch.additions, 2);
  assert.equal(branch.deletions, 1);
  assert.equal(map.branches.find(b => b.isDefault).last.message, "Başlık");
  assert.equal(map.pipeline.commit.message, "Başlık");
  assert.ok(map.checked);
  await assert.rejects(run("GET", "/insights", {}, { id:"other" }), { status:403 });
});

test("branch map compares GitHub branches with the default branch and tolerates missing Actions", async t => {
  const base = "/repos/owner/export", ok = data => ({ ok:true, status:200, data });
  let calls = 0;
  const { run, db } = fixture(t, async (token, method, path) => {
    calls++;
    assert.equal(method, "GET");
    switch (path) {
      case base: return ok({ default_branch:"main", html_url:"https://github.com/owner/export" });
      case base + "/branches?per_page=30": return ok([{ name:"main", commit:{ sha:"m1" } }, { name:"ozellik/sepet", commit:{ sha:"f2" } }, { name:"eski", commit:{ sha:"m0" } }]);
      case base + "/commits?per_page=8&sha=main": return ok([{ sha:"m1", commit:{ message:"Ana güncelleme\n\nayrıntı", author:{ date:new Date().toISOString() } }, author:{ login:"owner" } }]);
      case base + "/pulls?state=all&per_page=30&sort=updated&direction=desc":
        return ok([{ number:7, title:"Sepet", state:"open", draft:false, html_url:"https://github.com/owner/export/pull/7", head:{ ref:"ozellik/sepet", repo:{ full_name:"owner/export" } }, user:{ login:"owner" } }]);
      case base + "/actions/runs?per_page=10": return { ok:false, status:404, data:{} };
      case base + "/deployments?per_page=5": return ok([{ id:3, environment:"production", ref:"main", sha:"m1", created_at:"2026-11-26T10:00:00Z" }]);
      case base + "/deployments/3/statuses?per_page=1": return ok([{ state:"success", environment_url:"https://export.example", created_at:"2026-11-26T10:02:00Z" }]);
      case base + "/compare/main...ozellik/sepet": return ok({ ahead_by:2, behind_by:1, html_url:"https://github.com/owner/export/compare/main...ozellik/sepet",
        merge_base_commit:{ sha:"m0", commit:{ message:"Kök", author:{ date:"2026-11-01T00:00:00Z" } } },
        commits:[{ sha:"f1", commit:{ message:"Sepet iskeleti", author:{ date:"2026-11-26T09:00:00Z" } } }, { sha:"f2", commit:{ message:"Sepet toplamı", author:{ date:new Date().toISOString(), name:"Ayşe" } } }],
        files:[{ filename:"index.html", status:"modified", additions:40, deletions:5 }, { filename:"sepet.js", status:"added", additions:12, deletions:0 }] });
      case base + "/compare/main...eski": return ok({ ahead_by:0, behind_by:4, merge_base_commit:{ sha:"m0", commit:{ message:"Kök", author:{ date:"2026-10-01T00:00:00Z" } } }, commits:[], files:[] });
      default: assert.fail("unexpected route: " + path);
    }
  });
  db.prepare("UPDATE apps SET github_repo=?").run("https://github.com/owner/export");
  const map = await run("GET", "/insights?source=github");
  assert.equal(map.repo, "owner/export");
  const feature = map.branches.find(b => b.name === "ozellik/sepet");
  assert.deepEqual([feature.ahead, feature.behind, feature.relation, feature.state], [2, 1, "ayristi", "aktif"]);
  assert.deepEqual([feature.additions, feature.deletions, feature.files.length], [52, 5, 2]);
  assert.equal(feature.commits[0].message, "Sepet toplamı");
  assert.equal(feature.last.author, "Ayşe");
  assert.equal(feature.pr.number, 7);
  const old = map.branches.find(b => b.name === "eski");
  assert.deepEqual([old.relation, old.state], ["geride", "birlesti"]);
  assert.equal(map.branches[0].last.message, "Ana güncelleme");
  assert.equal(map.pipeline.actions, false);
  assert.equal(map.pipeline.live, "https://export.example");
  assert.equal(map.pipeline.deployments[0].state, "success");
  const before = calls;
  assert.equal((await run("GET", "/insights?source=github")).cached, true);
  assert.equal(calls, before);
  await run("GET", "/insights?source=github&fresh=1");
  assert.ok(calls > before);
});

test("repository picker lists writable, active repositories and filters by search", async t => {
  const ok=data=>({ok:true,status:200,data});
  const { direct }=fixture(t, async (token, method, path)=>{
    assert.equal(method+" "+path,"GET /user/repos?per_page=100&sort=pushed&affiliation=owner,collaborator");
    return ok([
      {full_name:"owner/salon",name:"salon",private:false,default_branch:"trunk",description:"Kuaför randevu",permissions:{push:true},html_url:"https://github.com/owner/salon"},
      {full_name:"owner/eski",name:"eski",archived:true,permissions:{push:true}},
      {full_name:"baska/okuma",name:"okuma",permissions:{push:false}},
      {full_name:"owner/kafe",name:"kafe",private:true,permissions:{push:true}}]);
  });
  const all=await direct("GET","/api/me/github/repos");
  assert.deepEqual(all.repos.map(r=>r.full_name),["owner/salon","owner/kafe"]);
  assert.equal(all.repos[0].default_branch,"trunk");
  assert.equal(all.repos[1].default_branch,"main");
  const found=await direct("GET","/api/me/github/repos","?q=randevu");
  assert.deepEqual(found.repos.map(r=>r.name),["salon"]);
  const none=await direct("GET","/api/me/github/repos","",{id:"owner"});
  assert.deepEqual(none,{setup:"account",repos:[]});
  await assert.rejects(direct("GET","/api/me/github/repos","",null),{status:401});
});

test("session branches: compare, merge into main updates the project draft, rejects stale and repeated merges", async t => {
  const { db, run } = fixture(t);
  const main = await run("GET", "/branch?name=main");
  await run("POST", "/branches", { name:"gitmapp/oturum-1", base:"main", head:main.head });
  const c1 = await run("POST", "/commits", { name:"gitmapp/oturum-1", head:main.head, message:"Renk", html:"<p>kırmızı</p>" });
  const c2 = await run("POST", "/commits", { name:"gitmapp/oturum-1", head:c1.head, message:"Menü", html:"<p>kırmızı menü</p>" });
  const cmp = await run("GET", "/compare?from=gitmapp%2Foturum-1&into=main");
  assert.deepEqual([cmp.ahead, cmp.behind, cmp.merged], [2, 0, false]);
  await assert.rejects(run("POST", "/merge", { from:"gitmapp/oturum-1", into:"main", head:c1.head }), { status:409 });
  const merged = await run("POST", "/merge", { from:"gitmapp/oturum-1", into:"main", head:c2.head });
  assert.equal(db.prepare("SELECT html FROM apps").get().html, "<p>kırmızı menü</p>");
  assert.equal((await run("GET", "/branch?name=main")).html, "<p>kırmızı menü</p>");
  const after = await run("GET", "/compare?from=gitmapp%2Foturum-1&into=main");
  assert.deepEqual([after.ahead, after.merged, after.head], [0, true, merged.head]);
  await assert.rejects(run("POST", "/merge", { from:"gitmapp/oturum-1", into:"main" }), { status:409 });
  await assert.rejects(run("POST", "/merge", { from:"main", into:"main" }), { status:400 });
  await assert.rejects(run("POST", "/merge?source=github", { from:"gitmapp/oturum-1" }), { status:400 });
});

test("GitHub session branch: PR status, open and merge through the bound repository", async t => {
  const base = "/repos/owner/export", ok = data => ({ ok:true, status:200, data });
  let opened = null, mergedN = null;
  const { db, run } = fixture(t, async (token, method, path, body) => {
    switch (method + " " + path) {
      case "GET " + base + "/compare/main...gitmapp%2Fs1": return ok({ ahead_by:3, behind_by:1 });
      case "GET " + base + "/pulls?state=all&per_page=5&head=owner%3Agitmapp%2Fs1":
        return ok(opened ? [{ number:7, state:"open", html_url:"https://github.com/owner/export/pull/7", title:opened.title, head:{ ref:"gitmapp/s1" }, base:{ ref:"main" } }] : []);
      case "GET " + base + "/pulls?state=open&per_page=5&head=owner%3Agitmapp%2Fs1": return ok([]);
      case "POST " + base + "/pulls": opened = body; return ok({ number:7, html_url:"https://github.com/owner/export/pull/7", state:"open" });
      case "PUT " + base + "/pulls/7/merge": mergedN = 7; assert.deepEqual(body, { merge_method:"merge" }); return ok({ merged:true, sha:"m".repeat(40) });
      default: assert.fail("unexpected route: " + method + " " + path);
    }
  });
  db.exec("UPDATE apps SET github_repo='https://github.com/owner/export'");
  const before = await run("GET", "/compare?source=github&repo=owner%2Fexport&from=gitmapp%2Fs1&into=main");
  assert.deepEqual([before.ahead, before.behind, before.pr], [3, 1, null]);
  const pr = await run("POST", "/pulls?source=github", { repo:"owner/export", head:"gitmapp/s1", base:"main", title:"Kuaför oturumu", body:"- renk" });
  assert.equal(pr.number, 7); assert.deepEqual(opened, { title:"Kuaför oturumu", head:"gitmapp/s1", base:"main", body:"- renk" });
  const after = await run("GET", "/compare?source=github&repo=owner%2Fexport&from=gitmapp%2Fs1&into=main");
  assert.deepEqual(after.pr, { number:7, state:"open", url:"https://github.com/owner/export/pull/7", title:"Kuaför oturumu", draft:false, base:"main" });
  await assert.rejects(run("POST", "/pulls?source=github", { repo:"baska/depo", head:"gitmapp/s1" }), { status:409 });
});

test("environment picker creates an initialized private repository for the signed-in account", async t => {
  const repo = {name:"deneme", full_name:"owner/deneme", private:true, default_branch:"main", html_url:"https://github.com/owner/deneme"};
  const { direct } = fixture(t, async (_, method, path, body) => {
    assert.equal(method, "POST");
    assert.equal(path, "/user/repos");
    assert.deepEqual(body, {name:"deneme", private:true, auto_init:true});
    return {ok:true, data:repo};
  });
  const path = "/api/me/github/repos";
  await assert.rejects(direct("POST", path, "", null), {status:401});
  await assert.rejects(direct("POST", path, "", undefined, {name:"a/b"}), {status:400});
  const result = await direct("POST", path, "", undefined, {name:"deneme"});
  assert.equal(result.full_name, repo.full_name);
  assert.equal(result.default_branch, "main");
});

test("repository picker includes every item on a full page and requests the next GitHub page", async t => {
  const { direct } = fixture(t, async (_, method, path) => {
    assert.equal(method, "GET");
    const page = new URL(path, "https://api.github.com").searchParams.get("page");
    assert.ok(page === null || page === "2");
    const count = page ? 1 : 100;
    return {ok:true, data:Array.from({length:count}, (_, i) => ({full_name:"owner/project-" + (page ? 101 : i + 1)}))};
  });
  const path = "/api/me/github/repos";
  const first = await direct("GET", path);
  assert.equal(first.repos.length, 100);
  assert.equal(first.nextPage, 2);
  const last = await direct("GET", path, "?page=2");
  assert.equal(last.repos[0].full_name, "owner/project-101");
  assert.equal(last.nextPage, null);
});

test("GitHub panel routes: branches list/delete, PR detail/squash/state, and Actions jobs/rerun/dispatch", async t => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE apps(id TEXT PRIMARY KEY, owner_id TEXT, title TEXT, html TEXT, github_repo TEXT);
    INSERT INTO apps VALUES('a','owner','Katalog','<p>ilk</p>','https://github.com/owner/export');`);
  const user = { id: "owner", github_token: "fixture", github_login: "owner" };
  const routeList = [];
  const need = (cond, status, message) => {
    if (!conditionOrFalse(cond)) throw Object.assign(new Error(message), { status });
  };
  function conditionOrFalse(c) { return !!c; }
  let deletedRef = "", mergeMethodSeen = "", dispatched = null, rerunFailed = false;
  const base = "/repos/owner/export";
  const ok = (data) => ({ ok: true, status: 200, data });
  registerVersions({
    db, need, slugify: () => "katalog",
    ownApp: (_, id) => db.prepare("SELECT * FROM apps WHERE id=?").get(id),
    route: (method, path, fn) => {
      const keys = [];
      const rx = new RegExp("^" + path.replace(/:(\w+)/g, (_, k) => { keys.push(k); return "([^/]+)"; }) + "$");
      routeList.push({ method, rx, keys, fn });
    },
    ghApi: async (_, method, path, body) => {
      if (method === "GET" && path === base) return ok({ default_branch: "main", html_url: "https://github.com/owner/export" });
      if (method === "GET" && path === base + "/branches?per_page=60") return ok([{ name: "feat/ui", commit: { sha: "222" } }, { name: "main", protected: true, commit: { sha: "111" } }]);
      if (method === "DELETE" && path === base + "/git/refs/heads/feat/ui") { deletedRef = path; return ok({}); }
      if (method === "GET" && path === base + "/pulls/12") {
        return ok({ number: 12, title: "UI Panel", body: "Detay", state: "open", draft: false, merged: false, mergeable: true, mergeable_state: "clean", head: { ref: "feat/ui", sha: "abc123" }, base: { ref: "main" }, user: { login: "owner" }, labels: [{ name: "enhancement", color: "0e8a16" }], additions: 24, deletions: 4, changed_files: 2, commits: 1, comments: 2, html_url: "https://github.com/owner/export/pull/12" });
      }
      if (method === "GET" && path === base + "/pulls/12/files?per_page=50") return ok([{ filename: "index.html", status: "modified", additions: 24, deletions: 4, patch: "+<h1>Hi</h1>" }]);
      if (method === "GET" && path === base + "/commits/abc123/check-runs?per_page=30") return ok({ check_runs: [{ id: 1, name: "Kural Kapısı", status: "completed", conclusion: "success", html_url: "https://github.com/runs/1" }] });
      if (method === "PUT" && path === base + "/pulls/12/merge") { mergeMethodSeen = body.merge_method; return ok({ merged: true, sha: "m99" }); }
      if (method === "PATCH" && path === base + "/pulls/12") return ok({ number: 12, state: body.state, html_url: "https://github.com/owner/export/pull/12" });
      if (method === "GET" && path.startsWith(base + "/actions/runs?")) {
        return ok({ workflow_runs: [{ id: 501, name: "CI", display_title: "Testler", run_number: 44, event: "push", head_branch: "feat/ui", head_sha: "abc123", status: "completed", conclusion: "success", actor: { login: "owner" }, html_url: "https://github.com/owner/export/actions/runs/501" }] });
      }
      if (method === "GET" && path === base + "/actions/workflows?per_page=20") return ok({ workflows: [{ id: 9, name: "CI", path: ".github/workflows/ci.yml", state: "active" }] });
      if (method === "GET" && path === base + "/actions/runs/501/jobs?per_page=50") return ok({ jobs: [{ id: 77, name: "test", status: "completed", conclusion: "success", steps: [{ number: 1, name: "Checkout", status: "completed", conclusion: "success" }] }] });
      if (method === "POST" && path === base + "/actions/runs/501/rerun-failed-jobs") { rerunFailed = true; return ok({}); }
      if (method === "POST" && path === base + "/actions/runs/501/cancel") return ok({});
      if (method === "POST" && path === base + "/actions/workflows/9/dispatches") { dispatched = body; return ok({}); }
      assert.fail("unexpected ghApi: " + method + " " + path);
    }
  });
  const call = (method, rawUrl, body = {}, actor = user) => {
    const url = new URL("https://example.test" + rawUrl);
    for (const r of routeList) {
      if (r.method !== method) continue;
      const m = r.rx.exec(url.pathname);
      if (!m) continue;
      const params = {};
      r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
      return r.fn({ params, url, body, user: actor });
    }
    throw new Error("no route " + method + " " + url.pathname);
  };

  await assert.rejects(call("GET", "/api/apps/a/git/branches", {}, null), { status: 401 });
  await assert.rejects(call("GET", "/api/apps/a/git/branches", {}, { id: "other" }), { status: 403 });

  const localBr = await call("GET", "/api/apps/a/git/branches?source=gitmapp");
  assert.equal(localBr.branches[0].name, "main");
  assert.equal(localBr.branches[0].isDefault, true);

  const ghBr = await call("GET", "/api/apps/a/git/branches?source=github");
  assert.deepEqual(ghBr.branches.map(b => b.name), ["main", "feat/ui"]);
  await assert.rejects(call("DELETE", "/api/apps/a/git/branches?source=github&name=main"), { status: 400 });

  const prDet = await call("GET", "/api/apps/a/git/pulls/12?source=github");
  assert.equal(prDet.pull.changedFiles, 2);
  assert.equal(prDet.checks.passed, 1);
  assert.equal(prDet.files[0].filename, "index.html");

  const merged = await call("POST", "/api/apps/a/git/pulls/12/merge", { repo: "owner/export", merge_method: "squash", deleteBranch: true, head: "feat/ui" });
  assert.equal(merged.merged, true);
  assert.equal(mergeMethodSeen, "squash");
  assert.equal(merged.deletedBranch, true);
  assert.ok(deletedRef.endsWith("/feat/ui"));

  const closed = await call("POST", "/api/apps/a/git/pulls/12/state", { repo: "owner/export", state: "closed" });
  assert.equal(closed.state, "closed");

  const act = await call("GET", "/api/apps/a/git/actions?branch=feat%2Fui");
  assert.equal(act.runs[0].runNumber, 44);
  assert.equal(act.workflows[0].name, "CI");

  const jobs = await call("GET", "/api/apps/a/git/actions/501/jobs");
  assert.equal(jobs.jobs[0].steps[0].name, "Checkout");

  await call("POST", "/api/apps/a/git/actions/501/rerun", { failedOnly: true });
  assert.equal(rerunFailed, true);
  await call("POST", "/api/apps/a/git/actions/501/cancel", {});
  await call("POST", "/api/apps/a/git/workflows/9/dispatch", { ref: "feat/ui" });
  assert.deepEqual(dispatched, { ref: "feat/ui" });
});

test("syncing main into a behind feature branch updates only the feature branch and resets behind to 0", async t => {
  const { db, run } = fixture(t);
  const m0 = await run("GET", "/branch?name=main");
  await run("POST", "/branches", { name: "feat", base: "main", head: m0.head });
  const f1 = await run("POST", "/commits", { name: "feat", head: m0.head, message: "Dal özelliği", html: "<p>ana</p>\n<p>dal</p>" });
  const m1 = await run("POST", "/commits", { name: "main", head: m0.head, message: "Ana değişiklik", html: "<p>ana-guncel</p>\n<p>baslik</p>" });
  // Ortak tabana göre temiz 3 yollu birleşim hazırla
  const m0Html = "<h1>Baslik</h1>\n<p>Govde</p>\n<footer>Alt</footer>";
  const f1Html = "<h1>Baslik</h1>\n<p>Govde</p>\n<footer>Dal Alt</footer>";
  const m1Html = "<h1>Ana Guncel</h1>\n<p>Govde</p>\n<footer>Alt</footer>";
  const appId = db.prepare("SELECT id FROM apps").get().id;
  db.prepare("UPDATE apps SET html=? WHERE id=?").run(m1Html, appId);
  const baseCommit = await run("POST", "/commits", { name: "main", head: m1.head, message: "Ortak taban", html: m0Html });
  await run("POST", "/branches", { name: "feat2", base: "main", head: baseCommit.head });
  const fc = await run("POST", "/commits", { name: "feat2", head: baseCommit.head, message: "Feat2 ekle", html: f1Html });
  const mc = await run("POST", "/commits", { name: "main", head: baseCommit.head, message: "Main guncelle", html: m1Html });
  db.prepare("UPDATE apps SET html=? WHERE id=?").run(m1Html, appId);
  void f1; void m1;

  const before = await run("GET", "/compare?from=feat2&into=main");
  assert.deepEqual([before.ahead, before.behind, before.merged], [1, 1, false]);

  const synced = await run("POST", "/merge", { from: "main", into: "feat2", head: mc.head, intoHead: fc.head });
  assert.equal(synced.synced, true);
  const mainAfter = await run("GET", "/branch?name=main");
  assert.equal(mainAfter.head, mc.head, "main dalı sync sırasında değişmemeli");
  assert.equal(db.prepare("SELECT html FROM apps WHERE id=?").get(appId).html, m1Html, "apps.html sync sırasında değişmemeli");

  const featAfter = await run("GET", "/branch?name=feat2");
  assert.ok(featAfter.html.includes("<h1>Ana Guncel</h1>"));
  assert.ok(featAfter.html.includes("<footer>Dal Alt</footer>"));

  const afterCmp = await run("GET", "/compare?from=feat2&into=main");
  assert.deepEqual([afterCmp.ahead, afterCmp.behind, afterCmp.merged], [1, 0, false]);

  await assert.rejects(run("POST", "/merge", { from: "main", into: "feat2" }), { status: 409 });

  const merged = await run("POST", "/merge", { from: "feat2", into: "main", head: featAfter.head, intoHead: mc.head });
  assert.ok(merged.head);
  assert.equal(db.prepare("SELECT html FROM apps WHERE id=?").get(appId).html, featAfter.html);
});
