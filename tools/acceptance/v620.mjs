// v6.2 kabul testi: Kod Ajanı + Full Connect — proje bağla, Full Connect denetimi, görev başlat, ajan okur, soru sorar,
// yanıtla, düzenler, PR açar, testleri bekler, otomatik yayınlar; dersler panelde görünür. Sahte GitHub ve sahte yapay zekâ.
import http from "node:http";
import crypto from "node:crypto";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SHOTS = join(ROOT, "validation/screens/v620"); mkdirSync(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webmanifest": "application/manifest+json" };
const ok = (c, m) => { console.log((c ? "✔ " : "✘ ") + m); if (!c) process.exitCode = 1; };
const listen = async (s, port = 0) => { s.listen(port, "127.0.0.1"); await once(s, "listening"); return s.address().port; };
const freePort = async () => { const s = http.createServer(); const p = await listen(s); s.close(); await once(s, "close"); return p; };

// ---- Sahte GitHub ----
const FILES = { "AGENTS.md": "- Every completed change adds a dated release_notes row.\n", "src/lib/cano/storefront-review.ts": "export const MIN_WORDS = 20;\n" };
const gh = { prs: [], merged: [], checks: 0, blobs: {} };
const ghSrv = http.createServer(async (q, r) => {
  let b = ""; for await (const c of q) b += c; const u = new URL(q.url, "http://x"); const p = u.pathname; const json = (o, s = 200) => { r.writeHead(s, { "Content-Type": "application/json" }); r.end(JSON.stringify(o)); };
  const R = "/repos/nikocan/eczab2b";
  if (p === R) return json({ permissions: { push: true }, private: true, default_branch: "main" });
  if (p === R + "/actions/workflows") return json({ workflows: ["deploy-vps.yml", "verify-pr.yml", "db-inspect.yml"].map((f, i) => ({ id: i + 1, path: ".github/workflows/" + f, name: f, state: "active" })) });
  if (p.startsWith(R + "/git/trees/") && q.method === "GET") return json({ tree: Object.keys(FILES).map((path) => ({ path, type: "blob", size: FILES[path].length })) });
  if (p.startsWith(R + "/contents/")) { const f = decodeURIComponent(p.slice((R + "/contents/").length)); return FILES[f] ? json({ encoding: "base64", content: Buffer.from(FILES[f]).toString("base64") }) : json({ message: "Not Found" }, 404); }
  if (p === R + "/git/ref/heads/main") return json({ object: { sha: "base1" } });
  if (p.startsWith(R + "/git/commits/") && q.method === "GET") return json({ tree: { sha: "tree0" } });
  if (p === R + "/git/blobs") { const sha = "b" + Object.keys(gh.blobs).length; gh.blobs[sha] = Buffer.from(JSON.parse(b).content, "base64").toString(); return json({ sha }, 201); }
  if (p === R + "/git/trees") { gh.lastTree = JSON.parse(b).tree; return json({ sha: "t1" }, 201); }
  if (p === R + "/git/commits") return json({ sha: "c" + (gh.prs.length + 1) }, 201);
  if (p === R + "/git/refs") return json({}, 201);
  if (p === R + "/pulls" && q.method === "POST") { const n = gh.prs.length + 1; gh.prs.push(JSON.parse(b)); return json({ number: n, html_url: "https://github.com/nikocan/eczab2b/pull/" + n }, 201); }
  if (/\/commits\/[^/]+\/check-runs$/.test(p)) { gh.checks++; return json({ check_runs: [{ id: 11, name: "verify", status: gh.checks > 1 ? "completed" : "in_progress", conclusion: gh.checks > 1 ? "success" : null }] }); }
  if (/\/pulls\/\d+\/merge$/.test(p)) { gh.merged.push(p); return json({ sha: "m1", merged: true }); }
  if (p.endsWith("/actions/workflows/deploy-vps.yml/runs")) return json({ workflow_runs: [{ id: 5, status: "completed", conclusion: "success", created_at: new Date().toISOString(), html_url: "https://github.com/nikocan/eczab2b/actions/runs/5" }] });
  if (p === R + "/actions/runs/5/jobs") return json({ jobs: [{ id: 21, name: "deploy", conclusion: "success", steps: [{ name: "Yukle, gecis yap, saglik kontrolu", conclusion: "success" }] }] });
  if (p.endsWith("/logs")) { r.writeHead(200); return r.end("2026-11-30T00:00:00Z Saglik kontrolu tamam"); }
  json({ message: "yok: " + q.method + " " + p }, 404);
});
// ---- Sahte yapay zekâ: Kod Ajanı protokolüyle adım adım ----
const STEPS = [
  { say: "Vitrin inceleme kurallarına bakıyorum.", action: { type: "read", path: "src/lib/cano/storefront-review.ts" } },
  { say: "Eşik için bir karar gerekiyor.", action: { type: "ask", questions: [{ question: "Tanıtım metni en az kaç kelime olsun?", header: "Eşik", options: [{ label: "20 kelime" }, { label: "30 kelime", description: "Daha ayrıntılı vitrin" }] }] } },
  { say: "Eşiği güncelliyorum.", action: { type: "edit", path: "src/lib/cano/storefront-review.ts", old: "MIN_WORDS = 20", new: "MIN_WORDS = 30" } },
  { say: "PR açıyorum.", action: { type: "finish", title: "Vitrin tanıtım eşiği 30 kelime", summary: "Kullanıcı seçimiyle eşik 30 yapıldı.", lessons: ["Vitrin kuralları src/lib/cano/storefront-review.ts içinde; değişiklikte sürüm notu ekle."] } },
];
const seen = [];
const aiSrv = http.createServer(async (q, r) => { let b = ""; for await (const c of q) b += c; const json = (o) => { r.writeHead(200, { "Content-Type": "application/json" }); r.end(JSON.stringify(o)); };
  if (q.url.endsWith("/models")) return json({ data: [{ id: "claude-sonnet-5-5" }] });
  const j = JSON.parse(b); const n = j.messages.filter((m) => m.role === "assistant").length; seen.push(j.messages.at(-1)); json({ choices: [{ message: { content: JSON.stringify(STEPS[Math.min(n, STEPS.length - 1)]) }, finish_reason: "stop" }], usage: { total_tokens: 30 } }); });
const aiBase = "http://127.0.0.1:" + await listen(aiSrv) + "/v1";
const ghBase = "http://127.0.0.1:" + await listen(ghSrv);
const dir = mkdtempSync(join(tmpdir(), "gitmapp-v620-")); const apiPort = await freePort(), webPort = await freePort();
const apiBase = "http://127.0.0.1:" + apiPort, webBase = "http://127.0.0.1:" + webPort;
const env = { ...process.env, PORT: String(apiPort), DB_PATH: join(dir, "db"), FIGMA_DIR: join(dir, "figma"), AI_BASE: aiBase, AI_KEY: "k-test-123456789012", AI_MODEL: "claude-sonnet-5-5", SECRET: crypto.randomBytes(32).toString("hex"), ADMIN_EMAIL: "y@gitmapp.test", SITE_URL: webBase, CORS_EXTRA: webBase, API_URL: apiBase, GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", TEST_GH_API: ghBase, GITHUB_TOKEN: "gh-test", AGENT_POLL_MS: "200" };
const adminPw = execFileSync(process.execPath, [join(ROOT, "server/server.mjs"), "create-admin"], { env, encoding: "utf8" }).match(/Şifre: (\S+)/)[1];
const api = spawn(process.execPath, [join(ROOT, "server/server.mjs")], { env, stdio: ["ignore", "pipe", "inherit"] }); await once(api.stdout, "data");
const web = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/config.js") { res.writeHead(200, { "Content-Type": "text/javascript" }); return res.end(`window.GMS_CONFIG={api:${JSON.stringify(apiBase)}};`); } if (p === "/sw.js") { res.writeHead(404); return res.end(); } if (p.endsWith("/")) p += "index.html"; const f = normalize(join(ROOT, p)); if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": MIME[extname(f)] || "application/octet-stream" }); res.end(readFileSync(f)); });
await listen(web, webPort);
const post = async (path, body, t) => (await fetch(apiBase + "/api/" + path, { method: "POST", headers: { "Content-Type": "application/json", ...(t ? { Authorization: "Bearer " + t } : {}) }, body: JSON.stringify(body) })).json();
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const offline = async (ctx) => { const d = process.env.GMS_CDN_DIR; if (!d) return;
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, body: "" }));
  await ctx.route("https://cdn.jsdelivr.net/**", (r) => r.abort());
  await ctx.route("https://unpkg.com/**", (r) => { const m = new URL(r.request().url()).pathname.match(/^\/([^@/]+)@([^/]+)\/(.+)$/); const f = m && join(d, m[1] + "-" + m[2], m[3]); return f && existsSync(f) ? r.fulfill({ status: 200, contentType: "text/javascript", body: readFileSync(f) }) : r.abort(); }); };
const prep = async (p, t) => { await p.goto(webBase + "/#ana"); await p.evaluate((t) => { for (const [k, v] of Object.entries({ tok: t, seenVer: "999", nrSeen: true, vbarOff: true, installSnooze: 9e15, tourDone: true })) localStorage.setItem("gms_" + k, JSON.stringify(v)); }, t); };
try {
  const tok = (await post("auth/login", { email: env.ADMIN_EMAIL, password: adminPw })).token;
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const errs = [];
  await offline(ctx); ctx.on("page", (pg) => pg.on("pageerror", (e) => errs.push(e.message)));
  const p = await ctx.newPage(); await prep(p, tok); p.on("dialog", (d) => d.accept());
  await p.goto(webBase + "/#kod-ajani"); await p.reload();
  try { await p.getByRole("button", { name: "Proje bağla" }).first().waitFor({ timeout: 20000 }); } catch (e) { await p.screenshot({ path: join(SHOTS, "0-hata.png") }); console.log("HATA ekranı:", (await p.locator("body").innerText()).slice(0, 600), errs); throw e; }
  ok(await p.locator("h1", { hasText: "Kod Ajanı" }).count() === 1, "Kod Ajanı ekranı açıldı");
  await p.getByRole("button", { name: "Proje bağla" }).first().click();
  const f = p.locator(".ka-form");
  await f.locator("input").nth(0).fill("nikocan/eczab2b");
  await f.locator("input").nth(1).fill("Ecza B2B · Oti");
  await f.locator("input").nth(4).fill("deploy-vps.yml");
  await f.locator("input").nth(5).fill("db-inspect.yml");
  await f.locator('input[type="checkbox"]').check();
  await f.getByRole("button", { name: "Kaydet" }).click();
  await p.locator(".ka-conn.ok").first().waitFor({ timeout: 10000 });
  const connTxt = await p.locator(".ka-side").innerText();
  ok(/yazma izni var/.test(connTxt) && /deploy-vps\.yml/.test(connTxt) && /db-inspect\.yml/.test(connTxt), "Full Connect: depo, yayın ve sunucu iş akışı bağlı");
  await p.screenshot({ path: join(SHOTS, "1-full-connect.png") });
  await p.locator(".ka-prompt textarea").fill("Oti vitrin incelemesinde tanıtım metni eşiğini gözden geçir ve uygula");
  await p.getByRole("button", { name: "Başlat" }).click();
  await p.locator(".ka-q").waitFor({ timeout: 20000 });
  ok(/Tanıtım metni en az kaç kelime/.test(await p.locator(".ka-q").innerText()), "ajan çoktan seçmeli soru sordu");
  ok(/okuma/.test(await p.locator(".ka-flow").innerText()), "okuma adımları tek satırda toplandı");
  await p.screenshot({ path: join(SHOTS, "2-soru.png") });
  await p.locator(".ka-q").getByRole("button", { name: "30 kelime" }).click();
  await p.locator(".ka-q").getByRole("button", { name: "Yanıtla" }).click();
  await p.locator(".ka-result").waitFor({ timeout: 30000 });
  const res = await p.locator(".ka-run").innerText();
  ok(/Canlıya alındı/.test(res), "testler geçti, birleştirildi ve canlıya alındı");
  ok(/PR #1/.test(res) && /Testler geçti/.test(res) && /Yayın: Başarılı/.test(res), "PR, test ve yayın satırları akışta");
  ok(Object.values(gh.blobs).some((t) => /MIN_WORDS = 30/.test(t)), "değişiklik GitHub'a commit edildi (30 kelime)");
  ok(seen.some((m) => /30 kelime/.test(String(m.content))), "kullanıcının yanıtı modele iletildi");
  ok(gh.merged.length === 1, "PR squash ile birleştirildi");
  await p.waitForTimeout(2500);
  ok(/storefront-review\.ts içinde/.test(await p.locator(".ka-side").innerText()), "ajanın çıkardığı ders panelde");
  await p.screenshot({ path: join(SHOTS, "3-canliya-alindi.png"), fullPage: true });
  // v6.8 bağlam kapsülü
  const pill = p.locator(".ka-run .cpill");
  ok(await pill.count() === 1 && await pill.getByRole("button", { name: /İlerleme/ }).getAttribute("aria-pressed") === "true", "kapsül: İlerleme açık ve halkalı");
  await pill.getByRole("button", { name: /Çıktılar/ }).click();
  ok(/storefront-review\.ts/.test(await p.locator(".ka-out").innerText()) && /PR #1/.test(await p.locator(".ka-out").innerText()), "kapsül: Çıktılar değişen dosyayı ve PR'ı gösteriyor");
  ok(/panel=ciktilar/.test(await p.evaluate(() => location.hash)), "açık panel adrese yazıldı");
  await pill.getByRole("button", { name: "Diğer işlemler" }).click();
  const menuTxt = await p.locator(".cpill-menu").innerText();
  ok(/PR #1 aç/.test(menuTxt) && /Yayın kaydını aç/.test(menuTxt) && /Çalıştırmayı kapat/.test(menuTxt), "⋯ menüsü: PR, yayın kaydı, kapat");
  await p.screenshot({ path: join(SHOTS, "4-kapsul-menu.png") });
  await p.keyboard.press("Escape");
  ok(await p.locator(".cpill-menu").count() === 0, "Esc menüyü kapattı");
  await p.keyboard.press("Control+1");
  ok(await p.locator(".ka-flow").count() === 1, "⌘1/Ctrl+1 İlerleme'ye döndü");
  await p.reload(); await p.locator(".ka-h").first().click(); await p.locator(".ka-run .cpill").waitFor();
  ok(await p.locator(".ka-flow").count() === 1, "yeniden yüklemede adres paneli korunuyor");
  // Oti anahtarı: dış sistem yalnız bu projeye görev gönderebilir
  await p.getByRole("button", { name: /Oti'ye bağla/ }).click(); await p.locator(".ka-key code").waitFor();
  const key = await p.locator(".ka-key code").innerText();
  const bad = await fetch(apiBase + "/api/agent/runs", { method: "POST", headers: { "Content-Type": "application/json", "x-gitmapp-agent-key": "gma_yanlis" }, body: JSON.stringify({ task: "deneme görevi uzun" }) });
  ok(bad.status === 401, "yanlış Oti anahtarı reddedildi");
  ok(/^gma_/.test(key), "Oti için proje anahtarı üretildi");
  const anon = await fetch(apiBase + "/api/agent/projects"); ok(anon.status === 401, "girişsiz erişim yok");
  ok(errs.length === 0, "sayfa hatası yok" + (errs.length ? ": " + errs.join(" | ") : ""));
} finally { await browser.close(); api.kill(); for (const s of [web, aiSrv, ghSrv]) s.close(); rmSync(dir, { recursive: true, force: true }); }
