import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const dotJs = readFileSync(new URL("../../spectrum/dot.js", import.meta.url), "utf8");
const dotCss = readFileSync(new URL("../../spectrum/dot.css", import.meta.url), "utf8");
const stageJs = readFileSync(new URL("../../spectrum/dot-stage.js", import.meta.url), "utf8");
const stageCss = readFileSync(new URL("../../spectrum/dot-stage.css", import.meta.url), "utf8");
const indexHtml = readFileSync(new URL("../../index.html", import.meta.url), "utf8");

test("v6.103.1 Dot sağ panelinde .gm-dot-stage çakışması yok ve katlanabilir yatay akış rayı tanımlı", () => {
  assert.doesNotMatch(dotJs, /\bgm-dot-stage\b/, "dot.js artık Dot Sahnesi modalı ile çakışan .gm-dot-stage sınıfını kullanmamalı");
  assert.doesNotMatch(dotCss, /\.gm-dot-stage\b/, "dot.css artık .gm-dot-stage kuralı tanımlamamalı");
  assert.match(dotJs, /gm-dot-flow-rail/, "Yatay proje akış rayı tanımlı olmalı");
  assert.match(dotJs, /gm-dot-step/, "Aşama adımları .gm-dot-step sınıfını kullanmalı");
  assert.match(stageCss, /\.gm-dot-stage-bg\s*>\s*\.gm-dot-stage\b/, "dot-stage.css .gm-dot-stage kuralını yalnız modal kapsamına sınırlandırmalı");
  assert.doesNotMatch(stageCss, /^\.gm-dot-stage\s*\{/m, "dot-stage.css yalın .gm-dot-stage seçicisi içermemeli");
});

test("v6.103.1 Dot sohbet paneli karşılama kartları, yazma göstergesi, kopyalama, sınırlı tepsi, doğru ikonlar ve v6.103.0 gözle/onar akışını korur", () => {
  assert.match(dotJs, /gm-dot-welcome/, "Boş sohbet için karşılama alanı olmalı");
  assert.match(dotJs, /gm-dot-starters/, "Hızlı başlangıç kartları olmalı");
  assert.match(dotJs, /gm-dot-typing/, "Canlı yanıt hazırlama göstergesi olmalı");
  assert.match(dotJs, /copyMessage/, "Mesaj kopyalama işlevi olmalı");
  assert.match(dotJs, /gm-dot-tray/, "Görev/onay/hatırlatma kartları sınırlı tepside olmalı");
  assert.match(dotJs, /<textarea\b[^>]*aria-label="Dot’a mesaj"/, "Çok satırlı erişilebilir yazma alanı olmalı");
  assert.match(dotJs, /n="panelR"/, "Sabitleme düğmesi geçerli panelR ikonunu kullanmalı");
  assert.doesNotMatch(dotJs, /n=\$\{docked \? "minimize" : "maximize"\}/, "ICON_SVG içinde olmayan minimize/maximize kullanılmamalı");
  assert.match(dotJs, /gm:studio-run/, "v6.103.0 Gözle → Teşhis → Onar → Doğrula olayı korunmalı");
  assert.match(dotJs, /countdown > 0/, "v6.103.0 Auto kip geri sayım bildirimi korunmalı");
  assert.match(dotJs, /rootEl\.dataset\.gmDotDocked/, "v6.101.0 sağ sabit panel veri özelliği korunmalı");
  assert.match(dotCss, /:root\[data-gm-dot-docked="1"\]\s+\.app\.work-shell/, "v6.101.0 çalışma alanı yan boşluğu korunmalı");
  assert.match(dotCss, /\.gm-dot-footer-tools\s*\{[^}]*grid-template-columns:\s*repeat\(5/, "Alt araç çubuğu tek satır 5 sütun ızgarayla taşmamalı");
});

test("v6.103.1 Dot Sahnesi sağa sabitlenen Dot panelinin arkasında kalmaz ve Mail Kutusu taşmaz", () => {
  assert.match(dotJs, /dotDocked=\$\{open && docked\}/, "DotHost dotDocked bilgisini DotStage'e aktarmalı");
  assert.match(stageJs, /dotDocked = false/, "DotStage dotDocked prop'unu almalı");
  assert.match(stageJs, /has-dot-docked/, "DotStage sabitlenen Dot paneli için sınıf eklemeli");
  assert.match(stageCss, /\.gm-dot-stage-bg\.has-dot-docked\s*\{[^}]*padding-inline-end:/, "dot-stage.css sağ sabit panel boşluğu bırakmalı");
  assert.match(stageJs, /gm-dot-empty-box/, "Mail Kutusu boş durumları düzenli kutularla göstermeli");
  assert.match(stageJs, /gm-dot-field/, "IMAP/SMTP form alanlarının görünür etiketleri olmalı");
  assert.match(stageCss, /\.gm-dot-badge-wrap\b/, "Uzun uyarı rozeti yatay taşmadan satır kırabilmeli");
});

test("v6.104.2 sürüm ve sürüm notları index.html ile uyumlu", () => {
  assert.match(indexHtml, /const VERSION="6\.104\.2";/);
  assert.match(indexHtml, /const CHANGELOG=\[\s*\{v:"6\.104\.2"/);
  assert.match(indexHtml, /spectrum\/dot\.css\?v=6\.104\.2/);
  assert.match(indexHtml, /spectrum\/dot-stage\.css\?v=6\.104\.2/);
  assert.match(indexHtml, /spectrum\/dot\.js\?v=6\.104\.2/);
  assert.match(indexHtml, /spectrum\/dot-stage\.js\?v=6\.104\.2/);
});
