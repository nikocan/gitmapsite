// v6.6.0 kabul testi: yönetişim — açıklar ve SLA, değişiklik talebi (standart uygula + normal onay sayfası), denetim kaydı, kurallar.
// Çalıştırma: node tools/acceptance/v660.mjs
import http from "node:http";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SHOTS = join(ROOT, "validation/screens/v660"); mkdirSync(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp" };
const freePort = async () => { const s = http.createServer(); s.listen(0, "127.0.0.1"); await once(s, "listening"); const p = s.address().port; s.close(); await once(s, "close"); return p; };
const ok = (c, m) => { console.log((c ? "✔ " : "✘ ") + m); if (!c) process.exitCode = 1; };
const dir = mkdtempSync(join(tmpdir(), "gitmapp-v660-")); const outbox = join(dir, "outbox"); const apiPort = await freePort(), webPort = await freePort();
const apiBase = "http://127.0.0.1:" + apiPort, webBase = "http://127.0.0.1:" + webPort;
const mails = () => { try { return readdirSync(outbox).sort().map((f) => JSON.parse(readFileSync(join(outbox, f), "utf8"))); } catch { return []; } };
const target = http.createServer((req, res) => { res.writeHead(new URL(req.url, "http://x").pathname === "/" ? 200 : 404, { "Content-Type": "text/html", Server: "Apache/2.4.29", "Set-Cookie": "PHPSESSID=1" }); res.end("<html><body><h1>Firma</h1><script src=/jquery-1.12.4.min.js></script></body></html>"); });
target.listen(0, "127.0.0.1"); await once(target, "listening"); const targetUrl = "http://127.0.0.1:" + target.address().port + "/";
const api = spawn(process.execPath, [join(ROOT, "server/server.mjs")], { env: { ...process.env, PORT: String(apiPort), DB_PATH: join(dir, "db"), SECRET: randomBytes(32).toString("hex"), ADMIN_EMAIL: "y@gitmapp.test", SITE_URL: webBase, CORS_EXTRA: webBase, API_URL: apiBase, GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", AI_KEY: "", CORE_ALLOW_LOCAL: "1", CORE_POLL_MS: "600", MAIL_OUTBOX_DIR: outbox }, stdio: ["ignore", "pipe", "inherit"] }); await once(api.stdout, "data");
const web = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/config.js") { res.writeHead(200, { "Content-Type": "text/javascript" }); return res.end(`window.GMS_CONFIG={api:${JSON.stringify(apiBase)}};`); } if (p === "/sw.js") { res.writeHead(404); return res.end(); } if (p.endsWith("/")) p += "index.html"; const f = normalize(join(ROOT, p)); if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": MIME[extname(f)] || "application/octet-stream" }); res.end(readFileSync(f)); }); web.listen(webPort, "127.0.0.1"); await once(web, "listening");
const browser = await chromium.launch(); let agentProc;
const prep = async (p, t) => { await p.goto(webBase + "/#ana"); await p.evaluate((t) => { for (const [k, v] of Object.entries({ tok: t, seenVer: "999", nrSeen: true, vbarOff: true, installSnooze: 9e15, tourDone: true })) localStorage.setItem("gms_" + k, JSON.stringify(v)); }, t); };
const call = async (m, p, body, tok) => (await fetch(apiBase + p, { method: m, headers: { "Content-Type": "application/json", Authorization: "Bearer " + tok }, body: body ? JSON.stringify(body) : undefined })).json();
try {
  const reg = await (await fetch(apiBase + "/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "gov@firma.test", password: "parola-1234", name: "Ayşe Yılmaz" }) })).json(); const T = reg.token;
  const site = (await call("POST", "/api/core/sites", { method: "agent", url: targetUrl, name: "Firma sunucusu" }, T)).site;
  await call("POST", `/api/core/sites/${site.id}/scan`, {}, T);
  const at = await call("POST", `/api/core/sites/${site.id}/agent-token`, {}, T);
  const root = join(dir, "www"); mkdirSync(root); writeFileSync(join(root, "index.html"), "<h1>eski</h1>");
  for (const a of [["init", "-q", "-b", "main"], ["add", "-A"], ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "ilk"]]) execFileSync("git", a, { cwd: root });
  const cfg = join(dir, "core_agent.json"); const py = join(ROOT, "core-agent/core_agent.py"); execFileSync("python3", [py, "setup", "--server", apiBase, "--token", at.token, "--root", root, "--allow-write", "--config", cfg], { env: { ...process.env, HOME: dir } });
  agentProc = spawn("python3", [py, "run", "--config", cfg], { env: { ...process.env, HOME: dir }, stdio: "ignore" });
  // onaylı yönetici yetkili
  await call("POST", "/api/reports/recipients", { email: "mudur@firma.test", name: "Murat Demir", role: "Yönetici" }, T); await new Promise((r) => setTimeout(r, 300));
  await fetch(apiBase + mails().find((m) => m.to === "mudur@firma.test").text.match(/\/api\/reports\/confirm\/[\w-]+/)[0]);

  const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 2 }); const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(e.message)); page.on("dialog", (d) => d.accept());
  await prep(page, T); await page.goto(webBase + "/#core?site=" + site.id); await page.reload(); await page.locator(".core-tabs").waitFor({ timeout: 20000 });
  // Kurallar
  await page.locator(".gov-sla input").first().waitFor(); ok(await page.locator(".gov-sla input").count() === 4, "Genel: yönetişim kuralları kartı");
  // Açıklar
  await page.getByRole("tab", { name: /Açıklar ve SLA/ }).click(); await page.locator(".core-find li").first().waitFor({ timeout: 15000 });
  ok(/son tarih/.test(await page.locator(".core-find li").first().innerText()), "bulgularda SLA son tarihi");
  const banner = page.locator(".core-find li", { hasText: "Sunucu sürümü" });
  await banner.getByRole("button", { name: "Riski kabul et" }).click(); await banner.getByLabel("Gerekçe").fill("Eski yük dengeleyici; WAF kuralı başlığı maskeliyor, Q1'de değişecek");
  await banner.getByRole("button", { name: "Kaydet" }).click(); await page.waitForTimeout(500);
  await page.locator(".erp-seg button", { hasText: "Kabul" }).click(); ok(/Kabul edilen risk/.test(await page.locator(".core-find").innerText()), "risk gerekçe ve tarihle kabul edildi");
  await page.locator(".erp-seg button", { hasText: "Açık" }).first().click(); await page.screenshot({ path: join(SHOTS, "1-aciklar.png") });
  // Değişiklik: standart, uygula
  await page.getByRole("tab", { name: /Değişiklikler/ }).click(); await page.getByRole("button", { name: "+ Yeni talep" }).click();
  await page.locator(".gov-cr input").first().fill("Karşılama başlığını güncelle"); await page.locator(".gov-cr select").first().selectOption("standart");
  await page.getByLabel("Yeni dal adı").fill("core/baslik");
  await page.getByRole("button", { name: "+ İşlem ekle" }).click(); await page.getByLabel("Dal", { exact: true }).first().fill("core/baslik"); await page.getByLabel("Dosya yolu").fill("index.html"); await page.getByLabel("Dosya içeriği").fill("<h1>yeni</h1>");
  await page.getByRole("button", { name: "+ İşlem ekle" }).click(); await page.locator(".gov-task").nth(2).getByLabel("İşlem", { exact: true }).selectOption("commit"); await page.locator(".gov-task").nth(2).getByLabel("Dal", { exact: true }).fill("core/baslik"); await page.getByLabel("Commit mesajı").fill("Başlık güncellendi");
  await page.getByLabel(/Geri alma planı/).fill("Gerekirse core/baslik dalı silinir; canlı klasöre dokunulmadığı için başka işlem gerekmez (5 dk, Ayşe).");
  await page.screenshot({ path: join(SHOTS, "2-talep.png") });
  await page.getByRole("button", { name: "Talebi oluştur" }).click(); await page.locator(".core-hist li").first().waitFor();
  await page.locator(".core-hist .core-find-t").first().click(); await page.getByRole("button", { name: "Uygula", exact: true }).click();
  await page.locator(".core-hist .core-st", { hasText: "Uygulandı" }).waitFor({ timeout: 25000 }); ok(true, "standart değişiklik bağlayıcıyla uygulandı");
  ok(/Başlık güncellendi/.test(execFileSync("git", ["log", "--oneline", "core/baslik", "-n", "1"], { cwd: root }).toString()) && readFileSync(join(root, "index.html"), "utf8") === "<h1>eski</h1>", "dalda commit var, canlı değişmedi");
  await page.locator(".core-hist .core-find-t").first().click(); await page.locator(".core-hist .core-find-t").first().click();
  await page.getByLabel("Gözden geçirme").fill("Başlık dalda güncellendi; PR ile birleştirilecek, sorun yok."); await page.getByRole("button", { name: "Gözden geçir ve kapat" }).click();
  await page.locator(".core-hist .core-st", { hasText: "Kapandı" }).waitFor({ timeout: 8000 }); ok(true, "uygulama sonrası gözden geçirme ile kapandı");
  // Normal değişiklik → onay sayfası
  const nc = await call("POST", `/api/gov/sites/${site.id}/changes`, { title: "Canlıyı güncelle", type: "normal", risk: "orta", reason: "Güvenlik başlıkları", tasks: [{ type: "pull", args: {} }], rollback: "Önceki commit'e git checkout ile dönülür ve servis yeniden başlatılır (10 dk, BT).", approverId: (await call("GET", `/api/gov/sites/${site.id}/changes`, null, T)).approvers[0].id }, T);
  await new Promise((r) => setTimeout(r, 300)); const link = mails().find((m) => m.to === "mudur@firma.test" && /onaylayın/.test(m.subject)).text.match(/https?:\/\/\S+\/decide\/[\w-]+/)[0].replace(/^https?:\/\/[^/]+/, apiBase);
  const dp = await ctx.newPage(); await dp.goto(link); ok(await dp.getByRole("button", { name: "Onaylıyorum" }).count() === 1, "yetkili onay sayfası (betiksiz form)");
  await dp.screenshot({ path: join(SHOTS, "3-onay-sayfasi.png") }); await dp.getByRole("button", { name: "Onaylıyorum" }).click(); await dp.locator("text=onayınız kaydedildi").waitFor(); ok(true, "yetkili e-postadaki sayfadan onayladı");
  await page.reload(); await page.getByRole("tab", { name: /Değişiklikler/ }).click(); await page.locator(".core-hist li", { hasText: nc.change.id }).locator(".core-st", { hasText: "Onaylandı" }).waitFor({ timeout: 8000 }); ok(true, "uygulamada onaylandı görünüyor");
  // Denetim kaydı
  await page.getByRole("tab", { name: /Denetim kaydı/ }).click(); await page.locator(".gov-audit li").first().waitFor();
  ok(/Zincir sağlam/.test(await page.locator(".core-note").first().innerText()), "denetim zinciri sağlam");
  ok(/Değişiklik onaylandı/.test(await page.locator(".gov-audit").innerText()) && /Murat Demir/.test(await page.locator(".gov-audit").innerText()), "onay, onaylayanın adıyla kayıtta");
  await page.screenshot({ path: join(SHOTS, "4-denetim.png") });
  const m = await browser.newContext({ ...devices["iPhone 13"] }); const mp = await m.newPage(); mp.on("pageerror", (e) => errs.push(e.message));
  await prep(mp, T); await mp.goto(webBase + "/#core?site=" + site.id); await mp.reload(); await mp.locator(".core-tabs").waitFor({ timeout: 20000 });
  for (const t of [/Açıklar/, /Değişiklikler/, /Denetim/]) { await mp.getByRole("tab", { name: t }).click(); await mp.waitForTimeout(500); }
  ok(await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1, "telefonda yatay taşma yok"); await mp.screenshot({ path: join(SHOTS, "5-telefon.png") });
  ok(!errs.length, "sayfa hatası yok" + (errs.length ? ": " + errs.join(" | ") : ""));
} finally { agentProc?.kill(); await browser.close(); api.kill(); web.close(); target.close(); rmSync(dir, { recursive: true, force: true }); }
