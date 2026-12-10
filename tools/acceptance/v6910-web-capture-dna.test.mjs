import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(p, "utf8");

test("v6.91.0 Web Yakalama tüm şablon, banner, renk/gradyan, font ağırlığı, ikon/grafik ve hareket özelliklerini çıkarır ve kendi sektöründe site/uygulama üretir", () => {
  const html = read("index.html");
  const rwpJs = read("spectrum/right-web-panel.js");
  const rwpCss = read("spectrum/right-web-panel.css");

  // 1. Sürüm ve CHANGELOG
  assert.match(html, /const VERSION="6\.(?:9[1-9])\.\d+"/);
  assert.match(html, /\{v:"6\.91\.0",date:"2026-12-09"/);

  // 2. RightWebPanel: toDesignProfile tüm derin DNA alanlarını taşır ve sektör hızlı şablonlarını sunar
  assert.match(rwpJs, /CAPTURE_SECTOR_PRESETS/);
  assert.match(rwpJs, /Turizm acentesi/);
  assert.match(rwpJs, /Emlak sitesi/);
  assert.match(rwpJs, /Emlak yönetim paneli/);
  assert.match(rwpJs, /class="ag-dna-matrix"/);
  assert.match(rwpJs, /Bu Sitenin Özellikleriyle Tasarla/);
  assert.match(rwpCss, /\.ag-dna-matrix/);
  assert.match(rwpCss, /\.ag-preset-chips/);

  // 3. index.html: Tasarım Alanı açıkken tüm proje kurma istemleri tek öğe yamasına takılmaz ve htmlGuard yeni üretimi reddetmez
  assert.match(html, /function inferCapturedTargetKind\(/);
  assert.match(html, /const isWholeProjectBuildAsk=/);
  assert.match(html, /commitAndExit:\(\)=>\{finish\(\);return true\}/);
  assert.match(html, /if\(isWholeProjectBuildAsk\(text\)\)\{sceneState\.current\?\.commitAndExit\?\.\(\);revealOutput\("preview"\);return gen\(text\)\}/);

  // htmlGuard ve yardımcı fonksiyonları VM içinde doğrula
  const guardStart = html.indexOf("const GM_INTERNAL=");
  const guardEnd = html.indexOf("// Önizleme: bozuk belgeye eklenen yardımcı betikler");
  assert.ok(guardStart > 0 && guardEnd > guardStart, "htmlGuard bloğu bulunmalı");
  const snippet = html.slice(guardStart, guardEnd);

  class FakeDOMParser {
    parseFromString(str) {
      return {
        body: {
          cloneNode: () => ({
            querySelectorAll: () => [],
            textContent: str.replace(/<[^>]+>/g, " "),
          }),
          querySelector: () => ({}),
        },
      };
    }
  }
  const box = { DOMParser: FakeDOMParser, Math, String };
  const fns = vm.runInNewContext(snippet + "\n({ isWholeProjectBuildAsk, inferCapturedTargetKind, htmlGuard })", box);

  assert.equal(fns.isWholeProjectBuildAsk("Bu stilleri kullanarak emlak sitesi yap"), true);
  assert.equal(fns.isWholeProjectBuildAsk("Bir turizm acentesi yap"), true);
  assert.equal(fns.isWholeProjectBuildAsk("Bu tasarımı bir emlak şirketinin işleri için Web yazılım projesinde kullancağız şimdi yazılımı uygula için müşteri listesi, görevler, raporlar ve yönetici paneli olsun"), true);
  assert.equal(fns.isWholeProjectBuildAsk("Butonun köşesini 16px yap"), false);

  assert.equal(fns.inferCapturedTargetKind("Bu stilleri kullanarak emlak sitesi yap"), "site");
  assert.equal(fns.inferCapturedTargetKind("Uygulamayı emlak şirketi için müşteri listesi, görevler, raporlar ve yönetici paneli olsun"), "app");

  const hugeCapturedPrev = `<!doctype html><html><head><style data-gm-dna-tokens="1">:root{--a:#635bff}</style><style>${".stripe{padding:12px}".repeat(25000)}</style></head><body><h1>Stripe</h1></body></html>`;
  const freshRealEstateHtml = `<!doctype html><html lang="tr"><head><title>Nova Emlak</title><style>${".ilan{border-radius:14px;padding:16px}".repeat(60)}</style></head><body><header><h1>Nova Emlak</h1></header><main><section><h2>Satılık ve Kiralık Portföy</h2></section></main></body></html>`;
  const res = fns.htmlGuard(freshRealEstateHtml, hugeCapturedPrev, "Bu stilleri kullanarak emlak sitesi yap", true);
  assert.equal(res.ok, true, "650 KB yakalanan referans sayfadan üretilen temiz 3 KB+ yeni site htmlGuard tarafından reddedilmemeli");
});
