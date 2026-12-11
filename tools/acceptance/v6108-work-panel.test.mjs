import assert from "node:assert/strict";
import test from "node:test";
import "../../spectrum/work-panel.js";

const { panelModel, phaseOf, trailText, store } = globalThis.GitmappWorkPanel;

test("adımlar aşamalara ayrılır ve her aşama açıklamasıyla gelir", () => {
  assert.equal(phaseOf({ tool: "read" }), "inspect");
  assert.equal(phaseOf({ tool: "edit" }), "build");
  assert.equal(phaseOf({ tool: "validation" }), "check");
  assert.equal(phaseOf({ tool: "github" }), "ship");
  assert.equal(phaseOf({ id: "run:design-direction" }), "plan");
  const m = panelModel({ running: false, entries: [
    { id: "1", tool: "read", text: "index.html okundu", status: "completed" },
    { id: "2", tool: "edit", text: "Başlık düzenlendi", detail: "spectrum/work-panel.js", status: "completed" },
    { id: "3", tool: "checks", text: "Testler geçti", status: "completed" },
  ] });
  assert.deepEqual(m.phases.map((p) => p.id), ["inspect", "build", "check"]);
  assert.ok(m.phases.every((p) => p.explain.length > 20));
  assert.deepEqual(m.files, ["spectrum/work-panel.js"]);
  assert.equal(m.summary, "3 adımda tamamlandı: 1 inceleme · 1 üretim · 1 kontrol.");
});

test("çalışan işte o anki adım ve hata durumu doğru görünür", () => {
  const run = { running: true, label: "Hazırlanıyor", entries: [
    { id: "a", tool: "read", text: "Dosya okundu", status: "completed" },
    { id: "b", tool: "edit", text: "Kod yazılıyor", status: "running" },
  ] };
  const m = panelModel(run);
  assert.equal(m.state, "running");
  assert.equal(m.current.text, "Kod yazılıyor");
  assert.equal(m.phases.find((p) => p.id === "build").state, "running");
  assert.deepEqual(trailText(run), { state: "running", label: "Kod yazılıyor", steps: 2 });
  assert.equal(panelModel({ failed: true, entries: [{ id: "x", tool: "checks", text: "Test", status: "failed" }] }).phases[0].state, "failed");
});

test("yeni iş seçilir, panel otomatik açılır; tercih kapalıyken açılmaz", () => {
  const events = [];
  globalThis.CustomEvent ??= class extends Event { constructor(n, o) { super(n); this.detail = o?.detail; } };
  globalThis.dispatchEvent = (e) => { events.push(e); return true; };
  globalThis.matchMedia = () => ({ matches: true });
  store.reset();
  store.setAuto(true);
  store.publish({ id: "r1", title: "İlk iş", running: true, entries: [] });
  assert.equal(store.snapshot().selected.id, "r1");
  assert.ok(events.some((e) => e.type === "gm:magic-panel" && e.detail.tab === "work" && e.detail.auto));
  events.length = 0;
  store.publish({ id: "r1", title: "İlk iş", running: true, entries: [] });
  assert.equal(events.filter((e) => e.type === "gm:magic-panel").length, 0, "aynı iş paneli yeniden açmaz");
  store.setAuto(false);
  store.publish({ id: "r2", title: "İkinci iş", running: true, entries: [] });
  assert.equal(events.filter((e) => e.type === "gm:magic-panel").length, 0);
  assert.equal(store.snapshot().selected.id, "r2");
  store.publish({ id: "old", title: "Geçmiş", running: false, startedAt: 1, entries: [] });
  assert.equal(store.snapshot().selected.id, "r2", "geçmiş bir yanıt seçimi değiştirmez");
  store.open("old");
  assert.equal(store.snapshot().selected.id, "old");
  assert.ok(events.some((e) => e.type === "gm:magic-panel" && !e.detail.auto));
});

test("v6.113: işlem türü, bölümlü çubuk ve ilerleme yüzdesi", () => {
  const { kindOf, segmentsOf, progressOf } = globalThis.GitmappWorkPanel;
  assert.equal(kindOf({ tool: "web" }), "web");
  assert.equal(kindOf({ tool: "image" }), "design");
  assert.equal(kindOf({ tool: "read" }), "inspect");
  assert.equal(kindOf({ tool: "git" }), "ship");
  const live = panelModel({ running: true, entries: [
    { id: "1", tool: "read", text: "okundu", status: "completed" },
    { id: "2", tool: "edit", text: "yazılıyor", status: "running" },
  ] });
  assert.deepEqual(segmentsOf(live).map((s) => s.state), ["skipped", "done", "running", "pending", "pending"]);
  assert.equal(progressOf(live), 38);
  assert.deepEqual(segmentsOf(panelModel({ running: true, entries: [] })).map((s) => s.state), ["running", "pending", "pending", "pending", "pending"]);
  const done = panelModel({ running: false, entries: [{ id: "1", tool: "plan", text: "p", status: "completed" }, { id: "2", tool: "checks", text: "c", status: "failed" }] });
  assert.deepEqual(segmentsOf(done).map((s) => s.state), ["done", "skipped", "skipped", "failed", "skipped"]);
});

test("v6.114: yapılacaklar görev çubuğu bölümleri ve ilerlemesi", () => {
  const { taskSegmentsOf, taskProgress, taskKind } = globalThis.GitmappWorkPanel;
  assert.equal(taskKind({ track: "design" }), "design");
  assert.equal(taskKind({ track: "connector" }), "web");
  assert.equal(taskKind({ phase: "deliver" }), "ship");
  const tasks = [{ title: "Renkler", state: "done", track: "design" }, { title: "Form", state: "run" }, { title: "Eski", state: "skip" }, { title: "Yayın", state: "wait", track: "delivery" }];
  const live = taskSegmentsOf(tasks, "running");
  assert.deepEqual(live.map((x) => x.state), ["done", "running", "skipped", "pending"]);
  assert.deepEqual(taskProgress(live), { done: 1, total: 3, current: live[1] });
  assert.equal(taskSegmentsOf(tasks, "done")[1].state, "done", "iş bitince süren madde tamamlanmış sayılır");
  assert.equal(taskSegmentsOf(tasks, "failed")[1].state, "failed");
});
