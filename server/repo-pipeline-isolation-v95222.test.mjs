import { describe, it } from "node:test";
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
const read = (rel) => readFileSync(join(ROOT, rel), "utf8");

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

const chrome = process.env.GIT8_CHROMIUM || [
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/opt/google/chrome/chrome",
].find((p) => existsSync(p));

describe("v9.52.22 repo-pipeline isolation, GhImport 413 & Code Agent handoff", () => {
  it("keeps modified client scripts syntactically valid", () => {
    for (const rel of [
      "spectrum/repo-pipeline.js",
      "spectrum/seven-studio.js",
      "spectrum/seven-pages.js",
    ]) {
      const src = read(rel);
      assert.doesNotThrow(() => new Function(src), `syntax error in ${rel}`);
    }
  });

  it("gates effectiveHtml and Studio transfer whenever a repo lacks preview", () => {
    const src = read("spectrum/repo-pipeline.js");
    assert.match(src, /onOpenCodeAgent/);
    assert.match(src, /const \[previewErr, setPreviewErr\] = useState\(""\);/);
    assert.match(src, /const isDifferentRepo = Boolean\(normRepo\(targetRepoFull\) && normRepo\(targetRepoFull\) !== normRepo\(initialRepo\)\);/);
    assert.match(src, /const effectiveHtml = targetRepoFull\s*\?\s*\(previewRes\?\.html \|\| \(!isDifferentRepo \? activeHtml : ""\)\)/);
    assert.match(src, /const blockedWithoutPreview = Boolean\(targetRepoFull && !effectiveHtml\);/);

    const injectBlock = src.slice(src.indexOf("async function injectConnector"), src.indexOf("async function generateDesktopPackage"));
    assert.match(injectBlock, /const htmlToUse = effectiveHtml;/);
    assert.doesNotMatch(injectBlock, /previewRes\?\.html \|\| activeHtml/);

    const desktopBlock = src.slice(src.indexOf("async function generateDesktopPackage"), src.indexOf("function downloadDesktopZip"));
    assert.match(desktopBlock, /const htmlToUse = effectiveHtml;/);
    assert.doesNotMatch(desktopBlock, /previewRes\?\.html \|\| activeHtml/);

    const sendBlock = src.slice(src.indexOf("function sendToStudio"), src.indexOf("const filteredRepos"));
    assert.match(sendBlock, /if \(blockedWithoutPreview\)/);
    assert.match(sendBlock, /html:\s*effectiveHtml/);
    assert.match(sendBlock, /isRepoSwitch:\s*isDifferentRepo/);
    assert.match(sendBlock, /isMultiFileServerRepo:/);

    assert.match(src, /previewErr && analysis\.repo\.kind !== "none"/);
    assert.match(src, /Kod Ajanı'nda Aç/);
    assert.match(src, /disabled=\$\{!steps\.length \|\| blockedWithoutPreview\}/);
    assert.match(src, /aria-label="Depodaki başka bir HTML sayfasını seç"/);
  });

  it("isolates repo switch in seven-studio.js via switchProject with source provenance and resets game kind", () => {
    const src = read("spectrum/seven-studio.js");
    const fnStart = src.indexOf("function applyRepoPipelinePlan(");
    assert.ok(fnStart > -1, "applyRepoPipelinePlan must exist");
    const fnBlock = src.slice(fnStart, src.indexOf("function editCommit(", fnStart));

    assert.match(fnBlock, /if\(switchingRepo&&!nextHtml\)\{/);
    assert.match(fnBlock, /source:"github:"\+targetRepo/);
    assert.match(fnBlock, /switchProject\(nextProject\)/);
    assert.match(fnBlock, /prefsRef\.current\.kind==="game"/);
    assert.match(fnBlock, /const nextKey=analysisKey\(studioScope\(account,nextProject\),nextChatId\);/);
    assert.match(fnBlock, /\},nextKey\);/);

    assert.match(src, /onOpenCodeAgent=\$\{\(repoFull,branchName\)=>\{[\s\S]{0,220}gm:codeAgentWantRepo[\s\S]{0,120}go\("kod-ajani"\)/);
    assert.ok(src.includes('spectrum-studio-start">${gtPanel}${pipelineModalEl()}'), "pipelineModalEl must render in blank Studio");
    assert.ok(src.includes('detachBranch}/>`}${pipelineModalEl()}'), "pipelineModalEl must render in active Studio");
  });

  it("handles 413 import failures and Kod Ajanı handoff in both CodeAgent and GhImport", () => {
    const src = read("spectrum/seven-pages.js");
    const caStart = src.indexOf("function CodeAgent(");
    assert.ok(caStart > -1, "CodeAgent must exist");
    const caBlock = src.slice(caStart, caStart + 3500);
    assert.match(caBlock, /sessionStorage\.getItem\("gm:codeAgentWantRepo"\)/);
    assert.match(caBlock, /sessionStorage\.removeItem\("gm:codeAgentWantRepo"\)/);
    assert.match(caBlock, /setForm\(\{repo:want\.repo,branch:want\.branch\|\|"main"/);

    const ghStart = src.indexOf("function GhImport(");
    assert.ok(ghStart > -1, "GhImport must exist");
    const ghBlock = src.slice(ghStart, src.indexOf("const KIND_TR=", ghStart));
    assert.match(ghBlock, /const importFailed=Boolean\(err&&!res\)/);
    assert.match(ghBlock, /hasServerWarn=Boolean\(info&&\(info\.checks\|\|\[\]\)\.some/);
    assert.match(ghBlock, /Kod Ajanı'nda aç/);
    assert.match(ghBlock, /gm:codeAgentWantRepo/);
    assert.match(ghBlock, /info\.kind==="build"\|\|\(importFailed&&info\.kind!=="none"\)/);
    assert.match(ghBlock, /\(review&&info\.kind==="none"\)\|\|importFailed\|\|hasServerWarn/);
  });

  it("uses subtle border without thick left accent bar in repo-pipeline.css", () => {
    const css = read("spectrum/repo-pipeline.css");
    assert.match(css, /\.gm-rp-workflow-box\s*\{/);
    assert.match(css, /\.gm-rp-preview-err\s*\{/);
    assert.doesNotMatch(css, /border-left\s*:\s*[2-9]px/);
  });

  it("bumps VERSION, CHANGELOG, and all four asset query strings to >=9.52.22 while preserving v9.52.21 note", () => {
    const idx = read("index.html");
    assert.match(idx, /const VERSION="9\.(?:52\.(?:2[2-9]|[3-9]\d)|5[3-9]\.\d+|[6-9]\d\.\d+)";/);
    assert.match(idx, /\{v:"9\.52\.22",date:"2026-12-20",items:\[/);
    assert.match(idx, /\{v:"9\.52\.21",date:"2026-12-20",items:\[/);
    for (const asset of [
      "spectrum/repo-pipeline.css",
      "spectrum/repo-pipeline.js",
      "spectrum/seven-studio.js",
      "spectrum/seven-pages.js",
    ]) {
      const escaped = asset.replace(/\./g, "\\.");
      assert.match(
        idx,
        new RegExp(`${escaped}\\?v=9\\.(?:52\\.(?:2[2-9]|[3-9]\\d)|5[3-9]\\.\\d+|[6-9]\\d\\.\\d+)`),
        `${asset} için ?v>=9.52.22 bulunmalı`
      );
    }
  });

  it("Headless Chrome E2E: large server repo 413 gates Studio transfer, builds isolated prototype, and preserves prior game", { skip: !chrome, timeout: 120000 }, async (t) => {
    const testUser = {
      id: "u-pipe-test",
      name: "Test Yönetici",
      nickname: "Yönetici",
      email: "admin@gitmapp.test",
      role: "admin",
      admin: true,
      github: "demo",
      github_login: "demo",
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
      if (p === "/api/github/import") {
        res.writeHead(413, { "Content-Type": MIME[".json"] });
        res.end(json({ error: "Birleştirilmiş sayfa çok büyük (1590 KB, sınır 1,5 MB). Daha küçük bir klasör ya da sayfa seç ya da yapay zekâyla sadeleştirerek dönüştür." }));
        return;
      }
      if (p === "/api/github/prototype") {
        res.writeHead(200, {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache",
          "Connection": "keep-alive",
        });
        res.write(`data: ${json({ t: "delta", d: "<!doctype html><html>" })}\n\n`);
        res.write(`data: ${json({
          t: "done",
          html: "<!doctype html><html><head><title>Platform Prototip</title></head><body><h1>Platform Prototip</h1></body></html>",
          title: "Platform Prototip",
          repo: { full: "demo/platform", name: "platform", ref: "main", sha: "def123456789" },
          spent: 0,
          credits: 100,
        })}\n\n`);
        res.end();
        return;
      }
      if (p.startsWith("/api/")) {
        res.writeHead(200, { "Content-Type": MIME[".json"] });
        if (p === "/api/auth/me") return res.end(json({ user: testUser }));
        if (p === "/api/health") return res.end(json({ ok: true, ai: true, voice: false, tts: false }));
        if (p === "/api/models" || p === "/api/ai/models") return res.end(json({ ok: true, platform: [{ id: "gopilot", label: "Gopilot", credits: 1 }], default: "gopilot", models: [{ id: "gopilot", label: "Gopilot" }], defaultProvider: "gitmapp", byok: [] }));
        if (p === "/api/me/apps" || p === "/api/apps") return res.end(json({ apps: [] }));
        if (p === "/api/me/github/repos") {
          return res.end(json({
            repos: [{
              full_name: "demo/platform",
              name: "platform",
              default_branch: "main",
              private: false,
              description: "Çok dosyalı sunucu platformu",
            }],
          }));
        }
        if (p === "/api/dot/supabase") return res.end(json({ configured: false, connected: false }));
        if (p === "/api/repo-pipeline/analyze") {
          return res.end(json({
            repo: {
              repo: { owner: "demo", name: "platform", full: "demo/platform", ref: "main", sha: "def123456789", lang: "JavaScript", private: false },
              kind: "static",
              entry: "index.html",
              framework: null,
              ui: [],
              pages: null,
              homepage: null,
              pagesList: ["about.html"],
              deps: [],
              checks: [{ st: "ok", t: "Depo okundu: 3745 dosya" }, { st: "warn", t: "47 sunucu tarafı dosya var; bunlar Gitmapp'te çalıştırılmaz." }],
            },
            structure: [{ name: "server", count: 47 }],
            fileCounts: { total: 3745 },
            workflow: {
              mode: "code_agent",
              canDirectPreview: false,
              requiresConversion: true,
              isMultiFileServerRepo: true,
              isAdmin: true,
              serverFileCount: 47,
              totalFiles: 3745,
              title: "Çok dosyalı ve sunuculu depo — Kod Ajanı önerilir",
              summary: "Bu depo 3745 dosya ve 47 sunucu dosyası içeriyor. Gerçek depo geliştirme, dal açma, test ve PR için Kod Ajanı kullanılmalıdır. Stüdyo ise yalnızca tek dosyalık tarayıcı prototipi üretir.",
              recommendedAction: "code_agent",
            },
            capabilities: { hasSupabase: false, hasDocker: false, hasPwa: false, isLargeRepo: true, isMultiFileServerRepo: true, serverFileCount: 47 },
            purpose: { recommended: "development", active: "development", reason: "Çok dosyalı depo.", options: [] },
            deliveryTarget: { id: "web_cloud", label: "Gitmapp Bulut" },
            connectors: [],
            steps: Array.from({ length: 5 }, (_, i) => ({
              id: `step_${i + 1}`,
              title: `Plan adımı ${i + 1}`,
              detail: `Ayrıntı ${i + 1}`,
              phase: "develop",
              track: "development",
              narration: `Adım ${i + 1} çalışıyor`,
              state: "wait",
            })),
            narration: ["Analiz tamamlandı."],
            github: { connected: true, login: "demo" },
          }));
        }
        if (p === "/api/repo-pipeline/saved") return res.end(json({ pipeline: null, items: [] }));
        if (p === "/api/dot/state" || p === "/api/admin/dot/state") {
          return res.end(json({ messages: [], work: null, voice: false, tts: false, voiceProviders: {}, reminders: [], myApps: [], recommendedSkills: [] }));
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

    const profile = mkdtempSync(join(tmpdir(), "gm-v95222-chrome-"));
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
    const until = async (expr, tries = 120) => {
      for (let i = 0; i < tries; i++) {
        if (await js(`Boolean(${expr})`)) return;
        await wait(100);
      }
      throw new Error("Beklenen durum oluşmadı: " + expr);
    };

    const seedProject = {
      title: "Ray Koşusu",
      emoji: "🎮",
      color: "#2563eb",
      html: "<!doctype html><html><head><title>Ufuk Macerası</title></head><body><h1>Ufuk Macerası</h1></body></html>",
      draftId: "draft-game-1",
      appId: null,
      gitContext: null,
      msgs: [],
    };
    const seedPrefs = { kind: "game", mode: "hizli", theme: "auto", sector: "auto" };

    await cdp("Runtime.enable");
    await cdp("Page.enable");
    await cdp("Page.addScriptToEvaluateOnNewDocument", {
      source: `try{
        localStorage.setItem('gms_tok', ${JSON.stringify(JSON.stringify("v95222-test-token"))});
        localStorage.setItem('gms_studio:u-pipe-test', ${JSON.stringify(JSON.stringify(seedProject))});
        localStorage.setItem('gms_studioPrefs', ${JSON.stringify(JSON.stringify(seedPrefs))});
      }catch{}`,
    });
    await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, mobile: false, deviceScaleFactor: 1 });
    await cdp("Page.navigate", { url: `http://127.0.0.1:${web.address().port}/#studio` });
    await until("document.querySelector('.app.work-shell') && window.__gmStudio");
    await wait(400);

    // Open active game project in Studio via gm:studio
    await js(`dispatchEvent(new CustomEvent('gm:studio', { detail: ${JSON.stringify(seedProject)} }))`);
    await until("document.querySelector('.studio-split')");

    // Open RepoPipelineWorkbench and select demo/platform
    await js("dispatchEvent(new CustomEvent('gm:repo-pipeline', { detail: { tab: 'repo', repo: '' } }))");
    await until("document.querySelector('.gm-rp-repo-list button[role=option]')");
    await js("[...document.querySelectorAll('.gm-rp-repo-list button[role=option]')].find(b => b.textContent.includes('demo/platform'))?.click()");
    await until("document.querySelector('.gm-rp-workflow-box') && document.querySelector('.gm-rp-preview-err')");

    const preState = await js(`({
      errText: document.querySelector('.gm-rp-preview-err')?.textContent || '',
      btns: [...document.querySelectorAll('.gm-rp-modal button')].map(b => ({ t: b.textContent.replace(/\\s+/g, ' ').trim(), d: b.disabled }))
    })`);
    assert.match(preState.errText, /1590 KB/);
    assert.ok(preState.btns.some((b) => b.t === "Kod Ajanı'nda Aç"), "Kod Ajanı'nda Aç düğmesi görünmeli");
    assert.ok(preState.btns.some((b) => b.t === "Tek Dosya Önizlemeye Çevir"), "Tek Dosya Önizlemeye Çevir görünmeli");
    assert.ok(preState.btns.some((b) => b.t === "Etkileşimli Prototip Üret"), "Etkileşimli Prototip Üret görünmeli");

    const transferBtn = preState.btns.find((b) => b.t === "Yapılacaklara Aktar");
    const startBtn = preState.btns.find((b) => b.t === "Stüdyo'da Aç ve Başlat");
    assert.equal(transferBtn?.d, true, "Önizlemesiz Yapılacaklara Aktar devre dışı olmalı");
    assert.equal(startBtn?.d, true, "Önizlemesiz Stüdyo'da Aç ve Başlat devre dışı olmalı");

    // Generate prototype and wait for preview iframe & enabled footer button
    await js("[...document.querySelectorAll('.gm-rp-modal button')].find(b => b.textContent.includes('Etkileşimli Prototip Üret'))?.click()");
    await until("document.querySelector('iframe.gm-rp-preview-frame') && ![...document.querySelectorAll('.gm-rp-foot button')].find(b => b.textContent.includes('Yapılacaklara Aktar'))?.disabled");

    // Transfer to Studio (without autoStart AI call)
    await js("[...document.querySelectorAll('.gm-rp-foot button')].find(b => b.textContent.includes('Yapılacaklara Aktar'))?.click()");
    await until("!document.querySelector('.gm-rp-modal')");
    await wait(250);

    const postState = await js(`({
      project: JSON.parse(localStorage.getItem('gms_studio:u-pipe-test') || 'null'),
      prefs: JSON.parse(localStorage.getItem('gms_studioPrefs') || 'null'),
      drafts: JSON.parse(localStorage.getItem('gms_localDrafts:u-pipe-test') || '[]')
    })`);

    assert.ok(postState.project, "Yeni Stüdyo projesi kaydedilmeli");
    assert.match(postState.project.html || "", /Platform Prototip/);
    assert.doesNotMatch(postState.project.html || "", /Ufuk Macerası/);
    assert.equal(postState.project.githubRepo, "demo/platform");
    assert.equal(postState.project.source, "github:demo/platform");
    assert.equal(postState.project.gitContext, null);
    assert.notEqual(postState.prefs?.kind, "game", "Oyun hedefi (game) yeni depo projesine taşınmamalı");
    assert.ok(postState.drafts.some((d) => d.title === "Ray Koşusu"), "Önceki oyun taslağı localDrafts içinde korunmalı");
  });
});
