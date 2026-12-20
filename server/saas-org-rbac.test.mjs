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
  isOrgCollection,
  validOrgId,
  validOrgRole,
  publishedBackendScript,
  registerAppBackend,
} from "./app-backend.mjs";
import { auditArtifactWithSupervisors } from "./antigravity-agent.mjs";
import { detectBackendIntent } from "./html-context.mjs";
import { appUsesFullstackBackend, buildFullstackProjectFiles, verifyFullstackSandbox } from "./fullstack-bundle.mjs";

const SAAS_HTML = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Ekip CRM SaaS</title></head><body>
<h1>Ekip CRM</h1><form><input aria-label="Anlaşma"><button>Kaydet</button></form>
<script>
const deals = window.GitmappDB.orgCollection("org_deals");
window.GitmappAuth.me().then(async (u) => { if (u) { await window.GitmappOrg.list(); await deals.list(); } });
</script></body></html>`;

class FakeHttpErr extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

function makeBackend() {
  const db = new DatabaseSync(":memory:");
  const need = (ok, code, msg) => { if (!ok) throw new FakeHttpErr(code, msg); };
  const api = registerAppBackend({ db, need, HttpErr: FakeHttpErr, secret: "unit-test-secret-0123456789abcdef" });
  return { db, api };
}

test("GitmappOrg doğrulayıcılar ve publishedBackendScript sözleşmesi", () => {
  assert.equal(isOrgCollection("org_deals"), true);
  assert.equal(isOrgCollection("team_tasks"), true);
  assert.equal(isOrgCollection("public_posts"), false);
  assert.equal(validOrgId("org_abcd1234efgh5678"), true);
  assert.equal(validOrgId("bad_id"), false);
  assert.equal(validOrgRole("owner"), true);
  assert.equal(validOrgRole("admin"), true);
  assert.equal(validOrgRole("member"), true);
  assert.equal(validOrgRole("superadmin"), false);

  const script = publishedBackendScript("/crm");
  assert.match(script, /window\.GitmappOrg=org/);
  assert.match(script, /orgCollection\(name,orgId\)/);
  assert.match(script, /changePassword\(/);
  assert.match(script, /requestPasswordReset\(/);
  assert.match(script, /confirmPasswordReset\(/);
  assert.match(script, /X-GM-Org/);
  assert.equal(appUsesFullstackBackend(SAAS_HTML), true);
  assert.equal(detectBackendIntent("B2B ekip yönetimi SaaS uygulaması, rol bazlı yetki ve davet"), true);
});

test("Organizasyon, davet, RBAC matrisi, son sahip koruması ve Org izolasyonu (birim)", () => {
  const { api } = makeBackend();
  const s = "pub:crm";
  const owner = api.registerAppUser(s, { email: "owner@acme.test", password: "Password123", name: "Sahip" });
  const admin = api.registerAppUser(s, { email: "admin@acme.test", password: "Password123", name: "Yönetici" });
  const member = api.registerAppUser(s, { email: "member@acme.test", password: "Password123", name: "Üye" });
  const outsider = api.registerAppUser(s, { email: "out@beta.test", password: "Password123", name: "Dış" });

  const orgA = api.createOrg(s, owner.user.id, { name: "Acme Teknoloji" });
  const orgB = api.createOrg(s, outsider.user.id, { name: "Beta Şirketi" });
  assert.equal(api.countOrgs(s), 2);
  const oidA = orgA.org.id;
  const oidB = orgB.org.id;

  // Sahip admin ve member davet eder; doğrudan owner daveti reddedilir
  assert.throws(() => api.createOrgInvite(s, oidA, owner.user.id, { role: "owner" }), (e) => e.code === 400);
  const invAdmin = api.createOrgInvite(s, oidA, owner.user.id, { email: "admin@acme.test", role: "admin" });
  const invMember = api.createOrgInvite(s, oidA, owner.user.id, { email: "member@acme.test", role: "member" });
  const invRevoke = api.createOrgInvite(s, oidA, owner.user.id, { role: "member" });

  // E-posta uyuşmazlığı reddedilir (403)
  assert.throws(() => api.acceptOrgInvite(s, outsider.user.id, invAdmin.invite.code), (e) => e.code === 403);
  // İptal edilen davet reddedilir (404)
  assert.equal(api.revokeOrgInvite(s, oidA, owner.user.id, invRevoke.invite.code).deleted, true);
  assert.throws(() => api.acceptOrgInvite(s, outsider.user.id, invRevoke.invite.code), (e) => e.code === 404);

  // Kabul ve tek kullanımlık kontrolü
  assert.equal(api.acceptOrgInvite(s, admin.user.id, invAdmin.invite.code).membership.role, "admin");
  assert.throws(() => api.acceptOrgInvite(s, outsider.user.id, invAdmin.invite.code), (e) => e.code === 410);
  assert.equal(api.acceptOrgInvite(s, member.user.id, invMember.invite.code).membership.role, "member");
  assert.equal(api.listOrgMembers(s, oidA, owner.user.id).length, 3);

  // Admin yeni member davet edebilir ama owner'ı düşüremez / çıkaramaz
  assert.throws(() => api.updateOrgMemberRole(s, oidA, admin.user.id, owner.user.id, "member"), (e) => e.code === 403);
  assert.throws(() => api.removeOrgMember(s, oidA, admin.user.id, owner.user.id), (e) => e.code === 403);
  // Member davet oluşturamaz veya üye çıkaramaz
  assert.throws(() => api.createOrgInvite(s, oidA, member.user.id, { role: "member" }), (e) => e.code === 403);
  assert.throws(() => api.removeOrgMember(s, oidA, member.user.id, admin.user.id), (e) => e.code === 403);
  // Son sahip kendi rolünü düşüremez veya çıkamaz
  assert.throws(() => api.updateOrgMemberRole(s, oidA, owner.user.id, owner.user.id, "admin"), (e) => e.code === 409);
  assert.throws(() => api.removeOrgMember(s, oidA, owner.user.id, owner.user.id), (e) => e.code === 409);

  // Org veri izolasyonu ve RBAC yazma yetkisi
  const ownerDeal = api.createRecord(s, "org_deals", { title: "Acme Ana Sözleşme" }, { ownerId: owner.user.id, orgId: oidA });
  const memberDeal = api.createRecord(s, "org_deals", { title: "Üye Teklifi" }, { ownerId: member.user.id, orgId: oidA });

  // Org A içindeki üye her iki kaydı görür ama yalnız kendi kaydını güncelleyebilir/silebilir
  assert.equal(api.listRecords(s, "org_deals", { ownerId: member.user.id, orgId: oidA }).total, 2);
  assert.throws(() => api.updateRecord(s, "org_deals", ownerDeal.id, { title: "hack" }, { ownerId: member.user.id, orgId: oidA }), (e) => e.code === 403);
  assert.throws(() => api.deleteRecord(s, "org_deals", ownerDeal.id, { ownerId: member.user.id, orgId: oidA }), (e) => e.code === 403);
  assert.equal(api.updateRecord(s, "org_deals", memberDeal.id, { title: "Güncellendi" }, { ownerId: member.user.id, orgId: oidA }).title, "Güncellendi");

  // Admin tüm org kayıtlarını düzenleyebilir
  assert.equal(api.updateRecord(s, "org_deals", ownerDeal.id, { title: "Admin Güncelledi" }, { ownerId: admin.user.id, orgId: oidA }).title, "Admin Güncelledi");

  // Org B kullanıcısı Org A'ya erişemez (403), Org B'de 0 kayıt görür ve kayıt spoofing yapamaz
  assert.throws(() => api.listRecords(s, "org_deals", { ownerId: outsider.user.id, orgId: oidA }), (e) => e.code === 403);
  assert.equal(api.listRecords(s, "org_deals", { ownerId: outsider.user.id, orgId: oidB }).total, 0);
  const bRec = api.createRecord(s, "org_deals", { title: "Beta", orgId: oidA }, { ownerId: outsider.user.id, orgId: oidB });
  assert.equal(bRec.orgId, oidB);
});

test("Şifre değiştirme ve SHA-256 tek kullanımlık şifre sıfırlama (birim)", () => {
  const { api } = makeBackend();
  const s = "pub:crm";
  const u = api.registerAppUser(s, { email: "reset@acme.test", password: "OldPassword1", name: "Reset" });

  // Yanlış mevcut şifre 401
  assert.throws(() => api.changeAppUserPassword(s, u.user.id, { currentPassword: "Wrong", newPassword: "NewPassword2" }), (e) => e.code === 401);
  // Başarılı değişiklik eski token'ı iptal eder
  const ch = api.changeAppUserPassword(s, u.user.id, { currentPassword: "OldPassword1", newPassword: "NewPassword2" });
  assert.equal(api.getAppUserByToken(s, u.token), null);
  assert.equal(api.getAppUserByToken(s, ch.token).id, u.user.id);

  // Public mod kod sızdırmaz; preview mod previewCode döndürür
  const pubReq = api.requestAppPasswordReset(s, { email: "reset@acme.test" }, { exposeCode: false });
  assert.equal(pubReq.ok, true);
  assert.equal(pubReq.previewCode, undefined);
  const unknownReq = api.requestAppPasswordReset(s, { email: "yok@acme.test" }, { exposeCode: true });
  assert.equal(unknownReq.ok, true);
  assert.equal(unknownReq.previewCode, undefined);

  const prevReq = api.requestAppPasswordReset(s, { email: "reset@acme.test" }, { exposeCode: true });
  assert.match(prevReq.previewCode, /^[A-F0-9]{8}$/);
  const conf = api.confirmAppPasswordReset(s, { email: "reset@acme.test", code: prevReq.previewCode, newPassword: "FinalPassword3" });
  assert.equal(conf.ok, true);
  // Eski oturum iptal edildi ve aynı kod tekrar kullanılamaz
  assert.equal(api.getAppUserByToken(s, ch.token), null);
  assert.throws(() => api.confirmAppPasswordReset(s, { email: "reset@acme.test", code: prevReq.previewCode, newPassword: "OtherPassword4" }), (e) => e.code === 400);
  // Yeni şifreyle giriş çalışır
  assert.equal(api.loginAppUser(s, { email: "reset@acme.test", password: "FinalPassword3" }).user.id, u.user.id);
});

test("Denetmen SaaS/org isteklerinde saas-org-rbac kontrolü uygular ve orgCollection yanlış pozitif vermez", () => {
  const missingOrg = `<!doctype html><html><head><title>CRM</title></head><body><h1>CRM</h1><script>window.GitmappAuth.me();window.GitmappDB.collection("deals");</script></body></html>`;
  const missAudit = auditArtifactWithSupervisors(missingOrg, {
    kind: "app",
    prompt: "B2B SaaS ekip CRM uygulaması yap: organizasyon oluşturma, davet ve rol bazlı yetki olsun",
  });
  const archMiss = missAudit.supervisors.find((s) => s.id === "architecture").checks;
  assert.equal(archMiss.find((c) => c.id === "saas-org-rbac").status, "warn");

  const okAudit = auditArtifactWithSupervisors(SAAS_HTML, {
    kind: "app",
    prompt: "B2B SaaS ekip CRM uygulaması yap: organizasyon oluşturma, davet ve rol bazlı yetki olsun",
  });
  const archOk = okAudit.supervisors.find((s) => s.id === "architecture").checks;
  assert.equal(archOk.find((c) => c.id === "end-user-auth").status, "passed");
  assert.equal(archOk.find((c) => c.id === "saas-org-rbac").status, "passed");
});

test("bağımsız full-stack Docker sandbox SaaS Org/RBAC/davet/şifre-sıfırlama testini geçirir", async () => {
  const files = buildFullstackProjectFiles({ title: "Ekip CRM SaaS", slug: "ekip-crm-saas", html: SAAS_HTML });
  const res = await verifyFullstackSandbox(files, { timeoutMs: 25000 });
  assert.equal(res.ok, true, res.output);
  assert.ok(res.passed >= 1);
  assert.equal(res.failed, 0);
});

test("gerçek sunucu: yayındaki /<slug>/_org/* + /_auth/reset-request güvenliği ve önizleme /api/gmdb/preview/orgs/*", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-saas-srv-"));
  const port = await new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => resolve(p)); });
    s.on("error", reject);
  });
  const child = spawn(process.execPath, [new URL("./server.mjs", import.meta.url).pathname], {
    env: {
      ...process.env,
      PORT: String(port),
      DB_PATH: path.join(dir, "saas.sqlite"),
      HOST: "127.0.0.1",
      SITE_URL: "http://127.0.0.1",
      APP_HOST: "apps.test",
      SECRET: "saas-secret-key-0123456789abcdef0123456789",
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
    const on = (d) => { out += d.toString(); if (out.includes(":" + port) || /dinliyor|hazır|listening/i.test(out)) { clearTimeout(timer); resolve(); } };
    child.stdout.on("data", on); child.stderr.on("data", on);
    child.on("exit", (c) => { clearTimeout(timer); reject(new Error("Sunucu çıktı " + c + ": " + out)); });
  });

  const httpReq = (m, p, { host, headers = {}, body } = {}) => new Promise((resolve, reject) => {
    const data = body !== undefined ? JSON.stringify(body) : "";
    const r = http.request({
      hostname: "127.0.0.1",
      port,
      path: p,
      method: m,
      headers: {
        ...(host ? { Host: host } : {}),
        ...(body !== undefined ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(data) } : {}),
        ...headers,
      },
    }, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => {
        const txt = Buffer.concat(chunks).toString("utf8");
        let parsed = txt; try { parsed = JSON.parse(txt); } catch {}
        resolve({ status: res.statusCode, data: parsed });
      });
    });
    r.on("error", reject);
    if (body !== undefined) r.write(data);
    r.end();
  });

  // Platform kullanıcısı -> uygulama oluştur ve yayınla
  const dev = await httpReq("POST", "/api/auth/register", { body: { email: "dev@saas.test", password: "Password123!", name: "Dev" } });
  const devHdr = { Authorization: "Bearer " + dev.data.token };
  const app = await httpReq("POST", "/api/apps", { headers: devHdr, body: { title: "Ekip CRM", html: SAAS_HTML, meta: { kind: "app" } } });
  const pub = await httpReq("POST", `/api/apps/${app.data.app.id}/publish`, { headers: devHdr, body: { slug: "ekip-crm" } });
  assert.equal(pub.status, 200);

  // Yayındaki /ekip-crm/_auth + /_org + /_api/org_deals akışı
  const pubReg1 = await httpReq("POST", "/ekip-crm/_auth/register", { host: "apps.test", body: { email: "o@acme.test", password: "Password123", name: "Owner" } });
  const pubReg2 = await httpReq("POST", "/ekip-crm/_auth/register", { host: "apps.test", body: { email: "m@acme.test", password: "Password123", name: "Member" } });
  assert.equal(pubReg1.status, 201);
  assert.equal(pubReg2.status, 201);

  const pubOrg = await httpReq("POST", "/ekip-crm/_org", { host: "apps.test", headers: { Authorization: "Bearer " + pubReg1.data.token }, body: { name: "Acme Canlı" } });
  assert.equal(pubOrg.status, 201);
  const oid = pubOrg.data.org.id;

  const inv = await httpReq("POST", `/ekip-crm/_org/${oid}/invites`, { host: "apps.test", headers: { Authorization: "Bearer " + pubReg1.data.token }, body: { email: "m@acme.test", role: "member" } });
  assert.equal(inv.status, 201);
  assert.equal((await httpReq("POST", "/ekip-crm/_org/accept", { host: "apps.test", headers: { Authorization: "Bearer " + pubReg2.data.token }, body: { code: inv.data.invite.code } })).status, 200);

  const d1 = await httpReq("POST", "/ekip-crm/_api/org_deals", { host: "apps.test", headers: { Authorization: "Bearer " + pubReg1.data.token, "X-GM-Org": oid }, body: { title: "B2B Deal" } });
  assert.equal(d1.status, 201);
  assert.equal((await httpReq("DELETE", `/ekip-crm/_api/org_deals/${d1.data.item.id}`, { host: "apps.test", headers: { Authorization: "Bearer " + pubReg2.data.token, "X-GM-Org": oid } })).status, 403);

  // Canlı kamuya açık reset-request ASLA previewCode döndürmez
  const liveReset = await httpReq("POST", "/ekip-crm/_auth/reset-request", { host: "apps.test", body: { email: "o@acme.test" } });
  assert.equal(liveReset.status, 200);
  assert.equal(liveReset.data.previewCode, undefined);

  // Önizleme tarafında /api/gmdb/preview/orgs + reset-request previewCode + confirm
  const pReg = await httpReq("POST", "/api/gmdb/preview/auth/register?scope=s1", { headers: devHdr, body: { email: "p@acme.test", password: "Password123", name: "Prev" } });
  assert.equal(pReg.status, 200);
  const pOrg = await httpReq("POST", "/api/gmdb/preview/orgs?scope=s1", { headers: { ...devHdr, "X-GM-App-Token": pReg.data.token }, body: { name: "Prev Ekip" } });
  assert.equal(pOrg.status, 200);
  const pReset = await httpReq("POST", "/api/gmdb/preview/auth/reset-request?scope=s1", { headers: devHdr, body: { email: "p@acme.test" } });
  assert.equal(pReset.status, 200);
  assert.match(pReset.data.previewCode, /^[A-F0-9]{8}$/);
  const pConf = await httpReq("POST", "/api/gmdb/preview/auth/reset-confirm?scope=s1", { headers: devHdr, body: { email: "p@acme.test", code: pReset.data.previewCode, newPassword: "UpdatedPassword9" } });
  assert.equal(pConf.status, 200);

  // Hosting özeti gitmappOrgCount & hasGitmappOrgScript içerir
  const hosting = await httpReq("GET", `/api/apps/${app.data.app.id}/hosting`, { headers: devHdr });
  assert.equal(hosting.status, 200);
  assert.equal(hosting.data.backend.gitmappOrgCount, 1);
  assert.equal(hosting.data.backend.hasGitmappOrgScript, true);

  // Ön yüz sözleşme kontrolü
  const st = fs.readFileSync(new URL("../spectrum/seven-tools.js", import.meta.url), "utf8");
  const idx = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(st, /window\.GitmappOrg=org/);
  assert.match(st, /orgCollection:function/);
  assert.match(st, /authResetConfirm/);
  assert.match(idx, /spectrum\/seven-tools\.js\?v=9\.(?:52\.[7-9]|52\.\d{2,}|5[3-9]\.\d+|[6-9]\d\.\d+)/);
});
