// v5.94 kabul testi: DNA ve cila — akış yoğunluğu (Özet/Normal/Ayrıntılı, ⌘O), seçici önizleme sekmelerinde, süs animasyonu yok,
// ekranda en fazla 2 limon öğe, tasarım dili seçiliyken modele okunurluk (WCAG AA) kuralı gidiyor.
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
const SHOTS = join(ROOT, "validation/screens/v594"); mkdirSync(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp" };
const ok = (c, m) => { console.log((c ? "✔ " : "✘ ") + m); if (!c) process.exitCode = 1; };
const listen = async (s, port = 0) => { s.listen(port, "127.0.0.1"); await once(s, "listening"); return s.address().port; };
const freePort = async () => { const s = http.createServer(); const p = await listen(s); s.close(); await once(s, "close"); return p; };
const BIG = (h) => `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Makas</title><style>body{margin:0;font-family:system-ui;background:#fff;color:#111}main{padding:24px}</style></head><body><main><h1 id="t">${h}</h1><p id="alt">Randevu al, hizmetleri incele.</p>` + Array.from({ length: 260 }, (_, i) => `<p class="s">Hizmet satırı ${i}: kesim, fön ve bakım.</p>`).join("\n") + `</main></body></html>`;
let aiCalls = 0, edits = 0; const prompts = [];
const ai = http.createServer(async (req, res) => { let b = ""; for await (const c of req) b += c; res.writeHead(200, { "Content-Type": "application/json" });
  if (req.url.endsWith("/models")) return res.end(JSON.stringify({ data: [{ id: "claude-sonnet-5-5" }] }));
  aiCalls++; const j = JSON.parse(b); const msgs = j.messages; const lastU = String(msgs.at(-1).content?.[0]?.text ?? msgs.at(-1).content);
  const cur = String((msgs.find((m) => /^Mevcut dosya:/.test(typeof m.content === "string" ? m.content : m.content?.[0]?.text || ""))?.content?.[0]?.text) ?? msgs.find((m) => typeof m.content === "string" && /^Mevcut dosya:/.test(m.content))?.content ?? "");
  const send = (content, finish = "stop") => res.end(JSON.stringify({ choices: [{ message: { content }, finish_reason: finish }], usage: { prompt_tokens: 900, completion_tokens: 200, total_tokens: 1100 } }));
  if (/uzunluk sınırında kesildi/.test(lastU)) return send(Array.from({ length: 260 }, (_, i) => `<p class="s">Hizmet satırı ${i}: kesim, fön ve bakım.</p>`).join("\n") + "</main></body></html>");
  if (!cur) return send(BIG("Makas Kuaför"));
  prompts.push(lastU); edits++; const h1 = (cur.match(/<h1 id="t">[^<]*<\/h1>/) || [""])[0];
  if (edits === 3) return send(`<!-- ÖZET: Tema düzeltildi -->\n<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Makas</title></head><body><main><h1 id="t">Makas 3</h1><p id="alt">Randevu al, hizmetleri incele.</p>`, "length");
  if (/öğeye not bıraktı/.test(lastU)) return send(`<!-- ÖZET: Notlar uygulandı -->\n<<<ARA\n${h1}\n===\n<h1 id="t" style="color:#b00">Makas Notlu</h1>\n>>>YAZ\n<<<ARA\n<p id="alt">Randevu al, hizmetleri incele.</p>\n===\n<p id="alt"><b>Hemen randevu al</b></p>\n>>>YAZ`);
  return send(`<!-- ÖZET: Başlık güncellendi -->\n<<<ARA\n${h1}\n===\n<h1 id="t">Makas ${edits}</h1>\n>>>YAZ`);
});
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
const LIMON = (p) => p.evaluate(() => { const hit = []; const isL = (c) => /rgba?\(228, 255, 61(, (0\.[3-9]|1))?\)/.test(c);
  for (const e of document.querySelectorAll("body *")) { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue; const cs = getComputedStyle(e); if (cs.visibility === "hidden" || +cs.opacity < 0.3) continue;
    if (isL(cs.backgroundColor) || isL(cs.borderTopColor) && cs.borderTopWidth !== "0px" && cs.borderTopStyle !== "none" || (e.tagName === "svg" || e.closest("svg")) && isL(cs.fill)) { if (![...hit].some((h) => h.el.contains(e))) hit.push({ el: e, d: (e.className?.baseVal ?? e.className ?? e.tagName).toString().slice(0, 40) || e.tagName }); } }
  const top = hit.filter((h) => !hit.some((o) => o !== h && o.el.contains(h.el))); return top.map((h) => h.d); });
const LOOPS = (p) => p.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => { const cs = getComputedStyle(e), r = e.getBoundingClientRect(); return cs.animationName !== "none" && cs.animationIterationCount === "infinite" && r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none"; }).map((e) => (e.className?.baseVal ?? e.className ?? e.tagName).toString().slice(0, 40) + ":" + getComputedStyle(e).animationName));
try {
  const user = (await post("auth/register", { email: "u" + randomBytes(3).toString("hex") + "@gitmapp.test", password: "parola1234" })).token;
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); await offline(ctx); const errs = [];
  ctx.on("page", (pg) => pg.on("pageerror", (e) => errs.push(e.message)));
  const p = await ctx.newPage();
  // Misafir başlangıç
  await p.goto(webBase + "/#ana"); await p.evaluate(() => { for (const [k, v] of Object.entries({ seenVer: "999", nrSeen: true, vbarOff: true, installSnooze: 9e15 })) localStorage.setItem("gms_" + k, JSON.stringify(v)); }); await p.reload(); await p.waitForTimeout(3000);
  let L = await LIMON(p); console.log("   misafir limon:", L.join(" | ")); ok(L.length <= 3, "misafir ana sayfada en fazla 3 limon öğe (logo, boş durum maskotu, Ücretsiz başla): " + L.length);
  ok(!L.includes("cc-nc-ic"), "Yeni çalışma simgesi limon değil");
  let A = await LOOPS(p); console.log("   misafir döngü:", A.join(" | ")); ok(A.length === 0, "misafir ana sayfada sürekli dönen/parlayan süs animasyonu yok");
  // Stüdyo
  await p.evaluate((t) => localStorage.setItem("gms_tok", JSON.stringify(t)), user); await p.goto(webBase + "/#studio"); await p.reload(); await p.locator("textarea.gta").first().waitFor({ timeout: 20000 }); await p.waitForTimeout(1500);
  L = await LIMON(p); console.log("   boş stüdyo limon:", L.join(" | ")); ok(L.length <= 2, "boş Stüdyo'da en fazla 2 limon öğe: " + L.length);
  A = await LOOPS(p); ok(A.length === 0, "boş Stüdyo'da süs animasyonu yok" + (A.length ? ": " + A.join(", ") : ""));
  const frame = () => p.frameLocator('iframe[title="Önizleme"]');
  const h1 = async () => { try { return await frame().locator("#t").innerText({ timeout: 3000 }); } catch { return ""; } };
  const ask = async (text, expect) => { await p.locator("textarea.gta").first().fill(text); await p.locator("textarea.gta").first().focus(); await p.keyboard.press("Enter"); for (let i = 0; i < 120; i++) { await p.waitForTimeout(500); if (expect.test(await h1())) return; } };
  await ask("Kuaför randevu uygulaması", /Makas Kuaför/); await ask("Başlığı güncelle 1", /Makas 1/); await ask("Başlığı güncelle 2", /Makas 2/); await p.waitForTimeout(1200);
  L = await LIMON(p); console.log("   çalışılan stüdyo limon:", L.join(" | ")); ok(L.length <= 2, "üretimden sonra Stüdyo'da en fazla 2 limon öğe: " + L.length);
  A = await LOOPS(p); ok(A.length === 0, "boşta Stüdyo'da süs animasyonu yok" + (A.length ? ": " + A.join(", ") : ""));
  await p.screenshot({ path: join(SHOTS, "1-studyo.png") });
  // Akış yoğunluğu
  const sums = () => p.locator(".cc-sum").evaluateAll((els) => els.map((e) => e.getAttribute("aria-expanded")));
  let s0 = await sums(); console.log("   normal:", s0.join(",")); ok(s0.length >= 3 && s0.at(-1) === "true" && s0.slice(0, -1).every((x) => x !== "true"), "Normal: yalnız son işin adımları açık");
  await p.keyboard.press("Control+o"); await p.waitForTimeout(500); let s1 = await sums(); ok(s1.every((x) => x === "true"), "⌘/Ctrl+O → Ayrıntılı: tüm adımlar açık");
  await p.screenshot({ path: join(SHOTS, "2-ayrintili.png") });
  await p.keyboard.press("Control+o"); await p.waitForTimeout(500); let s2 = await sums(); ok(s2.every((x) => x !== "true"), "⌘/Ctrl+O → Özet: tüm adımlar kapalı, yalnız sonuç");
  await p.screenshot({ path: join(SHOTS, "3-ozet.png") });
  await p.locator('.ws-more > button[aria-label="Daha fazla araç"]').click(); await p.locator(".ccpop .ccpop-i", { hasText: "Akış: Normal" }).click(); await p.waitForTimeout(500);
  ok((await sums()).at(-1) === "true", "⋮ › Akış: Normal ile geri dönüldü");
  // Seçici
  ok(await p.locator(".picker-handle").count() === 0, "önizlemenin üstünde yüzen seçici yok");
  await p.locator(".stage-tabs .st-pick", { hasText: "Seç" }).click(); await p.waitForTimeout(300);
  ok(await p.locator('.stage-tabs .st-pick[aria-pressed="true"]').count() === 1, "Seç düğmesi önizleme sekmelerinde ve basılı");
  await frame().locator("#t").click(); await p.locator(".picked").waitFor({ timeout: 5000 }); ok(true, "Seç ile öğe seçildi");
  await p.locator("body").click({ position: { x: 5, y: 5 } }); await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  ok(await p.locator('.stage-tabs .st-pick[aria-pressed="true"]').count() === 0 && await p.locator(".picked").count() === 0, "Esc seçim modundan çıkıyor");
  // Ayarlar: akış ayrıntısı satırı
  await p.locator(".cc-me").click(); await p.locator(".smenu button", { hasText: "Ayarlar" }).click(); await p.waitForTimeout(800);
  await p.screenshot({ path: join(SHOTS, "4-ayarlar.png") });
  await p.locator("text=Yetenekler").first().click(); await p.waitForTimeout(500);
  ok(await p.locator(".fl-seg button").count() === 3, "Ayarlar › Yetenekler'de Akış ayrıntısı (Özet/Normal/Ayrıntılı) var");
  await p.keyboard.press("Escape");
  await p.goto(webBase + "/#guncel"); await p.waitForTimeout(800);
  ok((await p.locator("main").innerText()).includes("DNA ve cila"), "Güncellemeler sekmesinde v5.94 notu var");
  ok(errs.length === 0, "sayfa hatası yok" + (errs.length ? ": " + errs.join(" | ") : ""));
} finally { await browser.close(); api.kill(); for (const s of [web, ai]) s.close(); rmSync(dir, { recursive: true, force: true }); }
