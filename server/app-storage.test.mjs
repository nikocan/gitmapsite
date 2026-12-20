import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { publishedBackendScript, registerAppBackend } from "./app-backend.mjs";
import {
  ALLOWED_STORAGE_MIMES,
  MAX_FILE_BYTES,
  createDownloadToken,
  registerAppStorage,
  sanitizeFilename,
  verifyDownloadToken,
  verifyMagicBytes,
} from "./app-storage.mjs";

const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
);
const PDF_MIN = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\n%%EOF\n", "utf8");

test("Doğrulayıcılar: MIME allowlist, magic-byte, SVG/HTML engeli, imzalı URL ve GitmappStorage sözleşmesi", () => {
  assert.ok(ALLOWED_STORAGE_MIMES.includes("image/png"));
  assert.ok(ALLOWED_STORAGE_MIMES.includes("application/pdf"));
  assert.equal(ALLOWED_STORAGE_MIMES.includes("image/svg+xml"), false);
  assert.equal(ALLOWED_STORAGE_MIMES.includes("text/html"), false);

  assert.equal(sanitizeFilename("../../gizli/rapor<1>.pdf"), "rapor_1_.pdf");
  assert.equal(sanitizeFilename(""), "dosya.bin");

  assert.equal(verifyMagicBytes("image/png", PNG_1X1), true);
  assert.equal(verifyMagicBytes("image/png", Buffer.from("<svg/>")), false);
  assert.equal(verifyMagicBytes("application/pdf", PDF_MIN), true);
  assert.equal(verifyMagicBytes("text/plain", Buffer.from("merhaba")), true);
  assert.equal(verifyMagicBytes("text/plain", Buffer.from("<script>alert(1)</script>")), false);
  assert.equal(verifyMagicBytes("application/json", Buffer.from('{"ok":true}')), true);
  assert.equal(verifyMagicBytes("application/json", Buffer.from("{bozuk")), false);
  assert.equal(verifyMagicBytes("image/svg+xml", Buffer.from("<svg/>")), false);

  const tok = createDownloadToken({ fileId: "fil_1234567890ab", scope: "pub:demo", exp: Date.now() + 60000 }, "sec-1");
  assert.equal(verifyDownloadToken(tok, { fileId: "fil_1234567890ab", scope: "pub:demo" }, "sec-1"), true);
  assert.equal(verifyDownloadToken(tok, { fileId: "fil_1234567890ab", scope: "pub:other" }, "sec-1"), false);
  assert.equal(verifyDownloadToken(tok, { fileId: "fil_1234567890ab", scope: "pub:demo" }, "sec-2"), false);
  const expired = createDownloadToken({ fileId: "fil_1234567890ab", scope: "pub:demo", exp: Date.now() - 1000 }, "sec-1");
  assert.equal(verifyDownloadToken(expired, { fileId: "fil_1234567890ab", scope: "pub:demo" }, "sec-1"), false);

  const shim = publishedBackendScript("");
  assert.match(shim, /window\.GitmappStorage=storage/);
  assert.match(shim, /\/_files/);
});

test("registerAppStorage: yükleme, boyut/MIME engeli, izolasyon, listeleme ve silme (birim)", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-stor-unit-"));
  const db = new DatabaseSync(":memory:");
  t.after(() => {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const storage = registerAppStorage({ db, secret: "unit-stor-secret", storageDir: dir });

  assert.throws(() => storage.uploadFile({
    appId: "app1", scope: "pub:demo", ownerId: "u1", filename: "bad.svg",
    mimeType: "image/svg+xml", buffer: Buffer.from("<svg/>"), visibility: "private",
  }), (e) => e.status === 400);

  assert.throws(() => storage.uploadFile({
    appId: "app1", scope: "pub:demo", ownerId: "u1", filename: "fake.png",
    mimeType: "image/png", buffer: Buffer.from("not-a-png"), visibility: "private",
  }), (e) => e.status === 400);

  assert.throws(() => storage.uploadFile({
    appId: "app1", scope: "pub:demo", ownerId: "u1", filename: "big.bin",
    mimeType: "text/plain", buffer: Buffer.alloc(MAX_FILE_BYTES + 1, "a"), visibility: "private",
  }), (e) => e.status === 413);

  const pubF = storage.uploadFile({
    appId: "app1", scope: "pub:demo", ownerId: "u1", filename: "logo.png",
    mimeType: "image/png", buffer: PNG_1X1, visibility: "public",
  });
  const privF = storage.uploadFile({
    appId: "app1", scope: "pub:demo", ownerId: "u1", filename: "sozlesme.pdf",
    mimeType: "application/pdf", buffer: PDF_MIN, visibility: "private",
  });
  const orgF = storage.uploadFile({
    appId: "app1", scope: "pub:demo", ownerId: "u1", orgId: "org_a", filename: "ekip.png",
    mimeType: "image/png", buffer: PNG_1X1, visibility: "org",
  });

  assert.equal(storage.countFiles("app1"), 3);
  assert.equal(storage.listFiles({ appId: "app1", scope: "pub:demo" }).length, 1); // yalnız public
  assert.equal(storage.listFiles({ appId: "app1", scope: "pub:demo", ownerId: "u1" }).length, 2); // public + own private
  assert.equal(storage.listFiles({ appId: "app1", scope: "pub:demo", orgId: "org_a" }).length, 1);
  assert.ok(privF.signedUrl && privF.signedUrl.includes("sig="));

  // Başka kullanıcı özel dosyayı silemez; üye başkasının org dosyasını silemez; admin silebilir
  assert.throws(() => storage.deleteFile({ appId: "app1", scope: "pub:demo", fileId: privF.id, actorUserId: "u2" }), (e) => e.status === 403);
  assert.throws(() => storage.deleteFile({ appId: "app1", scope: "pub:demo", fileId: orgF.id, actorUserId: "u2", actorOrgRole: "member" }), (e) => e.status === 403);
  assert.equal(storage.deleteFile({ appId: "app1", scope: "pub:demo", fileId: orgF.id, actorUserId: "u2", actorOrgRole: "admin" }).deleted, true);
  assert.equal(storage.deleteFile({ appId: "app1", scope: "pub:demo", fileId: pubF.id, isAppOwner: true }).deleted, true);
  assert.equal(storage.countFiles("app1"), 1);
});

test("Gerçek sunucu: /<slug>/_files/* izolasyon, imzalı URL, SVG engeli, sahip silme ve UI sözleşmesi", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-stor-http-"));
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
        const buf = Buffer.concat(ch);
        const ct = String(res.headers["content-type"] || "");
        if (ct.includes("application/json")) {
          let data = {};
          try { data = JSON.parse(buf.toString("utf8")); } catch {}
          resolve({ status: res.statusCode, headers: { get: (k) => res.headers[k.toLowerCase()] || "" }, data });
        } else {
          resolve({ status: res.statusCode, headers: { get: (k) => res.headers[k.toLowerCase()] || "" }, data: buf });
        }
      });
    });
    r.on("error", reject);
    if (payload !== null) r.write(payload);
    r.end();
  });

  const owner = await req("POST", "/api/auth/register", { body: { email: "stor-owner@example.test", password: "Password123!", name: "Sahip" } });
  assert.equal(owner.status, 200);
  const oTok = owner.data.token;

  const created = await req("POST", "/api/apps", {
    tok: oTok,
    body: {
      title: "Dosya SaaS",
      html: "<!doctype html><html lang='tr'><head><title>Dosya</title></head><body><script>window.GitmappStorage&&window.GitmappStorage.list()</script></body></html>",
      meta: { kind: "app" },
    },
  });
  const appId = created.data.id || created.data.app?.id;
  const pub = await req("POST", `/api/apps/${appId}/publish`, { tok: oTok, body: { slug: "dosya-saas" } });
  assert.equal(pub.status, 200);

  const u1 = await req("POST", "/dosya-saas/_auth/register", { host: "apps.test", body: { email: "a@t.com", password: "Password123", name: "A" } });
  const u2 = await req("POST", "/dosya-saas/_auth/register", { host: "apps.test", body: { email: "b@t.com", password: "Password123", name: "B" } });
  assert.equal(u1.status, 201);
  assert.equal(u2.status, 201);

  const orgA = await req("POST", "/dosya-saas/_org", { host: "apps.test", tok: u1.data.token, body: { name: "Acme" } });
  const oid = orgA.data.org.id;

  // SVG engellenir
  const svg = await req("POST", "/dosya-saas/_files", {
    host: "apps.test", tok: u1.data.token, orgId: oid,
    body: { filename: "xss.svg", mimeType: "image/svg+xml", dataBase64: Buffer.from("<svg onload=alert(1)/>").toString("base64"), visibility: "org" },
  });
  assert.equal(svg.status, 400);

  // Geçerli PNG org dosyası
  const up = await req("POST", "/dosya-saas/_files", {
    host: "apps.test", tok: u1.data.token, orgId: oid,
    body: { filename: "logo.png", mimeType: "image/png", dataBase64: PNG_1X1.toString("base64"), visibility: "org" },
  });
  assert.equal(up.status, 201);
  const fid = up.data.file.id;

  // Başka org kullanıcısı 403 alır
  assert.equal((await req("GET", `/dosya-saas/_files/${fid}`, { host: "apps.test", tok: u2.data.token })).status, 403);
  // Sahip okuyabilir ve güvenlik başlıkları mevcuttur
  const dl = await req("GET", `/dosya-saas/_files/${fid}`, { host: "apps.test", tok: u1.data.token });
  assert.equal(dl.status, 200);
  assert.equal(dl.headers.get("x-content-type-options"), "nosniff");
  assert.match(String(dl.headers.get("content-security-policy") || ""), /sandbox/);

  // İmzalı URL girişsiz çalışır
  const su = await req("GET", `/dosya-saas/_files/${fid}/url`, { host: "apps.test", tok: u1.data.token });
  assert.equal(su.status, 200);
  const sigDl = await req("GET", "/dosya-saas" + su.data.url, { host: "apps.test" });
  assert.equal(sigDl.status, 200);

  // Hosting özeti ve sahip silme
  const hosting = await req("GET", `/api/apps/${appId}/hosting`, { tok: oTok });
  assert.equal(hosting.data.backend.fileCount, 1);
  assert.equal(hosting.data.backend.hasGitmappStorageScript, true);
  assert.equal((await req("DELETE", `/api/apps/${appId}/files/${fid}`, { tok: oTok })).status, 200);

  // UI sözleşmesi
  const pc = fs.readFileSync(new URL("../spectrum/publish-center.js", import.meta.url), "utf8");
  assert.ok(pc.includes("pc-storage-cron-card"));
  const st = fs.readFileSync(new URL("../spectrum/seven-tools.js", import.meta.url), "utf8");
  assert.ok(st.includes("window.GitmappStorage=storage"));
});
