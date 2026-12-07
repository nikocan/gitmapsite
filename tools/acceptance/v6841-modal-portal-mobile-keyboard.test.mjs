import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(p, "utf8");

test("v6.84.1 Vitrin önizleme penceresi portalı ve mobil klavye istem yerleşimi", () => {
  const html = read("index.html");
  const evJs = read("spectrum/envato-showcase.js");
  const evCss = read("spectrum/envato-showcase.css");
  const ambCss = read("catalog/ambient-motion.css");
  const tgJs = read("spectrum/touch-gestures.js");
  const mwCss = read("spectrum/mobile-workspace.css");
  const dnaCss = read("spectrum/antigravity-dna.css");
  const mpCss = read("spectrum/magic-prompt.css");

  // Sürüm, değişiklik günlüğü ve önbellek sorguları
  assert.match(html, /const VERSION="6\.84\.1";/);
  assert.match(html, /\{v:"6\.84\.1",date:"2026-12-07"/);
  assert.match(html, /href="spectrum\/envato-showcase\.css\?v=6\.84\.1"/);
  assert.match(html, /src="spectrum\/envato-showcase\.js\?v=6\.84\.1"/);
  assert.match(html, /href="spectrum\/mobile-workspace\.css\?v=6\.84\.1"/);
  assert.match(html, /href="spectrum\/antigravity-dna\.css\?v=6\.84\.1"/);

  // 1. Mobil vitrin önizleme penceresi: üstte yapışma/kesilmeyi bitiren createPortal + z-index + backwards
  assert.match(html, /window\.GitmappEnvatoShowcase\(\{React,ReactDOM,/);
  assert.match(evJs, /createPortal\(modalNode,\s*document\.body\)/);
  assert.match(evJs, /docEl\.dataset\.evModal\s*=\s*"open"/);
  assert.match(evCss, /\.gm-ev-overlay\s*\{[\s\S]*position:\s*fixed;[\s\S]*z-index:\s*220;[\s\S]*height:\s*var\(--app-h,100dvh\);[\s\S]*align-items:\s*center;/);
  assert.match(evCss, /\.gm-ev-mbar\s*\{[\s\S]*flex:\s*none;/);
  assert.match(evCss, /\.gm-ev-mbody\s*\{[\s\S]*flex:\s*1 1 auto;[\s\S]*min-height:\s*0;[\s\S]*overflow-y:\s*auto;/);
  assert.match(ambCss, /\.work-shell \.studio-start,\.work-shell\.chat-workspace \.cp-hello\{animation:gm-open \.2s var\(--gm-ease\) backwards\}/);
  assert.match(tgJs, /\.gm-ev-overlay/);

  // 2. Mobil/tablet klavye açıkken kabuk visualViewport (--vvt, --vvh) ile hizalanır; yazışmalar görünür, istem altta esnek kalır
  assert.match(html, /root\.style\.setProperty\("--vvt",\s*\(kb\?top:0\)\+"px"\)/);
  assert.match(html, /root\.style\.setProperty\("--kb-inset",\s*\(kb\?inset:0\)\+"px"\)/);
  assert.match(html, /vv\.addEventListener\("scroll",\s*schedule\)/);
  assert.match(html, /function fitPromptHeight\(el\)/);
  assert.match(html, /fitPromptHeight\(field\.current\)/);
  assert.match(html, /fitPromptHeight\(taRef\.current\)/);

  assert.match(mwCss, /html\.kb-open \.app\.work-shell\{[\s\S]*position:fixed;[\s\S]*top:var\(--vvt,0px\);[\s\S]*height:var\(--vvh,100dvh\);/);
  assert.match(mwCss, /html\.kb-open \.app\.work-shell :is\(\.ws-msgs,\.cp-msgs\):not\(\[hidden\]\)\{[\s\S]*flex:1 1 0%;[\s\S]*min-height:96px;/);
  assert.match(mwCss, /html\.kb-open \.app\.work-shell :is\(\.ws-in,\.cp-in\)\{[\s\S]*flex:0 0 auto;[\s\S]*margin-top:auto;/);
  assert.match(mwCss, /html\.kb-open \.app\.work-shell :is\(form\.gbox\.prompt-shell textarea\.gta,\.cp \.cp-box\.prompt-editor textarea,\.home-reference-composer textarea\)\{[\s\S]*max-height:clamp\(68px,calc\(var\(--vvh,460px\) \* \.26\),132px\)!important;[\s\S]*font-size:16px!important;/);
  assert.doesNotMatch(mwCss, /height:44px!important;\s*\n\s*min-height:44px!important;max-height:44px!important;/);

  // iOS Safari otomatik yakınlaştırma koruması (16px) ve JS auto-grow izni (height:auto !important olmamalı)
  assert.match(dnaCss, /@media\(max-width:820px\),\(pointer:coarse\)[\s\S]*font-size:16px!important;/);
  assert.doesNotMatch(dnaCss, /min-height:28px!important;\s*\n\s*height:auto!important;/);

  // Yüzen Sihirli Prompt klavye açıkken klavyenin hemen üstünde kalır
  assert.match(mpCss, /html\.kb-open \.gm-mp-shell:not\(\[data-dragging="true"\]\)\s*\{[\s\S]*bottom:calc\(var\(--kb-inset,0px\) \+ 8px\)!important;/);
});

test("v6.84.1 GitmappEnvatoShowcase VM testi: aktif kart önizleme modalını ReactDOM.createPortal ile document.body üzerine taşır", () => {
  const noop = () => {};
  const fakeBody = { tagName: "BODY" };
  const portals = [];
  const sampleTemplate = {
    id: "ecom-sneaker-drop",
    sector: "eticaret",
    sectorLabel: "E-Ticaret & Moda",
    title: "KicksDrop Store",
    subtitle: "Sınırlı seri ayakkabı vitrini ve çekiliş takvimi",
    metric: "02:14 Kaldı",
    isDark: true,
    palette: { bg: "#0c0d10", surface: "#16181f", primary: "#ef4444", accent: "#f97316", ink: "#f8fafc" },
    skills: ["Drop Sayacı", "360 Galeri", "Favoriler"],
    screens: ["Vitrindekiler", "Takvim", "Sepet"],
    prompt: "KicksDrop Store mobil uygulaması"
  };

  const sb = {
    window: {
      GM_PREMIUM_MOBILE_50: { SECTORS: [{ id: "all", label: "Tümü" }], TEMPLATES: [sampleTemplate] },
      addEventListener: noop,
      removeEventListener: noop
    },
    document: { body: fakeBody, documentElement: { dataset: {} } },
    addEventListener: noop,
    removeEventListener: noop,
    console
  };

  vm.runInNewContext(read("spectrum/envato-showcase.js"), sb);

  // active state'ini 4. useState çağrısında doğrudan sampleTemplate olarak başlat
  let stateIdx = 0;
  const ReactStub = {
    useState: (init) => {
      stateIdx++;
      if (stateIdx === 4) return [sampleTemplate, noop];
      return [typeof init === "function" ? init() : init, noop];
    },
    useEffect: (fn) => {
      const cleanup = fn();
      assert.equal(sb.document.documentElement.dataset.evModal, "open");
      if (cleanup) cleanup();
      assert.equal(sb.document.documentElement.dataset.evModal, undefined);
    },
    useMemo: (fn) => fn()
  };

  const ReactDOMStub = {
    createPortal: (node, container) => {
      portals.push({ node, container });
      return { __portal: true, container, node };
    }
  };

  const htmlTag = (strings, ...vals) => ({ strings, vals });
  const mod = sb.window.GitmappEnvatoShowcase({
    React: ReactStub,
    ReactDOM: ReactDOMStub,
    html: htmlTag,
    Icon: ({ n }) => ({ icon: n }),
    LS: { get: (_, d) => d, set: noop },
    copyText: noop,
    toast: noop
  });

  mod.MobileAppShowcase({ onLaunchPrompt: noop, onFillPrompt: noop });
  assert.equal(portals.length, 1, "Aktif vitrin modalı tam 1 kez createPortal ile render edilmeli");
  assert.equal(portals[0].container, fakeBody, "Portal hedefi document.body olmalı");
});

test("v6.84.1 fitPromptHeight VM testi: klavye kapalıyken 160px, klavye açıkken görünür alana orantılı esnek yükseklik", () => {
  const html = read("index.html");
  const m = html.match(/function fitPromptHeight\(el\)\{[\s\S]*?\n\}/);
  assert.ok(m, "fitPromptHeight fonksiyonu index.html içinde bulunmalı");

  const makeCtx = (kbOpen, vvh) => {
    const sb = {
      window: { innerHeight: 844, visualViewport: { height: vvh } },
      document: { documentElement: { classList: { contains: (c) => c === "kb-open" && kbOpen } } }
    };
    vm.runInNewContext(m[0], sb);
    return sb.fitPromptHeight;
  };

  // Klavye kapalı: 120px metin tam büyür ve taşma kaydırması kapalı kalır
  const fitNormal = makeCtx(false, 844);
  const ta1 = { scrollHeight: 120, style: {} };
  fitNormal(ta1);
  assert.equal(ta1.style.height, "120px");
  assert.equal(ta1.style.overflowY, "hidden");

  // Klavye açık (görünür alan 400px -> maxH = Math.round(400 * 0.26) = 104px): 180px metin 104px'te sınırlanır ve iç kaydırma açılır
  const fitKb = makeCtx(true, 400);
  const ta2 = { scrollHeight: 180, style: {} };
  fitKb(ta2);
  assert.equal(ta2.style.height, "104px");
  assert.equal(ta2.style.overflowY, "auto");

  // Çok dar yatay klavye (260px -> min 68px tabanı korunur)
  const fitShort = makeCtx(true, 240);
  const ta3 = { scrollHeight: 120, style: {} };
  fitShort(ta3);
  assert.equal(ta3.style.height, "68px");
  assert.equal(ta3.style.overflowY, "auto");
});
