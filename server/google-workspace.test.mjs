import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { registerGoogleWorkspace } from "./google-workspace.mjs";

const key = randomBytes(32);
const encKey = (plain) => {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const out = Buffer.concat([cipher.update(String(plain), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), out]).toString("base64url");
};
const decKey = (token) => {
  const buf = Buffer.from(String(token), "base64url");
  const decipher = createDecipheriv("aes-256-gcm", key, buf.subarray(0, 12));
  decipher.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString("utf8");
};

function makeHarness({ googleCfg = { id: "g-client.apps.googleusercontent.com", secret: "g-secret-123456" }, fetcher } = {}) {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT,
      google_sub TEXT,
      session_version INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE user_keys (
      user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      provider TEXT,
      enc TEXT NOT NULL,
      last4 TEXT,
      created TEXT DEFAULT (datetime('now')),
      PRIMARY KEY(user_id, provider)
    );
  `);
  db.prepare("INSERT INTO users(id,email,name) VALUES(?,?,?)").run("u1", "ali@gitmapp.test", "Ali");
  db.prepare("INSERT INTO users(id,email,name) VALUES(?,?,?)").run("u2", "veli@gitmapp.test", "Veli");

  const routes = [];
  const route = (method, pat, fn) => {
    const keys = [];
    const re = pat instanceof RegExp
      ? pat
      : new RegExp("^" + pat.replace(/:(\w+)/g, (_, k) => (keys.push(k), "([^/]+)")) + "$");
    routes.push({ method, re, keys, fn });
  };
  const need = (ok, code, msg) => {
    if (!ok) {
      const e = new Error(msg || "err");
      e.code = code;
      throw e;
    }
  };
  let nowMs = Date.UTC(2026, 11, 12, 12, 0, 0);
  const invalidated = [];
  const syncedGmail = [];

  registerGoogleWorkspace({
    db,
    route,
    need,
    encKey,
    decKey,
    site: "https://gitmapp.test",
    api: "https://api.gitmapp.test",
    getGoogleConfig: () => googleCfg,
    workspaceConnectors: { invalidate: (uid) => invalidated.push(uid) },
    dotMail: { upsertGmailAccount: (uid, cred) => syncedGmail.push({ uid, ...cred }) },
    fetcher,
    clock: () => nowMs
  });

  const call = (method, rawUrl, { user = null, body = {} } = {}) => {
    const url = new URL(rawUrl, "https://api.gitmapp.test");
    for (const r of routes) {
      if (r.method !== method) continue;
      const m = r.re.exec(url.pathname);
      if (!m) continue;
      const params = {};
      r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
      let head = null;
      const res = {
        writeHead: (status, headers) => { head = { status, headers }; },
        end: () => { }
      };
      return Promise.resolve()
        .then(() => r.fn({ user, body, params, url, res }))
        .then(result => head || result);
    }
    throw new Error("Route not found: " + method + " " + rawUrl);
  };

  return {
    db,
    call,
    invalidated,
    syncedGmail,
    advance: (ms) => { nowMs += ms; },
    user1: () => db.prepare("SELECT * FROM users WHERE id='u1'").get(),
    user2: () => db.prepare("SELECT * FROM users WHERE id='u2'").get()
  };
}

test("Google Workspace uç noktaları kimlik doğrulaması olmadan 401 döner", async () => {
  const h = makeHarness();
  await assert.rejects(() => h.call("GET", "/api/me/google/status"), e => e.code === 401);
  await assert.rejects(() => h.call("POST", "/api/me/google/connect", { body: { products: ["drive"] } }), e => e.code === 401);
  await assert.rejects(() => h.call("DELETE", "/api/me/google/disconnect"), e => e.code === 401);
});

test("Aşamalı PKCE OAuth akışı şifreli kaydeder, Gmail ve bağlayıcıyı eşitler, süre dolunca yeniler", async () => {
  let tokenCalls = 0;
  const fetcher = async (url, opts) => {
    const u = String(url);
    if (u.startsWith("https://oauth2.googleapis.com/token")) {
      tokenCalls++;
      const form = new URLSearchParams(String(opts.body));
      if (form.get("grant_type") === "refresh_token") {
        assert.equal(form.get("refresh_token"), "r-tok-1");
        return new Response(JSON.stringify({
          access_token: "a-tok-2",
          expires_in: 3600
        }), { status: 200 });
      }
      assert.equal(form.get("code"), "auth-code-1");
      return new Response(JSON.stringify({
        access_token: "a-tok-1",
        refresh_token: "r-tok-1",
        expires_in: 3600,
        scope: "openid email https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/gmail.readonly"
      }), { status: 200 });
    }
    if (u.startsWith("https://openidconnect.googleapis.com/v1/userinfo")) {
      return new Response(JSON.stringify({
        sub: "gsub-99",
        email: "ali.gws@gmail.com",
        email_verified: true
      }), { status: 200 });
    }
    if (u.startsWith("https://www.googleapis.com/drive/v3/files?")) {
      assert.equal(opts.headers.Authorization, "Bearer a-tok-2");
      return new Response(JSON.stringify({
        files: [{ id: "file_1234", name: "Ürün Planı", mimeType: "application/vnd.google-apps.document" }]
      }), { status: 200 });
    }
    return new Response("{}", { status: 404 });
  };

  const h = makeHarness({ fetcher });
  const init = await h.call("POST", "/api/me/google/connect", {
    user: h.user1(),
    body: { products: ["drive", "gmail"], returnTo: "studio" }
  });
  const authUrl = new URL(init.url);
  assert.equal(authUrl.searchParams.get("include_granted_scopes"), "true");
  const state = authUrl.searchParams.get("state");

  // Yanlış session_version / geçersiz kod kontrolü
  const badCb = await h.call("GET", `/api/me/google/callback?state=invalid&code=x`);
  assert.equal(badCb.status, 302);
  assert.match(badCb.headers.Location, /#google-workspace-hata$/);

  const okCb = await h.call("GET", `/api/me/google/callback?state=${encodeURIComponent(state)}&code=auth-code-1`);
  assert.equal(okCb.status, 302);
  assert.match(okCb.headers.Location, /#google-workspace-ok\?to=studio$/);

  assert.equal(h.user1().google_sub, "gsub-99");
  assert.equal(h.syncedGmail.length, 1);
  assert.equal(h.syncedGmail[0].email, "ali.gws@gmail.com");
  assert.ok(h.invalidated.includes("u1"));

  const status = await h.call("GET", "/api/me/google/status", { user: h.user1() });
  assert.equal(status.connected, true);
  assert.equal(status.products.drive, true);
  assert.equal(status.products.gmail, true);

  // Süre dolunca otomatik refresh token tetiklenmeli
  h.advance(3700 * 1000);
  const files = await h.call("GET", "/api/me/google/drive/files", { user: h.user1() });
  assert.equal(tokenCalls, 2);
  assert.equal(files.files[0].id, "file_1234");

  await h.call("DELETE", "/api/me/google/disconnect", { user: h.user1() });
  const after = await h.call("GET", "/api/me/google/status", { user: h.user1() });
  assert.equal(after.connected, false);
});

test("Drive export, 200KB içerik sınırı, Sheets şema çıkarımı ve Takvim rotaları çalışır", async () => {
  const bigBody = "A".repeat(250 * 1024);
  const fetcher = async (url, opts = {}) => {
    const u = String(url);
    if (u.startsWith("https://www.googleapis.com/upload/drive/v3/files")) {
      assert.equal(opts.method, "POST");
      assert.match(String(opts.body), /<h1>Merhaba<\/h1>/);
      return new Response(JSON.stringify({ id: "exp_1", name: "app.html" }), { status: 200 });
    }
    if (u.endsWith("/files/doc_1234?fields=id,name,mimeType,size")) {
      return new Response(JSON.stringify({ id: "doc_1234", name: "Uzun Belge", mimeType: "text/plain" }), { status: 200 });
    }
    if (u.endsWith("/files/doc_1234?alt=media")) {
      return new Response(bigBody, { status: 200 });
    }
    if (u.startsWith("https://sheets.googleapis.com/v4/spreadsheets/sh_1234?fields=")) {
      return new Response(JSON.stringify({
        spreadsheetId: "sh_1234",
        properties: { title: "Siparişler" },
        sheets: [{ properties: { title: "Sayfa1" } }]
      }), { status: 200 });
    }
    if (u.includes("/spreadsheets/sh_1234/values/")) {
      return new Response(JSON.stringify({
        values: [["Müşteri", "Tutar"], ["Kafe Can", "4200"]]
      }), { status: 200 });
    }
    if (u.includes("/calendar/v3/calendars/primary/events") && (!opts.method || opts.method === "GET")) {
      return new Response(JSON.stringify({
        items: [{ id: "ev1", summary: "Sprint Demo", start: { dateTime: "2026-12-13T10:00:00Z" } }]
      }), { status: 200 });
    }
    if (u.includes("/calendar/v3/calendars/primary/events") && opts.method === "POST") {
      const sent = JSON.parse(opts.body);
      return new Response(JSON.stringify({ id: "ev2", summary: sent.summary, start: sent.start, end: sent.end }), { status: 200 });
    }
    return new Response("{}", { status: 404 });
  };

  const h = makeHarness({ fetcher });
  h.db.prepare("INSERT INTO user_keys(user_id,provider,enc,last4) VALUES(?,'google_workspace',?,'gws')").run(
    "u1",
    encKey(JSON.stringify({
      access: "valid-acc",
      refresh: "ref-1",
      expires: Date.UTC(2026, 11, 13, 12, 0, 0),
      email: "ali@gmail.com",
      scopes: [
        "https://www.googleapis.com/auth/drive.file",
        "https://www.googleapis.com/auth/drive.readonly",
        "https://www.googleapis.com/auth/spreadsheets",
        "https://www.googleapis.com/auth/calendar.readonly",
        "https://www.googleapis.com/auth/calendar.events"
      ]
    }))
  );

  // Eksik izin kontrolü
  await assert.rejects(() => h.call("GET", "/api/me/google/drive/files", { user: h.user2() }), e => e.code === 412);

  // Statik export rotası (:id ile çakışmamalı)
  const exp = await h.call("POST", "/api/me/google/drive/export", {
    user: h.user1(),
    body: { name: "app.html", mimeType: "text/html", content: "<h1>Merhaba</h1>" }
  });
  assert.equal(exp.id, "exp_1");

  // 200KB içerik sınırı
  const doc = await h.call("GET", "/api/me/google/drive/files/doc_1234/content", { user: h.user1() });
  assert.equal(doc.truncated, true);
  assert.equal(Buffer.byteLength(doc.content, "utf8"), 200 * 1024);

  // Sheets preview
  const sheet = await h.call("GET", "/api/me/google/sheets/sh_1234/preview", { user: h.user1() });
  assert.equal(sheet.title, "Siparişler");
  assert.deepEqual(sheet.headers, ["Müşteri", "Tutar"]);
  assert.match(sheet.studioSchemaHint, /Siparişler/);

  // Takvim listele + ekle
  const evList = await h.call("GET", "/api/me/google/calendar/events", { user: h.user1() });
  assert.equal(evList.events[0].summary, "Sprint Demo");
  const evCreated = await h.call("POST", "/api/me/google/calendar/events", {
    user: h.user1(),
    body: {
      summary: "Yayın Toplantısı",
      start: "2026-12-14T09:00:00Z",
      end: "2026-12-14T10:00:00Z"
    }
  });
  assert.equal(evCreated.event.id, "ev2");
});

test("Yönetici /api/admin/google rotası canlı sunucuda Google OAuth ayarını açar ve kapatır", async (t) => {
  const http = await import("node:http");
  const { spawn, execFileSync } = await import("node:child_process");
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");

  let rejectClient = false;
  const mockOAuth = http.createServer(async (_req, res) => {
    res.writeHead(rejectClient ? 401 : 400, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: rejectClient ? "invalid_client" : "invalid_grant" }));
  });
  await new Promise(resolve => mockOAuth.listen(0, "127.0.0.1", resolve));
  const oauthUrl = `http://127.0.0.1:${mockOAuth.address().port}/token`;

  const dir = mkdtempSync(join(tmpdir(), "gm-admin-gws-"));
  const env = {
    ...process.env,
    DB_PATH: join(dir, "test.db"),
    PORT: "0",
    ADMIN_EMAIL: "boss@test.local",
    SECRET: "admin-gws-secret-0123456789",
    GOOGLE_CLIENT_ID: "",
    GOOGLE_CLIENT_SECRET: "",
    TEST_GOOGLE_OAUTH: oauthUrl
  };
  const adminPass = execFileSync(process.execPath, ["server/server.mjs", "create-admin"], { env, encoding: "utf8" }).match(/Şifre:\s*(\S+)/)[1];
  const proc = spawn(process.execPath, ["server/server.mjs"], { env, stdio: ["ignore", "pipe", "pipe"] });
  t.after(() => {
    proc.kill("SIGTERM");
    mockOAuth.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const base = await new Promise((resolve, reject) => {
    let out = "";
    const timer = setTimeout(() => reject(new Error("Sunucu açılmadı")), 8000);
    proc.stdout.on("data", d => {
      out += d.toString();
      const m = out.match(/Gitmapp API :(\d+)/);
      if (m) { clearTimeout(timer); resolve("http://127.0.0.1:" + m[1]); }
    });
  });

  const reg = await fetch(base + "/api/auth/register", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "member@test.local", password: "UzunSifre123!", name: "Üye" })
  }).then(r => r.json());
  const login = await fetch(base + "/api/auth/login", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "boss@test.local", password: adminPass })
  }).then(r => r.json());

  assert.equal((await fetch(base + "/api/admin/google", { headers: { Authorization: "Bearer " + reg.token } })).status, 403);
  const hBefore = await fetch(base + "/api/health").then(r => r.json());
  assert.equal(hBefore.google, false);

  rejectClient = true;
  const badPut = await fetch(base + "/api/admin/google", {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + login.token },
    body: JSON.stringify({ id: "bad-id-123456.apps.googleusercontent.com", secret: "GOCSPX-bad-secret-1234" })
  });
  assert.equal(badPut.status, 400);

  rejectClient = false;
  const okPut = await fetch(base + "/api/admin/google", {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + login.token },
    body: JSON.stringify({
      id: "valid-client-123456.apps.googleusercontent.com",
      secret: "GOCSPX-valid-secret-1234",
      pickerKey: "AIzaSyMockPickerKey",
      projectNumber: "1234567890"
    })
  });
  assert.equal(okPut.status, 200);
  const putData = await okPut.json();
  assert.equal(putData.configured, true);
  assert.equal(putData.verified, true);
  assert.equal(putData.source, "panel");

  const hAfter = await fetch(base + "/api/health").then(r => r.json());
  assert.equal(hAfter.google, true);
  assert.equal(hAfter.drivePicker.apiKey, "AIzaSyMockPickerKey");

  const del = await fetch(base + "/api/admin/google", {
    method: "DELETE",
    headers: { Authorization: "Bearer " + login.token }
  }).then(r => r.json());
  assert.equal(del.configured, false);
});
