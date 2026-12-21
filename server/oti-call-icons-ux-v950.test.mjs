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

test("v9.50.2 static contracts: CallIcon, Oti'yi Ara pill, audio cues, speaker sync, and slash palette", () => {
  const auroraJs = read("spectrum/dot-aurora.js");
  const auroraCss = read("spectrum/dot-aurora.css");
  const audioJs = read("spectrum/dot-audio.js");
  const sevenTools = read("spectrum/seven-tools.js");
  const dotJs = read("spectrum/dot.js");
  const dotCallJs = read("spectrum/dot-call.js");
  const chromeJs = read("spectrum/antigravity-chrome.js");
  const otiWsCss = read("spectrum/oti-workspace.css");
  const indexHtml = read("index.html");

  // Version, CHANGELOG & cache-busting
  assert.match(indexHtml, /const VERSION="9\.(?:50\.[7-9]|50\.\d{2,}|[5-9]\d\.\d+)";/);
  assert.match(indexHtml, /\{v:"9\.50\.7",date:"2026-12-20",items:\[/);
  for (const asset of [
    "spectrum/dot-aurora.js",
    "spectrum/dot-aurora.css",
    "spectrum/dot-audio.js",
    "spectrum/dot.js",
    "spectrum/dot.css",
    "spectrum/dot-call.js",
    "spectrum/oti.css",
    "spectrum/serene-studio.css",
    "spectrum/oti-workspace.css",
    "spectrum/seven-tools.js",
    "spectrum/antigravity-chrome.js"
  ]) {
    const escaped = asset.replace(/\./g, "\\.");
    assert.match(indexHtml, new RegExp(escaped + "\\?v=9\\.(?:50\\.(?:[7-9]|\\d{2,})|5[1-9]\\.\\d+|[6-9]\\d\\.\\d+)"), `Missing ?v>=9.50.7 on ${asset}`);
  }

  // Dual-tone CallIcon kinds
  for (const kind of ["start", "call-oti", "end", "hangup", "mic", "mic-off", "speaker", "sound-on", "speaker-off", "sound-off", "pause", "resume", "wave", "live", "stop"]) {
    assert.ok(auroraJs.includes(`"${kind}"`), `CallIcon missing kind: ${kind}`);
  }
  assert.ok(auroraJs.includes("gm-call-glyph-"), "CallIcon should emit gm-call-glyph-* class");
  assert.ok(auroraCss.includes(".gm-aurora-control.is-muted"), "dot-aurora.css must style muted controls");
  assert.ok(auroraCss.includes(".gm-aurora-timer"), "dot-aurora.css must style call timer");

  // Synthesized audio cues
  for (const cue of ["call-start", "call-connected", "call-end", "mute", "unmute", "resume"]) {
    assert.ok(audioJs.includes(`kind === "${cue}"`), `dot-audio.js missing cue: ${cue}`);
  }

  // PromptControls icon-only voice call button (v9.52.21)
  assert.ok(!sevenTools.includes(">Oti<"), "PromptControls must not render standalone Oti text");
  assert.ok(sevenTools.includes(">Canlı<") || sevenTools.includes(">Canlı${") || sevenTools.includes("Oti Canlı"), "PromptControls should display Canlı when live");
  assert.ok(sevenTools.includes("gm-live-dot-orb"), "PromptControls should include pulsing live orb");
  assert.ok(sevenTools.includes("gm-call-glyph-start"), "PromptControls should use sculpted phone+wave glyph");

  // dot.js header single quick-call invariant + speaker mute + workflows
  const headIdx = dotJs.indexOf('<header class="gm-dot-head">');
  const wsIdx = dotJs.indexOf('<div class="gm-dot-workspace">');
  const callIdx = dotJs.indexOf('"gm-dot-quick-call"');
  assert.ok(callIdx > headIdx && callIdx < wsIdx, ".gm-dot-quick-call must live inside .gm-dot-head");
  assert.equal(dotJs.indexOf('"gm-dot-quick-call"', callIdx + 10), -1, ".gm-dot-quick-call must appear exactly once");
  assert.ok(dotJs.includes("gm-dot-speaker-btn"), "dot.js header must include speaker mute toggle");
  assert.ok(dotJs.includes("audio.current.muted = !!audioState.muted"), "WebRTC output audio element must sync with speaker mute state");
  assert.ok(dotJs.includes("output.muted = !!window.GitmappDotAudio?.isMuted?.()"), "WebRTC ontrack must respect muted state");
  assert.ok(dotJs.includes("gm-dot-mini-call-controls"), "minimized active call must show floating controls");
  // v9.59.3 (kullanıcı isteği): konuyla ilgisiz genel öneri çipleri görüşme sahnesinden kaldırıldı.
  assert.ok(!dotJs.includes("oti-call-quick-actions"), "live call hero must not render generic quick-action chips");
  assert.ok(dotJs.includes("oti-slash-menu"), "Oti composer must include / slash command palette");
  assert.ok(dotJs.includes("oti-route-chip"), "Oti composer must include clickable route chip");
  assert.ok(dotJs.includes("Alt+V") || dotJs.includes('k === "v"'), "Alt+V global voice shortcut must exist");

  // Secondary voice components harmonized
  assert.ok(dotCallJs.includes("gm-call-glyph-end"), "dot-call.js must use sculpted hang-up handset");
  assert.ok(dotCallJs.includes("gm-call-glyph-start"), "dot-call.js must use sculpted call handset");
  assert.ok(chromeJs.includes("gm-call-glyph-mic-off"), "LiveVoiceDock must show slashed mic-off SVG when muted");
  assert.ok(chromeJs.includes("gm-call-glyph-end"), "LiveVoiceDock Bitir button must use hang-up handset SVG");

  // CSS rules & reduced-motion safety
  assert.ok(otiWsCss.includes(".gm-prompt-live-dot"), "oti-workspace.css must style .gm-prompt-live-dot");
  assert.ok(otiWsCss.includes(".gm-dot-mini-call-controls"), "oti-workspace.css must style mini call pill");
  assert.ok(otiWsCss.includes(".oti-slash-menu"), "oti-workspace.css must style slash palette");
  assert.ok(otiWsCss.includes("@media (prefers-reduced-motion: reduce)"), "oti-workspace.css must honor reduced motion");
});

test("v9.50.2 dot-audio.js synthesized call cues invoke oscillators when unmuted and stay silent when muted", () => {
  const source = read("spectrum/dot-audio.js");
  const oscillators = [];
  class FakeAudioContext {
    constructor() { this.state = "running"; this.currentTime = 0; this.destination = {}; }
    resume() { return Promise.resolve(); }
    createOscillator() {
      const osc = {
        type: "sine",
        freqValues: [],
        frequency: {
          setValueAtTime: (f, t) => osc.freqValues.push({ op: "set", f, t }),
          exponentialRampToValueAtTime: (f, t) => osc.freqValues.push({ op: "ramp", f, t })
        },
        connect() {},
        start(t) { osc.startedAt = t; },
        stop(t) { osc.stoppedAt = t; }
      };
      oscillators.push(osc);
      return osc;
    }
    createGain() {
      return {
        gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {}
      };
    }
  }
  const win = {
    localStorage: { getItem: () => null, setItem() {} },
    AudioContext: FakeAudioContext,
    addEventListener() {},
    dispatchEvent() {}
  };
  win.window = win;
  win.globalThis = win;
  vm.runInNewContext(source, win);

  const audio = win.GitmappDotAudio;
  const cues = ["call-start", "call-connected", "call-end", "mute", "unmute", "resume"];
  for (const name of cues) {
    const before = oscillators.length;
    assert.equal(audio.cue(name), true, `cue("${name}") should return true when unmuted`);
    assert.ok(oscillators.length > before, `cue("${name}") should create at least one oscillator`);
  }

  audio.setMuted(true);
  const mutedBefore = oscillators.length;
  for (const name of cues) {
    assert.equal(audio.cue(name), false, `cue("${name}") must return false when muted`);
  }
  assert.equal(oscillators.length, mutedBefore, "muted cues must not spawn oscillators");
});

test("v9.50.2 Headless Chrome E2E: Oti'yi Ara pill, mobile collapse, header call button, and / slash menu", { skip: !qaChrome, timeout: 120000 }, async () => {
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
  const profileDir = mkdtempSync(join(tmpdir(), "gm-v9502-"));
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
    await waitFor('document.readyState === "complete" && !!document.querySelector(".gm-prompt-live-dot")', "home prompt live button");
    await wait(450);

    const desktopCheck = await evalJs(`(() => {
      const btn = document.querySelector(".gm-prompt-live-dot");
      const r = btn.getBoundingClientRect();
      const lbl = btn.querySelector(".gm-live-dot-label");
      const svg = btn.querySelector("svg.gm-call-glyph-start");
      const cs = getComputedStyle(btn);
      return {
        text: btn.textContent.trim(),
        w: Math.round(r.width),
        h: Math.round(r.height),
        lblVisible: lbl ? getComputedStyle(lbl).display !== "none" : false,
        hasHandsetSvg: !!svg,
        color: cs.color,
        overflowX: document.documentElement.scrollWidth > window.innerWidth + 1
      };
    })()`);
    assert.equal(desktopCheck.hasHandsetSvg, true, "Desktop button must show handset+wave SVG");
    assert.equal(desktopCheck.lblVisible, false, "Desktop button must not show standalone Oti label");
    assert.equal(desktopCheck.text, "", `Expected icon-only button without text, got: ${desktopCheck.text}`);
    assert.ok(desktopCheck.h >= 36, `Expected button height >= 36, got ${desktopCheck.h}`);
    assert.ok(desktopCheck.w >= 36 && desktopCheck.w <= 42, `Expected circular button width 36..42, got ${desktopCheck.w}`);
    assert.equal(desktopCheck.overflowX, false, "Desktop must not overflow horizontally");

    // Check dark & light theme contrast on .gm-prompt-live-dot
    for (const mode of ["dark", "light"]) {
      const color = await evalJs(`(() => {
        document.documentElement.dataset.appearance = "${mode}";
        document.documentElement.dataset.theme = "${mode}";
        document.documentElement.dataset.spectrum = "${mode}";
        const btn = document.querySelector(".gm-prompt-live-dot");
        return getComputedStyle(btn).color;
      })()`);
      assert.equal(color, "rgb(255, 255, 255)", `Expected white text on .gm-prompt-live-dot in ${mode} mode, got ${color}`);
    }

    // Open Oti via the button (verify panel & header quick-call + / slash palette)
    await evalJs('window.dispatchEvent(new CustomEvent("gm:dot-open", { detail: { autoVoice: false } }));');
    await waitFor('!!document.querySelector(".oti-conversation .gm-dot-head .gm-dot-quick-call")', "Oti header quick-call button");
    await wait(350);

    const otiCheck = await evalJs(`(() => {
      const btn = document.querySelector(".oti-conversation .gm-dot-head .gm-dot-quick-call");
      const r = btn.getBoundingClientRect();
      return {
        isStart: btn.classList.contains("is-start"),
        text: btn.textContent.trim(),
        hasSvg: !!btn.querySelector("svg.gm-call-glyph-start"),
        h: Math.round(r.height),
        hasAttachBtn: !!document.querySelector(".oti-attach-quick"),
        hasSlashBtn: !!document.querySelector(".oti-slash-trigger")
      };
    })()`);
    assert.equal(otiCheck.isStart, true, "Oti header call button should be in .is-start state");
    assert.equal(otiCheck.hasSvg, true, "Oti header call button should show sculpted handset SVG");
    assert.ok(otiCheck.text.includes("Oti’yi Ara"), `Expected header label Oti’yi Ara, got ${otiCheck.text}`);
    assert.ok(otiCheck.h >= 36, `Expected header pill height >= 36, got ${otiCheck.h}`);
    assert.equal(otiCheck.hasAttachBtn, true, "Direct screenshot button should be present");
    assert.equal(otiCheck.hasSlashBtn, true, "Slash trigger button should be present");

    // Open / slash palette via click, verify options render, and click /ara
    await evalJs('document.querySelector(".oti-slash-trigger").click();');
    await waitFor('!!document.querySelector(".oti-slash-menu")', "slash command palette");
    const slashCount = await evalJs('document.querySelectorAll(".oti-slash-menu .oti-slash-item").length');
    assert.ok(slashCount >= 8, `Expected >= 8 slash commands, got ${slashCount}`);
    await evalJs('[...document.querySelectorAll(".oti-slash-menu .oti-slash-item")].find(b => b.textContent.includes("/ara"))?.click();');
    await waitFor('!!document.querySelector(".oti-intent")', "web research intent chip after clicking /ara");
    const intentText = await evalJs('document.querySelector(".oti-intent")?.textContent.trim()');
    assert.ok(intentText?.includes("Web’de ara"), `Expected Web’de ara intent chip, got ${intentText}`);

    // Test mobile viewport collapse (390x844)
    await evalJs('document.querySelector(".oti-head-close")?.click();');
    await wait(250);
    await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await wait(350);
    const mobileCheck = await evalJs(`(() => {
      const btn = document.querySelector(".gm-prompt-live-dot");
      if (!btn) return { missing: true };
      const r = btn.getBoundingClientRect();
      const lbl = btn.querySelector(".gm-live-dot-label");
      return {
        w: Math.round(r.width),
        h: Math.round(r.height),
        lblDisplay: lbl ? getComputedStyle(lbl).display : "none",
        overflowX: document.documentElement.scrollWidth > window.innerWidth + 1
      };
    })()`);
    assert.ok(!mobileCheck.missing, "Mobile prompt live button should remain visible");
    assert.equal(mobileCheck.lblDisplay, "none", "Mobile pill label should collapse below 460px");
    assert.ok(mobileCheck.w >= 36 && mobileCheck.w <= 46, `Mobile circle width expected 36..46, got ${mobileCheck.w}`);
    assert.equal(mobileCheck.overflowX, false, "Mobile 390px viewport must not overflow horizontally");
  } finally {
    try { ws.close(); } catch {}
    try { chrome.kill("SIGKILL"); } catch {}
    try { srv.close(); } catch {}
    try { rmSync(profileDir, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 }); } catch {}
  }
});
