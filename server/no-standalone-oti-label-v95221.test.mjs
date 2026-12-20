import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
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

test("v9.52.21 static contracts: no visible standalone Oti labels remain in UI source", () => {
  const indexHtml = read("index.html");
  assert.match(indexHtml, /const VERSION="9\.(?:52\.(?:2[1-9]|[3-9]\d)|5[3-9]\.\d+|[6-9]\d\.\d+)";/);
  assert.match(indexHtml, /\{v:"9\.52\.21",date:"2026-12-20",items:\[/);

  for (const asset of [
    "spectrum/studio-craft.css",
    "spectrum/studio-eight.css",
    "spectrum/oti.css",
    "spectrum/serene-studio.css",
    "spectrum/oti-workspace.css",
    "spectrum/dot-spatial.js",
    "spectrum/dot-call.js",
    "spectrum/right-web-panel.js",
    "spectrum/dot.js",
    "spectrum/studio-eight.js",
    "spectrum/seven-workspace.js",
    "spectrum/seven-tools.js",
    "spectrum/seven-pages.js"
  ]) {
    const escaped = asset.replace(/\./g, "\\.");
    assert.match(
      indexHtml,
      new RegExp(escaped + "\\?v=9\\.(?:52\\.(?:2[1-9]|[3-9]\\d)|5[3-9]\\.\\d+|[6-9]\\d\\.\\d+)"),
      `Expected ?v>=9.52.21 on ${asset}`
    );
  }

  // Strictly forbid bare >Oti< text nodes in non-hidden UI source files
  for (const file of [
    "spectrum/seven-tools.js",
    "spectrum/right-web-panel.js",
    "spectrum/dot-call.js",
    "spectrum/dot-spatial.js",
    "spectrum/seven-pages.js",
    "spectrum/seven-workspace.js",
    "spectrum/studio-eight.js"
  ]) {
    const src = read(file);
    assert.doesNotMatch(src, />\s*Oti\s*</, `${file} must not contain bare visible >Oti< text`);
    assert.doesNotMatch(src, /<strong>\s*Oti\s*<\/strong>/, `${file} must not render standalone <strong>Oti</strong>`);
  }

  // DotButton and rail button in dot.js must not show bare "Oti"; only .gm-dot-sr h2 stays for a11y
  const dotJs = read("spectrum/dot.js");
  assert.doesNotMatch(dotJs, /\$\{!compact\s*&&\s*"Oti"\}/, "DotButton must not render standalone Oti text");
  assert.doesNotMatch(dotJs, /\/>\s*Oti\s*<\/button>/, "Oti rail top button must not render bare Oti");
  assert.match(dotJs, /<h2 class="gm-dot-sr">Oti<\/h2>/, "Accessible gm-dot-sr heading should be preserved");

  // index.html mobile pill uses Sohbet; only .sr-only label stays for a11y
  assert.match(indexHtml, /cp\?"Sohbet":view==="magaza"/, "Mobile brand pill must say Sohbet instead of Oti");
  assert.doesNotMatch(indexHtml, /cp\?"Oti":view==="magaza"/, "Mobile brand pill must not say Oti");
  const indexBareOtiMatches = [...indexHtml.matchAll(/<[^>]+>\s*Oti\s*<\/[^>]+>/g)].map((m) => m[0]);
  for (const match of indexBareOtiMatches) {
    assert.ok(match.includes("sr-only"), `Unexpected visible standalone Oti tag in index.html: ${match}`);
  }
  const dotBareOtiMatches = [...dotJs.matchAll(/<[^>]+>\s*Oti\s*<\/[^>]+>/g)].map((m) => m[0]);
  for (const match of dotBareOtiMatches) {
    assert.ok(match.includes("gm-dot-sr"), `Unexpected visible standalone Oti tag in dot.js: ${match}`);
  }
});

test("v9.52.21 Headless Chrome E2E: icon-only prompt call button and zero visible standalone Oti text", { skip: !qaChrome, timeout: 120000 }, async () => {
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
  const profileDir = mkdtempSync(join(tmpdir(), "gm-v95221-"));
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

  const findVisibleStandaloneOti = `(() => {
    const visibleText = (el) => {
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let out = "";
      let n;
      while ((n = w.nextNode())) {
        const p = n.parentElement;
        if (p && p.closest(".sr-only, .gm-dot-sr")) continue;
        out += n.nodeValue || "";
      }
      return out.trim();
    };
    const nodes = document.querySelectorAll("button, h1, h2, h3, h4, span, strong, b, a, label");
    const hits = [];
    for (const el of nodes) {
      if (el.closest(".sr-only, .gm-dot-sr")) continue;
      if (visibleText(el) !== "Oti") continue;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) continue;
      if (r.width <= 1 || r.height <= 1) continue;
      hits.push({ tag: el.tagName, cls: el.className, text: visibleText(el), w: Math.round(r.width), h: Math.round(r.height) });
    }
    return hits;
  })()`;

  try {
    await send("Page.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: baseUrl + "/#ana" });
    await waitFor('document.readyState === "complete" && !!document.querySelector(".gm-prompt-live-dot")', "home prompt call button");
    await wait(400);

    for (const mode of ["dark", "light"]) {
      const state = await evalJs(`(() => {
        document.documentElement.dataset.appearance = "${mode}";
        document.documentElement.dataset.theme = "${mode}";
        document.documentElement.dataset.spectrum = "${mode}";
        const btn = document.querySelector(".gm-prompt-live-dot");
        const r = btn.getBoundingClientRect();
        const cs = getComputedStyle(btn);
        return {
          text: btn.textContent.trim(),
          hasSvg: !!btn.querySelector("svg.gm-call-glyph-start"),
          w: Math.round(r.width),
          h: Math.round(r.height),
          color: cs.color,
          overflowX: document.documentElement.scrollWidth > window.innerWidth + 1
        };
      })()`);
      assert.equal(state.text, "", `Desktop .gm-prompt-live-dot must be icon-only in ${mode} mode, got '${state.text}'`);
      assert.equal(state.hasSvg, true, `Desktop .gm-prompt-live-dot must render handset SVG in ${mode} mode`);
      assert.ok(state.w >= 34 && state.w <= 40, `Expected circular width 34..40 in ${mode} mode, got ${state.w}`);
      assert.ok(state.h >= 34 && state.h <= 40, `Expected circular height 34..40 in ${mode} mode, got ${state.h}`);
      assert.equal(state.color, "rgb(255, 255, 255)", `Expected white icon color in ${mode} mode, got ${state.color}`);
      assert.equal(state.overflowX, false, `Desktop must not overflow horizontally in ${mode} mode`);
    }

    assert.deepEqual(await evalJs(findVisibleStandaloneOti), [], "Desktop home must have zero visible standalone 'Oti' elements");

    // Clicking icon-only button still opens Oti live stage
    await evalJs('document.querySelector(".gm-prompt-live-dot").click();');
    await waitFor('!!document.querySelector(".oti-conversation .gm-aurora-hero[data-call-stage]")', "Oti live stage after clicking call button");
    await wait(300);
    assert.deepEqual(await evalJs(findVisibleStandaloneOti), [], "Open Oti panel must have zero visible standalone 'Oti' elements");

    // Open Oti rail drawer and verify top button says Sohbet, not Oti
    const railToggle = await evalJs('!!document.querySelector(".oti-menu-toggle")');
    if (railToggle) {
      await evalJs('document.querySelector(".oti-menu-toggle").click();');
      await waitFor('!!document.querySelector(".oti-rail")', "Oti rail drawer");
      assert.deepEqual(await evalJs(findVisibleStandaloneOti), [], "Oti rail drawer must have zero visible standalone 'Oti' elements");
      await evalJs('document.querySelector(".oti-shade")?.click();');
    }

    // Close panel and check mobile viewport (390x844)
    await evalJs('document.querySelector(".oti-head-close")?.click();');
    await wait(250);
    await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await wait(400);
    const mobileState = await evalJs(`(() => {
      const btn = document.querySelector(".gm-prompt-live-dot");
      const r = btn?.getBoundingClientRect();
      return {
        exists: !!btn,
        text: btn?.textContent.trim() ?? null,
        hasSvg: !!btn?.querySelector("svg.gm-call-glyph-start"),
        w: r ? Math.round(r.width) : 0,
        h: r ? Math.round(r.height) : 0,
        overflowX: document.documentElement.scrollWidth > window.innerWidth + 1
      };
    })()`);
    assert.equal(mobileState.exists, true, "Mobile .gm-prompt-live-dot must stay visible");
    assert.equal(mobileState.text, "", "Mobile .gm-prompt-live-dot must be icon-only");
    assert.equal(mobileState.hasSvg, true, "Mobile .gm-prompt-live-dot must render handset SVG");
    assert.ok(mobileState.w >= 34 && mobileState.w <= 46, `Expected mobile circular width 34..46, got ${mobileState.w}`);
    assert.ok(mobileState.h >= 34 && mobileState.h <= 46, `Expected mobile circular height 34..46, got ${mobileState.h}`);
    assert.ok(Math.abs(mobileState.w - mobileState.h) <= 1, `Expected mobile button to stay circular, got ${mobileState.w}x${mobileState.h}`);
    assert.equal(mobileState.overflowX, false, "Mobile must not overflow horizontally");
    assert.deepEqual(await evalJs(findVisibleStandaloneOti), [], "Mobile home must have zero visible standalone 'Oti' elements");
  } finally {
    try { ws.close(); } catch {}
    try { chrome.kill("SIGTERM"); } catch {}
    await new Promise((r) => srv.close(r));
    try { rmSync(profileDir, { recursive: true, force: true }); } catch {}
  }
});
