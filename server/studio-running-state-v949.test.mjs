import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (rel) => readFileSync(new URL("../" + rel, import.meta.url), "utf8");

test("v9.49.3 Stüdyo bayat running durumu normalleştirilir ve canlı yürütmeye bağlanır", () => {
  const studio = read("spectrum/seven-studio.js");
  assert.match(studio, /const restoreStudioMsgs=list=>/);
  assert.match(studio, /msgs:restoreStudioMsgs\(v\.msgs\)/);
  assert.match(studio, /msgs:restoreStudioMsgs\(history\)/);
  assert.match(studio, /pending:true,secs:m\.log\.secs\|\|0/);
  assert.match(studio, /cut:true,secs:m\.log\.secs\|\|0/);
  assert.match(studio, /\[scope,auth\.user\?\.id,health\?\.ok\]/);
  assert.match(studio, /const liveRun=busy\|\|!!abortRef\.current\|\|!!jobRef\.current;return a\.log\.running&&liveRun\?"run"/);
  assert.match(studio, /<\$\{WorkLog\} log=\$\{m\.log\} active=\$\{busy\|\|!!abortRef\.current\|\|!!jobRef\.current\}/);

  const tools = read("spectrum/seven-tools.js");
  assert.match(tools, /function WorkLog\(\{[^}]*active=null\}\)/);
  assert.match(tools, /const isRunning=!!log\.running&&\(active===null\|\|!!active\);/);
  assert.match(tools, /const effectiveLog=isRunning===!!log\.running\?log:\{\.\.\.log,running:false,cut:true\};/);
  assert.match(tools, /<span class=\$\{"sf-orb"\+\(isRunning\?" is-running":""\)\}/);
});

test("v9.49.3 Kod Ajanı ve Copilot PromptControls ile hata polling koruması", () => {
  const pages = read("spectrum/seven-pages.js");
  assert.match(pages, /let stop=false,after=0,errCount=0;/);
  assert.match(pages, /e\?\.status===401\|\|e\?\.status===403\|\|e\?\.status===404\|\|\+\+errCount>=5/);
  assert.match(pages, /status:"interrupted",cancelRequested:false/);
  assert.match(pages, /busy=\$\{running\} onStop=\$\{cancel\} stopLabel="Görevi durdur" sendLabel="Görevi başlat"/);
  assert.match(pages, /busy=\$\{busy\} dockStop=\$\{!voice&&!!t\.trim\(\)\} queueable=\$\{true\}/);
});

test("v9.49.3 Renk tokenları, çift halka kaldırma, reduced-motion ve açık tema seçicileri", () => {
  const composerCss = read("catalog/prompt-composer.css");
  assert.match(composerCss, /\.prompt-send-ring\s*\{[^}]*inset:0;[^}]*border:2px solid var\(--spectrum-line\);/);

  const otiCss = read("spectrum/oti.css");
  assert.match(otiCss, /\.reasoning-studio\[data-work-state=failed\] \.sf-orb\s*\{\s*color:\s*var\(--spectrum-state-failed,\s*#eb8475\);/);
  assert.doesNotMatch(otiCss, /\.reasoning-studio\[data-work-state=failed\] \.sf-orb\s*\{\s*color:\s*#e09145;/);
  assert.match(otiCss, /@media \(prefers-reduced-motion: reduce\)[\s\S]*progress\.sf-ring\s*\{\s*animation:\s*none !important;/);
  assert.match(otiCss, /\.rs-progress\.sf-progress:indeterminate::-moz-progress-bar\s*\{\s*animation:\s*none !important;\s*\}/);

  const sereneCss = read("spectrum/serene-studio.css");
  assert.doesNotMatch(sereneCss, /rgba\(59,\s*130,\s*246,\s*0\.90\)/);
  assert.doesNotMatch(sereneCss, /rgba\(147,\s*197,\s*253,\s*0\.58\)/);
  assert.match(sereneCss, /background:\s*var\(--spectrum-button-primary,\s*#f2f1ed\)\s*!important;/);
  assert.match(sereneCss, /background:\s*var\(--spectrum-raised,\s*#201f1c\)\s*!important;/);
  assert.match(sereneCss, /\.gm-studio-live-dock\s*\{[^}]*border:\s*1px solid var\(--spectrum-line\);/);
  assert.doesNotMatch(sereneCss, /\.gm-studio-live-dock\s*\{[^}]*rgba\(15,\s*23,\s*42,\s*0\.62\)/);

  const v3Css = read("spectrum/studio-v3.css");
  assert.match(v3Css, /:is\(html\.light,\s*html\[data-theme="light"\],\s*html\[data-appearance="light"\]\) #root \.app\.work-shell\s*\{/);
  assert.match(v3Css, /:is\(html\.light,\s*html\[data-theme="light"\],\s*html\[data-appearance="light"\]\):has\(\.app\.work-shell\) body\s*\{/);

  const designMd = read("DESIGN.md");
  assert.match(designMd, /`#111110`/);
  assert.match(designMd, /`#e09145`/);
});

test("v9.50.1 index.html sürüm ve cache-buster bilgileri güncel", () => {
  const html = read("index.html");
  assert.match(html, /const VERSION="9\.50\.1";/);
  assert.match(html, /\{v:"9\.50\.1",date:"2026-12-20",items:\[/);
  for (const asset of [
    "catalog/prompt-composer.css",
    "spectrum/oti.css",
    "spectrum/serene-studio.css",
    "spectrum/studio-v3.css",
    "spectrum/seven-tools.js",
    "spectrum/seven-studio.js",
    "spectrum/seven-pages.js"
  ]) {
    const escaped = asset.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(html, new RegExp(`${escaped}\\?v=9\\.50\\.1`), `${asset} must use ?v=9.50.1`);
  }
});
