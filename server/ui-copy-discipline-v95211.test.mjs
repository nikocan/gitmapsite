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

const MODIFIED_JS_V95211 = [
  "catalog/connector-host.js",
  "spectrum/right-web-panel.js",
  "spectrum/multi-repo.js",
  "spectrum/dot.js",
  "spectrum/repo-pipeline.js",
  "spectrum/server-workspace.js",
  "spectrum/google-workspace.js",
  "spectrum/antigravity-workbench.js",
  "spectrum/seven-studio.js",
  "spectrum/seven-pages.js",
  "spectrum/publish-center.js",
];

function findChrome() {
  return process.env.GIT8_CHROMIUM || [
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/opt/google/chrome/chrome",
  ].find((p) => existsSync(p));
}

test("v9.52.11 statik sözleşme: ARAYUZ-SOZLUGU, K10, sürüm, önbellek ve temiz etiketler", () => {
  const read = (rel) => readFileSync(join(ROOT, rel), "utf8");
  const glossary = read("docs/ARAYUZ-SOZLUGU.md");
  const claude = read("CLAUDE.md");
  const agents = read("AGENTS.md");
  const idx = read("index.html");

  assert.match(glossary, /Tek Doğru Terim Tablosu/);
  assert.match(glossary, /Ham kopyalama yasağı/);
  assert.match(glossary, /Sekme-başlık tekrarı yasağı/);
  assert.ok(claude.length <= 5000, `CLAUDE.md 5000 karakter altında olmalı (${claude.length})`);
  assert.match(claude, /ARAYUZ-SOZLUGU\.md/);
  assert.match(agents, /ARAYUZ-SOZLUGU\.md/);

  assert.match(idx, /const VERSION="9\.(?:52\.(?:1[1-9]|[2-9]\d)|5[3-9]\.\d+|[6-9]\d\.\d+)";/);
  assert.match(idx, /\{v:"9\.52\.11",date:"2026-12-20",items:\[/);
  assert.doesNotMatch(idx, /Canlıya Al düğmesine dokun/);

  const forbidden = [
    /Canlıya\s+Al\s*\/\s*Yayınla/i,
    /Dağıtım\s+ve\s+Yayın/i,
    /Dallar\s*&\s*PR/i,
    /Depo\s*&\s*PR/i,
    /Yayın\s*\/\s*Teslim/i,
    /Yayın\s*\/\s*Masaüstü/i,
    /İzinleri\s+Güncelle\s*\/\s*Yenile/i,
    /Sunucu\s*\/\s*Hosting\s+Profili/i,
    /Web\s+Adresi\s+ve\s+Yayınla/i,
    /yakalanan\s+kaynağı/i,
    /ör\.\s*nikocan\/eczab2b/i,
  ];

  for (const rel of MODIFIED_JS_V95211) {
    const escaped = rel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(
      idx,
      new RegExp(`${escaped}\\?v=9\\.(?:52\\.(?:1[1-9]|[2-9]\\d)|5[3-9]\\.\\d+|[6-9]\\d\\.\\d+)`),
      `${rel} için ?v>=9.52.11 index.html içinde bulunmalı`
    );
    const src = read(rel);
    new Function(src);
    const lines = src.split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l));
    for (const re of forbidden) {
      assert.doesNotMatch(lines.join("\n"), re, `${rel} içinde yasaklı etiket kaldı: ${re}`);
    }
  }
});

const chrome = findChrome();
test("v9.52.11 Chrome E2E: Yan sohbet, Yayın ve Oti bölünmüş ekranda tekrar başlık ve eş anlamlı yığma yok", { skip: !chrome, timeout: 120000 }, async (t) => {
  const testUser = {
    id: "u-copy-test",
    name: "Test Kullanıcısı",
    nickname: "Test",
    email: "test@gitmapp.test",
    role: "user",
    credits: 100,
    unlimitedCredits: true,
    onboarded: true,
  };
  const json = (obj) => JSON.stringify(obj);

  const web = http.createServer((req, res) => {
    const u = new URL(req.url || "/", "http://127.0.0.1");
    const p = u.pathname;
    if (p === "/config.js") {
      res.writeHead(200, { "Content-Type": MIME[".js"] });
      res.end(`window.GMS_CONFIG = { api: "http://127.0.0.1:${web.address().port}" };\n`);
      return;
    }
    if (p.startsWith("/api/")) {
      res.writeHead(200, { "Content-Type": MIME[".json"] });
      if (p === "/api/auth/me") return res.end(json({ user: testUser }));
      if (p === "/api/health") return res.end(json({ ok: true, ai: true, voice: false, tts: false }));
      if (p === "/api/models" || p === "/api/ai/models") return res.end(json({ ok: true, models: [{ id: "gopilot", label: "Gopilot" }], defaultProvider: "gitmapp", byok: [] }));
      if (p === "/api/me/apps" || p === "/api/apps") return res.end(json({ apps: [{ id: "app-1", title: "Örnek Proje", kind: "app" }] }));
      if (p === "/api/me/github/repos") return res.end(json({ repos: [] }));
      if (p === "/api/dot/state" || p === "/api/admin/dot/state") {
        return res.end(json({ messages: [], work: null, voice: false, tts: false, voiceProviders: {}, reminders: [], myApps: [{ id: "app-1", title: "Örnek Proje", kind: "app" }], recommendedSkills: [] }));
      }
      if (p === "/api/discovery/daily-ideas") return res.end(json({ ideas: [] }));
      if (p === "/api/me/open-developments") return res.end(json({ activeJobs: [], openPulls: [], activeBranches: [], recentCommits: [] }));
      if (p === "/api/me/connectors") return res.end(json({ items: [] }));
      return res.end(json({ ok: true, items: [], data: [] }));
    }
    const safePath = p === "/" ? "index.html" : p.replace(/^\/+/, "");
    const abs = resolve(ROOT, safePath);
    if (!abs.startsWith(ROOT) || !existsSync(abs)) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    let body = readFileSync(abs);
    if (safePath === "index.html") {
      body = body.toString("utf8").replace(/<link[^>]+fonts\.(?:googleapis|gstatic)[^>]*>/g, "");
    }
    res.writeHead(200, { "Content-Type": MIME[extname(abs)] || "application/octet-stream" });
    res.end(body);
  });
  await new Promise((r) => web.listen(0, "127.0.0.1", r));

  const profile = mkdtempSync(join(tmpdir(), "gm-v95211-chrome-"));
  const proc = spawn(chrome, [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--disable-dev-shm-usage",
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
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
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
    throw new Error("Beklenen durum oluşmadı: " + expr);
  };

  await cdp("Runtime.enable");
  await cdp("Page.enable");
  await cdp("Page.addScriptToEvaluateOnNewDocument", {
    source: "try{localStorage.setItem('gms_tok',JSON.stringify('v95211-test-token'))}catch{}",
  });
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, mobile: false, deviceScaleFactor: 1 });
  await cdp("Page.navigate", { url: `http://127.0.0.1:${web.address().port}/#studio` });
  await until("document.querySelector('.app.work-shell')");

  // 1) Sağ panel -> Yan sohbet sekmesi: panel içinde 'Yan sohbet' tekrar başlığı olmamalı
  await js("dispatchEvent(new CustomEvent('gm:magic-panel', { detail: { tab: 'tech', open: true } }))");
  await until("document.querySelector('.ag-rp-tabs button[role=tab]') && document.querySelector('.ag-tech-pills')");
  await js("document.querySelector('.ag-rp-tabs button[aria-label=\"Yan sohbet\"]')?.click()");
  await until("document.querySelector('.gm-side-chat') && !document.querySelector('.gm-side-chat').hidden");
  const sideChatCtx = await js("document.querySelector('.gm-side-chat .gm-rp-ctxbar')?.textContent?.trim() || ''");
  assert.doesNotMatch(sideChatCtx, /Yan sohbet/i, "Yan sohbet panelinde başlık sekme adıyla tekrarlanmamalı");

  // 2) Sağ panel -> Teknik Alan -> Yayın: Dallar/Yayın etiketleri, tek Yayınla düğmesi, tekrar düğme yok
  await js("dispatchEvent(new CustomEvent('gm:magic-panel', { detail: { tab: 'tech', open: true } }))");
  await until("document.querySelector('.ag-tech-pills button')");
  const techLabels = await js("[...document.querySelectorAll('.ag-tech-pills button')].map(b => b.textContent.trim())");
  assert.ok(techLabels.includes("Dallar"), "Teknik Alan içinde Dallar sekmesi olmalı: " + techLabels.join(", "));
  assert.ok(techLabels.includes("Yayın"), "Teknik Alan içinde Yayın sekmesi olmalı: " + techLabels.join(", "));
  assert.equal(techLabels.includes("Dallar & PR"), false, "Eski Dallar & PR etiketi olmamalı");
  assert.equal(techLabels.includes("Dağıtım"), false, "Eski Dağıtım sekme etiketi olmamalı");

  await js("[...document.querySelectorAll('.ag-tech-pills button')].find(b => b.textContent.trim() === 'Yayın')?.click()");
  await until("document.querySelector('.ag-reader-card h3')");
  const pubCard = await js(`({
    heading: document.querySelector('.ag-reader-card h3')?.textContent?.trim() || '',
    buttons: [...document.querySelectorAll('.ag-reader-card .ag-reader-actions button')].map(b => b.textContent.replace(/\\s+/g,' ').trim())
  })`);
  assert.equal(pubCard.heading, "Uygulamanı yayınla", "Yayın başlığı sekme adıyla veya eş anlamlı yığmayla tekrarlanmamalı");
  assert.deepEqual(pubCard.buttons, ["Yayınla"], "Yayın kartında yalnız tek Yayınla düğmesi olmalı (üstteki sekmeler tekrarlanmamalı)");

  // 3) Oti bölünmüş ekran (Geliştir): sol ve sağ bölme başlıkları üst çubuğu tekrarlamamalı
  await js("dispatchEvent(new CustomEvent('gm:dot-open', { detail: { panel: 'chat', layout: 'split' } }))");
  await until("document.querySelector('.gm-dot-workspace')");
  await js("[...document.querySelectorAll('.oti-layout-btn')].find(b => b.textContent.trim() === 'Geliştir')?.click()");
  await until("document.querySelector('#oti-studio-flow .oti-pane-head strong') && document.querySelector('.oti-pane-subbar strong')");
  const otiHeads = await js(`({
    topStatus: document.querySelector('.gm-dot-heading p[role=status]')?.textContent?.trim() || '',
    leftSub: document.querySelector('.oti-pane-subbar')?.textContent?.replace(/\\s+/g,' ').trim() || '',
    rightTitle: document.querySelector('#oti-studio-flow .oti-pane-head strong')?.textContent?.trim() || '',
    rightStatus: document.querySelector('#oti-studio-flow .oti-pane-head small[role=status]')?.textContent?.trim() || '',
  })`);
  assert.equal(otiHeads.leftSub, "Sohbet", "Sol bölme başlığı 'Oti Sohbet · Geliştirme hedefi' yerine sade 'Sohbet' olmalı");
  assert.equal(otiHeads.rightTitle, "Çalışma akışı", "Sağ bölme başlığı üstteki 'Geliştir' sekmesini tekrarlamamalı");
  if (otiHeads.rightStatus) {
    assert.notEqual(otiHeads.rightStatus, otiHeads.topStatus, "Sağ bölme durumu üst çubuk durumunu aynen tekrarlamamalı");
  }
});
