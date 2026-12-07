import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(p, "utf8");

test("v6.82.0 Stüdyo Akış Sahnesi (Envato yatay vitrin, sürükle-bırak ve Ajan rehberi) index.html ve CSS entegrasyonu", () => {
  const html = read("index.html");
  const sfsJs = read("spectrum/studio-flow-stage.js");
  const sfsCss = read("spectrum/studio-flow-stage.css");

  assert.match(html, /const VERSION="6\.8[2-9]\.\d+";/);
  assert.match(html, /\{v:"6\.82\.0",date:"2026-12-07"/);
  assert.match(html, /href="spectrum\/studio-flow-stage\.css\?v=6\.8[2-9]\.\d+"/);
  assert.match(html, /src="spectrum\/studio-flow-stage\.js\?v=6\.8[2-9]\.\d+"/);

  // gemini-harmony.css en sonda kalmalı
  const sfsCssPos = html.indexOf("spectrum/studio-flow-stage.css");
  const geminiCssPos = html.indexOf("spectrum/gemini-harmony.css");
  assert.ok(sfsCssPos > 0 && geminiCssPos > sfsCssPos, "studio-flow-stage.css gemini-harmony.css öncesinde yüklenmeli");

  // Hem Ana Sayfa, hem Stüdyo Başlangıç hem aktif Stüdyo akışında bağlı olmalı
  const mountMatches = html.match(/<\$\{StudioFlowStage\}/g) || [];
  assert.ok(mountMatches.length >= 3, "StudioFlowStage Ana Sayfa, Stüdyo Başlangıç ve Aktif Stüdyo akışında yer almalı");
  assert.match(html, /<\$\{FlowRefTray\}/);
  assert.match(html, /parseFlowTransfer\(e\.dataTransfer\)/);
  assert.match(html, /composePromptWithFlowRefs\(/);
  assert.match(html, /gm-flow-drop-active/);
  assert.match(html, /gm-flow-drop-banner/);

  // Yatay kaydırma, dokunmatik koruma, sürükle-bırak ve hareket azaltma kuralları
  assert.match(sfsJs, /application\/x-gm-flow-card/);
  assert.match(sfsJs, /data-no-gesture="true"/);
  assert.match(sfsJs, /draggable=\$\{!isCoarsePointer\}|draggable="true"/);
  assert.match(sfsJs, /gm-sfs-visual-bar/);
  assert.match(sfsJs, /gm-sfs-agent-drawer/);
  assert.match(sfsJs, /gm-sfs-touch-ghost/);
  assert.match(sfsCss, /\.gm-sfs-track[\s\S]*scroll-snap-type:\s*x/);
  assert.match(sfsCss, /\.gm-sfs-phone/);
  assert.match(sfsCss, /\.gm-sfs-browser/);
  assert.match(sfsCss, /\.gm-sfs-game-hud/);
  assert.match(sfsCss, /\.gm-sfs-dash/);
  assert.match(sfsCss, /\.gm-sfs-v-frame/);
  assert.match(sfsCss, /prefers-reduced-motion:\s*reduce/);
});

test("v6.82.0 GitmappStudioFlowStage VM testi: niyet analizi, 5 kategori sıralama, görsel tarifi, sürükle-bırak ve Ajan rehberi", () => {
  const noop = () => {};
  const sb = {
    window: { addEventListener: noop, removeEventListener: noop, dispatchEvent: noop },
    document: { documentElement: { classList: { add: noop, remove: noop } }, querySelectorAll: () => [] },
    CustomEvent: function (t, o) { this.type = t; this.detail = o?.detail; },
    console
  };
  vm.runInNewContext(read("catalog/premium-mobile-50.js"), sb);
  vm.runInNewContext(read("spectrum/studio-flow-stage.js"), sb);

  const SFS = sb.window.GitmappStudioFlowStage;
  assert.equal(typeof SFS, "function");

  const sampleTemplates = [
    { id: "mimari", name: "Mihenk Mimarlık", sector: "Mimarlık & İç Mekân", desc: "Mimari portföy ve teklif sitesi", feat: ["Portföy", "Teklif"], pr: "#273b35", ac: "#ad8e61", type: "site", kind: "site", emoji: "🏡", premium: true },
    { id: "crm", name: "Nova CRM", sector: "İş & Satış", desc: "Kanban satış hunisi ve müşteri kartları", feat: ["Kanban", "Müşteri kartları"], pr: "#5b5bf7", ac: "#22d3ee", type: "panel", kind: "app", emoji: "🎯" }
  ];

  const catalog = SFS.buildFlowCatalog({
    mobileTemplates: sb.window.GM_PREMIUM_MOBILE_50.TEMPLATES,
    templateLib: sampleTemplates
  });

  // 5 ana kategorinin tamamı katalogda olmalı
  for (const cat of ["app", "site", "game", "template", "visual"]) {
    assert.ok(catalog.some((c) => c.category === cat), `${cat} kategorisi katalogda olmalı`);
  }

  // Niyet tespiti ve sıralama
  const visCtx = SFS.analyzeFlowContext("Kahve paketi için stüdyo ürün görseli oluştur", "app", false);
  assert.equal(visCtx.detectedCategory, "visual");
  assert.equal(visCtx.explicitIntent, true);

  const gameRanked = SFS.rankFlowItems(catalog, { category: "all", promptText: "Uzayda geçen hızlı bir yarış oyunu yap", kind: "game" });
  assert.equal(gameRanked.items[0].category, "game");

  const siteRanked = SFS.rankFlowItems(catalog, { category: "all", promptText: "Mimarlık ofisi için portföy web sitesi", kind: "site" });
  assert.equal(siteRanked.items[0].category, "site");

  // Sürükle-bırak payload & prompt birleştirme
  const visCard = catalog.find((c) => c.category === "visual");
  const visPayload = SFS.buildFlowCardPayload(visCard, { visualDesc: "Mat siyah kahve paketi, sıcak sabah ışığı" });
  assert.match(visPayload.prompt, /Mat siyah kahve paketi/);
  assert.equal(visPayload.visualDesc, "Mat siyah kahve paketi, sıcak sabah ışığı");

  const composed = SFS.composePromptWithFlowRefs("Kahve markam için hero bölümü ekle", [visPayload]);
  assert.match(composed, /Kahve markam için hero bölümü ekle/);
  assert.match(composed, /Görsel Referansı/);
  assert.match(composed, /Mat siyah kahve paketi/);

  // parseFlowTransfer doğrulama
  const parsed = SFS.parseFlowTransfer({ getData: (mime) => (mime === SFS.FLOW_MIME ? JSON.stringify(visPayload) : "") });
  assert.equal(parsed.id, visPayload.id);
  assert.equal(SFS.parseFlowTransfer({ getData: () => "{bozuk" }), null);

  // Ajan anlatımı ve kart rehberi (her 5 kategori için)
  for (const cat of ["app", "site", "game", "template", "visual"]) {
    const card = catalog.find((c) => c.category === cat);
    const guide = SFS.buildCardAgentGuide(card, { promptText: "Örnek proje", visualDesc: "Sıcak ışık", projectTitle: "Test Proje", hasProject: true });
    assert.ok(guide.whatItIs.length > 20, `${cat} açıklaması anlamlı olmalı`);
    assert.ok(guide.howItFits.length > 20, `${cat} uyarlama önerisi anlamlı olmalı`);
    assert.equal(guide.suggestions.length, 3, `${cat} için 3 ajan önerisi sunulmalı`);
    const hoverText = SFS.buildAgentNarration({ context: visCtx, category: "all", count: 10, busy: false, hasProject: false, hoveredCard: card });
    assert.match(hoverText, new RegExp(card.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }

  // React/htm VM render duman testi
  const ReactStub = {
    useState: (init) => [typeof init === "function" ? init() : init, noop],
    useEffect: noop,
    useRef: (v) => ({ current: v }),
    useMemo: (fn) => fn(),
    useCallback: (fn) => fn
  };
  const htmlTag = (strings, ...vals) => ({ strings, vals });
  const flatten = (node) => {
    if (!node) return "";
    if (typeof node === "string" || typeof node === "number") return String(node);
    if (Array.isArray(node)) return node.map(flatten).join(" ");
    if (node.strings) return node.strings.join(" ") + " " + (node.vals || []).map(flatten).join(" ");
    return "";
  };

  const mod = SFS({ React: ReactStub, html: htmlTag, Icon: ({ n }) => ({ icon: n }), toast: noop, track: noop });
  const renderedVisual = flatten(mod.StudioFlowStage({
    variant: "inline",
    defaultExpanded: true,
    promptText: "Kahve dükkanı için sinematik ürün görseli çiz",
    kind: "site",
    templateLib: sampleTemplates
  }));
  assert.match(renderedVisual, /Stüdyo Akış Vitrini/);
  assert.match(renderedVisual, /gm-sfs-track/);
  assert.match(renderedVisual, /gm-sfs-visual-bar/);
  assert.match(renderedVisual, /İsteme Sürükle/);
  assert.match(renderedVisual, /Fikir Al/);

  const renderedTray = flatten(mod.FlowRefTray({ refs: [visPayload], onRemove: noop, onClear: noop }));
  assert.match(renderedTray, /gm-sfs-ref-tray/);
  assert.match(renderedTray, /Mat siyah kahve paketi/);
});
