// v6.9 kabul testi: Arka plan görevleri — çalışan iş yazısı, panel (Çalışıyor / Tamamlananlar, canlı süre), Durdur kalıcı, yenilemede geri gelmez, görev yokken de açılır, telefonda üst çubukta.
import http from "node:http";
import crypto from "node:crypto";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, mkdirSync, readFileSync, existsSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SHOTS = join(ROOT, "validation/screens/v691"); mkdirSync(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp" };
const ok = (c, m) => { console.log((c ? "✔ " : "✘ ") + m); if (!c) process.exitCode = 1; };
const listen = async (s, port = 0) => { s.listen(port, "127.0.0.1"); await once(s, "listening"); return s.address().port; };
const freePort = async () => { const s = http.createServer(); const p = await listen(s); s.close(); await once(s, "close"); return p; };




const APP = (n) => `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kafe Avlu</title><style>body{margin:0;font-family:system-ui;background:#1d2b22;color:#f3efe6}header{padding:24px;background:#2f4a39}h1{font-size:34px;margin:0}a{color:#f3efe6}.kart{margin:16px;padding:16px;border-radius:14px;background:#26392d}</style></head><body><header><h1 id="t">Kafe Avlu ${n}</h1><nav><a href="#m">Menü</a> <a href="#r">Rezervasyon</a></nav></header><main><div class="kart" id="m">Menü</div><div class="kart" id="r">Rezervasyon</div></main>
<script>console.log("Kafe hazır ${n}");document.getElementById("t").dataset.js="1";${n === 2 ? 'setTimeout(function(){missingFn()},50);' : ""}<\/script></body></html>`;
let call = 0; const slow = { started: false };
const aiSrv = http.createServer(async (q, r) => { let b = ""; for await (const c of q) b += c; const json = (o) => { r.writeHead(200, { "Content-Type": "application/json" }); r.end(JSON.stringify(o)); };
  if (q.url.endsWith("/models")) return json({ data: [{ id: "claude-haiku-5-5" }, { id: "claude-sonnet-5-5" }] });
  const j = JSON.parse(b); const sys = String(j.messages[0].content?.[0]?.text ?? j.messages[0].content);
  if (!/Gitmapp|uygulama|HTML/i.test(sys) || !j.stream) return json({ choices: [{ message: { content: "Tamam" }, finish_reason: "stop" }], usage: { total_tokens: 5 } });
  call++; const html = APP(call); const text = "<!-- ÖZET: Kafe Avlu sürüm " + call + " -->\n" + html;
  r.writeHead(200, { "Content-Type": "text/event-stream" });
  const send = (t) => r.write("data: " + JSON.stringify({ choices: [{ delta: { content: t } }] }) + "\n\n");
  if (call === 1) send(text);
  else { // ikinci üretim: önce stilsiz ham gövde parçası (eski hatada bu çiziliyordu), sonra uzun bekleme, sonra tamamı
    send("<!-- ÖZET: Kafe Avlu sürüm 2 -->\n<main><h2>Menü</h2><a href=\"#\">Rezervasyon</a><p>" + "Uzun metin ".repeat(80) + "</p></main>\n"); slow.started = true;
    await new Promise((res) => setTimeout(res, call === 2 ? 60000 : 9000)); if (!r.writableEnded) send("\n" + html); }
  r.write("data: " + JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }], usage: { total_tokens: 40 } }) + "\n\ndata: [DONE]\n\n"); r.end(); });
const aiBase = "http://127.0.0.1:" + await listen(aiSrv) + "/v1";
const dir = mkdtempSync(join(tmpdir(), "gitmapp-v691-")); const apiPort = await freePort(), webPort = await freePort();
const apiBase = "http://127.0.0.1:" + apiPort, webBase = "http://127.0.0.1:" + webPort;
const env = { ...process.env, PORT: String(apiPort), DB_PATH: join(dir, "db"), AI_BASE: aiBase, AI_KEY: "k-test-123456789012", AI_MODEL: "claude-sonnet-5-5", SECRET: crypto.randomBytes(32).toString("hex"), ADMIN_EMAIL: "y@gitmapp.test", SITE_URL: webBase, CORS_EXTRA: webBase, API_URL: apiBase, GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", SIGNUP_CREDITS: "50", CORE_FIRST_SCAN_MS: "3600000" };
const api = spawn(process.execPath, [join(ROOT, "server/server.mjs")], { env, stdio: ["ignore", "pipe", "inherit"] }); await once(api.stdout, "data");
const web = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/config.js") { res.writeHead(200, { "Content-Type": "text/javascript" }); return res.end(`window.GMS_CONFIG={api:${JSON.stringify(apiBase)}};`); } if (p === "/sw.js") { res.writeHead(404); return res.end(); } if (p.endsWith("/")) p += "index.html"; const f = normalize(join(ROOT, p)); if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": MIME[extname(f)] || "application/octet-stream" }); res.end(readFileSync(f)); });
await listen(web, webPort);
const post = async (path, body) => (await fetch(apiBase + "/api/" + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
const tok = (await post("auth/register", { email: "kafe@gitmapp.test", password: "uzun-bir-sifre-1" })).token;
const browser = await chromium.launch(); const errs = [];
const prep = async (p) => { await p.goto(webBase + "/#ana"); await p.evaluate((t) => { for (const [k, v] of Object.entries({ tok: t, seenVer: "999", nrSeen: true, vbarOff: new Date().toDateString(), installSnooze: 9e15, tourDone: true, stage: "desktop" })) localStorage.setItem("gms_" + k, JSON.stringify(v)); }, tok); };
const ask = async (p, text) => { const ta = p.locator("textarea.gta").first(); await ta.fill(text); await ta.focus(); await p.keyboard.press("Enter"); };
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  ctx.on("page", (pg) => pg.on("pageerror", (e) => errs.push(e.message)));
  const p = await ctx.newPage(); await prep(p);
  await p.goto(webBase + "/#studio"); await p.reload(); await p.locator("textarea.gta").first().waitFor({ timeout: 20000 });
  await ask(p, "Kafe Avlu için menü ve rezervasyon sitesi yap");
  const frame = p.frameLocator('iframe[title="Önizleme"]'); await frame.locator("#t").waitFor({ timeout: 40000 });
  ok(/Kafe Avlu 1/.test(await frame.locator("#t").innerText()), "ilk sürüm önizlemede");
  // görev yokken: yazı yok, panel ⌘K ile yine açılır
  await p.waitForTimeout(1500);
  ok(await p.locator(".tk-chip").count() === 0, "çalışan iş yokken görev yazısı görünmüyor");
  await p.keyboard.press(process.platform === "darwin" ? "Meta+k" : "Control+k"); await p.locator(".cmdk input").fill("Arka plan"); await p.waitForTimeout(300); await p.keyboard.press("Enter");
  const sheet = p.locator(".tk-sheet"); await sheet.waitFor({ timeout: 5000 });
  ok(/çalışan görev yok/.test(await sheet.innerText()) && /Tamamlananlar\s*1/.test(await sheet.innerText()), "görev yokken panel açılıyor; ilk üretim Tamamlananlar'da");
  ok(/Kafe Avlu için menü/.test(await sheet.locator(".tk-row.done").first().innerText()), "tamamlanan iş isteğin adıyla görünüyor");
  await p.keyboard.press("Escape"); await p.waitForTimeout(200); ok(await sheet.count() === 0, "Esc ile kapanıyor");
  // uzun süren iş: yazı çıkar, panelde süre akar, Durdur kalıcı
  await ask(p, "Rezervasyon bölümünü genişlet");
  for (let i = 0; i < 60 && !slow.started; i++) await p.waitForTimeout(250);
  const chip = p.locator(".tk-chip.side"); await chip.waitFor({ timeout: 12000 });
  ok(/1 görev çalışıyor/.test(await chip.innerText()), "sol menüde “1 görev çalışıyor”");
  await chip.click(); await sheet.waitFor();
  const runRow = sheet.locator(".tk-row.running"); await runRow.waitFor();
  const t1 = await runRow.locator("small").innerText(); await p.waitForTimeout(2200); const t2 = await runRow.locator("small").innerText();
  ok(/Rezervasyon bölümünü genişlet/.test(await runRow.innerText()) && t1 !== t2, "çalışan iş adıyla listede, süre canlı akıyor (" + t1 + " → " + t2 + ")");
  await p.screenshot({ path: join(SHOTS, "1-calisiyor-1440.png") });
  await runRow.getByRole("button", { name: /Durdur/ }).click();
  await sheet.locator(".tk-row.stopped").first().waitFor({ timeout: 10000 });
  ok(await sheet.locator(".tk-row.running").count() === 0, "Durdur sonrası iş Tamamlananlar'a “Durduruldu” olarak geçti");
  await p.screenshot({ path: join(SHOTS, "2-durduruldu-1440.png") });
  await p.reload(); await p.waitForTimeout(2500);
  ok(await p.locator(".tk-chip").count() === 0, "yenilemeden sonra durdurulan iş yeniden “çalışıyor” görünmüyor");
  const api2 = await (await fetch(apiBase + "/api/me/tasks", { headers: { Authorization: "Bearer " + tok } })).json();
  ok(api2.count === 0 && api2.done.some((x) => x.state === "stopped" && /Rezervasyon/.test(x.title)), "sunucuda da durduruldu olarak kayıtlı");
  // telefon: üst çubukta yazı
  await ask(p, "Menüye tatlılar ekle"); for (let i = 0; i < 40; i++) { const j = await (await fetch(apiBase + "/api/me/tasks", { headers: { Authorization: "Bearer " + tok } })).json(); if (j.count) break; await p.waitForTimeout(250); }
  const m = await browser.newContext({ ...devices["iPhone 13"] }); await m.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const mp = await m.newPage(); mp.on("pageerror", (e) => errs.push(e.message)); await prep(mp); await mp.goto(webBase + "/#uygulamalarim"); await mp.reload();
  const mchip = mp.locator(".topbar .tk-chip"); await mchip.waitFor({ timeout: 15000 });
  ok(/görev çalışıyor/.test(await mchip.innerText()), "telefonda üst çubukta görev yazısı");
  await mchip.click(); await mp.locator(".tk-sheet").waitFor();
  ok(await mp.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "telefonda panel taşmıyor");
  await mp.screenshot({ path: join(SHOTS, "3-telefon.png") });
  const own = errs.filter((e) => !/missingFn/.test(e));
  ok(own.length === 0, "Gitmapp'te sayfa hatası yok" + (own.length ? ": " + own.join(" | ") : ""));
} finally { await browser.close(); api.kill(); web.close(); aiSrv.close(); rmSync(dir, { recursive: true, force: true }); }
