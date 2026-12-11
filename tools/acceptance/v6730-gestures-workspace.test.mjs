import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(p, "utf8");

test("v6.72.0 GitmappGestures motoru kenar kaydırma, iki parmak sayfa geçişi, pinch ve serbest konum sınırlandırmasını doğru sınıflandırır", () => {
  const code = read("spectrum/touch-gestures.js");
  const classList = new Set();
  const sandbox = {
    window: {
      document: {
        documentElement: {
          classList: {
            add: (c) => classList.add(c),
            remove: (c) => classList.delete(c),
            toggle: (c, v) => (v ? classList.add(c) : classList.delete(c))
          }
        }
      }
    }
  };
  vm.runInNewContext(code, sandbox);
  const G = sandbox.window.GitmappGestures;
  assert.ok(G);

  // clampRect: keeps any floating panel cleanly inside the full viewport
  assert.deepEqual({ ...G.clampRect(-40, -10, 200, 100, 390, 844, 8) }, { x: 8, y: 8 });
  assert.deepEqual({ ...G.clampRect(999, 999, 200, 100, 390, 844, 8) }, { x: 182, y: 736 });
  assert.deepEqual({ ...G.clampRect(120, 300, 100, 80, 390, 844, 8) }, { x: 120, y: 300 });

  // Reference-counted global iframe drag shield
  G.setGlobalDrag(true);
  G.setGlobalDrag(true);
  assert.ok(classList.has("gm-dragging"));
  G.setGlobalDrag(false);
  assert.ok(classList.has("gm-dragging"));
  G.setGlobalDrag(false);
  assert.ok(!classList.has("gm-dragging"));

  // Edge swipes: left edge -> open-left, right edge -> open-right, vertical scroll -> cancel
  assert.equal(G.classifyEdgeSwipe(12, 300, 96, 308, 390).kind, "open-left");
  assert.equal(G.classifyEdgeSwipe(380, 300, 290, 305, 390).kind, "open-right");
  assert.equal(G.classifyEdgeSwipe(12, 300, 20, 380, 390).kind, "cancel");
  assert.equal(G.classifyEdgeSwipe(180, 300, 280, 302, 390).kind, "none");

  // Two-finger disambiguation: parallel swipe vs pinch zoom
  const swipeNext = G.classifyTwoFinger({ mx: 240, my: 400, dist: 120 }, { mx: 150, my: 406, dist: 124 });
  assert.equal(swipeNext.kind, "swipe");
  assert.equal(swipeNext.dir, 1);

  const swipePrev = G.classifyTwoFinger({ mx: 150, my: 400, dist: 120 }, { mx: 245, my: 404, dist: 118 });
  assert.equal(swipePrev.kind, "swipe");
  assert.equal(swipePrev.dir, -1);

  const pinchOut = G.classifyTwoFinger({ mx: 200, my: 400, dist: 100 }, { mx: 205, my: 402, dist: 160 });
  assert.equal(pinchOut.kind, "pinch");
  assert.ok(pinchOut.scale > 1.5);
});

test("v6.72.0 tüm taşınabilir alanlar serbest ekran yerleşimini ve iframe sürükleme korumasını kullanır", () => {
  const html = read("index.html");
  const mpJs = read("spectrum/magic-prompt.js");
  const etJs = read("spectrum/element-tools.js");
  const rwJs = read("spectrum/right-web-panel.js");
  const tbJs = read("catalog/workspace-toolbox.js");
  const css = read("spectrum/touch-gestures.css");

  // Sihirli Prompt: yalnız ince ekran kenarında (34px) kenetlenir, diğer her yerde serbest kart kalır
  assert.match(mpJs, /const snap = 34;/);
  assert.match(mpJs, /setGlobalDrag\?\.\(true\)/);

  // Öğe Düzenleyici: viewport fixed konum + başlık sürükleme + iframe koruma
  // v6.108.0: başlığın tamamı tutma alanı; panel kendi stil dosyasında sabit konumlu
  assert.match(etJs, /class="et-head" onPointerDown=\$\{event => begin\(event, "move"\)\}/);
  assert.match(etJs, /setGlobalDrag\?\.\(true\)/);
  assert.match(read("spectrum/element-tools.css"), /\.et-panel\{[^}]*position:fixed/);

  // Sağ Web Paneli & StudioResizer dokunmatik genişletme + sürükleme koruması
  assert.match(rwJs, /gmRightPanelWidth/);
  assert.match(rwJs, /setGlobalDrag\?\.\(true\)/);
  assert.match(tbJs, /setGlobalDrag\?\.\(true\)/);

  // index.html serbest taşınabilir bileşenler: Tam Ekran HUD, Pilot, PickerDock, GitmappDock, MagicOrb, Narrator
  assert.match(html, /gmFsHudPos/);
  assert.match(html, /class="gm-fs-grip"/);
  assert.match(html, /pickerFreePos/);
  assert.match(html, /dockPosFree/);
  assert.match(html, /nrFabPos/);
  assert.match(html, /const np=\{x:nx\/Math\.max\(1,innerWidth\),y:ny\/Math\.max\(1,innerHeight\)/);
  assert.match(html, /setPUi\(\{pos:\{x:Math\.round\(d\.x\),y:Math\.round\(d\.y\)\}\}\)/);
});

test("v6.73.0 Tasarım & Stüdyo geniş alan, sadeleştirilmiş araç satırları ve parmak hareketi kancaları eksiksizdir", () => {
  const html = read("index.html");
  const css = read("spectrum/touch-gestures.css");

  assert.match(html, /spectrum\/touch-gestures\.css\?v=6\.(?:7\d|8\d)\.\d+/);
  assert.match(html, /spectrum\/touch-gestures\.js\?v=6\.(?:7\d|8\d)\.\d+/);
  assert.match(html, /window\.GitmappGestures\.attach\(/);
  assert.match(html, /class="ds-inspector-resize"/);
  assert.match(html, /class="gm-drawer-resize"/);
  assert.match(html, /gm:canvas-pinch/);
  assert.match(html, /class=\$\{phone\?"studio-phone-more":"studio-more-views"\}/);
  assert.match(html, /toggleFullscreen:toggleCanvasFullscreen/);

  // CSS: global iframe shield, reduced motion, decluttered Studio/Design chrome & mobile canvas space
  assert.match(css, /html\.gm-dragging iframe/);
  assert.match(css, /\.ds-inspector-resize/);
  assert.match(css, /\.gm-drawer-resize/);
  assert.match(css, /\.studio-more-views/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)/);
});
