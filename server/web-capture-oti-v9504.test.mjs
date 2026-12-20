import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import {
  DOT_TOOL_CATALOG,
  buildDotSystemContext,
  buildDotSovereignPrompt,
  parseSovereignReply
} from "./dot-brain.mjs";

const read = (rel) => readFileSync(new URL("../" + rel, import.meta.url), "utf8");

test("v9.50.4 universal soft-keyboard viewport lock covers right panel, fullscreen, SideChat, Oti, and modals", () => {
  const mobCss = read("spectrum/mobile-workspace.css");
  const otiCss = read("spectrum/oti.css");
  const wsJs = read("spectrum/seven-workspace.js");
  const rwpJs = read("spectrum/right-web-panel.js");

  assert.match(wsJs, /root\.style\.setProperty\("--kb-h"/);
  assert.match(wsJs, /\.gm-side-chat/);
  assert.match(mobCss, /html\.kb-open \.ag-right-panel\.open\.fullscreen/);
  assert.match(mobCss, /html\.kb-open \.oti-conversation/);
  assert.match(mobCss, /html\.kb-open \.ag-right-panel\.open \.gm-sc-composer/);
  assert.match(mobCss, /html\.kb-open dialog\[open\]/);
  assert.match(otiCss, /html\.kb-open \.work-shell \.ag-right-panel\.open/);
  assert.match(rwpJs, /e\.isComposing \|\| e\.keyCode === 229/);
  assert.match(rwpJs, /GitmappViewportSync/);
});

test("v9.50.4 refined resize handle and clean header size controls replace loud pink pill", () => {
  const rwpCss = read("spectrum/right-web-panel.css");
  const tgCss = read("spectrum/touch-gestures.css");
  const tgJs = read("spectrum/touch-gestures.js");
  const rwpJs = read("spectrum/right-web-panel.js");

  assert.match(rwpCss, /\.ag-right-panel\.fullscreen \.ag-resize-handle \{display:none!important\}/);
  assert.match(tgCss, /\.ag-right-panel\.fullscreen \.ag-resize-handle \{display:none!important\}/);
  assert.match(tgCss, /\.ag-resize-handle::after\s*\{[^}]*width:3px;[^}]*opacity:\.45;/);
  assert.doesNotMatch(tgJs, /← Geniş Odak/);
  assert.match(rwpJs, /class="ag-rp-size-group is-wide-only"/);
  assert.match(rwpJs, />Yarım</);
  assert.match(rwpJs, />Geniş</);
  assert.match(rwpJs, />Tam</);
  assert.match(rwpJs, /class="ag-rp-ib ag-rp-close"/);
});

test("v9.50.4 Web Yakalama has clear button, history dropdown, primary Yakala button, hub modes, GitHub inspector, and always-visible Studio tab", () => {
  const rwpJs = read("spectrum/right-web-panel.js");
  const rwpCss = read("spectrum/right-web-panel.css");
  const studioJs = read("spectrum/seven-studio.js");
  const html = read("index.html");

  assert.match(rwpJs, /class="ag-omni-clear"/);
  assert.match(rwpJs, /class="ag-omni-dropdown"/);
  assert.match(rwpJs, /class="ag-capture-primary-btn"/);
  assert.match(rwpJs, /class="ag-research-bar"/);
  assert.match(rwpJs, /class="gm-web-results ag-gh-inspector"/);
  assert.match(rwpJs, /class="gm-web-results ag-capture-tray"/);
  assert.match(rwpJs, /window\.GitmappCaptureStore = createCaptureStore\(\)/);
  assert.match(rwpJs, /\.slice\(0, 20\)/);
  assert.match(rwpCss, /\.ag-omni-dropdown\s*\{/);
  assert.match(rwpCss, /\.ag-research-bar\s*\{/);
  // Studio tab is always rendered, not gated behind outputTab==="web"
  assert.doesNotMatch(studioJs, /\$\{outputTab==="web"&&html`<button type="button" role="tab" id="studio-tab-web"/);
  assert.match(studioJs, /<button type="button" role="tab" id="studio-tab-web"/);
  assert.match(studioJs, /gm-studio-cap-pill/);
  assert.match(studioJs, /gm:captures-changed/);
  assert.match(html, /gm:open-web-capture/);
});

test("v9.50.4 Oti brain knows Web & GitHub Yakalama tools, researchCaptures, and new uiActions", () => {
  const names = DOT_TOOL_CATALOG.map((t) => t.name);
  for (const toolName of ["web_ara", "github_arastir", "gorsel_ara", "yakala_ve_aktar", "yakalananlari_oku"]) {
    assert.ok(names.includes(toolName), `missing tool ${toolName}`);
  }

  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE research_captures (
    id TEXT PRIMARY KEY, user_id TEXT, kind TEXT, title TEXT, url TEXT, repo TEXT, file_path TEXT, summary TEXT, image_url TEXT, payload_json TEXT, source_surface TEXT, created_at INTEGER
  )`);
  db.prepare("INSERT INTO research_captures VALUES ('c1','u1','github_repo','vercel/next.js','https://github.com/vercel/next.js','vercel/next.js','','React framework','','{}','web_panel',1000)").run();

  const ctx = buildDotSystemContext({
    db,
    user: { id: "u1" },
    researchCaptures: [{ id: "tmp1", kind: "image", title: "Hero Shot", imageUrl: "https://cdn.example.org/hero.jpg" }]
  });
  assert.equal(ctx.researchCaptures.length, 2);
  assert.equal(ctx.researchCaptures[0].title, "Hero Shot");
  assert.equal(ctx.researchCaptures[1].repo, "vercel/next.js");

  const voicePrompt = buildDotSovereignPrompt({ channel: "voice", timing: "test", context: ctx });
  const textPrompt = buildDotSovereignPrompt({ channel: "text", timing: "test", context: ctx });
  assert.match(voicePrompt, /github_arastir/);
  assert.match(voicePrompt, /gorsel_ara/);
  assert.match(voicePrompt, /researchCaptures/);
  assert.match(textPrompt, /WEB & GITHUB YAKALAMA MODÜLÜ/);
  assert.match(textPrompt, /open_web_capture/);

  const parsed = parseSovereignReply(JSON.stringify({
    reply: "Araştırmayı açıyorum.",
    tone: "aciklayici",
    webSearch: { query: "react dashboard", mode: "github", autoPreview: true },
    uiActions: [
      { type: "open_web_capture", mode: "tray", label: "Sepet" },
      { type: "github_research", repo: "vercel/next.js", path: "README.md" },
      { type: "image_research", query: "modern mimari" },
      { type: "capture_to_studio", kind: "site", prompt: "Referanslardan site kur" }
    ]
  }));
  assert.equal(parsed.webSearch.mode, "github");
  assert.equal(parsed.uiActions.length, 3);
  assert.equal(parsed.uiActions[0].mode, "tray");
  assert.equal(parsed.uiActions[1].repo, "vercel/next.js");
  assert.equal(parsed.uiActions[2].type, "image_research");

  const parsed2 = parseSovereignReply(JSON.stringify({
    reply: "Stüdyo’ya aktarıyorum.",
    tone: "aciklayici",
    uiActions: [
      { type: "capture_to_studio", kind: "site", prompt: "Referanslardan site kur" }
    ]
  }));
  assert.equal(parsed2.uiActions.length, 1);
  assert.equal(parsed2.uiActions[0].kind, "site");

  // JS syntax sanity checks for edited client scripts
  for (const rel of [
    "spectrum/seven-workspace.js",
    "spectrum/touch-gestures.js",
    "spectrum/right-web-panel.js",
    "spectrum/seven-studio.js",
    "spectrum/dot-bridge.js",
    "spectrum/dot.js"
  ]) {
    new Function(read(rel));
  }
});

test("v9.50.6 VERSION and CHANGELOG match and bust caches on edited assets", () => {
  const html = read("index.html");
  assert.match(html, /const VERSION="9\.(?:50\.[6-9]|50\.\d{2,}|[5-9]\d\.\d+)";/);
  assert.match(html, /\{v:"9\.50\.6",date:"2026-12-20",items:\[/);
  for (const asset of [
    "spectrum/mobile-workspace.css",
    "spectrum/right-web-panel.css",
    "spectrum/right-web-panel.js",
    "spectrum/touch-gestures.css",
    "spectrum/touch-gestures.js",
    "spectrum/oti.css",
    "spectrum/seven-workspace.js",
    "spectrum/seven-studio.js",
    "spectrum/dot.js",
    "spectrum/dot-bridge.js"
  ]) {
    assert.match(html, new RegExp(asset.replace(/\./g, "\\.") + "\\?v=9\\.(?:50\\.[6-9]|50\\.\\d{2,}|5[1-9]\\.\\d+|[6-9]\\d\\.\\d+)"), `Missing ?v>=9.50.6 on ${asset}`);
  }
});
