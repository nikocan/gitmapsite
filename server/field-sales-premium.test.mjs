import test from "node:test";
import assert from "node:assert/strict";
import {
  PREMIUM_DESIGN_PRINCIPLES,
  PREMIUM_AI_CRAFT_GUIDE,
  SECTOR_USAGE_PLAYBOOKS,
  PREMIUM_SHOWCASES,
  findPremiumShowcase,
  renderPremiumShowcase,
  renderUrlClonedDemo,
  renderImageReferenceDemo,
} from "./field-sales-premium.mjs";

test("8 sektör kullanım katmanı rehberi ve 5 GitHub premium tasarım ilkesi eksiksiz", () => {
  assert.equal(SECTOR_USAGE_PLAYBOOKS.length, 8);
  assert.equal(SECTOR_USAGE_PLAYBOOKS[0].id, "oto-sanayi");
  for (const sec of SECTOR_USAGE_PLAYBOOKS) {
    assert.ok(sec.name && sec.summary);
    assert.equal(sec.layers.length, 4, `${sec.id} 4 kullanım katmanı içermeli`);
    assert.ok(sec.painPoints.length >= 2);
    assert.ok(sec.discoveryQuestions.length >= 2);
    assert.ok(findPremiumShowcase(sec.showcaseId), `${sec.id} geçerli premium vitrine bağlanmalı`);
  }
  assert.equal(PREMIUM_DESIGN_PRINCIPLES.length, 5);
  assert.match(PREMIUM_AI_CRAFT_GUIDE, /clamp\(\)/);
  assert.match(PREMIUM_AI_CRAFT_GUIDE, /WCAG AA/);
});

test("6 premium vitrin (Oto Parça AI dahil) çevrimdışı uyumlu, güvenli kaçışlı ve etkileşimli HTML üretir", () => {
  assert.equal(PREMIUM_SHOWCASES.length, 6);
  const xssDeal = { customer_name: 'Anadolu <script>alert(1)</script> Oto', brand_colors: "#ea580c", brief: "Sanayi B2B" };
  for (const sc of PREMIUM_SHOWCASES) {
    const out = renderPremiumShowcase(xssDeal, sc.id, { version: 2 });
    assert.equal(out.showcase.id, sc.id);
    assert.ok(out.html.startsWith("<!doctype html>"), `${sc.id} HTML5 olmalı`);
    assert.ok(!out.html.includes("<script>alert(1)</script>"), `${sc.id} XSS kaçışı uygulamalı`);
    assert.ok(out.html.includes("Anadolu &lt;script&gt;alert(1)&lt;/script&gt; Oto"));
    assert.ok(out.html.includes("<script>"), `${sc.id} etkileşimli JS içermeli`);
  }

  const oto = renderPremiumShowcase({ customer_name: "Bostancı Oto Parça", brand_colors: "#d97706" }, "premium-oto-parca-ai", { version: 1 });
  assert.match(oto.html, /AI Parça Asistanı/);
  assert.match(oto.html, /5Q0698151B/);
  assert.match(oto.html, /Orijinal/);
  assert.match(oto.html, /1\. Kalite Muadil/);
  assert.match(oto.html, /WhatsApp Teklifi Kopyala/);
});

test("URL stil klonlayıcı ve görsel referans uyarlayıcı hem dizi hem nesne bölümlerini güvenle işler", () => {
  const urlHtml = renderUrlClonedDemo(
    { customer_name: "Marmara Parça", brand_colors: "#0f4c81" },
    {
      url: "https://ornek.com",
      title: "Örnek Site",
      palette: ["#ea580c", "#0f172a"],
      fonts: ["Inter"],
      sections: [{ heading: "OEM Katalog", text: "Hızlı stok" }, "Usta Siparişi"],
      links: [{ label: "Katalog" }, "İletişim"],
    },
    "Koyu header koru",
    3
  );
  assert.match(urlHtml, /#ea580c/);
  assert.match(urlHtml, /OEM Katalog/);
  assert.match(urlHtml, /Usta Siparişi/);
  assert.match(urlHtml, /Marmara Parça/);

  const imgHtml = renderImageReferenceDemo(
    { customer_name: "Ada Kahve", brand_colors: "#92400e" },
    { instruction: "Sıcak kahve vitrini", fileName: "vitrin.png" },
    2
  );
  assert.match(imgHtml, /Ada Kahve/);
  assert.match(imgHtml, /vitrin\.png/);
  assert.match(imgHtml, /Sıcak kahve vitrini/);
});
