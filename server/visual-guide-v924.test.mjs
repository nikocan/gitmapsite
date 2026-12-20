// v9.24.0 — Görsel İletişim, Rehberli Sunum Kartları, Stüdyo Akışları ve Mobil/Masaüstü Chrome Doğrulaması
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, extname, join } from "node:path";
import test from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));
const read = (rel) => readFileSync(join(rootDir, rel), "utf8");
const qaChrome = process.env.GIT8_CHROMIUM || ["/usr/bin/google-chrome", "/usr/bin/chromium"].find(existsSync);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".webmanifest": "application/manifest+json"
};

test("v9.24.0 statik sözleşmeler: sürüm, önbellek sürümleri, K2b ve erişilebilirlik", () => {
  const indexHtml = read("index.html");
  const vgCss = read("spectrum/visual-guide.css");
  const vgJs = read("spectrum/visual-guide.js");
  const hubCss = read("skills/agent-hub.css");
  const hubJs = read("skills/agent-hub.js");
  const ideasJs = read("spectrum/daily-ideas.js");
  const catalogJs = read("spectrum/seven-catalog.js");
  const pagesJs = read("spectrum/seven-pages.js");
  const studioJs = read("spectrum/seven-studio.js");
  const flowJs = read("spectrum/studio-flow-stage.js");

  assert.match(indexHtml, /const VERSION="9\.(?:2[5-9]|[3-9]\d)\.\d+";/);
  assert.match(indexHtml, /\{v:"9\.25\.0",date:"2026-12-18",items:\[/);
  for (const asset of [
    "skills/agent-hub.css",
    "skills/agent-hub.js",
    "skills/core-panel.js",
    "skills/reports-panel.js",
    "spectrum/daily-ideas.js",
    "spectrum/studio-flow-stage.js",
    "spectrum/visual-guide.css",
    "spectrum/visual-guide.js",
    "spectrum/seven-studio.js",
    "spectrum/seven-catalog.js",
    "spectrum/seven-pages.js"
  ]) {
    const escaped = asset.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(indexHtml, new RegExp(`${escaped}\\?v=9\\.(?:2[5-9]|[3-9]\\d)\\.\\d+`), `${asset} için ?v>=9.25.0 bulunmalı`);
  }

  // K2b: kalın sol vurgu çizgisi yok
  for (const [name, css] of [["visual-guide.css", vgCss], ["agent-hub.css", hubCss]]) {
    assert.doesNotMatch(css, /border-(?:left|inline-start)(?:-width)?\s*:\s*[2-9](?:\.\d+)?px/i, `${name} K2b ihlali içermemeli`);
  }

  // Modern Web Guidance kontrolleri: @container, overscroll-behavior: contain, prefers-reduced-motion
  assert.match(vgCss, /container-type:\s*inline-size/);
  assert.match(vgCss, /@container\s*\(/);
  assert.match(vgCss, /dialog\.gm-idea-dialog[\s\S]*overscroll-behavior:\s*contain/);
  assert.match(vgCss, /dialog\.gm-idea-dialog::backdrop[\s\S]*overscroll-behavior:\s*contain/);
  assert.match(vgCss, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);

  // Agent Hub uzayan avatar hatası düzeltilmiş olmalı (.hub-card-top > span yerine .hub-card-info)
  assert.doesNotMatch(hubCss, /\.hub-card-top\s*>\s*span\s*\{/);
  assert.match(hubCss, /\.hub-card-info\s*\{/);
  assert.match(hubCss, /\.hub-av\{[^}]*flex:0 0 auto/);

  // Tüm hedef ekranlarda görsel rehber ve kart bileşenleri entegre (Studio başlangıcı sade kalır)
  assert.ok(vgJs.includes("VisualPageHero") && vgJs.includes("CardVisual") && vgJs.includes("StudioFlowGuide"));
  assert.ok(ideasJs.includes("gm-idea-dialog") && ideasJs.includes("gm-idea-card") && ideasJs.includes("VisualPageHero"));
  assert.ok(catalogJs.includes("gm-git8-flow-strip") && !catalogJs.includes("gm-wish-card") && catalogJs.includes('scene="git8-flow"'));
  assert.ok(hubJs.includes('scene="agent-hub"') && hubJs.includes("gm-vkpi-grid") && hubJs.includes("gm-hub-tab-guide"));
  assert.ok(!pagesJs.includes("gm-oti-visual-cards"));
  assert.ok(!studioJs.includes("StudioFlowGuide") && !studioJs.includes("gm-ws-goal-card is-visual"));
  assert.ok(flowJs.includes("gm-sfs-howto"));

  // Sözdizimi denetimi (tüm JS dosyaları geçerli JS olmalı)
  for (const rel of [
    "spectrum/visual-guide.js",
    "spectrum/daily-ideas.js",
    "skills/agent-hub.js",
    "skills/core-panel.js",
    "skills/reports-panel.js",
    "spectrum/seven-catalog.js",
    "spectrum/seven-pages.js",
    "spectrum/seven-studio.js",
    "spectrum/studio-flow-stage.js"
  ]) {
    assert.doesNotThrow(() => new vm.Script(read(rel), { filename: rel }), `${rel} geçerli JS sözdizimine sahip olmalı`);
  }
});

test("v9.24.0 GitmappVisualGuide ve GitmappDailyIdeas VM render + XSS güvenliği", () => {
  const sandbox = { window: undefined, globalThis: undefined };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(read("spectrum/visual-guide.js"), sandbox);
  vm.runInNewContext(read("spectrum/daily-ideas.js"), sandbox);

  const mockHtml = (strings, ...values) => ({ strings, values });
  const vg = sandbox.GitmappVisualGuide({ React: {}, html: mockHtml });
  for (const scene of ["daily-ideas", "git8-flow", "agent-hub", "studio-preview", "studio-design", "action-center", "projects-hub", "studio-create"]) {
    const out = vg.HeroScene({ scene });
    assert.ok(out.strings.join("").includes('aria-hidden="true"'), `${scene} dekoratif SVG aria-hidden taşımalı`);
  }
  const hero = vg.VisualPageHero({
    eyebrow: "Test",
    title: "Başlık",
    description: "Açıklama",
    scene: "git8-flow",
    steps: [{ title: "Adım 1", desc: "Örnek" }],
    legend: [{ label: "Terim", text: "Anlamı" }]
  });
  assert.ok(hero.strings.join("").includes("gm-vhero"));

  const prompt = sandbox.GitmappDailyIdeas.buildPrompt({
    trTitle: 'Demo "><script>alert(1)</script>',
    category: "Yazılım ve araçlar",
    kind: "app",
    summary: "Özgün ürün brifi özeti",
    screenDetails: [{ name: "Pano", desc: "Ana özet" }, { name: "Kayıtlar", desc: "Liste ve filtre" }],
    features: ["Hızlı arama"]
  });
  assert.ok(prompt.includes("Pano"));
  assert.ok(prompt.includes("Hızlı arama"));
  assert.ok(!prompt.includes("<script>"));
  assert.ok(!read("spectrum/daily-ideas.js").includes("<iframe"));
  assert.ok(!read("spectrum/daily-ideas.js").includes("Aktif Akış"));
});

test("v9.24.0 Headless Chrome E2E: Git8, Günlük Fikirler, Ajan Merkezi, Eylem Merkezi ve Stüdyo (Masaüstü & iPhone)", { skip: !qaChrome }, async () => {
  const mockUser = { id: "u-demo", name: "Demo Kullanıcı", email: "demo@gitmapp.test", credits: 120, akis: true, verified: true };
  const mockIdeas = {
    enabled: true,
    nextAt: Date.now() + 3600_000,
    last: { day: "2026-12-18", phase: "complete", count: 3, sources: [{ name: "GitHub", count: 20, ok: true }] },
    ideas: [
      { identity: "gh:demo/zword", title: "zword", category: "Yazılım ve araçlar", layout: "arac", accent: "#60a5fa", source: "GitHub", url: "https://github.com/demo/zword", signal: 500, description: "Kod analiz ve tersine mühendislik aracı.", goal: "Hızlı ikili dosya inceleme akışı.", screens: ["Başlangıç", "Çalışma alanı", "Sonuç"] },
      { identity: "gh:demo/shop", title: "butik-sepet", category: "Alışveriş ve ticaret", layout: "ticaret", accent: "#34d399", source: "GitHub", url: "https://github.com/demo/shop", signal: 310, description: "Hızlı mobil vitrin ve sepet akışı.", goal: "Ürün keşfi ve tek adımlı ödeme.", screens: ["Vitrin", "Sepet", "Onay"] }
    ]
  };
  const mockAutomations = {
    rules: [
      { id: "r1", name: "Yeni proje takibi", description: "Hesaba eklenen projeler için ilk incelemeyi hatırlatır.", event: "published", title_filter: "", message: "Canlı sayfayı kontrol et.", enabled: true, last_run_at: "2026-12-18 08:31:00" }
    ],
    messages: [
      { id: "m1", project: "Örnek Mağaza", rule_name: "Yeni proje takibi", message: "Canlı sayfayı kontrol et.", source: "rule", created: "2026-12-18 08:31:00", read_at: null }
    ]
  };
  const mockHubMeta = {
    ai: true,
    services: [
      { id: "erp", name: "ERP danışmanlığı", icon: "briefcase", color: "#60a5fa" },
      { id: "performans", name: "Performans ve işletim", icon: "zap", color: "#fbbf24" },
      { id: "guvenlik", name: "Güvenlik", icon: "shield", color: "#fb7185" }
    ],
    tools: { scan: { name: "Tarama", desc: "Salt okunur kontrol" } },
    templates: [
      { id: "t1", name: "Ofis Asistanı", service: "erp", tagline: "Mail, stok ve fatura özeti", tools: ["scan"], evals: 3, tier: "dengeli" }
    ]
  };
  const mockHubAgents = {
    week: { runs: 4, avgScore: 86 },
    agents: [
      { id: "a1", name: "Ofis Asistanı", service: "erp", version: 1, status: "yayinda", tagline: "Mail kontrolü, stok ve fatura takibi, özet raporlar ve uyarılar", model: "", allowWrite: false, eval: 82, lint: 82, dailyRuns: 10, dailyCredits: 30, today: { runs: 2, credits: 6 }, runs: 5, up: 4, down: 0, sites: 2, lastRun: "2026-12-18 08:00:00" },
      { id: "a2", name: "Kişisel Asistan", service: "performans", version: 1, status: "yayinda", tagline: "Gmail okuma, kişisel asistanlık ve spor/sağlık öneri asistanı", model: "", allowWrite: false, eval: 74, lint: 74, dailyRuns: 10, dailyCredits: 30, today: { runs: 0, credits: 0 }, runs: 0, up: 0, down: 0, sites: 0, lastRun: null }
    ]
  };

  const pageHtml = read("index.html");
  const baseFixture = read("tools/acceptance/v6280-fixture.js").replace("6.28.0", pageHtml.match(/const VERSION="([^"]+)"/)[1]);
  const qaExt = `
  (function(){
    sessionStorage.setItem("gmWelcomeGuest", "1");
    localStorage.setItem("gms_studioPrefs", JSON.stringify({ mode: "hizli", autoMode: false, kind: "app" }));
    const mockIdeas = ${JSON.stringify(mockIdeas)};
    const mockAutomations = ${JSON.stringify(mockAutomations)};
    const mockHubMeta = ${JSON.stringify(mockHubMeta)};
    const mockHubAgents = ${JSON.stringify(mockHubAgents)};
    const origFetch = window.fetch.bind(window);
    const jsonRes = (data) => Promise.resolve(new Response(JSON.stringify(data), { status: 200, headers: { "Content-Type": "application/json" } }));
    window.fetch = async (input, options = {}) => {
      const u = new URL(typeof input === "string" ? input : input.url, location.href);
      if (u.pathname === "/api/discovery/daily-ideas") return jsonRes(mockIdeas);
      if (u.pathname === "/api/automations") return jsonRes(mockAutomations);
      if (u.pathname === "/api/hub/meta") return jsonRes(mockHubMeta);
      if (u.pathname === "/api/hub/agents") return jsonRes(mockHubAgents);
      if (u.pathname === "/api/hub/runs") return jsonRes({ runs: [] });
      return origFetch(input, options);
    };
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
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const ext = extname(fp);
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(readFileSync(fp));
  });

  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const profileDir = mkdtempSync(join(tmpdir(), "gm-v924-chrome-"));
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
  const deadline = Date.now() + 12000;
  let stderrBuf = "";
  chrome.stderr.on("data", (d) => {
    stderrBuf += d.toString();
    const m = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
    if (m) wsUrl = m[1];
  });
  while (!wsUrl && Date.now() < deadline) await wait(60);
  assert.ok(wsUrl, "Headless Chrome DevTools başlatılamadı: " + stderrBuf);

  const pagesRes = await fetch(wsUrl.replace(/^ws:/, "http:").replace(/\/devtools\/browser\/.*$/, "/json/list"));
  const targets = await pagesRes.json();
  const pageTarget = targets.find((t) => t.type === "page");
  assert.ok(pageTarget?.webSocketDebuggerUrl, "Sayfa hedefi bulunamadı");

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
  const evalJs = async (expression) => {
    const res = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.text + ": " + JSON.stringify(res.exceptionDetails.exception));
    return res.result?.value;
  };

  try {
    await send("Page.enable");
    await send("Runtime.enable");

    const saveDir = process.env.SAVE_SCREENS_DIR || "";
    if (saveDir) mkdirSync(saveDir, { recursive: true });

    await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await send("Page.navigate", { url: `${baseUrl}/#ajanlar` });
    await wait(1600);

    const checkRoute = async (name, hash, vp, afterLoad) => {
      await send("Emulation.setDeviceMetricsOverride", { width: vp.w, height: vp.h, deviceScaleFactor: 2, mobile: vp.mobile });
      await evalJs(`location.hash = ${JSON.stringify(hash)}; window.scrollTo(0, 0); document.documentElement.setAttribute("data-spectrum", "dark"); document.documentElement.setAttribute("data-appearance", "dark");`);
      await wait(850);
      if (afterLoad) await afterLoad();
      const metrics = await evalJs(`({
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        vheroes: document.querySelectorAll(".gm-vhero").length,
        vsteps: document.querySelectorAll(".gm-vstep").length,
        vcards: document.querySelectorAll(".gm-vcard-stage").length,
        hubAvBoxes: [...document.querySelectorAll(".hub-card .hub-av")].map(el => {
          const r = el.getBoundingClientRect();
          return { w: Math.round(r.width), h: Math.round(r.height) };
        }),
        ideaDialogOpen: !!document.querySelector("dialog.gm-idea-dialog[open]"),
        studioLight: document.querySelectorAll(".studio-room-start .gm-home-light").length,
        studioGuide: document.querySelectorAll(".gm-studio-flow-guide").length,
        studioPrompt: !!document.querySelector(".studio-room-start textarea.gta"),
        otiCards: document.querySelectorAll(".gm-oti-vcard").length
      })`);
      assert.ok(metrics.overflow <= 2, `${name} (${vp.w}px) yatay taşma olmamalı: ${metrics.overflow}px`);
      if (saveDir) {
        const shot = await send("Page.captureScreenshot", { format: "png" });
        writeFileSync(join(saveDir, `${name}-${vp.w}x${vp.h}.png`), Buffer.from(shot.data, "base64"));
      }
      return metrics;
    };

    const mobile = { w: 390, h: 844, mobile: true };
    const desktop = { w: 1280, h: 800, mobile: false };

    // 1) Ajan Operasyon Merkezi (iPhone + Desktop)
    const hubMob = await checkRoute("agent-hub", "#ajanlar", mobile);
    assert.ok(hubMob.vheroes >= 1, "Ajan Merkezinde VisualPageHero görünmeli");
    assert.ok(hubMob.vcards >= 2, "Ajan kartlarında CardVisual görünmeli");
    assert.ok(hubMob.hubAvBoxes.length >= 2, "Ajan avatarları görünmeli");
    for (const box of hubMob.hubAvBoxes) {
      assert.ok(box.w <= 48 && box.h <= 48 && Math.abs(box.w - box.h) <= 4, `Avatar uzamamalı (40x40 beklenir, gelen ${box.w}x${box.h})`);
    }
    await checkRoute("agent-hub-cards", "#ajanlar", mobile, async () => {
      await evalJs(`document.querySelector(".hub-grid")?.scrollIntoView({ behavior: "instant" })`);
      await wait(250);
    });
    await checkRoute("agent-hub-desk", "#ajanlar", desktop);

    // 2) Git8 + Günlük Fikirler (iPhone) + Fikir Önizleme Modalı
    const git8Mob = await checkRoute("git8-ideas", "#otomasyon", mobile);
    assert.ok(git8Mob.vheroes >= 2, "Otomasyon sayfasında hem Günlük Fikirler hem Git8 VisualPageHero görünmeli");
    assert.ok(git8Mob.vcards >= 2, "Günlük Fikir kartlarında CardVisual görünmeli");

    await checkRoute("git8-rules-mob", "#otomasyon", mobile, async () => {
      await evalJs(`document.querySelector(".project-flow")?.scrollIntoView({ behavior: "instant" })`);
      await wait(250);
    });

    const modalMetrics = await checkRoute("daily-idea-modal", "#otomasyon", mobile, async () => {
      await evalJs(`document.querySelector(".gm-idea-card")?.click()`);
      await wait(450);
    });
    assert.equal(modalMetrics.ideaDialogOpen, true, "Günlük Fikir önizleme diyalogu açılmalı");
    await evalJs(`document.querySelector("dialog.gm-idea-dialog button")?.click()`);
    await wait(200);

    // 3) Stüdyo başlangıç ekranı (iPhone + Desktop)
    const stMob = await checkRoute("studio-start", "#studio", mobile);
    assert.equal(stMob.studioGuide, 0, "Stüdyo başlangıcında StudioFlowGuide kaldırılmış olmalı");
    assert.equal(stMob.otiCards, 0, "Stüdyo başlangıcında görsel rehber kartı olmamalı");
    assert.ok(stMob.studioLight >= 1 && stMob.studioPrompt, "Stüdyo başlangıcı temiz ışık süzmesi ve prompt ile görünmeli");
    await checkRoute("studio-start-desk", "#studio", desktop);

    // 4) Eylem Merkezi (Desktop)
    const acDesk = await checkRoute("action-center-desk", "#eylem", desktop);
    assert.ok(acDesk.vheroes >= 1, "Eylem Merkezinde VisualPageHero görünmeli");

    assert.equal(pageErrors.length, 0, "Sayfada çalışma zamanı hatası olmamalı: " + pageErrors.join("; "));
  } finally {
    try { ws.close(); } catch {}
    try { chrome.kill("SIGKILL"); } catch {}
    await new Promise((r) => { chrome.once("exit", r); setTimeout(r, 800); });
    try { server.close(); } catch {}
    try { rmSync(profileDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }); } catch {}
  }
});
