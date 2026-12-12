import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));

// 1. Statik varlıklar ve frontend modülleri sözdizimi + varlık denetimi
const requiredAssets = [
  "index.html",
  "brand/home/nb3-hero-dark.webp",
  "brand/home/nb3-hero-light.webp",
  "brand/home/nb3-orb-prism.webp",
  "docs/GOOGLE-KURULUM.md",
  "spectrum/google-workspace.js",
  "spectrum/google-workspace.css",
  "spectrum/mail-inbox.js",
  "spectrum/mail-inbox.css",
  "spectrum/daily-briefing.js",
  "spectrum/daily-briefing.css",
  "spectrum/home-3d.js",
  "spectrum/home-3d.css",
  "spectrum/top-menu-drawer.js"
];

for (const rel of requiredAssets) {
  const full = path.join(root, rel);
  assert.ok(fs.existsSync(full), `Eksik dosya: ${rel}`);
  assert.ok(fs.statSync(full).size > 50, `Boş dosya: ${rel}`);
  if (rel.endsWith(".js")) {
    execFileSync(process.execPath, ["--check", full], { stdio: "pipe" });
  }
}

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
assert.match(html, /const VERSION="7\.9\.0"/);
assert.match(html, /v:"7\.9\.0"/);
assert.match(html, /google-ayar/);
assert.match(html, /"posta"/);
assert.match(html, /"gunluk"/);
const drawer = fs.readFileSync(path.join(root, "spectrum/top-menu-drawer.js"), "utf8");
assert.match(drawer, /id:\s*"posta"/);
assert.match(drawer, /id:\s*"gunluk"/);
assert.match(drawer, /id:\s*"google-ayar"/);

// 2. Uçtan uca HTTP kabulü: Admin Google ayarı -> Kullanıcı Posta -> Günlük Brifing
const mockOAuth = http.createServer((_req, res) => {
  res.writeHead(400, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "invalid_grant" }));
});
await new Promise(resolve => mockOAuth.listen(0, "127.0.0.1", resolve));
const oauthUrl = `http://127.0.0.1:${mockOAuth.address().port}/token`;

const dir = mkdtempSync(path.join(tmpdir(), "gm-accept-v790-"));
const env = {
  ...process.env,
  DB_PATH: path.join(dir, "db.sqlite"),
  PORT: "0",
  ADMIN_EMAIL: "boss@gitmapp.test",
  SECRET: "accept-secret-0123456789012345",
  GOOGLE_CLIENT_ID: "",
  GOOGLE_CLIENT_SECRET: "",
  TEST_GOOGLE_OAUTH: oauthUrl,
  DOT_MAIL_ALLOW_LOCAL: "1",
  DAILY_BRIEFING_ALLOW_LOCAL: "1"
};

const adminPass = execFileSync(process.execPath, [path.join(root, "server/server.mjs"), "create-admin"], { env, encoding: "utf8" }).match(/Şifre:\s*(\S+)/)[1];
const proc = spawn(process.execPath, [path.join(root, "server/server.mjs")], { env, stdio: ["ignore", "pipe", "pipe"] });

try {
  const baseUrl = await new Promise((resolve, reject) => {
    let out = "";
    const timer = setTimeout(() => reject(new Error("Sunucu 10 sn içinde açılmadı")), 10000);
    proc.stdout.on("data", d => {
      out += d.toString();
      const m = out.match(/Gitmapp API :(\d+)/);
      if (m) { clearTimeout(timer); resolve("http://127.0.0.1:" + m[1]); }
    });
  });

  const adminLogin = await fetch(baseUrl + "/api/auth/login", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "boss@gitmapp.test", password: adminPass })
  }).then(r => r.json());
  const userReg = await fetch(baseUrl + "/api/auth/register", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "user@gitmapp.test", password: "UzunBirSifre123!", name: "Kullanıcı" })
  }).then(r => r.json());

  assert.equal((await fetch(baseUrl + "/api/health").then(r => r.json())).google, false);

  const putGoogle = await fetch(baseUrl + "/api/admin/google", {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + adminLogin.token },
    body: JSON.stringify({
      id: "v790-client-id.apps.googleusercontent.com",
      secret: "GOCSPX-v790-test-secret",
      pickerKey: "AIzaSyAcceptTest",
      projectNumber: "987654321"
    })
  });
  assert.equal(putGoogle.status, 200);
  const hAfter = await fetch(baseUrl + "/api/health").then(r => r.json());
  assert.equal(hAfter.google, true);

  // Kullanıcı Posta akışı
  const mailSt = await fetch(baseUrl + "/api/me/mail/status", {
    headers: { Authorization: "Bearer " + userReg.token }
  }).then(r => r.json());
  assert.equal(mailSt.gmailConfigured, true);
  assert.ok(mailSt.presets.some(p => p.id === "hostinger"));

  const mailConn = await fetch(baseUrl + "/api/me/mail/connect/imap", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + userReg.token },
    body: JSON.stringify({ preset: "hostinger", email: "user@ornek.com", pass: "gizli123" })
  });
  assert.equal(mailConn.status, 200);

  // Google Workspace status & connect
  const gwsStatus = await fetch(baseUrl + "/api/me/google/status", {
    headers: { Authorization: "Bearer " + userReg.token }
  }).then(r => r.json());
  assert.equal(gwsStatus.configured, true);

  // Günlük brifing & tercihler
  const brief = await fetch(baseUrl + "/api/me/daily-briefing", {
    headers: { Authorization: "Bearer " + userReg.token }
  }).then(r => r.json());
  assert.equal("credits" in brief, false);
  assert.ok(Array.isArray(brief.briefing.productIdeas) && brief.briefing.productIdeas.length >= 1);

  const prefPut = await fetch(baseUrl + "/api/me/daily-briefing/prefs", {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + userReg.token },
    body: JSON.stringify({ focusTopics: ["web", "ai", "3d"], includeGithub: true })
  });
  assert.equal(prefPut.status, 200);

  console.log("✅ v7.9.0 acceptance checks passed");
} finally {
  proc.kill("SIGTERM");
  mockOAuth.close();
  rmSync(dir, { recursive: true, force: true });
}
