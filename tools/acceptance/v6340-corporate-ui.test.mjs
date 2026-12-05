import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { check } from "../rules-check.mjs";

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");
const gitBefore = (rel, fallback) => {
  try {
    return execFileSync("git", ["show", `origin/main:${rel}`], { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  } catch {
    return fallback;
  }
};

test("kurumsal renk değişkenleri tokens.json ve tokens.css arasında uyumludur", () => {
  const tokens = JSON.parse(read("brand/design-system/tokens.json"));
  const colorMap = Object.fromEntries(tokens.color.tokens.map((t) => [t.name, t.value]));
  const css = read("brand/design-system/tokens.css");

  assert.equal(colorMap["chat-night-canvas"], "#0e1013");
  assert.equal(colorMap["clean-night-bg"], "#262624");
  assert.equal(colorMap["clean-day-bg"], "#faf9f5");
  for (const key of ["link-night", "link-day", "btn-primary-hover-night", "btn-primary-hover-day", "btn-danger-bg-night", "btn-danger-bg-day", "codex-stage-dot-night", "codex-stage-dot-day"]) {
    assert.ok(colorMap[key], `${key} tokens.json içinde tanımlı olmalı`);
    assert.ok(css.includes(`--${key}:`), `--${key} tokens.css içinde üretilmiş olmalı`);
  }
  assert.match(css, /--chat-night-canvas:\s*#0e1013;/);
  assert.match(css, /--clean-night-bg:\s*#262624;/);
  assert.match(css, /--clean-day-bg:\s*#faf9f5;/);
});

test("skills/business.js Claude Code, GitHub ve Gemini ekosistem paketlerini dışa aktarır", () => {
  const { businessSkills, businessSkillInstructions } = require(path.join(root, "skills/business.js"));
  const eco = businessSkills.filter((s) => ["ClaudeCode", "GitHub", "Gemini"].includes(s.group));
  assert.equal(eco.length, 18);
  assert.equal(eco.filter((s) => s.group === "ClaudeCode").length, 6);
  assert.equal(eco.filter((s) => s.group === "GitHub").length, 6);
  assert.equal(eco.filter((s) => s.group === "Gemini").length, 6);

  for (const skill of eco) {
    assert.ok(skill.check && skill.check.length > 15, `${skill.id} check ölçütü içermeli`);
    assert.ok(skill.example && skill.example.length > 15, `${skill.id} example içermeli`);
    assert.ok(skill.source && skill.source.startsWith("https://"), `${skill.id} source URL içermeli`);
    assert.ok(["claude", "github", "gemini"].includes(skill.brand), `${skill.id} brand geçerli olmalı`);
  }

  const instructions = businessSkillInstructions([
    "claude-plan-uygula",
    "github-pr-kabul",
    "gemini-cok-modlu-ui"
  ]);
  assert.match(instructions, /Claude Code disiplini/);
  assert.match(instructions, /GitHub iş akışı/);
  assert.match(instructions, /Google Gemini çok modlu akışı/);
});

test("index.html v6.35.0 Codex düğme sistemini, temiz istem alanını ve Antigravity Tasarım atölyesini içerir", () => {
  const html = read("index.html");
  const corpCss = read("catalog/corporate-ui.css");

  // Sürüm sabitlenmez: corporate-ui bağlı kalır, VERSION ile Güncellemeler'in ilk kaydı aynıdır.
  assert.match(html, /href="catalog\/corporate-ui\.css\?v=\d+\.\d+\.\d+"/);
  const version = html.match(/const VERSION="(\d+\.\d+\.\d+)";/)?.[1];
  assert.ok(version, "index.html VERSION içermeli");
  assert.ok(html.includes('{v:"' + version + '",date:"'), "Güncellemeler VERSION kaydını içermeli");
  assert.ok(html.includes('{v:"6.35.0",date:"2026-12-04"'));
  assert.ok(html.includes('(typeof React!=="undefined"?React.useLayoutEffect:useEffect)(()=>{'));

  // Çalışma composer action sırası: önce composer-mic, sonra gsend prompt-submit
  const studioMic = html.indexOf('class=${"gatt composer-mic"');
  const studioSend = html.indexOf('class="gsend prompt-submit"');
  assert.ok(studioMic > 0 && studioSend > studioMic, "Studio composer içinde mikrofon gönder düğmesinden önce gelmeli");

  // Sohbet composer action sırası: önce cp-mic, sonra cp-send
  const cpMic = html.indexOf('class=${"ib cp-mic"');
  const cpSend = html.indexOf('class=${"cp-send prompt-submit"');
  assert.ok(cpMic > 0 && cpSend > cpMic, "CopilotThread composer içinde mikrofon gönder düğmesinden önce gelmeli");

  // İstem kutusu çevresindeki model reklamları kaldırılmış olmalı; Ekosistem Beceri Kütüphanesinde korunmalı
  assert.ok(!html.includes('class="cp-starters"'), "Sohbet istem kutusu üstünde model tanıtım rozetleri olmamalı");
  assert.ok(!html.includes('class="cp-hello-sub"'), "Sohbet karşılama başlığı altında model tanıtım metni olmamalı");
  assert.ok(!html.includes('class="sx-ecosystem"'), "Çalışma başlangıç istem kutusu altında ekosistem şeridi olmamalı");
  assert.ok(!html.includes('.mp-m>span{'), "FamLogo rozeti eski esnek seçiciyi kullanmamalı");
  assert.ok(html.includes('.mp-m>span:not(.blogo):not(.model-auto-ic)'), "FamLogo rozeti ModelBrowser içinde esnememeli");
  assert.ok(html.includes('class="ds-panel-body"'), "Tasarım denetçisi kaydırılabilir ds-panel-body içermeli");

  assert.ok(html.includes("function EcosystemSkillsView("));
  assert.ok(html.includes('"ekosistem","Claude · GitHub · Gemini"'));
  assert.ok(html.includes('class="ds-quick-skills"'));
  assert.ok(html.includes('"Kurumsal Ekosistem"'));

  // Ham yasak hex renk veya 100vh/100dvh içermemeli
  for (const banned of ["#e4ff3d", "#a3e635", "#f4f4ef", "#767671", "#858580", "100vh", "100dvh"]) {
    assert.ok(!corpCss.toLowerCase().includes(banned), `catalog/corporate-ui.css ${banned} içermemeli`);
  }

  const findings = check({
    files: [
      {
        path: "catalog/corporate-ui.css",
        status: "M",
        before: gitBefore("catalog/corporate-ui.css", corpCss),
        after: corpCss,
        added: corpCss.split("\n")
      },
      {
        path: "index.html",
        status: "M",
        before: gitBefore("index.html", html),
        after: html,
        added: ['const VERSION="' + version + '";']
      }
    ]
  });
  const errors = findings.filter((item) => item.level === "hata");
  assert.deepEqual(errors, []);
});
