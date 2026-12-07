import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(p, "utf8");

test("v6.75.0 spectrum/antigravity-flow.js VM ortamında yüklenir; süre biçimleme, zaman çizelgesi gruplama ve akıl yürütme eşleştirme çalışır", () => {
  const sandbox = { window: {} };
  vm.runInNewContext(read("spectrum/antigravity-flow.js"), sandbox);
  const factory = sandbox.window.GitmappAntigravityFlow;
  assert.equal(typeof factory, "function");

  assert.equal(factory.formatFlowDuration(400), "<1 sn");
  assert.equal(factory.formatFlowDuration(39000), "39 sn");
  assert.equal(factory.formatFlowDuration(83000), "1 dk 23 sn");
  assert.equal(factory.formatFlowDuration(120000), "2 dk");

  assert.equal(factory.supportsReasoningModel("google/gemini-2.5-pro"), true);
  assert.equal(factory.supportsReasoningModel("gemini-4-neon"), true);
  assert.equal(factory.supportsReasoningModel("openai/gpt-6.2-sol"), true);
  assert.equal(factory.supportsReasoningModel("openai/o3-mini"), true);
  assert.equal(factory.supportsReasoningModel("deepseek/deepseek-r1"), true);
  assert.equal(factory.supportsReasoningModel("claude-sonnet-5"), false);
  assert.equal(factory.reasoningEffortsFor("openai/gpt-6.2-sol").length, 6);
  assert.equal(factory.reasoningEffortsFor("google/gemini-2.5-pro").length, 4);

  const timeline = factory.groupActivityTimeline([
    { id: "r:1", kind: "tool", tool: "read", phase: "explore", status: "completed", text: "server/server.mjs okundu.", startedAt: 1000, at: 21000, durationMs: 20000 },
    { id: "r:2", kind: "tool", tool: "edit", phase: "edit", status: "completed", text: "server/server.mjs düzenlendi.", startedAt: 21000, at: 61000, durationMs: 40000 },
    { id: "r:3", kind: "commentary", phase: "pr", status: "completed", text: "PR #271 açıldı; CI kontrolleri izleniyor.", href: "https://github.com/nikocan/gitmapsite/pull/271", meta: { pr: 271, branch: "fix/x", base: "main", repo: "nikocan/gitmapsite" }, at: 62000 },
    { id: "r:4", kind: "tool", tool: "checks", phase: "ci", status: "completed", text: "Depo kontrolleri geçti.", startedAt: 62000, at: 101000, durationMs: 39000 },
    { id: "r:5", kind: "tool", tool: "workflow", phase: "deploy", status: "running", text: "Canlı yayın izleniyor.", startedAt: 101000, at: 101000 }
  ], { running: true, now: 184000 });

  assert.deepEqual(Array.from(timeline, (g) => g.type), ["work", "milestone", "wait", "wait"]);
  assert.equal(timeline[0].steps.length, 2);
  assert.equal(timeline[0].durationMs, 60000);
  assert.equal(timeline[1].meta.pr, 271);
  assert.equal(timeline[2].durationMs, 39000);
  assert.equal(timeline[3].durationMs, 83000);

  const fakeReact = {
    useState: (init) => [typeof init === "function" ? init() : init, () => {}],
    useEffect: () => {},
    useMemo: (fn) => fn()
  };
  const fakeHtml = (strings, ...values) => ({ strings, values });
  const flatten = (node) => {
    if (!node) return "";
    if (typeof node === "string" || typeof node === "number") return String(node);
    if (Array.isArray(node)) return node.map(flatten).join("");
    if (node.strings) return node.strings.map((s, i) => s + flatten(node.values?.[i])).join("");
    return "";
  };
  const mod = factory({ React: fakeReact, html: fakeHtml, Icon: () => null });
  const feedTree = mod.AntigravityFlowFeed({
    events: [
      { id: "r:1", kind: "tool", tool: "read", status: "completed", text: "Dosya okundu.", startedAt: 1000, at: 40000, durationMs: 39000 },
      { id: "r:2", kind: "commentary", status: "completed", text: "PR #271 açıldı.", href: "https://github.com/nikocan/gitmapsite/pull/271", meta: { pr: 271, branch: "fix/x", base: "main", repo: "nikocan/gitmapsite" } }
    ],
    running: false
  });
  assert.ok(flatten(feedTree).includes("conversation-activity ag-flow"));

  const dockTree = mod.RunningTaskDock({
    label: "Testler çalışıyor",
    command: "node --test server/*.test.mjs",
    elapsedSec: 83,
    onStop: () => {}
  });
  const dockMarkup = flatten(dockTree);
  assert.ok(dockMarkup.includes("ag-task-dock"));
  assert.ok(dockMarkup.includes("görev çalışıyor"));
  assert.ok(dockMarkup.includes("1 dk 23 sn"));
  assert.ok(dockMarkup.includes("node --test server/*.test.mjs"));
  assert.ok(dockMarkup.includes('aria-label="Görevi durdur"'));
});

test("v6.77.0 index.html, antigravity-flow.css ve antigravity-akis becerisi tam entegredir", () => {
  const html = read("index.html");
  const css = read("spectrum/antigravity-flow.css");
  const skill = read("server/builtin-skills/antigravity-akis/SKILL.md");

  assert.match(html, /const VERSION="6\.(?:7[7-9]|[89]\d)\.\d+";/);
  assert.match(html, /spectrum\/antigravity-flow\.css\?v=6\.(?:7[7-9]|[89]\d)\.\d+/);
  assert.match(html, /spectrum\/antigravity-flow\.js\?v=6\.(?:7[7-9]|[89]\d)\.\d+/);
  assert.match(html, /window\.GitmappAntigravityFlow\(/);
  assert.match(html, /<\$\{AntigravityFlowFeed\}/);
  assert.match(html, /<\$\{RunningTaskDock\}/);
  assert.match(html, /supportsReasoningModel\(sel\.model\)/);
  assert.match(html, /effort=\$\{runSet\?\.reasoningEffort\}/);

  assert.match(css, /\.ag-flow-work-btn/);
  assert.match(css, /\.ag-task-dock/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /:root\[data-spectrum="light"\]/);

  assert.match(skill, /name:\s*antigravity-akis/);
  assert.match(skill, /kilometre taş/);
  assert.match(skill, /yeni yetki vermez/);
});
