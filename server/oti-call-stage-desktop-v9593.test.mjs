// v9.59.3 (kullanıcı isteği, 21 Ara 2026): tam ekran görüşme sahnesi masaüstünde açılmaz;
// görüşme istemin üstündeki tek çubukta kalır, kontroller ve "Oti" etiketi yinelenmez.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = rel => readFileSync(new URL("../" + rel, import.meta.url), "utf8");
const dot = read("spectrum/dot.js");
const chrome = read("spectrum/antigravity-chrome.js");
const css = read("spectrum/oti-workspace.css");

test("tam ekran sahne yalnız telefonda açılır; her açılış yolu phoneStage ile korunur", () => {
  assert.match(dot, /const phoneStage = \(\) => [^\n]*max-width: 820px/);
  assert.match(dot, /useState\(\(\) => multiVoice && phoneStage\(\)\)/);
  assert.match(dot, /if \(openStage && phoneStage\(\)\) setLiveMode\(true\);/);
  assert.match(dot, /else if \(phoneStage\(\)\) setLiveMode\(true\);/);
  assert.match(dot, /act === "expand-panel"\) \{ setMinimized\?\.\(false\); if \(phoneStage\(\)\) setLiveMode\(true\); \}/);
  assert.match(dot, /onToggleExpand=\$\{phoneStage\(\) \? \(\) => setLiveMode\(v => !v\) : undefined\}/);
  // Korunmasız setLiveMode(true) kalmamalı.
  const unguarded = dot.split("\n").filter(line => /setLiveMode\(true\)/.test(line) && !/phoneStage\(\)/.test(line));
  assert.deepEqual(unguarded, []);
  assert.match(dot, /if \(!mq\.matches\) setLiveMode\(false\);/, "masaüstü genişliğine geçince sahneden çıkılır");
});

test("görüşme sürerken başlıkta mikrofon/hoparlör/Bitir yinelenmez; genel öneri çipleri yok", () => {
  assert.match(dot, /const headVoiceDocked = !liveMode && !canvasOpen && !!window\.__gmChrome\?\.LiveVoiceDock/);
  assert.match(dot, /\(callActive \|\| ready\) && !headVoiceDocked && html`<button type="button" class=\$\{"gm-dot-ib is-sm gm-dot-mute-btn"/);
  assert.match(dot, /\(callActive \|\| ready\) && !headVoiceDocked && html`<button type="button" class=\$\{"gm-dot-ib is-sm gm-dot-speaker-btn"/);
  assert.match(dot, /!liveMode && !live\?\.canStop && !headVoiceDocked && html`<button type="button" class=\$\{"gm-dot-quick-call"/);
  for (const chip of ["Uygulama planla", "Web sitesi tasarla", "Görsel üret"]) assert.ok(!dot.includes(`["${chip}"`), chip);
});

test("görüşme çubuğunda tek başına 'Oti' yazısı yok", () => {
  assert.match(chrome, /speakerName = "",/);
  assert.match(chrome, /\$\{speakerName && html`<strong class="ag-voice-name">/);
  assert.match(chrome, /"Yanıt veriyor…"/);
  assert.match(dot, /speakerName=""/);
  for (const rel of ["spectrum/seven-pages.js", "spectrum/seven-studio.js", "spectrum/dot.js"]) {
    assert.ok(!read(rel).includes('speakerName="Oti"'), rel);
  }
});

test("Otomatik kip çipi yeşil değil; aktif geliştirmeler ayırt edilir", () => {
  assert.doesNotMatch(css, /\.oti-policy-chip\[data-policy="auto"\]/);
  assert.match(dot, /const activeJobLabel = job =>/);
  assert.match(dot, /\$\{b\.branch\} · \$\{b\.appTitle \|\| "Proje"\}/);
});

test("activeJobLabel: etiketsiz işler türü ve saatiyle, gerçek etiketler aynen", async () => {
  const src = dot.match(/const ACTIVE_JOB_KINDS = [^\n]+\n  const activeJobLabel = job => \{[\s\S]*?\n  \};/)[0];
  const fn = new Function(src + "\nreturn activeJobLabel;")();
  assert.equal(fn({ label: "Yapılacaklar listesini düzenle" }), "Yapılacaklar listesini düzenle");
  const created = new Date(2026, 11, 21, 5, 12).getTime();
  assert.match(fn({ label: "Geliştirme çalışıyor", kind: "app", created }), /^Uygulama üretimi · 05[.:]12$/);
  assert.equal(fn({ kind: "bilinmeyen" }), "Geliştirme");
});
