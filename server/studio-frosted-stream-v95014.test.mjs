import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const read = (rel) => readFileSync(join(ROOT, rel), "utf8");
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
const SCRATCH_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/b0337317-dede-4cfc-86d1-56f9ccf5a995/scratch";

test("v9.50.14 statik sözleşme: sürüm, önbellek kırma, @property fade, K2b/K2c ve dot-guardian çift nokta düzeltmesi", () => {
  const indexHtml = read("index.html");
  const sereneCss = read("spectrum/serene-studio.css");
  const stageCss = read("spectrum/studio-stage.css");
  const studioJs = read("spectrum/seven-studio.js");
  const pagesJs = read("spectrum/seven-pages.js");
  const craftCss = read("spectrum/antigravity-craft.css");
  const rwpCss = read("spectrum/right-web-panel.css");
  const guardianJs = read("spectrum/dot-guardian.js");

  assert.match(indexHtml, /const VERSION="9\.(?:50\.(?:1[4-9]|[2-9]\d)|5[1-9]\.\d+|[6-9]\d\.\d+)";/);
  assert.match(indexHtml, /\{v:"9\.50\.14",date:"2026-12-20",items:\[/);
  for (const rel of [
    "spectrum/dot-guardian.js",
    "spectrum/studio-stage.css",
    "spectrum/antigravity-craft.css",
    "spectrum/right-web-panel.css",
    "spectrum/serene-studio.css",
    "spectrum/seven-studio.js",
    "spectrum/seven-pages.js"
  ]) {
    const escaped = rel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(
      indexHtml,
      new RegExp(`${escaped}\\?v=9\\.(?:50\\.(?:1[4-9]|[2-9]\\d)|5[1-9]\\.\\d+|[6-9]\\d\\.\\d+)`),
      `Cache bust eksik: ${rel}`
    );
  }

  // @property animatable fade tokens
  assert.match(sereneCss, /@property\s+--gm-fade-top\s*\{/);
  assert.match(sereneCss, /@property\s+--gm-fade-bottom\s*\{/);
  assert.match(sereneCss, /@keyframes\s+gm-stream-fade-top\s*\{/);
  assert.match(sereneCss, /@keyframes\s+gm-stream-fade-bottom\s*\{/);

  // studio-stage.css no longer blocks mask-image
  assert.doesNotMatch(stageCss, /:is\(\.ws-msgs,\.cp-msgs\)\[data-scrolled=true\]\s*\{[^}]*mask-image:\s*none/i);

  // JS measures floating chrome and data-more-bottom
  assert.ok(studioJs.includes("--studio-composer-h") && studioJs.includes("--studio-dock-h"));
  assert.ok(studioJs.includes("moreBottom"));
  assert.ok(pagesJs.includes("--cp-composer-h") && pagesJs.includes("moreBottom"));

  // Capture pill uses active project kind, duplicate 'dallar' removed, duplicate dock scroll chip scoped to focused mode
  assert.match(studioJs, /buildPrompt\(capList,\s*prefs\.kind\|\|"app"\)/);
  assert.doesNotMatch(studioJs, /"dallar"\]/);
  assert.match(studioJs, /chatAway&&focused&&html`<button type="button" class="gm-dock-chip"/);

  // K2b & K2c checks on changed CSS section
  assert.doesNotMatch(sereneCss, /border-(?:left|inline-start)(?:-width)?\s*:\s*(?:[2-9]|\d{2,})px/i);
  const v95014Slice = sereneCss.slice(sereneCss.indexOf("/* v9.50.14"));
  assert.doesNotMatch(v95014Slice, /border-(?:bottom|top|block-end|block-start)(?:-width)?\s*:\s*[2-9](?:\.\d+)?px/i);
  assert.doesNotMatch(v95014Slice, /outline\s*:\s*[1-9]\d*(?:\.\d+)?px\s+solid\s+(?!Highlight|CanvasText)/i);

  // Touch targets >=36px
  assert.match(craftCss, /\.ag-side-sec-add\s*\{[^}]*min-height:\s*36px;/);
  assert.match(craftCss, /\.ag-side-env-btn\s*\{[^}]*min-height:\s*36px;/);
  assert.match(rwpCss, /\.ag-rp-size-btn\s*\{[^}]*min-height:\s*36px;/);

  // dot-guardian.js double-dot normalization
  const sandbox = { window: {}, localStorage: { getItem: () => "on", setItem: () => {} } };
  sandbox.self = sandbox.window;
  vm.runInNewContext(guardianJs, sandbox);
  const decide = sandbox.window.GitmappDotGuardian?.decide || sandbox.GitmappDotGuardian?.decide;
  assert.equal(typeof decide, "function", "GitmappDotGuardian.decide bulunmalı");
  const res1 = decide({ status: "error", error: "Bağlantı kesildi." }, {}, { auto: true });
  assert.ok(!res1.note.includes(".."), `Çift nokta olmamalı: ${res1.note}`);
  const res2 = decide({ status: "error", error: "Yanıt kesildi..." }, {}, { auto: true });
  assert.ok(!res2.note.includes(".."), `Çift/üç nokta olmamalı: ${res2.note}`);
});

test("v9.50.14 Headless Chrome E2E: tam boy buzlu cam Stüdyo/Sohbet akışı, sıfır CLS ve dokunmatik hedefler", { skip: !qaChrome, timeout: 120000 }, async (t) => {
  const pageHtml = read("index.html");
  const version = pageHtml.match(/const VERSION="([^"]+)"/)[1];
  const baseFixture = read("tools/acceptance/v6280-fixture.js").replace("6.28.0", version);
  const qaExt = `
  (function(){
    sessionStorage.setItem("gmWelcomeGuest", "1");
    localStorage.setItem("gms_studioPrefs", JSON.stringify({ mode: "hizli", autoMode: false, kind: "site" }));
    localStorage.setItem("gm.dot.guardian", "off");
    localStorage.setItem("gmResearchCaptures", JSON.stringify([{id:"c1",url:"https://example.com",title:"Örnek Kaynak",kind:"web_page",createdAt:Date.now()}]));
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
    const fp = join(ROOT, decodeURIComponent(u.pathname));
    if (!fp.startsWith(ROOT) || !existsSync(fp)) {
      res.writeHead(404); res.end("Not found"); return;
    }
    res.writeHead(200, { "Content-Type": MIME[extname(fp)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(readFileSync(fp));
  });

  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const profileDir = mkdtempSync(join(tmpdir(), "gm-v95014-"));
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

  let ws;
  t.after(async () => {
    try { ws?.close(); } catch {}
    try { chrome.kill("SIGKILL"); } catch {}
    await new Promise((r) => { chrome.once("exit", r); setTimeout(r, 800); });
    try { server.close(); } catch {}
    try { rmSync(profileDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }); } catch {}
  });

  let wsUrl = "";
  let stderrBuf = "";
  const deadline = Date.now() + 12000;
  chrome.stderr.on("data", (d) => {
    stderrBuf += d.toString();
    const m = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
    if (m) wsUrl = m[1];
  });
  while (!wsUrl && Date.now() < deadline) await wait(50);
  assert.ok(wsUrl, "Headless Chrome başlatılamadı: " + stderrBuf);

  const targets = await (await fetch(wsUrl.replace(/^ws:/, "http:").replace(/\/devtools\/browser\/.*$/, "/json/list"))).json();
  ws = new WebSocket(targets.find((x) => x.type === "page").webSocketDebuggerUrl);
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
  const until = async (expr, label = expr, timeout = 10000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      if (await js(`Boolean(${expr})`)) return;
      await wait(60);
    }
    throw new Error(`Zaman aşımı (${label})${pageErrors.length ? " | Hatalar: " + pageErrors.join("; ") : ""}`);
  };
  const setAppearance = async (mode) => {
    await js(`(() => {
      const dark = ${JSON.stringify(mode)} === "dark";
      window.GitmappAppearance?.setPreference?.(dark ? "dark" : "light");
      document.documentElement.setAttribute("data-spectrum", dark ? "dark" : "light");
      document.documentElement.setAttribute("data-appearance", dark ? "dark" : "light");
      document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
      document.documentElement.classList.toggle("light", !dark);
    })()`);
    await wait(220);
  };
  const fillStudioStream = async () => {
    await js(`(() => {
      const msgs = document.querySelector('.ws-msgs');
      if (!msgs) return;
      msgs.querySelectorAll('.qa-filler').forEach(el => el.remove());
      const filler = Array.from({length: 8}, (_, k) =>
        '<article class="studio-user-message qa-filler"><span class="studio-user-label">Sen</span><div class="studio-message-text">Adım ' + (k+1) + ': Ekranları ve akışı planla, modern cam görünüm ekle.</div></article>' +
        '<article class="studio-response qa-filler"><div class="gm-plan-callout" role="note"><div class="gm-plan-callout-copy"><span class="gm-plan-callout-kicker">Yol Haritası Hazır</span><b>PLAN.md · Uygulama Planı #' + (k+1) + '</b><p>Adım adım uygulama mimarisi, ekran akışı ve teknik kararlar bu belgede toplandı. Açıp inceleyebilir veya doğrudan üretime geçebilirsin.</p></div><div class="gm-plan-callout-actions"><button class="gm-doc-link" type="button"><span>PLAN.md Belgesini Aç</span></button></div></div></article>'
      ).join('');
      msgs.insertAdjacentHTML('beforeend', filler);
      msgs.scrollTop = Math.round(msgs.scrollHeight * 0.35);
      msgs.dispatchEvent(new Event('scroll'));
    })()`);
    await wait(280);
  };

  const canSaveShots = existsSync(resolve(SCRATCH_DIR, ".."));
  if (canSaveShots) mkdirSync(SCRATCH_DIR, { recursive: true });

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 1180, height: 820, mobile: false, deviceScaleFactor: 1 });
  await send("Page.navigate", { url: `${baseUrl}/#ana` });
  await until("document.querySelector('#home-reference-title')");
  await js("document.querySelector('dialog.gm8-entry[open] .gm8-start')?.click()");
  await wait(250);
  await js("document.querySelector('.gm-top-tabs button[data-mode=\"studio\"]')?.click()");
  await until("document.querySelector('.studio-room-start textarea.gta')");
  await js(`(() => {
    const ta = document.querySelector('.studio-room-start textarea.gta');
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(ta, 'Modern cam görünümlü portföy sitesi yap');
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await wait(120);
  await js("document.querySelector('.studio-room-start .prompt-submit, .studio-room-start .gsend')?.click()");
  await until("document.querySelector('.ws-chat .ws-msgs')");
  await wait(350);

  const checkStudio = async (label, vp, mode, shotName) => {
    await send("Emulation.setDeviceMetricsOverride", { width: vp.w, height: vp.h, mobile: !!vp.mobile, deviceScaleFactor: vp.mobile ? 2 : 1 });
    await setAppearance(mode);
    await fillStudioStream();
    const metrics = await js(`(() => {
      const wb = document.querySelector('.main > .work-bar')?.getBoundingClientRect();
      const msgs = document.querySelector('.ws-msgs');
      const mb = msgs?.getBoundingClientRect();
      const mcs = msgs ? getComputedStyle(msgs) : null;
      const wsIn = document.querySelector('.ws-chat > .ws-in');
      const ib = wsIn?.getBoundingClientRect();
      const ics = wsIn ? getComputedStyle(wsIn) : null;
      const sd = document.querySelector('.ws-chat > .gm-scroll-down');
      const scs = sd ? getComputedStyle(sd) : null;
      const cap = document.querySelector('.gm-studio-cap-pill');
      const ccs = cap ? getComputedStyle(cap) : null;
      const capBtns = [...document.querySelectorAll('.gm-studio-cap-pill .chip')].map(b => Math.round(b.getBoundingClientRect().height));
      const dockScrollDup = document.querySelectorAll('.gm-studio-live-dock .gm-dock-chip[title*="Son yanıta"]').length;
      return {
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
        wbH: wb ? Math.round(wb.height) : 0,
        wbBottom: wb ? Math.round(wb.bottom) : 0,
        msgsTop: mb ? Math.round(mb.top) : -99,
        msgsBottom: mb ? Math.round(mb.bottom) : 0,
        msgsH: mb ? Math.round(mb.height) : 0,
        msgsPt: mcs ? parseFloat(mcs.paddingTop) : 0,
        msgsPb: mcs ? parseFloat(mcs.paddingBottom) : 0,
        msgsMask: mcs ? (mcs.maskImage || mcs.webkitMaskImage || 'none') : 'none',
        msgsScrolled: msgs?.dataset?.scrolled,
        msgsMoreBottom: msgs?.dataset?.moreBottom,
        wsInPos: ics?.position,
        wsInH: ib ? Math.round(ib.height) : 0,
        sdPos: scs?.position || null,
        capDisplay: ccs?.display || null,
        capMb: ccs ? parseFloat(ccs.marginBottom) : 0,
        capBtns,
        dockScrollDup
      };
    })()`);

    assert.ok(metrics.overflowX <= 1, `${label}: yatay taşma (${metrics.overflowX}px)`);
    assert.ok(metrics.msgsTop <= 1, `${label}: .ws-msgs üst çubuğun arkasına uzanmalı (top=${metrics.msgsTop})`);
    assert.ok(metrics.msgsBottom >= vp.h - 1, `${label}: .ws-msgs ekran altına uzanmalı (bottom=${metrics.msgsBottom}, vh=${vp.h})`);
    assert.equal(metrics.wsInPos, "absolute", `${label}: .ws-in yüzen absolute olmalı`);
    assert.ok(metrics.msgsPt >= metrics.wbH, `${label}: .ws-msgs padding-top (${metrics.msgsPt}) >= workBar.height (${metrics.wbH})`);
    assert.ok(metrics.msgsPb >= metrics.wsInH, `${label}: .ws-msgs padding-bottom (${metrics.msgsPb}) >= wsIn.height (${metrics.wsInH})`);
    assert.equal(metrics.msgsScrolled, "true", `${label}: data-scrolled true olmalı`);
    assert.equal(metrics.msgsMoreBottom, "true", `${label}: data-more-bottom true olmalı`);
    assert.notEqual(metrics.msgsMask, "none", `${label}: mask-image uygulanmalı (${metrics.msgsMask})`);
    if (metrics.sdPos) assert.equal(metrics.sdPos, "absolute", `${label}: .gm-scroll-down absolute olmalı`);
    assert.equal(metrics.dockScrollDup, 0, `${label}: odak dışı modda çift 'En sona git' düğmesi olmamalı`);
    if (metrics.capDisplay) {
      assert.equal(metrics.capDisplay, "flex", `${label}: .gm-studio-cap-pill display:flex olmalı`);
      assert.ok(metrics.capMb >= 6, `${label}: .gm-studio-cap-pill margin-bottom >= 6px (${metrics.capMb})`);
      for (const h of metrics.capBtns) assert.ok(h >= 36, `${label}: yakalanan kaynak düğmesi >=36px olmalı (${h})`);
    }

    // Zero CLS when jumping to bottom hides .gm-scroll-down
    const clsCheck = await js(`(async () => {
      const msgs = document.querySelector('.ws-msgs');
      const hBefore = Math.round(msgs.getBoundingClientRect().height);
      msgs.scrollTop = msgs.scrollHeight;
      msgs.dispatchEvent(new Event('scroll'));
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const hAfter = Math.round(msgs.getBoundingClientRect().height);
      return { hBefore, hAfter, moreBottomAtEnd: msgs.dataset.moreBottom };
    })()`);
    assert.equal(clsCheck.hBefore, clsCheck.hAfter, `${label}: .gm-scroll-down gizlenince .ws-msgs yüksekliği değişmemeli (${clsCheck.hBefore} vs ${clsCheck.hAfter})`);
    assert.equal(clsCheck.moreBottomAtEnd, "false", `${label}: en altta data-more-bottom false olmalı`);

    if (shotName && canSaveShots) {
      await fillStudioStream();
      const shot = await send("Page.captureScreenshot", { format: "png" });
      writeFileSync(join(SCRATCH_DIR, shotName), Buffer.from(shot.data, "base64"));
    }
  };

  await checkStudio("iPad 1180x820 dark", { w: 1180, h: 820 }, "dark", "studio_after_ipad_dark.png");
  await checkStudio("iPad 1180x820 light", { w: 1180, h: 820 }, "light", "studio_after_ipad_light.png");
  await checkStudio("Desktop 1440x900 dark", { w: 1440, h: 900 }, "dark", null);
  await checkStudio("Mobile 390x844 dark", { w: 390, h: 844, mobile: true }, "dark", "studio_after_mobile_dark.png");

  // Active #chat check
  await send("Emulation.setDeviceMetricsOverride", { width: 1180, height: 820, mobile: false, deviceScaleFactor: 1 });
  await setAppearance("dark");
  await js("document.querySelector('.gm-top-tabs button[data-mode=\"sohbet\"]')?.click()");
  await wait(300);
  const chatCheck = await js(`(async () => {
    const msgs = document.querySelector('.cp-msgs');
    if (!msgs) return null;
    msgs.innerHTML = Array.from({length: 10}, (_, k) =>
      '<div class="cp-u">Soru ' + (k+1) + '</div><div class="cp-m"><div class="cp-t"><p>Uzun yanıt paragrafı ' + (k+1) + ' detaylı açıklamalarla devam ediyor ve cam efektinin altından yumuşakça geçiyor.</p></div></div>'
    ).join('');
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    msgs.scrollTop = Math.round(msgs.scrollHeight * 0.3);
    msgs.dispatchEvent(new Event('scroll'));
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const wb = document.querySelector('.main > .work-bar')?.getBoundingClientRect();
    const mb = msgs.getBoundingClientRect();
    const mcs = getComputedStyle(msgs);
    const cpIn = document.querySelector('.cp-in');
    const ib = cpIn?.getBoundingClientRect();
    return {
      wbH: wb ? Math.round(wb.height) : 0,
      msgsTop: Math.round(mb.top),
      msgsBottom: Math.round(mb.bottom),
      msgsPt: parseFloat(mcs.paddingTop),
      msgsPb: parseFloat(mcs.paddingBottom),
      msgsMask: mcs.maskImage || mcs.webkitMaskImage || 'none',
      scrolled: msgs.dataset.scrolled,
      moreBottom: msgs.dataset.moreBottom,
      cpInPos: cpIn ? getComputedStyle(cpIn).position : null,
      cpInH: ib ? Math.round(ib.height) : 0
    };
  })()`);
  assert.ok(chatCheck, "#chat elemanları bulunmalı");
  assert.ok(chatCheck.msgsTop <= 1, `#chat .cp-msgs üst çubuğun arkasına uzanmalı (top=${chatCheck.msgsTop})`);
  assert.ok(chatCheck.msgsBottom >= 819, `#chat .cp-msgs ekran altına uzanmalı (bottom=${chatCheck.msgsBottom})`);
  assert.equal(chatCheck.cpInPos, "absolute", "#chat .cp-in yüzen absolute olmalı");
  assert.equal(chatCheck.scrolled, "true", "#chat data-scrolled true olmalı");
  assert.equal(chatCheck.moreBottom, "true", "#chat data-more-bottom true olmalı");
  assert.notEqual(chatCheck.msgsMask, "none", "#chat mask-image uygulanmalı");

  assert.deepEqual(pageErrors, [], "Tarayıcı çalışma zamanı hatası olmamalı: " + pageErrors.join("; "));
});
