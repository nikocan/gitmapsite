import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const ROOT = process.cwd();
const read = rel => fs.readFileSync(path.join(ROOT, rel), "utf8");
const serverFile = fileURLToPath(new URL("server.mjs", import.meta.url));

test("Studio Turbo builds directly, automatic plan falls back cleanly, and preview pane stays open across transitions", () => {
  const studio = read("spectrum/seven-studio.js");
  assert.match(studio, /if\(turboDirect\)\{\s*const built=await build\(/, "Turbo mode must call build() directly without detouring into requestPlan");
  assert.match(studio, /automatic:!!automatic/, "requestPlan must forward automatic flag to /api/ai/plan");
  assert.match(studio, /if\(!response\.proposal\)\{\s*if\(automatic&&!response\.review\?\.question\)/, "automatic planning without a proposal or question must fall back to build()");
  assert.match(studio, /if\(!willAutoBuild&&!\(phone&&hasQuestion\)\)openDesk\(\)/, "mobile clarifying questions and automatic builds must not hijack fullscreen PLAN.md");
  assert.match(studio, /if\(!phone&&!editing&&\(!paneOpen\|\|outputTab==="desk"\)\)revealOutput\("preview"\)/, "starting build must switch desktop right pane from PLAN.md to live preview");
  assert.match(studio, /if\(modeRequest\.mode==="code"&&modeRequest\.conversation\)\{\s*if\(!paneOpen&&!stRef\.current\.html\)returnToChat\(\)/, "returning to Geliştir must keep an open preview/workspace pane visible");
  assert.match(studio, /id="studio-tab-desk"[\s\S]*?<span class="tab-l">Plan<\/span>/, "Plan ve dağıtım tab pill must render a visible Plan label");
  assert.match(studio, /getProgress:\(\)=>\{const flow=readStudioFlow\(\);/, "Studio conversation bridge must expose real live progress");
});

test("Sohbet, Home, and Oti transitions preserve user intent and render actionable Studio handoff controls", () => {
  const index = read("index.html");
  const pages = read("spectrum/seven-pages.js");
  const dot = read("spectrum/dot.js");
  const otiCss = read("spectrum/oti.css");

  // Home mic must not switch underlying screen to Sohbet (onAssistant)
  const micBlock = pages.slice(pages.indexOf("function mic(){"), pages.indexOf("const tools=["));
  assert.doesNotMatch(micBlock, /onAssistant\(/, "Home mic must only open Oti without switching underlying screen to Sohbet");

  // Home draft carries over when clicking Geliştir tab and cpRun closes Sohbet even when view is already #studio
  assert.match(index, /homePrompt:"\+sessAcct/, "chooseWorkspaceMode('code') must preserve unsent Home draft into Studio");
  assert.match(index, /if\(\["yap","dotBuild","kontrol","kaydet","yayinla","panel","yeni"(?:,"[^"]+")*\]\.includes\(a\.t\)\)setCp\(false\);return cpStudio/, "cpRun must close Sohbet overlay when launching Studio build/view actions");
  assert.match(index, /workspaceSetChat\(sessAcct,crypto\.randomUUID\(\)\);\s*setPinnedChatScope\(generalChatScope\(sessAcct\)\);/, "chooseWorkspaceMode('chat') must persist new chat UUID before updating generalChatScope");

  // Copilot action handoff uses unmount-only guard so setView('studio') never aborts Uygula / Hepsini uygula
  assert.match(pages, /const handoffActive=\(\)=>!controller\.signal\.aborted;/, "Copilot exec/runActs must survive Studio navigation");
  assert.match(pages, /buildStudioHandoff/, "Copilot must bundle Studio preparation and build steps into atomic studioHandoff");
  assert.match(pages, /<b class="reply-brand">Gitmapp<\/b>/, "ReplyHeader must show Gitmapp brand label cleanly");
  assert.doesNotMatch(pages, /class="reply-model"/, "ReplyHeader must not leak raw model identifiers in Sohbet");
  assert.match(pages, /function CpReasoningInline/, "Sohbet must render inline collapsible reasoning details");
  assert.match(pages, /Stüdyo’da geliştir/, "Sohbet replies must expose a direct inline Stüdyo’da geliştir CTA");

  const tools = read("spectrum/seven-tools.js");
  assert.match(tools, /RS_STAGES=\[\s*\{key:"understand",label:"Anlama"[\s\S]*?\{key:"plan",label:"Plan"[\s\S]*?\{key:"code",label:"Kodlama"[\s\S]*?\{key:"verify",label:"Doğrulama"[\s\S]*?\{key:"save",label:"Kayıt"/, "WorkLog must expose 5-stage Reasoning Studio milestone stepper");
  assert.doesNotMatch(tools, /<StudioModelInfo|<CcRow label="Model ve kullanım"/, "WorkLog must not expose raw model telemetry table");

  const studio = read("spectrum/seven-studio.js");
  assert.match(studio, /if\(a\.t==="studioHandoff"\)/, "Studio actRef must handle atomic studioHandoff transitions");
  assert.doesNotMatch(studio, /class="gm-receipt"/, "Studio message cards must not emit duplicate gm-receipt model telemetry");

  // Oti renders actionable launch button for shared Copilot <eylem> messages and broadens natural Turkish build intent
  assert.match(dot, /const sharedActs = item\.role === "assistant" && Array\.isArray\(item\.acts\)/, "Oti must render shared Copilot action cards instead of plain-text dead ends");
  assert.match(dot, /Stüdyo’da başlat/, "Oti shared action card must include Stüdyo’da başlat CTA");
  assert.match(dot, /matchesBuildIntent/, "Oti must detect natural Turkish build phrases beyond strict end-anchored regex");

  // Mobile minimized Oti orb stays clear of bottom composer send button
  assert.match(otiCss, /@media\(max-width:820px\)\{\s*\.gm-aurora-orb-wrap \.gm-dot-mini-orb\.gm-aurora-mini\{[\s\S]*?top:calc\(var\(--top-h,54px\) \+ 10px\);bottom:auto;/, "Mobile minimized Oti orb must sit below topbar instead of overlapping send buttons");
});

test("POST /api/ai/plan forwards automatic-build directive when automatic:true is sent", async t => {
  const seen = [];
  const mockAi = createServer(async (req, res) => {
    const json = (s, b) => { res.writeHead(s, { "Content-Type": "application/json" }); res.end(JSON.stringify(b)); };
    if (new URL(req.url, "http://127.0.0.1").pathname.endsWith("/models")) {
      return json(200, { data: [{ id: "gpt-5.4-mini" }, { id: "gpt-5.4" }] });
    }
    let raw = "";
    for await (const c of req) raw += c;
    const body = JSON.parse(raw);
    seen.push(body);
    json(200, {
      choices: [{ message: { content: JSON.stringify({ summary: "Kafe uygulaması planlandı.", plan: "1. Menü ekranı\n2. Sepet akışı", steps: ["Menü ekranı", "Sepet akışı"] }) }, finish_reason: "stop" }],
      usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 }
    });
  });
  mockAi.listen(0, "127.0.0.1");
  await once(mockAi, "listening");
  t.after(() => mockAi.close());

  const dir = mkdtempSync(path.join(tmpdir(), "gitmapp-plan-auto-"));
  const child = spawn(process.execPath, [serverFile], {
    env: {
      ...process.env, NODE_ENV: "test", PORT: "0", DB_PATH: path.join(dir, "db"), SECRET: randomBytes(32).toString("hex"),
      AI_BASE: `http://127.0.0.1:${mockAi.address().port}/v1`, AI_KEY: "test-key", AI_MODEL: "gpt-5.4", HELPER_MODEL: "gpt-5.4-mini",
      AI_PROFILE_AUTO: "0", AI_FALLBACKS: "", SIGNUP_CREDITS: "50",
      OPENROUTER_API_KEY: "", ANTHROPIC_API_KEY: "", OPENAI_API_KEY: "", GEMINI_API_KEY: "", DEEPSEEK_API_KEY: "", HOSTINGER_AI_KEY: ""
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
  const res = await fetch(base + "/api/ai/plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: "Kafe sipariş uygulaması yap", collaborative: true, automatic: true })
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(data.plan.includes("Menü ekranı"));
  assert.match(seen.at(-1).messages[0].content, /Otomatik geliştirme akışındasın/, "automatic:true must instruct planner to produce steps without unnecessary questions");
});
