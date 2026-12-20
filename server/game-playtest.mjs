// Faz 4 — Oyun Hattı: GDD arketipleri, gri-kutu → playtest hazırlık denetimi,
// Playwright duman testi şablonu ve Godot/Unity/Unreal/Blender MCP reçeteleri.
// Yalnız node: modülleri kullanır (npm bağımlılığı yok).
import crypto from "node:crypto";

const deepFreeze = (value) => {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  Object.freeze(value);
  for (const key of Object.keys(value)) deepFreeze(value[key]);
  return value;
};

const clip = (value, max = 500) =>
  String(value ?? "").replace(/[\u0000-\u0008\u000b-\u001f]/g, "").trim().slice(0, max);

export const GAME_ARCHETYPES = deepFreeze({
  arcade_2d: {
    id: "arcade_2d",
    title: "2D Arcade / Hızlı Refleks",
    engine: "Canvas 2D (requestAnimationFrame + delta time)",
    coreLoop: "Kaç/topla/vur → skor ve kombo kazan → hız ve zorluk artsın → rekor kır → tek tıkla yeniden oyna.",
    greyboxChecklist: [
      "Tek ekranda net oyuncu, engel ve hedef şekilleri (görselsiz de anlaşılır).",
      "requestAnimationFrame içinde delta time (dt <= 0.05) ile kare hızından bağımsız hareket.",
      "Hem klavye (ok/WASD + Space) hem dokunmatik/tıklama kontrolü.",
      "Başlat → Oynanıyor → Duraklat → Oyun Bitti → Yeniden Başla durum makinesi.",
    ],
    polishChecklist: [
      "Çarpışma anında kısa ekran sarsıntısı ve parçacık geri bildirimi.",
      "Artan zorluk eğrisi ve en yüksek skorun localStorage kaydı.",
      "Ses kapatma düğmesi ve visibilitychange ile otomatik duraklatma.",
    ],
    playtestScenarios: [
      "Tek dokunuşla oyun başlıyor ve ilk 3 saniyede ne yapılacağı anlaşılıyor.",
      "Oyun bittikten sonra yeniden başla tuşu skoru, konumu ve zamanlayıcıyı sıfırlıyor.",
      "390 px telefonda kontroller başparmakla rahat kullanılıyor, yatay taşma yok.",
      "Sekme arka plana alınıp dönüldüğünde ani ölüm veya dev dt sıçraması olmuyor.",
    ],
    gddMarkdown: `# 1 Sayfalık GDD — 2D Arcade Oyun

## Çekirdek Döngü
Oyuncu her 5–10 saniyede engellerden kaçıp hedef toplar; her tur hız ve puan çarpanı artar.

## Faz 1: Gri-Kutu (Önce Oynanabilirlik)
- [ ] Oyuncu, engel, hedef ve çarpışma kutuları çalışıyor
- [ ] Klavye + dokunmatik kontrol bağlı
- [ ] Başlat / duraklat / yeniden başla durumları tamam

## Faz 2: Cila ve Playtest
- [ ] Skor ve en yüksek skor (localStorage)
- [ ] Ses kapatma düğmesi ve sekme gizlenince duraklatma
- [ ] 390 px / 834 px / 1440 px taşmasız görünüm
`,
  },
  platformer_2d: {
    id: "platformer_2d",
    title: "2D Platformer / Aksiyon",
    engine: "Canvas 2D / Phaser",
    coreLoop: "Koş ve zıpla → platformları aş → engel/düşmanı geç → kontrol noktasına ulaş → bölümü tamamla.",
    greyboxChecklist: [
      "Yerçekimi, zıplama yüksekliği ve sabit dt çarpışma çözümü kararlı.",
      "Coyote time ve jump buffer ile affedici zıplama hissi.",
      "Ölüm/düşüşte kontrol noktasına veya bölüm başına hızlı dönüş.",
      "Klavye ve dokunmatik yön/zıplama düğmeleri birlikte çalışıyor.",
    ],
    polishChecklist: [
      "Koşma/zıplama/iniş kare animasyonları ve arka plan paralaksı.",
      "Toplanabilir öğe sesi, hasar geri bildirimi ve ses kapatma.",
      "En az 2 farklı zorlukta bölüm ve ilerleme kaydı.",
    ],
    playtestScenarios: [
      "Oyuncu platform köşesine takılmadan zıplayabiliyor.",
      "Ekran dışına düşüşte oyun donmuyor, yeniden doğma çalışıyor.",
      "Mobil dokunmatik düğmeler aynı anda yön + zıplamaya izin veriyor.",
      "Duraklatma menüsü açıldığında fizik döngüsü tamamen duruyor.",
    ],
    gddMarkdown: `# 1 Sayfalık GDD — 2D Platformer

## Çekirdek Döngü
Oyuncu platformlar arasında ilerler, tuzakları aşar ve bölüm çıkışına ulaşır.

## Faz 1: Gri-Kutu
- [ ] Sabit dt fizik, yerçekimi ve platform çarpışması
- [ ] Coyote time + jump buffer
- [ ] Klavye ve dokunmatik kontroller

## Faz 2: Cila ve Playtest
- [ ] Bölüm sonu, yeniden başla ve en iyi süre/skor (localStorage)
- [ ] Sekme arka plan duraklatması ve ses kapatma
- [ ] 390 px telefonda rahat başparmak alanı
`,
  },
  three_3d: {
    id: "three_3d",
    title: "3B Web Oyunu (Three.js)",
    engine: "Three.js / WebGL (+ 2.5B Canvas yedeği)",
    coreLoop: "3B sahnede yönlen → derinlikteki hedefleri/kapıları yakala → kamera ve ışık eşliğinde hızlan.",
    greyboxChecklist: [
      "Three.js sahnesi, kamera, ışık ve temiz resize işleyicisi.",
      "WebGL kullanılamıyorsa 2.5B perspektif canvas yedeği.",
      "Eski THREE.Clock yerine performance.now() tabanlı delta time.",
      "Klavye + dokunmatik/sürükleme kamera veya yön kontrolü.",
    ],
    polishChecklist: [
      "Çarpışma geri bildirimi, sis/derinlik kontrastı ve düşük GPU modu.",
      "Başlat/duraklat/yeniden başla ve en yüksek skor kaydı.",
      "Bellek temizliği (dispose) ve sekme gizlenince döngü durdurma.",
    ],
    playtestScenarios: [
      "WebGL kapalı ortamda yedek 2.5B görünüm boş ekran vermeden çalışıyor.",
      "Pencere boyutu değiştiğinde kamera en-boy oranı bozulmuyor.",
      "60 saniyelik kesintisiz oyunda FPS belirgin şekilde düşmüyor.",
      "Mobilde tek parmak yönlendirme ve duraklatma düğmesi çalışıyor.",
    ],
    gddMarkdown: `# 1 Sayfalık GDD — 3B Web Oyunu

## Çekirdek Döngü
Oyuncu 3B alanda derinlik ve perspektif algısıyla engelleri aşar ve puan toplar.

## Faz 1: Gri-Kutu
- [ ] Three.js sahne/kamera/ışık + 2.5B canvas yedeği
- [ ] performance.now() tabanlı delta time (eski THREE.Clock yok)
- [ ] Klavye ve dokunmatik yönlendirme

## Faz 2: Cila ve Playtest
- [ ] Başlat / duraklat / yeniden başla ve skor kaydı
- [ ] Resize ve sekme gizlenince duraklatma
- [ ] 390 px telefonda ve masaüstünde FPS kontrolü
`,
  },
  turn_strategy: {
    id: "turn_strategy",
    title: "Tur Tabanlı / Strateji / Bulmaca",
    engine: "DOM / SVG / Canvas durum makinesi",
    coreLoop: "Tahtayı oku → hamle seç → anında görsel sonuç al → skor/seviye ilerlesin → stratejiyi geliştir.",
    greyboxChecklist: [
      "Tek kaynaklı (single source of truth) deterministik oyun durumu.",
      "Geçersiz hamle engeli ve net görsel hamle geri bildirimi.",
      "Kazanma, kaybetme, berabere ve yeni oyun/geri al akışı.",
      "Klavye ve dokunmatik/tıklama ile erişilebilir hücre kontrolleri.",
    ],
    polishChecklist: [
      "Kademeli zorluk veya rakip yapay zekâ seviye seçici.",
      "Hamle geçmişi, ipucu veya ses kapatma düğmesi.",
      "En yüksek skor / kazanma serisinin localStorage kaydı.",
    ],
    playtestScenarios: [
      "Oyun bittikten sonra tahta kilitleniyor, ekstra hamle yapılamıyor.",
      "Yeniden başla tüm sayaçları, tahtayı ve tur sırasını sıfırlıyor.",
      "390 px telefonda tahta taşmadan tek ekrana sığıyor.",
      "Hızlı ardışık tıklamalar yarış durumu veya çift hamle üretmiyor.",
    ],
    gddMarkdown: `# 1 Sayfalık GDD — Tur Tabanlı / Bulmaca

## Çekirdek Döngü
Oyuncu sınırlı hamle veya tur içinde en iyi seçimi yaparak kazanma koşuluna ulaşır.

## Faz 1: Gri-Kutu
- [ ] Deterministik tahta/tur durum makinesi
- [ ] Geçersiz hamle engeli ve net kazanma/kaybetme ekranı
- [ ] Klavye ve dokunmatik seçim desteği

## Faz 2: Cila ve Playtest
- [ ] Skor/seri kaydı (localStorage) ve yeniden başla
- [ ] Ses kapatma ve erişilebilir düğme etiketleri
- [ ] Mobil 390 px tek ekran sığma kontrolü
`,
  },
});

export const MCP_ENGINE_RECIPES = deepFreeze({
  godot: {
    id: "godot",
    title: "Godot 4.x MCP",
    recommendedRepo: "Coding-Solo/godot-mcp",
    mcpServerConfig: {
      mcpServers: {
        godot: {
          command: "npx",
          args: ["-y", "godot-mcp"],
          env: {
            GODOT_PATH: "/path/to/godot",
          },
        },
      },
    },
    setupSteps: [
      "Godot 4 projesini Git deposu olarak başlat ve ilk temiz checkpoint commit'ini al.",
      "Proje kökünde .mcp.json dosyasını oluştur ve GODOT_PATH yolunu kendi sistemine göre güncelle.",
      "Ajanı başlatıp önce sahne ağacını okut; değişiklik yapmadan önce node yapısını doğrulat.",
      "Her mekanik değişiminden sonra projeyi çalıştırıp debug konsol çıktısını ajanla oku.",
    ],
    safeWorkflowRules: [
      "Önce oynanabilir gri-kutu (greybox) sahneyi kur; final sanat/ses varlıklarını insan sahipliğinde tut.",
      "Sahne (.tscn) veya proje ayarlarını değiştirmeden önce mutlaka Git checkpoint al.",
      "Kör kopyala-yapıştır GDScript yerine MCP üzerinden sahneyi ve hata logunu oku.",
      "Üç başarısız düzeltme denemesinde yamayı bırak, son çalışan commit'e dön.",
    ],
  },
  unity: {
    id: "unity",
    title: "Unity 6 / MCP",
    recommendedRepo: "CoplayDev/unity-mcp",
    mcpServerConfig: {
      mcpServers: {
        unity: {
          command: "npx",
          args: ["-y", "unity-mcp-server"],
          env: {
            UNITY_PROJECT_PATH: "/path/to/unity-project",
          },
        },
      },
    },
    setupSteps: [
      "Unity Package Manager üzerinden MCP köprü paketini kur ve editörü açık tut.",
      "Proje kökünde .mcp.json dosyasını oluştur ve UNITY_PROJECT_PATH yolunu güncelle.",
      "Sahne hiyerarşisini ve Console loglarını ajana okutarak bağlantı sağlığını doğrula.",
      "Her C# betik değişikliğinden sonra derleme hatası = 0 kontrolü yap.",
    ],
    safeWorkflowRules: [
      "Prefab ve sahne değişikliklerinden önce Git/LFS checkpoint al.",
      "Her adımda tek bir mekanik (ör. hareket veya çarpışma) ekle ve Play modunda test et.",
      "Oyuncunun doğrudan gördüğü final görsel ve ses varlıklarını insan incelemesinden geçir.",
      "Konsol derleme hatası varken yeni özellik isteme.",
    ],
  },
  unreal: {
    id: "unreal",
    title: "Unreal Engine 5.8+ MCP",
    recommendedRepo: "ue-mcp / Epic Unreal MCP (5.8+)",
    mcpServerConfig: {
      mcpServers: {
        unreal: {
          command: "npx",
          args: ["-y", "ue-mcp"],
          env: {
            UNREAL_PROJECT_PATH: "/path/to/project.uproject",
          },
        },
      },
    },
    setupSteps: [
      "Unreal Engine 5.8+ üzerinde yerleşik Experimental MCP eklentisini etkinleştir (5.7 ve altı için topluluk sunucusu seç).",
      "Yerel .mcp.json yapılandırmasını oluştur; sunucuyu yalnız localhost üzerinde ve kimliksiz dış ağa açmadan çalıştır.",
      "Ajanın diskteki C++ başlıklarını ve varlık listesini okumasını doğrula.",
      "Blueprint/C++ değişikliklerinden sonra derleme ve PIE (Play In Editor) duman testini koş.",
    ],
    safeWorkflowRules: [
      "Canlı/paylaşılan Unreal seviyesine doğrudan toplu değişiklik yapma; ayrı test seviyesinde dene.",
      "MCP sunucusunu asla genel internete açma (yalnız localhost).",
      "Final sanat, ses ve karakter varlıklarını ekip incelemesinden geçir (GDC 2026 ilkesi).",
      "Her büyük sahne değişikliği öncesi kaynak kontrol checkpoint'i al.",
    ],
  },
  blender: {
    id: "blender",
    title: "Blender 3B Varlık MCP",
    recommendedRepo: "EL4CTEO/rust-blender-mcp",
    mcpServerConfig: {
      mcpServers: {
        blender: {
          command: "npx",
          args: ["-y", "blender-mcp"],
          env: {
            BLENDER_HOST: "127.0.0.1",
            BLENDER_PORT: "9876",
          },
        },
      },
    },
    setupSteps: [
      "Blender eklentisini kurup yalnız 127.0.0.1 yerel dinleyicisini başlat.",
      ".mcp.json içine yerel port yapılandırmasını ekle.",
      "İlk denemede basit bir gri-kutu (blockout) obje üret ve poly sayısını doğrula.",
      "Oyun motoruna aktarmadan önce UV, ölçek ve glTF/FBX dışa aktarım ayarlarını kontrol et.",
    ],
    safeWorkflowRules: [
      "Blender MCP'yi prototip/blockout ve tekrar eden sahne hazırlığı için kullan.",
      "Oyuncuya giden final model ve dokular için insan sanatçı onayı uygula.",
      "Her toplu sahne betiğinden önce .blend dosyasını yedekle.",
      "Yüksek poligonlu çıktıları doğrudan web oyununa (Three.js) aktarma; LOD/optimize et.",
    ],
  },
});

const CORP_JUNK_RE = /wa\.me\/|bize\s+ulaşın|bülten\s+aboneliği/i;
const RELATIVE_BROKEN_ASSET_RE = /<img\b[^>]*\bsrc\s*=\s*["'](?:\.\/)?(?:images?|img|assets)\/[^"']+["']/i;

export function auditGamePlaytestReadiness(rawHtml, { prompt = "" } = {}) {
  const html = String(rawHtml || "");
  const cleanHtml = html.replace(/<!--[\s\S]*?-->/g, "");
  const promptStr = String(prompt || "");

  const hasRaf = /requestAnimationFrame/i.test(cleanHtml);
  const hasDelta = /\b(?:dt|delta|deltaTime)\b|Math\.min\s*\(\s*0?\.\d+/i.test(cleanHtml);
  const hasTurnLoop = /(?:skor|score|puan|tur\b|round|hamle|kazan|kaybet|düello)/i.test(cleanHtml) && /(?:addEventListener|onclick)/i.test(cleanHtml);
  const loopStatus = (hasRaf && hasDelta) || (!hasRaf && hasTurnLoop) ? "passed" : hasRaf || hasTurnLoop ? "warn" : "failed";

  const hasKeyboard = /keydown|keyup/i.test(cleanHtml);
  const hasTouch = /pointerdown|touchstart|click/i.test(cleanHtml);
  const dualStatus = hasKeyboard && hasTouch ? "passed" : hasKeyboard || hasTouch ? "warn" : "failed";

  const hasPause = /(?:duraklat|pause)/i.test(cleanHtml);
  const hasRestart = /(?:yeniden\s+başla|yeniden\s+oyna|restart|play\s*again)/i.test(cleanHtml);
  const hasVisibility = /visibilitychange|\bblur\b/i.test(cleanHtml);
  const lifecycleStatus = hasPause && hasRestart && hasVisibility ? "passed" : hasRestart || hasPause ? "warn" : "failed";

  const hasScore = /(?:skor|score|puan|high\s*score|en\s*yüksek)/i.test(cleanHtml);
  const hasLocalSave = /localStorage/i.test(cleanHtml);
  const scoreStatus = hasScore && hasLocalSave ? "passed" : hasScore ? "warn" : "warn";

  const usesAudio = /AudioContext|webkitAudioContext|<audio\b/i.test(cleanHtml);
  const hasMute = /(?:mute|sesi?\s*kapat|sessiz|ses\s*aç)/i.test(cleanHtml);
  const audioStatus = !usesAudio || hasMute ? "passed" : "warn";

  const hasCorpJunk = CORP_JUNK_RE.test(cleanHtml);
  const hasBrokenAsset = RELATIVE_BROKEN_ASSET_RE.test(cleanHtml);
  const scopeStatus = hasCorpJunk || hasBrokenAsset ? "failed" : "passed";

  const wantsOrUses3D = /3\s*boyutlu|\b3d\b|\b3b\b|three\.?js|webgl/i.test(promptStr) || /THREE\.|webgl/i.test(cleanHtml);
  const usesDeprecatedClock = /new\s+THREE\.Clock\s*\(/i.test(cleanHtml);
  const hasFallback25D = /2\.5\s*[bd]|canvas.*2d|getContext\s*\(\s*["']2d["']\s*\)/i.test(cleanHtml);
  const threeStatus = !wantsOrUses3D
    ? "passed"
    : usesDeprecatedClock
      ? "warn"
      : /THREE\.|webgl/i.test(cleanHtml) && hasFallback25D
        ? "passed"
        : "warn";

  const checks = [
    {
      id: "loop_and_delta",
      label: "Oyun döngüsü ve delta-time",
      status: loopStatus,
      detail:
        loopStatus === "passed"
          ? hasRaf
            ? "requestAnimationFrame ve delta-time (kare hızı bağımsız) akışı doğrulandı."
            : "Tur tabanlı oyun durumu ve etkileşim döngüsü doğrulandı."
          : loopStatus === "warn"
            ? "Oyun döngüsü var ancak delta-time (dt) sınırı eksik olabilir."
            : "Oyun döngüsü veya tur mantığı bulunamadı.",
    },
    {
      id: "dual_controls",
      label: "Klavye ve dokunmatik kontroller",
      status: dualStatus,
      detail:
        dualStatus === "passed"
          ? "Hem klavye hem dokunmatik/tıklama kontrolü bağlı."
          : dualStatus === "warn"
            ? "Yalnız tek giriş türü bulundu; klavye + dokunmatik birlikte desteklenmeli."
            : "Oyuncu kontrol dinleyicisi bulunamadı.",
    },
    {
      id: "lifecycle_states",
      label: "Başlat, duraklat, yeniden başla ve sekme koruması",
      status: lifecycleStatus,
      detail:
        lifecycleStatus === "passed"
          ? "Duraklat, yeniden başla ve visibilitychange sekme koruması mevcut."
          : lifecycleStatus === "warn"
            ? "Duraklat, yeniden başla veya visibilitychange sekme duraklatması eksik."
            : "Duraklat ve yeniden başla durumları bulunamadı.",
    },
    {
      id: "score_persistence",
      label: "Skor ve en yüksek skor kaydı",
      status: scoreStatus,
      detail:
        scoreStatus === "passed"
          ? "Skor takibi ve localStorage rekor kaydı mevcut."
          : hasScore
            ? "Skor var ancak en yüksek skor için localStorage kaydı saptanmadı."
            : "Skor/puan göstergesi saptanmadı.",
    },
    {
      id: "audio_mute",
      label: "Ses ve sessize alma kontrolü",
      status: audioStatus,
      detail:
        audioStatus === "passed"
          ? usesAudio
            ? "Ses motoru ve sessize alma düğmesi mevcut."
            : "Ses motoru kullanılmıyor; sessize alma riski yok."
          : "AudioContext/audio kullanılıyor ancak ses kapatma düğmesi bulunamadı.",
    },
    {
      id: "pure_game_scope",
      label: "Saf oyun kapsamı ve varlık yolu",
      status: scopeStatus,
      detail:
        scopeStatus === "passed"
          ? "Kurumsal site kirliliği ve kırık göreli görsel yolu yok."
          : hasCorpJunk
            ? "Oyunda istenmeyen kurumsal öğe (WhatsApp/iletişim/bülten) bulundu."
            : "Kırık göreli varlık yolu (images/...) bulundu.",
    },
    {
      id: "three_3d_fallback",
      label: "3B WebGL yedeği ve güncel API",
      status: threeStatus,
      detail:
        !wantsOrUses3D
          ? "2B oyun; 3B/WebGL yedeği gerekmiyor."
          : usesDeprecatedClock
            ? "Eski THREE.Clock kullanımı saptandı; performance.now() tabanlı delta-time tercih et."
            : threeStatus === "passed"
              ? "3B sahne ve 2.5B/2D yedek çizim birlikte mevcut."
              : "3B/WebGL isteğinde yedek 2.5B/2D canvas yolu eklenmeli.",
    },
  ];

  const failedCount = checks.filter((c) => c.status === "failed").length;
  const warnCount = checks.filter((c) => c.status === "warn").length;
  const score = Math.max(0, Math.min(100, 100 - failedCount * 28 - warnCount * 8));
  const grade = score >= 90 ? "A" : score >= 75 ? "B" : score >= 60 ? "C" : "D";
  const passed = failedCount === 0;
  const stage = !passed ? "needs_work" : warnCount === 0 ? "playtest_ready" : "greybox_ready";

  const playtestChecklist = [
    "Tek tıkla başlatma ve ilk 3 saniyede anlaşılır hedef.",
    "Duraklatma, sekme değiştirme ve yeniden başlatmada temiz durum sıfırlama.",
    "390 px telefonda dokunmatik kontrol rahatlığı ve sıfır yatay taşma.",
    "60 saniyelik kesintisiz oyunda akıcı FPS ve sıfır konsol hatası.",
  ];

  const summary =
    stage === "playtest_ready"
      ? `Oyun playtest'e hazır (${score}/100 · ${grade}) · canlı oynanış testi bekliyor.`
      : stage === "greybox_ready"
        ? `Gri-kutu hazır (${score}/100 · ${grade}) · ${warnCount} iyileştirme notu var.`
        : `Oyunda düzeltilmesi gereken ${failedCount} kritik bulgu var (${score}/100 · ${grade}).`;

  return {
    passed,
    score,
    grade,
    stage,
    failedCount,
    warnCount,
    checks,
    playtestChecklist,
    summary,
  };
}

export function buildPlaytestMarkdown({ title = "Oyun", archetype = "arcade_2d" } = {}) {
  const arch = GAME_ARCHETYPES[archetype] || GAME_ARCHETYPES.arcade_2d;
  const cleanTitle = clip(title || "Oyun", 80).replace(/[\r\n#]+/g, " ") || "Oyun";
  return [
    `# PLAYTEST.md — ${cleanTitle}`,
    "",
    `**Arketip:** ${arch.title} (\`${arch.id}\`)`,
    `**Motor:** ${arch.engine}`,
    `**Çekirdek döngü:** ${arch.coreLoop}`,
    "",
    "## 1. Gri-Kutu (Greybox) Kontrol Listesi",
    ...arch.greyboxChecklist.map((item) => `- [ ] ${item}`),
    "",
    "## 2. Cila ve Performans / FPS",
    ...arch.polishChecklist.map((item) => `- [ ] ${item}`),
    "- [ ] 60 saniyelik oyunda belirgin FPS düşüşü veya bellek sızıntısı yok.",
    "- [ ] Eski `THREE.Clock` yerine `performance.now()` delta-time kullanıldı (3B ise).",
    "",
    "## 3. Canlı Playtest Senaryoları",
    ...arch.playtestScenarios.map((item) => `- [ ] ${item}`),
    "",
    "## 4. Geri Dönüş Kuralı",
    "- Fizik/kontrol hatası 3 denemede çözülmüyorsa yama yapmayı durdur, son çalışan commit'e dön ve Plan modunda tek mekaniği yeniden kur.",
    "",
  ].join("\n");
}

export function buildPlaytestSmokeSnippet() {
  return [
    '// Playwright oyun playtest duman testi şablonu (önizleme/lokal HTML için)',
    'import { chromium } from "playwright";',
    'import assert from "node:assert/strict";',
    'import { readFileSync } from "node:fs";',
    '',
    'const html = readFileSync("www/index.html", "utf8");',
    'const browser = await chromium.launch();',
    'try {',
    '  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });',
    '  const errors = [];',
    '  page.on("pageerror", (e) => errors.push(e.message));',
    '  await page.route("**/*", (route) =>',
    '    route.request().url() === "https://playtest.invalid/"',
    '      ? route.fulfill({ contentType: "text/html", body: html })',
    '      : route.abort()',
    '  );',
    '  await page.goto("https://playtest.invalid/", { timeout: 15000 });',
    '  const startBtn = page.locator("[data-gm-start], button:has-text(\'Başla\')").first();',
    '  if (await startBtn.count()) await startBtn.click();',
    '  await page.keyboard.press("ArrowRight");',
    '  await page.waitForTimeout(200);',
    '  await page.touchscreen.tap(195, 420);',
    '  await page.waitForTimeout(200);',
    '  const pauseBtn = page.locator("button:has-text(\'Duraklat\'), button:has-text(\'Pause\')").first();',
    '  if (await pauseBtn.count()) await pauseBtn.click();',
    '  const restartBtn = page.locator("button:has-text(\'Yeniden\'), button:has-text(\'Restart\')").first();',
    '  if (await restartBtn.count()) await restartBtn.click();',
    '  assert.deepEqual(errors, [], "Oyun çalışma zamanı hatası verdi");',
    '} finally {',
    '  await browser.close();',
    '}',
    '',
  ].join("\n");
}

function parseJsonSafe(raw, fallback) {
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function registerGamePlaytest({ db, route, need, str }) {
  db.exec(`CREATE TABLE IF NOT EXISTS game_playtest_runs(
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      archetype TEXT NOT NULL,
      score INTEGER NOT NULL,
      grade TEXT NOT NULL,
      passed INTEGER NOT NULL,
      stage TEXT NOT NULL,
      checks_json TEXT NOT NULL,
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );`);

  const q = (s) => db.prepare(s);
  const textOf = (value, max, label) => (str ? str(value ?? "", max, label) : clip(value, max));

  route("GET", "/api/studio/game-harness/catalog", () => ({
    archetypes: GAME_ARCHETYPES,
    mcpRecipes: MCP_ENGINE_RECIPES,
  }));

  route("POST", "/api/studio/game-harness/audit", ({ body, user }) => {
    need(user, 401, "Oyun playtest denetimi için giriş yap.");
    const html = typeof body?.html === "string" ? body.html : "";
    need(html.length > 0 && html.length <= 1500000, 400, "Denetlenecek geçerli bir oyun HTML belgesi gönder (en çok 1.5 MB).");
    const prompt = textOf(body?.prompt || "", 4000, "İstek");
    const title = textOf(body?.title || "Oyun", 80, "Oyun adı") || "Oyun";
    const archetype = GAME_ARCHETYPES[body?.archetype] ? body.archetype : /THREE\.|webgl|3\s*boyut/i.test(html) ? "three_3d" : "arcade_2d";
    const report = auditGamePlaytestReadiness(html, { prompt });
    let runId = null;
    if (body?.save === true) {
      runId = crypto.randomUUID();
      const notes = textOf(body?.notes || "", 500, "Notlar");
      q(
        `INSERT INTO game_playtest_runs(id, user_id, title, archetype, score, grade, passed, stage, checks_json, notes)
         VALUES(?,?,?,?,?,?,?,?,?,?)`
      ).run(runId, user.id, title, archetype, report.score, report.grade, report.passed ? 1 : 0, report.stage, JSON.stringify(report.checks), notes);
    }
    return {
      ...(runId ? { runId } : {}),
      title,
      archetype,
      ...report,
    };
  });

  route("GET", "/api/studio/game-harness/runs", ({ user }) => {
    need(user, 401, "Playtest geçmişini görmek için giriş yap.");
    const rows = q(
      `SELECT id, title, archetype, score, grade, passed, stage, checks_json, notes, created_at
       FROM game_playtest_runs WHERE user_id=? ORDER BY rowid DESC LIMIT 25`
    ).all(user.id);
    return {
      runs: rows.map((row) => ({
        id: row.id,
        title: row.title,
        archetype: row.archetype,
        score: row.score,
        grade: row.grade,
        passed: !!row.passed,
        stage: row.stage,
        checks: parseJsonSafe(row.checks_json, []),
        notes: row.notes || "",
        createdAt: row.created_at,
      })),
    };
  });

  route("POST", "/api/studio/game-harness/mcp-config", ({ body, user }) => {
    need(user, 401, "Motor MCP yapılandırması için giriş yap.");
    const engine = textOf(body?.engine || "", 30, "Motor").toLowerCase();
    const recipe = MCP_ENGINE_RECIPES[engine];
    need(recipe, 400, "Desteklenen motor seç: godot, unity, unreal veya blender.");
    const projectName = textOf(body?.projectName || "Oyun Projesi", 80, "Proje adı") || "Oyun Projesi";
    const archKey = engine === "blender" || engine === "unreal" ? "three_3d" : "platformer_2d";
    return {
      engine: recipe.id,
      title: recipe.title,
      recommendedRepo: recipe.recommendedRepo,
      mcpJson: JSON.stringify(recipe.mcpServerConfig, null, 2) + "\n",
      setupSteps: recipe.setupSteps,
      safeWorkflowRules: recipe.safeWorkflowRules,
      gddMd: `# ${projectName}\n\n` + GAME_ARCHETYPES[archKey].gddMarkdown.replace(/^# .*\n\n/, ""),
    };
  });
}
