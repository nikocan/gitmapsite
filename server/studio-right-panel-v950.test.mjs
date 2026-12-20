import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildLiveProxyPage } from "./web-explorer.mjs";

const read = (rel) => readFileSync(new URL("../" + rel, import.meta.url), "utf8");

test("v9.50.0 buildLiveProxyPage extracts host, deduplicated public images, sections, colors and palette", async () => {
  const sampleHtml = `<!doctype html>
  <html lang="tr">
    <head>
      <title>İlham Stüdyo</title>
      <meta property="og:image" content="https://cdn.example.org/hero-cover.jpg">
      <meta name="twitter:image" content="https://cdn.example.org/hero-cover.jpg">
      <style>:root{--primary:#ff4f7b;--bg:#121214}body{background:#121214;color:#f5f5f7}</style>
    </head>
    <body>
      <header><h1>Ana Vitrin</h1></header>
      <section><h2>Özellikler</h2><img src="/assets/card-one.webp" alt="İlk Kart" width="600" height="400"></section>
      <section><h2>Fiyatlar</h2>
        <img src="https://cdn.example.org/pixel.gif" width="1" height="1" alt="tracker">
        <img src="http://127.0.0.1/secret.png" alt="private">
        <img src="data:image/png;base64,AAAA" alt="inline">
        <img data-src="https://cdn.example.org/gallery-two.png" alt="İkinci Kart" width="500" height="320">
      </section>
    </body>
  </html>`;

  const res = await buildLiveProxyPage(sampleHtml, "https://www.example.org/demo", {
    get: async () => { throw new Error("unexpected fetch"); },
    allowLocal: false
  });

  assert.equal(res.host, "example.org");
  assert.ok(Array.isArray(res.images));
  const urls = res.images.map((i) => i.url);
  assert.ok(urls.includes("https://cdn.example.org/hero-cover.jpg"));
  assert.ok(urls.includes("https://www.example.org/assets/card-one.webp"));
  assert.ok(urls.includes("https://cdn.example.org/gallery-two.png"));
  assert.equal(urls.filter((u) => u === "https://cdn.example.org/hero-cover.jpg").length, 1, "og/twitter image deduped");
  assert.equal(urls.some((u) => u.includes("pixel.gif")), false, "tracking pixel skipped");
  assert.equal(urls.some((u) => u.includes("127.0.0.1")), false, "private IP filtered");
  assert.equal(urls.some((u) => u.startsWith("data:")), false, "data URI skipped");
  assert.ok(Array.isArray(res.sections) && res.sections.length > 0);
  assert.ok(Array.isArray(res.colors));
  assert.ok(res.palette && typeof res.palette === "object");
});

test("v9.50.0 right panel is flexibly resizable with clearly visible grips across desktop and iPad", () => {
  const rpCss = read("spectrum/right-web-panel.css");
  const tgCss = read("spectrum/touch-gestures.css");
  const tgJs = read("spectrum/touch-gestures.js");
  const rpJs = read("spectrum/right-web-panel.js");

  assert.doesNotMatch(rpCss, /width:min\(var\(--ag-panel-w,50vw\),calc\(50vw - 12px\)\)/);
  assert.match(rpCss, /\.ag-right-panel\s*\{\s*width:min\(var\(--ag-panel-w,48vw\),calc\(100vw - 20px\)\);/);
  assert.match(rpCss, /@media\(hover:hover\)\s*\{\s*\.ag-resize-handle:hover::after/);
  assert.match(rpCss, /@media\(max-width:767px\)/);
  assert.match(tgCss, /@media\(max-width:767px\)/);
  assert.match(tgCss, /\.ag-right-panel\.fullscreen \.ag-resize-handle \{display:none!important\}/);
  assert.match(tgCss, /\.ag-resize-handle::after\s*\{[^}]*width:3px;[^}]*opacity:\.45;/);
  assert.match(rpCss, /\.ag-rp-size-group\s*\{/);
  assert.match(tgJs, /const safeDockMax = Math\.max\(min, vw - navW - 300\);/);
  assert.match(tgJs, /Math\.round\(vw \* 0\.72\)/);
  assert.match(rpJs, /const canDock = viewportW >= 900;/);
  assert.match(rpJs, /role="separator"/);
  assert.match(rpJs, /class="ag-resize-grip"/);
  assert.match(rpJs, /\["web", "globe", "Web Yakalama"\]/);
  assert.match(rpJs, /class="gm-rp-ctxbar"/);
});

test("v9.50.0 Web Yakalama supports inspiring dropzone, themes, locked palette, drag-and-drop and Web/App/Game targets", () => {
  const rpJs = read("spectrum/right-web-panel.js");
  const rpCss = read("spectrum/right-web-panel.css");

  assert.match(rpJs, /const WEB_VISUAL_MIME = "application\/x-gm-web-visual";/);
  assert.match(rpJs, /class="ag-wy-hero"/);
  assert.match(rpJs, /ag-wy-dropzone/);
  assert.match(rpJs, /ag-web-popover/);
  assert.match(rpJs, /draggable="true"/);
  assert.match(rpJs, /<option value="game">Oyun<\/option>/);
  assert.match(rpJs, /deliverCapture\("convert-game"\)/);
  assert.match(rpJs, /Oyuna Çevir \(Stüdyo Ajanı\)/);
  assert.match(rpJs, /toggleLockedColor/);
  assert.match(rpJs, /WY_THEME_MOODS/);
  assert.match(rpCss, /\.ag-wy-hero\s*\{/);
  assert.match(rpCss, /\.ag-wy-vis-card\s*\{/);
  assert.match(rpCss, /\.ag-out-frame\.tablet\s*\{/);
});

test("v9.50.0 Studio header is single-row contextual without duplicate buttons, has visible resizer and accepts web visual drops", () => {
  const studioJs = read("spectrum/seven-studio.js");
  const otiCss = read("spectrum/oti-workspace.css");

  assert.match(studioJs, /id="studio-tab-web"[\s\S]*?<span class="tab-l">Web Yakalama<\/span>/);
  assert.match(studioJs, /\$\{outputTab==="preview"&&html`/);
  assert.match(studioJs, /const WEB_VISUAL_MIME="application\/x-gm-web-visual";/);
  assert.match(studioJs, /async function acceptDroppedWebVisual\(/);
  assert.match(studioJs, /"Oti 3’lü çalışma alanı"/);
  assert.match(otiCss, /\.studio-pane > \.studio-workspace-bar\s*\{[^}]*flex-wrap:\s*nowrap\s*!important;[^}]*height:\s*48px\s*!important;/);
  assert.match(otiCss, /\.studio-resizer > span\s*\{[^}]*width:\s*5px\s*!important;[^}]*opacity:\s*0\.88\s*!important;/);
});

test("v9.50.0 table, Plan, live dock, Flow, Git8 and iPad sidebar safe-area fixes are present", () => {
  const sereneCss = read("spectrum/serene-studio.css");
  const deliveryCss = read("spectrum/studio-delivery.css");
  const stageCss = read("spectrum/studio-stage.css");
  const flowCss = read("spectrum/studio-flow-stage.css");
  const baseCss = read("spectrum/seven-base.css");
  const v3Css = read("spectrum/studio-v3.css");

  assert.match(sereneCss, /overflow-x:\s*auto\s*!important;/);
  assert.match(sereneCss, /table:not\(\.gm-raw-table\) th\s*\{[^}]*white-space:\s*nowrap;/);
  assert.match(sereneCss, /margin-inline-end:\s*6px;/);
  assert.match(deliveryCss, /\.gm-desk-actions\{margin-bottom:16px\}/);
  assert.match(deliveryCss, /\.gm-doc-copy h1\{/);
  const studioJs = read("spectrum/seven-studio.js");
  assert.doesNotMatch(stageCss, /\.gm-studio-live-dock\b|\.gm-dock-status\b/);
  assert.doesNotMatch(sereneCss, /\.gm-studio-live-dock\b|\.gm-dock-status\b/);
  assert.doesNotMatch(studioJs, /\bgm-studio-live-dock\b|\bgm-dock-status\b/);
  assert.match(stageCss, /\.studio-pane \.stage-tools\s*\{[^}]*overflow-x:auto;/);
  assert.match(flowCss, /\.gm-sfs-visual-bar\s*\{[^}]*max-width:100%;/);
  assert.match(baseCss, /@media\(max-width:820px\)\{[\s\S]*?\.git8-nav\{overflow-x:auto;/);
  assert.match(v3Css, /aside\.side\.cc-side\s*\{[^}]*padding-top:\s*env\(safe-area-inset-top,\s*0px\)\s*!important;/);
  assert.match(v3Css, /#mobile-navigation\s*\{[^}]*padding-top:\s*env\(safe-area-inset-top,\s*0px\)\s*!important;/);
});

test("v9.50.0 index.html VERSION and CHANGELOG match and bust caches", () => {
  const html = read("index.html");
  assert.match(html, /const VERSION="9\.50\.\d+";/);
  assert.match(html, /\{v:"9\.50\.0",date:"2026-12-20",items:\[/);
  for (const asset of [
    "spectrum/seven-base.css",
    "spectrum/right-web-panel.css",
    "spectrum/right-web-panel.js",
    "spectrum/touch-gestures.css",
    "spectrum/touch-gestures.js",
    "spectrum/studio-delivery.css",
    "spectrum/studio-stage.css",
    "spectrum/studio-flow-stage.css",
    "spectrum/serene-studio.css",
    "spectrum/studio-v3.css",
    "spectrum/oti-workspace.css",
    "spectrum/seven-studio.js"
  ]) {
    const escaped = asset.replace(/\./g, "\\.");
    assert.match(html, new RegExp(escaped + "\\?v=9\\.50\\.\\d+"), "missing cache bust for " + asset);
  }
});
