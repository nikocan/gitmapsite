import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

// spectrum/oti-flow.js tarayıcı betiğidir; saf işlevleri DOM olmadan yüklenir.
const src = fs.readFileSync(new URL("../spectrum/oti-flow.js", import.meta.url), "utf8");
const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(src, sandbox);
const { detectVisual, buildNextTasks } = sandbox.GitmappOtiFlow;

test("sohbet yanıtındaki tam HTML belgesi görsel çıktı sayılır, kod parçacığı sayılmaz", () => {
  const page = detectVisual("Hazır:\n```html\n<!doctype html><html><head><title>Kafe Menüsü</title></head><body><h1>Menü</h1><p>Latte</p></body></html>\n```");
  assert.equal(page.kind, "html");
  assert.equal(page.title, "Kafe Menüsü");
  assert.equal(detectVisual("```html\n<div class=\"kart\">Merhaba</div>\n```"), null);
  assert.equal(detectVisual("Düz metin yanıt"), null);
  const img = detectVisual("İşte görsel: ![Logo taslağı](https://cdn.example.com/logo.png)");
  assert.deepEqual([img.kind, img.url, img.title], ["image", "https://cdn.example.com/logo.png", "Logo taslağı"]);
  assert.equal(detectVisual("![x](javascript:alert(1))"), null);
  assert.equal(detectVisual("```svg\n<svg viewBox=\"0 0 10 10\"><circle r=\"4\"/></svg>\n```").kind, "html");
});

test("sıradaki işler acil olandan başlar ve en fazla dört öneri döner", () => {
  const tasks = buildNextTasks({
    repo: "nikocan/gitmapsite",
    project: { title: "Kafe", hasDocument: true, issueCount: 2, firstIssue: "Düğme taşıyor", awaiting: false, busy: false },
    runs: [{ id: 7, name: "CI", conclusion: "failure", branch: "develop" }],
    pulls: [{ number: 12, title: "Sağ panel", state: "open", head: "feat/panel" }],
    branches: [{ name: "main", isDefault: true }, { name: "feat/panel" }, { name: "fix/menu" }],
    agents: [{ id: "DA1", name: "Kafe Asistanı", modules: [{}, {}] }],
    approvals: [{ agentId: "DA1" }]
  });
  assert.equal(tasks.length, 4);
  assert.deepEqual([...tasks.map(t => t.id)], ["ci:7", "project:issues", "pr:12", "branch:fix/menu"]);
  for (const t of tasks) {
    assert.ok(t.title && t.prompt.length > 20, t.id);
    assert.match(t.icon, /^[a-z]+$/i);
  }
  assert.match(tasks[0].prompt, /nikocan\/gitmapsite.*“CI”.*develop/);
});

test("kişisel asistanı olan kullanıcıya Oti geliştirme ve onay önerir", () => {
  const tasks = buildNextTasks({ repo: "a/b", agents: [{ id: "DA1", name: "Kafe Asistanı", modules: [] }], approvals: [{ agentId: "DA1" }, { agentId: "DA1" }] });
  assert.equal(tasks[0].id, "agent:approvals:DA1");
  assert.match(tasks[0].title, /2 onay/);
  assert.equal(tasks[1].id, "agent:grow:DA1");
  assert.match(tasks[1].prompt, /Kafe Asistanı kişisel asistanımı birlikte geliştirelim/);
});

test("bağlam yokken depo bağlama ve yeni fikir önerilir", () => {
  const tasks = buildNextTasks({});
  assert.deepEqual([...tasks.map(t => t.id)], ["start:repo", "start:new"]);
  assert.ok(!buildNextTasks({ repo: "a/b" }).some(t => t.id === "start:repo"));
});
