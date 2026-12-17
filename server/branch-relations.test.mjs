import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { analyzeLocalBranchRelations, analyzeRemotePullRelations } from "./branch-relations.mjs";

function makeDb() {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE apps (id TEXT PRIMARY KEY, owner_id TEXT, github_repo TEXT, title TEXT);
    CREATE TABLE project_commits (
      app_id TEXT NOT NULL, sha TEXT NOT NULL, parent TEXT, message TEXT NOT NULL, html TEXT NOT NULL,
      created TEXT NOT NULL DEFAULT '2026-12-17T00:00:00.000Z', PRIMARY KEY(app_id, sha)
    );
    CREATE TABLE project_branches (app_id TEXT NOT NULL, name TEXT NOT NULL, head TEXT NOT NULL, PRIMARY KEY(app_id, name));
    CREATE TABLE project_pulls (
      app_id TEXT NOT NULL, number INTEGER NOT NULL, head TEXT NOT NULL, base TEXT NOT NULL DEFAULT 'main',
      title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', state TEXT NOT NULL DEFAULT 'open',
      created TEXT NOT NULL DEFAULT '2026-12-17T00:00:00.000Z', updated TEXT NOT NULL DEFAULT '2026-12-17T00:00:00.000Z',
      merged_at TEXT, PRIMARY KEY(app_id, number)
    );
    CREATE TABLE job_commits (
      job_id TEXT PRIMARY KEY, app_id TEXT NOT NULL, branch TEXT, review_branch TEXT, status TEXT NOT NULL
    );
  `);
  return db;
}

test("stacked PR ve sembol bağımlılığında birleştirme sırasını ve canlı dalı doğru hesaplar", () => {
  const db = makeDb();
  const baseHtml = "<!doctype html>\n<html>\n<body>\n<main id=\"root\"><h1>Mağaza</h1></main>\n</body>\n</html>";
  const branchAHtml = "<!doctype html>\n<html>\n<body>\n<main id=\"root\"><h1>Mağaza</h1><div id=\"cartBox\"></div></main>\n<script>\nfunction renderCart(){ return 1; }\n</script>\n</body>\n</html>";
  const branchBHtml = "<!doctype html>\n<html>\n<body>\n<main id=\"root\"><h1>Mağaza</h1><div id=\"cartBox\"></div><button id=\"payBtn\">Öde</button></main>\n<script>\nfunction renderCart(){ return 1; }\nfunction checkout(){ return renderCart() + 1; }\n</script>\n</body>\n</html>";

  db.prepare("INSERT INTO apps VALUES ('app1','u1',NULL,'Mağaza')").run();
  db.prepare("INSERT INTO project_commits(app_id,sha,parent,message,html) VALUES (?,?,?,?,?)").run("app1", "c0", null, "İlk sürüm", baseHtml);
  db.prepare("INSERT INTO project_commits(app_id,sha,parent,message,html) VALUES (?,?,?,?,?)").run("app1", "c1", "c0", "Sepet motoru", branchAHtml);
  db.prepare("INSERT INTO project_commits(app_id,sha,parent,message,html) VALUES (?,?,?,?,?)").run("app1", "c2", "c1", "Ödeme adımı", branchBHtml);
  db.prepare("INSERT INTO project_branches VALUES (?,?,?)").run("app1", "main", "c0");
  db.prepare("INSERT INTO project_branches VALUES (?,?,?)").run("app1", "feat/cart", "c1");
  db.prepare("INSERT INTO project_branches VALUES (?,?,?)").run("app1", "feat/checkout", "c2");
  db.prepare("INSERT INTO project_pulls(app_id,number,head,base,title,state) VALUES (?,?,?,?,?,?)").run("app1", 1, "feat/cart", "main", "Sepet motoru", "open");
  db.prepare("INSERT INTO project_pulls(app_id,number,head,base,title,state) VALUES (?,?,?,?,?,?)").run("app1", 2, "feat/checkout", "feat/cart", "Ödeme akışı", "open");
  db.prepare("INSERT INTO job_commits VALUES ('j1','app1','feat/checkout',NULL,'running')").run();

  const res = analyzeLocalBranchRelations(db, "app1");
  assert.equal(res.defaultBranch, "main");
  assert.ok(res.relations.some(r => r.kind === "stacked_base" && r.fromBranch === "feat/cart" && r.toBranch === "feat/checkout"));
  assert.deepEqual(res.mergeOrder.map(m => m.branch), ["feat/cart", "feat/checkout"]);
  assert.equal(res.branches.find(b => b.name === "feat/checkout")?.live, true);
  assert.equal(res.branches.find(b => b.name === "feat/cart")?.live, false);
  assert.match(res.summary, /feat\/checkout.*çalışıyor/i);
});

test("iki kardeş dal arasında sembol bağımlılığı ve çakışmayı ayrı ayrı yakalar", () => {
  const db = makeDb();
  const baseHtml = "<!doctype html>\n<html>\n<body>\n<h1>Başlık</h1>\n<div id=\"app\"></div>\n</body>\n</html>";
  const aHtml = "<!doctype html>\n<html>\n<body>\n<h1>Ana Vitrin</h1>\n<div id=\"app\"></div>\n<script>function priceFormat(v){return v+' TL';}</script>\n</body>\n</html>";
  const bHtml = "<!doctype html>\n<html>\n<body>\n<h1>Karanlık Vitrin</h1>\n<div id=\"app\"></div>\n<script>console.log(priceFormat(100));</script>\n</body>\n</html>";

  db.prepare("INSERT INTO apps VALUES ('app2','u1',NULL,'Vitrin')").run();
  db.prepare("INSERT INTO project_commits(app_id,sha,parent,message,html) VALUES (?,?,?,?,?)").run("app2", "m0", null, "Temel", baseHtml);
  db.prepare("INSERT INTO project_commits(app_id,sha,parent,message,html) VALUES (?,?,?,?,?)").run("app2", "a1", "m0", "Fiyat yardımcısı", aHtml);
  db.prepare("INSERT INTO project_commits(app_id,sha,parent,message,html) VALUES (?,?,?,?,?)").run("app2", "b1", "m0", "Kart başlığı", bHtml);
  db.prepare("INSERT INTO project_branches VALUES (?,?,?)").run("app2", "main", "m0");
  db.prepare("INSERT INTO project_branches VALUES (?,?,?)").run("app2", "feat/price", "a1");
  db.prepare("INSERT INTO project_branches VALUES (?,?,?)").run("app2", "feat/card", "b1");
  db.prepare("INSERT INTO project_pulls(app_id,number,head,base,title,state) VALUES (?,?,?,?,?,?)").run("app2", 1, "feat/price", "main", "Fiyat yardımcısı", "open");
  db.prepare("INSERT INTO project_pulls(app_id,number,head,base,title,state) VALUES (?,?,?,?,?,?)").run("app2", 2, "feat/card", "main", "Kart görünümü", "open");

  const res = analyzeLocalBranchRelations(db, "app2");
  const symDep = res.relations.find(r => r.kind === "symbol_dep");
  assert.ok(symDep, "Expected symbol_dep relation");
  assert.equal(symDep.fromBranch, "feat/price");
  assert.equal(symDep.toBranch, "feat/card");
  assert.equal(symDep.symbol, "priceFormat");
  assert.equal(res.conflicts.length, 1);
  assert.deepEqual(res.mergeOrder.map(m => m.branch), ["feat/price", "feat/card"]);
  assert.ok(res.mergeOrder[0].conflictsWith.includes("feat/card"));
});

test("analyzeRemotePullRelations GitHub PR bağımlılık ve geride kalma durumlarını çıkarır", () => {
  const branches = [
    { name: "main", isDefault: true, ahead: 0, behind: 0 },
    { name: "feat/auth", isDefault: false, ahead: 2, behind: 0 },
    { name: "feat/profile", isDefault: false, ahead: 1, behind: 3 }
  ];
  const pulls = [
    { number: 10, state: "open", head: "feat/auth", base: "main", title: "Auth" },
    { number: 11, state: "open", head: "feat/profile", base: "feat/auth", title: "Profile" }
  ];
  const res = analyzeRemotePullRelations(branches, pulls, "main");
  assert.ok(res.relations.some(r => r.kind === "stacked_base" && r.fromPr === 10 && r.toPr === 11));
  assert.ok(res.relations.some(r => r.kind === "stale_base" && r.toBranch === "feat/profile" && r.behind === 3));
  assert.deepEqual(res.mergeOrder.map(m => m.branch), ["feat/auth", "feat/profile"]);
});
