import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, root), "utf8");

const RETIRED = [
  "bagdastiricilar",
  "tasarim-kutuphanesi",
  "dunya",
  "olustur",
  "paketler",
  "ai-destek",
  "siparislerim",
  "plan",
  "kategori",
  "liste",
  "kuyruk",
];

test("v9.52.4 VERSION, ROUTE_REDIRECTS, and consolidated CUST/ADMIN view lists (67 -> 56)", () => {
  const indexHtml = read("index.html");
  assert.match(indexHtml, /const VERSION="9\.(?:5[2-9]|[6-9]\d)\.\d+";/);

  const custMatch = indexHtml.match(/const CUST=(\[[^\]]+\])/);
  const adminMatch = indexHtml.match(/ADMIN=(\[[^\]]+\])/);
  assert.ok(custMatch && adminMatch, "CUST and ADMIN arrays must exist");
  const CUST = JSON.parse(custMatch[1]);
  const ADMIN = JSON.parse(adminMatch[1]);
  const ALL = new Set([...CUST, ...ADMIN, "guncel"]);
  assert.equal(ALL.size, 56, `Expected 56 views (67 - 11 retired), got ${ALL.size}`);

  const redirMatch = indexHtml.match(/const ROUTE_REDIRECTS=(\{[^}]+\});/);
  assert.ok(redirMatch, "ROUTE_REDIRECTS must exist");
  const redirects = vm.runInNewContext("(" + redirMatch[1] + ")");

  for (const route of RETIRED) {
    assert.equal(ALL.has(route), false, `Retired route ${route} must not remain in ALL`);
    assert.ok(redirects[route], `Retired route ${route} must have a ROUTE_REDIRECTS entry`);
    assert.ok(ALL.has(redirects[route]), `Redirect target ${redirects[route]} for ${route} must be an active view`);
  }

  assert.match(indexHtml, /const hv=\(\)=>\{const raw=location\.hash\.slice\(1\)\.split\("\?"\)\[0\];const v=ROUTE_REDIRECTS\[raw\]\|\|raw;/);
  assert.match(indexHtml, /if\(ROUTE_REDIRECTS\[v\]\)\{setView\(ROUTE_REDIRECTS\[v\],\{replace:true,skipHistory:true\}\);return\}/);
  assert.match(indexHtml, /if\(ROUTE_REDIRECTS\[k\]\)k=ROUTE_REDIRECTS\[k\];/);
});

test("v9.52.4 menus omit retired routes and DesignLibrary/AdapterLibrary are embedded", () => {
  const indexHtml = read("index.html");
  const catalogJs = read("spectrum/seven-catalog.js");
  const pagesJs = read("spectrum/seven-pages.js");
  const galleryJs = read("catalog/gallery.js");
  const storeProJs = read("spectrum/store-pro.js");

  const moreNav = indexHtml.match(/const MORE_NAV=\[[\s\S]*?\];/)?.[0] || "";
  const nava = indexHtml.match(/const NAVA=\[[\s\S]*?\];/)?.[0] || "";
  const katViews = pagesJs.match(/const KAT_VIEWS=\[[\s\S]*?\];/)?.[0] || "";
  const cmdPalette = catalogJs.match(/function CommandPalette\([\s\S]*?const P=\[[\s\S]*?\];/)?.[0] || "";

  assert.ok(moreNav && nava && katViews && cmdPalette);
  for (const route of RETIRED) {
    assert.doesNotMatch(moreNav, new RegExp(`"${route}"`), `MORE_NAV should not list ${route}`);
    assert.doesNotMatch(nava, new RegExp(`"${route}"`), `NAVA should not list ${route}`);
    assert.doesNotMatch(katViews, new RegExp(`"${route}"`), `KAT_VIEWS should not list ${route}`);
    assert.doesNotMatch(cmdPalette, new RegExp(`"${route}"`), `CommandPalette should not list ${route}`);
  }

  assert.match(indexHtml, /view==="sablonlar"&&!catalogPending&&html`[\s\S]*<\$\{(?:Lazy)?DesignLibrary\} onUse=\$\{useTemplate\}\/>`/);
  assert.match(indexHtml, /view==="baglantilar"&&html`[\s\S]*<\$\{AdapterLibrary\} embedded=\$\{true\}/);
  assert.doesNotMatch(indexHtml, /view==="(?:bagdastiricilar|tasarim-kutuphanesi|dunya|olustur|paketler|ai-destek|siparislerim|plan|kategori|liste|kuyruk)"/);
  assert.match(galleryJs, /function AdapterLibrary\(\{[^}]*embedded=false[^}]*\}\)/);
  assert.match(galleryJs, /\$\{!embedded&&html`<\$\{CollectionNav\} page="bagdastiricilar"/);
  assert.doesNotMatch(storeProJs, /navigate\("paketler"\)/);
});

test("v9.52.4 dead v1/v2 components removed, AdminOrders deps kept, HomePage sv-more is lazy, and all JS parses", () => {
  const wsJs = read("spectrum/seven-workspace.js");
  const pagesJs = read("spectrum/seven-pages.js");
  const catalogJs = read("spectrum/seven-catalog.js");
  const galleryJs = read("catalog/gallery.js");
  const storeProJs = read("spectrum/store-pro.js");

  for (const [name, src] of [
    ["seven-workspace.js", wsJs],
    ["seven-pages.js", pagesJs],
    ["seven-catalog.js", catalogJs],
    ["gallery.js", galleryJs],
    ["store-pro.js", storeProJs],
  ]) {
    assert.doesNotThrow(() => new vm.Script(src, { filename: name }), `${name} must parse cleanly`);
  }

  assert.doesNotMatch(wsJs, /function (?:Categories|SavedView|Builds|StoreCard|StoreHome|StoreCat|Packages|AiGuide|Wizard|MyOrders|Strategy)\(/);
  for (const dep of ["const TIERS=", "const AI_ADDONS=", "const ORDER_ST=", "function orderText("]) {
    assert.ok(wsJs.includes(dep), `AdminOrders dependency ${dep} must stay`);
  }

  assert.match(pagesJs, /<details class="sv-more" open=\$\{moreToolsOpen\} onToggle=/);
  assert.match(pagesJs, /\$\{moreToolsOpen&&html`\$\{memoQuickDock\}/);
  assert.match(pagesJs, /HomeBriefingStrip/);
  assert.doesNotMatch(pagesJs, /<details class="sv-more"[\s\S]*?(?:StudioFlowStage|AwardWebShowcase|AppUiUxDiscoveryHub|home-reference-cards)/);
  assert.equal(fs.existsSync(new URL("kurumsal/gizlilik.html", root)), true);
  assert.equal(fs.existsSync(new URL("yasal/index.html", root)), true);
});
