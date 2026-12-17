import test from "node:test";
import assert from "node:assert/strict";
import {
  A2UI_CARD_TYPES,
  AGENT_ATMOSPHERES,
  READY_AGENT_PACKS,
  MOBILE_COLOR_PALETTES,
  MOBILE_AI_MODELS,
  MOBILE_RADAR_TOPICS,
  MOBILE_VOICE_STYLES,
  MOBILE_UI_TEMPLATES,
  normalizeA2UISurface,
  buildDiscoveryPlan,
  sanitizeVisualUrl,
  recommendMobileUiTemplate,
  resolveMobileColorPalette,
  resolveMobileAiModel,
  resolveMobileRadarTopics,
  resolveMobileVoiceStyle,
  parseNewsRssXml,
  fetchSectorRadarDigest,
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

test("v8.10.0: çoklu yapay zekâ modeli kataloğu ve sesli model geçişi çalışır", () => {
  assert.equal(MOBILE_AI_MODELS.length, 4);
  assert.deepEqual(MOBILE_AI_MODELS.map((m) => m.id), [
    "auto", "gemini-4-neon", "gpt-6.3-astra", "claude-sonnet-5-5"
  ]);
  assert.equal(resolveMobileAiModel("gpt-6.3-astra").shortName, "GPT-6.3");
  assert.equal(resolveMobileAiModel("gecersiz-model").id, "auto");

  const m1 = evolveMobileUiFromCommand({ templateId: "saha-hizli" }, "GPT-6.3 Astra kullan", { name: "Saha Ajanım" });
  assert.equal(m1.mobileUi.aiModel, "gpt-6.3-astra");
  assert.ok(m1.changes.some((c) => /GPT-6\.3 Astra/i.test(c)));

  const m2 = evolveMobileUiFromCommand(m1.mobileUi, "Claude Sonnet 5.5 modeline geç", { name: "Saha Ajanım" });
  assert.equal(m2.mobileUi.aiModel, "claude-sonnet-5-5");

  const m3 = evolveMobileUiFromCommand(m2.mobileUi, "Otomatik model yönlendirme aç", { name: "Saha Ajanım" });
  assert.equal(m3.mobileUi.aiModel, "auto");
});

test("v8.10.0: Sektör & Haber Radarı RSS ayrıştırıcı, güvenli bağlantı süzgeci ve sesli radar komutu çalışır", async () => {
  assert.equal(MOBILE_RADAR_TOPICS.length, 5);
  assert.deepEqual(resolveMobileRadarTopics(null, { roleTitle: "Dijital Eczane Asistanı" }), ["saglik-eczane", "yapay-zeka"]);
  assert.deepEqual(resolveMobileRadarTopics(["finans-kobi", "gecersiz", "yapay-zeka"]), ["finans-kobi", "yapay-zeka"]);

  const sampleXml = `<?xml version="1.0" encoding="UTF-8"?><rss><channel>
    <item>
      <title><![CDATA[Yapay Zekâ Ajanları Mobilde Yaygınlaşıyor - Teknoloji Gündemi]]></title>
      <link>https://example.com/haber/ai-ajan</link>
      <source url="https://example.com">Teknoloji Gündemi</source>
      <pubDate>Thu, 17 Dec 2026 07:00:00 GMT</pubDate>
    </item>
    <item>
      <title>&lt;script&gt;x&lt;/script&gt;KOBİ &amp; Ödeme Trendleri</title>
      <link>javascript:alert(1)</link>
      <source>Finans Haber</source>
    </item>
  </channel></rss>`;

  const parsed = parseNewsRssXml(sampleXml, 4);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].title, "Yapay Zekâ Ajanları Mobilde Yaygınlaşıyor");
  assert.equal(parsed[0].source, "Teknoloji Gündemi");
  assert.equal(parsed[0].link, "https://example.com/haber/ai-ajan");
  assert.ok(!parsed[1].title.includes("<script>"));
  assert.equal(parsed[1].link, "", "javascript: bağlantısı temizlenmeli");

  const liveDigest = await fetchSectorRadarDigest({
    topics: ["yapay-zeka", "finans-kobi"],
    agentName: "Saha Ajanım",
    fetchImpl: async () => new Response(sampleXml, { status: 200 }),
  });
  assert.equal(liveDigest.mode, "canli");
  assert.equal(liveDigest.items.length, 2);
  assert.equal(liveDigest.items[0].badge, "Canlı Haber");

  const fallbackDigest = await fetchSectorRadarDigest({
    topics: ["yapay-zeka"],
    agentName: "Saha Ajanım",
    fetchImpl: async () => { throw new Error("offline"); },
  });
  assert.equal(fallbackDigest.mode, "rehber");
  assert.equal(fallbackDigest.items[0].badge, "Radar Önerisi");

  const rEvolved = evolveMobileUiFromCommand({ templateId: "saha-hizli" }, "Finans haberlerini de radara ekle", { name: "Saha Ajanım" });
  assert.ok(rEvolved.mobileUi.radarTopics.includes("finans-kobi"));
  assert.ok(rEvolved.changes.some((c) => /Finans/i.test(c)));
});

test("v8.10.0: 4 canlı ses karakteri kataloğu ve eşleştirmesi doğru çalışır", () => {
  assert.equal(MOBILE_VOICE_STYLES.length, 4);
  assert.deepEqual(MOBILE_VOICE_STYLES.map((v) => v.voiceName), ["Zephyr", "Aoede", "Puck", "Kore"]);
  assert.equal(resolveMobileVoiceStyle("enerjik").voiceName, "Puck");
  assert.equal(resolveMobileVoiceStyle("yonetici").voiceName, "Aoede");
  assert.equal(resolveMobileVoiceStyle("gecersiz").voiceName, "Zephyr");
});
