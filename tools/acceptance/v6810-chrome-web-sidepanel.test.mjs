import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(p, "utf8");

test("v6.81.0 Chrome tarzı Web gezintisi, kullanıcı kontrollü Sık Kullanılanlar ve animasyonlu yönlü Yan Panel ikonu", () => {
  const html = read("index.html");
  const dcJs = read("spectrum/design-canvas.js");
  const dcCss = read("spectrum/design-canvas.css");
  const rwJs = read("spectrum/right-web-panel.js");
  const rwCss = read("spectrum/right-web-panel.css");

  assert.match(html, /const VERSION="6\.(8[1-9]|9\d)\.\d+";/);
  assert.match(html, /\{v:"6\.81\.0",date:"2026-12-07"/);
  assert.match(html, /href="spectrum\/design-canvas\.css\?v=6\.81\.0"/);
  assert.match(html, /src="spectrum\/design-canvas\.js\?v=6\.81\.0"/);
  assert.match(html, /href="spectrum\/right-web-panel\.css\?v=6\.(8[1-9]|9\d)\.\d+"/);
  assert.match(html, /src="spectrum\/right-web-panel\.js\?v=6\.(8[1-9]|9\d)\.\d+"/);

  // Özel animasyonlu açılan yönlü Yan Panel ikonu (index.html + right-web-panel.css)
  assert.match(html, /class="ag-right-trigger"[\s\S]*?<svg class="gm-sp-ico"/);
  assert.match(html, /class="gm-sp-frame"/);
  assert.match(html, /class="gm-sp-pane"/);
  assert.match(html, /class="gm-sp-div"/);
  assert.match(html, /class="gm-sp-dir"/);
  assert.match(rwCss, /\.gm-sp-ico\s*\{/);
  assert.match(rwCss, /@keyframes gm-sp-glide-in/);
  assert.match(rwCss, /@keyframes gm-sp-glide-out/);
  assert.match(rwCss, /@keyframes gm-sp-pane-breathe/);
  assert.match(rwCss, /\.ag-right-trigger\[aria-expanded="true"\] \.gm-sp-ico \.gm-sp-dir/);
  assert.match(rwCss, /prefers-reduced-motion:reduce[\s\S]*gm-sp-dir/);

  // DesignCanvas Web Alanı: Chrome tarzı gezinti (Geri, İleri, Yenile/Durdur, pill omnibox, yıldız, cihaz geçişi)
  assert.match(dcJs, /gm-dc-chrome-nav/);
  assert.match(dcJs, /gm-dc-omnibox/);
  assert.match(dcJs, /gm-dc-star-btn/);
  assert.match(dcJs, /gm-dc-go-btn/);
  assert.match(dcJs, /navigateWebHistory\(-1\)/);
  assert.match(dcJs, /navigateWebHistory\(1\)/);
  assert.match(dcJs, /reloadOrStopWeb/);
  assert.match(dcJs, /gm_web_bookmarks_v1/);
  assert.match(dcJs, /gm:web-bookmarks-changed/);
  assert.match(dcJs, /gm-dc-bmbar/);
  assert.match(dcJs, /gm-dc-bmpop/);
  assert.match(dcJs, /Önerilen siteler · istersen ekle/);
  assert.doesNotMatch(dcJs, /const QUICK_WEB\s*=/);
  assert.match(dcCss, /\.gm-dc-chrome-nav/);
  assert.match(dcCss, /\.gm-dc-omnibox/);
  assert.match(dcCss, /\.gm-dc-bmbar/);
  assert.match(dcCss, /\.gm-dc-chrome-progress/);

  // RightWebPanel Web Alanı: aynı Chrome gezintisi + ortak Sık Kullanılanlar
  assert.match(rwJs, /ag-chrome-nav/);
  assert.match(rwJs, /ag-chrome-omnibox/);
  assert.match(rwJs, /ag-chrome-star/);
  assert.match(rwJs, /reloadOrStop/);
  assert.match(rwJs, /gm_web_bookmarks_v1/);
  assert.match(rwJs, /gm:web-bookmarks-changed/);
  assert.match(rwJs, /ag-bmbar/);
  assert.match(rwJs, /Önerilen siteler · istersen ekle/);
  assert.doesNotMatch(rwJs, /const BOOKMARKS\s*=/);
  assert.match(rwCss, /\.ag-chrome-head/);
  assert.match(rwCss, /\.ag-bmbar/);
  assert.match(rwCss, /\.ag-bmpop/);
});

test("v6.79.0 DesignCanvas & RightWebPanel VM duman testi: boş Sık Kullanılanlar ve Chrome gezinti hatasız üretilir", () => {
  const noop = () => {};
  const ReactStub = {
    useState: (init) => [typeof init === "function" ? init() : init, noop],
    useEffect: noop,
    useRef: (v) => ({ current: v }),
    useMemo: (fn) => fn(),
    useCallback: (fn) => fn,
  };
  const htmlTag = (strings, ...vals) => ({ strings, vals });
  const flatten = (node) => {
    if (!node) return "";
    if (typeof node === "string" || typeof node === "number") return String(node);
    if (Array.isArray(node)) return node.map(flatten).join(" ");
    if (node.strings) return node.strings.join(" ") + " " + (node.vals || []).map(flatten).join(" ");
    return "";
  };

  // 1) DesignCanvas VM duman testi
  const sb1 = {
    window: { addEventListener: noop, removeEventListener: noop, dispatchEvent: noop, devicePixelRatio: 1, matchMedia: () => ({ matches: false }) },
    document: { documentElement: { getAttribute: () => "dark" }, createElement: () => ({ getContext: () => null }) },
    localStorage: { getItem: () => null, setItem: noop },
    CustomEvent: function (t) { this.type = t; },
    URL,
    FileReader: function () {},
    Image: function () {},
    setTimeout,
    clearTimeout,
    console,
  };
  vm.runInNewContext(read("spectrum/design-canvas.js"), sb1);
  const dcMod = sb1.window.GitmappDesignCanvas({
    React: ReactStub,
    html: htmlTag,
    Icon: ({ n }) => ({ icon: n }),
    api: async () => ({}),
    LS: { get: (_k, d) => d, set: noop },
    toast: noop,
    openAuth: noop,
  });
  const dcOut = flatten(dcMod.DesignCanvas({ auth: { user: { id: "u1", name: "Test" } }, embedded: false }));
  assert.match(dcOut, /gm-dc-chrome-nav/);
  assert.match(dcOut, /gm-dc-omnibox/);
  assert.match(dcOut, /gm-dc-star-btn/);
  assert.match(dcOut, /gm-dc-bmbar/);
  assert.match(dcOut, /Sık kullanılanlar boş/);

  // 2) RightWebPanel VM duman testi (kayıtlı sık kullanılan ile)
  const stored = JSON.stringify([{ id: "bm1", label: "Benim Sitem", url: "https://example.org" }]);
  const sb2 = {
    window: { addEventListener: noop, removeEventListener: noop, dispatchEvent: noop },
    document: { querySelector: () => null },
    localStorage: { getItem: (k) => (k === "gm_web_bookmarks_v1" ? stored : null), setItem: noop },
    CustomEvent: function (t) { this.type = t; },
    URL,
    setTimeout,
    clearTimeout,
    console,
  };
  vm.runInNewContext(read("spectrum/right-web-panel.js"), sb2);
  const rwMod = sb2.window.GitmappRightWebPanel({
    React: ReactStub,
    html: htmlTag,
    Icon: ({ n }) => ({ icon: n }),
    api: async () => ({}),
    copyText: noop,
    toast: noop,
  });
  const rwOut = flatten(rwMod.RightWebPanel({ open: true, onClose: noop, auth: { user: { id: "u1" } }, myApps: [] }));
  assert.match(rwOut, /ag-chrome-nav/);
  assert.match(rwOut, /ag-chrome-omnibox/);
  assert.match(rwOut, /ag-chrome-star/);
  assert.match(rwOut, /ag-bmbar/);
  assert.match(rwOut, /Benim Sitem/);
});
