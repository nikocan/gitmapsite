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

  const FALLBACK_COLOR_PALETTES = [
    { id: "okyanus", name: "Okyanus & Mercan", accent: "#06b6d4", accent2: "#2563eb", accent3: "#ff6b4a", swatches: ["#06b6d4", "#2563eb", "#ff6b4a"] },
    { id: "gunes", name: "Güneş & Kehribar", accent: "#f59e0b", accent2: "#f97316", accent3: "#fb7185", swatches: ["#f59e0b", "#f97316", "#fb7185"] },
    { id: "zumrut", name: "Zümrüt & Safir", accent: "#10b981", accent2: "#0ea5e9", accent3: "#f59e0b", swatches: ["#10b981", "#0ea5e9", "#f59e0b"] },
    { id: "kuzey", name: "Kuzey Işığı", accent: "#38bdf8", accent2: "#14b8a6", accent3: "#3b82f6", swatches: ["#38bdf8", "#14b8a6", "#3b82f6"] },
    { id: "mercan", name: "Mercan & Gün Batımı", accent: "#f43f5e", accent2: "#fb923c", accent3: "#06b6d4", swatches: ["#f43f5e", "#fb923c", "#06b6d4"] },
    { id: "gunduz", name: "Ferah Gündüz", accent: "#0284c7", accent2: "#059669", accent3: "#ea580c", swatches: ["#0284c7", "#059669", "#ea580c"] }
  ];

  const FALLBACK_AI_MODELS = [
    { id: "auto", name: "Otomatik (Akıllı Yönlendirme)", shortName: "Otomatik", provider: "Gitmapp Router", badge: "Önerilen", summary: "Göreve göre en hızlı ve en doğru modeli seçer." },
    { id: "gemini-4-neon", name: "Gemini 4 Neon", shortName: "Gemini 4", provider: "Google", badge: "Canlı Ses", summary: "Düşük gecikmeli canlı sesli sohbet ve çoklu ortam." },
    { id: "gpt-6.3-astra", name: "GPT-6.3 Astra", shortName: "GPT-6.3", provider: "OpenAI", badge: "Derin Analiz", summary: "Karmaşık planlama, strateji ve tablo yorumlama." },
    { id: "claude-sonnet-5-5", name: "Claude Sonnet 5.5", shortName: "Sonnet 5.5", provider: "Anthropic", badge: "Yazım & Kod", summary: "Doğal Türkçe metin, e-posta taslağı ve özenli denetim." }
  ];

  const FALLBACK_RADAR_TOPICS = [
    { id: "yapay-zeka", label: "Yapay Zekâ" },
    { id: "satis-ticaret", label: "Satış & Ticaret" },
    { id: "finans-kobi", label: "Finans & KOBİ" },
    { id: "urun-tasarim", label: "Ürün & Tasarım" },
    { id: "saglik-eczane", label: "Sağlık & Eczane" }
  ];

  const FALLBACK_VOICE_STYLES = [
    { id: "samimi", label: "Samimi", voiceName: "Zephyr" },
    { id: "kurumsal", label: "Yönetici", voiceName: "Aoede" },
    { id: "enerjik", label: "Enerjik", voiceName: "Puck" },
    { id: "sakin", label: "Sakin", voiceName: "Kore" }
  ];

  const FALLBACK_MOBILE_TEMPLATES = [
    {
      id: "orb-ses",
      name: "Canlı Ses & Kuzey Işığı",
      tagline: "Işıltılı etkileşimli ses küresi, atmosferik arka plan ve canlı özet kartları.",
      surfaceTheme: "dark",
      colorPalette: "kuzey",
      emblem: "orb",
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
      name: "Yönetici Komuta Kartları",
      tagline: "Zümrüt-safir telemetri şeridi, öncelikli posta/onay akışı ve güçlü yönetim kartları.",
      surfaceTheme: "dark",
      colorPalette: "zumrut",
      emblem: "command",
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
      name: "Saha & Hızlı İşlem Paneli",
      tagline: "Canlı okyanus-mercan aksiyon karoları, tek elle hızlı sesli komut ve net saha özeti.",
      surfaceTheme: "dark",
      colorPalette: "okyanus",
      emblem: "compass",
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
      name: "Kreatör & Müşteri Vitrini",
      tagline: "Mercan-gün batımı stüdyo atmosferi, canlı vitrin kartları ve anında sayfa üretici.",
      surfaceTheme: "dark",
      colorPalette: "mercan",
      emblem: "prism",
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
      name: "Ferah Gündüz & Odak",
      tagline: "Işıltılı gündüz zemini, canlı gök mavisi-zümrüt vurgular ve yüksek okunabilirlik.",
      surfaceTheme: "light",
      colorPalette: "gunduz",
      emblem: "sun",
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

    function resolvePaletteClient(palId, tpl, catalog) {
      const list = (catalog?.mobileColorPalettes?.length ? catalog.mobileColorPalettes : FALLBACK_COLOR_PALETTES);
      return list.find((p) => p.id === palId) || list.find((p) => p.id === tpl?.colorPalette) || list[0];
    }

    function resolveAiModelClient(modelId, catalog) {
      const list = (catalog?.mobileAiModels?.length ? catalog.mobileAiModels : FALLBACK_AI_MODELS);
      return list.find((m) => m.id === modelId) || list[0];
    }

    function normalizeUiClient(agent, catalog) {
      const tpls = (catalog?.mobileUiTemplates?.length ? catalog.mobileUiTemplates : FALLBACK_MOBILE_TEMPLATES);
      const raw = agent?.mobileUi || {};
      const tpl = tpls.find((t) => t.id === raw.templateId) || tpls[0];
      const pal = resolvePaletteClient(raw.colorPalette, tpl, catalog);
      const aiModelObj = resolveAiModelClient(raw.aiModel, catalog);
      return {
        templateId: tpl.id,
        templateName: raw.templateName || tpl.name,
        surfaceTheme: raw.surfaceTheme === "light" || raw.surfaceTheme === "dark" ? raw.surfaceTheme : tpl.surfaceTheme,
        colorPalette: pal.id,
        paletteObj: pal,
        aiModel: aiModelObj.id,
        aiModelObj,
        emblem: raw.emblem || tpl.emblem || "orb",
        density: raw.density === "kompakt" || raw.density === "ferah" ? raw.density : tpl.density,
        greeting: raw.greeting || `${agent?.name || "Kişisel Asistanım"} hazır.`,
        showOrb: typeof raw.showOrb === "boolean" ? raw.showOrb : tpl.showOrb !== false,
        showKpis: typeof raw.showKpis === "boolean" ? raw.showKpis : tpl.showKpis !== false,
        tabs: Array.isArray(raw.tabs) && raw.tabs.length === 4 ? raw.tabs : tpl.tabs,
        quickActions: Array.isArray(raw.quickActions) && raw.quickActions.length ? raw.quickActions : tpl.quickActions,
      };
    }

    function AgentLogoSvg({ emblem = "orb", palette, uid = "p" }) {
      const a1 = palette?.accent || "#06b6d4";
      const a2 = palette?.accent2 || "#2563eb";
      const a3 = palette?.accent3 || "#ff6b4a";
      const g1 = `gmlg_${uid}_1`;
      const g2 = `gmlg_${uid}_2`;
      return html`<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id=${g1} x1="4" y1="3" x2="45" y2="46" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color=${a2}/>
            <stop offset="52%" stop-color=${a1}/>
            <stop offset="100%" stop-color=${a3}/>
          </linearGradient>
          <radialGradient id=${g2} cx="28%" cy="18%" r="68%">
            <stop offset="0%" stop-color="rgba(255,255,255,0.44)"/>
            <stop offset="100%" stop-color="rgba(255,255,255,0)"/>
          </radialGradient>
        </defs>
        <rect width="48" height="48" rx="15" fill=${`url(#${g1})`}/>
        <rect width="48" height="48" rx="15" fill=${`url(#${g2})`}/>
        <rect x="1" y="1" width="46" height="46" rx="14" stroke="rgba(255,255,255,0.34)" stroke-width="1.2"/>
        ${emblem === "compass" ? html`
          <circle cx="24" cy="24" r="13" fill="none" stroke="rgba(255,255,255,0.32)" stroke-width="1.4" stroke-dasharray="3 2.5"/>
          <path d="M24 10L28.4 19.6L38 24L28.4 28.4L24 38L19.6 28.4L10 24L19.6 19.6Z" fill="#FFFFFF"/>
          <circle cx="24" cy="24" r="3" fill=${a2}/>
        ` : emblem === "command" ? html`
          <rect x="11" y="25" width="5.2" height="11.5" rx="2.6" fill="rgba(255,255,255,0.82)"/>
          <rect x="18.8" y="18.5" width="5.2" height="18" rx="2.6" fill="#FFFFFF"/>
          <rect x="26.6" y="12.5" width="5.2" height="24" rx="2.6" fill="#FEF3C7"/>
        ` : emblem === "prism" ? html`
          <polygon points="24,9 37,24 24,39 11,24" fill="#FFFFFF" opacity="0.96"/>
          <polygon points="24,13 33,24 24,24" fill=${a3} opacity="0.34"/>
        ` : emblem === "sun" ? html`
          <circle cx="24" cy="24" r="7.4" fill="#FFFFFF"/>
          <circle cx="24" cy="24" r="12.4" fill="none" stroke="rgba(255,255,255,0.62)" stroke-width="1.8" stroke-dasharray="4 3"/>
        ` : html`
          <circle cx="24" cy="24" r="13.5" fill="none" stroke="rgba(255,255,255,0.36)" stroke-width="1.6"/>
          <path d="M24 9.5C25.6 17.2 30.8 22.4 38.5 24C30.8 25.6 25.6 30.8 24 38.5C22.4 30.8 17.2 25.6 9.5 24C17.2 22.4 22.4 17.2 24 9.5Z" fill="#FFFFFF"/>
        `}
      </svg>`;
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
      const [voiceStageOpen, setVoiceStageOpen] = useState(false);
      const [voiceMuted, setVoiceMuted] = useState(false);
      const [voiceLog, setVoiceLog] = useState([]);
      const [sheet, setSheet] = useState(null);
      const [passportBusy, setPassportBusy] = useState(false);
      const [radarBusy, setRadarBusy] = useState(false);
      const pagerSwipeRef = useRef({ active: false, sx: 0, sy: 0 });
      const speechRecRef = useRef(null);

      const loadHome = async () => {
        if (!agent?.id) { setHomeData(null); return; }
        try {
          const res = await api("GET", `/api/dot-factory/mobile/${encodeURIComponent(agent.id)}/home`);
          if (res) setHomeData(res);
        } catch {}
      };

      const updatePassport = async (payload) => {
        if (!agent?.id || passportBusy) return;
        setPassportBusy(true);
        try {
          const res = await api("POST", `/api/dot-factory/mobile/${encodeURIComponent(agent.id)}/passport`, payload);
          if (res?.home) setHomeData(res.home);
          toast?.(res?.summary || "Güven pasaportu güncellendi");
        } catch (err) {
          toast?.(err.message || "Pasaport güncellenemedi");
        } finally {
          setPassportBusy(false);
        }
      };

      const refreshRadar = async () => {
        if (!agent?.id || radarBusy) return;
        setRadarBusy(true);
        try {
          const res = await api("POST", `/api/dot-factory/mobile/${encodeURIComponent(agent.id)}/radar/refresh`, {});
          if (res?.home) setHomeData(res.home);
          toast?.(res?.summary || "Güncel sektör haberleri tarandı");
        } catch (err) {
          toast?.(err.message || "Haber taraması tamamlanamadı");
        } finally {
          setRadarBusy(false);
        }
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
        setVoiceStageOpen(false);
        try { speechRecRef.current?.abort?.(); } catch {}
        speechRecRef.current = null;
      };

      const toggleVoice = async (openFullStage = false) => {
        if (liveActive) {
          if (openFullStage && !voiceStageOpen) { setVoiceStageOpen(true); return; }
          stopVoice();
          return;
        }
        setLiveActive(true);
        if (openFullStage) setVoiceStageOpen(true);
        setLiveStatus("Gemini 4 Live bağlanıyor…");
        const activeVoiceStyle = homeData?.agent?.voiceStyle || agent?.voiceStyle || "samimi";
        if (agent?.id) {
          api("POST", `/api/dot-factory/mobile/${encodeURIComponent(agent.id)}/live-token`, { voiceStyle: activeVoiceStyle }).then(() => {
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
              if (fin.trim()) {
                setVoiceLog((prev) => [...prev.slice(-10), { role: "user", text: fin.trim() }]);
                void sendCommand(fin.trim(), "voice");
              }
            };
            speechRecRef.current = rec;
            rec.start();
          } catch {}
        }
      };

      const quickPrompts = (ui.quickActions || []).slice(0, 4);
      const approvalCount = (homeData?.approvals || []).length;
      const aiModelsList = (catalog?.mobileAiModels?.length ? catalog.mobileAiModels : FALLBACK_AI_MODELS);
      const trustPassport = homeData?.trustPassport || {};
      const activeModelId = trustPassport?.aiModel?.id || homeData?.agent?.aiModel || ui.aiModel || "auto";
      const activeModel = trustPassport?.aiModel?.shortName
        ? trustPassport.aiModel
        : resolveAiModelClient(activeModelId, catalog);
      const passportGuards = Array.isArray(trustPassport?.guards) && trustPassport.guards.length
        ? trustPassport.guards
        : [
            { id: "require_approval_external", label: "Dış Mesaj & E-Posta", locked: true },
            { id: "require_approval_money", label: "Ödeme & Para Hareketi", locked: true },
            { id: "require_approval_archive", label: "Kayıt Silme / Arşiv", locked: true }
          ];
      const passportPerms = Array.isArray(trustPassport?.permissions) && trustPassport.permissions.length
        ? trustPassport.permissions
        : [
            { key: "read_records", label: "Kayıt Okuma", desc: "Kendi modüllerindeki verileri özetler", enabled: true },
            { key: "write_records", label: "Kayıt Yazma", desc: "Sesle veya yazıyla yeni not/kayıt ekler", enabled: true },
            { key: "summarize_mail", label: "Posta Özetleme", desc: "Gelen kutusundan acil maddeleri ayırır", enabled: true },
            { key: "create_modules", label: "Modül Kurma", desc: "İhtiyaca göre yeni takip ekranı oluşturur", enabled: true },
            { key: "evolve_schema", label: "Şema Geliştirme", desc: "Mevcut modüllere veri silmeden alan ekler", enabled: true }
          ];

      const screenContent = html`<div
        class="gm-mob-screen"
        data-spectrum-owned="1"
        data-ui-template=${ui.templateId}
        data-surface-theme=${ui.surfaceTheme}
        data-color-palette=${ui.colorPalette}>
        <header class="gm-mob-head">
          <div class="gm-mob-toprow">
            <div class="gm-mob-brand">
              <span class="gm-mob-spark" aria-hidden="true">
                <${AgentLogoSvg} emblem=${ui.emblem} palette=${ui.paletteObj} uid=${agent?.id || "prev"}/>
              </span>
              <div class="gm-mob-title">
                <div class="gm-mob-title-row">
                  <b>${agent?.name || "Kişisel Asistan"}</b>
                  <span class="gm-mob-livepill"><span class="gm-mob-dot"></span>7/24</span>
                </div>
                <small class="gm-mob-sub">${agent?.roleTitle || "Sesli Kişisel Yapay Zekâ Asistanı"}</small>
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
                <div class="gm-mob-hero-top">
                  <div class="gm-mob-hero-copy">
                    <span class="gm-mob-eyebrow">${ui.templateName}${activeModel?.shortName ? ` · ${activeModel.shortName}` : ""}</span>
                    <h4>${ui.greeting}</h4>
                    <p>Sesle veya tek dokunuşla günlük işlerini ve postalarını yönet.</p>
                  </div>
                  <button type="button" class=${"gm-mob-orb" + (liveActive ? " is-speaking" : "")} aria-label="Sesli konuşmayı başlat" onClick=${() => toggleVoice(true)}>
                    <${Icon} n="mic" s=${18}/>
                  </button>
                </div>
                <div class="gm-mob-pulse">
                  <button type="button" class=${"gm-mob-pulse-stat" + (unreadCount > 0 ? " is-hot" : "")} onClick=${() => setViewIdx(1)}>
                    <small>Okunmamış</small>
                    <strong>${unreadCount}</strong>
                  </button>
                  <button type="button" class=${"gm-mob-pulse-stat" + (approvalCount > 0 ? " is-hot" : "")} onClick=${() => setViewIdx(0)}>
                    <small>Onay</small>
                    <strong>${approvalCount}</strong>
                  </button>
                  <button type="button" class="gm-mob-pulse-stat is-good" onClick=${() => setViewIdx(2)}>
                    <small>Bulut 7/24</small>
                    <strong>${agent?.cloudActive === false ? "Pasif" : "Aktif"}</strong>
                  </button>
                </div>
              </div>

              <div class="gm-mob-chips" aria-label="Hızlı sesli komutlar">
                ${quickPrompts.map((qa, idx) => html`<button type="button" key=${qa.label} class="gm-mob-chip" data-tone=${idx % 3 === 1 ? "warm" : idx % 3 === 2 ? "good" : "pri"} onClick=${() => sendCommand(qa.command, "text")}>
                  <span class="gm-mob-chip-dot" aria-hidden="true"></span>
                  <span>${qa.label}</span>
                </button>`)}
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
              <article class="gm-mob-card is-passport" data-passport="true">
                <div class="gm-mob-card-head">
                  <b>Güven & Yetki Pasaportu</b>
                  <span class="gm-mob-tag good">${trustPassport.shieldScore || "%100 Korumalı"}</span>
                </div>
                <p class="gm-mob-prose">Dış mesaj, para hareketi ve kayıt silme adımları sunucuda kilitlidir; yalnız senin onayınla çalışır.</p>
                <div class="gm-mob-kpis">
                  <div class="gm-mob-kpi"><small>Kalkan Engeli</small><strong>${trustPassport?.stats?.blockedCount || 0}</strong></div>
                  <div class="gm-mob-kpi"><small>İnsan Onayı</small><strong>${trustPassport?.stats?.approvedCount || 0}</strong></div>
                  <div class="gm-mob-kpi"><small>Denetim İzi</small><strong>${trustPassport?.stats?.totalAudits ?? (homeData?.feed || []).length}</strong></div>
                </div>
                <div class="gm-lock-strip" aria-label="Sunucu kilitli güvenlik kalkanları">
                  ${passportGuards.map((g) => html`<span key=${g.id} class="gm-lock-pill">
                    <${Icon} n="shield" s=${11}/> ${g.label}
                  </span>`)}
                </div>
                <div class="gm-perm-list">
                  ${passportPerms.map((pm) => html`<div key=${pm.key} class="gm-perm-row">
                    <div class="gm-perm-copy">
                      <b>${pm.label}</b>
                      ${pm.desc && html`<small>${pm.desc}</small>`}
                    </div>
                    <button
                      type="button"
                      class="gm-sw-btn"
                      role="switch"
                      aria-checked=${pm.enabled ? "true" : "false"}
                      aria-label=${`${pm.label} yetkisi`}
                      disabled=${passportBusy || !agent?.id}
                      onClick=${() => updatePassport({ permissions: { [pm.key]: !pm.enabled } })}>
                      <span class="gm-sw-track"><span class="gm-sw-thumb"></span></span>
                    </button>
                  </div>`)}
                </div>
              </article>

              <article class="gm-mob-card" data-model-picker="true">
                <div class="gm-mob-card-head">
                  <b>Yapay Zekâ Modeli</b>
                  <span class="gm-mob-tag">${activeModel?.shortName || "Otomatik"}</span>
                </div>
                <p class="gm-mob-prose">Göreve göre hızlı sesli yanıt veya derin analiz için aktif modeli değiştir.</p>
                <div class="gm-model-grid">
                  ${aiModelsList.map((m) => {
                    const isOn = m.id === activeModelId;
                    return html`<button
                      type="button"
                      key=${m.id}
                      class=${"gm-model-btn" + (isOn ? " is-on" : "")}
                      aria-pressed=${isOn}
                      disabled=${passportBusy || !agent?.id}
                      onClick=${() => { if (!isOn) void updatePassport({ aiModel: m.id }); }}>
                      <div class="gm-model-top">
                        <b>${m.shortName || m.name}</b>
                        ${m.badge && html`<span class="gm-model-tag">${m.badge}</span>`}
                      </div>
                      <small>${m.provider}${(m.tagline || m.summary) ? ` · ${m.tagline || m.summary}` : ""}</small>
                    </button>`;
                  })}
                </div>
              </article>

              <article class="gm-mob-card is-radar" data-sector-radar="true">
                <div class="gm-mob-card-head">
                  <b>Haber & Sektör Radarı</b>
                  <button type="button" class="gm-mob-pill-btn pri" style=${{ minHeight: "32px", padding: "4px 10px", fontSize: "11px" }} disabled=${radarBusy || !agent?.id} onClick=${refreshRadar}>
                    ${radarBusy ? "Taranıyor…" : "Şimdi Tara"}
                  </button>
                </div>
                <p class="gm-mob-prose">${homeData?.radar?.summary || "Seçtiğin sektör başlıklarındaki güncel gelişmeleri tarayıp öneriler hazırlar."}</p>
                <div class="gm-radar-topics" role="group" aria-label="Takip edilen sektör başlıkları">
                  ${(homeData?.radar?.availableTopics?.length ? homeData.radar.availableTopics : (catalog?.mobileRadarTopics?.length ? catalog.mobileRadarTopics : FALLBACK_RADAR_TOPICS)).map((tp) => {
                    const activeTopics = Array.isArray(homeData?.radar?.topics) && homeData.radar.topics.length ? homeData.radar.topics : ["yapay-zeka", "satis-ticaret"];
                    const isOn = activeTopics.includes(tp.id);
                    return html`<button
                      type="button"
                      key=${tp.id}
                      class=${"gm-radar-pill" + (isOn ? " is-on" : "")}
                      aria-pressed=${isOn}
                      disabled=${passportBusy || !agent?.id}
                      onClick=${() => {
                        const next = [...activeTopics];
                        const idx = next.indexOf(tp.id);
                        if (idx >= 0) {
                          if (next.length <= 1) { toast?.("En az 1 başlık seçili olmalı"); return; }
                          next.splice(idx, 1);
                        } else {
                          if (next.length >= 3) next.shift();
                          next.push(tp.id);
                        }
                        void updatePassport({ radarTopics: next });
                      }}>${tp.label}</button>`;
                  })}
                </div>
                ${(homeData?.radar?.items || []).length > 0 && html`<div class="gm-radar-list">
                  ${homeData.radar.items.slice(0, 3).map((it, idx) => html`<div key=${idx} class="gm-radar-item">
                    <div class="gm-radar-item-top">
                      <b>${it.title}</b>
                      ${it.badge && html`<span class=${"gm-mob-tag" + (homeData?.radar?.mode === "canli" ? " good" : "")}>${it.badge}</span>`}
                    </div>
                    ${it.subtitle && html`<small>${it.subtitle}</small>`}
                  </div>`)}
                </div>`}
              </article>

              <article class="gm-mob-card">
                <div class="gm-mob-card-head">
                  <b>Arka Plan Otomasyonu & Denetim İzi</b>
                  <span class="gm-mob-tag good">${agent?.cloudActive === false ? "Duraklatıldı" : "7/24 Aktif"}</span>
                </div>
                <p class="gm-mob-prose">Uygulama kapalıyken bile acil e-postalar, günlük brifingler ve güvenlik kayıtları eksiksiz işlenir.</p>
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
            <button type="button" class="gm-mob-pill-btn" style=${{ minHeight: "34px", padding: "5px 10px", fontSize: "11px" }} onClick=${() => setVoiceStageOpen(true)}>Sahne</button>
            <button type="button" class="gm-mob-pill-btn pri" style=${{ minHeight: "34px", padding: "5px 10px", fontSize: "11px" }} onClick=${stopVoice}>Bitir</button>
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
            <button type="button" class=${"gm-mob-ico is-live" + (liveActive ? " on" : "")} aria-label="Canlı sesli konuşmayı başlat" aria-pressed=${liveActive} onClick=${() => toggleVoice(false)}>
              <${Icon} n="mic" s=${16}/>
            </button>
          </form>
        </footer>

        ${voiceStageOpen && html`<section class=${"gm-voice-stage" + (voiceMuted ? " is-muted" : "")} role="dialog" aria-modal="true" aria-label="Canlı Sesli Asistan Sahnesi">
          <div class="gm-vs-head">
            <div class="gm-mob-brand">
              <span class="gm-mob-spark" aria-hidden="true">
                <${AgentLogoSvg} emblem=${ui.emblem} palette=${ui.paletteObj} uid=${(agent?.id || "prev") + "_vs"}/>
              </span>
              <div class="gm-mob-title">
                <b>${agent?.name || "Kişisel Asistan"}</b>
                <small class="gm-mob-sub">Canlı Sesli Sahne · ${activeModel?.shortName || "Otomatik"}</small>
              </div>
            </div>
            <button type="button" class="gm-mob-pill-btn" style=${{ minHeight: "34px", padding: "5px 11px", fontSize: "11px" }} onClick=${() => setVoiceStageOpen(false)}>Küçült</button>
          </div>
          <div class="gm-vs-orb-zone">
            <button type="button" class="gm-vs-orb" aria-label="Sesli dinlemeyi yenile" onClick=${() => setLiveStatus("Seni dinliyorum…")}>
              <${Icon} n="mic" s=${26}/>
            </button>
            <div class="gm-vs-state">${liveStatus}</div>
          </div>
          <div class="gm-vs-voices" role="group" aria-label="Ses karakteri seçimi">
            ${(catalog?.mobileVoiceStyles?.length ? catalog.mobileVoiceStyles : FALLBACK_VOICE_STYLES).map((v) => {
              const curVoice = homeData?.agent?.voiceStyle || agent?.voiceStyle || "samimi";
              const isOn = curVoice === v.id;
              return html`<button
                type="button"
                key=${v.id}
                class=${"gm-radar-pill" + (isOn ? " is-on" : "")}
                aria-pressed=${isOn}
                disabled=${passportBusy || !agent?.id}
                onClick=${() => { if (!isOn) void updatePassport({ voiceStyle: v.id }); }}>
                ${v.label} · ${v.voiceName}
              </button>`;
            })}
          </div>
          <div class="gm-vs-log" aria-live="polite">
            ${(voiceLog.length ? voiceLog : [{ role: "agent", text: ui.greeting }]).slice(-6).map((m, idx) => html`
              <div key=${idx} class=${"gm-vs-msg" + (m.role === "user" ? " is-user" : "")}>${m.text}</div>
            `)}
          </div>
          <div class="gm-vs-controls">
            <button type="button" class="gm-vs-ctrl" aria-pressed=${voiceMuted} onClick=${() => setVoiceMuted((v) => !v)}>${voiceMuted ? "Sesi Aç" : "Sustur"}</button>
            <button type="button" class="gm-vs-ctrl is-pri" onClick=${() => {
              const qCmd = quickPrompts[0]?.command || "Bugünkü durumu özetle";
              setVoiceLog((prev) => [...prev.slice(-10), { role: "user", text: qCmd }]);
              void sendCommand(qCmd, "voice");
            }}>Özet İste</button>
            <button type="button" class="gm-vs-ctrl is-stop" onClick=${stopVoice}>Bitir</button>
          </div>
        </section>`}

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
              <h3>2. Canlı Arayüz & Karakter Şablonu Seçimi</h3>
              <span class="fs-badge ok">Aktif: ${ui.templateName}</span>
            </div>
            <div class="aps-tpl-grid">
              ${tpls.map((tpl) => {
                const isSel = ui.templateId === tpl.id;
                const isRec = recommendedId === tpl.id;
                const tplPal = resolvePaletteClient(tpl.colorPalette, tpl, catalog);
                return html`<button type="button" key=${tpl.id} class=${"aps-tpl-card" + (isSel ? " is-selected" : "")} disabled=${!!busy} onClick=${() => patchMobileUi({ templateId: tpl.id }, "tpl-" + tpl.id)}>
                  <div class="aps-tpl-wire" data-wire=${tpl.id} style=${{ "--w-a1": tplPal.accent, "--w-a2": tplPal.accent2, "--w-a3": tplPal.accent3 }}>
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
              <h3>3. Renk Karakteri, Yapay Zekâ Modeli & Sesli Özelleştirme</h3>
              <span class="fs-badge info">${ui.paletteObj?.name || "Canlı Palet"} · ${ui.aiModelObj?.shortName || "Otomatik"}</span>
            </div>

            <div class="aps-palette-grid" role="group" aria-label="Canlı renk paletleri">
              ${(catalog?.mobileColorPalettes?.length ? catalog.mobileColorPalettes : FALLBACK_COLOR_PALETTES).map((pal) => {
                const isOn = ui.colorPalette === pal.id;
                return html`<button
                  type="button"
                  key=${pal.id}
                  class=${"aps-pal-btn" + (isOn ? " is-active" : "")}
                  aria-pressed=${isOn}
                  disabled=${!!busy}
                  onClick=${() => patchMobileUi({ colorPalette: pal.id }, "pal-" + pal.id)}>
                  <span class="aps-pal-swatches" aria-hidden="true">
                    ${(pal.swatches || [pal.accent, pal.accent2, pal.accent3]).slice(0, 3).map((hex, i) => html`<i key=${i} style=${{ background: hex }}></i>`)}
                  </span>
                  <span class="aps-pal-name">${pal.name}</span>
                </button>`;
              })}
            </div>

            <div class="aps-model-grid" role="group" aria-label="Yapay zekâ modeli seçimi">
              ${(catalog?.mobileAiModels?.length ? catalog.mobileAiModels : FALLBACK_AI_MODELS).map((m) => {
                const isOn = ui.aiModel === m.id;
                return html`<button
                  type="button"
                  key=${m.id}
                  class=${"aps-model-btn" + (isOn ? " is-active" : "")}
                  aria-pressed=${isOn}
                  disabled=${!!busy}
                  onClick=${() => patchMobileUi({ aiModel: m.id }, "model-" + m.id)}>
                  <div class="aps-model-top">
                    <b>${m.shortName || m.name}</b>
                    ${m.badge && html`<span class=${"fs-badge " + (isOn ? "ok" : "info")}>${m.badge}</span>`}
                  </div>
                  <small>${m.provider}${(m.tagline || m.summary) ? ` · ${m.tagline || m.summary}` : ""}</small>
                </button>`;
              })}
            </div>

            <div class="aps-toggle-grid">
              <div class="aps-seg" role="group" aria-label="Yüzey teması">
                <button type="button" class=${"aps-seg-btn" + (ui.surfaceTheme === "dark" ? " is-active" : "")} onClick=${() => patchMobileUi({ surfaceTheme: "dark" })}>Gece (Koyu)</button>
                <button type="button" class=${"aps-seg-btn" + (ui.surfaceTheme === "light" ? " is-active" : "")} onClick=${() => patchMobileUi({ surfaceTheme: "light" })}>Gündüz (Aydınlık)</button>
              </div>
              <div class="aps-seg" role="group" aria-label="Kart yoğunluğu">
                <button type="button" class=${"aps-seg-btn" + (ui.density === "ferah" ? " is-active" : "")} onClick=${() => patchMobileUi({ density: "ferah" })}>Ferah</button>
                <button type="button" class=${"aps-seg-btn" + (ui.density === "kompakt" ? " is-active" : "")} onClick=${() => patchMobileUi({ density: "kompakt" })}>Kompakt</button>
              </div>
            </div>

            <form class="aps-evolve-form" onSubmit=${submitEvolve}>
              <input aria-label="Telefon arayüzünü doğal dille geliştir" value=${evolveDraft} onInput=${(e) => setEvolveDraft(e.target.value)} placeholder="Örn: Mercan renk paletine geç veya GPT-6.3 Astra modelini kullan…"/>
              <button type="submit" class="fs-btn primary" disabled=${busy === "evolve" || !evolveDraft.trim()}>Uygula</button>
            </form>

            <div class="aps-chip-row" aria-label="Hazır sesli tercihler">
              ${[
                "Mercan renk paleti yap",
                "GPT-6.3 Astra kullan",
                "Gündüz sade yap",
                "Hızlı Tahsilat düğmesi ekle",
                "Komuta kartına geç ve zümrüt yap"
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
