// v6.9 kabul testi: Sohbet modu — sol menüde Sohbet/Geliştir anahtarı, ortada Claude tarzı tam sayfa sohbet,
// yanıt altında yalnız Kopyala / Yeniden dene, eylem kartı ve "Prompta dönüştür" yok, ⌘/Ctrl+J geçişi,
// "Geliştirmeye geç" ile konuşma Stüdyo'ya taşınır ve üretim başlar, telefonda alt menüde Sohbet.
// Yerelde CDN'e erişim yoksa GM_LIBS=/yol/libs ile React/htm UMD dosyaları yerelden verilebilir.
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
const SHOTS = join(ROOT, "validation/screens/v690"); mkdirSync(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp" };
const ok = (c, m) => { console.log((c ? "✔ " : "✘ ") + m); if (!c) process.exitCode = 1; };
const listen = async (s, port = 0) => { s.listen(port, "127.0.0.1"); await once(s, "listening"); return s.address().port; };
const freePort = async () => { const s = http.createServer(); const p = await listen(s); s.close(); await once(s, "close"); return p; };
const LIBS = process.env.GM_LIBS ? { "react.production.min.js": "react-18.3.1/umd/react.production.min.js", "react-dom.production.min.js": "react-dom-18.3.1/umd/react-dom.production.min.js", "htm.umd.js": "htm-3.1.1/dist/htm.umd.js" } : null;

const APP = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Makas Kuaför</title><style>body{margin:0;font-family:system-ui;background:#fff;color:#111}</style></head><body><h1 id="t">Makas Kuaför randevu</h1></body></html>`;
const seen = { chatSys: [], studioPrompt: "" };
const aiSrv = http.createServer(async (q, r) => { let b = ""; for await (const c of q) b += c;
  const json = (o) => { r.writeHead(200, { "Content-Type": "application/json" }); r.end(JSON.stringify(o)); };
  if (q.url.endsWith("/models")) return json({ data: [{ id: "claude-haiku-5-5" }, { id: "claude-sonnet-5-5" }] });
  const j = JSON.parse(b); const sys = String(j.messages[0].content?.[0]?.text ?? j.messages[0].content);
  const stream = (text) => { r.writeHead(200, { "Content-Type": "text/event-stream" });
    r.write("data: " + JSON.stringify({ choices: [{ delta: { content: text } }] }) + "\n\n");
    r.write("data: " + JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }], usage: { total_tokens: 20 } }) + "\n\ndata: [DONE]\n\n"); r.end(); };
  if (/Gitmapp Asistan/.test(sys)) { seen.chatSys.push(sys); const t = "Online randevu sayfası ve SMS hatırlatma iyi bir başlangıç olur. Hazırsan alttaki düğmeyle Stüdyo'da başlayabiliriz.";
    return j.stream ? stream(t) : json({ choices: [{ message: { content: t }, finish_reason: "stop" }], usage: { total_tokens: 5 } }); }
  if (!j.stream) return json({ choices: [{ message: { content: "Tamam" }, finish_reason: "stop" }], usage: { total_tokens: 5 } });
  seen.studioPrompt = JSON.stringify(j.messages.at(-1).content);
  stream("<!-- ÖZET: Makas Kuaför -->\n" + APP); });
const aiBase = "http://127.0.0.1:" + await listen(aiSrv) + "/v1";
const dir = mkdtempSync(join(tmpdir(), "gitmapp-v690-")); const apiPort = await freePort(), webPort = await freePort();
const apiBase = "http://127.0.0.1:" + apiPort, webBase = "http://127.0.0.1:" + webPort;
const env = { ...process.env, PORT: String(apiPort), DB_PATH: join(dir, "db"), AI_BASE: aiBase, AI_KEY: "k-test-123456789012", AI_MODEL: "claude-sonnet-5-5", COPILOT_MODEL: "claude-haiku-5-5", SECRET: crypto.randomBytes(32).toString("hex"), ADMIN_EMAIL: "y@gitmapp.test", SITE_URL: webBase, CORS_EXTRA: webBase, API_URL: apiBase, GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", SIGNUP_CREDITS: "50", CORE_FIRST_SCAN_MS: "3600000" };
const api = spawn(process.execPath, [join(ROOT, "server/server.mjs")], { env, stdio: ["ignore", "pipe", "inherit"] }); await once(api.stdout, "data");
const web = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/config.js") { res.writeHead(200, { "Content-Type": "text/javascript" }); return res.end(`window.GMS_CONFIG={api:${JSON.stringify(apiBase)}};`); } if (p === "/sw.js") { res.writeHead(404); return res.end(); } if (p.endsWith("/")) p += "index.html"; const f = normalize(join(ROOT, p)); if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": MIME[extname(f)] || "application/octet-stream" }); res.end(readFileSync(f)); });
await listen(web, webPort);
const post = async (path, body) => (await fetch(apiBase + "/api/" + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
const tok = (await post("auth/register", { email: "makas@gitmapp.test", password: "uzun-bir-sifre-1", name: "Ayşe Makas" })).token;
const browser = await chromium.launch(); const errs = [];
const ctxOf = async (opts) => { const c = await browser.newContext(opts); await c.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  if (LIBS) await c.route(/unpkg\.com/, (r) => r.fulfill({ path: join(process.env.GM_LIBS, LIBS[r.request().url().split("/").pop()]), contentType: "application/javascript" }));
  c.on("page", (pg) => pg.on("pageerror", (e) => errs.push(e.message))); return c; };
const prep = async (p) => { await p.goto(webBase + "/#ana"); await p.evaluate((t) => { for (const [k, v] of Object.entries({ tok: t, seenVer: "999", nrSeen: true, vbarOff: new Date().toDateString(), installSnooze: 9e15, tourDone: true, stage: "desktop" })) localStorage.setItem("gms_" + k, JSON.stringify(v)); }, tok); };
const say = async (p, text, n) => { const ta = p.locator(".cpp textarea"); await ta.fill(text); await ta.press("Enter");
  await p.waitForFunction((k) => document.querySelectorAll(".cpp .cp-m .cp-t").length >= k && !document.querySelector(".cpp .caret"), n, { timeout: 30000 }); await p.waitForTimeout(300); };
const key = process.platform === "darwin" ? "Meta+j" : "Control+j";
try {
  const ctx = await ctxOf({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage(); await prep(p); await p.reload(); await p.locator(".mode-sw").waitFor({ timeout: 20000 });
  const sw = await p.locator(".mode-sw button").allInnerTexts();
  ok(sw.length === 2 && /Sohbet/.test(sw[0]) && /Geliştir/.test(sw[1]), "sol menüde Sohbet / Geliştir anahtarı");
  await p.locator(".mode-sw button", { hasText: "Sohbet" }).click(); await p.waitForTimeout(500);
  ok(await p.evaluate(() => location.hash) === "#sohbet", "Sohbet modu açıldı (#sohbet)");
  ok(await p.locator(".cpp.empty").count() === 1 && /Merhaba Ayşe, ne düşünüyorsun\?/.test(await p.locator(".cpp-hi").innerText()), "boş sohbette ortada selamlama ve istem kutusu");
  ok(await p.locator(".cp.glass").count() === 0, "sağda ikinci bir Asistan paneli yok");
  const box = await p.locator(".cpp .cp-in").boundingBox(); ok(box.width <= 770 && box.x > 400, "istem kutusu ortada, en fazla 760 px (" + Math.round(box.width) + " px)");
  await p.screenshot({ path: join(SHOTS, "1-sohbet-bos-1440.png") });
  await say(p, "Kuaför salonum var, müşteriler telefonla randevu alamıyor. Ne yapabilirim?", 1);
  ok(seen.chatSys.length === 1 && seen.chatSys[0].includes("SOHBET MODU"), "istek sunucuya Sohbet modu kuralıyla gitti");
  await say(p, "Online randevu ve SMS hatırlatma olsun.", 2);
  ok(await p.locator(".cpp .cp-acts").count() === 0 && await p.getByText("Prompta dönüştür").count() === 0, "yanıtlarda eylem kartı ve “Prompta dönüştür” yok");
  ok(await p.locator('.cpp .cpp-row button[aria-label="Yanıtı kopyala"]').count() === 2 && await p.locator('.cpp .cpp-row button[aria-label="Yanıtı yeniden üret"]').count() === 1, "yanıt altında yalnız Kopyala, son yanıtta Yeniden dene");
  ok(await p.locator(".cpp-go button").count() === 1, "tek düğme: Geliştirmeye geç");
  await p.screenshot({ path: join(SHOTS, "2-sohbet-1440.png") });
  await p.keyboard.press(key); await p.waitForTimeout(500); ok(await p.evaluate(() => location.hash) === "#studio", "⌘/Ctrl+J Stüdyo'ya döner");
  await p.keyboard.press(key); await p.waitForTimeout(500); ok(await p.evaluate(() => location.hash) === "#sohbet" && await p.locator(".cpp .cp-u").count() === 2, "⌘/Ctrl+J Sohbet'e döner, konuşma yerinde");
  await p.locator(".cpp-go button").click();
  const frame = p.frameLocator('iframe[title="Önizleme"]'); await frame.locator("#t").waitFor({ timeout: 40000 });
  ok(await p.evaluate(() => location.hash) === "#studio", "Geliştirmeye geç Stüdyo'yu açtı");
  ok(/Kuaför salonum var/.test(seen.studioPrompt) && /SMS hatırlatma/.test(seen.studioPrompt), "konuşma tek istem olarak üretime gitti");
  ok(/Makas Kuaför/.test(await frame.locator("#t").innerText()), "önizlemede üretilen uygulama");
  await p.screenshot({ path: join(SHOTS, "3-gelistirmeye-gec-1440.png") });
  const m = await ctxOf({ ...devices["iPhone 13"] }); const mp = await m.newPage(); await prep(mp);
  await mp.goto(webBase + "/#sohbet"); await mp.reload(); await mp.locator(".cpp").waitFor({ timeout: 20000 }); await mp.waitForTimeout(600);
  ok(await mp.locator(".bnav button.on", { hasText: "Sohbet" }).count() === 1, "telefonda alt menüde Sohbet seçili");
  ok(await mp.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "telefonda yatay taşma yok");
  await mp.screenshot({ path: join(SHOTS, "4-telefon.png") });
  ok(errs.length === 0, "sayfa hatası yok" + (errs.length ? ": " + errs.join(" | ") : ""));
} finally { await browser.close(); api.kill(); web.close(); aiSrv.close(); rmSync(dir, { recursive: true, force: true }); }
