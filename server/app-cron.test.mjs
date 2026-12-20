import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { auditArtifactWithSupervisors } from "./antigravity-agent.mjs";
import { registerAppBackend } from "./app-backend.mjs";
import { registerAppFunctions } from "./app-functions.mjs";
import {
  computeNextRunAt,
  parseCronExpression,
  registerAppCron,
  validCronName,
} from "./app-cron.mjs";
import { buildFullstackProjectFiles, buildZipBuffer, verifyFullstackSandbox } from "./fullstack-bundle.mjs";

test("Cron ayrıştırıcı, presetler, >=5 dk aralığı ve computeNextRunAt", () => {
  assert.equal(validCronName("gunluk-ozet"), true);
  assert.equal(validCronName("Bad Name!"), false);

  const daily = parseCronExpression("@daily");
  assert.equal(daily.normalized, "0 0 * * *");
  const fromMs = Date.UTC(2026, 0, 1, 10, 15, 0);
  const nextDaily = computeNextRunAt("@daily", fromMs);
  assert.equal(new Date(nextDaily).toISOString(), "2026-01-02T00:00:00.000Z");

  const every15 = computeNextRunAt("@every_15m", Date.UTC(2026, 0, 1, 10, 7, 0));
  assert.equal(new Date(every15).toISOString(), "2026-01-01T10:15:00.000Z");

  // Her dakika veya 2 dakikada bir görevler engellenir
  assert.throws(() => parseCronExpression("* * * * *"), (e) => e.status === 400);
  assert.throws(() => parseCronExpression("*/2 * * * *"), (e) => e.status === 400);
  assert.throws(() => parseCronExpression("1 2 3"), (e) => e.status === 400);
});

test("registerAppCron: db_rollup, db_cleanup, fn_route ve tickDueJobs (birim)", async () => {
  const db = new DatabaseSync(":memory:");
  const need = (cond, status, msg) => { if (!cond) { const e = new Error(msg); e.status = status; throw e; } };
  const backend = registerAppBackend({ db, need, secret: "cron-unit-sec" });
  const appFunctions = registerAppFunctions({ db, appBackend: backend, secret: "cron-unit-sec" });
  const cron = registerAppCron({ db, appBackend: backend, appFunctions });

  appFunctions.upsertRoute("app1", {
    name: "tick-counter",
    kind: "db_action",
    method: "POST",
    authMode: "org_member",
    config: { action: "increment_counter", key: "cron_hits", delta: 2 },
  });

  // 2 kayıt ekle, birini eski tarihli yap
  const rec1 = backend.createRecord("pub:demo", "org_tasks", { title: "Eski" }, { orgId: "org_test1", systemWrite: true });
  backend.createRecord("pub:demo", "org_tasks", { title: "Yeni" }, { orgId: "org_test1", systemWrite: true });
  db.prepare("UPDATE app_records SET created='2020-01-01 00:00:00' WHERE id=?").run(rec1.id);

  const rollupJob = cron.upsertJob("app1", "pub:demo", {
    name: "gunluk-ozet",
    schedule: "@daily",
    actionKind: "db_rollup",
    orgId: "org_test1",
    config: { sourceCollection: "org_tasks", targetCollection: "org_daily_reports", label: "Günlük" },
  });
  const cleanupJob = cron.upsertJob("app1", "pub:demo", {
    name: "eski-temizlik",
    schedule: "@hourly",
    actionKind: "db_cleanup",
    orgId: "org_test1",
    config: { collection: "org_tasks", olderThanDays: 30 },
  });
  const fnJob = cron.upsertJob("app1", "pub:demo", {
    name: "sayac-tetik",
    schedule: "@every_5m",
    actionKind: "fn_route",
    orgId: "org_test1",
    config: { routeName: "tick-counter", payload: {} },
  });

  // Vadesi gelmiş gibi işaretle ve tickDueJobs çalıştır
  db.prepare("UPDATE app_cron_jobs SET next_run_at=?").run(Date.now() - 1000);
  const tick = await cron.tickDueJobs(Date.now());
  assert.equal(tick.checked, 3);
  assert.equal(tick.ran, 3);

  const reports = db.prepare("SELECT data FROM app_records WHERE scope=? AND collection=? AND org_id=?").all("pub:demo", "org_daily_reports", "org_test1").map((r) => JSON.parse(r.data));
  assert.equal(reports.length, 1);
  assert.equal(reports[0].count, 2);

  const remainingTasks = db.prepare("SELECT data FROM app_records WHERE scope=? AND collection=? AND org_id=?").all("pub:demo", "org_tasks", "org_test1").map((r) => JSON.parse(r.data));
  assert.equal(remainingTasks.length, 1);
  assert.equal(remainingTasks[0].title, "Yeni");

  const counterRow = db.prepare("SELECT v FROM app_data WHERE slug=? AND k=?").get("pub:demo", "cron_hits");
  assert.equal(JSON.parse(counterRow.v), 2);

  assert.equal(cron.listRuns("app1").length, 3);
  assert.equal(cron.deleteJob("app1", rollupJob.name).deleted, true);
  assert.equal(cron.deleteJob("app1", cleanupJob.name).deleted, true);
  assert.equal(cron.deleteJob("app1", fnJob.name).deleted, true);
  db.close();
});

test("Denetmen saas-storage ve saas-cron kontrolleri", () => {
  const html = `<!doctype html><html lang="tr"><head><title>Belge SaaS</title></head><body><script>window.GitmappStorage.list();window.GitmappCron.jobs();</script></body></html>`;
  const r = auditArtifactWithSupervisors(html, {
    prompt: "Belge yükleme ve günlük cron raporu olan SaaS uygulaması yap",
    kind: "app",
  });
  const checks = r.supervisors.flatMap((s) => s.checks || []);
  assert.equal(checks.find((c) => c.id === "saas-storage")?.status, "passed");
  assert.equal(checks.find((c) => c.id === "saas-cron")?.status, "passed");
});

test("Bağımsız Docker paketi: 8 dosya, STORAGE_DIR=/data/uploads ve sandbox /_files + /_cron geçer", async () => {
  const files = buildFullstackProjectFiles(
    { title: "Dosya ve Cron SaaS", slug: "dosya-cron-saas", html: "<!doctype html><html><head><title>Test</title></head><body><script>window.GitmappStorage&&window.GitmappCron</script></body></html>" },
    { cronJobs: [{ name: "daily-rollup", schedule: "@daily", actionKind: "db_rollup", config: { sourceCollection: "org_deals", targetCollection: "org_reports" }, enabled: true }] }
  );
  assert.equal(files.length, 8);
  const envEx = files.find((f) => f.path === ".env.example")?.content || "";
  assert.match(envEx, /STORAGE_DIR=\/data\/uploads/);
  const zip = buildZipBuffer(files);
  assert.ok(zip.length > 1000);
  const ver = await verifyFullstackSandbox(files, { timeoutMs: 20000 });
  assert.equal(ver.ok, true, ver.output);
  assert.equal(ver.failed, 0);
});

test("Gerçek sunucu: /api/apps/:id/cron/jobs, manuel koşu, /<slug>/_cron/* RBAC ve UI sözleşmesi", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-cron-http-"));
  const port = await new Promise((res) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); });
  });
  const base = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, ["--no-warnings", "server/server.mjs"], {
    env: {
      ...process.env,
      PORT: String(port),
      DB_PATH: path.join(dir, "data.db"),
      APP_STORAGE_DIR: path.join(dir, "uploads"),
      SITE_URL: base,
      APP_HOST: "apps.test",
      ALLOW_SELF_SIGNUP: "1",
      APP_CRON_POLL_MS: "0",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(() => {
    child.kill("SIGTERM");
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  });
  await new Promise((resolve, reject) => {
    let out = "";
    const timer = setTimeout(() => reject(new Error("start timeout: " + out)), 10000);
    const on = (d) => { out += d.toString(); if (out.includes("Gitmapp API :")) { clearTimeout(timer); resolve(); } };
    child.stdout.on("data", on); child.stderr.on("data", on);
    child.on("exit", (c) => { clearTimeout(timer); reject(new Error("exited " + c + ": " + out)); });
  });

  const http = await import("node:http");
  const req = (method, p, { host, tok, orgId, body } = {}) => new Promise((resolve, reject) => {
    const payload = body !== undefined ? JSON.stringify(body) : null;
    const r = http.request({
      hostname: "127.0.0.1",
      port,
      path: p,
      method,
      headers: {
        ...(host ? { Host: host } : {}),
        ...(tok ? { Authorization: "Bearer " + tok } : {}),
        ...(orgId ? { "X-GM-Org": orgId } : {}),
        ...(payload !== null ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) } : {}),
      },
    }, (res) => {
      const ch = [];
      res.on("data", (c) => ch.push(c));
      res.on("end", () => {
        let data = {};
        try { data = JSON.parse(Buffer.concat(ch).toString("utf8")); } catch {}
        resolve({ status: res.statusCode, data });
      });
    });
    r.on("error", reject);
    if (payload !== null) r.write(payload);
    r.end();
  });

  const owner = await req("POST", "/api/auth/register", { body: { email: "cron-owner@example.test", password: "Password123!", name: "Sahip" } });
  const oTok = owner.data.token;
  const created = await req("POST", "/api/apps", {
    tok: oTok,
    body: {
      title: "Cron SaaS",
      html: "<!doctype html><html lang='tr'><head><title>Cron</title></head><body><script>window.GitmappCron&&window.GitmappCron.jobs()</script></body></html>",
      meta: { kind: "app" },
    },
  });
  const appId = created.data.id || created.data.app?.id;
  await req("POST", `/api/apps/${appId}/publish`, { tok: oTok, body: { slug: "cron-saas" } });

  const u1 = await req("POST", "/cron-saas/_auth/register", { host: "apps.test", body: { email: "o@t.com", password: "Password123", name: "O" } });
  const u2 = await req("POST", "/cron-saas/_auth/register", { host: "apps.test", body: { email: "m@t.com", password: "Password123", name: "M" } });
  const orgA = await req("POST", "/cron-saas/_org", { host: "apps.test", tok: u1.data.token, body: { name: "Acme" } });
  const oid = orgA.data.org.id;
  const inv = await req("POST", `/cron-saas/_org/${oid}/invites`, { host: "apps.test", tok: u1.data.token, body: { email: "m@t.com", role: "member" } });
  await req("POST", "/cron-saas/_org/accept", { host: "apps.test", tok: u2.data.token, body: { code: inv.data.invite.code } });

  const saved = await req("PUT", `/api/apps/${appId}/cron/jobs`, {
    tok: oTok,
    body: {
      name: "gunluk-ozet",
      schedule: "@daily",
      actionKind: "db_rollup",
      orgId: oid,
      config: { sourceCollection: "org_deals", targetCollection: "org_reports", label: "Günlük" },
    },
  });
  assert.equal(saved.status, 200);

  // Member 403, Owner 200 ve manuel çalıştırma 200
  assert.equal((await req("GET", "/cron-saas/_cron/jobs", { host: "apps.test", tok: u2.data.token, orgId: oid })).status, 403);
  const pubJobs = await req("GET", "/cron-saas/_cron/jobs", { host: "apps.test", tok: u1.data.token, orgId: oid });
  assert.equal(pubJobs.status, 200);
  assert.equal(pubJobs.data.jobs.length, 1);

  const runOut = await req("POST", "/cron-saas/_cron/jobs/gunluk-ozet/run", { host: "apps.test", tok: u1.data.token, orgId: oid, body: {} });
  assert.equal(runOut.status, 200);
  assert.equal(runOut.data.ok, true);

  const hosting = await req("GET", `/api/apps/${appId}/hosting`, { tok: oTok });
  assert.equal(hosting.data.backend.cronJobCount, 1);
  assert.equal(hosting.data.backend.hasGitmappCronScript, true);

  const st = fs.readFileSync(new URL("../spectrum/seven-tools.js", import.meta.url), "utf8");
  assert.ok(st.includes("window.GitmappCron=cron"));
});
