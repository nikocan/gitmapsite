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

const MODIFIED_ASSETS_V926 = [
  "spectrum/studio-eight.css",
  "spectrum/studio-eight.js",
  "spectrum/oti.css",
  "spectrum/night-stage.js",
  "spectrum/antigravity-craft.css",
  "spectrum/antigravity-mobile-clean.css",
  "spectrum/unified.css",
  "spectrum/seven-studio.js",
  "spectrum/seven-pages.js",
];

function findChrome() {
  return process.env.GIT8_CHROMIUM || [
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/opt/google/chrome/chrome",
  ].find((p) => existsSync(p));
}

test("v9.26.0 statik sözleşme: sürüm, önbellek sorguları, ışık süzmeleri, sade başlıklar ve K2b", () => {
  const read = (rel) => readFileSync(join(ROOT, rel), "utf8");
  const idx = read("index.html");
  const otiCss = read("spectrum/oti.css");
  const eightCss = read("spectrum/studio-eight.css");
  const craftCss = read("spectrum/antigravity-craft.css");
  const mobileCss = read("spectrum/antigravity-mobile-clean.css");
  const unifiedCss = read("spectrum/unified.css");
  const pagesJs = read("spectrum/seven-pages.js");
  const studioJs = read("spectrum/seven-studio.js");
  const eightJs = read("spectrum/studio-eight.js");
  const nightJs = read("spectrum/night-stage.js");

  // Sürüm 9.26.0+ & CHANGELOG & önbellek kırıcı ?v=9.26.0
  assert.match(idx, /const VERSION="9\.(?:2[6-9]|[3-9]\d)\.\d+";/);
  assert.match(idx, /\{v:"9\.26\.0",date:"2026-12-18",items:\[/);
  for (const rel of MODIFIED_ASSETS_V926) {
    const escaped = rel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(
      idx,
      new RegExp(`${escaped}\\?v=9\\.(?:2[6-9]|[3-9]\\d)\\.\\d+`),
      `${rel} için ?v>=9.26.0 index.html içinde bulunmalı`
    );
  }

  // JS sözdizimi doğrulaması
  for (const [label, src] of [
    ["seven-pages.js", pagesJs],
    ["seven-studio.js", studioJs],
    ["studio-eight.js", eightJs],
    ["night-stage.js", nightJs],
  ]) {
    new Function(src);
    assert.ok(src.length > 0, label);
  }

  // K2b: kalın sol vurgu çizgisi (>= 2px) olmamalı
  for (const [label, src] of [
    ["oti.css", otiCss],
    ["studio-eight.css", eightCss],
    ["antigravity-craft.css", craftCss],
    ["antigravity-mobile-clean.css", mobileCss],
    ["unified.css", unifiedCss],
  ]) {
    assert.doesNotMatch(
      src,
      /border-(?:left|inline-start)(?:-width)?\s*:\s*[2-9](?:\.\d+)?px/i,
      `${label} içinde K2b >= 2px sol çizgi olmamalı`
    );
  }

  // Işık süzmeleri oti.css tarafından gizlenmemeli; Home ve Studio başlangıcında yer almalı
  assert.doesNotMatch(
    otiCss,
    /\.gm-home-light[^}]*display:\s*none/i,
    "oti.css içinde .gm-home-light gizlenmemeli"
  );
  assert.ok(pagesJs.includes('class="gm-home-light"'), "Home içinde .gm-home-light bulunmalı");
  assert.ok(studioJs.includes('class="gm-home-light"'), "Stüdyo başlangıcında .gm-home-light bulunmalı");

  // İstem içi ve çevresi temizlik kontrolleri
  assert.ok(!pagesJs.includes("ag-ready-strip"), "seven-pages.js içinde ag-ready-strip olmamalı");
  assert.ok(!studioJs.includes("ag-ready-strip"), "seven-studio.js içinde ag-ready-strip olmamalı");
  assert.ok(!studioJs.includes("ag-welcome-eyebrow"), "Stüdyo başlangıcında ag-welcome-eyebrow olmamalı");
  assert.ok(!studioJs.includes("ag-welcome-sub"), "Stüdyo başlangıcında ag-welcome-sub olmamalı");
  assert.ok(!studioJs.includes("<${StudioFlowGuide}"), "Stüdyo başlangıcında StudioFlowGuide kutusu olmamalı");
  assert.ok(!pagesJs.includes("<${ExecutionPolicyPill}"), "Home/Chat prompt çubuğunda ExecutionPolicyPill olmamalı");
  assert.ok(!studioJs.includes("<${ExecutionPolicyPill}"), "Stüdyo prompt çubuğunda ExecutionPolicyPill olmamalı");
  assert.ok(!pagesJs.includes("HomeSahneBar"), "Home içinde HomeSahneBar olmamalı");
  assert.ok(!pagesJs.includes("HomeAssistantStarterBar"), "Home içinde HomeAssistantStarterBar olmamalı");

  // İtalik / Newsreader tırnaklı başlık yasağı
  assert.doesNotMatch(otiCss, /Newsreader/i, "oti.css içinde Newsreader fontu kalmamalı");
  assert.doesNotMatch(eightCss, /Newsreader/i, "studio-eight.css içinde Newsreader fontu kalmamalı");
  const craftHeadingSection = craftCss.slice(
    craftCss.indexOf("Clean Modern Welcome Typography"),
    craftCss.indexOf(".ag-fb-head") + 200
  );
  assert.doesNotMatch(
    craftHeadingSection,
    /font-style:\s*italic|var\(--ag-serif\)/i,
    "antigravity-craft.css başlık kurallarında italik veya --ag-serif kalmamalı"
  );
});

test("v9.26.1 statik sözleşme: top-menu-drawer hatasızlığı, iPad/iOS üst kenar koruması ve K2b", () => {
  const read = (rel) => readFileSync(join(ROOT, rel), "utf8");
  const idx = read("index.html");
  const drawerJs = read("spectrum/top-menu-drawer.js");
  const appearanceJs = read("catalog/workspace-appearance.js");
  const stageCss = read("spectrum/studio-stage.css");
  const unifiedCss = read("spectrum/unified.css");

  assert.match(idx, /const VERSION="9\.(?:26\.[1-9]|2[7-9]\.\d+|[3-9]\d\.\d+)";/);
  assert.match(idx, /\{v:"9\.26\.1",date:"2026-12-18",items:\[/);
  for (const rel of [
    "catalog/workspace-appearance.js",
    "spectrum/top-menu-drawer.js",
    "spectrum/studio-stage.css",
    "spectrum/unified.css",
  ]) {
    const escaped = rel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(
      idx,
      new RegExp(`${escaped}\\?v=9\\.(?:26\\.[1-9]|2[7-9]\\.\\d+|[3-9]\\d\\.\\d+)`),
      `${rel} için ?v>=9.26.1 index.html içinde bulunmalı`
    );
  }

  new Function(drawerJs);
  new Function(appearanceJs);
  assert.doesNotMatch(drawerJs, /\bglobal\./, "top-menu-drawer.js içinde tanımsız global. referansı kalmamalı");

  assert.ok(
    idx.includes('<div class="gm-ios-top-guard" aria-hidden="true"></div>'),
    "index.html gövdesinde .gm-ios-top-guard bulunmalı"
  );
  assert.match(
    idx,
    /<meta name="apple-mobile-web-app-status-bar-style" content="default"\s*\/>/,
    "apple-mobile-web-app-status-bar-style default olmalı"
  );

  assert.match(stageCss, /\.gm-ios-top-guard/);
  assert.match(stageCss, /:root\.ios\[data-spectrum\]\s*>\s*body\s*>\s*\.gm-ios-top-guard\s*\{[\s\S]*?position:\s*fixed;[\s\S]*?top:\s*0;[\s\S]*?height:\s*12px;[\s\S]*?pointer-events:\s*none;[\s\S]*?background-clip:\s*text;/);
  const baseIdx = stageCss.indexOf(".work-bar[data-navigation=workspace]");
  const iosOverrideIdx = stageCss.indexOf(":root.ios[data-spectrum] #root .app.work-shell[data-screen] .main>.work-bar[data-navigation=workspace]");
  assert.ok(baseIdx >= 0 && iosOverrideIdx > baseIdx, "studio-stage.css içinde :root.ios üst bar kuralı temel work-bar[data-navigation=workspace] kuralından sonra gelmeli");
  assert.doesNotMatch(
    stageCss,
    /border-(?:left|inline-start)(?:-width)?\s*:\s*[2-9](?:\.\d+)?px/i,
    "studio-stage.css içinde K2b >= 2px sol çizgi olmamalı"
  );

  assert.match(unifiedCss, /:root\[data-spectrum\]\s+body\s*\{[^}]*#080f20/);
  assert.match(unifiedCss, /:root\[data-spectrum=light\]\s+body\s*\{[^}]*#f2f6fb/);
});

const chrome = findChrome();
test("v9.26.0 Chrome E2E: sade Giriş, Stüdyo, Sohbet, tertemiz prompt, non-italik tipografi ve ışık süzmeleri", { skip: !chrome, timeout: 120000 }, async (t) => {
  const web = http.createServer((req, res) => {
    const rawUrl = req.url || "/";
    const clean = rawUrl.split("?")[0];
    if (clean === "/api/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, ai: true, providers: { gitmapp: true } }));
      return;
    }
    if (clean === "/api/models") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ models: [{ id: "gopilot", label: "Gopilot" }], defaultProvider: "gitmapp" }));
      return;
    }
    if (clean.startsWith("/api/")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ apps: [], items: [], models: [], user: null }));
      return;
    }
    const rel = clean === "/" ? "index.html" : clean.replace(/^\/+/, "");
    const fp = resolve(ROOT, rel);
    if (!fp.startsWith(ROOT) || !existsSync(fp)) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    res.writeHead(200, { "Content-Type": MIME[extname(fp)] || "application/octet-stream" });
    res.end(readFileSync(fp));
  });
  await new Promise((r) => web.listen(0, "127.0.0.1", r));

  const profile = mkdtempSync(join(tmpdir(), "gm-v926-chrome-"));
  const proc = spawn(chrome, [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    "--remote-debugging-port=0",
    "--user-data-dir=" + profile,
    "about:blank",
  ], { stdio: "ignore" });

  let ws;
  t.after(async () => {
    try { ws?.close(); } catch {}
    try { proc.kill("SIGTERM"); } catch {}
    web.closeAllConnections?.();
    web.close();
    await Promise.race([once(proc, "exit"), wait(800)]);
    if (proc.exitCode === null) { try { proc.kill("SIGKILL"); } catch {} }
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch {}
  });

  let devPort;
  for (let i = 0; i < 200 && !devPort && proc.exitCode === null; i++) {
    await wait(100);
    try { devPort = Number(readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]); } catch {}
  }
  assert.ok(devPort, "Chromium başlatılmalı");
  const tabs = await (await fetch("http://127.0.0.1:" + devPort + "/json/list")).json();
  ws = new WebSocket(tabs.find((tb) => tb.type === "page").webSocketDebuggerUrl);
  await once(ws, "open");
  const pending = new Map();
  const pageErrors = [];
  let seq = 0;
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.method === "Runtime.exceptionThrown") {
      pageErrors.push(m.params?.exceptionDetails?.exception?.description || m.params?.exceptionDetails?.text || "Runtime exception");
    }
    if (pending.has(m.id)) {
      const cb = pending.get(m.id);
      pending.delete(m.id);
      cb(m);
    }
  };
  const cdp = (method, params = {}) => new Promise((ok, bad) => {
    pending.set(++seq, (m) => m.error ? bad(Error(m.error.message)) : ok(m.result));
    ws.send(JSON.stringify({ method, params, id: seq }));
  });
  const js = async (expr) => {
    const r = await cdp("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const until = async (expr, msg = expr) => {
    for (let i = 0; i < 160; i++) {
      if (await js("Boolean(" + expr + ")")) return;
      await wait(100);
    }
    throw Error("Koşul sağlanmadı: " + msg + " | errors=" + JSON.stringify(pageErrors));
  };

  await cdp("Runtime.enable");
  await cdp("Page.enable");

  const siteUrl = `http://127.0.0.1:${web.address().port}`;

  // 1) Misafir Giriş Tanıtım Ekranı (dialog.gm8-entry @ 1440x900)
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, mobile: false, deviceScaleFactor: 1 });
  await cdp("Page.navigate", { url: `${siteUrl}/#ana` });
  await until("document.querySelector('dialog.gm8-entry[open] h1')");
  const landingInfo = await js(`(() => {
    const h1 = document.querySelector('dialog.gm8-entry h1');
    const span = h1?.querySelector('span, em');
    return {
      h1Style: getComputedStyle(h1).fontStyle,
      spanStyle: span ? getComputedStyle(span).fontStyle : 'normal',
      hasPlayTour: Boolean(document.querySelector('dialog.gm8-entry .gm8-play')),
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
    };
  })()`);
  assert.equal(landingInfo.h1Style, "normal", "Tanıtım h1 italik olmamalı");
  assert.equal(landingInfo.spanStyle, "normal", "Tanıtım vurgusu italik olmamalı");
  assert.equal(landingInfo.hasPlayTour, false, "Tanıtım ekranında Turu izle düğmesi olmamalı");
  assert.equal(landingInfo.overflow, false, "Tanıtım 1440px yatay taşma olmamalı");

  // Misafir girişini kapat -> Ana Çalışma Ekranı (#ana)
  await js("document.querySelector('dialog.gm8-entry .gm8-start').click()");
  await until("document.getElementById('home-reference-title') && !document.querySelector('dialog.gm8-entry[open]')");

  const checkHome = async (label, mobile = false) => {
    const info = await js(`(() => {
      const title = document.getElementById('home-reference-title');
      const span = title?.querySelector('span, em');
      const light = document.querySelector('.home-reference-hero .gm-home-light');
      const lightStyle = light ? getComputedStyle(light) : null;
      const veilGlow = document.querySelector('.oti-night-veil.is-active .oti-veil-glow');
      const glowStyle = veilGlow ? getComputedStyle(veilGlow) : null;
      const lightRect = veilGlow ? veilGlow.getBoundingClientRect() : { left: 0, right: 0, width: 0, height: 0 };
      const comp = document.querySelector('.home-reference-composer');
      return {
        viewportWidth: window.innerWidth,
        lightDisplay: lightStyle?.display || 'none',
        lightLeft: Math.round(lightRect.left),
        lightRight: Math.round(lightRect.right),
        lightHeight: Math.round(lightRect.height),
        lightWidth: Math.round(lightRect.width),
        lightBg: glowStyle?.backgroundImage || '',
        titleStyle: title ? getComputedStyle(title).fontStyle : '',
        titleFont: title ? getComputedStyle(title).fontFamily : '',
        spanStyle: span ? getComputedStyle(span).fontStyle : 'normal',
        sahneBarCount: document.querySelectorAll('.gm-home-sahne-bar').length,
        starterBarCount: document.querySelectorAll('.gm-ac-starter').length,
        guideHintCount: document.querySelectorAll('.gm-home-guide-hint').length,
        readyStripCount: document.querySelectorAll('.ag-ready-strip').length,
        policyInComposer: comp ? comp.querySelectorAll('.ag-policy-pill').length : -1,
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      };
    })()`);
    assert.notEqual(info.lightDisplay, "none", `${label}: .gm-home-light DOM'da ve display!==none olmalı`);
    assert.ok(info.lightHeight > 100 && info.lightWidth > 200, `${label}: ışık süzmesi alanı anlamlı olmalı (${info.lightWidth}x${info.lightHeight})`);
    if (mobile) {
      assert.ok(info.lightLeft <= 1 && info.lightRight >= info.viewportWidth - 1, `${label}: mobilde ışık süzmesi kenarsız tam genişlikte olmalı (${info.lightLeft}..${info.lightRight}/${info.viewportWidth})`);
    }
    assert.match(info.lightBg, /radial-gradient/, `${label}: ışık süzmesi arka plan parıltısı olmalı`);
    assert.equal(info.titleStyle, "normal", `${label}: başlık italik olmamalı`);
    assert.equal(info.spanStyle, "normal", `${label}: vurgu sözcüğü italik olmamalı`);
    assert.match(info.titleFont, /Inter/i, `${label}: Inter tipografisi kullanılmalı`);
    assert.equal(info.sahneBarCount, 0, `${label}: gm-home-sahne-bar olmamalı`);
    assert.equal(info.starterBarCount, 0, `${label}: gm-ac-starter olmamalı`);
    assert.equal(info.guideHintCount, 0, `${label}: gm-home-guide-hint olmamalı`);
    assert.equal(info.readyStripCount, 0, `${label}: ag-ready-strip olmamalı`);
    assert.equal(info.policyInComposer, 0, `${label}: prompt içinde ag-policy-pill olmamalı`);
    assert.equal(info.overflow, false, `${label}: yatay taşma olmamalı`);
  };

  await js("window.GitmappAppearance?.setPreference?.('dark')");
  await wait(120);
  await checkHome("Home dark 1440");

  await js("window.GitmappAppearance?.setPreference?.('light')");
  await wait(120);
  await checkHome("Home light 1440");

  await js("window.GitmappAppearance?.setPreference?.('dark')");
  await wait(120);

  // 2) Stüdyo Başlangıcı (#studio @ 1440x900 dark & light)
  await js("document.querySelector('.gm-top-tabs button[data-mode=\"studio\"]').click()");
  await until("document.querySelector('.studio-room-start textarea.gta')");

  const checkStudio = async (label, mobile = false) => {
    const info = await js(`(() => {
      const h1 = document.querySelector('.studio-room-welcome h1');
      const span = h1?.querySelector('span, em');
      const light = document.querySelector('.studio-room-start .gm-home-light');
      const lightStyle = light ? getComputedStyle(light) : null;
      const veilGlow = document.querySelector('.oti-night-veil.is-active .oti-veil-glow');
      const glowStyle = veilGlow ? getComputedStyle(veilGlow) : null;
      const lightRect = veilGlow ? veilGlow.getBoundingClientRect() : { width: 0, height: 0 };
      const form = document.querySelector('.studio-room-start form.gbox.prompt-shell');
      const foldCount = document.querySelectorAll('.gm-studio-inspire-fold').length;
      const modelBtn = document.querySelector('.studio-room-start .model-choice-button');
      return {
        lightDisplay: lightStyle?.display || 'none',
        lightHeight: Math.round(lightRect.height),
        lightWidth: Math.round(lightRect.width),
        lightBg: glowStyle?.backgroundImage || '',
        h1Style: h1 ? getComputedStyle(h1).fontStyle : '',
        h1Font: h1 ? getComputedStyle(h1).fontFamily : '',
        spanStyle: span ? getComputedStyle(span).fontStyle : 'normal',
        eyebrowCount: document.querySelectorAll('.studio-room-start .ag-welcome-eyebrow').length,
        subCount: document.querySelectorAll('.studio-room-start .ag-welcome-sub').length,
        flowGuideCount: document.querySelectorAll('.studio-room-start .gm-studio-flow-guide').length,
        readyStripCount: document.querySelectorAll('.ag-ready-strip').length,
        policyInForm: form ? form.querySelectorAll('.ag-policy-pill').length : -1,
        foldCount,
        hasModelBtn: Boolean(modelBtn),
        modelWidth: modelBtn ? Math.round(modelBtn.getBoundingClientRect().width) : 0,
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      };
    })()`);
    assert.notEqual(info.lightDisplay, "none", `${label}: Stüdyo .gm-home-light DOM'da ve display!==none olmalı`);
    assert.ok(info.lightHeight > 100 && info.lightWidth > 200, `${label}: Stüdyo ışık süzmesi alanı (${info.lightWidth}x${info.lightHeight})`);
    assert.match(info.lightBg, /radial-gradient/, `${label}: Stüdyo arka plan parıltısı olmalı`);
    assert.equal(info.h1Style, "normal", `${label}: Stüdyo başlığı italik olmamalı`);
    assert.equal(info.spanStyle, "normal", `${label}: Stüdyo vurgu sözcüğü italik olmamalı`);
    assert.match(info.h1Font, /Inter/i, `${label}: Stüdyo Inter kullanılmalı`);
    assert.equal(info.eyebrowCount, 0, `${label}: .ag-welcome-eyebrow olmamalı`);
    assert.equal(info.subCount, 0, `${label}: .ag-welcome-sub olmamalı`);
    assert.equal(info.flowGuideCount, 0, `${label}: .gm-studio-flow-guide başlangıçta olmamalı`);
    assert.equal(info.readyStripCount, 0, `${label}: .ag-ready-strip olmamalı`);
    assert.equal(info.policyInForm, 0, `${label}: Stüdyo promptunda .ag-policy-pill olmamalı`);
    assert.equal(info.foldCount, 0, `${label}: ilham galerisi sade başlangıçta olmamalı`);
    if (mobile && info.hasModelBtn) {
      assert.ok(info.modelWidth >= 48, `${label}: model seçici ezilmemeli (width=${info.modelWidth})`);
    }
    assert.equal(info.overflow, false, `${label}: yatay taşma olmamalı`);
  };

  await checkStudio("Studio dark 1440");
  await js("window.GitmappAppearance?.setPreference?.('light')");
  await wait(120);
  await checkStudio("Studio light 1440");
  await js("window.GitmappAppearance?.setPreference?.('dark')");
  await wait(120);

  // 3) Sohbet (#chat @ 1440x900)
  await js("document.querySelector('.gm-top-tabs button[data-mode=\"sohbet\"]').click()");
  await until("document.querySelector('.cp:not([hidden]) .cp-hello h1')");
  const chatDesktop = await js(`(() => {
    const h1 = document.querySelector('.cp .cp-hello h1');
    const span = h1?.querySelector('span, em');
    const box = document.querySelector('.cp .cp-box');
    return {
      h1Style: h1 ? getComputedStyle(h1).fontStyle : '',
      spanStyle: span ? getComputedStyle(span).fontStyle : 'normal',
      eyebrowCount: document.querySelectorAll('.cp .ag-welcome-eyebrow').length,
      subCount: document.querySelectorAll('.cp .ag-welcome-sub').length,
      readyStripCount: document.querySelectorAll('.ag-ready-strip').length,
      policyInBox: box ? box.querySelectorAll('.ag-policy-pill').length : -1,
      guidePills: document.querySelectorAll('.cp .gm-chat-guide-pill').length,
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
    };
  })()`);
  assert.equal(chatDesktop.h1Style, "normal", "Sohbet başlığı italik olmamalı");
  assert.equal(chatDesktop.spanStyle, "normal", "Sohbet vurgu sözcüğü italik olmamalı");
  assert.equal(chatDesktop.eyebrowCount, 0, "Sohbette .ag-welcome-eyebrow olmamalı");
  assert.equal(chatDesktop.subCount, 0, "Sohbette .ag-welcome-sub olmamalı");
  assert.equal(chatDesktop.readyStripCount, 0, "Sohbette .ag-ready-strip olmamalı");
  assert.equal(chatDesktop.policyInBox, 0, "Sohbet promptunda .ag-policy-pill olmamalı");
  assert.equal(chatDesktop.guidePills, 0, "Sohbet tertemiz olmalı (rehber kartı olmamalı)");
  assert.equal(chatDesktop.overflow, false, "Sohbet 1440px yatay taşma olmamalı");

  // 3b) Masaüstü (1440x900) 4 kare Üst Menü düğmesi açılıp kapanmalı, sıfır çalışma hatası
  await js("document.querySelector('.work-bar .gm-top-menu-btn').click()");
  await until("document.querySelector('#gm-top-drawer [aria-label=\"Gitmapp Sahne\"]')");
  const desktopDrawerOpen = await js(`(() => {
    const drawer = document.getElementById('gm-top-drawer');
    const sahne = drawer?.querySelector('[aria-label="Gitmapp Sahne"]');
    const rect = drawer?.getBoundingClientRect();
    return Boolean(drawer && sahne && rect && rect.width > 200 && rect.height > 150);
  })()`);
  assert.equal(desktopDrawerOpen, true, "1440px üst menü çekmecesi Sahne düğmeleriyle açılmalı");
  await js("document.querySelector('#gm-top-drawer button[aria-label=\"Üst menüyü kapat\"]').click()");
  await until("!document.getElementById('gm-top-drawer')");

  // 4) Mobil & Dar Ekranlar (390x844 ve 360x780)
  for (const [w, h] of [[390, 844], [360, 780]]) {
    await cdp("Emulation.setDeviceMetricsOverride", { width: w, height: h, mobile: true, deviceScaleFactor: 2 });
    await cdp("Page.navigate", { url: `${siteUrl}/#ana` });
    await until("document.getElementById('home-reference-title')");
    await js("Promise.all([...document.querySelectorAll('.view-in')].flatMap(el => (el.getAnimations?.() || []).map(a => a.finished)))");
    await wait(60);
    await checkHome(`Home mobile ${w}x${h}`, true);

    await js("document.querySelector('.gm-top-tabs button[data-mode=\"studio\"]').click()");
    await until("document.querySelector('.studio-room-start textarea.gta')");
    await js("Promise.all([...document.querySelectorAll('.view-in')].flatMap(el => (el.getAnimations?.() || []).map(a => a.finished)))");
    await wait(120);
    await checkStudio(`Studio mobile ${w}x${h}`, w === 390);
  }

  // 5) iPad Yatay (1024x768, .ios sınıfı): üst bar bulanıklıksız/en üstte, kök renkler eşit, sol menü başlığıyla hizalı ve 4 kare düğmesi hatasız
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1024, height: 768, mobile: false, deviceScaleFactor: 2 });
  await cdp("Page.navigate", { url: `${siteUrl}/#ana` });
  await until("document.getElementById('home-reference-title')");
  await js("document.documentElement.classList.add('ios'); window.GitmappAppearance?.setPreference?.('dark'); document.querySelector('.desktop-nav-rail button[aria-label=\"Sol menüyü aç\"]')?.click();");
  await until("document.querySelector('#workspace-navigation .thread-head button')?.getBoundingClientRect().width > 0");
  await wait(120);

  const inspectIpad = async (modeLabel, expectedRgb) => {
    const info = await js(`(() => {
      const guard = document.querySelector('.gm-ios-top-guard');
      const gs = guard ? getComputedStyle(guard) : null;
      const bs = getComputedStyle(document.body);
      const wb = document.querySelector('.main > .work-bar');
      const ws = wb ? getComputedStyle(wb) : null;
      const menuBtn = wb?.querySelector('.gm-top-menu-btn');
      const sideHeadBtn = document.querySelector('#workspace-navigation .thread-head button');
      const mRect = menuBtn?.getBoundingClientRect();
      const sRect = sideHeadBtn?.getBoundingClientRect();
      return {
        guardDisplay: gs?.display,
        guardPos: gs?.position,
        guardTop: gs?.top,
        guardHeight: gs?.height,
        guardPtr: gs?.pointerEvents,
        guardBg: gs?.backgroundColor,
        bodyBg: bs.backgroundColor,
        bodyBgImg: bs.backgroundImage,
        wbBackdrop: ws?.backdropFilter,
        wbWebkitBackdrop: ws?.webkitBackdropFilter,
        wbFilter: ws?.filter,
        wbOpacity: ws?.opacity,
        wbZ: Number(ws?.zIndex || 0),
        wbPadTop: parseFloat(ws?.paddingTop || '0'),
        menuTop: mRect && mRect.width > 0 ? Math.round(mRect.top) : null,
        sideTop: sRect && sRect.width > 0 ? Math.round(sRect.top) : null,
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      };
    })()`);
    assert.equal(info.guardDisplay, "block", `${modeLabel}: .gm-ios-top-guard etkin olmalı`);
    assert.equal(info.guardPos, "fixed", `${modeLabel}: .gm-ios-top-guard fixed olmalı`);
    assert.equal(info.guardTop, "0px", `${modeLabel}: .gm-ios-top-guard top 0 olmalı`);
    assert.equal(info.guardHeight, "12px", `${modeLabel}: .gm-ios-top-guard height 12px olmalı`);
    assert.equal(info.guardPtr, "none", `${modeLabel}: .gm-ios-top-guard pointer-events none olmalı`);
    assert.equal(info.guardBg, expectedRgb, `${modeLabel}: .gm-ios-top-guard arka planı uyumlu olmalı`);
    assert.equal(info.bodyBg, expectedRgb, `${modeLabel}: body arka planı kök renkle eşleşmeli`);
    assert.equal(info.bodyBgImg, "none", `${modeLabel}: body üzerinde gradyan kalıntısı olmamalı`);
    assert.equal(info.wbBackdrop, "none", `${modeLabel}: .work-bar backdrop-filter none olmalı`);
    assert.equal(info.wbFilter, "none", `${modeLabel}: .work-bar filter none olmalı`);
    assert.equal(info.wbOpacity, "1", `${modeLabel}: .work-bar opacity 1 olmalı`);
    assert.ok(info.wbZ >= 42, `${modeLabel}: .work-bar z-index >= 42 olmalı (${info.wbZ})`);
    assert.ok(info.wbPadTop >= 12, `${modeLabel}: .work-bar padding-top >= 12px olmalı (${info.wbPadTop})`);
    if (info.menuTop !== null && info.sideTop !== null) {
      assert.ok(Math.abs(info.menuTop - info.sideTop) <= 4, `${modeLabel}: üst bar (${info.menuTop}px) ve sol menü (${info.sideTop}px) dikey hizalı olmalı`);
    }
    assert.equal(info.overflow, false, `${modeLabel}: yatay taşma olmamalı`);
  };

  await inspectIpad("iPad 1024 dark", "rgb(18, 18, 20)"); // v9.30.1 antrasit
  await js("window.GitmappAppearance?.setPreference?.('light')");
  await wait(120);
  await inspectIpad("iPad 1024 light", "rgb(255, 255, 255)"); // v9.30.1 beyaz
  await js("window.GitmappAppearance?.setPreference?.('dark')");
  await wait(100);

  await js("document.querySelector('.work-bar .gm-top-menu-btn').click()");
  await until("document.querySelector('#gm-top-drawer [aria-label=\"Gitmapp Sahne\"]')");
  await js("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))");
  await until("!document.getElementById('gm-top-drawer')");

  assert.deepEqual(pageErrors, [], "Tarayıcıda çalışma hatası olmamalı");
});
