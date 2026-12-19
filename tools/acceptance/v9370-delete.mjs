// v9.45.1 kabul: Projeler'de onaylı silme (masaüstü + telefon), sınır penceresinden Projeler'e geçiş, Asistanlarım'da asistan silme.
// Çalıştır: node tools/acceptance/v9370-delete.mjs  (React/htm CDN erişimi yoksa GM_CDN_DIR=npm pack çıktısı klasörü)
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import os from "node:os";
const pw = createRequire(import.meta.url)("playwright");
const REPO = new URL("../..", import.meta.url).pathname, SP = fs.mkdtempSync(path.join(os.tmpdir(), "gm-v9370-")), SHOTS = path.join(REPO, "validation/screens/v9370"), CDN = process.env.GM_CDN_DIR || "";
const ok = (c, m) => { if (!c) { console.error("HATA:", m); process.exitCode = 1 } else console.log("✓", m) };
const srv = spawn("node", ["server/server.mjs"], { cwd: REPO, env: { ...process.env, PORT: "8799", DB_PATH: SP + "/db", SECRET: "x".repeat(40), SITE_URL: "http://localhost:8798", CORS_EXTRA: "http://localhost:8798" }, stdio: "ignore" });
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
const st = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split("?")[0]); if (p === "/") p = "/index.html"; if (p === "/config.js") { r.writeHead(200, { "content-type": "text/javascript" }); return r.end('window.GMS_CONFIG={api:"http://localhost:8799"}') } fs.readFile(path.join(REPO, p), (e, b) => { if (e) { r.writeHead(404); return r.end() } r.writeHead(200, { "content-type": mime[path.extname(p)] || "application/octet-stream" }); r.end(b) }) }).listen(8798);
await new Promise(r => setTimeout(r, 2500));
const api = async (m, p, b, t) => { const r = await fetch("http://localhost:8799" + p, { method: m, headers: { "content-type": "application/json", ...(t ? { authorization: "Bearer " + t } : {}) }, body: b ? JSON.stringify(b) : undefined }); return [r.status, await r.json()] };
const [, a] = await api("POST", "/api/auth/register", { email: "sil@test.tr", password: "parola1234", termsAccepted: true });
for (let i = 0; i < 2; i++) await api("POST", "/api/apps", { title: "Proje " + (i + 1), html: "<html><body>x</body></html>" }, a.token);
const [, ag] = await api("POST", "/api/dot-factory/agents", { blueprintId: "mini-erp", name: "Deneme Asistanı" }, a.token);
const browser = await pw.chromium.launch();
const open = async (vp, hash) => {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 });
  if (CDN) await ctx.route(/unpkg\.com/, r => { const u = r.request().url(); const f = u.includes("htm@") ? "htm-3.1.1/package/dist/htm.umd.js" : u.includes("react-dom") ? "react-dom-18.3.1/package/umd/react-dom.production.min.js" : "react-18.3.1/package/umd/react.production.min.js"; r.fulfill({ path: CDN + "/" + f, contentType: "text/javascript" }) });
  await ctx.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
  const pg = await ctx.newPage(); pg.on("pageerror", e => ok(false, "sayfa hatası: " + e.message.slice(0, 160)));
  await pg.addInitScript(t => localStorage.setItem("gms_tok", JSON.stringify(t)), a.token);
  await pg.goto("http://localhost:8798/#" + hash); await pg.waitForTimeout(3500); return [ctx, pg];
};
for (const [name, vp, title] of [["1280", { width: 1280, height: 820 }, "Proje 1"], ["390", { width: 390, height: 844 }, "Proje 2"]]) {
  const [ctx, pg] = await open(vp, "uygulamalarim");
  await pg.getByRole("button", { name: title + " proje işlemleri" }).click(); await pg.waitForTimeout(300);
  await pg.locator(".pj-menu button.dang").click(); await pg.waitForTimeout(400);
  ok(await pg.getByText(`“${title}” silinsin mi?`).count() > 0, name + " onay penceresi açıldı");
  await pg.screenshot({ path: `${SHOTS}/proje-sil-onay-${name}.png` });
  await pg.getByRole("button", { name: "Projeyi sil" }).click(); await pg.waitForTimeout(1500);
  const [, l] = await api("GET", "/api/apps", null, a.token);
  ok(!l.apps.some(x => x.title === title), name + " “" + title + "” silindi");
  ok(await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, name + " yatay taşma yok");
  await ctx.close();
}
{ // sınır penceresinden Projeler'e
  for (let i = 0; i < 2; i++) await api("POST", "/api/apps", { title: "Yeni " + i, html: "<html><body>x</body></html>" }, a.token);
  const [ctx, pg] = await open({ width: 1280, height: 820 }, "ana");
  await pg.evaluate(() => dispatchEvent(new CustomEvent("gm:invite", { detail: { reason: "free_limit" } }))); await pg.waitForTimeout(1500);
  await pg.getByRole("button", { name: "Projelerimi yönet" }).click(); await pg.waitForTimeout(1500);
  ok(/uygulamalarim/.test(await pg.evaluate(() => location.hash)) && await pg.getByRole("button", { name: /Yeni 0 proje işlemleri/ }).count() > 0, "Projelerimi yönet → Projeler sayfası");
  await ctx.close();
}
{ // asistan silme
  const [ctx, pg] = await open({ width: 1280, height: 900 }, "dot-fabrika");
  await pg.getByRole("button", { name: "Deneme Asistanı asistanını sil" }).click(); await pg.waitForTimeout(400);
  ok(await pg.getByText("“Deneme Asistanı” silinsin mi?").count() > 0, "asistan silme onayı açıldı");
  await pg.screenshot({ path: `${SHOTS}/asistan-sil-onay-1280.png` });
  await pg.getByRole("button", { name: "Asistanı sil", exact: true }).click(); await pg.waitForTimeout(2000);
  const [, s] = await api("GET", "/api/dot-factory/state", null, a.token);
  ok(s.agents.length === 0 && ag.agent, "asistan silindi");
  await ctx.close();
}
await browser.close(); srv.kill(); st.close(); fs.rmSync(SP, { recursive: true, force: true });
