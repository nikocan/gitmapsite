import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = (file) => readFileSync(new URL("../" + file, import.meta.url), "utf8");

test("v9.28.0 Stüdyo v3 kabuğu: stil dosyası en son yüklenir ve Güncellemeler'de anlatılır", () => {
  const html = read("index.html");
  assert.match(html, /const VERSION="9\.28\.\d+";|const VERSION="9\.(?:29|[3-9]\d)\.\d+";/);
  assert.match(html, /\{v:"9\.28\.0",date:"2026-12-19",items:\[\n  "Stüdyo v3 kabuğu/);
  const serene = html.indexOf("spectrum/serene-studio.css");
  const v3 = html.indexOf("spectrum/studio-v3.css?v=9.2");
  assert.ok(serene > 0 && v3 > serene, "studio-v3.css serene-studio.css'ten sonra yüklenmeli");
  assert.match(html, /<\$\{AntigravitySidebarQuickNav\} activeView=\$\{view\} runningCount=\$\{organized\.counts\.running\} isAdmin=\$\{!!auth\.user\?\.admin\} onGo=\$\{k=>\{resetRail\(\);setMore\(false\);navGo\(k\)\}\}/);
});

test("v9.28.0 Stüdyo v3 stili kabukla sınırlı, kalın sol çizgi yok, odak görünür", () => {
  const css = read("spectrum/studio-v3.css");
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*@(?:media|supports)[^{]*\{/gm, "");
  assert.equal(/iframe|\.preview|gm-preview/.test(rules), false, "önizleme alanına dokunmaz");
  assert.equal(/border-left\s*:\s*(?:[2-9]|\d{2,})px/.test(rules), false, "kalın sol vurgu çizgisi yok");
  assert.match(rules, /\.sv3-mod:focus-visible\s*\{[^}]*outline:/);
  assert.match(css, /prefers-reduced-motion/);
  for (const sel of rules.match(/^[^@{}\n][^{}]*\{/gm) || []) {
    if (/^\s*(?:from|to|\d+%)/.test(sel) || /^\s*:root\s*\{/.test(sel.trim())) continue;
    assert.match(sel, /\.app\.work-shell|\.sv3-mod/, "seçici kabukla sınırlı olmalı: " + sel.trim());
  }
});

test("v9.28.0 modül menüsü yönetici modüllerini yalnız yöneticiye gösterir", () => {
  const src = read("spectrum/antigravity-workbench.js");
  const sandbox = { window: {}, globalThis: {}, console };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);
  const factory = sandbox.window.GitmappAntigravityWorkbench || sandbox.GitmappAntigravityWorkbench;
  assert.equal(typeof factory, "function");
  const html = (strings, ...values) => ({ strings: strings.join("\u0000"), values });
  const React = { useState: (v) => [typeof v === "function" ? v() : v, () => {}], useEffect: () => {}, useMemo: (f) => f(), useRef: () => ({ current: null }), useCallback: (f) => f };
  const { AntigravitySidebarQuickNav } = factory({ React, html, Icon: () => null });
  const text = (isAdmin) => JSON.stringify(AntigravitySidebarQuickNav({ activeView: "ana", isAdmin, onGo: () => {} }));
  const user = text(false);
  const admin = text(true);
  for (const label of ["Genel bakış", "Projeler", "Stüdyo", "Saha Ajanı", "Ajanlar", "Git8", "Raporlar", "Özelleştirmeler"]) {
    assert.ok(user.includes(label), label + " herkese görünür");
  }
  assert.equal(user.includes("Saha Merkezi"), false);
  assert.equal(user.includes("\"Yönetim\""), false);
  assert.ok(admin.includes("Saha Merkezi") && admin.includes("\"Yönetim\""));
});

test("v9.29.1 Kullanıcılar tablosu: rol etiketi ve telefonda satır kartı", () => {
  const js = read("spectrum/seven-workspace.js");
  assert.match(js, /class=\$\{users\?"adm-table adm-users":"adm-table"\}/);
  assert.match(js, /<td class="adm-u-role" data-label="Rol"><span class=\$\{r\.admin\?"adm-role is-admin":"adm-role"\}>/);
  const css = read("spectrum/studio-v3.css");
  assert.match(css, /\.adm-table\.adm-users :is\(th, td\) \{\s*word-break: normal/);
  assert.match(css, /@media \(max-width: 640px\)[\s\S]*\.adm-users \.adm-u-act \.btn \{[^}]*min-height: 44px/);
  const html = read("index.html");
  assert.match(html, /\{v:"9\.29\.1",date:"2026-12-19",items:\[\n  "Yönetim > Kullanıcılar tablosu/);
});
