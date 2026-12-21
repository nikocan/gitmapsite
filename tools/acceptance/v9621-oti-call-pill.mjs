// v9.62.1 kabul: prompt alanındaki Oti arama düğmesi bağlanırken yazısız ve taşmasız (koyu + açık tema).
// Gerçek stil dosyaları index.html'deki sırayla yüklenir; düğmenin işaretlemesi spectrum/seven-tools.js'ten alınır.
// Çalıştır: node tools/acceptance/v9621-oti-call-pill.mjs
import { createRequire } from "node:module";
import http from "node:http"; import fs from "node:fs"; import path from "node:path";
const pw = createRequire(import.meta.url)("playwright");
const REPO = new URL("../..", import.meta.url).pathname, SHOTS = path.join(REPO, "validation/screens/v9621");
fs.mkdirSync(SHOTS, { recursive: true });
const ok = (c, m) => { if (!c) { console.error("HATA:", m); process.exitCode = 1 } else console.log("✓", m) };
const index = fs.readFileSync(path.join(REPO, "index.html"), "utf8");
const tools = fs.readFileSync(path.join(REPO, "spectrum/seven-tools.js"), "utf8");
const links = [...index.matchAll(/href="(spectrum\/[^"?]+\.css)[^"]*"/g)].map(m => `<link rel="stylesheet" href="/${m[1]}">`).join("\n");
const ringing = tools.match(/\? html`(<svg class="gm-call-glyph gm-call-glyph-start is-ringing"[\s\S]*?)`\s*\n\s*: isLiveActive/);
ok(!!ringing, "Bağlanma durumunun işaretlemesi bulundu");
const glyph = (ringing?.[1] || "").replace(/strokeWidth/g, "stroke-width").replace(/strokeLinecap/g, "stroke-linecap").replace(/strokeLinejoin/g, "stroke-linejoin").replace(/fillOpacity/g, "fill-opacity");
ok(!/Aranıyor|aranıyor|gm-live-dot-label|gm-live-dot-orb/.test(glyph), "Bağlanırken düğmede yazı veya halka yok");
ok(/mic&&[^`]*!\(isLiveActive\|\|isRinging\)&&html`<button type="button" class="composer-mic"/.test(tools), "Görüşme sırasında dikte mikrofonu gizli");
const page = `<!doctype html><html data-spectrum="dark"><head><meta charset="utf-8">${links}<style>body{padding:40px}</style></head><body>
<div id="root"><div class="app work-shell"><div class="prompt-editor" style="width:560px"><textarea aria-label="İstem" style="width:100%;height:60px"></textarea>
<div class="prompt-editor-actions" style="display:flex;gap:6px;justify-content:flex-end;align-items:center">
<button type="button" class="gm-prompt-live-dot is-ringing" id="ring" aria-label="Oti’ye bağlanıyor · iptal et">${glyph}</button></div></div></div></div></body></html>`;
const st = http.createServer((q, r) => { const p = decodeURIComponent(q.url.split("?")[0]); if (p === "/pill") { r.writeHead(200, { "content-type": "text/html" }); return r.end(page) } fs.readFile(path.join(REPO, p), (e, b) => { if (e) { r.writeHead(404); return r.end() } r.writeHead(200, { "content-type": p.endsWith(".css") ? "text/css" : "application/octet-stream" }); r.end(b) }) }).listen(8812);
const browser = await pw.chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--no-sandbox"] });
for (const theme of ["dark", "light"]) {
  const p = await browser.newPage({ viewport: { width: 700, height: 240 }, deviceScaleFactor: 2 });
  await p.goto("http://localhost:8812/pill");
  if (theme === "light") await p.evaluate(() => document.documentElement.setAttribute("data-spectrum", "light"));
  await p.waitForTimeout(400);
  const r = await p.evaluate(() => { const e = document.getElementById("ring"), b = e.getBoundingClientRect(); const over = [...e.querySelectorAll("*")].map(k => k.getBoundingClientRect()).filter(k => k.width > 0).some(k => k.left < b.left - 1 || k.right > b.right + 1 || k.top < b.top - 1 || k.bottom > b.bottom + 1); return { w: b.width, h: b.height, text: e.innerText.trim(), over, bg: getComputedStyle(e).backgroundColor } });
  ok(r.w === 34 && r.h === 34, `${theme}: düğme 34×34 (diğer prompt düğmeleriyle aynı) (${r.w}×${r.h})`);
  ok(!r.text && !r.over, `${theme}: yazı yok, içerik düğmeden taşmıyor`);
  ok(r.bg !== "rgba(255, 255, 255, 0.08)", `${theme}: bağlanma rengi uygulandı (${r.bg})`);
  await p.screenshot({ path: path.join(SHOTS, `oti-call-pill-${theme}.png`), clip: { x: 300, y: 40, width: 400, height: 160 } });
}
await browser.close(); st.close();
