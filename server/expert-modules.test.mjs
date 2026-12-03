import test from "node:test";
import assert from "node:assert/strict";
import { EXPERT_MODULES, resolveExpertModules } from "./expert-modules.mjs";

test("uzman modül kataloğu zorunlu sınıflandırma alanlarını taşır", () => {
  assert.equal(EXPERT_MODULES.length, 12);
  assert.equal(new Set(EXPERT_MODULES.map((module) => module.id)).size, EXPERT_MODULES.length);
  for (const module of EXPERT_MODULES) {
    assert.ok(module.category, module.id);
    assert.ok(module.targets.length, module.id);
    assert.ok(module.capabilities.length, module.id);
    assert.ok(module.signals.length, module.id);
    assert.ok(module.verification.length, module.id);
    assert.ok(module.sourceUrl.startsWith("https://github.com/"), module.id);
    assert.ok(module.license, module.id);
  }
});

test("tasarım iyileştirme görevi için ilgili uzmanları otomatik seçer", () => {
  const result = resolveExpertModules({
    task: "Rebours hero bölümünün arayüzünü modernleştir, mobil taşmayı ve kontrastı düzelt",
    paths: ["package.json", "src/App.tsx", "src/styles.css"]
  });
  assert.ok(result.modules.some((module) => module.id === "impeccable"));
  assert.ok(result.modules.length <= 3);
  assert.match(result.text, /OTOMATİK SEÇİLEN UZMAN MODÜLLER/);
  assert.match(result.text, /DOĞRULAMA/);
});

test("referans, hareket, video ve 3B işleri farklı kategorilere yönlenir", () => {
  const reference = resolveExpertModules({ task: "Bu referans URL sitesini analiz et ve özgün plan çıkar" });
  assert.equal(reference.modules[0].id, "site-clone");

  const motion = resolveExpertModules({ task: "Ürün sayfasına scroll ve reduced motion destekli animasyon ekle" });
  assert.ok(motion.modules.some((module) => module.id === "oil-motion"));

  const video = resolveExpertModules({ task: "Uygulama için 20 saniyelik tanıtım videosu ve storyboard üret" });
  assert.equal(video.modules[0].id, "animate");

  const three = resolveExpertModules({ task: "Blender modelini GLTF ile Three.js ürün görüntüleyicisine taşı" });
  assert.ok(three.modules.some((module) => module.id === "blender-to-web"));
});

test("oyun görevinde yalnız ilgili UI, hareket veya 3B uzmanları seçilir", () => {
  const result = resolveExpertModules({
    task: "Three.js ile mobil uyumlu 3D oyun arayüzü ve HUD geliştir",
    paths: ["package.json", "src/game.ts", "src/Hud.tsx"]
  });
  assert.ok(result.modules.some((module) => ["react-bits", "oil-motion", "blender-to-web"].includes(module.id)));
  assert.ok(result.modules.every((module) => module.targets.includes("game") || module.targets.includes("web")));
});

test("açık kullanıcı seçimi otomatik puandan önce gelir", () => {
  const result = resolveExpertModules({ task: "Başlığı değiştir", selected: ["awwwards-jury"], max: 1 });
  assert.equal(result.modules[0].id, "awwwards-jury");
  assert.match(result.modules[0].reason, /seçildi/);
});
