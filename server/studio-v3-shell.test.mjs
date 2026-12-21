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
  const v3 = html.indexOf("spectrum/studio-v3.css?v=9.");
  assert.ok(serene > 0 && v3 > serene, "studio-v3.css serene-studio.css'ten sonra yüklenmeli");
  assert.match(html, /<\$\{AntigravitySidebarQuickNav\} activeView=\$\{view\} runningCount=\$\{organized\.counts\.running\} isAdmin=\$\{!!auth\.user\?\.admin\} onGo=\$\{k=>\{resetRail\(\);setMore\(false\);navGo\(k\)\}\}/);
});

test("v9.28.0 Stüdyo v3 stili kabukla sınırlı, kalın sol çizgi yok, odak görünür", () => {
  const css = read("spectrum/studio-v3.css");
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*@(?:media|supports)[^{]*\{/gm, "");
  assert.equal(/iframe|\.preview|gm-preview/.test(rules), false, "önizleme alanına dokunmaz");
  assert.equal(/border-left\s*:\s*(?:[2-9]|\d{2,})px/.test(rules), false, "kalın sol vurgu çizgisi yok");
  // v9.38.0 Renk anayasası: odak çerçeve değil, renk ışıması (box-shadow) ile görünür.
  assert.match(rules, /\.sv3-mod:focus-visible\s*\{[^}]*box-shadow:[^}]*color-mix/);
  assert.doesNotMatch(rules, /outline:\s*[1-9]\d*px\s+solid/, "odak çerçevesi yok");
  assert.doesNotMatch(rules, /inset 0 -2px 0/, "seçili sekmede alt çizgi yok");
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

test("v9.30.0 Pin + top renkleri gece/gündüz, durum işaretleri ve Yan sohbet", () => {
  const css = read("spectrum/studio-v3.css");
  assert.equal(/#0B1F44|#2563EB/i.test(css), false, "lacivert/mavi kalmadı");
  assert.match(css, /:root\[data-spectrum\] #root \.app\.work-shell \{[^}]*--sv3-side: #1B1B1F;[^}]*--sv3-acc: #FF4F7B;/);
  assert.match(css, /:is\(html\[data-appearance="light"\], :root\[data-spectrum="light"\]\) #root \.app\.work-shell \{[^}]*--sv3-side: #F6F6F5;[^}]*--sv3-acc: #D1104A;/);
  assert.match(css, /aside\.side\.cc-side \{\s*background: var\(--sv3-side\) !important;/);
  assert.match(css, /\.ag-right-panel \{[^}]*background: var\(--sv3-side\) !important;/);
  assert.match(css, /\.thread-row-wrap\[data-status="wait"\] \.thread-alert \{ color: var\(--sv3-warn\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*span\.gm-live-text \{[^}]*background-image: none !important;/);
  const html = read("index.html");
  assert.match(html, /st==="done"&&html`<i role="img" class="thread-done" title="Tamamlandı" aria-label="Tamamlandı">/);
  assert.match(html, /\{v:"9\.30\.0",date:"2026-12-19",items:\[\n  "Yeni renkler/);
  const js = read("spectrum/right-web-panel.js");
  // v9.64: sağ paneldeki ayrı Yan sohbet sekmesi kaldırıldı; "chat" isteği Oti yan penceresini açar
  assert.doesNotMatch(js, /\["chat", "chat", "Yan sohbet"\]/);
  assert.match(js, /else if \(t === "chat"\) \{ if \(window\.GitmappOtiDock\)/);
  const chat = js.slice(js.indexOf("function SideChat("), js.indexOf("function RightWebPanel("));
  assert.match(chat, /api\("POST", "\/api\/ai\/copilot", \{\s*mode: "sohbet", caps: false,\s*messages: \[\.\.\.turns\.slice\(-6\)/);
  assert.equal(/dangerouslySetInnerHTML|innerHTML/.test(chat), false, "yanıt düz yazı");
  assert.match(js, /<\$\{SideChat\} context=\$\{context\} hidden=\$\{tab !== "chat"\}\/>/);
});

test("v9.49.0 başlangıç arka planı tüm kabuk ve Oti ekranlarında (canlı/etkin dahil) korunur", () => {
  const css = read("spectrum/studio-v3.css");
  const serene = read("spectrum/serene-studio.css");
  const aurora = read("spectrum/dot-aurora.css");
  const call = read("spectrum/dot-call.css");
  const spatial = read("spectrum/dot-spatial.css");
  assert.match(css, /:root\[data-spectrum\] #root \.app\.work-shell \{[^}]*--oti-bg: #121214 !important;[^}]*--paper: #1B1B1F !important;[^}]*--wash: #121214 !important;/);
  assert.match(css, /:root\[data-spectrum="light"\] #root \.app\.work-shell \{[^}]*--oti-bg: #FFFFFF !important;[^}]*--paper: #FFFFFF !important;/);
  const veil = css.match(/[^{}]*\.oti-night-veil[^{}]*\{/g) || [];
  assert.ok(veil.length >= 4);
  for (const sel of veil) {
    assert.match(sel, /\.app\.work-shell(?:\s+|:has\(>\s*)\.oti-night-veil\.is-active/, "başlangıç perdesi kabuk ve Oti'de geçerli olmalı: " + sel.trim());
    assert.doesNotMatch(sel, /\[data-oti-active="false"\]|:not\(\.is-oti-live\)/, "Oti canlıyken veya arka plan işi varken eski mavi perdeye düşmemeli: " + sel.trim());
  }
  assert.doesNotMatch(serene, /#060913|rgba\(59,\s*130,\s*246,\s*0\.(?:44|50)|rgba\(34,\s*211,\s*238,\s*0\.34/, "serene-studio.css eski mavi/camgöbeği aurora içermemeli");
  assert.doesNotMatch(aurora, /#101726|#f9fbff|rgba\(69,100,206|rgba\(106,149,247/, "dot-aurora.css eski mavi zemin içermemeli");
  assert.doesNotMatch(call, /#0d1014|#142029/, "dot-call.css eski lacivert zemin içermemeli");
  assert.doesNotMatch(spatial, /#0d1017|rgba\(9,\s*13,\s*17/, "dot-spatial.css eski lacivert zemin içermemeli");
  const html = read("index.html");
  assert.match(html, /\{v:"9\.49\.0",date:"2026-12-20",items:\[/);
});

test("v9.50.2 parlak ışıklı üst kavis ortak perdede ve çift çizimsiz çalışır", () => {
  const chrome = read("spectrum/antigravity-chrome.js");
  const serene = read("spectrum/serene-studio.css");
  const css = read("spectrum/studio-v3.css");
  const html = read("index.html");
  assert.match(chrome, /<span class="oti-veil-arc"><\/span>/);
  assert.match(serene, /\.oti-night-veil\.is-active \.oti-veil-arc::before[\s\S]*radial-gradient\(/);
  assert.match(css, /\.app\.work-shell:has\(> \.oti-night-veil\.is-active \.oti-veil-arc\) \.gm-home-light::before/);
  assert.match(html, /\{v:"9\.50\.2",date:"2026-12-20",items:\[/);
});
