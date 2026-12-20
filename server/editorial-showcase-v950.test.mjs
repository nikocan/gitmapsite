// v9.50.0 — App Store kalitesinde editoryal vitrin: Şablon Galerisi ve Keşfet (#magaza) kabul testi + ekran görüntüleri
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import test from "node:test";

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));
const chromeCandidates = [
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/opt/google/chrome/chrome",
  "/opt/ms-playwright/chromium-1255/chrome-linux64/chrome"
];
const qaChrome = chromeCandidates.find((p) => existsSync(p));

test("editorial assets exist and GitmappEditorial resolves visuals cleanly", () => {
  const win = {};
  runInNewContext(readFileSync(join(rootDir, "spectrum/editorial-showcase.js"), "utf8"), { window: win, globalThis: win });
  const ed = win.GitmappEditorial;
  assert.ok(ed, "GitmappEditorial tanımlı olmalı");
  assert.equal(ed.COLLECTIONS.length, 4);
  assert.equal(ed.STORIES.length, 4);
  for (const [k, rel] of Object.entries(ed.EDITORIAL_ART)) {
    const abs = join(rootDir, rel);
    assert.ok(existsSync(abs), `${k} görseli eksik: ${rel}`);
    assert.ok(statSync(abs).size > 20_000, `${k} görseli çok küçük: ${rel}`);
  }
  const sampleIds = [
    { id: "forma", name: "Forma Mağaza", kind: "site", sector: "Perakende" },
    { id: "mimari", name: "Mihenk Mimarlık", kind: "site", sector: "Mimarlık" },
    { id: "crm", name: "Nova CRM", kind: "app", sector: "İş & Satış" },
    { id: "ins-game-neon-drift", name: "Neon Drift", kind: "game", sector: "Oyun" }
  ];
  for (const item of sampleIds) {
    const v = ed.getVisual(item);
    assert.equal(v.gradient.length, 2);
    assert.ok(v.glyphPath.length > 10);
    assert.ok(existsSync(join(rootDir, v.fallbackImg)), `fallback eksik: ${v.fallbackImg}`);
    assert.ok(existsSync(join(rootDir, v.coverImg)), `cover eksik: ${v.coverImg}`);
  }
});

test("Şablon Galerisi and Keşfet render editorial showcase cleanly across viewports", { skip: !qaChrome }, async (t) => {
  const shotDir = join(rootDir, "validation/screens/v950");
  mkdirSync(shotDir, { recursive: true });
  const pageHtml = readFileSync(join(rootDir, "index.html"), "utf8");
  const baseFixture = readFileSync(join(rootDir, "tools/acceptance/v6280-fixture.js"), "utf8");
  const qaExt = `(() => {
    const origFetch = window.fetch.bind(window);
    const jsonRes = (body, status = 200) => Promise.resolve(new Response(JSON.stringify(body), {
      status, headers: { "Content-Type": "application/json" }
    }));
    window.fetch = (input, options) => {
      const raw = typeof input === "string" ? input : input?.url || "";
      let u; try { u = new URL(raw, location.origin); } catch { return origFetch(input, options); }
      if (u.pathname === "/api/store") return jsonRes({ apps: [] });
      if (u.pathname === "/api/discovery/daily-ideas") return jsonRes({ items: [] });
      if (u.pathname === "/api/templates/custom") return jsonRes({ items: [] });
      return origFetch(input, options);
    };
  })();`;

  const rootHTML = pageHtml.replace(/<link[^>]+fonts\.(googleapis|gstatic)[^>]+>/g, "");
  const mime = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".css": "text/css", ".js": "application/javascript", ".html": "text/html", ".webp": "image/webp", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png" };
  const web = createServer((req, res) => {
    try {
      const p = new URL(req.url, "http://localhost").pathname;
      const file = resolve(rootDir, "." + p);
      if ((p !== "/" && !file.startsWith(rootDir)) || p === "/sw.js") throw Error("forbidden");
      const body = p === "/" ? rootHTML : p === "/config.js" ? baseFixture + qaExt : readFileSync(file);
      res.writeHead(200, { "Content-Type": p === "/" ? "text/html; charset=utf-8" : (mime[extname(file)] || "application/octet-stream"), "Cache-Control": "no-store" });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  web.listen(0, "127.0.0.1");
  await once(web, "listening");

  const profile = mkdtempSync(join(tmpdir(), "gm-v950-chrome-"));
  const proc = spawn(qaChrome, [
    "--headless=new", "--disable-dev-shm-usage", "--disable-gpu",
    "--no-first-run", "--no-default-browser-check",
    "--user-data-dir=" + profile, "--remote-debugging-port=0", "about:blank"
  ], { stdio: ["ignore", "ignore", "pipe"] });
  let wsRef = null;
  t.after(async () => {
    try { wsRef?.close?.(); } catch {}
    try { proc.kill("SIGTERM"); } catch {}
    web.closeAllConnections?.();
    web.close();
    await Promise.race([once(proc, "exit"), wait(800)]);
    if (proc.exitCode === null) {
      try { proc.kill("SIGKILL"); } catch {}
      await Promise.race([once(proc, "exit"), wait(500)]);
    }
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch {}
  });

  let devPort;
  for (let i = 0; i < 200 && !devPort && proc.exitCode === null; i++) {
    await wait(100);
    try { devPort = Number(readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]); } catch {}
  }
  assert.ok(devPort, "Chromium başlatılmalı");
  const tabs = await (await fetch("http://127.0.0.1:" + devPort + "/json/list")).json();
  const ws = new WebSocket(tabs.find((tb) => tb.type === "page").webSocketDebuggerUrl);
  wsRef = ws;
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
      m.error ? cb.reject(Error(m.error.message)) : cb.resolve(m.result);
    }
  };
  const cdp = (method, params = {}) => new Promise((res, rej) => {
    const id = ++seq;
    pending.set(id, { resolve: res, reject: rej });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const js = async (expression) => {
    const r = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.text + " :: " + (r.exceptionDetails.exception?.description || ""));
    return r.result.value;
  };
  const until = async (expr, label = expr) => {
    for (let i = 0; i < 120; i++) {
      if (await js(`Boolean(${expr})`)) return;
      await wait(100);
    }
    throw Error("Timeout: " + label);
  };
  const saveShot = async (name) => {
    await wait(250);
    const { data } = await cdp("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(shotDir, name), Buffer.from(data, "base64"));
  };
  const waitImages = async (selector) => {
    await js(`(async () => {
      const imgs = [...document.querySelectorAll(${JSON.stringify(selector)})];
      for (const img of imgs) {
        if (img.loading === 'lazy') img.loading = 'eager';
      }
      await Promise.all(imgs.map(img => img.complete ? null : new Promise(r => {
        img.addEventListener('load', r, { once: true });
        img.addEventListener('error', r, { once: true });
        setTimeout(r, 4000);
      })));
      await Promise.all(imgs.map(img => img.decode ? img.decode().catch(() => {}) : null));
    })()`);
    const broken = await js(`(() => {
      const imgs = [...document.querySelectorAll(${JSON.stringify(selector)})];
      return imgs.filter(img => img.naturalWidth === 0).map(img => img.getAttribute('src'));
    })()`);
    assert.deepEqual(broken, [], `Kırık görsel olmamalı (${selector})`);
  };

  await cdp("Page.enable");
  await cdp("Runtime.enable");
  const baseUrl = `http://127.0.0.1:${web.address().port}`;

  // 1) Keşfet (#magaza) — Masaüstü Koyu 1440x900
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, mobile: false, deviceScaleFactor: 2 });
  await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] });
  await cdp("Page.navigate", { url: `${baseUrl}/#magaza` });
  await until("document.querySelector('.gm-es-discover-stage .gm-es-bento') && document.querySelector('.gm-discover-guide') && document.querySelector('.sv-gallery .sv-card')", "Keşfet editoryal vitrin");
  await js("window.GitmappAppearance?.setPreference?.('dark'); window.scrollTo(0, 0);");
  await wait(250);
  await waitImages(".gm-es-discover-stage img");
  const deskStats = await js(`(() => ({
    overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
    bento: !!document.querySelector('.gm-es-bento'),
    colCards: document.querySelectorAll('.gm-es-col-card').length,
    stories: document.querySelectorAll('.gm-es-story').length,
    appRows: document.querySelectorAll('.gm-es-app-row').length,
    squircles: document.querySelectorAll('.gm-es-squircle').length,
    steps: document.querySelectorAll('.gm-discover-step').length,
    svSquircles: document.querySelectorAll('.sv-gallery .gm-es-squircle').length
  }))()`);
  assert.equal(deskStats.overflow, false, "Keşfet 1440px taşma olmamalı");
  assert.equal(deskStats.colCards, 4, "4 koleksiyon kartı görünmeli");
  assert.equal(deskStats.stories, 4, "4 hikâye kartı görünmeli");
  assert.equal(deskStats.appRows, 9, "9 uygulama satırı görünmeli");
  assert.ok(deskStats.squircles >= 18, "Squircle ikonlar görünmeli");
  assert.equal(deskStats.steps, 3, "3 adımlı rehber korunmalı");
  assert.ok(deskStats.svSquircles >= 1, "SevenGallery kartlarında squircle ikon olmalı");
  await saveShot("kesfet-desktop-dark.png");

  // Hikâye rafı + uygulama ızgarası görünümü
  await js("document.querySelector('.gm-es-story-rail')?.scrollIntoView({ block: 'center', behavior: 'instant' })");
  await waitImages(".gm-es-discover-stage img");
  await saveShot("kesfet-desktop-stories-dark.png");
  await js("window.scrollTo(0, 0)");

  // Hikâye kartı tıklaması → TplDemo açılmalı
  await js("document.querySelector('.gm-es-story-hit').click()");
  await until("document.querySelector('.tpl-demo, .tdm, dialog[open]')", "Hikâye kartı önizleme penceresi açılmalı");
  await js("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); document.querySelector('.tdm button, .tpl-demo button[aria-label], dialog[open] button')?.click()");
  await wait(200);

  // Masaüstü Açık 1440x900
  await js("window.GitmappAppearance?.setPreference?.('light'); window.scrollTo(0, 0);");
  await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
  await wait(250);
  const lightHeroColor = await js("getComputedStyle(document.querySelector('.gm-es-bento-copy h2')).color");
  assert.equal(lightHeroColor, "rgb(255, 255, 255)", "Açık temada hero başlığı beyaz olmalı");
  await saveShot("kesfet-desktop-light.png");

  // 2) Keşfet (#magaza) — Mobil Koyu 390x844 ve 360x780
  await js("window.GitmappAppearance?.setPreference?.('dark'); window.scrollTo(0, 0);");
  await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] });
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, mobile: true, deviceScaleFactor: 2 });
  await wait(250);
  assert.equal(await js("document.documentElement.scrollWidth <= window.innerWidth + 1"), true, "Keşfet 390px taşmamalı");
  await saveShot("kesfet-mobile-dark.png");

  await cdp("Emulation.setDeviceMetricsOverride", { width: 360, height: 780, mobile: true, deviceScaleFactor: 2 });
  await wait(200);
  assert.equal(await js("document.documentElement.scrollWidth <= window.innerWidth + 1"), true, "Keşfet 360px taşmamalı");

  // 3) Şablon Galerisi — iPad 1024x768 Koyu (IMG_1996.png senaryosu)
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1024, height: 768, mobile: false, deviceScaleFactor: 2 });
  await cdp("Page.navigate", { url: `${baseUrl}/#ana` });
  await until("document.querySelector('.gm-live-trigger')", "Oti tetikleyici hazır");
  await js("dispatchEvent(new CustomEvent('gm:dot-open', { detail: {} }))");
  await until("document.querySelector('.gm-dot-goals button')", "Oti hedef kartları");
  await js("[...document.querySelectorAll('.gm-dot-goals button')].find(b => b.textContent.includes('Web'))?.click()");
  await until("document.querySelector('.gm-dot-goal-all')", "Tüm şablonlar düğmesi");
  await js("document.querySelector('.gm-dot-goal-all').click()");
  await until("document.querySelector('.gm-dot-sheet.is-editorial-gallery .gm-dot-tpl-card')", "Editoryal Şablon Galerisi");
  await waitImages(".gm-dot-sheet.is-editorial-gallery img");
  const webOverlap = await js(`(() => {
    const t = document.querySelector('.gm-dot-tpl-tabs')?.getBoundingClientRect();
    const s = document.querySelector('.gm-es-showcase-block')?.getBoundingClientRect();
    return { tabsBottom: t?.bottom ?? 0, showcaseTop: s?.top ?? 9999, tabsHeight: t?.height ?? 0 };
  })()`);
  assert.ok(webOverlap.tabsHeight >= 40, `Şablon sekmeleri sıkışmamalı (height=${webOverlap.tabsHeight})`);
  assert.ok(webOverlap.tabsBottom <= webOverlap.showcaseTop + 1, `Sekmeler vitrinle çakışmamalı (${webOverlap.tabsBottom} <= ${webOverlap.showcaseTop})`);
  await saveShot("sablon-galerisi-web-ipad-dark.png");

  // Tümü sekmesi (Bento Hero + 4 Koleksiyon + Görsel kartlar)
  await js("[...document.querySelectorAll('.gm-dot-tpl-tab')].find(b => b.textContent.trim() === 'Tümü').click()");
  await until("document.querySelector('.gm-dot-sheet.is-editorial-gallery .gm-es-bento') && document.querySelectorAll('.gm-dot-sheet.is-editorial-gallery .gm-es-col-card').length === 4", "Şablon Galerisi Tümü sekmesi");
  await waitImages(".gm-dot-sheet.is-editorial-gallery img");
  const allOverlap = await js(`(() => {
    const t = document.querySelector('.gm-dot-tpl-tabs')?.getBoundingClientRect();
    const s = document.querySelector('.gm-es-showcase-block')?.getBoundingClientRect();
    return { tabsBottom: t?.bottom ?? 0, showcaseTop: s?.top ?? 9999, tabsHeight: t?.height ?? 0 };
  })()`);
  assert.ok(allOverlap.tabsBottom <= allOverlap.showcaseTop + 1, `Tümü sekmesinde sekmeler vitrinle çakışmamalı (${allOverlap.tabsBottom} <= ${allOverlap.showcaseTop})`);
  const sheetDesk = await js(`(() => ({
    overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
    cardCount: document.querySelectorAll('.gm-dot-tpl-card').length,
    mediaCount: document.querySelectorAll('.gm-dot-tpl-card .gm-es-tpl-media').length,
    squircleCount: document.querySelectorAll('.gm-dot-tpl-card .gm-es-squircle').length
  }))()`);
  assert.equal(sheetDesk.overflow, false, "Şablon Galerisi iPad yatay taşma olmamalı");
  assert.ok(sheetDesk.cardCount >= 10, "Tümü sekmesinde çoklu şablon kartı olmalı");
  assert.equal(sheetDesk.mediaCount, sheetDesk.cardCount, "Her şablon kartında 16:10 kapak olmalı");
  assert.equal(sheetDesk.squircleCount, sheetDesk.cardCount, "Her şablon kartında squircle ikon olmalı");
  await saveShot("sablon-galerisi-ipad-dark.png");

  // Oyun sekmesi tam 6 kart olmalı (mevcut test sözleşmesi)
  await js("[...document.querySelectorAll('.gm-dot-tpl-tab')].find(b => b.textContent.trim() === 'Oyun').click()");
  await until("document.querySelectorAll('.gm-dot-tpl-card').length === 6", "Oyun sekmesinde 6 şablon kartı olmalı");

  // Şablon Galerisi Mobil 390x844
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, mobile: true, deviceScaleFactor: 2 });
  await js("[...document.querySelectorAll('.gm-dot-tpl-tab')].find(b => b.textContent.trim() === 'Tümü').click()");
  await wait(250);
  await waitImages(".gm-dot-sheet.is-editorial-gallery img");
  assert.equal(await js("document.documentElement.scrollWidth <= window.innerWidth + 1"), true, "Şablon Galerisi 390px taşmamalı");
  await saveShot("sablon-galerisi-mobile.png");

  assert.deepEqual(pageErrors, [], "Tarayıcıda çalışma hatası olmamalı");
});
