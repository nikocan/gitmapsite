import test from "node:test";
import assert from "node:assert/strict";
import {
  A2UI_CARD_TYPES,
  AGENT_ATMOSPHERES,
  READY_AGENT_PACKS,
  MOBILE_COLOR_PALETTES,
  MOBILE_UI_TEMPLATES,
  normalizeA2UISurface,
  buildDiscoveryPlan,
  sanitizeVisualUrl,
  recommendMobileUiTemplate,
  resolveMobileColorPalette,
  evolveMobileUiFromCommand
} from "./a2ui-catalog.mjs";

test("A2UI kataloğu, 3B atmosferler ve hazır kurulum paketleri eksiksiz tanımlıdır", () => {
  assert.equal(A2UI_CARD_TYPES.length, 10);
  for (const kind of ["briefing", "mail_summary", "note", "visual", "suggestion", "notice", "module", "preview_publish", "connector_setup", "approval"]) {
    assert.ok(A2UI_CARD_TYPES.includes(kind));
  }
  assert.equal(AGENT_ATMOSPHERES.length, 4);
  assert.deepEqual(AGENT_ATMOSPHERES.map((a) => a.id), ["aurora", "safir", "amber", "minimal"]);

  assert.equal(READY_AGENT_PACKS.length, 6);
  for (const pack of READY_AGENT_PACKS) {
    assert.ok(pack.id && pack.name && pack.roleTitle);
    assert.ok(Array.isArray(pack.starterModules) && pack.starterModules.length >= 1);
    assert.ok(Array.isArray(pack.demoCards) && pack.demoCards.length >= 1);
    assert.ok(pack.connectors && typeof pack.connectors.google === "boolean");
  }
});

test("normalizeA2UISurface geçersiz türleri, XSS karakterlerini ve tehlikeli görsel adreslerini temizler", () => {
  assert.equal(sanitizeVisualUrl("javascript:alert(1)"), "");
  assert.equal(sanitizeVisualUrl("data:text/html,<script>alert(1)</script>"), "");
  assert.equal(sanitizeVisualUrl("brand/ecosystem/dot-ecosystem-hero.jpg"), "brand/ecosystem/dot-ecosystem-hero.jpg");

  const card = normalizeA2UISurface({
    type: "unknown_hack",
    title: "<script>alert(1)</script> Sabah Özeti",
    subtitle: "İncele <b>detay</b>",
    visual: { url: "javascript:evil()", alt: "Kötü" },
    actions: [{ label: "Çalıştır", kind: "command", command: "Özetle" }],
    meta: { previewSlug: "test-app" }
  });

  assert.equal(card.version, "1.0");
  assert.equal(card.type, "briefing");
  assert.ok(!card.title.includes("<script>"));
  assert.ok(!card.subtitle.includes("<b>"));
  assert.equal(card.visual, null);
  assert.equal(card.actions.length, 1);
  assert.equal(card.meta.previewSlug, "test-app");

  const pubCard = normalizeA2UISurface({ type: "preview_publish", title: "Yeni Sayfa" });
  assert.equal(pubCard.requiresApproval, true);
});

test("buildDiscoveryPlan farklı Türkçe ihtiyaçları doğru algılar ve 3 takip sorusu döner", () => {
  const pastane = buildDiscoveryPlan("Butik pastanem için her akşam siparişleri ve eksik stokları özetleyen bir ajan istiyorum", {
    rhythm: "sabah-aksam",
    tone: "enerjik"
  });
  assert.equal(pastane.recommended.packId, "eticaret-siparis");
  assert.equal(pastane.recommended.atmosphere, "amber");
  assert.equal(pastane.questions.length, 3);
  assert.ok(pastane.recommended.starterModules.length >= 1);
  assert.ok(pastane.recommended.nanoPrompt.length > 20);
  assert.equal(pastane.mobileUiTemplates.length, 5);
  assert.ok(pastane.recommended.mobileUiTemplateId);
  assert.ok(pastane.recommended.mobileUi.tabs.length === 4);

  const klinik = buildDiscoveryPlan("Klinik randevu ve saha demo takibi için CRM ajanı", {
    tone: "yonetici",
    connectors: { google: true, crm: true, erp: false, webPublish: true }
  });
  assert.equal(klinik.recommended.packId, "saha-satis");
  assert.equal(klinik.recommended.connectors.webPublish, true);

  const kisisel = buildDiscoveryPlan("Günlük spor odak ve sesli not koçum olsun", { atmosphere: "minimal" });
  assert.equal(kisisel.recommended.packId, "kisisel-koc");
  assert.equal(kisisel.recommended.atmosphere, "minimal");
});

test("v7.7.0: 5 hazır mobil arayüz şablonu, öneri motoru ve doğal dille arayüz evrimi çalışır", () => {
  assert.equal(MOBILE_UI_TEMPLATES.length, 5);
  assert.deepEqual(MOBILE_UI_TEMPLATES.map((t) => t.id), [
    "orb-ses", "komuta-kart", "saha-hizli", "vitrin-kreator", "gunduz-sade"
  ]);

  assert.equal(recommendMobileUiTemplate({ goal: "Saha satış QR teklif asistanı" }).id, "saha-hizli");
  assert.equal(recommendMobileUiTemplate({ goal: "Finans nakit akışı ve patron özeti" }).id, "komuta-kart");
  assert.equal(recommendMobileUiTemplate({ goal: "Kreatör portföy web vitrini" }).id, "vitrin-kreator");
  assert.equal(recommendMobileUiTemplate({ goal: "İlk kez acemi kullanım için basit yardımcı" }).id, "gunduz-sade");

  const evolved = evolveMobileUiFromCommand(
    { templateId: "orb-ses" },
    "Ekranı gündüz sade yap ve Hızlı Tahsilat düğmesi ekle",
    { name: "Asistanım" }
  );
  assert.equal(evolved.mobileUi.templateId, "gunduz-sade");
  assert.equal(evolved.mobileUi.surfaceTheme, "light");
  assert.ok(evolved.mobileUi.quickActions.some((qa) => qa.label === "Hızlı Tahsilat"));
  assert.ok(evolved.changes.length >= 2);
});

test("v8.10.0: 6 canlı mobil renk paleti, şablon renk eşleştirmesi ve sesli renk komutu çalışır", () => {
  assert.equal(MOBILE_COLOR_PALETTES.length, 6);
  assert.deepEqual(MOBILE_COLOR_PALETTES.map((p) => p.id), [
    "okyanus", "gunes", "zumrut", "kuzey", "mercan", "gunduz"
  ]);
  assert.equal(resolveMobileColorPalette({ templateId: "saha-hizli" }).id, "okyanus");
  assert.equal(resolveMobileColorPalette({ templateId: "komuta-kart" }).id, "zumrut");
  assert.equal(resolveMobileColorPalette({ templateId: "vitrin-kreator" }).id, "mercan");
  assert.equal(resolveMobileColorPalette({ colorPalette: "gunes", templateId: "saha-hizli" }).id, "gunes");

  const palEvolved = evolveMobileUiFromCommand(
    { templateId: "saha-hizli" },
    "Mercan renk paletine geç",
    { name: "Saha Satış Ajanım" }
  );
  assert.equal(palEvolved.mobileUi.colorPalette, "mercan");
  assert.ok(palEvolved.changes.some((c) => /Mercan/i.test(c)));
});

test("v9.5.0: mobil medya adresleri, güvenli harici kaynak URL'leri, open_app ve araç meta alanları korunur", () => {
  const mediaAsset = "img_12345678-1234-4321-8765-1234567890ab";
  assert.equal(
    sanitizeVisualUrl(`/api/dot-factory/mobile/DA1/media/${mediaAsset}?t=tok_123`),
    `/api/dot-factory/mobile/DA1/media/${mediaAsset}?t=tok_123`
  );
  assert.equal(sanitizeVisualUrl(`/api/media/assets/${mediaAsset}`), `/api/media/assets/${mediaAsset}`);
  assert.equal(sanitizeVisualUrl(`/api/dot-factory/mobile/DA1/media/../secret/${mediaAsset}`), "");
  assert.equal(sanitizeVisualUrl("javascript:alert(1)"), "");

  const card = normalizeA2UISurface({
    type: "briefing",
    badge: "Web Araştırma",
    title: "Araştırma & Görsel",
    subtitle: "İki kaynak bulundu",
    visual: { url: `/api/dot-factory/mobile/DA1/media/${mediaAsset}?t=tok`, alt: "Ürün görseli" },
    items: [
      { title: "Güvenli Kaynak", subtitle: "Detay", url: "https://example.org/haber", badge: "Web" },
      { title: "Zararlı Kaynak", url: "javascript:evil()", badge: "X" },
    ],
    actions: [
      { id: "open1", label: "CRM Aç", kind: "open_app", target: "DM123", tone: "primary" },
    ],
    meta: {
      assetId: mediaAsset,
      tools: ["Web Araştırma", "Görsel Üret"],
    },
  });

  assert.equal(card.visual?.url, `/api/dot-factory/mobile/DA1/media/${mediaAsset}?t=tok`);
  assert.equal(card.items[0].url, "https://example.org/haber");
  assert.equal(card.items[1].url, undefined);
  assert.equal(card.actions[0].kind, "open_app");
  assert.equal(card.actions[0].target, "DM123");
  assert.equal(card.meta.assetId, mediaAsset);
  assert.deepEqual(card.meta.tools, ["Web Araştırma", "Görsel Üret"]);
});

