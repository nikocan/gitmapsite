/* Gitmapp v9.17.0 — Sade Antigravity Başlangıç Çubuğu ve Tam Ekran Asistan Oluşturucu */
window.GitmappAssistantCreator = function ({ React, html, Icon, api, copyText, toast, go }) {
  const { useState, useEffect, useRef } = React;

  const PRESETS = [
    {
      id: "mail",
      icon: "mail",
      label: "Sabah Brifingi & Mail",
      name: "Sabah Brifingi Asistanı",
      goal: "Her sabah acil e-postalarımı ve günlük önceliklerimi özetle, bekleyen işlerimi listele.",
    },
    {
      id: "daily",
      icon: "sparkles",
      label: "Kişisel Günlük Asistan",
      name: "Kişisel Asistanım",
      goal: "Günlük notlarımı, hatırlatıcılarımı ve yapılacaklar listemi sesli komutlarla yönet.",
    },
    {
      id: "sales",
      icon: "briefcase",
      label: "Satış & Müşteri Takibi",
      name: "Satış & CRM Asistanı",
      goal: "Müşteri fırsatlarını, teklif aşamalarını ve geri dönüş tarihlerini takip et.",
    },
    {
      id: "health",
      icon: "heart",
      label: "Sağlık & Alışkanlık",
      name: "Sağlık Koçum",
      goal: "Günlük su tüketimi, yürüyüş ve uyku hedeflerimi takip edip nazikçe hatırlat.",
    },
    {
      id: "finance",
      icon: "wallet",
      label: "Finans & Gelir-Gider",
      name: "Finans Asistanım",
      goal: "Günlük gelir-gider kayıtlarını tut ve haftalık nakit özetini çıkar.",
    },
    {
      id: "research",
      icon: "globe",
      label: "İçerik & Araştırma",
      name: "Araştırma Asistanı",
      goal: "Seçtiğim konularda güncel araştırma yap ve kısa özet bültenleri hazırla.",
    },
  ];

  const WALLPAPERS = [
    {
      id: "gece-turuncu",
      label: "Gece & Turuncu",
      grad: "linear-gradient(138deg, #040B1C 0%, #0E2A66 44%, #D94814 78%, #FF9F43 100%)",
      theme: "dark",
    },
    {
      id: "apple-gece",
      label: "Derin Safir",
      grad: "linear-gradient(142deg, #04091A 0%, #0F2A5E 48%, #2563EB 82%, #38BDF8 100%)",
      theme: "dark",
    },
    {
      id: "kuzey-isigi",
      label: "Kuzey Işığı",
      grad: "linear-gradient(140deg, #05131E 0%, #0F3B52 46%, #0D9488 76%, #6366F1 100%)",
      theme: "dark",
    },
    {
      id: "titanyum-gunduz",
      label: "Aydınlık İpek",
      grad: "linear-gradient(138deg, #F8FAFC 0%, #DBEAFE 52%, #FFEDD5 84%, #BAE6FD 100%)",
      theme: "light",
    },
  ];

  const PERSONAS = [
    { id: "girisimci", label: "Girişimci", hint: "Hedef, CRM, teklif & brifing", plan: "Pro", goal: "İş fikirlerimi, müşteri tekliflerimi ve günlük hedeflerimi takip et; sabahları kısa brifing ver." },
    { id: "esnaf", label: "KOBİ / Esnaf", hint: "Stok, kasa, sipariş & randevu", plan: "Pro", goal: "Günlük kasa, kritik stok uyarıları ve müşteri sipariş/randevularımı tek yerden yönet." },
    { id: "calisan", label: "Çalışan", hint: "E-posta, görev & toplantı", plan: "Başlangıç", goal: "Gelen e-postalarımı özetle, toplantı notlarımı kaydet ve günün önceliklerini sırala." },
    { id: "kisisel", label: "Kişisel & Aile", hint: "Alışkanlık, bütçe & hatırlatma", plan: "Başlangıç", goal: "Günlük alışveriş, su/yürüyüş hedefleri, fatura tarihleri ve aile hatırlatmalarımı düzenli tut." },
    { id: "ogrenci", label: "Öğrenci", hint: "Ders, sınav & çalışma planı", plan: "Başlangıç", goal: "Ders programımı, sınav tarihlerimi ve kısa çalışma özetlerimi düzenleyip hatırlat." },
    { id: "yaratici", label: "Yaratıcı", hint: "İçerik, araştırma & fikir", plan: "Kurumsal", goal: "İçerik takvimimi, araştırma kaynaklarımı ve yeni uygulama/tasarım fikirlerimi topla." },
  ];

  const CHARACTERS = [
    { id: "aurora-orb", label: "Aurora Küre", desc: "Akışkan canlı ışık küresi", grad: "radial-gradient(circle at 35% 30%, #e0f2fe 0%, #38bdf8 38%, #6366f1 76%, #a855f7 100%)" },
    { id: "crystal-node", label: "Kristal Düğüm", desc: "Geometrik 3B cam yapı", grad: "radial-gradient(circle at 32% 28%, #f8fafc 0%, #22d3ee 42%, #0284c7 80%, #0f172a 100%)" },
    { id: "neon-mascot", label: "Neon Maskot", desc: "Enerjik renkli yol arkadaşı", grad: "radial-gradient(circle at 35% 30%, #fef08a 0%, #fb7185 45%, #8b5cf6 82%, #1e1b4b 100%)" },
    { id: "minimal-spark", label: "Minimal Kıvılcım", desc: "Sade ve dingin odak", grad: "radial-gradient(circle at 38% 30%, #ffffff 0%, #cbd5e1 48%, #64748b 88%, #1e293b 100%)" },
  ];

  const PLAN_TIERS = [
    { id: "baslangic", label: "Başlangıç", summary: "1 asistan · Kişisel yaşam, not & hatırlatma araçları" },
    { id: "pro", label: "Pro", summary: "5 asistan · İş/CRM/stok araçları + 3B karakter & Mini Gitmapp" },
    { id: "kurumsal", label: "Kurumsal", summary: "Sınırsız ekip asistanı · ERP, otomasyon & denetim kaydı" },
  ];

  function isMobilePhone() {
    if (typeof window === "undefined") return false;
    const narrow = window.innerWidth <= 820;
    const touch = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    const mobileUa = /Android|iPhone|iPod|Mobile/i.test(navigator.userAgent || "");
    return narrow && (touch || mobileUa);
  }

  function prepareMobileTab() {
    if (!isMobilePhone()) return null;
    try {
      const win = window.open("", "_blank");
      if (win && win.document) {
        win.document.title = "Asistanın Hazırlanıyor...";
        const body = win.document.body;
        if (body) {
          body.style.cssText =
            "margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;text-align:center;font-family:system-ui,-apple-system,sans-serif;background:#09111f;color:#eef4ff;";
          const msg = win.document.createElement("div");
          msg.textContent = "Kişisel asistanın hazırlanıyor...";
          msg.style.fontSize = "16px";
          body.replaceChildren(msg);
        }
      }
      return win;
    } catch {
      return null;
    }
  }

  function HomeAssistantStarterBar({ auth, onCreate, onManage }) {
    return html`<section class="gm-ac-starter" aria-label="Kişisel asistan oluşturma">
      <div class="gm-ac-starter-copy">
        <div class="gm-ac-starter-icon" aria-hidden="true">
          <${Icon} n="sparkles" s=${18}/>
        </div>
        <div class="gm-ac-starter-text">
          <strong>Kişisel Asistanını Oluştur</strong>
          <span class="gm-ac-starter-sub">Saniyeler içinde kur, QR ile telefonunda aç.</span>
        </div>
      </div>
      <div class="gm-ac-starter-actions">
        ${auth?.user && onManage && html`<button type="button" class="gm-ac-secondary" onClick=${onManage}>Asistanlarım</button>`}
        <button type="button" class="gm-ac-cta" onClick=${onCreate}>
          <${Icon} n="sparkles" s=${16}/>
          Asistan Oluştur
        </button>
      </div>
    </section>`;
  }

  function AssistantCreatorModal({ open, onClose, auth, openAuth, toast: toastFn, go: goFn, initialSeed = null }) {
    const dlgRef = useRef(null);
    const goalRef = useRef(null);
    const notify = toastFn || toast;
    const navigate = goFn || go;

    const [step, setStep] = useState("goal");
    const [goal, setGoal] = useState("");
    const [name, setName] = useState("");
    const [selectedPreset, setSelectedPreset] = useState("");
    const [selectedPersona, setSelectedPersona] = useState("");
    const [characterStyle, setCharacterStyle] = useState("aurora-orb");
    const [surfaceTheme, setSurfaceTheme] = useState("dark");
    const [wallpaper, setWallpaper] = useState("gece-turuncu");
    const [platformStyle, setPlatformStyle] = useState("apple");
    const [error, setError] = useState("");
    const [result, setResult] = useState(null);
    const [autoOpened, setAutoOpened] = useState(false);
    const celebratedRef = useRef(false);

    useEffect(() => {
      const dlg = dlgRef.current;
      if (!dlg) return;
      if (open) {
        if (initialSeed && typeof initialSeed === "object") {
          if (initialSeed.goal) setGoal(String(initialSeed.goal));
          if (initialSeed.name) setName(String(initialSeed.name));
        }
        if (!dlg.open) {
          try {
            dlg.showModal();
          } catch {}
        }
        requestAnimationFrame(() => {
          if (step === "goal") goalRef.current?.focus({ preventScroll: true });
        });
      } else {
        if (dlg.open) {
          try {
            dlg.close();
          } catch {}
        }
        setStep("goal");
        setError("");
        setResult(null);
        setAutoOpened(false);
        celebratedRef.current = false;
      }
    }, [open, initialSeed]);

    useEffect(() => {
      if (step !== "ready" || !result || celebratedRef.current) return;
      celebratedRef.current = true;
      const bnd = result?.bundle || result?.mobileBundle || {};
      const liveHref = bnd.standaloneAppUrl || bnd.pwaUrl || "";
      window.GitmappCelebration?.celebrate?.({
        headline: "Kişisel Asistanın Hazır!",
        title: result?.agent?.name || name || "Yeni Asistan",
        subtitle: "Arka plan hafızası, telefon uygulaması ve çalışma modülleri kuruldu.",
        badges: ["Arka Plan Aktif", "Ses & Yazı Hazır", "Mobil Uygulama"],
        primaryLabel: liveHref ? "Asistanı Aç" : "Devam Et",
        secondaryLabel: "Kapat",
        onPrimary: () => {
          if (liveHref) window.open(liveHref, "_blank", "noopener,noreferrer");
        }
      });
    }, [step, result]);

    function pickPreset(preset) {
      setSelectedPreset(preset.id);
      setGoal(preset.goal);
      if (!name.trim()) setName(preset.name);
      setError("");
    }

    function pickPersona(persona) {
      setSelectedPersona(persona.id);
      if (!goal.trim() || PRESETS.some(p => p.goal === goal) || PERSONAS.some(p => p.goal === goal)) {
        setGoal(persona.goal);
      }
      setError("");
    }

    async function handleCreate(e) {
      if (e && e.preventDefault) e.preventDefault();
      const trimmedGoal = goal.trim();
      if (!trimmedGoal) {
        setError("Asistanın senin için ne yapacağını kısaca yaz veya yukarıdan bir başlangıç seç.");
        setStep("goal");
        requestAnimationFrame(() => goalRef.current?.focus());
        return;
      }
      if (!auth?.user) {
        openAuth?.("Asistan oluşturmak için Gitmapp hesabına giriş yap.");
        return;
      }

      setError("");
      const preWin = prepareMobileTab();
      const prevStep = step;
      setStep("creating");

      try {
        const res = await api("POST", "/api/dot-factory/autopilot", {
          goal: trimmedGoal,
          ...(name.trim() ? { name: name.trim() } : {}),
          ...(selectedPersona ? { persona: selectedPersona } : {}),
          characterStyle,
          surfaceTheme,
          wallpaper,
          platformStyle,
        });
        const bundle = res?.bundle || res?.mobileBundle || {};
        const standaloneUrl = bundle.standaloneAppUrl || bundle.pwaUrl || "";
        let openedNow = false;
        if (preWin && !preWin.closed && standaloneUrl) {
          try {
            preWin.location.href = standaloneUrl;
            openedNow = true;
          } catch {}
        } else if (preWin && !preWin.closed) {
          try {
            preWin.close();
          } catch {}
        }
        setAutoOpened(openedNow);
        setResult(res);
        setStep("ready");
      } catch (err) {
        if (preWin && !preWin.closed) {
          try {
            preWin.close();
          } catch {}
        }
        setStep(prevStep === "style" ? "style" : "goal");
        setError(err?.message || "Asistan şu an oluşturulamadı. Lütfen tekrar dene.");
      }
    }

    const bundle = result?.bundle || result?.mobileBundle || {};
    const standaloneUrl = bundle.standaloneAppUrl || bundle.pwaUrl || "";
    const qrSvg = typeof bundle.qrSvg === "string" && bundle.qrSvg.trim().startsWith("<svg") ? bundle.qrSvg.trim() : "";
    const qrSrc = qrSvg ? "data:image/svg+xml;charset=utf-8," + encodeURIComponent(qrSvg) : "";
    const ownerId = result?.ownerHint?.userId || auth?.user?.id || "";
    const stepLabel =
      step === "goal" ? "1 / 2 · Amaç"
        : step === "style" ? "2 / 2 · Görünüm"
        : step === "creating" ? "Kuruluyor"
        : "Hazır";

    return html`<dialog
      ref=${dlgRef}
      class="gm-ac-dialog"
      aria-labelledby="gm-ac-title"
      onCancel=${e => {
        e.preventDefault();
        onClose();
      }}
      onClose=${() => {
        if (open) onClose();
      }}
    >
      <header class="gm-ac-top">
        <div class="gm-ac-brand">
          <img class="gm-ac-brand-logo" src="brand/app-icon.svg?v=9.31.0" alt="" width="24" height="24"/>
          <span>3B Asistan Oluştur</span>
          <span class="gm-ac-ver-tag">v9.33.0</span>
        </div>
        <span class="gm-ac-step-pill">${stepLabel}</span>
        <button type="button" class="gm-ac-close" aria-label="Kapat" onClick=${onClose}>
          <${Icon} n="x" s=${18}/>
        </button>
      </header>

      <div class="gm-ac-body">
        <div class="gm-ac-inner">
          ${step === "goal" && html`
            <div class="gm-ac-head">
              <h1 id="gm-ac-title">Seni tanıyalım, asistanını kuralım</h1>
              <p>Rolünü veya hazır bir başlangıcı seç; asistanın iş ve yaşam araçlarını paketine göre hazırlasın.</p>
            </div>

            ${!auth?.user && html`
              <div class="gm-ac-auth-note">
                <span>Asistanını kaydetmek ve telefonunda açmak için giriş yapmalısın.</span>
                <button type="button" class="gm-ac-ghost-btn" onClick=${() => openAuth?.("Asistan oluşturmak için giriş yap.")}>
                  Giriş Yap ve Devam Et
                </button>
              </div>
            `}

            <span class="gm-ac-section-label">1. Seni tanıyalım (odak alanı)</span>
            <div class="gm-ac-personas" role="group" aria-label="Kullanıcı rolü ve odak seçimi">
              ${PERSONAS.map(p => html`
                <button
                  type="button"
                  key=${p.id}
                  class="gm-ac-persona"
                  aria-pressed=${String(selectedPersona === p.id)}
                  onClick=${() => pickPersona(p)}
                >
                  <strong>${p.label}</strong>
                  <span>${p.hint}</span>
                </button>
              `)}
            </div>

            <span class="gm-ac-section-label">2. Hızlı şablonlar</span>
            <div class="gm-ac-presets" role="group" aria-label="Hazır asistan örnekleri">
              ${PRESETS.map(p => html`
                <button
                  type="button"
                  key=${p.id}
                  class="gm-ac-preset"
                  aria-pressed=${String(selectedPreset === p.id)}
                  onClick=${() => pickPreset(p)}
                >
                  <${Icon} n=${p.icon} s=${17}/>
                  <span>${p.label}</span>
                </button>
              `)}
            </div>

            <div class="gm-ac-field">
              <label for="gm-ac-goal">Asistan görevi</label>
              <textarea
                id="gm-ac-goal"
                ref=${goalRef}
                class="gm-ac-textarea"
                aria-label="Asistan görevi"
                placeholder="Örn: Her sabah e-postalarımı özetle, toplantı notlarımı kaydet ve önemli işleri hatırlat."
                value=${goal}
                onInput=${e => {
                  setGoal(e.target.value);
                  if (error) setError("");
                }}
              ></textarea>
            </div>

            <div class="gm-ac-field">
              <label for="gm-ac-name">Asistan adı (isteğe bağlı)</label>
              <input
                id="gm-ac-name"
                type="text"
                class="gm-ac-input"
                aria-label="Asistan adı"
                placeholder="Örn: Oti Sabah Asistanım"
                maxLength=${60}
                value=${name}
                onInput=${e => setName(e.target.value)}
              />
            </div>

            <div class="gm-ac-plan-row" role="note" aria-label="Paket kapsamı özeti">
              ${PLAN_TIERS.map(t => html`
                <div class="gm-ac-plan-chip" key=${t.id}>
                  <strong>${t.label}</strong>
                  <span>${t.summary}</span>
                </div>
              `)}
            </div>

            <details class="gm-ac-rules">
              <summary>Kullanım kuralları, gizlilik ve uygulama kaldırma</summary>
              <ul>
                <li><strong>Onaylı yönetim:</strong> Ödeme, silme ve dış paylaşım gibi riskli işlemler senin onayın olmadan yapılmaz.</li>
                <li><strong>Uygulama kaldırma:</strong> Asistanının oluşturduğu her araç/modülü istediğin zaman onaylayarak kaldırabilirsin.</li>
                <li><strong>Veri gizliliği:</strong> Kişisel veriler en az düzeyde tutulur; tercihlerin güvenli biçimde hesabınla eşitlenir.</li>
                <li><strong>Mini Gitmapp:</strong> Asistan içindeki yeni Gitmapp ikonuyla ana stüdyoya tek dokunuşla bağlanabilirsin.</li>
              </ul>
            </details>

            ${error && html`<p class="gm-ac-error" role="alert">${error}</p>`}

            <div class="gm-ac-actions">
              <button
                type="button"
                class="gm-ac-ghost-btn"
                onClick=${() => {
                  setError("");
                  setStep("style");
                }}
              >
                <${Icon} n="palette" s=${16}/>
                3B Karakter & Görünüm
              </button>
              <div class="gm-ac-actions-right">
                <button type="button" class="gm-ac-primary-btn" onClick=${handleCreate}>
                  <${Icon} n="sparkles" s=${16}/>
                  Asistanı Oluştur
                </button>
              </div>
            </div>
          `}

          ${step === "style" && html`
            <div class="gm-ac-head">
              <h1 id="gm-ac-title">3B karakter & görünümünü seç</h1>
              <p>Asistanın sekmeler arası seninle hareket edecek canlı görünümünü ve arka planını özelleştir.</p>
            </div>

            <div class="gm-ac-style-group">
              <span class="gm-ac-style-label">3B asistan karakteri</span>
              <div class="gm-ac-chars" role="group" aria-label="3B karakter seçimi">
                ${CHARACTERS.map(c => html`
                  <button
                    type="button"
                    key=${c.id}
                    class="gm-ac-char"
                    aria-pressed=${String(characterStyle === c.id)}
                    onClick=${() => setCharacterStyle(c.id)}
                  >
                    <span class="gm-ac-char-orb" style=${{ background: c.grad }} aria-hidden="true"></span>
                    <span class="gm-ac-char-copy">
                      <strong>${c.label}</strong>
                      <span>${c.desc}</span>
                    </span>
                  </button>
                `)}
              </div>
            </div>

            <div class="gm-ac-style-group">
              <span class="gm-ac-style-label">Yüzey teması</span>
              <div class="gm-ac-pill-row">
                <button
                  type="button"
                  class="gm-ac-pill"
                  aria-pressed=${String(surfaceTheme === "dark")}
                  onClick=${() => setSurfaceTheme("dark")}
                >
                  <${Icon} n="moon" s=${16}/>
                  Koyu
                </button>
                <button
                  type="button"
                  class="gm-ac-pill"
                  aria-pressed=${String(surfaceTheme === "light")}
                  onClick=${() => setSurfaceTheme("light")}
                >
                  <${Icon} n="sun" s=${16}/>
                  Aydınlık
                </button>
              </div>
            </div>

            <div class="gm-ac-style-group">
              <span class="gm-ac-style-label">Arka plan atmosferi</span>
              <div class="gm-ac-wallpapers">
                ${WALLPAPERS.map(w => html`
                  <button
                    type="button"
                    key=${w.id}
                    class="gm-ac-wall"
                    aria-pressed=${String(wallpaper === w.id)}
                    onClick=${() => {
                      setWallpaper(w.id);
                      setSurfaceTheme(w.theme);
                    }}
                  >
                    <span class="gm-ac-wall-swatch" style=${{ background: w.grad }} aria-hidden="true"></span>
                    <span>${w.label}</span>
                  </button>
                `)}
              </div>
            </div>

            <div class="gm-ac-style-group">
              <span class="gm-ac-style-label">Telefon stili</span>
              <div class="gm-ac-pill-row">
                <button
                  type="button"
                  class="gm-ac-pill"
                  aria-pressed=${String(platformStyle === "apple")}
                  onClick=${() => setPlatformStyle("apple")}
                >
                  <${Icon} n="phone" s=${16}/>
                  iPhone (iOS)
                </button>
                <button
                  type="button"
                  class="gm-ac-pill"
                  aria-pressed=${String(platformStyle === "android")}
                  onClick=${() => setPlatformStyle("android")}
                >
                  <${Icon} n="device" s=${16}/>
                  Android
                </button>
              </div>
            </div>

            ${error && html`<p class="gm-ac-error" role="alert">${error}</p>`}

            <div class="gm-ac-actions">
              <button type="button" class="gm-ac-ghost-btn" onClick=${() => setStep("goal")}>
                <${Icon} n="arrowLeft" s=${16}/>
                Geri
              </button>
              <div class="gm-ac-actions-right">
                <button type="button" class="gm-ac-primary-btn" onClick=${handleCreate}>
                  <${Icon} n="sparkles" s=${16}/>
                  Asistanı Oluştur
                </button>
              </div>
            </div>
          `}

          ${step === "creating" && html`
            <div class="gm-ac-creating" role="status" aria-live="polite">
              <div class="gm-ac-orb" aria-hidden="true"></div>
              <h1 id="gm-ac-title">Asistanın hazırlanıyor…</h1>
              <p>Senin için özel uygulama, bulut hafızası ve güvenli QR bağlantısı oluşturuluyor.</p>
            </div>
          `}

          ${step === "ready" && result && html`
            <div class="gm-ac-head">
              <div style=${{ display: "flex", justifyContent: "center" }}>
                <span class="gm-ac-ready-pill">
                  <${Icon} n="checkCircle" s=${14}/>
                  Hazır · Telefon veya webde aç
                </span>
              </div>
              <h1 id="gm-ac-title">${result?.agent?.name || name || "Asistanın Hazır"}</h1>
              <p>
                ${autoOpened
                  ? "Cep telefonunda yeni sekmede açıldı. İstediğin zaman bu QR kodu tekrar okutabilirsin."
                  : "Telefonunun kamerasıyla QR kodu okut; asistanın anında açılır."}
              </p>
            </div>

            <div class="gm-ac-ready-card">
              ${qrSrc && html`
                <div class="gm-ac-qr-frame">
                  <img src=${qrSrc} alt="Kişisel asistan QR kodu" width="196" height="196"/>
                </div>
              `}

              <div class="gm-ac-ready-btns">
                ${standaloneUrl && html`
                  <a
                    class="gm-ac-primary-link"
                    href=${standaloneUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <${Icon} n="external" s=${16}/>
                    Asistanı Yeni Sayfada Aç
                  </a>
                `}
                ${standaloneUrl && html`
                  <button
                    type="button"
                    class="gm-ac-ghost-btn"
                    onClick=${() => copyText?.(standaloneUrl, notify, "Asistan bağlantısı kopyalandı")}
                  >
                    <${Icon} n="copy" s=${15}/>
                    Bağlantıyı Kopyala
                  </button>
                `}
              </div>

              <div class="gm-ac-cred-box">
                <span>
                  Asistan şifren, Gitmapp şifrenle aynıdır. Çıkış yaparsan e-postan, kullanıcı kimliğin veya Google ile kolayca tekrar bağlanabilirsin.
                </span>
                ${ownerId && html`
                  <div class="gm-ac-cred-id">
                    <span>Kullanıcı kimliğin:</span>
                    <code>${ownerId}</code>
                    <button
                      type="button"
                      class="gm-ac-ghost-btn"
                      style=${{ minHeight: 36, padding: "0 12px", fontSize: 12.5 }}
                      onClick=${() => copyText?.(ownerId, notify, "Kullanıcı kimliği kopyalandı")}
                    >
                      <${Icon} n="copy" s=${13}/>
                      Kopyala
                    </button>
                  </div>
                `}
              </div>
            </div>

            <div class="gm-ac-actions">
              <button
                type="button"
                class="gm-ac-ghost-btn"
                onClick=${() => {
                  onClose();
                  navigate?.("dot-fabrika");
                }}
              >
                <${Icon} n="sliders" s=${15}/>
                Asistan Stüdyosunda Düzenle
              </button>
              <div class="gm-ac-actions-right">
                <button type="button" class="gm-ac-ghost-btn" onClick=${onClose}>Tamam</button>
              </div>
            </div>
          `}
        </div>
      </div>
    </dialog>`;
  }

  return { HomeAssistantStarterBar, AssistantCreatorModal };
};
