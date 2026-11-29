// v5.86 — Sunucu tarafı iş kaydı ve üç yönlü birleştirme
import assert from "node:assert/strict";
import { test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { registerVersions } from "./version-control.mjs";
import { merge3 } from "./merge3.mjs";

const page = (body) => "<!doctype html><html><head><title>Salon</title></head><body>\n<h1>Salon</h1>\n<section id=randevu>\n<p>Randevu al</p>\n</section>\n<section id=odeme>\n<p>Ödeme</p>\n</section>\n<footer>\n<img alt=logo src=eski.png>\n</footer>\n" + body + "\n<p>" + "x".repeat(200) + "</p>\n</body></html>";
const BASE = page("");

function fixture(t, ghApi = () => assert.fail("GitHub beklenmiyordu"), db = new DatabaseSync(":memory:"), options = {}) {
  if (!db.prepare("SELECT name FROM sqlite_master WHERE name='apps'").get()) db.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE apps(id TEXT PRIMARY KEY, owner_id TEXT, title TEXT, html TEXT, github_repo TEXT);
    CREATE TABLE users(id TEXT PRIMARY KEY, github_token TEXT, github_login TEXT);
    INSERT INTO users VALUES('owner','tok','owner');
    INSERT INTO apps VALUES('a','owner','Salon',${JSON.stringify(BASE).replace(/^"|"$/g, "'").replace(/\\n/g, "\n")},NULL);`);
  const user = { id: "owner", github_token: "tok", github_login: "owner" };
  const routes = new Map();
  const need = (c, status, message) => { if (!c) throw Object.assign(new Error(message), { status }); };
  const vc = registerVersions({ db, ghApi, need, ...options, slugify: () => "salon", route: (m, p, fn) => routes.set(m + " " + p, fn),
    ownApp: (_, id) => db.prepare("SELECT * FROM apps WHERE id=?").get(id), userById: (id) => db.prepare("SELECT * FROM users WHERE id=?").get(id) });
  const run = (method, path, body = {}) => { const url = new URL("https://x.test/api/apps/:id/git" + path); const key = method + " " + url.pathname.replace(/\/jobs\/[^/]+/, "/jobs/:job");
    return routes.get(key)({ params: { id: "a", job: url.pathname.match(/\/jobs\/([^/]+)/)?.[1] }, url, body, user }); };
  // Bir üretim işini sekme kapalıyken taklit eder: yalnızca sunucu kancaları çalışır, istemci commit atmaz
  const job = async (id, branch, head, html, msg = "İstek") => { const h = vc.jobHooks(user, { appId: "a", source: "gitmapp", branch, head, message: msg }); h.start({ id }); return h.done({ id }, { html }); };
  return { db, run, vc, user, job };
}
const head = async (run, n) => (await run("GET", "/branch?name=" + encodeURIComponent(n))).head;

test("üç çalışma: sekme kapalıyken her sonuç kendi dalına kaydedilir, tekrar işlem ikinci commit üretmez", async (t) => {
  const { run, db, job } = fixture(t);
  await run("GET", "");
  const m = await head(run, "main");
  for (const b of ["kapora", "odeme", "logo"]) await run("POST", "/branches", { name: b, base: "main", head: m });
  const kapora = BASE.replace("<p>Randevu al</p>", "<p>Randevu al</p>\n<p>Kapora: <b id=kapora data-tl=250>250 TL</b></p>");
  const r1 = await job("job1kapora000000", "kapora", m, kapora, "Randevuya 250 TL kapora ekle");
  const r2 = await job("job2odeme0000000", "odeme", m, BASE.replace("<p>Ödeme</p>", "<p>Ödeme: <span id=tutar></span></p>\n<script>tutar.textContent=kapora.dataset.tl+' TL'</script>"));
  const r3 = await job("job3logo00000000", "logo", m, BASE.replace("eski.png", "yeni.png"));
  for (const r of [r1, r2, r3]) assert.equal(r.status, "saved");
  assert.equal(await head(run, "kapora"), r1.sha);
  assert.equal((await run("GET", "/branch?name=kapora")).html, kapora);
  assert.equal(await head(run, "main"), m, "ana dal korunur");
  // aynı iş ikinci sekmeden yeniden işlenir
  const again = await job("job1kapora000000", "kapora", m, kapora);
  assert.equal(again.sha, r1.sha);
  assert.equal(db.prepare("SELECT count(*) n FROM project_commits WHERE parent=?").get(m).n, 3);
  const list = await run("GET", "/jobs");
  assert.equal(list.jobs.length, 3); assert.ok(list.jobs.every((j) => !("html" in j)));
});

test("iş sürerken dal ilerlerse iki değişiklik de korunur, iş inceleme dalına alınır", async (t) => {
  const { run, job } = fixture(t);
  await run("GET", ""); const m = await head(run, "main");
  await run("POST", "/branches", { name: "kapora", base: "main", head: m });
  const ext = await run("POST", "/commits", { name: "kapora", head: m, message: "Dışarıdan", html: BASE.replace("Salon</h1>", "Salon Lara</h1>") });
  const r = await job("job4kapora000000", "kapora", m, BASE.replace("Randevu al", "Randevu al · 250 TL kapora"));
  assert.equal(r.status, "review"); assert.match(r.review_branch, /^kapora-inceleme-/);
  assert.equal(await head(run, "kapora"), ext.head, "dış değişiklik ezilmedi");
  assert.match((await run("GET", "/branch?name=" + r.review_branch)).html, /250 TL kapora/);
});

test("bozuk sonuç dala yazılmaz; sunucu yeniden başlarsa bekleyen kayıt sürdürülür", async (t) => {
  const { run, db, job, vc } = fixture(t);
  await run("GET", ""); const m = await head(run, "main");
  const bad = await job("job5broken000000", "main", m, "<html><body><script>yarım");
  assert.equal(bad.status, "rejected"); assert.equal(await head(run, "main"), m);
  // sonuç üretildi, kayıt bitmeden sunucu düştü
  db.prepare("INSERT INTO job_commits(job_id,user_id,app_id,source,branch,base_head,message,html,status,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?)")
    .run("job6restart00000", "owner", "a", "gitmapp", "main", m, "Logo", BASE.replace("eski.png", "yeni.png"), "saving", 1, 1);
  db.prepare("INSERT INTO job_commits(job_id,user_id,app_id,source,branch,base_head,message,status,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)")
    .run("job7halfway00000", "owner", "a", "gitmapp", "main", m, "Yarım", "running", 1, 1);
  const again = fixture(t, undefined, db);
  await new Promise((r) => setTimeout(r, 1700));
  assert.equal(again.vc.jobRow("job6restart00000").status, "saved");
  assert.equal(again.vc.jobRow("job7halfway00000").status, "dropped");
  assert.match((await again.run("GET", "/branch?name=main")).html, /yeni\.png/);
});

test("birleştirme üç yönlü: kapora ve ödeme birlikte girer, eski inceleme ile birleştirilemez, çakışma bildirilir", async (t) => {
  const { run, job, db } = fixture(t);
  await run("GET", ""); const m = await head(run, "main");
  for (const b of ["kapora", "odeme", "logo"]) await run("POST", "/branches", { name: b, base: "main", head: m });
  await job("job8kapora000000", "kapora", m, BASE.replace("<p>Randevu al</p>", "<p>Randevu al</p>\n<p>Kapora: <b id=kapora data-tl=250>250 TL</b></p>"));
  await job("job9odeme0000000", "odeme", m, BASE.replace("<p>Ödeme</p>", "<p>Ödeme: <span id=tutar>250 TL</span></p>"));
  await job("job9logo00000000", "logo", m, BASE.replace("eski.png", "yeni.png"));
  // birlikte dene: hiçbir dal değişmez
  const before = await head(run, "main");
  const pv = await run("GET", "/merge-preview?branches=kapora,odeme&into=main");
  assert.ok(pv.ok); assert.match(pv.html, /data-tl=250/); assert.match(pv.html, /id=tutar>250 TL/);
  assert.equal(await head(run, "main"), before);
  // inceleme sonrası main ilerledi → eski incelemeyle birleştirme reddedilir
  const cmp = await run("GET", "/compare?from=kapora&into=main");
  const o = await run("GET", "/compare?from=odeme&into=main");
  await run("POST", "/merge", { from: "logo", into: "main" });
  await assert.rejects(run("POST", "/merge", { from: "kapora", into: "main", head: cmp.head, intoHead: cmp.intoHead }), { status: 409 });
  await run("POST", "/merge", { from: "kapora", into: "main" });
  await run("POST", "/merge", { from: "odeme", into: "main", head: o.head });
  const html = db.prepare("SELECT html FROM apps").get().html;
  assert.match(html, /data-tl=250/, "kapora korunur (eskiden ödeme birleşince silinirdi)");
  assert.match(html, /id=tutar>250 TL/); assert.match(html, /yeni\.png/, "logo da korunur");
  // aynı satırı farklı değiştiren iki dal
  const m2 = await head(run, "main");
  await run("POST", "/branches", { name: "a1", base: "main", head: m2 }); await run("POST", "/branches", { name: "a2", base: "main", head: m2 });
  await job("jobAa10000000000", "a1", m2, html.replace("<h1>Salon</h1>", "<h1>Salon A</h1>"));
  await job("jobAa20000000000", "a2", m2, html.replace("<h1>Salon</h1>", "<h1>Salon B</h1>"));
  await run("POST", "/merge", { from: "a1", into: "main" });
  await assert.rejects(run("POST", "/merge", { from: "a2", into: "main" }), { status: 409, message: /Çakışma/ });
});

test("GitHub: zaman aşımında ilk istek uygulanmışsa yeniden denemede ikinci commit oluşmaz; ilerlemiş dal ezilmez", async (t) => {
  const refs = new Map([["main", "0".repeat(40)]]); const commits = new Map([["0".repeat(40), { message: "ilk", tree: "t0" }]]); let n = 0, dropPatch = true, posts = 0;
  const ok = (data) => ({ ok: true, status: 200, data });
  const gh = async (tok, method, p, body) => {
    const R = "/repos/owner/salon";
    if (method === "GET" && p === R) return ok({ full_name: "owner/salon" });
    if (method === "GET" && p.startsWith(R + "/git/ref/heads/")) { const b = decodeURIComponent(p.slice((R + "/git/ref/heads/").length)); return refs.has(b) ? ok({ ref: "refs/heads/" + b, object: { type: "commit", sha: refs.get(b) } }) : { ok: false, status: 404 }; }
    if (method === "GET" && p.startsWith(R + "/commits?")) { const b = decodeURIComponent(new URL("http://x" + p).searchParams.get("sha")); const out = []; let c = refs.get(b); while (c && out.length < 15) { out.push({ sha: c, commit: { message: commits.get(c).message } }); c = commits.get(c).parent; } return ok(out); }
    if (method === "GET" && p.startsWith(R + "/git/commits/")) { const c = commits.get(p.split("/").pop()); return ok({ tree: { sha: c.tree }, message: c.message }); }
    if (method === "POST" && p === R + "/git/trees") return ok({ sha: "tree" + ++n });
    if (method === "POST" && p === R + "/git/commits") { posts++; const sha = String(n).padStart(40, "c"); commits.set(sha, { message: body.message, tree: body.tree, parent: body.parents[0] }); return ok({ sha }); }
    if (method === "PATCH" && p.startsWith(R + "/git/refs/heads/")) { const b = decodeURIComponent(p.slice((R + "/git/refs/heads/").length)); refs.set(b, body.sha); if (dropPatch) { dropPatch = false; throw new Error("zaman aşımı"); } return ok({}); }
    if (method === "POST" && p === R + "/git/refs") { refs.set(body.ref.replace("refs/heads/", ""), body.sha); return ok({}); }
    return assert.fail(method + " " + p);
  };
  const { db, vc, user } = fixture(t, gh);
  db.exec("UPDATE apps SET github_repo='https://github.com/owner/salon'");
  const h = vc.jobHooks(user, { appId: "a", source: "github", repo: "owner/salon", branch: "main", head: "0".repeat(40), message: "Logo" });
  h.start({ id: "gh1logo000000000" });
  const first = await h.done({ id: "gh1logo000000000" }, { html: BASE.replace("eski.png", "yeni.png") });
  assert.equal(first.status, "failed"); assert.match(first.error, /yanıt vermedi/);
  const r = await vc.saveJob("gh1logo000000000");
  assert.equal(r.status, "saved"); assert.equal(posts, 1, "ikinci commit oluşmadı"); assert.equal(refs.get("main"), r.sha);
  // dal dışarıdan ilerledi
  const ext = "e".repeat(40); commits.set(ext, { message: "dış", tree: "te", parent: r.sha }); refs.set("main", ext);
  const h2 = vc.jobHooks(user, { appId: "a", source: "github", repo: "owner/salon", branch: "main", head: r.sha, message: "Kapora" });
  h2.start({ id: "gh2kapora0000000" });
  const r2 = await h2.done({ id: "gh2kapora0000000" }, { html: BASE.replace("Randevu al", "Randevu al · 250 TL") });
  assert.equal(r2.status, "review"); assert.equal(refs.get("main"), ext); assert.equal(refs.get(r2.review_branch), r2.sha);
});

test("merge3 bağımsız değişiklikleri birleştirir", () => {
  const b = "a\nb\nc\nd", r = merge3(b, "a\nB\nc\nd", "a\nb\nc\nD");
  assert.equal(r.html, "a\nB\nc\nD"); assert.equal(r.conflicts.length, 0);
  assert.equal(merge3(b, "a\nX\nc\nd", "a\nY\nc\nd").conflicts.length, 1);
});

test("ilişkiler: ödeme, kaporanın eklediği değeri okuyor; logo bağımsız; aynı satırı değiştirenler olası çakışma", async (t) => {
  const { run, job } = fixture(t);
  await run("GET", ""); const m = await head(run, "main");
  for (const b of ["kapora", "odeme", "logo", "baslik1", "baslik2"]) await run("POST", "/branches", { name: b, base: "main", head: m });
  await job("jobR1kapora00000", "kapora", m, BASE.replace("<p>Randevu al</p>", "<p>Randevu al</p>\n<p>Kapora: <b id=kapora>250 TL</b></p>\n<script>window.KAPORA=250</script>"), "Randevuya 250 TL kapora ekle");
  await job("jobR2odeme000000", "odeme", m, BASE.replace("<p>Ödeme</p>", "<p>Ödenecek kapora: <span id=tutar></span></p>\n<script>tutar.textContent=window.KAPORA+' TL'</script>"), "Ödeme ekranında kapora tutarını göster");
  await job("jobR3logo0000000", "logo", m, BASE.replace("eski.png", "yeni.png"), "Logoyu güncelle");
  await job("jobR4b1000000000", "baslik1", m, BASE.replace("<h1>Salon</h1>", "<h1>Salon A</h1>"), "Başlık A");
  await job("jobR5b2000000000", "baslik2", m, BASE.replace("<h1>Salon</h1>", "<h1>Salon B</h1>"), "Başlık B");
  const r = await run("GET", "/relations?into=main");
  assert.equal(r.works.length, 5);
  assert.equal(r.works.find(w => w.branch === "kapora").title, "Randevuya 250 TL kapora ekle");
  assert.deepEqual(r.relations.map(x => x.provider + ">" + x.user), ["kapora>odeme"]);
  assert.match(r.relations[0].reason, /Ödeme ekranında kapora tutarını göster.*Randevuya 250 TL kapora ekle.*KAPORA değerini kullanıyor/);
  assert.deepEqual(r.conflicts.map(c => [c.a, c.b].sort().join("+")), ["baslik1+baslik2"]);
  // kullanıcı öneriyi kaldırabilir
  const hidden = await run("GET", "/relations?into=main&hide=kapora>odeme");
  assert.equal(hidden.relations.length, 0);
  // birleşen çalışma listeden düşer
  await run("POST", "/merge", { from: "logo", into: "main" });
  assert.ok(!(await run("GET", "/relations?into=main")).works.some(w => w.branch === "logo"));
});

test("PR: aynı dal için açık PR varsa yenisi açılmaz, güncellenir", async (t) => {
  const pulls = []; let posts = 0, patches = 0;
  const ok = (data) => ({ ok: true, status: 200, data });
  const gh = async (tok, method, p, body) => {
    const R = "/repos/owner/salon";
    if (method === "GET" && p.startsWith(R + "/pulls?")) { const h = new URL("http://x" + p).searchParams.get("head").split(":")[1]; return ok(pulls.filter(x => x.head.ref === h && x.state === "open")); }
    if (method === "POST" && p === R + "/pulls") { posts++; const pr = { number: pulls.length + 1, state: "open", html_url: "u/" + (pulls.length + 1), head: { ref: body.head }, base: { ref: body.base }, title: body.title, body: body.body }; pulls.push(pr); return ok(pr); }
    if (method === "PATCH" && p.startsWith(R + "/pulls/")) { patches++; const pr = pulls[Number(p.split("/").pop()) - 1]; Object.assign(pr, body); return ok(pr); }
    return assert.fail(method + " " + p);
  };
  const { db, run } = fixture(t, gh);
  db.exec("UPDATE apps SET github_repo='https://github.com/owner/salon'");
  const a = await run("POST", "/pulls?source=github", { repo: "owner/salon", head: "kapora", base: "main", title: "Kapora", body: "ilk" });
  const b = await run("POST", "/pulls?source=github", { repo: "owner/salon", head: "kapora", base: "main", title: "Kapora + ödeme", body: "ikinci" });
  assert.equal(a.number, b.number); assert.equal(b.updated, true); assert.equal(posts, 1); assert.equal(patches, 1);
  assert.equal(pulls[0].body, "ikinci");
});

// Dosya içeriğini commit başına tutan küçük sahte GitHub
function fakeGitHub(initial) {
  const commits = new Map([["c0".padEnd(40, "0"), { html: initial, parent: null, message: "ilk" }]]), refs = new Map([["main", "c0".padEnd(40, "0")]]), trees = new Map(), pulls = []; let n = 1;
  const ok = (data) => ({ ok: true, status: 200, data }), R = "/repos/owner/salon";
  const anc = (sha) => { const out = []; while (sha) { out.push(sha); sha = commits.get(sha)?.parent; } return out; };
  const commit = (parent, html, message) => { const sha = ("c" + n++).padEnd(40, "0"); commits.set(sha, { html, parent, message }); return sha; };
  const api = async (tok, method, p, body) => {
    const u = new URL("http://x" + p), path = decodeURIComponent(u.pathname);
    if (method === "GET" && path.startsWith(R + "/git/ref/heads/")) { const b = path.slice((R + "/git/ref/heads/").length); return refs.has(b) ? ok({ ref: "refs/heads/" + b, object: { type: "commit", sha: refs.get(b) } }) : { ok: false, status: 404 }; }
    if (method === "GET" && path === R + "/commits") return ok(anc(refs.get(u.searchParams.get("sha")) || u.searchParams.get("sha")).slice(0,15).map(sha=>({sha,commit:{message:commits.get(sha).message}})));
    if (method === "GET" && path === R + "/contents/index.html") return ok({ type: "file", encoding: "base64", size: 1, content: Buffer.from(commits.get(u.searchParams.get("ref")).html).toString("base64") });
    if (method === "GET" && path.startsWith(R + "/compare/")) { const [a, b] = path.slice((R + "/compare/").length).split("...").map(x => refs.get(x) || x); const aa = new Set(anc(a)); const bb = anc(b); const mb = bb.find(x => aa.has(x)); const ahead = bb.indexOf(mb); return ok({ status: ahead === 0 ? (a === b ? "identical" : "behind") : "ahead", ahead_by: ahead, behind_by: anc(a).indexOf(mb), merge_base_commit: { sha: mb }, commits: bb.slice(0, ahead).reverse().map(s => ({ sha: s, commit: { message: commits.get(s).message } })) }); }
    if (method === "GET" && path.startsWith(R + "/git/commits/")) return ok({ tree: { sha: "t-" + path.split("/").pop() }, message: commits.get(path.split("/").pop()).message });
    if (method === "POST" && path === R + "/git/trees") { const t = "t" + n++; trees.set(t, body.tree[0].content); return ok({ sha: t }); }
    if (method === "POST" && path === R + "/git/commits") return ok({ sha: commit(body.parents[0], trees.get(body.tree), body.message) });
    if (method === "PATCH" && path.startsWith(R + "/git/refs/heads/")) { const b = path.slice((R + "/git/refs/heads/").length); assert.ok(anc(body.sha).includes(refs.get(b)), "yalnızca ileri sarma"); refs.set(b, body.sha); return ok({}); }
    if (method === "POST" && path === R + "/git/refs") { refs.set(body.ref.replace("refs/heads/", ""), body.sha); return ok({}); }
    if (method === "GET" && path === R + "/pulls") return ok(pulls.filter(x => x.state === "open" && x.head.ref === u.searchParams.get("head").split(":")[1]));
    if (method === "POST" && path === R + "/pulls") { const pr = { number: pulls.length + 1, state: "open", html_url: "u/" + (pulls.length + 1), head: { ref: body.head }, base: { ref: body.base }, title: body.title, body: body.body }; pulls.push(pr); return ok(pr); }
    if (method === "PATCH" && path.startsWith(R + "/pulls/")) { const pr = pulls[Number(path.split("/").pop()) - 1]; Object.assign(pr, body); return ok(pr); }
    return assert.fail(method + " " + p);
  };
  return { api, refs, commits, pulls, branch: (name, html, msg) => { refs.set(name, commit(refs.get("main"), html, msg)); return refs.get(name); } };
}

test("GitHub: ilişki, birlikte önizleme (250 TL) ve birlikte PR; ana dal değişmez, yinelenmez, eski önizleme reddedilir", async (t) => {
  const g = fakeGitHub(BASE);
  const { db, run } = fixture(t, g.api);
  db.exec("UPDATE apps SET github_repo='https://github.com/owner/salon'");
  g.branch("kapora", BASE.replace("<p>Randevu al</p>", "<p>Randevu al</p>\n<script>window.KAPORA=250</script>"), "Randevuya 250 TL kapora ekle");
  g.branch("odeme", BASE.replace("<p>Ödeme</p>", "<p>Ödeme: <span id=tutar></span></p>\n<script>tutar.textContent=window.KAPORA+' TL'</script>"), "Ödeme ekranında kapora tutarını göster");
  g.branch("logo", BASE.replace("eski.png", "yeni.png"), "Logoyu güncelle");
  const Q = "?source=github&repo=owner%2Fsalon";
  const rel = await run("GET", "/relations" + Q + "&into=main&branches=kapora,odeme,logo");
  assert.deepEqual(rel.relations.map(r => r.provider + ">" + r.user), ["kapora>odeme"]);
  assert.match(rel.relations[0].reason, /Ödeme ekranında.*Randevuya 250 TL kapora ekle.*KAPORA/);
  const pv = await run("GET", "/merge-preview" + Q + "&into=main&branches=kapora,odeme");
  assert.ok(pv.ok); assert.match(pv.html, /KAPORA=250/); assert.match(pv.html, /tutar\.textContent/);
  const main0 = g.refs.get("main");
  const body = { repo: "owner/salon", into: "main", branches: ["kapora", "odeme"], heads: pv.heads, titles: { kapora: "Kapora", odeme: "Ödeme" } };
  const pr = await run("POST", "/together" + Q, body);
  assert.equal(pr.updated, false); assert.match(pr.branch, /^gitmapp\/birlikte-/);
  assert.equal(g.refs.get("main"), main0, "ana dal değişmedi");
  assert.equal(g.commits.get(g.refs.get(pr.branch)).html, pv.html, "birlikte dalı önizlenen sürümü taşıyor");
  assert.match(g.pulls[0].body, /Kapsadığı çalışmalar[\s\S]*Kapora[\s\S]*Ödeme[\s\S]*Çalıştırılan kontroller/);
  const again = await run("POST", "/together" + Q, body);
  assert.equal(again.number, pr.number); assert.equal(again.updated, true); assert.equal(g.pulls.length, 1, "tekrar tıklama ikinci PR açmadı");
  // önizlemeden sonra ödeme dalı ilerledi → eski önizleme ile PR hazırlanmaz
  g.refs.set("odeme", (() => { const s = "d1".padEnd(40, "0"); g.commits.set(s, { html: g.commits.get(g.refs.get("odeme")).html + "\n<!-- x -->", parent: g.refs.get("odeme"), message: "dış" }); return s; })());
  await assert.rejects(run("POST", "/together" + Q, body), { status: 409, message: /ilerledi/ });
});

function skillPolicyFixture() {
  const evidence=[{id:'reviewed-skill',version:1,sha256:'a'.repeat(64),manifest:'b'.repeat(64)}];
  const state={required:true,valid:true};
  const serialized=JSON.stringify(evidence);
  const skillPolicy={required:()=>state.required,accepts:input=>Array.isArray(input)&&
    (input.length===0||state.valid&&JSON.stringify(input)===serialized)};
  return {state,evidence,skillPolicy};
}
const jobSpecFor=(branch,head,source='gitmapp')=>({appId:'a',source,branch,head,repo:source==='github'?'owner/salon':undefined,message:'Reviewed job'});

test('skill receipts come only from trusted job hook context and are captured immutably',async t=>{
  const {skillPolicy,evidence}=skillPolicyFixture(),{vc,run,db,user}=fixture(t,undefined,undefined,{skillPolicy});
  await run('GET','');const base=await head(run,'main'),spec=jobSpecFor('main',base);
  assert.throws(()=>vc.jobHooks(user,{...spec,skillEvidence:[],skill_evidence:'[]'}),{code:'skill_approval_changed'});
  const hooks=vc.jobHooks(user,spec,{skillEvidence:evidence});
  evidence[0].manifest='c'.repeat(64);
  hooks.start({id:'trustedreceipt0001'});
  assert.equal(JSON.parse(db.prepare('SELECT skill_evidence FROM job_commits WHERE job_id=?').get('trustedreceipt0001').skill_evidence)[0].manifest,'b'.repeat(64));
  const result=await hooks.done({id:'trustedreceipt0001'},{html:BASE.replace('eski.png','reviewed.png')});
  assert.equal(result.status,'saved');assert.equal('skill_evidence' in result,false);
  const empty=vc.jobHooks(user,jobSpecFor('main',result.sha),{skillEvidence:[]});empty.start({id:'emptyreceipt00001'});
  assert.equal((await empty.done({id:'emptyreceipt00001'},{html:BASE.replace('eski.png','empty.png')})).status,'saved');
});

test('revoked skill evidence cannot be bypassed by turning the flag off before job completion',async t=>{
  const {skillPolicy,evidence,state}=skillPolicyFixture(),{vc,run,db,user}=fixture(t,undefined,undefined,{skillPolicy});
  await run('GET','');const base=await head(run,'main');
  const hooks=vc.jobHooks(user,jobSpecFor('main',base),{skillEvidence:evidence});hooks.start({id:'revokedcompletion1'});
  state.valid=false;state.required=false;
  const result=await hooks.done({id:'revokedcompletion1'},{html:BASE.replace('eski.png','revoked.png')});
  assert.equal(result.status,'rejected');assert.equal(await head(run,'main'),base);
  assert.equal(db.prepare('SELECT html FROM job_commits WHERE job_id=?').get('revokedcompletion1').html,null);
  assert.equal((await vc.saveJob('revokedcompletion1')).status,'rejected');
});

test('skill approval is rechecked after every legacy GitHub wait before further writes or success',async t=>{
  const boundaries=[['head','GET','/git/ref/heads/main'],['history','GET','/commits?',true],
    ['parent','GET','/git/commits/'],['tree','POST','/git/trees'],['commit','POST','/git/commits'],
    ['update-ref','PATCH','/git/refs/heads/main'],['review-ref','POST','/git/refs',true]];
  for(const [label,method,path,advanced] of boundaries)await t.test(label,async t=>{
    const g=fakeGitHub(BASE),{state,evidence,skillPolicy}=skillPolicyFixture(),calls=[];
    const base=g.refs.get('main');if(advanced)g.branch('main',BASE.replace('eski.png','external.png'),'External change');
    const before=g.refs.get('main');
    const gh=async(...args)=>{
      calls.push([args[1],args[2]]);const result=await g.api(...args);
      if(args[1]===method&&args[2].includes(path)){await Promise.resolve();state.valid=false;state.required=false;}
      return result;
    };
    const {db,vc,user}=fixture(t,gh,undefined,{skillPolicy});db.exec("UPDATE apps SET github_repo='https://github.com/owner/salon'");
    const id='boundary-'+label,hooks=vc.jobHooks(user,jobSpecFor('main',base,'github'),{skillEvidence:evidence});hooks.start({id});
    const result=await hooks.done({id},{html:BASE.replace('eski.png','candidate.png')});
    assert.equal(result.status,'rejected');assert.equal(calls.at(-1)[0],method);assert.ok(calls.at(-1)[1].includes(path));
    assert.equal(db.prepare('SELECT html FROM job_commits WHERE job_id=?').get(id).html,null);
    if(label!=='update-ref')assert.equal(g.refs.get('main'),before);
    assert.equal(g.refs.size,label==='review-ref'?2:1);
  });
});

test('retry validates persisted skill evidence even after the strict flag is disabled',async t=>{
  const {state,evidence,skillPolicy}=skillPolicyFixture(),g=fakeGitHub(BASE),calls=[];
  const gh=async(...args)=>{calls.push(args[1]+' '+args[2]);if(args[1]==='POST'&&args[2].endsWith('/git/trees'))throw Error('temporary gateway failure');return g.api(...args);};
  const {db,vc,run,user}=fixture(t,gh,undefined,{skillPolicy});db.exec("UPDATE apps SET github_repo='https://github.com/owner/salon'");
  const base=g.refs.get('main'),id='persisted-retry-1',hooks=vc.jobHooks(user,jobSpecFor('main',base,'github'),{skillEvidence:evidence});
  hooks.start({id});assert.equal((await hooks.done({id},{html:BASE.replace('eski.png','retry.png')})).status,'failed');
  const count=calls.length;state.valid=false;state.required=false;
  assert.equal((await run('POST','/jobs/'+id+'/retry')).status,'rejected');
  assert.equal(calls.length,count);assert.equal(g.refs.get('main'),base);
  assert.equal(db.prepare('SELECT html FROM job_commits WHERE job_id=?').get(id).html,null);
});

test('restart migrates missing skill receipts fail closed and resumes only accepted persisted evidence',async t=>{
  const {state,evidence,skillPolicy}=skillPolicyFixture(),db=new DatabaseSync(':memory:');
  // Pre-policy schema: existing rows acquire NULL receipts, never automatic approval.
  db.exec(`CREATE TABLE job_commits(job_id TEXT PRIMARY KEY,user_id TEXT NOT NULL,app_id TEXT NOT NULL,source TEXT NOT NULL,repo TEXT,
    branch TEXT NOT NULL,base_head TEXT NOT NULL,message TEXT NOT NULL,html TEXT,status TEXT NOT NULL,sha TEXT,review_branch TEXT,error TEXT,
    tries INTEGER NOT NULL DEFAULT 0,created INTEGER NOT NULL,updated INTEGER NOT NULL)`);
  const first=fixture(t,undefined,db,{skillPolicy});await first.run('GET','');const base=await head(first.run,'main');
  const insert=db.prepare('INSERT INTO job_commits(job_id,user_id,app_id,source,branch,base_head,message,html,status,skill_evidence,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)');
  for(const [id,receipt] of [['missing-receipt',null],['revoked-receipt',JSON.stringify(evidence)],['empty-receipt','[]']])
    insert.run(id,'owner','a','gitmapp','main',base,'Restart',BASE.replace('eski.png',id+'.png'),'saving',receipt,1,1);
  state.valid=false;
  const reopened=fixture(t,undefined,db,{skillPolicy});await new Promise(resolve=>setTimeout(resolve,1700));
  for(const id of ['missing-receipt','revoked-receipt']){
    assert.equal(reopened.vc.jobRow(id).status,'rejected');assert.equal(db.prepare('SELECT html FROM job_commits WHERE job_id=?').get(id).html,null);
  }
  assert.equal(reopened.vc.jobRow('empty-receipt').status,'saved');
  assert.match((await reopened.run('GET','/branch?name=main')).html,/empty-receipt\.png/);
  assert.equal(db.prepare('SELECT count(*) n FROM project_commits').get().n,2);
});

test('an orphan job ID cannot replace its receipt or retain new output for an unreviewed retry',async t=>{
  const {state,evidence,skillPolicy}=skillPolicyFixture(),{db,vc,run,user}=fixture(t,undefined,undefined,{skillPolicy});
  await run('GET','');const base=await head(run,'main'),spec=jobSpecFor('main',base),id='orphan-receipt-job';
  const old=vc.jobHooks(user,spec,{skillEvidence:[]});old.start({id});old.fail({id});
  const read=()=>db.prepare('SELECT * FROM job_commits WHERE job_id=?').get(id),before=read();
  // A write failure previously retained the new HTML under the orphan's []
  // receipt, allowing saveJob/restart to publish it after the new skill revoked.
  db.exec("CREATE TRIGGER fail_new_job BEFORE INSERT ON project_commits BEGIN SELECT RAISE(ABORT,'temporary local write failure'); END");
  const replacement=vc.jobHooks(user,spec,{skillEvidence:evidence});
  assert.throws(()=>replacement.start({id}),{code:'job_binding_changed'});
  await assert.rejects(replacement.done({id},{html:BASE.replace('eski.png','unreviewed-retry.png')}),{code:'job_binding_changed'});
  assert.throws(()=>replacement.fail({id}),{code:'job_binding_changed'});
  assert.deepEqual(read(),before);
  state.valid=false;assert.equal((await vc.saveJob(id)).status,'dropped');
  assert.deepEqual(read(),before);assert.equal(await head(run,'main'),base);
});

test('job hook identity includes owner and destination while same-binding replay stays idempotent',async t=>{
  const {skillPolicy}=skillPolicyFixture(),{db,vc,run,user}=fixture(t,undefined,undefined,{skillPolicy});
  await run('GET','');const base=await head(run,'main'),spec=jobSpecFor('main',base),id='immutable-job-binding';
  const hooks=vc.jobHooks(user,spec,{skillEvidence:[]});hooks.start({id});
  const read=()=>db.prepare('SELECT * FROM job_commits WHERE job_id=?').get(id),initial=read();
  for(const [field,value] of Object.entries({user_id:'other',app_id:'other-app',source:'github',repo:'owner/another',branch:'other-branch',base_head:'f'.repeat(40)})){
    db.prepare('UPDATE job_commits SET '+field+'=? WHERE job_id=?').run(value,id);
    const before=read();
    assert.throws(()=>hooks.start({id}),{code:'job_binding_changed'},field);
    await assert.rejects(hooks.done({id},{html:BASE.replace('eski.png','candidate.png')}),{code:'job_binding_changed'},field);
    assert.throws(()=>hooks.fail({id}),{code:'job_binding_changed'},field);
    assert.deepEqual(read(),before);
    db.prepare('UPDATE job_commits SET '+field+'=? WHERE job_id=?').run(initial[field],id);
  }
  const replay=vc.jobHooks(user,{...spec,message:'New display label'},{skillEvidence:[]});
  replay.start({id});assert.deepEqual(read(),initial);
  assert.equal((await replay.done({id},{html:BASE.replace('eski.png','accepted.png')})).status,'saved');
});
