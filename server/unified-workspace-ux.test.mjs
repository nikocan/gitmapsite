import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("Dot stepper uses .gm-dot-step instead of colliding .gm-dot-stage", () => {
 const dotJs = read("spectrum/dot.js");
 const dotCss = read("spectrum/dot.css");

 assert.match(dotJs, /class=\$\{"gm-dot-step"/, "dot.js stepper buttons must use .gm-dot-step");
 assert.doesNotMatch(
  dotJs,
  /class=\$\{"gm-dot-stage"/,
  "dot.js stepper buttons must not reuse .gm-dot-stage from dot-stage.css"
 );
 assert.match(dotJs, /aria-current=\$\{stageIdx\s*===\s*n\s*\?\s*"step"\s*:\s*undefined\}/, "active stepper button should expose aria-current=step");
 assert.match(dotCss, /\.gm-dot-step\s*\{[\s\S]*?height:\s*30px;/, "dot.css must lock .gm-dot-step height to a single compact row");
 assert.match(dotCss, /\.gm-dot-stages\s*\{[\s\S]*?flex:\s*none;/, ".gm-dot-stages must not flex-grow over the Dot log");
});

test("Docked Dot reserves non-overlapping split width and auto-collapses tablet sidebar", () => {
 const dotJs = read("spectrum/dot.js");
 const dotCss = read("spectrum/dot.css");

 assert.match(dotJs, /dataset\.gmDotDocked\s*=\s*"1"/, "dot.js must mark root dataset.gmDotDocked when docked");
 assert.match(dotJs, /new CustomEvent\("gm:right-panel-state"/, "dot.js must notify tablet sidebar via gm:right-panel-state");
 assert.match(
  dotCss,
  /:root\[data-gm-dot-docked="1"\]\s+\.app\.work-shell\s*\{[\s\S]*?padding-inline-end:\s*var\(--gm-dot-dock-w\)/,
  "dot.css must shift .app.work-shell with padding-inline-end instead of overlapping it"
 );
});

test("Studio prompt composer uses container queries to prevent action pill overlap", () => {
 const dnaCss = read("spectrum/antigravity-dna.css");

 assert.match(dnaCss, /container-type:\s*inline-size;/, "prompt editor must declare an inline-size container");
 assert.match(dnaCss, /container-name:\s*promptbox;/, "prompt editor must name its container promptbox");
 assert.match(dnaCss, /@container\s+promptbox\s*\(max-width:\s*470px\)/, "compact promptbox breakpoint must exist");
 assert.match(dnaCss, /@container\s+promptbox\s*\(max-width:\s*380px\)/, "stacked promptbox fallback breakpoint must exist");
 assert.match(dnaCss, /\.gm-ws-empty-stage\s*\{/, "empty Studio stage styles must be defined");
});

test("Empty Studio renders goal cards and starter guide without blank void", () => {
 const html = read("index.html") + "\n" + read("spectrum/seven-studio.js");

 const vMatch = html.match(/const VERSION="(\d+)\.(\d+)\.(\d+)";/);
 assert.ok(vMatch, "index.html VERSION must be defined");
 const [maj, min, pat] = vMatch.slice(1).map(Number);
 assert.ok(maj > 6 || (maj === 6 && (min > 101 || (min === 101 && pat >= 0))), "index.html VERSION must be >= 6.101.0");
 assert.match(html, /\{v:"6\.101\.0",/, "CHANGELOG must retain v6.101.0 release notes");
 assert.match(html, /const emptyStageGuide=\(compact=false\)=>/, "emptyStageGuide helper must be defined in Studio");
 assert.match(html, /class="gm-start-mode-pills"/, "studio-room-start must render clean Gemini start mode pills");
 assert.match(
  html,
  /\$\{!st\.msgs\.length&&!busy&&!st\.html&&!todo&&!plan&&emptyStageGuide\(false\)\}/,
  "empty active .ws-msgs must render full emptyStageGuide instead of a blank void"
 );
});
