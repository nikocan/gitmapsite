import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(p, "utf8");

test("v6.74.0 Kod ve Sunucu çalışma alanı modülleri tarayıcı ortamında hatasız yüklenir ve bileşen döndürür", () => {
  const ReactMock = {
    useState: (v) => [typeof v === "function" ? v() : v, () => {}],
    useEffect: () => {},
    useMemo: (fn) => fn(),
    useRef: (v) => ({ current: v })
  };
  const htmlMock = () => null;
  const IconMock = () => null;

  for (const [file, globalName, exportKey] of [
    ["spectrum/code-workspace.js", "GitmappCodeWorkspace", "CodeWorkspace"],
    ["spectrum/server-workspace.js", "GitmappServerWorkspace", "ServerWorkspace"]
  ]) {
    const sandbox = { window: {} };
    vm.runInNewContext(read(file), sandbox);
    assert.equal(typeof sandbox.window[globalName], "function", `${globalName} tanımlı olmalı`);
    const mod = sandbox.window[globalName]({
      React: ReactMock, html: htmlMock, Icon: IconMock,
      api: async () => ({}), copyText: () => {}, toast: () => {}
    });
    assert.equal(typeof mod[exportKey], "function", `${exportKey} bileşeni dönmeli`);
  }
});

test("v6.74.0 Stüdyo üst çubuğu 5 ana bölüme sadeleşti, her bölüm kendi yerel çubuğuna sahip ve Kod/Sunucu tam entegre", () => {
  const html = read("index.html");
  const cwJs = read("spectrum/code-workspace.js");
  const cwCss = read("spectrum/code-workspace.css");
  const swJs = read("spectrum/server-workspace.js");
  const swCss = read("spectrum/server-workspace.css");
  const rwJs = read("spectrum/right-web-panel.js");

  // Sürüm ve varlık yüklemeleri
  assert.match(html, /const VERSION="6\.(?:7[4-9]|[89]\d)\.\d+"/);
  const studioStartIdx = html.indexOf("function Studio(");
  const pzDeclIdx = html.indexOf("const [pz,setPz]=useState(1)", studioStartIdx);
  const pinchUseIdx = html.indexOf('addEventListener("gm:canvas-pinch"', studioStartIdx);
  assert.ok(studioStartIdx > 0 && pzDeclIdx > studioStartIdx && pinchUseIdx > pzDeclIdx, "pz state Studio içinde gm:canvas-pinch dinleyicisinden önce tanımlanmalı");
  assert.match(html, /spectrum\/code-workspace\.css\?v=6\.(?:7[4-9]|[89]\d)\.\d+/);
  assert.match(html, /spectrum\/server-workspace\.css\?v=6\.(?:7[4-9]|[89]\d)\.\d+/);
  assert.match(html, /spectrum\/code-workspace\.js\?v=6\.(?:7[4-9]|[89]\d)\.\d+/);
  assert.match(html, /spectrum\/server-workspace\.js\?v=6\.(?:7[4-9]|[89]\d)\.\d+/);

  // 5 ana bölüm sekmesi ve Sunucu paneli
  assert.match(html, /id="studio-tab-preview"/);
  assert.match(html, /id="studio-tab-code"/);
  assert.match(html, /id="studio-tab-design"/);
  assert.match(html, /id="studio-tab-web"/);
  assert.match(html, /id="studio-tab-server"/);
  assert.match(html, /id="studio-server-output"/);
  assert.match(html, /<\$\{CodeWorkspace\}/);
  assert.match(html, /<\$\{ServerWorkspace\}/);
  assert.match(html, /ServerWorkspace=\$\{ServerWorkspace\}/);

  // Eski tek-düğmeli bare code-tools kaldırılmış olmalı (Kod alanı kendi araç çubuğunu taşır)
  assert.doesNotMatch(html, /class="studio-code-tools studio-context-bar"/);

  // Antigravity Kod alanı: Review/Diff, katlanabilir satırlar, kaynak konum göstergesi, klasör ağacı
  assert.match(cwJs, /Kaydedilmemiş/);
  assert.match(cwJs, /satır daha/);
  assert.match(cwJs, /gm-cw-origin/);
  assert.match(cwJs, /GitHub Deposu/);
  assert.match(cwJs, /Hostinger \/ Sunucu/);
  assert.match(cwCss, /\.gm-cw\.is-fullscreen/);
  assert.match(cwCss, /var\(--app-h/);
  assert.match(cwCss, /prefers-reduced-motion/);

  // Sunucu, Hostinger, Mail ve AI alanı: tam ekran, Hostinger API, SMTP testi, DNS ve AI asistanı
  assert.match(swJs, /\/api\/me\/servers/);
  assert.match(swJs, /\/api\/me\/hostinger\/overview/);
  assert.match(swJs, /\/api\/me\/mail-config/);
  assert.match(swJs, /\/api\/ai\/assist/);
  assert.match(swJs, /Sunucu Mail/);
  assert.match(swJs, /Tam Ekran/);
  assert.match(swCss, /\.gm-sw\.is-fullscreen/);
  assert.match(swCss, /var\(--app-h/);
  assert.match(swCss, /prefers-reduced-motion/);

  // Sağ Yan Panelde de Sunucu & Mail sekmesi açık
  assert.match(rwJs, /tab === "server"/);
  assert.match(rwJs, /<\$\{ServerWorkspace\}/);
});
