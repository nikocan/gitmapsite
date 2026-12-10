import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const index = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const start = index.indexOf(" function acceptWebReference(payload)");
const end = index.indexOf(" async function handleStudioWebImport", start);
assert.ok(start > 0 && end > start);

const attachment = { id: "reference", role: "ref" };
const payload = {
  title: "Yeni tasarım", kind: "site", previewDevice: "desktop",
  referenceImage: attachment, autoRunPrompt: true, templatePrompt: "Yeni siteyi oluştur",
  adaptPrompt: "Mevcut projenin başlığını iyileştir",
};

function studio({ existing = true, draft = "", atts = [], busy = false } = {}) {
  const project = existing
    ? { html: "<main>Çalışan proje</main>", appId: "123", title: "Mevcut proje", gitContext: { name: "çalışma" }, msgs: [{ id: 1 }], source: "studio" }
    : { html: "", title: "", msgs: [] };
  const output = { project, draft, atts, toasts: [] };
  const context = {
    st: project, atts, busy, input: draft, todo: null, plan: null, notes: [], flowRefs: [], sceneWorking: false,
    epoch: { current: 4 }, pendingWebReference: { current: null }, abortRef: { current: null },
    prefsRef: { current: { kind: "app", theme: "blue" } }, outputTab: "web", focused: false,
    toast: message => output.toasts.push(message), requestAnimationFrame: () => {}, track: () => {},
    setPrefs: set => { output.prefs = set(context.prefsRef.current); },
    setStage: value => { output.stage = value; },
    setSt: set => { output.project = set(project); },
    setInput: value => { output.draft = value; },
    setAtts: set => { output.atts = set(atts); },
    revealOutput: view => { output.view = view; },
  };
  vm.createContext(context);
  const accept = vm.runInContext(index.slice(start, end) + "\nacceptWebReference", context);
  return { output, project, accept, pending: context.pendingWebReference };
}

test("web reference preserves the open project and appends its prompt and attachment", () => {
  const previous = { id: "previous" };
  const { output, project, accept, pending } = studio({ draft: "Önceki istek", atts: [previous] });
  assert.equal(accept(payload), true);
  assert.equal(output.project.html, project.html);
  assert.equal(output.project.title, project.title);
  assert.equal(output.project.gitContext, project.gitContext);
  assert.equal(output.project.msgs, project.msgs);
  assert.equal(output.prefs, undefined);
  assert.match(output.draft, /^Önceki istek.*Mevcut projenin başlığını iyileştir/s);
  assert.doesNotMatch(output.draft, /Yeni siteyi oluştur/);
  assert.deepEqual(Array.from(output.atts), [previous, attachment]);
  assert.equal(pending.current, null);
  assert.equal(output.view, "preview");
});

test("an empty workspace schedules the new reference prompt with its attachment", () => {
  const { output, accept, pending } = studio({ existing: false });
  assert.equal(accept(payload), true);
  assert.equal(output.project.source, "visual-reference");
  assert.equal(output.project.title, payload.title);
  assert.equal(output.prefs.kind, "site");
  assert.equal(output.stage, "desktop");
  assert.equal(output.draft, payload.templatePrompt);
  assert.equal(output.atts[0], attachment);
  assert.equal(pending.current.prompt, output.draft);
  assert.equal(pending.current.epoch, 4);
});

test("a busy studio or a full attachment tray rejects the reference before editing the draft", () => {
  for (const options of [{ busy: true }, { atts: [1, 2, 3] }]) {
    const { output, project, accept, pending } = studio({ ...options, draft: "Önceki istek" });
    assert.equal(accept(payload), false);
    assert.equal(output.project, project);
    assert.equal(output.draft, "Önceki istek");
    assert.equal(pending.current, null);
    assert.equal(output.toasts.length, 1);
  }
});
