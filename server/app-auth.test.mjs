import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import {
  isPrivateCollection,
  publishedBackendScript,
  registerAppBackend,
  validEmail,
} from "./app-backend.mjs";
import { auditArtifactWithSupervisors } from "./antigravity-agent.mjs";

class TestHttpErr extends Error {
  constructor(code, msg) { super(msg); this.code = code; }
}
const need = (cond, code, msg) => { if (!cond) throw new TestHttpErr(code, msg); };

function makeUnit() {
  const db = new DatabaseSync(":memory:");
  const api = registerAppBackend({ db, route: () => {}, need, HttpErr: TestHttpErr, secret: "unit-secret-key-0123456789" });
  return { db, api };
}

test("GitmappAuth doğrulayıcılar ve publishedBackendScript sözleşmesi", () => {
  assert.equal(validEmail("anne@example.com"), true);
  assert.equal(validEmail("hatali-eposta"), false);
  assert.equal(validEmail(""), false);
  assert.equal(isPrivateCollection("my_kicks"), true);
  assert.equal(isPrivateCollection("private_notes"), true);
  assert.equal(isPrivateCollection("shared_tips"), false);

  const script = publishedBackendScript("/hamilelik");
  assert.match(script, /window\.GitmappAuth=auth/);
  assert.match(script, /window\.GitmappDB=api/);
  assert.match(script, /privateCollection/);
  assert.match(script, /\/_auth\/register/);
  assert.match(script, /X-GM-Mine/);
});

test("app_users yaşam döngüsü ve satır bazlı owner_id izolasyonu (birim)", () => {
  const { api } = makeUnit();
  const s1 = "pub:hamilelik";
  const s2 = "pub:baska-app";

  // Geçersiz girdi
  assert.throws(() => api.registerAppUser(s1, { email: "bad", password: "Password123" }), (e) => e.code === 400);
  assert.throws(() => api.registerAppUser(s1, { email: "a@example.com", password: "123" }), (e) => e.code === 400);

  // Kayıt + parola sızıntısı yok
  const a1 = api.registerAppUser(s1, { email: "Anne1@Example.com", password: "Password123", name: "Elif", meta: { week: 24 } });
  assert.equal(a1.user.email, "anne1@example.com");
  assert.equal(a1.user.name, "Elif");
  assert.equal(a1.user.pass, undefined);
  assert.ok(a1.token);

  // Çift kayıt 409
  assert.throws(() => api.registerAppUser(s1, { email: "anne1@example.com", password: "Password123" }), (e) => e.code === 409);

  // Yanlış şifre 401, doğru şifre 200
  assert.throws(() => api.loginAppUser(s1, { email: "anne1@example.com", password: "wrong" }), (e) => e.code === 401);
  const login = api.loginAppUser(s1, { email: "anne1@example.com", password: "Password123" });
  assert.equal(login.user.id, a1.user.id);

  // Çapraz uygulama jeton izolasyonu
  assert.ok(api.getAppUserByToken(s1, a1.token));
  assert.equal(api.getAppUserByToken(s2, a1.token), null);

  // Profil güncelleme
  const updated = api.updateAppUserProfile(s1, a1.user.id, { name: "Elif Yılmaz", meta: { week: 25 } });
  assert.equal(updated.name, "Elif Yılmaz");
  assert.equal(updated.meta.week, 25);

  const a2 = api.registerAppUser(s1, { email: "anne2@example.com", password: "Password123", name: "Zeynep" });

  // Özel koleksiyon: girişsiz 401
  assert.throws(() => api.listRecords(s1, "my_tekmeler"), (e) => e.code === 401);
  assert.throws(() => api.createRecord(s1, "my_tekmeler", { count: 5 }), (e) => e.code === 401);

  // Sahiplik taklidi (spoof) temizlenir
  const rec1 = api.createRecord(s1, "my_tekmeler", { count: 9, ownerId: a2.user.id, owner_id: a2.user.id }, { ownerId: a1.user.id });
  assert.equal(rec1.ownerId, a1.user.id);

  // Anne 2 göremez (0 kayıt / null), güncelleyemez (403), silemez (403)
  assert.equal(api.listRecords(s1, "my_tekmeler", { ownerId: a2.user.id }).total, 0);
  assert.equal(api.getRecord(s1, "my_tekmeler", rec1.id, { ownerId: a2.user.id }), null);
  assert.throws(() => api.updateRecord(s1, "my_tekmeler", rec1.id, { count: 99 }, { ownerId: a2.user.id }), (e) => e.code === 403);
  assert.throws(() => api.deleteRecord(s1, "my_tekmeler", rec1.id, { ownerId: a2.user.id }), (e) => e.code === 403);

  // clearCollection yalnız kendi kayıtlarını siler
  const rec2 = api.createRecord(s1, "my_tekmeler", { count: 4 }, { ownerId: a2.user.id });
  assert.equal(api.clearCollection(s1, "my_tekmeler", { ownerId: a2.user.id }).deletedCount, 1);
  assert.equal(api.listRecords(s1, "my_tekmeler", { ownerId: a1.user.id }).total, 1);
  assert.equal(api.getRecord(s1, "my_tekmeler", rec2.id, { ownerId: a2.user.id }), null);

  // Ortak (shared) koleksiyon geriye dönük uyumlu; ama sahipli satır korunur
  const anonShared = api.createRecord(s1, "ipuclari", { text: "Su için" });
  const ownedShared = api.createRecord(s1, "ipuclari", { text: "Anne1 notu" }, { ownerId: a1.user.id });
  assert.equal(api.listRecords(s1, "ipuclari").total, 2);
  assert.equal(api.updateRecord(s1, "ipuclari", anonShared.id, { text: "Bol su için" }).text, "Bol su için");
  assert.throws(() => api.deleteRecord(s1, "ipuclari", ownedShared.id, { ownerId: a2.user.id }), (e) => e.code === 403);
  assert.equal(api.clearCollection(s1, "ipuclari").deletedCount, 1); // yalnız sahipsiz satır silinir
  assert.equal(api.listRecords(s1, "ipuclari").total, 1);

  // Çıkış eski jetonu anında geçersiz kılar
  api.logoutAllAppUserSessions(s1, a1.user.id);
  assert.equal(api.getAppUserByToken(s1, a1.token), null);
  assert.equal(api.countAppUsers(s1), 2);
});

test("Denetmen çok kullanıcılı hesap/giriş isteyen uygulamada GitmappAuth varlığını kontrol eder", () => {
  const prompt = "Çok kullanıcılı hamilelik takip uygulaması: her anne kendi hesabıyla giriş yapsın ve kendi kayıtlarını görsün";
  const withoutAuth = "<!doctype html><html><head><title>Test</title></head><body><main><button>Ekle</button></main><script>localStorage.setItem('x','1');document.querySelector('button').addEventListener('click',()=>{});</script></body></html>";
  const withAuth = "<!doctype html><html><head><title>Test</title></head><body><main><button>Ekle</button></main><script>window.GitmappAuth.me();const c=window.GitmappDB.privateCollection('my_logs');document.querySelector('button').addEventListener('click',()=>c.create({ok:true}));</script></body></html>";

  const a1 = auditArtifactWithSupervisors(withoutAuth, { kind: "app", prompt });
  const c1 = a1.supervisors[0].checks.find((c) => c.id === "end-user-auth");
  assert.equal(c1?.status, "warn");

  const a2 = auditArtifactWithSupervisors(withAuth, { kind: "app", prompt });
  const c2 = a2.supervisors[0].checks.find((c) => c.id === "end-user-auth");
  assert.equal(c2?.status, "passed");
});

test("gerçek sunucu: yayındaki /_auth/* + /_api/my_* ve önizleme /api/gmdb/preview/auth/* izolasyonu", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-app-auth-"));
  const dbPath = path.join(dir, "test.sqlite");
  const port = await new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => resolve(p)); });
    s.on("error", reject);
  });
  const child = spawn(process.execPath, [new URL("./server.mjs", import.meta.url).pathname], {
    env: {
      ...process.env,
      PORT: String(port),
      DB_PATH: dbPath,
      HOST: "127.0.0.1",
      APP_HOST: "apps.test.local",
      SITE_URL: "http://127.0.0.1",
      SECRET: "test-secret-key-for-app-auth-0123456789",
      GEMINI_API_KEY: "",
      OPENAI_API_KEY: "",
      OPENROUTER_API_KEY: "",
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
      if (out.includes(`:${port}`) || /dinliyor|hazır|listening/i.test(out)) { clearTimeout(timer); resolve(); }
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    child.on("exit", (code) => { clearTimeout(timer); reject(new Error("Sunucu çıktı " + code + ": " + out)); });
  });

  const j = (method, urlPath, { token, appToken, host, headers, body } = {}) => new Promise((resolve, reject) => {
    const payload = body !== undefined ? Buffer.from(JSON.stringify(body), "utf8") : null;
    const req = http.request({
      hostname: "127.0.0.1",
      port,
      method,
      path: urlPath,
      headers: {
        ...(host ? { Host: host } : {}),
        ...(token ? { Authorization: "Bearer " + token } : {}),
        ...(appToken ? { "X-GM-App-Token": appToken } : {}),
        ...(headers || {}),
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

  // İki Gitmapp geliştirici hesabı
  const dev1 = await j("POST", "/api/auth/register", { body: { email: "dev1@example.com", password: "Password123!", name: "Dev 1" } });
  const dev2 = await j("POST", "/api/auth/register", { body: { email: "dev2@example.com", password: "Password123!", name: "Dev 2" } });
  assert.equal(dev1.status, 200);
  assert.equal(dev2.status, 200);

  // İki uygulama yayınla
  const app1 = await j("POST", "/api/apps", {
    token: dev1.data.token,
    body: { title: "Hamilelik Auth", html: "<!doctype html><html><head><title>Hamilelik Auth</title></head><body><h1>Hamilelik</h1></body></html>", meta: { kind: "app" } },
  });
  const app2 = await j("POST", "/api/apps", {
    token: dev1.data.token,
    body: { title: "Başka App", html: "<!doctype html><html><head><title>Başka</title></head><body><h1>Başka</h1></body></html>", meta: { kind: "app" } },
  });
  assert.equal((await j("POST", `/api/apps/${app1.data.app.id}/publish`, { token: dev1.data.token, body: { slug: "hamilelik-auth" } })).status, 200);
  assert.equal((await j("POST", `/api/apps/${app2.data.app.id}/publish`, { token: dev1.data.token, body: { slug: "baska-app" } })).status, 200);

  const htmlRes = await j("GET", "/hamilelik-auth", { host: "apps.test.local" });
  assert.equal(htmlRes.status, 200);
  assert.match(String(htmlRes.data), /window\.GitmappAuth=auth/);
  assert.match(String(htmlRes.data), /window\.GitmappDB=api/);
  assert.match(String(htmlRes.data), /privateCollection/);

  // Yayındaki /_auth/* ve satır izolasyonu
  const anne1 = await j("POST", "/hamilelik-auth/_auth/register", { host: "apps.test.local", body: { email: "anne1@mail.test", password: "Password123!", name: "Anne 1" } });
  const anne2 = await j("POST", "/hamilelik-auth/_auth/register", { host: "apps.test.local", body: { email: "anne2@mail.test", password: "Password123!", name: "Anne 2" } });
  assert.equal(anne1.status, 201);
  assert.equal(anne2.status, 201);

  // Jeton Gitmapp platform oturumu (/api/auth/me -> user:null, /api/apps -> 401) veya başka uygulama /_auth/me (401) için geçersiz
  assert.equal((await j("GET", "/api/auth/me", { token: anne1.data.token })).data?.user, null);
  assert.equal((await j("GET", "/api/apps", { token: anne1.data.token })).status, 401);
  assert.equal((await j("GET", "/baska-app/_auth/me", { host: "apps.test.local", token: anne1.data.token })).status, 401);

  // Girişsiz özel koleksiyon 401
  assert.equal((await j("GET", "/hamilelik-auth/_api/my_kayitlar", { host: "apps.test.local" })).status, 401);

  // Anne 1 özel + sahipli ortak kayıt ekler
  const p1 = await j("POST", "/hamilelik-auth/_api/my_kayitlar", { host: "apps.test.local", token: anne1.data.token, body: { week: 28, kicks: 11 } });
  const s1 = await j("POST", "/hamilelik-auth/_api/paylasim", { host: "apps.test.local", token: anne1.data.token, body: { tip: "Bol yürüyüş" } });
  assert.equal(p1.status, 201);
  assert.equal(s1.status, 201);
  const p1Id = p1.data.item.id;
  const s1Id = s1.data.item.id;

  // Anne 2 özel koleksiyonda 0 kayıt görür, Anne 1'in ID'sini 404 alır, yazma/silmede 403 alır
  const a2List = await j("GET", "/hamilelik-auth/_api/my_kayitlar", { host: "apps.test.local", token: anne2.data.token });
  assert.equal(a2List.status, 200);
  assert.equal(a2List.data.total, 0);
  assert.equal((await j("GET", `/hamilelik-auth/_api/my_kayitlar/${p1Id}`, { host: "apps.test.local", token: anne2.data.token })).status, 404);
  assert.equal((await j("PATCH", `/hamilelik-auth/_api/my_kayitlar/${p1Id}`, { host: "apps.test.local", token: anne2.data.token, body: { kicks: 99 } })).status, 403);
  assert.equal((await j("DELETE", `/hamilelik-auth/_api/my_kayitlar/${p1Id}`, { host: "apps.test.local", token: anne2.data.token })).status, 403);
  assert.equal((await j("PATCH", `/hamilelik-auth/_api/paylasim/${s1Id}`, { host: "apps.test.local", token: anne2.data.token, body: { tip: "Değiştir" } })).status, 403);
  assert.equal((await j("DELETE", `/hamilelik-auth/_api/paylasim/${s1Id}`, { host: "apps.test.local", token: anne2.data.token })).status, 403);

  // Logout sonrası jeton anında geçersiz
  assert.equal((await j("POST", "/hamilelik-auth/_auth/logout", { host: "apps.test.local", token: anne1.data.token })).status, 200);
  assert.equal((await j("GET", "/hamilelik-auth/_auth/me", { host: "apps.test.local", token: anne1.data.token })).status, 401);

  // Önizleme /api/gmdb/preview/auth/* ve X-GM-App-Token izolasyonu
  const pu1 = await j("POST", "/api/gmdb/preview/auth/register?scope=prev-test", { token: dev1.data.token, body: { email: "p1@mail.test", password: "Password123!", name: "Önizleme 1" } });
  const pu2 = await j("POST", "/api/gmdb/preview/auth/register?scope=prev-test", { token: dev1.data.token, body: { email: "p2@mail.test", password: "Password123!", name: "Önizleme 2" } });
  assert.equal(pu1.status, 200);
  assert.equal(pu2.status, 200);
  const pr1 = await j("POST", "/api/gmdb/preview/collections/my_notlar?scope=prev-test", { token: dev1.data.token, appToken: pu1.data.token, body: { text: "Özel not" } });
  assert.equal(pr1.status, 200);
  assert.equal((await j("GET", "/api/gmdb/preview/collections/my_notlar?scope=prev-test", { token: dev1.data.token, appToken: pu1.data.token })).data.total, 1);
  assert.equal((await j("GET", "/api/gmdb/preview/collections/my_notlar?scope=prev-test", { token: dev1.data.token, appToken: pu2.data.token })).data.total, 0);
  // Farklı Stüdyo geliştiricisi aynı appToken ile dahi 0 kayıt görür (scope mismatch -> 401)
  assert.equal((await j("GET", "/api/gmdb/preview/collections/my_notlar?scope=prev-test", { token: dev2.data.token, appToken: pu1.data.token })).status, 401);
});
