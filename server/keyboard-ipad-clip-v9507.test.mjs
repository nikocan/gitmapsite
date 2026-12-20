import { test } from "node:test";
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

test("v9.50.7 statik sözleşme: kb-open position:fixed !important, #root overflow:visible, scroll listener ve resizedKb algılama", () => {
  const idx = read("index.html");
  const mobileCss = read("spectrum/mobile-workspace.css");
  const sereneCss = read("spectrum/serene-studio.css");
  const wsJs = read("spectrum/seven-workspace.js");

  assert.match(idx, /const VERSION="9\.(?:50\.(?:1[3-9]|[2-9]\d)|5[1-9]\.\d+|[6-9]\d\.\d+)";/);
  assert.match(idx, /\{v:"9\.50\.13",date:"2026-12-20",items:\[/);
  for (const rel of [
    "spectrum/mobile-workspace.css",
    "spectrum/serene-studio.css",
    "spectrum/seven-workspace.js",
  ]) {
    const escaped = rel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(
      idx,
      new RegExp(`${escaped}\\?v=9\\.(?:50\\.(?:1[3-9]|[2-9]\\d)|5[1-9]\\.\\d+|[6-9]\\d\\.\\d+)`),
      `${rel} için ?v>=9.50.13 index.html içinde bulunmalı`
    );
  }

  assert.match(mobileCss, /html\.kb-open\s+#root[^{]*\{[^}]*overflow\s*:\s*visible\s*!important/);
  assert.match(mobileCss, /html\.kb-open\s+\.app\.work-shell\{[^}]*position\s*:\s*fixed\s*!important/);
  assert.match(mobileCss, /:root\[data-spectrum\]\.kb-open\s+#root\s+\.app\.work-shell[^{]*\{[^}]*position\s*:\s*fixed\s*!important/);
  assert.match(mobileCss, /:root\.kb-open\s+#root\s+\.app\.work-shell\[data-screen\]\s+\.main\s+\.ag-right-backdrop\.open/);

  assert.match(sereneCss, /:root\[data-spectrum\]\.kb-open\s+#root[^{]*\{[^}]*overflow\s*:\s*visible\s*!important/);
  assert.match(sereneCss, /:root\[data-spectrum\]\.kb-open\s+#root\s+\.app\.work-shell[^{]*\{[^}]*position\s*:\s*fixed\s*!important/);
  assert.match(sereneCss, /studio-room-start[\s\S]{0,180}justify-content\s*:\s*flex-start\s*!important/);

  assert.ok(wsJs.includes("const resizedKb="), "iPadOS PWA boyut değiştiren klavye için resizedKb olmalı");
  assert.ok(wsJs.includes("const resetWindowScroll="), "resetWindowScroll yardımcısı olmalı");
  assert.ok(wsJs.includes('addEventListener("scroll",schedule,{passive:true})'), "window scroll dinleyicisi olmalı");
  assert.ok(wsJs.includes("root.style.setProperty(\"--kb-h\""), "--kb-h korunmalı");
  assert.ok(wsJs.includes("rawKb>=60") && wsJs.includes("rawKb>100"), "rawKb hysteresis eşiği korunmalı");
});

const chrome = findChrome();
test("v9.50.7 Chrome E2E: iPad Yatay (1194x834) klavye açıkken #studio, #chat ve #ana görünür, kesilmez ve PWA resize algılanır", { skip: !chrome, timeout: 120000 }, async (t) => {
  const pageHtml = read("index.html");
  const version = pageHtml.match(/const VERSION="([^"]+)"/)[1];
  const baseFixture = read("tools/acceptance/v6280-fixture.js").replace("6.28.0", version);
  const qaExt = `
  (function(){
    sessionStorage.setItem("gmWelcomeGuest", "1");
    localStorage.setItem("gms_studioPrefs", JSON.stringify({ mode: "hizli", autoMode: false, kind: "app" }));
  })();`;
  const rootHTML = pageHtml.replace(/<link[^>]+fonts\.(googleapis|gstatic)[^>]+>/g, "");

  const server = http.createServer((req, res) => {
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
    const fp = resolve(ROOT, decodeURIComponent(u.pathname).replace(/^\/+/, ""));
    if (!fp.startsWith(ROOT) || !existsSync(fp)) {
      res.writeHead(404); res.end("Not found"); return;
    }
    res.writeHead(200, { "Content-Type": MIME[extname(fp)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(readFileSync(fp));
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const profile = mkdtempSync(join(tmpdir(), "gm-v9507-chrome-"));
  const proc = spawn(chrome, [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    "--no-first-run",
    "--no-default-browser-check",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    "about:blank",
  ], { stdio: ["ignore", "pipe", "pipe"] });

  let ws;
  t.after(async () => {
    try { ws?.close(); } catch {}
    try { proc.kill("SIGTERM"); } catch {}
    server.closeAllConnections?.();
    server.close();
    await Promise.race([once(proc, "exit"), wait(800)]);
    if (proc.exitCode === null) { try { proc.kill("SIGKILL"); } catch {} }
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch {}
  });

  let wsUrl = "";
  let stderrBuf = "";
  const deadline = Date.now() + 12000;
  proc.stderr.on("data", (d) => {
    stderrBuf += d.toString();
    const m = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
    if (m) wsUrl = m[1];
  });
  while (!wsUrl && Date.now() < deadline) await wait(50);
  assert.ok(wsUrl, "Headless Chrome DevTools başlatılamadı: " + stderrBuf);

  const targets = await (await fetch(wsUrl.replace(/^ws:/, "http:").replace(/\/devtools\/browser\/.*$/, "/json/list"))).json();
  const pageTarget = targets.find((x) => x.type === "page");
  ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

  let msgId = 0;
  const pending = new Map();
  const pageErrors = [];
  ws.onmessage = (ev) => {
    const data = JSON.parse(ev.data);
    if (data.id && pending.has(data.id)) {
      const { resolve: res, reject: rej } = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) rej(new Error(data.error.message));
      else res(data.result);
    } else if (data.method === "Runtime.exceptionThrown") {
      pageErrors.push(data.params?.exceptionDetails?.text || "Runtime exception");
    }
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const id = ++msgId;
    pending.set(id, { resolve: res, reject: rej });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const js = async (expression) => {
    const res = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.text + ": " + JSON.stringify(res.exceptionDetails.exception));
    return res.result?.value;
  };
  const until = async (expr, label = expr, timeout = 12000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      if (await js(`Boolean(${expr})`)) return;
      await wait(60);
    }
    throw new Error(`Zaman aşımı (${label})`);
  };

  await send("Runtime.enable");
  await send("Page.enable");
  await send("Page.addScriptToEvaluateOnNewDocument", {
    source: `
      (() => {
        const listeners = { resize: new Set(), scroll: new Set() };
        const state = { width: window.innerWidth, height: window.innerHeight, offsetTop: 0, offsetLeft: 0, scale: 1 };
        const emit = (type) => {
          const ev = new Event(type);
          for (const fn of [...listeners[type]]) { try { fn.call(mock, ev); } catch {} }
        };
        const mock = {
          get width() { return state.width; },
          get height() { return state.height; },
          get offsetTop() { return state.offsetTop; },
          get offsetLeft() { return state.offsetLeft; },
          get pageTop() { return state.offsetTop; },
          get pageLeft() { return state.offsetLeft; },
          get scale() { return state.scale; },
          addEventListener(type, fn) { if (listeners[type]) listeners[type].add(fn); },
          removeEventListener(type, fn) { if (listeners[type]) listeners[type].delete(fn); },
          dispatchEvent(ev) { emit(ev.type); return true; },
          __set(patch) { Object.assign(state, patch); emit("resize"); emit("scroll"); },
          __reset() {
            state.width = window.innerWidth;
            state.height = window.innerHeight;
            state.offsetTop = 0;
            state.offsetLeft = 0;
            state.scale = 1;
            emit("resize");
            emit("scroll");
          },
        };
        Object.defineProperty(window, "visualViewport", { configurable: true, get: () => mock });
      })();
    `,
  });

  const routes = [
    { hash: "ana", selector: ".home-reference-composer textarea" },
    { hash: "studio", selector: "textarea.gta" },
    { hash: "chat", selector: ".cp textarea" },
  ];

  await send("Emulation.setDeviceMetricsOverride", { width: 1194, height: 834, deviceScaleFactor: 2, mobile: true });
  await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await send("Page.navigate", { url: `${baseUrl}/#ana` });
  await until(`typeof window.GitmappViewportSync === "function" && document.querySelector(".home-reference-composer textarea")`, "initial #ana boot");
  await wait(250);

  for (const r of routes) {
    await send("Emulation.setDeviceMetricsOverride", { width: 1194, height: 834, deviceScaleFactor: 2, mobile: true });
    await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
    if (r.hash === "chat") {
      await js(`dispatchEvent(new CustomEvent("gm:cp-open"));`);
    } else {
      await js(`location.hash = ${JSON.stringify("#" + r.hash)};`);
    }
    await until(`document.querySelector(".app.work-shell")?.dataset?.screen === ${JSON.stringify(r.hash)} && document.querySelector(${JSON.stringify(r.selector)})`, `iPad #${r.hash}`);
    await wait(250);

    // 1) Exact IMG_2021.png scenario: vv.offsetTop (430) > vv.height (404)
    const clipped = await js(`(async () => {
      const waitFrame = () => new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
      window.visualViewport.__reset();
      await waitFrame();
      const ta = document.querySelector(${JSON.stringify(r.selector)});
      ta.focus();
      window.visualViewport.__set({ width: 1194, height: 404, offsetTop: 430, scale: 1 });
      await waitFrame();
      await waitFrame();

      const shell = document.querySelector(".app.work-shell");
      const rootEl = document.getElementById("root");
      const sideEl = document.elementFromPoint(120, 500);
      const centerEl = document.elementFromPoint(600, 780);
      const describe = (el) => el ? {
        tag: el.tagName,
        cls: typeof el.className === "string" ? el.className : "",
        inShell: !!(shell && shell.contains(el)),
        isVeil: !!(el.classList?.contains("oti-night-veil") || el.closest?.(".oti-night-veil")),
      } : null;

      const taRect = ta.getBoundingClientRect();
      return {
        kbOpen: document.documentElement.classList.contains("kb-open"),
        shellPos: getComputedStyle(shell).position,
        shellTop: Math.round(shell.getBoundingClientRect().top),
        shellHeight: Math.round(shell.getBoundingClientRect().height),
        rootOverflow: getComputedStyle(rootEl).overflow,
        sideHit: describe(sideEl),
        centerHit: describe(centerEl),
        taTop: Math.round(taRect.top),
        taBottom: Math.round(taRect.bottom),
      };
    })()`);

    assert.equal(clipped.kbOpen, true, `#${r.hash}: kb-open true olmalı`);
    assert.equal(clipped.shellPos, "fixed", `#${r.hash}: .app.work-shell position:fixed olmalı (bulunan ${clipped.shellPos})`);
    assert.notEqual(clipped.rootOverflow, "hidden", `#${r.hash}: #root overflow hidden olmamalı (bulunan ${clipped.rootOverflow})`);
    assert.equal(clipped.shellTop, 430, `#${r.hash}: .app.work-shell top vv.offsetTop (430) ile hizalanmalı (bulunan ${clipped.shellTop})`);
    assert.equal(clipped.shellHeight, 404, `#${r.hash}: .app.work-shell height vv.height (404) olmalı (bulunan ${clipped.shellHeight})`);

    assert.ok(clipped.sideHit?.inShell && !clipped.sideHit?.isVeil, `#${r.hash}: sol alan (120,500) .app.work-shell içinde olmalı: ${JSON.stringify(clipped.sideHit)}`);
    assert.ok(clipped.centerHit?.inShell && !clipped.centerHit?.isVeil, `#${r.hash}: orta/alt alan (600,780) .app.work-shell içinde olmalı: ${JSON.stringify(clipped.centerHit)}`);
    assert.ok(clipped.taTop >= 428 && clipped.taBottom <= 836, `#${r.hash}: textarea (${clipped.taTop}..${clipped.taBottom}) görünür alanda (430..834) kalmalı`);

    // 2) Resized-viewport iPadOS standalone PWA (innerHeight shrinks to 404 alongside vv.height === 404, rawKb === 0)
    await js(`document.activeElement?.blur?.(); window.visualViewport.__reset();`);
    await wait(120);
    await js(`document.querySelector(${JSON.stringify(r.selector)})?.focus?.();`);
    await wait(80);
    await send("Emulation.setDeviceMetricsOverride", { width: 1194, height: 404, deviceScaleFactor: 2, mobile: true });
    await js(`(async () => {
      const waitFrame = () => new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
      window.visualViewport.__set({ width: 1194, height: 404, offsetTop: 0, scale: 1 });
      await waitFrame();
      await waitFrame();
    })()`);
    const pwa = await js(`({
      rawKb: Math.max(0, window.innerHeight - window.visualViewport.height),
      kbOpen: document.documentElement.classList.contains("kb-open"),
      shellPos: getComputedStyle(document.querySelector(".app.work-shell")).position,
    })`);
    assert.equal(pwa.rawKb, 0, `#${r.hash} PWA senaryosu rawKb=0 olmalı`);
    assert.equal(pwa.kbOpen, true, `#${r.hash} PWA resize: innerHeight==vv.height iken de kb-open true olmalı`);
    assert.equal(pwa.shellPos, "fixed", `#${r.hash} PWA resize: .app.work-shell fixed kalmalı`);

    // 3) Clean recovery after dismiss
    await send("Emulation.setDeviceMetricsOverride", { width: 1194, height: 834, deviceScaleFactor: 2, mobile: true });
    const recovered = await js(`(async () => {
      const waitFrame = () => new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
      document.activeElement?.blur?.();
      window.visualViewport.__reset();
      await waitFrame();
      await waitFrame();
      return {
        kbOpen: document.documentElement.classList.contains("kb-open"),
        scrollY: window.scrollY,
        shellPos: getComputedStyle(document.querySelector(".app.work-shell")).position,
      };
    })()`);
    assert.equal(recovered.kbOpen, false, `#${r.hash} kapanış: kb-open false olmalı`);
    assert.equal(recovered.scrollY, 0, `#${r.hash} kapanış: scrollY 0 olmalı`);
    assert.equal(recovered.shellPos, "relative", `#${r.hash} kapanış: .app.work-shell position:relative olmalı`);
  }

  assert.equal(pageErrors.length, 0, "Sayfa çalışma zamanı hatası olmamalı: " + pageErrors.join("; "));
});
