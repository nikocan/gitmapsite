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
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-v6890-"));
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

test("v6.89.0 spectrum/antigravity-workbench.js VM içinde yüklenir; @ bağlam, canlı sektör/UI-UX/oyun algılama ve 3'lü Denetmen bileşenleri çalışır", () => {
  const sandbox = { window: {} };
  vm.runInNewContext(read("spectrum/antigravity-workbench.js"), sandbox);
  const factory = sandbox.window.GitmappAntigravityWorkbench;
  assert.equal(typeof factory, "function");
  assert.equal(factory.ANTIGRAVITY_PRESETS.length, 4);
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

  // @ bağlam menüsü ayrıştırma ve uygulama
  const mention = factory.parseActiveMention("Restoran uygulaması yap @beceri:pos");
  assert.ok(mention);
  assert.equal(mention.query, "beceri:pos");
  const opts = factory.buildMentionOptions(mention, { "plan-eczane": { name: "Eczane Yönetimi" } });
  assert.ok(opts.some((o) => o.tag === "@beceri:pos-adisyon"));
  const applied = factory.applyMentionSelection("Restoran uygulaması yap @beceri:pos", mention, opts[0]);
  assert.equal(applied, "Restoran uygulaması yap @beceri:pos-adisyon ");

  // Bileşenlerin erişilebilir HTML ağacı üretimi
  const fakeReact = {
    useState: (init) => [typeof init === "function" ? init() : init, () => {}],
    useEffect: () => {},
    useMemo: (fn) => fn()
  };
  const fakeHtml = (strings, ...values) => ({ strings, values });
  const flatten = (node) => {
    if (!node) return "";
    if (typeof node === "string" || typeof node === "number") return String(node);
    if (Array.isArray(node)) return node.map(flatten).join("");
    if (node.strings) return node.strings.map((s, i) => s + flatten(node.values?.[i])).join("");
    return "";
  };

  const ui = factory({ React: fakeReact, html: fakeHtml, Icon: () => null });
  const pillHtml = flatten(ui.ExecutionPolicyPill({ policy: "turbo", onChange: () => {} }));
  assert.ok(pillHtml.includes("ag-policy-pill is-turbo"));
  assert.ok(pillHtml.includes("Denetmen ve yürütme kipi: Turbo"));

  const mentionHtml = flatten(ui.AntigravityMentionMenu({ input: "Klinik @denet", skillIndex: {}, onSelect: () => {} }));
  assert.ok(mentionHtml.includes("ag-mention-menu"));
  assert.ok(mentionHtml.includes("@denetmen"));

  const bpHtml = flatten(ui.PromptBlueprintBar({ input: "Uzay shooter arcade oyunu", kind: "app", hasHtml: false, onSwitchKind: () => {} }));
  assert.ok(bpHtml.includes("ag-blueprint-bar"));
  assert.ok(bpHtml.includes("Oyun hedefine geç"));

  const supHtml = flatten(ui.SupervisorScorecard({
    report: {
      score: 96,
      grade: "A",
      blueprint: { sector: { name: "Sağlık & Klinik" } },
      supervisors: [
        { id: "architect", name: "Mimari Denetmen", status: "passed", checks: [] },
        { id: "code", name: "Kod & İşlev Denetmeni", status: "passed", checks: [] },
        { id: "ux", name: "UI/UX & Güvenlik Denetmeni", status: "passed", checks: [] }
      ]
    }
  }));
  assert.ok(supHtml.includes("ag-supervisor-card grade-a"));
  assert.ok(supHtml.includes("Denetmen Onayı · 96/100 (A)"));

  const navHtml = flatten(ui.AntigravitySidebarQuickNav({ activeView: "studio", runningCount: 2 }));
  assert.ok(navHtml.includes("Otomasyonlar"));
  assert.ok(navHtml.includes("Özelleştirmeler"));
  assert.ok(navHtml.includes("Denetmen & Görevler"));
  assert.ok(navHtml.includes("ag-sq-badge"));
});

test("v6.89.0 index.html, antigravity-workbench.css, antigravity-flow.js ve README.md tam entegredir ve önizleme yalıtımını korur", () => {
  const html = read("index.html");
  const css = read("spectrum/antigravity-workbench.css");
  const readme = read("README.md");

  assert.match(html, /const VERSION="6\.89\.0";/);
  assert.match(html, /spectrum\/antigravity-workbench\.css\?v=6\.89\.0/);
  assert.match(html, /spectrum\/antigravity-workbench\.js\?v=6\.89\.0/);
  assert.match(html, /window\.GitmappAntigravityWorkbench\(/);
  assert.match(html, /<\$\{ExecutionPolicyPill\}/);
  assert.match(html, /<\$\{AntigravityMentionMenu\}/);
  assert.match(html, /<\$\{PromptBlueprintBar\}/);
  assert.match(html, /<\$\{SupervisorScorecard\}/);
  assert.match(html, /<\$\{AntigravitySidebarQuickNav\}/);
  assert.match(html, /ag-proj-new-thread/);
  assert.match(html, /ag-proj-tree-children/);
  assert.match(html, /ag-user-msg-actions/);
  assert.match(html, /Antigravity Ajan Profilleri/);

  // Duru obsidyen/kağıt istem kutusu (eski dönen konik çerçeve kapalı, önizleme iframe yalıtımlı)
  const cssNoComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.match(cssNoComments, /\.app\.work-shell\s+\.gbox\.prompt-shell::before\s*\{[\s\S]*?display:\s*none\s*!important/);
  assert.doesNotMatch(cssNoComments, /\biframe\b/);

  // Antigravity Carbon modelinde 6 kademeli düşünme eforu desteği
  const flowSandbox = { window: {} };
  vm.runInNewContext(read("spectrum/antigravity-flow.js"), flowSandbox);
  const flow = flowSandbox.window.GitmappAntigravityFlow;
  assert.equal(flow.supportsReasoningModel("antigravity/gemini-4-carbon"), true);
  assert.equal(flow.reasoningEffortsFor("antigravity/gemini-4-carbon").length, 6);
  assert.equal(flow.supportsReasoningModel("claude-sonnet-5"), false);

  assert.match(readme, /v6\.89\.0/);
  assert.match(readme, /server\/antigravity-agent\.mjs/);
});

test("v6.89.0 uçtan uca HTTP: Antigravity model kataloğu, istem analizi ve antigravity/gemini-4-carbon ile 3'lü Denetmen üretimi", async (t) => {
  const sampleAppHtml = `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>DentNova Klinik Yönetimi</title>
  <style>
    :root { --bg: #f8fafc; --ink: #0f172a; --brand: #0284c7; }
    body { margin: 0; font-family: system-ui, sans-serif; background: var(--bg); color: var(--ink); }
    main { max-width: 1080px; margin: 0 auto; padding: 24px; display: grid; gap: 16px; }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
    button { min-height: 40px; padding: 8px 14px; border-radius: 8px; border: 1px solid #cbd5e1; cursor: pointer; }
    @media (max-width: 640px) { main { padding: 14px; } }
  </style>
</head>
<body>
  <header><nav aria-label="Klinik menüsü"><button type="button" id="tabPatients">Hastalar</button><button type="button" id="tabAppointments">Randevular</button></nav></header>
  <main>
    <h1>DentNova Diş Kliniği Randevu ve Tedavi Planı</h1>
    <label for="q">Hasta Ara</label>
    <input id="q" type="search" aria-label="Hasta Ara" placeholder="Ad veya telefon ile ara">
    <section class="cards" id="patientList"></section>
    <form id="newApptForm">
      <label for="pName">Hasta Adı</label>
      <input id="pName" name="pName" required aria-label="Hasta Adı">
      <button type="submit">Randevu Ekle</button>
    </form>
  </main>
  <script>
    const KEY = "dentnova:patients:v1";
    const seed = [
      { id: 1, name: "Ayşe Yılmaz", treatment: "İmplant Muayenesi", balance: "4.500 ₺" },
      { id: 2, name: "Mehmet Demir", treatment: "Kanal Tedavisi", balance: "2.200 ₺" },
      { id: 3, name: "Zeynep Kaya", treatment: "Ortodonti Kontrol", balance: "1.800 ₺" }
    ];
    let items = JSON.parse(localStorage.getItem(KEY) || "null") || seed;
    const listEl = document.getElementById("patientList");
    const qEl = document.getElementById("q");
    function render(filter = "") {
      const f = filter.toLocaleLowerCase("tr");
      listEl.innerHTML = items
        .filter((x) => x.name.toLocaleLowerCase("tr").includes(f))
        .map((x) => "<article><h3>" + x.name + "</h3><p>" + x.treatment + " · " + x.balance + "</p></article>")
        .join("");
    }
    qEl.addEventListener("input", (e) => render(e.target.value));
    document.getElementById("newApptForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const val = document.getElementById("pName").value.trim();
      if (!val) return;
      items.unshift({ id: Date.now(), name: val, treatment: "İlk Muayene", balance: "950 ₺" });
      localStorage.setItem(KEY, JSON.stringify(items));
      document.getElementById("pName").value = "";
      render(qEl.value);
    });
    render();
  </script>
</body>
</html>`;

  const upstream = await startFakeUpstream((url) => {
    if (url.endsWith("/models")) {
      return [200, { data: [{ id: "google/gemini-2.5-pro" }, { id: "anthropic/claude-sonnet-4.5" }] }];
    }
    return [200, {
      model: "google/gemini-2.5-pro",
      choices: [{ message: { content: sampleAppHtml }, finish_reason: "stop" }],
      usage: { prompt_tokens: 180, completion_tokens: 320, total_tokens: 500 }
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

  // 1. GET /api/ai/models -> platform listesi bozulmaz, antigravityModels üst düzeyde döner
  const modelsRes = await (await fetch(base + "/api/ai/models")).json();
  assert.deepEqual(
    modelsRes.platform.map((m) => m.id),
    ["google/gemini-2.5-pro", "anthropic/claude-sonnet-4.5"]
  );
  assert.equal(modelsRes.antigravityModels.length, 4);
  assert.equal(modelsRes.antigravityModels[0].id, "antigravity/gemini-4-carbon");
  assert.equal(modelsRes.antigravityModels[0].resolvedModel, "google/gemini-2.5-pro");

  // 2. POST /api/ai/analyze-prompt -> sektör + otomatik beceri + UI/UX algılar
  const analyzeRes = await (await fetch(base + "/api/ai/analyze-prompt", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: "Diş kliniği için hasta randevu, diş şeması ve taksit takip uygulaması yap", kind: "app" })
  })).json();
  assert.equal(analyzeRes.ok, true);
  assert.equal(analyzeRes.analysis.kind, "app");
  assert.ok(analyzeRes.analysis.autoSkills.some((s) => s.id === "plan-dis-klinigi"));

  // 3. Misafir için güçlü katman (antigravity/gemini-4-carbon -> gemini-2.5-pro) yetki sınırı korunur (403)
  const guestRes = await fetch(base + "/api/ai/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      prompt: "Diş kliniği uygulaması",
      model: "antigravity/gemini-4-carbon",
      settings: { executionPolicy: "turbo" }
    })
  });
  assert.equal(guestRes.status, 403, "Turbo kipi misafir katman yetki sınırını aşmamalı");

  // 4. Giriş yapmış kullanıcı ile POST /api/ai/generate (stream) -> antigravity/gemini-4-carbon + Turbo + 3'lü Denetmen karnesi
  const regRes = await (await fetch(base + "/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "klinik@example.test", password: "Password123!", name: "Dr. Deniz" })
  })).json();
  assert.ok(regRes.token, "Kayıt token dönmeli: " + JSON.stringify(regRes));

  const genStream = await fetch(base + "/api/ai/generate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + regRes.token
    },
    body: JSON.stringify({
      prompt: "Diş kliniği için hasta randevu ve tedavi takip uygulaması @denetmen",
      kind: "app",
      model: "antigravity/gemini-4-carbon",
      settings: { executionPolicy: "turbo" },
      stream: true
    })
  });
  assert.equal(genStream.status, 200);
  const events = (await genStream.text())
    .split("\n")
    .filter((line) => line.startsWith("data: "))
    .map((line) => JSON.parse(line.slice(6)));

  const activities = events.filter((e) => e.t === "activity").map((e) => e.event);
  assert.ok(activities.some((a) => String(a?.id).includes(":supervisor-plan")));
  assert.ok(activities.some((a) => String(a?.id).includes(":supervisor-audit")));

  const done = events.find((e) => e.t === "done");
  assert.ok(done, "done olayı dönmeli");
  assert.equal(done.antigravityProfile.id, "antigravity/gemini-4-carbon");
  assert.equal(done.antigravityProfile.resolvedModel, "google/gemini-2.5-pro");
  assert.ok(done.supervisor);
  assert.equal(done.supervisor.supervisors.length, 3);
  assert.ok(done.supervisor.score >= 85, "Denetmen puanı yüksek olmalı: " + done.supervisor.score);

  // Upstream çağrısına Antigravity model davranışı ve yürütme makbuzuna düşünme eforu iletilmiş olmalı
  assert.equal(done.execution.reasoningEffort, "high");
  const chatCall = upstream.seen.find((x) => x.url.endsWith("/chat/completions"));
  assert.equal(chatCall.body.model, "google/gemini-2.5-pro");
  const sysText = JSON.stringify(chatCall.body.messages[0].content);
  assert.ok(sysText.includes("ANTIGRAVITY GEMINI 4 CARBON DAVRANIŞ DİSİPLİNİ"));
  assert.ok(sysText.includes("İSTEMDEN OTOMATİK ALGILANAN BECERİ PLANLARI"));
});
