import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");

function makeReactHarness() {
  const noop = () => {};
  const ReactStub = {
    useState: (init) => [typeof init === "function" ? init() : init, noop],
    useEffect: noop,
    useLayoutEffect: noop,
    useRef: (v) => ({ current: v }),
    useMemo: (fn) => fn(),
    useCallback: (fn) => fn
  };
  const htmlTag = (strings, ...vals) => ({ strings, vals });
  const flatten = (node) => {
    if (node == null || node === false || node === true) return "";
    if (typeof node === "string" || typeof node === "number") return String(node);
    if (Array.isArray(node)) return node.map(flatten).join(" ");
    if (node.strings) return node.strings.join(" ") + " " + (node.vals || []).map(flatten).join(" ");
    return "";
  };
  const Icon = ({ n }) => `[icon:${n}]`;
  return { noop, ReactStub, htmlTag, flatten, Icon };
}

test("v6.100.0 antigravity-flow.js sıra motoru eski dizeleri, ekleri, önceliklendirmeyi ve depolama sınırlarını yönetir", () => {
  const src = read("spectrum/antigravity-flow.js");
  const { ReactStub, htmlTag, Icon } = makeReactHarness();
  const sandbox = { window: {}, Date, Math, Array, Object, String, Number, Set };
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);

  assert.equal(typeof sandbox.window.GitmappAntigravityFlow, "function");
  const kit = sandbox.window.GitmappAntigravityFlow({ React: ReactStub, html: htmlTag, Icon });

  const list = kit.normalizeQueueList([
    "İlk eski metin",
    { id: "q1", text: "Görselli görev", mode: "chat", attachments: [{ kind: "img", name: "ekran.png", thumb: "data:image/png;base64,AAA" }] },
    { id: "q1", text: "Çakışan kimlik yeni kimlik almalı" },
    { id: "empty", text: "   ", attachments: [] }
  ], 10);
  assert.equal(list.length, 3);
  assert.equal(list[0].text, "İlk eski metin");
  assert.equal(list[0].mode, "build");
  assert.equal(list[1].id, "q1");
  assert.equal(list[1].mode, "chat");
  assert.equal(list[1].attachments.length, 1);
  assert.notEqual(list[2].id, "q1");

  const afterAdd = kit.enqueueItem(list, { id: "q2", text: "Dördüncü görev", mode: "plan" }, 10);
  assert.equal(afterAdd.length, 4);
  assert.equal(afterAdd[3].id, "q2");

  const afterEdit = kit.updateQueueItem(afterAdd, "q2", { text: "Güncellenmiş plan" });
  assert.equal(afterEdit[3].text, "Güncellenmiş plan");

  const afterUp = kit.reorderQueueItem(afterEdit, "q2", -1);
  assert.equal(afterUp[2].id, "q2");

  const afterPromote = kit.promoteQueueItem(afterUp, "q2");
  assert.equal(afterPromote[0].id, "q2");

  const afterRemove = kit.removeQueueItem(afterPromote, "q1");
  assert.equal(afterRemove.length, 3);
  assert.ok(!afterRemove.some((it) => it.id === "q1"));

  const hugeDataUrl = "data:image/png;base64," + "A".repeat(250000);
  const serialized = kit.serializeQueueForStorage([
    { id: "big", text: "x".repeat(9000), attachments: [{ kind: "img", name: "dev.png", thumb: hugeDataUrl, full: hugeDataUrl }] }
  ]);
  assert.equal(serialized.length, 1);
  assert.ok(serialized[0].text.length <= 6000);
  assert.equal(serialized[0].attachments[0].full, undefined);
  assert.equal(serialized[0].attachments[0].thumb, undefined);
});

test("v6.100.0 QueuedMessagesDock render testi: başlık, sayaç, ekler, duraklatma ve erişilebilir düğmeler", () => {
  const src = read("spectrum/antigravity-flow.js");
  const { ReactStub, htmlTag, flatten, Icon } = makeReactHarness();
  const sandbox = { window: {}, Date, Math, Array, Object, String, Number, Set };
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);

  const kit = sandbox.window.GitmappAntigravityFlow({ React: ReactStub, html: htmlTag, Icon });
  assert.equal(kit.QueuedMessagesDock({ items: [], busy: true }), null);

  const tree = kit.QueuedMessagesDock({
    items: [
      {
        id: "q1",
        text: "İstem kutusunun üstünde sıradaki mesajları göster",
        mode: "plan",
        quote: "Seçili metin",
        attachments: [
          { kind: "img", name: "mockup.png", thumb: "data:image/png;base64,abc" },
          { kind: "file", name: "spec.md" }
        ]
      },
      { id: "q2", text: "Mobil görünümü kontrol et", mode: "chat" }
    ],
    busy: true,
    paused: false,
    onSendNow: () => {},
    onEdit: () => {},
    onRemove: () => {},
    onMove: () => {},
    onTogglePause: () => {},
    onClear: () => {}
  });
  const markup = flatten(tree);
  assert.match(markup, /Sıradaki Mesajlar/);
  assert.match(markup, /Planla/);
  assert.match(markup, /Alıntı/);
  assert.match(markup, /Mobil görünümü kontrol et/);
  assert.match(markup, /Duraklat/);
  assert.match(markup, /Temizle/);
  assert.match(markup, /Mevcut işi durdurup hemen gönder/);
});
