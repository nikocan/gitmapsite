import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(p, "utf8");

function loadFlow() {
  const sandbox = { window: {} };
  vm.runInNewContext(read("spectrum/antigravity-flow.js"), sandbox);
  return sandbox.window.GitmappAntigravityFlow;
}

function makeRenderer() {
  const fakeReact = {
    useState: (init) => [typeof init === "function" ? init() : init, () => {}],
    useEffect: () => {},
    useMemo: (fn) => fn(),
    useRef: (init) => ({ current: init })
  };
  const fakeHtml = (strings, ...values) => ({ strings, values });
  const flatten = (node) => {
    if (!node) return "";
    if (typeof node === "string" || typeof node === "number") return String(node);
    if (Array.isArray(node)) return node.map(flatten).join("");
    if (node.strings) return node.strings.map((s, i) => s + flatten(node.values?.[i])).join("");
    return "";
  };
  return { fakeReact, fakeHtml, flatten };
}

test("v6.78.0 summarizeTaskPlain teknik komutları sade Türkçe özete çevirir ve çalışan/duran durumları ayırır", () => {
  const factory = loadFlow();
  assert.equal(typeof factory.summarizeTaskPlain, "function");
  assert.equal(typeof factory.plainStepSummary, "function");

  const running = factory.summarizeTaskPlain({
    state: "running",
    command: "node --test server/*.test.mjs",
    workspace: { title: "Gitmapp", branch: "feat/tasarim" }
  });
  assert.equal(running.state, "running");
  assert.match(running.headline, /doğrulanıyor/);
  assert.ok(!running.headline.includes("node --test"));
  assert.equal(running.technicalCommand, "node --test server/*.test.mjs");
  assert.match(running.detailSummary, /feat\/tasarim/);

  const paused = factory.summarizeTaskPlain({
    state: "paused",
    workspace: { title: "Kafe Uygulaması", branch: "dal-menu" },
    lastSummary: "Menü kartları yenilendi ve mobil görünüm düzenlendi."
  });
  assert.equal(paused.stateLabel, "Duraklatıldı");
  assert.match(paused.headline, /duraklatıldı/i);
  assert.match(paused.detailSummary, /Menü kartları yenilendi/);

  const done = factory.summarizeTaskPlain({
    state: "done",
    workspace: { title: "Portföy", branch: "main" },
    lastSummary: "Ana ekran renkleri güncellendi. Tüm bağlantılar kontrol edildi."
  });
  assert.equal(done.stateLabel, "Çalışma hazır");
  assert.equal(done.headline, "Ana ekran renkleri güncellendi.");
});

test("v6.78.0 RunningTaskDock prompt alanına yapışır, duran sayfada görünür ve Detay & Yönlendirme penceresini açar", () => {
  const factory = loadFlow();
  const { fakeReact, fakeHtml, flatten } = makeRenderer();
  const mod = factory({ React: fakeReact, html: fakeHtml, Icon: () => null });

  const pausedDock = flatten(mod.RunningTaskDock({
    attached: true,
    state: "paused",
    workspace: { title: "Pilates Stüdyo", branch: "feat/randevu", section: "Önizleme" },
    lastSummary: "Takvim bileşeni eklendi; mobilde kaydırma bekleniyor.",
    steps: [
      { id: "s1", tool: "edit", status: "completed", text: "index.html düzenlendi.", detail: "index.html", durationMs: 12000 },
      { id: "s2", tool: "checks", status: "running", text: "Kontroller çalışıyor", meta: { command: "node --test server/*.test.mjs" } }
    ],
    notes: [
      { id: "n1", text: "Koyu temada buton kontrastını artır", targetSection: "Önizleme", status: "seen", aiAck: "Yapay zekâ yönlendirme notunu algıladı" }
    ],
    onAddNote: () => {},
    onResume: () => {},
    initialDetailOpen: true
  }));

  assert.ok(pausedDock.includes("ag-task-dock is-attached is-paused"));
  assert.ok(pausedDock.includes("Duraklatıldı"));
  assert.ok(pausedDock.includes("feat/randevu"));
  assert.ok(pausedDock.includes("1 not · AI algıladı"));
  assert.ok(pausedDock.includes("Detay & Not"));
  assert.ok(pausedDock.includes('aria-label="Çalışmayı sürdür"'));
  assert.ok(pausedDock.includes('aria-label="Bu çalışmaya yönlendirme notu bırak"'));

  // Detay & Yönlendirme penceresi (duran sayfa)
  const plainPaused = factory.summarizeTaskPlain({
    state: "paused",
    workspace: { title: "Pilates Stüdyo", branch: "feat/randevu", section: "Önizleme" },
    lastSummary: "Takvim bileşeni eklendi; mobilde kaydırma bekleniyor.",
    steps: [
      { id: "s1", tool: "edit", status: "completed", text: "index.html düzenlendi.", detail: "index.html", durationMs: 12000 },
      { id: "s2", tool: "checks", status: "running", text: "Kontroller çalışıyor", meta: { command: "node --test server/*.test.mjs" } }
    ]
  });
  const detailPaused = flatten(mod.TaskDetailWindow({
    open: true,
    onClose: () => {},
    plain: plainPaused,
    timeStr: "12 sn",
    metaText: "Gemini 2.5 Pro",
    notes: [
      { id: "n1", text: "Koyu temada buton kontrastını artır", targetSection: "Önizleme", status: "seen", aiAck: "Yapay zekâ yönlendirme notunu algıladı" }
    ],
    onAddNote: () => {},
    onResume: () => {}
  }));
  assert.ok(detailPaused.includes('role="dialog"'));
  assert.ok(detailPaused.includes('aria-modal="true"'));
  assert.ok(detailPaused.includes("Şu an ne oluyor?"));
  assert.ok(detailPaused.includes("Adım adım ayrıntı"));
  assert.ok(detailPaused.includes("Bu bölüme not bırak · Yapay zekâyı yönlendir"));
  assert.ok(detailPaused.includes('aria-label="Çalışmaya yönlendirme notu"'));
  assert.ok(detailPaused.includes("Koyu temada buton kontrastını artır"));
  assert.ok(detailPaused.includes("Yapay zekâ algıladı"));
  assert.ok(detailPaused.includes("Notla yönlendir ve çalıştır"));

  // Detay & Yönlendirme penceresi (çalışan sayfa)
  const plainRunning = factory.summarizeTaskPlain({
    state: "running",
    command: "node --test server/*.test.mjs",
    workspace: { title: "Pilates Stüdyo", branch: "feat/randevu", section: "Doğrulama" }
  });
  const detailRunning = flatten(mod.TaskDetailWindow({
    open: true,
    onClose: () => {},
    plain: plainRunning,
    timeStr: "24 sn",
    notes: [],
    onAddNote: () => {},
    onStop: () => {}
  }));
  assert.ok(detailRunning.includes("Notu bırak · AI algılasın"));
  assert.ok(detailRunning.includes("Teknik ayrıntıyı göster"));
  assert.ok(detailRunning.includes("node --test server/*.test.mjs"));
});

test("v6.79.0 index.html, antigravity-flow.css ve server entegrasyonları eksiksiz bağlıdır", () => {
  const html = read("index.html");
  const css = read("spectrum/antigravity-flow.css");
  const server = read("server/server.mjs");
  const codeAgent = read("server/code-agent.mjs");
  const skill = read("server/builtin-skills/antigravity-akis/SKILL.md");

  assert.match(html, /const VERSION="6\.79\.0";/);
  assert.match(html, /const CHANGELOG=\[\s*\{v:"6\.79\.0",date:"2026-12-06"/);
  assert.match(html, /spectrum\/antigravity-flow\.css\?v=6\.79\.0/);
  assert.match(html, /spectrum\/antigravity-flow\.js\?v=6\.79\.0/);
  assert.match(html, /function useWorkspaceNotes\(/);
  assert.match(html, /const studioDockEl=\(\)=>/);
  assert.match(html, /\/api\/workspace\/notes/);
  assert.match(html, /\/api\/agent\/runs\/"\+run\.id\+"\/steer/);
  assert.match(html, /steeringNotes:/);

  assert.match(css, /\.ag-task-dock\.is-attached/);
  assert.match(css, /\.ag-prompt-dock-group/);
  assert.match(css, /\.ag-detail-modal/);
  assert.match(css, /:root\[data-spectrum="light"\] \.ag-detail-modal/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);

  assert.match(server, /registerWorkspaceNotes/);
  assert.match(server, /workspaceNotes\.resolveSteering/);
  assert.match(codeAgent, /\/api\/agent\/runs\/:id\/steer/);
  assert.match(codeAgent, /takeSteeringNotes/);
  assert.match(skill, /Yönlendirme notlarını algıla/);
});
