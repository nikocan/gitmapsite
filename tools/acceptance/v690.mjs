// v6.9 kabul testi: tablet ve telefonda sol menü (logo üstüne binen düğme yok, alt satır kesilmez), telefonda giriş kutusu sığar, dikey iPad'de Ayarlar taşmaz.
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
const SHOTS = join(ROOT, "validation/screens/v690"); mkdirSync(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp" };
const ok = (c, m) => { console.log((c ? "✔ " : "✘ ") + m); if (!c) process.exitCode = 1; };
const listen = async (s, port = 0) => { s.listen(port, "127.0.0.1"); await once(s, "listening"); return s.address().port; };
const freePort = async () => { const s = http.createServer(); const p = await listen(s); s.close(); await once(s, "close"); return p; };



import { DatabaseSync } from "node:sqlite";
const dir = mkdtempSync(join(tmpdir(), "gitmapp-v690-")); const apiPort = await freePort(), webPort = await freePort();
const apiBase = "http://127.0.0.1:" + apiPort, webBase = "http://127.0.0.1:" + webPort;
const env = { ...process.env, PORT: String(apiPort), DB_PATH: join(dir, "db"), SECRET: crypto.randomBytes(32).toString("hex"), ADMIN_EMAIL: "y@gitmapp.test", SITE_URL: webBase, CORS_EXTRA: webBase, API_URL: apiBase, GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", CORE_FIRST_SCAN_MS: "3600000" };
const adminPw = execFileSync(process.execPath, [join(ROOT, "server/server.mjs"), "create-admin"], { env, encoding: "utf8" }).match(/Şifre: (\S+)/)[1];
const api = spawn(process.execPath, [join(ROOT, "server/server.mjs")], { env, stdio: ["ignore", "pipe", "inherit"] }); await once(api.stdout, "data");
const web = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/config.js") { res.writeHead(200, { "Content-Type": "text/javascript" }); return res.end(`window.GMS_CONFIG={api:${JSON.stringify(apiBase)}};`); } if (p === "/sw.js") { res.writeHead(404); return res.end(); } if (p.endsWith("/")) p += "index.html"; const f = normalize(join(ROOT, p)); if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": MIME[extname(f)] || "application/octet-stream" }); res.end(readFileSync(f)); });
await listen(web, webPort);
const post = async (path, body, t) => (await fetch(apiBase + "/api/" + path, { method: "POST", headers: { "Content-Type": "application/json", ...(t ? { Authorization: "Bearer " + t } : {}) }, body: JSON.stringify(body) })).json();
const tok = (await post("auth/login", { email: "y@gitmapp.test", password: adminPw })).token;
// Örnek durum: gönderilemeyen e-posta, 2 gündür bekleyen sipariş, bildirilen havale
const sdb = new DatabaseSync(join(dir, "db"));
sdb.exec(`INSERT INTO mail_log(to_addr,kind,subject,status,body,tries) VALUES('a@b.test','dogrulama','Doğrula','hata','x',4);
  INSERT INTO orders(id,created,status,data,brand) VALUES('GM-TEST1',datetime('now','-2 days'),'Yeni talep','{}','Kafe Avlu');
  INSERT INTO payments(id,credits,amount,method,status,notified) VALUES('PAYTEST',100,50000,'havale','pending',datetime('now'));`);
const browser = await chromium.launch(); const errs = [];
const prep = async (p) => { await p.goto(webBase + "/#ana"); await p.evaluate((t) => { for (const [k, v] of Object.entries({ tok: t, seenVer: "999", nrSeen: true, vbarOff: new Date().toDateString(), installSnooze: 9e15, tourDone: true })) localStorage.setItem("gms_" + k, JSON.stringify(v)); }, tok); };
const ctxOf = async (o) => { const c = await browser.newContext(o); await c.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort()); c.on("page", (pg) => pg.on("pageerror", (e) => errs.push(e.message))); return c; };
try {
  // 1) yatay iPad 13", yönetici, ana sayfa: logo görünür, üstüne düğme binmez; alt satır ekranda; tek "Yeni çalışma"
  for (const [w, h, tag] of [[1366, 1024, "ipad13"], [1194, 834, "ipad11"]]) {
    const ctx = await ctxOf({ viewport: { width: w, height: h }, hasTouch: true }); const p = await ctx.newPage(); await prep(p);
    await p.goto(webBase + "/#ana"); await p.reload(); await p.locator(".side .logo").waitFor({ timeout: 20000 }); await p.waitForTimeout(800);
    const at = await p.evaluate(() => { const l = document.querySelector(".side .logo svg").getBoundingClientRect(); const e = document.elementFromPoint(l.left + l.width / 2, l.top + l.height / 2); return !!e.closest(".logo"); });
    ok(at, tag + ": sol menüde logo görünüyor, üstüne düğme binmiyor");
    ok(await p.locator(".studio-start-nav").count() === 0, tag + ": sol menü açıkken başlangıç ekranında ikinci menü düğmesi yok");
    ok(await p.locator(".cc-foot-new").count() === 0 && await p.locator(".cc-newchat").count() === 1, tag + ": tek “Yeni çalışma” düğmesi");
    const foot = await p.evaluate(() => { const r = document.querySelector(".cc-me").getBoundingClientRect(); const s = document.querySelector(".side").getBoundingClientRect(); return { bottom: Math.round(r.bottom), vh: innerHeight, side: Math.round(s.height) }; });
    ok(foot.bottom <= foot.vh && foot.side <= foot.vh, tag + ": kullanıcı satırı ekranın içinde (" + foot.bottom + "/" + foot.vh + ")");
    const me = await p.locator(".cc-me-t").innerText();
    ok(/Yönetici/.test(me) && /kredi/.test(me) && !/Yöne…/.test(me), tag + ": ad ve ikinci satır iki satırda, tekrar yok: " + me.replace(/\n/g, " / "));
    const sh = await p.evaluate(() => getComputedStyle(document.querySelector(".side")).height);
    ok(Math.abs(parseFloat(sh) - h) < 2, tag + ": sol menü görünen yükseklikte (" + sh + ")");
    await p.screenshot({ path: join(SHOTS, "1-sol-menu-" + tag + ".png"), clip: { x: 0, y: 0, width: 300, height: h } });
    // yönetici sayfasında menü kendi içinde kayar, son madde kaydırınca görünür
    await p.goto(webBase + "/#yonetim"); await p.reload(); await p.locator(".side .navs").waitFor(); await p.waitForTimeout(600);
    const nav = await p.evaluate(() => { const n = document.querySelector(".side .navs"); const last = [...n.querySelectorAll("button.nav")].at(-1); last.scrollIntoView({ block: "nearest" }); const r = last.getBoundingClientRect(); const e = document.elementFromPoint(r.left + 20, r.top + r.height / 2); return { scrolls: n.scrollHeight > n.clientHeight, reach: !!e && last.contains(e) }; });
    ok(nav.reach, tag + ": yönetici menüsünün son maddesi kaydırınca dokunulabilir" + (nav.scrolls ? " (menü kendi içinde kayıyor)" : ""));
    await ctx.close();
  }
  // 2) telefon: giriş kutusunun alt satırı sığar, mod etiketi gizli ama adı var
  const m = await ctxOf({ ...devices["iPhone 13"] }); const mp = await m.newPage(); await prep(mp);
  await mp.goto(webBase + "/#studio"); await mp.reload(); await mp.locator("textarea.gta").first().waitFor({ timeout: 20000 }); await mp.waitForTimeout(800);
  const bar = await mp.evaluate(() => { const b = document.querySelector(".gbox .gbar"); const br = b.getBoundingClientRect(); const mo = document.querySelector(".cmp-mode"); const r = mo.getBoundingClientRect(); const cmp = mo.closest(".cmp").getBoundingClientRect(); return { dbg: [r.left, r.right, cmp.left, cmp.right, br.right].map(Math.round).join(","), inside: r.right <= cmp.right + 1 && r.right <= br.right + 1, label: getComputedStyle(mo.querySelector(".cmp-l")).display, name: mo.getAttribute("aria-label") }; });
  ok(bar.inside, "telefonda mod seçici kesilmiyor (" + bar.dbg + ")");
  ok(bar.label === "none" && /Çalışma modu/.test(bar.name), "telefonda mod etiketi gizli, ekran okuyucu adı var: " + bar.name);
  await mp.screenshot({ path: join(SHOTS, "2-telefon-giris.png") });
  ok(await mp.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "telefonda yatay taşma yok");
  // 3) dikey iPad: Ayarlar taşmaz
  const t = await ctxOf({ viewport: { width: 834, height: 1194 }, hasTouch: true }); const tp = await t.newPage(); await prep(tp);
  await tp.goto(webBase + "/#ayar"); await tp.reload(); await tp.waitForTimeout(3000);
  ok(await tp.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "dikey iPad'de Ayarlar sayfası yatay taşmıyor");
  await tp.screenshot({ path: join(SHOTS, "3-ipad-dikey-ayarlar.png") });
  ok(errs.length === 0, "sayfa hatası yok" + (errs.length ? ": " + errs.join(" | ") : ""));
} finally { await browser.close(); api.kill(); web.close(); sdb.close(); rmSync(dir, { recursive: true, force: true }); }
