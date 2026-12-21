// Gitmapp v6.89.0 — Antigravity Çalışma Tezgâhı: Model Profilleri, @ Bağlam Etiketleme Menüsü,
// İstemden Canlı Sektör/UI-UX/Oyun Algılayıcı, Yürütme & Denetmen Kipi (Onaylı / Otomatik / Turbo),
// 3'lü Denetmen Karnesi (Supervisor Scorecard) ve Antigravity Sol Proje-Konuşma Ağacı.
// Dış bağımlılık yok; React + htm ile tarayıcıda ve Node VM kabul testlerinde çalışır.
(function (global) {
  "use strict";

  const ANTIGRAVITY_PRESETS = Object.freeze([
    {
      id: "antigravity/neon-orchestrator",
      name: "Neon Orkestratör",
      shortName: "Neon Orkestratör",
      badge: "Varsayılan · %90 İş",
      family: "gemini",
      tier: "dengeli",
      credits: 3,
      defaultEffort: "high",
      speedHint: "~115 tok/sn · Neon Plan + Hydrogen Yürütme",
      efforts: ["default", "low", "medium", "high", "xhigh", "max"],
      isDefault: true,
      orchestrated: true,
      plannerModel: "antigravity/gemini-4-neon",
      executorModel: "antigravity/gemini-4-hydrogen",
      specialty: "Neon ile mimari plan ve kritik kararlar, Hydrogen ile hızlı ve ekonomik üretim; günlük işlerin %90'ında en iyi hız/kalite/kredi dengesi"
    },
    {
      id: "antigravity/gemini-4-carbon",
      name: "Gemini 4 Carbon",
      shortName: "Gemini 4 Carbon",
      badge: "Antigravity",
      family: "gemini",
      tier: "guclu",
      defaultEffort: "high",
      speedHint: "~75 tok/sn · Derin Mimari",
      efforts: ["default", "low", "medium", "high", "xhigh", "max"],
      specialty: "Derin mimari planlama, 100 sektör iş mantığı, üst düzey Web UI/UX ve 60fps oyun motoru"
    },
    {
      id: "antigravity/gemini-4-neon",
      name: "Gemini 4 Neon",
      shortName: "Gemini 4 Neon",
      badge: "Antigravity · Tasarım",
      family: "gemini",
      tier: "guclu",
      defaultEffort: "high",
      speedHint: "~90 tok/sn · Ödüllü Web & 3B",
      efforts: ["default", "low", "medium", "high", "xhigh", "max"],
      specialty: "Awwwards ödüllü editoryal web tasarımı, Anti-AI-Slop tipografi, kinetik scroll/UI hareketi ve 3B Canvas/WebGL sahneleri"
    },
    {
      id: "antigravity/gemini-4-pro",
      name: "Gemini 4 Pro",
      shortName: "Gemini 4 Pro",
      badge: "Antigravity",
      family: "gemini",
      tier: "dengeli",
      defaultEffort: "medium",
      speedHint: "~95 tok/sn · Dengeli",
      efforts: ["default", "low", "medium", "high"],
      specialty: "Çoklu ortam (çizim/görsel), zengin sektör uygulamaları, kurumsal web tasarımı ve şema doğrulama"
    },
    {
      id: "antigravity/gemini-4-flash",
      name: "Gemini 4 Flash",
      shortName: "Gemini 4 Flash",
      badge: "Antigravity",
      family: "gemini",
      tier: "hizli",
      defaultEffort: "low",
      speedHint: "~125 tok/sn · Hızlı",
      efforts: ["default", "low", "medium", "high"],
      specialty: "Hızlı UI/UX iterasyonu, düşük gecikmeli önizleme düzenleme ve anlık bileşen prototipleme"
    },
    {
      id: "antigravity/gemini-4-hydrogen",
      name: "Gemini 4 Hydrogen",
      shortName: "Gemini 4 Hydrogen",
      badge: "Antigravity · Ultra Hız",
      family: "gemini",
      tier: "hizli",
      defaultEffort: "low",
      speedHint: "~150 tok/sn · Anlık Cila",
      efforts: ["default", "low", "medium", "high"],
      specialty: "Impeccable tarzı seçili bölüm cilalama, öncesi/sonrası görsel iyileştirme ve ultra hızlı akış"
    },
    {
      id: "antigravity/claude-code-sonnet",
      name: "Claude Code Sonnet",
      shortName: "Claude Code",
      badge: "Claude Code",
      family: "claude",
      tier: "dengeli",
      defaultEffort: "high",
      speedHint: "~88 tok/sn · Cerrahi Yama",
      efforts: ["default", "low", "medium", "high"],
      specialty: "Claude Code esnekliğinde cerrahi kod yaması, temiz durum mimarisi ve sıfır regresyon"
    }
  ]);

  const SHELL_ACCENTS = Object.freeze([
    { id: "sapphire", label: "Safir", swatch: "#5b9bf8", desc: "Varsayılan Antigravity safir mavisi" },
    { id: "emerald", label: "Zümrüt", swatch: "#10b981", desc: "GitHub & kod odaklı zümrüt yeşili" },
    { id: "amber", label: "Kehribar", swatch: "#f59e0b", desc: "Ödüllü editoryal altın kehribar" },
    { id: "terracotta", label: "Terakota", swatch: "#e06d44", desc: "İstanbul Studio sıcak terakota" },
    { id: "indigo", label: "İndigo", swatch: "#8b7cf8", desc: "Derin ajan ve otomasyon indigosu" }
  ]);

  function getShellAccent() {
    try {
      const saved = global.localStorage?.getItem("gm:shellAccent");
      const val = saved ? JSON.parse(saved) : "sapphire";
      return SHELL_ACCENTS.some((a) => a.id === val) ? val : "sapphire";
    } catch {
      return "sapphire";
    }
  }

  function setShellAccent(id) {
    const valid = SHELL_ACCENTS.some((a) => a.id === id) ? id : "sapphire";
    try {
      global.localStorage?.setItem("gm:shellAccent", JSON.stringify(valid));
    } catch {}
    if (global.document?.documentElement) {
      global.document.documentElement.dataset.shellAccent = valid;
    }
    return valid;
  }

  if (global.document?.documentElement) {
    global.document.documentElement.dataset.shellAccent = getShellAccent();
  }

  const EXECUTION_POLICIES = Object.freeze([
    {
      id: "approved",
      label: "Onaylı",
      icon: "check",
      desc: "Büyük yeni işlerde önce plan onayı ister; yayın ve ödeme her zaman insan onaylıdır."
    },
    {
      id: "auto",
      label: "Otomatik",
      icon: "zap",
      desc: "İstemden sektör, UI/UX ve becerileri otomatik bağlar; denetmen güvenli eksikleri onarır."
    },
    {
      id: "turbo",
      label: "Turbo",
      icon: "shield",
      desc: "Antigravity uçtan uca iş bitirme kipi: beceri + derin düşünme + 3 Denetmenle doğrudan tam ürün üretir (yayın yine insan onaylıdır)."
    }
  ]);

  function normalizeTr(value) {
    return String(value || "")
      .toLocaleLowerCase("tr")
      .replace(/ı/g, "i")
      .replace(/ğ/g, "g")
      .replace(/ü/g, "u")
      .replace(/ş/g, "s")
      .replace(/ö/g, "o")
      .replace(/ç/g, "c")
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  function formatAntigravityModel(id) {
    const raw = String(id || "").trim().toLowerCase();
    const hit = ANTIGRAVITY_PRESETS.find((p) => p.id.toLowerCase() === raw);
    if (hit) return hit.name;
    if (/neon-orchestrator/i.test(raw)) return "Neon Orkestratör (Plan: Neon → Yürütme: Hydrogen)";
    if (/gemini-4-carbon/i.test(raw)) return "Gemini 4 Carbon";
    if (/gemini-4-neon/i.test(raw)) return "Gemini 4 Neon";
    if (/gemini-4-pro/i.test(raw)) return "Gemini 4 Pro";
    if (/gemini-4-flash/i.test(raw)) return "Gemini 4 Flash";
    if (/gemini-4-hydrogen/i.test(raw)) return "Gemini 4 Hydrogen";
    if (/claude-code-sonnet/i.test(raw)) return "Claude Code Sonnet";
    return "";
  }

  const CLIENT_DOMAIN_RULES = [
    { kind: "site", label: "Ödüllü 3B & Kinetik Web Deneyimi", terms: ["awwwards", "odullu", "3b", "3d", "threejs", "webgl", "kinetik", "istanbul studio", "blueprint", "juri", "jury"] },
    { kind: "game", label: "Arcade & Shooter Oyun Motoru", terms: ["uzay", "shooter", "nisanci", "lazer", "asteroit", "arcade", "dalga savunma"] },
    { kind: "game", label: "2D Platform & Fizik Oyun Motoru", terms: ["platform oyunu", "platformer", "ziplama oyunu", "parkur oyunu", "macera oyunu"] },
    { kind: "game", label: "Bulmaca & Zekâ Oyun Motoru", terms: ["bulmaca oyunu", "puzzle", "2048", "tetris", "sudoku", "satranc", "hafiza oyunu", "kelime oyunu"] },
    { kind: "game", label: "Strateji & Kule Savunma Motoru", terms: ["kule savunma", "tower defense", "strateji oyunu", "savunma oyunu"] },
    { kind: "game", label: "Yarış & Simülasyon Oyun Motoru", terms: ["yaris oyunu", "araba oyunu", "drift oyunu", "simulasyon oyunu", "tycoon"] },
    { kind: "site", label: "Editoryal Lüks & Portfolyo Web", terms: ["mimarlik", "mimari", "portfolyo sitesi", "otel sitesi", "butik otel", "galeri sitesi", "moda sitesi", "luks"] },
    { kind: "site", label: "Modern SaaS & Ürün Açılış Sayfası", terms: ["landing page", "saas sitesi", "tanitim sitesi", "startup sitesi", "urun sitesi", "web sitesi"] },
    { kind: "app", label: "Sağlık & Klinik Yönetim Sistemi", terms: ["klinik", "dis klinigi", "hastane", "veteriner", "diyetisyen", "psikolog", "eczane", "hasta"] },
    { kind: "app", label: "Restoran, POS & Rezervasyon", terms: ["restoran", "kafe", "adisyon", "pos", "rezervasyon", "paket servis", "qr menu"] },
    { kind: "app", label: "CRM, Satış & Müşteri Hunisi", terms: ["crm", "satis takibi", "musteri takibi", "firsat", "teklif"] },
    { kind: "app", label: "FinTech, Ön Muhasebe & e-Fatura", terms: ["muhasebe", "fatura", "e fatura", "cari", "kasa", "tahsilat", "butce", "finans"] },
    { kind: "app", label: "E-Ticaret & B2B Bayi Kataloğu", terms: ["e ticaret", "eticaret", "online magaza", "pazaryeri", "b2b", "bayi", "sepet"] },
    { kind: "app", label: "Stok, Depo & Üretim ERP", terms: ["stok", "depo", "erp", "is emri", "uretim", "barkod", "lojistik", "filo"] },
    { kind: "app", label: "Eğitim, Kurs & LMS Platformu", terms: ["okul", "kurs", "ogrenci", "lms", "online egitim", "sinav", "yoklama"] },
    { kind: "app", label: "Emlak & Gayrimenkul Portföyü", terms: ["emlak", "gayrimenkul", "kira", "ilan"] },
    { kind: "app", label: "İK, Personel & Puantaj", terms: ["insan kaynaklari", "personel", "izin", "puantaj", "vardiya", "bordro"] },
    { kind: "app", label: "Hukuk, E-İmza & Sözleşme Mühürleme", terms: ["hukuk", "avukat", "dava", "icra", "belediye", "ebys", "beyaz masa", "e imza", "eimza", "signudoc", "sozlesme"] },
    { kind: "app", label: "Canlı Akan Veri, Pivot & BI Analitik", terms: ["pivot", "canli veri", "perspective", "lakehouse", "cdc", "olake", "iceberg", "parquet", "isi haritasi"] },
    { kind: "app", label: "Çok Ajanlı SOP, BaaS & Sandbox Konsolu", terms: ["agentscope", "sop", "cok ajani", "appwrite", "baas", "realtime", "opensandbox", "sandbox", "pentagi", "owasp", "poteto", "pstack"] },
    { kind: "app", label: "Haritadan 3B Voxel & Şehir Dünyası", terms: ["voxel", "arnis", "openstreetmap", "harita 3b", "blok dunya"] }
  ];

  function detectClientPromptHint(rawText, currentKind = "app", hasHtml = false) {
    const raw = String(rawText || "").trim();
    if (raw.length < 8 || raw.startsWith("/") || raw.startsWith("#")) return null;
    const norm = " " + normalizeTr(raw) + " ";
    let best = null;
    let bestScore = 0;
    for (const rule of CLIENT_DOMAIN_RULES) {
      let sc = 0;
      for (const term of rule.terms) {
        if (norm.includes(" " + term + " ")) sc += term.includes(" ") ? 6 : 3;
      }
      if (sc > bestScore) {
        bestScore = sc;
        best = rule;
      }
    }
    if (!best && /\boyun(u)?\b/.test(norm)) {
      best = { kind: "game", label: "Etkileşimli 60fps Oyun Motoru" };
      bestScore = 4;
    } else if (!best && /\b(web sitesi|website|landing)\b/.test(norm)) {
      best = { kind: "site", label: "Duyarlı Modern Web Tasarımı" };
      bestScore = 4;
    }
    if (!best || bestScore < 3) return null;
    const words = norm.trim().split(/\s+/).length;
    const effort = best.kind === "game" || words >= 22 ? "Yüksek" : hasHtml && words <= 10 ? "Düşük" : "Orta";
    const suggestKindSwitch = !hasHtml && best.kind !== currentKind ? best.kind : null;
    return {
      kind: best.kind,
      label: best.label,
      effort,
      suggestKindSwitch
    };
  }

  // @ mention token at end or cursor position
  function parseActiveMention(text) {
    const str = String(text || "");
    const match = str.match(/(?:^|\s)@([a-zA-Z0-9çğıöşüÇĞİÖŞÜ_.:/-]{0,40})$/);
    if (!match) return null;
    const query = match[1] || "";
    const start = str.length - query.length - 1;
    return { query, normQuery: normalizeTr(query), start, token: "@" + query };
  }

  const BASE_MENTIONS = [
    { id: "ctx-poteto", tag: "@poteto", group: "pstack & Açık Kaynak", icon: "cpu", label: "@poteto", desc: "pstack Poteto-Mode: görevi Statechart, Kök Neden (How+Why), Deslop ve Değişmez Doğrulama ile kur", skillId: "kalite-pstack-poteto" },
    { id: "ctx-imza", tag: "@imza", group: "pstack & Açık Kaynak", icon: "file", label: "@imza", desc: "SignuDoc tarzı belge üstü e-imza alanı yerleştirme ve SHA-256 denetim sertifikası", setKind: "app", skillId: "plan-eimza-sozlesme" },
    { id: "ctx-pivot", tag: "@pivot", group: "pstack & Açık Kaynak", icon: "chart", label: "@pivot", desc: "Perspective tarzı canlı akan veri ızgarası, satır/sütun pivot gruplama ve ısı haritası", setKind: "app", skillId: "tasarim-canli-pivot-analitik" },
    { id: "ctx-sandbox", tag: "@sandbox", group: "pstack & Açık Kaynak", icon: "code", label: "@sandbox", desc: "OpenSandbox & MyGo tarzı yalıtılmış dosya ağacı, ⌘K komut paleti ve canlı konsol", setKind: "app", skillId: "plan-sandbox-calisma-ortami" },
    { id: "ctx-guvenlik", tag: "@guvenlik", group: "pstack & Açık Kaynak", icon: "shield", label: "@guvenlik", desc: "PentAGI tarzı yetkili güvenlik kapsamı, OWASP risk matrisi ve iyileştirme raporu", setKind: "app", skillId: "kalite-yetkili-guvenlik-denetimi" },
    { id: "ctx-voxel", tag: "@voxel", group: "pstack & Açık Kaynak", icon: "globe", label: "@voxel", desc: "Arnis tarzı coğrafi bölge/koordinattan 60fps 3B izometrik voxel şehir dünyası üretici", setKind: "app", skillId: "plan-harita-voxel-dunya" },
    { id: "ctx-juri", tag: "@jüri", group: "Ödüllü Web & Jüri", icon: "star", label: "@jüri", desc: "Awwwards 10.0 standardında (%40 Tasarım · %30 Kullanılabilirlik · %20 Yaratıcılık · %10 İçerik) üret ve puanla", setKind: "site", skillId: "tasarim-awwwards-estetik" },
    { id: "ctx-hareket", tag: "@hareket", group: "Ödüllü Web & Jüri", icon: "sparkles", label: "@hareket", desc: "React Bits & Oil Motion tarzı kinetik UI, scroll koreografisi ve spot ışıklı kartlar", skillId: "tasarim-kinetik-hareket" },
    { id: "ctx-3b", tag: "@3b", group: "Ödüllü Web & Jüri", icon: "layers", label: "@3b", desc: "Three.js / Canvas 60fps etkileşimli 3B sahne, mekanizma veya mimari blueprint", skillId: "tasarim-3b-sahne" },
    { id: "ctx-designmd", tag: "@design.md", group: "Ödüllü Web & Jüri", icon: "palette", label: "@design.md", desc: "Anti-AI-Slop DESIGN.md marka kuralları ve stil sürekliliği (Taste)", skillId: "kalite-design-md" },
    { id: "ctx-denetmen", tag: "@denetmen", group: "Denetmen & Bağlam", icon: "shield", label: "@denetmen", desc: "3'lü Denetmen (Mimari + Kod + UI/UX) sıkı uçtan uca kalite kontrolü" },
    { id: "ctx-onizleme", tag: "@önizleme", group: "Denetmen & Bağlam", icon: "eye", label: "@önizleme", desc: "Açık projenin mevcut ekran ve bölüm yapısını referans al" },
    { id: "ctx-hafiza", tag: "@hafıza", group: "Denetmen & Bağlam", icon: "book", label: "@hafıza", desc: "Proje hafızası (CLAUDE.md) kurallarını bağlama uygula", action: "memory" },
    { id: "ctx-uygulama", tag: "@uygulama", group: "Hedef Tür", icon: "apps", label: "@uygulama", desc: "Çok ekranlı, veri kalıcılıklı çalışan uygulama mimarisi", setKind: "app" },
    { id: "ctx-web", tag: "@web", group: "Hedef Tür", icon: "globe", label: "@web", desc: "SEO ve tipografi odaklı modern duyarlı web sitesi mimarisi", setKind: "site" },
    { id: "ctx-oyun", tag: "@oyun", group: "Hedef Tür", icon: "play", label: "@oyun", desc: "60fps Canvas, WebAudio ses ve dokunmatik kontrollü oyun motoru", setKind: "game" },
    { id: "sk-ajans", tag: "@beceri:odullu-ajans-vitrin", group: "Ödüllü Web & Jüri", icon: "star", label: "@beceri:odullu-ajans-vitrin", desc: "İstanbul Studio tarzı editoryal vitrin, vaka çekmecesi ve bütçe simülatörü", skillId: "plan-odullu-ajans-vitrin", setKind: "site" },
    { id: "sk-crm", tag: "@beceri:crm", group: "Sektör & Yazılım Becerileri", icon: "layers", label: "@beceri:crm", desc: "Müşteri, satış hunisi (Kanban), teklif ve aktivite takibi", skillId: "plan-crm" },
    { id: "sk-muhasebe", tag: "@beceri:on-muhasebe", group: "Sektör & Yazılım Becerileri", icon: "layers", label: "@beceri:on-muhasebe", desc: "Cari hesap, KDV/fatura, kasa-banka ve tahsilat yönetimi", skillId: "plan-on-muhasebe" },
    { id: "sk-eticaret", tag: "@beceri:e-ticaret", group: "Sektör & Yazılım Becerileri", icon: "layers", label: "@beceri:e-ticaret", desc: "Varyantlı ürün vitrini, sepet çekmecesi, kupon ve sipariş yönetimi", skillId: "plan-e-ticaret" },
    { id: "sk-klinik", tag: "@beceri:dis-klinigi", group: "Sektör & Yazılım Becerileri", icon: "layers", label: "@beceri:dis-klinigi", desc: "Hasta kartı, şema/tedavi planı, randevu ve taksit takibi", skillId: "plan-dis-klinigi" },
    { id: "sk-restoran", tag: "@beceri:pos-adisyon", group: "Sektör & Yazılım Becerileri", icon: "layers", label: "@beceri:pos-adisyon", desc: "Dokunmatik masa planı, mutfak ekranı, adisyon ve hesap bölme", skillId: "plan-pos-adisyon" },
    { id: "sk-randevu", tag: "@beceri:randevu", group: "Sektör & Yazılım Becerileri", icon: "layers", label: "@beceri:randevu", desc: "Hizmet, personel mesaisi ve adım adım online randevu akışı", skillId: "plan-randevu" },
    { id: "sk-stok", tag: "@beceri:stok", group: "Sektör & Yazılım Becerileri", icon: "layers", label: "@beceri:stok", desc: "Depo/raf hareketleri, kritik stok uyarısı, sayım ve barkod", skillId: "plan-stok" },
    { id: "sk-lms", tag: "@beceri:online-egitim", group: "Sektör & Yazılım Becerileri", icon: "layers", label: "@beceri:online-egitim", desc: "Kurs müfredatı, ders ilerlemesi, quiz sınavı ve sertifika", skillId: "plan-online-egitim" },
    { id: "conn-ai", tag: "@bağlantı:gitmapp-ai", group: "Bağlantılar", icon: "sparkles", label: "@bağlantı:gitmapp-ai", desc: "Üretilen uygulamanın içine canlı yapay zekâ asistanı ekle" },
    { id: "conn-db", tag: "@bağlantı:gitmapp-db", group: "Bağlantılar", icon: "cloud", label: "@bağlantı:gitmapp-db", desc: "Paylaşılan bulut veri kaydı (window.GitmappDB) kullan" }
  ];

  function buildMentionOptions(activeMention, dynamicSkills = {}) {
    if (!activeMention) return [];
    const q = activeMention.normQuery;
    const extra = Object.entries(dynamicSkills || {})
      .slice(0, 80)
      .filter(([id]) => !BASE_MENTIONS.some((b) => b.skillId === id))
      .map(([id, item]) => {
        const short = String(id).replace(/^plan-/, "");
        return {
          id: "dyn-" + id,
          tag: "@beceri:" + short,
          group: "Sektör & Yazılım Becerileri",
          icon: "layers",
          label: "@beceri:" + short,
          desc: String(item?.name || id).slice(0, 90),
          skillId: id
        };
      });
    const all = [...BASE_MENTIONS, ...extra];
    if (!q) return BASE_MENTIONS.slice(0, 10);
    return all
      .filter((item) => normalizeTr(item.label + " " + item.desc + " " + item.group).includes(q))
      .slice(0, 10);
  }

  function applyMentionSelection(currentInput, activeMention, option) {
    if (!activeMention || !option) return currentInput;
    const prefix = String(currentInput || "").slice(0, activeMention.start);
    const spacer = prefix && !/\s$/.test(prefix) ? " " : "";
    return prefix + spacer + option.tag + " ";
  }

  function GitmappAntigravityWorkbench({ React, html, Icon, api = null }) {
    const { useState, useEffect, useMemo } = React;

    function ExecutionPolicyPill({ policy = "auto", onChange, disabled = false }) {
      const [open, setOpen] = useState(false);
      const current = EXECUTION_POLICIES.find((p) => p.id === policy) || EXECUTION_POLICIES[1];

      useEffect(() => {
        if (!open) return;
        const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
        const onDown = (e) => {
          if (!e.target?.closest?.(".ag-policy-wrap")) setOpen(false);
        };
        global.document?.addEventListener?.("keydown", onKey);
        global.document?.addEventListener?.("pointerdown", onDown);
        return () => {
          global.document?.removeEventListener?.("keydown", onKey);
          global.document?.removeEventListener?.("pointerdown", onDown);
        };
      }, [open]);

      return html`<span class="ag-policy-wrap">
        <button
          type="button"
          class=${"ag-policy-pill is-" + current.id}
          aria-label=${"Denetmen ve yürütme kipi: " + current.label}
          aria-haspopup="menu"
          aria-expanded=${open}
          title=${current.label + " · " + current.desc}
          disabled=${disabled}
          onClick=${() => setOpen((v) => !v)}
        >
          <${Icon} n=${current.icon} s=${13}/>
          <span>${current.label}</span>
        </button>
        ${open && html`<div class="ag-policy-menu" role="menu" aria-label="Denetmen ve yürütme kipi seç">
          <div class="ag-policy-menu-hd">Denetmen & Yürütme Kipi</div>
          ${EXECUTION_POLICIES.map((item) => html`
            <button
              key=${item.id}
              type="button"
              role="menuitemradio"
              aria-checked=${item.id === current.id}
              class=${"ag-policy-item" + (item.id === current.id ? " on" : "")}
              onClick=${() => { onChange?.(item.id); setOpen(false); }}
            >
              <span class="ag-policy-ic"><${Icon} n=${item.icon} s=${15}/></span>
              <span class="ag-policy-copy">
                <b>${item.label}</b>
                <small>${item.desc}</small>
              </span>
              ${item.id === current.id && html`<${Icon} n="check" s=${14}/>`}
            </button>
          `)}
        </div>`}
      </span>`;
    }

    function AntigravityMentionMenu({ input, skillIndex, onSelect }) {
      const active = useMemo(() => parseActiveMention(input), [input]);
      const options = useMemo(() => buildMentionOptions(active, skillIndex), [active, skillIndex]);
      const [idx, setIdx] = useState(0);

      useEffect(() => { setIdx(0); }, [active?.query]);

      useEffect(() => {
        if (!options.length || !global.document?.addEventListener) return;
        const onKey = (e) => {
          const ta = global.document?.activeElement;
          if (!ta || !ta.classList?.contains("gta")) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setIdx((i) => (i + 1) % options.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setIdx((i) => (i - 1 + options.length) % options.length);
          } else if (e.key === "Tab" || (e.key === "Enter" && !e.shiftKey)) {
            e.preventDefault();
            e.stopPropagation();
            const chosen = options[Math.min(idx, options.length - 1)];
            if (chosen) onSelect?.(chosen, active);
          }
        };
        global.document.addEventListener("keydown", onKey, true);
        return () => global.document.removeEventListener("keydown", onKey, true);
      }, [options, idx, active]);

      if (!options.length) return null;
      return html`<div class="ag-mention-menu" role="listbox" aria-label="Bağlam ve beceri etiketleri (@)">
        <div class="ag-mention-hd">
          <span><${Icon} n="sparkles" s=${12}/> @ Bağlam & Antigravity Becerileri</span>
          <small>↑↓ Seç · Enter Ekle</small>
        </div>
        ${options.map((opt, i) => html`
          <button
            type="button"
            key=${opt.id}
            role="option"
            aria-selected=${i === idx}
            class=${"ag-mention-item" + (i === idx ? " is-active" : "")}
            onMouseEnter=${() => setIdx(i)}
            onClick=${() => onSelect?.(opt, active)}
          >
            <span class="ag-mention-ic"><${Icon} n=${opt.icon} s=${14}/></span>
            <span class="ag-mention-tx">
              <b>${opt.label}</b>
              <small>${opt.desc}</small>
            </span>
            <em class="ag-mention-grp">${opt.group}</em>
          </button>
        `)}
      </div>`;
    }

    function PromptBlueprintBar({ input, kind, hasHtml, onSwitchKind }) {
      const hint = useMemo(() => detectClientPromptHint(input, kind, hasHtml), [input, kind, hasHtml]);
      if (!hint) return null;
      const kindTr = { app: "Uygulama", site: "Web Sitesi", game: "Oyun" }[hint.kind] || "Uygulama";
      return html`<div class="ag-blueprint-bar" role="status" aria-live="polite">
        <span class="ag-bp-spark" aria-hidden="true"><${Icon} n="sparkles" s=${13}/></span>
        <span class="ag-bp-copy">
          <b>${hint.label}</b>
          <small>· ${kindTr} · Düşünme: ${hint.effort}</small>
        </span>
        ${hint.suggestKindSwitch && onSwitchKind && html`
          <button type="button" class="ag-bp-switch" onClick=${() => onSwitchKind(hint.suggestKindSwitch)}>
            ${kindTr} hedefine geç
          </button>
        `}
      </div>`;
    }

    function AwwwardsJuryCard({ jury, onApplyMove, defaultOpen = true }) {
      const [open, setOpen] = useState(!!defaultOpen);
      if (!jury || typeof jury !== "object" || !Array.isArray(jury.breakdown)) return null;

      return html`<section class="ag-jury-card" aria-label="Awwwards Jüri Değerlendirmesi">
        <button type="button" class="ag-jury-head" aria-expanded=${open} onClick=${() => setOpen((v) => !v)}>
          <span class="ag-jury-trophy" aria-hidden="true"><${Icon} n="star" s=${15}/></span>
          <span class="ag-jury-title">
            <b>Awwwards /jüri Puanı · ${jury.totalScore} / 10</b>
            <small>${jury.tierLabel}</small>
          </span>
          <span class=${"ag-jury-slop-badge " + (jury.aiSlopFree ? "is-clean" : "is-warn")}>
            ${jury.aiSlopFree ? "✦ Anti-AI-Slop Tescilli" : "⚠ Kalıp Tasarım Riski"}
          </span>
          <${Icon} n=${open ? "chevDown" : "chevRight"} s=${13}/>
        </button>
        ${open && html`<div class="ag-jury-body">
          <div class="ag-jury-bars" role="list" aria-label="Jüri ağırlıklı puan dağılımı">
            ${jury.breakdown.map((b) => html`
              <div key=${b.id} class="ag-jury-bar-row" role="listitem">
                <div class="ag-jury-bar-lbl">
                  <span><b>${b.label}</b> <small>%${b.weight}</small></span>
                  <strong>${b.score}</strong>
                </div>
                <div class="ag-jury-track" aria-hidden="true">
                  <i style=${{ width: Math.min(100, Math.round(b.score * 10)) + "%" }}></i>
                </div>
              </div>
            `)}
          </div>
          ${jury.strengths?.length > 0 && html`<div class="ag-jury-tags">
            ${jury.strengths.map((st, idx) => html`<span key=${idx} class="ag-jury-tag ok">✓ ${st}</span>`)}
          </div>`}
          ${jury.missing?.length > 0 && html`<div class="ag-jury-tags">
            ${jury.missing.map((ms, idx) => html`<span key=${idx} class="ag-jury-tag miss">• Eksik: ${ms}</span>`)}
          </div>`}
          ${jury.topTwoMoves?.length > 0 && html`<div class="ag-jury-moves">
            <div class="ag-jury-moves-hd">Puanı En Hızlı Yükseltecek 2 Hamle</div>
            ${jury.topTwoMoves.map((mv, i) => html`
              <div key=${mv.id || i} class="ag-jury-move">
                <div class="ag-jury-move-info">
                  <div class="ag-jury-move-top">
                    <b>${i + 1}. ${mv.title}</b>
                    <em class="ag-jury-lift">${mv.impact}</em>
                    <span class=${"ag-actor-tag " + (/ajan/i.test(mv.actor || "") ? "is-agent" : "is-model")}>${mv.actor}</span>
                  </div>
                </div>
                ${onApplyMove && html`
                  <button type="button" class="btn s ag-jury-apply" onClick=${() => onApplyMove(mv.prompt)}>
                    <${Icon} n="sparkles" s=${12}/> Uygula
                  </button>
                `}
              </div>
            `)}
          </div>`}
        </div>`}
      </section>`;
    }

    function SupervisorScorecard({ report, onFix }) {
      const [open, setOpen] = useState(false);
      const [dlState, setDlState] = useState("");
      const [mcpEngine, setMcpEngine] = useState("godot");
      const [evalTpl, setEvalTpl] = useState("customer_support");
      const [riskInput, setRiskInput] = useState("");
      const [riskResult, setRiskResult] = useState(null);
      if (!report || typeof report !== "object" || !Array.isArray(report.supervisors)) return null;

      const warnItems = report.supervisors.flatMap((s) =>
        (s.checks || []).filter((c) => c.status !== "passed").map((c) => `${s.name}: ${c.label} (${c.detail})`)
      );
      const bp = report.blueprint;
      const domainBadge = bp?.gameBlueprint?.name || bp?.sector?.name || bp?.uxArchetype?.name || "";
      const harness = report.harness && Array.isArray(report.harness.gates) ? report.harness : null;
      const playtest = report.playtest && Array.isArray(report.playtest.checks) ? report.playtest : null;
      const isGamePanel = harness?.domain === "game" || Boolean(playtest);
      const isAssistantPanel = harness?.domain === "assistant";
      const playtestStageLabel = playtest
        ? playtest.stage === "playtest_ready"
          ? "Playtest hazır"
          : playtest.stage === "greybox_ready"
            ? "Gri-kutu hazır"
            : "Düzeltme gerekli"
        : "";

      const triggerDownload = (filename, content, mime = "text/markdown;charset=utf-8") => {
        try {
          const blob = new Blob([content], { type: mime });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          return true;
        } catch {
          return false;
        }
      };

      const downloadHarnessFile = async (which) => {
        if (!harness) return;
        const domain = harness.domain || "app";
        const filename = which === "agents" ? "AGENTS.md" : "SPEC.md";
        setDlState("Hazırlanıyor...");
        try {
          if (api) {
            const res = await api("POST", "/api/studio/harness/agents-md", {
              name: domainBadge || "Gitmapp Projesi",
              kind: domain,
            });
            const text = which === "agents" ? res?.agentsMd : res?.specMd;
            if (text && triggerDownload(filename, text)) {
              setDlState(`${filename} indirildi.`);
              return;
            }
          }
          if (which === "spec" && api) {
            const tpl = await api("GET", "/api/studio/harness/templates");
            const fallback = tpl?.domains?.[domain]?.specMarkdown || "";
            if (fallback && triggerDownload(filename, fallback)) {
              setDlState(`${filename} indirildi.`);
              return;
            }
          }
          setDlState(which === "agents" ? "AGENTS.md için giriş yap." : "Şablon indirilemedi.");
        } catch (err) {
          if (which === "spec" && api) {
            try {
              const tpl = await api("GET", "/api/studio/harness/templates");
              const fallback = tpl?.domains?.[domain]?.specMarkdown || "";
              if (fallback && triggerDownload(filename, fallback)) {
                setDlState(`${filename} indirildi.`);
                return;
              }
            } catch {}
          }
          setDlState(err?.status === 401 ? `${filename} için giriş yap.` : `${filename} indirilemedi.`);
        }
      };

      const downloadPlaytestChecklist = async () => {
        if (!api) { setDlState("PLAYTEST.md indirilemedi."); return; }
        setDlState("Hazırlanıyor...");
        try {
          const cat = await api("GET", "/api/studio/game-harness/catalog");
          const arch = cat?.archetypes?.arcade_2d || Object.values(cat?.archetypes || {})[0];
          const md = arch?.gddMarkdown || "# PLAYTEST.md\n\n- [ ] Gri-kutu ve canlı oynanış testi.";
          if (triggerDownload("PLAYTEST.md", md)) setDlState("PLAYTEST.md indirildi.");
          else setDlState("PLAYTEST.md indirilemedi.");
        } catch {
          setDlState("PLAYTEST.md indirilemedi.");
        }
      };

      const downloadMcpConfig = async () => {
        if (!api) { setDlState(".mcp.json indirilemedi."); return; }
        setDlState("Hazırlanıyor...");
        try {
          const res = await api("POST", "/api/studio/game-harness/mcp-config", {
            engine: mcpEngine,
            projectName: domainBadge || "Oyun Projesi",
          });
          if (res?.mcpJson && triggerDownload(".mcp.json", res.mcpJson, "application/json;charset=utf-8")) {
            setDlState(`${mcpEngine} .mcp.json indirildi.`);
            return;
          }
        } catch {}
        try {
          const cat = await api("GET", "/api/studio/game-harness/catalog");
          const cfg = cat?.mcpRecipes?.[mcpEngine]?.mcpServerConfig;
          if (cfg && triggerDownload(".mcp.json", JSON.stringify(cfg, null, 2) + "\n", "application/json;charset=utf-8")) {
            setDlState(`${mcpEngine} .mcp.json indirildi.`);
            return;
          }
        } catch {}
        setDlState(".mcp.json indirilemedi.");
      };

      const downloadEvalTemplate = async () => {
        if (!api) { setDlState("Test şablonu indirilemedi."); return; }
        setDlState("Hazırlanıyor...");
        try {
          const res = await api("GET", "/api/studio/assistant-eval/templates");
          const tpl = res?.templates?.[evalTpl];
          if (tpl && triggerDownload(`eval-${evalTpl}.json`, JSON.stringify(tpl, null, 2) + "\n", "application/json;charset=utf-8")) {
            setDlState(`eval-${evalTpl}.json indirildi.`);
            return;
          }
          setDlState("Test şablonu bulunamadı.");
        } catch {
          setDlState("Test şablonu indirilemedi.");
        }
      };

      const checkActionRisk = async () => {
        const val = String(riskInput || "").trim();
        if (!val) { setDlState("Test edilecek bir aksiyon yaz."); return; }
        if (!api) { setDlState("Risk denetimi için giriş yap."); return; }
        setDlState("Risk denetleniyor...");
        try {
          const res = await api("POST", "/api/studio/assistant-eval/guard-check", { action: val, description: val });
          setRiskResult(res);
          setDlState("");
        } catch (err) {
          setRiskResult(null);
          setDlState(err?.status === 401 ? "Risk denetimi için giriş yap." : "Risk denetlenemedi.");
        }
      };

      return html`<section class=${"ag-supervisor-card grade-" + (report.grade || "A").toLowerCase()} aria-label="Denetmen doğrulama karnesi">
        <button
          type="button"
          class="ag-sup-summary"
          aria-expanded=${open}
          onClick=${() => setOpen((v) => !v)}
        >
          <span class="ag-sup-shield" aria-hidden="true"><${Icon} n="shield" s=${14}/></span>
          <span class="ag-sup-title">
            <b>Denetmen Onayı · ${report.score}/100 (${report.grade})</b>
            ${domainBadge && html`<small class="ag-sup-domain">· ${domainBadge}</small>`}
          </span>
          <span class="ag-sup-pills">
            ${harness && html`
              <span class=${"ag-sup-mini st-" + (harness.passed ? "passed" : "failed")} title=${harness.summary || ""}>
                6 Kapı ${harness.score}/100
              </span>
            `}
            ${playtest && html`
              <span class=${"ag-sup-mini st-" + (playtest.passed ? "passed" : "failed")} title=${playtest.summary || ""}>
                Oyun testi ${playtest.score}/100
              </span>
            `}
            ${report.jury && html`
              <span class="ag-sup-mini is-jury" title="Awwwards /jüri puanı">
                ★ Jüri ${report.jury.totalScore}/10
              </span>
            `}
            ${report.supervisors.map((s) => html`
              <span key=${s.id} class=${"ag-sup-mini st-" + s.status}>
                ${s.name.replace(" Denetmeni", "").replace(" Denetmen", "")} ${s.status === "passed" ? "✓" : s.status === "warn" ? "!" : "✕"}
              </span>
            `)}
          </span>
          <${Icon} n=${open ? "chevDown" : "chevRight"} s=${13}/>
        </button>
        ${open && html`<div class="ag-sup-body">
          ${bp?.autoSkills?.length > 0 && html`<div class="ag-sup-skills">
            <span>Otomatik uygulanan uzmanlıklar:</span>
            ${bp.autoSkills.map((sk) => html`<code key=${sk.id}>${sk.name}</code>`)}
          </div>`}
          ${report.healed?.length > 0 && html`<div class="ag-sup-healed">
            <${Icon} n="check" s=${13}/>
            <span>Otomatik onarıldı: ${report.healed.join(" · ")}</span>
          </div>`}
          <div class="ag-sup-grid">
            ${report.supervisors.map((sup) => html`
              <div key=${sup.id} class=${"ag-sup-col st-" + sup.status}>
                <header>
                  <b>${sup.name}</b>
                  <span>${sup.status === "passed" ? "Geçti" : sup.status === "warn" ? "Uyarı" : "Hata"}</span>
                </header>
                <ul>
                  ${(sup.checks || []).map((ch) => html`
                    <li key=${ch.id} class=${"st-" + ch.status}>
                      <i>${ch.status === "passed" ? "✓" : ch.status === "warn" ? "!" : "✕"}</i>
                      <div><b>${ch.label}</b><small>${ch.detail}</small></div>
                    </li>
                  `)}
                </ul>
              </div>
            `)}
          </div>
          ${harness && html`
            <div class=${"ag-sup-col st-" + (harness.passed ? "passed" : "failed")}>
              <header>
                <b>6 Kapılı Üretim Koşum Takımı</b>
                <span>${harness.passed ? "Geçti" : "Dikkat"}</span>
              </header>
              <ul>
                ${harness.gates.map((gate) => html`
                  <li key=${gate.id} class=${"st-" + gate.status}>
                    <i aria-hidden="true">${gate.status === "passed" ? "✓" : gate.status === "warn" ? "!" : gate.status === "not_run" ? "○" : "✕"}</i>
                    <div><b>${gate.label}</b><small>${gate.detail}</small></div>
                  </li>
                `)}
              </ul>
            </div>
            <div class="ag-sup-actions">
              <button type="button" class="btn s" aria-label="Proje için AGENTS.md dosyasını indir" onClick=${() => downloadHarnessFile("agents")}>
                <${Icon} n="download" s=${13}/> AGENTS.md indir
              </button>
              <button type="button" class="btn s" aria-label="Alan şartnamesi SPEC.md dosyasını indir" onClick=${() => downloadHarnessFile("spec")}>
                <${Icon} n="file" s=${13}/> SPEC.md indir
              </button>
              ${dlState && html`<small class="ag-sup-status" role="status">${dlState}</small>`}
            </div>
          `}
          ${isGamePanel && html`
            ${playtest && html`
              <div class=${"ag-sup-col st-" + (playtest.passed ? "passed" : "failed")}>
                <header>
                  <b>Oyun Test Hazırlığı</b>
                  <span>${playtestStageLabel}</span>
                </header>
                <ul>
                  ${playtest.checks.map((ch) => html`
                    <li key=${ch.id} class=${"st-" + ch.status}>
                      <i aria-hidden="true">${ch.status === "passed" ? "✓" : ch.status === "warn" ? "!" : "✕"}</i>
                      <div><b>${ch.label}</b><small>${ch.detail}</small></div>
                    </li>
                  `)}
                </ul>
              </div>
            `}
            <div class="ag-sup-actions">
              <button type="button" class="btn s" aria-label="Oyun playtest kontrol listesini indir" onClick=${downloadPlaytestChecklist}>
                <${Icon} n="download" s=${13}/> PLAYTEST.md indir
              </button>
              <select class="ag-sup-select" aria-label="Oyun motoru MCP seçimi" value=${mcpEngine} onChange=${(e) => setMcpEngine(e.target.value)}>
                <option value="godot">Godot 4</option>
                <option value="unity">Unity 6</option>
                <option value="unreal">Unreal 5.8+</option>
                <option value="blender">Blender</option>
              </select>
              <button type="button" class="btn s" aria-label="Seçili oyun motoru için .mcp.json dosyasını indir" onClick=${downloadMcpConfig}>
                <${Icon} n="file" s=${13}/> .mcp.json indir
              </button>
            </div>
          `}
          ${isAssistantPanel && html`
            <div class="ag-sup-col st-passed">
              <header>
                <b>Asistan Kalite ve Risk Kapısı</b>
                <span>KPI: ≥ %90 · 0 yetkisiz aksiyon</span>
              </header>
              <div class="ag-sup-actions">
                <select class="ag-sup-select" aria-label="Asistan test şablonu" value=${evalTpl} onChange=${(e) => setEvalTpl(e.target.value)}>
                  <option value="customer_support">Müşteri Destek</option>
                  <option value="rag_knowledge">Bilgi Bankası (RAG)</option>
                  <option value="booking_actions">Randevu ve İşlem</option>
                </select>
                <button type="button" class="btn s" aria-label="Seçili asistan test şablonunu JSON olarak indir" onClick=${downloadEvalTemplate}>
                  <${Icon} n="download" s=${13}/> Test şablonunu indir
                </button>
              </div>
              <div class="ag-sup-actions">
                <input type="text" class="ag-sup-input" aria-label="Test edilecek asistan aksiyonu" placeholder="Aksiyon yaz (ör. e-posta gönder)" value=${riskInput} onInput=${(e) => setRiskInput(e.target.value)}/>
                <button type="button" class="btn s" aria-label="Yazılan asistan aksiyonunun riskini denetle" onClick=${checkActionRisk}>
                  <${Icon} n="shield" s=${13}/> Riski denetle
                </button>
              </div>
              ${riskResult && html`<small class="ag-sup-status" role="status">${riskResult.risk === "forbidden" ? "Yasak" : riskResult.risk === "requires_approval" ? "Onay gerekli" : "Güvenli okuma"}: ${riskResult.reason}</small>`}
            </div>
          `}
          ${report.jury && html`<${AwwwardsJuryCard} jury=${report.jury} onApplyMove=${onFix} defaultOpen=${true}/>`}
          ${warnItems.length > 0 && onFix && html`
            <div class="ag-sup-actions">
              <button type="button" class="btn s" onClick=${() => onFix("Denetmen bulgularını mevcut tasarımı ve özellikleri bozmadan düzelt:\n- " + warnItems.join("\n- "))}>
                <${Icon} n="sparkles" s=${13}/> Denetmen bulgularını düzelt
              </button>
            </div>
          `}
        </div>`}
      </section>`;
    }

    function WorkspaceOriginStrip({
      repo = "",
      branch = "",
      appId = null,
      title = "",
      hasHtml = false,
      purpose = "",
      onOpenRepoPicker,
      onOpenRepoPipeline,
      onOpenDeliveryHub,
      onOpenAwardShowcase,
      onRunJury
    }) {
      const originText = repo
        ? `GitHub · ${repo}${branch ? " · " + branch : " · main"}`
        : appId
          ? `Gitmapp Bulut · ${title || "Kayıtlı Proje"}`
          : `Yerel Taslak${title ? " · " + title : ""}`;
      const originIcon = repo ? "github" : appId ? "cloud" : "folder";
      const purposeText = purpose === "design" ? "Tasarım" : purpose === "development" ? "Geliştirme" : purpose === "full_delivery" ? "Tam Teslim" : "";

      return html`<div class="ag-origin-strip" role="group" aria-label="Aktif depo, amaç ve teslim araçları">
        <button
          type="button"
          class=${"ag-origin-pill" + (repo ? " is-github" : appId ? " is-cloud" : " is-local")}
          aria-label=${"Çalışılan depo ve ortam: " + originText + ". Değiştirmek için tıkla"}
          title="Hangi GitHub deposunda veya çalışma ortamında çalışıldığını gösterir; değiştirmek için tıkla"
          onClick=${onOpenRepoPicker}
        >
          <${Icon} n=${originIcon} s=${12}/>
          <span>${originText}</span>
          ${purposeText && html`<em class="ag-origin-bind">${purposeText}</em>`}
          ${!repo && !purposeText && html`<em class="ag-origin-bind">GitHub Seç</em>`}
        </button>
        <div class="ag-origin-actions">
          ${onOpenRepoPipeline && html`
            <button type="button" class="ag-origin-act" onClick=${onOpenRepoPipeline} title="GitHub deposunu incele, canlı önizle ve tasarım/geliştirme adımlarını planla">
              <${Icon} n="compass" s=${12}/>
              <span>Depo & Plan</span>
            </button>
          `}
          ${onOpenDeliveryHub && html`
            <button type="button" class="ag-origin-act" onClick=${onOpenDeliveryHub} title="Supabase bağdaştırıcısı, canlı yayın ve yerleşik masaüstü uygulama paketi (.zip)">
              <${Icon} n="plug" s=${12}/>
              <span>Bağlantılar & Masaüstü</span>
            </button>
          `}
          ${onOpenAwardShowcase && html`
            <button type="button" class="ag-origin-act is-award" onClick=${onOpenAwardShowcase} title="Hareketli ödüllü web sunumu, Ajan vs Dil Modeli rehberi ve gerçek örnekler">
              <${Icon} n="sparkles" s=${12}/>
              <span>Ödüllü Web & Sunum</span>
            </button>
          `}
          ${hasHtml && onRunJury && html`
            <button type="button" class="ag-origin-act is-jury" onClick=${onRunJury} title="Açık projeyi Awwwards /jüri kriterleriyle (%40 Tasarım · %30 Kullanılabilirlik · %20 Yaratıcılık · %10 İçerik) puanla">
              <${Icon} n="star" s=${12}/>
              <span>/jüri Puanla</span>
            </button>
          `}
        </div>
      </div>`;
    }

    function ShellAccentPicker({ compact = false, showLabels = false }) {
      const [active, setActive] = useState(() => getShellAccent());

      useEffect(() => {
        const sync = () => setActive(getShellAccent());
        global.addEventListener?.("gm:shell-accent", sync);
        global.addEventListener?.("gm:settings", sync);
        return () => {
          global.removeEventListener?.("gm:shell-accent", sync);
          global.removeEventListener?.("gm:settings", sync);
        };
      }, []);

      function choose(id) {
        const next = setShellAccent(id);
        setActive(next);
        if (typeof global.gsSet === "function") {
          global.gsSet({ shellAccent: next });
        }
        global.dispatchEvent?.(new CustomEvent("gm:shell-accent", { detail: next }));
      }

      const activeItem = SHELL_ACCENTS.find((a) => a.id === active) || SHELL_ACCENTS[0];
      return html`<div class=${"ag-accent-picker" + (compact ? " is-compact" : "") + (showLabels ? " has-labels" : "")} role="group" aria-label="Uygulama vurgu rengi">
        ${!compact && html`<span class="ag-accent-lbl">Vurgu${!showLabels ? " · " + activeItem.label : ""}</span>`}
        <div class="ag-accent-swatches">
          ${SHELL_ACCENTS.map((item) => html`
            <button
              key=${item.id}
              type="button"
              class=${"ag-accent-dot" + (active === item.id ? " on" : "") + (!showLabels ? " is-swatch" : "")}
              aria-label=${"Vurgu rengi: " + item.label}
              aria-pressed=${active === item.id}
              title=${item.label + " — " + item.desc}
              onClick=${() => choose(item.id)}
            >
              <i style=${{ background: item.swatch }} aria-hidden="true">${active === item.id ? html`<${Icon} n="check" s=${10}/>` : null}</i>
              ${showLabels && html`<span>${item.label}</span>`}
            </button>
          `)}
        </div>
      </div>`;
    }

    // Stüdyo v3 modül menüsü: her modülün kendi rengi var (simge zemini + seçili hali).
    // Yönetici modülleri yalnız yöneticiye gösterilir; yetki yine sayfanın kendisinde denetlenir.
    const STUDIO_V3_MODULES = Object.freeze([
      { id: "ana", label: "Genel bakış", icon: "home", tone: "genel" },
      { id: "uygulamalarim", label: "Projeler", icon: "folder", tone: "projeler" },
      { id: "studio", label: "Stüdyo", icon: "sparkles", tone: "studyo" },
      { id: "saha", label: "Saha Ajanı", icon: "mapPin", tone: "saha" },
      { id: "saha-merkez", label: "Saha Merkezi", icon: "chart", tone: "sahamerkez", admin: true },
      { id: "ajanlar", label: "Ajanlar", icon: "bot", tone: "ajanlar", badge: "running" },
      { id: "otomasyon", label: "Git8", icon: "branch", tone: "git8" },
      { id: "yonetim", label: "Yönetim", icon: "shield", tone: "yonetim", admin: true },
      { id: "raporlar", label: "Raporlar", icon: "file", tone: "raporlar" },
      { id: "baglantilar", label: "Özelleştirmeler", icon: "sliders", tone: "ozel" }
    ]);

    function AntigravitySidebarQuickNav({ activeView, runningCount = 0, isAdmin = false, onGo, onAutomations, onCustomizations, onRemoteControl }) {
      const legacy = { otomasyon: onAutomations, baglantilar: onCustomizations, ajanlar: onRemoteControl };
      const go = (id) => (onGo ? onGo(id) : legacy[id]?.());
      const items = STUDIO_V3_MODULES.filter((item) => !item.admin || isAdmin);
      return html`<nav class="ag-side-quick sv3-modules" aria-label="Çalışma alanı">
        <span class="sv3-modules-title" aria-hidden="true">Çalışma alanı</span>
        ${items.map((item) => {
          const on = activeView === item.id;
          const badge = item.badge === "running" ? runningCount : 0;
          return html`<button
            key=${item.id}
            type="button"
            class=${"nav ag-sq-btn sv3-mod" + (on ? " on" : "")}
            data-tone=${item.tone}
            aria-current=${on ? "page" : undefined}
            onClick=${() => go(item.id)}
          >
            ${global.GitmappAppIcons ? html`<span class="sv3-mod-ico has-tile" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: global.GitmappAppIcons.tile(item.tone, 26) }}></span>` : html`<span class="sv3-mod-ico" aria-hidden="true"><${Icon} n=${item.icon} s=${16}/></span>`}
            <span class="sv3-mod-label">${item.label}</span>
            ${badge > 0 && html`<b class="ag-sq-badge sv3-mod-badge" aria-label=${badge + " çalışan iş"}>${badge}</b>`}
          </button>`;
        })}
      </nav>`;
    }

    return {
      ExecutionPolicyPill,
      AntigravityMentionMenu,
      PromptBlueprintBar,
      SupervisorScorecard,
      AwwwardsJuryCard,
      WorkspaceOriginStrip,
      ShellAccentPicker,
      AntigravitySidebarQuickNav
    };
  }

  const ORCHESTRATOR_MODE_GUIDE = Object.freeze([
    {
      id: "antigravity/neon-orchestrator",
      badge: "Varsayılan · %90 Kullanım",
      title: "Neon Orkestratör",
      flow: "Plan: Neon → Yürütme: Hydrogen",
      creditNote: "Dengeli (3 Kredi) / Yama: 1 Kredi",
      summary: "Antigravity akıl yürütme disipliniyle mimari planlama, kod inceleme ve kritik hata onarımını Neon yapar; kodu ve yamaları ~115 tok/s hızla Hydrogen yazar.",
      whenToUse: "Yeni uygulama, modern web sitesi, oyun, tasarım yenileme ve günlük işlerin %90'ı için ideal varsayılan.",
      isDefault: true,
    },
    {
      id: "antigravity/gemini-4-hydrogen",
      badge: "Maksimum Hız · 1 Kredi",
      title: "Gemini 4 Hydrogen",
      flow: "Tek Aşamalı Hızlı Yürütme",
      creditNote: "Ekonomik (1 Kredi)",
      summary: "Kredi ve kota dostu en hızlı motor. Küçük metin düzenlemeleri, hızlı prototip ve yan panel sohbeti için birebir.",
      whenToUse: "Hızlı yama, ufak UI ayarı veya seri denemeler.",
      isDefault: false,
    },
    {
      id: "antigravity/gemini-4-neon",
      badge: "Derin Mimari · 3 Kredi",
      title: "Gemini 4 Neon",
      flow: "Doğrudan Üst Düzey Akıl Yürütme",
      creditNote: "Dengeli (3 Kredi)",
      summary: "İlk taslaktan son satıra kadar tüm kararları doğrudan Neon verir. Çok aşamalı mantık ve sıkı tutarlılık sunar.",
      whenToUse: "Tüm uygulama boyunca derin tutarlılık gerektiğinde (High / xhigh).",
      isDefault: false,
    },
    {
      id: "antigravity/gemini-4-carbon",
      badge: "Amiral Gemisi · 6 Kredi",
      title: "Gemini 4 Carbon",
      flow: "Maksimum Derinlik & Karmaşıklık",
      creditNote: "Güçlü (6 Kredi)",
      summary: "Çok karmaşık oyun motorları, 3B sahneler, kapsamlı ERP/veri akışları ve zorlu hata ayıklamalar için en üst akıl yürütme düzeyi.",
      whenToUse: "Yüksek karmaşıklıkta tek geçitte en güçlü çıktı gerektiğinde.",
      isDefault: false,
    },
  ]);

  const FRAMELESS_PREMIUM_STARTERS = Object.freeze([
    {
      id: "frameless-editorial-atelier",
      kind: "site",
      title: "Editoryal Vitrin",
      eyebrow: "Sınırsız Tam Ekran Akış",
      fontPair: "Instrument Serif + Plus Jakarta Sans",
      palette: ["#0e1116", "#f5f1ea", "#c8a46b"],
      desc: "Ağır çerçeve ve kutu çizgileri olmadan dev editoryal başlıklar, negatif boşluk ve dergi ritmi.",
      skills: ["Marka ve Tasarım"],
      prompt: "Çerçevesiz, tam kanamalı (edge-to-edge) modern mimari ve kreatif stüdyo vitrini tasarla. Ağır kart kenarlıkları, kalın yan vurgu çizgileri ve kutu-içinde-kutu yığınları kullanma; bölümleri yalnızca tonal zemin geçişleri ve 1px ince ayırıcılarla ayır. Tipografide dev Instrument Serif veya Fraunces editoryal başlıkları Plus Jakarta Sans gövde metni ve tabular-nums metriklerle eşleştir. Üstte yapışkan saydam menü, akıcı hero vitrin, seçili projeler ızgarası (açılır detay çekmeceli), çalışma süreci şeridi ve hızlı randevu/iletişim formu olsun; 390px mobilde taşma yapmasın.",
    },
    {
      id: "frameless-saas-workspace",
      kind: "app",
      title: "Modern SaaS & Pano",
      eyebrow: "Çerçevesiz Veri Yüzeyi",
      fontPair: "Plus Jakarta Sans + JetBrains Mono",
      palette: ["#f6f7f9", "#ffffff", "#2563eb"],
      desc: "1px hairline ayırıcılar, tabular-nums KPI şeritleri, etkileşimli grafik ve gerçekçi Türkçe kayıtlar.",
      skills: [],
      prompt: "Çerçevesiz, nefes alan modern SaaS abonelik ve gelir operasyon paneli oluştur. Kalın kart çerçeveleri ve yan vurgu çubukları yerine yumuşak tonal yüzeyler, 1px hairline ayırıcılar ve tüm sayı/KPI/tablolarda font-variant-numeric: tabular-nums kullan. Tipografide Plus Jakarta Sans + JetBrains Mono ikilisini seç. Soldan açılan/sekmeli Genel Bakış, Müşteriler, Faturalar ve Otomasyon görünümleri; gerçekçi 6 Türkçe müşteri kaydı, canlı arama/filtre, yeni kayıt çekmecesi, interaktif SVG gelir grafiği ve localStorage kalıcılığı eksiksiz çalışsın.",
    },
    {
      id: "frameless-boutique-booking",
      kind: "app",
      title: "Butik Randevu & Hizmet",
      eyebrow: "Sıcak Minimal Rezervasyon",
      fontPair: "Fraunces + Inter",
      palette: ["#faf8f5", "#1c1917", "#b45309"],
      desc: "Kart yığını olmayan zarif randevu akışı, uzman/saat seçimi ve anında rezervasyon yönetimi.",
      skills: [],
      prompt: "Bir butik klinik, tasarım stüdyosu veya özel danışmanlık için çerçevesiz modern randevu ve müşteri yönetim uygulaması üret. Ağır gölge ve kutular olmadan sıcak taş tonlarında (60-30-10) temiz tonal yüzeyler kur. Başlıklarda Fraunces, arayüzde Inter ve saat/fiyatlarda tabular-nums kullan. Hizmet seçimi, uzman şeridi, gün/saat slot seçici, tek tıkla randevu oluşturma, durum güncelleme ve filtreleme localStorage ile kalıcı çalışsın.",
    },
    {
      id: "frameless-kinetic-3d",
      kind: "site",
      title: "Kinetik 3B & Ürün Deneyimi",
      eyebrow: "Yüksek Kontrastlı Lansman",
      fontPair: "Space Grotesk + Inter",
      palette: ["#07090e", "#101622", "#38bdf8"],
      desc: "Koyu cam yüzeyler, akışkan hero sahnesi, canlı yapılandırıcı ve teknik özellik şeridi.",
      skills: [],
      prompt: "Yeni nesil bir akıllı ürün/donanım veya dijital araç için koyu modda çerçevesiz yüksek kontrastlı ürün lansmanı ve canlı yapılandırıcı sayfası tasarla. Space Grotesk vitrin tipografisi, Inter gövde metni ve tabular-nums teknik metrikler kullan. Kutulu gridler yerine tam genişlik bantlar, kaydırmayla tepki veren hero sahnesi, etkileşimli renk/kapasite/paket seçicisi (anlık fiyat ve özet hesaplamalı), karşılaştırma tablosu ve ön sipariş modalı eksiksiz çalışsın.",
    },
  ]);

  const READY_PROMPT_COMMANDS = Object.freeze([
    { id: "planla", label: "Plan çıkar", icon: "compass", mode: "plan", prompt: "İsteğim için sade, adım adım uygulanabilir bir plan çıkar ve onayımdan sonra başla." },
    { id: "uygula", label: "Sayfa & Uygulama kur", icon: "sparkles", mode: "build", prompt: "Anlattığım uygulamayı adım adım kur, kendi içinde test et ve sonuç notunu paylaş." },
    { id: "tasarim", label: "Tema & Görünüm", icon: "palette", mode: "build", prompt: "Tasarım temasını, renk dengesini ve yumuşak hareket efektlerini modernleştir." },
    { id: "test", label: "Test et & Düzelt", icon: "shield", mode: "verify", prompt: "Tüm düğmeleri, akışları ve mobil uyumu test et; bulunan hataları sessizce düzelt." },
    { id: "ozet", label: "Özet & Grafik ekle", icon: "chart", mode: "build", prompt: "Üste anlaşılır özet rakamlar ve okunaklı bir grafik alanı ekle." },
    { id: "yayin", label: "Yayına hazırla", icon: "globe", mode: "verify", prompt: "Sürüm notunu hazırla, son kontrolleri doğrula ve yayın önizlemesini aç." },
  ]);

  const AUTO_SKILL_RULES = Object.freeze([
    { id: "plan-randevu", label: "Randevu & Takvim", icon: "clock", re: /\brandevu|takvim|rezervasyon|klinik|seans\b/i },
    { id: "plan-on-muhasebe", label: "Finans & Kasa", icon: "wallet", re: /\bfatura|kasa|gelir|gider|cari|tahsilat|bütçe|muhasebe\b/i },
    { id: "plan-crm", label: "Müşteri & Satış", icon: "users", re: /\bcrm|müşteri|satış|teklif|fırsat|takip\b/i },
    { id: "plan-stok", label: "Stok & Sipariş", icon: "package", re: /\bstok|depo|ürün|katalog|sipariş|sepet|vitrin\b/i },
    { id: "tasarim-kinetik-hareket", label: "Tema & Efektler", icon: "palette", re: /\btema|renk|efekt|hareket|animasyon|görünüm|tasarım\b/i },
    { id: "kalite-pstack-poteto", label: "Otomatik Test", icon: "shield", re: /\btest|doğrula|kontrol|hata|düzelt|mobil\b/i },
    { id: "tasarim-awwwards-estetik", label: "Editoryal Vitrin", icon: "sparkles", re: /\bsite|vitrin|landing|kurumsal|portfolyo\b/i },
  ]);

  function readAutoSkillUsage() {
    try {
      const raw = global.localStorage?.getItem("gm:autoSkillUsage");
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch { return {}; }
  }

  function noteAutoSkillUsage(skillIds = []) {
    const ids = Array.isArray(skillIds) ? skillIds : [skillIds];
    const valid = ids.map((s) => String(s || "").trim()).filter(Boolean);
    if (!valid.length) return {};
    const next = { ...readAutoSkillUsage() };
    for (const id of valid) {
      next[id] = Number(next[id] || 0) + 1;
    }
    try { global.localStorage?.setItem("gm:autoSkillUsage", JSON.stringify(next)); } catch {}
    return next;
  }

  function detectAutoSkillsForPrompt(text, limit = 4) {
    const q = String(text || "").trim();
    const usage = readAutoSkillUsage();
    const matched = [];
    for (const rule of AUTO_SKILL_RULES) {
      if (q && rule.re.test(q)) {
        matched.push({ ...rule, reason: "istem", score: 100 + Number(usage[rule.id] || 0) });
      }
    }
    const topFrequent = Object.entries(usage)
      .filter(([id, count]) => Number(count) > 0 && !matched.some((m) => m.id === id))
      .sort((a, b) => Number(b[1]) - Number(a[1]))
      .map(([id, count]) => {
        const meta = AUTO_SKILL_RULES.find((r) => r.id === id);
        return meta ? { ...meta, reason: "sık kullanım", score: Number(count) } : { id, label: id.replace(/^plan-/, ""), icon: "sparkles", reason: "sık kullanım", score: Number(count) };
      });
    return [...matched, ...topFrequent].slice(0, Math.max(1, limit));
  }

  GitmappAntigravityWorkbench.ANTIGRAVITY_PRESETS = ANTIGRAVITY_PRESETS;
  GitmappAntigravityWorkbench.ORCHESTRATOR_MODE_GUIDE = ORCHESTRATOR_MODE_GUIDE;
  GitmappAntigravityWorkbench.FRAMELESS_PREMIUM_STARTERS = FRAMELESS_PREMIUM_STARTERS;
  GitmappAntigravityWorkbench.READY_PROMPT_COMMANDS = READY_PROMPT_COMMANDS;
  GitmappAntigravityWorkbench.AUTO_SKILL_RULES = AUTO_SKILL_RULES;
  GitmappAntigravityWorkbench.readAutoSkillUsage = readAutoSkillUsage;
  GitmappAntigravityWorkbench.noteAutoSkillUsage = noteAutoSkillUsage;
  GitmappAntigravityWorkbench.detectAutoSkillsForPrompt = detectAutoSkillsForPrompt;
  GitmappAntigravityWorkbench.SHELL_ACCENTS = SHELL_ACCENTS;
  GitmappAntigravityWorkbench.getShellAccent = getShellAccent;
  GitmappAntigravityWorkbench.setShellAccent = setShellAccent;
  GitmappAntigravityWorkbench.EXECUTION_POLICIES = EXECUTION_POLICIES;
  GitmappAntigravityWorkbench.formatAntigravityModel = formatAntigravityModel;
  GitmappAntigravityWorkbench.detectClientPromptHint = detectClientPromptHint;
  GitmappAntigravityWorkbench.parseActiveMention = parseActiveMention;
  GitmappAntigravityWorkbench.buildMentionOptions = buildMentionOptions;
  GitmappAntigravityWorkbench.applyMentionSelection = applyMentionSelection;

  global.GitmappAntigravityWorkbench = GitmappAntigravityWorkbench;
})(typeof window !== "undefined" ? window : globalThis);
