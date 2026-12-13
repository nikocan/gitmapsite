import test from "node:test";
import assert from "node:assert/strict";
import {
  FIELD_DEMO_TEMPLATES,
  DEMO_VISUAL_LIBRARY,
  DEV_FIELD_PROSPECTS,
  PILOT_SEED_BLUEPRINT,
  renderFieldTemplateDemo,
  haversineKm,
} from "./field-sales-templates.mjs";

test("10 hazır saha demosu (5 kafe/restoran + 5 sanayi) çevrimdışı uyumlu ve özgün iş akışlı", () => {
  assert.equal(FIELD_DEMO_TEMPLATES.length, 10);
  const cafe = FIELD_DEMO_TEMPLATES.filter((t) => t.category === "kafe-restoran");
  const ind = FIELD_DEMO_TEMPLATES.filter((t) => t.category === "sanayi");
  assert.equal(cafe.length, 5);
  assert.equal(ind.length, 5);
  assert.equal(DEMO_VISUAL_LIBRARY.length, 10);

  const renderedBodies = new Set();
  for (const tpl of FIELD_DEMO_TEMPLATES) {
    assert.equal(tpl.offlineReady, true);
    const { html } = renderFieldTemplateDemo({
      customer_name: "Test <Firma>",
      brand_colors: "#0f4c81",
      brief: "Örnek kapsam",
      demo_version: 1,
    }, tpl.id);
    assert.match(html, /^<!doctype html>/i);
    assert.ok(html.includes("Test &lt;Firma&gt;"), `XSS kaçışı eksik: ${tpl.id}`);
    assert.ok(!html.includes("Test <Firma>"), `Ham HTML sızıntısı: ${tpl.id}`);
    assert.ok(!/https?:\/\/cdn|unpkg\.com|googleapis\.com/i.test(html), `Çevrimdışı demoda dış CDN olmamalı: ${tpl.id}`);
    renderedBodies.add(html);
  }
  assert.equal(renderedBodies.size, 10, "Her şablon farklı bir iş akışı üretmeli");
});

test("Ada Kahve QR menü taslağına soğuk kahve eklendiğinde aynı şablonda Soğuk Kahveler bölümü oluşur", () => {
  const deal = { customer_name: "Ada Kahve", brand_colors: "#69412b", brief: "QR menü", demo_version: 2 };
  const { html } = renderFieldTemplateDemo(deal, "kafe-qr-menu", {
    additions: ["Menüye soğuk kahve ekle"],
    version: 2,
  });
  assert.match(html, /Soğuk Kahveler/);
  assert.match(html, /Cold Brew/);
  assert.match(html, /Sürüm v2/);
});

test("Dev aday havuzu doğrulanabilir gözlem ve tahmini ihtiyacı ayrı tutar, pilot 10 ayrı oturum içerir", () => {
  assert.ok(DEV_FIELD_PROSPECTS.length >= 10);
  for (const p of DEV_FIELD_PROSPECTS) {
    assert.ok(Array.isArray(p.verifiableObservations) && p.verifiableObservations.length >= 1);
    assert.ok(Array.isArray(p.estimatedNeeds) && p.estimatedNeeds.length >= 1);
    assert.ok(p.recommendedTemplates.length >= 2 && p.recommendedTemplates.length <= 3);
  }
  assert.equal(PILOT_SEED_BLUEPRINT.reps.length, 3);
  assert.equal(PILOT_SEED_BLUEPRINT.deals.length, 10);
  assert.equal(new Set(PILOT_SEED_BLUEPRINT.deals.map((d) => d.templateId)).size, 10);
  assert.ok(haversineKm(40.9852, 29.0279, 40.9765, 29.0402) > 0.5);
});
