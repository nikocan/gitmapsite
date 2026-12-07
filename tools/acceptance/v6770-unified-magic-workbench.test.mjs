import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(p, "utf8");

test("v6.77.0 yeni ve güncellenen istemci betikleri ile index.html ana betiği sözdizimi hatasız derlenir", () => {
  new vm.Script(read("spectrum/workspace-context-bar.js"), { filename: "spectrum/workspace-context-bar.js" });
  new vm.Script(read("spectrum/right-web-panel.js"), { filename: "spectrum/right-web-panel.js" });

  const html = read("index.html");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length > 0, "index.html içinde satır içi betik bulunamadı");
  for (let i = 0; i < scripts.length; i++) {
    new vm.Script(scripts[i][1], { filename: `index.html#script-${i}` });
  }
});

test("v6.77.0 başlangıç prompt bağlam şeridi çalışmaya geçince üst pencereye taşınır ve tüm geçişler işlevseldir", () => {
  const html = read("index.html");
  const wcbJs = read("spectrum/workspace-context-bar.js");
  const wcbCss = read("spectrum/workspace-context-bar.css");

  // Başlangıç ekranı (HomePage + Studio boş başlangıç) -> variant="composer"
  assert.match(html, /class="gm-composer-shell"/);
  assert.match(html, /class="gm-composer-shell studio-start-shell"/);
  assert.match(html, /variant="composer"/);
  // Çalışma başlayınca üst pencere -> variant="header" yalnızca !isStartScreen durumunda
  assert.match(html, /const isStartScreen=referenceHome\|\|\(view==="studio"&&!cp&&workspaceContext&&workspaceContext\.hasWork===false\);/);
  assert.match(html, /\$\{!isStartScreen&&html`<\$\{WorkspaceContextBar\}\s+variant="header"/);

  // Repo, proje, dal, sunucu dosyaları geçiş uçları
  assert.match(wcbJs, /\/api\/me\/github\/repos/);
  assert.match(wcbJs, /\/api\/me\/github\/branches\?repo=/);
  assert.match(wcbJs, /\/api\/me\/servers/);
  assert.match(wcbJs, /onOpenServerFiles/);
  assert.match(wcbJs, /onOpenRepoFiles/);
  assert.match(wcbCss, /\.gm-composer-shell/);
  assert.match(wcbCss, /\.gm-wcb-pop/);
  assert.match(wcbCss, /@media\(max-width:720px\)/);
});

test("v6.77.0 Tek Sihirli Sağ Kutu çift panel çakışmasını engeller ve Çıktı/Kod/Web/Sunucu + Hızlı Komut sunar", () => {
  const html = read("index.html");
  const rpJs = read("spectrum/right-web-panel.js");
  const rpCss = read("spectrum/right-web-panel.css");

  // Karşılıklı dışlama (asla 2 sağ panel üst üste binmez)
  assert.match(html, /function showWorkspace\(\)\{\s*dispatchEvent\(new CustomEvent\("gm:magic-panel",\{detail:\{open:false\}\}\)\);/);
  assert.match(html, /if\(window\.__gmStudio\?\.paneOpen\)\{window\.__gmStudio\.closePane\?\.\(\)\}/);
  assert.match(html, /const toggleUnifiedRightPanel=useCallback/);
  assert.match(html, /onClick=\$\{toggleUnifiedRightPanel\}/);

  // Sihirli Sağ Kutu sekmeleri ve özellikleri
  assert.match(rpJs, /aria-selected=\$\{tab === "output"\}/);
  assert.match(rpJs, /aria-selected=\$\{tab === "code"\}/);
  assert.match(rpJs, /aria-selected=\$\{tab === "web"\}/);
  assert.match(rpJs, /aria-selected=\$\{tab === "server"\}/);
  assert.match(rpJs, /class="ag-rp-more-menu"/);
  assert.match(rpJs, /initialTab=\$\{serverSubTab\}/);
  assert.match(rpJs, /class="ag-rp-composer"/);
  assert.match(rpCss, /\.ag-right-panel\.fullscreen/);
  assert.match(rpCss, /\.ag-rp-composer/);
});
