import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { inferStudioWebIntent } from "./studio-web-research.mjs";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const rootDir = join(__dirname, "..");
const read = (rel) => readFileSync(join(rootDir, rel), "utf8");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg"
};
const qaChrome = process.env.GIT8_CHROMIUM || ["/usr/bin/google-chrome", "/usr/bin/chromium"].find(existsSync);

function luminance(rgbStr) {
  const m = String(rgbStr || "").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!m) return 0;
  const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(c1, c2) {
  const l1 = luminance(c1);
  const l2 = luminance(c2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

test("v9.52.16 intent guards: normal build prompts never trigger Web Yakalama or server web search", () => {
  const clientSrc = read("spectrum/studio-web-intent.js");
  const win = { URL };
  win.window = win;
  win.globalThis = win;
  vm.runInNewContext(clientSrc, win);
  const clientDetect = win.GitmappStudioWeb.detectIntent;

  const falsePositives = [
    "TypeScript Doğrulama Stüdyosu web uygulaması yap, kod tarama ve inceleme paneli olsun",
    "Eczabirlik Kozmetik için e-ticaret web sitesi yap, ürün görsellerini göster ve arama kutusu ekle",
    "Bulut destekli web arayüzü oluştur",
    "Modern bir web paneli tasarla, hızlı arama ve filtreleme araçları bulunsun",
    "Kare Reklam Stüdyosu web sitesi kur, kampanya görsellerini göster",
  ];

  for (const prompt of falsePositives) {
    assert.equal(inferStudioWebIntent(prompt), null, `server should ignore build prompt: ${prompt}`);
    assert.equal(clientDetect(prompt), null, `client should ignore build prompt: ${prompt}`);
  }

  // Legitimate explicit web/image/URL queries must keep working
  assert.equal(inferStudioWebIntent("www.terapika.com.tr nasıl bir site")?.kind, "page");
  assert.equal(inferStudioWebIntent("Google’da kahve siteleri araştır")?.kind, "search");
  assert.equal(inferStudioWebIntent("/araştır kahve sitesi")?.kind, "search");
  assert.equal(inferStudioWebIntent("kahve görselleri bul")?.kind, "images");

  assert.equal(clientDetect("https://stripe.com tasarım düzenini incele")?.autoOpenPanel, true);
  assert.equal(clientDetect("Google’da kahve siteleri araştır")?.autoOpenPanel, true);
  assert.equal(clientDetect("kahve görselleri bul")?.autoOpenPanel, true);
  assert.equal(clientDetect("https://stripe.com benzeri bir uygulama tasarla")?.autoOpenPanel, true);
});

test("v9.52.16 static contracts: @layer base, no mask killer, clean displayResearch, acceptWebResearch guard, compact Oti markup", () => {
  const indexHtml = read("index.html");
  const sevenBase = read("spectrum/seven-base.css");
  const studioStage = read("spectrum/studio-stage.css");
  const rightWebJs = read("spectrum/right-web-panel.js");
  const rightWebCss = read("spectrum/right-web-panel.css");
  const sevenStudio = read("spectrum/seven-studio.js");
  const sevenTools = read("spectrum/seven-tools.js");
  const geminiPurity = read("spectrum/gemini-purity.css");
  const sereneCss = read("spectrum/serene-studio.css");
  const flowCss = read("spectrum/antigravity-flow.css");

  assert.match(indexHtml, /const VERSION="9\.(?:52\.(?:1[8-9]|[2-9]\d)|5[3-9]\.\d+|[6-9]\d\.\d+)";/);
  assert.match(indexHtml, /\{v:"9\.52\.18",date:"2026-12-20",items:\[/);

  assert.match(sevenBase, /@layer base \{[\s\S]*button,input,select,textarea\{font:inherit;color:inherit\}/);
  assert.doesNotMatch(studioStage, /:is\(\.ws-msgs,\.cp-msgs\)\[data-scrolled=true\]\s*\{\s*-webkit-mask-image:none!important;/);
  assert.match(rightWebJs, /const displayAddr = research\.url \|\|/);
  assert.match(rightWebCss, /body:has\(\.ag-right-panel\.open\) \.orb\s*\{\s*opacity:0!important;/);
  assert.doesNotMatch(rightWebCss, /\.ag-right-panel\.wide\s*\{\s*width:min\(50vw/);
  assert.match(geminiPurity, /:not\(\.ag-right-docked\) > \.main/);
  assert.match(sevenStudio, /function acceptWebResearch\(payload,options\)/);
  assert.match(sevenStudio, /data-more-bottom=\$\{chatAway\?"true":undefined\}/);
  assert.match(sevenStudio, /<div class=\$\{"ws-in"\+\(editing\?" design-composer":""\)\}>\$\{chatAway&&!focused&&html`<button type="button" class="gm-scroll-down"/);
  assert.doesNotMatch(sevenStudio, /<span>En sona git<\/span>/);
  assert.doesNotMatch(sevenTools, /<span class="gm-live-dot-label">Oti<\/span>/);
  assert.match(sevenTools, /gm-call-glyph-start/);
  assert.match(sereneCss, /@property --gm-stream-fade-bottom/);
  assert.match(sereneCss, /animation-timeline:\s*scroll\(self block\)/);
  assert.match(flowCss, /\.ag-flow-step-detail,\s*\.ag-flow-code\s*\{\s*display:\s*inline-block;/);
});

test("v9.52.16 Headless Chrome E2E: primary button contrast, compact Oti pill, docked panel padding, orb hidden, and scroll-edge fade", { skip: !qaChrome, timeout: 120000 }, async () => {
  const srv = createServer((req, res) => {
    const urlPath = (req.url || "/").split("?")[0];
    if (urlPath.startsWith("/api/")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, items: [], apps: [], builds: [], voice: false }));
      return;
    }
    let filePath = join(rootDir, urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, ""));
    if (!existsSync(filePath)) filePath = join(rootDir, "index.html");
    const ext = extname(filePath);
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    res.end(readFileSync(filePath));
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const baseUrl = `http://127.0.0.1:${srv.address().port}`;
  const profileDir = mkdtempSync(join(tmpdir(), "gm-v95216-"));
  const chrome = spawn(qaChrome, [
    "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
    "--window-size=1440,900", "--remote-debugging-port=0", `--user-data-dir=${profileDir}`,
    "about:blank"
  ], { stdio: ["ignore", "pipe", "pipe"] });

  const wsUrl = await new Promise((resolve, reject) => {
    let buf = "";
    const timer = setTimeout(() => reject(new Error("Chrome startup timeout")), 15000);
    chrome.stderr.on("data", (d) => {
      buf += d.toString();
      const m = buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) { clearTimeout(timer); resolve(m[1]); }
    });
    chrome.on("exit", (code) => { clearTimeout(timer); reject(new Error("Chrome exited " + code)); });
  });

  const targetRes = await fetch(wsUrl.replace(/^ws:/, "http:").replace(/\/devtools\/browser\/.*$/, "/json/new?about:blank"), { method: "PUT" });
  const target = await targetRes.json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener("open", r));
  let seq = 0;
  const pending = new Map();
  ws.addEventListener("message", (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evalJs = async (expression) => {
    const res = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.text || "JS eval error");
    return res.result?.value;
  };
  const waitFor = async (expr, label, tries = 40) => {
    for (let i = 0; i < tries; i++) {
      if (await evalJs(expr)) return;
      await wait(250);
    }
    throw new Error("Timed out waiting for " + label);
  };

  try {
    await send("Page.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: baseUrl + "/#ana" });
    await waitFor('document.readyState === "complete" && !!document.querySelector(".gm-prompt-live-dot")', "home prompt live dot");
    await wait(350);

    // 1. Compact Oti call pill dimensions & contrast in dark and light modes
    for (const mode of ["dark", "light"]) {
      const pill = await evalJs(`(() => {
        document.documentElement.dataset.appearance = "${mode}";
        document.documentElement.dataset.theme = "${mode}";
        document.documentElement.dataset.spectrum = "${mode}";
        const btn = document.querySelector(".gm-prompt-live-dot");
        const r = btn.getBoundingClientRect();
        const cs = getComputedStyle(btn);
        return { w: Math.round(r.width), h: Math.round(r.height), label: btn.textContent.trim(), color: cs.color, bg: cs.backgroundColor };
      })()`);
      assert.equal(pill.label, "", `Expected icon-only button (no text) in ${mode} mode, got '${pill.label}'`);
      assert.ok(pill.h <= 40 && pill.h >= 34, `Expected circular height ~36px, got ${pill.h}`);
      assert.ok(pill.w <= 40 && pill.w >= 34, `Expected circular width ~36px, got ${pill.w}`);
      assert.equal(pill.color, "rgb(255, 255, 255)", `Expected white icon/text color on call button in ${mode} mode`);
    }

    // 2. Verify @layer base no longer breaks .gm-sw-btn.primary contrast in dark & light mode
    await evalJs(`(() => {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "spectrum/server-workspace.css?v=9.52.18";
      link.id = "gm-test-sw-css";
      document.head.appendChild(link);
    })()`);
    await waitFor('!![...document.styleSheets].find(s => s.href && s.href.includes("server-workspace.css"))', "server-workspace.css loaded");
    for (const mode of ["dark", "light"]) {
      const btn = await evalJs(`(() => {
        document.documentElement.dataset.appearance = "${mode}";
        document.documentElement.dataset.theme = "${mode}";
        document.documentElement.dataset.spectrum = "${mode}";
        const host = document.createElement("div");
        host.className = "gm-sw";
        host.innerHTML = '<button type="button" class="gm-sw-btn primary">+ Yeni Sunucu Ekle</button>';
        document.querySelector(".app.work-shell").appendChild(host);
        const b = host.querySelector("button");
        const cs = getComputedStyle(b);
        const out = { color: cs.color, bg: cs.backgroundColor };
        host.remove();
        return out;
      })()`);
      const ratio = contrastRatio(btn.color, btn.bg);
      assert.ok(ratio >= 4.5, `.gm-sw-btn.primary contrast in ${mode} mode must be >= 4.5 (got ${ratio.toFixed(2)}: ${btn.color} on ${btn.bg})`);
    }

    // 3. Docked right panel pushes .main cleanly (padding-inline-end >= 300px) and hides .orb
    await evalJs(`dispatchEvent(new CustomEvent('gm:magic-panel', { detail: { tab: 'tech', open: true } }))`);
    await waitFor('!!document.querySelector(".ag-right-panel.open")', "right panel open");
    await waitFor('parseFloat(getComputedStyle(document.querySelector(".app.work-shell > .main")).paddingInlineEnd || "0") >= 300', "docked main padding transition");
    const dockState = await evalJs(`(() => {
      const shell = document.querySelector(".app.work-shell");
      const main = shell.querySelector(":scope > .main");
      const orb = document.querySelector(".orb");
      return {
        docked: shell.classList.contains("ag-right-docked"),
        padEnd: parseFloat(getComputedStyle(main).paddingInlineEnd || "0"),
        orbHidden: !orb || getComputedStyle(orb).opacity === "0" || getComputedStyle(orb).pointerEvents === "none"
      };
    })()`);
    assert.equal(dockState.docked, true, "Right panel should be docked at 1440px");
    assert.ok(dockState.padEnd >= 300, `Expected docked .main paddingInlineEnd >= 300px, got ${dockState.padEnd}`);
    assert.equal(dockState.orbHidden, true, "Floating .orb must be hidden while right panel is open");

    // 4. Studio scroll-edge fade mask, zero dead gap, and floating scroll-down button
    await send("Page.navigate", { url: baseUrl + "/#studio" });
    await waitFor('document.readyState === "complete" && !!document.querySelector(\'.app.work-shell[data-screen="studio"]\')', "studio shell view");
    const studioFade = await evalJs(`(() => {
      try { dispatchEvent(new CustomEvent("gm:close-right-panel")); } catch {}
      const shell = document.querySelector('.app.work-shell[data-screen="studio"]');
      const host = document.createElement("div");
      host.className = "ws-chat";
      host.style.cssText = "position:fixed;inset:80px auto auto 20px;width:480px;height:420px;z-index:2000;";
      host.innerHTML = [
        '<div class="ws-msgs" data-scrolled="true" data-more-bottom="true">',
        '  <div style="height:900px;flex:none">Uzun stüdyo akışı</div>',
        '</div>',
        '<div class="ws-in">',
        '  <button type="button" class="gm-scroll-down" aria-label="En alta in">↓</button>',
        '  <form class="gbox prompt-shell"><div style="height:56px"></div></form>',
        '</div>'
      ].join("");
      shell.appendChild(host);
      try {
        const msgs = host.querySelector(".ws-msgs");
        const wsIn = host.querySelector(".ws-in");
        const scrollBtn = host.querySelector(".gm-scroll-down");
        msgs.scrollTop = 120;
        const msgsCs = getComputedStyle(msgs);
        const wsInCs = getComputedStyle(wsIn);
        const scrollCs = getComputedStyle(scrollBtn);
        const gap = Math.abs(wsIn.getBoundingClientRect().top - msgs.getBoundingClientRect().bottom);
        return {
          mask: msgsCs.maskImage || msgsCs.webkitMaskImage || "",
          wsInPos: wsInCs.position,
          scrollPos: scrollCs.position,
          gap
        };
      } finally {
        host.remove();
      }
    })()`);
    assert.match(studioFade.mask, /linear-gradient/, `Expected linear-gradient mask on .ws-msgs, got ${studioFade.mask}`);
    assert.equal(studioFade.wsInPos, "relative", ".ws-in must be position:relative for zero-gap floating scroll button");
    assert.equal(studioFade.scrollPos, "absolute", ".gm-scroll-down inside .ws-in must be position:absolute");
    assert.ok(studioFade.gap <= 2, `Expected zero dead gap between .ws-msgs and .ws-in, got ${studioFade.gap}px`);
  } finally {
    try { ws.close(); } catch {}
    try { chrome.kill("SIGTERM"); } catch {}
    await new Promise((r) => srv.close(r));
    try { rmSync(profileDir, { recursive: true, force: true }); } catch {}
  }
});
