import assert from "node:assert/strict";
import { mkdir, readFile, mkdtemp, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { extname, resolve, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";

const repo = fileURLToPath(new URL("../../", import.meta.url));
const chrome = process.env.GIT8_CHROMIUM || ["/usr/bin/google-chrome", "/usr/bin/chromium"].find(existsSync);
const outDir = process.env.V750_SHOT_DIR || "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/e737e9f6-7926-4adc-8872-3b36d3029a5c/scratch";
const read = p => readFile(resolve(repo, p), "utf8");

if (!chrome) {
  console.log("Chromium bulunamadı, v750 görsel kabul atlandı.");
  process.exit(0);
}

const page = await read("index.html");
const version = page.match(/const VERSION="([^"]+)"/)?.[1] || "7.5.0";
const baseFixture = (await read("tools/acceptance/v6280-fixture.js")).replace("6.28.0", version);

const dotFixtureMock = `
(() => {
  const prevFetch = window.fetch.bind(window);
  window.fetch = async (input, options = {}) => {
    const u = new URL(typeof input === "string" ? input : input.url, location.href);
    const p = u.pathname;
    if (p.startsWith("/api/dot/") || p.startsWith("/api/admin/dot/")) {
      const isAdm = p.startsWith("/api/admin/");
      if (p.endsWith("/state")) {
        return new Response(JSON.stringify({
          persona: isAdm ? "git" : "dot",
          engine: { persona: isAdm ? "git" : "dot", provider: "gemini", model: "gemini-2.5-pro", label: "Gemini 4 Live" },
          voiceEngine: "gemini-4-live",
          messages: [
            { id: "m-1", role: "assistant", channel: "text", text: isAdm ? "Yönetim modu hazır. Filo, Core Agent ve Stüdyo durumunu tek yerden yönetebilirsin." : "Merhaba, Stüdyo veya ekranlar hakkında ne istersen sesle ya da yazarak söyleyebilirsin.", at: Date.now() - 2000 }
          ],
          work: null,
          voice: true,
          voiceProviders: { geminiLive: true, openaiRealtime: false },
          tts: true,
          myApps: [{ id: "saved-app", title: "Forma mağaza" }],
          recommendedSkills: [],
          reminders: []
        }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (p.endsWith("/context")) {
        return new Response(JSON.stringify({
          persona: isAdm ? "git" : "dot",
          context: {
            persona: isAdm ? "git" : "dot",
            coordinator: { engine: "gemini-4-live", label: "Gemini 4 Live" },
            capabilities: { skillsCatalogCount: 24, connectors: { github: true, hostinger: false } }
          }
        }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (p.endsWith("/notices")) {
        return new Response(JSON.stringify({ notices: [] }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      return new Response(JSON.stringify({ ok: true, items: [], notes: [] }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    return prevFetch(input, options);
  };
})();
`;

const fixture = baseFixture + "\n" + dotFixtureMock;
const rootHTML = (process.env.GIT8_CDN_DIR ? page.replace(/https:\/\/unpkg.com\/[^"]+\//g, "/vendor/") : page)
  .replace(/<link[^>]+fonts\.(googleapis|gstatic)[^>]+>/g, "")
  .replace("</head>", "<style>#qa-controls{display:none!important}</style></head>");

const mime = {
  ".css": "text/css",
  ".js": "application/javascript",
  ".html": "text/html",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".png": "image/png"
};

const web = createServer(async (req, res) => {
  try {
    const p = new URL(req.url, "http://localhost").pathname;
    const file = resolve(repo, "." + p);
    if ((p !== "/" && !file.startsWith(repo)) || p === "/sw.js") throw Error("bad");
    const body = p === "/" ? rootHTML
      : p === "/config.js" ? fixture
      : (p.startsWith("/vendor/") && process.env.GIT8_CDN_DIR) ? await readFile(resolve(process.env.GIT8_CDN_DIR, basename(p)))
      : await readFile(file);
    res.writeHead(200, { "Content-Type": p === "/" ? "text/html; charset=utf-8" : mime[extname(file)] || "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end();
  }
});

const profile = await mkdtemp(resolve(tmpdir(), "gitmapp-v750-"));
await mkdir(outDir, { recursive: true });
web.listen(0, "127.0.0.1");
await once(web, "listening");

const proc = spawn(chrome, [
  "--headless=new",
  "--disable-dev-shm-usage",
  "--disable-gpu",
  "--no-first-run",
  "--no-default-browser-check",
  "--user-data-dir=" + profile,
  "--remote-debugging-port=0",
  "about:blank"
], { stdio: ["ignore", "ignore", "pipe"] });

let startup = "";
proc.stderr.on("data", b => { if (startup.length < 1600) startup += b.toString().slice(0, 500); });

const cleanup = async () => {
  try { proc.kill(); } catch { }
  try { web.closeAllConnections(); web.close(); } catch { }
  await Promise.race([once(proc, "exit"), wait(1000)]);
  await rm(profile, { recursive: true, force: true, maxRetries: 4 });
};

try {
  let port;
  for (let i = 0; i < 280 && !port && proc.exitCode === null; i++) {
    await wait(100);
    try { port = Number((await readFile(resolve(profile, "DevToolsActivePort"), "utf8")).split("\n")[0]); } catch { }
  }
  assert.ok(port, "Chromium DevTools portu açılamadı: " + startup);

  const tabs = await (await fetch("http://127.0.0.1:" + port + "/json/list")).json();
  const ws = new WebSocket(tabs.find(t => t.type === "page").webSocketDebuggerUrl);
  await once(ws, "open");

  const pending = new Map();
  const errors = [];
  let id = 0;
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.method === "Runtime.exceptionThrown") {
      const d = m.params.exceptionDetails;
      errors.push((d.exception?.description || d.text).slice(0, 400));
    }
    if (pending.has(m.id)) {
      const cb = pending.get(m.id);
      pending.delete(m.id);
      cb(m);
    }
  };
  const call = (method, params = {}) => new Promise((ok, bad) => {
    pending.set(++id, m => m.error ? bad(Error(m.error.message)) : ok(m.result));
    ws.send(JSON.stringify({ method, params, id }));
  });
  const js = async expression => {
    const r = await call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const until = async expr => {
    for (let i = 0; i < 150; i++) {
      if (await js("Boolean(" + expr + ")")) return;
      await wait(100);
    }
    throw Error("Timeout waiting for: " + expr + " | errors: " + JSON.stringify(errors));
  };
  const saveShot = async (filename) => {
    const res = await call("Page.captureScreenshot", { format: "png" });
    await writeFile(resolve(outDir, filename), Buffer.from(res.data, "base64"));
  };

  await call("Runtime.enable");
  await call("Page.enable");
  await call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });

  // 1) Desktop 1440x900 Dark: Home + Unified Live Trigger + Docked Assistant + Toast + Focus Ring
  await call("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, mobile: false, deviceScaleFactor: 1 });
  await call("Page.navigate", { url: "http://127.0.0.1:" + web.address().port + "/#ana" });
  await until("document.querySelector('#dot-controls .gm-live-trigger')");
  await wait(300);

  const topbarCheck = await js(`(()=>{
    window.GitmappAppearance?.setPreference?.("dark");
    return {
      triggerCount: document.querySelectorAll('#dot-controls .gm-live-trigger').length,
      gitTriggers: document.querySelectorAll('.gm-git-trigger').length,
      wakeToggles: document.querySelectorAll('.gm-wake-toggle').length,
      overflow: document.documentElement.scrollWidth - window.innerWidth
    };
  })()`);
  assert.equal(topbarCheck.triggerCount, 1);
  assert.equal(topbarCheck.gitTriggers, 0);
  assert.equal(topbarCheck.wakeToggles, 0);
  assert.equal(topbarCheck.overflow, 0);

  // Focus outer prompt textarea and assert ZERO double focus outline
  const homeFocusCheck = await js(`(()=>{
    const ta = document.querySelector('.home-reference-composer textarea');
    if (!ta) return { missing: true };
    ta.focus();
    const cs = getComputedStyle(ta);
    return { outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth };
  })()`);
  assert.ok(homeFocusCheck.outlineStyle === "none" || homeFocusCheck.outlineWidth === "0px", "Home textarea double focus: " + JSON.stringify(homeFocusCheck));

  // Open unified companion via single trigger
  await js("document.querySelector('#dot-controls .gm-live-trigger').click()");
  await until("document.querySelector('.gm-dot.is-docked') && document.querySelector('.gm-dot-head h2')");
  await wait(250);

  // Trigger toast while docked & check bounds + assistant panel structure
  await js(`(() => {
    window.dispatchEvent(new CustomEvent("gm:toast", { detail: "Bağlantı doğrulandı · Gemini 4 Live hazır" }));
  })()`);
  await until("document.querySelector('.toast')");
  await wait(220);

  const panelAndToast = await js(`(()=>{
    const ta = document.querySelector('.gm-dot-composer textarea');
    ta?.focus();
    const taStyle = ta ? getComputedStyle(ta) : null;
    const beforeBg = getComputedStyle(document.querySelector('.gm-dot'), '::before').backgroundImage;
    const footer = document.querySelector('.gm-dot-realtime-footer');
    const toastEl = document.querySelector('.toast');
    const dotEl = document.querySelector('.gm-dot.is-docked');
    const tr = toastEl?.getBoundingClientRect();
    const dr = dotEl?.getBoundingClientRect();
    const titleEl = document.querySelector('.gm-dot-head h2');
    const sw = document.querySelector('.side-top .sv-word');
    const logoEl = document.querySelector('.side-top .logo');
    return {
      title: titleEl?.textContent?.trim(),
      titleClipped: titleEl ? titleEl.scrollWidth > titleEl.clientWidth + 1 : false,
      wordmarkClipped: (sw ? sw.scrollWidth > sw.clientWidth + 1 : false) || (logoEl ? logoEl.scrollWidth > logoEl.clientWidth + 1 : false),
      policyPills: document.querySelectorAll('.gm-dot-head .gm-dot-policy').length,
      speakerButtonsInFooter: footer ? footer.querySelectorAll('[aria-label*="sesini"]').length : -1,
      voicePillCount: footer ? footer.querySelectorAll('.gm-dot-voice-pill').length : 0,
      beforeBg,
      taOutlineStyle: taStyle?.outlineStyle,
      taOutlineWidth: taStyle?.outlineWidth,
      toastRight: tr?.right ?? -1,
      toastLeft: tr?.left ?? -1,
      toastBottom: tr?.bottom ?? -1,
      dotLeft: dr?.left ?? -1,
      innerHeight: window.innerHeight,
      overflow: document.documentElement.scrollWidth - window.innerWidth
    };
  })()`);

  assert.equal(panelAndToast.title, "Gitmapp Asistan");
  assert.equal(panelAndToast.titleClipped, false);
  assert.equal(panelAndToast.wordmarkClipped, false);
  assert.equal(panelAndToast.policyPills, 0);
  assert.ok(panelAndToast.speakerButtonsInFooter <= 1);
  assert.equal(panelAndToast.voicePillCount, 1);
  assert.equal(panelAndToast.beforeBg, "none");
  assert.ok(panelAndToast.taOutlineStyle === "none" || panelAndToast.taOutlineWidth === "0px");
  assert.ok(panelAndToast.toastRight > 0 && panelAndToast.toastRight <= panelAndToast.dotLeft + 1, "Toast overlaps docked panel: " + JSON.stringify(panelAndToast));
  assert.ok(panelAndToast.toastLeft >= 0 && panelAndToast.toastBottom <= panelAndToast.innerHeight);
  assert.equal(panelAndToast.overflow, 0);

  await saveShot("v750-desktop-dark-assistant.png");

  // 2) Light mode + Top Menu Drawer + Switch to Admin mode check
  await js(`(()=>{
    window.GitmappAppearance?.setPreference?.("light");
    document.querySelector('.gm-top-menu-btn')?.click();
  })()`);
  await until("document.querySelector('#gm-top-drawer')");
  await wait(220);

  const drawerCheck = await js(`(()=>{
    const d = document.querySelector('#gm-top-drawer');
    const sec = d?.querySelector('.gm-td-section');
    const footText = d?.querySelector('.gm-td-foot')?.innerText || "";
    const trigger = document.querySelector('#dot-controls .gm-live-trigger');
    return {
      drawerVisible: !!d && d.getBoundingClientRect().height > 100,
      secBorderTop: sec ? getComputedStyle(sec).borderTopWidth : "0px",
      hasCanliAsistan: footText.includes("Canlı Asistan"),
      triggerText: trigger?.textContent?.trim(),
      overflow: document.documentElement.scrollWidth - window.innerWidth
    };
  })()`);
  assert.equal(drawerCheck.drawerVisible, true);
  assert.equal(drawerCheck.secBorderTop, "0px");
  assert.equal(drawerCheck.hasCanliAsistan, true);
  assert.equal(drawerCheck.overflow, 0);

  await saveShot("v750-desktop-light-menu.png");

  // Switch to Admin mode in Top Menu & verify unified persistent assistant DOM identity + role badge transition
  const beforeSwitch = await js(`(()=>{
    window.__dotElRef = document.querySelector('.gm-dot');
    const trigger = document.querySelector('#dot-controls .gm-live-trigger');
    return {
      title: document.querySelector('.gm-dot-head h2')?.textContent?.trim() || '',
      badge: document.querySelector('.gm-dot-engine-badge')?.textContent?.trim() || '',
      triggerRole: trigger?.getAttribute('data-role') || ''
    };
  })()`);
  assert.equal(beforeSwitch.title, "Gitmapp Asistan");
  assert.equal(beforeSwitch.badge, "Yönetici");
  assert.equal(beforeSwitch.triggerRole, "user");

  await js(`(()=>{
    const btns = [...document.querySelectorAll('#gm-top-drawer .gm-td-mode-seg button')];
    btns.find(b => /Yönetici/i.test(b.textContent))?.click();
  })()`);
  await wait(250);
  const afterSwitch = await js(`(()=>{
    const trigger = document.querySelector('#dot-controls .gm-live-trigger');
    return {
      sameDomNode: document.querySelector('.gm-dot') === window.__dotElRef,
      title: document.querySelector('.gm-dot-head h2')?.textContent?.trim() || '',
      badge: document.querySelector('.gm-dot-engine-badge')?.textContent?.trim() || '',
      triggerRole: trigger?.getAttribute('data-role') || '',
      triggerText: trigger?.textContent?.trim() || ''
    };
  })()`);
  assert.equal(afterSwitch.sameDomNode, true, "Gitmapp Asistan paneli mod değişiminde yeniden bağlanmamalı (DOM korunmalı)");
  assert.equal(afterSwitch.title, "Gitmapp Asistan");
  assert.equal(afterSwitch.badge, "Yönetim");
  assert.equal(afterSwitch.triggerRole, "admin");
  assert.match(afterSwitch.triggerText, /Asistan|Canlı/);
  const adminTitle = afterSwitch.title;

  // 3) iPad 834x1194 overflow check
  await call("Emulation.setDeviceMetricsOverride", { width: 834, height: 1194, mobile: true, deviceScaleFactor: 1 });
  await wait(250);
  const ipadOverflow = await js("document.documentElement.scrollWidth - window.innerWidth");
  assert.equal(ipadOverflow, 0);

  // 4) Mobile 390x844 overflow & bottom sheet check
  await call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, mobile: true, deviceScaleFactor: 1 });
  await call("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await call("Page.navigate", { url: "http://127.0.0.1:" + web.address().port + "/?mobile=1#ana" });
  await until("location.search==='?mobile=1' && document.querySelector('#dot-controls .gm-live-trigger')");
  await wait(300);
  await js("if (!document.querySelector('.gm-dot')) document.querySelector('#dot-controls .gm-live-trigger').click()");
  await until("document.querySelector('.gm-dot')");
  await wait(220);

  const mobileCheck = await js(`(()=>{
    const r = document.querySelector('.gm-dot')?.getBoundingClientRect();
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      panelRect: r ? { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height } : null
    };
  })()`);
  assert.equal(mobileCheck.overflow, 0);
  assert.ok(mobileCheck.panelRect && mobileCheck.panelRect.width > 0 && mobileCheck.panelRect.width <= 390, "Mobile panel rect invalid: " + JSON.stringify(mobileCheck));
  await saveShot("v750-mobile-assistant.png");

  assert.equal(errors.length, 0, "Sayfada konsol/runtime hatası çıktı: " + JSON.stringify(errors));
  console.log("## v7.5.0 Chromium Görsel Kabul: GEÇTİ", JSON.stringify({
    desktopDark: panelAndToast.title,
    adminSwitch: adminTitle,
    desktopOverflow: panelAndToast.overflow,
    ipadOverflow,
    mobileOverflow: mobileCheck.overflow
  }));
} finally {
  await cleanup();
}
