import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import crypto from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { registerAppDistribution } from "./app-distribution.mjs";
import { unpackZip } from "./mobile-packager.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const serverFile = join(ROOT, "server/server.mjs");
const shotDir = join(ROOT, "validation/screens/v952");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const FAKE_SK = "sk_test_" + "m".repeat(20);
const WHSEC = "whsec_" + "w".repeat(24);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".mp4": "video/mp4",
  ".vtt": "text/vtt; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
};

function findChrome() {
  for (const bin of [process.env.CHROME, "google-chrome", "chromium", "chromium-browser", "/usr/bin/chromium", "/usr/bin/google-chrome"]) {
    if (!bin) continue;
    if (bin.startsWith("/") && existsSync(bin)) return bin;
    if (!bin.startsWith("/")) {
      for (const p of (process.env.PATH || "").split(":")) {
        const full = join(p, bin);
        if (existsSync(full)) return full;
      }
    }
  }
  return null;
}

async function fakeStripe() {
  const sessions = new Map();
  const s = http.createServer(async (req, res) => {
    let body = "";
    for await (const c of req) body += c;
    const f = Object.fromEntries(new URLSearchParams(body));
    const send = (o, code = 200) => {
      res.writeHead(code, { "Content-Type": "application/json" });
      res.end(JSON.stringify(o));
    };
    if (req.method === "POST" && req.url === "/v1/checkout/sessions") {
      const id = "cs_app_" + crypto.randomBytes(4).toString("hex");
      sessions.set(id, {
        id,
        amount_total: +f["line_items[0][price_data][unit_amount]"],
        payment_status: "unpaid",
        status: "open",
        mode: f.mode,
        currency: f["line_items[0][price_data][currency]"],
        metadata: { payment_id: f["metadata[payment_id]"], product_type: f["metadata[product_type]"] || "" },
        client_reference_id: f.client_reference_id,
      });
      return send({ id, url: "https://checkout.stripe.test/" + id });
    }
    const m = req.url.match(/^\/v1\/checkout\/sessions\/(.+)$/);
    if (m) {
      const x = sessions.get(decodeURIComponent(m[1]));
      return x ? send({ ...x, payment_intent: "pi_" + x.id }) : send({ error: { message: "yok" } }, 404);
    }
    send({ error: { message: "?" } }, 404);
  });
  s.listen(0, "127.0.0.1");
  await once(s, "listening");
  return { base: "http://127.0.0.1:" + s.address().port + "/v1", sessions, close: () => s.close() };
}

test("v9.52.0 app-distribution: meta ($990), live update feed (/api/app/updates), and developable ZIP bundle", async (t) => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE server_settings(k TEXT PRIMARY KEY, v TEXT NOT NULL)");
  t.after(() => db.close());

  const routes = new Map();
  registerAppDistribution({
    db,
    route: (m, p, fn) => routes.set(`${m} ${p}`, fn),
    siteUrl: "https://gitmapp.com",
    apiBase: "https://api.gitmapp.com",
    buildVersion: () => "9.52.0",
    encKey: (s) => "enc:" + s,
    decKey: (s) => String(s).replace(/^enc:/, ""),
  });

  const meta = await routes.get("GET /api/app/download/meta")({ req: {}, res: null, cors: {}, url: new URL("https://api.gitmapp.com/api/app/download/meta") });
  assert.equal(meta.priceUsd, 990);
  assert.equal(meta.priceUsdCents, 99000);
  assert.equal(meta.updatesOpen, true);
  assert.equal(meta.developableInGitmapp, true);
  assert.equal(meta.updateFeedUrl, "https://api.gitmapp.com/api/app/updates");
  assert.ok(meta.platforms.developableBundle);

  const updOld = await routes.get("GET /api/app/updates")({ url: new URL("https://api.gitmapp.com/api/app/updates?current=9.51.0") });
  assert.equal(updOld.ok, true);
  assert.equal(updOld.latestVersion, "9.52.0");
  assert.equal(updOld.updateAvailable, true);
  assert.equal(updOld.updatesOpen, true);
  assert.equal(updOld.developableInGitmapp, true);

  const updSame = await routes.get("GET /api/app/updates")({ url: new URL("https://api.gitmapp.com/api/app/updates?current=9.52.0") });
  assert.equal(updSame.updateAvailable, false);

  let status = 0;
  let headers = {};
  let body = Buffer.alloc(0);
  const res = {
    writeHead(code, hdrs) {
      status = code;
      headers = Object.fromEntries(Object.entries(hdrs || {}).map(([k, v]) => [k.toLowerCase(), v]));
    },
    end(chunk) { body = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk || ""); },
  };
  await routes.get("GET /api/app/download/gitmapp-developable-bundle.zip")({ req: {}, res, cors: {}, url: new URL("https://api.gitmapp.com/api/app/download/gitmapp-developable-bundle.zip") });
  assert.equal(status, 200);
  assert.equal(headers["content-type"], "application/zip");
  assert.match(headers["content-disposition"], /gitmapp-v9\.52\.0-developable\.zip/);
  const hash = crypto.createHash("sha256").update(body).digest("hex");
  assert.equal(headers["x-content-sha256"], hash);
  assert.equal(hash, meta.platforms.developableBundle.sha256);

  const entries = unpackZip(body);
  const names = entries.map((e) => e.name);
  for (const required of ["gitmapp-manifest.json", "www/index.html", "www/manifest.webmanifest", "www/sw.js", "assets/icon-192.png", "assets/icon-512.png", "GUNCELLEME-VE-GELISTIRME.md"]) {
    assert.ok(names.includes(required), `ZIP içinde eksik dosya: ${required}`);
  }
  const manifest = JSON.parse(entries.find((e) => e.name === "gitmapp-manifest.json").data.toString("utf8"));
  assert.equal(manifest.priceUsd, 990);
  assert.equal(manifest.priceUsdCents, 99000);
  assert.equal(manifest.updatesOpen, true);
  assert.equal(manifest.developableInGitmapp, true);
  assert.equal(manifest.updateChannel, "stable");
});

test("v9.52.0 payments: $990 app_edition checkout, idempotent finalize (GM-APP key + 5000 credits), and license activation", async (t) => {
  const stripeMock = await fakeStripe();
  t.after(() => stripeMock.close());

  const dir = mkdtempSync(join(tmpdir(), "gm-v952-api-"));
  const env = {
    ...process.env,
    PORT: "0",
    DB_PATH: join(dir, "db"),
    ADMIN_EMAIL: "owner@example.test",
    SECRET: crypto.randomBytes(32).toString("hex"),
    STRIPE_SECRET_KEY: FAKE_SK,
    STRIPE_WEBHOOK_SECRET: WHSEC,
    STRIPE_API_BASE: stripeMock.base,
  };
  execFileSync(process.execPath, [serverFile, "create-admin"], { env, encoding: "utf8" });
  const child = spawn(process.execPath, [serverFile], { env, stdio: ["ignore", "pipe", "pipe"] });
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
  const port = await new Promise((resolvePort, reject) => {
    let out = "";
    const timer = setTimeout(() => reject(new Error("API başlamadı: " + stderr)), 10000);
    child.stdout.on("data", (d) => {
      out += d.toString();
      const m = out.match(/API :(\d+)/);
      if (m) { clearTimeout(timer); resolvePort(m[1]); }
    });
  });
  const base = `http://127.0.0.1:${port}`;
  const req = async (method, path, body, token) => {
    const r = await fetch(base + path, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const j = await r.json().catch(() => ({}));
    return { status: r.status, json: j };
  };

  const ed = await req("GET", "/api/app/edition");
  assert.equal(ed.status, 200);
  assert.equal(ed.json.product.id, "gitmapp-app");
  assert.equal(ed.json.product.priceUsdCents, 99000);
  assert.equal(ed.json.product.credits, 5000);
  assert.equal(ed.json.product.updatesOpen, true);
  assert.equal(ed.json.product.developableInGitmapp, true);

  const reg = await req("POST", "/api/auth/register", { name: "Test Alıcı", email: "buyer990@example.test", password: "Password123!" });
  assert.equal(reg.status, 200);
  const token = reg.json.token;

  const chk = await req("POST", "/api/billing/app-edition-checkout", {
    method: "card",
    currency: "usd",
    quote: { amount: 99000, currency: "usd" },
    termsAccepted: true,
    billingProfile: { fullName: "Test Alıcı", email: "buyer990@example.test", country: "TR" },
  }, token);
  assert.equal(chk.status, 200);
  assert.equal(chk.json.payment.productType, "app_edition");
  assert.equal(chk.json.payment.amount, 99000);
  assert.equal(chk.json.payment.currency, "usd");
  assert.match(chk.json.url, /^https:\/\/checkout\.stripe\.test\/cs_app_/);

  const sessionId = chk.json.url.split("/").pop();
  const ses = stripeMock.sessions.get(sessionId);
  ses.payment_status = "paid";

  const v1 = await req("POST", `/api/billing/payments/${chk.json.payment.id}/verify`, undefined, token);
  assert.equal(v1.status, 200);
  assert.equal(v1.json.payment.status, "paid");
  assert.match(v1.json.license.licenseKey, /^GM-APP-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

  const edAfter1 = await req("GET", "/api/app/edition", undefined, token);
  const balAfter1 = edAfter1.json.balance;
  assert.ok(balAfter1 >= 5000);

  // Tekrar verify çağrısı idempotent olmalı (çift kredi/lisans yok)
  const v2 = await req("POST", `/api/billing/payments/${chk.json.payment.id}/verify`, undefined, token);
  assert.equal(v2.status, 200);
  assert.equal(v2.json.license.licenseKey, v1.json.license.licenseKey);
  const edAfter2 = await req("GET", "/api/app/edition", undefined, token);
  assert.equal(edAfter2.json.balance, balAfter1);

  // Aktivasyon aynı kullanıcı için alreadyActive döndürmeli
  const act = await req("POST", "/api/billing/app-edition-activate", { licenseKey: v1.json.license.licenseKey }, token);
  assert.equal(act.status, 200);
  assert.equal(act.json.alreadyActive, true);
});

test("v9.52.0 Chrome E2E: Keşfet Gitmapp ($990) video banner ve #app/gitmapp App Store / Play Store vitrini", async (t) => {
  const chrome = findChrome();
  if (!chrome) { t.skip("Chromium bulunamadı"); return; }

  for (const name of ["screen-discover-dark.jpg", "screen-oti-plan.jpg", "screen-template-detail.jpg", "screen-discover-light.jpg", "screen-mobile-oti.jpg", "screen-mobile-discover.jpg"]) {
    assert.ok(existsSync(join(ROOT, "catalog/gitmapp-store", name)), `Eksik ekran görüntüsü: ${name}`);
  }

  mkdirSync(shotDir, { recursive: true });
  const web = http.createServer((req, res) => {
    const clean = (req.url || "/").split("?")[0];
    if (clean === "/config.js") {
      res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
      res.end(`window.GMS_CONFIG = { api: "http://127.0.0.1:${web.address().port}" };`);
      return;
    }
    if (clean === "/api/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, build: "9.52.0" }));
      return;
    }
    if (clean === "/api/app/download/meta") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        ok: true, appName: "Gitmapp", packageId: "com.gitmapp.studio", version: "9.52.0", priceUsd: 990, priceUsdCents: 99000, updatesOpen: true, developableInGitmapp: true,
        platforms: {
          androidApk: { url: "/api/app/download/gitmapp-android.apk", bytes: 48120, sha256: "a".repeat(64) },
          iosProfile: { url: "/api/app/download/gitmapp-ios.mobileconfig", bytes: 19400, sha256: "b".repeat(64) },
          developableBundle: { url: "/api/app/download/gitmapp-developable-bundle.zip", bytes: 245000, sha256: "c".repeat(64) },
        }
      }));
      return;
    }
    if (clean === "/api/app/updates") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, latestVersion: "9.52.0", updateAvailable: false, updatesOpen: true, developableInGitmapp: true }));
      return;
    }
    if (clean === "/api/app/edition") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        product: { id: "gitmapp-app", title: "Gitmapp Uygulaması · Tam Sürüm", priceUsdCents: 99000, priceTryKurus: 3514500, credits: 5000, enabled: true, updatesOpen: true, developableInGitmapp: true },
        methods: { card: true, havale: { iban: "TR000000", name: "Gitmapp", bank: "Test" } }
      }));
      return;
    }
    if (clean.startsWith("/api/")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ apps: [], items: [], models: [], user: null }));
      return;
    }
    const rel = clean === "/" ? "index.html" : clean.replace(/^\/+/, "");
    const fp = resolve(ROOT, rel);
    if (!fp.startsWith(ROOT) || !existsSync(fp)) { res.writeHead(404); res.end("not found"); return; }
    res.writeHead(200, { "Content-Type": MIME[extname(fp)] || "application/octet-stream" });
    res.end(readFileSync(fp));
  });
  await new Promise((r) => web.listen(0, "127.0.0.1", r));

  const profileDir = mkdtempSync(join(tmpdir(), "gm-v952-chrome-"));
  const dbg = http.createServer();
  await new Promise((r) => dbg.listen(0, "127.0.0.1", r));
  const dbgPort = dbg.address().port;
  await new Promise((r) => dbg.close(r));

  const proc = spawn(chrome, [
    "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
    "--autoplay-policy=no-user-gesture-required",
    `--remote-debugging-port=${dbgPort}`,
    `--user-data-dir=${profileDir}`,
    "about:blank",
  ], { stdio: "ignore" });

  t.after(async () => {
    try { proc.kill("SIGTERM"); } catch {}
    await Promise.race([once(proc, "exit").catch(() => {}), wait(1200)]);
    if (proc.exitCode === null) {
      try { proc.kill("SIGKILL"); } catch {}
      await Promise.race([once(proc, "exit").catch(() => {}), wait(800)]);
    }
    web.close();
    try { rmSync(profileDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 150 }); } catch {}
  });

  let wsUrl = "";
  for (let i = 0; i < 60 && !wsUrl; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${dbgPort}/json/list`);
      const list = await r.json();
      wsUrl = list.find((x) => x.type === "page")?.webSocketDebuggerUrl || "";
    } catch {}
    if (!wsUrl) await wait(150);
  }
  assert.ok(wsUrl, "Chrome CDP bağlantısı kurulamadı");

  const ws = new WebSocket(wsUrl);
  await once(ws, "open");
  let seq = 0;
  const pending = new Map();
  const pageErrors = [];
  ws.addEventListener("message", (ev) => {
    const msg = JSON.parse(String(ev.data));
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
    } else if (msg.method === "Runtime.exceptionThrown") {
      pageErrors.push(msg.params?.exceptionDetails?.text || "Runtime exception");
    }
  });
  const cdp = (method, params = {}) => new Promise((res, rej) => {
    const id = ++seq;
    pending.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const js = async (expression) => {
    const out = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (out.exceptionDetails) throw new Error(out.exceptionDetails.text + " :: " + (out.exceptionDetails.exception?.description || ""));
    return out.result?.value;
  };
  const until = async (expr, label, ms = 12000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await js(`Boolean(${expr})`)) return;
      await wait(120);
    }
    throw new Error("Timeout: " + label);
  };
  const waitImages = async (selector) => {
    await js(`(async () => {
      const imgs = [...document.querySelectorAll(${JSON.stringify(selector)})];
      for (const img of imgs) if (img.loading === 'lazy') img.loading = 'eager';
      await Promise.all(imgs.map(img => img.complete ? null : new Promise(r => {
        img.addEventListener('load', r, { once: true });
        img.addEventListener('error', r, { once: true });
        setTimeout(r, 4000);
      })));
      await Promise.all(imgs.map(img => img.decode ? img.decode().catch(() => {}) : null));
    })()`);
  };
  const saveShot = async (name) => {
    await wait(300);
    const { data } = await cdp("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(shotDir, name), Buffer.from(data, "base64"));
  };

  await cdp("Page.enable");
  await cdp("Runtime.enable");
  const baseUrl = `http://127.0.0.1:${web.address().port}`;

  // 1) Keşfet (#magaza) — Koyu & Açık Masaüstü
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, mobile: false, deviceScaleFactor: 2 });
  await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] });
  await cdp("Page.navigate", { url: `${baseUrl}/#magaza` });
  await until("document.querySelector('.gm-gmapp-banner video')", "Keşfet Gitmapp video banner");
  await js("window.GitmappAppearance?.setPreference?.('dark'); window.scrollTo(0, 0);");
  await waitImages(".gm-gmapp-banner img, .gm-es-discover-stage img");
  const bannerCheck = await js(`(() => {
    const v = document.querySelector('.gm-gmapp-banner video');
    const txt = document.querySelector('.gm-gmapp-banner')?.textContent || '';
    return {
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      hasVideo: !!v,
      width: v?.getAttribute('width'),
      height: v?.getAttribute('height'),
      hasPoster: !!v?.getAttribute('poster'),
      hasPrice: txt.includes('$990'),
      hasUpdates: txt.includes('Güncellemelere Açık'),
      hasDev: txt.includes('Geliştirilebilir'),
    };
  })()`);
  assert.equal(bannerCheck.overflow, false, "Keşfet banner 1440px taşmamalı");
  assert.equal(bannerCheck.hasVideo, true);
  assert.equal(bannerCheck.width, "1280");
  assert.equal(bannerCheck.height, "720");
  assert.equal(bannerCheck.hasPoster, true);
  assert.equal(bannerCheck.hasPrice, true);
  assert.equal(bannerCheck.hasUpdates, true);
  assert.equal(bannerCheck.hasDev, true);
  await saveShot("kesfet-gitmapp-banner-dark.png");

  await js("window.GitmappAppearance?.setPreference?.('light'); window.scrollTo(0, 0);");
  await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
  await saveShot("kesfet-gitmapp-banner-light.png");

  // 2) #app/gitmapp — Apple Store / Play Store Vitrin Sayfası
  await js("window.GitmappAppearance?.setPreference?.('dark');");
  await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] });
  await js("[...document.querySelectorAll('.gm-gmapp-banner button')].find(b => b.textContent.includes('Tanıtım Sayfası')).click()");
  await until("document.querySelector('.gm-appstore .gm-gas-track figure')", "Gitmapp vitrin sayfası");
  await waitImages(".gm-appstore img");
  const pageCheck = await js(`(() => ({
    overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
    metaCount: document.querySelectorAll('.gm-appstore-meta > div').length,
    slideCount: document.querySelectorAll('.gm-gas-track figure').length,
    brokenImgs: [...document.querySelectorAll('.gm-appstore img')].filter(i => i.naturalWidth === 0).map(i => i.src),
    featCount: document.querySelectorAll('.gm-gas-feat-card').length,
    dlCount: document.querySelectorAll('.gm-gas-dl-card').length,
    has990: document.querySelector('.gm-appstore').textContent.includes('$990'),
  }))()`);
  assert.equal(pageCheck.overflow, false, "Vitrin sayfası 1440px taşmamalı");
  assert.equal(pageCheck.metaCount, 6);
  assert.equal(pageCheck.slideCount, 6);
  assert.deepEqual(pageCheck.brokenImgs, []);
  assert.equal(pageCheck.featCount, 8);
  assert.equal(pageCheck.dlCount, 4);
  assert.equal(pageCheck.has990, true);
  await saveShot("gitmapp-store-page-desktop-dark.png");

  // Ekran görüntüleri & özellikler bölümü
  await js("document.querySelector('.gm-gas-track')?.scrollIntoView({ block: 'center', behavior: 'instant' })");
  await wait(250);
  await saveShot("gitmapp-store-page-screens-dark.png");

  // Lightbox aç & kapat
  await js("document.querySelector('.gm-gas-shot-btn').click()");
  await until("document.querySelector('.gm-gas-dialog[open] .gm-gas-lightbox-img')", "Ekran görüntüsü lightbox açılmalı");
  await js("document.querySelector('.gm-gas-dialog[open] button[aria-label=\"Önizlemeyi kapat\"]').click()");
  await until("!document.querySelector('.gm-gas-dialog[open]')", "Lightbox kapanmalı");

  // Canlı güncelleme denetimi
  await js("[...document.querySelectorAll('.gm-appstore button')].find(b => b.textContent.includes('Güncellemeleri Denetle')).click()");
  await until("document.querySelector('.gm-gas-upd-status').textContent.includes('güncel')", "Güncelleme durumu görünmeli");

  // Aydınlık görünüm
  await js("window.GitmappAppearance?.setPreference?.('light'); window.scrollTo(0, 0);");
  await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
  await saveShot("gitmapp-store-page-light.png");

  // Mobil 390px & 360px taşma kontrolü
  await js("window.GitmappAppearance?.setPreference?.('dark'); window.scrollTo(0, 0);");
  await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] });
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, mobile: true, deviceScaleFactor: 2 });
  await wait(250);
  assert.equal(await js("document.documentElement.scrollWidth <= window.innerWidth + 1"), true, "Vitrin 390px taşmamalı");
  await saveShot("gitmapp-store-page-mobile-390.png");

  await cdp("Emulation.setDeviceMetricsOverride", { width: 360, height: 780, mobile: true, deviceScaleFactor: 2 });
  await wait(200);
  assert.equal(await js("document.documentElement.scrollWidth <= window.innerWidth + 1"), true, "Vitrin 360px taşmamalı");

  // "Gitmapp’te Geliştir" → Stüdyo'da düzenlenebilir proje açılmalı
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, mobile: false, deviceScaleFactor: 2 });
  await js("[...document.querySelectorAll('.gm-appstore-header button')].find(b => b.textContent.includes('Gitmapp’te Geliştir')).click()");
  await until("location.hash.includes('studio')", "Gitmapp Stüdyo’ya geçmeli");

  assert.deepEqual(pageErrors, [], "Tarayıcıda çalışma hatası olmamalı");
});
