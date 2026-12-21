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

function parseRgb(str) {
  const m = String(str || "").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
  if (!m) return null;
  return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
}
function lum({ r, g, b }) {
  const c = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(fgStr, bgStr) {
  const fg = parseRgb(fgStr);
  const bg = parseRgb(bgStr);
  if (!fg || !bg) return 0;
  const l1 = lum(fg);
  const l2 = lum(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

test("v9.28.0 Oti 1/2/3-pane workspace & screenshot fixes static contracts", () => {
  const indexHtml = read("index.html");
  const sereneCss = read("spectrum/serene-studio.css");
  const otiWsCss = read("spectrum/oti-workspace.css");
  const dotJs = read("spectrum/dot.js");
  const studioJs = read("spectrum/seven-studio.js");
  const toolsJs = read("spectrum/seven-tools.js");
  const sevenJs = read("spectrum/studio-seven.js");
  const acJs = read("spectrum/assistant-creator.js");
  const agentCloud = read("server/personal-agent-cloud.mjs");

  assert.match(indexHtml, /const VERSION="9\.\d+\.\d+";/);
  assert.match(indexHtml, /\{v:"9\.40\.0",date:"2026-12-19",items:\[/);
  for (const asset of [
    "spectrum/serene-studio.css",
    "spectrum/oti-workspace.css",
    "spectrum/dot.js",
    "spectrum/studio-seven.css",
    "spectrum/studio-seven.js",
    "spectrum/assistant-creator.css",
    "spectrum/assistant-creator.js",
    "spectrum/seven-tools.js",
    "spectrum/seven-studio.js"
  ]) {
    const escaped = asset.replace(/\./g, "\\.");
    assert.match(indexHtml, new RegExp(escaped + "\\?v=9\\.\\d+\\.\\d+"), `Missing cache-busted asset: ${asset}`);
  }
  assert.ok(
    indexHtml.indexOf("spectrum/serene-studio.css") < indexHtml.indexOf("spectrum/oti-workspace.css"),
    "oti-workspace.css must load after serene-studio.css"
  );

  // K2b: zero left/inline-start accent border >= 2px
  assert.doesNotMatch(otiWsCss, /border-(?:left|inline-start)(?:-width)?\s*:\s*(?:[2-9]|\d{2,})px/i);

  // Root-cause fixes from IMG_1910–1913
  assert.doesNotMatch(sereneCss, /\.oti-conversation\s*>\s*:not\(\.oti-night-veil\)/);
  assert.doesNotMatch(sereneCss, /\.work-shell\s+\.studio-pane,\s*[\r\n]/);
  assert.ok(!indexHtml.includes("bg&&view!==\"studio\"&&html`<button"), "bg-pill must be wrapped and hidden in Oti");
  assert.ok(indexHtml.includes("!(liveAssistant.open&&!liveAssistant.minimized)"));
  assert.ok(indexHtml.includes("aria-label=\"Bildirimi kapat\""));

  // Oti 1/2/3-pane + unified composer routing
  assert.ok(dotJs.includes("oti-layout-switch"));
  assert.ok(dotJs.includes("oti-pane-design"));
  assert.ok(dotJs.includes("setComposerRoute"));
  assert.ok(!dotJs.includes("oti-route-strip"), "duplicate bottom mode strip should stay removed");
  assert.ok(dotJs.includes("oti-pane-resizer"));
  assert.ok(dotJs.includes("oti-mobile-pane-tabs"));

  // Studio & DesignScene Claude Code side chat
  assert.ok(studioJs.includes("is-side-chat") && studioJs.includes("Yan Sohbet"));
  assert.ok(!studioJs.includes("Oti 3’lü"), "Studio Oti 3’lü popup menu entry should stay removed");
  assert.ok(toolsJs.includes("Yan sohbeti aç veya kapat"));

  // Keşfet sector dedupe & empty reset
  assert.ok(sevenJs.includes("normSector") && sevenJs.includes("Filtreyi sıfırla"));

  // Assistant Creator admin limit & recovery action
  assert.ok(agentCloud.includes("const maxAgents = user.admin ? 48 : 12;"));
  assert.ok(acJs.includes("Asistanlarımı yönet"));

  // Syntax check edited JS files
  new Function(dotJs);
  new Function(studioJs);
  new Function(toolsJs);
  new Function(sevenJs);
  new Function(acJs);
});

test("v9.28.0 Headless Chrome E2E: Oti 1/2/3-pane, Studio Yan Sohbet, Contrast & Screenshot Fixes", { skip: !qaChrome, timeout: 120000 }, async () => {
  const pageHtml = read("index.html");
  const baseFixture = read("tools/acceptance/v6280-fixture.js").replace("6.28.0", pageHtml.match(/const VERSION="([^"]+)"/)[1]);
  const qaExt = `
  (function(){
    sessionStorage.setItem("gmWelcomeGuest", "1");
    sessionStorage.setItem("gmOtiPaneLayout", "chat");
    localStorage.setItem("gms_studioPrefs", JSON.stringify({ mode: "hizli", autoMode: false, kind: "app" }));
  })();`;
  const rootHTML = pageHtml.replace(/<link[^>]+fonts\.(googleapis|gstatic)[^>]+>/g, "");

  const server = createServer((req, res) => {
    const u = new URL(req.url, "http://127.0.0.1");
    if (u.pathname === "/sw.js") { res.writeHead(404); res.end(); return; }
    if (u.pathname === "/") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      res.end(rootHTML);
      return;
    }
    if (u.pathname === "/config.js") {
      res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "no-store" });
      res.end(baseFixture + qaExt);
      return;
    }
    const fp = join(rootDir, decodeURIComponent(u.pathname));
    if (!fp.startsWith(rootDir) || !existsSync(fp)) {
      res.writeHead(404); res.end("Not found"); return;
    }
    const ext = extname(fp);
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(readFileSync(fp));
  });

  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const profileDir = mkdtempSync(join(tmpdir(), "gm-v928-chrome-"));
  const chrome = spawn(qaChrome, [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    "--no-first-run",
    "--no-default-browser-check",
    "--remote-debugging-port=0",
    `--user-data-dir=${profileDir}`,
    "about:blank"
  ], { stdio: ["ignore", "pipe", "pipe"] });

  let wsUrl = "";
  let stderrBuf = "";
  const deadline = Date.now() + 12000;
  chrome.stderr.on("data", (d) => {
    stderrBuf += d.toString();
    const m = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
    if (m) wsUrl = m[1];
  });
  while (!wsUrl && Date.now() < deadline) await wait(50);
  assert.ok(wsUrl, "Chrome DevTools failed: " + stderrBuf);

  const pagesRes = await fetch(wsUrl.replace(/^ws:/, "http:").replace(/\/devtools\/browser\/.*$/, "/json/list"));
  const targets = await pagesRes.json();
  const pageTarget = targets.find((t) => t.type === "page");
  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let msgId = 0;
  const pending = new Map();
  const pageErrors = [];
  ws.onmessage = (ev) => {
    const data = JSON.parse(ev.data);
    if (data.id && pending.has(data.id)) {
      const { resolve, reject } = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) reject(new Error(data.error.message));
      else resolve(data.result);
    } else if (data.method === "Runtime.exceptionThrown") {
      pageErrors.push(data.params?.exceptionDetails?.text || "Runtime exception");
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++msgId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const js = async (expression) => {
    const res = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.text + ": " + JSON.stringify(res.exceptionDetails.exception));
    return res.result?.value;
  };
  const until = async (expr, label = expr, timeout = 9000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      if (await js(`Boolean(${expr})`)) return;
      await wait(60);
    }
    throw new Error(`Timeout (${label})`);
  };

  const screenDir = process.env.SAVE_SCREENS_DIR ? join(rootDir, process.env.SAVE_SCREENS_DIR) : "";
  if (screenDir) mkdirSync(screenDir, { recursive: true });
  const shot = async (name) => {
    if (!screenDir) return;
    const res = await send("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(screenDir, `${name}.png`), Buffer.from(res.data, "base64"));
  };
  const setAppearance = async (mode) => {
    await js(`(() => {
      const m = ${JSON.stringify(mode)};
      window.GitmappAppearance?.setPreference?.(m);
      const dark = m === "dark";
      document.documentElement.setAttribute("data-spectrum", dark ? "dark" : "light");
      document.documentElement.setAttribute("data-appearance", dark ? "dark" : "light");
      document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
      document.documentElement.classList.toggle("light", !dark);
      document.getAnimations?.().forEach(a => { try { a.finish(); } catch {} });
    })()`);
    await wait(240);
  };

  try {
    await send("Page.enable");
    await send("Runtime.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, mobile: false, deviceScaleFactor: 1 });
    await send("Page.navigate", { url: `${baseUrl}/#ana` });
    await until("document.querySelector('#home-reference-title')");
    await js("document.querySelector('dialog.gm8-entry[open] .gm8-start')?.click()");
    await wait(250);

    // 1. Open Oti on Desktop (Dark & Light) and verify 1/2/3-pane workspace + rail anchoring
    await setAppearance("dark");
    await js("window.dispatchEvent(new CustomEvent('gm:dot-open', { detail: { panel: 'chat', layout: 'chat' } }))");
    await until("document.querySelector('.oti-conversation[data-oti-chat]')");
    await wait(300);

    const oti1 = await js(`(() => {
      const conv = document.querySelector('.oti-conversation[data-oti-chat]');
      const cs = getComputedStyle(conv);
      return {
        position: cs.position,
        zIndex: Number(cs.zIndex || 0),
        mode: conv.dataset.layoutMode,
        routes: [...document.querySelectorAll('.oti-route-pill')].map(b => b.textContent.trim()),
        switches: [...document.querySelectorAll('.oti-layout-switch button')].map(b => b.textContent.trim())
      };
    })()`);
    assert.equal(oti1.position, "fixed");
    assert.ok(oti1.zIndex >= 400, `Oti z-index should be >= 400, got ${oti1.zIndex}`);
    assert.equal(oti1.mode, "chat");
    assert.deepEqual(oti1.routes, []);
    assert.deepEqual(oti1.switches, ["Sohbet", "Geliştir", "Tasarım"]);
    await shot("oti-1pane-dark-1440");

    // Open rail and verify anchored at left edge (IMG_1910/1911/1912 fix)
    await js("document.querySelector('.oti-menu-toggle')?.click()");
    await until("document.querySelector('.oti-rail')");
    await wait(200);
    const railInfo = await js(`(() => {
      const r = document.querySelector('.oti-rail');
      const rect = r.getBoundingClientRect();
      return { position: getComputedStyle(r).position, left: Math.round(rect.left), top: Math.round(rect.top), height: Math.round(rect.height), vh: innerHeight };
    })()`);
    assert.equal(railInfo.position, "absolute");
    assert.ok(railInfo.left <= 2, `Rail must sit at left edge, got ${railInfo.left}`);
    assert.ok(railInfo.height >= railInfo.vh - 10, `Rail must span full height, got ${railInfo.height}/${railInfo.vh}`);
    await js("document.querySelector('.oti-brand button')?.click()");
    await wait(160);

    // Switch to 2-pane split (Sohbet + Geliştirme)
    await js("document.querySelector('.oti-flow-toggle')?.click()");
    await until("document.querySelector('#oti-studio-flow')");
    await wait(220);
    assert.equal(await js("document.querySelector('.oti-conversation').dataset.layoutMode"), "split");
    await shot("oti-2pane-dark-1440");

    // Switch to 3-pane studio (Sohbet + Geliştirme + Tasarım)
    await js("document.querySelector('.oti-layout-switch button[aria-controls=\"oti-design-pane\"]')?.click()");
    await until("document.querySelector('#oti-design-pane')");
    await wait(240);
    assert.equal(await js("document.querySelector('.oti-conversation').dataset.layoutMode"), "studio3");
    await shot("oti-3pane-dark-1440");

    // Expand Tasarım pane and return
    await js("document.querySelector('#oti-design-pane button[aria-label*=\"genişlet\"]')?.click()");
    await wait(160);
    assert.equal(await js("document.querySelector('.oti-conversation').dataset.expandedPane"), "design");
    await js("document.querySelector('#oti-design-pane button[aria-label*=\"bölünmüş\"]')?.click()");
    await wait(160);
    assert.equal(await js("document.querySelector('.oti-conversation').dataset.expandedPane"), "");

    // Light theme 3-pane screenshot
    await setAppearance("light");
    await shot("oti-3pane-light-1440");

    // iPad landscape (1180x820) 3-pane dark
    await setAppearance("dark");
    await send("Emulation.setDeviceMetricsOverride", { width: 1180, height: 820, mobile: false, deviceScaleFactor: 1 });
    await wait(220);
    const ipadOverflow = await js("document.querySelector('.oti-conversation').scrollWidth - innerWidth");
    assert.ok(ipadOverflow <= 2, `iPad 3-pane horizontal overflow: ${ipadOverflow}`);
    await shot("oti-3pane-dark-1180");

    // Mobile (390x844) 3-pane tabbed view
    await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, mobile: true, deviceScaleFactor: 2 });
    await wait(240);
    const mobTabs = await js("getComputedStyle(document.querySelector('.oti-mobile-pane-tabs')).display");
    assert.equal(mobTabs, "flex");
    await shot("oti-3pane-mobile-390");

    // Close Oti back to workspace & test Studio active toolbar contrast (IMG_1913 fix)
    await js("document.querySelector('.oti-head-close')?.click()");
    await wait(240);
    await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, mobile: false, deviceScaleFactor: 1 });
    await js("location.hash = '#studio'");
    await until("document.querySelector('.studio-room-start textarea.gta')");
    await js(`(() => {
      dispatchEvent(new CustomEvent("gm:studio", {
        detail: {
          title: "Cam Test Sitesi",
          html: "<!doctype html><html><body><h1>Merhaba</h1><p>Test</p></body></html>",
          openWorkspace: true,
          msgs: [{ role: "assistant", content: "Taslak hazır." }]
        }
      }));
    })()`);
    await until("document.querySelector('.studio-pane .studio-quick-btn')");
    await wait(300);

    for (const theme of ["dark", "light"]) {
      await setAppearance(theme);
      const barMetrics = await js(`(() => {
        const bar = document.querySelector('.studio-pane > .studio-workspace-bar');
        const btn = document.querySelector('.studio-pane .studio-quick-btn');
        const codeTab = document.querySelector('#studio-tab-code');
        const actions = document.querySelector('.studio-pane .studio-workspace-actions');
        const barBg = getComputedStyle(bar).backgroundColor;
        const btnFg = getComputedStyle(btn).color;
        const br = bar.getBoundingClientRect();
        const sr = btn.getBoundingClientRect();
        const tr = codeTab ? codeTab.getBoundingClientRect() : null;
        const ar = actions ? actions.getBoundingClientRect() : null;
        const overlapSameRow = tr && ar ? (tr.right > ar.left + 1 && Math.abs(tr.top - ar.top) < 12) : false;
        const wsEl = document.querySelector('.ws.ws-inline.studio-split');
        const wsChat = document.querySelector('.ws-chat');
        const wsMsgs = document.querySelector('.ws-msgs');
        const arc = document.querySelector('.app.work-shell > .oti-night-veil.is-active .oti-veil-arc');
        const arcCs = arc ? getComputedStyle(arc, '::before') : null;
        return {
          barBg,
          btnFg,
          wsBg: wsEl ? getComputedStyle(wsEl).backgroundColor : '',
          wsChatBg: wsChat ? getComputedStyle(wsChat).backgroundColor : '',
          wsMsgsBg: wsMsgs ? getComputedStyle(wsMsgs).backgroundColor : '',
          arcBg: arcCs ? arcCs.backgroundImage : '',
          arcOpacity: arcCs ? Number(arcCs.opacity || 0) : 0,
          hasSideChat: !!document.querySelector('.studio-quick-btn.is-side-chat'),
          clippedLeft: sr.left < br.left - 1,
          codeTabClipped: tr ? (tr.right > br.right + 1 || tr.width < 36 || overlapSameRow) : false,
          barRect: { l: Math.round(br.left), r: Math.round(br.right), w: Math.round(br.width), h: Math.round(br.height) },
          codeRect: tr ? { l: Math.round(tr.left), r: Math.round(tr.right), w: Math.round(tr.width), t: Math.round(tr.top) } : null,
          actRect: ar ? { l: Math.round(ar.left), r: Math.round(ar.right), w: Math.round(ar.width), t: Math.round(ar.top) } : null,
          btnRect: { l: Math.round(sr.left), r: Math.round(sr.right), w: Math.round(sr.width), t: Math.round(sr.top) }
        };
      })()`);
      assert.equal(barMetrics.wsBg, "rgba(0, 0, 0, 0)", `Studio active .ws.ws-inline must be transparent (${theme}), got ${barMetrics.wsBg}`);
      assert.equal(barMetrics.wsChatBg, "rgba(0, 0, 0, 0)", `Studio active .ws-chat must be transparent (${theme}), got ${barMetrics.wsChatBg}`);
      assert.equal(barMetrics.wsMsgsBg, "rgba(0, 0, 0, 0)", `Studio active .ws-msgs must be transparent (${theme}), got ${barMetrics.wsMsgsBg}`);
      assert.match(barMetrics.arcBg, /radial-gradient/, `Studio active luminous arc must render (${theme})`);
      assert.ok(barMetrics.arcOpacity > 0.5, `Studio active luminous arc opacity > 0.5 (${theme}), got ${barMetrics.arcOpacity}`);
      assert.equal(barMetrics.hasSideChat, true, "Studio must expose Yan Sohbet button");
      assert.equal(barMetrics.clippedLeft, false, `Studio quick button clipped on left (${theme}): ${JSON.stringify(barMetrics)}`);
      assert.equal(barMetrics.codeTabClipped, false, `Studio Kod tab clipped (${theme}): ${JSON.stringify(barMetrics)}`);
      const cr = contrast(barMetrics.btnFg, barMetrics.barBg);
      assert.ok(cr >= 4.5, `Studio toolbar contrast must be >= 4.5 (${theme}), got ${cr.toFixed(2)} fg=${barMetrics.btnFg} bg=${barMetrics.barBg}`);
      await shot(`studio-split-${theme}-1440`);
    }

    assert.equal(pageErrors.length, 0, `Unexpected runtime errors: ${pageErrors.join(" | ")}`);
  } finally {
    try { ws.close(); } catch {}
    if (chrome.exitCode === null) {
      const exited = new Promise(resolve => {
        chrome.once("exit", resolve);
        setTimeout(resolve, 1500);
      });
      try { chrome.kill(); } catch {}
      await exited;
    }
    server.close();
    try {
      rmSync(profileDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 120 });
    } catch {}
  }
});
