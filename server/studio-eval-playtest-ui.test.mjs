import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

function loadWorkbench() {
  const code = fs.readFileSync(new URL("../spectrum/antigravity-workbench.js", import.meta.url), "utf8");
  const sandbox = { window: {}, globalThis: null, console, setTimeout, clearTimeout, localStorage: { getItem: () => null, setItem: () => {} } };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox, { filename: "antigravity-workbench.js" });
  return sandbox.window.GitmappAntigravityWorkbench;
}

function renderHtml(factory, report) {
  const htmlTag = (strings, ...values) => {
    let out = "";
    for (let i = 0; i < strings.length; i++) {
      out += strings[i];
      if (i < values.length) {
        const v = values[i];
        if (v === false || v == null) continue;
        if (Array.isArray(v)) out += v.join("");
        else if (typeof v === "function") out += "[fn]";
        else out += String(v);
      }
    }
    return out;
  };
  let stateIdx = 0;
  const fakeReact = {
    useState: (init) => {
      const idx = stateIdx++;
      // İlk state (open) true dönsün ki gövdedeki paneller render edilsin
      return [idx === 0 ? true : init, () => {}];
    },
    useEffect: () => {},
    useMemo: (fn) => fn(),
  };
  const wb = factory({ React: fakeReact, html: htmlTag, Icon: () => "", api: async () => ({}) });
  return wb.SupervisorScorecard({ report, onFix: () => {} });
}

test("SupervisorScorecard 6 kapı, oyun playtest/MCP ve asistan eval/risk panellerini render eder", () => {
  const factory = loadWorkbench();
  const baseReport = {
    score: 94,
    grade: "A",
    supervisors: [
      { id: "architecture", name: "Mimari Denetmen", status: "passed", checks: [{ id: "ok", label: "Yapı", status: "passed", detail: "Tamam" }] },
    ],
    harness: {
      domain: "game",
      passed: true,
      score: 100,
      summary: "Temiz",
      gates: [
        { id: "build_syntax", label: "Belge ve JS", status: "passed", detail: "Temiz" },
        { id: "human_runtime_gate", label: "Canlı test", status: "not_run", detail: "Bekliyor" },
      ],
    },
    playtest: {
      passed: true,
      score: 92,
      stage: "greybox_ready",
      summary: "Gri-kutu hazır",
      checks: [{ id: "loop_and_delta", label: "Oyun döngüsü ve delta-time", status: "passed", detail: "rAF + dt" }],
    },
  };

  const gameOut = renderHtml(factory, baseReport);
  assert.match(gameOut, /6 Kapılı Üretim Koşum Takımı/);
  assert.match(gameOut, /AGENTS\.md indir/);
  assert.match(gameOut, /SPEC\.md indir/);
  assert.match(gameOut, /Oyun testi 92\/100/);
  assert.match(gameOut, /Oyun Test Hazırlığı/);
  assert.match(gameOut, /Gri-kutu hazır/);
  assert.match(gameOut, /PLAYTEST\.md indir/);
  assert.match(gameOut, /aria-label="Oyun motoru MCP seçimi"/);
  assert.match(gameOut, /\.mcp\.json indir/);
  for (const eng of ["godot", "unity", "unreal", "blender"]) assert.match(gameOut, new RegExp(`value="${eng}"`));

  const assistantOut = renderHtml(factory, {
    ...baseReport,
    playtest: undefined,
    harness: { ...baseReport.harness, domain: "assistant" },
  });
  assert.match(assistantOut, /Asistan Kalite ve Risk Kapısı/);
  assert.match(assistantOut, /Test şablonunu indir/);
  assert.match(assistantOut, /aria-label="Test edilecek asistan aksiyonu"/);
  assert.match(assistantOut, /Riski denetle/);
  assert.doesNotMatch(assistantOut, /Oyun Test Hazırlığı/);
});

test("server/server.mjs oyun üretiminde auditGamePlaytestReadiness çağrısını bağlar", () => {
  const srv = fs.readFileSync(new URL("./server.mjs", import.meta.url), "utf8");
  assert.match(srv, /import\s*\{\s*auditGamePlaytestReadiness,\s*registerGamePlaytest\s*\}\s*from\s*"\.\/game-playtest\.mjs"/);
  assert.match(srv, /harness\.domain === "game" \? auditGamePlaytestReadiness\(/);
  assert.match(srv, /supervisor\.playtest = playtest/);
});
