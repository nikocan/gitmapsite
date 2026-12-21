import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  registerServerConnect, generateSshKeyPair, installCommandFor, readInstallLine, cleanHost, CONNECT_STEPS
} from "./server-connect.mjs";

const SCRIPT = path.join(os.tmpdir(), "gm-test-setup.sh");
fs.writeFileSync(SCRIPT, "#!/usr/bin/env bash\necho kurulum\n");

function harness({ runSsh, fetchImpl, hostingerToken = "", keyWaitTries = 3, allowLocal = true } = {}) {
  const db = new DatabaseSync(":memory:");
  const routes = [];
  const route = (m, p, fn) => routes.push({ m, p, fn });
  class HttpErr extends Error { constructor(code, msg) { super(msg); this.code = code; } }
  const need = (c, code, msg) => { if (!c) throw new HttpErr(code, msg); };
  const saved = [];
  registerServerConnect({
    db, route, need,
    encKey: (s) => "ENC:" + Buffer.from(s).toString("base64"),
    decKey: (s) => Buffer.from(String(s).slice(4), "base64").toString(),
    readKey: (uid, p) => (p === "hostinger" && hostingerToken ? { key: hostingerToken } : null),
    saveAgentConfig: (uid, appId, cfg) => { saved.push({ uid, appId, ...cfg }); return { vpsIp: cfg.vpsIp, secretSet: true }; },
    scriptPath: SCRIPT,
    hostingerBase: "https://hapi.test",
    fetchImpl,
    runSsh,
    allowLocal,
    sleep: async () => {},
    keyWaitTries
  });
  const call = async (m, p, { user, body } = {}) => {
    const r = routes.find((x) => x.m === m && x.p === p);
    assert.ok(r, "rota yok: " + m + " " + p);
    return r.fn({ user, body: body || {}, url: new URL("http://x" + p) });
  };
  return { db, call, saved };
}

const U = { id: "u1" };
const healthFetch = async (url) => {
  if (String(url).endsWith("/health")) return new Response(JSON.stringify({ ok: true, service: "gitmapp-agent", version: 2, detect: ["node", "python"] }), { status: 200 });
  return new Response("{}", { status: 404 });
};

function fakeSsh({ uid = "0", os: osName = "ubuntu 24.04", failProbe = 0, installCode = 0, secret = "a".repeat(64) } = {}) {
  const calls = [];
  let probes = 0;
  const fn = async (o) => {
    calls.push(o);
    if (o.command.startsWith("echo GM_OK")) {
      probes++;
      if (probes <= failProbe) return { code: 255, stderr: "Permission denied (publickey).", knownHosts: o.knownHosts };
      for (const l of ["GM_OK", uid, osName]) o.onLine(l);
      return { code: 0, knownHosts: "host ssh-ed25519 AAAA" };
    }
    for (const l of ["\x1b[1;36m==> 1/6 Temel paketler\x1b[0m", "==> 6/6 servis", `  Webhook Secret  : ${secret}`]) o.onLine(l);
    return { code: installCode, knownHosts: o.knownHosts, stderr: installCode ? "sudo: a password is required" : "" };
  };
  fn.calls = calls;
  return fn;
}

test("SSH anahtarı OpenSSH biçiminde ve parmak izi tutarlı", () => {
  const k = generateSshKeyPair("gitmapp-u1");
  assert.match(k.publicKey, /^ssh-rsa AAAAB3NzaC1yc2E[A-Za-z0-9+/=]+ gitmapp-u1$/);
  assert.match(k.privateKey, /BEGIN RSA PRIVATE KEY/);
  const blob = Buffer.from(k.publicKey.split(" ")[1], "base64");
  assert.equal(k.fingerprint, "SHA256:" + crypto.createHash("sha256").update(blob).digest("base64").replace(/=+$/, ""));
  // Açık anahtarın gerçekten özel anahtara ait olduğunu doğrula
  const pub = crypto.createPublicKey(k.privateKey).export({ format: "jwk" });
  assert.ok(blob.includes(Buffer.from(pub.n, "base64url")));
});

test("kurulum satırı sırrı gizler ve ilerlemeyi okur", () => {
  const r = readInstallLine("\x1b[1;36m==> 3/6 Caddy\x1b[0m");
  assert.equal(r.pct, 50);
  const s = readInstallLine("  Webhook Secret  : deadbeefcafe1234");
  assert.equal(s.secret, "deadbeefcafe1234");
  assert.doesNotMatch(s.line, /deadbeef/);
  assert.match(installCommandFor("ssh-rsa AAA x"), /authorized_keys/);
  assert.equal(cleanHost("root@1.2.3.4"), "1.2.3.4");
  assert.equal(cleanHost("bad host;rm"), "");
  assert.equal(CONNECT_STEPS.length, 6);
});

test("girişsiz istekler 401, onaysız kurulum 428", async () => {
  const h = harness({ runSsh: fakeSsh(), fetchImpl: healthFetch });
  await assert.rejects(h.call("GET", "/api/server-connect/key"), (e) => e.code === 401);
  await assert.rejects(h.call("POST", "/api/server-connect/run", {}), (e) => e.code === 401);
  await assert.rejects(h.call("POST", "/api/server-connect/run", { user: U, body: { host: "1.2.3.4" } }), (e) => e.code === 428);
});

test("anahtar kalıcı, yenileme onay ister", async () => {
  const h = harness({ runSsh: fakeSsh(), fetchImpl: healthFetch });
  const a = await h.call("GET", "/api/server-connect/key", { user: U });
  const b = await h.call("GET", "/api/server-connect/key", { user: U });
  assert.equal(a.publicKey, b.publicKey);
  assert.equal(JSON.stringify(a).includes("PRIVATE"), false);
  await assert.rejects(h.call("POST", "/api/server-connect/key/rotate", { user: U, body: {} }), (e) => e.code === 428);
  const c = await h.call("POST", "/api/server-connect/key/rotate", { user: U, body: { confirm: true } });
  assert.notEqual(c.publicKey, a.publicKey);
});

test("SSH yolu: bağlanır, kurar, ajanı doğrular ve yayın ayarına kaydeder", async () => {
  const ssh = fakeSsh();
  const h = harness({ runSsh: ssh, fetchImpl: healthFetch });
  const r = await h.call("POST", "/api/server-connect/run", { user: U, body: { confirm: true, host: "203.0.113.10", stream: false } });
  assert.equal(r.type, "done");
  assert.equal(r.agentUrl, "http://203.0.113.10:9090/deploy");
  assert.deepEqual(r.steps.filter((s) => s.status === "done").map((s) => s.step), [1, 2, 3, 4, 5, 6]);
  assert.equal(h.saved[0].webhookSecret, "a".repeat(64));
  assert.equal(ssh.calls[1].command, "bash -s");
  assert.match(ssh.calls[1].stdin, /^export GITMAPP_WEBHOOK_SECRET='[0-9a-f]{64}'/);
  // sunucu kimliği kaydedildi, özel anahtar günlükte yok
  const kh = h.db.prepare("SELECT lines FROM server_known_hosts").get();
  assert.match(kh.lines, /ssh-ed25519/);
  assert.equal(JSON.stringify(r).includes("PRIVATE KEY"), false);
  assert.equal(JSON.stringify(r).includes("a".repeat(64)), false);
  const runs = await h.call("GET", "/api/server-connect/runs", { user: U });
  assert.equal(runs.runs[0].status, "done");
});

test("root olmayan kullanıcı sudo ile kurar; şifreli sudo anlaşılır hata verir", async () => {
  const ok = fakeSsh({ uid: "1000" });
  const h = harness({ runSsh: ok, fetchImpl: healthFetch });
  await h.call("POST", "/api/server-connect/run", { user: U, body: { confirm: true, host: "203.0.113.10", username: "deploy", stream: false } });
  assert.equal(ok.calls[1].command, "sudo -n bash -s");
  const bad = harness({ runSsh: fakeSsh({ uid: "1000", installCode: 1 }), fetchImpl: healthFetch });
  await assert.rejects(
    bad.call("POST", "/api/server-connect/run", { user: U, body: { confirm: true, host: "203.0.113.10", username: "deploy", stream: false } }),
    /şifresiz sudo/
  );
});

test("anahtar eklenmemişse anlaşılır hata ve kayıt", async () => {
  const h = harness({ runSsh: fakeSsh({ failProbe: 9 }), fetchImpl: healthFetch });
  await assert.rejects(
    h.call("POST", "/api/server-connect/run", { user: U, body: { confirm: true, host: "203.0.113.10", stream: false } }),
    /anahtar/
  );
  const run = h.db.prepare("SELECT status FROM server_connect_runs").get();
  assert.equal(run.status, "error");
});

test("geçersiz port, kullanıcı ve Debian dışı sistem reddedilir", async () => {
  const h = harness({ runSsh: fakeSsh({ os: "centos 9" }), fetchImpl: healthFetch });
  await assert.rejects(h.call("POST", "/api/server-connect/run", { user: U, body: { confirm: true, host: "1.2.3.4", port: 80 } }), (e) => e.code === 400);
  await assert.rejects(h.call("POST", "/api/server-connect/run", { user: U, body: { confirm: true, host: "1.2.3.4", username: "Root;x" } }), (e) => e.code === 400);
  await assert.rejects(h.call("POST", "/api/server-connect/run", { user: U, body: { confirm: true, host: "203.0.113.10", stream: false } }), /Ubuntu\/Debian/);
});

test("Hostinger yolu: VPS listelenir, anahtar eklenir, bağlantı beklenir", async () => {
  const hits = [];
  const fetchImpl = async (url, opt = {}) => {
    const u = String(url);
    hits.push((opt.method || "GET") + " " + u.replace("https://hapi.test", ""));
    if (u.endsWith("/health")) return healthFetch(u);
    if (u.endsWith("/api/vps/v1/virtual-machines")) return Response.json([{ id: 77, hostname: "srv77", state: "running", ipv4: [{ address: "203.0.113.77" }] }]);
    if (u.endsWith("/api/vps/v1/virtual-machines/77")) return Response.json({ id: 77, ipv4: [{ address: "203.0.113.77" }] });
    if (u.endsWith("/api/vps/v1/public-keys") && opt.method === "POST") return Response.json({ id: 501 });
    if (u.includes("/public-keys/attach/77")) { assert.deepEqual(JSON.parse(opt.body), { ids: [501] }); return Response.json({ ok: true }); }
    return new Response("{}", { status: 404 });
  };
  const ssh = fakeSsh({ failProbe: 1 });
  const h = harness({ runSsh: ssh, fetchImpl, hostingerToken: "tok" });
  const vms = await h.call("GET", "/api/server-connect/hostinger/vms", { user: U });
  assert.equal(vms.vms[0].ip, "203.0.113.77");
  const r = await h.call("POST", "/api/server-connect/run", { user: U, body: { confirm: true, method: "hostinger", vmId: 77, stream: false } });
  assert.equal(r.host, "203.0.113.77");
  assert.ok(hits.includes("POST /api/vps/v1/public-keys/attach/77"));
  assert.equal(ssh.calls.filter((c) => c.command.startsWith("echo GM_OK")).length, 2, "anahtar işlenene kadar tekrar denenir");
});

test("Hostinger anahtarı yoksa VPS listesi bağlı değil der", async () => {
  const h = harness({ runSsh: fakeSsh(), fetchImpl: healthFetch });
  const r = await h.call("GET", "/api/server-connect/hostinger/vms", { user: U });
  assert.equal(r.connected, false);
});

test("ajan yanıt vermezse güvenlik duvarı uyarısı", async () => {
  const h = harness({ runSsh: fakeSsh(), fetchImpl: async () => new Response("no", { status: 502 }) });
  await assert.rejects(h.call("POST", "/api/server-connect/run", { user: U, body: { confirm: true, host: "203.0.113.10", stream: false } }), /9090/);
});

test("özel ağ adreslerine bağlanılmaz (SSRF)", async () => {
  const h = harness({ runSsh: fakeSsh(), fetchImpl: healthFetch, allowLocal: false });
  for (const host of ["10.0.0.5", "127.0.0.1", "localhost"]) {
    await assert.rejects(h.call("POST", "/api/server-connect/run", { user: U, body: { confirm: true, host, stream: false } }), (e) => e.code === 400);
  }
});
