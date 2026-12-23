import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { detectBackendIntent, isCapturedWebHtml, isDomainPivotOrFullRewrite } from "./html-context.mjs";
import { analyzePromptIntent, auditArtifactWithSupervisors, resolveAntigravityModel } from "./antigravity-agent.mjs";
import { buildOrchestratorPlanMessages, selectOrchestrationPlan } from "./neon-orchestrator.mjs";
import { recommendPurpose } from "./repo-pipeline.mjs";
import { BUILTIN_BACKEND_RULE, KIND_RULES, deviceRule } from "./prompts.mjs";

const NOCTURNE_BAR_HTML = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Nocturne Bar</title></head><body><h1>Olive Nocturne</h1><p>Amber Bloom kokteyl menüsü</p><button onclick="alert('ok')">Siparişe ekle</button></body></html>`;

test("Nocturne Bar → Hamilelik Takip Uygulaması alan dönüşümü kilitlenmez ve flagship-build seçilir", () => {
  const prompt = "Bu uygulama ile ilgili hamilelik takip uygulaması yap: hafta hafta bebek gelişimi, tekme sayacı, doktor randevuları, gerçek backend veritabanı kaydı olsun";
  assert.equal(isCapturedWebHtml(NOCTURNE_BAR_HTML, { source: "visual-reference" }), true);
  assert.equal(isDomainPivotOrFullRewrite(prompt, NOCTURNE_BAR_HTML, { source: "visual-reference" }), true);
  assert.equal(detectBackendIntent(prompt), true);

  const plan = selectOrchestrationPlan({
    availableIds: ["google/gemini-2.5-pro", "google/gemini-2.5-flash"],
    operation: "build",
    hasExistingHtml: true,
    isPatch: false,
    hasApprovedPlan: true,
    domainPivot: true,
    hasBackendIntent: true,
    kind: "app",
    resolveProfile: resolveAntigravityModel,
  });
  assert.equal(plan.strategy, "flagship-build");
  assert.equal(plan.activeRole, "planner");
  assert.equal(plan.runPlanPhase, false);

  const appPlanMsgs = buildOrchestratorPlanMessages({ prompt, kind: "app" });
  assert.match(appPlanMsgs[0].content, /VERİ MODELİ VE GERÇEK BACKEND/);
  assert.match(appPlanMsgs[0].content, /GitmappDB\.collection/);
  assert.match(appPlanMsgs[0].content, /ÇERÇEVESİZ MODERN YÜZEY/);
});

test("analyzePromptIntent hamilelik uygulaması + backend ve 3B Mario oyununu doğru algılar", () => {
  const preg = analyzePromptIntent({
    prompt: "Hamilelik takip uygulaması: tekme sayacı, doktor randevuları, kilo günlüğü ve backend kaydı",
    kind: "app",
  });
  assert.equal(preg.kind, "app");
  assert.equal(preg.uxArchetype.id, "ux-trust-clinical");
  assert.match(preg.blueprintPrompt, /TAM YIĞIN VERİ & BACKEND MİMARİSİ/);
  assert.match(preg.blueprintPrompt, /GitmappDB\.collection/);

  const game3d = analyzePromptIntent({
    prompt: "3 boyutlu mario oyunu derinlik ayarı ile yap",
    kindAuto: true,
  });
  assert.equal(game3d.kind, "game");
  assert.equal(game3d.gameBlueprint.id, "game-3d-platformer");
  assert.match(game3d.blueprintPrompt, /Three\.js/);
  assert.match(game3d.blueprintPrompt, /Derinlik/);

  // deviceRule hamilelik + açık backend isteğinde bulut senkronunu engellemez
  const devRule = deviceRule("Hamilelik takip uygulaması ve gerçek backend veritabanı kaydı olsun", "app");
  assert.match(devRule, /GitmappDB\.collection/);
  assert.match(devRule, /tıbbi cihaz değildir/);
});

test("recommendPurpose mevcut HTML varken bile uygulama/backend isteğini geliştirme olarak önerir", () => {
  const res = recommendPurpose({
    html: NOCTURNE_BAR_HTML,
    goal: "Hamilelik takip uygulaması: kayıt ekle, sil, düzenle, backend veritabanı olsun",
  });
  assert.equal(res.recommended, "development");

  const emptyHtml = recommendPurpose({ html: NOCTURNE_BAR_HTML, goal: "" });
  assert.equal(emptyHtml.recommended, "development");
});

test("auditArtifactWithSupervisors statik maketi, konu uyuşmazlığını ve eksik 3B motoru yakalar", () => {
  // Nocturne Bar çıktısı hamilelik isteğine karşı failed olmalı
  const mismatch = auditArtifactWithSupervisors(NOCTURNE_BAR_HTML, {
    kind: "app",
    prompt: "Hamilelik takip uygulaması yap",
    previousHtml: NOCTURNE_BAR_HTML,
  });
  assert.equal(mismatch.passed, false);
  const archChecks = mismatch.supervisors.find((s) => s.id === "architecture").checks;
  assert.ok(archChecks.some((c) => c.id === "domain-match" && c.status === "failed"));

  // Kalıcı veri ve CRUD olmayan statik uygulama uyarılır
  const staticMock = `<!doctype html><html><head><meta name="viewport" content="width=device-width"><title>Hamilelik</title></head><body><h1>Hamilelik Takip</h1><button onclick="void 0">Kaydet</button></body></html>`;
  const mockAudit = auditArtifactWithSupervisors(staticMock, {
    kind: "app",
    prompt: "Hamilelik takip uygulaması",
  });
  const domCheck = mockAudit.supervisors.find((s) => s.id === "architecture").checks.find((c) => c.id === "domain");
  assert.equal(domCheck.status, "warn");

  // Gerçek GitmappDB CRUD içeren hamilelik uygulaması geçer
  const realApp = `<!doctype html><html><head><meta name="viewport" content="width=device-width"><title>Hamilelik Takip</title></head><body><h1>Hamilelik Takip</h1><form id="f"><input aria-label="Not"><button>Kaydet</button></form><script>const db=window.GitmappDB.collection("randevular");async function ekle(x){await db.create(x);}document.getElementById("f").addEventListener("submit",e=>{e.preventDefault();ekle({hafta:20});});</script></body></html>`;
  const realAudit = auditArtifactWithSupervisors(realApp, {
    kind: "app",
    prompt: "Hamilelik takip uygulaması",
    previousHtml: NOCTURNE_BAR_HTML,
  });
  assert.equal(realAudit.passed, true);
  assert.equal(realAudit.supervisors.find((s) => s.id === "architecture").checks.find((c) => c.id === "domain").status, "passed");

  // 3B oyun kontrolü
  const game2d = `<!doctype html><html><head><meta name="viewport" content="width=device-width"><title>Oyun</title></head><body><canvas id="c"></canvas><script>addEventListener("keydown",()=>{});requestAnimationFrame(()=>{});</script></body></html>`;
  const g2Audit = auditArtifactWithSupervisors(game2d, { kind: "game", prompt: "3 boyutlu mario oyunu yap" });
  assert.equal(g2Audit.supervisors.find((s) => s.id === "architecture").checks.find((c) => c.id === "domain").status, "warn");
  const game3d = `<!doctype html><html><head><meta name="viewport" content="width=device-width"><title>3B Parkur</title></head><body><canvas id="c"></canvas><script>const camera={fov:65,perspective:1};addEventListener("keydown",()=>{});requestAnimationFrame(()=>{});</script></body></html>`;
  const g3Audit = auditArtifactWithSupervisors(game3d, { kind: "game", prompt: "3 boyutlu mario oyunu yap" });
  assert.equal(g3Audit.supervisors.find((s) => s.id === "architecture").checks.find((c) => c.id === "domain").status, "passed");
});

test("catalog/development-context.js rememberGoal görsel-içe-aktarma şablon amacını yeni gerçek istekle günceller", () => {
  const code = fs.readFileSync(new URL("../catalog/development-context.js", import.meta.url), "utf8");
  const ctx = { window: {} };
  vm.runInNewContext(code, ctx);
  const nextGoal = ctx.window.GM_DEVELOPMENT_CONTEXT.rememberGoal(
    { developmentGoal: "Ekli görselin renk paletini ve görsel dilini koruyarak modern uygulama oluştur." },
    "Hamilelik takip uygulaması yap: tekme sayacı ve doktor randevuları",
    "build"
  );
  assert.equal(nextGoal, "Hamilelik takip uygulaması yap: tekme sayacı ve doktor randevuları");

  // Sadece tipografi cilasında eski amaç korunur
  const kept = ctx.window.GM_DEVELOPMENT_CONTEXT.rememberGoal(
    { developmentGoal: "Ekli görselin renk paletini ve görsel dilini koruyarak modern uygulama oluştur." },
    "Tipografiyi iyileştir",
    "build"
  );
  assert.match(kept, /^Ekli görselin/);
});

test("istemci sözleşmeleri: GMDB_SHIM, dot.js hızlı komutlar, right-web-panel freshProject ve prompts kuralları", () => {
  assert.match(BUILTIN_BACKEND_RULE, /GitmappDB\.collection/);
  assert.match(KIND_RULES.app, /GitmappDB\.collection/);
  assert.match(KIND_RULES.game, /Three\.js/);

  const sevenTools = fs.readFileSync(new URL("../spectrum/seven-tools.js", import.meta.url), "utf8");
  assert.match(sevenTools, /const GMDB_SHIM=/);
  assert.match(sevenTools, /\/api\/gmdb\/preview\/collections\//);
  assert.match(sevenTools, /return "game"/);

  const dotJs = fs.readFileSync(new URL("../spectrum/dot.js", import.meta.url), "utf8");
  assert.match(dotJs, /Gerçek veri ve backend ekle/);
  assert.match(dotJs, /Eksik işlevleri tamamla/);
  assert.doesNotMatch(dotJs, /studioBridge\.run\?\.\(curSt\.id, `\$\{chip\}:.*\{ kind: "site" \}/);

  const rwp = fs.readFileSync(new URL("../spectrum/right-web-panel.js", import.meta.url), "utf8");
  assert.match(rwp, /freshProject:\s*hasGoal/);

  const studio = fs.readFileSync(new URL("../spectrum/seven-studio.js", import.meta.url), "utf8");
  assert.match(studio, /const forceFresh=/);
  assert.doesNotMatch(studio, /Gerçek ödeme, kimlik doğrulama veya veri toplama yapma/);
});

test("detectBackendIntent site formları ve oyun skorlarını yakalar, sade portföy sitesini yakalamaz", () => {
  assert.equal(detectBackendIntent("Modern klinik web sitesi: çalışan çevrimiçi randevu talep formu olsun"), true);
  assert.equal(detectBackendIntent("3B platform zıplama oyunu: skor ve en yüksek skor kaydı olsun"), true);
  assert.equal(detectBackendIntent("Otel web sitesi ve online rezervasyon formu"), true);
  assert.equal(detectBackendIntent("Minimalist mimarlık portföy web sitesi yap"), false);
});

