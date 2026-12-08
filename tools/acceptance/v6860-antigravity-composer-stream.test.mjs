import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(p, "utf8");

test("v6.86.0 Antigravity Sade Prompt, Çalışma/Tasarım/Sohbet Tutarlılığı ve Canlı Akıl Yürütme", () => {
  const html = read("index.html");
  const dnaCss = read("spectrum/antigravity-dna.css");
  const flowJs = read("spectrum/antigravity-flow.js");
  const flowCss = read("spectrum/antigravity-flow.css");
  const serverJs = read("server/server.mjs");
  const anthropicJs = read("server/anthropic.mjs");

  // 1. Sürüm ve değişiklik günlüğü
  assert.match(html, /const VERSION="6\.86\.0";/);
  assert.match(html, /\{v:"6\.86\.0",date:"2026-12-07"/);
  assert.match(html, /href="spectrum\/antigravity-dna\.css\?v=6\.86\.0"/);
  assert.match(html, /href="spectrum\/antigravity-flow\.css\?v=6\.86\.0"/);
  assert.match(html, /src="spectrum\/antigravity-flow\.js\?v=6\.86\.0"/);

  // 2. Prompt üstündeki 2 ağır bölüm (.ws-in içindeki sabit StudioFlowStage ve BuildStatus/workspaceFlow) kaldırıldı
  const wsInMatch = html.match(/<div class=\$\{"ws-in"\+\(editing\?" design-composer":""\)\}>([\s\S]*?)<\/div>/);
  assert.ok(wsInMatch, ".ws-in konteyneri bulunmalı");
  const wsInMarkup = wsInMatch[1];
  assert.doesNotMatch(wsInMarkup, /StudioFlowStage/, "Stüdyo Akış Vitrini prompt üstünde sabit durmamalı");
  assert.doesNotMatch(wsInMarkup, /BuildStatus/, "Çalışan görev/durum dock'u prompt üstünde yer kaplamamalı");
  assert.doesNotMatch(wsInMarkup, /workspaceFlow\(\)/, "workspaceFlow şeridi prompt üstünde yer kaplamamalı");

  // Stüdyo Akış Vitrini isteğe bağlı (+ menüden) sahne içinde açılır
  assert.match(html, /flowStageOpen&&html`<div class="gm-sfs-ondemand">/);
  assert.match(html, /Stüdyo Akış Vitrini/);

  // 3. Antigravity 2 katmanlı composer: Çalışma'da GitHub Repo + Çalışılan Proje + Dal; Sohbet'te gizli
  assert.match(html, /gm-ag-composer-shell/);
  assert.match(html, /gm-ag-ctx-strip/);
  assert.match(html, /!chatMode&&ccFoot\(\)/);
  assert.match(html, /<span class="ccw k-env">/);
  assert.match(html, /<span class="ccw k-proj">/);
  assert.match(html, /<span class="ccw k-br">/);
  assert.match(html, /gm-ag-ctx-btn/);

  // Alt ray: + · ✦ Model (ve akıl yürütme düzeyi) · 🛡 Turbo ⌄ · →
  assert.match(html, /agModeControl=/);
  assert.match(html, /gm-ag-mode-btn/);
  assert.match(html, /\["hizli","shield","Turbo"/);
  assert.match(html, /gm-ag-model-btn/);
  assert.match(html, /gm-ag-stop-inline/);

  // Sohbet alanı en temiz: RunningTaskDock .cp-in içinden kaldırıldı, akıl yürütme ve sahne içi durum eklendi
  assert.doesNotMatch(html, /<div class="cp-in">[\s\S]{0,220}RunningTaskDock/);
  assert.match(html, /liveReasoning/);
  assert.match(html, /<\$\{AntigravityReasoningBlock\}/);
  assert.match(html, /<\$\{AntigravityInlineStatus\}/);

  // 4. CSS tutarlılığı: Çalışma, Tasarım (.design-composer), Sohbet (.cp-box) ve Ana Sayfa (.gm-ag-home-bar)
  assert.match(dnaCss, /\.app\.work-shell \.ws-in form\.gbox\.prompt-shell\.gm-ag-composer-shell/);
  assert.match(dnaCss, /\.app\.work-shell \.design-composer form\.gbox\.prompt-shell > \.gin\.prompt-editor/);
  assert.match(dnaCss, /\.app\.work-shell \.cp \.cp-box\.prompt-editor/);
  assert.match(dnaCss, /\.app\.work-shell \.gm-ag-mode-btn/);
  assert.match(dnaCss, /\.app\.work-shell \.home-reference-composer-bar\.gm-ag-home-bar/);
  assert.match(flowCss, /\.ag-reason\b/);
  assert.match(flowCss, /\.ag-scene-status\b/);

  // 5. Sunucu canlı akıl yürütme akışı
  assert.match(serverJs, /export function reasoningText/);
  assert.match(serverJs, /onReasoning/);
  assert.match(serverJs, /t:\s*"reasoning"/);
  assert.match(anthropicJs, /thinking_delta/);
  assert.match(anthropicJs, /reasoning_content/);
  assert.match(flowJs, /AntigravityReasoningBlock/);
  assert.match(flowJs, /AntigravityInlineStatus/);
});

test("v6.86.0 AntigravityReasoningBlock & AntigravityInlineStatus VM testi", () => {
  const noop = () => {};
  const sb = {
    window: { addEventListener: noop, removeEventListener: noop },
    document: {},
    console
  };
  vm.runInNewContext(read("spectrum/antigravity-flow.js"), sb);

  const htmlTag = (strings, ...vals) => ({ strings, vals });
  const flatten = (node) => {
    if (node === null || node === undefined || node === false) return "";
    if (typeof node === "string" || typeof node === "number" || typeof node === "boolean") return String(node);
    if (Array.isArray(node)) return node.map(flatten).join(" ");
    if (node.strings) {
      let out = "";
      for (let i = 0; i < node.strings.length; i++) {
        out += node.strings[i];
        if (i < node.vals.length) out += flatten(node.vals[i]);
      }
      return out;
    }
    return "";
  };

  const ReactStub = {
    useState: (init) => [typeof init === "function" ? init() : init, noop],
    useEffect: noop,
    useRef: (v) => ({ current: v }),
    useMemo: (fn) => fn()
  };

  const mod = sb.window.GitmappAntigravityFlow({
    React: ReactStub,
    html: htmlTag,
    Icon: ({ n }) => `[ic:${n}]`,
    md: (t) => t
  });

  // 1. Canlı düşünürken (thinking=true) otomatik açık, canlı süre ve düşünce metni görünür
  const liveReason = flatten(mod.AntigravityReasoningBlock({
    text: "Kullanıcının promptunu analiz ediyorum.\nBileşen ağacı hazırlanıyor.",
    thinking: true,
    durationMs: 4200,
    effort: "high",
    model: "Gemini 4 Neon"
  }));
  assert.match(liveReason, /class="ag-reason" data-thinking=true data-open=true/);
  assert.match(liveReason, /Akıl yürütülüyor · 4 sn/);
  assert.match(liveReason, /Yüksek/);
  assert.match(liveReason, /Bileşen ağacı hazırlanıyor/);

  // 2. Tamamlandığında (thinking=false) temiz özet başlık ("9 sn akıl yürütüldü") ve varsayılan kapalı
  const doneReason = flatten(mod.AntigravityReasoningBlock({
    text: "Plan tamamlandı.",
    thinking: false,
    durationMs: 9100,
    effort: "xhigh",
    model: "GPT-6.2 Sol"
  }));
  assert.match(doneReason, /class="ag-reason" data-thinking=false data-open=false/);
  assert.match(doneReason, /9 sn akıl yürütüldü/);
  assert.match(doneReason, /Çok yüksek/);
  assert.doesNotMatch(doneReason, /ag-reason-body/, "Tamamlanan akıl yürütme sahneyi sade tutmak için varsayılan kapalı olmalı");

  // 3. Sahne içi canlı akış durumu (prompt üstünden kaldırılan dock'un sahnedeki sade karşılığı)
  const inlineStatus = flatten(mod.AntigravityInlineStatus({
    running: true,
    label: "Taslak oluşturuluyor",
    command: "Modele bağlanılıyor",
    elapsedSec: 6,
    model: "Gemini 4 Neon",
    bytes: 14541,
    onOpenFlow: noop,
    flowOpen: false
  }));
  assert.match(inlineStatus, /ag-scene-status/);
  assert.match(inlineStatus, /Taslak oluşturuluyor/);
  assert.match(inlineStatus, /6 sn/);
  assert.match(inlineStatus, /14[.,]2 KB/);
  assert.match(inlineStatus, /Modele bağlanılıyor/);
  assert.match(inlineStatus, /Akış/);
});
