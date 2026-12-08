// v6.87 kabul testi: Proje hafızası (CLAUDE.md karşılığı), "# kural" kısayolu ve kendi komutların (/komut). Hafıza modele giden istekte bulunmalı ve projeyle kaydedilmeli.
import http from "node:http";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SHOTS = join(ROOT, "validation/screens/v6870"); mkdirSync(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp" };
const ok = (c, m) => { console.log((c ? "✔ " : "✘ ") + m); if (!c) process.exitCode = 1; };
const listen = async (s, port = 0) => { s.listen(port, "127.0.0.1"); await once(s, "listening"); return s.address().port; };
const freePort = async () => { const s = http.createServer(); const p = await listen(s); s.close(); await once(s, "close"); return p; };
const APP = (n) => `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kafe Avlu</title><style>body{margin:0;font-family:system-ui;background:#1d2b22;color:#f3efe6}header{padding:24px;background:#2f4a39}h1{font-size:34px;margin:0}a{color:#f3efe6}.kart{margin:16px;padding:16px;border-radius:14px;background:#26392d}</style></head><body><header><h1 id="t">Kafe Avlu ${n}</h1><nav><a href="#m">Menü</a> <a href="#r">Rezervasyon</a></nav></header><main><div class="kart" id="m"><h2>Menü</h2><p>Filtre kahve, latte, çay ve ev yapımı kurabiyeler.</p></div><div class="kart" id="r"><h2>Rezervasyon</h2><p>Masanı ayırtmak için bizi ara.</p></div></main>
<script>document.getElementById("t").dataset.js="1";<\/script></body></html>`;
let call = 0; const systems = [];
const aiSrv = http.createServer(async (q, r) => { let b = ""; for await (const c of q) b += c; const json = (o) => { r.writeHead(200, { "Content-Type": "application/json" }); r.end(JSON.stringify(o)); };
  if (q.url.endsWith("/models")) return json({ data: [{ id: "claude-sonnet-5-5" }] });
  const j = JSON.parse(b); const sys = j.messages.filter((m) => m.role === "system").map((m) => String(m.content?.[0]?.text ?? m.content)).join("\n");
  if (!/Gitmapp|uygulama|HTML/i.test(sys) || !j.stream) return json({ choices: [{ message: { content: "Tamam" }, finish_reason: "stop" }], usage: { total_tokens: 5 } });
  call++; systems.push(sys + "\n" + j.messages.map((m) => typeof m.content === "string" ? m.content : JSON.stringify(m.content)).join("\n"));
  r.writeHead(200, { "Content-Type": "text/event-stream" });
  r.write("data: " + JSON.stringify({ choices: [{ delta: { content: "<!-- ÖZET: Kafe " + call + " -->\n" + APP(call) } }] }) + "\n\n");
  r.write("data: " + JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }], usage: { total_tokens: 40 } }) + "\n\ndata: [DONE]\n\n"); r.end(); });
const aiBase = "http://127.0.0.1:" + await listen(aiSrv) + "/v1";
const dir = mkdtempSync(join(tmpdir(), "gitmapp-v6870-")); const apiPort = await freePort(), webPort = await freePort();
const apiBase = "http://127.0.0.1:" + apiPort, webBase = "http://127.0.0.1:" + webPort;
const env = { ...process.env, PORT: String(apiPort), DB_PATH: join(dir, "db"), AI_BASE: aiBase, AI_KEY: "k-test-123456789012", AI_MODEL: "claude-sonnet-5-5", SECRET: crypto.randomBytes(32).toString("hex"), ADMIN_EMAIL: "y@gitmapp.test", SITE_URL: webBase, CORS_EXTRA: webBase, API_URL: apiBase, GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", SIGNUP_CREDITS: "50", CORE_FIRST_SCAN_MS: "3600000" };
const api = spawn(process.execPath, [join(ROOT, "server/server.mjs")], { env, stdio: ["ignore", "pipe", "inherit"] }); await once(api.stdout, "data");
const web = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/config.js") { res.writeHead(200, { "Content-Type": "text/javascript" }); return res.end(`window.GMS_CONFIG={api:${JSON.stringify(apiBase)}};`); } if (p === "/sw.js") { res.writeHead(404); return res.end(); } if (p.endsWith("/")) p += "index.html"; const f = normalize(join(ROOT, p)); if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": MIME[extname(f)] || "application/octet-stream" }); res.end(readFileSync(f)); });
await listen(web, webPort);
const post = async (path, body) => (await fetch(apiBase + "/api/" + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
const tok = (await post("auth/register", { email: "kafe@gitmapp.test", password: "uzun-bir-sifre-1" })).token;
const browser = await chromium.launch(); const errs = [];
const prep = async (p) => { await p.goto(webBase + "/#ana"); await p.evaluate((t) => { for (const [k, v] of Object.entries({ tok: t, seenVer: "999", nrSeen: true, vbarOff: new Date().toDateString(), installSnooze: 9e15, tourDone: true, stage: "desktop" })) localStorage.setItem("gms_" + k, JSON.stringify(v)); }, tok); };
const typeIn = async (p, text) => { const ta = p.locator("textarea.gta").first(); await ta.fill(text); await ta.focus(); await p.keyboard.press("Enter"); };
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  ctx.on("page", (pg) => pg.on("pageerror", (e) => errs.push(e.message)));
  const p = await ctx.newPage(); await prep(p);
  await p.goto(webBase + "/#ana"); await p.reload(); const home = p.locator("textarea.hta").first(); await home.waitFor({ timeout: 20000 });
  await home.fill("Kafe için menü sitesi yap"); await home.focus(); await p.keyboard.press("Enter");
  await p.locator("textarea.gta").first().waitFor({ timeout: 20000 });
  for (let i = 0; i < 160 && call < 1; i++) await p.waitForTimeout(250); await p.waitForTimeout(3000);
  ok(call >= 1, "ilk üretim yapıldı"); await p.screenshot({ path: join(SHOTS, "0-ilk.png") });
  ok(!/Proje hafızası/.test(systems[0] || "x"), "hafıza boşken istekte hafıza bölümü yok");
  // "/" menüsü yeni komutları gösterir
  const ta = p.locator("textarea.gta").first(); await ta.fill("/ha"); await p.waitForTimeout(300);
  ok(/\/hafiza/.test((await p.locator(".slashm").innerText().catch(() => ""))), "/ menüsünde /hafiza var");
  await p.locator(".slashm button", { hasText: "/hafiza" }).click();
  const panel = p.locator(".pmem"); await panel.waitFor({ timeout: 5000 }); ok(true, "/hafiza proje hafızası panelini açıyor");
  await panel.locator("button", { hasText: "Şablonla başla" }).click();
  await panel.locator("textarea").fill("- Fiyatlar TL ile gösterilsin");
  await panel.locator("button", { hasText: /^Kaydet$/ }).click(); await panel.waitFor({ state: "detached" });
  // "# kural" kısayolu
  const before = call; await typeIn(p, "# koyu tema kullanma"); await p.waitForTimeout(800);
  ok(call === before, "# ile başlayan satır üretim başlatmıyor");
  const chip = p.locator(".pmem-chip"); await chip.waitFor({ timeout: 5000 });
  ok(/2 kural/.test(await chip.innerText()), "istem alanında “Proje hafızası · 2 kural” çipi");
  await p.screenshot({ path: join(SHOTS, "1-hafiza-cipi.png") });
  // sonraki üretim hafızayı modele gönderir
  await typeIn(p, "Menüye tatlılar ekle");
  for (let i = 0; i < 80 && call < 2; i++) await p.waitForTimeout(250);
  const sys2 = systems[1] || "";
  ok(/Fiyatlar TL ile gösterilsin/.test(sys2) && /koyu tema kullanma/.test(sys2), "hafıza kuralları modele giden istekte");
  // projeyle kaydedildi mi
  await p.waitForTimeout(2500); await typeIn(p, "/kaydet");
  for (let i = 0; i < 40; i++) { const j = await (await fetch(apiBase + "/api/apps", { headers: { Authorization: "Bearer " + tok } })).json(); const a = (j.apps || [])[0]; if (a?.meta?.memory) { ok(/koyu tema kullanma/.test(a.meta.memory), "hafıza projeyle hesaba kaydedildi"); break; } if (i === 39) { ok(false, "hafıza projeyle hesaba kaydedildi"); } await p.waitForTimeout(250); }
  // kendi komutun
  await typeIn(p, "/komut"); await panel.waitFor();
  await panel.locator("button", { hasText: "Yeni komut" }).click();
  await panel.locator('input[aria-label="Komut adı"]').fill("hafiza");
  await panel.locator('textarea[aria-label="Komutun istemi"]').fill("x"); await panel.locator("button", { hasText: "Komutu kaydet" }).click();
  ok(/kendi komutu/.test(await panel.locator(".err").innerText()), "Gitmapp komut adları ayrılmış");
  await panel.locator('input[aria-label="Komut adı"]').fill("SEO Düzen");
  await panel.locator('textarea[aria-label="Komutun istemi"]').fill("Sayfanın başlıklarını SEO için düzenle.");
  await panel.locator("button", { hasText: "Komutu kaydet" }).click();
  ok(/\/seo-duzen/.test(await panel.locator(".pmem-cmd").first().innerText()), "komut adı sadeleşip kaydediliyor (/seo-duzen)");
  await p.screenshot({ path: join(SHOTS, "2-komutlarim.png") });
  await p.keyboard.press("Escape"); await panel.waitFor({ state: "detached" });
  await ta.fill("/seo"); await p.waitForTimeout(300);
  ok(/\/seo-duzen/.test(await p.locator(".slashm").innerText()), "kendi komutun / menüsünde");
  await p.screenshot({ path: join(SHOTS, "3-slash-menu.png") });
  const n = call; await typeIn(p, "/seo-duzen ana sayfa");
  for (let i = 0; i < 80 && call === n; i++) await p.waitForTimeout(250);
  ok(/Sayfanın başlıklarını SEO için düzenle\.[\s\S]*ana sayfa/.test(systems[n] || ""), "komut istemi ve ek metin modele gidiyor");
  // telefon
  const m = await browser.newContext({ ...devices["iPhone 13"] }); await m.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const mp = await m.newPage(); mp.on("pageerror", (e) => errs.push(e.message)); await prep(mp); await mp.goto(webBase + "/#ana"); await mp.reload();
  const mh = mp.locator("textarea.hta").first(); await mh.waitFor({ timeout: 20000 }); await mh.fill("Kafe sitesi yap"); await mh.focus(); await mp.keyboard.press("Enter");
  await mp.locator("textarea.gta").first().waitFor({ timeout: 20000 }); await typeIn(mp, "/hafiza"); await mp.locator(".pmem").waitFor();
  ok(await mp.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "telefonda panel taşmıyor");
  await mp.screenshot({ path: join(SHOTS, "4-telefon.png") });
  ok(errs.length === 0, "sayfa hatası yok" + (errs.length ? ": " + errs.join(" | ") : ""));
} finally { await browser.close(); api.kill(); web.close(); aiSrv.close(); rmSync(dir, { recursive: true, force: true }); }
