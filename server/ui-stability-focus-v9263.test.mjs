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

const MODIFIED_ASSETS_V9263 = [
  "catalog/conversation-shell.css",
  "catalog/unified-workspace.css",
  "catalog/ambient-motion.css",
  "spectrum/antigravity-dna.css",
  "spectrum/element-tools.css",
  "spectrum/agent-mobile-3d.css",
  "spectrum/touch-gestures.js",
  "spectrum/home-3d.css",
  "spectrum/studio-eight.css",
  "spectrum/creator-gallery.css",
  "spectrum/unified.css",
  "spectrum/download-legal.css",
  "spectrum/visual-guide.css",
];

function findChrome() {
  return process.env.GIT8_CHROMIUM || [
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/opt/google/chrome/chrome",
  ].find((p) => existsSync(p));
}

test("v9.26.3 statik sözleşme: odak halkası izolasyonu, pencere kilidi, K2b ve dokunmatik geçiş temizliği", () => {
  const read = (rel) => readFileSync(join(ROOT, rel), "utf8");
  const idx = read("index.html");
  const dnaCss = read("spectrum/antigravity-dna.css");
  const unifiedCss = read("spectrum/unified.css");
  const eightCss = read("spectrum/studio-eight.css");
  const elementCss = read("spectrum/element-tools.css");
  const creatorCss = read("spectrum/creator-gallery.css");
  const home3dCss = read("spectrum/home-3d.css");
  const ambientCss = read("catalog/ambient-motion.css");
  const shellCss = read("catalog/conversation-shell.css");
  const wsCss = read("catalog/unified-workspace.css");
  const gesturesJs = read("spectrum/touch-gestures.js");
  const dlCss = read("spectrum/download-legal.css");
  const am3Css = read("spectrum/agent-mobile-3d.css");
  const vgCss = read("spectrum/visual-guide.css");

  assert.match(idx, /const VERSION="9\.(?:27\.[2-9]|27\.\d{2,}|2[89]\.\d+|[3-9]\d\.\d+)";/);
  assert.match(idx, /\{v:"9\.27\.2",date:"2026-12-18",items:\[/);
  for (const rel of MODIFIED_ASSETS_V9263) {
    const escaped = rel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(
      idx,
      new RegExp(`${escaped}\\?v=9\\.(?:27\\.[2-9]|27\\.\\d{2,}|2[89]\\.\\d+|[3-9]\\d\\.\\d+)`),
      `${rel} için ?v>=9.27.2 index.html içinde bulunmalı`
    );
  }

  new Function(gesturesJs);
  assert.doesNotMatch(
    gesturesJs,
    /target\?\.closest\?\.\(\s*["'][^"']*\.view-in[^"']*["']\s*\)/,
    "touch-gestures.js .view-in üzerinde tek parmak sayfa kaydırma bağlamamalı"
  );
  assert.doesNotMatch(
    gesturesJs,
    /closest\?\.\(\s*["']\.ws-msgs["']\s*\)/,
    "touch-gestures.js .ws-msgs üzerinde tek parmak sayfa kaydırma bağlamamalı"
  );

  const home3dViewSection = home3dCss.slice(0, home3dCss.indexOf(".sv-gallery"));
  assert.doesNotMatch(home3dViewSection, /perspective\(|rotateX\(/, "home-3d.css içinde .view-in üzerinde 3D dönüşüm olmamalı");
  assert.doesNotMatch(ambientCss, /@keyframes gm-open\{[^}]*transform:/, "ambient-motion.css gm-open dönüşüm tutmamalı");
  assert.doesNotMatch(dnaCss, /\.app\.work-shell\s*>\s*\.main\s*\{[^}]*contain:\s*layout/i, "antigravity-dna.css içinde .main layout containment taşımamalı");
  assert.doesNotMatch(unifiedCss, /\.app\.work-shell\s*>\s*\.main\{[^}]*contain:\s*layout/i, "unified.css içinde .main layout containment taşımamalı");
  assert.doesNotMatch(unifiedCss, /(?:#root|\.app\.work-shell|\.work-shell\s+\.main)[^{]*\{[^}]*overflow\s*:\s*clip/i, "unified.css kabuk katmanlarında loading=lazy preload için overflow:clip kullanmamalı");
  assert.doesNotMatch(shellCss, /(?:#root|\.app\.work-shell|\.work-shell\s+\.main)[^{]*\{[^}]*overflow\s*:\s*clip/i, "conversation-shell.css kabuk katmanlarında loading=lazy preload için overflow:clip kullanmamalı");

  for (const [label, src] of [
    ["unified.css", unifiedCss],
    ["studio-eight.css", eightCss],
    ["element-tools.css", elementCss],
    ["creator-gallery.css", creatorCss],
    ["home-3d.css", home3dCss],
    ["ambient-motion.css", ambientCss],
    ["conversation-shell.css", shellCss],
    ["unified-workspace.css", wsCss],
    ["download-legal.css", dlCss],
    ["agent-mobile-3d.css", am3Css],
    ["visual-guide.css", vgCss],
  ]) {
    assert.doesNotMatch(
      src,
      /border-(?:left|inline-start)(?:-width)?\s*:\s*[2-9](?:\.\d+)?px/i,
      `${label} içinde K2b >= 2px sol çizgi olmamalı`
    );
  }

  assert.doesNotMatch(
    unifiedCss,
    /#root\s+\.app\.work-shell\s+:is\(button,a,input,textarea,select\):focus-visible\{[^}]*!important/,
    "unified.css tekil kontrol odak kuralında !important zorlaması olmamalı"
  );
  assert.match(unifiedCss, /:focus-visible\{outline:0;box-shadow:[^}]*var\(--spectrum-focus/, "Bağımsız kontrollerde :focus-visible renk ışımasıyla korunmalı (v9.38.0 renk anayasası)");
  assert.match(unifiedCss, /:is\(:focus,:focus-visible\)\{outline:0!important/, "Birleşik alan içindeki input/textarea odak çerçevesi kapatılmalı");
  assert.match(unifiedCss, /@media\(forced-colors:active\)/, "Zorunlu yüksek kontrast (:forced-colors) desteği bulunmalı");
});

const chrome = findChrome();
test("v9.26.3 Chrome E2E: iç odak çerçevesi sıfır, bölümler sabit, iPad dokunmatik kaydırma ve çoklu görünüm taşmasız", { skip: !chrome, timeout: 150000 }, async (t) => {
  const testUser = {
    id: "u-test-1",
    name: "Test Kullanıcısı",
    nickname: "Test",
    email: "test@gitmapp.test",
    role: "user",
    credits: 100,
  };
  const sampleIdeas = [
    {
      identity: "idea-1",
      title: "Odak Seansı ve Pomodoro Takipçisi",
      category: "Yazılım & Araç",
      layout: "arac",
      accent: "#60a5fa",
      goal: "Günlük derin çalışma bloklarını ve alışkanlık zincirlerini yönet.",
      source: "GitHub",
      signal: 148,
      screens: ["Odak Sayacı", "Zincir Takibi", "Özet"],
    },
    {
      identity: "idea-2",
      title: "Saha Müşteri Ziyaret ve Teklif Paneli",
      category: "İş & Yönetim",
      layout: "is",
      accent: "#34d399",
      goal: "Ziyaret rotalarını, notları ve hızlı teklifleri tek ekranda topla.",
      source: "GitHub",
      signal: 92,
      screens: ["Bugün", "Teklif", "Rapor"],
    },
  ];

  const web = http.createServer((req, res) => {
    const clean = (req.url || "/").split("?")[0];
    if (clean === "/config.js") {
      res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
      res.end(`window.GMS_CONFIG = { api: "http://127.0.0.1:${web.address().port}" };\n`);
      return;
    }
    if (clean === "/api/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, ai: true, providers: { gitmapp: true } }));
      return;
    }
    if (clean === "/api/auth/me") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ user: testUser }));
      return;
    }
    if (clean === "/api/models" || clean === "/api/ai/models") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        ok: true,
        models: [{ id: "gopilot", label: "Gopilot" }],
        defaultProvider: "gitmapp",
        byok: [],
      }));
      return;
    }
    if (clean === "/api/discovery/daily-ideas") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ enabled: true, ideas: sampleIdeas }));
      return;
    }
    if (clean.startsWith("/api/")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        ok: true,
        apps: [],
        items: [],
        entries: [],
        libs: [],
        rules: [],
        logs: [],
        orders: [],
        agents: [],
        skills: [],
        threads: [],
        folders: [],
        releases: [],
        artifacts: [],
        models: [],
        user: testUser,
      }));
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

  const profile = mkdtempSync(join(tmpdir(), "gm-v9263-chrome-"));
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
  const clickAt = async (x, y) => {
    await cdp("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
    await cdp("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
  };

  await cdp("Runtime.enable");
  await cdp("Page.enable");
  await cdp("Page.addScriptToEvaluateOnNewDocument", {
    source: "try{localStorage.setItem('gms_tok',JSON.stringify('v9263-test-token'))}catch{}",
  });

  const siteUrl = `http://127.0.0.1:${web.address().port}`;
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, mobile: false, deviceScaleFactor: 1 });
  await cdp("Page.navigate", { url: `${siteUrl}/#ana` });
  await until("document.getElementById('home-reference-title') || document.querySelector('dialog.gm8-entry .gm8-start')");
  await js("document.querySelector('dialog.gm8-entry .gm8-start')?.click()");
  await until("document.getElementById('home-reference-title') && !document.querySelector('dialog.gm8-entry[open]')");

  // 1) Odak çerçevesi kontrolü: Ana sayfa, Stüdyo, Sohbet, Kreatör ve tüm görünür bileşik arama/istem alanları
  const checkCompositeFocus = async (label, selector, withAutoPrompt = false) => {
    await until(`document.querySelector(${JSON.stringify(selector)})`, `${label} alanı bulunamadı`);
    const rect = await js(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      el.scrollIntoView({ block: 'center', inline: 'nearest' });
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.left + Math.min(24, r.width / 2)), y: Math.round(r.top + Math.min(20, r.height / 2)) };
    })()`);
    await clickAt(rect.x, rect.y);
    if (withAutoPrompt) {
      await js(`(() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        el.value = 'Derin odak seansları, Pomodoro sayacı, günlük alışkanlık zinciri ve öncelik matrisi barındıran, dikkat dağıtmayan modern bir kişisel üretkenlik uygulaması yap.';
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.focus();
      })()`);
    }
    const st = await js(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      const cs = getComputedStyle(el);
      const wrap = el.closest('.home-reference-composer,.prompt-editor,form.gbox,.cp-box,.creator-input,.sbox,.conn-q,.pj-q,.tool-search,.erp-q,.gcc-search,.skm-q,.skl-q,.gm-envato-search,.ag-disc-search,.radar-search-field,.gm-sfs-search,.spectrum-side-search-field,.ks-field,.gm8-find,.ag-st-search,.ag-rp-composer,.ag-web-url');
      return {
        isActive: document.activeElement === el,
        focusVisible: el.matches(':focus-visible'),
        outlineStyle: cs.outlineStyle,
        outlineWidth: cs.outlineWidth,
        wrapFocusWithin: wrap ? wrap.matches(':focus-within') : null,
      };
    })()`);
    assert.equal(st.isActive, true, `${label}: alan odaklanmalı`);
    assert.ok(
      st.outlineStyle === "none" || st.outlineWidth === "0px",
      `${label}: iç alanda odak çerçevesi olmamalı (got ${st.outlineStyle} ${st.outlineWidth})`
    );
    if (st.wrapFocusWithin !== null) {
      assert.equal(st.wrapFocusWithin, true, `${label}: dış kapsül :focus-within durumuna geçmeli`);
    }
  };

  for (const theme of ["dark", "light"]) {
    await js(`window.GitmappAppearance?.setPreference?.(${JSON.stringify(theme)})`);
    await wait(80);
    await checkCompositeFocus(`#ana-${theme}`, ".home-reference-composer textarea", true);
  }
  // Klavye Tab ile bağımsız düğmede :focus-visible korunduğunu doğrula
  await cdp("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
  await cdp("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
  await wait(40);
  const tabTarget = await js(`(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return null;
    const cs = getComputedStyle(el);
    return { tag: el.tagName, focusVisible: el.matches(':focus-visible'), outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth, boxShadow: cs.boxShadow };
  })()`);
  assert.ok(tabTarget && tabTarget.tag !== "BODY", "Klavye Tab odağı sonraki kontrole geçmeli");
  if (tabTarget.focusVisible) {
    // v9.38.0 Renk anayasası: odak çerçeveyle değil, yumuşak renk ışımasıyla görünür.
    assert.notEqual(tabTarget.boxShadow, "none", "Bağımsız kontrol klavye odağında renk ışıması görünmeli");
  }

  await js("dispatchEvent(new CustomEvent('gm:show-page',{detail:{view:'studio'}}))");
  await checkCompositeFocus("#studio", ".studio-room-start form.gbox.prompt-shell textarea.gta", true);

  await js("dispatchEvent(new CustomEvent('gm:show-page',{detail:{view:'chat',full:true}}))");
  await checkCompositeFocus("#chat", ".cp:not([hidden]) .cp-box textarea", true);

  await js("location.hash = '#kreator'");
  await checkCompositeFocus("#kreator", ".creator-input textarea", true);

  await js("location.hash = '#sablonlar'");
  await until("document.querySelector('.app[data-screen=\"sablonlar\"] .view-in')");
  await wait(120);
  const searchSel = await js(`(() => {
    const el = document.querySelector('.view-in :is(.sbox,.skm-q,.gcc-search,.ag-disc-search,.ks-field,.gm8-find) input');
    return el ? 'found' : '';
  })()`);
  if (searchSel) {
    await checkCompositeFocus("#sablonlar-search", ".view-in :is(.sbox,.skm-q,.gcc-search,.ag-disc-search,.ks-field,.gm8-find) input");
  }

  // Oti yan panel istem alanı odak çerçevesi kontrolü
  const hasOtiTrigger = await js("Boolean(document.querySelector('.work-bar .gm-dot-trigger'))");
  if (hasOtiTrigger) {
    await js("window.dispatchEvent(new CustomEvent('gm:dot-open', { detail: { panel: 'chat', layout: 'chat' } }))");
    await until("document.querySelector('.gm-dot .gm-dot-composer textarea')");
    await checkCompositeFocus("Oti-composer", ".gm-dot .gm-dot-composer textarea", true);
    await cdp("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await cdp("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await js("document.querySelector('.gm-dot button[aria-label*=\"Kapat\"], .gm-dot button[aria-label*=\"Küçült\"]')?.click()");
    await wait(80);
  }

  // 2) iPad 1000x698 Keşfet (#magaza) ve dokunmatik sürüklemede sayfa geçişi engeli
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1000, height: 698, mobile: true, deviceScaleFactor: 2 });
  await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await js("location.hash = '#magaza'");
  await until("document.querySelector('.app[data-screen=\"magaza\"] .gm-gmapp-banner, .app[data-screen=\"magaza\"] .gm-es-discover-stage')");
  await js("Promise.all([...document.querySelectorAll('.view-in')].flatMap(el => (el.getAnimations?.() || []).map(a => a.finished)))");
  await wait(80);

  // Yatay/çapraz dokunma sürüklemesi .view-in içinde sayfa değişimi HUD'unu açmamalı ve kayma yaratmamalı
  await cdp("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 640, y: 420, id: 1 }] });
  await cdp("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 480, y: 460, id: 1 }] });
  await wait(40);
  const duringDrag = await js(`(() => {
    const hud = document.querySelector('.gm-gesture-hud');
    const viewIn = document.querySelector('.view-in');
    return {
      hudOn: hud?.dataset?.on || '0',
      screen: document.querySelector('.app')?.dataset?.screen || '',
      scrollLeft: viewIn?.scrollLeft || 0,
      transform: viewIn ? getComputedStyle(viewIn).transform : '',
    };
  })()`);
  await cdp("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await wait(60);
  assert.notEqual(duringDrag.hudOn, "1", "iPad Keşfet içerik alanında sürükleme sayfa geçişi HUD açmamalı");
  assert.equal(duringDrag.screen, "magaza", "iPad Keşfet içerik sürüklemesi başka sayfaya atmamalı");
  assert.equal(duringDrag.scrollLeft, 0, "iPad Keşfet .view-in yatay kaymamalı");
  assert.equal(duringDrag.transform, "none", ".view-in üzerinde kalıcı 3B dönüşüm olmamalı");

  await cdp("Emulation.setTouchEmulationEnabled", { enabled: false });

  // 3) Mobil 390x844 #ana sabit alt prompt çubuğu testi
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, mobile: true, deviceScaleFactor: 2 });
  await js("location.hash = '#ana'");
  await until("document.querySelector('.app[data-screen=\"ana\"] .gm-composer-shell')");
  await js("Promise.all([...document.querySelectorAll('.view-in')].flatMap(el => (el.getAnimations?.() || []).map(a => a.finished)))");
  await wait(80);
  const mobHome = await js(`(() => {
    const v = document.querySelector('.view-in');
    const c = document.querySelector('.gm-composer-shell');
    const before = c.getBoundingClientRect().bottom;
    v.scrollTop = 120;
    const after = c.getBoundingClientRect().bottom;
    return {
      winH: window.innerHeight,
      before: Math.round(before),
      after: Math.round(after),
      pos: getComputedStyle(c).position,
      vTransform: getComputedStyle(v).transform,
    };
  })()`);
  // v9.50.6: ChatGPT Mobile düzeni — mobilde #ana istem kapsülü altta sabit durur ve kaydırmada yerinden oynamaz.
  assert.equal(mobHome.pos, "fixed", "Mobil #ana istemi altta sabit (fixed) olmalı");
  assert.equal(mobHome.vTransform, "none", "Mobil .view-in transform taşımamalı");
  assert.ok(mobHome.before >= mobHome.winH - 48, `Mobil istem ekranın altında sabit olmalı (${mobHome.before}/${mobHome.winH})`);
  assert.ok(Math.abs(mobHome.after - mobHome.before) <= 2, `Mobil istem kaydırmada sabit kalmalı (${mobHome.before} -> ${mobHome.after})`);

  // 4) Tüm ana rotalar x 3 ekran boyutunda kabuk kilidi & sıfır yatay taşma taraması
  const routes = [
    "ana", "studio", "magaza", "sablonlar", "temalar",
    "beceriler", "elementler", "baglantilar", "uygulamalarim",
    "kreator", "indir", "ekosistem", "otomasyon", "eylem", "chat"
  ];
  const viewports = [
    { name: "desktop-1440", width: 1440, height: 900, mobile: false, dpr: 1 },
    { name: "ipad-1000", width: 1000, height: 698, mobile: true, dpr: 2 },
    { name: "mobile-390", width: 390, height: 844, mobile: true, dpr: 2 },
  ];

  for (const vp of viewports) {
    await cdp("Emulation.setDeviceMetricsOverride", { width: vp.width, height: vp.height, mobile: vp.mobile, deviceScaleFactor: vp.dpr });
    for (const r of routes) {
      if (r === "chat") {
        await js("dispatchEvent(new CustomEvent('gm:show-page',{detail:{view:'chat',full:true}}))");
      } else {
        await js(`if (document.querySelector('.app')?.dataset?.screen === 'chat') { dispatchEvent(new CustomEvent('gm:show-page',{detail:{view:'studio'}})); }`);
        await js(`location.hash = '#' + ${JSON.stringify(r)}`);
      }
      await until(`document.querySelector('.app')?.dataset?.screen === ${JSON.stringify(r)}`, `${vp.name} #${r}`);
      await js("Promise.all([...document.querySelectorAll('.view-in')].flatMap(el => (el.getAnimations?.() || []).map(a => a.finished)))");
      await wait(60);
      const metrics = await js(`(() => {
        const htmlCs = getComputedStyle(document.documentElement);
        const bodyCs = getComputedStyle(document.body);
        const main = document.querySelector('.app.work-shell > .main');
        const mainCs = main ? getComputedStyle(main) : null;
        const activeSurface = ${JSON.stringify(r)} === 'chat'
          ? document.querySelector('.app.work-shell > .main > .cp:not([hidden])')
          : document.querySelector('.app.work-shell > .main > .view-in');
        const vin = document.querySelector('.app.work-shell > .main > .view-in');
        const vinCs = vin ? getComputedStyle(vin) : null;
        return {
          docOverflow: document.documentElement.scrollWidth - window.innerWidth,
          mainOverflow: main ? main.scrollWidth - main.clientWidth : 0,
          surfOverflow: activeSurface ? activeSurface.scrollWidth - activeSurface.clientWidth : 0,
          htmlOverscroll: htmlCs.overscrollBehavior,
          bodyOverscroll: bodyCs.overscrollBehavior,
          mainOverflowX: mainCs?.overflowX || '',
          vinOverscroll: vinCs?.overscrollBehavior || '',
          vinOverflowX: vinCs?.overflowX || '',
          vinTransform: vinCs?.transform || '',
        };
      })()`);
      assert.ok(metrics.docOverflow <= 1, `${vp.name} #${r}: belge yatay taşması (${metrics.docOverflow}px)`);
      assert.ok(metrics.mainOverflow <= 1, `${vp.name} #${r}: .main yatay taşması (${metrics.mainOverflow}px)`);
      assert.ok(metrics.surfOverflow <= 1, `${vp.name} #${r}: yüzey yatay taşması (${metrics.surfOverflow}px)`);
      assert.equal(metrics.htmlOverscroll, "none", `${vp.name} #${r}: html overscrollBehavior`);
      assert.equal(metrics.bodyOverscroll, "none", `${vp.name} #${r}: body overscrollBehavior`);
      assert.ok(metrics.mainOverflowX === "clip" || metrics.mainOverflowX === "hidden", `${vp.name} #${r}: .main overflowX`);
      assert.equal(metrics.vinOverscroll, "none", `${vp.name} #${r}: .view-in overscrollBehavior`);
      if (metrics.vinOverflowX) {
        assert.equal(metrics.vinOverflowX, "hidden", `${vp.name} #${r}: .view-in overflowX`);
      }
      assert.equal(metrics.vinTransform, "none", `${vp.name} #${r}: .view-in transform`);
    }
    await js("if (document.querySelector('.app')?.dataset?.screen === 'chat') { dispatchEvent(new CustomEvent('gm:show-page',{detail:{view:'studio'}})); }");
  }

  assert.deepEqual(pageErrors, [], "Tarayıcıda çalışma hatası olmamalı");
});
