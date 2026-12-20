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

test("v9.26.0 Serene Antigravity + Lovable statik sözleşme ve K2b kuralları", () => {
  const indexHtml = read("index.html");
  const sereneCss = read("spectrum/serene-studio.css");
  const craftCss = read("spectrum/antigravity-craft.css");
  const chromeJs = read("spectrum/antigravity-chrome.js");
  const studioJs = read("spectrum/seven-studio.js");
  const pagesJs = read("spectrum/seven-pages.js");
  const coachJs = read("spectrum/idea-factory-coach.js");
  const acJs = read("spectrum/assistant-creator.js");
  const dotFactoryJs = read("spectrum/dot-factory.js");
  const dotJs = read("spectrum/dot.js");

  // Sürüm sabitlenmez; bu sözleşme 9.27.3 ile geldi ve sonraki sürümlerde de geçerlidir.
  const [maj, min, pat] = indexHtml.match(/const VERSION="(\d+)\.(\d+)\.(\d+)";/).slice(1).map(Number);
  assert.ok(maj > 9 || (maj === 9 && (min > 27 || (min === 27 && pat >= 3))));
  assert.match(indexHtml, /\{v:"9\.27\.3",date:"2026-12-18",items:\[/);
  assert.match(indexHtml, /spectrum\/serene-studio\.css\?v=9\.(?:27\.[3-9]|2[89]\.\d+|[3-9]\d\.\d+)/);
  assert.ok(indexHtml.indexOf("spectrum/visual-guide.css") < indexHtml.indexOf("spectrum/serene-studio.css"), "serene-studio.css en son yüklenmeli");
  assert.ok(indexHtml.includes("ambient=${showLuminousField}"), "OtiNightVeil ambient bağlantısı bulunmalı");
  assert.ok(indexHtml.includes("otiLive=${otiActive}"), "OtiNightVeil canlı Oti bağlantısı bulunmalı");

  assert.ok(chromeJs.includes("data-oti-live="), "OtiNightVeil data-oti-live desteklemeli");
  assert.doesNotMatch(sereneCss, /border-(?:left|inline-start)(?:-width)?\s*:\s*(?:[2-9]|\d{2,})px/i, "serene-studio.css K2b ihlali içermemeli");
  assert.match(sereneCss, /@supports\s*\(background:\s*radial-gradient\(in oklab,\s*white,\s*black\)\)/);
  assert.match(sereneCss, /@media\s*\(prefers-reduced-motion:\s*no-preference\)/);
  assert.ok(sereneCss.includes("--app-h") && sereneCss.includes("--safe-b"));
  assert.ok(!craftCss.slice(845, 900).includes("var(--ag-serif)"), "craft.css başlık kuralı Inter olmalı");

  // Kaldırılan gürültü ve Fikir Fabrikası otomatik açılışları
  assert.ok(!studioJs.includes("ag-ready-strip"));
  assert.ok(!studioJs.includes("StudioFlowGuide"));
  assert.ok(!studioJs.includes("GitmappIdeaFactoryCoach"));
  assert.ok(!pagesJs.includes("ag-ready-strip"));
  assert.ok(!pagesJs.includes("gm-oti-visual-cards"));
  assert.ok(!pagesJs.includes("GitmappIdeaFactoryCoach"));
  assert.ok(!acJs.includes("GitmappIdeaFactoryCoach"));
  assert.ok(!dotFactoryJs.includes("GitmappIdeaFactoryCoach"));
  assert.ok(!dotJs.includes("GitmappIdeaFactoryCoach"));
  assert.match(coachJs, /if \(\(\!forceOpen && autoWatchIdle\) \|\| !isOpen\) return null;/);
});

test("v9.26.0 Headless Chrome E2E: Home, Studio Start, Sohbet, Aktif Stüdyo ve Oti ışık süzmesi sürekliliği (Desktop, Tablet, Mobil)", { skip: !qaChrome, timeout: 120000 }, async () => {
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
    const ext = extname(fp);
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(readFileSync(fp));
  });

  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const profileDir = mkdtempSync(join(tmpdir(), "gm-v926-chrome-"));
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
  assert.ok(wsUrl, "Headless Chrome DevTools başlatılamadı: " + stderrBuf);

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
  const until = async (expr, label = expr, timeout = 8000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      if (await js(`Boolean(${expr})`)) return;
      await wait(60);
    }
    throw new Error(`Zaman aşımı (${label})`);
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

    for (const theme of ["light", "dark"]) {
      await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, mobile: false, deviceScaleFactor: 1 });
      await js("location.hash = '#ana'");
      await wait(350);
      await setAppearance(theme);

      const homeInfo = await js(`(() => {
        const h1 = document.getElementById('home-reference-title');
        const csH1 = getComputedStyle(h1);
        const ta = document.querySelector('.home-reference-composer textarea.hta');
        ta.focus();
        const csTa = getComputedStyle(ta);
        const csBox = getComputedStyle(document.querySelector('.home-reference-composer'));
        const pills = [...document.querySelectorAll('.gm-home-starter-pills button')].map(b => b.textContent.trim());
        const veil = document.querySelector('.oti-night-veil.is-active');
        const veilGlow = veil?.querySelector('.oti-veil-glow');
        const veilArc = veil?.querySelector('.oti-veil-arc');
        const homeLight = document.querySelector('.home-reference-hero .gm-home-light');
        return {
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          h1Text: h1.textContent.trim(),
          h1EmCount: h1.querySelectorAll('em').length,
          h1Italic: csH1.fontStyle,
          h1Rects: h1.getClientRects().length,
          pills,
          veilOpacity: veil ? getComputedStyle(veil).opacity : '0',
          veilBg: veil ? getComputedStyle(veil).backgroundColor : '',
          veilGlowBg: veilGlow ? getComputedStyle(veilGlow).backgroundImage : '',
          arcBg: veilArc ? getComputedStyle(veilArc, '::before').backgroundImage : '',
          arcOpacity: veilArc ? Number(getComputedStyle(veilArc, '::before').opacity || 0) : 0,
          dupArcOpacity: homeLight ? getComputedStyle(homeLight, '::before').opacity : '0',
          taOutline: csTa.outlineWidth + ':' + csTa.outlineStyle,
          taShadow: csTa.boxShadow,
          boxShadow: csBox.boxShadow,
          hasCoach: document.querySelectorAll('.gm-idea-coach, .gm-idea-floating, .gm-studio-flow-guide').length,
          gallerySheet: !!document.querySelector('.gm-home-gallery-sheet')
        };
      })()`);
      const expectedVeilBg = theme === "dark" ? "rgb(18, 18, 20)" : "rgb(255, 255, 255)";
      assert.ok(homeInfo.overflow <= 1, `Home ${theme} yatay taşma yok`);
      assert.equal(homeInfo.h1EmCount, 0, "Ana sayfa başlığı iki renkli <em> içermemeli");
      assert.equal(homeInfo.h1Italic, "normal", "Ana sayfa başlığı italik olmamalı");
      assert.deepEqual(homeInfo.pills, ["Asistan Oluştur", "Uygulama", "Web", "Oyun"]);
      assert.equal(homeInfo.veilOpacity, "1", `Home ${theme} ışık süzmesi görünür olmalı`);
      assert.equal(homeInfo.veilBg, expectedVeilBg, `Home ${theme} başlangıç zemini olmalı`);
      assert.match(homeInfo.arcBg, /radial-gradient/, `Home ${theme} parlak üst kavis görünür olmalı`);
      assert.ok(homeInfo.arcOpacity > 0.5, `Home ${theme} parlak üst kavis opaklığı > 0.5 olmalı (${homeInfo.arcOpacity})`);
      assert.equal(homeInfo.dupArcOpacity, "0", `Home ${theme} çift ışık çizimi olmamalı`);
      assert.doesNotMatch(homeInfo.veilGlowBg, /59,\s*130,\s*246|34,\s*211,\s*238/, `Home ${theme} eski mavi/camgöbeği içermemeli`);
      assert.equal(homeInfo.taShadow, "none", "Textarea içinde mavi gölge halkası olmamalı");
      assert.notEqual(homeInfo.boxShadow, "none", "Dış istem kutusu fokus halkasına sahip olmalı");
      assert.equal(homeInfo.hasCoach, 0, "Otomatik Fikir Fabrikası / rehber olmamalı");
      assert.equal(homeInfo.gallerySheet, true);
      await shot(`desktop-home-${theme}`);

      // Studio Start (#studio)
      await js("document.querySelector('.gm-top-tabs button[data-mode=\"studio\"]')?.click() || (location.hash = '#studio')");
      await until("document.querySelector('.studio-room-start textarea.gta')");
      await setAppearance(theme);
      const studioStartInfo = await js(`(() => {
        const h1 = document.querySelector('.studio-room-welcome h1');
        const csH1 = getComputedStyle(h1);
        const hr = h1.getBoundingClientRect();
        const box = document.querySelector('.studio-start-shell .gbox.prompt-shell');
        const br = box.getBoundingClientRect();
        const pills = [...document.querySelectorAll('.gm-start-mode-pills button')].map(b => b.textContent.trim());
        const footnote = document.querySelector('.gm-serene-footnote')?.textContent?.trim() || '';
        const veil = document.querySelector('.oti-night-veil.is-active');
        const veilArc = veil?.querySelector('.oti-veil-arc');
        const studioLight = document.querySelector('.studio-room-start .gm-home-light');
        return {
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          h1Text: h1.textContent.trim(),
          h1Italic: csH1.fontStyle,
          h1EmCount: h1.querySelectorAll('em').length,
          boxTop: Math.round(br.top),
          boxBottom: Math.round(br.bottom),
          innerH: window.innerHeight,
          h1Bottom: Math.round(hr.bottom),
          pills,
          footnote,
          veilOpacity: veil ? getComputedStyle(veil).opacity : '0',
          arcBg: veilArc ? getComputedStyle(veilArc, '::before').backgroundImage : '',
          arcOpacity: veilArc ? Number(getComputedStyle(veilArc, '::before').opacity || 0) : 0,
          dupArcOpacity: studioLight ? getComputedStyle(studioLight, '::before').opacity : '0',
          clutter: document.querySelectorAll('.ag-welcome-eyebrow, .ag-welcome-sub, .ag-ready-strip, .gm-studio-flow-guide, .gm-inspire-card, .gm-studio-live-dock').length
        };
      })()`);
      assert.ok(studioStartInfo.overflow <= 1, `Studio ${theme} taşma yok`);
      assert.equal(studioStartInfo.h1Italic, "normal");
      assert.equal(studioStartInfo.h1EmCount, 0);
      assert.ok(studioStartInfo.boxBottom >= studioStartInfo.innerH - 130, `Studio istem kutusu altta olmalı (bottom=${studioStartInfo.boxBottom}, H=${studioStartInfo.innerH})`);
      assert.ok(studioStartInfo.boxTop > studioStartInfo.h1Bottom);
      assert.deepEqual(studioStartInfo.pills, ["Uygulama", "Web Tasarım", "Oyun", "Asistan Oluştur"]);
      assert.ok(studioStartInfo.footnote.includes("önizlemede doğrulanır"));
      assert.equal(studioStartInfo.veilOpacity, "1");
      assert.match(studioStartInfo.arcBg, /radial-gradient/, `Studio ${theme} parlak üst kavis görünür olmalı`);
      assert.ok(studioStartInfo.arcOpacity > 0.5, `Studio ${theme} parlak üst kavis opaklığı > 0.5 olmalı`);
      assert.equal(studioStartInfo.dupArcOpacity, "0", `Studio ${theme} çift ışık çizimi olmamalı`);
      assert.equal(studioStartInfo.clutter, 0, "Studio Start ekstra kalabalık öğeler içermemeli");
      await shot(`desktop-studio-start-${theme}`);

      // Sohbet (#chat) - 100% spotless Antigravity start
      await js("document.querySelector('.gm-top-tabs button[data-mode=\"sohbet\"]')?.click()");
      await until("document.querySelector('.cp:not([hidden]) .cp-hello h1') && document.querySelector('.cp:not([hidden]) .cp-in .cp-box, .cp:not([hidden]) .cp-in .prompt-editor')");
      await setAppearance(theme);
      const chatInfo = await js(`(() => {
        const h1 = document.querySelector('.cp:not([hidden]) .cp-hello h1');
        const csH1 = getComputedStyle(h1);
        const hr = h1.getBoundingClientRect();
        const cp = document.querySelector('.cp:not([hidden])');
        const cpr = cp.getBoundingClientRect();
        const cpIn = document.querySelector('.cp:not([hidden]) .cp-in');
        const cr = cpIn.getBoundingClientRect();
        const mainEl = document.querySelector('.main');
        const veil = document.querySelector('.oti-night-veil.is-active');
        const veilGlow = veil?.querySelector('.oti-veil-glow');
        const veilArc = veil?.querySelector('.oti-veil-arc');
        return {
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          h1Text: h1.textContent.trim(),
          h1Italic: csH1.fontStyle,
          h1EmCount: h1.querySelectorAll('em').length,
          h1Top: Math.round(hr.top),
          h1CenterOffset: Math.round(Math.abs((hr.left + hr.width / 2) - (cpr.left + cpr.width / 2))),
          mainBg: mainEl ? getComputedStyle(mainEl).backgroundColor : '',
          cpBottom: Math.round(cr.bottom),
          innerH: window.innerHeight,
          veilOpacity: veil ? getComputedStyle(veil).opacity : '0',
          veilBg: veil ? getComputedStyle(veil).backgroundColor : '',
          veilGlowBg: veilGlow ? getComputedStyle(veilGlow).backgroundImage : '',
          arcBg: veilArc ? getComputedStyle(veilArc, '::before').backgroundImage : '',
          arcOpacity: veilArc ? Number(getComputedStyle(veilArc, '::before').opacity || 0) : 0,
          clutter: [...document.querySelectorAll('.ag-welcome-eyebrow, .ag-welcome-sub, .gm-oti-visual-cards, .gm-chat-guide-pill, .ag-ready-strip, .gm-serene-footnote, .gm-start-mode-pills')]
            .filter(el => el.checkVisibility ? el.checkVisibility() : (getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().height > 0)).length
        };
      })()`);
      assert.ok(chatInfo.overflow <= 1);
      assert.equal(chatInfo.h1Italic, "normal");
      assert.equal(chatInfo.h1EmCount, 0);
      assert.ok(chatInfo.h1CenterOffset <= 24, `Sohbet başlığı yatay ortalı olmalı (offset=${chatInfo.h1CenterOffset}px)`);
      assert.equal(chatInfo.mainBg, "rgba(0, 0, 0, 0)", `.main şeffaf olmalı ki ışık süzmesi görünsün (${chatInfo.mainBg})`);
      // v9.42.0: boş sohbet ekranında başlık ve istem kutusu dikey olarak ortalanır
      assert.ok(chatInfo.cpBottom >= chatInfo.innerH * 0.4 && chatInfo.cpBottom <= chatInfo.innerH - 12, `Sohbet istem kutusu dikey ortada olmalı (bottom=${chatInfo.cpBottom}, H=${chatInfo.innerH})`);
      assert.equal(chatInfo.clutter, 0, "Sohbet ekranı tamamen sade ve tertemiz olmalı");
      assert.equal(chatInfo.veilOpacity, "1");
      assert.equal(chatInfo.veilBg, expectedVeilBg, `Asistan ${theme} başlangıç zeminiyle aynı olmalı`);
      assert.equal(chatInfo.veilGlowBg, homeInfo.veilGlowBg, `Asistan ${theme} parıltısı başlangıç ekranıyla aynı olmalı`);
      assert.match(chatInfo.arcBg, /radial-gradient/, `Asistan ${theme} parlak üst kavis görünür olmalı`);
      assert.ok(chatInfo.arcOpacity > 0.5, `Asistan ${theme} parlak üst kavis opaklığı > 0.5 olmalı`);
      await shot(`desktop-chat-${theme}`);

      // Arka plan görevi veya Oti canlıymış gibi data-oti-active="true" + .is-oti-live simüle et
      const activeChatInfo = await js(`(() => {
        const shell = document.querySelector('.app.work-shell');
        const veil = shell?.querySelector(':scope > .oti-night-veil');
        const prevActive = shell?.getAttribute('data-oti-active');
        const prevLive = veil?.classList.contains('is-oti-live');
        shell?.setAttribute('data-oti-active', 'true');
        veil?.classList.add('is-oti-live');
        const res = {
          bg: veil ? getComputedStyle(veil).backgroundColor : '',
          glow: veil?.querySelector('.oti-veil-glow') ? getComputedStyle(veil.querySelector('.oti-veil-glow')).backgroundImage : ''
        };
        if (prevActive !== null) shell?.setAttribute('data-oti-active', prevActive);
        if (!prevLive) veil?.classList.remove('is-oti-live');
        return res;
      })()`);
      assert.equal(activeChatInfo.bg, expectedVeilBg, `Aktif/canlı Asistan ${theme} zemini başlangıç ekranıyla aynı olmalı`);
      assert.equal(activeChatInfo.glow, homeInfo.veilGlowBg, `Aktif/canlı Asistan ${theme} parıltısı başlangıç ekranıyla aynı olmalı`);
    }

    // Oti Konuşması Başlayınca Arka Plan Işık Süzmesi Sürekliliği (Gece & Gündüz)
    for (const theme of ["dark", "light"]) {
      const expectedVeilBg = theme === "dark" ? "rgb(18, 18, 20)" : "rgb(255, 255, 255)";
      await setAppearance(theme);
      if (!await js("Boolean(document.querySelector('.oti-conversation'))")) {
        await js("window.dispatchEvent(new CustomEvent('gm:dot-open', { detail: { autoVoice: false } }))");
        await until("document.querySelector('.oti-conversation')");
        await wait(250);
      }
      const otiInfo = await js(`(() => {
        const conv = document.querySelector('.oti-conversation');
        const head = conv?.querySelector(':scope > .gm-dot-head');
        const shellVeil = document.querySelector('.app.work-shell > .oti-night-veil');
        const dlgVeil = document.querySelector('.oti-conversation .oti-night-veil');
        const dlgArc = dlgVeil?.querySelector('.oti-veil-arc');
        const appActive = document.querySelector('.app.work-shell')?.getAttribute('data-oti-active');
        return {
          appActive,
          convBg: conv ? getComputedStyle(conv).backgroundColor : '',
          headBg: head ? getComputedStyle(head).backgroundColor : '',
          shellOpacity: shellVeil ? getComputedStyle(shellVeil).opacity : '0',
          shellLive: shellVeil?.getAttribute('data-oti-live') || 'false',
          shellBg: shellVeil ? getComputedStyle(shellVeil).backgroundColor : '',
          dlgOpacity: dlgVeil ? getComputedStyle(dlgVeil).opacity : '0',
          dlgBg: dlgVeil ? getComputedStyle(dlgVeil).backgroundColor : '',
          dlgGlow: dlgVeil?.querySelector('.oti-veil-glow') ? getComputedStyle(dlgVeil.querySelector('.oti-veil-glow')).backgroundImage : '',
          dlgArcBg: dlgArc ? getComputedStyle(dlgArc, '::before').backgroundImage : '',
          dlgArcOpacity: dlgArc ? Number(getComputedStyle(dlgArc, '::before').opacity || 0) : 0
        };
      })()`);
      assert.equal(otiInfo.appActive, "true");
      assert.equal(otiInfo.shellOpacity, "1", `Oti ${theme} açıldığında kabuk ışık süzmesi kesilmemeli`);
      assert.equal(otiInfo.shellLive, "true");
      assert.equal(otiInfo.shellBg, expectedVeilBg, `Oti ${theme} kabuk zemini başlangıç ekranıyla aynı olmalı`);
      assert.equal(otiInfo.convBg, expectedVeilBg, `Oti ${theme} pencere zemini başlangıç ekranıyla aynı olmalı`);
      assert.equal(otiInfo.headBg, "rgba(0, 0, 0, 0)", `Oti ${theme} üst çubuğu şeffaf olmalı (${otiInfo.headBg})`);
      assert.equal(otiInfo.dlgBg, expectedVeilBg, `Oti ${theme} perde zemini başlangıç ekranıyla aynı olmalı`);
      assert.match(otiInfo.dlgArcBg, /radial-gradient/, `Oti ${theme} parlak üst kavis görünür olmalı`);
      assert.ok(otiInfo.dlgArcOpacity > 0.5, `Oti ${theme} parlak üst kavis opaklığı > 0.5 olmalı`);
      assert.doesNotMatch(otiInfo.dlgGlow, /59,\s*130,\s*246|34,\s*211,\s*238/, `Oti ${theme} perdesinde eski mavi/camgöbeği olmamalı`);
      await shot(`desktop-oti-live-${theme}`);
    }
    await js("document.querySelector('.oti-conversation .gm-dot-head button[aria-label*=\"Kapat\"], .oti-conversation .oti-close, .oti-conversation button.gm-dot-close')?.click()");
    await wait(200);

    // Tablet (1180x820 Light) & Mobile (390x844 Light & Dark)
    await send("Emulation.setDeviceMetricsOverride", { width: 1180, height: 820, mobile: false, deviceScaleFactor: 1 });
    await js("document.querySelector('.gm-top-tabs button[data-mode=\"studio\"]')?.click() || (location.hash = '#studio')");
    await wait(300);
    await setAppearance("light");
    assert.ok((await js("document.documentElement.scrollWidth - window.innerWidth")) <= 1, "Tablet 1180px taşma yok");
    await shot("tablet-studio-light");

    await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, mobile: true, deviceScaleFactor: 2 });
    await wait(260);
    for (const theme of ["light", "dark"]) {
      await setAppearance(theme);
      await js("location.hash = '#studio'");
      await until("document.querySelector('.studio-room-start textarea.gta')");
      await wait(250);
      assert.ok((await js("document.documentElement.scrollWidth - window.innerWidth")) <= 1, `Mobil Studio ${theme} taşma yok`);
      const pillMinH = await js("Math.min(...[...document.querySelectorAll('.gm-start-mode-pills button')].map(b => b.getBoundingClientRect().height))");
      assert.ok(pillMinH >= 44, `Mobil dokunma alanı >=44px olmalı (bulunan: ${pillMinH})`);
      await shot(`mobile-studio-${theme}`);

      await js("location.hash = '#ana'");
      await until("document.querySelector('#home-reference-title')");
      await wait(250);
      assert.ok((await js("document.documentElement.scrollWidth - window.innerWidth")) <= 1, `Mobil Home ${theme} taşma yok`);
      await shot(`mobile-home-${theme}`);
    }

    assert.deepEqual(pageErrors, [], "Tarayıcı çalışma zamanı hatası olmamalı: " + pageErrors.join("; "));
  } finally {
    try { ws.close(); } catch {}
    try { chrome.kill("SIGKILL"); } catch {}
    await new Promise((r) => { chrome.once("exit", r); setTimeout(r, 800); });
    try { server.close(); } catch {}
    try { rmSync(profileDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }); } catch {}
  }
});
