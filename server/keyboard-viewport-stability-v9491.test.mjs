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
  "spectrum/seven-workspace.js",
  "spectrum/seven-pages.js",
  "spectrum/seven-catalog.js",
  "spectrum/dot.js",
  "spectrum/agent-phone-studio.js",
  "spectrum/mobile-workspace.css",
  "spectrum/serene-studio.css",
  "spectrum/antigravity-dna.css",
  "spectrum/seven-base.css",
  "catalog/prompt-composer.css",
];

function findChrome() {
  return process.env.GIT8_CHROMIUM || [
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/opt/google/chrome/chrome",
  ].find((p) => existsSync(p));
}

test("v9.49.1 statik sözleşme: tek viewport kontrolcüsü, hysteresis, universal kb-open kilidi, >=16px textarea ve K2b uyumu", () => {
  const idx = read("index.html");
  const wsJs = read("spectrum/seven-workspace.js");
  const pagesJs = read("spectrum/seven-pages.js");
  const catalogJs = read("spectrum/seven-catalog.js");
  const dotJs = read("spectrum/dot.js");
  const phoneJs = read("spectrum/agent-phone-studio.js");
  const mobileCss = read("spectrum/mobile-workspace.css");
  const sereneCss = read("spectrum/serene-studio.css");
  const dnaCss = read("spectrum/antigravity-dna.css");
  const baseCss = read("spectrum/seven-base.css");
  const promptCss = read("catalog/prompt-composer.css");

  assert.match(idx, /const VERSION="9\.(?:49\.[3-9]|49\.\d{2,}|[5-9]\d\.\d+)";/);
  assert.match(idx, /\{v:"9\.49\.3",date:"2026-12-20",items:\[/);
  for (const rel of MODIFIED_ASSETS) {
    const escaped = rel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(
      idx,
      new RegExp(`${escaped}\\?v=9\\.(?:49\\.[3-9]|49\\.\\d{2,}|[5-9]\\d\\.\\d+)`),
      `${rel} için ?v>=9.49.3 index.html içinde bulunmalı`
    );
  }

  // Single authoritative viewport/keyboard controller with rAF + hysteresis + no scrollIntoView
  assert.ok(wsJs.includes("window.GitmappViewportSync=schedule"));
  assert.ok(wsJs.includes("window.GitmappAutoSizeTextarea=function"));
  assert.ok(wsJs.includes("rawKb>=60") && wsJs.includes("rawKb>100"), "kb-open hysteresis eşiği olmalı");
  const vpStart = wsJs.indexOf("const revealInInnerScroll=");
  const vpEnd = wsJs.indexOf("window.GitmappAutoSizeTextarea=function");
  assert.ok(vpStart > 0 && vpEnd > vpStart, "viewport kontrolcüsü bloğu bulunmalı");
  assert.ok(!wsJs.slice(vpStart, vpEnd).includes("scrollIntoView"), "viewport kontrolcüsünde scrollIntoView olmamalı");
  assert.ok(pagesJs.includes("window.GitmappViewportSync?.()"), "seven-pages.js tek kontrolcüye delege etmeli");
  assert.doesNotMatch(
    pagesJs,
    /requestAnimationFrame\(\(\)=>ae\.scrollIntoView/,
    "seven-pages.js içinde scrollIntoView viewport döngüsü kalmamalı"
  );

  // Zero-thrash textarea autosizing via React.useLayoutEffect (never bare useLayoutEffect)
  for (const [name, src] of [
    ["seven-pages.js", pagesJs],
    ["seven-catalog.js", catalogJs],
    ["dot.js", dotJs],
    ["agent-phone-studio.js", phoneJs],
  ]) {
    assert.ok(src.includes("window.GitmappAutoSizeTextarea"), `${name} paylaşılan autosize yardımcısını kullanmalı`);
    assert.ok(src.includes("React.useLayoutEffect"), `${name} React.useLayoutEffect kullanmalı`);
    assert.doesNotMatch(src, /(?<![.\w$])useLayoutEffect\s*\(/, `${name} tanımlanmamış çıplak useLayoutEffect çağırmamalı`);
  }

  // HomePage debounced draft save + memoized heavy sections
  assert.ok(pagesJs.includes("draftSaveTimer") && pagesJs.includes("flushDraft"), "HomePage taslak kaydı debounce edilmeli");
  assert.ok(pagesJs.includes("HomeGallerySlot") && pagesJs.includes("moreToolsOpen"), "HomePage ağır alt bölümleri memoize/lazy edilmeli");

  // Universal html.kb-open viewport lock must sit OUTSIDE @media(max-width:820px) so iPad landscape (>820px) is locked
  const mediaIdx = mobileCss.indexOf("@media(max-width:820px)");
  const lockIdx = mobileCss.indexOf("html.kb-open .app.work-shell{");
  assert.ok(lockIdx > 0 && lockIdx < mediaIdx, "html.kb-open .app.work-shell kilidi 820px medya sorgusunun dışında olmalı");
  assert.match(mobileCss, /html\.kb-open\s+\.app\.work-shell\s*>\s*\.side\.cc-side/);

  // Fixed serene-studio.css selector and removed double keyboard padding
  assert.doesNotMatch(sereneCss, /html\[data-kb-open="true"\]\s+:root\[data-spectrum\]/, "geçersiz CSS seçicisi kaldırılmalı");
  assert.doesNotMatch(sereneCss, /padding-bottom:\s*calc\(var\(--kb-offset/, "çift klavye alt boşluğu kaldırılmalı");
  assert.match(sereneCss, /scroll-padding-bottom:\s*24px/);
  assert.match(sereneCss, /@media\s*\(pointer:\s*coarse\)[\s\S]*?font-size:\s*max\(16px,\s*1rem\)/);

  // >=16px textarea font size to prevent iOS focus auto-zoom
  assert.doesNotMatch(dnaCss, /font-size:\s*15\.5px\s*!important/);

  // Non-layout-shifting floating autocomplete chip
  assert.match(promptCss, /\.prompt-editor\s*>\s*\.ghw\s*\{[^}]*position\s*:\s*relative/);
  assert.match(promptCss, /\.prompt-editor\s+\.gh-completion\s*\{[^}]*position\s*:\s*absolute/);
  assert.match(baseCss, /\.ghw\s*\{[^}]*position\s*:\s*relative/);
  assert.match(baseCss, /\.gh-completion\s*\{[^}]*position\s*:\s*absolute/);

  // K2b compliance: no left/inline-start border >= 2px in modified CSS
  for (const [label, src] of [
    ["mobile-workspace.css", mobileCss],
    ["serene-studio.css", sereneCss],
    ["antigravity-dna.css", dnaCss],
    ["seven-base.css", baseCss],
    ["prompt-composer.css", promptCss],
  ]) {
    assert.doesNotMatch(
      src,
      /border-(?:left|inline-start)(?:-width)?\s*:\s*[2-9](?:\.\d+)?px/i,
      `${label} içinde K2b >= 2px sol çizgi olmamalı`
    );
  }
});

const chrome = findChrome();
test("v9.49.1 Chrome E2E: iPad yatay/dikey, iPhone ve masaüstünde klavye açıkken sol bar sabit, flapsız ve textarea 16px+", { skip: !chrome, timeout: 150000 }, async (t) => {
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

  const profile = mkdtempSync(join(tmpdir(), "gm-v9491-chrome-"));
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
  // Mock visualViewport so we can faithfully simulate iPadOS keyboard shrink + offsetTop panning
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

  const testScenario = async (vp, route, selector, kbShrink, checkSidebar) => {
    await send("Emulation.setDeviceMetricsOverride", {
      width: vp.w,
      height: vp.h,
      deviceScaleFactor: 2,
      mobile: vp.mobile,
    });
    await send("Emulation.setTouchEmulationEnabled", vp.touch ? { enabled: true, maxTouchPoints: 5 } : { enabled: false });
    await send("Page.navigate", { url: `${baseUrl}/#${route}` });
    await until(`typeof window.GitmappViewportSync === "function" && document.querySelector(${JSON.stringify(selector)})`, `${vp.name} ${route}`);
    await wait(250);

    const res = await js(`(async () => {
      const waitFrame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const setVal = (el, v) => {
        const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
        setter.call(el, v);
        el.dispatchEvent(new Event("input", { bubbles: true }));
      };

      window.visualViewport.__reset();
      await waitFrame();

      const ta = document.querySelector(${JSON.stringify(selector)});
      if (!ta) return { ok: false, reason: "missing-textarea" };
      ta.focus();

      const kbHeight = Math.max(260, window.innerHeight - ${kbShrink});
      const shifts = [0, 40, 120, 60, 0, 90, 120, 0];
      const text = "Gffdenemjdjj klavye testi";
      const samples = [];

      const composer = ta.closest(".home-reference-composer, form.gbox, .gm-dot-composer, .cp-box") || ta;
      const baseComposerH = Math.round(composer.getBoundingClientRect().height);

      for (let i = 0; i < text.length; i++) {
        const offsetTop = shifts[i % shifts.length];
        window.visualViewport.__set({ width: window.innerWidth, height: kbHeight, offsetTop, scale: 1 });
        setVal(ta, text.slice(0, i + 1));
        await waitFrame();

        const side = document.querySelector("#workspace-navigation, .app.work-shell > .side.cc-side");
        const sideRect = side ? side.getBoundingClientRect() : null;
        const sideVisible = !!(sideRect && sideRect.width > 0 && sideRect.height > 0);
        const taRect = ta.getBoundingClientRect();
        const compH = Math.round(composer.getBoundingClientRect().height);
        const gh = document.querySelector(".gh-completion");
        const ghPos = gh ? getComputedStyle(gh).position : null;

        samples.push({
          i,
          offsetTop,
          scrollY: window.scrollY,
          kbClass: document.documentElement.classList.contains("kb-open"),
          kbData: document.documentElement.dataset.kbOpen,
          sideVisible,
          sideTop: sideRect ? Math.round(sideRect.top) : null,
          taBottom: Math.round(taRect.bottom),
          vvBottom: Math.round(offsetTop + kbHeight),
          fontSize: parseFloat(getComputedStyle(ta).fontSize),
          compDelta: Math.abs(compH - baseComposerH),
          ghPos,
        });
      }

      // Close keyboard and confirm clean reset
      window.visualViewport.__reset();
      ta.blur();
      await waitFrame();
      const closedState = {
        kbClass: document.documentElement.classList.contains("kb-open"),
        kbData: document.documentElement.dataset.kbOpen,
        scrollY: window.scrollY,
      };

      return { ok: true, samples, closedState, innerH: window.innerHeight, kbHeight };
    })()`);

    assert.equal(res.ok, true, `${vp.name} ${route}: ${res.reason}`);
    const label = `${vp.name} #${route}`;
    for (const s of res.samples) {
      assert.equal(s.scrollY, 0, `${label} tuş ${s.i}: window.scrollY 0 kalmalı (bulunan ${s.scrollY})`);
      assert.equal(s.kbClass, true, `${label} tuş ${s.i}: html.kb-open true kalmalı (offsetTop=${s.offsetTop})`);
      assert.equal(s.kbData, "true", `${label} tuş ${s.i}: data-kb-open='true' kalmalı (offsetTop=${s.offsetTop})`);
      if (checkSidebar && s.sideVisible) {
        assert.ok(
          Math.abs(s.sideTop - s.offsetTop) <= 2,
          `${label} tuş ${s.i}: sol menü top=${s.sideTop}, vv.offsetTop=${s.offsetTop} ile sabitlenmeli`
        );
      }
      assert.ok(
        s.taBottom <= s.vvBottom + 2,
        `${label} tuş ${s.i}: textarea altı (${s.taBottom}) görünür alan (${s.vvBottom}) içinde kalmalı`
      );
      assert.ok(s.fontSize >= 16, `${label} tuş ${s.i}: textarea fontSize >= 16px olmalı (bulunan ${s.fontSize})`);
      assert.ok(
        s.compDelta <= 4,
        `${label} tuş ${s.i}: tek satır yazımda composer yüksekliği sarsılmamalı (fark=${s.compDelta}px)`
      );
      if (s.ghPos) {
        assert.equal(s.ghPos, "absolute", `${label} tuş ${s.i}: .gh-completion akış dışı (absolute) olmalı`);
      }
    }
    assert.equal(res.closedState.kbClass, false, `${label}: klavye kapanınca html.kb-open false olmalı`);
    assert.equal(res.closedState.kbData, "false", `${label}: klavye kapanınca data-kb-open='false' olmalı`);
    assert.equal(res.closedState.scrollY, 0, `${label}: klavye kapanınca scrollY 0 olmalı`);
  };

  // 1) iPad Landscape (exact IMG_1983 reproduction) — Home
  await testScenario({ name: "iPad Yatay", w: 1180, h: 820, mobile: true, touch: true }, "ana", ".home-reference-composer textarea", 350, true);
  // 2) iPad Landscape — Studio
  await testScenario({ name: "iPad Yatay", w: 1180, h: 820, mobile: true, touch: true }, "studio", "textarea.gta", 350, true);
  // 3) iPad Portrait — Home
  await testScenario({ name: "iPad Dikey", w: 820, h: 1180, mobile: true, touch: true }, "ana", ".home-reference-composer textarea", 360, true);
  // 4) iPhone — Home
  await testScenario({ name: "iPhone", w: 390, h: 844, mobile: true, touch: true }, "ana", ".home-reference-composer textarea", 340, false);
  // 5) Desktop — Home (simulated short viewport / resize while typing)
  await testScenario({ name: "Masaüstü", w: 1440, h: 900, mobile: false, touch: false }, "ana", ".home-reference-composer textarea", 320, true);

  // 6) Oti chat overlay on iPad Landscape
  await send("Emulation.setDeviceMetricsOverride", { width: 1180, height: 820, deviceScaleFactor: 2, mobile: true });
  await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await send("Page.navigate", { url: `${baseUrl}/#ana` });
  await until(`document.querySelector(".gm-dot-trigger") || document.querySelector("[data-oti-chat]")`, "Oti trigger");
  await js(`(() => { const b = document.querySelector(".gm-dot-trigger"); if (b) b.click(); else dispatchEvent(new CustomEvent("gm:dot-open")); })()`);
  await until(`document.querySelector("[data-oti-chat] textarea")`, "Oti composer", 8000);
  await wait(200);
  const otiRes = await js(`(async () => {
    const waitFrame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const ta = document.querySelector("[data-oti-chat] textarea");
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
    ta.focus();
    const kbHeight = 470;
    const shifts = [0, 80, 120, 0];
    const samples = [];
    for (let i = 0; i < 12; i++) {
      const ot = shifts[i % shifts.length];
      window.visualViewport.__set({ width: 1180, height: kbHeight, offsetTop: ot, scale: 1 });
      setter.call(ta, "Oti test " + i);
      ta.dispatchEvent(new Event("input", { bubbles: true }));
      await waitFrame();
      const taRect = ta.getBoundingClientRect();
      samples.push({
        i,
        ot,
        scrollY: window.scrollY,
        kbClass: document.documentElement.classList.contains("kb-open"),
        taBottom: Math.round(taRect.bottom),
        vvBottom: ot + kbHeight,
        fontSize: parseFloat(getComputedStyle(ta).fontSize),
      });
    }
    return samples;
  })()`);
  for (const s of otiRes) {
    assert.equal(s.scrollY, 0, `Oti tuş ${s.i}: scrollY 0 kalmalı`);
    assert.equal(s.kbClass, true, `Oti tuş ${s.i}: kb-open true kalmalı`);
    assert.ok(s.taBottom <= s.vvBottom + 2, `Oti tuş ${s.i}: textarea görünür alanda kalmalı (${s.taBottom} <= ${s.vvBottom})`);
    assert.ok(s.fontSize >= 16, `Oti tuş ${s.i}: fontSize >= 16px olmalı (${s.fontSize})`);
  }

  assert.equal(pageErrors.length, 0, "Sayfa çalışma zamanı hatası olmamalı: " + pageErrors.join("; "));
});
