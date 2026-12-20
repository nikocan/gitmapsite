import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  isServiceRoleKey,
  auditPublishReadiness,
  applySafePublishFixes,
  registerPublishShield,
} from "./publish-shield.mjs";
import { registerReleases } from "./releases.mjs";

function makeHarness(overrides = {}) {
  const db = new DatabaseSync(":memory:");
  db.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE apps(
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      title TEXT,
      slug TEXT,
      description TEXT DEFAULT '',
      category TEXT DEFAULT 'diger',
      html TEXT DEFAULT '',
      status TEXT DEFAULT 'draft',
      updated TEXT
    );
    CREATE TABLE app_data(
      slug TEXT NOT NULL,
      k TEXT NOT NULL,
      v TEXT,
      updated TEXT DEFAULT (datetime('now')),
      PRIMARY KEY(slug, k)
    );
    CREATE TABLE app_records(
      scope TEXT NOT NULL,
      collection TEXT NOT NULL,
      id TEXT NOT NULL,
      data TEXT NOT NULL,
      owner_id TEXT DEFAULT '',
      created TEXT DEFAULT (datetime('now')),
      updated TEXT DEFAULT (datetime('now')),
      PRIMARY KEY(scope, collection, id)
    );
    CREATE TABLE app_users(
      scope TEXT NOT NULL,
      id TEXT NOT NULL,
      email TEXT NOT NULL,
      pass TEXT NOT NULL,
      PRIMARY KEY(scope, id)
    );
    INSERT INTO apps(id,owner_id,title,slug,description,category,html,status) VALUES
      ('app1','u1','Kafe Deniz','kafe-deniz','Taze kahve ve tatlılar','isletme','<!doctype html><html lang="tr"><head><title>Kafe Deniz</title><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="description" content="Taze kahve"></head><body><h1>Kafe Deniz v1</h1></body></html>','published'),
      ('app2','u2','Başka Proje','baska','','diger','<p>other</p>','draft');
    INSERT INTO app_data(slug,k,v) VALUES ('kafe-deniz','tema','"koyu"');
    INSERT INTO app_records(scope,collection,id,data,owner_id) VALUES
      ('pub:kafe-deniz','orders','o1','{"item":"Latte"}','u_c1'),
      ('pub:kafe-deniz','my_notes','n1','{"text":"Gizli not"}','u_c2');
    INSERT INTO app_users(scope,id,email,pass) VALUES
      ('pub:kafe-deniz','u_c1','a@example.com','salt:hashsecret');
  `);

  const routes = [];
  const route = (method, pattern, handler) => {
    const keys = [];
    const rx = new RegExp("^" + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return "([^/]+)"; }) + "$");
    routes.push({ method, rx, keys, handler });
  };
  const need = (cond, status, message) => {
    if (!cond) throw Object.assign(new Error(message), { status });
  };
  const ownApp = (u, id) => {
    const a = db.prepare("SELECT * FROM apps WHERE id=?").get(id);
    need(a, 404, "Uygulama bulunamadı");
    need(a.owner_id === u.id, 403, "Bu uygulama size ait değil");
    return a;
  };

  const relApi = registerReleases({ db, route, need, ownApp });
  const shield = registerPublishShield({
    db,
    route,
    need,
    ownApp,
    relApi,
    verifyRuntimeFn: overrides.verifyRuntimeFn || (async () => ({ ran: true, passed: true, skipped: false, durationMs: 320, issues: [] })),
  });

  async function call(method, rawUrl, { user = null, body = {} } = {}) {
    const url = new URL("https://api.gitmapp.test" + rawUrl);
    for (const r of routes) {
      if (r.method !== method) continue;
      const m = r.rx.exec(url.pathname);
      if (!m) continue;
      const params = {};
      r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
      try {
        const data = await r.handler({ user, body, params, url });
        return { status: 200, data };
      } catch (err) {
        return { status: err.status || 500, data: { error: err.message } };
      }
    }
    return { status: 404, data: { error: "Yol bulunamadı" } };
  }

  return { db, call, shield, relApi };
}

test("auditPublishReadiness gizli anahtarları engeller ve assertSafeToPublish 422 fırlatır", () => {
  const svcHeader = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const svcPayload = Buffer.from(JSON.stringify({ role: "service_role", ref: "demo" })).toString("base64url");
  const fakeKeys = [
    `${svcHeader}.${svcPayload}.sig12345678901234567890`,
    "sk-" + "proj-" + "A".repeat(24),
    "sk_" + "live_" + "B".repeat(22),
    "wh" + "sec_" + "C".repeat(24),
    "AK" + "IA" + "0123456789ABCDEF",
    "-----BEGIN " + "RSA PRIVATE KEY-----",
  ];

  assert.equal(isServiceRoleKey(fakeKeys[0]), true);

  const { shield } = makeHarness();
  for (const key of fakeKeys) {
    const html = `<!doctype html><html><head><title>Test</title><meta name="viewport" content="width=device-width"></head><body><script>const k="${key}";</script></body></html>`;
    const r = auditPublishReadiness(html);
    assert.equal(r.status, "block", `Engellenmeli: ${key.slice(0, 12)}`);
    assert.ok(r.failCount >= 1);
    assert.throws(() => shield.assertSafeToPublish(html), (err) => err.status === 422);
  }

  // Firebase public anahtar engellenmez
  const pubHtml = `<!doctype html><html><head><title>Test</title><meta name="viewport" content="width=device-width"><meta name="description" content="Açıklama"></head><body><script>const apiKey="AIzaSyPublicExampleKey12345678901234";</script></body></html>`;
  const pubRes = auditPublishReadiness(pubHtml);
  assert.equal(pubRes.status, "ok");
  assert.equal(pubRes.score, 100);
});

test("GitmappAuth izolasyon denetimi, link rel, mixed content ve özgünlük uyarıları çalışır", () => {
  const sharedHtml = `<!doctype html><html><head><title>App</title><meta name="viewport" content="width=device-width"></head><body><script>window.GitmappAuth.me(); window.GitmappDB.collection("notes").list();</script></body></html>`;
  const sharedRep = auditPublishReadiness(sharedHtml);
  assert.equal(sharedRep.checks.find((c) => c.id === "auth-isolation")?.severity, "warn");

  const isolatedHtml = `<!doctype html><html><head><title>App</title><meta name="viewport" content="width=device-width"></head><body><script>window.GitmappAuth.me(); window.GitmappDB.privateCollection("notes").list();</script></body></html>`;
  const isolatedRep = auditPublishReadiness(isolatedHtml);
  assert.equal(isolatedRep.checks.find((c) => c.id === "auth-isolation")?.severity, "pass");

  const messyHtml = `<html><body><h1>Lorem ipsum</h1><a href="https://example.com" target="_blank">Dış</a><script src="http://cdn.example.com/lib.js"></script><script src="http://localhost:3000/dev.js"></script></body></html>`;
  const messyRep = auditPublishReadiness(messyHtml);
  assert.equal(messyRep.checks.find((c) => c.id === "seo")?.severity, "warn");
  assert.equal(messyRep.checks.find((c) => c.id === "link-rel")?.severity, "warn");
  assert.equal(messyRep.checks.find((c) => c.id === "mixed-content")?.severity, "warn");
  assert.equal(messyRep.checks.find((c) => c.id === "originality")?.severity, "warn");
  assert.equal(messyRep.fixableCount, 3);
});

test("applySafePublishFixes deterministik ve idempotent çalışır", () => {
  const messy = `<html><body><a href="https://a.test" target="_blank">A</a><a href="https://b.test" target="_blank" rel="external">B</a><script src="http://cdn.example.com/x.js"></script><script src="http://127.0.0.1:4000/y.js"></script></body></html>`;
  const first = applySafePublishFixes(messy, { title: "Benim Uygulamam", description: "Kısa açıklama" });
  assert.equal(first.changed, true);
  assert.deepEqual(first.applied.sort(), ["link-rel", "mixed-content", "seo-meta"]);
  assert.match(first.html, /<!doctype html>/i);
  assert.match(first.html, /<html lang="tr">/i);
  assert.match(first.html, /<title>Benim Uygulamam<\/title>/);
  assert.match(first.html, /name="viewport"/);
  assert.match(first.html, /name="description" content="Kısa açıklama"/);
  assert.match(first.html, /rel="noopener noreferrer"/);
  assert.match(first.html, /rel="external noopener noreferrer"/);
  assert.match(first.html, /src="https:\/\/cdn\.example\.com\/x\.js"/);
  assert.match(first.html, /src="http:\/\/127\.0\.0\.1:4000\/y\.js"/);

  const second = applySafePublishFixes(first.html, { title: "Benim Uygulamam", description: "Kısa açıklama" });
  assert.equal(second.changed, false);
  assert.deepEqual(second.applied, []);
});

test("shield ve snapshot uç noktaları kimlik/sahiplik korur, fix ve runtime akışını çalıştırır", async () => {
  let rtCalls = 0;
  let rtResult = { ran: true, passed: true, skipped: false, durationMs: 410, issues: [] };
  const { db, call } = makeHarness({
    verifyRuntimeFn: async () => { rtCalls++; return rtResult; },
  });
  const u1 = { id: "u1" };
  const u2 = { id: "u2" };

  assert.equal((await call("GET", "/api/apps/app1/shield")).status, 401);
  assert.equal((await call("GET", "/api/apps/app1/shield", { user: u2 })).status, 403);
  assert.equal((await call("GET", "/api/apps/app1/snapshots")).status, 401);
  assert.equal((await call("POST", "/api/apps/app1/snapshots", { user: u2 })).status, 403);

  // Runtime testi kaydet ve stale bayrağını kontrol et
  const rtOk = await call("POST", "/api/apps/app1/shield/runtime", { user: u1 });
  assert.equal(rtOk.status, 200);
  assert.equal(rtCalls, 1);
  assert.equal(rtOk.data.runtimeCheck.passed, true);
  assert.equal(rtOk.data.runtimeCheck.stale, false);

  // HTML'i sorunlu yap → stale: true olmalı
  db.prepare("UPDATE apps SET html=? WHERE id='app1'").run('<html><body><a href="https://x.test" target="_blank">X</a></body></html>');
  const shieldAfterEdit = await call("GET", "/api/apps/app1/shield", { user: u1 });
  assert.equal(shieldAfterEdit.data.runtimeCheck.stale, true);
  assert.ok(shieldAfterEdit.data.security.fixableCount >= 2);

  // Otomatik düzeltme 0 krediyle çalışır ve pre_fix yedeği alır
  const fixed = await call("POST", "/api/apps/app1/shield/fix", { user: u1, body: { fixIds: ["all"] } });
  assert.equal(fixed.status, 200);
  assert.equal(fixed.data.changed, true);
  assert.equal(fixed.data.security.fixableCount, 0);

  const snaps = await call("GET", "/api/apps/app1/snapshots", { user: u1 });
  assert.equal(snaps.data.snapshots.length, 1);
  assert.equal(snaps.data.snapshots[0].kind, "pre_fix");

  // Başarısız runtime testi kaydı
  rtResult = { ran: true, passed: false, skipped: false, durationMs: 290, issues: [{ type: "pageerror", message: "Boom" }] };
  const rtFail = await call("POST", "/api/apps/app1/shield/runtime", { user: u1 });
  assert.equal(rtFail.data.runtimeCheck.passed, false);
  assert.equal(rtFail.data.runtimeCheck.issues.length, 1);
});

test("anlık görüntü geri alma: kod-only veriye dokunmaz, kod+veri app_users hariç her şeyi döndürür ve pre_restore alır", async () => {
  const { db, call } = makeHarness();
  const u1 = { id: "u1" };

  // İlk tam yedek
  const created = await call("POST", "/api/apps/app1/snapshots", { user: u1, body: { label: "v1 yedeği" } });
  assert.equal(created.status, 200);
  const s1 = created.data.snapshot;
  assert.equal(s1.kvCount, 1);
  assert.equal(s1.recordsCount, 2);
  assert.equal(s1.authUsersCount, 1);

  // Kod ve veriyi değiştir
  db.prepare("UPDATE apps SET html=? WHERE id='app1'").run("<!doctype html><html><head><title>v2</title><meta name=\"viewport\" content=\"width=device-width\"></head><body><h1>v2</h1></body></html>");
  db.prepare("UPDATE app_data SET v=? WHERE slug='kafe-deniz' AND k='tema'").run('"acik"');
  db.prepare("INSERT INTO app_records(scope,collection,id,data,owner_id) VALUES('pub:kafe-deniz','orders','o2','{\"item\":\"Espresso\"}','u_c1')").run();
  db.prepare("INSERT INTO app_users(scope,id,email,pass) VALUES('pub:kafe-deniz','u_c3','new@example.com','s:h')").run();

  // 1) Yalnız kod geri alma → veriler v2'de kalır
  const codeOnly = await call("POST", `/api/apps/app1/snapshots/${s1.id}/restore`, { user: u1, body: { restoreCode: true, restoreData: false } });
  assert.equal(codeOnly.status, 200);
  assert.match(db.prepare("SELECT html FROM apps WHERE id='app1'").get().html, /Kafe Deniz v1/);
  assert.equal(db.prepare("SELECT v FROM app_data WHERE slug='kafe-deniz' AND k='tema'").get().v, '"acik"');
  assert.equal(db.prepare("SELECT COUNT(*) n FROM app_records WHERE scope='pub:kafe-deniz'").get().n, 3);
  assert.ok(codeOnly.data.safetySnapshotId);

  // 2) Kod + Veri geri alma → KV ve records (owner_id dahil) eski haline döner, app_users korunur
  const both = await call("POST", `/api/apps/app1/snapshots/${s1.id}/restore`, { user: u1, body: { restoreCode: true, restoreData: true } });
  assert.equal(both.status, 200);
  assert.equal(both.data.restored.recordsCount, 2);
  assert.equal(both.data.restored.kvCount, 1);
  assert.equal(db.prepare("SELECT v FROM app_data WHERE slug='kafe-deniz' AND k='tema'").get().v, '"koyu"');
  const recs = db.prepare("SELECT id, owner_id FROM app_records WHERE scope='pub:kafe-deniz' ORDER BY id ASC").all().map((r) => ({ ...r }));
  assert.deepEqual(recs, [
    { id: "n1", owner_id: "u_c2" },
    { id: "o1", owner_id: "u_c1" },
  ]);
  // app_users dokunulmadı (2 kullanıcı hâlâ duruyor)
  assert.equal(db.prepare("SELECT COUNT(*) n FROM app_users WHERE scope='pub:kafe-deniz'").get().n, 2);

  // Silme testi
  const del = await call("DELETE", `/api/apps/app1/snapshots/${s1.id}`, { user: u1 });
  assert.equal(del.status, 200);
  assert.equal((await call("DELETE", `/api/apps/app1/snapshots/${s1.id}`, { user: u1 })).status, 404);
});

test("proje başına en fazla 25 anlık görüntü saklanır", async () => {
  const { db, call, shield } = makeHarness();
  const u1 = { id: "u1" };
  for (let i = 1; i <= 28; i++) {
    const r = await call("POST", "/api/apps/app1/snapshots", { user: u1, body: { label: `Yedek ${i}` } });
    assert.equal(r.status, 200);
  }
  assert.equal(db.prepare("SELECT COUNT(*) n FROM app_snapshots WHERE app_id='app1'").get().n, 25);
  assert.equal(shield.countSnapshots("app1"), 25);
  const list = await call("GET", "/api/apps/app1/snapshots", { user: u1 });
  assert.equal(list.data.snapshots.length, 20);
  assert.equal(list.data.snapshots[0].label, "Yedek 28");
});
