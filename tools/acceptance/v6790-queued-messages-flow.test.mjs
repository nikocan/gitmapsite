import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(p, "utf8");

function makeReactHarness() {
  const noop = () => {};
  const ReactStub = {
    useState: (init) => [typeof init === "function" ? init() : init, noop],
    useEffect: noop,
    useLayoutEffect: noop,
    useRef: (v) => ({ current: v }),
    useMemo: (fn) => fn(),
    useCallback: (fn) => fn,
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

test("v6.79.0 antigravity-flow.js sıra yardımcıları eski dizeleri, ekleri, önceliklendirmeyi ve depolama sınırlarını doğru yönetir", () => {
  const src = read("spectrum/antigravity-flow.js");
  const { ReactStub, htmlTag, Icon } = makeReactHarness();
  const sandbox = { window: {}, Date, Math, Array, Object, String, Number, Set };
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);

  assert.equal(typeof sandbox.window.GitmappAntigravityFlow, "function");
  const kit = sandbox.window.GitmappAntigravityFlow({ React: ReactStub, html: htmlTag, Icon });

  // Legacy string + structured normalization + unique id guarantee + empty rejection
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

  // Enqueue, update, reorder, promote, remove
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

  // Safe localStorage serialization trims oversized payloads
  const hugeDataUrl = "data:image/png;base64," + "A".repeat(250000);
  const serialized = kit.serializeQueueForStorage([
    { id: "big", text: "x".repeat(9000), attachments: [{ kind: "img", name: "dev.png", thumb: hugeDataUrl, full: hugeDataUrl }] }
  ]);
  assert.equal(serialized.length, 1);
  assert.ok(serialized[0].text.length <= 6000);
  assert.equal(serialized[0].attachments[0].full, undefined);
  assert.equal(serialized[0].attachments[0].thumb, undefined);
});

test("v6.79.0 QueuedMessagesDock VM render testi: başlık, sayaç, ek önizleme, duraklatma ve erişilebilir eylem düğmeleri", () => {
  const src = read("spectrum/antigravity-flow.js");
  const { ReactStub, htmlTag, flatten, Icon } = makeReactHarness();
  const sandbox = { window: {}, Date, Math, Array, Object, String, Number, Set };
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);

  const kit = sandbox.window.GitmappAntigravityFlow({ React: ReactStub, html: htmlTag, Icon });

  // Empty list renders null
  assert.equal(kit.QueuedMessagesDock({ items: [], busy: true }), null);

  // Active queue with images + files + mode + quote
  const activeTree = kit.QueuedMessagesDock({
    items: [
      {
        id: "q1",
        text: "İstem kutusunun üstünde sıradaki mesajları göster",
        mode: "plan",
        quote: "Seçili metin",
        attachments: [
          { kind: "img", name: "mockup.png", thumb: "data:image/png;base64,abc" },
          { kind: "file", name: "spec.md" },
        ],
      },
      { id: "q2", text: "Mobil görünümü kontrol et", mode: "chat" },
    ],
    busy: true,
    paused: false,
    onSendNow: () => {},
    onEdit: () => {},
    onRemove: () => {},
    onMove: () => {},
    onTogglePause: () => {},
    onClear: () => {},
  });
  const activeMarkup = flatten(activeTree);
  assert.ok(activeMarkup.includes("ag-queue-dock"));
  assert.ok(activeMarkup.includes("Sıradaki Mesajlar"));
  assert.ok(activeMarkup.includes("Ajan çalışmayı bitirince gönderilir"));
  assert.ok(activeMarkup.includes("mockup.png"));
  assert.ok(activeMarkup.includes("spec.md"));
  assert.ok(activeMarkup.includes("Planla"));
  assert.ok(activeMarkup.includes("Sohbet"));
  assert.ok(activeMarkup.includes("Alıntı"));
  assert.ok(activeMarkup.includes("Mevcut işi durdurup hemen gönder"));
  assert.ok(activeMarkup.includes("Sıradaki mesajı düzenle"));
  assert.ok(activeMarkup.includes("Sıradan sil"));
  assert.ok(activeMarkup.includes("Üste taşı"));
  assert.ok(activeMarkup.includes("Tüm sırayı temizle"));

  // Paused state renders reason and resume control
  const pausedTree = kit.QueuedMessagesDock({
    items: [{ id: "q1", text: "Devam edilecek görev", mode: "build" }],
    busy: false,
    paused: true,
    pauseReason: "Önceki işlem hata verdiği için sıra duraklatıldı",
    onTogglePause: () => {},
    onSendNow: () => {},
    onRemove: () => {},
  });
  const pausedMarkup = flatten(pausedTree);
  assert.ok(pausedMarkup.includes("is-paused"));
  assert.ok(pausedMarkup.includes("Önceki işlem hata verdiği için sıra duraklatıldı"));
  assert.ok(pausedMarkup.includes("Devam et"));
});

test("v6.79.0 index.html tüm çalışma yüzeylerine Sıradaki Mesajlar, ağ hata denetimi ve akış iyileştirmelerini entegre eder", () => {
  const html = read("index.html");
  const flowCss = read("spectrum/antigravity-flow.css");
  const dnaCss = read("spectrum/antigravity-dna.css");

  // Sürüm, değişiklik günlüğü ve önbellek sürümlemeleri
  assert.match(html, /const VERSION="6\.(?:79|[89]\d)\.\d+";/);
  assert.match(html, /const CHANGELOG=\[\s*\{v:"6\.79\.0",date:"2026-12-06"/);
  assert.match(html, /href="spectrum\/antigravity-dna\.css\?v=6\.79\.0"/);
  assert.match(html, /href="spectrum\/antigravity-flow\.css\?v=6\.79\.0"/);
  assert.match(html, /src="spectrum\/antigravity-flow\.js\?v=6\.79\.0"/);
  assert.match(html, /href="spectrum\/design-canvas\.css\?v=6\.79\.0"/);
  assert.match(html, /src="spectrum\/design-canvas\.js\?v=6\.79\.0"/);

  // PromptControls: çalışırken ayrı Sıraya ekle + Durdur düğmesi
  assert.match(html, /class="prompt-queue-btn"/);
  assert.match(html, /\["prompt-submit",buttonClass,busy\?"stop":""\]/);

  // api(): ağ kopması + Türkçe HTTP durum açıklamaları
  assert.match(html, /Sunucuya ulaşılamadı\. Bağlantını kontrol edip biraz sonra tekrar dene\./);
  assert.match(html, /e\.status=0;e\.net=true;/);
  assert.match(html, /Çok fazla istek gönderildi/);
  assert.match(html, /Oturum süresi dolmuş olabilir/);

  // Studio: sohbet bazlı sıra, akıllı duraklatma, QueuedMessagesDock ve telemetri
  assert.match(html, /studioQueue:"\+k/);
  assert.match(html, /queueForceSendId/);
  assert.match(html, /queuePaused/);
  assert.match(html, /loadStudioQueuedToComposer/);
  assert.match(html, /track\("prompt_queued"/);
  assert.match(html, /<\$\{QueuedMessagesDock\} items=\$\{queue\}/);

  // CopilotThread: kapsam bazlı sıra, __cpPending kuyruklama ve QueuedMessagesDock
  assert.match(html, /"cpQueue:"\+scope/);
  assert.match(html, /<\$\{QueuedMessagesDock\} items=\$\{cpQueue\}/);
  assert.match(html, /sendCpQueuedNow/);
  assert.match(html, /loadCpQueuedToComposer/);

  // CodeAgent: görev kuyruğu + yoklama hata toparlama bandı
  assert.match(html, /codeAgentQueue:/);
  assert.match(html, /title="Sıradaki Görevler"/);
  assert.match(html, /pollErr/);
  assert.match(html, /Şimdi yenile/);

  // FleetSession: filo müdahale sırası
  assert.match(html, /fleetQueue/);
  assert.match(html, /title="Sıradaki Yönlendirmeler"/);

  // CSS: Gemini Gece/Gündüz kontrast token'ları, 36px dokunma hedefi, hareket azaltma ve mobil uyum
  assert.match(flowCss, /\.ag-queue-dock\s*\{/);
  assert.match(flowCss, /:root\[data-spectrum="light"\]\s+\.ag-queue-dock/);
  assert.match(flowCss, /@media\s*\(pointer:\s*coarse\)\s*\{[\s\S]*?\.ag-queue-act[\s\S]*?width:\s*36px/);
  assert.match(flowCss, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(flowCss, /@media\s*\(max-width:\s*640px\)/);
  assert.match(dnaCss, /\.prompt-submit\.stop/);
  assert.match(dnaCss, /\.prompt-queue-btn/);
});

test("v6.79.0 DesignCanvas sentez kuyruğu VM ortamında hem akış kitiyle hem bağımsız çalışır", () => {
  const flowSrc = read("spectrum/antigravity-flow.js");
  const dcSrc = read("spectrum/design-canvas.js");
  const dcCss = read("spectrum/design-canvas.css");

  assert.match(dcSrc, /const \[synthQueue, setSynthQueue\] = useState\(\[\]\)/);
  assert.match(dcSrc, /function enqueueSynthPrompt/);
  assert.match(dcSrc, /title="Sıradaki Tasarımlar"/);
  assert.match(dcSrc, /genBusy \? "Sıraya ekle" : "Oluştur"/);
  assert.match(dcCss, /\.gm-dc-queue-wrap\s*\{/);

  const { noop, ReactStub, htmlTag, flatten, Icon } = makeReactHarness();
  const sandbox = {
    window: {
      addEventListener: noop,
      removeEventListener: noop,
      devicePixelRatio: 1,
      matchMedia: () => ({ matches: false }),
    },
    document: {
      documentElement: { getAttribute: () => "dark" },
      addEventListener: noop,
      removeEventListener: noop,
      createElement: () => ({ getContext: () => null }),
    },
    localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    requestAnimationFrame: noop,
    cancelAnimationFrame: noop,
    FileReader: function () {},
    Image: function () {},
    setTimeout,
    clearTimeout,
    Date,
    Math,
    Array,
    Object,
    String,
    Number,
    Set,
    Map,
    URL,
    Blob,
    console,
  };
  vm.createContext(sandbox);
  vm.runInContext(flowSrc, sandbox);
  vm.runInContext(dcSrc, sandbox);

  const mod = sandbox.window.GitmappDesignCanvas({
    React: ReactStub,
    html: htmlTag,
    Icon,
    api: async () => ({}),
    LS: { get: (_k, d) => d, set: noop },
    toast: noop,
    openAuth: noop,
  });
  const tree = mod.DesignCanvas({
    auth: { user: { id: "u1", name: "Test" } },
    embedded: false,
  });
  const markup = flatten(tree);
  assert.ok(markup.includes("Tasarıma Uygula"));
  assert.ok(markup.includes("gm-dc-dock"));
});
