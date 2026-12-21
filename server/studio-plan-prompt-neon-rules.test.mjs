import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { GITMAPP_PLATFORM_RULES } from "./prompts.mjs";
import { buildOrchestratorPlanMessages } from "./neon-orchestrator.mjs";

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

function loadPromptIntent() {
  const src = read("spectrum/seven-tools.js");
  const start = src.indexOf("const GO_W=");
  const end = src.indexOf("function chatReply(");
  assert.ok(start >= 0 && end > start, "could not slice promptIntent block from seven-tools.js");
  const snippet = src.slice(start, end);
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(snippet, ctx);
  return ctx.promptIntent;
}

test("promptIntent treats duplicate planned prompt as approval or open question instead of refine loop", () => {
  const promptIntent = loadPromptIntent();
  const planned = "Yakalanan 1 kaynağı referans alarak modern, mobil uyumlu ve eksiksiz bir Türkçe uygulama tasarla:\n\n1. [Web] MDN Web Docs (https://developer.mozilla.org/en-US/)";

  const approveIntent = promptIntent(planned, { plan: true, planPrompt: planned, planQuestion: false });
  assert.equal(approveIntent.k, "approve");
  assert.match(approveIntent.l, /zaten planlandı/i);

  const normalizedDup = "  yakalanan 1 kaynağı referans alarak modern, mobil uyumlu ve eksiksiz bir türkçe uygulama tasarla:  1. [web] mdn web docs (https://developer.mozilla.org/en-us/)  ";
  assert.equal(promptIntent(normalizedDup, { plan: true, planPrompt: planned, planQuestion: false }).k, "approve");

  const questionIntent = promptIntent(planned, { plan: true, planPrompt: planned, planQuestion: true });
  assert.equal(questionIntent.k, "question");
  assert.match(questionIntent.l, /zaten planlandı/i);

  const refineIntent = promptIntent("Arama çubuğuna etiket filtresi de ekle", { plan: true, planPrompt: planned, planQuestion: false });
  assert.equal(refineIntent.k, "refine");
});

test("GITMAPP_PLATFORM_RULES is exported and included in Neon Orkestra planner and /api/ai/plan", () => {
  assert.equal(typeof GITMAPP_PLATFORM_RULES, "string");
  assert.match(GITMAPP_PLATFORM_RULES, /window\.GitmappDB\.collection/);
  assert.match(GITMAPP_PLATFORM_RULES, /Notlarım/);
  assert.match(GITMAPP_PLATFORM_RULES, /Web Yakalama/);
  assert.match(GITMAPP_PLATFORM_RULES, /Çoklu depo izolasyonu/);

  const msgs = buildOrchestratorPlanMessages({
    prompt: "Kafe menü ve sipariş uygulaması",
    kind: "app",
  });
  assert.ok(msgs[0].content.includes(GITMAPP_PLATFORM_RULES), "Neon Orkestra system prompt must include GITMAPP_PLATFORM_RULES");

  const serverSrc = read("server/server.mjs");
  assert.match(serverSrc, /import \{[^}]*\bGITMAPP_PLATFORM_RULES\b[^}]*\} from "\.\/prompts\.mjs"/);
  assert.match(serverSrc, /route\("POST", "\/api\/ai\/plan"[\s\S]*?GITMAPP_PLATFORM_RULES/);
  assert.match(serverSrc, /route\("POST", "\/api\/ai\/plan"[\s\S]*?Otomatik geliştirme akışındasın[\s\S]*?referans siteyi klonlamak yerine tek bir kısa netleştirme sorusu sor/);
});

test("Studio composer clears duplicate planned drafts, keeps approval chips visible, and guards capture pill re-paste", () => {
  const studio = read("spectrum/seven-studio.js");
  assert.match(studio, /planPrompt:plan\?\.prompt\|\|""/);
  assert.match(studio, /savePlan\(proposal\);\s*setInput\(cur=>cur\.trim\(\)===text\.trim\(\)\?"":cur\);/);
  assert.match(studio, /if\(String\(inputRef\.current\|\|""\)\.trim\(\)===String\(p\.prompt\|\|""\)\.trim\(\)\)setInput\(""\);/);
  assert.match(studio, /const curIn=input\.trim\(\);\s*setInput\(forceFresh\?prompt:\(curIn&&curIn\.includes\(prompt\)\?curIn:\[curIn,prompt\]\.filter\(Boolean\)\.join\("\\n\\n"\)\)\);/);
  assert.match(studio, /const waitingApproval=!!\(plan\?\.text\?\.trim\(\)&&!plan\.review\?\.question\)\|\|!!todo\?\.awaiting;/);
  assert.match(studio, /return nx\.length>0&&\(!input\.trim\(\)\|\|waitingApproval\)&&!busy&&!todo\?\.running/);
  assert.match(studio, /class="gm-studio-cap-pill"/);
  assert.match(studio, /capAlreadyUsed/);
  assert.match(studio, /(?:yakalanan )?kaynak eklendi/);
  assert.match(studio, /cur\.includes\(capPrompt\)\?cur:/);
});

test("right-web-panel sendItemsToStudio sets referenceDraft:true so Studio accepts captured sources", () => {
  const rwp = read("spectrum/right-web-panel.js");
  assert.match(rwp, /async function sendItemsToStudio[\s\S]*?onImportToStudio\(\{\s*referenceDraft:\s*true,\s*kind:\s*kind \|\| "app",/);
});

test("PLAN.md DeliveryDesk renders bottom Planı uygula button and clarifies Notlarım", () => {
  const delivery = read("spectrum/studio-delivery.js");
  const deliveryCss = read("spectrum/studio-delivery.css");
  assert.match(delivery, /Planı onayladığında uygulama canlı önizlemede/);
  assert.match(delivery, /const noteLooksLikeApproval=/);
  assert.match(delivery, /const applyFromDesk=/);
  assert.match(delivery, /Notlarım <span class="gm-note-hint">\(yalnız kişisel not · komutu çalıştırmaz\)<\/span>/);
  assert.match(delivery, /gm-note-apply-hint/);
  assert.match(delivery, /<div class="gm-desk-actions">\s*\$\{plan&&doc\.current&&html`<button type="button" class="gm-main" disabled=\$\{busy\} onClick=\$\{plan\.review\?\.question\?chat:applyFromDesk\}>/);
  assert.match(deliveryCss, /\.gm-desk-actions\{margin-bottom:16px\}/);
  assert.match(deliveryCss, /\.gm-note-hint\{/);
  assert.match(deliveryCss, /\.gm-paper \.gm-note-apply-hint\{/);
});
