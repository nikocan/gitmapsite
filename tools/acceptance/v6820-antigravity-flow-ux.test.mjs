import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(p, "utf8");

function makeDomSandbox() {
  const store = new Map();
  const events = [];
  const noop = () => {};
  const sandbox = {
    window: {
      addEventListener: noop,
      removeEventListener: noop,
      dispatchEvent: (ev) => events.push(ev),
      CustomEvent: function (type, init) {
        this.type = type;
        this.detail = init?.detail;
      }
    },
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k)
    },
    Date,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval
  };
  sandbox.window.localStorage = sandbox.localStorage;
  sandbox.CustomEvent = sandbox.window.CustomEvent;
  sandbox.dispatchEvent = sandbox.window.dispatchEvent;
  return { sandbox, store, events };
}

function makeRenderStub() {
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
  return { fakeReact, fakeHtml, flatten };
}

test("v6.82.0 antigravity-flow.js: görece saat, kompakt yaş, beğeni/sakla kalıcılığı ve alt ajan akış gruplaması", () => {
  const { sandbox, events } = makeDomSandbox();
  vm.runInNewContext(read("spectrum/antigravity-flow.js"), sandbox);
  const factory = sandbox.window.GitmappAntigravityFlow;

  const now = 1_765_100_000_000;
  assert.equal(factory.formatRelativeTime(now - 10_000, now), "az önce");
  assert.equal(factory.formatRelativeTime(now - 5 * 60_000, now), "5 dk önce");
  assert.equal(factory.formatRelativeTime(now - 7 * 3600_000, now), "7 sa önce");
  assert.equal(factory.formatRelativeTime(now - 2 * 86400_000, now), "2 gün önce");

  assert.equal(factory.formatCompactAge(now - 20_000, now), "şimdi");
  assert.equal(factory.formatCompactAge(now - 5 * 60_000, now), "5dk");
  assert.equal(factory.formatCompactAge(now - 7 * 3600_000, now), "7sa");
  assert.equal(factory.formatCompactAge(now - 3 * 86400_000, now), "3g");

  // Feedback persistence & toggle behavior
  factory.setMessageFeedback("m1", "up");
  assert.equal(factory.readMessageFeedback().m1, "up");
  factory.setMessageFeedback("m1", "down");
  assert.equal(factory.readMessageFeedback().m1, "down");
  factory.setMessageFeedback("m1", "down");
  assert.equal(factory.readMessageFeedback().m1, undefined);

  // Saved/bookmarked message persistence & custom event
  const saved1 = factory.toggleSavedMessage({ key: "m2", role: "assistant", text: "Önemli çözüm", scope: "scope-1", at: now });
  assert.equal(saved1.saved, true);
  assert.equal(factory.readSavedMessages().length, 1);
  assert.ok(events.some((e) => e.type === "gm:saved-msgs-changed"));
  const saved2 = factory.toggleSavedMessage({ key: "m2" });
  assert.equal(saved2.saved, false);
  assert.equal(factory.readSavedMessages().length, 0);

  // Timeline grouping with subagent + wait + milestone
  const groups = factory.groupActivityTimeline([
    { id: "1", kind: "tool", tool: "read", status: "completed", text: "index.html okundu", startedAt: 1000, at: 31000, durationMs: 30000 },
    { id: "2", kind: "subagent", tool: "subagent", status: "completed", text: "Live Crash Diagnostics başlatıldı", startedAt: 31000, at: 35000 },
    { id: "3", kind: "commentary", status: "completed", text: "Düzeltme uygulandı.", at: 36000 },
    { id: "4", kind: "tool", tool: "checks", phase: "ci", status: "running", text: "PR #283 CI kontrolleri izleniyor", startedAt: 36000 }
  ], { running: true, now: 86000 });

  assert.deepEqual(Array.from(groups, (g) => g.type), ["work", "subagent", "milestone", "wait"]);
  assert.equal(groups[3].durationMs, 50000);
});

test("v6.82.0 VM bileşen testi: MessageMetaBar, ScrollToBottomGuide, ChangedFilesCard ve çok görevli RunningTaskDock", () => {
  const { sandbox } = makeDomSandbox();
  vm.runInNewContext(read("spectrum/antigravity-flow.js"), sandbox);
  const { fakeReact, fakeHtml, flatten } = makeRenderStub();
  const mod = sandbox.window.GitmappAntigravityFlow({
    React: fakeReact,
    html: fakeHtml,
    Icon: ({ n }) => `[icon:${n}]`
  });

  const ts = Date.now() - 5 * 60_000;
  const userBar = flatten(mod.MessageMetaBar({
    role: "user",
    msgKey: "u1",
    text: "Uygulama canlıda açılmıyor",
    timestamp: ts,
    onRevert: () => {}
  }));
  assert.match(userBar, /ag-msg-meta is-user/);
  assert.match(userBar, /5 dk önce/);
  assert.match(userBar, /Mesajı kopyala/);
  assert.match(userBar, /İstemi düzenle veya yeniden gönder/);
  assert.match(userBar, /Mesajı sakla/);

  const assistantBar = flatten(mod.MessageMetaBar({
    role: "assistant",
    msgKey: "a1",
    text: "Sorun giderildi.",
    timestamp: ts,
    model: "Gemini 2.5 Pro",
    durationMs: 30000,
    credits: 3
  }));
  assert.match(assistantBar, /ag-msg-meta is-assistant/);
  assert.match(assistantBar, /Yanıtı kopyala/);
  assert.match(assistantBar, /Yanıtı beğen/);
  assert.match(assistantBar, /Yanıtı beğenme/);
  assert.match(assistantBar, /Yanıtı sakla/);
  assert.match(assistantBar, /30 sn/);
  assert.match(assistantBar, /Gemini 2\.5 Pro/);
  assert.match(assistantBar, /3 kr/);

  const hiddenGuide = mod.ScrollToBottomGuide({ visible: false, streaming: true, onClick: () => {} });
  assert.equal(hiddenGuide, null);
  const liveGuide = flatten(mod.ScrollToBottomGuide({ visible: true, streaming: true, onClick: () => {} }));
  assert.match(liveGuide, /ag-scroll-guide is-streaming/);
  assert.match(liveGuide, /ag-scroll-live-dot/);
  assert.match(liveGuide, /Canlı akışı izle/);

  const diffCard = flatten(mod.ChangedFilesCard({
    filesCount: 5,
    additions: 8,
    deletions: 105,
    onReview: () => {},
    onPreview: () => {}
  }));
  assert.match(diffCard, /ag-diff-card/);
  assert.match(diffCard, /5 dosya değişti/);
  assert.match(diffCard, /\+8/);
  assert.match(diffCard, /-105/);
  assert.match(diffCard, /İncele/);

  const dots = flatten(mod.AntigravityDots({ running: true, size: "sm", label: "Çalışıyor" }));
  assert.match(dots, /ag-dots-grid ag-dots-sm is-running/);
  assert.match(dots, /aria-label=Çalışıyor/);

  const dock = flatten(mod.RunningTaskDock({
    tasks: [
      { id: "t1", label: "Canlı Tanılama", tool: "subagent" },
      { id: "t2", command: "node --test server/*.test.mjs", tool: "run_script" }
    ],
    elapsedSec: 50,
    onStop: () => {}
  }));
  assert.match(dock, /2 görev çalışıyor/);
  assert.match(dock, /Canlı Tanılama/);
  assert.match(dock, />_/);
  assert.match(dock, /ag-stop-ring/);
});

test("v6.82.0 index.html ve spectrum/antigravity-flow.css tam entegredir", () => {
  const html = read("index.html");
  const css = read("spectrum/antigravity-flow.css");

  assert.match(html, /const VERSION="6\.8[2-9]\.\d+";/);
  assert.match(html, /\{v:"6\.82\.0",date:"2026-12-07"/);
  assert.match(html, /ICON_SVG\.thumbsUp=/);
  assert.match(html, /ICON_SVG\.thumbsDown=/);
  assert.match(html, /ICON_SVG\.filter=/);
  assert.match(html, /ICON_SVG\.folderPlus=/);
  assert.match(html, /<\$\{MessageMetaBar\}/);
  assert.match(html, /<\$\{ScrollToBottomGuide\}/);
  assert.match(html, /<\$\{ChangedFilesCard\}/);
  assert.match(html, /class="ag-sb-sec-bar"/);
  assert.match(html, /class="ag-sb-filter-bar"/);
  assert.match(html, /class="ag-sb-age"/);
  assert.match(html, /<\$\{AntigravityDots\}/);

  assert.match(css, /\.ag-dots-grid/);
  assert.match(css, /\.ag-msg-meta\.is-user/);
  assert.match(css, /\.ag-msg-meta\.is-assistant/);
  assert.match(css, /\.ag-scroll-guide-wrap/);
  assert.match(css, /\.ag-diff-card/);
  assert.match(css, /\.ag-sb-sec-bar/);
  assert.match(css, /\.ag-sb-age/);
  assert.match(css, /:root\[data-spectrum="light"\]/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
});

test("v6.82.0 katman, yerleşim ve taşma düzeltmeleri regresyon koruması (Sunucu sekmeleri, Yan Panel, Tasarım Sahnesi, Öğe Düzenleyici)", () => {
  const html = read("index.html");
  const swCss = read("spectrum/server-workspace.css");
  const rwCss = read("spectrum/right-web-panel.css");
  const dcCss = read("spectrum/design-canvas.css");
  const dcJs = read("spectrum/design-canvas.js");
  const etJs = read("spectrum/element-tools.js");
  const wsCss = read("spectrum/workspace.css");
  const envJs = read("spectrum/envato-showcase.js");

  // 1) ServerWorkspace tabs never crush/overlap inside narrow RightWebPanel
  assert.match(swCss, /\.gm-sw-tabs > button\s*\{[^}]*flex:\s*0 0 auto;[^}]*flex-shrink:\s*0;/s);

  // 2) RightWebPanel overlay does not blur/dim workspace on tablet/desktop and hides floating .orb
  assert.match(rwCss, /\.ag-right-backdrop\s*\{[^}]*background:transparent;[^}]*backdrop-filter:none;/s);
  assert.match(rwCss, /body:has\(\.ag-right-open\) \.orb/);
  assert.match(rwCss, /body:has\(\.gm-dc-root\) \.orb/);

  // 3) DesignCanvas flow HUD above viewport (zero artboard collision), Stil DNA toggle, pin edge-flip, non-clipping dock CTA
  assert.match(dcCss, /\.gm-dc-canvas-col\s*\{/);
  assert.match(dcCss, /\.gm-dc-hud-top\s*\{[^}]*position:relative;[^}]*flex:none;/s);
  assert.match(dcCss, /\.gm-dc-pin-pop\.flip-left/);
  assert.match(dcCss, /\.gm-dc-dock-tools\s*\{/);
  assert.match(dcCss, /\.gm-dc-dock-cta\s*\{[^}]*flex-shrink:0/s);
  assert.match(dcJs, /const \[dnaOpen, setDnaOpen\] = useState\(!embedded\)/);
  assert.match(dcJs, /flip-left/);
  assert.match(dcJs, /gm-dc-dock-cta/);

  // 4) ElementToolsPanel yields to docked Özellikler inspector and clamps against offsetParent/rightLimit
  assert.match(html, /\$\{elementTools\.selection&&!inspector&&html`<\$\{ElementToolsPanel\}/);
  assert.match(etJs, /const rightObstruction = document\.querySelector\("#scene-inspector:not\(\[hidden\]\), \.ag-right-panel\.open"\)/);
  assert.match(etJs, /clampedX - hostRect\.left/);

  // 5) Studio tabs overflow fade, unclipped request-mode-select, and zero literal &amp; in htm templates
  assert.match(wsCss, /\.studio-request-modes \.request-mode-select/);
  assert.doesNotMatch(html, /Mobil Uygulamalar &amp; Şablon Vitrini/);
  assert.doesNotMatch(envJs, /Cep Telefonu Uygulamaları &amp; Tasarım Kitleri/);
});

