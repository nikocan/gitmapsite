(function () {
  "use strict";

  const tl = (k) => ((Number(k) || 0) / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";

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

    function PersonaPublish({agent}) {
      const path = "/api/dot-factory/agents/" + encodeURIComponent(agent.id) + "/listing";
      const publicInstructions = useRef(null);
      const [listing,setListing] = useState(undefined);
      const [editing,setEditing] = useState(false);
      const [busy,setBusy] = useState(false);
      const [error,setError] = useState("");
      useEffect(() => {
        let current = true;
        api("GET",path).then(r=>{ if(current) setListing(r.model); })
          .catch(()=>{ if(current) setError("Paylaşım durumu alınamadı. Sayfayı yenile."); });
        return ()=>{ current=false; };
      },[path]);
      const update = async (method, body) => {
        if (busy) return;
        setBusy(true); setError("");
        try {
          const result = await api(method,path,body);
          setListing(result.model); setEditing(false);
          toast(result.model ? "Keşfet’te paylaşıldı." : "Keşfet’ten kaldırıldı.");
        } catch(e) { setError(e.message || "Paylaşım kaydedilemedi."); }
        finally {setBusy(false);}
      };
      return html`<section class="persona-box" aria-label="Keşfet paylaşımı">
        <div class="persona-row"><strong>${agent.name}</strong><span role="status">${listing === undefined ? "Kontrol ediliyor…" : listing ? "Keşfet’te yayında" : "Sana özel"}</span></div>
        ${error && html`<p role="alert">${error}</p>`}
        ${listing !== undefined && !editing && html`<div class="persona-row">
          <button type="button" disabled=${busy} onClick=${()=>setEditing(true)}>${listing ? "Paylaşımı düzenle" : "Keşfet için hazırla"}</button>
          ${listing && html`<button type="button" disabled=${busy} onClick=${()=>update("DELETE")}>Keşfet’ten kaldır</button>`}
        </div>`}
        ${editing && html`<form onInput=${e=>{if(e.target.name!=="confirm") e.currentTarget.elements.confirm.checked=false;}} onSubmit=${e=>{
          e.preventDefault();
          const fields = new FormData(e.currentTarget);
          update("POST",{name:fields.get("name"),roleTitle:fields.get("roleTitle"),persona:fields.get("persona"),confirm:fields.has("confirm")});
        }}>
          <p>Yalnızca aşağıdaki üç alan ve kaydedilmiş görünüm ayarları paylaşılır. Sohbetler, kısayollar, kayıtlar ve bağlantılar sende kalır. Kaldırdığında mevcut kopyalar korunur.</p>
          <label>Herkese açık ad<input name="name" required minlength="2" maxlength="60" defaultValue=${listing?.name || agent.name.slice(0,60)}/></label>
          <label>Uzmanlık<input name="roleTitle" required minlength="2" maxlength="90" defaultValue=${listing?.roleTitle || agent.roleTitle.slice(0,90)}/></label>
          <label>Paylaşılacak talimat<textarea ref=${publicInstructions} name="persona" required minlength="12" maxlength="600" rows="4" defaultValue=${listing?.persona || ""} placeholder="Kişisel bilgi eklemeden nasıl yardımcı olacağını anlat."/></label>
          <button type="button" onClick=${()=>{ if (publicInstructions.current) {
            publicInstructions.current.value=agent.persona;
            publicInstructions.current.focus();
            publicInstructions.current.form.elements.confirm.checked=false;
          }}}>Kayıtlı talimatı incelemek için getir</button>
          <label class="persona-row"><input type="checkbox" name="confirm" required/> Herkesin bu alanları görüp kopyalamasına izin veriyorum.</label>
          <div class="persona-row"><button type="submit" disabled=${busy}>Keşfet’te paylaş</button>
          <button type="button" disabled=${busy} onClick=${()=>{setEditing(false);setError("");}}>Vazgeç</button></div>
        </form>`}
      </section>`;
    }

    function PersonaShelf({account,openAuth}) {
      const [models,setModels] = useState([]), [offset,setOffset] = useState(0);
      const [more,setMore] = useState(false), [busy,setBusy] = useState(false);
      const [failed,setFailed] = useState(false), [retry,setRetry] = useState(0);
      useEffect(()=>{
        let live=true;
        setFailed(false);
        api("GET","/api/dot-factory/personas?offset="+offset).then(r=>{
          if (live) { setModels(r.models); setMore(r.more); }
        }).catch(()=>{if(live)setFailed(true);});
        return ()=>{live=false;};
      },[offset,retry]);
      const copy = async model => {
        if (!account) return openAuth("Asistanı kendi hesabına eklemek için giriş yap.");
        setBusy(true);
        try {
          const {agent} = await api("POST","/api/dot-factory/personas/"+encodeURIComponent(model.id)+"/copy",{});
          location.hash = "#dot-fabrika?sekme=telefon&agent="+encodeURIComponent(agent.id);
        } catch(e) {toast(e.message || "Asistan eklenemedi.");}
        finally { setBusy(false); }
      };
      return html`<section class="persona-box" aria-label="Topluluk asistanları">
        <div class="persona-row"><h2>Gitmapp Persona</h2><button type="button" onClick=${()=>go("dot-fabrika")}>Asistan oluştur</button></div>
        ${failed ? html`<button type="button" onClick=${()=>setRetry(x=>x+1)}>Asistanları yeniden yükle</button>` :
          models.length ? html`<div class="persona-models">${models.map(model=>html`<details key=${model.id}>
            <summary><b>${model.name}</b> · ${model.roleTitle}</summary>
            <p>${model.persona}</p>
            <button type="button" disabled=${busy} onClick=${()=>copy(model)}>Kendi kopyamı oluştur</button>
          </details>`)}</div>` : html`<p>Asistanını kişiselleştir. Dilersen şablonunu burada paylaş.</p>`}
        <div class="persona-row">
          ${offset>0 && html`<button type="button" onClick=${()=>setOffset(offset-12)}>Önceki</button>`}
          ${more && html`<button type="button" onClick=${()=>setOffset(offset+12)}>Sonraki</button>`}
        </div>
      </section>`;
    }

    const readHashParams = () => {
      const h = String(location.hash || "");
      const qs = h.includes("?") ? h.slice(h.indexOf("?")) : "";
      const sp = new URLSearchParams(qs);
      const sekme = sp.get("sekme") || "";
      const kaynak = sp.get("kaynak") || "";
      const agent = sp.get("agent") || "";
      return {
        tab: ["sahne", "telefon", "sihirbaz", "paketler", "guvenlik", "bulut"].includes(sekme) ? sekme : "",
        standalone: ["pwa", "mobil"].includes(kaynak),
        agent
      };
    };

    // ==================== 1) KİŞİSEL AJAN STÜDYOSU & DOT FABRİKASI (#dot-fabrika) ====================
    function DotFactoryPage({ auth, openAuth }) {
      const [catalog, setCatalog] = useState(null);
      const [state, setState] = useState(null);
      const [tab, setTab] = useState(() => readHashParams().tab || "sahne");
      const [standaloneMode, setStandaloneMode] = useState(() => readHashParams().standalone);
      const [selectedId, setSelectedId] = useState(null);
      const [surface, setSurface] = useState(null);
      const [latestA2ui, setLatestA2ui] = useState(null);
      const [suggestions, setSuggestions] = useState([]);
      const [deckOpen, setDeckOpen] = useState(true);
      const [deckIndex, setDeckIndex] = useState(0);
      const [draft, setDraft] = useState("");
      const [blocked, setBlocked] = useState(false);
      const [listening, setListening] = useState(false);
      const [busy, setBusy] = useState("");
      const [voiceReplyOn, setVoiceReplyOn] = useState(false);
      const [installerPack, setInstallerPack] = useState(null);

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
        session?.close(); setListening(false); setBlocked(false);
        window.dispatchEvent(new CustomEvent("gm:dot-voice-busy", { detail: { source: "dotFactory", busy: false } }));
      };
      useEffect(() => { stopVoice(); return stopVoice; }, [auth?.user?.id, activeAgent?.id, tab]);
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
        } catch (e) { toast(e.message); }
        finally { setBusy(""); }
      };

      const speak = async (msgText = null, channel = "text", fromTool = false) => {
        const message = String(msgText ?? draft).trim();
        if (!activeAgent || !message) return { error: "Asistan veya mesaj bulunamadı." };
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
          const r = await api("POST", `/api/dot-factory/agents/${activeAgent.id}/speak`, { message, channel });
          if (ownerRef.current !== owner) return r;
          setSurface(r.surface); if (r.a2ui) setLatestA2ui(r.a2ui); setDeckOpen(true); setDeckIndex(0);
          if (msgText === null) setDraft("");
          if (!fromTool && !voiceRef.current && voiceReplyOn && r.reply && provider === speechAccount()) {
            void window.GitmappDotAudio?.speak?.(r.reply, { provider });
          }
          await load(activeAgent.id);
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
        if (!activeAgent || !window.GitmappOpenAIRealtime?.createAssistantSession || !window.crypto?.randomUUID) { toast("Önce asistanını aç. Sesli görüşme OpenAI ile çalışır."); return; }
        if (speakOwnerRef.current) { toast("Önceki yanıtı bekle."); return; }
        const owner = ownerRef.current, agentId = activeAgent.id, voiceSessionId = crypto.randomUUID(), renewalId = crypto.randomUUID();
        window.dispatchEvent(new CustomEvent("gm:voice-stop-all", { detail: { source: "dotFactory" } }));
        window.GitmappDotAudio?.stopSpeaking?.();
        window.dispatchEvent(new CustomEvent("gm:dot-voice-busy", { detail: { source: "dotFactory", busy: true } }));
        setListening(true);
        const session = window.GitmappOpenAIRealtime.createAssistantSession({
          connect: ({ sdp, signal }) => api("POST", `/api/dot-factory/mobile/${encodeURIComponent(agentId)}/voice`, { sdp, voiceSessionId, renewalId, provider: "gitmapp" }, signal),
          history: (activeAgent.turns || []).map(turn => ({ role: turn.role === "user" ? "user" : "assistant", text: turn.text })),
          onPlaybackBlocked: () => { if (voiceRef.current === session) setBlocked(true); },
          toolResponse: { tools: [], tool_choice: "none" },
          onToolCall: call => {
            if (voiceRef.current !== session || ownerRef.current !== owner || call.name !== "agent_command") return { error: "Ses oturumu veya asistan değişti." };
            return speak(call.args?.message, "voice", true);
          },
          onError: error => { if (voiceRef.current === session && ownerRef.current === owner) toast(error.message || "OpenAI ses bağlantısı kapandı."); },
          onClose: () => { if (voiceRef.current === session) stopVoice(); }
        });
        voiceRef.current = session;
        session.ready.catch(() => { if (voiceRef.current === session) stopVoice(); });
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
          if (["guvenlik", "sahne", "sihirbaz", "paketler", "bulut", "telefon"].includes(act.target)) setTab(act.target);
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

      return html`<section class="df-wrap am3-root" aria-label="Gitmapp Persona · Asistan üretim merkezi">
        <header class="df-hero">
          <div>
            <h1>Gitmapp Persona</h1>
            <p>Asistan üretim merkezi · Görevini belirle, sesini dene ve telefonuna kur.</p>
            <div class="fs-actions">
              <button type="button" class="fs-btn primary" onClick=${() => setTab("sihirbaz")}><${Icon} n="sparkles" s=${15}/> Adım adım kur</button>
              <button type="button" class="fs-btn" onClick=${() => setTab("paketler")}><${Icon} n="download" s=${15}/> Hazır asistanlar</button>
              <button type="button" class="fs-btn" onClick=${() => go("ekosistem")}><${Icon} n="globe" s=${15}/> Vitrin</button>
            </div>
          </div>
        </header>

        ${APS && html`<${APS.BeginnerAutopilotBar} auth=${auth} openAuth=${openAuth} onCreated=${async (ag) => {
          setTab("telefon");
          await load(ag.id);
        }}/>`}

        <nav class="fs-tabs" role="tablist" aria-label="Kişisel Ajan görünümleri">
          ${[
            ["sahne", `Asistanlar (${state?.agents?.length || 0})`],
            ["telefon", "Telefon ve görünüm"],
            ["sihirbaz", "İhtiyaç Sihirbazı"],
            ["paketler", `Hazır Paketler (${catalog?.packs?.length || 6})`],
            ["guvenlik", `Gitmapp Connect · İzinler (${state?.summary?.pendingApprovals || 0})`],
            ["bulut", "Bulut ve beceriler"],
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
          </div>` : html`<div class="df-stage-layout">
            <aside class="fs-panel" aria-label="Kişisel Ajanlarım">
              <b>Ajan Ekibim (${state.agents.length})</b>
              <div class="fs-deal-list">
                ${state.agents.map((a) => html`<button type="button" key=${a.id}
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
                </button>`)}
              </div>
              <button type="button" class="fs-btn sm primary" onClick=${() => setTab("sihirbaz")}><${Icon} n="plus" s=${14}/> Yeni Ajan Tasarla</button>
              <button type="button" class="fs-btn sm" onClick=${() => setTab("paketler")}><${Icon} n="download" s=${14}/> Hazır Paket Kur</button>
            </aside>

            <section class="am3-phone-shell is-wide" aria-label="Canlı 3B Mobil Ajan Sahnesi">
              <div class="am3-stage" data-atmosphere=${activeAgent?.atmosphere || "aurora"}>
                <div class="am3-top-row">
                  <span class="am3-top-pill">
                    <span class=${"am3-live-dot " + (listening ? "is-listening" : busy === "speak" ? "is-thinking" : "")}></span>
                    ${activeAgent?.name} · ${listening ? "Gitmapp Voice · Yapay zekâ sesi" : activeAgent?.connectors?.google ? "Google bağlı" : "Asistanım"}
                  </span>
                  <div style=${{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    ${(catalog?.atmospheres || []).map((at) => html`
                      <button type="button" key=${at.id} class=${"am3-btn " + (activeAgent?.atmosphere === at.id ? "primary" : "ghost-dark")} aria-label=${at.name + " atmosferini seç"} onClick=${() => changeAtmosphere(at.id)}>${at.name}</button>
                    `)}
                    <button type="button" class=${"am3-btn " + (voiceReplyOn ? "primary" : "ghost-dark")} aria-label="Yapay zekâ sesini aç veya kapat" aria-pressed=${voiceReplyOn} onClick=${() => setVoiceReplyOn((v) => !v)}>
                      <${Icon} n=${voiceReplyOn ? "volume" : "volumeX"} s=${14}/> ${voiceReplyOn ? "Yapay zekâ sesi açık" : "Yapay zekâ sesi kapalı"}
                    </button>
                    <button type="button" class="am3-btn ghost-dark" onClick=${() => setTab("bulut")}><${Icon} n="phone" s=${14}/> Telefonuna Kur</button>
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

                  <div class="am3-chip-row">
                    ${[
                      ["Sorun Çözücü", "Müşteri takibi ve stok gecikmesi sorunu yaşıyorum, otomatik çözüm kur"],
                      ["Mailleri Özetle", "Bugünkü mailleri özetle"],
                      ["KPI Ölç", "Durumu ölç ve KPI özetini ekrana getir"],
                      ["Modülü Büyüt", "Modülü geliştir: öncelik ve termin tarihi alanı ekle"],
                      ["Teklif Web Sayfası", "Müşterilerim için mobil teklif web sayfası yap"]
                    ].map(([lbl, cmd]) => html`<button type="button" key=${lbl} class="am3-btn ghost-dark" disabled=${busy === "speak"} onClick=${() => speak(cmd)}>${lbl}</button>`)}
                  </div>

                  ${blocked && html`<button type="button" class="am3-btn primary" onClick=${async () => {
                    const current = voiceRef.current;
                    if (await current?.resumeAudio() && voiceRef.current === current) setBlocked(false);
                  }}>Sesi aç</button>`}
                  <form class="df-chat-form" onSubmit=${(e) => { e.preventDefault(); speak(); }}>
                    <input aria-label="Kişisel ajanına komut veya not yaz" value=${draft} onInput=${(e) => setDraft(e.target.value)} placeholder="Konuş veya yaz: “18.500 TL gider kaydet” / “Web teklif sayfası yap”…"/>
                    <button type="button" class=${"am3-orb-btn" + (listening ? " is-live" : "")} aria-label="Sesli konuş" onClick=${startVoice}><${Icon} n="mic" s=${20}/></button>
                    <button type="submit" class="am3-btn primary" disabled=${busy === "speak" || !draft.trim()}>Gönder</button>
                  </form>

                  ${activeAgent?.modules?.length > 0 && html`<div class="am3-chip-row" aria-label="Ajan modülleri">
                    ${activeAgent.modules.map((m) => html`<button type="button" key=${m.id} class="am3-btn ghost-dark" onClick=${() => openModuleOnDeck(m)}>
                      ${m.title} (v${m.version} · ${m.recordCount})
                    </button>`)}
                  </div>`}
                </div>
              </div>
            </section>
          </div>`}
        `}

        ${tab === "sihirbaz" && html`
          ${M3D && html`<${M3D.AgentDiscoveryWizard} catalog=${catalog} auth=${auth} openAuth=${openAuth} onCreated=${async (ag) => { setTab("sahne"); await load(ag.id); }}/>`}
        `}

        ${tab === "paketler" && html`<div style=${{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div class="am3-panel">
            <b>Hazır Kişisel Ajan Paketleri · İndir & Kurulumda Şekillendir</b>
            <p style=${{ margin: 0, color: "var(--muted)", fontSize: "13.5px" }}>Bir paket seçtiğinde 3 adımlı kurulum başlar: 3B atmosferini belirle, Google / CRM / ERP / Web bağdaştırıcılarını tek dokunuşla aç, Nano Banana ile karakterini üret ve hemen kullan.</p>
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
            <summary style=${{ cursor: "pointer", fontWeight: 700 }}>Klasik 1-Tık Oti Şablonları (${catalog?.blueprints?.length || 6})</summary>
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
        </div>`}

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
              <button type="button" class="am3-btn" onClick=${() => go?.("baglantilar")}><${Icon} n="plug" s=${14}/> Gitmapp Connect’i aç</button>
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
          ${activeAgent && auth?.user && html`<${PersonaPublish} key=${activeAgent.id} agent=${activeAgent}/>`}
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

    return { DotFactoryPage, EcosystemShowcasePage, PersonaShelf };
  };
})();
