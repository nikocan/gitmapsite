// Logo · Mikro ERP modül becerileri ve beceri bulma motoru. Çalıştırma: node --test server/erp-skills.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const Erp = require("../skills/erp-modules.js");
const Finder = require("../skills/finder.js");
const { businessSkills, businessSkillInstructions } = require("../skills/business.js");

test("ERP modülleri: kimlikler tekil, kategoriler dolu, ürün kodları geçerli", () => {
  const ids = Erp.skills.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(Erp.skills.length >= 100, "en az 100 modül becerisi: " + Erp.skills.length);
  for (const c of Erp.categories) assert.ok(Erp.skills.some((s) => s.cat === c.id), c.id + " kategorisi boş");
  for (const s of Erp.skills) {
    assert.ok(s.vendors.logo.length && s.vendors.mikro.length, s.id + " iki üreticiye de eşlenmeli");
    for (const code of [...s.vendors.logo, ...s.vendors.mikro]) assert.ok(Erp.products[code], s.id + " geçersiz ürün " + code);
    assert.ok(s.check.length >= 40 && /[.]$/.test(s.check), s.id + " kabul senaryosu somut bir cümle olmalı");
    assert.ok(s.p.includes("Kabul senaryosu:") && s.p.length < 900, s.id + " talimat biçimi");
  }
  for (const b of Erp.bundles) assert.ok(b.ids.length >= 5 && b.ids.every((id) => Erp.byId.has(id)), b.id + " paketi");
});

test("ERP becerileri iş becerilerine katılır ve üretim istemine ortak veri modeli kuralıyla eklenir", () => {
  assert.equal(businessSkills.filter((s) => s.vendors).length, Erp.skills.length);
  const text = businessSkillInstructions(["erp-ik-bordro", "erp-finans-cek-senet"]);
  assert.match(text, /ERP modülleri: Seçilen modülleri tek bir veri modelinde birleştir/);
  assert.match(text, /Bordro hesaplama — \[İK ve bordro\]/);
  assert.match(text, /Çek ve senet portföyü/);
  assert.doesNotMatch(businessSkillInstructions(["kurumsal-dil"]), /ERP modülleri/);
});

test("motor: Türkçe normalleştirme ve kök bulma", () => {
  assert.equal(Finder.normalize("Çek-Senet İŞLEMLERİ"), "cek senet islemleri");
  assert.deepEqual(Finder.tokens("faturaların kasalardan müşterilerine"), ["fatura", "kasa", "musteri"]);
  assert.equal(Finder.stem("depolar"), "depo");
  assert.equal(Finder.editDistance("bodro", "bordro", 2), 1);
  assert.equal(Finder.editDistance("stok", "kasa", 1), 2);
});

const cat = Object.fromEntries(Erp.categories.map((c) => [c.id, c.name]));
const ix = Finder.createIndex(Erp.skills, { n: 3, kw: 2.4, cat: 1.4, d: 1.2, p: 0.35 }, (d, f) => (f === "cat" ? cat[d.cat] : d[f]));
const top = (q) => ix.search(q, { limit: 3 }).map((r) => r.doc.id);

test("motor: eş anlamlı, yazım hatası ve ifade aramaları doğru modülü öne çıkarır", () => {
  assert.equal(top("maaş hesaplama")[0], "erp-ik-bordro");
  assert.equal(top("bodro")[0], "erp-ik-bordro");
  assert.equal(top("çek ciro")[0], "erp-finans-cek-senet");
  assert.equal(top("yazar kasa z raporu")[0], "erp-perakende-okc");
  assert.equal(top("enflasyon düzeltmesi")[0], "erp-muhasebe-enflasyon");
  assert.equal(top("ithalat masrafı dağıtımı")[0], "erp-dis-ithalat");
  assert.ok(top("e-arşiv").includes("erp-edonusum-earsiv"));
  assert.ok(top("demirbaş").some((id) => id.startsWith("erp-duran-")));
});

test("motor: açıklama kullanıcının kelimesini ve eşleşme türünü gösterir; ilgisiz istek boş döner", () => {
  const [r] = ix.search("Maaş hesaplaması");
  assert.match(Finder.explain(r), /“maaş” → “bordro” \(eş anlamlı\)/);
  assert.match(Finder.explain(ix.search("bodro")[0]), /yazım düzeltildi/);
  assert.deepEqual(ix.search("ve ile için bir"), []);
  const levels = Finder.confidence(ix.search("kasa"));
  assert.equal(levels[0].level, "yüksek");
});
