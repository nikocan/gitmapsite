import test from "node:test";
import assert from "node:assert/strict";
import {
  DOMAIN_SPECS,
  HARNESS_GATE_IDS,
  normalizeDomain,
  buildProjectAgentsMd,
  auditSecurityAndDomainGates,
  assessDoomLoop,
  evaluateProductionHarness,
  registerProductionHarness,
} from "./production-harness.mjs";
import { KIND_RULES, STUDIO_COLLABORATION } from "./prompts.mjs";
import { auditArtifactWithSupervisors } from "./antigravity-agent.mjs";

const CLEAN_APP = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Görev Defteri</title></head><body><main><h1>Görevler</h1><button id="add">Ekle</button><ul id="list"></ul></main><script>const col=window.GitmappDB.collection("gorevler");document.getElementById("add").addEventListener("click",()=>col.create({title:"Yeni"}));</script></body></html>`;
const CLEAN_SITE = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="Butik mimarlık stüdyosu projeleri"><title>Kuzey Mimarlık</title></head><body><header><nav><a href="#projeler">Projeler</a></nav></header><main><h1>Kuzey Mimarlık Stüdyosu</h1><section id="projeler"><p>İstanbul konut projeleri.</p></section></main></body></html>`;
const CLEAN_GAME = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Yörünge Kaçış</title></head><body><canvas id="c"></canvas><button id="pause">Duraklat</button><button id="restart">Yeniden Başla</button><script>let score=0;function loop(){requestAnimationFrame(loop);}window.addEventListener("keydown",()=>{});window.addEventListener("pointerdown",()=>{});loop();</script></body></html>`;
const CLEAN_ASSISTANT = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Klinik Asistan</title></head><body><main><h1>Randevu Asistanı</h1><button id="ask">Sor</button></main><script>async function ask(){try{return await window.GitmappAI.chat([{role:"user",content:"Merhaba"}],{system:"Randevu asistanı"});}catch(e){return "Hata";}}document.getElementById("ask").addEventListener("click",ask);</script></body></html>`;

test("DOMAIN_SPECS 4 alanı eksiksiz tanımlar ve normalizeDomain doğru sınıflandırır", () => {
  assert.deepEqual(Object.keys(DOMAIN_SPECS).sort(), ["app", "assistant", "game", "site"]);
  for (const id of ["site", "app", "game", "assistant"]) {
    const spec = DOMAIN_SPECS[id];
    assert.equal(spec.id, id);
    assert.ok(spec.requiredSections.length >= 4);
    assert.ok(spec.acceptanceChecks.length >= 4);
    assert.ok(spec.antiPatterns.length >= 4);
    assert.match(spec.specMarkdown, /^#\s+/);
  }
  assert.equal(normalizeDomain("site"), "site");
  assert.equal(normalizeDomain("game"), "game");
  assert.equal(normalizeDomain("assistant"), "assistant");
  assert.equal(normalizeDomain("app", "Müşteri destek sohbet botu ve RAG asistan yap"), "assistant");
  assert.equal(normalizeDomain("app", "Randevu takip uygulaması"), "app");
  assert.match(KIND_RULES.assistant, /GitmappAI/);
  assert.match(STUDIO_COLLABORATION, /asistan planında/i);
});

test("buildProjectAgentsMd tüm alanlar için Spec-First, Doom-Loop ve 6 kapıyı üretir", () => {
  for (const kind of ["site", "app", "game", "assistant"]) {
    const md = buildProjectAgentsMd({
      name: `Test ${kind}`,
      kind,
      stack: "Node 22 + Vanilla JS",
      constraints: ["Canlı veritabanına doğrudan yazma"],
    });
    assert.match(md, /Spec-First/);
    assert.match(md, /3 ardışık denemede/);
    assert.match(md, /Node 22 \+ Vanilla JS/);
    assert.match(md, /Canlı veritabanına doğrudan yazma/);
    for (const gateId of HARNESS_GATE_IDS) assert.ok(md.includes(gateId), `Eksik kapı: ${gateId}`);
  }
});

test("auditSecurityAndDomainGates sır sızıntısını, RLS eksiğini ve kart/eval risklerini yakalar", () => {
  const fakeGoogleKey = "AIza" + "SyFakeTestKey1234567890ABCDEF";
  const fakeStripeKey = "sk_" + "live_" + "TestSecretKey1234567890";
  const secretHtml = `<!doctype html><html><body><script>const g="${fakeGoogleKey}";const s="${fakeStripeKey}";</script></body></html>`;
  const secRes = auditSecurityAndDomainGates(secretHtml, { kind: "app" });
  const secretCheck = secRes.securityChecks.find((c) => c.id === "secrets");
  assert.equal(secretCheck.status, "failed");
  assert.match(secretCheck.detail, /google_key/);
  assert.match(secretCheck.detail, /stripe_secret/);

  const unisolatedAuth = `<!doctype html><html><body><script>GitmappAuth.me();const c=GitmappDB.collection("hastalar");</script></body></html>`;
  const isoFail = auditSecurityAndDomainGates(unisolatedAuth, { kind: "app" });
  assert.equal(isoFail.securityChecks.find((c) => c.id === "row_isolation").status, "failed");

  const isolatedAuth = `<!doctype html><html><body><script>GitmappAuth.me();const c=GitmappDB.privateCollection("my_hastalar");</script></body></html>`;
  const isoPass = auditSecurityAndDomainGates(isolatedAuth, { kind: "app" });
  assert.equal(isoPass.securityChecks.find((c) => c.id === "row_isolation").status, "passed");

  const cardAndEval = `<!doctype html><html><body><input name="card-number" placeholder="Kart numarası" /><script>eval("1+1")</script></body></html>`;
  const sinkFail = auditSecurityAndDomainGates(cardAndEval, { kind: "app" });
  assert.equal(sinkFail.securityChecks.find((c) => c.id === "unsafe_sinks").status, "failed");

  const evalOnly = `<!doctype html><html><body><script>eval("1+1")</script></body></html>`;
  const sinkWarn = auditSecurityAndDomainGates(evalOnly, { kind: "app" });
  assert.equal(sinkWarn.securityChecks.find((c) => c.id === "unsafe_sinks").status, "warn");
});

test("auditSecurityAndDomainGates ve auditArtifactWithSupervisors 4 alanı doğru denetler", () => {
  assert.equal(auditSecurityAndDomainGates(CLEAN_SITE, { kind: "site" }).passed, true);
  assert.equal(auditSecurityAndDomainGates(CLEAN_APP, { kind: "app" }).passed, true);
  assert.equal(auditSecurityAndDomainGates(CLEAN_GAME, { kind: "game" }).passed, true);
  assert.equal(auditSecurityAndDomainGates(CLEAN_ASSISTANT, { kind: "assistant" }).passed, true);

  const directLlm = `<!doctype html><html><body><script>fetch("https://api.openai.com/v1/chat/completions");</script></body></html>`;
  const badAssistant = auditSecurityAndDomainGates(directLlm, { kind: "assistant" });
  assert.equal(badAssistant.passed, false);
  assert.equal(badAssistant.domainChecks.find((c) => c.id === "assistant_resilience").status, "failed");

  const riskyAssistant = auditSecurityAndDomainGates(CLEAN_ASSISTANT, { kind: "assistant", prompt: "Kullanıcı verisini sil ve e-posta gönder" });
  assert.equal(riskyAssistant.domainChecks.find((c) => c.id === "assistant_approval").status, "warn");

  const gameJunk = CLEAN_GAME.replace("</canvas>", '</canvas><a href="https://wa.me/90555">WhatsApp</a>');
  assert.equal(auditSecurityAndDomainGates(gameJunk, { kind: "game" }).domainChecks.find((c) => c.id === "game_scope").status, "failed");

  const supAssistant = auditArtifactWithSupervisors(CLEAN_ASSISTANT, { kind: "assistant" });
  assert.equal(supAssistant.supervisors[0].checks.find((c) => c.id === "domain").status, "passed");

  const unisolatedSup = auditArtifactWithSupervisors(
    `<!doctype html><html><head><title>T</title></head><body><main><button>Ekle</button></main><script>GitmappAuth.me();GitmappDB.collection("notlar");</script></body></html>`,
    { kind: "app" },
  );
  assert.equal(unisolatedSup.supervisors[0].checks.find((c) => c.id === "end-user-auth")?.status, "warn");
});

test("assessDoomLoop ardışık hata, tekrar eden hata ve skor gerilemesini yakalar", () => {
  const normal = assessDoomLoop([{ ok: true, score: 85 }, { ok: false, errorKey: "err-a", score: 80 }]);
  assert.equal(normal.tripped, false);
  assert.equal(normal.action, "continue");

  const threeFails = assessDoomLoop([
    { ok: false, errorKey: "e1", score: 70 },
    { ok: false, errorKey: "e2", score: 70 },
    { ok: false, errorKey: "e3", score: 70 },
  ]);
  assert.equal(threeFails.tripped, true);
  assert.equal(threeFails.action, "revert_and_plan");

  const repeatErr = assessDoomLoop([
    { ok: false, errorKey: "TypeError: foo", score: 70 },
    { ok: true, score: 75 },
    { ok: false, errorKey: "typeerror:   foo", score: 70 },
  ]);
  assert.equal(repeatErr.tripped, true);
  assert.equal(repeatErr.repeatedErrorCount, 2);

  const regress = assessDoomLoop([
    { ok: true, score: 92 },
    { ok: true, score: 78 },
    { ok: true, score: 61 },
  ]);
  assert.equal(regress.tripped, true);
  assert.equal(regress.scoreRegressions, 2);
});

test("evaluateProductionHarness 6 kapıyı döndürür ve canlı testi dürüstçe not_run bırakır", () => {
  const res = evaluateProductionHarness(CLEAN_APP, { kind: "app", prompt: "Görev defteri" });
  assert.equal(res.domain, "app");
  assert.equal(res.passed, true);
  assert.deepEqual(res.gates.map((g) => g.id), HARNESS_GATE_IDS);
  assert.equal(res.gates.find((g) => g.id === "human_runtime_gate").status, "not_run");
  assert.equal(res.gates.find((g) => g.id === "doom_loop_guard").status, "passed");

  const tripped = evaluateProductionHarness(CLEAN_APP, {
    kind: "app",
    attempts: [{ ok: false, errorKey: "x" }, { ok: false, errorKey: "x" }],
  });
  assert.equal(tripped.passed, false);
  assert.equal(tripped.gates.find((g) => g.id === "doom_loop_guard").status, "failed");
});

test("registerProductionHarness uç noktaları şablonları döndürür ve yazma/değerlendirmede giriş ister", () => {
  const routes = new Map();
  const route = (method, path, handler) => routes.set(`${method} ${path}`, handler);
  const need = (cond, status, message) => {
    if (!cond) {
      const err = new Error(message);
      err.status = status;
      throw err;
    }
  };
  const str = (v, max) => String(v ?? "").slice(0, max);

  registerProductionHarness({ route, need, str });

  const tpl = routes.get("GET /api/studio/harness/templates")({});
  assert.deepEqual(tpl.gateIds, HARNESS_GATE_IDS);
  assert.ok(tpl.domains.assistant && tpl.domains.game && tpl.domains.app && tpl.domains.site);

  assert.throws(
    () => routes.get("POST /api/studio/harness/evaluate")({ body: { html: CLEAN_APP }, user: null }),
    (err) => err.status === 401,
  );
  const evalOut = routes.get("POST /api/studio/harness/evaluate")({
    body: { html: CLEAN_APP, kind: "app", prompt: "Görev" },
    user: { id: "u1" },
  });
  assert.equal(evalOut.passed, true);
  assert.equal(evalOut.gates.length, 6);

  assert.throws(
    () => routes.get("POST /api/studio/harness/agents-md")({ body: { name: "Test" }, user: null }),
    (err) => err.status === 401,
  );
  const mdOut = routes.get("POST /api/studio/harness/agents-md")({
    body: { name: "Oyunım", kind: "game", stack: "Three.js" },
    user: { id: "u1" },
  });
  assert.equal(mdOut.domain, "game");
  assert.match(mdOut.agentsMd, /Three\.js/);
  assert.match(mdOut.specMd, /GDD/);
});
