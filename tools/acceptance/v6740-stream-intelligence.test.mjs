import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(p, "utf8");

test("v6.74.0 istem kutusunun üstündeki yığılan durum çubukları kaldırıldı ve akış içi Antigravity zekâsı bağlandı", () => {
  const html = read("index.html");
  const css = read("spectrum/stream-intelligence.css");
  const js = read("spectrum/stream-intelligence.js");

  assert.match(html, /const VERSION="6\.74\.0";/);
  assert.match(html, /href="spectrum\/stream-intelligence\.css\?v=6\.74\.0"/);
  assert.match(html, /src="spectrum\/stream-intelligence\.js\?v=6\.74\.0"/);
  assert.match(html, /const \{StreamIntelligenceHeader\}=window\.GitmappStreamIntelligence\(\{/);

  // Prompt alanında (ws-in) artık workspaceFlow() ve BuildStatus yığılmıyor
  assert.doesNotMatch(html, /<div class=\$\{"ws-in"[^]*?\$\{!editing&&workspaceFlow\(\)\}/);
  assert.doesNotMatch(html, /<div class=\$\{"ws-in"[^]*?<\$\{BuildStatus\}/);

  // Çalışma alanı düğmesi üst çubuğa ve akış kartına taşındı
  assert.match(html, /class="btn g s wh-open-ws"/);
  assert.match(html, /<\$\{StreamIntelligenceHeader\}/);

  // Erişilebilirlik, açık tema ve hareket azaltma
  assert.match(css, /\.gm-si-card/);
  assert.match(css, /\.gm-si-chat/);
  assert.match(css, /\.gm-si-done-bar/);
  assert.match(css, /:root\[data-spectrum="light"\] \.gm-si-card/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(js, /window\.GitmappStreamIntelligence\s*=\s*function/);
});

test("v6.73.0 StreamIntelligence VM testi: Uygulama, Web, Oyun, Sohbet, Plan ve Kod İnceleme akışları bağlama göre ayrışır", () => {
  const js = read("spectrum/stream-intelligence.js");
  const htmlTag = (strings, ...vals) => ({ strings, vals });
  const sandbox = { window: {}, Blob };
  vm.runInNewContext(js, sandbox);

  const mod = sandbox.window.GitmappStreamIntelligence({
    React: {},
    html: htmlTag,
    Icon: ({ n }) => ({ icon: n }),
    clTime: (s) => `${s} sn`,
    prettyModel: (m) => m || "",
    studioCount: (n) => String(n),
    studioStage: () => ["output", "Kod alınıyor"],
    studioStatus: () => "Önizleme hazır",
    studioFailed: (l) => !!l?.error,
  });

  // 1. Uygulama modu: ekran/bölüm, duyarlı düzen, yerel kayıt sinyallerini çıkarır
  const appHtml = `<html><head><title>Klinik Takip</title><style>:root{--a:#111}@media(max-width:700px){}</style></head><body><header></header><main><section></section><nav></nav></main><script>localStorage.setItem('a','1')</script></body></html>`;
  const appTel = mod.buildTelemetry({
    log: { kind: "build", running: true, req: { tur: "app" }, events: ["connected", "receiving", "structure", "styles", "scripts"] },
    live: appHtml,
    elapsed: 12,
  });
  assert.equal(appTel.profile.id, "app");
  assert.equal(appTel.profile.badge, "Uygulama");
  assert.equal(appTel.steps.length, 5);
  assert.ok(appTel.chips.some((c) => c.id === "storage" && c.label === "Yerel kayıt"));
  assert.ok(appTel.chips.some((c) => c.id === "responsive"));

  // 2. Web Sitesi modu: SEO meta + animasyon sinyallerini çıkarır
  const siteHtml = `<html><head><title>Mimarlık</title><meta name="description" content="Portföy"><style>@keyframes fade{from{opacity:0}}@media(max-width:800px){}</style></head><body><header></header><section></section><footer></footer></body></html>`;
  const siteTel = mod.buildTelemetry({
    log: { kind: "build", running: true, req: { tur: "site" }, events: ["connected", "receiving", "structure", "styles"] },
    live: siteHtml,
    elapsed: 8,
  });
  assert.equal(siteTel.profile.id, "site");
  assert.equal(siteTel.profile.badge, "Web Sitesi");
  assert.ok(siteTel.chips.some((c) => c.id === "seo"));
  assert.ok(siteTel.chips.some((c) => c.id === "motion"));

  // 3. Oyun modu: Canvas, 60fps döngü, ses ve kontrolleri tanır
  const gameHtml = `<html><body><canvas></canvas><script>requestAnimationFrame(loop);new AudioContext();addEventListener('keydown',()=>{})</script></body></html>`;
  const gameTel = mod.buildTelemetry({
    log: { kind: "build", running: true, req: { tur: "game" }, events: ["connected", "receiving", "structure", "scripts"] },
    live: gameHtml,
    elapsed: 15,
  });
  assert.equal(gameTel.profile.id, "game");
  assert.equal(gameTel.profile.badge, "Oyun");
  assert.ok(gameTel.chips.some((c) => c.id === "canvas"));
  assert.ok(gameTel.chips.some((c) => c.id === "loop"));
  assert.ok(gameTel.chips.some((c) => c.id === "audio"));

  // 4. Sohbet modu: ağır kart yok, kod etiketi yok, sakin fısıltı (gm-si-chat)
  const chatNode = mod.StreamIntelligenceHeader({
    log: { kind: "chat", running: true, events: ["connected", "receiving"] },
    live: "Merhaba, bu bileşeni şöyle kurabilirsin...",
    elapsed: 3,
    isOpen: false,
    flowId: "f1",
    onToggle: () => {},
    onStop: () => {},
  });
  const chatStr = chatNode.strings.join(" ");
  assert.match(chatStr, /gm-si-chat/);
  assert.doesNotMatch(chatStr, /gm-si-card/);
  assert.doesNotMatch(chatStr, /gm-si-kb/);

  // 5. Plan ve Kod İnceleme 3 adımlı özel akışlar kullanır
  const planTel = mod.buildTelemetry({ log: { kind: "plan", running: true, events: ["connected", "receiving"] }, live: "", elapsed: 4 });
  assert.equal(planTel.profile.id, "plan");
  assert.equal(planTel.steps.length, 3);

  const revTel = mod.buildTelemetry({ log: { kind: "review", running: true, events: ["connected", "receiving"] }, live: "", elapsed: 6 });
  assert.equal(revTel.profile.id, "review");
  assert.equal(revTel.steps.length, 3);
});
