import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import vm from "node:vm";
import { check } from "../rules-check.mjs";

const read = (p) => fs.readFileSync(p, "utf8");

function gitBefore(filePath, fallback = "") {
  for (const ref of ["origin/main", "HEAD"]) {
    try {
      const text = execFileSync("git", ["show", `${ref}:${filePath}`], {
        encoding: "utf8",
        maxBuffer: 64 * 1024 * 1024,
        stdio: ["ignore", "pipe", "ignore"],
      });
      if (filePath === "index.html" && /const VERSION="6\.89\.0"/.test(text)) {
        return text.replace(/const VERSION="6\.89\.0"/, 'const VERSION="6.88.0"');
      }
      return text;
    } catch {}
  }
  return fallback;
}

test("v6.89.0 tek çerçeveli sade prompt mimarisi ve Antigravity tarzı altta Yeni Çalışma / Sohbet", () => {
  const html = read("index.html");
  const wcbCss = read("spectrum/workspace-context-bar.css");
  const dnaCss = read("spectrum/antigravity-dna.css");
  const homeCss = read("spectrum/home.css");
  const wsCss = read("spectrum/workspace.css");
  const harmonyCss = read("spectrum/gemini-harmony.css");
  const composerCss = read("catalog/prompt-composer.css");

  // 1. Sürüm, önbellek sorguları ve Türkçe CHANGELOG
  assert.match(html, /const VERSION="6\.(?:89|9\d)\.\d+"/);
  assert.match(html, /\{v:"6\.89\.0",date:"2026-12-09"/);
  assert.match(html, /spectrum\/workspace-context-bar\.css\?v=6\.89\.0/);
  assert.match(html, /spectrum\/antigravity-dna\.css\?v=6\.89\.0/);
  assert.match(html, /spectrum\/home\.css\?v=6\.89\.0/);
  assert.match(html, /spectrum\/gemini-harmony\.css\?v=6\.89\.0/);

  // 2. index.html içindeki tüm klasik <script> blokları hatasız derlenmeli
  const scripts = [...html.matchAll(/<script(?![^>]*\btype=["'](?:module|importmap|application\/ld\+json)["'])(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)];
  assert.ok(scripts.length >= 1, "index.html satır içi script bloğu içermeli");
  for (let i = 0; i < scripts.length; i++) {
    assert.doesNotThrow(() => new vm.Script(scripts[i][1], { filename: `index.html#script-${i + 1}` }));
  }

  // 3. Prompt üstündeki iki kalabalık satır kaldırıldı; bağlam tek üst pencere çubuğunda (header.work-bar), mod seçici alt araç çubuğunda
  assert.doesNotMatch(html, /variant="composer"/, "Prompt üstünde WorkspaceContextBar variant=composer satırı olmamalı");
  assert.match(html, /\$\{!cp&&html`<\$\{WorkspaceContextBar\}\s+variant="header"/, "Üst pencere çubuğu aktif çalışma ve başlangıçta bağlam geçişini korumalı");

  const studioPromptStart = html.indexOf("const prompt=(starting=false)=>{");
  const studioPromptEnd = html.indexOf("const studioSettings=()=>null;", studioPromptStart);
  assert.ok(studioPromptStart > 0 && studioPromptEnd > studioPromptStart);
  const studioPromptSlice = html.slice(studioPromptStart, studioPromptEnd);

  assert.doesNotMatch(studioPromptSlice, /\$\{ccFoot\(\)\}/, "Prompt kutusu üstünde ccFoot bağlam satırı olmamalı");
  assert.match(
    studioPromptSlice,
    /class="studio-composer-tools">[\s\S]*?<\$\{RequestMode\}\s+inline=\$\{true\}/,
    "İstek modu (Sohbet/Planla/Geliştir) prompt alt araç çubuğunda + düğmesinin yanında kompakt olmalı"
  );

  // 4. Her zaman tek tablo: dış çerçeve yok, etraftaki yazılar tablo içine alınmaz, iç textarea çerçevesiz
  assert.match(wcbCss, /\.gm-composer-shell\s*\{[^}]*padding:0;[^}]*border:0;[^}]*background:transparent;/s);
  assert.doesNotMatch(html, /class="box ka-prompt/, "Kod Ajanı ka-prompt dış .box çerçevesi taşımamalı");
  assert.match(html, /<div class="ka-prompt workspace-prompt">/);
  assert.match(
    html,
    /<div class="ns-compose-context"[^>]*>[\s\S]*?<\/div>\s*<div class="ns-compose prompt-editor">/,
    "NewSession hedef depo/dal bilgisi prompt-editor çerçevesinin dışında durmalı"
  );
  assert.match(harmonyCss, /:not\(\.prompt-editor \*\):not\(\.home-reference-composer \*\)/);
  assert.match(harmonyCss, /:is\(\.prompt-editor,\.home-reference-composer\) textarea[\s\S]*?border:0 none transparent!important/);
  assert.match(dnaCss, /:is\(\.gm-composer-shell, form\.gbox\.prompt-shell, \.kodajan \.ka-prompt\.workspace-prompt\)[\s\S]*?border:0!important/);

  // 5. Yeni çalışma ve Sohbet boş ekranlarında Antigravity gibi karşılama ortada, temiz prompt alanı altta
  const copilotStart = html.indexOf("function Copilot(");
  const ghImportStart = html.indexOf("function GhImport(", copilotStart);
  assert.ok(copilotStart > 0 && ghImportStart > copilotStart);
  const copilotSlice = html.slice(copilotStart, ghImportStart);

  assert.doesNotMatch(copilotSlice, /class="chat-discovery"/, "Sohbet prompt kutusu altında onu yukarı iten Keşfet kartları olmamalı");
  assert.match(
    copilotSlice,
    /class=\$\{"cp-box prompt-editor"[\s\S]*?class="cp-att prompt-in-head"/,
    "Sohbet ekleri tek prompt-editor kutusunun içinde yer almalı"
  );
  assert.match(dnaCss, /\.studio-room-start\s*\{[^}]*justify-content:space-between/s);
  assert.match(dnaCss, /\.app\.work-shell\.chat-workspace \.main > \.cp:has\(\.cp-hello\)\s*\{[^}]*justify-content:space-between!important/s);
  assert.match(dnaCss, /\.app\.work-shell\.chat-workspace \.cp:has\(\.cp-hello\) \.cp-msgs\s*\{[^}]*flex:1 1 0%!important/s);

  // 6. Anayasa kural denetimi (rules-check.mjs) tüm değiştirilen dosyalarda sıfır bulgu üretmeli
  function gitAdded(filePath) {
    try {
      const diff = execFileSync("git", ["diff", "-U0", "HEAD", "--", filePath], {
        encoding: "utf8",
        maxBuffer: 64 * 1024 * 1024,
        stdio: ["ignore", "pipe", "ignore"],
      });
      return diff
        .split("\n")
        .filter((l) => l.startsWith("+") && !l.startsWith("+++"))
        .map((l) => l.slice(1));
    } catch {
      return [];
    }
  }
  const modifiedPaths = [
    ["index.html", html, "M"],
    ["spectrum/workspace-context-bar.css", wcbCss, "M"],
    ["spectrum/antigravity-dna.css", dnaCss, "M"],
    ["spectrum/home.css", homeCss, "M"],
    ["spectrum/workspace.css", wsCss, "M"],
    ["spectrum/gemini-harmony.css", harmonyCss, "M"],
    ["catalog/prompt-composer.css", composerCss, "M"],
    ["tools/acceptance/v6890-clean-prompt-composer.test.mjs", read("tools/acceptance/v6890-clean-prompt-composer.test.mjs"), "A"],
  ];
  const findings = check({
    files: modifiedPaths.map(([p, after, status]) => ({
      path: p,
      status,
      before: status === "A" ? "" : gitBefore(p, after),
      after,
      added: status === "A" ? after.split("\n") : gitAdded(p),
    })),
  });
  assert.deepEqual(findings, []);
});
