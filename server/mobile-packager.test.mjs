import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import {
  agentAndroidPackageId,
  buildCapacitorMobileZip,
  buildIosMobileConfig,
  buildSignedAndroidApk,
  createSelfSignedSigningMaterial,
  ensureApkSigningMaterial,
  generateAgentIconPng,
  unpackZip,
} from "./mobile-packager.mjs";

const SDK_BUILD_TOOLS = "/opt/android-sdk/build-tools/35.0.0";
const APKSIGNER = join(SDK_BUILD_TOOLS, "apksigner");
const AAPT2 = join(SDK_BUILD_TOOLS, "aapt2");

test("generateAgentIconPng geçerli Gemini yıldızlı RGBA PNG üretir", () => {
  const png192 = generateAgentIconPng({ size: 192, bgHex: "#131314", accentHex: "#4285F4", accent2Hex: "#8AB4F8" });
  assert.equal(png192.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(png192.readUInt32BE(16), 192);
  assert.equal(png192.readUInt32BE(20), 192);
  assert.ok(png192.length > 800);

  const pngLight = generateAgentIconPng({ size: 180, light: true });
  assert.equal(pngLight.readUInt32BE(16), 180);
  assert.equal(pngLight.readUInt32BE(20), 180);
});

test("buildIosMobileConfig geçerli tam ekran Apple WebClip profili üretir", () => {
  const iconPng = generateAgentIconPng({ size: 180 });
  const xml = buildIosMobileConfig({
    agent: { id: "DA_SATIS1", name: "Satış & Müşteri Asistanı <VIP>", roleTitle: "7/24 Kişisel Ajan" },
    appUrl: "https://api.gitmapp.com/api/dot-factory/agents/DA_SATIS1/app?t=tok123&mode=1",
    iconPng,
  });

  assert.match(xml, /<key>PayloadType<\/key>\s*<string>com\.apple\.webClip\.managed<\/string>/);
  assert.match(xml, /<key>FullScreen<\/key>\s*<true\/>/);
  assert.match(xml, /<key>Precomposed<\/key>\s*<true\/>/);
  assert.match(xml, /<key>IsRemovable<\/key>\s*<true\/>/);
  assert.ok(xml.includes("Satış &amp; Müşteri Asistanı &lt;VIP&gt;"));
  assert.ok(xml.includes("tok123&amp;mode=1"));
  assert.ok(xml.includes(iconPng.toString("base64").slice(0, 40)));
});

test("ensureApkSigningMaterial DB üzerinde şifreli imza anahtarını bir kez üretip yeniden kullanır", () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE server_settings(k TEXT PRIMARY KEY, v TEXT)");

  const first = ensureApkSigningMaterial(db, (s) => "enc:" + s, (s) => s.slice(4));
  const second = ensureApkSigningMaterial(db, (s) => "enc:" + s, (s) => s.slice(4));
  assert.deepEqual(first, second);
  const stored = db.prepare("SELECT v FROM server_settings WHERE k='apk_signing_key'").get();
  assert.ok(stored.v.startsWith("enc:"));
  db.close();
});

test("buildSignedAndroidApk Türkçe etiketli ve özel paket kimlikli APK v2 paketler (Android SDK doğrulamalı)", () => {
  const agent = { id: "DA99TR12", name: "Özel Satış & İş Asistanı" };
  const appUrl = "https://api.gitmapp.com/api/dot-factory/agents/DA99TR12/app?t=dev_sig_abc";
  const signingMaterial = createSelfSignedSigningMaterial("Gitmapp Test Signer");
  const iconPng192 = generateAgentIconPng({ size: 192, accentHex: "#1A73E8" });

  const apkBuf = buildSignedAndroidApk({
    agent,
    appUrl,
    deviceToken: "gma_test_token_123",
    surfaceTheme: "dark",
    themeColor: "#8AB4F8",
    iconPng192,
    signingMaterial,
  });

  assert.ok(apkBuf.length > 8000);
  const entries = unpackZip(apkBuf);
  const byName = Object.fromEntries(entries.map((e) => [e.name, e]));
  assert.ok(byName["AndroidManifest.xml"]);
  assert.ok(byName["resources.arsc"]);
  assert.ok(byName["classes.dex"]);
  assert.ok(byName["assets/agent-config.json"]);

  const cfg = JSON.parse(byName["assets/agent-config.json"].data.toString("utf8"));
  assert.equal(cfg.agentId, "DA99TR12");
  assert.equal(cfg.appName, "Özel Satış & İş Asistanı");
  assert.equal(cfg.startUrl, appUrl);
  assert.equal(cfg.deviceToken, "gma_test_token_123");

  const expectedPkg = agentAndroidPackageId(agent.id);
  assert.equal(expectedPkg, "com.gitmapp.agent.da99tr12");

  if (existsSync(APKSIGNER) && existsSync(AAPT2)) {
    const dir = mkdtempSync(join(tmpdir(), "gm-apk-test-"));
    try {
      const apkFile = join(dir, "agent-signed.apk");
      writeFileSync(apkFile, apkBuf);

      const verifyOut = execFileSync(APKSIGNER, ["verify", "--verbose", "--min-sdk-version", "24", apkFile], {
        encoding: "utf8",
      });
      assert.match(verifyOut, /Verified using v2 scheme \(APK Signature Scheme v2\): true/);

      const badgingOut = execFileSync(AAPT2, ["dump", "badging", apkFile], { encoding: "utf8" });
      assert.ok(badgingOut.includes(`package: name='${expectedPkg}'`), `Eksik paket adı: ${badgingOut}`);
      assert.ok(badgingOut.includes("application-label:'Özel Satış & İş Asistanı'"), `Eksik Türkçe ad: ${badgingOut}`);
      assert.ok(badgingOut.includes("android.permission.RECORD_AUDIO"));
      assert.ok(badgingOut.includes("com.gitmapp.agent.shell.MainActivity"));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

test("buildCapacitorMobileZip eksiksiz Capacitor proje dosyalarını içerir", () => {
  const zipBuf = buildCapacitorMobileZip({
    agent: { id: "DA_CAP1", name: "Klinik Asistanı" },
    appUrl: "https://api.gitmapp.com/api/dot-factory/agents/DA_CAP1/app?t=xyz",
    manifestUrl: "https://api.gitmapp.com/api/dot-factory/agents/DA_CAP1/pwa-manifest?t=xyz",
    standaloneAppHtml: "<!doctype html><html><body>Klinik</body></html>",
  });

  const entries = unpackZip(zipBuf);
  const names = entries.map((e) => e.name);
  for (const reqFile of [
    "capacitor.config.json",
    "package.json",
    "www/index.html",
    "www/manifest.webmanifest",
    "assets/icon-192.png",
    "assets/icon-512.png",
    "ios/Info-permissions.plist",
    "android/AndroidManifest-permissions.xml",
    "KURULUM.md",
  ]) {
    assert.ok(names.includes(reqFile), "Eksik ZIP dosyası: " + reqFile);
  }
  const capJson = JSON.parse(entries.find((e) => e.name === "capacitor.config.json").data.toString("utf8"));
  assert.equal(capJson.appId, "com.gitmapp.agent.dacap1");
  assert.equal(capJson.appName, "Klinik Asistanı");
});
