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

function findChrome() {
  return process.env.GIT8_CHROMIUM || [
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/opt/google/chrome/chrome",
  ].find((p) => existsSync(p));
}

test("v9.52.18 statik sözleşme: Bildirimler sabit başlık, K2b, lastJob/openJob ve yeni API uçları", () => {
  const read = (rel) => readFileSync(join(ROOT, rel), "utf8");
  const idx = read("index.html");
  const otiCss = read("spectrum/oti.css");
  const dotJs = read("spectrum/dot.js");
  const studioJs = read("spectrum/seven-studio.js");
  const followMjs = read("server/oti-follow.mjs");

  assert.match(idx, /const VERSION="9\.(?:52\.(?:1[89]|[2-9]\d)|5[3-9]\.\d+|[6-9]\d\.\d+)";/);
  assert.match(idx, /\{v:"9\.52\.18",date:"2026-12-20",items:\[/);
  for (const rel of ["spectrum/oti.css", "spectrum/dot.js", "spectrum/seven-studio.js"]) {
    const escaped = rel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(
      idx,
      new RegExp(`${escaped}\\?v=9\\.(?:52\\.(?:1[89]|[2-9]\\d)|5[3-9]\\.\\d+|[6-9]\\d\\.\\d+)`),
      `${rel} için ?v>=9.52.18 index.html içinde bulunmalı`
    );
  }

  // K2b: yeni bildirim stillerinde kalın sol vurgu çizgisi yok
  const notifCss = otiCss.slice(otiCss.indexOf(".oti-conversation .oti-follow"), otiCss.indexOf("@keyframes rsPulse"));
  assert.match(notifCss, /display:\s*flex;/);
  assert.match(notifCss, /flex-direction:\s*column;/);
  assert.match(notifCss, /overflow:\s*hidden;/);
  assert.doesNotMatch(notifCss, /border-(?:left|inline-start)(?:-width)?\s*:\s*(?:[2-9]|\d{2,})px/i);

  // İş-proje eşlemesi kalıcı
  assert.match(studioJs, /lastJob:/);
  assert.match(studioJs, /jobs:\[/);
  assert.match(idx, /rec\.lastJob===jobId/);
  assert.match(idx, /openInStudio\(j\.app\)/);

  // Yeni sunucu uçları
  assert.match(followMjs, /route\("POST","\/api\/oti\/follow\/clear-seen"/);
  assert.match(followMjs, /route\("DELETE","\/api\/oti\/follow\/:id"/);

  // Sözdizimi
  new Function(dotJs);
  new Function(studioJs);
});

const chrome = findChrome();
test("v9.52.18 Chrome E2E: Bildirimler sabit başlık, filtreler, ayarlar, Aç/okundu/kaldır/temizle ve taşmasızlık", { skip: !chrome, timeout: 120000 }, async (t) => {
  const pageHtml = readFileSync(join(ROOT, "index.html"), "utf8");
  const version = pageHtml.match(/const VERSION="([^"]+)"/)[1];
  const baseFixture = readFileSync(join(ROOT, "tools/acceptance/v6280-fixture.js"), "utf8").replace("6.28.0", version);
  const qaExt = `
  (function(){
    const now = Date.now();
    window.__notifCalls = { seen: [], deleted: [], cleared: 0 };
    const follow = {
      enabled: true,
      daily: null,
      due: null,
      memo: "",
      running: [
        { id: "job-run-1", title: "Canlı menü uygulaması", at: now - 30000 }
      ],
      items: [
        {
          id: "ev-1",
          source: "studio",
          ref: "job-done-1",
          appId: "saved-app",
          state: "done",
          status: "Tamamlandı",
          title: "Ekli görselin renk paletini ve görsel dilini koruyarak modern, tam çalışır Türkçe bir web sitesi oluştur. Görselden çık",
          at: now - 5 * 60000,
          seen: 0
        },
        {
          id: "ev-2",
          source: "studio",
          ref: "job-err-1",
          state: "error",
          status: "Tamamlanamadı",
          title: "Renk kontrastını güçlendir: mevcut tasarımı bozmadan daha zarif ve okunaklı hale getir.",
          error: "Model yanıtı zaman aşımına uğradı",
          at: now - 25 * 60000,
          seen: 0
        },
        {
          id: "ev-3",
          source: "studio",
          ref: "job-int-1",
          state: "interrupted",
          status: "Yarıda kaldı",
          title: "Kontrol et ve düzelt",
          at: now - 2 * 3600000,
          seen: 1
        },
        ...Array.from({ length: 9 }, (_, i) => ({
          id: "ev-old-" + i,
          source: "studio",
          ref: "job-old-" + i,
          state: i % 3 === 0 ? "done" : i % 3 === 1 ? "error" : "canceled",
          status: i % 3 === 0 ? "Tamamlandı" : i % 3 === 1 ? "Tamamlanamadı" : "Durduruldu",
          title: "Eski çalışma #" + (i + 1) + ": mobil uyumlu kontrol paneli ve hızlı filtreler",
          at: now - (i < 4 ? 26 : 60) * 3600000 - i * 100000,
          seen: i < 2 ? 0 : 1
        }))
      ]
    };
    const prevFetch = window.fetch.bind(window);
    const json = (data, status = 200) => Promise.resolve(new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } }));
    window.fetch = async (input, options = {}) => {
      const u = new URL(typeof input === "string" ? input : input.url, location.href);
      const p = u.pathname;
      const m = (options.method || (input && input.method) || "GET").toUpperCase();
      if (p === "/api/oti/follow" && m === "GET") return json(JSON.parse(JSON.stringify(follow)));
      if (p === "/api/oti/follow/clear-seen" && m === "POST") {
        window.__notifCalls.cleared++;
        follow.items = follow.items.filter(x => !x.seen);
        return json({ ok: true });
      }
      if (p === "/api/oti/follow/seen-all" && m === "POST") {
        follow.items = follow.items.map(x => ({ ...x, seen: 1 }));
        return json({ ok: true });
      }
      const seenMatch = p.match(/^\\/api\\/oti\\/follow\\/([^/]+)\\/seen$/);
      if (seenMatch && m === "POST") {
        const id = decodeURIComponent(seenMatch[1]);
        window.__notifCalls.seen.push(id);
        follow.items = follow.items.map(x => x.id === id ? { ...x, seen: 1 } : x);
        return json({ ok: true });
      }
      const delMatch = p.match(/^\\/api\\/oti\\/follow\\/([^/]+)$/);
      if (delMatch && m === "DELETE") {
        const id = decodeURIComponent(delMatch[1]);
        window.__notifCalls.deleted.push(id);
        follow.items = follow.items.filter(x => x.id !== id);
        return json({ ok: true });
      }
      if (p === "/api/dot/state" || p === "/api/admin/dot/state") {
        return json({
          messages: [], work: null, voice: false, tts: false, voiceProviders: {},
          reminders: [{ id: "rem-1", title: "Yayını kontrol et", due: now + 3600000, state: "scheduled" }],
          myApps: [{ id: "saved-app", title: "Forma mağaza", kind: "site" }],
          recommendedSkills: []
        });
      }
      return prevFetch(input, options);
    };
  })();`;
  const rootHTML = pageHtml.replace(/<link[^>]+fonts\.(?:googleapis|gstatic)[^>]*>/g, "");

  const web = http.createServer((req, res) => {
    const u = new URL(req.url || "/", "http://127.0.0.1");
    const p = u.pathname;
    if (p === "/sw.js") { res.writeHead(404); res.end(); return; }
    if (p === "/config.js") {
      res.writeHead(200, { "Content-Type": MIME[".js"], "Cache-Control": "no-store" });
      res.end(baseFixture + qaExt);
      return;
    }
    if (p === "/") {
      res.writeHead(200, { "Content-Type": MIME[".html"], "Cache-Control": "no-store" });
      res.end(rootHTML);
      return;
    }
    const safePath = decodeURIComponent(p).replace(/^\/+/, "");
    const abs = resolve(ROOT, safePath);
    if (!abs.startsWith(ROOT) || !existsSync(abs)) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    res.writeHead(200, { "Content-Type": MIME[extname(abs)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(readFileSync(abs));
  });
  await new Promise((r) => web.listen(0, "127.0.0.1", r));

  const profile = mkdtempSync(join(tmpdir(), "gm-v95218-chrome-"));
  const proc = spawn(chrome, [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    "--no-first-run",
    "--no-default-browser-check",
    "--remote-debugging-port=0",
    "--user-data-dir=" + profile,
    "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"] });

  t.after(async () => {
    try { proc.kill(); } catch {}
    web.closeAllConnections();
    web.close();
    await Promise.race([once(proc, "exit"), wait(1000)]);
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 4 }); } catch {}
  });

  let port;
  for (let i = 0; i < 120 && !port && proc.exitCode === null; i++) {
    await wait(100);
    try { port = Number(readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]); } catch {}
  }
  assert.ok(port, "Chromium DevTools port açılamadı");

  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const ws = new WebSocket(tabs.find((x) => x.type === "page").webSocketDebuggerUrl);
  await once(ws, "open");
  t.after(() => { try { ws.close(); } catch {} });

  let seq = 0;
  const pending = new Map();
  const pageErrors = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.method === "Runtime.exceptionThrown") {
      pageErrors.push(m.params?.exceptionDetails?.exception?.description || m.params?.exceptionDetails?.text || "exception");
    }
    if (m.method === "Runtime.consoleAPICalled" && m.params?.type === "error") {
      pageErrors.push((m.params.args || []).map((a) => a.value ?? a.description ?? "").join(" "));
    }
    if (pending.has(m.id)) {
      const cb = pending.get(m.id);
      pending.delete(m.id);
      cb(m);
    }
  };
  const cdp = (method, params = {}) => new Promise((ok, bad) => {
    pending.set(++seq, (m) => (m.error ? bad(new Error(m.error.message)) : ok(m.result)));
    ws.send(JSON.stringify({ id: seq, method, params }));
  });
  const js = async (expression) => {
    const r = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const until = async (expr, tries = 100) => {
    for (let i = 0; i < tries; i++) {
      if (await js(`Boolean(${expr})`)) return;
      await wait(100);
    }
    throw new Error("Beklenen durum oluşmadı: " + expr + " | errors: " + JSON.stringify(pageErrors));
  };
  const openNotifications = async () => {
    await js("dispatchEvent(new CustomEvent('gm:dot-open', { detail: { panel: 'chat' } }))");
    await until("document.querySelector('.oti-conversation') && (document.querySelector('.oti-rail') || document.querySelector('.oti-menu-toggle'))");
    await js("if (!document.querySelector('.oti-rail')) document.querySelector('.oti-menu-toggle')?.click()");
    await until("[...document.querySelectorAll('.oti-rail button')].some(b => b.textContent.includes('Bildirimler'))");
    await js("[...document.querySelectorAll('.oti-rail button')].find(b => b.textContent.includes('Bildirimler'))?.click()");
  };

  await cdp("Runtime.enable");
  await cdp("Page.enable");

  // 1) iPad landscape (1024x768)
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1024, height: 768, mobile: false, deviceScaleFactor: 1 });
  await cdp("Page.navigate", { url: `http://127.0.0.1:${web.address().port}/#studio` });
  await until("document.readyState === 'complete' && document.querySelector('.app.work-shell')");
  await wait(400);

  await openNotifications();
  await until("document.querySelector('.oti-follow .oti-notif-head') && document.querySelector('#oti-task-ev-1')");

  // Sabit başlık testi: .oti-notif-body kaydırılınca başlık görünür ve sabit kalmalı
  const scrollCheck = await js(`(() => {
    const sheet = document.querySelector('.oti-follow');
    const head = sheet.querySelector('.oti-notif-head');
    const body = sheet.querySelector('.oti-notif-body');
    const before = head.getBoundingClientRect().top;
    body.scrollTop = 350;
    const after = head.getBoundingClientRect().top;
    const sRect = sheet.getBoundingClientRect();
    return {
      before,
      after,
      sheetTop: sRect.top,
      scrolled: body.scrollTop,
      overflowX: body.scrollWidth > body.clientWidth + 1,
      minBtnH: Math.min(...[...sheet.querySelectorAll('button')].filter(b => b.getBoundingClientRect().height > 0).map(b => b.getBoundingClientRect().height))
    };
  })()`);
  assert.ok(scrollCheck.after >= scrollCheck.sheetTop - 1, `Başlık kaydırınca kırpılmamalı (${scrollCheck.after} vs ${scrollCheck.sheetTop})`);
  assert.ok(Math.abs(scrollCheck.after - scrollCheck.before) < 2, "Başlık sabit kalmalı");
  assert.equal(scrollCheck.overflowX, false, "iPad bildirim gövdesinde yatay taşma olmamalı");
  assert.ok(scrollCheck.minBtnH >= 36, `Düğme yüksekliği >=36px olmalı (${scrollCheck.minBtnH})`);

  // Temizlenen başlık kontrolü
  const ev1Title = await js("document.querySelector('#oti-task-ev-1 .oti-notif-main strong')?.textContent?.trim() || ''");
  assert.doesNotMatch(ev1Title, /^Ekli görselin renk paletini/i, "Tekrarlı görsel öneki sadeleştirilmeli");
  assert.doesNotMatch(ev1Title, /Görselden çık/i, "Kesik Görselden çık eki kaldırılmalı");

  // Filtre sekmeleri: Dikkat -> Hatırlatmalar -> Tümü
  await js("[...document.querySelectorAll('.oti-notif-tab')].find(b => b.textContent.includes('Dikkat'))?.click()");
  await until("!document.querySelector('#oti-task-ev-1') && document.querySelector('#oti-task-ev-2')");
  const hasRetry = await js("Boolean(document.querySelector('#oti-task-ev-2')?.textContent?.includes('Tekrar dene'))");
  assert.equal(hasRetry, true, "Başarısız bildirimde Tekrar dene düğmesi olmalı");

  await js("[...document.querySelectorAll('.oti-notif-tab')].find(b => b.textContent.includes('Hatırlatmalar'))?.click()");
  await until("document.querySelector('#dot-reminder-rem-1')");

  await js("[...document.querySelectorAll('.oti-notif-tab')].find(b => b.textContent.includes('Tümü'))?.click()");
  await until("document.querySelector('#oti-task-ev-1')");

  // Okundu işaretle, Kaldır ve Okunanları temizle
  await js("document.querySelector('#oti-task-ev-2 button[aria-label=\"Okundu işaretle\"]')?.click()");
  await until("document.querySelector('#oti-task-ev-2[data-new=\"false\"]') && document.querySelector('#oti-task-ev-2 button[aria-label=\"Bildirimi kaldır\"]')");
  const callsAfterSeen = await js("window.__notifCalls");
  assert.ok(callsAfterSeen.seen.includes("ev-2"), "Okundu API çağrılmalı");

  await js("document.querySelector('#oti-task-ev-2 button[aria-label=\"Bildirimi kaldır\"]')?.click()");
  await until("!document.querySelector('#oti-task-ev-2')");
  const callsAfterDel = await js("window.__notifCalls");
  assert.ok(callsAfterDel.deleted.includes("ev-2"), "DELETE API çağrılmalı");

  await js("document.querySelector('.oti-notif-clear-btn')?.click()");
  await until("!document.querySelector('#oti-task-ev-3')");
  const callsAfterClear = await js("window.__notifCalls");
  assert.equal(callsAfterClear.cleared, 1, "clear-seen API çağrılmalı");

  // Bildirim ayarları görünümü
  await js("document.querySelector('.oti-notif-head button[aria-label=\"Bildirim ayarları\"]')?.click()");
  await until("document.querySelector('.oti-notif-prefs-card')");
  const settingsHeading = await js("document.querySelector('.oti-notif-title b')?.textContent?.trim()");
  assert.equal(settingsHeading, "Bildirim ayarları");
  await js("[...document.querySelectorAll('.oti-notif-body button')].find(b => b.textContent.includes('Bildirimlere dön'))?.click()");
  await until("document.querySelector('#oti-task-ev-1')");

  // Biten bildirime tıklayınca appId (saved-app) üzerinden proje açılmalı ve panel kapanmalı
  await js("document.querySelector('#oti-task-ev-1 .oti-notif-main')?.click()");
  await until("!document.querySelector('.oti-follow')");
  const callsAfterOpen = await js("window.__notifCalls");
  assert.ok(callsAfterOpen.seen.includes("ev-1"), "Bildirime dokununca okundu işaretlenmeli");

  // 2) Phone (390x844) + taşma kontrolü
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, mobile: true, deviceScaleFactor: 2 });
  await openNotifications();
  await until("document.querySelector('.oti-follow .oti-notif-body')");
  const mobCheck = await js(`(() => {
    const s = document.querySelector('.oti-follow');
    const b = s.querySelector('.oti-notif-body');
    return {
      sheetOverflow: s.scrollWidth > s.clientWidth + 1,
      bodyOverflow: b.scrollWidth > b.clientWidth + 1,
      headVisible: s.querySelector('.oti-notif-head').getBoundingClientRect().top >= s.getBoundingClientRect().top - 1
    };
  })()`);
  assert.equal(mobCheck.sheetOverflow, false, "Telefonda bildirim panelinde yatay taşma olmamalı");
  assert.equal(mobCheck.bodyOverflow, false, "Telefonda bildirim gövdesinde yatay taşma olmamalı");
  assert.equal(mobCheck.headVisible, true, "Telefonda başlık görünür olmalı");
});
