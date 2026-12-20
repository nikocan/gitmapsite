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
  buildIyzicoAuthHeader,
  registerAppBilling,
  validPlanCode,
  verifyIyzicoWebhookSignature,
  verifyStripeWebhookSignature,
} from "./app-billing.mjs";
import { publishedBackendScript, registerAppBackend } from "./app-backend.mjs";
import { registerAppFunctions } from "./app-functions.mjs";
import { auditArtifactWithSupervisors } from "./antigravity-agent.mjs";
import {
  appUsesFullstackBackend,
  buildFullstackProjectFiles,
  buildZipBuffer,
  verifyFullstackSandbox,
} from "./fullstack-bundle.mjs";

const SAAS_BILLING_HTML = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>SaaS Abonelik</title></head><body><main><h1>Planlar</h1><script>
async function loadPlans(){ return await window.GitmappBilling.plans(); }
async function upgrade(orgId){ return await window.GitmappBilling.checkout("pro", { orgId, provider: "stripe" }); }
</script></main></body></html>`;

function signStripe(payloadStr, secret, ts = Math.floor(Date.now() / 1000)) {
  const sig = createHmac("sha256", secret).update(`${ts}.${payloadStr}`).digest("hex");
  return `t=${ts},v1=${sig}`;
}

async function getFreePort() {
  return await new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => resolve(p)); });
    s.on("error", reject);
  });
}

test("Doğrulayıcılar, Stripe/iyzico HMAC imzaları, IYZWSv2 başlığı ve GitmappBilling script sözleşmesi", () => {
  assert.equal(validPlanCode("free"), true);
  assert.equal(validPlanCode("pro-monthly_1"), true);
  assert.equal(validPlanCode("a"), false);
  assert.equal(validPlanCode("PRO!"), false);

  const nowSec = 1700000000;
  const raw = JSON.stringify({ id: "evt_1", type: "checkout.session.completed" });
  const wh = "whsec_unit_123456";
  const goodSig = signStripe(raw, wh, nowSec);
  assert.equal(verifyStripeWebhookSignature(raw, goodSig, wh, nowSec), true);
  assert.equal(verifyStripeWebhookSignature(raw, goodSig, wh, nowSec + 700), false); // süresi dolmuş
  assert.equal(verifyStripeWebhookSignature(raw + " ", goodSig, wh, nowSec), false); // gövde değiştirilmiş

  const iyAuth = buildIyzicoAuthHeader("sandbox-api", "sandbox-secret", "/payment/test", '{"a":1}', "rnd123");
  assert.match(iyAuth, /^IYZWSv2 [A-Za-z0-9+/=]+$/);
  const decoded = Buffer.from(iyAuth.slice(8), "base64").toString("utf8");
  assert.match(decoded, /apiKey:sandbox-api&randomKey:rnd123&signature:[0-9a-f]{64}/);

  const iySig = createHmac("sha256", "iyz_wh_secret").update(raw).digest("hex");
  assert.equal(verifyIyzicoWebhookSignature(raw, iySig, "iyz_wh_secret"), true);
  assert.equal(verifyIyzicoWebhookSignature(raw, "sha256=" + iySig, "iyz_wh_secret"), true);
  assert.equal(verifyIyzicoWebhookSignature(raw, "bad", "iyz_wh_secret"), false);

  const shim = publishedBackendScript("/demo");
  assert.match(shim, /collection\(name\)/);
  assert.match(shim, /window\.GitmappBilling=billing/);
  assert.match(shim, /\/_billing\/checkout/);
  assert.equal(appUsesFullstackBackend(SAAS_BILLING_HTML), true);
});

test("registerAppBilling: plan CRUD, canlıda test kilidi, Stripe/iyzico checkout + webhook idempotency ve 402 kota zorlaması", async () => {
  const db = new DatabaseSync(":memory:");
  const need = (cond, status, msg) => { if (!cond) { const e = new Error(msg); e.status = status; throw e; } };
  class HttpErr extends Error { constructor(s, m) { super(m); this.status = s; } }
  const appBackend = registerAppBackend({ db, route: () => {}, need, HttpErr, clientIp: () => "127.0.0.1", secret: "bill-unit-sec-123" });
  const appFunctions = registerAppFunctions({ db, route: () => {}, need, HttpErr, ownApp: () => ({ id: "app1", slug: "saas" }), appBackend, secret: "bill-unit-sec-123" });

  const calls = [];
  const fakeFetch = async (url, opts) => {
    calls.push({ url, opts });
    if (String(url).includes("/checkout/sessions")) {
      return new Response(JSON.stringify({ id: "cs_test_1", url: "https://checkout.stripe.com/pay/cs_test_1" }), { status: 200 });
    }
    return new Response(JSON.stringify({ status: "success", token: "iyz_tok_1", paymentPageUrl: "https://sandbox-cpp.iyzipay.com/1" }), { status: 200 });
  };

  const billing = registerAppBilling({ db, route: () => {}, need, HttpErr, ownApp: () => ({ id: "app1", slug: "saas" }), appBackend, appFunctions, fetchImpl: fakeFetch });
  appBackend.setQuotaGuard(({ scope, orgId, metric }) => billing.checkOrgQuota({ appId: "app1", scope, orgId, metric }));

  // Plan tanımlı değilken kota devre dışıdır (geriye dönük uyumluluk)
  const u1 = appBackend.registerAppUser("pub:saas", { email: "o@t.com", password: "Password123", name: "Owner" });
  const u2 = appBackend.registerAppUser("pub:saas", { email: "m2@t.com", password: "Password123", name: "M2" });
  const org = appBackend.createOrg("pub:saas", u1.user.id, { name: "Acme" });
  const oid = org.org.id;
  assert.equal(billing.checkOrgQuota({ appId: "app1", scope: "pub:saas", orgId: oid, metric: "records" }).allowed, true);

  // Varsayılan planları oluştur ve free limiti daralt
  const seeded = billing.seedDefaultPlans("app1");
  assert.equal(seeded.length, 3);
  billing.upsertPlan("app1", { code: "free", name: "Ücretsiz", priceCents: 0, maxMembers: 1, maxRecords: 2, maxFnCallsDay: 50 });

  // Canlıda provider: "test" engellenir (403)
  await assert.rejects(() => billing.startCheckout({ appId: "app1", scope: "pub:saas", orgId: oid, userId: u1.user.id, planCode: "pro", provider: "test", allowTestMode: false }), (e) => e.status === 403);

  // Kayıt kotası: 2 kayıt geçer, 3. kayıt 402 QUOTA_EXCEEDED fırlatır
  appBackend.createRecord("pub:saas", "org_items", { t: "1" }, { ownerId: u1.user.id, orgId: oid });
  appBackend.createRecord("pub:saas", "org_items", { t: "2" }, { ownerId: u1.user.id, orgId: oid });
  assert.throws(() => appBackend.createRecord("pub:saas", "org_items", { t: "3" }, { ownerId: u1.user.id, orgId: oid }), (e) => e.status === 402 && e.code === "QUOTA_EXCEEDED");

  // Üye kotası: maxMembers=1 iken davet kabulü 402 QUOTA_EXCEEDED fırlatır
  const inv = appBackend.createOrgInvite("pub:saas", oid, u1.user.id, { email: "m2@t.com", role: "member" });
  assert.throws(() => appBackend.acceptOrgInvite("pub:saas", u2.user.id, inv.invite.code), (e) => e.status === 402 && e.code === "QUOTA_EXCEEDED");

  // Stripe ve iyzico checkout çağrıları
  appFunctions.setSecret("app1", "STRIPE_SECRET_KEY", "sk_test_fake_1234567890");
  appFunctions.setSecret("app1", "STRIPE_WEBHOOK_SECRET", "whsec_fake_1234567890");
  appFunctions.setSecret("app1", "IYZICO_API_KEY", "iyz_api_123456");
  appFunctions.setSecret("app1", "IYZICO_SECRET_KEY", "iyz_sec_123456");

  const sc = await billing.startCheckout({ appId: "app1", scope: "pub:saas", orgId: oid, userId: u1.user.id, userEmail: "o@t.com", planCode: "pro", provider: "stripe" });
  assert.equal(sc.status, "pending");
  assert.match(sc.checkoutUrl, /stripe\.com/);

  const ic = await billing.startCheckout({ appId: "app1", scope: "pub:saas", orgId: oid, userId: u1.user.id, userEmail: "o@t.com", planCode: "pro", provider: "iyzico" });
  assert.equal(ic.status, "pending");
  assert.equal(ic.token, "iyz_tok_1");
  assert.equal(calls.length, 2);

  // İmzalı Stripe webhook -> pro aktivasyonu + mükerrer webhook idempotency
  const stripeEv = JSON.stringify({
    id: "evt_stripe_101",
    type: "checkout.session.completed",
    data: { object: { id: "cs_test_1", subscription: "sub_stripe_1", payment_status: "paid", metadata: { org_id: oid, scope: "pub:saas", plan_code: "pro", checkout_id: sc.checkoutId } } },
  });
  const sig1 = signStripe(stripeEv, "whsec_fake_1234567890");
  const w1 = billing.handleStripeWebhook({ id: "app1", slug: "saas" }, Buffer.from(stripeEv), sig1);
  assert.equal(w1.processed, true);
  const wDup = billing.handleStripeWebhook({ id: "app1", slug: "saas" }, Buffer.from(stripeEv), sig1);
  assert.equal(wDup.duplicate, true);

  // Yükseltme sonrası 3. kayıt ve üye daveti artık geçer!
  assert.equal(billing.getOrgBillingStatus("app1", "pub:saas", oid).planCode, "pro");
  assert.ok(appBackend.createRecord("pub:saas", "org_items", { t: "3" }, { ownerId: u1.user.id, orgId: oid }).id);
  assert.equal(appBackend.acceptOrgInvite("pub:saas", u2.user.id, inv.invite.code).membership.role, "member");

  // customer.subscription.deleted -> free düşürme
  const delEv = JSON.stringify({
    id: "evt_stripe_del_1",
    type: "customer.subscription.deleted",
    data: { object: { id: "sub_stripe_1", metadata: { org_id: oid, scope: "pub:saas" } } },
  });
  billing.handleStripeWebhook({ id: "app1", slug: "saas" }, Buffer.from(delEv), signStripe(delEv, "whsec_fake_1234567890"));
  assert.equal(billing.getOrgBillingStatus("app1", "pub:saas", oid).planCode, "free");

  // iyzico webhook -> pro aktivasyonu
  const iyEv = JSON.stringify({ iyziEventId: "iy_evt_1", iyziEventType: "subscription.activated", orgId: oid, scope: "pub:saas", planCode: "pro" });
  const iySig = createHmac("sha256", "iyz_sec_123456").update(iyEv).digest("hex");
  const iw = billing.handleIyzicoWebhook({ id: "app1", slug: "saas" }, Buffer.from(iyEv), iySig);
  assert.equal(iw.processed, true);
  assert.equal(billing.getOrgBillingStatus("app1", "pub:saas", oid).planCode, "pro");
});

test("Denetmen saas-billing-quota abonelik/kota isteğini doğrular", () => {
  const missing = auditArtifactWithSupervisors(`<!doctype html><html><head><title>SaaS</title></head><body><h1>Planlar</h1></body></html>`, {
    kind: "app",
    prompt: "B2B SaaS abonelik planları ve Stripe faturalandırma paneli yap",
  });
  const c1 = missing.supervisors.flatMap((s) => s.checks || []).find((c) => c.id === "saas-billing-quota");
  assert.ok(c1);
  assert.equal(c1.status, "warn");

  const present = auditArtifactWithSupervisors(SAAS_BILLING_HTML, {
    kind: "app",
    prompt: "B2B SaaS abonelik planları ve Stripe faturalandırma paneli yap",
  });
  const c2 = present.supervisors.flatMap((s) => s.checks || []).find((c) => c.id === "saas-billing-quota");
  assert.ok(c2);
  assert.equal(c2.status, "passed");
});

test("Bağımsız Docker paketi: plans gömülü 8 dosya ZIP ve sandbox geçer", async () => {
  const files = buildFullstackProjectFiles(
    { title: "Billing SaaS", slug: "billing-saas", html: SAAS_BILLING_HTML },
    { plans: [{ code: "free", name: "Başlangıç", priceCents: 0, maxMembers: 3, maxRecords: 200 }, { code: "pro", name: "Pro", priceCents: 49900, maxMembers: 15, maxRecords: 5000 }] }
  );
  assert.equal(files.length, 8);
  const serverJs = files.find((f) => f.path === "server.mjs")?.content || "";
  assert.match(serverJs, /APP_PLANS/);
  assert.match(serverJs, /\/_billing\//);

  const zip = buildZipBuffer(files);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-bill-zip-"));
  try {
    const zipPath = path.join(dir, "pkg.zip");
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

test("Gerçek sunucu: /api/apps/:id/billing/plans, /<slug>/_billing/* + 402 -> Stripe webhook -> 201 -> iyzico cancel ve UI sözleşmesi", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-bill-srv-"));
  const port = await getFreePort();
  const base = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, ["--no-warnings", "server/server.mjs"], {
    env: { ...process.env, PORT: String(port), HOST: "127.0.0.1", DB_PATH: path.join(dir, "data.db"), SITE_URL: base, APP_HOST: "apps.test", ALLOW_SELF_SIGNUP: "1", RUNTIME_VERIFY: "0" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let logs = "";
  child.stdout.on("data", (d) => { logs += d; });
  child.stderr.on("data", (d) => { logs += d; });
  t.after(() => { child.kill("SIGTERM"); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} });
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(`${base}/api/health`); if (r.ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }

  const req = async (method, urlPath, { host, headers, body } = {}) => await new Promise((resolve, reject) => {
    const payload = body !== undefined ? (typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body)) : null;
    const r = http.request({
      host: "127.0.0.1", port, path: urlPath, method,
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

  assert.equal((await req("GET", "/api/apps/fake/billing/plans")).status, 401);
  const dev1 = await req("POST", "/api/auth/register", { body: { email: "b1@t.com", password: "StrongPassword123!", name: "B1" } });
  const dev2 = await req("POST", "/api/auth/register", { body: { email: "b2@t.com", password: "StrongPassword123!", name: "B2" } });
  assert.equal(dev1.status, 200, logs);
  const h1 = { Authorization: "Bearer " + dev1.data.token };
  const h2 = { Authorization: "Bearer " + dev2.data.token };

  const app = await req("POST", "/api/apps", { headers: h1, body: { title: "Billing SaaS", html: SAAS_BILLING_HTML, meta: { kind: "app" } } });
  const appId = app.data.app.id;
  await req("POST", `/api/apps/${appId}/publish`, { headers: h1, body: { slug: "billing-saas" } });
  assert.equal((await req("GET", `/api/apps/${appId}/billing/plans`, { headers: h2 })).status, 403);

  // Varsayılan planlar + free maxRecords=2 + webhook sırları
  assert.equal((await req("POST", `/api/apps/${appId}/billing/plans/seed-defaults`, { headers: h1, body: {} })).status, 200);
  await req("PUT", `/api/apps/${appId}/billing/plans`, { headers: h1, body: { code: "free", name: "Free", priceCents: 0, maxMembers: 2, maxRecords: 2, maxFnCallsDay: 50 } });
  const sWh = "whsec_live_e2e_stripe_1122";
  const iWh = "whsec_live_e2e_iyzico_3344";
  await req("PUT", `/api/apps/${appId}/secrets`, { headers: h1, body: { key: "STRIPE_WEBHOOK_SECRET", value: sWh } });
  await req("PUT", `/api/apps/${appId}/secrets`, { headers: h1, body: { key: "IYZICO_WEBHOOK_SECRET", value: iWh } });

  // Yayında kullanıcı + organizasyon
  const plansPub = await req("GET", "/billing-saas/_billing/plans", { host: "apps.test" });
  assert.equal(plansPub.status, 200);
  assert.equal(plansPub.data.plans.length, 3);
  const u1 = await req("POST", "/billing-saas/_auth/register", { host: "apps.test", body: { email: "c1@t.com", password: "Password123", name: "C1" } });
  const orgRes = await req("POST", "/billing-saas/_org", { host: "apps.test", headers: { Authorization: "Bearer " + u1.data.token }, body: { name: "Corp" } });
  const oid = orgRes.data.org.id;

  // Canlıda test ödeme engelli (403)
  assert.equal((await req("POST", "/billing-saas/_billing/checkout", { host: "apps.test", headers: { Authorization: "Bearer " + u1.data.token, "X-GM-Org": oid }, body: { planCode: "pro", provider: "test" } })).status, 403);

  // Free kota: 2 kayıt 201, 3. kayıt 402 QUOTA_EXCEEDED
  assert.equal((await req("POST", "/billing-saas/_api/org_tasks", { host: "apps.test", headers: { Authorization: "Bearer " + u1.data.token, "X-GM-Org": oid }, body: { title: "1" } })).status, 201);
  assert.equal((await req("POST", "/billing-saas/_api/org_tasks", { host: "apps.test", headers: { Authorization: "Bearer " + u1.data.token, "X-GM-Org": oid }, body: { title: "2" } })).status, 201);
  const over = await req("POST", "/billing-saas/_api/org_tasks", { host: "apps.test", headers: { Authorization: "Bearer " + u1.data.token, "X-GM-Org": oid }, body: { title: "3" } });
  assert.equal(over.status, 402);
  assert.equal(over.data.code, "QUOTA_EXCEEDED");

  // İmzalı Stripe webhook -> Pro yükseltme -> 3. kayıt 201
  const stEv = JSON.stringify({ id: "evt_live_1", type: "checkout.session.completed", data: { object: { subscription: "sub_1", payment_status: "paid", metadata: { org_id: oid, scope: "pub:billing-saas", plan_code: "pro" } } } });
  assert.equal((await req("POST", "/billing-saas/_billing/webhook/stripe", { host: "apps.test", body: stEv, headers: { "Stripe-Signature": signStripe(stEv, sWh) } })).status, 200);
  const stAfter = await req("GET", "/billing-saas/_billing/status", { host: "apps.test", headers: { Authorization: "Bearer " + u1.data.token, "X-GM-Org": oid } });
  assert.equal(stAfter.data.planCode, "pro");
  assert.equal((await req("POST", "/billing-saas/_api/org_tasks", { host: "apps.test", headers: { Authorization: "Bearer " + u1.data.token, "X-GM-Org": oid }, body: { title: "3" } })).status, 201);

  // iyzico webhook iptal -> free dönüşü
  const iyEv = JSON.stringify({ iyziEventId: "iy_cancel_1", iyziEventType: "subscription.cancelled", orgId: oid, scope: "pub:billing-saas" });
  const iySig = createHmac("sha256", iWh).update(iyEv).digest("hex");
  assert.equal((await req("POST", "/billing-saas/_billing/webhook/iyzico", { host: "apps.test", body: iyEv, headers: { "X-IYZ-Signature-V3": iySig } })).status, 200);
  assert.equal((await req("GET", "/billing-saas/_billing/status", { host: "apps.test", headers: { Authorization: "Bearer " + u1.data.token, "X-GM-Org": oid } })).data.planCode, "free");

  // Önizleme /api/gmdb/preview/billing/* (allowTestMode: true)
  const pReg = await req("POST", `/api/gmdb/preview/auth/register?scope=${appId}`, { headers: h1, body: { email: "pv@t.com", password: "Password123", name: "PV" } });
  const pOrg = await req("POST", `/api/gmdb/preview/orgs?scope=${appId}`, { headers: { ...h1, "X-GM-App-Token": pReg.data.token }, body: { name: "PrevOrg" } });
  const pChk = await req("POST", `/api/gmdb/preview/billing/checkout?scope=${appId}&appId=${appId}`, {
    headers: { ...h1, "X-GM-App-Token": pReg.data.token, "X-GM-Org": pOrg.data.org.id, "X-GM-App-Id": appId },
    body: { planCode: "pro", provider: "test" },
  });
  assert.equal(pChk.status, 200);
  assert.equal(pChk.data.planCode, "pro");

  // Hosting özeti
  const hosting = await req("GET", `/api/apps/${appId}/hosting`, { headers: h1 });
  assert.equal(hosting.status, 200);
  assert.equal(hosting.data.backend.planCount, 3);
  assert.equal(hosting.data.backend.activeSubscriptionCount, 1);
  assert.equal(hosting.data.backend.hasGitmappBillingScript, true);

  // UI sözleşmesi (gelecek yama sürümlerine esnek regex)
  const pc = fs.readFileSync(new URL("../spectrum/publish-center.js", import.meta.url), "utf8");
  const st = fs.readFileSync(new URL("../spectrum/seven-tools.js", import.meta.url), "utf8");
  const idx = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(pc.includes("pc-billing-plans-card"));
  assert.ok(pc.includes("/billing/plans/seed-defaults"));
  assert.doesNotMatch(pc, /border-left\s*:\s*[2-9]px/i);
  assert.ok(st.includes("window.GitmappBilling=billing"));
  assert.match(idx, /spectrum\/seven-tools\.js\?v=9\.(?:52\.1\d|52\.[2-9]\d|5[3-9]\.\d+|[6-9]\d\.\d+)/);
  assert.match(idx, /spectrum\/publish-center\.js\?v=9\.(?:52\.1\d|52\.[2-9]\d|5[3-9]\.\d+|[6-9]\d\.\d+)/);
});
