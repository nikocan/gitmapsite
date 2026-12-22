// v9.64.0 — Prompt yuvarlak düğme, Keşfet/Anasayfa vitrin düzeni, ve OtiDock/DotPanel düzeltmeleri
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const read = (rel) => readFileSync(join(ROOT, rel), "utf8");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".json": "application/json; charset=utf-8",
};

function findChrome() {
  return process.env.GIT8_CHROMIUM || [
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/opt/google/chrome/chrome",
  ].find((p) => existsSync(p));
}

test("v9.64.0 statik sözleşme: prompt düğmesi, Keşfet/Anasayfa vitrini, OtiDock ve ses sürekliliği", () => {
  const flowCss = read("spectrum/antigravity-flow.css");
  const sereneCss = read("spectrum/serene-studio.css");
  const mobCss = read("spectrum/mobile-chatgpt-shell.css");
  const dockJs = read("spectrum/oti-dock.js");
  const dockCss = read("spectrum/oti-dock.css");
  const dotJs = read("spectrum/dot.js");
  const sevenPages = read("spectrum/seven-pages.js");
  const html = read("index.html");

  // 1) Prompt yuvarlak düğme: bozuk border-area / conic-gradient yok, tema uyumlu
  assert.ok(flowCss.startsWith("@layer components {\n"), "antigravity-flow.css @layer components ile başlamalı");
  assert.doesNotMatch(flowCss, /!important/, "antigravity-flow.css !important içermemeli");
  assert.doesNotMatch(flowCss, /background-clip:\s*border-area/, "border-area hatası kaldırılmalı");
  const ringBlock = flowCss.match(/\.prompt-send-ring\s*\{[^}]*\}/)?.[0] || "";
  assert.ok(ringBlock, ".prompt-send-ring bulunmalı");
  assert.doesNotMatch(ringBlock, /conic-gradient/, "dolu conic-gradient halka kaldırılmalı");
  assert.match(ringBlock, /background:\s*transparent/, "halka içi şeffaf olmalı");
  assert.match(flowCss, /\.prompt-submit svg,\s*\.gm-dot-send svg,\s*\.oti-stop svg\s*\{[^}]*z-index:\s*2/, "ikon halkanın üstünde olmalı");
  const sereneSend = sereneCss.match(/\.prompt-submit,\s*\.home-reference-send,\s*\.cp-send,\s*\.gsend\)\s*\{[^}]*\}/)?.[0] || "";
  assert.doesNotMatch(sereneSend, /rgba\(59,\s*130,\s*246/, "sert mavi gönder düğmesi olmamalı");
  const sereneStop = sereneCss.match(/\.prompt-submit,\s*\.home-reference-send,\s*\.cp-send,\s*\.gsend\)\.stop\s*\{[^}]*\}/)?.[0] || "";
  assert.doesNotMatch(sereneStop, /rgba\(20,\s*28,\s*48/, "koyu lacivert durdur düğmesi olmamalı");
  assert.match(mobCss, /\.prompt-submit\.stop \.prompt-send-ring\s*\{[^}]*background:\s*transparent\s*!important/);

  // 2) Keşfet & Anasayfa
  assert.match(html, /apiOn&&auth\.user&&view==="otomasyon"&&html`<\$\{DailyIdeaShelf\}/, "DailyIdeaShelf yalnız Otomasyon'da olmalı");
  assert.doesNotMatch(html, /view==="otomasyon"\|\|view==="magaza"\|\|view==="sablonlar"/, "Keşfet/Şablonlarda DailyIdeaShelf olmamalı");
  assert.match(sevenPages, /const HomeGallerySlot=React\.memo\(/, "HomeGallerySlot React.memo korunmalı");
  assert.match(sevenPages, /AppStoreUI\.GitmappVideoBanner/, "Anasayfada tanıtım filmi olmalı");
  assert.match(sevenPages, /Editorial\.EditorialBentoHero/, "Anasayfada editoryal bento vitrini olmalı");
  assert.match(sevenPages, /<\$\{SevenGallery\}/, "Anasayfada SevenGallery korunmalı");

  // 3) OtiDock düzeltmeleri
  assert.doesNotMatch(dockJs, /view:\s*"chat",\s*full:\s*true/, "büyüt düğmesi boş Copilot sohbetine gitmemeli");
  assert.match(dockJs, /is-expanded/, "yerinde genişletme sınıfı bulunmalı");
  assert.match(dockJs, /od-backdrop/, "genişletilmiş arka plan karartması olmalı");
  assert.match(dockJs, /function renderOtiMessage/, "güvenli markdown biçimlendirici olmalı");
  assert.doesNotMatch(dockJs, /dangerouslySetInnerHTML/, "dangerouslySetInnerHTML kullanılmamalı");
  assert.match(dockJs, /notedRef/, "yinelenen tamamlama notu engeli olmalı");
  assert.match(dockJs, /prevVoiceOnRef/, "küçültme sonrası voiceOn ile savaşmamalı");
  assert.match(dockJs, /gm:dot-voice-turn/, "canlı ses transkripti dinlenmeli");
  assert.doesNotMatch(dockJs, /voiceModel|voiceProvider/);
  assert.match(dockCss, /\.od-panel\{[^}]*z-index:95/);

  // 4) index.html & dot.js entegrasyon
  assert.match(html, /const VERSION="9\.(6[5-9]|[7-9]\d)\.\d+";/);
  assert.match(html, /\{v:"9\.65\.0",date:"2026-12-21",items:\[/);
  assert.doesNotMatch(html, /setTimeout\(\(\)=>dispatchEvent\(new CustomEvent\("gm:live-action",\{detail:\{action:"minimize-panel"\}\}\),900\)\)/);
  assert.match(html, /onCall=\$\{\(\)=>\{window\.GitmappDotAudio\?\.unlock\?\.\(\);openDot\("call",null,\{inlineCall:true,autoVoice:true\}\)\}\}/);
  assert.match(html, /if\(window\.GitmappOtiDock&&mode!=="admin"\)\{if\(!workspaceReady\)\{window\.__gmPendingOtiDock=!window\.__gmPendingOtiDock;return\}dispatchEvent\(new CustomEvent\("gm:oti-dock",\{detail:\{\}\}\)\);return\}/);
  assert.match(html, /gm:voice-retain/);
  assert.match(dotJs, /const dockOwned = !isAdmin && typeof window !== "undefined" && !!window\.GitmappOtiDock;/);
  assert.match(dotJs, /gm:voice-retain/);
  assert.match(dotJs, /gm:dot-voice-turn/);
  assert.doesNotMatch(dotJs, /if \(document\.hidden\) return onPageHide\(\);/, "sekme/sayfa gizlenince ses kesilmemeli");
});

test("v9.64.0 Chrome E2E: Anasayfa vitrini, Keşfet temizliği, OtiDock büyütme/markdown/aç-kapa ve sıfır taşma", async (t) => {
  const chrome = findChrome();
  if (!chrome) { t.skip("Chromium bulunamadı"); return; }

  const testUser = { id: "u-v9640", email: "test@example.com", name: "Test", admin: false };
  const web = http.createServer((req, res) => {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    const clean = url.pathname;
    if (clean === "/config.js") {
      res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
      res.end(`window.GMS_CONFIG = { api: "http://127.0.0.1:${web.address().port}" };\n`);
      return;
    }
    if (clean === "/api/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, ai: true, providers: { gitmapp: true }, voice: true, version: "9.64.0" }));
      return;
    }
    if (clean === "/api/auth/me" || clean === "/api/me") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ user: testUser }));
      return;
    }
    if (clean === "/api/ai/copilot" && req.method === "POST") {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true, reply: "Hazırım! **Öncelikli plan** ve `v9.64.0`:\n- İlk adım\n- İkinci adım" }));
      });
      return;
    }
    if (clean.startsWith("/api/")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, apps: [], items: [], entries: [], libs: [], rules: [], logs: [], orders: [], agents: [], skills: [], threads: [], folders: [], releases: [], artifacts: [], models: [], user: testUser }));
      return;
    }
    const rel = clean === "/" ? "index.html" : clean.replace(/^\/+/, "");
    const fp = resolve(ROOT, rel);
    if (!fp.startsWith(ROOT) || !existsSync(fp)) { res.writeHead(404); res.end("not found"); return; }
    res.writeHead(200, { "Content-Type": MIME[extname(fp)] || "application/octet-stream" });
    res.end(readFileSync(fp));
  });
  await new Promise((r) => web.listen(0, "127.0.0.1", r));

  const profile = mkdtempSync(join(tmpdir(), "gm-v9640-chrome-"));
  const proc = spawn(chrome, [
    "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
    "--remote-debugging-port=0", "--user-data-dir=" + profile, "about:blank",
  ], { stdio: "ignore" });

  let ws;
  t.after(async () => {
    try { ws?.close(); } catch {}
    try { proc.kill("SIGTERM"); } catch {}
    web.closeAllConnections?.(); web.close();
    await Promise.race([once(proc, "exit"), wait(800)]);
    if (proc.exitCode === null) { try { proc.kill("SIGKILL"); } catch {} }
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch {}
  });

  let devPort;
  for (let i = 0; i < 200 && !devPort && proc.exitCode === null; i++) {
    await wait(100);
    try { devPort = Number(readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]); } catch {}
  }
  assert.ok(devPort, "Chromium başlatılmalı");
  const tabs = await (await fetch("http://127.0.0.1:" + devPort + "/json/list")).json();
  ws = new WebSocket(tabs.find((tb) => tb.type === "page").webSocketDebuggerUrl);
  await once(ws, "open");

  let id = 0;
  const pending = new Map();
  ws.addEventListener("message", (ev) => {
    const m = JSON.parse(String(ev.data));
    if (m.id && pending.has(m.id)) {
      const { ok, ko } = pending.get(m.id); pending.delete(m.id);
      if (m.error) ko(new Error(m.error.message)); else ok(m.result);
    }
  });
  const cdp = (method, params = {}) => new Promise((ok, ko) => {
    const n = ++id; pending.set(n, { ok, ko });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  const js = async (expression) => {
    const r = await cdp("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + " :: " + (r.exceptionDetails.exception?.description || ""));
    return r.result?.value;
  };
  const until = async (expr, ms = 12000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if (await js(`Boolean(${expr})`).catch(() => false)) return;
      await wait(100);
    }
    throw new Error("Timeout waiting for: " + expr);
  };

  await cdp("Page.enable");
  await cdp("Runtime.enable");
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, mobile: false, deviceScaleFactor: 1 });
  const base = `http://127.0.0.1:${web.address().port}/`;
  await cdp("Page.addScriptToEvaluateOnNewDocument", {
    source: `localStorage.setItem("gms_tok",JSON.stringify("tok-v9640"));localStorage.setItem("gms_otiDock",JSON.stringify({open:false,side:"right",top:72,width:380,compact:false}));localStorage.removeItem("gms_otiDockMsgs");`,
  });
  await cdp("Page.navigate", { url: base + "#ana" });
  await until("document.querySelector('.app[data-screen=\"ana\"] .gm-home-gallery-sheet .gm-gmapp-banner')");
  await until("document.querySelector('.app[data-screen=\"ana\"] .gm-home-gallery-sheet .gm-es-discover-stage')");

  // 1) Anasayfa vitrini & masaüstü taşma kontrolü
  const homeDesk = await js(`({
    hasBanner: !!document.querySelector('.gm-home-gallery-sheet .gm-gmapp-banner'),
    hasEditorial: !!document.querySelector('.gm-home-gallery-sheet .gm-es-discover-stage'),
    hasGallery: document.querySelectorAll('.gm-home-gallery-sheet .sv-card').length > 0,
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    dupOrb: !!document.querySelector('.gm-dot-orb-wrap'),
  })`);
  assert.equal(homeDesk.hasBanner, true, "Anasayfada tanıtım filmi görünmeli");
  assert.equal(homeDesk.hasEditorial, true, "Anasayfada editoryal vitrin görünmeli");
  assert.equal(homeDesk.hasGallery, true, "Anasayfada SevenGallery kartları korunmalı");
  assert.ok(homeDesk.overflow <= 1, "Masaüstü anasayfa taşma olmamalı: " + homeDesk.overflow);
  assert.equal(homeDesk.dupOrb, false, "Çift yüzen küre olmamalı");

  // 2) Mobil anasayfa taşma kontrolü
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, mobile: true, deviceScaleFactor: 2 });
  await wait(150);
  const homeMobOverflow = await js("document.documentElement.scrollWidth - window.innerWidth");
  assert.ok(homeMobOverflow <= 1, "Mobil anasayfa taşma olmamalı: " + homeMobOverflow);

  // 3) Keşfet (#magaza): DailyIdeaShelf yok, doğrudan tanıtım filmi + vitrin
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, mobile: false, deviceScaleFactor: 1 });
  await js("location.hash = '#magaza'");
  await until("document.querySelector('.app[data-screen=\"magaza\"] .gm-gmapp-banner')");
  await wait(150);
  const kesfet = await js(`({
    hasIdeas: !!document.querySelector('.app[data-screen="magaza"] .gm-ideas-wrap'),
    hasBanner: !!document.querySelector('.app[data-screen="magaza"] .gm-gmapp-banner'),
    hasEditorial: !!document.querySelector('.app[data-screen="magaza"] .gm-es-discover-stage'),
    overflow: document.documentElement.scrollWidth - window.innerWidth,
  })`);
  assert.equal(kesfet.hasIdeas, false, "Keşfet üzerinde Sana özel fikirler olmamalı");
  assert.equal(kesfet.hasBanner, true, "Keşfet tanıtım filmiyle açılmalı");
  assert.equal(kesfet.hasEditorial, true, "Keşfet editoryal vitrinle açılmalı");
  assert.ok(kesfet.overflow <= 1, "Keşfet yatay taşma olmamalı: " + kesfet.overflow);

  // 4) OtiDock: aç -> markdown -> yerinde büyüt -> küçült -> canlı seste tekrar aç (çağrıyı kesme)
  await js("document.querySelector('.gm-dot-trigger').click()");
  await until("document.querySelector('.od-panel')");
  await js(`(() => {
    const ta = document.querySelector('.od-composer textarea');
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    setter.call(ta, 'Merhaba Oti');
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await until("!document.querySelector('.od-composer .od-send')?.disabled");
  await js("document.querySelector('.od-composer .od-send').click()");
  await until("document.querySelector('.od-msg.is-assistant strong')");
  const mdCheck = await js(`({
    strong: document.querySelector('.od-msg.is-assistant strong')?.textContent,
    code: document.querySelector('.od-msg.is-assistant code')?.textContent,
    items: document.querySelectorAll('.od-msg.is-assistant li').length,
    rawStars: (document.querySelector('.od-msg.is-assistant')?.textContent || '').includes('**'),
  })`);
  assert.equal(mdCheck.strong, "Öncelikli plan");
  assert.equal(mdCheck.code, "v9.64.0");
  assert.equal(mdCheck.items, 2);
  assert.equal(mdCheck.rawStars, false, "Ham ** yıldızları görünmemeli");

  // Sesli konuşma satırı tekilleşerek eklensin
  await js(`(() => {
    const ev = () => dispatchEvent(new CustomEvent('gm:dot-voice-turn', { detail: { id: 'vt-1', role: 'user', content: 'Sesli test mesajı', at: Date.now() } }));
    ev(); ev();
  })()`);
  await wait(120);
  const voiceTurns = await js("[...document.querySelectorAll('.od-msg.is-user')].filter(el => el.textContent.includes('Sesli test mesajı')).length");
  assert.equal(voiceTurns, 1, "Sesli konuşma satırı tekil eklenmeli");

  // Büyüt düğmesi yerinde genişletir, ekran değiştirmez, mesajlar kalır
  await js("document.querySelector('.od-panel button[aria-label=\"Oti penceresini büyüt\"]').click()");
  await wait(150);
  const expanded = await js(`({
    screen: document.querySelector('.app')?.dataset?.screen,
    isExpanded: document.querySelector('.od-panel')?.classList.contains('is-expanded'),
    hasBackdrop: !!document.querySelector('.od-backdrop'),
    msgCount: document.querySelectorAll('.od-msg').length,
  })`);
  assert.equal(expanded.screen, "magaza", "Büyütme Copilot ekranına geçmemeli");
  assert.equal(expanded.isExpanded, true, "OtiDock is-expanded almalı");
  assert.equal(expanded.hasBackdrop, true, "Genişletilmiş modda karartma olmalı");
  assert.ok(expanded.msgCount >= 3, "Mesajlar kaybolmamalı");

  // Küçült -> canlı ses aktifken üst küreye bas -> ses kesilmeden yeniden açılır
  await js("document.querySelector('.od-panel button[aria-label=\"Oti\\'yi küreye küçült\"]').click()");
  await wait(120);
  assert.equal(await js("!!document.querySelector('.od-panel')"), false);
  await js(`(() => {
    window.__gmLiveStops = 0;
    addEventListener('gm:live-action', (e) => { if (e.detail?.action === 'stop') window.__gmLiveStops++; });
    window.__gmDotLiveState = { ready: true, ringing: false, auroraState: 'listening', phaseLabel: 'Dinliyorum', level: 0.4, elapsed: 12 };
    dispatchEvent(new CustomEvent('gm:dot-live-state', { detail: window.__gmDotLiveState }));
  })()`);
  await until("document.querySelector('.od-panel')");
  await js("document.querySelector('.od-panel button[aria-label=\"Oti\\'yi küreye küçült\"]').click()");
  await wait(120);
  assert.equal(await js("!!document.querySelector('.od-panel')"), false, "Kullanıcı küçültünce voiceOn geri açmamalı");
  await js("document.querySelector('.gm-dot-trigger').click()");
  await until("document.querySelector('.od-panel')");
  assert.equal(await js("window.__gmLiveStops"), 0, "Üst küreye basmak aktif sesli görüşmeyi bitirmemeli");
  assert.equal(await js("!!document.querySelector('.gm-dot-orb-wrap')"), false, "Canlı seste bile çift yüzen küre olmamalı");
});
