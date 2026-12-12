/* Gitmapp v7.7.0 — Kişisel Ajan Telefon Uygulaması Stüdyosu,
 * 5 Hazır Arayüz Şablonu, Ajanla Doğal Dille Arayüz Evrimi ve 1-Adımlı Acemi Otopilotu.
 */
(function (root) {
  "use strict";

  function svgToDataUrl(svgText) {
    if (!svgText) return "";
    const bytes = new TextEncoder().encode(String(svgText));
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return "data:image/svg+xml;base64," + btoa(bin);
  }

  function downloadAgentHtml(agentName, standaloneHtml, toast) {
    if (!standaloneHtml) return false;
    try {
      const slug = String(agentName || "kisisel-ajan")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "kisisel-ajan";
      const blob = new Blob([standaloneHtml], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${slug}-mobil.html`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast?.("Telefon uygulaması (.html) indirildi");
      return true;
    } catch {
      return false;
    }
  }

  const FALLBACK_MOBILE_TEMPLATES = [
    {
      id: "orb-ses",
      name: "3B Küre & Ses Odaklı",
      tagline: "Canlı 3B küre, tek dokunuş sesli komut ve anında kart yanıtları.",
      surfaceTheme: "dark",
      density: "ferah",
      showOrb: true,
      showKpis: true,
      tabs: ["Bugün", "Modüller", "Ses & Not", "Bulut"],
      quickActions: [
        { label: "Bugünü Özetle", command: "Bugünkü e-postaları ve acil görevleri özetle" },
        { label: "Hızlı Kayıt Ekle", command: "Yeni bir iş veya tahsilat kaydı oluştur" },
        { label: "KPI Durumu", command: "KPI ve performans özetini ekrana getir" },
        { label: "Modülü Büyüt", command: "Modülü geliştir: öncelik ve termin alanı ekle" }
      ]
    },
    {
      id: "komuta-kart",
      name: "Komuta Kartları (Yönetici)",
      tagline: "KPI şeridi, gelir-gider rakamları ve karar akışı önde.",
      surfaceTheme: "dark",
      density: "kompakt",
      showOrb: false,
      showKpis: true,
      tabs: ["Panel", "Modüller", "Görevler", "Bulut"],
      quickActions: [
        { label: "Nakit Akışı", command: "Gelir, gider ve net nakit KPI özetini çıkar" },
        { label: "Mailleri Tara", command: "Bugünkü e-postaları önem sırasıyla özetle" },
        { label: "Bekleyen Onay", command: "Bekleyen onay ve kritik riskleri göster" },
        { label: "Çözüm Modülü Kur", command: "Geciken işler için otomatik takip modülü kur" }
      ]
    },
    {
      id: "saha-hizli",
      name: "Saha & Hızlı İşlem",
      tagline: "Tek elle dokunulan büyük eylem düğmeleriyle hızlı saha kullanımı.",
      surfaceTheme: "dark",
      density: "ferah",
      showOrb: true,
      showKpis: true,
      tabs: ["İşlemler", "Modüller", "Saha Notu", "Bulut"],
      quickActions: [
        { label: "Müşteri Ziyareti", command: "Yeni müşteri ziyareti ve teklif kaydı aç" },
        { label: "QR Teklif Hazırla", command: "Müşteri için hızlı mobil teklif sayfası hazırla" },
        { label: "Gider Kaydet", command: "Bugünkü saha masrafını kaydet" },
        { label: "Gün Sonu Özeti", command: "Bugünkü tüm saha hareketlerini özetle" }
      ]
    },
    {
      id: "vitrin-kreator",
      name: "Vitrin & Kreatör",
      tagline: "Anlık web taslağı, portföy kartları ve Nano Banana görsel vitrini.",
      surfaceTheme: "dark",
      density: "ferah",
      showOrb: true,
      showKpis: false,
      tabs: ["Vitrin", "Modüller", "Tasarım", "Bulut"],
      quickActions: [
        { label: "Web Sayfası Yap", command: "Müşterilerim için tek tıkla mobil web sayfası yap" },
        { label: "Tema Yenile", command: "Arayüzü geliştir ve ferah vitrin kartları ekle" },
        { label: "Portföy Ekle", command: "Yeni müşteri vitrini kaydı ekle" },
        { label: "Yayını Hazırla", command: "Web taslağını insan onaylı yayına hazırla" }
      ]
    },
    {
      id: "gunduz-sade",
      name: "Gündüz Sade (Acemi Dostu)",
      tagline: "Açık aydınlık zemin, sade dil ve karışıklıktan uzak rehber akış.",
      surfaceTheme: "light",
      density: "ferah",
      showOrb: true,
      showKpis: true,
      tabs: ["Başla", "Modüller", "Asistan", "Kurulum"],
      quickActions: [
        { label: "Ne Yapabilirsin?", command: "Bana bugün nasıl yardımcı olabileceğini özetle" },
        { label: "İlk Kaydı Ekle", command: "Benim için örnek bir takip kaydı oluştur" },
        { label: "Hatırlatma Kur", command: "Yarın sabah 09:00 için brifing hatırlatması ekle" },
        { label: "Web Sayfası Üret", command: "Benim işim için sade bir web sayfası taslağı yap" }
      ]
    }
  ];

  root.GitmappAgentPhoneStudio = function ({ React, html, Icon, api, toast }) {
    const { useState, useEffect, useMemo } = React;

    function normalizeUiClient(agent, catalog) {
      const tpls = (catalog?.mobileUiTemplates?.length ? catalog.mobileUiTemplates : FALLBACK_MOBILE_TEMPLATES);
      const raw = agent?.mobileUi || {};
      const tpl = tpls.find((t) => t.id === raw.templateId) || tpls[0];
      return {
        templateId: tpl.id,
        templateName: raw.templateName || tpl.name,
        surfaceTheme: raw.surfaceTheme === "light" || raw.surfaceTheme === "dark" ? raw.surfaceTheme : tpl.surfaceTheme,
        density: raw.density === "kompakt" || raw.density === "ferah" ? raw.density : tpl.density,
        greeting: raw.greeting || `${agent?.name || "Kişisel Ajanım"} hazır.`,
        showOrb: typeof raw.showOrb === "boolean" ? raw.showOrb : tpl.showOrb !== false,
        showKpis: typeof raw.showKpis === "boolean" ? raw.showKpis : tpl.showKpis !== false,
        tabs: Array.isArray(raw.tabs) && raw.tabs.length === 4 ? raw.tabs : tpl.tabs,
        quickActions: Array.isArray(raw.quickActions) && raw.quickActions.length ? raw.quickActions : tpl.quickActions,
      };
    }

    function BeginnerAutopilotBar({ auth, openAuth, onCreated }) {
      const [goal, setGoal] = useState("");
      const [busy, setBusy] = useState(false);

      const STARTERS = [
        "Maillerimi özetle, müşteri randevusu & gelir takibi yap",
        "Saha satış, teklif ve hızlı QR tahsilat asistanı kur",
        "Günlük notlar, hatırlatıcı ve portfolyo web vitrini yönet"
      ];

      const submitAutopilot = async (e) => {
        e?.preventDefault?.();
        const text = goal.trim() || STARTERS[0];
        if (!auth?.user) {
          openAuth?.("Acemi dostu tek tık otopilotla kişisel ajanını kurmak için giriş yap.");
          return;
        }
        setBusy(true);
        try {
          const res = await api("POST", "/api/dot-factory/autopilot", { goal: text });
          setGoal("");
          toast?.(`${res?.agent?.name || "Kişisel ajan"} arayüzü ve 7/24 bulut paketiyle hazırlandı!`);
          await onCreated?.(res.agent, res.mobileBundle);
        } catch (err) {
          toast?.(err.message || "Otopilot kurulumu tamamlanamadı");
        } finally {
          setBusy(false);
        }
      };

      return html`<section class="aps-autopilot-bar" aria-label="Tek Adımda Acemi Dostu Otopilot">
        <div class="aps-autopilot-head">
          <div>
            <h2>Tek Cümleyle Tam Paket: Kişisel Ajan + Telefon Arayüzü + 7/24 Bulut + İndirme</h2>
            <p class="aps-autopilot-sub">Hiç teknik ayar bilmeden ajanının ne iş yapacağını yaz. Gitmapp otomatik en uygun mobil ekranı seçer, modülleri ve 7/24 bulutu kurar, cep telefonuna kurulabilir paketi hazırlar.</p>
          </div>
          <button type="button" class="fs-btn" onClick=${() => window.dispatchEvent(new CustomEvent("gm:dot-call", { detail: { panel: "call", source: "autopilot" } }))}>
            <${Icon} n="mic" s=${15}/> Gemini 4 Live ile Sesli Kur
          </button>
        </div>

        <form class="aps-autopilot-form" onSubmit=${submitAutopilot}>
          <input aria-label="Kişisel ajanın ne iş yapsın?" value=${goal} onInput=${(e) => setGoal(e.target.value)} placeholder="Örn: Müşteri takibi yap, fatura özetle ve gün boyu hatırlatma ver…"/>
          <button type="submit" class="fs-btn primary" disabled=${busy}>
            <${Icon} n="sparkles" s=${15}/> ${busy ? "Kuruluyor…" : "Tek Seferde Kur"}
          </button>
        </form>

        <div class="aps-chip-row" aria-label="Örnek başlangıç hedefleri">
          ${STARTERS.map((s) => html`<button type="button" key=${s} class="aps-chip" onClick=${() => setGoal(s)}>${s}</button>`)}
        </div>
      </section>`;
    }

    function MobilePhonePreview({ agent, bundle, catalog, standalone = false, onSpeak, onExitStandalone, onGoTab }) {
      const ui = useMemo(() => normalizeUiClient(agent, catalog), [agent, catalog]);
      const [phoneTab, setPhoneTab] = useState(0);
      const [quickDraft, setQuickDraft] = useState("");
      const [localNotes, setLocalNotes] = useState(() => {
        try {
          const raw = localStorage.getItem(`gm_phone_notes_${agent?.id || "default"}`);
          return raw ? JSON.parse(raw) : [];
        } catch {
          return [];
        }
      });

      const addLocalNote = (e) => {
        e?.preventDefault?.();
        const txt = quickDraft.trim();
        if (!txt) return;
        if (typeof onSpeak === "function") {
          onSpeak(txt);
        } else {
          const next = [{ id: Date.now().toString(36), text: txt, at: new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) }, ...localNotes].slice(0, 12);
          setLocalNotes(next);
          try { localStorage.setItem(`gm_phone_notes_${agent?.id || "default"}`, JSON.stringify(next)); } catch {}
        }
        setQuickDraft("");
      };

      const screenContent = html`<div class="aps-phone-screen" data-ui-template=${ui.templateId} data-surface-theme=${ui.surfaceTheme} data-density=${ui.density}>
        <div class="aps-phone-top">
          <span class="aps-phone-notch">
            <span class="aps-phone-status-dot" aria-hidden="true"></span>
            <span>${agent?.name || "Kişisel Ajan"}</span>
          </span>
          <span style=${{ opacity: 0.72, fontSize: "11px" }}>${ui.templateName}</span>
        </div>

        <div class="aps-phone-body">
          ${phoneTab === 0 && html`
            <div class="aps-phone-hero">
              ${ui.showOrb && html`<span class="aps-phone-orb" aria-hidden="true"></span>`}
              <div style=${{ minWidth: 0 }}>
                <b>${agent?.name || "Kişisel Ajan"}</b>
                <small>${ui.greeting}</small>
              </div>
            </div>

            ${ui.showKpis && html`<div class="aps-phone-kpis">
              <div class="aps-phone-kpi">
                <small>Modüller</small>
                <strong>${agent?.modules?.length || 0}</strong>
              </div>
              <div class="aps-phone-kpi">
                <small>Bulut 7/24</small>
                <strong>${agent?.cloudActive === false ? "Durdu" : "Aktif"}</strong>
              </div>
              <div class="aps-phone-kpi">
                <small>Beceriler</small>
                <strong>${(agent?.learnedSkills || []).length}</strong>
              </div>
            </div>`}

            <div class="aps-phone-actions" aria-label="Telefon hızlı eylemleri">
              ${ui.quickActions.slice(0, 6).map((qa) => html`<button type="button" key=${qa.label} class="aps-phone-qa" onClick=${() => {
                if (typeof onSpeak === "function") onSpeak(qa.command);
                else toast?.(`Komut çalıştırıldı: ${qa.label}`);
              }}>${qa.label}</button>`)}
            </div>

            <div class="aps-phone-feed">
              ${(agent?.turns || []).slice(-2).map((t) => html`<div key=${t.id} class="aps-phone-item">
                <b>${t.role === "dot" ? (agent?.name || "Ajan") : "Sen"}</b>
                <span>${t.text}</span>
              </div>`)}
            </div>

            <form class="aps-phone-composer" onSubmit=${addLocalNote}>
              <input aria-label="Telefondan ajanına yaz" value=${quickDraft} onInput=${(e) => setQuickDraft(e.target.value)} placeholder="Ajanına tek cümle yaz…"/>
              <button type="submit" class="fs-btn primary sm">Gönder</button>
            </form>
          `}

          ${phoneTab === 1 && html`
            <div class="aps-phone-feed" aria-label="Telefonda kurulu modüller">
              ${(agent?.modules || []).length ? agent.modules.map((m) => html`<div key=${m.id} class="aps-phone-item">
                <b>${m.title} · v${m.version}</b>
                <span>${m.recordCount || 0} kayıt · Son güncelleme hazır</span>
              </div>`) : html`<div class="aps-phone-item"><b>İlk Modül Bekleniyor</b><span>“Satış takibi modülü kur” diye konuşarak veya yazarak modül ekleyebilirsin.</span></div>`}
            </div>
            <button type="button" class="aps-phone-qa" onClick=${() => onSpeak?.("Yeni bir müşteri takip modülü kur")}>+ Ajanla Yeni Modül Ekle</button>
          `}

          ${phoneTab === 2 && html`
            <div class="aps-phone-item">
              <b>Gemini 4 Live Sesli Kontrol</b>
              <span>Telefonundan “Ekranı gündüz sade yap” ya da “Hızlı Tahsilat düğmesi ekle” dediğinde arayüz anında değişir.</span>
            </div>
            <button type="button" class="fs-btn primary sm" onClick=${() => window.dispatchEvent(new CustomEvent("gm:dot-call", { detail: { panel: "call", source: "phone-preview" } }))}>
              <${Icon} n="mic" s=${14}/> Canlı Sesli Asistanı Aç
            </button>
            <div class="aps-phone-feed">
              ${localNotes.map((n) => html`<div key=${n.id} class="aps-phone-item"><b>Not · ${n.at}</b><span>${n.text}</span></div>`)}
              ${(agent?.turns || []).slice(-4).map((t) => html`<div key=${t.id} class="aps-phone-item"><b>${t.role === "dot" ? agent.name : "Sen"}</b><span>${t.text}</span></div>`)}
            </div>
          `}

          ${phoneTab === 3 && html`
            <div class="aps-phone-item">
              <b>7/24 Gitmapp Bulut Durumu</b>
              <span>${agent?.cloudActive === false ? "Duraklatıldı" : "Çalışıyor · Sabah brifingi ve taramalar aktif"}</span>
            </div>
            <div class="aps-phone-item">
              <b>Bağlı Özellikler</b>
              <span>${[agent?.connectors?.google && "Google", agent?.connectors?.crm && "CRM", agent?.connectors?.erp && "ERP", agent?.connectors?.webPublish && "Web Yayın"].filter(Boolean).join(" · ") || "Temel Mod"}</span>
            </div>
            ${bundle?.standaloneHtml && html`<button type="button" class="fs-btn primary sm" onClick=${() => downloadAgentHtml(agent?.name, bundle.standaloneHtml, toast)}>
              <${Icon} n="download" s=${14}/> Çevrimdışı Telefon Paketi İndir (.html)
            </button>`}
            ${standalone
              ? html`<button type="button" class="fs-btn sm" onClick=${() => onExitStandalone?.()}>Masaüstü Stüdyoya Dön</button>`
              : html`<button type="button" class="fs-btn sm" onClick=${() => onGoTab?.("bulut")}>7/24 Bulut Ayarlarını Aç</button>`}
          `}
        </div>

        <nav class="aps-phone-nav" aria-label="Telefon alt sekmeleri">
          ${ui.tabs.map((lbl, idx) => html`<button type="button" key=${lbl + idx} class=${"aps-phone-tab" + (phoneTab === idx ? " is-active" : "")} aria-pressed=${phoneTab === idx} onClick=${() => setPhoneTab(idx)}>${lbl}</button>`)}
        </nav>
      </div>`;

      if (standalone) {
        return html`<main class="aps-standalone-shell" aria-label="Tam Ekran Telefon Uygulaması">${screenContent}</main>`;
      }
      return html`<div class="aps-phone-bezel" aria-label="Canlı Telefon Ekranı Önizlemesi">${screenContent}</div>`;
    }

    function PhoneAppStudio({ agent, catalog, auth, openAuth, onReloadAgent, onSpeak, onGoTab }) {
      const [bundle, setBundle] = useState(null);
      const [evolveDraft, setEvolveDraft] = useState("");
      const [busy, setBusy] = useState("");

      const refreshBundle = async () => {
        if (!auth?.user || !agent?.id) { setBundle(null); return; }
        try {
          const b = await api("GET", `/api/dot-factory/agents/${agent.id}/mobile-bundle`);
          setBundle(b);
        } catch {}
      };

      useEffect(() => { refreshBundle(); }, [agent?.id, agent?.updated, auth?.user?.id]);

      if (!auth?.user) {
        return html`<div class="aps-card" style=${{ textAlign: "center", padding: "24px" }}>
          <h3 style=${{ margin: "0 0 6px" }}>Telefon Arayüzü Stüdyosu İçin Giriş Yap</h3>
          <p class="aps-autopilot-sub">Ajanının telefon uygulamasını tasarla, hazır şablon seç ve QR / HTML paketini indir.</p>
          <div><button type="button" class="fs-btn primary" onClick=${() => openAuth?.("Telefon uygulaması stüdyosu için giriş yap.")}>Giriş Yap / Başla</button></div>
        </div>`;
      }

      if (!agent) {
        return html`<div class="aps-card" style=${{ textAlign: "center", padding: "24px" }}>
          <h3 style=${{ margin: "0 0 6px" }}>Henüz Seçili Kişisel Ajanın Yok</h3>
          <p class="aps-autopilot-sub">Yukarıdaki “Tek Seferde Kur” kutusuna tek cümle yaz; Gitmapp senin için uygun telefon arayüzünü hemen oluştursun.</p>
        </div>`;
      }

      const tpls = (catalog?.mobileUiTemplates?.length ? catalog.mobileUiTemplates : FALLBACK_MOBILE_TEMPLATES);
      const ui = normalizeUiClient(agent, catalog);
      const qrUrl = svgToDataUrl(bundle?.qrSvg || "");

      const patchMobileUi = async (payload, labelBusy = "save") => {
        setBusy(labelBusy);
        try {
          const res = await api("PATCH", `/api/dot-factory/agents/${agent.id}/mobile-ui`, payload);
          toast?.(res?.note || "Telefon arayüzü güncellendi");
          await onReloadAgent?.(agent.id);
          await refreshBundle();
        } catch (err) {
          toast?.(err.message || "Arayüz güncellenemedi");
        } finally {
          setBusy("");
        }
      };

      const submitEvolve = async (e) => {
        e.preventDefault();
        const cmd = evolveDraft.trim();
        if (!cmd) return;
        await patchMobileUi({ command: cmd }, "evolve");
        setEvolveDraft("");
      };

      const recommendedId = agent?.recommendedMobileUiTemplateId || ui.templateId;

      return html`<section class="aps-studio-grid" aria-label="Telefon Uygulaması ve Arayüz Stüdyosu">
        <div class="aps-controls-col">
          <div class="aps-card">
            <div class="aps-card-head">
              <h3>1. Hazır Akan Mobil Arayüz Şablonları (5 Önerilen Tasarım)</h3>
              <span class="fs-badge ok">Aktif: ${ui.templateName}</span>
            </div>
            <p class="aps-autopilot-sub">Gitmapp ajanın rolüne göre önerilen arayüzü otomatik seçer; dilediğin an başka bir hazır düzene tek dokunuşla geçebilirsin.</p>
            <div class="aps-tpl-grid">
              ${tpls.map((tpl) => {
                const isSel = ui.templateId === tpl.id;
                const isRec = recommendedId === tpl.id;
                return html`<button type="button" key=${tpl.id} class=${"aps-tpl-card" + (isSel ? " is-selected" : "")} disabled=${!!busy} onClick=${() => patchMobileUi({ templateId: tpl.id }, "tpl-" + tpl.id)}>
                  <div class="aps-tpl-wire" data-wire=${tpl.id}>
                    <span class="aps-tpl-wire-orb" aria-hidden="true"></span>
                    <div class="aps-tpl-wire-bars"><span></span><span></span></div>
                  </div>
                  <div class="aps-tpl-title-row">
                    <b>${tpl.name}</b>
                    ${isSel ? html`<span class="fs-badge ok">Seçili</span>` : isRec ? html`<span class="fs-badge info">Önerilen</span>` : ""}
                  </div>
                  <p class="aps-tpl-desc">${tpl.tagline}</p>
                </button>`;
              })}
            </div>
          </div>

          <div class="aps-card">
            <div class="aps-card-head">
              <h3>2. Ajanla Canlı Arayüz Evrimi & Görünüm Ayarı</h3>
            </div>
            <div class="aps-toggle-grid">
              <div class="aps-seg" role="group" aria-label="Yüzey teması">
                <button type="button" class=${"aps-seg-btn" + (ui.surfaceTheme === "dark" ? " is-active" : "")} onClick=${() => patchMobileUi({ surfaceTheme: "dark" })}>Koyu Gece</button>
                <button type="button" class=${"aps-seg-btn" + (ui.surfaceTheme === "light" ? " is-active" : "")} onClick=${() => patchMobileUi({ surfaceTheme: "light" })}>Aydınlık Gündüz</button>
              </div>
              <div class="aps-seg" role="group" aria-label="Kart yoğunluğu">
                <button type="button" class=${"aps-seg-btn" + (ui.density === "ferah" ? " is-active" : "")} onClick=${() => patchMobileUi({ density: "ferah" })}>Ferah</button>
                <button type="button" class=${"aps-seg-btn" + (ui.density === "kompakt" ? " is-active" : "")} onClick=${() => patchMobileUi({ density: "kompakt" })}>Kompakt</button>
              </div>
              <div class="aps-seg" role="group" aria-label="3B Küre görünümü">
                <button type="button" class=${"aps-seg-btn" + (ui.showOrb ? " is-active" : "")} onClick=${() => patchMobileUi({ showOrb: true })}>Küre Açık</button>
                <button type="button" class=${"aps-seg-btn" + (!ui.showOrb ? " is-active" : "")} onClick=${() => patchMobileUi({ showOrb: false })}>Küre Gizli</button>
              </div>
            </div>

            <form class="aps-evolve-form" onSubmit=${submitEvolve}>
              <input aria-label="Telefon arayüzünü doğal dille geliştir" value=${evolveDraft} onInput=${(e) => setEvolveDraft(e.target.value)} placeholder="Örn: Gündüz sade yap ve Hızlı Tahsilat düğmesi ekle…"/>
              <button type="submit" class="fs-btn primary" disabled=${busy === "evolve" || !evolveDraft.trim()}>Arayüzü Uygula</button>
            </form>

            <div class="aps-chip-row" aria-label="Hazır arayüz geliştirme komutları">
              ${[
                "Gündüz sade yap",
                "Hızlı Tahsilat düğmesi ekle",
                "Komuta kartına geç ve kompakt yap"
              ].map((cmd) => html`<button type="button" key=${cmd} class="aps-chip" onClick=${() => patchMobileUi({ command: cmd }, "chip")}>${cmd}</button>`)}
            </div>
          </div>

          <div class="aps-card">
            <div class="aps-card-head">
              <h3>3. Cep Telefonuna Kur, İndir & Canlıya Bağla</h3>
              <span class="fs-badge info">${agent.cloudActive === false ? "Bulut Duraklatıldı" : "7/24 Bulut Bağlı"}</span>
            </div>
            <div class="aps-package-row">
              ${qrUrl && html`<div class="aps-qr-box"><img src=${qrUrl} alt="Telefon kurulum QR kodu"/></div>`}
              <div class="aps-actions-row">
                <button type="button" class="fs-btn primary" disabled=${!bundle?.standaloneHtml} onClick=${() => downloadAgentHtml(agent.name, bundle.standaloneHtml, toast)}>
                  <${Icon} n="download" s=${15}/> Telefon Uygulamasını İndir (.html)
                </button>
                <button type="button" class="fs-btn" onClick=${() => { location.hash = `#dot-fabrika?agent=${encodeURIComponent(agent.id)}&kaynak=pwa`; }}>
                  <${Icon} n="phone" s=${15}/> Tam Ekran Mobil Modu Dene
                </button>
                ${bundle?.pwaUrl && html`<button type="button" class="fs-btn" onClick=${async () => {
                  try { await navigator.clipboard.writeText(bundle.pwaUrl); toast?.("Mobil bağlantı kopyalandı"); } catch { toast?.(bundle.pwaUrl); }
                }}>PWA Bağlantısını Kopyala</button>`}
                <button type="button" class="fs-btn" onClick=${() => window.dispatchEvent(new CustomEvent("gm:dot-call", { detail: { panel: "call", source: "phone-studio" } }))}>
                  <${Icon} n="mic" s=${15}/> Gemini 4 Live İle Sürdür
                </button>
              </div>
            </div>
          </div>
        </div>

        <aside class="aps-phone-col" aria-label="Canlı Telefon Ekranı">
          <${MobilePhonePreview}
            agent=${agent}
            bundle=${bundle}
            catalog=${catalog}
            standalone=${false}
            onSpeak=${onSpeak}
            onGoTab=${onGoTab}/>
        </aside>
      </section>`;
    }

    return { BeginnerAutopilotBar, MobilePhonePreview, PhoneAppStudio };
  };
})(window);
