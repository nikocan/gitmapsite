import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  buildCapacitorMobileZip,
  buildIosMobileConfig,
  buildSignedAndroidApk,
  ensureApkSigningMaterial,
  generateAgentIconPng,
} from "./mobile-packager.mjs";

const PLATFORM_PACKAGE_ID = "com.gitmapp.studio";
const PLATFORM_APP_NAME = "Gitmapp";
const RELEASE_DATE = "2026-12-18";

function loadPngAsset(relPath, fallbackSize) {
  try {
    const buf = readFileSync(new URL(relPath, import.meta.url));
    if (buf.length > 64 && buf.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") {
      return buf;
    }
  } catch {}
  return generateAgentIconPng({
    size: fallbackSize,
    bgHex: "#0d1321",
    accentHex: "#38bdf8",
    accent2Hex: "#818cf8",
    light: false,
  });
}

function sha256Hex(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function buildStandaloneStoreAppHtml({ siteUrl, appName }) {
  const safeSite = String(siteUrl || "https://gitmapp.com").replace(/"/g, "&quot;");
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${appName}</title>
<meta name="theme-color" content="#0d1321">
<link rel="manifest" href="manifest.webmanifest">
<style>
  *{box-sizing:border-box}
  body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:24px;background:#0d1321;color:#f8fafc;font:16px/1.6 Inter,-apple-system,BlinkMacSystemFont,sans-serif}
  main{max-width:440px;width:100%;padding:28px;border-radius:20px;background:#172033;border:1px solid rgba(148,163,184,.25);text-align:center}
  h1{margin:0 0 8px;font-size:24px}
  p{margin:0 0 20px;color:#cbd5e1;font-size:14px}
  a{display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:0 22px;border-radius:12px;background:#38bdf8;color:#0d1321;font-weight:700;text-decoration:none}
</style>
</head>
<body>
<main>
  <h1>${appName} Stüdyo</h1>
  <p>Çevrimiçi stüdyo ve kişisel yapay zekâ asistan çalışma alanına bağlanılıyor.</p>
  <a href="${safeSite}/?kaynak=store-app">Gitmapp’i Aç</a>
</main>
<script>location.replace("${safeSite}/?kaynak=store-app");</script>
</body>
</html>`;
}

export function registerAppDistribution({ db, route, siteUrl = "https://gitmapp.com", apiBase = "https://api.gitmapp.com", buildVersion, encKey, decKey }) {
  const icon144 = loadPngAsset("../pwa/icon-144.png", 144);
  const icon180 = loadPngAsset("../pwa/icon-180.png", 180);
  const icon192 = loadPngAsset("../pwa/icon-192.png", 192);
  const icon512 = loadPngAsset("../pwa/icon-512.png", 512);

  const artifactsCache = new Map();
  let signingMaterialCache = null;

  function getSigningMaterial() {
    if (!signingMaterialCache) {
      signingMaterialCache = ensureApkSigningMaterial(db, encKey, decKey, "platform_apk_signing_v1", "Gitmapp Studio");
    }
    return signingMaterialCache;
  }

  function cleanBase(url) {
    return String(url || "").replace(/\/+$/, "");
  }

  function getVersion() {
    try {
      const v = typeof buildVersion === "function" ? buildVersion() : buildVersion;
      return /^\d+\.\d+\.\d+$/.test(String(v || "")) ? String(v) : "9.23.0";
    } catch {
      return "9.23.0";
    }
  }

  function getArtifacts() {
    const version = getVersion();
    const cleanSite = cleanBase(siteUrl) || "https://gitmapp.com";
    const cleanApi = cleanBase(apiBase) || "https://api.gitmapp.com";
    const cacheKey = `${version}|${cleanSite}|${cleanApi}`;
    if (artifactsCache.has(cacheKey)) return artifactsCache.get(cacheKey);

    const platformEntity = {
      id: "gitmapp",
      name: PLATFORM_APP_NAME,
      roleTitle: "Yapay Zekâ Uygulama, Site & Ajan Stüdyosu",
    };

    const apkBuf = buildSignedAndroidApk({
      agent: platformEntity,
      appUrl: `${cleanSite}/?kaynak=android-apk`,
      surfaceTheme: "dark",
      themeColor: "#38bdf8",
      bgColor: "#0d1321",
      iconPng192: icon192,
      iconPng144: icon144,
      packageId: PLATFORM_PACKAGE_ID,
      signingMaterial: getSigningMaterial(),
    });

    const iosXml = buildIosMobileConfig({
      agent: platformEntity,
      appUrl: `${cleanSite}/?kaynak=ios-app`,
      iconPng: icon180,
      organization: "Gitmapp Studio",
      packageId: PLATFORM_PACKAGE_ID,
    });
    const iosBuf = Buffer.from(iosXml, "utf8");

    const storeZipBuf = buildCapacitorMobileZip({
      agent: platformEntity,
      appUrl: `${cleanSite}/?kaynak=store-app`,
      manifestUrl: `${cleanSite}/manifest.webmanifest`,
      iconPng192: icon192,
      iconPng512: icon512,
      standaloneAppHtml: buildStandaloneStoreAppHtml({ siteUrl: cleanSite, appName: PLATFORM_APP_NAME }),
      packageId: PLATFORM_PACKAGE_ID,
      bgColor: "#0d1321",
      themeColor: "#38bdf8",
    });

    const entry = {
      version,
      releaseDate: RELEASE_DATE,
      packageId: PLATFORM_PACKAGE_ID,
      cleanSite,
      cleanApi,
      apk: {
        buf: apkBuf,
        sha256: sha256Hex(apkBuf),
        filename: `gitmapp-v${version}.apk`,
        contentType: "application/vnd.android.package-archive",
      },
      ios: {
        buf: iosBuf,
        sha256: sha256Hex(iosBuf),
        filename: `gitmapp-v${version}.mobileconfig`,
        contentType: "application/x-apple-aspen-config; charset=utf-8",
      },
      storeZip: {
        buf: storeZipBuf,
        sha256: sha256Hex(storeZipBuf),
        filename: `gitmapp-v${version}-store-bundle.zip`,
        contentType: "application/zip",
      },
    };

    artifactsCache.clear();
    artifactsCache.set(cacheKey, entry);
    return entry;
  }

  route("GET", "/api/app/download/meta", () => {
    const art = getArtifacts();
    return {
      ok: true,
      appName: PLATFORM_APP_NAME,
      packageId: PLATFORM_PACKAGE_ID,
      version: art.version,
      releaseDate: art.releaseDate,
      minAndroidSdk: 24,
      targetAndroidSdk: 35,
      iosMinVersion: "16.0",
      siteUrl: art.cleanSite,
      downloadPageUrl: `${art.cleanSite}/indir/`,
      legalUrl: `${art.cleanSite}/yasal/`,
      accountDeletionUrl: `${art.cleanSite}/yasal/#hesap-silme`,
      platforms: {
        androidApk: {
          url: `${art.cleanApi}/api/app/download/gitmapp-android.apk`,
          filename: art.apk.filename,
          bytes: art.apk.buf.length,
          sha256: art.apk.sha256,
          signing: "APK Signature Scheme v2",
          packageId: PLATFORM_PACKAGE_ID,
        },
        iosProfile: {
          url: `${art.cleanApi}/api/app/download/gitmapp-ios.mobileconfig`,
          filename: art.ios.filename,
          bytes: art.ios.buf.length,
          sha256: art.ios.sha256,
          mode: "Apple WebClip + Safari PWA",
        },
        desktopPwa: {
          url: `${art.cleanSite}/?kaynak=pwa`,
          manifestUrl: `${art.cleanSite}/manifest.webmanifest`,
          supported: ["Chrome", "Edge", "Safari", "Brave", "Arc"],
        },
        storeBundle: {
          url: `${art.cleanApi}/api/app/download/gitmapp-store-bundle.zip`,
          filename: art.storeZip.filename,
          bytes: art.storeZip.buf.length,
          sha256: art.storeZip.sha256,
          framework: "Capacitor 6 (Android AAB + iOS IPA)",
        },
      },
    };
  });

  function sendArtifact(res, cors, artifact) {
    res.writeHead(200, {
      "Content-Type": artifact.contentType,
      "Content-Length": String(artifact.buf.length),
      "Content-Disposition": `attachment; filename="${artifact.filename}"`,
      "X-Content-Type-Options": "nosniff",
      "X-Content-SHA256": artifact.sha256,
      "Cache-Control": "public, max-age=300",
      ...cors,
    });
    res.end(artifact.buf);
    return null;
  }

  route("GET", "/api/app/download/gitmapp-android.apk", ({ res, cors }) => sendArtifact(res, cors, getArtifacts().apk));
  route("GET", "/api/app/download/gitmapp-ios.mobileconfig", ({ res, cors }) => sendArtifact(res, cors, getArtifacts().ios));
  route("GET", "/api/app/download/gitmapp-store-bundle.zip", ({ res, cors }) => sendArtifact(res, cors, getArtifacts().storeZip));

  return { getArtifacts };
}
