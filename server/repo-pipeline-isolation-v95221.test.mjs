import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const read = (rel) => readFileSync(join(ROOT, rel), "utf8");

describe("v9.52.21 repo-pipeline isolation & Code Agent handoff", () => {
  it("keeps modified client scripts syntactically valid", () => {
    for (const rel of [
      "spectrum/repo-pipeline.js",
      "spectrum/seven-studio.js",
      "spectrum/seven-pages.js",
    ]) {
      const src = read(rel);
      assert.doesNotThrow(() => new Function(src), `syntax error in ${rel}`);
    }
  });

  it("gates effectiveHtml and Studio transfer when switching to a different repo without preview", () => {
    const src = read("spectrum/repo-pipeline.js");
    assert.match(src, /onOpenCodeAgent/);
    assert.match(src, /const \[previewErr, setPreviewErr\] = useState\(""\);/);
    assert.match(src, /const isDifferentRepo = Boolean\(normRepo\(targetRepoFull\) && normRepo\(targetRepoFull\) !== normRepo\(initialRepo\)\);/);
    assert.match(src, /const effectiveHtml = targetRepoFull\s*\?\s*\(previewRes\?\.html \|\| \(!isDifferentRepo \? activeHtml : ""\)\)/);
    assert.match(src, /const blockedWithoutPreview = Boolean\(isDifferentRepo && !effectiveHtml\);/);

    // injectConnector and generateDesktopPackage must use effectiveHtml, not raw activeHtml fallback
    const injectBlock = src.slice(src.indexOf("async function injectConnector"), src.indexOf("async function generateDesktopPackage"));
    assert.match(injectBlock, /const htmlToUse = effectiveHtml;/);
    assert.doesNotMatch(injectBlock, /previewRes\?\.html \|\| activeHtml/);

    const desktopBlock = src.slice(src.indexOf("async function generateDesktopPackage"), src.indexOf("function downloadDesktopZip"));
    assert.match(desktopBlock, /const htmlToUse = effectiveHtml;/);
    assert.doesNotMatch(desktopBlock, /previewRes\?\.html \|\| activeHtml/);

    // sendToStudio must guard blockedWithoutPreview and pass isolation flags
    const sendBlock = src.slice(src.indexOf("function sendToStudio"), src.indexOf("const filteredRepos"));
    assert.match(sendBlock, /if \(blockedWithoutPreview\)/);
    assert.match(sendBlock, /html:\s*effectiveHtml/);
    assert.match(sendBlock, /isRepoSwitch:\s*isDifferentRepo/);
    assert.match(sendBlock, /isMultiFileServerRepo:/);

    // Conversion buttons must appear on previewErr, and Code Agent button must be wired
    assert.match(src, /previewErr && analysis\.repo\.kind !== "none"/);
    assert.match(src, /Kod Ajanı'nda Aç/);
    assert.match(src, /disabled=\$\{!steps\.length \|\| blockedWithoutPreview\}/);
    assert.match(src, /aria-label="Depodaki başka bir HTML sayfasını seç"/);
  });

  it("isolates repo switch in seven-studio.js via switchProject and resets game kind", () => {
    const src = read("spectrum/seven-studio.js");
    const fnStart = src.indexOf("function applyRepoPipelinePlan(");
    assert.ok(fnStart > -1, "applyRepoPipelinePlan must exist");
    const fnBlock = src.slice(fnStart, src.indexOf("function editCommit(", fnStart));

    assert.match(fnBlock, /if\(switchingRepo&&!nextHtml\)\{/);
    assert.match(fnBlock, /switchProject\(nextProject\)/);
    assert.match(fnBlock, /prefsRef\.current\.kind==="game"/);
    assert.match(fnBlock, /const nextKey=analysisKey\(studioScope\(account,nextProject\),nextChatId\);/);
    assert.match(fnBlock, /\},nextKey\);/);

    // Pass onOpenCodeAgent to RepoPipelineWorkbench
    assert.match(src, /onOpenCodeAgent=\$\{\(repoFull,branchName\)=>\{[\s\S]{0,220}gm:codeAgentWantRepo[\s\S]{0,120}go\("kod-ajani"\)/);
  });

  it("consumes gm:codeAgentWantRepo inside CodeAgent in seven-pages.js", () => {
    const src = read("spectrum/seven-pages.js");
    const caStart = src.indexOf("function CodeAgent(");
    assert.ok(caStart > -1, "CodeAgent must exist");
    const caBlock = src.slice(caStart, caStart + 3500);
    assert.match(caBlock, /sessionStorage\.getItem\("gm:codeAgentWantRepo"\)/);
    assert.match(caBlock, /sessionStorage\.removeItem\("gm:codeAgentWantRepo"\)/);
    assert.match(caBlock, /setForm\(\{repo:want\.repo,branch:want\.branch\|\|"main"/);
  });

  it("uses subtle border without thick left accent bar in repo-pipeline.css", () => {
    const css = read("spectrum/repo-pipeline.css");
    assert.match(css, /\.gm-rp-workflow-box\s*\{/);
    assert.match(css, /\.gm-rp-preview-err\s*\{/);
    assert.doesNotMatch(css, /border-left\s*:\s*[2-9]px/);
  });

  it("bumps VERSION, CHANGELOG, and all four asset query strings to 9.52.21", () => {
    const idx = read("index.html");
    assert.match(idx, /const VERSION="9\.52\.21";/);
    assert.match(idx, /const CHANGELOG=\[\s*\{v:"9\.52\.21",date:"2026-12-20",items:\[/);
    assert.match(idx, /spectrum\/repo-pipeline\.css\?v=9\.52\.21/);
    assert.match(idx, /spectrum\/repo-pipeline\.js\?v=9\.52\.21/);
    assert.match(idx, /spectrum\/seven-studio\.js\?v=9\.52\.21/);
    assert.match(idx, /spectrum\/seven-pages\.js\?v=9\.52\.21/);
  });
});
