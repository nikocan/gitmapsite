// v9.51.0 — Oti Uygulama / Web / Oyun yürütme netliği, koleksiyon filtreleme ve App Store ayrıntı sayfası testi
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import test from "node:test";

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));
const qaChrome = [
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/opt/google/chrome/chrome",
  "/opt/ms-playwright/chromium-1255/chrome-linux64/chrome"
].find((p) => existsSync(p));

test("GitmappOtiBuild detects product kinds, builds playbooks, and fixes busy/error phase states", () => {
  const win = {};
  runInNewContext(readFileSync(join(rootDir, "spectrum/oti-build-guide.js"), "utf8"), { window: win, globalThis: win });
  const ob = win.GitmappOtiBuild;
  assert.ok(ob, "GitmappOtiBuild tanımlı olmalı");

  assert.equal(ob.detectBuildKind("Uzay gemisiyle meteorlardan kaçtığım bir oyun yap"), "game");
  assert.equal(ob.detectBuildKind("Kafe için rezervasyon web sitesi yap"), "site");
  assert.equal(ob.detectBuildKind("Klinik randevu ve stok takip uygulaması oluştur"), "app");
  assert.equal(ob.detectBuildKind("Bunu geliştir", "site"), "site");

  for (const k of ["app", "site", "game"]) {
    const pb = ob.KIND_PLAYBOOKS[k];
    assert.equal(pb.stages.length, 5);
    assert.equal(pb.deliverables.length, 3);
    assert.ok(pb.summary.length > 15);
  }

  // Aktif düzenleme sırasında hasDocument=true olsa bile son aşama (Hazır) ASLA "done" olmamalı
  const busy = ob.computeExecutionPhases({
    kind: "game",
    busy: true,
    hasDocument: true,
    steps: [
      { status: "done", text: "Kural planlandı" },
      { status: "running", text: "Oynanış kodlanıyor" }
    ]
  });
  assert.equal(busy.phases[4].state, "idle", "Çalışırken 5. aşama Hazır olmamalı");
  assert.equal(busy.phases[2].state, "running");

  const ready = ob.computeExecutionPhases({ kind: "site", busy: false, hasDocument: true, steps: [] });
  assert.ok(ready.phases.every((p) => p.state === "done"));

  const failed = ob.computeExecutionPhases({
    kind: "app",
    busy: false,
    hasDocument: true,
    lastRun: { status: "error" }
  });
  assert.equal(failed.phases[2].state, "failed");
  assert.equal(failed.phases[4].state, "idle");
  assert.match(ob.buildExecutionNotice("game", "ask"), /Oyun/);
  assert.match(ob.buildExecutionNotice("site", "auto"), /Otomatik/);
});

test("GitmappEditorial.matchesCollection filters wellness, commerce, design, and games accurately", () => {
  const win = {};
  runInNewContext(readFileSync(join(rootDir, "spectrum/editorial-showcase.js"), "utf8"), { window: win, globalThis: win });
  const mc = win.GitmappEditorial.matchesCollection;
  assert.equal(typeof mc, "function");

  assert.equal(mc({ id: "pilates", kind: "site", sector: "Spor & Wellness" }, "wellness"), true);
  assert.equal(mc({ id: "molaseans", kind: "app", sector: "Spor & Wellness" }, "wellness"), true);
  assert.equal(mc({ id: "klinik", kind: "app", sector: "Sağlık" }, "wellness"), true);
  assert.equal(mc({ id: "forma", kind: "site", sector: "Perakende & E-ticaret" }, "wellness"), false);

  assert.equal(mc({ id: "forma", kind: "site", sector: "Perakende & E-ticaret" }, "commerce"), true);
  assert.equal(mc({ id: "cicek", kind: "site", sector: "Çiçekçilik & Hediyelik" }, "commerce"), true);
  assert.equal(mc({ id: "kavurma", kind: "site", sector: "Kahve Kavurma" }, "commerce"), true);

  assert.equal(mc({ id: "mimari", kind: "site", sector: "Mimarlık & İç Mekân" }, "design"), true);
  assert.equal(mc({ id: "fotostudyo", kind: "site", sector: "Fotoğraf" }, "design"), true);
  assert.equal(mc({ id: "crm", kind: "app", sector: "İş & Satış" }, "design"), false);

  assert.equal(mc({ id: "ins-game-neon-drift", kind: "game", sector: "Oyun" }, "games"), true);
  assert.equal(mc({ id: "forma", kind: "site", sector: "E-ticaret" }, "games"), false);
});

test("v9.51.0 Chrome E2E: Şablon collection filter, App Store detail sheet, Oti execution plan & dev routing", { skip: !qaChrome, timeout: 120000 }, async (t) => {
  const shotDir = join(rootDir, "validation/screens/v951");
  mkdirSync(shotDir, { recursive: true });
  const pageHtml = readFileSync(join(rootDir, "index.html"), "utf8");
  const baseFixture = readFileSync(join(rootDir, "tools/acceptance/v6280-fixture.js"), "utf8");
  const qaExt = `(() => {
    localStorage.setItem("gms_studioPrefs", JSON.stringify({ mode: "hizli", autoMode: false, kind: "app" }));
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

  const profile = mkdtempSync(join(tmpdir(), "gm-v951-chrome-"));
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
  const waitImages = async (selector) => {
    await js(`(async () => {
      const imgs = [...document.querySelectorAll(${JSON.stringify(selector)})];
      for (const img of imgs) if (img.loading === 'lazy') img.loading = 'eager';
      await Promise.all(imgs.map(img => img.complete ? null : new Promise(r => {
        img.addEventListener('load', r, { once: true });
        img.addEventListener('error', r, { once: true });
        setTimeout(r, 4000);
      })));
      await Promise.all(imgs.map(img => img.decode ? img.decode().catch(() => {}) : null));
    })()`);
  };
  const saveShot = async (name) => {
    await wait(250);
    const { data } = await cdp("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(shotDir, name), Buffer.from(data, "base64"));
  };

  await cdp("Page.enable");
  await cdp("Runtime.enable");
  const baseUrl = `http://127.0.0.1:${web.address().port}`;

  // 1) Şablon Galerisi: Koleksiyon filtreleme + App Store Ayrıntı Sayfası (iPad 1024x768 Koyu)
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1024, height: 768, mobile: false, deviceScaleFactor: 2 });
  await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] });
  await cdp("Page.navigate", { url: `${baseUrl}/#ana` });
  await until("document.querySelector('.gm-live-trigger')", "Oti tetikleyici");
  await wait(800);
  await js("window.GitmappAppearance?.setPreference?.('dark'); dispatchEvent(new CustomEvent('gm:dot-open', { detail: {} }));");
  await until("document.querySelector('.gm-dot-goals button')", "Oti hedef kartları");
  await wait(400);
  await js("[...document.querySelectorAll('.gm-dot-goals button')].find(x => x.textContent.includes('Oyun')).click()");
  await until("document.querySelector('.oti-exec-playbook') && document.querySelector('.oti-exec-playbook').textContent.includes('Oti Oyun Akışı')", "Oyun playbook görünmeli");

  // Şablon Galerisi → Koleksiyon filtresi (Randevu ve yaşam merkezi)
  await js("document.querySelector('.gm-dot-goal-all').click()");
  await until("document.querySelector('.gm-dot-sheet.is-editorial-gallery')", "Şablon Galerisi");
  await js("[...document.querySelectorAll('.gm-dot-tpl-tab')].find(b => b.textContent.trim() === 'Tümü').click()");
  await until("document.querySelectorAll('.gm-dot-sheet.is-editorial-gallery .gm-es-col-card').length === 4", "4 koleksiyon");
  await js("[...document.querySelectorAll('.gm-dot-sheet.is-editorial-gallery .gm-es-col-card')].find(b => b.textContent.includes('Randevu ve yaşam merkezi')).click()");
  await until("document.querySelector('.gm-es-active-col') && document.querySelector('.gm-es-active-col').textContent.includes('Randevu ve yaşam merkezi')", "Aktif koleksiyon çipi");
  const filteredNames = await js("[...document.querySelectorAll('.gm-dot-tpl-card .gm-es-tpl-meta b')].map(el => el.textContent)");
  assert.ok(filteredNames.some((n) => /Pilates|Mola|Klinik|Patik|Perçem/i.test(n)), "Wellness şablonları filtrelenmeli");
  assert.ok(!filteredNames.some((n) => /Forma Mağaza/i.test(n)), "İlgisiz şablonlar elenmeli");

  // Kart kapağına tıklayınca App Store Ayrıntı Sayfası açılmalı
  await js("document.querySelector('.gm-dot-tpl-card .gm-es-tpl-media').click()");
  await until("document.querySelector('.gm-es-detail .gm-es-detail-meta') && document.querySelector('.gm-es-detail-how')", "Ayrıntı sayfası");
  await waitImages(".gm-es-detail img");
  assert.equal(await js("document.querySelectorAll('.gm-es-detail-meta > div').length"), 4, "4 bilgi sütunu olmalı");
  assert.equal(await js("document.documentElement.scrollWidth <= window.innerWidth + 1"), true, "Ayrıntı sayfası taşmamalı");
  await saveShot("sablon-detail-ipad-dark.png");

  // "Oti ile Özelleştir" → sohbet alanını doldurmalı
  await js("[...document.querySelectorAll('.gm-es-detail button')].find(b => b.textContent.includes('Oti ile Özelleştir')).click()");
  await until("!document.querySelector('.gm-dot-sheet') && document.querySelector('.gm-dot-composer textarea').value.includes('özelleştir')", "Oti ile Özelleştir taslağı doldurmalı");

  // 2) Oyun isteği gönder → kullanıcı mesajı görünür + Proposal Card (5 aşamalı Oyun yol haritası + canlı tür değiştirme)
  await js(`(() => {
    const ta = document.querySelector('.gm-dot-composer textarea');
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    setter.call(ta, 'Uzay gemisiyle meteorlardan kaçtığım bir oyun yap');
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    ta.form.requestSubmit();
  })()`);
  await until("document.querySelector('.gm-dot-work.is-ask .oti-exec-roadmap')", "Oti yürütme plan kartı");
  const planCheck = await js(`(() => {
    const card = document.querySelector('.gm-dot-work.is-exec-plan');
    const cta = card ? [...card.querySelectorAll('button')].find(b => b.textContent.includes('Yeni projeyi başlat')) : null;
    const cardRect = card?.getBoundingClientRect();
    const ctaRect = cta?.getBoundingClientRect();
    return {
      userMsgVisible: [...document.querySelectorAll('.gm-dot-msg.user')].some(el => el.textContent.includes('meteorlardan')),
      gamePressed: [...document.querySelectorAll('.oti-exec-kinds button')].find(b => b.textContent.trim() === 'Oyun')?.getAttribute('aria-pressed'),
      stageCount: document.querySelectorAll('.gm-dot-work.is-ask .oti-exec-roadmap li').length,
      stagesText: document.querySelector('.gm-dot-work.is-ask .oti-exec-roadmap')?.textContent || '',
      modeText: document.querySelector('.gm-dot-work.is-ask .oti-exec-mode')?.textContent || '',
      devPhasesText: document.querySelector('.oti-flow-phases')?.textContent || '',
      ctaVisible: !!(cardRect && ctaRect && ctaRect.bottom <= cardRect.bottom + 2 && ctaRect.top >= cardRect.top - 2)
    };
  })()`);
  assert.equal(planCheck.userMsgVisible, true, "Kullanıcı mesajı sohbette görünür kalmalı");
  assert.equal(planCheck.gamePressed, "true", "Oyun türü otomatik seçilmeli");
  assert.equal(planCheck.stageCount, 5, "5 aşamalı yol haritası görünmeli");
  assert.match(planCheck.stagesText, /Oynanış/);
  assert.match(planCheck.modeText, /Onaylı başlangıç/);
  assert.match(planCheck.devPhasesText, /Kural & Sahne/, "Geliştirme paneli aşamaları bekleyen Oyun önerisiyle eşleşmeli");
  assert.equal(planCheck.ctaVisible, true, "iPad görünümünde Yeni projeyi başlat düğmesi kesilmemeli");
  await saveShot("oti-execution-plan-ipad-dark.png");

  // Türü canlı olarak Web Sitesi'ne çevir → yol haritası güncellenmeli
  await js("[...document.querySelectorAll('.gm-dot-work.is-ask .oti-exec-kinds button')].find(b => b.textContent.trim() === 'Web Sitesi').click()");
  await until("document.querySelector('.gm-dot-work.is-ask .oti-exec-roadmap').textContent.includes('Marka & Yapı')", "Web Sitesi yol haritasına geçmeli");
  await js("[...document.querySelectorAll('.gm-dot-work.is-ask .oti-exec-kinds button')].find(b => b.textContent.trim() === 'Oyun').click()");
  await until("document.querySelector('.gm-dot-work.is-ask .oti-exec-roadmap').textContent.includes('Oynanış')", "Oyun yol haritasına dönmeli");

  // Mobil 390x844 görünüm
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, mobile: true, deviceScaleFactor: 2 });
  await wait(250);
  assert.equal(await js("document.documentElement.scrollWidth <= window.innerWidth + 1"), true, "Plan kartı 390px taşmamalı");
  const mobileCtaVisible = await js(`(() => {
    const card = document.querySelector('.gm-dot-work.is-exec-plan');
    const cta = card ? [...card.querySelectorAll('button')].find(b => b.textContent.includes('Yeni projeyi başlat')) : null;
    if (!card || !cta) return false;
    const cardRect = card.getBoundingClientRect();
    const ctaRect = cta.getBoundingClientRect();
    return ctaRect.bottom <= cardRect.bottom + 2 && ctaRect.top >= cardRect.top - 2;
  })()`);
  assert.equal(mobileCtaVisible, true, "Mobil 390px görünümünde Yeni projeyi başlat düğmesi kesilmemeli");
  await saveShot("oti-execution-plan-mobile.png");

  // 3) Geliştir (2 Bölme) modunda mesaj sessizce kaybolmamalı ve doğru ürün türüyle yönlenmeli
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1024, height: 768, mobile: false, deviceScaleFactor: 2 });
  await js("[...document.querySelectorAll('.gm-dot-work.is-ask button')].find(b => b.textContent.trim() === 'Vazgeç').click()");
  await js("document.querySelector('.oti-layout-switch button[title*=\"2 Bölme\"]')?.click()");
  await wait(200);
  await js(`(() => {
    const ta = document.querySelector('.gm-dot-composer textarea');
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    setter.call(ta, 'Kafe için rezervasyon web sitesi yap');
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    ta.form.requestSubmit();
  })()`);
  await wait(450);
  // Not: startNew Stüdyo görünümüne geçer ve Oti'yi küçültebilir; yeniden açmadan önce veya açıp mesajı doğrula
  const devResult = await js(`(() => ({
    hash: location.hash,
    hasUserMsgOrStudio: location.hash.includes('studio') || [...document.querySelectorAll('.gm-dot-msg.user')].some(el => el.textContent.includes('rezervasyon'))
  }))()`);
  assert.equal(devResult.hasUserMsgOrStudio, true, "Geliştir modu isteği Stüdyo'ya ya da sohbete taşınmalı");

  assert.deepEqual(pageErrors, [], "Tarayıcıda çalışma hatası olmamalı");
});
