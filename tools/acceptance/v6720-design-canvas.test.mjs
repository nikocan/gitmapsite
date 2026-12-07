import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(p, "utf8");

test("v6.72.0 Beyaz Tasarım Sahnesi: index.html, CSS/JS bağlantıları, rota, sol menü ve DesignScene çift yönlü bütünleşmesi", () => {
  const html = read("index.html");
  const css = read("spectrum/design-canvas.css");
  const js = read("spectrum/design-canvas.js");

  assert.match(html, /const VERSION="6\.(?:7[2-9]|[89]\d)\.\d+";/);
  assert.match(html, /href="spectrum\/design-canvas\.css\?v=6\.(?:7[2-9]|[89]\d)\.\d+"/);
  assert.match(html, /src="spectrum\/design-canvas\.js\?v=6\.(?:7[2-9]|[89]\d)\.\d+"/);
  assert.match(html, /const \{DesignCanvas\}=window\.GitmappDesignCanvas\(\{/);

  // Sol menü ve bağımsız rota
  assert.match(html, /"tasarim-sahnesi":\["studioDesign","#2563eb,#7c3aed"\]/);
  assert.match(html, /"tasarim-sahnesi":"Tasarım Sahnesi"/);
  assert.match(html, /view==="tasarim-sahnesi"/);

  // Mevcut DesignScene ve Studio ile çift yönlü bütünleşme
  assert.match(html, /function DesignScene\(\{[^}]*onOpenBoard/);
  assert.match(html, /Fikir Tahtası/);
  assert.match(html, /\[designBoard,setDesignBoard\]=useState\(false\)/);
  assert.match(html, /onOpenBoard=\$\{\(\)=>setDesignBoard\(true\)\}/);

  // Gemini tema uyumlu tuval, erişilebilirlik ve hareket azaltma
  assert.match(css, /--dc-canvas-bg:var\(--spectrum-bg/);
  assert.match(css, /\.gm-dc-guide/);
  assert.match(css, /\.gm-dc-webdrawer/);
  assert.match(css, /\.gm-dc-pin/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /pointer:\s*coarse/);

  // İnteraktif özellikler: pano, yapıştırma, çizim, pin notu, canlı kesit ve çerçevesiz üretim
  assert.match(js, /window\.GitmappDesignCanvas\s*=\s*function/);
  assert.match(js, /clip-mode/);
  assert.match(js, /Tasarıma Uygula/);
  assert.match(js, /\/api\/ai\/generate/);
  assert.match(js, /designCanvas:/);
  assert.match(js, /role:\s*"board"/);
  assert.match(js, /Öğe Düzenle/);
  assert.match(js, /onPromoteToStudio/);
});

test("v6.72.0 sunucu multimodal görsel limiti 6 ve designCanvas yapılandırılmış ipucu filtresi aktiftir", () => {
  const srv = read("server/server.mjs");
  assert.match(srv, /board:\s*\(n\)\s*=>.*Beyaz Tasarım Sahnesi/);
  assert.match(srv, /\.slice\(0,\s*6\)/);
  assert.match(srv, /function designCanvasRule\(raw\)/);
  assert.match(srv, /designCanvasRule\(body\.designCanvas\)/);
});

test("v6.72.0 DesignCanvas VM duman testi: bileşen hatasız yüklenir ve temel arayüzü üretir", () => {
  const js = read("spectrum/design-canvas.js");
  const noop = () => {};
  const ReactStub = {
    useState: (init) => [typeof init === "function" ? init() : init, noop],
    useEffect: noop,
    useRef: (v) => ({ current: v }),
    useMemo: (fn) => fn(),
    useCallback: (fn) => fn,
  };
  const htmlTag = (strings, ...vals) => ({ strings, vals });
  const sandbox = {
    window: {
      addEventListener: noop,
      removeEventListener: noop,
      devicePixelRatio: 1,
      matchMedia: () => ({ matches: false }),
    },
    document: { createElement: () => ({ getContext: () => null }) },
    localStorage: { getItem: () => null, setItem: noop },
    URL,
    FileReader: function () {},
    Image: function () {},
    setTimeout,
    clearTimeout,
    console,
  };
  vm.runInNewContext(js, sandbox);
  assert.equal(typeof sandbox.window.GitmappDesignCanvas, "function");
  const mod = sandbox.window.GitmappDesignCanvas({
    React: ReactStub,
    html: htmlTag,
    Icon: ({ n }) => ({ icon: n }),
    api: async () => ({}),
    LS: { get: (_k, d) => d, set: noop },
    toast: noop,
    openAuth: noop,
  });
  assert.equal(typeof mod.DesignCanvas, "function");
  const rendered = mod.DesignCanvas({
    auth: { user: { id: "u1", name: "Test" } },
    embedded: false,
  });
  assert.ok(rendered && Array.isArray(rendered.strings));
  const joined = rendered.strings.join(" ") + " " + rendered.vals.filter((v) => typeof v === "string").join(" ");
  assert.match(joined, /gm-dc-root/);
  assert.match(joined, /gm-dc-viewport/);
  assert.match(joined, /gm-dc-dock/);
  assert.match(joined, /gm-dc-webdrawer/);
});
