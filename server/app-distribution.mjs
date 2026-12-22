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

function buildKocariBundleZip({ version, releaseDate, siteUrl, apiBase }) {
  const cleanSite = String(siteUrl || "https://gitmapp.com").replace(/\/+$/, "");
  const cleanApi = String(apiBase || "https://api.gitmapp.com").replace(/\/+$/, "");
  let demoHtml = "<!doctype html><html lang='tr'><head><meta charset='utf-8'><title>Koçari</title></head><body><h1>Koçari · Restoran & Mutfak Yönetim Sistemi</h1></body></html>";
  try {
    demoHtml = readFileSync(new URL("../templates/kocari.html", import.meta.url), "utf8");
  } catch {}
  const manifest = {
    id: "kocari-app",
    slug: "kocari",
    name: "Koçari · Restoran & Mutfak Yönetim Sistemi",
    priceUsd: 400,
    priceUsdCents: 40000,
    version,
    releaseDate,
    modulesCount: 16,
    themes: ["velvet", "emerald", "parchment"],
    updatesOpen: true,
    developableInGitmapp: true,
    studioOpenUrl: `${cleanSite}/#app/kocari?islem=gelistir`,
    updateFeedUrl: `${cleanApi}/api/app/updates`,
  };
  const webManifest = {
    name: "Koçari Kuru Fasulye",
    short_name: "Koçari",
    start_url: "./index.html",
    display: "standalone",
    background_color: "#141016",
    theme_color: "#c92427",
    icons: [
      { src: "./icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "./icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "./icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
  const brandAssetEntries = [
    ["www/favicon.ico", "../templates/art/kocari/favicon.ico"],
    ["www/favicon-32x32.png", "../templates/art/kocari/favicon-32x32.png"],
    ["www/apple-touch-icon.png", "../templates/art/kocari/apple-touch-icon.png"],
    ["www/icon-192.png", "../templates/art/kocari/icon-192.png"],
    ["www/icon-512.png", "../templates/art/kocari/icon-512.png"],
    ["www/icon-maskable-512.png", "../templates/art/kocari/icon-maskable-512.png"],
    ["www/art/kocari/kocari-logo.webp", "../templates/art/kocari/kocari-logo.webp"],
    ["www/art/kocari/kocari-logo.png", "../templates/art/kocari/kocari-logo.png"],
  ];
  const dockerfile = [
    "FROM nginx:alpine",
    "COPY www/ /usr/share/nginx/html/",
    "EXPOSE 80",
    'CMD ["nginx", "-g", "daemon off;"]',
    "",
  ].join("\n");
  const compose = [
    "services:",
    "  kocari:",
    "    build: .",
    "    ports:",
    '      - "8080:80"',
    "    restart: unless-stopped",
    "",
  ].join("\n");
  const schemaSql = [
    "-- Koçari RestaurantOS · Çok Kiracılı PostgreSQL Şema Özeti",
    "CREATE TABLE IF NOT EXISTS tenants (id uuid PRIMARY KEY, name text NOT NULL, created_at timestamptz DEFAULT now());",
    "CREATE TABLE IF NOT EXISTS branches (id uuid PRIMARY KEY, tenant_id uuid REFERENCES tenants(id), name text NOT NULL);",
    "CREATE TABLE IF NOT EXISTS areas (id uuid PRIMARY KEY, tenant_id uuid REFERENCES tenants(id), branch_id uuid REFERENCES branches(id), name text NOT NULL, sort int DEFAULT 0);",
    "CREATE TABLE IF NOT EXISTS dining_tables (id uuid PRIMARY KEY, tenant_id uuid REFERENCES tenants(id), area_id uuid REFERENCES areas(id), name text NOT NULL, seats int DEFAULT 4, status text DEFAULT 'free');",
    "CREATE TABLE IF NOT EXISTS categories (id uuid PRIMARY KEY, tenant_id uuid REFERENCES tenants(id), name text NOT NULL, station text DEFAULT 'kitchen');",
    "CREATE TABLE IF NOT EXISTS products (id uuid PRIMARY KEY, tenant_id uuid REFERENCES tenants(id), category_id uuid REFERENCES categories(id), name text NOT NULL, price numeric NOT NULL, cost numeric DEFAULT 0, active boolean DEFAULT true);",
    "CREATE TABLE IF NOT EXISTS orders (id uuid PRIMARY KEY, tenant_id uuid REFERENCES tenants(id), table_id uuid REFERENCES dining_tables(id), status text DEFAULT 'open', guests int DEFAULT 2, total numeric DEFAULT 0, discount numeric DEFAULT 0, created_at timestamptz DEFAULT now(), closed_at timestamptz);",
    "CREATE TABLE IF NOT EXISTS order_items (id uuid PRIMARY KEY, tenant_id uuid REFERENCES tenants(id), order_id uuid REFERENCES orders(id), product_id uuid REFERENCES products(id), name text NOT NULL, price numeric NOT NULL, qty int NOT NULL, station text DEFAULT 'kitchen', course int DEFAULT 1, status text DEFAULT 'new', is_comp boolean DEFAULT false, note text);",
    "CREATE TABLE IF NOT EXISTS cash_sessions (id uuid PRIMARY KEY, tenant_id uuid REFERENCES tenants(id), branch_id uuid REFERENCES branches(id), opened_at timestamptz DEFAULT now(), opening_amount numeric DEFAULT 0, closed_at timestamptz, expected_cash numeric, counted_cash numeric);",
    "CREATE TABLE IF NOT EXISTS payments (id uuid PRIMARY KEY, tenant_id uuid REFERENCES tenants(id), order_id uuid REFERENCES orders(id), method text NOT NULL, amount numeric NOT NULL, reason text, created_at timestamptz DEFAULT now());",
    "CREATE TABLE IF NOT EXISTS stock_items (id uuid PRIMARY KEY, tenant_id uuid REFERENCES tenants(id), name text NOT NULL, unit text NOT NULL, qty numeric DEFAULT 0, min_qty numeric DEFAULT 0, unit_cost numeric DEFAULT 0);",
    "CREATE TABLE IF NOT EXISTS recipes (id uuid PRIMARY KEY, tenant_id uuid REFERENCES tenants(id), product_id uuid REFERENCES products(id), stock_item_id uuid REFERENCES stock_items(id), qty numeric NOT NULL);",
    "CREATE TABLE IF NOT EXISTS suppliers (id uuid PRIMARY KEY, tenant_id uuid REFERENCES tenants(id), name text NOT NULL, phone text);",
    "CREATE TABLE IF NOT EXISTS purchases (id uuid PRIMARY KEY, tenant_id uuid REFERENCES tenants(id), supplier_id uuid REFERENCES suppliers(id), stock_item_id uuid REFERENCES stock_items(id), qty numeric NOT NULL, unit_cost numeric NOT NULL, created_at timestamptz DEFAULT now());",
    "CREATE TABLE IF NOT EXISTS waste_logs (id uuid PRIMARY KEY, tenant_id uuid REFERENCES tenants(id), stock_item_id uuid REFERENCES stock_items(id), qty numeric NOT NULL, cost numeric NOT NULL, reason text, created_at timestamptz DEFAULT now());",
    "",
  ].join("\n");
  const guideMd = `# Koçari · Restoran & Mutfak Yönetim Sistemi (v${version})

Bu arşiv **Koçari ($400 Tam Ticari Lisans)** kurulum ve geliştirme paketidir.

## Paket İçeriği
- \`kocari-manifest.json\`: Lisans, sürüm ve Gitmapp Stüdyo meta bilgileri.
- \`www/index.html\`: 16 modüllü, 3 temalı tam çalışan Koçari web uygulaması.
- \`www/manifest.webmanifest\`: PWA ana ekran kurulum tanımı.
- \`www/favicon.ico\`, \`www/apple-touch-icon.png\`, \`www/icon-*.png\`, \`www/art/kocari/kocari-logo.*\`: Kurumsal logo, favicon ve mobil uygulama simgeleri.
- \`docker/Dockerfile\`, \`docker/docker-compose.yml\`: Tek komutla kendi sunucunda yayınlama.
- \`db/schema-summary.sql\`: Çok kiracılı PostgreSQL veritabanı şema özeti.

## Hızlı Kurulum (Docker)
\`\`\`bash
cd docker && docker compose up -d --build
\`\`\`

## Gitmapp Stüdyo’da Özelleştirme
- \`${cleanSite}/#app/kocari?islem=gelistir\` adresinden uygulamayı Gitmapp Stüdyo içinde açıp marka, menü ve tema ayarlarını düzenleyebilirsin.
`;

  const files = {
    "kocari-manifest.json": JSON.stringify(manifest, null, 2),
    "www/index.html": demoHtml,
    "www/manifest.webmanifest": JSON.stringify(webManifest, null, 2),
    "docker/Dockerfile": dockerfile,
    "docker/docker-compose.yml": compose,
    "db/schema-summary.sql": schemaSql,
    "KURULUM-VE-YAYIN.md": guideMd,
  };
  for (const [zipPath, relPath] of brandAssetEntries) {
    try {
      files[zipPath] = readFileSync(new URL(relPath, import.meta.url));
    } catch {}
  }

  return packDeliveryFiles(files);
}

export function registerAppDistribution({ db, route, siteUrl = "https://gitmapp.com", apiBase = "https://api.gitmapp.com", buildVersion, encKey, decKey, isAdmin = () => false }) {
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

  // ---------- Koçari ($400 Hazır Uygulama) Meta & Lisanslı İndirme ----------
  const kocariCache = new Map();
  function getKocariArtifact() {
    const version = String(typeof buildVersion === "function" ? buildVersion() : buildVersion || "9.64.0").trim() || "9.64.0";
    const cleanSite = String(siteUrl || "https://gitmapp.com").replace(/\/+$/, "");
    const cleanApi = String(apiBase || "https://api.gitmapp.com").replace(/\/+$/, "");
    const key = `${version}|${cleanSite}|${cleanApi}`;
    if (kocariCache.has(key)) return kocariCache.get(key);
    const buf = buildKocariBundleZip({ version, releaseDate: RELEASE_DATE, siteUrl: cleanSite, apiBase: cleanApi });
    const art = {
      version,
      cleanSite,
      cleanApi,
      buf,
      sha256: sha256Hex(buf),
      filename: `kocari-restaurant-os-v${version}.zip`,
      contentType: "application/zip",
    };
    kocariCache.clear();
    kocariCache.set(key, art);
    return art;
  }

  function hasKocariAccess(user) {
    if (!user) return false;
    try { if (isAdmin(user)) return true; } catch {}
    try {
      const row = db.prepare("SELECT 1 FROM user_licenses WHERE user_id=? AND plan='kocari_app' AND status='active' LIMIT 1").get(user.id);
      return Boolean(row);
    } catch {
      return false;
    }
  }

  route("GET", "/api/ready-apps/kocari/meta", () => {
    const art = getKocariArtifact();
    return {
      ok: true,
      id: "kocari",
      productCode: "kocari-app",
      name: "Koçari · Restoran & Mutfak Yönetim Sistemi",
      priceUsd: 400,
      priceUsdCents: 40000,
      version: art.version,
      releaseDate: RELEASE_DATE,
      demoPath: "templates/kocari.html",
      modulesCount: 16,
      updatesOpen: true,
      developableInGitmapp: true,
      downloadUrl: `${art.cleanApi}/api/ready-apps/kocari/download`,
      packageFilename: art.filename,
      packageBytes: art.buf.length,
      packageSha256: art.sha256,
      requiresLicenseForDownload: true,
    };
  });

  route("GET", "/api/ready-apps/kocari/download", ({ user, res, cors }) => {
    const sendJson = (code, obj) => {
      const payload = Buffer.from(JSON.stringify(obj), "utf8");
      res.writeHead(code, {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Length": String(payload.length),
        "Cache-Control": "no-store",
        ...cors,
      });
      res.end(payload);
      return null;
    };
    if (!user) return sendJson(401, { error: "Koçari kurulum paketini indirmek için giriş yap." });
    if (!hasKocariAccess(user)) {
      return sendJson(402, { error: "Tam kurulum paketini indirmek için Koçari ($400) lisansı gerekiyor. Ücretsiz demoyu hemen deneyebilirsin." });
    }
    const art = getKocariArtifact();
    res.writeHead(200, {
      "Content-Type": art.contentType,
      "Content-Length": String(art.buf.length),
      "Content-Disposition": `attachment; filename="${art.filename}"`,
      "X-Content-Type-Options": "nosniff",
      "X-Content-SHA256": art.sha256,
      "Cache-Control": "private, no-store",
      ...cors,
    });
    res.end(art.buf);
    return null;
  });

  return { getArtifacts, getKocariArtifact, compareSemver };
}
