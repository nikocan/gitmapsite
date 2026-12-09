// Gitmapp v6.89.0 — Antigravity Çalışma Tezgâhı: Model Profilleri, @ Bağlam Etiketleme Menüsü,
// İstemden Canlı Sektör/UI-UX/Oyun Algılayıcı, Yürütme & Denetmen Kipi (Onaylı / Otomatik / Turbo),
// 3'lü Denetmen Karnesi (Supervisor Scorecard) ve Antigravity Sol Proje-Konuşma Ağacı.
// Dış bağımlılık yok; React + htm ile tarayıcıda ve Node VM kabul testlerinde çalışır.
(function (global) {
  "use strict";

  const ANTIGRAVITY_PRESETS = Object.freeze([
    {
      id: "antigravity/gemini-4-carbon",
      name: "Gemini 4 Carbon",
      shortName: "Gemini 4 Carbon",
      badge: "Antigravity",
      family: "gemini",
      tier: "guclu",
      defaultEffort: "high",
      efforts: ["default", "low", "medium", "high", "xhigh", "max"],
      specialty: "Derin mimari planlama, 100 sektör iş mantığı, üst düzey Web UI/UX ve 60fps oyun motoru"
    },
    {
      id: "antigravity/gemini-4-pro",
      name: "Gemini 4 Pro",
      shortName: "Gemini 4 Pro",
      badge: "Antigravity",
      family: "gemini",
      tier: "dengeli",
      defaultEffort: "medium",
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
      efforts: ["default", "low", "medium", "high"],
      specialty: "Hızlı UI/UX iterasyonu, düşük gecikmeli önizleme düzenleme ve anlık bileşen prototipleme"
    },
    {
      id: "antigravity/claude-code-sonnet",
      name: "Claude Code Sonnet",
      shortName: "Claude Code",
      badge: "Claude Code",
      family: "claude",
      tier: "dengeli",
      defaultEffort: "high",
      efforts: ["default", "low", "medium", "high"],
      specialty: "Claude Code esnekliğinde cerrahi kod yaması, temiz durum mimarisi ve sıfır regresyon"
    }
  ]);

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
    if (/gemini-4-carbon/i.test(raw)) return "Gemini 4 Carbon";
    if (/gemini-4-pro/i.test(raw)) return "Gemini 4 Pro";
    if (/gemini-4-flash/i.test(raw)) return "Gemini 4 Flash";
    if (/claude-code-sonnet/i.test(raw)) return "Claude Code Sonnet";
    return "";
  }

  const CLIENT_DOMAIN_RULES = [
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
    { kind: "app", label: "Hukuk, Kamu & Evrak Akışı", terms: ["hukuk", "avukat", "dava", "icra", "belediye", "ebys", "beyaz masa"] }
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
    { id: "ctx-denetmen", tag: "@denetmen", group: "Denetmen & Bağlam", icon: "shield", label: "@denetmen", desc: "3'lü Denetmen (Mimari + Kod + UI/UX) sıkı uçtan uca kalite kontrolü" },
    { id: "ctx-onizleme", tag: "@önizleme", group: "Denetmen & Bağlam", icon: "eye", label: "@önizleme", desc: "Açık projenin mevcut ekran ve bölüm yapısını referans al" },
    { id: "ctx-hafiza", tag: "@hafıza", group: "Denetmen & Bağlam", icon: "book", label: "@hafıza", desc: "Proje hafızası (CLAUDE.md) kurallarını bağlama uygula", action: "memory" },
    { id: "ctx-uygulama", tag: "@uygulama", group: "Hedef Tür", icon: "apps", label: "@uygulama", desc: "Çok ekranlı, veri kalıcılıklı çalışan uygulama mimarisi", setKind: "app" },
    { id: "ctx-web", tag: "@web", group: "Hedef Tür", icon: "globe", label: "@web", desc: "SEO ve tipografi odaklı modern duyarlı web sitesi mimarisi", setKind: "site" },
    { id: "ctx-oyun", tag: "@oyun", group: "Hedef Tür", icon: "play", label: "@oyun", desc: "60fps Canvas, WebAudio ses ve dokunmatik kontrollü oyun motoru", setKind: "game" },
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

  function GitmappAntigravityWorkbench({ React, html, Icon }) {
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

    function SupervisorScorecard({ report, onFix }) {
      const [open, setOpen] = useState(false);
      if (!report || typeof report !== "object" || !Array.isArray(report.supervisors)) return null;

      const warnItems = report.supervisors.flatMap((s) =>
        (s.checks || []).filter((c) => c.status !== "passed").map((c) => `${s.name}: ${c.label} (${c.detail})`)
      );
      const bp = report.blueprint;
      const domainBadge = bp?.gameBlueprint?.name || bp?.sector?.name || bp?.uxArchetype?.name || "";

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

    function AntigravitySidebarQuickNav({ activeView, runningCount = 0, onAutomations, onCustomizations, onRemoteControl }) {
      return html`<div class="ag-side-quick" role="group" aria-label="Antigravity hızlı yüzeyler">
        <button
          type="button"
          class=${"nav ag-sq-btn" + (activeView === "otomasyon" ? " on" : "")}
          aria-current=${activeView === "otomasyon" ? "page" : undefined}
          onClick=${onAutomations}
        >
          <${Icon} n="clock" s=${16}/>
          <span>Otomasyonlar</span>
        </button>
        <button
          type="button"
          class=${"nav ag-sq-btn" + (activeView === "beceriler" ? " on" : "")}
          onClick=${onCustomizations}
        >
          <${Icon} n="sliders" s=${16}/>
          <span>Özelleştirmeler</span>
        </button>
        <button
          type="button"
          class="nav ag-sq-btn"
          onClick=${onRemoteControl}
        >
          <${Icon} n="rocket" s=${16}/>
          <span>Denetmen & Görevler</span>
          ${runningCount > 0 && html`<b class="ag-sq-badge">${runningCount}</b>`}
        </button>
      </div>`;
    }

    return {
      ExecutionPolicyPill,
      AntigravityMentionMenu,
      PromptBlueprintBar,
      SupervisorScorecard,
      AntigravitySidebarQuickNav
    };
  }

  GitmappAntigravityWorkbench.ANTIGRAVITY_PRESETS = ANTIGRAVITY_PRESETS;
  GitmappAntigravityWorkbench.EXECUTION_POLICIES = EXECUTION_POLICIES;
  GitmappAntigravityWorkbench.formatAntigravityModel = formatAntigravityModel;
  GitmappAntigravityWorkbench.detectClientPromptHint = detectClientPromptHint;
  GitmappAntigravityWorkbench.parseActiveMention = parseActiveMention;
  GitmappAntigravityWorkbench.buildMentionOptions = buildMentionOptions;
  GitmappAntigravityWorkbench.applyMentionSelection = applyMentionSelection;

  global.GitmappAntigravityWorkbench = GitmappAntigravityWorkbench;
})(typeof window !== "undefined" ? window : globalThis);
