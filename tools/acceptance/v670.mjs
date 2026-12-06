// v6.7 kabul testi: üretim sırasında önizleme bozulmaz (önceki sürüm temalı ve betikli, stilsiz parça gösterilmez); önizleme araç çubuğu: cihaz, yakınlaştırma, yenile, konsol, indir.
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
const SHOTS = join(ROOT, "validation/screens/v670"); mkdirSync(SHOTS, { recursive: true });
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
    await new Promise((res) => setTimeout(res, 7000)); send("\n" + html); }
  r.write("data: " + JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }], usage: { total_tokens: 40 } }) + "\n\ndata: [DONE]\n\n"); r.end(); });
const aiBase = "http://127.0.0.1:" + await listen(aiSrv) + "/v1";
const dir = mkdtempSync(join(tmpdir(), "gitmapp-v670-")); const apiPort = await freePort(), webPort = await freePort();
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
  // 1) üretim sırasında: stilsiz ham parça gösterilmez, önceki sürüm temalı + betikli görünür
  await ask(p, "Rezervasyon bölümünü genişlet");
  for (let i = 0; i < 60 && !slow.started; i++) await p.waitForTimeout(250);
  await p.waitForTimeout(2500);
  const lb = p.locator(".lb");
  ok(await lb.count() === 1, "canlı yapım görünümü açık");
  ok(await p.locator('.lb iframe[title="Canlı taslak"]').count() === 0, "stilsiz ham parça canlı taslak olarak gösterilmedi");
  const base = p.locator('.lb iframe[title="Önceki sürüm"]');
  ok(await base.count() === 1 && /allow-scripts/.test(await base.getAttribute("sandbox")), "önceki sürüm betikleriyle çiziliyor");
  const bf = p.frameLocator('.lb iframe[title="Önceki sürüm"]');
  ok(await bf.locator("#t").evaluate((el) => getComputedStyle(el).fontSize) === "34px" && await bf.locator("#t").getAttribute("data-js") === "1", "önceki sürüm stilli (34px başlık) ve betik çalışmış");
  ok(/önceki sürüm gösteriliyor/.test(await p.locator(".lb-badge").innerText()), "rozet önceki sürümün gösterildiğini söylüyor");
  await p.screenshot({ path: join(SHOTS, "1-uretim-sirasinda-1440.png") });
  await frame.locator("#t").filter({ hasText: "Kafe Avlu 2" }).waitFor({ timeout: 40000 });
  ok(true, "ikinci sürüm tamamlandı");
  // 2) araç çubuğu
  const bar = p.locator(".pv-bar"); await bar.waitFor();
  ok(await bar.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), "araç çubuğu 1440 px ekranda kesilmeden sığıyor");
  await bar.getByRole("button", { name: "Tablet görünümü" }).click(); await p.waitForTimeout(300);
  ok(await p.locator('iframe[title="Önizleme"].frame-t').count() === 1, "Tablet görünümü");
  await bar.getByRole("button", { name: "Masaüstü görünümü" }).click();
  await frame.locator("#t").evaluate((el) => { el.dataset.zoomkeep = "1"; });
  await bar.getByRole("button", { name: "Uzaklaştır", exact: true }).click(); await bar.getByRole("button", { name: "Uzaklaştır", exact: true }).click(); await p.waitForTimeout(300);
  ok(/%75/.test(await bar.locator(".pv-pct").innerText()), "uzaklaştırma %75");
  const zin = await p.locator(".studio-preview-view .template-viewport-frame").evaluate(el => ({ z: el.getBoundingClientRect().width / el.offsetWidth, cw: el.closest(".template-viewport").clientWidth }));
  ok(Math.abs(+zin.z - 0.75) < 0.01, "önizleme %75 ölçekte");
  ok(await frame.locator("#t").getAttribute("data-zoomkeep") === "1", "yakınlaştırma uygulamayı yeniden yüklemedi (sayfa durumu korundu)");
  const fw = await frame.locator("body").evaluate(() => innerWidth);
  ok(fw > zin.cw * 1.2, "uzaklaştırınca daha geniş masaüstü düzeni görünüyor (" + fw + " px)");
  await p.screenshot({ path: join(SHOTS, "2-uzaklastir-1440.png") });
  for (let i = 0; i < 4; i++) await bar.getByRole("button", { name: "Yakınlaştır", exact: true }).click();
  ok(/%125/.test(await bar.locator(".pv-pct").innerText()), "yakınlaştırma %125");
  await bar.locator(".pv-pct").click(); await p.waitForTimeout(200);
  ok(/Sığdır/.test(await bar.locator(".pv-pct").innerText()) && await p.locator(".studio-preview-view .template-viewport-frame").evaluate(el => Math.abs(el.getBoundingClientRect().width - el.offsetWidth) <= 1), "Sığdır eski görünüme döner");
  // 3) konsol
  await p.waitForTimeout(500);
  await bar.locator(".pv-con").click(); const cons = p.locator(".pv-console"); await cons.waitFor();
  const ct = await cons.innerText();
  ok(/Kafe hazır 2/.test(ct), "console.log çıktısı konsolda");
  console.log("   konsol başlığı:", ct.split("\n").slice(0, 2).join(" | "));
  ok(/missingFn/.test(ct) && /1 hata/.test(ct), "betik hatası konsolda (yalnız geçerli yükleme)");
  await p.screenshot({ path: join(SHOTS, "3-konsol-1440.png") });
  await cons.getByRole("button", { name: "Hataları düzelt" }).click();
  ok(/missingFn/.test(await p.locator("textarea.gta").first().inputValue()), "Hataları düzelt isteği giriş kutusuna yazıldı");
  await p.locator("textarea.gta").first().fill("");
  // 4) yenile ve indir
  await bar.getByRole("button", { name: "Önizlemeyi yenile" }).click(); await frame.locator("#t").waitFor();
  ok(await frame.locator("#t").getAttribute("data-js") === "1", "yenile sonrası önizleme yeniden yüklendi");
  const [dl] = await Promise.all([p.waitForEvent("download"), bar.getByRole("button", { name: "HTML dosyasını indir" }).click()]);
  ok(/\.html$/.test(dl.suggestedFilename()), "HTML indirildi: " + dl.suggestedFilename());
  // 5) telefon: araç çubuğu sığar, sayfa taşmaz
  const m = await browser.newContext({ ...devices["iPhone 13"] }); await m.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const mp = await m.newPage(); mp.on("pageerror", (e) => errs.push(e.message)); await prep(mp);
  await mp.goto(webBase + "/#studio"); await mp.reload(); await mp.waitForTimeout(3000);
  ok(await mp.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "telefonda yatay taşma yok");
  await mp.screenshot({ path: join(SHOTS, "4-telefon.png") });
  const own = errs.filter((e) => !/missingFn/.test(e)); // missingFn test uygulamasına bilerek konuldu
  ok(own.length === 0, "Gitmapp'te sayfa hatası yok" + (own.length ? ": " + own.join(" | ") : ""));
} finally { await browser.close(); api.kill(); web.close(); aiSrv.close(); rmSync(dir, { recursive: true, force: true }); }
