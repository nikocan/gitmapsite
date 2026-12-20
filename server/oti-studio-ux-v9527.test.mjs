import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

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

test("v9.52.7 dot-audio.js timeGreeting covers all periods and startRinging/stopRinging respect mute", () => {
  const source = read("spectrum/dot-audio.js");
  const oscillators = [];
  const intervals = new Map();
  let nextIntervalId = 1;

  class FakeAudioContext {
    constructor() { this.state = "running"; this.currentTime = 0; this.destination = {}; }
    resume() { return Promise.resolve(); }
    createOscillator() {
      const osc = {
        type: "sine",
        frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {},
        disconnect() { osc.disconnected = true; },
        start() { osc.started = true; },
        stop() { osc.stopped = true; }
      };
      oscillators.push(osc);
      return osc;
    }
    createGain() {
      return {
        gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} },
        connect() {},
        disconnect() {}
      };
    }
  }

  const win = {
    localStorage: { getItem: () => null, setItem() {} },
    AudioContext: FakeAudioContext,
    addEventListener() {},
    dispatchEvent() {},
    setInterval(fn) {
      const id = nextIntervalId++;
      intervals.set(id, fn);
      return id;
    },
    clearInterval(id) {
      intervals.delete(id);
    }
  };
  win.window = win;
  win.globalThis = win;
  vm.runInNewContext(source, win);

  const audio = win.GitmappDotAudio;
  const gMorning = audio.timeGreeting(new Date(2026, 11, 20, 8, 0));
  assert.ok(gMorning.startsWith("Günaydın"), `Expected Günaydın, got ${gMorning}`);
  assert.ok(gMorning.includes("Oti") && gMorning.includes("bugün ne yapıyoruz"), gMorning);

  const gDay = audio.timeGreeting(new Date(2026, 11, 20, 14, 0));
  assert.ok(gDay.startsWith("İyi günler"), `Expected İyi günler, got ${gDay}`);

  const gEvening = audio.timeGreeting(new Date(2026, 11, 20, 19, 0));
  assert.ok(gEvening.startsWith("İyi akşamlar"), `Expected İyi akşamlar, got ${gEvening}`);

  const gNight = audio.timeGreeting(new Date(2026, 11, 20, 23, 0));
  assert.ok(gNight.startsWith("İyi geceler"), `Expected İyi geceler, got ${gNight}`);

  // Ringing starts dual-tone oscillators and clears cleanly on stopRinging
  const before = oscillators.length;
  audio.startRinging();
  assert.ok(oscillators.length > before, "startRinging should spawn ringing oscillators");
  assert.ok(intervals.size > 0, "startRinging should schedule repeated ring bursts");
  audio.stopRinging();
  assert.equal(intervals.size, 0, "stopRinging should clear ringing interval");
  assert.ok(oscillators.slice(before).every((o) => o.stopped), "stopRinging should stop active ring oscillators");

  // Muted mode must not spawn ringing oscillators
  audio.setMuted(true);
  const mutedBefore = oscillators.length;
  audio.startRinging();
  assert.equal(oscillators.length, mutedBefore, "muted startRinging must not spawn oscillators");
});

test("v9.52.7 studio-web-intent.js detects autoOpenPanel and smart captureNeeds", () => {
  const source = read("spectrum/studio-web-intent.js");
  const win = { URL };
  win.window = win;
  win.globalThis = win;
  vm.runInNewContext(source, win);

  const web = win.GitmappStudioWeb;
  const designAndComponents = web.detectIntent("https://stripe.com tasarım düzeni ve bileşenlerini incele");
  assert.ok(designAndComponents, "Should detect URL intent");
  assert.equal(designAndComponents.autoOpenPanel, true);
  assert.equal(designAndComponents.captureNeeds?.components, true);
  assert.equal(designAndComponents.captureNeeds?.design, true);

  const images = web.detectIntent("kahve görselleri ara");
  assert.ok(images, "Should detect image search intent");
  assert.equal(images.autoOpenPanel, true);
  assert.equal(images.captureNeeds?.images, true);
});

test("v9.52.7 static contracts: version, cache-busting, hidden model labels, 3D call stage, favicons & capture bar", () => {
  const indexHtml = read("index.html");
  const multiRepo = read("spectrum/multi-repo.js");
  const dotJs = read("spectrum/dot.js");
  const assistantChatCss = read("spectrum/assistant-chat.css");
  const flowJs = read("spectrum/antigravity-flow.js");
  const rightWebPanel = read("spectrum/right-web-panel.js");
  const sevenStudio = read("spectrum/seven-studio.js");

  // VERSION & CHANGELOG (>= 9.52.15 so subsequent releases keep passing)
  const atLeast = (v, min) => {
    const a = String(v || "").split(".").map(Number);
    const b = min.split(".").map(Number);
    for (let i = 0; i < 3; i++) {
      if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
    }
    return true;
  };
  const verMatch = indexHtml.match(/const VERSION="(\d+\.\d+\.\d+)";/);
  assert.ok(verMatch && atLeast(verMatch[1], "9.52.15"), `Expected VERSION >= 9.52.15, got ${verMatch?.[1]}`);
  assert.match(indexHtml, /\{v:"9\.52\.15",date:"2026-12-20",items:\[/);
  assert.match(indexHtml, /class="gm-live-label sr-only">Oti</);

  const modifiedAssets = [
    "spectrum/dot.css",
    "spectrum/antigravity-flow.css",
    "spectrum/source-cards.js",
    "spectrum/dot-audio.js",
    "spectrum/studio-web-intent.js",
    "spectrum/right-web-panel.js",
    "spectrum/multi-repo.js",
    "spectrum/dot.js",
    "spectrum/antigravity-flow.js",
    "spectrum/assistant-chat.css",
    "spectrum/oti.css",
    "spectrum/dot-aurora.css",
    "spectrum/serene-studio.css",
    "spectrum/oti-workspace.css",
    "spectrum/seven-tools.js",
    "spectrum/seven-studio.js",
    "spectrum/seven-pages.js"
  ];
  for (const asset of modifiedAssets) {
    const escaped = asset.replace(/\./g, "\\.");
    const m = indexHtml.match(new RegExp(escaped + "\\?v=(\\d+\\.\\d+\\.\\d+)"));
    assert.ok(m && atLeast(m[1], "9.52.15"), `Expected ?v>=9.52.15 on ${asset}, got ${m?.[1]}`);
  }

  // multi-repo.js RepoRoutingPill visible body must not render raw ENGINE_LABEL / Gemini · Neon Orkestra
  const pillStart = multiRepo.indexOf("function RepoRoutingPill(");
  const pillEnd = multiRepo.indexOf("function MultiRepoPopover(", pillStart);
  assert.ok(pillStart >= 0);
  const pillSrc = multiRepo.slice(pillStart, pillEnd > pillStart ? pillEnd : pillStart + 2500);
  const returnIdx = pillSrc.indexOf("return html`");
  assert.ok(returnIdx >= 0);
  const pillMarkup = pillSrc.slice(returnIdx);
  assert.ok(!pillMarkup.includes("Gemini · Neon Orkestra"), "RepoRoutingPill markup must not show Gemini · Neon Orkestra");
  assert.ok(!pillMarkup.includes("ENGINE_LABEL"), "RepoRoutingPill markup must not render ENGINE_LABEL");

  // dot.js contracts
  assert.ok(dotJs.includes('composerRoute === "dev" && !fromSpeech && !isBuildQuestion && !pendingDotImgs.length'));
  assert.ok(dotJs.includes('composerRoute === "design" && !fromSpeech && !isBuildQuestion && !pendingDotImgs.length'));
  assert.ok(dotJs.includes("gm-call-3d-stage") && dotJs.includes("gm-call-3d-phone"));
  assert.ok(dotJs.includes('<h2 class="gm-dot-sr">Oti</h2>'));
  assert.ok(!dotJs.includes("Geliştirme hedefi") && !dotJs.includes("Tasarım hedefi"), "Verbose subbar labels should be removed");

  // assistant-chat.css must not force .gm-dot-quick-call.is-start into circular white override
  assert.ok(!/\.gm-dot-quick-call\.is-start[^{]*\{[^}]*border-radius:\s*50%/i.test(assistantChatCss));

  // Flow favicons, shimmer & smart web capture bar
  assert.ok(flowJs.includes("ag-web-site-badge"), "antigravity-flow.js must render site favicon badge");
  assert.ok(flowJs.includes("gm-shimmer-text"), "antigravity-flow.js must render shimmer text on active steps");
  assert.ok(rightWebPanel.includes("ag-omni-favicon"), "right-web-panel.js must show favicon in omni bar");
  assert.ok(rightWebPanel.includes("gm-web-smart-capture-bar"), "right-web-panel.js must render smart capture bar");

  // askStudio opens right web panel on URL intent
  const askStart = sevenStudio.indexOf("function askStudio(");
  const askEnd = sevenStudio.indexOf("function requestPlan(", askStart);
  assert.ok(askStart >= 0 && askEnd > askStart);
  assert.ok(sevenStudio.slice(askStart, askEnd).includes("openStudioWeb(wi.url"), "askStudio should auto-open right web panel for URL intents");
});

test("v9.52.7 Headless Chrome E2E: icon-only top Oti trigger, harmonious call pill, and single-click 3D call stage", { skip: !qaChrome, timeout: 120000 }, async () => {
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
  const profileDir = mkdtempSync(join(tmpdir(), "gm-v9527-"));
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
    await waitFor('document.readyState === "complete" && !!document.querySelector(".gm-prompt-live-dot") && !!document.querySelector(".work-bar .gm-live-trigger")', "home prompt and top Oti trigger");
    await wait(450);

    // Desktop top Oti trigger is icon-only (orb visible, label hidden)
    const desktopTrigger = await evalJs(`(() => {
      const btn = document.querySelector(".work-bar .gm-live-trigger");
      const lbl = btn.querySelector(".gm-live-label");
      const orb = btn.querySelector(":not(.gm-live-label)");
      const lblCs = lbl ? getComputedStyle(lbl) : null;
      const lblR = lbl ? lbl.getBoundingClientRect() : null;
      const orbR = orb ? orb.getBoundingClientRect() : null;
      return {
        labelHidden: !lbl || lblCs.display === "none" || lblR.width <= 1,
        orbW: orbR ? Math.round(orbR.width) : 0
      };
    })()`);
    assert.equal(desktopTrigger.labelHidden, true, "Desktop top .work-bar .gm-live-trigger must hide visible Oti text");
    assert.ok(desktopTrigger.orbW >= 16, `Desktop Oti orb must remain visible, got width ${desktopTrigger.orbW}`);

    // Harmonious call pill in dark & light mode (no neon emerald, keeps white text)
    for (const mode of ["dark", "light"]) {
      const pillStyle = await evalJs(`(() => {
        document.documentElement.dataset.appearance = "${mode}";
        document.documentElement.dataset.theme = "${mode}";
        document.documentElement.dataset.spectrum = "${mode}";
        const btn = document.querySelector(".gm-prompt-live-dot");
        const cs = getComputedStyle(btn);
        return { color: cs.color, bg: cs.backgroundColor, bgImg: cs.backgroundImage };
      })()`);
      assert.equal(pillStyle.color, "rgb(255, 255, 255)", `Expected white text on .gm-prompt-live-dot in ${mode} mode`);
      assert.ok(!pillStyle.bg.includes("5, 150, 105") && !pillStyle.bgImg.includes("5, 150, 105"), `Neon emerald must be removed in ${mode} mode: ${pillStyle.bg} / ${pillStyle.bgImg}`);
    }

    // Single click on .gm-prompt-live-dot opens the Oti live stage immediately
    await evalJs('document.querySelector(".gm-prompt-live-dot").click();');
    await waitFor('!!document.querySelector(".oti-conversation .gm-aurora-hero[data-call-stage]")', "Oti live stage on single click");

    // Verify 3D ringing phone CSS rules & keyframes are loaded in the active page
    const call3dLoaded = await evalJs(`(() => {
      let hasStage = false, hasPhone = false, hasZoom = false;
      for (const sheet of document.styleSheets) {
        let rules;
        try { rules = sheet.cssRules; } catch { continue; }
        for (const r of rules) {
          if (r.selectorText?.includes(".gm-call-3d-stage")) hasStage = true;
          if (r.selectorText?.includes(".gm-call-3d-phone")) hasPhone = true;
          if (r.name === "gmPhoneZoomOut3D") hasZoom = true;
        }
      }
      return { hasStage, hasPhone, hasZoom };
    })()`);
    assert.deepEqual(call3dLoaded, { hasStage: true, hasPhone: true, hasZoom: true }, "3D ringing phone styles and keyframes must be loaded");

    // Check Oti header h2 is visually hidden (gm-dot-sr)
    const headSr = await evalJs(`(() => {
      const h2 = document.querySelector(".oti-conversation .gm-dot-head h2");
      return h2 ? h2.classList.contains("gm-dot-sr") : false;
    })()`);
    assert.equal(headSr, true, "Oti header <h2>Oti</h2> must have gm-dot-sr class");

    // Mobile viewport check (390x844)
    await evalJs('document.querySelector(".oti-head-close")?.click();');
    await wait(250);
    await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await wait(350);
    const mobileTrigger = await evalJs(`(() => {
      const bar = document.querySelector("#dot-controls");
      const btn = document.querySelector(".work-bar .gm-live-trigger");
      const lbl = btn?.querySelector(".gm-live-label");
      const orb = btn?.querySelector(":not(.gm-live-label)");
      const lblCs = lbl ? getComputedStyle(lbl) : null;
      const orbCs = orb ? getComputedStyle(orb) : null;
      const lblR = lbl ? lbl.getBoundingClientRect() : null;
      const orbR = orb ? orb.getBoundingClientRect() : null;
      const promptDot = document.querySelector(".gm-prompt-live-dot");
      const promptDotR = promptDot ? promptDot.getBoundingClientRect() : null;
      return {
        barHiddenByShell: bar ? getComputedStyle(bar).display === "none" : false,
        labelHidden: !lbl || lblCs.display === "none" || lblR.width <= 1,
        orbCssVisible: orbCs ? orbCs.display !== "none" : false,
        orbW: orbR ? Math.round(orbR.width) : 0,
        promptDotW: promptDotR ? Math.round(promptDotR.width) : 0
      };
    })()`);
    assert.equal(mobileTrigger.labelHidden, true, "Mobile top .work-bar .gm-live-trigger must hide visible Oti text");
    assert.equal(mobileTrigger.orbCssVisible, true, "Mobile Oti orb must not be set to display:none by CSS");
    if (!mobileTrigger.barHiddenByShell) {
      assert.ok(mobileTrigger.orbW >= 16, `Mobile Oti orb must remain visible when bar is shown, got width ${mobileTrigger.orbW}`);
    }
    assert.ok(mobileTrigger.promptDotW >= 36, `Mobile .gm-prompt-live-dot must remain visible, got width ${mobileTrigger.promptDotW}`);
  } finally {
    try { ws.close(); } catch {}
    try { chrome.kill("SIGTERM"); } catch {}
    await new Promise((r) => srv.close(r));
    try { rmSync(profileDir, { recursive: true, force: true }); } catch {}
  }
});
