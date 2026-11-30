// v6.3.0 kabul testi: Core Agent sayfası, tarama, sahiplik doğrulama ve gerçek Python bağlayıcıyla görevler.
// Çalıştırma: node tools/acceptance/v613.mjs
import http from "node:http";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SHOTS = join(ROOT, "validation/screens/v613"); mkdirSync(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp" };
const freePort = async () => { const s = http.createServer(); s.listen(0, "127.0.0.1"); await once(s, "listening"); const p = s.address().port; s.close(); await once(s, "close"); return p; };
const ok = (c, m) => { console.log((c ? "✔ " : "✘ ") + m); if (!c) process.exitCode = 1; };
const dir = mkdtempSync(join(tmpdir(), "gitmapp-v613-")); const apiPort = await freePort(), webPort = await freePort();
const apiBase = "http://127.0.0.1:" + apiPort, webBase = "http://127.0.0.1:" + webPort;
// Zayıf hedef site (yerel)
const state = {};
const target = http.createServer((req, res) => { const p = new URL(req.url, "http://x").pathname;
  if (p === "/") { res.writeHead(200, { "Content-Type": "text/html", Server: "Apache/2.4.29", "X-Powered-By": "PHP/7.2", "Set-Cookie": "PHPSESSID=1; path=/" }); return res.end('<html><head><meta name="generator" content="WordPress 5.1"><script src="/jquery-1.12.4.min.js"></script></head><body><h1>Firma</h1></body></html>'); }
  if (p === "/.env") { res.writeHead(200, { "Content-Type": "text/plain" }); return res.end("DB_PASSWORD=x\n"); }
  if (p === "/.well-known/gitmapp-verify.txt" && state.token) { res.writeHead(200); return res.end(state.token); }
  res.writeHead(404); res.end(); });
target.listen(0, "127.0.0.1"); await once(target, "listening"); const targetUrl = "http://127.0.0.1:" + target.address().port + "/";
const api = spawn(process.execPath, [join(ROOT, "server/server.mjs")], { env: { ...process.env, PORT: String(apiPort), DB_PATH: join(dir, "db"), SECRET: randomBytes(32).toString("hex"), ADMIN_EMAIL: "y@gitmapp.test", SITE_URL: webBase, CORS_EXTRA: webBase, API_URL: apiBase, GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", AI_KEY: "", CORE_ALLOW_LOCAL: "1", CORE_POLL_MS: "1000" }, stdio: ["ignore", "pipe", "inherit"] }); await once(api.stdout, "data");
const web = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/config.js") { res.writeHead(200, { "Content-Type": "text/javascript" }); return res.end(`window.GMS_CONFIG={api:${JSON.stringify(apiBase)}};`); } if (p === "/sw.js") { res.writeHead(404); return res.end(); } if (p.endsWith("/")) p += "index.html"; const f = normalize(join(ROOT, p)); if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": MIME[extname(f)] || "application/octet-stream" }); res.end(readFileSync(f)); }); web.listen(webPort, "127.0.0.1"); await once(web, "listening");
const browser = await chromium.launch(); let agentProc = null;
const prep = async (p, t) => { await p.goto(webBase + "/#ana"); await p.evaluate((t) => { for (const [k, v] of Object.entries({ tok: t, seenVer: "999", nrSeen: true, vbarOff: true, installSnooze: 9e15, tourDone: true })) localStorage.setItem("gms_" + k, JSON.stringify(v)); }, t); };
try {
  const reg = await (await fetch(apiBase + "/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "core@gitmapp.test", password: "parola-1234", name: "Core" }) })).json();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 2 }); const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  page.on("dialog", (d) => d.accept());
  await prep(page, reg.token); await page.goto(webBase + "/#core"); await page.reload();
  await page.locator(".core-intro .core-method").first().waitFor({ timeout: 20000 });
  ok(await page.locator(".core-intro .core-method").count() === 5, "boş durumda 5 bağlanma yöntemi");
  await page.screenshot({ path: join(SHOTS, "1-baslangic.png") });

  // Yalnız web adresi → temel tarama
  await page.getByRole("button", { name: /Yeni bağlantı/ }).click();
  await page.locator(".core-connect .core-method", { hasText: "Yalnız web adresi" }).click();
  await page.locator(".core-form input").first().fill(targetUrl); await page.locator(".core-form").getByRole("button", { name: "Bağla" }).click();
  await page.locator(".core-site-head").waitFor();
  ok(/Sahiplik doğrulanmadı/.test(await page.locator(".core-badges").innerText()), "yeni site doğrulanmamış görünüyor");
  await page.getByRole("tab", { name: /Güvenlik taraması/ }).click();
  ok(await page.getByRole("button", { name: "Derin tarama" }).isDisabled(), "doğrulanmadan derin tarama kapalı");
  await page.getByRole("button", { name: "Temel tarama" }).click(); await page.locator(".core-find li").first().waitFor({ timeout: 20000 });
  const titles = await page.locator(".core-find li b").allInnerTexts();
  ok(titles.some((t) => /HTTPS kullanmıyor/.test(t)) && titles.some((t) => /Eski jQuery/.test(t)) && titles.some((t) => /Çerez/.test(t)), "temel tarama bulguları: " + titles.length);
  await page.locator(".core-find-t").first().click(); ok(await page.locator(".core-fix").count() === 1, "bulguda düzeltme adımı açılıyor");
  await page.screenshot({ path: join(SHOTS, "2-tarama.png") });

  // Sahiplik doğrulama (dosya) → derin tarama
  await page.getByRole("tab", { name: /Genel/ }).click();
  state.token = await page.locator(".core-verify li").nth(1).locator("code").innerText();
  await page.getByRole("button", { name: "Doğrula" }).click(); await page.locator(".core-badge.ok", { hasText: "Sahiplik doğrulandı" }).waitFor({ timeout: 15000 });
  ok(true, "sahiplik dosyayla doğrulandı");
  await page.getByRole("tab", { name: /Güvenlik taraması/ }).click(); await page.getByRole("button", { name: "Derin tarama" }).click();
  await page.locator(".core-find li", { hasText: ".env dosyası herkese açık" }).waitFor({ timeout: 20000 });
  ok(/Kritik/i.test((await page.locator(".core-find li .core-sev").first().textContent()) || ""), "derin tarama: .env açığı kritik olarak en üstte");
  await page.getByRole("button", { name: /Siteler/ }).click(); await page.locator(".core-sitecard").first().waitFor();
  ok(await page.locator(".core-sitecard .core-score").count() === 1, "site kartında puan halkası");

  // Bağlayıcı yöntemi → kurulum komutları → gerçek Python bağlayıcı
  await page.getByRole("button", { name: /Yeni bağlantı/ }).click();
  await page.locator(".core-connect .core-method", { hasText: "Core Agent bağlayıcı" }).click();
  await page.locator(".core-form input").nth(1).fill("Kiralık sunucu"); await page.locator(".core-form").getByRole("button", { name: "Bağla" }).click();
  await page.getByRole("button", { name: "Kurulum komutlarını oluştur" }).click(); await page.locator(".core-cmd").first().waitFor();
  const cmds = await page.locator(".core-cmd code").allInnerTexts();
  ok(cmds.length === 3 && /core_agent\.py setup .*--token gca_/.test(cmds[1]), "üç kurulum komutu ve tek seferlik token");
  await page.screenshot({ path: join(SHOTS, "3-kurulum.png") });
  const token = cmds[1].match(/--token (gca_\S+)/)[1];
  const root = join(dir, "www"); mkdirSync(root, { recursive: true }); writeFileSync(join(root, "index.php"), "<?php echo 1;\n"); writeFileSync(join(root, "ayar.js"), "const k='sk_live_" + "b".repeat(24) + "';\n"); writeFileSync(join(root, ".env"), "DB_PASSWORD=cokgizli\n");
  execFileSync("git", ["init", "-q", "-b", "main"], { cwd: root }); execFileSync("git", ["add", "-A"], { cwd: root }); execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "ilk"], { cwd: root });
  const cfg = join(dir, "core_agent.json"); const agentPy = join(ROOT, "core-agent/core_agent.py"); const penv = { ...process.env, HOME: dir };
  execFileSync("python3", [agentPy, "setup", "--server", apiBase, "--token", token, "--root", root, "--allow-write", "--config", cfg], { env: penv });
  agentProc = spawn("python3", [agentPy, "run", "--config", cfg], { env: penv, stdio: "ignore" });
  await page.locator(".core-wait.ok").waitFor({ timeout: 20000 }); ok(true, "bağlayıcı bağlandı (arayüz canlı güncellendi)");
  await page.getByRole("button", { name: "Sunucuya geç" }).click();
  await page.locator(".core-taskbtn", { hasText: "Sunucu envanteri" }).click();
  await page.locator(".core-kv").waitFor({ timeout: 20000 }); ok(/Python/.test(await page.locator(".core-kv").innerText()) && /main/.test(await page.locator(".core-kv").innerText()), "envanter sonucu: sistem ve git dalı");
  await page.locator(".core-taskbtn", { hasText: "Sır taraması" }).click();
  await page.locator(".core-card .core-find li").first().waitFor({ timeout: 20000 });
  const secTxt = await page.locator(".core-card .core-find").innerText(); ok(/Stripe canlı anahtar/.test(secTxt) && !/b{20}/.test(secTxt) && !/cokgizli/.test(secTxt), "sır taraması: anahtar bulundu ve maskelendi");
  await page.screenshot({ path: join(SHOTS, "4-sunucu.png") });

  // Dalda geliştirme: dal aç → dosyayı dalda düzenle → commit; canlı değişmez
  await page.getByRole("tab", { name: /Dallar/ }).click();
  await page.getByLabel("Dal adı", { exact: true }).fill("core/selam"); await page.getByRole("button", { name: "Dal aç", exact: true }).click();
  await page.waitForTimeout(2500); await page.getByRole("button", { name: "Git durumunu yenile" }).click();
  await page.locator(".core-list li", { hasText: "core/selam" }).waitFor({ timeout: 20000 }); ok(true, "geliştirme dalı listede");
  await page.getByRole("tab", { name: /Sunucu/ }).click();
  await page.getByLabel("Dal", { exact: true }).selectOption("core/selam"); await page.getByLabel("Dosya yolu").fill("index.php"); await page.getByRole("button", { name: "Oku", exact: true }).click();
  await page.getByRole("button", { name: "Bu dalda düzenle" }).waitFor({ timeout: 20000 }); await page.getByRole("button", { name: "Bu dalda düzenle" }).click();
  await page.getByLabel("Dosya içeriği").fill("<?php echo 'yeni';\n"); await page.getByRole("button", { name: "Dala kaydet" }).click();
  await page.waitForTimeout(2500);
  await page.getByRole("tab", { name: /Dallar/ }).click(); await page.getByLabel("Commit mesajı core/selam").fill("Selam metni"); await page.locator(".core-list li", { hasText: "core/selam" }).getByRole("button", { name: "Commit" }).click();
  await page.waitForTimeout(3000);
  const log = execFileSync("git", ["log", "--oneline", "core/selam", "-n", "1"], { cwd: root }).toString();
  ok(/Selam metni/.test(log), "dalda commit atıldı: " + log.trim());
  ok(readFileSync(join(root, "index.php"), "utf8") === "<?php echo 1;\n" && execFileSync("git", ["branch", "--show-current"], { cwd: root }).toString().trim() === "main", "canlı klasör ve dal değişmedi");
  await page.screenshot({ path: join(SHOTS, "5-dallar.png") });
  await page.getByRole("tab", { name: /Görev geçmişi/ }).click(); ok(await page.locator(".core-hist li").count() >= 5, "görev geçmişi listeleniyor");

  // Telefon
  const m = await browser.newContext({ ...devices["iPhone 13"] }); const mp = await m.newPage(); mp.on("pageerror", (e) => errs.push(e.message));
  await prep(mp, reg.token); await mp.goto(webBase + "/#core"); await mp.reload(); await mp.locator(".core-sitecard").first().waitFor({ timeout: 20000 });
  ok(await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1, "telefonda yatay taşma yok (liste)"); await mp.screenshot({ path: join(SHOTS, "6-telefon.png") });
  await mp.locator(".core-sitecard").first().click(); await mp.locator(".core-tabs").waitFor();
  ok(await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1, "telefonda yatay taşma yok (site)");
  ok(!errs.length, "sayfa hatası yok" + (errs.length ? ": " + errs.join(" | ") : ""));
} finally { agentProc?.kill(); await browser.close(); api.kill(); web.close(); target.close(); rmSync(dir, { recursive: true, force: true }); }
