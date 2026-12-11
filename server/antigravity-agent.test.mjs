import test from "node:test";
import assert from "node:assert/strict";
import {
  ANTIGRAVITY_PROFILES,
  analyzePromptIntent,
  auditArtifactWithSupervisors,
  buildAntigravityCatalog,
  evaluateAwwwardsJury,
  extractPromptMentions,
  healArtifactMarkup,
  normalizeExecutionPolicy,
  registerAntigravityAgent,
  resolveAntigravityModel,
} from "./antigravity-agent.mjs";

test("Antigravity model profilleri katalogdaki gerçek modellere şeffaf eşlenir ve bilinmeyen profili reddeder", () => {
  assert.equal(ANTIGRAVITY_PROFILES.length, 7);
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

  const neon = resolveAntigravityModel("antigravity/gemini-4-neon", ids);
  assert.equal(neon.profile.name, "Gemini 4 Neon");
  assert.equal(neon.resolvedModel, "google/gemini-2.5-pro");
  assert.match(neon.profile.speedHint, /tok\/sn/);

  const hydrogen = resolveAntigravityModel("antigravity/gemini-4-hydrogen", ids);
  assert.equal(hydrogen.profile.name, "Gemini 4 Hydrogen");
  assert.equal(hydrogen.resolvedModel, "google/gemini-2.5-flash");

  const flash = resolveAntigravityModel("antigravity/gemini-4-flash", ids);
  assert.equal(flash.resolvedModel, "google/gemini-2.5-flash");

  const claude = resolveAntigravityModel("antigravity/claude-code-sonnet", ids);
  assert.equal(claude.resolvedModel, "anthropic/claude-sonnet-4.5");

  const unknown = resolveAntigravityModel("antigravity/nonexistent-99", ids);
  assert.equal(unknown.unknownProfile, true);

  assert.equal(resolveAntigravityModel("google/gemini-2.5-pro", ids), null);

  const built = buildAntigravityCatalog(catalog);
  assert.equal(built.length, 7);
  assert.equal(built[0].id, "antigravity/neon-orchestrator");
  assert.equal(built[0].isDefault, true);
  assert.equal(built[0].orchestrated, true);
  assert.equal(built[0].credits, 3);
  assert.equal(built[1].id, "antigravity/gemini-4-carbon");
  assert.equal(built[1].available, true);
  assert.equal(built[1].resolvedModel, "google/gemini-2.5-pro");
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

  // Harici https:// görseller de 404 koruması almalı, data: URI'lere dokunulmamalı
  const extImgs = `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Emlak</title></head><body><img src="https://images.unsplash.com/photo-404" alt="Ev"><img src="data:image/svg+xml,<svg/>" alt="Logo"></body></html>`;
  const healedExt = healArtifactMarkup(extImgs, { kind: "site" });
  assert.equal((healedExt.html.match(/onerror="/g) || []).length, 1);

  // Gövdeye sızan ham JavaScript (<script> olmadan) 3'lü Denetmen'den geçememeli
  const leakedSite = `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Parkurlar Emlak</title></head><body><main><h1>Parkurlar Emlak</h1></main><footer>© 2026</footer>const root = document.documentElement; const themeToggle = document.getElementById('themeToggle'); themeToggle.addEventListener('click', function(){ localStorage.setItem('parkurlar_theme', 'light'); }); })();</body></html>`;
  const leakAudit = auditArtifactWithSupervisors(leakedSite, { kind: "site" });
  assert.equal(leakAudit.passed, false);
  assert.equal(leakAudit.supervisors.find((s) => s.id === "engineering").status, "failed");

  // Kısa emlak istemi sektörü doğru algılamalı
  const realEstate = analyzePromptIntent({ prompt: "emlak sitesi yap", kind: "site" });
  assert.ok(realEstate.sector, "Kısa emlak istemi sektör algılamalı");
  assert.match(realEstate.sector.name, /Emlak|Gayrimenkul/i);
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
  assert.equal(meta.profiles.length, 7);
  assert.equal(meta.policies.length, 3);

  const analyzed = routes.get("POST /api/ai/analyze-prompt")({
    body: { prompt: "Kule savunma strateji oyunu yap", kind: "app" },
  });
  assert.equal(analyzed.ok, true);
  assert.equal(analyzed.analysis.kind, "game");
  assert.equal(analyzed.analysis.gameBlueprint.id, "game-strategy-defense");
  assert.equal("blueprintPrompt" in analyzed.analysis, false);

  const awardAnalyzed = routes.get("POST /api/ai/analyze-prompt")({
    body: { prompt: "İstanbul Studio için 3B WebGL mekanizma ve kinetik scroll koreografili ödüllü portfolyo web sitesi @juri", kind: "site" },
  });
  assert.ok(awardAnalyzed.analysis.effectiveSkillIds.includes("tasarim-3b-sahne"));
  assert.ok(awardAnalyzed.analysis.effectiveSkillIds.includes("tasarim-kinetik-hareket"));
  assert.ok(awardAnalyzed.analysis.effectiveSkillIds.includes("tasarim-awwwards-estetik"));

  // Awwwards /jüri puanlaması: sıradan AI slop düşük alır, editoryal 3B/kinetik site yüksek puan ve 2 hamle döner
  const slopJury = evaluateAwwwardsJury(`<!doctype html><html><head><title>Test</title><style>body{background:linear-gradient(#8b5cf6,#ec4899)}</style></head><body><h1>Lorem ipsum</h1></body></html>`);
  assert.equal(slopJury.aiSlopFree, false);
  assert.ok(slopJury.totalScore < 6.5);
  assert.equal(slopJury.topTwoMoves.length, 2);
  assert.deepEqual(slopJury.weights, { design: 40, usability: 30, creativity: 20, content: 10 });

  const craftRes = routes.get("POST /api/ai/jury")({
    body: {
      kind: "site",
      html: `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="İstanbul Studio ödüllü editoryal dijital tasarım ve 3B mimari deneyim atölyesi."><title>İstanbul Studio — Dijital Mimari</title><style>:root{--bg:#0b0c10;--surface:#151821;--ink:#f5f2eb;--muted:#a8a29e;--accent:#d97742;--ease:cubic-bezier(.22,1,.36,1)}body{font-family:'Space Grotesk',sans-serif}h1{font-family:'Playfair Display',serif;font-size:clamp(2.6rem,6vw,5.4rem)}.grid{display:grid;grid-template-columns:repeat(3,1fr)}@keyframes rise{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}@media(max-width:720px){.grid{grid-template-columns:1fr}}@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style></head><body><header><nav aria-label="Ana menü"><a href="#vakalar">Vakalar</a><a href="#iletisim">İletişim</a></nav></header><main><h1>Mekân, Hareket ve Dijital Zanaat</h1><canvas id="stage3d" width="600" height="320"></canvas><h2>Seçkin Vaka İncelemeleri</h2><section id="vakalar" class="grid"><article>${"İstanbul Boğazı ışık ritmi ve mimari tipografi üzerine kurgulanan etkileşimli dijital deneyim stüdyosu. ".repeat(8)}</article></section><h2>Teklif ve İletişim</h2><section id="iletisim"><label for="em">E-posta</label><input id="em" aria-label="E-posta"><p>404 veya boş filtre durumunda tüm projeleri sıfırla.</p></section></main><footer>İstanbul Studio · 2026</footer><script>const io=new IntersectionObserver(()=>{});window.addEventListener("pointermove",()=>{});requestAnimationFrame(()=>{});</script></body></html>`
    }
  });
  assert.equal(craftRes.ok, true);
  assert.equal(craftRes.jury.aiSlopFree, true);
  assert.ok(craftRes.jury.totalScore >= 8.8, "Zengin editoryal/3B site SOTD puanı almalı: " + craftRes.jury.totalScore);
  assert.equal(craftRes.jury.topTwoMoves.length, 2);

  const openSourceAnalyzed = routes.get("POST /api/ai/analyze-prompt")({
    body: { prompt: "Sözleşme yükleyip e-imza alanı yerleştiren ve canlı akan pivot tablo ile denetim sertifikası gösteren uygulama @imza @pivot @poteto", kind: "app" },
  });
  assert.ok(openSourceAnalyzed.analysis.effectiveSkillIds.includes("plan-eimza-sozlesme"));
  assert.ok(openSourceAnalyzed.analysis.effectiveSkillIds.includes("tasarim-canli-pivot-analitik"));
  assert.ok(openSourceAnalyzed.analysis.effectiveSkillIds.includes("kalite-pstack-poteto"));

  const potetoRes = routes.get("POST /api/ai/poteto-route")({
    body: { goal: "E-imza mühürleme ve yetki sınırlarında çift kayıt yarış durumunu doğrula", skills: ["plan-eimza-sozlesme"], kind: "app" },
  });
  assert.equal(potetoRes.ok, true);
  assert.equal(potetoRes.routed.workflow.id, "formal-invariant-verify");
  assert.ok(potetoRes.routed.matchedSkills.some((s) => s.id === "kalite-pstack-poteto"));
  assert.ok(potetoRes.routed.composedPrompt.includes("Poteto-Mode Akışı"));

  assert.throws(
    () => routes.get("POST /api/ai/analyze-prompt")({ body: { prompt: "   " } }),
    /gerekli/
  );
});

test("görsel referans için gerçekten isteme eklenen otomatik beceriler raporlanır", () => {
  const result = analyzePromptIntent({ prompt: "Görselden randevu uygulaması üret", kind: "app", visualReference: true });
  assert.ok(result.appliedAutoSkills.some(skill => skill.id === "kalite-design-md"));
  assert.ok(result.appliedAutoSkills.every(skill => result.blueprintPrompt.includes("### " + skill.name + " (" + skill.id + ")")));
  const manual = analyzePromptIntent({ prompt: "Emlak sitesi", kind: "site", explicitSkills: ["kalite-temiz-mimari"] });
  assert.deepEqual(manual.appliedAutoSkills, []);
});
