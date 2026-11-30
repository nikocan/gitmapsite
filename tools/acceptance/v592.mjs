// v5.92 kabul testi: Tek kapı — misafir sağ üstten kaydolur, giriş yapınca Başlangıç = Stüdyo, tek kutuyla 3 adımda
// ilk uygulama; sade sol menü, sekmeli Keşfet, + menüsüne taşınan bağlantılar.
import http from "node:http";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SHOTS = join(ROOT, "validation/screens/v592"); mkdirSync(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp" };
const ok = (c, m) => { console.log((c ? "✔ " : "✘ ") + m); if (!c) process.exitCode = 1; };
const listen = async (s, port = 0) => { s.listen(port, "127.0.0.1"); await once(s, "listening"); return s.address().port; };
const freePort = async () => { const s = http.createServer(); const p = await listen(s); s.close(); await once(s, "close"); return p; };
// Bilerek kusurlu sayfa: JavaScript hatası → eskiden otomatik düzeltme kendiliğinden ikinci istek gönderirdi
const PAGE = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Makas</title><style>body{margin:0;font-family:system-ui;background:#fff;color:#111}main{padding:24px}</style></head><body><main><h1>Makas Kuaför</h1><p>Randevu al, hizmetleri incele.</p><button>Randevu</button></main><script>undefinedFn()</script></body></html>`;
let aiCalls = 0;
const ai = http.createServer(async (req, res) => { let b = ""; for await (const c of req) b += c; res.writeHead(200, { "Content-Type": "application/json" });
  if (req.url.endsWith("/models")) return res.end(JSON.stringify({ data: [{ id: "claude-sonnet-5-5" }] }));
  aiCalls++; res.end(JSON.stringify({ choices: [{ message: { content: PAGE }, finish_reason: "stop" }], usage: { prompt_tokens: 900, completion_tokens: 200, total_tokens: 1100 } })); });
const aiPort = await listen(ai);
const dir = mkdtempSync(join(tmpdir(), "gitmapp-v591-")); const apiPort = await freePort(), webPort = await freePort();
const apiBase = "http://127.0.0.1:" + apiPort, webBase = "http://127.0.0.1:" + webPort;
const env = { ...process.env, PORT: String(apiPort), DB_PATH: join(dir, "db"), SECRET: randomBytes(32).toString("hex"), ADMIN_EMAIL: "y@gitmapp.test", SITE_URL: webBase, CORS_EXTRA: webBase, API_URL: apiBase, GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", AI_BASE: "http://127.0.0.1:" + aiPort + "/v1", AI_KEY: "k-test-123456789012", AI_MODEL: "", AI_MODELS: "claude-sonnet-5-5", AI_FALLBACKS: "", ANTHROPIC_API_KEY: "", OPENROUTER_API_KEY: "", AI_PROFILE_AUTO: "0", SIGNUP_CREDITS: "200" };
const adminPw = execFileSync(process.execPath, [join(ROOT, "server/server.mjs"), "create-admin"], { env, encoding: "utf8" }).match(/Şifre: (\S+)/)[1];
const api = spawn(process.execPath, [join(ROOT, "server/server.mjs")], { env, stdio: ["ignore", "pipe", "inherit"] }); await once(api.stdout, "data");
const web = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/config.js") { res.writeHead(200, { "Content-Type": "text/javascript" }); return res.end(`window.GMS_CONFIG={api:${JSON.stringify(apiBase)}};`); } if (p === "/sw.js") { res.writeHead(404); return res.end(); } if (p.endsWith("/")) p += "index.html"; const f = normalize(join(ROOT, p)); if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": MIME[extname(f)] || "application/octet-stream" }); res.end(readFileSync(f)); });
await listen(web, webPort);
const post = async (path, body, t) => (await fetch(apiBase + "/api/" + path, { method: "POST", headers: { "Content-Type": "application/json", ...(t ? { Authorization: "Bearer " + t } : {}) }, body: JSON.stringify(body) })).json();
const offline = async (ctx) => { const d = process.env.GMS_CDN_DIR; if (!d) return;
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, body: "" }));
  await ctx.route("https://unpkg.com/**", (r) => { const m = new URL(r.request().url()).pathname.match(/^\/([^@/]+)@([^/]+)\/(.+)$/); const f = m && join(d, m[1] + "-" + m[2], m[3]); return f && existsSync(f) ? r.fulfill({ status: 200, contentType: "text/javascript", body: readFileSync(f) }) : r.abort(); }); };
const visible = (p, sel) => p.locator(sel).evaluateAll((els) => els.filter((e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; }).length);
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); await offline(ctx); const errs = [];
  ctx.on("page", (pg) => pg.on("pageerror", (e) => { if (!/undefinedFn/.test(e.message)) errs.push(e.message); }));
  const p = await ctx.newPage();
  await p.goto(webBase + "/#ana"); await p.evaluate(() => { for (const [k, v] of Object.entries({ seenVer: "999", nrSeen: true, vbarOff: true, installSnooze: 9e15 })) localStorage.setItem("gms_" + k, JSON.stringify(v)); });
  await p.reload(); await p.waitForTimeout(3500);
  // 1) Misafir ana sayfası
  ok(await visible(p, ".guest-auth .btn") === 2, "misafir sağ üstte Giriş yap ve Ücretsiz başla düğmelerini görüyor");
  ok(await visible(p, ".home-pill,.home-trust,.onb") === 0, "tanıtım hapı, özellik satırı ve İlk adımlar kartı yok");
  ok(/3 deneme/.test(await p.locator(".home-guest").innerText()), "kutunun altında misafir hakkı yazıyor");
  await p.screenshot({ path: join(SHOTS, "1-misafir.png") });
  // 2) Sol menü
  const nav = await p.locator("#workspace-navigation .navs > button.nav, #workspace-navigation .navs > div > button.nav").evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height > 0).map((e) => e.textContent.trim()));
  console.log("   sol menü:", nav.join(" | "));
  ok(!nav.some((t) => /^Başlangıç|^Geliştir$|Şablonlar|UI Kitler|Oracle/.test(t)), "sol menüde Başlangıç, Geliştir ve katalog alt öğeleri yok");
  ok(["Projeler", "Keşfet"].every((t) => nav.some((x) => x.startsWith(t))), "sol menüde Projeler ve Keşfet var (v6.2: Katalog → Keşfet)");
  // 3) Ücretsiz başla → kayıt ekranı → hesap oluştur
  const t0 = Date.now(); let clicks = 0;
  await p.locator(".guest-auth .ga-start").click(); clicks++; await p.waitForTimeout(500);
  ok(/Hesap oluştur/.test(await p.locator(".auth-h").innerText()), "Ücretsiz başla doğrudan hesap oluşturma ekranını açıyor");
  await p.locator('input[placeholder="Adınız"]').fill("Deneme Kullanıcı");
  await p.locator('input[type=email]').fill("d" + randomBytes(3).toString("hex") + "@gitmapp.test");
  await p.locator('input[type=password]').fill("parola1234");
  await p.locator(".authx button.btn", { hasText: "Hesap oluştur" }).click(); clicks++;
  await p.locator("textarea.gta").first().waitFor({ timeout: 20000 }); await p.waitForTimeout(800);
  ok(/#studio/.test(p.url()), "giriş yapınca Başlangıç yerine doğrudan Stüdyo'nun boş kutusu açılıyor");
  ok(/Merhaba Deneme, ne yapıyoruz\?/.test(await p.locator(".sx-hello").innerText()), "Stüdyo başlangıcında kişisel selam var");
  ok(await visible(p, ".sx-acts") === 0, "kutunun altındaki yan bağlantı satırı yok");
  await p.screenshot({ path: join(SHOTS, "2-tek-kapi.png") });
  // 4) İlk uygulama: bir örnek çipine bas ve gönder
  await p.locator(".sx-chip").first().click(); clicks++;
  await p.waitForFunction(() => (document.querySelector("textarea.gta")?.value || "").length > 5, null, { timeout: 5000 });
  const filled = await p.locator("textarea.gta").first().inputValue(); ok(filled.length > 5, "örnek çipi kutuyu dolduruyor");
  await p.locator("textarea.gta").first().focus(); await p.keyboard.press("Enter"); clicks++;
  await p.locator(".ws-head").waitFor({ timeout: 30000 }); await p.waitForTimeout(1500);
  ok(aiCalls >= 1 && clicks <= 4, `kayıttan ilk uygulamaya ${clicks} etkileşim (Ücretsiz başla, Hesap oluştur, örnek, gönder) · ${Math.round((Date.now() - t0) / 1000)} sn`);
  // 5) + menüsü
  await p.locator(".plusw .gatt").click(); await p.waitForTimeout(300);
  const plus = await p.locator('[role=menuitem]').evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height > 0).map((e) => e.textContent.trim()));
  ok(plus.some((t) => t.includes("Çizimden uygulama")) && plus.some((t) => t.includes("Keşfet")), "+ menüsünde Çizimden uygulama ve Keşfet var");
  await p.locator('[role=menuitem]', { hasText: "Keşfet" }).click(); await p.waitForTimeout(1200);
  const katN = await p.locator(".kat-tabs .chip").count(); ok(katN >= 10 && await p.locator(".kat-tabs").count() === 1 && await p.locator(".collection-nav").count() === 0 && await p.locator(".kat-tabs .chip", { hasText: "Elementler" }).count() === 1, "Keşfet tek sekme satırlı tek sayfa (" + katN + " sekme, Elementler dahil)");
  await p.locator(".kat-tabs .chip", { hasText: "Figma Kütüphanesi" }).click(); await p.waitForTimeout(800);
  ok(/#figma/.test(p.url()) && await p.locator(".kat-tabs .chip.on").innerText() === "Figma Kütüphanesi", "sekmeler sayfalar arasında geçiş yapıyor");
  await p.screenshot({ path: join(SHOTS, "3-katalog.png") });
  // 6) Katalog son sekmeyi hatırlıyor; Yeni çalışma pencere açmıyor
  await p.locator("#workspace-navigation button.nav", { hasText: "Projeler" }).click(); await p.waitForTimeout(600);
  await p.locator("#workspace-navigation button.nav", { hasText: "Keşfet" }).click(); await p.waitForTimeout(800);
  ok(/#figma/.test(p.url()), "Keşfet'e dönünce son bakılan sekme açılıyor");
  await p.locator(".cc-newchat").click(); await p.waitForTimeout(1500);
  ok(await visible(p, ".ns-card") === 0 && /#studio/.test(p.url()), "Yeni çalışma pencere açmadan Stüdyo'ya götürüyor");
  // 7) Daha fazla içinde Akademi
  await p.locator("#workspace-navigation button.nav.more").click(); await p.waitForTimeout(300);
  ok(await p.locator("#side-more-links button", { hasText: "Akademi" }).count() === 1, "Akademi Daha fazla menüsünde");
  await p.goto(webBase + "/#guncel"); await p.waitForTimeout(800);
  ok((await p.locator("main").innerText()).includes("Tek kapı"), "Güncellemeler sekmesinde v5.92 notu var");
  ok(errs.length === 0, "sayfa hatası yok" + (errs.length ? ": " + errs.join(" | ") : ""));
  const m = await browser.newContext({ ...devices["iPhone 13"] }); await offline(m); const mp = await m.newPage();
  await mp.goto(webBase + "/#ana"); await mp.waitForTimeout(2500); await mp.screenshot({ path: join(SHOTS, "4-telefon.png") });
  const w = await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(w <= 1, "telefonda yatay taşma yok"); await m.close();
} finally { await browser.close(); api.kill(); for (const s of [web, ai]) s.close(); rmSync(dir, { recursive: true, force: true }); }
