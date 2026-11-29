// v6.0 kabul testi: Elementler sayfası (Tabler kitaplığı, arama, kod, bağlantıdan kitaplık) ve Topluluk becerileri (içe aktar → yükle).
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
const SHOTS = join(ROOT, "validation/screens/v600"); mkdirSync(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp" };
const ok = (c, m) => { console.log((c ? "✔ " : "✘ ") + m); if (!c) process.exitCode = 1; };
const listen = async (s, port = 0) => { s.listen(port, "127.0.0.1"); await once(s, "listening"); return s.address().port; };
const freePort = async () => { const s = http.createServer(); const p = await listen(s); s.close(); await once(s, "close"); return p; };

import zlib from "node:zlib";


const UIPAGE = `<!doctype html><html><head><title>Mini UI Kit</title><style>.card{border:1px solid #ccc;padding:12px;margin:8px}</style></head><body><header><nav>menü</nav></header><main>
<h2>Butonlar</h2><div class="card"><h3 class="card-title">Birincil buton</h3><button class="btn">Kaydet</button></div><div class="card"><h3 class="card-title">İkincil buton</h3><button class="btn">Vazgeç</button></div>
<h2>Uyarılar</h2><div class="card"><h3 class="card-title">Başarı uyarısı</h3><div class="alert">Kaydedildi</div></div></main></body></html>`;
const ui = http.createServer((q, r) => { r.writeHead(200, { "Content-Type": "text/html" }); r.end(UIPAGE); });
const uiBase = "http://127.0.0.1:" + await listen(ui);
const aiSrv = http.createServer(async (q, r) => { let b = ""; for await (const c of q) b += c; const json = (o) => { r.writeHead(200, { "Content-Type": "application/json" }); r.end(JSON.stringify(o)); };
  if (q.url.endsWith("/models")) return json({ data: [{ id: "claude-sonnet-5-5" }] });
  json({ choices: [{ message: { content: JSON.stringify({ uygun: true, name: "Erişilebilir formlar", who: "Tüm formlar", body: "FORM: her alanın görünür etiketi olsun, hata mesajı alanın altında çıksın.\nKURALLAR: zorunlu alanlar işaretli, odak halkası görünür, gönder düğmesi tek ve belirgin.", checks: ["<label|etiket"] }) }, finish_reason: "stop" }], usage: { total_tokens: 30 } }); });
const aiBase = "http://127.0.0.1:" + await listen(aiSrv) + "/v1";
const dir = mkdtempSync(join(tmpdir(), "gitmapp-v600-")); const apiPort = await freePort(), webPort = await freePort();
const apiBase = "http://127.0.0.1:" + apiPort, webBase = "http://127.0.0.1:" + webPort;
const env = { ...process.env, PORT: String(apiPort), DB_PATH: join(dir, "db"), FIGMA_DIR: join(dir, "figma"), ELEMENTS_ALLOW_LOCAL: "1", AI_BASE: aiBase, AI_KEY: "k-test-123456789012", AI_MODEL: "claude-sonnet-5-5", SECRET: crypto.randomBytes(32).toString("hex"), ADMIN_EMAIL: "y@gitmapp.test", SITE_URL: webBase, CORS_EXTRA: webBase, API_URL: apiBase, GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", SIGNUP_CREDITS: "50" };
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
  const tok = (await post("auth/login", { email: env.ADMIN_EMAIL, password: adminPw })).token;
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const errs = [];
  await offline(ctx); await ctx.route("https://cdn.jsdelivr.net/**", (r) => r.abort());
  ctx.on("page", (pg) => pg.on("pageerror", (e) => errs.push(e.message)));
  const p = await ctx.newPage(); await prep(p, tok); p.on("dialog", (d) => d.accept());
  await p.goto(webBase + "/#elementler"); await p.reload();
  await p.locator(".el-tile").first().waitFor({ timeout: 20000 });
  ok(await p.locator(".kat-tabs, nav").getByText("Elementler").count() >= 1, "Katalog'da Elementler sekmesi var");
  ok(await p.locator(".el-tile").count() === 68, "Tabler: 68 bileşen sayfası");
  ok(/440/.test(await p.locator(".el-libs").innerText()) && /MIT/.test(await p.locator(".el-lic").innerText()), "440 element, MIT lisansı ve kaynak gösteriliyor");
  await p.screenshot({ path: join(SHOTS, "1-elementler.png") });
  await p.locator(".el-tile", { hasText: /^Button/ }).first().click();
  await p.locator(".el-item").first().waitFor();
  ok(await p.locator(".el-item").count() >= 20 && await p.locator(".el-item iframe").count() >= 20, "Button sayfasında 20+ canlı önizleme");
  await p.locator(".el-item").first().getByRole("button", { name: /^Kod/ }).click();
  ok(/class="btn/.test(await p.locator(".el-code").first().innerText()), "kod görünümü");
  await p.screenshot({ path: join(SHOTS, "2-button.png") });
  await p.locator('input[aria-label="Element ara"]').fill("modal"); await p.waitForTimeout(300);
  ok(/element bulundu/.test(await p.locator(".el-main").innerText()) && await p.locator(".el-item").count() > 0, "arama çalışıyor");
  await p.locator('input[aria-label="Element ara"]').fill("");
  await p.locator(".el-dark input").check(); await p.waitForTimeout(200);
  ok((await p.locator(".el-item iframe").first().getAttribute("srcdoc")).includes('data-bs-theme="dark"'), "koyu tema önizlemeye uygulanıyor");

  // Bağlantıdan element al
  await p.locator(".el-adm summary").click();
  await p.locator('input[aria-label="Element sayfası bağlantısı"]').fill(uiBase + "/ui.html");
  await p.getByRole("button", { name: "Elementleri bul" }).click();
  await p.locator(".el-cands li").first().waitFor({ timeout: 10000 });
  ok(await p.locator(".el-cands li").count() === 3, "sayfa 3 elemente ayrıldı (menü atlandı)");
  ok(/Butonlar › Birincil buton/.test(await p.locator(".el-cands").innerText()), "grup ve ad başlıklardan alındı");
  await p.locator('input[aria-label="Lisans"]').fill("MIT");
  await p.getByRole("button", { name: /elementi kaydet/ }).click();
  await p.locator(".el-libs .chip.on", { hasText: "Mini UI Kit" }).waitFor({ timeout: 10000 });
  await p.locator(".el-tile").first().waitFor();
  ok(await p.locator(".el-tile").count() === 2, "yeni kitaplık 2 grupla açıldı");
  await p.screenshot({ path: join(SHOTS, "3-yeni-kitaplik.png") });

  // Topluluk becerileri
  await p.goto(webBase + "/#beceriler"); await p.waitForTimeout(1500);
  await p.locator(".sk-imp summary").click();
  await p.locator(".sk-imp .chip", { hasText: "Metin yapıştır" }).click();
  await p.locator('textarea[aria-label="Beceri metni"]').fill("Her formda alan etiketleri görünür olsun, hata mesajı alanın altında çıksın, zorunlu alanlar işaretlensin.");
  await p.locator('input[aria-label="Kaynak bağlantısı"]').fill("https://example.com/form-becerisi");
  await p.getByRole("button", { name: "Becerileri bul" }).click();
  await p.locator(".sk-imp .el-cands li").waitFor({ timeout: 10000 });
  await p.locator('input[aria-label="Beceri lisansı"]').fill("CC BY 4.0");
  await p.getByRole("button", { name: /beceriyi uyarla ve ekle/ }).click();
  await p.locator(".sk-cc", { hasText: "Erişilebilir formlar" }).waitFor({ timeout: 15000 });
  ok(/example\.com/.test(await p.locator(".sk-cc").innerText()) && /CC BY 4\.0/.test(await p.locator(".sk-cc").innerText()), "beceri kaynak ve lisansıyla görünüyor");
  await p.screenshot({ path: join(SHOTS, "4-topluluk-becerileri.png") });

  const u = await ctx.newPage(); const ut = (await post("auth/register", { email: "k@gitmapp.test", password: "uzun-bir-sifre-1" })).token; await prep(u, ut);
  await u.goto(webBase + "/#beceriler"); await u.reload(); await u.locator(".sk-cc").waitFor({ timeout: 15000 });
  ok(await u.locator(".sk-imp").count() === 0, "kullanıcı içe aktarma panelini görmez");
  await u.locator(".sk-cc").getByRole("button", { name: "Beceriyi yükle" }).click();
  ok(await u.locator(".sk-cc .cl-st", { hasText: "Yüklü" }).count() === 1, "kullanıcı beceriyi yükledi");
  ok((await u.evaluate(() => localStorage.getItem("gms_skills") || "")).includes("topluluk-"), "beceri yeni üretimlerde kullanılacak");
  await u.goto(webBase + "/#elementler"); await u.reload(); await u.locator(".el-tile").first().waitFor({ timeout: 15000 });
  ok(await u.locator(".el-adm").count() === 0 && /Mini UI Kit/.test(await u.locator(".el-libs").innerText()), "kullanıcı yeni kitaplığı görür, yönetici aracını görmez");

  await p.goto(webBase + "/#guncel"); await p.waitForTimeout(800);
  ok((await p.locator("main").innerText()).includes("Elementler sayfası"), "Güncellemeler sekmesinde v6.0 notu var");
  ok(errs.length === 0, "sayfa hatası yok" + (errs.length ? ": " + errs.join(" | ") : ""));
  const m = await browser.newContext({ ...devices["iPhone 13"] }); await offline(m); await m.route("https://cdn.jsdelivr.net/**", (r) => r.abort()); const mp = await m.newPage(); await prep(mp, tok); await mp.goto(webBase + "/#elementler"); await mp.reload(); await mp.waitForTimeout(2500);
  const w = await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(w <= 1, "telefonda yatay taşma yok"); await mp.screenshot({ path: join(SHOTS, "5-telefon.png") }); await m.close();
} finally { await browser.close(); api.kill(); for (const s of [web, aiSrv, ui]) s.close(); rmSync(dir, { recursive: true, force: true }); }
