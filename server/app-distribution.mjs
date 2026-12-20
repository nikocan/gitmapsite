import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  buildCapacitorMobileZip,
  buildIosMobileConfig,
  buildSignedAndroidApk,
  ensureApkSigningMaterial,
  generateAgentIconPng,
  packDeliveryFiles,
} from "./mobile-packager.mjs";

const PLATFORM_PACKAGE_ID = "com.gitmapp.studio";
const PLATFORM_APP_NAME = "Gitmapp";
const PLATFORM_PRODUCT_CODE = "gitmapp-app";
const PLATFORM_PRICE_USD = 990;
const PLATFORM_PRICE_USD_CENTS = 99000;
const RELEASE_DATE = "2026-12-20";

function compareSemver(a, b) {
  const pa = String(a || "").trim().replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
  const pb = String(b || "").trim().replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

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

function buildDevelopableBundleZip({ version, releaseDate, siteUrl, apiBase, icon192, icon512 }) {
  const cleanSite = String(siteUrl || "https://gitmapp.com").replace(/\/+$/, "");
  const cleanApi = String(apiBase || "https://api.gitmapp.com").replace(/\/+$/, "");
  const manifest = {
    appName: PLATFORM_APP_NAME,
    productCode: PLATFORM_PRODUCT_CODE,
    packageId: PLATFORM_PACKAGE_ID,
    version,
    releaseDate,
    priceUsd: PLATFORM_PRICE_USD,
    priceUsdCents: PLATFORM_PRICE_USD_CENTS,
    updatesOpen: true,
    updateChannel: "stable",
    updateFeedUrl: `${cleanApi}/api/app/updates`,
    developableInGitmapp: true,
    studioOpenUrl: `${cleanSite}/#app/gitmapp?islem=gelistir`,
    supportedTargets: ["web", "pwa", "android-apk", "ios-webclip", "capacitor-store"],
  };

  const webManifest = {
    name: "Gitmapp Uygulaması",
    short_name: "Gitmapp",
    version,
    start_url: "./index.html",
    display: "standalone",
    background_color: "#0d1321",
    theme_color: "#2563eb",
    icons: [
      { src: "../assets/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "../assets/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };

  const swJs = `// Gitmapp Geliştirilebilir Uygulama — Ağ öncelikli Service Worker (Sürüm ${version})
const CACHE_NAME = "gitmapp-app-v${version}";
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(["./index.html", "./manifest.webmanifest"]).catch(() => {})));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener("message", (event) => {
  if (event.data === "GM_APPLY_UPDATE") self.skipWaiting();
});
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
`;

  const shellHtml = `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Gitmapp Uygulaması · v${version}</title>
<meta name="theme-color" content="#0d1321">
<link rel="manifest" href="manifest.webmanifest">
<style>
  :root { --bg: #0b1018; --panel: #141b27; --ink: #f4f7fb; --mut: #a4b1c5; --line: rgba(255,255,255,.12); --acc: #3b82f6; --ok: #10b981; }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; background: radial-gradient(circle at 20% 0%, rgba(59,130,246,.2), transparent 45%), var(--bg); color: var(--ink); font: 15px/1.6 Inter, system-ui, -apple-system, sans-serif; padding: 32px 20px; }
  main { max-width: 780px; margin: 0 auto; display: grid; gap: 18px; }
  .card { background: var(--panel); border: 1px solid var(--line); border-radius: 20px; padding: 22px; }
  h1 { margin: 0 0 6px; font-size: clamp(26px, 4vw, 36px); letter-spacing: -0.02em; }
  p { margin: 0; color: var(--mut); }
  .badge { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; background: rgba(16,185,129,.16); color: #6ee7b7; }
  .acts { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
  .btn { display: inline-flex; align-items: center; justify-content: center; min-height: 40px; padding: 0 18px; border-radius: 999px; border: 1px solid var(--line); background: var(--acc); color: #fff; font: 600 14px/1 Inter, system-ui, sans-serif; text-decoration: none; cursor: pointer; }
  .btn.alt { background: rgba(255,255,255,.06); color: var(--ink); }
  #upd-status { margin-top: 12px; font-size: 13px; color: var(--mut); }
</style>
</head>
<body>
<main>
  <section class="card">
    <span class="badge">v${version} · Güncellemelere Açık · Gitmapp’te Geliştirilebilir</span>
    <h1>Gitmapp Uygulaması</h1>
    <p>Bu paket indirdikten sonra güncelleme kanalından yeni sürümleri denetleyebilir ve Gitmapp Stüdyo içinde doğrudan düzenlenip geliştirilebilir.</p>
    <div class="acts">
      <a class="btn" href="${cleanSite}/#app/gitmapp?islem=gelistir">Gitmapp Stüdyo’da Geliştir</a>
      <button class="btn alt" id="check-upd" type="button">Güncellemeleri Denetle</button>
      <a class="btn alt" href="${cleanSite}/">Canlı Gitmapp’i Aç</a>
    </div>
    <div id="upd-status" role="status" aria-live="polite">Mevcut sürüm: v${version} (kararlı kanal)</div>
  </section>
</main>
<script>
  const CURRENT_VERSION = ${JSON.stringify(version)};
  const UPDATE_FEED = ${JSON.stringify(`${cleanApi}/api/app/updates`)};
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
  document.getElementById("check-upd").addEventListener("click", async () => {
    const out = document.getElementById("upd-status");
    out.textContent = "Güncelleme kanalı denetleniyor…";
    try {
      const res = await fetch(UPDATE_FEED + "?current=" + encodeURIComponent(CURRENT_VERSION));
      const data = await res.json();
      if (data.updateAvailable) {
        out.textContent = "Yeni sürüm hazır: v" + data.latestVersion + ". İndirme sayfasından güncelleyebilirsin.";
      } else {
        out.textContent = "Uygulaman güncel (v" + (data.latestVersion || CURRENT_VERSION) + ").";
      }
    } catch {
      out.textContent = "Güncelleme sunucusuna şu an ulaşılamadı. Daha sonra tekrar dene.";
    }
  });
</script>
</body>
</html>`;

  const readmeTr = `# Gitmapp Uygulaması — Güncellenebilir ve Geliştirilebilir Paket (v${version})

Bu arşiv **Gitmapp Uygulaması ($990 Tam Sürüm)** indirme paketidir.

## Paket İçeriği
- \`gitmapp-manifest.json\`: Sürüm, güncelleme kanalı ve Gitmapp Stüdyo metadata kaydı.
- \`www/index.html\`: Düzenlenebilir uygulama kabuğu ve canlı güncelleme denetleyicisi.
- \`www/sw.js\`: Ağ öncelikli Service Worker ve anında güncelleme geçişi.
- \`www/manifest.webmanifest\`: PWA manifest dosyası.
- \`assets/icon-192.png\`, \`assets/icon-512.png\`: Resmi uygulama simgeleri.

## İndirdikten Sonra Güncelleme
1. \`www/index.html\` içindeki **Güncellemeleri Denetle** düğmesi \`${cleanApi}/api/app/updates?current=${version}\` uç noktasını çağırır.
2. Yeni sürüm yayınlandığında \`updateAvailable: true\` döner ve en güncel paket indirme bağlantıları listelenir.

## Gitmapp Tarafından Geliştirme
- \`${cleanSite}/#app/gitmapp?islem=gelistir\` adresinden projeyi **Gitmapp Stüdyo** içinde aç.
- **Oti** ile yeni modül, ekran, tema, dil veya entegrasyon ekle.
- Git dal / PR akışı ve tek tık yayınlama ile yeni sürümü güvenle yayınla.
`;

  return packDeliveryFiles({
    "gitmapp-manifest.json": JSON.stringify(manifest, null, 2),
    "www/index.html": shellHtml,
    "www/manifest.webmanifest": JSON.stringify(webManifest, null, 2),
    "www/sw.js": swJs,
    "assets/icon-192.png": icon192,
    "assets/icon-512.png": icon512,
    "GUNCELLEME-VE-GELISTIRME.md": readmeTr,
  });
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
      return /^\d+\.\d+\.\d+$/.test(String(v || "")) ? String(v) : "9.52.0";
    } catch {
      return "9.52.0";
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

    const devZipBuf = buildDevelopableBundleZip({
      version,
      releaseDate: RELEASE_DATE,
      siteUrl: cleanSite,
      apiBase: cleanApi,
      icon192,
      icon512,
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
      developableZip: {
        buf: devZipBuf,
        sha256: sha256Hex(devZipBuf),
        filename: `gitmapp-v${version}-developable.zip`,
        contentType: "application/zip",
      },
    };

    artifactsCache.clear();
    artifactsCache.set(cacheKey, entry);
    return entry;
  }

  function buildPlatformMeta(art) {
    return {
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
      developableBundle: {
        url: `${art.cleanApi}/api/app/download/gitmapp-developable-bundle.zip`,
        filename: art.developableZip.filename,
        bytes: art.developableZip.buf.length,
        sha256: art.developableZip.sha256,
        mode: "Güncellenebilir & Gitmapp Stüdyo Uyumlu ZIP",
      },
    };
  }

  route("GET", "/api/app/download/meta", () => {
    const art = getArtifacts();
    return {
      ok: true,
      appName: PLATFORM_APP_NAME,
      productCode: PLATFORM_PRODUCT_CODE,
      packageId: PLATFORM_PACKAGE_ID,
      version: art.version,
      releaseDate: art.releaseDate,
      priceUsd: PLATFORM_PRICE_USD,
      priceUsdCents: PLATFORM_PRICE_USD_CENTS,
      updatesOpen: true,
      developableInGitmapp: true,
      updateFeedUrl: `${art.cleanApi}/api/app/updates`,
      minAndroidSdk: 24,
      targetAndroidSdk: 35,
      iosMinVersion: "16.0",
      siteUrl: art.cleanSite,
      downloadPageUrl: `${art.cleanSite}/indir/`,
      legalUrl: `${art.cleanSite}/yasal/`,
      accountDeletionUrl: `${art.cleanSite}/yasal/#hesap-silme`,
      platforms: buildPlatformMeta(art),
    };
  });

  route("GET", "/api/app/updates", ({ url }) => {
    const art = getArtifacts();
    const rawCurrent = String(url?.searchParams?.get("current") || "").trim().replace(/^v/i, "");
    const currentVersion = /^\d+\.\d+\.\d+$/.test(rawCurrent) ? rawCurrent : null;
    const rawChannel = String(url?.searchParams?.get("channel") || "stable").trim().toLowerCase();
    const channel = ["stable", "beta"].includes(rawChannel) ? rawChannel : "stable";
    const platforms = buildPlatformMeta(art);
    return {
      ok: true,
      appId: PLATFORM_PACKAGE_ID,
      productCode: PLATFORM_PRODUCT_CODE,
      channel,
      currentVersion,
      latestVersion: art.version,
      updateAvailable: Boolean(currentVersion && compareSemver(art.version, currentVersion) > 0),
      updatesOpen: true,
      developableInGitmapp: true,
      releaseDate: art.releaseDate,
      studioOpenUrl: `${art.cleanSite}/#app/gitmapp?islem=gelistir`,
      updateFeedUrl: `${art.cleanApi}/api/app/updates`,
      downloads: {
        androidApk: platforms.androidApk,
        iosProfile: platforms.iosProfile,
        storeBundle: platforms.storeBundle,
        developableBundle: platforms.developableBundle,
      },
      notes: [
        "Keşfet’te indirilebilir tanıtım video banner’ı ve App Store / Play Store tarzı Gitmapp Uygulaması ($990) vitrin sayfası eklendi.",
        "İndirme sonrası sürekli güncelleme denetimi için /api/app/updates kanalı ve Service Worker uyumlu paket sunuldu.",
        "Gitmapp Stüdyo içinde doğrudan açılıp geliştirilebilir ZIP paketi (gitmapp-manifest.json + düzenlenebilir kabuk) eklendi.",
      ],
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
  route("GET", "/api/app/download/gitmapp-developable-bundle.zip", ({ res, cors }) => sendArtifact(res, cors, getArtifacts().developableZip));

  return { getArtifacts, compareSemver };
}
