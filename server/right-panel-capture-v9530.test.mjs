import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (rel) => readFileSync(new URL("../" + rel, import.meta.url), "utf8");

test("v9.53.0 client scripts parse cleanly", () => {
  new Function(read("spectrum/right-web-panel.js"));
  new Function(read("spectrum/seven-studio.js"));
});

test("v9.53.0 Sepet/web intents forward full options inside Studio", () => {
  const html = read("index.html");
  const studio = read("spectrum/seven-studio.js");

  assert.match(html, /\(opts\.tab==="web"\|\|!opts\.repo\)/);
  assert.match(html, /window\.__gmStudio\.openWeb\?\.\(opts\.url\|\|opts\.query\|\|"",\{mode:opts\.mode\|\|"",query:opts\.query\|\|"",repo:opts\.repo\|\|"",path:opts\.path\|\|""\}\)/);
  assert.match(studio, /const hasOpts=Boolean\(options&&typeof options==="object"&&\(options\.mode\|\|options\.repo\|\|options\.query\|\|options\.research\)\);/);
  assert.match(studio, /if\(!flushWebOpen\(\)\)requestAnimationFrame\(\(\)=>flushWebOpen\(\)\);/);
});

test("v9.53.0 capture import respects active project, queues while busy, and handles embedFallback honestly", () => {
  const rwp = read("spectrum/right-web-panel.js");
  const studio = read("spectrum/seven-studio.js");
  const html = read("index.html");

  // buildPrompt existingProject mode
  assert.match(rwp, /buildPrompt\(items, targetKind = "site", opts = \{\}\)/);
  assert.match(rwp, /if \(opts\?\.existingProject\)/);
  assert.match(rwp, /açık projeye referans olarak uygula/);

  // sendItemsToStudio honest payload and feedback
  assert.match(rwp, /captureImport:\s*true/);
  assert.match(rwp, /captureItems:\s*list/);
  assert.match(rwp, /existingProject,/);
  assert.match(rwp, /if \(ok !== false && ok != null\)/);
  assert.match(rwp, /ok === "queued"/);
  assert.match(rwp, /ok === "draft"/);

  // embedFallback primary capture
  assert.match(rwp, /if \(embedFallback && activeUrl && !showResults\)/);
  assert.match(rwp, /embedOnly:\s*true/);

  // Studio handler + bridge + cap pill queue button
  assert.match(studio, /function acceptCaptureImport\(payload\)/);
  assert.match(studio, /if\(incoming\.captureImport\)\{acceptCaptureImport\(incoming\);clearIncoming\(\);return\}/);
  assert.match(studio, /if\(payload\?\.captureImport\)return acceptCaptureImport\(payload\);/);
  assert.match(studio, /if\(!payload\?\.html\)return false;/);
  assert.match(studio, /acceptWebReference,acceptCaptureImport,acceptWorkshopImage/);
  assert.match(studio, /prefs\.kind\|\|"site",\{existingProject:hasProject\}/);
  assert.match(studio, />Sıraya ekle</);

  // index.html guard against missing html & preserve full captureImport payload
  assert.match(html, /if\(payload\.captureImport\)/);
  assert.match(html, /setIncoming\(payload\);/);
  assert.match(html, /if\(!payload\?\.html\)return false;\s*const ticket=beginProjectChange\(\);/);
});

test("v9.53.0 right panel width clamping, dead controls, readable tabs, DNA dots, Dağıtım and SideChat context", () => {
  const rwp = read("spectrum/right-web-panel.js");
  const css = read("spectrum/right-web-panel.css");

  // Dead controls removed & width clamped
  assert.doesNotMatch(rwp, /workFloat/);
  assert.doesNotMatch(rwp, /if \(tab === "work"\)/);
  assert.doesNotMatch(rwp, /tab !== "github"/);
  assert.match(rwp, /const \[clampedPanelW, setClampedPanelW\] = useState/);
  assert.match(rwp, /setClampedPanelW\(clampedW\);/);
  assert.match(rwp, /"--ag-panel-w": effectivePanelW \+ "px"/);
  assert.match(rwp, /!\(tab === "tech" && techSection === "github"\)/);
  assert.doesNotMatch(css, /\.ag-right-panel\.wide\s*\{/);

  // Tabs readable at 720px, collapse inactive only at 460px
  assert.match(css, /@container right-panel \(max-width:460px\)\s*\{\s*\.ag-rp-tabs button:not\(\[aria-selected="true"\]\)/);
  // DNA dots stay visible at narrow widths
  assert.match(css, /\.ag-dna-trigger span\.ag-dna-mini-dots \{display:inline-flex\}/);

  // Dağıtım tab has real actions instead of duplicate Dallar & PR / Sunucu jumps
  assert.match(rwp, /function downloadOutputHtml\(\)/);
  const deliveryStart = rwp.indexOf('techSection === "delivery"');
  const deliveryEnd = rwp.indexOf('techSection === "server"', deliveryStart);
  assert.ok(deliveryStart > 0 && deliveryEnd > deliveryStart);
  const deliveryBlock = rwp.slice(deliveryStart, deliveryEnd);
  assert.match(deliveryBlock, /HTML İndir/);
  assert.match(deliveryBlock, /Yeni Sekmede Aç/);
  assert.match(deliveryBlock, /Stüdyo’da Proje Aç/);
  assert.doesNotMatch(deliveryBlock, /setTechSection\("github"\)/);
  assert.doesNotMatch(deliveryBlock, /setTechSection\("server"\)/);

  // SideChat deduplicated header + real context
  assert.match(rwp, /where \|\| "Genel"/);
  assert.match(rwp, /\$\{capCount\} kaynak/);
  assert.match(rwp, /window\.GitmappCaptureStore\?\.summary\?\.\(\)/);
});

test("v9.53.0 VERSION, CHANGELOG, and cache-busting params are updated", () => {
  const html = read("index.html");
  assert.match(html, /const VERSION="9\.53\.0";/);
  assert.match(html, /\{v:"9\.53\.0",date:"2026-12-20",items:\[/);
  for (const asset of [
    "spectrum/right-web-panel.css",
    "spectrum/right-web-panel.js",
    "spectrum/seven-studio.js"
  ]) {
    assert.match(html, new RegExp(asset.replace(/\./g, "\\.") + "\\?v=9\\.53\\.0"), `Missing ?v=9.53.0 on ${asset}`);
  }
});
