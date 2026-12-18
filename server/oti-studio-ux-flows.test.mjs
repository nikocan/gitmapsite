import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

import { analyzePromptIntent, auditArtifactWithSupervisors } from "./antigravity-agent.mjs";
import { parseSovereignReply, runDotChatWithFailover } from "./dot-brain.mjs";
import { STUDIO_COLLABORATION, parseStudioPlan } from "./prompts.mjs";

const ROOT = process.cwd();
const read = rel => fs.readFileSync(path.join(ROOT, rel), "utf8");
const serverFile = fileURLToPath(new URL("server.mjs", import.meta.url));

function extractSseEvents(raw) {
  const events = [];
  for (const block of String(raw || "").split(/\r?\n\r?\n/)) {
    const trimmed = block.trim();
    if (!trimmed || trimmed.startsWith(":")) continue;
    let event = "message";
    const dataLines = [];
    for (const line of trimmed.split(/\r?\n/)) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
    }
    if (!dataLines.length) continue;
    const rawData = dataLines.join("\n");
    try { events.push({ event, data: JSON.parse(rawData) }); } catch { events.push({ event, data: rawData }); }
  }
  return events;
}

test("analyzePromptIntent & auditArtifactWithSupervisors recognize Turkish games/sites and DOM turn-based games", () => {
  assert.equal(analyzePromptIntent({ prompt: "Kelime düellosu oyunu yap", kind: "app" }).kind, "game");
  assert.equal(analyzePromptIntent({ prompt: "Hafıza kart oyunu tasarla", kind: "app" }).kind, "game");
  assert.equal(analyzePromptIntent({ prompt: "Yılan oyunu ve skor tablosu yap", kind: "app" }).kind, "game");
  assert.equal(analyzePromptIntent({ prompt: "Kurumsal tanıtım web sayfası hazırla", kind: "app" }).kind, "site");
  assert.equal(analyzePromptIntent({ prompt: "Mimarlık portföy sitesi yap", kind: "app" }).kind, "site");

  const domDuelHtml = `<!doctype html>
<html lang="tr">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kelime Düellosu</title>
<style>body{font-family:system-ui;background:#0f172a;color:#f8fafc;margin:0;padding:20px}button{min-height:44px;padding:10px 16px}</style>
</head>
<body>
<main>
  <h1>Kelime Düellosu</h1>
  <p>Skor: <span id="skor">0</span> · Tur: <span id="tur">1</span></p>
  <button id="hamleBtn" type="button" onclick="oyna('A')">Kelime Seç</button>
  <button id="yeniBtn" type="button" aria-label="Yeniden oyna" onclick="baslat()">Yeniden Oyna</button>
</main>
<script>
let skor = 0;
function oyna(secim){ skor += 10; document.getElementById("skor").textContent = String(skor); }
function baslat(){ skor = 0; document.getElementById("skor").textContent = "0"; }
document.addEventListener("keydown", e => { if (e.key === "Enter") oyna("Enter"); });
</script>
</body></html>`;

  const audit = auditArtifactWithSupervisors(domDuelHtml, { kind: "game" });
  const archChecks = audit.supervisors?.find(s => s.id === "architecture")?.checks || [];
  const domainCheck = archChecks.find(c => /Oyun mekanikleri/.test(c.detail));
  assert.equal(audit.passed, true, "DOM sıra tabanlı oyun genel denetimi geçmeli: " + JSON.stringify(audit.supervisors));
  assert.equal(domainCheck?.status, "passed", "DOM sıra tabanlı oyun canvas olmadan oyun denetimini geçmeli: " + JSON.stringify(archChecks));
});

test("parseSovereignReply & runDotChatWithFailover recover truncated JSON replies cleanly", async () => {
  const truncated = parseSovereignReply('{"reply":"Merhaba! Oyun planı hazır.\\nHazırsan başlatalım.","suggestions":["Planı başlat"]');
  assert.equal(truncated.text, "Merhaba! Oyun planı hazır.\nHazırsan başlatalım.");
  assert.deepEqual(truncated.suggestions, ["Planı başlat"]);

  const openString = parseSovereignReply('{"reply":"İlk adımı kuruyorum');
  assert.equal(openString.text, "İlk adımı kuruyorum");

  const brokenStruct = parseSovereignReply('{"uiActions":[{"action":"navigate"');
  assert.equal(brokenStruct.text, "Yanıt tam alınamadı. Mesajı yeniden gönderebilirsin.");
  assert.ok(!brokenStruct.text.includes('{"uiActions"'), "Kırık ham JSON kullanıcıya sızmamalı");

  const failover = await runDotChatWithFailover({
    user: { id: "u1" },
    messages: [{ role: "user", content: "Merhaba" }],
    primaryChat: async () => { throw new Error("504 gateway timeout"); },
    fallbackChat: async (_u, _m, meta) => {
      assert.match(meta.primaryError, /504 gateway timeout/);
      return JSON.stringify({ reply: "Yedek model üzerinden devam edildi." });
    }
  });
  assert.match(failover.failoverNote, /504 gateway timeout/);
  assert.equal(parseSovereignReply(failover.raw).text, "Yedek model üzerinden devam edildi.");
});

test("STUDIO_COLLABORATION & parseStudioPlan ban literal 'Adım' titles and parse plain lists", () => {
  assert.match(STUDIO_COLLABORATION, /ASLA başlık yerine genel "Adım"/);
  const bulleted = parseStudioPlan("- Kelime Havuzu ve Kurallar: Günlük soru akışı\n- Skor ve Yeniden Oyna: Kazanma özeti");
  assert.ok(bulleted?.plan.includes("1. Kelime Havuzu ve Kurallar"));
  assert.ok(bulleted?.plan.includes("2. Skor ve Yeniden Oyna"));

  const structured = parseStudioPlan(JSON.stringify({
    plan: "1. Oyun Tahtası: 5x5 kart ızgarası\n2. Skor Tablosu: Hamle ve süre takibi",
    summary: "Kart oyunu planı hazırlandı."
  }));
  assert.equal(structured.review.summary, "Kart oyunu planı hazırlandı.");
  assert.ok(structured.plan.includes("1. Oyun Tahtası"));
});

test("seven-tools.js handles natural Turkish approvals, status questions, and meaningful plan titles", () => {
  const src = read("spectrum/seven-tools.js");
  const ackLine = src.slice(src.indexOf("const ACK_W="), src.indexOf("// v5.17"));
  const intentSlice = src.slice(src.indexOf("const GO_W="), src.indexOf("function chatReply("));
  const splitSlice = src.slice(src.indexOf("function splitStudioPlan("), src.indexOf("const STUDIO_PLAN_LIMIT="));

  const sandbox = vm.createContext({});
  vm.runInContext(`${ackLine}\n${intentSlice}\n${splitSlice}`, sandbox);

  for (const phrase of ["Tamam yap", "evet yapalım", "Olur başla", "Hadi başla", "onaylıyorum"]) {
    const intent = sandbox.promptIntent(phrase, { plan: true, planQuestion: false });
    assert.equal(intent.k, "approve", `"${phrase}" planı onaylamalı, gelen: ${intent.k}`);
  }

  for (const statusQ of ["Ne durumdayız", "durum ne?", "Plan ne durumda?", "hazır mı"]) {
    const intent = sandbox.promptIntent(statusQ, { plan: true, planQuestion: false });
    assert.equal(intent.k, "ask", `"${statusQ}" planı bozmadan ask yönlendirmeli, gelen: ${intent.k}`);
  }

  const parsed = sandbox.splitStudioPlan(
    "1. Adım: Oyun Tahtası ve Kurallar — 5x5 kelime alanı kur\n2. Adım 2: Skor ve Yeniden Oyna — Süre bittiğinde sonuç göster"
  );
  assert.equal(parsed.length, 2);
  assert.ok(!/^adım(?:\s+\d+)?$/i.test(parsed[0].title), "Plan başlığı genel 'Adım' olmamalı: " + parsed[0].title);
  assert.ok(!/^adım(?:\s+\d+)?$/i.test(parsed[1].title), "Plan başlığı genel 'Adım' olmamalı: " + parsed[1].title);
  assert.match(parsed[0].title, /Oyun Tahtası ve Kurallar/);
  assert.match(parsed[1].title, /Skor ve Yeniden Oyna/);
});

test("POST /api/ai/plan, POST /api/ai/todos SSE streaming + kindAuto and POST /api/dot/chat failover work end-to-end", async t => {
  const seenModels = [];
  let failPrimaryDot = true;
  const mockAi = createServer(async (req, res) => {
    const json = (s, b) => { res.writeHead(s, { "Content-Type": "application/json" }); res.end(JSON.stringify(b)); };
    if (new URL(req.url, "http://127.0.0.1").pathname.endsWith("/models")) {
      return json(200, { data: [{ id: "gemini-2.5-pro" }, { id: "gemini-2.5-flash" }] });
    }
    let raw = "";
    for await (const c of req) raw += c;
    const body = JSON.parse(raw);
    seenModels.push(body.model);
    const sys = body.messages?.[0]?.content || "";
    const usr = body.messages?.at(-1)?.content || "";

    if (sys.includes("Gitmapp Asistanısın") || sys.includes("Yönetim Asistanısın")) {
      if (failPrimaryDot) {
        failPrimaryDot = false;
        return json(502, { error: { message: "Birincil model geçici olarak yanıt vermedi" } });
      }
      return json(200, {
        choices: [{ message: { content: JSON.stringify({ reply: "Oyun ve Stüdyo durumu özetlendi." }) }, finish_reason: "stop" }],
        usage: { prompt_tokens: 12, completion_tokens: 14, total_tokens: 26 }
      });
    }

    if (sys.includes("YAPILACAKLAR LİSTESİNE")) {
      return json(200, {
        choices: [{
          message: {
            content: JSON.stringify([
              { baslik: "Oyun Tahtası ve Refleks Hedefi", detay: "Dokunmatik ve klavye kontrollü refleks sahnesi kur", alan: "development", faz: "develop", anlatim: "Oyun sahnesi kuruluyor", kabul: "Hedef tıklanınca skor artar" },
              { baslik: "Skor Tablosu ve Tur Sonu", detay: "Rekoru ve tekrar oyna düğmesini ekle", alan: "design", faz: "verify", anlatim: "Skor ekranı hazırlanıyor", kabul: "Yeniden oyna sıfırlar" }
            ])
          },
          finish_reason: "stop"
        }],
        usage: { prompt_tokens: 15, completion_tokens: 25, total_tokens: 40 }
      });
    }

    return json(200, {
      choices: [{
        message: {
          content: JSON.stringify({
            summary: usr.includes("portföy") ? "Mimarlık portföy sitesi planlandı." : "Bilgi yarışması ve düello oyunu planlandı.",
            plan: usr.includes("portföy")
              ? "1. Kapak ve Proje Vitrini: Editoryal giriş ve seçilmiş projeler\n2. Hakkında ve İletişim: Stüdyo özeti"
              : "1. Soru Turu ve Düello: 10 saniyelik tur ve rakip bot\n2. Skor ve Yeniden Oyna: Kazanma özeti"
          })
        },
        finish_reason: "stop"
      }],
      usage: { prompt_tokens: 15, completion_tokens: 30, total_tokens: 45 }
    });
  });
  mockAi.listen(0, "127.0.0.1");
  await once(mockAi, "listening");
  t.after(() => mockAi.close());

  const dir = mkdtempSync(path.join(tmpdir(), "gitmapp-v915-flow-"));
  const child = spawn(process.execPath, [serverFile], {
    env: {
      ...process.env, NODE_ENV: "test", PORT: "0", DB_PATH: path.join(dir, "db"), SECRET: randomBytes(32).toString("hex"),
      TEST_GEMINI_BASE: `http://127.0.0.1:${mockAi.address().port}/v1`, GEMINI_API_KEY: "AIzaSyTestFixture123456789", AI_MODEL: "gemini-2.5-pro", HELPER_MODEL: "gemini-2.5-flash",
      AI_BASE: "", AI_KEY: "", AI_PROFILE_AUTO: "0", AI_FALLBACKS: "", SIGNUP_CREDITS: "100",
      OPENROUTER_API_KEY: "", ANTHROPIC_API_KEY: "", OPENAI_API_KEY: "", DEEPSEEK_API_KEY: "", HOSTINGER_AI_KEY: ""
    },
    stdio: ["ignore", "pipe", "pipe"]
  });
  let stderr = "";
  child.stderr.on("data", b => { stderr += b; });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) { const exited = once(child, "exit"); child.kill(); await exited; }
    rmSync(dir, { recursive: true, force: true });
  });
  const ready = await Promise.race([
    once(child.stdout, "data").then(([b]) => String(b)),
    once(child, "exit").then(() => { throw new Error("API failed: " + stderr); })
  ]);
  const base = "http://127.0.0.1:" + ready.match(/API :(\d+)/)[1];

  // 1) POST /api/ai/plan with SSE streaming + kindAuto game detection
  const planStreamRes = await fetch(base + "/api/ai/plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: "İki kişilik bilgi yarışması ve kelime düellosu oyunu", collaborative: true, kindAuto: true, stream: true })
  });
  assert.equal(planStreamRes.status, 200);
  assert.match(planStreamRes.headers.get("content-type") || "", /text\/event-stream/);
  const planEvents = extractSseEvents(await planStreamRes.text());
  const planDone = planEvents.find(e => e.data?.t === "done")?.data;
  assert.equal(planDone?.kind, "game");
  assert.match(planDone?.plan || "", /1\. Soru Turu ve Düello/);

  // 2) POST /api/ai/plan sync JSON + kindAuto website detection
  const sitePlanRes = await fetch(base + "/api/ai/plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: "Mimarlık stüdyosu portföy web sayfası yap", collaborative: true, kindAuto: true, stream: false })
  });
  assert.equal(sitePlanRes.status, 200);
  const sitePlan = await sitePlanRes.json();
  assert.equal(sitePlan.kind, "site");

  // 3) POST /api/ai/todos with SSE streaming + kindAuto game detection
  const todosRes = await fetch(base + "/api/ai/todos", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: "Refleks oyunu ve skor tablosu", kindAuto: true, stream: true })
  });
  assert.equal(todosRes.status, 200);
  assert.match(todosRes.headers.get("content-type") || "", /text\/event-stream/);
  const todoEvents = extractSseEvents(await todosRes.text());
  const todoDone = todoEvents.find(e => e.data?.t === "done")?.data;
  assert.equal(todoDone?.kind, "game");
  assert.equal(todoDone?.todos?.length, 2);

  // 4) POST /api/dot/chat recovers cleanly via fallback when primary model returns 502
  const regRes = await fetch(base + "/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "ux-v915@example.test", password: "Password123!", name: "Test User" })
  });
  assert.equal(regRes.status, 200);
  const { token } = await regRes.json();
  assert.ok(token);

  const dotRes = await fetch(base + "/api/dot/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ id: "oti-failover-1", text: "Ne durumdayız?" })
  });
  assert.equal(dotRes.status, 200);
  const dotBody = await dotRes.json();
  assert.equal(dotBody.text, "Oyun ve Stüdyo durumu özetlendi.");
  assert.ok(seenModels.length >= 2);
});

test("Oti z-index, Send button, Stüdyo akışı, mobile Studio, plan badges, and v9.16.0 cache-buster invariants hold", () => {
  const dotCss = read("spectrum/dot.css");
  const craftCss = read("spectrum/antigravity-craft.css");
  const otiCss = read("spectrum/oti.css");
  const composerCss = read("catalog/prompt-composer.css");
  const mobileCss = read("spectrum/mobile-workspace.css");
  const ghCss = read("spectrum/github-panel.css");
  const dnaCss = read("spectrum/antigravity-dna.css");
  const stageCss = read("spectrum/studio-stage.css");
  const studioCraftCss = read("spectrum/studio-craft.css");
  const studioJs = read("spectrum/seven-studio.js");
  const dotJs = read("spectrum/dot.js");
  const indexHtml = read("index.html");

  assert.match(dotCss, /\.gm-dot-menu\{[\s\S]*?z-index:50;/);
  assert.match(craftCss, /\.oti-conversation > \.gm-dot-head\s*\{[\s\S]*?z-index:\s*30;/);
  assert.match(craftCss, /\.oti-conversation > \.gm-dot-workspace:has\(\.gm-dot-menu\)/);
  assert.match(otiCss, /\.work-shell :is\(\.prompt-submit,\.home-reference-send,\.gm-dot-send\)::before/);
  assert.match(otiCss, /\.oti-context-welcome/);
  assert.match(otiCss, /\.oti-flow-tabs\{display:flex/);
  assert.doesNotMatch(otiCss, /100dvh/);
  assert.match(composerCss, /\.app\.work-shell \.gbox\.prompt-shell \.prompt-editor \.prompt-editor-actions \.prompt-submit:disabled/);
  assert.match(mobileCss, /@media\(max-width:820px\)\{[\s\S]*?body:has\(\.app\.work-shell\) > \.gmdock:not\(\.anchored\):not\(\.has-open\)\{display:none!important\}/);
  assert.match(ghCss, /@media\s*\(\s*max-width:\s*820px\s*\)\s*\{[\s\S]*?\.gm-gh-edge-trigger\s*\{\s*display:\s*none\s*!important;/);
  assert.match(dnaCss, /@container promptbox \(max-width: 380px\) \{[\s\S]*?grid-template-columns:auto minmax\(0,1fr\)!important/);
  assert.match(stageCss, /compact-model-choice>span\.ag-spark-ic/);
  assert.match(studioCraftCss, /\.work-shell \.studio-plan-num\{/);
  assert.doesNotMatch(studioCraftCss, /border-left:|border-inline-start:/);

  assert.match(studioJs, /studio-plan-num/);
  assert.match(studioJs, /!busy\s*&&[\s\S]{0,200}Onay bekleniyor/);
  assert.match(dotJs, /oti-context-welcome/);
  assert.match(dotJs, /Teknik Alan/);

  assert.match(indexHtml, /const VERSION="9\.(?:1[6-9]|[2-9]\d)\.\d+";/);
  assert.match(indexHtml, /\{v:"9\.16\.0",date:"2026-12-17",/);
  for (const asset of [
    "catalog/prompt-composer.css", "spectrum/mobile-workspace.css", "spectrum/github-panel.css",
    "spectrum/dot.css", "spectrum/antigravity-dna.css", "spectrum/dot.js",
    "spectrum/studio-craft.css", "spectrum/oti.css", "spectrum/studio-stage.css",
    "spectrum/antigravity-craft.css", "spectrum/seven-tools.js", "spectrum/seven-studio.js",
    "spectrum/seven-pages.js"
  ]) {
    const escaped = asset.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(indexHtml, new RegExp(`${escaped}\\?v=9\\.(?:1[6-9]|[2-9]\\d)\\.\\d+`), `${asset} must use ?v>=9.16.0 in index.html`);
  }
});
