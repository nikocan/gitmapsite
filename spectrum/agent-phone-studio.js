/* Gitmapp v7.11.0 — Kişisel Ajan Telefon Uygulaması Stüdyosu (Android .apk + iOS .mobileconfig)
 * ve Telefonda Bağımsız Gemini Tarzı Sesli Asistan / Gmail Posta Arayüzü.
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

  const FALLBACK_MOBILE_TEMPLATES = [
    {
      id: "orb-ses",
      name: "Gemini Sesli Asistan",
      tagline: "Koyu Gemini arayüzü, canlı ses dalgası ve anında özet kartları.",
      surfaceTheme: "dark",
      density: "ferah",
      showOrb: true,
      showKpis: true,
      tabs: ["Asistan", "Posta", "Akış", "Bulut"],
      quickActions: [
        { label: "Bugünü Özetle", command: "Bugünkü e-postaları ve acil görevleri özetle" },
        { label: "Acil Mailler", command: "Bugünkü mailleri özetle" },
        { label: "Sesli Not Al", command: "Toplantı notu al: Günün öncelikli kararları" },
        { label: "KPI Durumu", command: "Durumu ölç ve KPI özetini ekrana getir" }
      ]
    },
    {
      id: "komuta-kart",
      name: "Yönetici & Finans Kartları",
      tagline: "Öncelikli Gmail özetleri, KPI şeridi ve hızlı onay akışı.",
      surfaceTheme: "dark",
      density: "kompakt",
      showOrb: false,
      showKpis: true,
      tabs: ["Asistan", "Posta", "Akış", "Bulut"],
      quickActions: [
        { label: "Nakit & KPI", command: "Gelir, gider ve KPI özetini çıkar" },
        { label: "Acil Postalar", command: "Bugünkü mailleri özetle" },
        { label: "Onay Bekleyenler", command: "Durumu ölç ve KPI özetini ekrana getir" },
        { label: "Teklif Hazırla", command: "Müşterilerim için hızlı mobil teklif sayfası yap" }
      ]
    },
    {
      id: "saha-hizli",
      name: "Saha & Hızlı Hareket",
      tagline: "Tek elle sesli komutlar, müşteri ziyaret notları ve hızlı işlemler.",
      surfaceTheme: "dark",
      density: "ferah",
      showOrb: true,
      showKpis: true,
      tabs: ["Asistan", "Posta", "Akış", "Bulut"],
      quickActions: [
        { label: "Ziyaret Notu", command: "Yeni müşteri ziyareti ve teklif notu ekle" },
        { label: "Sorun Çöz", command: "Stok ve teslimat gecikmesi sorunu yaşıyorum, çözüm kur" },
        { label: "Günü Özetle", command: "Bugünkü tüm saha hareketlerini özetle" },
        { label: "Posta Tara", command: "Bugünkü mailleri özetle" }
      ]
    },
    {
      id: "vitrin-kreator",
      name: "Müşteri & Vitrin Akışı",
      tagline: "Onaylı sayfa yayını, müşteri talepleri ve akıllı asistan yanıtları.",
      surfaceTheme: "dark",
      density: "ferah",
      showOrb: true,
      showKpis: false,
      tabs: ["Asistan", "Posta", "Akış", "Bulut"],
      quickActions: [
        { label: "Web Taslağı Yap", command: "Müşterilerim için mobil web sayfası yap" },
        { label: "Mailleri Özetle", command: "Bugünkü mailleri özetle" },
        { label: "Yeni Talep Notu", command: "Yeni müşteri vitrini kaydı ekle" }
      ]
    },
    {
      id: "gunduz-sade",
      name: "Aydınlık Gemini Sade",
      tagline: "Beyaz zemin üzerinde ferah okuma, yüksek kontrast ve sıfır karmaşa.",
      surfaceTheme: "light",
      density: "ferah",
      showOrb: true,
      showKpis: true,
      tabs: ["Asistan", "Posta", "Akış", "Bulut"],
      quickActions: [
        { label: "Ne Yapabilirsin?", command: "Bana bugün nasıl yardımcı olabileceğini özetle" },
        { label: "Maillerimi Oku", command: "Bugünkü mailleri özetle" },
        { label: "Hatırlatma Kur", command: "Toplantı notu al: Yarın sabah 09:00 brifing" },
        { label: "Hızlı Kayıt", command: "Yeni müşteri talebi notu ekle" }
      ]
    }
  ];

  root.GitmappAgentPhoneStudio = function ({ React, html, Icon, api, toast }) {
    const { useState, useEffect, useMemo, useRef } = React;

    function normalizeUiClient(agent, catalog) {
      const tpls = (catalog?.mobileUiTemplates?.length ? catalog.mobileUiTemplates : FALLBACK_MOBILE_TEMPLATES);
      const raw = agent?.mobileUi || {};
      const tpl = tpls.find((t) => t.id === raw.templateId) || tpls[0];
      return {
        templateId: tpl.id,
        templateName: raw.templateName || tpl.name,
        surfaceTheme: raw.surfaceTheme === "light" || raw.surfaceTheme === "dark" ? raw.surfaceTheme : tpl.surfaceTheme,
        density: raw.density === "kompakt" || raw.density === "ferah" ? raw.density : tpl.density,
        greeting: raw.greeting || `${agent?.name || "Kişisel Asistanım"} hazır.`,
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
        "Maillerimi Gmail gibi özetle, müşteri randevusu & gelir takibi yap",
        "Saha satış, teklif ve sesli günlük not asistanı kur",
        "Günlük brifing, onaylı aksiyon ve öncelikli posta asistanı kur"
      ];

      const submitAutopilot = async (e) => {
        e?.preventDefault?.();
        const text = goal.trim() || STARTERS[0];
        if (!auth?.user) {
          openAuth?.("Tek tıkla kişisel ajan uygulamanı kurmak için giriş yap.");
          return;
        }
        setBusy(true);
        try {
          const res = await api("POST", "/api/dot-factory/autopilot", { goal: text });
          setGoal("");
          toast?.(`${res?.agent?.name || "Kişisel ajan"} Android APK & iOS kurulum paketiyle hazır!`);
          await onCreated?.(res.agent, res.mobileBundle);
        } catch (err) {
          toast?.(err.message || "Kurulum tamamlanamadı");
        } finally {
          setBusy(false);
        }
      };

      return html`<section class="aps-autopilot-bar" aria-label="Tek Adımda Telefon Uygulaması Kurulumu">
        <div class="aps-autopilot-head">
          <div>
            <h2>Tek Cümleyle Kur: Bağımsız Gemini Tarzı Kişisel Asistan (Android APK & iOS)</h2>
            <p class="aps-autopilot-sub">Ajanının ne yapacağını yaz veya sesle söyle. Gitmapp'ten tamamen bağımsız, sade Gemini tarzı sesli + Gmail posta destekli telefon uygulaman anında indirmeye hazır olur.</p>
          </div>
          <button type="button" class="fs-btn" onClick=${() => window.dispatchEvent(new CustomEvent("gm:dot-call", { detail: { panel: "call", source: "autopilot" } }))}>
            <${Icon} n="mic" s=${15}/> Gemini 4 Live ile Sesli Kur
          </button>
        </div>

        <form class="aps-autopilot-form" onSubmit=${submitAutopilot}>
          <input aria-label="Kişisel ajanın ne iş yapsın?" value=${goal} onInput=${(e) => setGoal(e.target.value)} placeholder="Örn: Gelen mailleri özetle, müşteri işlerimi ve günlük notlarımı sesli yönet…"/>
          <button type="submit" class="fs-btn primary" disabled=${busy}>
            <${Icon} n="sparkles" s=${15}/> ${busy ? "Kuruluyor…" : "Tek Seferde Kur"}
          </button>
        </form>

        <div class="aps-chip-row" aria-label="Örnek başlangıç hedefleri">
          ${STARTERS.map((s) => html`<button type="button" key=${s} class="aps-chip" onClick=${() => setGoal(s)}>${s}</button>`)}
        </div>
      </section>`;
    }

    function GmailPreviewRow({ msg, onOpen, onArchive, onSummarize, onStar }) {
      const [dragX, setDragX] = useState(0);
      const swipeRef = useRef({ active: false, sx: 0, sy: 0, moved: false });

      return html`<div class="gm-mail-swipe">
        <div class="gm-mail-bg" aria-hidden="true">
          <span class="gm-bg-r">Özetle</span>
          <span class="gm-bg-l">Arşivle</span>
        </div>
        <div
          class=${"gm-mail-row" + (msg.unread ? " is-unread" : "")}
          role="button"
          tabindex="0"
          style=${dragX ? { transform: `translate3d(${dragX}px,0,0)`, transition: "none" } : undefined}
          onPointerDown=${(e) => {
            if (e.target.closest(".gm-mail-star")) return;
            swipeRef.current = { active: true, sx: e.clientX, sy: e.clientY, moved: false };
          }}
          onPointerMove=${(e) => {
            const st = swipeRef.current;
            if (!st.active) return;
            const dx = e.clientX - st.sx;
            const dy = e.clientY - st.sy;
            if (!st.moved && Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 10) {
              st.active = false;
              setDragX(0);
              return;
            }
            if (Math.abs(dx) > 8) {
              st.moved = true;
              setDragX(Math.max(-120, Math.min(120, dx)));
            }
          }}
          onPointerUp=${() => {
            const st = swipeRef.current;
            if (!st.active) return;
            const finalDx = dragX;
            st.active = false;
            setDragX(0);
            if (finalDx <= -68) onArchive?.(msg);
            else if (finalDx >= 68) onSummarize?.(msg);
            else if (!st.moved) onOpen?.(msg);
          }}
          onPointerCancel=${() => { swipeRef.current.active = false; setDragX(0); }}
          onKeyDown=${(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen?.(msg); } }}>
          <span class="gm-mail-av" style=${{ background: msg.avatarColor || "#8AB4F8" }} aria-hidden="true">${msg.fromInitial || "G"}</span>
          <div class="gm-mail-body">
            <div class="gm-mail-top">
              <span class="gm-mail-sender">${msg.fromDisplay || msg.from || "Gönderen"}</span>
              <span class="gm-mail-time">${msg.timeLabel || ""}</span>
            </div>
            <div class="gm-mail-subj">${msg.subject || ""}</div>
            <div class="gm-mail-snip">${msg.snippet || ""}</div>
          </div>
          <button
            type="button"
            class=${"gm-mail-star" + (msg.starred ? " is-star" : "")}
            aria-label=${msg.starred ? "Yıldızı kaldır" : "Yıldız ekle"}
            onClick=${(e) => { e.stopPropagation(); onStar?.(msg); }}>
            ${msg.starred ? "★" : "☆"}
          </button>
        </div>
      </div>`;
    }

    function MobilePhonePreview({ agent, catalog, standalone = false, onSpeak }) {
      const ui = useMemo(() => normalizeUiClient(agent, catalog), [agent, catalog]);
      const [viewIdx, setViewIdx] = useState(0); // 0: Asistan, 1: Posta, 2: Akış
      const [mailFilter, setMailFilter] = useState("all");
      const [homeData, setHomeData] = useState(null);
      const [draft, setDraft] = useState("");
      const [liveActive, setLiveActive] = useState(false);
      const [liveStatus, setLiveStatus] = useState("Gemini Live dinliyor… Konuş veya yaz");
      const [sheet, setSheet] = useState(null);
      const pagerSwipeRef = useRef({ active: false, sx: 0, sy: 0 });
      const speechRecRef = useRef(null);

      const loadHome = async () => {
        if (!agent?.id) { setHomeData(null); return; }
        try {
          const res = await api("GET", `/api/dot-factory/mobile/${encodeURIComponent(agent.id)}/home`);
          if (res) setHomeData(res);
        } catch {}
      };

      useEffect(() => {
        loadHome();
      }, [agent?.id, agent?.updated]);

      const derivedTurnsCards = useMemo(() => {
        if (homeData?.cards?.length) return homeData.cards;
        const turns = [...(agent?.turns || [])].reverse().filter((t) => t.role === "dot");
        if (!turns.length) {
          return [{
            id: "welcome",
            badge: "Sesli Asistan",
            title: `${agent?.name || "Kişisel Asistan"} Hazır`,
            subtitle: ui.greeting,
            kpis: [
              { label: "Okunmamış", value: String(homeData?.mail?.unreadCount || 0) },
              { label: "Bekleyen Onay", value: String(homeData?.approvals?.length || 0) },
              { label: "Bulut 7/24", value: agent?.cloudActive === false ? "Pasif" : "Aktif" }
            ]
          }];
        }
        return turns.slice(0, 4).map((t) => ({
          id: "turn-" + t.id,
          badge: t.a2ui?.badge || "Yanıt",
          title: t.a2ui?.title || agent?.name || "Yanıt",
          subtitle: t.a2ui?.subtitle || t.text,
          kpis: t.a2ui?.kpis || [],
          items: t.a2ui?.items || []
        }));
      }, [homeData, agent?.turns, agent?.name, agent?.cloudActive, ui.greeting]);

      const mails = homeData?.mail?.items || [];
      const unreadCount = homeData?.mail?.unreadCount ?? mails.filter((m) => m.unread).length;
      const filteredMails = mails.filter((m) => {
        if (mailFilter === "unread") return m.unread;
        if (mailFilter === "priority") return m.priority >= 2 || m.starred || m.category === "acil";
        return true;
      });

      const sendCommand = async (rawText, channel = "text") => {
        const text = String(rawText || draft || "").trim();
        if (!text) return;
        setDraft("");
        setSheet(null);
        if (agent?.id) {
          try {
            const res = await api("POST", `/api/dot-factory/mobile/${encodeURIComponent(agent.id)}/speak`, {
              message: text,
              channel
            });
            if (res?.home) setHomeData(res.home);
            if (res?.reply) setLiveStatus(res.reply);
            setViewIdx(0);
            return;
          } catch {}
        }
        await onSpeak?.(text);
        await loadHome();
      };

      const runMailAction = async (msg, action) => {
        if (!agent?.id || !msg?.id) return;
        try {
          const res = await api("POST", `/api/dot-factory/mobile/${encodeURIComponent(agent.id)}/mail/${encodeURIComponent(msg.id)}/action`, { action });
          if (res?.home) setHomeData(res.home);
          if (action === "archive") toast?.("E-posta arşivlendi");
          else if (action === "summarize" || action === "draft_reply") {
            setSheet({
              title: action === "draft_reply" ? "Yanıt Taslağı Hazır" : msg.subject,
              meta: msg.fromDisplay,
              body: res?.reply || msg.summary || msg.body,
              msg
            });
          }
        } catch (err) {
          toast?.(err.message);
        }
      };

      const openMailSheet = (msg) => {
        if (msg.unread) void runMailAction(msg, "read");
        setSheet({
          title: msg.subject,
          meta: `${msg.fromDisplay}${msg.timeLabel ? " · " + msg.timeLabel : ""}`,
          body: msg.body || msg.summary || msg.snippet,
          msg
        });
      };

      const stopVoice = () => {
        setLiveActive(false);
        try { speechRecRef.current?.abort?.(); } catch {}
        speechRecRef.current = null;
      };

      const toggleVoice = async () => {
        if (liveActive) { stopVoice(); return; }
        setLiveActive(true);
        setLiveStatus("Gemini 4 Live bağlanıyor…");
        if (agent?.id) {
          api("POST", `/api/dot-factory/mobile/${encodeURIComponent(agent.id)}/live-token`, {}).then(() => {
            setLiveStatus("Gemini 4 Live aktif · Konuş veya yaz");
          }).catch(() => {
            setLiveStatus("Sesli mod hazır · Konuş veya yaz");
          });
        } else {
          setLiveStatus("Sesli mod hazır · Konuş veya yaz");
        }
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SR) {
          try {
            const rec = new SR();
            rec.lang = "tr-TR";
            rec.interimResults = true;
            rec.onresult = (ev) => {
              let fin = "", interim = "";
              for (let i = ev.resultIndex; i < ev.results.length; i++) {
                if (ev.results[i].isFinal) fin += ev.results[i][0].transcript + " ";
                else interim += ev.results[i][0].transcript;
              }
              if (interim.trim()) setLiveStatus("Duyuyorum: " + interim.trim());
              if (fin.trim()) void sendCommand(fin.trim(), "voice");
            };
            speechRecRef.current = rec;
            rec.start();
          } catch {}
        }
      };

      const quickPrompts = (ui.quickActions || []).slice(0, 4);

      const screenContent = html`<div class="gm-mob-screen" data-spectrum-owned="1" data-ui-template=${ui.templateId} data-surface-theme=${ui.surfaceTheme}>
        <header class="gm-mob-head">
          <div class="gm-mob-brand">
            <span class="gm-mob-spark" aria-hidden="true">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" fill="#8AB4F8"/></svg>
            </span>
            <div class="gm-mob-title">
              <div class="gm-mob-title-row">
                <b>${agent?.name || "Kişisel Asistan"}</b>
                <span class="gm-mob-dot" title="7/24 Aktif"></span>
              </div>
            </div>
          </div>
          <nav class="gm-mob-seg" role="tablist" aria-label="Asistan görünümleri">
            <button type="button" role="tab" aria-selected=${viewIdx === 0} class=${"gm-mob-seg-btn" + (viewIdx === 0 ? " is-active" : "")} onClick=${() => setViewIdx(0)}>Asistan</button>
            <button type="button" role="tab" aria-selected=${viewIdx === 1} class=${"gm-mob-seg-btn" + (viewIdx === 1 ? " is-active" : "")} onClick=${() => setViewIdx(1)}>
              Posta ${unreadCount > 0 && html`<span class="gm-mob-badge">${unreadCount}</span>`}
            </button>
            <button type="button" role="tab" aria-selected=${viewIdx === 2} class=${"gm-mob-seg-btn" + (viewIdx === 2 ? " is-active" : "")} onClick=${() => setViewIdx(2)}>Akış</button>
          </nav>
        </header>

        <div class="gm-mob-pager"
          onPointerDown=${(e) => {
            if (e.target.closest(".gm-mail-swipe") || e.target.closest(".gm-mob-chips")) {
              pagerSwipeRef.current.active = false;
              return;
            }
            pagerSwipeRef.current = { active: true, sx: e.clientX, sy: e.clientY };
          }}
          onPointerUp=${(e) => {
            const st = pagerSwipeRef.current;
            if (!st.active) return;
            st.active = false;
            const dx = e.clientX - st.sx;
            const dy = e.clientY - st.sy;
            if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.4) {
              setViewIdx((cur) => Math.max(0, Math.min(2, cur + (dx < 0 ? 1 : -1))));
            }
          }}>
          <div class="gm-mob-track" style=${{ transform: `translate3d(-${viewIdx * 33.3333}%, 0, 0)` }}>
            <section class="gm-mob-pane" aria-label="Asistan">
              <div class="gm-mob-hero">
                <h4>${ui.greeting}</h4>
                <p>Sesle veya tek dokunuşla günlük işlerini ve postalarını yönet.</p>
              </div>

              <div class="gm-mob-chips" aria-label="Hızlı sesli komutlar">
                ${quickPrompts.map((qa) => html`<button type="button" key=${qa.label} class="gm-mob-chip" onClick=${() => sendCommand(qa.command, "text")}>${qa.label}</button>`)}
              </div>

              ${(homeData?.approvals || []).map((ap) => html`<article key=${ap.id} class="gm-mob-card">
                <div class="gm-mob-card-head">
                  <b>${ap.summary}</b>
                  <span class="gm-mob-tag">İnsan Onayı</span>
                </div>
                <p class="gm-mob-prose">Açık onayın olmadan işlem yürütülmez.</p>
                <div class="gm-mob-btn-row">
                  <button type="button" class="gm-mob-pill-btn good" onClick=${async () => {
                    await api("POST", `/api/dot-factory/mobile/${encodeURIComponent(agent.id)}/approvals/${encodeURIComponent(ap.id)}/decide`, { approve: true });
                    toast?.("Onaylandı");
                    await loadHome();
                  }}>Onayla</button>
                  <button type="button" class="gm-mob-pill-btn" onClick=${async () => {
                    await api("POST", `/api/dot-factory/mobile/${encodeURIComponent(agent.id)}/approvals/${encodeURIComponent(ap.id)}/decide`, { approve: false });
                    toast?.("İptal edildi");
                    await loadHome();
                  }}>Reddet</button>
                </div>
              </article>`)}

              ${mails.length > 0 && html`<article class="gm-mob-card">
                <div class="gm-mob-card-head">
                  <b>Gelen Kutusu (Gmail)</b>
                  <button type="button" class="gm-mob-pill-btn" style=${{ minHeight: "36px", padding: "6px 12px", fontSize: "11px" }} onClick=${() => setViewIdx(1)}>Tümünü Aç</button>
                </div>
                <div class="gm-mail-list">
                  ${mails.slice(0, 3).map((m) => html`<${GmailPreviewRow}
                    key=${m.id}
                    msg=${m}
                    onOpen=${openMailSheet}
                    onArchive=${(msg) => runMailAction(msg, "archive")}
                    onSummarize=${(msg) => runMailAction(msg, "summarize")}
                    onStar=${(msg) => runMailAction(msg, "star")}/>`)}
                </div>
              </article>`}

              ${derivedTurnsCards.map((c) => html`<article key=${c.id} class="gm-mob-card">
                <div class="gm-mob-card-head">
                  <b>${c.title}</b>
                  ${c.badge && html`<span class="gm-mob-tag">${c.badge}</span>`}
                </div>
                ${c.subtitle && html`<p class="gm-mob-prose">${c.subtitle}</p>`}
                ${Array.isArray(c.kpis) && c.kpis.length > 0 && html`<div class="gm-mob-kpis">
                  ${c.kpis.slice(0, 3).map((k, idx) => html`<div key=${idx} class="gm-mob-kpi"><small>${k.label}</small><strong>${k.value}</strong></div>`)}
                </div>`}
                ${Array.isArray(c.items) && c.items.length > 0 && html`<div class="gm-mob-items">
                  ${c.items.slice(0, 4).map((it, idx) => html`<div key=${idx} class="gm-mob-item">
                    <div><b>${it.title}</b>${it.subtitle && html`<small>${it.subtitle}</small>`}</div>
                    ${it.badge && html`<span class="gm-mob-tag good">${it.badge}</span>`}
                  </div>`)}
                </div>`}
              </article>`)}
            </section>

            <section class="gm-mob-pane" aria-label="Posta">
              <div class="gm-mail-filters" role="group" aria-label="Posta süzgeci">
                ${[["all", "Tümü"], ["unread", "Okunmamış"], ["priority", "Öncelikli"]].map(([k, lbl]) => html`
                  <button type="button" key=${k} class=${"gm-mail-flt" + (mailFilter === k ? " is-on" : "")} onClick=${() => setMailFilter(k)}>${lbl}</button>
                `)}
              </div>
              ${filteredMails.length ? html`<div class="gm-mail-list">
                ${filteredMails.map((m) => html`<${GmailPreviewRow}
                  key=${m.id}
                  msg=${m}
                  onOpen=${openMailSheet}
                  onArchive=${(msg) => runMailAction(msg, "archive")}
                  onSummarize=${(msg) => runMailAction(msg, "summarize")}
                  onStar=${(msg) => runMailAction(msg, "star")}/>`)}
              </div>` : html`<article class="gm-mob-card">
                <div class="gm-mob-card-head"><b>Gelen Kutusu Temiz</b><span class="gm-mob-tag">Posta</span></div>
                <p class="gm-mob-prose">Asistana “Maillerimi özetle” diyerek ya da Gmail / IMAP bağlayarak postalarını burada Gmail düzeninde yönetebilirsin.</p>
              </article>`}
            </section>

            <section class="gm-mob-pane" aria-label="Akış">
              <article class="gm-mob-card">
                <div class="gm-mob-card-head">
                  <b>Arka Plan Otomasyonu</b>
                  <span class="gm-mob-tag good">${agent?.cloudActive === false ? "Duraklatıldı" : "7/24 Aktif"}</span>
                </div>
                <p class="gm-mob-prose">Uygulama kapalıyken bile acil e-postalar, günlük brifingler ve hatırlatmalar arka planda hazırlanır.</p>
                <div class="gm-mob-kpis">
                  <div class="gm-mob-kpi"><small>Okunmamış</small><strong>${unreadCount}</strong></div>
                  <div class="gm-mob-kpi"><small>Onay</small><strong>${homeData?.approvals?.length || 0}</strong></div>
                  <div class="gm-mob-kpi"><small>Akış</small><strong>${(homeData?.feed || []).length}</strong></div>
                </div>
                ${(homeData?.feed || []).length > 0 && html`<div class="gm-mob-items">
                  ${homeData.feed.slice(0, 5).map((ev, i) => html`<div key=${i} class="gm-mob-item">
                    <div><b>${ev.title}</b><small>${ev.subtitle}</small></div>
                    <span class="gm-mob-tag">${ev.badge}</span>
                  </div>`)}
                </div>`}
              </article>
            </section>
          </div>
        </div>

        <footer class="gm-mob-dock">
          ${liveActive && html`<div class="gm-live-wave-bar" role="status">
            <div class="gm-wave-bars" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
            <span style=${{ flex: 1, minWidth: 0, fontSize: "12px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>${liveStatus}</span>
            <button type="button" class="gm-mob-pill-btn pri" style=${{ minHeight: "36px", padding: "6px 12px", fontSize: "11px" }} onClick=${stopVoice}>Bitir</button>
          </div>`}
          <form class="gm-mob-composer" onSubmit=${(e) => { e.preventDefault(); void sendCommand(draft, "text"); }}>
            <button type="button" class="gm-mob-ico" aria-label="Hızlı işlemler" onClick=${() => setSheet({
              title: "Hızlı Komutlar",
              meta: agent?.name || "Kişisel Asistan",
              body: "Tek dokunuşla çalıştırmak istediğin işlemi seç:",
              isQuickMenu: true
            })}>
              <${Icon} n="plus" s=${17}/>
            </button>
            <input aria-label="Asistana yaz" value=${draft} onInput=${(e) => setDraft(e.target.value)} placeholder="Konuş veya bir şey iste…"/>
            ${draft.trim() && html`<button type="submit" class="gm-mob-ico is-send" aria-label="Gönder"><${Icon} n="arrowUp" s=${16}/></button>`}
            <button type="button" class=${"gm-mob-ico is-live" + (liveActive ? " on" : "")} aria-label="Canlı sesli konuşmayı başlat" aria-pressed=${liveActive} onClick=${toggleVoice}>
              <${Icon} n="mic" s=${16}/>
            </button>
          </form>
        </footer>

        ${sheet && html`<div class="gm-mob-sheet-bg" role="dialog" aria-modal="true" onClick=${(e) => { if (e.target === e.currentTarget) setSheet(null); }}>
          <div class="gm-mob-sheet">
            <div class="gm-mob-grab" aria-hidden="true"></div>
            <h4>${sheet.title}</h4>
            <small>${sheet.meta}</small>
            <p>${sheet.body}</p>
            ${sheet.isQuickMenu ? html`<div class="gm-mob-btn-row">
              <button type="button" class="gm-mob-pill-btn pri" onClick=${() => sendCommand("Bugünkü durumu ve görevleri özetle", "text")}>Günü Özetle</button>
              <button type="button" class="gm-mob-pill-btn" onClick=${() => sendCommand("Bugünkü mailleri özetle", "text")}>Mailleri Özetle</button>
              <button type="button" class="gm-mob-pill-btn" onClick=${() => setSheet(null)}>Kapat</button>
            </div>` : sheet.msg ? html`<div class="gm-mob-btn-row">
              <button type="button" class="gm-mob-pill-btn pri" onClick=${() => runMailAction(sheet.msg, "draft_reply")}>Yanıt Taslağı</button>
              <button type="button" class="gm-mob-pill-btn good" onClick=${() => { setSheet(null); void runMailAction(sheet.msg, "archive"); }}>Arşivle</button>
              <button type="button" class="gm-mob-pill-btn" onClick=${() => setSheet(null)}>Kapat</button>
            </div>` : html`<div class="gm-mob-btn-row">
              <button type="button" class="gm-mob-pill-btn" onClick=${() => setSheet(null)}>Kapat</button>
            </div>`}
          </div>
        </div>`}
      </div>`;

      if (standalone) {
        return html`<main class="aps-standalone-root" aria-label="Kişisel Asistan Telefon Uygulaması">${screenContent}</main>`;
      }
      return html`<div class="aps-phone-bezel" aria-label="Canlı Gemini Telefon Ekranı Önizlemesi">${screenContent}</div>`;
    }

    function PhoneAppStudio({ agent, catalog, auth, openAuth, onReloadAgent, onSpeak }) {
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
          <h3 style=${{ margin: "0 0 6px" }}>Telefon Uygulaması Paketleme İçin Giriş Yap</h3>
          <p class="aps-autopilot-sub">Android APK, iPhone Profili ve Gemini Live sesli asistanını telefonuna indir.</p>
          <div><button type="button" class="fs-btn primary" onClick=${() => openAuth?.("Telefon uygulaması stüdyosu için giriş yap.")}>Giriş Yap / Başla</button></div>
        </div>`;
      }

      if (!agent) {
        return html`<div class="aps-card" style=${{ textAlign: "center", padding: "24px" }}>
          <h3 style=${{ margin: "0 0 6px" }}>Henüz Seçili Kişisel Ajanın Yok</h3>
          <p class="aps-autopilot-sub">Yukarıdaki “Tek Seferde Kur” kutusuna tek cümle yaz; Android APK ve iPhone uygulaması anında oluşturulsun.</p>
        </div>`;
      }

      const tpls = (catalog?.mobileUiTemplates?.length ? catalog.mobileUiTemplates : FALLBACK_MOBILE_TEMPLATES);
      const ui = normalizeUiClient(agent, catalog);
      const qrUrl = svgToDataUrl(bundle?.qrSvg || "");

      const patchMobileUi = async (payload, labelBusy = "save") => {
        setBusy(labelBusy);
        try {
          const res = await api("PATCH", `/api/dot-factory/agents/${agent.id}/mobile-ui`, payload);
          toast?.(res?.note || "Telefon görünümü güncellendi");
          await onReloadAgent?.(agent.id);
          await refreshBundle();
        } catch (err) {
          toast?.(err.message || "Güncellenemedi");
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

      const revokeDevices = async () => {
        setBusy("revoke");
        try {
          await api("POST", `/api/dot-factory/agents/${agent.id}/device-tokens/revoke`, {});
          toast?.("Eski telefon bağlantıları iptal edildi, yeni bağlantılar oluşturuldu.");
          await refreshBundle();
        } catch (err) {
          toast?.(err.message || "Bağlantı yenilenemedi");
        } finally {
          setBusy("");
        }
      };

      const recommendedId = agent?.recommendedMobileUiTemplateId || ui.templateId;
      const pkgAndroid = bundle?.packages?.android;
      const pkgIos = bundle?.packages?.ios;
      const pkgStore = bundle?.packages?.store;

      return html`<section class="aps-studio-grid" aria-label="Android APK & iOS Uygulama Paketleme Stüdyosu">
        <div class="aps-controls-col">
          <div class="aps-card">
            <div class="aps-card-head">
              <h3>1. Android (.apk) & iPhone (.mobileconfig) Olarak İndir ve Kur</h3>
              <span class="fs-badge info">${agent.cloudActive === false ? "Bulut Duraklatıldı" : "7/24 Bulut Bağlı"}</span>
            </div>
            <p class="aps-autopilot-sub">Telefonuna HTML dosyası değil, doğrudan kurulabilen imzalı Android APK ve iPhone Ana Ekran Uygulaması profili indir. Telefonda açılan ekranda Gitmapp arayüzü bulunmaz; saf Gemini tarzı sesli asistan ve Gmail düzeninde gelen kutusu çalışır.</p>

            <div class="aps-package-row">
              ${qrUrl && html`<div class="aps-qr-box"><img src=${qrUrl} alt="Telefon uygulama kurulum QR kodu"/></div>`}
              <div class="aps-pkg-stack">
                <div class="aps-actions-row">
                  ${pkgAndroid?.downloadUrl && html`<a
                    class="fs-btn primary"
                    href=${pkgAndroid.downloadUrl}
                    download=${pkgAndroid.filename || "kisisel-ajan.apk"}>
                    <${Icon} n="download" s=${15}/> Android Uygulamasını İndir (.apk)
                  </a>`}
                  ${pkgIos?.downloadUrl && html`<a
                    class="fs-btn primary"
                    href=${pkgIos.downloadUrl}
                    download=${pkgIos.filename || "kisisel-ajan-ios.mobileconfig"}>
                    <${Icon} n="phone" s=${15}/> iPhone / iPad Profili (.mobileconfig)
                  </a>`}
                  ${bundle?.standaloneAppUrl && html`<a
                    class="fs-btn"
                    href=${bundle.standaloneAppUrl}
                    target="_blank"
                    rel="noopener noreferrer">
                    <${Icon} n="external" s=${15}/> Tam Ekran Uygulamayı Aç
                  </a>`}
                  ${pkgStore?.downloadUrl && html`<a
                    class="fs-btn"
                    href=${pkgStore.downloadUrl}
                    download=${pkgStore.filename || "kisisel-ajan-capacitor.zip"}>
                    <${Icon} n="layers" s=${15}/> Mağaza Projesi (Capacitor .zip)
                  </a>`}
                  <button type="button" class="fs-btn" disabled=${busy === "revoke"} onClick=${revokeDevices}>
                    <${Icon} n="shield" s=${15}/> Cihaz Erişimini Yenile
                  </button>
                </div>

                <div class="aps-install-hints">
                  <div class="aps-install-hint">
                    <b>Android (APK)</b>
                    <span>İmzalı .apk dosyasını indirip yükle; mikrofon izni verip sesli kullan.</span>
                  </div>
                  <div class="aps-install-hint">
                    <b>iPhone / iPad (iOS)</b>
                    <span>Safari'de .mobileconfig indir › Ayarlar › İndirilen Profil'den ana ekrana ekle.</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="aps-card">
            <div class="aps-card-head">
              <h3>2. Sesli Asistan Yüzeyi Seçimi (Gemini Tarzı)</h3>
              <span class="fs-badge ok">Aktif: ${ui.templateName}</span>
            </div>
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
              <h3>3. Kişiselleştir & Gemini 4 Live İle Şekillendir</h3>
            </div>
            <div class="aps-toggle-grid">
              <div class="aps-seg" role="group" aria-label="Yüzey teması">
                <button type="button" class=${"aps-seg-btn" + (ui.surfaceTheme === "dark" ? " is-active" : "")} onClick=${() => patchMobileUi({ surfaceTheme: "dark" })}>Gemini Koyu</button>
                <button type="button" class=${"aps-seg-btn" + (ui.surfaceTheme === "light" ? " is-active" : "")} onClick=${() => patchMobileUi({ surfaceTheme: "light" })}>Gemini Aydınlık</button>
              </div>
              <div class="aps-seg" role="group" aria-label="Kart yoğunluğu">
                <button type="button" class=${"aps-seg-btn" + (ui.density === "ferah" ? " is-active" : "")} onClick=${() => patchMobileUi({ density: "ferah" })}>Ferah</button>
                <button type="button" class=${"aps-seg-btn" + (ui.density === "kompakt" ? " is-active" : "")} onClick=${() => patchMobileUi({ density: "kompakt" })}>Kompakt</button>
              </div>
            </div>

            <form class="aps-evolve-form" onSubmit=${submitEvolve}>
              <input aria-label="Telefon arayüzünü doğal dille geliştir" value=${evolveDraft} onInput=${(e) => setEvolveDraft(e.target.value)} placeholder="Örn: Gündüz sade yap veya Hızlı Özet kısayolu ekle…"/>
              <button type="submit" class="fs-btn primary" disabled=${busy === "evolve" || !evolveDraft.trim()}>Uygula</button>
            </form>

            <div class="aps-chip-row" aria-label="Hazır sesli tercihler">
              ${[
                "Gündüz sade yap",
                "Hızlı Tahsilat düğmesi ekle",
                "Komuta kartına geç ve kompakt yap"
              ].map((cmd) => html`<button type="button" key=${cmd} class="aps-chip" onClick=${() => patchMobileUi({ command: cmd }, "chip")}>${cmd}</button>`)}
            </div>
          </div>
        </div>

        <aside class="aps-phone-col" aria-label="Canlı Gemini Telefon Önizlemesi">
          <${MobilePhonePreview}
            agent=${agent}
            catalog=${catalog}
            standalone=${false}
            onSpeak=${onSpeak}/>
        </aside>
      </section>`;
    }

    return { BeginnerAutopilotBar, MobilePhonePreview, PhoneAppStudio };
  };
})(window);
