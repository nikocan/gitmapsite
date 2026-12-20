import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  GAME_ARCHETYPES,
  MCP_ENGINE_RECIPES,
  auditGamePlaytestReadiness,
  buildPlaytestMarkdown,
  buildPlaytestSmokeSnippet,
  registerGamePlaytest,
} from "./game-playtest.mjs";

const READY_2D_GAME = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Uzay Kaçışı</title></head><body><canvas id="c"></canvas><button id="pause">Duraklat</button><button id="restart">Yeniden Başla</button><button id="mute">Sesi kapat</button><div id="score">Skor: 0</div><script>
const ctx=new (window.AudioContext||window.webkitAudioContext)();
let last=performance.now(),score=0,high=+localStorage.getItem("high")||0;
function loop(now){const dt=Math.min(0.05,(now-last)/1000);last=now;score+=dt;requestAnimationFrame(loop);}
window.addEventListener("keydown",()=>{});
window.addEventListener("pointerdown",()=>{});
document.addEventListener("visibilitychange",()=>{});
requestAnimationFrame(loop);
</script></body></html>`;

function makeHarness() {
  const db = new DatabaseSync(":memory:");
  const routes = new Map();
  const route = (method, path, handler) => routes.set(`${method} ${path}`, handler);
  const need = (cond, status, message) => {
    if (!cond) throw Object.assign(new Error(message), { status });
  };
  const str = (v, max) => String(v ?? "").slice(0, max);
  registerGamePlaytest({ db, route, need, str });
  return { db, routes };
}

test("GAME_ARCHETYPES ve MCP_ENGINE_RECIPES 4 arketip ve 4 motor reçetesi içerir", () => {
  assert.deepEqual(Object.keys(GAME_ARCHETYPES).sort(), ["arcade_2d", "platformer_2d", "three_3d", "turn_strategy"]);
  for (const arch of Object.values(GAME_ARCHETYPES)) {
    assert.ok(arch.greyboxChecklist.length >= 4);
    assert.ok(arch.polishChecklist.length >= 3);
    assert.ok(arch.playtestScenarios.length >= 4);
    assert.match(arch.gddMarkdown, /GDD/);
  }
  assert.deepEqual(Object.keys(MCP_ENGINE_RECIPES).sort(), ["blender", "godot", "unity", "unreal"]);
  for (const recipe of Object.values(MCP_ENGINE_RECIPES)) {
    assert.ok(recipe.recommendedRepo.length > 3);
    assert.ok(recipe.mcpServerConfig?.mcpServers);
    assert.ok(recipe.setupSteps.length >= 3);
    assert.ok(recipe.safeWorkflowRules.length >= 3);
  }
});

test("auditGamePlaytestReadiness playtest_ready, kurumsal kirlilik, ses ve THREE.Clock durumlarını ayırır", () => {
  const ok = auditGamePlaytestReadiness(READY_2D_GAME);
  assert.equal(ok.passed, true);
  assert.equal(ok.stage, "playtest_ready");
  assert.ok(ok.score >= 90);
  assert.equal(ok.checks.length, 7);

  const corp = auditGamePlaytestReadiness(
    READY_2D_GAME.replace("</canvas>", '</canvas><a href="https://wa.me/90555">WhatsApp</a>')
  );
  assert.equal(corp.passed, false);
  assert.equal(corp.stage, "needs_work");
  assert.equal(corp.checks.find((c) => c.id === "pure_game_scope").status, "failed");

  const noMute = auditGamePlaytestReadiness(
    READY_2D_GAME.replace('<button id="mute">Sesi kapat</button>', "")
  );
  assert.equal(noMute.checks.find((c) => c.id === "audio_mute").status, "warn");
  assert.equal(noMute.stage, "greybox_ready");

  const oldClock = auditGamePlaytestReadiness(
    `<!doctype html><html><body><canvas id="c"></canvas><script>const c=new THREE.Clock();let score=0;localStorage.setItem("s","0");window.addEventListener("keydown",()=>{});window.addEventListener("pointerdown",()=>{});document.addEventListener("visibilitychange",()=>{});// duraklat yeniden başla</script></body></html>`,
    { prompt: "3 boyutlu yarış oyunu" }
  );
  assert.equal(oldClock.checks.find((c) => c.id === "three_3d_fallback").status, "warn");
});

test("buildPlaytestMarkdown ve buildPlaytestSmokeSnippet geçerli çıktı üretir", () => {
  const md = buildPlaytestMarkdown({ title: "Yörünge", archetype: "three_3d" });
  assert.match(md, /# PLAYTEST\.md — Yörünge/);
  assert.match(md, /THREE\.Clock/);
  assert.match(md, /Gri-Kutu/);
  const snippet = buildPlaytestSmokeSnippet();
  assert.match(snippet, /chromium\.launch/);
  assert.match(snippet, /keyboard\.press/);
  assert.match(snippet, /touchscreen\.tap/);
});

test("registerGamePlaytest uç noktaları yetki, kullanıcı izolasyonu ve MCP yapılandırmasını doğrular", () => {
  const { routes } = makeHarness();

  const cat = routes.get("GET /api/studio/game-harness/catalog")({});
  assert.ok(cat.archetypes.arcade_2d);
  assert.ok(cat.mcpRecipes.godot);

  for (const key of [
    "POST /api/studio/game-harness/audit",
    "GET /api/studio/game-harness/runs",
    "POST /api/studio/game-harness/mcp-config",
  ]) {
    assert.throws(() => routes.get(key)({ body: {}, user: null }), (e) => e.status === 401);
  }

  const u1 = { id: "u1" };
  const u2 = { id: "u2" };

  const audited = routes.get("POST /api/studio/game-harness/audit")({
    user: u1,
    body: { html: READY_2D_GAME, title: "Uzay Kaçışı", archetype: "arcade_2d", save: true, notes: "İlk gri-kutu" },
  });
  assert.ok(audited.runId);
  assert.equal(audited.stage, "playtest_ready");

  assert.equal(routes.get("GET /api/studio/game-harness/runs")({ user: u1 }).runs.length, 1);
  assert.equal(routes.get("GET /api/studio/game-harness/runs")({ user: u2 }).runs.length, 0);

  for (const engine of ["godot", "unity", "unreal", "blender"]) {
    const cfg = routes.get("POST /api/studio/game-harness/mcp-config")({
      user: u1,
      body: { engine, projectName: "Deneme Oyun" },
    });
    assert.equal(cfg.engine, engine);
    const parsed = JSON.parse(cfg.mcpJson);
    assert.ok(parsed.mcpServers[engine]);
    assert.match(cfg.gddMd, /Deneme Oyun/);
  }

  assert.throws(
    () => routes.get("POST /api/studio/game-harness/mcp-config")({ user: u1, body: { engine: "unknown" } }),
    (e) => e.status === 400
  );
});
