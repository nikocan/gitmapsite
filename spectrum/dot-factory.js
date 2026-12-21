(function () {
  "use strict";

  const tl = (k) => ((Number(k) || 0) / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";

  const MINI_SB_PATHS = {
    heart: ["M12 21s-7-4.5-9.2-9A5.4 5.4 0 0 1 12 6.2 5.4 5.4 0 0 1 21.2 12C19 16.5 12 21 12 21z"],
    droplet: ["M12 2.7l5.3 6.2a7 7 0 1 1-10.6 0L12 2.7z"],
    pill: ["M10.5 20.5 19 12a4.95 4.95 0 1 0-7-7L3.5 13.5a4.95 4.95 0 1 0 7 7z", "M8.5 8.5l7 7"],
    pulse: ["M3 12h4l2.2-5.5L13 18l2.5-6H21"],
    moon: ["M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"],
    nutrition: ["M12 20c4.5 0 7-3.4 7-7.5 0-3.2-2-5.5-4.5-5.5-1.1 0-1.9.4-2.5 1-.6-.6-1.4-1-2.5-1C7 7 5 9.3 5 12.5 5 16.6 7.5 20 12 20z"],
    stethoscope: ["M4 4v5a4 4 0 0 0 8 0V4", "M8 13v3a5 5 0 0 0 10 0v-2"],
    dumbbell: ["M6 7v10", "M18 7v10", "M3 9v6", "M21 9v6", "M6 12h12"],
    runner: ["M6 17l3-4 4 1 3-4", "M10 10l4-1 3 3", "M9 21l2-5"],
    users: ["M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2", "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"],
    chart: ["M4 19h16", "M7 15v-4", "M12 15V7", "M17 15v-6"],
    box: ["M21 8l-9-5-9 5v8l9 5 9-5z", "M12 13v8.5"],
    calendar: ["M4 6h16v14H4z", "M8 3v4", "M16 3v4", "M4 10h16"],
    check: ["M9 11l3 3L22 4", "M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"],
    wallet: ["M3 7h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z", "M16 13h5"],
    receipt: ["M6 3h12v18l-3-2-3 2-3-2-3 2V3z", "M9 8h6"],
    coins: ["M11 10a6 3 0 1 0 0-6 6 3 0 0 0 0 6z", "M5 7v8c0 1.66 2.69 3 6 3s6-1.34 6-3V7"],
    truck: ["M3 6h11v9H3z", "M14 9h4l3 3v3h-7z"],
    sparkles: ["M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9z"],
    globe: ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", "M2 12h20"],
    camera: ["M4 8h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z"],
    mail: ["M3 6h18v12H3z", "M3 7l9 6 9-6"],
    bell: ["M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"],
    shield: ["M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"],
    briefcase: ["M4 7h16v12H4z", "M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2", "M4 12h16"]
  };
  const MINI_CERAMIC_ICONS = new Set(["heart", "pulse", "stethoscope", "pill", "droplet", "nutrition", "calendar"]);


  function fallbackA2UIFromSurface(surface, activeAgent) {
    if (!surface) return null;
    if (surface.kind === "approval") {
      return {
        id: "surf-app-" + (surface.approvalId || "1"),
        type: "approval",
        badge: "Güvenlik Kalkanı · İnsan Onayı",
        title: surface.title || "Onay Gerekli",
        subtitle: surface.summary || "",
        requiresApproval: true,
        meta: { approvalId: surface.approvalId }
      };
    }
    if (surface.kind === "preview_publish") {
      return {
        id: "surf-pub-" + (surface.approvalId || "1"),
        type: "preview_publish",
        badge: "Anlık Web Çözümü · İnsan Onaylı",
        title: surface.title || "Web Taslağı",
        subtitle: surface.summary || "",
        requiresApproval: true,
        items: (surface.highlights || []).map((h) => ({ title: h, badge: "Hazır", tone: "ok" })),
        meta: { approvalId: surface.approvalId }
      };
    }
    if (surface.kind === "mail_summary") {
      return {
        id: "surf-mail",
        type: "mail_summary",
        badge: "Canlı E-Posta Özeti",
        title: surface.title || "E-Posta Özeti",
        kpis: surface.kpis || [],
        items: (surface.items || []).map((it) => ({ title: it.subject, subtitle: `${it.from} · ${it.summary}`, badge: it.priority, tone: it.priority === "Acil" ? "warn" : "info" }))
      };
    }
    if (surface.kind === "kpi_overview") {
      return {
        id: "surf-kpi",
        type: "briefing",
        badge: "Canlı Ölçüm Özeti",
        title: surface.title || `${activeAgent?.name || "Ajan"} Özeti`,
        kpis: surface.kpis || [],
        items: (surface.modules || []).map((m) => ({ title: m.title, subtitle: `${m.recordCount} kayıt · ${m.openCount} açık · ${m.sum}`, badge: "v" + m.version }))
      };
    }
    if (surface.kind === "module" || surface.kind === "note") {
      return {
        id: "surf-mod-" + (surface.moduleId || "1"),
        type: surface.kind === "note" ? "note" : "module",
        badge: `Canlı Modül · v${surface.version || 1}`,
        title: surface.title || "Modül",
        kpis: surface.kpis || [],
        items: (surface.records || []).slice(0, 8).map((r) => ({ id: r.id, title: r.title, subtitle: r.created, status: r.status, amountKurus: r.amountKurus })),
        meta: { moduleId: surface.moduleId, version: surface.version, records: surface.records }
      };
    }
    return {
      id: "surf-welcome",
      type: "briefing",
      badge: activeAgent?.name || "Hazır",
      title: surface.title || activeAgent?.name || "Kişisel Ajan",
      subtitle: surface.subtitle || activeAgent?.roleTitle || "",
      items: (surface.examples || []).map((ex) => ({ title: ex, subtitle: "Dokunarak çalıştır", badge: "Komut", tone: "info" }))
    };
  }

  window.GitmappDotFactory = function ({ React, html, Icon, api, toast, go }) {
    const { useState, useEffect, useMemo, useRef } = React;
    const M3D = window.GitmappAgentMobile3D
      ? window.GitmappAgentMobile3D({ React, html, Icon, api, toast, go })
      : null;
    const CloudUI = window.GitmappAgentCloudMobile
      ? window.GitmappAgentCloudMobile({ React, html, Icon, api, toast, go })
      : null;
    const APS = window.GitmappAgentPhoneStudio
      ? window.GitmappAgentPhoneStudio({ React, html, Icon, api, toast, go })
      : null;
    const Eco = window.GitmappAssistantEcosystem
      ? window.GitmappAssistantEcosystem({ React, html, Icon, api, toast, go })
      : null;

    const readHashParams = () => {
      const h = String(location.hash || "");
      const qs = h.includes("?") ? h.slice(h.indexOf("?")) : "";
      const sp = new URLSearchParams(qs);
      const sekme = sp.get("sekme") || "";
      const kaynak = sp.get("kaynak") || "";
      const agent = sp.get("agent") || "";
      return {
        tab: ["sahne", "telefon", "sihirbaz", "paketler", "guvenlik", "bulut", "araclar", "vitrin"].includes(sekme) ? sekme : "",
        standalone: ["pwa", "mobil"].includes(kaynak),
        agent
      };
    };

    // ==================== 1) KİŞİSEL AJAN STÜDYOSU & DOT FABRİKASI (#dot-fabrika) ====================
    function DotFactoryPage({ auth, openAuth, startTemplate, myApps = [], go: navGo }) {
      const [catalog, setCatalog] = useState(null);
      const [state, setState] = useState(null);
      const [tab, setTab] = useState(() => readHashParams().tab || "sahne");
      const [standaloneMode, setStandaloneMode] = useState(() => readHashParams().standalone);
      const [selectedId, setSelectedId] = useState(null);
      const [skillReply, setSkillReply] = useState(null);
      const [surface, setSurface] = useState(null);
      const [latestA2ui, setLatestA2ui] = useState(null);
      const [suggestions, setSuggestions] = useState([]);
      const [deckOpen, setDeckOpen] = useState(true);
      const [deckIndex, setDeckIndex] = useState(0);
      const [draft, setDraft] = useState("");
      const [listening, setListening] = useState(false);
      const [busy, setBusy] = useState("");
      // v9.35 — asistan silme (onaylı)
      const [delAgent, setDelAgent] = useState(null);
      const [voiceReplyOn, setVoiceReplyOn] = useState(false);
      const [installerPack, setInstallerPack] = useState(null);
      const [frontierCat, setFrontierCat] = useState("all");
      const [previewScenario, setPreviewScenario] = useState(null);
      const tryDialogRef = useRef(null);
      const [showcaseTick, setShowcaseTick] = useState(0);

      useEffect(() => {
        const dlg = tryDialogRef.current;
        if (!dlg) return;
        if (previewScenario) {
          if (!dlg.open && typeof dlg.showModal === "function") dlg.showModal();
        } else if (dlg.open && typeof dlg.close === "function") {
          dlg.close();
        }
      }, [previewScenario]);

      const changeScope = async (nextScope) => {
        if (!selectedId) return;
        try {
          await api("PATCH", `/api/dot-factory/agents/${encodeURIComponent(selectedId)}`, { scope: nextScope });
          toast?.("Çalışma kapsamı güncellendi");
          await load(selectedId);
        } catch (e) {
          toast?.(e.message || "Kapsam güncellenemedi.");
        }
      };

      const deleteAgent = async () => {
        if (!delAgent || busy === "delete") return;
        setBusy("delete");
        try {
          await api("DELETE", `/api/dot-factory/agents/${encodeURIComponent(delAgent.id)}`);
          toast?.(`“${delAgent.name}” silindi`);
          if (delAgent.id === selectedId) { setSelectedId(null); setSurface(null); setLatestA2ui(null); }
          setDelAgent(null);
          await load();
        } catch (e) {
          toast?.(e.message || "Asistan silinemedi.");
        } finally {
          setBusy("");
        }
      };

      const loadSuggestions = async (agentId) => {
        if (!auth?.user || !agentId) { setSuggestions([]); return; }
        try {
          const r = await api("GET", `/api/dot-factory/agents/${agentId}/suggestions`);
          setSuggestions(Array.isArray(r?.suggestions) ? r.suggestions : []);
        } catch {
          setSuggestions([]);
        }
      };

      const load = async (keepId) => {
        try {
          const cat = await api("GET", "/api/dot-factory/catalog");
          setCatalog(cat);
          if (auth?.user) {
            const st = await api("GET", "/api/dot-factory/state");
            setState(st);
            const hashMatch = String(location.hash || "").match(/[?&]agent=([^&]+)/);
            const hashAgentId = hashMatch ? decodeURIComponent(hashMatch[1]) : "";
            const target = st.agents.find((a) => a.id === (keepId || hashAgentId || selectedId)) || st.agents[0];
            if (target) {
              setSelectedId(target.id);
              const revTurns = [...(target.turns || [])].reverse();
              const lastSurface = revTurns.find((t) => t.surface)?.surface || null;
              const lastA2 = revTurns.find((t) => t.a2ui)?.a2ui || null;
              if (lastSurface) setSurface(lastSurface);
              if (lastA2) setLatestA2ui(lastA2);
              loadSuggestions(target.id);
            } else {
              setSuggestions([]);
            }
          } else {
            setState(null);
            setSuggestions([]);
          }
        } catch (e) { toast(e.message); }
      };

      useEffect(() => {
        load();
        const onHash = () => {
          const p = readHashParams();
          setStandaloneMode(p.standalone);
          if (p.tab) setTab(p.tab);
          if (p.agent) setSelectedId(p.agent);
        };
        const onReady = (ev) => {
          const d = ev?.detail || {};
          if (d.tab) setTab(d.tab);
          if (d.agent?.id) void load(d.agent.id);
        };
        window.addEventListener("hashchange", onHash);
        window.addEventListener("gm:personal-agent-ready", onReady);
        return () => {
          window.removeEventListener("hashchange", onHash);
          window.removeEventListener("gm:personal-agent-ready", onReady);
        };
      }, [auth?.user?.id]);

      const activeAgent = state?.agents?.find((a) => a.id === selectedId) || null;
      const voiceRef = useRef(null), speakOwnerRef = useRef(null), ownerRef = useRef("");
      ownerRef.current = (auth?.user?.id || "") + ":" + (activeAgent?.id || "");
      const stopVoice = () => {
        const session = voiceRef.current; voiceRef.current = null;
        session?.close(); setListening(false);
        window.dispatchEvent(new CustomEvent("gm:dot-voice-busy", { detail: { source: "dotFactory", busy: false } }));
      };
      useEffect(() => { stopVoice(); return stopVoice; }, [auth?.user?.id, activeAgent?.id]);
      useEffect(() => {
        const hidden = () => { if (document.hidden) stopVoice(); };
        const stopOther = event => { if (event.detail?.source !== "dotFactory") stopVoice(); };
        addEventListener("pagehide", stopVoice); document.addEventListener("visibilitychange", hidden); addEventListener("gm:voice-stop-all", stopOther);
        return () => { removeEventListener("pagehide", stopVoice); document.removeEventListener("visibilitychange", hidden); removeEventListener("gm:voice-stop-all", stopOther); };
      }, []);

      const deckCards = useMemo(() => {
        if (!activeAgent) return [];
        const cards = [];
        const primaryCard = latestA2ui || fallbackA2UIFromSurface(surface, activeAgent);
        if (primaryCard) cards.push(primaryCard);
        for (const s of suggestions) {
          if (!cards.some((c) => c.id === s.id)) cards.push(s);
        }
        if (!cards.length && activeAgent.modules?.[0]) {
          const m = activeAgent.modules[0];
          cards.push({
            id: "mod-" + m.id,
            type: "module",
            badge: `Canlı Modül · v${m.version}`,
            title: m.title,
            kpis: m.kpis,
            items: (m.records || []).slice(0, 8).map((r) => ({ id: r.id, title: r.title, subtitle: r.created, status: r.status, amountKurus: r.amountKurus })),
            meta: { moduleId: m.id, version: m.version, records: m.records }
          });
        }
        return cards;
      }, [activeAgent?.id, activeAgent?.version, surface, latestA2ui, suggestions]);

      useEffect(() => {
        if (deckIndex >= deckCards.length && deckCards.length > 0) setDeckIndex(0);
      }, [deckCards.length]);

      const spawnFromBlueprint = async (bp) => {
        if (!auth?.user) { openAuth("Kendi Oti asistanını üretmek için giriş yap."); return; }
        setBusy(bp.id);
        try {
          const r = await api("POST", "/api/dot-factory/agents", { blueprintId: bp.id });
          toast(`${r.agent.name} üretildi ve hazır`);
          setTab("sahne");
          await load(r.agent.id);
          window.GitmappCelebration?.celebrate?.({
            headline: "Yeni Asistanın Hazır!",
            title: r.agent.name,
            subtitle: `${bp.name} şablonuyla arka plan hafızası ve modülleriyle kuruldu.`,
            badges: ["Arka Plan Aktif", "Hemen Kullanılabilir"],
            primaryLabel: "Asistanı Aç",
            onPrimary: () => setTab("telefon")
          });
        } catch (e) { toast(e.message); }
        finally { setBusy(""); }
      };

      const spawnFromFrontier = async (item) => {
        if (!auth?.user) { openAuth("Bu akıllı asistanı kurmak ve telefonuna indirmek için giriş yap."); return; }
        setBusy(item.id);
        try {
          const r = await api("POST", "/api/dot-factory/agents", { frontierId: item.id });
          setPreviewScenario(null);
          toast(`${r.agent.name} özel telefon uygulaması ve mini modülleriyle kuruldu`);
          setTab("telefon");
          await load(r.agent.id);
          window.GitmappCelebration?.celebrate?.({
            headline: "Kişisel Asistan & Telefon Hazır!",
            title: r.agent.name,
            subtitle: "Özel telefon uygulaması, modüller ve başlangıç verileri kuruldu.",
            badges: ["Arka Plan Aktif", "Telefon Uygulaması", "Hazır Modüller"],
            primaryLabel: "Telefonda Gör",
            onPrimary: () => setTab("telefon")
          });
        } catch (e) { toast(e.message); }
        finally { setBusy(""); }
      };

      const sendPromptFromTrack = (promptText) => {
        if (!auth?.user || !activeAgent) {
          const sample = (catalog?.frontierShowcase || [])[0];
          if (sample) setPreviewScenario(sample);
          else setTab("sihirbaz");
          return;
        }
        setDraft(promptText);
        setTab("sahne");
        toast("Örnek komut sahneye aktarıldı; Gönder'e dokunabilirsin.");
      };

      const toolsClose=useRef(null);
      useEffect(()=>()=>toolsClose.current?.(), [auth?.user?.id,activeAgent?.id]);
      const openTools=(seed="")=>{
        if (!activeAgent || !auth?.user) return;
        if (!window.GitmappAgentTools) {toast("Araçlar yüklenemedi. Sayfayı yenile.");return;}
        const owner=ownerRef.current;
        toolsClose.current?.();
        toolsClose.current=window.GitmappAgentTools({api,agent:activeAgent,go:navGo||go,seed,current:()=>ownerRef.current===owner});
      };
      const speak = async (msgText = null, channel = "text", fromTool = false) => {
        const message = String(msgText ?? draft).trim();
        if (!activeAgent || !message) return { error: "Asistan veya mesaj bulunamadı." };
        const toolCommand=message.match(/^\/?(?:araçlarım|araç)(?:\s+([a-zA-Z0-9._:/-]+))?[.!]?$/iu);
        if(toolCommand && msgText===null && !fromTool){
          openTools(toolCommand[1]||"");setDraft("");return {opened:true};
        }
        const skill = /^(becerilerim|beceri (ekle|güncelle|geri al|kaldır)|openrouter ile)(\s|$)/u.test(message.normalize("NFC").toLocaleLowerCase("tr"));
        if (skill && (fromTool || voiceRef.current)) {
          const error = "Beceriler için sesli görüşmeyi bitirip komutu yaz.";
          toast(error);
          return { error };
        }
        if (!fromTool && voiceRef.current) {
          if (voiceRef.current.sendText(message)) { if (msgText === null) setDraft(""); return { queued: true }; }
          return { error: "Ses bağlantısı hazırlanıyor." };
        }
        if (speakOwnerRef.current) return { error: "Bir işlem sürüyor. Tamamlanmasını bekle." };
        const owner = ownerRef.current, operation = {};
        const speechAccount = () => window.__gmConversation?.getContext?.()?.provider ?? "gitmapp";
        const provider = speechAccount();
        speakOwnerRef.current = operation; setBusy("speak");
        window.GitmappDotAudio?.unlock?.(); window.GitmappDotAudio?.startThinking?.();
        try {
          const r = await api("POST", `/api/dot-factory/agents/${activeAgent.id}/speak`, { message, channel, manualSkill: skill && !fromTool && (msgText === null || message === "Becerilerim") });
          if (ownerRef.current !== owner) return r;
          if (r.intent === "personal_skill") {
            setSkillReply({ owner, text: r.reply });
            if (msgText === null) setDraft("");
            return r;
          }
          setSkillReply(null);
          setSurface(r.surface); if (r.a2ui) setLatestA2ui(r.a2ui); setDeckOpen(true); setDeckIndex(0);
          if (msgText === null) setDraft("");
          if (!fromTool && !voiceRef.current && voiceReplyOn && r.reply && provider === speechAccount()) {
            void window.GitmappDotAudio?.speak?.(r.reply, { provider });
          }
          await load(activeAgent.id);
          if (r.celebration || r.createdModuleId) {
            const cel = r.celebration || {
              headline: "Modülün Hazır ve Çalışıyor!",
              title: r.surface?.title || "Yeni Çalışan Modül",
              subtitle: r.reply || "Arka planı ve otomatik testi tamamlandı.",
              badges: ["Arka Plan Aktif", r.testReport?.score ? (r.testReport.score + " Test Geçti") : "Kullanıma Hazır"]
            };
            window.GitmappCelebration?.celebrate?.({
              ...cel,
              primaryLabel: "Telefonda Aç",
              onPrimary: () => setTab("telefon")
            });
          }
          return r;
        } catch (error) {
          if (ownerRef.current === owner) toast(error.message);
          return { error: error.message || "İşlem tamamlanamadı." };
        } finally {
          window.GitmappDotAudio?.stopThinking?.();
          if (speakOwnerRef.current === operation) { speakOwnerRef.current = null; setBusy(""); }
        }
      };

      const startVoice = () => {
        if (voiceRef.current) { stopVoice(); return; }
        if (!activeAgent || (!window.GitmappGeminiLive && !window.GitmappOpenAIRealtime)) { toast("Önce asistanını aç. Sesli görüşme Gemini 4 Live ile çalışır."); return; }
        if (speakOwnerRef.current) { toast("Önceki yanıtı bekle."); return; }
        const owner = ownerRef.current, agentId = activeAgent.id, voiceSessionId = crypto.randomUUID();
        window.dispatchEvent(new CustomEvent("gm:voice-stop-all", { detail: { source: "dotFactory" } }));
        window.GitmappDotAudio?.stopSpeaking?.();
        window.dispatchEvent(new CustomEvent("gm:dot-voice-busy", { detail: { source: "dotFactory", busy: true } }));
        setListening(true);
        // Birincil Gemini 4 Live; sağlayıcı/bağlantı hatasında otomatik OpenAI yedeği (Oti ile aynı kural).
        const startEngine = engine => {
          const isGemini = engine === "gemini";
          let connected = false;
          const client = isGemini ? window.GitmappGeminiLive : window.GitmappOpenAIRealtime;
          const session = client.createSession({
            connect: isGemini
              ? ({ signal, resumptionHandle }) => api("POST", `/api/dot-factory/mobile/${encodeURIComponent(agentId)}/live-token`, { voiceSessionId, renewalId: crypto.randomUUID(), provider: "gitmapp", resumptionHandle }, signal)
              : ({ sdp, signal }) => api("POST", `/api/dot-factory/mobile/${encodeURIComponent(agentId)}/voice`, { sdp, voiceSessionId, renewalId: crypto.randomUUID(), provider: "gitmapp" }, signal),
            history: (activeAgent.turns || []).map(turn => ({ role: turn.role === "user" ? "user" : "assistant", text: turn.text })),
            ...(isGemini ? {} : { toolResponse: { tools: [], tool_choice: "none" } }),
            onToolCall: call => {
              if (voiceRef.current !== session || ownerRef.current !== owner || call.name !== "agent_command") return { error: "Ses oturumu veya asistan değişti." };
              return speak(call.args?.message, "voice", true);
            },
            onError: error => { if (voiceRef.current === session && ownerRef.current === owner && connected) toast(error.message || "Ses bağlantısı kapandı."); },
            onClose: () => { if (voiceRef.current === session) stopVoice(); }
          });
          voiceRef.current = session;
          session.ready.then(() => { connected = true; }).catch(error => {
            if (voiceRef.current !== session) return;
            if (isGemini && window.GitmappOpenAIRealtime && window.GitmappGeminiLive.canFallback?.(error)) {
              voiceRef.current = null;
              try { session.close(); } catch {}
              toast("Gemini 4 Live bağlanamadı, yedek ses motoruna geçiliyor…");
              startEngine("openai");
              return;
            }
            if (ownerRef.current === owner) toast(error?.message || "Ses bağlantısı açılamadı.");
            stopVoice();
          });
        };
        startEngine(window.GitmappGeminiLive ? "gemini" : "openai");
      };

      const decideApproval = async (aid, approve) => {
        if (!aid) return;
        try {
          const r = await api("POST", `/api/dot-factory/approvals/${aid}/decide`, { approve });
          if (approve && r?.published?.liveUrl) {
            toast(`Web sayfası yayında: ${r.published.slug}`);
          } else {
            toast(approve ? "İşlem onaylandı" : "İşlem reddedildi");
          }
          await load(activeAgent?.id);
        } catch (ex) { toast(ex.message); }
      };

      const toggleRecordStatus = async (rec) => {
        try {
          const next = rec.status === "tamamlandi" ? "acik" : "tamamlandi";
          const r = await api("PATCH", `/api/dot-factory/records/${rec.id}`, { status: next });
          setSurface((prev) => prev ? { ...prev, kpis: r.module.kpis, records: r.module.records } : prev);
          setLatestA2ui((prev) => prev ? {
            ...prev,
            kpis: r.module.kpis,
            items: (r.module.records || []).slice(0, 8).map((x) => ({ id: x.id, title: x.title, subtitle: x.created, status: x.status, amountKurus: x.amountKurus }))
          } : prev);
          await load(activeAgent?.id);
        } catch (ex) { toast(ex.message); }
      };

      const togglePerm = async (key) => {
        if (!activeAgent) return;
        const next = { ...activeAgent.permissions, [key]: !activeAgent.permissions[key] };
        try {
          await api("PATCH", `/api/dot-factory/agents/${activeAgent.id}`, { permissions: next });
          toast("Güvenlik kalkanı güncellendi");
          await load(activeAgent.id);
        } catch (ex) { toast(ex.message); }
      };

      const toggleConnector = async (key) => {
        if (!activeAgent) return;
        const next = { ...(activeAgent.connectors || {}), [key]: !activeAgent.connectors?.[key] };
        try {
          await api("PATCH", `/api/dot-factory/agents/${activeAgent.id}`, { connectors: next });
          toast("Bağdaştırıcı durumu güncellendi");
          await load(activeAgent.id);
        } catch (ex) { toast(ex.message); }
      };

      const changeAtmosphere = async (atmoId) => {
        if (!activeAgent) return;
        try {
          await api("PATCH", `/api/dot-factory/agents/${activeAgent.id}`, { atmosphere: atmoId });
          await load(activeAgent.id);
        } catch (ex) { toast(ex.message); }
      };

      const handleCardAction = (act) => {
        if (!act) return;
        if (act.kind === "command" && act.command) {
          speak(act.command);
          return;
        }
        if (act.kind === "open_url" && act.url && /^https?:\/\//i.test(act.url)) {
          window.open(act.url, "_blank", "noopener,noreferrer");
          return;
        }
        if (act.kind === "open_view" && act.target) {
          if (["guvenlik", "sahne", "sihirbaz", "paketler", "bulut", "telefon", "araclar", "vitrin"].includes(act.target)) setTab(act.target);
          else go?.(act.target);
        }
      };

      const openModuleOnDeck = (m) => {
        const modCard = {
          id: "mod-" + m.id,
          type: "module",
          badge: `Modül · v${m.version}`,
          title: m.title,
          kpis: m.kpis,
          items: (m.records || []).slice(0, 8).map((r) => ({ id: r.id, title: r.title, subtitle: r.created, status: r.status, amountKurus: r.amountKurus })),
          meta: { moduleId: m.id, version: m.version, records: m.records }
        };
        setSurface({ kind: "module", moduleId: m.id, title: m.title, version: m.version, kpis: m.kpis, fields: m.fields, records: m.records });
        setLatestA2ui(modCard);
        setDeckOpen(true);
        setDeckIndex(0);
      };

      if (standaloneMode && APS) {
        if (!auth?.user) {
          return html`<section class="df-wrap am3-root" aria-label="Telefon Uygulaması Giriş">
            <div class="fs-panel" style=${{ maxWidth: "460px", margin: "24px auto", textAlign: "center", padding: "24px" }}>
              <h2 style=${{ margin: "0 0 6px" }}>Kişisel Ajan Telefon Uygulamanı Aç</h2>
              <p style=${{ color: "var(--muted)", margin: "0 0 14px" }}>7/24 bulut ve telefon görünümüne bağlanmak için giriş yap.</p>
              <button type="button" class="fs-btn primary" onClick=${() => openAuth("Telefon ajanını açmak için giriş yap.")}>Giriş Yap / Başla</button>
            </div>
          </section>`;
        }
        return html`<${APS.MobilePhonePreview} key=${activeAgent?.id}
          agent=${activeAgent}
          catalog=${catalog}
          standalone=${true}
          onSpeak=${(cmd) => speak(cmd)}/>`;
      }

      return html`<section class="df-wrap am3-root" aria-label="Kişisel Ajan Stüdyosu ve Oti Fabrikası">
        <header class="df-hero">
          <div>
            <h1>Asistanlarım</h1>
            <p>Sesle veya yazarak telefonuna mini uygulamalar kuran, 148+ hazır aracı bağlayan ve işini takip eden kişisel yapay zekâ asistanını üret veya örnekleri dene.</p>
            <div class="fs-actions">
              <button type="button" class="fs-btn primary" onClick=${() => setTab("sihirbaz")}><${Icon} n="sparkles" s=${15}/> Adım adım kur</button>
              <button type="button" class="fs-btn" onClick=${() => setTab("araclar")}><${Icon} n="grid" s=${15}/> 148+ Hazır Araç</button>
              <button type="button" class="fs-btn" onClick=${() => setTab("paketler")}><${Icon} n="download" s=${15}/> Örnek Asistanlar</button>
              ${window.GitmappInfoHelp?.render?.("dot-fabrika")}
            </div>
          </div>
        </header>

        ${APS && html`<${APS.BeginnerAutopilotBar} auth=${auth} openAuth=${openAuth} onCreated=${async (ag) => {
          setTab("telefon");
          await load(ag.id);
          window.GitmappCelebration?.celebrate?.({
            headline: "Kişisel Asistanın Hazır!",
            title: ag?.name || "Yeni Asistan",
            subtitle: "Arka plan servisi, telefon uygulaması ve çalışma modülleri kuruldu.",
            badges: ["Arka Plan Aktif", "Ses & Yazı Hazır", "Mobil Uygulama"],
            primaryLabel: "Telefonda Aç",
            onPrimary: () => setTab("telefon")
          });
        }}/>`}

        <nav class="fs-tabs df-nav-pills" role="tablist" aria-label="Kişisel Ajan görünümleri">
          ${[
            ["sahne", `Asistanlar (${state?.agents?.length || 0})`],
            ["telefon", "Telefon ve görünüm"],
            ["araclar", "Hazır Araçlar (148+)"],
            ["vitrin", "Keşfet & Uyarla"],
            ["sihirbaz", "İhtiyaç Sihirbazı"],
            ["paketler", `Örnek Asistanlar (${(catalog?.frontierShowcase?.length || 6) + (catalog?.packs?.length || 6)})`],
            ["guvenlik", `Güvenlik & Bağdaştırıcı (${state?.summary?.pendingApprovals || 0})`],
            ["bulut", "Bulut, Mobil & Beceriler"],
          ].map(([k, l]) => html`<button type="button" role="tab" key=${k} aria-selected=${tab === k} class=${"fs-tab" + (tab === k ? " on" : "")} onClick=${() => setTab(k)}>${l}</button>`)}
        </nav>

        ${tab === "sahne" && html`
          ${!auth?.user ? html`<div style=${{ display: "flex", flexDirection: "column", gap: "16px" }}>
            ${M3D && html`<${M3D.InteractiveMobilePromoDemo} catalog=${catalog} onPickPack=${(p) => setInstallerPack(p)} onStartWizard=${() => setTab("sihirbaz")}/>`}
            <div class="fs-panel" style=${{ textAlign: "center", padding: "24px" }}>
              <h2 style=${{ margin: "0 0 6px" }}>Kendi Kişisel Ajanlarını Bulutta Çalıştırmak İçin Giriş Yap</h2>
              <p style=${{ color: "var(--muted)", margin: "0 0 14px" }}>Ürettiğin tüm kişisel ajanlar, modüllerin ve kayıtların yalnızca senin hesabında şifreli ve izole saklanır.</p>
              <div><button type="button" class="fs-btn primary" onClick=${() => openAuth("Kişisel ajanını kurmak ve kaydetmek için giriş yap.")}>Giriş Yap / Başla</button></div>
            </div>
          </div>` : !state?.agents?.length ? html`<div style=${{ display: "flex", flexDirection: "column", gap: "16px" }}>
            ${M3D ? html`<${M3D.AgentDiscoveryWizard} catalog=${catalog} auth=${auth} openAuth=${openAuth} onCreated=${async (ag) => { setTab("sahne"); await load(ag.id); }}/>`
              : html`<div class="fs-panel"><b>İlk Ajanını Üret</b></div>`}
          </div>` : html`<div style=${{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div class="df-stage-layout">
              <aside class="fs-panel" aria-label="Kişisel Ajanlarım">
                <b>Ajan Ekibim (${state.agents.length})</b>
                <div class="fs-deal-list">
                  ${state.agents.map((a) => html`<div key=${a.id} class="df-agent-row" style=${{ display: "flex", gap: "6px", alignItems: "stretch" }}><button type="button"
                    style=${{ flex: 1, minWidth: 0 }}
                    class=${"fs-deal-card" + (a.id === selectedId ? " on" : "")}
                    onClick=${() => {
                      setSelectedId(a.id);
                      const rev = [...(a.turns || [])].reverse();
                      setSurface(rev.find((t) => t.surface)?.surface || null);
                      setLatestA2ui(rev.find((t) => t.a2ui)?.a2ui || null);
                      setDeckIndex(0);
                      loadSuggestions(a.id);
                    }}>
                    <div style=${{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <span class="df-agent-thumb" style=${{ background: a.accent || "#2563eb" }}>
                        ${a.avatarUrl ? html`<img src=${a.avatarUrl} alt=""/>` : html`<${Icon} n="sparkles" s=${16}/>`}
                      </span>
                      <div style=${{ flex: 1, minWidth: 0 }}>
                        <b><span style=${{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>${a.name}</span><span class="fs-badge">v${a.version}</span></b>
                        <small>${a.atmosphere?.toUpperCase?.() || "AURORA"} · ${a.modules.length} modül</small>
                      </div>
                    </div>
                  </button><button type="button" class="fs-btn sm" style=${{ minWidth: "40px", padding: "0 10px" }} aria-label=${a.name + " asistanını sil"} title="Asistanı sil" onClick=${() => setDelAgent(a)}><${Icon} n="trash" s=${15}/></button></div>`)}
                </div>
                ${delAgent && html`<div class="fs-panel" role="alertdialog" aria-labelledby="df-del-t" aria-describedby="df-del-d" style=${{ border: "1px solid rgba(220,38,38,.45)" }}>
                  <b id="df-del-t">“${delAgent.name}” silinsin mi?</b>
                  <p id="df-del-d" style=${{ margin: "6px 0 10px", fontSize: "13px" }}>Asistanın modülleri, kayıtları, rutinleri ve telefon bağlantıları silinir. Bağlı projelerin silinmez. Bu işlem geri alınamaz.</p>
                  <div style=${{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button type="button" class="fs-btn sm" disabled=${busy === "delete"} onClick=${() => setDelAgent(null)}>Vazgeç</button>
                    <button type="button" class="fs-btn sm danger" disabled=${busy === "delete"} onClick=${() => void deleteAgent()}><${Icon} n="trash" s=${14}/> ${busy === "delete" ? "Siliniyor…" : "Asistanı sil"}</button>
                  </div>
                </div>`}
                <button type="button" class="fs-btn sm primary" onClick=${() => setTab("sihirbaz")}><${Icon} n="plus" s=${14}/> Yeni Ajan Tasarla</button>
                <button type="button" class="fs-btn sm" onClick=${() => setTab("paketler")}><${Icon} n="download" s=${14}/> Örnek Asistanlar</button>
              </aside>

              <section class="am3-phone-shell is-wide" aria-label="Canlı 3B Mobil Ajan Sahnesi">
                <div class="am3-stage" data-atmosphere=${activeAgent?.atmosphere || "aurora"}>
                  <div class="am3-top-row">
                    <span class="am3-top-pill">
                      <span class=${"am3-live-dot " + (listening ? "is-listening" : busy === "speak" ? "is-thinking" : "")}></span>
                      ${activeAgent?.name} · ${activeAgent?.connectors?.google ? "Google Bağlı" : "Bulut Aktif"}
                    </span>
                    <div class="df-stage-actions">
                      <button type="button" class=${"am3-btn " + (voiceReplyOn ? "primary" : "ghost-dark")} aria-label="Yapay zekâ sesini aç veya kapat" aria-pressed=${voiceReplyOn} onClick=${() => setVoiceReplyOn((v) => !v)}>
                        <${Icon} n=${voiceReplyOn ? "volume" : "volumeX"} s=${14}/> ${voiceReplyOn ? "Ses Açık" : "Ses Kapalı"}
                      </button>
                      <details class="df-atmo-menu">
                        <summary aria-label="Atmosfer seç">Atmosfer</summary>
                        <div class="df-atmo-popover" role="group" aria-label="Sahne atmosferi">
                          ${(catalog?.atmospheres || []).map((at) => html`
                            <button type="button" key=${at.id} class=${"am3-btn " + (activeAgent?.atmosphere === at.id ? "primary" : "ghost-dark")} onClick=${(e) => {
                              e.currentTarget.closest("details")?.removeAttribute("open");
                              void changeAtmosphere(at.id);
                            }}>${at.name}</button>
                          `)}
                        </div>
                      </details>
                      <button type="button" class="am3-btn ghost-dark" onClick=${() => setTab("bulut")}><${Icon} n="phone" s=${14}/> Telefona Kur</button>
                    </div>
                  </div>

                  ${suggestions.length > 0 && html`<button type="button" class="am3-proactive-pill" onClick=${() => {
                    const sIdx = deckCards.findIndex((c) => c.type === "suggestion");
                    if (sIdx >= 0) setDeckIndex(sIdx);
                    setDeckOpen(true);
                  }}>
                    <span><${Icon} n="sparkles" s=${13}/> ${suggestions.length} proaktif öneri: ${suggestions[0].title}</span>
                    <span>İncele</span>
                  </button>`}

                  ${M3D && html`<${M3D.LivingOrbCanvas}
                    atmosphere=${activeAgent?.atmosphere || "aurora"}
                    mode=${listening ? "listening" : busy === "speak" ? "thinking" : "idle"}
                    connectors=${activeAgent?.connectors || {}}
                    compact=${deckOpen && deckCards.length > 0}
                    avatarUrl=${activeAgent?.avatarUrl || ""}/>`}

                  ${M3D && deckOpen && deckCards.length > 0 ? html`
                    <${M3D.A2UICardDeck}
                      cards=${deckCards}
                      activeIndex=${deckIndex}
                      onSelect=${setDeckIndex}
                      onDismissToOrb=${() => setDeckOpen(false)}
                      onAction=${handleCardAction}
                      onApprove=${(card) => decideApproval(card?.meta?.approvalId, true)}
                      onReject=${(card) => decideApproval(card?.meta?.approvalId, false)}
                      onToggleRecord=${toggleRecordStatus}/>
                  ` : html`<div style=${{ textAlign: "center" }}>
                    <button type="button" class="am3-btn ghost-dark" onClick=${() => setDeckOpen(true)}><${Icon} n="layers" s=${14}/> Kart Destesini Aç (${deckCards.length})</button>
                  </div>`}

                  <div style=${{ display: "flex", flexDirection: "column", gap: "8px", zIndex: 3 }}>
                    ${(activeAgent?.turns || []).length > 0 && html`<div class="fs-dot-feed" role="log" aria-label="Son konuşmalar" style=${{ maxHeight: "150px", minHeight: "80px", background: "rgba(9,13,24,0.68)", borderColor: "rgba(255,255,255,0.12)" }}>
                      ${(activeAgent?.turns || []).slice(-6).map((t) => html`<div key=${t.id} class=${"fs-msg " + (t.role === "dot" ? "dot" : "rep")} style=${t.role === "dot" ? { background: "rgba(30,41,59,0.8)", color: "#f8fafc", borderColor: "rgba(255,255,255,0.14)" } : {}}>
                        <small>${t.role === "dot" ? activeAgent.name : (t.channel === "voice" ? "Sen (Sesli)" : "Sen")}</small>
                        <div>${t.text}</div>
                      </div>`)}
                    </div>`}

                    ${skillReply?.owner === ownerRef.current && html`<div role="status" style=${{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", maxHeight: "210px", overflowY: "auto", padding: "12px", background: "#101c30", color: "#f8fafc", borderRadius: "14px" }}><button type="button" class="am3-btn ghost-dark" style=${{ float: "right", minHeight: "36px" }} onClick=${() => setSkillReply(null)}>Kapat</button>${skillReply.text}</div>`}
                    <div class="df-cmd-strip" aria-label="Hızlı sesli komutlar">
                      <button type="button" class="am3-btn ghost-dark" onClick=${()=>openTools()}>Araçlarım</button>
                      ${[
                        ["Becerilerim", "Becerilerim"],
                        ["Sorun Çözücü", "Müşteri takibi ve stok gecikmesi sorunu yaşıyorum, otomatik çözüm kur"],
                        ["Mailleri Özetle", "Bugünkü mailleri özetle"],
                        ["KPI Ölç", "Durumu ölç ve KPI özetini ekrana getir"],
                        ["Modülü Büyüt", "Modülü geliştir: öncelik ve termin tarihi alanı ekle"],
                        ["Teklif Web Sayfası", "Müşterilerim için mobil teklif web sayfası yap"]
                      ].map(([lbl, cmd]) => html`<button type="button" key=${lbl} class="am3-btn ghost-dark" disabled=${busy === "speak"} onClick=${() => speak(cmd)}>${lbl}</button>`)}
                    </div>

                    <form class="df-chat-form" onSubmit=${(e) => { e.preventDefault(); speak(); }}>
                      <input aria-label="Kişisel ajanına komut veya not yaz" value=${draft} onInput=${(e) => setDraft(e.target.value)} placeholder="Konuş veya yaz: “18.500 TL gider kaydet” / “Web teklif sayfası yap”…"/>
                      <button type="button" class=${"am3-orb-btn" + (listening ? " is-live" : "")} aria-label="Sesli konuş" onClick=${startVoice}><${Icon} n="mic" s=${20}/></button>
                      <button type="submit" class="am3-btn primary" disabled=${busy === "speak" || !draft.trim()}>Gönder</button>
                    </form>

                    ${activeAgent?.modules?.length > 0 && html`<div class="df-mod-grid" aria-label="Ajan modülleri">
                      ${activeAgent.modules.map((m) => html`<button type="button" key=${m.id} class="df-mod-card" onClick=${() => openModuleOnDeck(m)}>
                        <b>${m.title}</b>
                        <small>v${m.version} · ${m.recordCount} kayıt</small>
                      </button>`)}
                    </div>`}
                  </div>
                </div>
              </section>
            </div>

            <div class="df-nextstep-card" aria-label="Sonraki Adım Rehberi">
              <div style=${{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
                <b>Sonraki Adım · Asistanını İleri Taşı</b>
                <button type="button" class="fs-btn sm" onClick=${() => setTab("paketler")}>Tüm İleri Örnekler ›</button>
              </div>
              <div class="df-cmd-strip">
                ${[
                  ["+ Yeni Alan Ekle", `${activeAgent?.modules?.[0]?.title || "Ana"} modülüme 'Öncelik' ve 'Sorumlu' sütunu ekle`],
                  ["Web + Görsel Üret", "Sektör gündemini web'den araştır, özet notu ve konsept kapak görseli üret"],
                  ["08:30 Brifing Taslağı", "Her sabah 08:30 bekleyen işler ve öncelikli e-posta brifingi taslağı hazırla"]
                ].map(([lbl, cmd]) => html`<button type="button" key=${lbl} class="am3-btn" disabled=${busy === "speak"} onClick=${() => speak(cmd)}>${lbl}</button>`)}
              </div>
            </div>
          </div>`}
          ${auth?.user && activeAgent && html`<div style=${{ display: "flex", flexDirection: "column", gap: "12px", marginTop: "14px" }}>
            <div class="ae-card">
              <div class="ae-head">
                <div>
                  <h4>Çalışma Kapsamı: ${activeAgent.name}</h4>
                  <p class="ae-sub">Asistanının kişisel yaşam, iş ERP/CRM veya hibrit moda odaklanma dengesini seç.</p>
                </div>
                <div class="ae-acts">
                  ${[["kisisel", "Kişisel"], ["is", "İş & ERP"], ["hibrit", "Hibrit"]].map(([sk, sl]) => html`
                    <button
                      type="button"
                      key=${sk}
                      class=${"ae-chip" + ((activeAgent.scope || "hibrit") === sk ? " is-on" : "")}
                      onClick=${() => changeScope(sk)}>
                      ${sl}
                    </button>
                  `)}
                </div>
              </div>
            </div>
            ${Eco && html`<${Eco.ConnectedAccountsStrip} agent=${activeAgent} go=${navGo || go}/>`}
            ${Eco && html`<${Eco.LinkedStudioAppsPanel} agent=${activeAgent} myApps=${myApps} onChanged=${() => load(activeAgent.id)}/>`}
            ${Eco && html`<${Eco.AssistantEvaluatePublishCard} agent=${activeAgent} onPublished=${() => setShowcaseTick((x) => x + 1)}/>`}
          </div>`}
        `}

        ${tab === "sihirbaz" && html`
          ${M3D && html`<${M3D.AgentDiscoveryWizard} catalog=${catalog} auth=${auth} openAuth=${openAuth} onCreated=${async (ag) => { setTab("sahne"); await load(ag.id); }}/>`}
        `}

        ${tab === "paketler" && (() => {
          const allFrontier = catalog?.frontierShowcase || [];
          const catMap = new Map();
          allFrontier.forEach((f) => { if (!catMap.has(f.category)) catMap.set(f.category, f.categoryLabel || f.category); });
          const visibleFrontier = frontierCat === "all" ? allFrontier : allFrontier.filter((f) => f.category === frontierCat);
          const tracks = catalog?.progressionTracks || [];
          return html`<div style=${{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <div class="am3-panel">
              <div style=${{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
                <div>
                  <b>Sınırları Zorla · Gelişmiş Mobil Asistan Örnekleri</b>
                  <p style=${{ margin: "4px 0 0", color: "var(--muted)", fontSize: "13.5px" }}>Her örnek telefon ana ekranında çalışan mini uygulamalarla gelir; giriş yapmadan interaktif dene ya da tek dokunuşla kendi hesabına kur.</p>
                </div>
                <span class="fs-badge info">${allFrontier.length} İleri Vitrin</span>
              </div>
              <div class="df-filter-pills" role="group" aria-label="Sektör ve beceri süzgeci">
                <button type="button" class=${"df-filter-pill" + (frontierCat === "all" ? " is-active" : "")} aria-pressed=${frontierCat === "all"} onClick=${() => setFrontierCat("all")}>Tümü (${allFrontier.length})</button>
                ${Array.from(catMap.entries()).map(([cid, clabel]) => html`
                  <button type="button" key=${cid} class=${"df-filter-pill" + (frontierCat === cid ? " is-active" : "")} aria-pressed=${frontierCat === cid} onClick=${() => setFrontierCat(cid)}>${clabel}</button>
                `)}
              </div>
            </div>

            <div class="df-frontier-grid">
              ${visibleFrontier.map((item) => html`<article key=${item.id} class="df-frontier-card">
                <div class="df-frontier-top">
                  <div>
                    <span class="fs-badge ok">${item.badge}</span>
                    <h3 class="df-frontier-title">${item.name}</h3>
                    <small style=${{ color: "var(--muted)", fontSize: "12px" }}>${item.roleTitle}</small>
                  </div>
                  <span class="fs-badge info">${item.metric}</span>
                </div>
                <p class="df-frontier-tagline">${item.tagline}</p>

                <div class="df-mini-sb" aria-label="Ana ekran mini uygulamaları önizlemesi">
                  ${(item.springboardApps || []).slice(0, 4).map((app) => {
                    const iconPaths = MINI_SB_PATHS[app.icon] || MINI_SB_PATHS.sparkles;
                    const isCeramic = MINI_CERAMIC_ICONS.has(app.icon);
                    return html`<div key=${app.id} class="df-mini-sb-item">
                      <span class=${"df-mini-sb-ico" + (isCeramic ? " is-ceramic" : "")} style=${isCeramic ? { color: app.color || "#FF2D55" } : { background: app.color }}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          ${iconPaths.map((d, idx) => html`<path key=${idx} d=${d}/>`)}
                        </svg>
                      </span>
                      <span>${app.title}</span>
                    </div>`;
                  })}
                </div>

                <details class="df-chain-details">
                  <summary>3 Adımlı Otonom Akış & Güvenlik Sınırı</summary>
                  <div class="df-chain-list">
                    ${(item.chainDemo || []).map((st) => html`<div key=${st.step} class="df-chain-step">
                      <b>${st.step}. ${st.title}:</b> ${st.detail}
                    </div>`)}
                    <div class="df-chain-step"><b>İnsan Onayı Sınırı:</b> ${item.boundaryNote}</div>
                  </div>
                </details>

                <div class="df-frontier-actions">
                  <button type="button" class="am3-btn" onClick=${() => setPreviewScenario(item)}>
                    <${Icon} n="phone" s=${15}/> Canlı Dene
                  </button>
                  <button type="button" class="am3-btn primary" disabled=${busy === item.id} onClick=${() => spawnFromFrontier(item)}>
                    <${Icon} n="sparkles" s=${15}/> ${busy === item.id ? "Kuruluyor…" : "Bu Asistanı Kur"}
                  </button>
                </div>
              </article>`)}
            </div>

            ${tracks.length > 0 && html`<div class="am3-panel">
              <b>4 Aşamada Sınırları Zorla · Asistanını Adım Adım Güçlendir</b>
              <p style=${{ margin: "2px 0 8px", color: "var(--muted)", fontSize: "13px" }}>Tek bir mini uygulamadan başlayıp çoklu araç zinciri ve 7/24 onaylı otonomiye geç.</p>
              <div class="df-track-grid">
                ${tracks.map((tr) => html`<article key=${tr.id} class="df-track-card">
                  <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                    <span class="fs-badge info">Aşama ${tr.step}</span>
                    <span class="fs-badge ok">${tr.badge}</span>
                  </div>
                  <h4>${tr.title}</h4>
                  <p>${tr.summary}</p>
                  <button type="button" class="df-ex-pill" onClick=${() => sendPromptFromTrack(tr.examplePrompt)}>Dene: “${tr.examplePrompt}”</button>
                </article>`)}
              </div>
            </div>`}

            <div class="am3-panel">
              <b>Hazır Kişisel Ajan Paketleri · İndir & Kurulumda Şekillendir</b>
              <p style=${{ margin: 0, color: "var(--muted)", fontSize: "13.5px" }}>Bir paket seçtiğinde 3 adımlı kurulum başlar: 3B atmosferini belirle, bağdaştırıcıları tek dokunuşla aç, asistan kimliğini üret ve hemen kullan.</p>
            </div>
            <div class="am3-pack-grid">
              ${(catalog?.packs || []).map((pack) => html`<article key=${pack.id} class="am3-pack-card">
                <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                  <h3 style=${{ margin: 0, fontSize: "16px" }}>${pack.name}</h3>
                  <span class="fs-badge info">${pack.atmosphere.toUpperCase()}</span>
                </div>
                <p style=${{ margin: 0, color: "var(--muted)", fontSize: "13px", lineHeight: 1.5 }}>${pack.tagline}</p>
                <div class="am3-chip-row">
                  ${pack.connectors?.google && html`<span class="fs-badge ok">Google</span>`}
                  ${pack.connectors?.crm && html`<span class="fs-badge info">CRM</span>`}
                  ${pack.connectors?.erp && html`<span class="fs-badge info">ERP</span>`}
                  ${pack.connectors?.webPublish && html`<span class="fs-badge ok">Web Yayın</span>`}
                </div>
                <div class="df-examples">
                  ${(pack.voiceExamples || []).slice(0, 2).map((ex, i) => html`<div key=${i} class="df-ex-pill">“${ex}”</div>`)}
                </div>
                <button type="button" class="am3-btn primary" onClick=${() => setInstallerPack(pack)}><${Icon} n="download" s=${15}/> İndir & Şekillendir</button>
              </article>`)}
            </div>

            <details class="am3-panel">
              <summary style=${{ cursor: "pointer", fontWeight: 700, minHeight: "44px", display: "flex", alignItems: "center" }}>Klasik 1-Tık Oti Şablonları (${catalog?.blueprints?.length || 6})</summary>
              <div class="df-grid3" style=${{ marginTop: "12px" }}>
                ${(catalog?.blueprints || []).map((bp) => html`<article key=${bp.id} class="df-card">
                  <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <h3>${bp.name}</h3>
                    <span class="fs-badge info">${bp.category.toUpperCase()}</span>
                  </div>
                  <p>${bp.summary}</p>
                  <button type="button" class="fs-btn primary sm" disabled=${busy === bp.id} onClick=${() => spawnFromBlueprint(bp)}>Bu ajanı oluştur</button>
                </article>`)}
              </div>
            </details>
          </div>`;
        })()}

        ${tab === "guvenlik" && html`<div class="fs-grid2">
          <div class="am3-panel">
            <b>Aktif Ajan Güvenlik Kalkanı ${activeAgent ? `(${activeAgent.name})` : ""}</b>
            ${activeAgent ? html`
              ${[
                ["read_records", "Kayıtları Okuma ve Özetleme", false],
                ["write_records", "Konuşarak Kayıt Ekleme / Güncelleme", false],
                ["create_modules", "İhtiyaç Anında Yeni Modül Kurma", false],
                ["evolve_schema", "Veri Kayıpsız Modül Büyütme (Öz-Evrim)", false],
                ["summarize_mail", "E-Posta Özetleme ve Aksiyon Çıkarma", false],
                ["require_approval_external", "Dışa E-Posta / Mesaj → Zorunlu İnsan Onayı", true],
                ["require_approval_money", "Para / Ödeme / Havale → Zorunlu İnsan Onayı", true],
                ["require_approval_archive", "Veri Kaldırma / Arşiv → Zorunlu İnsan Onayı", true],
              ].map(([k, label, locked]) => html`<div key=${k} class="df-toggle-row">
                <span>${label}</span>
                ${locked
                  ? html`<span class="fs-badge ok">Kilitli Koruma ✓</span>`
                  : html`<button type="button" class=${"fs-btn sm " + (activeAgent.permissions[k] ? "success" : "")} onClick=${() => togglePerm(k)}>${activeAgent.permissions[k] ? "Açık" : "Kapalı"}</button>`}
              </div>`)}
              <b style=${{ marginTop: "6px" }}>Otomatik Bağdaştırıcılar</b>
              ${[
                ["google", "Google (Gmail, Takvim, Drive)"],
                ["crm", "CRM & Müşteri Takibi"],
                ["erp", "ERP & Nakit Akışı"],
                ["webPublish", "Anlık Web Yayın Taslağı"]
              ].map(([ck, clabel]) => html`<div key=${ck} class="df-toggle-row">
                <span>${clabel}</span>
                <button type="button" class=${"fs-btn sm " + (activeAgent.connectors?.[ck] ? "success" : "")} onClick=${() => toggleConnector(ck)}>${activeAgent.connectors?.[ck] ? "Bağlı" : "Kapalı"}</button>
              </div>`)}
              <button type="button" class="am3-btn" onClick=${() => go?.("baglantilar")}><${Icon} n="plug" s=${14}/> Bağlantılar & MCP Merkezini Aç</button>
            ` : html`<p style=${{ color: "var(--muted)" }}>İzinleri görmek için önce bir kişisel ajan üretin.</p>`}
          </div>

          <div class="am3-panel">
            <b>Onay Bekleyen Riskli İşlemler & Denetim İzi</b>
            ${(state?.approvals || []).map((ap) => html`<div key=${ap.id} class="df-guard-box">
              <b>${ap.agentName} · ${ap.kind}</b>
              <div>${ap.summary}</div>
              <div class="fs-actions">
                <button type="button" class="fs-btn success sm" onClick=${() => decideApproval(ap.id, true)}>Onayla</button>
                <button type="button" class="fs-btn danger sm" onClick=${() => decideApproval(ap.id, false)}>Reddet</button>
              </div>
            </div>`)}
            <div class="df-rec-list">
              ${(state?.audits || []).map((au) => html`<div key=${au.id} class="df-rec-item">
                <span>${au.summary}</span><small style=${{ color: "var(--muted)" }}>${au.created}</small>
              </div>`)}
            </div>
          </div>
        </div>`}

        ${tab === "telefon" && html`
          ${APS ? html`<${APS.PhoneAppStudio} key=${activeAgent?.id}
            agent=${activeAgent}
            catalog=${catalog}
            auth=${auth}
            openAuth=${openAuth}
            onReloadAgent=${(id) => load(id)}
            onSpeak=${(cmd) => speak(cmd)}
            onGoTab=${(t) => setTab(t)}/>` : html`<div class="fs-panel">Yükleniyor…</div>`}
        `}

        ${tab === "bulut" && html`
          ${!auth?.user ? html`<div class="fs-panel" style=${{ textAlign: "center", padding: "24px" }}>
            <h2 style=${{ margin: "0 0 6px" }}>Telefon Kurulumu ve 7/24 Bulut İçin Giriş Yap</h2>
            <p style=${{ color: "var(--muted)", margin: "0 0 14px" }}>Ajanının mobil QR kurulum paketine, rutinlerine ve öğrendiği becerilere ulaşmak için giriş yap.</p>
            <div><button type="button" class="fs-btn primary" onClick=${() => openAuth("Kişisel ajanını buluta ve telefonuna bağlamak için giriş yap.")}>Giriş Yap / Başla</button></div>
          </div>` : CloudUI ? html`<${CloudUI.CloudMobileStudio} agent=${activeAgent} auth=${auth} onReloadAgent=${(id) => load(id)}/>` : html`<div class="fs-panel">Yükleniyor…</div>`}
        `}

        ${tab === "araclar" && Eco && html`
          <${Eco.ToolsCatalogExplorer}
            auth=${auth}
            openAuth=${openAuth}
            activeAgentId=${selectedId}
            agents=${state?.agents || []}
            startTemplate=${startTemplate}
            onInstalled=${async (_m, aid) => { await load(aid); setTab("telefon"); }}
          />
        `}

        ${tab === "vitrin" && Eco && html`
          <${Eco.AssistantShowcaseGallery}
            auth=${auth}
            openAuth=${openAuth}
            refreshKey=${showcaseTick}
            onAdapted=${async (ag) => { await load(ag?.id); setTab("telefon"); }}
          />
        `}

        ${installerPack && M3D && html`<${M3D.AdaptivePackInstaller}
          pack=${installerPack}
          catalog=${catalog}
          auth=${auth}
          openAuth=${openAuth}
          onClose=${() => setInstallerPack(null)}
          onInstalled=${async (ag) => {
            setInstallerPack(null);
            setTab("sahne");
            await load(ag.id);
          }}/>`}

        <dialog
          ref=${tryDialogRef}
          class="df-try-dialog"
          closedby="any"
          aria-label=${previewScenario ? `${previewScenario.name} canlı telefon denemesi` : "Canlı Telefon Önizlemesi"}
          onClose=${() => setPreviewScenario(null)}>
          ${previewScenario && html`<div style=${{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div style=${{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
              <div>
                <span class="fs-badge ok">${previewScenario.badge}</span>
                <h2 style=${{ margin: "4px 0 0", fontSize: "20px" }}>${previewScenario.name}</h2>
              </div>
              <button type="button" class="fs-btn" onClick=${() => tryDialogRef.current?.close?.()}>Kapat</button>
            </div>
            <div class="df-try-body">
              <div class="df-try-info">
                <p style=${{ margin: 0, color: "var(--muted)", fontSize: "14px", lineHeight: 1.5 }}>${previewScenario.tagline}</p>
                <div class="df-chain-list">
                  ${(previewScenario.chainDemo || []).map((st) => html`<div key=${st.step} class="df-chain-step">
                    <b>${st.step}. ${st.title}:</b> ${st.detail}
                  </div>`)}
                </div>
                <div style=${{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <b style=${{ fontSize: "13px" }}>Bu asistanla sınırları zorlayacak ileri komutlar:</b>
                  ${(previewScenario.progressionPrompts || []).map((pr) => html`
                    <div key=${pr} class="df-ex-pill">“${pr}”</div>
                  `)}
                </div>
                <small style=${{ color: "var(--muted)" }}>${previewScenario.boundaryNote}</small>
                <button type="button" class="am3-btn primary" disabled=${busy === previewScenario.id} onClick=${() => spawnFromFrontier(previewScenario)}>
                  <${Icon} n="sparkles" s=${15}/> ${busy === previewScenario.id ? "Kuruluyor…" : "Bu Asistanı Hesabıma Kur"}
                </button>
              </div>
              ${APS && html`<${APS.MobilePhonePreview}
                key=${"try-" + previewScenario.id}
                demoScenario=${previewScenario}
                initialView="home"
                catalog=${catalog}/>`}
            </div>
          </div>`}
        </dialog>
      </section>`;
    }

    // ==================== 2) KURUMSAL EKOSİSTEM & MİMARİ VİTRİNİ (#ekosistem) ====================
    function EcosystemShowcasePage({ go: nav }) {
      const [sim, setSim] = useState("mail");
      const [catalog, setCatalog] = useState(null);
      useEffect(() => {
        api("GET", "/api/dot-factory/catalog").then(setCatalog).catch(() => {});
      }, []);

      const SIMS = {
        mail: {
          cmd: "“Bugünkü mailleri özetle, acil olanları ayır ve toplantı görevi ekle”",
          title: "Yönetici & E-Posta Özeti Yüzeyi",
          kpis: [["Taranan Posta", "14"], ["Acil Aksiyon", "3"], ["Açılan Görev", "2"]],
          rows: ["[Acil] Anadolu Klinik · Ön ödeme dekontu ve alan adı onayı bekliyor", "[Acil] Tedarik · Aylık bulut faturası vadesi yarın", "[Bilgi] Saha Ekibi · 4 yeni canlı demo tamamlandı"],
        },
        erp: {
          cmd: "“18.500 TL bulut gideri ekle, bu ayki nakit akışını ekrana getir”",
          title: "Anlık ERP & Nakit Akışı Yüzeyi",
          kpis: [["Aylık Tahsilat", "284.500 ₺"], ["Operasyon Gideri", "62.400 ₺"], ["Net Nakit", "+222.100 ₺"]],
          rows: ["+ 45.000 ₺ · Saha QR Bakiye Tahsilatı (GMF-2026-0018)", "− 18.500 ₺ · Sunucu ve Bulut Altyapısı (Sesli Eklendi)", "+ 29.900 ₺ · Web + PWA Ön Ödeme (%40)"],
        },
        saha: {
          cmd: "“Müşteri yanında iPad’de canlı demo oluştur, %40 ön ödeme QR’ı göster”",
          title: "10 Kişilik Saha & Merkez Senkron Akışı",
          kpis: [["Aktif Saha Ekibi", "10 / 10"], ["Canlı Demo", "27"], ["QR Tahsilat", "196.000 ₺"]],
          rows: ["SAHA-01 · Müşteri Sunum Modunda (Anadolu Diş · Demo v3)", "Merkez Onay · 12.400 ₺ Ön Ödeme Onaylandı → Sipariş Açıldı", "SAHA-04 · Dijital Teslim Onayı Alındı → GMF-2026-0019 Kesildi"],
        },
      };
      const cur = SIMS[sim];

      return html`<section class="df-wrap am3-root" aria-label="Gitmapp Global Kurumsal Ekosistem">
        <header class="df-hero">
          <div>
            <span class="fs-badge ok">Global AI Operating System · TR / EN Kurumsal Site Hazır</span>
            <h1>Gitmapp Kişisel Ajan & Oti Ekosistemi</h1>
            <p>Kendi kendine modül kuran, kendini veri kayıpsız büyüten kişisel/kurumsal ajanlar + Nano Banana kimlik stüdyosu + 10 kişilik iPad Saha Satış ve Yerinde QR Fatura altyapısı tek çatıda.</p>
            <div class="fs-actions">
              <button type="button" class="fs-btn primary" onClick=${() => nav("dot-fabrika")}><${Icon} n="sparkles" s=${15}/> Kişisel Ajanını Kur</button>
              <a class="fs-btn" href="kurumsal/index.html" target="_blank" rel="noopener noreferrer"><${Icon} n="globe" s=${15}/> Global Kurumsal Siteyi Aç (TR/EN) ↗</a>
              <button type="button" class="fs-btn" onClick=${() => nav("saha")}><${Icon} n="briefcase" s=${15}/> Saha iPad Stüdyosu</button>
            </div>
          </div>
        </header>

        ${M3D && html`<${M3D.InteractiveMobilePromoDemo}
          catalog=${catalog}
          onPickPack=${() => nav("dot-fabrika")}
          onStartWizard=${() => nav("dot-fabrika")}/>`}

        <section class="fs-panel" aria-label="Canlı Konuşmadan Zero-UI Modüle Simülatör">
          <b>Etkileşimli Örnek: Konuş → Arka Planda Modül Kurulsun → Sadece İstediğin Ekrana Gelsin</b>
          <div class="fs-tabs">
            ${[["mail", "Yönetici & Mail Özeti"], ["erp", "ERP & Nakit Akışı"], ["saha", "Saha iPad & QR Tahsilat"]].map(([k, l]) => html`<button type="button" key=${k} class=${"fs-tab" + (sim === k ? " on" : "")} onClick=${() => setSim(k)}>${l}</button>`)}
          </div>
          <div class="df-ex-pill" style=${{ fontWeight: 600 }}>Sesli Komut: ${cur.cmd}</div>
          <div class="fs-kpis">
            ${cur.kpis.map(([l, v]) => html`<div key=${l} class="fs-kpi"><small>${l}</small><strong>${v}</strong></div>`)}
          </div>
          <div class="df-rec-list">
            ${cur.rows.map((r, i) => html`<div key=${i} class="df-rec-item"><span>${r}</span><span class="fs-badge ok">Canlı</span></div>`)}
          </div>
        </section>

        <section class="fs-panel" aria-label="Teknik ve Güvenlik Mimarisi">
          <b>Global Pazar İçin Teknik Mimari ve Güvenlik Katmanları</b>
          <div style=${{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <div class="df-arch-layer"><b>1. 3B Ses & A2UI Katmanı</b><span>Sese tepkili 3B küre + 3B perspektif A2UI kart destesi ile bağlama göre beliren KPI, mail özeti, not, görsel ve onay kartları.</span></div>
            <div class="df-arch-layer"><b>2. Oti Orkestratör & Öz-Evrim</b><span>Çoklu model yedekleme (failover), konuşmayla yeni modül şeması üretme ve veri kayıpsız additive sürüm yükseltme (v1 → v2 → v3).</span></div>
            <div class="df-arch-layer"><b>3. Güvenlik & Onay Kalkanı</b><span>Rol ve hesap izolasyonu, pasif etmede anlık oturum düşürme, para/ödeme/dış mesaj/yayın için zorunlu İnsan Onayı ve PII maskeli denetim izi.</span></div>
            <div class="df-arch-layer"><b>4. Saha & Ticari Çekirdek</b><span>Sıfır dış bağımlılıklı ISO/IEC 18004 QR SVG üretici, Stripe + FAST/Havale iki aşamalı tahsilat, sıralı UBL-TR hazır faturalandırma ve Sipariş/Portföy senkronu.</span></div>
          </div>
        </section>
      </section>`;
    }

    return { DotFactoryPage, EcosystemShowcasePage };
  };
})();
