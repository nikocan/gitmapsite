import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { normalize, recommendDesign, requestedDesignStyle } from "./design-intelligence.mjs";

function design(request, { goal = "", ...options } = {}) {
  const prompt = normalize(request);
  return recommendDesign({ prompt, goal: normalize(goal), explicitStyle: requestedDesignStyle(prompt), ...options });
}

test("sektör ve ürün türü mevcut katalogdan şablon ve bileşen önerir", () => {
  const { plan } = design("Bir otel için mobil uygulama", { kind: "app", output: "standalone-html" });
  const taxonomy = JSON.parse(readFileSync(new URL("../catalog/sector-taxonomy.json", import.meta.url), "utf8"));
  assert.deepEqual(plan.sector, taxonomy.groups.flatMap(group => group.sectors).map(({id, name}) => ({id, name})).find(item => item.id === 94));
  assert.equal(plan.target, "mobile");
  assert.equal(plan.template, "94-mobile");
  assert.deepEqual(plan.components, ["tarih seçimi", "oda ve fiyat karşılaştırması", "rezervasyon özeti"]);
  const business = design("CRM yönetim paneli", { kind: "app" }).plan;
  assert.equal(business.template, "4-premium");
  assert.ok(business.components.includes("filtrelenebilir kayıt listesi"));
  const game = design("Otel temalı bir oyun", { kind: "game" }).plan;
  assert.equal(game.template, null);
  assert.equal(game.sector, null);
  assert.ok(game.components.includes("oyun sahnesi"));
});

test("son stil isteği eski amacı geçersiz kılar ve reddedilen stil önerilmez", () => {
  const { plan } = design("SİNEMATİK TASARIM YERİNE Liquid Glass kullan", { goal:"Otel için Cinematic Experience web sitesi" });
  assert.equal(plan.style.id, "liquid");
  assert.equal(plan.template, "94-web");
  assert.equal(design("Otel sitesi için editoryal tasarım olmasın", { kind: "site" }).plan.style.id, "neutral");
  assert.equal(design("Restoran için minimalist tasarım", { kind: "site" }).plan.style.id, "neutral");
  assert.equal(design("Başlığı düzelt", { existing:true, goal:"Liquid Glass otel sitesi" }), null);
  const edit = design("Düğmeyi Liquid Glass yap", { existing:true, kind:"site", goal:"Otel sitesi" });
  assert.equal(edit.plan.template, null);
  assert.deepEqual(edit.plan.components, []);
  assert.match(edit.text, /yalnız istenen değişikliğe/);
});

test("teknoloji önerisi bildirilen paketleri ve gerçek çıktı biçimini izler", () => {
  const manifest = { dependencies: { react: "^19", gsap: "^3", three: "^0.180" }, devDependencies: { motion: "^12" } };
  assert.equal(design("Sinematik web sitesi", { manifest }).plan.technology.id, "gsap");
  assert.equal(design("Holografik web sitesi", { manifest }).plan.technology.id, "three");
  assert.equal(design("Liquid Glass mobil uygulama", { manifest }).plan.technology.id, "motion");
  assert.equal(design("Liquid Glass mobil uygulama", { manifest: { dependencies: { "react-native": "^0.81", motion: "^12" } } }).plan.technology.id, "react-native");
  assert.equal(design("Liquid Glass mobil uygulama", { manifest, output:"standalone-html" }).plan.technology.id, "browser-css");
  assert.equal(design("Holografik web sitesi").plan.technology.id, "browser-css");
});

test("görsel referans kendi yönünü korur ve UI/UX düzeltmesi mevcut tasarıma dayanır", () => {
  const brief = design("Kuaför için randevu ekranı", { kind: "app", output: "standalone-html", visualReference: true });
  assert.equal(brief.plan.style.id, "reference");
  assert.equal(brief.plan.template, null);
  assert.match(brief.text, /kompozisyonunu ve tipografi/);
  const ux = design("Web panelinde UI/UX geliştirmesini yap", { kind: "site", existing: true, goal: "Sinematik otel sitesi" });
  assert.equal(ux.plan.style.id, "preserve");
  assert.deepEqual(ux.plan.components, []);
  assert.match(ux.text, /Mevcut bileşenler/);
});
