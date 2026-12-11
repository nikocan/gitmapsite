#!/usr/bin/env node
// v6.116: CI'da arayüz (tarayıcı) kabul testleri. ci.yml "Arayüz testleri" işi çalıştırır; yerelde de çalışır.
// Gerekenler: playwright (npm --no-save), GIT8_CDN_DIR (react/react-dom/htm UMD dosyaları), isteğe bağlı GIT8_CHROMIUM.
// Bir test zaman aşımı gibi tarayıcı kaynaklı nedenle düşerse bir kez yeniden denenir; ikinci kez düşerse iş başarısız olur.
import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../../", import.meta.url));
// Sıra: hızlı ve geniş kapsamlı olanlar önce. Yeni bir kabul testi CI'da da koşsun isteniyorsa buraya eklenir.
export const UI_TESTS = [
  "v6116-composer-growth", // bütün yazı kutuları Claude gibi büyür (Tasarım Kararları: Büyüyen yazı kutusu)
  "v6113-live-flow",       // canlı akış glifleri, bölümlü çubuk, üst seçici yok, sade tablolar
  "v6114-task-bar",        // yapılacaklar görev çubuğu
  "v6112-dot-factory",     // Dot Fabrikası düzeni, menü, kopyala/sil, sürüm geri alma
  "v6108-work-panel",      // Çalışma paneli ve sohbet izi
  "v6109-antigravity-surfaces", // yan vurgu çizgisi yok, sade yüzeyler
  "v6940-work-journal",    // iş günlüğü, Esc ile durdurma, görsel indirme
  "v63318-reference-controls", // giriş kutusu ve model denetimleri (7 ekran boyutu)
];

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const only = (process.env.UI_TESTS || "").split(",").map((s) => s.trim()).filter(Boolean);
  const list = only.length ? UI_TESTS.filter((t) => only.includes(t)) : UI_TESTS;
  const env = { ...process.env, LANG: "C.UTF-8", LC_ALL: "C.UTF-8" };
  const rows = [];
  let failed = 0;
  for (const name of list) {
    const file = path.join(root, "tools/acceptance", name + ".mjs");
    let tries = 0, res, t0 = Date.now();
    do {
      tries++;
      console.log(`\n▶ ${name}${tries > 1 ? " (yeniden deneme)" : ""}`);
      res = spawnSync(process.execPath, [file], { cwd: root, env, stdio: "inherit", timeout: 8 * 60 * 1000 });
    } while (res.status !== 0 && tries < 2);
    const ok = res.status === 0;
    if (!ok) failed++;
    rows.push(`| ${ok ? "✅" : "❌"} | \`${name}\` | ${Math.round((Date.now() - t0) / 1000)} sn | ${tries > 1 ? (ok ? "ikinci denemede geçti" : "iki denemede de düştü") : ""} |`);
  }
  const md = [`## Arayüz testleri: ${failed ? `❌ ${failed} test düştü` : "✅ hepsi geçti"}`, "", "| | Test | Süre | Not |", "| --- | --- | --- | --- |", ...rows, ""].join("\n");
  console.log("\n" + md);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + "\n");
  process.exitCode = failed ? 1 : 0;
}
