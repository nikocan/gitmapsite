// Exercise the real preview host: hidden iframe documents must not load or navigate.
// Browser QA separately checks the saved design's actual paint and live form state.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";

const source = fs.readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const start = source.indexOf("function StudioPreviewHost({visible,children}){");
const end = source.indexOf("// v6.7: önizleme yakınlaştırma", start);
assert.ok(start >= 0 && end > start, "The production preview host must be available");

function harness() {
  const slots = [], pending = [], frames = new Map();
  let cursor = 0, sequence = 0, props;
  const context = vm.createContext({
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = {value: typeof initial === "function" ? initial() : initial};
      return [slots[index].value, value => {slots[index].value = typeof value === "function" ? value(slots[index].value) : value;}];
    },
    useEffect(effect, deps) {
      const index = cursor++, previous = slots[index];
      if (!previous || deps.some((value, position) => !Object.is(value, previous.deps[position]))) {
        pending.push(() => {
          previous?.cleanup?.();
          slots[index] = {deps: [...deps], cleanup: effect()};
        });
      }
    },
    requestAnimationFrame(fn) {const id = ++sequence; frames.set(id, fn); return id;},
    cancelAnimationFrame(id) {frames.delete(id);}
  });
  vm.runInContext(source.slice(start, end) + "this.renderHost = StudioPreviewHost;", context);
  const render = next => {
    props = next ?? props;
    cursor = 0;
    const result = context.renderHost(props);
    while (pending.length) pending.shift()();
    return result;
  };
  return {render, frames,
    nextFrame() {
      const work = [...frames.values()]; frames.clear();
      for (const callback of work) callback();
      return render();
    },
    unmount() {for (const slot of slots) slot?.cleanup?.();}
  };
}

const documentElement = text => ({type: "iframe", key: "same-project:0", props: {srcDoc: text}});

test("An initially hidden preview does not create an iframe until its visible layout frame", () => {
  const h = harness(), draft = documentElement("First draft");
  assert.equal(h.render({visible: false, children: draft}), null);
  assert.equal(h.frames.size, 0, "Hidden initial content must not start navigation");
  assert.equal(h.render({visible: true, children: draft}), null, "Commit pane visibility before loading its document");
  assert.equal(h.frames.size, 1);
  assert.equal(h.nextFrame(), draft);
  assert.equal(h.frames.size, 0);
});

test("Design and Code retain the mounted preview and defer all newer saved drafts", () => {
  const h = harness(), old = documentElement("Original"), revision = documentElement("Edited heading");
  h.render({visible: true, children: old});
  assert.equal(h.nextFrame(), old);
  assert.equal(h.render({visible: false, children: old}), old, "Switching views must not remove the existing iframe");
  assert.equal(h.render({visible: false, children: revision}), old, "A design save must not navigate the hidden iframe");
  assert.equal(h.frames.size, 0);
  assert.equal(h.render({visible: true, children: revision}), old);
  assert.equal(h.nextFrame(), revision, "Apply the saved heading after the preview becomes visible");
});

test("A plain view round trip keeps the exact live iframe element without a document reset", () => {
  const h = harness(), live = documentElement("Form state and scroll remain in this document");
  h.render({visible: true, children: live}); h.nextFrame();
  assert.equal(h.render({visible: false, children: live}), live);
  assert.equal(h.render({visible: true, children: live}), live);
  assert.equal(h.nextFrame(), live);
  assert.equal(h.frames.size, 0);
});

test("Multiple hidden edits coalesce and superseded scheduled updates cannot replace the newest draft", () => {
  const h = harness(), old = documentElement("Old"), first = documentElement("First edit"), latest = documentElement("Latest edit");
  h.render({visible: true, children: old}); h.nextFrame();
  h.render({visible: false, children: first});
  h.render({visible: true, children: first});
  assert.equal(h.frames.size, 1);
  assert.equal(h.render({visible: true, children: latest}), old);
  assert.equal(h.frames.size, 1, "Only the newest visible navigation is pending");
  assert.equal(h.nextFrame(), latest);
});

test("Hiding or unmounting before the visibility frame cancels a late document load", () => {
  const h = harness(), draft = documentElement("Never load while hidden");
  h.render({visible: true, children: draft});
  assert.equal(h.render({visible: false, children: draft}), null);
  assert.equal(h.frames.size, 0);
  assert.equal(h.nextFrame(), null);
  h.render({visible: true, children: draft});
  assert.equal(h.frames.size, 1);
  h.unmount();
  assert.equal(h.frames.size, 0);
});

test("Studio keys the retained preview by project and activates it only in the visible Preview pane", () => {
  assert.match(source, /<\$\{StudioPreviewHost\} key=\$\{scope\} visible=\$\{paneOpen&&outputTab==="preview"\}>/);
});
