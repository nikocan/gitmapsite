// Gitmapp v6.97.0 — Uçtan Uca GitHub Depo Analiz, Amaç Odaklı Planlama, Bağdaştırıcı ve Masaüstü Paketleme Hattı
// - Depo seçimi sonrası tam ayrıntı + dosya dağılımı + mevcut bağdaştırıcı tespiti
// - Amaç seçimi: "Tasarım için mi" (design), "Geliştirme için mi" (development), "Uçtan Uca Teslim" (full_delivery)
// - Ön/son bağdaştırıcı hazırlığı (GitHub, Supabase, Bulut/VPS, Masaüstü/Yerel uygulama)
// - Sıfır npm bağımlılığı ile Electron, Tauri, Kurulumlu PWA ve Çevrimdışı Tek Dosya masaüstü paketi üretimi
import { randomUUID } from "node:crypto";

export const PURPOSES = Object.freeze({
  design: {
    id: "design",
    label: "Tasarım Odaklı",
    shortLabel: "Tasarım",
    badge: "Görsel & UX",
    summary: "Mevcut iş mantığını koruyarak görsel hiyerarşi, tipografi, renk sistemi, mobil uyum ve etkileşim kalitesini yükseltir.",
    howToProceed: [
      "Önce mevcut ekranın yapısını, renk kontrastını ve mobil kırılım noktalarını tarar.",
      "Bileşen bazlı görsel iyileştirme adımlarını çıkarır; çalışan işlevleri bozmaz.",
      "Her adımda önizlemeyi güncelleyip akışta yapılan görsel farkı raporlar."
    ]
  },
  development: {
    id: "development",
    label: "Geliştirme Odaklı",
    shortLabel: "Geliştirme",
    badge: "Kod & Mimari",
    summary: "Depodaki mimariyi, eksik özellikleri, veri akışını, hata/güvenlik bulgularını ve API/veritabanı bağlantılarını geliştirir.",
    howToProceed: [
      "Depodaki çerçeve, bağımlılık, giriş dosyası ve olası teknik riskleri analiz eder.",
      "Özellik ekleme, durum yönetimi, doğrulama ve bağdaştırıcı entegrasyonunu sıraya koyar.",
      "Her adımda sözdizimi ve bütünlük kontrolü yaparak dala güvenle kaydeder."
    ]
  },
  full_delivery: {
    id: "full_delivery",
    label: "Uçtan Uca Teslim",
    shortLabel: "Tam Teslim",
    badge: "Geliştir + Yayınla",
    summary: "Depoyu analiz eder, tasarım ve özellikleri iyileştirir, Supabase/bağdaştırıcıları bağlar ve canlı web veya masaüstü uygulamasına hazırlar.",
    howToProceed: [
      "Depoyu inceler ve canlı önizlemeye dönüştürür.",
      "Tasarım + işlev adımlarını sırayla uygulayıp doğrular.",
      "Supabase, bulut/VPS veya yerleşik masaüstü paketini hazırlayıp teslim eder."
    ]
  }
});

export const DELIVERY_TARGETS = Object.freeze({
  web_cloud: {
    id: "web_cloud",
    label: "Gitmapp Bulut (Anında Web)",
    shortLabel: "Bulut Web",
    summary: "Tek tıkla HTTPS adresinde yayınlanır, mobil cihazlarda Ana Ekrana Ekle destekler."
  },
  vps_domain: {
    id: "vps_domain",
    label: "Hostinger VPS + Özel Alan Adı & SSL",
    shortLabel: "VPS + SSL",
    summary: "GitHub deposu üzerinden Docker + Caddy SSL ile kendi alan adına otomatik dağıtılır."
  },
  desktop_app: {
    id: "desktop_app",
    label: "Bilgisayarda Yerleşik Masaüstü Uygulaması",
    shortLabel: "Masaüstü",
    summary: "Electron veya Tauri paketiyle Windows, macOS ve Linux bilgisayarda kurulu uygulama olarak çalışır."
  },
  pwa_local: {
    id: "pwa_local",
    label: "Kurulumlu PWA & Çevrimdışı Paket",
    shortLabel: "PWA / Yerel",
    summary: "Tarayıcıdan bilgisayara ve telefona tek tıkla kurulabilen, çevrimdışı çalışan uygulama paketi."
  }
});

const VALID_PURPOSES = new Set(["auto", "design", "development", "full_delivery"]);
const VALID_TARGETS = new Set(["web_cloud", "vps_domain", "desktop_app", "pwa_local"]);
const VALID_DESKTOP_FORMATS = new Set(["electron", "tauri", "pwa", "standalone"]);
const SAFE_SUPA_URL = /^https:\/\/[a-z0-9-]{3,64}\.supabase\.(co|in|net)$/i;
const SAFE_PUBLISHABLE_KEY = /^(sb_publishable_[\w-]{12,240}|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,})$/;

const clip = (v, n = 400) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f]/g, " ").trim().slice(0, n);
const slugify = (s) =>
  String(s || "gitmapp-uygulama")
    .toLocaleLowerCase("tr")
    .replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "gitmapp-uygulama";

function safeJson(raw, fallback) {
  if (!raw || typeof raw !== "string") return fallback;
  try { return JSON.parse(raw); } catch { return fallback; }
}

function isServiceRoleJwt(key) {
  const s = String(key || "").trim();
  if (/^sb_secret_/i.test(s)) return true;
  const parts = s.split(".");
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(Buffer.from(parts[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
    return String(payload?.role || "").toLowerCase() === "service_role";
  } catch {
    return false;
  }
}

export function detectRepoCapabilities({ inspected = null, html = "", goal = "" } = {}) {
  const deps = new Set((inspected?.deps || []).map((d) => String(d.n || "").toLowerCase()));
  const rawFiles = inspected?._files || [];
  const files = rawFiles.map((f) => String(f.p || ""));
  const body = String(html || "");
  const goalLower = String(goal || "").toLocaleLowerCase("tr");

  const hasSupabase = deps.has("@supabase/supabase-js") || deps.has("@supabase/ssr") || files.some((p) => /(^|\/)supabase(\/|$)/i.test(p)) || /supabase\.co|createClient\s*\(/i.test(body);
  const hasDocker = files.some((p) => /(^|\/)(dockerfile|docker-compose\.ya?ml)$/i.test(p));
  const hasPwa = files.some((p) => /(^|\/)(manifest\.webmanifest|manifest\.json|sw\.js|service-worker\.js)$/i.test(p)) || /serviceWorker\.register|rel=["']manifest["']/i.test(body);
  const hasElectron = deps.has("electron") || deps.has("electron-builder") || files.some((p) => /(^|\/)electron(\.js|\/)/i.test(p));
  const hasTauri = deps.has("@tauri-apps/api") || files.some((p) => /(^|\/)src-tauri\//i.test(p));
  const hasAuth = deps.has("next-auth") || deps.has("@clerk/nextjs") || deps.has("passport") || /giriş|oturum|login|auth/i.test(body);
  const hasTests = (inspected?.scripts || []).some((s) => /test|spec|check/i.test(s)) || files.some((p) => /\.(test|spec)\.[cm]?[jt]sx?$/i.test(p));
  const hasCi = files.some((p) => /^\.github\/workflows\//i.test(p));

  const serverFileCount = files.filter((p) =>
    /\.(php|py|rb|go|java|cs)$/i.test(p) ||
    /(^|\/)(server|app)\.(js|mjs|ts)$/i.test(p) ||
    /(^|\/)Dockerfile$/i.test(p) ||
    /^server\//i.test(p)
  ).length;
  const totalBytes = rawFiles.reduce((sum, f) => sum + (Number(f.s) || 0), 0);

  const counts = { total: files.length, ui: 0, code: 0, style: 0, assets: 0, config: 0 };
  const topDirs = new Map();
  for (const p of files) {
    const seg = p.includes("/") ? p.split("/")[0] : "(kök)";
    topDirs.set(seg, (topDirs.get(seg) || 0) + 1);
    if (/\.(html?|jsx|tsx|vue|svelte)$/i.test(p)) counts.ui++;
    else if (/\.(css|scss|sass|less)$/i.test(p)) counts.style++;
    else if (/\.(m?[jt]s|py|php|go|rb|rs|java|cs)$/i.test(p)) counts.code++;
    else if (/\.(png|jpe?g|webp|gif|svg|ico|woff2?|mp4|mp3)$/i.test(p)) counts.assets++;
    else if (/\.(json|ya?ml|toml|env|md|lock)$/i.test(p) || /dockerfile/i.test(p)) counts.config++;
  }
  const structure = [...topDirs.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, count]) => ({ name, count }));

  const keyFiles = files
    .filter((p) => /^(readme\.md|package\.json|index\.html|src\/(main|app|index)\.[jt]sx?|app\/page\.[jt]sx?|dockerfile|manifest\.webmanifest|supabase\/)/i.test(p))
    .slice(0, 12);

  const isLargeRepo = Boolean(inspected && (counts.total >= 100 || totalBytes > 5 * 1024 * 1024));
  const isMultiFileServerRepo = Boolean(inspected && (serverFileCount >= 3 || (counts.total >= 50 && serverFileCount >= 1) || totalBytes > 10 * 1024 * 1024));

  return {
    hasSupabase,
    hasDocker,
    hasPwa,
    hasElectron,
    hasTauri,
    hasAuth,
    hasTests,
    hasCi,
    serverFileCount,
    totalBytes,
    isLargeRepo,
    isMultiFileServerRepo,
    wantsSupabase: /supabase|veritabanı|veritabani|postgres|auth|kayıt|uyelik|üyelik/i.test(goalLower),
    wantsDesktop: /masaüstü|masaustu|bilgisayar|yerleşik|yerlesik|electron|tauri|exe|dmg|appimage|offline|çevrimdışı/i.test(goalLower),
    wantsPublish: /yayınla|yayinla|canlıya|canliya|deploy|vps|hostinger|domain|alan adı/i.test(goalLower),
    counts,
    structure,
    keyFiles
  };
}

export function classifyRepoWorkflow({ inspected = null, capabilities = {}, user = null } = {}) {
  if (!inspected) {
    return {
      mode: "studio_current",
      canDirectPreview: true,
      requiresConversion: false,
      isMultiFileServerRepo: false,
      isAdmin: !!user?.admin,
      title: "Aktif Stüdyo çalışması",
      summary: "Açık Stüdyo projen üzerinde tasarım, geliştirme, bağdaştırıcı ve yayın adımlarını planlayabilirsin.",
      recommendedAction: "studio"
    };
  }
  if (capabilities.isMultiFileServerRepo) {
    return {
      mode: "code_agent",
      canDirectPreview: false,
      requiresConversion: true,
      isMultiFileServerRepo: true,
      isAdmin: !!user?.admin,
      serverFileCount: capabilities.serverFileCount || 0,
      totalFiles: capabilities.counts?.total || 0,
      totalBytes: capabilities.totalBytes || 0,
      title: "Çok dosyalı ve sunuculu depo — Kod Ajanı önerilir",
      summary: `Bu depo ${capabilities.counts?.total || 0} dosya ve ${capabilities.serverFileCount || 0} sunucu dosyası içeriyor. Gerçek depo geliştirme, dal açma, test ve PR için Kod Ajanı kullanılmalıdır. Stüdyo ise yalnızca tek dosyalık tarayıcı prototipi üretir.`,
      recommendedAction: user?.admin ? "code_agent" : "prototype"
    };
  }
  if (inspected.kind === "build" || inspected.kind === "none") {
    return {
      mode: "studio_convert",
      canDirectPreview: Boolean(inspected.pages || inspected.homepage),
      requiresConversion: true,
      isMultiFileServerRepo: false,
      isAdmin: !!user?.admin,
      title: "Stüdyo için önce önizleme dönüştürmesi gerekir",
      summary: "Bu depo doğrudan tek HTML olarak açılamıyor. Stüdyo'da açmadan önce Tek Dosya Önizlemeye Çevir, Etkileşimli Prototip Üret veya varsa Yayındaki Sürümü Önizle ile önizlemeyi oluştur.",
      recommendedAction: inspected.kind === "none" ? "prototype" : "convert"
    };
  }
  return {
    mode: "studio_direct",
    canDirectPreview: true,
    requiresConversion: false,
    isMultiFileServerRepo: false,
    isAdmin: !!user?.admin,
    title: "Stüdyo önizlemesine uygun",
    summary: "Bu depo tarayıcıda doğrudan önizlenebilir ve Stüdyo'da adım adım geliştirilebilir.",
    recommendedAction: "studio"
  };
}

export function recommendPurpose({ inspected = null, html = "", goal = "", requested = "auto" } = {}) {
  const goalText = String(goal || "").toLocaleLowerCase("tr");
  const designHits = (goalText.match(/tasarım|tasarim|renk|tema|tipografi|font|arayüz|arayuz|görsel|gorsel|ui|ux|modern|estetik|mobil|responsive|animasyon|buton|kart|jüri|juri|vitrin|figma|kontrast/gi) || []).length;
  const devHits = (goalText.match(/özellik|ozellik|fonksiyon|hata|bug|api|veritabanı|veritabani|supabase|gitmappdb|auth|giriş|giris|backend|sunucu|kod|mimari|test|performans|entegrasyon|bağla|bagla|panel|crud|hesapla|uygulama|takip|hamile|gebelik|ekle|düzenle|duzenle|sil|form|kayıt|kayit|grafik|rapor|oyun|3\s*boyutlu|3d|derinlik|çalışır|calisir|işlev|islev|senkron/gi) || []).length;
  const deliverHits = (goalText.match(/yayın|yayin|canlı|canli|deploy|hostinger|vps|domain|masaüstü|masaustu|yerleşik|yerlesik|electron|tauri|uçtan uca|uctan uca|teslim/gi) || []).length;

  let recommended = "development";
  let reason = "";

  if (deliverHits >= 1 && (designHits + devHits >= 1 || inspected)) {
    recommended = "full_delivery";
    reason = "Hem geliştirme/iyileştirme hem de yayınlama veya masaüstü paketleme hedefi algılandı; uçtan uca teslim hattı en hızlı sonucu verir.";
  } else if (devHits >= 1 && devHits >= designHits - 1) {
    recommended = "development";
    reason = "İstek çalışan işlev, veri/backend katmanı veya teknik geliştirme içeriyor; Geliştirme Odaklı akış önerilir.";
  } else if (designHits > devHits) {
    recommended = "design";
    reason = "İstek görsel düzen, tema, arayüz ve kullanıcı deneyimine odaklanıyor; mevcut işlevleri koruyan Tasarım Odaklı akış önerilir.";
  } else if (inspected) {
    const hasChecksIssue = (inspected.checks || []).some((c) => c.st === "fail" || c.st === "warn");
    if (inspected.kind === "static" && !hasChecksIssue) {
      recommended = "design";
      reason = "Depo doğrudan önizlenebilen statik bir web projesi; önce tasarım/UX iyileştirmesi ya da tam teslim seçebilirsin.";
    } else if (inspected.kind === "build" || inspected.kind === "none") {
      recommended = "development";
      reason = `Depo ${inspected.framework || "kaynak kod"} yapısında; önce çalışan sürüme dönüştürme ve teknik geliştirme adımları gerekir.`;
    } else {
      recommended = "full_delivery";
      reason = "Depo incelemesi tamamlandı; iyileştirme, bağdaştırıcı ve yayın adımlarını tek planda birleştiren Tam Teslim önerilir.";
    }
  } else if (html) {
    recommended = "development";
    reason = "Mevcut önizleme üzerinde çalışan işlev, veri/backend veya görsel geliştirme için Geliştirme Odaklı akış önerilir.";
  } else {
    recommended = "full_delivery";
    reason = "Sıfırdan uçtan uca geliştirme ve yayın akışı önerilir.";
  }

  const active = requested && requested !== "auto" && VALID_PURPOSES.has(requested) ? requested : recommended;
  return {
    recommended,
    active,
    reason,
    options: Object.values(PURPOSES)
  };
}

export function buildConnectorMatrix({ user = null, inspected = null, capabilities = {}, db = null, hasTable = null } = {}) {
  const uid = user?.id || null;
  const checkTable = (name) => {
    if (typeof hasTable === "function") return hasTable(name);
    if (!db) return false;
    try { return !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name); } catch { return false; }
  };
  const safeGet = (sql, ...args) => {
    if (!db) return null;
    try { return db.prepare(sql).get(...args); } catch { return null; }
  };

  const ghConnected = !!(user && (user.github_token || user.github_login));
  const supaConnected = !!(uid && checkTable("dot_supabase_credentials") && safeGet("SELECT 1 FROM dot_supabase_credentials WHERE user_id=?", uid));
  const hostingerKey = !!(uid && checkTable("user_keys") && safeGet("SELECT 1 FROM user_keys WHERE user_id=? AND provider='hostinger'", uid));
  const hasVpsConfig = !!(uid && checkTable("hostinger_deploy_configs") && safeGet("SELECT 1 FROM hostinger_deploy_configs WHERE user_id=? LIMIT 1", uid));

  return [
    {
      id: "github",
      name: "GitHub Deposu",
      category: "source",
      stage: "before_and_after",
      connected: ghConnected,
      detectedInRepo: !!inspected,
      status: ghConnected ? "ready" : "action_needed",
      statusLabel: ghConnected ? (user.github_login ? "@" + user.github_login + " bağlı" : "Bağlı") : "Bağlı değil",
      detail: inspected
        ? `Aktif depo: ${inspected.repo?.full || ""} (${inspected.repo?.ref || "main"})`
        : "Depolarını seçmek, dal açmak ve commit/PR kaydetmek için GitHub bağla.",
      actionLabel: ghConnected ? "Depo seç / değiştir" : "GitHub'ı bağla"
    },
    {
      id: "supabase",
      name: "Supabase Veritabanı & Auth",
      category: "database",
      stage: "before_and_after",
      connected: supaConnected,
      detectedInRepo: !!capabilities.hasSupabase,
      recommended: !!(capabilities.hasSupabase || capabilities.wantsSupabase || capabilities.hasAuth),
      status: supaConnected ? "ready" : "optional",
      statusLabel: supaConnected ? "OAuth bağlı" : (capabilities.hasSupabase ? "Depoda tespit edildi · bağla" : "İsteğe bağlı"),
      detail: supaConnected
        ? "Bağlı Supabase projenden yayınlanabilir URL ve anahtarı tek tıkla uygulamaya enjekte edebilirsin."
        : "Gerçek veritabanı, üyelik ve canlı veri senkronizasyonu için Supabase hesabını veya proje URL/Anon anahtarını bağla.",
      actionLabel: supaConnected ? "Proje seç ve enjekte et" : "Supabase bağla"
    },
    {
      id: "cloud",
      name: "Gitmapp Bulut Yayını",
      category: "deploy",
      stage: "after",
      connected: !!uid,
      detectedInRepo: false,
      status: uid ? "ready" : "action_needed",
      statusLabel: uid ? "Anında hazır" : "Giriş gerekli",
      detail: "app.gitmapp.com altında saniyeler içinde HTTPS adresinde canlıya al ve sürüm geçmişini yönet.",
      actionLabel: "Bulutta yayınla"
    },
    {
      id: "hostinger",
      name: "Hostinger VPS + Özel Domain & SSL",
      category: "deploy",
      stage: "after",
      connected: hostingerKey || hasVpsConfig,
      detectedInRepo: !!capabilities.hasDocker,
      status: (hostingerKey || hasVpsConfig) ? "ready" : "optional",
      statusLabel: hasVpsConfig ? "VPS yapılandırıldı" : hostingerKey ? "API anahtarı kayıtlı" : "İsteğe bağlı",
      detail: "Kendi alan adında Docker + Caddy otomatik SSL ile tam bağımsız üretim yayını.",
      actionLabel: "VPS & Domain ayarları"
    },
    {
      id: "desktop",
      name: "Bilgisayarda Yerleşik Masaüstü Uygulaması",
      category: "desktop",
      stage: "after",
      connected: true,
      detectedInRepo: !!(capabilities.hasElectron || capabilities.hasTauri || capabilities.hasPwa),
      recommended: !!(capabilities.wantsDesktop || capabilities.hasElectron || capabilities.hasTauri),
      status: "ready",
      statusLabel: "Paketlemeye hazır (Electron · Tauri · PWA)",
      detail: "Uygulamanı Windows, macOS ve Linux bilgisayarına kurulabilen yerel masaüstü paketine (.zip) çevir.",
      actionLabel: "Masaüstü paketi üret"
    }
  ];
}

export function buildPurposePlan({
  inspected = null,
  purpose = "full_delivery",
  deliveryTarget = "web_cloud",
  capabilities = {},
  goal = "",
  title = ""
} = {}) {
  const repoFull = inspected?.repo?.full || "";
  const repoLabel = repoFull || title || "Aktif Proje";
  const fw = inspected?.framework || inspected?.repo?.lang || "HTML/JS";
  const failChecks = (inspected?.checks || []).filter((c) => c.st === "fail").map((c) => c.t);
  const warnChecks = (inspected?.checks || []).filter((c) => c.st === "warn").map((c) => c.t);
  const goalClip = clip(goal, 220);
  const steps = [];
  let idx = 0;
  const push = (step) => {
    idx++;
    steps.push({
      id: "step_" + idx + "_" + slugify(step.title).slice(0, 18),
      title: clip(step.title, 84),
      detail: clip(step.detail, 420),
      phase: step.phase || "develop",
      track: step.track || "development",
      narration: clip(step.narration || step.title, 220),
      doneCriteria: clip(step.doneCriteria || "", 200),
      connector: step.connector || null,
      optional: !!step.optional,
      state: "wait"
    });
  };

  if (inspected) {
    const convertNote = capabilities.isMultiFileServerRepo
      ? "Bu depo çok dosyalı ve sunuculu olduğundan Stüdyo yalnızca ayrı bir tek dosyalık etkileşimli prototip üzerinde çalışır; gerçek depo değişiklikleri Kod Ajanı ile dalda yapılır."
      : inspected.kind === "build"
        ? `${fw} kaynak dosyaları derlemesiz çalışan tek dosya önizlemeye uyarlanır.`
        : inspected.kind === "none"
          ? "Depodaki README ve kod yapısından etkileşimli çalışan önizleme oluşturulur."
          : `Depodaki ${inspected.entry || "index.html"} giriş noktası ve varlıkları çalışma alanına alınır.`;
    push({
      title: `${repoLabel} yapısını ve önizlemeyi sabitle`,
      detail: `${convertNote}${goalClip ? " Odak: " + goalClip : ""}`,
      phase: "inspect",
      track: "development",
      narration: `${repoLabel} deposu taranıyor; ${inspected.deps?.length || 0} bağımlılık ve giriş noktası çalışma alanına hazırlanıyor.`,
      doneCriteria: "Depo önizlemesi hatasız açılır ve aktif çalışma dalına bağlanır."
    });
  }

  if (purpose === "design") {
    push({
      title: "Görsel hiyerarşi, tipografi ve renk sistemini yenile",
      detail: `Mevcut işlevleri bozmadan ${repoLabel} için yüksek kontrastlı (>=4.5:1), modern tipografi, ferah boşluk ritmi ve tutarlı bileşen tokenları uygula.${goalClip ? " Kullanıcı isteği: " + goalClip : ""}`,
      phase: "design",
      track: "design",
      narration: "Görsel tasarım sistemi, tipografi ölçeği ve bileşen kontrastları yenileniyor.",
      doneCriteria: "Tüm metinler okunaklı, odak/seçili durumlar net ve görsel denge tutarlı olur."
    });
    push({
      title: "Mobil uyum, mikro etkileşim ve bileşen cilası",
      detail: "375px mobil ve masaüstü kırılımlarında yatay taşmayı engelle, dokunmatik hedefleri >=36px yap, prefers-reduced-motion uyumlu yumuşak geçişler ekle.",
      phase: "design",
      track: "design",
      narration: "Mobil kırılımlar, dokunmatik hedefler ve etkileşim geçişleri düzenleniyor.",
      doneCriteria: "Telefonda ve masaüstünde taşma yok; tüm düğme ve alanlar erişilebilir etiketli."
    });
  } else if (purpose === "development") {
    if (failChecks.length) {
      push({
        title: "Depo denetimindeki kritik bulguları gider",
        detail: `Tespit edilen sorunları çöz: ${failChecks.slice(0, 3).join(" | ")}. Eksik referansları tamamla ve güvenli tarayıcı çalışması sağla.`,
        phase: "develop",
        track: "development",
        narration: "Depo denetiminde yakalanan kritik eksik ve güvenlik uyarıları gideriliyor.",
        doneCriteria: "Kritik denetim uyarıları temizlenir ve çalışma zamanı hatası kalmaz."
      });
    }
    push({
      title: goalClip ? "İstenen özellikleri ve iş akışını geliştir" : `${repoLabel} çekirdek işlevlerini ve veri akışını geliştir`,
      detail: `${goalClip || "Mevcut ekranlardaki etkileşimli akışları, form doğrulamalarını, arama/filtrelemeyi ve kalıcı durum yönetimini eksiksiz çalışır hâle getir."} Mevcut çalışan kısımları bozma.`,
      phase: "develop",
      track: "development",
      narration: "Çekirdek uygulama mantığı, form/durum yönetimi ve kullanıcı akışları geliştiriliyor.",
      doneCriteria: "Ana kullanıcı akışları gerçek veriyle uçtan uca hatasız çalışır."
    });
    if (warnChecks.length && !failChecks.length) {
      push({
        title: "Bağımlılık ve tarayıcı uyumluluğunu güçlendir",
        detail: `Uyarıları dikkate al: ${warnChecks.slice(0, 2).join(" | ")}. Harici çağrılarda hata yakalama ve yerel yedekleme ekle.`,
        phase: "develop",
        track: "development",
        narration: "Hata yakalama, dış kaynak yedekleri ve tarayıcı uyumluluğu güçlendiriliyor.",
        doneCriteria: "Ağ kesintisinde veya eksik veride anlaşılır Türkçe durum mesajı gösterilir."
      });
    }
  } else {
    // full_delivery: balanced design + development
    push({
      title: goalClip ? "Ana özellikleri ve kullanıcı deneyimini geliştir" : `${repoLabel} çekirdek özelliklerini ve tasarımını iyileştir`,
      detail: `${goalClip || "Mevcut yapıyı analiz edip eksik temel işlevleri tamamla; modern, temiz, erişilebilir ve mobil uyumlu arayüzle birleştir."}`,
      phase: "develop",
      track: "development",
      narration: "Uygulamanın temel özellikleri ve modern arayüz düzeni birlikte geliştiriliyor.",
      doneCriteria: "Tüm ana ekranlar ve etkileşimler masaüstü ve mobilde eksiksiz çalışır."
    });
    push({
      title: "Görsel cila, erişilebilirlik ve hata dayanıklılığı",
      detail: "Kontrast (>=4.5:1), klavye/ekran okuyucu etiketleri, boş/yükleniyor/hata durumları ve duyarlı yerleşimi tamamla.",
      phase: "design",
      track: "design",
      narration: "Görsel cila, erişilebilirlik etiketleri ve uç durumlar kontrol edilip tamamlanıyor.",
      doneCriteria: "Önizleme hatasız derlenir, görsel taşma ve JS hatası bulunmaz."
    });
  }

  // Connector step (Supabase) if detected or requested
  if (capabilities.hasSupabase || capabilities.wantsSupabase || purpose === "full_delivery") {
    push({
      title: "Supabase veritabanı ve kimlik bağdaştırıcısını bağla",
      detail: "Uygulamaya güvenli Supabase istemci köprüsünü (yalnız yayınlanabilir URL + Anon anahtar) ve çevrimdışı yerel yedekleme katmanını ekle.",
      phase: "connect",
      track: "connector",
      connector: "supabase",
      optional: !(capabilities.hasSupabase || capabilities.wantsSupabase),
      narration: "Supabase yayınlanabilir bağlantısı ve istemci veri köprüsü hazırlanıyor.",
      doneCriteria: "Uygulama Supabase yapılandırmasını okur; bağlı değilse güvenli demo verisiyle çalışmayı sürdürür."
    });
  }

  // Delivery step according to target
  if (deliveryTarget === "desktop_app" || capabilities.wantsDesktop) {
    push({
      title: "Bilgisayarda yerleşik masaüstü uygulamasına paketle",
      detail: "Uygulamaya masaüstü köprüsü ve çevrimdışı destek ekle; Electron/Tauri kurulum paketini (.zip) indirilebilir hâle getir.",
      phase: "deliver",
      track: "delivery",
      connector: "desktop",
      narration: "Masaüstü uygulama köprüsü ve Electron/Tauri/PWA kurulum paketi hazırlanıyor.",
      doneCriteria: "İndirilebilir masaüstü proje paketi ve tek komutla kurulum betikleri hazır olur."
    });
  } else if (deliveryTarget === "pwa_local") {
    push({
      title: "Kurulumlu PWA ve çevrimdışı yerel paket hazırla",
      detail: "Web manifest, Service Worker önbelleği ve Ana Ekrana / Bilgisayara Kur düğmesini uygulamaya ekle.",
      phase: "deliver",
      track: "delivery",
      connector: "desktop",
      narration: "PWA manifest, çevrimdışı önbellek ve kurulum akışı ekleniyor.",
      doneCriteria: "Uygulama tarayıcıdan bilgisayara/telefona kurulabilir ve çevrimdışı açılır."
    });
  } else if (deliveryTarget === "vps_domain") {
    push({
      title: "Canlıya al: GitHub + Hostinger VPS + Domain & SSL",
      detail: "Değişiklikleri doğrulayıp GitHub dalına kaydet, ardından Hostinger VPS + Caddy SSL yayın çekmecesiyle özel alan adına dağıt.",
      phase: "deliver",
      track: "delivery",
      connector: "hostinger",
      narration: "Üretim paketi doğrulanıyor ve Hostinger VPS + SSL yayınına hazırlanıyor.",
      doneCriteria: "Kod dala kaydedilir ve VPS/Domain yayın adımları hazır olur."
    });
  } else {
    push({
      title: "Son doğrulama ve canlıya yayınlama hazırlığı",
      detail: "HTML/JS bütünlüğünü kontrol et, GitHub/Gitmapp sürümüne kaydet ve tek tıkla canlıya al.",
      phase: "deliver",
      track: "delivery",
      connector: "cloud",
      narration: "Son bütünlük kontrolü yapılıyor ve canlı yayın paketi hazırlanıyor.",
      doneCriteria: "Uygulama sürüm kaydı tamamlanır ve canlı yayına hazır hâle gelir."
    });
  }

  return steps;
}

export function injectConnectorIntoHtml(rawHtml, { connector, supabaseUrl = "", supabaseAnonKey = "", appTitle = "Gitmapp Uygulaması" } = {}) {
  const html = String(rawHtml || "");
  if (!html.trim()) throw new Error("Bağdaştırıcı eklemek için önce bir uygulama HTML'i gerekiyor.");
  const titleSafe = clip(appTitle, 80).replace(/[<>&"']/g, "");
  const narration = [];
  let updated = html;
  let applied = false;

  const insertBeforeHeadClose = (source, snippet) => {
    if (/<\/head\s*>/i.test(source)) return source.replace(/<\/head\s*>/i, snippet + "\n</head>");
    if (/<body\b[^>]*>/i.test(source)) return source.replace(/<body\b[^>]*>/i, (m) => snippet + "\n" + m);
    return snippet + "\n" + source;
  };
  const insertBeforeBodyClose = (source, snippet) => {
    if (/<\/body\s*>/i.test(source)) return source.replace(/<\/body\s*>/i, snippet + "\n</body>");
    return source + "\n" + snippet;
  };

  if (connector === "supabase") {
    const cleanUrl = String(supabaseUrl || "").trim().replace(/\/+$/, "");
    const cleanKey = String(supabaseAnonKey || "").trim();
    if (!SAFE_SUPA_URL.test(cleanUrl)) {
      throw new Error("Geçerli bir Supabase proje adresi gir (ör. https://proje-id.supabase.co).");
    }
    if (!SAFE_PUBLISHABLE_KEY.test(cleanKey)) {
      throw new Error("Geçerli bir Supabase yayınlanabilir (publishable/anon) anahtarı gir.");
    }
    if (isServiceRoleJwt(cleanKey)) {
      throw new Error("Güvenlik kuralı: service_role veya gizli anahtar istemci HTML'ine gömülemez. Yalnız publishable/anon anahtar kullan.");
    }
    narration.push("Supabase URL ve yayınlanabilir (publishable/anon) anahtar doğrulandı.");
    const cfgJson = JSON.stringify({ url: cleanUrl, anonKey: cleanKey });
    const block = [
      `<!-- gitmapp-connector:supabase:start -->`,
      `<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.1/dist/umd/supabase.min.js"></script>`,
      `<script>`,
      `(function(){`,
      `  var cfg = ${cfgJson};`,
      `  window.GM_SUPABASE_CONFIG = cfg;`,
      `  window.GM_SUPABASE = (window.supabase && typeof window.supabase.createClient === "function")`,
      `    ? window.supabase.createClient(cfg.url, cfg.anonKey) : null;`,
      `  window.dispatchEvent(new CustomEvent("gm:supabase-ready", { detail: { url: cfg.url, ready: !!window.GM_SUPABASE } }));`,
      `})();`,
      `</script>`,
      `<!-- gitmapp-connector:supabase:end -->`
    ].join("\n");
    const markerRe = /<!-- gitmapp-connector:supabase:start -->[\s\S]*?<!-- gitmapp-connector:supabase:end -->/g;
    if (markerRe.test(updated)) {
      updated = updated.replace(markerRe, block);
      narration.push("Mevcut Supabase bağdaştırıcı bloğu yeni proje bilgileriyle güncellendi.");
    } else {
      updated = insertBeforeHeadClose(updated, block);
      narration.push("Supabase istemci SDK ve window.GM_SUPABASE köprüsü uygulamaya eklendi.");
    }
    applied = true;
  } else if (connector === "pwa") {
    const manifestObj = {
      name: titleSafe || "Gitmapp Uygulaması",
      short_name: (titleSafe || "Gitmapp").slice(0, 18),
      display: "standalone",
      start_url: "./",
      background_color: "#0f1115",
      theme_color: "#2563eb"
    };
    const manifestUri = "data:application/manifest+json;charset=utf-8," + encodeURIComponent(JSON.stringify(manifestObj));
    const block = [
      `<!-- gitmapp-connector:pwa:start -->`,
      `<meta name="mobile-web-app-capable" content="yes">`,
      `<meta name="apple-mobile-web-app-capable" content="yes">`,
      `<meta name="apple-mobile-web-app-title" content="${titleSafe}">`,
      `<meta name="theme-color" content="#2563eb">`,
      `<link rel="manifest" href="${manifestUri}">`,
      `<script>`,
      `(function(){`,
      `  var deferred = null;`,
      `  window.addEventListener("beforeinstallprompt", function(e){ e.preventDefault(); deferred = e; window.dispatchEvent(new CustomEvent("gm:pwa-installable")); });`,
      `  window.GM_PWA_INSTALL = async function(){ if(!deferred) return { ok:false, reason:"Tarayıcı menüsünden 'Uygulamayı Yükle' seçeneğini kullanabilirsin." }; deferred.prompt(); var r = await deferred.userChoice; deferred = null; return { ok: r.outcome === "accepted", outcome: r.outcome }; };`,
      `})();`,
      `</script>`,
      `<!-- gitmapp-connector:pwa:end -->`
    ].join("\n");
    const markerRe = /<!-- gitmapp-connector:pwa:start -->[\s\S]*?<!-- gitmapp-connector:pwa:end -->/g;
    updated = markerRe.test(updated) ? updated.replace(markerRe, block) : insertBeforeHeadClose(updated, block);
    narration.push("PWA manifest, mobil kurulum etiketleri ve window.GM_PWA_INSTALL köprüsü eklendi.");
    applied = true;
  } else if (connector === "desktop") {
    const block = [
      `<!-- gitmapp-connector:desktop:start -->`,
      `<script>`,
      `(function(){`,
      `  var isElectron = /Electron/i.test(navigator.userAgent || "") || !!window.gitmappDesktop;`,
      `  var isTauri = !!window.__TAURI__;`,
      `  window.GM_DESKTOP = {`,
      `    runtime: isElectron ? "electron" : isTauri ? "tauri" : "browser",`,
      `    isNative: isElectron || isTauri,`,
      `    appTitle: ${JSON.stringify(titleSafe)},`,
      `    exportBackup: function(filename){`,
      `      var dump = {};`,
      `      try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); dump[k] = localStorage.getItem(k); } } catch(e) {}`,
      `      var blob = new Blob([JSON.stringify({ app: ${JSON.stringify(titleSafe)}, exportedAt: new Date().toISOString(), storage: dump }, null, 2)], { type: "application/json" });`,
      `      var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = filename || (${JSON.stringify(slugify(titleSafe))} + "-yedek.json"); a.click();`,
      `      setTimeout(function(){ URL.revokeObjectURL(a.href); }, 1000);`,
      `    }`,
      `  };`,
      `  document.documentElement.dataset.gmRuntime = window.GM_DESKTOP.runtime;`,
      `})();`,
      `</script>`,
      `<!-- gitmapp-connector:desktop:end -->`
    ].join("\n");
    const markerRe = /<!-- gitmapp-connector:desktop:start -->[\s\S]*?<!-- gitmapp-connector:desktop:end -->/g;
    updated = markerRe.test(updated) ? updated.replace(markerRe, block) : insertBeforeBodyClose(updated, block);
    narration.push("Masaüstü çalışma zamanı (Electron/Tauri) algılama ve yerel yedekleme köprüsü (window.GM_DESKTOP) eklendi.");
    applied = true;
  } else {
    throw new Error("Desteklenmeyen bağdaştırıcı: " + String(connector || ""));
  }

  return { html: updated, applied, connector, narration };
}

export function buildDesktopPackage({
  html = "",
  title = "Gitmapp Uygulaması",
  format = "electron",
  repo = "",
  supabaseUrl = "",
  supabaseAnonKey = ""
} = {}) {
  const fmt = VALID_DESKTOP_FORMATS.has(format) ? format : "electron";
  const safeTitle = clip(title || "Gitmapp Uygulaması", 80);
  const slug = slugify(safeTitle);
  const appId = "com.gitmapp." + slug.replace(/-/g, "").slice(0, 28);
  const narration = [];

  let packagedHtml = String(html || "").trim() || `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${safeTitle.replace(/[<>&]/g, "")}</title></head><body><main style="font-family:system-ui;padding:32px"><h1>${safeTitle.replace(/[<>&]/g, "")}</h1><p>Gitmapp Masaüstü Uygulaması hazır.</p></main></body></html>`;

  if (supabaseUrl && supabaseAnonKey) {
    const supaRes = injectConnectorIntoHtml(packagedHtml, { connector: "supabase", supabaseUrl, supabaseAnonKey, appTitle: safeTitle });
    packagedHtml = supaRes.html;
    narration.push(...supaRes.narration);
  }
  const deskRes = injectConnectorIntoHtml(packagedHtml, { connector: fmt === "pwa" ? "pwa" : "desktop", appTitle: safeTitle });
  packagedHtml = deskRes.html;
  narration.push(...deskRes.narration);

  const files = [];
  let commands = [];
  let summary = "";

  if (fmt === "electron") {
    narration.push("Electron masaüstü kabuğu (package.json, main.js, preload.js) ve macOS/Windows derleme betikleri oluşturuldu.");
    files.push({
      path: "index.html",
      description: "Uygulamanın masaüstü köprüsü eklenmiş çalışır ana ekranı",
      content: packagedHtml
    });
    files.push({
      path: "package.json",
      description: "Electron ve electron-builder yapılandırması (Windows .exe / macOS .dmg / Linux AppImage)",
      content: JSON.stringify({
        name: slug,
        version: "1.0.0",
        description: safeTitle + " — Gitmapp Masaüstü Uygulaması",
        main: "main.js",
        scripts: {
          start: "electron .",
          "build:win": "electron-builder --win",
          "build:mac": "electron-builder --mac",
          "build:linux": "electron-builder --linux"
        },
        build: {
          appId,
          productName: safeTitle,
          files: ["index.html", "main.js", "preload.js"],
          mac: { target: ["dmg", "zip"] },
          win: { target: ["nsis", "portable"] },
          linux: { target: ["AppImage"] }
        },
        devDependencies: {
          electron: "^32.2.0",
          "electron-builder": "^25.1.8"
        }
      }, null, 2) + "\n"
    });
    files.push({
      path: "main.js",
      description: "Güvenli Electron ana pencere yöneticisi (contextIsolation açık, nodeIntegration kapalı)",
      content: [
        `const { app, BrowserWindow, shell } = require("electron");`,
        `const path = require("path");`,
        ``,
        `function createWindow() {`,
        `  const win = new BrowserWindow({`,
        `    width: 1280,`,
        `    height: 840,`,
        `    minWidth: 420,`,
        `    minHeight: 540,`,
        `    title: ${JSON.stringify(safeTitle)},`,
        `    autoHideMenuBar: true,`,
        `    webPreferences: {`,
        `      preload: path.join(__dirname, "preload.js"),`,
        `      contextIsolation: true,`,
        `      nodeIntegration: false,`,
        `      sandbox: true`,
        `    }`,
        `  });`,
        `  win.loadFile("index.html");`,
        `  win.webContents.setWindowOpenHandler(({ url }) => {`,
        `    if (/^https?:\\/\\//.test(url)) shell.openExternal(url);`,
        `    return { action: "deny" };`,
        `  });`,
        `}`,
        ``,
        `app.whenReady().then(() => {`,
        `  createWindow();`,
        `  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });`,
        `});`,
        `app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });`,
        ``
      ].join("\n")
    });
    files.push({
      path: "preload.js",
      description: "Güvenli IPC köprüsü",
      content: [
        `const { contextBridge } = require("electron");`,
        `contextBridge.exposeInMainWorld("gitmappDesktop", {`,
        `  platform: process.platform,`,
        `  runtime: "electron",`,
        `  appName: ${JSON.stringify(safeTitle)}`,
        `});`,
        ``
      ].join("\n")
    });
    files.push({
      path: "README-KURULUM.md",
      description: "Türkçe kurulum ve paketleme kılavuzu",
      content: [
        `# ${safeTitle} — Yerleşik Masaüstü Uygulaması (Electron)`,
        repo ? `\nKaynak depo: ${repo}` : "",
        `\n## Hızlı Çalıştırma`,
        "```bash",
        "npm install",
        "npm start",
        "```",
        `\n## Kurulum Dosyası Üretme`,
        "- Windows (.exe): `npm run build:win`",
        "- macOS (.dmg): `npm run build:mac`",
        "- Linux (.AppImage): `npm run build:linux`",
        ""
      ].join("\n")
    });
    commands = ["npm install", "npm start", "npm run build:mac  # veya npm run build:win"];
    summary = "Windows (.exe), macOS (.dmg) ve Linux (.AppImage) için tam Electron masaüstü proje paketi hazırlandı.";
  } else if (fmt === "tauri") {
    narration.push("Hafif Tauri v2 (Rust) masaüstü paketi oluşturuldu (dist/index.html, tauri.conf.json, Cargo.toml, main.rs).");
    files.push({
      path: "dist/index.html",
      description: "Tauri webview içerik dosyası",
      content: packagedHtml
    });
    files.push({
      path: "src-tauri/tauri.conf.json",
      description: "Tauri pencere ve paketleme ayarları",
      content: JSON.stringify({
        productName: safeTitle,
        version: "1.0.0",
        identifier: appId,
        build: { frontendDist: "../dist" },
        app: {
          windows: [{ title: safeTitle, width: 1280, height: 840, resizable: true }]
        },
        bundle: { active: true, targets: "all" }
      }, null, 2) + "\n"
    });
    files.push({
      path: "src-tauri/Cargo.toml",
      description: "Rust/Tauri bağımlılık tanımı",
      content: [
        `[package]`,
        `name = "${slug.replace(/-/g, "_")}"`,
        `version = "1.0.0"`,
        `edition = "2021"`,
        ``,
        `[build-dependencies]`,
        `tauri-build = { version = "2", features = [] }`,
        ``,
        `[dependencies]`,
        `tauri = { version = "2", features = [] }`,
        ``
      ].join("\n")
    });
    files.push({
      path: "src-tauri/src/main.rs",
      description: "Tauri giriş noktası",
      content: [
        `#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]`,
        `fn main() {`,
        `  tauri::Builder::default()`,
        `    .run(tauri::generate_context!())`,
        `    .expect("Tauri uygulaması başlatılamadı");`,
        `}`,
        ``
      ].join("\n")
    });
    files.push({
      path: "README-KURULUM.md",
      description: "Tauri kurulum kılavuzu",
      content: [
        `# ${safeTitle} — Hafif Masaüstü Uygulaması (Tauri)`,
        `\n## Çalıştırma ve Derleme`,
        "```bash",
        "cargo install tauri-cli",
        "cargo tauri dev",
        "cargo tauri build",
        "```",
        ""
      ].join("\n")
    });
    commands = ["cargo install tauri-cli", "cargo tauri dev", "cargo tauri build"];
    summary = "Çok düşük RAM/boyutlu yerleşik Tauri masaüstü uygulaması paketi hazırlandı.";
  } else if (fmt === "pwa") {
    narration.push("Kurulumlu PWA paketi (index.html, manifest.webmanifest, sw.js) oluşturuldu.");
    files.push({
      path: "index.html",
      description: "PWA etiketleri ve yükleme köprüsü eklenmiş ana sayfa",
      content: packagedHtml
    });
    files.push({
      path: "manifest.webmanifest",
      description: "Masaüstü ve mobil 'Uygulamayı Yükle' manifest dosyası",
      content: JSON.stringify({
        name: safeTitle,
        short_name: safeTitle.slice(0, 18),
        start_url: "./index.html",
        display: "standalone",
        background_color: "#0f1115",
        theme_color: "#2563eb"
      }, null, 2) + "\n"
    });
    files.push({
      path: "sw.js",
      description: "Çevrimdışı önbellek Service Worker dosyası",
      content: [
        `const CACHE = "${slug}-v1";`,
        `const ASSETS = ["./", "./index.html", "./manifest.webmanifest"];`,
        `self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS))));`,
        `self.addEventListener("fetch", (e) => {`,
        `  if (e.request.method !== "GET") return;`,
        `  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).catch(() => caches.match("./index.html"))));`,
        `});`,
        ``
      ].join("\n")
    });
    files.push({
      path: "README-KURULUM.md",
      description: "PWA kurulum kılavuzu",
      content: [
        `# ${safeTitle} — Kurulumlu PWA Paketi`,
        `\n1. Klasörü herhangi bir HTTPS sunucuda veya yerelde \`npx serve .\` ile aç.`,
        `2. Chrome/Edge adres çubuğundaki "Yükle" simgesine tıkla — uygulama bilgisayarına bağımsız pencere olarak kurulur.`,
        ""
      ].join("\n")
    });
    commands = ["npx serve ."];
    summary = "Chrome, Edge, Safari ve mobilde tek tıkla kurulabilen çevrimdışı PWA paketi hazırlandı.";
  } else {
    narration.push("Çift tıklamayla doğrudan bilgisayarda açılan tek dosyalık çevrimdışı sürüm hazırlandı.");
    files.push({
      path: slug + ".html",
      description: "İnternetsiz çift tıklamayla çalışan tek dosyalık uygulama",
      content: packagedHtml
    });
    commands = [`open ${slug}.html  # veya dosyaya çift tıkla`];
    summary = "Ek kurulum gerektirmeden bilgisayarda çift tıklamayla açılan tek dosyalık uygulama paketi hazırlandı.";
  }

  return {
    format: fmt,
    slug,
    appId,
    title: safeTitle,
    summary,
    commands,
    files,
    narration
  };
}

export function registerRepoPipeline({
  db,
  route,
  need,
  ghInspect,
  pubInspect,
  rateGh = () => {},
  ownApp = null,
  clock = Date.now
}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS repo_pipelines (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      scope_key TEXT NOT NULL,
      repo TEXT NOT NULL DEFAULT '',
      branch TEXT NOT NULL DEFAULT '',
      purpose TEXT NOT NULL DEFAULT 'full_delivery',
      delivery_target TEXT NOT NULL DEFAULT 'web_cloud',
      plan_json TEXT NOT NULL DEFAULT '[]',
      meta_json TEXT NOT NULL DEFAULT '{}',
      updated INTEGER NOT NULL,
      UNIQUE(user_id, scope_key)
    );
    CREATE INDEX IF NOT EXISTS repo_pipelines_owner ON repo_pipelines(user_id, updated DESC);
  `);

  const hasTable = (name) => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name);
  const qGetSaved = db.prepare("SELECT * FROM repo_pipelines WHERE user_id=? AND scope_key=?");
  const qListSaved = db.prepare("SELECT * FROM repo_pipelines WHERE user_id=? ORDER BY updated DESC LIMIT 30");
  const qUpsert = db.prepare(`
    INSERT INTO repo_pipelines(id, user_id, scope_key, repo, branch, purpose, delivery_target, plan_json, meta_json, updated)
    VALUES(?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(user_id, scope_key) DO UPDATE SET
      repo=excluded.repo,
      branch=excluded.branch,
      purpose=excluded.purpose,
      delivery_target=excluded.delivery_target,
      plan_json=excluded.plan_json,
      meta_json=excluded.meta_json,
      updated=excluded.updated
  `);

  route("POST", "/api/repo-pipeline/analyze", async ({ body, user, req }) => {
    const rawUrl = clip(body?.url || "", 400);
    const goal = clip(body?.goal || "", 1500);
    const requestedPurpose = VALID_PURPOSES.has(body?.purpose) ? body.purpose : "auto";
    const deliveryTarget = VALID_TARGETS.has(body?.deliveryTarget) ? body.deliveryTarget : "web_cloud";
    let html = typeof body?.html === "string" ? body.html.slice(0, 600000) : "";
    let title = clip(body?.title || "", 120);
    const narration = [];

    let inspected = null;
    if (rawUrl) {
      rateGh(user, req, 120);
      narration.push(`GitHub deposu (${rawUrl}) okunuyor ve dosya ağacı taranıyor…`);
      inspected = await ghInspect(user, rawUrl);
      title = title || inspected.repo?.name || "";
      narration.push(`Depo doğrulandı: ${inspected.repo.full} (${inspected.repo.ref} · ${inspected.repo.sha}) · ${inspected._files?.length || 0} dosya incelendi.`);
    } else if (body?.appId && user && typeof ownApp === "function") {
      const app = ownApp(body.appId, user);
      if (app) {
        html = html || app.html || "";
        title = title || app.title || "";
        narration.push(`Kayıtlı proje (${title}) inceleniyor…`);
      }
    } else {
      narration.push(html ? "Açık Stüdyo önizlemesi ve proje bağlamı inceleniyor…" : "Yeni proje hedefi için uçtan uca plan hazırlanıyor…");
    }

    const capabilities = detectRepoCapabilities({ inspected, html, goal });
    const workflow = classifyRepoWorkflow({ inspected, capabilities, user });
    const purposeInfo = recommendPurpose({ inspected, html, goal, requested: requestedPurpose });
    const effectiveTarget = capabilities.wantsDesktop && !body?.deliveryTarget ? "desktop_app" : deliveryTarget;
    const connectors = buildConnectorMatrix({ user, inspected, capabilities, db, hasTable });
    const steps = buildPurposePlan({
      inspected,
      purpose: purposeInfo.active,
      deliveryTarget: effectiveTarget,
      capabilities,
      goal,
      title
    });

    narration.push(`Amaç belirlendi: ${PURPOSES[purposeInfo.active].label} — ${steps.length} adımlık geliştirme ve teslim planı oluşturuldu.`);

    return {
      repo: inspected ? pubInspect(inspected) : null,
      structure: capabilities.structure,
      fileCounts: capabilities.counts,
      keyFiles: capabilities.keyFiles,
      workflow,
      capabilities: {
        hasSupabase: capabilities.hasSupabase,
        hasDocker: capabilities.hasDocker,
        hasPwa: capabilities.hasPwa,
        hasElectron: capabilities.hasElectron,
        hasTauri: capabilities.hasTauri,
        hasAuth: capabilities.hasAuth,
        hasTests: capabilities.hasTests,
        hasCi: capabilities.hasCi,
        serverFileCount: capabilities.serverFileCount,
        totalBytes: capabilities.totalBytes,
        isLargeRepo: capabilities.isLargeRepo,
        isMultiFileServerRepo: capabilities.isMultiFileServerRepo
      },
      purpose: purposeInfo,
      deliveryTarget: DELIVERY_TARGETS[effectiveTarget],
      deliveryTargets: Object.values(DELIVERY_TARGETS),
      connectors,
      steps,
      narration,
      github: { connected: !!(user && user.github_token), login: user?.github_login || null }
    };
  });

  route("POST", "/api/repo-pipeline/connector-inject", ({ body, user }) => {
    need(user, 401, "Bağdaştırıcı eklemek için giriş yapın.");
    const connector = clip(body?.connector || "", 40);
    need(["supabase", "pwa", "desktop"].includes(connector), 400, "Geçersiz bağdaştırıcı türü.");
    let html = typeof body?.html === "string" ? body.html : "";
    let appTitle = clip(body?.title || "", 80);
    if (!html && body?.appId && typeof ownApp === "function") {
      const app = ownApp(body.appId, user);
      if (app) { html = app.html || ""; appTitle = appTitle || app.title || ""; }
    }
    need(html.trim().length > 0, 400, "Önce Stüdyo'da bir önizleme oluştur veya depodan aç.");
    try {
      return injectConnectorIntoHtml(html, {
        connector,
        supabaseUrl: body?.supabaseUrl || "",
        supabaseAnonKey: body?.supabaseAnonKey || "",
        appTitle
      });
    } catch (err) {
      need(false, 400, err.message || "Bağdaştırıcı eklenemedi.");
    }
  });

  route("POST", "/api/repo-pipeline/desktop-package", ({ body, user }) => {
    need(user, 401, "Masaüstü paketi üretmek için giriş yapın.");
    const format = clip(body?.format || "electron", 24);
    need(VALID_DESKTOP_FORMATS.has(format), 400, "Desteklenen masaüstü biçimleri: electron, tauri, pwa, standalone.");
    let html = typeof body?.html === "string" ? body.html : "";
    let title = clip(body?.title || "", 80);
    if (!html && body?.appId && typeof ownApp === "function") {
      const app = ownApp(body.appId, user);
      if (app) { html = app.html || ""; title = title || app.title || ""; }
    }
    need(html.trim().length > 0, 400, "Masaüstü paketi için önce bir uygulama HTML'i gerekiyor.");
    try {
      return buildDesktopPackage({
        html,
        title: title || "Gitmapp Uygulaması",
        format,
        repo: clip(body?.repo || "", 160),
        supabaseUrl: clip(body?.supabaseUrl || "", 200),
        supabaseAnonKey: clip(body?.supabaseAnonKey || "", 400)
      });
    } catch (err) {
      need(false, 400, err.message || "Masaüstü paketi oluşturulamadı.");
    }
  });

  route("GET", "/api/repo-pipeline/saved", ({ user, url }) => {
    need(user, 401, "Giriş yapın.");
    const scopeKey = clip(url.searchParams.get("scope") || "", 160);
    if (scopeKey) {
      const row = qGetSaved.get(user.id, scopeKey);
      if (!row) return { pipeline: null };
      return {
        pipeline: {
          id: row.id,
          scopeKey: row.scope_key,
          repo: row.repo,
          branch: row.branch,
          purpose: row.purpose,
          deliveryTarget: row.delivery_target,
          steps: safeJson(row.plan_json, []),
          meta: safeJson(row.meta_json, {}),
          updated: row.updated
        }
      };
    }
    const items = qListSaved.all(user.id).map((row) => ({
      id: row.id,
      scopeKey: row.scope_key,
      repo: row.repo,
      branch: row.branch,
      purpose: row.purpose,
      deliveryTarget: row.delivery_target,
      stepsCount: safeJson(row.plan_json, []).length,
      updated: row.updated
    }));
    return { items };
  });

  route("PUT", "/api/repo-pipeline/saved", ({ user, body }) => {
    need(user, 401, "Giriş yapın.");
    const scopeKey = clip(body?.scopeKey || "", 160);
    need(scopeKey.length >= 2, 400, "Çalışma kapsamı (scopeKey) gerekli.");
    const purpose = VALID_PURPOSES.has(body?.purpose) && body.purpose !== "auto" ? body.purpose : "full_delivery";
    const deliveryTarget = VALID_TARGETS.has(body?.deliveryTarget) ? body.deliveryTarget : "web_cloud";
    const steps = Array.isArray(body?.steps)
      ? body.steps.slice(0, 20).map((s, i) => ({
          id: clip(s?.id || ("step_" + (i + 1)), 64),
          title: clip(s?.title || "", 120),
          detail: clip(s?.detail || "", 500),
          phase: clip(s?.phase || "develop", 24),
          track: clip(s?.track || "development", 24),
          narration: clip(s?.narration || "", 220),
          doneCriteria: clip(s?.doneCriteria || "", 220),
          connector: s?.connector ? clip(s.connector, 32) : null,
          skipped: !!s?.skipped,
          state: ["wait", "run", "done", "err", "skip"].includes(s?.state) ? s.state : "wait"
        })).filter((s) => s.title)
      : [];
    const meta = body?.meta && typeof body.meta === "object" && !Array.isArray(body.meta)
      ? {
          repoUrl: clip(body.meta.repoUrl || "", 240),
          framework: clip(body.meta.framework || "", 60),
          summary: clip(body.meta.summary || "", 400)
        }
      : {};
    const now = clock();
    const id = "pl_" + randomUUID().replace(/-/g, "").slice(0, 16);
    qUpsert.run(
      id,
      user.id,
      scopeKey,
      clip(body?.repo || "", 160),
      clip(body?.branch || "", 120),
      purpose,
      deliveryTarget,
      JSON.stringify(steps),
      JSON.stringify(meta),
      now
    );
    return {
      ok: true,
      pipeline: {
        scopeKey,
        repo: clip(body?.repo || "", 160),
        branch: clip(body?.branch || "", 120),
        purpose,
        deliveryTarget,
        steps,
        meta,
        updated: now
      }
    };
  });
}
