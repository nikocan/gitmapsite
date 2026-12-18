// Gitmapp v9.21.0 — Gitmapp Sahne (Geliştirici · Asistan Oluşturucu · Eğlenceli Gitmapp)
// & Dinamik Kabuk Arka Planları (Sade · Canlı · Enerjik · Mühendis Izgara · Eğlenceli)
(function (global) {
  "use strict";

  const SAHNE_KEY = "gm:sahne";
  const BG_KEY = "gm:shellBg";

  const SAHNE_MODES = Object.freeze([
    {
      id: "developer",
      name: "Geliştirici",
      shortLabel: "Geliştirici",
      badge: "Antigravity Kod & Plan",
      icon: "code",
      defaultAccent: "sapphire",
      suggestedBg: "canli",
      homeTitle: "Birlikte kodlayalım, inşa edelim",
      homeSubtitle: "Antigravity Plan → Kod → 3'lü Denetmen → Yayın akışıyla web app, API ve tam yığın ürünler geliştir.",
      placeholder: "Web uygulaması, API, veritabanı şeması veya özellik tarif et...",
      kindHint: "web",
      workflow: [
        { step: "1", title: "Planla", desc: "Mimari & dosya planı" },
        { step: "2", title: "Kodla", desc: "Paralel temiz üretim" },
        { step: "3", title: "3'lü Denetmen", desc: "Otomatik kalite & güvenlik" },
        { step: "4", title: "Yayınla", desc: "Canlı URL & Store" }
      ],
      starters: [
        { label: "SaaS Panel + API", icon: "code", prompt: "Kullanıcı rolleri, gerçek zamanlı grafikler ve REST API içeren modern bir SaaS yönetim paneli geliştir." },
        { label: "Ödemeli Mağaza", icon: "card", prompt: "Sepet, Stripe/Havale ödeme akışı, sipariş takibi ve mobil uyumlu vitrini olan modern bir dijital mağaza oluştur." },
        { label: "Veritabanı & Auth", icon: "lock", prompt: "SQLite tabloları, oturum güvenliği, rate-limit ve yönetici denetim kayıtları olan tam yığın backend kur." },
        { label: "Hız & UI Denetimi", icon: "shield", prompt: "Mevcut sayfanın erişilebilirlik, mobil taşma, Core Web Vitals ve güvenlik açıklarını denetleyip düzelt." }
      ]
    },
    {
      id: "assistant",
      name: "Asistan Oluşturucu",
      shortLabel: "Asistan",
      badge: "Hazır Ajan Stüdyosu",
      icon: "bot",
      defaultAccent: "emerald",
      suggestedBg: "canli",
      homeTitle: "Hazır asistanını dakikalar içinde kur",
      homeSubtitle: "Hedefi seç, beceri ve hafızayı bağla, 5/5 öz-testle doğrula ve QR kod ile doğrudan telefonuna al.",
      placeholder: "Kurmak istediğin yapay zekâ asistanının rolünü, hedefini ve kanallarını yaz...",
      kindHint: "assistant",
      workflow: [
        { step: "1", title: "Hedef Seç", desc: "Rol, üslup & yetki sınırı" },
        { step: "2", title: "Modül & Hafıza", desc: "Beceri, doküman & kurallar" },
        { step: "3", title: "5/5 Öz-Test", desc: "Senaryo & güvenlik doğrulama" },
        { step: "4", title: "Telefon & QR", desc: "Canlı PWA & ekip paylaşımı" }
      ],
      starters: [
        { label: "Müşteri & Randevu Asistanı", icon: "phone", prompt: "7/24 randevu alan, sık soruları yanıtlayan ve özet çıkaran Türkçe müşteri destek asistanı kur.", goal: "7/24 randevu alan, SSS yanıtlayan ve yöneticiye günlük özet çıkaran müşteri destek asistanı" },
        { label: "E-Ticaret Sipariş Asistanı", icon: "bot", prompt: "Ürün öneren, kargo durumu sorgulayan ve iade adımlarını yöneten mağaza içi satış asistanı oluştur.", goal: "Ürün öneren, sipariş durumu paylaşan ve iade sürecini yönlendiren e-ticaret asistanı" },
        { label: "B2B Teklif & CRM Ajanı", icon: "layers", prompt: "Müşteri talebini toplayıp fiyat teklifi taslağı hazırlayan ve takip hatırlatması kuran B2B asistan geliştir.", goal: "Müşteri talebinden kalem bazlı teklif taslağı üreten ve takip planlayan B2B satış asistanı" },
        { label: "Kişisel Hafıza & Özet", icon: "sparkles", prompt: "Notlarımı sınıflandıran, toplantı aksiyonlarını çıkaran ve günlük brifing veren kişisel asistan kur.", goal: "Notları sınıflandıran, görev çıkaran ve sabah brifingi hazırlayan kişisel hafıza asistanı" }
      ]
    },
    {
      id: "playful",
      name: "Eğlenceli Gitmapp",
      shortLabel: "Eğlenceli",
      badge: "Oyun & Yaratıcı Sahne",
      icon: "sparkles",
      defaultAccent: "amber",
      suggestedBg: "eglenceli",
      homeTitle: "Oyunlar, interaktif dünyalar ve sürprizler yarat",
      homeSubtitle: "Dokunmatik dostu Canvas oyunları, 3D keşif sahneleri ve eğlenceli deneyimleri anında oynanabilir kur.",
      placeholder: "Bir oyun fikri, karakter dünyası, bulmaca veya eğlenceli bir deneyim anlat...",
      kindHint: "game",
      workflow: [
        { step: "1", title: "Fikir Kıvılcımı", desc: "Tür & çekirdek eğlence" },
        { step: "2", title: "Hızlı Sahne", desc: "Fizik, efekt & ses sentezi" },
        { step: "3", title: "Canlı Oyna", desc: "Masaüstü & dokunmatik test" },
        { step: "4", title: "Paylaş", desc: "Arkadaş linki & Store" }
      ],
      starters: [
        { label: "Neon Uzay Nişancısı", icon: "rocket", prompt: "Dokunmatik ve klavye kontrollü, kombo çarpanlı, boss savaşlı hızlı bir arcade uzay oyunu yap." },
        { label: "Kelime & Zeka Düellosu", icon: "zap", prompt: "Günlük kelime bulmacası, seri puanı, ipucu mekaniği ve akıcı animasyonları olan Türkçe zeka oyunu yap." },
        { label: "Fizik & Denge Parkuru", icon: "sparkles", prompt: "Parçacık efektleri, seviye editörü ve yıldız toplama sistemi olan eğlenceli 2D fizik bulmaca oyunu geliştir." },
        { label: "İnteraktif Hikâye Sahnesi", icon: "palette", prompt: "Seçimlerin hikâyeyi değiştirdiği, karakter envanteri ve görsel efektleri olan etkileşimli macera oyunu yap." }
      ]
    }
  ]);

  const SHELL_BACKGROUNDS = Object.freeze([
    { id: "sade", label: "Sade", desc: "Dikkati dağılmayan saf stüdyo yüzeyi", icon: "monitor" },
    { id: "canli", label: "Canlı", desc: "Sahne ile uyumlu dengeli derinlik", icon: "sun" },
    { id: "enerjik", label: "Enerjik", desc: "Plan / Kod / Üretim kipine göre renk rezonansı", icon: "zap" },
    { id: "izgara", label: "Izgara", desc: "Hassas mühendis nokta ızgarası", icon: "sliders" },
    { id: "eglenceli", label: "Eğlenceli", desc: "Yaratıcı ve oyunsu üç tonlu sahne ışığı", icon: "sparkles" }
  ]);

  const SAHNE_IDS = new Set(SAHNE_MODES.map((m) => m.id));
  const BG_IDS = new Set(SHELL_BACKGROUNDS.map((b) => b.id));

  function normalizeSahne(v) {
    return SAHNE_IDS.has(v) ? v : "developer";
  }

  function normalizeShellBg(v) {
    return BG_IDS.has(v) ? v : "canli";
  }

  function readStorage(key) {
    try {
      const raw = global.localStorage?.getItem(key);
      if (!raw) return "";
      try { return JSON.parse(raw); } catch { return raw; }
    } catch {
      return "";
    }
  }

  function writeStorage(key, value) {
    try {
      global.localStorage?.setItem(key, JSON.stringify(value));
    } catch {}
  }

  function getSahne() {
    const domVal = global.document?.documentElement?.getAttribute("data-gitmapp-sahne");
    if (SAHNE_IDS.has(domVal)) return domVal;
    return normalizeSahne(readStorage(SAHNE_KEY));
  }

  function getShellBg() {
    const domVal = global.document?.documentElement?.getAttribute("data-shell-bg");
    if (BG_IDS.has(domVal)) return domVal;
    return normalizeShellBg(readStorage(BG_KEY));
  }

  function getSahneMeta(id = getSahne()) {
    return SAHNE_MODES.find((m) => m.id === id) || SAHNE_MODES[0];
  }

  function applyDomSahne(sahne, bg) {
    const el = global.document?.documentElement;
    if (!el) return;
    el.setAttribute("data-gitmapp-sahne", sahne);
    el.setAttribute("data-shell-bg", bg);
    const workShell = global.document?.querySelector?.(".app.work-shell");
    if (workShell) {
      workShell.setAttribute("data-gitmapp-sahne", sahne);
      workShell.setAttribute("data-shell-bg", bg);
    }
  }

  function setSahne(id, { sync = true, adoptAccent = false } = {}) {
    const next = normalizeSahne(id);
    const meta = getSahneMeta(next);
    writeStorage(SAHNE_KEY, next);
    const bg = getShellBg();
    applyDomSahne(next, bg);

    if (adoptAccent && global.GitmappAntigravityWorkbench?.setShellAccent) {
      const nextAccent = global.GitmappAntigravityWorkbench.setShellAccent(meta.defaultAccent);
      global.dispatchEvent?.(new CustomEvent("gm:shell-accent", { detail: nextAccent }));
      if (sync && typeof global.gsSet === "function") {
        global.gsSet({ sahne: next, shellAccent: nextAccent });
      }
    } else if (sync && typeof global.gsSet === "function") {
      global.gsSet({ sahne: next });
    }

    global.dispatchEvent?.(new CustomEvent("gm:sahne-change", { detail: { sahne: next, meta } }));
    return next;
  }

  function setShellBg(id, { sync = true } = {}) {
    const next = normalizeShellBg(id);
    writeStorage(BG_KEY, next);
    applyDomSahne(getSahne(), next);
    if (sync && typeof global.gsSet === "function") {
      global.gsSet({ shellBg: next });
    }
    global.dispatchEvent?.(new CustomEvent("gm:shell-bg-change", { detail: { shellBg: next } }));
    return next;
  }

  function cycleSahne() {
    const cur = getSahne();
    const idx = SAHNE_MODES.findIndex((m) => m.id === cur);
    const next = SAHNE_MODES[(idx + 1) % SAHNE_MODES.length];
    return setSahne(next.id, { sync: true, adoptAccent: true });
  }

  function subscribe(fn) {
    if (typeof fn !== "function") return () => {};
    const onChange = () => fn({ sahne: getSahne(), shellBg: getShellBg(), meta: getSahneMeta() });
    global.addEventListener?.("gm:sahne-change", onChange);
    global.addEventListener?.("gm:shell-bg-change", onChange);
    global.addEventListener?.("gm:settings", onChange);
    return () => {
      global.removeEventListener?.("gm:sahne-change", onChange);
      global.removeEventListener?.("gm:shell-bg-change", onChange);
      global.removeEventListener?.("gm:settings", onChange);
    };
  }

  // İlk yüklemede DOM özniteliklerini hizala
  applyDomSahne(getSahne(), getShellBg());

  // Sunucudan gelen kullanıcı tercihleriyle eşitlenince görünümü güncelle
  global.addEventListener?.("gm:settings", () => {
    try {
      const gs = global.__gmSettings || global.GS;
      if (!gs) return;
      if (gs.sahne && SAHNE_IDS.has(gs.sahne) && gs.sahne !== getSahne()) {
        writeStorage(SAHNE_KEY, gs.sahne);
      }
      if (gs.shellBg && BG_IDS.has(gs.shellBg) && gs.shellBg !== getShellBg()) {
        writeStorage(BG_KEY, gs.shellBg);
      }
      if (gs.shellAccent && global.GitmappAntigravityWorkbench?.setShellAccent) {
        global.GitmappAntigravityWorkbench.setShellAccent(gs.shellAccent);
      }
      applyDomSahne(normalizeSahne(gs.sahne || getSahne()), normalizeShellBg(gs.shellBg || getShellBg()));
    } catch {}
  });

  function useSahneState() {
    const React = global.React;
    const [state, setState] = React.useState(() => ({
      sahne: getSahne(),
      shellBg: getShellBg(),
      meta: getSahneMeta()
    }));
    React.useEffect(() => subscribe(setState), []);
    return state;
  }

  function createUI({ React, html, Icon, ShellAccentPicker }) {
    const { useState, useEffect, useRef } = React;
    const AccentPicker = ShellAccentPicker || global.GitmappWorkbenchUI?.ShellAccentPicker;

    function CompactAppearancePanel({
      appearance = "dark",
      onSetAppearance,
      compact = false,
      showSahne = true,
      showBg = true,
      onApplied
    }) {
      const { sahne, shellBg } = useSahneState();
      const applyAppearance = (mode) => {
        if (onSetAppearance) onSetAppearance(mode);
        else global.GitmappAppearance?.setPreference?.(mode);
        onApplied?.("appearance:" + mode);
      };
      return html`<div class=${"gm-compact-ap" + (compact ? " is-compact" : "")} role="group" aria-label="Görünüm, Sahne ve Renk Tercihi">
        <div class="gm-ap-sec">
          <div class="gm-ap-head">
            <span class="gm-ap-title">Görünüm</span>
            <span class="gm-ap-sub">${appearance === "system" ? "Sistem" : appearance === "light" ? "Açık" : "Koyu"}</span>
          </div>
          <div class="gm-ap-modes" role="group" aria-label="Koyu ve açık tema">
            ${[["system", "monitor", "Sistem"], ["light", "sun", "Açık"], ["dark", "moon", "Koyu"]].map(([mode, icon, label]) => html`
              <button
                key=${mode}
                type="button"
                class=${"gm-ap-pill" + (appearance === mode ? " is-on" : "")}
                aria-pressed=${appearance === mode}
                title=${label + " görünüm"}
                onClick=${() => applyAppearance(mode)}
              >
                <${Icon} n=${icon} s=${13}/>
                <span>${label}</span>
              </button>
            `)}
          </div>
        </div>

        ${showSahne && html`<div class="gm-ap-sec">
          <div class="gm-ap-head">
            <span class="gm-ap-title">Gitmapp Sahne</span>
            <span class="gm-ap-sub">${getSahneMeta(sahne).shortLabel}</span>
          </div>
          <div class="gm-ap-sahne-row" role="group" aria-label="Gitmapp Sahne seçimi">
            ${SAHNE_MODES.map((m) => html`
              <button
                key=${m.id}
                type="button"
                class=${"gm-ap-pill" + (sahne === m.id ? " is-on" : "")}
                aria-pressed=${sahne === m.id}
                title=${m.name + " — " + m.badge}
                onClick=${() => {
                  setSahne(m.id, { sync: true, adoptAccent: true });
                  if (m.id === "playful" && getShellBg() === "canli") setShellBg("eglenceli");
                  else if (m.id !== "playful" && getShellBg() === "eglenceli") setShellBg("canli");
                  onApplied?.("sahne:" + m.id);
                }}
              >
                <${Icon} n=${m.icon} s=${13}/>
                <span>${m.shortLabel}</span>
              </button>
            `)}
          </div>
        </div>`}

        ${AccentPicker ? html`<div class="gm-ap-sec gm-ap-accent-wrap"><${AccentPicker} compact=${false}/></div>` : null}

        ${showBg && html`<div class="gm-ap-sec">
          <div class="gm-ap-head">
            <span class="gm-ap-title">Arka Plan</span>
            <span class="gm-ap-sub">${(SHELL_BACKGROUNDS.find((b) => b.id === shellBg) || SHELL_BACKGROUNDS[1]).label}</span>
          </div>
          <div class="gm-ap-bg-row" role="group" aria-label="Çalışma arka planı">
            ${SHELL_BACKGROUNDS.map((b) => html`
              <button
                key=${b.id}
                type="button"
                class=${"gm-ap-bg-chip" + (shellBg === b.id ? " is-on" : "")}
                aria-pressed=${shellBg === b.id}
                title=${b.label + " — " + b.desc}
                onClick=${() => { setShellBg(b.id); onApplied?.("bg:" + b.id); }}
              >
                <${Icon} n=${b.icon} s=${12}/>
                <span>${b.label}</span>
              </button>
            `)}
          </div>
        </div>`}
      </div>`;
    }

    function SahneHeaderSwitcher({ appearance = "dark", onSetAppearance, openSettings }) {
      const { sahne, shellBg, meta } = useSahneState();
      const [open, setOpen] = useState(false);
      const wrapRef = useRef(null);
      const btnRef = useRef(null);

      useEffect(() => {
        if (!open) return;
        const onKey = (e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            setOpen(false);
            btnRef.current?.focus?.();
          }
        };
        const onPointer = (e) => {
          if (wrapRef.current && !wrapRef.current.contains(e.target)) {
            setOpen(false);
          }
        };
        global.addEventListener?.("keydown", onKey);
        global.document?.addEventListener?.("pointerdown", onPointer);
        return () => {
          global.removeEventListener?.("keydown", onKey);
          global.document?.removeEventListener?.("pointerdown", onPointer);
        };
      }, [open]);

      return html`<div class="gm-sahne-switcher" ref=${wrapRef}>
        <button
          ref=${btnRef}
          type="button"
          class=${"gm-sahne-trigger" + (open ? " is-open" : "")}
          aria-expanded=${open}
          aria-haspopup="dialog"
          aria-label=${"Gitmapp Sahne değiştir: " + meta.name}
          title=${"Gitmapp Sahne: " + meta.name + " (" + shellBg + ") · Alt+Shift+T"}
          onClick=${() => setOpen((v) => !v)}
        >
          <span class="gm-sahne-dot" aria-hidden="true"></span>
          <${Icon} n=${meta.icon} s=${14}/>
          <span class="gm-sahne-trigger-lbl">${meta.shortLabel}</span>
          <${Icon} n="chevDown" s=${12}/>
        </button>

        ${open && html`<div class="gm-sahne-popover" role="dialog" aria-modal="false" aria-label="Gitmapp Sahne ve Arka Plan Seçici">
          <div class="gm-sp-top">
            <div>
              <strong>Gitmapp Sahne</strong>
              <small>Çalışma düzeni, renk ve Antigravity akışı</small>
            </div>
            <button type="button" class="gm-sp-close" aria-label="Kapat" title="Kapat" onClick=${() => { setOpen(false); btnRef.current?.focus?.(); }}>
              <${Icon} n="x" s=${14}/>
            </button>
          </div>

          <div class="gm-sp-modes">
            ${SAHNE_MODES.map((m) => html`
              <button
                key=${m.id}
                type="button"
                class=${"gm-sp-mode-btn" + (sahne === m.id ? " is-on" : "")}
                aria-pressed=${sahne === m.id}
                onClick=${() => {
                  setSahne(m.id, { sync: true, adoptAccent: true });
                  if (m.id === "playful" && getShellBg() === "canli") setShellBg("eglenceli");
                  else if (m.id !== "playful" && getShellBg() === "eglenceli") setShellBg("canli");
                }}
              >
                <span class="gm-sp-mode-ico"><${Icon} n=${m.icon} s=${15}/></span>
                <span class="gm-sp-mode-txt">
                  <b>${m.name}</b>
                  <small>${m.badge}</small>
                </span>
                ${sahne === m.id && html`<${Icon} n="checkCircle" s=${14}/>`}
              </button>
            `)}
          </div>

          <div class="gm-sp-section">
            <span class="gm-sp-lbl">Arka Plan Modu</span>
            <div class="gm-ap-bg-row">
              ${SHELL_BACKGROUNDS.map((b) => html`
                <button
                  key=${b.id}
                  type="button"
                  class=${"gm-ap-bg-chip" + (shellBg === b.id ? " is-on" : "")}
                  aria-pressed=${shellBg === b.id}
                  title=${b.desc}
                  onClick=${() => setShellBg(b.id)}
                >
                  <${Icon} n=${b.icon} s=${12}/>
                  <span>${b.label}</span>
                </button>
              `)}
            </div>
          </div>

          <div class="gm-sp-section">
            <div class="gm-ap-modes" role="group" aria-label="Görünüm modu">
              ${[["system", "monitor", "Sistem"], ["light", "sun", "Açık"], ["dark", "moon", "Koyu"]].map(([mode, icon, label]) => html`
                <button
                  key=${mode}
                  type="button"
                  class=${"gm-ap-pill" + (appearance === mode ? " is-on" : "")}
                  aria-pressed=${appearance === mode}
                  onClick=${() => onSetAppearance ? onSetAppearance(mode) : global.GitmappAppearance?.setPreference?.(mode)}
                >
                  <${Icon} n=${icon} s=${13}/>
                  <span>${label}</span>
                </button>
              `)}
            </div>
          </div>

          ${AccentPicker ? html`<div class="gm-sp-section"><${AccentPicker} compact=${false}/></div>` : null}

          ${openSettings && html`<button type="button" class="gm-sp-settings-link" onClick=${() => { setOpen(false); openSettings("gorunum"); }}>
            <${Icon} n="sliders" s=${13}/>
            <span>Detaylı Görünüm & Sahne Ayarları</span>
          </button>`}
        </div>`}
      </div>`;
    }

    function HomeSahneBar({ onPickStarter, onOpenAssistantCreator, onOpenPro }) {
      const { sahne, shellBg, meta } = useSahneState();
      return html`<section class="gm-home-sahne-bar" aria-label="Gitmapp Sahne modu ve hızlı başlangıçlar">
        <div class="gm-hs-top">
          <div class="gm-hs-tabs" role="tablist" aria-label="Çalışma sahnesi">
            ${SAHNE_MODES.map((m) => html`
              <button
                key=${m.id}
                type="button"
                role="tab"
                aria-selected=${sahne === m.id}
                title=${`${m.name} sahnesine geç`}
                class=${"gm-hs-tab" + (sahne === m.id ? " is-on" : "")}
                onClick=${() => {
                  setSahne(m.id, { sync: true, adoptAccent: true });
                  if (m.id === "playful" && getShellBg() === "canli") setShellBg("eglenceli");
                  else if (m.id !== "playful" && getShellBg() === "eglenceli") setShellBg("canli");
                }}
              >
                <${Icon} n=${m.icon} s=${14}/>
                <span>${m.name}</span>
              </button>
            `)}
          </div>
          <div class="gm-hs-meta">
            <button
              type="button"
              class="gm-hs-bg-cycle"
              title="Arka plan stilini değiştir"
              onClick=${() => {
                const idx = SHELL_BACKGROUNDS.findIndex((b) => b.id === shellBg);
                setShellBg(SHELL_BACKGROUNDS[(idx + 1) % SHELL_BACKGROUNDS.length].id);
              }}
            >
              <${Icon} n="palette" s=${12}/>
              <span>${(SHELL_BACKGROUNDS.find((b) => b.id === shellBg) || SHELL_BACKGROUNDS[1]).label}</span>
            </button>
            ${onOpenPro && html`<button type="button" class="gm-hs-pro-chip" onClick=${onOpenPro} title="Gitmapp Pro $199 lisans ve Store sürümü">
              <${Icon} n="gem" s=${12}/>
              <span>Pro $199</span>
            </button>`}
          </div>
        </div>

        <div class="gm-hs-workflow" aria-label="Antigravity çalışma akışı">
          ${meta.workflow.map((w) => html`
            <div key=${w.step} class="gm-hs-step" title=${w.desc}>
              <span class="gm-hs-num" title=${`${w.title}: ${w.desc}`}>${w.step}</span>
              <span class="gm-hs-step-txt"><b>${w.title}</b><small>${w.desc}</small></span>
            </div>
          `)}
        </div>

        <div class="gm-hs-starters">
          ${meta.starters.map((s) => html`
            <button
              key=${s.label}
              type="button"
              class="gm-hs-starter"
              onClick=${() => {
                if (sahne === "assistant" && onOpenAssistantCreator && s.goal) {
                  onOpenAssistantCreator({ goal: s.goal, name: s.label });
                } else {
                  onPickStarter?.(s, meta);
                }
              }}
            >
              <${Icon} n=${s.icon} s=${13}/>
              <span>${s.label}</span>
            </button>
          `)}
          ${sahne === "assistant" && onOpenAssistantCreator && html`
            <button
              type="button"
              class="gm-hs-starter is-primary"
              onClick=${() => onOpenAssistantCreator({ goal: "" })}
            >
              <${Icon} n="wand" s=${13}/>
              <span>Sihirbazla Asistan Kur</span>
            </button>
          `}
        </div>
      </section>`;
    }

    function SahneSettingsSection({ appearance = "dark", onSetAppearance, openPro }) {
      const { sahne, shellBg } = useSahneState();
      return html`<div class="gm-sahne-settings">
        <div class="gm-ss-header">
          <div>
            <h3>Gitmapp Sahne</h3>
            <p>Geliştirici, Hazır Asistan Oluşturucu ve Eğlenceli Gitmapp arasında anında geçiş yap; sayfa düzeni, akış ve renkler buna göre uyum sağlasın.</p>
          </div>
          ${openPro && html`<button type="button" class="btn g s" onClick=${openPro}>
            <${Icon} n="gem" s=${14}/> Gitmapp Pro · $199
          </button>`}
        </div>

        <div class="gm-ss-cards" role="radiogroup" aria-label="Gitmapp Sahne teması">
          ${SAHNE_MODES.map((m) => html`
            <button
              key=${m.id}
              type="button"
              role="radio"
              aria-checked=${sahne === m.id}
              class=${"gm-ss-card" + (sahne === m.id ? " is-on" : "")}
              data-preview-sahne=${m.id}
              onClick=${() => {
                setSahne(m.id, { sync: true, adoptAccent: true });
                if (m.id === "playful" && getShellBg() === "canli") setShellBg("eglenceli");
                else if (m.id !== "playful" && getShellBg() === "eglenceli") setShellBg("canli");
              }}
            >
              <div class="gm-ss-card-top">
                <span class="gm-ss-ico"><${Icon} n=${m.icon} s=${16}/></span>
                <span class="gm-ss-badge">${m.badge}</span>
                ${sahne === m.id && html`<span class="gm-ss-active"><${Icon} n="checkCircle" s=${15}/> Aktif</span>`}
              </div>
              <strong>${m.name}</strong>
              <p>${m.homeSubtitle}</p>
              <div class="gm-ss-flow-mini">
                ${m.workflow.map((w) => html`<span key=${w.step}>${w.title}</span>`)}
              </div>
            </button>
          `)}
        </div>

        <div class="gm-ss-block">
          <div class="gm-ss-block-head">
            <strong>Koyu / Açık Görünüm</strong>
            <small>Cihazın sistem temasını izle veya sabit seç</small>
          </div>
          <div class="gm-ap-modes gm-ss-modes">
            ${[["system", "monitor", "Sistem"], ["light", "sun", "Açık"], ["dark", "moon", "Koyu"]].map(([mode, icon, label]) => html`
              <button
                key=${mode}
                type="button"
                class=${"gm-ap-pill" + (appearance === mode ? " is-on" : "")}
                aria-pressed=${appearance === mode}
                onClick=${() => onSetAppearance ? onSetAppearance(mode) : global.GitmappAppearance?.setPreference?.(mode)}
              >
                <${Icon} n=${icon} s=${14}/>
                <span>${label}</span>
              </button>
            `)}
          </div>
        </div>

        ${AccentPicker ? html`<div class="gm-ss-block">
          <div class="gm-ss-block-head">
            <strong>Kabuk Vurgu Rengi</strong>
            <small>Önizleme iframe içerikleri kendi rengini korur; yalnız kabuk kontrolleri renklendirilir</small>
          </div>
          <${AccentPicker} compact=${false} showLabels=${true}/>
        </div>` : null}

        <div class="gm-ss-block">
          <div class="gm-ss-block-head">
            <strong>Arka Plan ve Çalışma Modu Rezonansı</strong>
            <small>Enerjik seçildiğinde kabuk ışığı aktif sohbet kipine (Plan / Kod / Üretim) canlı tepki verir</small>
          </div>
          <div class="gm-ss-bg-grid" role="radiogroup" aria-label="Kabuk arka plan stili">
            ${SHELL_BACKGROUNDS.map((b) => html`
              <button
                key=${b.id}
                type="button"
                role="radio"
                aria-checked=${shellBg === b.id}
                class=${"gm-ss-bg-card" + (shellBg === b.id ? " is-on" : "")}
                onClick=${() => setShellBg(b.id)}
              >
                <div class="gm-ss-bg-preview" data-bg-preview=${b.id} aria-hidden="true"></div>
                <div class="gm-ss-bg-info">
                  <b><${Icon} n=${b.icon} s=${13}/> ${b.label}</b>
                  <small>${b.desc}</small>
                </div>
              </button>
            `)}
          </div>
        </div>
      </div>`;
    }

    return {
      CompactAppearancePanel,
      SahneHeaderSwitcher,
      HomeSahneBar,
      SahneSettingsSection
    };
  }

  global.GitmappSahne = Object.freeze({
    SAHNE_MODES,
    SHELL_BACKGROUNDS,
    getSahne,
    setSahne,
    cycleSahne,
    getShellBg,
    setShellBg,
    getSahneMeta,
    subscribe,
    useSahneState
  });
  global.GitmappSahneCreateUI = createUI;
})(typeof window !== "undefined" ? window : globalThis);
