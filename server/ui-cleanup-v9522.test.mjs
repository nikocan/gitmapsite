import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (rel) => readFileSync(new URL("../" + rel, import.meta.url), "utf8");

test("v9.52.2 Web Yakalama omnibox and right-panel tabs prevent squishing and clipping", () => {
  const rwpCss = read("spectrum/right-web-panel.css");
  assert.match(rwpCss, /@container right-panel \(max-width:720px\)/);
  assert.match(rwpCss, /\.gm-web-desk \.ag-chrome-nav\s*\{[^}]*flex-wrap:\s*nowrap/);
  assert.match(rwpCss, /\.gm-web-desk \.ag-chrome-nav \.ag-web-url\s*\{[^}]*min-width:\s*148px/);
  assert.match(rwpCss, /@container gm-pane \(max-width:700px\)[\s\S]*?\.ag-chrome-pop-btn span,\.ag-dna-trigger span \{display:none\}/);
  assert.match(rwpCss, /@container gm-pane \(max-width:700px\)[\s\S]*?\.ag-capture-primary-btn span \{display:none\}/);
  assert.match(rwpCss, /@container gm-pane \(max-width:560px\)[\s\S]*?\.ag-chrome-omnibox \.ag-omni-sec \{display:none\}/);
  assert.match(rwpCss, /\.gm-web-desk \.ag-chrome-nav \.ag-web-url :is\(\.ag-chrome-star,\.ag-chrome-go,\.ag-omni-clear\)/);
});

test("v9.52.2 Canlı Dene and award showcase modals portal to document.body and mobile console tabs stay compact", () => {
  const discJs = read("spectrum/antigravity-discovery-hub.js");
  const discCss = read("spectrum/antigravity-discovery-hub.css");
  const awardJs = read("spectrum/antigravity-award-showcase.js");

  assert.match(discJs, /ReactDOM\.createPortal\(modalNode,\s*document\.body\)/);
  assert.match(awardJs, /ReactDOM\.createPortal\(modalNode,\s*document\.body\)/);
  assert.match(discJs, /grid-template-rows:\s*auto 1fr/);
  assert.match(discJs, /button\.act\s*\{[^}]*white-space:\s*nowrap/);
  assert.match(discCss, /\.ag-disc-repo-pill\s*\{[^}]*text-overflow:\s*ellipsis/);
  assert.match(discCss, /\.ag-disc-lic\s*\{[^}]*white-space:\s*nowrap/);
  assert.match(discCss, /\.ag-disc-modal-meta\s*\{[^}]*flex:\s*1 1 220px/);
});

test("v9.52.2 Oti floating orb and call pill avoid overlaps and deduplicate on desktop/tablet", () => {
  const dotCss = read("spectrum/dot.css");
  const otiCss = read("spectrum/oti.css");
  const otiWsCss = read("spectrum/oti-workspace.css");

  assert.match(dotCss, /body:has\(\.ag-disc-modal-bg,\.ag-award-modal-bg,dialog\[open\],\[role="dialog"\]\[aria-modal="true"\],\.ag-right-panel\.open\) \.gm-dot-orb-wrap\{display:none!important\}/);
  assert.match(otiWsCss, /body:has\(\.work-bar \.gm-live-assistant-bar \.gm-live-mini-btn\) \.gm-dot-mini-call-controls/);
  assert.match(otiWsCss, /\.gm-dot-mini-call-controls\s*\{[^}]*top:\s*calc\(var\(--top-h,\s*54px\) \+ 10px\)[^}]*bottom:\s*auto/);
  assert.match(otiCss, /\.gm-aurora-orb-wrap \.gm-dot-mini-orb\.gm-aurora-mini\{[^}]*bottom:calc\(var\(--safe-b,0px\) \+ 14px\);width:46px;height:46px/);
  assert.match(otiCss, /\.gm-aurora-orb-wrap \.gm-dot-mini-orb:is\(:hover,:focus-visible\) \.gm-dot-mini-label\{opacity:1\}/);
});

test("v9.52.2 Oti chat formats app: IDs, collapses technical metadata, adds Git empty state and approval CTA", () => {
  const dotJs = read("spectrum/dot.js");
  const otiWsCss = read("spectrum/oti-workspace.css");

  assert.match(dotJs, /function formatFriendlyRepoName\(/);
  assert.match(dotJs, /function sanitizeAppIdsInText\(/);
  assert.match(dotJs, /class="oti-activity-meta"/);
  assert.match(dotJs, /Bu çalışma için henüz açık dal, PR veya commit kaydı yok\./);
  assert.match(dotJs, /showTextApprovalCta/);
  assert.match(dotJs, />Onayla ve başlat</);
  assert.match(dotJs, />Planı düzenle</);
  assert.match(otiWsCss, /@media \(max-width: 1180px\)/);
  assert.match(otiWsCss, /padding-top:\s*14px\s*!important/);

  // Verify JS syntax for all modified client scripts
  for (const rel of [
    "spectrum/antigravity-discovery-hub.js",
    "spectrum/antigravity-award-showcase.js",
    "spectrum/dot.js"
  ]) {
    new Function(read(rel));
  }
});

test("v9.52.2 tools/ui-audit.mjs includes new geometry detectors and interactive scenarios", () => {
  const audit = read("tools/ui-audit.mjs");
  for (const key of ["squishedInputs", "tabClipped", "modalOccluded", "floatingOverlap"]) {
    assert.ok(audit.includes(key), `ui-audit.mjs missing ${key}`);
  }
  assert.match(audit, /interactive-web-panel/);
  assert.match(audit, /interactive-canli-dene-desktop/);
  assert.match(audit, /interactive-canli-dene-mobile/);
});

test("v9.52.6 VERSION, CHANGELOG, and ?v=9.52.6+ cache-busting params are consistent", () => {
  const html = read("index.html");
  assert.match(html, /const VERSION="9\.(?:52\.[6-9]|52\.\d{2,}|5[3-9]\.\d+|[6-9]\d\.\d+)";/);
  assert.match(html, /\{v:"9\.52\.6",date:"2026-12-20",items:\[/);
  for (const asset of [
    "spectrum/right-web-panel.css",
    "spectrum/dot.css",
    "spectrum/antigravity-discovery-hub.css",
    "spectrum/dot.js",
    "spectrum/oti.css",
    "spectrum/antigravity-award-showcase.js",
    "spectrum/antigravity-discovery-hub.js",
    "spectrum/oti-workspace.css"
  ]) {
    assert.match(html, new RegExp(asset.replace(/\./g, "\\.") + "\\?v=9\\.(?:52\\.[6-9]|52\\.\\d{2,}|5[3-9]\\.\\d+|[6-9]\\d\\.\\d+)"), `Missing ?v>=9.52.6 on ${asset}`);
  }
});
