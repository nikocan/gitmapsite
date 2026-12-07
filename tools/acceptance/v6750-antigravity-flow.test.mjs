import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(p, "utf8");

function loadFlow() {
  const code = read("spectrum/antigravity-flow.js");
  const sandbox = { window: {}, Blob };
  vm.runInNewContext(code, sandbox);
  return sandbox.window.GitmappAntigravityFlow;
}

test("v6.75.0 satır içi karakter farkı motoru yalnız değişen karakter parçalarını vurgular", () => {
  const Flow = loadFlow();
  const res = Flow.splitInlineChanges(
    'href="spectrum/antigravity-dna.css?v=6.71.0">',
    'href="spectrum/antigravity-dna.css?v=6.74.0">'
  );
  assert.deepEqual(
    [...res.oldParts.filter((p) => p.changed).map((p) => p.text)],
    ["1"]
  );
  assert.deepEqual(
    [...res.newParts.filter((p) => p.changed).map((p) => p.text)],
    ["4"]
  );
  assert.equal(res.oldParts.map((p) => p.text).join(""), 'href="spectrum/antigravity-dna.css?v=6.71.0">');
  assert.equal(res.newParts.map((p) => p.text).join(""), 'href="spectrum/antigravity-dna.css?v=6.74.0">');
});

test("v6.75.0 birleşik diff motoru katlanabilir blokları, satır numaralarını ve HTML modüllerini doğru hesaplar", () => {
  const Flow = loadFlow();
  const filler = Array.from({ length: 18 }, (_, i) => `  <p>Satır ${i + 1}</p>`).join("\n");
  const before = [
    "<!DOCTYPE html>",
    '<html lang="tr">',
    "<head><style>body{color:#111}</style></head>",
    "<body>",
    filler,
    "  <script>console.log('v1');</script>",
    "</body></html>"
  ].join("\n");
  const after = [
    "<!DOCTYPE html>",
    '<html lang="tr">',
    "<head><style>body{color:#000;background:#fff}</style></head>",
    "<body>",
    filler,
    "  <script>console.log('v2');</script>",
    "</body></html>"
  ].join("\n");

  const diff = Flow.computeUnifiedDiff(before, after, { contextLines: 2 });
  assert.equal(diff.empty, false);
  assert.equal(diff.add, 2);
  assert.equal(diff.del, 2);
  assert.ok(diff.rows.some((r) => r.type === "fold" && r.hiddenCount >= 8));
  const pairedAdd = diff.rows.find((r) => r.type === "add" && Array.isArray(r.parts));
  assert.ok(pairedAdd, "Eşleşen eklenen satırda satır içi parts dizisi olmalı");

  const mods = Flow.extractHtmlModules(before, after);
  assert.deepEqual([...mods.map((m) => m.name)], ["styles.css", "app.js"]);
  assert.equal(mods[0].glyph, "{}");
  assert.equal(mods[1].glyph, "JS");

  // İlk sürüm (before boş) tüm modülleri "A" (Yeni) olarak raporlar
  const firstMods = Flow.extractHtmlModules("", after);
  assert.equal(firstMods.length, 3);
  assert.ok(firstMods.every((m) => m.status === "A"));
});

test("v6.75.0 canlı telemetri ve dosya rozet ayrıştırıcısı gerçek olaylardan uydurma olmadan adım çıkarır", () => {
  const Flow = loadFlow();

  const badges = Flow.parseFileBadges("Düzeltildi: right-web-panel.js #L1-200 ve index.html dosyaları güncellendi.");
  const files = badges.filter((b) => b.kind === "file");
  assert.equal(files.length, 2);
  assert.equal(files[0].name, "right-web-panel.js");
  assert.equal(files[0].lines, "#L1-200");
  assert.equal(files[0].meta.glyph, "JS");
  assert.equal(files[1].name, "index.html");
  assert.equal(files[1].meta.glyph, "</>");

  const liveHtml = "<!DOCTYPE html><html><head><title>Demo</title><style>@media(max-width:640px){}</style></head><body><main aria-label='Ana'></main><script>const x=1;</script></body></html>";
  const runningTel = Flow.deriveLiveTelemetry({
    log: { running: true, start: Date.now() - 12000, activities: [{ id: "1", tool: "read", status: "completed", text: "index.html incelendi" }] },
    live: liveHtml,
    stage: "output",
    label: "Kod alınıyor"
  });
  assert.equal(runningTel.running, true);
  assert.ok(runningTel.steps.some((s) => s.file === "styles.css"));
  assert.ok(runningTel.steps.some((s) => s.file === "app.js"));

  const doneTel = Flow.deriveLiveTelemetry({
    log: { running: false, secs: 16, out: { add: 40, del: 4 }, commit: { sha: "abcdef1234", branch: "feat/demo" } },
    html: liveHtml
  });
  assert.equal(doneTel.durationLabel, "16sn");
  assert.ok(doneTel.checks.some((c) => c.id === "resp" && c.status === "passed"));
  assert.ok(doneTel.checks.some((c) => c.id === "a11y" && c.status === "passed"));
  assert.ok(doneTel.checks.some((c) => c.id === "git" && c.detail === "abcdef1"));
});

test("v6.75.0 React/htm bileşen duman testi ve index.html / RightWebPanel / CSS bağlantıları tamdır", () => {
  const Flow = loadFlow();
  const fakeReact = {
    useState: (init) => [typeof init === "function" ? init() : init, () => {}],
    useMemo: (fn) => fn(),
    useRef: (v) => ({ current: v })
  };
  const fakeHtml = (strings, ...values) => ({ strings, values });
  const kit = Flow({ React: fakeReact, html: fakeHtml, Icon: () => null });

  const flatText = (node) => {
    if (!node) return "";
    if (typeof node === "string" || typeof node === "number") return String(node);
    if (Array.isArray(node)) return node.map(flatText).join(" ");
    if (typeof node === "object" && node.strings) return node.strings.join(" ") + " " + (node.values || []).map(flatText).join(" ");
    return "";
  };

  const dotsTree = kit.MatrixDots({ size: "sm" });
  assert.ok(flatText(dotsTree).includes("ag-matrix-dots s-sm"));

  const liveFlowTree = kit.AntigravityReasoningFlow({
    log: { running: true, start: Date.now() - 5000, activities: [] },
    live: "<!DOCTYPE html><html><head><style>body{}</style></head><body></body></html>",
    secs: 5,
    stage: "output",
    label: "Kod alınıyor",
    isOpen: false,
    onToggle: () => {},
    flowId: "f1",
    statusText: "",
    state: "running",
    children: null
  });
  assert.ok(flatText(liveFlowTree).includes("ag-working-shimmer"));

  const outcomeTree = kit.AntigravityOutcomeBar({
    out: { add: 120, del: 14, kb: 12.4, first: false },
    log: { commit: { branch: "feat/test", sha: "1234567" } },
    title: "Demo Uygulama",
    branch: "feat/test",
    beforeHtml: "<html><body><h1>A</h1></body></html>",
    afterHtml: "<html><body><h1>B</h1></body></html>",
    isLatest: true,
    onPreview: () => {},
    onDesign: () => {},
    onCode: () => {},
    onReview: () => {},
    onSave: () => {}
  });
  assert.ok(flatText(outcomeTree).includes("ag-outcome-card"));
  assert.ok(flatText(outcomeTree).includes("ag-diff-bar"));

  const reviewTree = kit.AntigravityReviewView({
    before: "<div>Eski</div>",
    after: "<div>Yeni</div>",
    title: "Demo",
    branch: "feat/test",
    onCommit: () => {}
  });
  assert.ok(flatText(reviewTree).includes("ag-review-root"));

  const html = read("index.html");
  const rightJs = read("spectrum/right-web-panel.js");
  const flowCss = read("spectrum/antigravity-flow.css");

  assert.match(html, /spectrum\/antigravity-flow\.css\?v=6\.75\.0/);
  assert.match(html, /spectrum\/antigravity-flow\.js\?v=6\.75\.0/);
  assert.match(html, /<\$\{AntigravityReasoningFlow\}/);
  assert.match(html, /<\$\{AntigravityOutcomeBar\}/);
  assert.match(html, /<\$\{AntigravityReviewView\}/);
  assert.match(html, /<\$\{MatrixDots\}/);
  assert.match(html, /ag-unread-dot/);
  assert.match(html, /gm:live-review/);

  assert.match(rightJs, /ag-rp-live-beam/);
  assert.match(rightJs, /tab === "review"/);
  assert.match(rightJs, /AntigravityReviewView/);
  assert.match(rightJs, /gm:live-review/);

  assert.match(flowCss, /\.ag-matrix-dots/);
  assert.match(flowCss, /\.ag-working-shimmer/);
  assert.match(flowCss, /\.ag-rp-live-beam/);
  assert.match(flowCss, /\.ag-diff-add-mark/);
  assert.match(flowCss, /:root\[data-spectrum="light"\] \.ag-diff-row\.t-add/);
  assert.match(flowCss, /@media \(prefers-reduced-motion:reduce\)/);
});
