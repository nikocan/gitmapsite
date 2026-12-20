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

const MODIFIED_ASSETS = [
  "spectrum/mobile-workspace.css",
  "spectrum/gemini-purity.css",
  "spectrum/serene-studio.css",
  "spectrum/seven-workspace.js",
];

function findChrome() {
  return process.env.GIT8_CHROMIUM || [
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/opt/google/chrome/chrome",
  ].find((p) => existsSync(p));
}

test("v9.50.2 statik sözleşme: sürüm, önbellek kırma, kb-open fixed !important, dengeli prompt boşluğu ve K2b uyumu", () => {
  const idx = read("index.html");
  const mobileCss = read("spectrum/mobile-workspace.css");
  const purityCss = read("spectrum/gemini-purity.css");
  const sereneCss = read("spectrum/serene-studio.css");
  const wsJs = read("spectrum/seven-workspace.js");

  assert.match(idx, /const VERSION="9\.(?:50\.(?:[8-9]|\d{2,})|5[1-9]\.\d+|[6-9]\d\.\d+)";/);
  assert.match(idx, /\{v:"9\.50\.8",date:"2026-12-20",items:\[/);
  for (const rel of MODIFIED_ASSETS) {
    const escaped = rel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(
      idx,
      new RegExp(`${escaped}\\?v=9\\.(?:50\\.(?:[8-9]|\\d{2,})|5[1-9]\\.\\d+|[6-9]\\d\\.\\d+)`),
      `${rel} için ?v>=9.50.8 index.html içinde bulunmalı`
    );
  }

  // mobile-workspace.css universal lock outside @media(max-width:820px) with !important
  const mediaIdx = mobileCss.indexOf("@media(max-width:820px)");
  const lockIdx = mobileCss.indexOf("html.kb-open .app.work-shell{");
  assert.ok(lockIdx > 0 && lockIdx < mediaIdx, "html.kb-open .app.work-shell kilidi 820px medya sorgusunun dışında olmalı");
  assert.match(mobileCss.slice(lockIdx, mediaIdx), /position\s*:\s*fixed\s*!important/);
  assert.match(mobileCss, /html\.kb-open\s*,\s*html\.kb-open\s+body\s*,\s*html\.kb-open\s+#root/);

  // Cramped 2px 4px removed from gemini-purity.css
  assert.doesNotMatch(
    purityCss,
    /\.gin\.prompt-editor,\s*\.ka-prompt\s*>\s*\.prompt-editor\)\s*\{[^}]*padding\s*:\s*2px\s+4px\s*!important/
  );
  assert.match(
    purityCss,
    /\.gin\.prompt-editor,\s*\.ka-prompt\s*>\s*\.prompt-editor\)\s*\{[^}]*padding\s*:\s*14px\s+16px\s+12px\s*!important/
  );

  // serene-studio.css spacing & kb-open reinforcement
  assert.match(sereneCss, /padding:\s*14px\s+16px\s+12px\s*!important;/);
  assert.match(sereneCss, /row-gap:\s*10px\s*!important;/);
  assert.match(sereneCss, /:root\[data-spectrum\]\.kb-open\s+#root\s+\.app\.work-shell[\s\S]*?position:\s*fixed\s*!important;/);
  assert.match(sereneCss, /data-screen="studio"\]\s+\.studio-room-start/);
  assert.match(sereneCss, /data-screen="chat"\]\s+\.cp:has\(\.cp-hello\)/);

  // seven-workspace.js clamping & multi-step shrink re-reveal
  assert.ok(wsJs.includes("Math.min(rawVt,Math.max(0,ih-vh))"), "offsetTop üst sınırı kırpılmalı");
  assert.ok(wsJs.includes("vvhShrank"), "çok adımlı klavye küçülmesinde alan yeniden görünür yapılmalı");
  assert.ok(wsJs.includes('addEventListener("scroll"'), "pencere kaydırma koruması bulunmalı");

  // K2b compliance: no left/inline-start border >= 2px in modified CSS
  for (const [label, src] of [
    ["mobile-workspace.css", mobileCss],
    ["gemini-purity.css", purityCss],
    ["serene-studio.css", sereneCss],
  ]) {
    assert.doesNotMatch(
      src,
      /border-(?:left|inline-start)(?:-width)?\s*:\s*[2-9](?:\.\d+)?px/i,
      `${label} içinde K2b >= 2px sol çizgi olmamalı`
    );
  }
});

const chrome = findChrome();
test("v9.50.2 Chrome E2E: prompt iç boşlukları ferah ve klavye açıkken aşırı offsetTop kaymasında prompt görünür kalır", { skip: !chrome, timeout: 150000 }, async (t) => {
  const pageHtml = read("index.html");
  const version = pageHtml.match(/const VERSION="([^"]+)"/)[1];
  const baseFixture = read("tools/acceptance/v6280-fixture.js").replace("6.28.0", version);
  const qaExt = `
  (function(){
    sessionStorage.setItem("gmWelcomeGuest", "1");
    localStorage.setItem("gms_studioPrefs", JSON.stringify({ mode: "hizli", autoMode: false, kind: "site" }));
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

  const profile = mkdtempSync(join(tmpdir(), "gm-v9502-chrome-"));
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
          __set(patch) {
            Object.assign(state, patch);
            emit("resize");
            emit("scroll");
          },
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

  let booted = false;
  const navigateRoute = async (vp, route, readySelector) => {
    await send("Emulation.setDeviceMetricsOverride", {
      width: vp.w,
      height: vp.h,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
    if (!booted) {
      await send("Page.navigate", { url: `${baseUrl}/#ana` });
      await until(`typeof window.GitmappViewportSync === "function" && document.querySelector(".home-reference-composer")`, `${vp.name} ilk yükleme`);
      booted = true;
    } else if (route === "ana") {
      await send("Page.navigate", { url: `${baseUrl}/#ana` });
      await until(`typeof window.GitmappViewportSync === "function" && document.querySelector(".home-reference-composer")`, `${vp.name} #ana`);
    }
    if (route !== "ana") {
      await js(`location.hash = ${JSON.stringify("#" + route)}`);
    }
    await until(`typeof window.GitmappViewportSync === "function" && document.querySelector(${JSON.stringify(readySelector)})`, `${vp.name} #${route}`);
    await wait(250);
  };

  // 1) Spacing assertions across iPad Landscape (1180x820) and iPhone (390x844) for #studio and #ana
  const spacingCases = [
    {
      vp: { name: "iPad Yatay", w: 1180, h: 820 },
      route: "studio",
      padSel: ".studio-room-start .gin.prompt-editor",
      formSel: ".studio-room-start form.gbox.prompt-shell",
      taSel: ".studio-room-start textarea.gta",
      endBtnSel: ".studio-room-start .gm-prompt-live-dot, .studio-room-start .gsend",
      expectRowGap: true,
    },
    {
      vp: { name: "iPad Yatay", w: 1180, h: 820 },
      route: "ana",
      padSel: ".home-reference-composer",
      formSel: ".home-reference-composer",
      taSel: ".home-reference-composer textarea",
      endBtnSel: ".home-reference-composer .gm-prompt-live-dot, .home-reference-composer .home-reference-send",
      expectRowGap: false,
    },
    {
      vp: { name: "iPhone", w: 390, h: 844 },
      route: "studio",
      padSel: ".studio-room-start .gin.prompt-editor",
      formSel: ".studio-room-start form.gbox.prompt-shell",
      taSel: ".studio-room-start textarea.gta",
      endBtnSel: ".studio-room-start .gm-prompt-live-dot, .studio-room-start .gsend",
      expectRowGap: true,
    },
    {
      vp: { name: "iPhone", w: 390, h: 844 },
      route: "ana",
      padSel: ".home-reference-composer",
      formSel: ".home-reference-composer",
      taSel: ".home-reference-composer textarea",
      endBtnSel: ".home-reference-composer .gm-prompt-live-dot, .home-reference-composer .home-reference-send",
      expectRowGap: false,
    },
  ];

  for (const c of spacingCases) {
    await navigateRoute(c.vp, c.route, c.taSel);
    const m = await js(`(() => {
      const padEl = document.querySelector(${JSON.stringify(c.padSel)});
      const formEl = document.querySelector(${JSON.stringify(c.formSel)});
      const taEl = document.querySelector(${JSON.stringify(c.taSel)});
      const btns = [...document.querySelectorAll(${JSON.stringify(c.endBtnSel)})].filter(el => el.getBoundingClientRect().width > 0);
      const endBtn = btns.sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right)[0];
      if (!padEl || !formEl || !taEl || !endBtn) return { ok: false, reason: "missing-elements" };
      const cs = getComputedStyle(padEl);
      const fr = formEl.getBoundingClientRect();
      const tr = taEl.getBoundingClientRect();
      const br = endBtn.getBoundingClientRect();
      return {
        ok: true,
        padTop: parseFloat(cs.paddingTop),
        padRight: parseFloat(cs.paddingRight),
        padBottom: parseFloat(cs.paddingBottom),
        padLeft: parseFloat(cs.paddingLeft),
        rowGap: parseFloat(cs.rowGap) || 0,
        topClear: tr.top - fr.top,
        leftClear: tr.left - fr.left,
        rightClear: fr.right - br.right,
        bottomClear: fr.bottom - br.bottom,
        overflowX: formEl.scrollWidth - formEl.clientWidth,
        fontSize: parseFloat(getComputedStyle(taEl).fontSize),
      };
    })()`);
    const lbl = `${c.vp.name} #${c.route} boşluk`;
    assert.equal(m.ok, true, `${lbl}: ${m.reason}`);
    assert.ok(m.padTop >= 12, `${lbl}: paddingTop >= 12px (bulunan ${m.padTop})`);
    assert.ok(m.padLeft >= 12, `${lbl}: paddingLeft >= 12px (bulunan ${m.padLeft})`);
    assert.ok(m.padRight >= 12, `${lbl}: paddingRight >= 12px (bulunan ${m.padRight})`);
    assert.ok(m.padBottom >= 10, `${lbl}: paddingBottom >= 10px (bulunan ${m.padBottom})`);
    if (c.expectRowGap) {
      assert.ok(m.rowGap >= 8, `${lbl}: rowGap >= 8px (bulunan ${m.rowGap})`);
    }
    assert.ok(m.topClear >= 12, `${lbl}: textarea üst boşluk >= 12px (bulunan ${m.topClear.toFixed(1)})`);
    assert.ok(m.leftClear >= 14, `${lbl}: textarea sol boşluk >= 14px (bulunan ${m.leftClear.toFixed(1)})`);
    assert.ok(m.rightClear >= 12, `${lbl}: sağ düğme boşluk >= 12px (bulunan ${m.rightClear.toFixed(1)})`);
    assert.ok(m.bottomClear >= 8, `${lbl}: alt düğme boşluk >= 8px (bulunan ${m.bottomClear.toFixed(1)})`);
    assert.ok(m.overflowX <= 1, `${lbl}: yatay taşma yok (fark=${m.overflowX})`);
    assert.ok(m.fontSize >= 16, `${lbl}: textarea fontSize >= 16px (bulunan ${m.fontSize})`);
  }

  // 2) Keyboard visibility & non-clipping assertions (IMG_2003 reproduction)
  const kbCases = [
    {
      vp: { name: "iPad Yatay", w: 1180, h: 820 },
      route: "studio",
      taSel: ".studio-room-start textarea.gta",
      formSel: ".studio-room-start form.gbox.prompt-shell",
      steps: [
        { height: 650, offsetTop: 0, ch: "W" },
        { height: 420, offsetTop: 400, ch: "We" },
        { height: 420, offsetTop: 400, ch: "Web" },
        { height: 360, offsetTop: 460, ch: "Web " },
        { height: 360, offsetTop: 460, ch: "Web s" },
        { height: 420, offsetTop: 400, ch: "Web si" },
        { height: 420, offsetTop: 0, ch: "Web sit" },
      ],
    },
    {
      vp: { name: "iPad Yatay", w: 1180, h: 820 },
      route: "ana",
      taSel: ".home-reference-composer textarea",
      formSel: ".home-reference-composer",
      steps: [
        { height: 650, offsetTop: 0, ch: "A" },
        { height: 420, offsetTop: 400, ch: "An" },
        { height: 360, offsetTop: 460, ch: "Ana" },
        { height: 420, offsetTop: 400, ch: "Ana s" },
      ],
    },
    {
      vp: { name: "iPhone", w: 390, h: 844 },
      route: "studio",
      taSel: ".studio-room-start textarea.gta",
      formSel: ".studio-room-start form.gbox.prompt-shell",
      steps: [
        { height: 660, offsetTop: 0, ch: "P" },
        { height: 430, offsetTop: 414, ch: "Pr" },
        { height: 380, offsetTop: 464, ch: "Pro" },
        { height: 430, offsetTop: 414, ch: "Prom" },
      ],
    },
  ];

  for (const kc of kbCases) {
    await navigateRoute(kc.vp, kc.route, kc.taSel);
    const res = await js(`(async () => {
      const waitFrame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const setVal = (el, v) => {
        const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
        setter.call(el, v);
        el.dispatchEvent(new Event("input", { bubbles: true }));
      };
      window.visualViewport.__reset();
      await waitFrame();
      const ta = document.querySelector(${JSON.stringify(kc.taSel)});
      const form = document.querySelector(${JSON.stringify(kc.formSel)});
      const app = document.querySelector(".app.work-shell");
      const rootEl = document.querySelector("#root");
      if (!ta || !form || !app || !rootEl) return { ok: false, reason: "missing-elements" };
      const baseCompH = Math.round(form.getBoundingClientRect().height);
      ta.focus();
      const steps = ${JSON.stringify(kc.steps)};
      const samples = [];
      for (const st of steps) {
        window.visualViewport.__set({ width: window.innerWidth, height: st.height, offsetTop: st.offsetTop, scale: 1 });
        setVal(ta, st.ch);
        await waitFrame();
        const appCs = getComputedStyle(app);
        const ar = app.getBoundingClientRect();
        const fr = form.getBoundingClientRect();
        const tr = ta.getBoundingClientRect();
        const rr = rootEl.getBoundingClientRect();
        const cx = Math.min(window.innerWidth - 2, Math.max(2, tr.left + tr.width / 2));
        const cy = Math.min(window.innerHeight - 2, Math.max(2, tr.top + tr.height / 2));
        const hit = document.elementFromPoint(cx, cy);
        const hitInsideComposer = !!(hit && (hit === ta || form.contains(hit)));
        samples.push({
          ch: st.ch,
          kbHeight: st.height,
          offsetTop: st.offsetTop,
          appPos: appCs.position,
          appTop: Math.round(ar.top),
          appHeight: Math.round(ar.height),
          rootBottom: Math.round(rr.bottom),
          formTop: Math.round(fr.top),
          formBottom: Math.round(fr.bottom),
          taTop: Math.round(tr.top),
          taBottom: Math.round(tr.bottom),
          scrollY: window.scrollY,
          fontSize: parseFloat(getComputedStyle(ta).fontSize),
          compDelta: Math.abs(Math.round(fr.height) - baseCompH),
          hitInsideComposer,
        });
      }
      window.visualViewport.__reset();
      ta.blur();
      await waitFrame();
      return {
        ok: true,
        samples,
        closed: {
          kbClass: document.documentElement.classList.contains("kb-open"),
          kbData: document.documentElement.dataset.kbOpen,
          vvTop: getComputedStyle(document.documentElement).getPropertyValue("--vv-top").trim(),
          scrollY: window.scrollY,
          appPos: getComputedStyle(app).position,
        },
      };
    })()`);

    const lbl = `${kc.vp.name} #${kc.route} klavye`;
    assert.equal(res.ok, true, `${lbl}: ${res.reason}`);
    for (const s of res.samples) {
      assert.equal(s.appPos, "fixed", `${lbl} (${s.ch}, ot=${s.offsetTop}): .app.work-shell position:fixed olmalı`);
      assert.ok(Math.abs(s.appTop - s.offsetTop) <= 2, `${lbl} (${s.ch}): appTop=${s.appTop}, offsetTop=${s.offsetTop}`);
      assert.ok(Math.abs(s.appHeight - s.kbHeight) <= 2, `${lbl} (${s.ch}): appHeight=${s.appHeight}, kbHeight=${s.kbHeight}`);
      assert.ok(s.formTop >= s.offsetTop - 1, `${lbl} (${s.ch}): formTop (${s.formTop}) >= offsetTop (${s.offsetTop})`);
      assert.ok(s.formBottom <= s.offsetTop + s.kbHeight + 2, `${lbl} (${s.ch}): formBottom (${s.formBottom}) <= ${s.offsetTop + s.kbHeight}`);
      assert.ok(s.taTop >= s.offsetTop, `${lbl} (${s.ch}): taTop (${s.taTop}) >= offsetTop (${s.offsetTop})`);
      assert.ok(s.taBottom <= s.offsetTop + s.kbHeight + 2, `${lbl} (${s.ch}): taBottom (${s.taBottom}) <= ${s.offsetTop + s.kbHeight}`);
      assert.equal(s.hitInsideComposer, true, `${lbl} (${s.ch}, ot=${s.offsetTop}): textarea #root tarafından kırpılmamalı ve görünür olmalı`);
      assert.equal(s.scrollY, 0, `${lbl} (${s.ch}): window.scrollY 0 kalmalı`);
      assert.ok(s.fontSize >= 16, `${lbl} (${s.ch}): fontSize >= 16px olmalı (bulunan ${s.fontSize})`);
      assert.ok(s.compDelta <= 4, `${lbl} (${s.ch}): tek satır yazımda yükseklik sarsılmamalı (fark=${s.compDelta}px)`);
    }
    assert.equal(res.closed.kbClass, false, `${lbl}: kapanınca kb-open false olmalı`);
    assert.equal(res.closed.kbData, "false", `${lbl}: kapanınca data-kb-open='false' olmalı`);
    assert.equal(res.closed.vvTop, "0px", `${lbl}: kapanınca --vv-top 0px olmalı`);
    assert.equal(res.closed.scrollY, 0, `${lbl}: kapanınca scrollY 0 olmalı`);
  }

  assert.equal(pageErrors.length, 0, "Sayfa çalışma zamanı hatası olmamalı: " + pageErrors.join("; "));
});
