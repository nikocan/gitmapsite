// v6.9 Arka plan görevleri: tek liste, takılı "Çalışıyor" yok, durdurma kalıcı, başkasının işi görünmez, Kod Ajanı yalnız yöneticiye.
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { registerTasks, jobState } from "./tasks.mjs";

function setup() {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE ai_jobs(id TEXT PRIMARY KEY,user_id TEXT,kind TEXT,status TEXT,result TEXT,error TEXT,created INTEGER,finished INTEGER);
    CREATE TABLE agent_runs(id TEXT PRIMARY KEY, project_id TEXT, owner_id TEXT, task TEXT, source TEXT, status TEXT, result TEXT, events TEXT, created TEXT DEFAULT (datetime('now')), updated TEXT DEFAULT (datetime('now')));`);
  const routes = {}; const JOBS = new Map(); const T = Date.now();
  registerTasks({ db, route: (m, p, fn) => { routes[m + " " + p] = fn; }, need: (c, s, m) => { if (!c) { const e = new Error(m); e.status = s; throw e; } }, isAdmin: (u) => u.id === "admin", jobs: () => JOBS, now: () => T });
  const list = (user) => routes["GET /api/me/tasks"]({ user });
  const ins = db.prepare("INSERT INTO ai_jobs(id,user_id,kind,status,error,created,finished,label) VALUES(?,?,?,?,?,?,?,?)");
  return { db, JOBS, T, list, ins };
}

test("çalışan, biten, durdurulan ve yarıda kalan işler doğru bölümde; başkasının işi görünmez", () => {
  const { JOBS, T, list, ins } = setup();
  ins.run("a", "u1", "build", "running", null, T - 65000, null, "Kafe sitesi yap");
  JOBS.set("a", { id: "a", uid: "u1", status: "running", label: "Kafe sitesi yap" });
  ins.run("b", "u1", "update", "done", null, T - 3600e3, T - 3500e3, "Menüyü düzelt");
  ins.run("c", "u1", "build", "canceled", "İşi durdurdun", T - 7200e3, T - 7100e3, "Oyun yap");
  ins.run("d", "u1", "build", "running", null, T - 9000e3, null, "Sunucu yeniden başlamadan önce"); // bellekte yok → hayalet olmamalı
  ins.run("e", "u2", "build", "running", null, T - 1000, null, "Başkasının işi");
  ins.run("f", "u1", "build", "done", null, T - 2 * 864e5, T - 2 * 864e5, "Eski iş"); // 24 saatten eski
  const r = list({ id: "u1" });
  assert.equal(r.count, 1);
  assert.deepEqual(r.running.map((x) => [x.id, x.title, x.secs, x.canStop, x.type]), [["a", "Kafe sitesi yap", 65, true, "uretim"]]);
  const st = Object.fromEntries(r.done.map((x) => [x.id, x.state]));
  assert.deepEqual(st, { b: "done", c: "stopped", d: "interrupted" });
  assert.match(r.done.find((x) => x.id === "d").detail, /yarıda kaldı/);
  assert.ok(!JSON.stringify(r).includes("Başkasının işi") && !JSON.stringify(r).includes("Eski iş"));
  // durdurulan iş bellekte "canceled" olunca yenilemede Çalışıyor'a dönmez
  JOBS.get("a").status = "canceled";
  const r2 = list({ id: "u1" });
  assert.equal(r2.count, 0); assert.equal(r2.done.find((x) => x.id === "a").state, "stopped");
});

test("Kod Ajanı çalıştırmaları yöneticiye tümünü, kullanıcıya yalnız kendi işlerini gösterir", () => {
  const { db, list } = setup();
  const ins = db.prepare("INSERT INTO agent_runs(id, owner_id, task, status) VALUES(?,?,?,?)");
  ins.run("r1", "admin", "Ödeme sayfasını düzelt", "waiting"); ins.run("r2", "admin", "README güncelle", "waiting_ci"); ins.run("r3", "admin", "Eski görev", "merged"); ins.run("r4", "admin", "İptal", "cancelled");
  ins.run("r5", "u1", "Kullanıcı görevi", "running");
  assert.deepEqual(list({ id: "u1" }).running.map((x) => x.id), ["r5"]);
  assert.equal(list({ id: "u2" }).count, 0);
  const a = list({ id: "admin" });
  assert.deepEqual(a.running.map((x) => x.id).sort(), ["r1", "r2", "r5"]);
  assert.equal(a.running.find((x) => x.id === "r1").detail, "Yanıtını bekliyor");
  assert.deepEqual(Object.fromEntries(a.done.map((x) => [x.id, x.state])), { r3: "done", r4: "stopped" });
  assert.ok(a.running.every((x) => x.type === "kod-ajani" && x.open.view === "kod-ajani"));
});

test("girişsiz istek reddedilir; jobState eşlemesi", () => {
  const { list } = setup();
  assert.throws(() => list(null), /Giriş/);
  assert.equal(jobState({ status: "running" }, null), "interrupted");
  assert.equal(jobState({ status: "error" }, null), "failed");
  assert.equal(jobState({}, { status: "done" }), "done");
});
