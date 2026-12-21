import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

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

test("v9.59.2 static contracts: unified compact voice dock, zero duplicate controls, and persistent cross-page voice retention", () => {
  const indexHtml = read("index.html");
  const dotJs = read("spectrum/dot.js");
  const studioJs = read("spectrum/seven-studio.js");
  const pagesJs = read("spectrum/seven-pages.js");
  const toolsJs = read("spectrum/seven-tools.js");
  const chromeJs = read("spectrum/antigravity-chrome.js");
  const craftCss = read("spectrum/antigravity-craft.css");

  assert.match(indexHtml, /const VERSION="9\.59\.2";/);
  assert.match(indexHtml, /\{v:"9\.59\.2",date:"2026-12-20",items:\[/);
  for (const asset of [
    "spectrum/antigravity-craft.css",
    "spectrum/antigravity-chrome.js",
    "spectrum/dot.js",
    "spectrum/seven-tools.js",
    "spectrum/seven-studio.js",
    "spectrum/seven-pages.js"
  ]) {
    const escaped = asset.replace(/\./g, "\\.");
    assert.match(indexHtml, new RegExp(escaped + "\\?v=9\\.59\\.2"), `Expected ?v=9.59.2 on ${asset}`);
  }

  // Persistent voice retention across page/menu switches
  assert.ok(indexHtml.includes("const retainVoice=nextView=>"), "index.html must define retainVoice");
  assert.ok(indexHtml.includes("gm:voice-retain"), "index.html must dispatch gm:voice-retain");
  assert.ok(dotJs.includes('addEventListener("gm:voice-retain", onVoiceRetain)'), "dot.js must listen for gm:voice-retain");
  assert.ok(dotJs.includes("const nextProvider = nextScope ?"), "dot.js must preserve provider when leaving Studio to null scope");
  assert.doesNotMatch(dotJs, /if \(document\.hidden\) return onPageHide\(\);/, "dot.js must not drop active calls on brief visibilitychange");

  // Unified composer voice dock (no separate-page expand button, no duplicate bottom controls)
  assert.ok(toolsJs.includes("hasComposerDock"), "PromptControls must detect active composer dock");
  assert.ok(toolsJs.includes("${mic&&!hasComposerDock&&html`"), "PromptControls must hide disabled gray mic when composer dock is active");
  assert.ok(toolsJs.includes("${liveDot&&isConnected&&!hasComposerDock&&html`"), "PromptControls must hide duplicate mute button when composer dock is active");
  assert.ok(toolsJs.includes("${liveDot&&!hasComposerDock&&"), "PromptControls must hide duplicate Canlı timer pill when composer dock is active");
  assert.ok(!studioJs.includes('action:"expand-panel"'), "Studio LiveVoiceDock must not render separate-page expand button");
  assert.ok(!pagesJs.includes('action:"expand-panel"'), "Home LiveVoiceDock must not render separate-page expand button");
  assert.ok(chromeJs.includes('${!dockedAboveComposer && html`<strong class="ag-voice-name">${speakerName}</strong>`}'), "Docked bar must stay compact without bare speaker name");
  assert.ok(craftCss.includes("width: 100%;") && craftCss.includes(".ag-voice-dock.is-composer-dock"), "Docked voice strip must be full-width flush inside card");
});

test("v9.59.2 Headless Chrome E2E: flush single-bar voice dock with zero duplicate controls on desktop and mobile", { skip: !qaChrome, timeout: 120000 }, async () => {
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
  const profileDir = mkdtempSync(join(tmpdir(), "gm-v9592-"));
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
    await waitFor('document.readyState === "complete" && !!document.querySelector(".gm-composer-shell")', "home composer");
    await wait(300);

    // Dismiss guest landing modal so composer is clearly visible in screenshots
    await evalJs('document.querySelector("dialog.gm8-entry[open] .gm8-start")?.click();');
    await wait(250);

    // Emit live minimized voice state
    await evalJs(`(() => {
      const payload = {
        open: true, minimized: true, ready: true, ringing: false, status: "listening",
        auroraState: "listening", level: 0.45, elapsed: 19, muted: false, speakerMuted: false, paused: false
      };
      window.__gmDotLiveState = payload;
      window.dispatchEvent(new CustomEvent("gm:dot-live-state", { detail: payload }));
    })()`);
    await waitFor('!!document.querySelector(".ag-voice-dock.is-composer-dock")', "composer-docked voice strip");
    await wait(200);

    const checkLayout = () => evalJs(`(() => {
      const shell = document.querySelector(".gm-composer-shell .ag-oti-prompt-aura");
      const dock = document.querySelector(".ag-voice-dock.is-composer-dock");
      const sr = shell.getBoundingClientRect();
      const dr = dock.getBoundingClientRect();
      return {
        shellW: Math.round(sr.width),
        dockW: Math.round(dr.width),
        dockH: Math.round(dr.height),
        borderTopRadius: getComputedStyle(dock).borderTopLeftRadius,
        hasExpand: !!dock.querySelector(".ag-voice-expand"),
        hasDupMic: !!shell.querySelector(".composer-mic"),
        hasDupMute: !!shell.querySelector(".gm-prompt-mini-mute"),
        hasDupLivePill: !!shell.querySelector(".gm-prompt-live-dot"),
        overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
        dockOverflow: dock.scrollWidth > dock.clientWidth + 1
      };
    })()`);

    const desk = await checkLayout();
    assert.ok(Math.abs(desk.shellW - desk.dockW) <= 4, `Desktop dock must be flush full-width (shell=${desk.shellW}, dock=${desk.dockW})`);
    assert.ok(desk.dockH >= 36 && desk.dockH <= 50, `Desktop dock should stay compact (36..50px), got ${desk.dockH}px`);
    assert.equal(desk.borderTopRadius, "0px", "Flush dock must have 0px inner border-radius");
    assert.equal(desk.hasExpand, false, "Docked voice bar must not render expand (^) button");
    assert.equal(desk.hasDupMic, false, "Duplicate composer-mic must be hidden when docked bar is active");
    assert.equal(desk.hasDupMute, false, "Duplicate mini-mute must be hidden when docked bar is active");
    assert.equal(desk.hasDupLivePill, false, "Duplicate Canlı timer pill must be hidden when docked bar is active");
    assert.equal(desk.overflowX, false, "Desktop must not overflow horizontally");
    assert.equal(desk.dockOverflow, false, "Desktop dock must not overflow internally");

    // Capture desktop screenshot if artifact scratch dir exists via env
    if (process.env.GM_SHOT_DIR) {
      mkdirSync(process.env.GM_SHOT_DIR, { recursive: true });
      const snap = await send("Page.captureScreenshot", { format: "png" });
      writeFileSync(join(process.env.GM_SHOT_DIR, "dock-desktop.png"), Buffer.from(snap.data, "base64"));
    }

    // Mobile check (390x844)
    await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await wait(250);
    const mob = await checkLayout();
    assert.ok(Math.abs(mob.shellW - mob.dockW) <= 4, `Mobile dock must be flush full-width (shell=${mob.shellW}, dock=${mob.dockW})`);
    assert.ok(mob.dockH >= 36 && mob.dockH <= 50, `Mobile dock should stay compact (36..50px), got ${mob.dockH}px`);
    assert.equal(mob.hasDupMic, false, "Mobile duplicate mic must be hidden");
    assert.equal(mob.hasDupLivePill, false, "Mobile duplicate Canlı timer pill must be hidden");
    assert.equal(mob.overflowX, false, "Mobile must not overflow horizontally");
    assert.equal(mob.dockOverflow, false, "Mobile dock must not overflow internally");

    if (process.env.GM_SHOT_DIR) {
      const snap = await send("Page.captureScreenshot", { format: "png" });
      writeFileSync(join(process.env.GM_SHOT_DIR, "dock-mobile.png"), Buffer.from(snap.data, "base64"));
    }
  } finally {
    try { ws.close(); } catch {}
    try { chrome.kill("SIGTERM"); } catch {}
    await new Promise((r) => srv.close(r));
    try { rmSync(profileDir, { recursive: true, force: true }); } catch {}
  }
});
