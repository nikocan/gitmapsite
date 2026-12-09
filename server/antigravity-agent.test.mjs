import test from "node:test";
import assert from "node:assert/strict";
import {
  ANTIGRAVITY_PROFILES,
  analyzePromptIntent,
  auditArtifactWithSupervisors,
  buildAntigravityCatalog,
  extractPromptMentions,
  healArtifactMarkup,
  normalizeExecutionPolicy,
  registerAntigravityAgent,
  resolveAntigravityModel,
} from "./antigravity-agent.mjs";

test("Antigravity model profilleri katalogdaki gerçek modellere şeffaf eşlenir ve bilinmeyen profili reddeder", () => {
  assert.equal(ANTIGRAVITY_PROFILES.length, 4);
  const catalog = [
    { id: "google/gemini-2.5-pro", tier: "guclu", credits: 8 },
    { id: "google/gemini-2.5-flash", tier: "hizli", credits: 1 },
    { id: "anthropic/claude-sonnet-4.5", tier: "dengeli", credits: 3 },
  ];
  const ids = catalog.map((m) => m.id);

  const carbon = resolveAntigravityModel("antigravity/gemini-4-carbon", ids);
  assert.equal(carbon.profile.name, "Gemini 4 Carbon");
  assert.equal(carbon.resolvedModel, "google/gemini-2.5-pro");
  assert.equal(carbon.defaultEffort, "high");

  const flash = resolveAntigravityModel("antigravity/gemini-4-flash", ids);
  assert.equal(flash.resolvedModel, "google/gemini-2.5-flash");

  const claude = resolveAntigravityModel("antigravity/claude-code-sonnet", ids);
  assert.equal(claude.resolvedModel, "anthropic/claude-sonnet-4.5");

  const unknown = resolveAntigravityModel("antigravity/nonexistent-99", ids);
  assert.equal(unknown.unknownProfile, true);

  assert.equal(resolveAntigravityModel("google/gemini-2.5-pro", ids), null);

  const built = buildAntigravityCatalog(catalog);
  assert.equal(built.length, 4);
  assert.equal(built[0].id, "antigravity/gemini-4-carbon");
  assert.equal(built[0].available, true);
  assert.equal(built[0].resolvedModel, "google/gemini-2.5-pro");
});

test("analyzePromptIntent sağlık, e-ticaret, mimarlık web sitesi ve oyun istemlerini doğru sektör, beceri ve arketiple algılar", () => {
  const dental = analyzePromptIntent({
    prompt: "Diş kliniği için FDI diş şemalı hasta tedavi, taksit ve randevu takip uygulaması yap",
    kind: "app",
    executionPolicy: "turbo",
  });
  assert.equal(dental.kind, "app");
  assert.equal(dental.policy, "turbo");
  assert.ok(dental.effectiveSkillIds.includes("plan-dis-klinigi"), "Diş kliniği becerisi otomatik seçilmeli");
  assert.ok(dental.effectiveSkillIds.includes("kalite-tr-dogrulama"), "Taksit/ödeme sinyali TR doğrulama becerisini eklemeli");
  assert.equal(dental.uxArchetype?.id, "ux-trust-clinical");
  assert.ok(["high", "max"].includes(dental.recommendedEffort));

  const archSite = analyzePromptIntent({
    prompt: "Mimarlık ofisi için lüks editoryal portfolyo ve proje vitrini web sitesi tasarla",
    kind: "app",
  });
  assert.equal(archSite.kind, "site", "Açık web sitesi istemi site hedefini algılamalı");
  assert.equal(archSite.uxArchetype?.id, "ux-editorial-luxury");
  assert.equal(archSite.gameBlueprint, null);

  const spaceGame = analyzePromptIntent({
    prompt: "Neon uzay gemisi dalga savunma ve lazer shooter oyunu yap, ses efektleri ve rekor tablosu olsun",
    kind: "app",
  });
  assert.equal(spaceGame.kind, "game", "Oyun istemi game türüne yönlenmeli");
  assert.equal(spaceGame.gameBlueprint?.id, "game-arcade-shooter");
  assert.equal(spaceGame.sector, null, "Oyunlara kurumsal sektör zorlanmamalı");
  assert.equal(spaceGame.autoSkills.length, 0, "Oyunlara kurumsal ERP/CRM becerisi eklenmemeli");
});

test("@ bağlam etiketleri (@beceri, @denetmen, @önizleme, @hafıza) ayrıştırılır ve seçili becerilere bağlanır", () => {
  const parsed = extractPromptMentions("@önizleme @hafıza @denetmen @beceri:crm müşteri satış hunisi ekle");
  assert.deepEqual(parsed.contextFlags.sort(), ["memory", "preview", "supervisor"]);
  assert.deepEqual(parsed.skillHints, ["crm"]);

  const analysis = analyzePromptIntent({
    prompt: "@denetmen @beceri:crm satış fırsatları kanban panosu oluştur",
    kind: "app",
  });
  assert.ok(analysis.effectiveSkillIds.includes("plan-crm"));
  assert.ok(analysis.blueprintPrompt.includes("@denetmen etkin"));
});

test("healArtifactMarkup ve 3'lü Denetmen (Supervisors) kırık görseli/viewportu onarır ve tam puan karnesi üretir", () => {
  const rawHtml = `<!DOCTYPE html><html lang="tr"><head><title>Klinik Randevu</title></head><body>
    <main>
      <h1>Diş Kliniği Randevu</h1>
      <img src="images/doctor.jpg">
      <button type="button" aria-label="Yeni randevu" onclick="addAppt()">Randevu Ekle</button>
    </main>
    <script>
      const state = JSON.parse(localStorage.getItem("klinik:v1") || "[]");
      function addAppt() { state.push({ id: 1 }); localStorage.setItem("klinik:v1", JSON.stringify(state)); }
    </script>
  </body></html>`;

  const { html: healedHtml, healed } = healArtifactMarkup(rawHtml, { kind: "app" });
  assert.equal(healed.length, 2);
  assert.match(healedHtml, /name="viewport"/);
  assert.match(healedHtml, /onerror="/);
  assert.match(healedHtml, /alt="Görsel"/);

  const report = auditArtifactWithSupervisors(healedHtml, { kind: "app", healed });
  assert.equal(report.passed, true);
  assert.equal(report.grade, "A");
  assert.ok(report.score >= 95);
  assert.equal(report.supervisors.length, 3);
  assert.ok(report.supervisors.every((s) => s.status === "passed"));

  // Sözdizimi hatası olan bozuk çıktı başarısız olarak işaretlenmeli
  const broken = auditArtifactWithSupervisors(`<!DOCTYPE html><html><head><title>X</title></head><body><script>function ( {</script></body></html>`, { kind: "app" });
  assert.equal(broken.passed, false);
  assert.equal(broken.supervisors.find((s) => s.id === "engineering").status, "failed");
});

test("registerAntigravityAgent uç noktaları çalışır ve boş istemde 400 döner", () => {
  const routes = new Map();
  const route = (method, path, fn) => routes.set(`${method} ${path}`, fn);
  const need = (cond, code, msg) => {
    if (!cond) {
      const err = new Error(msg);
      err.code = code;
      throw err;
    }
  };
  registerAntigravityAgent({ route, need });
  assert.equal(normalizeExecutionPolicy("TURBO"), "turbo");
  assert.equal(normalizeExecutionPolicy("bilinmeyen"), "auto");

  const meta = routes.get("GET /api/ai/antigravity-profiles")({});
  assert.equal(meta.profiles.length, 4);
  assert.equal(meta.policies.length, 3);

  const analyzed = routes.get("POST /api/ai/analyze-prompt")({
    body: { prompt: "Kule savunma strateji oyunu yap", kind: "app" },
  });
  assert.equal(analyzed.ok, true);
  assert.equal(analyzed.analysis.kind, "game");
  assert.equal(analyzed.analysis.gameBlueprint.id, "game-strategy-defense");
  assert.equal("blueprintPrompt" in analyzed.analysis, false);

  assert.throws(
    () => routes.get("POST /api/ai/analyze-prompt")({ body: { prompt: "   " } }),
    /gerekli/
  );
});
