// v6.19.1 — Kredisiz başlangıç (hazır sektör uygulaması 0 kredi) ve Hesabım'da model gerçekliği.
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const vendor = process.env.GIT8_CDN_DIR;
const shots = process.env.GIT8_SHOTS || path.join(root, "validation/screens/v6191");
fs.mkdirSync(shots, { recursive: true });
const mime = { ".html": "text/html; charset=utf-8", ".svg": "image/svg+xml", ".css": "text/css", ".js": "application/javascript", ".json": "application/json", ".png": "image/png", ".webp": "image/webp" };
const items = ["Kahve çekirdeği", "Filtre kâğıdı", "French press", "Seramik kupa", "Süt köpürtücü", "Termos", "Öğütücü", "Demlik"];
const page = (title) => `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>body{font-family:system-ui;margin:0;background:#fafafa;color:#222}header{padding:16px 20px;background:#fff;border-bottom:1px solid #eee}main{padding:20px;display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(180px,1fr))}.card{background:#fff;border:1px solid #eee;border-radius:12px;padding:14px}button{padding:8px 12px;border-radius:8px;border:1px solid #ccc;background:#fff}</style></head>
<body><header><h1>${title}</h1><input id="q" aria-label="Ürün ara" placeholder="Ürün ara"><p>Sepette <b id="n">0</b> ürün</p></header>
<main>${items.map((x, i) => `<article class="card"><h2>${x}</h2><p>${(i + 1) * 45} TL · stokta var</p><button type="button" onclick="document.getElementById('n').textContent=+document.getElementById('n').textContent+1">Sepete ekle</button></article>`).join("")}</main>
<script>document.getElementById('q').addEventListener('input',e=>{for(const c of document.querySelectorAll('.card'))c.hidden=!c.textContent.toLowerCase().includes(e.target.value.toLowerCase())})</script></body></html>`;
let chatCalls = 0;
// Sahte yapay zekâ sağlayıcısı: kredisiz başlangıçta hiç çağrılmamalı; plan isteği GPT seçilse de Claude'a düşer
const fake = http.createServer(async (req, res) => {
  let raw = ""; for await (const c of req) raw += c;
  const send = (status, out) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(out)); };
  if (req.url.endsWith("/models")) return send(200, { data: [{ id: "claude-sonnet-5-5" }, { id: "openai/gpt-6.2" }] });
  chatCalls++;
  const body = JSON.parse(raw);
  if (body.model === "openai/gpt-6.2") return send(402, { error: { message: "insufficient credits" } });
  return send(200, { choices: [{ message: { content: JSON.stringify([{ baslik: "Kur", detay: "İlk sürüm" }]) }, finish_reason: "stop" }], usage: { total_tokens: 6 } });
});
fake.listen(0, "127.0.0.1"); await once(fake, "listening");
const temp = fs.mkdtempSync("/tmp/gitmapp-free-e2e-");
const server = spawn(process.execPath, [path.join(root, "server/server.mjs")], {
  env: { ...process.env, DB_PATH: path.join(temp, "test.db"), PORT: "0", SECRET: randomBytes(32).toString("hex"), ADMIN_EMAIL: "", SITE_URL: "https://gitmapp.test",
    AI_BASE: "http://127.0.0.1:" + fake.address().port, AI_KEY: "k", AI_MODEL: "claude-sonnet-5-5", AI_MODELS: "", HELPER_MODEL: "off",
    OPENROUTER_API_KEY: "or-key", OPENAI_API_KEY: "", ANTHROPIC_API_KEY: "", GEMINI_API_KEY: "", DEEPSEEK_API_KEY: "", HOSTINGER_AI_KEY: "", AI_FALLBACKS: "openrouter", TEST_PROVIDER_BASE: "http://127.0.0.1:" + fake.address().port, MAIL_HOST: "", MAIL_KEY: "" },
  stdio: ["ignore", "pipe", "inherit"],
});
let browser;
const errors = [];
try {
  const [ready] = await once(server.stdout, "data");
  const base = "http://127.0.0.1:" + ready.toString().match(/API :(\d+)/)[1];
  const reg = await (await fetch(base + "/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "free@example.test", password: randomBytes(15).toString("hex"), name: "Deniz" }) })).json();
  browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM });
  const ctx = await browser.newContext({ serviceWorkers: "block", viewport: { width: 1280, height: 887 } });
  await ctx.route("https://**/*", (route) => {
    const url = new URL(route.request().url());
    if (vendor && url.hostname === "unpkg.com") { const file = path.join(vendor, path.basename(url.pathname)); if (fs.existsSync(file)) return route.fulfill({ path: file, contentType: "application/javascript" }); }
    if (!vendor) return route.continue();
    return route.fulfill({ status: 200, body: "", contentType: "text/css" });
  });
  await ctx.route("https://gitmapp.test/**", async (route) => {
    const request = route.request(), url = new URL(request.url());
    if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: "window.GMS_CONFIG={api:location.origin}" });
    if (url.pathname.startsWith("/api/")) {
      const r = await fetch(base + url.pathname + url.search, { method: request.method(), headers: { "Content-Type": "application/json", Authorization: request.headers().authorization || "" }, body: request.postData() || undefined });
      return route.fulfill({ status: r.status, contentType: r.headers.get("content-type") || "application/json", body: Buffer.from(await r.arrayBuffer()) });
    }
    const file = path.join(root, url.pathname === "/" ? "/index.html" : url.pathname);
    if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ path: file, contentType: mime[path.extname(file)] });
  });
  await ctx.addInitScript((token) => { for (const [k, v] of Object.entries({ tok: token, seenVer: "6.19.1", nrSeen: true, installSnooze: 9e15, tourDone: true })) if (!localStorage.getItem("gms_" + k)) localStorage.setItem("gms_" + k, JSON.stringify(v)); }, reg.token);
  const p = await ctx.newPage();
  p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => errors.push(e.stack));
  await p.goto("https://gitmapp.test/#studio", { waitUntil: "domcontentloaded" });
  await p.locator(".studio-start").waitFor();
  const credits = async () => (await (await fetch(base + "/api/me/usage", { headers: { Authorization: "Bearer " + reg.token } })).json());
  const before = (await credits()).credits;
  const free = p.getByRole("region", { name: "Kredi harcamadan başla" });
  await free.waitFor();
  assert.equal(await free.getByRole("button").filter({ hasText: "0 kredi" }).count(), 8);
  assert.match(await free.locator(".sx-free-note").innerText(), /küçük düzenleme 1 kredi/);
  await free.scrollIntoViewIfNeeded();
  await p.screenshot({ path: path.join(shots, "1-kredisiz-baslangic.png"), animations: "disabled" });
  await free.getByRole("button", { name: /Restoran ve kafe/ }).click();
  await p.waitForFunction(() => document.querySelector("input.wh-title")?.value === "Masa & Menü");
  assert.equal(chatCalls, 0, "hazır uygulama yapay zekâ çağrısı yapmamalı");
  assert.equal((await credits()).credits, before, "kredi düşmemeli");
  await p.screenshot({ path: path.join(shots, "2-hazir-uygulama-acildi.png"), animations: "disabled" });
  // Model gerçekliği: GPT seçilir, sağlayıcı 402 verir, ana model yanıtlar; Hesabım bunu açıkça yazar
  const plan = await fetch(base + "/api/ai/plan", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + reg.token }, body: JSON.stringify({ prompt: "takvim", provider: "gitmapp", model: "openai/gpt-6.2" }) });
  assert.equal(plan.status, 200, await plan.clone().text());
  await p.goto("https://gitmapp.test/#hesabim", { waitUntil: "domcontentloaded" });
  const truth = p.locator(".use-truth");
  await truth.waitFor();
  assert.match(await truth.innerText(), /1 isteğin 0 tanesini seçtiğin model yanıtladı/);
  assert.match(await p.locator(".use-off").first().innerText(), /Seçtiğin .*yanıt vermedi/);
  await truth.scrollIntoViewIfNeeded();
  await p.screenshot({ path: path.join(shots, "3-model-gercekligi.png"), animations: "disabled" });
  assert.deepEqual(errors.filter((e) => !/sandboxed/.test(e)), []);
  console.log("v6.19.1 kabul: kredisiz başlangıç ve model gerçekliği ✅");
} finally {
  await browser?.close();
  server.kill(); fake.close();
  fs.rmSync(temp, { recursive: true, force: true });
}
