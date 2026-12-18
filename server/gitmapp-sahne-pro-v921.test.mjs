import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import crypto from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { tmpdir } from "node:os";

const ROOT = resolve(import.meta.dirname, "..");
const serverFile = join(ROOT, "server/server.mjs");
const WHSEC = "whsec_" + "t".repeat(24);
const FAKE_SK = "sk_test_" + "k".repeat(20);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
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
      const id = "cs_pro_" + crypto.randomBytes(4).toString("hex");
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
    if (req.method === "POST" && req.url === "/v1/refunds") {
      refunds.push(f);
      return send({ id: "re_pro_1", status: "succeeded" });
    }
    if (req.url === "/v1/balance") return send({ available: [{ currency: "usd", amount: 0 }, { currency: "try", amount: 0 }] });
    send({ error: { message: "?" } }, 404);
  });
  s.listen(0, "127.0.0.1");
  await once(s, "listening");
  return { base: "http://127.0.0.1:" + s.address().port + "/v1", sessions, refunds, close: () => s.close() };
}

async function startServer(t, extraEnv = {}) {
  const dir = mkdtempSync(join(tmpdir(), "gm-v921-"));
  const env = {
    ...process.env,
    PORT: "0",
    DB_PATH: join(dir, "db"),
    ADMIN_EMAIL: "owner@example.test",
    SECRET: crypto.randomBytes(32).toString("hex"),
    GITHUB_CLIENT_ID: "",
    GOOGLE_CLIENT_ID: "",
    STRIPE_SECRET_KEY: "",
    STRIPE_WEBHOOK_SECRET: "",
    ...extraEnv,
  };
  const pw = execFileSync(process.execPath, [serverFile, "create-admin"], { env, encoding: "utf8" }).match(/Şifre: (\S+)/)[1];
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
  const base = "http://127.0.0.1:" + port;
  const req = async (method, path, body, token, headers = {}) => {
    const r = await fetch(base + "/api/" + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
        ...headers,
      },
      body: body == null ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    });
    return { status: r.status, ...(await r.json().catch(() => ({}))) };
  };
  const admin = (await req("POST", "auth/login", { email: env.ADMIN_EMAIL, password: pw })).token;
  const user1 = await req("POST", "auth/register", { email: "dev@example.test", password: crypto.randomBytes(12).toString("hex"), name: "Geliştirici" });
  const user2 = await req("POST", "auth/register", { email: "other@example.test", password: crypto.randomBytes(12).toString("hex"), name: "Diğer" });
  return { req, base, admin, user1, user2 };
}

test("v9.21.0 statik kontroller: Sahne/Pro dosyaları, sürüm 9.21.0, K2b ve Store yasal sayfaları", () => {
  const idx = readFileSync(join(ROOT, "index.html"), "utf8");
  const sahneCss = readFileSync(join(ROOT, "spectrum/gitmapp-sahne.css"), "utf8");

  assert.match(idx, /const VERSION="9\.(?:2[2-9]|[3-9]\d)\.\d+";/);
  assert.ok(idx.includes("spectrum/gitmapp-sahne.css?v=9.22.0"));
  assert.ok(idx.includes("spectrum/gitmapp-sahne.js?v=9.22.0"));
  assert.ok(idx.includes("spectrum/store-pro.js?v=9.22.0"));
  assert.doesNotMatch(sahneCss, /border-(?:left|inline-start)(?:-width)?\s*:\s*[2-9](?:\.\d+)?px/i, "K2b: kalın sol vurgu çizgisi yok");

  for (const rel of [
    "spectrum/gitmapp-sahne.js",
    "spectrum/store-pro.js",
    "spectrum/seven-pages.js",
    "spectrum/seven-workspace.js",
    "spectrum/seven-catalog.js",
    "spectrum/antigravity-workbench.js",
    "spectrum/assistant-creator.js",
    "spectrum/top-menu-drawer.js",
    "catalog/workspace-appearance.js",
  ]) {
    new Function(readFileSync(join(ROOT, rel), "utf8"));
  }

  for (const docRel of [
    "kurumsal/gizlilik.html",
    "kurumsal/kullanim-kosullari.html",
    "kurumsal/hesap-silme.html",
    "kurumsal/destek.html",
    "docs/PAZAR-VE-STORE-SATIS-PLANI.md",
  ]) {
    const abs = join(ROOT, docRel);
    assert.ok(existsSync(abs), docRel + " bulunmalı");
    assert.ok(readFileSync(abs, "utf8").length > 300, docRel + " içerikli olmalı");
  }
});

test("v9.21.0 HTTP E2E: $199 Gitmapp Pro (Stripe USD + Havale + İade), fatura profili, lisans aktivasyonu ve Sahne prefs", async (t) => {
  const stripe = await fakeStripe();
  t.after(() => stripe.close());
  const { req, admin, user1, user2 } = await startServer(t, { STRIPE_API_BASE: stripe.base });

  // 1) $199 Pro kamusal ürün bilgisi
  const proPub = await req("GET", "pro");
  assert.equal(proPub.status, 200);
  assert.equal(proPub.product.priceUsdCents, 19900);
  assert.equal(proPub.product.credits, 2000);

  // 2) Sahne, arka plan ve vurgu rengi prefs senkronizasyonu
  const prefPatch = await req("PATCH", "me/profile", {
    prefs: { sahne: "assistant", shellBg: "enerjik", shellAccent: "emerald" },
  }, user1.token);
  assert.equal(prefPatch.status, 200);
  assert.equal(prefPatch.user.prefs.sahne, "assistant");
  assert.equal(prefPatch.user.prefs.shellBg, "enerjik");
  assert.equal(prefPatch.user.prefs.shellAccent, "emerald");

  // 3) Fatura profili kaydet/oku
  const bpPut = await req("PUT", "me/billing-profile", {
    fullName: "Ada Yılmaz",
    companyName: "Yılmaz Yazılım A.Ş.",
    taxOffice: "Kadıköy",
    taxId: "1234567890",
    country: "TR",
    city: "İstanbul",
    address: "Bağdat Cad. No:10",
    email: "fatura@yilmaz.test",
    phone: "+905551112233",
  }, user1.token);
  assert.equal(bpPut.status, 200);
  assert.equal(bpPut.profile.taxId, "1234567890");
  const bpGet = await req("GET", "me/billing-profile", null, user1.token);
  assert.equal(bpGet.profile.companyName, "Yılmaz Yazılım A.Ş.");

  // 4) Yönetici Stripe + Havale TRY/USD ayarlar
  const setRes = await req("POST", "admin/billing/settings", {
    stripeSecret: FAKE_SK,
    stripeWebhook: WHSEC,
    iban: "TR33 0006 1005 1978 6457 8413 26",
    usdIban: "TR44 0006 1005 1978 6457 8413 99",
    swiftCode: "TGBATRIS",
    accountName: "Gitmapp Teknoloji",
    bank: "Garanti BBVA",
  }, admin);
  assert.equal(setRes.status, 200);

  // 5) Stripe $199 USD checkout → verify + imza doğrulamalı webhook idempotency
  const chk = await req("POST", "billing/pro-checkout", { method: "card", currency: "usd" }, user1.token);
  assert.equal(chk.status, 200);
  assert.equal(chk.payment.amount, 19900);
  assert.equal(chk.payment.currency, "usd");
  assert.equal(chk.payment.productType, "pro_license");

  const [sid, ses] = [...stripe.sessions.entries()][0];
  assert.equal(ses.currency, "usd");
  assert.equal(ses.amount_total, 19900);
  ses.payment_status = "paid";

  const v1 = await req("POST", `billing/payments/${chk.payment.id}/verify`, {}, user1.token);
  assert.equal(v1.status, 200);
  assert.equal(v1.payment.status, "paid");
  assert.match(v1.license.licenseKey, /^GM-PRO-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

  // Aynı ödeme için imzalı webhook tekrar gelirse kredi veya lisans çoğalmamalı
  const payload = JSON.stringify({
    type: "checkout.session.completed",
    data: { object: { id: sid, payment_status: "paid", amount_total: 19900, currency: "usd", mode: "payment", metadata: { payment_id: chk.payment.id }, client_reference_id: chk.payment.id, payment_intent: "pi_" + sid } },
  });
  const ts = Math.floor(Date.now() / 1000);
  const sig = "t=" + ts + ",v1=" + crypto.createHmac("sha256", WHSEC).update(ts + "." + payload).digest("hex");
  const wh = await req("POST", "payments/stripe/webhook", payload, null, { "stripe-signature": sig });
  assert.equal(wh.status, 200);

  const meAfter = await req("GET", "auth/me", null, user1.token);
  assert.equal(meAfter.user.pro.active, true);
  assert.equal(meAfter.user.pro.licenseKey, v1.license.licenseKey);
  assert.equal(meAfter.user.credits, 5 + 2000);

  // 6) İade: Pro lisans revoked olmalı ve krediler düşülmeli
  const ref = await req("POST", `admin/billing/payments/${chk.payment.id}/refund`, {}, admin);
  assert.equal(ref.status, 200);
  const meRefunded = await req("GET", "auth/me", null, user1.token);
  assert.equal(meRefunded.user.pro.active, false);
  assert.equal(meRefunded.user.pro.status, "revoked");
  assert.equal(meRefunded.user.credits, 5);

  // 7) Havale TRY Pro checkout + yönetici onayı
  const hvChk = await req("POST", "billing/pro-checkout", { method: "havale", currency: "try" }, user2.token);
  assert.equal(hvChk.status, 200);
  assert.equal(hvChk.payment.currency, "try");
  assert.equal(hvChk.havale.swiftCode, "TGBATRIS");
  await req("POST", `billing/payments/${hvChk.payment.id}/notify`, {}, user2.token);
  const hvConf = await req("POST", `admin/billing/payments/${hvChk.payment.id}/confirm`, { reference: "EFT-199" }, admin);
  assert.equal(hvConf.payment.status, "paid");
  const u2Me = await req("GET", "auth/me", null, user2.token);
  assert.equal(u2Me.user.pro.active, true);

  // 8) Boş Pro anahtarı üretme + aktivasyon + başkasının aktivasyonunda 409 + yönetici iptali
  const granted = await req("POST", "admin/billing/licenses/grant", { unassigned: true, note: "Store promo" }, admin);
  assert.equal(granted.status, 200);
  const key = granted.license.licenseKey;
  const act1 = await req("POST", "billing/pro-activate", { licenseKey: key }, user1.token);
  assert.equal(act1.status, 200);
  assert.equal(act1.license.licenseKey, key);
  const actConflict = await req("POST", "billing/pro-activate", { licenseKey: key }, user2.token);
  assert.equal(actConflict.status, 409);
  const rev = await req("POST", `admin/billing/licenses/${granted.license.id}/revoke`, { note: "Test iptal" }, admin);
  assert.equal(rev.status, 200);
  assert.equal(rev.license.status, "revoked");
});

test("v9.21.0 Chrome E2E: tek satır kompakt renk seçici, 3 Sahne modu, 5 arka plan, #pro ($199) ve 0 taşma", async (t) => {
  const chrome = findChrome();
  if (!chrome) {
    t.skip("Chromium bulunamadı");
    return;
  }
  const srv = await startServer(t);

  // Statik dosyalar + canlı /api/* proxy
  const web = http.createServer(async (req, res) => {
    const rawUrl = req.url || "/";
    const clean = rawUrl.split("?")[0];
    if (clean.startsWith("/api/")) {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const body = chunks.length ? Buffer.concat(chunks) : undefined;
      const upstream = await fetch(srv.base + rawUrl, {
        method: req.method,
        headers: {
          "content-type": req.headers["content-type"] || "application/json",
          ...(req.headers.authorization ? { authorization: req.headers.authorization } : {}),
        },
        body,
      });
      const outBuf = Buffer.from(await upstream.arrayBuffer());
      res.writeHead(upstream.status, { "Content-Type": upstream.headers.get("content-type") || "application/json" });
      res.end(outBuf);
      return;
    }
    const rel = clean === "/" ? "index.html" : clean.replace(/^\/+/, "");
    const fp = resolve(ROOT, rel);
    if (!fp.startsWith(ROOT) || !existsSync(fp)) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    res.writeHead(200, { "Content-Type": MIME[extname(fp)] || "application/octet-stream" });
    res.end(readFileSync(fp));
  });
  await new Promise((r) => web.listen(0, "127.0.0.1", r));

  const profile = mkdtempSync(join(tmpdir(), "gm-v921-chrome-"));
  const proc = spawn(chrome, [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    "--remote-debugging-port=0",
    "--user-data-dir=" + profile,
    "about:blank",
  ], { stdio: "ignore" });

  let ws;
  t.after(async () => {
    try { ws?.close(); } catch {}
    try { proc.kill("SIGTERM"); } catch {}
    web.closeAllConnections?.();
    web.close();
    await Promise.race([once(proc, "exit"), wait(800)]);
    if (proc.exitCode === null) { try { proc.kill("SIGKILL"); } catch {} }
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch {}
  });

  let devPort;
  for (let i = 0; i < 200 && !devPort && proc.exitCode === null; i++) {
    await wait(100);
    try { devPort = Number(readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]); } catch {}
  }
  assert.ok(devPort, "Chromium başlatılmalı");
  const tabs = await (await fetch("http://127.0.0.1:" + devPort + "/json/list")).json();
  ws = new WebSocket(tabs.find((tb) => tb.type === "page").webSocketDebuggerUrl);
  await once(ws, "open");
  const pending = new Map();
  const pageErrors = [];
  let seq = 0;
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.method === "Runtime.exceptionThrown") {
      pageErrors.push(m.params?.exceptionDetails?.exception?.description || m.params?.exceptionDetails?.text || "Runtime exception");
    }
    if (pending.has(m.id)) {
      const cb = pending.get(m.id);
      pending.delete(m.id);
      cb(m);
    }
  };
  const cdp = (method, params = {}) => new Promise((ok, bad) => {
    pending.set(++seq, (m) => m.error ? bad(Error(m.error.message)) : ok(m.result));
    ws.send(JSON.stringify({ method, params, id: seq }));
  });
  const js = async (expr) => {
    const r = await cdp("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const until = async (expr, msg = expr) => {
    for (let i = 0; i < 160; i++) {
      if (await js("Boolean(" + expr + ")")) return;
      await wait(120);
    }
    throw Error("Koşul sağlanmadı: " + msg + " | errors=" + JSON.stringify(pageErrors));
  };

  await cdp("Runtime.enable");
  await cdp("Page.enable");

  const siteUrl = `http://127.0.0.1:${web.address().port}`;

  // 1) Masaüstü (1440x900): Sahne geçişi, tek satır renk seçici, arka plan modları & Settings
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, mobile: false, deviceScaleFactor: 1 });
  await cdp("Page.navigate", { url: `${siteUrl}/#ana` });
  await until("document.querySelector('.gm-sahne-trigger') && document.querySelector('.gm-home-sahne-bar')");
  await js("document.querySelector('dialog.gm8-entry[open] .gm8-start')?.click()");
  await wait(200);

  // Header Sahne popover aç -> renk seçicinin yatay tek satırda kaldığını doğrula
  await js("document.querySelector('.gm-sahne-trigger').click()");
  await until("document.querySelector('.gm-sahne-popover .ag-accent-dot')");
  const deskSwatch = await js(`(() => {
    const dots = [...document.querySelectorAll('.gm-sahne-popover .ag-accent-dot')];
    const tops = dots.map(d => Math.round(d.getBoundingClientRect().top));
    const pickerH = Math.round(document.querySelector('.gm-sahne-popover .ag-accent-picker').getBoundingClientRect().height);
    return { count: dots.length, spread: Math.max(...tops) - Math.min(...tops), pickerH };
  })()`);
  assert.equal(deskSwatch.count, 5, "5 vurgu rengi olmalı");
  assert.ok(deskSwatch.spread <= 4, `Renk noktaları tek yatay satırda olmalı (spread=${deskSwatch.spread})`);
  assert.ok(deskSwatch.pickerH <= 56, `Renk seçici yüksekliği kompakt olmalı (h=${deskSwatch.pickerH})`);

  // Arka plan modlarını test et (Enerjik -> Canlı -> Eğlenceli Sahne otomatik eglenceli geçişi)
  await js(`document.querySelector('.gm-sahne-popover .gm-ap-bg-chip[title*="Plan"]').click()`);
  assert.equal(await js("document.documentElement.getAttribute('data-shell-bg')"), "enerjik");
  await js(`document.querySelector('.gm-sahne-popover .gm-ap-bg-chip[title*="uyumlu"]').click()`);
  assert.equal(await js("document.documentElement.getAttribute('data-shell-bg')"), "canli");
  await js(`document.querySelector('.gm-sahne-popover .gm-sp-close').click()`);

  // Ana sayfa Sahne sekmesinden "Asistan Oluşturucu" ve "Eğlenceli Gitmapp" seç (sv-more içinde)
  await js(`document.querySelector('details.sv-more')?.setAttribute('open', '')`);
  await js(`[...document.querySelectorAll('.gm-home-sahne-bar .gm-hs-tab')][1].click()`);
  await wait(120);
  assert.equal(await js("document.documentElement.getAttribute('data-gitmapp-sahne')"), "assistant");
  assert.match(await js("document.getElementById('home-reference-title').innerText"), /asistan/i);

  await js(`[...document.querySelectorAll('.gm-home-sahne-bar .gm-hs-tab')][2].click()`);
  await wait(120);
  assert.equal(await js("document.documentElement.getAttribute('data-gitmapp-sahne')"), "playful");
  assert.equal(await js("document.documentElement.getAttribute('data-shell-bg')"), "eglenceli");
  assert.match(await js("document.getElementById('home-reference-title').innerText"), /sahne|oyun/i);

  // Ayarlar > Görünüm penceresi
  await js(`window.dispatchEvent(new CustomEvent('gm:settings-open', { detail: { tab: 'gorunum' } }))`);
  await until("document.querySelector('.gm-sahne-settings .gm-ss-card')");
  assert.equal(await js("document.querySelectorAll('.gm-sahne-settings .gm-ss-card').length"), 3);
  assert.equal(await js("document.querySelectorAll('.gm-sahne-settings .gm-ss-bg-card').length"), 5);

  // #pro ($199) ve #paketler sayfaları
  await cdp("Page.navigate", { url: `${siteUrl}/#pro` });
  await until("document.querySelector('.gm-pro-page .gm-pro-price')");
  assert.match(await js("document.querySelector('.gm-pro-page').innerText"), /\$199/);

  await cdp("Page.navigate", { url: `${siteUrl}/#paketler` });
  await until("document.body.innerText.includes('Gitmapp Pro — $199')");

  // 2) Mobil (390x844 & 360x780): Sol çekmecedeki kompakt görünüm + renk seçici tek satır ve 0 yatay taşma
  for (const [w, h] of [[390, 844], [360, 780]]) {
    await cdp("Emulation.setDeviceMetricsOverride", { width: w, height: h, mobile: true, deviceScaleFactor: 2 });
    await cdp("Page.navigate", { url: `${siteUrl}/#ana` });
    await until("document.querySelector('.work-mobile') && document.querySelector('.home-reference-composer')");
    await js("document.querySelector('dialog.gm8-entry[open] .gm8-start')?.click()");
    await wait(200);
    assert.equal(await js("document.documentElement.scrollWidth <= window.innerWidth + 1"), true, `Ana sayfa ${w}px taşmamalı`);

    await js("document.querySelector('.work-mobile').click()");
    await until("document.querySelector('#mobile-navigation .thread-tools, #mobile-navigation .gm-compact-ap .ag-accent-dot')");
    await js("document.querySelector('#mobile-navigation .gm-compact-ap') || document.querySelector('#mobile-navigation .thread-tools')?.click()");
    await until("document.querySelector('#mobile-navigation .gm-compact-ap .ag-accent-dot')");
    await wait(160);
    const mobSwatch = await js(`(() => {
      const dots = [...document.querySelectorAll('#mobile-navigation .gm-compact-ap .ag-accent-dot')];
      const rects = dots.map(d => d.getBoundingClientRect());
      const tops = rects.map(r => Math.round(r.top));
      const maxW = Math.max(...rects.map(r => Math.round(r.width)));
      const pickerH = Math.round(document.querySelector('#mobile-navigation .gm-compact-ap .ag-accent-picker').getBoundingClientRect().height);
      return { count: dots.length, spread: Math.max(...tops) - Math.min(...tops), pickerH, maxW };
    })()`);
    assert.equal(mobSwatch.count, 5);
    assert.ok(mobSwatch.spread <= 4, `Mobil çekmece renkleri tek satırda olmalı (${w}px, spread=${mobSwatch.spread})`);
    assert.ok(mobSwatch.pickerH <= 48, `Mobil renk seçici kompakt olmalı (${w}px, h=${mobSwatch.pickerH})`);
    assert.ok(mobSwatch.maxW <= 32, `Mobil renk noktaları tam boy uzamamalı (${w}px, maxW=${mobSwatch.maxW})`);

    await cdp("Page.navigate", { url: `${siteUrl}/#pro` });
    await until("document.querySelector('.gm-pro-page .gm-pro-price')");
    await wait(160);
    assert.equal(await js("document.documentElement.scrollWidth <= window.innerWidth + 1"), true, `#pro ${w}px taşmamalı`);
  }

  assert.deepEqual(pageErrors, [], "Tarayıcıda çalışma zamanı hatası olmamalı");
});
