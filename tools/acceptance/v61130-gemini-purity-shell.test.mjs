import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("v6.113.0 scripts parse cleanly without syntax errors", () => {
  const indexHtml = read("index.html");
  const lines = indexHtml.split("\n");
  const start = lines.findIndex((l) => l.trim() === "<script>");
  const end = lines.findLastIndex((l) => l.trim() === "</script>");
  assert.ok(start > 0 && end > start, "main inline script boundaries found");
  new vm.Script(lines.slice(start + 1, end).join("\n"), { filename: "index.html:main" });

  const drawerJs = read("spectrum/top-menu-drawer.js");
  new vm.Script(drawerJs, { filename: "spectrum/top-menu-drawer.js" });
});

test("v6.113.0 Studio, CodeAgent, and Copilot prompt areas contain zero glued strips/bars", () => {
  const html = read("index.html");

  const promptStart = html.indexOf("const prompt=(starting=false)=>{");
  const promptEnd = html.indexOf("const studioSettings=()=>null;", promptStart);
  assert.ok(promptStart > 0 && promptEnd > promptStart, "Studio prompt() block exists");
  const promptBody = html.slice(promptStart, promptEnd);

  assert.equal(promptBody.includes("<${WorkspaceOriginStrip}"), false, "no WorkspaceOriginStrip in prompt()");
  assert.equal(promptBody.includes("<${PromptBlueprintBar}"), false, "no PromptBlueprintBar in prompt()");
  assert.equal(promptBody.includes("<${ExecutionPolicyPill}"), false, "no ExecutionPolicyPill in prompt()");
  assert.equal(promptBody.includes('id="composer-request-info"'), false, "no #composer-request-info in prompt()");
  assert.equal(promptBody.includes('class="gbar composer-controls"'), false, "no .gbar.composer-controls in prompt()");
  assert.equal(promptBody.includes('type="file"'), true, "hidden file inputs remain inside prompt()");

  const wsInStart = html.indexOf('<div class=${"ws-in"+(editing?" design-composer":"")}>');
  const wsInEnd = html.indexOf("</aside>", wsInStart);
  assert.ok(wsInStart > 0 && wsInEnd > wsInStart, ".ws-in container exists");
  const wsInSegment = html.slice(wsInStart, html.indexOf("<//>", wsInStart));
  assert.equal(wsInSegment.includes("${workspaceFlow()}"), false, "workspaceFlow not glued inside .ws-in");
  assert.equal(wsInSegment.includes('class="nx-sugg"'), false, ".nx-sugg not glued inside .ws-in");
  assert.equal(wsInSegment.includes('class="sugg"'), false, ".sugg not glued inside .ws-in");
  assert.equal(wsInSegment.includes("${escCard()}"), false, "escCard not glued inside .ws-in");
  assert.equal(wsInSegment.includes('class="picked"'), false, "picked strip not glued inside .ws-in");
  assert.equal(wsInSegment.includes('class="notes-bar"'), false, "notes-bar not glued inside .ws-in");

  assert.equal(html.includes('class="ka-row composer-controls"'), false, "CodeAgent has no .ka-row.composer-controls");
  const scriptHtml = html.slice(html.indexOf("<script>"));
  assert.equal(scriptHtml.includes("cp-sync-strip"), false, "Copilot script renders no .cp-sync-strip");
});

test("v6.113.0 shell defaults compact rail, provides rail avatar + top menu bar + TopWorkspaceDrawer", () => {
  const html = read("index.html");
  assert.match(html, /const \[savedCompact,setCompact\]=useState\(\(\)=>LS\.get\("sidebarClosed",true\)\)/);
  assert.match(html, /class="cc-tg gm-rail-brand"/);
  assert.match(html, /class=\$\{rail\?"cc-tg gm-rail-avatar":"cc-me"\}/);
  assert.match(html, /class=\$\{"gm-top-menu-btn"\+\(topMenuOpen\?" is-open":""\)\}/);
  assert.match(html, /class="gm-top-tabs"/);
  assert.match(html, /<\$\{TopWorkspaceDrawer\}/);
  assert.equal(html.includes("home-reference-side-art"), false, "no divergent Home sidebar art panel");
  // v9.28.0 Stüdyo v3: genişletilmiş yan menü modül listesini (AntigravitySidebarQuickNav) bilerek gösterir.
  assert.match(html, /<\$\{AntigravitySidebarQuickNav\} activeView=\$\{view\}[^>]*onGo=/);

  const workbench = read("spectrum/antigravity-workbench.js");
  assert.match(workbench, /\bWorkspaceOriginStrip\b/);
  assert.match(workbench, /\bPromptBlueprintBar\b/);
});

test("v6.113.0 gemini-purity.css loads last and obeys CLAUDE.md/K2b shell hygiene rules", () => {
  const html = read("index.html");
  const headHtml = html.slice(0, html.indexOf("<script>"));
  const searchCssIdx = headHtml.indexOf("spectrum/search-fields.css");
  const purityCssIdx = headHtml.indexOf("spectrum/gemini-purity.css");
  assert.ok(searchCssIdx > 0 && purityCssIdx > searchCssIdx, "gemini-purity.css loads after search-fields.css");

  const lastStylesheet = [...headHtml.matchAll(/<link[^>]*rel="stylesheet"[^>]*>/gi)].at(-1)?.[0] || "";
  assert.match(lastStylesheet, /spectrum\/gemini-purity\.css/, "gemini-purity.css is the very last stylesheet");

  const css = read("spectrum/gemini-purity.css");
  assert.equal(/\biframe\b/i.test(css), false, "zero iframe rules in gemini-purity.css");
  assert.equal(/border-(?:left|inline-start)(?:-width)?\s*:\s*[2-9](?:\.\d+)?px/i.test(css), false, "zero side accent >= 2px");
  assert.equal(/100vh/i.test(css), false, "uses --app-h rather than 100vh");
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});
