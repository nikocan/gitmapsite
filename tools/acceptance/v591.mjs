// v5.91 kabul testi (v6.8'de güncellendi): Sessiz Stüdyo — kendiliğinden açılan pencere ve istek yok, üst çubukta en fazla 8 kontrol,
// taşınan her araç ⋮ menüsünden çalışıyor, yüzen düğmeler yok, Asistan ve Rehber menülerden açılıyor.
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
const SHOTS = join(ROOT, "validation/screens/v591"); mkdirSync(SHOTS, { recursive: true });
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
  const tok = (await post("auth/login", { email: env.ADMIN_EMAIL, password: adminPw })).token;
  const user = (await post("auth/register", { email: "u" + randomBytes(3).toString("hex") + "@gitmapp.test", password: "parola1234" })).token;
  // 1) Yeni ziyaretçi: hiçbir şey kendiliğinden açılmıyor (eski ayarlarla gelen kullanıcı da: ghost/guide/autoFix/pilot açık kayıtlı)
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); await offline(ctx); const errs = [];
  ctx.on("page", (pg) => pg.on("pageerror", (e) => { if (!/undefinedFn/.test(e.message)) errs.push(e.message); }));
  const p = await ctx.newPage();
  await p.goto(webBase + "/#ana");
  await p.evaluate(() => { localStorage.setItem("gms_gmSettings", JSON.stringify({ ghost: true, guide: true })); localStorage.setItem("gms_autoFix", "true"); localStorage.setItem("gms_pilotUi", JSON.stringify({ open: true, min: false })); localStorage.removeItem("gms_gsV591"); });
  await p.reload(); await p.waitForTimeout(4000);
  ok(await visible(p, ".nr-hint") === 0, "“Gitmapp'te yeni misin?” balonu kendiliğinden çıkmıyor");
  ok(await visible(p, ".cp-fab") === 0 && await visible(p, ".nr-fab") === 0, "yüzen Asistan ve pusula düğmeleri yok");
  ok(await visible(p, ".modesw") === 0, "misafire Kullanıcı/Yönetici geçişi gösterilmiyor");
  const gs = await p.evaluate(() => JSON.parse(localStorage.getItem("gms_gmSettings")));
  ok(gs.ghost === false && gs.guide === false, "eski kullanıcıda hayalet imleç ve kendiliğinden açılan rehber kapatıldı");
  await p.screenshot({ path: join(SHOTS, "1-ana-sessiz.png") });

  // 2) Stüdyo: kusurlu sayfa üret; 25 sn boyunca hiçbir ek istek, pencere ya da balon yok
  await p.evaluate((t) => { for (const [k, v] of Object.entries({ tok: t, seenVer: "999", nrSeen: true, vbarOff: true, installSnooze: 9e15 })) localStorage.setItem("gms_" + k, JSON.stringify(v)); }, user);
  await p.goto(webBase + "/#studio"); await p.reload();
  await p.locator("textarea.gta").first().waitFor({ timeout: 20000 });
  ok(await visible(p, ".skd,.sk-dock,[class*=skill-dock]") === 0, "boş Stüdyo'da Beceriler öneri çubuğu yok");
  await p.locator("textarea.gta").first().fill("Kuaför randevu uygulaması"); await p.keyboard.press("Enter");
  await p.locator(".ws-head").waitFor({ timeout: 30000 }); await p.waitForTimeout(3000);
  const after = aiCalls; await p.waitForTimeout(25000);
  ok(aiCalls === after, `sorunlu sayfada otomatik düzeltme kendiliğinden istek göndermedi (istek: ${after} → ${aiCalls})`);
  ok(await visible(p, ".plt-win,.plt,[class*=pilot-win]") === 0, "Pilot penceresi kendiliğinden açılmadı");
  ok(await visible(p, ".lb-badge") === 0, "önizleme üstünde ikinci durum hapı yok");
  ok(await visible(p, ".swin") === 0, "“Önizlemede sorun bulundu” penceresi kendiliğinden açılmadı");
  ok(await visible(p, ".dq-flow") >= 1, "sorunlar akışta açılır “Tasarım denetimi” adımı olarak görünüyor (v6.7.1)");
  ok(await p.locator(".ws-grid.sp-on").count() === 0, "sağdaki Oturum paneli kapalı başladı");
  ok(await visible(p, ".nx-chip:not(.hot)") === 0, "istem kutusunun üstünde kendiliğinden öneri çipi yok");
  await p.screenshot({ path: join(SHOTS, "2-studyo.png") });

  // 3) Üst çubuk: görünen kontroller
  const ctl = await p.locator(".ws-head").evaluate((top) => [...top.querySelectorAll("button, input")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest(".ccpop,.histm,.pm-pop"); }).map((e) => (e.getAttribute("aria-label") || e.getAttribute("title") || e.className || e.tagName).slice(0, 40)));
  console.log("   üst çubuk:", ctl.join(" | "));
  ok(ctl.length <= 8, `üst çubukta yalnız kenar çubuğu, proje kimliği (simge, ad, ayarlar), ⋮, Dallar, Kaydet ve Yayınla: ${ctl.length}`);
  // 4) ⋮ menüsünden taşınan araçlar çalışıyor
  const more = p.locator('.ws-more > button[aria-label="Daha fazla araç"]');
  await more.click(); await p.waitForTimeout(300);
  const items = await p.locator(".ccpop .ccpop-i").evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height > 0).map((e) => e.textContent.trim()));
  console.log("   ⋮ menüsü:", items.join(" | "));
  // v6.8: tam ekran, yeni sekme ve cihaz seçimi önizleme araç çubuğuna taşındı; Proje ayarları, Dallar ve Kaydet menüye geldi
  for (const t of ["Proje ayarları", "Dallar", "Şimdi kaydet", "Sürüm geçmişi", "Yeni sohbet", "sohbetler", "Radar", "Asistan"]) ok(items.some((x) => x.includes(t)), "⋮ menüsünde: " + t);
  await p.keyboard.press("Escape"); await p.locator('.pv-bar button[aria-label="Masaüstü görünümü"]').click(); await p.waitForTimeout(500);
  ok(await p.locator("iframe.frame-d").count() >= 1, "araç çubuğu › Masaüstü görünümü önizlemeyi masaüstüne geçiriyor");
  await more.click(); await p.locator(".ccpop .ccpop-i", { hasText: "Bu projedeki sohbetler" }).click(); await p.waitForTimeout(400);
  ok(await visible(p, ".chatm") === 1, "⋮ › Bu projedeki sohbetler menüsü açılıyor");
  await p.keyboard.press("Escape"); await p.mouse.click(700, 500); await p.waitForTimeout(300);
  await more.click(); await p.locator(".ccpop .ccpop-i", { hasText: "Asistan" }).click(); await p.waitForTimeout(800);
  ok(await visible(p, ".cp-tools,.cp-t,.cp-voicebtn") >= 1, "⋮ › Asistan yan sohbeti açıyor");
  await p.screenshot({ path: join(SHOTS, "3-asistan.png") });

  // 5) Rehber hesap menüsünden açılıyor
  await p.goto(webBase + "/#ana"); await p.waitForTimeout(1500);
  await p.locator(".cc-me").click(); await p.locator(".smenu button", { hasText: "Rehber ve turlar" }).click(); await p.waitForTimeout(400);
  ok(await visible(p, ".nr-menu") === 1, "hesap menüsü › Rehber ve turlar rehber menüsünü açıyor");
  await p.screenshot({ path: join(SHOTS, "4-rehber.png") });

  // 6) Yönetici geçişi yalnız yöneticide
  const a = await browser.newContext({ viewport: { width: 1440, height: 900 } }); await offline(a); const ap = await a.newPage();
  await ap.goto(webBase + "/#ana"); await ap.evaluate((t) => localStorage.setItem("gms_tok", JSON.stringify(t)), tok); await ap.reload(); await ap.waitForTimeout(2500);
  await ap.locator(".cc-me").click(); await ap.waitForTimeout(300);
  ok(await visible(ap, ".modesw") === 1, "yönetici hesap menüsünde Kullanıcı/Yönetici geçişi duruyor"); await a.close();

  await p.goto(webBase + "/#guncel"); await p.waitForTimeout(800);
  ok((await p.locator("main").innerText()).includes("Sessiz Stüdyo"), "Güncellemeler sekmesinde v5.91 notu var");
  ok(errs.length === 0, "sayfa hatası yok" + (errs.length ? ": " + errs.join(" | ") : ""));
  const m = await browser.newContext({ ...devices["iPhone 13"] }); await offline(m); const mp = await m.newPage();
  await mp.goto(webBase + "/#ana"); await mp.evaluate((t) => localStorage.setItem("gms_tok", JSON.stringify(t)), user); await mp.goto(webBase + "/#studio"); await mp.reload(); await mp.waitForTimeout(2500);
  const w = await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(w <= 1, "telefonda yatay taşma yok"); await mp.screenshot({ path: join(SHOTS, "5-telefon.png") }); await m.close();
} finally { await browser.close(); api.kill(); for (const s of [web, ai]) s.close(); rmSync(dir, { recursive: true, force: true }); }
