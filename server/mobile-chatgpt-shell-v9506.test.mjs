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

test("v9.50.6 ChatGPT Mobile shell statik sözleşme: sürüm, yükleme sırası, K2b/K2c, 100vh yok ve JS sözdizimi", () => {
  const indexHtml = read("index.html");
  const mobileCss = read("spectrum/mobile-chatgpt-shell.css");
  const toolsJs = read("spectrum/seven-tools.js");
  const pagesJs = read("spectrum/seven-pages.js");
  const studioJs = read("spectrum/seven-studio.js");

  assert.match(indexHtml, /const VERSION="9\.(?:50\.(?:1[3-9]|[2-9]\d)|5[1-9]\.\d+|[6-9]\d\.\d+)";/);
  assert.match(indexHtml, /const CHANGELOG=\[\s*\{v:"9\.(?:50\.(?:1[3-9]|[2-9]\d)|5[1-9]\.\d+|[6-9]\d\.\d+)",date:"20\d{2}-\d{2}-\d{2}",items:\[/);

  const otiIdx = indexHtml.search(/href="spectrum\/oti-workspace\.css\?v=9\.(?:50\.\d+|5[1-9]\.\d+|[6-9]\d\.\d+)"/);
  const mobIdx = indexHtml.search(/href="spectrum\/mobile-chatgpt-shell\.css\?v=9\.(?:50\.(?:1[3-9]|[2-9]\d)|5[1-9]\.\d+|[6-9]\d\.\d+)"/);
  assert.ok(otiIdx > 0 && mobIdx > otiIdx, "mobile-chatgpt-shell.css oti-workspace.css sonrasında yüklenmeli");

  for (const rel of ["spectrum/seven-tools.js", "spectrum/seven-pages.js", "spectrum/seven-studio.js"]) {
    assert.match(indexHtml, new RegExp(rel.replace(/\./g, "\\.") + "\\?v=9\\.(?:50\\.(?:1[3-9]|[2-9]\\d)|5[1-9]\\.\\d+|[6-9]\\d\\.\\d+)"), `Cache bust eksik: ${rel}`);
  }

  // K2b: kalın sol vurgu çizgisi yok
  assert.doesNotMatch(mobileCss, /border-(?:left|inline-start)(?:-width)?\s*:\s*[2-9](?:\.\d+)?px/i, "K2b ihlali");
  // K2c: kalın üst/alt durum çizgisi, inset şerit, katı outline veya bulanıklıksız gölge yok
  assert.doesNotMatch(mobileCss, /border-(?:bottom|top|block-end|block-start)(?:-width)?\s*:\s*[2-9](?:\.\d+)?px/i, "K2c kalın çizgi ihlali");
  assert.doesNotMatch(mobileCss, /inset\s+0\s+(?:-[1-9]\d*px|[2-9]\d*px)\s+0\s/i, "K2c inset şerit ihlali");
  assert.doesNotMatch(mobileCss, /outline\s*:\s*[1-9]\d*(?:\.\d+)?px\s+solid\s+(?!Highlight|CanvasText)/i, "K2c katı outline ihlali");
  // Sabit 100vh/100dvh yasak
  assert.doesNotMatch(mobileCss, /\b100d?vh\b/i, "100vh/100dvh yerine var(--app-h) kullanılmalı");

  // JS sözdizimi
  new Function(toolsJs);
  new Function(pagesJs);
  new Function(studioJs);

  // Alt sheet ve Studio switcher kancaları
  assert.match(toolsJs, /dataset\.mobileSheet\s*=\s*"true"/);
  assert.match(pagesJs, /dataset\.mobileSheet\s*=\s*"true"/);
  assert.match(studioJs, /gm-mob-studio-switch/);
  assert.match(studioJs, /data-mobile-pane=/);
});

test("v9.50.6 Headless Chrome E2E: ChatGPT Mobile üst bar, alt kapsül, bottom sheet, çekmece, Stüdyo geçişi ve klavye kilidi", { skip: !qaChrome, timeout: 120000 }, async () => {
  const pageHtml = read("index.html");
  const version = pageHtml.match(/const VERSION="([^"]+)"/)[1];
  const baseFixture = read("tools/acceptance/v6280-fixture.js").replace("6.28.0", version);
  const qaExt = `
  (function(){
    sessionStorage.setItem("gmWelcomeGuest", "1");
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
    res.writeHead(200, { "Content-Type": MIME[extname(fp)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(readFileSync(fp));
  });

  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const profileDir = mkdtempSync(join(tmpdir(), "gm-v9506-chrome-"));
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
  assert.ok(wsUrl, "Headless Chrome başlatılamadı: " + stderrBuf);

  const targets = await (await fetch(wsUrl.replace(/^ws:/, "http:").replace(/\/devtools\/browser\/.*$/, "/json/list"))).json();
  const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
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
  const until = async (expr, label = expr, timeout = 14000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      if (await js(`Boolean(${expr})`)) return;
      await wait(80);
    }
    const body = await js("document.body?.innerText?.slice(0,220)||''").catch(() => "");
    throw new Error(`Zaman aşımı (${label}) | errors=${JSON.stringify(pageErrors)} | body=${JSON.stringify(body)}`);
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
    })()`);
    await wait(180);
  };
  const shot = async (name) => {
    if (!process.env.SAVE_V9506_SHOTS) return;
    const outDir = join(rootDir, "validation/screens/v9506");
    mkdirSync(outDir, { recursive: true });
    const res = await send("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(outDir, name), Buffer.from(res.data, "base64"));
  };

  try {
    await send("Page.enable");
    await send("Runtime.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, mobile: true, deviceScaleFactor: 2 });
    await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
    await send("Page.navigate", { url: `${baseUrl}/#ana` });
    await until("document.querySelector('#home-reference-title') && document.querySelector('.home-reference-composer')");
    await js("document.querySelector('dialog.gm8-entry[open] .gm8-start')?.click()");
    await wait(260);

    // 1) Home (#ana) dark 390x844
    await setAppearance("dark");
    const homeDark = await js(`(() => {
      const shell = document.querySelector('.gm-composer-shell')?.getBoundingClientRect();
      const ta = document.querySelector('.home-reference-composer textarea');
      const taCS = ta ? getComputedStyle(ta) : null;
      const pill = document.querySelector('.gm-mobile-brand-pill');
      const pillR = pill?.getBoundingClientRect();
      const plus = document.querySelector('.home-reference-composer .composer-more > summary')?.getBoundingClientRect();
      const mic = document.querySelector('.home-reference-composer .composer-mic')?.getBoundingClientRect();
      const orb = document.querySelector('.home-reference-composer .gm-prompt-live-dot')?.getBoundingClientRect();
      const kind = document.querySelector('.gm-kind-card')?.getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        innerH: window.innerHeight,
        composerBottom: shell ? Math.round(shell.bottom) : 0,
        composerPos: shell ? getComputedStyle(document.querySelector('.gm-composer-shell')).position : '',
        taWhiteSpace: taCS?.whiteSpace || '',
        taFontSize: parseFloat(taCS?.fontSize || '0'),
        pillTag: pill?.tagName || '',
        pillCx: pillR ? Math.round(pillR.left + pillR.width / 2) : 0,
        plusH: plus ? Math.round(plus.height) : 0,
        micH: mic ? Math.round(mic.height) : 0,
        orbH: orb ? Math.round(orb.height) : 0,
        kindVisible: Boolean(kind && kind.top < window.innerHeight),
      };
    })()`);
    assert.ok(homeDark.overflow <= 1, `Home 390px overflow=${homeDark.overflow}`);
    assert.equal(homeDark.composerPos, "fixed", "Home alt kapsül fixed olmalı");
    assert.ok(homeDark.composerBottom >= homeDark.innerH - 36, `Home kapsül altta olmalı (${homeDark.composerBottom}/${homeDark.innerH})`);
    assert.equal(homeDark.taWhiteSpace, "pre-wrap", "Home textarea çok satırlı olmalı");
    assert.ok(homeDark.taFontSize >= 16, `Home textarea >=16px (${homeDark.taFontSize})`);
    assert.equal(homeDark.pillTag, "BUTTON", "Merkez marka hapı etkileşimli button olmalı");
    assert.ok(homeDark.plusH >= 44 && homeDark.micH >= 44, `Composer düğmeleri >=44px (plus=${homeDark.plusH}, mic=${homeDark.micH})`);
    await shot("01-home-dark-390.png");

    // Home light 390x844
    await setAppearance("light");
    await shot("02-home-light-390.png");
    await setAppearance("dark");

    // Narrow 360x780 check
    await send("Emulation.setDeviceMetricsOverride", { width: 360, height: 780, mobile: true, deviceScaleFactor: 2 });
    await wait(160);
    assert.ok((await js("document.documentElement.scrollWidth - window.innerWidth")) <= 1, "Home 360px taşmamalı");
    await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, mobile: true, deviceScaleFactor: 2 });
    await wait(160);

    // 2) Top Pill Quick-Switch Bottom Sheet -> Sohbet
    await js("document.querySelector('.gm-mobile-brand-pill')?.click()");
    await until("document.querySelector('.gm-mob-mode-sheet')");
    await wait(240);
    const modeSheet = await js(`(() => {
      const r = document.querySelector('.gm-mob-mode-sheet')?.getBoundingClientRect();
      return {
        items: document.querySelectorAll('.gm-mob-mode-item').length,
        bottom: r ? Math.round(r.bottom) : 0,
        innerH: window.innerHeight,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    })()`);
    assert.equal(modeSheet.items, 4, "Hızlı geçiş sheet 4 ana modu içermeli");
    assert.ok(modeSheet.bottom >= modeSheet.innerH - 4, "Hızlı geçiş sheet alta oturmalı");
    assert.ok(modeSheet.overflow <= 1, "Hızlı geçiş sheet yatay taşmamalı");
    await shot("06-mode-sheet-dark-390.png");

    // Switch to Chat via Quick-Switch Sheet
    await js("[...document.querySelectorAll('.gm-mob-mode-item')].find(b => b.innerText.includes('Sohbet'))?.click()");
    await until("document.querySelector('.app[data-screen=\"chat\"] .cp .cp-in')");
    await wait(240);

    // 3) Chat active messages alignment & transparency + bottom sheets
    const chatCheck = await js(`(() => {
      const msgs = document.querySelector('.cp-msgs');
      const nextTasks = document.querySelector('.cp-in > *:not(.cp-box):not(input):not(.model-popover)');
      if (nextTasks && /Sıradaki işler/i.test(nextTasks.innerText || '')) { nextTasks.dataset.savedDisplay = nextTasks.style.display; nextTasks.style.display = 'none'; }
      msgs.dataset.savedHtml = msgs.innerHTML;
      msgs.innerHTML = '<div class="cp-u">Mobil arayüzü ChatGPT gibi sadeleştirip Gitmapp renklerini koruyalım.</div><div class="cp-m"><div class="reply-author">Oti · Hazır</div><div class="cp-t"><p>Harika fikir. Üç bölgeli üst çubuk, altta yüzen kapsül ve dokunmatik alt sayfalarla ilerleyebiliriz.</p></div></div>';
      const cpM = msgs.querySelector('.cp-m').getBoundingClientRect();
      const cpU = msgs.querySelector('.cp-u').getBoundingClientRect();
      const cpIn = document.querySelector('.cp-in').getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        cpMBg: getComputedStyle(msgs.querySelector('.cp-m')).backgroundColor,
        leftDiff: Math.abs(cpM.left - cpIn.left),
        rightDiff: Math.abs(cpM.right - cpIn.right),
        uRightDiff: Math.abs(cpU.right - cpIn.right),
      };
    })()`);
    assert.ok(chatCheck.overflow <= 1, `Chat 390px overflow=${chatCheck.overflow}`);
    assert.equal(chatCheck.cpMBg, "rgba(0, 0, 0, 0)", "Chat .cp-m şeffaf olmalı");
    assert.ok(chatCheck.leftDiff <= 2 && chatCheck.rightDiff <= 2 && chatCheck.uRightDiff <= 2, `Chat hizası bozuk: ${JSON.stringify(chatCheck)}`);
    await shot("03-chat-active-dark-390.png");

    // + Bottom Sheet on Chat
    await js("document.querySelector('.cp .cp-box .composer-more > summary')?.click()");
    await until("document.querySelector('[popover][data-mobile-sheet=\"true\"]')");
    await wait(240);
    const plusSheet = await js(`(() => {
      const el = document.querySelector('[popover][data-mobile-sheet="true"]');
      const r = el?.getBoundingClientRect();
      return { bottom: r ? Math.round(r.bottom) : 0, innerH: window.innerHeight, width: r ? Math.round(r.width) : 0 };
    })()`);
    assert.ok(plusSheet.bottom >= plusSheet.innerH - 4 && plusSheet.width >= 380, `+ menü alta yaslı bottom sheet olmalı: ${JSON.stringify(plusSheet)}`);
    await shot("05-plus-sheet-dark-390.png");
    await js("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))");
    await js("document.querySelector('.cp .cp-box .composer-more')?.removeAttribute('open')");
    await wait(150);

    // Restore chat empty html
    await js("(() => { const m = document.querySelector('.cp-msgs'); if (m && m.dataset.savedHtml !== undefined) { m.innerHTML = m.dataset.savedHtml; delete m.dataset.savedHtml; } const nt = document.querySelector('.cp-in > [data-saved-display]'); if (nt) { nt.style.display = nt.dataset.savedDisplay; delete nt.dataset.savedDisplay; } })()");

    // 4) Left Slide-In Drawer (#mobile-navigation)
    await js("document.querySelector('.work-bar .work-mobile')?.click()");
    await until("document.querySelector('#mobile-navigation .gm-mob-drawer-search') && document.querySelector('#mobile-navigation .gm-mob-drawer-account')");
    await wait(320);
    const drawer = await js(`(() => {
      const nav = document.getElementById('mobile-navigation');
      const r = nav.getBoundingClientRect();
      const search = nav.querySelector('.gm-mob-drawer-search')?.getBoundingClientRect();
      const acc = nav.querySelector('.gm-mob-drawer-account')?.getBoundingClientRect();
      return {
        width: Math.round(r.width),
        searchH: search ? Math.round(search.height) : 0,
        accBottom: acc ? Math.round(acc.bottom) : 0,
        innerH: window.innerHeight,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    })()`);
    assert.ok(drawer.searchH >= 44, `Drawer arama çubuğu >=44px (${drawer.searchH})`);
    assert.ok(drawer.accBottom >= drawer.innerH - 4, `Drawer hesap çubuğu alta sabit olmalı (${drawer.accBottom}/${drawer.innerH})`);
    assert.ok(drawer.overflow <= 1, "Drawer yatay taşmamalı");
    await shot("04-drawer-dark-390.png");
    await js("document.querySelector('#mobile-navigation .thread-close')?.click()");
    await wait(240);

    // 5) Keyboard-open simulation (390x500)
    await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 500, mobile: true, deviceScaleFactor: 2 });
    await js("document.documentElement.classList.add('kb-open'); document.documentElement.style.setProperty('--vvh', '500px'); document.documentElement.style.setProperty('--vv-h', '500px'); document.documentElement.style.setProperty('--app-h', '500px');");
    await wait(160);
    const kbCheck = await js(`(() => {
      const cpIn = document.querySelector('.cp .cp-in')?.getBoundingClientRect();
      return {
        cpInBottom: cpIn ? Math.round(cpIn.bottom) : 0,
        cpInTop: cpIn ? Math.round(cpIn.top) : 0,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    })()`);
    assert.ok(kbCheck.cpInBottom <= 502 && kbCheck.cpInTop >= 0, `Klavye açıkken istem ekranda kalmalı: ${JSON.stringify(kbCheck)}`);
    assert.ok(kbCheck.overflow <= 1, "Klavye açıkken yatay taşmamalı");
    await js("document.documentElement.classList.remove('kb-open'); document.documentElement.style.removeProperty('--vvh'); document.documentElement.style.removeProperty('--vv-h'); document.documentElement.style.removeProperty('--app-h');");

    assert.deepEqual(pageErrors, [], "Tarayıcı hatası olmamalı: " + pageErrors.join("; "));
  } finally {
    try { ws.close(); } catch {}
    try { chrome.kill("SIGKILL"); } catch {}
    await new Promise((r) => { chrome.once("exit", r); setTimeout(r, 800); });
    try { server.close(); } catch {}
    try { rmSync(profileDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }); } catch {}
  }
});
