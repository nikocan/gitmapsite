import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import crypto from "node:crypto";
import vm from "node:vm";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";

import { unpackZip } from "./mobile-packager.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const serverFile = join(ROOT, "server/server.mjs");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const FAKE_SK = "sk_test_" + "k".repeat(20);
const WHSEC = "whsec_" + "q".repeat(24);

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
  const refunds = [];
  const s = http.createServer(async (req, res) => {
    let body = "";
    for await (const c of req) body += c;
    const f = Object.fromEntries(new URLSearchParams(body));
    const send = (o, code = 200) => {
      res.writeHead(code, { "Content-Type": "application/json" });
      res.end(JSON.stringify(o));
    };
    if (req.method === "POST" && req.url === "/v1/checkout/sessions") {
      const id = "cs_koc_" + crypto.randomBytes(4).toString("hex");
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
    if (req.method === "POST" && req.url === "/v1/refunds") {
      refunds.push(f);
      return send({ id: "re_" + crypto.randomBytes(4).toString("hex"), status: "succeeded" });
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
  return { base: "http://127.0.0.1:" + s.address().port + "/v1", sessions, refunds, close: () => s.close() };
}

test("v9.64.0 static & asset invariants: kocari.html (17 views, 3 themes), 12 WebP assets, server.mjs < 4200", () => {
  const html = readFileSync(join(ROOT, "templates/kocari.html"), "utf8");
  const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(scriptMatch, "templates/kocari.html içinde inline <script> olmalı");
  assert.doesNotThrow(() => new vm.Script(scriptMatch[1], { filename: "kocari.html" }));

  for (const fn of [
    "viewKontrol", "viewSalon", "viewPos", "viewOdeme", "viewMutfak",
    "viewKasa", "viewMenu", "viewStok", "viewRecete", "viewSatinalma",
    "viewFire", "viewRaporlar", "viewPersonel", "viewQr", "viewQrGuest",
    "viewAi", "viewAyarlar",
  ]) {
    assert.ok(html.includes(`function ${fn}(`), `Eksik Koçari görünümü: ${fn}`);
  }
  for (const theme of ['data-theme="velvet"', 'data-theme="emerald"', 'data-theme="parchment"']) {
    assert.ok(html.includes(theme), `Eksik Koçari teması: ${theme}`);
  }

  for (const asset of [
    "kocari-hero.webp", "kocari-kavurma.webp", "kocari-haslama.webp", "kocari-sarma.webp",
    "kocari-manti.webp", "kocari-pilav.webp", "kocari-muhlama.webp", "kocari-hamsi.webp",
    "kocari-corba.webp", "kocari-sutlac.webp", "kocari-laz-boregi.webp", "garson-rize-3d.webp",
  ]) {
    assert.ok(existsSync(join(ROOT, "templates/art/kocari", asset)), `Eksik WebP görsel: ${asset}`);
  }

  for (const brandAsset of [
    "kocari-logo.png", "kocari-logo.webp", "favicon.ico", "favicon-16x16.png", "favicon-32x32.png",
    "apple-touch-icon.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png",
  ]) {
    assert.ok(existsSync(join(ROOT, "templates/art/kocari", brandAsset)), `Eksik marka görseli: ${brandAsset}`);
  }

  const serverLines = readFileSync(serverFile, "utf8").split("\n").length;
  assert.ok(serverLines < 4200, `server/server.mjs 4200 satırın altında olmalı (${serverLines})`);

  const indexHtml = readFileSync(join(ROOT, "index.html"), "utf8");
  assert.match(indexHtml, /const VERSION="9\.(?:6[6-9]|[7-9]\d)\.\d+";/);
  assert.match(indexHtml, /\{v:"9\.66\.0",date:"2026-12-22",items:\[/);
});

test("v9.64.0 backend: Koçari $400 checkout, idempotent verify, licensed ZIP download, activate, havale confirm & refund revoke", async (t) => {
  const stripeMock = await fakeStripe();
  t.after(() => stripeMock.close());

  const dir = mkdtempSync(join(tmpdir(), "gm-v964-api-"));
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
  const adminOut = execFileSync(process.execPath, [serverFile, "create-admin"], { env, encoding: "utf8" });
  const adminPw = adminOut.match(/Şifre: (\S+)/)[1];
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
    return { status: r.status, json: j, headers: r.headers };
  };

  // Public info & meta
  const info = await req("GET", "/api/ready-apps/kocari");
  assert.equal(info.status, 200);
  assert.equal(info.json.product.priceUsd, 400);
  assert.equal(info.json.product.priceUsdCents, 40000);
  assert.equal(info.json.product.demoOpen, true);
  assert.equal(info.json.demoUrl, "templates/kocari.html");

  const meta = await req("GET", "/api/ready-apps/kocari/meta");
  assert.equal(meta.status, 200);
  assert.equal(meta.json.priceUsd, 400);
  assert.equal(meta.json.priceUsdCents, 40000);
  assert.equal(meta.json.requiresLicenseForDownload, true);
  assert.ok(meta.json.packageBytes > 1000);

  // Guest guards
  assert.equal((await req("POST", "/api/billing/kocari-checkout", { method: "card" })).status, 401);
  assert.equal((await req("GET", "/api/ready-apps/kocari/download")).status, 401);

  // Register two users + admin login
  const reg1 = await req("POST", "/api/auth/register", { name: "Restoran Sahibi", email: "buyer400@example.test", password: "Password123!" });
  assert.equal(reg1.status, 200);
  const tok1 = reg1.json.token;

  const reg2 = await req("POST", "/api/auth/register", { name: "İkinci Kullanıcı", email: "other@example.test", password: "Password123!" });
  assert.equal(reg2.status, 200);
  const tok2 = reg2.json.token;

  const admLogin = await req("POST", "/api/auth/login", { email: "owner@example.test", password: adminPw });
  assert.equal(admLogin.status, 200);
  const admTok = admLogin.json.token;

  // Enable Havale IBAN as admin for Havale flow
  const setRes = await req("POST", "/api/admin/billing/settings", {
    iban: "TR330006100519786457841326",
    usdIban: "TR330006100519786457841327",
    accountName: "Gitmapp Teknoloji",
    bank: "Test Bankası",
  }, admTok);
  assert.equal(setRes.status, 200);

  // Unlicensed download -> 402
  assert.equal((await req("GET", "/api/ready-apps/kocari/download", undefined, tok1)).status, 402);

  // Quote mismatch -> 409
  const badQuote = await req("POST", "/api/billing/kocari-checkout", {
    method: "card",
    currency: "usd",
    quote: { amount: 19900, currency: "usd" },
    termsAccepted: true,
  }, tok1);
  assert.equal(badQuote.status, 409);

  // Stripe $400 checkout
  const chk = await req("POST", "/api/billing/kocari-checkout", {
    method: "card",
    currency: "usd",
    quote: { amount: 40000, currency: "usd" },
    termsAccepted: true,
    billingProfile: { fullName: "Restoran Sahibi", email: "buyer400@example.test", companyName: "Lezzet Lokantası", country: "TR" },
  }, tok1);
  assert.equal(chk.status, 200);
  assert.equal(chk.json.payment.productType, "kocari_app");
  assert.equal(chk.json.payment.amount, 40000);
  assert.equal(chk.json.payment.currency, "usd");
  assert.match(chk.json.url, /^https:\/\/checkout\.stripe\.test\/cs_koc_/);

  // Mark paid in fake Stripe and verify idempotently
  const sessionId = chk.json.url.split("/").pop();
  stripeMock.sessions.get(sessionId).payment_status = "paid";
  const v1 = await req("POST", `/api/billing/payments/${chk.json.payment.id}/verify`, undefined, tok1);
  assert.equal(v1.status, 200);
  assert.equal(v1.json.payment.status, "paid");
  assert.match(v1.json.license.licenseKey, /^GM-KOC-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

  const v2 = await req("POST", `/api/billing/payments/${chk.json.payment.id}/verify`, undefined, tok1);
  assert.equal(v2.status, 200);
  assert.equal(v2.json.license.licenseKey, v1.json.license.licenseKey);

  // Licensed ZIP download + SHA-256 + entries
  const dlResp = await fetch(`${base}/api/ready-apps/kocari/download`, {
    headers: { Authorization: "Bearer " + tok1 },
  });
  assert.equal(dlResp.status, 200);
  assert.equal(dlResp.headers.get("content-type"), "application/zip");
  const zipBuf = Buffer.from(await dlResp.arrayBuffer());
  const hash = crypto.createHash("sha256").update(zipBuf).digest("hex");
  assert.equal(dlResp.headers.get("x-content-sha256"), hash);
  assert.equal(hash, meta.json.packageSha256);

  const entries = unpackZip(zipBuf);
  const names = entries.map((e) => e.name);
  for (const required of [
    "kocari-manifest.json",
    "www/index.html",
    "www/manifest.webmanifest",
    "www/favicon.ico",
    "www/favicon-32x32.png",
    "www/apple-touch-icon.png",
    "www/icon-192.png",
    "www/icon-512.png",
    "www/icon-maskable-512.png",
    "www/art/kocari/kocari-logo.webp",
    "www/art/kocari/kocari-logo.png",
    "docker/Dockerfile",
    "docker/docker-compose.yml",
    "db/schema-summary.sql",
    "KURULUM-VE-YAYIN.md",
  ]) {
    assert.ok(names.includes(required), `ZIP içinde eksik dosya: ${required}`);
  }
  const webManifest = JSON.parse(entries.find((e) => e.name === "www/manifest.webmanifest").data.toString("utf8"));
  assert.equal(webManifest.theme_color, "#c92427");
  assert.ok(Array.isArray(webManifest.icons) && webManifest.icons.some((i) => i.purpose === "maskable"));
  const manifest = JSON.parse(entries.find((e) => e.name === "kocari-manifest.json").data.toString("utf8"));
  assert.equal(manifest.priceUsd, 400);
  assert.equal(manifest.priceUsdCents, 40000);

  // License activation checks
  assert.equal((await req("POST", "/api/billing/kocari-activate", { licenseKey: "BAD-KEY" }, tok1)).status, 400);
  const actOwn = await req("POST", "/api/billing/kocari-activate", { licenseKey: v1.json.license.licenseKey }, tok1);
  assert.equal(actOwn.status, 200);
  assert.equal(actOwn.json.alreadyActive, true);
  assert.equal((await req("POST", "/api/billing/kocari-activate", { licenseKey: v1.json.license.licenseKey }, tok2)).status, 409);

  // Havale checkout + admin confirm
  const hv = await req("POST", "/api/billing/kocari-checkout", {
    method: "havale",
    currency: "usd",
    termsAccepted: true,
  }, tok2);
  assert.equal(hv.status, 200);
  assert.equal(hv.json.payment.status, "pending");
  assert.ok(hv.json.havale.iban);
  const confirmHv = await req("POST", `/api/admin/billing/payments/${hv.json.payment.id}/confirm`, { reference: "HV-TEST-400" }, admTok);
  assert.equal(confirmHv.status, 200);
  assert.equal(confirmHv.json.payment.status, "paid");
  const info2 = await req("GET", "/api/ready-apps/kocari", undefined, tok2);
  assert.equal(info2.json.owned, true);
  assert.match(info2.json.license.licenseKey, /^GM-KOC-/);

  // Admin refund revokes license -> download returns 402 again
  const refRes = await req("POST", `/api/admin/billing/payments/${chk.json.payment.id}/refund`, { note: "Test iade" }, admTok);
  assert.equal(refRes.status, 200);
  assert.equal((await req("GET", "/api/ready-apps/kocari/download", undefined, tok1)).status, 402);

  // Admin billing stats track Koçari
  const stats = await req("GET", "/api/admin/billing", undefined, admTok);
  assert.equal(stats.status, 200);
  assert.equal(stats.json.stats.kocariActive, 1);
  assert.equal(stats.json.stats.kocariRevenueUsdCents, 40000);
});

test("v9.64.0 Chrome E2E: Keşfet Hazır Uygulamalar rafı, #app/kocari, canlı demo etkileşimi, $400 modal ve 390px mobil", async (t) => {
  const chrome = findChrome();
  if (!chrome) { t.skip("Chromium bulunamadı"); return; }

  const web = http.createServer((req, res) => {
    const clean = (req.url || "/").split("?")[0];
    if (clean === "/config.js") {
      res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
      res.end(`window.GMS_CONFIG = { api: "http://127.0.0.1:${web.address().port}" };`);
      return;
    }
    if (clean === "/api/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, build: "9.64.0" }));
      return;
    }
    if (clean === "/api/ready-apps/kocari") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        product: { id: "kocari-app", slug: "kocari", title: "Koçari · Restoran & Mutfak Yönetim Sistemi", priceUsd: 400, priceUsdCents: 40000, priceTryKurus: 1420000, credits: 0, enabled: true, demoOpen: true },
        demoUrl: "templates/kocari.html",
        methods: { card: true, havale: { iban: "TR330006100519786457841326", name: "Gitmapp", bank: "Test" } },
      }));
      return;
    }
    if (clean === "/api/ready-apps/kocari/meta") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        ok: true, id: "kocari", productCode: "kocari-app", priceUsd: 400, priceUsdCents: 40000, version: "9.64.0",
        modulesCount: 16, packageFilename: "kocari-restaurant-os-v9.64.0.zip", packageBytes: 158000, packageSha256: "d".repeat(64),
        requiresLicenseForDownload: true,
      }));
      return;
    }
    if (clean === "/api/app/download/meta") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, appName: "Gitmapp", version: "9.64.0", priceUsd: 990, priceUsdCents: 99000, platforms: {} }));
      return;
    }
    if (clean === "/api/app/edition") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ product: { id: "gitmapp-app", priceUsdCents: 99000, priceTryKurus: 3514500, credits: 5000, enabled: true }, methods: { card: true, havale: null } }));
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

  const profileDir = mkdtempSync(join(tmpdir(), "gm-v964-chrome-"));
  const dbg = http.createServer();
  await new Promise((r) => dbg.listen(0, "127.0.0.1", r));
  const dbgPort = dbg.address().port;
  await new Promise((r) => dbg.close(r));

  const proc = spawn(chrome, [
    "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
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

  await cdp("Page.enable");
  await cdp("Runtime.enable");
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

  // 1) #magaza -> GitmappAppsShelf Koçari kartı
  const urlBase = `http://127.0.0.1:${web.address().port}/`;
  await cdp("Page.navigate", { url: urlBase + "#magaza" });
  await until(`document.querySelector('[data-ready-app="kocari"]')`, "Keşfet Koçari kartı");
  const shelfText = await js(`document.querySelector('[data-ready-app="kocari"]').textContent`);
  assert.match(shelfText, /\$400/);
  assert.match(shelfText, /Canlı Demoyu Dene/);

  // 2) #app/kocari -> vitrin, $400 checkout modal ve canlı demo iframe
  await js(`location.hash = "#app/kocari"`);
  await until(`document.querySelector('iframe.gm-kocari-demo-frame') && document.querySelector('iframe.gm-kocari-demo-frame').contentDocument?.querySelector('#view-root h1')`, "Koçari canlı demo iframe");

  const pageText = await js(`document.body.textContent`);
  assert.match(pageText, /Koçari RestaurantOS/);
  assert.match(pageText, /\$400/);

  // Interact inside demo iframe (wait for each async hashchange render)
  const h1Start = await js(`document.querySelector('iframe.gm-kocari-demo-frame').contentDocument.querySelector('#view-root h1')?.textContent`);
  assert.match(h1Start, /Kontrol/);

  await js(`document.querySelector('iframe.gm-kocari-demo-frame').contentDocument.querySelector('[data-go="salon"]').click()`);
  await until(`document.querySelector('iframe.gm-kocari-demo-frame').contentDocument.querySelector('#view-root h1')?.textContent?.includes('Salon')`, "Salon görünümü");

  await js(`document.querySelector('iframe.gm-kocari-demo-frame').contentDocument.querySelector('[data-go="pos/ord_s2"]').click()`);
  await until(`document.querySelector('iframe.gm-kocari-demo-frame').contentDocument.querySelector('[data-add-item="kuru-fasulye"]')`, "POS görünümü");
  await js(`(() => {
    const d = document.querySelector('iframe.gm-kocari-demo-frame').contentDocument;
    d.querySelector('[data-add-item="kuru-fasulye"]').click();
    d.querySelector('[data-act="fire-order"]').click();
    d.querySelector('[data-go="mutfak"]').click();
  })()`);
  await until(`document.querySelector('iframe.gm-kocari-demo-frame').contentDocument.querySelector('#view-root h1')?.textContent?.includes('Mutfak')`, "Mutfak KDS görünümü");

  await js(`document.querySelector('iframe.gm-kocari-demo-frame').contentWindow.location.hash = "#/qr-masa/t_s2"`);
  await until(`(() => {
    const d = document.querySelector('iframe.gm-kocari-demo-frame').contentDocument;
    return d.querySelector('.guest-shell')?.textContent?.includes('Dijital QR Menü');
  })()`, "QR Misafir Menüsü");

  // Reports & theme cycle inside iframe
  const afterReports = await js(`(() => {
    const f = document.querySelector('iframe.gm-kocari-demo-frame');
    const d = f.contentDocument;
    f.contentWindow.location.hash = "#/raporlar";
    return d.documentElement.dataset.theme;
  })()`);
  assert.equal(afterReports, "velvet");
  await until(`document.querySelector('iframe.gm-kocari-demo-frame').contentDocument.querySelector('#view-root h1')?.textContent?.includes('Raporlar')`, "Raporlar");
  const nextTheme = await js(`(() => {
    const d = document.querySelector('iframe.gm-kocari-demo-frame').contentDocument;
    d.querySelector('[data-act="cycle-theme"]').click();
    return d.documentElement.dataset.theme;
  })()`);
  assert.equal(nextTheme, "emerald");

  // Open $400 checkout modal
  await js(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('$400 · Satın Al ve Lisansla'))?.click()`);
  await until(`document.querySelector('dialog[aria-label="Koçari $400 satın alma"][open]')`, "Koçari $400 satın alma penceresi");
  await js(`document.querySelector('dialog[aria-label="Koçari $400 satın alma"] button[aria-label="Satın alma penceresini kapat"]').click()`);

  // 3) 390px mobile overflow check
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await wait(250);
  const overflow = await js(`document.documentElement.scrollWidth - window.innerWidth`);
  assert.ok(overflow <= 2, `390px mobilde yatay taşma var: ${overflow}px`);

  assert.equal(pageErrors.length, 0, `Sayfa/demo hataları: ${pageErrors.join(" | ")}`);
});
