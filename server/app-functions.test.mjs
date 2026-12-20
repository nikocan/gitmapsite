import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import {
  assertSafeExternalUrl,
  assertStaticTargetUrlOrigin,
  isPrivateIp,
  maskSecretValue,
  redactSecrets,
  registerAppFunctions,
  renderTemplateValue,
  validRouteName,
  validSecretKey,
  verifyHmacSignature,
} from "./app-functions.mjs";
import { publishedBackendScript, registerAppBackend } from "./app-backend.mjs";
import { auditArtifactWithSupervisors } from "./antigravity-agent.mjs";
import {
  appUsesFullstackBackend,
  buildFullstackProjectFiles,
  buildZipBuffer,
  verifyFullstackSandbox,
} from "./fullstack-bundle.mjs";

const SAAS_FN_HTML = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>SaaS Destek Paneli</title></head><body><main><h1>Destek</h1><script>
async function notifySlack(msg){
  return await window.GitmappFn.call("notify-slack", { text: msg });
}
</script></main></body></html>`;

async function getFreePort() {
  return await new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => {
      const p = s.address().port;
      s.close(() => resolve(p));
    });
    s.on("error", reject);
  });
}

test("Doğrulayıcılar, SSRF engeli, şablon çözümleme, redaksiyon ve HMAC-SHA256", async () => {
  assert.equal(validSecretKey("RESEND_API_KEY"), true);
  assert.equal(validSecretKey("A1"), true);
  assert.equal(validSecretKey("resend_api_key"), false);
  assert.equal(validSecretKey("1KEY"), false);
  assert.equal(validSecretKey("A"), false);

  assert.equal(validRouteName("send-email"), true);
  assert.equal(validRouteName("slack_hook_1"), true);
  assert.equal(validRouteName("a"), false);
  assert.equal(validRouteName("../escape"), false);

  assert.equal(maskSecretValue("re_1234567890abcd"), "••••abcd");
  assert.equal(maskSecretValue("short"), "••••");

  for (const priv of ["127.0.0.1", "10.0.0.5", "172.16.0.1", "192.168.1.20", "169.254.169.254", "0.0.0.0", "100.64.0.1", "::1", "fc00::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:7f00:1"]) {
    assert.equal(isPrivateIp(priv), true, `özel IP engellenmeli: ${priv}`);
  }
  assert.equal(isPrivateIp("8.8.8.8"), false);
  assert.equal(isPrivateIp("1.1.1.1"), false);

  // Sabit origin kontrolü
  assert.throws(() => assertStaticTargetUrlOrigin("https://{{body.host}}/steal"), /sabit/i);
  assert.equal(assertStaticTargetUrlOrigin("https://api.example.com/v1/{{body.id}}").authority, "api.example.com");

  // SSRF engelleri
  await assert.rejects(() => assertSafeExternalUrl("http://api.example.com/x"), /HTTPS/i);
  await assert.rejects(() => assertSafeExternalUrl("https://user:pass@api.example.com/x"), /kullanıcı adı/i);
  await assert.rejects(() => assertSafeExternalUrl("https://127.0.0.1/x"), /engellendi/i);
  await assert.rejects(() => assertSafeExternalUrl("https://169.254.169.254/latest/meta-data"), /engellendi/i);
  await assert.rejects(() => assertSafeExternalUrl("https://10.0.0.1/internal"), /engellendi/i);
  await assert.rejects(() => assertSafeExternalUrl("https://[::1]/x"), /engellendi/i);
  await assert.rejects(() => assertSafeExternalUrl("https://[::ffff:127.0.0.1]/x"), /engellendi/i);
  await assert.rejects(
    () => assertSafeExternalUrl("https://evil.example/x", { lookupFn: async () => [{ address: "169.254.169.254", family: 4 }] }),
    /güvenli olmayan/i
  );
  const okUrl = await assertSafeExternalUrl("https://api.example.com/v1", { lookupFn: async () => [{ address: "93.184.216.34", family: 4 }] });
  assert.equal(okUrl.hostname, "api.example.com");

  // Şablon çözümleme & eksik gizli anahtar
  const rendered = renderTemplateValue(
    { auth: "Bearer {{secret.API_KEY}}", count: "{{body.count}}", nested: "{{body.user.name}}", q: "{{query.tag}}", u: "{{user.email}}", o: "{{org.role}}" },
    { secrets: { API_KEY: "s3cr3t-value-99" }, body: { count: 42, user: { name: "Ada" } }, query: { tag: "pro" }, user: { email: "ada@test.com" }, org: { role: "admin" } }
  );
  assert.equal(rendered.auth, "Bearer s3cr3t-value-99");
  assert.equal(rendered.count, 42);
  assert.equal(rendered.nested, "Ada");
  assert.equal(rendered.q, "pro");
  assert.equal(rendered.u, "ada@test.com");
  assert.equal(rendered.o, "admin");
  assert.throws(() => renderTemplateValue("{{secret.MISSING_KEY}}", { secrets: {} }), /MISSING_KEY/);

  // Redaksiyon
  assert.equal(redactSecrets("echo s3cr3t-value-99 leaked", ["s3cr3t-value-99"]), "echo [GIZLI] leaked");

  // HMAC doğrulama
  const body = Buffer.from(JSON.stringify({ event: "paid" }));
  const sig = createHmac("sha256", "whsec_test_123").update(body).digest("hex");
  assert.equal(verifyHmacSignature(body, `sha256=${sig}`, "whsec_test_123"), true);
  assert.equal(verifyHmacSignature(body, sig, "whsec_test_123"), true);
  assert.equal(verifyHmacSignature(body, "sha256=" + "0".repeat(64), "whsec_test_123"), false);
  assert.equal(verifyHmacSignature(body, "bad", "whsec_test_123"), false);

  // Client script sözleşmesi
  const shim = publishedBackendScript("/demo");
  assert.match(shim, /collection\(name\)/);
  assert.match(shim, /window\.GitmappFn=fn/);
  assert.match(shim, /\/_fn\//);
  assert.equal(appUsesFullstackBackend(SAAS_FN_HTML), true);
});

test("registerAppFunctions: şifreli anahtar CRUD, http_proxy + 302 engeli + redaksiyon, db_action, authMode ve loglar", async (t) => {
  const upstreamPort = await getFreePort();
  let lastUpstreamAuth = "";
  let lastUpstreamBody = null;
  const upstream = http.createServer(async (req, res) => {
    if (req.url === "/redirect") {
      res.writeHead(302, { Location: "http://127.0.0.1:" + upstreamPort + "/echo" });
      res.end();
      return;
    }
    const chunks = [];
    for await (const c of req) chunks.push(c);
    lastUpstreamAuth = String(req.headers.authorization || "");
    lastUpstreamBody = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
    res.writeHead(200, { "Content-Type": "application/json" });
    // Yanıtta gizli anahtarı geri yansıt — redaksiyon bunu maskelemeli!
    res.end(JSON.stringify({ ok: true, echoAuth: lastUpstreamAuth, received: lastUpstreamBody }));
  });
  await new Promise((r) => upstream.listen(upstreamPort, "127.0.0.1", r));
  t.after(() => upstream.close());

  const db = new DatabaseSync(":memory:");
  const backend = registerAppBackend({
    db,
    route: () => {},
    need: (cond, status, msg) => { if (!cond) { const e = new Error(msg); e.status = status; throw e; } },
    HttpErr: class HttpErr extends Error { constructor(s, m) { super(m); this.status = s; } },
    clientIp: () => "127.0.0.1",
    secret: "unit-secret-0123456789",
  });
  const fns = registerAppFunctions({
    db,
    route: () => {},
    need: (cond, status, msg) => { if (!cond) { const e = new Error(msg); e.status = status; throw e; } },
    HttpErr: class HttpErr extends Error { constructor(s, m) { super(m); this.status = s; } },
    ownApp: () => ({ id: "app1", slug: "demo" }),
    appBackend: backend,
    secret: "unit-secret-0123456789",
    allowLoopbackForTest: true,
  });

  // Gizli anahtar CRUD — düz metin dönmez
  const plainKey = "sk_super_secret_token_9876";
  const savedSec = fns.setSecret("app1", "API_KEY", plainKey);
  assert.equal(savedSec.key, "API_KEY");
  assert.equal(savedSec.hint, "••••9876");
  assert.equal(JSON.stringify(fns.listSecrets("app1")).includes(plainKey), false);

  const hmacKey = "whsec_hmac_unit_key_54321";
  fns.setSecret("app1", "WEBHOOK_SECRET", hmacKey);

  // http_proxy rota
  const proxyRoute = fns.upsertRoute("app1", {
    name: "send-notify",
    kind: "http_proxy",
    method: "POST",
    authMode: "org_admin",
    config: {
      targetUrl: `http://127.0.0.1:${upstreamPort}/echo`,
      upstreamMethod: "POST",
      headers: { Authorization: "Bearer {{secret.API_KEY}}" },
      bodyTemplate: { msg: "{{body.msg}}", actor: "{{user.email}}", role: "{{org.role}}" },
    },
  });

  // auth_mode matrisi: public/user/org_member/org_admin
  const rNoUser = await fns.executeRoute({ appId: "app1", scope: "demo", routeRow: proxyRoute, method: "POST", parsedBody: { msg: "hi" } });
  assert.equal(rNoUser.status, 401);
  const rMember = await fns.executeRoute({
    appId: "app1", scope: "demo", routeRow: proxyRoute, method: "POST",
    parsedBody: { msg: "hi" }, appUser: { id: "u2", email: "m@test.com" }, orgMembership: { orgId: "org1", role: "member" },
  });
  assert.equal(rMember.status, 403);
  const rAdmin = await fns.executeRoute({
    appId: "app1", scope: "demo", routeRow: proxyRoute, method: "POST",
    parsedBody: { msg: "merhaba" }, appUser: { id: "u1", email: "a@test.com" }, orgMembership: { orgId: "org1", role: "admin" },
  });
  assert.equal(rAdmin.status, 200);
  assert.equal(lastUpstreamAuth, `Bearer ${plainKey}`);
  assert.deepEqual(lastUpstreamBody, { msg: "merhaba", actor: "a@test.com", role: "admin" });
  // Gizli anahtar yanıttan redakte edilmiş olmalı
  assert.equal(JSON.stringify(rAdmin.body).includes(plainKey), false);
  assert.match(String(rAdmin.body.data.echoAuth), /\[GIZLI\]/);

  // 302 yönlendirme engeli
  const redirRoute = fns.upsertRoute("app1", {
    name: "try-redir",
    kind: "http_proxy",
    method: "POST",
    authMode: "public",
    config: { targetUrl: `http://127.0.0.1:${upstreamPort}/redirect`, upstreamMethod: "POST" },
  });
  const rRedir = await fns.executeRoute({ appId: "app1", scope: "demo", routeRow: redirRoute, method: "POST", parsedBody: {} });
  assert.equal(rRedir.status, 502);
  assert.match(rRedir.body.error, /Yönlendirme/i);

  // db_action: webhook_ingest (HMAC doğrulamalı)
  const hookRoute = fns.upsertRoute("app1", {
    name: "stripe-hook",
    kind: "db_action",
    method: "POST",
    authMode: "public",
    config: { action: "webhook_ingest", collection: "webhooks", verifyHmacSecret: "WEBHOOK_SECRET", verifyHmacHeader: "x-gm-signature" },
  });
  const rawHook = Buffer.from(JSON.stringify({ event: "invoice.paid", amount: 299 }));
  const badHook = await fns.executeRoute({
    appId: "app1", scope: "demo", routeRow: hookRoute, method: "POST",
    rawBody: rawHook, parsedBody: { event: "invoice.paid" }, headers: { "x-gm-signature": "sha256=" + "f".repeat(64) },
  });
  assert.equal(badHook.status, 401);
  const validSig = "sha256=" + createHmac("sha256", hmacKey).update(rawHook).digest("hex");
  const okHook = await fns.executeRoute({
    appId: "app1", scope: "demo", routeRow: hookRoute, method: "POST",
    rawBody: rawHook, parsedBody: { event: "invoice.paid", amount: 299 }, headers: { "x-gm-signature": validSig },
  });
  assert.equal(okHook.status, 201);
  assert.equal(okHook.body.item._webhook, "stripe-hook");

  // db_action: record_with_audit + increment_counter
  const owner = backend.registerAppUser("demo", { email: "o@test.com", password: "Password123", name: "Owner" });
  const org = backend.createOrg("demo", owner.user.id, { name: "Acme" });
  const auditRoute = fns.upsertRoute("app1", {
    name: "create-ticket",
    kind: "db_action",
    method: "POST",
    authMode: "org_member",
    config: { action: "record_with_audit", collection: "org_tickets" },
  });
  const okAudit = await fns.executeRoute({
    appId: "app1", scope: "demo", routeRow: auditRoute, method: "POST",
    parsedBody: { subject: "Yardım" }, appUser: owner.user, orgMembership: { orgId: org.org.id, role: "owner" },
  });
  assert.equal(okAudit.status, 201);
  assert.equal(okAudit.body.audit.targetId, okAudit.body.item.id);
  assert.equal(okAudit.body.audit.orgId, org.org.id);

  const cntRoute = fns.upsertRoute("app1", {
    name: "hit-counter",
    kind: "db_action",
    method: "POST",
    authMode: "public",
    config: { action: "increment_counter", key: "api_hits", delta: 3 },
  });
  const c1 = await fns.executeRoute({ appId: "app1", scope: "demo", routeRow: cntRoute, method: "POST", parsedBody: {} });
  const c2 = await fns.executeRoute({ appId: "app1", scope: "demo", routeRow: cntRoute, method: "POST", parsedBody: { delta: 2 } });
  assert.equal(c1.body.value, 3);
  assert.equal(c2.body.value, 5);

  const logs = fns.listRouteLogs("app1", 20);
  assert.ok(logs.length >= 6);
  assert.equal(JSON.stringify(logs).includes(plainKey), false);
});

test("Denetmen saas-secret-leak gömülü gizli anahtarı yakalar, temiz GitmappFn kodunu geçirir", () => {
  const dirtyHtml = `<!doctype html><html><head><title>Test</title></head><body><script>const k="sk_live_1234567890abcdefghij";</script></body></html>`;
  const dirty = auditArtifactWithSupervisors(dirtyHtml, { kind: "app", prompt: "SaaS bildirim paneli" });
  const leakCheck = dirty.supervisors.flatMap((s) => s.checks || []).find((c) => c.id === "saas-secret-leak");
  assert.ok(leakCheck);
  assert.equal(leakCheck.status, "warn");

  const clean = auditArtifactWithSupervisors(SAAS_FN_HTML, { kind: "app", prompt: "SaaS bildirim paneli" });
  const cleanCheck = clean.supervisors.flatMap((s) => s.checks || []).find((c) => c.id === "saas-secret-leak");
  assert.ok(cleanCheck);
  assert.equal(cleanCheck.status, "passed");
});

test("Bağımsız Docker paketi: .env.example yalnız anahtar adı içerir, 8 dosya ZIP ve sandbox geçer", async () => {
  const files = buildFullstackProjectFiles(
    { title: "Destek SaaS", slug: "destek-saas", html: SAAS_FN_HTML },
    {
      secretKeys: ["RESEND_API_KEY", "SLACK_WEBHOOK_URL"],
      routes: [{
        name: "ingest-event",
        kind: "db_action",
        method: "POST",
        authMode: "public",
        config: { action: "webhook_ingest", collection: "events" },
        enabled: true,
      }],
    }
  );
  assert.equal(files.length, 8);
  const envFile = files.find((f) => f.path === ".env.example")?.content || "";
  assert.match(envFile, /^RESEND_API_KEY=$/m);
  assert.match(envFile, /^SLACK_WEBHOOK_URL=$/m);
  assert.equal(envFile.includes("sk_"), false);

  const serverJs = files.find((f) => f.path === "server.mjs")?.content || "";
  assert.match(serverJs, /\/_fn\//);
  assert.match(serverJs, /ingest-event/);

  const zip = buildZipBuffer(files);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-fn-zip-"));
  try {
    const zipPath = path.join(dir, "bundle.zip");
    fs.writeFileSync(zipPath, zip);
    const out = execFileSync("python3", ["-c", "import zipfile, json, sys; z=zipfile.ZipFile(sys.argv[1]); print(json.dumps({'ok': z.testzip() is None, 'n': len(z.namelist())}))", zipPath]).toString().trim();
    const parsed = JSON.parse(out);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.n, 8);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }

  const sandbox = await verifyFullstackSandbox(files, { timeoutMs: 20000 });
  assert.equal(sandbox.ok, true, sandbox.output);
  assert.equal(sandbox.failed, 0);
});

test("Gerçek sunucu: /api/apps/:id/secrets & routes izolasyonu, /<slug>/_fn/* HMAC+RBAC, önizleme prev: kapsamı ve UI sözleşmesi", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-fn-srv-"));
  const port = await getFreePort();
  const base = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, ["--no-warnings", "server/server.mjs"], {
    env: {
      ...process.env,
      PORT: String(port),
      HOST: "127.0.0.1",
      DB_PATH: path.join(dir, "data.db"),
      SITE_URL: base,
      APP_HOST: "apps.test",
      ALLOW_SELF_SIGNUP: "1",
      RUNTIME_VERIFY: "0",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let logs = "";
  child.stdout.on("data", (d) => { logs += d; });
  child.stderr.on("data", (d) => { logs += d; });
  t.after(() => {
    child.kill("SIGTERM");
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  });
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(`${base}/api/health`); if (r.ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }

  const req = async (method, urlPath, { host, headers, body } = {}) => await new Promise((resolve, reject) => {
    const payload = body !== undefined ? (typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body)) : null;
    const r = http.request({
      host: "127.0.0.1",
      port,
      path: urlPath,
      method,
      headers: {
        ...(host ? { Host: host } : {}),
        ...(payload !== null ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) } : {}),
        ...(headers || {}),
      },
    }, (res) => {
      const ch = [];
      res.on("data", (c) => ch.push(c));
      res.on("end", () => {
        const txt = Buffer.concat(ch).toString("utf8");
        let data = txt; try { data = JSON.parse(txt); } catch {}
        resolve({ status: res.statusCode, data });
      });
    });
    r.on("error", reject);
    if (payload !== null) r.write(payload);
    r.end();
  });

  // Yetkisiz 401
  assert.equal((await req("GET", "/api/apps/fake/secrets")).status, 401);
  assert.equal((await req("GET", "/api/apps/fake/routes")).status, 401);

  const u1 = await req("POST", "/api/auth/register", { body: { email: "owner@fn.test", password: "StrongPassword123!", name: "Owner" } });
  const u2 = await req("POST", "/api/auth/register", { body: { email: "other@fn.test", password: "StrongPassword123!", name: "Other" } });
  assert.equal(u1.status, 200, logs);
  const h1 = { Authorization: "Bearer " + u1.data.token };
  const h2 = { Authorization: "Bearer " + u2.data.token };

  const app = await req("POST", "/api/apps", { headers: h1, body: { title: "Destek SaaS", html: SAAS_FN_HTML, meta: { kind: "app" } } });
  assert.equal(app.status, 200);
  const appId = app.data.app.id;
  const pub = await req("POST", `/api/apps/${appId}/publish`, { headers: h1, body: { slug: "destek-saas" } });
  assert.equal(pub.status, 200);

  // Başka kullanıcı erişemez (403)
  assert.equal((await req("GET", `/api/apps/${appId}/secrets`, { headers: h2 })).status, 403);
  assert.equal((await req("GET", `/api/apps/${appId}/routes`, { headers: h2 })).status, 403);

  // Gizli anahtar ekle — düz metin dönmez
  const hookSecret = "whsec_live_e2e_secret_778899";
  const sPut = await req("PUT", `/api/apps/${appId}/secrets`, { headers: h1, body: { key: "HOOK_SECRET", value: hookSecret } });
  assert.equal(sPut.status, 200);
  assert.equal(JSON.stringify(sPut.data).includes(hookSecret), false);
  assert.equal(sPut.data.secret.hint, "••••8899");

  // Public HMAC webhook rotası
  const rPut1 = await req("PUT", `/api/apps/${appId}/routes`, {
    headers: h1,
    body: {
      name: "billing-hook",
      kind: "db_action",
      method: "POST",
      authMode: "public",
      config: { action: "webhook_ingest", collection: "billing_events", verifyHmacSecret: "HOOK_SECRET" },
    },
  });
  assert.equal(rPut1.status, 200);

  // org_admin korumalı rota
  const rPut2 = await req("PUT", `/api/apps/${appId}/routes`, {
    headers: h1,
    body: {
      name: "admin-audit",
      kind: "db_action",
      method: "POST",
      authMode: "org_admin",
      config: { action: "record_with_audit", collection: "org_notes" },
    },
  });
  assert.equal(rPut2.status, 200);

  // Yayında HMAC doğrulaması
  const hookBody = JSON.stringify({ event: "sub.created", plan: "pro" });
  assert.equal((await req("POST", "/destek-saas/_fn/billing-hook", { host: "apps.test", body: hookBody, headers: { "X-GM-Signature": "bad" } })).status, 401);
  const sig = "sha256=" + createHmac("sha256", hookSecret).update(hookBody).digest("hex");
  const hookOk = await req("POST", "/destek-saas/_fn/billing-hook", { host: "apps.test", body: hookBody, headers: { "X-GM-Signature": sig } });
  assert.equal(hookOk.status, 201);
  assert.equal(hookOk.data.item._webhook, "billing-hook");

  // Yayında org_admin RBAC
  const appOwner = await req("POST", "/destek-saas/_auth/register", { host: "apps.test", body: { email: "ao@test.com", password: "Password123", name: "AO" } });
  const appMem = await req("POST", "/destek-saas/_auth/register", { host: "apps.test", body: { email: "am@test.com", password: "Password123", name: "AM" } });
  const orgRes = await req("POST", "/destek-saas/_org", { host: "apps.test", headers: { Authorization: "Bearer " + appOwner.data.token }, body: { name: "Acme" } });
  assert.equal(orgRes.status, 201);
  const oid = orgRes.data.org.id;
  const invRes = await req("POST", `/destek-saas/_org/${oid}/invites`, { host: "apps.test", headers: { Authorization: "Bearer " + appOwner.data.token }, body: { email: "am@test.com", role: "member" } });
  await req("POST", "/destek-saas/_org/accept", { host: "apps.test", headers: { Authorization: "Bearer " + appMem.data.token }, body: { code: invRes.data.invite.code } });
  assert.equal((await req("POST", "/destek-saas/_fn/admin-audit", { host: "apps.test", headers: { Authorization: "Bearer " + appMem.data.token, "X-GM-Org": oid }, body: { txt: "no" } })).status, 403);
  assert.equal((await req("POST", "/destek-saas/_fn/admin-audit", { host: "apps.test", headers: { Authorization: "Bearer " + appOwner.data.token, "X-GM-Org": oid }, body: { txt: "yes" } })).status, 201);

  // Önizleme /api/gmdb/preview/fn/:name (prev: kapsamı ile eşleşmeli)
  const pReg = await req("POST", `/api/gmdb/preview/auth/register?scope=${appId}`, { headers: h1, body: { email: "prev@test.com", password: "Password123", name: "Prev" } });
  const pOrg = await req("POST", `/api/gmdb/preview/orgs?scope=${appId}`, { headers: { ...h1, "X-GM-App-Token": pReg.data.token }, body: { name: "PrevOrg" } });
  const pFn = await req("POST", `/api/gmdb/preview/fn/admin-audit?scope=${appId}&appId=${appId}`, {
    headers: { ...h1, "X-GM-App-Token": pReg.data.token, "X-GM-Org": pOrg.data.org.id, "X-GM-App-Id": appId },
    body: { txt: "preview-ok" },
  });
  assert.equal(pFn.status, 201);
  assert.equal(pFn.data.item.orgId, pOrg.data.org.id);

  // Hosting özeti
  const hosting = await req("GET", `/api/apps/${appId}/hosting`, { headers: h1 });
  assert.equal(hosting.status, 200);
  assert.equal(hosting.data.backend.secretCount, 1);
  assert.equal(hosting.data.backend.routeCount, 2);
  assert.equal(hosting.data.backend.hasGitmappFnScript, true);

  // .env.example sızdırmazlık
  const exp = await req("POST", `/api/apps/${appId}/fullstack/export`, { headers: h1, body: {} });
  const envEx = exp.data.files.find((f) => f.path === ".env.example").content;
  assert.match(envEx, /^HOOK_SECRET=$/m);
  assert.equal(envEx.includes(hookSecret), false);

  // UI sözleşmesi
  const pc = fs.readFileSync(new URL("../spectrum/publish-center.js", import.meta.url), "utf8");
  const st = fs.readFileSync(new URL("../spectrum/seven-tools.js", import.meta.url), "utf8");
  const idx = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(pc.includes("pc-fn-secrets-card"));
  assert.ok(pc.includes("/secrets"));
  assert.ok(pc.includes("/routes"));
  assert.ok(st.includes("window.GitmappFn=fn"));
  assert.ok(st.includes("/api/gmdb/preview/fn/"));
  assert.match(idx, /spectrum\/seven-tools\.js\?v=9\.(?:52\.[89]|52\.\d{2,}|5[3-9]\.\d+|[6-9]\d\.\d+)/);
  assert.match(idx, /spectrum\/publish-center\.js\?v=9\.(?:52\.[89]|52\.\d{2,}|5[3-9]\.\d+|[6-9]\d\.\d+)/);
});
