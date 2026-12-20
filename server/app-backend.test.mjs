import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { publishedBackendScript, registerAppBackend, validCollection, validKey, validRecordId } from "./app-backend.mjs";

class TestHttpErr extends Error {
  constructor(code, msg) { super(msg); this.code = code; }
}
const need = (cond, code, msg) => { if (!cond) throw new TestHttpErr(code, msg); };

function makeUnit() {
  const db = new DatabaseSync(":memory:");
  const routes = [];
  const route = (m, p, fn) => routes.push({ m, p, fn });
  const api = registerAppBackend({ db, route, need, HttpErr: TestHttpErr });
  return { db, routes, api };
}

test("app-backend validasyon ve publishedBackendScript sözleşmesi", () => {
  assert.equal(validCollection("randevular"), true);
  assert.equal(validCollection("kilo_kayitlari"), true);
  assert.equal(validCollection("123bad"), false);
  assert.equal(validCollection("../secret"), false);
  assert.equal(validRecordId("abc_123-x.1"), true);
  assert.equal(validRecordId("bad/id"), false);
  assert.equal(validKey("settings:theme"), true);
  assert.equal(validKey("bad key!"), false);

  const script = publishedBackendScript("/hamilelik-takip");
  assert.match(script, /window\.GitmappDB=api/);
  assert.match(script, /window\.GitmappBackend=api/);
  assert.match(script, /collection\(name\)/);
  assert.match(script, /\/hamilelik-takip/);
});

test("app-backend birim CRUD: KV ve koleksiyon oluştur/listele/filtrele/güncelle/sil/temizle", () => {
  const { api } = makeUnit();
  const scope = "prev:u1:draft";

  // KV CRUD
  api.kvSet("u1-kv", "profile", { week: 22 });
  assert.deepEqual(api.kvGet("u1-kv", "profile").value, { week: 22 });
  assert.equal(api.kvKeys("u1-kv").length, 1);
  assert.equal(api.kvDelete("u1-kv", "profile").deleted, true);
  assert.equal(api.kvGet("u1-kv", "profile"), null);

  // Collection CRUD
  const r1 = api.createRecord(scope, "randevular", { doctor: "Dr. Ayşe", type: "kontrol", week: 22 });
  const r2 = api.createRecord(scope, "randevular", { doctor: "Dr. Mehmet", type: "tahlil", week: 24 });
  assert.ok(r1.id && r1.createdAt && r1.updatedAt);

  const all = api.listRecords(scope, "randevular");
  assert.equal(all.total, 2);

  const filtered = api.listRecords(scope, "randevular", { where: { type: "kontrol" } });
  assert.equal(filtered.total, 1);
  assert.equal(filtered.items[0].doctor, "Dr. Ayşe");

  const updated = api.updateRecord(scope, "randevular", r1.id, { week: 23, note: "Detaylı ultrason" });
  assert.equal(updated.week, 23);
  assert.equal(updated.doctor, "Dr. Ayşe");
  assert.equal(updated.note, "Detaylı ultrason");

  assert.equal(api.listCollections(scope)[0].name, "randevular");
  assert.equal(api.listCollections(scope)[0].count, 2);

  assert.equal(api.deleteRecord(scope, "randevular", r2.id).deleted, true);
  assert.equal(api.listRecords(scope, "randevular").total, 1);

  assert.equal(api.clearCollection(scope, "randevular").deletedCount, 1);
  assert.equal(api.listRecords(scope, "randevular").total, 0);

  // Geçersiz adlar ve 64 KB üstü yük reddedilir
  assert.throws(() => api.createRecord(scope, "../bad", { x: 1 }), /Geçersiz koleksiyon/);
  assert.throws(() => api.createRecord(scope, "notlar", { big: "a".repeat(70000) }), /64 KB/);
});

test("gerçek sunucu: /api/gmdb/preview/* yetki + kullanıcı izolasyonu ve yayındaki /<slug>/_api/* + DELETE /_data/*", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-app-backend-"));
  const dbPath = path.join(dir, "test.sqlite");
  const port = await new Promise((resolve, reject) => {
    import("node:net").then(({ default: net }) => {
      const s = net.createServer();
      s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => resolve(p)); });
      s.on("error", reject);
    });
  });
  const base = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, [new URL("./server.mjs", import.meta.url).pathname], {
    env: {
      ...process.env,
      PORT: String(port),
      DB_PATH: dbPath,
      HOST: "127.0.0.1",
      APP_HOST: "apps.test.local",
      SITE_URL: "http://127.0.0.1",
      SECRET: "test-secret-key-for-app-backend-0123456789",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(() => {
    child.kill("SIGTERM");
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  });

  await new Promise((resolve, reject) => {
    let out = "";
    const timer = setTimeout(() => reject(new Error("Sunucu başlamadı: " + out)), 10000);
    const onData = (d) => {
      out += d.toString();
      if (out.includes(`:${port}`) || /dinliyor|hazır|listening/i.test(out)) {
        clearTimeout(timer);
        resolve();
      }
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    child.on("exit", (code) => { clearTimeout(timer); reject(new Error("Sunucu çıktı " + code + ": " + out)); });
  });

  const j = (method, urlPath, { token, body, host } = {}) => new Promise((resolve, reject) => {
    const payload = body !== undefined ? Buffer.from(JSON.stringify(body), "utf8") : null;
    const req = http.request({
      hostname: "127.0.0.1",
      port,
      method,
      path: urlPath,
      headers: {
        ...(host ? { Host: host } : {}),
        ...(token ? { Authorization: "Bearer " + token } : {}),
        ...(payload ? { "Content-Type": "application/json", "Content-Length": payload.length } : {}),
      },
    }, (res) => {
      let text = "";
      res.on("data", (c) => { text += c.toString("utf8"); });
      res.on("end", () => {
        let data = null;
        try { data = JSON.parse(text); } catch { data = text; }
        resolve({ status: res.statusCode, data });
      });
    });
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });

  // 1) Girişsiz 401
  assert.equal((await j("GET", "/api/gmdb/preview/collections")).status, 401);
  assert.equal((await j("GET", "/api/gmdb/preview/data")).status, 401);

  // 2) İki kullanıcı kaydet
  const u1 = await j("POST", "/api/auth/register", { body: { email: "anne1@example.com", password: "Password123!", name: "Anne 1" } });
  const u2 = await j("POST", "/api/auth/register", { body: { email: "anne2@example.com", password: "Password123!", name: "Anne 2" } });
  assert.equal(u1.status, 200);
  assert.equal(u2.status, 200);

  // 3) Önizleme koleksiyon CRUD ve kullanıcı izolasyonu
  const created = await j("POST", "/api/gmdb/preview/collections/tekmeler?scope=proj-a", {
    token: u1.data.token,
    body: { count: 10, durationMin: 18, note: "Akşam ölçümü" },
  });
  assert.equal(created.status, 200);
  const id = created.data.item.id;
  assert.ok(id);

  // Farklı kullanıcı göremez
  const u2List = await j("GET", "/api/gmdb/preview/collections/tekmeler?scope=proj-a", { token: u2.data.token });
  assert.equal(u2List.status, 200);
  assert.equal(u2List.data.total, 0);

  // Farklı scope göremez
  const otherScope = await j("GET", "/api/gmdb/preview/collections/tekmeler?scope=proj-b", { token: u1.data.token });
  assert.equal(otherScope.data.total, 0);

  // Güncelle ve oku
  const patched = await j("PATCH", `/api/gmdb/preview/collections/tekmeler/${id}?scope=proj-a`, {
    token: u1.data.token,
    body: { count: 12 },
  });
  assert.equal(patched.status, 200);
  assert.equal(patched.data.item.count, 12);

  // Geçersiz koleksiyon 400, büyük kayıt 413
  assert.equal((await j("POST", "/api/gmdb/preview/collections/1bad?scope=proj-a", { token: u1.data.token, body: { a: 1 } })).status, 400);
  assert.equal((await j("POST", "/api/gmdb/preview/collections/tekmeler?scope=proj-a", { token: u1.data.token, body: { big: "x".repeat(70000) } })).status, 413);

  // KV DELETE
  assert.equal((await j("PUT", "/api/gmdb/preview/data/son_hafta?scope=proj-a", { token: u1.data.token, body: { value: 24 } })).status, 200);
  assert.equal((await j("GET", "/api/gmdb/preview/data/son_hafta?scope=proj-a", { token: u1.data.token })).data.value, 24);
  assert.equal((await j("DELETE", "/api/gmdb/preview/data/son_hafta?scope=proj-a", { token: u1.data.token })).data.deleted, true);
  assert.equal((await j("GET", "/api/gmdb/preview/data/son_hafta?scope=proj-a", { token: u1.data.token })).status, 404);

  // 4) Uygulama oluştur, yayınla ve /<slug>/_api/* + DELETE /_data/* test et
  const app = await j("POST", "/api/apps", {
    token: u1.data.token,
    body: {
      title: "Hamilelik Takip Test",
      html: "<!doctype html><html><head><title>Hamilelik Takip</title></head><body><h1>Hamilelik Takip</h1></body></html>",
      meta: { kind: "app" },
    },
  });
  assert.equal(app.status, 200);
  const pub = await j("POST", `/api/apps/${app.data.app.id}/publish`, { token: u1.data.token, body: { slug: "hamilelik-test" } });
  assert.equal(pub.status, 200);

  const htmlRes = await j("GET", "/hamilelik-test", { host: "apps.test.local" });
  assert.equal(htmlRes.status, 200);
  const htmlText = String(htmlRes.data);
  assert.match(htmlText, /window\.GitmappDB=api/);
  assert.match(htmlText, /window\.GitmappBackend=api/);

  const pubCreate = await j("POST", "/hamilelik-test/_api/kilo_kayitlari", {
    host: "apps.test.local",
    body: { week: 24, kg: 64.5 },
  });
  assert.equal(pubCreate.status, 201);
  const pid = pubCreate.data.item.id;

  const pubList = await j("GET", "/hamilelik-test/_api/kilo_kayitlari", { host: "apps.test.local" });
  assert.equal(pubList.status, 200);
  assert.equal(pubList.data.total, 1);
  assert.equal(pubList.data.items[0].kg, 64.5);

  const pubPatch = await j("PATCH", `/hamilelik-test/_api/kilo_kayitlari/${pid}`, {
    host: "apps.test.local",
    body: { kg: 65.1 },
  });
  assert.equal(pubPatch.status, 200);
  assert.equal(pubPatch.data.item.kg, 65.1);

  const pubDel = await j("DELETE", `/hamilelik-test/_api/kilo_kayitlari/${pid}`, { host: "apps.test.local" });
  assert.equal(pubDel.status, 200);
  assert.equal(pubDel.data.deleted, true);

  assert.equal((await j("PUT", "/hamilelik-test/_data/profil", { host: "apps.test.local", body: { value: { ad: "Elif" } } })).status, 200);
  assert.equal((await j("DELETE", "/hamilelik-test/_data/profil", { host: "apps.test.local" })).status, 200);
  assert.equal((await j("GET", "/hamilelik-test/_data/profil", { host: "apps.test.local" })).status, 404);
});
