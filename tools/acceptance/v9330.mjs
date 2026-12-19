// v9.33.0 — QR Asistan ziyaretçi sayfası (kart/index.html) tarayıcı kabul testi.
// Depodaki sayfa yerel sunucudan açılır; API gerçek registerQrAssistant modülüdür (bellek içi veritabanı, sahte yapay zekâ).
// Ekranlar: validation/screens/v9330/
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { readFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { registerQrAssistant } from "../../server/qr-assistant.mjs";

const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const db = new DatabaseSync(":memory:");
db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT, email_verified INTEGER, credits INTEGER); CREATE TABLE credit_log(user_id TEXT, amount INTEGER, reason TEXT);
  INSERT INTO users VALUES('u1','ayse@ornek.com',1,50);`);
const routes = [];
const route = (m, p, fn) => routes.push({ m, re: new RegExp("^" + p.replace(/:(\w+)/g, "(?<$1>[^/]+)") + "$"), fn });
registerQrAssistant({ db, route, need: (c, code, msg) => { if (!c) throw Object.assign(new Error(msg), { code }); },
  encKey: (s) => s, decKey: (s) => s, site: "http://127.0.0.1", clientIp: () => "test",
  chatWith: async () => ({ text: "Ayşe şu an toplantıda; mesajını iletiyorum.\n[[GOREV: Ziyaretçiyi geri ara]]" }), aiRoute: async () => ({ credits: 1 }) });
const call = async (m, path, user, body = {}) => { const url = new URL("http://x" + path); for (const r of routes) { const g = r.m === m && url.pathname.match(r.re); if (g) return r.fn({ params: g.groups || {}, body, user, url, req: {} }); } throw new Error("yol yok " + path); };
const U = { id: "u1", email: "ayse@ornek.com", email_verified: 1 };
const { card } = await call("POST", "/api/qr-asistan/cards", U, { title: "Ayşe Yılmaz", headline: "İç mimar · Kadıköy", accent: "#0ea5e9" });

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname.startsWith("/api/")) {
    let b = ""; for await (const c of req) b += c;
    for (const r of routes) { const g = r.m === req.method && url.pathname.match(r.re); if (g) {
      try { const out = await r.fn({ params: g.groups || {}, body: b ? JSON.parse(b) : {}, user: null, url, req }); res.writeHead(200, { "Content-Type": "application/json" }); return res.end(JSON.stringify(out)); }
      catch (e) { res.writeHead(e.code || 500, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ error: e.message })); } } }
    return res.writeHead(404).end("{}");
  }
  if (url.pathname === "/config.js") { res.writeHead(200, { "Content-Type": "text/javascript" }); return res.end(`window.GMS_CONFIG={api:location.origin}`); }
  if (url.pathname === "/kart/") { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); return res.end(readFileSync("kart/index.html")); }
  res.writeHead(404).end();
});
server.listen(0, "127.0.0.1"); await once(server, "listening");
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const shots = "validation/screens/v9330"; mkdirSync(shots, { recursive: true });
try {
  const ctx = await browser.newContext({ ...devices["iPhone 13"] });
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${base}/kart/?k=${card.slug}`);
  await page.getByText("Ayşe Yılmaz", { exact: true }).waitFor();
  await page.getByText(/Ben Ayşe Yılmaz'ın asistanıyım/).waitFor();
  assert.ok(await page.getByText("Çevrimiçi · asistan yanıtlıyor").isVisible(), "sahip son 90 sn içinde görüldü");
  await page.getByLabel("Mesajın").fill("Ayşe Hanım beni arayabilir mi?");
  await page.getByRole("button", { name: "Gönder" }).click();
  await page.getByText("Ayşe şu an toplantıda; mesajını iletiyorum.").waitFor();
  assert.equal(await page.getByText("[[GOREV").count(), 0, "görev işareti ziyaretçiye görünmez");
  await page.screenshot({ path: `${shots}/ziyaretci-sohbet.png` });
  // Sahip devralır ve yazar → ziyaretçi sayfasına gelir
  const { threads } = await call("GET", "/api/qr-asistan/threads", U);
  await call("POST", `/api/qr-asistan/threads/${threads[0].id}/reply`, U, { text: "Merhaba, ben Ayşe! Yarın 10'da arayayım mı?" });
  await page.getByText("Merhaba, ben Ayşe! Yarın 10'da arayayım mı?").waitFor({ timeout: 8000 });
  await page.getByText("Ayşe Yılmaz sohbette").waitFor();
  // Geri dönüş isteği
  await page.getByRole("button", { name: /Bana geri dönsün/ }).click();
  await page.getByLabel("Adın").fill("Mehmet");
  await page.getByLabel("Telefon ya da e-posta").fill("0555 111 22 33");
  await page.getByRole("button", { name: "Gönder" }).last().click();
  await page.getByText(/Teşekkürler Mehmet/).waitFor();
  // Yenileyince sohbet geri gelir (tekrar yok)
  await page.reload();
  await page.getByText("Ayşe şu an toplantıda; mesajını iletiyorum.").waitFor();
  assert.equal(await page.getByText("Ayşe Hanım beni arayabilir mi?").count(), 1);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  assert.equal(overflow, false, "telefonda yatay taşma yok");
  await page.screenshot({ path: `${shots}/ziyaretci-devralma.png` });
  const tasks = (await call("GET", "/api/qr-asistan/tasks", U, {})).tasks.map((t) => t.title);
  assert.ok(tasks.includes("Ziyaretçiyi geri ara") && tasks.includes("Geri dön: Mehmet"), tasks.join(", "));
  // Geçersiz kod
  await page.goto(`${base}/kart/?k=yokboyle1`);
  await page.getByRole("alert").getByText("Kart bulunamadı").waitFor();
  // Tam ekran QR görünümü (kabuk CSS'iyle aynı yapı)
  const qr = await ctx.newPage();
  await qr.setContent(`<style>${readFileSync("spectrum/qr-assistant.css", "utf8")}</style><div class="qra-full" style="--qa:${card.accent}"><div class="qra-full-top"><span class="qra-full-av">A</span><b>${card.title}</b><small>${card.headline}</small></div><div class="qra-full-code">${card.qrSvg}</div><p class="qra-full-hint">Kameranla okut · asistanımla yazış ya da konuş</p><button class="qra-full-close">Kapat</button></div>`);
  const box = await qr.locator(".qra-full-code svg").boundingBox();
  assert.ok(box.width > 280 && Math.abs(box.width - box.height) < 2, "QR telefonda büyük ve kare");
  await qr.screenshot({ path: `${shots}/tam-ekran-qr.png` });
  assert.deepEqual(errors, []);
  console.log("v9.33.0 QR Asistan kabul testi geçti ✓");
} finally { await browser.close(); server.close(); }
