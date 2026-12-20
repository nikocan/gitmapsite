import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, root), "utf8");
const exists = (p) => fs.existsSync(new URL(p, root));

test("v9.52.3 dead files and directories are removed", () => {
  for (const rel of [
    "spectrum/envato-showcase.js",
    "spectrum/envato-showcase.css",
    "spectrum/mobile-lab.js",
    "spectrum/design-canvas.js",
    "spectrum/design-canvas.css",
    "spectrum/web-reference.js",
    "spectrum/web-reference.css",
    "spectrum/opening-field.js",
    "spectrum/opening-field.css",
    "spectrum/idea-factory-coach.js",
    "spectrum/idea-factory-coach.css",
    "server/chatgpt-plan.mjs",
    "server/anthropic.mjs",
    "catalog/sector-studio",
    "catalog/tr-skills",
    "brand/film/squirrel-and-bee.jpg",
    "brand/bee.svg",
    "brand/gitmapp-agent.svg",
    "brand/design-system/components.css",
  ]) {
    assert.equal(exists(rel), false, `${rel} should be removed`);
  }
  assert.equal(exists("spectrum/home-3d.css"), true, "home-3d.css is still active");
  assert.equal(exists("skills/core-playbooks.js"), true, "core-playbooks.js is imported by server modules");
  assert.equal(exists("spectrum/mobile-transfer.js"), true, "mobile-transfer.js preserves QR/phone transfer");
});

test("v9.52.3 index.html removes dead tags, sector-template loader, and GMMobileLab.Shelf", () => {
  const indexHtml = read("index.html");
  assert.match(indexHtml, /const VERSION="9\.(?:5[2-9]|[6-9]\d)\.\d+";/);
  assert.match(indexHtml, /src="spectrum\/mobile-transfer\.js\?v=9\.(?:5[2-9]|[6-9]\d)\.\d+"/);
  assert.match(indexHtml, /GMMobileLab\.Mobile/);
  assert.doesNotMatch(indexHtml, /GMMobileLab\.Shelf/);
  assert.doesNotMatch(indexHtml, /<(?:script|link)\b[^>]*mobile-lab\.js/i);
  assert.doesNotMatch(indexHtml, /<(?:script|link)\b[^>]*envato-showcase/i);
  assert.doesNotMatch(indexHtml, /GitmappEnvatoShowcase|MobileAppShowcase/);
  assert.doesNotMatch(indexHtml, /<(?:script|link)\b[^>]*opening-field/i);
  assert.doesNotMatch(indexHtml, /<(?:script|link)\b[^>]*idea-factory-coach/i);
  assert.doesNotMatch(indexHtml, /<(?:script|link)\b[^>]*skills\/core-playbooks\.js/i);
  assert.doesNotMatch(indexHtml, /import\([^)]*sector-studio/);
});

test("v9.52.3 design-library is curated to 10 distinct layout archetypes with matching covers", async () => {
  const { designExamples, shelves } = await import("../catalog/design-library/data.js");
  assert.equal(shelves.length, 10);
  assert.equal(designExamples.length, 10);
  assert.equal(new Set(designExamples.map((e) => e.layout)).size, 10);
  const coversDir = new URL("catalog/design-library/covers/", root);
  const coverFiles = fs.readdirSync(coversDir).filter((f) => f.endsWith(".webp"));
  assert.equal(coverFiles.length, 10);
  for (const example of designExamples) {
    assert.ok(fs.existsSync(path.join(coversDir.pathname, example.id + ".webp")), example.id);
  }
  const libJs = read("catalog/design-library/library.js");
  assert.doesNotMatch(libJs, /<span>100<\/span>/);
  assert.match(libJs, /bundle\?\.designExamples\?\.length\|\|10/);
});

test("v9.52.3 studio-seven, seven-tools, seven-catalog, seven-workspace, and field-sales are clean and valid JS", () => {
  const studioSeven = read("spectrum/studio-seven.js");
  const sevenTools = read("spectrum/seven-tools.js");
  const sevenCatalog = read("spectrum/seven-catalog.js");
  const sevenWorkspace = read("spectrum/seven-workspace.js");
  const fieldSales = read("spectrum/field-sales.js");
  const sevenPages = read("spectrum/seven-pages.js");
  const mobileTransfer = read("spectrum/mobile-transfer.js");

  for (const [name, src] of [
    ["studio-seven.js", studioSeven],
    ["seven-tools.js", sevenTools],
    ["seven-catalog.js", sevenCatalog],
    ["seven-workspace.js", sevenWorkspace],
    ["field-sales.js", fieldSales],
    ["seven-pages.js", sevenPages],
    ["mobile-transfer.js", mobileTransfer],
  ]) {
    assert.doesNotThrow(() => new vm.Script(src, { filename: name }), `${name} should parse cleanly`);
  }

  assert.doesNotMatch(studioSeven, /sector-studio|sectorEntry|Penelope Care|"ChatGPT"|"Ödüllüler"/);
  assert.doesNotMatch(sevenTools, /specs\.length\*300|activeSpec\?300:|button\(s\.id,s\.l,300\)/);
  assert.doesNotMatch(sevenCatalog, /function (PublishPanel|PublishDrawer|EdCard|OpeningField|AutomationWishes|SectorStudioShelf)\b/);
  assert.doesNotMatch(sevenCatalog, /<\$?\{(?:SectorStudioShelf|AutomationWishes)\}/);
  assert.doesNotMatch(sevenWorkspace, /function (Settings|TemplatePricingEditor)\(|const FREE_STARTS=/);
  assert.doesNotMatch(sevenPages, /catalog\/sector-studio/);
  assert.doesNotMatch(fieldSales, /Ekran Paylaşımı İste|Canlı Dinleme İste/);
});
