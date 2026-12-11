import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import http from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const read = (p) => fs.readFileSync(p, "utf8");
const serverPath = fileURLToPath(new URL("../../server/server.mjs", import.meta.url));

const fakeReact = {
  useState: (init) => [typeof init === "function" ? init() : init, () => {}],
  useEffect: () => {},
  useMemo: (fn) => fn(),
  useRef: (init) => ({ current: init })
};
const fakeHtml = (strings, ...values) => ({ strings, values });
const flatten = (node) => {
  if (!node) return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(flatten).join("");
  if (node.strings) return node.strings.map((s, i) => s + flatten(node.values?.[i])).join("");
  return "";
};

async function startFakeUpstream(handler) {
  const seen = [];
  const srv = http.createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) : null;
    seen.push({ url: req.url, body });
    const [status, payload] = handler(req.url, body);
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(payload));
  });
  srv.listen(0, "127.0.0.1");
  await once(srv, "listening");
  return {
    base: "http://127.0.0.1:" + srv.address().port,
    seen,
    close: () => srv.close()
  };
}

async function startServer(t, env) {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-v6891-"));
  const child = spawn(process.execPath, [serverPath], {
    env: {
      ...process.env,
      PORT: "0",
      DB_PATH: join(dir, "db"),
      SECRET: randomBytes(32).toString("hex"),
      GITHUB_CLIENT_ID: "",
      GOOGLE_CLIENT_ID: "",
      ...env
    },
    stdio: ["ignore", "pipe", "pipe"]
  });
  let stderr = "";
  child.stderr.on("data", (d) => { stderr += d; });
  t.after(async () => {
    if (child.exitCode === null) {
      const end = once(child, "exit");
      child.kill();
      await end;
    }
    rmSync(dir, { recursive: true, force: true });
  });
  const ready = await Promise.race([
    once(child.stdout, "data").then(([b]) => b.toString()),
    once(child, "exit").then(() => { throw new Error("API başlamadı: " + stderr); })
  ]);
  return { port: ready.match(/API :(\d+)/)[1], stderr: () => stderr };
}

test("v6.89.1 spectrum/antigravity-workbench.js: 6 Antigravity model profili, @jüri/@3b/@hareket etiketleri, Aktif GitHub Depo Şeridi, /jüri Kartı ve Kabuk Vurgu Seçici", () => {
  const sandbox = { window: {}, document: { documentElement: { dataset: {} } }, localStorage: { getItem: () => null, setItem: () => {} } };
  vm.runInNewContext(read("spectrum/antigravity-workbench.js"), sandbox);
  const factory = sandbox.window.GitmappAntigravityWorkbench;
  assert.equal(typeof factory, "function");
  assert.equal(factory.ANTIGRAVITY_PRESETS.length, 7);
  assert.deepEqual(
    Array.from(factory.ANTIGRAVITY_PRESETS, (m) => m.id),
    [
      "antigravity/neon-orchestrator",
      "antigravity/gemini-4-carbon",
      "antigravity/gemini-4-neon",
      "antigravity/gemini-4-pro",
      "antigravity/gemini-4-flash",
      "antigravity/gemini-4-hydrogen",
      "antigravity/claude-code-sonnet"
    ]
  );
  assert.ok(factory.ANTIGRAVITY_PRESETS.every((m) => typeof m.speedHint === "string" && m.speedHint.includes("tok/sn")));
  assert.equal(factory.ORCHESTRATOR_MODE_GUIDE.length, 4);
  assert.equal(factory.FRAMELESS_PREMIUM_STARTERS.length, 4);
  assert.equal(factory.SHELL_ACCENTS.length, 5);
  assert.deepEqual(
    Array.from(factory.EXECUTION_POLICIES, (p) => p.id),
    ["approved", "auto", "turbo"]
  );

  // Canlı istem ipucu: klinik uygulaması, mimarlık web sitesi, uzay oyunu
  const clinicHint = factory.detectClientPromptHint("Diş kliniği için hasta randevu ve tedavi planı sistemi", "app", false);
  assert.equal(clinicHint.kind, "app");
  assert.equal(clinicHint.suggestKindSwitch, null);

  const gameHint = factory.detectClientPromptHint("60fps neon uzay shooter lazer arcade oyunu yap", "app", false);
  assert.equal(gameHint.kind, "game");
  assert.equal(gameHint.suggestKindSwitch, "game");

  const siteHint = factory.detectClientPromptHint("Mimarlık ofisi için lüks portfolyo sitesi tasarla", "app", false);
  assert.equal(siteHint.kind, "site");
  assert.equal(siteHint.suggestKindSwitch, "site");

  // @ bağlam menüsü: @jüri, @3b, @hareket, @design.md ve @beceri:*
  const juryMention = factory.parseActiveMention("İstanbul Studio web sitesi @jü");
  const juryOpts = factory.buildMentionOptions(juryMention, {});
  assert.ok(juryOpts.some((o) => o.tag === "@jüri"));

  const mention = factory.parseActiveMention("Restoran uygulaması yap @beceri:pos");
  assert.ok(mention);
  const opts = factory.buildMentionOptions(mention, { "plan-eczane": { name: "Eczane Yönetimi" } });
  assert.ok(opts.some((o) => o.tag === "@beceri:pos-adisyon"));
  const applied = factory.applyMentionSelection("Restoran uygulaması yap @beceri:pos", mention, opts[0]);
  assert.equal(applied, "Restoran uygulaması yap @beceri:pos-adisyon ");

  const ui = factory({ React: fakeReact, html: fakeHtml, Icon: () => null });
  const pillHtml = flatten(ui.ExecutionPolicyPill({ policy: "turbo", onChange: () => {} }));
  assert.ok(pillHtml.includes("ag-policy-pill is-turbo"));
  assert.ok(pillHtml.includes("Denetmen ve yürütme kipi: Turbo"));

  // Aktif Çalışma Deposu (GitHub · nikocan/gitmapsite · main) şeridi
  const originHtml = flatten(ui.WorkspaceOriginStrip({
    repo: "nikocan/gitmapsite",
    branch: "feat/v6891",
    hasHtml: true,
    onOpenRepoPicker: () => {},
    onOpenAwardShowcase: () => {},
    onRunJury: () => {}
  }));
  assert.ok(originHtml.includes("GitHub · nikocan/gitmapsite · feat/v6891"));
  assert.ok(originHtml.includes("Ödüllü Web & Sunum"));
  assert.ok(originHtml.includes("/jüri Puanla"));

  // Awwwards /jüri Puan Kartı (%40 / %30 / %20 / %10 + Ajan vs Dil Modeli hamleleri)
  const juryHtml = flatten(ui.AwwwardsJuryCard({
    jury: {
      totalScore: 9.2,
      tier: "sotd-contender",
      tierLabel: "Site of the Day (SOTD) Adayı",
      aiSlopFree: true,
      breakdown: [
        { id: "design", label: "Tasarım", weight: 40, score: 9.4 },
        { id: "usability", label: "Kullanılabilirlik", weight: 30, score: 9.1 },
        { id: "creativity", label: "Yaratıcılık & Hareket", weight: 20, score: 9.2 },
        { id: "content", label: "İçerik & SEO", weight: 10, score: 8.9 }
      ],
      topTwoMoves: [
        { title: "Mikro Kinetik Cila", impact: "+0.3", actor: "Dil Modeli (Gemini 4 Neon) + Ajan Yaması", prompt: "Kinetik cila uygula" }
      ]
    },
    onApplyMove: () => {}
  }));
  assert.ok(juryHtml.includes("Awwwards /jüri Puanı · 9.2 / 10"));
  assert.ok(juryHtml.includes("Anti-AI-Slop Tescilli"));
  assert.ok(juryHtml.includes("Dil Modeli (Gemini 4 Neon) + Ajan Yaması"));

  const accentHtml = flatten(ui.ShellAccentPicker({}));
  assert.ok(accentHtml.includes("Vurgu Rengi"));
  assert.ok(accentHtml.includes("Zümrüt"));
  assert.ok(accentHtml.includes("Kehribar"));
});

test("v6.89.1 Hareketli Ödüllü Web Sunumu (AwardWebShowcase), Akış Sahnesi Hız & Aktör Telemetrisi ve Aktif GitHub Deposu göstergesi", () => {
  // 1. AwardWebShowcase VM testi
  const awardSandbox = { window: {}, matchMedia: () => ({ matches: false }) };
  vm.runInNewContext(read("spectrum/antigravity-award-showcase.js"), awardSandbox);
  const AwardFactory = awardSandbox.window.GitmappAwardShowcase;
  assert.equal(typeof AwardFactory, "function");
  assert.equal(AwardFactory.PIPELINE_STEPS.length, 4);
  assert.equal(AwardFactory.AWARD_LIVE_EXAMPLES.length, 4);
  for (const step of AwardFactory.PIPELINE_STEPS) {
    assert.ok(step.agentRole.length > 20, "Ajan görevi net açıklanmalı");
    assert.ok(step.modelRole.length > 20, "Dil modeli görevi ve hızı net açıklanmalı");
  }

  const { AwardWebShowcase } = AwardFactory({ React: fakeReact, html: fakeHtml, Icon: () => null });
  const showcaseHtml = flatten(AwardWebShowcase({
    variant: "home",
    activeRepo: "nikocan/gitmapsite",
    activeBranch: "main",
    onOpenExampleInStudio: () => {}
  }));
  assert.ok(showcaseHtml.includes("GitHub · nikocan/gitmapsite · main"));
  assert.ok(showcaseHtml.includes("Gitmapp Ajanı & Denetmen Ne Yapar?"));
  assert.ok(showcaseHtml.includes("Dil Modeli (Neon / Carbon / Hydrogen) Ne Yapar?"));
  assert.ok(showcaseHtml.includes("İstanbul Studio"));
  assert.ok(showcaseHtml.includes("Aether 3B"));
  assert.ok(showcaseHtml.includes("Kinetik Hazine"));
  assert.ok(showcaseHtml.includes("Mihenk Blueprint"));

  // 2. FlowStageTelemetry + tok/sn hızı + Ajan/Dil Modeli/Depo/Denetmen rozetleri
  const flowSandbox = { window: {} };
  vm.runInNewContext(read("spectrum/antigravity-flow.js"), flowSandbox);
  const FlowFactory = flowSandbox.window.GitmappAntigravityFlow;
  assert.equal(FlowFactory.supportsReasoningModel("antigravity/gemini-4-carbon"), true);
  assert.equal(FlowFactory.supportsReasoningModel("antigravity/gemini-4-neon"), true);
  assert.equal(FlowFactory.reasoningEffortsFor("antigravity/gemini-4-neon").length, 6);

  const vel = FlowFactory.computeModelVelocity({ chars: 3600, streamMs: 10000, ttftMs: 420 }, 11);
  assert.equal(vel.tokPerSec, 95);
  assert.equal(vel.ttftSec, 0.4);
  assert.equal(FlowFactory.classifyStepActor({ tool: "git", text: "GitHub dalına commit yazıldı" }).label, "Depo");
  assert.equal(FlowFactory.classifyStepActor({ tool: "supervisor", text: "3'lü Denetmen taraması" }).label, "Denetmen");
  assert.equal(FlowFactory.classifyStepActor({ tool: "write", text: "Model HTML ve kinetik CSS üretiyor" }).label, "Dil Modeli");

  const flowUi = FlowFactory({ React: fakeReact, html: fakeHtml, Icon: () => null });
  const teleHtml = flatten(flowUi.FlowStageTelemetry({
    workspace: { repo: "nikocan/gitmapsite", branch: "develop" },
    modelName: "Gemini 4 Neon",
    effortLabel: "Yüksek",
    speed: { chars: 3600, streamMs: 10000, ttftMs: 420 },
    elapsedSec: 11,
    running: false,
    mode: "patch",
    skillCount: 4,
    supervisor: { score: 96, grade: "A", jury: { totalScore: 9.2 } }
  }));
  assert.ok(teleHtml.includes("GitHub · nikocan/gitmapsite"));
  assert.ok(teleHtml.includes("Gemini 4 Neon · Yüksek"));
  assert.ok(teleHtml.includes("95 tok/sn"));
  assert.ok(teleHtml.includes("Cerrahi Yama"));
  assert.ok(teleHtml.includes("Jüri 9.2/10"));

  // 3. WorkspaceContextBar üst çubukta "GitHub · owner/repo" göstermeli
  const barSandbox = { window: {} };
  vm.runInNewContext(read("spectrum/workspace-context-bar.js"), barSandbox);
  const BarFactory = barSandbox.window.GitmappWorkspaceContextBar;
  const barUi = BarFactory({ React: fakeReact, html: fakeHtml, Icon: () => null, api: async () => ({}) });
  const barHtml = flatten(barUi.WorkspaceContextBar({
    variant: "header",
    activeRepo: "nikocan/gitmapsite",
    activeBranch: "main"
  }));
  assert.ok(barHtml.includes("GitHub · nikocan/gitmapsite"));
});

test("v6.89.2 AppUiUxDiscoveryHub: 10 açık kaynak repo becerisi, pstack poteto-mode Beceri Birleştirici ve 0 JS sözdizimi hatalı 10 canlı HTML5 uygulama", async () => {
  const { scriptErrors } = await import("../../server/quality.mjs");
  const discSandbox = { window: {} };
  vm.runInNewContext(read("spectrum/antigravity-discovery-hub.js"), discSandbox);
  const DiscFactory = discSandbox.window.GitmappDiscoveryHub;
  assert.equal(typeof DiscFactory, "function");
  assert.equal(DiscFactory.OPEN_SOURCE_DISCOVERY_APPS.length, 10);
  assert.equal(DiscFactory.POTETO_CLIENT_MODES.length, 4);

  for (const app of DiscFactory.OPEN_SOURCE_DISCOVERY_APPS) {
    const built = app.buildHtml();
    assert.ok(built.includes("<!doctype html>"), app.id + " tam HTML5 olmalı");
    assert.deepEqual(scriptErrors(built), [], app.id + " sıfır JS sözdizimi hatası içermeli");
  }

  const combined = DiscFactory.composeCombinedArchitecturePrompt(
    DiscFactory.OPEN_SOURCE_DISCOVERY_APPS.slice(0, 3),
    "statechart-architect"
  );
  assert.ok(combined.includes("@poteto"));
  assert.ok(combined.includes("Statechart"));

  const { AppUiUxDiscoveryHub } = DiscFactory({ React: fakeReact, html: fakeHtml, Icon: () => null });
  const homeHubHtml = flatten(AppUiUxDiscoveryHub({
    variant: "home",
    onOpenExampleInStudio: () => {},
    onUsePrompt: () => {},
    onLaunchWithSkills: () => {},
    onNavigateExplore: () => {}
  }));
  assert.ok(homeHubHtml.includes("pstack · poteto-mode"));
  assert.ok(homeHubHtml.includes("İnteraktif Beceri Birleştirici"));
  assert.ok(homeHubHtml.includes("SignuDoc"));
  assert.ok(homeHubHtml.includes("Perspective"));
  assert.ok(homeHubHtml.includes("Arnis"));
  assert.ok(homeHubHtml.includes("Keşfet Sayfasında Tam Ekran Aç"));
});

test("v6.89.2 index.html, CSS dosyaları ve README.md tam entegredir, ilk giriş istem altı boşluğunu ve önizleme iframe yalıtımını korur", () => {
  const html = read("index.html");
  const wbCss = read("spectrum/antigravity-workbench.css");
  const awCss = read("spectrum/antigravity-award-showcase.css");
  const discCss = read("spectrum/antigravity-discovery-hub.css");
  const readme = read("README.md");

  assert.match(html, /\{v:"6\.92\.0",date:/);
  assert.match(html, /spectrum\/antigravity-workbench\.css\?v=6\.(?:92|1\d\d)\.\d+/);
  assert.match(html, /spectrum\/antigravity-award-showcase\.css\?v=6\.92\.0/);
  assert.match(html, /spectrum\/antigravity-discovery-hub\.css\?v=6\.(?:92|94|1\d\d)\.\d+/);
  assert.match(html, /spectrum\/antigravity-workbench\.js\?v=6\.(?:92|1\d\d)\.\d+/);
  assert.match(html, /spectrum\/antigravity-award-showcase\.js\?v=6\.92\.0/);
  assert.match(html, /spectrum\/antigravity-discovery-hub\.js\?v=6\.92\.0/);
  assert.match(html, /<\$\{AppUiUxDiscoveryHub\}[\s\S]*?variant="home"/);
  assert.match(html, /<\$\{AppUiUxDiscoveryHub\}[\s\S]*?variant="store"/);
  assert.match(html, /<\$\{AwardWebShowcase\}/);
  assert.match(html, /<\$\{AwwwardsJuryCard\}/);
  assert.match(html, /<\$\{WorkspaceOriginStrip\}/);
  assert.match(html, /<\$\{FlowStageTelemetry\}/);
  assert.match(html, /<\$\{ShellAccentPicker\}/);
  assert.match(html, /"\/juri"/);
  assert.match(html, /"\/vitrin"/);
  assert.match(html, /"\/poteto"/);
  assert.match(html, /id:"istanbul-noir"/);
  assert.match(html, /id:"kinetik-kobalt"/);
  assert.match(html, /id:"spatial-zumrut"/);

  const wbNoComments = wbCss.replace(/\/\*[\s\S]*?\*\//g, "");
  const awNoComments = awCss.replace(/\/\*[\s\S]*?\*\//g, "");
  const discNoComments = discCss.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.match(wbNoComments, /\.app\.work-shell\s+\.gbox\.prompt-shell::before\s*\{[\s\S]*?display:\s*none\s*!important/);
  assert.match(discNoComments, /\.home-reference\.spectrum-home\s*>\s*\.home-reference-hero\s*\{[\s\S]*?padding-bottom:\s*clamp\(/);
  assert.doesNotMatch(wbNoComments, /\biframe\b/);
  assert.doesNotMatch(awNoComments, /\biframe\b/);
  assert.doesNotMatch(discNoComments, /\biframe\b/);

  assert.match(readme, /v6\.92\.0/);
  assert.match(readme, /\/api\/ai\/jury/);
  assert.match(readme, /\/api\/ai\/poteto-route/);
});

test("v6.89.2 uçtan uca HTTP: 6 Antigravity profili, POST /api/ai/poteto-route, POST /api/ai/jury SOTD doğrulaması ve Neon/Carbon üretimi", async (t) => {
  const awardSandbox = { window: {} };
  vm.runInNewContext(read("spectrum/antigravity-award-showcase.js"), awardSandbox);
  const examples = awardSandbox.window.GitmappAwardShowcase.AWARD_LIVE_EXAMPLES;
  const istanbulHtml = examples[0].buildHtml();

  const upstream = await startFakeUpstream((url) => {
    if (url.endsWith("/models")) {
      return [200, { data: [{ id: "google/gemini-2.5-pro" }, { id: "anthropic/claude-sonnet-4.5" }] }];
    }
    return [200, {
      model: "google/gemini-2.5-pro",
      choices: [{ message: { content: istanbulHtml }, finish_reason: "stop" }],
      usage: { prompt_tokens: 210, completion_tokens: 460, total_tokens: 670 }
    }];
  });
  t.after(() => upstream.close());

  const api = await startServer(t, {
    AI_BASE: upstream.base,
    AI_KEY: "k-test",
    AI_MODELS: "google/gemini-2.5-pro,anthropic/claude-sonnet-4.5",
    COPILOT_MODEL: "google/gemini-2.5-pro"
  });
  const base = "http://127.0.0.1:" + api.port;

  // 1. GET /api/ai/models -> 7 Antigravity profili (Neon Orkestratör, Carbon, Neon, Pro, Flash, Hydrogen, Claude Code)
  const modelsRes = await (await fetch(base + "/api/ai/models")).json();
  assert.equal(modelsRes.antigravityModels.length, 7);
  assert.equal(modelsRes.antigravityModels[0].id, "antigravity/neon-orchestrator");
  assert.equal(modelsRes.antigravityModels[2].id, "antigravity/gemini-4-neon");
  assert.equal(modelsRes.antigravityModels[5].id, "antigravity/gemini-4-hydrogen");

  // 1b. POST /api/ai/poteto-route -> pstack poteto-mode iş akışı ve açık kaynak beceri eşleşmesi döner
  const potetoRes = await (await fetch(base + "/api/ai/poteto-route", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      goal: "PDF sözleşme üzerine e-imza ve canlı pivot analitik paneli kur",
      skills: ["plan-eimza-sozlesme", "tasarim-canli-pivot-analitik"],
      kind: "app"
    })
  })).json();
  assert.equal(potetoRes.ok, true);
  assert.ok(potetoRes.routed.workflow?.id);
  const matchedIds = potetoRes.routed.matchedSkills.map((s) => s.id);
  assert.ok(matchedIds.includes("kalite-pstack-poteto"));
  assert.ok(matchedIds.includes("plan-eimza-sozlesme"));
  assert.ok(matchedIds.includes("tasarim-canli-pivot-analitik"));

  // 2. POST /api/ai/jury -> 4 gerçek canlı örneğin tamamı Awwwards jürisinden >= 8.8/10 ve Anti-AI-Slop temiz onayı alır
  for (const ex of examples) {
    const juryRes = await (await fetch(base + "/api/ai/jury", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ html: ex.buildHtml(), kind: "site" })
    })).json();
    assert.equal(juryRes.ok, true, ex.id);
    assert.equal(juryRes.jury.aiSlopFree, true, ex.id + " AI Slop içermemeli");
    assert.ok(juryRes.jury.totalScore >= 8.8, `${ex.id} jüri puanı >= 8.8 olmalı, gelen: ${juryRes.jury.totalScore}`);
    assert.equal(juryRes.jury.topTwoMoves.length, 2);
  }

  // 3. Misafir yetki sınırı korunur (403)
  const guestRes = await fetch(base + "/api/ai/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      prompt: "İstanbul Studio web sitesi @jüri",
      model: "antigravity/gemini-4-neon",
      settings: { executionPolicy: "turbo" }
    })
  });
  assert.equal(guestRes.status, 403);

  // 4. Giriş yapmış kullanıcı ile antigravity/gemini-4-neon + @jüri @3b @hareket akışı -> supervisor + jury karnesi döner
  const regRes = await (await fetch(base + "/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "studio@example.test", password: "Password123!", name: "İstanbul Studio" })
  })).json();

  const genStream = await fetch(base + "/api/ai/generate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + regRes.token
    },
    body: JSON.stringify({
      prompt: "İstanbul Studio için 3B prizma sahneli editoryal dijital ajans web sitesi @jüri @3b @hareket",
      kind: "site",
      model: "antigravity/gemini-4-neon",
      settings: { executionPolicy: "turbo" },
      stream: true
    })
  });
  assert.equal(genStream.status, 200);
  const events = (await genStream.text())
    .split("\n")
    .filter((line) => line.startsWith("data: "))
    .map((line) => JSON.parse(line.slice(6)));

  const done = events.find((e) => e.t === "done");
  assert.ok(done);
  assert.equal(done.antigravityProfile.id, "antigravity/gemini-4-neon");
  assert.ok(done.supervisor?.jury, "Web sitesi üretiminde supervisor.jury karnesi dönmeli");
  assert.ok(done.supervisor.jury.totalScore >= 8.8);
  assert.equal(done.execution.reasoningEffort, "high");

  const chatCall = upstream.seen.find((x) => x.url.endsWith("/chat/completions"));
  const sysText = JSON.stringify(chatCall.body.messages[0].content);
  assert.ok(sysText.includes("ANTIGRAVITY GEMINI 4 NEON ÖDÜLLÜ TASARIM DİSİPLİNİ"));
  assert.ok(sysText.includes("@jüri (Awwwards 10.0 standardı) etkin"));
});
