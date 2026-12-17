// Gitmapp v6.112.0 — Antigravity Neon Orkestratör (Planla → Uygula → Doğrula)
// Planlama, mimari kararlar, kod inceleme ve kritik onarımları güçlü Planlayıcı (Neon) modeline;
// rutin uygulama, yama, sohbet ve hızlı üretim adımlarını yüksek hızlı Yürütücü (Hydrogen) modeline yönlendirir.
// K5 uyumu: yalnızca node: yerleşik modülleri veya göreceli içe aktarmalar; sıfır dış bağımlılık.

export const NEON_ORCHESTRATOR_ID = "antigravity/neon-orchestrator";

export function isNeonOrchestratorId(modelId) {
  return /^antigravity\/neon-orchestrator$|^gopilot$/i.test(String(modelId || "").trim());
}

export function shouldEscalateRepair({ errorCount = 0, leaked = false, unbalanced = false } = {}) {
  return Number(errorCount) > 0 || Boolean(leaked) || Boolean(unbalanced);
}

function normalizeEffortValue(effort) {
  const v = String(effort || "").trim().toLowerCase();
  return v && v !== "default" ? v : undefined;
}

export function selectOrchestrationPlan({
  availableIds = [],
  envOverrides = {},
  operation = "build",
  hasExistingHtml = false,
  isPatch = false,
  hasApprovedPlan = false,
  fromTodo = false,
  complexity = "moderate",
  userEffort,
  kind = "app",
  hasImages = false,
  resolveProfile,
} = {}) {
  const ids = Array.isArray(availableIds) ? availableIds.filter(Boolean) : [];
  const resolver = typeof resolveProfile === "function" ? resolveProfile : null;
  const neonRes = resolver ? resolver("antigravity/gemini-4-neon", ids, envOverrides) : null;
  const hydroRes = resolver ? resolver("antigravity/gemini-4-hydrogen", ids, envOverrides) : null;

  const plannerModel = neonRes?.resolvedModel || ids[0] || null;
  const executorModel = hydroRes?.resolvedModel || plannerModel || ids[0] || null;
  const cleanEffort = normalizeEffortValue(userEffort);
  const op = String(operation || "build").toLowerCase();
  const brandMeta = { displayBrand: "Gopilot", engineName: "Neon Orkestra" };

  if (op === "plan" || op === "todos") {
    return {
      ...brandMeta,
      mode: "neon-orchestrator",
      strategy: "plan-only",
      activeRole: "planner",
      activeModel: plannerModel,
      plannerModel,
      executorModel,
      activeEffort: cleanEffort || "high",
      plannerEffort: cleanEffort || "high",
      executorEffort: "low",
      creditTier: "hizli",
      runPlanPhase: false,
      badge: "Plan: Neon",
      reason: "Mimari planlama ve adım ayrıştırma güçlü Neon Planlayıcı ile hazırlanıyor.",
    };
  }

  if (op === "review") {
    return {
      ...brandMeta,
      mode: "neon-orchestrator",
      strategy: "review-planner",
      activeRole: "planner",
      activeModel: plannerModel,
      plannerModel,
      executorModel,
      activeEffort: cleanEffort || "high",
      plannerEffort: cleanEffort || "high",
      executorEffort: "medium",
      creditTier: "dengeli",
      runPlanPhase: false,
      badge: "İnceleme: Neon",
      reason: "Kod inceleme, güvenlik ve UX denetimi Neon Planlayıcı ile yürütülüyor.",
    };
  }

  if (op === "copilot" || op === "design" || op === "model-test") {
    if (op === "copilot" && (cleanEffort === "xhigh" || cleanEffort === "max")) {
      return {
        ...brandMeta,
        mode: "neon-orchestrator",
        strategy: "escalated-flagship",
        activeRole: "planner",
        activeModel: plannerModel,
        plannerModel,
        executorModel,
        activeEffort: cleanEffort,
        plannerEffort: cleanEffort,
        executorEffort: "high",
        creditTier: "dengeli",
        runPlanPhase: false,
        badge: "Derin Sohbet: Neon",
        reason: "Derin mod seçildiği için sohbet yanıtı doğrudan Neon Planlayıcı ile hazırlanıyor.",
      };
    }
    const label = op === "copilot" ? "Sohbet" : op === "design" ? "Görsel Tasarım" : "Hızlı Test";
    return {
      ...brandMeta,
      mode: "neon-orchestrator",
      strategy: "execute-only",
      activeRole: "executor",
      activeModel: executorModel,
      plannerModel,
      executorModel,
      activeEffort: cleanEffort || "low",
      plannerEffort: "high",
      executorEffort: cleanEffort || "low",
      creditTier: "hizli",
      runPlanPhase: false,
      badge: `${label}: Hydrogen`,
      reason: `${label} için yüksek hızlı Hydrogen Yürütücü seçildi.`,
    };
  }

  // build (uygulama / site / oyun üretimi veya düzenlemesi)
  if (cleanEffort === "xhigh" || cleanEffort === "max") {
    return {
      ...brandMeta,
      mode: "neon-orchestrator",
      strategy: "escalated-flagship",
      activeRole: "planner",
      activeModel: plannerModel,
      plannerModel,
      executorModel,
      activeEffort: cleanEffort,
      plannerEffort: cleanEffort,
      executorEffort: "high",
      creditTier: "guclu",
      runPlanPhase: false,
      badge: "Tam Güç: Neon",
      reason: "Yüksek akıl yürütme düzeyi (xhigh/max) seçildiği için tüm üretim doğrudan Neon ile yürütülüyor.",
    };
  }

  if (cleanEffort === "low" && !isPatch) {
    return {
      ...brandMeta,
      mode: "neon-orchestrator",
      strategy: "execute-only",
      activeRole: "executor",
      activeModel: executorModel,
      plannerModel,
      executorModel,
      activeEffort: "low",
      plannerEffort: "low",
      executorEffort: "low",
      creditTier: "hizli",
      runPlanPhase: false,
      badge: "Hızlı: Hydrogen",
      reason: "Hızlı mod seçildiği için planlama adımı atlanıp doğrudan hızlı üretim yürütücüsü kullanılıyor.",
    };
  }

  if (isPatch || (hasExistingHtml && complexity === "simple") || fromTodo || hasApprovedPlan) {
    const quick = isPatch || complexity === "simple";
    const ctxReason = isPatch
      ? "Cerrahi yama düzenlemesi doğrudan hızlı Hydrogen Yürütücüye yönlendirildi."
      : fromTodo
        ? "Onaylı ajan adım listesi hızlı ve ekonomik Hydrogen Yürütücü ile uygulanıyor."
        : hasApprovedPlan
          ? "Onaylı yapım planı mevcut olduğu için doğrudan Hydrogen Yürütücü üretime geçiyor."
          : "Mevcut projedeki sade değişiklik Hydrogen Yürütücü ile hızla uygulanıyor.";
    return {
      ...brandMeta,
      mode: "neon-orchestrator",
      strategy: "execute-only",
      activeRole: "executor",
      activeModel: executorModel,
      plannerModel,
      executorModel,
      activeEffort: cleanEffort || (isPatch ? "low" : "medium"),
      plannerEffort: "high",
      executorEffort: cleanEffort || (isPatch ? "low" : "medium"),
      creditTier: quick ? "hizli" : "dengeli",
      runPlanPhase: false,
      badge: quick ? "Yürütme: Hydrogen · 1 Kredi" : "Yürütme: Hydrogen",
      reason: ctxReason,
    };
  }

  const canSplit = Boolean(plannerModel && executorModel && plannerModel !== executorModel);
  const plannerEffort = cleanEffort || (kind === "game" || complexity === "flagship" || hasImages ? "high" : "medium");
  const executorEffort = "medium";

  return {
    ...brandMeta,
    mode: "neon-orchestrator",
    strategy: "plan-then-execute",
    activeRole: "executor",
    activeModel: executorModel,
    plannerModel,
    executorModel,
    activeEffort: executorEffort,
    plannerEffort,
    executorEffort,
    creditTier: "dengeli",
    runPlanPhase: canSplit,
    badge: canSplit ? "Plan: Neon → Yürütme: Hydrogen" : "Neon Orkestratör",
    reason: canSplit
      ? "1. fazda Neon mimariyi ve çerçevesiz tipografi/tasarım kararlarını kurar; 2. fazda Hydrogen tam ürünü hızla yazar."
      : "Tek model kataloğunda Neon Orkestratör mimari planlama ve uygulama disipliniyle tek geçişte üretir.",
  };
}

export function buildOrchestratorPlanMessages({ prompt = "", kind = "app", intent = null, designNote = "" } = {}) {
  const targetLabel = kind === "game" ? "ETKİLEŞİMLİ OYUN" : kind === "site" ? "MODERN WEB SİTESİ" : "ÇALIŞAN UYGULAMA";
  const sectorLine = intent?.sector?.name ? `\nAlgılanan sektör: ${intent.sector.name}` : "";
  const archLine = intent?.uxArchetype?.name
    ? `\nUI/UX arketipi: ${intent.uxArchetype.name}`
    : intent?.gameBlueprint?.name
      ? `\nOyun arketipi: ${intent.gameBlueprint.name}`
      : "";

  const system = `Sen Antigravity Neon Orkestratörünün 1. Faz MİMARİ PLANLAYICISISIN (Neon).
Görevin HTML kodu yazmak DEĞİL; 2. fazdaki hızlı yürütücü (Hydrogen) modelin tek seferde görsel olarak çarpıcı, çerçevesiz, tipografik karakteri güçlü ve hatasız çalışan bir ${targetLabel} üretmesi için kesin ve kısa bir teknik + tasarım planı çıkarmaktır.

Mutlaka şu 4 kısa başlıkta yanıt ver (toplam en fazla 450 kelime, kod bloğu veya HTML yazma):
1. ÇERÇEVESİZ MODERN YÜZEY & PALET: Ağır kutu-içinde-kutu kenarlıkları ve kalın yan çizgileri yasakla; 60-30-10 HSL tokenları (--bg, --surface, --surface-2, --ink, --muted, --accent), temiz tonal katmanlar ve ince 1px ayırıcıları net hex/HSL değerleriyle belirle.
2. TİPOGRAFİK KARAKTER: Ürünün ruhuna uygun Google Fonts başlık + gövde eşleşmesi, akışkan clamp() başlık ölçeği ve sayı/KPI/tablolarda font-variant-numeric: tabular-nums kullanımını belirt.
3. DURUM MAKİNESİ & EKRAN MİMARİSİ: Tekil state yapısı, localStorage kalıcılık anahtarı, ekran/sekme geçişleri ve gerçekçi Türkçe örnek kayıt şemasını tanımla.
4. ETKİLEŞİM & MOBİL DOĞRULAMA: Çalışacak tüm düğme/filtre/formlar, boş/hata durumları ve 390px mobil taşmasız düzen kontrol listesini yaz.`;

  const user = [
    `Hedef tür: ${targetLabel}${sectorLine}${archLine}`,
    designNote ? `Mevcut tasarım tercihi özeti: ${String(designNote).slice(0, 600)}` : "",
    `Kullanıcı isteği: ${String(prompt || "").slice(0, 2600)}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  return [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
}

export function formatOrchestratorBlueprintForExecutor(planText, { plannerModel = "", executorModel = "" } = {}) {
  const clean = String(planText || "").replace(/\r\n/g, "\n").trim().slice(0, 2600);
  if (!clean) return "";
  const head = plannerModel && executorModel
    ? `NEON ORKESTRATÖR MİMARİ PLANI (${plannerModel} → ${executorModel})`
    : "NEON ORKESTRATÖR MİMARİ PLANI";
  return `\n\n${head} (Bu planı birebir uygula; görsel estetiği, tipografiyi ve tüm durum/etkileşim kurallarını eksiksiz koda dök; kullanıcının açık isteği aksi yönde değilse çerçevesiz modern arayüz disiplinini koru):\n${clean}`;
}
