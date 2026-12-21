// v9.60.0 kabul: Yayın Merkezi › Hosting & VPS › Sunucu Bağla (masaüstü + telefon).
// Gerçek API sunucusu anahtar ve VPS uçlarını yanıtlar; kurulum akışı (SSE) tarayıcıda zamanlı olaylarla taklit edilir,
// çünkü test ortamında Docker/systemd kurulumu yapılamaz. Sunucu tarafı akış server/server-connect.test.mjs'te test edilir.
// Çalıştır: node tools/acceptance/v9600-server-connect.mjs  (CDN erişimi yoksa GM_CDN_DIR=npm pack çıktısı klasörü)
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import os from "node:os";
const pw = createRequire(import.meta.url)("playwright");
const REPO = new URL("../..", import.meta.url).pathname, SP = fs.mkdtempSync(path.join(os.tmpdir(), "gm-v9600-")), SHOTS = path.join(REPO, "validation/screens/v9600"), CDN = process.env.GM_CDN_DIR || "";
fs.mkdirSync(SHOTS, { recursive: true });
const ok = (c, m) => { if (!c) { console.error("HATA:", m); process.exitCode = 1 } else console.log("✓", m) };
const srv = spawn("node", ["server/server.mjs"], { cwd: REPO, env: { ...process.env, PORT: "8811", DB_PATH: SP + "/db", SECRET: "x".repeat(40), SITE_URL: "http://localhost:8810", CORS_EXTRA: "http://localhost:8810" }, stdio: "ignore" });
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png" };
const st = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split("?")[0]); if (p === "/") p = "/index.html"; if (p === "/config.js") { r.writeHead(200, { "content-type": "text/javascript" }); return r.end('window.GMS_CONFIG={api:"http://localhost:8811"}') } fs.readFile(path.join(REPO, p), (e, b) => { if (e) { r.writeHead(404); return r.end() } r.writeHead(200, { "content-type": mime[path.extname(p)] || "application/octet-stream" }); r.end(b) }) }).listen(8810);
await new Promise(r => setTimeout(r, 2500));
const api = async (m, p, b, t) => { const r = await fetch("http://localhost:8811" + p, { method: m, headers: { "content-type": "application/json", ...(t ? { authorization: "Bearer " + t } : {}) }, body: b ? JSON.stringify(b) : undefined }); return [r.status, await r.json()] };
const [, a] = await api("POST", "/api/auth/register", { email: "sunucu@test.tr", password: "parola1234", termsAccepted: true });
await api("POST", "/api/apps", { title: "Kafe Sipariş", html: "<html><body>x</body></html>" }, a.token);
const [kst, key] = await api("GET", "/api/server-connect/key", null, a.token);
ok(kst === 200 && /^ssh-rsa /.test(key.publicKey), "API: Gitmapp erişim anahtarı üretildi");

// Kurulum akışını zamanlı SSE olaylarıyla taklit eden fetch sarmalayıcısı.
const fakeRun = () => {
  const realFetch = window.fetch.bind(window);
  window.__scPause = false;
  window.fetch = (url, opt) => {
    if (!String(url).includes("/api/server-connect/run")) return realFetch(url, opt);
    const body = JSON.parse(opt.body || "{}");
    const enc = new TextEncoder();
    const evs = [
      [1, { type: "step", step: 1, status: "running", detail: "Adres kontrol ediliyor" }],
      [300, { type: "step", step: 1, status: "done", detail: "root@" + body.host + ":22" }],
      [200, { type: "step", step: 2, status: "running", detail: "Anahtar parmak izi SHA256:abc" }],
      [300, { type: "step", step: 2, status: "done", detail: "Sunucuna eklediğin anahtar kullanılacak" }],
      [200, { type: "step", step: 3, status: "running", detail: "SSH ile bağlanılıyor" }],
      [300, { type: "step", step: 3, status: "done", detail: "Bağlandı · ubuntu 24.04" }],
      [200, { type: "step", step: 4, status: "running", detail: "Bu adım birkaç dakika sürebilir", pct: 2 }],
      [100, { type: "log", line: "==> 1/6 Temel sistem paketleri güncelleniyor..." }],
      [200, { type: "progress", step: 4, pct: 50 }],
      [0, "PAUSE"],
      [300, { type: "log", line: "==> 6/6 gitmapp-agent systemd servisi yapılandırılıyor..." }],
      [200, { type: "step", step: 4, status: "done", detail: "Docker, Caddy ve ajan kuruldu" }],
      [200, { type: "step", step: 5, status: "running", detail: "http://" + body.host + ":9090/health" }],
      [300, { type: "step", step: 5, status: "done", detail: "Ajan yanıt veriyor · 9 proje türü" }],
      [200, { type: "step", step: 6, status: "done", detail: "Artık yayınlar bu sunucuya gider" }],
      [200, { type: "done", host: body.host, vpsIp: body.host, agentUrl: "http://" + body.host + ":9090/deploy", detect: ["node", "nextjs", "bun", "deno", "python", "php", "go", "static", "docker"] }]
    ];
    const stream = new ReadableStream({
      async start(c) {
        for (const [ms, ev] of evs) {
          await new Promise(r => setTimeout(r, ms));
          if (ev === "PAUSE") { window.__scPaused = true; while (window.__scPause) await new Promise(r => setTimeout(r, 50)); continue; }
          c.enqueue(enc.encode("data: " + JSON.stringify(ev) + "\n\n"));
        }
        c.close();
      }
    });
    return Promise.resolve(new Response(stream, { status: 200, headers: { "content-type": "text/event-stream" } }));
  };
};

const browser = await pw.chromium.launch();
const open = async (vp, reduced) => {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, reducedMotion: reduced ? "reduce" : "no-preference", hasTouch: vp.width < 600, isMobile: vp.width < 600 });
  if (CDN) await ctx.route(/unpkg\.com/, r => { const u = r.request().url(); const f = u.includes("htm@") ? "htm-3.1.1/package/dist/htm.umd.js" : u.includes("react-dom") ? "react-dom-18.3.1/package/umd/react-dom.production.min.js" : "react-18.3.1/package/umd/react.production.min.js"; r.fulfill({ path: CDN + "/" + f, contentType: "text/javascript" }) });
  await ctx.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
  const pg = await ctx.newPage(); pg.on("pageerror", e => ok(false, "sayfa hatası: " + e.message.slice(0, 160)));
  await pg.addInitScript(t => { localStorage.setItem("gms_tok", JSON.stringify(t)); localStorage.setItem("gms_seenVer", JSON.stringify("999")); }, a.token);
  await pg.addInitScript(fakeRun);
  await pg.goto("http://localhost:8810/#uygulamalarim"); await pg.waitForTimeout(3500);
  await pg.getByRole("button", { name: "Kafe Sipariş proje işlemleri" }).first().click(); await pg.waitForTimeout(300);
  await pg.getByRole("button", { name: /Yayınla \/ ayarlar/ }).first().click(); await pg.waitForTimeout(2500);
  await pg.locator("[role=tab]", { hasText: "Hosting" }).first().click(); await pg.waitForTimeout(1200);
  return [ctx, pg];
};

for (const [name, vp] of [["1280", { width: 1280, height: 900 }], ["390", { width: 390, height: 844 }]]) {
  const [ctx, pg] = await open(vp, false);
  const card = pg.locator("section.sc-card");
  ok(await card.count() === 1, name + " Sunucu Bağla kartı görünür");
  await card.scrollIntoViewIfNeeded();
  ok(await pg.locator(".sc-visual[data-phase=idle]").count() === 1, name + " bağlantı görseli boşta");
  await pg.getByRole("tab", { name: /Başka sunucu/ }).click(); await pg.waitForTimeout(400);
  ok(await pg.locator(".sc-key-cmd").textContent().then(t => t.includes(key.publicKey.split(" ")[1].slice(0, 30))), name + " anahtar komutu kullanıcının açık anahtarını içeriyor");
  const btn = pg.getByRole("button", { name: /Bağlan ve kur/ });
  ok(await btn.isDisabled(), name + " onay vermeden kurulum başlamıyor");
  await pg.getByPlaceholder("ör. 203.0.113.10").fill("203.0.113.10");
  await pg.locator(".sc-agree input").check();
  ok(!(await btn.isDisabled()), name + " onaydan sonra düğme etkin");
  await card.screenshot({ path: `${SHOTS}/sunucu-bagla-form-${name}.png` });
  await pg.evaluate(() => { window.__scPause = true; });
  await btn.click();
  await pg.waitForFunction(() => window.__scPaused === true, null, { timeout: 8000 });
  await pg.waitForTimeout(350);
  ok(await pg.locator(".sc-visual[data-phase=running]").count() === 1, name + " bağlanırken paket akışı animasyonu");
  ok(await pg.locator(".sc-step[data-state=done]").count() === 3, name + " ilk 3 adım tamamlandı");
  ok(await pg.locator(".sc-step[data-state=running] .sc-progress").count() === 1, name + " kurulum ilerleme çubuğu görünür");
  const anim = await pg.locator(".sc-step[data-state=running] .sc-step-ring").evaluate(e => getComputedStyle(e).animationName);
  ok(anim === "sc-spin", name + " çalışan adımda dönen halka");
  await pg.locator(".sc-step[data-state=running]").evaluate(e => e.scrollIntoView({ block: "center" })); await pg.waitForTimeout(250);
  await pg.screenshot({ path: `${SHOTS}/sunucu-bagla-kuruluyor-${name}.png` });
  await pg.evaluate(() => { window.__scPause = false; });
  await pg.waitForSelector(".sc-success", { timeout: 8000 }); await pg.waitForTimeout(900);
  ok(await pg.locator(".sc-step[data-state=done]").count() === 6, name + " 6 adımın hepsi tamamlandı");
  ok(await pg.locator(".sc-chip").count() === 9, name + " tanınan 9 proje türü listelendi");
  ok(await pg.locator(".sc-visual[data-phase=done]").count() === 1, name + " bağlantı çizgisi doldu");
  ok(await pg.getByLabel("Sunucu IP adresi").inputValue() === "203.0.113.10", name + " yayın formuna IP otomatik yazıldı");
  ok(/kayıtlı/.test(await pg.locator("#pc-vps-form").textContent()), name + " webhook sırrı kayıtlı görünüyor");
  ok(await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, name + " yatay taşma yok");
  await pg.locator(".sc-success").evaluate(e => e.scrollIntoView({ block: "center" })); await pg.waitForTimeout(300);
  await pg.screenshot({ path: `${SHOTS}/sunucu-bagla-tamam-${name}.png` });
  await pg.getByRole("button", { name: /Yayınlamaya geç/ }).click(); await pg.waitForTimeout(800);
  const formTop = await pg.locator("#pc-vps-form").evaluate(e => e.getBoundingClientRect().top);
  ok(formTop < vp.height, name + " Yayınlamaya geç formu görünür alana getiriyor");
  await ctx.close();
}
{ // Hareketi azalt tercihi
  const [ctx, pg] = await open({ width: 1280, height: 900 }, true);
  const dur = await pg.locator(".sc-link-base").evaluate(e => getComputedStyle(e).animationDuration);
  ok(parseFloat(dur) < 0.01, "hareketi azalt: animasyonlar kapalı (" + dur + ")");
  await ctx.close();
}
await browser.close(); srv.kill(); st.close(); fs.rmSync(SP, { recursive: true, force: true });
