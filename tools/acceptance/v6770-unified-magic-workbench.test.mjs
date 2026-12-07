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

test("v6.79.1 App/Studio/HomePage bileşenlerinde hook bağımlılıkları tanımından önce değişken okumaz (TDZ koruması)", () => {
  const html = read("index.html");
  const appStart = html.indexOf("function App(){");
  assert.ok(appStart > 0, "function App() bulunamadı");
  const appBody = html.slice(appStart);
  const cpDeclIdx = appBody.indexOf("const [cp,setCpS]=");
  const toggleIdx = appBody.indexOf("const toggleUnifiedRightPanel=useCallback");
  assert.ok(cpDeclIdx > 0 && toggleIdx > 0, "cp veya toggleUnifiedRightPanel tanımı bulunamadı");
  assert.ok(cpDeclIdx < toggleIdx, "cp durumu toggleUnifiedRightPanel useCallback bağımlılığından önce tanımlanmalı");

  const lines = html.split("\n");
  const checkComponentTDZ = (name, startPattern) => {
    const startIdx = lines.findIndex((l) => l.startsWith(startPattern));
    assert.ok(startIdx >= 0, `${name} başlangıcı bulunamadı`);
    let endIdx = lines.length;
    for (let i = startIdx + 1; i < lines.length; i++) {
      if (/^(function |ReactDOM\.createRoot)/.test(lines[i])) {
        endIdx = i;
        break;
      }
    }
    const decls = new Map();
    for (let i = startIdx; i < endIdx; i++) {
      const line = lines[i];
      if (!/^ (const|let)\s+/.test(line)) continue;
      const parts = line.replace(/^ (const|let)\s+/, "").split(/;\s*(?:const|let)\s+/);
      for (const p of parts) {
        for (const m of p.matchAll(/(?:^|[,;]\s*)(?:\[\s*([a-zA-Z_$][\w$]*)(?:\s*,\s*([a-zA-Z_$][\w$]*))?\s*\]|([a-zA-Z_$][\w$]*))\s*=/g)) {
          [m[1], m[2], m[3]].filter(Boolean).forEach((id) => {
            if (!decls.has(id)) decls.set(id, i + 1);
          });
        }
      }
    }
    for (let i = startIdx; i < endIdx; i++) {
      const m = lines[i].match(/\},\s*\[([^\]]*)\]\s*\)/);
      if (!m) continue;
      const deps = m[1];
      for (const id of deps.matchAll(/\b([a-zA-Z_$][\w$]*)\b/g)) {
        const sym = id[1];
        if (deps[id.index - 1] === ".") continue;
        assert.ok(
          !decls.has(sym) || decls.get(sym) <= i + 1,
          `${name} satır ${i + 1}: "${sym}" bağımlılığı satır ${decls.get(sym)} tanımından önce kullanılmış (TDZ ReferenceError)`
        );
      }
    }
  };

  checkComponentTDZ("App", "function App(){");
  checkComponentTDZ("Studio", "function Studio(");
  checkComponentTDZ("HomePage", "function HomePage(");
});

