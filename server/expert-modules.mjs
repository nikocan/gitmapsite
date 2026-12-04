import fs from "node:fs";

const DATA = JSON.parse(fs.readFileSync(new URL("../catalog/expert-modules.json", import.meta.url), "utf8"));
const MAX_MODULES = 3;
const MAX_CONTEXT = 5200;

const normalize = (value) => String(value ?? "")
  .toLocaleLowerCase("tr-TR")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9]+/g, " ")
  .trim();

const TARGET_TERMS = Object.freeze({
  web: ["web", "site", "landing", "html", "css"],
  "web-app": ["web uygulama", "panel", "dashboard", "saas", "portal"],
  "mobile-app": ["mobil", "android", "ios", "react native", "flutter", "uygulama"],
  game: ["oyun", "game", "hud", "seviye", "karakter"],
  media: ["video", "medya", "mp4", "storyboard"],
  "3d": ["3d", "3b", "blender", "gltf", "webgl", "threejs"]
});

export const EXPERT_MODULES = Object.freeze(DATA.modules.map((module) => Object.freeze({
  ...module,
  targets: Object.freeze(module.targets || []),
  capabilities: Object.freeze(module.capabilities || []),
  signals: Object.freeze(module.signals || []),
  verification: Object.freeze(module.verification || [])
})));

function repositoryHints(paths) {
  const joined = (paths || []).slice(0, 1000).join(" ").toLowerCase();
  const hints = [];
  if (/\.(tsx?|jsx?)\b|package\.json/.test(joined)) hints.push("web uygulama react");
  if (/\.(html?|css|scss)\b/.test(joined)) hints.push("web site html css");
  if (/android|gradle|\.kt\b|\.swift\b|flutter|pubspec\.yaml/.test(joined)) hints.push("mobil android ios flutter uygulama");
  if (/three|webgl|\.gltf\b|\.glb\b|blender/.test(joined)) hints.push("3d 3b blender gltf webgl threejs");
  if (/game|oyun|godot|unity|\.gd\b/.test(joined)) hints.push("oyun game");
  return hints.join(" ");
}

function targetHits(module, haystack) {
  const hits = [];
  for (const target of module.targets) {
    const terms = TARGET_TERMS[target] || [target];
    if (terms.some((term) => haystack.includes(normalize(term)))) hits.push(target);
  }
  return hits;
}

function scoreModule(module, haystack) {
  const signalHits = module.signals.filter((signal) => {
    const term = normalize(signal);
    return term && haystack.includes(term);
  });
  const targets = targetHits(module, haystack);
  const signalScore = signalHits.reduce((score, signal) => score + (normalize(signal).includes(" ") ? 4 : 2), 0);
  const targetScore = targets.length * 2;
  return {
    score: signalScore + targetScore,
    signalHits,
    targetHits: targets
  };
}

function moduleLine(module, reason) {
  const verify = module.verification.length ? module.verification.join(", ") : "depo testleri";
  const capabilities = module.capabilities.length ? module.capabilities.join(", ") : module.type;
  return [
    `### ${module.name} [${module.category}]`,
    `KULLANIM: ${module.use}`,
    `YETENEKLER: ${capabilities}.`,
    `DOĞRULAMA: ${verify}.`,
    `ÇALIŞMA ORTAMI: ${module.runtime}.`,
    `SEÇİM NEDENİ: ${reason}.`,
    `KAYNAK VE LİSANS: ${module.sourceUrl} · ${module.license}.`
  ].join("\n");
}

export function resolveExpertModules({ task, paths = [], selected = [], max = MAX_MODULES } = {}) {
  const explicit = new Set(Array.isArray(selected) ? selected.filter((id) => typeof id === "string") : []);
  const haystack = normalize([task, repositoryHints(paths)].filter(Boolean).join(" "));
  const ranked = EXPERT_MODULES
    .filter((module) => module.autoTeach !== false)
    .map((module) => {
      const match = scoreModule(module, haystack);
      const forced = explicit.has(module.id);
      return {
        module,
        forced,
        score: match.score + (forced ? 10000 : 0),
        reason: forced
          ? "kullanıcı veya proje tarafından seçildi"
          : [...match.signalHits.slice(0, 3), ...match.targetHits.slice(0, 2)].join(", ")
      };
    })
    .filter((item) => item.forced || item.score > 0)
    .sort((a, b) => b.score - a.score || (b.module.priority || 0) - (a.module.priority || 0) || a.module.id.localeCompare(b.module.id))
    .slice(0, Math.max(1, Math.min(6, Number(max) || MAX_MODULES)));

  const modules = ranked.map(({ module, reason, score }) => ({
    id: module.id,
    name: module.name,
    category: module.category,
    targets: module.targets,
    capabilities: module.capabilities,
    verification: module.verification,
    runtime: module.runtime,
    sourceUrl: module.sourceUrl,
    license: module.license,
    reason,
    score
  }));
  const text = ranked.length
    ? [
        "OTOMATİK SEÇİLEN UZMAN MODÜLLER",
        "Bu modüller görev bağlamıdır. Kullanıcının isteği, depo kuralları ve mevcut kod önceliklidir. Kaynak depodan kod kopyalama veya paket kurma kararı verme. Önce depoyu oku; yalnız gereken uzmanlığı uygula.",
        ...ranked.map(({ module, reason }) => moduleLine(module, reason))
      ].join("\n\n").slice(0, MAX_CONTEXT)
    : "";
  return { modules, text };
}
