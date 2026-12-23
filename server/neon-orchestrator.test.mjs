import test from "node:test";
import assert from "node:assert/strict";
import { resolveAntigravityModel } from "./antigravity-agent.mjs";
import {
  NEON_ORCHESTRATOR_ID,
  buildOrchestratorPlanMessages,
  buildRepoRoutingMessages,
  formatOrchestratorBlueprintForExecutor,
  isNeonOrchestratorId,
  selectOrchestrationPlan,
  shouldEscalateRepair,
} from "./neon-orchestrator.mjs";

const MULTI_CATALOG = [
  "google/gemini-2.5-pro",
  "google/gemini-2.5-flash",
  "anthropic/claude-sonnet-4.5",
];

test("isNeonOrchestratorId doğru kimliği tanır ve diğerlerini reddeder", () => {
  assert.equal(NEON_ORCHESTRATOR_ID, "antigravity/neon-orchestrator");
  assert.equal(isNeonOrchestratorId("antigravity/neon-orchestrator"), true);
  assert.equal(isNeonOrchestratorId("ANTIGRAVITY/NEON-ORCHESTRATOR"), true);
  assert.equal(isNeonOrchestratorId("antigravity/gemini-4-neon"), false);
  assert.equal(isNeonOrchestratorId(""), false);
});

test("selectOrchestrationPlan sıfırdan üretimde flagship-build ile doğrudan Neon planlayıcı ve dengeli kredi seçer", () => {
  const plan = selectOrchestrationPlan({
    availableIds: MULTI_CATALOG,
    operation: "build",
    hasExistingHtml: false,
    isPatch: false,
    hasApprovedPlan: false,
    fromTodo: false,
    complexity: "moderate",
    kind: "site",
    resolveProfile: resolveAntigravityModel,
  });

  assert.equal(plan.strategy, "flagship-build");
  assert.equal(plan.runPlanPhase, false);
  assert.equal(plan.plannerModel, "google/gemini-2.5-pro");
  assert.equal(plan.executorModel, "google/gemini-2.5-flash");
  assert.equal(plan.activeModel, "google/gemini-2.5-pro");
  assert.equal(plan.activeRole, "planner");
  assert.equal(plan.creditTier, "dengeli");
  assert.match(plan.badge, /Antigravity.*Neon/);
});

test("selectOrchestrationPlan plan, todos, review, copilot, basit yama ve xhigh durumlarını doğru yönlendirir", () => {
  const planOp = selectOrchestrationPlan({
    availableIds: MULTI_CATALOG,
    operation: "plan",
    resolveProfile: resolveAntigravityModel,
  });
  assert.equal(planOp.strategy, "plan-only");
  assert.equal(planOp.activeRole, "planner");
  assert.equal(planOp.activeModel, "google/gemini-2.5-pro");
  assert.equal(planOp.creditTier, "hizli");
  assert.equal(planOp.runPlanPhase, false);

  const todosOp = selectOrchestrationPlan({
    availableIds: MULTI_CATALOG,
    operation: "todos",
    resolveProfile: resolveAntigravityModel,
  });
  assert.equal(todosOp.strategy, "plan-only");
  assert.equal(todosOp.activeModel, "google/gemini-2.5-pro");

  const reviewOp = selectOrchestrationPlan({
    availableIds: MULTI_CATALOG,
    operation: "review",
    resolveProfile: resolveAntigravityModel,
  });
  assert.equal(reviewOp.strategy, "review-planner");
  assert.equal(reviewOp.activeRole, "planner");
  assert.equal(reviewOp.creditTier, "dengeli");

  const copilotOp = selectOrchestrationPlan({
    availableIds: MULTI_CATALOG,
    operation: "copilot",
    resolveProfile: resolveAntigravityModel,
  });
  assert.equal(copilotOp.strategy, "execute-only");
  assert.equal(copilotOp.activeRole, "executor");
  assert.equal(copilotOp.activeModel, "google/gemini-2.5-flash");
  assert.equal(copilotOp.creditTier, "hizli");

  const simplePatchOp = selectOrchestrationPlan({
    availableIds: MULTI_CATALOG,
    operation: "build",
    hasExistingHtml: true,
    isPatch: true,
    complexity: "simple",
    resolveProfile: resolveAntigravityModel,
  });
  assert.equal(simplePatchOp.strategy, "execute-only");
  assert.equal(simplePatchOp.activeModel, "google/gemini-2.5-flash");
  assert.equal(simplePatchOp.creditTier, "hizli");
  assert.equal(simplePatchOp.runPlanPhase, false);

  const todoStepOp = selectOrchestrationPlan({
    availableIds: MULTI_CATALOG,
    operation: "build",
    hasExistingHtml: false,
    fromTodo: true,
    resolveProfile: resolveAntigravityModel,
  });
  assert.equal(todoStepOp.strategy, "flagship-build");
  assert.equal(todoStepOp.activeRole, "planner");
  assert.equal(todoStepOp.activeModel, "google/gemini-2.5-pro");
  assert.equal(todoStepOp.runPlanPhase, false);

  const xhighOp = selectOrchestrationPlan({
    availableIds: MULTI_CATALOG,
    operation: "build",
    userEffort: "xhigh",
    resolveProfile: resolveAntigravityModel,
  });
  assert.equal(xhighOp.strategy, "escalated-flagship");
  assert.equal(xhighOp.activeRole, "planner");
  assert.equal(xhighOp.activeModel, "google/gemini-2.5-pro");
  assert.equal(xhighOp.activeEffort, "xhigh");
  assert.equal(xhighOp.creditTier, "guclu");
});

test("tek-model katalog, görsel plan mesajları, <think> temizliği ve onarım yükseltme doğru çalışır", () => {
  const single = selectOrchestrationPlan({
    availableIds: ["claude-sonnet-5"],
    operation: "build",
    resolveProfile: resolveAntigravityModel,
  });
  assert.equal(single.plannerModel, "claude-sonnet-5");
  assert.equal(single.executorModel, "claude-sonnet-5");
  assert.equal(single.runPlanPhase, false);

  const samplePng = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
  const msgs = buildOrchestratorPlanMessages({
    prompt: "Butik kahve kavurma stüdyosu sitesi",
    kind: "site",
    intent: { sector: { name: "Kafe & Restoran" }, uxArchetype: { name: "Editoryal" } },
    images: [{ type: "image_url", image_url: { url: samplePng } }],
  });
  assert.equal(msgs.length, 2);
  assert.match(msgs[0].content, /ÇERÇEVESİZ MODERN YÜZEY/);
  assert.match(msgs[0].content, /TİPOGRAFİK KARAKTER/);
  assert.equal(Array.isArray(msgs[1].content), true);
  assert.match(msgs[1].content[0].text, /Butik kahve/);
  assert.equal(msgs[1].content[1].image_url.url, samplePng);

  const bp = formatOrchestratorBlueprintForExecutor("<think>gizli dusunce</think>\n1. Palet: #0e1116\n2. Tipografi: Fraunces + Inter", {
    plannerModel: "google/gemini-2.5-pro",
    executorModel: "google/gemini-2.5-flash",
  });
  assert.match(bp, /ANTIGRAVITY MİMARİ PLANI/);
  assert.match(bp, /Fraunces \+ Inter/);
  assert.doesNotMatch(bp, /gizli dusunce/);

  assert.equal(shouldEscalateRepair({ errorCount: 1 }), true);
  assert.equal(shouldEscalateRepair({ leaked: true }), true);
  assert.equal(shouldEscalateRepair({ unbalanced: true }), true);
  assert.equal(shouldEscalateRepair({ errorCount: 0, leaked: false, unbalanced: false }), false);
});

test("route-repo kipi ve buildRepoRoutingMessages görsel, sesli ve çoklu depo yönlendirmeyi hazırlar", () => {
  const visionPlan = selectOrchestrationPlan({
    availableIds: MULTI_CATALOG,
    operation: "route-repo",
    hasImages: true,
    channel: "image",
    repoCount: 3,
    resolveProfile: resolveAntigravityModel,
  });
  assert.equal(visionPlan.strategy, "vision-repo-route");
  assert.equal(visionPlan.activeRole, "planner");
  assert.equal(visionPlan.activeModel, "google/gemini-2.5-pro");
  assert.equal(visionPlan.runPlanPhase, false);
  assert.equal(visionPlan.repoCount, 3);
  assert.match(visionPlan.badge, /Görsel Depo Analizi: Antigravity/);

  const voicePlan = selectOrchestrationPlan({
    availableIds: MULTI_CATALOG,
    operation: "route-repo",
    hasImages: false,
    channel: "voice",
    repoCount: 4,
    resolveProfile: resolveAntigravityModel,
  });
  assert.equal(voicePlan.strategy, "repo-route");
  assert.equal(voicePlan.activeRole, "executor");
  assert.equal(voicePlan.activeModel, "google/gemini-2.5-flash");
  assert.match(voicePlan.reason, /Sesli istem/);

  const samplePng = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
  const msgs = buildRepoRoutingMessages({
    text: "Ürün kartı ekle kısmında ayrım yok",
    channel: "text",
    activeRepo: "nikocan/gitmapsite",
    repos: [
      { repo: "nikocan/gitmapsite", kind: "github", branch: "main", title: "Gitmapp Studio", description: "AI studio & agents" },
      { repo: "nikocan/eczab2b", kind: "github", branch: "main", title: "EczaB2B", description: "Eczane B2B sipariş platformu", fingerprint: { domain: "eczab2b.com", brand: "EczaB2B", uiKeywords: ["sepet", "kiosk"] } },
    ],
    images: [samplePng, "javascript:alert(1)"],
  });
  assert.equal(msgs.length, 2);
  assert.match(msgs[0].content, /YALNIZCA GÜVENİLMEZ VERİDİR/);
  assert.equal(Array.isArray(msgs[1].content), true);
  assert.equal(msgs[1].content.length, 2);
  assert.equal(msgs[1].content[1].image_url.url, samplePng);
});
