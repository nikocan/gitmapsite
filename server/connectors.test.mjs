import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes, createHash, createCipheriv } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const server = fileURLToPath(new URL("server.mjs", import.meta.url));
async function fixture(t, oauth = false) {
  const state = { hostinger: "h".repeat(24), higgsfield: "k".repeat(20), hostingerStatus: 200, higgsfieldStatus: 404, calls: [], tokenCalls: 0, refreshCalls: 0, expiresIn: 1 };
  const fake = http.createServer(async (req, res) => {
    const J = (code, data, headers = {}) => { res.writeHead(code, { "Content-Type": "application/json", ...headers }); res.end(JSON.stringify(data)); };
    state.calls.push(req.url);
    if (req.url.startsWith("/hostinger/api/billing/v1/subscriptions")) return req.headers.authorization === "Bearer " + state.hostinger ? J(state.hostingerStatus, [{ id: 1 }]) : J(401, {});
    if (req.url.startsWith("/higgsfield/requests/")) return req.headers.authorization === "Key " + state.higgsfield ? J(state.higgsfieldStatus, {}) : J(401, {});
    if (req.url === "/github/user") return J(200, { login: "example" }, { "x-oauth-scopes": "repo, read:user" });
    if (req.url === "/canva/oauth/token") {
      let raw = ""; for await (const chunk of req) raw += chunk;
      const body = new URLSearchParams(raw);
      state.tokenCalls++;
      if (body.get("grant_type") === "refresh_token") {
        state.refreshCalls++;
        state.onRefresh?.();
        if (state.refreshGate) await state.refreshGate;
        else await new Promise(resolve => setTimeout(resolve, 20));
        return J(200, { access_token: "fake-new-canva-access", refresh_token: "fake-new-canva-refresh", expires_in: 3600 });
      }
      state.onAuth?.();
      if (state.authGate) await state.authGate;
      return J(200, { access_token: "fake-canva-access", refresh_token: "fake-canva-refresh", expires_in: state.expiresIn, scope: "design:content:read design:content:write design:meta:read" });
    }
    if (req.url === "/canva/users/me") return J(200, { team_user: { user_id: "private-canva-user" } });
    if (req.url === "/canva/designs") return J(200, { design: { id: "design-123", urls: { edit_url: "https://www.canva.com/design/design-123/edit" } } });
    return J(404, {});
  });
  fake.listen(0, "127.0.0.1"); await once(fake, "listening");
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-conn-"));
  const dbPath = join(dir, "db");
  const env = { ...process.env, PORT: "0", DB_PATH: dbPath, SECRET: randomBytes(32).toString("hex"), GITHUB_CLIENT_ID: "", GITHUB_CLIENT_SECRET: "", GOOGLE_CLIENT_ID: "", GOOGLE_CLIENT_SECRET: "", CANVA_CLIENT_ID: oauth ? "test-canva-client" : "", CANVA_CLIENT_SECRET: oauth ? "test-canva-secret" : "", TEST_CONN_BASE: "http://127.0.0.1:" + fake.address().port };
  const child = spawn(process.execPath, [server], { env, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => { fake.closeAllConnections(); fake.close(); if (child.exitCode === null) { const end = once(child, "exit"); child.kill(); await end; } rmSync(dir, { recursive: true, force: true }); });
  const port = (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1];
  const base = "http://127.0.0.1:" + port;
  const req = async (method, path, body, token) => {
    const r = await fetch(base + "/api/" + path, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, headers: r.headers, ...(await r.json()) };
  };
  const user = await req("POST", "auth/register", { email: "first@example.test", password: randomBytes(12).toString("hex"), name: "First" });
  const location = async path => (await fetch(base + path, { redirect: "manual" })).headers.get("location");
  const canvaState = async () => {
    const link = (await req("POST", "auth/link", {}, user.token)).link;
    const target = await location("/api/auth/canva/start?link=" + encodeURIComponent(link));
    return new URL(target).searchParams.get("state");
  };
  const connectCanva = async () => location("/api/auth/canva/callback?code=test-code&state=" + await canvaState());
  const seedLegacyHiggsfield = () => {
    const iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", createHash("sha256").update(env.SECRET + ":byok").digest(), iv);
    const encrypted = Buffer.concat([cipher.update(state.higgsfield, "utf8"), cipher.final()]);
    const enc = [iv, cipher.getAuthTag(), encrypted].map(value => value.toString("base64")).join(".");
    const db = new DatabaseSync(dbPath);
    try { db.prepare("INSERT INTO user_keys(user_id,provider,enc,last4) VALUES(?,?,?,?)").run(user.user.id, "higgsfield", enc, state.higgsfield.slice(-4)); } finally { db.close(); }
  };
  return { state, req, user, location, connectCanva, canvaState, dbPath, seedLegacyHiggsfield };
}
const by = (out, id) => out.items.find(item => item.id === id);

test("bağlantı API'si: kullanıcı izolasyonu, canlı doğrulama ve eski sağlık yanıtı", async t => {
  const { req, user, state, seedLegacyHiggsfield } = await fixture(t);
  assert.equal((await req("GET", "me/connectors")).status, 401);
  assert.equal((await req("GET", "me/connectors/health")).status, 401);
  const empty = await req("GET", "me/connectors", null, user.token);
  assert.equal(empty.headers.get("cache-control"), "no-store");
  assert.equal(by(empty, "canva").status, "unconfigured");
  const before = state.calls.length;
  assert.equal((await req("PUT", "connect/higgsfield", { key: state.higgsfield }, user.token)).status, 410);
  assert.equal(state.calls.length, before, "kaldırılan sağlayıcıya anahtar doğrulama çağrısı gitmez");
  seedLegacyHiggsfield();
  assert.equal((await req("PUT", "connect/hostinger", { token: state.hostinger }, user.token)).ok, true);
  let out = await req("GET", "me/connectors", null, user.token);
  assert.equal(by(out, "hostinger").status, "connected", "bağlandıktan sonra eski bağlantısız önbelleği kalmaz");
  assert.equal(by(out, "higgsfield").status, "unknown");
  assert.equal(by(out, "higgsfield").connected, true);
  assert.equal(by(out, "higgsfield").verifiedAt, null);
  assert.ok(by(out, "higgsfield").capabilities.every(cap => !cap.available));
  assert.equal(by(out, "higgsfield").actions.some(action => /^(re)?connect$/.test(action.id)), false);
  assert.doesNotMatch(JSON.stringify(out), new RegExp(state.hostinger + "|" + state.higgsfield));
  const other = await req("POST", "auth/register", { email: "second@example.test", password: randomBytes(12).toString("hex") });
  const otherOut = await req("GET", "me/connectors", null, other.token);
  assert.equal(by(otherOut, "hostinger").connected, false);
  assert.equal(by(otherOut, "higgsfield").connected, false);
  let legacy = await req("GET", "me/connectors/health", null, user.token);
  assert.equal(legacy.cached, true);
  assert.equal(by(legacy, "hostinger").status, "ok");
  assert.equal(by(legacy, "higgsfield").status, "warn", "404 anahtar doğrulaması değildir");
  assert.equal(by(legacy, "github").status, "off");
  assert.equal(by(legacy, "github").fix, "connect");
  assert.equal(by(legacy, "login"), undefined);
  state.higgsfield = "provider-revoked-key";
  legacy = await req("GET", "me/connectors/health?fresh=1&provider=higgsfield", null, user.token);
  assert.equal(by(legacy, "higgsfield").status, "error");
  assert.equal(by(legacy, "higgsfield").fix, "reconnect");
  assert.equal(legacy.items[0].status, "error");
  assert.equal((await req("DELETE", "connect/hostinger", null, user.token)).ok, true);
  out = await req("GET", "me/connectors", null, user.token);
  assert.equal(by(out, "hostinger").connected, false);
  assert.equal(by(out, "hostinger").status, "disconnected");
});

test("sağlayıcı 429/503 hataları yeni anahtar olarak kaydedilemez; eski bağlantı korunur", async t => {
  const { req, user, state } = await fixture(t);
  state.hostingerStatus = 503;
  assert.equal((await req("PUT", "connect/hostinger", { token: state.hostinger }, user.token)).status, 502);
  assert.equal(by(await req("GET", "me/connectors", null, user.token), "hostinger").connected, false);
  state.hostingerStatus = 200;
  assert.equal((await req("PUT", "connect/hostinger", { token: state.hostinger }, user.token)).ok, true);
  state.hostingerStatus = 429;
  assert.equal((await req("PUT", "connect/hostinger", { token: state.hostinger }, user.token)).status, 429);
  const limited = by(await req("GET", "me/connectors?fresh=1&provider=hostinger", null, user.token), "hostinger");
  assert.equal(limited.connected, true);
  assert.equal(limited.status, "rate_limited");
  assert.equal(limited.verifiedAt, null);
  state.higgsfieldStatus = 503;
  const before = state.calls.length;
  assert.equal((await req("PUT", "connect/higgsfield", { key: state.higgsfield }, user.token)).status, 410);
  assert.equal(state.calls.length, before);
  assert.equal(by(await req("GET", "me/connectors", null, user.token), "higgsfield").connected, false);
});

test("Canva dönüşü tek kullanımlık, iptal edilmiş oturuma veya kesilmiş bağlantıya yazamaz", async t => {
  const { req, user, state, location, canvaState, dbPath } = await fixture(t, true);
  const first = await canvaState();
  assert.match(await location("/api/auth/canva/callback?code=test-code&state=" + first), /#canva-baglandi$/);
  assert.match(await location("/api/auth/canva/callback?code=test-code&state=" + first), /#auth-hata$/);
  assert.equal(state.tokenCalls, 1);
  const canceled = await canvaState();
  await req("DELETE", "connect/canva", null, user.token);
  assert.match(await location("/api/auth/canva/callback?code=test-code&state=" + canceled), /#auth-hata$/);
  const revoked = await canvaState();
  const db = new DatabaseSync(dbPath);
  try { db.prepare("UPDATE users SET session_version=session_version+1 WHERE id=?").run(user.user.id); } finally { db.close(); }
  assert.match(await location("/api/auth/canva/callback?code=test-code&state=" + revoked), /#auth-hata$/);
  assert.equal(state.tokenCalls, 1, "geçersiz dönüş sağlayıcıya gitmez");
});

test("Canva eşzamanlı işlemler tek yenileme kullanır; devam eden yenileme kesilen bağlantıyı geri getirmez", async t => {
  const { req, user, state, connectCanva } = await fixture(t, true);
  assert.match(await connectCanva(), /#canva-baglandi$/);
  const before = by(await req("GET", "me/connectors", null, user.token), "canva");
  assert.equal(before.status, "expired");
  assert.equal(before.verifiedAt, null);
  assert.equal(state.refreshCalls, 0, "sağlık kontrolü yenileme yapmaz");
  const body = { width: 200, height: 200, title: "Test" };
  const results = await Promise.all([req("POST", "media/canva/design", body, user.token), req("POST", "media/canva/design", body, user.token)]);
  assert.ok(results.every(result => result.status === 200));
  assert.equal(state.refreshCalls, 1);
  const renewed = by(await req("GET", "me/connectors", null, user.token), "canva");
  assert.equal(renewed.status, "connected");
  assert.ok(renewed.verifiedAt);
  assert.doesNotMatch(JSON.stringify(renewed), /fake-new-canva-access|fake-new-canva-refresh|private-canva-user|test-canva-secret/);
  await connectCanva();
  let release, started;
  state.refreshGate = new Promise(resolve => { release = resolve; });
  const entered = new Promise(resolve => { started = resolve; });
  state.onRefresh = started;
  const pending = req("POST", "media/canva/design", body, user.token);
  await entered;
  assert.equal((await req("DELETE", "connect/canva", null, user.token)).ok, true);
  release();
  assert.equal((await pending).status, 409);
  assert.equal(by(await req("GET", "me/connectors", null, user.token), "canva").connected, false);
});

test("Canva token takası devam ederken kesilen bağlantı callback ile geri getirilemez", async t => {
  const { req, user, state, canvaState, location } = await fixture(t, true);
  const nonce = await canvaState();
  let release;
  state.authGate = new Promise(resolve => { release = resolve; });
  const entered = new Promise(resolve => { state.onAuth = resolve; });
  const callback = location("/api/auth/canva/callback?code=test-code&state=" + nonce);
  await entered;
  assert.match(await location("/api/auth/canva/callback?code=test-code&state=" + nonce), /#auth-hata$/, "işlenmekte olan dönüş tekrar kullanılamaz");
  assert.equal((await req("DELETE", "connect/canva", null, user.token)).ok, true);
  release();
  assert.match(await callback, /#auth-hata$/);
  assert.equal(state.tokenCalls, 1);
  assert.equal(by(await req("GET", "me/connectors", null, user.token), "canva").connected, false);
});
