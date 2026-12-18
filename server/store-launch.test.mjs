import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import zlib from "node:zlib";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const server = fileURLToPath(new URL("server.mjs", import.meta.url));

async function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-store-"));
  const env = {
    ...process.env,
    PORT: "0",
    DB_PATH: join(dir, "db"),
    ADMIN_EMAIL: "owner@example.test",
    SECRET: crypto.randomBytes(32).toString("hex"),
    GITHUB_CLIENT_ID: "",
    GOOGLE_CLIENT_ID: "",
    STRIPE_SECRET_KEY: "",
    STRIPE_WEBHOOK_SECRET: ""
  };
  const pw = execFileSync(process.execPath, [server, "create-admin"], { env, encoding: "utf8" }).match(/Şifre: (\S+)/)[1];
  const child = spawn(process.execPath, [server], { env, stdio: ["ignore", "pipe", "pipe"] });
  let stderr = "";
  child.stderr.on("data", (d) => { stderr += d.toString(); });
  t.after(async () => {
    if (child.exitCode === null) {
      const end = once(child, "exit");
      child.kill();
      await end;
    }
    rmSync(dir, { recursive: true, force: true });
  });
  const port = await new Promise((resolve, reject) => {
    let out = "";
    const timer = setTimeout(() => reject(new Error("API başlamadı: " + stderr)), 10000);
    child.stdout.on("data", (d) => {
      out += d.toString();
      const m = out.match(/API :(\d+)/);
      if (m) { clearTimeout(timer); resolve(m[1]); }
    });
  });
  const base = "http://127.0.0.1:" + port;
  const req = async (method, path, body, token) => {
    const r = await fetch(base + "/api/" + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {})
      },
      body: body == null ? undefined : typeof body === "string" ? body : JSON.stringify(body)
    });
    return { status: r.status, res: r, ...(await r.json().catch(() => ({}))) };
  };
  const admin = (await req("POST", "auth/login", { email: env.ADMIN_EMAIL, password: pw })).token;
  const user = await req("POST", "auth/register", { email: "buyer@example.test", password: crypto.randomBytes(12).toString("hex"), name: "Alıcı" });
  return { req, base, admin, user };
}

test("store-launch public endpoint exposes safe $199 pricing, legal URLs and economics", async (t) => {
  const { req } = await fixture(t);
  const pub = await req("GET", "store-launch/public");
  assert.equal(pub.status, 200);
  assert.equal(pub.priceUsdCents, 19900);
  assert.equal(pub.proEnabled, true);
  assert.ok(pub.legalUrls.privacy.includes("/kurumsal/gizlilik.html"));
  assert.ok(pub.legalUrls.terms.includes("/kurumsal/kullanim-kosullari.html"));
  assert.ok(pub.legalUrls.support.includes("/kurumsal/destek.html"));
  assert.ok(pub.legalUrls.accountDeletion.includes("/kurumsal/hesap-silme.html"));
  assert.equal(pub.economics.webStripe.netCents, 19293);
  assert.equal(pub.economics.smallBusinessStore15.netCents, 16915);
  assert.equal(pub.economics.standardStore30.netCents, 13930);
});

test("store-launch admin guard (401/403/200), validation, readiness & release ZIP", async (t) => {
  const { req, base, admin, user } = await fixture(t);

  assert.equal((await req("GET", "admin/store-launch")).status, 401);
  assert.equal((await req("GET", "admin/store-launch", null, user.token)).status, 403);
  assert.equal((await req("POST", "admin/store-launch", {}, user.token)).status, 403);
  assert.equal((await req("POST", "admin/store-launch/package", {}, user.token)).status, 403);

  const init = await req("GET", "admin/store-launch", null, admin);
  assert.equal(init.status, 200);
  assert.ok(init.readiness.percent < 100);

  // Geçersiz bundle ID 400 dönmeli
  const bad = await req("POST", "admin/store-launch", { bundleId: "bad" }, admin);
  assert.equal(bad.status, 400);

  // Tüm hazırlık maddeleri + Stripe açılınca skor yükselmeli
  await req("POST", "admin/billing/settings", { iban: "TR33 0006 1005 1978 6457 8413 26", accountName: "Gitmapp A.Ş." }, admin);
  const updated = await req("POST", "admin/store-launch", {
    bundleId: "com.gitmapp.studio",
    androidPackage: "com.gitmapp.studio",
    appleTeamId: "TEAM123456",
    googlePlayAccountReady: true,
    appleDevAccountReady: true,
    screenshotsReady: true
  }, admin);
  assert.equal(updated.status, 200);
  assert.equal(updated.readiness.percent, 100);
  assert.equal(updated.readiness.byChannel.web, true);
  assert.equal(updated.readiness.byChannel.googlePlay, true);
  assert.equal(updated.readiness.byChannel.appStore, true);

  // JSON ZIP testi
  const pkgJson = await req("POST", "admin/store-launch/package", { format: "json" }, admin);
  assert.equal(pkgJson.status, 200);
  assert.equal(pkgJson.filename, "gitmapp-store-release.zip");
  assert.ok(pkgJson.files.includes("capacitor.config.json"));
  assert.ok(pkgJson.files.includes("store-metadata/google-play-tr.json"));
  assert.ok(pkgJson.files.includes("store-metadata/app-store-tr.json"));
  assert.ok(pkgJson.files.includes("store-metadata/RELEASE-CHECKLIST.md"));
  const decoded = Buffer.from(pkgJson.base64, "base64");
  assert.equal(decoded[0], 0x50);
  assert.equal(decoded[1], 0x4b);
  assert.equal(decoded[2], 0x03);
  assert.equal(decoded[3], 0x04);
  const method = decoded.readUInt16LE(8);
  const compSz = decoded.readUInt32LE(18);
  const fnLen = decoded.readUInt16LE(26);
  const exLen = decoded.readUInt16LE(28);
  const entrySlice = decoded.subarray(30 + fnLen + exLen, 30 + fnLen + exLen + compSz);
  const firstText = (method === 8 ? zlib.inflateRawSync(entrySlice) : entrySlice).toString("utf8");
  assert.ok(firstText.includes("com.gitmapp.studio"));

  // Binary ZIP endpoint testi
  const binRes = await fetch(base + "/api/admin/store-launch/package", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + admin },
    body: "{}"
  });
  assert.equal(binRes.status, 200);
  assert.equal(binRes.headers.get("content-type"), "application/zip");
  const raw = Buffer.from(await binRes.arrayBuffer());
  assert.equal(raw[0], 0x50);
  assert.equal(raw[1], 0x4b);
  assert.equal(raw[2], 0x03);
  assert.equal(raw[3], 0x04);
});
