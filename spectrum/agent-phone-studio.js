/* Gitmapp v7.11.0 — Kişisel Ajan Telefon Uygulaması Stüdyosu (Android .apk + iOS .mobileconfig)
 * Oti sohbet düzeni ve kişisel asistan önizlemesi.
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

    function normalizeUiClient(agent, catalog) {
      const tpls = (catalog?.mobileUiTemplates?.length ? catalog.mobileUiTemplates : FALLBACK_MOBILE_TEMPLATES);
      const raw = agent?.mobileUi || {};
      const tpl = tpls.find((t) => t.id === raw.templateId) || tpls[0];
      const pal = resolvePaletteClient(raw.colorPalette, tpl, catalog);
      return {
        templateId: tpl.id,
        templateName: raw.templateName || tpl.name,
        surfaceTheme: raw.surfaceTheme === "light" || raw.surfaceTheme === "dark" ? raw.surfaceTheme : tpl.surfaceTheme,
        colorPalette: pal.id,
        paletteObj: pal,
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
        "Sabahları günümü planlamama ve ev işlerini paylaşmama yardım et",
        "Yolculuklarımda İngilizce konuşma pratiği yaptır",
        "Toplantı notlarımı düzenle ve postalarımı özetle"
      ];

      const submitAutopilot = async (e) => {
        e?.preventDefault?.();
        const text = goal.trim();
        if (!text || busy) return;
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
            <h2>Asistanın ne yapsın?</h2>
            <p class="aps-autopilot-sub">Görevini tarif et. Ardından görünümünü ayarla ve telefonunda dene.</p>
          </div>
          <button type="button" class="fs-btn" onClick=${() => window.dispatchEvent(new CustomEvent("gm:dot-call", { detail: { panel: "call", source: "autopilot" } }))}>
            <${Icon} n="mic" s=${15}/> Sesli anlat
          </button>
        </div>

        <form class="aps-autopilot-form" onSubmit=${submitAutopilot}>
          <input aria-label="Kişisel ajanın ne iş yapsın?" value=${goal} onInput=${(e) => setGoal(e.target.value)} placeholder="Örn: Gelen mailleri özetle, müşteri işlerimi ve günlük notlarımı sesli yönet…"/>
          <button type="submit" class="fs-btn primary" disabled=${busy || !goal.trim()}>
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
      const [liveStatus, setLiveStatus] = useState("Dinliyorum…");
      const [pending,setPending] = useState("");
      const sending = useRef(false);
      const [blocked, setBlocked] = useState(false);
      const [muted, setMuted] = useState(false);
      const liveSessionRef = useRef(null), voiceAgentRef = useRef(agent?.id);
      voiceAgentRef.current = agent?.id;
      const thread = useRef(null);
      const input = useRef(null);
      const stick = useRef(true);
      const turns = homeData?.turns || agent?.turns || [];
      const firstQuestion = turns.findIndex(t => t.role === "user");
      const started = firstQuestion >= 0;
      useEffect(() => {
        if (stick.current && thread.current) thread.current.scrollTop = thread.current.scrollHeight;
      }, [turns.length,turns.at(-1)?.id,pending]);
      useEffect(() => {
        const box = input.current;
        if (box) { box.style.height = "auto"; box.style.height = box.scrollHeight + "px"; }
      },[draft]);
      useEffect(() => { stopVoice(); return releaseVoice; }, [agent?.id]);
      useEffect(() => {
        const hidden = () => { if (document.hidden) stopVoice(); };
        const stopOther = event => { if (event.detail?.source !== "agentPhone") stopVoice(); };
        addEventListener("pagehide", stopVoice); document.addEventListener("visibilitychange", hidden); addEventListener("gm:voice-stop-all", stopOther);
        return () => { removeEventListener("pagehide", stopVoice); document.removeEventListener("visibilitychange", hidden); removeEventListener("gm:voice-stop-all", stopOther); };
      }, []);
      const [sheet, setSheet] = useState(null);
      const pagerSwipeRef = useRef({ active: false, sx: 0, sy: 0 });

      const revision = useRef(0);
      const loadHome = async () => {
        const current = ++revision.current;
        if (!agent?.id) { setHomeData(null); return; }
        try {
          const res = await api("GET", `/api/dot-factory/mobile/${encodeURIComponent(agent.id)}/home`);
          if (res && current === revision.current) setHomeData(res);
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

      const sendCommand = async (rawText, channel = "text", fromTool = false) => {
        const text = String(rawText || draft || "").trim();
        if (text.length < 2) return { error: "En az iki karakter yaz." };
        if (!fromTool && liveSessionRef.current) {
          if (liveSessionRef.current.sendText(text)) { setDraft(""); return { queued: true }; }
          toast?.("Ses bağlantısı hazırlanıyor."); return { error: "Ses bağlantısı hazırlanıyor." };
        }
        if (sending.current) return { error: "Önceki yanıtı bekle." };
        const owner = agent?.id, operation = {};
        sending.current = operation; ++revision.current;
        const typed = channel === "text" && text === draft.trim();
        if (typed) setDraft("");
        setSheet(null); stick.current = true; setViewIdx(0); setPending(text);
        try {
          if (!owner) return await onSpeak?.(text);
          const res = await api("POST", `/api/dot-factory/mobile/${encodeURIComponent(owner)}/speak`, { message: text, channel, audio: false });
          if (voiceAgentRef.current === owner) {
            ++revision.current; if (res?.home) setHomeData(res.home); else await loadHome();
          }
          return res;
        } catch(error) {
          if (voiceAgentRef.current === owner) { if (typed) setDraft(value => value || text); toast?.(error.message || "Mesaj gönderilemedi."); }
          return { error: error.message || "İşlem tamamlanamadı." };
        } finally { if (sending.current === operation) { sending.current = false; setPending(""); } }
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

      function releaseVoice(){
        const session = liveSessionRef.current; liveSessionRef.current = null;
        session?.close();
        window.dispatchEvent(new CustomEvent("gm:dot-voice-busy", { detail: { source: "agentPhone", busy: false } }));
      }
      const stopVoice = () => { releaseVoice(); setLiveActive(false); setBlocked(false); setMuted(false); };
      const toggleVoice = () => {
        if (liveSessionRef.current) { stopVoice(); return; }
        if (sending.current) return toast?.("Önceki yanıtı bekle.");
        if (!agent?.id || !window.GitmappOpenAIRealtime?.createAssistantSession || !window.crypto?.randomUUID) return toast?.("Önce asistanını kaydet. Sesli görüşme OpenAI ile çalışır.");
        const owner = agent.id, voiceSessionId = crypto.randomUUID(), renewalId = crypto.randomUUID();
        window.dispatchEvent(new CustomEvent("gm:voice-stop-all", { detail: { source: "agentPhone" } }));
        window.GitmappDotAudio?.stopSpeaking?.();
        window.dispatchEvent(new CustomEvent("gm:dot-voice-busy", { detail: { source: "agentPhone", busy: true } }));
        setLiveActive(true); setLiveStatus("OpenAI ses bağlantısı hazırlanıyor…");
        const session = window.GitmappOpenAIRealtime.createAssistantSession({
          connect: ({ sdp, signal }) => api("POST", `/api/dot-factory/mobile/${encodeURIComponent(owner)}/voice`, { sdp, voiceSessionId, renewalId, provider: "gitmapp" }, signal),
          history: turns.map(turn => ({ role: turn.role === "user" ? "user" : "assistant", text: turn.text })),
          onPlaybackBlocked: () => { if (liveSessionRef.current === session) setBlocked(true); },
          toolResponse: { tools: [], tool_choice: "none" },
          onState: state => { if (liveSessionRef.current === session) setLiveStatus(state === "connecting" ? "Bağlanıyor…" : state === "speaking" ? "Yanıt veriyorum…" : "Dinliyorum…"); },
          onInputTranscriptFinal: text => { if (liveSessionRef.current === session) setLiveStatus("Sen: " + text); },
          onOutputTranscript: text => { if (liveSessionRef.current === session) setLiveStatus(text); },
          onToolCall: call => {
            if (liveSessionRef.current !== session || voiceAgentRef.current !== owner || call.name !== "agent_command") return { error: "Ses oturumu veya asistan değişti." };
            return sendCommand(call.args?.message, "voice", true);
          },
          onError: error => { if (liveSessionRef.current === session) toast?.(error.message || "OpenAI ses bağlantısı kapandı."); },
          onClose: () => { if (liveSessionRef.current === session) stopVoice(); }
        });
        liveSessionRef.current = session;
        session.ready.catch(() => { if (liveSessionRef.current === session) stopVoice(); });
      };

      const quickPrompts = (ui.quickActions || []).slice(0, 4);


      const screenContent = html`<div
        class="gm-mob-screen" data-oti-chat="phone" data-density=${ui.density}
        data-spectrum-owned="1"
        data-ui-template=${ui.templateId}
        data-surface-theme=${ui.surfaceTheme}
        data-color-palette=${ui.colorPalette}>
        <header class="gm-mob-head">
          <div class="gm-mob-toprow">
            <div class="gm-mob-brand">
              <span class="gm-mob-spark" aria-hidden="true">
                ${agent?.avatarUrl ? html`<img alt="" src=${agent.avatarUrl}/>` : html`<${AgentLogoSvg} emblem=${ui.emblem} palette=${ui.paletteObj} uid=${agent?.id || "prev"}/>`}
              </span>
              <div class="gm-mob-title">
                <div class="gm-mob-title-row">
                  <b>${agent?.name || "Kişisel Asistan"}</b>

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
            <section class="gm-mob-pane" aria-label="Asistan" inert=${viewIdx===0?undefined:""} ref=${thread} onScroll=${e=>{const n=e.currentTarget;stick.current=n.scrollHeight-n.scrollTop-n.clientHeight<64;}}>
              ${!started && !pending && html`<div class="oti-welcome">
              <div class="persona-signal" aria-hidden="true"></div>
              <h2>${ui.greeting}</h2>
              <div class="gm-mob-chips" aria-label="Hızlı sesli komutlar">
                ${quickPrompts.map((qa, idx) => html`<button type="button" key=${qa.label} class="gm-mob-chip" data-tone=${idx % 3 === 1 ? "warm" : idx % 3 === 2 ? "good" : "pri"} onClick=${() => sendCommand(qa.command, "text")}>
                  <span class="gm-mob-chip-dot" aria-hidden="true"></span>
                  <span>${qa.label}</span>
                </button>`)}
              </div>

              </div>`}
              <div class="oti-thread" role="log" aria-label="Sohbet">
                ${started && turns.slice(turns.length < 30 ? firstQuestion : 0).map(t=>html`<div key=${t.id} class=${"oti-line "+(t.role==="user"?"user":"assistant")} aria-label=${t.role==="user"?"Sen":agent.name}>${t.text}</div>`)}
                ${pending && html`<div class="oti-line user">${pending}</div><div class="oti-line assistant">Yanıt hazırlanıyor…</div>`}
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

            </section>

            <section class="gm-mob-pane" aria-label="Posta" inert=${viewIdx===1?undefined:""}>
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

            <section class="gm-mob-pane" aria-label="Akış" inert=${viewIdx===2?undefined:""}>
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
          <small class="persona-caption">Gitmapp Voice · Yapay zekâ sesi</small>
          ${blocked && html`<button type="button" class="persona-resume" onClick=${async () => {
            const current = liveSessionRef.current;
            if (await current?.resumeAudio() && liveSessionRef.current === current) setBlocked(false);
          }}>Sesi aç</button>`}
          ${liveActive && html`<div class="gm-live-wave-bar" role="status">
            <div class="gm-wave-bars" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
            <span style=${{ flex: 1, minWidth: 0, fontSize: "12px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>${liveStatus}</span>
            <button type="button" class="gm-mob-pill-btn" aria-pressed=${muted} onClick=${() => {liveSessionRef.current?.setMuted(!muted); setMuted(!muted);}}>${muted ? "Mikrofonu aç" : "Sessize al"}</button>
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
            <textarea ref=${input} rows="1" maxlength="3000" aria-label="Asistana yaz" value=${draft}
              onInput=${e=>setDraft(e.target.value)} placeholder="Bir şey sor veya görev ver…"
              onKeyDown=${e=>{if(e.key==="Enter" && !e.shiftKey && !e.nativeEvent.isComposing && !matchMedia("(pointer:coarse)").matches){e.preventDefault();e.currentTarget.form.requestSubmit();}}}></textarea>
            ${draft.trim() && html`<button type="submit" disabled=${!!pending} class="gm-mob-ico is-send" aria-label="Gönder"><${Icon} n="arrowUp" s=${16}/></button>`}
            <button type="button" hidden=${!!draft.trim()||liveActive} class=${"gm-mob-ico is-live" + (liveActive ? " on" : "")} aria-label="Canlı sesli konuşmayı başlat" aria-pressed=${liveActive} onClick=${toggleVoice}>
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
      return html`<div class="aps-phone-bezel" aria-label="Canlı Telefon Ekranı Önizlemesi">${screenContent}</div>`;
    }

    function PhoneAppStudio({ agent, catalog, auth, openAuth, onReloadAgent, onSpeak }) {
      const [changes,setChanges] = useState({});
      const [preview,setPreview] = useState(false);
      const grid = useRef(null);
      useEffect(() => {
        if (preview) grid.current?.scrollIntoView({block:"start"});
      },[preview]);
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
          <p class="aps-autopilot-sub">Android APK, iPhone Profili ve sesli asistanını telefonuna indir.</p>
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
      const change = (field,value)=>setChanges(prev=>({...prev,[field]:value}));
      const edited = {...agent, roleTitle:changes.roleTitle??agent.roleTitle, persona:changes.persona??agent.persona, name:changes.name??agent.name, avatarUrl:changes.avatarUrl??agent.avatarUrl,
        mobileUi:{...agent.mobileUi, greeting:changes.greeting??ui.greeting,quickActions:changes.quickActions??ui.quickActions}};
      const saveIdentity = async e=>{
        e.preventDefault();
        setBusy("identity");
        try {
          const {greeting,quickActions,...identity} = changes;
          await api("PATCH",`/api/dot-factory/agents/${agent.id}`,{...identity,mobileUi:edited.mobileUi});
          await onReloadAgent?.(agent.id);
          await refreshBundle();
          setChanges({});
          toast?.("Asistan kaydedildi.");
        }catch(err){toast?.(err.message || "Kaydedilemedi.");} finally{setBusy("");}
      };
      const uploadLogo = e=>{
        const file = e.target.files?.[0];
        if (!file) return;
        if (!["image/png","image/jpeg","image/webp"].includes(file.type) || file.size>500000) {
          toast?.("500 KB veya daha küçük bir PNG, JPEG ya da WebP seç.");return;
        }
        const reader = new FileReader();
        reader.onload=()=>change("avatarUrl",reader.result);
        reader.readAsDataURL(file);
      };
      const qrUrl = svgToDataUrl(bundle?.qrSvg || "");

      const patchMobileUi = async (payload, labelBusy = "save") => {
        if (busy) return;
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

      return html`<section class="aps-studio-grid" ref=${grid} data-preview=${preview?"on":"off"} aria-label="Asistanı özelleştir">
        <div class="aps-switch">
          <button type="button" aria-pressed=${!preview} onClick=${()=>setPreview(false)}>Düzenle</button>
          <button type="button" aria-pressed=${preview} onClick=${()=>setPreview(true)}>Telefon önizlemesi</button>
        </div>
        <div class="aps-controls-col">
          <form class="aps-card aps-personal" onSubmit=${saveIdentity}>
            <h3>Asistanın kimliği</h3>
            <label>Adı<input required minlength="2" maxlength="56" value=${edited.name} onInput=${e=>change("name",e.target.value)}/></label>
            <label>Uzmanlık<input required maxlength="90" value=${edited.roleTitle} onInput=${e=>change("roleTitle",e.target.value)}/></label>
            <label>Nasıl yardımcı olsun?<textarea class="persona-instructions" rows="4" required maxlength="600" value=${edited.persona} onInput=${e=>change("persona",e.target.value)}/></label>
            <details><summary>Günlük yaşam için örnekler</summary>
              <p>Seçtiğin örnek talimatı ve başlangıç kısayollarını doldurur. Kaydetmeden önce düzenleyebilirsin.</p>
              <div class="persona-row">${[
                ["Gün planı","İşleri zamana ve enerjiye göre sırala. Önce en önemli hedefi sor.","Sabah planı","Günümü planlamama yardım et.","Akşam değerlendirmesi","Bugünü birlikte değerlendirelim."],
                ["Dil pratiği","Seviyemi sor. Kısa diyaloglarla pratik yaptır ve hatalarımı Türkçe açıkla.","Konuşma","İngilizce konuşma pratiğine başlayalım.","Kelime çalış","Bana yeni kelimeler öğret."],
                ["Ev ve aile","Ev işlerini ve yemekleri birlikte planla. Kişi sayısını ve tercihleri sor.","Yemek planı","Haftalık yemek planı öner.","Ev düzeni","Ev işlerini paylaşmayı planlayalım."],
                ["Seyahat","Süreyi, bütçeyi ve ulaşımı sor. Alternatif rotalar sun. Rezervasyon yaptığını söyleme.","Rota çiz","Bir seyahat rotası düşünelim.","Valiz hazırla","Valizimi planlayalım."],
                ["İş ve toplantı","Öncelikleri belirle. Kararları, sorumluları ve açık konuları ayır. İletileri taslak olarak sun.","Toplantı hazırlığı","Görüşmeye hazırlanmama yardım et.","E-posta taslağı","Bir e-posta taslağı yazalım."],
                ["Rutinler","Küçük, sürdürülebilir alışkanlıklar planla. Tercihlerime göre nazik öneriler sun.","Yeni alışkanlık","Bir alışkanlık seçelim.","Haftam","Geçen haftamı değerlendirelim."]
              ].map(([roleTitle,persona,l1,c1,l2,c2])=>html`<button key=${roleTitle} type="button" onClick=${()=>setChanges(prev=>({...prev,roleTitle,persona,quickActions:[{label:l1,command:c1},{label:l2,command:c2}]}))}>${roleTitle}</button>`)}</div>
            </details>
            <label>Karşılama mesajı<input required maxlength="120" value=${edited.mobileUi.greeting} onInput=${e=>change("greeting",e.target.value)}/></label>
            <label>Logo · 500 KB’a kadar<input type="file" accept="image/png,image/jpeg,image/webp" onChange=${uploadLogo}/></label>
            ${edited.avatarUrl && html`<button type="button" class="fs-btn" onClick=${()=>change("avatarUrl","")}>Şablon simgesini kullan</button>`}
            <details><summary>Başlangıç kısayolları</summary>
            ${edited.mobileUi.quickActions.map((qa,i)=>html`<div key=${i} class="aps-shortcut">
              ${["label","command"].map(k=>html`<label key=${k}>${i+1}. ${k==="label"?"Başlık":"Komut"}
                <input required aria-label=${(i+1)+". "+(k==="label"?"Başlık":"Komut")} maxlength=${k==="label"?36:180} value=${qa[k]} onInput=${e=>change("quickActions",edited.mobileUi.quickActions.map((item,j)=>i===j?{...item,[k]:e.target.value}:item))}/></label>`)}
            </div>`)}</details>
            <button type="submit" class="fs-btn primary" disabled=${!!busy || !Object.keys(changes).length || edited.name.trim().length<2}>Değişiklikleri kaydet</button>
          </form>
          <div class="aps-card">
            <div class="aps-card-head">
              <h3>Asistan şablonu</h3>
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
              <h3>Renk ve görünüm</h3>
              <span class="fs-badge info">${ui.paletteObj?.name || "Canlı Palet"}</span>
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
              <input aria-label="Telefon arayüzünü doğal dille geliştir" value=${evolveDraft} onInput=${(e) => setEvolveDraft(e.target.value)} placeholder="Örn: Mercan renk paletine geç veya Hızlı Teklif düğmesi ekle…"/>
              <button type="submit" class="fs-btn primary" disabled=${busy === "evolve" || !evolveDraft.trim()}>Uygula</button>
            </form>

            <div class="aps-chip-row" aria-label="Hazır sesli tercihler">
              ${[
                "Mercan renk paleti yap",
                "Gündüz sade yap",
                "Hızlı Tahsilat düğmesi ekle",
                "Komuta kartına geç ve zümrüt yap"
              ].map((cmd) => html`<button type="button" key=${cmd} class="aps-chip" onClick=${() => patchMobileUi({ command: cmd }, "chip")}>${cmd}</button>`)}
            </div>
          </div>
          <div class="aps-card">
            <div class="aps-card-head">
              <h3>Telefona kur</h3>
              <span class="fs-badge info">${agent.cloudActive === false ? "Bulut Duraklatıldı" : "7/24 Bulut Bağlı"}</span>
            </div>
            <p class="aps-autopilot-sub">Android için APK paketini indir. iPhone veya iPad’de ana ekran profilini kur.</p>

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

        </div>

        <aside class="aps-phone-col" aria-label="Canlı Telefon Önizlemesi">
          <${MobilePhonePreview} key=${edited?.id}
            agent=${edited}
            catalog=${catalog}
            standalone=${false}
            onSpeak=${onSpeak}/>
        </aside>
      </section>`;
    }

    return { BeginnerAutopilotBar, MobilePhonePreview, PhoneAppStudio };
  };
})(window);
