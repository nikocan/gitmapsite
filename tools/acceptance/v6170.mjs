// v6.17 kabul testi: görünen yükseklik ve güvenli alan (iPad/iPhone ana ekran uygulaması), sihirli imleç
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
const SHOTS = join(ROOT, "validation/screens/v6170"); mkdirSync(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp" };
const ok = (c, m) => { console.log((c ? "✔ " : "✘ ") + m); if (!c) process.exitCode = 1; };
const listen = async (s, port = 0) => { s.listen(port, "127.0.0.1"); await once(s, "listening"); return s.address().port; };
const freePort = async () => { const s = http.createServer(); const p = await listen(s); s.close(); await once(s, "close"); return p; };



const dir = mkdtempSync(join(tmpdir(), "gitmapp-v6170-")); const apiPort = await freePort(), webPort = await freePort();
const apiBase = "http://127.0.0.1:" + apiPort, webBase = "http://127.0.0.1:" + webPort;
const env = { ...process.env, PORT: String(apiPort), DB_PATH: join(dir, "db"), SECRET: crypto.randomBytes(32).toString("hex"), ADMIN_EMAIL: "y@gitmapp.test", SITE_URL: webBase, CORS_EXTRA: webBase, API_URL: apiBase, GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", CORE_FIRST_SCAN_MS: "3600000" };
const adminPw = execFileSync(process.execPath, [join(ROOT, "server/server.mjs"), "create-admin"], { env, encoding: "utf8" }).match(/Şifre: (\S+)/)[1];
const api = spawn(process.execPath, [join(ROOT, "server/server.mjs")], { env, stdio: ["ignore", "pipe", "inherit"] }); await once(api.stdout, "data");
const web = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/config.js") { res.writeHead(200, { "Content-Type": "text/javascript" }); return res.end(`window.GMS_CONFIG={api:${JSON.stringify(apiBase)}};`); } if (p === "/sw.js") { res.writeHead(404); return res.end(); } if (p.endsWith("/")) p += "index.html"; const f = normalize(join(ROOT, p)); if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": MIME[extname(f)] || "application/octet-stream" }); res.end(readFileSync(f)); });
await listen(web, webPort);
const post = async (path, body, t) => (await fetch(apiBase + "/api/" + path, { method: "POST", headers: { "Content-Type": "application/json", ...(t ? { Authorization: "Bearer " + t } : {}) }, body: JSON.stringify(body) })).json();
const tok = (await post("auth/login", { email: "y@gitmapp.test", password: adminPw })).token;
// v6.17 kabul testi: iPad/iPhone ana ekran uygulamasında görünen alan 100vh'den kısa olduğunda (ör. 40px)
// sol menünün altındaki hesap satırı, Stüdyo giriş kutusu ve sihirli imleç ekranın içinde kalır; imleç halkası açılır.
const browser = await chromium.launch(); const errs = [];
const LOSS = 40;
const prep = async (p) => { await p.goto(webBase + "/#ana"); await p.evaluate((t) => { for (const [k, v] of Object.entries({ tok: t, seenVer: "999", nrSeen: true, moreOpen: true, vbarOff: new Date().toDateString(), installSnooze: 9e15, tourDone: true })) localStorage.setItem("gms_" + k, JSON.stringify(v)); }, tok); };
const ctxOf = async (o) => { const c = await browser.newContext(o); await c.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await c.addInitScript((L) => Object.defineProperty(window, "innerHeight", { configurable: true, get: () => document.documentElement.clientHeight - L }), LOSS);
  c.on("page", (pg) => pg.on("pageerror", (e) => { if (!/localStorage' property/.test(e.message)) errs.push(e.message); })); return c; };
const DEV = { ipad11: { viewport: { width: 1194, height: 834 }, isMobile: true, hasTouch: true }, ipadDikey: { viewport: { width: 834, height: 1194 }, isMobile: true, hasTouch: true }, masaustu: { viewport: { width: 1280, height: 720 } } };
try {
  for (const [name, o] of Object.entries(DEV)) for (const view of ["ana", "studio", "yonetim"]) {
    const c = await ctxOf(o), p = await c.newPage(); await prep(p); await p.goto(webBase + "/#" + view); await p.reload(); await p.waitForTimeout(2200);
    const r = await p.evaluate(() => { const H = innerHeight, vis = (e) => { const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0 && getComputedStyle(e).display !== "none"; };
      const all = [".side .cc-me", ".side .side-foot button", ".gbox", "button.orb"].flatMap((s) => [...document.querySelectorAll(s)].filter(vis).map((e) => ({ s, b: Math.round(e.getBoundingClientRect().bottom) })));
      return { H, side: Math.round(document.querySelector(".side")?.getBoundingClientRect().bottom || 0), cut: all.filter((x) => x.b > H + 1) }; });
    ok(!r.cut.length, `${name} #${view}: alttaki öğeler görünen alanda (${r.H}px)${r.cut.length ? " → " + JSON.stringify(r.cut) : ""}`);
    if (r.side) ok(r.side <= r.H + 1, `${name} #${view}: sol menü görünen yükseklikte bitiyor (${r.side}/${r.H})`);
    if (view === "ana" && name === "ipad11") {
      await p.screenshot({ path: join(SHOTS, "ipad11-sol-menu.png") });
      const b = await p.locator("button.orb").boundingBox(); await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await p.waitForTimeout(700);
      const n = await p.locator(".orb-ring .orb-bt").evaluateAll((bs) => bs.filter((x) => { const q = x.getBoundingClientRect(); return q.top >= 0 && q.bottom <= innerHeight && q.left >= 0 && q.right <= innerWidth; }).length);
      ok(n >= 5, `sihirli imleç halkası açılıyor ve düğmeler görünen alanda (${n})`);
      await p.screenshot({ path: join(SHOTS, "ipad11-imlec.png") });
    }
    await c.close();
  }
  ok(!errs.length, "sayfa hatası yok" + (errs.length ? ": " + errs.slice(0, 3).join(" | ") : ""));
} finally { await browser.close(); api.kill(); web.close(); rmSync(dir, { recursive: true, force: true }); }
