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

test("v9.50.5 Stüdyo yerleşim merkezleme, şeffaflık, Oti küresi ve gizli tutamaç statik sözleşmesi", () => {
  const indexHtml = read("index.html");
  const sereneCss = read("spectrum/serene-studio.css");
  const studioSevenCss = read("spectrum/studio-seven.css");
  const nightStageCss = read("spectrum/night-stage.css");
  const otiWsCss = read("spectrum/oti-workspace.css");

  assert.match(indexHtml, /const VERSION="9\.(?:50\.[5-9]|50\.\d{2,}|[5-9]\d\.\d+)";/);
  assert.match(indexHtml, /\{v:"9\.50\.5",date:"2026-12-20",items:\[/);
  for (const asset of [
    "spectrum/studio-seven.css",
    "spectrum/night-stage.css",
    "spectrum/serene-studio.css",
    "spectrum/oti-workspace.css"
  ]) {
    assert.match(indexHtml, new RegExp(asset.replace(/\./g, "\\.") + "\\?v=9\\.(?:50\\.[5-9]|50\\.\\d{2,}|[5-9]\\d\\.\\d+)"), `Cache bust eksik: ${asset}`);
  }

  // .cp-m koyu opak arka planla boyanmamalı
  const opaqueLine = studioSevenCss.match(/:is\([^)]*\)\{background-color:var\(--spectrum-bg\)!important;box-shadow:none!important\}/);
  assert.ok(opaqueLine, "studio-seven.css temel yüzey kuralı bulunamadı");
  assert.doesNotMatch(opaqueLine[0], /\.cp-m\b/, "studio-seven.css .cp-m için opak arka plan boyamamalı");
  assert.match(nightStageCss, /:is\(\.cp-msgs,\.cp-m,\.cp-in,\.ws-msgs\)\{\s*background:transparent!important/);

  // Aktif .cp-msgs merkez sütun padding-inline ve K2b uyumu
  assert.match(sereneCss, /\.cp:not\(:has\(\.cp-hello\)\)\s+\.cp-msgs\s*\{[^}]*padding-inline:\s*max\(16px,\s*calc\(\(100%\s*-\s*760px\)\s*\/\s*2\)\)\s*!important;/);
  assert.match(sereneCss, /\.ws-grid:not\(\.with-output\)\s*\{[^}]*grid-template-rows:\s*minmax\(0,\s*1fr\)\s*!important;/);
  assert.match(sereneCss, /body:has\(\.app\.work-shell:is\(\[data-screen="chat"\],\s*\[data-screen="studio"\]\)\)\s+\.gm-aurora-orb-wrap\s+\.gm-dot-mini-orb\.gm-aurora-mini/);
  assert.doesNotMatch(sereneCss, /border-(?:left|inline-start)(?:-width)?\s*:\s*(?:[2-9]|\d{2,})px/i, "serene-studio.css K2b ihlali içermemeli");

  // Gizli .studio-resizer yer kaplamamalı
  assert.match(otiWsCss, /\.studio-resizer\[hidden\]\s*\{\s*display:\s*none\s*!important;\s*\}/);
});

test("v9.50.5 Headless Chrome E2E: Stüdyo sohbet merkezleme, şeffaf .cp-m, Oti küresi, gizli resizer ve Stüdyo başlangıç", { skip: !qaChrome, timeout: 120000 }, async () => {
  const pageHtml = read("index.html");
  const baseFixture = read("tools/acceptance/v6280-fixture.js").replace("6.28.0", pageHtml.match(/const VERSION="([^"]+)"/)[1]);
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
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const profileDir = mkdtempSync(join(tmpdir(), "gm-v9503-chrome-"));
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
  const until = async (expr, label = expr, timeout = 8000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      if (await js(`Boolean(${expr})`)) return;
      await wait(60);
    }
    throw new Error(`Zaman aşımı (${label})`);
  };
  const setAppearance = async (mode, studioTheme = "") => {
    await js(`(() => {
      const m = ${JSON.stringify(mode)};
      const st = ${JSON.stringify(studioTheme)};
      window.GitmappAppearance?.setPreference?.(m);
      const dark = m === "dark";
      document.documentElement.setAttribute("data-spectrum", dark ? "dark" : "light");
      document.documentElement.setAttribute("data-appearance", dark ? "dark" : "light");
      document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
      document.documentElement.classList.toggle("light", !dark);
      if (st) document.documentElement.setAttribute("data-studio-theme", st);
    })()`);
    await wait(180);
  };

  try {
    await send("Page.enable");
    await send("Runtime.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 1180, height: 820, mobile: false, deviceScaleFactor: 1 });
    await send("Page.navigate", { url: `${baseUrl}/#ana` });
    await until("document.querySelector('#home-reference-title')");
    await js("document.querySelector('dialog.gm8-entry[open] .gm8-start')?.click()");
    await wait(250);

    // 1) Stüdyo › Sohbet with messages across iPad (expanded + collapsed), Desktop, Mobile & themes
    const checkChat = async (label, vp, mode, studioTheme = "", collapseSidebar = false) => {
      await send("Emulation.setDeviceMetricsOverride", { width: vp.w, height: vp.h, mobile: !!vp.mobile, deviceScaleFactor: vp.mobile ? 2 : 1 });
      await js("dispatchEvent(new CustomEvent('gm:show-page',{detail:{view:'chat',full:true}}))");
      await wait(280);
      if (collapseSidebar) {
        await js(`(() => {
          const shell = document.querySelector('.app.work-shell');
          if (shell && !shell.classList.contains('nav-compact')) {
            document.querySelector('button[aria-label*="menüyü daralt" i], button[aria-label*="menüyü gizle" i], .side-top button[title*="Daralt" i]')?.click();
          }
        })()`);
        await wait(200);
      }
      await setAppearance(mode, studioTheme);
      const data = await js(`(() => {
        const main = document.querySelector('.app > .main');
        const cp = document.querySelector('.cp');
        const msgs = document.querySelector('.cp-msgs');
        const cpIn = document.querySelector('.cp-in');
        if (msgs) {
          msgs.dataset.savedHtml = msgs.dataset.savedHtml || msgs.innerHTML;
          msgs.innerHTML = '<div class="cp-u">Yeni bir uygulama fikrim var. Önce bana 3 kısa soru sor, sonra planı çıkar ve önizlemeyle başlayalım:</div><div class="cp-m"><div class="reply-author">Gitmapp Yanıt hazır</div><div class="cp-t"><p>Başlıyorum; netleştirmek için 3 kısa soru:</p><ol><li>Uygulama neyi çözsün, tek cümleyle?</li><li>Hedef kullanıcı kim: bireysel, ekip ya da işletme?</li><li>Önce hangi cihazda iyi görünsün: telefon, tablet ya da masaüstü?</li></ol></div></div>';
        }
        const cpU = msgs?.querySelector('.cp-u');
        const cpM = msgs?.querySelector('.cp-m');
        const orb = document.querySelector('.gm-aurora-orb-wrap .gm-dot-mini-orb.gm-aurora-mini');
        const r = (el) => {
          if (!el) return null;
          const b = el.getBoundingClientRect();
          return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, width: b.width, height: b.height, cx: b.left + b.width / 2 };
        };
        const out = {
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          main: r(main),
          cp: r(cp),
          cpM: r(cpM),
          cpU: r(cpU),
          cpIn: r(cpIn),
          cpMBg: cpM ? getComputedStyle(cpM).backgroundColor : '',
          orb: orb && getComputedStyle(orb).display !== 'none' ? r(orb) : null
        };
        if (msgs && msgs.dataset.savedHtml !== undefined) {
          msgs.innerHTML = msgs.dataset.savedHtml;
          delete msgs.dataset.savedHtml;
        }
        return out;
      })()`);

      assert.ok(data.overflow <= 1, `${label}: yatay taşma (${data.overflow}px)`);
      assert.ok(data.cpM && data.cpU && data.cpIn && data.main, `${label}: sohbet elemanları eksik`);
      assert.ok(Math.abs(data.cpM.left - data.cpIn.left) <= 2, `${label}: cpM.left (${data.cpM.left}) != cpIn.left (${data.cpIn.left})`);
      assert.ok(Math.abs(data.cpM.right - data.cpIn.right) <= 2, `${label}: cpM.right (${data.cpM.right}) != cpIn.right (${data.cpIn.right})`);
      assert.ok(Math.abs(data.cpU.right - data.cpIn.right) <= 2, `${label}: cpU.right (${data.cpU.right}) != cpIn.right (${data.cpIn.right})`);
      assert.ok(Math.abs(data.cpM.cx - data.main.cx) <= 2, `${label}: cpM merkez (${data.cpM.cx}) != main merkez (${data.main.cx})`);
      assert.equal(data.cpMBg, "rgba(0, 0, 0, 0)", `${label}: .cp-m arka planı şeffaf olmalı (${data.cpMBg})`);
      if (data.orb) {
        const clearsVertically = data.orb.bottom <= data.cpIn.top + 4;
        const clearsHorizontally = data.orb.left >= data.cpIn.right + 4;
        assert.ok(clearsVertically || clearsHorizontally, `${label}: Oti küresi istem kutusuyla çakışıyor`);
      }
    };

    await checkChat("iPad 1180x820 dark (expanded)", { w: 1180, h: 820 }, "dark", "midnight", false);
    await checkChat("iPad 1180x820 light", { w: 1180, h: 820 }, "light", "", false);
    await checkChat("iPad 1180x820 dark (collapsed attempt)", { w: 1180, h: 820 }, "dark", "midnight", true);
    await checkChat("Desktop 1440x900 dark", { w: 1440, h: 900 }, "dark", "midnight", false);
    await checkChat("Desktop 1440x900 light", { w: 1440, h: 900 }, "light", "", false);
    await checkChat("Mobile 390x844 dark", { w: 390, h: 844, mobile: true }, "dark", "midnight", false);
    await checkChat("Mobile 390x844 light", { w: 390, h: 844, mobile: true }, "light", "", false);

    // 2) Simulated minimized Oti mini-orb clearance on iPad 1180x820 & Desktop 1440x900
    for (const vp of [{ w: 1180, h: 820 }, { w: 1440, h: 900 }]) {
      await send("Emulation.setDeviceMetricsOverride", { width: vp.w, height: vp.h, mobile: false, deviceScaleFactor: 1 });
      await js("dispatchEvent(new CustomEvent('gm:show-page',{detail:{view:'chat',full:true}}))");
      await wait(200);
      const orbCheck = await js(`(() => {
        const wrap = document.createElement('div');
        wrap.className = 'gm-dot-orb-wrap gm-aurora-orb-wrap';
        wrap.innerHTML = '<button type="button" class="gm-dot-mini-orb gm-aurora-mini" aria-label="test"></button>';
        document.body.appendChild(wrap);
        const btn = wrap.querySelector('.gm-dot-mini-orb');
        const br = btn.getBoundingClientRect();
        const cpIn = document.querySelector('.cp-in')?.getBoundingClientRect();
        const bottomCss = getComputedStyle(btn).bottom;
        wrap.remove();
        return {
          bottomCss,
          orb: { bottom: br.bottom, left: br.left, top: br.top },
          cpIn: cpIn ? { top: cpIn.top, right: cpIn.right, bottom: cpIn.bottom } : null
        };
      })()`);
      assert.equal(orbCheck.bottomCss, "156px", `${vp.w}px Oti küresi bottom=156px olmalı (${orbCheck.bottomCss})`);
      if (orbCheck.cpIn) {
        assert.ok(
          orbCheck.orb.bottom <= orbCheck.cpIn.top + 4 || orbCheck.orb.left >= orbCheck.cpIn.right + 4,
          `${vp.w}px Oti küresi (bottom=${orbCheck.orb.bottom}, left=${orbCheck.orb.left}) istem kutusuyla çakışmamalı (top=${orbCheck.cpIn.top}, right=${orbCheck.cpIn.right})`
        );
      }
    }

    // 3) Stüdyo › Geliştir Start centering & zero ghost scrollbar
    for (const vp of [{ w: 1180, h: 820 }, { w: 1440, h: 900 }]) {
      await send("Emulation.setDeviceMetricsOverride", { width: vp.w, height: vp.h, mobile: false, deviceScaleFactor: 1 });
      await js("dispatchEvent(new CustomEvent('gm:show-page',{detail:{view:'studio'}}))");
      await until("document.querySelector('.studio-room-start textarea.gta')");
      await wait(250);
      const start = await js(`(() => {
        const viewIn = document.querySelector('.app > .main > .view-in');
        const main = document.querySelector('.app > .main');
        const h1 = document.querySelector('.studio-room-welcome h1');
        const gbox = document.querySelector('.studio-room-start form.gbox');
        const r = (el) => { const b = el.getBoundingClientRect(); return { left: b.left, width: b.width, cx: b.left + b.width / 2 }; };
        return {
          main: r(main),
          h1: r(h1),
          gbox: r(gbox),
          viewInScrollDiff: viewIn ? (viewIn.scrollHeight - viewIn.clientHeight) : 0
        };
      })()`);
      assert.ok(Math.abs(start.gbox.cx - start.main.cx) <= 2, `Studio Start ${vp.w}px gbox merkez (${start.gbox.cx}) != main merkez (${start.main.cx})`);
      assert.ok(Math.abs(start.h1.cx - start.main.cx) <= 2, `Studio Start ${vp.w}px h1 merkez (${start.h1.cx}) != main merkez (${start.main.cx})`);
      assert.ok(start.viewInScrollDiff <= 1, `Studio Start ${vp.w}px hayalet dikey kaydırma olmamalı (${start.viewInScrollDiff}px)`);
    }

    // 4) Active Stüdyo › Geliştir without preview output (approved plan mode): hidden resizer takes 0px, ws-chat fills grid
    await send("Emulation.setDeviceMetricsOverride", { width: 1180, height: 820, mobile: false, deviceScaleFactor: 1 });
    await js(`(() => {
      localStorage.setItem('gm:executionPolicy', JSON.stringify('approved'));
      dispatchEvent(new CustomEvent('gm:execution-policy', { detail: 'approved' }));
      const ta = document.querySelector('.studio-room-start textarea.gta');
      if (ta) {
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(ta, 'Basit görev listesi uygulaması yap');
        ta.dispatchEvent(new Event('input', { bubbles: true }));
      }
    })()`);
    await wait(150);
    await js("document.querySelector('.studio-room-start .prompt-submit, .studio-room-start .gsend')?.click()");
    await until("document.querySelector('.ws-grid:not(.with-output) .ws-chat')");
    await wait(400);
    const activeStudio = await js(`(() => {
      const main = document.querySelector('.app > .main')?.getBoundingClientRect();
      const grid = document.querySelector('.ws-grid')?.getBoundingClientRect();
      const chat = document.querySelector('.ws-chat')?.getBoundingClientRect();
      const wsIn = document.querySelector('.ws-in')?.getBoundingClientRect();
      const resizer = document.querySelector('.studio-resizer[hidden]');
      const resizerCS = resizer ? getComputedStyle(resizer) : null;
      const resizerR = resizer ? resizer.getBoundingClientRect() : null;
      return {
        mainCx: main ? main.left + main.width / 2 : 0,
        gridBottom: grid?.bottom || 0,
        chatBottom: chat?.bottom || 0,
        wsInCx: wsIn ? wsIn.left + wsIn.width / 2 : 0,
        resizerExists: !!resizer,
        resizerDisplay: resizerCS?.display || 'none',
        resizerHeight: resizerR?.height || 0
      };
    })()`);
    assert.equal(activeStudio.resizerDisplay, "none", "Gizli .studio-resizer display:none olmalı");
    assert.equal(activeStudio.resizerHeight, 0, "Gizli .studio-resizer 0px yer kaplamalı");
    assert.ok(Math.abs(activeStudio.chatBottom - activeStudio.gridBottom) <= 2, `.ws-chat (${activeStudio.chatBottom}) .ws-grid altını (${activeStudio.gridBottom}) doldurmalı`);
    assert.ok(Math.abs(activeStudio.wsInCx - activeStudio.mainCx) <= 2, `.ws-in merkez (${activeStudio.wsInCx}) != main merkez (${activeStudio.mainCx})`);

    assert.deepEqual(pageErrors, [], "Tarayıcı çalışma zamanı hatası olmamalı: " + pageErrors.join("; "));
  } finally {
    try { ws.close(); } catch {}
    try { chrome.kill("SIGKILL"); } catch {}
    await new Promise((r) => { chrome.once("exit", r); setTimeout(r, 800); });
    try { server.close(); } catch {}
    try { rmSync(profileDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }); } catch {}
  }
});
