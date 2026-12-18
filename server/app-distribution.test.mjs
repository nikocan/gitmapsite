import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { registerAppDistribution } from "./app-distribution.mjs";
import { unpackZip } from "./mobile-packager.mjs";

const SDK_BUILD_TOOLS = "/opt/android-sdk/build-tools/35.0.0";
const APKSIGNER = join(SDK_BUILD_TOOLS, "apksigner");
const AAPT2 = join(SDK_BUILD_TOOLS, "aapt2");

function makeHarness() {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE server_settings(k TEXT PRIMARY KEY, v TEXT NOT NULL)");
  const routes = new Map();
  const route = (method, path, fn) => routes.set(`${method} ${path}`, fn);
  const encKey = (s) => "enc:" + s;
  const decKey = (s) => (String(s).startsWith("enc:") ? String(s).slice(4) : s);

  registerAppDistribution({
    db,
    route,
    siteUrl: "https://gitmapp.com",
    apiBase: "https://api.gitmapp.com",
    buildVersion: () => "9.22.0",
    encKey,
    decKey,
  });

  const callJson = async (method, path) => {
    const fn = routes.get(`${method} ${path}`);
    assert.ok(fn, `Missing route ${method} ${path}`);
    return await fn({ req: {}, res: null, cors: {}, url: new URL("https://api.gitmapp.com" + path) });
  };

  const callRaw = async (method, path) => {
    const fn = routes.get(`${method} ${path}`);
    assert.ok(fn, `Missing route ${method} ${path}`);
    let status = 0;
    let headers = {};
    let body = Buffer.alloc(0);
    const res = {
      writeHead(code, hdrs) {
        status = code;
        headers = Object.fromEntries(Object.entries(hdrs || {}).map(([k, v]) => [k.toLowerCase(), v]));
      },
      end(chunk) {
        body = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk || "");
      },
    };
    await fn({ req: {}, res, cors: { "Access-Control-Allow-Origin": "https://gitmapp.com" }, url: new URL("https://api.gitmapp.com" + path) });
    return { status, headers, body };
  };

  return { db, callJson, callRaw };
}

test("app-distribution metadata döner ve tüm platform paketlerini tutarlı SHA-256 ile üretir", async (t) => {
  const h = makeHarness();
  t.after(() => h.db.close());

  const meta = await h.callJson("GET", "/api/app/download/meta");
  assert.equal(meta.ok, true);
  assert.equal(meta.appName, "Gitmapp");
  assert.equal(meta.packageId, "com.gitmapp.studio");
  assert.equal(meta.version, "9.22.0");
  assert.equal(meta.legalUrl, "https://gitmapp.com/yasal/");
  assert.equal(meta.accountDeletionUrl, "https://gitmapp.com/yasal/#hesap-silme");

  // Android APK download & SHA-256 & Android SDK verification
  const apkRes = await h.callRaw("GET", "/api/app/download/gitmapp-android.apk");
  assert.equal(apkRes.status, 200);
  assert.equal(apkRes.headers["content-type"], "application/vnd.android.package-archive");
  assert.match(apkRes.headers["content-disposition"], /gitmapp-v9\.22\.0\.apk/);
  const apkHash = createHash("sha256").update(apkRes.body).digest("hex");
  assert.equal(apkHash, meta.platforms.androidApk.sha256);
  assert.equal(apkRes.headers["x-content-sha256"], apkHash);
  assert.equal(apkRes.body.length, meta.platforms.androidApk.bytes);

  const apkEntries = unpackZip(apkRes.body);
  const cfgEntry = apkEntries.find((e) => e.name === "assets/agent-config.json");
  assert.ok(cfgEntry, "APK içinde agent-config.json olmalı");
  const cfg = JSON.parse(cfgEntry.data.toString("utf8"));
  assert.equal(cfg.appName, "Gitmapp");
  assert.equal(cfg.startUrl, "https://gitmapp.com/?kaynak=android-apk");

  if (existsSync(APKSIGNER) && existsSync(AAPT2)) {
    const dir = mkdtempSync(join(tmpdir(), "gm-platform-apk-"));
    try {
      const apkFile = join(dir, "gitmapp.apk");
      writeFileSync(apkFile, apkRes.body);
      const verifyOut = execFileSync(APKSIGNER, ["verify", "--verbose", "--min-sdk-version", "24", apkFile], { encoding: "utf8" });
      assert.match(verifyOut, /Verified using v2 scheme \(APK Signature Scheme v2\): true/);
      const badgingOut = execFileSync(AAPT2, ["dump", "badging", apkFile], { encoding: "utf8" });
      assert.ok(badgingOut.includes("package: name='com.gitmapp.studio'"), `Paket kimliği hatalı: ${badgingOut}`);
      assert.ok(badgingOut.includes("application-label:'Gitmapp'"), `Uygulama etiketi hatalı: ${badgingOut}`);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }

  // iOS .mobileconfig WebClip validation
  const iosRes = await h.callRaw("GET", "/api/app/download/gitmapp-ios.mobileconfig");
  assert.equal(iosRes.status, 200);
  assert.match(iosRes.headers["content-type"], /^application\/x-apple-aspen-config/);
  assert.match(iosRes.headers["content-disposition"], /gitmapp-v9\.22\.0\.mobileconfig/);
  const iosXml = iosRes.body.toString("utf8");
  assert.match(iosXml, /<key>PayloadType<\/key>\s*<string>com\.apple\.webClip\.managed<\/string>/);
  assert.match(iosXml, /<key>PayloadIdentifier<\/key>\s*<string>com\.gitmapp\.studio\.webclip<\/string>/);
  assert.match(iosXml, /<key>FullScreen<\/key>\s*<true\/>/);
  assert.ok(iosXml.includes("https://gitmapp.com/?kaynak=ios-app"));
  assert.equal(createHash("sha256").update(iosRes.body).digest("hex"), meta.platforms.iosProfile.sha256);

  // Store bundle Capacitor ZIP validation
  const zipRes = await h.callRaw("GET", "/api/app/download/gitmapp-store-bundle.zip");
  assert.equal(zipRes.status, 200);
  assert.equal(zipRes.headers["content-type"], "application/zip");
  assert.match(zipRes.headers["content-disposition"], /gitmapp-v9\.22\.0-store-bundle\.zip/);
  assert.equal(createHash("sha256").update(zipRes.body).digest("hex"), meta.platforms.storeBundle.sha256);

  const zipEntries = unpackZip(zipRes.body);
  const zipNames = zipEntries.map((e) => e.name);
  for (const reqFile of ["capacitor.config.json", "package.json", "www/index.html", "assets/icon-192.png", "assets/icon-512.png", "KURULUM.md"]) {
    assert.ok(zipNames.includes(reqFile), "Eksik store paketi dosyası: " + reqFile);
  }
  const cap = JSON.parse(zipEntries.find((e) => e.name === "capacitor.config.json").data.toString("utf8"));
  assert.equal(cap.appId, "com.gitmapp.studio");
  assert.equal(cap.appName, "Gitmapp");
  assert.ok(cap.server.allowNavigation.includes("*.gitmapp.com"), "Subdomain navigasyon izni eklenmeli");
  const plist = zipEntries.find((e) => e.name === "ios/Info-permissions.plist").data.toString("utf8");
  assert.ok(plist.includes("NSCameraUsageDescription"), "iOS kamera izni bulunmalı");
  assert.ok(plist.includes("NSPhotoLibraryUsageDescription"), "iOS fotoğraf izni bulunmalı");
  const webManifest = JSON.parse(zipEntries.find((e) => e.name === "www/manifest.webmanifest").data.toString("utf8"));
  assert.equal(webManifest.background_color, "#0d1321");
  assert.equal(webManifest.theme_color, "#38bdf8");
});
