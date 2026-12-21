// v9.63.0 — Oti yan asistanı (spectrum/oti-dock.js) ve Apple tarzı simge seti (spectrum/gm-app-icons.js)
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { topicRoute, branchSlug } = require("../spectrum/oti-dock.js");
const icons = require("../spectrum/gm-app-icons.js");
const active = { title: "Kozmetik Üretim ERP", prompt: "kozmetik üretimi hammadde stok parti takibi", branch: "oti/kozmetik-uretim-erp-in5i" };

test("aynı konudaki geliştirme isteği açık projede kalır", () => {
  assert.equal(topicRoute("Stok ekranına parti filtresi ekle", active).kind, "same");
  assert.equal(topicRoute("Kozmetik formül yönetimini geliştir", active).kind, "same");
});

test("farklı konudaki geliştirme isteği yeni dal/proje önerir", () => {
  assert.equal(topicRoute("Bir restoran rezervasyon sitesi yapalım", active).kind, "different");
  assert.equal(topicRoute("Bir oyun yap", null).kind, "new-project");
});

test("sohbet geliştirme başlatmaz", () => {
  assert.equal(topicRoute("bugün nasılsın", active).kind, "chat");
  assert.equal(topicRoute("Şu an hangi çalışmalar sürüyor?", active).kind, "chat");
});

test("dal adı Türkçe karakterden arınır ve oti/ ile başlar", () => {
  assert.equal(branchSlug("Restoran rezervasyon sitesi"), "oti/restoran-rezervasyon-sitesi");
  assert.match(branchSlug("Çiçekçi şöleni ğüş"), /^oti\/[a-z0-9-]+$/);
});

test("her sol menü modülünün Apple tarzı simgesi var", () => {
  for (const id of ["genel", "projeler", "studyo", "saha", "sahamerkez", "ajanlar", "git8", "yonetim", "raporlar", "ozel", "oti"]) {
    const svg = icons.tile(id, 26);
    assert.match(svg, /^<svg class="gm-app-icon"[^>]*aria-hidden="true"/);
    assert.ok(svg.endsWith("</svg>"));
    assert.ok(icons.GLYPHS[id] && icons.TONES[id]);
  }
});

test("Stüdyo dal adı oturuma bağlı ve kararlı (her seferinde yeni dal açılmaz)", () => {
  const src = readFileSync(new URL("../spectrum/seven-studio.js", import.meta.url), "utf8");
  assert.match(src, /function workBranchName\(text,seed\)/);
  assert.match(src, /const remembered=sessList\(account\)\.find\(x=>x\.key===scope\)\?\.git/);
  assert.match(src, /Önceki çalışmada tamamlanmıştı · tekrar çalıştırılmadı/);
  assert.doesNotMatch(src, /"Kalan adımlar var"/);
});

test("üstteki Sohbet/Geliştir sekmeleri kaldırıldı, Oti yan penceresi bağlandı", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.doesNotMatch(html, /\{id:"sohbet",icon:"chat",label:"Sohbet"/);
  assert.match(html, /spectrum\/oti-dock\.js/);
  assert.match(html, /<\$\{OtiDock\} sessions=\$\{sessions\}/);
});

test("sol menüde aynı adlı çalışmalar tek satırda toplanır; çalışan olan ayrı kalır", () => {
  const chrome = require("../spectrum/antigravity-chrome.js");
  const C = globalThis.GitmappAntigravityChrome || chrome;
  const now = Date.now();
  const list = [
    { key: "a", name: "Kozmetik üretimi", projectName: "ERP", status: "done", u: now },
    { key: "b", name: "Kozmetik üretimi", projectName: "ERP", status: "done", u: now - 1 },
    { key: "c", name: "Kozmetik üretimi…", projectName: "ERP", status: "done", u: now - 2 },
    { key: "d", name: "Kozmetik üretimi", projectName: "ERP", status: "running", u: now - 3 },
    { key: "e", name: "Renk kontrastı", projectName: "Bar", status: "done", u: now - 4 }
  ];
  const out = C.organizeThreads(list, { groupBy: "flat" });
  const rows = out.groups[0].items;
  assert.deepEqual(rows.map((r) => r.key), ["a", "d", "e"]);
  assert.deepEqual(rows[0].dupes.map((r) => r.key), ["b", "c"]);
});

test("üst çubuktaki Oti küresi yan pencereyi açar; sesli görüşme Oti penceresinde sürer", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /dispatchEvent\(new CustomEvent\("gm:oti-dock",\{detail:\{\}\}\)\);return\}/);
  assert.match(html, /aria-label="Yeni çalışma"/);
  assert.match(html, /<span>Yeni çalışma<\/span><\/button>/);
  const dot = readFileSync(new URL("../spectrum/dot.js", import.meta.url), "utf8");
  assert.match(dot, /act === "minimize-panel"\) setMinimized\?\.\(true\)/);
  const dock = readFileSync(new URL("../spectrum/oti-dock.js", import.meta.url), "utf8");
  assert.match(dock, /gm:dot-live-state/);
  assert.doesNotMatch(dock, /voiceModel|voiceProvider/);
});
