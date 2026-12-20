import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  OTI_ANTIGRAVITY_ENGINEERING,
  classifyOtiTaskMode,
  buildDotSystemContext,
  buildDotSovereignPrompt,
  parseSovereignReply
} from "./dot-brain.mjs";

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

test("v9.52.18 OTI_ANTIGRAVITY_ENGINEERING rules and classifyOtiTaskMode cover all 6 modes", () => {
  assert.ok(Array.isArray(OTI_ANTIGRAVITY_ENGINEERING) && OTI_ANTIGRAVITY_ENGINEERING.length >= 6);
  const joined = OTI_ANTIGRAVITY_ENGINEERING.join("\n");
  assert.match(joined, /Read-Before-Act/i);
  assert.match(joined, /Verification-First/i);
  assert.match(joined, /Kök neden/i);

  assert.equal(classifyOtiTaskMode("Tamam").mode, "quick_exec");
  assert.equal(classifyOtiTaskMode("Kısa tut, devam et").mode, "quick_exec");
  assert.equal(classifyOtiTaskMode("Ne durumdayız?").mode, "status");
  assert.equal(classifyOtiTaskMode("Hangi daldayız, PR var mı?").mode, "status");
  assert.equal(classifyOtiTaskMode("Önizleme çalışmıyor, hata var düzelt").mode, "diagnose");
  assert.equal(classifyOtiTaskMode("Neden böyle?", { hasError: true }).mode, "diagnose");
  assert.equal(classifyOtiTaskMode("Web'de araştır https://example.com").mode, "research");
  assert.equal(classifyOtiTaskMode("Sıfırdan randevu uygulaması yap").mode, "architect");
  assert.equal(classifyOtiTaskMode("Merhaba Oti, fikir alışverişi yapalım").mode, "collaborate");

  assert.equal(classifyOtiTaskMode("Önizleme çalışmıyor").expectSteps, true);
  assert.equal(classifyOtiTaskMode("Sıfırdan randevu uygulaması yap").expectSteps, true);
  assert.equal(classifyOtiTaskMode("Tamam").expectSteps, false);
});

test("v9.52.18 buildDotSystemContext, buildDotSovereignPrompt (text/voice/turbo) and parseSovereignReply", () => {
  const ctx = buildDotSystemContext({
    db: null,
    user: { id: "u1" },
    screen: "studio",
    policy: "turbo",
    query: "Klinik için sıfırdan randevu sistemi kur"
  });
  assert.equal(ctx.policy.id, "turbo");
  assert.equal(ctx.taskMode?.mode, "architect");
  assert.equal(ctx.taskMode?.expectSteps, true);

  const textPrompt = buildDotSovereignPrompt({
    channel: "text",
    timing: "20 Aralık 2026",
    context: ctx,
    policy: "turbo"
  });
  assert.match(textPrompt, /Turbo kipinde güvenli planlama/);
  assert.match(textPrompt, /GÖREV KİPİ \(architect\)/);
  assert.match(textPrompt, /"focus":""/);
  assert.match(textPrompt, /"steps":\[\]/);
  assert.match(textPrompt, /"verification":/);

  const voicePrompt = buildDotSovereignPrompt({
    channel: "voice",
    timing: "20 Aralık 2026",
    context: ctx,
    policy: "auto"
  });
  assert.match(voicePrompt, /Antigravity ses disiplini/);
  assert.match(voicePrompt, /taskMode/);

  const rawReply = JSON.stringify({
    reply: "Planı çıkardım, sırayla ilerliyoruz.",
    tone: "teknik",
    focus: "Veri modeli ve <b>ekran</b> akışı incelendi",
    steps: [
      { title: "Veri şemasını kur", status: "done" },
      { title: "Randevu formunu <script>x</script> ekle", status: "in_progress" },
      { title: "Doğrulama çalıştır", status: "unknown_status" },
      { title: "Adım 4", status: "pending" },
      { title: "Adım 5", status: "blocked" },
      { title: "Adım 6", status: "pending" },
      { title: "Fazla 7", status: "pending" }
    ],
    verification: {
      checked: ["Şema doğrulandı", "A", "K2", "K3", "K4", "K5"],
      remaining: ["Onay bekliyor: yayın"]
    },
    uiActions: []
  });
  const parsed = parseSovereignReply(rawReply, { canWork: true });
  assert.equal(parsed.focus, "Veri modeli ve bekran/b akışı incelendi");
  assert.equal(parsed.steps.length, 6);
  assert.equal(parsed.steps[0].status, "done");
  assert.equal(parsed.steps[1].status, "in_progress");
  assert.ok(!parsed.steps[1].title.includes("<script>"));
  assert.equal(parsed.steps[2].status, "pending");
  assert.equal(parsed.steps[4].status, "blocked");
  assert.equal(parsed.verification.checked.length, 4);
  assert.deepEqual(parsed.verification.remaining, ["Onay bekliyor: yayın"]);
});

test("v9.52.18 static contracts: VERSION, CHANGELOG, cache-busting, LiveVoiceDock, and K10 copy discipline", () => {
  const indexHtml = read("index.html");
  const chromeJs = read("spectrum/antigravity-chrome.js");
  const craftCss = read("spectrum/antigravity-craft.css");
  const dotJs = read("spectrum/dot.js");
  const dotMjs = read("server/dot.mjs");
  const sevenPages = read("spectrum/seven-pages.js");
  const sevenStudio = read("spectrum/seven-studio.js");

  assert.match(indexHtml, /const VERSION="9\.(?:52\.(?:2[3-9]|[3-9]\d)|5[3-9]\.\d+|[6-9]\d\.\d+)";/);
  assert.match(indexHtml, /\{v:"9\.52\.23",date:"2026-12-20",items:\[/);

  const modifiedAssets = [
    "spectrum/antigravity-flow.css",
    "spectrum/antigravity-craft.css",
    "spectrum/oti-workspace.css",
    "spectrum/dot.js",
    "spectrum/antigravity-chrome.js",
    "spectrum/seven-studio.js",
    "spectrum/seven-pages.js"
  ];
  for (const asset of modifiedAssets) {
    const escaped = asset.replace(/\./g, "\\.");
    assert.match(indexHtml, new RegExp(escaped + "\\?v=9\\.(?:52\\.(?:2[3-9]|[3-9]\\d)|5[3-9]\\.\\d+|[6-9]\\d\\.\\d+)"), `Cache-bust eksik: ${asset}`);
  }

  for (const token of ["dockedAboveComposer", "speakerMuted", "onToggleSpeaker", "onTogglePause", "onToggleExpand", "gm-call-glyph-mic-off", "gm-call-glyph-end", "is-composer-dock"]) {
    assert.ok(chromeJs.includes(token), `LiveVoiceDock eksik: ${token}`);
  }
  assert.ok(craftCss.includes(".ag-oti-prompt-aura"), "Blue dot-matrix aura CSS eksik");
  assert.ok(craftCss.includes(".ag-voice-dock.is-composer-dock"), "Composer-docked voice bar CSS eksik");
  assert.ok(dotMjs.includes("answer.focus") && dotMjs.includes("answer.steps") && dotMjs.includes("answer.verification"), "dot.mjs /chat focus/steps/verification iletmeli");
  assert.ok(dotJs.includes("Her şeyi sor, @ ile bahset, / ile komut seç"), "Antigravity placeholder eksik");
  assert.ok(dotJs.includes("ag-voice-divider") && dotJs.includes("ag-live-focus") && dotJs.includes("ag-oti-checklist") && dotJs.includes("ag-oti-verify") && dotJs.includes("ag-diff-summary"), "Antigravity sohbet akışı öğeleri eksik");
  assert.ok(sevenPages.includes("showMiniVoiceDock") && sevenPages.includes("ag-oti-prompt-aura"), "Home prompt ses rıhtımı eksik");
  assert.ok(sevenStudio.includes("dockedAboveComposer") && sevenStudio.includes("ag-oti-prompt-aura"), "Studio prompt ses rıhtımı eksik");

  // K2b/K2c sanity check on newly added rules
  assert.doesNotMatch(craftCss, /border-(?:left|inline-start)(?:-width)?\s*:\s*[2-9](?:\.\d+)?px/);
});

test("v9.52.18 Headless Chrome E2E: Antigravity Oti composer, policy cycle, @ mentions, / commands, and responsive overflow", { skip: !qaChrome, timeout: 120000 }, async () => {
  const srv = createServer((req, res) => {
    const urlPath = (req.url || "/").split("?")[0];
    if (urlPath.startsWith("/api/")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, items: [], apps: [], builds: [], voice: false }));
      return;
    }
    let filePath = join(rootDir, urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, ""));
    if (!existsSync(filePath)) filePath = join(rootDir, "index.html");
    const ext = extname(filePath);
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    res.end(readFileSync(filePath));
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const baseUrl = `http://127.0.0.1:${srv.address().port}`;
  const profileDir = mkdtempSync(join(tmpdir(), "gm-v95218-"));
  const chrome = spawn(qaChrome, [
    "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
    "--window-size=1440,900", "--remote-debugging-port=0", `--user-data-dir=${profileDir}`,
    "about:blank"
  ], { stdio: ["ignore", "pipe", "pipe"] });

  const wsUrl = await new Promise((resolve, reject) => {
    let buf = "";
    const timer = setTimeout(() => reject(new Error("Chrome startup timeout")), 15000);
    chrome.stderr.on("data", (d) => {
      buf += d.toString();
      const m = buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) { clearTimeout(timer); resolve(m[1]); }
    });
    chrome.on("exit", (code) => { clearTimeout(timer); reject(new Error("Chrome exited " + code)); });
  });

  const targetRes = await fetch(wsUrl.replace(/^ws:/, "http:").replace(/\/devtools\/browser\/.*$/, "/json/new?about:blank"), { method: "PUT" });
  const target = await targetRes.json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener("open", r));
  let seq = 0;
  const pending = new Map();
  ws.addEventListener("message", (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evalJs = async (expression) => {
    const res = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.text || "JS eval error");
    return res.result?.value;
  };
  const waitFor = async (expr, label, tries = 40) => {
    for (let i = 0; i < tries; i++) {
      if (await evalJs(expr)) return;
      await wait(250);
    }
    throw new Error("Timed out waiting for " + label);
  };

  try {
    await send("Page.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: baseUrl + "/#ana" });
    await waitFor('document.readyState === "complete" && !!document.querySelector(".work-bar .gm-live-trigger")', "shell ready");
    await wait(350);

    // Open Oti panel
    await evalJs('document.dispatchEvent(new CustomEvent("gm:dot-open", { detail: { layout: "chat" } })); window.dispatchEvent(new CustomEvent("gm:dot-open", { detail: { layout: "chat" } }));');
    await waitFor('!!document.querySelector(".oti-conversation .gm-dot-composer textarea")', "Oti composer open");

    const info = await evalJs(`(() => {
      const ta = document.querySelector(".oti-conversation .gm-dot-composer textarea");
      const chip = document.querySelector(".oti-conversation .oti-policy-chip");
      let hasAuraRule = false, hasDockRule = false;
      for (const sheet of document.styleSheets) {
        let rules; try { rules = sheet.cssRules; } catch { continue; }
        for (const r of rules) {
          if (r.selectorText?.includes(".ag-oti-prompt-aura")) hasAuraRule = true;
          if (r.selectorText?.includes(".ag-voice-dock.is-composer-dock")) hasDockRule = true;
        }
      }
      return {
        placeholder: ta?.getAttribute("placeholder") || "",
        chipText: chip?.textContent?.trim() || "",
        chipPolicy: chip?.dataset?.policy || "",
        hasAuraRule,
        hasDockRule,
        overflowDesktop: document.documentElement.scrollWidth > window.innerWidth + 1
      };
    })()`);
    assert.equal(info.placeholder, "Her şeyi sor, @ ile bahset, / ile komut seç");
    assert.equal(info.chipPolicy, "auto");
    assert.equal(info.chipText, "Otomatik");
    assert.equal(info.hasAuraRule, true);
    assert.equal(info.hasDockRule, true);
    assert.equal(info.overflowDesktop, false);

    // Cycle 3-tier policy: auto -> turbo -> approved
    const cycle = await evalJs(`(() => {
      const chip = document.querySelector(".oti-conversation .oti-policy-chip");
      const states = [chip.dataset.policy];
      chip.click();
      states.push(chip.dataset.policy);
      chip.click();
      states.push(chip.dataset.policy);
      return states;
    })()`);
    await wait(50);
    const cycleAfter = await evalJs(`(() => {
      const chip = document.querySelector(".oti-conversation .oti-policy-chip");
      return { text: chip.textContent.trim(), policy: chip.dataset.policy };
    })()`);
    assert.equal(cycleAfter.policy, "approved");
    assert.equal(cycleAfter.text, "Onaylı");

    // Open @ mention menu via trigger button
    await evalJs('document.querySelector(".oti-conversation .oti-mention-trigger").click();');
    await waitFor('!!document.querySelector(".oti-conversation .oti-mention-menu")', "@ mention menu open");

    // Switch to / slash menu via trigger button
    await evalJs('document.querySelector(".oti-conversation .oti-slash-trigger").click();');
    await waitFor('!!document.querySelector(".oti-conversation .oti-slash-menu:not(.oti-mention-menu)")', "/ slash menu open");

    // Mobile viewport check (390x844) in dark and light mode
    await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    for (const mode of ["dark", "light"]) {
      await wait(200);
      const mob = await evalJs(`(() => {
        document.documentElement.dataset.appearance = "${mode}";
        document.documentElement.dataset.theme = "${mode}";
        document.documentElement.dataset.spectrum = "${mode}";
        const ta = document.querySelector(".oti-conversation .gm-dot-composer textarea");
        const bar = document.querySelector(".oti-conversation .gm-dot-composer-bar");
        return {
          hasComposer: !!ta,
          overflowDoc: document.documentElement.scrollWidth > window.innerWidth + 1,
          overflowBar: bar ? bar.scrollWidth > bar.clientWidth + 4 : false
        };
      })()`);
      assert.equal(mob.hasComposer, true, `Mobile composer visible in ${mode}`);
      assert.equal(mob.overflowDoc, false, `No horizontal doc overflow in ${mode} 390px`);
      assert.equal(mob.overflowBar, false, `No composer bar overflow in ${mode} 390px`);
    }
  } finally {
    try { ws.close(); } catch {}
    try { chrome.kill("SIGTERM"); } catch {}
    await new Promise((r) => srv.close(r));
    try { rmSync(profileDir, { recursive: true, force: true }); } catch {}
  }
});
