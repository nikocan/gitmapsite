// v6.1 kabul testi: Gitmapp Yapay Zekâ bağlantısı — aç, Stüdyo üretimi GitmappAI kullanır, önizlemede sohbet çalışır, kredi düşer, kullanım görünür.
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
const SHOTS = join(ROOT, "validation/screens/v610"); mkdirSync(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp" };
const ok = (c, m) => { console.log((c ? "✔ " : "✘ ") + m); if (!c) process.exitCode = 1; };
const listen = async (s, port = 0) => { s.listen(port, "127.0.0.1"); await once(s, "listening"); return s.address().port; };
const freePort = async () => { const s = http.createServer(); const p = await listen(s); s.close(); await once(s, "close"); return p; };

import zlib from "node:zlib";



const APP = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kafe Asistanı</title></head><body><h1 id="t">Kafe Asistanı</h1>
<input id="q" value="Kaçta açılıyorsunuz?"><button id="send">Sor</button><p id="out">—</p>
<script>document.getElementById("send").onclick=async function(){var o=document.getElementById("out");o.textContent="Yazıyor…";try{o.textContent=await GitmappAI.chat(document.getElementById("q").value,{system:"Kafe asistanı"})}catch(e){o.textContent="Hata: "+e.message}}<\/script></body></html>`;
const prompts = [];
const aiSrv = http.createServer(async (q, r) => { let b = ""; for await (const c of q) b += c; const json = (o) => { r.writeHead(200, { "Content-Type": "application/json" }); r.end(JSON.stringify(o)); };
  if (q.url.endsWith("/models")) return json({ data: [{ id: "claude-haiku-5-5" }, { id: "claude-sonnet-5-5" }] });
  const j = JSON.parse(b); const sys = String(j.messages[0].content?.[0]?.text ?? j.messages[0].content); prompts.push({ sys, model: j.model });
  const text = /yardımcı asistansın/.test(sys) ? "Her gün 08.00'de açılıyoruz." : "<!-- ÖZET: Kafe asistanı hazır -->\n" + APP;
  if (j.stream) { r.writeHead(200, { "Content-Type": "text/event-stream" }); r.write("data: " + JSON.stringify({ choices: [{ delta: { content: text } }] }) + "\n\n"); r.write("data: " + JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }], usage: { total_tokens: 40 } }) + "\n\ndata: [DONE]\n\n"); return r.end(); }
  json({ choices: [{ message: { content: text }, finish_reason: "stop" }], usage: { total_tokens: 40 } }); });
const aiBase = "http://127.0.0.1:" + await listen(aiSrv) + "/v1";
const dir = mkdtempSync(join(tmpdir(), "gitmapp-v610-")); const apiPort = await freePort(), webPort = await freePort();
const apiBase = "http://127.0.0.1:" + apiPort, webBase = "http://127.0.0.1:" + webPort;
const env = { ...process.env, PORT: String(apiPort), DB_PATH: join(dir, "db"), FIGMA_DIR: join(dir, "figma"), AI_BASE: aiBase, AI_KEY: "k-test-123456789012", AI_MODEL: "claude-sonnet-5-5", SECRET: crypto.randomBytes(32).toString("hex"), ADMIN_EMAIL: "y@gitmapp.test", SITE_URL: webBase, CORS_EXTRA: webBase, API_URL: apiBase, GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", SIGNUP_CREDITS: "50" };
const adminPw = execFileSync(process.execPath, [join(ROOT, "server/server.mjs"), "create-admin"], { env, encoding: "utf8" }).match(/Şifre: (\S+)/)[1];
const api = spawn(process.execPath, [join(ROOT, "server/server.mjs")], { env, stdio: ["ignore", "pipe", "inherit"] }); await once(api.stdout, "data");
const web = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/config.js") { res.writeHead(200, { "Content-Type": "text/javascript" }); return res.end(`window.GMS_CONFIG={api:${JSON.stringify(apiBase)}};`); } if (p === "/sw.js") { res.writeHead(404); return res.end(); } if (p.endsWith("/")) p += "index.html"; const f = normalize(join(ROOT, p)); if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": MIME[extname(f)] || "application/octet-stream" }); res.end(readFileSync(f)); });
await listen(web, webPort);
const post = async (path, body, t) => (await fetch(apiBase + "/api/" + path, { method: "POST", headers: { "Content-Type": "application/json", ...(t ? { Authorization: "Bearer " + t } : {}) }, body: JSON.stringify(body) })).json();
const browser = await chromium.launch();
// İnternetsiz ortamda: GMS_CDN_DIR=<npm paketlerinin açıldığı klasör> ile unpkg dosyaları yerelden verilir
const offline = async (ctx) => { const d = process.env.GMS_CDN_DIR; if (!d) return;
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, body: "" }));
  await ctx.route("https://unpkg.com/**", (r) => { const m = new URL(r.request().url()).pathname.match(/^\/([^@/]+)@([^/]+)\/(.+)$/); const f = m && join(d, m[1] + "-" + m[2], m[3]); return f && existsSync(f) ? r.fulfill({ status: 200, contentType: "text/javascript", body: readFileSync(f) }) : r.abort(); }); };
const prep = async (p, t) => { await p.goto(webBase + "/#ana"); await p.evaluate((t) => { for (const [k, v] of Object.entries({ tok: t, seenVer: "999", nrSeen: true, vbarOff: true, installSnooze: 9e15, tourDone: true })) localStorage.setItem("gms_" + k, JSON.stringify(v)); }, t); };
try {
  const tok = (await post("auth/register", { email: "kafe@gitmapp.test", password: "uzun-bir-sifre-1" })).token;
  const me = async () => (await (await fetch(apiBase + "/api/auth/me", { headers: { Authorization: "Bearer " + tok } })).json()).user.credits;
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const errs = [];
  await offline(ctx); ctx.on("page", (pg) => pg.on("pageerror", (e) => errs.push(e.message)));
  const p = await ctx.newPage(); await prep(p, tok);
  await p.goto(webBase + "/#baglantilar"); await p.reload();
  const card = p.locator(".ccard", { hasText: "Gitmapp Yapay Zekâ" }).first(); await card.waitFor({ timeout: 20000 });
  ok(!/Yakında/.test(await card.innerText()), "kart artık “Yakında” değil");
  await card.click(); const sheet = p.locator(".csheet"); await sheet.waitFor();
  ok(!/hazırlanıyor/.test(await sheet.innerText()) && await sheet.locator("input").count() === 2, "günlük kredi ve ziyaretçi sınırı alanları var");
  ok((await sheet.locator("input").first().inputValue()) === "30", "varsayılan günlük sınır 30");
  await sheet.locator("input").first().fill("12");
  await p.screenshot({ path: join(SHOTS, "1-baglanti.png") });
  await sheet.getByRole("button", { name: "Etkinleştir" }).click(); await p.waitForTimeout(800);
  const st = await (await fetch(apiBase + "/api/gmai/settings", { headers: { Authorization: "Bearer " + tok } })).json();
  ok(st.on === true && st.dailyCap === 12, "sunucuda açıldı, günlük sınır 12");
  ok(/Etkin/.test(await card.innerText()), "kart Etkin görünüyor");

  const c0 = await me();
  await p.goto(webBase + "/#studio"); await p.reload(); await p.locator("textarea.gta").first().waitFor({ timeout: 20000 });
  await p.locator("textarea.gta").first().fill("Müşteri sorularını yanıtlayan bir kafe sohbet asistanı yap"); await p.locator("textarea.gta").first().focus(); await p.keyboard.press("Enter");
  const frame = p.frameLocator('iframe[title="Önizleme"]');
  await frame.locator("#send").waitFor({ timeout: 40000 });
  ok(prompts.some((x) => /window\.GitmappAI/.test(x.sys)), "üretim istemine GitmappAI kuralı eklendi");
  await frame.locator("#send").click();
  await p.waitForFunction(() => true); let out = "";
  for (let i = 0; i < 40 && !/açılıyoruz|Hata/.test(out); i++) { await p.waitForTimeout(250); out = await frame.locator("#out").innerText(); }
  ok(out === "Her gün 08.00'de açılıyoruz.", "önizlemede sohbet çalıştı: " + out);
  ok(prompts.at(-1).model === "claude-haiku-5-5", "uygulama içi sohbet hızlı modelle");
  await p.screenshot({ path: join(SHOTS, "2-onizleme-sohbet.png") });
  const c1 = await me(); ok(c0 - c1 >= 1, "kredi düştü (" + (c0 - c1) + ")");

  await p.goto(webBase + "/#baglantilar"); await p.reload();
  await p.locator(".ccard", { hasText: "Gitmapp Yapay Zekâ" }).first().click();
  await p.locator(".gmai-use").waitFor({ timeout: 8000 });
  ok(/Bugün: 1 istek/.test(await p.locator(".gmai-use").innerText()) && /önizleme/.test(await p.locator(".gmai-use").innerText()), "kullanım kartta görünüyor");
  await p.screenshot({ path: join(SHOTS, "3-kullanim.png") });
  await p.locator(".csheet").getByRole("button", { name: "Devre dışı bırak" }).click(); await p.waitForTimeout(600);
  ok((await (await fetch(apiBase + "/api/gmai/settings", { headers: { Authorization: "Bearer " + tok } })).json()).on === false, "kapatınca sunucuda kapandı");

  await p.goto(webBase + "/#guncel"); await p.waitForTimeout(800);
  ok((await p.locator("main").innerText()).includes("Gitmapp Yapay Zekâ bağlantısı açıldı"), "Güncellemeler sekmesinde v6.1 notu var");
  ok(errs.length === 0, "sayfa hatası yok" + (errs.length ? ": " + errs.join(" | ") : ""));
} finally { await browser.close(); api.kill(); for (const s of [web, aiSrv]) s.close(); rmSync(dir, { recursive: true, force: true }); }
